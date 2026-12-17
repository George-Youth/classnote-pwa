'use strict';

function enterpriseWelcome(){
  return `<section class="org-welcome">
    <svg width="96" height="80" viewBox="0 0 96 80" aria-hidden="true" fill="currentColor">
      <rect x="46" y="26" width="32" height="44" rx="5" opacity=".32"/>
      <path d="M20 70V18q0-5 5-5h25q5 0 5 5v52z" opacity=".85"/>
      <path d="M30 25h5m6 0h5M30 35h5m6 0h5M30 45h5m6 0h5M63 38h6m-6 10h6" stroke="var(--list)" stroke-width="4"/>
      <path d="M33 70V56h9v14" fill="var(--list)"/>
      <path d="M11 70h74" stroke="currentColor" stroke-width="3" stroke-linecap="round"/>
    </svg>
    <h3>暂未加入企业</h3>
    ${btn('createOrg','创建/加入企业','primary')}
  </section>`;
}

function orgSwipeRow(org,main){
  const remove=btn('deleteOrg','删除','org-delete','删除企业 '+org.name,org.id);
  return '<div class="org-swipe"><div class="org-track">'+main+remove+'</div></div>';
}

// Delegate on the layer so the drawer and the settings page can redraw their rows.
function bindOrgSwipes(el){
  let drag;
  function reveal(row,open){
    const other=$('.org-swipe.open',el);
    if(other!==row)other?.classList.remove('open');
    row?.classList.toggle('open',open);
  }
  el.addEventListener('pointerdown',e=>{
    if(!e.isPrimary||e.button!==0||topLayer()!==el)return;
    const row=e.target.closest('.org-swipe');
    const open=!!row?.classList.contains('open');
    reveal(row,open);
    drag=row?{id:e.pointerId,row,open,x:e.clientX,y:e.clientY,width:$('.org-delete',row).offsetWidth}:null;
  });
  el.addEventListener('pointermove',e=>{
    if(!drag||drag.id!==e.pointerId)return;
    const dx=drag.x-e.clientX,dy=drag.y-e.clientY;
    if(!drag.moving){
      if(Math.max(Math.abs(dx),Math.abs(dy))<7)return;
      if(Math.abs(dx)<Math.abs(dy)*1.2){drag=null;return}
      // Delay pointer capture until a horizontal swipe is clear. A tap must
      // still reach the original button, and a vertical drag scrolls the list.
      drag.moving=true;
      drag.row.setPointerCapture(e.pointerId);
      drag.row.classList.add('dragging');
    }
    const offset=Math.max(0,Math.min(drag.width,(drag.open?drag.width:0)+dx));
    drag.row.style.setProperty('--org-offset',-offset+'px');
  });
  function finish(e,cancelled){
    if(!drag||drag.id!==e.pointerId)return;
    const {row,x,y,moving,open,width}=drag;
    drag=null;
    const dx=x-e.clientX;
    if(!moving&&(cancelled||Math.abs(dx)<7||Math.abs(dx)<Math.abs(y-e.clientY)*1.2)){
      // Some Android WebViews omit the click immediately after a touch swipe.
      // Handle an unambiguous tap on the exposed row once, then suppress any
      // following synthetic click so it cannot land on the confirmation dialog.
      if(!cancelled&&open&&e.pointerType==='touch'&&Math.hypot(dx,y-e.clientY)<7&&topLayer()===el){
        const button=e.target.closest('button');
        if(button&&row.contains(button)){
          button.click();
          heldUntil=Date.now()+350;
        }
      }
      return;
    }
    row.classList.remove('dragging');
    row.style.removeProperty('--org-offset');
    if(!cancelled)reveal(row,open?dx>-width*.4:dx>width*.4);
    heldUntil=Date.now()+350;
  }
  el.addEventListener('pointerup',e=>finish(e,false));
  el.addEventListener('pointercancel',e=>finish(e,true));
  el.addEventListener('lostpointercapture',e=>{
    if(drag?.row===e.target)finish(e,true);
  });
  el.addEventListener('click',e=>{
    if(Date.now()<heldUntil)return;
    const row=e.target.closest('.org-swipe.open');
    if(!row)return;
    reveal(row,false);
    if(!e.target.closest('.org-delete'))e.stopPropagation();
  });
  el.addEventListener('keydown',e=>{
    const row=e.target.closest('.org-swipe');
    if(!row||!['ArrowLeft','ArrowRight'].includes(e.key))return;
    e.preventDefault();
    const open=e.key==='ArrowLeft';
    reveal(row,open);
    $(open?'.org-delete':'button',row).focus({preventScroll:true});
  });
}

