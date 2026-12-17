'use strict';

const profileBust='M1 21c0-2 1.6-2.4 4.5-4C10 15 10 15.4 10 13c0-1.3-2.7-2.7-2.7-7A4.7 4.7 0 0 1 12 1a4.7 4.7 0 0 1 4.7 5c0 4.3-2.7 5.7-2.7 7 0 2.4 0 2 4.5 4 2.9 1.6 4.5 2 4.5 4Z';
function genderIcon(person){
  const gender=personGender(person);
  if(!gender)return '';
  return `<svg class="gender-icon" role="img" aria-label="${gender}" width="16" height="16" viewBox="0 0 24 24">
    <path fill="${gender==='男'?'#71b3ff':'#e47777'}" d="${profileBust}"/></svg>`;
}

(() => {
  const wx='<path fill="currentColor" d="M14.3 12a6.5 6.5 0 0 1 4.4-5.9C17 2.5 13.8 1 10.7 1 5.7 1 2 4.2 2 8.6c0 2.2 1.3 4.2 3.4 5.6L5 17l3.2-1.4c1.9.5 4.6.5 6.8-.3a6 6 0 0 1-.7-3.3Z" transform="translate(-1 2) scale(.94)"/><path fill="currentColor" stroke="var(--sb-hole)" stroke-width=".8" d="M23.5 15.5c0-3.6-3.1-6.2-7.1-6.2s-7.2 2.7-7.2 6.2c0 3.3 3.2 6 7.2 6 .9 0 1.6-.1 2.4-.3l2.9 1.2-.5-2.4c1.5-1.1 2.3-2.8 2.3-4.5Z"/><g fill="var(--sb-hole)"><circle cx="6.1" cy="7.7" r="1.1"/><circle cx="11.6" cy="7.7" r="1.1"/><circle cx="14.2" cy="13.9" r=".9"/><circle cx="19.1" cy="13.9" r=".9"/></g>';
  const symbols={
    wx,
    add:`<path fill="currentColor" transform="translate(0 1) scale(.83 1)" d="${profileBust}"/><path d="M19.5 7v6m-3-3h6" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/>`,
    tag:'<path fill="currentColor" fill-rule="evenodd" d="M2.7 16.2 9 5q.3-.5.9-.6l5.6-1q.8-.1 1.1.6l2.2 5.5q.2.5-.1 1L12.4 22q-.4.7-1.1.3l-8.4-4.9q-.7-.4-.2-1.2M14 8a1 1 0 1 0 0 2 1 1 0 0 0 0-2"/>',
    menu:'<path stroke="currentColor" stroke-width="1.5" stroke-linecap="round" d="M4 5h16M4 12h16M4 19h16"/>'
  };
  const glyph=(key,size)=>`<svg aria-hidden="true" width="${size}" height="${size}" viewBox="0 0 24 24">${symbols[key]}</svg>`;
  const bookButton=(action,text,key)=>btn(action,`<i>${glyph(key,26)}</i>${text}`,'sb-entry');
  window.studentBookHTML=()=>`<section class="sb-home">
    <div class="sb-caption">我的学员</div>
    ${bookButton('myStudents','我的学员','wx')}${bookButton('studentImport','添加学员','add')}
    <div class="sb-caption">企业通讯录</div>
    ${bookButton('addContact','添加联系人','add')}
    ${contactRows(enterprisePeople())}
  </section>`;

  const tagList=()=>[...new Set(state.students.flatMap(s=>s.tags||[]))];
  function studentRow(s,action){
    return btn(action,avatar(s)+`<span class="grow">
      <span class="sb-line"><span class="cut">${esc(studentDisplay(s))}</span><small>@微信</small>
        ${s.starred?filterIcon('star',14):''}</span>
      <span class="sb-code cut">[${esc(s.code)}]</span>
    </span>`,'sb-member','',s.id);
  }
  // Keep imported workbooks responsive by creating avatar rows in batches.
  window.studentResults=function(el,items,sort,scroll,action='studentDetail'){
    const body=$('.page-body',el),root=$('.sb-results',el);
    body.onscroll=null;
    el.more=null;
    if(!items.length){
      root.innerHTML=empty(state.students.length?'没有找到学员':'暂无学员','person')+
        (state.students.length?'':`<div class="empty-ops">${btn('studentImport','添加学员','primary')}</div>`);
      return;
    }
    if(sort==='name')items.sort((a,b)=>studentDisplay(a).localeCompare(studentDisplay(b),'zh-CN'));
    else items.sort((a,b)=>sort==='new'?b.created-a.created:a.created-b.created);
    root.innerHTML='';
    const today=localTime(Date.now()).slice(0,10);
    let prevDate='',offset=0;
    el.more=(count=60)=>{
      const end=Math.min(items.length,offset+count);
      let html='';
      for(;offset<end;offset++){
        const item=items[offset];
        if(sort!=='name'){
          const date=localTime(item.created).slice(0,10);
          if(date!==prevDate){
            const label=date===today?'今天':date.startsWith(today.slice(0,5))?date.slice(5):date;
            html+=`<div class="sb-caption">${label}</div>`;
            prevDate=date;
          }
        }
        html+=studentRow(item,action);
      }
      $('.sb-more',root)?.remove();
      if(end<items.length)html+=btn('studentMore',`继续加载（${end}/${items.length}）`,'sb-more');
      else body.onscroll=null;
      root.insertAdjacentHTML('beforeend',html);
    };
    body.onscroll=()=>{if(body.scrollHeight-body.scrollTop-body.clientHeight<360)el.more()};
    el.more(Math.max(60,Math.ceil((scroll+body.clientHeight)/60)+8));
    body.scrollTop=scroll;
  };
  function searchStudents(mode){
    if(mode)return globalSearch(mode);
    const parent=topLayer();
    const el=searchView('搜索学员','搜索姓名、学号、备注或所在班级',
      '<div class="sb-results"></div>','prefs-page student-search-page');
    if(parent?.matches('.student-list-page'))el.closed=()=>parent.draw();
    const input=$('input',el);
    const normalize=text=>text.normalize('NFKC').toLowerCase();
    el.draw=(reset=false)=>{
      const terms=normalize(input.value).trim().split(/\s+/);
      const matches=values=>{
        const text=normalize(values.join(' '));
        return terms.every(term=>text.includes(term));
      };
      const classes=new Map(state.classes.map(c=>[c.id,classLabel(c)]));
      const results=state.students.filter(s=>matches(studentSearchFields(s,classes)));
      studentResults(el,results,'new',reset?0:$('.page-body',el).scrollTop);
    };
    input.oninput=()=>el.draw(true);
    el.draw();
  }
  function myStudents(){
    const el=prefsPage('我的学员','','student-list-page');
    const header=$('header',el),body=$('.page-body',el);
    $('i.ib',header).outerHTML=btn('searchStudents',homeIcon('search'),'ib','搜索学员')+
      btn('studentSort',glyph('menu',24),'ib','排序')+btn('studentImport','添加','sb-add','添加学员');
    header.insertAdjacentHTML('afterend',`<div class="sb-tabs">
      ${btn('studentReset','微信学员')}${btn('shortcut','商务伙伴','','','商务伙伴')}</div>`);
    let sort='new',role='',tag='',starred=false;
    el.draw=(reset=false)=>{
      const scroll=reset?0:body.scrollTop;
      $('strong',header).innerHTML=`我的学员<small>${glyph('wx',11)}本地 ${state.students.length} 人</small>`;
      if(tag&&!tagList().includes(tag))tag='';
      const results=state.students.filter(s=>(!role||s.role===role)&&(!tag||s.tags?.includes(tag))&&(!starred||s.starred));
      const filter=role||(starred?'星标联系人':'全部微信学员');
      body.innerHTML=btn('studentFilter',filter+icon('down',14),'sb-filter')+
        bookButton('studentTagFilter',tag?'标签 · '+esc(tag):'标签','tag')+'<div class="sb-results"></div>';
      studentResults(el,results,sort,scroll);
    };
    function redraw(){el.draw(true)}
    el.reset=()=>{role='';starred=false;tag='';redraw()};
    el.sortMenu=()=>menu([['new','最新添加在前'],['old','最早添加在前'],['name','按姓名排序']].map(
      ([key,text])=>[key===sort?'check':null,text,()=>{sort=key;redraw()}]),'排序');
    el.filterMenu=()=>menu([
      [!role&&!starred?'check':null,'全部微信学员',el.reset],
      [starred?'check':null,'星标联系人',()=>{role='';starred=true;redraw()}],
      ...STUDENT_ROLES.map(value=>[role===value?'check':null,esc(value),()=>{role=value;starred=false;redraw()}])
    ],'筛选学员');
    el.tagMenu=()=>{
      const tags=tagList();
      if(!tags.length)return toast('可在学员详情中设置标签');
      menu([['','全部标签'],...tags.map(t=>[t,esc(t)])].map(
        ([key,text])=>[key===tag?'check':null,text,()=>{tag=key;redraw()}]),'按标签筛选');
    };
    el.draw();
  }

  function studentPage(id,title,cls,render){
    if(!studentById(id))return toast('学员已删除');
    const parent=topLayer();
    const el=prefsPage(title,'',cls);
    el.studentId=id;
    el.closed=()=>parent?.draw?.();
    el.draw=()=>{
      const s=studentById(id);
      if(!s)return;
      const body=$('.page-body',el),scroll=body.scrollTop;
      body.innerHTML=render(s);
      body.scrollTop=scroll;
    };
    el.draw();
    return el;
  }
  function studentDetail(id){
    const previous=topLayer()?.previousElementSibling;
    if(previous?.matches('.student-detail-page')&&previous.studentId===id)return pop();
    const card=s=>{
      const nickname=studentNickname(s);
      const label=s.note?`${s.note}，微信昵称：${nickname}`:nickname;
      return btn('studentInfo',`<span class="sb-brand">${glyph('wx',17)}微信</span>${avatar(s)}
        <span class="sb-identity">
          <span class="sb-nick"><span class="cut">${esc(studentDisplay(s))}</span>${genderIcon(s)}</span>
          ${s.note?`<span class="sb-wechat-name cut">微信昵称：${esc(nickname)}</span>`:''}
        </span>`,'sb-card',`学员信息，${label}`,id);
    };
    const field=(title,text,action)=>`<span class="sb-field-title">${title}</span><span class="grow">${esc(text)}</span>`+
      (action?icon('next',18):'');
    const el=studentPage(id,'学员详情','student-detail-page',s=>`
      ${card(s)}
      <div class="sb-fields">
        ${btn('studentNote',field('描述',s.description||s.code,true),'sb-field','',id)}
        ${btn('studentTags',`<span class="sb-field-title">${s.tags?.length?'标签':'设置标签'}</span>
          <span class="sb-tags grow">${(s.tags||[]).map(t=>`<span>${esc(t)}</span>`).join('')}</span>${icon('next',18)}`,
          'sb-field','',id)}
      </div>
      <div class="sb-fields">
        <div class="sb-field">${field('添加时间',localTime(s.created).replace('T',' '))}</div>
      </div>`);
    if(!el)return;
    $('header i.ib',el).outerHTML=ib('studentPersonal','dots','个人信息',id,24);
    $('.surface',el).insertAdjacentHTML('beforeend',`<div class="sb-footer">
      ${btn('studentChat','发消息','','',id)}${btn('shortcut','语音通话','','','语音通话')}
    </div>`);
  }
  function studentPersonal(id){
    const sub=(title,hint)=>`<span>${title}<small>${hint}</small></span>`;
    const preview=(title,hint)=>btn('shortcut',sub(title,hint)+icon('next',17),'row sb-info-row','',title);
    const toggleRow=(action,title,checked,hint='')=>btn(action,
      (hint?sub(title,hint):`<span>${title}</span>`)+`<span class="switch ${checked?'on':''}"></span>`,
      'row sb-info-row','',id);
    studentPage(id,'个人信息','student-personal-page',s=>`
      <div class="block">${row('studentNote','设置备注和描述','',id)}${row('studentTags','设置标签','',id)}</div>
      <div class="block">${preview('共享给同事','共享学员给同事，会将备注、描述、标签等信息共享给对方，同事可以添加该学员为联系人。')}</div>
      <div class="block">
        ${toggleRow('studentStar','设为星标联系人',s.starred)}
        ${toggleRow('studentAlert','他的消息特别提醒',s.specialAlert,'开启后，该联系人发来消息和邮件时有特别的提醒音，也会在消息列表特别提醒。')}
      </div>
      <div class="block">${row('shortcut','添加到手机通讯录','','添加到手机通讯录')}</div>
      <div class="block">${preview('防骚扰设置','可将该用户设为不受防骚扰规则的限制，或直接添加到群聊黑名单不可再次加入客户群。')}</div>
      <div class="block">${toggleRow('studentBlock','加入黑名单',s.blocked)}${row('shortcut','投诉','','投诉')}</div>
      <div class="block">${btn('deleteStudent','删除','row center danger','',id)}</div>`);
  }

  async function change(id,patch,editor=null){
    const s=studentById(id);
    if(!s||!await saveStudent(s,patch))return;
    if(editor&&topLayer()===editor)pop();
    topLayer()?.draw?.();
  }
  function studentNote(id){
    const s=studentById(id);
    const el=page('设置备注和描述',`<div class="block">${field('备注','note',s.note,studentNickname(s),512)}</div>
      <h4>描述</h4><div class="block"><textarea aria-label="描述" class="text-edit" rows="5" maxlength="500"
      placeholder="${esc(s.code)}">${esc(s.description)}</textarea></div>`,()=>change(id,{
        note:$('input',el).value.trim(),description:$('textarea',el).value.trim()
      },el),'保存','student-note-page');
  }
  function studentTags(id){
    const s=studentById(id);
    const el=page('设置标签',`<div class="block"><textarea aria-label="标签" class="text-edit" rows="3"
      placeholder="多个标签可用逗号或换行分隔">${esc((s.tags||[]).join('，'))}</textarea></div>
      <div class="sb-tag-options"></div>`,()=>change(id,{tags:read()},el),'保存','student-tag-page');
    const input=$('textarea',el);
    const read=()=>[...new Set(input.value.split(/[,，、\n]/).map(t=>t.trim()).filter(Boolean))];
    const tags=tagList();
    const update=()=>{
      const picked=new Set(read());
      $('.sb-tag-options',el).innerHTML=tags.map(t=>btn('studentTagPick',esc(t),picked.has(t)?'picked':'','',t)).join('');
    };
    el.pickTag=tag=>{
      const picked=new Set(read());
      if(!picked.delete(tag))picked.add(tag);
      input.value=[...picked].join('，');
      update();
    };
    input.oninput=update;
    update();
  }
  Object.assign(actions,{
    myStudents,searchStudents,studentDetail,studentPersonal,studentNote,studentTags,
    studentMore:()=>topLayer().more?.(),
    studentSort:()=>topLayer().sortMenu(),
    studentFilter:()=>topLayer().filterMenu(),
    studentTagFilter:()=>topLayer().tagMenu(),
    studentReset:()=>topLayer().reset(),
    studentTagPick:tag=>topLayer().pickTag(tag),
    studentStar:id=>change(id,{starred:!studentById(id).starred}),
    studentAlert:id=>{toast('仅模拟设置，不会发送通知');return change(id,{specialAlert:!studentById(id).specialAlert})},
    studentBlock:id=>{toast('仅模拟设置，不会拦截消息');return change(id,{blocked:!studentById(id).blocked})}
  });
})();
