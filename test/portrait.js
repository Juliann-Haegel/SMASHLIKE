// Téléphone en portrait : le jeu reste affiché en paysage, tourné d'un quart de tour ; l'image couvre tout l'écran (aucune bande au bord) et les touchers tombent au bon endroit.   node test/portrait.js [dossier]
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
    const st = () => page.evaluate(() => { const V = window.__dbg.View, A = window.__app; const b = document.querySelector('canvas').getBoundingClientRect(); return { W: V.W, H: V.H, rot: V.rot, screen: A.screen, p1: A.cfg.p1, box: [b.left, b.top, b.width, b.height].map(Math.round).join(',') }; });
    const at = (gx, gy) => (side > 0 ? [390 - gy, gx] : [gy, 844 - gx]);            // point du jeu → point de l'écran en portrait
    let s = await st(); ok(`côté ${side} : en portrait le jeu garde un cadre paysage`, s.W === 844 && s.H === 390 && s.rot === side, JSON.stringify(s));
    ok(`côté ${side} : l'image tournée couvre tout l'écran, bord à bord`, s.box === '0,0,390,844', s.box);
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
  // iPhone : la hauteur annoncée par la page est parfois trop courte ou en retard ; l'image doit quand même couvrir tout l'écran
  {
    const page = await browser.newPage({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
    page.on('pageerror', e => errors.push(e.message));
    await page.addInitScript(() => { try { localStorage.clear(); } catch (e) {} window.__rotTest = true; window.__short = 47; Object.defineProperty(window, 'innerHeight', { get: () => document.documentElement.clientHeight - window.__short, configurable: true }); });
    await page.goto('file://' + path.resolve(__dirname, '../index.html')); await page.waitForTimeout(700);
    const st = () => page.evaluate(() => { const V = window.__dbg.View, b = document.querySelector('canvas').getBoundingClientRect(); return { W: V.W, H: V.H, rot: V.rot, ih: window.innerHeight, box: [b.left, b.top, b.width, b.height].map(Math.round).join(',') }; });
    let s = await st(); ok('hauteur de page annoncée trop courte (797 au lieu de 844) : l’image couvre quand même tout l’écran', s.ih === 797 && s.W === 844 && s.box === '0,0,390,844', JSON.stringify(s));
    if (process.argv[2]) await page.screenshot({ path: path.join(process.argv[2], 'portrait-court.png') });
    await page.evaluate(() => { const V = window.__dbg.View; V.ww = 1; V.W = 1; }); await page.waitForTimeout(300); s = await st();
    ok('une taille périmée est corrigée d’elle-même à l’image suivante, sans événement', s.W === 844 && s.H === 390 && s.box === '0,0,390,844', JSON.stringify(s));
    await page.close();
  }
  console.log('erreurs', errors.length ? errors.join('\n') : 'aucune', fails ? `\n${fails} ÉCHEC(S)` : '\nTout est bon.'); await browser.close(); process.exit(fails || errors.length ? 1 : 0);
})();
