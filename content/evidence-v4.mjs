// Curated comparisons of already published Atlas passages. Never infer a verdict.
export const edition='6ba7a99e136174cdc1f7cc0a24ee7163121a2fc295e5d87fb48652b7612c46bc';
const sources=[
 ['plea-date','1','Date discrepancy','2008-06-30','When was the plea hearing?',
  ['EFTA00032238','The transcript cover dates the hearing to June 30.'],
  ['EFTA02729757','The second copy repeats the June 20 preamble and June 30 cover.'],
  'The published correction resolves the hearing date to June 30. Two copies repeat the error.','Published correction'],
 ['notification-draft','P1','Document versions','2008-07','Did the notification wording change?',
  ['EFTA00014146','The earlier draft discusses notification letters and distinguishes dates from delivery.'],
  ['EFTA00014082','The filed declaration gives the sworn account. The Atlas records different wording.'],
  'A draft cannot establish delivery. Check the version before quoting it.','Version comparison'],
 ['missing-letter','1','Missing attachment','2008-06-20','Where is the May 15 letter?',
  ['EFTA00013783','A forwarding message lists a response concerning the May 15 letter.'],
  [null,'The underlying letter and its contents are not supplied by that cover email.'],
  'A retrieval lead only. This does not establish that the original is unavailable elsewhere.','Open question'],
 ['cell-assignment','4','Inconsistent accounts','2019-08-11','Was a cellmate required?',
  ['EFTA00018976','An account relayed to the inspector general describes assignment as discretionary.'],
  ['EFTA00019341','Call notes describe discretion but also a specific expectation of a cellmate.'],
  'Who received instructions remains unresolved. These are reported accounts. Do not infer individual responsibility.','Candidate for review'],
 ['charging-steps','24','Chronology','2019-11-19','Why do November 14 and 19 both appear?',
  ['EFTA00029061','A later report describes obtaining the indictment on November 14.'],
  ['EFTA00009747','The filing stamp is November 19.'],
  'Obtaining and filing are different steps. The Atlas corrects an earlier source attribution.','Distinct events'],
 ['credit-amount','P35','Financial discrepancy','2016-02-11','Do the statement and credit advice reconcile?',
  ['EFTA01670187','The February statement shows one $150,000 credit on February 11.'],
  ['EFTA01273155','The credit advice for that date prints $300,000.'],
  'The difference does not establish a transfer between accounts. An independent reconciliation is still needed.','Candidate for review'],
 ['video-limits','24','Evidence limits','2020-03-10','What did the discovery letter establish?',
  ['EFTA00039416','The discovery letter describes production of video material.'],
  [null,'File windows do not independently establish what is visible in the footage.'],
  'Consult the camera-file analysis before making a visual claim.','Open question']
];
// Hand-edited spans within published summaries. No candidate feed enters this module.
const annotations={
 'plea-date':['Discrepancy','June 30','June 20 preamble and June 30 cover'],
 'notification-draft':['Unresolved','earlier draft','filed declaration'],
 'missing-letter':['Missing evidence','lists a response','not supplied by that cover email'],
 'cell-assignment':['Discrepancy','discretionary','specific expectation'],
 'charging-steps':['Unresolved','obtaining the indictment on November 14','filing stamp is November 19'],
 'credit-amount':['Discrepancy','$150,000','$300,000'],
 'video-limits':['Unresolved','production of video material','what is visible']
};
export function evidence(atlas,withdrawn) {
 const base='https://grokarchivehub.com/atlas/';
 if (atlas.catalog.published_data_sha256!==edition || withdrawn(base,[])) return [];
 return sources.flatMap(([id,story,kind,date,question,a,b,limit,review])=>{
   const track=atlas.tracks.find(t=>t.url.endsWith('#story-'+story.toLowerCase()));
   const ids=[a[0],b[0]].filter(Boolean);
   if(!track || withdrawn(track.url,ids) || ids.some(doc=>withdrawn('https://grokarchivehub.com/archive/'+doc,[doc])))return [];
   const [classification,...highlights]=annotations[id]||[];
   if(!classification||!['Discrepancy','Missing evidence','Unresolved'].includes(classification))return [];
   return [{id,story,kind,date,question,support:a,comparison:b,limit,review,classification,highlights,confidence:track.tier,
     url:track.url,provenance:'Published Atlas '+atlas.catalog.atlas_version,withdrawn:false}];
 });
}

