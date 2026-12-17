'use strict';

const remarkLabels={campus:'校区',grade:'年级',classType:'班型',time:'时间',name:'姓名',nickname:'昵称',role:'身份'};

function groupStudents(c){
  if(!c?.group)return [];
  const available=new Map(state.students.map(s=>[s.id,s]));
  const result=[];
  for(const p of c.members){
    if(p.removed||!available.has(p.contactId))continue;
    result.push(available.get(p.contactId));
    available.delete(p.contactId);
  }
  return result;
}

const isRemarkName=key=>key==='name'||key==='nickname';
function canAddRemarkField(format,key){
  return Object.prototype.hasOwnProperty.call(remarkLabels,key)&&
    !(isRemarkName(key)?format.some(isRemarkName):format.includes(key));
}
// Older saved formats can contain both names. Preserve the first one in display order.
function normalizeRemarkFormat(keys=[]){
  const format=[];
  for(const key of keys)if(canAddRemarkField(format,key))format.push(key);
  return format;
}
function joinRemarkParts(parts){
  return parts.map(text=>(text||'').replace(/^_+|_+$/g,'')).filter(Boolean).join('_');
}
function formatStudentRemark(s,keys){
  // Keep adjacent course fields together on each side of the chosen name.
  const parts=[''];
  for(const key of normalizeRemarkFormat(keys)){
    if(isRemarkName(key))parts.push(s[key]||s.name,'');
    else parts[parts.length-1]+=s[key]||'';
  }
  return joinRemarkParts(parts);
}
const remarkHead=text=>text.trim().replace(/^_+|_+$/g,'');

// Older spaces only saved the rendered text and the group's configured prefix.
// Only infer a prefix from a matching group membership, never from "_" alone.
function initGroupRemarks(space){
  if(space.tracksGroupRemarks)return false;
  const students=new Map(space.students.map(s=>[s.id,s]));
  for(const c of space.chats){
    if(!c.group||!c.remarkPrefix)continue;
    const prefix=remarkHead(c.remarkPrefix);
    if(!prefix)continue;
    for(const member of c.members){
      const s=students.get(member.contactId);
      if(!s?.note?.startsWith(prefix+'_')||(s.groupRemark?.prefix.length||0)>=prefix.length)continue;
      s.groupRemark={prefix,auto:s.note===joinRemarkParts([prefix,studentNickname(s),s.role])};
    }
  }
  space.tracksGroupRemarks=true;
  return true;
}

