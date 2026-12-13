let busy=false,project=null,disposeStudio=()=>{};
const prefix='learnfocus-d2:';
function readLocal(key,fallback){try{return JSON.parse(localStorage.getItem(prefix+key))??fallback}catch{return fallback}}
function store(key,data){localStorage.setItem(prefix+key,JSON.stringify(data))}
function applyProfile(){
  const author=readLocal('profile',profile);
  for(const el of app.querySelectorAll('[data-author],.bio b'))el.textContent=author.author;
  $('.bio p').textContent=author.bio;
  app.querySelectorAll('.social a').forEach((el,i)=>el.href=i?author.orcid:author.github);
}
function downloadBlob(blob,name){const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),30000)}
async function blobStore(path,blob){
  return new Promise((resolve,reject)=>{
    const db=indexedDB.open('learnfocus-media-v1',1);
    db.onupgradeneeded=()=>db.result.createObjectStore('files');db.onerror=()=>reject(db.error);
    db.onsuccess=()=>{const tx=db.result.transaction('files',blob?'readwrite':'readonly'),table=tx.objectStore('files');
      const req=blob?table.put(blob,path):table.get(path);
      tx.oncomplete=()=>{db.result.close();resolve(req.result)};tx.onabort=()=>reject(tx.error);
    };
  });
}
async function writeProject(path,data){
  let folder=project;const parts=path.split('/'),file=parts.pop();
  for(const part of parts)folder=await folder.getDirectoryHandle(part,{create:true});
  const handle=await folder.getFileHandle(file,{create:true});const writer=await handle.createWritable();
  try{await writer.write(data);await writer.close()}catch(err){await writer.abort().catch(()=>{});throw err}
}
function edit(){
  app.innerHTML=$('#editor').innerHTML;
  const body=$('#body'),pick=$('#choose'),subject=$('#topic'),form=$('#profile'),status=$('output');
  let mode='posts',key='',current,files=[],timer,active=true,selection,primary=false;
  const cache=new Map(),urls=new Map();
  const records={posts, scripts:downloads},drafts=readLocal('drafts',{});
  const topics=new Set([...Object.values(posts).map(x=>x.topic),...readLocal('topics',[]),'未分类']);
  const fields=['title','body','topic','description','download'];
  const message=(text,error=false)=>{status.textContent=text;status.classList.toggle('error',error)};
  const storage=()=>{$('#storage').textContent=project?`已连接 ${project.name} · 附件即时写入 static，构建时会公开；请勿上传私密文件。`:'仅保存在当前浏览器 · 连接 myblog 后可写入项目文件夹。';$('#connect').textContent=project?'断开项目':'连接项目文件夹'};
  const changed=()=>{dirty=true;message('未保存');clearTimeout(timer);timer=setTimeout(preview,90)};
  const allowed=()=>!busy&&(!dirty||confirm('放弃未保存的修改？'));
  const newKey=()=>`draft-${crypto.randomUUID()}`;
  function options(){
    pick.replaceChildren();const ids=new Set([...Object.keys(drafts).filter(id=>drafts[id].mode===mode),...Object.keys(records[mode])]);
    if(!ids.has(key))pick.add(new Option(mode==='posts'?'新文章':'新下载条目',key));
    for(const id of ids){const draft=Object.hasOwn(drafts,id)?drafts[id]:null;pick.add(new Option((draft?'草稿 · ':'')+((draft||records[mode][id]).title||'未命名'),id))}
    pick.value=key;
  }
  function fillSubjects(selected){topics.add(selected);subject.replaceChildren(...Array.from(topics,t=>new Option(t,t)));subject.value=selected}
  function load(id){
    clearTimeout(timer);key=id;current=drafts[id]||records[mode][id]||{};
    files=[...(current.files||[])];options();fillSubjects(current.topic||'未分类');
    for(const name of fields)if(name!=='topic')$('#'+name).value=current[name]||'';
    body.scrollTop=0;$('.rendered').scrollTop=0;$('.panes').dataset.view='edit';dirty=false;message(drafts[id]?'已载入本地草稿':'');preview();
    for(const path of files)if(!urls.has(path))blobStore(path).then(file=>{if(active&&file){remember(path,file);preview()}}).catch(()=>message('附件缓存不可用',true));
  }
  function remember(path,blob){cache.set(path,blob);if(!urls.has(path))urls.set(path,URL.createObjectURL(blob))}
  function source(path){let decoded;try{decoded=decodeURIComponent(path)}catch{return ''}return urls.get(decoded)||(Object.hasOwn(media,decoded)?media[decoded]:'')}
  function link(path,label){const a=document.createElement('a');a.textContent=label;const src=source(path);if(src){a.href=src;a.download=path.split('/').pop()}return a}
  const renderer=new marked.Renderer();
  renderer.html=token=>token.text.replaceAll('&','&amp;').replaceAll('<','&lt;');
  renderer.image=token=>`<img alt="${escapeAttr(token.text)}" data-path="${escapeAttr(token.href)}">`;
  function escapeAttr(text){return text.replaceAll('&','&amp;').replaceAll('"','&quot;').replaceAll('<','&lt;')}
  function preview(){
    if(!active||mode==='profile')return;
    $('#pvtitle').textContent=$('#title').value||'未命名';$('#count').textContent=body.value.length+' 字符';
    const meta=$('#pvmeta');meta.textContent=mode==='posts'?subject.value:$('#description').value;
    if(mode==='scripts'&&$('#download').value)meta.append(document.createElement('br'),link($('#download').value,'下载 '+$('#download').value.split('/').pop()));
    const pv=$('#pv'),scroll=pv.parentNode.scrollTop;
    const notes=[];
    let fenced=false;
    const lines=body.value.split('\n').map(line=>{
      if(/^\s*(```|~~~)/.test(line))fenced=!fenced;
      if(fenced)return line;
      const note=line.match(/^\[\^(\d+)\]:\s*(.*)$/);
      if(note){notes.push(`${note[1]}. ${note[2]}`);return ''}
      return line.replace(/\[\^(\d+)\]/g,'〔$1〕');
    });
    if(notes.length)lines.push('','---','',...notes);
    const raw=marked.parse(lines.join('\n'),{renderer,gfm:true});
    pv.innerHTML=DOMPurify.sanitize(raw,{USE_PROFILES:{html:true},FORBID_TAGS:['style','form','video','audio','source','object','iframe'],FORBID_ATTR:['style','id','name','src','srcset']});
    for(const img of pv.querySelectorAll('img')){const src=source(img.dataset.path||'');if(src)img.src=src;else img.replaceWith(document.createTextNode('〔图片未载入：'+img.alt+'〕'))}
    for(const a of pv.querySelectorAll('a[href]')){const path=a.getAttribute('href');if(source(path))a.replaceWith(link(path,a.textContent));else if(/^https?:\/\//i.test(path)){a.target='_blank';a.rel='noopener noreferrer'}else a.removeAttribute('href')}
    renderMathInElement(pv,{delimiters:[{left:'$$',right:'$$',display:true},{left:'$',right:'$',display:false}],output:'mathml',throwOnError:false,strict:'ignore',trust:false,maxExpand:500});
    pv.parentNode.scrollTop=scroll;$('#attachments').replaceChildren(...files.map(path=>link(path,'↓ '+path.split('/').pop())));
  }
  function profileData(){return Object.fromEntries(new FormData(form))}
  function profilePreview(){const data=profileData();$('#identity .bio b').textContent=data.author;$('#identity .bio p').textContent=data.bio;
    $('#identity .social').querySelectorAll('a').forEach((a,i)=>{const v=i?data.orcid:data.github;if(/^https:\/\//.test(v)){a.href=v;a.target='_blank';a.rel='noopener noreferrer'}else a.removeAttribute('href')})}
  function show(next){
    if(!allowed())return;mode=next;dirty=false;message('');const isProfile=mode==='profile';
    document.querySelectorAll('[data-mode]').forEach(b=>b.setAttribute('aria-pressed',b.dataset.mode===mode));
    $('#identity').hidden=!isProfile;$('#compose').hidden=isProfile;$('#resource').hidden=mode!=='scripts';$('#subject').hidden=mode!=='posts';
    if(isProfile){const data=readLocal('profile',profile);for(const field of ['author','bio','github','orcid'])form.elements[field].value=data[field];profilePreview()}
    else load(Object.keys(drafts).find(id=>drafts[id].mode===mode)||newKey());
  }
  function collect(){return {...Object.fromEntries(fields.map(f=>[f,$('#'+f).value])),mode,files:[...files],date:current.date||new Date().toISOString(),slug:current.slug||newKey()}}
  function markdown(data){
    const headers={title:data.title||'未命名',draft:true,...(data.mode==='posts'?{topic:data.topic}:{description:data.description,download:data.download})};
    return '+++\n'+Object.entries(headers).map(([k,v])=>k+' = '+JSON.stringify(v)).join('\n')+'\ndate = '+data.date+'\n+++\n\n'+data.body;
  }
  async function perform(task){
    if(busy)return;busy=true;const area=mode==='profile'?form:$('#compose');area.inert=true;
    try{await task()}catch(err){if(err.name!=='AbortError')message('操作未完成：'+err.message,true)}finally{area.inert=false;busy=false}
  }
  async function save(){
    if(mode==='profile'){if(!form.reportValidity())return;const data=profileData();if(!data.author.trim())return message('请输入作者名',true);
      if(project&&!confirm('将更新所选项目的 data/profile.json，继续吗？'))return;
      store('profile',data);if(project)await writeProject('data/profile.json',JSON.stringify(data,null,2)+'\n');
      dirty=false;message(project?'资料已写入 data/profile.json':'资料已保存至浏览器，返回博客查看');return}
    const doc=collect();
    if(mode==='scripts'&&doc.download&&!/^\/files\/[^/\\]+$/.test(doc.download))return message('主文件路径应以 /files/ 开头',true);
    drafts[key]=doc;store('drafts',drafts);current=doc;options();
    if(project){
      for(const path of files){if(!/^\/(images|files)\/[\w.-]+$/.test(path))throw Error('附件名无效');const file=cache.get(path)||await blobStore(path);if(!file)throw Error('本地草稿已保存，但附件缺失：'+path);await writeProject('static'+path,file)}
      if(!/^draft-[\da-f-]{36}$/.test(doc.slug))throw Error('草稿文件名无效');const path=`content/${mode}/${doc.slug}.md`;await writeProject(path,markdown(doc));message('已写入 '+path);
    }else message('草稿已保存至浏览器');dirty=false;
  }
  function replace(start,end,text,offset=text.length,length=0){
    const top=body.scrollTop;body.focus();body.setSelectionRange(start,end);
    if(body.closest("[inert]")||!document.execCommand('insertText',false,text))body.setRangeText(text,start,end,'end');
    body.setSelectionRange(start+offset,start+offset+length);body.scrollTop=top;changed();
  }
  function format(kind){
    const s=body.selectionStart,e=body.selectionEnd,selected=body.value.slice(s,e);
    const wrappers={bold:['**','**','粗体'],italic:['*','*','斜体'],strike:['~~','~~','删除线'],inline:['`','`','代码'],link:['[','](https://)','链接文字'],math:['$','$','x^2']};
    if(wrappers[kind]){const [left,right,example]=wrappers[kind],txt=selected||example;
      if(selected&&body.value.slice(s-left.length,s)===left&&body.value.slice(e,e+right.length)===right)return replace(s-left.length,e+right.length,selected,0,selected.length);
      return replace(s,e,left+txt+right,kind==='link'?txt.length+3:left.length,kind==='link'?8:txt.length)}
    const blocks={block:'```\n'+(selected||'代码')+'\n```',table:'| 列一 | 列二 |\n| --- | --- |\n| 内容 | 内容 |',rule:'---'};
    if(blocks[kind])return replace(s,e,'\n\n'+blocks[kind]+'\n\n',kind==='block'?6:2,kind==='block'?(selected||'代码').length:blocks[kind].length);
    const start=body.value.lastIndexOf('\n',s-1)+1,lines=(body.value.slice(start,e)||'内容').split('\n');
    const text=lines.map((line,i)=>({h1:'# ',h2:'## ',h3:'### ',quote:'> ',ul:'- ',ol:`${i+1}. `,task:'- [ ] '})[kind]+line).join('\n');replace(start,e,text);
  }
  const actions=[['h1','H1','一级标题','1'],['h2','H2','二级标题','2'],['bold','B','加粗','B'],['italic','I','斜体','I'],['strike','S','删除线','Shift+X'],['quote','❞','引用','Shift+9'],['ul','• 列表','无序列表','Shift+8'],['ol','1. 列表','有序列表','Shift+7'],['task','☐','任务列表','Shift+L'],['inline','<>','行内代码','E'],['block','```','代码块','Shift+C'],['link','链接','插入链接','K'],['table','表格','表格','Alt+T'],['math','公式','行内公式','M'],['rule','—','分隔线','Alt+R']];
  const keys=new Map();
  for(const [kind,label,name,shortcut] of [...actions,['save','','保存草稿','S'],['upload','','上传附件','Alt+U']]){
    keys.set(shortcut,kind);const key=document.createElement('kbd');key.textContent='Ctrl+'+shortcut;const text=document.createElement('span');text.textContent=name;$('#keys section').append(text,key);
    if(!label)continue;const b=document.createElement('button');b.textContent=label;b.title=name+' · Ctrl+'+shortcut;b.setAttribute('aria-label',name);b.onmousedown=e=>e.preventDefault();b.onclick=()=>format(kind);$('#format').append(b);
  }
  function keydown(e){if(!(e.ctrlKey||e.metaKey)||e.isComposing||busy||$('dialog[open]'))return;
    const shortcut=(e.shiftKey?'Shift+':'')+(e.altKey?'Alt+':'')+e.code.replace(/^(Key|Digit)/,'');const k=keys.get(shortcut);if(!k||(k!=='save'&&e.target!==body))return;
    e.preventDefault();if(k==='save')perform(save);else if(k==='upload')$('#attach').click();else format(k);
  }
  async function attach(list,isMain,range){
    if(!list.length)return;const refs=[];let changedMain=false;
    if(list.some(item=>item.size>50*1024*1024))throw Error('单个文件不能超过 50 MB');
    if(list.some(item=>/\.(html?|svg|xhtml|js|mjs|php|xml|css)$/i.test(item.name)))throw Error('请先把此类文件打包为 ZIP');
    for(const file of list){
      const image=/^image\/(png|jpeg|webp|gif|avif|bmp)$/i.test(file.type);
      const ext=file.name.match(/\.[a-z0-9]{1,12}$/i)?.[0]||'.bin';

      const name=file.name.slice(0,file.name.length-(file.name.endsWith(ext)?ext.length:0)).replace(/[^a-z0-9_-]/ig,'').slice(0,40)||'asset';
      const path=`/${image&&!isMain?'images':'files'}/${name}-${crypto.randomUUID().slice(0,12)}${ext}`;
      await blobStore(path,file);remember(path,file);files.push(path);dirty=true;
      const label=file.name.replace(/[\[\]\\\r\n<>`*_~$]/g,'-');refs.push(`${image&&!isMain?'!':''}[${label}](${path})`);
      if(isMain){$('#download').value=path;changedMain=true}
    }
    replace(range[0],range[1],refs.join('\n')+'\n');preview();
    if(project)for(const path of files.slice(-list.length))await writeProject('static'+path,cache.get(path));
    message((changedMain?'已设置主文件 · ':'')+(project?'附件已写入项目':'附件已暂存浏览器')+'，请保存草稿');
  }
  const range=()=>[body.selectionStart,body.selectionEnd];
  function chooseFile(main){primary=main;selection=range();$('#upload').multiple=!main;$('#upload').value='';$('#upload').click()}
  $('#attach').onclick=()=>chooseFile(false);$('#primary').onclick=()=>chooseFile(true);
  $('#upload').onchange=e=>perform(()=>attach(Array.from(e.target.files),primary,selection||range()));
  for(const event of ['drop','paste'])body.addEventListener(event,e=>{const files=Array.from((e.dataTransfer||e.clipboardData).files);if(files.length){e.preventDefault();perform(()=>attach(files,false,range()))}});
  body.ondragover=e=>e.preventDefault();
  $('#addtopic').onclick=()=>{$('#newtopic input').value='';$('#newtopic').showModal()};$('#newtopic .cancel').onclick=()=>$('#newtopic').close();
  $('#newtopic form').onsubmit=e=>{e.preventDefault();const name=$('#newtopic input').value.trim();if(!name)return;fillSubjects(name);$('#newtopic').close();changed();try{store('topics',[...topics])}catch{message('主题仅在本次打开时可用',true)}};
  $('#help').onclick=()=>$('#keys').showModal();$('#showedit').onclick=()=>$('.panes').dataset.view='edit';$('#showpreview').onclick=()=>{preview();$('.panes').dataset.view='preview'};
  $('#connect').onclick=()=>perform(async()=>{
    if(project){project=null;storage();message('已断开项目');return}
    if(!window.showDirectoryPicker)throw Error('请用桌面 Chrome 或 Edge 打开本地文件，或使用导出功能');
    const dir=await showDirectoryPicker({mode:'readwrite'});
    try{await dir.getFileHandle('hugo.toml');await dir.getDirectoryHandle('static');await dir.getDirectoryHandle('content');await dir.getDirectoryHandle('journal')}catch{throw Error('请选择包含 hugo.toml 和 journal 的 myblog 目录')}
    project=dir;storage();message('连接成功，请保存草稿以同步之前的附件');
  });
  $('#create').onclick=()=>{if(allowed())load(newKey())};pick.onchange=()=>{if(allowed())load(pick.value);else pick.value=key};
  document.querySelectorAll('[data-mode]').forEach(b=>b.onclick=()=>{if(mode!==b.dataset.mode)show(b.dataset.mode)});
  fields.forEach(f=>$('#'+f).oninput=changed);$('#save').onclick=()=>perform(save);
  $('#export').onclick=()=>{const data=collect();downloadBlob(new Blob([markdown(data)],{type:'text/markdown;charset=utf-8'}),(data.title||'未命名').replace(/[\\/:*?"<>|]/g,'_')+'.md')};
  form.oninput=()=>{changed();profilePreview()};form.onsubmit=e=>{e.preventDefault();perform(save)};
  $('#exportProfile').onclick=()=>{if(form.reportValidity())downloadBlob(new Blob([JSON.stringify(profileData(),null,2)],{type:'application/json'}),'profile.json')};
  document.addEventListener('keydown',keydown);disposeStudio=()=>{clearTimeout(timer);active=false;document.removeEventListener('keydown',keydown);urls.forEach(url=>URL.revokeObjectURL(url));project=null};
  storage();show('posts');
}
