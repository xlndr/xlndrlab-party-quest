/* Vente réelle de Party Quest (T-156) : LIVRÉE COUPÉE. index.html charge ce fichier mais vente.json est en mode « mesure » :
 * rien ne peut être acheté. Ce module ne contient que la règle (quand le paiement est permis, ce que la personne doit cocher avant) ;
 * il n'affiche rien, ne touche pas au réseau et ne contient aucun lien de paiement : les liens sont des données de vente.json, vides aujourd'hui.
 * Mode d'emploi, points à faire relire et étapes d'activation : vente-brouillon/LISEZMOI.md. */
(function (racine, fab) { const m = fab(); if (typeof module === 'object' && module.exports) module.exports = m; else racine.XlndrVente = m; })(this, function () {
  'use strict';
  /* Textes exacts montrés à la personne et repris dans les conditions de vente. À faire relire par un·e juriste avant toute vente. */
  const TEXTES = {
    cgv: "J'ai lu et j'accepte les conditions générales de vente.",
    renonciation: "Je demande l'accès immédiat au contenu numérique. Je reconnais qu'en accédant au contenu, je perds mon droit de rétractation de 14 jours.",
    bouton: 'Commander avec obligation de paiement',
  };
  const MODES = ['mesure', 'test', 'vente'];
  const plein = v => typeof v === 'string' && v.trim().length > 0;
  const lienOk = v => { if (!plein(v)) return false; try { return new URL(v).protocol === 'https:'; } catch (_) { return false; } };

  /** Ce qui manque avant de pouvoir vendre pour de vrai (mode « vente »). Liste vide = rien ne manque. */
  function manques(cfg) {
    const m = [], v = (cfg && cfg.vendeur) || {};
    if (!plein(cfg && cfg.cgv_version)) m.push('cgv_version');
    if (!cfg || cfg.cgv_publiee !== true) m.push('cgv_publiee');
    if (!cfg || cfg.acces_pret !== true) m.push('acces_pret');
    for (const c of ['nom_prenom', 'siren', 'adresse', 'email', 'telephone']) if (!plein(v[c])) m.push('vendeur.' + c);
    if (v.statut !== 'EI') m.push('vendeur.statut');
    if (!plein(cfg && cfg.tva && cfg.tva.mention)) m.push('tva.mention');
    if (!plein(cfg && cfg.mediateur && cfg.mediateur.nom) || !plein(cfg.mediateur.site)) m.push('mediateur');
    for (const o of (cfg && cfg.offres) || []) if (!lienOk(o.lien_reel)) m.push('offres.' + o.id + '.lien_reel');
    if (!((cfg && cfg.offres) || []).length) m.push('offres');
    return m;
  }

  /** La vente est-elle permise ? `contexte.androidApp` : dans l'app Android, les biens numériques passent par Google Play, jamais par un lien web. */
  function pret(cfg, contexte) {
    if (!cfg || !MODES.includes(cfg.mode) || cfg.mode === 'mesure') return false;
    if (contexte && contexte.androidApp) return false;
    if (cfg.mode === 'test') return cfg.cgv_publiee === true && (cfg.offres || []).length > 0 && cfg.offres.every(o => lienOk(o.lien_test) && o.lien_test.includes('/test_') && o.lien_test !== o.lien_reel);
    return manques(cfg).length === 0;
  }

  /** Demande d'achat : refusée tant que les deux cases (CGV, renonciation) ne sont pas cochées. Renvoie le lien, ne l'ouvre pas. */
  function preparer(cfg, offreId, choix, contexte) {
    if (!pret(cfg, contexte)) return { ok: false, raison: 'pas_en_vente' };
    const o = (cfg.offres || []).find(x => x.id === offreId);
    if (!o) return { ok: false, raison: 'offre_inconnue' };
    if (!choix || choix.cgv !== true) return { ok: false, raison: 'cgv' };
    if (!choix || choix.renonciation !== true) return { ok: false, raison: 'renonciation' };
    return { ok: true, url: cfg.mode === 'test' ? o.lien_test : o.lien_reel };
  }
  return { TEXTES, MODES, manques, pret, preparer, lienOk };
});
