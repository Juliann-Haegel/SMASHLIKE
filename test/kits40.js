// Captures en combat des coups revus en v40 (Mio : esprit, comète, flambée ; Groïk : gourdin, caillou chargé).  node test/kits40.js <dossier> <mio|groik>
const { chromium } = require('playwright');
const path = require('path');
const OUT = process.argv[2] || '.', ID = process.argv[3] || 'mio';
const reset = `const [a, v] = g.fighters; g.projs.length = 0; for (const f of [a, v]) { f.y = 0; f.vx = f.vy = f.lvx = f.lvy = 0; f.state = 'ground'; f.move = null; f.grounded = true; f.plat = g.main; f.hitlag = 0; f.pct = 0; f.grabbed = f.grabbedBy = null; f.used = {}; } a.facing = 1; v.facing = -1;`;
const up = `a.y = -210; a.grounded = false; a.plat = null; a.state = 'air';`;
// [préparation, touches enfoncées, attente (ms), nom] — les touches restent enfoncées jusqu'à l'étape suivante
const KITS = {
  mio: [
    [`a.x = -200; v.x = 220;`, ['KeyK'], 420, 'esprit : il sort'], [``, ['KeyK', 'ArrowRight'], 700, 'stick à droite'], [``, ['KeyK', 'ArrowUp'], 330, 'stick en haut : il vire avec de l’élan'],
    [`a.x = -40; v.x = 4; v.y = -150; v.grounded = false; v.plat = null; v.state = 'air'; v.vy = -5;`, ['KeyO'], 330, 'flambée'], [``, [], 50, 'flambée 2'], [`a.x = -40; v.x = 300;`, ['KeyO'], 900, 'flambée chargée'],
    [`a.x = 0; v.x = 320; ${up}`, ['ArrowUp', 'KeyK'], 300, 'comète, rien de tenu : elle arrive d’en dessous'], [``, [], 110, 'propulsée vers le haut'], [``, [], 150, ''],
    [`a.x = -200; v.x = 320; ${up}`, ['ArrowUp', 'KeyK'], 90, ''], [``, ['ArrowRight'], 190, 'comète, stick à droite'], [``, ['ArrowRight'], 110, 'propulsée à droite'],
  ],
  groik: [
    [`a.x = -260; v.x = 300;`, [], 400, 'garde'],
    [`a.x = -200; v.x = 200;`, ['KeyK'], 900, 'caillou : charge'], [``, [], 200, 'gros caillou lancé'], [``, [], 300, 'il ricoche'],
    [`a.x = -200; v.x = 200;`, ['KeyK'], 60, ''], [``, [], 420, 'caillou sans charge'],
    [`a.x = -60; v.x = 30;`, ['KeyM'], 330, 'coup puissant'], [``, [], 70, 'coup puissant 2'],
    [`a.x = -30; v.x = 40; g.startMove(a, 'dsmash');`, [], 300, 'fauche tournante'],
    [`a.x = -30; v.x = 40; ${up} g.startMove(a, 'nair');`, [], 130, 'moulinet'], [`a.x = -30; v.x = 40; ${up} g.startMove(a, 'nair');`, [], 260, 'moulinet 2'],
    [`a.x = -60; v.x = 30; ${up} v.y = -210; v.grounded = false; v.plat = null; v.state = 'air'; g.startMove(a, 'fair');`, [], 190, 'avant, en l’air'],
    [`a.x = -10; v.x = 20; ${up} g.startMove(a, 'dair');`, [], 260, 'plongeon'],
    [`a.x = -30; v.x = 20; ${up} v.y = -300; v.grounded = false; v.plat = null; v.state = 'air'; g.startMove(a, 'uair');`, [], 130, 'haut, en l’air'],
  ],
};
(async () => {
  const browser = await chromium.launch(); const errors = [];
  const page = await browser.newPage({ viewport: { width: 844, height: 390 }, deviceScaleFactor: 1 });
  page.on('pageerror', e => errors.push(e.message + '\n' + e.stack));
  await page.goto('file://' + path.resolve(__dirname, '../index.html')); await page.waitForTimeout(400);
  await page.evaluate(id => { const A = window.__app; A.cfg.p1 = id; A.cfg.p2 = 'kael'; A.cfg.stage = 'socle'; A.cfg.opp = 'cpu'; A.screen = 'setup'; }, ID);
  await page.waitForTimeout(200); await page.keyboard.press('Escape'); await page.waitForTimeout(300);
  await page.evaluate(() => { const A = window.__app, D = window.__dbg, g = A.game; g.intro = 0; A.ais[1] = { act: () => D.blankRaw() }; });
  await page.waitForTimeout(2600);
  const shots = []; let held = [];
  for (const [pre, keys, wait, name] of KITS[ID]) {
    if (pre) await page.evaluate('(g => {' + reset + pre + '})(window.__app.game)');
    for (const k of held) if (!keys.includes(k)) await page.keyboard.up(k);
    for (const k of keys) if (!held.includes(k)) { await page.keyboard.down(k); await page.waitForTimeout(34); }
    held = keys; await page.waitForTimeout(wait);
    if (name) shots.push([name, (await page.screenshot()).toString('base64')]);
  }
  const url = await page.evaluate(async shots => {
    const cv = document.createElement('canvas'), W = 844, H = 390; cv.width = W * 3; cv.height = H * Math.ceil(shots.length / 3); const x = cv.getContext('2d');
    for (let i = 0; i < shots.length; i++) { const im = new Image(); im.src = 'data:image/png;base64,' + shots[i][1]; await im.decode(); x.drawImage(im, (i % 3) * W, Math.floor(i / 3) * H); x.fillStyle = '#fff'; x.font = '700 22px sans-serif'; x.fillText(shots[i][0], (i % 3) * W + 14, Math.floor(i / 3) * H + 380); }
    return cv.toDataURL('image/jpeg', 0.9);
  }, shots);
  require('fs').writeFileSync(path.join(OUT, `kits40-${ID}.jpg`), Buffer.from(url.split(',')[1], 'base64'));
  console.log('erreurs', errors.length ? errors.join('\n') : 'aucune'); await browser.close();
})();
