"""Private comparison index. No source text, names, verdicts or publication writes."""
import argparse
from collections import Counter, defaultdict
from datetime import datetime
from decimal import Decimal
import fcntl
from itertools import combinations
import json
import os
from pathlib import Path
import re
import subprocess
from urllib.parse import urlsplit, urljoin

from admit_ds9 import ID, digest, canonical, memberships, save
from build_editorial_passages_012 import Body, SENSITIVE, ROOT, rows
from research_priority import CUES, rank

BASE = 'https://grokarchivehub.com'
EVENTS = {
    'assignment': r'\b(?:assignment|assigned)\b', 'delivery': r'\bdeliver(?:y|ed)\b',
    'approval': r'\b(?:approval|approved)\b', 'disclosure': r'\bdisclos(?:ure|ed)\b',
    'order': r'\border(?:ed)?\b',
    'filed': r'\bfil(?:ed|ing)\b', 'signed': r'\bsign(?:ed|ature)\b',
    'sent': r'\b(?:sent|mailed|dispatched)\b', 'received': r'\breceived\b',
    'hearing': r'\bhearing\b', 'payment': r'\b(?:paid|payment)\b',
    'credit': r'\bcredit(?:ed)?\b', 'transfer': r'\b(?:transfer|wired)\b',
    'testimony': r'\b(?:testif(?:ied|y)|deposition|sworn statement)\b',
    'notification': r'\bnotif(?:ied|ication)\b', 'production': r'\bproduc(?:ed|tion)\b',
    'interview': r'\binterview(?:ed)?\b', 'revision': r'\b(?:revision|revised|amended|draft)\b'
}
DATE = re.compile(r'\b(?:\d{4}-\d{2}-\d{2}|(?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)[a-z]*\.? \d{1,2},? \d{4})\b', re.I)
AMOUNT = re.compile(r'\$\s*(\d+(?:,\d{3})*(?:\.\d{1,2})?)\s*(million|billion|thousand|k|m|bn)?\b', re.I)
MISSING = re.compile(r'\b(?:missing|absent|unavailable|not (?:found|supplied|included|located|recovered|attached|produced))\b', re.I)
ITEM = re.compile(r'\b(stock certificate|attachment|letter|enclosure|exhibit|correspondence|email|appendix|invoice|reply|document)s?\b', re.I)
SKIP = re.compile(r'\b(?:removed|misattributed|withdrawn|superseded|incorrectly cited|excluded|do not support)\b', re.I)
CONFLICT = re.compile(r'\b(?:contradicts?|conflicts? with|inconsistent with|discrepanc(?:y|ies)|mismatch|differ(?:s|ed)? from|mutually exclusive)\b', re.I)


def dates(text):
    found = set()
    for match in DATE.findall(text):
        for fmt in ('%Y-%m-%d', '%b %d %Y', '%B %d %Y'):
            try:
                found.add(datetime.strptime(match.replace('.', '').replace(',', ''), fmt).date().isoformat())
                break
            except ValueError:
                pass
    return sorted(found)


class Article(Body):
    # Inherit the production main-text visibility and sensitive-block policy.
    def handle_starttag(self, tag, attrs):
        super().handle_starttag(tag,attrs)
        if tag=='a':
            link=urlsplit(urljoin(BASE,dict(attrs).get('href') or ''))
            if link.scheme=='https' and link.hostname in ('grokarchivehub.com','www.justice.gov','justice.gov'):
                ids=ID.findall(link.path+'?'+link.query)
                if len(ids)==1:
                    self.handle_data(ids[0])
                    self.links.add(ids[0])

    def flush(self):
        line = ' '.join(' '.join(self.parts).split())
        self.parts = []
        if line and not SENSITIVE.search(line):
            self.blocks.append(line)


def dollars(text):
    units = {'':1,'k':1000,'m':1000000,'bn':1000000000,'thousand':1000,'million':1000000,'billion':1000000000}
    return sorted({format(Decimal(value.replace(',',''))*units[unit.lower()], '.2f')
                   for value,unit in AMOUNT.findall(text)})


