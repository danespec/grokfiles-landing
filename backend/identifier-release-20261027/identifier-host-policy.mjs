import { RESEARCH_ROUTES } from './content/research-route-policy.mjs';
import { qualityHtml, publicationRule } from './reader-quality.mjs';
import fs from 'node:fs';
import crypto from 'node:crypto';
const ORIGIN='https://wiki.grokarchivehub.com';
const MAIN='https://grokarchivehub.com';
const manifest=JSON.parse(fs.readFileSync('/app/identifier-dossiers.json','utf8'));
const entries=new Map(manifest.entries.map(e=>[e.id,e]));

const EFTA_UNIFIED_CATALOG_SUMMARY=JSON.parse(fs.readFileSync('/app/efta-unified-summary-v1.json','utf8'));
const EFTA_UNIFIED_CATALOG_BUF=fs.readFileSync('/app/efta-unified-ids-v1.bin');
if(EFTA_UNIFIED_CATALOG_BUF.length!==EFTA_UNIFIED_CATALOG_SUMMARY.records*5 || crypto.createHash('sha256').update(EFTA_UNIFIED_CATALOG_BUF).digest('hex')!==EFTA_UNIFIED_CATALOG_SUMMARY.bin_sha256)throw Error('GAH EFTA catalog integrity gate failed');
const EFTA_UNIFIED_FLAG={original:1,ocr:2,pdf:4,video:8,audio:16,image:32};
const EFTA_MEDIA_SOURCE_LIST=Object.freeze((()=>{
 const video=[],audio=[];
 for(let i=0;i<EFTA_UNIFIED_CATALOG_SUMMARY.records;i++){
  const offset=i*5,flags=EFTA_UNIFIED_CATALOG_BUF.readUInt8(offset+4);
  if(!(flags&24))continue;
  const id='EFTA'+String(EFTA_UNIFIED_CATALOG_BUF.readUInt32BE(offset)).padStart(8,'0');
  if(flags&EFTA_UNIFIED_FLAG.video)video.push(id);
  if(flags&EFTA_UNIFIED_FLAG.audio)audio.push(id);
 }
 if(video.length!==EFTA_UNIFIED_CATALOG_SUMMARY.video_ids||audio.length!==EFTA_UNIFIED_CATALOG_SUMMARY.audio_ids)throw Error('Media source catalog manifest mismatch');
 return {video:Object.freeze(video),audio:Object.freeze(audio)};
})());

