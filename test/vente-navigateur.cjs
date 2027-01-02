// T-156 : l'écran d'achat, dans la vraie app, sous Chrome et Safari (WebKit), iPhone et Android.
// Prouve : (1) vente coupée = aucun achat, ni case, ni lien ; (2) brouillon des CGV absent en ligne ; (3) mode test = écran à deux cases, bouton bloqué tant qu'elles ne sont pas cochées ;
// (4) jamais dans l'app Android. Usage : node test/vente-navigateur.cjs   (NAVIGATEUR=webkit pour Safari)
const pw = require('playwright'), { devices } = pw; const http = require('node:http'), fs = require('node:fs'), path = require('node:path'), assert = require('node:assert');
const www = path.join(__dirname, '..', 'www'), types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.png': 'image/png', '.woff2': 'font/woff2', '.webmanifest': 'application/manifest+json' };
const site = http.createServer((q, r) => { const f = path.join(www, decodeURIComponent(q.url.split('?')[0]).replace(/\/$/, '/index.html')); if (!f.startsWith(www) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { r.writeHead(404); return r.end('non'); } r.writeHead(200, { 'content-type': types[path.extname(f)] || 'application/octet-stream' }); r.end(fs.readFileSync(f)); });
const LIEN = 'https://paiement.exemple.test/p/';
(async () => {
  await new Promise(r => site.listen(0, '127.0.0.1', r)); const SITE = 'http://127.0.0.1:' + site.address().port;
  const nav = await pw[process.env.NAVIGATEUR || 'chromium'].launch();
  const cfgTest = () => { const c = JSON.parse(fs.readFileSync(path.join(www, 'vente', 'vente.json'), 'utf8')); c.mode = 'test'; c.cgv_publiee = true; c.tva.mention = 'TVA (mention d\'essai)'; c.offres.forEach(o => { o.lien_test = LIEN + 'test_' + o.id; }); return c; };
  const ouvrir = async (p, ctx, cfg, ua) => {
    await ctx.unroute('**/vente/vente.json').catch(() => {}); if (cfg) await ctx.route('**/vente/vente.json', r => r.fulfill({ contentType: 'application/json', body: JSON.stringify(cfg) }));
    await p.goto(SITE + '/index.html'); await p.waitForFunction(() => window.XlndrVente && typeof paywall === 'function'); await p.waitForTimeout(400);
    await p.evaluate(() => { cur = { id: 'qui', cards: 0, pack: 'Gratuit' }; paywall('boutique'); });
    await p.click('#mBox [data-o="prem"]');
  };
  try {
    for (const nom of ['iPhone SE', 'Pixel 5']) {
      const ctx = await nav.newContext({ ...devices[nom] }), errs = [], sortis = [];
      await ctx.route(u => !String(u).startsWith(SITE) && !String(u).startsWith(LIEN), r => r.abort());
      await ctx.route(LIEN + '**', r => { sortis.push(r.request().url()); r.fulfill({ body: 'paiement fictif', contentType: 'text/html' }); });
      const p = await ctx.newPage(); p.on('pageerror', e => (process.env.NAVIGATEUR === 'webkit' && /due to access control checks/.test(e.message)) || errs.push(e.message));
      // 1. vente coupée (vrai fichier : mode mesure)
      await ouvrir(p, ctx, null);
      assert.ok(/Test : rien n'est vendu/.test(await p.textContent('#mBox')), nom + ' : écran honnête de test'); assert.strictEqual(await p.locator('#vCgv,#vRenonce,#vPaie').count(), 0, nom + ' : aucun écran d\'achat');
      assert.strictEqual(await p.evaluate(() => venteOuverte()), false); assert.strictEqual(sortis.length, 0);
      // 2. le brouillon des CGV n'est pas en ligne
      for (const f of ['vente/cgv.html', 'vente/LISEZMOI.md']) assert.strictEqual((await p.request.get(SITE + '/' + f)).status(), 404, f + ' ne doit pas être publié');
      // 3. mode test : écran à deux cases
      await ouvrir(p, ctx, cfgTest());
      assert.strictEqual(await p.evaluate(() => venteOuverte()), true); assert.strictEqual(await p.locator('#vCgv').isChecked(), false, 'CGV non précochée'); assert.strictEqual(await p.locator('#vRenonce').isChecked(), false, 'renonciation non précochée');
      assert.ok(await p.locator('#vPaie').isDisabled(), 'bouton bloqué'); assert.ok(/obligation de paiement/.test(await p.textContent('#vPaie'))); assert.ok(/MODE TEST/.test(await p.textContent('#mBox')));
      await p.check('#vCgv'); assert.ok(await p.locator('#vPaie').isDisabled(), 'une case ne suffit pas'); await p.uncheck('#vCgv'); await p.check('#vRenonce'); assert.ok(await p.locator('#vPaie').isDisabled());
      assert.strictEqual(sortis.length, 0, 'rien n\'a quitté l\'app avant le bouton');
      await p.check('#vCgv'); assert.ok(await p.locator('#vPaie').isEnabled());
      await Promise.all([p.waitForURL(u => String(u).startsWith(LIEN + 'test_premium')), p.click('#vPaie')]); assert.ok(sortis.length >= 1);
      // 4. jamais dans l'app Android (Google Play)
      const ctx2 = await nav.newContext({ ...devices[nom], userAgent: devices[nom].userAgent + ' PartyQuestApp' }); await ctx2.route(u => !String(u).startsWith(SITE), r => r.abort());
      const q = await ctx2.newPage(); await ouvrir(q, ctx2, cfgTest());
      assert.strictEqual(await q.evaluate(() => venteOuverte()), false, 'app Android : pas de vente web'); assert.strictEqual(await q.locator('#vPaie').count(), 0);
      assert.deepStrictEqual(errs, [], nom); await ctx.close(); await ctx2.close(); console.log('✅', nom);
    }
  } finally { await nav.close(); site.close(); }
})().catch(e => { console.error('ÉCHEC', e.stack); process.exitCode = 1; site.close(); });
