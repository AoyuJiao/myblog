import author as a, tempfile,threading,http.client
from pathlib import Path
with tempfile.TemporaryDirectory() as tmp:
 a.STATE=Path(tmp); db=a.database();seed=a.secrets.token_bytes(20)
 assert a.otp(b'12345678901234567890',1)=='287082'
 with a.http.server.HTTPServer(('127.0.0.1',0),a.Handler) as srv:
  threading.Thread(target=srv.serve_forever,daemon=True).start()
  def req(path='',code=None,cookie=''):
   c=http.client.HTTPConnection(*srv.server_address);c.request('POST' if code else 'GET','/studio/'+path,'code='+code if code else None,{'Host':'learnfocus.cn','Origin':'https://learnfocus.cn','Cookie':cookie,'Content-Type':'application/x-www-form-urlencoded'});r=c.getresponse();r.read();return r
  assert req().getheader('X-Accel-Redirect').endswith('pending.html')
  db.execute('insert into owner values(1,?,-1)',(seed,));code=a.otp(seed,int(a.time.time())//30)
  r=req('login',code);cookie=r.getheader('Set-Cookie').split(';')[0];assert req(cookie=cookie).getheader('X-Accel-Redirect').endswith('desk.html')
  assert req('login',code).getheader('Location').endswith('retry=1')
  db.execute('update logins set expires=0');assert req(cookie=cookie).getheader('X-Accel-Redirect').endswith('login.html')
  db.execute('update owner set last=-1');cookie=req('login',code).getheader('Set-Cookie').split(';')[0];req('logout','x',cookie);assert db.execute('select count(*) from logins').fetchone()[0]==0
  for i in range(5):req('login','invalid')
  assert req('login','invalid').getheader('X-Accel-Redirect').endswith('limit.html');srv.shutdown();db.close();print('author tests ok')
