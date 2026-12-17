'use strict';

// Keep the hand-written version when toggling random mode. Leaving the old
// value visible on a disabled control suggests it will be sent as-is.
function setRandomInput(input,random){
  if(input.disabled===random)return;
  if(random){
    input.manualValue=input.value;
    input.manualHint=input.placeholder;
    input.value='';
    input.placeholder=input.name==='seconds'?'2–60':'从常用语中随机选取';
  }else{
    input.value=input.manualValue;
    input.placeholder=input.manualHint;
  }
  input.disabled=random;
}

(() => {
  const groups=[
    ['简短回复','收到','好的老师','收到，谢谢老师！'],
    ['表示感谢','辛苦老师了🌹','感谢老师的耐心指导'],
    ['作业相关','老师，今天的作业在哪里看呀？','好的，晚上我提醒他。','作业已经提交，麻烦老师查收。'],
    ['家校沟通','老师，孩子最近上课表现怎么样？','好的，我回家跟孩子聊聊。','谢谢老师的鼓励，我会转告孩子的。'],
    ['到校接送','老师，明天几点集合？','今天我来接孩子。','好的，我们会准时到。']
  ];
  const defaults=groups.flatMap(([category,...texts],i)=>texts.map((text,j)=>({id:'p'+i+'-'+j,category,text})));
  // An empty list belongs to the current enterprise, just like a populated one.
  const phrases=()=>Array.isArray(state.parentPhrases)?state.parentPhrases:defaults;
  window.randomParentPhrase=()=>{
    const list=phrases();
    return list.length?list[Math.floor(Math.random()*list.length)].text:'';
  };
  window.randomVoiceSeconds=()=>2+Math.floor(Math.random()*59);

  async function save(owner,list){
    if(owner.saving)return false;
    owner.saving=true;
    const space=state,old=space.parentPhrases;
    space.parentPhrases=list;
    const ok=await persist();
    owner.saving=false;
    if(!ok){
      if(old===undefined)delete space.parentPhrases;
      else space.parentPhrases=old;
    }
    return ok&&state===space;
  }
  function remove(owner,keys,editor){
    if(!keys.length)return;
    const dlg=dialog('删除常用语','<p>确定删除所选的 '+keys.length+' 条常用语？已发送的消息会保留。</p>',async()=>{
      const ids=new Set(keys);
      if(!await save(owner,phrases().filter(p=>!ids.has(p.id))))return;
      if(topLayer()===dlg)pop();
      if(editor&&topLayer()===editor)pop();
      owner.editing=false;
      owner.draw();
    },'删除',true);
  }
  function editor(owner,item){
    const categories=new Set([...groups.map(g=>g[0]),...phrases().map(p=>p.category)]);
    const el=page(item?'编辑常用语':'新增常用语',`
      <div class="block">
        <label class="field"><span>分类</span><select name="category">
          ${[...categories].map(c=>`<option value="${esc(c)}"${item?.category===c?' selected':''}>${esc(c)}</option>`).join('')}
          <option value="">新建分类…</option>
        </select></label>
        <label class="field" hidden><span>分类名称</span><input name="newCategory" maxlength="24" placeholder="请输入分类名称"></label>
      </div>
      <div class="block phrase-content">
        <textarea name="text" rows="5" maxlength="500" aria-label="常用语内容" placeholder="请输入常用语">${esc(item?.text||'')}</textarea>
        <small></small>
      </div>
      ${item?btn('phraseDelete','删除常用语','row center danger block'):''}`,async()=>{
      const text=field.value.trim(),category=select.value||custom.value.trim();
      if(!category){custom.focus();return toast('请填写分类名称')}
      if(!text){field.focus();return toast('请填写常用语')}
      const entry={id:item?.id||id(),category,text};
      const next=item?phrases().map(p=>p.id===entry.id?entry:p):[...phrases(),entry];
      if(!await save(owner,next))return;
      if(topLayer()===el)pop();
      owner.draw(entry);
    },'保存','phrase-form');
    const select=$('select',el),custom=$('[name=newCategory]',el),field=$('textarea',el);
    select.onchange=()=>{
      custom.parentElement.hidden=!!select.value;
      if(!select.value)custom.focus();
    };
    field.oninput=()=>{$('.phrase-content small',el).textContent=field.value.length+' / '+field.maxLength};
    field.oninput();
    if(item)el.deletePhrases=()=>remove(owner,[item.id],el);
    field.focus();
  }

  window.parentPhraseManager=function(){
    const el=prefsPage('常用语管理','','phrase-manager');
    const body=$('.page-body',el);
    $('header i.ib',el).outerHTML=btn('phraseEditMode','编辑','blue phrase-mode');
    $('header',el).insertAdjacentHTML('afterend',`<label class="search">${icon('search',18)}
      <input type="search" placeholder="搜索常用语" aria-label="搜索常用语"></label>`);
    body.insertAdjacentHTML('afterend','<div class="phrase-footer"></div>');
    const input=$('[type=search]',el),mode=$('.phrase-mode',el),footer=$('.phrase-footer',el);
    const checked=()=>all('input:checked',body).map(c=>c.value);
    const selectedAll=()=>checked().length===all('input',body).length;
    function controls(){
      const count=checked().length;
      const del=$('[data-do=phraseDelete]',footer),toggle=$('[data-do=phraseSelectAll]',footer);
      del.textContent=count?'删除（'+count+'）':'删除';
      del.disabled=!count;
      toggle.disabled=!$('input',body);
      toggle.textContent=count&&selectedAll()?'取消全选':'全选';
    }
    el.draw=entry=>{
      const scroll=body.scrollTop;
      const normalize=text=>text.normalize('NFKC').toLowerCase();
      const terms=normalize(input.value).trim().split(/\s+/);
      const matches=p=>{
        const value=normalize(p.category+' '+p.text);
        return terms.every(t=>value.includes(t));
      };
      if(entry&&!matches(entry))input.value='';
      const grouped=new Map();
      for(const p of phrases()){
        if(input.value&&!matches(p))continue;
        if(!grouped.has(p.category))grouped.set(p.category,[]);
        grouped.get(p.category).push(p);
      }
      const editing=!!el.editing;
      mode.textContent=editing?'完成':'编辑';
      mode.setAttribute('aria-pressed',String(editing));
      mode.disabled=!phrases().length;
      body.innerHTML=[...grouped].map(([title,items])=>
        '<h4>'+esc(title)+'</h4><div class="phrase-card">'+items.map(p=>
          `<div class="phrase-line">${editing?`<label><input type="checkbox" value="${esc(p.id)}" aria-label="选择 ${esc(p.text)}"></label>`:''}
            ${btn('phraseEdit','<span class="grow">'+faces.format(p.text)+'</span>'+icon(editing?'edit':'next',18),'','',p.id)}
          </div>`).join('')+'</div>'
      ).join('')||empty(phrases().length?'没有找到相关常用语':'暂无常用语',phrases().length?'search':'chat');
      footer.innerHTML=editing?btn('phraseSelectAll','全选','blue')+btn('phraseDelete','删除','primary'):
        btn('phraseNew',icon('plus',20)+'新增常用语','primary');
      if(editing)controls();
      body.scrollTop=scroll;
      if(entry)all('[data-do=phraseEdit]',body).find(b=>b.dataset.val===entry.id)?.scrollIntoView({block:'nearest'});
    };
    input.oninput=()=>{body.scrollTop=0;el.draw()};
    body.onchange=controls;
    el.selectAll=()=>{
      const value=!selectedAll();
      for(const box of all('input',body))box.checked=value;
      controls();
    };
    el.deletePhrases=()=>remove(el,checked());
    el.draw();
    return el;
  };
  Object.assign(actions,{
    parentPhraseManager:()=>parentPhraseManager(),
    phraseNew:()=>editor(topLayer()),
    phraseEdit:key=>editor(topLayer(),phrases().find(p=>p.id===key)),
    phraseEditMode:()=>{const el=topLayer();el.editing=!el.editing;el.draw()},
    phraseSelectAll:()=>topLayer().selectAll(),
    phraseDelete:()=>topLayer().deletePhrases()
  });
})();
