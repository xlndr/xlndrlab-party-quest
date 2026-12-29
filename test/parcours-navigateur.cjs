// Parcours complet et achat en mode mesure (T-009), gabarits iPhone et Android, hors serveur du compte.
// Usage : node test/parcours-navigateur.cjs            (tout sur Chromium si WebKit n'est pas installé)
//         WEBKIT=1 node test/parcours-navigateur.cjs   (exige WebKit pour les gabarits iPhone, comme en CI)
const pw = require('playwright'), { devices } = pw;
const http = require('node:http'), fs = require('node:fs'), path = require('node:path'), assert = require('node:assert');
const www = path.join(__dirname, '..', 'www'), types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.png': 'image/png', '.woff2': 'font/woff2', '.webmanifest': 'application/manifest+json' };
const site = http.createServer((q, r) => { const f = path.join(www, decodeURIComponent(q.url.split('?')[0]).replace(/\/$/, '/index.html')); if (!f.startsWith(www) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'content-type': types[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(r); });

async function moteur(type) {
  try { return { nav: await pw[type].launch(), type }; } catch (e) {
    if (type !== 'webkit' || process.env.WEBKIT) throw e;
    console.log('⚠ WebKit absent : gabarit iPhone joué sur Chromium');
    return { nav: await pw.chromium.launch(), type: 'chromium' };
  }
}

async function parcours(nom, SITE) {
  const d = devices[nom], { nav, type } = await moteur(d.defaultBrowserType);
  try {
    const ctx = await nav.newContext({ ...d }), errs = [], sorties = [];
    await ctx.route(u => !String(u).startsWith(SITE), r => { sorties.push(r.request().method() + ' ' + r.request().url()); return r.abort(); });
    const p = await ctx.newPage(); p.on('pageerror', e => errs.push(e.message)); p.setDefaultTimeout(8000);
    const pret = () => p.waitForFunction(() => window.XlndrPixous && window.XlndrLabo && window.XlndrSon && window.XK);
    const clic = s => p.locator(s).first().tap();
    const txt = t => p.getByRole('button', { name: t }).first().tap();
    const compteurs = () => p.evaluate(() => Object.values(JSON.parse(localStorage.getItem('xlndr-labo-party-quest') || '{}'))[0] || {});
    const modale = () => p.evaluate(() => document.querySelector('#modal').classList.contains('on') ? document.querySelector('#mBox').innerText : null);
    // Le bouton est-il entièrement dans l'écran (après défilement si sa zone défile) ?
    const atteignable = async (s, quoi) => { const l = p.locator(s).first(); await l.scrollIntoViewIfNeeded(); const b = await l.boundingBox(), v = p.viewportSize(); assert.ok(b && b.x >= -1 && b.y >= -1 && b.x + b.width <= v.width + 1 && b.y + b.height <= v.height + 1, quoi + ' hors écran : ' + JSON.stringify(b) + ' / ' + JSON.stringify(v)); };

    // 1. Titre → joueur·ses → salle
    await p.goto(SITE + '/index.html'); await pret();
    await p.locator('#title .logo').tap(); await p.locator('#setup.on').waitFor();
    const noms = ['Léa', 'Hugo', 'Inès', 'Sam'];
    await txt('+ joueur'); await txt('+ joueur');
    for (let i = 0; i < 4; i++) await p.locator('#plist input').nth(i).fill(noms[i]);
    await atteignable('#goHub', 'C’est parti'); await clic('#goHub'); await p.locator('#hub.on').waitFor();
    for (const s of ['#bPlayers', '#bSound', '#bTheme', '#bLab']) await atteignable(s, s);
    assert.strictEqual(await p.locator('#menu button').count(), 7);
    const ouvrir = async n => { await p.locator('#menu button', { hasText: n }).tap(); await p.locator('#panel.on').waitFor(); };
    const retour = async () => { await clic('#pBack'); await p.locator('#hub.on').waitFor(); };

    // 2. Qui pourrait… : 12 cartes gratuites, écran d'achat à la 13e, « Peut-être plus tard »
    await ouvrir('Qui pourrait');
    for (let i = 0; i < 12; i++) { assert.strictEqual(await modale(), null, 'pas d’achat avant la 13e'); await txt(/Carte suivante/); }
    assert.strictEqual(await modale(), null);
    await txt(/Carte suivante/);
    assert.match(await modale(), /tout joué/i);
    for (const o of ['pack', 'prem', 'non']) await atteignable(`#mBox [data-o="${o}"]`, 'offre ' + o);
    await atteignable('#pwCompte', 'Déjà premium');
    await clic('#mBox [data-o="non"]'); assert.strictEqual(await modale(), null);
    assert.strictEqual(await p.locator('#pBody .card .cnt').innerText(), '13 cartes', 'la 13e carte s’affiche après l’écran d’achat');
    for (let i = 0; i < 3; i++) await txt(/Carte suivante/);
    assert.strictEqual(await modale(), null, 'pas de deuxième écran dans la même partie');
    await retour(); assert.match(await modale(), /fun/i); await clic('#mBox .stars button[data-n="4"]'); await p.waitForFunction(() => !document.querySelector('#modal').classList.contains('on'));

    // 3. Je n'ai jamais : pack verrouillé → offre pack → merci, prix juste, pack utilisable
    await ouvrir("Je n'ai jamais");
    await txt(/🔒 Trash/); assert.match(await modale(), /Trash/); assert.match(await modale(), /1,99 €/); assert.match(await modale(), /4,99 €/);
    await clic('#mBox [data-o="pack"]');
    assert.match(await modale(), /rien n'est vendu/i); assert.match(await modale(), /Ce pack est débloqué pour cette partie/);
    for (const k of ['lt1', '1a2', '2a3', 'gt3']) await atteignable(`#mBox [data-pj="${k}"]`, 'prix ' + k);
    await clic('#mBox [data-pj="1a2"]'); assert.match(await modale(), /c'est noté/i);
    await clic('#okP'); assert.strictEqual(await modale(), null);
    assert.strictEqual(await p.locator('#pBody .card .tag').innerText().then(s => s.toUpperCase()), 'TRASH');
    // « Débloqué pour cette partie » : on change de pack, on revient, sans cadenas ni nouvel écran d'achat
    await txt(/^Gratuit$/); await txt(/^Trash$/); assert.strictEqual(await modale(), null, 'le pack reste débloqué');
    await retour(); if (await modale()) await clic('#skipR');
    await ouvrir("Je n'ai jamais"); await txt(/🔒 Trash/); assert.ok(await modale(), 'partie suivante : de nouveau verrouillé'); await clic('#mBox [data-o="non"]'); await retour();

    // 4. Action ou Vérité : la 13e action passe par l'écran d'achat, et la partie continue ensuite
    const tourAV = async choix => { await txt(/Tirer un joueur/); await p.getByRole('button', { name: choix, exact: true }).tap({ timeout: 15000 }); };
    for (const sortie of ['non', 'pack', 'prem']) {
      await ouvrir('Action ou Vérité');
      await p.evaluate(() => { cur.cards = st.freeLimit; });
      await tourAV('Action'); assert.match(await modale(), /tout joué/i);
      await clic(`#mBox [data-o="${sortie}"]`); if (sortie !== 'non') { assert.match(await modale(), /La partie continue/); await clic('#okP'); }
      assert.strictEqual(await p.locator('#pBody .card .tag').innerText(), 'ACTION', sortie + ' : la carte demandée s’affiche');
      await txt(/Joueur suivant/); await tourAV('Vérité'); assert.strictEqual(await modale(), null);
      assert.strictEqual(await p.locator('#pBody .card .tag').innerText(), 'VÉRITÉ');
      await retour(); if (await modale()) await clic('#skipR');
    }

    // 4 bis. Sortir par « Déjà premium ? Mon compte » ne bloque pas la partie non plus
    await p.evaluate(() => { window.ouvrirCompte = XlndrCompte.ouvrir; XlndrCompte.ouvrir = () => {}; });
    await ouvrir('Action ou Vérité'); await p.evaluate(() => { cur.cards = st.freeLimit; });
    await tourAV('Action'); await clic('#pwCompte'); assert.strictEqual(await p.locator('#pBody .card .tag').innerText(), 'ACTION');
    await retour(); if (await modale()) await clic('#skipR');
    await p.evaluate(() => { XlndrCompte.ouvrir = window.ouvrirCompte; });

    // 5. Compteur et boîte à sons : jamais de limite ; leurs offres ouvrent la fausse porte
    await ouvrir('Compteur');
    for (let i = 0; i < 15; i++) await txt('+1');
    assert.strictEqual(await modale(), null); await txt(/Historique/); assert.ok(await modale()); await clic('#mBox [data-o="non"]');
    await retour(); if (await modale()) await clic('#skipR');
    await ouvrir('Boîte à sons');
    for (const s of [/Roulement/, /Buzzer/, /Victoire/, /Prout/]) await txt(s);
    await txt(/Fête foraine/); assert.ok(await modale()); await clic('#mBox [data-o="non"]');
    await retour(); if (await modale()) await clic('#skipR');

    // 6. Boutique, thèmes, porte mystère
    await p.locator('#menu button', { hasText: 'Boutique' }).tap(); assert.match(await modale(), /La boutique/i);
    await clic('#mBox [data-o="prem"]'); assert.match(await modale(), /rien n'est vendu/i); assert.match(await modale(), /Rien n'est débloqué pour l'instant/); await clic('#okP');
    // Thème payant : la phrase parle d'essai, pas de pack
    await p.evaluate(() => paywall('theme:essai', () => {}, null, { nom: 'Essai', prix: '0,99 €' })); await clic('#mBox [data-o="theme"]');
    assert.match(await modale(), /Tu peux essayer ce thème/); await clic('#okP');
    await clic('#bTheme'); await p.locator('button,[role="button"]', { hasText: /Game Boy|Pastel/i }).first().waitFor();
    await p.keyboard.press('Escape'); await p.reload(); await pret(); await p.locator('#title .logo').tap(); await p.locator('#hub.on').waitFor();
    await ouvrir('Porte mystère'); await p.getByRole('button', { name: /Je veux/ }).first().tap(); assert.match(await p.locator('#pBody').innerText(), /je veux ! \(1\)/i); await retour();

    // 7. Ce que la mesure a compté (rien d'autre que des clés déclarées en niveau 1)
    const c = await compteurs();
    for (const k of ['parties.a', 'parties.b', 'parties.c', 'parties.d', 'parties.e', 'clic_acheter.pack', 'clic_acheter.premium', 'prix_juste.1a2', 'paywall_vues', 'porte_mystere.tinder-soiree']) assert.ok(c[k] >= 1, 'compté : ' + k + ' ' + JSON.stringify(c));
    const decl = JSON.parse(fs.readFileSync(path.join(www, 'kit', 'collecte.json'))), permis = new Set();
    for (const x of decl.donnees) if (x.niveau === 1) (x.valeurs || [null]).forEach(v => permis.add(v === null ? x.cle : x.cle + '.' + v));
    assert.deepStrictEqual(Object.keys(c).filter(k => !permis.has(k)), [], 'clés hors déclaration');

    // 8. Mes données, remise à zéro, mentions légales
    await clic('#bLab'); await atteignable('#rst', 'remise à zéro'); await clic('#rst'); await clic('#y');
    assert.deepStrictEqual(await compteurs(), {}); assert.strictEqual(await p.evaluate(() => st.players.length), 4, 'joueur·ses gardés');
    await p.goto(SITE + '/legal.html'); assert.match(await p.locator('body').innerText(), /Aucun achat réel/);

    // Ko-fi : visible sur le web, caché dans l'app Android (règle paiements de Google Play)
    await p.goto(SITE + '/index.html'); await pret(); assert.strictEqual(await p.locator('#kofi').isVisible(), true, 'Ko-fi visible sur le web');
    const andro = await ctx.newPage(); await andro.addInitScript(() => { window.Capacitor = { isNativePlatform: () => true }; });
    await andro.goto(SITE + '/index.html'); await andro.locator('#title .ver').waitFor(); assert.strictEqual(await andro.locator('#kofi').isVisible(), false, 'Ko-fi caché dans l’app Android'); await andro.close();

    // 9. Raccourci d'icône, puis hors ligne (Chromium seulement : le service worker de Playwright WebKit ne le permet pas)
    await p.goto(SITE + '/index.html?action=av'); await pret(); await p.locator('#panel.on').waitFor(); assert.match(await p.locator('#pTitle').innerText(), /Action ou Vérité/i);
    if (type === 'chromium') {
      await p.evaluate(() => navigator.serviceWorker.register('sw.js').then(() => navigator.serviceWorker.ready).then(() => true));
      await p.waitForFunction(() => { caches.match('kit/xlndr-kit.js', { ignoreSearch: true }).then(a => caches.match('pixel-rave.js', { ignoreSearch: true }).then(b => { window.enCache = !!(a && b); })); return window.enCache === true; });
      await p.reload(); await ctx.setOffline(true); await p.reload(); await pret();
      await p.locator('#title .logo').tap(); await p.locator('#hub.on').waitFor(); await ouvrir('Qui pourrait'); await txt(/Carte suivante/);
      await ctx.setOffline(false);
    }

    // Aucun achat réel : rien ne part vers un service de paiement, aucun envoi (POST) pendant le parcours
    const lecture = s => ['reglages/', 'pixous/offres?'].some(c => s.startsWith('GET https://compte.xlndrlab.online/api/' + c));
    assert.deepStrictEqual(sorties.filter(s => !lecture(s)), [], 'requêtes sortantes');
    // WebKit signale comme erreur une lecture de fichier de l'app coupée par un rechargement ou un changement de page : sans effet.
    const coupee = e => e.includes(SITE.split('//')[1]) && e.includes('due to access control checks');
    assert.deepStrictEqual(errs.filter(e => !coupee(e)), [], 'erreurs de page');
    await ctx.close(); console.log('✅', nom, '(' + type + ')');
  } finally { await nav.close(); }
}

(async () => {
  await new Promise(r => site.listen(0, '127.0.0.1', r)); const SITE = 'http://127.0.0.1:' + site.address().port;
  let echecs = 0;
  for (const nom of ['iPhone SE', 'iPhone 13', 'Pixel 5', 'Galaxy S8']) await parcours(nom, SITE).catch(e => { echecs++; console.error('❌', nom, '\n', e.message.slice(0, 1500)); });
  site.close(); if (echecs) process.exitCode = 1;
})();
