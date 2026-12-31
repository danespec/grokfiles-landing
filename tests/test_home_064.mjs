import { createHash } from 'node:crypto';
import { workerTestSource } from './worker-test-source.mjs';
import assert from 'node:assert/strict';
import {readFile,stat} from 'node:fs/promises';
import {execFileSync} from 'node:child_process';
const root=new URL('../',import.meta.url);
const read=p=>readFile(new URL(p,root),'utf8');
const home=await read('index.html');
const before=execFileSync('git',['show','edc663ea11ac931f8e6c1fb82618a1d7f6e31a39:index.html'],{encoding:'utf8'});
const hrefs=s=>new Set([...s.matchAll(/\bhref="([^"]+)"/g)].map(m=>m[1]).filter(h=>!h.startsWith('#')&&!h.includes('.css')));
for(const href of hrefs(before))assert(hrefs(home).has(href),'Retained original article/source/navigation link: '+href);
assert.match(home,/<main id="main" tabindex="-1">\s*<section class="hero"/);
assert(home.indexOf('<section class="hero"')<home.indexOf('id="trump-records-2015"'));
assert.equal((home.match(/<h1\b/g)||[]).length,1);
assert.equal((home.match(/class="story"/g)||[]).length,6);
assert.match(home,/<summary>Browse 31 more reports<\/summary>/);
assert.match(home,/<form action="\/search" method="get"/);
assert.match(home,/<label for="home-query">/);
for(const id of ['search-archive','research-guides','epstein-evidence-directory-heading'])assert(home.includes('id="'+id+'"'));
const ids=[...home.matchAll(/\bid="([^"]+)"/g)].map(m=>m[1]);
assert.equal(ids.length,new Set(ids).size,'Unique IDs');
for(const m of home.matchAll(/<img\b([^>]*)>/g)){
  assert.match(m[1],/\balt=/);assert.match(m[1],/\bwidth=/);assert.match(m[1],/\bheight=/);
  if(m[1].includes('hero-hold-the-letter.jpg'))assert.match(m[1],/fetchpriority="high" loading="eager"/);
  else if(!m[1].includes('hero-desk')&&!m[1].includes('doc-'))assert.match(m[1],/loading="lazy"/);
}
const assets=['assets/home-hero-064.avif','assets/home-pinboard-064.avif','assets/images/barak-archive-card-064.avif'];
for(const file of assets){const bytes=await readFile(new URL(file,root));assert(bytes.subarray(4,32).includes(Buffer.from('avif')));assert((await stat(new URL(file,root))).size<100000);}
const source=await read('_worker.js');
const {default:worker}=await import('data:text/javascript;base64,'+Buffer.from(workerTestSource(source)).toString('base64'));
const response=await worker.fetch(new Request('https://grokarchivehub.com/'),{ASSETS:{fetch:async()=>new Response(home,{headers:{'Content-Type':'text/html'}})}});
assert.equal(response.status,200);assert.match(response.headers.get('X-Robots-Tag'),/index,follow/);
const rendered=await response.text();
// The publisher verification tag is paused before execution. It is not a display
// ad placement; explicitly constrain it, then retain the original loader ban.
const publisherTag=/<script data-gah-cmp-publisher-tag async crossorigin="anonymous" src="https:\/\/pagead2\.googlesyndication\.com\/pagead\/js\/adsbygoogle\.js\?client=ca-pub-2417980244192018"><\/script>/g;
assert.equal((rendered.match(publisherTag)||[]).length,1,'Exactly one established CMP publisher tag');
assert(rendered.includes('<script>(window.adsbygoogle=window.adsbygoogle||[]).pauseAdRequests=1;</script><script data-gah-cmp-publisher-tag'),'Pause precedes publisher verification');
assert.equal(response.headers.get('X-GAH-Ad-Approved'),'false');
assert.doesNotMatch(rendered,/<ins\b[^>]*class="adsbygoogle"/);
assert.doesNotMatch(rendered.replace(publisherTag,''),/pagead\/js\/adsbygoogle\.js/);
assert.match(rendered,/href="\/assets\/home-064.css"/);
assert.match(response.headers.get('Content-Security-Policy'),/frame-ancestors 'none'/);
console.log('PASS featured lead, retained article/source links, six compact cards, native search, responsive image markup and payload limits, metadata and disabled ad loader');

// The preload must select the same bytes as the picture, including on high-DPI screens.
const [,sources,sizes]=home.match(/imagesrcset="([^"]+)" imagesizes="([^"]+)"/);
assert(home.includes('<source type="image/webp" srcset="'+sources+'" sizes="'+sizes+'">'));
const headers=await read('_headers');
for(const item of sources.split(', ')){
  const [url,width]=item.split(' ');
  const bytes=await readFile(new URL('..'+url,import.meta.url));
  const hash=createHash('sha256').update(bytes).digest('hex').slice(0,12);
  assert.equal(url,'/frontdoor/letter-'+parseInt(width)+'.'+hash+'.webp');
  assert(headers.includes(url+'\n  Cache-Control: public, max-age=31536000, immutable'));
}
