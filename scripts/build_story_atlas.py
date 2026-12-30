"""Render the approved Atlas publication copy from the reviewed public copy.
Run with the publication Markdown path and JSON path as arguments.
Requires Python-Markdown (build time only).
"""
import sys, re, json, html, hashlib
from pathlib import Path
import markdown
root=Path(__file__).resolve().parents[1]
source=Path(sys.argv[1]).read_text()
data_path=Path(sys.argv[2]); data=json.loads(data_path.read_text())
version=data["version"]
publication_date=data["date"]
new_ds9=version=="v3.117"
ds9_note=("DS9 cuts 1–35: 1,750 listing entries examined; 1,717 retrieved (1,229 full condensed reads, 316 full-text scans, 1 lower-confidence OCR read and 171 near-duplicates); 7 unavailable and 26 unobtained media. The delivered atlas reports 2,680 story-anchor entries; this public edition retains 2,458 prior entries and adds 112 exact locators, with 110 further entries represented by minimized summaries. DS9 is not finished. The latest cut reports 33/33 primary and 24/25 independent checks; the grandparent v3.115 files were not supplied, so the missing check is not a pass." if new_ds9 else "")
if version=="v3.119":
    ds9_note="DS9 cuts 1–37: 1,850 listing entries examined; 1,817 retrieved (1,295 full condensed reads, 329 full-text scans, 1 lower-confidence OCR read and 192 near-duplicates); 7 unavailable and 26 unobtained media. The delivery reports 2,713 story-anchor entries; the public edition contains 2,588, including 130 added exact DS9 locators and 125 additional minimized entries. Both latest cuts report 33/33 primary and 24/25 independent checks. The near-duplicate threshold check failed because crews deviated from the mechanical threshold; reviewer acceptance is not a passing check. DS9 remains incomplete."
if version=="v3.122":
    ds9_note="DS9 cuts 1–40: 2,000 listing entries examined; 1,967 retrieved (1,401 full condensed reads, 341 full-text scans, 1 lower-confidence OCR read and 224 near-duplicates); 7 unavailable and 26 unobtained media. The delivery reports 2,802 story-anchor entries; the public edition contains 2,643, including 185 added exact DS9 locator entries and 159 further minimized entries. The three latest cuts report 33/33 primary and 24/25 independent checks. The near-duplicate threshold check failed in each; reviewer acceptance is not a passing check. Cut 38 adapted two primary checks to exclude exact queue-pointer and case-citation metadata. DS9 remains incomplete."
if version=="v3.90":
    ds9_note="Merged v3.90 adds cut 51 to the preserved public atlas: 85 stories, 150 fragments, 3,739 reference entries. Adds 149 references; three already-cited references are not recounted. Three identical P18 descriptions represent one evidence family, not independent proofs. Additional copies and the zero-new-line EFTA00086901 are citation-only pending novelty review. DS9: 3,897 listing entries processed through cut 51: 2,948 crew-labelled condensed reads, 433 near-duplicates, 481 scans, one OCR read, seven unavailable entries and 27 unobtained media. Latest cut: 498 distinct IDs from 500 links, 391 labelled condensed reads, 72 near-duplicates and 35 scans. Crew reports 33/33 primary and 23/25 independent checks. The threshold check FAILED: 33 full-labelled documents at least 90% seen, eight with zero new lines; three near-duplicates below 90%. A grandparent approval memo changed after staging, causing the other non-pass. Source-level validation was not repeated; reading packet and seen.pkl withheld. Historical validation failures and partial evidence roles remain disclosed. References are not independent proofs. No current DS8 unopened total has been established. DS8 and DS9 remain incomplete."
if version=="v3.91":
    ds9_note='v3.91 merges cut 52 into preserved v3.90. 136 added reference entries, 1 already cited and 2 held. 38 added entries are citation-only, not independent proofs. Crew-reported 33/33 primary, 24/25 independent. Near-duplicate threshold check FAILED; 92 classification calls remain for re-adjudication. Source packet and seen.pkl withheld under standing privacy protocol; original source-level validation not repeated. No new public identity mapping. The Touhy comparison EFTA00089731 / EFTA00023326 and warrant image check EFTA00089045 remain open. EFTA00090036 held as fragment candidate, not a P17 extension. DS9 4,395 listing entries processed; DS8 and DS9 incomplete. No current DS8 unopened total has been established.'
