/* Party Quest · « étincelles de soirée » (30/12/2026, T-287, étage A).
 * Monnaie LOCALE, jouée sur ce téléphone seulement : aucun compte, aucun serveur, rien n'est envoyé (pas dans kit/collecte.json).
 * Distincte des jetons du compte xlndr lab : jamais convertie, jamais liée à un compte ni à un achat. Sans valeur hors de l'app.
 * Gains plafonnés par jour (heure locale), valables jusqu'à FIN (heure locale). Stockage à part (pq_etincelles), hors du stockage « pq_v1 » envoyé en totaux.
 */
(function (root) {
  'use strict';
  var CLE = 'pq_etincelles';
  var R = { nouveauJeu: 5, partie: 2, bienvenue: 20, partage: 5, plafondJour: 60, plafondJeuJour: 4, cout: 30 };
  var FIN = new Date(2027, 0, 2, 0, 0, 0).getTime(); /* fin de la fête : 1er janvier 2027 inclus, heure locale */
  var vide = function () { return { v: 1, solde: 0, jour: '', gainJour: 0, jeuxVus: {}, parJeu: {}, bienvenue: false, partage: '' }; };
  var maintenant = function () { return Date.now(); };
  function jourDe(t) { var d = new Date(t); return d.getFullYear() + '-' + (d.getMonth() + 1) + '-' + d.getDate(); }
  function lire(store) {
    try {
      var j = JSON.parse(store.getItem(CLE)), n = vide();
      if (!j || typeof j !== 'object') return n;
      n.solde = Math.max(0, j.solde | 0); n.jour = typeof j.jour === 'string' ? j.jour : ''; n.gainJour = Math.max(0, j.gainJour | 0);
      n.jeuxVus = j.jeuxVus && typeof j.jeuxVus === 'object' ? j.jeuxVus : {}; n.parJeu = j.parJeu && typeof j.parJeu === 'object' ? j.parJeu : {};
      n.bienvenue = j.bienvenue === true; n.partage = typeof j.partage === 'string' ? j.partage : '';
      return n;
    } catch (e) { return vide(); }
  }
  function creer(opts) {
    opts = opts || {};
    var store = opts.store || { getItem: function () { return null; }, setItem: function () {} };
    var now = opts.now || maintenant, fin = opts.fin == null ? FIN : opts.fin, coupe = false, ecouteurs = [];
    var d = lire(store);
    function ecrire() { try { store.setItem(CLE, JSON.stringify(d)); } catch (e) {} ecouteurs.forEach(function (f) { try { f(); } catch (e) {} }); }
    function actif() { return !coupe && now() < fin; }
    function jourCourant() { var j = jourDe(now()); if (d.jour !== j) { d.jour = j; d.gainJour = 0; d.parJeu = {}; } }
    function gagner(n) {
      if (!actif()) return 0;
      jourCourant();
      var g = Math.max(0, Math.min(n, R.plafondJour - d.gainJour));
      if (g > 0) { d.solde += g; d.gainJour += g; }
      ecrire(); return g;
    }
    return {
      regles: R, actif: actif, solde: function () { return d.solde; }, surChange: function (f) { ecouteurs.push(f); },
      couper: function (v) { coupe = !!v; ecrire(); },
      premiereOuverture: function (jeu) { if (!actif() || d.jeuxVus[jeu]) return 0; var g = gagner(R.nouveauJeu); if (g > 0) { d.jeuxVus[jeu] = 1; ecrire(); } return g; },
      partieTerminee: function (jeu) {
        if (!actif()) return 0; jourCourant();
        var n = d.parJeu[jeu] | 0; if (n * R.partie >= R.plafondJeuJour) return 0;
        var g = gagner(R.partie); if (g > 0) { d.parJeu[jeu] = n + 1; ecrire(); } return g;
      },
      bienvenue: function () { if (!actif() || d.bienvenue) return 0; var g = gagner(R.bienvenue); if (g > 0) { d.bienvenue = true; ecrire(); } return g; },
      partage: function () { if (!actif()) return 0; jourCourant(); if (d.partage === d.jour) return 0; d.partage = d.jour; return gagner(R.partage); },
      depenser: function () { if (!actif() || d.solde < R.cout) return false; d.solde -= R.cout; ecrire(); return true; }
    };
  }
  var api = { creer: creer, CLE: CLE, REGLES: R, FIN: FIN };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.PQE = api;
})(typeof window !== 'undefined' ? window : this);
