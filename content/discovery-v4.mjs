// Additive navigation only. Never synthesize documents or infer links from names.
import publications from './research-corpus-010.mjs';
const base='https://grokarchivehub.com';
const scrub=value=>value.toLowerCase().replace(/[^a-z0-9]+/g,' ').trim();
const labels=[
 ['Open questions and missing records','open-questions'],
 ['Contradiction ledger and conflicting evidence','contradiction-ledger'],
 ['Reading room','reading-room'],
 ...['epstein-npa-decision-timeline','epstein-custody-records-timeline','epstein-financial-records-timeline','epstein-disclosure-timeline'].map(x=>[x.replaceAll('-',' '),'timelines/'+x]),
 ...['epstein-public-institution-records','epstein-financial-organization-records','jpmorgan-chase-epstein-bank-records','deutsche-bank-epstein-records','gratitude-america-financial-records'].map(x=>[x.replaceAll('-',' '),'entities/'+x])
];
function oneEdit(a,b) {
 if(a.length<5 || /\d/.test(a+b) || Math.abs(a.length-b.length)>1)return false;
 if(a.length>b.length)return oneEdit(b,a);
 let i=0;
 while(i<a.length && a[i]===b[i])i++;
 return a.slice(i+(a.length===b.length?1:0))===b.slice(i+1);
}
export function discovery(query,atlas,withdrawn,extras=[]) {
 const terms=[...new Set(scrub(query).split(' ').filter(t=>t.length>1 &&
   !/^(?:how|which|when|are|the|and|any|with|did|does|for|what|is|about|show|find|tell|me|to|of|in|please|was|can|where|on)$/.test(t)))];
 if(!terms.length || terms.length>10 || /efta|\d{6}/i.test(query))return [];
 const docs=[
   ...publications.documents.map(d=>({title:d.title,url:d.url,type:new URL(d.url).pathname.split('/')[1],date:d.publication_date})),
   ...labels.map(([title,path])=>({title,url:base+'/'+path,type:path.split('/')[0]})),
   ...atlas.tracks,...extras
 ];
 const ranked=[];
 for (const doc of docs) {
   const words=scrub(doc.title+' '+doc.type+' '+(doc.date||'')).split(' ');
   let exact=0, approximate=0;
   for(const term of terms) {
     if(words.some(w=>w===term || (term.length>3 && w.startsWith(term))))exact++;
     else if(words.some(w=>oneEdit(term,w))) approximate++;
   }
   if(exact+approximate!==terms.length || approximate>1)continue;
   const ids=doc.title.match(/\bEFTA\d{8}\b/g)||[];
   if(ids.length || withdrawn(doc.url,[]) || (doc.tier && withdrawn(base+'/atlas/',[])))continue;
   ranked.push({...doc,reason:approximate?'Possible spelling match':'Title, type or date match',rank:exact*3-approximate});
 }
 return ranked.sort((a,b)=>b.rank-a.rank).slice(0,24);
}
