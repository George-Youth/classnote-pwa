'use strict';

// Class identity is local to an enterprise. Student schedule fields are cached
// for remarks and searches, and are only populated from the associated class.
function classLabel(record){
  if(!record)return '未绑定';
  const fields=[record.campus,record.classType,record.time];
  if(record.grade)fields.splice(1,0,record.grade);
  return fields.map(v=>v||'—').join(' · ');
}
function classById(key){
  return key?state.classes.find(r=>r.id===key):undefined;
}
function classSchedule(row){
  return {campus:row?.campus?.trim()||'',grade:row?.grade?.trim()||'',
    classType:row?.classType?.trim()||'',time:row?.time?.trim()||''};
}
function scheduleKey(row){
  const {campus,grade,classType,time}=classSchedule(row);
  return campus||grade||classType||time?JSON.stringify([campus,grade,classType,time]):'';
}
function findScheduleClass(row){
  const key=scheduleKey(row);
  return key?state.classes.find(r=>scheduleKey(r)===key):undefined;
}
function classAssignment(record){
  return {classId:record?.id||'',...classSchedule(record)};
}

// Migrate old rosters and schedule-based workbooks without relying on student names.
function resolveStudentClasses(space,students){
  const byId=new Map(space.classes.map(r=>[r.id,r]));
  const bySchedule=new Map(space.classes.map(r=>[scheduleKey(r),r]));
  for(const student of students){
    let record=byId.get(student.classId);
    if(!record){
      const key=scheduleKey(student);
      if(!key)continue;
      record=bySchedule.get(key);
      if(!record){
        record={id:id(),...classSchedule(student)};
        space.classes.push(record);
        bySchedule.set(key,record);
      }
    }
    Object.assign(student,classAssignment(record));
  }
}
function initClasses(space){
  if(!Array.isArray(space.classes)){
    space.classes=[];
    resolveStudentClasses(space,space.students);
    return true;
  }
  // Existing classes keep their IDs and names until a grade is entered.
  if(!space.classes.some(r=>r.grade==null))return false;
  const grades=new Map();
  for(const r of space.classes)grades.set(r.id,r.grade??='');
  for(const s of space.students)if(grades.has(s.classId))s.grade=grades.get(s.classId);
  return true;
}

async function addClass(data){
  const schedule=classSchedule(data);
  if(!validClass(schedule))return false;
  const record={id:id(),...schedule};
  state.classes.unshift(record);
  if(await persist())return record;
  state.classes.splice(state.classes.indexOf(record),1);
  return false;
}
function validClass(schedule,except){
  if(!scheduleKey(schedule)){toast('请填写班级信息');return false}
  if(Object.values(schedule).some(v=>v.length>64)){toast('每项最多填写 64 个字符');return false}
  if(state.classes.some(r=>r!==except&&classLabel(r)===classLabel(schedule))){
    toast('此班级已存在');return false;
  }
  return true;
}
async function updateClass(record,data){
  if(!state.classes.includes(record))return false;
  const previous=classSchedule(record),schedule=data&&classSchedule(data);
  if(schedule&&!validClass(schedule,record))return false;
  const roster=state.students.filter(s=>s.classId===record.id);
  const groups=state.chats.filter(c=>c.group&&c.classId===record.id);
  const index=state.classes.indexOf(record);
  if(schedule)Object.assign(record,schedule);
  else{
    state.classes.splice(index,1);
    for(const c of groups)delete c.classId;
  }
  const assignment=classAssignment(schedule?record:null);
  for(const s of roster)Object.assign(s,assignment);
  if(await persist())return true;
  if(!schedule)state.classes.splice(index,0,record);
  Object.assign(record,previous);
  for(const c of groups)c.classId=record.id;
  for(const s of roster)Object.assign(s,classAssignment(record));
  return false;
}

function missingClassStudents(c){
  if(!c?.group||!classById(c.classId))return [];
  const active=new Set(c.members.filter(p=>!p.removed).map(p=>p.contactId));
  return state.students.filter(s=>s.classId===c.classId&&!active.has(s.id));
}
function stageClassInvitation(c,students){
  const history=state.inviteHistory!==false?availableInviteHistory(c,DEFAULT_INVITE_HISTORY):0;
  return joinGroupContacts(c,students.map(s=>({contactId:s.id,...studentMember(s)})),history);
}
// Only process new bindings. Editing other details, reopening a group or
// restarting the app must not bring a deliberately removed member back.
function stageAutoInvites(students){
  const byClass=new Map(),undo=[];
  for(const s of students){
    if(!s.classId)continue;
    if(!byClass.has(s.classId))byClass.set(s.classId,[]);
    byClass.get(s.classId).push(s);
  }
  for(const c of state.chats){
    if(!c.group||!c.autoInviteStudents||!byClass.has(c.classId))continue;
    undo.push(stageClassInvitation(c,byClass.get(c.classId)));
  }
  return ()=>{for(const restore of undo)restore()};
}
// Commit the roster and all new group invitations together. Removing a student
// from a class never removes a contact, a group member or a conversation.
async function changeClassRoster(record,selected,removing){
  if(switchingEnterprise||!state.classes.includes(record))return false;
  const students=state.students.filter(s=>selected.get(s.id)===s&&(s.classId===record.id)===removing);
  if(!students.length||students.length!==selected.size){
    toast('学员名单已变更，请重新选择');
    return false;
  }
  const assignment=classAssignment(removing?null:record);
  const previous=students.map(s=>({...s}));
  for(const s of students)Object.assign(s,assignment);
  const undoInvites=removing?null:stageAutoInvites(students);
  if(!await persist()){
    undoInvites?.();
    students.forEach((s,i)=>{
      for(const key of Object.keys(assignment))if(!(key in previous[i]))delete s[key];
      Object.assign(s,previous[i]);
    });
    return false;
  }
  renderRail();
  if(chat)renderChat();
  return true;
}
async function changeClassGroup(c,patch,students){
  if(!c?.group||!state.chats.includes(c)||switchingEnterprise)return false;
  const old={...c};
  Object.assign(c,patch);
  const invites=students??(c.autoInviteStudents?missingClassStudents(c):[]);
  const rollback=invites.length?stageClassInvitation(c,invites):null;
  if(!await persist()){
    rollback?.();
    for(const key of Object.keys(patch)){
      if(key in old)c[key]=old[key];
      else delete c[key];
    }
    return false;
  }
  renderRail();
  if(chat===c)renderChat(!!invites.length);
  if(invites.length)toast('已邀请 '+invites.length+' 位学员进群');
  return true;
}
function bindGroupClass(c,key){
  if(key&&!classById(key))return false;
  if((c.classId||'')===key)return true;
  return changeClassGroup(c,{classId:key});
}
function setClassAutoInvite(c,on){
  return changeClassGroup(c,{autoInviteStudents:on});
}
function inviteClassStudents(c,students){
  const ids=new Set(students.map(s=>s.id));
  const missing=missingClassStudents(c).filter(s=>ids.has(s.id));
  if(!missing.length){toast('暂无可邀请的学员');return false}
  return changeClassGroup(c,{},missing);
}
