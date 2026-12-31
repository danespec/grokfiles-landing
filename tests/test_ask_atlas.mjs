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
for(const [query,id] of [
 ['Which records connect investigations 4 and 24?','EFTA00039416'],
 ['What evidence contradicts the credit advice?','EFTA01670187'],
 ['What remains unverified?','EFTA00018976'],
 ['Which records are missing?','EFTA00013783'],
 ['Which documents support the indictment timeline?','EFTA00009747'],
 ['How has the notification account changed over time?','EFTA00014082']
]){
 const a=await ask(query);
 assert(!a.answer_abstained&&a.answer.includes(id),query);
 assert(a.answer_claims.every(c=>c.citations.length&&c.publication_sha256&&c.limitation));
}
assert((await ask('What evidence contradicts this statement?')).answer_abstained);
assert((await ask('What evidence contradicts the credit advice and proves guilt?')).answer_abstained);
assert((await ask('What evidence contradicts the credit advice?',{GAH_ASK_WITHDRAWN_SOURCES:'["EFTA01670187"]'})).answer_abstained);
console.log('PASS evidence comparison questions, ambiguity and withdrawal');
const compared=await ask('Compare EFTA01670187');
assert.equal(compared.answer_claims[0].classification,'Discrepancy');
assert.equal(compared.answer_claims[0].claim_id,'credit-amount');
assert((await ask('Compare EFTA01670187',{GAH_ASK_WITHDRAWN_SOURCES:'["EFTA01273155"]'})).answer_abstained);
assert((await ask('Compare EFTA99999999')).answer_abstained);
