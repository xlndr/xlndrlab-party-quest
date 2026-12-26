/* Bouton micro (reconnaissance vocale du navigateur). Rien n'est envoyé à xlndr lab.
 * Accord explicite au premier usage (niveau 3, par finalité), retirable. Masqué si le navigateur ne sait pas faire. */
(function(){
const SR=window.SpeechRecognition||window.webkitSpeechRecognition,box=document.getElementById('search'),q=document.getElementById('q');
if(!SR||!box||!q||!window.xlndrThes)return;
const K='xlndr-voix-the',V=1,SIX=182*864e5;
const lire=()=>{try{return JSON.parse(localStorage.getItem(K))}catch(e){return null}};
const ecrire=o=>{try{localStorage.setItem(K,JSON.stringify(Object.assign(o,{v:V,date:Date.now()})))}catch(e){}};
const accord=()=>{const c=lire();return !!(c&&c.v===V&&c.ok&&Date.now()-c.date<SIX)};
const st=document.createElement('style');st.textContent='#vrow{display:flex;gap:8px}#vrow #q{flex:1;min-width:0}#mic{font-size:1.5rem;padding:0 16px;border-radius:14px;min-height:48px}#mic.on{background:#c0583f}#vmsg{margin-top:8px;font-size:.95rem;opacity:.9}#vmsg button{font-size:1rem;padding:12px 16px;border-radius:14px;margin:8px 8px 0 0;width:8.5rem}#vret{background:none;color:#f3ecd8;text-decoration:underline;font-size:.85rem;font-weight:400;padding:6px 0;opacity:.7}body.on #vmsg,body.on #vret{display:none}';document.head.appendChild(st);
const row=document.createElement('div');row.id='vrow';q.parentNode.insertBefore(row,q);row.appendChild(q);
const mic=document.createElement('button');mic.id='mic';mic.type='button';mic.textContent='🎤';mic.setAttribute('aria-label','Dire le nom du thé');row.appendChild(mic);
const msg=document.createElement('div');msg.id='vmsg';msg.setAttribute('aria-live','polite');box.appendChild(msg);
function say(t){msg.textContent=t}
const vret=document.createElement('button');vret.id='vret';vret.type='button';vret.textContent='Retirer mon accord pour la voix';vret.onclick=()=>{ecrire({ok:false});say('Accord retiré.');maj()};box.appendChild(vret);
function maj(){vret.style.display=accord()?'':'none'}maj();
function demander(){msg.textContent='';const p=document.createElement('div');
 p.textContent='🎤 La voix est transformée en texte par le service vocal de ton navigateur (Google sur Chrome, Apple sur Safari), pas par xlndr lab : on ne l\'enregistre pas et on ne la reçoit pas. Tu peux retirer ton accord à tout moment. Tu peux aussi taper le nom ou utiliser la dictée de ton clavier.';
 msg.appendChild(p);
 for(const [t,ok] of [['Refuser',false],['Accepter',true]]){const b=document.createElement('button');b.textContent=t;b.onclick=()=>{ecrire({ok});maj();if(ok){say('');ecouter()}else say('D\'accord, la voix reste coupée.')};msg.appendChild(b)}}
function comprendre(alts){
 for(const a of alts){const m=a.toLowerCase().match(/(\d+(?:[.,]\d+)?)\s*(minutes?|min|secondes?|sec)\b/);
  if(m){const n=parseFloat(m[1].replace(',','.')),s=/^s/.test(m[2])?n:n*60;if(s>0&&s<=21600){start(Math.round(s),'Minuteur '+m[1]+' '+(/^s/.test(m[2])?'s':'min'));return true}}}
 for(const a of alts){const f=xlndrThes.find(a);if(f[0]){start(f[0].s,f[0].n+' ('+f[0].t+' °C)');return true}}
 q.value=alts[0]||'';q.dispatchEvent(new Event('input'));return false}
function ecouter(){let r;try{r=new SR()}catch(e){say('Micro indisponible ici.');return}
 r.lang='fr-FR';r.interimResults=false;r.maxAlternatives=3;r.continuous=false;
 r.onstart=()=>{mic.classList.add('on');say('Je t\'écoute… dis « Earl Grey » ou « 3 minutes ».')};
 r.onend=()=>{mic.classList.remove('on')};
 r.onerror=e=>{const c=e.error;say(c==='not-allowed'||c==='service-not-allowed'?'Micro refusé : autorise-le dans les réglages du navigateur, ou tape le nom.':c==='no-speech'?'Je n\'ai rien entendu. Réessaie.':c==='network'?'Pas de réseau pour la voix : tape le nom.':'La voix n\'a pas marché ici : tape le nom.')};
 r.onresult=e=>{const alts=[...e.results[0]].map(x=>x.transcript);msg.textContent='';if(!comprendre(alts)){say('Entendu : « '+alts[0]+' ». Pas reconnu : choisis ci-dessus ou réessaie.');}};
 try{r.start()}catch(e){say('Micro indisponible ici.')}}
mic.onclick=()=>{if(accord()){msg.textContent='';ecouter()}else demander()};
})();
