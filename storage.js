'use strict';

// Report logical payload sizes. An attachment forwarded to several chats has
// one database key, regardless of how many messages point to that key.
const bytesOf=value=>new Blob([JSON.stringify(value)]).size;
function storageSize(n){
  if(n<1024)return n+' B';
  const i=Math.min(3,Math.floor(Math.log(n)/Math.log(1024)));
  return (n/1024**i).toFixed(2)+' '+['B','KB','MB','GB'][i];
}
function nativeStorage(){
  try{return JSON.parse(window.AndroidBridge?.storageInfo?.()||'{}')}
  catch{return {}}
}
function mediaSizes(){
  const sizes=new Map();
  if(!db)return Promise.resolve(sizes);
  return new Promise((resolve,reject)=>{
    const tx=db.transaction('store');
    const req=tx.objectStore('store').openCursor(IDBKeyRange.bound('blob:','blob:\uffff'));
    req.onsuccess=()=>{
      const cursor=req.result;
      if(cursor){
        sizes.set(cursor.key,cursor.value.size);
        cursor.continue();
      }
    };
    tx.oncomplete=()=>resolve(sizes);
    tx.onabort=()=>reject(tx.error);
  });
}
function measureStorage(sizes){
  const device=nativeStorage();
  const used=referencedMedia(state),protectedKeys=allMedia(state);
  let cache=device.cache||0, attachments=0, others=state.otherOrgs.reduce((sum,org)=>sum+org.size,0);
  for(const [key,bytes] of sizes){
    if(used.has(key))attachments+=bytes;
    else if(protectedKeys.has(key))others+=bytes;
    else cache+=bytes;
  }
  const data=bytesOf({...state,otherOrgs:state.otherOrgs.map(({data,...meta})=>meta)});
  const messages=state.chats.reduce((sum,c)=>sum+bytesOf(c.msgs)-2+bytesOf(c.draft||'')-2,0);
  const records=messages+attachments;
  const settings=data-messages;
  const total=records+settings+cache+others+(device.apk||0);
  return {total,records,cache,settings,device,attachments,others};
}
function clearNativeCache(){
  const bridge=window.AndroidBridge;
  if(!bridge?.clearTemporaryCache)return Promise.resolve(true);
  return new Promise(resolve=>{
    const done=e=>{
      clearTimeout(timer);window.removeEventListener('cachecleared',done);
      resolve(e?.detail==='ok');
    };
    const timer=setTimeout(done,10000);
    window.addEventListener('cachecleared',done);
    try{bridge.clearTemporaryCache()}catch{done()}
  });
}
function storagePage(){
  const el=prefsPage('存储空间',empty('正在统计本机数据…','folder'),'usage-page');
  const body=$('.page-body',el);
  const card=(key,name,n,desc,action='',caption='')=>`<section class="usage-item" data-part="${key}">
    ${action?btn(action,caption,'usage-btn'):''}
    <b>${name}</b><div class="usage-size">${storageSize(n)}</div><p>${desc}</p></section>`;
  let running=false;
  async function draw(){
    const old=body.scrollTop;
    try{
      const {total,cache,records,settings,device,attachments,others}=measureStorage(await mediaSizes());
      if(!layers.contains(el))return;
      const percent=100*total/device.total;
      const hint=device.total?(percent<.01?'占手机存储空间不到 0.01%':`约占手机存储空间的 ${percent.toFixed(2)}%`):'按本机记录和附件大小估算';
      body.innerHTML=`<div class="usage-total">佱㐀徽琂已用空间
        <div>${storageSize(total)}</div><p>${hint}</p></div>
        <div class="usage-card">
        ${card('cache','缓存',cache,window.classnotePWA?'清理未使用的附件和预览，保留离线应用、聊天、收藏和设置。':'统计临时照片和不再使用的附件。清理时也会释放预览和网页缓存，保留聊天、收藏和设置。','clearCache','清理')}
        ${card('records','聊天记录',records,`其中附件占 ${storageSize(attachments)}。仅管理当前企业的会话，可清理附件或清空所选会话的消息。`,'manageRecords','管理')}
        ${others?card('otherOrgs','其他企业',others,'包含其他企业的会话、附件和资料。切换到对应企业后可管理其聊天记录。'):''}
        ${card('settings','头像、资料与设置',settings,'包括自定义头像、成员资料、标签和显示设置。')}
        ${device.apk?card('app','必要文件',device.apk,'应用安装包及内置资源，正常使用需要保留。'):''}
        </div>
        <p class="usage-foot">同一份转发附件只计一次。以上为估算值，不含数据库额外开销和无法计量的系统缓存。</p>`;
      body.scrollTop=old;
    }catch{
      body.innerHTML=empty('暂时无法读取存储数据','folder')+`<div class="empty-ops">${btn('retryStorage','重试','secondary')}</div>`;
    }
  }
  el.recalculate=draw;
  el.clear=()=>{
    if(running)return;
    dialog('清理缓存','<p>将移除临时照片、无引用的附件和预览缓存。不会删除聊天记录、收藏和设置。</p>',async()=>{
      pop();
      running=true;
      const button=$('[data-do=clearCache]',el);
      $('[data-do=manageRecords]',el).disabled=true;
      button.disabled=true;button.textContent='清理中';
      const [safe,native]=await Promise.all([cleanMedia(),clearNativeCache()]);
      releasePreviews();
      if(chat)renderChat();
      running=false;
      await draw();
      toast(safe&&native?'缓存已清理':'部分缓存未能清理，请重试');
    },'清理');
  };
  draw();
}
function storageManagePage(){
  const owner=topLayer();
  const el=prefsPage('管理聊天记录','','manage-storage');
  const body=$('.page-body',el);
  const kinds={media:'图片、视频和文件',image:'仅图片',video:'仅视频',file:'仅文件',all:'全部消息'};
  let mode='media',chosen=new Set(),sizes,entries=[],working=false;
  body.innerHTML=`<div class="usage-options"><label>清理范围<select aria-label="清理范围">${Object.entries(kinds).map(([key,name])=>`<option value="${key}">${name}</option>`).join('')}</select></label>
    <p class="manage-hint"></p></div><div class="record-list">${empty('正在统计聊天记录…','folder')}</div>`;
  $('.surface',el).insertAdjacentHTML('beforeend',`<div class="usage-footer">${btn('allRecords','全选','blue')}
    <span class="grow"></span>${btn('clearRecords','清理','primary')}</div>`);
  const select=$('select',el),list=$('.record-list',el);
  const submit=$('[data-do=clearRecords]',el);
  const allBtn=$('[data-do=allRecords]',el);
  submit.disabled=allBtn.disabled=true;
  el.closed=()=>owner?.recalculate?.();
  const matches=m=>mode==='all'||(m.media&&(mode==='media'||m.type===mode));
  function summarize(){
    const rows=entries.filter(e=>chosen.has(e.c.id));
    const keep=new Set(state.otherOrgs.flatMap(org=>org.media)),removed=new Set();
    let bytes=0,count=0,stars=0;
    for(const row of rows){
      count+=row.count;bytes+=row.metadata;stars+=row.stars;
      for(const key of row.keys)removed.add(key);
    }
    for(const c of state.chats){
      const include=chosen.has(c.id);
      for(const m of c.msgs)if(m.media&&(!include||!matches(m)))keep.add(m.media);
    }
    for(const key of removed)if(!keep.has(key))bytes+=sizes.get(key)||0;
    return {rows,count,bytes,stars};
  }
  function footer(){
    const {bytes,rows}=summarize();
    allBtn.disabled=!entries.length||working;
    allBtn.textContent=entries.length&&rows.length===entries.length?'取消全选':'全选';
    $('.usage-footer span',el).textContent=rows.length?`预计释放 ${storageSize(bytes)}`:'请选择会话';
    submit.textContent=rows.length?`清理 (${rows.length})`:'清理';
    submit.disabled=working||!rows.length;
    for(const item of all('.record-item',el))item.setAttribute('aria-pressed',String(chosen.has(item.dataset.val)));
  }
  function draw(){
    if(!sizes)return;
    entries=[];
    for(const c of state.chats){
      const messages=c.msgs.filter(matches);
      if(!messages.length&&!(mode==='all'&&c.draft))continue;
      const keys=new Set(messages.map(m=>m.media).filter(Boolean));
      // Include the separating comma if part of the message list survives.
      const metadata=bytesOf(messages)-2+(messages.length<c.msgs.length?1:0)+(mode==='all'?bytesOf(c.draft||'')-2:0);
      let size=metadata;
      for(const k of keys)size+=sizes.get(k)||0;
      entries.push({c,count:messages.length,size,metadata,keys,stars:messages.filter(m=>m.star).length});
    }
    entries.sort((a,b)=>b.size-a.size);
    $('.manage-hint',el).textContent=mode==='all'?'清空所选会话的所有消息、收藏和草稿。会话、成员和标签保留。':
      '仅删除所选类型的消息，文字保留。其他会话仍在使用的附件会继续保留。';
    list.innerHTML=entries.map(({c,count,size})=>btn('chooseRecord',
      `<span class="check">${icon('check',15)}</span>${chatAvatar(c)}
       <span class="grow cut">${esc(titleOf(c))}<small>${count} 条消息${c.hidden?' · 已隐藏':''}${mode==='all'&&c.draft?' · 含草稿':''}</small></span>
       <small>${storageSize(size)}</small>`,'record-item','',c.id)).join('')||empty('没有可清理的记录','folder');
    footer();
  }
  async function loadSizes(){
    try{sizes=await mediaSizes();draw()}
    catch{sizes=null;list.innerHTML=empty('暂时无法读取附件，请返回重试','folder');submit.disabled=allBtn.disabled=true}
  }
  select.onchange=()=>{mode=select.value;chosen.clear();draw()};
  el.choose=k=>{if(!working){if(chosen.has(k))chosen.delete(k);else chosen.add(k);footer()}};
  el.selectAll=()=>{chosen=new Set(chosen.size===entries.length?[]:entries.map(e=>e.c.id));footer()};
  el.confirmClear=()=>{
    if(working||!chosen.size)return;
    const {rows,count,stars}=summarize();
    const target=rows.length===1?`“${titleOf(rows[0].c)}”`:rows.length+' 个会话';
    const text=`将从${target}中删除 ${count} 条消息${stars?'，含 '+stars+' 条收藏':''}${mode==='all'?'，并清空草稿':''}。此操作无法撤销。`;
    const dialogEl=dialog('确认清理',`<p>${esc(text)}</p>`,async()=>{
      if(working)return;
      working=true;
      select.disabled=submit.disabled=allBtn.disabled=true;
      submit.textContent='清理中';
      $('.danger',dialogEl).disabled=true;
      const originals=rows.map(({c})=>[c,{...c}]);
      for(const {c} of rows){
        c.msgs=c.msgs.filter(m=>!matches(m));
        if(c.pin&&!c.msgs.some(m=>m.id===c.pin))c.pin=null;
        if(mode==='all')Object.assign(c,{draft:'',draftTime:0,unread:0});
      }
      const saved=await persist();
      if(!saved)for(const [c,prior] of originals)Object.assign(c,prior);
      if(topLayer()===dialogEl)pop();
      if(saved){
        if(chat&&chosen.has(chat.id)){
          if(!findMsg(quoted?.id))quoted=null;
          selection=null;renderChat();
        }
        renderRail();
        const cleaned=await cleanMedia();
        toast(cleaned?'已清理所选记录':'消息已清理，剩余缓存可稍后清理');
        chosen.clear();
      }
      working=false;
      select.disabled=false;
      await loadSizes();
      if(!layers.contains(el))owner?.recalculate?.();
    },'确认清理',true);
  };
  loadSizes();
}
Object.assign(actions,{
  retryStorage:()=>topLayer().recalculate(),
  clearCache:()=>topLayer().clear(),
  manageRecords:storageManagePage,
  chooseRecord:k=>topLayer().choose(k),
  allRecords:()=>topLayer().selectAll(),
  clearRecords:()=>topLayer().confirmClear()
});
