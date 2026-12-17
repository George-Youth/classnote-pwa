'use strict';

(() => {
  const building='M4.6 11q0-1 .9-1.8L9.4 5.7q1-.8 1 .6v11.8a1.2 1.2 0 0 1-1.2 1.2H5.8a1.2 1.2 0 0 1-1.2-1.2ZM13.6 10.2q0-1.1 1-.6l4 2q.8.4.8 1.4v5a1.2 1.2 0 0 1-1.2 1.2h-3.4a1.2 1.2 0 0 1-1.2-1.2Z';
  const art={
    card:'<rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><path d="M14 16v-.5q0-1.5 1.5-1.5h2M21 14v2M14 19v2M16.5 21h3Q21 21 21 19.5v-.2"/><path d="M6.5 6.5h.01M17.5 6.5h.01M6.5 17.5h.01M17.5 17.5h.01" stroke-width="2.2"/>',
    more:'<path d="M1.8 3.4h6.8l7 11.5-3.5 5.7zM13.7 3.4h8.5L18 10.5Z"/>',
    organization:`<path d="${building}"/>`,
    mark:`<path d="${building}" fill="#3e8efa" stroke="none"/>`,
    gear:'<circle cx="12" cy="12" r="2.9"/>'+Array.from({length:8},(_,n)=>
      `<path transform="rotate(${n*45} 12 12)" d="M8.92 4.56q1.26-.52 1.42-1.56l.12-.65q.1-.6.8-.6h1.48q.7 0 .8.6l.12.65q.16 1.04 1.42 1.56"/>`).join(''),
    emblem:'<circle cx="12" cy="12" r="12" fill="#ed8826" stroke="none"/><path d="M12 12C8 5.4 4 3 7.1 13c2 6.5 2.8 4.5 4.9-1C16 5.4 20 3 16.9 13c-2 6.5-2.8 4.5-4.9-1Z" stroke="#fff" stroke-width="1.3"/>',
    favorites:'<g stroke="none"><path fill="#bf900d" d="M2.6 5.7 10.5 1q1.5-.9 3 0l7.9 4.7L12 11Z"/><path fill="#ffc116" d="M1.7 7.2l9.4 5.4v10.7l-8-4.6q-1.4-.8-1.4-2.6Z"/><path fill="#db722b" d="m22.3 7.2-9.4 5.4v10.7l8-4.6q1.4-.8 1.4-2.6Z"/></g>',
    packet:'<g stroke="none"><path fill="#d9732d" d="M2.6 5q0-4 3.1-4h12.6q3.1 0 3.1 4-9.4 10.2-18.8 0"/><path fill="#ff655d" d="M2.6 7.6q9.4 8.4 18.8 0V20q0 3-3 3H5.6q-3 0-3-3Z"/></g>',
    commute:'<path fill="#d9732d" stroke="none" d="M12 .5a9 9 0 0 1 9 9q0 6.6-7.8 13.4-1.2 1.2-2.4 0Q3 16.1 3 9.5a9 9 0 0 1 9-9"/><path d="M12 5v4.6l2.6 2.6" stroke="var(--paper)" stroke-width="1.8"/>'
  };
  function glyph(key,size=20){
    return `<svg aria-hidden="true" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round" stroke-linecap="round">${art[key]}</svg>`;
  }
  const clipped=text=>`<span class="cut">${esc(text)}</span>`;
  function editValue(target,key,label,limit){
    const value=target[key];
    const dlg=dialog(label,`<input name="${key}" aria-label="${label}" maxlength="${limit}" placeholder="填写${label}" value="${esc(value)}">`,()=>{
      const next=input.value.trim();
      if(!next)return toast('请填写'+label);
      target[key]=next;
      pop();
      if(target===state.me)refresh();else persist();
      topLayer()?.draw?.();
    },'保存');
    const input=$('input',dlg);
    input.onkeydown=e=>{if(e.key==='Enter'&&!e.isComposing)dlg.submit()};
    input.focus();
    input.select();
  }
  function showProfile(){
    const parent=topLayer();
    const el=layer(`${btn('pop',icon('down',26),'biz-close','收起个人资料')}<div class="biz-scroll"></div>`,
      'biz-page',()=>parent?.draw?.());
    const tile=(action,key,text)=>btn(action,glyph(key,28)+text,'biz-tile','',text);
    el.draw=()=>{
      const signature=workSignature(ME);
      $('.biz-scroll',el).innerHTML=`<section class="biz-panel">
        <div class="biz-top">
          ${state.orgId?btn('drawerOrg',clipped(state.org)+verifiedIcon(),'biz-org','编辑企业名称'):
            btn('createOrg','创建/加入企业','biz-org blue')}
          ${btn('changeAvatar',avatar(state.me),'biz-photo','修改头像')}
        </div>
        ${btn('drawerNickname',clipped(state.me.name)+glyph('emblem',16),'biz-name','修改昵称')}
        ${btn('drawerSignature',(state.signatureEmoji?'':icon('signature',24))+`<span>${esc(signature||'添加工作签名…')}</span>`,
          'biz-signature'+(signature?'':' blank'),'编辑工作签名')}
      </section><div class="biz-links">
        ${tile('favorites','favorites','收藏')}${tile('shortcut','packet','红包')}${tile('shortcut','commute','通勤')}
      </div>`;
    };
    el.changeAvatar=()=>chooseAvatar(state.me.avatar,value=>{
      state.me.avatar=value;
      refresh();
      el.draw();
    });
    el.draw();
  }

  window.myPage=function(){
    const el=layer('<div class="drawer-inner"></div>', 'drawer',()=>document.body.classList.remove('drawer-open'));
    const surface=$('.drawer-inner',el);
    bindOrgSwipes(el);
    el.draw=()=>{
      const name=clipped(state.me.name)+icon('next',16);
      const orgName=state.orgId?'<small>'+clipped(state.org)+verifiedIcon(12)+'</small>':'';
      const scroll=$('.drawer-org-list',surface)?.scrollTop||0;
      const orgs=enterpriseList().slice().sort((a,b)=>Number(b.id===state.orgId)-Number(a.id===state.orgId));
      const companies=orgs.map(item=>{
        const current=item.id===state.orgId;
        const content='<i>'+glyph('mark',23)+'</i>'+clipped(item.name)+(current?icon('check',22):'');
        return orgSwipeRow(item,btn(current?'drawerOrg':'switchOrg',content,'drawer-org'+(current?' current':''),
          (current?'当前企业，点击改名 ':'切换到 ')+item.name,item.id));
      }).join('');
      surface.innerHTML=`<div class="drawer-head">
        ${btn('self',avatar(state.me)+`<span class="drawer-details"><b>${name}</b>${orgName}</span>`,'drawer-user','个人资料')}
        ${btn('shortcut','<i></i>智能助理','drawer-assist','','智能助理')}
      </div>
      ${btn('bizCard',glyph('card')+'我的名片','drawer-card')}
      <div class="drawer-org-list" role="group" aria-label="切换企业">${companies}</div>
      <div class="drawer-actions">
        ${btn('drawerMore',glyph('more')+'高级功能','drawer-more')}
        ${btn('createOrg',glyph('organization')+'创建/加入企业')}
        ${btn('appSettings',glyph('gear')+'设置')}
      </div>`;
      $('.drawer-org-list',surface).scrollTop=scroll;
    };
    el.draw();
    document.body.classList.add('drawer-open');
    return el;
  };

  // Wait for a horizontal intention before taking over a tap or list scroll.
  // Enterprise rows own their swipe-to-delete gesture.
  let gesture;
  document.addEventListener('pointerdown',e=>{
    if(!e.isPrimary||e.button!==0||switchingEnterprise)return;
    const el=topLayer();
    if(el){
      if(!el.matches('.drawer')||!el.contains(e.target)||e.target.closest('.org-swipe'))return;
    }else if(wide.matches||chat||chatMotion||!rail.contains(e.target))return;
    gesture={id:e.pointerId,el,open:!!el,x:e.clientX,y:e.clientY,lastX:e.clientX,time:e.timeStamp,velocity:0};
  });
  document.addEventListener('pointermove',e=>{
    const g=gesture;
    if(!g||e.pointerId!==g.id)return;
    if(g.el!==topLayer()){gesture=null;return}
    const dx=e.clientX-g.x,dy=e.clientY-g.y;
    if(!g.drag){
      if(Math.max(Math.abs(dx),Math.abs(dy))<8)return;
      if(Math.abs(dx)<Math.abs(dy)*1.3||(!g.open&&dx<0)){
        gesture=null;
        return;
      }
      cancelHold();
      g.start=navMotion.drawerProgress();
      if(!g.el)g.el=myPage();
      g.drag=navMotion.grabDrawer(g.el);
      document.body.setPointerCapture(e.pointerId);
    }
    const elapsed=e.timeStamp-g.time;
    if(elapsed>0){
      const speed=(e.clientX-g.lastX)/elapsed;
      g.velocity=elapsed>90?speed:g.velocity*.4+speed*.6;
      g.time=e.timeStamp;
      g.lastX=e.clientX;
    }
    g.progress=Math.max(0,Math.min(1,g.start+dx/g.drag.width));
    g.drag.move(g.progress);
  });
  function release(e){
    const g=gesture;
    if(!g||(e.pointerId!=null&&e.pointerId!==g.id))return;
    gesture=null;
    if(!g.drag)return;
    heldUntil=Date.now()+350;
    if(g.el!==topLayer())return;
    const fling=e.timeStamp-g.time<90&&Math.abs(g.velocity)>.45&&Math.abs(g.lastX-g.x)>38;
    const open=e.type!=='pointerup'?g.open:fling?g.velocity>0:g.progress>=.5;
    if(open)navMotion.layer(g.el,false);
    else pop();
  }
  document.addEventListener('pointerup',release);
  document.addEventListener('pointercancel',release);
  document.body.addEventListener('lostpointercapture',e=>{if(e.target===document.body)release(e)});
  window.addEventListener('blur',release);
  window.addEventListener('resize',release);
  document.addEventListener('contextmenu',e=>{
    if(gesture?.drag){e.preventDefault();e.stopPropagation()}
  },true);
  Object.assign(actions,{
    self:showProfile,
    bizCard:()=>layer(btn('pop',icon('down',26),'biz-close','收起对外名片'),'external-card'),
    drawerNickname:()=>editValue(state.me,'name','昵称',60),
    drawerSignature:()=>openWorkSignature(ME),
    drawerMore:()=>menu([
      ['star','我的收藏',()=>actions.favorites()],
      ['chat','使用帮助',()=>actions.tips()]
    ],'高级功能')
  });
})();
