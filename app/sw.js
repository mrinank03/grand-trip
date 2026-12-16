/* Offline copy of the app shell. Map parts and photos live in ASSETS, which the page itself fills (see offline() in app.js).
   Bump V after changing fonts or vendor files; rename ASSETS in both files after changing the map or photos. */
const ASSETS='grand-trip-assets', V='grand-trip-core-10', pad=i=>String(i).padStart(2,'0');
const CORE=['./','index.html','app.css','app.js','data.js','geo.js','more.js','photos.js','icons.js','glyphs.js','img/scene.svg','manifest.webmanifest','img/icon.png','vendor/maplibre-gl.js','vendor/maplibre-gl.css','vendor/pmtiles.js',...['Figtree','Barlow-600','BarlowCondensed-700'].map(f=>`fonts/${f}.woff2`)];
self.addEventListener('install',e=>e.waitUntil(caches.open(V).then(c=>c.addAll(CORE.map(u=>new Request(u,{cache:'reload'})))).then(()=>self.skipWaiting())));
self.addEventListener('activate',e=>e.waitUntil((async()=>{for(const k of await caches.keys())if(k!==V&&k!==ASSETS)await caches.delete(k);await self.clients.claim()})()));
const net=(q,box)=>fetch(q).then(n=>{if(n.status===200){const c=n.clone();caches.open(box).then(k=>k.put(q,c))}return n});
self.addEventListener('fetch',e=>{const q=e.request,u=new URL(q.url);if(q.method!=='GET'||u.origin!==location.origin)return;
  const old=()=>caches.open(V).then(c=>c.match(q,{ignoreSearch:true})).then(r=>r||caches.match(q,{ignoreSearch:true})).then(r=>r||(q.mode==='navigate'?caches.match('index.html'):undefined));
  /* big files: saved copy first */
  if(/\/(map|photos|fonts|vendor)\//.test(u.pathname))return e.respondWith(old().then(r=>r||net(q,/\/(map|photos)\//.test(u.pathname)?ASSETS:V)));
  /* code and content: newest first, but fall back after 2.5 s so a weak subway signal never blocks the app */
  e.respondWith((async()=>{const fresh=net(q,V),saved=await old();if(!saved)return fresh;fresh.catch(()=>{});
    return Promise.race([fresh.catch(()=>saved),new Promise(r=>setTimeout(()=>r(saved),2500))])})())});
