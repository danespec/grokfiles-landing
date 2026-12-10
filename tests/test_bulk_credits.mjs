import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {readFileSync} from 'node:fs';
import {bulkCredits} from '../workers/lib/bulk-credits.mjs';
const sql=new DatabaseSync(':memory:');
sql.exec(readFileSync(new URL('../workers/bulk-credits/schema.sql',import.meta.url),'utf8'));
sql.exec(readFileSync(new URL('../workers/bulk-credits/commerce.sql',import.meta.url),'utf8'));
const db={async batch(stmts){sql.exec('BEGIN');try{for(const s of stmts)await s.run();sql.exec('COMMIT');}catch(e){sql.exec('ROLLBACK');throw e;}},prepare(q){return {bind(...a){return {
 first:async()=>sql.prepare(q).get(...a)||null,
 run:async()=>{const r=sql.prepare(q).run(...a);return {success:true,meta:{changes:Number(r.changes)}};}
};}};}};
const env={GAH_BULK_DB:db,GAH_BULK_SANDBOX_ENABLED:'true',PAYPAL_SANDBOX_CLIENT_ID:'test-id',PAYPAL_SANDBOX_CLIENT_SECRET:'test-secret',GAH_BULK_SANDBOX_MERCHANT_ID:'TESTMERCHANT'};
const root='https://grokarchivehub.com/api/bulk/v1';
const admin=r=>r.headers.get('Authorization')==='Bearer test-operator';
async function call(path,{method='GET',key='',data,config=env}={}){
 const r=await bulkCredits(new Request(root+path,{method,headers:{Authorization:'Bearer '+key,'Content-Type':'application/json'},body:data===undefined?undefined:JSON.stringify(data)}),config,admin);
 return [r.status,await r.json()];
}
let captureCalls=0,createCalls=0,sourceCalls=0,order,mode='CREATED',wrongMerchant=false,wrongAmount=false,sourceFailure=false,redirected=false;
const originalFetch=globalThis.fetch;
globalThis.fetch=async(u,options={})=>{
 assert.equal(options.redirect,'manual');
 const url=String(u);
 assert(!url.includes('api-m.paypal.com'),'Live provider must never be used');
 if(url.endsWith('/v1/oauth2/token'))return redirected?new Response(null,{status:302,headers:{Location:'https://example.invalid'}}):Response.json({token_type:'Bearer',access_token:'sandbox-token'});
 if(url.endsWith('/v2/checkout/orders')&&options.method==='POST'){
  createCalls++;const p=JSON.parse(options.body);
  order={id:'TESTORDER123',status:'CREATED',purchase_units:p.purchase_units.map(x=>({...x,payee:{merchant_id:'TESTMERCHANT'}}))};
  return Response.json({...order,links:[{rel:'approve',href:'https://www.sandbox.paypal.com/checkoutnow?token=TESTORDER123'}]});
 }
 if(url.endsWith('/capture')){
  captureCalls++;mode='COMPLETED';return Response.json({status:'COMPLETED'});
 }
 if(url.endsWith('/TESTORDER123')){
  const o=structuredClone(order);o.status=mode;
  if(wrongMerchant)o.purchase_units[0].payee.merchant_id='WRONG';
  if(wrongAmount)o.purchase_units[0].amount.value='99.99';
  if(mode==='COMPLETED')o.purchase_units[0].payments={captures:[{id:'TESTCAPTURE1',status:'COMPLETED',final_capture:true,amount:{currency_code:'USD',value:wrongAmount?'99.99':'1.00'}}]};
  return Response.json(o);
 }
 if(url.startsWith('https://wiki.grokarchivehub.com/catalog/finding-aids/')){
  sourceCalls++;
  if(sourceFailure)return new Response('',{status:503});
  const rows=Array.from({length:100},(_,i)=>'<tr><th scope="row">EFTA'+String(99000000+i)+'</th><td>PDF recorded</td></tr>').join('');
  return new Response('<link rel="canonical" href="'+url+'">'+rows,{headers:{'X-Robots-Tag':'index,follow'}});
 }
 throw Error('unexpected outbound route');
};
try{
 assert.equal((await call('/catalog',{config:{}}))[1].mode,'disabled');
 assert.equal((await call('/retrieve',{method:'POST',config:{}}))[0],503);
 assert.equal((await call('/operator/client',{method:'POST'}))[0],401);
 const [status,client]=await call('/operator/client',{method:'POST',key:'test-operator'});
 assert.equal(status,201);const key=client.api_key;
 assert(!JSON.stringify(sql.prepare('SELECT * FROM bulk_clients').all()).includes(key),'No plaintext key stored');
 const id=crypto.randomUUID(),req=(path,data)=>call(path,{method:'POST',key,data});
 assert.equal((await req('/retrieve',{request_id:crypto.randomUUID(),page:1}))[0],402);
 assert.equal(sourceCalls,0);
 assert.equal((await req('/orders',{request_id:id,units:1001}))[0],400);
 redirected=true;assert.equal((await req('/orders',{request_id:id,units:1000}))[0],503);assert.equal(createCalls,0);redirected=false;
 assert.equal((await req('/orders',{request_id:id,units:1000}))[0],200);
 assert.equal((await req('/orders',{request_id:id,units:1000}))[0],200);
 assert.equal(createCalls,1);
 assert.equal((await req('/capture',{order_id:id}))[0],409);assert.equal(captureCalls,0);
 mode='APPROVED';wrongMerchant=true;assert.equal((await req('/capture',{order_id:id}))[0],409);assert.equal(captureCalls,0);
 wrongMerchant=false;wrongAmount=true;assert.equal((await req('/capture',{order_id:id}))[0],409);assert.equal(captureCalls,0);
 wrongAmount=false;assert.equal((await req('/capture',{order_id:id}))[0],200);
 assert.equal((await req('/capture',{order_id:id}))[0],200);assert.equal(captureCalls,1);
 assert.equal((await call('/balance',{key}))[1].balance,1000);
 const rid=crypto.randomUUID();
 assert.equal((await req('/retrieve',{request_id:rid,page:1}))[1].units,100);
 assert.equal((await req('/retrieve',{request_id:rid,page:1}))[0],200);
 assert.equal((await req('/retrieve',{request_id:rid,page:2}))[0],409);
 assert.equal((await call('/balance',{key}))[1].balance,900);
 sourceFailure=true;assert.equal((await req('/retrieve',{request_id:crypto.randomUUID(),page:1}))[0],503);
 sourceFailure=false;assert.equal((await call('/balance',{key}))[1].balance,900);
 // Real SQLite constraint test: insufficient funds rolls back usage and ledger.
 assert.throws(()=>sql.prepare('INSERT INTO bulk_usage VALUES(?,?,?,?,?,?)').run(client.client_id,'overspend',1,101,'{}','now'));
 sql.prepare('UPDATE bulk_clients SET balance=50 WHERE id=?').run(client.client_id);
 assert.equal((await req('/retrieve',{request_id:crypto.randomUUID(),page:1}))[0],402);
 assert.equal(sql.prepare('SELECT balance FROM bulk_clients WHERE id=?').get(client.client_id).balance,50);
 assert.equal(sql.prepare('SELECT COUNT(*) AS n FROM bulk_usage').get().n,1);
 assert.equal(sql.prepare('SELECT COUNT(*) AS n FROM bulk_ledger').get().n,2);
 sql.prepare('UPDATE bulk_clients SET request_minute=?,request_count=30 WHERE id=?').run(Math.floor(Date.now()/60000),client.client_id);
 assert.equal((await call('/balance',{key}))[0],429);
 assert.equal((await call('/operator/revoke',{method:'POST',key:'test-operator',data:{client_id:client.client_id}}))[0],200);
 assert.equal((await call('/balance',{key}))[0],401);
 console.log('PASS sandbox order approval, merchant and amount validation, exactly-once credit/debit, retry, rate limit, revocation, failed source, disabled mode and public-only source');
}finally{globalThis.fetch=originalFetch;}
