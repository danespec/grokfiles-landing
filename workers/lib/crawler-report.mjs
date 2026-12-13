// Private operational aggregate. The fixed service identity represents the collector.
const clients = new Set(['meta_webindexer','amazon_search','mj12','applebot','facebook_preview','googlebot','bingbot','msh_pdfmin','gptbot','oai_searchbot','claudebot','ccbot','other_declared_bot']);
const routes = new Set(['pdf_viewer','pdf_source','editorial','archive','catalog','assets','robots_sitemap','api','home','other']);
export async function crawlerReport(request,env,authorized) {
 const respond=(status,ok=false)=>Response.json({ok},{status,headers:{'Cache-Control':'no-store'}});
 if(!authorized)return respond(401);
 if(request.method!=='POST')return respond(405);
 if(!env.GA4_API_SECRET||env.GA4_MEASUREMENT_ID!=='G-XHE84C8D1V')return respond(503);
 const size=Number(request.headers.get('Content-Length'));if(!(size>0&&size<=10000))return respond(413);
 let body;try{body=await request.json();}catch{return respond(400);}
 const {hour,rows}=body||{};
 if(!Number.isSafeInteger(hour)||hour%3600||hour*1000>Date.now()-3600000||hour*1000<Date.now()-70*3600000||!Array.isArray(rows)||!rows.length||rows.length>25)return respond(400);
 const events=[];
 const browser=body.kind==='browser';
 if(browser && rows.length>12)return respond(400);
 const seen=new Set();
 for(const row of rows){
  if(browser){
   if(!Array.isArray(row)||row.length!==3)return respond(400);
   const [site,source,loads]=row;
   const group='CF browser / '+site+' / '+source;
   if(!['main','wiki'].includes(site)||!['reddit','x','search','internal','unknown','other'].includes(source)||!Number.isSafeInteger(loads)||loads<1||loads>10000000||seen.has(group))return respond(400);
   seen.add(group);
   events.push({name:'cf_browser_summary',params:{cf_site:site,cf_referral:source,cf_browser_loads:loads,content_group:group}});
   continue;
  }
  if(!Array.isArray(row)||row.length!==5)return respond(400);
  const [crawler,host,route,status,count]=row;
  if(!clients.has(crawler)||!['main','wiki'].includes(host)||!routes.has(route)||!Number.isInteger(status)||status<100||status>599||!Number.isSafeInteger(count)||count<1)return respond(400);
  events.push({name:'crawler_activity',params:{crawler_name:crawler,archive_host:host,path_group:route,response_status:String(status),request_count:count,value:count,content_group:[crawler,host,route,status].join(" / ")}});
 }
 const url=new URL('https://www.google-analytics.com/mp/collect');url.searchParams.set('measurement_id',env.GA4_MEASUREMENT_ID);url.searchParams.set('api_secret',env.GA4_API_SECRET);
 const payload={client_id:'3912258061.1796950800',timestamp_micros:(hour+3599)*1000000,consent:{ad_user_data:'DENIED',ad_personalization:'DENIED'},events};
 const validation=new URL(url);validation.pathname='/debug/mp/collect';
 try {
 const checked=await fetch(validation.href,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({...payload,validation_behavior:'ENFORCE_RECOMMENDATIONS'}),redirect:'manual',signal:AbortSignal.timeout(8000)});
 if(!checked.ok)return respond(424);
 const messages=(await checked.json()).validationMessages || [];
 if(messages.length)return Response.json({ok:false,issues:messages.map(m=>[m.fieldPath,m.validationCode])},{status:422});
 } catch {return respond(504);}
 try {
 const res=await fetch(url.href,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(payload),redirect:'manual',signal:AbortSignal.timeout(8000)});
 return respond(res.ok?200:502,res.ok);
 } catch {return respond(503);}
}
