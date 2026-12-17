'use strict';

function createHistorySearch(onChange){
  const labels={sender:'发送人',member:'包含成员',chat:'聊天类型',type:'消息类型'};
  const options={
    chat:{direct:'单聊',group:'群聊',internal:'企业内部',external:'外部'},
    type:{text:'文字',photos:'图片和视频',file:'文件',voice:'语音',bundle:'聊天记录',system:'系统提示'}
  };
  let selected={};
  const active=()=>Object.keys(selected).length>0;
  const filters=()=>Object.entries(labels).map(([id,label])=>({id,label,selected:selected[id]?.label||''}));
  function select(id,key,label){
    if(key)selected[id]={key,label};
    else delete selected[id];
    onChange();
  }
  function reset(){
    selected={};
    onChange();
  }
  function preset(kind){
    const type={files:'file',photos:'photos',voices:'voice'}[kind];
    if(!type&&kind!=='mine')return;
    selected={};
    if(kind==='mine')select('sender',ME,'我');
    else select('type',type,options.type[type]);
  }

  // Message senders are local to one chat. Only a directory ID can link
  // two people across chats, including members with a custom group nickname.
  function contactId(c,p){
    return p.contactId||(!c.group&&(c.studentId||c.contactId));
  }
  function personKey(c,p){
    const key=contactId(c,p);
    return key?'contact:'+key:'local:'+c.id+':'+p.id;
  }
  function choosePerson(id){
    const directory=new Map(directoryContacts().map(p=>[p.contactId,p]));
    const people=new Map([[ME,{...state.me,key:ME,keyword:'我'}]]);
    for(const c of state.chats){
      if(!c.msgs.length)continue;
      const senders=id==='sender'?new Set():null;
      if(senders){
        for(const m of c.msgs)if(!m.revoked&&m.type!=='system')senders.add(m.from);
      }
      for(const p of c.members){
        if(senders?!senders.has(p.id):p.removed)continue;
        const key=personKey(c,p);
        let person=people.get(key);
        if(!person){
          person={...(directory.get(contactId(c,p))||p),key,aliases:new Set()};
          people.set(key,person);
        }
        for(const alias of [p.name,p.note]){
          if(alias&&alias!==person.name&&alias!==person.note)person.aliases.add(alias);
        }
      }
    }
    const entries=groupEntries([...people.values()]);
    for(const entry of entries){
      const aliases=entry.p.aliases;
      if(!aliases?.size)continue;
      const names=[...aliases].join('、');
      entry.hint=[entry.hint,names].filter(Boolean).join(' · ');
      entry.search+=' '+names.normalize('NFKC').toLowerCase();
    }
    const el=page(labels[id],'',()=>{pop();select(id,'')},'不限','group-browser');
    el.choose=key=>select(id,key,key===ME?'我':nameOf(people.get(key)));
    groupBrowser(el,entries,entry=>{
      const checked=entry.p.key===selected[id]?.key;
      return btn('choosePerson',groupIdentity(entry)+(checked?icon('check'):''),
        'person-row'+(checked?' blue':''),'',entry.p.key);
    },null,{search:'搜索'+labels[id]});
  }
  function choose(id){
    if(id==='sender'||id==='member')return choosePerson(id);
    if(id!=='chat'&&id!=='type')return;
    const current=selected[id]?.key||'';
    menu([['','不限'],...Object.entries(options[id])].map(([key,label])=>[
      key===current?'check':'',label,()=>select(id,key,label),key===current?'blue':''
    ]),labels[id]);
  }

  function matchesChat(c,kind){
    if(kind==='direct')return !c.group;
    if(kind==='group')return c.group;
    if(kind==='internal')return isInternalChat(c);
    if(kind==='external')return !isInternalChat(c);
    return true;
  }
  function content(m){
    if(m.type==='text')return m.translation&&!m.hidden?m.text+' '+m.translation:m.text;
    if(m.type==='voice'&&m.voiceText)return summary(m)+' '+m.voiceText;
    if(m.type==='bundle')return summary(m)+' '+m.text;
    return summary(m);
  }
  function find(matches,category){
    const {sender,member,chat,type}=category==='docs'?{type:{key:'file'}}:category==='all'?{}:selected;
    const hits=[];
    for(const c of state.chats){
      if(!c.msgs.length||!matchesChat(c,chat?.key))continue;
      if(member&&member.key!==ME&&!c.members.some(p=>!p.removed&&personKey(c,p)===member.key))continue;
      // Build a sender lookup once per chat, never per message. A removed
      // member's old messages can still be found by sender.
      let from;
      if(sender){
        from=new Set();
        if(sender.key===ME)from.add(ME);
        else for(const p of c.members)if(personKey(c,p)===sender.key)from.add(p.id);
        if(!from.size)continue;
      }
      const messages=[];
      for(let i=c.msgs.length-1;i>=0;i--){
        const m=c.msgs[i];
        if(m.revoked||(from&&(m.type==='system'||!from.has(m.from))))continue;
        if(type&&(type.key==='photos'?m.type!=='image'&&m.type!=='video':m.type!==type.key))continue;
        if(matches(content(m)))messages.push(m);
      }
      if(messages.length){
        messages.sort((a,b)=>b.t-a.t);
        hits.push({chat:c,messages});
      }
    }
    return hits.sort((a,b)=>b.messages[0].t-a.messages[0].t);
  }
  return {find,filters,choose,reset,active,preset,content};
}
