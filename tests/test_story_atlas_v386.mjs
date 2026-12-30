import {HeadHtmlRewriterFixture} from './fixtures/html-rewriter-head.mjs';
globalThis.HTMLRewriter ??= HeadHtmlRewriterFixture;
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import worker from '../_worker.js';
const html=await fs.readFile(new URL('../atlas.html',import.meta.url),'utf8');
const data=JSON.parse(await fs.readFile(new URL('../atlas/data.json',import.meta.url),'utf8'));
const env={ASSETS:{async fetch(input){const path=new URL(typeof input==='string'?input:input.url).pathname;try{const text=await fs.readFile(new URL('..'+path,import.meta.url),'utf8');return new Response(text,{headers:{'Content-Type':path.endsWith('.json')?'application/json':path.endsWith('.txt')?'text/plain':'text/html'}});}catch{return new Response('missing',{status:404});}}}};
for(const path of ['/atlas/','/atlas']){
 const r=await worker.fetch(new Request('https://grokarchivehub.com'+path),env);
 assert.equal(r.status,200,path); const text=await r.text();
 assert(text.includes('href="https://grokarchivehub.com/atlas/"'));
 assert(!/noindex/i.test(r.headers.get('X-Robots-Tag')||''));
 assert.equal((text.match(/class="story-entry"/g)||[]).length,85);
}
const d=await worker.fetch(new Request('https://grokarchivehub.com/atlas/data.json'),env);
assert.equal(d.status,200);assert.equal(d.headers.get('Content-Type'),'application/json; charset=utf-8');
assert.deepEqual(await d.json(),data);assert.equal(data.internal_only,false);
const head=await worker.fetch(new Request('https://grokarchivehub.com/atlas/data.json',{method:'HEAD'}),env);assert.equal(await head.text(),'');
const sitemap=await worker.fetch(new Request('https://grokarchivehub.com/sitemap.xml'),env);
assert.equal(sitemap.status,200);assert((await sitemap.text()).includes('<loc>https://grokarchivehub.com/atlas/</loc>'));
assert.equal(data.stories.filter(x=>x.tier==='confirmed').length,30);
assert.equal(data.stories.filter(x=>x.tier==='probable').length,55);
assert.equal(data.fragments,150);
assert(html.includes('id="story-2"'));assert(html.includes('id="story-p2"'));
assert(html.includes('Florida supervision'));assert(html.includes('Declared NPA breach, June 12, 2009'));
for(const s of data.stories) assert(html.includes('id="story-'+s.id.toLowerCase()+'"'));
console.log('PASS atlas routes, canonical, indexability, sitemap, exact JSON, HEAD, 85 unique story targets, P2 separation');

