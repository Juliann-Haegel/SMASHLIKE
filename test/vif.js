// Captures en combat de Vif (v37) : piège à mâchoires, pas de l'ombre, dague boomerang, vrille.  node test/vif.js <dossier>
const { chromium } = require('playwright');
const path = require('path');
const OUT = process.argv[2] || '.';
const STEPS = [
  [g => { const [a, v] = g.fighters; a.x = -220; v.x = 220; a.facing = 1; v.facing = -1; g.startMove(a, 'dspecial'); }, 900, 'piege'],
  [g => { const [a, v] = g.fighters, p = g.projs.find(q => q.kind === 'trap'); v.x = p.x + 4; v.pct = 80; }, 260, 'pris'],
  [g => { const [a, v] = g.fighters; a.x = v.x - 125; a.facing = 1; g.startMove(a, 'sspecial'); }, 150, 'ombre1'],
  [g => 0, 250, 'ombre2'],
  [g => { const [a, v] = g.fighters; a.x = -200; a.y = 0; v.x = 160; v.y = 0; v.vx = v.lvx = v.lvy = 0; v.pct = 20; v.state = 'ground'; a.facing = 1; a.state = 'ground'; a.move = null; g.startMove(a, 'nspecial'); }, 330, 'dague'],
  [g => 0, 600, 'dague2'],
  [g => { const [a, v] = g.fighters; a.x = 40; a.y = -150; a.grounded = false; a.plat = null; a.state = 'air'; a.vy = 0; v.x = 46; v.y = 0; g.startMove(a, 'dair'); }, 200, 'vrille'],
  [g => { const [a, v] = g.fighters; a.x = -40; a.y = 0; v.x = 30; v.facing = -1; v.pct = 60; g.startMove(a, 'fsmash'); }, 330, 'fsmash'],
  [g => { const [a, v] = g.fighters; a.x = -260; a.y = 0; a.state = 'ground'; a.move = null; a.facing = 1; }, 700, 'garde'],
];
(async () => {
  const browser = await chromium.launch(); const errors = [];
  const page = await browser.newPage({ viewport: { width: 844, height: 390 }, deviceScaleFactor: 1 });
  page.on('pageerror', e => errors.push(e.message + '\n' + e.stack));
  await page.goto('file://' + path.resolve(__dirname, '../index.html')); await page.waitForTimeout(400);
  await page.evaluate(() => { const A = window.__app; A.cfg.p1 = 'vif'; A.cfg.p2 = 'kael'; A.cfg.stage = 'socle'; A.cfg.opp = 'cpu'; A.screen = 'setup'; });
  await page.waitForTimeout(200); await page.keyboard.press('Escape'); await page.waitForTimeout(300);
  await page.evaluate(() => { const A = window.__app, D = window.__dbg, g = A.game; g.intro = 0; A.ais[1] = { act: () => D.blankRaw() }; });
  await page.waitForTimeout(2600);
  for (const [fn, wait, name] of STEPS) {
    await page.evaluate('(' + fn.toString() + ')(window.__app.game)'); await page.waitForTimeout(wait);
    await page.screenshot({ path: path.join(OUT, `vif-${name}.png`) });
  }
  console.log('erreurs', errors.length ? errors.join('\n') : 'aucune'); await browser.close();
})();
