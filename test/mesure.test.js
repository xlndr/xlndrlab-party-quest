'use strict';
const test = require('node:test'), assert = require('node:assert');
const fs = require('fs'), path = require('path');
const XM = require('../www/kit/modules/xlndr-mesure.js');
const decl = JSON.parse(fs.readFileSync(path.join(__dirname, '../www/kit/collecte.json'), 'utf8'));
const actif = Object.assign({}, decl, { envoi_auto_n1: true });
const lun = new Date(Date.UTC(2026, 11, 14, 9)), lunSuivant = new Date(Date.UTC(2026, 11, 21, 9));

test('collecte.json : format, app, inactive par défaut, chaque donnée a un niveau, une décision et une durée', () => {
  assert.strictEqual(decl.format, 'xlndr-collecte/v1'); assert.strictEqual(decl.app, 'party-quest');
  assert.strictEqual(decl.envoi_auto_n1, false, 'activer = demande au pilote');
  for (const x of decl.donnees) { assert.ok([1, 2, 3].includes(x.niveau), x.cle); assert.ok(x.decision && x.duree && x.libelle, x.cle); assert.match(x.cle, /^[a-z0-9_]+$/); }
  assert.ok(decl.donnees.filter(x => x.niveau === 1).length <= 10, 'top 10 au plus');
});

test('inactive : rien n\'est compté ni envoyé', () => {
  const e = { semaines: {} };
  assert.strictEqual(XM.ajouter(e, decl, 'parties.a', lun), false);
  assert.deepStrictEqual(e.semaines, {});
  assert.deepStrictEqual(XM.aEnvoyer({ semaines: { '2026-W50': { 'parties.a': 3 } } }, decl, lunSuivant), []);
});

test('donnée non déclarée, de niveau 2, ou valeur hors liste : refusée', () => {
  const e = { semaines: {} };
  for (const k of ['inconnue', 'compte', 'parties', 'parties.z', '__proto__', 'constructor']) assert.strictEqual(XM.ajouter(e, actif, k, lun), false, k);
  assert.deepStrictEqual(e.semaines, {});
});

test('totaux par semaine UTC, plafonnés à 1000, envoyés une fois la semaine finie', () => {
  const e = { semaines: {} };
  for (let i = 0; i < 1200; i++) XM.ajouter(e, actif, 'paywall_vues', lun);
  XM.ajouter(e, actif, 'parties.a', lun); XM.ajouter(e, actif, 'parties.a', lun);
  assert.deepStrictEqual(XM.aEnvoyer(e, actif, lun), [], 'semaine en cours : rien ne part');
  const l = XM.aEnvoyer(e, actif, lunSuivant);
  assert.deepStrictEqual(l, [{ format: 'xlndr-mesure/v1', app: 'party-quest', semaine: '2026-W51', compteurs: { paywall_vues: 1000, 'parties.a': 2 } }]);
  assert.deepStrictEqual(e.semaines, {}, 'retirée du téléphone : une seule tentative');
  assert.ok(!JSON.stringify(l).match(/id|user|token|appareil/i), 'aucun identifiant');
});

test('semaine trop ancienne (plus de 5 semaines) : jetée sans envoi', () => {
  const e = { semaines: { '2026-W40': { 'parties.a': 4 } } };
  assert.deepStrictEqual(XM.aEnvoyer(e, actif, lunSuivant), []); assert.deepStrictEqual(e.semaines, {});
});

test('semaines ISO : années à 53 semaines', () => {
  assert.strictEqual(XM.semaineIso(new Date(Date.UTC(2026, 11, 31))), '2026-W53');
  assert.strictEqual(XM.semaineIso(new Date(Date.UTC(2027, 0, 4))), '2027-W01');
  assert.strictEqual(XM.semaineIso(new Date(Date.UTC(2025, 11, 29))), '2026-W01');
});
