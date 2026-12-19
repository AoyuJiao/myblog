import hashlib,json,re,urllib.request as net,urllib.parse as url,xml.etree.ElementTree as xml
from pathlib import Path
from datetime import datetime,timezone,timedelta
root=Path('/var/www/learnfocus/current').resolve()
state=Path('/var/lib/lf-indexpush')
host='learnfocus.cn'
base='https://'+host
key='095f68d472de4bfb804ffec0b43e392b'
class NoRedirect(net.HTTPRedirectHandler):
    def redirect_request(self,*args):return None
client=net.build_opener(NoRedirect)
def request(endpoint,data=None,kind='application/json'):
    with client.open(net.Request(endpoint,data=data,headers={'Content-Type':kind}),timeout=25) as r:return r.status,r.read(65536)
def save(p,obj):
    tmp=p.with_suffix('.tmp');tmp.write_text(json.dumps(obj));tmp.replace(p)
current={}
for loc in xml.parse(root/'sitemap.xml').iterfind('.//{*}loc'):
    if not loc.text.startswith(base+'/'):continue
    path=url.unquote(url.urlsplit(loc.text).path)
    if not re.fullmatch(r'/(?:((posts|scripts)/)([^/]+/)?)?',path) or '..' in path:continue
    page=(root/path.strip('/')/'index.html').read_bytes()
    current[url.quote(path)]=hashlib.sha256(page).hexdigest()
if '/' not in current or len(current)<3:raise RuntimeError('invalid sitemap')
def push(name):
    p=state/(name+'.json');db=json.loads(p.read_text()) if p.exists() else {}
    seen=db.get('seen',{});items=[k for k,v in current.items() if seen.get(k)!=v]
    if name=='bing':
        items+=sorted(seen.keys()-current.keys());items=items[:10000]
        if not items:return
        if (root/(key+'.txt')).read_text().strip()!=key:return print('waiting for public key')
        payload=dict(host=host,key=key,urlList=[base+k for k in items])
        status,_=request('https://api.indexnow.org/indexnow',json.dumps(payload).encode())
        if status not in (200,202):raise RuntimeError()
        print('IndexNow HTTP',status,'URLs',len(items))
    else:
        if not items:return
        cfg=Path('/etc/lf-indexpush/baidu.json')
        if not cfg.exists():return print('Baidu not configured')
        c=json.loads(cfg.read_text());site=c['site'].rstrip('/')
        if site not in (base,'https://www.learnfocus.cn'):raise ValueError()
        day=str(datetime.now(timezone(timedelta(hours=8))).date())
        if db.get('day')==day and db.get('remain')==0:return
        endpoint='https://data.zz.baidu.com/urls?'+url.urlencode(dict(site=site,token=c['token']))
        for k in sorted(items,key=lambda k:k.count('/'),reverse=True):
            status,raw=request(endpoint,(site+k).encode(),'text/plain');result=json.loads(raw)
            if result.get('success')!=1:raise RuntimeError()
            seen[k]=current[k];db.update(day=day,remain=result.get('remain'),seen=seen);save(p,db)
            print('Baidu accepted',k,'remaining',db['remain'])
            if db['remain']==0:break
        return
    for k in items:
        if k in current:seen[k]=current[k]
        else:seen.pop(k,None)
    save(p,dict(seen=seen,status=status))
for name in ('bing','baidu'):
    try:push(name)
    except Exception as exc:print(name,'retry later',type(exc).__name__,getattr(exc,'code',''))
