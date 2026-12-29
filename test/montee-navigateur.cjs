// Une personne qui a déjà l'app reçoit la nouvelle version : dès la première ouverture, la page neuve ne doit pas tourner avec d'anciens modules.
// Usage : node test/montee-navigateur.cjs [référence git de la version d'avant, origin/main par défaut]
const { devices } = require('playwright'), moteur = require('playwright')[process.env.NAVIGATEUR || 'chromium']; const http = require('node:http'), fs = require('node:fs'), os = require('node:os'), path = require('node:path'), assert = require('node:assert'), { execSync } = require('node:child_process');
const racine = path.join(__dirname, '..'), avant = fs.mkdtempSync(path.join(os.tmpdir(), 'montee-')), suite = fs.mkdtempSync(path.join(os.tmpdir(), 'suite-')), REF = process.argv[2] || 'origin/main';
if (!/^[\w./-]+$/.test(REF)) throw new Error('référence inattendue');
execSync(`git -C "${racine}" archive ${REF} www | tar x -C "${avant}"`);
// la version d'après : un module du socle change, l'app monte sa version
fs.cpSync(path.join(racine, 'www'), path.join(suite, 'www'), { recursive: true }); const S = f => path.join(suite, 'www', f), modif = (f, a, b) => { const t = fs.readFileSync(S(f), 'utf8'); assert.ok(a.test(t), f); fs.writeFileSync(S(f), t.replace(a, b)); };
fs.appendFileSync(S('kit/modules/xlndr-droits.js'), ';window.SUITE=1;'); modif('index.html', /xlndr-droits\.js\?v=\w+/, 'xlndr-droits.js?v=suite'); modif('kit/sw-fichiers.js', /xlndr-droits\.js\?v=\w+/, 'xlndr-droits.js?v=suite'); modif('sw.js', /version:'[\d.]+'/, "version:'9.9.9'");
const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.png': 'image/png', '.woff2': 'font/woff2' }; let www = '';
const site = http.createServer((q, r) => { const f = path.join(www, decodeURIComponent(q.url.split('?')[0]).replace(/\/$/, '/index.html')); if (!f.startsWith(www) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'content-type': types[path.extname(f)] || 'application/octet-stream', 'cache-control': 'max-age=600' }); fs.createReadStream(f).pipe(r); });
(async () => {
  await new Promise(r => site.listen(0, '127.0.0.1', r)); const SITE = 'http://127.0.0.1:' + site.address().port, nav = await moteur.launch();
  try {
    for (const nom of ['iPhone SE', 'Pixel 5']) {
      const ctx = await nav.newContext({ ...devices[nom] }), errs = []; await ctx.route(u => !String(u).startsWith(SITE), r => r.abort());
      const p = await ctx.newPage(); p.on('pageerror', e => (process.env.NAVIGATEUR === 'webkit' && /due to access control checks/.test(e.message)) || errs.push(e.message)) /* WebKit : requête coupée par un rechargement */;
      const ouvrir = async () => { await p.goto(SITE + '/index.html?' + Math.random()); await p.waitForFunction(() => window.XlndrPixous && window.XlndrCompte); };
      const installer = async () => { await p.evaluate(() => navigator.serviceWorker.register('sw.js', { updateViaCache: 'none' }).then(r => r.update()).catch(() => {})); await p.waitForTimeout(1500); };
      const bon = async quand => { const r = await p.evaluate(() => { cur = { id: 'qui', cards: 0, pack: 'Gratuit' }; const n = packBar('qui', () => {}), b = n || document.querySelector('.packs'); cur.cards = st.freeLimit; const libre = countCard(); closeModal(); return [b.querySelectorAll('.lock').length, libre, document.querySelector('#bCompte').textContent]; }); assert.deepStrictEqual(r, [0, true, 'Premium'], nom + ', ' + quand); };
      www = path.join(avant, 'www'); await ouvrir(); await installer();
      await p.evaluate(j => localStorage.setItem('xlndr_compte_v1', j), JSON.stringify({ token: 'x.' + Buffer.from('{"exp":9999999999}').toString('base64') + '.x', record: { id: 'u1', email: 'lea@exemple.fr', premium: true, premium_versions: { 'party-quest': '0.3.3' } } }));
      await ouvrir(); assert.ok(await p.evaluate(() => !!navigator.serviceWorker.controller), 'ancienne version installée'); await bon('ancienne version');
      www = path.join(racine, 'www'); await ouvrir(); await bon('première ouverture après la mise à jour'); await installer(); await ouvrir(); await bon('deuxième ouverture');
      assert.deepStrictEqual((await p.evaluate(() => caches.keys())).filter(k => !k.startsWith('xs:party-quest:')), [], 'anciennes copies effacées');
      www = path.join(suite, 'www'); await ouvrir(); assert.strictEqual(await p.evaluate(() => window.SUITE), 1, 'version suivante : le module neuf arrive tout de suite'); await bon('version suivante');
      assert.deepStrictEqual(errs, [], nom); await ctx.close(); console.log('✅', nom);
    }
  } finally { await nav.close(); site.close(); fs.rmSync(avant, { recursive: true }); fs.rmSync(suite, { recursive: true }); }
})().catch(e => { console.error('ÉCHEC', e.stack); process.exitCode = 1; });
