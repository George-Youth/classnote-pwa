'use strict';

// Keep the existing per-enterprise text and store the optional leading icon
// separately so changing a preset never edits emoji typed into the text.
const signatureData=person=>({signature:person?.signature||'',signatureEmoji:person?.signatureEmoji||''});
const signatureText=person=>[person?.signatureEmoji,person?.signature].filter(Boolean).join(' ');
const signatureOwner=key=>key===ME?state:contactById(key);
const workSignature=key=>signatureText(signatureOwner(key));

function openWorkSignature(key){
  const person=signatureOwner(key);
  if(!person)return toast('联系人已删除');
  const owner=topLayer(),initial=signatureData(person);
  signatureEditor(initial,key===ME?'':nameOf(person),async patch=>{
    if(signatureOwner(key)!==person)return false;
    Object.assign(person,patch);
    if(!await persist()){
      Object.assign(person,initial);
      return false;
    }
    if(chat&&!chat.group&&chat.contactId===key)renderChat();
    if(layers.contains(owner))owner.draw?.();
    return true;
  },key===ME);
}

// New and existing contact forms own their draft until the outer "完成".
function bindProfileSignature(el,p){
  const current=signatureData(p.id===ME?state:p);
  const label=()=>signatureText(current)||'未设置';
  $('.block',el).insertAdjacentHTML('beforeend',
    row('profileSignature','工作签名','<span class="cut">'+esc(label())+'</span>'));
  el.profileSignature=()=>signatureEditor(current,p.id===ME?'':$('[name=name]',el).value.trim(),patch=>{
    el.signaturePatch=patch;
    Object.assign(current,patch);
    $('[data-do=profileSignature] .cut',el).textContent=label();
    return true;
  });
}

function signatureDirectory(searching=false){
  const el=searching?searchView('搜索同事','搜索姓名、备注或工作签名','','signature-directory'):
    prefsPage('同事的工作签名','','signature-directory');
  const body=$('.page-body',el),input=$('input',el);
  if(input)input.oninput=()=>el.draw(true);
  else $('header i.ib',el).outerHTML=ib('searchSignatures','search','搜索同事');
  el.draw=reset=>{
    const scroll=reset?0:body.scrollTop;
    const {matches}=searchTerms(input?.value||'');
    const people=input?state.contacts.filter(p=>matches([p.name,p.note,signatureText(p)].join(' '))):state.contacts;
    body.innerHTML='';
    body.onscroll=null;
    if(!people.length){
      body.innerHTML=empty(input?'没有找到相关同事':'企业通讯录中暂无同事','person');
      return;
    }
    renderSearchRows(body,body,people,p=>btn('workSignature',avatar(p)+
      `<span class="grow"><span class="cut">${esc(nameOf(p))}</span><small class="cut">${esc(signatureText(p)||'未设置工作签名')}</small></span>`+
      icon('next',16),'person-row signature-person','',p.id),scroll);
  };
  const parent=el.previousElementSibling;
  if(searching)el.closed=()=>parent?.draw?.();
  el.draw();
}

const signaturePresets=[
  ['👨‍💻','疯狂打码中'],['🗒️','会议轰炸中'],['📊','掉入PPT中'],
  ['💊','生病难受中'],['🌴','休假充电中'],['✈️','出差奔波中']
];
function signatureEmojiPicker(current,choose){
  const icons=[...signaturePresets.map(([emoji])=>emoji),'👩‍💻','📚','📝','🏫','🎓','💻','📅','⏰','📞','☕','🍀','🌷','☀️','🌙','⭐','💡','😊','👍'];
  const el=layer(`<div class="sheet-title">签名图标</div>
    <div class="signature-icons">${icons.map(emoji=>btn('signatureEmoji',emoji,emoji===current?'picked':'','',emoji)).join('')}</div>
    ${btn('signatureEmoji','不显示图标','menu-item blue')}${btn('pop','取消','cancel')}`,'sheet signature-picker');
  el.choose=value=>{pop();choose(value)};
}

