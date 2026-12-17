'use strict';

// Leave the select as the form's source of truth, including dynamically
// populated options and the input/change listeners on parent elements.
(() => {
  const titles={category:'选择分类',role:'选择身份',gender:'选择性别',place:'插入位置',from:'选择发送人',type:'消息类型'};
  const normalize=text=>text.normalize('NFKC').trim().toLowerCase();

  function show(select){
    const owner=topLayer();
    if(!owner?.contains(select)||select.matches(':disabled')||select.closest('[inert]')||
       switchingEnterprise||Date.now()<heldUntil)return;
    const title=select.getAttribute('aria-label')||titles[select.name]||'请选择';
    const choices=[];
    for(let index=0;index<select.options.length;index++){
      const option=select.options[index];
      const group=option.closest('optgroup');
      if(option.hidden||group?.hidden)continue;
      const label=option.label;
      choices.push({option,index,label,group,key:normalize(label)});
    }
    const filter=choices.length>10;
    const sheet=layer(
      `<div class="choice-head">${esc(title)}</div>`+
      (filter?`<div class="choice-filter"><label class="search">${icon('search',18)}<input type="search" placeholder="搜索选项" aria-label="搜索选项"></label></div>`:'')+
      `<div class="choice-options scroll" role="listbox" aria-label="${esc(title)}"></div>`+
      btn('pop','取消','cancel'),'sheet choice-sheet',()=>{
        select.removeAttribute('aria-expanded');
        if(owner===topLayer()&&select.isConnected)select.focus({preventScroll:true});
      });
    select.setAttribute('aria-expanded','true');
    const panel=$('.surface',sheet),list=$('.choice-options',sheet),search=$('input',sheet);
    panel.setAttribute('role','dialog');
    panel.setAttribute('aria-modal','true');
    panel.setAttribute('aria-label',title);
    // Large groups can have thousands of senders. Start near the selection,
    // grow in both directions on scroll, and search the full set of labels.
    const batch=80;
    let results,first,end;
    function markup(from,to){
      let html='';
      for(let i=from;i<to;i++){
        const {option,index,label,group}=results[i];
        if(group&&group!==results[i-1]?.group)html+=`<div class="choice-group" role="presentation">${esc(group.label)}</div>`;
        const add=select.name==='category'&&option.value==='';
        const selected=option.selected;
        html+=`<button type="button" class="choice-row${add?' choice-add':''}" role="option"
          data-index="${index}" aria-selected="${selected}" aria-posinset="${i+1}" aria-setsize="${results.length}"
          tabindex="-1" ${option.matches(':disabled')?'disabled':''}>
          ${add?icon('plus',19):''}<span>${esc(label)}</span>${selected?icon('check',21):''}</button>`;
      }
      return html;
    }
    function draw(){
      const query=normalize(search?.value||'');
      results=query?choices.filter(c=>c.key.includes(query)):choices;
      const selected=results.findIndex(c=>c.option.selected);
      first=Math.max(0,Math.min(selected-batch/2,results.length-batch));
      end=Math.min(first+batch,results.length);
      list.innerHTML=markup(first,end)||'<div class="choice-empty" role="status">没有匹配的选项</div>';
      list.scrollTop=0;
      const active=$('[aria-selected=true]:enabled',list)||$('button:enabled',list);
      if(active){
        active.tabIndex=0;
        list.scrollTop=active.offsetTop-(list.clientHeight-active.offsetHeight)/2;
      }
      return active;
    }
    function prepend(from){
      const height=list.scrollHeight;
      list.insertAdjacentHTML('afterbegin',markup(from,first));
      first=from;
      list.scrollTop+=list.scrollHeight-height;
    }
    function append(to){
      list.insertAdjacentHTML('beforeend',markup(end,to));
      end=to;
    }
    list.onscroll=()=>{
      if(first&&list.scrollTop<350)prepend(Math.max(0,first-batch));
      if(end<results.length&&list.scrollHeight-list.scrollTop-list.clientHeight<350)
        append(Math.min(results.length,end+batch));
    };
    const active=draw();
    (active||$('.cancel',sheet)).focus({preventScroll:true});
    if(search)search.oninput=draw;

    list.onclick=e=>{
      const row=e.target.closest('button:enabled');
      if(!row||topLayer()!==sheet)return;
      const index=Number(row.dataset.index);
      pop();
      if(select.selectedIndex===index||!select.isConnected||select.matches(':disabled')||
         !select.options[index]?.matches(':enabled'))return;
      select.selectedIndex=index;
      select.dispatchEvent(new Event('input',{bubbles:true}));
      select.dispatchEvent(new Event('change',{bubbles:true}));
    };
    sheet.onkeydown=e=>{
      const row=$('button[tabindex="0"]',list);
      if(e.key==='Tab'){
        const stops=[search,row,$('.cancel',sheet)].filter(Boolean);
        const next=stops.indexOf(e.target)+(e.shiftKey?-1:1);
        e.preventDefault();
        stops[(next+stops.length)%stops.length].focus();
        return;
      }
      if(!row)return;
      if(e.target===search){
        if(e.isComposing)return;
        if(e.key==='Enter'){e.preventDefault();row.click()}
        if(e.key==='ArrowDown'){e.preventDefault();row.focus()}
        return;
      }
      if(e.target!==row||!['Home','End','ArrowUp','ArrowDown'].includes(e.key))return;
      e.preventDefault();
      if(e.key==='Home'&&first)prepend(0);
      if(e.key==='End'&&end<results.length)append(results.length);
      const rows=all('button:enabled',list);
      const next=e.key==='Home'?rows[0]:e.key==='End'?rows[rows.length-1]:
        rows[rows.indexOf(row)+(e.key==='ArrowUp'?-1:1)];
      if(next){row.tabIndex=-1;next.tabIndex=0;next.focus()}
    };
  }

  function control(target){
    const select=target.closest('select')||target.closest('label')?.control;
    return select instanceof HTMLSelectElement&&!select.multiple&&select.size<=1?select:null;
  }
  // Chromium opens the platform picker on press or on the click forwarded
  // by a label. Wait for a completed tap so scrolling past a field is safe.
  for(const event of ['pointerdown','mousedown','click']){
    layers.addEventListener(event,e=>{
      if(e.button!==0)return;
      const select=control(e.target);
      if(!select)return;
      e.preventDefault();
      if(event==='click')show(select);
    },true);
  }
  layers.addEventListener('keydown',e=>{
    if(!control(e.target)||![' ','Enter','F4','ArrowDown','ArrowUp','Home','End'].includes(e.key))return;
    e.preventDefault();
    if(!e.repeat)show(e.target);
  },true);
})();
