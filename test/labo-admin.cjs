// Test navigateur : le Labo complet est réservé au mode équipe (admin), les client·es ne voient que « Mes données ».
// Usage : node test/labo-admin.cjs (serveur sur :8080, ex. npx http-server www -p 8080)
const { chromium, devices } = require('playwright');
(async () => {
  const b = await chromium.launch();
  for (const [nom, ctxOpts] of [['iPhone SE', devices['iPhone SE']], ['Android', devices['Galaxy S8']]]) {
    const ctx = await b.newContext(ctxOpts); const p = await ctx.newPage();
    const errs = []; p.on('pageerror', e => errs.push(e.message)); p.on('console', m => m.type() === 'error' && !/Failed to load resource/.test(m.text()) && errs.push(m.text()));
    const corps = () => p.textContent('#pBody');
    await p.goto('http://localhost:8080/'); await p.waitForTimeout(400);
    if ((await p.textContent('#bLab')).trim() !== 'Données') throw new Error(nom + ' : bouton client « Données » attendu');
    await p.evaluate(() => openLab()); let t = await corps();
    if ((await p.textContent('#pTitle')) !== 'MES DONNÉES') throw new Error(nom + ' : titre MES DONNÉES attendu');
    for (const x of ['CLASSEMENT', 'MONÉTISATION', 'PORTE MYSTÈRE', 'RÉGLAGES']) if (t.includes(x)) throw new Error(nom + ' : ' + x + ' visible par un·e client·e');
    if (!t.includes('PARTAGE AVEC XLNDR LAB') || !(await p.$('#shOn')) || !(await p.$('#rst')) || !(await p.$('#exp'))) throw new Error(nom + ' : accord d\'envoi / effacement manquants');
    await p.click('#shOn'); await p.waitForTimeout(100);
    if (!(await p.$('#shOff'))) throw new Error(nom + ' : retrait de l\'accord introuvable');
    await p.click('#shOff');
    if (await p.evaluate(() => st.share) !== 'non') throw new Error(nom + ' : retrait de l\'accord non pris en compte');
    if (nom === 'iPhone SE') await p.screenshot({ path: '/tmp/pq-mes-donnees.png' });
    await p.goto('http://localhost:8080/?equipe=1'); await p.waitForTimeout(400);
    if (new URL(p.url()).search) throw new Error(nom + ' : adresse non nettoyée');
    if ((await p.textContent('#bLab')).trim() !== 'Labo') throw new Error(nom + ' : bouton Labo attendu en mode équipe');
    await p.evaluate(() => openLab()); t = await corps();
    for (const x of ['CLASSEMENT', 'MONÉTISATION', 'PORTE MYSTÈRE', 'RÉGLAGES', 'PARTAGE AVEC XLNDR LAB']) if (!t.includes(x)) throw new Error(nom + ' : ' + x + ' absent en mode équipe');
    await p.click('#sL button[data-v="20"]');
    if (await p.evaluate(() => st.freeLimit) !== 20) throw new Error(nom + ' : réglage cartes gratuites inopérant');
    if (nom === 'iPhone SE') await p.screenshot({ path: '/tmp/pq-labo-equipe.png' });
    await p.goto('http://localhost:8080/?equipe=0'); await p.waitForTimeout(400);
    if ((await p.textContent('#bLab')).trim() !== 'Données') throw new Error(nom + ' : ?equipe=0 doit rendre la vue client·e');
    await ctx.close();
    if (errs.length) { console.error(errs.join('\n')); process.exit(1); }
  }
  await b.close();
  console.log('Labo admin OK (iPhone SE + Android : vue client·e sans chiffres ni réglages, accord retirable, mode équipe complet)');
})().catch(e => { console.error(e); process.exit(1); });
