# Minuteur à thé (xlndrlab-the) — cahier des charges v0
Demande : le frère du pilote dit « Ok Google, minuteur 2 minutes » pour son thé. Objectif : lancer un minuteur en 2 appuis (1 via raccourci d'icône Android).
Cible : Android/Chrome (la famille), mais l'appli doit aussi marcher sur iPhone/Safari (règle 50 % Apple).
## v0 (livrée, dossier apps/the-minuteur)
- PWA 1 fichier, hors ligne, 0 serveur, 0 donnée collectée (aucun envoi, aucun niveau RGPD à déclarer).
- Pastilles : thé vert 2, noir 3, infusion 5, rooibos 7, oolong 4, œuf 6 min + durée libre.
- Fin : sonnerie, vibration, écran clignotant, notification si permise. Écran maintenu allumé. Le minuteur survit à la fermeture (heure de fin stockée).
- Raccourcis d'appui long (manifest shortcuts) : ?t=120 / 180 / 300 démarrent directement.
## Limites connues
- Pas de vrai widget (PWA) ; iOS : son/notif limités en arrière-plan ; raccourci ?t= : son bloqué sans geste (vibration + clignotement compensent).
## À faire (itérations)
1. Socle : intégrer kit/ (thèmes, consentement, mentions légales) sans cas particulier ; mentions légales.
2. Hébergement : lien caché/magique, mode mesure.
3. v1 : durées réglables par l'utilisateur, plusieurs minuteurs.
4. v2 : widget Android natif (Capacitor) si le test v0 le justifie.
## Tests
Chromium (Playwright) : démarrage par ?t=, décompte, fin, Stop : OK. À faire : test sur vrai Android et iPhone.