function signatureEditor(initial,personName,save,showDirectory=false){
  const smile=icon('signature',22);
  const presets=signaturePresets.map(([emoji,text],i)=>btn('signaturePreset',
    `<span aria-hidden="true">${emoji}</span>${text}`,'signature-preset',text,i)).join('');
  const el=layer(`<header>${ib('pop','down','收起工作签名','',25)}
    ${personName?'<strong class="cut">'+esc(personName)+'</strong>':''}
    ${ib('signatureMore','dots','更多','',24)}${ib('submit','check','保存工作签名','',26)}</header>
    <div class="signature-content scroll">
      <div class="signature-body">
        <div class="signature-field">
          ${btn('signatureIcon','','signature-icon','选择签名图标')}
          <input type="text" name="signature" aria-label="工作签名" placeholder="填写工作签名"
            value="${esc(initial.signature)}" maxlength="80" autocomplete="off" enterkeyhint="done">
          ${btn('signatureClear',icon('close',16),'signature-clear','清空工作签名')}
        </div>
        <div class="signature-grid">${presets}</div>
      </div>
      ${showDirectory?btn('colleagueSignatures','同事的工作签名','signature-colleagues'):''}
    </div>`,'signature-page');
  const input=$('input',el),submit=$('[data-do=submit]',el),back=$('[data-do=pop]',el);
  const clear=$('.signature-clear',el),prefix=$('.signature-icon',el);
  let emoji=initial.signatureEmoji,editing=false,saving=false;
  function update(){
    const text=input.value.trim();
    if(!editing){
      editing=true;
      el.classList.add('editing');
      back.innerHTML=icon('close',23);
      back.title='取消编辑';
      back.setAttribute('aria-label',back.title);
    }
    submit.disabled=saving||(initial.signature===text&&initial.signatureEmoji===emoji);
    clear.hidden=!input.value&&!emoji;
    all('.signature-preset',el).forEach((button,i)=>{
      const [symbol,label]=signaturePresets[i];
      button.setAttribute('aria-pressed',String(symbol===emoji&&label===text));
    });
  }
  function setIcon(value){
    emoji=value;
    prefix.innerHTML=esc(emoji)||smile;
    update();
  }
  function reset(){
    input.value='';
    setIcon('');
    input.focus();
  }
  el.preset=i=>{
    const [symbol,text]=signaturePresets[i];
    input.value=text;
    setIcon(symbol);
  };
  el.pickIcon=()=>signatureEmojiPicker(emoji,setIcon);
  el.clear=reset;
  el.more=()=>menu([
    ['edit','编辑工作签名',()=>input.focus()],
    signatureText(initial)&&['trash','清空工作签名',reset,'danger']
  ]);
  el.submit=async()=>{
    if(!editing||submit.disabled||saving)return;
    saving=true;
    update();
    const saved=await save({signature:input.value.trim(),signatureEmoji:emoji});
    if(el!==topLayer())return;
    if(saved)pop();
    else{saving=false;update()}
  };
  input.onfocus=input.oninput=update;
  input.onkeydown=e=>{if(e.key==='Enter'&&!e.isComposing)el.submit()};
  clear.onpointerdown=e=>e.preventDefault();
  prefix.innerHTML=esc(emoji)||smile;
  clear.hidden=!input.value&&!emoji;
}

Object.assign(actions,{
  workSignature:openWorkSignature,
  profileSignature:()=>topLayer().profileSignature(),
  colleagueSignatures:()=>signatureDirectory(),
  searchSignatures:()=>signatureDirectory(true),
  signatureMore:()=>topLayer().more(),
  signaturePreset:i=>topLayer().preset(i),
  signatureClear:()=>topLayer().clear(),
  signatureIcon:()=>topLayer().pickIcon(),
  signatureEmoji:value=>topLayer().choose(value)
});
