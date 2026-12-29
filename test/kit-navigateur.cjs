// Test navigateur du kit. Usage : node test/kit-navigateur.cjs (serveur sur :8080, ex. python3 -m http.server 8080 -d www)
const moteur = require('playwright')[process.env.NAVIGATEUR || 'chromium'];
(async () => {
  const b = await moteur.launch(); const p = await b.newPage({ serviceWorkers: 'block' });
  await p.route(u => !String(u).startsWith('http://localhost:8080'), r => r.abort()); // rien vers la prod depuis les tests
  const errs = []; p.on('pageerror', e => (process.env.NAVIGATEUR === 'webkit' && /due to access control checks/.test(e.message)) || errs.push(e.message)) /* WebKit : requête coupée par un rechargement */;
  const fond = () => p.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue('--xk-fond').trim());
  await p.goto('http://localhost:8080/index.html'); await p.waitForTimeout(1200);
  await p.evaluate(() => XK.choisir('party-quest')); await p.waitForTimeout(300);
  if ((await fond()) !== '#1b1036') throw new Error('thème Party Quest non appliqué : ' + await fond());
  await p.evaluate(() => { XK.debloquer('pastel'); XK.choisir('pastel'); }); await p.waitForTimeout(500);
  if ((await fond()) !== '#f3e9ff') throw new Error('thème Pastel non appliqué : ' + await fond());
  await p.reload(); await p.waitForTimeout(800);
  if ((await fond()) !== '#f3e9ff') throw new Error('thème non gardé après rechargement');
  if (errs.length) throw new Error(errs.join('\n'));
  await b.close(); console.log('Kit OK (couleurs des thèmes appliquées et gardées)');
})().catch(e => { console.error(e.message); process.exit(1); });
