/* Party Quest : cache hors ligne. Changer VERSION à chaque mise en ligne. */
const VERSION='pq-0.1.2';
const FILES=['./','index.html','legal.html','manifest.webmanifest','icon-192.png','icon-512.png','fonts/fonts.css',
 'fonts/pixelify-sans-latin-400-normal.woff2','fonts/pixelify-sans-latin-ext-400-normal.woff2',
 'fonts/press-start-2p-latin-400-normal.woff2','fonts/press-start-2p-latin-ext-400-normal.woff2'];
FILES.push('xlndr-son.js'); // module son commun (musique douce + bouton couper le son)
self.addEventListener('install',e=>{e.waitUntil(caches.open(VERSION).then(c=>c.addAll(FILES)).then(()=>self.skipWaiting()))});
self.addEventListener('activate',e=>{e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(n=>n!==VERSION).map(n=>caches.delete(n)))).then(()=>self.clients.claim()))});
self.addEventListener('fetch',e=>{if(e.request.method!=='GET'||new URL(e.request.url).origin!==location.origin)return;
 e.respondWith(caches.match(e.request,{ignoreSearch:true}).then(r=>r||fetch(e.request)))});
