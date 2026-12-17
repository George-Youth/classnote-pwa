'use strict';

(() => {
  function screen(title,cls,action,label,footer){
    const el=prefsPage(title,'','pm-page '+cls);
    $('header i.ib',el).outerHTML=btn(action,label,'blue pm-action');
    $('.surface',el).insertAdjacentHTML('beforeend','<div class="pm-footer">'+btn('submit',footer,'primary')+'</div>');
    return el;
  }

  function chooseGroup(current,done){
    const el=prefsPage('选择群聊','','group-browser pm-groups');
    const items=sorted().filter(c=>c.group).map(c=>({
      c,search:[c.name,c.note,classLabel(classById(c.classId))].join(' ').normalize('NFKC').toLowerCase()
    }));
    groupBrowser(el,items,({c})=>btn('pmGroupChoice',chatAvatar(c)+
      `<span class="grow cut">${esc(titleOf(c))}<small>${members(c).length} 人</small></span>`+
      (current===c?icon('check',19):''),'person-row'+(current===c?' blue':''),'',c.id),null,
      {search:'搜索群聊',placeholder:'搜索群名或班级',empty:'请先在消息页新建群聊',unmatched:'没有找到相关群聊'});
    el.choose=key=>{pop();done(findChat(key))};
  }

  function chooseParents(people,ids,done,group){
    const classes=new Map(state.classes.map(r=>[r.id,classLabel(r)]));
    const entries=Array.from(people.values(),({s,member})=>({
      p:s,member,search:[...studentSearchFields(s,classes),member.name,member.note].join(' ').normalize('NFKC').toLowerCase()
    }));
    const el=screen('选择家长','group-browser pm-picker','pickMatches','全选','确定');
    const selected=new Map(ids.filter(key=>people.has(key)).map(key=>[key,people.get(key).s]));
    const select=document.createElement('select');
    select.setAttribute('aria-label','按班级筛选');
    select.innerHTML='<option value="">全部班级</option><option value="none">未绑定班级</option>'+
      Array.from(classes,([key,title])=>`<option value="${esc(key)}">${esc(title)}</option>`).join('');
    const identity=({p,member})=>groupIdentity({p:member,hint:[classes.get(p.classId),p.code].filter(Boolean).join(' · ')});
    const filter=bindMemberSelection(el,entries,s=>s.id,selected,identity,{
      search:'搜索家长',placeholder:'搜索姓名、昵称或备注',
      empty:group?'群内暂无家长，请先添加家长成员':'暂无家长，请先导入身份为家长的学员',
      unmatched:'没有找到匹配的家长',
      matches:({p})=>!select.value||select.value===(p.classId||'none'),
      onStatus(chosen,visible,allPicked){
        const hidden=chosen.size-visible.filter(s=>chosen.has(s.id)).length;
        $('.gp-status',el).textContent='已选 '+chosen.size+' 位家长'+(hidden?'，含筛选范围外 '+hidden+' 位':'');
        $('.pm-action',el).disabled=!visible.length;
        $('.pm-action',el).textContent=allPicked&&visible.length?'取消全选':'全选';
        $('[data-do=submit]',el).textContent='确定（'+chosen.size+'）';
      }
    });
    $('.gp-status',el).before(select);
    select.onchange=filter;
    el.submit=()=>{pop();done([...selected.keys()])};
  }

  function addCard(container,time,isGroup){
    const el=document.createElement('article');
    el.className='pm-card';
    el.ids=[];
    el.innerHTML=`<div class="pm-line"><strong></strong>${btn('pmDelete','删除','danger')}</div>
      ${btn('pmSenders','发送人<span class="cut"></span>'+icon('next',16),'pm-line pm-senders')}
      <label class="pm-line">消息类型<select name="type"><option value="text">文字</option><option value="voice">模拟语音</option></select></label>
      <textarea name="text" aria-label="消息内容" placeholder="输入消息内容" rows="2"></textarea>
      <label class="pm-line" hidden>时长（秒）<input type="number" name="seconds" aria-label="语音时长" min="1" max="60" inputmode="numeric" value="5"></label>
      <div class="pm-random">
        <div class="pm-quantity">
          <label><input type="checkbox" name="random" checked>随机生成</label>
          <label><input type="number" name="count" aria-label="每位家长随机生成的条数" inputmode="numeric" min="1" step="1" value="1">条</label>
        </div>
        ${isGroup?'<label><input type="checkbox" name="shuffle">打乱顺序</label>':''}
      </div>
      <label class="pm-line pm-time">时间<input type="datetime-local" aria-label="时间" name="time" value="${esc(time)}"></label>`;
    const type=$('[name=type]',el),random=$('[name=random]',el);
    const text=$('textarea',el),seconds=$('[name=seconds]',el);
    const count=$('[name=count]',el);
    count.onfocus=()=>count.select();
    function update(){
      const voice=type.value==='voice';
      count.disabled=!random.checked;
      text.hidden=voice;
      seconds.parentNode.hidden=!voice;
      setRandomInput(text,random.checked);
      setRandomInput(seconds,random.checked);
    }
    random.onchange=type.onchange=update;
    update();
    container.append(el);
    return el;
  }

  function copies(card){
    return $('[name=random]',card).checked?$('[name=count]',card).valueAsNumber:1;
  }

  function readCards(cards){
    return cards.map((card,index)=>{
      const type=$('[name=type]',card).value,random=$('[name=random]',card).checked;
      const text=$('textarea',card).value.trim(),seconds=$('[name=seconds]',card).valueAsNumber;
      const t=new Date($('[name=time]',card).value).getTime();
      const count=copies(card),shuffle=!!$('[name=shuffle]',card)?.checked;
      function fail(reason){
        card.scrollIntoView({block:'center'});
        throw Error('消息 '+(index+1)+'，'+reason);
      }
      if(!card.ids.length)fail('请选择发送人');
      if(!Number.isSafeInteger(count)||count<1)fail('随机生成的条数须为正整数');
      if(!random&&type==='text'&&!text)fail('请填写消息内容');
      if(!random&&type==='voice'&&!(Number.isInteger(seconds)&&seconds>=1&&seconds<=60))fail('时长应为 1 到 60 秒');
      if(!Number.isFinite(t))fail('请设置有效的时间');
      return {ids:card.ids,type,random,count,shuffle,text,seconds,t};
    });
  }

  function composer(){
    const el=screen('家长消息','parent-messages','parentPhraseManager','管理','预览并插入');
    const body=$('.page-body',el);
    body.insertAdjacentHTML('beforebegin',`<div class="pm-tabs" role="tablist" aria-label="会话类型">
      <button role="tab" data-do="pmMode" data-val="private">私聊</button>
      <button role="tab" data-do="pmMode" data-val="group">群聊</button></div>`);
    const tabs=all('[role=tab]',el);
    const submit=$('[data-do=submit]',el);
    let current;
    // Keep two independent forms so switching modes cannot retarget private
    // messages to a group or lose typed text, selected parents or times.
    function makeForm(isGroup){
      const section=document.createElement('section');
      section.innerHTML=(isGroup?btn('pmGroup','目标群聊<span class="cut">请选择群聊</span>'+icon('next',16),'pm-group'):
        '<div class="pm-hint">'+icon('person',17)+'每位家长分别给我发私聊消息</div>')+
        '<div class="pm-cards"></div>'+btn('pmAdd',icon('plus',17)+'添加一条消息','blue pm-add');
      body.append(section);
      const container=$('.pm-cards',section);
      addCard(container,localTime(Date.now()),isGroup);
      container.oninput=e=>{
        if(e.target.matches('[name=random],[name=count]'))updateTotal(cards());
      };
      return {section,container,isGroup,group:null,scroll:0,people:isGroup?new Map():parentDirectory()};
    }
    const forms={private:makeForm(false),group:makeForm(true)};
    const cards=()=>all('.pm-card',current.container);
    const ready=()=>!current.isGroup||current.group;
    function updateTotal(items){
      let total=0;
      for(const card of items){
        const n=copies(card);
        if(!Number.isSafeInteger(n)||n<1||!card.ids.length){total=0;break}
        total+=n*card.ids.length;
      }
      submit.textContent=total?'预览并插入（'+total+' 条）':'预览并插入';
    }
    function update(){
      const items=cards();
      submit.disabled=!items.length;
      updateTotal(items);
      items.forEach((card,i)=>{
        $('strong',card).textContent='消息 '+(i+1);
        const first=current.people.get(card.ids[0]);
        $('.pm-senders span',card).textContent=card.ids.length>1?'已选 '+card.ids.length+' 位家长':
          first?nameOf(first.member):'选择家长';
        $('.pm-senders',card).classList.toggle('pm-placeholder',!first);
      });
    }
    el.pmMode=mode=>{
      if(current)current.scroll=body.scrollTop;
      current=forms[mode];
      for(const tab of tabs){
        const on=tab.dataset.val===mode;
        forms[tab.dataset.val].section.hidden=!on;
        tab.setAttribute('aria-selected',String(on));
      }
      update();
      body.scrollTop=current.scroll;
    };
    el.pmGroup=()=>chooseGroup(current.group,group=>{
      if(group===current.group||!group?.group)return;
      current.group=group;
      $('.pm-group span',current.section).textContent=titleOf(group);
      current.people=parentDirectory(group);
      let changed=false;
      for(const card of cards()){
        const valid=card.ids.filter(key=>current.people.has(key));
        if(valid.length!==card.ids.length)changed=true;
        card.ids=valid;
      }
      if(changed)toast('已取消选择不在该群的家长');
      update();
    });
    el.pmSenders=card=>{
      if(!ready())return el.pmGroup();
      chooseParents(current.people,card.ids,ids=>{card.ids=ids;update()},current.group);
    };
    el.pmAdd=()=>{
      const previous=current.container.lastElementChild;
      const time=previous&&$('[name=time]',previous).value;
      addCard(current.container,time||localTime(Date.now()),current.isGroup);
      update();
      body.scrollTop=body.scrollHeight;
    };
    el.pmDelete=card=>{card.remove();update()};
    el.submit=()=>{
      if(!ready())return el.pmGroup();
      try{
        const rows=readCards(cards());
        showPreview(current.group,rows);
      }catch(err){toast(err.message)}
    };
    el.pmMode('private');
  }

  function showPreview(group,rows){
    let plan=planParentMessages(group,rows);
    const el=screen(group?'群聊预览':'私聊预览','pm-preview','pmRegenerate','重新生成','确认插入');
    const body=$('.page-body',el),submit=$('[data-do=submit]',el);
    $('.pm-action',el).hidden=!rows.some(row=>row.random||row.shuffle&&row.ids.length>1);
    function draw(){
      const {threads,senders,count}=plan;
      submit.textContent='确认插入（'+count+'）';
      const totals=senders.size+' 位家长 · '+count+' 条消息';
      body.innerHTML=group?
        `<div class="pm-summary">${chatAvatar(group)}<div class="grow"><b class="cut">${esc(titleOf(group))}</b><small>${totals}</small></div></div>`:
        `<div class="pm-count">${threads.length} 个独立私聊 · ${count} 条消息</div>`;
      const speakers=new Map(Array.from(senders.values(),p=>[p.id,p]));
      let threadIndex=0,offset=0,section;
      el.pmMore=()=>{
        $('.pm-more',body)?.remove();
        let limit=historyPageSize;
        while(threadIndex<threads.length&&limit>0){
          const {next,positions}=threads[threadIndex];
          if(!offset){
            section=document.createElement('section');
            section.className=group?'pm-timeline':'pm-private';
            if(!group)section.innerHTML=`<div class="pm-to"><strong class="cut">${esc(titleOf(next))}</strong> → 我</div>`;
            body.append(section);
          }
          let html='';
          while(offset<positions.length&&limit>0){
            const i=positions[offset++],m=next.msgs[i];
            html+=messageHTML(m,i,next,speakers.get(m.from));
            limit--;
          }
          section.insertAdjacentHTML('beforeend',html);
          if(offset===positions.length){threadIndex++;offset=0}
        }
        if(threadIndex<threads.length)body.insertAdjacentHTML('beforeend',btn('pmMore','加载更多','pm-more blue'));
      };
      body.scrollTop=0;
      el.pmMore();
      body.onscroll=()=>{
        if(threadIndex<threads.length&&body.scrollHeight-body.clientHeight-body.scrollTop<350)el.pmMore();
      };
    }
    el.pmRegenerate=()=>{
      try{plan=planParentMessages(group,rows);draw()}
      catch(err){toast(err.message)}
    };
    el.submit=async()=>{
      if(el.savingBatch)return;
      el.savingBatch=true;
      $('.surface',el).inert=true;
      submit.textContent='正在插入…';
      try{
        if(!await saveParentMessages(plan))return toast('会话已变化，请返回重新预览');
      }catch{
        return toast('本次插入未保存，请检查设备可用空间后重试');
      }finally{
        el.savingBatch=false;
        $('.surface',el).inert=false;
        submit.textContent='确认插入（'+plan.count+'）';
      }
      popAll();
      activeFilter='all';
      tab=0;
      exitChat();
      $('.chats',rail).scrollTop=0;
      toast('已插入 '+plan.count+' 条消息');
    };
    draw();
  }

  Object.assign(actions,{
    parentMessages:composer,
    pmMode:key=>topLayer().pmMode(key),
    pmGroup:()=>topLayer().pmGroup(),
    pmGroupChoice:key=>topLayer().choose(key),
    pmSenders:(_,button)=>topLayer().pmSenders(button.closest('article')),
    pmDelete:(_,button)=>topLayer().pmDelete(button.closest('article')),
    pmAdd:()=>topLayer().pmAdd(),
    pmRegenerate:()=>topLayer().pmRegenerate(),
    pmMore:()=>topLayer().pmMore()
  });
})();
