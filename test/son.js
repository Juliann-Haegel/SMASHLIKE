// Déblocage du son au toucher, avec les règles de l'iPhone : le son ne peut démarrer que dans la fin d'un toucher, un clic ou une touche — pas au début du toucher.
// node test/son.js [index.html]
const { chromium } = require('/opt/node22/lib/node_modules/playwright'); const path = require('path');
const file = path.resolve(process.argv[2] || path.join(__dirname, '..', 'index.html'));
(async () => {
  const browser = await chromium.launch(); let bad = 0; const errs = [];
  const ok = (name, c, info) => { console.log((c ? '  ok   ' : '  ÉCHEC ') + name + (info ? '  → ' + info : '')); if (!c) bad++; };
  const ctx = await browser.newContext({ viewport: { width: 844, height: 390 }, hasTouch: true, isMobile: true, userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Mobile/15E148 Safari/604.1' });
  const page = await ctx.newPage(); page.on('pageerror', e => errs.push(e.message));
  await page.addInitScript(() => {
    try { localStorage.clear(); } catch (e) {}
    window.__gest = false;                                                 // comme sur iPhone : un geste ne « compte » que pendant ces événements, pas au début du toucher ni après coup
    for (const ev of ['touchend', 'click', 'keydown']) { window.addEventListener(ev, () => { window.__gest = true; }, true); window.addEventListener(ev, () => { window.__gest = false; }, false); }
    const AC = window.AudioContext || window.webkitAudioContext, resume = AC.prototype.resume;
    AC.prototype.resume = function () { window.__resumes = (window.__resumes || 0) + 1; return window.__gest ? resume.call(this) : new Promise(() => {}); };
    window.AudioContext = class extends AC { constructor(...a) { super(...a); if (!window.__gest) this.suspend(); } };   // créé hors geste : il naît suspendu
  });
  await page.goto('file://' + file); await page.waitForTimeout(900);
  const st = () => page.evaluate(() => { const S = window.__dbg.Snd(); return { state: S.ac ? S.ac.state : 'aucun', diag: S.diag ? S.diag() : '', n: window.__resumes || 0 }; });
  const s0 = await st(); ok('avant tout toucher, le son attend', s0.state !== 'running', s0.state + ' · ' + s0.diag);
  await page.touchscreen.tap(420, 200); await page.waitForTimeout(500);
  const s1 = await st(); ok('après un seul toucher, le son tourne', s1.state === 'running', s1.state + ' · ' + s1.diag + ' · ' + s1.n + ' appel(s)');
  ok('la ligne de diagnostic l’annonce', s1.diag === 'son oui', s1.diag);
  await page.evaluate(() => window.__dbg.Snd().ac.suspend()); await page.waitForTimeout(200);     // interruption (appel, retour d'arrière-plan)
  const s2 = await st(); await page.touchscreen.tap(420, 200); await page.waitForTimeout(500);
  const s3 = await st(); ok('après une interruption, le toucher suivant relance le son', s2.state !== 'running' && s3.state === 'running', s2.state + ' → ' + s3.state);
  console.log('erreurs', errs.length ? errs.join(' | ') : 'aucune'); await browser.close();
  console.log(bad || errs.length ? bad + ' échec(s)' : 'Tout est bon.'); process.exit(bad || errs.length ? 1 : 0);
})();
