'use strict';
/* Contrat donnees.json de La Cabane (format « cabane/v1 »).
   Validateur sans dépendance, sans réseau, utilisable dans Node et dans le navigateur.
   Règles de sécurité (revue cyber du 18/12/2026) : clés inconnues refusées, liens https uniquement,
   caractères de contrôle refusés, notes contenant un secret ou une donnée sensible refusées.
   Le validateur ne « nettoie » rien : il accepte ou refuse. L'échappement se fait à l'affichage (vue/surete.js). */
(function (root, fabrique) {
  if (typeof module === 'object' && module.exports) module.exports = fabrique();
  else root.CabaneContrat = fabrique();
})(typeof self !== 'undefined' ? self : this, function () {
  const FORMAT = 'cabane/v1';
  const STATUTS = ['idee', 'a-faire', 'en-cours', 'attend', 'bloque', 'livre'];
  const ETATS = ['actif', 'attend', 'bloque', 'repos'];
  const THEMES = ['entreprise-sobre', 'illustre-doux', 'pixel'];
  const LIMITES = { equipe: 50, projets: 100, taches: 2000, journal: 500, budget: 100, texte: 500, titre: 120, nom: 60 };
  const ID = /^[a-z0-9][a-z0-9-]{0,39}$/;
  const COULEUR = /^#[0-9a-fA-F]{6}$/;
  // eslint-disable-next-line no-control-regex
  const CONTROLE = /[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F-\u009F\u061C\u200B-\u200F\u2028\u2029\u202A-\u202E\u2066-\u2069\uFEFF]|[\uD800-\uDBFF](?![\uDC00-\uDFFF])|(?<![\uD800-\uDBFF])[\uDC00-\uDFFF]/;
  // Motifs de secret (repris de brainops-grimoire.py) + données sensibles demandées par la revue cyber (constat 7).
  const SENSIBLE = [
    ['secret', /(\bpasswords?\b|mot de passe\s*[:=]|\bmdp\s*[:=]|api[ _-]?key|cl[ée] api|secret\s*[:=]|token\s*[:=]|\bbearer\s+[A-Za-z0-9._-]{8,}|-----BEGIN|AGE-SECRET-KEY|sk-[A-Za-z0-9]{20,}|\bghp_[A-Za-z0-9]{20,}|\bAKIA[0-9A-Z]{16}\b)/i],
    ['e-mail', /[A-Za-z0-9._%+-]+@[A-Za-z0-9-]+(\.[A-Za-z0-9-]+)+/],
    ['adresse IP', /(?<![\d.])(?:(?:25[0-5]|2[0-4]\d|1?\d?\d)\.){3}(?:25[0-5]|2[0-4]\d|1?\d?\d)(?![\d.]\d|\d)/],
    ['SIREN/SIRET', /\b(?:siren|siret)\b\D{0,5}\d[\d\s]{7,15}\d/i],
    ['URL d\'administration', /https?:\/\/\S*\/admin\b/i],
  ];

  /** IBAN : forme + clé mod 97 (évite de bloquer les références produit de forme proche). */
  function contientIban(v) {
    const re = /\b[A-Z]{2}\d{2}(?:\s?[A-Z0-9]{4}){3,7}(?:\s?[A-Z0-9]{1,4})?\b/g;
    let m;
    while ((m = re.exec(v))) {
      const x = m[0].replace(/\s/g, '');
      if (x.length < 15 || x.length > 34) continue;
      const n = (x.slice(4) + x.slice(0, 4)).replace(/[A-Z]/g, c => c.charCodeAt(0) - 55);
      let r = 0;
      for (const ch of n) r = (r * 10 + Number(ch)) % 97;
      if (r === 1) return true;
    }
    return false;
  }

  function dateValide(s) {
    if (typeof s !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(s)) return false;
    const [a, m, j] = s.split('-').map(Number);
    const d = new Date(Date.UTC(a, m - 1, j));
    return d.getUTCFullYear() === a && d.getUTCMonth() === m - 1 && d.getUTCDate() === j;
  }

  /** Renvoie l'URL normalisée si elle est en https sans identifiants, sinon null. */
  function lienHttps(u) {
    if (typeof u !== 'string' || u.length > 2000 || CONTROLE.test(u) || /\s/.test(u)) return null;
    let x;
    try { x = new URL(u); } catch (e) { return null; }
    if (x.protocol !== 'https:' || x.username || x.password || !x.hostname) return null;
    return x.href;
  }

  function valider(donnees, options) {
    const opt = Object.assign({ refuserSensible: true }, options);
    const erreurs = [];
    const err = (chemin, message) => erreurs.push({ chemin, message });

    const simple = o => o !== null && typeof o === 'object' && !Array.isArray(o);
    function objet(o, chemin, requis, optionnels) {
      if (!simple(o)) { err(chemin, 'objet attendu'); return false; }
      const permis = requis.concat(optionnels || []);
      for (const k of Object.keys(o)) if (!permis.includes(k)) err(chemin + '.' + k, 'clé inconnue');
      for (const k of requis) if (!(k in o)) err(chemin + '.' + k, 'champ obligatoire manquant');
      return true;
    }
    function chaine(v, chemin, max, multiligne) {
      if (typeof v !== 'string') { err(chemin, 'texte attendu'); return false; }
      if (!v.trim()) { err(chemin, 'texte vide'); return false; }
      if (v.length > max) { err(chemin, 'trop long (' + max + ' caractères au plus)'); return false; }
      const brut = multiligne ? v.replace(/\n/g, ' ') : v;
      if (CONTROLE.test(brut) || (!multiligne && /[\n\r]/.test(v))) { err(chemin, 'caractère de contrôle interdit'); return false; }
      if (opt.refuserSensible) for (const [nom, re] of SENSIBLE) if (re.test(v)) { err(chemin, 'donnée sensible refusée (' + nom + ')'); return false; }
      if (opt.refuserSensible && contientIban(v)) { err(chemin, 'donnée sensible refusée (IBAN)'); return false; }
      return true;
    }
    function id(v, chemin) {
      if (typeof v !== 'string' || !ID.test(v)) { err(chemin, 'identifiant invalide (a-z, 0-9 et tirets, 40 max)'); return false; }
      return true;
    }
    function enumere(v, chemin, liste) {
      if (!liste.includes(v)) { err(chemin, 'valeur permise : ' + liste.join(', ')); return false; }
      return true;
    }
    function liste(a, chemin, max) {
      if (!Array.isArray(a)) { err(chemin, 'liste attendue'); return false; }
      if (a.length > max) { err(chemin, 'trop d\'éléments (' + max + ' au plus)'); return false; }
      return true;
    }
    function uniques(a, chemin, cle) {
      const vus = new Set();
      a.forEach((x, i) => {
        if (simple(x) && typeof x[cle] === 'string') {
          if (vus.has(x[cle])) err(chemin + '[' + i + '].' + cle, 'identifiant en double : ' + x[cle]);
          vus.add(x[cle]);
        }
      });
      return vus;
    }

    if (!objet(donnees, '$', ['format', 'genere', 'espace', 'equipe', 'projets', 'taches'], ['journal', 'budget'])) return { ok: false, erreurs };
    if (donnees.format !== FORMAT) err('$.format', 'format attendu : ' + FORMAT);
    if (!dateValide(donnees.genere)) err('$.genere', 'date AAAA-MM-JJ valide attendue');

    const e = donnees.espace;
    if (objet(e, '$.espace', ['nom', 'theme'], ['demo', 'langue', 'accent'])) {
      if ('nom' in e) chaine(e.nom, '$.espace.nom', LIMITES.nom);
      if ('theme' in e) enumere(e.theme, '$.espace.theme', THEMES);
      if ('demo' in e && typeof e.demo !== 'boolean') err('$.espace.demo', 'booléen attendu');
      if ('langue' in e && !/^[a-z]{2}$/.test(e.langue)) err('$.espace.langue', 'code de langue à 2 lettres attendu');
      if ('accent' in e && !(typeof e.accent === 'string' && COULEUR.test(e.accent))) err('$.espace.accent', 'couleur #rrggbb attendue');
    }

    let idsEquipe = new Set(), idsProjets = new Set();
    if (liste(donnees.equipe, '$.equipe', LIMITES.equipe)) {
      donnees.equipe.forEach((m, i) => {
        const c = '$.equipe[' + i + ']';
        if (!objet(m, c, ['id', 'nom', 'etat'], ['role', 'bulle', 'couleur'])) return;
        if ('id' in m) id(m.id, c + '.id');
        if ('nom' in m) chaine(m.nom, c + '.nom', LIMITES.nom);
        if ('role' in m) chaine(m.role, c + '.role', LIMITES.nom);
        if ('etat' in m) enumere(m.etat, c + '.etat', ETATS);
        if ('bulle' in m) chaine(m.bulle, c + '.bulle', LIMITES.texte, true);
        if ('couleur' in m && !(typeof m.couleur === 'string' && COULEUR.test(m.couleur))) err(c + '.couleur', 'couleur #rrggbb attendue');
      });
      idsEquipe = uniques(donnees.equipe, '$.equipe', 'id');
    }
    if (liste(donnees.projets, '$.projets', LIMITES.projets)) {
      donnees.projets.forEach((p, i) => {
        const c = '$.projets[' + i + ']';
        if (!objet(p, c, ['id', 'nom'], ['description'])) return;
        if ('id' in p) id(p.id, c + '.id');
        if ('nom' in p) chaine(p.nom, c + '.nom', LIMITES.nom);
        if ('description' in p) chaine(p.description, c + '.description', LIMITES.texte, true);
      });
      idsProjets = uniques(donnees.projets, '$.projets', 'id');
    }
    if (liste(donnees.taches, '$.taches', LIMITES.taches)) {
      donnees.taches.forEach((t, i) => {
        const c = '$.taches[' + i + ']';
        if (!objet(t, c, ['id', 'titre', 'statut'], ['projet', 'equipe', 'echeance', 'lien', 'note'])) return;
        if ('id' in t) id(t.id, c + '.id');
        if ('titre' in t) chaine(t.titre, c + '.titre', LIMITES.titre);
        if ('statut' in t) enumere(t.statut, c + '.statut', STATUTS);
        if ('note' in t) chaine(t.note, c + '.note', LIMITES.texte, true);
        if ('projet' in t && !idsProjets.has(t.projet)) err(c + '.projet', 'projet inconnu');
        if ('equipe' in t && !idsEquipe.has(t.equipe)) err(c + '.equipe', 'membre inconnu');
        if ('echeance' in t && !dateValide(t.echeance)) err(c + '.echeance', 'date AAAA-MM-JJ valide attendue');
        if ('lien' in t) {
          if (lienHttps(t.lien) === null) err(c + '.lien', 'lien https:// uniquement');
          else if (opt.refuserSensible && (SENSIBLE[0][1].test(t.lien) || SENSIBLE[1][1].test(t.lien) || SENSIBLE[4][1].test(t.lien) || /\/\/(localhost|127\.|10\.|192\.168\.)/i.test(t.lien))) err(c + '.lien', 'donnée sensible refusée (secret, e-mail, adresse interne ou /admin dans le lien)');
        }
      });
      uniques(donnees.taches, '$.taches', 'id');
    }
    if ('journal' in donnees && liste(donnees.journal, '$.journal', LIMITES.journal)) {
      donnees.journal.forEach((j, i) => {
        const c = '$.journal[' + i + ']';
        if (!objet(j, c, ['date', 'texte'], ['qui'])) return;
        if ('date' in j && !dateValide(j.date)) err(c + '.date', 'date AAAA-MM-JJ valide attendue');
        if ('texte' in j) chaine(j.texte, c + '.texte', LIMITES.texte, true);
        if ('qui' in j && !idsEquipe.has(j.qui)) err(c + '.qui', 'membre inconnu');
      });
    }
    if ('budget' in donnees && objet(donnees.budget, '$.budget', ['devise', 'lignes'])) {
      const b = donnees.budget;
      if ('devise' in b && !(typeof b.devise === 'string' && /^[A-Z]{3}$/.test(b.devise))) err('$.budget.devise', 'code devise à 3 lettres majuscules (EUR)');
      if ('lignes' in b && liste(b.lignes, '$.budget.lignes', LIMITES.budget)) {
        b.lignes.forEach((l, i) => {
          const c = '$.budget.lignes[' + i + ']';
          if (!objet(l, c, ['libelle', 'montant'])) return;
          if ('libelle' in l) chaine(l.libelle, c + '.libelle', LIMITES.titre);
          if ('montant' in l && !(typeof l.montant === 'number' && isFinite(l.montant))) err(c + '.montant', 'nombre attendu');
        });
      }
    }
    return { ok: erreurs.length === 0, erreurs };
  }

  /** Lit un texte JSON puis le valide. Ne lève jamais d'exception. Taille maximale 1 Mo (revue cyber, constat 5). */
  function validerTexte(texte, options) {
    if (typeof texte !== 'string') return { ok: false, erreurs: [{ chemin: '$', message: 'texte JSON attendu' }] };
    if (texte.length > 1048576) return { ok: false, erreurs: [{ chemin: '$', message: 'fichier trop gros (1 Mo au plus)' }] };
    let d;
    try { d = JSON.parse(texte); } catch (e) { return { ok: false, erreurs: [{ chemin: '$', message: 'JSON invalide' }] }; }
    const r = valider(d, options);
    return r.ok ? { ok: true, erreurs: [], donnees: d } : r;
  }

  return { FORMAT, STATUTS, ETATS, THEMES, LIMITES, valider, validerTexte, lienHttps, dateValide };
});
