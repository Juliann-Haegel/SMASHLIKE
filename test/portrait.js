// Téléphone en portrait : le jeu reste en paysage, tourné d'un quart de tour, et les touchers tombent au bon endroit.   node test/portrait.js [dossier]
const { chromium } = require('playwright');
const path = require('path');
(async () => {
  const browser = await chromium.launch(); const errors = []; let fails = 0;
  const ok = (name, c, info) => { console.log((c ? '  ok   ' : '  ÉCHEC ') + name + (info !== undefined ? '  → ' + info : '')); if (!c) fails++; };
  for (const side of [1, -1]) {
    const page = await browser.newPage({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
    page.on('pageerror', e => errors.push(e.message));
    await page.addInitScript(side => { try { localStorage.clear(); localStorage.setItem('eclats-cote', String(side)); } catch (e) {} window.__rotTest = true; }, side);
    await page.goto('file://' + path.resolve(__dirname, '../index.html')); await page.waitForTimeout(700);
    const st = () => page.evaluate(() => { const V = window.__dbg.View, A = window.__app; return { W: V.W, H: V.H, rot: V.rot, screen: A.screen, p1: A.cfg.p1 }; });
    const at = (gx, gy) => (side > 0 ? [390 - gy, gx] : [gy, 844 - gx]);            // point du jeu → point de l'écran en portrait
    let s = await st(); ok(`côté ${side} : en portrait le jeu garde un cadre paysage`, s.W === 844 && s.H === 390 && s.rot === side, JSON.stringify(s));
    if (process.argv[2]) await page.screenshot({ path: path.join(process.argv[2], `portrait-titre${side}.png`) });
    await page.touchscreen.tap(...at(420, 120)); await page.waitForTimeout(500); s = await st();
    ok(`côté ${side} : un toucher passe l'écran titre`, s.screen === 'setup', s.screen);
    const ids = await page.evaluate(() => window.__dbg.CHAR_IDS), before = s.p1;
    const cell = k => page.evaluate(k => { const r = window.__app.regions[k]; return [r.x + r.w / 2, r.y + r.h / 2]; }, k);      // centre d'une case de la grille, en coordonnées du jeu
    let k = (ids.indexOf(before) + 3) % ids.length, c = await cell(k);
    await page.touchscreen.tap(...at(c[0], c[1])); await page.waitForTimeout(500); s = await st();
    ok(`côté ${side} : toucher une case de la grille prend ce combattant`, s.p1 === ids[k], before + ' → ' + s.p1 + ' (voulu ' + ids[k] + ')');
    if (process.argv[2]) await page.screenshot({ path: path.join(process.argv[2], `portrait-menu${side}.png`) });
    await page.setViewportSize({ width: 844, height: 390 }); await page.waitForTimeout(400); s = await st();
    ok(`côté ${side} : de retour en paysage, plus de rotation`, s.W === 844 && s.H === 390 && s.rot === 0, JSON.stringify(s));
    k = (k + 5) % ids.length; c = await cell(k);
    await page.touchscreen.tap(c[0], c[1]); await page.waitForTimeout(500); const p2 = (await st()).p1;
    ok(`côté ${side} : les touchers en paysage tombent toujours juste`, p2 === ids[k], s.p1 + ' → ' + p2);
    await page.close();
  }
  console.log('erreurs', errors.length ? errors.join('\n') : 'aucune', fails ? `\n${fails} ÉCHEC(S)` : '\nTout est bon.'); await browser.close(); process.exit(fails || errors.length ? 1 : 0);
})();
