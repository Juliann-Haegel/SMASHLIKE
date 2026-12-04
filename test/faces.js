// Très gros plans : les six personnages, quatre expressions, pour vérifier visages et détails.
const { chromium } = require('playwright');
const path = require('path');
const OUT = process.argv[2] || '.';
(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1600, height: 900 }, deviceScaleFactor: 1 });
  const errors = []; page.on('pageerror', e => errors.push(e.message + '\n' + e.stack));
  await page.goto('file://' + path.resolve(__dirname, '../index.html'));
  await page.waitForTimeout(300);
  for (const half of [0, 1]) {
    const url = await page.evaluate(({ half }) => {
      const D = window.__dbg, cv = document.createElement('canvas'); cv.width = 1600; cv.height = 900;
      const ctx = cv.getContext('2d'); ctx.fillStyle = '#2a3350'; ctx.fillRect(0, 0, 1600, 900);
      D.CHAR_IDS.slice(half * 3, half * 3 + 3).forEach((id, r) => {
        const g = new D.Game({ stage: 'socle', stocks: 3, time: 0, players: [{ char: id, kind: 'human' }, { char: 'kael', kind: 'cpu' }] });
        g.intro = 0; g.frame = 40; const f = g.fighters[0], M = f.ch.moves; D.View.debug = false;
        const base = { vx: 0, vy: 0, lvx: 0, lvy: 0, facing: 1, grounded: true, state: 'ground', gm: 'stand', move: null, t: 0, crouch: false, tumble: false, lying: false, hidden: false, flash: 0, charge: 0, fxJ: 0, frozen: false, x: 0, y: 0 };
        const p = M.fsmash.parts[0];
        const cells = [{}, { state: 'attack', move: M.fsmash, mt: p.s + 1, t: p.s + 1 }, { state: 'attack', move: M.jab, mt: 1, t: 1 }, { state: 'hitstun', t: 3 }, { state: 'stun', t: 20 }];
        cells.forEach((o, i) => {
          ctx.save(); ctx.translate(170 + i * 320, 285 + r * 300); const sc = 270 / f.ch.h; ctx.scale(sc, sc);
          Object.assign(f, base, o); D.drawFighter(ctx, f, g, { noTag: true }); ctx.restore();
        });
      });
      return cv.toDataURL('image/png');
    }, { half });
    require('fs').writeFileSync(path.join(OUT, `faces-${half}.png`), Buffer.from(url.split(',')[1], 'base64'));
  }
  console.log('erreurs', errors.length ? errors.join('\n') : 'aucune');
  await browser.close();
})();
