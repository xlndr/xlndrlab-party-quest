/* Compteur de fiches BrainOps : une requete toutes les 5 s vers la cabane (meme origine). Texte seulement, aucun HTML injecte. */
(function () {
  var b = document.getElementById('compteur-fiches');
  if (!b) { b = document.createElement('p'); b.id = 'compteur-fiches'; b.className = 'sub'; var h = document.querySelector('h1'); (h && h.parentNode) ? h.parentNode.insertBefore(b, h.nextSibling) : document.body.prepend(b); }
  var avant = null;
  function maj() {
    fetch('/brainops/compteur.json', { credentials: 'same-origin', cache: 'no-store' })
      .then(function (r) { if (!r.ok) throw 0; return r.json(); })
      .then(function (d) {
        var plus = (avant !== null && d.total > avant) ? ' (+' + (d.total - avant) + ')' : '';
        b.textContent = '\uD83E\uDDE0 ' + d.total + ' notes dans BrainOps \u00b7 ' + d.fiches + ' fiches Doc & savoir' + plus;
        avant = d.total;
      })
      .catch(function () { b.textContent = '\uD83E\uDDE0 compteur indisponible'; });
  }
  maj(); setInterval(maj, 5000);
})();
