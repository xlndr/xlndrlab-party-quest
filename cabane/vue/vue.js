'use strict';
/* Vue de La Cabane : lit un donnees.json (contrat cabane/v1), le VALIDE, puis l'affiche en lecture seule.
   Tout texte passe par des nœuds texte (surete.el) : jamais d'innerHTML. */
(function (root, fabrique) {
  if (typeof module === 'object' && module.exports) module.exports = fabrique(require('../contrat/valider.js'), require('./surete.js'));
  else root.CabaneVue = fabrique(root.CabaneContrat, root.CabaneSurete);
})(typeof self !== 'undefined' ? self : this, function (Contrat, Surete) {
  const { el, svg, lien } = Surete;
  const THEMES_VUE = [['entreprise-sobre', 'Sobre'], ['pixel', 'Pixel']];
  const LIB_STATUT = { idee: 'Idée', 'a-faire': 'À faire', 'en-cours': 'En cours', attend: 'Attend une décision', bloque: 'Bloqué', livre: 'Livré' };
  const LIB_ETAT = { actif: 'Actif', attend: 'En attente', bloque: 'Bloqué', repos: 'Au repos' };
  const ORDRE = ['bloque', 'attend', 'en-cours', 'a-faire', 'idee', 'livre'];

  function dateFr(s) { const [a, m, j] = s.split('-'); return j + '/' + m + '/' + a; }
  function sec(doc, titre, ...enfants) { return el(doc, 'section', {}, el(doc, 'h2', {}, titre), ...enfants); }

  /** Petit bureau virtuel : un poste par membre (9 au plus), l'état se lit à la couleur ET au texte. Aucune animation. */
  function bureau(doc, equipe) {
    const COL = 3, W = 100, H = 112, G = 10, HAUT = 22;
    const vus = equipe.slice(0, 9), rangs = Math.max(1, Math.ceil(vus.length / COL));
    const haut = HAUT + rangs * H + (equipe.length > 9 ? 16 : 0);
    const f = [];
    f.push(svg(doc, 'rect', { class: 'b-sol', x: 0, y: 0, width: 320, height: haut }));
    f.push(svg(doc, 'rect', { class: 'b-mur', x: 0, y: 0, width: 320, height: HAUT }));
    [30, 150, 250].forEach(x => f.push(svg(doc, 'rect', { class: 'b-fenetre', x, y: 4, width: 40, height: 12 })));
    vus.forEach((m, i) => {
      const cx = (i % COL) * (W + G / 2) + 5, cy = HAUT + Math.floor(i / COL) * H;
      f.push(svg(doc, 'rect', { class: 'b-bureau', x: cx + 8, y: cy + 36, width: 84, height: 14 }));
      f.push(svg(doc, 'rect', { class: 'b-pied', x: cx + 12, y: cy + 50, width: 6, height: 10 }));
      f.push(svg(doc, 'rect', { class: 'b-pied', x: cx + 82, y: cy + 50, width: 6, height: 10 }));
      f.push(svg(doc, 'rect', { class: 'b-ecran e-fond-' + m.etat, x: cx + 34, y: cy + 14, width: 32, height: 22 }));
      f.push(svg(doc, 'rect', { class: 'b-pied', x: cx + 47, y: cy + 36, width: 6, height: 4 }));
      f.push(svg(doc, 'rect', { class: 'b-peau', x: cx + 42, y: cy + 56, width: 16, height: 12 }));
      f.push(svg(doc, 'rect', { class: 'b-corps e-fond-' + m.etat, x: cx + 36, y: cy + 68, width: 28, height: 12 }));
      f.push(svg(doc, 'text', { class: 'b-nom', x: cx + 50, y: cy + 94, 'text-anchor': 'middle', 'font-size': 11 }, m.nom));
      f.push(svg(doc, 'text', { class: 'b-etat e-' + m.etat, x: cx + 50, y: cy + 107, 'text-anchor': 'middle', 'font-size': 9 }, LIB_ETAT[m.etat]));
    });
    if (equipe.length > 9) f.push(svg(doc, 'text', { class: 'b-etat', x: 160, y: haut - 4, 'text-anchor': 'middle', 'font-size': 10 }, '+ ' + (equipe.length - 9) + ' autres'));
    const resume = vus.map(m => m.nom + ' : ' + LIB_ETAT[m.etat]).join(', ');
    return svg(doc, 'svg', { class: 'scene', viewBox: '0 0 320 ' + haut, role: 'img', 'aria-label': 'Bureau de l\u2019équipe. ' + resume, 'shape-rendering': 'crispEdges' }, ...f);
  }

  function themeActuel(doc) { return doc.documentElement.getAttribute('data-xk-theme'); }
  function memoriser(theme) { try { globalThis.localStorage.setItem('cabane-theme', theme); } catch (e) { /* stockage absent ou effacé : sans importance */ } }
  function themeMemorise() { try { const t = globalThis.localStorage.getItem('cabane-theme'); return THEMES_VUE.some(x => x[0] === t) ? t : null; } catch (e) { return null; } }

  /** Construit la page dans `racine`. `filtre` = statut affiché (null = tous). */
  function rendre(doc, racine, d, filtre) {
    while (racine.firstChild) racine.removeChild(racine.firstChild);
    const nomProjet = id => (d.projets.find(p => p.id === id) || {}).nom;
    const nomMembre = id => (d.equipe.find(m => m.id === id) || {}).nom;

    const bascule = el(doc, 'div', { class: 'bascule', role: 'group', 'aria-label': 'Choisir l\u2019apparence' }, ...THEMES_VUE.map(([id, nom]) => {
      const b = el(doc, 'button', { type: 'button', 'aria-pressed': String(themeActuel(doc) === id) }, nom);
      b.addEventListener('click', () => { doc.documentElement.setAttribute('data-xk-theme', id); memoriser(id); rendre(doc, racine, d, filtre); });
      return b;
    }));
    racine.appendChild(bascule);
    racine.appendChild(el(doc, 'h1', {}, d.espace.nom));
    racine.appendChild(el(doc, 'p', { class: 'sous' }, 'Mis à jour le ' + dateFr(d.genere) + ' · lecture seule'));

    racine.appendChild(sec(doc, 'Bureau', bureau(doc, d.equipe)));

    // Équipe
    racine.appendChild(sec(doc, 'Équipe', el(doc, 'div', { class: 'grille' }, ...d.equipe.map(m =>
      el(doc, 'div', { class: 'carte' },
        el(doc, 'h3', {}, m.nom),
        el(doc, 'div', { class: 'role' }, m.role || ''),
        el(doc, 'span', { class: 'pastille e-' + m.etat }, LIB_ETAT[m.etat]),
        m.bulle ? el(doc, 'p', { class: 'bulle' }, m.bulle) : '')))));

    // Compteurs / filtres
    const compte = {}; d.taches.forEach(t => { compte[t.statut] = (compte[t.statut] || 0) + 1; });
    const filtres = el(doc, 'div', { class: 'filtres', role: 'group', 'aria-label': 'Filtrer les tâches par statut' });
    const bouton = (statut, texte, n) => {
      const b = el(doc, 'button', { type: 'button', 'aria-pressed': String(filtre === statut) }, texte, el(doc, 'span', { class: 'n' }, String(n)));
      b.addEventListener('click', () => rendre(doc, racine, d, filtre === statut ? null : statut));
      return b;
    };
    filtres.appendChild(bouton(null, 'Toutes', d.taches.length));
    ORDRE.filter(s => compte[s]).forEach(s => filtres.appendChild(bouton(s, LIB_STATUT[s], compte[s])));

    const taches = d.taches.filter(t => !filtre || t.statut === filtre)
      .sort((a, b) => ORDRE.indexOf(a.statut) - ORDRE.indexOf(b.statut));
    const liste = el(doc, 'ul', { class: 'liste' }, ...taches.map(t => {
      const meta = [nomProjet(t.projet), nomMembre(t.equipe), t.echeance ? 'pour le ' + dateFr(t.echeance) : null].filter(Boolean).join(' · ');
      return el(doc, 'li', { class: 'tache s-' + t.statut },
        el(doc, 'div', { class: 't' }, el(doc, 'span', { class: 'titre' }, t.titre), el(doc, 'span', { class: 'pastille s-' + t.statut }, LIB_STATUT[t.statut])),
        meta ? el(doc, 'div', { class: 'meta' }, meta) : '',
        t.note ? el(doc, 'div', { class: 'note' }, t.note) : '',
        t.lien ? el(doc, 'div', { class: 'meta' }, lien(doc, t.lien, 'Ouvrir le document')) : '');
    }));
    racine.appendChild(sec(doc, 'Tâches', filtres, taches.length ? liste : el(doc, 'p', { class: 'vide' }, 'Aucune tâche avec ce statut.')));

    if (d.journal && d.journal.length) {
      const j = d.journal.slice().sort((a, b) => b.date.localeCompare(a.date));
      racine.appendChild(sec(doc, 'Journal', el(doc, 'ul', { class: 'journal' }, ...j.map(x =>
        el(doc, 'li', {}, el(doc, 'time', { datetime: x.date }, dateFr(x.date)), x.qui ? el(doc, 'b', {}, nomMembre(x.qui) + ' : ') : '', x.texte)))));
    }
    if (d.budget) {
      const total = d.budget.lignes.reduce((s, l) => s + l.montant, 0);
      const fmt = n => n.toLocaleString('fr-FR', { style: 'currency', currency: d.budget.devise });
      racine.appendChild(sec(doc, 'Budget', el(doc, 'table', {}, ...d.budget.lignes.map(l => el(doc, 'tr', {}, el(doc, 'td', {}, l.libelle), el(doc, 'td', {}, fmt(l.montant)))),
        el(doc, 'tr', {}, el(doc, 'td', {}, el(doc, 'b', {}, 'Total')), el(doc, 'td', {}, el(doc, 'b', {}, fmt(total)))))));
    }
  }

  /** Point d'entrée : valide le texte JSON puis affiche, ou affiche le refus sans rien exécuter. */
  function monter(doc, racine, texteJson) {
    const r = Contrat.validerTexte(texteJson);
    if (!r.ok) {
      while (racine.firstChild) racine.removeChild(racine.firstChild);
      racine.appendChild(el(doc, 'div', { class: 'erreur', role: 'alert' }, el(doc, 'b', {}, 'Ce fichier de données est refusé.'),
        el(doc, 'ul', {}, ...r.erreurs.slice(0, 8).map(e => el(doc, 'li', {}, e.chemin + ' : ' + e.message)))));
      return false;
    }
    if (r.donnees.espace.demo) doc.body.insertBefore(el(doc, 'div', { class: 'bandeau' }, el(doc, 'b', {}, 'Démo : '), 'données fictives'), doc.body.firstChild);
    const choisi = themeMemorise() || r.donnees.espace.theme;
    doc.documentElement.setAttribute('data-xk-theme', THEMES_VUE.some(x => x[0] === choisi) ? choisi : 'entreprise-sobre');
    doc.title = r.donnees.espace.nom + ' · La Cabane';
    rendre(doc, racine, r.donnees, null);
    return true;
  }
  return { rendre, monter };
});
