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
    const url = await page.evaluate(({ id, PICK }) => {
      const D = window.__dbg, cv = document.createElement('canvas'); cv.width = 1600; cv.height = 900;
      const ctx = cv.getContext('2d'); ctx.fillStyle = '#2a3350'; ctx.fillRect(0, 0, 1600, 900);
      const g = new D.Game({ stage: 'socle', stocks: 3, time: 0, players: [{ char: id, kind: 'human' }, { char: 'kael', kind: 'cpu' }] });
      g.intro = 0; g.frame = 40; const f = g.fighters[0]; g.fighters[1].x = 5000; D.View.debug = false; D.View.g3d = true;
      const M = f.ch.moves, mid = m => { const p = m.parts[0]; return p ? Math.round((p.s + p.e) / 2) : (m.proj ? m.proj.at + 2 : 10); }, pre = m => { const p = m.parts[0]; return Math.max(1, Math.round((p ? p.s : m.proj ? m.proj.at : 8) * 0.6)); };
      const base = { vx: 0, vy: 0, lvx: 0, lvy: 0, facing: 1, grounded: true, state: 'ground', gm: 'stand', move: null, t: 0, crouch: false, tumble: false, lying: false, hidden: false, flash: 0, charge: 0, fxJ: 0, frozen: false };
      const atk = (name, t, air) => ({ state: 'attack', move: M[name], mt: t, t, grounded: !air });
      const at = (n, k) => { const p = M[n].parts[0]; return atk(n, Math.round(p.s + (p.e - p.s) * k)); }, chg = (n, c) => Object.assign(atk(n, M[n].charge), { charge: c });
      const cells = [['garde', {}], ['utilt élan', atk('utilt', 5)], ['utilt', at('utilt', 0.6)], ['dtilt', at('dtilt', 0.5)], ['usmash charge', chg('usmash', 30)], ['usmash début', at('usmash', 0)], ['usmash fin', at('usmash', 1)], ['dsmash charge', chg('dsmash', 30)], ['dsmash élan', atk('dsmash', 14)], ['dsmash', at('dsmash', 0.7)], ['fsmash charge', chg('fsmash', 30)], ['bouclier', { state: 'shield', shield: 50 }]];
      const big = PICK.length > 0; if (big) cells.splice(0, cells.length, ...cells.filter((q, i) => PICK.includes(i))); const cols = big ? 3 : 4, cw = 1600 / cols, chh = big ? 900 : 300, sc = big ? 5 : 2.1;
      cells.forEach(([label, o], i) => {
        const x = (i % cols) * cw + cw / 2, y = Math.floor(i / cols) * chh + chh * 0.82;
        ctx.save(); ctx.strokeStyle = 'rgba(255,255,255,0.25)'; ctx.beginPath(); ctx.moveTo(x - cw / 2 + 6, y); ctx.lineTo(x + cw / 2 - 6, y); ctx.stroke();
        ctx.fillStyle = '#fff'; ctx.font = '13px sans-serif'; ctx.textAlign = 'center'; ctx.fillText(label, x, y + 18);
        ctx.translate(x, y); ctx.scale(sc, sc);
        g.frame += 10; Object.assign(f, base, o); f.x = o.px || 0; f.y = f.grounded ? 0 : -24;
        D.drawFighter(ctx, f, g, { noTag: true }); ctx.restore();
      });
      return cv.toDataURL('image/png');
    }, { id, PICK: process.env.PICK ? process.env.PICK.split(',').map(Number) : [] });
    require('fs').writeFileSync(path.join(OUT, `face-${id}.png`), Buffer.from(url.split(',')[1], 'base64'));
  }
  console.log('erreurs', errors.length ? errors.join('\n') : 'aucune');
  await browser.close();
})();
