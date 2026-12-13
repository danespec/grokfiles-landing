"""Run beside gah_reconcile.py and report_cloudflare_crawlers.py. Only fixed categories leave the collector."""
import datetime as dt
import collections,fcntl,json,os,pathlib,sqlite3,subprocess,sys,time
import gah_reconcile as g
from report_cloudflare_crawlers import post

def collect(c,token,start,end):
    stamp=lambda n:dt.datetime.fromtimestamp(n,dt.timezone.utc).strftime('%Y-%m-%dT%H:%M:%SZ')
    groups=collections.defaultdict(collections.Counter)
    if c.get('browser_property')!='legacy':raise RuntimeError('shared property not selected')
    for row in g.web(c,token,stamp(start),stamp(end),c['legacy_site_tag']):
        d=row['dimensions']
        if d['bot']!=0 or d['requestHost'] not in g.HOSTS:continue
        hour=int(dt.datetime.fromisoformat(d['datetimeHour'].replace('Z','+00:00')).timestamp())
        if not start<=hour<end or hour%3600:raise ValueError('invalid hour')
        site='wiki' if d['requestHost']==g.HOSTS[2] else 'main'
        groups[hour][site,g.referral(d.get('refererHost'))]+=int(row['count'])
    return groups

def main():
    os.umask(0o077)
    config,adminfile,state=sys.argv[1:4]
    dry='--check' in sys.argv
    c=json.loads(pathlib.Path(config).read_text())
    token=json.loads(subprocess.check_output([os.environ['WRANGLER'],'auth','token','--json'],stderr=subprocess.DEVNULL))['token']
    lock=open(state+'.lock','a')
    fcntl.flock(lock,fcntl.LOCK_EX|fcntl.LOCK_NB)
    now=int(time.time())
    start=((now-68*3600)//3600+1)*3600
    end=(now-3600)//3600*3600
    groups=collect(c,token,start,end)
    if dry:
        print('eligible loads',sum(sum(g.values()) for g in groups.values()),'hours',len(groups))
        return
    db=sqlite3.connect(state)
    db.execute('create table if not exists reports(hour integer primary key, payload text, status text)')
    admin=pathlib.Path(adminfile).read_text().strip()
    for hour,counts in sorted(groups.items()):
        rows=[[site,src,n] for (site,src),n in sorted(counts.items()) if n>0]
        data=json.dumps(rows)
        old=db.execute('select payload,status from reports where hour=?',(hour,)).fetchone()
        if old:
            if old!=(data,'sent'):print('review changed or pending hour',hour,old[1])
            continue
        with db:db.execute("insert into reports values(?,?,'pending')",(hour,data))
        reply=post('https://grokarchivehub.com/api/ops/crawler-report',admin,{'hour':hour,'kind':'browser','rows':rows})
        if not reply.get('ok'):raise RuntimeError('review pending response')
        with db:db.execute("update reports set status='sent' where hour=?",(hour,))
        print('sent',hour,len(rows),sum(counts.values()),flush=True)
if __name__=='__main__':main()
