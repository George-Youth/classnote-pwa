const BUILD_ID='604ed28151f4ff968408';
const FILES=["launcher.svg","style.css","toolbar.css","marks.css","drawer.css","signatures.css","preferences.css","storage.css","students.css","student-book.css","student-info.css","group-picker.css","group-students.css","remarks.css","classes.css","enterprise.css","search.css","parent-phrases.css","parent-messages.css","choice-sheet.css","faces.css","avatars.js","icons.js","translate.js","data.js","motion.js","app.js","marks.js","toolbar.js","group-events.js","editors.js","drawer.js","preferences.js","storage.js","faces.js","messages.js","student-template.js","student-excel.js","students.js","classes.js","class-pages.js","student-import.js","student-book.js","student-info.js","contacts.js","signatures.js","remarks.js","group-students.js","spaces.js","enterprise.js","search-history.js","search.js","parent-phrases.js","parent-batch.js","parent-messages.js","choice-sheet.js","operations.js","avatars.svg","faces.png","manifest.webmanifest","ios.js","ios.css","pwa.js","pwa.css","./","apple-touch-icon.png","icon-192.png","icon-512.png","maskable-512.png"];
'use strict';
// BUILD_ID and FILES are prepended by scripts/build-pwa.cjs. Each installed
// version owns one complete cache. Never remove offline data for another app.
const scope=self.registration.scope;
const prefix='classnote-pwa:'+scope+':';
const cacheName=prefix+BUILD_ID;
const assets=new Set(FILES.map(file=>new URL(file,scope).href));

self.addEventListener('install',event=>{
  // An incomplete update fails atomically. Keep using the old worker until
  // every window closes so we never reload an unsaved form mid-edit.
  event.waitUntil((async()=>{
    const cache=await caches.open(cacheName);
    await cache.addAll([...assets].map(url=>new Request(url,{cache:'reload'})));
  })());
});

self.addEventListener('activate',event=>{
  event.waitUntil((async()=>{
    const obsolete=(await caches.keys()).filter(key=>key.startsWith(prefix)&&key!==cacheName);
    await Promise.all(obsolete.map(key=>caches.delete(key)));
    await self.clients.claim();
  })());
});

self.addEventListener('fetch',event=>{
  const req=event.request;
  if(req.method!=='GET'||req.headers.has('range'))return;
  const url=new URL(req.url);
  url.hash='';
  if(req.mode==='navigate'){
    url.search='';
    if(url.href===scope+'index.html')url.href=scope;
  }
  if(!assets.has(url.href))return;
  event.respondWith((async()=>{
    const cache=await caches.open(cacheName);
    const cached=await cache.match(url.href,{ignoreVary:true});
    return cached||fetch(req);
  })());
});
