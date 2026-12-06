// Plein écran : demandé au premier geste, bouton sur l'écran titre, touche F.   node test/plein.js [dossier de captures]
const { chromium } = require('playwright');
const path = require('path');
(async () => {
  const browser = await chromium.launch(); const errors = []; let fails = 0;
  const ok = (name, c, info) => { console.log((c ? '  ok   ' : '  ÉCHEC ') + name + (info !== undefined ? '  → ' + info : '')); if (!c) fails++; };
  const page = await browser.newPage({ viewport: { width: 844, height: 390 }, deviceScaleFactor: 2 });
  page.on('pageerror', e => errors.push(e.message));
  await page.addInitScript(() => { window.__fullTest = true; });
  await page.goto('file://' + path.resolve(__dirname, '../index.html')); await page.waitForTimeout(600);
  const st = () => page.evaluate(() => ({ on: !!document.fullscreenElement, screen: window.__app.screen, w: innerWidth, h: innerHeight }));
  let s = await st(); ok('au chargement : pas de plein écran sans geste', !s.on && s.screen === 'title');
  if (process.argv[2]) await page.screenshot({ path: path.join(process.argv[2], 'plein-titre.png') });
  await page.mouse.click(820 - 60, 28); await page.waitForTimeout(400); s = await st();
  ok('bouton « Plein écran » de l’écran titre : plein écran, et on reste sur le titre', s.on && s.screen === 'title', JSON.stringify(s));
  if (process.argv[2]) await page.screenshot({ path: path.join(process.argv[2], 'plein-titre-on.png') });
  await page.keyboard.press('KeyF'); await page.waitForTimeout(400); s = await st(); ok('touche F : on en sort', !s.on, JSON.stringify(s));
  await page.mouse.click(300, 200); await page.waitForTimeout(400); s = await st();
  ok('après un refus ou une sortie, le jeu ne le redemande pas tout seul', !s.on, JSON.stringify(s));
  await page.close();
  const p2 = await browser.newPage({ viewport: { width: 844, height: 390 } }); p2.on('pageerror', e => errors.push(e.message));
  await p2.addInitScript(() => { window.__fullTest = true; });
  await p2.goto('file://' + path.resolve(__dirname, '../index.html')); await p2.waitForTimeout(600);
  await p2.mouse.click(300, 200); await p2.waitForTimeout(500);
  s = await p2.evaluate(() => ({ on: !!document.fullscreenElement, screen: window.__app.screen }));
  ok('premier appui ailleurs : le jeu passe en plein écran de lui-même et avance au menu', s.on && s.screen !== 'title', JSON.stringify(s));
  console.log('erreurs', errors.length ? errors.join('\n') : 'aucune', fails ? `\n${fails} ÉCHEC(S)` : '\nTout est bon.'); await browser.close(); process.exit(fails || errors.length ? 1 : 0);
})();
