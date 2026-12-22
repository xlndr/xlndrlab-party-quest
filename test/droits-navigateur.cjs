// Droits à la carte de bout en bout : l'admin offre dans atelier-c7 (vraie page), Party Quest l'applique. Gabarits iPhone et Android.
// Usage : PB_BIN=…/pocketbase COMPTE_APP=…/compte/app node test/droits-navigateur.cjs   (COMPTE_APP = dossier app du serveur du compte v0.1.12)
const { chromium, devices } = require('playwright');
const net = require('node:net'); const http = require('node:http'); const fs = require('node:fs'); const os = require('node:os'); const path = require('node:path');
const assert = require('node:assert'); const { spawn, execFileSync } = require('node:child_process');
const PB = process.env.PB_BIN || 'pocketbase', APP = process.env.COMPTE_APP, PORT = 18390, SMTP = 12825, WEB = 18391;
const API = `http://127.0.0.1:${PORT}`, SITE = `http://localhost:${WEB}`, ADMIN = { email: 'admin@xlndrlab.online', pass: 'test-motdepasse-1234' };
const mails = []; const attendre = ms => new Promise(r => setTimeout(r, ms));
const smtp = net.createServer(s => { let data = false, buf = ''; s.write('220 t\r\n'); s.on('data', d => { buf += d; let i;
  while ((i = buf.indexOf('\r\n')) >= 0) { if (data) { const f = buf.indexOf('\r\n.\r\n'); if (f < 0) return; mails.push(buf.slice(0, f)); buf = buf.slice(f + 5); data = false; s.write('250 ok\r\n'); continue; }
    const l = buf.slice(0, i); buf = buf.slice(i + 2);
    if (/^(EHLO|HELO)/i.test(l)) s.write('250 t\r\n'); else if (/^DATA/i.test(l)) { data = true; s.write('354 go\r\n'); } else if (/^QUIT/i.test(l)) { s.write('221 b\r\n'); s.end(); } else s.write('250 ok\r\n'); } }); }).listen(SMTP, '127.0.0.1');