export function eftaCatalogFlags(id){
 const m=String(id||'').match(/^EFTA(\d{8})$/);
 if(!m)return 0;
 const n=Number(m[1]);let low=0,hi=EFTA_UNIFIED_CATALOG_SUMMARY.records-1;
 while(low<=hi){
  const mid=(low+hi)>>>1,offset=mid*5,value=EFTA_UNIFIED_CATALOG_BUF.readUInt32BE(offset);
  if(value===n)return EFTA_UNIFIED_CATALOG_BUF.readUInt8(offset+4);
  if(value<n)low=mid+1;else hi=mid-1;
 }
 return 0;
}
const eftaCatalogNum=n=>Number(n).toLocaleString('en-US');
function eftaCatalogPage(path,h1,dek,inside,robots='index,follow'){
 const canonical=ORIGIN+path;
 return '<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>'+esc(h1)+' | Grok Archive Hub</title><meta name="description" content="'+esc(dek)+'"><meta name="robots" content="'+robots+'"><link rel="canonical" href="'+esc(canonical)+'"><meta name="grok-ad-policy" content="ad-excluded-public-research-navigation"></head><body><main style="max-width:820px;margin:30px auto;padding:20px;font:16px/1.55 system-ui,Arial,sans-serif"><p><a href="/">Wiki home</a> · <a href="/research-index">Research index</a> · <a href="https://grokarchivehub.com/archive/records">Browse admitted EFTA records by range or data set</a> · <a href="https://grokarchivehub.com/atlas/">Story Atlas</a> · <a href="/catalog/media">Media inventory</a></p><h1>'+esc(h1)+'</h1><p>'+esc(dek)+'</p>'+inside+'<p>Source identifiers describe records, not evidence of wrongdoing. Preserve published redactions and verify interpretations against primary materials. Report corrections through <a href="https://grokarchivehub.com/corrections">GAH corrections</a>.</p></main></body></html>';
}
function eftaLookupForm(){
 return '<form action="/catalog/lookup" method="get"><label for="efta-lookup">Exact EFTA identifier</label> <input id="efta-lookup" name="id" autocomplete="off" placeholder="EFTA00039884" pattern="EFTA[0-9]{8}" maxlength="12" required> <button type="submit">Inspect source formats</button></form>';
}
function eftaCatalogOverviewPage(){
 const c=EFTA_UNIFIED_CATALOG_SUMMARY;
 const body='<h2>Unified source holdings</h2><p>Across original file collections and OCR derivatives, '+eftaCatalogNum(c.records)+' distinct EFTA identifiers have been reconciled. These are identifiers, not the count of Google-indexed webpages.</p><table><caption>Source-file availability by identifier; categories overlap</caption><tbody><tr><th scope="row">Original source identifiers</th><td>'+eftaCatalogNum(c.source_ids)+'</td></tr><tr><th scope="row">PDF source</th><td>'+eftaCatalogNum(c.pdf_ids)+'</td></tr><tr><th scope="row">OCR text</th><td>'+eftaCatalogNum(c.ocr_ids)+'</td></tr><tr><th scope="row">Identified video files</th><td>'+eftaCatalogNum(c.video_ids)+'</td></tr><tr><th scope="row">Identified audio files</th><td>'+eftaCatalogNum(c.audio_ids)+'</td></tr></tbody></table><p>Visual artifact index: '+eftaCatalogNum(c.visual_indexed_ids)+' EFTA identifiers with '+eftaCatalogNum(c.visual_entries)+' visual references. These are not necessarily unique photographs.</p><h2>Search source text</h2><p>Search the existing OCR document index by keyword. Results show source IDs and formats only, not unreviewed OCR excerpts.</p><form action="/catalog/search" method="post"><label for="q-fulltext">Keyword query</label> <input id="q-fulltext" name="q" type="search" maxlength="120" required> <button type="submit">Search OCR</button></form><h2>Browse source-format finding aids</h2><p><a href="/catalog/finding-aids">Browse additional inventory identifiers by range</a> (metadata only; individual publication decisions remain unchanged).</p><h2>Look up a source</h2>'+eftaLookupForm()+'<h2>Publication and search indexing</h2><p>Search engines are invited to the published source-record sitemap, which is separate from the full source inventory. Raw OCR, metadata-only records, and media files that need source or identity review do not acquire an indexable article simply because they are present. The exact-ID lookup discloses only source types and document availability.</p><p><a href="/sitemap-index.xml">Research and EFTA sitemaps</a> · <a href="/catalog/media">Media-aware source inventory</a> · <a href="/research-index">Find research guides</a></p>';
 return eftaCatalogPage('/catalog','EFTA document inventory and source lookup','Search the complete on-disk EFTA identifier inventory, including PDF, OCR, video and audio classifications, without publishing protected raw content.',body);
}
function eftaCatalogMediaPage(){
 const c=EFTA_UNIFIED_CATALOG_SUMMARY;
 const body='<h2>Evidence formats</h2><p>The file inventory confirms '+eftaCatalogNum(c.video_ids)+' EFTA identifiers with video assets and '+eftaCatalogNum(c.audio_ids)+' with audio. These are distinct identifiers, not verified unique recordings. Individual media files can be duplicated between data-set collections.</p><p>Photographs and scans are frequently embedded in PDFs rather than represented by standalone image extensions. The embedded-image and audiovisual transcript counts have <strong>not</strong> been established. No photograph, video or audio has been automatically published or embedded by this catalog.</p><h2>Visual artifact references</h2><p>GAH has '+eftaCatalogNum(c.visual_entries)+' indexed visual references across '+eftaCatalogNum(c.visual_indexed_ids)+' EFTA identifiers. Some may be duplicated assets, PDF imagery, or redacted source material; this count does not establish unique photographs or approved public previews.</p><h2>Media metadata finding aids</h2><p><a href="/catalog/media-finding-aids">Browse media classifications by EFTA range</a>. No media content is embedded in the finding aids.</p><h2>Browse media source identifiers</h2><p>Identifiers only. No original media is embedded here, and a source entry is not publication clearance.</p>'+['video','audio'].map(kind=>'<details><summary>'+ (kind==='video'?'Video':'Audio')+' source IDs ('+EFTA_MEDIA_SOURCE_LIST[kind].length+')</summary><ol>'+EFTA_MEDIA_SOURCE_LIST[kind].map(id=>'<li><a href="/catalog/'+id+'">'+id+'</a></li>').join('')+'</ol></details>').join('')+'<h2>Search by exact record</h2>'+eftaLookupForm()+'<h2>Research workflow</h2><p>Use the identifier to determine whether a source record exists and which media formats are present. Verify the original file, redactions, provenance and any applicable access restriction before publication. A record appearing in a data set does not establish its authenticity, context or a particular allegation.</p><p><a href="/catalog">All source types</a></p>';
 return eftaCatalogPage('/catalog/media','Media-aware EFTA source catalog','Find EFTA source formats, including video, audio, OCR and PDF availability; media exposure remains subject to the existing source restrictions.',body);
}
function eftaCatalogExactIdPage(id,flags){
 const fields=[['Original collection',(flags&EFTA_UNIFIED_FLAG.original)?'record found':'not confirmed'],['PDF source',(flags&EFTA_UNIFIED_FLAG.pdf)?'recorded':'not recorded'],['OCR text',(flags&EFTA_UNIFIED_FLAG.ocr)?'present':'not recorded'],['Video',(flags&EFTA_UNIFIED_FLAG.video)?'present':'not recorded'],['Audio',(flags&EFTA_UNIFIED_FLAG.audio)?'present':'not recorded'],['Indexed visual-artifact reference',(flags&EFTA_UNIFIED_FLAG.image)?'present':'not recorded']];
 const eligible=EFTA_INDEX_SET.has(id);
 const proof=entries.has(id)?'<a href="/receipts/'+id+'">Reviewed receipt card</a> · ':'';
 const body='<h2>File availability</h2><dl>'+fields.map(([k,v])=>'<dt><strong>'+esc(k)+'</strong></dt><dd>'+esc(v)+'</dd>').join('')+'</dl><h2>Search publication status</h2><p>'+ (eligible?'This identifier is admitted to the public EFTA source-record sitemap.':'This identifier is not in the reviewed public EFTA sitemap. Its metadata lookup is intentionally noindex; this does not imply that the underlying source is false or missing.')+'</p><p>'+(eligible?'<a href="/archive/'+id+'">Open the published EFTA source page</a>':'<a href="https://grokarchivehub.com/archive/'+id+'">Check available source access on the main archive</a>')+'</p><p>'+proof+'<a href="https://grokarchivehub.com/methodology/confidence-labels-open-slots">How to read confidence labels and unresolved evidence</a></p><p><a href="/catalog">Search another exact ID</a></p>';
 return eftaCatalogPage('/catalog/'+id,id+' source-format record','Source-format inventory for '+id+'; a metadata record is not an allegation or a verified transcript.',body,'noindex,follow');
}

