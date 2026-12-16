import sys, json, re, tomllib, datetime
from pathlib import Path
src,site,quiz,out=map(Path,sys.argv[1:5]);rev=sys.argv[5]
profile=json.loads((src/'data/profile.json').read_text())
info={'revision':rev,'profile':profile,'posts':{},'downloads':{},'media':{}}
for section,key in [('posts','posts'),('scripts','downloads')]:
 for file in (src/'content'/section).glob('*.md'):
  if file.name.startswith('_'):continue
  parts=re.fullmatch(r'(---|\+\+\+)\n(.*?)\n\1\n(.*)',file.read_text(),re.S)
  if not parts:continue
  delim,header,body=parts.groups()
  if delim=='+++':meta=tomllib.loads(header)
  else:
   meta={}
   for line in header.splitlines():
    k,sep,v=line.partition(':')
    if sep:meta[k.strip()]=json.loads(v.strip()) if v.strip().startswith('"') else v.strip()
  if meta.get('draft') or not meta.get('title'):continue
  info[key][file.name]={**meta,'header':delim+'\n'+header,'body':body.lstrip('\n')}
for folder in ['images','files']:
 for f in (site/folder).glob('*'):
  if f.is_file():info['media']['/'+folder+'/'+f.name]='/'+folder+'/'+f.name
out.write_text(json.dumps(info,ensure_ascii=False,default=str))
# Keep the existing fingerprinted quiz app independent of the blog repository.
home=(site/'index.html').read_text();page=quiz.read_text()
pattern=r'<div class="?shell"?><header\b[^>]*>.*?</header>'
header=re.search(pattern,home,re.S)[0];header=re.sub(' aria-current="?page"?','',header)
header=re.sub('<a href="?/quiz/"?>','<a href="/quiz/" aria-current="page">',header)
assert 'aria-current="page"' in header
for pat,repl in [(pattern,header),('<footer>.*?</footer>',re.search('<footer>.*?</footer>',home,re.S)[0])]:
 page,n=re.subn(pat,lambda m:repl,page,flags=re.S);assert n==1
(site/'quiz').mkdir(exist_ok=True);(site/'quiz/index.html').write_text(page)
