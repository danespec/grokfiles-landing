const root='/api/bulk/v1';
export function discovery(origin){
 return {name:'GAH bulk research',checkout:origin+root+'/purchase',openapi:origin+root+'/openapi.json',catalog:origin+root+'/catalog',support:'https://grokarchivehub.com/contact',currency:'USD',crawl:{endpoint:origin+root+'/crawl',method:'POST',authorization:'Bearer <api_key>',example:{path:'/',request_id:'replace with a fresh UUID',accept_credits:1},eligible:'Homepage and public single-slug /news/, /guides/, /investigations/ and /evidence-briefs/ pages. Retry with the same UUID and path. Changed content returns 409.'},usd_per_record:'0.001',packages:[1000,10000,100000,1000000].map(units=>({units,amount_minor:units/10})),onboarding:['POST /register with {"accept_terms":true}. Save api_key securely.','Send Authorization: Bearer <api_key> on account requests. POST /orders with units, amount_minor, currency USD, accept_price true and a unique UUID request_id.','Present approval_url to the buyer. After PayPal approval POST /capture with the local order_id. Retry using the same ID.','POST /retrieve with a page number and UUID request_id. Reuse both on network retries.'],terms:'Prepaid USD credits. Each returned public metadata record costs one credit. POST /crawl costs one credit ($0.001) per eligible public HTML page. No training or redistribution rights are granted. No subscription or automatic reload. GAH adds no processing surcharge. PayPal or your issuer may charge for currency conversion. Contact support with your order ID for refund review. Public reading is free.',payment:'PayPal Checkout with individual buyer approval'};
}
export function spec(origin){
 const string={type:'string'},uuid={...string,format:'uuid'},integer={type:'integer'},yes={const:true};
 const routes=[
 ['crawl','post','Read eligible public HTML for one prepaid credit',{path:string,request_id:uuid,accept_credits:{const:1}}],
 ['catalog','get','List packages'],['register','post','Create a zero-balance account and return a key once',{accept_terms:yes}],
 ['orders','post','Start buyer-authorized PayPal checkout',{units:{enum:[1000,10000,100000,1000000]},amount_minor:integer,currency:{const:'USD'},accept_price:yes,request_id:uuid}],
 ['capture','post','Verify and credit approved order',{order_id:uuid}],['retrieve','post','Retrieve one metadata page',{page:{type:'integer',minimum:1,maximum:10000},request_id:uuid}],
 ['balance','get','Check remaining credits'],['history','get','List recent orders and receipts'],['rotate','post','Replace bearer credential'],['revoke','post','Permanently disable account access',{confirm:yes}]];
 const paths={};
 for(const [name,method,summary,fields] of routes){
  paths['/'+name]={[method]:{operationId:name,summary,security:['catalog','register'].includes(name)?[]:[{customerKey:[]}],...(fields?{requestBody:{required:true,content:{'application/json':{schema:{type:'object',properties:fields,required:Object.keys(fields)}}}}}:{}),responses:{[name==='register'?'201':'200']:{description:summary},default:{description:'JSON error, including 401 for invalid credentials, 402 for insufficient credits and 429 for rate limits.'}}}};
 }
 return {openapi:'3.1.0',info:{title:'GAH prepaid public metadata API',version:'1.0.0',description:discovery(origin).terms},servers:[{url:origin+root}],components:{securitySchemes:{customerKey:{type:'http',scheme:'bearer'}}},paths};
}
