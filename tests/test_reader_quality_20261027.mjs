import {publicationRule} from '../reader-quality.mjs';
import { RESEARCH_ROUTES } from '../content/research-route-policy.mjs';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import worker from '../_worker.js';
import {qualityHtml,readerQualityResponse,normalizeReaderTitle} from '../reader-quality.mjs';
import {PAGE_CARDS} from '../content/reader-page-cards.mjs';
const root=new URL('../',import.meta.url),reg=JSON.parse(await fs.readFile(new URL('content/identifier-dossiers.json',root),'utf8'));
const env={ASSETS:{async fetch(req){const u=new URL(typeof req==='string'?req:req.url);for(const path of [u.pathname,u.pathname+'.html',u.pathname.replace(/\/$/,'')+'/index.html']){try{return new Response(await fs.readFile(new URL('.'+path,root)),{headers:{'Content-Type':path.endsWith('.json')?'application/json':'text/html'}})}catch{}}return new Response('not found',{status:404});}}};
const order=['Receipt card','Document context','What the record supports','Source access and verification','Limits and open questions','Where this ID appears','Related published records'];
const decode=s=>s.replace(/&amp;/g,'&').replace(/&#39;|&#x27;/g,"'").replace(/&quot;/g,'"');
for(const e of reg.entries){
 const r=await worker.fetch(new Request('https://grokarchivehub.com/archive/'+e.id),env);assert.equal(r.status,200);
 const h=await r.text(),main=h.match(/<main\b[^>]*>([\s\S]*?)<\/main>/i)[1];
 if(['EFTA02300238','EFTA02346686'].includes(e.id))assert.ok(h.includes('<title>'+e.id+': '+e.title+' | Grok Archive Hub</title>'),e.id+' runtime metadata matches corrected subject');
 const headings=[...main.matchAll(/<h2[^>]*>([\s\S]*?)<\/h2>/g)].map(m=>decode(m[1].replace(/<[^>]+>/g,'')));
 assert.deepEqual(headings,order.filter(title=>headings.includes(title)),e.id);for(const title of order.filter(title=>title!=='What the record supports'))assert.ok(headings.includes(title),e.id+' missing '+title);assert.match(main,/id="where-cited"/);
 assert.doesNotMatch(main,/on this indexable page|ASCEND evidence context|Read the source review/);
 for(const m of main.matchAll(/<a\b[^>]*href="([^"]+)"[^>]*>Read the related source notes/g))assert.ok(!m[1].includes('/archive/'+e.id)&&!m[1].includes('rollcall.com'));
 if(e.sourceSha256)assert.ok(h.includes(e.sourceSha256),e.id+' source fingerprint retained');
}
const held=await(await worker.fetch(new Request('https://grokarchivehub.com/archive/EFTA00013764'),env)).text();
const section=id=>held.match(new RegExp('<section id="'+id+'">([\\s\\S]*?)</section>'))?.[1]||'';
assert.match(section('record-support'),/2-minute-23-second/,'Hold-letter observation belongs under record support');
assert.match(section('source-access'),/5e4075e08ec2a1248eea0ecdb530cfa0c6751ed57ebe8ef3049fbbf64cab0117/,'Source hash belongs with provenance');
assert.match(section('evidence-boundaries'),/does <strong>not<\/strong> identify|does not identify/,'Document limits belong under limits');
const archive=await(await worker.fetch(new Request('https://grokarchivehub.com/archive'),env)).text();
assert.doesNotMatch(archive,/Source locators awaiting verification|excluded from search indexing and the editorial sitemap/);
assert.ok(archive.indexOf('Start with these six records')<archive.indexOf('All 69 published dossiers'));
const all=archive.match(/<section[^>]*id="all-published-dossiers"[^>]*>([\s\S]*?)<\/section>/)[1];assert.equal((all.match(/<li>/g)||[]).length,69);
const topics=await(await worker.fetch(new Request('https://grokarchivehub.com/topics'),env)).text();
assert.match(topics,/<meta name="robots" content="noindex,follow">/);assert.doesNotMatch(topics,/strongest indexable|A topic remains indexable|href="\/wiki"/);assert.match(topics,/href="https:\/\/wiki.grokarchivehub.com\/"/);
const alias=await worker.fetch(new Request('https://grokarchivehub.com/sitemap-archive.xml'),env);assert.equal(alias.status,301);assert.equal(alias.headers.get('Location'),'https://grokarchivehub.com/sitemap-efta.xml');
const blackBookAlias=await worker.fetch(new Request('https://grokarchivehub.com/research/evidence/black-book-epstein'),env);assert.equal(blackBookAlias.status,301);assert.equal(blackBookAlias.headers.get('Location'),'https://wiki.grokarchivehub.com/research/evidence/black-book-epstein');
const sample='<html><head><title>GrokArchiveHub Videos: Watch | Grok Archive Hub</title></head><body><main><a href="/story">Read EFTA00013764</a><code>EFTA02730996</code><script>const untouched="EFTA02338119";</script></main></body></html>';
const h=qualityHtml(sample,'https://grokarchivehub.com/videos',reg.entries);
assert.match(h,/<title>Videos: Watch, Read and Verify \| Grok Archive Hub<\/title>/);assert.match(h,/archive\/EFTA00013764/);assert.match(h,/<code><a[^>]+>EFTA02730996<\/a><\/code>/);assert.ok(h.includes('<script>const untouched="EFTA02338119";</script>'));assert.doesNotMatch(h,/<a[^>]*>[^]*?<a[^>]*>Read EFTA00013764/);
for(const [url,c] of Object.entries(PAGE_CARDS)){assert.ok(url.startsWith('https://'));const p=new URL(c.image).pathname;const b=await fs.readFile(new URL('.'+p,root));assert.ok(b.length>1000,url);}
assert.equal(normalizeReaderTitle('GrokArchiveHub Reels: Source notes | Grok Archive Hub'),'Reels: Source notes');
const err=await readerQualityResponse(new Response('<html><head><title>Semantic AI wiki search</title></head><body>Page Not Found</body></html>',{status:404,headers:{'Content-Type':'text/html','Content-Security-Policy':"default-src 'self'"}}),new Request('https://grokarchivehub.com/archive/foo'),reg.entries);
assert.equal(err.status,404);assert.equal(err.headers.get('X-Robots-Tag'),'noindex,follow');assert.equal(err.headers.get('Content-Security-Policy'),"default-src 'self'");assert.doesNotMatch(await err.text(),/Semantic AI/);
const api=new Response('private contract',{status:401,headers:{'Content-Type':'text/html'}});assert.equal(await readerQualityResponse(api,new Request('https://grokarchivehub.com/api/search'),reg.entries),api);
for(const id of ['EFTA00035147','EFTA00039025','EFTA00039356','EFTA00039416','EFTA00039660']){
 const page=await fs.readFile(new URL('archive/'+id+'.html',root),'utf8');assert.match(page,/class="identifier-dossier shell"/);assert.doesNotMatch(page,/id="ask-gah-panel"|STAY INFORMED/);assert.doesNotMatch(page.match(/<main[\s\S]*?<\/main>/)[0],/<footer/);
}
for(const path of ['/investigations/gratitude-america-money-trail-2015-2019','/guides/how-to-search-epstein-files']){
 const page=await(await worker.fetch(new Request('https://grokarchivehub.com'+path),env)).text();
 for(const id of path.includes('gratitude')?['EFTA00153570','EFTA00153571']:['EFTA00646811','EFTA01410768'])assert.match(page,new RegExp('href="(?:https://grokarchivehub.com)?/archive/'+id+'"'));
}
for(const name of ['card-pinboard.jpg','hero-desk.jpg'])assert.ok(!qualityHtml('<html><head><title>Topics</title><meta property="og:image" content="https://grokarchivehub.com/assets/'+name+'"></head><body><main></main></body></html>','https://grokarchivehub.com/topics',reg.entries).includes(name));
const provenance=JSON.parse(await fs.readFile(new URL('tests/legacy-dossier-provenance-20261027.json',root),'utf8'));
for(const [id,hashes] of Object.entries(provenance)){
 const page=await fs.readFile(new URL('archive/'+id+'.html',root),'utf8');assert.doesNotMatch(page,/evidence-dossier\.css|class="[^"\n]*(?:hero|matrix|fact-grid|status-row)/);
 for(const hash of hashes){const at=page.indexOf(hash,page.indexOf('id="source-access"'));assert.ok(at>0&&at<page.indexOf('id="evidence-boundaries"'),id+' source hash retained with verification');}
}
for(const path of ['/research/epstein-final-48-hours-mcc','/latest','/document-autopsies/doug-band-transcript','/document-autopsies/leon-black-transcript','/evidence-briefs/todd-blanche-no-evidence','/investigations/the-motherlode/phone-cdr']){
 const response=await worker.fetch(new Request('https://grokarchivehub.com'+path),env);assert.equal(response.status,200,path);const page=await response.text();const body=(page.match(/<body\b[^>]*>([\s\S]*?)<\/body>/i)||[])[1]||'';
 const text=body.replace(/<!--[\s\S]*?-->|<(?:script|style)\b[^>]*>[\s\S]*?<\/(?:script|style)>/gi,'').replace(/<[^>]+>/g,' ');
 assert.doesNotMatch(text,/GAH-SEO-STORY|DOMINANCE-001|Build: GAH-|AD-EXCLUDE|noindex by route policy|GROK-037B3|094 closeout|Non-Competing/,path);
}
console.log('PASS full dossier section order, complete archive register, topic links, sitemap alias, safe ID linking, '+Object.keys(PAGE_CARDS).length+' share-card assets, branded 404 and API isolation');

