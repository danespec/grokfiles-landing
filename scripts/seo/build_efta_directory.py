"""Build crawlable identifier ranges from the publication admission registry."""
import json
import re
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
REGISTRY = ROOT / 'backend/wiki-efta-open-20261120/efta-index-eligible.json'
OUT = ROOT / 'archive/records'
BASE = 'https://grokarchivehub.com/archive/records'
WIKI = 'https://wiki.grokarchivehub.com/archive/'
ids = sorted(json.loads(REGISTRY.read_text())['ids'])
assert len(ids) == len(set(ids)) and all(re.fullmatch(r'EFTA[0-9]{8}', i) for i in ids)
chunks = [ids[n:n+100] for n in range(0, len(ids), 100)]
OUT.mkdir(exist_ok=True)
pages = {}

def link(url, label):
    return f'<a href="{url}">{label}</a>'

def render(title, url, body):
    crumbs = json.dumps({'@context':'https://schema.org','@type':'BreadcrumbList','itemListElement':[
        {'@type':'ListItem','position':n,'name':name,'item':href}
        for n,(name,href) in enumerate(dict([('Archive','https://grokarchivehub.com/archive'),('EFTA directory',BASE)]+([(title,url)] if url != BASE else [])).items(),1)]})
    return f'''<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>{title} | Grok Archive Hub</title><meta name="description" content="Browse {title} and open individual wiki source records by identifier."><link rel="canonical" href="{url}"><link rel="stylesheet" href="/frontdoor/site.css"><script type="application/ld+json">{crumbs}</script></head><body><main><nav>{link('/archive','Archive')} · {link('/archive/ids','Reviewed dossiers')} · {link('/archive/records','EFTA directory')}</nav><h1>{title}</h1>{body}</main></body></html>\n'''

def page_url(chunk):
    return BASE + '/' + chunk[0].lower()

ranges = []
for n, chunk in enumerate(chunks):
    label = f'{chunk[0]} through {chunk[-1]}'
    ranges.append(link(page_url(chunk),label))
    nav = [link(page_url(chunks[i]), direction) for i,direction in [(n-1,'Previous range'),(n+1,'Next range')] if 0 <= i < len(chunks)]
    items = ''.join('<li>'+link(WIKI+i,i+' source record')+'</li>' for i in chunk)
    pages[OUT/(chunk[0].lower()+'.html')] = render(label,page_url(chunk),'<p>Open a record to inspect its source information and available OCR excerpt.</p><ul>'+items+'</ul><nav>'+' · '.join(nav)+'</nav>')
pages[OUT.with_suffix('.html')] = render('Epstein files archive by EFTA identifier',BASE,f'<p>Browse {len(ids):,} admitted wiki source records by identifier range. An EFTA number identifies a released record. Inclusion alone establishes no finding about anyone named in it.</p><ul>'+''.join('<li>'+r+'</li>' for r in ranges)+'</ul>')
for f, html in pages.items():
    f.write_text(html)
for stale in OUT.glob('efta[0-9]*.html'):
    if stale not in pages:
        stale.unlink()
