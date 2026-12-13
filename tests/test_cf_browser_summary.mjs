import assert from 'node:assert/strict';
import {crawlerReport} from '../workers/lib/crawler-report.mjs';
const env={GA4_API_SECRET:'test',GA4_MEASUREMENT_ID:'G-XHE84C8D1V'};
const calls=[];
globalThis.fetch=async (url,opt)=>{calls.push(JSON.parse(opt.body));return Response.json({validationMessages:[]})};
async function send(rows,authorized=true,kind='browser'){
 const body=JSON.stringify({kind,hour:Math.floor(Date.now()/3600000-3)*3600,rows});
 return (await crawlerReport(new Request('https://example.org',{method:'POST',body,headers:{'Content-Length':String(body.length)}}),env,authorized)).status;
}
const row=['main','reddit',3];
assert.equal(await send([row],false),401);
for(const bad of [[row,row],[['main','raw.url',2]],[['wiki','other',-1]],[['bad','reddit',2]]])assert.equal(await send(bad),400);
assert.equal(calls.length,0);
assert.equal(await send([row]),200);
assert.equal(calls.length,2);
assert.deepEqual(calls[1].events,[{name:'cf_browser_summary',params:{cf_site:'main',cf_referral:'reddit',cf_browser_loads:3,content_group:'CF browser / main / reddit'}}]);
assert.equal(await send([['bingbot','wiki','archive',200,2]],true,'crawler'),200);
assert.equal(calls[3].events[0].name,'crawler_activity');
