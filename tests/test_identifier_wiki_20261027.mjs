import {publicationRule} from '../reader-quality.mjs';
import { RESEARCH_ROUTES } from '../content/research-route-policy.mjs';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import crypto from 'node:crypto';
const base=new URL('../backend/identifier-release-20261027/',import.meta.url);
let s=await fs.readFile(new URL('identifier-host-policy.mjs',base),'utf8');
const files=new Map([['/app/identifier-dossiers.json',await fs.readFile(new URL('content/identifier-dossiers.json',new URL('../',import.meta.url)),'utf8')]]);
// Bind only fixture paths. The production handler still reads container-local files.
s=s.replace("import fs from 'node:fs';",'const fs={readFileSync(path){return globalThis.__wikiFixture(path)}};');
const registry=JSON.parse(await fs.readFile(new URL('content/identifier-dossiers.json',new URL('../',import.meta.url)),'utf8'));
files.set('/app/black-book-source-guide.html',await fs.readFile(new URL('black-book-source-guide.html',base),'utf8'));
const EFTA_CATALOG=JSON.parse(await fs.readFile(new URL('../backend/wiki-efta-open-20261120/efta-index-eligible.json',import.meta.url),'utf8'));
files.set('/app/efta-index-eligible-20261120.json',JSON.stringify(EFTA_CATALOG));
const sampleId=EFTA_CATALOG.ids[0], mediaId='EFTA00040012';
const demoIds=[sampleId,mediaId].sort();
const catalogFixtureBin=Buffer.alloc(demoIds.length*5);
for(const [idx,id] of demoIds.entries()){catalogFixtureBin.writeUInt32BE(Number(id.slice(4)),idx*5);catalogFixtureBin.writeUInt8(id===sampleId?7:57,idx*5+4);}
const catalogFixtureSummary={schema:'gah.efta.unified.source-index.v1',as_of:'2026-11-20',records:demoIds.length,source_ids:2,ocr_ids:1,pdf_ids:1,video_ids:1,audio_ids:1,visual_indexed_ids:1,visual_entries:2,redaction_entries:1,bin_sha256:crypto.createHash('sha256').update(catalogFixtureBin).digest('hex')};
files.set('/app/efta-unified-ids-v1.bin',catalogFixtureBin);
files.set('/app/efta-unified-summary-v1.json',JSON.stringify(catalogFixtureSummary));

