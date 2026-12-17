'use strict';

const studentExcelType='application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';

actions.studentTemplate=async()=>{
  try{
    const name='学员导入模板.xlsx',file=new Blob([studentTemplateFor(state.classes)],{type:studentExcelType});
    await saveLocalFile(file,name);
  }catch{toast('无法生成模板，请重试')}
};

const hasImportSchedule=row=>!!(row.campus||row.grade||row.classType||row.time);
const importClass=row=>row.classId?classById(row.classId):hasImportSchedule(row)?findScheduleClass(row):null;

function studentFormRow(row,index){
  const options=STUDENT_ROLES.map(role=>`<option${row.role===role?' selected':''}>${role}</option>`).join('');
  const selected=importClass(row),pending=!selected&&hasImportSchedule(row);
  const label=selected?classLabel(selected):pending?classLabel(row):'未绑定';
  const choice='<span>所在班级</span><div class="grow">'+esc(label)+
    (pending?'<small>导入时新建</small>':'')+'</div>'+icon('next',16);
  return `<section data-index="${index}" class="import-item">
    <div class="import-caption"><b>学员 ${index+1}</b>
      ${btn('removeStudentRow',icon('trash',17),'','移除第 '+(index+1)+' 条',index)}</div>
    ${field('学员姓名','name',row.name,'请输入姓名',64)}
    ${field('群发昵称','nickname',row.nickname,row.name.trim()||'默认使用学员姓名',64)}
    <label class="field"><span>TA的身份</span><select name="role">${options}</select></label>
    ${genderField(row,'TA的性别')}
    ${btn('pickImportClass',choice,'field import-class'+(!selected&&!pending?' unbound':''),'',index)}
  </section>`;
}

