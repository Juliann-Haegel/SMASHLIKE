// node tools/vignettes.js — rend la vignette (buste, tenue classique, volume 3D) de chaque combattant et écrit src/thumbs.js.
// La grille de choix les affiche telles quelles : aucun modèle 3D n'est chargé pour elle.
// À relancer après un nouveau personnage ou un changement de modèle :  node build.js && node tools/vignettes.js && node build.js
const { chromium } = require('playwright');
const fs = require('fs'), path = require('path');
const TW = 160, TH = 120, COLS = 5;
// Cadrage par personnage : [hauteur du visage, part de la silhouette montrée], en fractions de la silhouette comptées depuis le haut (PLANCHE=fichier.png pour les lire).
// La grille ne montre que les 55 % du haut de la vignette (le bandeau du nom couvre le bas) : le visage est donc placé à 30 % du haut.
const CADRE = { kael: [0.10, 0.5], tonk: [0.21, 0.66], vif: [0.32, 0.7], nova: [0.19, 0.5], braise: [0.13, 0.55], plume: [0.22, 0.66], garok: [0.24, 0.66], brak: [0.13, 0.6],
  mio: [0.30, 0.8], tic: [0.16, 0.6], rotin: [0.24, 0.7], osgar: [0.36, 0.7], morvane: [0.38, 0.75], zig: [0.18, 0.5], groik: [0.24, 0.66], sylve: [0.26, 0.7],
  brom: [0.30, 0.72], mirel: [0.43, 0.75], aldric: [0.33, 0.72], senn: [0.17, 0.55], rivet: [0.10, 0.5], yoru: [0.26, 0.6], tibur: [0.26, 0.66], ortie: [0.36, 0.66] };
(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 900, height: 500 }, deviceScaleFactor: 1 });
  const errors = []; page.on('pageerror', e => errors.push(e.message));
  await page.goto('file://' + path.resolve(__dirname, '../index.html')); await page.waitForTimeout(500);
  // tous les modèles demandés d'avance, puis on attend qu'ils soient prêts
  const kinds = await page.evaluate(() => { const D = window.__dbg; D.View.g3d = true; D.View.lit = true; return D.CHAR_IDS.map(id => D.CHARS[id].look.kind).filter(k => D.MODELS[k]); });
  for (const k of kinds) await page.waitForFunction(k => !!window.__dbg.g3model(k), k, { timeout: 30000 });
  await page.waitForTimeout(800);
  const res = await page.evaluate(({ TW, TH, COLS, CADRE }) => {
    const D = window.__dbg, ids = D.CHAR_IDS, rows = Math.ceil(ids.length / COLS), sheet = document.createElement('canvas'); sheet.width = TW * COLS; sheet.height = TH * rows;
    const sx = sheet.getContext('2d'); sx.imageSmoothingQuality = 'high'; const log = [];
    const dbg = document.createElement('canvas'); dbg.width = 150 * 8; dbg.height = 200 * Math.ceil(ids.length / 8); const dx = dbg.getContext('2d'); dx.fillStyle = '#1e2340'; dx.fillRect(0, 0, dbg.width, dbg.height);
    ids.forEach((id, i) => {
      const ch = D.CHARS[id], S = 2, cw = 620, chh = 520, cv = document.createElement('canvas'); cv.width = cw * S; cv.height = chh * S;
      const x = cv.getContext('2d'); x.scale(S, S); D.View.g3d = true; D.View.lit = true;
      D.drawPortrait(x, ch, 0, cw / 2, chh - 90, 230 * ch.h / 100);
      const px = x.getImageData(0, 0, cv.width, cv.height).data, W = cv.width, H = cv.height; let x0 = W, x1 = 0, y0 = H, y1 = 0;
      for (let yy = 0; yy < H; yy += 2) for (let xx = 0; xx < W; xx += 2) if (px[(yy * W + xx) * 4 + 3] > 40) { if (xx < x0) x0 = xx; if (xx > x1) x1 = xx; if (yy < y0) y0 = yy; if (yy > y1) y1 = yy; }
      const [face, frac] = CADRE[id] || [0.2, 0.66], bh = y1 - y0, wh = bh * frac, ww = wh * TW / TH, top = y0 + Math.max(bh * face - wh * 0.3, -wh * 0.08);
      let sum = 0, n = 0;                                                         // centre du buste : barycentre des pixels du haut
      for (let yy = Math.round(y0); yy < y0 + bh * 0.5; yy += 2) for (let xx = x0; xx <= x1; xx += 2) if (px[(yy * W + xx) * 4 + 3] > 40) { sum += xx; n++; }
      const cx = n ? sum / n : (x0 + x1) / 2;
      sx.drawImage(cv, cx - ww / 2, top, ww, wh, (i % COLS) * TW, Math.floor(i / COLS) * TH, TW, TH);
      { const ox = (i % 8) * 150, oy = Math.floor(i / 8) * 200, k = 190 / bh; dx.drawImage(cv, x0, y0, x1 - x0, bh, ox + 75 - (x1 - x0) * k / 2, oy + 5, (x1 - x0) * k, 190);   // planche de réglage : silhouette entière, graduée tous les 10 %
        for (let q = 0; q <= 10; q++) { dx.fillStyle = q % 5 ? 'rgba(255,255,255,0.25)' : 'rgba(255,220,0,0.7)'; dx.fillRect(ox, oy + 5 + q * 19, 150, 1); } dx.fillStyle = '#fff'; dx.font = '11px sans-serif'; dx.fillText(id, ox + 3, oy + 197); }
      log.push(id + ' ' + Math.round(bh / S));
    });
    return { ids, url: sheet.toDataURL('image/webp', 0.9), log: log.join(', '), dbg: dbg.toDataURL('image/png'), png: sheet.toDataURL('image/png') };
  }, { TW, TH, COLS, CADRE });
  const out = `// Vignettes des combattants pour la grille de choix — fichier généré par tools/vignettes.js, ne pas modifier à la main.\nconst THUMBS = { w: ${TW}, h: ${TH}, cols: ${COLS}, ids: ${JSON.stringify(res.ids)}, src: '${res.url}' };\n`;
  fs.writeFileSync(path.resolve(__dirname, '../src/thumbs.js'), out);
  if (process.env.PLANCHE) { fs.writeFileSync(process.env.PLANCHE, Buffer.from(res.dbg.split(',')[1], 'base64')); fs.writeFileSync(process.env.PLANCHE.replace(/\.png$/, '') + '-vignettes.png', Buffer.from(res.png.split(',')[1], 'base64')); }   // PLANCHE=fichier.png : silhouettes graduées + vignettes, pour régler le cadrage
  console.log(res.log); console.log('src/thumbs.js', (out.length / 1024).toFixed(0) + ' Ko', 'erreurs', errors.length ? errors.join('\n') : 'aucune');
  await browser.close();
})();
