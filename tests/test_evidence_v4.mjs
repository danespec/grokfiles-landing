import assert from 'node:assert/strict';
import {evidence} from '../content/evidence-v4.mjs';
import {ATLAS_BUNDLED_PUBLICATION as atlas} from '../content/atlas-bundled-publication.mjs';
import {askSourceWithdrawn} from '../content/ask-editorial-extraction.mjs';
import fs from 'node:fs';
const data=JSON.parse(fs.readFileSync('atlas/data.json'));
const blocked=new Set(Object.entries(data).filter(([k])=>k.startsWith('privacy_minimized')).flatMap(([,v])=>v));
const cards=evidence(atlas,(u,i)=>askSourceWithdrawn({},u,i));
assert.equal(new Set(cards.map(c=>c.id)).size,7);
for(const c of cards) {
 const row=data.stories.find(s=>s.id===c.story);
 assert.equal(row.tier,c.confidence);
 assert(!c.withdrawn && c.limit && !/established contradiction/i.test(c.review));
 for(const id of [c.support[0],c.comparison[0]].filter(Boolean)) {
   assert(!blocked.has(id)&&row.anchors.some(a=>a.includes(id))&&row.entry_markdown.includes(id),id);
   assert(!evidence(atlas,(u,ids)=>ids.includes(id)).some(x=>x.id===c.id));
 }
}
assert.deepEqual(evidence({...atlas,catalog:{}},()=>false),[]);
console.log('PASS seven publication-bound comparisons, protection and withdrawal checks');
for(const c of cards){
  assert(['Discrepancy','Missing evidence','Unresolved'].includes(c.classification));
  assert(c.highlights.length===2&&c.highlights.every((h,i)=>h&&[c.support,c.comparison][i][1].includes(h)));
}
