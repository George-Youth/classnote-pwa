'use strict';
const $=(q,root=document)=>root.querySelector(q);
const all=(q,root=document)=>Array.from(root.querySelectorAll(q));
const esc=s=>String(s??'').replace(/[&<>"']/g,k=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[k]));
const rail=$('#rail'), detail=$('#detail'), layers=$('#layers');
// The native inset is in display pixels. A rotation or a density change
// can arrive before or after the page loads.
if(window.AndroidBridge?.statusInsetPx){
  let pixels=AndroidBridge.statusInsetPx();
  const applyInset=()=>document.documentElement.style.setProperty('--safe-top',pixels/devicePixelRatio+'px');
  window.addEventListener('statusinset',event=>{pixels=event.detail;applyInset()});
  window.addEventListener('resize',applyInset);
  applyInset();
}
const safeTop=()=>parseFloat(getComputedStyle($('#app')).paddingTop)||0;
let chat=null, speaker=ME, quoted=null, selection=null, panel='', tab=0;
const wide=matchMedia('(min-width: 820px)');
const actions={};
const tabs=[['chat','消息'],['mail','邮件'],['doc','文档'],['work','工作台'],['book','通讯录']];
const nameOf=p=>p?.note||p?.name||'已移出的成员';
const members=c=>[state.me,...c.members.filter(p=>!p.removed)];
const who=(c,key)=>key===ME?state.me:c.members.find(p=>p.id===key);
const isSelfChat=c=>!c.group&&c.contactId===ME;
const directPeer=c=>isSelfChat(c)?state.me:c.members[0];
const titleOf=c=>c.group?(c.note||c.name):nameOf(directPeer(c));
const isInternalChat=c=>c.group?!!c.internal:!!c.contactId&&!c.studentId;
const findChat=key=>state.chats.find(c=>c.id===key);
const findMsg=key=>chat?.msgs.find(m=>m.id===key);
const last=c=>c.msgs[c.msgs.length-1];
const recent=c=>c.draftTime||last(c)?.t||c.created;
const sorted=()=>state.chats.slice().sort((a,b)=>Number(b.pinned)-Number(a.pinned)||recent(b)-recent(a));
const unreadTotal=()=>state.chats.reduce((s,c)=>s+(c.muted||c.hidden?0:c.unread),0);
const count=n=>n>99?'99+':n;
const badge=n=>n?`<b class="badge">${count(n)}</b>`:'';
const pad=n=>String(n).padStart(2,'0');
function dateLabel(ts,full=false) {
  const d=new Date(ts), now=new Date();
  const mins=pad(d.getHours())+':'+pad(d.getMinutes());
  const days=Math.round((new Date(now).setHours(0,0,0,0)-new Date(d).setHours(0,0,0,0))/86400000);
  if(!days)return mins;
  const date=days===1?'昨天':days>1&&days<7?'星期'+'日一二三四五六'[d.getDay()]:
    (d.getFullYear()===now.getFullYear()?'':d.getFullYear()+'年')+(d.getMonth()+1)+'月'+d.getDate()+'日';
  return full?date+' '+mins:date;
}
function listTime(ts){
  const age=Math.floor((Date.now()-ts)/60000);
  if(age>=0&&age<60)return age?age+'分钟前':'刚刚';
  const date=new Date(ts), today=new Date();
  const days=Math.round((today.setHours(0,0,0,0)-date.setHours(0,0,0,0))/86400000);
  if(days>=0&&days<7)return dateLabel(ts);
  return (date.getFullYear()===today.getFullYear()?'':date.getFullYear()+'/')+
    (date.getMonth()+1)+'/'+date.getDate();
}
function refreshTimes(){
  for(const el of all('time[data-ts]'))el.textContent=listTime(Number(el.dataset.ts));
}
setInterval(refreshTimes,60000);
document.addEventListener('visibilitychange',()=>{if(!document.hidden)refreshTimes()});
function localTime(ts) {
  const d=new Date(ts);
  return `${d.getFullYear()}-${pad(d.getMonth()+1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}
function summary(m) {
  if(!m)return '';
  if(m.revoked)return '撤回了一条消息';
  return ({image:'[图片]',video:'[视频]',file:'[文件] '+m.text,voice:`[语音] ${m.seconds}″`,bundle:'[聊天记录] '+m.title})[m.type]||m.text;
}
function avatar(p,cls='') {
  const src=typeof p?.avatar==='string'?p.avatar:window.presetAvatars[p?.avatar??0];
  return `<img class="ava ${cls}" alt="" draggable="false" src="${esc(src)}">`;
}
function chatAvatar(c,cls='') {
  if(!c.group)return avatar(directPeer(c),cls);
  if(c.avatar!=null)return avatar(c,cls);
  const list=members(c).slice(0,9);
  return `<span class="ava mosaic ${list.length<=4?'few':''} ${cls}">${list.map(p=>avatar(p)).join('')}</span>`;
}
function btn(action,html,cls='',label='',val=''){
  return `<button type="button" class="${cls}" data-do="${action}" data-val="${esc(val)}"${label?` aria-label="${esc(label)}" title="${esc(label)}"`:''}>${html}</button>`;
}
const ib=(a,i,label,v='',size=23)=>btn(a,icon(i,size),'ib',label,v);
function row(a,title,right='',v='',cls=''){
  return btn(a,`<span>${title}</span><span class="right">${right}${icon('next',17)}</span>`,'row '+cls,'',v);
}
function toggle(a,title,checked){
  return btn(a,`${title}<span class="switch ${checked?'on':''}"></span>`,'row');
}
function empty(text,i='chat'){return `<div class="empty">${icon(i,44)}<p>${esc(text)}</p></div>`}
let toastTimer;
function toast(message) {
  clearTimeout(toastTimer);
  $('#toast').textContent=message;
  $('#toast').classList.add('show');
  toastTimer=setTimeout(()=>$('#toast').classList.remove('show'),2150);
}
function topLayer(){return layers.lastElementChild}
function layer(html,cls='sheet',closed) {
  finishChatMotion();
  const el=document.createElement('div');
  el.className='layer '+cls;
  el.innerHTML=`<div class="surface">${html}</div>`;
  if(el.classList.contains('sheet'))el.insertAdjacentHTML('beforeend','<div class="sheet-shade" aria-hidden="true"></div>');
  el.closed=closed;
  layers.append(el);
  navMotion.layer(el,false);
  el.addEventListener('click',e=>{if(e.target===el&&el===topLayer()&&Date.now()>=heldUntil)pop()});
  return el;
}
function pop(){
  const el=topLayer();
  if(!el||el.savingBatch)return;
  navMotion.layer(el,true);
  el.closed?.();
}
function popAll(source){
  navMotion.finish();
  while(topLayer()){
    const el=topLayer();
    if(el===source)navMotion.retire(el);else el.remove();
    el.closed?.();
  }
}
function page(title,html,save,saveTitle='完成',cls=''){
  const el=layer(`<header>${ib('pop','back','返回')}<strong>${esc(title)}</strong>${save?btn('submit',saveTitle,'primary small'):'<i class="ib"></i>'}</header>
    <div class="page-body">${html}</div>`,'page '+cls);
  el.submit=save;
  return el;
}
function dialog(title,html,save,saveTitle='确定',danger=false,style=''){
  const el=layer(`<h3>${esc(title)}</h3>${html}<footer>${btn('pop','取消')}${btn('submit',saveTitle,danger?'danger':'blue')}</footer>`,('dialog '+style).trim());
  el.submit=save;
  return el;
}
function confirmAction(title,text,fn,ok='删除'){
  dialog(title,`<p>${esc(text)}</p>`,()=>{pop();fn()},ok,true);
}
function menu(items,title='',style='sheet',anchor) {
  const el=layer((title?`<div class="sheet-title">${esc(title)}</div>`:'')+
    items.filter(Boolean).map(([i,t,fn,cls],idx)=>btn('menu',`${i?icon(i,21):''}${t}`,'menu-item '+(cls||''),'',idx)).join('')+
    (style==='sheet'?btn('pop','取消','cancel'):''),style);
  el.items=items.filter(Boolean);
  if(anchor){
    const r=anchor.getBoundingClientRect();
    $('.surface',el).style.cssText=`top:${r.bottom+4}px;left:${Math.max(8,Math.min(r.right-170,window.innerWidth-190))}px`;
  }
  return el;
}
function pickFile(accept,fn,multiple=false,capture=false) {
  const input=$('#picker');
  input.value=''; input.accept=accept; input.multiple=multiple;
  if(capture)input.setAttribute('capture','environment');else input.removeAttribute('capture');
  input.onchange=async()=>{
    const files=Array.from(input.files);
    input.onchange=null;
    if(files.length)try{await fn(multiple?files:files[0])}catch(err){toast(err.message||'文件读取失败')}
    input.value='';
    if(capture)window.AndroidBridge?.finishedCapture?.();
  };
  input.click();
}
Object.assign(actions,{
  pop, submit:()=>topLayer()?.submit?.(),
  menu:i=>{const fn=topLayer().items[i][2];pop();fn()},
  open:(key,row)=>enterChat(findChat(key),null,row),
  tab:key=>{
    const changed=tab!==Number(key);
    navMotion.finish();
    tab=Number(key);
    if(tab)exitChat();else renderRail();
    if(changed)$('.chats',rail).scrollTop=0;
  },
  create:(_,el)=>menu([['group','新建群聊',()=>createGroup()],['person','我的资料',()=>profile(state.me)]],'','drop',el),
  homeProfile:()=>myPage(),
  foldPins:()=>{state.pinsFolded=!state.pinsFolded;persist();renderRail();$('.chats',rail).scrollTop=0},
  search:()=>globalSearch('all'),
  openDirectory:()=>actions.tab(4),
  newGroup:()=>createGroup()
});
function preview(c){
  if(c.draft&&chat!==c)return '<span class="danger">[草稿] </span>'+faces.format(c.draft);
  const m=last(c);
  if(!m)return '';
  const prefix=m.type==='system'?'':m.revoked?(m.from===ME?'你':nameOf(who(c,m.from))):
    c.group&&m.from!==ME?nameOf(who(c,m.from))+': ':'';
  return esc(prefix)+faces.format(summary(m));
}
function chatRow(c) {
  const unread=c.unread?(c.muted?'<b class="badge dot"></b>':badge(c.unread)):'';
  const label=isInternalChat(c)?'':c.group?'<small class="tag">外部</small>':'<span class="wx">@微信</span>';
  return btn('open',`<span class="face">${chatAvatar(c)}${unread}</span>
    <span class="list-info"><span class="list-line"><span class="name cut">${esc(titleOf(c))}</span>${label}<time data-ts="${recent(c)}">${listTime(recent(c))}</time></span>
    <span class="list-line"><span class="cut preview">${c.muted&&c.unread?'['+c.unread+'条] ':''}${preview(c)}</span>${c.marked?'<span class="chat-star" aria-label="已标记">'+filterIcon('star',14)+'</span>':''}${c.muted?homeIcon('muted'):''}</span></span>`,
    'chat-row'+(c.pinned?' pinned':'')+(c===chat?' current':''),'',c.id);
}
function chatList(){
  const chats=filteredChats();
  if(!chats.length&&activeFilter!=='all')return empty('暂无符合条件的会话','search')+'<div class="empty-ops">'+btn('showAll','查看全部会话','secondary')+'</div>';
  if(!chats.length)return empty('还没有消息')+`<div class="empty-ops">${btn('openDirectory','打开通讯录','primary')}${btn('newGroup','新建群聊','secondary')}</div>`;
  if(activeFilter!=='all')return chats.map(chatRow).join('');
  const fixed=chats.filter(c=>c.pinned),folded=state.pinsFolded;
  let html='';
  if(fixed.length){
    const n=fixed.reduce((sum,c)=>sum+(c.muted?0:c.unread),0);
    if(!folded)html+=fixed.map(chatRow).join('');
    html+=btn('foldPins',`<span class="fold-symbol">${homeIcon('fold')}${folded?badge(n):''}</span>
      <span class="grow">${folded?'展开置顶聊天 ('+fixed.length+')':'折叠置顶聊天'}</span>${icon('down',16)}`,
      'fold-pins'+(folded?' collapsed':''));
  }
  return html+chats.filter(c=>!c.pinned).map(chatRow).join('');
}
function renderRail(){
  const scroll=$('.chats',rail)?.scrollTop||0;
  const unread=unreadTotal();
  const hasOrg=!!state.orgId;
  $('#app').classList.toggle('no-enterprise',!hasOrg);
  const title=tab===4&&hasOrg?state.org:tabs[tab][1];
  const content=!hasOrg?enterpriseWelcome():tab===3?studentWorkbench():tab===4?studentBookHTML():tab?'':filterBar()+chatList();
  const tools=!hasOrg?'':!tab?btn('search',homeIcon('search'),'home-action','搜索')+
    btn('create',homeIcon('add'),'home-action','新建会话'):tab>=3?studentHeaderActions(tab):'';
  rail.setAttribute('aria-label',tab?tabs[tab][1]:'消息列表');
  rail.innerHTML=`<header class="home-head">${btn('homeProfile',homeIcon('menu'),'mine','我的资料')}
    <strong class="cut" aria-label="${!tab&&unread?'消息，'+unread+' 条未读':tabs[tab][1]}">${esc(title)}</strong>
    ${tools}</header>
    <div class="chats scroll${hasOrg&&tab===3?' workbench':''}">${content}</div>
    <nav aria-label="主导航">${tabs.map(([i,t],n)=>btn('tab',`<span>${homeIcon(i,n===tab)}${!n?badge(unread):''}</span>${t}`,n===tab?'active':'','',n)).join('')}</nav>`;
  $('nav .active',rail).setAttribute('aria-current','page');
  $('.chats',rail).scrollTop=scroll;
}
function renderIdle(){
  detail.innerHTML=tab||!state.orgId?'':`<div class="idle"><img src="launcher.svg" width="62" height="62" alt=""><h3>佱㐀徽琂</h3>${btn('openDirectory','打开通讯录','primary')}${btn('newGroup','新建群聊','secondary')}</div>`;
}
// Reading a conversation normally changes only two badges. Preserve the
// actual list (including decoded avatars) under the moving chat.
function updateReadBadges(c,row){
  if(!row?.matches('.chat-row')||row.dataset.val!==c.id||!rail.contains(row)){
    row=all('.chat-row',rail).find(r=>r.dataset.val===c.id);
  }
  if(!row)return false;
  $('.face .badge',row)?.remove();
  // Muted conversations also show the unread count in the preview.
  if(c.muted)$('.preview',row).innerHTML=preview(c);
  const total=unreadTotal();
  $('.home-head strong',rail).setAttribute('aria-label',total?'消息，'+total+' 条未读':'消息');
  const counter=$('nav .badge',rail);
  if(counter){
    if(total)counter.textContent=count(total);else counter.remove();
  }
  return true;
}
// Both panels stay laid out during the slide. Keep the outgoing history (and
// its media URLs) alive until it leaves the screen, even on a quick reversal.
let chatMotion=null,railNeedsUpdate=false;
function clearDetail(){
  renderIdle();
  releasePreviews();
}
function finishChatMotion(){
  if(!chatMotion)return chat?1:0;
  const {slide,from,to,source}=chatMotion;
  const progress=slide.effect.getComputedTiming().progress||0;
  chatMotion=null;
  slide.onfinish=null;
  slide.cancel();
  source?.remove();
  $('#app').classList.remove('chat-moving');
  detail.inert=false;
  if(!chat)clearDetail();
  return from+(to-from)*progress;
}
function moveChat(from,to,source){
  if(wide.matches||!navMotion.enabled()||from===to){
    if(!to)clearDetail();
    return;
  }
  $('#app').classList.add('chat-moving');
  detail.inert=!to;
  if(source)source.classList.add('chat-source');
  const timing=navMotion.timing(from,to);
  const slide=navMotion.slide(detail,from,to,timing);
  chatMotion={slide,from,to,source};
  slide.onfinish=()=>{if(chatMotion?.slide===slide)finishChatMotion()};
}
wide.addListener(()=>{
  navMotion.finish();
  finishChatMotion();
  // Opening from the mobile list leaves that list untouched until it is shown again.
  if(wide.matches&&chat)renderRail();
});
navMotion.allow.addListener(finishChatMotion);
function enterChat(c,focusId,row){
  if(!c||!state.chats.includes(c))return;
  const animate=!wide.matches&&navMotion.enabled();
  const source=animate&&topLayer()?.matches('.page')?topLayer():null;
  const from=finishChatMotion();
  const changed=c.hidden||c.unread;
  railNeedsUpdate=!!(tab||topLayer()||c.hidden||wide.matches||activeFilter==='unread');
  popAll(source);tab=0;chat=c;speaker=ME;quoted=null;selection=null;panel='';
  if(c.hidden){c.hidden=false;activeFilter='all'}
  c.unread=0;
  if(changed){
    if(!railNeedsUpdate)railNeedsUpdate=!updateReadBadges(c,row);
    persist();
  }
  if(animate&&(source||from<1))$('#app').classList.add('chat-moving');
  $('#app').classList.add('inside');
  if(wide.matches)renderRail();
  renderChat(true,focusId);
  if(focusId)focusMessage(focusId);
  moveChat(source?0:from,1,source);
}
function exitChat(animate=false){
  const from=finishChatMotion();
  if(detail.contains(document.activeElement))document.activeElement.blur();
  const redraw=!animate||wide.matches||railNeedsUpdate;
  chat=null;quoted=null;selection=null;panel='';speaker=ME;
  if(animate)moveChat(from,0);else clearDetail();
  $('#app').classList.remove('inside');
  if(redraw)renderRail();
}
function refresh(bottom=false){
  persist();
  if(!chat||wide.matches)renderRail();else railNeedsUpdate=true;
  if(chat)renderChat(bottom);else renderIdle();
}
function eraseChat(c){
  confirmAction('删除会话',`将删除与“${titleOf(c)}”相关的所有消息和收藏，无法恢复。`,()=>{
    popAll();
    state.chats=state.chats.filter(x=>x!==c);
    if(c===chat)exitChat();
    refresh();cleanMedia();
  });
}
function unreadDialog(c,done){
  const dlg=dialog('设置未读数',`<input type="number" inputmode="numeric" min="0" max="9999" value="${c.unread}" aria-label="未读数">`,()=>{
    const v=$('input',dlg).value;
    if(!/^\d{1,4}$/.test(v))return toast('请输入 0 到 9999 之间的整数');
    c.unread=Number(v);pop();refresh();done?.();
  });
  $('input',dlg).select();
}
function searchView(title,description,results,cls=''){
  const el=layer(`<header role="search" aria-label="${esc(title)}">${ib('pop','arrow','返回','',26)}
    <input type="search" aria-label="${esc(title)}" placeholder="${esc(title)}" aria-description="${esc(description)}"
      enterkeyhint="search" autocomplete="off"></header>
    <div class="page-body">${results}</div>`,('page search-page '+cls).trim());
  // Keep focus inside the initiating tap, including on mobile keyboards.
  $('input',el).focus({preventScroll:true});
  return el;
}
function searchPage(scope=null,favorites=false) {
  const results='<div id="results"></div>';
  const el=favorites?page('我的收藏',`<div class="search-wrap"><label class="search">${icon('search',18)}
    <input placeholder="搜索聊天记录" aria-label="搜索收藏" type="search"></label></div>${results}`):
    searchView('查找聊天记录','搜索聊天记录',results);
  const input=$('input',el);
  function show(){
    const q=input.value.trim().toLowerCase(), hits=[];
    let html='';
    const matches=str=>str.toLowerCase().includes(q);
    for(const c of scope?[scope]:sorted()){
      for(const m of c.msgs.slice().reverse()){
        if((favorites&&!m.star)||m.revoked||!matches(summary(m)+' '+nameOf(who(c,m.from))))continue;
        hits.push([c,m]);
      }
    }
    if(hits.length)html+=`<h4>聊天记录 · ${hits.length}</h4>`+hits.map(([c,m],idx)=>btn('jump',`${chatAvatar(c)}<span class="grow cut"><b>${esc(titleOf(c))}</b><small class="cut">${esc(nameOf(who(c,m.from)))}：${faces.format(summary(m))}</small></span><time>${dateLabel(m.t)}</time>`,'person-row','',idx)).join('');
    $('#results',el).innerHTML=html||empty(favorites&&!q?'还没有收藏的消息':'没有找到相关内容','search');
    el.hits=hits;
  }
  el.updateResults=show;input.oninput=show;show();
}
actions.jump=i=>{
  const [c,m]=topLayer().hits[i];
  enterChat(c,m.id);
};
function goBack(){
  if(switchingEnterprise)return true;
  if(topLayer())pop();
  else if(selection){selection=null;renderChat()}
  else if(panel){panel='';renderComposer()}
  else if(chat)exitChat(true);
  else if(chatMotion)return true;
  else if(tab){actions.tab(0)}
  else if(activeFilter!=='all')showAllChats();
  else if($('#exits').childElementCount)return true;
  else return false;
  return true;
}
window.appBack=goBack;
actions.back=goBack;
let holdTimer,heldUntil=0,start;
function cancelHold(){clearTimeout(holdTimer);start=null}
function hold(el) {
  if(el.matches('.chat-row'))chatMenu(findChat(el.dataset.val),el);
  else if(el.matches('.bubble-hit')){if(!selection)messageMenu(findMsg(el.dataset.val),el)}
  else if(el.matches('.sender'))mention(el.dataset.val);
  else if(el.matches('.speak-button'))editMessage({type:'voice'});
  heldUntil=Date.now()+430;
}
const longTargets='.chat-row,.bubble-hit,button.sender,.speak-button';
document.addEventListener('pointerdown',e=>{
  cancelHold();
  heldUntil=0;
  const el=e.target.closest(longTargets);
  if(!el||e.button!==0||selection&&el.matches('.bubble-hit'))return;
  start={x:e.clientX,y:e.clientY};
  holdTimer=setTimeout(()=>{if(el.isConnected)hold(el);start=null},470);
});
document.addEventListener('pointermove',e=>{if(start&&Math.hypot(e.clientX-start.x,e.clientY-start.y)>10)cancelHold()});
// On touch screens the release can produce a synthetic click on the new
// backdrop. Start the guard at release even if the user kept holding for seconds.
document.addEventListener('pointerup',()=>{
  cancelHold();
  if(heldUntil)heldUntil=Date.now()+430;
},true);
for(const event of ['pointercancel','scroll'])document.addEventListener(event,cancelHold,true);
document.addEventListener('contextmenu',e=>{
  if(e.target.closest('input,textarea'))return;
  e.preventDefault();cancelHold();
  const el=e.target.closest(longTargets);
  if(el&&Date.now()>heldUntil&&(!topLayer()||topLayer().contains(el)))hold(el);
});
document.addEventListener('click',e=>{
  if(switchingEnterprise||Date.now()<heldUntil)return;
  const el=e.target.closest('[data-do]');
  if(!el||!el.isConnected||el.disabled||(topLayer()&&!topLayer().contains(el)))return;
  const action=actions[el.dataset.do];
  if(action)action(el.dataset.val,el,e);
});
document.addEventListener('keydown',e=>{if(e.key==='Escape'){e.preventDefault();goBack()}});
async function startApp(){
  await load();
  initLabels();
  theme();
  renderRail();
  if(wide.matches&&filteredChats().length){
    chat=filteredChats()[0];$('#app').classList.add('inside');renderRail();renderChat(true);
  }else renderIdle();
  window.classnotePWA?.start();
}
