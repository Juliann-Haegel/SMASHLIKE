// node tools/vignettes.js — rend la vignette (buste, tenue classique, volume 3D) de chaque combattant et écrit src/thumbs.js.
// La grille de choix les affiche telles quelles : aucun modèle 3D n'est chargé pour elle.
// À relancer après un nouveau personnage ou un changement de modèle :  node build.js && node tools/vignettes.js && node build.js
const { chromium } = require('playwright');
const fs = require('fs'), path = require('path');
const TW = 160, TH = 120, COLS = 5;
const FRAC = { zig: 0.42, nova: 0.5, kael: 0.54, ortie: 0.85, tibur: 0.8, yoru: 0.8 };      // part de la hauteur montrée (0.66 par défaut) : plus petit = cadré plus serré sur la tête
(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 900, height: 500 }, deviceScaleFactor: 1 });
  const errors = []; page.on('pageerror', e => errors.push(e.message));
  await page.goto('file://' + path.resolve(__dirname, '../index.html')); await page.waitForTimeout(500);
  // tous les modèles demandés d'avance, puis on attend qu'ils soient prêts
  const kinds = await page.evaluate(() => { const D = window.__dbg; D.View.g3d = true; D.View.lit = true; return D.CHAR_IDS.map(id => D.CHARS[id].look.kind).filter(k => D.MODELS[k]); });
  for (const k of kinds) await page.waitForFunction(k => !!window.__dbg.g3model(k), k, { timeout: 30000 });
  await page.waitForTimeout(800);
  const res = await page.evaluate(({ TW, TH, COLS, FRAC }) => {
    const D = window.__dbg, ids = D.CHAR_IDS, rows = Math.ceil(ids.length / COLS), sheet = document.createElement('canvas'); sheet.width = TW * COLS; sheet.height = TH * rows;
    const sx = sheet.getContext('2d'); sx.imageSmoothingQuality = 'high'; const log = [];
    ids.forEach((id, i) => {
      const ch = D.CHARS[id], S = 2, cw = 620, chh = 520, cv = document.createElement('canvas'); cv.width = cw * S; cv.height = chh * S;
      const x = cv.getContext('2d'); x.scale(S, S); D.View.g3d = true; D.View.lit = true;
      D.drawPortrait(x, ch, 0, cw / 2, chh - 90, 230 * ch.h / 100);
      const px = x.getImageData(0, 0, cv.width, cv.height).data, W = cv.width, H = cv.height; let x0 = W, x1 = 0, y0 = H, y1 = 0;
      for (let yy = 0; yy < H; yy += 2) for (let xx = 0; xx < W; xx += 2) if (px[(yy * W + xx) * 4 + 3] > 40) { if (xx < x0) x0 = xx; if (xx > x1) x1 = xx; if (yy < y0) y0 = yy; if (yy > y1) y1 = yy; }
      const bh = y1 - y0, wh = bh * (FRAC[id] || 0.66), ww = wh * TW / TH, top = y0 - wh * 0.05;
      let sum = 0, n = 0;                                                         // centre du buste : barycentre des pixels du haut
      for (let yy = Math.round(y0); yy < y0 + bh * 0.5; yy += 2) for (let xx = x0; xx <= x1; xx += 2) if (px[(yy * W + xx) * 4 + 3] > 40) { sum += xx; n++; }
      const cx = n ? sum / n : (x0 + x1) / 2;
      sx.drawImage(cv, cx - ww / 2, top, ww, wh, (i % COLS) * TW, Math.floor(i / COLS) * TH, TW, TH);
      log.push(id + ' ' + Math.round(bh / S));
    });
    return { ids, url: sheet.toDataURL('image/webp', 0.9), log: log.join(', ') };
  }, { TW, TH, COLS, FRAC });
  const out = `// Vignettes des combattants pour la grille de choix — fichier généré par tools/vignettes.js, ne pas modifier à la main.\nconst THUMBS = { w: ${TW}, h: ${TH}, cols: ${COLS}, ids: ${JSON.stringify(res.ids)}, src: '${res.url}' };\n`;
  fs.writeFileSync(path.resolve(__dirname, '../src/thumbs.js'), out);
  console.log(res.log); console.log('src/thumbs.js', (out.length / 1024).toFixed(0) + ' Ko', 'erreurs', errors.length ? errors.join('\n') : 'aucune');
  await browser.close();
})();