actions.studentImport=()=>{
  const parent=topLayer();
  const excelIcon=`<svg width="34" height="36" viewBox="0 0 34 36" aria-hidden="true">
    <rect x="7" y="2" width="26" height="32" rx="3" fill="#2bb973"/>
    <path d="M20 2v32M8 18h25" stroke="#ffffff44" stroke-width="2"/>
    <path d="M20 18h13v13a3 3 0 0 1-3 3H20z" fill="#128254"/>
    <rect y="8" width="21" height="21" rx="3" fill="#107b4c"/><path d="m7 13 7 11m0-11L7 24" stroke="#fff" stroke-width="2.4"/></svg>`;
  const el=prefsPage('导入学员',`<section class="import-excel">
    <div>${excelIcon}<div class="grow"><b>Excel 导入</b><p>.xlsx 文件，最多 5000 人</p></div>
      ${btn('studentTemplate','下载模板','blue')}</div>
    ${btn('studentExcel','上传 Excel 文件','upload-excel')}
    <p class="import-help">模板内可选本企业的班级，也可留空。导入后默认备注为“姓名_身份”，取消备注后显示昵称。</p>
    <p class="import-feedback" aria-live="polite" hidden></p>
  </section>
  <div class="import-count"><span></span>${btn('addStudentRow',icon('plus',16)+'添加学员','blue')}</div>
  <div class="import-entries"></div>
  <div class="import-pages"></div>`,'student-import-page');
  $('.surface',el).insertAdjacentHTML('beforeend',`<div class="import-footer">${btn('submit','确认导入','primary')}</div>`);
  const add=()=>({name:'',nickname:'',role:'家长',gender:'',classId:'',source:'手动添加'});
  const textFields=['name','nickname'];
  const rows=[add()],pageSize=20;
  const body=$('.page-body',el),list=$('.import-entries',el),paging=$('.import-pages',el);
  const feedback=$('.import-feedback',el),submit=$('.import-footer button',el);
  let current=0,busy=false;
  function draw(){
    const pages=Math.ceil(rows.length/pageSize);
    current=Math.max(0,Math.min(current,pages-1));
    const start=current*pageSize;
    $('.import-count span',el).textContent='学员名单（'+rows.length+'）';
    list.innerHTML=rows.slice(start,start+pageSize).map((r,i)=>studentFormRow(r,start+i)).join('');
    paging.innerHTML=pages>1?
      `${current?btn('studentPage','上一页','blue','',current-1):'<i></i>'}
      <span>${current+1} / ${pages}</span>
      ${current+1<pages?btn('studentPage','下一页','blue','',current+1):'<i></i>'}`:'';
    submit.disabled=busy||!rows.length;
  }
  function goTo(index){
    current=Math.floor(index/pageSize);
    draw();
    const field=$(`[data-index="${index}"] input[name="name"]`,el);
    if(field){field.scrollIntoView({block:'center'});field.focus()}
  }
  function change(e){
    const target=e.target,owner=target.closest('[data-index]');
    if(!owner)return;
    const row=rows[owner.dataset.index];
    row[target.name]=target.value;
    if(target.name==='role')$('.gender-field',owner).outerHTML=genderField(row,'TA的性别');
    if(target.name==='name'){
      $('input[name=nickname]',owner).placeholder=target.value.trim()||'默认使用学员姓名';
      target.removeAttribute('aria-invalid');
    }
  }
  list.oninput=change;
  list.onchange=change;
  el.draw=draw;
  el.pickClass=index=>{
    if(busy)return;
    const row=rows[index];
    pickClass(importClass(row)?.id||'',async key=>{
      row.classId=key;
      delete row.campus;delete row.grade;delete row.classType;delete row.time;
      return true;
    });
  };
  el.addRow=()=>{
    if(rows.length>=5000)return toast('每次最多导入 5000 人');
    rows.push(add());
    goTo(rows.length-1);
  };
  el.removeRow=i=>{
    const y=body.scrollTop;
    rows.splice(i,1);draw();body.scrollTop=y;
  };
  el.turn=i=>{current=i;draw();$('.import-count',el).scrollIntoView({block:'start'})};
  el.upload=()=>{
    if(busy)return;
    pickFile('.xlsx,'+studentExcelType,async file=>{
      if(!layers.contains(el))return;
      busy=true;submit.disabled=true;
      feedback.hidden=false;feedback.classList.remove('danger');
      feedback.textContent='正在读取表格…';
      try{
        const incoming=await readStudentExcel(file);
        if(!layers.contains(el))return;
        const replace=rows.length===1&&rows[0].role==='家长'&&!rows[0].gender&&!rows[0].classId&&
          !hasImportSchedule(rows[0])&&textFields.every(k=>!rows[0][k].trim());
        const start=replace?0:rows.length;
        if(start+incoming.length>5000)throw Error('合计超过 5000 人，请分批导入');
        rows.splice(start,replace?1:0,...incoming.map(r=>({...r,source:'Excel 导入'})));
        current=Math.floor(start/pageSize);
        feedback.textContent=`已读取 ${incoming.length} 条，请核对后确认导入`;
        draw();
      }catch(error){
        feedback.classList.add('danger');
        feedback.textContent=error.message||'无法读取表格，请检查文件';
      }finally{
        busy=false;submit.disabled=!rows.length;
        body.scrollTop=0;
      }
    });
  };
  async function save(records){
    if(busy||topLayer()!==el)return;
    busy=true;submit.disabled=true;
    const ok=await addStudents(records);
    busy=false;submit.disabled=false;
    if(!ok)return;
    if(topLayer()===el){
      pop();
      renderRail();
      if(chat)renderChat();
      if(parent?.matches('.student-list-page'))parent.reset();
      else if(parent?.matches('.rm-manager'))parent.draw();
      else actions.myStudents();
    }
    toast(`已导入 ${records.length} 名学员`);
  }
  el.submit=()=>{
    if(busy||!rows.length)return;
    const records=rows.map(row=>{
      const record={...row};
      for(const k of textFields)record[k]=row[k].trim();
      return record;
    });
    const missing=records.findIndex(r=>!r.name);
    if(missing!==-1){
      goTo(missing);
      $('[data-index="'+missing+'"] input[name=name]',list).setAttribute('aria-invalid','true');
      return toast(`请填写第 ${missing+1} 条学员姓名，或移除该条目`);
    }
    const tooLong=records.findIndex(row=>textFields.some(k=>row[k].length>64));
    if(tooLong!==-1){
      goTo(tooLong);
      return toast(`第 ${tooLong+1} 条学员资料有字段超过 64 个字符`);
    }
    // Index existing schedules once, even for large legacy imports.
    const classIds=new Map(state.classes.map(c=>[scheduleKey(c),c.id]));
    const key=r=>{
      const schedule=r.classId?'':scheduleKey(r);
      const binding=r.classId||classIds.get(schedule)||schedule;
      return JSON.stringify([r.name,r.nickname||r.name,r.role,binding]);
    };
    const known=new Set(state.students.map(key));
    let count=0;
    for(const r of records){
      if(known.has(key(r)))count++;
      known.add(key(r));
    }
    if(count){
      return dialog('发现相同资料',`<p>有 ${count} 条记录的姓名、群发昵称、身份和班级与已有或本批学员相同。继续导入会为每条记录新建独立联系人。</p>`,
        ()=>{pop();save(records)},'继续导入');
    }
    save(records);
  };
  draw();
};
Object.assign(actions,{
  addStudentRow:()=>topLayer().addRow(),
  pickImportClass:i=>topLayer().pickClass(Number(i)),
  removeStudentRow:i=>topLayer().removeRow(Number(i)),
  studentPage:i=>topLayer().turn(Number(i)),
  studentExcel:()=>topLayer().upload()
});
