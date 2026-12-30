// Vente réelle (T-156) : logique pure, simulée (aucun compte Stripe, aucune clé), et garde-fou de la bascule.
// Usage : node --test test/vente.test.js
const test = require('node:test'), assert = require('node:assert'), fs = require('node:fs'), path = require('node:path');
const V = require('../www/vente.js');
const www = f => fs.readFileSync(path.join(__dirname, '..', 'www', f), 'utf8');
const CAT = JSON.parse(www('kit/droits.json'));
const CFG = { active: true, mode: 'test', liens: { pack: 'https://buy.stripe.com/test_p', prem: 'https://buy.stripe.com/test_q' } };

test('livrée COUPÉE : mode mesure jusqu\'au SIREN', () => {
  assert.strictEqual(V.VENTE.active, false);
  assert.deepStrictEqual(V.VENTE.liens, { pack: '', prem: '' }, 'aucun lien de paiement dans le code avant le compte Stripe');
  assert.ok(!V.ventePossible('prem', null, false, V.VENTE, CAT));
});

test('un lien n\'est accepté que vers Stripe, dans le bon mode', () => {
  assert.ok(V.lienValide('https://buy.stripe.com/test_abc', 'test'));
  assert.ok(!V.lienValide('https://buy.stripe.com/abc', 'test'), 'lien réel refusé en mode test');
  assert.ok(V.lienValide('https://buy.stripe.com/abc', 'reel'));
  assert.ok(!V.lienValide('https://buy.stripe.com/test_abc', 'reel'), 'lien de test refusé en mode réel');
  for (const u of ['https://evil.example/test_abc', 'http://buy.stripe.com/test_abc', 'https://buy.stripe.com.evil.example/test_a', 'javascript:alert(1)', '', null, 'pas une adresse'])
    assert.ok(!V.lienValide(u, 'test'), String(u));
});

test('jamais de Stripe dans l\'app Android, un pack doit être au catalogue', () => {
  assert.ok(V.ventePossible('prem', null, false, CFG, CAT));
  assert.ok(!V.ventePossible('prem', null, true, CFG, CAT), 'Android');
  assert.ok(!V.ventePossible('prem', null, false, { ...CFG, active: false }, CAT), 'coupée');
  assert.ok(V.ventePossible('pack', 'pack:qui-trash', false, CFG, CAT));
  assert.ok(!V.ventePossible('pack', 'pack:sons', false, CFG, CAT), 'pack hors catalogue');
  assert.ok(!V.ventePossible('pack', 'theme:pastel', false, CFG, CAT), 'un thème n\'est pas un pack');
  assert.ok(!V.ventePossible('pack', null, false, CFG, CAT));
  assert.ok(!V.ventePossible('theme', 'theme:pastel', false, CFG, CAT), 'thèmes pas en vente');
  assert.ok(!V.ventePossible('prem', null, false, { ...CFG, liens: { pack: '', prem: '' } }, CAT), 'sans lien');
});

test('adresse de paiement : référence de l\'offre, aucune donnée personnelle', () => {
  const u = new URL(V.lienPaiement('pack', 'pack:qui-entre-collegues', CFG));
  assert.strictEqual(u.origin + u.pathname, 'https://buy.stripe.com/test_p');
  assert.strictEqual(u.searchParams.get('client_reference_id'), 'pack-qui-entre-collegues');
  assert.strictEqual(u.searchParams.get('locale'), 'fr');
  assert.strictEqual(new URL(V.lienPaiement('prem', null, CFG)).searchParams.get('client_reference_id'), 'prem');
  assert.deepStrictEqual([...u.searchParams.keys()].sort(), ['client_reference_id', 'locale']);
});

test('retour de paiement : lu avec prudence', () => {
  const ok = '?achat=ok&offre=prem&session_id=cs_test_ABC123';
  assert.deepStrictEqual(V.lireRetour(ok, null), { offre: 'prem', objet: null, session: 'cs_test_ABC123' });
  assert.strictEqual(V.lireRetour('?achat=ok&offre=prem&session_id=bidon', null), null, 'identifiant de session invalide');
  assert.strictEqual(V.lireRetour('?achat=ok&offre=prem', null), null);
  assert.strictEqual(V.lireRetour('?achat=ok&offre=autre&session_id=cs_test_A', null), null);
  assert.strictEqual(V.lireRetour('?offre=prem&session_id=cs_test_A', null), null);
  assert.strictEqual(V.lireRetour('?achat=annule', null), null);
  const pack = '?achat=ok&offre=pack&session_id=cs_live_Z9';
  assert.strictEqual(V.lireRetour(pack, { offre: 'pack', objet: 'pack:qui-trash' }).objet, 'pack:qui-trash');
  assert.strictEqual(V.lireRetour(pack, null).orphelin, true, 'autre navigateur : on ne devine pas le pack');
  assert.strictEqual(V.lireRetour(pack, { offre: 'prem' }).orphelin, true);
});

