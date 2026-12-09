// GAH prepaid retrieval pilot. Sandbox only; no live funds or public-route changes.
const ROOT='/api/bulk/v1', PP='https://api-m.sandbox.paypal.com';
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
const enabled=e=>e.GAH_BULK_SANDBOX_ENABLED==='true'&&e.GAH_BULK_DB?.prepare;
const paymentReady=e=>Boolean(e.PAYPAL_SANDBOX_CLIENT_ID&&e.PAYPAL_SANDBOX_CLIENT_SECRET&&e.GAH_BULK_SANDBOX_MERCHANT_ID);
async function body(req){
 const r=req.body?.getReader();if(!r)throw Error('invalid_body');
 let n=0,parts=[];
 try{for(;;){const {done,value}=await r.read();if(done)break;n+=value.byteLength;if(n>4096){await r.cancel();throw Error('invalid_body');}parts.push(value);}}finally{r.releaseLock();}
 const bytes=new Uint8Array(n);let i=0;for(const v of parts){bytes.set(v,i);i+=v.length;}
 const j=JSON.parse(new TextDecoder().decode(bytes));if(!j||typeof j!=='object'||Array.isArray(j))throw Error('invalid_body');return j;
}
async function paypal(env,path,method='GET',data,idem){
 const auth=await fetch(PP+'/v1/oauth2/token',{method:'POST',headers:{Authorization:'Basic '+btoa(env.PAYPAL_SANDBOX_CLIENT_ID+':'+env.PAYPAL_SANDBOX_CLIENT_SECRET),'Content-Type':'application/x-www-form-urlencoded'},body:'grant_type=client_credentials',redirect:'error',signal:AbortSignal.timeout(8000)});
 if(!auth.ok)throw Error('provider_unavailable');
 const j=await auth.json();if(j.token_type!=='Bearer'||!j.access_token)throw Error('provider_unavailable');
 const headers={Authorization:'Bearer '+j.access_token,Accept:'application/json','Content-Type':'application/json'};
 if(idem)headers['PayPal-Request-Id']=idem;
 const r=await fetch(PP+path,{method,headers,body:data===undefined?undefined:JSON.stringify(data),redirect:'error',signal:AbortSignal.timeout(12000)});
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
 const r=await fetch(url,{redirect:'error',signal:AbortSignal.timeout(12000),headers:{Accept:'text/html'}});
 if(r.status===404)return null;
 if(!r.ok||!r.headers.get('X-Robots-Tag')?.toLowerCase().startsWith('index,follow'))throw Error('source_unavailable');
 const html=await r.text();
 if(html.length>262144||!html.includes('href="'+url+'"'))throw Error('source_unavailable');
 const ids=[...html.matchAll(/<th scope="row">(EFTA[0-9]{8})<[/]th><td>PDF recorded<[/]td>/g)].map(m=>m[1]);
 if(!ids.length||ids.length>100||new Set(ids).size!==ids.length)throw Error('source_unavailable');
 return {source:url,records:ids.map(id=>({id,classification:'PDF recorded'})),units:ids.length};
}
export async function bulkCredits(request,env,admin){
 const u=new URL(request.url),path=u.pathname,method=request.method;
 if(u.hostname!=='grokarchivehub.com'&&!u.hostname.endsWith('.gah-staging-517b8499.pages.dev')&&!(u.hostname==='gah-bulk-sandbox.pages.dev'&&env.GAH_BULK_SANDBOX_HOST===u.hostname))return reply({error:'not_found'},404);
 if(path===ROOT+'/catalog'&&method==='GET')return reply({schema:'gah.bulk-credits.v1',mode:enabled(env)?'sandbox':'disabled',live_charges:false,payment_configured:paymentReady(env),packages:PACKS,unit:'one returned public metadata record',public_archive_free:true,service:'public document finding-aid export',billing:'prepaid; no automatic charges'});
 if(!enabled(env))return reply({error:'bulk_pilot_disabled',live_charges:false},503);
 const db=env.GAH_BULK_DB;
 try{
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
   return reply({client_id:id,api_key:key,sandbox:true,balance:0},201);
  }
  if(!tokenPattern.test(bearer(request)))return reply({error:'client_key_required'},401);
  const client=await first(db,'SELECT id,balance,enabled FROM bulk_clients WHERE key_hash=?',await sha(bearer(request)));
  if(!client?.enabled)return reply({error:'invalid_client'},401);
  const minute=Math.floor(Date.now()/60000);
  const throttle=await run(db,"UPDATE bulk_clients SET request_count=CASE WHEN request_minute=? THEN request_count+1 ELSE 1 END,request_minute=? WHERE id=? AND enabled=1 AND (request_minute<>? OR request_count<30)",minute,minute,client.id,minute);
  if(throttle.meta?.changes!==1)return reply({error:'rate_limited',retry_after:60},429);
  if(path===ROOT+'/balance'&&method==='GET')return reply({balance:client.balance,sandbox:true});
  if(path===ROOT+'/orders'&&method==='POST'){
   if(!paymentReady(env))return reply({error:'sandbox_payment_not_configured'},503);
   const j=await body(request),id=j.request_id,p=PACKS.find(x=>x.units===j.units);
   if(!uuid.test(id||'')||!p)return reply({error:'invalid_package_or_request_id'},400);
   await run(db,'INSERT OR IGNORE INTO bulk_orders(id,client_id,units,cents,created_at) VALUES(?,?,?,?,?)',id,client.id,p.units,p.amount_minor,now());
   let o=await first(db,'SELECT * FROM bulk_orders WHERE id=?',id);
   if(o.client_id!==client.id||o.units!==p.units)return reply({error:'request_id_conflict'},409);
   if(o.state==='credited')return reply({order_id:id,state:'credited'});
   let provider=o.provider_order?await paypal(env,'/v2/checkout/orders/'+o.provider_order):await paypal(env,'/v2/checkout/orders','POST',{intent:'CAPTURE',purchase_units:[{reference_id:id,custom_id:client.id,amount:{currency_code:'USD',value:(p.amount_minor/100).toFixed(2)}}]},id);
   if(!/^[-A-Z0-9]{6,40}$/.test(provider.id||''))throw Error('provider_unavailable');
   await run(db,'UPDATE bulk_orders SET provider_order=? WHERE id=? AND provider_order IS NULL',provider.id,id);
   o=await first(db,'SELECT * FROM bulk_orders WHERE id=?',id);
   if(o.provider_order!==provider.id)throw Error('provider_unavailable');
   const approval=provider.links?.find(l=>l.rel==='approve'||l.rel==='payer-action')?.href;
   const url=approval?new URL(approval):null;
   return reply({order_id:id,state:provider.status,approval_url:url?.protocol==='https:'&&url.hostname==='www.sandbox.paypal.com'?url.href:null,sandbox:true});
  }
  if(path===ROOT+'/capture'&&method==='POST'){
   if(!paymentReady(env))return reply({error:'sandbox_payment_not_configured'},503);
   const j=await body(request);
   if(!uuid.test(j.order_id||''))return reply({error:'invalid_order'},400);
   const o=await first(db,'SELECT * FROM bulk_orders WHERE id=? AND client_id=?',j.order_id,client.id);
   if(!o?.provider_order)return reply({error:'unknown_order'},404);
   if(o.state==='credited')return reply({state:'credited',units:o.units});
   let provider=await paypal(env,'/v2/checkout/orders/'+o.provider_order);
   if(provider.status==='APPROVED'){
    const u=provider.purchase_units?.[0];
    if(provider.id!==o.provider_order||provider.purchase_units?.length!==1||u?.reference_id!==o.id||u?.custom_id!==client.id||u?.payee?.merchant_id!==env.GAH_BULK_SANDBOX_MERCHANT_ID||u?.amount?.currency_code!=='USD'||u?.amount?.value!==(o.cents/100).toFixed(2))return reply({error:'order_mismatch'},409);
    const active=await first(db,'SELECT enabled FROM bulk_clients WHERE id=?',client.id);
    if(!active?.enabled)return reply({error:'invalid_client'},401);
    await paypal(env,'/v2/checkout/orders/'+o.provider_order+'/capture','POST',{},(await sha('capture:'+o.id)).slice(0,32));
    provider=await paypal(env,'/v2/checkout/orders/'+o.provider_order);
   }
   const cap=verifiedCapture(provider,o,env.GAH_BULK_SANDBOX_MERCHANT_ID);
   if(!cap)return reply({error:'verified_capture_required'},409);
   await run(db,"UPDATE bulk_orders SET capture_id=?,state='credited' WHERE id=? AND state='created'",cap,o.id);
   return reply({state:'credited',units:o.units,sandbox:true});
  }
  if(path===ROOT+'/retrieve'&&method==='POST'){
   const j=await body(request),id=j.request_id,page=j.page;
   if(!uuid.test(id||'')||!Number.isSafeInteger(page)||page<1||page>10000)return reply({error:'invalid_page_or_request_id'},400);
   let prior=await first(db,'SELECT page,response_json FROM bulk_usage WHERE client_id=? AND request_id=?',client.id,id);
   if(prior)return prior.page===page?reply(JSON.parse(prior.response_json)):reply({error:'request_id_conflict'},409);
   if(client.balance<1)return reply({error:'credits_required',catalog:ROOT+'/catalog'},402);
   const data=await publicPage(page);if(!data)return reply({error:'page_not_found'},404);
   try{await run(db,'INSERT OR IGNORE INTO bulk_usage(client_id,request_id,page,units,response_json,created_at) VALUES(?,?,?,?,?,?)',client.id,id,page,data.units,JSON.stringify(data),now());}
   catch(e){if(String(e).includes('insufficient_credits'))return reply({error:'credits_required'},402);throw e;}
   prior=await first(db,'SELECT page,response_json FROM bulk_usage WHERE client_id=? AND request_id=?',client.id,id);
   if(!prior)throw Error('ledger_unavailable');
   if(!(await first(db,'SELECT enabled FROM bulk_clients WHERE id=?',client.id))?.enabled)return reply({error:'invalid_client'},401);
   return prior.page===page?reply(JSON.parse(prior.response_json)):reply({error:'request_id_conflict'},409);
  }
  return reply({error:'unknown_route_or_method'},404);
 }catch(e){return reply({error:e instanceof SyntaxError||e.message==='invalid_body'?'invalid_body':'bulk_service_unavailable'},e instanceof SyntaxError||e.message==='invalid_body'?400:503);}
}
