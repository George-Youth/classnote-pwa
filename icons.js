'use strict';
// Shared outline icons on a 24 × 24 grid.
const paths = {
  chat:'M5.4 18.2C3.2 16.6 2 14.5 2 11.6 2 6.5 6.1 3 12 3s10 3.5 10 8.6-4.4 8.7-10 8.7c-1.1 0-2.1-.1-3.2-.4L4 22z M7.5 10h9 M7.5 14h5.8',
  mail:'M4 4.8h16q2 0 2 2v11q0 2-2 2H4q-2 0-2-2v-11q0-2 2-2Z M2.7 6.2l8.2 6.5q1.1.8 2.2 0l8.2-6.5',
  doc:'M6.5 2.2H15l5 5V20q0 2-2 2H6q-2 0-2-2V4.2q0-2 2.5-2Z M14.5 2.2v5.5H20 M8 12h8 M8 16.3h6',
  work:'M4 6.5h16q2 0 2 2v10q0 2-2 2H4q-2 0-2-2v-10q0-2 2-2Z M8 6V5q0-2 2-2h4q2 0 2 2v1 M2 12q10 3 20 0 M12 12.5v3',
  book:'M5 2.7h13a2 2 0 0 1 2 2v14.6a2 2 0 0 1-2 2H5z M2.5 7H6 M2.5 12H6 M2.5 17H6 M15.2 9a2.6 2.6 0 1 1-5.2 0 2.6 2.6 0 0 1 5.2 0 M8.5 17q.6-3 4.1-3t4.1 3',
  plus:'M12 4v16M4 12h16', add:'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0 M12 6.8v10.4M6.8 12h10.4',
  back:'M15.5 3.5 7 12l8.5 8.5', next:'M9 5l7 7-7 7', close:'M5 5l14 14M5 19 19 5',
  search:'M18.4 10.6a7.8 7.8 0 1 1-15.6 0 7.8 7.8 0 0 1 15.6 0 M16.3 16.3l5.2 5.2',
  check:'M3.8 12.3l5.4 5.3L20.5 6.5', double:'M2 12l4 5 9-10 M11 15l2 2 9-10',
  mute:'M3 3l18 18M6 7Q5 8 5 11v3l-2 3h14M10 21h4 M9 5q3-2 6 0 4 2 4 6v2 M12 4V2',
  bell:'M5 11a7 7 0 0 1 14 0v3l2 3H3l2-3z M12 4V2 M10 21h4',
  person:'M16.5 8a4.5 4.5 0 1 1-9 0 4.5 4.5 0 1 1 9 0 M3.8 21q.8-7 8.2-7t8.2 7',
  group:'M12.5 8a4 4 0 1 1-8 0 4 4 0 1 1 8 0 M1.5 20q.5-6 7-6t7 6 M15.5 4.5a3.8 3.8 0 0 1 0 7.4 M17 14.5q5 .6 5.5 5.5',
  pin:'M8 4 19 2l3 3-2 11-3-3-6 5-1-5-5-1 6-5z M9 15l-6 6',
  top:'M12 21V7M5 14l7-7 7 7M4 3h16',
  smile:'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0 M8.5 9v1 M15.5 9v1 M7.5 14.5q4.5 6 9 0',
  signature:'M18.5 13a7.8 7.8 0 1 1-15.6 0 7.8 7.8 0 1 1 15.6 0 M8 11h.01M13.3 11h.01M7.6 14.4q3 4.6 6.1 0M17.4 4.2H22M19.7 1.9v4.6',
  faceDelete:'M9 4.8h12a1 1 0 0 1 1 1v12.4a1 1 0 0 1-1 1H9L2 12Z M11.5 9.5l5 5 M16.5 9.5l-5 5',
  swap:'M3 8h17l-4-4M21 16H4l4 4',
  photo:'M5 3.5h14q2 0 2 2v13q0 2-2 2H5q-2 0-2-2v-13q0-2 2-2Z M3 17l5.5-5.5 4.5 4.6 2.8-2.8L21 18.5 M17 8.3a1.8 1.8 0 1 1-3.6 0 1.8 1.8 0 0 1 3.6 0',
  video:'M4 5h10q2 0 2 2v10q0 2-2 2H4q-2 0-2-2V7q0-2 2-2Z M16 10l6-4v12l-6-4',
  folder:'M2 6q0-2 2-2h5l2 2h9q2 0 2 2v10q0 2-2 2H4q-2 0-2-2z M2 10h20',
  voice:'M5 10v4 M9 6v12 M13 3v18 M17 7v10 M21 10v4',
  audio:'M5 10q2 2 0 4 M9 6q5.8 6 0 12M14 3q9 9 0 18',
  voiceText:'M2 10q2 2 0 4 M5 7q5 5 0 10 M10 7h12 M15 3l1 2 M12 10q2 7 10 11 M20 7q-2 10-11 14',
  time:'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0 M12 6v6l4 2.5',
  edit:'M13 4H5q-2 0-2 2v13q0 2 2 2h13q2 0 2-2v-7 M8 16l1-4L18.5 2 22 5.5 12 15z M16 5l3 3',
  trash:'M3 6h18 M6 6l1 15h10l1-15 M9 6V3h6v3 M10 10v7 M14 10v7',
  copy:'M8 8h13v14H8z M16 5V2H3v14h2',
  forward:'M14 10c-6 0-10.2 2.3-11.6 10C2 10 5.5 6 14 6V2l8 6-8 6z',
  star:'M12 2l3 6.2 7 1-5 4.9 1.2 7-6.2-3.3-6.2 3.3 1.2-7-5-4.9 7-1Z',
  select:'M20.5 12a8.5 8.5 0 1 1-17 0 8.5 8.5 0 0 1 17 0 M8 12l3 3 5-6',
  quote:'M3 5h7v7l-4 6H3l3-6H3z M14 5h7v7l-4 6h-3l3-6h-3z',
  trans:'M2 6h13 M8 3v3 M5 9q1.5 4.5 6 6 M12 6Q11 13 2 18 M12 21l5-12 5 12 M14 17h6',
  undo:'M3 9h12a6 6 0 0 1 0 12h-5 M9 3 3 9l6 6',
  insert:'M3 5h18M3 19h18M9 12h6M12 9v6',
  save:'M12 2v13 M6 9l6 6 6-6 M3 15v5h18v-5',
  minus:'M5 12h14', at:'M17 9v5q0 4 4 0a9 9 0 1 0-4 6 M16 12a4 4 0 1 1-8 0 4 4 0 0 1 8 0',
  keyboard:'M2 5h20v14H2z M6 9h.1M10 9h.1M14 9h.1M18 9h.1M6 12h.1M10 12h.1M14 12h.1M18 12h.1M8 15.5h8',
  play:'M8 5v14l11-7z',
  more:'M4.3 12h.1 M12 12h.1 M19.6 12h.1',
  identity:'M2 4h20v16H2z M12 8a2.1 2.1 0 1 0 .1 0 M7.5 16q4.5-6 9 0 M2 9h2M2 15h2M20 9h2M20 15h2',
  smart:'M14 6a7 7 0 1 0 3 7 M16 16l5 5 M19 2v7 M15.5 5.5h7',
  down:'M5 9l7 7 7-7'
};
// Home-screen navigation, including the compact list controls.
const homeGlyphs = {
  chat:'<path d="M23 11.25c0 5.1-4.93 9.25-11 9.25-.88 0-1.69-.07-2.46-.24-.76-.16-1.42.04-2.08.35l-3.15 1.54.43-2.85a2.12 2.12 0 0 0-.68-1.91C2.17 15.72 1 13.6 1 11.25 1 6.14 5.93 2 12 2s11 4.14 11 9.25Z"/>',
  mail:'<rect x="2.75" y="2.75" width="18.5" height="17.5" rx="2.25"/><path d="M5.75 7.75 11 10.7q1 .56 2 0l5.25-2.95"/>',
  doc:'<rect x="2.75" y="2.75" width="18.5" height="18.5" rx="2.25"/><path stroke-linejoin="miter" d="M9.8 21.25 10.9 13.25H7.2L5.45 10h5.75l.37-2.85 6.25 6.1h-3.96l-1.1 8"/>',
  work:[[2.75,2.75],[14,2.75],[2.75,14],[14,14]].map(([x,y])=>`<rect x="${x}" y="${y}" width="7.25" height="7.25" rx="1.6"/>`).join(''),
  book:'<path d="M3.75 15.75v-2.5q0-1.5 1.5-1.5h13.5q1.5 0 1.5 1.5v2.5"/>'+
    [[9.25,2.75],[.75,15.75],[9.25,15.75],[17.75,15.75]].map(([x,y])=>`<rect x="${x}" y="${y}" width="5.5" height="5.5" rx="1.45"/>`).join(''),
  menu:'<path stroke-width="1.75" d="M6.125 8.25h11.75M6.125 15.75h7.75"/>',
  search:'<circle cx="10.75" cy="10.75" r="7.5"/><path d="m16.05 16.05 4.7 4.7"/>',
  add:'<circle cx="12" cy="12" r="8.75"/><path d="M8.1 12h7.8M12 8.1v7.8"/>',
  fold:'<path d="M7 7.25h15.25M7 12h15.25M7 16.75h15.25"/><path stroke-width="2" d="M2 7.25h.01M2 12h.01M2 16.75h.01"/>',
  muted:'<path fill="currentColor" stroke="none" d="M5.35 5.5A7 7 0 0 1 19 7.5V19ZM5 10.5V18l-1.5 3h12Z"/><path stroke-width="2" d="M2 2 22 22"/>'
};
function homeIcon(key, active=false) {
  const size=key==='muted'?12:24;
  const fill=key==='chat'&&active?'currentColor':'none';
  return `<svg aria-hidden="true" width="${size}" height="${size}" viewBox="0 0 24 24" fill="${fill}" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round">${homeGlyphs[key]||''}</svg>`;
}
const filterGlyphs=(()=>{
  const bubble='<path d="M33.5 0C33.5 16.3 18.5 29.5 0 29.5c-6 0-11.5-1.3-16.4-3.7l-11.1 3.7 2.1-10.2C-30.5 14.2-33.5 7.4-33.5 0c0-16.3 15-29.5 33.5-29.5S33.5-16.3 33.5 0Z"/>';
  const person='<path d="M0-29a11.6 11.6 0 0 1 11.6 11.6v6c0 5.5-1.9 8.3-4.1 12.3-2.2 4.4-1 10.1 3.5 12.5l15.8 7.5c4 1.9 6.1 8.1 2.1 8.1h-57.8c-4 0-1.9-6.2 2.1-8.1l15.8-7.5C-6.5 11-5.3 5.3-7.5.9-9.7-3.1-11.6-5.9-11.6-11.4v-6A11.6 11.6 0 0 1 0-29Z"/>';
  const dot=(x,y,r=4)=>`<circle cx="${x}" cy="${y}" r="${r}" fill="currentColor" stroke="none"/>`;
  return {
    all:bubble,
    unread:'<path stroke-linecap="butt" d="M8.5-29.5h-31a7 7 0 0 0-7 7v45a7 7 0 0 0 7 7h45a7 7 0 0 0 7-7v-31"/>'+dot(26,-26,10),
    mentions:'<ellipse cx="-1" cy="0" rx="13" ry="15.8" stroke-width="5.8"/><path d="M12.5-15.5v22c0 14.7 21 12 21-6.5A33.5 33.5 0 1 0 19 27.6"/>',
    direct:person,
    group:'<g transform="translate(-6 0)">'+person+'</g><path stroke-linecap="butt" d="M13.5-20.5c6 2.7 7.5 11.6 2 20.3-2.4 4.1-.4 8.4 3.2 10.1l10.6 5c2.7 1.3 4 3.7 4 6.5"/>',
    internal:bubble+dot(-16,0)+dot(0,0)+dot(16,0),
    external:'<path stroke-linecap="butt" d="M21-13.5C18.3-24 7-31.5-6-31.5c-15.2 0-27.5 10.5-27.5 23.5 0 6 2.7 11.5 7 15.6l-1.9 7.9 8-3 3.4 1M33.5 12c0 5.3-2.4 10-6 13.5l1.4 5.8-6.8-2.3A24 24 0 0 1 12 31.4C0 31.4-9.5 22.7-9.5 12S0-7.5 12-7.5 33.5 1.2 33.5 12Z"/>',
    star:'<path d="M0-34.5 9.2-10 34.5-8 15 9.2 21.2 34.5 0 20.6-21.2 34.5-15 9.2-34.5-8-9.2-10Z"/>',
    label:'<path d="M-26.5-25.5h40q4.5 0 7.4 3.8L35-3.8q3 3.8 0 7.6L20.9 21.7q-2.9 3.8-7.4 3.8h-40a7 7 0 0 1-7-7v-37a7 7 0 0 1 7-7Z"/>'+dot(16,0),
    calendar:'<rect x="-25.5" y="-25.5" width="51" height="51" rx="5"/><path d="M-25-13H25"/>'+[-14,0,14].map(x=>dot(x,-1,3)+dot(x,11,3)).join(''),
    todo:'<circle r="27.5"/><path d="M-13 3l6.3 6.3Q-6 10-5.3 9.3L12-8"/>',
    meeting:'<path stroke-linejoin="miter" d="M0-7.2-13.3-20.5-32.7-1.1a7.3 7.3 0 0 0 0 10.4l8.1 8.1 12.7-12.7L0-7.2l13.3-13.3L32.7-1.1a7.3 7.3 0 0 1 0 10.4l-8.1 8.1L13.3 6.1 2 17.4-11.2 4.2"/>'
  };
})();
function filterIcon(key,size=20) {
  // The three shortcut controls sit on a slightly tighter grid.
  const compact=key==='calendar'||key==='todo'||key==='meeting';
  const box=compact?'-36 -36 72 72':'-40 -40 80 80';
  return `<svg aria-hidden="true" width="${size}" height="${size}" viewBox="${box}" overflow="visible" fill="none" stroke="currentColor" stroke-width="5" stroke-linecap="round" stroke-linejoin="round">${filterGlyphs[key]||''}</svg>`;
}
function verifiedIcon(size=16){
  return `<svg aria-hidden="true" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke-linejoin="round" stroke-linecap="round"><path fill="#26c753" d="M12 1.5Q8.2 4.7 3 5.2v8.2q0 4.4 9 9.1 9-4.7 9-9.1V5.2Q15.8 4.7 12 1.5"/><path d="M8.7 12.3l2.2 2.1 4.6-4.6" stroke="#082716" stroke-width="2"/></svg>`;
}
function icon(name, size=22) {
  const solid = name === 'activeChat';
  return '<svg aria-hidden="true" width="'+size+'" height="'+size+'" viewBox="0 0 24 24" fill="'+(solid?'currentColor':'none')+'" stroke="currentColor" stroke-width="'+(name==='more'||name==='dots'?3.6:1.7)+'" stroke-linecap="round" stroke-linejoin="round"><path d="'+(solid?paths.chat.split(' M')[0]:paths[name])+'"/>'+(solid?'<path d="M7.5 10h9 M7.5 14h5.8" stroke="white"/>':'')+'</svg>';
}
