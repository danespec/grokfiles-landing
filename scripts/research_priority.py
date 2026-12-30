"""Read-only lead scoring. Run beside the private DS9 scanner, outside web output."""
from collections import Counter
import hashlib
import json
from pathlib import Path
import re
import sys
from admit_ds9 import memberships, save

# Cue words flag passages for a reader, never the truth of a statement.
CUES = {
    'missing_attachment': r'attachment.{0,45}(?:missing|absent|not (?:included|attached|supplied|located))|missing attachment',
    'citation_check': r'unresolved citation|citation.{0,18}(?:unverified|missing)|not (?:located|retrieved|recovered)',
    'chronology_gap': r'gap (?:in|between|of)|missing (?:day|month|year)|disputed timeline',
    'date_check': r'date discrepancy|conflicting dates|wrong date|dates? (?:differ|conflict)',
    'account_check': r'contradict|inconsistent|conflicting (?:accounts|statements)|account discrepancy',
    'version_check': r'draft.{0,90}(?:filed|final|version)|(?:revised|earlier|second) (?:copy|version)',
    'financial_check': r'(?:credit|debit|statement|transfer).{0,120}(?:discrepancy|mismatch|reconcil|differs)',
    'open_verification': r'unverified|cannot (?:verify|determine|establish)|remains (?:unknown|open|unresolved)',
}
WEIGHT = dict(missing_attachment=5, citation_check=6, chronology_gap=3, date_check=3,
              account_check=3, version_check=2, financial_check=4, open_verification=2)


def rank(atlas, shared, previous=None, occupied=()):
    sources = memberships(atlas)
    cross = Counter(s for group in shared['records'].values() for s in group)
    prior = memberships(previous) if previous else sources
    new = {s for d in sources.keys()-prior.keys() for s in sources[d]}
    queue = {}
    seen = set()
    for story in atlas['stories']:
        sid = story['id']
        if not re.fullmatch(r'P?[1-9][0-9]?', sid) or sid in seen:
            raise ValueError('invalid or duplicate story')
        seen.add(sid)
        if sid in occupied:
            continue
        cues = [key for key, pattern in CUES.items() if re.search(pattern, story['entry_markdown'], re.I)]
        if not cues and sid not in new:
            continue
        score = sum(WEIGHT[k] for k in cues) + min(4, cross[sid]) + 5*(sid in new)
        queue[sid] = dict(story=sid, score=score, checks=cues, shared=cross[sid],
                          newly_cited=sid in new, status='unreviewed')
    return sorted(queue.values(), key=lambda row: (-row['score'], row['story']))


def refresh(root, state):
    raw = (root/'atlas/data.json').read_bytes()
    atlas = json.loads(raw)
    shared = json.loads((root/'content/atlas-shared-records.json').read_bytes())
    prior = state/'previous-publication.json'
    excluded = state/'occupied-stories.json'
    queue = rank(atlas, shared, json.loads(prior.read_bytes()) if prior.exists() else None,
                 json.loads(excluded.read_bytes()) if excluded.exists() else ())
    result = state/'result.json'
    report = json.loads(result.read_bytes())['report'] if result.exists() else {}
    blocked = len(report.get('quarantine', []))
    save(state/'priorities.json', dict(publication=hashlib.sha256(raw).hexdigest(),
         blocked_batches=blocked, recovery_review=bool(blocked), queue=queue))
    print('Unreviewed story leads', len(queue), 'quarantine holds', blocked)


if __name__ == '__main__':
    refresh(Path(sys.argv[1]), Path(sys.argv[2]))