for(const route of RESEARCH_ROUTES.filter(r=>r.owner==='wiki')){
 for(const method of ['GET','HEAD']){
  const r=await worker.fetch(new Request('https://grokarchivehub.com'+route.path+'?source=nav',{method}),env);
  assert.equal(r.status,301,route.path+' '+method);assert.equal(r.headers.get('Location'),'https://wiki.grokarchivehub.com'+route.path+'?source=nav');
 }
}
for(const path of ['/book-of-black/index','/book-of-black/index.html']){const r=await worker.fetch(new Request('https://grokarchivehub.com'+path),env);assert.equal(r.status,301);assert.equal(r.headers.get('Location'),'https://grokarchivehub.com/book-of-black');}
const mainMap=await(await worker.fetch(new Request('https://grokarchivehub.com/sitemap.xml'),env)).text();
for(const path of ['/archive/ids','/dispatches/doe-v-black-october-2026-dismissal','/dispatches/phang-ecf59-oct16-2026','/news/epstein-wall-street-records-act-2026','/news/state-attorneys-general-efta-ii-2026'])assert.equal(mainMap.includes('<loc>https://grokarchivehub.com'+path+'</loc>'),!publicationRule('https://grokarchivehub.com'+path)?.noindex,path+' sitemap decision');
const inventory=JSON.parse(await fs.readFile(new URL('docs/reaudit-20261027/adsense-prose-baseline.json',root),'utf8')).pages;
// October 27 inventory is immutable: later editorial publications must be
// explicitly listed here rather than silently raising a fixed sitemap count.
const laterEditorial=[
 'https://grokarchivehub.com/timelines/epstein-npa-decision-timeline',
 'https://grokarchivehub.com/timelines/epstein-custody-records-timeline',
 'https://grokarchivehub.com/timelines/epstein-financial-records-timeline',
 'https://grokarchivehub.com/timelines/epstein-disclosure-timeline',
 'https://grokarchivehub.com/entities/epstein-public-institution-records',
 'https://grokarchivehub.com/entities/epstein-financial-organization-records',

 'https://grokarchivehub.com/topics/epstein-non-prosecution-agreement',
 'https://grokarchivehub.com/topics/epstein-jail-records',
 'https://grokarchivehub.com/topics/epstein-bank-records',
 'https://grokarchivehub.com/topics/leon-black-epstein-financial-records',
 'https://grokarchivehub.com/topics/epstein-investment-records',
 'https://grokarchivehub.com/topics/epstein-court-records',
 'https://grokarchivehub.com/topics/ehud-barak-epstein-business-records',

 'https://grokarchivehub.com/guides/epstein-files-data-set-1',
 'https://grokarchivehub.com/guides/epstein-files-data-set-2',
 'https://grokarchivehub.com/guides/epstein-files-data-set-3',
 'https://grokarchivehub.com/guides/epstein-files-data-set-4',
 'https://grokarchivehub.com/guides/epstein-files-data-set-5',
 'https://grokarchivehub.com/guides/epstein-files-data-set-6',
 'https://grokarchivehub.com/guides/epstein-files-data-set-7',
 'https://grokarchivehub.com/guides/epstein-files-data-set-8',
 'https://grokarchivehub.com/guides/epstein-files-data-set-10',
 'https://grokarchivehub.com/guides/epstein-files-data-set-11',
 'https://grokarchivehub.com/guides/epstein-files-data-set-12',

 'https://grokarchivehub.com/guides/epstein-files-data-set-9',
 'https://grokarchivehub.com/guides/epstein-chronological-source-guide',
 'https://grokarchivehub.com/atlas/',
 'https://grokarchivehub.com/news/phang-dc-circuit-stay-denied-october-28-2026',
 'https://grokarchivehub.com/news/police-scotland-balmoral-epstein-inquiries-october-30-2026',
 'https://grokarchivehub.com/news/mar-a-lago-air-defense-norad-secret-service-faa-records-2026',
 'https://grokarchivehub.com/news/epstein-files-2026-campaigns-pre-election-oct29-2026',
 'https://grokarchivehub.com/news/trump-dow-jones-epstein-birthday-letter-dismissed-october-31-2026',
 'https://grokarchivehub.com/news/doe-privacy-act-motion-denied-november-24-2026',
 'https://grokarchivehub.com/news/norway-mette-marit-epstein-commission-november-23-2026',
 'https://grokarchivehub.com/news/phang-appeals-expedited-briefing-november-20-2026',
 'https://grokarchivehub.com/news/phang-fbi-notes-release-order-november-9-2026',
 'https://grokarchivehub.com/news/phang-foreign-language-review-joint-notice-november-2-2026',
 'https://grokarchivehub.com/news/epstein-death-forensic-record-review-november-19-2026',
 'https://grokarchivehub.com/news/garcia-epstein-records-preservation-november-18-2026',
 'https://grokarchivehub.com/news/epstein-files-transparency-act-ii-discharge-petition-218-november-11-2026',
 'https://grokarchivehub.com/news/epstein-files-transparency-act-ii-house-passage-december-1-2026',
 'https://grokarchivehub.com/news/phang-appeals-consolidated-fbi-notes-stay-december-1-2026',
 'https://grokarchivehub.com/news/wyden-paul-morris-epstein-interview-records-december-9-2026',
 'https://grokarchivehub.com/news/phang-foreign-language-review-status-december-10-2026',
 'https://grokarchivehub.com/news/new-mexico-truth-commission-final-report-december-30-2026',
 'https://grokarchivehub.com/news/house-oversight-majority-epstein-maxwell-report-november-10-2026',
];
const baselineEditorial=inventory.filter(r=>r.url.startsWith('https://grokarchivehub.com/')&&!r.url.includes('/archive/EFTA')&&!publicationRule(r.url)?.noindex).map(r=>r.url);
const laterEligible=laterEditorial.filter(url=>!baselineEditorial.includes(url)&&!publicationRule(url)?.noindex);
// New reviewed research pages are additive, not new editorial publications.
const reviewedResearch=['/archive/records','/entities/jpmorgan-chase-epstein-bank-records','/entities/deutsche-bank-epstein-records','/entities/gratitude-america-financial-records','/research-data'].map(p=>'https://grokarchivehub.com'+p);
const expectedEditorial=new Set([...baselineEditorial,...laterEligible,...reviewedResearch,'https://grokarchivehub.com/evidence-library/epstein-ocme-photos-2019']);
const actualEditorial=[...mainMap.matchAll(/<loc>([^<]+)<\/loc>/g)].map(m=>m[1]);
assert.equal(actualEditorial.length,new Set(actualEditorial).size,'Editorial sitemap must not contain duplicate URLs');
assert.deepEqual([...new Set(actualEditorial)].sort(),[...expectedEditorial].sort(),'Editorial sitemap matches the October 27 baseline plus explicitly reviewed subsequent stories');
for(const url of laterEditorial){
 assert.ok(actualEditorial.includes(url),'Reviewed later article must be in editorial sitemap: '+url);
 const page=await fs.readFile(new URL('.'+new URL(url).pathname.replace(/\/$/,'')+'.html',root),'utf8');
 assert.match(page,/<meta name="robots" content="index,follow">/,'Published later story must be indexable: '+url);
 assert.ok(page.includes('<link rel="canonical" href="'+url+'">'),'Published later story must self-canonicalize: '+url);
}
console.log('PASS research aliases preserve one owning host; book landing alias and policy-filtered main sitemap coverage');

