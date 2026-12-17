'use strict';

function studentInfoClassLabel(s) {
  const record = classById(s.classId);
  return record ? classLabel(record) : '';
}

function pickStudentInfoClass(s) {
  if (!s) return toast('找不到该学员');
  const previous = topLayer().previousElementSibling;
  return pickClass(s.classId || '', async key => {
    if (!await saveStudent(s, {classId:key})) return false;
    // The picker redraws the current page. Refresh the underlying student or list too.
    if (layers.contains(previous)) previous.draw?.();
    return true;
  });
}

function studentInfo(id) {
  const parent = topLayer();
  const previous = parent?.previousElementSibling;
  if (previous?.matches('.student-info-page') && previous.studentId === id) {
    pop();
    previous.draw();
    return previous;
  }
  if (!studentById(id)) return toast('找不到该学员');

  const profileIcon = '<svg aria-hidden="true" viewBox="0 0 24 24" width="20" height="20" fill="currentColor"><path d="M1 23v-1.4c0-1.3.6-2 2.2-2.6l5-2.2c1.3-.6 1.7-2.4 1.1-3.6C8.1 11.2 7.6 9.8 7.6 7V5.5a4.4 4.4 0 0 1 8.8 0V7c0 2.8-.5 4.2-1.7 6.2-.6 1.2-.2 3 1.1 3.6l5 2.2c1.6.6 2.2 1.3 2.2 2.6V23Z"/></svg>';
  const editIcon = '<svg aria-hidden="true" viewBox="0 0 20 20" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round"><path d="M10 3H4a1 1 0 0 0-1 1v12a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1v-6M10 10l7-7"/></svg>';
  const fields = {name:'学员姓名', nickname:'群发昵称', role:'TA的身份', gender:'TA的性别', note:'备注名', classId:'所在班级'};
  const tabs = ['学情数据', '课后作业', 'App学习任务', '高光时刻'];
  const el = layer(`
    <header>${ib('pop','close','关闭学员信息','',21)}<strong>学员信息</strong>
      ${btn('studentDetail', profileIcon, 'ib', '学员详情', id)}</header>
    <div class="page-body">
      <div class="si-heading"><h3>学员信息</h3>
        ${actions.studentImport ? ib('studentImport','add','添加学员','',19) : ''}
      </div>
      <div class="si-card"></div>
      <div class="si-tabs" role="tablist">${tabs.map((label, i) => btn('studentInfoTab', label, '', '', i)).join('')}</div>
      <div class="si-empty" role="tabpanel">${icon('doc', 40)}<p></p></div>
    </div>`, 'page student-info student-info-page');
  el.studentId = id;
  if (parent?.matches('.student-detail-page')) el.closed = () => parent.draw();
  el.draw = () => {
    const s = studentById(id);
    const card = $('.si-card', el);
    if (!s) {
      card.textContent = '找不到该学员';
      return;
    }
    const item = (key, value) => {
      const title = fields[key] || '学员编号';
      const copy = key === 'code';
      const text = !value && (key === 'classId' || key === 'note' || key === 'gender')
        ? `<span class="si-unset">${key === 'classId' ? '未绑定' : '未设置'}</span>`
        : `<span>${esc(value)}</span>`;
      const label = `<span>${title}：</span>${text}`;
      if (key === 'gender' && roleGender(s.role)) {
        return `<div class="si-item" data-val="gender">${label}<small class="gender-hint">随身份设置</small></div>`;
      }
      const content = label + (copy ? icon('copy',15) : editIcon);
      if (key === 'note') return btn('studentNote', content, 'si-item', '编辑备注名', id);
      return btn(copy ? 'studentInfoCopy' : 'studentInfoEdit', content, 'si-item', (copy ? '复制' : '编辑') + title, key);
    };
    card.innerHTML = item('name', s.name) + (s.code == null || s.code === '' ? '' : item('code', s.code)) +
      item('nickname', studentNickname(s)) + item('role', s.role || '家长') +
      item('gender', personGender(s)) +
      item('classId', studentInfoClassLabel(s)) + item('note', s.note);
  };
  el.selectTab = index => {
    all('.si-tabs button', el).forEach((tab, i) => {
      tab.setAttribute('role', 'tab');
      tab.setAttribute('aria-selected', String(i === index));
      if (index === i) tab.scrollIntoView({block:'nearest', inline:'nearest'});
    });
    $('.si-empty p', el).textContent = '暂无' + tabs[index];
  };
  el.edit = key => {
    const s = studentById(id);
    if (!s) return toast('找不到该学员');
    if (key === 'classId') return pickStudentInfoClass(s);
    const role = key === 'role';
    const gender = key === 'gender';
    if (gender && roleGender(s.role)) return;
    const choice = role || gender;
    const title = role ? '编辑绑定身份' : '编辑' + fields[key];
    const initial = s[key] || (role ? '家长' : '');
    const placeholder = key === 'nickname' ? '默认使用学员姓名' : '请输入' + fields[key];
    const control = choice
      ? btn('studentInfoRoles', '<span></span>' + icon('down', 15), 'si-role-select')
      : `<input name="${key}" value="${esc(initial)}" placeholder="${placeholder}" maxlength="64" autocomplete="off" enterkeyhint="done">`;
    const editor = layer(`
      <div class="si-edit-heading"><h3>${title}</h3>${ib('pop','close','取消','',23)}</div>
      <div class="si-edit-body">
        <div class="si-form"><span>${role ? '身份' : fields[key]}</span>${control}</div>
        ${key === 'nickname' ? '<p>清空后将使用学员姓名</p>' : ''}
      </div>
      ${btn('submit', '确定', 'si-submit')}`, 'sheet student-info-editor');
    const surface = $('.surface', editor);
    surface.setAttribute('role', 'dialog');
    surface.setAttribute('aria-label', title);
    const submit = $('.si-submit', editor);
    const input = $('input', editor);
    let value = initial;
    let saving = false;
    function update(next) {
      value = next.trim();
      if (choice) $('.si-role-select span', editor).textContent = value || '未设置';
      submit.disabled = saving || value === initial || (!value && (key === 'name' || role));
    }
    update(initial);
    editor.submit = async () => {
      if (submit.disabled || saving) return;
      saving = true;
      submit.disabled = true;
      try {
        if (!await saveStudent(s, {[key]:value})) return;
        if (topLayer() === editor) pop();
        if (layers.contains(el)) el.draw();
        if (layers.contains(parent)) parent.draw?.();
      } finally {
        saving = false;
        update(value);
      }
    };
    if (choice) {
      editor.showRoles = anchor => studentInfoRoleMenu(anchor, value, update, gender);
    } else {
      input.setAttribute('aria-label', fields[key]);
      input.oninput = () => update(input.value);
      input.onkeydown = e => {
        if (e.key === 'Enter' && !e.isComposing) editor.submit();
      };
      input.focus();
      input.select();
    }
  };
  el.draw();
  el.selectTab(0);
  return el;
}

