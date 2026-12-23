/* xlndr lab · « Quoi de neuf ? » : la liste vient de la fiche de l'app (kit/nouveautes.js), l'état « lu » reste sur l'appareil, rien n'est envoyé.
 * Un bouton data-xs="nouveautes" ouvre le panneau ; une pastille s'allume dessus tant qu'une entrée n'est pas lue.
 * Première ouverture de l'app : l'historique existant est déjà « lu » (pas de pastille pour du vieux).
 * Reprend le mécanisme de Potachaz : clé de lecture = date + 40 premiers caractères du texte (deux entrées de même date et de même début de texte comptent pour une).
 * Le bouton doit être dans la page au chargement (la pastille est posée au démarrage). */
(function () {
  'use strict';
  var L = window.XS_NOUVEAUTES || [], APP = (window.XlndrSocle && XlndrSocle.app) || (document.currentScript && document.currentScript.dataset.app) || 'app', CLE = 'xlndr-neuf-' + APP, boutons = [];
  function cle(e) { return e[0] + e[2].slice(0, 40); }
  function lus() { try { var o = JSON.parse(localStorage.getItem(CLE)); if (o && Array.isArray(o.lus)) return o.lus; } catch (e) {} return null; }
  function ecrire(l) { try { localStorage.setItem(CLE, JSON.stringify({ lus: l })); } catch (e) {} }
  function init() { if (lus() === null) ecrire(L.map(cle)); }   // première ouverture : rien à signaler
  function nonLues() { var l = lus() || []; return L.filter(function (e) { return l.indexOf(cle(e)) < 0; }); }
  function pastilles() {
    var n = nonLues().length;
    boutons.forEach(function (b) { var p = b.querySelector('.xs-neuf-pt'); if (n && !p) { p = document.createElement('span'); p.className = 'xs-neuf-pt'; p.setAttribute('aria-hidden', 'true'); p.style.cssText = 'display:inline-block;width:.7em;height:.7em;margin-left:.4em;background:var(--xk-alerte,#ff5c7a);border:2px solid var(--xk-encre,#0f0d1a);vertical-align:middle'; b.appendChild(p); } else if (!n && p) p.remove(); if (n) b.setAttribute('aria-label', (b.getAttribute('data-xs-nom') || (b.getAttribute('data-xs-nom', b.textContent.replace(/\s+/g, ' ').trim()), b.getAttribute('data-xs-nom'))) + ' (' + n + ' nouveauté' + (n > 1 ? 's' : '') + ')'); else b.removeAttribute('aria-label'); });
  }
  function ligne(e, vieille) {
    var li = document.createElement('li'); li.style.cssText = 'padding:6px 0;border-bottom:1px dashed #b9b3cf' + (vieille ? ';opacity:.55' : '');
    var d = document.createElement('small'); d.textContent = e[0].split('-').reverse().join('/') + ' '; d.style.opacity = '.7';
    li.appendChild(d); li.appendChild(document.createTextNode(e[1] + ' ' + e[2])); return li;
  }
  function ouvrir() {
    var neuves = nonLues().map(cle), dlg = document.createElement('dialog');
    dlg.style.cssText = 'background:var(--xk-papier,#f5ecd7);color:var(--xk-encre,#1e1b2e);border:4px solid var(--xk-encre,#0f0d1a);box-shadow:6px 6px 0 var(--xk-encre,#0f0d1a);max-width:360px;width:calc(100% - 32px);padding:16px;max-height:80vh;overflow:auto';
    var tete = document.createElement('div'); tete.style.cssText = 'display:flex;justify-content:space-between;align-items:center;gap:8px';
    var h = document.createElement('b'); h.textContent = 'Quoi de neuf ?'; tete.appendChild(h);
    var x = document.createElement('button'); x.type = 'button'; x.textContent = '✕'; x.setAttribute('aria-label', 'Fermer et tout marquer comme lu'); x.style.cssText = 'min-width:44px;min-height:44px;font:inherit;cursor:pointer'; tete.appendChild(x); dlg.appendChild(tete);
    var ul = document.createElement('ul'); ul.style.cssText = 'list-style:none;margin:8px 0 0;padding:0';
    var nv = L.filter(function (e) { return neuves.indexOf(cle(e)) >= 0; }), an = L.filter(function (e) { return neuves.indexOf(cle(e)) < 0; });
    if (!nv.length) { var r = document.createElement('li'); r.textContent = 'Tu as tout lu. 🎉'; r.style.padding = '6px 0'; ul.appendChild(r); }
    nv.forEach(function (e) { ul.appendChild(ligne(e, false)); });
    if (an.length) { var t = document.createElement('li'); t.textContent = 'Anciennes nouveautés'; t.style.cssText = 'padding:10px 0 2px;font-size:.8em;opacity:.6'; ul.appendChild(t); an.forEach(function (e) { ul.appendChild(ligne(e, true)); }); }
    dlg.appendChild(ul);
    function fermer() { ecrire(L.map(cle)); pastilles(); dlg.remove(); }
    x.onclick = fermer; dlg.addEventListener('cancel', function (e) { e.preventDefault(); fermer(); });
    document.body.appendChild(dlg); if (dlg.showModal) dlg.showModal(); else dlg.setAttribute('open', '');
  }
  function badge(b) { init(); if (boutons.indexOf(b) < 0) boutons.push(b); pastilles(); }
  init();
  window.XlndrNouveautes = { ouvrir: ouvrir, badge: badge, nonLues: function () { return nonLues().length; }, liste: L };
})();
