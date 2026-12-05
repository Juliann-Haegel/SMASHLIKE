// Planche de présentation des quatre combattants de la v35.  node test/apercu35.js <fichier.png>
const { chromium } = require('playwright');
const path = require('path');
const OUT = process.argv[2] || 'apercu35.png';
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
      ['osgar', 'Bouclier levé', [['Coup puissant', 'fsmash', null], ['Tas d’os', 'dspecial', 22]]],
      ['morvane', 'Malédiction', [['Gerbe', 'fsmash', null], ['Feu follet', 'nspecial', 13], ['Lévitation', 'uspecial', 24, { grounded: false, y: -36 }]]],
      ['zig', 'Vol de vie', [['Massue', 'fsmash', null], ['Glissade', 'sspecial', 14], ['Morsure', 'dspecial', 13]]],
      ['groik', 'Terrier', [['Gourdin', 'fsmash', null], ['Coup de groin', 'sspecial', 16], ['Il creuse', 'dspecial', 9]]],
    ];
    LIST.forEach(([id, trait, cells], i) => {
      const g = new D.Game({ stage: 'socle', stocks: 3, time: 0, players: [{ char: id, kind: 'human' }, { char: 'kael', kind: 'cpu' }] }); g.intro = 0; g.fighters[1].x = 5000;
      const f = g.fighters[0], M = f.ch.moves, ch = f.ch, x0 = i * 400;
      const base = { x: 0, y: 0, vx: 0, vy: 0, lvx: 0, lvy: 0, facing: 1, grounded: true, state: 'ground', gm: 'stand', move: null, t: 0, crouch: false, tumble: false, flash: 0, charge: 0, fxJ: 0, alt: 0 };
      const draw = (x, y, sc, o, label) => {
        ctx.save(); ctx.translate(x, y); ctx.strokeStyle = 'rgba(255,255,255,0.22)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(-70 * sc / 2, 0); ctx.lineTo(110 * sc / 2, 0); ctx.stroke();
        if (label) { ctx.fillStyle = '#e8ecff'; ctx.font = '600 16px system-ui, sans-serif'; ctx.textAlign = 'center'; ctx.fillText(label, 8, 28); }
        ctx.scale(sc, sc); Object.assign(f, base, o); g.frame += 9; D.drawFighter(ctx, f, g, { noTag: true }); ctx.restore();
      };
      ctx.textAlign = 'center'; ctx.fillStyle = '#ffffff'; ctx.font = '800 40px system-ui, sans-serif'; ctx.fillText(ch.name, x0 + 200, 66);
      ctx.fillStyle = '#c9d1ff'; ctx.font = '500 19px system-ui, sans-serif'; ctx.fillText(ch.title + ' · ' + trait, x0 + 200, 96);
      draw(x0 + 130, 500, 2.5, {}, null); draw(x0 + 300, 620, 1.25, { alt: 1 + (i % 3) }, 'autre tenue');
      cells.forEach(([label, name, t, o], j) => { const m = M[name], tt = t === null ? m.parts[0].e : t; draw(x0 + (j + 0.5) * 390 / cells.length - 4, 900, 1.15, Object.assign({ state: 'attack', move: m, mt: tt, t: tt, grounded: !m.air }, o), label); });
      if (i) { ctx.strokeStyle = 'rgba(255,255,255,0.12)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(x0, 30); ctx.lineTo(x0, 960); ctx.stroke(); }
    });
    return cv.toDataURL('image/png');
  });
  await shot(); await page.waitForTimeout(600); const url = await shot();
  require('fs').writeFileSync(OUT, Buffer.from(url.split(',')[1], 'base64'));
  console.log('erreurs', errors.length ? errors.join('\n') : 'aucune'); await browser.close();
})();
