// Pellicule : un coup par personnage, image par image (élan → frappe → retour en garde).
const { chromium } = require('playwright');
const path = require('path');
const OUT = process.argv[2] || '.';
const LIST = (process.argv[3] || 'kael:ftilt,tonk:fsmash,vif:fair,nova:nspecial,braise:fsmash,plume:fsmash').split(',').map(s => s.split(':'));
(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1600, height: 900 }, deviceScaleFactor: 1 });
  const errors = []; page.on('pageerror', e => errors.push(e.message + '\n' + e.stack));
  await page.goto('file://' + path.resolve(__dirname, '../index.html'));
  await page.waitForTimeout(300);
  const url = await page.evaluate(({ LIST }) => {
    const D = window.__dbg, cv = document.createElement('canvas'); cv.width = 1600; cv.height = 150 * LIST.length;
    const ctx = cv.getContext('2d'); ctx.fillStyle = '#2a3350'; ctx.fillRect(0, 0, cv.width, cv.height); D.View.debug = false;
    LIST.forEach(([id, name], r) => {
      const g = new D.Game({ stage: 'socle', stocks: 3, time: 0, players: [{ char: id, kind: 'human' }, { char: 'kael', kind: 'cpu' }] });
      g.intro = 0; g.frame = 40; const f = g.fighters[0], m = f.ch.moves[name], n = 12;
      for (let i = 0; i < n; i++) {
        const t = Math.round(i * (m.total - 1) / (n - 1)), x = 70 + i * 132, y = 150 * r + 128;
        ctx.save(); ctx.fillStyle = '#fff'; ctx.font = '11px sans-serif'; ctx.textAlign = 'center'; ctx.fillText(id + ' ' + name + ' @' + t, x, y + 16);
        ctx.translate(x, y); const sc = 100 / f.ch.h; ctx.scale(sc, sc);
        Object.assign(f, { x: 0, y: m.air ? -20 : 0, vx: 0, vy: 0, lvx: 0, lvy: 0, facing: 1, grounded: !m.air, state: 'attack', move: m, mt: t, t, charge: 0, hidden: false, fxJ: 0 });
        D.drawFighter(ctx, f, g, { noTag: true }); ctx.restore();
      }
    });
    return cv.toDataURL('image/png');
  }, { LIST });
  require('fs').writeFileSync(path.join(OUT, 'strip.png'), Buffer.from(url.split(',')[1], 'base64'));
  console.log('erreurs', errors.length ? errors.join('\n') : 'aucune');
  await browser.close();
})();
