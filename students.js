'use strict';

const ROLE_GENDERS=new Map([
  ['学员',''],['妈妈','女'],['爸爸','男'],['家长',''],
  ['爷爷','男'],['奶奶','女'],['外婆','女'],['外公','男']
]);
const STUDENT_ROLES=[...ROLE_GENDERS.keys()];
const GENDERS=['','男','女'];
// Keep the manual choice when a family role temporarily determines the icon.
const roleGender=role=>ROLE_GENDERS.get(role)||'';
const personGender=p=>roleGender(p.role)||(GENDERS.includes(p.gender)?p.gender:'');
const studentById=key=>state.students.find(s=>s.id===key);
const studentChatOf=key=>state.chats.find(c=>!c.group&&c.studentId===key);
const studentNickname=s=>s.nickname||s.name;
const identityRemark=s=>joinRemarkParts([s.name,s.role||'家长']);
const studentDisplay=s=>s.note||studentNickname(s);
const studentMember=s=>({name:studentNickname(s),note:s.note,avatar:s.avatar});
const studentSearchFields=(s,classes)=>[s.name,s.code,s.nickname,s.note,s.role,s.description,
  classes.get(s.classId),s.campus,s.grade,s.classType,s.time,...(s.tags||[]),studentDisplay(s)];

// Older spaces kept the identity in the chat member's name. Move it into an
// editable remark once per enterprise, so clearing it survives the next load.
function initIdentityRemarks(space){
  if(space.tracksIdentityRemarks)return false;
  const students=new Map();
  for(const s of space.students){
    students.set(s.id,s);
    if(!s.note){
      s.note=identityRemark(s);
      s.autoIdentity=true;
    }
  }
  for(const c of space.chats){
    for(const p of c.members){
      if(p.removed)continue;
      const s=students.get(c.group?p.contactId:c.studentId);
      if(!s)continue;
      p.contactId=s.id;
      const oldName=s.role==='学员'?s.name:`${s.name}_${s.role}`;
      if(!p.customized||p.name===oldName){
        p.name=studentNickname(s);
        if(!p.customized||!p.note)p.note=s.note;
      }
    }
  }
  space.tracksIdentityRemarks=true;
  return true;
}

async function saveStudent(s,patch){
  if(!s||studentById(s.id)!==s)return false;
  const changingClass='classId' in patch&&patch.classId!==s.classId;
  if('classId' in patch){
    const record=classById(patch.classId);
    if(patch.classId&&!record){toast('班级已不存在，请重新选择');return false}
    patch={...patch,...classAssignment(record)};
  }
  const previous={...s};
  // Profile forms also submit the unchanged remark when editing a name or avatar.
  const editedNote='note' in patch&&patch.note!==s.note;
  if(editedNote)patch={...patch,autoIdentity:false};
  else if(s.autoIdentity&&('name' in patch||'role' in patch)){
    patch={...patch,note:identityRemark({...s,...patch})};
  }
  Object.assign(s,patch);
  if(editedNote&&s.groupRemark){
    // A manual edit can change just the personal text after an applied prefix.
    if(s.note?.startsWith(s.groupRemark.prefix+'_'))s.groupRemark={...s.groupRemark,auto:false};
    else delete s.groupRemark;
  }
  const rollback=updateMembers(s.id,studentMember(s),editedNote,studentMember(previous));
  const undoInvites=changingClass?stageAutoInvites([s]):null;
  if(!await persist()){
    undoInvites?.();
    for(const k of Object.keys(patch))if(!(k in previous))delete s[k];
    Object.assign(s,previous);
    rollback();
    return false;
  }
  renderRail();
  if(chat)renderChat();
  return true;
}

async function addStudents(rows){
  const now=Date.now(),date=localTime(now).slice(0,10).replaceAll('-','');
  const lastSerial=state.studentSerial||0;
  const classCount=state.classes.length;
  const validIds=new Set(state.classes.map(r=>r.id));
  if(rows.some(r=>r.classId&&!validIds.has(r.classId))){toast('班级已不存在，请重新选择');return false}
  const students=rows.map((row,i)=>{
    const {name,nickname,role,gender='',source,classId=''}=row;
    const serial=lastSerial+i+1;
    return {id:id(),code:`CN${date}${String(serial).padStart(4,'0')}`,created:now,
      name,nickname,role,gender,source,classId,...classSchedule(row),avatar:1+(serial-1)%(window.presetAvatars.length-1),
      note:identityRemark(row),autoIdentity:true,description:'',tags:[],starred:false};
  });
  resolveStudentClasses(state,students);
  state.students.unshift(...students);
  state.studentSerial=lastSerial+students.length;
  const undoInvites=stageAutoInvites(students);
  if(await persist())return true;
  undoInvites();
  state.classes.length=classCount;
  state.studentSerial=lastSerial;
  state.students.splice(0,students.length);
  return false;
}

actions.studentChat=key=>openDirect(key,true);

