// Planche de contrôle : chaque coup de chaque personnage (préparation / actif / fin), zones de frappe visibles.
const { chromium } = require('playwright');
const path = require('path');
const OUT = process.argv[2] || '.';
(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1500, height: 1000 }, deviceScaleFactor: 1 });
  const errors = [];
  page.on('pageerror', e => errors.push('pageerror: ' + e.message + '\n' + e.stack));
  await page.goto('file://' + path.resolve(__dirname, '../index.html'));
  await page.waitForTimeout(300);
  const ids = await page.evaluate(() => window.__dbg.CHAR_IDS);
  for (const id of ids) {
    for (const mode of ['moves', 'states']) {
      const url = await page.evaluate(({ id, mode }) => {
        const D = window.__dbg, cv = document.createElement('canvas'); cv.width = 1500; cv.height = 1000;
        const ctx = cv.getContext('2d'); ctx.fillStyle = '#2a3350'; ctx.fillRect(0, 0, 1500, 1000);
        const g = new D.Game({ stage: 'socle', stocks: 3, time: 0, players: [{ char: id, kind: 'human' }, { char: 'kael', kind: 'cpu' }] });
        g.intro = 0; const f = g.fighters[0]; g.fighters[1].x = 5000;
        const cell = (i, n, label, fn) => {
          const cols = 9, cw = 1500 / cols, chh = mode === 'moves' ? 1000 / 8 : 1000 / 5, x = (i % cols) * cw + cw / 2, y = Math.floor(i / cols) * chh + chh * 0.78;
          ctx.save(); ctx.strokeStyle = 'rgba(255,255,255,0.25)'; ctx.beginPath(); ctx.moveTo(x - cw / 2 + 6, y); ctx.lineTo(x + cw / 2 - 6, y); ctx.stroke();
          ctx.fillStyle = '#fff'; ctx.font = '11px sans-serif'; ctx.textAlign = 'center'; ctx.fillText(label, x, y + 16);
          const sc = mode === 'moves' ? 0.62 : 1.0; ctx.translate(x, y); ctx.scale(sc, sc); fn(); ctx.restore();
        };
        let i = 0;
        if (mode === 'moves') {
          D.View.debug = true;
          for (const name of Object.keys(f.ch.moves)) {
            const m = f.ch.moves[name]; const p = m.parts[0];
            const frames = p ? [Math.max(1, p.s - 2), Math.round((p.s + p.e) / 2), p.e] : [Math.round(m.total / 2)];
            if (m.parts.length > 1) { const q = m.parts[m.parts.length - 1]; frames[2] = Math.round((q.s + q.e) / 2); }
            for (const t of frames) {
              cell(i++, 0, name + ' @' + t, () => {
                f.x = 0; f.y = m.air ? -30 : 0; f.vx = f.vy = f.lvx = f.lvy = 0; f.facing = 1; f.grounded = !m.air; f.state = 'attack'; f.move = m; f.mt = t; f.t = t; f.charge = 0; f.hidden = false;
                D.drawFighter(ctx, f, g, { noTag: true });
              });
            }
          }
        } else {
          D.View.debug = false;
          const S = (label, o) => cell(i++, 0, label, () => {
            Object.assign(f, { x: 0, y: 0, vx: 0, vy: 0, lvx: 0, lvy: 0, facing: 1, grounded: true, state: 'ground', gm: 'stand', move: null, t: 0, crouch: false, tumble: false, lying: false, hidden: false, rollDir: 1, throwDir: 'f', lag: 10, flash: 0 }, o);
            D.drawFighter(ctx, f, g, { noTag: true });
          });
          S('debout', {}); S('marche 1', { gm: 'walk', x: 0, vx: 2 }); 
          for (const k of [0, 12, 24, 36]) S('course ' + k, { gm: 'run', x: k, vx: 9 });
          S('dash', { gm: 'dash', x: 20, vx: 9 }); S('freinage', { gm: 'brake', vx: 4 }); S('demi-tour', { gm: 'turn', vx: -4 });
          S('accroupi', { crouch: true }); S('élan saut', { state: 'jumpsquat' }); S('montée', { state: 'air', grounded: false, vy: -9, y: -30 }); S('sommet', { state: 'air', grounded: false, vy: 0, y: -30 }); S('chute', { state: 'air', grounded: false, vy: 7, y: -30 });
          S('vrille', { state: 'air', grounded: false, tumble: true, y: -30 }); S('impact air', { state: 'hitstun', grounded: false, t: 3, lvx: -8, y: -30 }); S('impact sol', { state: 'hitstun' });
          S('bouclier', { state: 'shield', shield: 50 }); S('roulade', { state: 'roll', t: 8 }); S('esquive', { state: 'spotdodge', t: 8 }); S('esq. air', { state: 'airdodge', grounded: false, t: 10, y: -30 });
          S('rebord', { state: 'ledge', grounded: false, y: 60 }); S('remontée', { state: 'ledgeup', grounded: false, t: 15, y: 60 }); S('au sol', { state: 'down', lying: true }); S('relevé', { state: 'getup', t: 13 });
          S('saisie', { state: 'holding' }); S('tenu', { state: 'held' }); S('proj. avant', { state: 'throw', t: 8, throwDir: 'f' }); S('proj. haut', { state: 'throw', t: 8, throwDir: 'u' }); S('sonné', { state: 'stun', t: 20 }); S('sans défense', { state: 'helpless', grounded: false, vy: 4, y: -30 }); S('atterrissage', { state: 'lag', t: 2 });
          cell(i++, 0, 'portrait', () => D.drawPortrait(ctx, f.ch, false, 0, 0, f.ch.h)); cell(i++, 0, 'portrait alt', () => D.drawPortrait(ctx, f.ch, true, 0, 0, f.ch.h));
        }
        return cv.toDataURL('image/png');
      }, { id, mode });
      require('fs').writeFileSync(path.join(OUT, `poses-${id}-${mode}.png`), Buffer.from(url.split(',')[1], 'base64'));
    }
  }
  console.log('erreurs', errors.length ? errors.join('\n') : 'aucune');
  await browser.close();
})();