def extract(blocks, allowed, denied):
    claims = {}
    for n, block in enumerate(blocks):
        block = ' '.join(block.split())
        if re.match(r'^Anchors\b',block,re.I):
            continue
        for sentence in re.split(r'(?<=[!?])\s+|(?<=\.)\s+(?=[A-Z*])', block):
            if len(sentence)>950 or SENSITIVE.search(sentence) or denied.intersection(ID.findall(sentence)):
                continue
            ids = sorted(set(ID.findall(sentence)) & allowed)
            if not ids or len(ids)>4 or set(ID.findall(sentence))-allowed or SKIP.search(sentence):
                continue
            events = sorted(k for k, regex in EVENTS.items() if re.search(regex, sentence, re.I))
            days = dates(sentence)
            amounts = dollars(sentence)
            # Retain a controlled vocabulary, never the name of a speaker.
            polarity = ''
            if len(events)==1 and re.search(r'\b(?:testified|said|reported|stated|according to|confirmed|denied)\b', sentence, re.I):
                polarity = 'negative' if re.search(r'\b(?:not|never|denied|no)\b',sentence,re.I) else 'positive'
            cues = sorted(k for k, pat in CUES.items() if re.search(pat, sentence, re.I))
            missing = ''
            gap=MISSING.search(sentence)
            if gap and not re.search(r'\b(?:no missing|not missing|not absent|not unavailable|not necessarily|if missing|supplies|recovers|now includes|fills the gap)\b',sentence,re.I):
                nearest=min(ITEM.finditer(sentence),key=lambda item:abs(item.start()-gap.start()),default=None)
                if nearest and abs(nearest.start()-gap.start())<65:
                    missing=nearest.group(1).lower()
            explicit = bool(CONFLICT.search(sentence)) and not re.search(
                r'\b(?:no|not|without|never)\b.{0,24}'+CONFLICT.pattern, sentence, re.I)
            versions = sorted(set(re.findall(r'\b(?:draft|revised|final|filed|original|amended)\b', sentence.lower())))
            roles = sorted(set(re.findall(r'\b(?:contemporaneous|official|report|memorandum|email|testimony|transcript|statement)\b', sentence.lower())))
            if not (polarity or missing or explicit or cues or len(versions)>1 or
                    (events and (days or amounts or roles))):
                continue
            key = digest(sentence.encode())
            claims[key] = dict(hash=key, block=n+1, ids=ids, events=events, polarity=polarity, dates=days, amounts=amounts,
                               versions=versions, roles=roles, missing=missing, explicit=explicit, cues=cues)
    return list(claims.values())


def classify(kind, independent=False, material=False, supported=False, unavailable=False):
    # Admission is editorial. This function only checks the classification contract.
    if kind == 'Contradiction' and independent and material:
        return kind
    if kind == 'Corroborated' and independent and supported:
        return kind
    if kind == 'Missing evidence' and unavailable:
        return kind
    return kind if kind == 'Discrepancy' else 'Unresolved'


def compare(sources, curated):
    by_doc = defaultdict(list)
    by_event = defaultdict(list)
    queue = {}
    duplicates = set()

    def offer(reason, group, score):
        docs = sorted({d for c in group for d in c['ids']})
        if any((set(card['docs']) <= set(docs) and (len(card['docs'])>1 or reason == 'missing'))
               or (card['amounts'] and len(card['amounts'])>1 and
                   any(c['source']==card['url'] and card['date'] in c['dates'] and
                       set(card['amounts'])<=set(c['amounts']) for c in group))
               for card in curated):
            duplicates.add((reason, tuple(docs)))
            return
        # Collapse repeats within and across publications, retaining all locators.
        subject = sorted(set.intersection(*(set(c['events']) for c in group)))
        key = digest(canonical([reason, docs, subject, sorted({c['missing'] for c in group})]))
        row = queue.setdefault(key, dict(id=key, reason=reason, documents=docs, events=subject,
                                        status='unreviewed', claims={}))
        for claim in group:
            row['claims'][claim['source']+'#'+claim['hash']] = claim
        row['score'] = score + min(4,len(docs)) + 3*(len({c['source'] for c in row['claims'].values()})>1)

    for url, source in sorted(sources.items()):
        for item in source['claims']:
            c = dict(item, source=url, fingerprint=source['sha'])
            if c['missing']:
                offer('missing', [c], 5)
            if c['explicit'] and ('account_check' not in c['cues'] or c['roles'] or c['amounts']) and (len(c['ids'])>1 or len(c['dates'])>1 or len(c['amounts'])>1):
                offer('explicit difference', [c], 9)
            elif len(c['versions'])>1 and len(c['ids'])>1 and ('filed' not in c['versions'] or 'version_check' in c['cues']):
                offer('version comparison', [c], 4)
            if len(c['ids'])==1 and len(c['events'])==1:
                if len(c['dates'])==1:
                    by_event[c['dates'][0], c['events'][0]].append(c)
                by_doc[c['ids'][0], c['events'][0]].append(c)
    for group in by_doc.values():
        for a,b in combinations(group,2):
            if a['hash']==b['hash'] or a['source']==b['source']:
                continue
            for field in ('dates','amounts'):
                if len(a[field])==len(b[field])==1 and a[field]!=b[field]:
                    if field=='amounts' and (not a['dates'] or a['dates']!=b['dates']):
                        continue
                    offer(field+' differ', [a,b], 8)
            if a['roles'] and b['roles'] and a['roles']!=b['roles'] and (a['explicit'] or b['explicit']):
                offer('account comparison', [a,b], 7)
    # Distinct records on one date are leads only. Matching values alone
    # cannot establish source independence, even across different publishers.
    for (_, event), group in by_event.items():
        for a,b in combinations(group,2):
            if a['hash']==b['hash'] or a['ids']==b['ids']:
                continue
            if a['polarity'] and b['polarity'] and a['polarity']!=b['polarity']:
                offer('reported accounts', [a,b], 7)
            if event in ('transfer','payment','credit') and len(a['amounts'])==len(b['amounts'])==1:
                if a['amounts']!=b['amounts']:
                    offer('transaction check', [a,b], 7)
            if {'draft','final'}<=set(a['versions']+b['versions']) and a['versions']!=b['versions']:
                offer('version comparison',[a,b],4)
            if ('official' in a['roles'] and 'contemporaneous' in b['roles'] or
                'official' in b['roles'] and 'contemporaneous' in a['roles']):
                offer('official account check',[a,b],5)
    for row in queue.values():
        row['claims'] = list(row['claims'].values())
        row['revision'] = digest(canonical(row['claims']))
    return sorted(queue.values(), key=lambda r:(-r['score'],r['id'])), len(duplicates)