// Existing private conversations can be connected explicitly. Names are not identifiers.
function linkStudent(c){
  if(isSelfChat(c))return;
  const linked=new Set(state.chats.map(item=>item.studentId));
  const choices=state.students.filter(s=>!linked.has(s.id));
  if(!choices.length){
    return dialog('尚未关联学员','<p>请先添加学员，再从这里选择要关联的学员。每位学员只能关联一个私聊。</p>',
      ()=>{pop();actions.studentImport()},'添加学员');
  }
  const el=page('关联学员',`<div class="search-wrap"><label class="search">${icon('search',18)}
    <input type="search" placeholder="搜索学员姓名、昵称或编号"></label></div><div class="sb-results"></div>`);
  const input=$('input',el);
  function draw(){
    const q=input.value.trim().toLowerCase();
    const matches=choices.filter(s=>[s.name,s.nickname,s.code,s.campus,s.grade,s.classType,s.time,studentDisplay(s)].join(' ').normalize('NFKC').toLowerCase().includes(q.normalize('NFKC')));
    studentResults(el,matches,'new',0,'bindStudent');
  }
  input.oninput=draw;
  el.bind=s=>{
    const dlg=dialog('关联学员',`<p>将“${esc(titleOf(c))}”合并到“${esc(studentDisplay(s))}”，保留私聊记录并使用学员的名称和头像。原联系人将从企业通讯录移除，以后删除该学员也会删除这段私聊。</p>`,async()=>{
      if(c.studentId||studentChatOf(s.id))return;
      const {contacts}=state,key=c.contactId,changes=[];
      if(key){
        state.contacts=contacts.filter(p=>p.id!==key);
        delete c.contactId;
        for(const group of state.chats.filter(item=>item.group)){
          const p=group.members.find(item=>item.contactId===key);
          if(!p)continue;
          changes.push([p,{...p}]);
          // Keep historical speakers distinct if both already belong to this group.
          if(group.members.some(item=>item.contactId===s.id))delete p.contactId;
          else{
            p.contactId=s.id;
            if(!p.customized)Object.assign(p,studentMember(s));
          }
        }
      }
      c.studentId=s.id;
      const member=c.members[0];
      changes.push([member,{...member}]);
      Object.assign(member,{contactId:s.id},studentMember(s));
      if(!await persist()){
        delete c.studentId;
        if(key)c.contactId=key;
        state.contacts=contacts;
        for(const [p,old] of changes)Object.assign(p,old);
        return;
      }
      if(topLayer()===dlg){pop();pop()}
      renderRail();
      if(chat===c){renderChat();studentInfo(s.id)}
    },'关联');
  };
  draw();
}
actions.bindStudent=key=>topLayer().bind(studentById(key));

actions.deleteStudent=key=>{
  const s=studentById(key);
  if(!s)return;
  const dlg=dialog('删除学员',`<p>确定删除“${esc(studentDisplay(s))}”吗？该联系人、对应私聊、收藏和未被其他会话使用的附件将从本机删除，无法恢复。</p>`,async()=>{
    if(dlg.busy)return;
    dlg.busy=true;
    const students=state.students,chats=state.chats;
    const matching=chats.filter(c=>!c.group&&c.studentId===key);
    state.students=students.filter(item=>item!==s);
    state.chats=chats.filter(c=>!matching.includes(c));
    if(!await persist(referencedMedia({chats:matching}))){
      state.students=students;state.chats=chats;
      dlg.busy=false;
      return;
    }
    if(matching.includes(chat)){
      popAll();
      exitChat();
    }else{
      while(topLayer()&&!topLayer().matches('.student-list-page,.student-search-page,.cl-roster,.group-student-list'))pop();
      if(topLayer()?.matches('.cl-roster,.group-student-list'))topLayer().draw();
      renderRail();
    }
    releasePreviews(referencedMedia(state));
    for(const el of all('.student-list-page,.student-search-page',layers))el.draw();
    toast('已删除学员');
  },'删除',true);
};

actions.workbenchManage=()=>page('应用管理','');

function studentHeaderActions(current){
  const work=current===3;
  const glyph=work?'<rect x="3" y="3" width="6.8" height="6.8" rx="1.4"/><rect x="14" y="3" width="6.8" height="6.8" rx="1.4"/><rect x="3" y="14" width="6.8" height="6.8" rx="1.4"/><rect x="14" y="14" width="6.8" height="6.8" rx="1.4"/>':
    '<path d="M14 19H2v-1.4q0-1 2-2l4.5-2.2q2-1.4.3-3C6 7.2 7 2 11.4 2c3.5 0 5.5 4.3 2.7 8.3-.8 1-1 2 0 3M19 13v8m-4-4h8"/>';
  return btn('searchStudents',homeIcon('search'),'home-action',work?'搜索应用与功能':'搜索通讯录',work?'apps':'people')+
    btn(work?'workbenchManage':'studentImport',`<svg width="23" height="23" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round" stroke-linecap="round">${glyph}</svg>`,'home-action',work?'应用管理':'添加学员');
}

