const list=async(db,q,...args)=>(await db.prepare(q).bind(...args).all()).results;
const freshKey=()=> 'gahbulk_'+Array.from(crypto.getRandomValues(new Uint8Array(32)),b=>b.toString(16).padStart(2,'0')).join('');
export async function register(request,cfg,{body,reply,sha,now}){
 if(!cfg.secret)return reply({error:'registration_unavailable'},503);
 if((await body(request)).accept_terms!==true)return reply({error:'accept_terms_required'},400);
 const ip=request.headers.get('CF-Connecting-IP');
 if(!ip)return reply({error:'registration_unavailable'},503);
 const day=now().slice(0,10),key=freshKey(),id=crypto.randomUUID();
 const hmac=await crypto.subtle.importKey('raw',new TextEncoder().encode(cfg.secret),{name:'HMAC',hash:'SHA-256'},false,['sign']);
 const bucket=Array.from(new Uint8Array(await crypto.subtle.sign('HMAC',hmac,new TextEncoder().encode(day+'|'+ip))),b=>b.toString(16).padStart(2,'0')).join('');
 await cfg.db.batch([cfg.db.prepare('INSERT INTO bulk_clients(id,key_hash,created_at) VALUES(?,?,?)').bind(id,await sha(key),now()),cfg.db.prepare('INSERT INTO bulk_registrations VALUES(?,?,?)').bind(id,bucket,day)]);
 return reply({client_id:id,api_key:key,balance:0,sandbox:!cfg.live},201);
}
export async function rotate(db,old,sha,reply){
 const key=freshKey(),result=await db.prepare('UPDATE bulk_clients SET key_hash=? WHERE key_hash=? AND enabled=1').bind(await sha(key),await sha(old)).run();
 return result.meta.changes===1?reply({api_key:key}):reply({error:'credential_changed'},409);
}
export async function history(db,id,before){
 return list(db,`SELECT o.id AS order_id,o.units,o.cents AS amount_minor,o.state,o.created_at,r.paid_at,EXISTS(SELECT 1 FROM bulk_payment_holds h WHERE h.reference IN(o.capture_id,o.provider_order)) AS payment_held FROM bulk_orders o LEFT JOIN bulk_receipts r ON r.order_id=o.id WHERE o.client_id=? AND o.created_at<? ORDER BY o.created_at DESC LIMIT 100`,id,before||'9999');
}
export async function dashboard(db){
 const periods={};
 for(const days of [1,7,30]){
  const since=new Date(Date.now()-days*86400000).toISOString();
  const one=(q,...a)=>db.prepare(q).bind(...a).first();
  const payments=await one(`SELECT count(*) successful,coalesce(sum(o.cents),0) gross_cents,CASE WHEN count(*)=count(r.net_cents) THEN coalesce(sum(r.net_cents),0) END capture_net_cents,coalesce(sum(o.units),0) credits_purchased FROM bulk_orders o LEFT JOIN bulk_receipts r ON r.order_id=o.id WHERE o.state='credited' AND coalesce(r.paid_at,o.created_at)>=?`,since);
  const usage=await one('SELECT count(*) retrieval_requests,coalesce(sum(case when page>0 then units else 0 end),0) billable_records,count(case when page=0 then 1 end) paid_pages,count(distinct client_id) retrieving_customers FROM bulk_usage WHERE created_at>=?',since);
  const customers=await one(`SELECT count(*) registrations,count(CASE WHEN EXISTS(SELECT 1 FROM bulk_orders o WHERE o.client_id=r.client_id AND o.state='credited') THEN 1 END) converted FROM bulk_registrations r JOIN bulk_clients c ON c.id=r.client_id WHERE c.created_at>=?`,since);
  const holds=await list(db,'SELECT event_type,count(distinct event_id) events FROM bulk_payment_holds WHERE created_at>=? GROUP BY event_type',since);
  const pending=await one("SELECT count(*) uncredited_orders FROM bulk_orders WHERE state='created' AND created_at>=?",since);
  const traffic=await one('SELECT coalesce(sum(authenticated_requests),0) authenticated_requests_utc_days FROM bulk_daily_traffic WHERE day>=?',new Date(Date.now()-(days-1)*86400000).toISOString().slice(0,10));
  const refunds=await one('SELECT count(*) completed_refunds,coalesce(sum(amount_cents),0) verified_refund_cents FROM bulk_refunds WHERE created_at>=?',since);
  const failed=await one("SELECT count(distinct o.id) verified_failed_orders FROM bulk_orders o JOIN bulk_payment_holds h ON h.reference IN(o.capture_id,o.provider_order) WHERE h.event_type='PAYMENT.CAPTURE.DENIED' AND h.created_at>=?",since);
  periods[days]={...payments,...usage,...traffic,...failed,...refunds,...customers,...pending,holds,conversion_rate:customers.registrations?customers.converted/customers.registrations:null};
 }
 return {currency:'USD',periods,crawler_observations:await list(db,'SELECT * FROM bulk_crawler_observations ORDER BY window_end DESC LIMIT 30'),alerts:await list(db,'SELECT * FROM bulk_alerts'),basis:'Rolling UTC periods. Capture net is after recorded PayPal fees, before refunds. Holds count verified events. Uncredited orders include abandoned checkouts.'};
}
export async function notifyFirstPayment(db,env){
 if(!env.RESEND_API_KEY)return;
 const notice=await db.prepare("SELECT a.order_id FROM bulk_alerts a LEFT JOIN bulk_notice_delivery d USING(kind) WHERE d.kind IS NULL AND a.kind='first_customer_payment'").first();
 if(!notice)return;
 const response=await fetch('https://api.resend.com/emails',{method:'POST',redirect:'error',signal:AbortSignal.timeout(5000),headers:{Authorization:'Bearer '+env.RESEND_API_KEY,'Content-Type':'application/json','Idempotency-Key':'gah-first-bulk-payment-'+notice.order_id},body:JSON.stringify({from:'Grok Archive Hub Access <access@grokarchivehub.com>',to:['grokcloudflare@gmail.com'],subject:'First GAH bulk research payment captured',text:'A self-service customer completed a verified PayPal payment. View the protected dashboard at https://grokarchivehub.com/api/bulk/v1/operator/dashboard for accounting details.'})});
 if(response.ok)await db.prepare("INSERT OR IGNORE INTO bulk_notice_delivery VALUES('first_customer_payment',?)").bind(new Date().toISOString()).run();
}
