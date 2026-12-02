"""Check reachability and exact one-to-one coverage against the release registry."""
import json
import re
from collections import Counter
from pathlib import Path

root = Path(__file__).resolve().parents[1]
expected = json.loads((root/'backend/wiki-efta-open-20261120/efta-index-eligible.json').read_text())['ids']
directory = (root/'archive/records.html').read_text()
ranges = re.findall(r'href="https://grokarchivehub.com/archive/records/(efta\d{8})"', directory)
assert len(ranges) == len(set(ranges))
links = []
for slug in ranges:
    page = (root/'archive/records'/(slug+'.html')).read_text()
    links.extend(re.findall(r'href="https://wiki.grokarchivehub.com/archive/(EFTA\d{8})"', page))
assert Counter(links) == Counter(expected)
print(f'{len(ranges)} reachable ranges, {len(links)} admitted records')
