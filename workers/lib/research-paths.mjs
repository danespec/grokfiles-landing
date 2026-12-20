// Published collections only. Never infer a document's publication status from its ID.
const main = 'https://grokarchivehub.com', wiki = 'https://wiki.grokarchivehub.com';
const sets = ['/guides/doj-epstein-data-sets','All 12 DOJ data sets'];
const records = ['/archive/ids','EFTA document index'];
const search = ['/guides/how-to-search-epstein-files','How to find a source PDF'];
const atlas = ['/atlas/','Story Atlas'];
const topics = [
 [/mcc|custody|autopsy|death|jail|camera|prison|ch0080/,['/topics/epstein-jail-records','Jail records'],['/timelines/epstein-custody-records-timeline','Custody timeline']],
 [/plea|non-prosecution|\bnpa\b/,['/topics/epstein-non-prosecution-agreement','Non-prosecution agreement'],['/timelines/epstein-npa-decision-timeline','Plea negotiations timeline']],
 [/jpmorgan|bank|wire|financ|payment|invest|transfer|trust|money|deutsche|kyara/,['/topics/epstein-bank-records','Bank records'],['/timelines/epstein-financial-records-timeline','Financial timeline']],
 [/court|lawsuit|filing|sdny|docket|litigation/,['/topics/epstein-court-records','Court records']],
 [/disclosure|efta-ii|transparency|release|redaction/,['/timelines/epstein-disclosure-timeline','Disclosure timeline'],sets]
];
function options(path,isWiki) {
 if(isWiki) {
  if(!/^\/(?:$|archive(?:\/EFTA\d{8})?$|catalog(?:\/[a-z0-9-]+)*$|(?:topics|receipts|research)(?:\/[a-zA-Z0-9_-]+)+$|research-index$)/.test(path))return;
  const aids=['/catalog/finding-aids','Document finding aids'], media=['/catalog/media-finding-aids','Media finding aids'], shelf=['/research-index','Wiki research index'];
  return [shelf,...(path.startsWith('/catalog/media')?[media,aids]:[aids,media]),[main+search[0],search[1]]];
 }
 const section=path.split('/')[1];
 if(!/^(investigations|dispatches|news|evidence-briefs|document-autopsies|guides|entities|topics|timelines|research|reels|archive|atlas|methodology|corrections|evidence-library|research-data)$/.test(section))return;
 if(section==='archive')return [records,search,sets,atlas];
 if(section==='atlas')return [records,sets,search];
 if(section==='guides')return [sets,search,records,atlas];
 const slug=path.slice(section.length+2);
 return [...(topics.find(([re])=>re.test(slug))?.slice(1)||[]),atlas,records,search];
}
export function researchPaths(html,href) {
 const u=new URL(href), path=u.pathname.replace(/\/+$/,'')||'/';
 if(![main,wiki].includes(u.origin)||html.includes('data-gah-paths')||!/<\/head>/i.test(html))return html;
 const links=options(path,u.origin===wiki);
 if(!links)return html;
 const head=html.slice(0,html.search(/<\/head>/i));
 if(/<meta\b[^>]*\b(?:noindex|none)\b[^>]*name=["'](?:robots|googlebot)["']|<meta\b[^>]*name=["'](?:robots|googlebot)["'][^>]*\b(?:noindex|none)\b/i.test(head))return html;
 const canonical=head.match(/<link\b(?=[^>]*\brel=["']canonical["'])[^>]*\bhref=["']([^"']+)/i)?.[1];
 if(!canonical||canonical!==u.origin+u.pathname)return html;
 if(path==='/atlas')html=html.replace(/(?:<details class="story-entry" id="(story-[a-z0-9-]+)"[^>]*>[\s\S]*?<\/summary>)/gi,(all,id)=>all+'<p><a href="#'+id+'">Link to this story</a> · <a href="/archive/ids">Check EFTA references</a></p>');
 const nav=links.filter(([to])=>new URL(to,u.origin).pathname.replace(/\/+$/,'')!==path).slice(0,3);
 const markup='<nav data-gah-paths aria-label="Research tools" style="display:flex;flex-wrap:wrap;gap:.6em 1.2em;align-items:baseline;margin:1.5em auto;padding:1em;max-width:68rem;border-block:1px solid currentColor;font-size:1rem;line-height:1.5"><strong>Research tools</strong>'+nav.map(([to,label])=>'<a style="color:inherit;text-decoration:underline;text-underline-offset:.2em" href="'+to+'">'+label+'</a>').join('')+'</nav>';
 const close=/<\/main>/i.test(html)?/<\/main>/i:/<\/body>/i;
 html=html.replace(close,end=>markup+end);
 if(!head.includes('BreadcrumbList')&&path!=='/') {
  const name=head.match(/<title[^>]*>([^<]+)<\/title>/i)?.[1].replace(/\s*[|·]\s*Grok Archive Hub.*$/i,'').replace(/&amp;/g,'&').replace(/&#(?:39|x27);/gi,"'").replace(/&quot;/g,'"').trim();
  if(name){
   const trail=[[u.origin+'/',u.origin===wiki?'GAH Wiki':'Grok Archive Hub']];
   if(((path.startsWith('/archive/')&&u.origin===main)||path.startsWith('/catalog/')||/^\/guides\/epstein-files-data-set-\d+$/.test(path)||path.startsWith('/research/')&&u.origin===wiki)){
    const [to,label]=path.startsWith('/catalog/')?links[1]:links[0];
    if(u.origin+to!==canonical)trail.push([u.origin+to,label]);
   }
   trail.push([canonical,name]);
   const json=JSON.stringify({'@context':'https://schema.org','@type':'BreadcrumbList',itemListElement:trail.map(([item,name],i)=>({'@type':'ListItem',position:i+1,item,name}))}).replace(/</g,'\\u003c');
   html=html.replace(/<\/head>/i,()=>'<script type="application/ld+json">'+json+'</script></head>');
  }
 }
 return html;
}

