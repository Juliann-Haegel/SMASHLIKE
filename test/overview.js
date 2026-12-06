// Vue d'ensemble des animations embarquées d'un modèle : huit instants par animation, une ligne chacune.
// node test/overview.js <dossier> <perso> [filtre regex] [lacet]     KIND=genre pour essayer un modèle sur un autre combattant
const { chromium } = require('playwright');
const path = require('path'), fs = require('fs');
const OUT = process.argv[2] || '.', ID = process.argv[3], RE = process.argv[4] || '.', YAW = process.argv[5] === undefined ? 1.05 : +process.argv[5], RAMP = +process.env.RAMP || 0;
(async () => {
  const browser = await chromium.launch(); const page = await browser.newPage({ viewport: { width: 1600, height: 900 } });
  const errors = []; page.on('pageerror', e => errors.push(e.message + '\n' + e.stack));
  await page.goto('file://' + path.resolve(__dirname, '../index.html')); await page.waitForTimeout(300);
  const kind = process.env.KIND || await page.evaluate(id => window.__dbg.CHARS[id].look.kind, ID);
  await page.evaluate(k => { window.__dbg.g3model(k); }, kind); await page.waitForTimeout(900);
  const names = await page.evaluate(({ kind, re }) => Object.keys(window.__dbg.g3model(kind).an.clips).filter(n => new RegExp(re).test(n)), { kind, re: RE });
  const PER = 6, RH = 270;
  for (let pg = 0; pg * PER < names.length; pg++) {
    const part = names.slice(pg * PER, pg * PER + PER);
    const url = await page.evaluate(({ id, part, yaw, kind, ramp, RH }) => {
      const D = window.__dbg, cv = document.createElement('canvas'); cv.width = 1600; cv.height = RH * part.length;
      const ctx = cv.getContext('2d'); ctx.fillStyle = '#2a3350'; ctx.fillRect(0, 0, 1600, cv.height); D.CHARS[id].look.kind = kind;
      const g = new D.Game({ stage: 'socle', stocks: 3, time: 0, players: [{ char: id, kind: 'human' }, { char: 'kael', kind: 'cpu' }] });
      g.intro = 0; g.frame = 40; const f = g.fighters[0]; g.fighters[1].x = 5000; D.View.debug = false; D.View.g3d = true;
      Object.assign(f, { x: 0, y: 0, vx: 0, vy: 0, facing: 1, grounded: true, state: 'ground', gm: 'stand', move: null, t: 0 });
      const m = D.g3model(kind), cols = 8, cw = 1600 / cols, sc = RH / (f.ch.h * 2.3);
      part.forEach((clip, r) => { const n = m.an.clips[clip].n; for (let i = 0; i < cols; i++) {
        const cf = (n - 1) * i / (cols - 1), x = i * cw + cw / 2, y = r * RH + RH * 0.8;
        ctx.save(); ctx.strokeStyle = 'rgba(255,255,255,0.25)'; ctx.beginPath(); ctx.moveTo(x - cw / 2 + 6, y); ctx.lineTo(x + cw / 2 - 6, y); ctx.stroke();
        ctx.fillStyle = '#fff'; ctx.font = '12px sans-serif'; ctx.textAlign = 'center'; ctx.fillText((i ? '' : clip + ' (' + n + ') ') + cf.toFixed(0), x, y + 15);
        ctx.translate(x, y); ctx.scale(sc, sc); f.dbgAnim = { clip, f: cf, yaw, ramp, key: 'd' }; g.frame += 9; D.drawFighter(ctx, f, g, { noTag: true }); ctx.restore(); } });
      return cv.toDataURL('image/png');
    }, { id: ID, part, yaw: YAW, kind, ramp: RAMP, RH });
    fs.writeFileSync(path.join(OUT, `over-${kind}-${pg + 1}.png`), Buffer.from(url.split(',')[1], 'base64'));
  }
  console.log(names.length, 'animations', 'erreurs', errors.length ? errors.join('\n') : 'aucune'); await browser.close();
})();