// GAH-EFTA-OPEN-20261120: Public EFTA search discovery is explicit, not a raw OCR filesystem index.
const EFTA_SEARCH_CATALOG=JSON.parse(fs.readFileSync('/app/efta-index-eligible-20261120.json','utf8'));
const EFTA_INDEX_IDS=Object.freeze(EFTA_SEARCH_CATALOG.ids.filter(id=>/^EFTA\d{8}$/.test(id)));
const EFTA_INDEX_SET=new Set(EFTA_INDEX_IDS);
// Public inventory finding aids: identifiers and source-format metadata only.
// This collection is independent of OCR admission and never reads document content.
const FINDING_AID_PAGE_SIZE=100,FINDING_AID_GROUP_SIZE=100;
const FINDING_AID_ROOT='/catalog/finding-aids';
const FINDING_AID_IDS=Object.freeze((()=>{
 const ids=[];
 for(let i=0;i<EFTA_UNIFIED_CATALOG_SUMMARY.records;i++){
  const offset=i*5,flags=EFTA_UNIFIED_CATALOG_BUF.readUInt8(offset+4);
  if((flags&5)!==5||(flags&56))continue;
  const id='EFTA'+String(EFTA_UNIFIED_CATALOG_BUF.readUInt32BE(offset)).padStart(8,'0');
  if(EFTA_INDEX_SET.has(id)||entries.has(id))continue;
  if([MAIN+'/archive/'+id,ORIGIN+'/archive/'+id,ORIGIN+'/receipts/'+id,ORIGIN+'/catalog/'+id].some(u=>publicationRule(u)))continue;
  ids.push(id);
 }
 return ids;
})());
const FINDING_AID_PAGES=Math.ceil(FINDING_AID_IDS.length/FINDING_AID_PAGE_SIZE);
const FINDING_AID_GROUPS=Math.ceil(FINDING_AID_PAGES/FINDING_AID_GROUP_SIZE);
function findingAidPage(page=0,group=0){
 const root=FINDING_AID_ROOT;
 const description='A source-format finding aid derived from the GAH public identifier inventory. It lists identifiers and recorded PDF availability, not document contents or publication clearance.';
 if(!page){
  const start=group?(group-1)*FINDING_AID_GROUP_SIZE:0;
  const end=group?Math.min(start+FINDING_AID_GROUP_SIZE,FINDING_AID_PAGES):FINDING_AID_GROUPS;
  const ranges=Array.from({length:end-start},(_,i)=>{
   const n=start+i;
   if(!group){
    const first=n*FINDING_AID_GROUP_SIZE*FINDING_AID_PAGE_SIZE;
    const last=Math.min(first+FINDING_AID_GROUP_SIZE*FINDING_AID_PAGE_SIZE,FINDING_AID_IDS.length)-1;
    return '<li><a href="'+root+'/group/'+(n+1)+'">'+FINDING_AID_IDS[first]+' through '+FINDING_AID_IDS[last]+'</a> ('+(last-first+1)+' identifiers)</li>';
   }
   const ids=FINDING_AID_IDS.slice(n*FINDING_AID_PAGE_SIZE,(n+1)*FINDING_AID_PAGE_SIZE);
   return '<li><a href="'+root+'/'+(n+1)+'">'+ids[0]+' through '+ids.at(-1)+'</a> ('+ids.length+' identifiers)</li>';
  }).join('');
  return eftaCatalogPage(group?root+'/group/'+group:root,group?'EFTA source-format finding aids: group '+group:'EFTA public source-format finding aids',description,'<p>Inventory snapshot: '+esc(EFTA_UNIFIED_CATALOG_SUMMARY.as_of)+'. '+eftaCatalogNum(FINDING_AID_IDS.length)+' additional identifiers, excluding existing published records and known policy dispositions.</p><p><a href="'+root+'">All inventory groups</a></p><ol>'+ranges+'</ol><p><a href="/catalog">Exact-ID inventory lookup</a></p>');
 }
 const ids=FINDING_AID_IDS.slice((page-1)*FINDING_AID_PAGE_SIZE,page*FINDING_AID_PAGE_SIZE);
 const rows=ids.map(id=>'<tr><th scope="row">'+id+'</th><td>PDF recorded</td></tr>').join('');
 const nav='<nav><a href="'+root+'">All ranges</a> · <a href="'+root+'/group/'+Math.ceil(page/FINDING_AID_GROUP_SIZE)+'">This inventory group</a>'+(page>1?' · <a href="'+root+'/'+(page-1)+'">Previous range</a>':'')+(page<FINDING_AID_PAGES?' · <a href="'+root+'/'+(page+1)+'">Next range</a>':'')+'</nav>';
 return eftaCatalogPage(root+'/'+page,'EFTA source inventory '+ids[0]+' to '+ids.at(-1),description,'<p>Inventory snapshot: '+esc(EFTA_UNIFIED_CATALOG_SUMMARY.as_of)+'. Source availability may change. No OCR text, media, or original PDF is reproduced or linked here.</p>'+nav+'<table><caption>Recorded file availability</caption><thead><tr><th>Identifier</th><th>Source format</th></tr></thead><tbody>'+rows+'</tbody></table>'+nav+'<p><a href="/catalog">Use the exact-ID catalog</a></p>');
}
// Separate media metadata inventory. No media bytes, source URLs, or OCR are read.
const MEDIA_FINDING_ROOT='/catalog/media-finding-aids';
const MEDIA_FINDING_ROWS=Object.freeze((()=>{
 const rows=[];
 for(let i=0;i<EFTA_UNIFIED_CATALOG_SUMMARY.records;i++){
  const offset=i*5,flags=EFTA_UNIFIED_CATALOG_BUF.readUInt8(offset+4);
  if((flags&5)!==5||!(flags&56))continue;
  const id='EFTA'+String(EFTA_UNIFIED_CATALOG_BUF.readUInt32BE(offset)).padStart(8,'0');
  if(EFTA_INDEX_SET.has(id)||entries.has(id))continue;
  if([MAIN+'/archive/'+id,ORIGIN+'/archive/'+id,ORIGIN+'/receipts/'+id,ORIGIN+'/catalog/'+id].some(u=>publicationRule(u)))continue;
  rows.push({id,flags});
 }
 return rows;
})());
const MEDIA_FINDING_PAGES=Math.ceil(MEDIA_FINDING_ROWS.length/FINDING_AID_PAGE_SIZE);
function mediaFindingPage(page=0){
 const root=MEDIA_FINDING_ROOT;
 const description='Inventory metadata for EFTA records with visual references or recording classifications. A classification is not proof of unique media, content, or publication clearance.';
 const limits='<p>No original photographs, recordings, OCR, thumbnails or direct source links are reproduced here. Existing galleries and access decisions are unchanged.</p>';
 if(!page){
  const ranges=Array.from({length:MEDIA_FINDING_PAGES},(_,i)=>{
   const rows=MEDIA_FINDING_ROWS.slice(i*FINDING_AID_PAGE_SIZE,(i+1)*FINDING_AID_PAGE_SIZE);
   return '<li><a href="'+root+'/'+(i+1)+'">'+rows[0].id+' through '+rows.at(-1).id+'</a> ('+rows.length+' identifiers)</li>';
  }).join('');
  return eftaCatalogPage(root,'EFTA media metadata finding aids',description,'<p>Inventory snapshot: '+esc(EFTA_UNIFIED_CATALOG_SUMMARY.as_of)+'. '+eftaCatalogNum(MEDIA_FINDING_ROWS.length)+' additional media-classified identifiers.</p>'+limits+'<ol>'+ranges+'</ol><p><a href="/catalog/media">Media inventory overview</a></p>');
 }
 const rows=MEDIA_FINDING_ROWS.slice((page-1)*FINDING_AID_PAGE_SIZE,page*FINDING_AID_PAGE_SIZE);
 const body=rows.map(({id,flags})=>'<tr><th scope="row">'+id+'</th><td>'+[(flags&32)?'Visual reference':null,(flags&8)?'Video classification':null,(flags&16)?'Audio classification':null].filter(Boolean).join('; ')+'</td></tr>').join('');
 const nav='<nav><a href="'+root+'">All media ranges</a>'+(page>1?' · <a href="'+root+'/'+(page-1)+'">Previous range</a>':'')+(page<MEDIA_FINDING_PAGES?' · <a href="'+root+'/'+(page+1)+'">Next range</a>':'')+'</nav>';
 return eftaCatalogPage(root+'/'+page,'EFTA media metadata '+rows[0].id+' to '+rows.at(-1).id,description,limits+nav+'<table><caption>Recorded inventory classification</caption><thead><tr><th>Identifier</th><th>Classification</th></tr></thead><tbody>'+body+'</tbody></table>'+nav);
}
const EFTA_SITEMAP_LIMIT=30000;
const EFTA_SITEMAP_COUNT=Math.ceil(EFTA_INDEX_IDS.length/EFTA_SITEMAP_LIMIT);
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
function send(req,res,status,body,type='text/html; charset=utf-8',index='noindex,follow'){
 if(status===200&&type.startsWith('text/html')&&res.gahPublicAnalytics)body=res.gahPublicAnalytics(body);
 if(type.startsWith('text/html')&&publicationRule(ORIGIN+req.url)?.noindex)index='noindex,follow';
 if(type.startsWith('text/html')){body=qualityHtml(body,ORIGIN+req.url,manifest.entries);body=body.replace(/<meta\b(?=[^>]*name=["']robots["'])[^>]*>/ig,'<meta name="robots" content="'+index+'">');}
 res.writeHead(status,{'Content-Type':type,'Cache-Control':'no-store','CDN-Cache-Control':'no-store','X-Content-Type-Options':'nosniff','X-Robots-Tag':index,'X-GAH-Identifier-Host-Policy':'20261027'});
 res.end(req.method==='HEAD'?'':body);return true;
}
function redirect(req,res,to){res.writeHead(301,{Location:to,'Cache-Control':'no-store','X-GAH-Identifier-Host-Policy':'20261027'});res.end();return true;}
export function identifierHostPolicy(req,res){
 if(!['GET','HEAD'].includes(req.method))return false;
 if(String(req.headers.host||'').split(':')[0].toLowerCase()!=='wiki.grokarchivehub.com'||req.headers['x-gah-internal-wiki-proxy'])return false;
 const url=new URL(req.url,ORIGIN);const path=url.pathname.replace(/\/+$/,'')||'/';
 if((path==='/pdf-lite'||path==='/pdf-lite.html')&&!/^EFTA\d{8}$/.test(url.searchParams.get('id')||''))return send(req,res,404,'<!doctype html><html><head><title>Document not found | Grok Archive Hub</title><meta name="robots" content="noindex,follow"></head><body><main><h1>Document not found</h1><p>Supply a valid EFTA document identifier.</p></main></body></html>');
 if(path==='/catalog')return send(req,res,200,eftaCatalogOverviewPage(),'text/html; charset=utf-8','index,follow');
 if(path===FINDING_AID_ROOT&&FINDING_AID_PAGES)return send(req,res,200,findingAidPage(),'text/html; charset=utf-8','index,follow');
 const findingAidGroup=path.match(/^\/catalog\/finding-aids\/group\/([1-9][0-9]*)$/);
 if(findingAidGroup){
  const group=Number(findingAidGroup[1]);
  if(!Number.isSafeInteger(group)||group>FINDING_AID_GROUPS)return send(req,res,404,'Finding aid not found','text/plain; charset=utf-8','noindex,follow');
  return send(req,res,200,findingAidPage(0,group),'text/html; charset=utf-8','index,follow');
 }
 const findingAidRoute=path.match(/^\/catalog\/finding-aids\/([1-9][0-9]*)$/);
 if(findingAidRoute){
  const page=Number(findingAidRoute[1]);
  if(!Number.isSafeInteger(page)||page>FINDING_AID_PAGES)return send(req,res,404,'Finding aid not found','text/plain; charset=utf-8','noindex,follow');
  return send(req,res,200,findingAidPage(page),'text/html; charset=utf-8','index,follow');
 }
 if(path==='/sitemap-finding-aids.xml'){
  if(!FINDING_AID_PAGES)return send(req,res,404,'No finding aids','text/plain; charset=utf-8','noindex,follow');
  const paths=[FINDING_AID_ROOT,...Array.from({length:FINDING_AID_GROUPS},(_,i)=>FINDING_AID_ROOT+'/group/'+(i+1)),...Array.from({length:FINDING_AID_PAGES},(_,i)=>FINDING_AID_ROOT+'/'+(i+1))];
  const xml='<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">'+paths.map(p=>'<url><loc>'+ORIGIN+p+'</loc></url>').join('')+'</urlset>';
  return send(req,res,200,xml,'application/xml; charset=utf-8','index,follow');
 }
 if(path===MEDIA_FINDING_ROOT&&MEDIA_FINDING_PAGES)return send(req,res,200,mediaFindingPage(),'text/html; charset=utf-8','index,follow');
 const mediaFindingRoute=path.match(/^\/catalog\/media-finding-aids\/([1-9][0-9]*)$/);
 if(mediaFindingRoute){
  const page=Number(mediaFindingRoute[1]);
  if(!Number.isSafeInteger(page)||page>MEDIA_FINDING_PAGES)return send(req,res,404,'Finding aid not found','text/plain; charset=utf-8','noindex,follow');
  return send(req,res,200,mediaFindingPage(page),'text/html; charset=utf-8','index,follow');
 }
 if(path==='/sitemap-media-finding-aids.xml'){
  if(!MEDIA_FINDING_PAGES)return send(req,res,404,'No media finding aids','text/plain; charset=utf-8','noindex,follow');
  const paths=[MEDIA_FINDING_ROOT,...Array.from({length:MEDIA_FINDING_PAGES},(_,i)=>MEDIA_FINDING_ROOT+'/'+(i+1))];
  const xml='<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">'+paths.map(p=>'<url><loc>'+ORIGIN+p+'</loc></url>').join('')+'</urlset>';
  return send(req,res,200,xml,'application/xml; charset=utf-8','index,follow');
 }
 if(path==='/catalog/media')return send(req,res,200,eftaCatalogMediaPage(),'text/html; charset=utf-8','index,follow');
 if(path==='/catalog/lookup'){
  const raw=String(url.searchParams.get('id')||'').trim().toUpperCase();
  if(!/^EFTA\d{8}$/.test(raw))return send(req,res,400,'Invalid exact EFTA identifier','text/plain; charset=utf-8','noindex,follow');
  return redirect(req,res,ORIGIN+'/catalog/'+raw);
 }
 const eftaCatalogRecord=path.match(/^\/catalog\/(EFTA\d{8})$/);
 if(eftaCatalogRecord){
  const id=eftaCatalogRecord[1];
  const flags=eftaCatalogFlags(id);
  if(!flags)return send(req,res,404,'Record identifier not found','text/plain; charset=utf-8','noindex,follow');
  return send(req,res,200,eftaCatalogExactIdPage(id,flags),'text/html; charset=utf-8','noindex,follow');
 }
  const id=path.match(/^\/archive\/efta(\d{1,8})(?:\.html)?$/i);
 if(id){
  const normalized='EFTA'+id[1].padStart(8,'0');
  // Existing main-site dossiers retain their selected editorial canonical.
  // Unscreened IDs retain the prior main-site source-locator redirect and never expose raw OCR here.
  if(entries.has(normalized)||!EFTA_INDEX_SET.has(normalized))return redirect(req,res,MAIN+'/archive/'+normalized+url.search);
  if(path!=='/archive/'+normalized)return redirect(req,res,ORIGIN+'/archive/'+normalized+url.search);
  return false; // Qualified canonical record is served by the existing source gateway, not a proxy.
 }
 if(path==='/wiki'||path==='/grok-command-v4')return redirect(req,res,ORIGIN+'/');
 if(path==='/topics')return redirect(req,res,MAIN+'/topics');
 if(path==='/methodology')return redirect(req,res,MAIN+'/methodology');
 if(path==='/barak'||path==='/dispatches/barak-archive')return redirect(req,res,MAIN+'/barak');
 if(path==='/receipts')return redirect(req,res,ORIGIN+'/archive');
 const topicTools=["/topics/maxwell-prosecution", "/topics/epstein-victim-services-doj-coordination", "/topics/epstein-victim-notification-vns-sdny-outreach", "/topics/sdny-epstein-maxwell-court-filings"];
 if(topicTools.includes(path))return send(req,res,200,fs.readFileSync('/app/topic-pages/'+path.split('/').pop()+'.html','utf8'),'text/html; charset=utf-8','index,follow');
 const research=RESEARCH_ROUTES.find(r=>r.path===path);
 if(research){
  if(research.owner==='main')return redirect(req,res,MAIN+research.path+url.search);
  if(path!=='/research/evidence/black-book-epstein'){
   const html=fs.readFileSync('/app/'+research.file,'utf8');
   return send(req,res,200,html,'text/html; charset=utf-8',research.indexable?'index,follow':'noindex,follow');
  }
 }
 if(path==='/robots.txt')return send(req,res,200,'User-agent: *\nContent-signal: search=yes, ai-input=yes, ai-train=no, use=reference\nAllow: /\nDisallow: /api/\nDisallow: /pdf-viewer\nDisallow: /pdf-viewer.html\nSitemap: '+ORIGIN+'/sitemap-index.xml\n\nUser-agent: GPTBot\nUser-agent: ClaudeBot\nUser-agent: Google-Extended\nUser-agent: Applebot-Extended\nUser-agent: CCBot\nUser-agent: anthropic-ai\nUser-agent: Claude-Web\nUser-agent: Amazonbot\nUser-agent: Bytespider\nUser-agent: Diffbot\nUser-agent: omgili\nUser-agent: cohere-ai\nUser-agent: MistralAI-Training\nUser-agent: meta-externalagent\nUser-agent: GoogleOther\nUser-agent: Google-CloudVertexBot\nUser-agent: Baiduspider\nUser-agent: PetalBot\nDisallow: /\n','text/plain; charset=utf-8','index,follow');
 if(path==='/sitemap-index.xml'){
  const locs=[ORIGIN+'/sitemap.xml',...(FINDING_AID_PAGES?[ORIGIN+'/sitemap-finding-aids.xml']:[]),...(MEDIA_FINDING_PAGES?[ORIGIN+'/sitemap-media-finding-aids.xml']:[]),...Array.from({length:EFTA_SITEMAP_COUNT},(_,i)=>ORIGIN+'/sitemap-efta-'+(i+1)+'.xml')];
  const xml='<?xml version="1.0" encoding="UTF-8"?>\n<sitemapindex xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n'+locs.map(loc=>'<sitemap><loc>'+loc+'</loc></sitemap>').join('\n')+'\n</sitemapindex>\n';
  return send(req,res,200,xml,'application/xml; charset=utf-8','index,follow');
 }
 if(path==='/sitemap-archive-1.xml')return redirect(req,res,ORIGIN+'/sitemap-efta-1.xml');
 const eftaSitemap=path.match(/^\/sitemap-efta-(\d+)\.xml$/);
 if(eftaSitemap){
  const page=Number(eftaSitemap[1]);
  if(!Number.isInteger(page)||page<1||page>EFTA_SITEMAP_COUNT)return send(req,res,404,'Not Found','text/plain; charset=utf-8','noindex,follow');
  const records=EFTA_INDEX_IDS.slice((page-1)*EFTA_SITEMAP_LIMIT,page*EFTA_SITEMAP_LIMIT);
  const xml='<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n'+records.map(id=>'<url><loc>'+ORIGIN+'/archive/'+id+'</loc><lastmod>'+EFTA_SEARCH_CATALOG.date+'</lastmod></url>').join('\n')+'\n</urlset>\n';
  return send(req,res,200,xml,'application/xml; charset=utf-8','index,follow');
 }
 if(['/sitemap.xml','/sitemap-global.xml'].includes(path)){
  const paths=['/','/archive','/research-index','/catalog','/catalog/media',...manifest.entries.filter(e=>e.indexable).map(e=>'/receipts/'+e.id),...RESEARCH_ROUTES.filter(r=>r.owner==='wiki'&&r.indexable).map(r=>r.path),...topicTools].filter(p=>{const rule=publicationRule(ORIGIN+p);return !rule?.noindex&&(!rule?.canonical||rule.canonical===ORIGIN+p);});
  const xml='<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n'+paths.map(p=>'<url><loc>'+ORIGIN+p+'</loc><lastmod>'+manifest.updated+'</lastmod></url>').join('\n')+'\n</urlset>\n';
  return send(req,res,200,xml,'application/xml; charset=utf-8','index,follow');
 }
 if(path==='/'||path==='/archive'){
  let html=fs.readFileSync('/app/wiki-home-identifiers.html','utf8');
  if(path==='/archive')html=html.replace(/<h1>[^<]+<\/h1>/,'<h1>Receipt-card archive</h1>').replace('<link rel="canonical" href="'+ORIGIN+'/">','<link rel="canonical" href="'+ORIGIN+'/archive">').replace('content="'+ORIGIN+'/"','content="'+ORIGIN+'/archive"').replace('<title>Receipt cards and research index','<title>Receipt-card archive').replace('content="Receipt cards and research index"','content="Receipt-card archive"');
  const catalogNav='<section id="efta-source-inventory" aria-label="Full EFTA source inventory"><h2>Full EFTA source inventory</h2><p>Search '+eftaCatalogNum(EFTA_UNIFIED_CATALOG_SUMMARY.records)+' distinct EFTA records by exact identifier, and identify PDF, OCR, video and audio availability without assuming media content or exposing unreviewed personal details.</p><p><a href="/catalog">Explore the complete source catalog</a> · <a href="/catalog/media">Media-aware source inventory</a></p></section>';
  html=html.replace('</main>',catalogNav+'</main>');
  return send(req,res,200,html,'text/html; charset=utf-8','index,follow');
 }
 if(path==='/research/evidence/black-book-epstein')return send(req,res,200,fs.readFileSync('/app/black-book-source-guide.html','utf8'),'text/html; charset=utf-8','index,follow');
 if(path==='/research-index'){
  let html=fs.readFileSync('/app/research-index.html','utf8');
  html=html.replace(/<link\b(?=[^>]*rel=["']canonical["'])[^>]*>/ig,'<link rel="canonical" href="'+ORIGIN+'/research-index">').replace(/<meta\b(?=[^>]*name=["']robots["'])[^>]*>/ig,'<meta name="robots" content="index,follow">');
  html=html.replace(/<meta\b(?=[^>]*property=["']og:url["'])[^>]*>/ig,'<meta property="og:url" content="'+ORIGIN+'/research-index">');
    const discoveryRoutes=RESEARCH_ROUTES.filter(r=>r.owner==='wiki'&&r.indexable&&!publicationRule(ORIGIN+r.path)?.noindex).sort((a,b)=>a.title.localeCompare(b.title));
  const sourceCards=manifest.entries.filter(e=>e.indexable).filter(e=>{const u=ORIGIN+'/receipts/'+e.id;const r=publicationRule(u);return !r?.noindex&&(!r?.canonical||r.canonical===u);}).sort((a,b)=>a.id.localeCompare(b.id));
  const discovery='<section id="open-research-index"><h2>Public research topics and source guides ('+discoveryRoutes.length+')</h2><p>Each topic is a finding aid, not a claim that all linked documents have been adjudicated. Source files and redactions retain their limits.</p><ul>'+discoveryRoutes.map(r=>'<li><a href="'+ORIGIN+esc(r.path)+'">'+esc(r.title)+'</a></li>').join('')+'</ul><h2>Standalone verified receipt records ('+sourceCards.length+')</h2><p>These receipt cards have their own source-record page. Cards with an existing main-site investigation continue to point to that canonical article.</p><ul>'+sourceCards.map(e=>'<li><a href="'+ORIGIN+'/receipts/'+esc(e.id)+'">'+esc(e.id)+' — '+esc(e.title)+'</a></li>').join('')+'</ul></section>';
  const eftaSearch='<section id="wiki-efta-open-catalog"><h2>Open EFTA source record collection ('+EFTA_INDEX_IDS.length.toLocaleString('en-US')+')</h2><p>Source-backed document records with meaningful OCR excerpts and screening for identity or contact-detail markers. The archive records show what files contain, not a finding of wrongdoing. Use exact file identifiers to inspect the record.</p><form action="'+MAIN+'/search"><label>EFTA document lookup <input name="q" placeholder="EFTA01234567" pattern="EFTA[0-9]{8}"></label><button type="submit">Find EFTA document</button></form><p><a href="'+ORIGIN+'/sitemap-efta-1.xml">Browse the public EFTA document list</a> · <a href="'+ORIGIN+'/sitemap-index.xml">All research sitemaps</a></p></section>';
  html=html.replace('</main>','<p><a href="'+MAIN+'/archive/ids">Read the published document dossiers</a> · <a href="/archive">Browse receipt cards</a> · <a href="/catalog">Look up all EFTA source formats</a></p>'+discovery+eftaSearch+'</main>');
  return send(req,res,200,html,'text/html; charset=utf-8','index,follow');
 }
 const receipt=path.match(/^\/receipts\/efta(\d{1,8})$/i);
 if(receipt){
  const id='EFTA'+receipt[1].padStart(8,'0');
  if(path!=='/receipts/'+id)return redirect(req,res,ORIGIN+'/receipts/'+id+url.search);
  const e=entries.get(id);
  if(e){
   const rule=publicationRule(ORIGIN+path);
   const canonical=rule?.canonical||ORIGIN+path;
   const index=e.indexable&&!rule?.noindex&&canonical===ORIGIN+path;
   const crumbs={'@context':'https://schema.org','@type':'BreadcrumbList',itemListElement:[
    {'@type':'ListItem',position:1,name:'Receipt cards',item:ORIGIN+'/archive'},
    {'@type':'ListItem',position:2,name:id+' receipt card',item:ORIGIN+path}
   ]};
   const html=fs.readFileSync('/app/identifier-receipts/'+id+'.html','utf8').replace('</head>','<script type="application/ld+json">'+JSON.stringify(crumbs)+'</script></head>');
   return send(req,res,200,html,'text/html; charset=utf-8',index?'index,follow':'noindex,follow');
  }
  return send(req,res,404,'<!doctype html><html lang="en"><head><meta charset="utf-8"><title>'+id+' unavailable | Grok Archive Hub</title><meta name="robots" content="noindex,follow"></head><body><main><h1>'+id+' — receipt unavailable</h1><p>No reviewed receipt card is published for this identifier.</p><form action="'+MAIN+'/search"><label>Search the archive <input name="q" value="'+id+'"></label><button>Search</button></form><p><a href="https://www.justice.gov/epstein/search">DOJ library search</a> · <a href="/archive">Published receipts</a></p></main></body></html>');
 }
 return false;
}
