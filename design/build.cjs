// Run from the repository root: node design/build.cjs [file.html]
const fs=require('node:fs'),path=require('node:path'),os=require('node:os'),{execFileSync:exec}=require('node:child_process');
const src=__dirname,root=path.dirname(src),dest=path.resolve(process.argv[2]||'学海云舟-三案预览.html');
const tmp=fs.mkdtempSync(path.join(os.tmpdir(),'learnfocus-'));
const read=p=>fs.readFileSync(p,'utf8'),file=p=>read(path.join(src,p));const data={pages:{},media:{},posts:{}};
try{
for(const dir of ['content','static','design/layouts'])fs.cpSync(path.join(root,dir),path.join(tmp,dir),{recursive:true});
for(const f of fs.readdirSync(path.join(tmp,'static/files'))){const rel='static/files/'+f;const bytes=fs.readFileSync(path.join(tmp,rel));if(/\.(sh|chg|inp|xyz)$/.test(f))fs.writeFileSync(path.join(tmp,rel),bytes.toString().replace(/\r\n/g,'\n'))}
for(const f of fs.readdirSync(path.join(root,'content/posts'))){if(!f.endsWith('.md')||f==='_index.md')continue;const text=read(path.join(root,'content/posts',f)).replace(/\r\n/g,'\n');const parts=text.split('+++');if(parts.length<3||/draft\s*=\s*true/.test(parts[1]))continue;data.posts[f]={title:parts[1].match(/title\s*=\s*['"](.+)['"]/)[1],date:parts[1].match(/date\s*=\s*['"](.+)['"]/)[1],body:parts.slice(2).join('+++').trimStart()}}
for(const v of ['a','b','c']){
fs.writeFileSync(path.join(tmp,'hugo.toml'),file('preview.toml').replace("style = 'a'",`style = '${v}'`));
exec(process.env.HUGO_BIN||'hugo',['--destination',v,'--noBuildLock','--quiet'],{cwd:tmp,stdio:'inherit'});
const out=path.join(tmp,v),pages=data.pages[v]={};for(const f of fs.readdirSync(out,{recursive:true})){let url='/'+f.replaceAll('\\','/');if(url.endsWith('/index.html')&&!url.includes('/page/')&&!url.startsWith('/studio/')){const html=read(path.join(out,f));pages[url.slice(0,-10)]=html.match(/<body[^>]*>([\s\S]*)<\/body>/)[1].replaceAll('<img src=','<img data-src=')}
if(v==='a'&&(/^\/(images|files)\//.test(url)||url==='/index.xml')){const mime={'.webp':'image/webp','.gif':'image/gif','.xml':'application/rss+xml'}[path.extname(url)]||'application/octet-stream';data.media[url]='data:'+mime+';base64,'+fs.readFileSync(path.join(out,f)).toString('base64')}}
console.log(v,Object.keys(pages).length,'pages; homepage HTML + shared CSS / JS bytes:',fs.statSync(path.join(out,'index.html')).size+Buffer.byteLength(file('ui/site.css')+file('ui/site.js')));
}
const html=file('preview.html').replace('__CSS__',()=>file('ui/site.css')).replace('__SITE__',()=>file('ui/site.js')).replace('__DATA__',()=>JSON.stringify(data).replaceAll('<','\\u003c'));
fs.writeFileSync(dest,html);console.log(dest,Buffer.byteLength(html));
}finally{if(path.dirname(tmp)===path.resolve(os.tmpdir())&&path.basename(tmp).startsWith('learnfocus-'))fs.rmSync(tmp,{recursive:true,force:true})}
