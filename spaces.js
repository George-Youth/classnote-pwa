'use strict';

// Display preferences and the local user's profile are shared. Conversation data
// is written only for the active enterprise, even when typing a long draft.
let switchingEnterprise=false;
let pendingUploads=0;

function enterpriseList(){
  const list=state.otherOrgs.map(({id,name})=>({id,name}));
  if(state.orgId)list.unshift({id:state.orgId,name:state.org});
  return list;
}
function validEnterpriseName(name){
  if(!name||!name.trim()||name.length>40){toast('请填写企业名称');return false}
  if(enterpriseList().some(org=>org.name.normalize('NFKC').toLowerCase()===name.normalize('NFKC').toLowerCase())){
    toast('企业名称已存在，请换个名称');
    return false;
  }
  return true;
}
async function renameEnterprise(name){
  if(switchingEnterprise||!state.orgId||!validEnterpriseName(name))return false;
  const old=state.org;
  state.org=name;
  if(!await persist()){state.org=old;return false}
  renderRail();
  return true;
}

// Activating an archived enterprise moves its snapshot into 'state'. Keep
// the former active space only on a switch, never after deletion or from empty.
async function replaceCurrentSpace(target,fresh,discard=false){
  const {me,themeMode,dark,fontSize,chatBackground,receipts,landscape,inviteHistory,otherOrgs,...current}=state;
  let space=fresh;
  if(target){
    // Embedded archives are part of live localStorage state. Migrate a copy
    // so a failed write leaves the original untouched.
    space=target.data?JSON.parse(JSON.stringify(target.data)):
      await requestResult(db.transaction('store').objectStore('store').get('space:'+target.id));
    if(space?.orgId!==target.id)throw Error('无法读取企业数据');
    initSpace(space);
  }
  const others=otherOrgs.filter(org=>org!==target);
  const archive=!discard&&current.orgId?current:null;
  if(archive){
    const previous={id:current.orgId,name:current.org,media:[...referencedMedia(current)],size:bytesOf(current)};
    if(!db)previous.data=current;
    others.unshift(previous);
  }
  const next={...space,me,themeMode,dark,fontSize,chatBackground,receipts,landscape,inviteHistory,otherOrgs:others};
  await writeState(next,{archive,removeArchive:target?.id,retiredMedia:discard?referencedMedia(current):null});
  return next;
}

async function deleteEnterprise(key){
  if(!key||switchingEnterprise||pendingUploads)return false;
  const active=state.orgId===key;
  const archived=state.otherOrgs.find(org=>org.id===key);
  if(!active&&!archived)return false;
  switchingEnterprise=true;
  try{
    if(active){
      state=await replaceCurrentSpace(state.otherOrgs[0],newSpace(null,''),true);
    }else{
      // The archive index already lists its media. No need to load its history.
      const next={...state,otherOrgs:state.otherOrgs.filter(org=>org!==archived)};
      await writeState(next,{removeArchive:key,retiredMedia:new Set(archived.media)});
      state=next;
    }
  }catch{
    return false;
  }finally{switchingEnterprise=false}
  releasePreviews(referencedMedia(state));
  return true;
}

async function activateEnterprise({id:key,name}){
  if(switchingEnterprise||!key||key===state.orgId)return false;
  if(pendingUploads){toast('附件正在保存，请稍后切换');return false}
  const target=state.otherOrgs.find(item=>item.id===key);
  if(!target&&!validEnterpriseName(name))return false;
  switchingEnterprise=true;
  let next;
  try{
    next=await replaceCurrentSpace(target,newSpace(key,name));
  }catch{
    toast('切换失败，当前企业未变更，请检查本机存储');
    return false;
  }finally{switchingEnterprise=false}
  popAll();
  state=next;
  activeFilter='all';
  tab=0;
  exitChat();
  $('.chats',rail).scrollTop=0;
  toast('已切换至「'+state.org+'」');
  return true;
}
