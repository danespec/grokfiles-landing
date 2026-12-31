(() => {
 'use strict';
 const root=document.documentElement;
 const body=document.body;
 const main=document.querySelector('main');
 const pdf=body.matches('.gah-pdf-lite-shell')||/^\/pdf-lite(?:\.html)?$/.test(location.pathname);
 if((!main&&!pdf)||document.querySelector('.edition-bar'))return;
 const make=(tag,cls,text)=>{
   const el=document.createElement(tag);
   if(cls)el.className=cls;
   if(text)el.textContent=text;
   return el;
 };
 const link=(parent,url,title,cls)=>{
   const a=make('a',cls,title);
   a.href=url;
   if(a.pathname===location.pathname && !a.hash && a.origin===location.origin)a.setAttribute('aria-current','page');
   parent.append(a);
   return a;
 };
 let stored;
 try{stored=localStorage.getItem('gah-reading-theme')}catch{}
 root.dataset.edition=['paper','night'].includes(stored)?stored:matchMedia('(prefers-color-scheme: dark)').matches?'night':'paper';
 const theme=make('button','folio-theme');
 theme.type='button';
 function update(){
   const paper=root.dataset.edition==='paper';
   theme.textContent=paper?'Night':'Paper';
   theme.title='Switch to '+theme.textContent.toLowerCase()+' theme';
   theme.setAttribute('aria-label',theme.title);
 }
 theme.onclick=()=>{
   root.dataset.edition=root.dataset.edition==='paper'?'night':'paper';
   try{localStorage.setItem('gah-reading-theme',root.dataset.edition)}catch{}
   update();
 };
 update();
 if(pdf){
   if(!root.lang)root.lang='en';
   const bar=document.getElementById('bar');
   if(bar&&document.getElementById('stage')){
     body.classList.add('folio-viewer');
     bar.append(theme);
     bar.setAttribute('role','group');
     bar.setAttribute('aria-label','Document controls');
     document.querySelector('#msg')?.setAttribute('role','status');
     document.querySelector('#canvas')?.setAttribute('aria-label','Rendered document page');
   }
   return;
 }
 const mast=document.querySelector('body > header.site-header');
 if(!main.id)main.id='folio-content';
 if(!document.querySelector('body > .skip')){
   const skip=make('a','folio-skip','Skip to content');
   skip.href='#'+main.id;
   body.prepend(skip);
 }
 if(!main.hasAttribute('tabindex'))main.tabIndex=-1;
 const nav=make('nav','edition-bar folio');
 nav.setAttribute('aria-label','Research tools');
 const logo=link(nav,'/','Grok Archive Hub','folio-brand');
 const primary=make('div','folio-sections');
 for(const [url,name] of [['/investigations','Investigations'],['/archive','Archive'],['/atlas/','Story Atlas'],['/news','News']])link(primary,url,name);
 nav.append(primary);
 link(nav,'/search','Search','folio-search');
 nav.append(theme);
 const directory=make('details','folio-menu');
 const label=make('summary',null,'Menu');
 const panel=make('div','folio-directory');
 directory.append(label,panel);
 nav.append(directory);
 const menuPaths=new Set();
 function group(title,pairs){
   const col=make('div','folio-group');
   col.append(make('strong',null,title));
   for(const [url,name] of pairs)menuPaths.add(link(col,url,name).href);
   panel.append(col);
   return col;
 }
 const research=group('Research',[['/start','Getting started'],['/search','Search the archive'],['/archive','Evidence archive'],['/archive/ids','Document index'],['/atlas/','Story Atlas'],['/atlas/#shared-records','Shared records'],['/reading-room','Reading Room']]);
 const ask=document.querySelector('#ask-gah-panel');
 if(ask&&document.querySelector('[data-overlay-open="ask-gah-panel"]')){
   const button=mast?.querySelector('[data-overlay-open="ask-gah-panel"]')||make('button',null,'Ask GAH');
   button.className='folio-ask';
   button.type='button';
   button.dataset.overlayOpen=ask.id;
   research.append(button);
   // Existing shell versions bind at startup. Fall back to their trigger.
   button.addEventListener('click',()=>queueMicrotask(()=>{
     if(ask.hidden)document.querySelector('#command-palette [data-overlay-open="ask-gah-panel"]')?.click();
     if(ask.hidden)return;
     close();
     nav.inert=true;
     const restore=new MutationObserver(()=>{
       if(!ask.hidden)return;
       restore.disconnect();
       nav.inert=false;
       label.focus();
     });
     restore.observe(ask,{attributes:true,attributeFilter:['hidden']});
   }));
 }
 group('Reporting',[['/investigations','Investigations'],['/news','News'],['/latest','Latest'],['/dispatches','Dispatches'],['/evidence-briefs','Evidence briefs'],['/document-autopsies','Document autopsies'],['/topics','Topics']]);
 group('Explore',[['/guides','Research guides'],['/visual-evidence','Visual evidence'],['/contradiction-ledger','Contradiction ledger'],['/open-questions','Open questions'],['/research/evidence/birthday-book','Birthday book evidence'],['/community','Community']]);
 group('Publication',[['/about','About GAH'],['/methodology','Methodology'],['/corrections','Corrections'],['/newsletter','Newsletter'],['/membership','Membership'],['/support','Support GAH'],['/contact','Contact']]);
 const old=[mast,...document.querySelectorAll('body > .mast,body > .atlas-header')].filter(Boolean);
 if(location.pathname==='/archive/ids')old.push(...document.querySelectorAll('body>header:not(.site-header)'));
 const extra=[];
 for(const block of old)for(const a of block.querySelectorAll('a[href]')){
   if(menuPaths.has(a.href)||a.href===logo.href||!a.textContent.trim()||!/^https?:$/.test(a.protocol))continue;
   menuPaths.add(a.href);
   extra.push([a.href,a.textContent.trim()]);
 }
 if(extra.length)group('More links',extra);
 function close(){directory.open=false}
 directory.addEventListener('keydown',e=>{if(e.key==='Escape'){close();label.focus()}});
 directory.addEventListener('focusout',e=>{if(e.relatedTarget&&!directory.contains(e.relatedTarget)&&!ask?.contains(e.relatedTarget))close()});
 document.addEventListener('click',e=>{if(!directory.contains(e.target)||e.target.closest('.folio-directory a'))close()});
 if(mast)mast.before(nav);else main.before(nav);
 for(const el of old)el.classList.add('folio-replaced');
 body.classList.add('folio-reader');
 const segment=location.pathname.split('/')[1]||'home';
 body.dataset.section=segment;
 if(main.matches('.identifier-dossier')||/^\/archive\/EFTA\d{8}/.test(location.pathname)){
   main.classList.add('folio-document');
   const h=main.querySelector('h1');
   if(h)h.before(make('div','folio-kicker','Evidence archive   /   Source dossier'));
 }
 const news=body.querySelector('.reader-news');
 const lead=main.querySelector('.desk-feature');
 if(lead&&news)lead.after(news);
 if(lead){
   const linkToFiles=lead.querySelector('.hero-actions a:last-child');
   const figure=lead.querySelector('figure');
   if(linkToFiles&&figure&&linkToFiles.hostname==='files.grokarchivehub.com'){
     const caption=figure.querySelector('figcaption');
     if(caption)caption.append(linkToFiles);
   }
 }
 // Group long machine-generated link directories without removing their anchors.
 for(const section of main.querySelectorAll(':scope > .reader-identifier-links')){
   const heading=section.querySelector('h2,h3');
   if(!heading||section.querySelectorAll('a').length<5||heading.querySelector('a'))continue;
   const more=make('details','folio-links');
   more.append(make('summary',null,heading.textContent.trim()));
   section.before(more);
   more.append(section);
   heading.classList.add('folio-replaced');
   function reveal(){
     const target=document.getElementById(location.hash.slice(1));
     if(target&&section.contains(target))more.open=true;
   }
   window.addEventListener('hashchange',reveal);
   reveal();
 }
 if(segment==='search'){
   const form=main.querySelector('.search-form');
   if(form&&document.querySelector('#ask-gah-panel')){
     const actions=make('div','folio-queries');
     actions.append(make('span',null,'Try a search'));
     for(const title of ['Flight logs','Bank records','EFTA00013764'])link(actions,'/search?q='+encodeURIComponent(title),title);
     form.after(actions);
   }
 }
 const footer=make('nav','edition-box edition-foot folio-end');
 footer.setAttribute('aria-label','Publication standards');
 link(footer,'/','Grok Archive Hub','folio-brand');
 for(const [url,title] of [['/about','About'],['/methodology','Methodology'],['/corrections','Corrections'],['/privacy','Privacy'],['/contact','Contact'],['/newsletter','Newsletter'],['/membership','Membership'],['/research/evidence/birthday-book','Birthday book evidence']])link(footer,url,title);
 const bottom=body.querySelector('main > footer,body > footer');
 if(bottom)bottom.before(footer);else main.after(footer);
})();
