'use strict';

// Chat markers are separate from collections of individual messages.
let activeFilter='all';
const categories=[
  ['all','全部'],['unread','未读'],['mentions','@我'],['direct','单聊'],
  ['group','群聊'],['internal','内部聊天'],['external','外部聊天'],['star','标记']
];
function initLabels(){
  // Migrate existing conversations in place without touching message IDs.
  if(!Array.isArray(state.labels)){
    state.labels=[];
    persist();
  }
}
function filterOptions(){
  const options=categories.map(([key,name])=>({key,name,symbol:key}));
  if(state.chats.some(c=>c.hidden))options.push({key:'hidden',name:'已隐藏',symbol:'internal'});
  return options.concat(state.labels.map(l=>({key:l.id,name:l.name,symbol:'label'})));
}
function mentionsMe(c){
  if(!c.group)return false;
  const names=[state.me.name,state.me.note,'所有人','我'].filter(Boolean);
  return c.msgs.some(m=>m.type==='text'&&!m.revoked&&m.from!==ME&&names.some(name=>m.text.includes('@'+name)));
}
function filteredChats(){
  return sorted().filter(c=>{
    if(activeFilter==='hidden')return !!c.hidden;
    if(c.hidden)return false;
    switch(activeFilter){
      case 'all':return true;
      case 'unread':return c.unread>0;
      case 'mentions':return mentionsMe(c);
      case 'direct':return !c.group;
      case 'group':return c.group;
      case 'internal':return isInternalChat(c);
      case 'external':return !isInternalChat(c);
      case 'star':return !!c.marked;
      default:return c.labelIds?.includes(activeFilter);
    }
  });
}
function changeFilter(key){
  activeFilter=key;
  renderRail();
  $('.chats',rail).scrollTop=0;
}
function showAllChats(){changeFilter('all')}
function filterBar(){
  const options=filterOptions();
  const current=options.find(o=>o.key===activeFilter)||options[0];
  activeFilter=current.key;
  const main=btn('filters',filterIcon(current.symbol,18)+`<span class="cut">${esc(current.name)}</span>`+icon('down',11),
    'filter-trigger'+(activeFilter==='all'?'':' filtered')+(current.name.length>2?' long-filter':''),current.name);
  const other=[['calendar','日程'],['todo','待办'],['meeting','会议']].map(([i,t])=>
    btn('shortcut',filterIcon(i,18)+t,'','',t)).join('');
  return `<div class="filter-bar">${main}${other}</div>`;
}
function openFilters(anchor){
  const box=anchor.getBoundingClientRect();
  anchor.classList.add('expanded');
  anchor.setAttribute('aria-expanded','true');
  const list=filterOptions().map(o=>btn('filter',filterIcon(o.symbol)+`<span class="cut">${esc(o.name)}</span>`,
    'filter-option'+(o.key===activeFilter?' chosen':''),'',o.key)).join('');
  const popup=layer(list+btn('manageLabels',icon('edit',19)+'管理标签','filter-option manage-link'),'filter-pop',()=>{
    anchor.classList.remove('expanded');
    anchor.setAttribute('aria-expanded','false');
  });
  const surface=$('.surface',popup);
  const y=Math.max(box.bottom,$('.home-head',rail).getBoundingClientRect().bottom);
  surface.style.top=y+'px';
  surface.style.left=box.left+8+'px';
  surface.style.maxHeight=Math.max(0,Math.min(innerHeight*.66,innerHeight-y-10))+'px';
  const chosen=$('.chosen',surface);
  if(chosen&&chosen.offsetTop+chosen.offsetHeight>surface.clientHeight)surface.scrollTop=chosen.offsetTop-48;
}
function chatMenu(c,anchor){
  const rect=anchor.getBoundingClientRect();
  anchor.classList.add('pressing');
  const popup=menu([
    [null,c.unread?'标为已读':'标为未读',()=>{c.unread=c.unread?0:1;refresh()}],
    [null,c.pinned?'取消置顶':'置顶',()=>{c.pinned=!c.pinned;refresh()}],
    [null,'添加...',()=>markSheet(c)],
    [null,c.hidden?'恢复显示':'不显示',()=>{
      c.hidden=!c.hidden;
      if(c.hidden&&chat===c)exitChat();
      refresh();topLayer()?.updateResults?.();
      toast(c.hidden?'已隐藏，可在“全部”中查看':'已恢复显示');
    }],
    [null,'删除',()=>eraseChat(c)],
    [null,'设置未读数',()=>unreadDialog(c)],
    [null,c.muted?'关闭免打扰':'消息免打扰',()=>{c.muted=!c.muted;refresh()}],
    [null,'会话设置',()=>settings(c)]
  ],'','chat-pop');
  popup.closed=()=>anchor.classList.remove('pressing');
  const surface=$('.surface',popup);
  surface.style.left=Math.max(8,rect.right-150)+'px';
  const y=rect.top+rect.height/2;
  const top=Math.max(safeTop()+8,Math.min(y,innerHeight-surface.offsetHeight-8));
  surface.style.top=top+'px';
  surface.style.transformOrigin='center '+(y-top)+'px';
}
function markSheet(c,closed){
  const sheet=layer(`<div class="sheet-handle"><i></i></div><div class="mark-body"></div>`,'sheet marks',closed);
  sheet.targetChat=c;
  const draw=()=>{
    const body=$('.mark-body',sheet);
    const scroll=body.scrollTop;
    const line=(act,symbol,name,checked,key='')=>btn(act,filterIcon(symbol)+`<span class="grow cut">${esc(name)}</span>`+
      (checked?icon('check',18):''),'mark-row'+(checked?' selected':''),'',key);
    body.innerHTML=`<div class="mark-card">${line('markChat','star','标记',c.marked)}</div>
      <div class="mark-heading">聊天标签${btn('newLabel',icon('plus',15)+'新建标签','blue')}</div>
      <div class="mark-card">${state.labels.map(l=>line('chatLabel','label',l.name,c.labelIds?.includes(l.id),l.id)).join('')}</div>
      ${btn('manageLabels','管理标签','manage-bottom')}`;
    for(const el of all('.mark-row',sheet))el.setAttribute('aria-pressed',String(el.classList.contains('selected')));
    body.scrollTop=scroll;
  };
  sheet.drawMarks=draw;
  const handle=$('.sheet-handle',sheet);
  let startY;
  handle.onpointerdown=e=>{startY=e.clientY;handle.setPointerCapture(e.pointerId)};
  handle.onpointerup=e=>{if(e.clientY-startY>35&&sheet===topLayer())pop()};
  draw();
}
function refreshMarks(){
  persist();renderRail();
  for(const layer of layers.children){
    layer.updateResults?.();
    layer.drawMarks?.();
  }
}
function editLabel(label){
  const owner=topLayer();
  const dlg=dialog(label?'重命名标签':'新建标签',`<input placeholder="请输入标签名称" aria-label="标签名称" maxlength="24" value="${esc(label?.name||'')}">`,()=>{
    const name=input.value.trim();
    if(!name)return toast('请填写标签名称');
    const normalized=s=>s.normalize('NFKC').toLowerCase();
    if(state.labels.some(l=>l!==label&&normalized(l.name)===normalized(name)))return toast('此标签已存在');
    if(label)label.name=name;
    else{
      const item={name,id:id()};
      state.labels.unshift(item);
      const c=owner.targetChat;
      if(c)c.labelIds=[...(c.labelIds||[]),item.id];
    }
    pop();refreshMarks();
    if(!label){
      const scroll=$('.mark-body,.page-body',owner);
      if(scroll)scroll.scrollTop=0;
    }
  },label?'保存':'创建');
  const input=$('input',dlg);
  input.onkeydown=e=>{if(e.key==='Enter'&&!e.isComposing)dlg.submit()};
  input.focus();input.select();
}
function manageLabels(){
  if(topLayer().classList.contains('filter-pop'))pop();
  const el=page('管理标签','',()=>editLabel(),'新建');
  el.drawMarks=()=>{
    const root=$('.page-body',el);
    const scroll=root.scrollTop;
    root.innerHTML='<div class="block">'+state.labels.map(l=>{
      const used=state.chats.filter(c=>c.labelIds?.includes(l.id)).length;
      return `<div class="label-editor">
       ${btn('renameLabel',filterIcon('label')+`<span class="grow cut">${esc(l.name)}</span><small>${used} 个会话</small>`+icon('edit',17),'','',l.id)}
       ${ib('deleteLabel','trash','删除标签 '+l.name,l.id,19)}
       </div>`;
    }).join('')+'</div>'+(state.labels.length?'':empty('还没有标签，点右上角新建','edit'));
    root.scrollTop=scroll;
  };
  el.drawMarks();
}
Object.assign(actions,{
  filters:(_,anchor)=>openFilters(anchor),
  filter:key=>{pop();changeFilter(key)},
  showAll:showAllChats,
  shortcut:name=>toast(name+'仅展示入口'),
  markChat:()=>{const c=topLayer().targetChat;c.marked=!c.marked;refreshMarks()},
  chatLabel:key=>{
    const c=topLayer().targetChat;
    const labels=new Set(c.labelIds||[]);
    if(labels.has(key))labels.delete(key);else labels.add(key);
    c.labelIds=[...labels];refreshMarks();
  },
  newLabel:()=>editLabel(),manageLabels,
  renameLabel:key=>editLabel(state.labels.find(l=>l.id===key)),
  deleteLabel:key=>{
    const l=state.labels.find(item=>item.id===key);
    confirmAction('删除标签',`删除“${l.name}”后，已关联的会话和聊天记录都会保留。`,()=>{
      state.labels=state.labels.filter(item=>item!==l);
      for(const c of state.chats)if(c.labelIds)c.labelIds=c.labelIds.filter(k=>k!==key);
      if(activeFilter===key)activeFilter='all';
      refreshMarks();
    });
  }
});
