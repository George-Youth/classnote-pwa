'use strict';

const classGlyph=`<svg width="29" height="29" viewBox="0 0 32 32" fill="currentColor" aria-hidden="true">
  <path d="M2 11 16 4l14 7-14 7zM7 16l9 4.4 9-4.4v6q-8.6 7.1-18 0z"/>
  <path d="M29 12v9" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>
  <circle cx="29" cy="22" r="1.8"/></svg>`;

function classSearch(text){
  return `<label class="search">${icon('search',17)}<input type="search" placeholder="${text}" aria-label="${text}"></label>`;
}
// Keep the time range and each short field together on narrow screens.
function classLabelHTML(label){
  return label.split(' · ').map(part=>`<span class="cl-part">${esc(part)}</span>`).join(' · ');
}
function classPage(title,cls){
  const el=prefsPage(title,classSearch('搜索校区、年级、班型或时间')+'<div class="cl-list"></div>','cl-page '+cls);
  $('header i.ib',el).outerHTML=btn('addClass',icon('plus',17)+'添加班级','cl-add blue');
  const input=$('input',el);
  el.draw=()=>{
    const body=$('.page-body',el),scroll=body.scrollTop;
    const previousCount=scroll?el.shown:0;
    const terms=input.value.normalize('NFKC').trim().toLowerCase().split(/\s+/);
    const records=state.classes.filter(r=>{
      const label=classLabel(r).normalize('NFKC').toLowerCase();
      return terms.every(t=>label.includes(t));
    });
    const counts=new Map();
    for(const s of state.students)if(s.classId)counts.set(s.classId,(counts.get(s.classId)||0)+1);
    const target=$('.cl-list',el);
    let shown=0;
    target.innerHTML=el.beforeRows?.()||'';
    if(!records.length)target.insertAdjacentHTML('beforeend',empty(state.classes.length?'没有找到匹配的班级':'暂无班级，点右上角添加班级','book'));
    const card=el.rows(counts);
    el.more=(size=40)=>{
      $('.cl-more',el)?.remove();
      const slice=records.slice(shown,shown+size);
      shown+=slice.length;
      el.shown=shown;
      target.insertAdjacentHTML('beforeend',slice.map(card).join('')+(shown<records.length?btn('moreClasses','继续加载','cl-more blue'):''));
    };
    el.more(Math.max(40,previousCount||0));
    body.scrollTop=scroll;
    body.onscroll=()=>{if(shown<records.length&&body.scrollHeight-body.scrollTop-body.clientHeight<300)el.more()};
  };
  input.oninput=()=>{$('.page-body',el).scrollTop=0;el.draw()};
  el.afterAdd=()=>{input.value='';input.oninput()};
  return el;
}
actions.moreClasses=()=>topLayer().more();

function pickClass(currentId,save){
  const parent=topLayer();
  const el=classPage('选择班级','cl-picker');
  const check=key=>(currentId||'')===key?icon('check',21):'';
  el.beforeRows=()=>btn('chooseClass','<span class="grow">'+(currentId?'解除绑定':'暂不绑定')+'</span>'+check(''),'cl-choice cl-none');
  el.rows=counts=>record=>btn('chooseClass',`<span class="grow">${classLabelHTML(classLabel(record))}
    <small>${counts.get(record.id)||0} 位学员</small></span>${check(record.id)}`,'cl-choice','',record.id);
  el.choose=async key=>{
    if(el.busy||key&&!classById(key))return;
    el.busy=true;
    try{
      if(await save(key)&&topLayer()===el){
        pop();
        parent?.draw?.();
      }
    }finally{el.busy=false}
  };
  el.draw();
  return el;
}
actions.chooseClass=key=>topLayer().choose(key);

function classEditor(record){
  const owner=topLayer();
  const el=page(record?'编辑班级':'添加班级',`
    <div class="block">
      ${field('校区','campus',record?.campus,'如三林校区',64)}
      ${field('年级','grade',record?.grade,'选填，如六年级',64)}
      ${field('班型','classType',record?.classType,'如阅读提高班',64)}
      ${field('时间','time',record?.time,'如周六 14:00–16:00',64)}
    </div>
    <p class="cl-tip">${record?'保存后会同步更新本班学员的班级信息。':'创建后，可在学员信息和群聊中绑定此班级。'}</p>
    ${record?btn('deleteClass','删除班级','cl-delete danger','',record.id):''}`,async()=>{
    if(el.busy)return;
    const values=Object.fromEntries(all('input',el).map(input=>[input.name,input.value.trim()]));
    el.busy=true;
    try{
      const result=record?await updateClass(record,values):await addClass(values);
      if(!result||topLayer()!==el)return;
      pop();
      if(record)owner.draw();
      else owner.afterAdd();
    }finally{el.busy=false}
  },record?'保存':'创建','prefs-page cl-editor');
}
actions.addClass=()=>classEditor();
actions.editClass=key=>classEditor(classById(key));
actions.deleteClass=key=>{
  const record=classById(key);
  if(!record)return;
  const dlg=dialog('删除班级',`<p>确定删除“${esc(classLabel(record))}”吗？学员和群聊会解除绑定，联系人、群成员和聊天记录会保留。</p>`,async()=>{
    if(dlg.busy)return;
    dlg.busy=true;
    if(await updateClass(record,null)&&topLayer()===dlg){
      pop();pop();topLayer()?.draw?.();
    }
    dlg.busy=false;
  },'删除',true);
};

