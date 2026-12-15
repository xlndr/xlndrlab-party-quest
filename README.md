# Party Quest (app mobile)

> **Tous droits réservés, xlndr lab.** Ce dépôt est public pour la version web (GitHub Pages), mais il n'est pas libre : aucune réutilisation sans accord écrit, voir [LICENSE](LICENSE). À la v1 payante, il repassera en privé et la version web sera publiée par Cloudflare Pages (standard d'hébergement xlndr, § 10).

Projet Capacitor (PWA → Android). Paquet : `com.xlndr.partyquest` (à garder pour le Play Store).
Base de la tâche T-008 (emballage Android + RevenueCat, RevenueCat pas encore branché).

- `www/` : le prototype v0.1 (HTML unique, polices embarquées, stockage local `pq_v1`, 0 serveur).
- Labo (T-191) : les chiffres du test et le réglage des cartes gratuites sont dans l'admin du compte (atelier-c7 > Données > Labo). L'app envoie des totaux anonymes de niveau 1 (`www/kit/modules/xlndr-labo.js`, clés déclarées dans `www/kit/collecte.json`) et lit le réglage sur `compte.xlndrlab.online/api/reglages/party-quest`. Test : `PB_BIN=… COMPTE_APP=…/compte/app node test/labo-navigateur.cjs` (compte v0.1.7).
- `www/kit/` : **kit commun xlndr lab** (thèmes/DA en dossiers, saison, son). Mode d'emploi : [www/kit/LISEZMOI.md](www/kit/LISEZMOI.md). Tests : `npm test`.
- `android/` : projet natif généré par `cap add android` (Capacitor 9.2, minSdk 26, target 37).
- `.github/workflows/android-debug.yml` : construit l'APK debug sur GitHub Actions (gratuit pour un dépôt privé dans le quota de minutes).

Construire en local (Node ≥ 24, JDK 21, SDK Android) : `npm ci && npm run apk:debug`.
Après chaque modif de `www/` : `npx cap sync android`.

À faire pour T-008 : clé de signature release (hors git), AAB release, RevenueCat, icône adaptative, splash.

## Décisions du pilote (14/12/2026)
- V1 : Android (Play Store) + PWA. Pas d'iOS natif tant qu'on n'a pas d'iPhone de test.
- v0 en mode mesure jusqu'au SIREN : aucune vente, fausses portes seulement.
- Prix A seul (pack 1,99 €, premium à vie 4,99 €), pas d'abonnement, pas de pub (donc pas d'AdMob).
- Lien Ko-fi : affiché dans la PWA seulement (`KOFI_URL` = https://ko-fi.com/xlndr dans `www/index.html`). Caché dans l'app Android
  (`IS_ANDROID_APP`), car la règle paiements de Google Play interdit de mener vers un autre moyen de paiement
  hors exceptions (dons à un organisme exonéré d'impôt, programmes « external offers » sur inscription).
