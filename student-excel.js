'use strict';

const studentCRC32 = (() => {
  const table = Uint32Array.from({length:256}, (_, value) => {
    for (let i = 0; i < 8; i++) value = (value >>> 1) ^ (value & 1 ? 0xedb88320 : 0);
    return value;
  });
  return bytes => {
    let crc = -1;
    for (const b of bytes) crc = (crc >>> 8) ^ table[(crc ^ b) & 255];
    return ~crc >>> 0;
  };
})();

// Only the built-in template is rewritten. Keep existing entries compressed
// and update the two stored XML parts without a ZIP library in the WebView.
function studentTemplateFor(classes) {
  const source = Uint8Array.from(atob(studentTemplateBase64), c=>c.charCodeAt(0));
  if (!classes.length) return new Blob([source]);
  const labels = classes.map(c=>classLabel(c));
  const xmlText = label => label.replace(/_(?=x[a-f0-9]{4}_)/ig, '_x005F_')
    .replace(/[\x00-\x08\x0b-\x1f\ufffe\uffff]/g, c=>'_x'+c.charCodeAt(0).toString(16).padStart(4,'0')+'_')
    .replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;');
  const rows = labels.map((label,i)=>'<x:row r="'+(i+1)+'"><x:c r="A'+(i+1)+
    '" t="inlineStr"><x:is><x:t>'+xmlText(label)+'</x:t></x:is></x:c></x:row>').join('');
  const end = source.length-22, table = new DataView(source.buffer);
  const u16 = i=>table.getUint16(i,true), u32 = i=>table.getUint32(i,true);
  const directory = u32(end+16), parts = [];
  const decoder = new TextDecoder(), encoder = new TextEncoder();
  let offset=0;
  for(let c=directory; c<end; c+=46+u16(c+28)+u16(c+30)+u16(c+32)){
    const name = decoder.decode(source.subarray(c+46,c+46+u16(c+28)));
    const local = u32(c+42), start = local+30+u16(local+26)+u16(local+28);
    let data = source.subarray(start,start+u32(c+20));
    if(name==='xl/workbook.xml'||name==='xl/worksheets/sheet2.xml'){
      const text = decoder.decode(data);
      const xml = name==='xl/workbook.xml'
        ? text.replace('!$A$1:$A$1', ()=>'!$A$1:$A$'+labels.length)
        : text.replace('<x:sheetData/>', ()=>'<x:sheetData>'+rows+'</x:sheetData>');
      data=encoder.encode(xml);
      const crc=studentCRC32(data);
      for(const pos of [local+14,c+16]){
        table.setUint32(pos,crc,true);
        table.setUint32(pos+4,data.length,true);
        table.setUint32(pos+8,data.length,true);
      }
    }
    parts.push(source.subarray(local,start),data);
    table.setUint32(c+42,offset,true);
    offset+=start-local+data.length;
  }
  table.setUint32(end+16,offset,true);
  parts.push(source.subarray(directory));
  return new Blob(parts);
}

