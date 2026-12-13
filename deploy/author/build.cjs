const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
const root=process.cwd(),dist=path.resolve(process.argv[2]),out=path.resolve(process.argv[3]);
if(!path.relative(dist,out).startsWith('..'))throw Error('Keep private output outside dist');
fs.mkdirSync(out,{recursive:true});
const read=f=>fs.readFileSync(f,'utf8'),write=(n,v)=>fs.writeFileSync(path.join(out,n),v);
const site=read(path.join(dist,'studio/index.html')).replace(/<script[^>]*><\/script>/g,'').replace(/<link rel="stylesheet"[^>]*>/,()=>`<style>${read('journal/assets/journal.css')}</style>`);
const gate=(name,body)=>{const html=site.replace(/(<section class="gate">[\s\S]*?<h1>作者登录<\/h1>)[\s\S]*?<\/section>/,(_,h)=>h+body+'</section>');if(!html.includes(body))throw Error('Use unminified Hugo build');write(name+'.html',html)};
const form='<form action="/studio/login" method="post"><label>动态验证码<input name="code" inputmode="numeric" pattern="[0-9]{6}" maxlength="6" autocomplete="one-time-code" required autofocus placeholder="000000"></label><button class="btn">进入写作台</button></form>';
gate('login','<p>请输入身份验证器中学海云舟的六位动态码。</p>'+form);
gate('retry','<p role="alert">动态码错误、已使用或已过期。请等待下一组动态码后重试。</p>'+form);
gate('pending','<p>作者尚未绑定身份验证器。请在管理员电脑完成首次绑定后刷新此页。</p>');
gate('limit','<p>尝试次数过多，请等待 5 分钟后重新登录。</p><a href="/studio/">返回登录</a>');
const {execFileSync}=require('node:child_process');const tmp=fs.mkdtempSync(path.join(require('node:os').tmpdir(),'lf-desk-'));
const bundle=path.join(tmp,'preview.html');let desk;
try{execFileSync(process.execPath,['journal/offline.cjs',dist,bundle],{stdio:'inherit'});desk=read(bundle)}finally{if(fs.existsSync(bundle))fs.unlinkSync(bundle);fs.rmdirSync(tmp)}
const start='const {pages,media,posts,downloads,profile}=',i=desk.lastIndexOf(start),j=desk.indexOf(';\nconst $=s=>',i);
if(i<0||j<0)throw Error('Check editor template');
const publisher=read(path.join(__dirname,'publish.js'));
desk=desk.slice(0,i)+`(async()=>{
const response=await fetch('/studio/content',{cache:'no-store'});
if(!response.ok)throw Error('无法载入已发布版本，请刷新或重新登录');
const {media,posts,downloads,profile,revision}=await response.json();`+
 desk.slice(j,desk.lastIndexOf('function render(){'))
 .replace('storage();show(\'posts\');',()=>`storage();show('posts');\n${publisher}`)
 .replace('mode,files:[...files]','mode,base:current.base||revision,files:[...files]')
 .replace("store('profile',data);","store('profileBase',readLocal('profileBase',revision));store('profile',data);")
 .replace("readLocal('profile',profile);for", "readLocal('profileBase',null)?readLocal('profile',profile):profile;for")
 +`
edit();
window.addEventListener('beforeunload',e=>{if(dirty||busy){e.preventDefault();e.returnValue=''}});
window.addEventListener('pageshow',e=>{if(e.persisted)location.reload()});
})().catch(err=>{document.querySelector('#app').textContent=err.message});</script></body></html>`;
desk=desk.replace('href="#/"','href="/"').replace('<b>写作台</b>', '<b>写作台</b><form method="post" action="/studio/logout"><button class="outline">退出登录</button></form>').replace('资料已保存至浏览器，返回博客查看','资料已保存至浏览器，尚未发布').replace('保存后更新本地预览的侧栏、文章署名与页脚。','资料保存在本机或所选项目中，需重新构建发布才会更新主站。');
if(!desk.includes('installPublisher()')||!desk.includes('退出登录')||desk.includes('体验写作台'))throw Error('Unexpected editor markup');
write('desk.html',desk);
const hashes=Array.from(desk.matchAll(/<script>([\s\S]*?)<\/script>/g),m=>"'sha256-"+crypto.createHash('sha256').update(m[1].replaceAll('\r\n','\n')).digest('base64')+"'");if(hashes.length!==2)throw Error('unexpected scripts');
write('../nginx.conf',read(path.join(__dirname,'author.conf')).replace("script-src 'self' 'unsafe-inline'",'script-src '+hashes.join(' ')));
