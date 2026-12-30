(() => {
 const cards=JSON.parse(document.currentScript.dataset.claims);
 const main=document.querySelector('main');
 if(!main||!cards.length)return;
 function add(parent,tag,text,href){
   const el=document.createElement(tag);
   el.textContent=text;
   if(href)el.href=href;
   parent.append(el);
   return el;
 }
 const box=add(main,'section','');
 box.className='edition-box evidence-desk';
 box.setAttribute('aria-label','Evidence comparisons');
 const heading=main.querySelector('h1');
 if(heading)heading.after(box);
 add(box,'h2','Compare the record');
 add(box,'p','Read the two accounts together. Dates give context and may refer to different steps. Confidence applies to the story. A discrepancy requires independent review.');
 const label=add(box,'label','Review status ');
 const filter=add(label,'select','');
 filter.append(new Option('All comparisons',''));
 for(const status of new Set(cards.map(c=>c.review)))filter.append(new Option(status,status));
 const list=add(box,'div','');
 for(const c of cards){
   const row=add(list,'details','');
   row.id='claim-'+c.id;
   row.dataset.status=c.review;
   const summary=add(row,'summary',c.question);
   add(summary,'small',c.date+' · '+c.review);
   const pair=add(row,'div','');
   for(const [i,[id,text]] of [c.support,c.comparison].entries()){
     const side=add(pair,'section','');
     add(side,'strong',i?'Compare with':'Source account');
     add(side,'p',text);
     if(id)add(side,'a',id+' in story '+c.story,c.url);
   }
   add(row,'p',c.limit);
   add(row,'small',c.provenance+' · '+c.confidence+' story · '+c.kind);
   add(row,'a','Link to comparison','#'+row.id);
   if(!document.querySelector('script[data-sources]'))add(row,'a','Open in Reading Room','/reading-room#desk?comparison='+c.id);
 }
 filter.onchange=()=>{for(const row of list.children)row.hidden=!!filter.value&&filter.value!==row.dataset.status};
 function focusClaim(){
   const row=document.getElementById(location.hash.slice(1));
   if(row?.parentNode!==list)return;
   filter.value='';
   filter.onchange();
   row.open=true;
   row.scrollIntoView();
 }
 window.addEventListener('hashchange',focusClaim);
 focusClaim();
})();
