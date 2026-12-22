#!/usr/bin/env node
/* Dans quelle voie passe ce changement ? 🟢 verte, 🟠 orange, 🔴 rouge. Décidé d'après les fichiers changés, jamais d'après ce qu'on en dit.
 * Usage : node <…>/voie.js [--base origin/main] [--type app|compte|socle]     (à lancer dans le dépôt ; --json pour une machine)
 * Un seul fichier rouge rend tout rouge. Un fichier inconnu n'est jamais vert. Règles en clair : VOIES.md du dépôt du socle. */
'use strict';
const { execFileSync } = require('node:child_process'), fs = require('node:fs');
const RANG = { verte: 0, orange: 1, rouge: 2 }, SIGNE = { verte: '🟢', orange: '🟠', rouge: '🔴' };
const DOC = /(^|\/)(LISEZ[^/]*|README[^/]*|LICENSE|VERSION|\.gitignore)$|^docs\//;
// Premier motif trouvé = voie. L'ordre compte.
const REGLES = {
  app: [
    [/(^|\/)kit\/collecte\.json$/, 'rouge', 'données collectées'],
    [/(^|\/)legal\.html$/, 'rouge', 'texte légal'],
    [/(^|\/)kit\/droits\.json$/, 'catalogue', 'catalogue des droits'],
    [/(^|\/)kit\/droits\.js$/, 'verte', 'fabriqué depuis le catalogue'],
    [/(^|\/)kit\/themes\/(themes\.json$|[a-z0-9-]+\/)/, 'verte', 'thème'],
    [/(^|\/)(kit\/|xlndr-compte\.js$)/, 'rouge', 'socle commun'],
    [/^\.github\//, 'rouge', 'publication et contrôles automatiques'],
    [/\.(keystore|jks|pem|key|env)$|(^|\/)\.env/, 'rouge', 'secret possible'],
    [DOC, 'verte', 'mode d’emploi'],
    [/^test\//, 'orange', 'tests'],
    [/^(www\/|index\.html$|sw\.js$|manifest\.webmanifest$|[^/]+\.(js|css|png|svg|webmanifest)$)/, 'orange', 'écran ou code de l’app'],
  ],
  compte: [
    [/^app\/pb_hooks\/catalogue\/[a-z0-9-]+\.json$/, 'catalogue', 'catalogue des droits'],
    [DOC, 'verte', 'mode d’emploi'],
    [/^LISEZMOI-MEP\.txt$/, 'verte', 'mode d’emploi'],
    [/^test\//, 'orange', 'tests'],
    [/^app\/pb_public\/admin\//, 'orange', 'écran de l’atelier'],
    [/./, 'rouge', 'serveur du compte (connexion, base, e-mails, droits ou déploiement)'],
  ],
  socle: [
    [/^apps\/[a-z0-9-]+\/droits\.json$/, 'catalogue', 'catalogue des droits'],
    [/^apps\/[a-z0-9-]+\/app\.json$/, 'fiche', 'fiche d’app'],
    [/^apps\/[a-z0-9-]+\/collecte\.json$/, 'rouge', 'données collectées'],
    [/^commun\/kit\/themes\//, 'verte', 'thème'],
    [DOC, 'verte', 'mode d’emploi'], [/^VOIES\.md$/, 'rouge', 'règles des voies'],
    [/^test\//, 'orange', 'tests'],
    [/./, 'rouge', 'socle : touche toutes les apps'],
  ],
};
// Une ligne ajoutée dans le code d'une app qui touche à un sujet sensible fait passer l'app au rouge.
const SENSIBLE = [
  [/auth-with-otp|request-otp|\/api\/collections\/|authorization/i, 'connexion'], [/\/api\/pixous|xlndr_(compte|pixous)_v1|xlndr_premium_rendu|xlndr_cadeaux_rendus/, 'droits ou compte'],
  [/stripe|revenuecat|paypal|purchases\./i, 'paiement'], [/\/api\/donnees|sendBeacon|XMLHttpRequest|WebSocket|new Image\(\)\.src|geolocation|getUserMedia|PushManager|Notification\.requestPermission/, 'envoi ou collecte de données'],
  [/fetch\(\s*[`"']https?:/, 'appel vers l’extérieur'], [/<script[^>]+src=["']https?:/i, 'script venu d’ailleurs'],
  [/BEGIN [A-Z ]*PRIVATE KEY|\bsk_live_|AGE-SECRET-KEY-|\bxkeysib-/, 'secret'],
];
const v = s => String(s).split('.').map(Number), apres = (a, b) => { const x = v(a), y = v(b); for (let i = 0; i < 3; i++) if ((x[i] || 0) !== (y[i] || 0)) return (x[i] || 0) > (y[i] || 0); return false; };
/** Un catalogue qui ajoute est vert. Retirer, fermer au premium ou repousser une date de sortie peut faire perdre un droit : rouge. */
function catalogue(avant, neuf) {
  let a, n; try { n = JSON.parse(neuf); if (!Array.isArray(n.avantages)) throw 0; } catch (_) { return ['rouge', 'catalogue supprimé ou illisible']; }
  if (avant === null) return ['orange', 'premier catalogue de cette app'];
  try { a = JSON.parse(avant); } catch (_) { return ['orange', 'l’ancien catalogue était illisible']; }
  if (a.app !== n.app) return ['rouge', 'le catalogue change d’app'];
  const m = Object.fromEntries(n.avantages.map(x => [x.objet, x]));
  for (const x of a.avantages) {
    const y = m[x.objet];
    if (!y) return ['rouge', x.objet + ' est retiré'];
    if (x.premium && !y.premium) return ['rouge', x.objet + ' sort du premium'];
    if (apres(y.depuis, x.depuis)) return ['rouge', x.objet + ' : date de sortie repoussée'];
  }
  return ['verte', 'catalogue : rien n’est retiré'];
}
function fiche(avant, neuf) {
  let a, n; try { n = JSON.parse(neuf); } catch (_) { return ['rouge', 'fiche supprimée ou illisible']; }
  if (avant === null) return ['orange', 'nouvelle app qui hérite du socle'];
  try { a = JSON.parse(avant); } catch (_) { return ['orange', 'l’ancienne fiche était illisible']; }
  if (JSON.stringify(a.exceptions || []) !== JSON.stringify(n.exceptions || [])) return ['rouge', 'une exception au socle change'];
  if (JSON.stringify(a.origines || []) !== JSON.stringify(n.origines || [])) return ['rouge', 'une adresse autorisée sur le serveur change'];
  return ['orange', 'fiche d’app'];
}
/** changements : [{ fichier, avant, apres, ajouts }] ; avant ou apres = null si le fichier n'existait pas ou n'existe plus. */
function classer(type, changements) {
  const raisons = changements.map(c => {
    const r = REGLES[type].find(x => x[0].test(c.fichier)); let voie = r ? r[1] : 'orange', dit = r ? r[2] : 'fichier inconnu';
    if (voie === 'catalogue') [voie, dit] = catalogue(c.avant, c.apres); else if (voie === 'fiche') [voie, dit] = fiche(c.avant, c.apres);
    if (type === 'app' && voie !== 'rouge' && !/^test\//.test(c.fichier) && !DOC.test(c.fichier)) { const s = SENSIBLE.find(x => x[0].test(c.ajouts || '')); if (s) { voie = 'rouge'; dit = 'touche à : ' + s[1]; } }
    return { fichier: c.fichier, voie, dit };
  });
  return { voie: raisons.reduce((m, r) => RANG[r.voie] > RANG[m] ? r.voie : m, 'verte'), raisons };
}
function lireGit(base) {
  const git = (...a) => execFileSync('git', ['-c', 'core.quotePath=false', ...a], { encoding: 'utf8', maxBuffer: 1 << 28, stdio: ['ignore', 'pipe', 'ignore'] });
  const pied = git('merge-base', base, 'HEAD').trim(), voir = (r, f) => { try { return git('show', r + ':' + f); } catch (_) { return null; } };
  return git('diff', '--name-only', '--no-renames', '-z', pied, 'HEAD').split('\0').filter(Boolean).map(f => ({ fichier: f, avant: voir(pied, f), apres: voir('HEAD', f),
    ajouts: git('diff', '--no-renames', '-U0', pied, 'HEAD', '--', f).split('\n').filter(l => l[0] === '+' && !l.startsWith('+++')).join('\n') }));
}
const SUITE = {
  verte: 'Tests verts suffisent, puis le « oui » du pilote (au début : ce oui pourra être levé quand la voie aura fait ses preuves).',
  orange: 'Tests verts et revue par un autre agent. Le pilote n’est pas sollicité si l’app est déjà en ligne et que rien de sensible ne change.',
  rouge: 'Tests verts, revue par un autre agent, puis accord du pilote avec 2 ou 3 points à vérifier.',
};
if (require.main === module) {
  const opt = n => { const i = process.argv.indexOf(n); return i < 0 ? null : process.argv[i + 1]; };
  const type = opt('--type') || (fs.existsSync('app/pb_hooks') ? 'compte' : fs.existsSync('socle.json') ? 'socle' : 'app');
  if (!REGLES[type]) { console.error('type inconnu : ' + type); process.exit(2); }
  const r = classer(type, lireGit(opt('--base') || 'origin/main'));
  if (process.argv.includes('--json')) console.log(JSON.stringify(r));
  else {
    const utiles = r.raisons.filter(x => x.voie === r.voie), groupes = {}; utiles.forEach(x => (groupes[x.dit] = groupes[x.dit] || []).push(x.fichier));
    const texte = `${SIGNE[r.voie]} Voie ${r.voie} (${r.raisons.length} fichier(s) changé(s))\n\n` + Object.entries(groupes).map(([d, f]) => `- ${d} : ${f.slice(0, 5).join(', ')}${f.length > 5 ? ` et ${f.length - 5} autre(s)` : ''}`).join('\n') + '\n\n' + SUITE[r.voie] + '\n';
    console.log(texte); if (process.env.GITHUB_STEP_SUMMARY) fs.appendFileSync(process.env.GITHUB_STEP_SUMMARY, texte);
  }
}
module.exports = { classer, catalogue, fiche };
