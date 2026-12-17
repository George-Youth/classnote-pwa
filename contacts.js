'use strict';

// The account is already a member of every conversation. Include its live
// directory card in the current enterprise without creating another person.
const selfContact=()=>({...state.me,...state.selfWork});
const enterprisePeople=()=>state.orgId?[selfContact(),...state.contacts]:[];
const contactById=key=>key===ME?(state.orgId?selfContact():null):state.contacts.find(p=>p.id===key);
const contactMember=p=>({name:p.name,note:p.note||'',avatar:p.avatar});
function directoryContacts(){
  const classes=new Map(state.classes.map(r=>[r.id,classLabel(r)]));
  return [
    ...state.contacts.map(p=>({...contactMember(p),contactId:p.id})),
    ...state.students.map(s=>({...studentMember(s),contactId:s.id,code:s.code,
      keyword:[s.name,s.nickname,s.role,classes.get(s.classId),s.campus,s.grade,s.classType,s.time,...(s.tags||[])].join(' ')}))
  ];
}

// The member id belongs to the conversation (it is referenced by old messages).
// contactId identifies the person across chats, even when two names are identical.
function updateMembers(key,patch,syncNote=false,previous=null){
  const undo=[];
  for(const c of state.chats){
    for(const member of c.members){
      if(member.contactId!==key||member.removed||(member.customized&&!syncNote&&!previous))continue;
      undo.push([member,contactMember(member)]);
      if(member.customized){
        // A member may only have a custom picture. Keep inherited fields in sync.
        if(previous&&member.name===previous.name)member.name=patch.name;
        if(syncNote||(previous&&member.note===previous.note))member.note=patch.note;
      }else Object.assign(member,patch);
    }
  }
  return ()=>{for(const [member,old] of undo)Object.assign(member,old)};
}
async function saveSelfContact(patch){
  const {me,selfWork,signature,signatureEmoji}=state;
  const {name,note,avatar,gender=me.gender,email,department,parentDept}=patch;
  state.me={...me,name,note,avatar,gender};
  state.selfWork={email,department,parentDept};
  if('signature' in patch)Object.assign(state,signatureData(patch));
  if(!await persist()){
    Object.assign(state,{me,selfWork,signature,signatureEmoji});
    return false;
  }
  renderRail();
  if(chat)renderChat();
  return true;
}
async function saveContact(key,patch){
  if(key===ME)return saveSelfContact(patch);
  const person=contactById(key);
  if(!person)return false;
  const old={...person};
  Object.assign(person,patch);
  const rollback=updateMembers(key,contactMember(person));
  if(!await persist()){
    for(const k of Object.keys(patch))if(!(k in old))delete person[k];
    Object.assign(person,old);
    rollback();
    return false;
  }
  renderRail();
  if(chat)renderChat();
  return true;
}
function newDirectConversation(record,student){
  if(record.id===ME)return {...conversation('',[]),contactId:ME};
  const data=student?studentMember(record):contactMember(record);
  const c=conversation('',[{id:id(),contactId:record.id,...data}]);
  c[student?'studentId':'contactId']=record.id;
  return c;
}
async function openDirect(key,student=false){
  const record=student?studentById(key):contactById(key);
  if(!record)return toast('通讯录中找不到该联系人');
  const field=student?'studentId':'contactId';
  let c=state.chats.find(item=>!item.group&&item[field]===key);
  if(!c){
    c=newDirectConversation(record,student);
    state.chats.unshift(c);
    if(!await persist()){
      state.chats=state.chats.filter(item=>item!==c);
      return;
    }
  }
  activeFilter='all';
  enterChat(c);
}

function senderProfile(key){
  if(!chat||selection)return;
  if(key===ME)return contactDetail(ME);
  const member=who(chat,key);
  if(!member)return toast('找不到该成员的资料');
  // Old direct chats may only have a directory ID on the conversation.
  // Never resolve a group alias by name, even after a member has left.
  const id=member.contactId||(!chat.group&&(chat.studentId||chat.contactId));
  if(id&&studentById(id))return actions.studentDetail(id);
  if(id&&contactById(id))return contactDetail(id);
  prefsPage('个人信息',`<div class="sb-fields">
    <div class="contact-identity">${avatar(member)}<div class="grow">
      <b>${esc(nameOf(member))}${genderIcon(member)}</b>
      ${member.note&&member.name?'<small>'+esc(member.name)+'</small>':''}
    </div></div>
    <div class="sb-field">该成员不在通讯录中，仅显示聊天中保存的资料。</div>
  </div>`,'sender-archive');
}

