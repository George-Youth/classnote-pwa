'use strict';

// All three home entry points share the same query and category view.
// A new search reads only the currently active enterprise.
const searchCategories=[
  ['all','全部'],['people','联系人'],['groups','群聊'],['face','面聊'],['history','聊天记录'],
  ['mail','邮件'],['docs','文档'],['calendar','日程'],['drive','微盘'],['apps','应用与功能'],
  ['alerts','应用提醒'],['approvals','审批']
];

function searchTerms(query){
  const normalize=text=>String(text??'').normalize('NFKC').toLowerCase();
  const words=normalize(query).trim().split(/\s+/).filter(Boolean);
  const matches=value=>{
    const text=normalize(value);
    return words.every(word=>text.includes(word));
  };
  // Highlight literal matches before escaping each fragment. Keep long message
  // previews near the first hit instead of truncating the keyword offscreen.
  function highlight(value,preview=false){
    const raw=String(value??'');
    const normalized=normalize(raw);
    const text=raw.length===normalized.length?raw:raw.normalize('NFKC');
    let start=0,end=text.length,html='',cursor=0;
    if(preview&&text.length>20){
      const at=words.map(w=>normalized.indexOf(w)).filter(i=>i>=0);
      start=at.length?Math.max(0,Math.min(...at)-8):0;
      end=Math.min(start+100,text.length);
      if(start)html='…';
    }
    cursor=start;
    while(cursor<end){
      let first=end,size=0;
      for(const word of words){
        const pos=normalized.indexOf(word,cursor);
        if(pos<0||pos>=end)continue;
        if(pos<first||pos===first&&word.length>size){first=pos;size=word.length}
      }
      html+=esc(text.slice(cursor,first));
      if(size)html+='<mark>'+esc(text.slice(first,first+size))+'</mark>';
      cursor=first+size;
    }
    return html;
  }
  return {matches,highlight};
}

function searchDirectory(matches){
  const classes=new Map(state.classes.map(c=>[c.id,classLabel(c)]));
  const records=[];
  function add(person,student,fields){
    if(!matches(fields.join(' ')))return;
    const name=student?studentDisplay(person):nameOf(person);
    const nickname=student?studentNickname(person):person.name;
    const alternate=fields.find(v=>v&&matches(v)&&v!==name&&v!==nickname);
    const subtitle=alternate&&!matches(name)&&!matches(nickname)?alternate:
      student?'微信昵称：'+nickname:person.note?nickname:person.department;
    records.push({person,student,name,subtitle,byName:matches(name)});
  }
  for(const p of enterprisePeople()){
    const fields=[p.name,p.note,p.email,p.department,p.parentDept,p.description];
    if(p.id===ME)fields.push('我','自己');
    add(p,false,fields);
  }
  for(const s of state.students)add(s,true,studentSearchFields(s,classes));
  return records.sort((a,b)=>Number(b.byName)-Number(a.byName)||
    (b.person.created||0)-(a.person.created||0));
}

// Bound initial DOM work when a search matches an entire roster or history.
function renderSearchRows(body,root,items,render,scroll=0){
  let offset=0;
  const more=()=>{
    const end=Math.min(items.length,Math.max(offset+48,Math.ceil((scroll+body.clientHeight)/62)+8));
    let html='';
    for(;offset<end;offset++)html+=render(items[offset],offset);
    root.insertAdjacentHTML('beforeend',html);
    if(offset===items.length)body.onscroll=null;
  };
  body.onscroll=()=>{if(body.scrollHeight-body.scrollTop-body.clientHeight<450)more()};
  more();
  body.scrollTop=scroll;
}

