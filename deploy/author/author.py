import json
import base64, hashlib, hmac, http.cookies, http.server, os, re, secrets, socket, socketserver, sqlite3, sys, time, urllib.parse
from pathlib import Path

STATE=Path(os.environ.get('STATE_DIRECTORY','/var/lib/lf-author'))
COOKIE='__Host-lf_author'
HOSTS=('learnfocus.cn','8.140.52.111')

def database():
    db=sqlite3.connect(STATE/'author.db',isolation_level=None)
    db.executescript('''CREATE TABLE IF NOT EXISTS owner(id INTEGER PRIMARY KEY CHECK(id=1), seed BLOB, last INTEGER);
    CREATE TABLE IF NOT EXISTS logins(digest TEXT PRIMARY KEY, host TEXT, expires INTEGER);
    CREATE TABLE IF NOT EXISTS failures(ip TEXT, stamp INTEGER);''')
    return db

def otp(seed,n):
    mac=hmac.digest(seed,n.to_bytes(8,'big'),'sha1'); i=mac[-1]&15
    return '%06d'%((int.from_bytes(mac[i:i+4],'big')&0x7fffffff)%1000000)

def verify(seed,code,now,last):
    if not re.fullmatch('[0-9]{6}',code):return None
    return next((n for n in range(now//30+1,now//30-2,-1) if n>last and hmac.compare_digest(otp(seed,n),code)),None)

def enroll():
    import getpass
    db=database()
    if db.execute('SELECT 1 FROM owner').fetchone():sys.exit('Already enrolled. No changes.')
    seed=secrets.token_bytes(20)
    print('Authenticator: LearnFocus / AoyuJiao | Time based (SHA1, 6 digits, 30 seconds)')
    print('Manual setup key:',base64.b32encode(seed).decode())
    for _ in range(3):
        code=getpass.getpass('Enter the six-digit code to confirm: ').strip()
        if verify(seed,code,int(time.time()),-1) is not None:
            db.execute('INSERT INTO owner VALUES(1,?,-1)',(seed,))
            print('Enrolled. Open /studio/ to sign in.');return
        print('Invalid code. Check the time on your phone.')
    sys.exit('Not saved. Restart setup.')

def digest(v):return hashlib.sha256(v.encode()).hexdigest()

class Handler(http.server.BaseHTTPRequestHandler):
    def log_message(self,*args):pass
    def reply(self,status,redirect=None,cookie=None):
        self.send_response(status)
        self.send_header('Cache-Control','private, no-store')
        if redirect:self.send_header('X-Accel-Redirect' if redirect.startswith('/_') else 'Location',redirect)
        if cookie is not None:self.send_header('Set-Cookie',f'{COOKIE}={cookie}; Path=/; Max-Age={7200 if cookie else 0}; HttpOnly; Secure; SameSite=Strict')
        self.send_header('Content-Length','0');self.end_headers()
    def do_GET(self):
        db=database()
        try:self.handle_request(db)
        finally:db.close()
    do_POST=do_GET
    def handle_request(self,db):
        host=self.headers.get('Host'); ip=self.headers.get('X-Real-IP','local');now=int(time.time())
        if host not in HOSTS:return self.reply(421)
        path=urllib.parse.urlsplit(self.path).path
        jar=http.cookies.SimpleCookie();jar.load(self.headers.get('Cookie',''))
        token=digest(jar[COOKIE].value if COOKIE in jar else '')
        logged=db.execute('SELECT 1 FROM logins WHERE digest=? AND host=? AND expires>?',(token,host,now)).fetchone()
        if path in ('/studio/build','/studio/content'):
            if not logged:return self.reply(401)
            if self.command=='POST':
                if self.headers.get('Origin')!='https://'+host or path!='/studio/build':return self.reply(403)
                flag=STATE/'build-request'
                if not flag.exists() or time.time()-flag.stat().st_mtime>10:flag.touch()
            root=Path('/var/www/learnfocus'); rev=(root/'current').resolve().name
            if not re.fullmatch('[a-f0-9]{40}',rev):return self.reply(503)
            if path=='/studio/content':
                source=root/'metadata'/rev
                if not source.is_file():return self.reply(503)
                data=source.read_bytes()
            else:
                status=root/'sync-status'
                data=json.dumps({'rev':rev,'status':status.read_text().strip() if status.exists() else 'unknown'}).encode()
            self.send_response(200);self.send_header('Cache-Control','no-store');self.send_header('Content-Type','application/json; charset=utf-8')
            self.send_header('Content-Length',str(len(data)));self.end_headers();self.wfile.write(data);return
        if self.command=='GET':
            if path!='/studio/':return self.reply(404)
            if logged:return self.reply(200,'/_author/desk.html')
            if self.path=='/studio/?retry=1':return self.reply(200,'/_author/retry.html')
            bound=db.execute('SELECT 1 FROM owner').fetchone()
            return self.reply(200,'/_author/login.html' if bound else '/_author/pending.html')
        if self.headers.get('Origin')!='https://'+host:return self.reply(403)
        if path=='/studio/logout':
            db.execute('DELETE FROM logins WHERE digest=?',(token,));return self.reply(303,'/studio/','')
        if path!='/studio/login':return self.reply(404)
        if self.headers.get_content_type()!='application/x-www-form-urlencoded':return self.reply(415)
        size=int(self.headers.get('Content-Length','0'))
        if not 0<size<=128:return self.reply(400)
        code=urllib.parse.parse_qs(self.rfile.read(size).decode('ascii','replace')).get('code',[''])[0]
        db.execute('BEGIN IMMEDIATE')
        owner=db.execute('SELECT seed,last FROM owner').fetchone()
        if not owner:return self.reply(403)
        db.execute('DELETE FROM failures WHERE stamp<=?',(now-300,))
        total,local=db.execute('SELECT count(*),count(*) FILTER(WHERE ip=?) FROM failures',(ip,)).fetchone()
        if local>=5 or total>=20:return self.reply(200,'/_author/limit.html')
        counter=verify(owner[0],code,now,owner[1])
        if counter is None:
            db.execute('INSERT INTO failures VALUES(?,?)',(ip,now));db.commit();return self.reply(303,'/studio/?retry=1')
        raw=secrets.token_urlsafe(32)
        db.execute('UPDATE owner SET last=?',(counter,))
        db.execute('DELETE FROM logins WHERE expires<=? OR digest=?',(now,token))
        db.execute('INSERT INTO logins VALUES(?,?,?)',(digest(raw),host,now+7200));db.commit()
        self.reply(303,'/studio/',raw)

if __name__=='__main__':
    os.umask(0o077)
    if sys.argv[1:]==['enroll']:enroll()
    else:
        import select
        with socketserver.UnixStreamServer(None,Handler,bind_and_activate=False) as srv:
            srv.socket.close();srv.socket=socket.socket(fileno=3)
            while select.select([srv],[],[],45)[0]:srv.handle_request()
