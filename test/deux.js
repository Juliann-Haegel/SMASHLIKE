// Deux joueurs sur le même écran, deux manettes : un curseur par joueur sur l'écran de choix, échange des manettes, et chacun commande son combattant.
// node test/deux.js [dossier]   (avec un dossier : capture de l'écran de choix)
const { chromium } = require('/opt/node22/lib/node_modules/playwright'); const path = require('path');
const out = process.argv[2];
(async () => {
  const browser = await chromium.launch(); let bad = 0; const errs = [];
  const ok = (name, c, info) => { console.log((c ? '  ok   ' : '  ÉCHEC ') + name + (info !== undefined ? '  → ' + info : '')); if (!c) bad++; };
  const page = await browser.newPage({ viewport: { width: 844, height: 390 }, deviceScaleFactor: out ? 2 : 1 }); page.on('pageerror', e => errs.push(e.message));
  await page.addInitScript(() => {
    try { localStorage.clear(); } catch (e) {}
    const mk = i => ({ id: 'Manette simulée ' + (i + 1), index: i, connected: true, mapping: 'standard', axes: [0, 0, 0, 0], buttons: Array.from({ length: 17 }, () => ({ pressed: false, value: 0 })), timestamp: 0 });
    window.__pads = [mk(0), mk(1)]; window.__np = 2; navigator.getGamepads = () => window.__pads.slice(0, window.__np);
    window.__press = (k, i, v) => { window.__pads[k].buttons[i] = { pressed: v, value: v ? 1 : 0 }; };
  });
  await page.goto('file://' + path.resolve(__dirname, '../index.html')); await page.waitForTimeout(900);
  const press = async (k, i) => { await page.evaluate(([k, i]) => window.__press(k, i, true), [k, i]); await page.waitForTimeout(90); await page.evaluate(([k, i]) => window.__press(k, i, false), [k, i]); await page.waitForTimeout(110); };
  const st = () => page.evaluate(() => { const A = window.__app, S = window.__dbg.Sel(), S2 = window.__dbg.Sel2(); return { screen: A.screen, p1: A.cfg.p1, p2: A.cfg.p2, opp: A.cfg.opp, x: S.x, y: S.y, x2: S2.x, y2: S2.y, dual: !!S.dual, swap: !!A.padSwap }; });
  await page.mouse.click(420, 200); await page.waitForTimeout(400); await press(0, 0); await page.waitForTimeout(300);
  await page.evaluate(() => { const A = window.__app; A.cfg.opp = 'human'; A.cfg.p1 = 'kael'; A.cfg.p2 = 'tonk'; A.screen = 'setup'; }); await page.waitForTimeout(300);
  let s = await st(); ok('deux manettes, adversaire « Joueur 2 » : un curseur par joueur', s.screen === 'setup' && s.dual, JSON.stringify(s));
  const ids = await page.evaluate(() => window.__dbg.CHAR_IDS);
  const cell = id => page.evaluate(k => { const r = window.__app.regions[k]; return { x: r.x + r.w / 2, y: r.y + r.h / 2 }; }, ids.indexOf(id));
  // la manette 2 pousse son stick : seul le curseur de J2 bouge
  await page.evaluate(() => { window.__pads[1].axes[0] = 1; }); await page.waitForTimeout(250); await page.evaluate(() => { window.__pads[1].axes[0] = 0; }); await page.waitForTimeout(100);
  let t = await st(); ok('le stick de la manette 2 ne déplace que le curseur de J2', t.x2 > s.x2 + 20 && Math.abs(t.x - s.x) < 1, `J1 ${Math.round(s.x)}→${Math.round(t.x)}, J2 ${Math.round(s.x2)}→${Math.round(t.x2)}`);
  // chacun choisit avec son bouton A
  let c = await cell('aldric'); await page.evaluate(c => { const S2 = window.__dbg.Sel2(); S2.x = c.x; S2.y = c.y; }, c); await press(1, 0);
  c = await cell('sylve'); await page.evaluate(c => { const S = window.__dbg.Sel(); S.x = c.x; S.y = c.y; }, c); await press(0, 0);
  t = await st(); ok('A sur la manette 2 choisit pour J2, A sur la manette 1 pour J1', t.p1 === 'sylve' && t.p2 === 'aldric', t.p1 + ' / ' + t.p2);
  if (out) await page.screenshot({ path: path.join(out, 'deux.png') });
  // combat : chaque manette commande son combattant
  await press(1, 9); await page.waitForFunction(() => window.__app.game && window.__app.screen === 'fight', null, { timeout: 20000 });
  await page.evaluate(() => { window.__app.game.intro = 0; }); await page.waitForTimeout(200);
  const pos = () => page.evaluate(() => window.__app.game.fighters.map(f => ({ x: Math.round(f.x), kind: f.kind, id: f.ch.id })));
  let a = await pos(); await page.evaluate(() => { window.__pads[1].axes[0] = -1; }); await page.waitForTimeout(500); await page.evaluate(() => { window.__pads[1].axes[0] = 0; }); let b = await pos();
  ok('Start lance le combat avec deux joueurs humains', a.every(f => f.kind === 'human') && a[0].id === 'sylve' && a[1].id === 'aldric', JSON.stringify(a));
  ok('en combat, la manette 2 ne déplace que J2', b[1].x < a[1].x - 30 && Math.abs(b[0].x - a[0].x) < 3, `J1 ${a[0].x}→${b[0].x}, J2 ${a[1].x}→${b[1].x}`);
  // manettes échangées : la manette 2 commande J1
  await page.evaluate(() => { const A = window.__app; A.padSwap = true; A.game.fighters[0].x = -150; A.game.fighters[1].x = 150; }); a = await pos(); await page.evaluate(() => { window.__pads[1].axes[0] = 1; }); await page.waitForTimeout(280); await page.evaluate(() => { window.__pads[1].axes[0] = 0; }); b = await pos();
  ok('manettes échangées : la manette 2 commande J1', b[0].x > a[0].x + 30 && Math.abs(b[1].x - a[1].x) < 8, `J1 ${a[0].x}→${b[0].x}, J2 ${a[1].x}→${b[1].x}`);
  // une seule manette : curseur unique, comme avant
  await page.evaluate(() => { const A = window.__app; A.padSwap = false; window.__np = 1; A.screen = 'setup'; A.paused = false; }); await page.waitForTimeout(300);
  s = await st(); ok('avec une seule manette, on retrouve le curseur unique', !s.dual, JSON.stringify(s));
  console.log('erreurs', errs.length ? errs.join(' | ') : 'aucune'); await browser.close();
  console.log(bad || errs.length ? bad + ' échec(s)' : 'Tout est bon.'); process.exit(bad || errs.length ? 1 : 0);
})();
