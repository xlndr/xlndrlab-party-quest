/* Base de thés (hors ligne) + recherche. Temps et températures indicatifs (infusion à l'occidentale) : la boîte du thé prime. */
(function(){
const T=[
["Thé vert (sencha)",80,120,"sencha vert japonais"],["Gunpowder",80,180,"the a la menthe marocain gunpowder"],["Jasmin",80,180,"jasmin vert parfume"],
["Genmaicha",80,180,"riz grille genmaicha"],["Gyokuro",60,120,"gyokuro"],["Thé blanc",80,240,"blanc pai mu tan bai mudan aiguilles d argent silver needle"],
["Thé noir",95,180,"noir black"],["Earl Grey",95,240,"earl grey bergamote"],["English Breakfast",95,240,"english breakfast petit dejeuner"],
["Darjeeling",90,180,"darjeeling"],["Assam",95,240,"assam"],["Ceylan",95,240,"ceylan ceylon sri lanka"],["Lapsang souchong",95,240,"lapsang souchong fume"],
["Oolong",90,240,"oolong wulong tie guan yin"],["Pu-erh",95,240,"puerh pu erh puer"],["Thé chai",95,300,"chai masala epice"],
["Rooibos",100,420,"rooibos redbush"],["Menthe",100,300,"menthe poivree mint"],["Camomille",100,300,"camomille chamomile"],
["Verveine",100,420,"verveine"],["Tilleul",100,420,"tilleul"],["Gingembre",100,600,"gingembre ginger"],["Hibiscus",100,300,"hibiscus bissap karkade"],["Fruits rouges",100,420,"fruits rouges tisane fruitee"]];
const norm=s=>s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[^a-z0-9 ]+/g,' ').replace(/\s+/g,' ').trim();
function lev(a,b){const d=[];for(let i=0;i<=a.length;i++){d[i]=[i]}for(let j=0;j<=b.length;j++)d[0][j]=j;
 for(let i=1;i<=a.length;i++)for(let j=1;j<=b.length;j++)d[i][j]=Math.min(d[i-1][j]+1,d[i][j-1]+1,d[i-1][j-1]+(a[i-1]==b[j-1]?0:1));return d[a.length][b.length]}
const DB=T.map(([n,t,s,al])=>({n,t,s,w:norm(n+' '+al).split(' ')}));
function score(e,q){let sc=0;for(const qt of q){let best=0;for(const w of e.w){let v=0;
  if(w==qt)v=3;else if(qt.length>=2&&w.startsWith(qt))v=2;else if(qt.length>=3&&w.includes(qt))v=1.5;
  else if(qt.length>=4&&lev(w,qt)<=(qt.length>=7?2:1))v=1;best=Math.max(best,v)}
  if(!best)return 0;sc+=best}return sc}
function find(text){const q=norm(text).split(' ').filter(Boolean);if(!q.length)return[];
 return DB.map(e=>[score(e,q),e]).filter(x=>x[0]>0).sort((a,b)=>b[0]-a[0]).map(x=>x[1]).slice(0,5)}
const fm=s=>s%60?Math.floor(s/60)+' min '+s%60+' s':s/60+' min';
function label(e){return e.n+' · '+e.t+' °C · '+fm(e.s)}
function go(e){start(e.s,e.n+' ('+e.t+' °C)')}
const box=document.createElement('div');box.id='search';
box.innerHTML='<input id="q" type="search" autocomplete="off" autocapitalize="none" enterkeyhint="go" aria-label="Nom du thé" placeholder="🔍 Nom du thé (ex. earl grey)"><div id="res"></div>';
const st=document.createElement('style');st.textContent='#search{margin-top:12px}#q{width:100%;font-size:1.2rem;padding:12px;border-radius:14px;border:0}#res{display:flex;flex-direction:column;gap:8px;margin-top:8px}#res button{font-size:1rem;text-align:left;padding:12px 14px;border-radius:14px;background:#3a4a41;color:#f3ecd8;font-weight:600}#res button small{display:inline;margin-left:6px}body.on #search{display:none}';
document.head.appendChild(st);const more=document.getElementById('more');more.parentNode.insertBefore(box,more);
const q=document.getElementById('q'),res=document.getElementById('res');
function draw(){res.textContent='';const f=find(q.value);
 if(q.value.trim()&&!f.length){res.textContent='Pas trouvé : essaie un autre nom, ou une durée libre.';return}
 f.forEach(e=>{const b=document.createElement('button');b.textContent=label(e);b.onclick=()=>go(e);res.appendChild(b)})}
q.addEventListener('input',draw);
q.addEventListener('keydown',ev=>{if(ev.key==='Enter'){const f=find(q.value);if(f[0])go(f[0])}});
window.xlndrThes={find,DB};
const p=new URLSearchParams(location.search).get('the');if(p){const f=find(p);if(f[0]){history.replaceState(0,'','./');go(f[0])}}
})();