files.set('/app/wiki-home-identifiers.html',await fs.readFile(new URL('wiki-home.html',base),'utf8'));
files.set('/app/research-index.html','<html><head><link rel="canonical" href="https://grokarchivehub.com/research-index"><meta name="robots" content="noindex,nofollow"></head><body><main><h1>Research index</h1></main></body></html>');
for(const e of registry.entries)files.set('/app/identifier-receipts/'+e.id+'.html',await fs.readFile(new URL('receipts/'+e.id+'.html',base),'utf8'));
globalThis.__wikiFixture=path=>{assert.ok(files.has(path),path);return files.get(path)};
s=s.replace("'./content/research-route-policy.mjs'",JSON.stringify(new URL('../content/research-route-policy.mjs',import.meta.url).href));
for(const route of RESEARCH_ROUTES)files.set('/app/'+route.file,await fs.readFile(new URL(route.file,base),'utf8'));
for(const slug of ['maxwell-prosecution','epstein-victim-services-doj-coordination','epstein-victim-notification-vns-sdny-outreach','sdny-epstein-maxwell-court-filings'])files.set('/app/topic-pages/'+slug+'.html',await fs.readFile(new URL('topic-pages/'+slug+'.html',base),'utf8'));
s=s.replace("'./reader-quality.mjs'",JSON.stringify(new URL('../reader-quality.mjs',import.meta.url).href));
const {identifierHostPolicy}=await import('data:text/javascript;base64,'+Buffer.from(s).toString('base64'));
function request(path,method='GET',headers={}){const res={status:0,headers:{},body:'',writeHead(s,h){this.status=s;this.headers=h},end(b){this.body=b||''}};const handled=identifierHostPolicy({method,url:path,headers:{host:'wiki.grokarchivehub.com',...headers}},res);return{handled,...res};}
for(const path of ['/','/archive','/research-index','/catalog','/catalog/media']){const r=request(path);assert.equal(r.status,200);assert.equal(r.headers['X-Robots-Tag'],'index,follow');assert.ok(r.body.includes('href="https://wiki.grokarchivehub.com'+(path==='/'?'/':path)+'"'));}
for(const path of ['/archive/efta13764','/archive/EFTA00013764','/archive/efta00013764.html']){const r=request(path);assert.equal(r.status,301);assert.equal(r.headers.Location,'https://grokarchivehub.com/archive/EFTA00013764');}
const approvedEfta=EFTA_CATALOG.ids[0];
assert.equal(request('/archive/'+approvedEfta).handled,false,'Approved canonical wiki EFTA must reach the real source route');
assert.equal(request('/archive/'+approvedEfta.toLowerCase()).headers.Location,'https://wiki.grokarchivehub.com/archive/'+approvedEfta,'normalized source alias returns to wiki');
assert.equal(request('/archive/EFTA00013764').headers.Location,'https://grokarchivehub.com/archive/EFTA00013764','main article still owns its original EFTA');
assert.equal(request('/archive/EFTA09999999').headers.Location,'https://grokarchivehub.com/archive/EFTA09999999','unreviewed or nonexistent document stays on former route');
const fullCatalog=request('/catalog');
assert.match(fullCatalog.body,/action="\/catalog\/search"/);
assert.match(fullCatalog.body,/method="post"/);
assert.equal(fullCatalog.status,200);
assert.equal(fullCatalog.headers['X-Robots-Tag'],'index,follow');
assert.match(fullCatalog.body,/EFTA document inventory and source lookup/);
const mediaCatalog=request('/catalog/media');
assert.equal(mediaCatalog.status,200);
assert.equal(mediaCatalog.headers['X-Robots-Tag'],'index,follow');
assert.match(mediaCatalog.body,/Media-aware EFTA source catalog/);
assert.match(mediaCatalog.body,/Browse media source identifiers/);
assert.match(mediaCatalog.body,/Video source IDs \(1\)/);
assert.match(mediaCatalog.body,/Audio source IDs \(1\)/);
assert((mediaCatalog.body.match(/EFTA00040012/g)||[]).length>=2);
const record=request('/catalog/'+sampleId);
assert.equal(record.status,200);
assert.equal(record.headers['X-Robots-Tag'],'noindex,follow','Metadata-only exact-ID lookup never becomes a search result');
assert.match(record.body,/PDF source/);
assert.match(record.body,/Open the published EFTA source page/);
const sourceMedia=request('/catalog/'+mediaId);
assert.equal(sourceMedia.status,200);
assert.match(sourceMedia.body,/Video/);
assert.match(sourceMedia.body,/Audio/);assert.match(sourceMedia.body,/Indexed visual-artifact reference/);
assert.doesNotMatch(sourceMedia.body,/video src|audio src|<iframe/);
assert.equal(request('/catalog/EFTA99999999').status,404);
assert.equal(request('/catalog/lookup?id='+sampleId).headers.Location,'https://wiki.grokarchivehub.com/catalog/'+sampleId);
assert.equal(request('/catalog/lookup?id=../../../etc/passwd').status,400);
assert.equal(request('/catalog/lookup?id='+sampleId,'POST').handled,false);
assert.equal(request('/wiki').headers.Location,'https://wiki.grokarchivehub.com/');assert.equal(request('/methodology').headers.Location,'https://grokarchivehub.com/methodology');
for(const entry of registry.entries){
 const path='/receipts/'+entry.id, url='https://wiki.grokarchivehub.com'+path;
 const r=request(path), policy=publicationRule(url);
 const expected=entry.indexable && !policy?.noindex && policy?.canonical===url?'index,follow':'noindex,follow';
 assert.equal(r.status,200);
 assert.ok(r.body.includes('https://grokarchivehub.com/archive/'+entry.id));
 assert.equal(r.headers['X-Robots-Tag'],expected,url);
 assert.equal(request(path,'HEAD').headers['X-Robots-Tag'],expected,url);
 assert.ok(r.body.includes('<meta name="robots" content="'+expected+'">'),url);
 assert.ok(r.body.includes('BreadcrumbList'),url);
}
assert.ok(request('/archive').body.includes('property="og:url" content="https://wiki.grokarchivehub.com/archive"'));
const xml=request('/sitemap.xml').body;
const indexXml=request('/sitemap-index.xml').body;
assert.match(indexXml,/<sitemapindex/);
assert.match(indexXml,/https:\/\/wiki\.grokarchivehub\.com\/sitemap\.xml/);
assert.match(indexXml,/https:\/\/wiki\.grokarchivehub\.com\/sitemap-efta-1\.xml/);
const actualEftaUrls=[];
const pageCount=Math.ceil(EFTA_CATALOG.ids.length/30000);
for(let page=1;page<=pageCount;page++){
 const url='/sitemap-efta-'+page+'.xml';
 assert(indexXml.includes('<loc>https://wiki.grokarchivehub.com'+url+'</loc>'));
 const r=request(url);
 assert.equal(r.status,200);
 const urls=[...r.body.matchAll(/<loc>([^<]+)<\/loc>/g)].map(m=>m[1]);
 assert(urls.length>0 && urls.length<=30000);
 actualEftaUrls.push(...urls);
}
assert.deepEqual(actualEftaUrls,EFTA_CATALOG.ids.map(id=>'https://wiki.grokarchivehub.com/archive/'+id));
assert.equal(new Set(actualEftaUrls).size,EFTA_CATALOG.ids.length);
assert.equal(request('/sitemap-archive-1.xml').headers.Location,'https://wiki.grokarchivehub.com/sitemap-efta-1.xml');
assert.match(request('/robots.txt').body,/Sitemap: https:\/\/wiki\.grokarchivehub\.com\/sitemap-index\.xml/);

