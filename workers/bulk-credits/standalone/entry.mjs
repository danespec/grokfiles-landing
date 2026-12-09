import {bulkCredits} from '../../lib/bulk-credits.mjs';
async function digest(text){return new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(text)));}
async function authorized(request,env){
 const token=request.headers.get('Authorization')||'';
 if(!env.BULK_SANDBOX_ADMIN_TOKEN||!token.startsWith('Bearer '))return false;
 const a=await digest(token.slice(7)),b=await digest(env.BULK_SANDBOX_ADMIN_TOKEN.trim());
 let diff=0;for(let i=0;i<a.length;i++)diff|=a[i]^b[i];
 return diff===0;
}
export default {async fetch(request,env){
 const url=new URL(request.url);
 if(url.hostname!=='gah-bulk-sandbox.pages.dev')return new Response('Not found',{status:404});
 if(url.pathname==='/')return new Response('GAH Bulk Credits — sandbox only. No real payments. GET /api/bulk/v1/catalog.',{headers:{'Content-Type':'text/plain; charset=utf-8','X-Robots-Tag':'noindex,nofollow','Cache-Control':'no-store'}});
 if(url.pathname==='/robots.txt')return new Response('User-agent: *\nDisallow: /\n',{headers:{'Content-Type':'text/plain','X-Robots-Tag':'noindex,nofollow'}});
 // The module expects a synchronous authorization callback. Resolve it before invocation.
 const operator=url.pathname.startsWith('/api/bulk/v1/operator/');
 const permitted=operator?await authorized(request,env):false;
 return bulkCredits(request,env,()=>permitted);
}};
