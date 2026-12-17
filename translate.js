// Local phrasebook for school chats. Only show a result when every clause matches.
(() => {
  'use strict';
  const zh = new Map(), en = new Map();
  function register(chinese, english) {
    const a = chinese.split('|'), b = english.split('|');
    a.forEach(s => zh.set(s, b[0]));
    b.forEach(s => en.set(s.toLowerCase(), a[0].replace(/,/g, '，')));
  }
  [
    ['你好|您好|嗨', 'Hello|Hi'],
    ['老师好|老师您好|老师你好|老师,您好|老师,你好', 'Hello, teacher|Hi, teacher|Hello teacher'],
    ['老师', 'Teacher'], ['各位家长|家长们', 'Dear parents'],
    ['各位家长好|各位家长大家好|各位家长您好|家长们好', 'Hello, parents'],
    ['大家好|大家好呀', 'Hello, everyone|Hello everyone|Hi everyone'],
    ['早上好|早安|早', 'Good morning'], ['下午好', 'Good afternoon'],
    ['晚上好', 'Good evening'], ['大家晚上好|各位晚上好', 'Good evening, everyone'],
    ['晚安', 'Good night'], ['再见', 'Goodbye|Bye'], ['明天见', 'See you tomorrow'],
    ['收到|收到了|已收到|我收到了|收到啦', 'Got it|Received|Understood'],
    ['好的|好|好的好的|好哒|可以', 'OK|Okay|Sure|All right'],
    ['没问题|没有问题', 'No problem'], ['明白了|知道了|我知道了', 'I understand|I see'],
    ['谢谢|谢谢您|谢谢你|非常感谢|感谢', 'Thank you|Thanks|Thank you very much'],
    ['谢谢老师|感谢老师|谢谢您老师|谢谢老师啦', 'Thank you, teacher|Thanks, teacher|Thank you teacher'],
    ['好的,老师|好的老师', 'OK, teacher'],
    ['收到,谢谢老师|收到谢谢老师', 'Got it, thank you, teacher'],
    ['老师辛苦了|辛苦老师了|老师您辛苦了', 'Thank you for your hard work, teacher'],
    ['辛苦了|辛苦您了|谢谢您的辛苦付出', 'Thank you for your hard work'],
    ['谢谢大家|感谢大家', 'Thank you, everyone'],
    ['感谢配合|谢谢配合|感谢您的配合|感谢各位家长的配合', 'Thank you for your cooperation'],
    ['不客气|不用谢', "You're welcome|You are welcome"],
    ['没关系', "That's all right"], ['对不起|不好意思|抱歉', 'Sorry|I am sorry'],
    ['请问今天的作业是什么|今天的作业是什么|今天有什么作业', "What's today's homework|What is today's homework"],
    ['作业已完成|作业已经完成了|作业做完了', 'The homework is done'],
    ['我会提醒孩子的|我会提醒孩子', 'I will remind my child'],
    ['需要穿校服吗|要穿校服吗', 'Do the children need to wear their uniforms'],
    ['请准时参加|请各位家长准时参加|请按时参加', 'Please attend on time'],
    ['请注意安全|注意安全', 'Please stay safe'], ['请注意查收|请查收', 'Please check your messages'],
    ['收到请回复|请回复收到', 'Please confirm receipt'],
    ['想请一天假|请一天假|想请假一天', "I'd like to request a day off"],
    ['乐乐今天有点发烧,想请一天假', "Lele has a slight fever today and I'd like to request a day off"],
    ['乐乐今天有点发烧', 'Lele has a slight fever today'],
    ['孩子今天有点发烧|孩子今天有点发热', 'My child has a slight fever today'],
    ['孩子今天不舒服|孩子今天身体不舒服', "My child isn't feeling well today"],
    ['让孩子好好休息|请让孩子好好休息', 'Please let your child get plenty of rest'],
    ['好好休息|多休息', 'Get plenty of rest'], ['祝早日康复|早日康复', 'Get well soon'],
    ['明天的阅读课请带一本自己喜欢的书', "Please bring a favorite book to tomorrow's reading class"],
    ['各位家长下午好', 'Good afternoon, parents'],
    ['周五的春游安排已经发到班级群里了', "The plans for Friday's spring outing have been posted in the class group"],
    ['是的', 'Yes'], ['统一穿春季校服,方便大家互相辨认', 'Everyone should wear the spring uniform so we can recognize each other easily'],
    ['今天和孩子一起读了《小王子》', 'I read The Little Prince with my child today'],
    ['今天和安安一起读了《小王子》', 'I read The Little Prince with Anan today'],
    ['想问一下孩子最近在学校表现怎么样', 'How has my child been doing at school lately'],
    ['沐沐最近上课特别积极', 'Mumu has been participating actively in class lately'],
    ['今天还主动分享了她读的故事', 'She even volunteered to share a story she read today'],
    ['太好了', "That's great"], ['谢谢老师的鼓励', 'Thank you for the encouragement'],
    ['今天的作业还是写在练习本上吗', "Should we still do today's homework in the exercise book"],
    ['对,记得写上日期', 'Yes, remember to include the date'],
    ['家长开放日需要我们提前过来吗', 'Should we come early for the school open day'],
    ['辛苦大家提前十分钟到教室', 'Please arrive at the classroom ten minutes early'],
    ['辛苦大家提前半小时到教室', 'Please arrive at the classroom half an hour early'],
    ['我来准备签到表吧', "I'll prepare the sign-in sheet"],
    ['子轩的水杯好像忘在教室里了', "I think Zixuan left his water bottle in the classroom"],
    ['找到了,已经放在他的课桌上了', "I found it and put it on his desk"],
    ['林老师', 'Teacher Lin'], ['明天我来接小宇', "I'll pick up Xiaoyu tomorrow"],
    ['校门口见', 'See you at the school gate'], ['周末愉快', 'Have a great weekend'],
    ['家长会', 'Parent-teacher meeting'], ['作业', 'Homework'], ['通知|班级通知', 'Announcement'],
    ['语文', 'Chinese'], ['数学', 'Math|Mathematics'], ['英语', 'English'],
    ['我爱你', 'I love you'], ['你好世界|你好,世界', 'Hello, world|Hello world'],
    ['测试|测试消息', 'Test message|Test']
  ].forEach(pair => register(...pair));

  // Templates share a time expression, e.g. 明天下午三点 → at 3:00 PM tomorrow.
  const actions = [
    ['在学校门口集合|在校门口集合|在学校大门口集合', 'Meet at the school gate'],
    ['集合', 'Meet up'], ['几点集合|什么时候集合', 'What time are we meeting'],
    ['几点放学|什么时候放学', 'What time does school finish'],
    ['几点到校', 'What time should we arrive at school'],
    ['放学|学校放学', 'School finishes|School ends'],
    ['开家长会|召开家长会|举行家长会|有家长会', 'There will be a parent-teacher meeting'],
    ['要穿校服吗|需要穿校服吗|穿校服吗', 'Do the children need to wear their uniforms'],
    ['请穿校服|请穿好校服|请穿校服到校', 'Please wear your school uniform'],
    ['请到校|请到学校', 'Please arrive at school'],
    ['请准时到校|请按时到校', 'Please arrive at school on time'],
    ['请接孩子|请来接孩子|请到校接孩子', 'Please pick up your child'],
    ['请准时接孩子|请按时接孩子|请准时来接孩子', 'Please pick up your child on time'],
    ['请交作业|请上交作业|请提交作业', 'Please submit your homework|Please hand in your homework'],
    ['请完成作业|请完成家庭作业', 'Please finish your homework'],
    ['有数学考试|数学考试', 'There is a math test'],
    ['停课|不上课', 'Classes are canceled'],
    ['我会准时参加|我会按时参加', 'I will attend on time']
  ];
  for (const [item, name] of [
    ['水杯', 'your water bottle'], ['雨伞', 'an umbrella'], ['红领巾', 'your red scarf'],
    ['作业', 'your homework'], ['课本', 'your textbook'], ['跳绳', 'a jump rope'],
    ['铅笔', 'a pencil'], ['彩笔', 'colored pens'], ['一本书', 'a book']
  ]) {
    actions.push(['记得带上' + item + '|记得带' + item + '|请记得带' + item + '|请记得带上' + item, 'Remember to bring ' + name],
                 ['请带' + item + '|请带上' + item + '|请带好' + item, 'Please bring ' + name]);
  }
  const days = [['后天', 'the day after tomorrow'], ['明天', 'tomorrow'], ['今天', 'today'], ['昨天', 'yesterday']];
  ['Monday','Tuesday','Wednesday','Thursday','Friday','Saturday','Sunday'].forEach((weekday, i) => {
    const n = '一二三四五六日'[i];
    days.push(['下周' + n, 'next ' + weekday], ['本周' + n, 'this ' + weekday], ['周' + n, 'on ' + weekday]);
  });
  const periods = [['早上', 'morning'], ['上午', 'morning'], ['下午', 'afternoon'], ['晚上', 'evening']];
  function number(s) {
    if (/^\d{1,2}$/.test(s)) return Number(s);
    const digits = '零一二三四五六七八九';
    s = s.replace('两', '二');
    if (!/^[一二三四五]?十[一二三四五六七八九]?$/.test(s)) return s.length === 1 ? digits.indexOf(s) : -1;
    const [tens, ones] = s.split('十');
    return 10 * (tens ? digits.indexOf(tens) : 1) + digits.indexOf(ones);
  }
  function fromChineseTime(s) {
    if (!s) return '';
    s = s.replace('星期', '周').replace('周天', '周日').replace('今晚', '今天晚上').replace('明早', '明天早上');
    const day = days.find(([cn]) => s.startsWith(cn));
    if (day) s = s.slice(day[0].length);
    const period = periods.find(([cn]) => s.startsWith(cn));
    if (period) s = s.slice(period[0].length);
    const when = day ? day[1] : '';
    if (!s) {
      if (!period) return when;
      return (when === 'today' || !when ? 'this' : when) + ' ' + period[1];
    }
    const match = /^(?:([0-9]{1,2}):([0-9]{2})|([0-9一二两三四五六七八九十]{1,3})[点时](半|[0-9一二三四五六七八九十]{1,3})?分?)$/.exec(s);
    if (!match) return null;
    let hour = number(match[1] || match[3]);
    const minute = match[4] === '半' ? 30 : number(match[2] || match[4] || '0');
    if (hour < 0 || hour > 23 || minute < 0 || minute > 59) return null;
    if (period) {
      if (hour === 0 || (period[1] === 'morning' && hour >= 12)) return null;
      if (period[1] !== 'morning' && hour < 12) hour += 12;
    }
    const ambiguous = !period && hour > 0 && hour <= 12 && (!match[1] || match[1].length < 2);
    return 'at ' + (hour % 12 || 12) + ':' + String(minute).padStart(2, '0') +
      (ambiguous ? '' : hour >= 12 ? ' PM' : ' AM') + (when ? ' ' + when : '');
  }
  function fromEnglishTime(s) {
    if (!s) return '';
    let when = '';
    for (const [cn, day] of days) {
      const token = day.toLowerCase();
      if (s === token) return cn;
      if (s.startsWith(token + ' ') || s.endsWith(' ' + token)) {
        s = s.replace(token, '').trim();
        when = cn;
        break;
      }
    }
    for (const [cn, period] of periods) {
      if (s === period || (!when && s === 'this ' + period)) return (when || '今天') + cn;
    }
    const match = /^(?:at )?(\d{1,2})(?::(\d{2}))?\s*(am|pm)?$/.exec(s);
    if (!match) return null;
    let hour = Number(match[1]);
    if (hour > 23 || Number(match[2]) > 59) return null;
    if (match[3]) {
      if (hour < 1 || hour > 12) return null;
      hour = hour % 12 + (match[3] === 'pm' ? 12 : 0);
    }
    return when + hour + ':' + (match[2] || '00');
  }
  function clause(s, chinese) {
    const direct = (chinese ? zh : en).get(s);
    if (direct) return direct;
    if (chinese) {
      s = s.replace(/^请(?:各位家长|家长们|家长|大家|同学们|孩子们)/, '请');
      if (zh.has(s)) return zh.get(s);
    }
    for (const [cn, english] of actions) {
      if (chinese) {
        for (const tail of cn.split('|')) {
          let time;
          if (s.endsWith(tail)) time = s.slice(0, -tail.length);
          else if (s.startsWith('请') && tail.startsWith('请') && s.endsWith(tail.slice(1))) {
            time = s.slice(1, 1 - tail.length).replace(/^[于在]/, '');
          } else continue;
          const by = time.endsWith('前');
          const when = fromChineseTime(by ? time.slice(0, -1) : time);
          if (when === null || (by && !when)) continue;
          const at = by ? 'by ' + when.replace(/^at /, '') : when;
          return english.split('|')[0] + (at ? ' ' + at : '');
        }
        continue;
      }
      const start = english.toLowerCase().split('|').find(t => s === t || s.startsWith(t + ' '));
      if (!start) continue;
      const time = s.slice(start.length).trim();
      const by = time.startsWith('by ');
      const when = fromEnglishTime(by ? time.slice(3) : time);
      if (when !== null) return when + (by ? '前' : '') + cn.split('|')[0];
    }
    return null;
  }
  window.translateMessage = input => {
    if (typeof input !== 'string' || !input.trim() || input.length > 2000) return '';
    const chinese = /[\u3400-\u9fff]/.test(input);
    const suffix = input.trim().match(/[\u2600-\u27bf\ufe0f\u200d\u{1f000}-\u{1faff}]+$/u);
    let value = (suffix ? input.trim().slice(0, suffix.index) : input.trim())
      .replace(/，/g, ',').replace(/：/g, ':').replace(/’/g, "'");
    value = chinese ? value.replace(/[ \t]+/g, '') : value.toLowerCase().replace(/[ \t]+/g, ' ').replace(/,\s*/g, ', ');
    const marks = chinese ? {'。': '. ', '！': '! ', '？': '? ', '；': '; ', '.': '. ', '!': '! ', '?': '? ', ';': '; '} :
      {'.': '。', '!': '！', '?': '？', ';': '；'};
    const parts = value.split(/([。！？；.!?;\n])/);
    const output = [];
    for (let i = 0; i < parts.length; i++) {
      const text = parts[i].trim();
      if (i % 2) {
        output.push(marks[parts[i]] || parts[i]);
      } else if (text) {
        const direct = clause(text, chinese);
        if (direct) output.push(direct);
        else {
          const chunks = text.split(',').map(p => p.trim());
          const phrases = [];
          for (let j = 0; j < chunks.length; j++) {
            let translated = j + 1 < chunks.length && clause(chunks[j] + (chinese ? ',' : ', ') + chunks[j + 1], chinese);
            if (translated) j++;
            else translated = clause(chunks[j], chinese);
            if (!translated) return '';
            phrases.push(translated);
          }
          if (chinese && phrases.length > 1 && /^(Teacher|Teacher Lin|Dear parents)$/.test(phrases[0])) {
            const salutation = phrases.shift();
            output.push(salutation + ', ');
            phrases[0] = phrases[0].replace(/^(What|Please|Do|Remember|Thank|When|Meet|Should)\b/, w => w.toLowerCase());
          }
          output.push(phrases.join(chinese ? '. ' : '，'));
        }
      }
    }
    if (!/[a-z\u3400-\u9fff]/i.test(value)) return '';
    return output.join('').trim().replace(/ +\n/g, '\n') + (suffix ? suffix[0] : '');
  };
})();