// Resolve only publication-scoped subjects. Never complete a person's name or
// accept an ungrounded premise from a question as part of a response.
export function askComparison(question,cards) {
 const q=question.toLowerCase().trim().replace(/[?.]$/,'').replace(/\s+/g,' ');
 const generic=new Map([
   ['what remains unverified',['Candidate for review','Open question']],
   ['which records are missing',['Open question']],
   ['what discrepancies need review',['Candidate for review']],
   ['what has changed between versions',['Version comparison']]
 ]);
 const intent=generic.get(q);
 const prefix=/^(?:what evidence contradicts|what remains unverified (?:about|in)|which (?:records|documents) (?:support|discuss|conflict with)|what changed (?:about|in)|how has|what explains|compare|explain) (?:the )?(.+?)(?: changed over time| timeline)?$/;
 const subject=prefix.exec(q)?.[1];
 const terms=new Map([
   ['plea hearing','plea-date'],['plea date','plea-date'],['notification draft','notification-draft'],
   ['notification account','notification-draft'],['may 15 letter','missing-letter'],
   ['cellmate requirement','cell-assignment'],['cell assignment','cell-assignment'],
   ['indictment','charging-steps'],['filing dates','charging-steps'],
   ['credit advice','credit-amount'],['credit amount','credit-amount'],['february credit','credit-amount'],
   ['video discovery','video-limits'],['discovery letter','video-limits']
 ]);
 const exact=cards.find(c=>c.question.toLowerCase().replace(/\?$/,'')===q);
 const record=/^(?:compare|show comparisons for|what discrepancies involve) (efta\d{8})$/.exec(q)?.[1]?.toUpperCase();
 const id=exact?.id||terms.get(subject);
 if(record&&!cards.some(c=>[c.support[0],c.comparison[0]].includes(record))){
   return {answer_abstained:true,answer_reason:'insufficient_comparison_evidence',answer:'No eligible comparison is available.',answer_claims:[],citations:[],hits:[],generated_claims:0};
 }
 const ambiguous=/^(?:what evidence contradicts|how has this account|which (?:records|documents) (?:connect|support this)|what remains unverified|which records are missing)/.test(q);
 if(!id&&!record&&!intent&&!ambiguous)return null;
 const selected=cards.filter(c=>record?[c.support[0],c.comparison[0]].includes(record):intent?intent.includes(c.review)&&(q!=='which records are missing'||c.kind==='Missing attachment'):id===c.id);
 if(!selected.length)return {answer_abstained:true,answer_reason:'insufficient_comparison_evidence',
   answer:'Specify a published subject such as the plea hearing or credit advice, or give two Atlas story numbers. The comparisons cannot establish personal involvement.',
   answer_claims:[],citations:[],hits:[],generated_claims:0};
 const claims=selected.map(c=>({
   classification:c.classification,review:c.review,comparison_url:'https://grokarchivehub.com/contradiction-ledger#claim-'+c.id,
   text:c.classification+' · '+c.review+' · '+c.date+' · '+c.question+' '+[c.support,c.comparison].map(([doc,line])=>(doc?doc+' — ':'')+line).join(' '),
   publication_url:c.url,publication_sha256:edition,claim_id:c.id,
   citations:[c.support,c.comparison].filter(([doc])=>doc).map(([id])=>({id,url:c.url,story:c.story,tier:c.confidence})),
   limitation:c.limit+' Story classification is '+c.confidence+'. This comparison does not establish a contradiction.'
 }));
 return {answer_abstained:false,answer_reason:'published_comparison',generated_claims:0,review_status:'comparison_only',
   answer:claims.map(c=>c.text+' '+c.limitation).join('\n'),answer_claims:claims,citations:claims.flatMap(c=>c.citations),
   hits:selected.map(c=>({title:c.question,url:c.url,description:c.limit}))};
}