const homeUrls=['/','/archive','/research-index','/catalog','/catalog/media'];
const eligibleResearch=RESEARCH_ROUTES.filter(r=>r.owner==='wiki'&&r.indexable&&!publicationRule('https://wiki.grokarchivehub.com'+r.path)?.noindex).map(r=>r.path);
const eligibleReceipts=registry.entries.filter(e=>e.indexable).map(e=>'/receipts/'+e.id).filter(p=>{const url='https://wiki.grokarchivehub.com'+p,rule=publicationRule(url);return !rule?.noindex&&(!rule?.canonical||rule.canonical===url)});
const eligibleTopics=['/topics/maxwell-prosecution','/topics/epstein-victim-services-doj-coordination','/topics/epstein-victim-notification-vns-sdny-outreach','/topics/sdny-epstein-maxwell-court-filings'];
const expected=new Set([...homeUrls,...eligibleResearch,...eligibleReceipts,...eligibleTopics].map(p=>'https://wiki.grokarchivehub.com'+p));
assert.equal(eligibleResearch.length,66,'64 newly opened research routes plus two existing');
assert.equal(eligibleReceipts.length,14,'standalone source receipts, no duplicate canonical homes');
assert.equal(expected.size,89);
const actual=new Set([...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map(m=>m[1]));
assert.deepEqual(actual,expected,'Only self-canonical, published wiki routes enter XML discovery');assert.doesNotMatch(xml,/<loc>https:\/\/grokarchivehub.com/);assert.match(request('/robots.txt').body,/Sitemap: https:\/\/wiki.grokarchivehub.com\/sitemap-index.xml/);
assert.equal(request('/receipts/EFTA09999999').status,404);assert.equal(request('/','HEAD').body,'');assert.equal(request('/','POST').handled,false);assert.equal(request('/','GET',{'x-gah-internal-wiki-proxy':'apex-proof-layer'}).handled,false);
console.log('PASS wiki home/archive/research canonicals, '+registry.entries.length+' reciprocal receipt cards, own sitemap, aliases, HEAD and internal proxy isolation');

const black=request('/research/evidence/black-book-epstein');assert.equal(black.status,200);assert.equal(black.headers['X-Robots-Tag'],'index,follow');assert.match(black.body,/<meta name="robots" content="index,follow">/);assert.doesNotMatch(black.body,/href="[^"]*\/archive\/EFTA|ASCEND|Meili status|Audit Metadata/);assert.equal((black.body.match(/Official DOJ PDF/g)||[]).length,80);
for(const path of ['/','/archive','/research-index']) {const b=request(path).body;assert.match(b,/application\/ld\+json/);assert.match(b,/property="og:image"/);assert.doesNotMatch(b,/href="\/grok-command-v4"/);}
console.log('PASS black-book research discovery, preserved source gaps, wiki hub schemas and share images');

