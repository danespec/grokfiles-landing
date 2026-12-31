import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {readFileSync} from 'node:fs';
import {bulkCredits} from '../workers/lib/bulk-credits.mjs';
import worker from '../_worker.js';
function database(live){
 const sql=new DatabaseSync(':memory:');
 for(const p of ['schema.sql',...(live?['live-schema.sql']:[]),'commerce.sql'])sql.exec(readFileSync(new URL('../workers/bulk-credits/'+p,import.meta.url),'utf8'));
 const db={prepare(q){return {bind(...a){return {
  all:async()=>({results:sql.prepare(q).all(...a)}),
  first:async()=>sql.prepare(q).get(...a)||null,
  run:async()=>{const r=sql.prepare(q).run(...a);return {success:true,meta:{changes:Number(r.changes)}};}
 };}};},async batch(stmts){sql.exec('BEGIN');try{const r=[];for(const s of stmts)r.push(await s.run());sql.exec('COMMIT');return r;}catch(e){sql.exec('ROLLBACK');throw e;}}};
 return {sql,db};
}
const {sql,db}=database(true),sandbox=database(false);
const env={GAH_BULK_LIVE_ENABLED:'true',GAH_BULK_LIVE_DB:db,PAYPAL_LIVE_CLIENT_ID:'fixture-only',PAYPAL_LIVE_CLIENT_SECRET:'fixture-only',GAH_BULK_LIVE_MERCHANT_ID:'TESTMERCHANT',GAH_BULK_LIVE_WEBHOOK_ID:'TESTWEBHOOK'};
const root='https://grokarchivehub.com/api/bulk/v1';
const admin=r=>r.headers.get('Authorization')==='Bearer test-operator';
async function call(path,{method='GET',key='',data,config=env,headers={},host=root}={}){
 const r=await bulkCredits(new Request(host+path,{method,headers:{Authorization:'Bearer '+key,'Content-Type':'application/json',...headers},body:data===undefined?undefined:JSON.stringify(data)}),config,admin);
 return [r.status,await r.json()];
}
const original=globalThis.fetch;
let orderNumber=0,captures=0,validSignature=true;
const orders=new Map();
globalThis.fetch=async(u,opt={})=>{
 assert.equal(opt.redirect,'manual');
 const url=new URL(u);assert.equal(url.hostname,'api-m.paypal.com','All provider requests are simulated; no external network');
 if(url.pathname==='/v1/oauth2/token')return Response.json({token_type:'Bearer',access_token:'mock'});
 if(url.pathname==='/v1/notifications/verify-webhook-signature'){
  const b=JSON.parse(opt.body);assert.equal(b.webhook_id,'TESTWEBHOOK');assert(b.transmission_sig);
  return Response.json({verification_status:validSignature?'SUCCESS':'FAILURE'});
 }
 if(url.pathname==='/v2/checkout/orders'&&opt.method==='POST'){
  const b=JSON.parse(opt.body);assert.equal(b.intent,'CAPTURE');assert.equal(b.payment_source.paypal.experience_context.user_action,'PAY_NOW');assert.equal(b.payment_source.paypal.experience_context.shipping_preference,'NO_SHIPPING');
  const id='ORDERTEST'+(++orderNumber);
  const order={id,status:'CREATED',purchase_units:b.purchase_units.map(x=>({...x,payee:{merchant_id:'TESTMERCHANT'}})),links:[{rel:'payer-action',href:'https://www.paypal.com/checkoutnow?token='+id}]};
  orders.set(id,order);return Response.json(order);
 }
 const m=/^\/v2\/checkout\/orders\/([^/]+)(\/capture)?$/.exec(url.pathname);assert(m);
 const o=orders.get(m[1]);assert(o);
 if(m[2]){assert.equal(o.status,'APPROVED');captures++;o.status='COMPLETED';o.purchase_units[0].payments={captures:[{id:'CAPTURE'+m[1],status:'COMPLETED',final_capture:true,amount:o.purchase_units[0].amount}]};return Response.json(o);}
 return Response.json(o);
};
try{
 const r=await worker.handleStagingFetch(new Request(root+'/catalog'),{});assert.equal(r.status,200);assert.equal((await r.json()).mode,'disabled');
 const paused={...env,GAH_BULK_LIVE_ENABLED:'false'};
 const pausedCatalog=(await call('/catalog',{config:paused}))[1];assert.equal(pausedCatalog.live_charges,false);assert.equal(pausedCatalog.payment_configured,true);
 assert.equal((await call('/orders',{method:'POST',config:paused}))[0],503);
 assert.equal((await call('/webhook',{method:'POST',config:paused,data:{}}))[0],400);
 assert.equal((await call('/catalog',{config:{...env,GAH_BULK_LIVE_WEBHOOK_ID:undefined}}))[1].live_charges,false);
 assert.equal((await call('/catalog',{config:{...env,GAH_BULK_LIVE_DB:sandbox.db}}))[1].live_charges,false);
 assert.equal((await call('/catalog',{config:{...env,MEMBERS_DB:db}}))[1].live_charges,false);
 assert.equal((await call('/catalog',{host:'https://gah-bulk-sandbox.pages.dev/api/bulk/v1',config:{...env,GAH_BULK_SANDBOX_HOST:'gah-bulk-sandbox.pages.dev'}}))[1].live_charges,false);
 assert.equal((await call('/catalog'))[1].live_charges,true);
 assert.equal((await call('/operator/client',{method:'POST'}))[0],401);
 const [status,c]=await call('/operator/client',{method:'POST',key:'test-operator'});assert.equal(status,201);assert.equal(c.sandbox,false);
 const req=(path,data)=>call(path,{method:'POST',key:c.api_key,data});
 const id=crypto.randomUUID();
 assert.equal((await req('/orders',{request_id:id,units:1000}))[0],400);
 assert.equal((await req('/orders',{request_id:id,units:1000,accept_price:true,amount_minor:99,currency:'USD'}))[0],400);
 const pack={request_id:id,units:1000,accept_price:true,amount_minor:100,currency:'USD'};
 const [ok,o]=await req('/orders',pack);assert.equal(ok,200);assert.match(o.approval_url,/^https:\/\/www.paypal.com\//);
 assert.equal((await req('/capture',{order_id:id}))[0],409);assert.equal(captures,0);
 orders.get('ORDERTEST1').status='APPROVED';
 assert.equal((await req('/capture',{order_id:id}))[0],200);
 assert.equal((await req('/capture',{order_id:id}))[0],200);assert.equal(captures,1);
 assert.equal((await call('/balance',{key:c.api_key}))[1].balance,1000);
 const h={'paypal-auth-algo':'SHA256withRSA','paypal-cert-url':'https://api.paypal.com/cert/test','paypal-transmission-id':'test','paypal-transmission-sig':'test','paypal-transmission-time':'test'};
 const event={id:'WH-TESTEVENT1',event_type:'PAYMENT.CAPTURE.REFUNDED',resource:{links:[{rel:'up',href:'https://api.paypal.com/v2/payments/captures/CAPTUREORDERTEST1'}]}};
 assert.equal((await call('/webhook',{method:'POST',data:event}))[0],400);
 validSignature=false;assert.equal((await call('/webhook',{method:'POST',data:event,headers:h}))[0],401);
 assert.equal((await call('/balance',{key:c.api_key}))[0],200);
 validSignature=true;assert.equal((await call('/webhook',{method:'POST',data:event,headers:h,config:paused}))[0],200);
 assert.equal((await call('/webhook',{method:'POST',data:event,headers:h}))[0],200);
 assert.equal((await call('/balance',{key:c.api_key}))[0],401);
 assert.equal(sql.prepare('SELECT COUNT(*) AS n FROM bulk_payment_holds').get().n,1);
 assert.equal(sql.prepare('SELECT COUNT(*) AS n FROM bulk_ledger').get().n,1);
 const [,c2]=await call('/operator/client',{method:'POST',key:'test-operator'}),id2=crypto.randomUUID();
 const req2=(path,data)=>call(path,{method:'POST',key:c2.api_key,data});
 assert.equal((await req2('/orders',{...pack,request_id:id2}))[0],200);
 orders.get('ORDERTEST2').status='APPROVED';
 const reversed={id:'WH-TESTEVENT2',event_type:'CHECKOUT.PAYMENT-APPROVAL.REVERSED',resource:{id:'ORDERTEST2'}};
 assert.equal((await call('/webhook',{method:'POST',data:reversed,headers:h}))[0],200);
 assert.equal((await req2('/capture',{order_id:id2}))[0],401);assert.equal(captures,1);
 assert.throws(()=>sql.prepare("UPDATE bulk_orders SET capture_id=?,state='credited' WHERE id=?").run('CAPTUREORDERTEST2',id2));
 assert.equal(sandbox.sql.prepare('SELECT COUNT(*) AS n FROM bulk_orders').get().n,0);
 console.log('PASS live-mode isolation, disabled-by-default, explicit price acceptance, approved payment only, exact capture, signature checks, refund/dispute hold, event replay and ledger isolation (mock provider)');
}finally{globalThis.fetch=original;}

const reg=()=>call('/register',{method:'POST',headers:{'CF-Connecting-IP':'192.0.2.2'},data:{accept_terms:true}});
const [created,account]=await reg();assert.equal(created,201);assert.match(account.api_key,/^gahbulk_[0-9a-f]{64}$/);
assert.notEqual(sql.prepare('SELECT key_hash FROM bulk_clients WHERE id=?').get(account.client_id).key_hash,account.api_key);
assert.equal((await call('/history',{key:account.api_key}))[0],200);
assert.equal((await call('/operator/metrics',{key:account.api_key}))[0],401);
const rotated=(await call('/rotate',{method:'POST',key:account.api_key}))[1].api_key;
assert.equal((await call('/balance',{key:account.api_key}))[0],401);
assert.equal((await call('/balance',{key:rotated}))[1].balance,0);
assert.equal((await call('/revoke',{method:'POST',key:rotated,data:{confirm:true}}))[0],200);
assert.equal((await call('/balance',{key:rotated}))[0],401);
for(let i=0;i<3;i++)assert.equal((await reg())[0],201);
const count=sql.prepare('SELECT count(*) AS n FROM bulk_clients').get().n;
assert.equal((await reg())[0],429);
assert.equal(sql.prepare('SELECT count(*) AS n FROM bulk_clients').get().n,count);
assert.equal((await call('/operator/metrics',{key:'test-operator'}))[1].periods['1'].registrations,4);
{
 const isolated=database(true), config={...env,GAH_BULK_LIVE_DB:isolated.db};
 const [,buyer]=await call('/operator/client',{method:'POST',key:'test-operator',config});
 const check=path=>call('/compatibility?path='+encodeURIComponent(path),{config});
 const [status,quote]=await check('/');
 assert.equal(status,200);
 assert.equal(quote.access.automatic_payment,false);
 assert.equal(quote.access.minimum_usd,'1.00');
 assert.equal(quote.credits_charged,0);
 assert.equal(quote.availability_checked,false);
 assert.equal(quote.request.endpoint,root+'/crawl');
 assert.equal((await call('/compatibility?path=/&path=/',{config}))[0],400);
 for(const path of ['/members','//example.org','/news/../private','/search','/file.pdf','/api/bulk/v1/crawl']){
  const [,q]=await check(path);
  assert.equal(q.supported_path,false);
  assert.equal(q.request,null);
 }
 assert.equal(isolated.sql.prepare('SELECT count(*) AS n FROM bulk_usage').get().n,0);
 const input=quote.request.body;
 const post=(data,headers={})=>new Request(root+'/crawl',{method:'POST',headers:{'Content-Type':'application/json',Authorization:'Bearer '+buyer.api_key,...headers},body:JSON.stringify(data)});
 const read=async r=>{
  assert.equal(r.headers.has('Authorization'),false);
  assert.equal(r.headers.has('Cookie'),false);
  return new Response('<html>Public page</html>',{headers:{'Content-Type':'text/html'}});
 };
 const run=(data,render=read)=>bulkCredits(post(data),config,admin,render);
 assert.equal((await run(input)).status,402);
 const balance=()=>isolated.sql.prepare('SELECT balance FROM bulk_clients').get().balance;
 isolated.sql.exec('UPDATE bulk_clients SET balance=3');
 for(const path of ['/admin','/api/bulk/v1/crawl','//example.org','/news/../private','/news/x?q=1','/members/','/news/%2f'])assert.equal((await run({...input,path})).status,400);
 assert.equal((await run({...input,accept_credits:0})).status,400);
 assert.equal((await run(input,()=>new Response('Gone',{status:410}))).status,404);
 assert.equal(balance(),3);
 for(const result of await Promise.all([run(input),run(input)]))assert.equal(result.status,200);
 assert.equal(balance(),2);
 assert.equal((await run({...input,path:'/news/other'})).status,409);
 assert.equal((await run(input,()=>new Response('changed',{headers:{'Content-Type':'text/html'}}))).status,409);
 assert.equal(balance(),2);
 for(const agent of ['GPTBot/1.2','OAI-SearchBot','ClaudeBot','PerplexityBot','Amazonbot']){
  const r=await worker.fetch(new Request('https://grokarchivehub.com/',{headers:{'User-Agent':agent}}),config,{});
  assert.equal(r.status,402);
  assert.equal((await r.json()).crawl,root+'/crawl');
 }
 config.ASSETS={fetch:async()=>new Response(readFileSync(new URL('../index.html',import.meta.url)),{headers:{'Content-Type':'text/html'}})};
 const actual=await worker.handleStagingFetch(post({...input,request_id:crypto.randomUUID()}),config);
 assert.equal(actual.status,200);
 assert.match((await actual.json()).html,/Grok Archive Hub/i);
 assert.equal(balance(),1);
 console.log('Paid page gate, isolated ledger, replay and anonymous homepage passed');
}

// Run the browser bootstrap without any Worker globals or bundler helpers.
{
 const {runInNewContext}=await import('node:vm');
 const {page}=await import('../workers/lib/bulk-page.mjs');
 for(const kind of ['purchase','dashboard']){
  const text=await page('https://grokarchivehub.com',kind).text();
  const script=text.match(/<script nonce="[^"]+">([\s\S]*?)<\/script>/)[1];
  const load={};let click;
  assert.doesNotMatch(script,/__name\(/);
  runInNewContext(script,{BroadcastChannel:class {},document:{
   getElementById:()=>load,addEventListener:(name,cb)=>{if(name==='click')click=cb;}
  }},{timeout:1000});
  assert.equal(typeof (kind==='purchase'?click:load.onclick),'function');
 }
 console.log('Isolated purchase and dashboard browser bootstrap passed');
}
