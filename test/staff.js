// Trajectoire du bâton de Rotin pendant un coup, en unités du jeu : main, pointe, angle et longueur vus de profil.
// node test/staff.js <coup[:air]> [pas]      (ou : node test/staff.js @<animation> <début> <fin> [pas])
const { chromium } = require('playwright');
const path = require('path');
const ARG = process.argv[2] || 'jab';
(async () => {
  const browser = await chromium.launch(); const page = await browser.newPage();
  const errors = []; page.on('pageerror', e => errors.push(e.message));
  await page.goto('file://' + path.resolve(__dirname, '../index.html')); await page.waitForTimeout(300);
  await page.evaluate(() => { window.__dbg.g3model('pantin'); }); await page.waitForTimeout(900);
  const rows = await page.evaluate(({ arg, argv }) => {
    const D = window.__dbg, m = D.g3model('pantin'), out = [];
    const g = new D.Game({ stage: 'socle', stocks: 3, time: 0, players: [{ char: 'rotin', kind: 'human' }, { char: 'kael', kind: 'cpu' }] }); g.intro = 0; g.fighters[1].x = 5000;
    const f = g.fighters[0], cv = document.createElement('canvas'); cv.width = 400; cv.height = 400; const ctx = cv.getContext('2d'); D.View.g3d = true;
    const base = { x: 0, y: 0, vx: 0, vy: 0, lvx: 0, lvy: 0, facing: 1, grounded: true, state: 'ground', gm: 'stand', move: null, t: 0, crouch: false, tumble: false, flash: 0, charge: 0, fxJ: 0 };
    const line = (label) => {
      ctx.save(); ctx.translate(200, 300); D.drawFighter(ctx, f, g, { noTag: true }); ctx.restore();
      const G = D.PAN.G, h = D.panAt(m, G, 0), t = D.panAt(m, G, D.PAN.staff[1]), b = D.panAt(m, G, D.PAN.staff[0]), R = v => String(Math.round(v)).padStart(4);
      const a = Math.atan2(t[1] - h[1], t[0] - h[0]) * 180 / Math.PI, len = Math.hypot(t[0] - h[0], t[1] - h[1]);
      const hp = D.g3jointAt(m, 'hips', G), hd = D.g3jointAt(m, 'head', G);
      out.push(label.padEnd(12) + ' bassin' + R(hp[0]) + ',' + R(hp[1]) + ' tête' + R(hd[0]) + ',' + R(hd[1]) + ' main' + R(h[0]) + ',' + R(h[1]) + '  pointe' + R(t[0]) + ',' + R(t[1]) + ' (prof.' + R(t[2]) + ')  talon' + R(b[0]) + ',' + R(b[1]) + '  angle' + R(a) + '°  long.' + R(len));
    };
    if (arg[0] === '@') {
      const clip = arg.slice(1), a0 = +argv[0], a1 = +argv[1], st = +argv[2] || 1;
      for (let fi = a0; fi <= a1 + 1e-6; fi += st) { Object.assign(f, base); f.dbgAnim = { clip, f: fi, yaw: 1.2, key: 'd' }; g.frame += 9; line(fi.toFixed(1)); }
    } else {
      const [name, air] = arg.split(':'), mv = f.ch.moves[name], st = +argv[0] || 1;
      for (let t = 0; t <= mv.total; t += st) {
        Object.assign(f, base, { state: 'attack', move: mv, mt: t, t, grounded: !(mv.air || air) }); g.frame += 9;
        const act = mv.parts.map((p, i) => (t >= p.s && t <= p.e ? '*' + (i + 1) : '')).join('');
        line(String(t).padStart(3) + ' ' + act);
      }
    }
    return out;
  }, { arg: ARG, argv: process.argv.slice(3) });
  console.log(rows.join('\n')); if (errors.length) console.log(errors.join('\n')); await browser.close();
})();
