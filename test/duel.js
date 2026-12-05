// Vrai combat dans la page, les deux côtés joués par l'ordinateur : captures régulières et erreurs.  node test/duel.js <dossier> <perso1> <perso2> [secondes]
const { chromium } = require('playwright');
const path = require('path');
const OUT = process.argv[2] || '.', P1 = process.argv[3] || 'rotin', P2 = process.argv[4] || 'garok', SEC = +process.argv[5] || 20;
(async () => {
  const browser = await chromium.launch();
  const ctx = await browser.newContext({ viewport: { width: 844, height: 390 }, deviceScaleFactor: 2 });
  await ctx.addInitScript(({ p1, p2 }) => {
    try { localStorage.setItem('eclats-cfg', JSON.stringify({ p1, p2, fx: 2, opp: 'cpu', level: 9, stage: 'socle' })); } catch (e) { /* rien */ }
    const pad = { id: 'Manette simulée', index: 0, connected: true, mapping: 'standard', axes: [0, 0, 0, 0], buttons: Array.from({ length: 17 }, () => ({ pressed: false, value: 0 })), timestamp: 0 };
    window.__pad = pad; window.__padOn = false; navigator.getGamepads = () => (window.__padOn ? [pad] : []);
    window.__press = (i, v) => { pad.buttons[i] = { pressed: v, value: v ? 1 : 0 }; };
  }, { p1: P1, p2: P2 });
  const page = await ctx.newPage(); const errors = []; page.on('pageerror', e => errors.push(e.message + '\n' + e.stack));
  await page.goto('file://' + path.resolve(__dirname, '../index.html'));
  const tap = async i => { await page.evaluate(i => window.__press(i, true), i); await page.waitForTimeout(80); await page.evaluate(i => window.__press(i, false), i); await page.waitForTimeout(80); };
  await page.waitForTimeout(1500); await page.evaluate(() => { window.__padOn = true; });
  await tap(0); await page.waitForTimeout(500); await page.screenshot({ path: path.join(OUT, 'duel-0-preparation.png') });
  await tap(9); await page.waitForTimeout(3600);
  await page.evaluate(() => { const A = window.__app, D = window.__dbg; A.game.fighters[0].kind = 'cpu'; A.game.fighters[0].level = 9; A.ais[0] = new D.AI(9); });
  const seen = {};
  for (let i = 1; i <= SEC; i++) {
    await page.waitForTimeout(1000);
    const st = await page.evaluate(() => { const g = window.__app.game; return g ? g.fighters.map(f => f.state + (f.move ? ':' + f.move.name : '')) : []; });
    if (st[0]) seen[st[0]] = 1;
    if (i % Math.max(1, Math.round(SEC / 6)) === 0) await page.screenshot({ path: path.join(OUT, `duel-${i}.png`) });
  }
  console.log('états vus :', Object.keys(seen).join(' '));
  console.log('écran', await page.evaluate(() => window.__app.screen), 'erreurs', errors.length ? errors.join('\n') : 'aucune'); await browser.close();
})();
