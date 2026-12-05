// Planche de présentation d'un combattant : ses tenues, puis ses coups marquants.  node test/apercu.js <fichier.png> <perso>
const { chromium } = require('playwright');
const path = require('path');
const OUT = process.argv[2] || 'apercu.png', ID = process.argv[3] || 'rotin';
(async () => {
  const browser = await chromium.launch(); const page = await browser.newPage({ viewport: { width: 1600, height: 1000 }, deviceScaleFactor: 2 });
  const errors = []; page.on('pageerror', e => errors.push(e.message + '\n' + e.stack));
  await page.goto('file://' + path.resolve(__dirname, '../index.html')); await page.waitForTimeout(300);
  await page.evaluate(() => { for (const k of ['brute', 'blade', 'ape', 'gorilla', 'robot', 'pantin']) window.__dbg.g3model(k); }); await page.waitForTimeout(1200);
  const url = await page.evaluate(({ id }) => {
    const D = window.__dbg, K = 2, cv = document.createElement('canvas'); cv.width = 1600 * K; cv.height = 1000 * K;
    const ctx = cv.getContext('2d'); ctx.scale(K, K); const bg = ctx.createLinearGradient(0, 0, 0, 1000); bg.addColorStop(0, '#1d2440'); bg.addColorStop(1, '#3a2a55'); ctx.fillStyle = bg; ctx.fillRect(0, 0, 1600, 1000);
    D.View.debug = false; D.View.g3d = true;
    const g = new D.Game({ stage: 'socle', stocks: 3, time: 0, players: [{ char: id, kind: 'human' }, { char: 'kael', kind: 'cpu' }] }); g.intro = 0; g.fighters[1].x = 5000;
    const f = g.fighters[0], M = f.ch.moves, ch = f.ch, n = ch.look.skins.length + 1;
    const base = { x: 0, y: 0, vx: 0, vy: 0, lvx: 0, lvy: 0, facing: 1, grounded: true, state: 'ground', gm: 'stand', move: null, t: 0, crouch: false, tumble: false, flash: 0, charge: 0, fxJ: 0, alt: 0 };
    const draw = (x, y, sc, o, label) => {
      ctx.save(); ctx.translate(x, y); ctx.strokeStyle = 'rgba(255,255,255,0.22)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(-70 * sc / 2, 0); ctx.lineTo(110 * sc / 2, 0); ctx.stroke();
      if (label) { ctx.fillStyle = '#e8ecff'; ctx.font = '600 17px system-ui, sans-serif'; ctx.textAlign = 'center'; ctx.fillText(label, 12, 30); }
      ctx.scale(sc, sc); Object.assign(f, base, o); g.frame += 9; D.drawFighter(ctx, f, g, { noTag: true }); ctx.restore();
    };
    ctx.fillStyle = '#ffffff'; ctx.font = '800 44px system-ui, sans-serif'; ctx.fillText(ch.name + ' — ' + ch.title.toLowerCase(), 50, 70);
    ctx.fillStyle = '#c9d1ff'; ctx.font = '500 19px system-ui, sans-serif'; ctx.fillText('Mannequin et animations du pack KayKit Character Animations (CC0) · quatre tenues', 52, 104);
    const names = ['Classique', 'Tenue 2', 'Tenue 3', 'Tenue 4'];
    for (let i = 0; i < n; i++) draw(170 + i * 372, 450, 2.8, { alt: i }, names[i]);
    const atk = (name, t, o) => Object.assign({ state: 'attack', move: M[name], mt: t, t, grounded: !M[name].air }, o), s = m => M[m].parts[0].s, e = m => M[m].parts[0].e;
    const cells = [['Pique', atk('jab', 5)], ['Coup puissant', atk('fsmash', e('fsmash'))], ['Vers le haut', atk('usmash', e('usmash') - 1)],
      ['Moulinet aérien', atk('nair', 5, { y: -34 })], ['Piqué', atk('dair', 15, { y: -44 })], ['Javelot', atk('nspecial', 17)], ['Bâton en travers', atk('dspecial', 10)], ['Hélice', atk('uspecial', 16, { grounded: false, y: -40 })]];
    cells.forEach(([label, o], i) => draw(100 + i * 195, 900, 1.45, o, label));
    return cv.toDataURL('image/png');
  }, { id: ID });
  require('fs').writeFileSync(OUT, Buffer.from(url.split(',')[1], 'base64'));
  console.log('erreurs', errors.length ? errors.join('\n') : 'aucune'); await browser.close();
})();