function globalSearch(initial){
  const el=searchView('搜索','搜索联系人、群聊、聊天记录、文档、应用与功能',
    '<div id="results"></div>','global-search student-search-page');
  const input=$('input',el),header=$('header',el),body=$('.page-body',el),results=$('#results',body);
  header.insertAdjacentHTML('beforeend',btn('clearQuery',icon('close',13),'find-clear','清空搜索'));
  header.insertAdjacentHTML('afterend',`<div class="find-tabs" role="tablist" aria-label="搜索分类">
    ${searchCategories.map(([key,label])=>`<button type="button" data-key="${key}" role="tab">${label}</button>`).join('')}
    <i aria-hidden="true"></i></div><div class="find-filters" hidden></div>`);
  const bar=$('.find-tabs',el),line=$('i',bar),tabs=all('[role=tab]',bar),clear=$('.find-clear',el);
  const filters=$('.find-filters',el);
  const history=createHistorySearch(()=>draw(true));
  let category=initial;

  function indicate(first=false){
    bar.classList.toggle('changed',!first);
    const selected=tabs.find(t=>t.dataset.key===category);
    for(const item of tabs){
      item.setAttribute('aria-selected',String(item===selected));
      item.tabIndex=item===selected?0:-1;
    }
    const {offsetLeft:left,offsetWidth:width}=selected;
    line.style.width=width+'px';
    line.style.transform='translateX('+left+'px)';
    const center=first&&category==='apps'?left+width+14-bar.clientWidth:left+(width-bar.clientWidth)/2;
    bar.scrollTo({left:Math.max(0,center),behavior:!first&&navMotion.enabled()?'smooth':'auto'});
  }
  function select(key){
    if(category===key)return;
    const index=k=>tabs.findIndex(t=>t.dataset.key===k);
    const direction=Math.sign(index(key)-index(category));
    category=key;
    indicate();
    draw(true);
    if(navMotion.enabled()){
      results.getAnimations().forEach(a=>a.cancel());
      results.animate([{transform:'translate3d('+direction*100+'%,0,0)'},{transform:'translate3d(0,0,0)'}],
        {duration:260,easing:'cubic-bezier(.25,.46,.64,1)'});
    }
  }
  bar.onclick=e=>{const tab=e.target.closest('[role=tab]');if(tab)select(tab.dataset.key)};
  bar.onkeydown=e=>{
    if(!['ArrowLeft','ArrowRight'].includes(e.key))return;
    e.preventDefault();
    const next=tabs[tabs.indexOf(e.target)+(e.key==='ArrowLeft'?-1:1)];
    if(next){select(next.dataset.key);next.focus({preventScroll:true})}
  };
  let swipe;
  body.onpointerdown=e=>{if(e.isPrimary&&e.button===0)swipe={x:e.clientX,y:e.clientY}};
  body.onpointercancel=()=>{swipe=null};
  body.onpointerup=e=>{
    if(!swipe||!e.isPrimary)return;
    const x=swipe.x-e.clientX,y=swipe.y-e.clientY;
    swipe=null;
    if(Math.abs(x)<52||Math.abs(x)<Math.abs(y)*1.5||topLayer()!==el)return;
    heldUntil=Date.now()+350;
    const next=tabs[tabs.findIndex(t=>t.dataset.key===category)+Math.sign(x)];
    if(next)select(next.dataset.key);
  };
  // Dismiss the IME while browsing matches without changing the query.
  body.addEventListener('touchmove',()=>input.blur(),{passive:true});
  input.onkeydown=e=>{if(e.key==='Enter'&&!e.isComposing)input.blur()};
  input.oninput=()=>draw(true);
  el.clearQuery=()=>{input.value='';input.focus({preventScroll:true});draw(true)};
  el.searchMore=select;
  el.smartSearch=()=>menu([
    ['person','我发送的消息','mine'],['folder','文件','files'],['photo','图片和视频','photos'],['audio','语音','voices']
  ].map(([glyph,title,kind])=>[glyph,title,()=>{select('history');history.preset(kind)}]),'智能搜索');
  filters.onclick=e=>{
    const target=e.target.closest('button');
    if(!target)return;
    if(target.dataset.id==='reset')history.reset();
    else history.choose(target.dataset.id);
  };
  function filterBar(){
    filters.hidden=category!=='history';
    if(filters.hidden)return;
    filters.innerHTML=history.filters().map(({id,label,selected})=>
      `<button type="button" data-id="${id}" aria-label="${esc(label)}" class="${selected?'chosen':''}">
        <span class="cut">${esc(selected||label)}</span>${icon('down',14)}</button>`).join('')+
      (history.active()?'<button type="button" data-id="reset" class="blue">重置</button>':'');
  }

  function draw(reset=false){
    const q=input.value.trim();
    const {matches,highlight}=searchTerms(q);
    const scroll=reset?0:body.scrollTop;
    const allTabs=category==='all',wants=key=>allTabs||category===key;
    clear.hidden=!input.value;
    filterBar();
    body.onscroll=null;
    body.scrollTop=0;
    results.innerHTML='';
    results.classList.toggle('find-start',allTabs&&!q);
    results.classList.toggle('find-history-only',category==='history');
    results.classList.toggle('sb-results',category==='people');
    el.hits=[];
    el.threads=[];
    el.searchThread=index=>{
      const {chat:c,messages}=el.threads[index];
      const pageEl=page(titleOf(c),'<div class="find-thread"></div>',null,'','find-messages');
      pageEl.hits=[];
      renderSearchRows($('.page-body',pageEl),$('.find-thread',pageEl),messages,m=>{
        const sender=who(c,m.from);
        const row=avatar(sender)+rowText(esc(nameOf(sender)),highlight(history.content(m),true),'',dateLabel(m.t));
        return btn('jump',row,'find-row','',pageEl.hits.push([c,m])-1);
      });
    };
    if(!q&&!(category==='history'&&history.active())){
      if(allTabs)results.innerHTML=btn('smartSearch',icon('smart',18)+'智能搜索'+icon('next',15),'find-smart');
      return;
    }

    function rowText(title,sub,badge='',time=''){
      return `<span class="find-info"><span class="find-line"><span class="cut">${title}</span>${badge}
        ${time?`<time>${time}</time>`:''}</span>${sub?`<small class="cut">${sub}</small>`:''}</span>`;
    }
    const face=c=>'<span class="face">'+chatAvatar(c)+'</span>';
    const badge=c=>isInternalChat(c)?'':c.group?'<span class="tag">外部</span>':'<span class="wx">@微信</span>';
    const chatTitle=c=>highlight(titleOf(c))+(c.group?`<span class="find-count"> (${members(c).length})</span>`:'');

    // A short preview in 全部 links to the full, incrementally rendered category.
    function section(key,title,items,render,limit=3){
      if(!items.length)return;
      const root=document.createElement('section');
      root.className='find-section find-'+key;
      results.append(root);
      if(allTabs){
        root.innerHTML=`<h4>${title}</h4>`+items.slice(0,limit).map(render).join('')+
          (items.length>limit?btn('searchMore','查看全部'+icon('next',16),'find-more','',key):'');
      }else renderSearchRows(body,root,items,render,scroll);
    }

    const chats=wants('groups')?sorted():[];
    const people=wants('groups')?searchDirectory(matches):null;
    if(wants('people')){
      const records=people||searchDirectory(matches);
      const direct=new Map(chats.filter(c=>!c.group).map(c=>[c.studentId||c.contactId,c]));
      if(!allTabs)records.sort((a,b)=>Number(a.student)-Number(b.student));
      section('people','联系人',records,({person:p,student,name,subtitle},i)=>{
        const kind=student?'studentDetail':'contactDetail',c=direct.get(p.id);
        const title=highlight(name),sub=subtitle?highlight(subtitle,true):'';
        const row=avatar(p)+rowText(title,sub,student?'<span class="wx">@微信</span>':'');
        const label=!allTabs&&(!i||student!==records[i-1].student)?
          `<div class="sb-caption">${student?'我的学员':'企业通讯录'}</div>`:'';
        // In 全部, an existing conversation can be resumed directly. Its
        // adjacent ID card always opens the contact, without creating a chat.
        if(c)return `<div class="find-contact">${btn('open',row,'find-row','',c.id)}
          ${btn(kind,icon('identity',18),'find-card','查看'+name+'的资料',p.id)}</div>`;
        return label+btn(kind,row+(allTabs?icon('identity',18):''),'find-row','',p.id);
      });
    }
    if(wants('groups')){
      const matched=new Set(people.map(r=>r.person.id));
      const groups=[];
      for(const c of chats){
        if(!c.group)continue;
        const byName=matches([c.note,c.name].join(' '));
        const names=c.members.filter(p=>!p.removed&&
          (matched.has(p.contactId)||matches([p.name,p.note].join(' ')))).map(p=>matches(p.name)?p.name:nameOf(p));
        if(byName||names.length)groups.push({c,names});
      }
      section('groups','群聊',groups,({c,names})=>{
        const text=names.length?'包含成员：'+highlight(names.slice(0,6).join('、'),true):
          c.note&&matches(c.name)?'群名：'+highlight(c.name):'';
        return btn('open',face(c)+rowText(chatTitle(c),text,badge(c),dateLabel(recent(c))),
          'find-row chat-row','',c.id);
      },5);
    }
    const conversations=wants('history')||wants('docs')?history.find(matches,category):[];
    if(wants('history')){
      section('history','聊天记录',conversations,thread=>{
        const {chat:c,messages}=thread,m=messages[0],multiple=messages.length>1;
        const sub=multiple?messages.length+'条相关聊天记录':highlight(history.content(m),true);
        const idx=multiple?el.threads.push(thread)-1:el.hits.push([c,m])-1;
        return btn(multiple?'searchThread':'jump',face(c)+rowText(chatTitle(c),sub,badge(c)),'find-row','',idx);
      });
    }
    if(wants('docs')){
      const docs=[];
      for(const {chat:c,messages} of conversations){
        for(const m of messages)if(m.type==='file')docs.push([c,m]);
      }
      docs.sort((a,b)=>b[1].t-a[1].t);
      section('docs','文档',docs,([c,m])=>{
        const row='<i class="find-glyph">'+icon('doc',26)+'</i>'+rowText(highlight(m.text),esc(titleOf(c)),'',dateLabel(m.t));
        return btn('jump',row,'find-row','',el.hits.push([c,m])-1);
      });
    }
    if(wants('apps')){
      const apps=workbenchApps().filter(([,title,,text])=>matches(title+' '+text));
      section('apps','应用与功能',apps,([key,title,glyph,description],i)=>{
        const heading=!allTabs&&!i?'<h4>工作台应用</h4>':'';
        const row=`<i class="find-glyph">${glyph}</i>`+rowText(highlight(title),highlight(description));
        return heading+btn(key,row,'find-row','');
      });
    }
    if(!results.children.length){
      const label=searchCategories.find(([key])=>key===category)[1];
      const offline=!['all','people','groups','history','docs','apps'].includes(category);
      results.innerHTML=empty(offline?'暂无相关'+label:'没有找到相关内容','search');
    }
    body.scrollTop=scroll;
  }
  el.draw=el.updateResults=draw;
  indicate(true);
  draw(true);
}

for(const key of ['clearQuery','searchMore','smartSearch','searchThread']){
  actions[key]=value=>topLayer()[key](value);
}
