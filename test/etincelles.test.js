const test = require('node:test'), assert = require('node:assert');
const { creer, CLE } = require('../www/etincelles.js');
const mem = () => { const m = {}; return { getItem: k => (k in m ? m[k] : null), setItem: (k, v) => { m[k] = String(v); }, m }; };
const T0 = new Date(2026, 11, 31, 20, 0).getTime();
test('premier lancement d\'un jeu : une seule fois', () => {
  const e = creer({ store: mem(), now: () => T0 });
  assert.equal(e.premiereOuverture('qui'), 5); assert.equal(e.premiereOuverture('qui'), 0); assert.equal(e.solde(), 5);
});
test('parties : 2 par partie, 2 parties par jeu et par jour', () => {
  const e = creer({ store: mem(), now: () => T0 });
  assert.equal(e.partieTerminee('qui'), 2); assert.equal(e.partieTerminee('qui'), 2); assert.equal(e.partieTerminee('qui'), 0);
  assert.equal(e.partieTerminee('jamais'), 2);
});
test('plafond de 60 par jour, remis à zéro le lendemain (minuit local)', () => {
  let t = T0; const e = creer({ store: mem(), now: () => t, fin: new Date(2027, 5, 1).getTime() });
  let tot = 0; ['a','b','c','d','e','f','g','h','i','j','k','l','m'].forEach(j => { tot += e.premiereOuverture(j); });
  assert.equal(tot, 60);
  t = new Date(2027, 0, 1, 0, 1).getTime(); assert.equal(e.partieTerminee('a'), 2);
});
test('bienvenue : une seule fois ; partage : une fois par jour', () => {
  const e = creer({ store: mem(), now: () => T0 });
  assert.equal(e.bienvenue(), 20); assert.equal(e.bienvenue(), 0);
  assert.equal(e.partage(), 5); assert.equal(e.partage(), 0);
});
test('dépense : 30 étincelles, jamais sous zéro', () => {
  const e = creer({ store: mem(), now: () => T0 });
  assert.equal(e.depenser(), false); e.bienvenue(); assert.equal(e.depenser(), false); e.premiereOuverture('qui'); e.premiereOuverture('jamais'); assert.equal(e.solde(), 30); assert.equal(e.depenser(), true); assert.equal(e.solde(), 0);
});
test('après la fin de la fête ou coupé : plus rien ne se gagne ni ne se dépense', () => {
  const e = creer({ store: mem(), now: () => new Date(2027, 0, 2, 0, 1).getTime() });
  assert.equal(e.actif(), false); assert.equal(e.bienvenue(), 0); assert.equal(e.depenser(), false);
  const f = creer({ store: mem(), now: () => T0 }); f.couper(true); assert.equal(f.premiereOuverture('x'), 0);
});
test('stockage abîmé : on repart de zéro ; rien dans pq_v1', () => {
  const s = mem(); s.setItem(CLE, '{pas du json'); const e = creer({ store: s, now: () => T0 }); assert.equal(e.solde(), 0);
  e.bienvenue(); assert.ok(!('pq_v1' in s.m)); assert.equal(JSON.parse(s.m[CLE]).solde, 20);
});
test('persistance : un autre objet relit le solde', () => {
  const s = mem(); creer({ store: s, now: () => T0 }).bienvenue();
  assert.equal(creer({ store: s, now: () => T0 }).solde(), 20);
});
