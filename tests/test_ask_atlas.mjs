import assert from 'node:assert/strict';
import worker from '../_worker.js';
const env={GAH_PASSAGE_ENABLED:'true',GAH_SEC_RATE_LIMITER:{idFromName:x=>x,get:()=>({fetch:async()=>Response.json({limited:false})})}};
const post=(question,overrides={})=>worker.fetch(new Request('https://grokarchivehub.com/api/ai/query',{
 method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({question})}),{...env,...overrides});
const ask=async (...args)=>(await post(...args)).json();
const q='Which documents do Atlas stories 4 and 24 share?';
const result=await ask(q);
assert.equal(result.answer_abstained,false);
assert.deepEqual(result.answer_claims[0].citations.map(c=>c.story).sort(),['24','4']);
assert.match(result.answer,/EFTA00039416/);
assert.match((await ask('Which stories cite EFTA01249981?')).answer,/DS9 archive copy/);
assert((await ask('Which documents do Atlas stories 1 and 99 share?')).answer_abstained);
assert((await ask('Do Atlas stories 4 and 24 prove wrongdoing?')).answer_abstained);
assert((await ask(q,{GAH_ASK_WITHDRAWN_SOURCES:'["EFTA00039416"]'})).answer_abstained);
assert((await ask(q,{GAH_ASK_WITHDRAWN_PUBLICATIONS:'["https://grokarchivehub.com/atlas/"]'})).answer_abstained);
assert.equal((await post(q,{GAH_SEC_RATE_LIMITER:undefined})).status,503);
console.log('PASS Atlas Ask membership, provenance, abstention, withdrawals and rate guard');
