# Sources du client (adaptateurs)

Une source est tout ce que le client possède déjà : Google Sheets partagé en « lecteur », CSV, dossier de notes .md, Notion.
Un adaptateur la **lit en lecture seule** et produit un `donnees.json` conforme à `../contrat/valider.js`. Il n'écrit jamais dans la source,
n'utilise jamais de mot de passe, et passe le résultat dans `valider()` avant de l'enregistrer : un fichier refusé n'arrive jamais à la vue.

Chaîne : **source → adaptateur (script, sans IA) → donnees.json validé → vue (lecture seule)**.

Adaptateurs prévus (pas encore codés, étape 4 du cadrage) : CSV, puis Google Sheets. Aucun n'est nécessaire pour la démo.