function groupRemarkBase(s,p){
  const note=(p?.customized&&p.note)||s.note||'';
  const old=s.groupRemark;
  if(!old||!note.startsWith(old.prefix+'_'))return note;
  return old.auto&&note===s.note?'':note.slice(old.prefix.length+1);
}
function studentRemarkWithPrefix(s,prefix,c,member){
  const p=member||c.members.find(m=>!m.removed&&m.contactId===s.id);
  let note=groupRemarkBase(s,p);
  const head=remarkHead(prefix);
  if(!note)return joinRemarkParts([head,studentNickname(s),s.role]);
  if(!head)return note;
  if(note===identityRemark(s))return joinRemarkParts([head,note]);
  if(note.startsWith(head+'_'))note=note.slice(head.length+1);
  // Older remarks are plain text. Match the longer literal first when names overlap.
  const names=[...new Set([s.name,s.nickname].filter(Boolean))].sort((a,b)=>b.length-a.length);
  const pattern=names.map(value=>value.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')).join('|');
  return joinRemarkParts([head,...note.split(new RegExp('('+pattern+')'))]);
}

// One write for the whole operation. Keep chat-specific avatars, names and past speakers.
async function saveStudentRemarks(notes,format,groupRemarks){
  if(switchingEnterprise)return false;
  const undo=[],eligible=new Set(),previous=state.remarkFormat;
  const oldRemarks=new Map(),automatic=[];
  function setNote(person,key){
    const value=notes.get(key);
    if(person.note===value)return;
    undo.push([person,person.note]);
    person.note=value;
  }
  for(const s of state.students){
    if(!notes.has(s.id))continue;
    eligible.add(s.id);
    if(s.autoIdentity){
      automatic.push(s);
      s.autoIdentity=false;
    }
    if(s.groupRemark||groupRemarks){
      oldRemarks.set(s,s.groupRemark);
      if(groupRemarks)s.groupRemark=groupRemarks.get(s.id);
      else delete s.groupRemark;
    }
    setNote(s,s.id);
  }
  for(const c of state.chats){
    for(const p of c.members){
      if(!p.removed&&eligible.has(p.contactId))setNote(p,p.contactId);
    }
  }
  if(format)state.remarkFormat=normalizeRemarkFormat(format);
  if(!await persist()){
    for(const [p,note] of undo)p.note=note;
    for(const s of automatic)s.autoIdentity=true;
    for(const [s,old] of oldRemarks){
      if(old)s.groupRemark=old;
      else delete s.groupRemark;
    }
    if(previous===undefined)delete state.remarkFormat;
    else state.remarkFormat=previous;
    return false;
  }
  renderRail();
  if(chat)renderChat();
  return true;
}
async function applyGroupPrefix(c,prefix){
  if(!c?.group||!state.chats.includes(c))return 0;
  const head=remarkHead(prefix);
  if(!head){toast('请先填写备注前缀');return 0}
  const active=new Map(c.members.filter(p=>!p.removed).map(p=>[p.contactId,p]));
  const changes=new Map(),groupRemarks=new Map();
  for(const s of groupStudents(c)){
    const member=active.get(s.id);
    const note=studentRemarkWithPrefix(s,head,c,member);
    if(note.length>512){toast('有备注超出 512 字，未更新，请缩短后重试');return 0}
    changes.set(s.id,note);
    groupRemarks.set(s.id,{prefix:head,auto:!groupRemarkBase(s,member)});
  }
  if(!changes.size){toast('群内暂无学员');return 0}
  return await saveStudentRemarks(changes,null,groupRemarks)?changes.size:0;
}

function remarkedStudents(){
  const notes=new Map();
  for(const c of state.chats){
    for(const m of c.members)if(m.note&&!m.removed)notes.set(m.contactId,m.note);
  }
  // Include students whose only remark was set on a group member.
  return state.students.filter(s=>s.note||notes.has(s.id)).map(s=>({s,current:s.note||notes.get(s.id)}));
}
actions.remarkManager=()=>{
  const el=prefsPage('备注管理','','rm-page rm-manager');
  el.draw=()=>{
    const total=state.students.length,count=remarkedStudents().length;
    $('.page-body',el).innerHTML=`
      <section class="rm-card">
        <div class="rm-stat-title">${icon('book',18)}<span class="cut">${esc(state.org)} · 我的学员</span></div>
        <div class="rm-stats">
          <div><b>${total}</b>全部学员</div><div><b>${count}</b>已备注</div><div><b>${total-count}</b>未备注</div>
        </div>
      </section>
      <section class="rm-card rm-options">
        ${total?'':btn('studentImport','<i>'+icon('plus',21)+'</i><span class="grow">导入学员</span>'+icon('next',18))}
        ${btn('batchRemarks',`<i>${icon('edit',21)}</i><span class="grow">批量备注
          <small>${total?'按自定义格式修改选中学员的备注':'导入名单后即可批量备注'}</small></span>${icon('next',18)}`)}
        ${btn('clearRemarks',`<i>${icon('trash',21)}</i><span class="grow">批量取消备注
          <small>按班级筛选或手动选择学员</small></span>${icon('next',18)}`,'danger')}
      </section>`;
    $('[data-do=clearRemarks]',el).disabled=!count;
    $('[data-do=batchRemarks]',el).disabled=!total;
  };
  el.draw();
};
actions.clearRemarks=()=>remarkTargets(topLayer(),null);

function remarkFooter(el,action,title){
  const footer=document.createElement('div');
  footer.className='rm-footer';
  footer.innerHTML=btn(action,title,'primary');
  $('.surface',el).append(footer);
  return $('button',footer);
}

actions.batchRemarks=()=>{
  const manager=topLayer();
  const format=normalizeRemarkFormat(state.remarkFormat);
  let sample=0;
  const el=prefsPage('批量备注',`
    <section class="rm-card">
      <h3>可选标签</h3>
      <p>拖动或点选标签，在格式栏内拖动可调整顺序。姓名和昵称最多选一项，移除后可换选。</p>
      <div class="rm-fields">${Object.entries(remarkLabels).map(([key,label])=>
        btn('addRemarkField','<i></i>'+label,'rm-chip','添加'+label,key)).join('')}</div>
      <div class="rm-heading"><h3>格式栏</h3>${btn('resetRemarkFields','清空','blue')}</div>
      <div class="rm-drop"></div>
      <p>姓名或昵称前后用「_」隔开，跳过空字段。</p>
    </section>
    <section class="rm-card">
      <div class="rm-heading"><h3>备注预览</h3>${state.students.length>1?btn('nextRemarkPreview','换一位','blue'):''}</div>
      <div class="rm-preview" aria-live="polite"></div>
    </section>`,'rm-page rm-builder');
  const zone=$('.rm-drop',el),next=remarkFooter(el,'remarkTargets','选择应用对象');
  function preview(){
    const s=state.students[sample],note=formatStudentRemark(s,format);
    $('.rm-preview',el).innerHTML=avatar(s)+`<div class="grow"><span class="cut">${esc(studentDisplay(s))}</span>
      <strong>${esc(note||(!format.length?'暂未选择标签':'所选字段为空，将保留原备注'))}</strong></div>`;
  }
  function draw(){
    for(const b of all('.rm-fields button',el))b.disabled=!canAddRemarkField(format,b.dataset.val);
    next.disabled=$('[data-do=resetRemarkFields]',el).disabled=!format.length;
    zone.innerHTML=format.map((key,i)=>{
      const split=i>0&&(isRemarkName(key)||isRemarkName(format[i-1]));
      const chip=btn('removeRemarkField',remarkLabels[key]+icon('close',14),'rm-chip','移除'+remarkLabels[key],key);
      return split?'<span class="rm-separated"><b>_</b>'+chip+'</span>':chip;
    }).join('')||'<span>将标签拖到这里</span>';
    preview();
  }
  el.add=key=>{if(canAddRemarkField(format,key)){format.push(key);draw()}};
  el.removeField=key=>{const i=format.indexOf(key);if(i>=0)format.splice(i,1);draw()};
  el.reset=()=>{format.length=0;draw()};
  el.nextSample=()=>{sample=(sample+1)%state.students.length;preview()};
  el.targets=()=>{if(format.length)remarkTargets(manager,format)};
  enableRemarkDrag(el,zone,(key,index)=>{
    const old=format.indexOf(key);
    if(old<0&&!canAddRemarkField(format,key))return;
    if(old>=0)format.splice(old,1);
    format.splice(index,0,key);
    draw();
  });
  draw();
};
Object.assign(actions,{
  addRemarkField:key=>topLayer().add(key),
  removeRemarkField:key=>topLayer().removeField(key),
  resetRemarkFields:()=>topLayer().reset(),
  nextRemarkPreview:()=>topLayer().nextSample(),
  remarkTargets:()=>topLayer().targets()
});

// Pointer capture keeps the same drop behavior on Android WebView and desktop.
function enableRemarkDrag(el,zone,drop){
  let drag,touchDropUntil=0;
  function finish(){
    if(!drag)return;
    drag.ghost?.remove();
    drag.button.classList.remove('rm-moving');
    zone.classList.remove('rm-active');
    for(const chip of all('.rm-before,.rm-after',zone))chip.classList.remove('rm-before','rm-after');
    drag=null;
  }
  function position(x,y){
    const box=zone.getBoundingClientRect();
    const inside=x>=box.left&&x<=box.right&&y>=box.top&&y<=box.bottom;
    zone.classList.toggle('rm-active',inside);
    const chips=all('button',zone).filter(b=>b!==drag.button);
    for(const b of chips)b.classList.remove('rm-before','rm-after');
    if(!inside)return -1;
    const i=chips.findIndex(b=>{
      const r=b.getBoundingClientRect();
      return y<r.top-4||y<=r.bottom+4&&x<r.left+r.width/2;
    });
    if(i>=0)chips[i].classList.add('rm-before');
    else chips[chips.length-1]?.classList.add('rm-after');
    return i<0?chips.length:i;
  }
  el.onpointerdown=e=>{
    const button=e.target.closest('button');
    if(!button||button.disabled||!e.isPrimary||e.button!==0)return;
    const chip=button.classList.contains('rm-chip');
    // WebView can omit the first click after a touch drag, including on “清空”.
    if(!chip&&(e.pointerType!=='touch'||Date.now()>=touchDropUntil))return;
    drag={button,chip,id:e.pointerId,x:e.clientX,y:e.clientY};
    button.setPointerCapture(e.pointerId);
  };
  el.onpointermove=e=>{
    if(drag?.id!==e.pointerId)return;
    const {clientX:x,clientY:y}=e;
    if(!drag.ghost){
      if(Math.hypot(x-drag.x,y-drag.y)<6)return;
      if(!drag.chip)return finish();
      const ghost=document.createElement('span');
      ghost.className='rm-ghost';
      ghost.textContent=remarkLabels[drag.button.dataset.val];
      el.append(ghost);
      drag.ghost=ghost;
      drag.button.classList.add('rm-moving');
    }
    drag.ghost.style.transform=`translate(${x}px,${y}px) translate(-50%,-115%)`;
    position(x,y);
  };
  el.onpointerup=e=>{
    if(drag?.id!==e.pointerId)return;
    if(!drag.ghost){
      const {button}=drag;
      touchDropUntil=0;
      finish();
      button.click();
      heldUntil=Date.now()+400;
      return;
    }
    const index=position(e.clientX,e.clientY),key=drag.button.dataset.val;
    heldUntil=Date.now()+400;
    touchDropUntil=e.pointerType==='touch'?heldUntil:0;
    finish();
    if(index>=0)drop(key,index);
  };
  el.onlostpointercapture=el.onpointercancel=e=>{if(drag?.id===e.pointerId)finish()};
  el.closed=finish;
}

function remarkTargets(manager,format){
  const clearing=format===null;
  const title=clearing?'批量取消备注':'选择应用对象';
  const action=clearing?'取消备注':'应用备注';
  const normalize=text=>text.normalize('NFKC').toLowerCase();
  const labels=new Map(state.classes.map(r=>[r.id,classLabel(r)]));
  const source=clearing?remarkedStudents():state.students.map(s=>({s,current:s.note}));
  const items=source.map(({s,current})=>({
    s,current,note:clearing?'':formatStudentRemark(s,format),
    search:normalize([s.name,s.nickname,s.role,s.code,current,labels.get(s.classId),s.campus,s.grade,s.classType,s.time,...(s.tags||[])].join(' '))
  }));
  const groups=state.chats.filter(c=>c.group);
  const el=prefsPage(title,`
    <div class="rm-filters">
      <label class="search">${icon('search',18)}<input type="search" placeholder="搜索姓名、备注、年级或班级"
        aria-label="搜索姓名、备注、校区、年级、班型或时间"></label>
      <div class="rm-heading">
        <select aria-label="按群聊或班级筛选"><option value="">${clearing?'全部已备注学员':'全部学员'}</option>
        <optgroup label="所在班级"><option value="class:">未绑定班级</option>
        ${state.classes.map(r=>`<option value="class:${esc(r.id)}">${esc(classLabel(r))}</option>`).join('')}</optgroup>
        ${groups.length?'<optgroup label="群聊">'+groups.map(c=>`<option value="${esc(c.id)}">${esc(titleOf(c))}</option>`).join('')+'</optgroup>':''}</select>
        ${btn('selectRemarkMatches','全选','blue')}
      </div>
      <small></small>
    </div>
    <div class="rm-matches"></div>`,'rm-page rm-targets'+(clearing?' rm-clear':''));
  const body=$('.page-body',el),list=$('.rm-matches',el),input=$('input',el),group=$('select',el);
  const allBtn=$('[data-do=selectRemarkMatches]',el),apply=remarkFooter(el,'applyRemarks',action);
  const selected=new Map();
  let results=[],eligible=[],shown=0;
  function status(){
    apply.textContent=action+'（'+selected.size+'）';
    apply.disabled=!selected.size;
    allBtn.disabled=!eligible.length;
    const allChecked=eligible.length&&eligible.every(({s})=>selected.has(s.id));
    allBtn.textContent=allChecked?'取消全选':'全选';
    const skipped=results.length-eligible.length;
    const outside=selected.size-eligible.filter(({s})=>selected.has(s.id)).length;
    $('.rm-filters small',el).textContent='共 '+results.length+' 人'+
      (skipped?'，'+skipped+' 人所选字段为空，保留原备注':'')+
      (outside?'，另有 '+outside+' 人在筛选范围外已选':'');
  }
  function more(){
    const rows=results.slice(shown,shown+60);
    shown+=rows.length;
    list.insertAdjacentHTML('beforeend',rows.map(({s,note,current})=>`
      <label class="rm-target">
        <input type="checkbox" value="${esc(s.id)}" ${selected.has(s.id)?'checked':''} ${clearing||note?'':'disabled'}>
        ${avatar(s)}<span class="grow">
          <span>${esc(current||studentNickname(s))}</span>
          <small>${esc([s.note&&!clearing?studentNickname(s):'',s.code].filter(Boolean).join(' · '))}</small>
          <small>${esc(labels.get(s.classId)||'未绑定班级')}</small>
          <strong>${clearing?'恢复为 '+esc(studentNickname(s)):note?'→ '+esc(note):'保留原备注'}</strong>
        </span>
      </label>`).join(''));
  }
  function filter(){
    const terms=normalize(input.value).trim().split(/\s+/);
    const byClass=group.value.startsWith('class:'),classId=group.value.slice(6);
    const ids=!byClass&&group.value?new Set(groupStudents(findChat(group.value)).map(s=>s.id)):null;
    results=items.filter(item=>(!byClass||(item.s.classId||'')===classId)&&(!ids||ids.has(item.s.id))&&terms.every(q=>item.search.includes(q)));
    eligible=clearing?results:results.filter(item=>item.note);
    body.scrollTop=0;
    shown=0;
    list.innerHTML=results.length?'':'<p>没有匹配的学员</p>';
    more();
    status();
  }
  input.oninput=group.onchange=filter;
  body.onscroll=()=>{if(shown<results.length&&body.scrollTop+body.clientHeight>body.scrollHeight-200)more()};
  list.onchange=e=>{
    const key=e.target.value;
    if(e.target.checked)selected.set(key,eligible.find(item=>item.s.id===key).note);
    else selected.delete(key);
    status();
  };
  el.selectMatches=()=>{
    const check=eligible.some(({s})=>!selected.has(s.id));
    for(const {s,note} of eligible){
      if(check)selected.set(s.id,note);
      else selected.delete(s.id);
    }
    for(const box of all('input:not(:disabled)',list))box.checked=check;
    status();
  };
  el.apply=()=>{
    if(!selected.size)return;
    const outside=selected.size-eligible.filter(({s})=>selected.has(s.id)).length;
    const count=selected.size+' 位学员的备注'+(outside?'（含筛选范围外的 '+outside+' 人）':'');
    const text=clearing?'确定取消选中的 '+count+' 吗？通讯录、私聊和群聊中的备注会同步清除。':
      '将按预览替换 '+count+'，并同步到通讯录、私聊和群聊。确定应用吗？';
    const dlg=dialog(clearing?title:action,`<p>${text}</p>`,async()=>{
      if(dlg.busy)return;
      dlg.busy=true;
      const saved=await saveStudentRemarks(selected,format);
      dlg.busy=false;
      if(!saved)return;
      if(topLayer()===dlg){
        pop();pop();
        if(!clearing)pop();
        manager.draw();
      }
      toast((clearing?'已取消 ':'已更新 ')+selected.size+' 位学员的备注');
    },clearing?'确认取消备注':'确定应用',clearing);
  };
  filter();
}
actions.selectRemarkMatches=()=>topLayer().selectMatches();
actions.applyRemarks=()=>topLayer().apply();
