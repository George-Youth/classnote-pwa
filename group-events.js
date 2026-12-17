'use strict';

// Store readable text with each notice so previews, search and copies all use
// the event as it happened, even after a rename or a change of group type.
function groupNotice(c,text,from=ME){
  const m=message(from,text,Date.now(),'system');
  m.groupEvent=true;
  c.msgs.push(m);
  return m;
}

function invitationText(invite,interactive=false){
  const names=invite.names.map(({id,name})=>interactive?btn('noticeMember',esc(name),'notice-link','',id):name);
  const more=invite.total>names.length?'等'+invite.total+'人':'';
  const history=invite.history?'，并附带了'+invite.history+'条聊天记录':'';
  return '你邀请'+(invite.wechat?'微信的':'')+'"'+names.join('、')+'"'+more+
    '加入了'+(invite.external?'外部群':'群聊')+history;
}

function noticeHTML(m){
  const cls='notice bubble-hit'+(m.groupEvent?' group-notice':'');
  if(m.invite){
    const undo=m.invite.pending.length?btn('undoInvitation','撤销','notice-link notice-undo','',m.id):'';
    return `<div class="${cls}" data-do="notice" data-val="${esc(m.id)}">${invitationText(m.invite,true)}${undo}</div>`;
  }
  const text=m.revoked?(m.from===ME?'你':'“'+nameOf(who(chat,m.from))+'”')+'撤回了一条消息':m.text;
  return btn('notice',esc(text),cls,'',m.id);
}

const DEFAULT_INVITE_HISTORY=30, MAX_INVITE_HISTORY=99;
function availableInviteHistory(c,limit=MAX_INVITE_HISTORY){
  let available=0;
  for(let i=c.msgs.length-1;i>=0&&available<limit;i--){
    const m=c.msgs[i];
    if(m.type!=='system'&&!m.revoked)available++;
  }
  return available;
}
function invitationOptions(el,c){
  const available=availableInviteHistory(c);
  if(!available)return ()=>0;
  const footer=document.createElement('div');
  footer.className='gp-history';
  footer.innerHTML=`<label class="grow" for="invite-count">附带聊天记录<small>最多 ${MAX_INVITE_HISTORY} 条${available<MAX_INVITE_HISTORY?'，本群可附带 '+available+' 条':''}</small></label>
    <label class="gp-count"><input id="invite-count" name="historyCount" type="number" inputmode="numeric"
      aria-label="附带聊天记录条数" min="1" max="${MAX_INVITE_HISTORY}" step="1" value="${DEFAULT_INVITE_HISTORY}">条</label>
    <button type="button" role="switch" aria-label="附带聊天记录"><span class="switch"></span></button>`;
  $('.surface',el).append(footer);
  const input=$('input',footer),toggle=$('button',footer);
  function enable(on){
    input.disabled=!on;
    toggle.setAttribute('aria-checked',String(on));
    $('.switch',toggle).classList.toggle('on',on);
  }
  enable(state.inviteHistory!==false);
  toggle.onclick=()=>enable(input.disabled);
  input.onfocus=()=>input.select();
  return ()=>{
    if(input.disabled)return 0;
    if(!input.value||!input.validity.valid||!/^\d+$/.test(input.value)){
      toast('请填写 1 到 '+MAX_INVITE_HISTORY+' 之间的整数');
      input.focus();
      return null;
    }
    return Math.min(available,input.valueAsNumber);
  };
}

function announceMembers(c,people,joining,history=0){
  const external=!c.internal;
  const students=external?new Set(state.students.map(s=>s.id)):null;
  const batches=new Map();
  for(const p of people){
    const wechat=external&&students.has(p.contactId);
    if(!joining){
      groupNotice(c,(wechat?'来自微信的':'')+nameOf(p)+'退出了'+(external?'外部群':'群聊'));
      continue;
    }
    if(!batches.has(wechat))batches.set(wechat,[]);
    batches.get(wechat).push(p);
  }
  for(const [wechat,batch] of batches){
    const names=batch.slice(0,3).map(p=>({id:p.id,name:nameOf(p)}));
    const total=batch.length;
    const invite={names,total,external,wechat,history,pending:batch.map(p=>p.id)};
    groupNotice(c,invitationText(invite)).invite=invite;
  }
}

// Manual picks and class invitations reuse the same conversation member IDs.
// The caller saves membership and any associated binding in one transaction.
function joinGroupContacts(c,people,history){
  const existing=new Map();
  for(const p of c.members){
    // A historical duplicate must not hide the member who is still in the group.
    if(!p.removed||!existing.has(p.contactId))existing.set(p.contactId,p);
  }
  const joined=[],restored=[],size=c.members.length,messages=c.msgs.length;
  for(const {contactId,name,note,avatar} of people){
    const old=existing.get(contactId);
    if(old){
      if(!old.removed)continue;
      restored.push([old,{...old}]);
      delete old.removed;
      if(!old.customized)Object.assign(old,{name,note,avatar});
      else if(old.inherited){
        // A local avatar or alias can outlive a removed student's directory remark.
        if(old.inherited.name)old.name=name;
        if(old.inherited.note)old.note=note;
        delete old.inherited;
      }
      joined.push(old);
    }else{
      const member={id:id(),contactId,name,note,avatar};
      existing.set(contactId,member);
      c.members.push(member);
      joined.push(member);
    }
  }
  if(joined.length&&state.chats.includes(c))announceMembers(c,joined,true,history);
  return ()=>{
    c.members.length=size;
    c.msgs.length=messages;
    for(const [p,old] of restored)Object.assign(p,old);
  };
}

function removeGroupMembers(c,people){
  const students=people.some(p=>p.customized)?new Map(state.students.map(s=>[s.id,s])):null;
  for(const p of people){
    const s=p.customized&&students.get(p.contactId);
    if(s)p.inherited={name:p.name===studentNickname(s),note:p.note===s.note};
    p.removed=true;
    if(c.owner===p.id)c.owner=ME;
    if(chat===c&&speaker===p.id)speaker=ME;
  }
  if(!state.chats.includes(c))return;
  // Rejoining reuses the member id. An old invitation must never undo a later one.
  const removed=new Set(people.map(p=>p.id));
  for(const m of c.msgs){
    if(m.invite?.pending.length)m.invite.pending=m.invite.pending.filter(key=>!removed.has(key));
  }
  announceMembers(c,people,false);
}

actions.undoInvitation=key=>{
  const c=chat,invite=findMsg(key)?.invite;
  if(!invite?.pending.length)return;
  const ids=new Set(invite.pending);
  const people=c.members.filter(p=>!p.removed&&ids.has(p.id));
  if(!people.length)return;
  const target=people.length===1?'“'+nameOf(people[0])+'”':'这 '+people.length+' 位成员';
  confirmAction('撤销邀请','将'+target+'移出群聊，原有聊天记录会保留。',()=>{
    removeGroupMembers(c,people);
    refresh(true);
  },'撤销');
};

function toggleMessagePin(m){
  if(chat.pin===m.id){
    chat.pin=null;
    refresh();
    return;
  }
  chat.pin=m.id;
  chat.pinner=speaker;
  if(chat.group){
    const actor=speaker===ME?'你':nameOf(who(chat,speaker));
    groupNotice(chat,actor+'置顶了一条消息',speaker);
  }
  refresh(chat.group);
}
