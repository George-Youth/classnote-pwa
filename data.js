'use strict';
const ME = 'me';
const id = () => Date.now().toString(36) + Math.random().toString(36).slice(2,10);
function person(name,avatar,note=''){return {id:id(),name,avatar,note}}
function message(from,text,t=Date.now(),type='text'){return {id:id(),from,text,t,type}}
function conversation(name, members, group=false) {
  return {id:id(),group,name,members,msgs:[],created:Date.now(),unread:0,pinned:false,muted:false,draft:''};
}
function newSpace(orgId,org){
  return {orgId,org,classes:[],students:[],contacts:[],chats:[],labels:[],studentSerial:0,
    tracksGroupRemarks:true,tracksIdentityRemarks:true};
}
function initSpace(space){
  const classesChanged=initClasses(space);
  const groupsChanged=initGroupRemarks(space);
  const identitiesChanged=initIdentityRemarks(space);
  return classesChanged||groupsChanged||identitiesChanged;
}
function initialData(){
  return {me:{id:ME,name:'林老师',avatar:0,note:''},otherOrgs:[],...newSpace(id(),'家校沟通')};
}

// Only v1.3 and earlier generated demo threads. Match the original texts and
// generation time so edits, later additions, files, drafts and favorites survive.
function migrateLegacy(data){
  const seedTexts=new Set([
    3049994416,381375108,3375777617,3529051388,2093835437,106424336,
    2599674408,1442100288,3842795306,1440589081,3878287992,1256660927,
    1869786923,3869798603,3089714905,1821400697,2387080103,3584681245,
    1448792432,3394955741,3397359265,1101136412,913465722,1583636139,
    3397484226,2694935064,3587081372
  ]);
  const created=key=>parseInt(key.slice(0,-8),36);
  function seeded(c,m){
    if(m.type!=='text'||m.star||m.translation||m.reaction||m.revoked||m.quote)return false;
    if(Math.abs(created(m.id)-created(c.id))>2000)return false;
    let hash=0;
    for(const ch of m.text)hash=Math.imul(31,hash)+ch.charCodeAt(0)|0;
    return seedTexts.has(hash>>>0);
  }
  data.orgId=id();
  data.org=data.org||'家校沟通';
  data.otherOrgs=[];
  data.students??=[];
  data.contacts=[];
  data.chats=data.chats.filter(c=>{
    if(!c.demo)return true;
    c.msgs=c.msgs.filter(m=>!seeded(c,m));
    if(!c.msgs.length&&!c.draft&&!c.studentId)return false;
    delete c.demo;
    if(!c.msgs.some(m=>m.id===c.pin))delete c.pin;
    c.unread=0;
    return true;
  });
  for(const c of data.chats){
    if(c.group)continue;
    const p=c.members[0];
    if(!c.studentId){
      // Never merge two legacy direct conversations by display name.
      c.contactId=id();
      data.contacts.push({id:c.contactId,name:p.name,note:p.note||'',avatar:p.avatar,created:c.created});
    }
    p.contactId=c.studentId||c.contactId;
  }
  const labels=data.labels||[];
  if(labels.map(l=>l.name).join(',')==='五D,日D,日A,六A,日C,六B'&&!data.chats.some(c=>c.labelIds?.length))data.labels=[];
}
let db, state;
const STORAGE='classnote-v1';
const objectURLs=new Map();
function requestResult(req) {
  return new Promise((resolve,reject)=>{
    req.onsuccess=()=>resolve(req.result);
    req.onerror=()=>reject(req.error);
  });
}
function commit(write) {
  return new Promise((resolve,reject)=>{
    const tx=db.transaction('store','readwrite');
    tx.oncomplete=resolve;
    tx.onabort=()=>reject(tx.error);
    try{write(tx.objectStore('store'))}
    catch(error){tx.abort();reject(error)}
  });
}
async function load() {
  try {
    const req=indexedDB.open(STORAGE,1);
    req.onupgradeneeded=()=>req.result.createObjectStore('store');
    db=await requestResult(req);
    state=await requestResult(db.transaction('store').objectStore('store').get('state'));
  } catch { db=null }
  try {
    if(!state) state=JSON.parse(localStorage.getItem(STORAGE));
  } catch {}
  if(!state){ state=initialData(); await persist() }
  else{
    // A null ID is intentional after the last enterprise is deleted. Only
    // single-space versions predating enterprise support omitted the field.
    const legacy=state.orgId===undefined;
    if(legacy)migrateLegacy(state);
    if(initSpace(state)||legacy)await persist();
  }
  if(db) await cleanMedia();
}
// Keep the active snapshot, displaced archive and retired attachments in a
// single transaction. Callers can stage a replacement without mutating state.
async function writeState(data,{archive,removeArchive,retiredMedia}={}) {
  if(!db){
    localStorage.setItem(STORAGE,JSON.stringify(data));
    return;
  }
  await commit(store=>{
    if(archive)store.put(archive,'space:'+archive.orgId);
    if(removeArchive)store.delete('space:'+removeArchive);
    store.put(data,'state');
    if(!retiredMedia?.size)return;
    const used=allMedia(data);
    for(const key of retiredMedia)if(key.startsWith('blob:')&&!used.has(key))store.delete(key);
  });
}
async function persist(retiredMedia) {
  try {
    await writeState(state,{retiredMedia});
    return true;
  } catch { toast('本次修改未保存，请检查设备可用空间'); return false }
}
async function addMedia(blob) {
  if(!db) throw Error('本机存储不可用，无法添加附件');
  const key='blob:'+id();
  try{
    await commit(store=>store.put(blob,key));
  }catch(error){
    // Some WebKit stores accept structured data but fail to stage Blob files.
    // Retry in a new transaction, keeping the size used by storage accounting.
    if(!window.classnotePWA||!['UnknownError','DataCloneError'].includes(error?.name))throw error;
    const copy={buffer:await blob.arrayBuffer(),type:blob.type,size:blob.size};
    await commit(store=>store.put(copy,key));
  }
  return key;
}
async function getMedia(key){
  const data=await requestResult(db.transaction('store').objectStore('store').get(key));
  return data?.buffer instanceof ArrayBuffer?new Blob([data.buffer],{type:data.type}):data;
}
function releasePreviews(keep=new Set()){
  for(const [key,url] of objectURLs){
    if(keep.has(key))continue;
    URL.revokeObjectURL(url);objectURLs.delete(key);
  }
}
function referencedMedia(data,keys=new Set()){
  for(const c of data.chats)for(const m of c.msgs)if(m.media)keys.add(m.media);
  return keys;
}
function allMedia(data,keys=new Set()){
  for(const org of data.otherOrgs||[])for(const key of org.media)keys.add(key);
  return referencedMedia(data,keys);
}
async function cleanMedia() {
  if(!db)return true;
  try{
    // Inspect the committed records and the live draft in the same transaction.
    // A failed message save must never cause an existing attachment to disappear.
    await commit(store=>{
      const saved=store.get('state');
      saved.onsuccess=()=>{
        if(!saved.result?.chats)return;
        const keys=store.getAllKeys();
        keys.onsuccess=()=>{
          const used=allMedia(state,allMedia(saved.result));
          for(const key of keys.result){
            if(typeof key==='string'&&key.startsWith('blob:')&&!used.has(key))store.delete(key);
          }
        };
      };
    });
    releasePreviews(referencedMedia(state));
    return true;
  }catch{return false}
}
async function fillMedia(root) {
  const items=root.querySelectorAll('[data-media]');
  if(root.matches('.history'))releasePreviews(new Set(Array.from(items,el=>el.dataset.media)));
  for(const el of items){
    if(!el.isConnected||root.closest('[inert]'))break;
    const key=el.dataset.media;
    const blob=objectURLs.has(key)?null:await getMedia(key);
    if(!el.isConnected||root.closest('[inert]'))break;
    if(blob&&!objectURLs.has(key))objectURLs.set(key,URL.createObjectURL(blob));
    if(el.isConnected && objectURLs.has(key))el.src=objectURLs.get(key);
  }
}
function asDataURL(blob) {
  return new Promise((resolve,reject)=>{
    const reader=new FileReader();
    reader.onload=()=>resolve(reader.result);
    reader.onerror=reject;
    reader.readAsDataURL(blob);
  });
}
async function avatarFile(file) {
  const img=new Image();
  const url=URL.createObjectURL(file);
  try {
    img.src=url;
    await img.decode();
    const canvas=document.createElement('canvas');
    const n=Math.min(img.naturalWidth,img.naturalHeight);
    canvas.width=canvas.height=Math.min(320,n);
    canvas.getContext('2d').drawImage(img,(img.naturalWidth-n)/2,(img.naturalHeight-n)/2,n,n,0,0,canvas.width,canvas.height);
    return canvas.toDataURL('image/jpeg',.87);
  } finally {URL.revokeObjectURL(url)}
}
