// Écran de choix des combattants : grille, curseur à la manette, et tous les réglages atteignables depuis cet écran.
const { chromium } = require('playwright');
const path = require('path');
(async () => {
  const browser = await chromium.launch(); let fails = 0; const errors = [];
  const ok = (name, cond, info) => { console.log((cond ? '  ok   ' : '  ÉCHEC ') + name + (info !== undefined ? '  → ' + info : '')); if (!cond) fails++; };
  const page = await browser.newPage({ viewport: { width: 844, height: 390 }, deviceScaleFactor: 1 });
  page.on('pageerror', e => errors.push(e.message));
  await page.addInitScript(() => {
    try { localStorage.clear(); } catch (e) {}
    const pad = { id: 'Manette simulée', index: 0, connected: true, mapping: 'standard', axes: [0, 0, 0, 0], buttons: Array.from({ length: 17 }, () => ({ pressed: false, value: 0 })), timestamp: 0 };
    window.__pad = pad; navigator.getGamepads = () => [pad]; window.__press = (i, v) => { pad.buttons[i] = { pressed: v, value: v ? 1 : 0 }; };
  });
  await page.goto('file://' + path.resolve(__dirname, '../index.html')); await page.waitForTimeout(900);
  const press = async i => { await page.evaluate(i => window.__press(i, true), i); await page.waitForTimeout(90); await page.evaluate(i => window.__press(i, false), i); await page.waitForTimeout(110); };
  const st = () => page.evaluate(() => { const A = window.__app, S = window.__dbg.Sel(); return { screen: A.screen, cfg: JSON.parse(JSON.stringify(A.cfg)), x: S.x, y: S.y, slot: S.slot, n: A.regions.length }; });
  const at = k => page.evaluate(k => { const A = window.__app, r = A.regions[k], S = window.__dbg.Sel(); S.x = r.x + r.w / 2; S.y = r.y + r.h / 2; }, k);
  const ids = await page.evaluate(() => window.__dbg.CHAR_IDS), nc = ids.length + 1;
  const th = await page.evaluate(() => window.__dbg.thumbs());
  ok('une vignette par combattant, image chargée (sinon : node tools/vignettes.js)', th.ok && ids.every(id => th.ids.includes(id)), th.ids.length + ' vignettes pour ' + ids.length + ' combattants');
  await press(0); await page.waitForTimeout(300); let s = await st();
  const r0 = await page.evaluate(k => { const r = window.__app.regions[k]; return r; }, ids.indexOf(s.cfg.p1));
  ok('A sur l’écran titre ouvre le choix, curseur posé sur ton combattant', s.screen === 'setup' && s.x > r0.x && s.x < r0.x + r0.w && s.y > r0.y && s.y < r0.y + r0.h, s.screen + ' ' + Math.round(s.x) + ',' + Math.round(s.y));
  ok('la grille montre tout le monde, plus « aléatoire »', s.n >= nc + 12, s.n + ' zones pour ' + nc + ' cases');
  // le stick déplace le curseur, proportionnellement
  await page.evaluate(() => { window.__dbg.Sel().x = 200; window.__dbg.Sel().y = 150; window.__pad.axes[0] = 1; }); await page.waitForTimeout(250);
  await page.evaluate(() => { window.__pad.axes[0] = 0; }); await page.waitForTimeout(80); const full = (await st()).x - 200;
  await page.evaluate(() => { window.__dbg.Sel().x = 200; window.__pad.axes[0] = 0.5; }); await page.waitForTimeout(250);
  await page.evaluate(() => { window.__pad.axes[0] = 0; }); await page.waitForTimeout(80); const half = (await st()).x - 200;
  ok('le stick déplace le curseur, lentement à mi-course', full > 80 && half > 5 && half < full * 0.6, 'à fond ' + Math.round(full) + ' px, à moitié ' + Math.round(half) + ' px');
  await page.evaluate(() => { window.__pad.axes[1] = 1; }); await page.waitForTimeout(1500); await page.evaluate(() => { window.__pad.axes[1] = 0; }); s = await st();
  ok('le curseur reste dans l’écran', s.y < 390 && s.y > 300, 'y ' + Math.round(s.y));
  await page.evaluate(() => { window.__dbg.Sel().x = 200; window.__dbg.Sel().y = 150; }); await page.evaluate(() => window.__press(15, true)); await page.waitForTimeout(300); await page.evaluate(() => window.__press(15, false));
  ok('la croix directionnelle le déplace aussi', (await st()).x > 215, 'x ' + Math.round((await st()).x));
  // A choisit pour le joueur actif, X pour l'autre, les gâchettes changent de joueur
  await at(4); await press(0); s = await st(); ok('A sur une case : ton combattant', s.cfg.p1 === ids[4], s.cfg.p1);
  await at(7); await press(2); s = await st(); ok('X sur une case : le combattant adverse', s.cfg.p2 === ids[7] && s.cfg.p1 === ids[4], s.cfg.p1 + ' / ' + s.cfg.p2);
  await press(5); s = await st(); ok('une gâchette passe la main à l’adversaire', s.slot === 1, 'joueur actif ' + s.slot);
  await at(2); await press(0); s = await st(); ok('A choisit alors pour l’adversaire', s.cfg.p2 === ids[2] && s.cfg.p1 === ids[4], s.cfg.p1 + ' / ' + s.cfg.p2);
  await at(nc - 1); await press(0); s = await st(); ok('case « ? » : adversaire aléatoire', s.cfg.p2 === 'random', s.cfg.p2);
  await press(4); await at(nc - 1); await press(0); s = await st(); ok('case « ? » pour soi : un combattant tiré tout de suite', s.slot === 0 && ids.includes(s.cfg.p1) && s.cfg.p1 !== ids[4], s.cfg.p1);
  // tout est atteignable d'ici : chaque réglage change d'un clic, et les trois boutons mènent ailleurs
  const base = { p1: ids[0], p2: ids[1], skin1: 0, skin2: 0, opp: 'cpu', level: 4, stage: 'socle', stocks: 3, time: 7, fx: 2, cadre: 1 }, changed = new Set(), screens = new Set();
  for (let k = nc; k < 80; k++) {
    await page.evaluate(b => { const A = window.__app; Object.assign(A.cfg, b); A.screen = 'setup'; A.paused = false; A.game = null; window.__dbg.Sel().slot = 0; }, base); await page.waitForTimeout(90);
    const n = (await st()).n; if (k >= n) break;
    await at(k); await press(0); s = await st();
    for (const key in base) if (s.cfg[key] !== base[key]) changed.add(key);
    if (s.screen !== 'setup') screens.add(s.screen);
  }
  const need = ['skin1', 'skin2', 'opp', 'level', 'stage', 'stocks', 'time', 'fx', 'cadre'];
  ok('chaque réglage se change d’un clic depuis cet écran', need.every(k => changed.has(k)), [...changed].join(' '));
  ok('commandes, aide et combat s’ouvrent depuis cet écran', ['controls', 'help', 'fight'].every(k => screens.has(k)), [...screens].join(' '));
  await page.evaluate(b => { const A = window.__app; Object.assign(A.cfg, b); A.screen = 'setup'; A.game = null; }, base); await page.waitForTimeout(150);
  await press(9); await page.waitForTimeout(400); s = await page.evaluate(() => ({ screen: window.__app.screen, a: window.__app.game && window.__app.game.fighters.map(f => f.ch.id || f.ch.name) }));
  ok('Start lance le combat', s.screen === 'fight', JSON.stringify(s));
  console.log('erreurs', errors.length ? errors.join('\n') : 'aucune', fails ? `\n${fails} ÉCHEC(S)` : '\nTout est bon.'); await browser.close(); process.exit(fails || errors.length ? 1 : 0);
})();
