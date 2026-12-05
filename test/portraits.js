// Portraits de tous les combattants (tenue classique et alternative), tels que les menus les dessinent.  node test/portraits.js <dossier>
const { chromium } = require('playwright');
const path = require('path');
const OUT = process.argv[2] || '.';
(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1600, height: 640 }, deviceScaleFactor: 1 });
  const errors = []; page.on('pageerror', e => errors.push(e.message + '\n' + e.stack));
  await page.goto('file://' + path.resolve(__dirname, '../index.html')); await page.waitForTimeout(300);
  await page.evaluate(() => { for (const k of ['brute', 'blade', 'ape', 'gorilla', 'robot', 'pantin']) window.__dbg.g3model(k); }); await page.waitForTimeout(1200);
  const url = await page.evaluate(() => {
    const D = window.__dbg, cv = document.createElement('canvas'); cv.width = 1600; cv.height = 640;
    const ctx = cv.getContext('2d'); ctx.fillStyle = '#231a3a'; ctx.fillRect(0, 0, 1600, 640); D.View.g3d = true;
    D.CHAR_IDS.forEach((id, i) => { for (const alt of [0, 1]) { D.drawPortrait(ctx, D.CHARS[id], alt, 70 + i * 145, 280 + alt * 310, 230); } ctx.fillStyle = '#fff'; ctx.font = '16px sans-serif'; ctx.textAlign = 'center'; ctx.fillText(D.CHARS[id].name, 70 + i * 145, 24); });
    return cv.toDataURL('image/png');
  });
  require('fs').writeFileSync(path.join(OUT, 'portraits.png'), Buffer.from(url.split(',')[1], 'base64'));
  console.log('erreurs', errors.length ? errors.join('\n') : 'aucune'); await browser.close();
})();
