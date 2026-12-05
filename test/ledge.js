// Rebord, sol et remontée dessinés avec le coin du terrain, pour vérifier les appuis.  node test/ledge.js <dossier> <perso>
const { chromium } = require('playwright');
const path = require('path');
const OUT = process.argv[2] || '.', ID = process.argv[3] || 'garok';
(async () => {
  const browser = await chromium.launch(); const page = await browser.newPage({ viewport: { width: 1600, height: 420 } });
  const errors = []; page.on('pageerror', e => errors.push(e.message + '\n' + e.stack));
  await page.goto('file://' + path.resolve(__dirname, '../index.html')); await page.waitForTimeout(300);
  await page.evaluate(() => { for (const k of ['brute', 'blade', 'ape', 'gorilla', 'robot', 'pantin']) window.__dbg.g3model(k); }); await page.waitForTimeout(1200);
  const url = await page.evaluate(({ id }) => {
    const D = window.__dbg, cv = document.createElement('canvas'); cv.width = 1600; cv.height = 420;
    const ctx = cv.getContext('2d'); ctx.fillStyle = '#2a3350'; ctx.fillRect(0, 0, 1600, 420); D.View.debug = false; D.View.g3d = true;
    const g = new D.Game({ stage: 'socle', stocks: 3, time: 0, players: [{ char: id, kind: 'human' }, { char: 'kael', kind: 'cpu' }] }); g.intro = 0; g.fighters[1].x = 5000;
    const f = g.fighters[0], h = f.ch.h, w = f.ch.w, lx = w * 0.3 + 4, ly = h * 0.72;
    const base = { vx: 0, vy: 0, lvx: 0, lvy: 0, facing: 1, grounded: true, state: 'ground', gm: 'stand', move: null, t: 0, crouch: false, tumble: false, lying: false, flash: 0, charge: 0, fxJ: 0, ledgeSide: -1 };
    const L = o => Object.assign({ x: -lx, y: ly, grounded: false }, o), G = o => Object.assign({ x: 60, y: 0 }, o);
    const cells = [['rebord', L({ state: 'ledge' })], ['remontée 8', L({ state: 'ledgeup', t: 8 })], ['remontée 20', L({ state: 'ledgeup', t: 20 })], ['roulade 18', L({ state: 'ledgeroll', t: 18 })],
      ['au sol', G({ state: 'down', lying: true })], ['rebond', G({ state: 'downbound', t: 10, lying: true })], ['relevé 8', G({ state: 'getup', t: 8 })], ['relevé 18', G({ state: 'getup', t: 18 })], ['enterré', G({ state: 'buried', t: 5 })], ['roulade', G({ state: 'roll', t: 12, rollDir: 1 })]];
    cells.forEach(([label, o], i) => {
      ctx.save(); ctx.translate(60 + i * 158, 300); ctx.fillStyle = '#46527a'; ctx.fillRect(0, 0, 120, 60); ctx.fillStyle = '#fff'; ctx.font = '13px sans-serif'; ctx.fillText(label, 10, 80);
      Object.assign(f, base, o); g.frame = 40 + i * 9; D.drawFighter(ctx, f, g, { noTag: true }); ctx.restore();
    });
    return cv.toDataURL('image/png');
  }, { id: ID });
  require('fs').writeFileSync(path.join(OUT, `ledge-${ID}.png`), Buffer.from(url.split(',')[1], 'base64'));
  console.log('erreurs', errors.length ? errors.join('\n') : 'aucune'); await browser.close();
})();