const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.png': 'image/png', '.woff2': 'font/woff2', '.webmanifest': 'application/manifest+json' };
const www = path.join(__dirname, '..', 'www');
const site = http.createServer((q, r) => { const f = path.join(www, decodeURIComponent(q.url.split('?')[0]).replace(/\/$/, '/index.html')); if (!f.startsWith(www) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'content-type': types[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(r); }).listen(WEB);
const api = async (m, c, corps, jeton) => { const r = await fetch(API + c, { method: m, headers: { 'content-type': 'application/json', ...(jeton ? { authorization: jeton } : {}) }, body: corps ? JSON.stringify(corps) : undefined }); return { status: r.status, json: await r.json().catch(() => null) }; };
const code = n => { const m = (mails[mails.length - 1] || '').replace(/=\r\n/g, '').match(new RegExp('>(\\d{' + n + '})<')); return m && m[1]; };
const mail = async n => { for (let i = 0; i < 40 && mails.length === n; i++) await attendre(100); };
let pb, nav;
(async () => {
  assert.ok(APP && fs.existsSync(path.join(APP, 'pb_hooks', 'droits.pb.js')), 'COMPTE_APP doit pointer sur le dossier app du serveur du compte v0.1.12');
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'pqdr-'));
  const args = ['--dir', path.join(dir, 'd'), '--hooksDir', path.join(APP, 'pb_hooks'), '--migrationsDir', path.join(APP, 'pb_migrations'), '--publicDir', path.join(APP, 'pb_public')];
  const env = { ...process.env, SMTP_HOST: '127.0.0.1', SMTP_PORT: String(SMTP), SMTP_USER: '', SMTP_PASS: '', LIMITE_CODES: '100' };
  execFileSync(PB, ['migrate', 'up', ...args], { env });
  execFileSync(PB, ['superuser', 'upsert', ADMIN.email, ADMIN.pass, '--dir', path.join(dir, 'd')]);
  pb = spawn(PB, ['serve', '--http', `127.0.0.1:${PORT}`, '--hooksWatch=false', `--origins=${SITE}`, ...args], { env, stdio: 'ignore' });
  for (let i = 0; i < 80; i++) { try { if ((await fetch(API + '/sante')).ok) break; } catch (_) {} await attendre(100); }
  // admin (double facteur) et une personne
  const a = await api('POST', '/api/collections/_superusers/auth-with-password', { identity: ADMIN.email, password: ADMIN.pass });
  let n = mails.length; const o = await api('POST', '/api/collections/_superusers/request-otp', { email: ADMIN.email }); await mail(n);
  const adm = (await api('POST', '/api/collections/_superusers/auth-with-otp', { otpId: o.json.otpId, password: code(8), mfaId: a.json.mfaId })).json.token;
  assert.ok(adm, 'admin connecté');
  n = mails.length; const u = await api('POST', '/api/collections/users/request-otp', { email: 'lea@exemple.fr' }); await mail(n);
  const lea = (await api('POST', '/api/collections/users/auth-with-otp', { otpId: u.json.otpId, password: code(6) })).json;
  assert.ok(lea.token, 'compte créé');

  nav = await chromium.launch();
  const cap = (p, n) => p.screenshot({ path: path.join(process.env.CAPTURES || dir, n + '.png') });
  for (const [nom, gabarit, cle] of [['iPhone SE', devices['iPhone SE'], 'iphone'], ['Pixel 5', devices['Pixel 5'], 'android']]) {
    const errs = [];
    // Admin : la vraie page, connectée avec un jeton d'admin
    const ca = await nav.newContext({ viewport: cle === 'iphone' ? { width: 1200, height: 900 } : { width: 393, height: 851 } });
    await ca.addInitScript(j => sessionStorage.setItem('xlndr_compte_admin', j), adm);
    const ad = await ca.newPage(); ad.on('pageerror', e => errs.push('admin ' + e.message));
    await ad.goto(API + '/admin/index.html'); await ad.click('#lignes tr:has-text("lea@exemple.fr") >> text=Avantages');
    await ad.waitForSelector('tr[data-droits]');
    // App : personne connectée, sans premium
    const ctx = await nav.newContext({ ...gabarit, serviceWorkers: 'block' });
    await ctx.addInitScript(([a, j, r]) => { window.XLNDR_COMPTE_API = a; if (!localStorage.getItem('pret')) { localStorage.setItem('pret', '1'); localStorage.setItem('xlndr_compte_v1', JSON.stringify({ token: j, record: r })); } }, [API, lea.token, lea.record]);
    const p = await ctx.newPage(); p.on('pageerror', e => errs.push(e.message));
    const ouvrir = async () => { await p.goto(SITE + '/index.html'); await p.waitForFunction(() => window.XlndrPixous && XlndrCompte.etat().connecte); await p.evaluate(() => XlndrPixous.rafraichir()); };
    const a = o => p.evaluate(x => XlndrPixous.possede(x), o), theme = () => p.evaluate(() => document.documentElement.getAttribute('data-xk-theme'));
    // Une partie de « Qui pourrait… » : combien de cartes avant la fenêtre d'achat ?
    const bloque = () => p.evaluate(() => { const c = cur; cur = { id: 'qui', cards: st.freeLimit, pack: 'Gratuit' }; const libre = countCard(); cur = c; const m = document.querySelector('.modal,#modal'); if (typeof closeModal === 'function') closeModal(); return !libre; });
    await ouvrir(); assert.strictEqual(await a('limite:cartes'), false); assert.strictEqual(await bloque(), true, 'limite active au départ');
    // 1. « Confort » donné depuis l'atelier : cartes illimitées et thèmes, packs toujours fermés
    await ad.click('tr[data-droits] >> text=Donner « Confort »'); await ad.waitForSelector('tr[data-droits] .case:has-text("Cartes illimitées") input:checked');
    await cap(ad, 'atelier-' + cle);
    await ouvrir(); assert.ok(await a('limite:cartes') && await a('theme:pastel')); assert.strictEqual(await a('pack:qui-trash'), false); assert.strictEqual(await bloque(), false, 'cartes illimitées');
    await p.evaluate(() => XK.themes().then(() => XK.choisir('pastel'))); assert.strictEqual(await theme(), 'pastel');
    // 2. Hors ligne, app relancée : tout reste
    await ctx.route(API + '/**', r => r.abort()); await p.reload(); await p.waitForFunction(() => window.XlndrPixous && XlndrPixous.possede('limite:cartes')); await p.evaluate(() => XK.themes()); assert.strictEqual(await theme(), 'pastel'); await ctx.unroute(API + '/**');
    // 3. Pack donné à la pièce
    await ad.click('tr[data-droits] .case:has-text("Qui pourrait… · pack Trash")'); await ad.waitForSelector('tr[data-droits] .case:has-text("Qui pourrait… · pack Trash") input:checked');
    await ouvrir(); assert.ok(await a('pack:qui-trash')); assert.strictEqual(await a('pack:av-couple'), false);
    // 4. Rendre puis reprendre, par la fenêtre du compte
    await p.evaluate(() => XlndrCompte.ouvrir()); await p.waitForSelector('text=4 avantages offerts dans Party Quest'); await cap(p, 'compte-' + cle);
    await p.click('text=Rendre mes avantages offerts'); await p.waitForSelector('text=Reprendre mes avantages offerts');
    assert.strictEqual(await a('limite:cartes'), false); assert.notStrictEqual(await theme(), 'pastel', 'thème prêté refermé'); assert.strictEqual(await bloque(), true);
    await p.evaluate(() => XlndrCompte.ouvrir()); await p.click('text=Reprendre mes avantages offerts'); await p.waitForSelector('text=Avantages retrouvés'); assert.ok(await a('limite:cartes')); assert.strictEqual(await theme(), 'pastel');
    // 5. Tout retirer depuis l'atelier
    await ad.click('tr[data-droits] >> text=Tout retirer'); await ad.waitForFunction(() => !document.querySelector('tr[data-droits] input:checked'));
    await ouvrir(); assert.strictEqual(await a('limite:cartes'), false); assert.notStrictEqual(await theme(), 'pastel'); assert.strictEqual(await bloque(), true);
    // 5 bis. Acheté en pixous : marqué « Payé », pas de case à décocher, « Tout retirer » n'y touche pas ; retrait exceptionnel avec raison
    await api('POST', '/api/pixous/admin/donner', { user: lea.record.id, montant: 200, cle: 'droits-nav-' + cle }, adm);
    assert.strictEqual((await api('POST', '/api/pixous/debloquer', { app: 'party-quest', objet: 'pack:qui-trash', prix: 200 }, lea.token)).status, 200);
    await ad.reload(); await ad.click('#lignes tr:has-text("lea@exemple.fr") >> text=Avantages'); await ad.click('tr[data-droits] >> text=Donner « Confort »'); await ad.waitForSelector('tr[data-droits] >> text=Tout retirer');
    const paye = ad.locator('tr[data-droits] .payee'); assert.strictEqual(await paye.count(), 1); assert.strictEqual(await paye.locator('input[type=checkbox]').count(), 0);
    await paye.locator('summary').click(); await cap(ad, 'atelier-paye-' + cle);
    await ad.click('tr[data-droits] >> text=Tout retirer'); await ad.waitForFunction(() => !document.querySelector('tr[data-droits] input:checked'));
    await ouvrir(); assert.ok(await a('pack:qui-trash'), 'achat gardé');
    await paye.locator('summary').click(); await paye.locator('input').fill('essai'); await paye.locator('text=Retirer et rendre 200 pixous').click(); await ad.waitForFunction(() => !document.querySelector('.payee'));
    await ouvrir(); assert.strictEqual(await a('pack:qui-trash'), false); await api('POST', '/api/pixous/admin/donner', { user: lea.record.id, montant: -200, cle: 'droits-nav-fin-' + cle }, adm);
    // 6. Niveau créé puis supprimé dans l'atelier
    await ad.click('#drNiveaux summary'); const f = ad.locator('#drNiveaux details form'); await f.locator('input[aria-label]').fill('Essai ' + cle); await f.locator('.case', { hasText: 'Thème Pastel' }).click(); await f.locator('text=Créer le niveau').click();
    await ad.waitForFunction(n => [...document.querySelectorAll('#drNiveaux > form input[aria-label]')].some(i => i.value === n), 'Essai ' + cle);
    await ad.locator('#carteNiveaux').scrollIntoViewIfNeeded(); await cap(ad, 'niveaux-' + cle);
    assert.ok(await ad.evaluate(() => document.querySelector('#carteNiveaux').scrollWidth <= innerWidth), 'niveaux : pas de débordement');
    // 7. Déconnexion : plus rien
    await ad.click('tr:has-text("lea@exemple.fr") + tr[data-droits] >> text=Donner « Confort »'); await ad.waitForSelector('tr[data-droits] input:checked'); await ouvrir(); assert.ok(await a('limite:cartes'));
    await p.evaluate(() => localStorage.removeItem('xlndr_compte_v1')); await p.reload(); await p.waitForFunction(() => window.XlndrPixous); await p.evaluate(() => XK.themes()); assert.strictEqual(await a('limite:cartes'), false); assert.notStrictEqual(await theme(), 'pastel');
    await ad.click('tr[data-droits] >> text=Tout retirer'); await ad.waitForFunction(() => !document.querySelector('tr[data-droits] input:checked'));
    assert.deepStrictEqual(errs, [], nom); await ctx.close(); await ca.close();
  }
  console.log('OK · droits à la carte : atelier et Party Quest, gabarits iPhone SE et Pixel 5 (moteur Chromium)');
})().then(() => 0, e => { console.error('ÉCHEC', e.stack); return 1; }).then(async c => { nav && await nav.close(); pb && pb.kill(); smtp.close(); site.close(); process.exit(c); });
