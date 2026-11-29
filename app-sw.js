const CACHE='laneline-shell-v1';
const ROOT=new URL('./',self.location.href);
// Never cache APIs, credentials, videos, or swimmer datasets.
const ASSETS=['','index.html','mobile-app.js','mobile-app.css','performance.css','ui-media/app-icon-192.png','ui-media/app-icon-512.png'];
const allowed=new Set(ASSETS.map(p=>new URL(p,ROOT).href));
self.addEventListener('install',e=>e.waitUntil(caches.open(CACHE).then(c=>c.addAll(ASSETS.map(p=>new URL(p,ROOT).href)))));
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(k=>k.startsWith('laneline-shell-')&&k!==CACHE).map(k=>caches.delete(k))))));
self.addEventListener('fetch',e=>{
  if(e.request.method!=='GET'||!allowed.has(e.request.url))return;
  e.respondWith(fetch(e.request).then(response=>{if(response.ok){const copy=response.clone();e.waitUntil(caches.open(CACHE).then(c=>c.put(e.request,copy)));}return response;}).catch(()=>caches.match(e.request).then(cached=>cached||Response.error())));
});
