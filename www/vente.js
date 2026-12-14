/* Party Quest : vente réelle par Stripe (PWA seulement).
 *
 * ÉTAT : ÉTEINTE. Règle du projet « mode mesure jusqu'au SIREN » : tant que VENTE.active vaut false,
 * le jeu garde ses fausses portes et rien n'est vendu. Pour allumer, suivre docs/VENTE.md
 * (SIREN obtenu, compte Stripe créé par le pilote, CGV et mentions complétées, accord du pilote).
 *
 * Choix technique : Stripe Payment Links (aucun serveur, aucune clé secrète dans le code).
 * Les liens se créent dans le tableau de bord Stripe ; en mode test ils commencent par https://buy.stripe.com/test_.
 * Dans l'app Android, jamais de Stripe : Google Play impose sa facturation pour le contenu numérique (RevenueCat, T-008).
 */
(function (g) {
  const VENTE = {
    active: false,              // ⚠ seul le pilote décide de passer à true, après le SIREN
    mode: 'test',               // 'test' puis 'reel'
    liens: {                    // Payment Links Stripe, à coller après création du compte
      pack: '',                 // 1,99 € : un pack de cartes au choix
      prem: ''                  // 4,99 € : premium à vie
    },
    prix: { pack: '1,99 €', prem: '4,99 €' },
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

  /* La vente est possible seulement : allumée, hors app Android, avec un lien valide pour l'offre. */
  function ventePossible(offre, estAndroid, cfg) {
    cfg = cfg || VENTE;
    return !!(cfg.active && !estAndroid && (offre === 'pack' || offre === 'prem') && lienValide(cfg.liens[offre], cfg.mode));
  }

  /* Adresse de paiement : référence de l'offre (et du pack) transmise à Stripe, sans aucune donnée personnelle. */
  function lienPaiement(offre, pack, cfg) {
    cfg = cfg || VENTE;
    const u = new URL(cfg.liens[offre]);
    const ref = (offre + (pack ? '-' + pack : '')).normalize('NFD').replace(/[̀-ͯ]/g, '')
      .toLowerCase().replace(/[^a-z0-9_-]+/g, '-').slice(0, 200);
    u.searchParams.set('client_reference_id', ref);
    u.searchParams.set('locale', 'fr');
    return u.toString();
  }

  /* Retour de Stripe. Le lien de paiement doit renvoyer vers :
   *   <adresse du jeu>/?achat=ok&offre=pack|prem&session_id={CHECKOUT_SESSION_ID}
   * Limite connue (v0 sans serveur) : le déblocage est local et ne vérifie pas le paiement auprès de Stripe.
   * Une personne habile peut donc débloquer sans payer. Accepté pour 1,99 € / 4,99 € ; à remplacer par une
   * vérification serveur (PocketBase + webhook) si la fraude se voit dans les chiffres. */
  function lireRetour(search, enCours) {
    let p; try { p = new URLSearchParams(search); } catch (e) { return null; }
    if (p.get('achat') !== 'ok') return null;
    const offre = p.get('offre'), sid = p.get('session_id') || '';
    if (offre !== 'pack' && offre !== 'prem') return null;
    if (!/^cs_(test|live)_[A-Za-z0-9]+$/.test(sid)) return null;
    // Un pack n'est débloqué que s'il correspond à l'achat lancé depuis cet appareil.
    const pack = offre === 'pack' ? (enCours && enCours.offre === 'pack' ? enCours.pack : null) : null;
    if (offre === 'pack' && !pack) return null;
    return { offre, pack, session: sid };
  }

  /* Enregistre un achat dans l'état local du jeu (st.achats). Une même session ne compte qu'une fois. */
  function enregistrer(st, achat) {
    st.achats = st.achats || { prem: false, packs: [], sessions: [] };
    if (st.achats.sessions.includes(achat.session)) return false;
    st.achats.sessions.push(achat.session);
    if (achat.offre === 'prem') st.achats.prem = true;
    else if (achat.pack && !st.achats.packs.includes(achat.pack)) st.achats.packs.push(achat.pack);
    return true;
  }

  function possede(st, pack) {
    const a = st.achats; if (!a) return false;
    return !!(a.prem || (pack && a.packs.includes(pack)));
  }

  const api = { VENTE, lienValide, ventePossible, lienPaiement, lireRetour, enregistrer, possede };
  g.PQVente = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
