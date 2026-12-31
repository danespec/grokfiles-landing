"""Incremental admission of independently approved, already published DS9 overlaps.

Run outside the worker. Source packets and decisions stay outside the checkout.
The only release input produced is a candidate for the shared-record renderer.
"""
import argparse
import fcntl
import json
import os
from pathlib import Path
import re
import subprocess
import tempfile
import zlib

from atlas_publication_pipeline import canonical, digest, require

PREFIX = ('https://archive.org/download/epstein_library_transparency_act_hr_4405_dataset9_202602/'
          'DataSet%209.zip/DataSet%209/')
ID = re.compile(r'\bEFTA[0-9]{8}\b')


def unique(pairs):
    value = dict(pairs)
    require(len(value) == len(pairs), 'duplicate_key')
    return value


def load(raw):
    return json.loads(raw, object_pairs_hook=unique)


def save(path, obj):
    raw = canonical(obj)
    if path.exists() and path.read_bytes() == raw:
        return
    with tempfile.NamedTemporaryFile(dir=path.parent, delete=False) as tmp:
        tmp.write(raw)
        tmp.flush()
        os.fsync(tmp.fileno())
    os.replace(tmp.name, path)


def validate_pdf(folder, doc, row):
    require(row['source'] == PREFIX+doc+'.pdf' and row['ds'] == ['9'], 'provenance')
    require(all(row[k] is True for k in ('inside', 'stamp', 'zip_verified')), 'archive_review')
    path = folder/(doc+'.pdf')
    require(not path.is_symlink() and path.is_file(), 'missing_pdf')
    require(path.stat().st_size == row['bytes'] <= 256*1024*1024, 'length')
    raw = path.read_bytes()
    require(digest(raw) == row['sha256'] and zlib.crc32(raw) == row['crc'], 'fingerprint')
    # Extract from the exact bytes checked above and never emit page contents.
    page = subprocess.run(['pdftotext', '-f', '1', '-l', '1', '-', '-'], input=raw,
                          stdout=subprocess.PIPE, stderr=subprocess.DEVNULL, timeout=30, check=True)
    require(re.search(rb'(?<![A-Z0-9])'+doc.encode()+rb'(?![0-9])', page.stdout), 'page_stamp')


def memberships(atlas):
    blocked = {i for k, v in atlas.items() if k.startswith('privacy_minimized') for i in v}
    result = {}
    for story in atlas['stories']:
        ids = set(ID.findall(' '.join(story['anchors']))) & set(ID.findall(story['entry_markdown']))
        for doc in ids - blocked:
            result.setdefault(doc, set()).add(story['id'])
    return result


def check(doc, ids, members):
    require(ID.fullmatch(doc) and isinstance(ids, list) and len(ids) >= 2 and
            len(ids) == len(set(ids)) and set(ids) == members.get(doc), 'membership_or_privacy')


def scan(root, inbox, approvals, state):
    raw = (root/'atlas/data.json').read_bytes()
    manifest = (root/'content/atlas-shared-records.json').read_bytes()
    atlas, base = load(raw), load(manifest)
    members = memberships(atlas)
    require(base['edition'] == atlas['version'], 'edition')
    for doc, ids in base['records'].items():
        check(doc, ids, members)
    baseline = {'atlas': digest(raw), 'shared': digest(manifest)}
    candidate = load(manifest)
    report = dict(baseline, admitted=0, duplicates=0, quarantine=[], batches=0)
    prior = {}
    # A finished recovery has crc.json. A first-pass reply alone never qualifies.
    for path in sorted(inbox.glob('*/crc.json')):
        try:
            require(not path.is_symlink() and not path.parent.is_symlink(), 'path')
            packet = path.read_bytes()
            fingerprint = digest(packet)
            decision = approvals/(fingerprint+'.json')
            require(decision.is_file() and not decision.is_symlink(), 'independent_review_required')
            approval = load(decision.read_bytes())
            require(approval == dict(baseline, batch=fingerprint, decision='approved',
                                     scope='archived_citation_only', privacy='approved',
                                     corrections='checked', redactions='preserved'), 'stale_review')
            records = load(packet)
            require(0 < len(records) <= 500, 'size')
            # Fail the entire batch closed on any ambiguous or partial membership.
            for doc, row in records.items():
                check(doc, row['ids'], members)
                validate_pdf(path.parent, doc, row)
                require(prior.get(doc, row['sha256']) == row['sha256'], 'conflicting_copy')
            report['batches'] += 1
            for doc, row in records.items():
                prior[doc] = row['sha256']
                if doc in candidate['records']:
                    report['duplicates'] += 1
                else:
                    candidate['records'][doc] = sorted(row['ids'])
                    candidate['archive_ds9'].append(doc)
                    report['admitted'] += 1
        except (ValueError, KeyError, TypeError, AttributeError, OSError, subprocess.SubprocessError) as exc:
            reason = str(exc) if type(exc) is ValueError and re.fullmatch('[a-z_]+', str(exc)) else 'validation_failed'
            report['quarantine'].append({'batch': digest(path.parent.name.encode()), 'reason': reason})
    if report['quarantine']:
        report['admitted'] = 0
        candidate = base
    # One atomic snapshot. A quarantined run never leaves a stale publishable candidate.
    save(state/'result.json', {'report': report, 'candidate': candidate if not report['quarantine'] else None})
    return report


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    for arg in ['inbox', 'approvals', 'state']:
        parser.add_argument(arg, type=Path)
    args = parser.parse_args()
    root = Path(__file__).resolve().parents[1]
    paths = [p.resolve() for p in (args.inbox, args.approvals, args.state)]
    for p in paths:
        require(p != root and root not in p.parents, 'private_path_required')
        require(all(p not in q.parents for q in paths), 'separate_directories_required')
    require(len(set(paths)) == 3 and all(p.is_dir() for p in paths[:2]), 'directories')
    os.umask(0o077)
    args.state.mkdir(mode=0o700, exist_ok=True)
    with (args.state/'lock').open('a') as lock:
        fcntl.flock(lock, fcntl.LOCK_EX | fcntl.LOCK_NB)
        result = scan(root,*paths)
        # Re-evaluate admitted overlaps only. Never read or modify the live DS9 queue.
        if result['admitted'] and not result['quarantine']:
            from compare_archive import refresh
            refresh(args.state/'comparisons',load((args.state/'result.json').read_bytes())['candidate'])
        print(json.dumps({k:result[k] for k in ('batches','admitted','duplicates')},
                         sort_keys=True), 'quarantined', len(result['quarantine']))
        raise SystemExit(1 if result['quarantine'] else 0)
