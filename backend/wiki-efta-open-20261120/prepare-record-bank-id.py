"""Display the canonical public document ID on approved banking pages only."""
from pathlib import Path
import sys

source, output = map(Path, sys.argv[1:])
text = source.read_text()
changes = [
    ('  const pageTitle = (bankSeo && bankSeo.title) || record?.title || ',
     '''  // publishedNavigation returns a record only for exact, approved manifest IDs.
  const publicBankTitle = record && bankRec ? profile.clean + ' · Banking source record' : '';
  const pageTitle = publicBankTitle || (bankSeo && bankSeo.title) || record?.title || '''),
    ('<h1>${escapeHtml(bankRec && bankRec.document_title ? bankRec.document_title : (profile.clean + \' Archive Record\'))}</h1>',
     '<h1>${escapeHtml(publicBankTitle || (bankRec && bankRec.document_title ? bankRec.document_title : (profile.clean + \' Archive Record\')))}</h1>'),
]
for before, after in changes:
    if text.count(before) != 1:
        raise ValueError('Gateway template differs or patch already applied')
    text = text.replace(before, after)
with output.open('x') as handle:
    handle.write(text)
