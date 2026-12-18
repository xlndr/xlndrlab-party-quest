# La Cabane : contrat de données (cabane/v1)

Trois couches séparées, qui ne se connaissent que par le fichier :

| Couche | Dossier | Rôle |
|---|---|---|
| Sources du client | `sources/` | lire Sheets, CSV, notes… en lecture seule, produire un `donnees.json` |
| Fichier de données | `contrat/` | `schema.json` (description), `valider.js` (le validateur qui fait foi), `exemple-demo.json` |
| Vue | `vue/` | affichage ; aides d'affichage sûres dans `surete.js` |

## Valider un fichier
```
node cabane/contrat/valider-cli.js chemin/vers/donnees.json
```
Ou dans le code : `require('./cabane/contrat/valider.js').validerTexte(texte)` → `{ ok, erreurs, donnees }`.

## Ce que le contrat refuse (revue cyber du 18/12/2026)
- clés inconnues, types faux, listes trop longues, fichier de plus de 1 Mo ;
- liens autres que `https://` (pas de `javascript:`, `data:`, `http:`, ni identifiants dans l'URL) ;
- caractères de contrôle ;
- texte contenant un secret (mot de passe, clé, jeton, clé age), un e-mail, une adresse IP, un IBAN, un SIREN/SIRET ou une URL `/admin`.

## Règles pour la vue
- Tout texte du fichier s'affiche avec `textContent` ou `esc()` ; jamais d'`innerHTML` brut. `surete.el()` construit les éléments sans interpréter de HTML.
- Les liens passent par `surete.lien()` : https seulement, `rel="noopener noreferrer"`.
- Servir la page avec la CSP `CabaneSurete.CSP` (pas de script ni de style en ligne), à régler dans Caddy sur le VPS.

## Statuts et couleurs (code commun xlndr)
`idee` violet · `a-faire` gris · `en-cours` bleu · `attend` orange · `bloque` rouge · `livre` vert.
