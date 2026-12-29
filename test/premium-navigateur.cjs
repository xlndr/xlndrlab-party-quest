// Premium lu dans le catalogue (T-236), dans la vraie app, gabarits iPhone et Android, hors serveur du compte.
// Usage : node test/premium-navigateur.cjs
const pw = require('playwright'), { devices } = pw; const http = require('node:http'), fs = require('node:fs'), path = require('node:path'), assert = require('node:assert');
const www = path.join(__dirname, '..', 'www'), types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.png': 'image/png', '.woff2': 'font/woff2' };
const site = http.createServer((q, r) => { const f = path.join(www, decodeURIComponent(q.url.split('?')[0]).replace(/\/$/, '/index.html')); if (!f.startsWith(www) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'content-type': types[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(r); });
(async () => {
  await new Promise(r => site.listen(0, '127.0.0.1', r)); const SITE = 'http://127.0.0.1:' + site.address().port;
  const nav = await pw[process.env.NAVIGATEUR || 'chromium'].launch();
  try {
    for (const nom of ['iPhone SE', 'Pixel 5']) {
      const ctx = await nav.newContext({ ...devices[nom] }), errs = [];
      await ctx.route(u => !String(u).startsWith(SITE), r => r.abort());
      const p = await ctx.newPage(); p.on('pageerror', e => (process.env.NAVIGATEUR === 'webkit' && /due to access control checks/.test(e.message)) || errs.push(e.message)) /* WebKit : requête coupée par un rechargement */;
      const verrous = () => p.evaluate(() => ['qui', 'jamais', 'av'].map(id => { cur = { id, cards: 0, pack: 'Gratuit' }; const n = packBar(id, () => {}); const b = (n || document.querySelector('.packs')); return b ? b.querySelectorAll('.lock').length : -1; }));
      const libre = () => p.evaluate(() => { cur = { id: 'qui', cards: st.freeLimit, pack: 'Gratuit' }; const l = countCard(); closeModal(); return l; });
      const poser = r => p.evaluate(x => { x ? localStorage.setItem('xlndr_compte_v1', JSON.stringify(x)) : localStorage.removeItem('xlndr_compte_v1'); }, r && { token: 'x.' + Buffer.from('{"exp":9999999999}').toString('base64') + '.x', record: { id: 'u1', email: 'lea@exemple.fr', ...r } });
      const charger = async () => { await p.goto(SITE + '/index.html'); await p.waitForFunction(() => window.XlndrPixous && window.XlndrDroits && window.XLNDR_DROITS); };
      await charger(); const fermes = await verrous(); assert.deepStrictEqual(fermes, [3, 2, 2], 'sans compte : tous les packs fermés'); assert.strictEqual(await libre(), false);
      await poser({ premium: true, premium_versions: { 'party-quest': '0.3.3' } }); await charger();
      assert.deepStrictEqual(await verrous(), [0, 0, 0], 'premium : packs ouverts'); assert.strictEqual(await libre(), true); assert.strictEqual(await p.textContent('#bCompte'), 'Premium');
      assert.strictEqual(await p.evaluate(() => XlndrPixous.possede('theme:pastel')), false, 'thème pas compris');
      // vrai hors ligne : page servie par le service worker, réseau coupé
      await p.evaluate(() => navigator.serviceWorker.register('sw.js').then(() => navigator.serviceWorker.ready).then(() => true)); // l’app ne l’enregistre qu’en https
      await p.waitForFunction(async () => (await caches.match('kit/droits.js', { ignoreSearch: true })) && (await caches.match('kit/modules/droits-calcul.js', { ignoreSearch: true })));
      // Playwright WebKit plante sur un rechargement hors ligne (« internal error ») : cette étape reste à essayer sur un vrai iPhone.
      if (nav.browserType().name() === 'webkit') console.log('⚠ hors ligne NON vérifié sous WebKit (' + nom + ')');
      else { await p.reload(); await ctx.setOffline(true); await p.reload(); await p.waitForFunction(() => window.XlndrPixous && window.XLNDR_DROITS); assert.deepStrictEqual(await verrous(), [0, 0, 0], 'hors ligne'); await ctx.setOffline(false); }
      await p.evaluate(() => XlndrCompte.rendrePremium(true)); assert.deepStrictEqual(await verrous(), fermes, 'premium rendu'); await p.evaluate(() => XlndrCompte.rendrePremium(false)); assert.deepStrictEqual(await verrous(), [0, 0, 0]);
      assert.deepStrictEqual(errs, [], nom); await ctx.close(); console.log('✅', nom);
    }
  } finally { await nav.close(); site.close(); }
})().catch(e => { console.error('ÉCHEC', e.stack); process.exitCode = 1; site.close(); });
