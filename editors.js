'use strict';
Object.assign(actions,{
  favorites:()=>searchPage(null,true),
  tips:()=>page('使用帮助',`<div class="help">
    <h3>开始聊天</h3>从本企业的通讯录打开联系人，点“发消息”开始私聊。点自己的头像也可以给自己发消息。长按消息列表中的会话可以调整未读数、置顶或删除。打开会话后，未读数自动清零。
    <h3>新建群聊</h3>进入“新建群聊”，填写群名称，再点“从通讯录添加”。可以按姓名、备注或学员编号搜索，切换搜索内容时会保留已勾选的成员。点“确定”后再点“创建”。
    <h3>管理群成员</h3>在群聊右上角点 ⋮，再点 ＋ 从通讯录选择成员，或点 － 批量移出成员。点头像可单独修改群内资料。移出后旧消息会保留，再次添加同一联系人时会恢复群内资料。
    <h3>群聊提示</h3>邀请、移出成员和置顶消息都会在群里留下提示。邀请时可选择附带最近的聊天记录，默认 30 条，最多 99 条。点提示中的“撤销”可移出本次邀请的成员。
    <h3>学员管理</h3>在工作台点“导入学员”，用 Excel 模板或逐条填写。进入“通讯录 → 我的学员”，打开详情后点“发消息”。在私聊工具栏点“学员信息”可修改资料。详情右上角 ⋮ 里的“删除”会同时删除该学员和对应的私聊。
    <h3>性别标识</h3>蓝色人像表示男，红色表示女，未设置时不显示。点个人信息页的名片可编辑性别。在“学员信息”里，妈妈、爸爸等身份会自动确定性别，选“家长”或“学员”可手动设置。
    <h3>标记与标签</h3>长按会话，点“添加…”即可标记或勾选多个标签。点首页“全部”按标记或标签筛选，滑到菜单底部可管理标签。在“已隐藏”里打开会话即可恢复显示。
    <h3>切换发言人</h3>点聊天标题，或点输入框右侧的 ＋ 选择“切换身份”。轻点发言人头像可查看个人信息，长按群消息旁的头像可 @ 该成员。
    <h3>编排聊天记录</h3>长按气泡可编辑、插入、引用、多选、撤回或删除。点时间可以修改它。右上角 ⋮ 可编辑成员、设置群主和聊天工具栏。
    <h3>语音转文字</h3>长按模拟语音，点“转文字”，手动输入后保存。点语音下方的文字可修改，清空后保存即可移除文字。
    <h3>存储空间</h3>从左上角菜单进入“设置 → 通用 → 存储空间”。清理缓存会保留聊天和收藏。点“管理”可按会话删除附件或全部消息，对应的收藏也会删除。
    <h3>本机模拟</h3>会话与文件仅存放在此设备，清除应用数据或卸载后无法恢复。语音条、通话和小程序为界面模拟。翻译支持部分家校常用语，也可以手动输入译文。</div>`)
});
function chooseAvatar(value,apply,group=false) {
  const el=layer(`<div class="sheet-title">选择头像</div>
    <div class="avatar-grid">${window.presetAvatars.map((_,i)=>btn('preset',avatar({avatar:i}),i===value?'picked':'','头像 '+(i+1),i)).join('')}</div>
    ${btn('uploadAvatar',icon('photo')+'从相册选择','menu-item blue')}
    ${group?btn('resetAvatar','使用群成员拼图','menu-item'):''}${btn('pop','取消','cancel')}`);
  el.use=v=>{pop();apply(v)};
}
Object.assign(actions,{
  preset:i=>topLayer().use(Number(i)),
  resetAvatar:()=>topLayer().use(null),
  uploadAvatar:()=>{
    const el=topLayer();
    pickFile('image/*',async file=>{
      try{
        const data=await avatarFile(file);
        if(el===topLayer())el.use(data);
      }catch{toast('这张图片无法读取，请换一张')}
    });
  },
  changeAvatar:()=>topLayer().changeAvatar(),
  member:key=>topLayer().member(key),
  removePerson:key=>topLayer().removePerson(key),
  addPerson:()=>topLayer().addPerson(),
  removeMembers:()=>topLayer().removeMembers(),
  allMembers:()=>topLayer().allMembers(),
  pickMatches:()=>topLayer().pickMatches(),
  moreMembers:()=>topLayer().moreMembers()
});
function field(label,name,value='',placeholder='',length=60) {
  return `<label class="field"><span>${label}</span><input name="${name}" value="${esc(value)}" placeholder="${esc(placeholder)}" maxlength="${length}" autocomplete="off"></label>`;
}
function genderField(person,label='性别'){
  const value=personGender(person),automatic=!!roleGender(person.role);
  const options=GENDERS.map(g=>`<option value="${g}"${g===value?' selected':''}>${g||'未设置'}</option>`).join('');
  return `<label class="field gender-field"><span>${label}</span>
    <select name="gender"${automatic?' disabled':''}>${options}</select>
    ${automatic?'<small class="gender-hint">随身份设置</small>':''}</label>`;
}
function profile(p,done,title,remove,student=null) {
  let photo=p.avatar;
  let classId=student?.classId||'';
  const self=p.id===ME;
  const el=page(title||(self?'我的资料':'编辑成员'),`
    <div class="block">${row('changeAvatar','头像',avatar(p))}
    ${student?field('学员姓名','name',student.name,'输入学员姓名',64):field('昵称','name',p.name,self?'我的昵称':'输入昵称',72)}${field('备注','note',p.note,'选填，优先显示备注',student||remove?512:60)}
    ${remove?'':genderField(student||p)}</div>
    ${student?`<div class="block">${row('profileClass','所在班级','<span class="cl-profile">'+esc(classLabel(classById(classId)))+'</span>')}</div>`:''}
    ${remove?`<div class="block">${btn('removePerson','移出群聊','row center danger')}</div>`:''}`,async()=>{
    const name=$('[name=name]',el).value.trim(),note=$('[name=note]',el).value.trim();
    if(!name)return toast(student?'请填写学员姓名':'请填写昵称');
    if(el.busy)return;
    const patch={name,note,avatar:photo,...el.signaturePatch};
    const gender=$('select[name=gender]',el);
    if(gender&&!gender.disabled)patch.gender=gender.value;
    if(el.saveProfile){
      el.busy=true;
      const saved=await el.saveProfile(patch);
      el.busy=false;
      if(!saved||el!==topLayer())return;
    }else{
      if(remove&&(name!==p.name||note!==(p.note||'')||photo!==p.avatar))p.customized=true;
      Object.assign(p,patch);
    }
    pop();
    if(!el.saveProfile&&!remove)refresh();
    done?.(p);
  },'完成');
  if(!student&&!remove)bindProfileSignature(el,p);
  if(self)el.saveProfile=patch=>saveSelfContact({...selfContact(),...patch});
  if(student){
    el.profileClass=()=>pickClass(classId,key=>{
      classId=key;
      $('.cl-profile',el).textContent=classLabel(classById(key));
      return true;
    });
    el.saveProfile=patch=>saveStudent(student,{...patch,classId});
  }
  el.changeAvatar=()=>chooseAvatar(photo,v=>{photo=v;$('.ava',el).outerHTML=avatar({avatar:v})});
  el.removePerson=()=>remove(()=>pop());
  return el;
}
actions.profileClass=()=>topLayer().profileClass();
// Directory identities survive name changes. Never match people by display text.
function groupEntries(people,lookup=new Map()){
  const totals=new Map(),seen=new Map();
  for(const p of people)totals.set(nameOf(p),(totals.get(nameOf(p))||0)+1);
  return people.map(p=>{
    const entry=lookup.get(p.contactId)||p;
    const display=nameOf(p);
    const order=(seen.get(display)||0)+1;
    seen.set(display,order);
    const hint=[p.note&&p.name!==display?p.name:'',entry.code,
      totals.get(display)>1&&!entry.code?'同名联系人 '+order:''].filter(Boolean).join(' · ');
    const search=[display,p.name,hint,entry.name,entry.note,entry.keyword].join(' ').normalize('NFKC').toLowerCase();
    return {p,hint,search};
  });
}
function groupIdentity({p,hint}){
  return avatar(p)+`<span class="grow"><span class="cut">${esc(nameOf(p))}${p.id===ME?'（我）':''}</span>${hint?`<small class="cut">${esc(hint)}</small>`:''}</span>`;
}
// Show one batch of avatars at a time, while always searching the whole directory.
function groupBrowser(el,entries,rowHTML,onFilter,labels={}){
  const body=$('.page-body',el);
  body.insertAdjacentHTML('beforebegin',`<label class="search">${icon('search',18)}
    <input type="search" aria-label="${labels.search||'搜索成员'}" placeholder="${labels.placeholder||'搜索姓名、备注或学员编号'}"></label>
    <div class="gp-status"></div>`);
  const input=$('input[type=search]',el);
  let shown=[],offset=0;
  el.moreMembers=()=>{
    $('.gp-more',body)?.remove();
    const batch=shown.slice(offset,offset+60);
    offset+=batch.length;
    body.insertAdjacentHTML('beforeend',batch.map(rowHTML).join('')+
      (offset<shown.length?btn('moreMembers','加载更多','gp-more'):''));
  };
  body.onscroll=()=>{
    if(offset<shown.length&&body.scrollHeight-body.clientHeight-body.scrollTop<350)el.moreMembers();
  };
  function filter(){
    const terms=input.value.normalize('NFKC').toLowerCase().trim().split(/\s+/);
    shown=entries.filter(item=>(!labels.matches||labels.matches(item))&&terms.every(t=>item.search.includes(t)));
    offset=0;
    const none=entries.length?(labels.unmatched||'没有找到匹配的成员'):(labels.empty||'请先在本企业通讯录中添加联系人');
    body.innerHTML=shown.length?'':empty(none,'person');
    body.scrollTop=0;
    el.moreMembers();
    onFilter?.(shown,!!input.value.trim());
  }
  input.oninput=filter;
  filter();
  return filter;
}
function pickGroupMembers(c,update,removing=false){
  const existing=new Map(c.members.filter(p=>p.contactId).map(p=>[p.contactId,p]));
  const selected=new Map();
  const keyOf=p=>removing?p.id:p.contactId;
  const el=page(removing?'移出群成员':'选择成员','',()=>{
    if(!selected.size)return;
    if(removing){
      return confirmAction('移出群成员',`确定移出选中的 ${selected.size} 位成员吗？原有消息将保留。`,()=>{
        removeGroupMembers(c,[...selected.values()]);
        pop();
        update(true);
      },'移出');
    }
    const history=readHistory();
    if(history===null)return;
    joinGroupContacts(c,selected.values(),history);
    pop();
    update(true);
  },removing?'移出':'确定',removing?'group-browser gp-removing':'group-browser');
  const readHistory=!removing&&state.chats.includes(c)?invitationOptions(el,c):()=>0;
  const directory=directoryContacts();
  const entries=removing?groupEntries(c.members.filter(p=>!p.removed),new Map(directory.map(p=>[p.contactId,p]))):
    groupEntries(directory).map(item=>{
    const member=existing.get(item.p.contactId);
    return {...item,joined:member&&!member.removed};
  });
  bindMemberSelection(el,entries,keyOf,selected);
}
// Both group membership and class enrollment select stable directory IDs.
function bindMemberSelection(el,entries,keyOf,selected,identity=groupIdentity,labels={}){
  const contacts=new Map(entries.filter(item=>!item.joined).map(({p})=>[keyOf(p),p]));
  const body=$('.page-body',el);
  const submit=$('[data-do=submit]',el);
  let candidates=[],filtered=false;
  function status(){
    submit.disabled=!selected.size;
    const allPicked=candidates.every(p=>selected.has(keyOf(p)));
    if(labels.onStatus)return labels.onStatus(selected,candidates,allPicked);
    const label=allPicked?'取消全选':filtered?'全选搜索结果':'全选';
    $('.gp-status',el).innerHTML=`<span>已选 ${selected.size} 人</span>`+
      (candidates.length?btn('pickMatches',label,'blue'):'');
  }
  el.pickMatches=()=>{
    const clear=candidates.every(p=>selected.has(keyOf(p)));
    for(const person of candidates){
      if(clear)selected.delete(keyOf(person));
      else selected.set(keyOf(person),person);
    }
    for(const input of all('input:not(:disabled)',body))input.checked=selected.has(input.value);
    status();
  };
  body.onchange=e=>{
    const key=e.target.value;
    if(!contacts.has(key))return;
    if(e.target.checked)selected.set(key,contacts.get(key));
    else selected.delete(key);
    status();
  };
  return groupBrowser(el,entries,item=>{
    const key=keyOf(item.p);
    return `<label class="person-row${item.joined?' gp-joined':''}">
      <input type="checkbox" name="contact" value="${esc(key)}"${item.joined?' disabled checked':selected.has(key)?' checked':''}>
      ${identity(item)}${item.joined?'<small>已加入</small>':''}</label>`;
  },(shown,hasQuery)=>{
    candidates=shown.filter(item=>!item.joined).map(item=>item.p);
    filtered=hasQuery;
    status();
  },labels);
}
function createGroup(){
  const c=conversation('',[],true);
  const el=page('新建群聊',`<div class="block">${field('群名称','name','','输入群聊名称')}${row('changeAvatar','群头像',chatAvatar(c))}</div>
    <h4>群成员</h4><div class="block gp-members"></div>`,async()=>{
    if(el.busy)return;
    c.name=$('input',el).value.trim();
    if(!c.name)return toast('请填写群名称');
    if(!members(c).some(p=>p.id!==ME))return toast('请从通讯录中选择至少一位成员');
    el.busy=true;
    c.members=c.members.filter(p=>!p.removed);
    state.chats.unshift(c);
    if(!await persist()){
      state.chats=state.chats.filter(item=>item!==c);
      el.busy=false;
      return;
    }
    activeFilter='all';
    if(topLayer()===el)enterChat(c);else renderRail();
  },'创建');
  function draw(){
    $('.gp-members',el).innerHTML=memberGrid(c,true);
    $('[data-do=changeAvatar] .ava',el).outerHTML=chatAvatar(c);
  }
  bindMembers(el,c,draw,true);
  draw();
}
function memberGrid(c,creating=false){
  const people=members(c);
  const buttons=people.slice(0,19).map(p=>btn('member',avatar(p)+`<span class="cut">${esc(p.id===ME?'我':nameOf(p))}</span>`,'member','',p.id));
  return `<div class="member-grid">${buttons.join('')}</div>`+
    (people.length>19?row('allMembers','查看全部群成员',people.length+' 人'):'')+
    (creating?row('addPerson',icon('plus',20)+'从通讯录添加'):'');
}
function bindMembers(el,c,draw,creating=false) {
  const update=(membershipChanged=false)=>{
    draw();
    if(!creating)refresh(membershipChanged&&chat===c);
    if(topLayer()?.classList.contains('group-roster'))topLayer().draw();
  };
  el.member=key=>{
    const p=who(c,key);
    if(!p||p.removed)return;
    if(key===ME&&!creating)return contactDetail(ME);
    const remove=leave=>confirmAction('移出群聊',`确定移出“${nameOf(p)}”吗？原有消息将保留。`,()=>{
      leave();
      removeGroupMembers(c,[p]);
      update(true);
    },'移出');
    const student=c.studentId&&key!==ME?studentById(c.studentId):null;
    const person=!c.group&&!student&&key!==ME&&c.contactId?contactById(c.contactId):null;
    const editor=profile(person||p,()=>update(),undefined,c.group&&key!==ME?remove:null,student);
    if(!c.group&&!student&&key!==ME&&c.contactId)editor.saveProfile=patch=>saveContact(c.contactId,patch);
  };
  el.allMembers=()=>{
    const roster=page('群成员','',null,'','group-browser group-roster');
    roster.member=el.member;
    const lookup=new Map(directoryContacts().map(p=>[p.contactId,p]));
    roster.draw=()=>{
      const old=$('.search input',roster)?.value||'';
      $('.search',roster)?.remove();
      $('.gp-status',roster)?.remove();
      groupBrowser(roster,groupEntries(members(c),lookup),item=>btn('member',groupIdentity(item),'person-row','',item.p.id));
      if(old){
        const input=$('.search input',roster);
        input.value=old;
        input.oninput();
      }
    };
    roster.draw();
  };
  el.addPerson=()=>pickGroupMembers(c,update);
  el.removeMembers=()=>pickGroupMembers(c,update,true);
  el.changeAvatar=()=>chooseAvatar(c.avatar,v=>{c.avatar=v;update()},true);
}
const groupHistoryKinds={
  files:['文件','folder',m=>m.type==='file'],
  photos:['图片/视频','photo',m=>m.type==='image'||m.type==='video'],
  links:['链接','link',m=>m.type==='text'&&/(?:https?:\/\/|www\.)\S+/i.test(m.text)],
  voices:['语音','audio',m=>m.type==='voice']
};
function groupHistory(c,key){
  const [title,,matches]=groupHistoryKinds[key];
  const result=c.msgs.filter(m=>!m.revoked&&matches(m)).reverse();
  const el=page(title,result.length?'':empty('暂无'+title,'search'));
  const body=$('.page-body',el);
  el.hits=result.map(m=>[c,m]);
  let shown=0;
  el.more=()=>{
    const end=Math.min(shown+60,result.length);
    let html='';
    for(;shown<end;shown++){
      const m=result[shown],sender=who(c,m.from);
      html+=btn('jump',avatar(sender)+`<span class="grow cut">${esc(nameOf(sender))}<small class="cut">${esc(summary(m))}</small></span>
        <time>${dateLabel(m.t,true)}</time>`,'person-row','',shown);
    }
    $('[data-do=groupMoreHistory]',body)?.remove();
    body.insertAdjacentHTML('beforeend',html+(shown<result.length?btn('groupMoreHistory','加载更多','row center blue'):''));
  };
  el.more();
}
actions.groupMoreHistory=()=>topLayer().more();
actions.groupStudentInfo=key=>{const c=findChat(key);if(c?.group)groupStudentInfo(c)};
function groupSettingsHTML(c){
  const people=members(c);
  const grid=people.slice(0,8).map(p=>btn('member',avatar(p)+`<span class="cut">${esc(nameOf(p))}</span>`,
    'member'+(!c.internal&&p.contactId&&studentById(p.contactId)?' gp-external':''),'',p.id)).join('');
  const labels=state.labels.filter(l=>c.labelIds?.includes(l.id));
  const chip=labels.length?`<span class="gp-chip cut">${esc(labels.map(l=>l.name).join('、'))}</span>`:'';
  const kinds=Object.entries(groupHistoryKinds).map(([key,[name,symbol]])=>{
    const glyph=symbol==='link'?'<svg width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"><path d="m9 8 4-4a5 5 0 0 1 7 7l-4 4M15 16l-4 4a5 5 0 0 1-7-7l4-4M8 16l8-8"/></svg>':icon(symbol,21);
    return btn('setting',glyph+name,'','',key);
  }).join('');
  const announcement=c.announcement?`<small class="cut">${esc(c.announcement)}</small>`:'';
  const owner=esc(nameOf(who(c,c.owner||ME)));
  return `<div class="gp-intro"><div class="grow">
      ${btn('setting',`<span class="cut">${esc(c.name)}</span>`+icon('next',16),'gp-title','修改群名称','name')}
      <p>由企业微信用户创建，可邀请微信用户进群</p></div>
      ${btn('changeAvatar',chatAvatar(c),'gp-photo','修改群头像')}
    </div>
    <div class="block"><div class="member-grid">
      ${grid}${btn('addPerson',icon('plus',24),'gp-action','添加群成员')}
      ${people.length>1?btn('removeMembers',icon('minus',24),'gp-action','移出群成员'):''}
    </div>${row('allMembers','查看全部群成员',people.length+'人')}</div>
    <div class="block">
      ${btn('setting',`<span class="gp-bulletin">群公告${announcement}</span><span class="right">${icon('next',17)}</span>`,'row','','announcement')}
      ${row('setting','备注',`<span class="cut">${esc(c.note)}</span>`,'note')}
    </div>
    <div class="block">${row('setting','查找聊天记录','','find')}<div class="gp-kinds">${kinds}</div></div>
    <div class="block">${row('groupStudentInfo','学员信息','',c.id)}${row('setting','群主',`<span class="cut">${owner}</span>`,'owner')}
      ${row('setting','聊天工具栏','','toolbar')}${row('setting','未读消息数',c.unread,'unread')}</div>
    <div class="block">
      ${toggle('muteChat','消息免打扰',c.muted)}${toggle('pinChat','置顶聊天',c.pinned)}
      ${toggle('externalGroup','显示为外部群',!c.internal)}
      ${toggle('markGroup','标记',c.marked)}${row('setting','标签',chip,'labels')}
    </div>
    <div class="block">${toggle('names','显示群成员名称',!c.hideNames)}
      ${toggle('timeAll','显示每条消息时间',c.timeAll)}${toggle('receipts','显示已读状态',c.receipts??state.receipts)}</div>
    <div class="block">${row('setting','清空聊天记录','','clear')}</div>
    <div class="block">${btn('setting','删除群聊','row center danger','','delete')}</div>`;
}
function settings(c){
  const el=page(c.group?'群聊信息':'聊天信息','',null,'',c.group?'group-settings':'');
  if(c.group)$('header',el).innerHTML=ib('pop','arrow','返回','',25);
  function draw(){
    const body=$('.page-body',el);
    const scroll=body.scrollTop;
    body.innerHTML=c.group?groupSettingsHTML(c):`<div class="block">${memberGrid(c)}</div>
      ${isSelfChat(c)?'':`<div class="block">${c.studentId?row('studentInfo','学员信息','',c.studentId)+row('studentDetail','学员详情','',c.studentId):row('linkStudent','关联学员','',c.id)}</div>`}
      <div class="block">${row('setting','查找聊天记录','','find')}${row('setting','未读消息数',c.unread,'unread')}
      ${row('setting','标记与标签',c.marked?'已标记':'','labels')}
      ${isInternalChat(c)?'':row('setting','聊天工具栏','','toolbar')}${toggle('pinChat','置顶会话',c.pinned)}
      ${toggle('muteChat','消息免打扰',c.muted)}${toggle('timeAll','显示每条消息时间',c.timeAll)}
      ${toggle('receipts','显示已读状态',c.receipts??state.receipts)}
      </div>
      <div class="block">${btn('setting','清空聊天记录','row center danger','','clear')}${btn('setting','删除会话','row center danger','','delete')}</div>`;
    body.scrollTop=scroll;
  }
  bindMembers(el,c,draw);
  el.draw=draw;
  el.setting=key=>{
    if(groupHistoryKinds[key])return groupHistory(c,key);
    if(key==='note'||key==='announcement'){
      const note=key==='note';
      const input=note?`<input value="${esc(c.note)}" placeholder="群聊备注" maxlength="60">`:
        `<textarea rows="6" placeholder="填写群公告" maxlength="3000">${esc(c.announcement)}</textarea>`;
      const dlg=dialog(note?'备注':'群公告',input,()=>{
        c[key]=$('input,textarea',dlg).value.trim();pop();refresh();draw();
      },'保存');
      $('input,textarea',dlg).focus();
      return;
    }
    if(key==='delete')return eraseChat(c);
    if(key==='find')return searchPage(c);
    if(key==='unread')return unreadDialog(c,draw);
    if(key==='toolbar')return toolbarSettings(c.group);
    if(key==='labels')return markSheet(c,draw);
    if(key==='clear')return confirmAction('清空聊天记录','这会删除该会话中的所有消息，包括收藏，无法恢复。',()=>{
      c.msgs=[];c.unread=0;c.pin=null;c.draft='';c.draftTime=0;
      if(chat===c)quoted=null;
      refresh();cleanMedia();draw();
    },'清空');
    if(key==='owner')return personPicker(c,c.owner||ME,k=>{c.owner=k;refresh();draw()},'选择群主');
    if(key==='name'){
      const d=dialog('群名称',`<input value="${esc(c.name)}" maxlength="60">`,()=>{
        const v=$('input',d).value.trim();if(!v)return toast('请填写群名称');
        c.name=v;pop();refresh();draw();
      });
      return;
    }
    if(key==='receipts'){
      if(c.receipts===undefined)c.receipts=!state.receipts;
      else if(c.receipts!==!!state.receipts)delete c.receipts;
      else c.receipts=!c.receipts;
    }else c[key]=!c[key];
    refresh();draw();
  };
  draw();
}
for(const [a,k] of Object.entries({pinChat:'pinned',muteChat:'muted',timeAll:'timeAll',receipts:'receipts',names:'hideNames',externalGroup:'internal',markGroup:'marked'})){
  actions[a]=()=>topLayer().setting(k);
}
actions.setting=key=>topLayer().setting(key);
actions.linkStudent=key=>{
  const c=findChat(key);
  if(!c||c.group||c.studentId||isSelfChat(c))return;
  pop();
  linkStudent(c);
};
function personPicker(c,current,choose,title='切换发言人'){
  const people=members(c);
  const large=people.length>19;
  const names=new Set(people.map(nameOf));
  const lookup=large||names.size!==people.length?new Map(directoryContacts().map(p=>[p.contactId,p])):new Map();
  const entries=groupEntries(people,lookup);
  const item=entry=>btn('choosePerson',groupIdentity(entry)+(entry.p.id===current?icon('check'):''),
    'person-row'+(entry.p.id===current?' blue':''),'',entry.p.id);
  const el=large?page(title,'',null,'','group-browser'):
    layer(`<div class="sheet-title">${esc(title)}</div><div class="picker-list">${entries.map(item).join('')}</div>${btn('pop','取消','cancel')}`);
  if(large)groupBrowser(el,entries,item);
  el.choose=choose;
}
actions.choosePerson=k=>{const fn=topLayer().choose;pop();fn(k)};
