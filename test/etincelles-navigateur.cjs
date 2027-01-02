// Étincelles de soirée (T-287), vraie app, gabarits iPhone et Android, sans réseau.
// Usage : node test/etincelles-navigateur.cjs
const pw = require('playwright'), { devices } = pw; const http = require('node:http'), fs = require('node:fs'), path = require('node:path'), assert = require('node:assert');
const www = path.join(__dirname, '..', 'www'), types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.png': 'image/png', '.woff2': 'font/woff2' };
const site = http.createServer((q, r) => { const f = path.join(www, decodeURIComponent(q.url.split('?')[0]).replace(/\/$/, '/index.html')); if (!f.startsWith(www) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'content-type': types[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(r); });
(async () => {
  await new Promise(r => site.listen(0, '127.0.0.1', r)); const SITE = 'http://127.0.0.1:' + site.address().port;
  const nav = await pw[process.env.NAVIGATEUR || 'chromium'].launch();
  try {
    for (const nom of ['iPhone SE', 'Pixel 5']) {
      const ctx = await nav.newContext({ ...devices[nom] }), errs = [], dehors = [];
      await ctx.route(u => !String(u).startsWith(SITE), r => { dehors.push(r.request().method() + ' ' + r.request().url()); r.abort(); });
      const p = await ctx.newPage(); p.on('pageerror', e => (process.env.NAVIGATEUR === 'webkit' && /due to access control checks/.test(e.message)) || errs.push(e.message));
      const solde = () => p.evaluate(() => JSON.parse(localStorage.getItem('pq_etincelles') || '{"solde":0}').solde);
      await p.clock.setFixedTime(new Date(2026, 11, 31, 12, 0, 0)); /* la fête se termine le 1er/01/2027 : on joue le test pendant la fête, sinon il casse dès le 2 janvier */
      await p.goto(SITE + '/index.html?soiree=1'); await p.waitForSelector('#bEtin:not([hidden])', { state: 'attached' });
      assert.strictEqual(await solde(), 20, 'bienvenue +20'); assert.ok(!/soiree/.test(p.url()), 'paramètre retiré de l\'URL');
      await p.goto(SITE + '/index.html?soiree=1'); await p.waitForSelector('#bEtin:not([hidden])', { state: 'attached' }); assert.strictEqual(await solde(), 20, 'bienvenue une seule fois');
      await p.evaluate(() => { document.querySelector('#modal').classList.remove('on'); });
      await p.evaluate(() => { openMode('qui'); closeMode(); openMode('jamais'); });
      assert.strictEqual(await solde(), 30, 'premier lancement de 2 jeux (+5 chacun)');
      const rep = await p.evaluate(() => { openMode('qui'); const ok = ETIN.offrir('Test', () => {}); const t = document.querySelector('#mBox').textContent; document.querySelector('#etOui').click(); return { ok, t }; });
      assert.ok(rep.ok && /30 étincelles/.test(rep.t)); assert.strictEqual(await solde(), 0, 'dépense de 30');
      const pq = await p.evaluate(() => localStorage.getItem('pq_v1') || ''); assert.ok(!/etincelle|solde/i.test(pq), 'rien dans pq_v1');
      const inconnues = dehors.filter(u => !/^GET https:\/\/compte\.xlndrlab\.online\/api\/(reglages\/party-quest|pixous\/offres\?app=party-quest)$/.test(u)); assert.deepStrictEqual(inconnues, [], 'seules les 2 lectures existantes du compte (GET) sont permises : ' + inconnues.join(','));
      /* Après la fête (date réelle) : le lien ?soiree=1 explique que l'offre est finie, sans étincelles ni bouton ✨ */
      const ctx2 = await nav.newContext({ ...devices[nom] }), p2 = await ctx2.newPage(); await p2.clock.setFixedTime(new Date(2027, 0, 2, 12, 0, 0));
      await p2.goto(SITE + '/index.html?soiree=1'); await p2.locator('#etFin').waitFor();
      assert.match(await p2.locator('#mBox').innerText(), /offre du réveillon est finie/i); assert.strictEqual(await p2.locator('#bEtin').isHidden(), true, 'bouton ✨ caché après la fête');
      await p2.locator('#etFin').tap(); assert.strictEqual(await p2.evaluate(() => document.querySelector('#modal').classList.contains('on')), false); await ctx2.close();
      assert.deepStrictEqual(errs, [], nom); await ctx.close(); console.log('✅', nom);
    }
  } finally { await nav.close(); site.close(); }
})().catch(e => { console.error('ÉCHEC', e.stack); process.exitCode = 1; site.close(); });