function contactRows(contacts){
  return contacts.map(p=>btn('contactDetail',avatar(p)+'<span class="grow cut">'+esc(nameOf(p))+
    (p.note?'<small class="cut">'+esc(p.name)+'</small>':'')+'</span>'+
    (p.id===ME?'<span class="directory-self">我</span>':''),'sb-member directory-person','',p.id)).join('');
}
function contactEditor(p,title,done,save){
  const el=profile(p,done,title);
  $('.page-body',el).insertAdjacentHTML('beforeend',`<div class="block">
    ${field('邮箱','email',p.email,'选填，企业邮箱',254)}
    ${field('部门','department',p.department,'选填，所在部门')}
    ${field('上级部门','parentDept',p.parentDept,'选填，可用 / 分隔多级部门',120)}
  </div>`);
  $('[name=email]',el).inputMode='email';
  el.saveProfile=patch=>save({...patch,
    email:$('[name=email]',el).value.trim(),
    department:$('[name=department]',el).value.trim(),
    parentDept:$('[name=parentDept]',el).value.trim()
  });
}
function addContact(){
  const p=person('',1+state.contacts.length%(window.presetAvatars.length-1));
  contactEditor(p,'添加联系人',()=>contactDetail(p.id),async patch=>{
    Object.assign(p,patch,{created:Date.now()});
    state.contacts.unshift(p);
    if(!await persist()){state.contacts=state.contacts.filter(item=>item!==p);return false}
    renderRail();
    return true;
  });
}
function contactNote(key){
  const owner=topLayer(),p=contactById(key);
  const el=page('设置备注和描述',`<div class="block">${field('备注','note',p.note,p.name)}</div>
    <h4>描述</h4><div class="block"><textarea aria-label="描述" class="text-edit" rows="5"
    maxlength="500" placeholder="添加描述">${esc(p.description)}</textarea></div>`,async()=>{
    if(el.busy)return;
    el.busy=true;
    const saved=await saveContact(key,{note:$('input',el).value.trim(),description:$('textarea',el).value.trim()});
    el.busy=false;
    if(saved&&el===topLayer()){pop();owner.draw()}
  },'保存');
}
function contactDetail(key){
  if(!contactById(key))return toast('联系人已删除');
  const self=key===ME;
  const owner=topLayer();
  const el=prefsPage('个人信息','',self?'contact-detail self-detail':'contact-detail');
  if(!self)$('header i.ib',el).outerHTML=ib('contactMore','dots','更多',key,24);
  el.closed=()=>owner?.draw?.();
  const body=$('.page-body',el);
  const next=icon('next',18);
  const shortcut=(title,glyph='')=>btn('shortcut',glyph+title,'','',title);
  el.draw=()=>{
    const p=contactById(key);
    if(!p)return;
    const scroll=body.scrollTop;
    const signature=workSignature(key);
    const identity=avatar(p)+`<span class="grow"><b><span class="cut">${esc(nameOf(p))}</span>${genderIcon(p)}</b>
      ${p.note?'<small class="cut">'+esc(p.name)+'</small>':''}</span>`;
    const department=`<span class="grow">${esc(p.department||'未填写')}
      ${p.parentDept?'<small>'+esc(p.parentDept)+'</small>':''}</span>`;
    const links=self?btn('shortcut',filterIcon('calendar')+'<span class="grow">查看日程</span>'+next,'','','查看日程'):
      shortcut('查看往来邮件',homeIcon('mail'))+shortcut('查看日程',filterIcon('calendar'));
    const note=self?'':'<div class="sb-fields">'+btn('contactNote','<span class="grow">设置备注和描述</span>'+next,'sb-field','',key)+'</div>';
    body.innerHTML=`<div class="sb-fields">
        ${btn('editContact',identity,'contact-identity',self?'编辑个人信息':'编辑联系人',key)}
        ${signature?btn('workSignature',esc(signature),'contact-signature','编辑工作签名',key):''}
        <div class="contact-links">${links}</div>
      </div>${note}
      <div class="sb-fields">
        ${btn(p.email?'contactEmail':'editContact','<span>邮箱</span><span class="grow contact-email">'+esc(p.email||'未填写')+'</span>','sb-field','',key)}
        ${btn('editContact','<span>部门</span>'+department+next,'sb-field contact-dept','',key)}
      </div>
      <div class="sb-fields">
        ${btn('organizations','<span>企业</span><span class="grow">'+esc(state.org)+verifiedIcon()+'</span>'+next,'sb-field')}
      </div>
      ${self?'':`<div class="contact-invite"><span class="cut">「${esc(state.org)}」${esc(nameOf(state.me))}</span>邀请加入</div>`}`;
    body.scrollTop=scroll;
  };
  $('.surface',el).insertAdjacentHTML('beforeend',`<div class="sb-footer">
    ${btn('contactChat','发消息','','',key)}${self?'':shortcut('写邮件')+shortcut('语音通话')}
  </div>`);
  el.draw();
}
function deleteContact(key){
  if(key===ME)return;
  const p=contactById(key);
  if(!p)return;
  const dlg=dialog('删除联系人','<p>将从通讯录删除“'+esc(nameOf(p))+'”，同时删除对应私聊、收藏和独占附件。已有群聊的历史消息会保留。</p>',async()=>{
    if(dlg.busy)return;
    dlg.busy=true;
    const {chats,contacts}=state;
    const direct=chats.filter(c=>!c.group&&c.contactId===key);
    state.chats=chats.filter(c=>!direct.includes(c));
    state.contacts=contacts.filter(item=>item!==p);
    if(!await persist(referencedMedia({chats:direct}))){
      state.chats=chats;state.contacts=contacts;dlg.busy=false;
      return;
    }
    if(topLayer()===dlg){pop();pop()}
    if(direct.includes(chat))exitChat();
    else renderRail();
    releasePreviews(referencedMedia(state));
    toast('已删除联系人');
  },'删除',true);
}
Object.assign(actions,{
  addContact,contactDetail,contactNote,
  senderProfile,noticeMember:senderProfile,
  contactChat:key=>openDirect(key),
  contactEmail:key=>copyText(contactById(key).email),
  contactMore:key=>menu([
    ['edit','编辑联系人',()=>actions.editContact(key)],
    ['smile','工作签名',()=>openWorkSignature(key)],
    ['trash','删除联系人',()=>deleteContact(key),'danger']
  ]),
  editContact:key=>{
    const owner=topLayer();
    contactEditor(contactById(key),key===ME?'编辑个人信息':'编辑联系人',()=>owner.draw(),patch=>saveContact(key,patch));
  }
});
