// Écrans : préparation (tenues), réglage des commandes (réattribution), aide.
const { chromium } = require('playwright');
const path = require('path');
const OUT = process.argv[2] || '.';
(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 844, height: 390 }, deviceScaleFactor: 2, hasTouch: true });
  const errors = []; page.on('pageerror', e => errors.push(e.message + '\n' + e.stack));
  await page.addInitScript(() => {
    const pad = { id: 'Manette simulée', index: 0, connected: true, mapping: 'standard', axes: [0, 0, 0, 0], buttons: Array.from({ length: 17 }, () => ({ pressed: false, value: 0 })), timestamp: 0 };
    window.__pad = pad; navigator.getGamepads = () => [pad];
    window.__press = (i, v) => { pad.buttons[i] = { pressed: v, value: v ? 1 : 0 }; };
  });
  await page.goto('file://' + path.resolve(__dirname, '../index.html'));
  const shot = n => page.screenshot({ path: path.join(OUT, n + '.png') });
  const tap = async (i, ms = 90) => { await page.evaluate(i => window.__press(i, true), i); await page.waitForTimeout(ms); await page.evaluate(i => window.__press(i, false), i); await page.waitForTimeout(ms); };
  await page.waitForTimeout(1200); await tap(0); await page.waitForTimeout(300);
  await page.evaluate(() => { const A = window.__app; A.cfg.p1 = 'brak'; A.cfg.p2 = 'kael'; A.cfg.skin1 = 2; A.cfg.skin2 = 1; });
  await page.waitForTimeout(200); await shot('m1-preparation');
  await page.evaluate(() => window.__dbg.openControls('setup'));
  await page.waitForTimeout(250); await shot('m2-commandes');
  const before = await page.evaluate(() => JSON.stringify(window.__app.cfg.map));
  await tap(0); await page.waitForTimeout(150); await shot('m3-capture');
  await tap(3); await page.waitForTimeout(200); await shot('m4-apres');
  const after = await page.evaluate(() => JSON.stringify(window.__app.cfg.map));
  console.log('avant', before); console.log('après', after);
  console.log('erreurs', errors.length ? errors.join('\n') : 'aucune');
  await browser.close();
})();
