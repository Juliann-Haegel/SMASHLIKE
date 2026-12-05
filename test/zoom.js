// Très gros plan d'un combattant en garde sous plusieurs angles.  node test/zoom.js <dossier> <perso> [échelle]
const { chromium } = require('playwright');
const path = require('path');
const OUT = process.argv[2] || '.', ID = process.argv[3] || 'tic', SC = +process.argv[4] || 3.4;
(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1600, height: 520 }, deviceScaleFactor: 1 });
  const errors = []; page.on('pageerror', e => errors.push(e.message + '\n' + e.stack));
  await page.goto('file://' + path.resolve(__dirname, '../index.html')); await page.waitForTimeout(300);
  await page.evaluate(() => { for (const k of ['brute', 'blade', 'ape', 'gorilla', 'robot', 'pantin']) window.__dbg.g3model(k); }); await page.waitForTimeout(1200);
  const url = await page.evaluate(({ id, sc }) => {
    const D = window.__dbg, cv = document.createElement('canvas'); cv.width = 1600; cv.height = 520;
    const ctx = cv.getContext('2d'); ctx.fillStyle = '#2a3350'; ctx.fillRect(0, 0, 1600, 520); D.View.debug = false; D.View.g3d = true;
    const g = new D.Game({ stage: 'socle', stocks: 3, time: 0, players: [{ char: id, kind: 'human' }, { char: 'kael', kind: 'cpu' }] }); g.intro = 0; g.fighters[1].x = 5000;
    const f = g.fighters[0], M = f.ch.moves;
    const base = { x: 0, y: 0, vx: 0, vy: 0, lvx: 0, lvy: 0, facing: 1, grounded: true, state: 'ground', gm: 'stand', move: null, t: 0, crouch: false, tumble: false, flash: 0, charge: 0, fxJ: 0 };
    const cells = [[{}, 1.05], [{}, 0.3], [{ state: 'attack', move: M.jab, mt: 5, t: 5 }, undefined], [{ gm: 'run', x: 60 }, undefined], [{ state: 'air', grounded: false, vy: -6, y: -20 }, undefined]];
    cells.forEach(([o, yaw], i) => {
      ctx.save(); ctx.translate(160 + i * 320, 440); ctx.strokeStyle = 'rgba(255,255,255,0.3)'; ctx.beginPath(); ctx.moveTo(-150, 0); ctx.lineTo(150, 0); ctx.stroke(); ctx.scale(sc, sc);
      Object.assign(f, base, o); g.frame = 40 + i * 9; D.G3.dbgYaw = yaw; ctx.translate(-f.x, 0); D.drawFighter(ctx, f, g, { noTag: true }); ctx.restore();
    });
    D.G3.dbgYaw = undefined;
    return cv.toDataURL('image/png');
  }, { id: ID, sc: SC });
  require('fs').writeFileSync(path.join(OUT, `zoom-${ID}.png`), Buffer.from(url.split(',')[1], 'base64'));
  console.log('erreurs', errors.length ? errors.join('\n') : 'aucune'); await browser.close();
})();