function studentInfoRoleMenu(anchor, value, update, gender) {
  const list = (gender ? GENDERS : STUDENT_ROLES)
    .map(title => btn('studentInfoRole', esc(title || '未设置'), '', '', title)).join('');
  const roles = layer('<div class="si-role-list">' + list + '</div>', 'student-info-roles', () => {
    window.removeEventListener('resize', place);
    anchor.setAttribute('aria-expanded', 'false');
  });
  anchor.setAttribute('aria-expanded', 'true');
  const box = $('.surface', roles);
  box.setAttribute('role', 'listbox');
  box.setAttribute('aria-label', gender ? '性别' : '身份');
  for (const button of all('button', box)) {
    button.setAttribute('role', 'option');
    button.setAttribute('aria-selected', String(button.dataset.val === value));
  }
  function place() {
    const rect = anchor.getBoundingClientRect();
    const y = rect.top + rect.height / 2;
    const top = Math.max(safeTop() + 8, Math.min(y - box.offsetHeight / 2, innerHeight - box.offsetHeight - 8));
    box.style.top = top + 'px';
    box.style.left = Math.min(rect.right + 8, innerWidth - box.offsetWidth - 8) + 'px';
    box.style.setProperty('--si-pointer', (y - top) + 'px');
  }
  place();
  window.addEventListener('resize', place);
  roles.choose = next => { pop(); update(next); };
}

Object.assign(actions, {
  studentInfo: id => studentInfo(id),
  studentInfoCopy: () => copyText(String(studentById(topLayer().studentId).code)),
  studentInfoTab: index => topLayer().selectTab(Number(index)),
  studentInfoEdit: key => topLayer().edit(key),
  studentInfoRoles: (_, anchor) => topLayer().showRoles(anchor),
  studentInfoRole: value => topLayer().choose(value)
});
