'use strict';
const test = require('node:test'), assert = require('node:assert');
const XK = require('../www/kit/xlndr-kit.js');
const { construire } = require('../www/kit/outils/index-themes.js');
const fs = require('fs'), path = require('path');

const themes = JSON.parse(fs.readFileSync(path.join(__dirname, '../www/kit/themes/themes.json'), 'utf8')).themes;
const d = (m, j) => new Date(2026, m - 1, j, 12);
const choix = (pref, date, possedes) => XK.choisirTheme({ defaut: 'party-quest', pref, themes, possedes: possedes || [], date });

test('saison de Noël : du 1er au 26 décembre inclus', () => {
  const noel = themes.find(t => t.id === 'noel');
  assert.equal(XK.saisonOuverte(noel, d(11, 30)), false);
  assert.equal(XK.saisonOuverte(noel, d(12, 1)), true);
  assert.equal(XK.saisonOuverte(noel, d(12, 26)), true);
  assert.equal(XK.saisonOuverte(noel, d(12, 27)), false);
});

test('saison qui passe le 31/12', () => {
  const t = { id: 'x', saison: { du: [12, 28], au: [1, 3] } };
  assert.equal(XK.saisonOuverte(t, d(12, 31)), true);
  assert.equal(XK.saisonOuverte(t, d(1, 2)), true);
  assert.equal(XK.saisonOuverte(t, d(1, 4)), false);
});

test('auto : Noël s\'allume seul en saison, thème de l\'app ensuite', () => {
  assert.equal(choix(null, d(12, 14)), 'noel');
  assert.equal(choix(null, d(12, 27)), 'party-quest');
});

test('« base » garde toujours le thème de l\'app, même à Noël', () => {
  assert.equal(choix('base', d(12, 14)), 'party-quest');
});

test('thème payant : seulement s\'il est possédé', () => {
  assert.equal(choix('pastel', d(6, 1)), 'party-quest');
  assert.equal(choix('pastel', d(6, 1), ['pastel']), 'pastel');
  assert.equal(choix('pastel', d(12, 14), ['pastel']), 'pastel', 'un choix explicite passe devant la saison');
});

test('choix devenu impossible (saison finie, thème supprimé) : retour en auto', () => {
  assert.equal(choix('noel', d(12, 27)), 'party-quest');
  assert.equal(choix('inconnu', d(6, 1)), 'party-quest');
});

test('tous les dossiers de thèmes sont valides et l\'index est à jour', () => {
  const { erreurs, texte } = construire();
  assert.deepEqual(erreurs, []);
  assert.equal(fs.readFileSync(path.join(__dirname, '../www/kit/themes/themes.json'), 'utf8'), texte);
});

test('verifierTheme repère un thème incomplet', () => {
  const e = XK.verifierTheme({ id: 'neon', nom: 'Néon', acces: 'payant', apercu: [1, 2, 3, 4] },
    ':root[data-xk-theme="neon"]{--xk-fond:#000;}', 'neon');
  assert.ok(e.some(m => m.includes('prix')));
  assert.ok(e.some(m => m.includes('--xk-accent manquant')));
});

test('« base » choisi pendant Noël 2026 : Noël revient en 2027', () => {
  const o = { defaut: 'party-quest', pref: 'base', prefCle: 'noel-2026', themes, possedes: [] };
  assert.equal(XK.choisirTheme({ ...o, date: d(12, 20) }), 'party-quest');
  assert.equal(XK.choisirTheme({ ...o, date: new Date(2027, 11, 5, 12) }), 'noel');
  assert.equal(XK.choisirTheme({ ...o, date: new Date(2027, 5, 1, 12) }), 'party-quest');
});

test('« base » choisi hors saison : vaut toujours (pas de clé de saison)', () => {
  assert.equal(XK.choisirTheme({ defaut: 'party-quest', pref: 'base', prefCle: null, themes, date: d(12, 14) }), 'party-quest');
});

test('clé de saison : année du début pour une saison qui passe le 31/12', () => {
  const t = { id: 'nouvel-an', saison: { du: [12, 28], au: [1, 3] } };
  assert.equal(XK.cleSaison(t, new Date(2027, 0, 2)), 'nouvel-an-2026');
  assert.equal(XK.cleSaison(themes.find(x => x.id === 'noel'), d(12, 5)), 'noel-2026');
});

test('le thème Noël pose le bonnet sur les mascottes', () => {
  assert.equal(themes.find(t => t.id === 'noel').accessoire, 'bonnet');
});