assert data['internal_only'] is False
if version in ('v3.92', 'v3.93', 'v3.94'):
    ds9_note = data['coverage_headline']
assert len(data['stories'])==85
assert sum(s['tier']=='confirmed' for s in data['stories'])==30
assert sum(s['tier']=='probable' for s in data['stories'])==55
assert data['fragments']==150
esc=html.escape

def render(text):
    return markdown.markdown(text,extensions=['tables','fenced_code','sane_lists'])

def section(name):
    m=re.search(r'^## '+re.escape(name)+r'.*?\n(.*?)(?=^## |\Z)',source,re.M|re.S)
    assert m,name
    return m.group(1).strip()

stories={s['id']:s for s in data['stories']}
blocks=[]
for category in ['Confirmed chain','Probable']:
    text=section(category)
    parts=re.split(r'^### ((?:P)?\d+)\. (.+)\n',text,flags=re.M)
    for i in range(1,len(parts),3):
        sid,title,body=parts[i:i+3]; story=stories[sid]
        assert title==story['title'],(sid,title,story['title'])
        blocks.append((sid,title,body.strip(),story))
assert len(blocks)==85
# Only existing public citations with a checked source ID may be cross-linked.
shared=json.loads((root/'content/atlas-shared-records.json').read_text())
blocked={x for k,v in data.items() if k.startswith('privacy_minimized') for x in v}
archived=shared.get('archive_ds9',[])
assert len(archived)==len(set(archived)) and set(archived)<=shared['records'].keys()
assert shared['edition']==version
shared_ids={}
for record,approved in shared['records'].items():
    assert re.fullmatch(r'EFTA\d{8}',record) and record not in blocked
    members={sid for sid,_,body,story in blocks if
             any(record in re.findall(r'\bEFTA\d{8}\b',a) for a in story['anchors']) and
             record in body and record in story['entry_markdown']}
    assert members==set(approved) and len(members)==len(approved)>=2,record
    for sid in members:shared_ids.setdefault(sid,[]).append(record)
cards=[];entries=[]
for sid,title,body,story in blocks:
    tier=story['tier'];anchor='story-'+sid.lower()
    span=esc(story['span'],quote=True)
    shared_attr=' '.join(shared_ids.get(sid,[]))
    cards.append(f'<li data-tier="{tier}" data-search="{esc((sid+" "+title+" "+body).lower(),quote=True)}" data-span="{span}" data-shared="{shared_attr}"><a href="#{anchor}"><span class="story-number">{esc(sid)}</span><span>{esc(title)}</span><span class="tier {tier}">{tier.title()}</span></a></li>')
    content=render(body)
    # Link exact Bates IDs to the existing archive reader; never fabricate DOJ set URLs.
    dossiers={e['id'] for e in json.loads((root/'content/identifier-dossiers.json').read_text())['entries']}
    protected = set(data.get('privacy_minimized_cut52_ids', [])) | set(data.get('privacy_minimized_cut53_54_ids', [])) | set(data.get('privacy_minimized_cut55_ids', [])) | set(data.get('privacy_minimized_cut56_ids', []))
    content=re.sub(r'\bEFTA\d{8}\b',lambda m: f'<span class="bates" title="Privacy-minimized source reference">{m[0]}</span>' if m[0] in protected else f'<a class="bates" href="'+('/archive/'+m[0] if m[0] in dossiers else '/search?q='+m[0])+f'">{m[0]}</a>',content)
    entries.append(f'<details class="story-entry" id="{anchor}" data-tier="{tier}"><summary><span class="story-number">{esc(sid)}</span><span>{esc(title)}</span><span class="tier {tier}">{tier.title()}</span></summary><div class="entry-body"><p class="verification">Verification: {esc(story.get("verification","As stated below"))}</p>{content}<p><a href="#story-index">Back to story index ↑</a></p></div></details>')
