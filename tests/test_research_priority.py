import sys
sys.path.insert(0,'scripts')
from research_priority import rank


def atlas(doc):
    return {'stories':[dict(id='P1', anchors=[doc], entry_markdown=doc+' missing attachment. Date discrepancy.'),
                       dict(id='2', anchors=[], entry_markdown='No change.')]}


a = atlas('EFTA00000001')
shared = {'records':{}}
assert not rank(a,shared,occupied=['P1'])
row, = rank(a,shared,atlas('EFTA00000002'))
assert row['score']==13 and row['newly_cited'] and row['status']=='unreviewed'
assert 'EFTA' not in str(row) and 'entry_markdown' not in str(row)
assert not rank(a,shared)[0]['newly_cited']
print('PASS prioritization, deduplication, occupied work and output minimization')
