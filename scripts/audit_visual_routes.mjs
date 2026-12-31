// Enumerate file-backed pages plus sitemap and linked route families. Never fetch
// live credentials, paid resources or upstream material during the render pass.
import {execFileSync} from 'node:child_process';
import fs from 'node:fs/promises';
import worker from '../_worker.js';
import {HeadHtmlRewriterFixture} from '../tests/fixtures/html-rewriter-head.mjs';
globalThis.HTMLRewriter??=HeadHtmlRewriterFixture;
const root=new URL('../',import.meta.url);
const origin='https://grokarchivehub.com';
const inventory=JSON.parse(await fs.readFile(process.argv[2],'utf8'));
const files=execFileSync('git',['ls-files','*.html'],{cwd:root,encoding:'utf8'}).trim().split('\n');
const paths=new Set([...inventory.results,...inventory.linked].map(r=>r.path));
const external=[];
for(const file of files){
 if(/^(backend|tests)\//.test(file)||file==='atlas/prepared-reader.html'||file.startsWith('content/drafts/')||file.startsWith('frontdoor/responsive-check-')){external.push(file);continue}
 paths.add('/'+file.replace(/(^|\/)index\.html$/,'$1').replace(/\.html$/,''));
}
const env={GAH_GOOGLE_TAG_ENABLED:'false',ASSETS:{async fetch(req){
 const path=new URL(req.url||req).pathname;
 for(const f of (path==='/'?['/index.html']:[path,path+'.html',path+'/index.html'])){
  try{
   const source=new URL('.'+f,root);
   if(!source.href.startsWith(root.href))continue;
   const body=await fs.readFile(source);
   return new Response(body,{headers:{'Content-Type':f.endsWith('.json')?'application/json':'text/html'}});
  }catch{}
 }
 return new Response('missing',{status:404});
}}};
globalThis.fetch=async()=>new Response('upstream required',{status:503});
const rows=[];
for(const path of [...paths].sort()){
 try{
  const r=await worker.fetch(new Request(origin+path),env);
  const html=await r.text();
  const reader=/text\/html/i.test(r.headers.get('content-type')||'')&&/<main\b/i.test(html);
  rows.push({path,status:r.status,reader,styles:html.includes('reading-v4.css?v=45b'),navigation:html.includes('reading-v4.js?v=45b'),canonical:/rel="canonical"/i.test(html),h1:/<h1\b/i.test(html),family:path.split('/')[1]||'home'});
 }catch{rows.push({path,status:0})}
}
console.log(JSON.stringify({tracked:files.length,external,rows}));
