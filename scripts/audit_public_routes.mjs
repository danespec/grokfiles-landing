// Run against the Worker and tracked assets. No calls to external origins or paid APIs.
import worker from '../_worker.js';
import fs from 'node:fs/promises';
import {HeadHtmlRewriterFixture} from '../tests/fixtures/html-rewriter-head.mjs';
globalThis.HTMLRewriter ??= HeadHtmlRewriterFixture;
const origin='https://grokarchivehub.com';
const env={GAH_GOOGLE_TAG_ENABLED:'false',ASSETS:{async fetch(input){
 const path=new URL(input.url||input).pathname;
 if(path.includes('..'))throw Error('path');
 for(const file of path==='/'?['/index.html']:[path,path+'.html',path+'/index.html']){
  try{return new Response(await fs.readFile(new URL('..'+file,import.meta.url)),{headers:{'Content-Type':file.endsWith('.json')?'application/json':'text/html'}})}catch{}
 }
 return new Response('Missing',{status:404});
}}};
globalThis.fetch=async()=>new Response('Origin unavailable',{status:503});
const get=path=>worker.fetch(new Request(origin+path),env);
const xml=await (await get('/sitemap.xml')).text();
const paths=new Set([...xml.matchAll(/<loc>https:\/\/grokarchivehub\.com([^<]+)<\/loc>/g)].map(m=>m[1]));
const sitemap=paths.size;
const dossiers=JSON.parse(await fs.readFile(new URL('../content/identifier-dossiers.json',import.meta.url))).entries;
for(const d of dossiers) paths.add('/archive/'+d.id);
for(const p of ['/archive','/search','/start','/contradiction-ledger','/open-questions','/membership','/about','/reading-room','/visual-evidence','/document-autopsies','/contact','/corrections','/newsletter','/archive/ids','/investigations','/news','/evidence-briefs','/dispatches','/privacy','/terms']) paths.add(p);
const results=[], incoming=new Set();
for(const path of paths){
 try {
  const r=await get(path),html=await r.text();
  const canonical=html.match(/<link[^>]*rel="canonical"[^>]*href="([^"]+)"/i)?.[1];
  const links=[...html.matchAll(/<a\b[^>]*href="([^"]+)"/gi)].map(m=>new URL(m[1],origin+path)).filter(u=>u.origin===origin);
  for(const u of links) if(u.pathname!==path) incoming.add(u.pathname);
  results.push({path,status:r.status,canonical,title:html.match(/<title>([^<]*)/i)?.[1],h1:(html.match(/<h1\b/gi)||[]).length,
   schema:html.includes('application/ld+json'),social:html.includes('og:image'),design:html.includes('/frontdoor/edition'),links:links.length,
   noindex:/noindex/i.test(r.headers.get('X-Robots-Tag')||'')||/<meta[^>]+name="robots"[^>]*noindex/i.test(html)});
 } catch {results.push({path,status:0})}
}
for(const row of results) row.incoming=incoming.has(row.path);
// Follow only HTML reader destinations, offline, one hop beyond the inventory.
const linked=[];
for(const path of [...incoming].sort()){
 if(paths.has(path)||!/^\/[a-zA-Z0-9/_-]+$/.test(path)||/^\/(?:cdn-cgi|api|admin|account|auth|payment|checkout|login|unsubscribe|logout)(\/|$)/.test(path))continue;
 try {
   const r=await get(path);
   linked.push({path,status:r.status,location:r.headers.get('location')});
   await r.body?.cancel();
 } catch {linked.push({path,status:0})}
}
console.log(JSON.stringify({sitemap,dossiers:dossiers.length,results,linked}));