coverage=section('Coverage table')
unmapped=section('Unmapped remainder')
(root/'atlas').mkdir(exist_ok=True)
(root/'atlas/data.json').write_bytes(data_path.read_bytes())
# Keep the exact coverage source for a reproducible text-preservation assertion.
(root/'atlas/coverage.txt').write_text(f'Story Atlas {version} — current coverage scope\n\n85 mapped stories; 150 fragments. Surveyed counts, not a corpus census.\n\n{ds9_note}\n\nPartial queue: 4,167 = 3,899 condensed text-layer reads + 82 opening-only reads + four structure scans + 55 near-duplicates + 127 bulk items dropped after earlier screening. Image queue: 223 lower-confidence OCR reads + 165 placeholders = 388. The queues overlap by 86 IDs. Two capped skips characterized; 66 Amex/mega documents, HO full pass and DS9 torrent deferred. DS8 is not fully read. OCR-dependent details require image confirmation; EFTA00032184 remains unreadable.\n\nHistorical coverage table follows. Older DS8 estimates below are superseded by the current accounting above; do not add them together.\n\n'+coverage+'\n\n## Historical unmapped remainder\n\n'+unmapped+'\n')
body=f'''<a class="skip" href="#main">Skip to content</a>
<header class="atlas-header"><a class="atlas-brand" href="/">GAH <span>GROK ARCHIVE HUB</span></a><nav aria-label="Primary"><a href="/investigations">Investigations</a><a href="/search">Search records</a><a href="/methodology">Methodology</a></nav></header>
<main id="main"><section class="atlas-hero"><p class="eyebrow">THE DOCUMENTS, CONNECTED · {version.upper()}</p><h1>Story Atlas</h1><p class="lede">A map of connected stories in the public Epstein document corpus, built from the documents. Follow the people, events, and money through cited records to an endpoint—or the dated point where the trail goes cold.</p><div class="stats" aria-label="Atlas counts"><div><strong>85</strong><span>mapped stories</span></div><div><strong>30</strong><span>confirmed chains</span></div><div><strong>55</strong><span>probable chains</span></div><div><strong>150</strong><span>fragments</span></div></div><p class="scope">235 entries · Corpus scope: 1,380,938 documents · {publication_date}</p><div class="hero-actions"><a class="atlas-button" href="#story-index">Explore the stories ↓</a><a href="/atlas/data.json" download="gah-story-atlas-{version}.json">Download the data ↗</a></div></section>
<aside class="reading-note"><strong>A survey, not a census.</strong> These are mapped stories from surveyed material, not the total number of stories in the files. A confirmed chain confirms only the claim described in that entry. Association does not establish wrongdoing; allegations remain allegations; a proposed meeting does not establish attendance. <a href="#coverage">See exactly what was examined.</a></aside>
<nav class="jump-links" aria-label="Atlas sections"><a href="#story-index">Story index</a><a href="#confirmed">Confirmed</a><a href="#probable">Probable</a><a href="#fragments">Fragments</a><a href="#coverage">Coverage</a><a href="#open-flags">Open flags</a></nav>
<section id="story-index"><p class="eyebrow">FIND A THREAD</p><h2>Story index</h2><p>Search titles, dates, people, places, or document IDs. Explore the timeline and reviewed citation graph with JavaScript enabled. Every entry below remains available without JavaScript.</p><div class="filters" id="atlas-filters" hidden><label>Search stories<input id="atlas-search" type="search" placeholder="Try Bannon, NPA, a date, or an EFTA ID"></label><label>Confidence tier<select id="atlas-tier"><option value="all">All 85 stories</option><option value="confirmed">Confirmed chains (30)</option><option value="probable">Probable chains (55)</option></select></label></div><div id="atlas-tools" hidden data-edition="{hashlib.sha256(data_path.read_bytes()).hexdigest()}">
<div class="atlas-controls"><label>View<select id="atlas-view"><option value="index">Story index</option><option value="time">Timeline</option><option value="graph">Citation graph</option><option value="shared">Shared records</option></select></label>
<label>Year covered<select id="atlas-year"><option value="">All years</option></select></label>
<button id="atlas-reset" type="button">Reset filters</button></div>
<p id="atlas-guide">Choose a year to find stories spanning it. Choose Shared records to see where stories cite the same document, or Citation graph for reviewed links to reporting.</p>
</div><p id="atlas-results" role="status" aria-live="polite">85 stories</p><div id="shared-records" data-archived="{" ".join(archived)}" hidden></div><section id="atlas-network" aria-label="Reviewed citations" hidden></section><ol class="story-index">{''.join(cards)}</ol><p id="atlas-empty" hidden>No matching stories. Try another name, date, or ID.</p></section>
<section id="confirmed"><p class="eyebrow">CONNECTED RECORDS</p><h2>Confirmed chains <span class="count">30</span></h2><p>Read each entry’s endpoint, qualifications, and verification status. Open an entry to follow its cited records.</p>{''.join(e for e,b in zip(entries,blocks) if b[3]['tier']=='confirmed')}</section>
<section id="probable"><h2>Probable chains <span class="count">55</span></h2>{''.join(e for e,b in zip(entries,blocks) if b[3]['tier']=='probable')}</section>
<section id="fragments"><p class="eyebrow">TRAILS STILL TO CONNECT</p><h2>Fragments <span class="count">150</span></h2>{render(section('Fragments'))}</section>
<section id="verification"><h2>Verification and review scope</h2><p>{esc(ds9_note)}</p><p><strong>Completed DS8 passes through v3.82:</strong> the actionable first-open pass, non-protected substantive deepening pass, and 1,050-document protected pass are complete at their stated depths. The protected pass added 191 anchors. The v3.82 baseline contains 2,458 story-anchor references across all sets, 82 mapped stories and 139 fragments. These are surveyed counts, not a corpus census.</p><p>The inherited 4,167-document partial queue now comprises 3,899 condensed text-layer reads, 82 opening-only reads, four structure scans, 55 near-duplicates with residual lines read, and 127 bulk items dropped after earlier screening. The image queue contains 223 lower-confidence OCR reads and 165 “No Images Produced” placeholders. The two queues overlap by 86 IDs and must not be added as distinct-document totals. The two earlier capped skips were characterized without an established story connection.</p><p><strong>Reading method:</strong> condensed reads inspect lines not already read in another document or packet, omitting repeated lines, selected address headers and confidentiality footers. This does not establish human review or a full page-image audit. Opening-only reads and scans are not full reads. A dropped bulk item is a screening decision, not proof it contains no story.</p><p><strong>Still open:</strong> completing the 82 opening-only reads and four structure scans; reassessing the 127 screened bulk items if warranted; image confirmation of OCR-dependent details, especially EFTA00032184 and the two P20 deeds; 66 deferred Amex/mega documents. The House Oversight full pass and DS9 torrent remain deferred. The DS9 listing-order pass is ongoing. DS8 is not represented as fully read.</p><p>The source crew reports 33 primary and 25 independent checks passing for each DS8 protected-pass cut, with disclosed adaptations for the changed reading scope. Publication review reconciled the supplied ledgers and anchor lists and checked the site output; it did not repeat source-level validation against the full corpus. Victim and witness narratives are minimized in this public copy; placeholders never establish distinct-person counts or cross-document identity.</p><div class="table-scroll" tabindex="0" role="region" aria-label="Historical verification table">{render(chr(10).join(m[0] for m in re.finditer(r'^## Document-level verification.*?(?=^## |\Z)',source,re.M|re.S)))}</div></section>
<section id="coverage"><p class="eyebrow">WHAT THIS MAP COVERS</p><h2>Coverage and limits</h2><p><strong>Historical coverage table.</strong> The supplied table retains v3.0/v3.2 survey figures and the older story-count headline. These are preserved as historical accounting, not current totals. This release has 85 mapped stories and 150 fragments; current DS8 reading depths and remaining limits are stated above. No full-corpus coverage percentage has been established.</p><p><a href="/atlas/coverage.txt">Coverage source text</a></p><div class="table-scroll" tabindex="0" role="region" aria-label="Corpus coverage table">{render(coverage)}</div><h3>Historical unmapped remainder</h3><p>The text below preserves earlier slice accounting. Its older DS8 unread estimates are superseded by the current pass accounting above; they must not be combined with current queues.</p>{render(unmapped)}</section>
<section id="open-flags"><p class="eyebrow">EXPLICIT OPEN ENDS</p><h2>Open flags</h2><ul><li><a href="#story-27">Interlochen proffer attribution</a>: the earlier description of Gary Bloxsome as Interlochen’s counsel is withdrawn pending source review. The proffer leg is not relied on to establish an Interlochen event.</li><li><a href="#story-4">MCC records</a>: Aug 12 interview participation accounts, Aug 10 timing milestones, July 25 watch labels and tape-conversion paperwork remain qualified or unresolved. A changed plan or different event definition may explain an apparent discrepancy; no intentional misconduct is inferred.</li><li><a href="#story-p20">Property deeds</a>: the 2011 conveyances at EFTA00020949 and EFTA00020959 rest on lower-confidence OCR and require image confirmation.</li><li>Anchor eligibility: IDs previously mentioned only in queue notes or range boundaries were excluded by the crew’s strict novelty check. They are not silently added here; a mention alone does not establish a substantive citation.</li><li><a href="#story-p19">“Lawrence H. Summers” in the 2014 will</a>: identity with P12’s Larry Summers is not established; no document states the equation.</li><li><a href="#story-13">Nidal / “Ronen Cohen”</a>: whether they are different people is not established. The Barak-traveled-as-Cohen hypothesis remains unproven.</li><li>DS9: earlier cuts reported seven unavailable entries; the current ledger reports {data["coverage_current"]["ds9_current"]["unobtained_media"]} unobtained media. See coverage for the Cut 54 standalone URLs and recovered Bates pages. The torrent route is deferred; unavailable material is not classified as deleted.</li></ul></section>
<footer><p>Story Atlas {version} · {publication_date}</p><p><a href="/atlas/data.json">Download JSON</a> · <a href="/editorial-policy">Editorial policy</a> · <a href="/corrections">Corrections</a></p></footer></main><script src="/frontdoor/atlas-v386.js" defer></script>'''
page='''<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Story Atlas: 85 Document-Anchored Stories | Grok Archive Hub</title><meta name="description" content="Explore 85 mapped stories and 150 fragments in the Epstein document corpus, with document anchors, confidence tiers, endpoints, and explicit coverage limits."><meta name="robots" content="index,follow"><meta name="gah-ad-eligible" content="false"><meta name="gah-ad-status" content="AD-EXCLUDE"><link rel="canonical" href="https://grokarchivehub.com/atlas/"><meta property="og:title" content="Story Atlas | Grok Archive Hub"><meta property="og:description" content="85 mapped stories. 150 fragments. Follow the document chains and see where the evidence ends."><meta property="og:type" content="website"><meta property="og:url" content="https://grokarchivehub.com/atlas/"><link rel="stylesheet" href="/frontdoor/atlas-v386.css"></head><body>'''+body+'</body></html>'
for ext in ('css','js'):
    asset='frontdoor/atlas-v386.'+ext
    digest=hashlib.sha256((root/asset).read_bytes()).hexdigest()[:12]
    page=page.replace('/'+asset+'"','/'+asset+'?v='+digest+'"')
(root/'atlas.html').write_text(page)
print(json.dumps({'stories':len(entries),'confirmed':30,'probable':55,'fragments':150,'json_sha256':hashlib.sha256(data_path.read_bytes()).hexdigest(),'coverage_preserved':True}))

# Keep machine discovery version-aligned with the published data.
import subprocess, sys
subprocess.run([sys.executable,str(root/'scripts/build_agent_atlas_catalog.py')],check=True)

# Prepare the reviewed public reader outside the request CPU budget.
subprocess.run(["node",str(root/"scripts/build_prepared_atlas.mjs")],check=True)

subprocess.run(["node",str(root/"scripts/build_bundled_atlas.mjs")],check=True)
