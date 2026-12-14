// Test navigateur des raccourcis d’icône. Usage : node test/raccourcis.cjs (serveur sur :8080, ex. npx http-server www -p 8080)
const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 390, height: 844 } });
  const errs = []; p.on('pageerror', e => errs.push(e.message)); p.on('console', m => m.type() === 'error' && errs.push(m.text()));
  const vis = async id => p.evaluate(i => { const e = document.getElementById(i); return !!e && getComputedStyle(e).display !== 'none' && !e.hidden; }, id);
  await p.goto('http://localhost:8080/?action=partie'); await p.waitForTimeout(600);
  console.log('0 joueur -> setup visible:', await vis('setup'), 'url:', p.url());
  await p.evaluate(() => { st.players=[newPlayer(),newPlayer()]; save(); });
  await p.goto('http://localhost:8080/?action=partie'); await p.waitForTimeout(600);
  console.log('partie -> hub:', await vis('hub'), 'title:', await vis('title'));
  await p.screenshot({ path: '/tmp/pq-hub.png' });
  await p.goto('http://localhost:8080/?action=av'); await p.waitForTimeout(600);
  console.log('av -> panel:', await vis('panel'), await p.textContent('#pTitle'));
  await p.screenshot({ path: '/tmp/pq-av.png' });
  await p.goto('http://localhost:8080/'); await p.waitForTimeout(500);
  console.log('normal -> title:', await vis('title'));
  const log = await p.evaluate(() => JSON.parse(localStorage.getItem('pq_v1')).log.filter(e => e.e === 'raccourci').length);
  console.log('log raccourci:', log, 'errs:', errs);
  await b.close();
})();
