import assert from 'node:assert/strict';
import worker from '../_worker.js';

const env={GAH_EXACT_CACHE_ENABLED:'true',GAH_SEC_RATE_LIMITER:{
  idFromName:x=>x,get:()=>({fetch:async()=>Response.json({limited:false})})
}};
const id='EFTA00013764';
let status=200, calls=0;
const original=globalThis.fetch;
const NativeRequest=globalThis.Request;
// Node requires an explicit duplex option for streaming bodies.
globalThis.Request=class extends NativeRequest { constructor(input,init){super(input,{duplex:"half",...init})} };
globalThis.fetch=async request=>{
  if(new URL(request.url||request).pathname!=='/api/search')return new Response(null,{status:404});
  ++calls;
  return Response.json(status===200?{ok:true,hits:[{efta_id:id,id,title:id}]}:
    {error:'prepaid_access_required',hits:[{id}],query:id,results:[{id}]},{status});
};
const search=(q=id,agent='Browser fixture')=>worker.fetch(new Request('https://grokarchivehub.com/api/search',{
  method:'POST',headers:{'Content-Type':'application/json','User-Agent':agent},
  body:JSON.stringify({q,query:q,tag:'All',fast:true,no_ai:true,limit:10})
}),env);
try{
  const allowed=await search();
  assert.equal(allowed.status,200);
  assert((await allowed.json()).hits.some(h=>(h.id||h.efta_id)===id));
  for(const code of [402,401,403,429]){
    status=code;
    for(const query of [id,'custody']){
      const before=calls;
      const r=await search(query);
      assert.equal(r.status,code);
      assert.equal(calls,before+1);
      assert.match(r.headers.get('cache-control'),/no-store/);
      const data=await r.json();
      assert(!JSON.stringify(data).includes(id));
      assert(!data.hits&&!data.results&&!data.document_bundle_url);
      if(code===402)assert.equal(data.checkout,'https://grokarchivehub.com/api/bulk/v1/purchase');
    }
  }
  status=200;
  assert.equal((await search()).status,200);
  const before=calls;
  assert.equal((await search(id,'GPTBot')).status,403);
  assert.equal(calls,before);
  console.log('PASS free search, access denial isolation, restored access and crawler policy');
}finally{globalThis.fetch=original;globalThis.Request=NativeRequest}
