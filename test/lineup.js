// Tous les combattants côte à côte, à la même échelle.  node test/lineup.js <dossier> [échelle]
const { chromium } = require('playwright');
const path = require('path');
const OUT = process.argv[2] || '.', SC = +process.argv[3] || 1.25;
(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1760, height: 500 }, deviceScaleFactor: 1 });
  const errors = []; page.on('pageerror', e => errors.push(e.message));
  await page.goto('file://' + path.resolve(__dirname, '../index.html')); await page.waitForTimeout(300);
  await page.evaluate(() => { for (const k of ['brute', 'blade', 'ape', 'gorilla', 'robot', 'pantin']) window.__dbg.g3model(k); }); await page.waitForTimeout(1200);
  const url = await page.evaluate(sc => {
    const D = window.__dbg, cv = document.createElement('canvas'); cv.width = 1760; cv.height = 500;
    const ctx = cv.getContext('2d'); ctx.fillStyle = '#2a3350'; ctx.fillRect(0, 0, 1760, 500); D.View.debug = false; D.View.g3d = true;
    const ids = D.CHAR_IDS, cw = 1600 / ids.length;
    ctx.strokeStyle = 'rgba(255,255,255,0.3)'; ctx.beginPath(); ctx.moveTo(0, 420); ctx.lineTo(1600, 420); ctx.stroke();
    ids.forEach((id, i) => {
      const g = new D.Game({ stage: 'socle', stocks: 3, time: 0, players: [{ char: id, kind: 'human' }, { char: 'kael', kind: 'cpu' }] }); g.intro = 0; g.frame = 40;
      const f = g.fighters[0]; Object.assign(f, { x: 0, y: 0, facing: 1, grounded: true, state: 'ground', gm: 'stand' });
      ctx.save(); ctx.translate(cw * (i + 0.5), 420); ctx.scale(sc, sc); D.drawFighter(ctx, f, g, { noTag: true }); ctx.restore();
      ctx.fillStyle = '#fff'; ctx.font = '15px sans-serif'; ctx.textAlign = 'center'; ctx.fillText(D.CHARS[id].name, cw * (i + 0.5), 450);
    });
    return cv.toDataURL('image/png');
  }, SC);
  require('fs').writeFileSync(path.join(OUT, 'lineup.png'), Buffer.from(url.split(',')[1], 'base64'));
  console.log('erreurs', errors.length ? errors.join('\n') : 'aucune'); await browser.close();
})();
