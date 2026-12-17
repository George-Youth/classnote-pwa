'use strict';

// Previews are paged, but the whole batch is materialized before saving.
// Allow ten replies each for a full 5,000-person import without limiting
// existing one-message cards, even when several large lists are selected.
const MAX_PARENT_MESSAGES=50000;
function parentMessageCounts(rows){
  let total=0;
  const counts=rows.map((row,index)=>{
    const count=row.random&&row.count!==undefined?row.count:1;
    if(!Number.isSafeInteger(count)||count<1)throw Error('消息 '+(index+1)+'，随机生成条数应为正整数');
    total+=row.ids.length*count;
    return count;
  });
  if(total>MAX_PARENT_MESSAGES&&counts.some(n=>n>1)){
    throw Error('多条随机生成时，每批最多 '+MAX_PARENT_MESSAGES+' 条消息，请减少人数或条数');
  }
  return counts;
}

// Shuffle just this card's suffix, keeping a message's sender, time and
// generated content together. A visible change is possible with two parents.
function shuffleParentCard(pending,size){
  if(size<2)return;
  const start=pending.length-size;
  const shuffled=pending.slice(start);
  for(let i=size-1;i>0;i--){
    const j=Math.floor(Math.random()*(i+1));
    [shuffled[i],shuffled[j]]=[shuffled[j],shuffled[i]];
  }
  if(shuffled.every((m,i)=>m.from===pending[start+i].from)){
    const other=shuffled.findIndex(m=>m.from!==shuffled[0].from);
    if(other>0)[shuffled[0],shuffled[other]]=[shuffled[other],shuffled[0]];
  }
  for(let i=0;i<size;i++)pending[start+i]=shuffled[i];
}

// Student IDs link the directory to its conversations. Sender IDs, names and
// photos can differ in each group, even for a parent who also has a private chat.
function parentDirectory(group){
  const direct=new Map(),active=new Map(),people=new Map();
  if(group){
    for(const p of group.members)if(!p.removed&&p.contactId)active.set(p.contactId,p);
  }else{
    for(const c of state.chats)if(!c.group&&c.studentId)direct.set(c.studentId,c);
  }
  for(const s of state.students){
    if(s.role==='学员'||(group&&!active.has(s.id)))continue;
    const thread=group||direct.get(s.id);
    const member=group?active.get(s.id):thread?.members[0]||studentMember(s);
    people.set(s.id,{s,thread,member});
  }
  return people;
}

// Insert after the last existing message at or before the chosen time.
// Never sort the original history: a manual "before/after" can override time.
function mergeParentMessages(thread,pending){
  const msgs=[],positions=[];
  const additions=pending.slice().sort((a,b)=>a.t-b.t);
  let j=additions.length;
  for(let i=thread.msgs.length-1;i>=0;i--){
    const previous=thread.msgs[i];
    // The picker has minute precision. A reply at 18:30 belongs after
    // a message already sent at 18:30:42, not before it.
    const minute=Math.floor(previous.t/60000)*60000;
    while(j&&additions[j-1].t>=minute){
      const m=additions[--j];
      m.t=Math.max(m.t,previous.t);
      msgs.push(m);
    }
    msgs.push(previous);
  }
  while(j)msgs.push(additions[--j]);
  msgs.reverse();
  for(let i=0,k=0;i<msgs.length&&k<additions.length;i++){
    if(msgs[i]===additions[k]){positions.push(i);k++}
  }
  const next={...thread,msgs,hidden:false,unread:(thread.unread||0)+pending.length};
  return {next,positions};
}

// Build a detached snapshot. Regeneration and backing out of previews must
// never create a contact, write an empty conversation or change unread badges.
function planParentMessages(group,rows){
  if(pendingUploads)throw Error('附件正在保存，请稍后再预览');
  const counts=parentMessageCounts(rows);
  const people=parentDirectory(group),byThread=new Map(),senders=new Map();
  const created=new Set();
  for(const [index,row] of rows.entries()){
    const count=counts[index];
    for(const key of row.ids){
      const entry=people.get(key);
      if(!entry)throw Error('家长名单有变化，请重新选择');
      if(!entry.thread){
        entry.thread=newDirectConversation(entry.s,true);
        entry.member=entry.thread.members[0];
        created.add(entry.thread);
      }
      const {thread,member}=entry;
      if(!byThread.has(thread))byThread.set(thread,[]);
      const pending=byThread.get(thread);
      for(let i=0;i<count;i++){
        const m=message(member.id,'',row.t,row.type);
        if(row.type==='voice')m.seconds=row.random?randomVoiceSeconds():row.seconds;
        else{
          m.text=row.random?randomParentPhrase():row.text;
          if(!m.text)throw Error('常用语为空，请在右上角「管理」中添加常用语');
        }
        pending.push(m);
      }
      senders.set(key,member);
    }
    if(group&&row.shuffle)shuffleParentCard(byThread.get(group),row.ids.length*count);
  }
  const threads=Array.from(byThread,([source,pending])=>({source,...mergeParentMessages(source,pending)}));
  const count=threads.reduce((n,thread)=>n+thread.positions.length,0);
  return {space:state,group,threads,senders,count,created};
}

async function saveParentMessages(plan){
  const {space,group,threads,senders,created}=plan;
  if(space!==state||!state.orgId||!threads.length||pendingUploads)return false;
  const available=parentDirectory(group);
  const existing=new Set(state.chats);
  for(const [key,member] of senders){
    const current=available.get(key);
    if(!current||current.thread&&member!==current.member)return false;
  }
  for(const {source,next,positions} of threads){
    if(!existing.has(source)&&!created.has(source))return false;
    if(source.msgs.length+positions.length!==next.msgs.length)return false;
  }
  const replacements=new Map(threads.map(({source,next})=>[source,next]));
  // One transaction, even when some private conversations are new.
  const chats=[...created,...state.chats].map(c=>replacements.get(c)||c);
  await writeState({...state,chats});
  state.chats=chats;
  return true;
}
