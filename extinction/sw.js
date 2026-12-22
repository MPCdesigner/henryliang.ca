// Offline copy of the Extinction Chess web app. web.cjs fills in the version and the file list.
const VERSION="3a443dc69a9e";
const PREFIX='extinction-chess-';
const CACHE=PREFIX+VERSION;
const FILES=["index.html","style.css","art.js","rules.js","engine.js","app.js","web.css","web.js","apple-touch-icon.png","icon-192.png","icon-512.png","icon-maskable-512.png","manifest.webmanifest"];

self.addEventListener('install',event=>{
  // Bypass the browser's HTTP cache so a new version never mixes in old files.
  event.waitUntil(caches.open(CACHE)
    .then(cache=>cache.addAll(FILES.map(file=>new Request(file,{cache:'reload'}))))
    .then(()=>self.skipWaiting()));
});

self.addEventListener('activate',event=>{
  event.waitUntil(caches.keys()
    .then(keys=>Promise.all(keys.filter(key=>key.startsWith(PREFIX) && key!==CACHE).map(key=>caches.delete(key))))
    .then(()=>self.clients.claim()));
});

self.addEventListener('fetch',event=>{
  const request=event.request;
  if(request.method!=='GET' || new URL(request.url).origin!==location.origin) return;
  // Serve this version's files. Opening the app at any address in its folder shows the game.
  event.respondWith(caches.open(CACHE)
    .then(cache=>cache.match(request.mode==='navigate'?'index.html':request,{ignoreSearch:true}))
    .then(hit=>hit || fetch(request)));
});
