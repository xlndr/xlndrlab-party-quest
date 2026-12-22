/* Pixel Rave : musique à l'écoute, à la demande (v0.3.7).
 * - Coupée par défaut, jamais de lecture automatique (iPhone/Safari l'interdit sans appui).
 * - Rien n'est téléchargé avant le premier appui sur « Rave » (~0,9 Mo en tout).
 * - Mise en cache seulement après ce premier appui, dans un cache à part (le socle ne l'efface pas).
 * - Le son lu passe par un blob : pas de requêtes « Range » (mal gérées par Safari quand c'est le service worker qui répond).
 * - Suit le bouton « Son » du kit (xlndr-son-muet) : son coupé = rien ne joue ; la musique synthé du kit se tait pendant la Rave. */
(function () {
  'use strict';
  var URL_PISTE = 'musique/pixel-rave.mp3', CACHE = 'xs-musique:party-quest';
  var btn = document.getElementById('bMusique'); if (!btn) return;
  var audio = null, voulue = false, etat = 'pause'; // pause | charge | joue
  var coupe = function () { try { return localStorage.getItem('xlndr-son-muet') === '1'; } catch (e) { return false; } };
  var msg = function (t) { var m = document.getElementById('raveMsg'); if (!m) return; m.textContent = t || ''; m.hidden = !t; if (t) setTimeout(function () { if (m.textContent === t) { m.textContent = ''; m.hidden = true; } }, 3500); };
  function peindre() {
    btn.textContent = etat === 'joue' ? '⏸ Rave' : etat === 'charge' ? '… Rave' : '▶ Rave';
    btn.setAttribute('aria-pressed', etat === 'joue' ? 'true' : 'false');
    btn.setAttribute('aria-label', etat === 'joue' ? 'Mettre la musique Pixel Rave en pause' : 'Lancer la musique Pixel Rave');
  }
  function synthe(v) { try { if (window.XlndrSon) { if (v) window.XlndrSon.jouer(); else window.XlndrSon.stop(); } } catch (e) {} }
  function blobDepuisCache() {
    if (!window.caches) return Promise.resolve(null);
    return caches.open(CACHE).then(function (c) { return c.match(URL_PISTE); }).then(function (r) { return r ? r.blob() : null; }).catch(function () { return null; });
  }
  function telecharger() {
    return fetch(URL_PISTE).then(function (r) {
      if (!r.ok) throw new Error('http');
      var copie = r.clone();
      return r.blob().then(function (b) {
        if (window.caches) caches.open(CACHE).then(function (c) { return c.put(URL_PISTE, copie); }).catch(function () {});
        return b;
      });
    });
  }
  // Safari/iPhone : play() doit partir du geste. On crée l'élément et on le « débloque » avec un silence minuscule dans le clic,
  // puis on lui donne le vrai son une fois téléchargé (un élément déjà débloqué peut changer de source).
  var SILENCE = 'data:audio/wav;base64,UklGRiQAAABXQVZFZm10IBAAAAABAAEAQB8AAEAfAAABAAgAZGF0YQAAAAA=';
  var enCours = null;
  function elementDebloque() {
    if (audio) return audio;
    audio = new Audio(); audio.loop = true; audio.preload = 'none'; audio.src = SILENCE;
    var p = audio.play(); if (p && p.catch) p.catch(function () {});
    audio.addEventListener('pause', function () { if (etat === 'joue' && !audio.ended && !document.hidden) { voulue = false; etat = 'pause'; peindre(); synthe(true); } });
    return audio;
  }
  function preparer(a) {
    if (a.dataset.pret) return Promise.resolve(a);
    if (enCours) return enCours;
    enCours = blobDepuisCache().then(function (b) { return b || telecharger(); }).then(function (b) {
      a.src = URL.createObjectURL(b); a.dataset.pret = '1'; enCours = null; return a;
    }, function (e) { enCours = null; throw e; });
    return enCours;
  }
  function echec(texte) { voulue = false; etat = 'pause'; peindre(); synthe(true); if (texte) msg(texte); }
  function lire() {
    if (coupe()) { msg('Le son est coupé : touche « Son » pour le remettre.'); return; }
    voulue = true; etat = 'charge'; peindre();
    var a = elementDebloque();
    preparer(a).then(function () {
      if (!voulue) { etat = 'pause'; peindre(); return; }
      if (coupe()) { echec('Le son est coupé : touche « Son » pour le remettre.'); return; }
      synthe(false);
      return a.play().then(function () { etat = 'joue'; peindre(); });
    }).catch(function () {
      if (!voulue) return; // pause demandée pendant le chargement : pas une erreur
      echec(navigator.onLine === false ? 'Pas de réseau : écoute-la une première fois en ligne.' : 'Impossible de lire la musique pour l\'instant.');
    });
  }
  function pause(rendre) {
    voulue = false; if (audio) audio.pause(); etat = 'pause'; peindre(); if (rendre !== false) synthe(true);
  }
  btn.addEventListener('click', function (e) { e.stopPropagation(); if (etat === 'pause') lire(); else pause(); });
  addEventListener('xlndr-son', function (e) {
    if (e.detail && e.detail.coupe) { voulue = false; if (audio) audio.pause(); etat = 'pause'; peindre(); }
  });
  document.addEventListener('visibilitychange', function () {
    if (!audio || !voulue || etat === 'charge') return;
    if (document.hidden) audio.pause();
    else if (!coupe()) audio.play().then(function () { etat = 'joue'; peindre(); }).catch(function () { echec(); });
  });
  peindre();
  window.PixelRave = { joue: function () { return etat === 'joue'; }, lire: lire, pause: pause };
})();
