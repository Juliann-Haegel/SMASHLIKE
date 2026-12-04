// Vérification dans Chromium au format iPhone paysage, avec une manette simulée.
const { chromium } = require('playwright');
const path = require('path');
const OUT = process.argv[2] || '.';
(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 844, height: 390 }, deviceScaleFactor: 2, hasTouch: true });
  const errors = [];
  page.on('pageerror', e => errors.push('pageerror: ' + e.message));
  page.on('console', m => { if (m.type() === 'error') errors.push('console: ' + m.text()); });
  await page.addInitScript(() => {
    const pad = { id: 'Manette simulée', index: 0, connected: true, mapping: 'standard', axes: [0, 0, 0, 0], buttons: Array.from({ length: 17 }, () => ({ pressed: false, value: 0 })), timestamp: 0 };
    window.__pad = pad; window.__padOn = false;
    navigator.getGamepads = () => (window.__padOn ? [pad] : []);
    window.__press = (i, v) => { pad.buttons[i] = { pressed: v, value: v ? 1 : 0 }; };
  });
  await page.goto('file://' + path.resolve(__dirname, '../index.html'));
  const shot = n => page.screenshot({ path: path.join(OUT, n + '.png') });
  const tap = async (i, ms = 80) => { await page.evaluate(i => window.__press(i, true), i); await page.waitForTimeout(ms); await page.evaluate(i => window.__press(i, false), i); await page.waitForTimeout(80); };
  await page.waitForTimeout(1500); await shot('1-titre');
  await page.evaluate(() => { window.__padOn = true; });
  await tap(0); await page.waitForTimeout(300); await shot('2-preparation');
  await tap(13); await tap(13); await tap(13); await tap(15); await tap(15); await shot('2b-preparation');
  await tap(9); await page.waitForTimeout(1200); await shot('3-decompte');
  await page.waitForTimeout(2500);
  // manette réelle simulée : Y + B ensemble → petit saut + aérienne ; X tenu puis Y → double saut
  const frames = (script, n) => page.evaluate(({ script, n }) => new Promise(res => {
    const out = [], f = window.__app.game.fighters[0]; let i = 0; const steps = JSON.parse(script);
    const tick = () => { for (const s of steps) if (s[0] === i) { if (s[1] === 'axis') window.__pad.axes[s[2]] = s[3]; else window.__press(s[1], s[2]); }
      out.push(f.state + (f.move ? ':' + f.move.name : '') + '/' + Math.round(f.y) + '/j' + f.jumps); if (++i < n) requestAnimationFrame(tick); else res(out); };
    requestAnimationFrame(tick);
  }), { script: JSON.stringify(script), n });
  await page.evaluate(() => { const A = window.__app, g = A.game; A.__ai = A.ais[1]; A.ais[1] = { act: () => window.__dbg.blankRaw() }; g.fighters[1].x = 380; const f = g.fighters[0]; f.x = -250; f.y = 0; f.pct = 0; f.grounded = true; f.plat = g.main; f.lvx = f.lvy = f.vx = f.vy = 0; g.setState(f, 'ground'); });
  await page.waitForTimeout(300);
  let log = await frames([[1, 3, true], [1, 1, true], [5, 3, false], [5, 1, false]], 16);
  console.log('Y+B        :', log.filter((v, i) => i % 2 === 1).join(' '));
  await page.waitForTimeout(900);
  await page.evaluate(() => { const g = window.__app.game; g.fighters[1].x = 380; g.fighters[1].pct = 0; });
  log = await frames([[1, 2, true], [22, 3, true], [30, 3, false], [30, 2, false]], 30);
  console.log('X puis Y   :', log.filter((v, i) => i % 3 === 0).join(' '));
  const t0 = await page.evaluate(() => window.__app.tick); await page.waitForTimeout(2000);
  console.log('cadence    :', ((await page.evaluate(() => window.__app.tick)) - t0) / 2, 'pas/s');
  await page.evaluate(() => { window.__app.ais[1] = window.__app.__ai; });
  await page.waitForTimeout(600);
  // quelques actions à la manette : courir, sauter, attaquer
  await page.evaluate(() => { window.__pad.axes[0] = 1; }); await page.waitForTimeout(500);
  await tap(3, 200); await tap(1); await page.waitForTimeout(300);
  await page.evaluate(() => { window.__pad.axes[0] = 0; window.__pad.axes[2] = 1; }); await page.waitForTimeout(150); await shot('4-combat');
  await page.evaluate(() => { window.__pad.axes[2] = 0; });
  const st = await page.evaluate(() => { const g = window.__app.game; return g.fighters.map(f => ({ c: f.ch.id, x: Math.round(f.x), y: Math.round(f.y), s: f.state, pct: f.pct })); });
  console.log('état', JSON.stringify(st));
  await page.waitForTimeout(6000); await shot('5-combat');
  await tap(9); await page.waitForTimeout(200); await shot('6-pause');
  await tap(13); await tap(13); await tap(0); await page.waitForTimeout(200); await shot('7-commandes');
  await tap(0); await tap(9);
  // accélère jusqu'à la fin : P1 inactif, l'IA gagne
  await page.evaluate(() => { const g = window.__app.game; for (const f of g.fighters) if (f.kind === 'human') { f.stocks = 1; f.pct = 250; } });
  for (let i = 0; i < 40; i++) { await page.waitForTimeout(1000); if (await page.evaluate(() => window.__app.screen) === 'results') break; }
  await shot('8-resultats');
  // tactile
  await page.evaluate(() => { window.__padOn = false; });
  await page.touchscreen.tap(520, 330); await page.waitForTimeout(4500);
  await page.touchscreen.tap(780, 250); await page.waitForTimeout(300); await shot('9-tactile');
  console.log('écran', await page.evaluate(() => window.__app.screen), 'erreurs', errors.length ? errors : 'aucune');
  await browser.close();
})();
