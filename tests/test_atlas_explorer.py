"""Local browser smoke test. Requires Python Playwright and Chromium."""
import json
import shutil
import subprocess
from pathlib import Path
from playwright.sync_api import sync_playwright, expect

ROOT = Path(__file__).resolve().parents[1]
GRAPH = subprocess.check_output(['node', '--input-type=module', '-e', """
import worker from './_worker.js';
import fs from 'node:fs';
const env = {GAH_STAGING:'true',GAH_AGENT_METRICS_SAMPLE_RATE:'0',
  GAH_SEC_RATE_LIMITER:{idFromName:x=>x,get:()=>({fetch:async()=>Response.json({limited:false})})},
  ASSETS:{fetch:async()=>Response.json(JSON.parse(fs.readFileSync('atlas/agent-catalog.json')))}};
const r = await worker.fetch(new Request('https://grokarchivehub.com/api/v1/atlas/graph'),env);
if (!r.ok) throw Error(r.status);
process.stdout.write(await r.text());
"""], cwd=ROOT)
data = json.loads(GRAPH)


def exercise(browser, width):
    page = browser.new_page(viewport={'width': width, 'height': 800}, reduced_motion='reduce')
    page.set_default_timeout(5000)
    errors = []
    page.on('pageerror', lambda error: errors.append(str(error)))
    calls = []
    def serve(route):
        path = route.request.url.removeprefix('https://grokarchivehub.com').split('?')[0]
        if path == '/atlas/':
            route.fulfill(path=ROOT/'atlas/prepared-reader.html')
        elif path in ('/frontdoor/atlas-v386.js', '/frontdoor/atlas-v386.css'):
            route.fulfill(path=ROOT/path[1:])
        elif path == '/api/v1/atlas/graph':
            calls.append(path)
            route.fulfill(json=dict(data, published_data_sha256='expired') if len(calls)==1 else data)
        else:
            route.abort()
    page.route('**/*', serve)
    page.goto('https://grokarchivehub.com/atlas/')
    view = page.locator('#atlas-view')
    year = page.locator('#atlas-year')
    search = page.locator('#atlas-search')
    network = page.locator('#atlas-network')
    assert not errors, errors
    view.select_option('time')
    expect(page.locator('.atlas-span:visible')).to_have_count(85)
    year.select_option('2019')
    page.locator('#atlas-tier').select_option('confirmed')
    hits = page.locator('.story-index li:visible')
    assert 0 < hits.count() < 30
    assert not calls
    view.select_option('graph')
    network.get_by_text('Retry').click()
    expect(network.locator('.atlas-record')).not_to_have_count(0)
    assert year.input_value() == '2019'
    page.locator('#atlas-reset').click()
    expect(network.locator('.atlas-record')).to_have_count(len(data['document_nodes']))
    expect(network.locator('li')).to_have_count(len(data['edges']))
    assert page.evaluate("document.documentElement.scrollWidth <= innerWidth")
    for record in ['EFTA00039025', 'EFTA00039660']:
        network.get_by_text('Trace '+record).click()
        expect(network.locator('.atlas-record')).to_have_count(1)
        expect(network.locator('li')).to_have_count(1)
        expect(network.locator('a[href="#story-4"]')).to_have_count(1)
        page.locator('#atlas-reset').click()
    network.get_by_text('Trace EFTA00039416').click()
    expect(network.locator('li')).to_have_count(2)
    expect(network.get_by_text('Read investigation')).to_have_attribute('href',
        'https://grokarchivehub.com/investigations/ch0080-video-file-windows')
    view.select_option('time')
    expect(hits).to_have_count(2)
    search.fill("EFTA-00039416")
    expect(hits).to_have_count(2)
    view.select_option('graph')
    expect(network.locator('.atlas-record')).to_have_count(1)
    expect(network.locator('li')).to_have_count(2)
    network.locator('a[href="#story-24"]').click()
    expect(page.locator('#story-24')).to_have_attribute('open','')
    page.locator('#story-24').get_by_text('Trace EFTA00039416',exact=True).press('Enter')
    expect(search).to_be_focused()
    search.fill('no-such-query-xyz')
    expect(network.locator('li')).to_have_count(0)
    assert len(calls) == 2 and not errors, errors
    page.locator('#atlas-reset').click()
    shared = page.locator('#shared-records')
    view.select_option('shared')
    expect(shared.locator('.atlas-record')).to_have_count(87)
    expect(shared.locator('li')).to_have_count(181)
    expect(shared.get_by_text("DS9 archive copy",exact=False)).to_have_count(23)
    assert page.evaluate('document.documentElement.scrollWidth<=innerWidth')
    shared.get_by_text('Trace EFTA00080250').click()
    expect(shared.locator('.atlas-record')).to_have_count(1)
    expect(shared.locator('li')).to_have_count(4)
    search.fill('EFTA-00039416')
    expect(shared.locator('li')).to_have_count(2)
    shared.locator('a[href="#story-24"]').click()
    expect(page.locator('#story-24')).to_have_attribute('open','')
    page.locator('#atlas-reset').click()
    expect(shared.locator('.atlas-record')).to_have_count(87)
    assert not errors, errors
    fold = shared.get_by_role('button', name='Collapse EFTA00080250')
    fold.click()
    expect(shared.locator('li:visible')).to_have_count(177)
    page.get_by_text('Zoom in',exact=True).click()
    page.get_by_text('Pan right',exact=True).click()
    assert shared.evaluate('e=>e.scrollLeft>0')
    page.get_by_text('Share view',exact=True).click()
    assert 'fold=EFTA00080250' in page.url
    page.reload()
    expect(shared.locator('li:visible')).to_have_count(177)
    page.get_by_text('Reset zoom').click()
    view.select_option('time')
    year.select_option('2019')
    page.locator('#atlas-until').select_option('2020')
    page.locator('#atlas-compare').select_option('4')
    expect(page.locator('.atlas-notes')).to_contain_text('Shared citation EFTA00039416')
    page.get_by_text('10 Mar 2020 · Discovery letter',exact=False).click()
    expect(shared.locator('li')).to_have_count(2)
    page.close()


if __name__ == '__main__':
    with sync_playwright() as p:
        browser = p.chromium.launch(executable_path=shutil.which('chromium'))
        for width in [360, 1280]:
            exercise(browser, width)
        browser.close()
        print('PASS mobile and desktop Atlas explorer')
