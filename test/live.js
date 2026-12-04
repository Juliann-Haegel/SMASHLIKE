// Captures en plein combat (ordi contre ordi) pour juger le rendu en mouvement.
const { chromium } = require('playwright');
const path = require('path');
const OUT = process.argv[2] || '.';
(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 844, height: 390 }, deviceScaleFactor: 2 });
  const errors = []; page.on('pageerror', e => errors.push(e.message + '\n' + e.stack));
  await page.goto('file://' + path.resolve(__dirname, '../index.html'));
  await page.waitForTimeout(400);
  const pairs = [['kael', 'tonk', 'socle'], ['vif', 'nova', 'paliers'], ['braise', 'plume', 'jumelles']];
  for (const [a, b, st] of pairs) {
    await page.goto('file://' + path.resolve(__dirname, '../index.html')); await page.waitForTimeout(400);
    await page.evaluate(({ a, b, st }) => { const A = window.__app; A.cfg.p1 = a; A.cfg.p2 = b; A.cfg.stage = st; A.cfg.opp = 'cpu'; A.screen = 'setup'; }, { a, b, st });
    await page.waitForTimeout(200); await page.keyboard.down('Escape'); await page.waitForTimeout(90); await page.keyboard.up('Escape'); await page.waitForTimeout(300);
    await page.evaluate(() => { const A = window.__app, D = window.__dbg, g = A.game; g.intro = 0; const ai = new D.AI(9); g.fighters[0].kind = 'cpu'; A.ais[0] = ai; });
    for (let i = 0; i < 4; i++) { await page.waitForTimeout(i === 0 ? 1800 : 1300); await page.screenshot({ path: path.join(OUT, `live-${a}-${i}.png`) }); }
  }
  console.log('erreurs', errors.length ? errors.join('\n') : 'aucune');
  await browser.close();
})();
