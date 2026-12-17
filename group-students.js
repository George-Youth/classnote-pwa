'use strict';

(() => {
  const tabs=['学情数据','课后作业','APP学习任务','任务统计','设置'];
  const template='#昵称##身份#您好，#当前老师姓名#邀请您进入班级群啦，请关注群内消息哦';
  const profile='<svg aria-hidden="true" viewBox="0 0 24 24" width="20" height="20" fill="currentColor"><path d="M1 23v-1.4c0-1.3.6-2 2.2-2.6l5-2.2c1.3-.6 1.7-2.4 1.1-3.6C8.1 11.2 7.6 9.8 7.6 7V5.5a4.4 4.4 0 0 1 8.8 0V7c0 2.8-.5 4.2-1.7 6.2-.6 1.2-.2 3 1.1 3.6l5 2.2c1.6.6 2.2 1.3 2.2 2.6V23Z"/></svg>';
  const glyph=(path,size)=>`<svg aria-hidden="true" viewBox="0 0 24 24" width="${size}" height="${size}" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round">${path}</svg>`;
  const question=glyph('<circle cx="12" cy="12" r="10"/><path d="M9.2 9.3a2.8 2.8 0 1 1 4.4 2.3q-1.6 1-1.6 2.2M12 17.2v.2"/>',12);
  const refreshIcon=glyph('<path d="M21 12a9 9 0 0 0-16.9-4.4H8M3 12a9 9 0 0 0 16.9 4.4H16"/>',15);
  const pen=glyph('<path d="M13 3H5a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-8M12 12l9-9"/>',15);
  const help=(key,label)=>btn('groupStudentHelp',question,'gs-help',label+'说明',key);
  const switchButton=(key,text,on)=>btn('groupStudentToggle',`<span class="switch${on?' on':''}"></span>`,'gs-toggle',text,key);
  const normalize=text=>text.normalize('NFKC').trim().toLowerCase();
  const validPrefix=value=>!!value?.trim().replace(/_+$/,'');

  function studentCard({s,note,className},joined){
    const field=(label,value)=>`<span class="gs-field"><span>${label}</span><span>${esc(value||'—')}</span></span>`;
    const details=btn('viewGroupStudent',`<span class="gs-person">${avatar(s)}
      <span class="grow"><strong>${esc(s.name)}</strong><small>${esc(s.code)}</small></span>
      <span class="gs-role">${esc(s.role)}</span>${icon('next',16)}</span>
      ${field('群发昵称',studentNickname(s))}${field('所在班级',className)}
      ${field('备注名',note)}`,'gs-view','',s.id);
    const invite=joined?'':btn('inviteGroupStudent','邀请进群','gs-one','邀请'+s.name+'进群',s.id);
    return `<div class="gs-card">${details}${invite}</div>`;
  }

  function studentList(c,joined){
    const parent=topLayer();
    const el=page(joined?'已进群':'未进群','',null,'','group-student-list');
    const body=$('.page-body',el);
    el.closed=()=>parent?.draw?.();
    body.insertAdjacentHTML('beforebegin',`<div class="search-wrap">
      <label class="search">${icon('search',18)}
        <input type="search" aria-label="搜索${joined?'已':'未'}进群学员" placeholder="搜索姓名、昵称、学号、备注或班级">
      </label></div><div class="gs-count"><span></span>
        ${joined?'':btn('inviteAllGroupStudents','全部邀请进群','gs-all')}</div>`);
    const input=$('input',el);
    const inviteAll=$('.gs-all',el);
    const batch=40;
    let index=[],matches=[],shown=0,busy=false;
    el.more=(count=batch)=>{
      $('.gs-more',body)?.remove();
      const end=Math.min(shown+count,matches.length);
      const cards=matches.slice(shown,end).map(item=>studentCard(item,joined)).join('');
      shown=end;
      body.insertAdjacentHTML('beforeend',cards+(shown<matches.length?
        btn('moreGroupStudents','继续加载（'+shown+'/'+matches.length+'）','gs-more'):''));
    };
    function filter(reset){
      const scroll=reset?0:body.scrollTop;
      const terms=normalize(input.value).split(/\s+/);
      matches=index.filter(item=>terms.every(term=>item.text.includes(term)));
      $('.gs-count span',el).textContent='共 '+matches.length+' 位学员';
      const none=joined?'暂无已进群学员':classById(c.classId)?'暂无未进群学员':'群聊尚未绑定班级';
      body.innerHTML=matches.length?'':empty(index.length?'没有找到学员':none,'person');
      const end=reset?batch:Math.max(batch,shown);
      shown=0;
      el.more(end);
      body.scrollTop=scroll;
    }
    el.draw=()=>{
      const active=new Map(c.members.filter(p=>!p.removed).map(p=>[p.contactId,p]));
      const classes=new Map(state.classes.map(record=>[record.id,classLabel(record)]));
      const list=joined?groupStudents(c):missingClassStudents(c);
      index=list.map(s=>{
        const p=active.get(s.id);
        const note=(p?.customized&&p.note)||s.note;
        const className=classes.get(s.classId)||'未绑定';
        const text=normalize([s.name,s.code,s.role,s.nickname,note,className,identityRemark(s)].join(' '));
        return {s,note,className,text};
      });
      if(inviteAll){
        inviteAll.hidden=!index.length;
        inviteAll.textContent='全部邀请进群（'+index.length+'）';
      }
      filter(false);
    };
    el.invite=async key=>{
      if(joined||busy)return;
      const missing=missingClassStudents(c);
      const selected=key?missing.filter(s=>s.id===key):missing;
      if(!selected.length)return el.draw();
      busy=true;
      inviteAll.disabled=true;
      body.inert=true;
      input.disabled=true;
      try{
        if(await inviteClassStudents(c,selected)){
          if(layers.contains(parent))parent.draw();
          if(layers.contains(el))el.draw();
        }
      }finally{
        busy=false;
        inviteAll.disabled=false;
        body.inert=false;
        input.disabled=false;
      }
    };
    input.oninput=()=>filter(true);
    body.onscroll=()=>{
      if(shown<matches.length&&body.scrollHeight-body.scrollTop-body.clientHeight<360)el.more();
    };
    el.draw();
  }

  function editPrefix(c,students,save){
    const sheet=layer(`<div class="gs-sheet-head"><h3>群内学员备注名</h3>${ib('pop','close','取消','',22)}</div>
      <label class="gs-form"><span>学员备注</span>
        <input name="remarkPrefix" value="${esc(c.remarkPrefix)}" maxlength="64" autocomplete="off"
          placeholder="请输入备注名前缀" enterkeyhint="done"></label>
      <div class="gs-example" aria-live="polite"></div>
      ${btn('submit','确定','gs-submit')}`,'sheet gs-prefix-editor');
    const input=$('input',sheet),submit=$('.gs-submit',sheet),hint=$('.gs-example',sheet);
    const surface=$('.surface',sheet);
    surface.setAttribute('role','dialog');
    surface.setAttribute('aria-label','群内学员备注名');
    input.oninput=()=>{
      const prefix=input.value.trim();
      submit.disabled=!validPrefix(prefix);
      const example=!submit.disabled&&students.length?studentRemarkWithPrefix(students[0],prefix,c):'';
      hint.textContent=example?'示例　'+example+'\n点“确定”只保存设置。点刷新图标后，群内全部 '+students.length+' 位学员将使用新前缀，替换旧的批量前缀。':'';
    };
    submit.disabled=!validPrefix(input.value);
    sheet.submit=async()=>{
      if(submit.disabled||!validPrefix(input.value))return;
      submit.disabled=true;
      try{
        if(await save('remarkPrefix',input.value.trim())&&topLayer()===sheet)pop();
      }finally{submit.disabled=!validPrefix(input.value)}
    };
    input.onkeydown=e=>{
      if(e.key==='Enter'&&!e.isComposing)sheet.submit();
    };
  }

  function settingsMarkup(c){
    const invite=c.inviteTemplateEnabled!==false;
    return `<div class="gs-setting">
        <strong>群内学员备注名设置</strong>${help('prefix','备注名')}
        ${btn('refreshGroupRemarks',refreshIcon,'gs-refresh','刷新群内学员备注名')}
        ${btn('editGroupRemarkPrefix','修改','gs-change')}
      </div>
      <span class="gs-prefix">${esc(c.remarkPrefix||'未设置')}</span>
      <div class="gs-setting gs-invite">
        <strong>邀请进群提示语</strong>${help('invite','提示语')}
        ${switchButton('inviteTemplateEnabled','邀请进群提示语',invite)}
      </div>
      ${invite?btn('editGroupStudentText',`<span>${esc(c.inviteTemplate??template)}</span>${pen}`,
        'gs-message','编辑邀请进群提示语','inviteTemplate'):''}
      <div class="gs-setting gs-auto">
        <strong>自动邀请已绑定学员进群</strong>${help('auto','自动邀请')}
        ${switchButton('autoInviteStudents','自动邀请已绑定学员进群',!!c.autoInviteStudents)}
      </div>
      <div class="gs-setting"><strong>群公告设置</strong>
        ${btn('editGroupStudentText','编辑','gs-change','','announcement')}
      </div>
      <div class="${c.announcement?'gs-announcement':'gs-none'}">${esc(c.announcement||'暂无群公告')}</div>`;
  }

  window.groupStudentInfo=function(c){
    if(!c?.group)return;
    const parent=topLayer();
    const el=layer(`<header>${ib('pop','close','关闭学员信息','',21)}<strong>学员信息</strong>
      ${btn('groupStudentList',profile,'ib','群内学员')}</header>
      <div class="page-body">
        <section class="gs-summary">
          <div class="gs-title">${btn('foldGroupStudents','','gs-name')}
            ${ib('groupStudentMenu','more','更多','',20)}
            ${btn('foldGroupStudents',glyph('<path d="m4 16 8-8 8 8"/>',17),'gs-fold','折叠群内统计')}
          </div>
          <div class="gs-stats"></div>
        </section>
        <div class="gs-tabs" role="tablist">${tabs.map((label,i)=>btn('groupStudentTab',label,'','',i)).join('')}</div>
        <section class="gs-content" role="tabpanel"></section>
      </div>`,'page group-students-page',()=>parent?.draw?.());
    const strip=$('.gs-tabs',el),content=$('.gs-content',el),stats=$('.gs-stats',el);
    const buttons=all('button',strip);
    const last=tabs.length-1;
    let students=[],active=last,busy=false;
    function status(){
      for(const button of all('.gs-content button,.gs-summary button,header [data-do=groupStudentList]',el))button.disabled=busy;
      const refresh=$('.gs-refresh',el);
      if(refresh)refresh.disabled=busy||!students.length||!validPrefix(c.remarkPrefix);
      for(const button of all('.gs-toggle',el)){
        button.setAttribute('role','switch');
        button.setAttribute('aria-checked',String(!!$('.switch.on',button)));
      }
    }
    function drawTab(){
      buttons.forEach((button,index)=>{
        button.setAttribute('role','tab');
        button.setAttribute('aria-selected',String(index===active));
      });
      content.innerHTML=active===last?settingsMarkup(c):empty('暂无'+tabs[active],'doc');
      status();
    }
    el.draw=()=>{
      const body=$('.page-body',el),scroll=body.scrollTop;
      students=groupStudents(c);
      const record=classById(c.classId);
      const missing=missingClassStudents(c).length;
      const total=students.length+missing;
      const progress=total?100*students.length/total:0;
      $('.gs-name',el).textContent=c.name;
      const binding=btn('bindStudentGroup','<span>绑定班级</span><span class="grow">'+
        classLabelHTML(classLabel(record))+'</span>'+icon('next',15),'gs-class');
      stats.innerHTML=`${binding}<p>学员总数： ${total}人</p>
        <div class="gs-bar" role="progressbar" aria-label="已进群比例" aria-valuenow="${Math.round(progress)}">
          <span style="width:${progress}%"></span>
        </div>
        <div class="gs-stats-links">
          ${btn('groupStudentList','已进群（'+students.length+'）'+icon('next',16),'','','joined')}
          ${btn('groupStudentList','未进群（'+missing+'）'+icon('next',16),'','','missing')}
        </div>`;
      drawTab();
      body.scrollTop=scroll;
    };
    el.fold=()=>{
      stats.hidden=!stats.hidden;
      const arrow=$('.gs-fold',el);
      arrow.setAttribute('aria-label',stats.hidden?'展开群内统计':'折叠群内统计');
      arrow.setAttribute('aria-expanded',String(!stats.hidden));
    };
    el.tab=index=>{
      active=index;
      drawTab();
      buttons[index].scrollIntoView({block:'nearest',inline:'nearest'});
    };
    async function update(write){
      if(busy)return false;
      busy=true;
      status();
      try{
        return await write();
      }finally{
        busy=false;
        if(layers.contains(el))el.draw();
        else if(layers.contains(parent))parent.draw?.();
      }
    }
    function save(key,value){
      return update(async()=>{
        const before=c[key];
        if(value===before)return true;
        c[key]=value;
        let saved=false;
        try{
          saved=await persist();
          return saved;
        }finally{
          if(!saved){
            if(before===undefined)delete c[key];
            else c[key]=before;
          }
        }
      });
    }
    el.toggle=key=>key==='autoInviteStudents'
      ?update(()=>setClassAutoInvite(c,!c.autoInviteStudents))
      :save('inviteTemplateEnabled',c.inviteTemplateEnabled===false);
    el.editPrefix=()=>editPrefix(c,students,save);
    el.apply=async()=>{
      const prefix=c.remarkPrefix?.trim();
      if(!validPrefix(prefix)||!students.length)return;
      const n=await update(()=>applyGroupPrefix(c,prefix));
      if(n)toast('已更新 '+n+' 位学员的备注');
    };
    el.editText=key=>{
      const invite=key==='inviteTemplate';
      const title=invite?'邀请进群提示语':'群公告';
      const initial=invite?c[key]??template:c[key];
      const dlg=dialog(title,`<textarea rows="6" aria-label="${title}" maxlength="3000">${esc(initial)}</textarea>`,async()=>{
        const text=$('textarea',dlg).value.trim();
        if(invite&&!text)return toast('请输入邀请提示语');
        if(await save(key,text)&&topLayer()===dlg)pop();
      },'保存');
      $('textarea',dlg).focus();
    };
    el.help=key=>{
      let title,text;
      if(key==='prefix'){
        title='群内学员备注名';
        text='点“确定”只保存前缀。点刷新图标后，群内全部 '+students.length+' 位学员的备注才会更新。\n新前缀会替换上次批量设置的前缀。已有备注时使用“新前缀_原备注”，包括默认的“姓名_身份”。没有备注时使用“新前缀_昵称_身份”。';
        if(students.length&&c.remarkPrefix)text+='\n示例　'+studentRemarkWithPrefix(students[0],c.remarkPrefix,c);
      }else{
        title=key==='invite'?'邀请进群提示语':'自动邀请已绑定学员进群';
        text=key==='invite'?'可修改本群的邀请提示语模板。模板仅保存在本机，不会发送给学员。':
          '开启后，系统会将绑定班级中尚未进群的学员加入本群。尚未绑定班级时，选择班级后生效。邀请仅在本机模拟。';
      }
      const dlg=dialog(title,`<p>${esc(text)}</p>`,pop,'知道了');
      $('[data-do=pop]',dlg).remove();
      dlg.classList.add('gs-help-dialog');
    };
    el.list=which=>studentList(c,which!=='missing');
    el.bindClass=()=>pickClass(c.classId,key=>bindGroupClass(c,key));
    el.menu=()=>menu([['book','绑定班级',el.bindClass],['copy','复制群名称',()=>copyText(c.name)]]);
    el.draw();
    strip.scrollLeft=strip.scrollWidth;
    return el;
  };

  Object.assign(actions,{
    foldGroupStudents:()=>topLayer().fold(),
    groupStudentMenu:()=>topLayer().menu(),
    bindStudentGroup:()=>topLayer().bindClass(),
    groupStudentList:which=>topLayer().list(which),
    moreGroupStudents:()=>topLayer().more(),
    inviteGroupStudent:key=>topLayer().invite(key),
    inviteAllGroupStudents:()=>topLayer().invite(),
    viewGroupStudent:key=>{
      const parent=topLayer();
      const info=studentInfo(key);
      if(info){
        const closed=info.closed;
        info.closed=()=>{closed?.();parent.draw()};
      }
    },
    groupStudentTab:index=>topLayer().tab(Number(index)),
    groupStudentHelp:key=>topLayer().help(key),
    groupStudentToggle:key=>topLayer().toggle(key),
    editGroupStudentText:key=>topLayer().editText(key),
    editGroupRemarkPrefix:()=>topLayer().editPrefix(),
    refreshGroupRemarks:()=>topLayer().apply()
  });
})();
