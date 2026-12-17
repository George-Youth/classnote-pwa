'use strict';

// p = 0 when hidden, p = 1 at rest. Let the compositor interpolate
// transforms at the display's cadence, including when a slide reverses.
const navMotion=(()=>{
  const allow=matchMedia('(prefers-reduced-motion: no-preference)');
  const exits=document.getElementById('exits');
  let current=null;
  const enabled=()=>allow.matches&&typeof Element.prototype.animate==='function';

  // Both directions follow the same deceleration. The reference crosses
  // halfway in about 100 ms and settles at 300 ms without a long slow tail.
  function timing(from,to){
    return {
      duration:300*Math.sqrt(Math.abs(to-from)),
      easing:'cubic-bezier(.25,.46,.64,1)',fill:'both'
    };
  }
  function slide(target,from,to,options,width=100){
    return target.animate([from,to].map(p=>({
      transform:'translate3d('+((1-p)*width)+'%,0,0)'
    })),options);
  }
  function menuTiming(from,to,ms){
    return {duration:ms*Math.sqrt(Math.abs(to-from)),easing:'cubic-bezier(.37,0,.63,1)',fill:'both'};
  }
  function rise(target,from,to){
    return target.animate([from,to].map(p=>({
      transform:'translate3d(0,'+((1-p)*100)+'%,0)'
    })),menuTiming(from,to,200));
  }
  function finish(reversing){
    if(!current)return 1;
    if(current.release){
      current.release();
      current=null;
      return 1;
    }
    const {target,animation,companions,cleanup}=current;
    const p=target===reversing?animation.effect.getComputedTiming().progress:1;
    current=null;
    animation.onfinish=null;
    animation.cancel();
    for(const effect of companions)effect.cancel();
    cleanup?.();
    return p??1;
  }
  function track(target,animation,companions,cleanup){
    current={target,animation,companions,cleanup};
    animation.onfinish=()=>{if(current?.animation===animation)finish()};
  }
  // Leaving the live stack must not reset the visible scroll offset. Older
  // WebViews re-create scroll containers when append() reparents a layer.
  function retire(el){
    el.inert=true;
    el.querySelector('video')?.pause();
    if(exits.moveBefore){
      exits.moveBefore(el,null);
      return;
    }
    const scrollers=el.querySelectorAll('.surface,.page-body,.scroll,.drawer-inner,.drawer-org-list,.biz-scroll,.picker-list,.mark-body,.popup-scroll,.si-tabs,.gs-tabs,.si-role-list,textarea');
    const offsets=Array.from(scrollers,node=>[node,node.scrollLeft,node.scrollTop]);
    exits.append(el);
    for(const [node,x,y] of offsets)if(x||y)node.scrollTo(x,y);
  }
  // Use one set of tracks for direct manipulation, settling and button taps.
  // The counter-translation leaves the menu items moving at 17% speed.
  const shade=document.getElementById('drawer-shade');
  const drawerProgress=()=>Number(getComputedStyle(shade).opacity);
  function drawerTracks(el,width){
    const tracks=[
      [el.firstElementChild,'transform',p=>'translate3d('+((p-1)*100)+'%,0,0)'],
      [el.querySelector('.drawer-inner'),'transform',p=>'translate3d('+((1-p)*83)+'%,0,0)'],
      [shade,'opacity',p=>p]
    ];
    if(innerWidth<820)tracks.push(
      [document.getElementById('app'),'transform',p=>'translate3d('+(width*p)+'px,0,0)'],
      [document.getElementById('drawer-corner'),'transform',p=>'scale('+p+')']
    );
    return tracks;
  }
  function grabDrawer(el){
    finish();
    const width=el.firstElementChild.getBoundingClientRect().width;
    const tracks=drawerTracks(el,width);
    const drag={
      width,
      move(p){
        if(current!==drag)return;
        for(const [node,key,value] of tracks)node.style[key]=value(p);
      },
      release(){
        for(const [node,key] of tracks)node.style.removeProperty(key);
      }
    };
    current=drag;
    return drag;
  }
  function drawer(el,from,to,dragged){
    const options={
      duration:(dragged?330:to?450:550)*Math.sqrt(Math.abs(to-from)),
      easing:to?'cubic-bezier(.24,.92,.52,1)':'cubic-bezier(.38,.62,.28,1)',fill:'both'
    };
    const tracks=drawerTracks(el,el.firstElementChild.getBoundingClientRect().width);
    const [menu,...effects]=tracks.map(([node,key,value])=>
      node.animate([from,to].map(p=>({[key]:value(p)})),options));
    track(el,menu,effects,to?null:()=>el.remove());
  }
  function layer(el,back){
    // The shade finishes before a bottom sheet. On quick dismissal it can
    // already be fully opaque even if the sheet is only halfway up.
    const shade=el.querySelector('.sheet-shade');
    const dim=back&&shade?Number(getComputedStyle(shade).opacity):0;
    // Sample before cancelling a drag or an interrupted settle. Its starting
    // opacity may already be between zero and one.
    const side=el.matches('.drawer');
    const dragged=!!current?.release;
    const openness=side?drawerProgress():0;
    const progress=finish(el);
    const from=side?openness:back?progress:0;
    const to=back?0:1;
    if(!enabled()||from===to){
      if(back)el.remove();
      return;
    }
    if(back)retire(el);
    if(side)return drawer(el,from,to,dragged);
    const remove=back?()=>el.remove():null;
    if(el.matches('.signature-page')){
      // Keep the top controls in place while the editor rises over the profile.
      const fade=el.animate([{opacity:from},{opacity:to}],menuTiming(from,to,170));
      return track(el,rise(el.querySelector('.signature-content'),from,to),[fade],remove);
    }
    // Keep the field and the underlying page stationary. Reveal results in
    // the last quarter of the fade so two rows of text never cross at 50%.
    if(el.matches('.search-page')){
      const options=menuTiming(from,to,200);
      const fade=el.animate([{opacity:from},{opacity:to}],options);
      const reveal=.75;
      const alpha=p=>Math.max(0,(p-reveal)/(1-reveal));
      const split=Math.min(1,reveal/Math.max(from,to));
      const list=el.querySelector('.page-body').animate([
        {opacity:alpha(from)},{opacity:0,offset:to?split:1-split},{opacity:alpha(to)}
      ],options);
      return track(el,fade,[list],remove);
    }
    if(innerWidth<820&&el.matches('.page,.biz-page,.external-card,.lightbox')){
      return track(el,slide(el,from,to,timing(from,to)),[],remove);
    }
    const surface=el.firstElementChild;
    if(shade&&(innerWidth<820||getComputedStyle(el).alignItems==='flex-end')){
      const fade=shade.animate([{opacity:dim},{opacity:to}],menuTiming(dim,to,130));
      return track(el,rise(surface,from,to),[fade],remove);
    }
    // Grow context menus from their anchor. Centered dialogs use a subtler zoom.
    const anchored=el.matches('.drop,.popup,.chat-pop,.filter-pop,.student-info-roles');
    const options=menuTiming(from,to,anchored?100:150);
    const zoom=surface.animate([from,to].map(p=>({
      transform:'scale('+(1-(1-p)*(anchored ? .2 : .06))+')'
    })),options);
    const fade=el.animate([{opacity:from},{opacity:to}],options);
    track(el,zoom,[fade],remove);
  }
  function tools(root,previous,atEnd){
    const next=root.querySelector('.extras,.emojis');
    if(!enabled()||(!next&&!previous))return;
    const progress=finish(previous);
    if(next&&previous)return;
    const from=next?0:progress,to=next?1:0;
    if(from===to)return;
    if(!next){
      previous.inert=true;
      root.append(previous);
    }
    // Keep the viewport at its closed height until the tray settles. Moving
    // the whole composer keeps the input and the buttons together. Only
    // shift messages that would otherwise be covered at the end of the chat.
    const target=next||previous,list=root.previousElementSibling;
    const height=target.offsetHeight;
    const limit=list.scrollHeight-list.clientHeight;
    const travel=atEnd?Math.min(height,limit):Math.max(0,list.scrollTop-Math.max(0,limit-height));
    root.style.marginBottom=-height+'px';
    const move=(node,dy)=>node.animate([from,to].map(p=>({
      transform:'translate3d(0,'+(-p*dy)+'px,0)'
    })),menuTiming(from,to,200));
    track(target,move(root,height),travel?[move(list,travel)]:[],()=>{
      const pin=next&&atEnd&&list.isConnected&&list.scrollHeight-list.clientHeight-list.scrollTop<15;
      if(!next)previous.remove();
      root.style.marginBottom='';
      if(pin)list.scrollTop=list.scrollHeight;
    });
  }
  allow.addListener(()=>finish());
  return {enabled,timing,slide,retire,layer,tools,finish,allow,drawerProgress,grabDrawer};
})();