def disposition(row, decisions):
    # Private review files are outside the checkout and separate from the
    # generated queue. They are advisory, not proof of reviewer identity. A decision never writes to the public comparison set.
    path = decisions/(row['revision']+'.json')
    if not path.is_file() or path.is_symlink():
        return 'unreviewed'
    try:
        d=json.loads(path.read_bytes())
        if not (d['id']==row['id'] and d['revision']==row['revision'] and
                d['reviewer'] in ('ren','editor') and d['author'] in ('codex','grok','ren','editor')
                and d['reviewer']!=d['author'] and d['privacy_checked'] is True
                and d['corrections_checked'] is True and d['source_pages_checked'] is True
                and sorted(d['documents'])==row['documents']):
            return 'hold'
        kind=d['classification']
        if kind=='dismissed':
            return kind
        verdict=classify(kind, independent=True,
                         material=d.get('same_scope') is True and d.get('materially_incompatible') is True,
                         supported=len(row['documents'])>=2 and d.get('independent_support') is True,
                         unavailable=d.get('referenced_unavailable') is True)
        return verdict if verdict==kind else 'hold'
    except (KeyError,ValueError,TypeError):
        return 'hold'


def policy():
    js = """
import {ASK_EXCLUDED_PUBLIC_IDS as blocked} from './content/ask-research-navigation.mjs';

import {ATLAS_BUNDLED_PUBLICATION as atlas} from './content/atlas-bundled-publication.mjs';
import {evidence} from './content/evidence-v4.mjs';
const cards=evidence(atlas,()=>false);
console.log(JSON.stringify({blocked,cards:cards.map(c=>({docs:[c.support[0],c.comparison[0]].filter(Boolean),url:c.url,date:c.date,summary:c.support[1]+' '+c.comparison[1]}))}));
"""
    result=json.loads(subprocess.check_output(['node','--input-type=module','-e',js],cwd=ROOT))
    for card in result['cards']:
        card['amounts']=dollars(card.pop('summary'))
    return result


