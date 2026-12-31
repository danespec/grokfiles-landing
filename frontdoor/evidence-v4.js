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
 if(/^\/atlas\/?$/.test(location.pathname)){
   for(const c of cards){
     const story=document.getElementById('story-'+c.story.toLowerCase());
     if(!story)continue;
     const line=add(story,'p','');
     line.className='comparison-link';
     add(line,'a','Compare evidence · '+c.question,'/contradiction-ledger#claim-'+c.id);
     story.querySelector('.entry-body')?.before(line);
   }
   return;
 }
 const box=add(main,'section','');
 box.className='edition-box evidence-desk';
 box.setAttribute('aria-label','Evidence comparisons');
 const heading=main.querySelector('h1');
 if(heading)heading.after(box);
 add(box,'h2','Compare the record');
 add(box,'p','Read the two accounts together. Dates give context and may refer to different steps. Confidence applies to the story. A discrepancy may have an explanation. Only independent review can establish a contradiction. Missing material alone does not show concealment.');
 const label=add(box,'label','Review status ');
 const filter=add(label,'select','');
 filter.append(new Option('All comparisons',''));
 for(const status of new Set(cards.map(c=>c.review)))filter.append(new Option(status,status));
 const typeLabel=add(box,'label',' Evidence class ');
 const type=add(typeLabel,'select','');
 type.append(new Option('All classes',''));
 for(const value of new Set(cards.map(c=>c.classification)))type.append(new Option(value,value));
 const count=add(box,'small','');
 count.setAttribute('role','status');
 const list=add(box,'div','');
 for(const c of cards){
   const row=add(list,'details','');
   row.id='claim-'+c.id;
   row.dataset.status=c.review;
   row.dataset.kind=c.classification;
   const summary=add(row,'summary',c.question);
   add(summary,'small',c.date+' · '+c.classification+' · '+c.review);
   const pair=add(row,'div','');
   for(const [i,[id,text]] of [c.support,c.comparison].entries()){
     const side=add(pair,'section','');
     add(side,'strong',i?'Compare with':'Source account');
     const p=add(side,'p','');
     const phrase=c.highlights[i];
     const pos=text.indexOf(phrase);
     if(pos<0)p.textContent=text;
     else {
       p.append(text.slice(0,pos));
       add(p,'mark',phrase);
       p.append(text.slice(pos+phrase.length));
     }
     if(id){
       add(side,'a',id+' in story '+c.story,c.url+':~:text='+id);
       add(side,'a','Find '+id,'/search?q='+id);
     }
   }
   add(row,'p',c.limit);
   add(row,'small',c.provenance+' · '+c.confidence+' story · '+c.kind);
   add(row,'a','Link to comparison','#'+row.id);
   if(!document.querySelector('script[data-sources]'))add(row,'a','Open in Reading Room','/reading-room#desk?comparison='+c.id);
 }
 filter.onchange=type.onchange=()=>{
   let visible=0;
   for(const row of list.children){
     row.hidden=!!((filter.value&&filter.value!==row.dataset.status)||(type.value&&type.value!==row.dataset.kind));
     if(!row.hidden)visible++;
   }
   count.textContent=visible?visible+' of '+cards.length+' comparisons':'No match. Choose All classes or All comparisons.';
 };
 filter.onchange();
 function focusClaim(){
   const row=document.getElementById(location.hash.slice(1));
   if(row?.parentNode!==list)return;
   filter.value=type.value='';
   filter.onchange();
   row.open=true;
   row.scrollIntoView();
 }
 window.addEventListener('hashchange',focusClaim);
 focusClaim();
})();
