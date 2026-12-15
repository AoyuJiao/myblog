// Build the /quiz/ frontend from a minified production Hugo output and the sibling quiz repo.
// node deploy/build-quiz.mjs <built-blog> <quiz-public> <empty-output>
import {readFileSync as read, writeFileSync as write, mkdirSync, readdirSync} from 'node:fs';
import {join} from 'node:path';
import {createHash} from 'node:crypto';
const [blog,source,out]=process.argv.slice(2);
if(!out)throw Error('Expected: blog-dist quiz-public output');
mkdirSync(out,{recursive:true});
if(readdirSync(out).length)throw Error('Expected empty output');
const dest=join(out,'quiz');mkdirSync(dest);
const src=file=>read(join(source,file),'utf8').replaceAll('\r\n','\n');
function asset(name,ext,data){
  const hash=createHash('sha256').update(data).digest('hex').slice(0,16);
  const filename=`${name}.${hash}.${ext}`;
  write(join(dest,filename),data);return './'+filename;
}
const template=read(join(blog,'index.html'),'utf8');
const required=(s,re)=>{const m=s.match(re);if(!m)throw Error('Markup changed: '+re);return m[1]};
const style=required(template,/href=["']?\/(journal\.min\.[a-f0-9]+\.css)/);
const css=asset('practice','css',[read(join(blog,style),'utf8'),src('quiz.css').replace('.shell:has(#side[hidden]){display:block}',''),read(new URL('./practice.css',import.meta.url),'utf8')].join('\n'));
const js=asset('app','js',src('app.mjs'));
const journalScript=required(template,/src=["']?\/(journal\.min\.[a-f0-9]+\.js)/);
const journalJs=asset('journal','js',read(join(blog,journalScript),'utf8'));
const icons=required(src('index.html'),/(<svg [^>]*class="icon-library"[\s\S]*?<\/svg>)/);
const top=required(template,/(<div class="?shell"?><header\b[^>]*>[\s\S]*?<\/header>)/).replace(/ aria-current="?page"?/g,'').replace(/<a href="?\/quiz\/"?>/,'<a href="/quiz/" aria-current="page">');
if(!top.includes('aria-current="page"'))throw Error('Build with quizURL=/quiz/');
const footer=required(template,/(<footer>[\s\S]*?<\/footer>)/);
write(join(dest,'sample.json'),src('sample.json'));
write(join(dest,'index.html'),`<!doctype html><html lang="zh-CN"><head>
<meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>客观题练习 · 学海云舟</title><link rel="icon" href="/sail.svg">
<link rel="stylesheet" href="${css}"><script defer src="${journalJs}"></script><script type="module" src="${js}"></script></head>
<body><a class="skip" href="#main">跳到正文</a>${icons}${top}
<main id="shell" class="practice">
<div class="heading"><h1><button class="brand" data-act="home">客观题练习</button></h1>
<div class="flow"><span id="cloud" role="status">正在连接</span><button id="profile" data-act="account" hidden></button></div></div>
<div id="side" hidden><nav id="nav" aria-label="练习导航"></nav></div>
<div id="main" tabindex="-1"><p>正在连接练习室…</p></div>
<noscript>请启用 JavaScript 使用练习室。</noscript></main>${footer}</div>
<div id="toast" class="toast" aria-live="polite" role="status"></div>
<dialog id="popup" class="wide-dialog" aria-labelledby="pop-title"></dialog></body></html>`);
