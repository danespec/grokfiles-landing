"""Synthetic controls, followed by two read-only passes on the current edition."""
import json
import os
from pathlib import Path
import sys
from tempfile import TemporaryDirectory
sys.path.insert(0,'scripts')
from compare_archive import compare, extract, disposition, refresh, dates, dollars, Article

a,b='EFTA12345678','EFTA87654321'
def source(line):
    return dict(sha='0'*64,claims=extract([line],{a,b},set()))

def pair(left,right):
    return compare({'a':source(left),'b':source(right)},[])[0]

assert dates('May 3, 2008 or 2008-05-03 or 2008-02-31')==['2008-05-03']
assert dollars('$300k or $300,000.00')==['300000.00']
assert not any(c['missing'] for c in source(a+' supplies the reply missing from the first survey.')['claims'])
assert not source(a+' withdrawn, missing exhibit')['claims']
assert not source(a+' witness interview on 2008-05-03')['claims']
assert not extract([a+' missing attachment'],{a},{a})
assert not extract([a+' missing attachment'],{b},set())
article=Article()
article.links=set()
article.feed('<main><nav><p>missing exhibit</p></nav><p hidden>missing attachment</p><p>confidential missing attachment</p></main>')
assert not article.blocks
left=a+' filed on 2008-05-03'
assert not pair(left,left)
assert not pair(left,a+' signed on 2008-05-04')
assert not pair(left,b+' filed on 2008-05-04')
row,=pair(left,a+' filed on 2008-05-04')
assert row['reason']=='dates differ' and row['status']=='unreviewed'
assert pair(a+' stated delivery on 2008-05-03',b+' denied delivery on 2008-05-03')[0]['reason']=='reported accounts'
assert pair(a+' official report filed 2008-05-03',b+' contemporaneous email filed 2008-05-03')[0]['reason']=='official account check'
assert pair(a+' original draft dated 2008-05-03',b+' revised final dated 2008-05-03')[0]['reason']=='version comparison'
payment=a+' transfer on 2008-05-03 of $50'
other=b+' transfer on 2008-05-03 of $100'
assert pair(payment,other)[0]['reason']=='transaction check'
assert not pair(payment,other.replace('05-03','05-04'))
assert not compare({'a':source(payment),'b':source(other)},[dict(docs=[a,b],amounts=[])])[0]
gap,=pair(a+' missing attachment',a+' missing attachment')
assert gap['reason']=='missing' and len(gap['claims'])==2
with TemporaryDirectory() as directory:
    state=Path(directory)
    d=dict(id=row['id'],revision=row['revision'],reviewer='codex',author='codex',
           classification='Contradiction',documents=[a],privacy_checked=True,
           corrections_checked=True,source_pages_checked=True,same_scope=True)
    def review():
        (state/(row['revision']+'.json')).write_text(json.dumps(d))
        return disposition(row,state)
    assert review()=='hold'
    d['reviewer']='ren'
    assert review()=='hold'
    d['materially_incompatible']=True
    assert review()=='Contradiction'
    d['classification']='Corroborated'
    assert review()=='hold'
    d['revision']='stale'
    assert review()=='hold'
    before=refresh(state)
    data=(state/'comparison.json').read_bytes()
    again=refresh(state)
    assert again['reused']==before['articles']+before['stories']
    assert (state/'comparison.json').read_bytes()==data
    assert before['stories']>=85 and before['references']>=4083
    assert b'entry_markdown' not in data and b'"text":' not in data
    os.environ['GAH_ASK_WITHDRAWN_PUBLICATIONS']='["https://grokarchivehub.com/atlas/"]'
    assert refresh(state)['stories_with_claims']==0
print('PASS comparison, source scope, review holds, withdrawal and incremental replay')
