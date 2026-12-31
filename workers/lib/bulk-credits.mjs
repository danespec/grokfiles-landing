import {register,rotate,history,dashboard,notifyFirstPayment} from './bulk-account.mjs';
import {discovery,spec,buyerAccess} from './bulk-discovery.mjs';
import {page as commercePage} from './bulk-page.mjs';
// GAH prepaid retrieval: explicit buyer approval, separate sandbox and live ledgers.
const ROOT='/api/bulk/v1';
const PACKS=Object.freeze([1000,10000,100000,1000000].map(units=>({units,amount_minor:units/10,currency:'USD'})));
const uuid=/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i;
const tokenPattern=/^gahbulk_[a-f0-9]{64}$/;
const now=()=>new Date().toISOString();
const hex=bytes=>Array.from(bytes,x=>x.toString(16).padStart(2,'0')).join('');
const sha=async s=>hex(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(s))));
const reply=(body,status=200)=>new Response(JSON.stringify(body),{status,headers:{'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store','X-Robots-Tag':'noindex,nofollow','X-Content-Type-Options':'nosniff'}});
const first=(db,q,...a)=>db.prepare(q).bind(...a).first();
const run=(db,q,...a)=>db.prepare(q).bind(...a).run();
const bearer=r=>/^Bearer ([^ ]+)$/.exec(r.headers.get('Authorization')||'')?.[1]||'';
function configuration(e,host){
 const live=host==='grokarchivehub.com'&&(e.GAH_BULK_LIVE_ENABLED==='true'||Boolean(e.GAH_BULK_LIVE_DB));
 if(live){
  const db=e.GAH_BULK_LIVE_DB,ready=Boolean(e.PAYPAL_LIVE_CLIENT_ID&&e.PAYPAL_LIVE_CLIENT_SECRET&&e.GAH_BULK_LIVE_MERCHANT_ID&&e.GAH_BULK_LIVE_WEBHOOK_ID);
  const isolated=Boolean(db?.prepare&&db!==e.MEMBERS_DB&&db!==e.GAH_BULK_DB);
  return {live:true,enabled:e.GAH_BULK_LIVE_ENABLED==='true'&&isolated&&ready,isolated,db,ready,base:'https://api-m.paypal.com',id:e.PAYPAL_LIVE_CLIENT_ID,secret:e.PAYPAL_LIVE_CLIENT_SECRET,merchant:e.GAH_BULK_LIVE_MERCHANT_ID,webhook:e.GAH_BULK_LIVE_WEBHOOK_ID,approvalHost:'www.paypal.com'};
 }
 const db=e.GAH_BULK_DB,ready=Boolean(e.PAYPAL_SANDBOX_CLIENT_ID&&e.PAYPAL_SANDBOX_CLIENT_SECRET&&e.GAH_BULK_SANDBOX_MERCHANT_ID);
 return {live:false,enabled:!!(e.GAH_BULK_SANDBOX_ENABLED==='true'&&db?.prepare&&db!==e.MEMBERS_DB&&db!==e.GAH_BULK_LIVE_DB),db,ready,base:'https://api-m.sandbox.paypal.com',id:e.PAYPAL_SANDBOX_CLIENT_ID,secret:e.PAYPAL_SANDBOX_CLIENT_SECRET,merchant:e.GAH_BULK_SANDBOX_MERCHANT_ID,webhook:e.GAH_BULK_SANDBOX_WEBHOOK_ID,approvalHost:'www.sandbox.paypal.com'};
}
async function body(req,max=4096){
 const r=req.body?.getReader();if(!r)throw Error('invalid_body');
 let n=0,parts=[];
 try{for(;;){const {done,value}=await r.read();if(done)break;n+=value.byteLength;if(n>max){await r.cancel();throw Error('invalid_body');}parts.push(value);}}finally{r.releaseLock();}
 const bytes=new Uint8Array(n);let i=0;for(const v of parts){bytes.set(v,i);i+=v.length;}
 const j=JSON.parse(new TextDecoder().decode(bytes));if(!j||typeof j!=='object'||Array.isArray(j))throw Error('invalid_body');return j;
}
async function paypal(cfg,path,method='GET',data,idem){
 const auth=await fetch(cfg.base+'/v1/oauth2/token',{method:'POST',headers:{Authorization:'Basic '+btoa(cfg.id+':'+cfg.secret),'Content-Type':'application/x-www-form-urlencoded'},body:'grant_type=client_credentials',redirect:'manual',signal:AbortSignal.timeout(8000)});
 if(!auth.ok)throw Error('provider_unavailable');
 const j=await auth.json();if(j.token_type!=='Bearer'||!j.access_token)throw Error('provider_unavailable');
 const headers={Authorization:'Bearer '+j.access_token,Accept:'application/json','Content-Type':'application/json'};
 if(idem)headers['PayPal-Request-Id']=idem;
 const r=await fetch(cfg.base+path,{method,headers,body:data===undefined?undefined:JSON.stringify(data),redirect:'manual',signal:AbortSignal.timeout(12000)});
 if(!r.ok)throw Error('provider_unavailable');return r.json();
}
function verifiedCapture(order,local,merchant){
 const p=order?.purchase_units;
 if(order?.id!==local.provider_order||order.status!=='COMPLETED'||!Array.isArray(p)||p.length!==1)return null;
 const u=p[0],c=u.payments?.captures;
 if(u.reference_id!==local.id||u.custom_id!==local.client_id||u.payee?.merchant_id!==merchant||!Array.isArray(c)||c.length!==1)return null;
 const x=c[0],amount=(local.cents/100).toFixed(2);
 if(x.status!=='COMPLETED'||x.final_capture!==true||x.amount?.currency_code!=='USD'||x.amount?.value!==amount||!/^[-A-Z0-9]{6,40}$/.test(x.id||''))return null;
 return x.id;
}
async function publicPage(page){
 const url='https://wiki.grokarchivehub.com/catalog/finding-aids/'+page;
 const r=await fetch(url,{redirect:'manual',signal:AbortSignal.timeout(12000),headers:{Accept:'text/html'}});
 if(r.status===404)return null;
 if(!r.ok||!r.headers.get('X-Robots-Tag')?.toLowerCase().startsWith('index,follow'))throw Error('source_unavailable');
 const html=await r.text();
 if(html.length>262144||!html.includes('href="'+url+'"'))throw Error('source_unavailable');
 const ids=[...html.matchAll(/<th scope="row">(EFTA[0-9]{8})<[/]th><td>PDF recorded<[/]td>/g)].map(m=>m[1]);
 if(!ids.length||ids.length>100||new Set(ids).size!==ids.length)throw Error('source_unavailable');
 return {source:url,records:ids.map(id=>({id,classification:'PDF recorded'})),units:ids.length};
}
const providerId=v=>typeof v==='string'&&/^[-A-Z0-9]{6,40}$/.test(v);
const HOLD_EVENTS=new Set(['PAYMENT.CAPTURE.REFUNDED','PAYMENT.CAPTURE.REVERSED','PAYMENT.CAPTURE.DENIED','CHECKOUT.PAYMENT-APPROVAL.REVERSED','CUSTOMER.DISPUTE.CREATED','CUSTOMER.DISPUTE.UPDATED']);
function holdReferences(event){
 const r=event.resource||{},related=r.supplementary_data?.related_ids||{},refs=new Map();
 const add=(kind,id)=>{if(providerId(id))refs.set(kind+':'+id,{kind,id});};
 add('order',related.order_id);add('capture',related.capture_id);
 if(['PAYMENT.CAPTURE.REVERSED','PAYMENT.CAPTURE.DENIED'].includes(event.event_type))add('capture',r.id);
 if(event.event_type==='CHECKOUT.PAYMENT-APPROVAL.REVERSED')add('order',r.id);
 for(const t of Array.isArray(r.disputed_transactions)?r.disputed_transactions:[])add('capture',t.seller_transaction_id);
 for(const l of Array.isArray(r.links)?r.links:[]){
  try{const u=new URL(l.href);if(u.protocol!=='https:'||!['api-m.paypal.com','api.paypal.com','api-m.sandbox.paypal.com','api.sandbox.paypal.com'].includes(u.hostname))continue;
   const m=/^[/]v2[/](payments[/]captures|checkout[/]orders)[/]([-A-Z0-9]{6,40})$/.exec(u.pathname);
   if(m)add(m[1]==='payments/captures'?'capture':'order',m[2]);
  }catch(_){}
 }
 return [...refs.values()];
}
async function paymentWebhook(request,cfg){
 if(request.method!=='POST')return reply({error:'method_not_allowed'},405);
 if(!cfg.webhook||!cfg.ready||!cfg.db?.batch)return reply({error:'webhook_unavailable'},503);
 const signature={};
 for(const [key,header] of Object.entries({auth_algo:'paypal-auth-algo',cert_url:'paypal-cert-url',transmission_id:'paypal-transmission-id',transmission_sig:'paypal-transmission-sig',transmission_time:'paypal-transmission-time'})){
  const v=request.headers.get(header);if(!v||v.length>2048)return reply({error:'signature_required'},400);signature[key]=v;
 }
 // The provider verifies its own signed event; never fetch a caller-provided certificate URL.
 const event=await body(request,65536);
 if(typeof event.id!=='string'||!/^WH-[-A-Z0-9]{6,100}$/.test(event.id)||typeof event.event_type!=='string')return reply({error:'invalid_event'},400);
 const verified=await paypal(cfg,'/v1/notifications/verify-webhook-signature','POST',{...signature,webhook_id:cfg.webhook,webhook_event:event});
 if(verified.verification_status!=='SUCCESS')return reply({error:'invalid_signature'},401);
 if(!HOLD_EVENTS.has(event.event_type))return reply({received:true});
 const refs=holdReferences(event);if(!refs.length)return reply({error:'unresolved_payment_reference'},422);
 const changes=refs.map(ref=>cfg.db.prepare('INSERT OR IGNORE INTO bulk_payment_holds(event_id,kind,reference,event_type,created_at) VALUES(?,?,?,?,?)').bind(event.id,ref.kind,ref.id,event.event_type,now()));
 const refund=event.resource,cap=refs.find(ref=>ref.kind==='capture');
 if(event.event_type==='PAYMENT.CAPTURE.REFUNDED'&&cap&&providerId(refund.id)&&refund.status==='COMPLETED'&&refund.amount?.currency_code==='USD'&&/^\d+\.\d{2}$/.test(refund.amount.value)){
  changes.push(cfg.db.prepare('INSERT OR IGNORE INTO bulk_refunds VALUES(?,?,?,?)').bind(refund.id,cap.id,Math.round(Number(refund.amount.value)*100),now()));
 }
 await cfg.db.batch(changes);
 return reply({received:true});
}
export function crawlEligible(path){
 return typeof path==='string' && path.length<=240 && !/[\r\n]/.test(path) &&
  /^\/(?:(?:news|guides|investigations|evidence-briefs)\/[a-z0-9][a-z0-9-]*)?$/.test(path);
}
export async function bulkCredits(request,env,admin,readPublic){
 const u=new URL(request.url),path=u.pathname,method=request.method;
 if(u.hostname!=='grokarchivehub.com'&&!u.hostname.endsWith('.gah-staging-517b8499.pages.dev')&&!(u.hostname==='gah-bulk-sandbox.pages.dev'&&env.GAH_BULK_SANDBOX_HOST===u.hostname))return reply({error:'not_found'},404);
 const cfg=configuration(env,u.hostname),db=cfg.db;
 // A live flag is insufficient: a separately provisioned live ledger must attest its mode.
 let liveLedger=false;
 if(cfg.live&&cfg.isolated&&cfg.ready){try{liveLedger=(await first(db,"SELECT mode FROM bulk_environment WHERE singleton=1"))?.mode==='live';}catch(_){}}
 const active=cfg.enabled&&(!cfg.live||liveLedger);
 if(path===ROOT+'/catalog'&&method==='GET')return reply({schema:'gah.bulk-credits.v1',mode:active?(cfg.live?'live':'sandbox'):'disabled',live_charges:!!(cfg.live&&active),payment_configured:cfg.ready,packages:PACKS,onboarding:ROOT+'/discovery',purchase:ROOT+'/purchase',unit:'one returned public metadata record or one eligible HTML page via /crawl',crawl:ROOT+'/crawl',public_archive_free:true,service:'public document finding-aid export',billing:'prepaid; buyer approval for each purchase; no automatic charges'});
 try{
  // Keep signed payment holds available when new live purchases are paused.
  if(path===ROOT+'/webhook'&&(cfg.live?liveLedger:active))return await paymentWebhook(request,cfg);
  if(!active)return reply({error:'bulk_service_disabled',live_charges:false},503);
  if(method==='GET'){
   if(path===ROOT+'/compatibility'){
    const paths=u.searchParams.getAll('path');
    if(paths.length!==1||!paths[0]||paths[0].length>240)return reply({error:'one_path_required'},400);
    const supported=crawlEligible(paths[0]);
    return reply({supported_path:supported,availability_checked:false,credits_charged:0,
     access:buyerAccess(u.origin),request:supported?{method:'POST',endpoint:u.origin+ROOT+'/crawl',
      authorization:'Bearer <api_key>',body:{path:paths[0],accept_credits:1,request_id:crypto.randomUUID()},
      retry:'Reuse the same request ID and path on network retries.'}:null});
   }
   if(path===ROOT+'/discovery')return reply(discovery(u.origin));
   if(path===ROOT+'/openapi.json')return reply(spec(u.origin));
   if(path===ROOT+'/operator/metrics'){if(!admin(request,env))return reply({error:'operator_required'},401);if(cfg.live)await notifyFirstPayment(db,env).catch(()=>{});return reply(await dashboard(db));}
   if(['purchase','checkout-return','checkout-cancel','operator/dashboard'].some(route=>path===ROOT+'/'+route))return commercePage(u.origin,path.split('/').pop());
  }
  if(path===ROOT+'/register'&&method==='POST'){
   if(request.headers.get('Origin')&&request.headers.get('Origin')!==u.origin)return reply({error:'invalid_origin'},403);
   if(!request.headers.get('Content-Type')?.startsWith('application/json'))return reply({error:'json_required'},415);
   return await register(request,cfg,{body,reply,sha,now});
  }
  if(path===ROOT+'/operator/revoke'){
   if(method!=='POST')return reply({error:'method_not_allowed'},405);
   if(!admin(request,env))return reply({error:'operator_required'},401);
   const j=await body(request);
   if(!uuid.test(j.client_id||''))return reply({error:'invalid_client'},400);
   await run(db,'UPDATE bulk_clients SET enabled=0 WHERE id=?',j.client_id);
   return reply({revoked:true});
  }
  if(path===ROOT+'/operator/client'){
   if(method!=='POST')return reply({error:'method_not_allowed'},405);
   if(!admin(request,env))return reply({error:'operator_required'},401);
   const id=crypto.randomUUID(),key='gahbulk_'+hex(crypto.getRandomValues(new Uint8Array(32)));
   await run(db,'INSERT INTO bulk_clients(id,key_hash,created_at) VALUES(?,?,?)',id,await sha(key),now());
   return reply({client_id:id,api_key:key,sandbox:!cfg.live,balance:0},201);
  }
  if(!tokenPattern.test(bearer(request)))return reply({error:'client_key_required'},401);
  const client=await first(db,'SELECT id,balance,enabled FROM bulk_clients WHERE key_hash=?',await sha(bearer(request)));
  if(!client?.enabled)return reply({error:'invalid_client'},401);
  const minute=Math.floor(Date.now()/60000);
  const throttle=await run(db,"UPDATE bulk_clients SET request_count=CASE WHEN request_minute=? THEN request_count+1 ELSE 1 END,request_minute=? WHERE id=? AND enabled=1 AND (request_minute<>? OR request_count<30)",minute,minute,client.id,minute);
  if(!(throttle.meta?.changes>=1))return reply({error:'rate_limited',retry_after:60},429);
  if(path===ROOT+'/rotate'&&method==='POST')return await rotate(db,bearer(request),sha,reply);
  if(path===ROOT+'/revoke'&&method==='POST'){
   if((await body(request)).confirm!==true)return reply({error:'confirmation_required'},400);
   await run(db,'UPDATE bulk_clients SET enabled=0 WHERE id=? AND key_hash=?',client.id,await sha(bearer(request)));
   return reply({revoked:true});
  }
  if(path===ROOT+'/history'&&method==='GET')return reply({orders:await history(db,client.id,u.searchParams.get('before'))});
  if(path===ROOT+'/balance'&&method==='GET')return reply({balance:client.balance,sandbox:!cfg.live});
  if(path===ROOT+'/orders'&&method==='POST'){
   if(!cfg.ready)return reply({error:'payment_not_configured'},503);
   const j=await body(request),id=j.request_id,p=PACKS.find(x=>x.units===j.units);
   if(cfg.live&&(j.accept_price!==true||j.amount_minor!==p?.amount_minor||j.currency!=='USD'))return reply({error:'explicit_price_acceptance_required'},400);
   if(!uuid.test(id||'')||!p)return reply({error:'invalid_package_or_request_id'},400);
   await run(db,'INSERT OR IGNORE INTO bulk_orders(id,client_id,units,cents,created_at) VALUES(?,?,?,?,?)',id,client.id,p.units,p.amount_minor,now());
   let o=await first(db,'SELECT * FROM bulk_orders WHERE id=?',id);
   if(o.client_id!==client.id||o.units!==p.units)return reply({error:'request_id_conflict'},409);
   if(o.state==='credited')return reply({order_id:id,state:'credited'});
   let provider=o.provider_order?await paypal(cfg,'/v2/checkout/orders/'+o.provider_order):await paypal(cfg,'/v2/checkout/orders','POST',{intent:'CAPTURE',purchase_units:[{reference_id:id,custom_id:client.id,description:p.units+' GAH public metadata retrieval credits',amount:{currency_code:'USD',value:(p.amount_minor/100).toFixed(2)}}],payment_source:{paypal:{experience_context:{shipping_preference:'NO_SHIPPING',user_action:'PAY_NOW',return_url:u.origin+ROOT+'/checkout-return',cancel_url:u.origin+ROOT+'/checkout-cancel'}}}},id);
   if(!/^[-A-Z0-9]{6,40}$/.test(provider.id||''))throw Error('provider_unavailable');
   await run(db,'UPDATE bulk_orders SET provider_order=? WHERE id=? AND provider_order IS NULL',provider.id,id);
   o=await first(db,'SELECT * FROM bulk_orders WHERE id=?',id);
   if(o.provider_order!==provider.id)throw Error('provider_unavailable');
   const approval=provider.links?.find(l=>l.rel==='approve'||l.rel==='payer-action')?.href;
   const url=approval?new URL(approval):null;
   return reply({order_id:id,state:provider.status,approval_url:url?.protocol==='https:'&&url.hostname===cfg.approvalHost&&!url.username&&!url.password?url.href:null,sandbox:!cfg.live});
  }
  if(path===ROOT+'/capture'&&method==='POST'){
   if(!cfg.ready)return reply({error:'payment_not_configured'},503);
   const j=await body(request);
   if(!uuid.test(j.order_id||''))return reply({error:'invalid_order'},400);
   const o=await first(db,'SELECT * FROM bulk_orders WHERE id=? AND client_id=?',j.order_id,client.id);
   if(!o?.provider_order)return reply({error:'unknown_order'},404);
   if(o.state==='credited')return reply({state:'credited',units:o.units});
   if(cfg.live&&await first(db,"SELECT 1 AS held FROM bulk_payment_holds WHERE kind='order' AND reference=? LIMIT 1",o.provider_order))return reply({error:'payment_held'},409);
   let provider=await paypal(cfg,'/v2/checkout/orders/'+o.provider_order);
   if(provider.status==='APPROVED'){
    const u=provider.purchase_units?.[0];
    if(provider.id!==o.provider_order||provider.purchase_units?.length!==1||u?.reference_id!==o.id||u?.custom_id!==client.id||u?.payee?.merchant_id!==cfg.merchant||u?.amount?.currency_code!=='USD'||u?.amount?.value!==(o.cents/100).toFixed(2))return reply({error:'order_mismatch'},409);
    const active=await first(db,'SELECT enabled FROM bulk_clients WHERE id=?',client.id);
    if(!active?.enabled)return reply({error:'invalid_client'},401);
    await paypal(cfg,'/v2/checkout/orders/'+o.provider_order+'/capture','POST',{},(await sha('capture:'+o.id)).slice(0,32));
    provider=await paypal(cfg,'/v2/checkout/orders/'+o.provider_order);
   }
   const cap=verifiedCapture(provider,o,cfg.merchant);
   if(!cap)return reply({error:'verified_capture_required'},409);
   if(cfg.live&&await first(db,"SELECT 1 AS held FROM bulk_payment_holds WHERE (kind='capture' AND reference=?) OR (kind='order' AND reference=?) LIMIT 1",cap,o.provider_order))return reply({error:'payment_held'},409);
   const breakdown=provider.purchase_units[0].payments.captures[0].seller_receivable_breakdown;
   const cents=m=>m?.currency_code==='USD'&&/^\d+\.\d{2}$/.test(m.value)?Math.round(Number(m.value)*100):null;
   await db.batch([db.prepare("UPDATE bulk_orders SET capture_id=?,state='credited' WHERE id=? AND state='created'").bind(cap,o.id),db.prepare('INSERT OR IGNORE INTO bulk_receipts(order_id,fee_cents,net_cents,paid_at) VALUES(?,?,?,?)').bind(o.id,cents(breakdown?.paypal_fee),cents(breakdown?.net_amount),now())]);
   if(cfg.live)await notifyFirstPayment(db,env).catch(()=>{});
   return reply({state:'credited',units:o.units,sandbox:!cfg.live});
  }
  if(path===ROOT+'/crawl'&&method==='POST'&&readPublic){
   const j=await body(request),id=j.request_id,route=j.path;
   if(!uuid.test(id||'')||typeof id!=='string'||!crawlEligible(route)||j.accept_credits!==1)return reply({error:'eligible_path_uuid_and_one_credit_consent_required'},400);
   // Page zero is outside /retrieve's 1..10000 range. Keep only a receipt so withdrawals take effect on retries.
   const lookup=()=>first(db,'SELECT page,response_json,created_at FROM bulk_usage WHERE client_id=? AND request_id=?',client.id,id);
   const existing=await lookup();
   if(!existing&&client.balance<1)return reply({error:'credits_required',catalog:ROOT+'/catalog',access:buyerAccess(u.origin)},402);
   const url='https://grokarchivehub.com'+route;
   const response=await readPublic(new Request(url,{headers:{Accept:'text/html'},redirect:'manual'}));
   if(response.status!==200||!/^text\/html\b/i.test(response.headers.get('Content-Type')||'')||
      response.headers.has('Set-Cookie')||/private/i.test(response.headers.get('Cache-Control')||'')||
      /noindex/i.test(response.headers.get('X-Robots-Tag')||''))return reply({error:'page_unavailable'},404);
   const html=await response.text();
   if(!html||html.length>1500000||/<meta[^>]+noindex/i.test(html))return reply({error:'page_unavailable'},404);
   const receipt=JSON.stringify({url,sha256:await sha(html)});
   if(!existing){
    try{await run(db,'INSERT OR IGNORE INTO bulk_usage(client_id,request_id,page,units,response_json,created_at) VALUES(?,?,?,?,?,?)',client.id,id,0,1,receipt,now());}
    catch(e){if(/insufficient_credits/.test(String(e)+String(e.cause)))return reply({error:'credits_required'},402);throw e;}
   }
   const saved=existing||await lookup();
   if(!saved)throw Error('ledger_unavailable');
   if(saved.page!==0||saved.response_json!==receipt)return reply({error:'request_id_conflict_or_changed_content'},409);
   if(!(await first(db,'SELECT enabled FROM bulk_clients WHERE id=?',client.id))?.enabled)return reply({error:'invalid_client'},401);
   return reply({url,request_id:id,units:1,html});
  }
  if(path===ROOT+'/retrieve'&&method==='POST'){
   const j=await body(request),id=j.request_id,page=j.page;
   if(!uuid.test(id||'')||!Number.isSafeInteger(page)||page<1||page>10000)return reply({error:'invalid_page_or_request_id'},400);
   let prior=await first(db,'SELECT page,response_json FROM bulk_usage WHERE client_id=? AND request_id=?',client.id,id);
   if(prior)return prior.page===page?reply(JSON.parse(prior.response_json)):reply({error:'request_id_conflict'},409);
   if(client.balance<1)return reply({error:'credits_required',catalog:ROOT+'/catalog',access:buyerAccess(u.origin)},402);
   const data=await publicPage(page);if(!data)return reply({error:'page_not_found'},404);
   try{await run(db,'INSERT OR IGNORE INTO bulk_usage(client_id,request_id,page,units,response_json,created_at) VALUES(?,?,?,?,?,?)',client.id,id,page,data.units,JSON.stringify(data),now());}
   catch(e){if(String(e).includes('insufficient_credits'))return reply({error:'credits_required'},402);throw e;}
   prior=await first(db,'SELECT page,response_json FROM bulk_usage WHERE client_id=? AND request_id=?',client.id,id);
   if(!prior)throw Error('ledger_unavailable');
   if(!(await first(db,'SELECT enabled FROM bulk_clients WHERE id=?',client.id))?.enabled)return reply({error:'invalid_client'},401);
   return prior.page===page?reply(JSON.parse(prior.response_json)):reply({error:'request_id_conflict'},409);
  }
  return reply({error:'unknown_route_or_method'},404);
 }catch(e){if(/registration_limit|order_limit/.test(String(e?.cause||e)))return reply({error:'rate_limited'},429);return reply({error:e instanceof SyntaxError||e.message==='invalid_body'?'invalid_body':'bulk_service_unavailable'},e instanceof SyntaxError||e.message==='invalid_body'?400:503);}
}
