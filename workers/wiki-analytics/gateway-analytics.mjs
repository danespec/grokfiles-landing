import { researchPaths } from './research-paths.mjs';
import fs from 'node:fs';
import { normalizeAnalyticsHtml } from './analytics-html.mjs';
const files={'analytics.js':'application/javascript; charset=utf-8','consent.js':'application/javascript; charset=utf-8','consent.css':'text/css; charset=utf-8'};
const prefix='/__gah-analytics/';
// Match the apex's single-owner analytics strategy; preserve inline reader code and PDF.js.
export const WIKI_ANALYTICS_CSP="script-src 'unsafe-inline' https://wiki.grokarchivehub.com/__gah-analytics/ https://wiki.grokarchivehub.com/pdfjs/build/ https://wiki.grokarchivehub.com/cdn-cgi/challenge-platform/ https://wiki.grokarchivehub.com/cdn-cgi/scripts/ https://www.googletagmanager.com https://static.cloudflareinsights.com; worker-src 'self' blob:";
const config={schema:'gah.consent.v2',unifiedConsent:true,googleTagEnabled:true,ga4MeasurementId:'G-XHE84C8D1V',adsenseApproved:false,deferToGoogleCmpWhenPresent:true,googleCmpConfiguredByPublisher:false,googleCmpAnalyticsEnabled:false,tcfVersionSupport:'2.3',adsDataRedaction:true};
const scripts='<script data-cfasync="false">window.GAH_CONSENT_BOOT='+JSON.stringify(config)+';window.dataLayer=window.dataLayer||[];window.gtag=window.gtag||function(){window.dataLayer.push(arguments);};window.gtag("consent","default",{analytics_storage:"denied",ad_storage:"denied",ad_user_data:"denied",ad_personalization:"denied"});window.gtag("set","ads_data_redaction",true);</script><link rel="stylesheet" href="'+prefix+'consent.css?v=GAH-ANALYTICS-GLOBAL-001"><script data-cfasync="false" src="'+prefix+'analytics.js?v=GAH-ANALYTICS-UNIFIED-006"></script><script data-cfasync="false" defer src="'+prefix+'consent.js?v=GAH-ANALYTICS-GLOBAL-001"></script>';
export function attachWikiAnalytics(req,res){
 if(!['GET','HEAD'].includes(req.method)||String(req.headers.host||'').split(':')[0].toLowerCase()!=='wiki.grokarchivehub.com'||req.headers['x-gah-internal-wiki-proxy'])return false;
 const path=new URL(req.url,'https://wiki.grokarchivehub.com').pathname;
 if(path.startsWith(prefix)){
  const name=path.slice(prefix.length);if(!Object.hasOwn(files,name))return false;
  res.writeHead(200,{'Content-Type':files[name],'Cache-Control':'public,max-age=300','X-Content-Type-Options':'nosniff'});
  res.end(req.method==='HEAD'?'':fs.readFileSync(new URL('./'+name,import.meta.url)));return true;
 }
 if(!/^\/(?:$|catalog(?:$|\/media$|\/(?:media-)?finding-aids(?:\/|$))|archive(?:\/|$)|receipts(?:\/|$)|research-index$|research(?:\/|$)|topics(?:\/|$)|pdf-lite(?:\.html)?$)/.test(path))return false;
 res.gahPublicAnalytics=body=>{res.setHeader('X-GAH-Analytics-Instrumentation','GAH-ANALYTICS-PARITY-001');if(!res.getHeader('Content-Security-Policy'))res.setHeader('Content-Security-Policy',WIKI_ANALYTICS_CSP);return normalizeAnalyticsHtml(researchPaths(String(body),'https://wiki.grokarchivehub.com'+path),scripts);};
 return false;
}
