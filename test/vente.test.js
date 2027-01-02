'use strict';
/* T-156 : la vente est livrée coupée. Ces tests gardent trois choses : rien ne peut s'acheter, rien n'est inventé, la règle des deux cases tient. */
const test = require('node:test'), assert = require('node:assert'), fs = require('node:fs'), path = require('node:path');
const W = path.join(__dirname, '..', 'www'), lire = f => fs.readFileSync(path.join(W, f), 'utf8');
const V = require(path.join(W, 'vente', 'vente.js')), cfg0 = JSON.parse(lire('vente/vente.json'));
const copie = o => JSON.parse(JSON.stringify(o));
const complet = () => { const c = copie(cfg0); c.mode = 'vente'; c.cgv_version = '2027-01-A'; c.cgv_publiee = true; c.acces_pret = true; Object.assign(c.vendeur, { nom_prenom: 'X Y', siren: '000000000', adresse: 'a', email: 'a@b.c', telephone: '0' }); c.tva.mention = 't'; c.mediateur = { nom: 'm', site: 's' }; c.offres.forEach(o => { o.lien_reel = 'https://pay.example/' + o.id; o.lien_test = 'https://pay.example/test_' + o.id; }); return c; };

test('livrée coupée : mode mesure, aucun achat possible', () => {
  assert.equal(cfg0.mode, 'mesure');
  assert.ok(/vente\/vente\.js/.test(lire('index.html')), 'l\'écran est câblé mais coupé par le mode');
  assert.equal(V.pret(cfg0), false); assert.equal(cfg0.cgv_publiee, false); assert.equal(cfg0.acces_pret, false);
  assert.ok(!/vente\.json/.test(lire('sw.js')), 'vente.json hors du précache : le coupe-circuit agit sans attendre une version');
  for (const o of cfg0.offres) assert.deepEqual(V.preparer(cfg0, o.id, { cgv: true, renonciation: true }), { ok: false, raison: 'pas_en_vente' });
});
test('rien n\'est inventé : vendeur, TVA, médiateur, version et liens vides', () => {
  for (const v of Object.values(cfg0.vendeur)) assert.ok(v === '' || v === 'EI');
  assert.equal(cfg0.tva.mention, ''); assert.equal(cfg0.mediateur.nom, ''); assert.equal(cfg0.cgv_version, '');
  for (const o of cfg0.offres) { assert.equal(o.lien_test, ''); assert.equal(o.lien_reel, ''); }
  assert.ok(V.manques(cfg0).length >= 10);
});
test('les prix de vente.json sont ceux de l\'écran (PRICES, prix A)', () => {
  const m = /const PRICES=\{A:\{pack:'([^']+)',prem:'([^']+)'\}\}/.exec(lire('index.html'));
  assert.ok(m); assert.equal(cfg0.offres.find(o => o.id === 'pack').prix_ttc, m[1]); assert.equal(cfg0.offres.find(o => o.id === 'premium').prix_ttc, m[2]);
});
test('mode vente : tout doit être rempli, sinon refus', () => {
  assert.equal(V.pret(complet()), true);
  for (const chemin of ['cgv_version', 'vendeur.siren', 'vendeur.adresse', 'vendeur.email', 'vendeur.telephone', 'vendeur.nom_prenom', 'tva.mention', 'mediateur.site', 'offres.0.lien_reel']) {
    const c = complet(), ks = chemin.split('.'); let o = c; for (const k of ks.slice(0, -1)) o = o[k]; o[ks.at(-1)] = ''; assert.equal(V.pret(c), false, chemin);
  }
  const c = complet(); c.vendeur.statut = 'SARL'; assert.equal(V.pret(c), false);
  for (const d of ['cgv_publiee', 'acces_pret']) { const x = complet(); x[d] = false; assert.equal(V.pret(x), false, d); }
  const y = complet(); y.mode = 'test'; y.cgv_publiee = false; assert.equal(V.pret(y), false, 'test : conditions en ligne exigées');
  const z = complet(); z.mode = 'test'; z.offres[0].lien_test = 'https://pay.example/reel'; assert.equal(V.pret(z), false, 'lien de test reconnaissable');
});
test('liens : https seulement', () => {
  const c = complet(); c.offres[0].lien_reel = 'http://pay.example/x'; assert.equal(V.pret(c), false);
  c.offres[0].lien_reel = 'javascript:alert(1)'; assert.equal(V.pret(c), false);
});
test('deux cases à cocher avant le lien (non précochées par défaut : il faut true exact)', () => {
  const c = complet();
  assert.equal(V.preparer(c, 'premium', {}).raison, 'cgv');
  assert.equal(V.preparer(c, 'premium', { cgv: true }).raison, 'renonciation');
  assert.equal(V.preparer(c, 'premium', { cgv: 'oui', renonciation: true }).raison, 'cgv');
  assert.equal(V.preparer(c, 'premium', { cgv: true, renonciation: 1 }).raison, 'renonciation');
  assert.equal(V.preparer(c, 'inconnue', { cgv: true, renonciation: true }).raison, 'offre_inconnue');
  assert.deepEqual(V.preparer(c, 'premium', { cgv: true, renonciation: true }), { ok: true, url: 'https://pay.example/premium' });
});
test('mode test : liens de test seulement, et jamais dans l\'app Android', () => {
  const c = complet(); c.mode = 'test'; c.vendeur.siren = ''; assert.equal(V.pret(c), true);
  assert.equal(V.preparer(c, 'pack', { cgv: true, renonciation: true }).url, 'https://pay.example/test_pack');
  c.offres[1].lien_test = ''; assert.equal(V.pret(c), false);
  assert.equal(V.pret(complet(), { androidApp: true }), false);
});
test('conditions de vente : brouillon bien marqué, pas de faux numéro, mêmes textes que le module', () => {
  const h = fs.readFileSync(path.join(__dirname, '..', 'vente-brouillon', 'cgv.html'), 'utf8');
  assert.match(h, /PROJET, PAS EN VIGUEUR/); assert.match(h, /noindex/);
  assert.ok(!/\b\d{9}\b|\b\d{14}\b|\b\d{2}[ .]\d{2}[ .]\d{2}[ .]\d{2}[ .]\d{2}\b/.test(h), 'aucun numéro type SIREN, SIRET ou téléphone');
  assert.ok((h.match(/À COMPLÉTER/g) || []).length >= 6);
  const sans = h.replace(/<[^>]+>/g, '');
  assert.ok(sans.includes(V.TEXTES.renonciation), 'texte de renonciation identique'); assert.ok(sans.includes(V.TEXTES.bouton));
  for (const t of ['rétractation', 'médiateur', 'TVA', 'obligation de paiement', 'entrepreneur individuel']) assert.ok(sans.includes(t), t);
});

test('le brouillon des CGV n\'est pas publié : hors de www/, et la publication ne prend que www/', () => {
  const liste = d => fs.readdirSync(d, { withFileTypes: true }).flatMap(e => e.isDirectory() ? liste(path.join(d, e.name)) : [path.join(d, e.name)]);
  const fichiers = liste(W).map(f => path.relative(W, f));
  assert.deepEqual(fichiers.filter(f => /cgv|conditions|LISEZMOI/i.test(f) && f.startsWith('vente')), [], 'aucun texte de vente dans www/vente');
  assert.ok(fs.existsSync(path.join(__dirname, '..', 'vente-brouillon', 'cgv.html')));
  const wf = fs.readFileSync(path.join(__dirname, '..', '.github', 'workflows', 'pwa-pages.yml'), 'utf8');
  assert.match(wf, /path:\s*www\s*\}/); assert.ok(!/vente-brouillon/.test(wf));
});
