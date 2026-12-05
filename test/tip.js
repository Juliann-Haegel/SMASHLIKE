// Trajectoire d'une arme ou d'un membre pendant un coup, en unités du jeu (x vers l'avant, y vers le haut), pour caler les zones de frappe.
// node test/tip.js <perso> <coup[:air]> [pas]        ou : node test/tip.js <perso> @<animation> <début> <fin> [pas]
// OS=os1,os2 : os suivis (par défaut la main droite et son accessoire). Pour chaque os : l'articulation, puis le sommet du maillage le plus éloigné qui lui est attaché.
const { chromium } = require('playwright');
const path = require('path');
const ID = process.argv[2], ARG = process.argv[3] || 'jab';
(async () => {
  const browser = await chromium.launch(); const page = await browser.newPage();
  const errors = []; page.on('pageerror', e => errors.push(e.message));
  await page.goto('file://' + path.resolve(__dirname, '../index.html')); await page.waitForTimeout(300);
  await page.evaluate(() => { for (const k of Object.keys(window.__dbg.MODELS)) window.__dbg.g3model(k); }); await page.waitForTimeout(1200);
  const rows = await page.evaluate(({ id, arg, argv, bonesArg }) => {
    const D = window.__dbg, kind = D.CHARS[id].look.kind, O = D.CLIPCHAR[kind] || D.PAN, m = D.g3model(O.model || 'pantin'), out = [];
    const bones = (bonesArg || (m.id['handslot.r'] !== undefined ? 'handslot.r' : 'hand_r')).split(',');
    const far = bones.map(b => { const j = m.id[b]; let best = -1, bd = -1; for (let i = 0; i < m.nv; i++) { if (m.jn[i * 4] !== j || m.wt[i * 4] < 0.9) continue; const d = Math.hypot(m.pos[i * 3] - m.bind[j * 3], m.pos[i * 3 + 1] - m.bind[j * 3 + 1], m.pos[i * 3 + 2] - m.bind[j * 3 + 2]); if (d > bd) { bd = d; best = i; } } return best; });
    const g = new D.Game({ stage: 'socle', stocks: 3, time: 0, players: [{ char: id, kind: 'human' }, { char: 'kael', kind: 'cpu' }] }); g.intro = 0; g.fighters[1].x = 5000;
    const f = g.fighters[0], cv = document.createElement('canvas'); cv.width = 400; cv.height = 400; const ctx = cv.getContext('2d'); D.View.g3d = true;
    const base = { x: 0, y: 0, vx: 0, vy: 0, lvx: 0, lvy: 0, facing: 1, grounded: true, state: 'ground', gm: 'stand', move: null, t: 0, crouch: false, tumble: false, flash: 0, charge: 0, fxJ: 0 };
    const R = v => String(Math.round(v)).padStart(4);
    const line = (label) => {
      ctx.save(); ctx.translate(200, 300); D.drawFighter(ctx, f, g, { noTag: true }); ctx.restore();
      const G = O.G, P = f.P || {}, hp = D.g3jointAt(m, O.hips, G); let s = label.padEnd(10) + ' bassin' + R(hp[0]) + ',' + R(hp[1]);
      bones.forEach((b, i) => { const p = D.g3jointAt(m, b, G), v = far[i]; s += '  ' + b + R(p[0]) + ',' + R(p[1]); if (v >= 0) { const x = m.out[v * 6], y = m.out[v * 6 + 1]; s += ' bout' + R(x) + ',' + R(y) + ' (angle' + R(Math.atan2(y - p[1], x - p[0]) * 180 / Math.PI) + '° long.' + R(Math.hypot(x - p[0], y - p[1])) + ')'; } });
      let lo = 1e9, hi = -1e9, fx = -1e9, bx = 1e9; for (let i = 0; i < m.nv; i++) { const x = m.out[i * 6], y = m.out[i * 6 + 1]; if (y < lo) lo = y; if (y > hi) hi = y; if (x > fx) fx = x; if (x < bx) bx = x; }
      out.push(s + '  | corps x' + R(bx) + '..' + R(fx) + ' y' + R(lo) + '..' + R(hi));
    };
    if (arg[0] === '@') {
      const clip = arg.slice(1), a0 = +argv[0], a1 = +argv[1], st = +argv[2] || 1;
      for (let fi = a0; fi <= a1 + 1e-6; fi += st) { Object.assign(f, base); f.dbgAnim = { clip, f: fi, yaw: 1.2, key: 'd' }; g.frame += 9; line(fi.toFixed(1)); }
    } else {
      const [name, air] = arg.split(':'), mv = f.ch.moves[name], st = +argv[0] || 1;
      for (let t = 0; t <= mv.total; t += st) {
        Object.assign(f, base, { state: 'attack', move: mv, mt: t, t, grounded: !(mv.air || air) }); g.frame += 9;
        line(String(t).padStart(3) + ' ' + mv.parts.map((p, i) => (t >= p.s && t <= p.e ? '*' + (i + 1) : '')).join(''));
      }
    }
    return out;
  }, { id: ID, arg: ARG, argv: process.argv.slice(4), bonesArg: process.env.OS });
  console.log(rows.join('\n')); if (errors.length) console.log(errors.join('\n')); await browser.close();
})();
