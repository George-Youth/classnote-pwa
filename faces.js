'use strict';

// The atlas follows the seven columns of the face panel, in reading order.
// Store readable codes in drafts and messages so copying and editing are lossless.
const faces=(()=>{
  const names=[
    '微笑 撇嘴 色 发呆 得意 流泪 害羞',
    '闭嘴 睡 大哭 尴尬 发怒 调皮 呲牙',
    '惊讶 难过 囧 抓狂 吐 偷笑 愉快',
    '白眼 傲慢 困 惊恐 憨笑 悠闲 咒骂',
    '疑问 嘘 晕 衰 骷髅 敲打 再见',
    '擦汗 抠鼻 鼓掌 坏笑 右哼哼 鄙视 委屈',
    '快哭了 阴险 亲亲 可怜 笑脸 生病 脸红',
    '破涕为笑 恐惧 失望 无语 嘿哈 捂脸 奸笑',
    '机智 皱眉 耶 吃瓜 加油 汗 天啊',
    'Emm 社会社会 旺柴 好的呀 打脸 哇 翻白眼',
    '666 让我看看 叹气 苦涩 裂开 嘴唇 爱心',
    '心碎 拥抱 强 弱 握手 胜利 抱拳',
    '勾引 拳头 OK 合十 啤酒 咖啡 蛋糕',
    '玫瑰 凋谢 菜刀 炸弹 便便 月亮 太阳',
    '庆祝 礼物 红包 发 福 烟花 爆竹',
    '猪头 跳跳 发抖 转圈 收到 +1 好的',
    '搞定 是的 明白'
  ].join(' ').split(' ');
  const codes=names.map(n=>'['+n+']');
  const index=new Map(codes.map((code,i)=>[code,i]));
  const defaults=['[加油]','[捂脸]','[破涕为笑]','[偷笑]','[合十]','[抱拳]','[叹气]'];
  // Older versions could also save system Emoji in recentFaces.
  const recent=()=>[...new Set([...(state.recentFaces||[]),...defaults])].filter(c=>index.has(c)).slice(0,7);

  function glyph(code){
    const i=index.get(code);
    if(i===undefined)return code;
    return `<span role="img" aria-label="${names[i]}" class="chat-face" style="--fx:${i%7};--fy:${Math.floor(i/7)}">${esc(code)}</span>`;
  }
  function format(text){
    return esc(text).replace(/\[[^\[\]\n]{1,8}\]/g,glyph);
  }
  function keys(items){
    return items.map(code=>btn('putEmoji',glyph(code),'face-key',code,code)).join('');
  }
  function panelHTML(){
    return `<div class="emojis" aria-label="表情">
      <div class="face-scroll">
        <div class="face-heading">最近使用</div>
        <div class="face-grid recent-faces">${keys(recent())}</div>
        <div class="face-heading">全部</div>
        <div class="face-grid all-faces">${keys(codes)}</div>
      </div>
      <div class="face-erase">${ib('faceDelete','faceDelete','删除上一个表情或字符','',24)}</div>
    </div>`;
  }
  function choose(code,button){
    state.recentFaces=[code,...recent().filter(c=>c!==code)].slice(0,7);
    // Keep the recent keys under the user's fingers stable for repeated taps.
    if(button.closest('.all-faces'))$('#composer .recent-faces').innerHTML=keys(state.recentFaces);
    appendDraft(code);
  }

  // Delete a bracketed face, an entire grapheme cluster, or a selection.
  const segmenter=typeof Intl.Segmenter==='function'?new Intl.Segmenter('zh',{granularity:'grapheme'}):null;
  function previousStart(text){
    const code=text.match(/\[[^\[\]\n]{1,8}\]$/)?.[0];
    if(index.has(code))return text.length-code.length;
    if(segmenter)return segmenter.segment(text).containing(text.length-1).index;
    const last=text.match(/(?:[\u{1f1e6}-\u{1f1ff}]{2}|.[\ufe0f\u{1f3fb}-\u{1f3ff}\u20e3]*(?:\u200d.[\ufe0f\u{1f3fb}-\u{1f3ff}]*)*)$/su);
    return last?.index??text.length-1;
  }
  function erase(){
    const input=$('#draft'),end=input.selectionEnd;
    if(!end)return;
    const start=input.selectionStart<end?input.selectionStart:previousStart(input.value.slice(0,end));
    input.setRangeText('',start,end,'end');
    draftChanged();persist();
  }
  function draft(input){
    const view=input.nextElementSibling;
    const formatted=document.activeElement!==input&&/\[[^\[\]\n]{1,8}\]/.test(input.value);
    input.parentNode.classList.toggle('formatted',formatted);
    view.hidden=!formatted;
    if(formatted){
      view.innerHTML=format(input.value);
      view.scrollTop=view.scrollHeight;
    }
    const back=$('#composer .face-erase button');
    if(back)back.disabled=!input.value;
  }

  Object.assign(actions,{putEmoji:choose,faceDelete:erase});
  return {format,panelHTML,draft};
})();