function studentWorkbench(){
  const art=`<svg viewBox="0 0 152 118" aria-hidden="true">
    <defs>
      <linearGradient id="folderBlue" x1=".2" y1="0" x2=".8" y2="1">
        <stop stop-color="#7ec6ff"/><stop offset="1" stop-color="#3979ed"/>
      </linearGradient>
      <linearGradient id="sheetWhite" x1="0" y1="0" x2=".8" y2="1">
        <stop stop-color="#fff"/><stop offset="1" stop-color="#eef6ff"/>
      </linearGradient>
    </defs>
    <circle cx="81" cy="59" r="55" fill="#fff" opacity=".24"/>
    <circle cx="81" cy="59" r="46" fill="none" stroke="#fff" opacity=".65"/>
    <ellipse cx="81" cy="100" rx="47" ry="4" fill="#7f9fe6" opacity=".18"/>
    <g transform="rotate(-8 80 58)">
      <path fill="#4583ee" d="M42 47q0-6 6-6h21l7 6h36q6 0 6 6v40H42z"/>
      <rect x="53" y="22" width="57" height="62" rx="6" fill="#95b5f3"/>
      <rect x="54" y="19" width="57" height="62" rx="6" fill="url(#sheetWhite)"/>
      <circle cx="67" cy="33" r="4" fill="#6faaff"/><path fill="#6faaff" d="M60 43q0-10 7-6 7-4 7 6z"/>
      <path d="M81 32h20M81 40h14M63 51h36" fill="none" stroke="#bad5ff" stroke-width="3" stroke-linecap="round"/>
      <path fill="url(#folderBlue)" d="M42 91l-5-29q-1-5 5-5h26l6 5h42q6 0 6 6l-4 23q-1 5-6 5H48q-5 0-6-5"/>
      <path d="M80 86V70m-7 7 7-7 7 7" stroke="#fff" stroke-width="4" fill="none" stroke-linejoin="round" stroke-linecap="round"/>
    </g>
    <circle fill="#36c886" cx="115" cy="81" r="12"/>
    <path d="M110 81l3.5 4 7-8" stroke="#fff" fill="none" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"/>
    <path d="M28 22v10m-5-5h10m94 2v6m-3-3h6" stroke="#88b9fa" stroke-width="2" stroke-linecap="round"/>
    <circle cx="20" cy="80" r="3" fill="#ffd372"/>
  </svg>`;
  return `<div class="student-banner">
    <div><strong>学员通讯录</strong><p>用 Excel 批量导入名单<br>也可以逐个添加学员</p></div>${art}</div>
    <section class="work-apps"><h3>学员联系</h3>
    ${workbenchApps().map(([key,title,glyph])=>btn(key,`<i>${glyph}</i>${title}`,'work-tile')).join('')}</section>`;
}
function workbenchApps(){
  const glyph=`<svg viewBox="0 0 32 32" width="31" height="31" aria-hidden="true">
    <path fill="currentColor" d="M1 27q0-2 4-4l5-2.5q3-1.8.8-4C5 10 7.8 3 13.5 3S22 10 16.3 16.5q-2.2 2.2 1 4l5 2.5q3.8 2 3.8 4v2H1z"/>
    <path stroke="currentColor" stroke-width="2.6" stroke-linecap="round" d="M26 9v9m-4.5-4.5h9"/></svg>`;
  const parentGlyph=`<svg viewBox="0 0 32 32" width="29" height="29" aria-hidden="true" fill="currentColor" fill-rule="evenodd">
    <path d="M12 3.4C5.8 3.4.8 7.6.8 12.9c0 3 1.6 5.6 4.2 7.4l-1 3.5 3.9-2a13 13 0 0 0 4.9.5A10.4 9.1 0 0 1 23 11C22 6.6 17.5 3.4 12 3.4ZM6.6 10a1.45 1.45 0 1 0 2.9 0 1.45 1.45 0 1 0-2.9 0Zm7.9 0a1.45 1.45 0 1 0 2.9 0 1.45 1.45 0 1 0-2.9 0Z"/>
    <path d="M22.3 12c5 0 9 3.5 9 7.8 0 2.5-1.3 4.6-3.5 6.1l.9 2.9-3.3-1.7a10 10 0 0 1-3.1.5c-5 0-9-3.5-9-7.8s4-7.8 9-7.8Zm-4.5 5.6a1.2 1.2 0 1 0 2.4 0 1.2 1.2 0 1 0-2.4 0Zm6.5 0a1.2 1.2 0 1 0 2.4 0 1.2 1.2 0 1 0-2.4 0Z"/>
  </svg>`;
  return [
    ['studentImport','导入学员',glyph,'使用 Excel 模板导入名单，或手动添加学员'],
    ['remarkManager','备注管理',icon('edit',27),'按班级或学员批量修改、取消备注'],
    ['myClasses','我的班级',classGlyph,'管理班级、学员名单和绑定的群聊'],
    ['parentMessages','家长消息',parentGlyph,'管理常用语，向学员会话批量插入消息']
  ];
}
