// Isolated browser contract test: every HTTP request is fulfilled locally.
// No production requests, Google measurements, cookies or browser profiles are reused.
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
const { chromium } = await import(process.env.GAH_TEST_PLAYWRIGHT_MODULE || 'playwright');
const root = new URL('../', import.meta.url);
const browser = await chromium.launch({channel:process.env.GAH_TEST_BROWSER_CHANNEL || 'chrome',headless:true});
let checks=0;
function check(name,fn){fn();checks++;console.log('PASS '+name);}
async function fixture(options={}) {
 const context=await browser.newContext({userAgent:options.userAgent||'GAH browser fixture',viewport:{width:390,height:844},locale:options.locale||'en-US'});
 let tagRequests=0;
 await context.route('**/*',async route=>{
  const url=new URL(route.request().url());
  if(url.hostname==='www.googletagmanager.com') {assert.equal(url.pathname,'/gtag/js');assert.equal(url.searchParams.get('id'),'G-XHE84C8D1V');tagRequests++;return route.fulfill({status:200,contentType:'application/javascript',body:'window.__tag_fixture_loaded = true;'});}
  if(url.pathname.startsWith('/frontdoor/')) {
   const name=url.pathname.slice('/frontdoor/'.length);
   if(!['analytics.js','consent.js','consent.css'].includes(name))return route.abort();
   return route.fulfill({contentType:name.endsWith('.css')?'text/css; charset=utf-8':'application/javascript; charset=utf-8',body:await readFile(new URL('frontdoor/'+name,root),'utf8')});
  }
  const boot={schema:'gah.consent.v2',googleTagEnabled:options.enabled!==false,ga4MeasurementId:'G-XHE84C8D1V',unifiedConsent:true,advancedAnalytics:!!options.advanced,googleCmpAnalyticsEnabled:!!options.cmpPresent};
  return route.fulfill({contentType:'text/html; charset=utf-8',body:`<!doctype html><html><head><title>Public evidence fixture</title><script>window.GAH_CONSENT_BOOT=${JSON.stringify(boot)};window.dataLayer=[];window.gtag=function(){dataLayer.push(arguments)};gtag('consent','default',{analytics_storage:'denied',ad_storage:'denied',ad_user_data:'denied',ad_personalization:'denied'});${options.gatewayInjected?"window.google_tags_first_party=['G-XHE84C8D1V','G-OTHER'];gtag('js',new Date());gtag('set','developer_id.dY2E1Nz',true);":''}</script><link rel="stylesheet" href="/frontdoor/consent.css"><script defer src="/frontdoor/analytics.js"></script><script defer src="/frontdoor/consent.js"></script></head><body><h1>Public evidence fixture</h1><a href="https://www.justice.gov/source.pdf">Original PDF</a><a href="https://wiki.grokarchivehub.com/receipts/EFTA00035613">Receipt</a></body></html>`});
 });
 const page=await context.newPage();
 if(options.holdIdle) await page.addInitScript(()=>{window.requestIdleCallback=cb=>{window.flushTag=cb;};});
 const start=options.url||'https://grokarchivehub.com/archive/EFTA00035613?token=SECRET&email=person%40example.com&utm_source=facebook';
 if(options.cmpPresent) {
  await context.addCookies([{name:'gah_consent_shared_v1',value:encodeURIComponent(JSON.stringify({version:1,choice:'accept',consent:{analytics_storage:'granted'},updated_at:new Date().toISOString()})),domain:'.grokarchivehub.com',path:'/',secure:true,sameSite:'Lax'}]);
  await page.addInitScript(()=>{window.__tcfapi=function(){};});
 }
 await page.goto(start,options.referrer?{referer:options.referrer}:{});await page.waitForSelector('[data-gah-consent-ready]');
 const commands=()=>page.evaluate(()=>Array.from(dataLayer,a=>Array.from(a)));
 const events=async name=>{let consent='denied';const result=[];for(const a of await commands()){if(a[0]==='consent'&&a[2]?.analytics_storage)consent=a[2].analytics_storage;if(a[0]==='set'&&a[1]?.send_page_view&&consent==='granted'&&name==='page_view')result.push(['event','page_view',{...a[1],send_to:'G-XHE84C8D1V'}]);if(a[0]==='event'&&a[1]===name)result.push(a);}return result;};
 return {context,page,commands,events,tags:()=>tagRequests};
}
try {
 let revenue=await fixture({url:'https://grokarchivehub.com/?token=SECRET'});
 await revenue.page.evaluate(()=>{
  const main=document.createElement('main');
  main.innerHTML='<a data-research-cta="bulk" href="/api/bulk/v1/purchase">API credits</a> <a data-research-cta="docs" href="/api/bulk/v1/discovery">API onboarding</a> <a data-research-cta="feed" href="/contact#research-data">Feed quote</a> <a data-research-cta="inquiry" href="mailto:grokcloudflare@gmail.com?subject=GAH%20research%20data%20inquiry">Email inquiry</a> <a data-research-cta="bulk" href="https://grokarchivehub.com/api/bulk/v1/purchase">Absolute credits</a> <a data-research-cta="docs" href="https://grokarchivehub.com/api/bulk/v1/openapi.json">Absolute API docs</a> <a data-research-cta="docs" href="https://grokarchivehub.com/api/bulk/v1/discovery">Absolute onboarding</a> <a data-research-cta="feed" href="https://grokarchivehub.com/contact#research-data">Absolute quote</a> <a data-research-cta="bulk" href="https://example.org/">Unapproved target</a> <a data-research-cta="bulk" href="https://grokarchivehub.com.example.org/api/bulk/v1/purchase">Lookalike host</a> <a data-research-cta="bulk" href="https://grokarchivehub.com/api/bulk/v1/purchase?extra=1">Unexpected query</a>';
  document.body.append(main);
  document.addEventListener('click',e=>{if(e.target.closest('[data-research-cta]'))e.preventDefault();});
 });
 const clickRevenue=label=>revenue.page.getByRole('link',{name:label,exact:true}).click();
 await clickRevenue('API credits');
 assert.equal((await revenue.events('bulk_api_click')).length,0);
 await revenue.page.getByRole('button',{name:'Allow analytics',exact:true}).click();
 await revenue.page.waitForFunction(()=>document.documentElement.dataset.gahAnalytics==='pageview-queued');
 for(const [label,event] of [['API credits','bulk_api_click'],['API onboarding','bulk_api_docs_click'],['Feed quote','research_feed_click'],['Email inquiry','research_data_inquiry_click']]){
  await clickRevenue(label);
  const rows=await revenue.events(event);
  assert.equal(rows.length,1,event);
  assert.equal(rows[0][2].page_location,'https://grokarchivehub.com/');
  assert(!JSON.stringify(rows).includes('SECRET'));
 }
 for(const [label,event,count] of [['Absolute credits','bulk_api_click',2],['Absolute API docs','bulk_api_docs_click',2],['Absolute onboarding','bulk_api_docs_click',3],['Absolute quote','research_feed_click',2]]){
  await clickRevenue(label);
  const rows=await revenue.events(event);
  assert.equal(rows.length,count,event);
  assert.equal(rows.at(-1)[2].page_location,'https://grokarchivehub.com/');
  assert(!JSON.stringify(rows).includes('SECRET'));
 }
 for(const label of ['Unapproved target','Lookalike host','Unexpected query']) await clickRevenue(label);
 assert.equal((await revenue.events('bulk_api_click')).length,2);
 assert.equal((await revenue.events('purchase')).length,0);
 check('Revenue CTAs measure consented intent only, exact destinations, no personal data or fabricated purchase',()=>{});
 await revenue.context.close();
 let f=await fixture({gatewayInjected:true});
 check('gateway declaration never loads Google before consent',()=>assert.equal(f.tags(),0));
 await f.page.getByRole('button',{name:'Allow analytics',exact:true}).click();
 await f.page.waitForFunction(()=>document.documentElement.dataset.gahAnalytics==='pageview-queued');
 check('stale gateway marker is removed only for this stream',()=>{});
 assert.deepEqual(await f.page.evaluate(()=>window.google_tags_first_party),['G-OTHER']);
 const recovered=await f.commands();
 assert.equal(recovered.filter(a=>a[0]==='js').length,1);
 assert.equal(recovered.filter(a=>a[0]==='set'&&a[1]==='developer_id.dY2E1Nz').length,0);
 assert(recovered.some(a=>a[0]==='consent'&&a[2]?.analytics_storage==='denied'));
 assert(recovered.some(a=>a[0]==='consent'&&a[2]?.analytics_storage==='granted'));
 check('gateway recovery emits one consented view',()=>assert.equal(f.tags(),1));
 assert.equal((await f.events('page_view')).length,1);
 await f.context.close();
 f=await fixture({gatewayInjected:true});
 await f.page.getByRole('button',{name:'Reject nonessential',exact:true}).click();
 check('gateway recovery never runs on rejection',()=>assert.equal(f.tags(),0));
 assert.deepEqual(await f.page.evaluate(()=>window.google_tags_first_party),['G-XHE84C8D1V','G-OTHER']);
 await f.context.close();
 f=await fixture();
 check('no Google load before a decision',()=>assert.equal(f.tags(),0));
 assert.equal(await f.page.evaluate(()=>GAHAnalytics.searchHeaders()['X-GAH-Analytics-Consent']||''),'');
 await f.page.getByRole('button',{name:'Reject nonessential',exact:true}).click();
 check('reject loads no Google tag',()=>assert.equal(f.tags(),0));
 check('reject queues no pageview',()=>{});assert.equal((await f.events('page_view')).length,0);
 await f.page.getByRole('button',{name:'Privacy choices',exact:true}).click();
 await f.page.getByRole('checkbox',{name:'Analytics storage',exact:true}).check();
 await f.page.getByRole('button',{name:'Save',exact:true}).click();
 await f.page.waitForFunction(()=>document.documentElement.dataset.gahAnalytics==='pageview-queued');
 check('accept loads one Google tag',()=>assert.equal(f.tags(),1));
 assert.equal(await f.page.evaluate(()=>GAHAnalytics.searchHeaders()['X-GAH-Analytics-Consent']),'granted');
 let pv=await f.events('page_view');check('accept queues exactly one pageview',()=>assert.equal(pv.length,1));
 check('direct navigation does not invent a referrer',()=>assert.equal(pv[0][2].page_referrer,''));
 check('one correct stream and manual pageview configuration',()=>assert.deepEqual((pv[0][2].send_to),'G-XHE84C8D1V'));
 assert.equal((await f.commands()).filter(a=>a[0]==='config').length,0);const config=(await f.commands()).filter(a=>a[0]==='set'&&a[1]?.send_page_view);check('one automatic initial view, no redundant manual event',()=>assert.equal(config[0][1].send_page_view,true));assert.equal((await f.commands()).filter(a=>a[0]==='event'&&a[1]==='page_view').length,0);
 check('ordinary traffic has no debug parameter',()=>assert.equal(Object.hasOwn(config[0][1],'debug_mode'),false));
 check('secret and personal query values omitted; campaign retained',()=>{assert(!pv[0][2].page_location.includes('SECRET'));assert(!pv[0][2].page_location.includes('person'));assert(pv[0][2].page_location.includes('utm_source=facebook'));});
 await f.page.evaluate(()=>GAHAnalytics.applyConsent({analytics_storage:'granted'}));
 check('repeated consent produces no duplicate',()=>{});assert.equal((await f.events('page_view')).length,1);
 await f.page.evaluate(()=>history.pushState({},'', '/archive/EFTA00035053'));
 pv=await f.events('page_view');check('one pageview for a changed history route',()=>assert.equal(pv.length,2));
 check('history pageview carries previous internal referrer',()=>assert(pv[1][2].page_referrer.includes('/archive/EFTA00035613')));
 await f.page.evaluate(()=>history.replaceState({},'',location.href+'#section'));
 check('hash-only changes do not duplicate views',()=>{});assert.equal((await f.events('page_view')).length,2);
 await f.page.evaluate(()=>{history.replaceState({},'',location.pathname+'?gah_debug=1&gtm_debug=123&fc=alwaysshow&fctype=gdpr');history.replaceState({},'',location.pathname);});
 check('Tag Assistant and CMP URL cleanup do not duplicate views',()=>{});assert.equal((await f.events('page_view')).length,2);
 await f.page.getByRole('button',{name:'Privacy choices',exact:true}).click();await f.page.getByRole('checkbox',{name:'Analytics storage',exact:true}).uncheck();await f.page.getByRole('button',{name:'Save',exact:true}).click();
 await f.page.evaluate(()=>{GAHAnalytics.event('evidence_engagement',{});history.pushState({},'','/search');});
 assert.equal(await f.page.evaluate(()=>GAHAnalytics.searchHeaders()['X-GAH-Analytics-Consent']||''),'');
 check('withdrawal prevents subsequent events',()=>{});assert.equal((await f.events('page_view')).length,2);assert.equal((await f.events('evidence_engagement')).length,0);
 check('consent cookie has no visitor identifier',()=>{});let cookie=(await f.context.cookies()).find(x=>x.name==='gah_consent_shared_v1');assert(cookie?.secure&&cookie.domain.endsWith('grokarchivehub.com'));assert(!decodeURIComponent(cookie.value).includes('client_id'));
 await f.context.close();
 f=await fixture({url:'https://grokarchivehub.com/pdf-lite?id=EFTA00035613'});await f.page.getByRole('button',{name:'Allow analytics',exact:true}).click();await f.page.waitForFunction(()=>document.documentElement.dataset.gahAnalytics==='pageview-queued');
 check('PDF view separate from its single pageview',()=>{});assert.equal((await f.events('page_view')).length,1);assert.equal((await f.events('pdf_view')).length,1);assert.equal((await f.events('pdf_view'))[0][2].document_id,'EFTA00035613');
 await f.page.goto('https://wiki.grokarchivehub.com/receipts/EFTA00035613');await f.page.waitForFunction(()=>document.documentElement.dataset.gahAnalytics==='pageview-queued');
 check('explicit consent continues across apex and wiki',()=>{});assert.equal((await f.events('page_view')).length,1);assert.equal(await f.page.locator('[data-gah-consent-ui="banner"]').count(),0);
 check('mobile consent UI has no horizontal overflow',()=>{});assert.equal(await f.page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);
 await f.context.close();
 for(const opt of [{url:'https://preview.grokfiles-landing.pages.dev/'},{url:'https://v3-preview.grokarchivehub.com/'},{url:'https://intel.grokarchivehub.com/'},{url:'https://grokarchivehub.com/admin/'},{userAgent:'GAH-Monitor/1.0'},{userAgent:'HeadlessChrome'},{enabled:false}]){
  f=await fixture(opt);await f.page.getByRole('button',{name:'Allow analytics',exact:true}).click();check('exclusion '+JSON.stringify(opt),()=>assert.equal(f.tags(),0));await f.context.close();
 }
 f=await fixture({cmpPresent:true});check('live CMP pending state overrides an old first-party grant',()=>assert.equal(f.tags(),0));
 await f.page.evaluate(()=>{googlefc.ConsentModePurposeStatusEnum={CONSENT_MODE_PURPOSE_STATUS_GRANTED:1,CONSENT_MODE_PURPOSE_STATUS_DENIED:2};googlefc.getGoogleConsentModeValues=()=>({analyticsStoragePurposeConsentStatus:2});googlefc.callbackQueue[0].CONSENT_MODE_DATA_READY();});check('CMP rejection preserves zero Google loads',()=>assert.equal(f.tags(),0));await f.context.close();
 f=await fixture({cmpPresent:true});
 check('returning visitor stays denied while CMP applicability is unresolved',()=>assert.equal(f.tags(),0));
 await f.page.evaluate(()=>{googlefc.ConsentModePurposeStatusEnum={CONSENT_MODE_PURPOSE_STATUS_GRANTED:1,CONSENT_MODE_PURPOSE_STATUS_DENIED:2,CONSENT_MODE_PURPOSE_STATUS_NOT_APPLICABLE:3,CONSENT_MODE_PURPOSE_STATUS_NOT_CONFIGURED:4};googlefc.getGoogleConsentModeValues=()=>({});googlefc.callbackQueue[0].CONSENT_MODE_DATA_READY();});
 check('missing CMP status does not restore analytics',()=>assert.equal(f.tags(),0));
 await f.page.evaluate(()=>{googlefc.getGoogleConsentModeValues=()=>({analyticsStoragePurposeConsentStatus:3});googlefc.callbackQueue[0].CONSENT_MODE_DATA_READY();});
 await f.page.waitForFunction(()=>document.documentElement.dataset.gahAnalytics==='pageview-queued');
 check('explicit CMP not applicable restores stored grant once',()=>assert.equal(f.tags(),1));assert.equal((await f.events('page_view')).length,1);
 await f.context.close();
 f=await fixture({referrer:'https://m.facebook.com/some-shared-record?private=do-not-send'});await f.page.getByRole('button',{name:'Allow analytics',exact:true}).click();await f.page.waitForFunction(()=>document.documentElement.dataset.gahAnalytics==='pageview-queued');pv=await f.events('page_view');check('external referral retained without private query',()=>assert.equal(pv[0][2].page_referrer,'https://m.facebook.com/some-shared-record'));await f.context.close();
 f=await fixture({url:'https://grokarchivehub.com/?gah_debug=1'});await f.page.getByRole('button',{name:'Allow analytics',exact:true}).click();await f.page.waitForFunction(()=>document.documentElement.dataset.gahAnalytics==='pageview-queued');pv=await f.events('page_view');check('debug navigation is labeled operations traffic',()=>{assert.equal(pv[0][2].traffic_type,'gah_operations');assert.equal(pv[0][2].debug_mode,true);});await f.context.close();
 f=await fixture();await f.page.evaluate(()=>{googlefc.ConsentModePurposeStatusEnum={CONSENT_MODE_PURPOSE_STATUS_GRANTED:1,CONSENT_MODE_PURPOSE_STATUS_DENIED:2};googlefc.getGoogleConsentModeValues=()=>({analyticsStoragePurposeConsentStatus:0});googlefc.callbackQueue[0].CONSENT_MODE_DATA_READY();});check('unknown CMP signal never grants consent',()=>assert.equal(f.tags(),0));
 await f.page.evaluate(()=>{googlefc.getGoogleConsentModeValues=()=>({analyticsStoragePurposeConsentStatus:1});googlefc.callbackQueue[0].CONSENT_MODE_DATA_READY();});await f.page.waitForFunction(()=>document.documentElement.dataset.gahAnalytics==='pageview-queued');check('explicit Google CMP grant releases one view',()=>{});assert.equal((await f.events('page_view')).length,1);
 await f.context.close();

 for (const action of ['reject','navigate','grant']) {
  f=await fixture({advanced:true,holdIdle:true,url:'https://grokarchivehub.com/'});
  assert.equal(f.tags(),0);
  await f.page.evaluate(action=>{
   if(action==='navigate') history.pushState({},'','/account');
   else document.querySelector('[data-gah-consent-action="'+(action==='grant'?'accept':'reject')+'"]').click();
   window.flushTag();
  },action);
  if(action==='grant') await f.page.waitForFunction(()=>window.__tag_fixture_loaded);
  else assert.equal(await f.page.locator('[data-gah-google-tag]').count(),0);
  check('prechoice race '+action,()=>assert.equal(f.tags(),action==='grant'?1:0));
  await f.context.close();
 }

 f=await fixture({advanced:true,url:'https://grokarchivehub.com/archive/EFTA00013764'});await f.page.waitForFunction(()=>document.documentElement.dataset.gahAnalytics==='cookieless-pageview-queued');
 const cfg=(await f.commands()).filter(a=>a[0]==='set'&&a[1]?.send_page_view)[0][1];
 check('advanced prechoice uses one tag, coarse page and automatic initial view',()=>{assert.equal(f.tags(),1);assert.equal(cfg.send_page_view,true);assert.equal(cfg.page_location,'https://grokarchivehub.com/archive/');assert.equal(cfg.page_title,'Grok Archive Hub');});
 check('advanced has no manual duplicate',()=>{});assert.equal((await f.events('page_view')).length,0);
 await f.page.getByRole('button',{name:'Reject nonessential',exact:true}).click();
 check('advanced explicit rejection disables tag',()=>{});assert.equal(await f.page.evaluate(()=>window['ga-disable-G-XHE84C8D1V']),true);
 await f.page.reload();await f.page.waitForSelector('[data-gah-consent-ready]');check('stored rejection does not reload tag',()=>assert.equal(f.tags(),1));await f.context.close();
 f=await fixture({advanced:true,url:'https://grokarchivehub.com/'});await f.page.waitForFunction(()=>document.documentElement.dataset.gahAnalytics==='cookieless-pageview-queued');await f.page.getByRole('button',{name:'Allow analytics',exact:true}).click();await f.page.waitForFunction(()=>document.documentElement.dataset.gahAnalytics==='pageview-queued');
 check('same-page grant emits one observed view after denied ping',()=>{});assert.equal((await f.events('page_view')).length,1);
 await f.page.evaluate(()=>history.pushState({},'','/archive/EFTA00013764'));check('consented history navigation emits one additional manual pageview',()=>{});assert.equal((await f.events('page_view')).length,2);await f.context.close();
 f=await fixture({advanced:true,url:'https://grokarchivehub.com/archive/EFTA00013764?token=SECRET'});check('sensitive query route stays consent gated',()=>assert.equal(f.tags(),0));await f.context.close();
 for (const [locale,name] of [['es-AR','Permitir analítica'],['bn-BD','অ্যানালিটিক্সের অনুমতি দিন'],['ur-PK','تجزیات کی اجازت دیں'],['pt-BR','Permitir análise']]) {
 f=await fixture({locale,url:'https://wiki.grokarchivehub.com/pdf-lite?id=EFTA00013764'});
 check('international PDF starts consent gated '+locale,()=>assert.equal(f.tags(),0));
 await f.page.getByRole('button',{name,exact:true}).click();
 await f.page.waitForFunction(()=>document.documentElement.dataset.gahAnalytics==='pageview-queued');
 check('international PDF consent sends one pageview '+locale,()=>assert.equal(f.tags(),1));
 assert.equal((await f.events('page_view')).length,1);assert.equal((await f.events('pdf_view')).length,1);
 assert.equal(await f.page.evaluate(()=>GAHConsent.current().ad_storage),'denied');
 await f.context.close();
 }
 // Verify real browser interactions, without sending measurements to Google.
 f=await fixture({url:'https://grokarchivehub.com/investigations/hold-the-letter?token=PRIVATE'});
 await f.page.evaluate(()=>{
  document.body.insertAdjacentHTML('beforeend', '<section id="gah-letter-next"><a id="letter-link" target="_blank" href="/investigations/epstein-npa-defense-access-victim-notification?token=PRIVATE#secret">Next investigation</a></section><aside id="gah-next-read"><a id="next-link" target="_blank" href="/news/phang-appeals-consolidated-fbi-notes-stay-december-1-2026">Continue reading</a><a id="external-link" target="_blank" href="https://example.com/news/other">External</a><a id="self-link" target="_blank" href="/investigations/hold-the-letter">Self</a></aside><a id="ordinary-link" target="_blank" href="/news/phang-appeals-consolidated-fbi-notes-stay-december-1-2026">Ordinary link</a>');
 });
 await f.page.getByRole('button',{name:'Reject nonessential',exact:true}).click();
 await f.page.locator('#letter-link').click();
 check('rejected reading click emits nothing',()=>{});assert.equal((await f.events('continue_reading_click')).length,0);
 await f.page.getByRole('button',{name:'Privacy choices',exact:true}).click();
 await f.page.getByRole('checkbox',{name:'Analytics storage',exact:true}).check();
 await f.page.getByRole('button',{name:'Save',exact:true}).click();
 await f.page.waitForFunction(()=>document.documentElement.dataset.gahAnalytics==='pageview-queued');
 await f.page.locator('#letter-link').click();
 let reading=await f.events('continue_reading_click');
 check('trusted letter card queues exactly one sanitized event',()=>assert.equal(reading.length,1));
 assert.equal(reading[0][2].page_location,'https://grokarchivehub.com/investigations/hold-the-letter');
 assert.equal(reading[0][2].link_url,'https://grokarchivehub.com/investigations/epstein-npa-defense-access-victim-notification');
 assert.equal(reading[0][2].link_id,'gah-letter-next');
 await f.page.locator('#next-link').click({button:'middle'});
 reading=await f.events('continue_reading_click');
 check('middle click on generic card queues one event',()=>assert.equal(reading.length,2));
 assert.equal(reading[1][2].link_id,'gah-next-read');
 await f.page.locator('#next-link').focus();
 await f.page.keyboard.press('Enter');
 check('keyboard activation queues one event',()=>{});assert.equal((await f.events('continue_reading_click')).length,3);
 await f.page.locator('#ordinary-link').click();
 await f.page.locator('#external-link').click();
 await f.page.locator('#self-link').click();
 await f.page.locator('#next-link').dispatchEvent('click',{button:0});
 check('ordinary, offsite, self and synthetic clicks excluded',()=>{});assert.equal((await f.events('continue_reading_click')).length,3);
 await f.page.evaluate(()=>Object.defineProperty(navigator,'globalPrivacyControl',{value:true,configurable:true}));
 await f.page.locator('#next-link').click();
 check('global privacy control excludes reading event',()=>{});assert.equal((await f.events('continue_reading_click')).length,3);
 await f.page.evaluate(()=>Object.defineProperty(navigator,'globalPrivacyControl',{value:false,configurable:true}));
 await f.page.getByRole('button',{name:'Privacy choices',exact:true}).click();
 await f.page.getByRole('checkbox',{name:'Analytics storage',exact:true}).uncheck();
 await f.page.getByRole('button',{name:'Save',exact:true}).click();
 await f.page.locator('#next-link').click();
 check('withdrawn consent suppresses reading event',()=>{});assert.equal((await f.events('continue_reading_click')).length,3);
 await f.context.close();
 console.log('PASS '+checks+' isolated browser checks; zero live measurements');
} finally {await browser.close();}
