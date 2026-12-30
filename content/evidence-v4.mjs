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
export function evidence(atlas,withdrawn) {
 const base='https://grokarchivehub.com/atlas/';
 if (atlas.catalog.published_data_sha256!==edition || withdrawn(base,[])) return [];
 return sources.flatMap(([id,story,kind,date,question,a,b,limit,review])=>{
   const track=atlas.tracks.find(t=>t.url.endsWith('#story-'+story.toLowerCase()));
   const ids=[a[0],b[0]].filter(Boolean);
   if(!track || withdrawn(track.url,ids) || ids.some(doc=>withdrawn('https://grokarchivehub.com/archive/'+doc,[doc])))return [];
   return [{id,story,kind,date,question,support:a,comparison:b,limit,review,confidence:track.tier,
     url:track.url,provenance:'Published Atlas '+atlas.catalog.atlas_version,withdrawn:false}];
 });
}
