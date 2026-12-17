'use strict';

// The tools are local display preferences. No mini-app contacts an external service.
(() => {
  const green='#24b657', amber='#f9b821';
  const line=d=>`<path d="${d}" fill="none" stroke="var(--tool-bg)" stroke-width="1.6" stroke-linecap="round"/>`;
  const symbols={
    recap:`<path fill="${green}" d="M1 4Q1 2 3 3L11 7L11.6 10.5L7 12L11.6 13.4L11 18L6 21Q4 22 4 20ZM23 4Q23 2 21 3L13 7L12.4 10.5L17 12L12.4 13.4L13 18L18 21Q20 22 20 20Z"/>`,
    transfer:`<circle fill="${green}" cx="12" cy="12" r="10.5"/>${line('M17 9.5H7L9 7.5M7 14.5H17L15 16.5')}`,
    pay:`<path fill="${green}" d="M2.5 5Q2.5 2 5 2H19Q21.5 2 21.5 5V16Q21.5 19 12 23Q2.5 19 2.5 16Z"/>${line('M8 7L12 11L16 7M8 11H16M9 14H15M12 11V18')}`,
    student:`<path fill="${green}" d="M0 23V21Q0 19 3 18L7 16Q10 14 8 11Q6 9 6.5 5A4.7 4.7 0 0 1 16 6Q16 9 14.5 11Q13 14 16 16L20 18Q23 19 23 21V23Z"/><path stroke="${green}" stroke-width="1.8" stroke-linecap="round" d="M20 8H23M18 12H23M20 16H23"/>`,
    reply:`<path fill="${amber}" d="M0 12A12 12 0 1 1 12 24H2Q0 24 0 22Z"/>${line('M7.5 10H16M7.5 15H13')}`,
    service:`<path fill="${amber}" d="M2 22L3.5 17A11 10.5 0 1 1 7 20Z"/><path fill="var(--tool-bg)" d="M8 14H16Q12 20 8 14Z"/>`,
    homework:`<rect x="3" y="1.5" width="18" height="21" rx=".9" fill="${amber}"/>${line('M7 7H14M7 11H11M12.5 16.5L14 18L18 13.8')}`,
    attendance:`<rect x="1.5" y="4" width="21" height="17" rx="1" fill="${amber}"/><path d="M7 3V5M17 3V5" stroke="${amber}" stroke-width="1.8" stroke-linecap="round"/>${line('M9 12L11.5 14.5L16.5 9.5')}`,
    live:'<path fill="#68a8ec" d="M0 0H24V24H0Z"/><text x="12" y="15.5" text-anchor="middle" font-family="sans-serif" font-weight="bold" font-size="8.5" fill="white">LIVE</text>',
    catalog:`<rect x="3" y="1.5" width="18" height="21" rx="2" fill="${amber}"/><path fill="var(--tool-bg)" d="M9 10L6.5 7Q6 4 9 6Q12 4 11.5 7Z"/>${line('M7 13H16M7 17H12')}`,
    puzzle:'<circle cx="12" cy="12" r="12" fill="#fff"/><path fill="#db433a" d="M4 5H10V11H4Z"/><path fill="#ffa623" d="M7 1H15V8H7Z"/><path fill="#65bdd3" d="M13 5H19V12H13Z"/><path fill="#848794" d="M11 11H17V16L11 17Z"/><path fill="#be4388" d="M13 10H17V13H13Z"/><path fill="#ea5925" d="M10 18L14 19V23L10 22Z"/>',
    flash:'<circle cx="12" cy="12" r="12" fill="#ec111a"/><path fill="#fff" d="M2 18L9 5L13 11L21 4L13 21L9 15L4 21Z"/>',
    tick:'<path fill="#118dfc" d="M4 2H20L22 4V18L20 20H14L10 23V20H4L2 18V4Z"/><path d="M8 11L11 14L17 8" stroke="#fff" stroke-width="1.7" fill="none"/>'
  };
  function symbol(key){
    return `<svg class="mini-symbol" viewBox="0 0 24 24" aria-hidden="true">${symbols[key]||symbols.puzzle}</svg>`;
  }
  const directExtras=[{name:'服务总结',key:'recap'},{name:'客户转账',key:'transfer'}];
  const block=(key,names)=>names.split(' ').map(name=>({key,name}));
  const defaults=[
    {name:'发起收款',key:'pay',off:true},{name:'学员详情',key:'student'},
    {name:'快捷回复',key:'reply'},{name:'推荐客服',key:'service',off:true},
    {name:'班级作业',key:'homework'},{name:'课外打卡',key:'attendance'},
    {name:'上课直播',key:'live',off:true},{name:'商品图册',key:'catalog',off:true},
    ...block('puzzle','学员信息 拍照搜题 家长表扬 课后反馈 任务中心 天策画像 盘古跟进 招生助手 上传试卷 1对1反馈 天策裂变 消息模板 推荐名片'),
    ...block('flash','客户跟进 快捷话术 智能雷达 智能表单 获客活动 企业红包 商品库 小裂变SCRM 客户画像 客户订单 客户SOP'),
    ...block('tick','快捷回复 客户画像 一客一码 运营工具'),
    ...block('puzzle','云RPA 通用工具 蛋君')
  ];
  // Move only the stock student-info entry. Keep user edits and group layouts intact.
  function directItems(items){
    const visible=items.filter(item=>!item.off);
    const oldOrder=['学员详情','快捷回复','班级作业','课外打卡','学员信息'];
    if(!oldOrder.every((name,i)=>visible[i]?.name===name))return items;
    // Two fixed tools precede the editable items, so the third editable slot is fifth.
    const result=items.slice();
    const [info]=result.splice(result.indexOf(visible[4]),1);
    result.splice(result.indexOf(visible[2]),0,info);
    return result;
  }
  const directDefaults=directItems(defaults);
  function preferences(group){
    if(group)return state.tools?.group||{items:defaults};
    const saved=state.tools?.direct;
    if(!saved)return {items:directDefaults};
    // Older versions saved the group defaults even for direct chats.
    return saved.layoutVersion>=2?saved:{...saved,items:directItems(saved.items)};
  }

  function pill({key,name}){
    const content=symbol(key)+esc(name);
    if(key!=='recap')return btn('miniLaunch',content,'mini-pill','',name);
    const on=chat?.recapDot!==false;
    return `<button type="button" class="mini-pill mini-recap${on?' mini-new':''}" data-do="miniLaunch" data-val="${esc(name)}" aria-pressed="${on}">${content}</button>`;
  }

  window.miniToolbar=function(c){
    const group=c.group;
    if(!group&&isInternalChat(c))return '';
    const prefs=preferences(group);
    if(prefs.hidden)return '';
    const list=group?prefs.items:directExtras.concat(prefs.items);
    return '<div class="mini-toolbar" role="group" aria-label="聊天工具栏">'+
      list.filter(item=>!item.off).map(pill).join('')+
      btn('miniSettings',icon('edit',16)+'编辑','mini-pill','编辑聊天工具栏',group?'group':'direct')+'</div>';
  };
  actions.miniLaunch=(name,el)=>{
    if(chat&&!chat.group&&el?.classList.contains('mini-recap')){
      chat.recapDot=chat.recapDot===false;
      el.classList.toggle('mini-new',chat.recapDot);
      el.setAttribute('aria-pressed',String(chat.recapDot));
      persist();
      return;
    }
    if(chat?.group&&name==='学员信息')return groupStudentInfo(chat);
    if(chat&&!chat.group&&(name==='学员信息'||name==='学员详情')){
      if(!studentById(chat.studentId))return linkStudent(chat);
      return name==='学员信息'?studentInfo(chat.studentId):actions.studentDetail(chat.studentId);
    }
    toast(`${name}仅展示入口，未接入服务`);
  };
  actions.miniSettings=type=>toolbarSettings(type==='group');

  window.toolbarSettings=function(group){
    const prefs=preferences(group);
    let items=prefs.items.map(item=>({...item})), hidden=!!prefs.hidden, editing=false;
    const el=page('',`<section class="mini-main">
      <h2>聊天工具栏</h2>
      <p>将需要用到的应用配置到和学员的${group?'群聊':'聊天'}页面，方便使用。工具栏仅自己可见</p>
      <div class="mini-card"><div class="mini-heading">已添加的应用
        ${btn('miniAdd',icon('plus',15)+'添加','mini-add')}</div>
        <div class="mini-list"></div>
      </div>
      <div class="mini-card mini-footer"></div>
    </section>`,()=>{
      if(editing)save();
      editing=!editing;
      draw();
    },'编辑','mini-page');
    function save(){
      state.tools=state.tools||{};
      state.tools[group?'group':'direct']={items:items.map(item=>({...item})),hidden,layoutVersion:2};
      persist();
      if(chat)renderComposer();
    }
    function draw(){
      $('header [data-do="submit"]',el).textContent=editing?'完成':'编辑';
      $('.mini-list',el).innerHTML=items.map(({key,name,off},i)=>{
        const item=symbol(key)+`<span>${esc(name)}</span>`+(off?'<small>已停用</small>':'');
        const cls='mini-name'+(off?' mini-off':'');
        const movement=(dir,label,disabled)=>`<button type="button" class="mini-move ${dir}" aria-label="${label}${esc(name)}" data-step="${dir==='mini-up'?-1:1}"${disabled?' disabled':''}>${icon('down',19)}</button>`;
        return `<div class="mini-entry" data-index="${i}">${editing?
          btn('miniEdit',item,cls,'编辑'+name,i)+
          btn('miniToggle',off?'启用':'停用','mini-status', (off?'启用':'停用')+name,i)+
          movement('mini-up','上移',i===0)+movement('mini-down','下移',i===items.length-1):
          btn('miniLaunch',item,cls,'',name)}</div>`;
      }).join('');
      $('.mini-footer',el).innerHTML=row('miniVisibility','工具栏设置',hidden?'已关闭':group?'仅在学员群聊显示':'仅在微信学员聊天显示');
    }
    function edit(i){
      const old=items[i];
      const picker=dialog(old?'编辑应用':'添加应用',
        `<input aria-label="应用名称" placeholder="应用名称" maxlength="16" value="${esc(old?.name)}">
          <div class="mini-picker">${Object.keys(symbols).filter(key=>!['recap','transfer'].includes(key)).map(key=>
            `<button class="mini-option" type="button" aria-label="${esc(defaults.find(item=>item.key===key).name)}图标" data-symbol="${key}" aria-pressed="${key===(old?.key||'student')}">${symbol(key)}</button>`).join('')}</div>
          ${old?btn('miniRemove','移除应用','danger'):''}`,
        ()=>{
          const name=$('input',picker).value.trim();
          if(!name)return toast('请填写应用名称');
          const key=$('[aria-pressed="true"]',picker).dataset.symbol;
          if(old)items[i]={...old,key,name};
          else items.unshift({key,name});
          pop();
          if(!editing)save();
          draw();
        });
      $('.mini-picker',picker).onclick=e=>{
        const node=e.target.closest('.mini-option');
        if(!node)return;
        $('[aria-pressed="true"]',picker).setAttribute('aria-pressed','false');
        node.setAttribute('aria-pressed','true');
      };
      picker.removeTool=()=>{items.splice(i,1);pop();draw()};
      $('input',picker).focus();
    }
    el.toolAction=(action,i)=>{
      if(action==='miniEdit'||action==='miniAdd')return edit(i);
      if(action==='miniToggle')items[i].off=!items[i].off;
      if(action==='miniVisibility'){
        return menu([
          ['check',group?'仅在学员群聊显示':'仅在微信学员聊天显示',()=>{hidden=false;if(!editing)save();draw()}],
          ['minus','关闭工具栏',()=>{hidden=true;if(!editing)save();draw()}]
        ],'工具栏设置');
      }
      draw();
    };
    $('.mini-list',el).onclick=e=>{
      const move=e.target.closest('[data-step]');
      if(!move||move.disabled)return;
      const i=Number(move.closest('[data-index]').dataset.index),j=i+Number(move.dataset.step);
      [items[i],items[j]]=[items[j],items[i]];
      draw();
      $(`[data-index="${j}"]`,el).scrollIntoView({block:'nearest'});
    };
    draw();
  };
  for(const action of ['miniEdit','miniToggle','miniAdd','miniVisibility']){
    actions[action]=i=>topLayer().toolAction(action,i);
  }
  actions.miniRemove=()=>topLayer().removeTool();
})();
