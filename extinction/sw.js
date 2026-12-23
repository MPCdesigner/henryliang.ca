// Offline copy of the Extinction Chess web app. web.cjs fills in the version and the file list.
const VERSION="b6ecf94dd706";
const PREFIX='extinction-chess-';
const CACHE=PREFIX+VERSION;
const FILES=["./","style.css","art.js","rules.js","engine.js","app.js","web.css","web.js","apple-touch-icon.png","icon-192.png","icon-512.png","icon-maskable-512.png","manifest.webmanifest"];
// The page is stored under the folder address players open ('./'), not under index.html.
const PAGE='./';

self.addEventListener('install',event=>{
  event.waitUntil(caches.open(CACHE).then(cache=>Promise.all(FILES.map(async file=>{
    // Bypass the HTTP cache so a new version never mixes in old files.
    const response=await fetch(new Request(file,{cache:'reload'}));
    if(!response.ok) throw Error(file+' returned '+response.status);
    // Browsers refuse to open a page from a response that went through a redirect, and some hosts
    // redirect (henryliang.ca sends index.html to the folder address). Store a clean copy instead.
    await cache.put(file,response.redirected?new Response(await response.blob(),{status:200,
      headers:{'Content-Type':response.headers.get('Content-Type') || 'text/html; charset=utf-8'}}):response);
  }))).then(()=>self.skipWaiting()));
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
    .then(cache=>cache.match(request.mode==='navigate'?PAGE:request,{ignoreSearch:true}))
    .then(hit=>hit || fetch(request)));
});
