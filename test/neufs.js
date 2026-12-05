// Captures en combat des quatre combattants de la v35 : projectiles, malédiction, terrier.  node test/neufs.js <dossier>
const { chromium } = require('playwright');
const path = require('path');
const OUT = process.argv[2] || '.';
const SC = [
  ['osgar', 'mio', [[g => { const [a, v] = g.fighters; a.x = -160; v.x = 150; a.facing = 1; g.startMove(a, 'nspecial'); }, 400, 'hache'],
    [g => { const [a, v] = g.fighters; a.x = -60; v.x = 200; a.facing = 1; v.facing = -1; a.state = 'ground'; a.move = null; g.startMove(v, 'sspecial'); }, 420, 'bouclier'],
    [g => { const [a, v] = g.fighters; a.x = -60; v.x = 10; a.facing = 1; g.startMove(a, 'dspecial'); }, 300, 'tas'], [g => 0, 330, 'tas2']]],
  ['morvane', 'kael', [[g => { const [a, v] = g.fighters; a.x = -220; v.x = 180; a.facing = 1; g.startMove(a, 'dspecial'); }, 800, 'crane'],
    [g => { const [a] = g.fighters; g.startMove(a, 'nspecial'); }, 900, 'follet'],
    [g => { const [a, v] = g.fighters; v.x = a.x + 180; v.vx = 0; g.startMove(a, 'sspecial'); }, 400, 'main'], [g => 0, 900, 'maudit'],
    [g => { const [a, v] = g.fighters; v.x = a.x + 90; v.y = 0; g.startMove(a, 'fsmash'); a.mt = 8; }, 200, 'fsmash']]],
  ['zig', 'kael', [[g => { const [a, v] = g.fighters; a.x = -40; v.x = 10; a.pct = 60; a.facing = 1; g.startMove(a, 'dspecial'); }, 330, 'morsure'],
    [g => 0, 700, 'morsure2'],
    [g => { const [a, v] = g.fighters; a.x = -200; a.facing = 1; g.startMove(a, 'sspecial'); }, 300, 'glissade'],
    [g => { const [a, v] = g.fighters; a.x = -160; a.facing = 1; a.state = 'ground'; g.startMove(a, 'nspecial'); }, 420, 'crachat']]],
  ['groik', 'kael', [[g => { const [a, v] = g.fighters; a.x = -220; v.x = 200; a.facing = 1; g.startMove(a, 'nspecial'); }, 900, 'caillou'],
    [g => { const [a, v] = g.fighters; a.x = -120; v.x = 60; g.startMove(a, 'dspecial'); }, 560, 'terrier'], [g => 0, 480, 'sortie']]],
];
(async () => {
  const browser = await chromium.launch(); const errors = [];
  for (const [p1, p2, steps] of SC) {
    const page = await browser.newPage({ viewport: { width: 844, height: 390 }, deviceScaleFactor: 1 });
    page.on('pageerror', e => errors.push(p1 + ' : ' + e.message + '\n' + e.stack));
    await page.goto('file://' + path.resolve(__dirname, '../index.html')); await page.waitForTimeout(400);
    await page.evaluate(([a, b]) => { const A = window.__app; A.cfg.p1 = a; A.cfg.p2 = b; A.cfg.stage = 'socle'; A.cfg.opp = 'cpu'; A.screen = 'setup'; }, [p1, p2]);
    await page.waitForTimeout(200); await page.keyboard.press('Escape'); await page.waitForTimeout(300);
    await page.evaluate(() => { const A = window.__app, D = window.__dbg, g = A.game; g.intro = 0; A.ais[1] = { act: () => D.blankRaw() }; });
    await page.waitForTimeout(2600);
    for (const [fn, wait, name] of steps) {
      await page.evaluate('(' + fn.toString() + ')(window.__app.game)'); await page.waitForTimeout(wait);
      await page.screenshot({ path: path.join(OUT, `neufs-${p1}-${name}.png`) });
    }
    await page.close();
  }
  console.log('erreurs', errors.length ? errors.join('\n') : 'aucune'); await browser.close();
})();
