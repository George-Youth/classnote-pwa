'use strict';

function prefsPage(title, html = '', cls = '') {
  const el = page(title, html, null, '', 'prefs-page ' + cls);
  $('header [data-do=pop]', el).innerHTML = icon('arrow', 26);
  return el;
}

(() => {
  const modes = {system:'跟随系统', light:'浅色模式', dark:'深色模式'};
  const sizes = {small:'小', normal:'标准', large:'大', xlarge:'特大'};
  const backgrounds = {default:'默认背景', blue:'雾蓝', green:'青竹', sand:'暖沙', lilac:'淡紫'};
  const scheme = matchMedia('(prefers-color-scheme: dark)');
  let nativeDark;

  function applyColor() {
    const dark = state.themeMode === 'system'
      ? nativeDark ?? window.AndroidBridge?.isSystemDark?.() ?? scheme.matches
      : state.themeMode === 'dark';
    state.dark = Boolean(dark);
    document.body.classList.toggle('dark', state.dark);
    $('meta[name="theme-color"]').content = state.dark ? '#000000' : '#f3f4f6';
    window.AndroidBridge?.setDark?.(state.dark);
  }

  function applyTextAndBackground() {
    document.body.dataset.fontSize = state.fontSize;
    document.body.dataset.chatBackground = state.chatBackground;
  }

  // Older local records use just the boolean dark flag.
  window.theme = function theme() {
    if (!Object.keys(modes).includes(state.themeMode)) state.themeMode = state.dark ? 'dark' : 'light';
    if (!Object.keys(sizes).includes(state.fontSize)) state.fontSize = 'normal';
    if (!Object.keys(backgrounds).includes(state.chatBackground)) state.chatBackground = 'default';
    state.receipts = Boolean(state.receipts);
    state.landscape = Boolean(state.landscape);
    applyColor();
    applyTextAndBackground();
    window.AndroidBridge?.allowLandscape?.(state.landscape);
  };
  function updateSystemTheme(event) {
    if (typeof event.detail === 'boolean') nativeDark = event.detail;
    if (state?.themeMode === 'system') applyColor();
  }
  window.addEventListener('systemtheme', updateSystemTheme, true);
  if (scheme.addEventListener) scheme.addEventListener('change', updateSystemTheme);
  else scheme.addListener(updateSystemTheme);

  const group = (...items) => '<div class="block">' + items.join('') + '</div>';
  const preview = (title, value = '') => row('prefPreview', title, value, title);
  const demoSwitch = title => btn('prefPreview', '<span>' + title + '</span><span class="switch"></span>', 'row', '', title);
  const explanations = {
    '账号与安全':'本地模拟无需登录，也没有在线账号',
    '消息通知':'本地会话不接收外部消息通知',
    '语言与地区':'当前使用简体中文',
    '联系人权限':'聊天成员来自当前企业的通讯录，无需读取手机通讯录',
    '个人信息与权限':'头像和昵称可在个人资料中修改',
    '手势密码与指纹ID':'当前版本不支持应用锁',
    '声音识别':'当前版本不支持声音识别',
    '聊天记录迁移':'聊天记录仅保存在本机，暂不支持迁移',
    '退出登录':'本地模式无需登录',
    '听筒模式':'当前仅支持模拟语音条',
    '聊天中收到的语音消息自动转成文字':'长按模拟语音，点“转文字”手动填写内容'
  };

  function appSettings() {
    prefsPage('设置',
      group(preview('账号与安全')) +
      group(preview('消息通知'), row('general', '通用')) +
      group(preview('语言与地区'), preview('了解国际化支持')) +
      '<h4>隐私</h4>' +
      group(preview('联系人权限'), preview('个人信息与权限'), preview('个人信息收集清单'), preview('第三方信息共享清单')) +
      group(preview('吐个槽'), row('prefAbout', '关于佱㐀徽琂'), row('tips', '帮助中心')) +
      group(preview('成为企业微信开发者')) +
      group(row('organizations','我的企业')) +
      group(btn('prefPreview', '退出登录', 'row center danger', '', '退出登录'))
    );
  }

  function general() {
    const el = prefsPage('通用');
    const body = $('.page-body', el);
    el.draw = () => {
      const scroll = body.scrollTop;
      body.innerHTML =
        group(row('darkMode', '深色模式', modes[state.themeMode])) +
        group(row('fontSize', '字体大小', state.fontSize === 'normal' ? '' : sizes[state.fontSize]),
          row('chatBackground', '聊天背景', state.chatBackground === 'default' ? '' : backgrounds[state.chatBackground]),
          row('mediaStorage', '图片与视频')) +
        group(preview('手势密码与指纹ID', '关闭'), preview('声音识别', '未添加'), preview('聊天记录迁移')) +
        group(preview('休息一下'), toggle('globalReceipts', '<span>消息阅读状态</span>', state.receipts)) +
        group(demoSwitch('听筒模式'), demoSwitch('聊天中收到的语音消息自动转成文字'), toggle('inviteHistory','<span>邀请成员进群并附带聊天记录</span>',state.inviteHistory!==false)) +
        (window.classnotePWA ? group(row('pwaInfo', '安装与离线使用')) :
          group(toggle('landscape', '<span>开启横屏模式</span>', state.landscape))) +
        group(row('storage', '存储空间'));
      for (const sw of all('.switch', body)) {
        sw.parentElement.setAttribute('role', 'switch');
        sw.parentElement.setAttribute('aria-checked', String(sw.classList.contains('on')));
      }
      body.scrollTop = scroll;
    };
    el.draw();
  }

  function choices(title, key, options) {
    const list = Object.entries(options).map(([value, label]) => {
      const selected = state[key] === value;
      const swatch = key === 'chatBackground' ? '<i class="pref-swatch"></i>' : '';
      const text = swatch + '<span class="grow">' + label + '</span>' + (selected ? icon('check', 21) : '');
      return btn('prefChoice', text, 'menu-item' + (selected ? ' blue' : ''), label, value);
    });
    const el = layer('<div class="sheet-title">' + title + '</div>' + list.join('') +
      btn('pop', '取消', 'cancel'), 'sheet pref-choices pref-' + key);
    for (const option of all('[data-do=prefChoice]', el)) {
      option.setAttribute('aria-pressed', String(option.dataset.val === state[key]));
    }
    el.choose = value => {
      pop();
      state[key] = value;
      if (key === 'themeMode') applyColor();
      else applyTextAndBackground();
      persist();
      topLayer().draw();
    };
  }

  Object.assign(actions, {
    appSettings, general,
    prefPreview: title => toast(explanations[title] || '本地模拟暂不支持此功能'),
    prefAbout: () => prefsPage('关于佱㐀徽琂', '<div class="help"><img src="launcher.svg" width="72" height="72" alt=""><h3>佱㐀徽琂 2.0.0</h3><p>用于在本机模拟家校对话，消息不会发送给真实联系人。</p></div>'),
    storage: () => storagePage(),
    mediaStorage: () => storageManagePage(),
    darkMode: () => choices('深色模式', 'themeMode', modes),
    fontSize: () => choices('字体大小', 'fontSize', sizes),
    chatBackground: () => choices('聊天背景', 'chatBackground', backgrounds),
    prefChoice: value => topLayer().choose(value),
    inviteHistory: () => {
      state.inviteHistory = state.inviteHistory === false;
      topLayer().draw();
      persist();
    },
    globalReceipts: () => {
      state.receipts = !state.receipts;
      topLayer().draw();
      refresh();
      toast('已单独设置阅读状态的会话会保留原设置');
    },
    landscape: async () => {
      state.landscape = !state.landscape;
      topLayer().draw();
      await persist();
      window.AndroidBridge?.allowLandscape?.(state.landscape);
      if (!window.AndroidBridge?.allowLandscape) toast('横屏设置在安卓应用中生效');
    }
  });
})();
