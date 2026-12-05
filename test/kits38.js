// Captures en combat des trois kits refaits en v38 (Braise, Nova, Mio).  node test/kits38.js <dossier> <perso>
const { chromium } = require('playwright');
const path = require('path');
const OUT = process.argv[2] || '.', ID = process.argv[3] || 'braise';
const reset = `const [a, v] = g.fighters; g.projs.length = 0; for (const f of [a, v]) { f.y = 0; f.vx = f.vy = f.lvx = f.lvy = 0; f.state = 'ground'; f.move = null; f.grounded = true; f.plat = g.main; f.hitlag = 0; f.grabbed = f.grabbedBy = null; } a.facing = 1; v.facing = -1; v.pct = 40;`;
const S = (pre, wait, name) => [new Function('g', reset + pre), wait, name];
const KITS = {
  braise: [
    S(`a.x = -260; v.x = 300;`, 500, 'garde'),
    S(`a.x = -40; v.x = 40; g.startMove(a, 'nspecial');`, 280, 'rafale'),
    S(`a.x = -260; v.x = 60; a.heat = 80; g.startMove(a, 'sspecial');`, 330, 'crochet-fusee'),
    S(`a.x = -120; v.x = 10; a.heat = 90; g.startMove(a, 'dspecial');`, 450, 'souffle'),
    S(`a.x = -40; v.x = 50; a.heat = 0; g.startMove(a, 'deflag');`, 420, 'deflagration'),
    S(`a.x = -40; v.x = 46; g.startMove(a, 'dsmash');`, 330, 'pilon'),
    S(`a.x = -40; v.x = 60; g.startMove(a, 'fsmash');`, 400, 'direct'),
    S(`a.x = -40; v.x = 0; v.y = -120; v.grounded = false; v.plat = null; v.state = 'air'; g.startMove(a, 'uspecial');`, 200, 'poing-montant'),
    S(`a.x = 0; v.x = 300; a.heat = 100;`, 500, 'jauge-pleine'),
  ],
  nova: [
    S(`a.x = -260; v.x = 300;`, 500, 'garde'),
    S(`a.x = -200; v.x = 300; g.startMove(a, 'sspecial');`, 800, 'satellite'),
    S(`a.x = -200; v.x = 200; g.startMove(a, 'sspecial'); g.keep = 1;`, 1000, 'satellite2'),
    [g => { const [a] = g.fighters, p = g.projs.find(q => q.kind === 'sat'); if (p) { Object.assign(p, a.ch.moves.sspecial.relaunch, { orbit: null, vx: 17, vy: 0, v0: 17, pierce: false, hit: null, rehit: 0, t: 0, x: a.x + 40, y: a.y - 59 }); g.startMove(a, 'fire'); } }, 130, 'tir'],
    S(`a.x = -200; v.x = 100; g.startMove(a, 'nspecial');`, 420, 'orbe'),
    S(`a.x = -100; v.x = 60; g.startMove(a, 'dspecial');`, 500, 'puits'),
    S(`a.x = -40; v.x = 50; g.startMove(a, 'ftilt');`, 150, 'ftilt'),
    S(`a.x = -40; v.x = 30; g.startMove(a, 'usmash');`, 330, 'usmash'),
    S(`a.x = -300; v.x = 300; a.vx = 6;`, 60, 'idle2'),
  ],
  mio: [
    S(`a.x = -260; v.x = 300;`, 500, 'garde'),
    S(`a.x = -60; v.x = 62; g.startMove(a, 'dspecial');`, 330, 'poigne1'),
    [g => 0, 150, 'poigne2'],
    [g => 0, 150, 'poigne3'],
    S(`a.x = -40; v.x = 52; g.startMove(a, 'fsmash');`, 300, 'os1'),
    [g => 0, 60, 'os2'],
    [g => 0, 60, 'os3'],
    S(`a.x = -200; v.x = 60; g.startMove(a, 'sspecial');`, 600, 'etincelle'),
    S(`a.x = -40; v.x = 40; g.startMove(a, 'dsmash');`, 280, 'dsmash'),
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
  const shots = [];
  for (const [fn, wait, name] of KITS[ID]) {
    await page.evaluate('(' + fn.toString() + ')(window.__app.game)'); await page.waitForTimeout(wait);
    shots.push([name, (await page.screenshot()).toString('base64')]);
  }
  // planche : 3 captures par ligne
  const url = await page.evaluate(async shots => {
    const cv = document.createElement('canvas'), W = 844, H = 390; cv.width = W * 3; cv.height = H * Math.ceil(shots.length / 3); const x = cv.getContext('2d');
    for (let i = 0; i < shots.length; i++) { const im = new Image(); im.src = 'data:image/png;base64,' + shots[i][1]; await im.decode(); x.drawImage(im, (i % 3) * W, Math.floor(i / 3) * H); x.fillStyle = '#fff'; x.font = '700 22px sans-serif'; x.fillText(shots[i][0], (i % 3) * W + 14, Math.floor(i / 3) * H + 380); }
    return cv.toDataURL('image/jpeg', 0.9);
  }, shots);
  require('fs').writeFileSync(path.join(OUT, `kit-${ID}.jpg`), Buffer.from(url.split(',')[1], 'base64'));
  console.log('erreurs', errors.length ? errors.join('\n') : 'aucune'); await browser.close();
})();