for(const p of ['/research/evidence/alias-passenger-epstein','/research/evidence/missing-names-phonebook-epstein','/research/evidence/phonebook-alias-epstein','/research/evidence/redacted-names-epstein','/research/evidence/unredacted-flight-log-epstein']) {
 assert.equal(request(p).headers['X-Robots-Tag'],'noindex,follow',p+' reidentification-sensitive route');
 assert(!actual.has('https://wiki.grokarchivehub.com'+p),'protected route omitted from sitemap');
}
for(const p of eligibleTopics) {
 const r=request(p);assert.equal(r.status,200);assert.equal(r.headers['X-Robots-Tag'],'index,follow',p);
 assert.match(r.body,/<meta name="robots" content="index,follow">/,p);
}
const directory=request('/research-index').body;
assert(directory.includes('Public research topics and source guides (66)'), 'Full wiki research directory');
assert(directory.includes('Standalone verified receipt records (14)'),'Standalone receipt discovery');
for(const p of eligibleResearch)assert(directory.includes('https://wiki.grokarchivehub.com'+p),p+' linked from wiki directory');
for(const route of RESEARCH_ROUTES){
 const r=request(route.path+'?source=nav');
 if(route.owner==='main'){assert.equal(r.status,301,route.path);assert.equal(r.headers.Location,'https://grokarchivehub.com'+route.path+'?source=nav');continue;}
 assert.equal(r.status,200,route.path);assert.equal(r.headers['X-Robots-Tag'],route.indexable?'index,follow':'noindex,follow');
 assert.ok(r.body.includes('href="https://wiki.grokarchivehub.com'+route.path+'"'),route.path+' canonical');
 assert.ok(r.body.includes('<meta name="robots" content="'+(route.indexable?'index,follow':'noindex,follow')+'"'),route.path+' robots metadata');
 const visible=r.body.replace(/<!--[\s\S]*?-->|<(?:script|style)\b[^>]*>[\s\S]*?<\/(?:script|style)>/gi,'').replace(/<[^>]+>/g,' ');
 assert.doesNotMatch(visible,/GAH-SEO|DOMINANCE-\d|REPAIR-\d|TASK-TRUMP|ASCEND|Build marker|Build: GAH/i,route.path);
 assert.equal(request(route.path,'HEAD').body,'',route.path+' HEAD');
 assert.equal(xml.includes('<loc>https://wiki.grokarchivehub.com'+route.path+'</loc>'),route.indexable,route.path+' sitemap decision');
}
console.log('PASS all '+RESEARCH_ROUTES.length+' research route owners, redirects, canonicals, HEAD responses, robots and sitemap eligibility');

