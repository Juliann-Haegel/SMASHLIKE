// Captures des coups propres à chaque personnage, en jeu réel (entrées scriptées, arrêt sur image).
const { chromium } = require('playwright');
const path = require('path');
const OUT = process.argv[2] || '.';
// scène : [nom, perso, adversaire, préparation(g), entrées(i) pour J1, entrées(i) pour J2, images à capturer]
const SCENES = [
  ['mio-eclat', 'mio', 'kael', g => { g.fighters[0].x = -160; g.fighters[1].x = 60; }, i => ({ special: i < 60 ? 1 : 0, lx: i > 3 ? 1 : 0, ly: i > 3 ? 0.3 : 0 }), null, [40, 63]],
  ['mio-comete', 'mio', 'kael', g => { const f = g.fighters[0]; f.x = -100; f.y = -160; f.grounded = false; f.plat = null; f.state = 'air'; g.fighters[1].x = 200; }, i => ({ special: i < 2 ? 1 : 0, ly: i < 2 ? -1 : (i < 30 ? 0 : (i < 42 ? 1 : 0)), lx: i > 20 && i < 30 ? -1 : (i >= 42 ? 1 : 0) }), null, [34]],
  ['mio-fair', 'mio', 'kael', g => { for (const [k, x, y] of [[0, -20, -150], [1, 26, -152]]) { const f = g.fighters[k]; f.x = x; f.y = y; f.grounded = false; f.plat = null; f.state = 'air'; } }, i => ({ attack: i < 2 ? 1 : 0, lx: i < 2 ? 1 : 0 }), null, [16]],
  ['tic-grappin', 'tic', 'kael', g => { g.fighters[0].x = -130; g.fighters[1].x = 60; }, i => ({ special: i < 2 ? 1 : 0, lx: i < 3 ? 1 : 0 }), null, [15, 24, 34]],
];
(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 844, height: 390 }, deviceScaleFactor: 1 });
  const errors = []; page.on('pageerror', e => errors.push(e.message + '\n' + e.stack));
  for (const [name, a, b, prep, in0, in1, shots] of SCENES) {
    const pairs = name === 'provocations' ? [['kael', 'tonk'], ['vif', 'nova'], ['braise', 'plume']] : [[a, b]];
    for (const [pa, pb] of pairs) {
      await page.goto('file://' + path.resolve(__dirname, '../index.html')); await page.waitForTimeout(350);
      await page.evaluate(({ pa, pb }) => { const A = window.__app; A.cfg.p1 = pa; A.cfg.p2 = pb; A.cfg.stage = 'socle'; A.cfg.opp = 'cpu'; A.screen = 'setup'; }, { pa, pb });
      await page.waitForTimeout(150); await page.keyboard.down('Escape'); await page.waitForTimeout(90); await page.keyboard.up('Escape'); await page.waitForTimeout(250);
      await page.evaluate(({ prep, in0, in1, shots }) => {
        const A = window.__app, D = window.__dbg, g = A.game; g.intro = 0; g.frame = 400; g.fighters[1].kind = 'human'; A.ais[1] = null;
        (0, eval)('(' + prep + ')')(g);
        const f0 = (0, eval)('(' + in0 + ')'), f1 = in1 ? (0, eval)('(' + in1 + ')') : null; let i = 0; A.shot = -1;
        A.script = () => { const r = [Object.assign(D.blankRaw(), f0(i)), Object.assign(D.blankRaw(), f1 ? f1(i) : {})]; if (shots.includes(i)) { A.freeze = true; A.shot = i; } i++; return r; };
      }, { prep: prep.toString(), in0: in0.toString(), in1: in1 ? in1.toString() : null, shots });
      for (const s of shots) {
        await page.waitForFunction(s => window.__app.freeze && window.__app.shot === s, s, { timeout: 8000 });
        await page.waitForTimeout(60);
        await page.screenshot({ path: path.join(OUT, `kit-${name}${pairs.length > 1 ? '-' + pa : ''}-${s}.png`) });
        await page.evaluate(() => { window.__app.freeze = false; });
      }
    }
  }
  console.log('erreurs', errors.length ? errors.join('\n') : 'aucune');
  await browser.close();
})();