const cmpHome=await (await worker.fetch(new Request('https://grokarchivehub.com/'),env)).text();
assert.match(cmpHome,/"adsenseApproved":false/);
assert.match(cmpHome,/"googleCmpConfiguredByPublisher":true/);
assert.ok(cmpHome.indexOf('pauseAdRequests=1')<cmpHome.indexOf('data-gah-cmp-publisher-tag'));
assert.equal((cmpHome.match(/data-gah-cmp-publisher-tag/g)||[]).length,1);
assert.doesNotMatch(cmpHome,/pauseAdRequests=0|<ins[^>]+class="adsbygoogle"/);
console.log('PASS CMP publisher tag loads with requests paused and approval off');

{
 const id=reg.entries.find(e=>e.indexable).id;
 const input=`<html><head><title>Record</title></head><body><main><details><summary>${id}</summary><p>${id}</p></details></main></body></html>`;
 const result=qualityHtml(input,'https://grokarchivehub.com/videos',reg.entries);
 assert.ok(result.includes('<summary>'+id+'</summary>'));
 assert.match(result,/<p><a class="identifier-link"/);
}

// The delivered browser code must run without any Worker bundler helpers.
{
 const {runInNewContext}=await import('node:vm');
 const page=await worker.fetch(new Request('https://grokarchivehub.com/news/epstein-death-forensic-record-review-november-19-2026'),env);
 const js=(await page.text()).match(/<script id="gah-keyboard-scroll">([\s\S]*?)<\/script>/)?.[1];
 assert.ok(js);
 const table={dataset:{},scrollWidth:510,clientWidth:320,hasAttribute:()=>false,removeAttribute(){delete this.tabIndex}};
 let resize;
 runInNewContext(js,{document:{querySelectorAll:()=>[table]},getComputedStyle:()=>({overflowX:'auto'}),window:{addEventListener:(type,fn)=>{if(type==='resize')resize=fn}}});
 assert.equal(table.tabIndex,0);
 table.clientWidth=600;
 resize();
 assert.equal(table.tabIndex,undefined);
}