for(const route of RESEARCH_ROUTES){
 const source=await fs.readFile(new URL(route.file,base),'utf8');
 for(const m of source.matchAll(/href=["'](?:https:\/\/grokarchivehub\.com)?\/archive\/(EFTA\d{8})["']/g))assert.ok(registry.entries.some(e=>e.indexable&&e.id===m[1]),route.path+' links only published dossiers');
}
console.log('PASS research source IDs remain searchable without inventing unpublished dossier targets');

// Scale regression: synthetic identifiers are confined to this isolated fixture.
const syntheticIds=Array.from({length:60001},(_,i)=>'EFTA'+String(90000000+i).padStart(8,'0'));
files.set('/app/efta-index-eligible-20261120.json',JSON.stringify({...EFTA_CATALOG,ids:syntheticIds}));
const scaled=await import('data:text/javascript;base64,'+Buffer.from(s+'\n// isolated scale fixture').toString('base64'));
function scaleRequest(path){
 const res={status:0,headers:{},body:'',writeHead(status,headers){this.status=status;this.headers=headers},end(body){this.body=body||''}};
 const handled=scaled.identifierHostPolicy({method:'GET',url:path,headers:{host:'wiki.grokarchivehub.com'}},res);
 return {...res,handled};
}
const scaleIndex=scaleRequest('/sitemap-index.xml');
assert.equal(scaleIndex.status,200);
assert.equal((scaleIndex.body.match(/<loc>[^<]+sitemap-efta-\d+\.xml<\/loc>/g)||[]).length,3);
const scaledUrls=[];
for(const [page,count] of [[1,30000],[2,30000],[3,1]]){
 const r=scaleRequest('/sitemap-efta-'+page+'.xml');
 assert.equal(r.status,200);
 const urls=[...r.body.matchAll(/<loc>([^<]+)<\/loc>/g)].map(m=>m[1]);
 assert.equal(urls.length,count);
 scaledUrls.push(...urls);
}
assert.deepEqual(scaledUrls,syntheticIds.map(id=>'https://wiki.grokarchivehub.com/archive/'+id));
assert.equal(scaleRequest('/sitemap-efta-4.xml').status,404);
assert.equal(scaleRequest('/archive/'+syntheticIds[60000]).handled,false);
assert.equal(scaleRequest('/archive/EFTA99999999').headers.Location,'https://grokarchivehub.com/archive/EFTA99999999');
assert.equal(scaleRequest('/archive/EFTA00013764').headers.Location,'https://grokarchivehub.com/archive/EFTA00013764');
files.set('/app/efta-index-eligible-20261120.json',JSON.stringify(EFTA_CATALOG));
console.log('PASS isolated 60,001-record scale regression: 3 sitemap partitions, complete coverage, existing routing safeguards');

// Separate, metadata-only finding aid fixture. No private candidate queue is used.
const findingIds=Array.from({length:13010},(_,i)=>'EFTA'+String(91000000+i));
const findingBin=Buffer.alloc(findingIds.length*5);
for(const [i,id] of findingIds.entries()){
 findingBin.writeUInt32BE(Number(id.slice(4)),i*5);
 findingBin.writeUInt8(i===0?57:5,i*5+4);
}
files.set('/app/efta-unified-ids-v1.bin',findingBin);
files.set('/app/efta-unified-summary-v1.json',JSON.stringify({...catalogFixtureSummary,records:findingIds.length,source_ids:findingIds.length,pdf_ids:findingIds.length-1,ocr_ids:0,video_ids:1,audio_ids:1,bin_sha256:crypto.createHash('sha256').update(findingBin).digest('hex')}));
const finding=await import('data:text/javascript;base64,'+Buffer.from(s+'\n// finding aid fixture').toString('base64'));
function findingRequest(path,method='GET'){
 const res={status:0,headers:{},body:'',writeHead(status,headers){this.status=status;this.headers=headers},end(body){this.body=body||''}};
 const handled=finding.identifierHostPolicy({method,url:path,headers:{host:'wiki.grokarchivehub.com'}},res);
 return {...res,handled};
}
const rootFinding=findingRequest('/catalog/finding-aids');
assert.equal(rootFinding.status,200);
assert.equal(rootFinding.headers['X-Robots-Tag'],'index,follow');
assert.match(rootFinding.body,/13,009 additional identifiers/);
const findingSitemap=findingRequest('/sitemap-finding-aids.xml');
assert.equal(findingSitemap.status,200);
const findingUrls=[...findingSitemap.body.matchAll(/<loc>([^<]+)<\/loc>/g)].map(m=>m[1]);
assert.equal(findingUrls.length,134);
assert.equal(findingRequest('/catalog/finding-aids/group/1').status,200);
assert.equal(findingRequest('/catalog/finding-aids/group/2').status,200);
assert.equal(findingRequest('/catalog/finding-aids/group/3').status,404);
assert(findingRequest('/sitemap-index.xml').body.includes('/sitemap-finding-aids.xml'));
const seenFinding=[];
for(let i=1;i<=131;i++){
 const p='/catalog/finding-aids/'+i;
 const r=findingRequest(p);
 assert.equal(r.status,200);
 assert.equal(r.headers['X-Robots-Tag'],'index,follow');
 assert(r.body.includes('rel="canonical" href="https://wiki.grokarchivehub.com'+p+'"'));
 assert.doesNotMatch(r.body,/<(?:iframe|video|audio|img)\b|href="[^"]*(?:\.pdf|\/archive\/EFTA)/i);
 const ids=[...r.body.matchAll(/<th scope="row">(EFTA\d{8})<\/th>/g)].map(m=>m[1]);
 assert.equal(ids.length,i===131?9:100);
 seenFinding.push(...ids);
}
assert.deepEqual(seenFinding,findingIds.slice(1));
assert.equal(findingRequest('/catalog/finding-aids/132').status,404);
assert.equal(findingRequest('/catalog/finding-aids/1','HEAD').body,'');
assert.equal(findingRequest('/catalog/'+findingIds[1]).headers['X-Robots-Tag'],'noindex,follow');
assert.equal(findingRequest('/archive/'+findingIds[1]).headers.Location,'https://grokarchivehub.com/archive/'+findingIds[1]);
console.log('PASS full eligible inventory finding aids, 13,009 metadata-only identifiers, no OCR or source links, archive admission unchanged');

// Media finding aids expose format labels only, not the underlying assets.
const mediaFindingIds=Array.from({length:204},(_,i)=>'EFTA'+String(92000000+i));
const mediaFindingBin=Buffer.alloc(mediaFindingIds.length*5);
for(const [i,id] of mediaFindingIds.entries()){
 mediaFindingBin.writeUInt32BE(Number(id.slice(4)),i*5);
 mediaFindingBin.writeUInt8(i===0?57:i===1?5:i===2?13:i===3?21:37,i*5+4);
}
files.set('/app/efta-unified-ids-v1.bin',mediaFindingBin);
files.set('/app/efta-unified-summary-v1.json',JSON.stringify({...catalogFixtureSummary,records:204,source_ids:204,pdf_ids:203,ocr_ids:0,video_ids:2,audio_ids:2,bin_sha256:crypto.createHash('sha256').update(mediaFindingBin).digest('hex')}));
const mediaFinding=await import('data:text/javascript;base64,'+Buffer.from(s+'\n// media finding aid fixture').toString('base64'));
function mediaFindingRequest(path,method='GET'){
 const res={status:0,headers:{},body:'',writeHead(status,headers){this.status=status;this.headers=headers},end(body){this.body=body||''}};
 const handled=mediaFinding.identifierHostPolicy({method,url:path,headers:{host:'wiki.grokarchivehub.com'}},res);
 return {...res,handled};
}
const mediaRoot=mediaFindingRequest('/catalog/media-finding-aids');
assert.equal(mediaRoot.status,200);
assert.equal(mediaRoot.headers['X-Robots-Tag'],'index,follow');
assert.match(mediaRoot.body,/202 additional media-classified identifiers/);
assert.match(mediaFindingRequest('/sitemap-index.xml').body,/sitemap-media-finding-aids.xml/);
assert.equal((mediaFindingRequest('/sitemap-media-finding-aids.xml').body.match(/<loc>/g)||[]).length,4);
const mediaSeen=[];
for(let page=1;page<=3;page++){
 const p='/catalog/media-finding-aids/'+page,r=mediaFindingRequest(p);
 assert.equal(r.status,200);
 assert.equal(r.headers['X-Robots-Tag'],'index,follow');
 assert(r.body.includes('rel="canonical" href="https://wiki.grokarchivehub.com'+p+'"'));
 assert.doesNotMatch(r.body,/<(?:iframe|video|audio|img)\b|href="[^"]*(?:\.pdf|\/archive\/EFTA)/i);
 const ids=[...r.body.matchAll(/<th scope="row">(EFTA\d{8})<\/th>/g)].map(m=>m[1]);
 assert.equal(ids.length,page===3?2:100);
 mediaSeen.push(...ids);
}
assert.deepEqual(mediaSeen,mediaFindingIds.slice(2));
assert.match(mediaFindingRequest('/catalog/media-finding-aids/1').body,/Video classification/);
assert.match(mediaFindingRequest('/catalog/media-finding-aids/1').body,/Audio classification/);
assert.match(mediaFindingRequest('/catalog/media-finding-aids/1').body,/Visual reference/);
assert.equal(mediaFindingRequest('/catalog/media-finding-aids/4').status,404);
assert.equal(mediaFindingRequest('/catalog/media-finding-aids/1','HEAD').body,'');
assert.equal(mediaFindingRequest('/catalog/'+mediaFindingIds[2]).headers['X-Robots-Tag'],'noindex,follow');
assert.equal(mediaFindingRequest('/archive/'+mediaFindingIds[2]).headers.Location,'https://grokarchivehub.com/archive/'+mediaFindingIds[2]);
assert.equal((mediaFindingRequest('/sitemap-finding-aids.xml').body.match(/<loc>/g)||[]).length,3);
console.log('PASS media metadata finding aids, exact classification, complete distinct coverage and unchanged source routes');
