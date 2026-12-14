"""Prepare a local copy of the deployed gateway with verified archive navigation."""
import json
import sys
from pathlib import Path

root = Path(__file__).resolve().parent
source, output = map(Path, sys.argv[1:])
text = source.read_text()
ids = sorted(json.loads((root / 'efta-index-eligible.json').read_text())['ids'])
datasets = json.loads((root / 'verified-datasets.json').read_text())
assert set(datasets) <= set(ids)
assert all(values in ([9], [10], [11]) for values in datasets.values())
for start in range(0, len(ids), 100):
    page = root.parents[1] / 'archive/records' / (ids[start].lower() + '.html')
    html = page.read_text()
    assert all(f'id="{key}"' in html for key in ids[start:start + 100])
module = (root / 'record-navigation.mjs').read_text()
setup = module + '\nconst publishedNavigation = buildRecordNavigation(EFTA_SEARCH_INDEX_IDS, ' + json.dumps(datasets, separators=(',', ':')) + ');\n'

def change(old, new):
    global text
    if text.count(old) != 1:
        raise ValueError('Unexpected gateway template at ' + old[:65])
    text = text.replace(old, new)

signature = 'function archivePageHtmlV1(id, profile) {'
change(signature, setup + signature)
change('  const description = (bankSeo && bankSeo.description) || archiveDescription',
       '  const record = archiveEftaIndexEligibleV1(profile) ? publishedNavigation(profile) : null;\n'
       '  const description = (bankSeo && bankSeo.description) || record?.description || archiveDescription')
change('const pageTitle = (bankSeo && bankSeo.title) || ', 'const pageTitle = (bankSeo && bankSeo.title) || record?.title || ')
change("    archiveEvidenceDossierHtmlV2(profile, accessLinks, excerptSection),",
       "    record ? excerptSection : '',\n"
       "    archiveEvidenceDossierHtmlV2(profile, accessLinks, record ? '' : excerptSection),\n"
       "    record ? record.nav : '',")
change("    ['Source provenance note', archiveDisplayProvenanceV1(profile)],",
       "    ...(archiveDisplayProvenanceV1(profile) === archiveFileDetailV1(profile) ? [] : [['Source provenance note', archiveDisplayProvenanceV1(profile)]]),")
with output.open('x') as handle:
    handle.write(text)
