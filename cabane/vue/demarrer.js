'use strict';
// Charge donnees.json (même origine) puis monte la vue. Source par défaut : la démo.
const racine = document.getElementById('racine');
const src = '../contrat/exemple-demo.json';
fetch(src, { credentials: 'omit' }).then(r => r.text()).then(t => CabaneVue.monter(document, racine, t))
  .catch(() => { racine.textContent = 'Impossible de charger les données.'; });
