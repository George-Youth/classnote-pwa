'use strict';
Object.assign(paths,{
  arrow:'M20 12H4M11 5l-7 7 7 7',
  dots:'M12 4v.1M12 12v.1M12 20v.1',
  mic:'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0 M8 11.8v.4 M11 9q3 3 0 6 M14 6q6 6 0 12',
  camera:'M4 6.5h4l1.5-3h5l1.5 3h4q2 0 2 2v10q0 2-2 2H4q-2 0-2-2v-10q0-2 2-2Z M16 13a4 4 0 1 1-8 0 4 4 0 1 1 8 0'
});
// The Android activity resizes the WebView as the keyboard opens. Keep the
// newest messages visible without moving readers browsing earlier history.
let keepAtEnd=true;
window.addEventListener('resize',()=>{
  const list=$('.history');
  if(chat&&list&&keepAtEnd)list.scrollTop=list.scrollHeight;
});
function formatSize(bytes){
  return bytes>=1048576?(bytes/1048576).toFixed(1)+' MB':Math.max(1,Math.round(bytes/1024))+' KB';
}
function quoteLabel(q){
  const original=findMsg(q.id);
  return original?nameOf(who(chat,original.from))+'：'+summary(original):q.label;
}
function bubbleBody(m){
  const size=m.width&&m.height?`style="aspect-ratio:${m.width}/${m.height};width:${Math.min(172,Math.round(218*m.width/m.height))}px"`:'';
  if(m.type==='image')return `<img data-media="${m.media}" ${size} alt="图片" draggable="false">`;
  if(m.type==='video')return `<video preload="metadata" muted playsinline data-media="${m.media}" ${size}></video><i class="play">${icon('play',23)}</i>`;
  if(m.type==='voice')return `<span class="voice" style="width:${Math.min(178,46+m.seconds*3)}px">${icon('audio',21)} ${m.seconds}″</span>`;
  if(m.type==='file')return `<span class="file"><span class="grow">${esc(m.text)}<small>${formatSize(m.size)}</small></span>${icon('doc',35)}</span>`;
  if(m.type==='bundle')return `<b>${esc(m.title)}</b><small class="bundle">${esc(m.text)}</small><small class="bundle-end">聊天记录</small>`;
  return (m.quote?`<span class="quote-ref" data-do="locate" data-val="${m.quote.id}">${faces.format(quoteLabel(m.quote))}</span>`:'')+faces.format(m.text);
}
// A preview uses the same neighbours, time settings and bubbles as the saved
// conversation. Its incoming text and voice messages have no chat actions.
function messageHTML(m,i,c=chat,previewSender=null){
  const me=m.from===ME,p=previewSender||who(c,m.from),prev=c.msgs[i-1];
  const stamp=!prev||m.forceTime||c.timeAll||Math.abs(m.t-prev.t)>=300000||new Date(prev.t).getDate()!==new Date(m.t).getDate();
  const time=!stamp?'':previewSender?'<div class="stamp">'+dateLabel(m.t,true)+'</div>':
    btn('changeTime',dateLabel(m.t,true),'stamp','修改时间',m.id);
  const selecting=!previewSender&&selection;
  const special=m.revoked||m.type==='system';
  const content=special?noticeHTML(m):
    `<div class="msg-inner${me?' own':''}">
      ${previewSender?'<span class="sender">'+avatar(p)+'</span>':senderAvatar(p,'sender',m.from)}
      <div class="bubbles">
        ${c.group&&!me&&!c.hideNames?`<div class="sender-name cut">${esc(nameOf(p))}</div>`:''}
        <div class="bubble-line">
          ${previewSender?`<div class="bubble ${m.type}">${bubbleBody(m)}</div>`:btn('bubble',bubbleBody(m),'bubble bubble-hit '+m.type,'',m.id)}
          ${me&&(c.receipts??state.receipts)?btn('receipt',m.unread?'未读':'已读','receipt'+(m.unread?' blue':''),'',m.id):''}
        </div>
        ${m.type==='voice'&&m.voiceText?btn('voiceText',faces.format(m.voiceText),'voice-transcript','编辑语音文字',m.id):''}
        ${m.translation&&!m.hidden?btn('translation',faces.format(m.translation)+`<small>${icon('trans',13)} ${m.manual?'自定义译文':'本地翻译'}</small>`,'translated','编辑译文',m.id):''}
        ${m.reaction?btn('reaction',esc(m.reaction),'reacted','取消回应',m.id):''}
      </div>
    </div>`;
  return `${time}<div class="msg${selecting?' selecting':''}" data-mid="${m.id}">
    ${selecting?`<span class="check ${selection.has(m.id)?'checked':''}">${icon('check',15)}</span>`:''}${content}</div>`;
}
const historyPageSize=45;
function historyStart(index){
  const last=Math.max(0,chat.msgs.length-historyPageSize);
  return Math.max(0,Math.min(last,index-Math.floor(historyPageSize/2)));
}
function historyAtEnd(list){
  return list.range.end===list.range.total&&list.scrollHeight-list.clientHeight-list.scrollTop<15;
}
function historyHTML(start,end){
  let html='';
  // Keep absolute indices so time separators also work across page boundaries.
  for(let i=start;i<end;i++)html+=messageHTML(chat.msgs[i],i);
  return html;
}
function extendHistory(list){
  const range=list.range;
  if(!range.start&&range.end===range.total)return;
  const y=list.scrollTop,height=list.scrollHeight;
  const older=range.start>0&&y<350;
  if(!older&&(range.end>=chat.msgs.length||height-list.clientHeight-y>=350))return;
  const start=older?Math.max(0,range.start-historyPageSize):range.end;
  const end=older?range.start:Math.min(chat.msgs.length,range.end+historyPageSize);
  const page=document.createElement('template');
  page.innerHTML=historyHTML(start,end);
  const media=page.content.querySelectorAll('[data-media]');
  if(older){
    range.start=start;
    list.prepend(page.content);
    list.scrollTop=y+list.scrollHeight-height;
  }else{
    range.end=end;
    list.append(page.content);
  }
  // Keep existing media elements and their blob URLs intact while paging.
  for(const item of media)fillMedia(item.parentElement);
}
function renderChat(bottom=false,focusId){
  const old=bottom?null:$('.history',detail),range=old?.range;
  const y=old?.scrollTop||0;
  const atEnd=bottom||range?.owner!==chat||historyAtEnd(old);
  const total=chat.msgs.length;
  const focus=focusId?chat.msgs.findIndex(m=>m.id===focusId):-1;
  const size=range?Math.max(historyPageSize,range.end-range.start):historyPageSize;
  const lastStart=Math.max(0,total-size);
  const start=focus>=0?historyStart(focus):atEnd?lastStart:Math.min(range.start,lastStart);
  const end=Math.min(total,start+size);
  // Preserve the first visible row through edits and multi-selection reflows.
  let anchor,offset;
  if(!atEnd&&focus<0){
    const top=old.getBoundingClientRect().top;
    anchor=all('.msg',old).find(row=>row.getBoundingClientRect().bottom>top);
    if(anchor)offset=anchor.getBoundingClientRect().top-top;
  }
  const pin=findMsg(chat.pin);
  const group=chat.group,self=isSelfChat(chat);
  const signature=!group&&isInternalChat(chat)?workSignature(chat.contactId):'';
  const sub=group?(chat.internal?'':'外部群  <em></em> ')+'群主: '+esc(nameOf(who(chat,chat.owner||ME))):isInternalChat(chat)?'':'@微信';
  const title=`<span><b class="cut">${esc(titleOf(chat))}</b>${group?'('+members(chat).length+')':''}</span>`+
    (sub?`<small class="cut ${group?'':'wx'}">${sub}</small>`:'')+
    (signature?`<small class="cut chat-signature">${esc(signature)}</small>`:'');
  detail.innerHTML=selection?`<header>${btn('back','取消','blue')}<strong>已选择 ${selection.size} 条</strong>${btn('selectAll','全选','blue')}</header>`:
    `<header class="chat-head${signature?' has-signature':''}">${ib('back','arrow','返回消息','',26)}
      ${self?btn('contactDetail',title,'chat-name','查看个人信息',ME):btn('switch',title,'chat-name','切换发言人')}
      ${self?'<i class="ib"></i>':ib('call','video','音视频通话')}${ib('settings','dots','聊天设置','',24)}</header>
    ${pin&&!pin.revoked?`<div class="pin-wrap"><div class="pin">${btn('locate',`<small>${esc(nameOf(who(chat,chat.pinner||ME)))} 置顶了</small><span class="cut">${faces.format(summary(pin))}</span>`,'grow','',pin.id)}${ib('unpin','close','取消置顶','',17)}</div></div>`:''}`;
  const history=historyHTML(start,end);
  const tip=!history&&!self?`<div class="chat-tip">${btn('switch',icon('swap',16)+' 切换发言人','blue')}</div>`:'';
  detail.insertAdjacentHTML('beforeend',`<div class="history scroll">${history||tip}</div><div id="composer"></div>`);
  const list=$('.history');
  list.range={owner:chat,start,end,total};
  renderComposer(false,true);
  const row=anchor&&$(`[data-mid="${anchor.dataset.mid}"]`,list);
  if(row)list.scrollTop=row.getBoundingClientRect().top-list.getBoundingClientRect().top-offset;
  else list.scrollTop=atEnd&&focus<0?list.scrollHeight:y;
  keepAtEnd=historyAtEnd(list);
  list.addEventListener('scroll',()=>{
    if(!list.isConnected||list.range.owner!==chat||detail.inert)return;
    extendHistory(list);
    keepAtEnd=historyAtEnd(list);
  },{passive:true});
  list.addEventListener('click',e=>{
    if(selection){
      e.stopPropagation();
      const msg=e.target.closest('[data-mid]');
      if(msg){
        const key=msg.dataset.mid;
        if(selection.has(key))selection.delete(key);else selection.add(key);
        $('.check',msg).classList.toggle('checked',selection.has(key));
        $('header strong',detail).textContent='已选择 '+selection.size+' 条';
      }
    }else if(panel&&!e.target.closest('button')){panel='';renderComposer()}
  });
  fillMedia(list);
}
function focusMessage(key){
  const list=$('.history',detail);
  if(!list||!chat)return;
  let el=$(`[data-mid="${key}"]`,list);
  if(!el){
    const index=chat.msgs.findIndex(m=>m.id===key);
    if(index<0)return toast('原消息已删除');
    const start=historyStart(index),end=Math.min(chat.msgs.length,start+historyPageSize);
    list.range={owner:chat,start,end,total:chat.msgs.length};
    list.innerHTML=historyHTML(start,end);
    fillMedia(list);
    el=$(`[data-mid="${key}"]`,list);
  }
  el.scrollIntoView({block:'center'});
  keepAtEnd=historyAtEnd(list);
  el.classList.add('highlight');
  setTimeout(()=>el.classList.remove('highlight'),1300);
}
const extras=[
  ['photo','相册','images'],['camera','拍摄','camera'],['video','视频','video'],['folder','文件','file'],
  ['swap','切换身份','switch'],['voice','模拟语音','voice'],['time','自定时间','custom'],['bell','系统提示','system']
];
function senderAvatar(p,cls,key){
  return btn('senderProfile',avatar(p),cls,'查看'+nameOf(p)+'的个人信息',key);
}
function renderComposer(focus=false,initial=false){
  const root=$('#composer');
  if(!root||!chat)return;
  const list=$('.history');
  const atEnd=!initial&&historyAtEnd(list);
  const x=$('.mini-toolbar',root)?.scrollLeft||0;
  const previous=$('.extras:not([inert]),.emojis:not([inert])',root);
  const oldDraft=$('#draft',root);
  if(selection){
    root.innerHTML=`<div class="multiple">${[['forward','转发'],['copy','复制'],['star','收藏'],['trash','删除']].map(([i,t])=>btn('multiple',icon(i,23)+t,i==='trash'?'danger':'','',i)).join('')}</div>`;
    return;
  }
  const current=who(chat,speaker),self=isSelfChat(chat);
  const inputHint=speaker===ME?'发消息或按住...':'以'+nameOf(current)+'的身份发言';
  const chooser=speaker===ME?btn(self?'voice':'switch',icon('mic',28),'speak-button',self?'模拟语音':'切换发言人'):
    senderAvatar(current,'speak-button',speaker);
  root.innerHTML=miniToolbar(chat)+`
    ${quoted?`<div class="quoted"><span class="cut">${faces.format(quoteLabel(quoted))}</span>${ib('cancelQuote','close','取消引用','',16)}</div>`:''}
    <div class="write">
      ${chooser}
      <div class="draft-box"><textarea id="draft" aria-label="消息内容" rows="1" placeholder="${esc(inputHint)}"></textarea><div class="draft-view" aria-hidden="true" hidden></div></div>
      ${ib('emoji',panel==='emoji'?'keyboard':'smile','表情','',28)}
      ${ib('more',panel==='more'?'keyboard':'add','更多功能','',28)}
      ${btn('send','发送','primary send')}
    </div>`+
    (panel==='more'?`<div class="extras">${extras.filter(([,,a])=>!self||a!=='switch').map(([i,title,a])=>btn(a,`<i>${icon(i,27)}</i>${title}`)).join('')}${chat.group?btn('mention',`<i>${icon('at',27)}</i>提醒谁看`):''}</div>`:
      panel==='emoji'?faces.panelHTML():'');
  const tools=$('.mini-toolbar',root);
  if(tools&&x)tools.scrollLeft=x;
  navMotion.tools(root,previous,atEnd);
  const textarea=$('#draft');
  textarea.value=chat.draft||'';
  if(oldDraft&&oldDraft.value===textarea.value)textarea.setSelectionRange(oldDraft.selectionStart,oldDraft.selectionEnd);
  textarea.oninput=()=>{draftChanged();persist()};
  textarea.onblur=()=>{if(textarea.isConnected)faces.draft(textarea)};
  textarea.onfocus=()=>{
    const wasAtEnd=historyAtEnd(list);
    faces.draft(textarea);
    if(panel){
      panel='';
      const menu=$('.extras,.emojis',root);
      menu?.remove();
      navMotion.tools(root,menu,wasAtEnd);
    }
    if(wasAtEnd)list.scrollTop=list.scrollHeight;
  };
  textarea.onkeydown=e=>{
    if(e.key==='Enter'&&!e.shiftKey&&!e.isComposing&&wide.matches){e.preventDefault();sendText()}
  };
  $('.send',root).onpointerdown=e=>e.preventDefault();
  if(!initial||textarea.value)draftChanged(false);
  if(atEnd)list.scrollTop=list.scrollHeight;
  if(focus)textarea.focus();
}
function draftChanged(save=true){
  const field=$('#draft'), list=$('.history');
  const end=historyAtEnd(list);
  $('.write').classList.toggle('typed',!!field.value.trim());
  field.style.height='auto';
  field.style.height=Math.min(116,field.scrollHeight)+'px';
  faces.draft(field);
  if(save){
    railNeedsUpdate=true;
    chat.draft=field.value;
    chat.draftTime=chat.draft?Date.now():0;
  }
  if(end)list.scrollTop=list.scrollHeight;
}
function appendDraft(text){
  const field=$('#draft');
  field.setRangeText(text,field.selectionStart,field.selectionEnd,'end');
  draftChanged();persist();
}
function speakAs(key){
  if(who(chat,key)?.removed)return toast('该成员已移出群聊');
  speaker=key;panel='';renderComposer();
  toast('当前发言人 · '+nameOf(who(chat,key)));
}
function mention(key){
  if(!chat.group||selection)return;
  const put=k=>{appendDraft('@'+(k==='all'?'所有人':nameOf(who(chat,k)))+' ');panel='';renderComposer(true)};
  if(key)return put(key);
  menu([['group','所有人',()=>put('all')],...members(chat).map(p=>['person',esc(nameOf(p)),()=>put(p.id)])],'提醒谁看');
}
function sendText(){
  const text=$('#draft').value.trim();
  if(!text)return;
  const keep=$('#draft')===document.activeElement;
  const m=message(speaker,text);
  if(quoted)m.quote=quoted;
  chat.msgs.push(m);quoted=null;chat.draft='';chat.draftTime=0;panel='';
  refresh(true);if(keep)$('#draft').focus();
}
async function attachment(file,type,capture=false) {
  if(file.size>24*1024*1024)throw Error('单个文件请控制在 24 MB 以内');
  let dimensions={};
  if(type==='image'||type==='video'){
    const url=URL.createObjectURL(file);
    try{
      if(type==='image'){
        const img=new Image();img.src=url;
        await img.decode();
        dimensions={width:img.naturalWidth,height:img.naturalHeight};
      }else{
        const video=document.createElement('video');
        await new Promise((yes,no)=>{video.onloadedmetadata=yes;video.onerror=no;video.preload='metadata';video.src=url});
        dimensions={width:video.videoWidth,height:video.videoHeight};
      }
    }catch{throw Error('暂不支持这种媒体格式')}finally{URL.revokeObjectURL(url)}
  }
  const source=capture?new Blob([await file.arrayBuffer()],{type:file.type||'image/jpeg'}):file;
  const media=await addMedia(source);
  return {media,size:file.size,text:file.name||'图片.jpg',type,...dimensions};
}
function sendFiles(type,capture=false){
  const c=chat,from=speaker;
  pickFile(type==='image'?'image/*':type==='video'?'video/*':'*/*',async files=>{
    if(switchingEnterprise||!state.chats.includes(c))return;
    pendingUploads++;
    try{
      for(const file of [].concat(files)){
        try{
          const info=await attachment(file,type,capture);
          if(!state.chats.includes(c)){await cleanMedia();return}
          c.msgs.push({...message(from,''),...info});
          if(c===chat){panel='';refresh(true)}else{persist();renderRail()}
        }catch(err){toast(err.message||'添加文件失败')}
      }
    }finally{pendingUploads--}
  },!capture,capture);
}
async function saveLocalFile(blob,name){
  if(window.AndroidBridge)return AndroidBridge.saveDataUrl(name,await asDataURL(blob));
  if(await window.classnotePWA?.shareFile(blob,name))return;
  const a=document.createElement('a');
  a.href=URL.createObjectURL(blob);a.download=name;
  document.body.append(a);a.click();a.remove();
  setTimeout(()=>URL.revokeObjectURL(a.href),10000);
}
async function saveAttachment(m){
  try{
    await saveLocalFile(await getMedia(m.media),m.text);
  }catch{toast('保存失败')}
}
window.addEventListener('androidsave',e=>{
  if(e.detail!=='cancelled')toast(e.detail==='saved'?'已保存':'无法保存，请重试');
});
function openBubble(key,el){
  const m=findMsg(key);
  if(m.type==='image'||m.type==='video'){
    const tag=m.type==='image'?`<img data-media="${m.media}" alt="图片">`:`<video data-media="${m.media}" controls autoplay playsinline></video>`;
    const popup=layer(`${tag}<div>${ib('pop','close','关闭')}${ib('download','save','保存到本机',m.id)}</div>`,'lightbox');
    fillMedia(popup);
    if(m.type==='image')$('img',popup).onclick=()=>pop();
  }else if(m.type==='file')menu([['save','保存到本机',()=>saveAttachment(m)]],m.text);
  else if(m.type==='bundle')page(m.title,`<div class="help transcript">${esc(m.text)}</div>`);
  else if(m.type==='voice'){
    el.classList.toggle('playing');setTimeout(()=>el.classList.remove('playing'),1000*m.seconds);
  }else if(panel){panel='';renderComposer()}
}
Object.assign(actions,{
  settings:()=>settings(chat),
  call:()=>menu([['video','视频通话',()=>toast('本地模拟，未发起通话')],['audio','语音通话',()=>toast('本地模拟，未发起通话')]]),
  switch:()=>personPicker(chat,speaker,speakAs),
  mention,send:sendText,
  emoji:()=>{panel=panel==='emoji'?'':'emoji';renderComposer(!panel)},
  more:()=>{panel=panel==='more'?'':'more';renderComposer(!panel)},
  cancelQuote:()=>{quoted=null;renderComposer()},
  images:()=>sendFiles('image'),file:()=>sendFiles('file'),video:()=>sendFiles('video'),camera:()=>sendFiles('image',true),
  download:k=>saveAttachment(findMsg(k)),
  voice:()=>editMessage({type:'voice'}),system:()=>editMessage({type:'system'}),custom:()=>editMessage({}),
  locate:focusMessage,unpin:()=>{chat.pin=null;refresh()},
  bubble:openBubble,notice:(k,el)=>messageMenu(findMsg(k),el),
  receipt:k=>{const m=findMsg(k);m.unread=!m.unread;refresh()},
  translation:k=>editTranslation(findMsg(k)),
  voiceText:k=>editVoiceText(findMsg(k)),
  reaction:k=>{findMsg(k).reaction='';refresh()},
  changeTime:k=>editMessage({original:findMsg(k)}),
  selectAll:()=>{selection=new Set(chat.msgs.map(m=>m.id));renderChat()},
  multiple:op=>multiple(op)
});
