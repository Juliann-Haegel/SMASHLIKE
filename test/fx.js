// Captures ciblées : coup fatal, nouveaux personnages en combat, bulle hors-champ.
const { chromium } = require('playwright');
const path = require('path');
const OUT = process.argv[2] || '.';
(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 844, height: 390 }, deviceScaleFactor: 2 });
  const errors = []; page.on('pageerror', e => errors.push(e.message + '\n' + e.stack));
  await page.goto('file://' + path.resolve(__dirname, '../index.html'));
  await page.waitForTimeout(400);
  await page.evaluate(() => {
    const A = window.__app, D = window.__dbg; A.cfg.p1 = 'braise'; A.cfg.p2 = 'plume'; A.cfg.stage = 'paliers'; A.cfg.opp = 'cpu';
    A.screen = 'setup';
  });
  await page.waitForTimeout(200); await page.screenshot({ path: path.join(OUT, 'fx-0-menu.png') });
  await page.keyboard.press('Escape'); await page.waitForTimeout(300);
  const setup = () => page.evaluate(() => { const A = window.__app, D = window.__dbg, g = A.game; g.intro = 0; A.ais[1] = { act: () => D.blankRaw() }; });
  await setup(); await page.waitForTimeout(200);
  // Braise : poing chargé sur Plume à fort pourcentage → coup fatal
  await page.evaluate(() => { const g = window.__app.game, [a, v] = g.fighters; a.x = 60; v.x = 132; v.pct = 140; v.stocks = 1; a.facing = 1; g.startMove(a, 'fsmash'); a.mt = 10; });
  await page.waitForTimeout(330); await page.screenshot({ path: path.join(OUT, 'fx-1-fatal.png') });
  await page.waitForTimeout(700); await page.screenshot({ path: path.join(OUT, 'fx-2-ejection.png') });
  await page.waitForTimeout(3500);
  console.log('écran', await page.evaluate(() => window.__app.screen), 'erreurs', errors.length ? errors.join('\n') : 'aucune');
  await browser.close();
})();
