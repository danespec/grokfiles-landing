import fs from 'node:fs/promises';
const root=new URL('../',import.meta.url);
const catalog=JSON.parse(await fs.readFile(new URL('atlas/agent-catalog.json',root),'utf8'));
const html=await fs.readFile(new URL('atlas/prepared-reader.html',root),'utf8');
const markdown=await fs.readFile(new URL('atlas/prepared-reader.md',root),'utf8');
const shared=JSON.parse(await fs.readFile(new URL('content/atlas-shared-records.json',root),'utf8'));
const atlas=JSON.parse(await fs.readFile(new URL('atlas/data.json',root),'utf8'));
const excluded=new Set(Object.entries(atlas).filter(([k])=>k.startsWith('privacy_minimized')).flatMap(([,v])=>v));
if (shared.edition!==catalog.atlas_version || shared.edition!==atlas.version ||
    shared.archive_ds9.some(id=>!Object.hasOwn(shared.records,id))) throw Error('Shared index drift');
for (const [id,members] of Object.entries(shared.records)) {
  if (!/^EFTA\d{8}$/.test(id)||excluded.has(id)||members.length<2) throw Error('Invalid shared record');
  const published=atlas.stories.filter(s=>s.anchors.some(a=>a.match(/\bEFTA\d{8}\b/g)?.includes(id)) &&
    s.entry_markdown.match(/\bEFTA\d{8}\b/g)?.includes(id)).map(s=>s.id);
  if (published.sort().join(',')!==[...members].sort().join(',')) throw Error('Citation membership drift');
}
const tracks=atlas.stories.map(s=>({title:'Story '+s.id+' · '+s.title,type:'Atlas',tier:s.tier,date:s.span,
 url:catalog.stories.find(row=>row.id===s.id).canonical_url}));
const serialized='// Generated, reviewed public publication only. No runtime asset-service dependency.\nexport const ATLAS_BUNDLED_PUBLICATION = Object.freeze('+JSON.stringify({catalog,html,markdown,shared,tracks})+');\n';
const file=new URL('content/atlas-bundled-publication.mjs',root);
if(process.argv.includes('--check')){if(await fs.readFile(file,'utf8')!==serialized)throw Error('Bundled publication drift: regenerate after an approved source release');}else await fs.writeFile(file,serialized);
console.log('PASS atomic bundled publication matches current minimized catalog and prepared reader');
