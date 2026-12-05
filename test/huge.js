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
    const url = await page.evaluate(({ id, PICK, YAW }) => {
      const D = window.__dbg, cv = document.createElement('canvas'); cv.width = 1600; cv.height = 900;
      const ctx = cv.getContext('2d'); ctx.fillStyle = '#2a3350'; ctx.fillRect(0, 0, 1600, 900);
      const g = new D.Game({ stage: 'socle', stocks: 3, time: 0, players: [{ char: id, kind: 'human' }, { char: 'kael', kind: 'cpu' }] });
      g.intro = 0; g.frame = 40; const f = g.fighters[0]; g.fighters[1].x = 5000; D.View.debug = false; D.View.g3d = true; if (YAW !== null) D.G3.dbgYaw = YAW;
      const M = f.ch.moves, mid = m => { const p = m.parts[0]; return p ? Math.round((p.s + p.e) / 2) : (m.proj ? m.proj.at + 2 : 10); }, pre = m => { const p = m.parts[0]; return Math.max(1, Math.round((p ? p.s : m.proj ? m.proj.at : 8) * 0.6)); };
      const base = { vx: 0, vy: 0, lvx: 0, lvy: 0, facing: 1, grounded: true, state: 'ground', gm: 'stand', move: null, t: 0, crouch: false, tumble: false, lying: false, hidden: false, flash: 0, charge: 0, fxJ: 0, frozen: false };
      const atk = (name, t, air) => ({ state: 'attack', move: M[name], mt: t, t, grounded: !air });
      const cells = [
        ['garde', {}], ['course', { gm: 'run', px: 22, vx: 9 }], ['jab', atk('jab', mid(M.jab))], ['ftilt élan', atk('ftilt', pre(M.ftilt))], ['ftilt', atk('ftilt', mid(M.ftilt))],
        ['fsmash charge', Object.assign(atk('fsmash', M.fsmash.charge), { charge: 30 })], ['fsmash', atk('fsmash', mid(M.fsmash))], ['usmash', atk('usmash', mid(M.usmash))],
        ['utilt', atk('utilt', mid(M.utilt))], ['dtilt', atk('dtilt', mid(M.dtilt))], ['fair', atk('fair', mid(M.fair), 1)], ['bair', atk('bair', mid(M.bair), 1)], ['dair', atk('dair', mid(M.dair), 1)], ['uair', atk('uair', mid(M.uair), 1)],
        ['nspecial', atk('nspecial', mid(M.nspecial))], ['sspecial', atk('sspecial', mid(M.sspecial))], ['uspecial', atk('uspecial', mid(M.uspecial), 1)], ['dspecial', atk('dspecial', mid(M.dspecial))],
        ['saut', { state: 'air', grounded: false, vy: -9 }], ['double saut', { state: 'air', grounded: false, vy: -6, fxJ: 9 }], ['touché', { state: 'hitstun', grounded: false, t: 3, lvx: -8 }], ['bouclier', { state: 'shield', shield: 50 }], ['repoussé', { state: 'rebound', t: 2, lag: 16 }], ['sonné', { state: 'stun', t: 20 }],
      ];
      const cols = 4, cw = 400, chh = 900, sc = 4.4; cells.splice(0, cells.length, ...cells.filter((q, i) => PICK.includes(i)));
      cells.forEach(([label, o], i) => {
        const x = (i % cols) * cw + cw / 2, y = Math.floor(i / cols) * chh + chh * 0.82;
        ctx.save(); ctx.strokeStyle = 'rgba(255,255,255,0.25)'; ctx.beginPath(); ctx.moveTo(x - cw / 2 + 6, y); ctx.lineTo(x + cw / 2 - 6, y); ctx.stroke();
        ctx.fillStyle = '#fff'; ctx.font = '13px sans-serif'; ctx.textAlign = 'center'; ctx.fillText(label, x, y + 18);
        ctx.translate(x, y); ctx.scale(sc, sc);
        g.frame += 10; Object.assign(f, base, o); f.x = o.px || 0; f.y = f.grounded ? 0 : -24;
        D.drawFighter(ctx, f, g, { noTag: true }); ctx.restore();
      });
      return cv.toDataURL('image/png');
    }, { id, PICK: (process.env.PICK || '0,1').split(',').map(Number), YAW: process.env.YAW ? Number(process.env.YAW) : null });
    require('fs').writeFileSync(path.join(OUT, `huge-${id}.png`), Buffer.from(url.split(',')[1], 'base64'));
  }
  console.log('erreurs', errors.length ? errors.join('\n') : 'aucune');
  await browser.close();
})();
