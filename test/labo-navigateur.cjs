// Labo dans atelier-c7 (T-191), de bout en bout : vrai serveur du compte v0.1.7 (PocketBase) + l'app en gabarit iPhone SE puis Android.
// Vérifie : pas de Labo côté client·e, réglage des cartes gratuites lu depuis le serveur, mesure N1 comptée puis envoyée
// (clés déclarées seulement, semaine terminée seulement), « Tout remettre à zéro » efface aussi les totaux pas encore partis.
// Usage : PB_BIN=…/pocketbase COMPTE_APP=…/compte/app node test/labo-navigateur.cjs
const { chromium, devices } = require('playwright');
const http = require('node:http'); const fs = require('node:fs'); const os = require('node:os'); const path = require('node:path');
const assert = require('node:assert'); const { spawn, execFileSync } = require('node:child_process');
const PB = process.env.PB_BIN || 'pocketbase', APP = process.env.COMPTE_APP, PORT = 18293, WEB = 18294;
const API = `http://127.0.0.1:${PORT}`, SITE = `http://localhost:${WEB}`, ADMIN = { email: 'admin@xlndrlab.online', pass: 'test-motdepasse-1234' };
const attendre = ms => new Promise(r => setTimeout(r, ms));
const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.png': 'image/png', '.woff2': 'font/woff2', '.webmanifest': 'application/manifest+json' };
const www = path.join(__dirname, '..', 'www');
const site = http.createServer((q, r) => { const f = path.join(www, decodeURIComponent(q.url.split('?')[0]).replace(/\/$/, '/index.html')); if (!f.startsWith(www) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'content-type': types[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(r); });
const api = async (m, c, corps, jeton) => { const r = await fetch(API + c, { method: m, headers: { 'content-type': 'application/json', ...(jeton ? { authorization: jeton } : {}) }, body: corps ? JSON.stringify(corps) : undefined }); return { status: r.status, json: await r.json().catch(() => null) }; };
let pb, nav;
(async () => {
  assert.ok(APP && fs.existsSync(path.join(APP, 'pb_hooks', 'reglages.pb.js')), 'COMPTE_APP doit pointer sur le dossier app du serveur du compte v0.1.7');
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'pqlabo-'));
  const args = ['--dir', path.join(dir, 'd'), '--hooksDir', path.join(APP, 'pb_hooks'), '--migrationsDir', path.join(APP, 'pb_migrations'), '--publicDir', path.join(APP, 'pb_public')];
  const env = { ...process.env, SMTP_HOST: '' };
  execFileSync(PB, ['migrate', 'up', ...args], { env });
  execFileSync(PB, ['superuser', 'upsert', ADMIN.email, ADMIN.pass, '--dir', path.join(dir, 'd')]);
  pb = spawn(PB, ['serve', '--http', `127.0.0.1:${PORT}`, '--hooksWatch=false', `--origins=${SITE}`, ...args], { env, stdio: 'ignore' });
  for (let i = 0; i < 80; i++) { try { if ((await fetch(API + '/api/health')).ok) break; } catch (_) {} await attendre(100); }
  await new Promise(r => site.listen(WEB, r));
  const a = await api('POST', '/api/collections/_superusers/auth-with-password', { identity: ADMIN.email, password: ADMIN.pass });
  let adm = a.json && a.json.token;
  if (!adm) { const t = execFileSync(PB, ['superuser', 'otp', ADMIN.email, '--dir', path.join(dir, 'd')]).toString();
    adm = (await api('POST', '/api/collections/_superusers/auth-with-otp', { otpId: t.match(/Id:\s+(\S+)/)[1], password: t.match(/Pass:\s+(\S+)/)[1], mfaId: a.json.mfaId })).json.token; }
  assert.ok(adm, 'admin connecté');
  // l'admin passe à 8 cartes gratuites depuis atelier-c7
  assert.strictEqual((await api('POST', '/api/reglages/admin/changer', { app: 'party-quest', cle: 'cartes_gratuites', valeur: 8 }, adm)).status, 200);

  nav = await chromium.launch();
  for (const [nom, gabarit] of [['iPhone SE', devices['iPhone SE']], ['Android', devices['Pixel 5']]]) {
    const ctx = await nav.newContext(gabarit);
    await ctx.addInitScript(api => { window.XLNDR_COMPTE_API = api; }, API);
    const p = await ctx.newPage(); const errs = [];
    p.on('pageerror', e => errs.push(e.message)); p.on('console', m => m.type() === 'error' && !/Failed to load resource/.test(m.text()) && errs.push(m.text()));
    const envois = []; p.on('request', q => { if (q.url().endsWith('/api/donnees/envoi')) envois.push(JSON.parse(q.postData())); });
    await p.goto(SITE + '/'); await p.waitForFunction(() => window.XlndrLabo && st.freeLimit === 8, null, { timeout: 8000 });
    // pas de Labo côté client·e
    assert.strictEqual((await p.textContent('#bLab')).trim(), 'Données');
    await p.evaluate(() => openLab());
    const t = await p.textContent('#pBody');
    for (const x of ['CLASSEMENT', 'MONÉTISATION', 'PORTE MYSTÈRE', 'RÉGLAGES', 'Envoyer mes données']) assert.ok(!t.includes(x), nom + ' : ' + x + ' visible');
    assert.ok(t.includes('totaux anonymes') && await p.$('#rst') && await p.$('#exp'));
    // mesure : une partie de « Qui pourrait… » à 4 joueur·ses, une note, l'écran d'achat, un clic, la porte mystère
    await p.evaluate(() => { st.players = [newPlayer(), newPlayer(), newPlayer(), newPlayer()]; save(); openMode('qui'); });
    await p.evaluate(() => { for (let i = 0; i < 3; i++) countCard(true); closeMode(); });
    await p.waitForSelector('.stars button'); await p.click('.stars button[data-n="4"]');
    await p.waitForTimeout(600);
    await p.evaluate(() => paywall('boutique')); await p.click('#mBox [data-o="pack"]'); await p.evaluate(() => closeModal());
    const S = await p.evaluate(() => XlndrLabo.semaineIso(new Date()));
    const w = await p.evaluate(s => JSON.parse(localStorage.getItem('xlndr-labo-party-quest'))[s], S);
    assert.deepStrictEqual(w, { 'parties.a': 1, 'taille_groupe.4-6': 1, 'cartes_avant_paywall.0-8': 1, 'note.a.4': 1, paywall_vues: 1, 'clic_acheter.pack': 1, 'clic_prix.a': 1 }, nom);
    // la semaine en cours ne part pas ; une semaine terminée part, sans la clé non déclarée ; une semaine trop vieille est jetée
    assert.strictEqual(await p.evaluate(() => XlndrLabo.envoyer()), true); assert.strictEqual(envois.length, 0, 'semaine en cours envoyée');
    const avant = await p.evaluate(() => XlndrLabo.semaineIso(new Date(Date.now() - 7 * 86400000)));
    const vieille = await p.evaluate(() => XlndrLabo.semaineIso(new Date(Date.now() - 60 * 86400000)));
    await p.evaluate(([s, v]) => { const o = JSON.parse(localStorage.getItem('xlndr-labo-party-quest')); o[s] = { 'parties.b': 2, 'porte_mystere.quiz-bar': 1, intrus: 5 }; o[v] = { 'parties.a': 1 }; localStorage.setItem('xlndr-labo-party-quest', JSON.stringify(o)); }, [avant, vieille]);
    assert.strictEqual(await p.evaluate(() => XlndrLabo.envoyer()), true);
    assert.strictEqual(envois.length, 1, nom + ' : un seul envoi');
    assert.deepStrictEqual(envois[0], { format: 'xlndr-mesure/v1', app: 'party-quest', semaine: avant, compteurs: { 'parties.b': 2, 'porte_mystere.quiz-bar': 1 } });
    const reste = await p.evaluate(() => Object.keys(JSON.parse(localStorage.getItem('xlndr-labo-party-quest'))));
    assert.deepStrictEqual(reste, [S], nom + ' : semaine envoyée et vieille semaine effacées');
    // remise à zéro : efface aussi les totaux pas encore envoyés
    await p.evaluate(() => openLab()); await p.click('#rst'); await p.click('#y');
    assert.strictEqual(await p.evaluate(() => localStorage.getItem('xlndr-labo-party-quest')), null);
    // hors ligne : la dernière valeur connue du réglage reste appliquée
    await p.reload(); await p.waitForFunction(() => window.XlndrLabo && st.freeLimit === 8);
    assert.deepStrictEqual(errs, [], nom);
    await ctx.close();
  }
  // côté serveur : la semaine a bien été reçue deux fois (iPhone + Android), sous le seuil donc illisible
  const d = await api('GET', '/api/donnees/admin/semaine?app=party-quest&semaine=' + (await (async () => { const x = new Date(Date.now() - 7 * 86400000); const t = new Date(Date.UTC(x.getUTCFullYear(), x.getUTCMonth(), x.getUTCDate())); t.setUTCDate(t.getUTCDate() + 4 - (t.getUTCDay() || 7)); const an = t.getUTCFullYear(), n = Math.ceil(((t - Date.UTC(an, 0, 1)) / 86400000 + 1) / 7); return an + '-W' + String(n).padStart(2, '0'); })()), null, adm);
  assert.strictEqual(d.status, 200); assert.strictEqual(d.json.envois, null, 'moins de 10 envois : rien de lisible');
  console.log('OK · Labo : rien côté client·e, réglage lu depuis le serveur (8), mesure N1 comptée et envoyée (clés déclarées, semaine terminée), remise à zéro, iPhone SE et Android');
})().then(() => 0, e => { console.error('ÉCHEC', e.stack || e.message); return 1; }).then(async c => { nav && await nav.close(); pb && pb.kill(); site.close(); process.exit(c); });