// Read just the parts needed from the first worksheet. Entries stay in memory
// and relationships are resolved against the ZIP directory, never the network.
async function readStudentExcel(file) {
  const MiB = 1024 * 1024;
  const fail = message => { throw new Error(message); };
  const corrupt = () => fail('Excel 文件不完整或格式有误，请重新另存为 .xlsx');
  const oversized = () => fail('表格内容过大，请仅保留所需列或拆分文件');
  if (!file || !file.size) fail('请选择有内容的 .xlsx 文件');
  if (file.name && !/\.xlsx$/i.test(file.name)) fail('请选择 .xlsx 文件，旧版 .xls 请先另存为 .xlsx');
  if (file.size > 5 * MiB) fail('Excel 文件不能超过 5 MB，请拆分后再导入');

  let bytes;
  try { bytes = new Uint8Array(await file.arrayBuffer()); }
  catch { fail('无法读取文件，请重新选择本机的 .xlsx 文件'); }
  if (bytes[0] === 0xd0 && bytes[1] === 0xcf) fail('请将表格另存为未加密的 .xlsx 文件');
  const view = new DataView(bytes.buffer);
  const u16 = i => view.getUint16(i, true);
  const u32 = i => view.getUint32(i, true);
  const utf8 = new TextDecoder('utf-8', {fatal:true});
  function decode(data) {
    try { return utf8.decode(data); }
    catch { corrupt(); }
  }

  // Central-directory sizes also work for archives using data descriptors.
  let end = bytes.length - 22;
  while (end >= Math.max(0, bytes.length - 65557) &&
         !(u32(end) === 0x06054b50 && end + 22 + u16(end + 20) === bytes.length)) end--;
  if (end < Math.max(0, bytes.length - 65557)) corrupt();
  const count = u16(end + 10), directory = u32(end + 16);
  if (count > 1024) oversized();
  if (u32(end + 4) || directory + u32(end + 12) !== end) corrupt();
  const entries = new Map();
  let pos = directory;
  for (let i = 0; i < count; i++) {
    if (pos + 46 > end || u32(pos) !== 0x02014b50) corrupt();
    const length = u16(pos + 28), start = pos + 46;
    const next = start + length + u16(pos + 30) + u16(pos + 32);
    if (next > end || length > 1024) corrupt();
    const name = decode(bytes.subarray(start, start + length));
    if (entries.has(name)) corrupt();
    entries.set(name, pos);
    pos = next;
  }
  if (pos !== end) corrupt();

  async function inflate(compressed, length) {
    let inflater;
    try { inflater = new DecompressionStream('deflate-raw'); }
    catch { fail('当前系统无法解压表格，请更新系统或浏览器，或改用手动添加'); }
    // Limit how much compressed input the browser receives in one transform,
    // so a tiny ZIP entry cannot inflate unchecked before the first read.
    let cursor = 0;
    const source = new ReadableStream({
      pull(controller) {
        if (cursor >= compressed.length) return controller.close();
        controller.enqueue(compressed.subarray(cursor, cursor + 4096));
        cursor += 4096;
      }
    });
    const reader = source.pipeThrough(inflater).getReader();
    const result = new Uint8Array(length);
    let offset = 0;
    try {
      for (;;) {
        const {done, value} = await reader.read();
        if (done) break;
        // Do not trust a forged uncompressed size even for small archives.
        if (offset + value.length > length) {
          await reader.cancel();
          corrupt();
        }
        result.set(value, offset);
        offset += value.length;
      }
    } catch { corrupt(); }
    if (offset !== length) corrupt();
    return result;
  }
  async function xml(path, root, limit = 512 * 1024) {
    const c = entries.get(path);
    if (c == null) corrupt();
    const method = u16(c + 10), size = u32(c + 24), local = u32(c + 42);
    if (size > limit) oversized();
    if (u16(c + 8) & 1) fail('请先取消 Excel 文件的打开密码');
    if (local + 30 > directory || u32(local) !== 0x04034b50 || u16(local + 8) !== method) corrupt();
    const start = local + 30 + u16(local + 26) + u16(local + 28);
    const stop = start + u32(c + 20);
    if (stop > directory || (method !== 0 && method !== 8)) corrupt();
    let data = bytes.subarray(start, stop);
    if (method === 8) data = await inflate(data, size);
    if (data.length !== size) corrupt();
    if (studentCRC32(data) !== u32(c + 16)) corrupt();
    const text = decode(data);
    if (/<!DOCTYPE|<!ENTITY/i.test(text)) corrupt();
    // Eight inline strings use 50 tags per row. Allow the sheet header and
    // formatting outside the 5,000 data rows while bounding the DOM size.
    const maxTags = root === 'worksheet' ? 250000 + 1024 : 220000;
    let tags = 0;
    for (let i = text.indexOf('<'); i >= 0; i = text.indexOf('<', i + 1)) {
      if (++tags > maxTags) oversized();
    }
    const doc = new DOMParser().parseFromString(text, 'application/xml');
    if (doc.documentElement?.localName !== root || doc.getElementsByTagName('parsererror').length) corrupt();
    return doc.documentElement;
  }

  const all = (node, tag) => node.getElementsByTagNameNS('*', tag);
  const book = await xml('xl/workbook.xml', 'workbook');
  const sheet = all(book, 'sheet')[0];
  if (!sheet) fail('Excel 文件中没有工作表');
  const id = Array.from(sheet.attributes).find(a => a.localName === 'id')?.value;
  const rels = await xml('xl/_rels/workbook.xml.rels', 'Relationships');
  let sheetPath, stringsPath = 'xl/sharedStrings.xml';
  for (const rel of all(rels, 'Relationship')) {
    const selected = id && rel.getAttribute('Id') === id;
    if (!selected && !rel.getAttribute('Type')?.endsWith('/sharedStrings')) continue;
    const target = rel.getAttribute('Target');
    if (!target || rel.getAttribute('TargetMode') === 'External' || /[:\\]/.test(target)) corrupt();
    const path = (target.startsWith('/') ? target.slice(1) : 'xl/' + target).replace(/\/\.\//g, '/');
    if (selected) sheetPath = path;
    else stringsPath = path;
  }
  if (!sheetPath) corrupt();

  function richText(node) {
    if (!node) return '';
    // Ignore phonetic guides (<rPh>) inserted by East Asian Excel versions.
    let text = '';
    for (const el of node.children) {
      if (el.localName === 't') text += el.textContent;
      if (el.localName === 'r') text += all(el, 't')[0]?.textContent || '';
    }
    return text.replace(/_x([a-f0-9]{4})_/ig, (_, code) => String.fromCharCode(parseInt(code, 16))).trim();
  }
  const strings = [];
  if (entries.has(stringsPath)) {
    const sst = await xml(stringsPath, 'sst', 4 * MiB);
    for (const item of all(sst, 'si')) strings.push(richText(item));
  }
  function value(cell, line, title) {
    const type = cell.getAttribute('t');
    const raw = all(cell, 'v')[0]?.textContent.trim() || '';
    if (type === 'inlineStr') return richText(all(cell, 'is')[0]);
    if (type === 'e' || (!raw && all(cell, 'f').length)) fail('第 ' + line + ' 行有错误或未计算的公式，请粘贴为值');
    // A native Excel clock time is a fraction of one day. Literal text
    // (including weekly schedules and numeric strings) is never converted.
    if (title === '时间' && raw && (!type || type === 'n')) {
      const day = Number(raw);
      if (day >= 0 && day < 1) {
        const seconds = Math.round(day * 86400) % 86400;
        const parts = [Math.floor(seconds / 3600), Math.floor(seconds / 60) % 60];
        if (seconds % 60) parts.push(seconds % 60);
        return parts.map(part => String(part).padStart(2, '0')).join(':');
      }
    }
    if (type !== 's' || !raw) return raw;
    if (!/^\d+$/.test(raw) || strings[Number(raw)] == null) fail('第 ' + line + ' 行包含无法读取的文本');
    return strings[Number(raw)];
  }

  const worksheet = await xml(sheetPath, 'worksheet', 6 * MiB);
  const data = all(worksheet, 'sheetData')[0];
  const required = ['学员姓名', '群发昵称', 'TA的身份'];
  const header = [...required, '校区', '年级', '班型', '时间', '所在班级', '性别'];
  const headerError = () => fail('请在第 1 行填写表头「学员姓名」「群发昵称」「TA的身份」');
  if (!data?.childElementCount) headerError();
  const columns = new Map(), students = [], classes = new Map(), withoutGrade = new Map();
  function indexClass(index, key, record) {
    if (key) index.set(key, index.has(key) ? null : record);
  }
  function matchClass(key, line) {
    const record = classes.has(key) ? classes.get(key) : withoutGrade.get(key);
    if (record === null) fail('第 ' + line + ' 行的「所在班级」匹配到多个同名班级，请明确年级后重新导入');
    return record;
  }
  let line = 0;
  for (const row of data.children) {
    if (row.localName !== 'row') continue;
    const n = Number(row.getAttribute('r') || line + 1);
    if (!Number.isInteger(n) || n <= line || n > 1048576) corrupt();
    if (!line && n !== 1) headerError();
    line = n;
    const fields = Array(header.length).fill('');
    let column = 0;
    for (const cell of row.children) {
      if (cell.localName !== 'c') continue;
      const ref = cell.getAttribute('r');
      if (ref) {
        const match = /^([A-Z]{1,3})(\d+)$/.exec(ref);
        if (!match || Number(match[2]) !== line) corrupt();
        column = 0;
        for (const ch of match[1]) column = column * 26 + ch.charCodeAt(0) - 64;
      } else column++;
      if (line === 1) {
        const title = value(cell, line);
        if (!header.includes(title)) continue;
        if (columns.has(title)) fail('第 1 行表头「' + title + '」重复');
        columns.set(title, column);
      } else {
        const index = header.findIndex(title => columns.get(title) === column);
        if (index !== -1) fields[index] = value(cell, line, header[index]);
      }
    }
    if (line === 1) {
      if (required.some(title => !columns.has(title))) headerError();
      const key = columns.has('所在班级') ? classLabel : scheduleKey;
      for (const entry of state.classes) {
        indexClass(classes, key(entry), entry);
        // Older downloads had no grade. Check those labels only after an
        // exact lookup, and never guess between classes in different grades.
        if (entry.grade) indexClass(withoutGrade, key({...entry, grade:''}), entry);
      }
    }
    if (!fields.some(Boolean)) continue;
    const [name, nickname, identity, campus, grade, classType, time, label, gender] = fields;
    const role = identity || '家长';
    if (!name) fail('第 ' + line + ' 行缺少学员姓名');
    const tooLong = fields.findIndex((text,i) => header[i]!=='所在班级' && text.length > 64);
    if (tooLong !== -1) fail('第 ' + line + ' 行的「' + header[tooLong] + '」超过 64 个字符');
    if (!STUDENT_ROLES.includes(role)) fail('第 ' + line + ' 行的「TA的身份」不在可选范围内');
    if (gender && gender !== '男' && gender !== '女') fail('第 ' + line + ' 行的「性别」请填写男或女，也可留空');
    if (students.length === 5000) fail('每次最多导入 5000 条学员记录，请拆分表格');
    const student = {name, nickname, role};
    if (gender) student.gender = gender;
    if (columns.has('所在班级')) {
      if (campus || grade || classType || time) fail('第 ' + line + ' 行请勿混用「所在班级」与校区、年级、班型、时间列');
      const record = matchClass(label, line);
      if (label && !record) fail('第 ' + line + ' 行的「所在班级」未找到，请从当前企业下载最新模板后重新选择');
      student.classId = record?.id || '';
    } else {
      Object.assign(student, {campus, grade, classType, time});
      if (!grade && (campus || classType || time)) student.grade = matchClass(scheduleKey(student), line)?.grade || '';
    }
    students.push(student);
  }
  if (!students.length) fail('表格里没有可导入的学员，请从第 2 行开始填写');
  return students;
}
