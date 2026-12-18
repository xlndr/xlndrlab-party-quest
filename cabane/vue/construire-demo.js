#!/usr/bin/env node
'use strict';
// Assemble un fichier unique cabane-demo.html (CSS, JS et données en ligne) pour l'essayer sur téléphone sans serveur.
// Usage : node cabane/vue/construire-demo.js [sortie.html]
const fs = require('fs'), path = require('path');
const lire = p => fs.readFileSync(path.join(__dirname, p), 'utf8');
const sans = s => s.replace(/<\/(script|style)/gi, '<\\/$1');
const page = `<!DOCTYPE html>
<html lang="fr" data-xk-theme="entreprise-sobre"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover"><meta name="color-scheme" content="light dark">
<title>La Cabane (démo)</title><meta name="claude:search" content="Démonstration de La Cabane, un tableau de bord d'équipe en lecture seule pour indépendant·es et petites équipes. On y voit les membres et leur état, les tâches filtrables par statut, un journal et un budget, avec des données fictives. Deux apparences au choix (sobre ou pixel), un petit bureau virtuel, lisible sur téléphone."><style>${sans(lire('themes/entreprise-sobre/theme.css'))}\n${sans(lire('themes/pixel/theme.css'))}\n${sans(lire('vue.css'))}</style></head>
<body><main class="page" id="racine"></main>
<script>${sans(lire('../contrat/valider.js'))}</script>
<script>${sans(lire('surete.js'))}</script>
<script>${sans(lire('vue.js'))}</script>
<script>CabaneVue.monter(document, document.getElementById('racine'), ${JSON.stringify(lire('../contrat/exemple-demo.json')).replace(/</g, '\\u003c')});</script>
</body></html>`;
const sortie = process.argv[2] || path.join(__dirname, 'cabane-demo.html');
fs.writeFileSync(sortie, page);
console.log('écrit : ' + sortie + ' (' + page.length + ' octets)');
