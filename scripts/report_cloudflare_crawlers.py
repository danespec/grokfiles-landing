"""Hourly GA4 operational metrics, using the existing private reconciliation config."""
import collections
import fcntl
import datetime as dt
import json
import os
import pathlib
import sqlite3
import subprocess
import sys
import time

HOSTS = ['grokarchivehub.com','www.grokarchivehub.com','wiki.grokarchivehub.com']
NAMES = [('msh-pdfmin/1','msh_pdfmin'),('meta-webindexer','meta_webindexer'),('amzn-searchbot','amazon_search'),('mj12bot','mj12'),('applebot','applebot'),('facebookexternalhit','facebook_preview'),('googlebot','googlebot'),('bingbot','bingbot'),('gptbot','gptbot'),('oai-searchbot','oai_searchbot'),('claudebot','claudebot'),('ccbot','ccbot')]

def route(path):
    if path in ('/pdf-lite','/pdf-lite.html'):return 'pdf_viewer'
    if path=='/api/pdfraw':return 'pdf_source'
    if path=='/':return 'home'
    if path.startswith(('/news/','/investigations/','/dispatches/')):return 'editorial'
    if path.startswith(('/archive/','/receipts/')):return 'archive'
    if path.startswith(('/catalog/','/api/bulk/v1/catalog')):return 'catalog'
    if path.startswith(('/assets/','/frontdoor/','/cdn-cgi/','/__gah-analytics/')):return 'assets'
    if path=='/robots.txt' or 'sitemap' in path.lower():return 'robots_sitemap'
    if path.startswith('/api/'):return 'api'
    return 'other'

def post(url,token,payload):
    result=subprocess.run(['curl','-sS','--max-time','30','--config','-','-H','Content-Type: application/json','--data',json.dumps(payload),'-w','\n%{http_code}',url],input='header = "Authorization: Bearer '+token+'"\n',capture_output=True,text=True,check=True)
    raw,status=result.stdout.rsplit('\n',1)
    if status!='200':raise RuntimeError('HTTP '+status+' from '+url.split('/')[2])
    return json.loads(raw)

def rows_for(start,end):
    stamp=lambda ts:dt.datetime.fromtimestamp(ts,dt.timezone.utc).strftime('%Y-%m-%dT%H:%M:%SZ')
    query='{viewer{zones(filter:{zoneTag:%s}){httpRequestsAdaptiveGroups(limit:5000,filter:{datetime_geq:%s,datetime_lt:%s,clientRequestHTTPHost_in:%s}){count dimensions{userAgent clientRequestHTTPHost clientRequestPath edgeResponseStatus}}}}}'%tuple(map(json.dumps,[cfg['zone_id'],stamp(start),stamp(end),HOSTS]))
    j=post('https://api.cloudflare.com/client/v4/graphql',cf,{'query':query})
    if j.get('errors'):raise RuntimeError('Cloudflare analytics query rejected')
    rows=j['data']['viewer']['zones'][0]['httpRequestsAdaptiveGroups']
    if len(rows)>=5000:
        if end-start<=1:raise RuntimeError('Cloudflare grouping limit')
        mid=(start+end)//2
        yield from rows_for(start,mid)
        yield from rows_for(mid,end)
    else:yield from rows

def prepare(hour):
    totals=collections.Counter()
    for r in rows_for(hour,hour+3600):
        d=r['dimensions'];ua=d['userAgent'].lower()
        name=next((name for token,name in NAMES if token in ua),None)
        if not name and any(x in ua for x in ('bot/','crawler','spider')):name='other_declared_bot'
        if name and 100<=d['edgeResponseStatus']<=599:
            totals[name,'wiki' if d['clientRequestHTTPHost']==HOSTS[-1] else 'main',route(d['clientRequestPath']),d['edgeResponseStatus']]+=r['count']
    return [[*k,n] for k,n in sorted(totals.items()) if n>0]

if __name__=='__main__':
    os.umask(0o077)
    cfg=json.loads(pathlib.Path(sys.argv[1]).read_text())
    cf=json.loads(subprocess.check_output([os.environ['WRANGLER'],'auth','token','--json'],stderr=subprocess.DEVNULL))['token']
    admin=pathlib.Path(sys.argv[2]).read_text().strip()
    lock = open(sys.argv[3]+'.lock','a')
    fcntl.flock(lock, fcntl.LOCK_EX | fcntl.LOCK_NB)
    db=sqlite3.connect(sys.argv[3])
    db.execute('CREATE TABLE IF NOT EXISTS hours(hour INTEGER PRIMARY KEY, rows TEXT, offset INTEGER DEFAULT 0, pending INTEGER DEFAULT 0)')
    latest=((int(time.time())-300)//3600-1)*3600
    last=db.execute('SELECT max(hour) FROM hours').fetchone()[0]
    for hour in range(max(last or latest,latest-67*3600),latest+1,3600):
        state=db.execute('SELECT rows,offset,pending FROM hours WHERE hour=?',(hour,)).fetchone()
        if state is None:
            rows=prepare(hour)
            with db:db.execute('INSERT INTO hours(hour,rows) VALUES(?,?)',(hour,json.dumps(rows)))
            offset=0
        else:
            rows,offset,pending=state;rows=json.loads(rows)
            if pending:
                print('Holding ambiguous batch for reconciliation:',hour,flush=True)
                continue
        while offset<len(rows):
            batch=rows[offset:offset+25]
            with db:db.execute('UPDATE hours SET pending=1 WHERE hour=?',(hour,))
            reply=post('https://grokarchivehub.com/api/ops/crawler-report',admin,{'hour':hour,'rows':batch})
            if not reply.get('ok'):raise RuntimeError('Collector rejected batch')
            offset+=len(batch)
            with db:db.execute('UPDATE hours SET pending=0,offset=? WHERE hour=?',(offset,hour))
        print('hour',hour,'aggregate rows',len(rows),'crawler requests',sum(r[-1] for r in rows),flush=True)
