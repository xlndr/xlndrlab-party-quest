// Test navigateur des raccourcis d’icône. Usage : node test/raccourcis.cjs (serveur sur :8080, ex. npx http-server www -p 8080)
const moteur = require('playwright')[process.env.NAVIGATEUR || 'chromium'];
(async () => {
  const b = await moteur.launch(); const p = await b.newPage({ viewport: { width: 390, height: 844 }, serviceWorkers: 'block' });
  await p.route(u => !String(u).startsWith('http://localhost:8080'), r => r.abort()); // rien vers la prod depuis les tests
  // Seuls les refus dus à la coupure des appels sortants sont ignorés ; une ressource locale manquante fait toujours échouer.
  const horsSite = m => (/Failed to load resource/.test(m.text()) && !String(m.location().url).startsWith('http://localhost:8080'))
    || (process.env.NAVIGATEUR === 'webkit' && /access control|Fetch API cannot load/i.test(m.text()));
  const errs = []; p.on('pageerror', e => (process.env.NAVIGATEUR === 'webkit' && /due to access control checks/.test(e.message)) || errs.push(e.message)) /* WebKit : requête coupée par un rechargement */; p.on('console', m => m.type() === 'error' && !horsSite(m) && errs.push(m.text()));
  const vis = async id => p.evaluate(i => { const e = document.getElementById(i); return !!e && getComputedStyle(e).display !== 'none' && !e.hidden; }, id);
  await p.goto('http://localhost:8080/?action=partie'); await p.waitForTimeout(600);
  if (!(await vis('setup'))) throw new Error('0 joueur·se : écran des joueur·ses attendu');
  if (new URL(p.url()).search) throw new Error('adresse non nettoyée');
  await p.evaluate(() => { st.players=[newPlayer(),newPlayer()]; save(); });
  await p.goto('http://localhost:8080/?action=partie'); await p.waitForTimeout(600);
  if (!(await vis('hub')) || await vis('title')) throw new Error('Nouvelle partie : salle attendue');
  await p.screenshot({ path: '/tmp/pq-hub.png' });
  await p.goto('http://localhost:8080/?action=av'); await p.waitForTimeout(600);
  if (!(await vis('panel')) || (await p.textContent('#pTitle')) !== 'Action ou Vérité') throw new Error('Action ou Vérité non ouvert');
  await p.screenshot({ path: '/tmp/pq-av.png' });
  await p.goto('http://localhost:8080/'); await p.waitForTimeout(500);
  if (!(await vis('title'))) throw new Error('ouverture normale : écran titre attendu');
  const log = await p.evaluate(() => JSON.parse(localStorage.getItem('pq_v1')).log.filter(e => e.e === 'raccourci').length);
  await b.close();
  if (log !== 3) throw new Error('journal raccourci=' + log);
  if (errs.length) { console.error(errs.join('\n')); process.exit(1); }
  console.log('Raccourcis OK (sans joueur·ses, nouvelle partie, action ou vérité, ouverture normale)');
})().catch(e => { console.error(e); process.exit(1); });
