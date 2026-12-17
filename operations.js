'use strict';
async function copyText(text){
  try{
    if(window.AndroidBridge&&window.AndroidBridge.copyText(text))return toast('已复制');
    if(navigator.clipboard)await navigator.clipboard.writeText(text);
    else throw Error();
    toast('已复制');
  }catch{
    const tmp=document.createElement('textarea');
    tmp.style.cssText='position:fixed;top:0;opacity:0';
    document.body.append(tmp);tmp.value=text;tmp.select();
    const ok=document.execCommand('copy');tmp.remove();
    if(ok)toast('已复制');
    else {
      const el=dialog('请长按复制',`<textarea readonly rows="5">${esc(text)}</textarea>`,pop,'完成');
      $('textarea',el).select();
    }
  }
}
function messageMenu(m,anchor){
  if(!m)return;
  const text=m.type==='text',normal=!m.revoked&&m.type!=='system';
  const pin=chat.pin===m.id;
  const entries=[
    !m.revoked&&['copy','复制',()=>copyText(m.translation&&!m.hidden?m.text+'\n'+m.translation:m.voiceText||summary(m))],
    normal&&['forward','转发',()=>forward([m])],
    !m.revoked&&['star',m.star?'取消收藏':'收藏',()=>{m.star=!m.star;refresh();toast(m.star?'已收藏':'已取消收藏')}],
    ['select','多选',()=>{selection=new Set([m.id]);panel='';renderChat()}],
    normal&&['quote','引用',()=>{
      quoted={id:m.id,label:nameOf(who(chat,m.from))+'：'+summary(m)};
      panel='';renderComposer(true);
    }],
    normal&&text&&['trans',!m.translation||m.hidden?'翻译':'隐藏译文',()=>translate(m)],
    normal&&m.type==='voice'&&['voiceText','转文字',()=>editVoiceText(m)],
    !m.revoked&&['edit','编辑',()=>editMessage({original:m})],
    ['insert','插入',()=>editMessage({relative:m})],
    normal&&['top',pin?'取消置顶':'置顶',()=>toggleMessagePin(m)],
    m.type!=='system'&&['undo',m.revoked?'恢复':'撤回',()=>revoke(m)],
    !!m.media&&['save','保存',()=>saveAttachment(m)],
    ['time','详情',()=>details(m)],
    ['trash','删除',()=>deleteMessages([m]),'danger']
  ].filter(Boolean);
  const reactions=normal?`<div class="reactions">${['👍','❤️','🌹','👏','🙏','👌'].map(e=>btn('respond',e,'','',e)).join('')}</div>`:'';
  const el=layer(`<div class="popup-scroll">${reactions}<div class="operations${entries.length<=6?' compact':''}">${entries.map(([i,t,fn,cls],idx)=>btn('menu',icon(i,20)+t,cls||'','',idx)).join('')}</div></div>`,'popup');
  el.items=entries;
  el.message=m;
  const rect=anchor.getBoundingClientRect(),box=$('.surface',el);
  // Measure the final size, independent of the scale on the opening frame.
  const width=box.offsetWidth,height=box.offsetHeight;
  const center=rect.left+rect.width/2;
  const left=Math.max(8,Math.min(innerWidth-width-8,center-width/2));
  const tip=Math.max(15,Math.min(width-15,center-left));
  const inset=safeTop();
  const upper=rect.top-inset-17,lower=innerHeight-rect.bottom-17;
  const above=upper>=height||(lower<height&&upper>lower);
  const available=above?upper:lower;
  if(available<height&&available>=154)box.firstElementChild.style.maxHeight=available+'px';
  const y=above?rect.top-box.offsetHeight-9:rect.bottom+9;
  box.classList.add(above?'above':'below');
  box.style.setProperty('--tip',tip+'px');
  box.style.transformOrigin=tip+'px '+(above?'bottom':'top');
  box.style.top=Math.max(inset+8,Math.min(y,innerHeight-box.offsetHeight-8))+'px';
  box.style.left=left+'px';
}
function details(m){
  const person=who(chat,m.from);
  const time=localTime(m.t).replace('T',' ')+':'+pad(new Date(m.t).getSeconds());
  page('消息详情',`<div class="block">
    ${m.type==='system'?'':`<div class="person-row">${avatar(person)}<span>${esc(nameOf(person))}<small>${esc(person.name)}</small></span></div>`}
    <div class="row">发送时间<span class="right">${time}</span></div></div>
    <div class="block help transcript">${faces.format(m.type==='bundle'?m.text:summary(m))}${!m.revoked&&m.voiceText?'\n'+faces.format(m.voiceText):''}</div>`,
    m.revoked?null:()=>{pop();editMessage({original:m})},'编辑');
}
actions.respond=e=>{
  const m=topLayer().message;pop();m.reaction=m.reaction===e?'':e;refresh();
};
function revoke(m) {
  m.revoked=!m.revoked;
  if(m.revoked){
    if(chat.pin===m.id)chat.pin=null;
    if(quoted?.id===m.id)quoted=null;
    m.star=false;
  }
  refresh();
}
function deleteMessages(list){
  confirmAction(`删除${list.length>1?' '+list.length+' 条':''}消息`,'删除后无法恢复。',()=>{
    chat.msgs=chat.msgs.filter(m=>!list.includes(m));
    if(!findMsg(quoted?.id))quoted=null;
    if(!findMsg(chat.pin))chat.pin=null;
    selection=null;refresh();cleanMedia();
  });
}
function editVoiceText(m){
  if(m?.type!=='voice'||m.revoked)return;
  const previous=m.voiceText;
  const dlg=dialog('转文字',`<textarea rows="4" aria-label="语音文字" placeholder="请手动输入语音内容"></textarea>
    ${previous?'<p>清空后保存可移除文字</p>':''}`,async()=>{
    if(dlg.saving)return;
    const value=input.value.trim();
    if(!value&&!previous){input.focus();return toast('请输入语音内容')}
    if(value===previous)return pop();
    dlg.saving=true;
    if(value)m.voiceText=value;
    else delete m.voiceText;
    if(!await persist()){
      if(previous)m.voiceText=previous;
      else delete m.voiceText;
      dlg.saving=false;
      return;
    }
    if(topLayer()===dlg)pop();
    if(findMsg(m.id)===m){renderChat();focusMessage(m.id)}
  },'保存');
  const input=$('textarea',dlg);
  input.value=previous||'';
  input.focus();
}
function translate(m){
  if(!m.translation){
    const result=window.translateMessage(m.text);
    if(!result)return editTranslation(m);
    m.translation=result;m.hidden=false;
  }else m.hidden=!m.hidden;
  refresh();
  focusMessage(m.id);
}
function editTranslation(m){
  const dlg=dialog('编辑译文',`${!m.translation?'<p>本地词库未匹配到完整译文，可以手动填写。</p>':''}
    <textarea placeholder="输入译文" rows="4">${esc(m.translation||'')}</textarea>`,()=>{
    m.translation=$('textarea',dlg).value.trim();m.manual=true;m.hidden=false;pop();refresh();focusMessage(m.id);
  });
}
function transcript(list){
  return list.map(m=>`${nameOf(who(chat,m.from))}  ${dateLabel(m.t,true)}\n${m.type==='bundle'?m.text:summary(m)}`).join('\n\n');
}
function multiple(op){
  const list=chat.msgs.filter(m=>selection.has(m.id));
  if(!list.length)return toast('请先选择消息');
  if(op==='trash')return deleteMessages(list);
  if(op==='copy')return copyText(transcript(list));
  if(list.some(m=>m.revoked))return toast('请取消选择已撤回的消息');
  if(op==='forward')return menu([['forward','逐条转发',()=>forward(list)],['doc','合并转发',()=>forward(list,true)]]);
  for(const m of list)m.star=true;
  selection=null;refresh();toast('已收藏');
}
function forward(list,merge=false){
  const el=page('选择会话',`<div class="block">${sorted().map(c=>`<label class="person-row">
      <input type="checkbox" value="${c.id}">${chatAvatar(c)}<span class="cut">${esc(titleOf(c))}</span></label>`).join('')}</div>
      <div class="block">${field('留言','caption','','选填',500)}</div>`,()=>{
    const dest=all('input:checked',el).map(i=>findChat(i.value));
    if(!dest.length)return toast('请先选择会话');
    const caption=$('[name=caption]',el).value.trim();
    const text=merge?transcript(list):'';
    for(const c of dest){
      if(merge)c.msgs.push({...message(ME,text,Date.now(),'bundle'),title:titleOf(chat)+'的聊天记录'});
      else for(const m of list){
        const out={...m,id:id(),from:ME,t:Date.now()};
        for(const key of ['star','reaction','unread','translation','hidden','manual','voiceText','quote','forceTime'])delete out[key];
        if(out.type==='system'){
          out.type='text';
          delete out.invite;
          delete out.groupEvent;
        }
        c.msgs.push(out);
      }
      if(caption)c.msgs.push(message(ME,caption));
    }
    pop();selection=null;refresh(dest.includes(chat));toast('已转发到 '+dest.length+' 个会话');
  },'转发');
}
function editMessage({original,relative,type='text'}){
  const m=original?{...original}:message(speaker,'',relative?.t||Date.now(),type);
  const at=chat.msgs.indexOf(relative);
  const options=[['text','文字'],['image','图片'],['video','视频'],['file','文件'],['voice','模拟语音'],['system','系统提示']];
  const people=members(chat);
  if(!people.some(p=>p.id===m.from))people.push(who(chat,m.from));
  const title=original?'编辑消息':relative?'插入消息':type==='voice'?'模拟语音':type==='system'?'系统提示':'添加消息';
  const el=page(title,`<div class="block">
    ${relative?`<label class="field"><span>插入位置</span><select name="place"><option value="after">在这条消息之后</option><option value="before">在这条消息之前</option></select></label><p class="relative-msg cut">${esc(summary(relative))}</p>`:''}
    <label class="field sender-field"><span>发送人</span><select name="from">${people.map(p=>`<option value="${p.id}" ${p.id===m.from?'selected':''}>${esc(nameOf(p))}${p.id===ME?'（我）':''}</option>`).join('')}</select></label>
    <label class="field"><span>时间</span><input type="datetime-local" name="time" value="${localTime(m.t)}"></label>
    <label class="field"><span>显示时间</span><input name="stamp" type="checkbox" ${m.forceTime?'checked':''}></label>
    ${original?'':`<label class="field"><span>消息类型</span><select name="type">${options.map(([v,t])=>`<option value="${v}" ${v===m.type?'selected':''}>${t}</option>`).join('')}</select></label>`}
    </div><div class="block content-editor"></div>
    ${m.quote?`<div class="block"><label class="field"><span>保留引用</span><input name="keep" type="checkbox" checked></label></div>`:''}`,async()=>{
    if(el.saving)return;
    const from=$('[name=from]',el).value,time=$('[name=time]',el).value;
    const t=time===localTime(m.t)?m.t:new Date(time).getTime();
    if(!time||!Number.isFinite(t))return toast('请设置有效的时间');
    const next={...m,from,t,forceTime:$('[name=stamp]',el).checked};
    if(next.quote&&!$('[name=keep]',el).checked)delete next.quote;
    const random=$('[name=random]',el)?.checked;
    if(['text','system','bundle'].includes(next.type)){
      next.text=random?randomParentPhrase():$('textarea',el).value.trim();
      if(random&&!next.text)return toast('常用语为空，请先在常用语管理中添加');
      if(!next.text)return toast('请填写消息内容');
      if(next.text!==m.text)delete next.translation;
    }else if(next.type==='voice'){
      next.seconds=random?randomVoiceSeconds():Number($('[name=seconds]',el).value);
      if(!Number.isInteger(next.seconds)||next.seconds<1||next.seconds>60)return toast('时长应为 1 到 60 秒');
    }else if(file){
      el.saving=true;
      try{Object.assign(next,await attachment(file,next.type))}
      catch(error){return toast(error.message||'添加附件失败')}
      finally{el.saving=false}
      if(el!==topLayer())return;
    }else if(!next.media)return toast('请先选择文件');
    if(original){
      Object.assign(original,next);
      if(next.text!==m.text)delete original.invite;
      if(!next.quote)delete original.quote;
      if(!next.translation)delete original.translation;
    }else if(relative)chat.msgs.splice(at+($('[name=place]',el).value==='after'?1:0),0,next);
    else chat.msgs.push(next);
    if(!relative&&(!original||t!==m.t))chat.msgs.sort((a,b)=>a.t-b.t);
    pop();panel='';refresh();focusMessage(next.id);
    if(original&&file)cleanMedia();
  },original?'保存':relative?'插入':'添加');
  let file=null;
  function draw(){
    const content=$('.content-editor',el);
    $('.sender-field',el).hidden=m.type==='system';
    if(['text','system','bundle'].includes(m.type)){
      content.innerHTML=`<textarea class="text-edit" rows="5" placeholder="输入消息内容">${esc(m.text)}</textarea>`;
    }else if(m.type==='voice'){
      content.innerHTML=`<label class="field"><span>时长（秒）</span><input type="number" min="1" max="60" name="seconds" value="${m.seconds||5}"></label>`;
    }else{
      content.innerHTML=btn('pickAttachment',icon('folder')+esc(file?.name||m.text||'选择文件'),'row blue');
    }
    if(relative&&(m.type==='text'||m.type==='voice')){
      const input=$('textarea,[name=seconds]',content);
      const extra=m.type==='text'?btn('parentPhraseManager','常用语管理'+icon('next',15),'blue'):'<small>2–60 秒</small>';
      content.insertAdjacentHTML('beforeend',`<div class="phrase-random">
        <label><input type="checkbox" name="random">随机生成</label>${extra}</div>`);
      const random=$('[name=random]',content);
      random.onchange=()=>setRandomInput(input,random.checked);
    }
    if(m.type==='voice')content.insertAdjacentHTML('beforeend','<p class="hint">仅模拟语音条，不含录音。</p>');
  }
  el.pick=()=>pickFile(m.type==='image'?'image/*':m.type==='video'?'video/*':'*/*',f=>{file=f;draw()});
  if(!original)$('[name=type]',el).onchange=e=>{m.type=e.target.value;file=null;draw()};
  draw();
}
actions.pickAttachment=()=>topLayer().pick();
startApp();
