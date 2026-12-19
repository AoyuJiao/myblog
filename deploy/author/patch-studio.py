# Apply to the live GitHub App edition, not the legacy offline publisher.
from pathlib import Path
import hashlib,base64,re,sys
root=Path(__file__).parent
p=Path(sys.argv[1]);a=(p/'author.orig').read_text();s=(p/'desk.orig').read_text();conf=(p/'conf.orig').read_text()
assert hashlib.sha256(s.encode()).hexdigest()=='a476368e15124524cb34a7feb60c507ffbf75d0162e35dce73fae03264bd04d5'
assert 'sha=publish(json.loads(self.rfile.read(size)),rev)' in a
setup='''        if path=='/studio/search-settings':
            if not logged:return self.reply(401)
            from search_ai import configure
            return configure(self,host)
'''
a=a.replace('class Handler(', 'sys.path.insert(0,str(Path(__file__).resolve().parent))\nclass Handler(').replace("        if path=='/studio/publish':",setup+"        if path=='/studio/publish':").replace('                import sys\n                sys.path.insert(0,str(Path(__file__).resolve().parent))\n','').replace('sha=publish(json.loads(self.rfile.read(size)),rev)', '''payload=json.loads(self.rfile.read(size))
                from search_ai import optimize
                if payload['revision']!=rev:return self.reply(409)
                try:optimize(payload,rev)
                except Exception:return self.reply(424)
                sha=publish(payload,rev)''')
compile(a,'author.py','exec');(p/'author.new').write_text(a)
i=s.index('Q("#more").onclick=()=>{Et(');j=s.index('),Ot(',i)+2
s=s[:i]+(root/'search-settings.js').read_text()+s[i:j]+'Ot("AI 搜索标题",searchSettings),'+s[j:]
s=s.replace('if(!t.ok)throw Error(t.status===401?', 'if(t.status===424)throw Error("标题生成或网址校验失败，未发布。请检查 AI 设置或标题重名");if(!t.ok)throw Error(t.status===401?')
(p/'desk.new').write_text(s)
hashes=['sha256-'+base64.b64encode(hashlib.sha256(x.encode()).digest()).decode() for x in re.findall('<script>(.*?)</script>',s,re.S)]
assert len(hashes)==2 and conf.count('sha256-')==2
(p/'conf.new').write_text(re.sub('sha256-[^\x27]+',lambda _:hashes.pop(0),conf))
