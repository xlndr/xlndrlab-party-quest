// Vente réelle (T-156) dans la vraie app, gabarits iPhone et Android : coupée = fausse porte ; allumée (liens de TEST simulés, aucun compte Stripe) =
// case obligatoire, lien Stripe, retour qui débloque, pack seul, premium, autre navigateur, annulation, jamais dans l'app Android.
// Usage : node test/vente-navigateur.cjs      (NAVIGATEUR=webkit pour Safari)
const pw = require('playwright'), { devices } = pw; const http = require('node:http'), fs = require('node:fs'), path = require('node:path'), assert = require('node:assert');
const www = path.join(__dirname, '..', 'www'), types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.png': 'image/png', '.woff2': 'font/woff2', '.webmanifest': 'application/manifest+json' };
const site = http.createServer((q, r) => { const f = path.join(www, decodeURIComponent(q.url.split('?')[0]).replace(/\/$/, '/index.html')); if (!f.startsWith(www) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'content-type': types[path.extname(f)] || 'application/octet-stream' }); r.end(fs.readFileSync(f)); });
const LIENS = { pack: 'https://buy.stripe.com/test_pack', prem: 'https://buy.stripe.com/test_prem' };
(async () => {
  await new Promise(r => site.listen(0, '127.0.0.1', r)); const SITE = 'http://127.0.0.1:' + site.address().port;
  const nav = await pw[process.env.NAVIGATEUR || 'chromium'].launch();
  try {
    for (const nom of ['iPhone SE', 'Pixel 5']) {
      const sortie = [];
      const nouveau = async (ua) => {
        const etat = { on: false }, ctx = await nav.newContext({ ...devices[nom], ...(ua ? { userAgent: devices[nom].userAgent + ' ' + ua } : {}) }), errs = [];
        await ctx.route(u => !String(u).startsWith(SITE), r => { const u = r.request().url(); if (u.startsWith('https://buy.stripe.com/')) { sortie.push(u); return r.fulfill({ status: 200, contentType: 'text/html', body: 'stripe simulé' }); } return r.abort(); });
        await ctx.route(SITE + '/vente.js', r => { let b = fs.readFileSync(path.join(www, 'vente.js'), 'utf8'); if (etat.on) b = b.replace('active: false,', 'active: true,').replace("pack: '',", "pack: '" + LIENS.pack + "',").replace("prem: ''", "prem: '" + LIENS.prem + "'"); r.fulfill({ status: 200, contentType: 'text/javascript', body: b }); });
        const p = await ctx.newPage(); p.on('pageerror', e => (process.env.NAVIGATEUR === 'webkit' && /due to access control checks/.test(e.message)) || errs.push(e.message));
        return { ctx, p, errs, etat };
      };
      const charger = async (p, q = '') => { await p.goto(SITE + '/index.html' + q); await p.waitForFunction(() => window.PQVente && window.XlndrPixous && window.XLNDR_DROITS && window.XK); };
      const modale = p => p.evaluate(() => document.querySelector('#modal').classList.contains('on') ? document.querySelector('#mBox').innerText : null);
      const verrous = p => p.evaluate(() => ['qui', 'jamais', 'av'].map(id => { cur = { id, cards: 0, pack: 'Gratuit' }; const n = packBar(id, () => {}); return [...n.querySelectorAll('.pack.lock')].length; }));
      const limite = p => p.evaluate(() => { closeModal(); cur = { id: 'qui', cards: st.freeLimit, pack: 'Gratuit' }; const l = countCard(); const m = document.querySelector('#modal').classList.contains('on'); closeModal(); return { libre: l, modale: m }; });

      // 1. COUPÉE : fausse porte, aucune sortie vers Stripe, une adresse de retour ne débloque rien
      let { ctx, p, errs, etat } = await nouveau(); await charger(p);
      await p.evaluate(() => paywall('boutique')); await p.locator('[data-o="prem"]').tap();
      assert.match(await modale(p), /rien n'est vendu/i, 'coupée : fausse porte'); assert.deepStrictEqual(sortie, []);
      await charger(p, '?achat=ok&offre=prem&session_id=cs_test_FORGE'); assert.strictEqual(new URL(p.url()).search, '', 'adresse nettoyée');
      assert.deepStrictEqual(await verrous(p), [3, 2, 2], 'coupée : le retour ne débloque rien'); assert.strictEqual((await limite(p)).libre, false);

      // 2. ALLUMÉE, premium : case obligatoire, mention TVA, MODE TEST, lien Stripe de test
      etat.on = true; await charger(p); await p.evaluate(() => paywall('boutique')); await p.locator('[data-o="prem"]').tap();
      const t = await modale(p); assert.match(t, /L\. 233-3 du CIBS/); assert.match(t, /MODE TEST/); assert.match(t, /4,99/); assert.match(t, /d'aujourd'hui/);
      assert.ok(await p.locator('#payer').isDisabled(), 'payer bloqué sans la case'); await p.locator('#renonce').check(); assert.ok(await p.locator('#payer').isEnabled());
      await p.locator('#renonce').uncheck(); assert.ok(await p.locator('#payer').isDisabled()); await p.locator('#renonce').check();
      await p.locator('#payer').tap(); await p.waitForURL(/buy\.stripe\.com/);
      assert.ok(p.url().startsWith('https://buy.stripe.com/test_prem?client_reference_id=prem'), p.url()); assert.strictEqual(sortie.length, 1);
      // retour du paiement
      await charger(p, '?achat=ok&offre=prem&session_id=cs_test_ABC');
      assert.match(await modale(p), /Premium à vie débloqué/); await p.evaluate(() => { closeModal(); paywall('pack:sons'); }); assert.match(await modale(p), /PAS COMPRIS|BIENTÔT/, 'acheteur du premium : traité comme premium'); await p.evaluate(() => closeModal()); assert.strictEqual(new URL(p.url()).search, '');
      assert.deepStrictEqual(await verrous(p), [0, 0, 0], 'premium : packs ouverts'); assert.deepStrictEqual(await limite(p), { libre: true, modale: false });
      await charger(p); assert.deepStrictEqual(await verrous(p), [0, 0, 0], 'gardé après rechargement');
      assert.strictEqual(await p.evaluate(() => PQVente.possede(st, 'theme:pastel', XLNDR_DROITS)), false, 'thème pas compris');
      assert.deepStrictEqual(errs, [], nom); await ctx.close();

      // 3. PACK seul : « Trash » de « Qui pourrait… » s'ouvre, les autres restent fermés, la limite de 13 cartes ne revient pas
      ({ ctx, p, errs, etat } = await nouveau()); etat.on = true; await charger(p);
      await p.evaluate(() => { cur = { id: 'qui', cards: 0, pack: 'Gratuit' }; const n = packBar('qui', () => {}); [...n.querySelectorAll('.pack')].find(b => /Trash/.test(b.textContent)).click(); });
      assert.match(await modale(p), /Un pack de cartes|Pack/); await p.locator('[data-o="pack"]').tap();
      assert.match(await modale(p), /Pack « Trash »/); assert.match(await modale(p), /1,99/);
      await p.locator('#renonce').check(); await p.locator('#payer').tap(); await p.waitForURL(/buy\.stripe\.com\/test_pack/);
      assert.ok(p.url().includes('client_reference_id=pack-qui-trash'), p.url());
      await p.goBack().catch(() => {}); // le retour réel est une redirection : on rejoue l'adresse de retour dans le même navigateur
      await charger(p, '?achat=ok&offre=pack&session_id=cs_test_PK1');
      assert.match(await modale(p), /pack Trash : débloqué/); assert.deepStrictEqual(await verrous(p), [2, 2, 2], 'seul « Trash » de Qui pourrait… est ouvert');
      assert.deepStrictEqual(await p.evaluate(() => st.achats.objets), ['pack:qui-trash']);
      const lim = await p.evaluate(() => { closeModal(); cur = { id: 'qui', cards: st.freeLimit, pack: 'Trash' }; const l = countCard(); const m = document.querySelector('#modal').classList.contains('on'); return { libre: l, modale: m }; });
      assert.deepStrictEqual(lim, { libre: true, modale: false }, 'pack acheté : pas de nouvelle fenêtre à la 13e carte');
      // un pack sans objet au catalogue (sons) et un thème ne se vendent pas
      await p.evaluate(() => { closeModal(); paywall('limite'); }); assert.strictEqual(await p.locator('#mBox [data-o="pack"]').count(), 0, 'pas d\'offre pack sans pack précis'); assert.strictEqual(await p.locator('#mBox [data-o="prem"]').count(), 1);
      await p.evaluate(() => { closeModal(); paywall('pack:sons'); }); assert.strictEqual(await p.locator('#mBox [data-o="pack"]').count(), 0);
      await p.evaluate(() => { closeModal(); paywall('theme:pastel', null, null, { id: 'pastel', nom: 'Pastel', prix: '0,99 €' }); }); await p.locator('[data-o="theme"]').tap(); assert.match(await modale(p), /Rien n'est débloqué/);
      assert.deepStrictEqual(errs, [], nom); await ctx.close();

      // 4. Retour dans un AUTRE navigateur (stockage vide) : on ne devine pas le pack, on renvoie au support
      ({ ctx, p, errs, etat } = await nouveau()); etat.on = true; await charger(p);
      await p.evaluate(() => { history.replaceState(null, '', '/index.html?achat=ok&offre=pack&session_id=cs_live_ORPH'); retourPaiement(); });
      assert.match(await modale(p), /support@xlndrlab\.online/); assert.deepStrictEqual(await verrous(p), [3, 2, 2]);
      // annulation
      await p.evaluate(() => { closeModal(); history.replaceState(null, '', '/index.html?achat=annule'); retourPaiement(); }); assert.match(await modale(p), /rien n'a été débité/);
      assert.deepStrictEqual(errs, [], nom); await ctx.close();

      // 5. App Android (Capacitor) : jamais de Stripe, même allumée
      const avant = sortie.length;
      ({ ctx, p, errs, etat } = await nouveau('PartyQuestApp')); etat.on = true; await charger(p);
      await p.evaluate(() => paywall('boutique')); await p.locator('[data-o="prem"]').tap();
      assert.match(await modale(p), /rien n'est vendu/i); assert.strictEqual(sortie.length, avant, 'aucune sortie vers Stripe dans l\'app Android');
      assert.deepStrictEqual(errs, [], nom); await ctx.close(); console.log('✅', nom);
    }
  } finally { await nav.close(); site.close(); }
})().catch(e => { console.error('ÉCHEC', e.stack); process.exitCode = 1; site.close(); });