actions.myClasses=()=>{
  const el=classPage('我的班级','cl-home');
  el.rows=counts=>{
    const groups=new Map();
    for(const c of state.chats){
      if(!c.group||!c.classId)continue;
      if(!groups.has(c.classId))groups.set(c.classId,[]);
      groups.get(c.classId).push(c);
    }
    return record=>{
      const linked=groups.get(record.id)||[];
      const count=counts.get(record.id)||0;
      return `<section class="cl-card">
        <div class="cl-title"><i>${classGlyph}</i>
          <div class="grow">
            <strong><span class="cut">${esc(record.campus||'未填写校区')}</span><span class="cut">${esc(record.classType||'未填写班型')}</span></strong>
            <div class="cl-schedule">
              <small>${icon('time',14)}${esc(record.time||'未填写时间')}</small>
              ${record.grade?`<span class="cl-grade cut" title="${esc(record.grade)}">${esc(record.grade)}</span>`:''}
            </div>
          </div>
        </div>
        <div class="cl-meta">
          ${btn('classRoster',icon('group',17)+count+' 人'+icon('next',14),'blue','查看班级学员，共 '+count+' 人',record.id)}
          ${btn('editClass',icon('edit',16)+'编辑','blue','编辑班级',record.id)}
        </div>
        <div class="cl-link-title"><span class="grow">已绑定群聊（${linked.length}）</span>
          ${btn('classGroupPicker',icon('plus',15)+'绑定群聊','blue','',record.id)}
        </div>
        ${linked.map(c=>btn('open',chatAvatar(c)+'<span class="grow cut">'+esc(titleOf(c))+'</span>'+icon('next',16),'cl-group','',c.id)).join('')}
      </section>`;
    };
  };
  el.draw();
};
actions.classRoster=key=>{
  const parent=topLayer(),record=classById(key);
  if(!record)return;
  const el=prefsPage('班级学员',`<div class="cl-roster-name">${classLabelHTML(classLabel(record))}</div>
    ${classSearch('搜索姓名、昵称、备注或学员编号')}
    <div class="cl-roster-tools"><span class="grow"></span>
      ${btn('removeClassStudents','移除学员','danger','',key)}</div>
    <div class="sb-results"></div>`,'cl-page cl-roster');
  $('header i.ib',el).outerHTML=btn('addClassStudents',icon('plus',17)+'添加学员','cl-add blue','添加已有学员',key);
  const input=$('input',el);
  el.draw=()=>{
    const terms=input.value.normalize('NFKC').trim().toLowerCase().split(/\s+/);
    const enrolled=state.students.filter(s=>s.classId===key);
    $('.cl-roster-tools .grow',el).textContent='本班学员（'+enrolled.length+'）';
    $('[data-do=removeClassStudents]',el).hidden=!enrolled.length;
    const roster=enrolled.filter(s=>{
      const text=[s.name,s.nickname,s.role,s.note,s.code,identityRemark(s)].join(' ').normalize('NFKC').toLowerCase();
      return terms.every(q=>text.includes(q));
    });
    if(!roster.length){
      $('.sb-results',el).innerHTML=empty(input.value?'没有匹配的学员':'暂无学员，点右上角添加学员','person');
      $('.page-body',el).onscroll=null;
      return;
    }
    studentResults(el,roster,'name',$('.page-body',el).scrollTop);
  };
  input.oninput=()=>{$('.page-body',el).scrollTop=0;el.draw()};
  el.closed=()=>parent.draw();
  el.draw();
};