test('achats : une session ne compte qu\'une fois, un orphelin ne débloque rien', () => {
  const st = {};
  assert.ok(V.enregistrer(st, { offre: 'pack', objet: 'pack:qui-trash', session: 'cs_test_1' }));
  assert.ok(!V.enregistrer(st, { offre: 'pack', objet: 'pack:qui-trash', session: 'cs_test_1' }));
  assert.ok(!V.enregistrer(st, { orphelin: true, offre: 'pack', session: 'cs_test_2' }));
  assert.ok(!V.enregistrer(st, null));
  assert.ok(V.possede(st, 'pack:qui-trash', CAT) && !V.possede(st, 'pack:qui-couple', CAT) && !V.possede(st, 'limite:cartes', CAT));
  assert.deepStrictEqual(st.achats.sessions, ['cs_test_1']);
});

test('premium à vie : tout ce qui existait à l\'achat, pas les contenus sortis après (règle de legal.html)', () => {
  const cat = { avantages: [
    { objet: 'limite:cartes', depuis: '0.1.0', premium: true }, { objet: 'pack:qui-trash', depuis: '0.1.0', premium: true },
    { objet: 'pack:futur', depuis: '0.9.0', premium: true }, { objet: 'theme:pastel', depuis: '0.1.0', premium: false }] };
  const st = {}; V.enregistrer(st, { offre: 'prem', session: 'cs_test_P', version: '0.3.20' });
  assert.ok(V.possede(st, 'limite:cartes', cat) && V.possede(st, 'pack:qui-trash', cat));
  assert.ok(!V.possede(st, 'pack:futur', cat), 'contenu sorti après');
  assert.ok(!V.possede(st, 'theme:pastel', cat), 'un thème n\'est pas compris');
  assert.ok(!V.possede(st, 'pack:inconnu', cat));
  assert.ok(!V.possede({}, 'pack:qui-trash', cat));
  const sansVersion = {}; V.enregistrer(sansVersion, { offre: 'prem', session: 'cs_test_Q' });
  assert.ok(!V.possede(sansVersion, 'pack:futur', cat), 'version inconnue : jamais plus large que prévu');
});

// GARDE-FOU : la vente ne peut pas être allumée tant que le dossier n'est pas prêt. Il mord aujourd'hui (brouillons) et vaudra à la bascule.
function pret() {
  const manques = [];
  if (!V.lienValide(V.VENTE.liens.pack, V.VENTE.mode) || !V.lienValide(V.VENTE.liens.prem, V.VENTE.mode)) manques.push('liens Stripe absents ou du mauvais mode');
  for (const f of ['cgv.html', 'legal.html']) if (/\[À COMPLÉTER/.test(www(f))) manques.push(f + ' : champs [À COMPLÉTER]');
  if (/Aucun achat réel|Cette version est un test/.test(www('legal.html'))) manques.push('legal.html annonce encore « aucun achat réel »');
  if (/aucun achat réel/.test(www('index.html'))) manques.push('l\'écran titre annonce encore « aucun achat réel »');
  if (/anonyme/.test(www('legal.html').split('<h2>Hébergeur</h2>')[0])) manques.push('legal.html : éditeur encore anonyme');
  return manques;
}
test('garde-fou : allumée seulement si le dossier est prêt', () => {
  const manques = pret();
  if (V.VENTE.active) assert.deepStrictEqual(manques, [], 'VENTE.active=true alors que : ' + manques.join(' ; '));
  else assert.ok(manques.length >= 3, 'le garde-fou doit mordre tant que les brouillons sont là : ' + manques.join(' ; '));
});

test('les textes de l\'écran d\'achat citent la TVA, la case et les CGV', () => {
  const h = www('index.html');
  for (const t of ['id="renonce"', 'cgv.html', 'esc(V.mentionTva)', 'disabled>Payer']) assert.ok(h.includes(t), t);
  assert.ok(V.VENTE.mentionTva.includes('L. 233-3 du CIBS'));
  assert.ok(/pixel-rave\.js','vente\.js','cgv\.html'/.test(www('sw.js')), 'gardés hors ligne');
});
