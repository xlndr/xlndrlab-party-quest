# Kit commun xlndr lab (v0.1.0)

Un seul dossier `kit/`, identique dans chaque app. Il porte la direction artistique (DA), les thèmes, la saison et le son. Une consigne transverse se fait ici une fois, puis se copie dans chaque app.

```
kit/
  xlndr-kit.js          cœur : choix du thème, saison, sélecteur « Thèmes », achat (mode mesure)
  modules/xlndr-son.js  musique douce + bouton couper le son
  modules/saison.js     décor de saison (guirlande, neige pixel, bonnet)
  modules/xlndr-mesure.js  mesure anonyme de niveau 1 (I-048), inactive par défaut
  collecte.json         données déclarées par l'app (niveau, finalité, décision, durée) : propre à chaque app
  themes/<id>/          une DA = un dossier : theme.json + theme.css (+ images si besoin)
  themes/themes.json    index des thèmes, regénéré par l'outil ci-dessous
  outils/index-themes.js
```

## Changer la DA de toute l'app
Dans `index.html`, changer `data-theme` :
```html
<script src="kit/xlndr-kit.js" data-app="party-quest" data-theme="party-quest"></script>
```

## Ajouter une DA (nouveau thème)
1. Copier un dossier de `kit/themes/` (ex. `pastel/`) sous un nouveau nom en minuscules (ex. `neon/`).
2. `theme.json` : `id` (= nom du dossier), `nom`, `acces` (`base` = identité de l'app, `offert`, `payant` avec `prix`), `apercu` (4 couleurs), option `saison` (`{"du":[12,1],"au":[12,26]}`), `decor` (`noel`), `accessoire` (`bonnet`, posé sur les mascottes), `barre` (couleur de la barre système).
3. `theme.css` : les 12 jetons `--xk-*` sous `:root[data-xk-theme="<id>"]`.
4. `npm run themes` (regénère l'index et vérifie le thème), puis monter `VERSION` dans `sw.js`.
5. `npm test`. Le thème apparaît dans le bouton 🎨 de l'app.

## Les 12 jetons
`--xk-fond`, `--xk-fond-2` (dégradé), `--xk-encre` (traits, texte sur papier), `--xk-texte` (texte sur fond), `--xk-papier` (cartes, fenêtres), `--xk-accent` à `--xk-accent-4`, `--xk-succes`, `--xk-alerte`. Une app ne lit que ces jetons, avec ses propres couleurs en secours :
```css
:root{--bg:var(--xk-fond,#1b1036);--ink:var(--xk-encre,#2b1b4a)}
```

## Comment le thème est choisi
- Le choix de la personne est gardé sur le téléphone (rien n'est envoyé).
- Mode auto (par défaut) : un thème de saison offert s'allume seul pendant sa saison (Noël du 1er au 26/12), puis retour au thème de l'app.
- Revenir au thème de l'app pendant une saison ne vaut que pour cette saison-là : Noël revient l'année suivante.
- Un thème peut poser un accessoire sur les mascottes (`accessoire: "bonnet"` pour Noël) : l'app appelle `XK.dessinerAccessoire(ctx, x, y, contour)` dans son dessin de sprite.
- Un thème payant non possédé n'est pas appliqué : le kit envoie l'évènement `xk-achat` et l'app ouvre sa fenêtre d'achat. En mode mesure (avant le SIREN), l'achat est factice et `XK.essayer(id)` montre le thème pour la session seulement.
- Après un vrai achat (RevenueCat ou Stripe, à la bascule) : `XK.debloquer(id)`.

## Monétisation
Thème à 0,99 €, pack de saison à 1,99 € (grille du socle design § 4). Achat direct, prix affiché, jamais de tirage au sort. Les clics sur un thème verrouillé sont comptés sur l'appareil (`xk-clics-<app>`).

## Brancher une autre app
1. Copier `kit/` dans le dossier web de l'app.
2. Ajouter un dossier `kit/themes/<app>/` avec l'identité de l'app (`acces: "base"`).
3. Charger `kit/modules/saison.js` puis `kit/xlndr-kit.js` dans le `<head>`, avant les styles.
4. Remplacer les couleurs de l'app par les jetons `--xk-*` (avec secours), ajouter un bouton 🎨 qui appelle `XK.ouvrirSelecteur()`, écouter `xk-achat`.
5. Ajouter `kit/` au cache du service worker (`kit/themes/themes.json` liste les CSS à mettre en cache).

## Données (I-048, règle « 3 niveaux »)
- `kit/collecte.json` déclare chaque donnée de l'app : `cle`, `niveau` (1, 2, 3), `valeurs` permises, `finalite`, `decision` éclairée, `duree`. Une donnée sans décision n'est pas collectée. Top 10 au plus en niveau 1.
- `kit/modules/xlndr-mesure.js` : `XM.compter('parties', 'a')`. Refuse toute donnée non déclarée en niveau 1. Totaux par semaine (UTC) sur le téléphone, plafonnés à 1000 ; la semaine terminée part une seule fois vers `compte.xlndrlab.online/api/donnees/envoi`, sans identifiant, sans cookie, sans jeton.
- **Inactif tant que `envoi_auto_n1` vaut `false`** : rien n'est compté ni envoyé. L'activer = demande « collecte de données » au pilote, app par app, en même temps que la copie serveur (`pb_hooks/collecte/<app>.json` du compte) et la politique de confidentialité.
- Le pilote lit les totaux dans l'admin du compte, page Données (rien sous 10 envois, semaine en cours jamais affichée).
- Brancher : `<script src="kit/modules/xlndr-mesure.js" data-app="<app>" defer></script>`, ajouter le module et `kit/collecte.json` au cache du service worker, puis appeler `XM.compter` aux endroits voulus.

## Limites de la v0.1.0
- Les dessins en canvas (mascottes, salle) gardent leurs couleurs : un thème change l'interface et peut ajouter un accessoire, pas encore recolorer les sprites.
- Le kit vit pour l'instant dans le dépôt Party Quest (1re app branchée) ; il passera dans son propre dépôt `xlndrlab-kit` quand le monorepo sera créé (T-005).
