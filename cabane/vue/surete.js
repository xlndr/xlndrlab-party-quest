'use strict';
/* Aides d'affichage sûres pour la vue de La Cabane (revue cyber du 18/12/2026, constat 1).
   Règle : tout texte venant du fichier de données s'affiche via textContent ou esc(), jamais en innerHTML brut.
   Les liens ne sont posés que s'ils passent lienHttps (https uniquement). */
(function (root, fabrique) {
  if (typeof module === 'object' && module.exports) module.exports = fabrique(require('../contrat/valider.js'));
  else root.CabaneSurete = fabrique(root.CabaneContrat);
})(typeof self !== 'undefined' ? self : this, function (Contrat) {
  const REMPL = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;', '`': '&#96;' };
  /** Échappe un texte pour l'insérer dans du HTML (contenu ou attribut). */
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"'`]/g, c => REMPL[c]); }

  /** Crée un élément ; les enfants texte passent par createTextNode. Aucune chaîne n'est interprétée comme du HTML.
      Les attributs on* sont refusés ; href/src passent par lienHttps. */
  function el(doc, balise, attributs, ...enfants) {
    const n = doc.createElement(balise);
    for (const [k, v] of Object.entries(attributs || {})) {
      if (!/^(class|id|role|title|lang|target|href|src|alt|aria-[a-z-]+|data-[a-z0-9-]+)$/.test(k)) continue; // liste blanche
      if (k === 'href' || k === 'src') {
        const u = Contrat.lienHttps(v);
        if (u === null) continue;
        n.setAttribute(k, u);
        if (k === 'href') n.setAttribute('rel', 'noopener noreferrer');
      } else n.setAttribute(k, String(v));
    }
    for (const e of enfants) n.appendChild(typeof e === 'object' && e !== null ? e : doc.createTextNode(String(e)));
    return n;
  }

  const NS_SVG = 'http://www.w3.org/2000/svg';
  /** Élément SVG : attributs en liste blanche (formes, couleurs par classe, texte). Aucun lien, aucun on*. */
  function svg(doc, balise, attributs, ...enfants) {
    const n = doc.createElementNS(NS_SVG, balise);
    for (const [k, v] of Object.entries(attributs || {})) {
      if (!/^(class|x|y|width|height|viewBox|role|aria-label|aria-hidden|text-anchor|font-size|shape-rendering|preserveAspectRatio)$/.test(k)) continue;
      n.setAttribute(k, String(v));
    }
    for (const e of enfants) n.appendChild(typeof e === 'object' && e !== null ? e : doc.createTextNode(String(e)));
    return n;
  }

  /** Lien sûr : renvoie un <a> si l'URL est en https, sinon un simple <span> avec le texte. */
  function lien(doc, url, texte) {
    return Contrat.lienHttps(url) === null ? el(doc, 'span', {}, texte) : el(doc, 'a', { href: url, target: '_blank' }, texte);
  }

  /** Politique CSP à servir avec la vue (Caddy sur le VPS). Pas de script ni de style en ligne. */
  const CSP = "default-src 'self'; script-src 'self'; style-src 'self'; img-src 'self' data:; connect-src 'self'; object-src 'none'; base-uri 'none'; frame-ancestors 'none'";

  return { esc, el, svg, lien, CSP };
});
