// Zones de frappe de tous les coups d'un combattant, superposées au dessin (une case par zone, à mi-durée).  node test/hits.js <dossier> <perso> [coup…]
const { chromium } = require('playwright');
const path = require('path');
const OUT = process.argv[2] || '.', ID = process.argv[3] || 'garok', ONLY = process.argv.slice(4);
(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1600, height: 1200 }, deviceScaleFactor: 1 });
  const errors = []; page.on('pageerror', e => errors.push(e.message + '\n' + e.stack));
  await page.goto('file://' + path.resolve(__dirname, '../index.html')); await page.waitForTimeout(300);
  await page.evaluate(() => { for (const k of ['brute', 'blade', 'ape', 'gorilla', 'robot', 'pantin']) window.__dbg.g3model(k); }); await page.waitForTimeout(1200);
  const url = await page.evaluate(({ id, only }) => {
    const D = window.__dbg;
    const g = new D.Game({ stage: 'socle', stocks: 3, time: 0, players: [{ char: id, kind: 'human' }, { char: 'kael', kind: 'cpu' }] }); g.intro = 0; g.fighters[1].x = 5000;
    const f = g.fighters[0], M = f.ch.moves, cells = [];
    const base = { vx: 0, vy: 0, lvx: 0, lvy: 0, facing: 1, grounded: true, state: 'ground', gm: 'stand', move: null, t: 0, crouch: false, tumble: false, lying: false, hidden: false, flash: 0, charge: 0, fxJ: 0, frozen: false };
    for (const name of Object.keys(M)) { if (only.length && !only.includes(name)) continue; const m = M[name]; m.parts.forEach((p, i) => { if (p.fxOnly) return; for (const t of p.e - p.s >= 3 ? [p.s, p.e] : [Math.round((p.s + p.e) / 2)]) cells.push([name + (m.parts.length > 1 ? ' ' + (i + 1) : '') + ' @' + t, { state: 'attack', move: m, mt: t, t, grounded: !m.air }]); }); }
    const cols = 8, cw = 200, chh = 250, sc = 1.0, rows = Math.ceil(cells.length / cols);
    const cv = document.createElement('canvas'); cv.width = 1600; cv.height = rows * chh;
    const ctx = cv.getContext('2d'); ctx.fillStyle = '#2a3350'; ctx.fillRect(0, 0, 1600, cv.height); D.View.debug = true; D.View.g3d = true;
    cells.forEach(([label, o], i) => {
      const x = (i % cols) * cw + cw / 2 - 20, y = Math.floor(i / cols) * chh + chh * 0.8;
      ctx.save(); ctx.strokeStyle = 'rgba(255,255,255,0.25)'; ctx.beginPath(); ctx.moveTo(x - cw / 2 + 26, y); ctx.lineTo(x + cw / 2 + 14, y); ctx.stroke();
      ctx.fillStyle = '#fff'; ctx.font = '13px sans-serif'; ctx.textAlign = 'center'; ctx.fillText(label, x + 20, y + 18);
      ctx.translate(x, y); ctx.scale(sc, sc);
      Object.assign(f, base, o); g.frame = 40 + i * 7; f.x = 0; f.y = f.grounded ? 0 : -30;
      D.drawFighter(ctx, f, g, { noTag: true }); ctx.restore();
    });
    D.View.debug = false;
    return cv.toDataURL('image/png');
  }, { id: ID, only: ONLY });
  require('fs').writeFileSync(path.join(OUT, `hits-${ID}.png`), Buffer.from(url.split(',')[1], 'base64'));
  console.log('erreurs', errors.length ? errors.join('\n') : 'aucune'); await browser.close();
})();