def run(state, shared=None):
    raw = (ROOT/'atlas/data.json').read_bytes()
    atlas = json.loads(raw)
    if shared is None:
        shared = json.loads((ROOT/'content/atlas-shared-records.json').read_bytes())
    rules = policy()
    denied = set(rules['blocked']) | {d for k,v in atlas.items() if k.startswith('privacy_minimized') for d in v}
    for name in ['GAH_ASK_WITHDRAWN_PUBLICATIONS','GAH_ASK_WITHDRAWN_SOURCES']:
        controls = json.loads(os.environ.get(name,'[]'))
        if not isinstance(controls,list) or not all(isinstance(v,str) for v in controls):
            raise ValueError('invalid withdrawal list')
        denied.update(controls)
        denied.update(doc for value in controls for doc in ID.findall(value))
    version = digest(canonical([digest(Path(__file__).read_bytes()),sorted(denied),
                                digest((ROOT/'scripts/build_editorial_passages_012.py').read_bytes())]))
    target = state/'comparison.json'
    prior = json.loads(target.read_bytes()) if target.exists() else {}
    cache = prior.get('sources',{}) if prior.get('version')==version else {}
    sources = {}
    reused = 0

    def index(url,sha,allowed,blocks):
        nonlocal reused
        if url in denied:
            return
        if cache.get(url,{}).get('sha')==sha:
            sources[url]=cache[url]
            reused+=1
        else:
            lines=blocks()
            sources[url]=dict(sha=sha,claims=extract(lines,allowed-denied,denied))

    refs = Counter()
    members = memberships(atlas)
    for story in atlas['stories']:
        sid=story['id']
        for ref in story['anchors']:
            refs.update(ID.findall(ref))
        if not {BASE+'/atlas/',BASE+'/atlas',BASE+'/atlas/data.json'} & denied:
            index(BASE+'/atlas/#story-'+sid.lower(),digest(canonical(story)),
                  {d for d,ids in members.items() if sid in ids},
                  lambda:re.split(r'\n\s*\n|\n(?=(?:[-*] |EFTA[0-9]|\*\*|#{1,5} ))',story['entry_markdown']))
    allowed = set(members)
    for article in rows()[0]:
        url=article['url']
        def blocks():
            data=(ROOT/(urlsplit(url).path.lstrip('/')+'.html')).read_bytes()
            if digest(data)!=article['source_sha256']:
                raise ValueError('stale article')
            body=Article()
            body.links=set()
            body.feed(data.decode())
            body.close()
            body.flush()
            if body.main_count!=1:
                raise ValueError('ambiguous article')
            linked.update(body.links)
            return body.blocks
        linked=set()
        index(url,article['source_sha256'],linked,blocks)
    queue,duplicates=compare(sources,rules['cards'])
    for candidate in queue:
        candidate['records']=[dict(id=d,lookup=BASE+'/search?q='+d,
                                   shared_stories=shared['records'].get(d,[]))
                              for d in candidate['documents']]
        candidate['score']+=min(4,sum(len(r['shared_stories']) for r in candidate['records']))
        candidate['status']=disposition(candidate,state/'reviews')
    queue.sort(key=lambda r:(-r['score'],r['id']))
    leads=[]
    for lead in rank(atlas,shared):
        url=BASE+'/atlas/#story-'+lead['story'].lower()
        if url in sources:
            matched=[r['id'] for r in queue if any(c['source']==url for c in r['claims'])]
            findings=sources[url]['claims']
            checks={k:sum(k in c['cues'] for c in findings) for k in lead['checks']}
            leads.append(dict(lead,claims=len(findings),matches=matched,source=url,
                              cue_hits=checks,triage='candidate' if matched else 'insufficient linked evidence'))
    claims=[c for s in sources.values() for c in s['claims']]
    counts=dict(stories=len(atlas['stories']),references=sum(len(s['anchors']) for s in atlas['stories']),
                unique_anchor_ids=len(refs),eligible_ids=len(allowed-denied),
                non_id_references=sum(not ID.search(ref) for s in atlas['stories'] for ref in s['anchors']),
                articles=sum('#story-' not in u for u in sources),claims=len(claims),
                editorial_claims=sum(len(s['claims']) for u,s in sources.items() if '#story-' not in u),
                stories_with_claims=sum(bool(s['claims']) for u,s in sources.items() if '#story-' in u),
                claim_documents=len({i for c in claims for i in c['ids']}),leads=len(leads),
                leads_matched=sum(bool(l['matches']) for l in leads),duplicates=duplicates,
                candidates=len(queue),reviews=dict(Counter(r['status'] for r in queue)),reasons=dict(Counter(r['reason'] for r in queue)))
    save(target,dict(version=version,edition=digest(raw),shared=digest(canonical(shared)),sources=sources,queue=queue,leads=leads,counts=counts))
    return dict(counts,reused=reused)


def refresh(state,shared=None):
    state=state.resolve()
    if state==ROOT or ROOT in state.parents or state in ROOT.parents:
        raise ValueError('private state required')
    state.mkdir(mode=0o700,parents=True,exist_ok=True)
    if any((state/f).is_symlink() for f in ('comparison.json','compare.lock','reviews')):
        raise ValueError('no state symlinks')
    if state.stat().st_mode & 0o077:
        raise ValueError('owner-only directory required')
    with (state/'compare.lock').open('a') as f:
        fcntl.flock(f,fcntl.LOCK_EX)
        return run(state,shared)


if __name__=='__main__':
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('state',type=Path)
    os.umask(0o077)
    print(json.dumps(refresh(parser.parse_args().state),sort_keys=True))
