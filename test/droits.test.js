// Droits en données (T-236) : le catalogue couvre l'app, et le nouveau calcul donne exactement l'ancien résultat.
const test = require('node:test'); const assert = require('node:assert');
const path = require('node:path'); const fs = require('node:fs'); const vm = require('node:vm'); const { execFileSync } = require('node:child_process');
const www = path.join(__dirname, '..', 'www'), lire = f => fs.readFileSync(path.join(www, f), 'utf8');
const html = lire('index.html'), cat = JSON.parse(lire('kit/droits.json')), APP = 'party-quest';
// Les vrais packs du jeu, lus dans la page
const CARDS = vm.runInNewContext('(' + html.slice(html.indexOf('const CARDS={') + 12, html.indexOf('\n};', html.indexOf('const CARDS={')) + 2) + ')');
const objet = (type, nom) => type + ':' + nom.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
const packs = Object.keys(CARDS).flatMap(id => Object.keys(CARDS[id].packs || {}).map(n => objet('pack', id + '-' + n)));

// Vrais modules compte et Pixous, hors ligne, avec une copie locale donnée
function app({ record, pixous, cles }) {
  const store = new Map([['xlndr_compte_v1', JSON.stringify({ token: 'x.eyJleHAiOjk5OTk5OTk5OTl9.x', record })], ['xlndr_pixous_v1', JSON.stringify({ qui: record.email, ...pixous })], ...Object.entries(cles || {})]);
  const window = { addEventListener() {} };
  const ctx = vm.createContext({ window, addEventListener() {}, navigator: { onLine: false }, document: { addEventListener() {}, getElementById: () => null }, setTimeout, clearTimeout, fetch: () => Promise.reject(new Error('hors ligne')), atob, Date,
    localStorage: { getItem: k => store.has(k) ? store.get(k) : null, setItem: (k, v) => store.set(k, String(v)), removeItem: k => store.delete(k) } });
  ctx.self = window;
  for (const f of ['xlndr-compte.js', 'kit/droits.js', 'kit/modules/droits-calcul.js', 'kit/modules/xlndr-droits.js']) vm.runInContext(lire(f), ctx);
  window.XlndrCompte.init({ app: APP, nom: 'PQ' }); window.XlndrPixous.init({ app: APP });
  return window;
}

test('chaque pack du jeu est au catalogue, compris dans le premium', () => {
  assert.ok(packs.length >= 7);
  assert.deepStrictEqual(cat.avantages.filter(a => a.objet.startsWith('pack:') && a.premium).map(a => a.objet).sort(), packs.sort());
});
test('kit/droits.js est à jour, chargé avant Pixous et gardé hors ligne', () => {
  execFileSync(process.execPath, [path.join(www, 'kit/outils/droits.js'), '--verifier']);
  const i = f => html.indexOf('src="' + f + '?v=');
  assert.ok(i('kit/droits.js') > 0 && i('kit/modules/droits-calcul.js') > 0 && i('kit/modules/xlndr-droits.js') > Math.max(i('kit/droits.js'), i('kit/modules/droits-calcul.js')));
  for (const f of ['kit/droits.js', 'kit/modules/droits-calcul.js', 'kit/modules/xlndr-droits.js']) assert.ok(lire('kit/sw-fichiers.js').includes('"' + f + '?v='), f);
});
test('aucun droit n’est décidé en dehors de pxPossede', () => {
  const l = html.split('\n').filter(x => /\bPREM\b|aAcces\(|etat\(\)\.premium/.test(x));
  assert.strictEqual(l.length, 3, 'PREM() ne sert qu’à sa définition, au libellé du bouton Compte et à la fenêtre d’achat :\n' + l.join('\n'));
});
test('ancien et nouveau calcul : zéro différence sur tous les cas (premium, version, achat, cadeau, rendu)', () => {
  let cas = 0;
  const objets = ['limite:cartes', ...packs, 'theme:pastel', 'theme:game-boy'];
  for (const premium of [false, true]) for (const v of ['', '0.0.9', '0.1.0', '0.3.3', '0.10.0']) for (const achat of [null, 'pack:qui-trash', 'theme:pastel'])
    for (const cadeau of [null, 'limite:cartes', 'pack:qui-trash', 'theme:game-boy']) for (const premRendu of [false, true]) for (const cadRendus of [false, true]) {
      const w = app({ record: { id: 'u1', email: 'a@b.fr', premium, premium_versions: v ? { [APP]: v } : {} },
        pixous: { deblocages: achat ? [{ app: APP, objet: achat }] : [], offerts: cadeau ? [{ app: APP, objet: cadeau }] : [] },
        cles: { ...(premRendu ? { xlndr_premium_rendu: 'u1' } : {}), ...(cadRendus ? { xlndr_cadeaux_rendus: 'u1' } : {}) } });
      const e = w.XlndrCompte.etat(); assert.ok(e.connecte);
      const prem = w.XlndrCompte.aAcces('0.1.0');
      for (const o of objets) {
        const ancien = (prem && !o.startsWith('theme:')) || achat === o || (cadeau === o && !e.cadeauxRendus);
        assert.strictEqual(w.XlndrPixous.possede(o), ancien, JSON.stringify({ o, premium, v, achat, cadeau, premRendu, cadRendus })); cas++;
      }
    }
  assert.ok(cas > 4000, String(cas));
});
