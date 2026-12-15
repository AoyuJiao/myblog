function setupJournal(){
  const toggle=document.querySelector('.site-sidebar .sidebar-toggle');
  const sidebar=document.getElementById('site-sidebar-content');
  if(toggle && sidebar){
    const shell=toggle.closest('.shell');
    const key='journal.sidebar.collapsed';
    function setCollapsed(collapsed){
      sidebar.hidden=collapsed;
      shell.toggleAttribute('data-sidebar-collapsed',collapsed);
      toggle.setAttribute('aria-expanded',String(!collapsed));
      toggle.title=collapsed?'展开侧栏':'折叠侧栏';
      toggle.setAttribute('aria-label',toggle.title);
    }
    try{setCollapsed(localStorage.getItem(key)==='true')}catch{}
    toggle.hidden=false;
    toggle.addEventListener('click',()=>{
      setCollapsed(!sidebar.hidden);
      try{localStorage.setItem(key,String(sidebar.hidden))}catch{}
    });
  }
  for (const list of document.querySelectorAll('[data-list]')) {
    const input = list.querySelector('input');
    const buttons = list.querySelectorAll('.filters button');
    const rows = Array.from(list.querySelectorAll('.result'));
    let topic = '';
    list.querySelectorAll('.search,.filters').forEach(el=>el.hidden=false);
    function update(){
      const q=input.value.trim().toLowerCase();
      buttons.forEach(button=>button.setAttribute('aria-pressed',button.dataset.key===topic));
      for(const row of rows){
        const text=[row.textContent,row.dataset.name||'',row.querySelector('time')?.dateTime||''].join(' ');
        row.hidden=!!(topic && row.dataset.topic!==topic)||!text.toLowerCase().includes(q);
      }
      for(const section of list.querySelectorAll('.year'))section.hidden=!section.querySelector('.entry:not([hidden])');
      list.querySelector('.empty').hidden=rows.some(row=>!row.hidden);
    }
    input.oninput=update;
    buttons.forEach(button=>button.onclick=()=>{topic=button.dataset.key;update()});
    list.querySelector('.empty button')?.addEventListener('click',()=>{topic='';input.value='';update();input.focus()});
    update();
  }
  for(const pre of document.querySelectorAll('.prose pre')){
    const btn=document.createElement('button');btn.textContent='复制';btn.className='copy';
    btn.onclick=async()=>{try{await navigator.clipboard.writeText(pre.querySelector('code').textContent);btn.textContent='已复制'}catch{btn.textContent='请手动复制'}setTimeout(()=>btn.textContent='复制',1600)};
    pre.prepend(btn);
  }
}
setupJournal();
