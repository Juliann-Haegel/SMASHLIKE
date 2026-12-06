// Icône de l'écran d'accueil (iPhone) : node tools/icone.js [perso]  →  icon-180.png et icon-512.png à la racine
const { chromium } = require('playwright'); const path = require('path'); const fs = require('fs');
(async () => {
  const browser = await chromium.launch(); const page = await browser.newPage({ viewport: { width: 844, height: 390 } });
  await page.goto('file://' + path.resolve(__dirname, '../index.html')); await page.waitForTimeout(1500);
  // premier dessin à blanc : le modèle en volume se prépare au premier usage
  await page.evaluate(id => { const D = window.__dbg, c = document.createElement('canvas'); D.View.g3d = true; D.drawPortrait(c.getContext('2d'), D.CHARS[id], 0, 50, 90, 60); }, process.argv[2] || 'zig'); await page.waitForTimeout(2500);
  for (const n of [512, 180]) {
    const url = await page.evaluate(({ n, id }) => {
      const D = window.__dbg, c = document.createElement('canvas'); c.width = c.height = n; const x = c.getContext('2d'), u = n / 512;
      const g = x.createLinearGradient(0, 0, 0, n); g.addColorStop(0, '#0d1024'); g.addColorStop(0.62, '#3a1d5c'); g.addColorStop(1, '#e11d48'); x.fillStyle = g; x.fillRect(0, 0, n, n);
      x.fillStyle = 'rgba(255,255,255,0.10)'; x.beginPath(); x.arc(n * 0.5, n * 0.46, n * 0.36, 0, 7); x.fill();
      x.fillStyle = '#1b1f33'; x.fillRect(0, n * 0.86, n, n * 0.14); x.fillStyle = '#ffd23f'; x.fillRect(0, n * 0.86, n, 8 * u);
      D.View.g3d = true; const ch = D.CHARS[id]; D.drawPortrait(x, ch, 0, n * 0.5, n * 0.865, n * 0.66 * ch.h / 100);
      return c.toDataURL('image/png');
    }, { n, id: process.argv[2] || 'zig' });
    fs.writeFileSync(path.resolve(__dirname, `../icon-${n}.png`), Buffer.from(url.split(',')[1], 'base64'));
  }
  await browser.close(); console.log('icônes écrites');
})();
