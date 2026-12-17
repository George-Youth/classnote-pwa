'use strict';

(() => {
  const standalone=navigator.standalone===true || matchMedia('(display-mode: standalone)').matches;
  const ios=/iPhone|iPad|iPod/.test(navigator.userAgent) ||
    (navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1);
  const embedded=/MicroMessenger|wxwork|QQ\//i.test(navigator.userAgent);
  const introKey='classnote-install-seen';
  const shareIcon='<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 15V2m-4 4 4-4 4 4M8 10H4v12h16V10h-4"/></svg>';
  const badge='<img src="apple-touch-icon.png" width="56" height="56" alt="">';
  const instructions='<ol class="pwa-steps">'+
    '<li>在 Safari 中轻点“分享” '+shareIcon+'</li>'+
    '<li>选择“添加到主屏幕”，再点“添加”。</li>'+
    '<li>从主屏幕打开，首次启动请保持联网。</li></ol>';
  const note='聊天和学员资料仅保存在本机。请从主屏幕打开后再录入，浏览器中的记录可能不会带过去。';
  let status='正在准备离线资源…',registration;

  function showStatus(message) {
    status=message;
    for(const el of all('[data-pwa-status]',layers))el.textContent=message;
  }
  async function setup(check=false) {
    if(!('serviceWorker' in navigator)||!window.isSecureContext){
      showStatus('请使用 Safari 打开 HTTPS 链接以启用离线使用');
      return;
    }
    try{
      if(!registration){
        registration=await navigator.serviceWorker.register('./sw.js',{scope:'./',updateViaCache:'none'});
        const watch=()=>{
          const worker=registration.installing;
          if(!worker)return;
          worker.addEventListener('statechange',()=>{
            if(worker.state==='installed'&&registration.active)showStatus('更新已就绪，关闭所有窗口后重开生效');
            if(worker.state==='redundant'&&!registration.active){
              registration=null;
              showStatus('离线准备失败，请联网重试');
            }
          });
        };
        registration.addEventListener('updatefound',watch);
        watch();
        navigator.serviceWorker.ready.then(()=>{
          if(!registration?.waiting)showStatus('已可离线使用');
        });
      }
      if(check&&!registration.installing)await registration.update();
      if(registration.waiting)showStatus('更新已就绪，关闭所有窗口后重开生效');
      else if(registration.installing)showStatus(registration.active?'正在下载更新…':'正在准备离线资源…');
      else if(registration.active)showStatus('已可离线使用');
    }catch{
      showStatus(registration?.active?'可离线使用，暂时无法检查更新':'离线准备失败，请联网重试');
    }
  }

  function intro(){
    const body=embedded?
      '<p>请通过右上角菜单在 Safari 中打开，或复制链接到 Safari 粘贴。</p>'+btn('pwaCopy','复制安装链接','primary'):
      instructions;
    const el=layer('<div class="pwa-guide"><div>'+badge+
      '<div><h3>将佱㐀徽琂添加到主屏幕</h3><small>家校对话模拟 · 支持离线使用</small></div></div>'+
      body+'<p>'+note+'</p>'+btn('pop',embedded?'继续浏览':'继续在浏览器中使用',embedded?'blue':'primary')+'</div>',
      'sheet pwa-intro',()=>{try{localStorage.setItem(introKey,'1')}catch{}});
    el.setAttribute('role','dialog');
    el.setAttribute('aria-label','添加到主屏幕');
  }
  actions.pwaCopy=()=>copyText(new URL('./',location.href).href);
  actions.pwaCheck=async(_,button)=>{
    button.disabled=true;
    showStatus('正在检查更新…');
    await setup(true);
    button.disabled=false;
  };
  actions.pwaInfo=()=>{
    prefsPage('安装与离线使用','<div class="pwa-guide"><div>'+badge+
      '<div><h3>佱㐀徽琂</h3><small role="status" data-pwa-status>'+esc(status)+'</small></div></div>'+
      (standalone?'':ios?instructions:'<p>请在浏览器菜单中选择安装应用或添加到主屏幕。</p>')+
      '<p>'+(standalone?'聊天和学员资料仅保存在本机。清除网站数据或删除应用可能导致记录丢失。':note)+'</p>'+
      btn('pwaCheck','检查更新','primary')+btn('pwaCopy','复制安装链接','blue')+'</div>');
  };

  window.classnotePWA={
    start(){
      setup();
      if(standalone){
        navigator.storage?.persist?.().catch(()=>{});
      }else if(ios){
        try{if(localStorage.getItem(introKey))return}catch{}
        if(!topLayer())intro();
      }
    },
    async shareFile(blob,name){
      if(!ios||!navigator.canShare||!navigator.share)return false;
      const files=[new File([blob],name,{type:blob.type})];
      try{
        if(!navigator.canShare({files}))return false;
        await navigator.share({files});
        return true;
      }catch(error){
        // Cancelling the system sheet must not start a second download.
        return error.name==='AbortError';
      }
    }
  };
})();
