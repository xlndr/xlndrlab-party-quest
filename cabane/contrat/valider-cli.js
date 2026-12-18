#!/usr/bin/env node
'use strict';
const fs = require('fs');
const { validerTexte } = require('./valider.js');
const f = process.argv[2];
if (!f) { console.error('Usage : node valider-cli.js donnees.json'); process.exit(2); }
const r = validerTexte(fs.readFileSync(f, 'utf8'));
if (r.ok) { console.log('OK : ' + f + ' est conforme à cabane/v1'); process.exit(0); }
for (const e of r.erreurs) console.error(e.chemin + ' : ' + e.message);
process.exit(1);
