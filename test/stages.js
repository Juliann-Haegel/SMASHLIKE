// Capture de chaque terrain (combat figé) pour juger les décors.
const { chromium } = require('playwright');
const path = require('path');
const OUT = process.argv[2] || '.';
(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 844, height: 390 }, deviceScaleFactor: 1 });
  const errors = []; page.on('pageerror', e => errors.push(e.message + '\n' + e.stack));
  for (const st of ['socle', 'paliers', 'jumelles', 'navette', 'balcon']) {
    await page.goto('file://' + path.resolve(__dirname, '../index.html')); await page.waitForTimeout(400);
    await page.evaluate(({ st }) => { const A = window.__app; A.cfg.p1 = 'kael'; A.cfg.p2 = 'braise'; A.cfg.stage = st; A.cfg.opp = 'cpu'; A.screen = 'setup'; }, { st });
    await page.waitForTimeout(200); await page.keyboard.down('Escape'); await page.waitForTimeout(90); await page.keyboard.up('Escape'); await page.waitForTimeout(300);
    await page.evaluate(() => { const g = window.__app.game; g.intro = 0; g.fighters[1].kind = 'human'; window.__app.ais[1] = null; });
    await page.waitForTimeout(700); await page.screenshot({ path: path.join(OUT, `stage-${st}.png`) });
  }
  console.log('erreurs', errors.length ? errors.join('\n') : 'aucune');
  await browser.close();
})();
