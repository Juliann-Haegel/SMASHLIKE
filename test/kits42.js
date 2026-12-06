// Captures en combat, image par image, du bord du terrain revu en v42 : équilibre au bord, chute, accroche, remontée en attaque.
//   node test/kits42.js <dossier> <bord|remontee> [perso]
// Le jeu de la page est figé : c'est ce script qui avance le combat, d'un nombre exact d'images entre deux captures.
const { chromium } = require('playwright');
const path = require('path');
const OUT = process.argv[2] || '.', KIT = process.argv[3] || 'bord', ID = process.argv[4] || 'kael';
const reset = `const [a, v] = g.fighters; g.projs.length = 0; for (const f of [a, v]) { f.y = 0; f.vx = f.vy = f.lvx = f.lvy = 0; f.state = 'ground'; f.gm = 'stand'; f.move = null; f.grounded = true; f.plat = g.main; f.hitlag = 0; f.pct = 0; f.grabbed = f.grabbedBy = null; f.t = 0; f.tumble = false; f.stale = []; f.ledgeCd = 0; f.invuln = 0; } a.facing = 1; v.facing = -1; v.x = g.main.x2 - 150;`;
const hang = `a.x = g.main.x2 + a.ch.w * 0.3 + 4; a.y = a.ch.h * 0.72; a.grounded = false; a.plat = null; a.state = 'ledge'; a.ledgeSide = 1; a.facing = -1; a.t = 20; v.x = g.main.x2 - 95; v.facing = 1;`;
// [préparation, images à avancer, légende, commandes du joueur pendant ces images]
const KITS = {
  bord: [
    [`a.x = g.main.x2 - 60;`, 30, 'marche lente : il s’arrête au bord, en équilibre', { lx: 0.55 }], [``, 14, '', { lx: 0.55 }],
    [`a.x = g.main.x2 - 60;`, 16, 'stick à fond : il quitte le terrain…', { lx: 1 }], [``, 10, '…et tombe, sans s’accrocher', { lx: 1 }],
    [`a.x = g.main.x2 - 60;`, 14, 'il sort du terrain, puis stick vers le terrain…', { lx: 1 }], [``, 9, '', { lx: -1 }], [``, 8, '…il s’accroche', { lx: -1 }],
    [`a.x = g.main.x2 - 40; g.startMove(a, 'ftilt');`, 9, 'un coup au bord ne fait pas tomber', {}],
  ],
  remontee: [
    [hang, 1, 'suspendu', {}], [``, 4, 'attaque : il se hisse', { attack: 1 }], [``, 4, '', {}], [``, 4, 'salto par-dessus le rebord', {}], [``, 4, '', {}],
    [``, 6, 'il retombe sur le terrain', {}], [``, 3, 'et frappe', {}], [``, 3, '', {}], [``, 8, '', {}],
  ],
};
(async () => {
  const browser = await chromium.launch(); const errors = [];
  const page = await browser.newPage({ viewport: { width: 844, height: 390 }, deviceScaleFactor: 2 });
  page.on('pageerror', e => errors.push(e.message + '\n' + e.stack));
  await page.goto('file://' + path.resolve(__dirname, '../index.html')); await page.waitForTimeout(400);
  await page.evaluate(id => { const A = window.__app; A.cfg.p1 = id; A.cfg.p2 = 'tonk'; A.cfg.stage = 'socle'; A.cfg.opp = 'cpu'; A.screen = 'setup'; }, ID);
  await page.waitForTimeout(200); await page.keyboard.press('Escape'); await page.waitForTimeout(300);
  await page.evaluate(() => { window.__app.game.intro = 0; });
  await page.waitForTimeout(2600);
  await page.evaluate(() => { const g = window.__app.game; g.__step = g.step.bind(g); g.step = () => {}; for (let i = 0; i < 120; i++) g.__step([window.__dbg.blankRaw(), window.__dbg.blankRaw()]); });
  const shots = [];
  for (const [pre, n, name, raw] of KITS[KIT]) {
    await page.evaluate(([code, n, raw]) => { const g = window.__app.game, D = window.__dbg; if (code) new Function('g', code)(g);
      for (let i = 0; i < n; i++) { const r = Object.assign(D.blankRaw(), raw); if (r.attack && i > 1) r.attack = 0; g.__step([r, D.blankRaw()]); } }, [pre ? reset + pre : '', n, raw]);
    await page.waitForTimeout(120);
    shots.push([name, (await page.screenshot({ clip: { x: 322, y: 20, width: 500, height: 250 } })).toString('base64')]);
  }
  const url = await page.evaluate(async shots => {
    const cv = document.createElement('canvas'), W = 1000, H = 500, C = shots.length > 8 ? 3 : 4; cv.width = W * C; cv.height = H * Math.ceil(shots.length / C); const x = cv.getContext('2d');
    for (let i = 0; i < shots.length; i++) { const im = new Image(); im.src = 'data:image/png;base64,' + shots[i][1]; await im.decode(); const px = (i % C) * W, py = Math.floor(i / C) * H; x.drawImage(im, px, py);
      x.fillStyle = '#fff'; x.font = '700 30px sans-serif'; x.fillText(shots[i][0], px + 20, py + 40); }
    return cv.toDataURL('image/jpeg', 0.9);
  }, shots);
  require('fs').writeFileSync(path.join(OUT, `kits42-${KIT}-${ID}.jpg`), Buffer.from(url.split(',')[1], 'base64'));
  console.log('erreurs', errors.length ? errors.join('\n') : 'aucune'); await browser.close();
})();
