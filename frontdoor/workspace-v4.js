(() => {
 const ids=JSON.parse(document.currentScript.dataset.sources);
 const box=document.querySelector('.evidence-desk');
 if(!box)return;
 const cards=JSON.parse(document.querySelector('script[data-claims]').dataset.claims);
 const add=(parent,tag,text,href)=>{
   const el=document.createElement(tag);
   el.textContent=text;
   if(href)el.href=href;
   parent.append(el);
   return el;
 };
 const desk=add(box,'section','');
 desk.className='edition-box evidence-desk research-room';
 box.before(desk);
 add(desk,'h2','Investigation workspace');
 add(desk,'p','Pick two public source notes or trace a question through the Atlas. Full documents open under their original access rules.');
 const panes=add(desk,'div','');
 panes.className='desk-panes';
 function choice(parent,title,options) {
   const label=add(parent,'label',title+' ');
   const select=add(label,'select','');
   for(const [key,text] of options)select.append(new Option(text,key));
   return select;
 }
 const selects=['Left record','Right record'].map(label=>{
   const pane=add(panes,'section','');
   const select=choice(pane,label,[['','Choose a dossier'],...ids.map(id=>[id,id])]);
   const output=add(pane,'div','');
   output.setAttribute('aria-live','polite');
   let request;
   select.onchange=async()=>{
     request?.abort();
     output.replaceChildren();
     const id=select.value;
     if(!ids.includes(id))return;
     const url='/archive/'+id;
     const a=add(output,'a','Open '+id+' (new tab)',url);
     a.target='_blank';
     a.rel='noopener';
     const status=add(output,'p','Loading source note…');
     const signal=(request=new AbortController()).signal;
     try{
       const r=await fetch(url,{signal,redirect:'error',cache:'no-store'});
       if(!r.ok||!r.headers.get('content-type')?.includes('text/html'))throw Error();
       const tmp=document.createElement('template');
       tmp.innerHTML=await r.text();
       const doc=tmp.content.querySelector('main.identifier-dossier');
       if(!doc||signal.aborted)throw Error();
       status.textContent=doc.querySelector('h1').textContent;
       for(const sel of ['#document-context .lede','#evidence-boundaries p']){
         const line=doc.querySelector(sel);
         if(line)add(output,'p',line.textContent);
       }
       add(output,'a','Follow citations',url+'#where-cited');
     }catch{if(!signal.aborted)status.textContent='Preview unavailable. Check access on the original page.'}
   };
   return select;
 });
 add(desk,'h3','Trace evidence over time');
 const tools=add(desk,'div','');
 const keys=['since','until','confidence','source','comparison'];
 const inputs=['From','Through'].map(label=>{
   const input=add(add(tools,'label',label+' '),'input','');
   input.type='date';
   return input;
 });
 const options=arr=>[['','All'],...Array.from(new Set(arr)).sort().map(v=>[v,v])];
 const tier=choice(tools,'Story confidence',options(cards.map(c=>c.confidence)));
 const source=choice(tools,'Cited record',options(cards.flatMap(c=>[c.support[0],c.comparison[0]]).filter(Boolean)));
 const claim=choice(tools,'Question',[['','All'],...cards.map(c=>[c.id,c.question])]);
 inputs.push(tier,source,claim);
 const tracks=add(desk,'ol','');
 tracks.setAttribute('aria-live','polite');
 let active=[];
 function draw(){
   const [lo,hi]=inputs.map(el=>el.value);
   active=cards.filter(c=>(!lo||c.date.padEnd(10,'~')>=lo)&&(!hi||c.date<=hi)&&
     (!tier.value||tier.value===c.confidence)&&(!source.value||[c.support[0],c.comparison[0]].includes(source.value))&&
     (!claim.value||claim.value===c.id)).sort((a,b)=>a.date.localeCompare(b.date));
   tracks.replaceChildren();
   if(!active.length)add(tracks,'li','No comparisons in this range. Clear filters to broaden the view.');
   for(const c of active){
     const li=add(tracks,'li','');
     add(li,'small',c.date+' · '+c.confidence+' · '+c.review);
     add(li,'a',c.question,'#claim-'+c.id);
     const params=new URLSearchParams({view:'time',story:c.story,tier:'all'});
     if(lo)params.set('from',lo.slice(0,4));
     if(hi)params.set('to',hi.slice(0,4));
     add(li,'a','Atlas track '+c.story,'/atlas/#atlas?'+params);
   }
 }
 const fields=[...selects,...inputs], names=['left','right',...keys];
 function state(){
   const params=new URLSearchParams();
   fields.forEach((el,i)=>{if(el.value)params.set(names[i],el.value)});
   return params.toString();
 }
 const notice=add(desk,'p','');
 notice.setAttribute('role','status');
 function restore(value){
   const params=new URLSearchParams(value);
   fields.forEach((el,i)=>{
     const v=params.get(names[i])||'';
     el.value=el.type==='date'||Array.from(el.options).some(o=>o.value===v)?v:'';
     if(i<2)el.onchange();
   });
   draw();
 }
 function action(title,fn){
   const b=add(desk,'button',title);
   b.type='button';
   b.onclick=()=>{try{fn()}catch{notice.textContent='Unavailable in this browser. Try sharing the link.'}};
 }
 const key='gah-desk-v4';
 for(const el of inputs)el.onchange=draw;
 action('Clear filters',()=>{for(const el of inputs)el.value='';draw()});
 action('Bookmark on device',()=>{localStorage.setItem(key,state());notice.textContent='Saved this view on this device.'});
 action('Continue reading',()=>{const saved=localStorage.getItem(key);if(saved!==null)restore(saved);notice.textContent=saved===null?'No saved view.':'Restored eligible records.'});
 action('Forget bookmark',()=>{localStorage.removeItem(key);notice.textContent='Local bookmark removed.'});
 action('Share view',()=>{
   history.replaceState(null,'','#desk?'+state());
   notice.textContent='Copy the address bar link. It includes selected record IDs and filters.';
 });
 action('Export citations',()=>{
   const citations={records:selects.filter(s=>s.value).map(s=>location.origin+'/archive/'+s.value),comparisons:active};
   const a=document.createElement('a');
   a.href=URL.createObjectURL(new Blob([JSON.stringify(citations,null,2)],{type:'application/json'}));
   a.download='gah-citations.json';
   a.click();
   setTimeout(()=>URL.revokeObjectURL(a.href),10000);
 });
 if(location.hash.startsWith('#desk?'))restore(location.hash.slice(6));
 else draw();
})();
