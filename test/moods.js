// Planche des humeurs : chaque personnage au repos, fier, joyeux, en colère, inquiet, puis son tic d'attente.
const { chromium } = require('playwright');
const path = require('path');
const OUT = process.argv[2] || '.';
(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1500, height: 900 }, deviceScaleFactor: 1 });
  const errors = []; page.on('pageerror', e => errors.push(e.message + '\n' + e.stack));
  await page.goto('file://' + path.resolve(__dirname, '../index.html')); await page.waitForTimeout(300);
  const url = await page.evaluate(() => {
    const D = window.__dbg, ids = D.CHAR_IDS, cols = 7, cw = 1500 / cols, rh = 900 / 5;
    const out = [];
    for (let part = 0; part < 2; part++) {
      const cv = document.createElement('canvas'); cv.width = 1500; cv.height = 900; const ctx = cv.getContext('2d'); ctx.fillStyle = '#2a3350'; ctx.fillRect(0, 0, 1500, 900);
      ids.slice(part * 5, part * 5 + 5).forEach((id, r) => {
        const g = new D.Game({ stage: 'socle', stocks: 3, time: 0, players: [{ char: id, kind: 'human' }, { char: 'kael', kind: 'cpu' }] }); g.intro = 0; g.frame = 1000;
        const cells = [['repos', {}, 0], ['fier', { koT: 990 }, 0], ['joyeux', { win: 1 }, 0], ['colère', { lastHitT: 990, lastKb: 90, force: 'angry' }, 0], ['inquiet', { force: 'worried' }, 0], ['tic 1', {}, 225], ['tic 2', {}, 255]];
        cells.forEach(([label, o, idle], i) => {
          D.View.g3d = true; const f = g.fighters[0]; Object.assign(f, { x: 0, y: 0, vx: 0, vy: 0, facing: 1, grounded: true, state: 'ground', gm: 'stand', move: null, t: 0, koT: 0, lastHitT: 0, lastKb: 0, pct: 0 });
          const P0 = f.ch.perso, saved = Object.assign({}, P0);
          if (o.force) { P0.onHit = o.force; P0.fear = 1; P0.rage = 0; f.pct = o.force === 'worried' ? 200 : 0; if (o.force === 'angry') { f.lastHitT = 990; f.lastKb = 90; } }
          if (o.koT) { f.koT = o.koT; if (label === 'fier') P0.onKo = 'smug'; }
          g.over = !!o.win; g.winner = o.win ? 0 : -1;
          const x = i * cw + cw / 2, y = r * rh + rh * 0.86;
          ctx.save(); ctx.fillStyle = '#fff'; ctx.font = '12px sans-serif'; ctx.textAlign = 'center'; ctx.fillText(id + ' · ' + label, x, y + 16); ctx.translate(x, y); ctx.scale(1.35, 1.35);
          D.drawFighter(ctx, f, g, { noTag: true }); const rs = D.RS.get(f); rs.idle = idle; rs.fr = -1;
          ctx.restore(); ctx.fillStyle = '#2a3350'; ctx.fillRect(i * cw, r * rh, cw, rh - 22);
          ctx.save(); ctx.translate(x, y); ctx.scale(1.35, 1.35); const keep = rs.idle; D.drawFighter(ctx, f, g, { noTag: true }); rs.idle = keep; ctx.restore();
          Object.assign(P0, saved);
        });
      });
      out.push(cv.toDataURL('image/png'));
    }
    return out;
  });
  url.forEach((u, i) => require('fs').writeFileSync(path.join(OUT, `moods-${i}.png`), Buffer.from(u.split(',')[1], 'base64')));
  console.log('erreurs', errors.length ? errors.join('\n') : 'aucune');
  await browser.close();
})();
