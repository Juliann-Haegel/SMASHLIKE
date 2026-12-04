// Captures des coups propres à chaque personnage, en jeu réel (entrées scriptées, arrêt sur image).
const { chromium } = require('playwright');
const path = require('path');
const OUT = process.argv[2] || '.';
// scène : [nom, perso, adversaire, préparation(g), entrées(i) pour J1, entrées(i) pour J2, images à capturer]
const SCENES = [
  ['kael-estoc', 'kael', 'tonk', g => { g.fighters[0].x = -60; g.fighters[1].x = 60; }, i => ({ special: i < 70 ? 1 : 0 }), i => ({ shield: i > 40 ? 1 : 0 }), [50, 80, 84]],
  ['kael-pointe', 'kael', 'tonk', g => { g.fighters[0].x = -60; g.fighters[1].x = 58; }, i => ({ attack: i < 2 ? 1 : 0, lx: i < 2 ? 0.6 : 0 }), null, [12]],
  ['tonk-etau', 'tonk', 'kael', g => { g.fighters[0].x = -110; g.fighters[1].x = 40; }, i => ({ special: i < 2 ? 1 : 0, lx: i < 2 ? 1 : 0 }), i => ({ shield: 1 }), [16, 26, 34, 44]],
  ['vif-piege', 'vif', 'kael', g => { g.fighters[0].x = -150; g.fighters[1].x = 160; }, i => ({ special: i < 2 ? 1 : 0, ly: i < 2 ? 1 : 0 }), i => ({ lx: i > 50 ? -0.9 : 0 }), [18, 50, 72, 78]],
  ['nova-orbe', 'nova', 'kael', g => { g.fighters[0].x = -200; g.fighters[1].x = 60; }, i => ({ special: i < 2 || (i > 52 && i < 55) ? 1 : 0 }), null, [40, 56, 59]],
  ['nova-puits', 'nova', 'kael', g => { g.fighters[0].x = -120; g.fighters[1].x = 120; }, i => ({ special: i < 2 ? 1 : 0, ly: i < 2 ? 1 : 0 }), null, [20, 36, 45]],
  ['braise-chaleur', 'braise', 'tonk', g => { g.fighters[0].x = -40; g.fighters[1].x = 50; g.fighters[0].heat = 70; }, i => ({ special: i < 2 || (i > 60 && i < 63) ? 1 : 0, ly: i < 2 || (i > 60 && i < 63) ? 1 : 0 }), null, [30, 58, 84, 90]],
  ['plume-vol', 'plume', 'kael', g => { const f = g.fighters[0]; f.x = -520; f.y = -260; f.grounded = false; f.plat = null; f.state = 'air'; f.jumps = 0; g.fighters[1].x = 100; }, i => ({ jump: 1, lx: 1 }), null, [30, 60]],
  ['plume-vent', 'plume', 'kael', g => { g.fighters[0].x = 250; const v = g.fighters[1]; v.x = 470; v.y = -40; v.grounded = false; v.plat = null; v.state = 'air'; v.jumps = 0; }, i => ({ special: i < 2 ? 1 : 0 }), null, [14, 22, 34]],
  ['dessous', 'kael', 'tonk', g => { const f = g.fighters[0]; f.x = -250; f.y = 250; f.grounded = false; f.plat = null; f.state = 'air'; f.jumps = 1; g.fighters[1].x = 200; }, i => ({ jump: i < 10 ? 1 : 0, special: i > 22 && i < 25 ? 1 : 0, ly: i > 22 && i < 36 ? -1 : 0 }), null, [8, 30, 40]],
  ['provocations', 'brute', 'x', g => {}, i => ({ taunt: i < 2 ? 1 : 0 }), i => ({ taunt: i < 2 ? 1 : 0 }), [30]],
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