(() => {
  const findOrg = key => enterpriseList().find(org => org.id === key);
  const validName = name => name && name === name.trim() && name.length <= 40 &&
    /[^\s\u200b-\u200f]/.test(name) && !/[\x00-\x1f\x7f-\x9f\u202a-\u202e\u2066-\u2069]/.test(name);

  let saving = false;
  async function activate(org) {
    if (saving || !org) return;
    saving = true;
    try { await activateEnterprise(org); }
    finally { saving = false; }
  }

  function editOrg(create) {
    const title = create ? '创建企业' : '修改企业名称';
    const dlg = dialog(title,
      '<input name="org" maxlength="40" aria-label="企业名称" placeholder="填写企业名称" autocomplete="off">' +
      (create && state.orgId ? '<p>创建后将切换到新的会话空间，原有会话会保留。</p>' : ''),
      async () => {
        if (saving) return;
        const name = input.value.trim();
        if (!name) return toast('请填写企业名称');
        if (!validName(name)) return toast('请填写 40 个字符以内的有效企业名称');
        if (create) return activate({id:id(), name});
        saving = true;
        try {
          if (name !== state.org && !await renameEnterprise(name)) return;
          if (topLayer() === dlg) pop();
          for (const parent of all('.drawer, .biz-page, .org-page, .contact-detail', layers)) parent.draw?.();
        } finally { saving = false; }
      }, create ? '创建' : '保存', false, create ? 'sheet org-create' : '');
    const input = $('input', dlg);
    if (!create) input.value = state.org;
    input.onkeydown = event => {
      if (event.key === 'Enter' && !event.isComposing) dlg.submit();
    };
    input.focus({preventScroll:true});
    input.select();
  }

  function confirmDeleteOrg(key) {
    const org = findOrg(key);
    if (!org || saving) return;
    const current = key === state.orgId;
    const next = current && state.otherOrgs[0];
    const after = next ? `删除后将切换至「${esc(next.name)}」。` : '';
    const dlg = dialog('删除企业',
      `<p>确定删除「${esc(org.name)}」吗？</p>
       <p>该企业在本机的会话、附件、通讯录和班级资料将一并删除，无法恢复。${after}</p>`,
      async () => {
        if (saving || topLayer() !== dlg) return;
        if (pendingUploads) return toast('附件正在保存，请稍后删除');
        saving = true;
        try {
          if (!await deleteEnterprise(key)) return toast('删除失败，企业数据已保留，请稍后重试');
          if (current) {
            popAll();
            activeFilter = 'all';
            tab = 0;
            exitChat();
            $('.chats',rail).scrollTop = 0;
          } else {
            if (topLayer() === dlg) pop();
            for (const parent of all('.drawer, .org-page', layers)) parent.draw?.();
          }
          toast(next ? `已切换至「${next.name}」` : '已删除企业');
        } finally { saving = false; }
      }, '删除', true);
  }

  function organizations() {
    const el = prefsPage('我的企业', '', 'org-page');
    const body = $('.page-body', el);
    bindOrgSwipes(el);
    el.draw = () => {
      const scroll = body.scrollTop;
      const orgs = enterpriseList();
      const list = orgs.map(org => {
        const current = org.id === state.orgId;
        const title = (current ? icon('check',19) : '') + esc(org.name);
        return orgSwipeRow(org, row(current ? 'drawerOrg' : 'switchOrg', title, current ? '修改名称' : '切换',
          org.id, current ? 'current' : ''));
      }).join('');
      body.innerHTML = '<div class="block org-links">' +
        row('createOrg', icon('add',21) + '创建/加入企业') +
        '</div><h4>本机企业（' + orgs.length + '）</h4><div class="block">' + list + '</div>' +
        '<p class="hint">'+(orgs.length?'每个企业都有独立的会话空间，左滑可删除企业。':'暂无企业，创建企业后即可使用。')+'</p>';
      body.scrollTop = scroll;
    };
    el.draw();
  }

  Object.assign(actions, {
    organizations,
    deleteOrg: confirmDeleteOrg,
    createOrg: () => editOrg(true),
    drawerOrg: () => editOrg(false),
    switchOrg: key => activate(findOrg(key))
  });
})();
