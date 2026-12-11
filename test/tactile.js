// Tactile : hors commandes de combat le tap natif doit passer (un « click » suit), sans compter deux fois ; en combat les commandes le bloquent.   node test/tactile.js
const { chromium } = require('playwright');
const path = require('path');
(async () => {
  const browser = await chromium.launch(); const errors = []; let fails = 0;
  const ok = (name, c, info) => { console.log((c ? '  ok   ' : '  ÉCHEC ') + name + (info !== undefined ? '  → ' + info : '')); if (!c) fails++; };
  const page = await browser.newPage({ viewport: { width: 844, height: 390 }, hasTouch: true });
  page.on('pageerror', e => errors.push(e.message));
  await page.addInitScript(() => { try { localStorage.clear(); } catch (e) {} window.__clicks = 0; window.addEventListener('click', () => window.__clicks++, true); });
  await page.goto('file://' + path.resolve(__dirname, '../index.html')); await page.waitForTimeout(700);
  const st = () => page.evaluate(() => ({ screen: window.__app.screen, clicks: window.__clicks, p1: window.__app.cfg.p1, sel: window.__app.sel }));
  await page.touchscreen.tap(420, 120); await page.waitForTimeout(500); let s = await st();
  ok('écran titre : le tap passe au système (un clic suit) et on arrive à la préparation', s.screen === 'setup' && s.clicks === 1, JSON.stringify(s));
  const ids = await page.evaluate(() => window.__dbg.CHAR_IDS), cell = k => page.evaluate(k => { const r = window.__app.regions[k]; return { x: r.x + r.w / 2, y: r.y + r.h / 2 }; }, k);
  let k = (ids.indexOf(s.p1) + 3) % ids.length, c = await cell(k); await page.touchscreen.tap(c.x, c.y); await page.waitForTimeout(500); s = await st();
  ok('choix : un tap sur une case de la grille prend ce combattant, une seule fois', s.p1 === ids[k] && s.clicks === 2, JSON.stringify({ voulu: ids[k], p1: s.p1, clicks: s.clicks }));
  k = (k + 5) % ids.length; c = await cell(k); await page.mouse.click(c.x, c.y); await page.waitForTimeout(1200); await page.mouse.click(c.x, c.y); await page.waitForTimeout(300); const p2 = (await st()).p1;
  ok('la souris fonctionne toujours (hors de la seconde qui suit un toucher)', p2 === ids[k], s.p1 + ' → ' + p2);
  await page.keyboard.press('Escape', { delay: 50 }); await page.waitForTimeout(300); await page.evaluate(() => { window.__app.game.intro = 0; }); await page.waitForTimeout(1200);
  const c0 = (await st()).clicks, lay = await page.evaluate(() => { const A = window.__app; return { screen: A.screen, W: innerWidth, H: innerHeight }; });
  await page.touchscreen.tap(150, 300); await page.waitForTimeout(400); s = await st();
  ok('combat : toucher la zone du stick ne déclenche pas de clic (geste réservé au jeu)', lay.screen === 'fight' && s.clicks === c0, JSON.stringify({ c0, clicks: s.clicks }));
  await page.touchscreen.tap(420, 60); await page.waitForTimeout(400); s = await st();
  ok('combat : toucher une zone libre laisse passer le tap', s.clicks === c0 + 1 && s.screen === 'fight', JSON.stringify({ c0, clicks: s.clicks }));
  // lancé depuis l'écran d'accueil d'un iPhone : la manette n'est interrogée qu'après le premier clic du système
  const pg = await browser.newPage({ viewport: { width: 844, height: 390 }, hasTouch: true }); pg.on('pageerror', e => errors.push(e.message));
  await pg.addInitScript(() => {
    Object.defineProperty(navigator, 'standalone', { value: true }); window.__calls = 0;
    const pad = { id: 'Manette simulée', index: 0, connected: true, mapping: 'standard', axes: [0, 0, 0, 0], buttons: Array.from({ length: 17 }, () => ({ pressed: false, value: 0 })), timestamp: 0 };
    navigator.getGamepads = () => { window.__calls++; return [pad]; };
  });
  await pg.goto('file://' + path.resolve(__dirname, '../index.html')); await pg.waitForTimeout(900);
  let q = await pg.evaluate(() => ({ calls: window.__calls, screen: window.__app.screen }));
  ok('appli de l’écran d’accueil : aucune demande de manette avant le premier toucher', q.calls === 0 && q.screen === 'title', JSON.stringify(q));
  await pg.touchscreen.tap(420, 120); await pg.waitForTimeout(900);
  q = await pg.evaluate(() => ({ calls: window.__calls, screen: window.__app.screen }));
  ok('après un toucher, la manette est interrogée', q.calls > 10 && q.screen === 'setup', JSON.stringify(q));
  await pg.close();
  console.log('erreurs', errors.length ? errors.join('\n') : 'aucune', fails ? `\n${fails} ÉCHEC(S)` : '\nTout est bon.'); await browser.close(); process.exit(fails || errors.length ? 1 : 0);
})();
