/* Party Quest : cache hors ligne. Changer VERSION à chaque mise en ligne. */
const VERSION='pq-0.3.5';
const FILES=['./','index.html','legal.html','manifest.webmanifest','icon-192.png','icon-512.png','fonts/fonts.css',
 'fonts/pixelify-sans-latin-400-normal.woff2','fonts/pixelify-sans-latin-ext-400-normal.woff2',
 'fonts/press-start-2p-latin-400-normal.woff2','fonts/press-start-2p-latin-ext-400-normal.woff2'];
// Kit commun xlndr lab : cœur, modules (son, saison) et tous les thèmes listés dans kit/themes/themes.json.
FILES.push('xlndr-compte.js','kit/xlndr-kit.js','kit/modules/xlndr-son.js','kit/modules/saison.js','kit/droits.js','kit/modules/droits-calcul.js','kit/modules/xlndr-pixous.js','kit/modules/xlndr-labo.js','kit/collecte.json','kit/themes/themes.json');
// Un thème manquant ou un index illisible ne doit jamais faire échouer l'installation.
const themesCss=()=>fetch('kit/themes/themes.json',{cache:'no-cache'}).then(r=>r.ok?r.json():{themes:[]})
 .then(j=>(j.themes||[]).map(t=>'kit/themes/'+t.id+'/theme.css')).catch(()=>[]);
self.addEventListener('install',e=>{e.waitUntil(caches.open(VERSION).then(c=>c.addAll(FILES).then(themesCss).then(l=>Promise.allSettled(l.map(u=>c.add(u))))).then(()=>self.skipWaiting()))});
self.addEventListener('activate',e=>{e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(n=>n!==VERSION).map(n=>caches.delete(n)))).then(()=>self.clients.claim()))});
self.addEventListener('fetch',e=>{if(e.request.method!=='GET'||new URL(e.request.url).origin!==location.origin)return;
 // Pages HTML : réseau d'abord (la mise à jour arrive dès la 1re ouverture), cache si hors ligne. Le reste : cache d'abord.
 if(e.request.mode==='navigate'||e.request.destination==='document'){
  e.respondWith(fetch(e.request).then(r=>{if(r.ok&&r.type==='basic'){const c=r.clone();e.waitUntil(caches.open(VERSION).then(k=>k.put(e.request,c)))}return r})
   .catch(()=>caches.match(e.request,{ignoreSearch:true}).then(r=>r||caches.match('index.html'))));return}
 e.respondWith(caches.match(e.request,{ignoreSearch:true}).then(r=>r||fetch(e.request)))});
