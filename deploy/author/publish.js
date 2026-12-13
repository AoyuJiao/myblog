// Called from the authenticated desk only. Repository credentials never go to the blog.
function installPublisher(){
  const actions=document.createElement('div');actions.className='modes';
  actions.innerHTML='<button type="button" class="btn" id="release">上传并发布</button><button type="button" class="outline" id="build">同步构建</button>';
  $('.deskhead').append(actions);
  const dialog=document.createElement('dialog');dialog.innerHTML=`<form><h2>上传并发布</h2><p>AoyuJiao/myblog · main</p><p id="summary"></p><p>当前内容及所列附件会进入公开仓库及提交历史。请勿发布私密信息。</p><label>GitHub 细粒度令牌<input type="password" autocomplete="off" required placeholder="仅用于本次提交" style="width:100%"></label><p>仅授权 myblog 的 Contents 读写权限。令牌直接发送给 GitHub，不保存在本站。</p><button type="button" class="outline">取消</button> <button class="btn">确认公开并构建</button></form>`;
  app.append(dialog);
  const field=dialog.querySelector('input');
  const endpoint=async(method='GET')=>{
    const res=await fetch('/studio/build',{method,cache:'no-store'});
    if(!res.ok)throw Error(res.status===401?'登录已过期，请保存本地草稿后重新登录':'构建服务暂不可用');
    return res.json();
  };
  async function trigger(sha){
    const state=await endpoint('POST');
    message('已请求 ECS 检查 main · 当前版本 '+state.rev.slice(0,8));
    let n=0;
    const timer=setInterval(async()=>{
      try{
        const result=await endpoint();
        if((sha&&result.rev===sha)||(!sha&&result.rev!==state.rev)){
          clearInterval(timer);message('已上线 '+result.rev.slice(0,8)+' · 刷新写作台载入新版本');
        }else if(++n>=36||result.status==='failed'&&n>2){
          clearInterval(timer);message('当前线上版本 '+result.rev.slice(0,8)+(result.status==='failed'?' · 构建失败，已保留原版':' · 无新版本或仍在同步，请稍后刷新'));
        }
      }catch{clearInterval(timer);message('无法读取构建状态，请稍后刷新',true)}
    },5000);
  }
  $('#build').onclick=()=>perform(()=>trigger());
  $('#release').onclick=()=>perform(async()=>{
    const isProfile=mode==='profile';
    if(isProfile&&!form.reportValidity())return;
    const doc=isProfile?profileData():collect();
    if(!(isProfile?doc.author:doc.title).trim())throw Error('请填写作者名或标题');
    if(mode==='scripts'&&!/^\/files\/[^/\\]+$/.test(doc.download))throw Error('请先选择主文件');
    const existing=!isProfile&&Object.hasOwn(records[mode],key);
    const name=existing?key:key+'.md';
    if(!isProfile&&(!/^[^/\\]+\.md$/.test(name)||name.startsWith('_')))throw Error('条目名称无效');
    const path=isProfile?'data/profile.json':`content/${mode}/${name}`;
    const attachments=isProfile?[]:doc.files.filter(f=>doc.body.includes(f)||doc.download===f);
    if(mode==='scripts'&&!attachments.includes(doc.download)&&!Object.hasOwn(media,doc.download))throw Error('主文件不存在，请重新上传');
    const base=isProfile?readLocal('profileBase',revision):current.base||revision;
    if(base!==revision)throw Error('草稿来自旧版本，请先对照最新内容再发布');
    $('#summary').textContent=[path,...attachments].join(' · ');
    const token=await new Promise(resolve=>{
      dialog.returnValue='';dialog.onclose=()=>{const value=field.value.trim();field.value='';resolve(dialog.returnValue==='yes'?value:'')};
      dialog.querySelector('form').onsubmit=ev=>{ev.preventDefault();dialog.close('yes')};
      dialog.querySelector('button').onclick=()=>dialog.close();dialog.showModal();
    });
    if(!token)return;
    const state=await endpoint();
    if(state.rev!==revision)throw Error('站点版本已更新，请刷新后核对内容');
    async function github(route,body,method='POST'){
      const res=await fetch('https://api.github.com/repos/AoyuJiao/myblog/git/'+route,{
        method:body?method:'GET',credentials:'omit',redirect:'error',cache:'no-store',
        headers:{Authorization:'Bearer '+token,Accept:'application/vnd.github+json','Content-Type':'application/json'},body:body?JSON.stringify(body):undefined});
      if(!res.ok)throw Error(`GitHub ${res.status} · 请检查令牌权限、网络或分支是否更新`);
      return res.json();
    }
    message('正在核对 GitHub 版本…');
    const head=(await github('ref/heads/main')).object.sha;
    if(head!==revision)throw Error('GitHub 已有新版本，请同步后重新载入');
    const parent=await github('commits/'+head);
    let content=JSON.stringify(doc,null,2)+'\n';
    if(!isProfile){
      const meta=mode==='posts'?{topic:doc.topic}:{description:doc.description,download:doc.download};
      let header=existing?records[mode][key].header:'+++\ndraft = false\ndate = '+new Date().toISOString();
      const yaml=header.startsWith('---');
      for(const [k,v] of Object.entries({title:doc.title,...meta})){
        const line=k+(yaml?': ':' = ')+JSON.stringify(v),pattern=new RegExp('^'+k+'\\s*[:=].*$','m');
        header=pattern.test(header)?header.replace(pattern,()=>line):header+'\n'+line;
      }
      content=header+'\n'+(yaml?'---':'+++')+'\n\n'+doc.body;
    }
    const tree=[{path,mode:'100644',type:'blob',content}];
    for(const file of attachments){
      if(!/^\/(images|files)\/[\w.-]+$/.test(file)||/\.(html?|svg|js|mjs|xml|css|xhtml)$/i.test(file))throw Error('不支持此附件类型');
      const blob=cache.get(file)||await blobStore(file);if(!blob)throw Error('附件缺失：'+file);
      message('上传 '+file);
      const encoded=await new Promise((resolve,reject)=>{const reader=new FileReader();reader.onload=()=>resolve(reader.result.split(',')[1]);reader.onerror=()=>reject(reader.error);reader.readAsDataURL(blob)});
      const {sha}=await github('blobs',{content:encoded,encoding:'base64'});
      tree.push({path:'static'+file,mode:'100644',type:'blob',sha});
    }
    const next=await github('trees',{base_tree:parent.tree.sha,tree});
    if(next.sha===parent.tree.sha){message('内容与 GitHub 相同，无需发布');return;}
    const commit=await github('commits',{message:'Publish '+path,tree:next.sha,parents:[head]});
    await github('refs/heads/main',{sha:commit.sha,force:false},'PATCH');
    dirty=false;$('#release').disabled=true;
    try{if(isProfile){localStorage.removeItem(prefix+'profile');localStorage.removeItem(prefix+'profileBase')}else{delete drafts[key];store('drafts',drafts)}}catch{}
    try{await trigger(commit.sha)}catch{message('已推送 '+commit.sha.slice(0,8)+'，请等待 15 分钟定时同步。')}
  });
}
installPublisher();
