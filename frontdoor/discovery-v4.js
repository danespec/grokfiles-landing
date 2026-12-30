(() => {
 const options=['Hold the letter','Custody timeline','Financial records','Shared records','Open questions','Missing records','Contradiction ledger','Flight logs','Discovery letter','Victim notification','Bank records','NPA decision'];
 const choices=document.createElement('datalist');
 choices.id='edition-suggestions';
 for(const title of options) choices.append(new Option(title,title));
 document.body.append(choices);
 for(const input of document.querySelectorAll('#home-query,.search-form input[type=search]')){
   input.setAttribute('list',choices.id);
   input.form.addEventListener('submit',()=>{
     input.value=input.value.trim().replace(/^efta[- ]*(\d{8})$/i,'EFTA$1');
   },true);
 }
 const results=document.querySelector('[data-search-results]');
 if(!results)return;
 const panel=document.createElement('section');
 panel.className='edition-box edition-matches';
 panel.hidden=true;
 panel.setAttribute('aria-label','Related publications');
 results.after(panel);
 const make=(name,text)=>{const el=document.createElement(name);el.textContent=text;return el};
 function select(title,values){
   const label=make('label',title+' ');
   const el=make('select','');
   el.append(new Option('All',''));
   for(const value of new Set(values.filter(Boolean)))el.append(new Option(value,value));
   label.append(el);
   panel.append(label);
   return el;
 }
 document.addEventListener('gah-discovery',event=>{
   panel.replaceChildren();
   const docs=event.detail;
   panel.hidden=!docs;
   if(!docs)return;
   if(!docs.length){
     panel.append(make('p','Try a shorter phrase, a year or an exact EFTA number.'));
     for(const option of options.slice(0,4)) {
       const link=make('a',option);
       link.href='/search?q='+encodeURIComponent(option);
       panel.append(link);
     }
     return;
   }
   panel.append(make('h2','Related reporting and stories'));
   const type=select('Source',docs.map(d=>d.type));
   const tier=select('Story tier',docs.map(d=>d.tier));
   const year=select('Year',docs.flatMap(d=>String(d.date||'').match(/\b\d{4}\b/g)||[]).sort());
   const list=make('div','');
   list.setAttribute('aria-live','polite');
   panel.append(list);
   function render(){
     list.replaceChildren();
     for(const item of docs) {
       if((type.value&&item.type!==type.value)||(tier.value&&item.tier!==tier.value)||
          (year.value&&!String(item.date).includes(year.value)))continue;
       const url=new URL(item.url,location.origin);
       if(url.origin!==location.origin)continue;
       const link=make('a',item.title);
       link.href=url.href;
       list.append(link,make('small',[item.reason,item.type,item.tier,item.date].filter(Boolean).join(' · ')));
     }
     if(!list.childElementCount)list.textContent='No match in this selection. Clear a filter to see more.';
   }
   for(const el of [type,tier,year])el.onchange=render;
   render();
 });
})();
