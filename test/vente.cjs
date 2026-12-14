// Tests de la vente (coupée par défaut). Usage : node test/vente.cjs (serveur sur :8080, ex. npx http-server www -p 8080)
const assert = require('assert');
const V = require('../www/vente.js');
// 1. Logique pure
assert.strictEqual(V.VENTE.active, false, 'la vente doit être livrée COUPÉE (mode mesure jusqu au SIREN)');
assert.ok(V.lienValide('https://buy.stripe.com/test_abc', 'test'));
assert.ok(!V.lienValide('https://buy.stripe.com/abc', 'test'));
assert.ok(V.lienValide('https://buy.stripe.com/abc', 'reel'));
assert.ok(!V.lienValide('https://evil.example/test_abc', 'test'));
assert.ok(!V.lienValide('http://buy.stripe.com/test_abc', 'test'));
const cfg = { active: true, mode: 'test', liens: { pack: 'https://buy.stripe.com/test_p', prem: 'https://buy.stripe.com/test_q' } };
assert.ok(V.ventePossible('prem', false, cfg));
assert.ok(!V.ventePossible('prem', true, cfg), 'jamais de Stripe dans l app Android');
assert.ok(!V.ventePossible('prem', false, { ...cfg, active: false }));
assert.ok(V.lienPaiement('pack', 'Soirée épicée', cfg).includes('client_reference_id=pack-soiree-epicee'));
assert.strictEqual(V.lireRetour('?achat=ok&offre=prem&session_id=cs_test_ABC', null).offre, 'prem');
assert.strictEqual(V.lireRetour('?achat=ok&offre=prem&session_id=bidon', null), null);
assert.strictEqual(V.lireRetour('?achat=ok&offre=pack&session_id=cs_test_A', null), null, 'pack sans achat en cours');
const st = {};
assert.ok(V.enregistrer(st, { offre: 'pack', pack: 'Hot', session: 'cs_test_1' }));
assert.ok(!V.enregistrer(st, { offre: 'pack', pack: 'Hot', session: 'cs_test_1' }), 'session comptée une fois');
assert.ok(V.possede(st, 'Hot') && !V.possede(st, 'Autre') && !V.possede(st));
console.log('Logique vente OK');
// 2. Navigateur : coupée = fausse porte inchangée ; allumée = case obligatoire avant paiement ; retour = déblocage
const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 390, height: 844 } });
  const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.route('https://buy.stripe.com/**', r => r.fulfill({ status: 200, body: 'stripe' }));
  await p.goto('http://localhost:8080/'); await p.waitForTimeout(400);
  await p.evaluate(() => paywall('boutique'));
  await p.click('[data-o="prem"]');
  assert.ok((await p.textContent('#mBox')).includes("L'achat n'existe pas encore"), 'coupée : fausse porte attendue');
  await p.evaluate(() => { closeModal(); Object.assign(PQVente.VENTE, { active: true, mode: 'test', liens: { pack: 'https://buy.stripe.com/test_p', prem: 'https://buy.stripe.com/test_q' } }); paywall('boutique'); });
  await p.click('[data-o="prem"]');
  const txt = await p.textContent('#mBox');
  assert.ok(txt.includes('L. 233-3 du CIBS') && txt.includes('MODE TEST'), 'mention TVA et mode test');
  assert.ok(await p.isDisabled('#payer'), 'payer bloqué sans la case');
  await p.check('#renonce'); assert.ok(!(await p.isDisabled('#payer')));
  await Promise.all([p.waitForURL(/buy\.stripe\.com/), p.click('#payer')]);
  assert.ok(p.url().startsWith('https://buy.stripe.com/test_q?client_reference_id=prem'));
  await p.goto('http://localhost:8080/?achat=ok&offre=prem&session_id=cs_test_XYZ'); await p.waitForTimeout(400);
  assert.ok((await p.textContent('#mBox')).includes('Premium à vie débloqué'));
  assert.strictEqual(new URL(p.url()).search, '', 'adresse nettoyée');
  assert.ok(await p.evaluate(() => PQVente.possede(st, 'nimporte')), 'premium enregistré');
  await p.screenshot({ path: '/tmp/pq-vente.png' });
  await b.close();
  if (errs.length) { console.error(errs.join('\n')); process.exit(1); }
  console.log('Parcours vente OK (coupée, case de renonciation, lien Stripe test, retour)');
})().catch(e => { console.error(e); process.exit(1); });
