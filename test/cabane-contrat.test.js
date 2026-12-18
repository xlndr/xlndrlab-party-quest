'use strict';
const test = require('node:test'), assert = require('node:assert');
const fs = require('fs'), path = require('path');
const C = require('../cabane/contrat/valider.js');
const S = require('../cabane/vue/surete.js');
const demoTxt = fs.readFileSync(path.join(__dirname, '../cabane/contrat/exemple-demo.json'), 'utf8');
const demo = () => JSON.parse(demoTxt);
const refuse = (d, chemin, morceau) => {
  const r = C.valider(d);
  assert.equal(r.ok, false, 'devrait être refusé');
  assert.ok(r.erreurs.some(e => e.chemin === chemin && (!morceau || e.message.includes(morceau))), JSON.stringify(r.erreurs));
};

test('l\'exemple de démo est valide', () => {
  const r = C.validerTexte(demoTxt);
  assert.deepEqual(r.erreurs, []);
  assert.equal(r.ok, true);
});

test('le schéma décrit les mêmes statuts, états et thèmes que le validateur', () => {
  const s = JSON.parse(fs.readFileSync(path.join(__dirname, '../cabane/contrat/schema.json'), 'utf8'));
  assert.deepEqual(s.properties.taches.items.properties.statut.enum, C.STATUTS);
  assert.deepEqual(s.properties.equipe.items.properties.etat.enum, C.ETATS);
  assert.deepEqual(s.properties.espace.properties.theme.enum, C.THEMES);
});

test('clés inconnues, __proto__ et champs manquants refusés', () => {
  let d = demo(); d.extra = 1; refuse(d, '$.extra', 'inconnue');
  d = demo(); delete d.taches; refuse(d, '$.taches', 'manquant');
  d = JSON.parse(demoTxt.replace('"espace"', '"__proto__": {"x":1}, "espace"'));
  refuse(d, '$.__proto__', 'inconnue');
});

test('liens : https seulement', () => {
  for (const u of ['javascript:alert(1)', 'http://exemple.org', 'data:text/html,<b>', '//exemple.org', 'https://user:mdp@exemple.org', 'https://exemple.org/a b', ' https://exemple.org', 'HTTPS://x', 'vbscript:x']) {
    const d = demo(); d.taches[0].lien = u;
    if (u === 'HTTPS://x') { assert.equal(C.valider(d).ok, true, 'schéma insensible à la casse, normalisé'); continue; }
    refuse(d, '$.taches[0].lien');
  }
});

test('texte hostile : accepté comme donnée (échappé à l\'affichage), mais pas les caractères de contrôle', () => {
  let d = demo(); d.taches[0].titre = '<img src=x onerror=alert(1)>';
  assert.equal(C.valider(d).ok, true);
  d = demo(); d.taches[0].titre = 'a\u0000b'; refuse(d, '$.taches[0].titre', 'contrôle');
  d = demo(); d.taches[0].titre = 'a\u202Eb'; refuse(d, '$.taches[0].titre', 'contrôle');
  d = demo(); d.taches[0].titre = 'ligne1\nligne2'; refuse(d, '$.taches[0].titre', 'contrôle');
  d = demo(); d.taches[0].note = 'ligne1\nligne2'; assert.equal(C.valider(d).ok, true);
});

test('données sensibles refusées (secret, e-mail, IP, IBAN, SIREN, /admin)', () => {
  const cas = ['mot de passe : abc', 'api_key=zzz', 'AGE-SECRET-KEY-1ABC', 'écrire à moi@exemple.org', 'serveur 149.202.62.189', 'IBAN FR76 3000 6000 0112 3456 7890 189', 'SIREN 123 456 789', 'https://x.org/admin'];
  for (const t of cas) { const d = demo(); d.equipe[0].bulle = t; refuse(d, '$.equipe[0].bulle', 'sensible'); }
  const d = demo(); d.equipe[0].bulle = 'moi@exemple.org';
  assert.equal(C.valider(d, { refuserSensible: false }).ok, true);
});

test('liens : secrets, e-mails, adresses internes et /admin refusés', () => {
  for (const u of ['https://x.fr/?token=abc', 'https://x.fr/?api_key=1', 'https://x.fr/a@b.fr', 'https://127.0.0.1/p', 'https://localhost/p', 'https://x.fr/admin']) {
    const d = demo(); d.taches[0].lien = u; refuse(d, '$.taches[0].lien', 'sensible');
  }
});

test('secrets usuels supplémentaires refusés', () => {
  for (const t of ['mdp: hunter2', 'clé API abc', 'Bearer eyJhbGciOiJI', 'ghp_abcdefghijklmnopqrstuvwxyz0123', 'AKIAIOSFODNN7EXAMPLE', 'api key 1']) {
    const d = demo(); d.equipe[0].bulle = t; refuse(d, '$.equipe[0].bulle', 'sensible');
  }
});

