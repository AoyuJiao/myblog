// Build a self-contained local demo from the rendered Hugo site, never into dist/.
const fs=require('node:fs'),path=require('node:path');
const root=path.resolve(__dirname,'..'),dist=path.resolve(process.argv[2]||'dist'),out=path.resolve(process.argv[3]||'D-学海云舟.html');
if(!path.relative(dist,out).startsWith('..')&&!path.isAbsolute(path.relative(dist,out)))throw Error('Keep the demo outside dist');
const read=f=>fs.readFileSync(f,'utf8');
const pages={},media={},posts={},downloads={};
const profile=JSON.parse(read(path.join(root,'data/profile.json')));
for(const rel of fs.readdirSync(dist,{recursive:true})){
  const key='/'+rel.replaceAll('\\','/'),file=path.join(dist,rel);
  if(key.endsWith('/index.html')&&!key.includes('/page/')){
    const html=read(file);if(!html.includes('<body class="'))continue;const body=html.match(/<body class="([^"]*)">([\s\S]*?)<\/body>/);
    pages[key.slice(0,-10)]={title:html.match(/<title>(.*?)<\/title>/)[1],cls:body[1],html:body[2].replaceAll('<img src=','<img data-src=')};
  }else if(key==='/sail.svg'||key==='/index.xml'||/^\/(files|images)\//.test(key)){
    if(!fs.statSync(file).isFile())continue;
    const type={'.webp':'image/webp','.gif':'image/gif','.svg':'image/svg+xml','.xml':'application/rss+xml'}[path.extname(key)]||'application/octet-stream';
    media[key]='data:'+type+';base64,'+fs.readFileSync(file).toString('base64');
  }
}
for(const id of fs.readdirSync(path.join(root,'content/posts'))){
  if(!id.endsWith('.md')||id==='_index.md')continue;
  const raw=read(path.join(root,'content/posts',id)).replaceAll('\r\n','\n');
  const parts=raw.match(/^\+\+\+\n([\s\S]*?)\n\+\+\+\n([\s\S]*)$/);
  if(!parts||!/^draft\s*=\s*false\s*$/m.test(parts[1]))continue;
  const get=k=>parts[1].match(new RegExp('^'+k+`\\s*=\\s*['"](.+)['"]`,'m'))?.[1];
  const title=get('title');if(!title||!Object.values(pages).some(p=>p.title===(get('searchtitle')||title)+' · 学海云舟'))continue;
  posts[id]={title,body:parts[2].trimStart(),topic:get('topic')||'未分类',date:get('date')};
}
for(const id of fs.readdirSync(path.join(root,'content/scripts'))){
  if(!id.endsWith('.md')||id==='_index.md')continue;
  const raw=read(path.join(root,'content/scripts',id)).replaceAll('\r\n','\n');
  const parts=raw.match(/^(---|\+\+\+)\n([\s\S]*?)\n\1\n([\s\S]*)$/);
  if(!parts||/^draft\s*[:=]\s*true/m.test(parts[2]))continue;
  const get=k=>parts[2].match(new RegExp('^'+k+"\\s*[:=]\\s*['\"](.+)['\"]",'m'))?.[1]||'';
  const title=get('title');if(!title||!Object.values(pages).some(p=>p.title===(get('searchtitle')||title)+' · 学海云舟'))continue;
  downloads[id]={title,body:parts[3].trimStart(),description:get('description'),download:get('download')};
}
const inline=JSON.stringify({pages,media,posts,downloads,profile}).replaceAll('<','\\u003c');
const editor=p=>read(path.join(__dirname,'editor',p));
const libs=['marked/marked.min.js','dompurify/dist/purify.min.js','katex/dist/katex.min.js','katex/dist/contrib/auto-render.min.js'];
const vendor=libs.map(p=>editor('node_modules/'+p).replace(/\/\/# sourceMappingURL=.*$/gm,'').replace(/<\/script/gi,'<\\/script')).join('\n;\n');
const licenses=['marked/LICENSE.md','dompurify/LICENSE','katex/LICENSE'].map(p=>editor('node_modules/'+p)).join('\n').replaceAll('<','&lt;');
const shell=read(path.join(__dirname,'local.html')).replace('__BUNDLE__',()=>inline)
  .replace('__LIBS__',()=>vendor).replace('__NOTICES__',()=>licenses)
  .replace('__EDITOR__',()=>editor('studio.js')).replace('__STYLES__',()=>editor('studio.css'))
  .replace('__CSS__',()=>read(path.join(__dirname,'assets/journal.css')))
  .replace('__JS__',()=>read(path.join(__dirname,'assets/journal.js')));
fs.writeFileSync(out,shell);console.log(out,Object.keys(pages).length,'pages',Object.keys(posts).length,'editable posts');
