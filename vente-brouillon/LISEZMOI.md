# Vente réelle de Party Quest (T-156) · livrée coupée

**État : rien n'est en vente.** `vente.json` est en mode `mesure` (l'écran d'achat est câblé dans `index.html` mais `pret()` est faux), aucun lien de paiement n'existe. Ce dossier est hors de `www/` pour que le brouillon ne soit pas publié. Tout ce qui est ici est de la préparation.

## Contenu
- `vente.json` : mode (`mesure` → `test` → `vente`), identité du vendeur (EI), mention TVA, médiateur, version des CGV, deux offres (prix = ceux de l'écran). **Tout est vide** : aucun SIREN, aucune adresse, aucun lien inventé.
- `vente.js` : la règle, sans écran ni réseau. `pret()` dit si la vente est permise (mode « vente » seulement si tout est rempli, jamais dans l'app Android où Google Play impose son paiement). `preparer()` ne rend le lien qu'après les **deux cases** (CGV ; accès immédiat + perte de la rétractation), cochées par la personne (`true` exact, jamais précochées).
- `cgv.html` (ici, pas dans `www/`) : **brouillon** des conditions de vente, marqué « PROJET, PAS EN VIGUEUR », avec des `[À COMPLÉTER]` partout où une information n'existe pas.
- Tests : `test/vente.test.js` (rien ne s'achète, rien n'est inventé, règle des deux cases).

## Ce qu'il faut faire relire (brouillons, pas du conseil juridique)
1. CGV : un·e juriste ou la personne qualifiée, avant toute vente.
2. Exception de rétractation pour contenu numérique : principe vérifié sur [justice.fr](https://www.justice.fr/fiche/vente-distance-droit-retractation-consommateur) (accord préalable, renonciation). Les numéros d'articles du Code de la consommation (L221-28 13°, L221-14 pour « commande avec obligation de paiement », L224-25-1 s. pour la conformité) n'ont **pas pu être relus sur Légifrance** (page inaccessible depuis ce poste) : à vérifier.
3. Mentions de l'EI (nom + « EI », adresse, e-mail, téléphone, n° RNE/RCS si commerce, hébergeur) : [service-public.fr F37351](https://entreprendre.service-public.gouv.fr/vosdroits/F37351). Amende de 75 000 € si elles manquent.
4. Mention TVA : le 1er janvier 2027, « TVA non applicable, art. L. 233-3 du CIBS » remplacerait « art. 293 B du CGI » (toléré jusqu'au 30/06/2028). Source trouvée : un site privé, qui cite l'ordonnance n° 2026-671 du 27/07/2026. **À recouper sur impots.gouv.fr / BOFiP (pages inaccessibles ici)** avant de remplir `tva.mention`.
5. Médiateur de la consommation : choix et dépense à valider par le pilote (T-157).

## Pour Stripe (T-157, après le SIRET), liens de paiement
- Créer 2 liens en mode test puis 2 en réel, avec `consent_collection[terms_of_service]=required` (case CGV côté Stripe, qui garde la trace ; l'URL des CGV se règle dans Stripe > Paramètres > Infos publiques) et le texte de renonciation dans le message près du bouton ([doc Payment Links](https://docs.stripe.com/payment-links/customize?dashboard-or-api=api)). Le message `custom_text` n'a pas été relu dans la doc : à vérifier à la création.
- Coller les liens dans `vente.json` (`lien_test`, `lien_reel`). Ils doivent commencer par `https://`.
- Un lien de paiement n'active rien tout seul : **le rattachement de l'achat au droit premium (compte xlndr lab, webhook ou autre) n'existe pas.** Sans lui, une personne paierait sans rien recevoir. Ne pas passer en `vente` avant cela (nouvelle demande : paiement + données personnelles).

## Ce qui reste avant d'activer (jalon pilote, rien de cela n'est fait ici)
SIREN et adresse, médiateur, relecture des CGV, liens Stripe, rattachement achat → droits, mise à jour de `legal.html` (il dit aujourd'hui « aucun achat réel » : à changer le jour J, pas avant), déplacer `cgv.html` dans `www/vente/` puis mettre `cgv_publiee` à true (le lien de la commande en dépend), mettre `acces_pret` à true seulement quand le plan `plan-rattachement-achat.md` est livré, version à monter (`vente.json` n'est volontairement pas dans le précache : le coupe-circuit agit sans attendre), test iPhone/Safari et Android/Chrome, passage à « vente » par le pilote. Le mécanisme est à remonter au socle commun pour les autres apps (règle « compatible par conception »).

## Points relevés par la relecture, pas encore traités (à décider avant « test » ou « vente »)
- Le bouton « Commander avec obligation de paiement » est dans l'app, mais le dernier geste avant l'obligation de payer est le bouton de la page de paiement : le libellé doit y figurer aussi (à régler à la création des liens).
- Preuve de la renonciation : pas de trace côté vendeur. Il faut la case « conditions » côté paiement (qui garde la trace) et la confirmation sur support durable.
- Informations avant commande : caractéristiques du contenu, compatibilité, identité du vendeur, rappel du droit de rétractation sont à ajouter à l'écran.
- Mode « test » : visible par tout visiteur tant que le fichier est publié.
- Seul garde-fou réel : ne jamais publier de lien réel tant que la vente est coupée (le contrôle est côté appareil).
