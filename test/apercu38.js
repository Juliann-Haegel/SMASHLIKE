// Planche de présentation des trois combattants refaits en v38.  node test/apercu38.js <fichier.png>
const { chromium } = require('playwright');
const path = require('path');
const OUT = process.argv[2] || 'apercu38.png';
(async () => {
  const browser = await chromium.launch(); const page = await browser.newPage({ viewport: { width: 1600, height: 1000 }, deviceScaleFactor: 2 });
  const errors = []; page.on('pageerror', e => errors.push(e.message + '\n' + e.stack));
  await page.goto('file://' + path.resolve(__dirname, '../index.html')); await page.waitForTimeout(300);
  await page.evaluate(() => { for (const k of Object.keys(window.__dbg.MODELS)) window.__dbg.g3model(k); }); await page.waitForTimeout(1200);
  const shot = () => page.evaluate(() => {
    const D = window.__dbg, K = 2, cv = document.createElement('canvas'); cv.width = 1600 * K; cv.height = 1000 * K;
    const ctx = cv.getContext('2d'); ctx.scale(K, K); const bg = ctx.createLinearGradient(0, 0, 0, 1000); bg.addColorStop(0, '#1d2440'); bg.addColorStop(1, '#3a2a55'); ctx.fillStyle = bg; ctx.fillRect(0, 0, 1600, 1000);
    D.View.debug = false; D.View.g3d = true;
    const LIST = [
      ['braise', 'Jauge de chaleur', [['Direct', 'fsmash', null, {}, 66], ['Crochet-fusée', 'sspecial', 20, { heat: 80 }, 200], ['Souffle', 'dspecial', 27, { heat: 80 }, 318]]],
      ['nova', 'Satellite', [['Coup puissant', 'fsmash', null, {}, 70], ['Satellite', 'sspecial', 14, {}, 222], ['Puits', 'dspecial', 41, {}, 318]]],
      ['mio', 'Projectiles guidés', [['Coup d’os', 'fsmash', 23, {}, 80], ['Éclat', 'nspecial', 30, {}, 240], ['Poigne spectrale', 'dspecial', 21, {}, 350]]],
    ];
    LIST.forEach(([id, trait, cells], i) => {
      const g = new D.Game({ stage: 'socle', stocks: 3, time: 0, players: [{ char: id, kind: 'human' }, { char: 'kael', kind: 'cpu' }] }); g.intro = 0; g.fighters[1].x = 5000;
      const f = g.fighters[0], M = f.ch.moves, ch = f.ch, x0 = i * 533;
      const base = { x: 0, y: 0, vx: 0, vy: 0, lvx: 0, lvy: 0, facing: 1, grounded: true, state: 'ground', gm: 'stand', move: null, t: 0, crouch: false, tumble: false, flash: 0, charge: 0, fxJ: 0, alt: 0 };
      const draw = (x, y, sc, o, label) => {
        ctx.save(); ctx.translate(x, y); ctx.strokeStyle = 'rgba(255,255,255,0.22)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(-70 * sc / 2, 0); ctx.lineTo(110 * sc / 2, 0); ctx.stroke();
        if (label) { ctx.fillStyle = '#e8ecff'; ctx.font = '600 16px system-ui, sans-serif'; ctx.textAlign = 'center'; ctx.fillText(label, 8, 28); }
        ctx.scale(sc, sc); Object.assign(f, base, o); g.frame += 9; D.drawFighter(ctx, f, g, { noTag: true }); ctx.restore();
      };
      ctx.textAlign = 'center'; ctx.fillStyle = '#ffffff'; ctx.font = '800 40px system-ui, sans-serif'; ctx.fillText(ch.name, x0 + 266, 66);
      ctx.fillStyle = '#c9d1ff'; ctx.font = '500 19px system-ui, sans-serif'; ctx.fillText(ch.title + ' · ' + trait, x0 + 266, 96);
      draw(x0 + 180, 520, 2.6, {}, null); draw(x0 + 400, 600, 1.3, { alt: 1 + (i % 3) }, 'autre tenue');
      cells.forEach(([label, name, t, o, dx], j) => { const m = M[name], tt = t === null ? m.parts[0].e : t; draw(x0 + dx, 900, 1.1, Object.assign({ state: 'attack', move: m, mt: tt, t: tt, grounded: !m.air }, o), label); });
      if (i) { ctx.strokeStyle = 'rgba(255,255,255,0.12)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(x0, 30); ctx.lineTo(x0, 960); ctx.stroke(); }
    });
    return cv.toDataURL('image/png');
  });
  await shot(); await page.waitForTimeout(600); const url = await shot();
  require('fs').writeFileSync(OUT, Buffer.from(url.split(',')[1], 'base64'));
  console.log('erreurs', errors.length ? errors.join('\n') : 'aucune'); await browser.close();
})();