actions.addClassStudents=key=>pickClassStudents(key,false);
actions.removeClassStudents=key=>pickClassStudents(key,true);
function pickClassStudents(key,removing){
  const parent=topLayer(),record=classById(key);
  if(!record)return;
  const selected=new Map(),classes=new Map(state.classes.map(r=>[r.id,classLabel(r)]));
  const label=classLabelHTML(classLabel(record));
  const entries=state.students.filter(s=>(s.classId===key)===removing).map(s=>{
    const current=classes.get(s.classId)||'未绑定班级';
    const search=[s.name,s.nickname,s.note,s.code,s.role,identityRemark(s),current,...(s.tags||[])].join(' ').normalize('NFKC').toLowerCase();
    return {p:s,current,search};
  });
  // Put unassigned students first. Other classes are available for transfers.
  if(!removing)entries.sort((a,b)=>Number(!!a.p.classId)-Number(!!b.p.classId));
  const el=page(removing?'移除学员':'添加已有学员','',submit,removing?'移除':'添加',
    'group-browser cl-enroll'+(removing?' gp-removing':''));
  $('header',el).insertAdjacentHTML('afterend',`<div class="cl-enroll-name">${label}</div>`);
  const identity=({p:s,current})=>avatar(s)+`<span class="grow">
    <span class="cut">${esc(studentDisplay(s))}</span>
    <small class="cut">${esc([s.note?studentNickname(s):'',s.code].filter(Boolean).join(' · '))}</small>
    ${removing?'':`<small class="cl-source">${classLabelHTML(current)}</small>`}
  </span>`;
  bindMemberSelection(el,entries,s=>s.id,selected,identity,{
    search:'搜索学员',placeholder:removing?'搜索姓名、昵称、备注或学员编号':'搜索姓名、备注、编号或所在班级',
    unmatched:'没有找到匹配的学员',
    empty:!state.students.length?'暂无学员，请先在工作台导入学员':removing?'本班暂无学员':'所有学员均已在本班'
  });
  if(removing&&$('input',parent).value){
    const input=$('input[type=search]',el);
    input.value=$('input',parent).value;
    input.oninput();
  }

  async function save(dlg){
    if(el.busy)return;
    el.busy=true;
    const count=selected.size;
    try{
      if(!await changeClassRoster(record,selected,removing))return;
      if(dlg&&topLayer()===dlg)pop();
      if(topLayer()===el)pop();
      if(layers.contains(parent)){
        const input=$('input',parent);
        input.value='';
        input.oninput();
      }
      toast((removing?'已移除 ':'已添加 ')+count+' 位学员');
    }finally{el.busy=false}
  }
  function submit(){
    if(el.busy||!selected.size)return;
    const moving=[...selected.values()].filter(s=>s.classId).length;
    if(!removing&&!moving)return save();
    const text=removing
      ?'将选中的 '+selected.size+' 位学员移出本班并解除班级绑定。通讯录、群成员和聊天记录会保留。'
      :'选中的 '+selected.size+' 位学员中，有 '+moving+' 位已绑定其他班级。添加后会从原班级转入本班，原群成员和聊天记录会保留。';
    const dlg=dialog(removing?'移除学员':'确认换班',`<p>${label}</p><p>${text}</p>`,
      ()=>save(dlg),removing?'确认移除':'确认添加',removing);
  }
}

actions.classGroupPicker=key=>{
  const parent=topLayer(),record=classById(key);
  if(!record)return;
  const el=prefsPage('绑定群聊',`<div class="cl-roster-name">${classLabelHTML(classLabel(record))}</div>
    ${classSearch('搜索群聊名称')}<div class="cl-list"></div>`,'cl-page cl-group-picker');
  const input=$('input',el);
  el.draw=()=>{
    const q=input.value.trim().toLowerCase();
    const groups=state.chats.filter(c=>c.group&&[c.name,c.note].join(' ').toLowerCase().includes(q));
    $('.cl-list',el).innerHTML=groups.map(c=>btn('toggleClassGroup',chatAvatar(c)+`
      <span class="grow">${esc(titleOf(c))}<small>${classLabelHTML(classLabel(classById(c.classId)))}</small></span>
      <span class="blue">${c.classId===key?'解绑':'绑定'}</span>`,'cl-choice','',c.id)).join('')||
      empty(q?'没有匹配的群聊':'暂无群聊，请先从消息页新建群聊','group');
  };
  el.toggleGroup=groupId=>{
    const c=findChat(groupId);
    if(!c?.group||el.busy)return;
    const dest=c.classId===key?'':key;
    const save=async()=>{
      if(el.busy)return;
      el.busy=true;
      if(await bindGroupClass(c,dest)){el.draw();parent.draw()}
      el.busy=false;
    };
    if(!c.classId&&!c.autoInviteStudents)return save();
    const text=dest?'将此群绑定到当前班级'+(c.autoInviteStudents?'，并自动邀请本班未进群学员':'')+'。':'解除后保留群成员和聊天记录。';
    dialog(dest?'绑定群聊':'解除绑定',`<p>${esc(titleOf(c))}</p><p>${text}</p>`,()=>{pop();save()});
  };
  input.oninput=el.draw;
  el.draw();
};
actions.toggleClassGroup=key=>topLayer().toggleGroup(key);
