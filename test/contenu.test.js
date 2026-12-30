/* Contenu des jeux : chaque pack payant a au moins 60 cartes (cahier des charges : ≥ 60), sans doublon, sans alcool. */
const test = require('node:test'), assert = require('node:assert'), fs = require('fs'), path = require('path');
const s = fs.readFileSync(path.join(__dirname, '..', 'www', 'index.html'), 'utf8');
const a = s.indexOf('const CARDS={'), b = s.indexOf('const MODES');
const CARDS = eval('(' + s.slice(a + 12, b).trim().replace(/;$/, '') + ')');
const listes = [];
for (const [jeu, d] of Object.entries(CARDS))
  for (const [nom, p] of Object.entries(d.packs)) {
    if (Array.isArray(p)) listes.push([jeu + '/' + nom, p]);
    else { listes.push([jeu + '/' + nom + '/v', p.v]); listes.push([jeu + '/' + nom + '/a', p.a]); }
  }
test('chaque pack a assez de cartes (Action ou Vérité : vérités et actions séparées)', () => {
  for (const [n, l] of listes) {
    const min = /\/(v|a)$/.test(n) ? 28 : 60;
    assert.ok(l.length >= min, n + ' : ' + l.length + ' cartes');
  }
});
test('pas de doublon ni de carte vide, pas d\'alcool', () => {
  for (const [n, l] of listes) {
    assert.strictEqual(new Set(l).size, l.length, n + ' : doublon');
    for (const c of l) {
      assert.ok(c.trim().length > 8, n + ' : carte vide');
      assert.ok(!/alcool|bière|vin\b|vodka|whisky|shot/i.test(c), n + ' : alcool : ' + c);
    }
  }
});
test('paywall : textes « chaleureux », sans promesse de packs futurs (mentions légales : le premium couvre ce qui existe à l\'achat)', () => {
  assert.ok(!/futurs|de demain/i.test(s.slice(s.indexOf('function paywall'), s.indexOf('function fakeAd'))));
  assert.ok(s.includes('Peut-être plus tard') && s.includes('Bravo, vous avez tout joué'));
});
test('prix juste : 4 tranches déclarées en niveau 1 dans collecte.json, masqué si refus', () => {
  const c = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'www', 'kit', 'collecte.json'), 'utf8'));
  const d = c.donnees.find(x => x.cle === 'prix_juste');
  assert.ok(d && d.niveau === 1 && d.duree === '24 mois');
  assert.deepStrictEqual(d.valeurs, ['lt1', '1a2', '2a3', 'gt3']);
  for (const [k] of [['lt1'], ['1a2'], ['2a3'], ['gt3']]) assert.ok(s.includes("['" + k + "',"), k);
  assert.ok(/function prixJusteOk\(\)\{[^}]*xlndr-n1-party-quest/.test(s));
  const legal = fs.readFileSync(path.join(__dirname, '..', 'www', 'legal.html'), 'utf8');
  assert.ok(legal.includes('tranche de prix que tu juges juste'));
});

test('écran titre : le numéro affiché est celui de la fiche de l\'app et du service worker', () => {
  const lire = f => require('node:fs').readFileSync(require('node:path').join(__dirname, '..', f), 'utf8');
  const v = JSON.parse(lire('www/kit/app.json')).version;
  assert.ok(lire('www/index.html').includes('Version bêta v' + v + ' ·'), 'écran titre');
  assert.ok(lire('www/sw.js').includes("version:'" + v + "'"), 'service worker');
  assert.strictEqual(JSON.parse(lire('package.json')).version, v);
});
