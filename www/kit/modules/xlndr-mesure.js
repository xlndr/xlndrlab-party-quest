/* Kit commun xlndr lab · module de mesure de niveau 1 (I-048, règle « 3 niveaux » du 15/12/2026).
 * Compte sur le téléphone des totaux par semaine, puis envoie la semaine terminée, une seule fois, sans identifiant ni cookie.
 * Rien n'est compté ni envoyé si kit/collecte.json porte "envoi_auto_n1": false (par défaut) : l'activation se fait app par app, avec l'accord du pilote.
 * Une donnée non déclarée en niveau 1 dans kit/collecte.json est refusée ici (et aussi par le serveur).
 * Usage : <script src="kit/modules/xlndr-mesure.js" data-app="party-quest" defer></script>, puis XM.compter('parties', 'a').
 */
(function (racine, fabrique) {
  const M = fabrique();
  if (typeof module === 'object' && module.exports) module.exports = M; else racine.XM = M;
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';
  const URL_ENVOI = 'https://compte.xlndrlab.online/api/donnees/envoi';
  const MAX_VALEUR = 1000, FENETRE = 5;

  // Semaine ISO en UTC, comme le serveur.
  function semaineIso(d) {
    const t = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()));
    t.setUTCDate(t.getUTCDate() + 4 - (t.getUTCDay() || 7));
    const an = t.getUTCFullYear(), n = Math.ceil(((t - Date.UTC(an, 0, 1)) / 86400000 + 1) / 7);
    return an + '-W' + String(n).padStart(2, '0');
  }
  function clesPermises(decl) {
    const t = Object.create(null);
    for (const x of (decl && decl.donnees) || []) {
      if (x.niveau !== 1) continue;
      if (Array.isArray(x.valeurs) && x.valeurs.length) for (const v of x.valeurs) t[x.cle + '.' + v] = true; else t[x.cle] = true;
    }
    return t;
  }
  // Ajoute 1 au compteur de la semaine. Rend false (et ne compte rien) si la collecte est inactive ou la donnée non déclarée.
  function ajouter(etat, decl, cle, maintenant) {
    if (!decl || decl.envoi_auto_n1 !== true || !clesPermises(decl)[cle]) return false;
    const s = semaineIso(maintenant), w = etat.semaines[s] || (etat.semaines[s] = {});
    w[cle] = Math.min(MAX_VALEUR, (w[cle] || 0) + 1);
    return true;
  }
  // Semaines terminées à envoyer. Les semaines trop anciennes (téléphone resté éteint) sont jetées, jamais envoyées.
  function aEnvoyer(etat, decl, maintenant) {
    const ici = semaineIso(maintenant), limite = semaineIso(new Date(maintenant.getTime() - FENETRE * 7 * 86400000));
    const permis = clesPermises(decl), envois = [];
    for (const s of Object.keys(etat.semaines).sort()) {
      if (s >= ici) continue;
      const c = {}; for (const k of Object.keys(etat.semaines[s])) if (permis[k] && etat.semaines[s][k] > 0) c[k] = Math.min(MAX_VALEUR, etat.semaines[s][k]);
      delete etat.semaines[s];
      if (s < limite || !Object.keys(c).length || !decl || decl.envoi_auto_n1 !== true) continue;
      envois.push({ format: 'xlndr-mesure/v1', app: decl.app, semaine: s, compteurs: c });
    }
    return envois;
  }

  // ---- navigateur ----
  let decl = null, cleStock = '', etat = { semaines: {} };
  const lire = () => { try { const e = JSON.parse(localStorage.getItem(cleStock)); if (e && e.semaines) etat = e; } catch (_) {} };
  const ecrire = () => { try { localStorage.setItem(cleStock, JSON.stringify(etat)); } catch (_) {} };
  function compter(cle, valeur) {
    const k = valeur === undefined || valeur === null || valeur === '' ? String(cle) : cle + '.' + valeur;
    if (!decl) return false;
    lire(); const ok = ajouter(etat, decl, k, new Date());
    if (ok) ecrire(); else if (decl.envoi_auto_n1 === true && typeof console !== 'undefined') console.warn('[xlndr-mesure] donnée non déclarée, ignorée :', k);
    return ok;
  }
  // Une seule tentative par semaine : la semaine est retirée du téléphone AVANT l'envoi (pas de double compte si la réponse se perd).
  function envoyer(url) {
    if (!decl || decl.envoi_auto_n1 !== true || typeof fetch !== 'function') return Promise.resolve(0);
    lire(); const lots = aEnvoyer(etat, decl, new Date()); ecrire();
    return Promise.all(lots.map(b => fetch(url || URL_ENVOI, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(b), credentials: 'omit', keepalive: true, referrerPolicy: 'no-referrer' }).catch(() => null)))
      .then(() => lots.length);
  }
  if (typeof document !== 'undefined' && document.currentScript) {
    const s = document.currentScript, app = s.dataset.app || '', src = s.dataset.collecte || s.src.replace(/modules\/xlndr-mesure\.js.*$/, 'collecte.json');
    cleStock = 'xm-' + app;
    fetch(src, { cache: 'no-cache' }).then(r => r.ok ? r.json() : null).then(d => {
      if (!d || d.format !== 'xlndr-collecte/v1' || d.app !== app) return;
      decl = d;
      if (d.envoi_auto_n1 !== true) { try { localStorage.removeItem(cleStock); } catch (_) {} return; }
      envoyer(s.dataset.url);
    }).catch(() => {});
  }
  return { semaineIso, clesPermises, ajouter, aEnvoyer, compter, envoyer };
});
