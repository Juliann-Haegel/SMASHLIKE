// Un coup précis en gros plan, zones de frappe visibles : node test/one.js <sortie.png> perso:coup:image[:air] ...
const { chromium } = require('playwright');
const path = require('path');
(async () => {
  const browser = await chromium.launch();
  const specs = process.argv.slice(3), n = specs.length;
  const page = await browser.newPage({ viewport: { width: 320 * n, height: 320 }, deviceScaleFactor: 1 });
  const errors = []; page.on('pageerror', e => errors.push(e.message + '\n' + e.stack));
  await page.goto('file://' + path.resolve(__dirname, '../index.html')); await page.waitForTimeout(300);
  const url = await page.evaluate(({ specs }) => {
    const D = window.__dbg, cv = document.createElement('canvas'); cv.width = 320 * specs.length; cv.height = 320;
    const ctx = cv.getContext('2d'); ctx.fillStyle = '#2a3350'; ctx.fillRect(0, 0, cv.width, 320);
    specs.forEach((sp, i) => {
      const [id, mv, t, air, alt] = sp.split(':');
      const g = new D.Game({ stage: 'socle', stocks: 3, time: 0, players: [{ char: id, kind: 'human', alt: +alt || 0 }, { char: 'kael', kind: 'cpu' }] });
      g.intro = 0; g.frame = 40; const f = g.fighters[0]; g.fighters[1].x = 5000; f.heat = 80;
      Object.assign(f, { x: 0, y: 0, vx: 0, vy: 0, facing: 1, grounded: !air, state: mv === 'idle' ? 'ground' : 'attack', move: mv === 'idle' ? null : f.ch.moves[mv], mt: +t, t: +t });
      ctx.save(); ctx.translate(320 * i + 150, 230); ctx.scale(1.6, 1.6); D.drawFighter(ctx, f, g, {});
      if (f.move) for (const c of g.activeCircles(f)) { ctx.strokeStyle = '#ff2d55'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.arc(c.x, c.y, c.r, 0, 7); ctx.stroke(); }
      ctx.strokeStyle = '#fff'; ctx.beginPath(); ctx.moveTo(-90, 0); ctx.lineTo(100, 0); ctx.stroke(); ctx.restore();
    });
    return cv.toDataURL();
  }, { specs });
  require('fs').writeFileSync(process.argv[2], Buffer.from(url.split(',')[1], 'base64'));
  console.log('erreurs', errors.length ? errors.join('\n') : 'aucune');
  await browser.close();
})();
