// Captures en combat, image par image, des coups revus en v41 (Zig : gueule ; Osgar : grande hache).
//   node test/kits41.js <dossier> <zig|osgar>
// Le jeu de la page est figé : c'est ce script qui avance le combat, d'un nombre exact d'images entre deux captures.
const { chromium } = require('playwright');
const path = require('path');
const OUT = process.argv[2] || '.', ID = process.argv[3] || 'zig', CLIP = ID === 'zig' ? { x: 172, y: 16, width: 500, height: 210 } : { x: 0, y: 0, width: 844, height: 300 };
const reset = `const [a, v] = g.fighters; g.projs.length = 0; for (const f of [a, v]) { f.y = 0; f.vx = f.vy = f.lvx = f.lvy = 0; f.state = 'ground'; f.gm = 'stand'; f.move = null; f.grounded = true; f.plat = g.main; f.hitlag = 0; f.pct = 0; f.grabbed = f.grabbedBy = null; f.t = 0; f.tumble = false; f.stale = []; } a.facing = 1; v.facing = -1;`;
// [préparation, images à avancer, nom, stick du joueur pendant ces images]
const KITS = {
  zig: [
    [`a.x = -70; v.x = 0; a.pct = 60; v.pct = 40; g.startMove(a, 'nspecial');`, 5, 'la tête enfle'], [``, 5, 'gueule grande ouverte'], [``, 4, 'il happe'],
    [``, 5, 'avalé'], [``, 12, 'il mâche…'], [``, 6, ''], [``, 12, 'chaque coup de dents le soigne'],
    [``, 7, 'il se cabre'], [``, 3, 'et recrache'], [``, 6, ''], [``, 14, ''],
    [`a.x = -70; v.x = 0; a.pct = 60; v.pct = 110; g.startMove(a, 'nspecial');`, 46, 'stick en arrière…', [-1, 0]], [``, 12, '…il recrache derrière lui', [-1, 0]],
    [`a.x = -70; v.x = 200; g.startMove(a, 'nspecial');`, 14, 'dans le vide'], [``, 14, ''],
  ],
  osgar: [
    [`a.x = -260; v.x = 180; v.pct = 80; g.startMove(a, 'nspecial');`, 6, 'élan'], [``, 7, 'la hache enfle'], [``, 6, 'lancée'], [``, 12, ''], [``, 14, 'en cloche'], [``, 12, ''], [``, 4, 'touché'], [``, 12, 'éjecté'], [``, 22, ''],
  ],
};
(async () => {
  const browser = await chromium.launch(); const errors = [];
  const page = await browser.newPage({ viewport: { width: 844, height: 390 }, deviceScaleFactor: 2 });
  page.on('pageerror', e => errors.push(e.message + '\n' + e.stack));
  await page.goto('file://' + path.resolve(__dirname, '../index.html')); await page.waitForTimeout(400);
  await page.evaluate(id => { const A = window.__app; A.cfg.p1 = id; A.cfg.p2 = 'kael'; A.cfg.stage = 'socle'; A.cfg.opp = 'cpu'; A.screen = 'setup'; }, ID);
  await page.waitForTimeout(200); await page.keyboard.press('Escape'); await page.waitForTimeout(300);
  await page.evaluate(() => { const A = window.__app, g = A.game; g.intro = 0; });
  await page.waitForTimeout(2600);
  await page.evaluate(() => { const g = window.__app.game; g.__step = g.step.bind(g); g.step = () => {}; for (let i = 0; i < 120; i++) g.__step([window.__dbg.blankRaw(), window.__dbg.blankRaw()]); });   // la page n'avance plus le combat
  const shots = [];
  for (const [pre, n, name, stick] of KITS[ID]) {
    const info = await page.evaluate(([code, n, stick]) => { const g = window.__app.game, D = window.__dbg; if (code) new Function('g', code)(g);
      for (let i = 0; i < n; i++) { const r = D.blankRaw(); if (stick) { r.lx = stick[0]; r.ly = stick[1]; } g.__step([r, D.blankRaw()]); }
      const [a, v] = g.fighters; return `Zig ${a.pct.toFixed(0)} %  ·  Kael ${v.pct.toFixed(0)} %`; }, [pre ? reset + pre : '', n, stick || null]);
    await page.waitForTimeout(120);
    shots.push([name, (await page.screenshot({ clip: CLIP })).toString('base64'), info]);
  }
  const url = await page.evaluate(async ([shots, id, clip]) => {
    const cv = document.createElement('canvas'), W = clip.width * 2, H = clip.height * 2; cv.width = W * 3; cv.height = H * Math.ceil(shots.length / 3); const x = cv.getContext('2d');
    for (let i = 0; i < shots.length; i++) { const im = new Image(); im.src = 'data:image/png;base64,' + shots[i][1]; await im.decode(); const px = (i % 3) * W, py = Math.floor(i / 3) * H; x.drawImage(im, px, py);
      x.fillStyle = '#fff'; x.font = '700 26px sans-serif'; x.fillText(shots[i][0], px + 20, py + 34); if (id === 'zig') { x.font = '18px sans-serif'; x.fillText(shots[i][2], px + 20, py + 60); } }
    return cv.toDataURL('image/jpeg', 0.9);
  }, [shots, ID, CLIP]);
  require('fs').writeFileSync(path.join(OUT, `kits41-${ID}.jpg`), Buffer.from(url.split(',')[1], 'base64'));
  console.log('erreurs', errors.length ? errors.join('\n') : 'aucune'); await browser.close();
})();