test('faux positifs évités : référence produit, version, rôle admin', () => {
  for (const t of ['Réf. commande FR12 ABCD EFGH IJKL', 'Version 1.2.3.4.5', 'Préparer le rôle user/admin', 'Version 300.2.3.4']) {
    const d = demo(); d.equipe[0].bulle = t; assert.equal(C.valider(d).ok, true, t);
  }
  const d = demo(); d.equipe[0].bulle = 'IBAN FR7630006000011234567890189'; refuse(d, '$.equipe[0].bulle', 'sensible');
});

test('caractères invisibles et séparateurs refusés', () => {
  for (const c of ['\u200E', '\u2028', '\u0085', '\uFEFF', '\u200B', '\uD800']) {
    const d = demo(); d.taches[0].titre = 'a' + c + 'b'; refuse(d, '$.taches[0].titre', 'contrôle');
  }
  const d = demo(); d.taches[0].titre = 'Café 😀 ok'; assert.equal(C.valider(d).ok, true);
});

test('références, doublons et dates', () => {
  let d = demo(); d.taches[1].id = d.taches[0].id; refuse(d, '$.taches[1].id', 'double');
  d = demo(); d.taches[0].projet = 'fantome'; refuse(d, '$.taches[0].projet', 'inconnu');
  d = demo(); d.taches[0].equipe = 'fantome'; refuse(d, '$.taches[0].equipe', 'inconnu');
  d = demo(); d.journal[0].qui = 'fantome'; refuse(d, '$.journal[0].qui', 'inconnu');
  d = demo(); d.taches[0].echeance = '2026-02-30'; refuse(d, '$.taches[0].echeance');
  d = demo(); d.genere = '18/12/2026'; refuse(d, '$.genere');
  d = demo(); d.taches[0].statut = 'fini'; refuse(d, '$.taches[0].statut');
  d = demo(); d.equipe[0].id = 'A B'; refuse(d, '$.equipe[0].id');
  d = demo(); d.espace.accent = 'rouge'; refuse(d, '$.espace.accent');
});

test('limites de taille', () => {
  const d = demo(); d.equipe = Array.from({ length: 51 }, (_, i) => ({ id: 'm' + i, nom: 'M', etat: 'actif' }));
  refuse(d, '$.equipe', 'trop');
  const e = demo(); e.taches[0].titre = 'x'.repeat(121); refuse(e, '$.taches[0].titre', 'long');
  assert.equal(C.validerTexte('x'.repeat(1048577)).ok, false);
});

test('validerTexte ne lève jamais d\'exception', () => {
  for (const x of ['', '{', 'null', '[]', '42', undefined, null, '{"format":1}']) assert.equal(C.validerTexte(x).ok, false);
  assert.equal(C.valider(null).ok, false);
});

test('lienHttps', () => {
  assert.equal(C.lienHttps('https://exemple.org/a?b=1'), 'https://exemple.org/a?b=1');
  assert.equal(C.lienHttps('javascript:alert(1)'), null);
  assert.equal(C.lienHttps(42), null);
});

test('esc échappe tout ce qui peut sortir d\'un contexte HTML ou d\'attribut', () => {
  assert.equal(S.esc('<img src=x onerror="a(\'b\')">&`'), '&lt;img src=x onerror=&quot;a(&#39;b&#39;)&quot;&gt;&amp;&#96;');
  assert.equal(S.esc(null), '');
});

// Faux DOM minimal : vérifie que el() ne passe que par des nœuds texte et des attributs contrôlés.
function fauxDoc() {
  const mk = tag => ({ tag, attrs: {}, kids: [], setAttribute(k, v) { this.attrs[k] = v; }, appendChild(c) { this.kids.push(c); } });
  return { createElement: mk, createTextNode: t => ({ texte: t }) };
}
test('el() : texte en nœud texte, on* et style ignorés, href https seulement', () => {
  const doc = fauxDoc();
  const n = S.el(doc, 'div', { onclick: 'x()', style: 'x', class: 'c' }, '<script>alert(1)</script>');
  assert.deepEqual(n.attrs, { class: 'c' });
  assert.deepEqual(S.el(doc, 'a', { formaction: 'x', srcset: 'y', 'data-k': 'v' }, 5).attrs, { 'data-k': 'v' });
  assert.deepEqual(n.kids, [{ texte: '<script>alert(1)</script>' }]);
  assert.equal(S.el(doc, 'a', { href: 'javascript:alert(1)' }, 't').attrs.href, undefined);
  const a = S.lien(doc, 'https://exemple.org', 'ok');
  assert.equal(a.tag, 'a'); assert.equal(a.attrs.rel, 'noopener noreferrer');
  assert.equal(S.lien(doc, 'javascript:alert(1)', 'non').tag, 'span');
});

test('CSP : pas d\'inline ni d\'évaluation', () => {
  assert.ok(!/unsafe-inline|unsafe-eval/.test(S.CSP));
  assert.ok(S.CSP.includes("frame-ancestors 'none'"));
});
