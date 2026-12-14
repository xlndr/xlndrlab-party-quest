# Vente réelle de Party Quest (PWA) : mode d'emploi

**État : COUPÉE.** Règle « mode mesure jusqu'au SIREN ». Procédure complète (qui fait quoi, quand) :
Drive « 2026-12-14 · Procédure unique : du SIREN à la 1re vente » (T-156, T-157).

## Ce qui est en place
- `www/vente.js` : config (`VENTE.active=false`), Stripe **Payment Links** (aucun serveur, aucune clé dans le code).
- Écran d'achat (`caisse()` dans `index.html`) : prix, mention « TVA non applicable, article L. 233-3 du CIBS »,
  case obligatoire de renonciation à la rétractation (art. L221-28 13° C. conso), lien vers les CGV.
- `www/cgv.html` : brouillon avec des champs [À COMPLÉTER].
- Jamais de Stripe dans l'app Android (`IS_ANDROID_APP`) : Google Play impose sa facturation.
- Tests : `node test/vente.cjs` (serveur sur :8080).

## Pour allumer (seulement après l'accord du pilote, au plus tôt le 01/01/2027)
1. Le pilote crée dans Stripe 4 liens de paiement (pack 1,99 €, premium 4,99 €, en mode test et en mode réel).
   Après le paiement, chaque lien renvoie vers `https://party-quest.xlndrlab.online/?achat=ok&offre=pack|prem&session_id={CHECKOUT_SESSION_ID}`.
   Annulation : retour vers la page Party Quest.
2. Coller les liens de test dans `VENTE.liens`, `active:true`, `mode:'test'` → tester en préprod (carte 4242 4242 4242 4242).
3. Compléter `cgv.html` (nom, SIREN, adresse, médiateur, date) et `legal.html` (éditeur = EI, plus anonyme ; retirer « Aucun achat réel »),
   et la mention « aucun achat réel » de l'écran titre.
4. Accord du pilote → liens réels, `mode:'reel'`, nouvelle version de `sw.js` (VERSION), release.

## Limite connue
Sans serveur, le déblocage est local et ne vérifie pas le paiement auprès de Stripe. Une personne habile
peut débloquer sans payer. Accepté pour 1,99 € / 4,99 € ; prévoir un webhook (PocketBase) si la fraude se voit dans le Labo.
