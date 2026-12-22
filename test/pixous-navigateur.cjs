// Pixous de bout en bout : vrai serveur du compte (PocketBase) + l'app dans un navigateur, en gabarit iPhone puis Android.
// Usage : PB_BIN=…/pocketbase COMPTE_APP=…/compte/app node test/pixous-navigateur.cjs   (COMPTE_APP = dossier app du serveur du compte v0.1.3)
const { chromium, devices } = require('playwright');
const net = require('node:net'); const http = require('node:http'); const fs = require('node:fs'); const os = require('node:os'); const path = require('node:path');
const assert = require('node:assert'); const { spawn, execFileSync } = require('node:child_process');
const PB = process.env.PB_BIN || 'pocketbase', APP = process.env.COMPTE_APP, PORT = 18290, SMTP = 12725, WEB = 18291;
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
  assert.ok(APP && fs.existsSync(path.join(APP, 'pb_hooks', 'pixous.pb.js')), 'COMPTE_APP doit pointer sur le dossier app du serveur du compte v0.1.3');
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'pqpx-'));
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
  // Depuis le serveur v0.1.5, des offres Party Quest sont ouvertes d'origine : on les ferme pour partir d'une app sans offre.
  for (const x of (await api('GET', '/api/pixous/offres?app=party-quest')).json.offres) assert.strictEqual((await api('POST', '/api/pixous/admin/offre', { app: 'party-quest', objet: x.objet, nom: x.nom, prix: x.prix, actif: false }, adm)).status, 200);

  nav = await chromium.launch();
  const bilan = [];
  for (const [nom, gabarit, cle] of [['iPhone SE (Safari)', devices['iPhone SE'], 'iphone'], ['Pixel 5 (Chrome Android)', devices['Pixel 5'], 'android'], ['320 px', { viewport: { width: 320, height: 568 }, deviceScaleFactor: 1, isMobile: true, hasTouch: true }, 'petit']]) {
    const objet = 'pack:' + cle;
    const ctx = await nav.newContext({ ...gabarit, serviceWorkers: 'block' });
    await ctx.addInitScript(([api, jeton, rec]) => { window.XLNDR_COMPTE_API = api; if (!localStorage.getItem('pret')) { localStorage.setItem('pret', '1'); localStorage.setItem('xlndr_compte_v1', JSON.stringify({ token: jeton, record: rec })); } }, [API, lea.token, lea.record]);
    const p = await ctx.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message));
    // 1. Rien de donné, aucune offre : le bouton pixous reste caché, l'app est comme avant
    await p.goto(SITE + '/index.html'); await p.waitForFunction(() => window.XlndrPixous && XlndrCompte.etat().connecte);
    await p.waitForTimeout(600);
    const avant = (await api('GET', '/api/pixous/moi?app=party-quest', null, lea.token)).json.solde;
    if (!avant) assert.ok(await p.evaluate(() => document.querySelector('#bPixous').hidden), nom + ' : bouton caché sans pixous');
    // 2. Le pilote donne 120 pixous et ouvre une offre à 50 : l'app le voit à la prochaine ouverture
    assert.strictEqual((await api('POST', '/api/pixous/admin/donner', { user: lea.record.id, montant: 120, cle: 'navigateur-' + cle + '-1' }, adm)).status, 200);
    assert.strictEqual((await api('POST', '/api/pixous/admin/offre', { app: 'party-quest', objet, nom: 'Pack ' + cle, prix: 50, actif: true }, adm)).status, 200);
    await p.reload(); await p.waitForFunction(v => window.XlndrPixous && XlndrPixous.solde() === v, avant + 120);
    assert.strictEqual(await p.evaluate(() => document.querySelector('#bPixous').hidden), false);
    assert.strictEqual(await p.evaluate(o => XlndrPixous.offre(o).prix, objet), 50);
    // la salle : le bouton tient dans la barre du haut
    await p.click('#title'); if (await p.isVisible('#demoP')) { await p.click('#demoP'); await p.click('#goHub'); } await p.waitForSelector('#hub.on'); await p.waitForTimeout(400);
    assert.ok(await p.isVisible('#bPixous'), nom + ' : bouton pixous visible dans la salle');
    {
      const m = await p.evaluate(() => { const t = document.querySelector('#hub .top'), r = t.getBoundingClientRect(); return { large: t.scrollWidth - t.clientWidth, droite: Math.max(...[...t.children].map(c => c.getBoundingClientRect().right)) - innerWidth, haut: r.height }; });
      assert.ok(m.large <= 1 && m.droite <= 1, nom + ' : la barre du haut déborde ' + JSON.stringify(m));
      assert.ok(m.haut < 70, nom + ' : la barre du haut passe sur deux lignes (' + m.haut + ' px)');
      bilan.push(nom + ' barre ' + Math.round(m.haut) + ' px');
      await p.screenshot({ path: path.join(process.env.CAPTURES || dir, 'pixous-' + cle + '.png') });
      await p.click('#bPixous'); await p.waitForSelector('.xp-boite'); assert.match(await p.textContent('.xp-gros'), new RegExp(String(avant + 120)));
      await p.screenshot({ path: path.join(process.env.CAPTURES || dir, 'pixous-' + cle + '-fenetre.png') });
      assert.ok(await p.isVisible('.xp-boite .xp-b:has-text("Mon compte xlndr lab")'));
      await p.click('.xp-boite .xp-b:has-text("Fermer")');
    }
    // 3. Débloquer : confirmation avec le prix, débit côté serveur
    const fini = p.evaluate(o => XlndrPixous.debloquer(o), objet);
    await p.waitForSelector('.xp-boite >> text=Débloquer pour 50 pixous');
    await p.screenshot({ path: path.join(process.env.CAPTURES || dir, 'pixous-' + cle + '-debloquer.png') });
    await p.click('.xp-boite >> text=Débloquer pour 50 pixous');
    assert.strictEqual(await fini, true);
    assert.deepStrictEqual(await p.evaluate(o => [XlndrPixous.solde(), XlndrPixous.possede(o)], objet), [avant + 70, true]);
    assert.strictEqual((await api('GET', '/api/pixous/moi', null, lea.token)).json.solde, avant + 70);
    // 4. Fermer et rouvrir sans réseau : l'objet reste débloqué
    await ctx.setOffline(true); await ctx.route(API + '/**', r => r.abort());
    await p.evaluate(o => XlndrPixous.rafraichir().then(() => { if (!XlndrPixous.possede(o)) throw new Error('perdu hors ligne'); }), objet);
    await ctx.setOffline(false); await ctx.unroute(API + '/**');
    // 5. Stockage effacé (Safari) puis reconnexion : tout revient du serveur
    await p.evaluate(() => localStorage.removeItem('xlndr_pixous_v1')); await p.reload();
    await p.waitForFunction(o => window.XlndrPixous && XlndrPixous.possede(o), objet);
    // 5 bis. Vrais verrous de l'app : un pack de cartes puis un thème payant se débloquent en pixous (offres créées une seule fois)
    if (cle === 'iphone') {
      await api('POST', '/api/pixous/admin/offre', { app: 'party-quest', objet: 'pack:qui-entre-collegues', nom: 'Pack Entre collègues', prix: 20, actif: true }, adm);
      await api('POST', '/api/pixous/admin/offre', { app: 'party-quest', objet: 'theme:pastel', nom: 'Thème Pastel', prix: 10, actif: true }, adm);
      await p.reload(); await p.waitForFunction(() => window.XlndrPixous && XlndrPixous.offre('theme:pastel'));
      const s0 = await p.evaluate(() => XlndrPixous.solde());
      await p.click('#title'); await p.waitForSelector('#hub.on'); await p.click('#menu >> text=/qui/i');
      await p.waitForSelector('.pack.lock:has-text("Entre collègues")'); await p.click('.pack:has-text("Entre collègues")');
      await p.waitForSelector('.xp-boite >> text=Débloquer pour 20 pixous'); await p.click('.xp-boite >> text=Débloquer pour 20 pixous');
      await p.waitForSelector('.pack.on:has-text("Entre collègues")');
      assert.ok(!(await p.textContent('.pack.on')).includes('🔒'), 'pack ouvert');
      assert.ok(await p.isVisible('.pack.lock:has-text("Trash")'), 'les packs sans offre gardent la fenêtre de mesure');
      await p.evaluate(() => XK.choisir('pastel'));
      await p.waitForSelector('.xp-boite >> text=Débloquer pour 10 pixous'); await p.click('.xp-boite >> text=Débloquer pour 10 pixous');
      await p.waitForFunction(() => document.documentElement.getAttribute('data-xk-theme') === 'pastel');
      assert.strictEqual(await p.evaluate(() => XlndrPixous.solde()), s0 - 30);
      // autre appareil (stockage vide) : pack et thème reviennent du serveur
      await p.evaluate(() => { for (const k of Object.keys(localStorage)) if (k !== 'pret' && k !== 'xlndr_compte_v1') localStorage.removeItem(k); }); await p.reload();
      await p.waitForFunction(() => window.XlndrPixous && XlndrPixous.possede('pack:qui-entre-collegues') && XlndrPixous.possede('theme:pastel'));
      await p.evaluate(() => XK.choisir('pastel')); await p.waitForFunction(() => document.documentElement.getAttribute('data-xk-theme') === 'pastel');
      assert.ok(!(await p.isVisible('.xp-boite')), 'thème déjà acquis : pas de nouvelle fenêtre');
      await p.evaluate(() => XK.choisir('party-quest'));
    }
    // 6. Pas assez de pixous : message clair, rien de dépensé
    await api('POST', '/api/pixous/admin/offre', { app: 'party-quest', objet: 'cher:' + cle, nom: 'Trop cher', prix: 9999, actif: true }, adm);
    await p.reload(); await p.waitForFunction(o => window.XlndrPixous && XlndrPixous.offre(o), 'cher:' + cle);
    const non = p.evaluate(o => XlndrPixous.debloquer(o), 'cher:' + cle);
    await p.waitForSelector('.xp-boite >> text=Il te manque'); await p.click('.xp-boite .xp-b:has-text("Fermer")');
    assert.strictEqual(await non, false);
    // 7. Déconnexion : plus rien sur le téléphone
    await p.evaluate(() => { localStorage.removeItem('xlndr_compte_v1'); }); await p.reload(); await p.waitForFunction(() => window.XlndrPixous);
    await p.waitForTimeout(300);
    await p.waitForFunction(o => XlndrPixous.offre(o), objet); // sans compte : l'objet reste payant (offres publiques)
    assert.deepStrictEqual(await p.evaluate(o => [XlndrPixous.solde(), XlndrPixous.possede(o), /lea@|"deblocages":\[\{/.test(localStorage.getItem('xlndr_pixous_v1') || ''), document.querySelector('#bPixous').hidden], objet), [0, false, false, true]);
    // deux demandes à la suite puis Échap : aucune promesse ne reste en attente
    const d1 = p.evaluate(o => XlndrPixous.debloquer(o), objet); await p.waitForSelector('.xp-boite >> text=Ouvrir mon compte');
    const d2 = p.evaluate(o => XlndrPixous.debloquer(o), objet); assert.strictEqual(await d1, false);
    await p.keyboard.press('Escape'); assert.strictEqual(await d2, false);
    assert.deepStrictEqual(errs, [], nom + ' : erreurs de page');
    await ctx.close();
  }
  console.log('OK · pixous dans Party Quest, gabarits iPhone SE, Pixel 5 et 320 px (moteur Chromium) : ' + bilan.join(' ; '));
})().then(() => 0, e => { console.error('ÉCHEC', e.message); return 1; }).then(async c => { nav && await nav.close(); pb && pb.kill(); smtp.close(); site.close(); process.exit(c); });
