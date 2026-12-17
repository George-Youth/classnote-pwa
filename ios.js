'use strict';

// Safari can pan or shrink only the visual viewport when a keyboard opens.
// Keep the document still and let the existing chat and form scrollers move.
(() => {
  const view=window.visualViewport;
  if(!view||!navigator.maxTouchPoints)return;
  const root=document.documentElement;
  let frame=0;
  // Context menus use layout-viewport coordinates. Clamp their final size
  // without measuring the temporary scale of the opening animation.
  function fitMenu(){
    const overlay=layers.lastElementChild;
    if(!overlay?.matches('.popup,.chat-pop,.filter-pop,.student-info-roles,.drop'))return;
    const box=overlay.firstElementChild,style=getComputedStyle(overlay);
    const left=parseFloat(style.paddingLeft)+8,top=parseFloat(style.paddingTop)+8;
    const right=overlay.clientWidth-parseFloat(style.paddingRight)-8;
    const bottom=overlay.clientHeight-parseFloat(style.paddingBottom)-8;
    const scroll=box.querySelector('.popup-scroll,.si-role-list')||box;
    if(scroll.offsetHeight>bottom-top)scroll.style.maxHeight=Math.max(0,bottom-top)+'px';
    box.style.left=Math.max(left,Math.min(box.offsetLeft,right-box.offsetWidth))+'px';
    box.style.top=Math.max(top,Math.min(box.offsetTop,bottom-box.offsetHeight))+'px';
  }
  new MutationObserver(fitMenu).observe(layers,{childList:true});
  function sync(){
    frame=0;
    if(view.scale!==1||!view.height)return;
    const height=Math.round(view.height);
    const hidden=Math.max(0,root.clientHeight-height);
    const top=Math.max(0,Math.min(hidden,Math.round(view.offsetTop)));
    root.style.setProperty('--pwa-height',height+'px');
    root.style.setProperty('--pwa-top',top+'px');
    root.toggleAttribute('data-keyboard',hidden>90);
    fitMenu();

    // Preserve the reader's position when they are browsing older messages.
    const history=document.querySelector('#detail .history');
    if(history&&keepAtEnd)history.scrollTop=history.scrollHeight;
    const field=document.activeElement;
    if(field?.id==='draft'){
      const composer=field.closest('#composer');
      composer.scrollTop=composer.scrollHeight;
    }else if(field?.matches('#layers input,#layers textarea')){
      field.scrollIntoView({block:'nearest',inline:'nearest'});
    }
  }
  function schedule(){
    if(!frame)frame=requestAnimationFrame(sync);
  }
  view.addEventListener('resize',schedule);
  view.addEventListener('scroll',schedule);
  window.addEventListener('resize',schedule);
  window.addEventListener('pageshow',schedule);
  document.addEventListener('focusin',schedule);
  sync();
})();
