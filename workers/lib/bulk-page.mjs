import {discovery} from './bulk-discovery.mjs';
// Preserve browser code verbatim. Serializing bundled functions leaked Worker-only helpers into the page.
const customer=String.raw`function customer(){
 const at='/api/bulk/v1/',get=id=>document.getElementById(id);
 let key='',busy=false;
 const show=value=>{get('result').textContent=typeof value==='string'?value:JSON.stringify(value,null,2);get('result').scrollIntoView({block:'nearest'});};
 async function api(path,data){
  const response=await fetch(at+path,{method:data===undefined?'GET':'POST',credentials:'omit',redirect:'error',headers:{'Content-Type':'application/json',...(key&&!path.startsWith('compatibility?')?{Authorization:'Bearer '+key}:{})},body:JSON.stringify(data)});
  const answer=await response.json();
  if(!response.ok)throw Error(answer.error||'Request failed');
  return answer;
 }
 const showKey=value=>{key=value;get('secret').value=value;get('save').hidden=false;get('account').hidden=false;};
 const channel=new BroadcastChannel('gah-bulk-return');
 channel.onmessage=async event=>{
  const pending=JSON.parse(sessionStorage.getItem('gahBulkCheckout')||'null');
  if(event.data!=='approved-return'||!key||!pending)return;
  try{show(await api('capture',{order_id:pending.id}));sessionStorage.removeItem('gahBulkCheckout');get('approve').hidden=true;}
  catch(err){show(err.message);}
 };
 document.addEventListener('click',async e=>{
  const action=e.target.dataset.action;if(!action||busy)return;
  busy=true;
  try{
   if(action==='check'||action==='crawl'){
    const path=get('crawlPath').value.trim();
    if(!path.startsWith('/')||/[?#]/.test(path))throw Error('Enter an apex path only, without a query or fragment.');
    const check=await api('compatibility?path='+encodeURIComponent(path));
    if(!check.supported_path)throw Error('Unsupported path. Do not purchase credits for this URL.');
    if(action==='check'){
     show({note:'Supported path format. Availability is checked at retrieval. No credit spent.',...check.request});
     return;
    }
    if(!key||!window.confirm('Spend one credit ($0.001) to retrieve '+path+'?'))return;
    const slot='gahBulkCrawl:'+path;
    const attempt={path,accept_credits:1,request_id:sessionStorage.getItem(slot)||check.request.body.request_id};
    sessionStorage.setItem(slot,attempt.request_id);
    const result=await api('crawl',attempt);
    sessionStorage.removeItem(slot);
    show(result);
   }else if(action==='copy'){await navigator.clipboard.writeText(key);show('Key copied. Save it in a password manager.');}
   else if(action==='register'){
    if(!get('terms').checked)throw Error('Accept the purchase terms to register.');
    showKey((await api('register',{accept_terms:true})).api_key);show('Account created. Save the key before leaving this page.');
   }else if(action==='login'){
    key=get('existing').value.trim();const b=await api('balance');get('existing').value='';get('account').hidden=false;show(b);
   }else if(action==='buy'){
    if(!get('terms').checked)throw Error('Accept the purchase terms before checkout.');
    const units=Number(get('units').value);
    let pending=JSON.parse(sessionStorage.getItem('gahBulkCheckout')||'null');
    if(!pending||pending.units!==units)pending={id:crypto.randomUUID(),units};
    sessionStorage.setItem('gahBulkCheckout',JSON.stringify(pending));
    const order=await api('orders',{units,currency:'USD',amount_minor:units/10,accept_price:true,request_id:pending.id});
    if(!order.approval_url)throw Error('Check your order history and capture status.');
    get('approve').href=order.approval_url;get('approve').hidden=false;show('Open PayPal to approve this purchase. Keep this account tab open.');
   }else if(action==='capture'){
    const pending=JSON.parse(sessionStorage.getItem('gahBulkCheckout')||'null');
    const order_id=get('order').value.trim()||pending?.id;
    if(!order_id)throw Error('Enter your order ID from history.');
    show(await api('capture',{order_id}));sessionStorage.removeItem('gahBulkCheckout');get('approve').hidden=true;
   }else if(action==='retrieve'){
    const page=Number(get('page').value);
    let attempt=JSON.parse(sessionStorage.getItem('gahBulkRetrieve')||'null');
    if(attempt?.page!==page)attempt={page,request_id:crypto.randomUUID()};
    sessionStorage.setItem('gahBulkRetrieve',JSON.stringify(attempt));show(await api('retrieve',attempt));sessionStorage.removeItem('gahBulkRetrieve');
   }else if(action==='rotate'){showKey((await api('rotate',{})).api_key);show('Save your replacement key.');}
   else if(action==='revoke'){if(window.confirm('Permanently revoke this account key and lose access to its balance?')){await api('revoke',{confirm:true});location.reload();}}
   else show(await api(action));
  }catch(err){show(err.message);}finally{busy=false;}
 });
}`;
const owner=String.raw`function owner(){
 const get=id=>document.getElementById(id);
 get('load').onclick=async()=>{try{
  const r=await fetch('metrics',{headers:{Authorization:'Bearer '+get('existing').value},credentials:'omit'});get('existing').value='';
  get('result').textContent=JSON.stringify(await r.json(),null,2);
 }catch{get('result').textContent='Dashboard unavailable.';}};
}`;
export function page(origin,kind){
 const nonce=crypto.randomUUID(),admin=kind==='dashboard',back=kind==='checkout-return'||kind==='checkout-cancel';
 const action=(id,title)=>'<button type="button" data-action="'+id+'">'+title+'</button>';
 const support='<a href="https://grokarchivehub.com/contact">Contact GAH support</a>';
 const terms=discovery(origin).terms;
 const content=back?'<h1>'+ (kind==='checkout-return'?'Return to your account':'Checkout canceled')+'</h1><p>In your original account tab select “Verify payment and issue credits” after approval. API clients call POST /capture with their local order ID.</p><a href="purchase">Open bulk research account</a>':admin?'<h1>Commerce dashboard</h1><label>Operator bearer <input type="password" autocomplete="off" id="existing"></label><button id="load">Load production metrics</button><pre id="result" aria-live="polite"></pre>':
 '<a href="/">Grok Archive Hub</a><h1>Bulk research credits</h1><p>Retrieve eligible HTML pages or export public finding-aid metadata. Read individual records in the <a href="/archive">free archive</a>.</p><h2>Can my crawler use this?</h2><p>Your client must support POST requests with a bearer key. A buyer approves each prepaid package through PayPal ($1 minimum). Retrying a blocked GET will not unlock it. Search and PDFs are excluded.</p><p>Check an apex path such as / or /investigations/hold-the-letter. This free check verifies format only. For wiki records use the <a href="https://wiki.grokarchivehub.com/api/bulk/v1/discovery">wiki instructions</a>.</p><label>Page path <input id="crawlPath" maxlength="240" value="/"></label>'+action('check','Check path for free')+'<pre id="result" role="status"></pre><p>'+terms+'</p><p>'+support+' · <a href="openapi.json">API specification</a> · <a href="discovery">Agent onboarding</a></p><label><input type="checkbox" id="terms"> I accept these purchase terms.</label><h2>Research account</h2>'+action('register','Create free account')+'<p>Returning customer</p><label>API key <input type="password" id="existing" autocomplete="off"></label>'+action('login','Open account')+'<div hidden id="save"><label>Save this key in a password manager. It cannot be recovered. <input readonly id="secret" type="password"></label>'+action('copy','Copy API key')+'</div><h2>Credit packages</h2><select aria-label="Credit package" id="units">'+[1000,10000,100000,1000000].map(n=>'<option value="'+n+'">'+n.toLocaleString('en-US')+' credits — $'+(n/1000).toLocaleString('en-US')+' USD</option>').join('')+'</select><section hidden id="account">'+action('buy','Start PayPal checkout')+' <a id="approve" target="_blank" rel="noopener noreferrer" hidden>Approve purchase on PayPal</a><p><label>Order ID (optional for this checkout) <input id="order"></label>'+action('capture','Verify payment and issue credits')+'</p>'+action('balance','Balance')+action('history','Orders and receipts')+'<h2>Retrieve the page above</h2>'+action('crawl','Retrieve HTML for 1 credit')+'<h2>Retrieve metadata</h2><label>Finding-aid page <input type="number" min="1" max="10000" id="page" value="1"></label>'+action('retrieve','Retrieve and debit returned records')+'<h2>Credentials</h2>'+action('rotate','Rotate key')+action('revoke','Revoke account access')+'</section>';
 return new Response('<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>'+ (admin?'Commerce dashboard':'Bulk research credits')+' | GAH</title><style nonce="'+nonce+'">*{box-sizing:border-box}body{max-width:50rem;margin:auto;padding:2rem 1.2rem;background:#f9f8f4;color:#172d33;font:1rem/1.55 system-ui}h1,h2{font-family:Georgia,serif;line-height:1.15}h1{font-size:2.5rem}a{color:#065c65}button,input,select{font:inherit;padding:.45rem;margin:.25rem}button{cursor:pointer;background:#143f47;color:white;border:0;border-radius:.25rem}pre{max-height:45vh;overflow:auto;white-space:pre-wrap;overflow-wrap:anywhere}input{max-width:100%}</style><main>'+content+'</main>'+(back?(kind==='checkout-return'?'<script nonce="'+nonce+'">new BroadcastChannel("gah-bulk-return").postMessage("approved-return")</script>':''):'<script nonce="'+nonce+'">('+(admin?owner:customer)+')()</script>')+'</html>',{headers:{'Content-Type':'text/html; charset=utf-8','Cache-Control':'no-store','Content-Security-Policy':"default-src 'none'; script-src 'nonce-"+nonce+"'; style-src 'nonce-"+nonce+"'; connect-src 'self'; form-action 'none'; frame-ancestors 'none'; base-uri 'none'",'Referrer-Policy':'no-referrer','X-Content-Type-Options':'nosniff','X-Robots-Tag':'noindex,nofollow'}});
}
