(() => {
 'use strict';
 const main=document.querySelector('main');
 if (!main || document.querySelector('.edition-bar')) return;
 const root=document.documentElement;
 const stored=()=>{try{return localStorage.getItem('gah-reading-theme')}catch{return null}};
 const paper=document.body.classList.contains('home-064')||matchMedia('(prefers-color-scheme: light)').matches;
 root.dataset.edition=['paper','night'].includes(stored())?stored():paper?'paper':'night';
 const nav=document.createElement('nav');
 nav.setAttribute('aria-label','Research tools');
 nav.className='edition-bar';
 const directory=document.createElement('details');
 const label=document.createElement('summary');
 label.textContent='Explore';
 const menu=document.createElement('div');
 directory.append(label,menu);
 nav.append(directory);
 function link(parent,path,title,cls='') {
   const a=document.createElement('a');
   a.href=path;
   a.textContent=title;
   a.className=cls;
   if (path===location.pathname) a.setAttribute('aria-current','page');
   parent.append(a);
 }
 const sections={
   '/':'Home','/start':'Getting started','/search':'Search','/archive':'Evidence archive',
   '/atlas/':'Story Atlas','/atlas/#shared-records':'Shared records','/investigations':'Investigations',
   '/news':'News','/dispatches':'Dispatches','/evidence-briefs':'Evidence briefs',
   '/document-autopsies':'Document autopsies','/contradiction-ledger':'Contradiction ledger',
   '/open-questions':'Open questions','/reading-room':'Reading room','/methodology':'Methodology',
   '/corrections':'Corrections','/newsletter':'Newsletter','/membership':'Support GAH'
 };
 for (const [path,title] of Object.entries(sections)) link(menu,path,title);
 directory.addEventListener('keydown',e=>{
   if(e.key==='Escape'){directory.open=false;label.focus()}
 });
 document.addEventListener('click',e=>{if(!directory.contains(e.target))directory.open=false});
 link(nav,'/search','Search');
 link(nav,'/atlas/','Atlas','desk-small');
 link(nav,'/archive','Documents','desk-wide');
 link(nav,'/open-questions','Open questions','desk-wide');
 const theme=document.createElement('button');
 theme.type='button';
 function update(){
   theme.textContent=root.dataset.edition==='paper'?'Night':'Paper';
   theme.setAttribute('aria-label','Switch to '+theme.textContent.toLowerCase()+' theme');
 }
 theme.onclick=()=>{
   root.dataset.edition=root.dataset.edition==='paper'?'night':'paper';
   try{localStorage.setItem('gah-reading-theme',root.dataset.edition)}catch{}
   update();
 };
 update();
 nav.append(theme);
 const mast=document.querySelector('header.site-header');
 if (mast) mast.after(nav); else main.before(nav);
 const foot=document.createElement('nav');
 foot.className='edition-box edition-foot';
 foot.setAttribute('aria-label','Publication standards');
 for(const [path,title] of Object.entries({'/about':'About GAH','/methodology':'How we verify','/corrections':'Corrections','/privacy':'Privacy','/contact':'Contact','/newsletter':'Newsletter','/membership':'Support','/research/evidence/birthday-book':'Birthday book evidence'})) link(foot,path,title);
 main.after(foot);
})();
