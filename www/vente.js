/* Party Quest : vente réelle par Stripe (PWA seulement).
 *
 * ÉTAT : ÉTEINTE. Règle du projet « mode mesure jusqu'au SIREN » : tant que VENTE.active vaut false,
 * le jeu garde ses fausses portes et rien n'est vendu. Pour allumer, suivre docs/VENTE.md
 * (SIREN obtenu, compte Stripe créé par le pilote, CGV et mentions complétées, accord du pilote).
 * Un garde-fou (test/vente.test.js) refuse tout « active: true » tant que les textes légaux ont des champs [À COMPLÉTER].
 *
 * Choix technique : Stripe Payment Links (aucun serveur, aucune clé secrète dans le code).
 * Les liens se créent dans le tableau de bord Stripe ; en mode test ils commencent par https://buy.stripe.com/test_.
 * Dans l'app Android, jamais de Stripe : Google Play impose sa facturation pour le contenu numérique (RevenueCat, T-008).
 *
 * Les droits achetés portent les mêmes noms d'objets que le catalogue du socle (kit/droits.json) : « pack:qui-trash »,
 * « limite:cartes »… Le premium achète tout ce que le catalogue marque « premium: true », comme le premium du compte.
 */
(function (g) {
  const VENTE = {
    active: false,              // ⚠ seul le pilote décide de passer à true, après le SIREN
    mode: 'test',               // 'test' puis 'reel'
    liens: {                    // Payment Links Stripe, à coller après création du compte (publics, ce ne sont pas des secrets)
      pack: '',                 // un pack de cartes au choix
      prem: ''                  // premium à vie
    },
    mentionTva: 'TVA non applicable, article L. 233-3 du CIBS'
  };

  /* Un lien n'est accepté que s'il pointe vers Stripe, et vers le bon mode. */
  function lienValide(url, mode) {
    if (typeof url !== 'string' || !url) return false;
    let u; try { u = new URL(url); } catch (e) { return false; }
    if (u.protocol !== 'https:' || u.hostname !== 'buy.stripe.com') return false;
    const test = u.pathname.startsWith('/test_');
    return mode === 'reel' ? !test : test;
  }

  /* Ce que le catalogue permet de vendre : un pack = un objet « pack:… » marqué premium (compris dans le premium). */
  function packVendable(objet, catalogue) {
    if (typeof objet !== 'string' || objet.indexOf('pack:') !== 0) return false;
    return !!(catalogue && (catalogue.avantages || []).some(a => a.objet === objet && a.premium === true));
  }

  /* La vente est possible seulement : allumée, hors app Android, avec un lien valide, et (pour un pack) un objet vendable. */
  function ventePossible(offre, objet, estAndroid, cfg, catalogue) {
    cfg = cfg || VENTE;
    if (!cfg.active || estAndroid) return false;
    if (offre === 'pack' && !packVendable(objet, catalogue)) return false;
    if (offre !== 'pack' && offre !== 'prem') return false;
    return lienValide(cfg.liens[offre], cfg.mode);
  }

  /* Adresse de paiement : référence de l'offre (et du pack) transmise à Stripe, sans aucune donnée personnelle. */
  function lienPaiement(offre, objet, cfg) {
    cfg = cfg || VENTE;
    const u = new URL(cfg.liens[offre]);
    const ref = (offre === 'pack' && objet ? objet.replace(/^pack:/, 'pack-') : offre).normalize('NFD').replace(/[̀-ͯ]/g, '')
      .toLowerCase().replace(/[^a-z0-9_-]+/g, '-').slice(0, 200);
    u.searchParams.set('client_reference_id', ref);
    u.searchParams.set('locale', 'fr');
    return u.toString();
  }

  /* Retour de Stripe. Le lien de paiement doit renvoyer vers :
   *   <adresse du jeu>/?achat=ok&offre=pack|prem&session_id={CHECKOUT_SESSION_ID}
   * Un pack n'est débloqué que s'il correspond à l'achat lancé depuis cet appareil (« enCours »). Si la personne revient
   * dans un autre navigateur (ex. navigateur intégré de TikTok, puis Safari), on ne devine rien : retour « orphelin »,
   * l'écran lui dit d'écrire au support avec son reçu.
   * Limite connue (v0 sans serveur) : le déblocage est local et ne vérifie pas le paiement auprès de Stripe.
   * Une personne habile peut donc débloquer sans payer. À remplacer par une vérification serveur (webhook Stripe → compte
   * xlndr lab, qui rend le droit sur tous les appareils) : c'est le chantier socle prévu après la bascule. */
  function lireRetour(search, enCours) {
    let p; try { p = new URLSearchParams(search); } catch (e) { return null; }
    if (p.get('achat') !== 'ok') return null;
    const offre = p.get('offre'), sid = p.get('session_id') || '';
    if (offre !== 'pack' && offre !== 'prem') return null;
    if (!/^cs_(test|live)_[A-Za-z0-9]+$/.test(sid)) return null;
    if (offre === 'prem') return { offre, objet: null, session: sid };
    if (enCours && enCours.offre === 'pack' && enCours.objet) return { offre, objet: enCours.objet, session: sid };
    return { offre, objet: null, session: sid, orphelin: true };
  }

  /* Enregistre un achat dans l'état local du jeu (st.achats). Une même session ne compte qu'une fois.
   Pour le premium, achat.version = version de l'app à ce moment-là (elle fixe ce que « à vie » couvre). */
  function enregistrer(st, achat) {
    if (!achat || achat.orphelin) return false;
    st.achats = st.achats || { prem: false, premVersion: null, objets: [], sessions: [] };
    if (st.achats.sessions.includes(achat.session)) return false;
    st.achats.sessions.push(achat.session);
    if (achat.offre === 'prem') { st.achats.prem = true; if (!st.achats.premVersion) st.achats.premVersion = achat.version || '0.0.0'; }
    else if (achat.objet && !st.achats.objets.includes(achat.objet)) st.achats.objets.push(achat.objet);
    return true;
  }

  /* Cette personne a-t-elle déjà ce droit par un achat fait ici ? Le premium couvre ce que le catalogue marque « premium ». */
  function possede(st, objet, catalogue) {
    const a = st && st.achats; if (!a || !objet) return false;
    if (a.objets.includes(objet)) return true;
    // Règle du premium (legal.html) : tout ce qui existait au moment de l'achat, pas les contenus sortis après.
    return !!(a.prem && catalogue && (catalogue.avantages || []).some(x => x.objet === objet && x.premium === true && comparer(x.depuis, a.premVersion) <= 0));
  }

  /* Compare deux versions « x.y.z » : -1, 0 ou 1. Une version illisible compte comme 0.0.0. */
  function comparer(a, b) {
    const n = v => String(v || '').split('.').map(x => parseInt(x, 10) || 0);
    const A = n(a), B = n(b);
    for (let i = 0; i < 3; i++) { const d = (A[i] || 0) - (B[i] || 0); if (d) return d < 0 ? -1 : 1; }
    return 0;
  }

  const api = { VENTE, lienValide, packVendable, ventePossible, lienPaiement, lireRetour, enregistrer, possede };
  g.PQVente = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