assert.equal(data.version,'v3.94');
assert.equal(data.stories.reduce((n,s)=>n+s.anchors.length,0),4083);
assert.equal(data.counts.total_entries,235);
assert.equal(data.counts.merged_delivery_references,3439);
assert(html.includes('V3.94') && html.includes('5,393 listing entries processed'));
const prior=JSON.parse(await fs.readFile(new URL('../content/story-atlas-v3122.json',import.meta.url),'utf8'));
for(const before of prior.stories){
 const now=data.stories.find(s=>s.id===before.id);assert(now);
 for(const a of before.anchors)assert(now.anchors.includes(a),before.id+': lost '+a);
 for(const line of before.entry_markdown.trim().split('\n')){if(!/\d{9,}|account[ #:(]*[0-9-]{9,}|\b[VW]-\d+/.test(line))assert(now.entry_markdown.includes(line),before.id+': lost published narrative line');}
}
for(const id of ['P52','P53','P54'])assert(data.stories.some(s=>s.id===id&&s.tier==='probable'));
for(let i=1;i<=11;i++)assert(html.includes('F-40-'+i+'.'));
assert.match(data.stories.find(s=>s.id==='P26').stopping_point,/2021-06-25/);
assert(data.stories.find(s=>s.id==='P26').anchors.some(a=>a.includes('EFTA00040664')));
assert.match(data.stories.find(s=>s.id==='P34').stopping_point,/2018-10-02/);
assert.match(data.stories.find(s=>s.id==='P49').stopping_point,/2020-02-20/);
assert.match(data.stories.find(s=>s.id==='P19').stopping_point,/2019-01-18/);
assert.match(data.stories.find(s=>s.id==='P24').stopping_point,/2020-01-31/);
assert.equal(data.coverage_current.is_ds8_fully_read,false);
assert.equal(data.coverage_current.partial_queue_total,3899+82+4+55+127);
assert.equal(data.coverage_current.partial_image_overlap_ids,86);
assert.equal(data.coverage_current.ds9_current.listing_entries_processed,5393);
assert(html.includes('No current DS8 unopened total has been established'));
assert(!html.includes('Gary Bloxsome (Interlochen'));
assert(html.includes('withdrawn pending source review'));
for(const phrase of ['Elle mag','half Asian','Huge breasts','her husband, mother and three minor children','V-27','W-11'])assert(!html.includes(phrase),phrase);
assert(!/account \d{9,}/i.test(html));
assert(html.includes('[account identifier withheld]'));
assert(html.includes('atlas-v386.css') && html.includes('atlas-v386.js'));
assert(html.includes('citation-only') && html.includes('not independent proofs'));
console.log('PASS all published references and narratives retained; restored stories/fragments, later endpoints, privacy, evidence roles and honest coverage');

const merged=JSON.parse(await fs.readFile(new URL("../content/story-atlas-v386.json",import.meta.url),"utf8"));
for(const before of merged.stories){const now=data.stories.find(s=>s.id===before.id);for(const key of ["title","tier","endpoint","stopping_point","span"])if(!(before.id==="P34"&&["endpoint","stopping_point","span"].includes(key)))assert.deepEqual(now[key],before[key]);for(const a of before.anchors)assert(now.anchors.includes(a));if(before.id!=="P34")assert(now.entry_markdown.startsWith(before.entry_markdown));}
assert.equal(data.counts.v3130_added_public_references,15);
console.log("PASS cut 48 adds 15 references without changing any prior endpoint, classification or narrative");

const cut48=JSON.parse(await fs.readFile(new URL("../content/story-atlas-v387.json",import.meta.url),"utf8"));for(const before of cut48.stories){const now=data.stories.find(s=>s.id===before.id);assert(now);for(const a of before.anchors)assert(now.anchors.includes(a));if(before.id!=="P34"){assert.equal(now.stopping_point,before.stopping_point);assert(now.entry_markdown.startsWith(before.entry_markdown));}}
assert.equal(data.counts.v3131_added_public_references,168);assert.equal(data.counts.v3131_already_cited_references,3);assert(html.includes("threshold check FAILED"));assert(!html.includes("no new lines imply new evidence"));console.log("PASS cut 49 additions, no recounting, preserved corrections and explicit failed threshold check");

const base50=JSON.parse(await fs.readFile(new URL("../content/story-atlas-v388.json",import.meta.url),"utf8"));for(const old of base50.stories){const now=data.stories.find(s=>s.id===old.id);assert.equal(now.stopping_point,old.stopping_point);assert.equal(now.tier,old.tier);for(const a of old.anchors)assert(now.anchors.includes(a));assert(now.entry_markdown.startsWith(old.entry_markdown));}assert.equal(data.counts.v3132_added_public_references,131);assert.equal(Object.keys(data.provisional_account_labels_v3132).length,5);assert.equal(data.citation_families_v3132.Maxwell_Doc_36.length,2);assert(html.includes("pp. 81–86"));console.log("PASS cut 50 preservation, duplicate family, approved labels and Doc 22 correction");

const base51=JSON.parse(await fs.readFile(new URL("../content/story-atlas-v389.json",import.meta.url),"utf8"));for(const old of base51.stories){const now=data.stories.find(s=>s.id===old.id);assert.equal(now.stopping_point,old.stopping_point);assert.equal(now.tier,old.tier);for(const a of old.anchors)assert(now.anchors.includes(a));assert(now.entry_markdown.startsWith(old.entry_markdown));}assert.equal(data.counts.v3133_added_public_references,149);assert.equal(data.citation_families_v3133.April28_2021_DPA_status.length,3);assert(html.includes("property handover, not a second interview"));assert(html.includes("Order-date qualification"));console.log("PASS cut 51 preservation, duplicate family, identity holds and corrections");

const base52=JSON.parse(await fs.readFile(new URL("../content/story-atlas-v390.json",import.meta.url),"utf8"));
for(const old of base52.stories){const now=data.stories.find(s=>s.id===old.id);for(const k of ["title","tier","endpoint","stopping_point","span","flags"])assert.deepEqual(now[k],old[k],old.id+":"+k);for(const a of old.anchors)assert(now.anchors.includes(a),old.id+": lost "+a);assert(now.entry_markdown.startsWith(old.entry_markdown));}
assert.equal(data.counts.v3134_added_public_references,136);assert.equal(data.counts.v3134_held_references,2);assert.equal(data.counts.v3134_already_cited_references,1);assert.equal(data.zero_new_condensed_lines_v3134.length,3);for(const id of data.zero_new_condensed_lines_v3134)assert(data.citation_only_v3134.includes(id));assert(!data.stories.find(s=>s.id==="P17").anchors.some(a=>a.includes("EFTA00090036")));assert(html.includes("92 classification calls"));console.log("PASS cut 52 additive baseline preservation, holds and transparent validation");

assert.equal(data.privacy_minimized_cut52_ids.length,38);for(const id of data.privacy_minimized_cut52_ids){assert(data.privacy_minimized_document_ids.includes(id));assert(!html.includes('href="/search?q='+id+'"'));assert(!html.includes('href="/archive/'+id+'"'));}assert(html.includes("32 unobtained media"));console.log("PASS cut 52 privacy-minimized references, no direct reader links and current coverage flags");

const base53 = JSON.parse(await fs.readFile(new URL('../content/story-atlas-v391.json', import.meta.url), 'utf8'));
for (const old of base53.stories) {
 const now = data.stories.find(story => story.id === old.id);
 assert.deepEqual(now.anchors.slice(0, old.anchors.length), old.anchors);
 assert(now.entry_markdown.startsWith(old.entry_markdown));
 for (const key of ['title', 'tier', 'endpoint', 'stopping_point', 'span', 'flags']) assert.deepEqual(now[key], old[key]);
}
assert.equal(data.counts.v3135_added_public_references, 142);
assert.equal(data.counts.v3135_already_cited_references, 1);
assert.equal(data.counts.v3136_added_public_references, 37);
assert.equal(data.counts.v3136_held_references, 1);
assert(!data.stories.find(story => story.id === '3').anchors.some(anchor => anchor.includes('EFTA00094991')));
const coverage54 = data.coverage_current.ds9_current.cut_54;
assert.equal(coverage54.bates_text_matches_in_cut_pdfs + coverage54.bates_pages_located_in_additional_pdfs, coverage54.standalone_unavailable);
assert.equal(coverage54.bates_pages_unlocated_after_followup, 0);
assert.equal(coverage54.condensed_reads_reported, 106);
assert.equal(data.privacy_minimized_cut53_54_ids.length, 176);
for (const id of data.privacy_minimized_cut53_54_ids) {
 assert(data.privacy_minimized_document_ids.includes(id));
 assert(!html.includes(`href="/search?q=${id}"`));
 assert(!html.includes(`href="/archive/${id}"`));
}
console.log('PASS cuts 53 and 54 preserve published stories, count only admitted references and distinguish retrieval from reading depth');

const published55 = JSON.parse(await fs.readFile(new URL('../content/story-atlas-v393.json', import.meta.url), 'utf8'));
const previous55 = JSON.parse(await fs.readFile(new URL('../content/story-atlas-v392.json', import.meta.url), 'utf8'));
const approved55 = {"3": ["EFTA00097676", "EFTA00098169", "EFTA00098170", "EFTA00100380"], "5": ["EFTA00097585", "EFTA00097783", "EFTA00097829", "EFTA00097918", "EFTA00097940", "EFTA00098114", "EFTA00098164", "EFTA00098449", "EFTA00098762", "EFTA00098780", "EFTA00099089", "EFTA00099216", "EFTA00099526", "EFTA00099910"], "P18": ["EFTA00099645", "EFTA00099647"]};
assert.deepEqual(data.privacy_minimized_cut55_ids, Object.values(approved55).flat().sort());
for (const old of previous55.stories) {
 const now = published55.stories.find(s => s.id === old.id);
 const added = approved55[old.id] || [];
 assert.deepEqual(now.anchors, [...old.anchors, ...added.map(id => 'DS9: ' + id)]);
 assert(now.entry_markdown.startsWith(old.entry_markdown));
 assert.deepEqual({...now, anchors: old.anchors, entry_markdown: old.entry_markdown}, old);
 for (const id of added) {
  assert.equal(data.anchor_evidentiary_roles_v3137[old.id + ':' + id], 'citation_only');
  assert(data.privacy_minimized_document_ids.includes(id));
  assert(html.includes('>'+id+'</span>'));
  assert(!html.includes('href="/search?q='+id+'"') && !html.includes('href="/archive/'+id+'"'));
 }
}
console.log('PASS cut 55 exact docket additions and prior story preservation');

const previous56 = JSON.parse(await fs.readFile(new URL('../content/story-atlas-v393.json', import.meta.url), 'utf8'));
const approved56 = {"3": ["EFTA00102035"], "5": ["EFTA00101095", "EFTA00100789", "EFTA00101289", "EFTA00102637", "EFTA00102505"], "P18": ["EFTA00102012"], "P23": ["EFTA00102322", "EFTA00102361"]};
assert.deepEqual(data.privacy_minimized_cut56_ids, Object.values(approved56).flat().sort());
for (const old of previous56.stories) {
 const now = data.stories.find(s => s.id === old.id);
 const added = approved56[old.id] || [];
 assert.deepEqual(now.anchors, [...old.anchors, ...added.map(id => 'DS9: ' + id)]);
 assert(now.entry_markdown.startsWith(old.entry_markdown));
 assert.deepEqual({...now, anchors: old.anchors, entry_markdown: old.entry_markdown}, old);
 for (const id of added) {
  assert.equal(data.anchor_evidentiary_roles_v3138[old.id + ':' + id], 'citation_only');
  assert(data.privacy_minimized_document_ids.includes(id));
  assert(html.includes('>'+id+'</span>'));
  assert(!html.includes('href="/search?q='+id+'"') && !html.includes('href="/archive/'+id+'"'));
 }
}
console.log('PASS cut 56 exact additions and prior story preservation');

// Exercise the shipped filter script with the rendered index and restored controls.
{
 const {runInNewContext} = await import('node:vm');
 const items = Array.from(html.matchAll(/<li data-tier="([^"]+)" data-search="([^"]*)"/g),
   ([,tier,search]) => ({dataset:{tier,search}}));
 assert.equal(items.length, data.stories.length);
 const controls = {
   'atlas-search': {value:'', addEventListener(type, fn){ this[type] = fn; }},
   'atlas-tier': {value:'confirmed', addEventListener(type, fn){ this[type] = fn; }},
   'atlas-filters': {}, 'atlas-results': {}, 'atlas-empty': {}
 };
 runInNewContext(await fs.readFile(new URL('../frontdoor/atlas-v386.js',import.meta.url),'utf8'), {
   document:{querySelectorAll:()=>items, getElementById:id=>controls[id]},
   window:{addEventListener(){}}, location:{hash:''}
 });
 const check = count => {
   assert.equal(items.filter(item=>!item.hidden).length,count);
   assert.equal(controls['atlas-empty'].hidden,count!==0);
   const suffix = count===items.length ? '' : ' of '+items.length;
   assert.equal(controls['atlas-results'].textContent,count+' stories'+suffix);
 };
 check(data.stories.filter(s=>s.tier==='confirmed').length);
 const tier = controls['atlas-tier'], search = controls['atlas-search'];
 tier.value='probable';
 tier.change();
 check(data.stories.filter(s=>s.tier==='probable').length);
 search.value='no-such-story-xyz';
 search.input();
 check(0);
 tier.value='all';
 search.value='';
 search.input();
 check(items.length);
}
