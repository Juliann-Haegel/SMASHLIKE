// Pellicule d'une animation embarquée.  node test/clips.js <dossier> <perso> <animation> [lacet] [pas] [début]
const { chromium } = require('playwright');
const path = require('path');
const OUT = process.argv[2] || '.', ID = process.argv[3], CLIP = process.argv[4], YAW = process.argv[5] === undefined ? 1.05 : +process.argv[5], STEP = +process.argv[6] || 0, START = +process.argv[7] || 0, RAMP = +process.env.RAMP || 0;
(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1600, height: 900 }, deviceScaleFactor: 1 });
  const errors = []; page.on('pageerror', e => errors.push(e.message + '\n' + e.stack));
  await page.goto('file://' + path.resolve(__dirname, '../index.html'));
  await page.waitForTimeout(300);
  const kind = await page.evaluate(id => window.__dbg.CHARS[id].look.kind, ID);
  await page.evaluate(k => { window.__dbg.g3model(k); }, kind); await page.waitForTimeout(900);
  const url = await page.evaluate(({ id, clip, yaw, step, start, kind, ramp }) => {
    const D = window.__dbg, cv = document.createElement('canvas'); cv.width = 1600; cv.height = 900;
    const ctx = cv.getContext('2d'); ctx.fillStyle = '#2a3350'; ctx.fillRect(0, 0, 1600, 900);
    const g = new D.Game({ stage: 'socle', stocks: 3, time: 0, players: [{ char: id, kind: 'human' }, { char: 'kael', kind: 'cpu' }] });
    g.intro = 0; g.frame = 40; const f = g.fighters[0]; g.fighters[1].x = 5000; D.View.debug = false; D.View.g3d = true;
    const m = D.g3model(kind), n = m.an.clips[clip].n, cols = 8, rows = 3, N = cols * rows, st = step || (n - 1 - start) / (N - 1), cw = 1600 / cols, chh = 300, sc = 1.3;
    for (let i = 0; i < N; i++) {
      const fi = Math.min(n - 1, start + i * st), x = (i % cols) * cw + cw / 2, y = Math.floor(i / cols) * chh + chh * 0.84;
      ctx.save(); ctx.strokeStyle = 'rgba(255,255,255,0.25)'; ctx.beginPath(); ctx.moveTo(x - cw / 2 + 6, y); ctx.lineTo(x + cw / 2 - 6, y); ctx.stroke();
      ctx.fillStyle = '#fff'; ctx.font = '13px sans-serif'; ctx.textAlign = 'center'; ctx.fillText(clip + ' ' + fi.toFixed(1), x, y + 18);
      ctx.translate(x, y); ctx.scale(sc, sc);
      Object.assign(f, { vx: 0, vy: 0, facing: 1, grounded: true, state: 'ground', gm: 'stand', move: null, t: 0, x: 0, y: 0 }); f.dbgAnim = { clip, f: fi, yaw, ramp }; g.frame = 40 + i * 5;
      D.drawFighter(ctx, f, g, { noTag: true }); ctx.restore();
    }
    return cv.toDataURL('image/png');
  }, { id: ID, clip: CLIP, yaw: YAW, step: STEP, start: START, kind, ramp: RAMP });
  require('fs').writeFileSync(path.join(OUT, `clip-${ID}-${CLIP}.png`), Buffer.from(url.split(',')[1], 'base64'));
  console.log('erreurs', errors.length ? errors.join('\n') : 'aucune');
  await browser.close();
})();
