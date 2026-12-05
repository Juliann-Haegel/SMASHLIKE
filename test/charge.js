// Gros plans : chaque personnage en garde, en élan, en frappe, en l'air et touché, à grande échelle.
const { chromium } = require('playwright');
const path = require('path');
const OUT = process.argv[2] || '.', ONLY = process.argv[3];
(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1600, height: 900 }, deviceScaleFactor: 1 });
  const errors = []; page.on('pageerror', e => errors.push(e.message + '\n' + e.stack));
  await page.goto('file://' + path.resolve(__dirname, '../index.html'));
  await page.waitForTimeout(300);
  await page.evaluate(() => { for (const k of ['brute', 'blade', 'ape', 'gorilla', 'robot', 'pantin']) window.__dbg.g3model(k); }); await page.waitForTimeout(700);
  const ids = (await page.evaluate(() => window.__dbg.CHAR_IDS)).filter(i => !ONLY || i === ONLY);
  for (const id of ids) {
    const url = await page.evaluate(({ id }) => {
      const D = window.__dbg, cv = document.createElement('canvas'); cv.width = 1600; cv.height = 900;
      const ctx = cv.getContext('2d'); ctx.fillStyle = '#2a3350'; ctx.fillRect(0, 0, 1600, 900);
      const g = new D.Game({ stage: 'socle', stocks: 3, time: 0, players: [{ char: id, kind: 'human' }, { char: 'kael', kind: 'cpu' }] });
      g.intro = 0; g.frame = 40; const f = g.fighters[0]; g.fighters[1].x = 5000; D.View.debug = false; D.View.g3d = true;
      const M = f.ch.moves, mid = m => { const p = m.parts[0]; return p ? Math.round((p.s + p.e) / 2) : (m.proj ? m.proj.at + 2 : 10); }, pre = m => { const p = m.parts[0]; return Math.max(1, Math.round((p ? p.s : m.proj ? m.proj.at : 8) * 0.6)); };
      const base = { vx: 0, vy: 0, lvx: 0, lvy: 0, facing: 1, grounded: true, state: 'ground', gm: 'stand', move: null, t: 0, crouch: false, tumble: false, lying: false, hidden: false, flash: 0, charge: 0, fxJ: 0, frozen: false };
      const atk = (name, t, air) => ({ state: 'attack', move: M[name], mt: t, t, grounded: !air });
      const chg = (n, c) => Object.assign(atk(n, M[n].charge), { charge: c }), rel = n => Object.assign(atk(n, M[n].charge + 3), { charge: 30 });
      const cells = [['côté : charge', chg('fsmash', 30)], ['haut : charge', chg('usmash', 30)], ['bas : charge', chg('dsmash', 30)], ['côté : relâché', rel('fsmash')], ['haut : relâché', rel('usmash')], ['bas : relâché', rel('dsmash')], ['marche', { gm: 'walk', px: 26, vx: 3 }], ['course', { gm: 'run', px: 22, vx: 9 }]];
      const cols = 4, cw = 1600 / cols, chh = 450, sc = 2.3;
      cells.forEach(([label, o], i) => {
        const x = (i % cols) * cw + cw / 2, y = Math.floor(i / cols) * chh + chh * 0.82;
        ctx.save(); ctx.strokeStyle = 'rgba(255,255,255,0.25)'; ctx.beginPath(); ctx.moveTo(x - cw / 2 + 6, y); ctx.lineTo(x + cw / 2 - 6, y); ctx.stroke();
        ctx.fillStyle = '#fff'; ctx.font = '13px sans-serif'; ctx.textAlign = 'center'; ctx.fillText(label, x, y + 18);
        ctx.translate(x, y); ctx.scale(sc, sc);
        g.frame += 10; Object.assign(f, base, o); f.x = o.px || 0; f.y = f.grounded ? 0 : -24;
        D.drawFighter(ctx, f, g, { noTag: true }); ctx.restore();
      });
      return cv.toDataURL('image/png');
    }, { id });
    require('fs').writeFileSync(path.join(OUT, `charge-${id}.png`), Buffer.from(url.split(',')[1], 'base64'));
  }
  console.log('erreurs', errors.length ? errors.join('\n') : 'aucune');
  await browser.close();
})();
