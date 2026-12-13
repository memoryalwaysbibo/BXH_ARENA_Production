"""Create B23.4 staging entries only. No npm, local state files or production writes."""
import subprocess as sp, json, gzip, hashlib, time, sys, urllib.request as u, urllib.error as err
P='bxh-arena-staging'
BASE='https://firebasehosting.googleapis.com/v1beta1/'
S='projects/'+P+'/sites'
REV='62c3284ca3b15e00ee71a1a4bd72b06d3857b7cc'
def require(ok,msg):
    if not ok: raise SystemExit(msg)
def source(path,sha):
    b=sp.check_output(['gh','api','-H','Accept: application/vnd.github.raw+json','repos/memoryalwaysbibo/BXH_ARENA_Production/contents/'+path+'?ref='+REV])
    require(hashlib.sha1(b'blob %d'%len(b)+bytes([0])+b).hexdigest()==sha,'Source mismatch: '+path)
    return b
def api(path,data=None,method=None):
    raw=isinstance(data,bytes)
    if raw:
        require(path.startswith('https://upload-firebasehosting.googleapis.com/upload/sites/'),'Unexpected upload host')
    else:
        path=BASE+path
        if data is not None:data=json.dumps(data).encode()
    headers={'Authorization':'Bearer '+token,'Content-Type':'application/octet-stream' if raw else 'application/json'}
    with u.urlopen(u.Request(path,data,headers,method=method),timeout=60) as r:
        b=r.read()
        return {} if raw else json.loads(b or b'{}')
def empty(site):
    return not api('sites/'+site+'/releases?pageSize=1').get('releases')
def choose(role):
    names=['bxh-'+role,'bxh-'+role+'-staging-835371863784']
    owned={s['name'].split('/')[-1] for s in api(S+'?pageSize=100').get('sites',[])}
    for site in names:
        if site in owned:return site
    for site in names:
        try:
            info=api(S+'?siteId='+site,{})
            require(info['name'].endswith('/sites/'+site),'Site mismatch')
            print('已建立',site)
            return site
        except err.HTTPError as e:
            if e.code!=409:raise
    raise SystemExit('兩個預定名稱均已被使用，已停止。')
def verify(site,page):
    url='https://'+site+'.web.app/'
    for wait in (1,3,6,10):
        time.sleep(wait)
        try:
            with u.urlopen(url,timeout=12) as r:
                if r.geturl()==url and r.read()==page:
                    print('首頁驗證成功',url)
                    return True
        except OSError:pass
    print('首頁尚未核實，未覆寫已發布內容',url)
    return False
def publish(role,route):
    site=choose(role)
    page=html.replace(anchor,b"const route=new URLSearchParams(location.search||'?"+route+b"'),")
    if not empty(site):
        print('已有發布紀錄，僅核對',site)
        return verify(site,page)
    root='sites/'+site
    cfg={'headers':[{'glob':'**','headers':{'X-Robots-Tag':'noindex, nofollow','Cache-Control':'no-store'}}],
         'rewrites':[{'glob':'/api/member','run':{'serviceId':'bxh-test-member','region':'us-central1'}}]}
    version=api(root+'/versions',{'config':cfg})['name']
    require(version.startswith(root+'/versions/'),'Version mismatch')
    files={}; blobs={}
    for path,b in [('/index.html',page),('/arena-config.json',config)]:
        z=gzip.compress(b,mtime=0)
        key=hashlib.sha256(z).hexdigest()
        files[path]=key;blobs[key]=z
    result=api(version+':populateFiles',{'files':files})
    for k in result.get('uploadRequiredHashes',[]):api(result['uploadUrl']+'/'+k,blobs[k])
    done=api(version+'?updateMask=status',{'status':'FINALIZED'},'PATCH')
    require(done.get('status')=='FINALIZED','Finalize failed')
    require(empty(site),'發布紀錄已變更，停止。')
    api(root+'/releases?versionName='+version,{'message':'BXH staging B23.4 '+role})
    print('已發布',site)
    return verify(site,page)
try:
    print('核對 B23.4 來源')
    html=source('staging-member-shop/index.html','45d37eaf1f26b0cd8b3d8afb6ff49bdcde33269b')
    config=source('PRODUCTION_FIREBASE_WEB_CONFIG.json','f0e5058f06d450e263d4eb4cf0e2deb096cb74df')
    anchor=b'const route=new URLSearchParams(location.search),'
    require(html.count(anchor)==1 and json.loads(config)['projectId']=='bxh-arena','Input mismatch')
    token=sp.check_output(['gcloud','auth','print-access-token'],text=True).strip()
    results=[publish('shop',b'view=shop'),publish('staff',b'pickup=staff')]
    require(all(results),'請回報上方狀態。')
except err.HTTPError as e:
    print('Firebase HTTP',e.code,e.read().decode(errors='replace')[:650])
    sys.exit(1)
