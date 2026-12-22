# Compteur de fiches BrainOps dans la cabane (copie, rien de déployé)
2 fichiers nouveaux (`cabane/compteur_fiches.py`, `cabane/compteur.js`) + 1 test (2 tests verts). Aucune dépendance, aucun script en ligne.
## À brancher (session PC, 3 lignes)
1. `serveur.py`, juste après `if brainops.get(cab, self, p): return` (bloc `p.startswith("/brainops")`) : `from . import compteur_fiches` puis `if compteur_fiches.get(cab, self, p): return`. La route reste derrière le contrôle pilote de `/brainops` (client : 403).
2. Page BrainOps : ajouter `<script src=/brainops/compteur.js></script>` (CSP de la page : `script-src 'self'`, déjà en place). Le script crée lui-même sa ligne sous le titre.
3. Données : le total vient de `data/brainops.json` ; il bouge à chaque import (`Importer-BrainOps.py`). Les « fiches Doc & savoir » sont les notes taguées `fiche`.
## Pas vérifié
Le serveur complet et la page BrainOps ne sont pas dans la copie (pas de `brainops.py`, `brainops_ui/`). Testés : le module et la syntaxe du script.
