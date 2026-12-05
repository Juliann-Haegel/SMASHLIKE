// Planche des états hors attaque d'un combattant.  node test/states.js <dossier> <perso>
const { chromium } = require('playwright');
const path = require('path');
const OUT = process.argv[2] || '.', ID = process.argv[3] || 'garok';
(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1600, height: 1200 }, deviceScaleFactor: 1 });
  const errors = []; page.on('pageerror', e => errors.push(e.message + '\n' + e.stack));
  await page.goto('file://' + path.resolve(__dirname, '../index.html')); await page.waitForTimeout(300);
  await page.evaluate(() => { for (const k of ['brute', 'blade', 'ape', 'gorilla', 'robot', 'pantin']) window.__dbg.g3model(k); }); await page.waitForTimeout(1200);
  const url = await page.evaluate(id => {
    const D = window.__dbg, cv = document.createElement('canvas'); cv.width = 1600; cv.height = 1200;
    const ctx = cv.getContext('2d'); ctx.fillStyle = '#2a3350'; ctx.fillRect(0, 0, 1600, 1200); D.View.debug = false; D.View.g3d = true;
    const g = new D.Game({ stage: 'socle', stocks: 3, time: 0, players: [{ char: id, kind: 'human' }, { char: 'kael', kind: 'cpu' }] }); g.intro = 0; g.fighters[1].x = 5000;
    const f = g.fighters[0];
    const base = { vx: 0, vy: 0, lvx: 0, lvy: 0, facing: 1, grounded: true, state: 'ground', gm: 'stand', move: null, t: 0, crouch: false, tumble: false, lying: false, hidden: false, flash: 0, charge: 0, fxJ: 0, frozen: false, rollDir: 1, throwDir: 'f' };
    const G = o => Object.assign({ grounded: true }, o), A = o => Object.assign({ grounded: false, state: 'air' }, o);
    const cells = [
      ['debout', G({})], ['accroupi', G({ crouch: true })], ['marche 1', G({ gm: 'walk', px: 0 })], ['marche 2', G({ gm: 'walk', px: 38 })], ['marche 3', G({ gm: 'walk', px: 76 })], ['marche 4', G({ gm: 'walk', px: 114 })], ['course 1', G({ gm: 'run', px: 0 })], ['course 2', G({ gm: 'run', px: 60 })],
      ['course 3', G({ gm: 'run', px: 125 })], ['course 4', G({ gm: 'run', px: 190 })], ['demi-tour', G({ gm: 'turn' })], ['freinage', G({ gm: 'brake' })], ['appel', G({ state: 'jumpsquat', t: 3 })], ['montée', A({ vy: -10 })], ['sommet', A({ vy: 0 })], ['chute', A({ vy: 9 })],
      ['double saut', A({ vy: -8, fxJ: 7 })], ['réception', G({ state: 'lag', t: 4 })], ['sans défense', A({ state: 'helpless', t: 5 })], ['projeté', A({ state: 'hitstun', tumble: true, t: 6, lvx: 8 })], ['culbute', A({ tumble: true, vx: 5 })], ['au sol', G({ state: 'down', t: 10 })], ['relevé', G({ state: 'getup', t: 13 })], ['roulade', G({ state: 'roll', t: 12 })],
      ['roulade 2', G({ state: 'roll', t: 22 })], ['esquive', G({ state: 'spotdodge', t: 8 })], ['esquive air', A({ state: 'airdodge', t: 10 })], ['rebord', A({ state: 'ledge', t: 10 })], ['remontée', G({ state: 'ledgeup', t: 12 })], ['saisie', G({ state: 'holding', t: 10 })], ['saisi', G({ state: 'held', t: 10 })], ['bouclier touché', G({ state: 'shieldstun', t: 4 })],
      ['projection avant', G({ state: 'throw', t: 9, throwDir: 'f' })], ['projection arrière', G({ state: 'throw', t: 11, throwDir: 'b' })], ['projection haut', G({ state: 'throw', t: 9, throwDir: 'u' })], ['projection bas', G({ state: 'throw', t: 11, throwDir: 'd' })], ['provocation', G({ state: 'taunt', t: 22 })], ['provocation 2', G({ state: 'taunt', t: 36 })], ['touché sol', G({ state: 'hitstun', t: 5 })], ['enterré', G({ state: 'buried', t: 5 })],
    ];
    const cols = 8, cw = 200, chh = 240, sc = 1.2;
    cells.forEach(([label, o], i) => {
      const x = (i % cols) * cw + cw / 2, y = Math.floor(i / cols) * chh + chh * 0.84;
      ctx.save(); ctx.strokeStyle = 'rgba(255,255,255,0.25)'; ctx.beginPath(); ctx.moveTo(x - cw / 2 + 6, y); ctx.lineTo(x + cw / 2 - 6, y); ctx.stroke();
      ctx.fillStyle = '#fff'; ctx.font = '13px sans-serif'; ctx.textAlign = 'center'; ctx.fillText(label, x, y + 18);
      ctx.translate(x, y); ctx.scale(sc, sc);
      Object.assign(f, base, o); g.frame = 40 + i * 7; f.x = o.px || 0; f.y = f.grounded ? 0 : -30;
      ctx.translate(-f.x, 0); D.drawFighter(ctx, f, g, { noTag: true }); ctx.restore();
    });
    return cv.toDataURL('image/png');
  }, ID);
  require('fs').writeFileSync(path.join(OUT, `states-${ID}.png`), Buffer.from(url.split(',')[1], 'base64'));
  console.log('erreurs', errors.length ? errors.join('\n') : 'aucune'); await browser.close();
})();
