import {researchPaths} from '../workers/lib/research-paths.mjs';
import assert from 'node:assert/strict';
for(const host of ['grokarchivehub.com','wiki.grokarchivehub.com']){
 const paths=host.startsWith('wiki')?['/catalog','/catalog/media','/research/evidence/example','/research/record','/topics/court','/archive/EFTA00039884','/catalog/finding-aids/group/1','/receipts/test']:['/investigations/bank-records','/news/custody','/dispatches/court','/archive/EFTA00012345','/entities/test','/topics/example','/reels/test','/timelines/test','/atlas/',...Array.from({length:12},(_,i)=>'/guides/epstein-files-data-set-'+(i+1))];
 for(const p of paths){
  const url='https://'+host+p;
  const page='<html><head><title>Test &amp; check</title><link href="'+url+'" rel="canonical"/></head><body><main></main></body></html>';
  const result=researchPaths(page,url+'?q=private');
  assert.match(result,/data-gah-paths/);assert(!result.includes('private'));assert.equal(researchPaths(result,url),result);
  const schema=JSON.parse(result.match(/<script[^>]+>(.*?)<\/script>/)[1]);assert.equal(schema.itemListElement.at(-1).item,url);
  for(const html of [page.replace('</head>','<meta name="robots" content="noindex,follow"></head>'),page.replace(url,url+'-other')])assert.equal(researchPaths(html,url),html)
 }
}
console.log('PASS research navigation, canonical and noindex controls');
