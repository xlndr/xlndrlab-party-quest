# Vente réelle de Party Quest (PWA) : mode d'emploi

**État : COUPÉE** (`VENTE.active = false`). Règle « mode mesure jusqu'au SIREN » : aucune vente avant l'immatriculation, au plus tôt le 01/01/2027.
Procédure complète (qui fait quoi) : Drive « 2026-12-14 · Procédure unique : du SIREN à la 1re vente » (T-156, T-157).
Stripe : aucun compte, aucune clé, aucun vrai lien dans le code. Les tests simulent Stripe.

## Ce qui est en place
- `www/vente.js` : réglages (`VENTE`), liens Stripe **Payment Links** (aucun serveur), retour de paiement, achats gardés sur l'appareil (`st.achats`).
  Les droits achetés portent les noms du catalogue du socle (`pack:qui-trash`, `limite:cartes`). Le premium couvre ce que le catalogue marque `premium: true`
  **et qui existait à l'achat** (règle du premium de `legal.html`).
- `index.html` : `caisse()` (prix, mention « TVA non applicable, article L. 233-3 du CIBS », case obligatoire de renonciation à la rétractation, lien vers les CGV, bandeau MODE TEST)
  et `retourPaiement()`. Un pack ne se vend que s'il est au catalogue (pas les sons, pas les thèmes, qui restent « bientôt »).
- `www/cgv.html` : **brouillon**, champs `[À COMPLÉTER]`. `legal.html` : paragraphe « Vente à venir ».
- Jamais de Stripe dans l'app Android (`IS_ANDROID_APP`) : Google Play impose sa facturation (RevenueCat, T-008).
- Tests : `node --test test/vente.test.js` (logique + garde-fou) et `node test/vente-navigateur.cjs` (iPhone SE et Pixel 5, WebKit en CI).
- **Garde-fou** : `test/vente.test.js` refuse `active: true` tant qu'un texte légal a un `[À COMPLÉTER]`, que les liens manquent ou sont du mauvais mode, que `legal.html` ou l'écran titre disent « aucun achat réel », ou que l'éditeur est encore anonyme.

## Écart avec le socle (à régler, pas de cas par cas)
Le contrôle d'héritage (`kit/outils/heritage.js`) interdit le paiement réel dans le code d'une app. La vente est donc déclarée comme **exception temporaire** (`vente` et `hote`) dans `kit/app.json`.
La bonne cible : un module de vente du socle (liens, case de renonciation, retour de paiement) et des droits rendus par le compte xlndr lab via un webhook Stripe (voir « Limite connue »). Alors on retire les exceptions.

## Le jour du SIREN (dans l'ordre)
1. **Pilote** : créer le compte Stripe (EI, SIREN, IBAN du compte séparé), puis 4 liens de paiement : pack 1,99 € et premium 4,99 €, en test et en réel.
   Dans chaque lien : retour vers `https://party-quest.xlndrlab.online/?achat=ok&offre=pack&session_id={CHECKOUT_SESSION_ID}` (ou `offre=prem`), pas de TVA, **case obligatoire** (consent_collection, ou texte personnalisé) qui reprend la renonciation et le lien des CGV : le lien Stripe est public et payable sans passer par le jeu, donc la case du jeu seule ne suffit pas ; un texte de reçu qui la reprend (à vérifier dans Stripe).
2. **Pilote** : choisir le médiateur de la consommation (dépense : accord un par un).
3. **Équipe** : coller les liens de test dans `vente.js`, `active: true`, `mode: 'test'` ; tester en préprod avec la carte 4242 4242 4242 4242 sur iPhone et Android.
4. **Équipe** : remplir `cgv.html` et `legal.html` (nom, SIREN, adresse, médiateur, date, durée de conservation), retirer « Aucun achat réel » de `legal.html` et de l'écran titre ; politique de confidentialité : paiements (Stripe), rétractation, éditeur non anonyme.
5. **Pilote** : contrôler l'écran d'achat, les CGV et les mentions, puis donner l'accord de bascule.
6. **Équipe** : liens réels, `mode: 'reel'`, montée de version, mise en ligne, vérification d'une 1re vente réelle (remboursée si besoin).
Hors de ce dépôt, avant la 1re vente : musique « Pixel Rave » à relicencier ou remplacer, hébergement (GitHub Pages interdit un site surtout commercial), fiche de collecte RGPD.

## À faire vérifier par une personne compétente (juriste, ou le médiateur)
- Renonciation à la rétractation (L221-28 13°) : l'accord exprès et la reconnaissance de perte du droit doivent être **confirmés sur un support durable** (e-mail). Le reçu Stripe ne le dit pas tout seul : texte de reçu ou e-mail du vendeur à prévoir.
- Mention de TVA « article L. 233-3 du CIBS » (valable à partir du 01/01/2027) et ses effets si le seuil de franchise est dépassé.
- Définition du « Premium à vie » (« tout ce qui existe à l'achat ») et ce qui arrive si Party Quest ferme un jour.
- Garantie de conformité des contenus numériques, remboursement, réponse en cas de perte d'accès (changement de navigateur).
- Mentions de l'éditeur (EI, adresse publique), durée de conservation des données de paiement, texte du médiateur.
- Clauses propres aux mineurs (jeu de soirée, âge des joueur·ses).

## Limite connue
Sans serveur, le déblocage est local et ne vérifie pas le paiement auprès de Stripe : une personne habile peut débloquer sans payer, et un achat est perdu si le navigateur efface ses données
(Safari efface le stockage d'un site peu utilisé) ou si on change de navigateur (retour « orphelin » : message qui renvoie au support avec le reçu). Accepté pour 1,99 € / 4,99 € au début.
Chantier socle prévu : webhook Stripe → compte xlndr lab, qui rend le droit sur tous les appareils et fait disparaître ces deux limites.

## À essayer sur un vrai iPhone avant la bascule
PWA installée sur l'écran d'accueil : le paiement s'ouvre peut-être dans Safari, et le retour tombe dans un autre stockage que la PWA (retour « orphelin » : le pack n'est pas rendu, message vers le support). Le test automatique ne le couvre pas. À regarder aussi : prix du jeu (`PRICES`) et montant réel du lien Stripe identiques ; mention de TVA (L. 233-3 ou L. 281-1 du CIBS ? à faire trancher).
