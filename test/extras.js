// Musique, mode entraînement et ralenti du coup fatal, dans un vrai navigateur.   node test/extras.js [dossier de captures]
const { chromium } = require('playwright');
const path = require('path');
const OUT = process.argv[2];
(async () => {
  const browser = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required'] }); let fails = 0; const errors = [];
  const ok = (name, cond, info) => { console.log((cond ? '  ok   ' : '  ÉCHEC ') + name + (info !== undefined ? '  → ' + info : '')); if (!cond) fails++; };
  const page = await browser.newPage({ viewport: { width: 844, height: 390 }, deviceScaleFactor: OUT ? 2 : 1 });
  page.on('pageerror', e => errors.push(e.message));
  await page.addInitScript(() => { try { localStorage.clear(); } catch (e) {} });
  await page.goto('file://' + path.resolve(__dirname, '../index.html')); await page.waitForTimeout(700);
  const shot = async n => { if (OUT) await page.screenshot({ path: path.join(OUT, n + '.png') }); };

  console.log('Musique');
  // chaque morceau rendu hors ligne (30 s) au réglage « Forte » : niveau de sortie mesuré
  const lv = await page.evaluate(async () => {
    const D = window.__dbg, out = {};
    for (const id in D.TRACKS) {
      const off = new OfflineAudioContext(1, 44100 * 30, 44100), M = Object.assign({}, D.Music), master = off.createGain(); master.gain.value = 0.5; master.connect(off.destination);
      M.ac = off; M.nbuf = null; M.cur = D.TRACKS[id]; M.bus = off.createGain(); M.bus.gain.value = D.Music.LEVELS[3] * (M.cur.vol || 1); M.bus.connect(master);
      const d = 15 / M.cur.bpm; for (let s = 0; 0.05 + s * d < 29.5; s++) M.sched(s, 0.05 + s * d);
      const buf = await off.startRendering(), x = buf.getChannelData(0); let pk = 0, sq = 0, quiet = 0, run = 0;
      for (let i = 0; i < x.length; i++) { const a = Math.abs(x[i]); if (a > pk) pk = a; sq += a * a; }
      for (let w = 0; w + 22050 < x.length; w += 22050) { let m = 0; for (let i = w; i < w + 22050; i++) m = Math.max(m, Math.abs(x[i])); if (m < 0.004) quiet++; }
      out[id] = { pk: +pk.toFixed(3), rms: +Math.sqrt(sq / x.length).toFixed(3), quiet };
    }
    return out;
  });
  for (const id in lv) ok(`${id} : du son du début à la fin, sans saturer`, lv[id].pk < 0.7 && lv[id].rms > 0.01 && lv[id].quiet <= 1, `crête ${lv[id].pk}, moyenne ${lv[id].rms}, demi-secondes muettes ${lv[id].quiet}`);
  // en jeu : le thème des menus démarre au premier geste, un morceau de combat est tiré au sort à chaque combat
  await page.mouse.click(420, 200); await page.waitForTimeout(1200);
  let m = await page.evaluate(() => { const D = window.__dbg, S = D.Snd(); return { state: S.ac && S.ac.state, id: D.Music.id, step: D.Music.step, screen: window.__app.screen }; });
  ok('au premier geste, le thème des menus joue', m.state === 'running' && m.id === 'menu' && m.step > 4, JSON.stringify(m));
  const ids = new Set();
  for (let i = 0; i < 6; i++) { await page.evaluate(() => { const A = window.__app; A.cfg.opp = 'cpu'; A.screen = 'setup'; }); await page.waitForTimeout(60); await page.keyboard.press('Escape', { delay: 50 }); await page.waitForFunction(() => window.__app.screen === 'fight'); await page.waitForTimeout(350);
    const q = await page.evaluate(() => ({ id: window.__dbg.Music.id, tr: window.__app.track, step: window.__dbg.Music.step })); ids.add(q.id); if (i === 0) { ok('en combat, un morceau de combat remplace le thème des menus', q.id === q.tr && q.id !== 'menu' && q.step > 0, JSON.stringify(q)); await page.waitForTimeout(500); await shot('titre-morceau'); } }
  ok('le morceau change d’un combat à l’autre', ids.size >= 3, [...ids].join(', '));
  await page.evaluate(() => { window.__app.cfg.music = 0; }); await page.waitForTimeout(500);
  const s0 = await page.evaluate(() => window.__dbg.Music.step); await page.waitForTimeout(500);
  ok('musique coupée : plus rien n’est programmé', await page.evaluate(s => window.__dbg.Music.step === s, s0));
  await page.evaluate(() => { window.__app.cfg.music = 2; });

  console.log('Entraînement');
  await page.evaluate(() => { const A = window.__app; Object.assign(A.cfg, { opp: 'train', p1: 'kael', p2: 'tonk', stage: 'socle', dummy: 'stand', dmg0: 60 }); A.screen = 'setup'; }); await page.waitForTimeout(400); await shot('choix-entrainement');
  await page.keyboard.press('Escape', { delay: 50 }); await page.waitForFunction(() => window.__app.screen === 'fight'); await page.waitForTimeout(1300);
  let t = await page.evaluate(() => { const A = window.__app, g = A.game, [a, d] = g.fighters; return { tr: g.training, stocks: a.stocks, time: g.timeLimit, pct: d.pct, dx: d.x, st: d.state, intro: g.intro }; });
  ok('entraînement : pas de chrono, vies infinies, mannequin immobile à 60 %', t.tr && t.stocks === 99 && !t.time && Math.abs(t.pct - 60) < 0.01 && t.st === 'ground' && t.intro === 0, JSON.stringify(t));
  // deux coups enchaînés : le compteur les additionne ; une fois le mannequin libre, le coup suivant repart à 1
  await page.evaluate(() => { const A = window.__app, g = A.game, [a, d] = g.fighters; a.x = d.x - 60; a.facing = 1; A.script = gg => { const r = [window.__dbg.blankRaw(), window.__dbg.blankRaw()]; r[0].attack = gg.frame % 8 < 2 ? 1 : 0; return r; }; });
  await page.waitForTimeout(900);
  t = await page.evaluate(() => { const A = window.__app, T = A.train; return { n: T.n, dmg: +T.dmg.toFixed(1), live: T.live, pct: +A.game.fighters[1].pct.toFixed(1) }; });
  ok('le compteur additionne les coups enchaînés', t.n >= 2 && Math.abs(t.dmg - (t.pct - 60)) < 0.2, JSON.stringify(t)); await shot('compteur');
  await page.evaluate(() => { window.__app.script = null; }); await page.waitForTimeout(1500);
  t = await page.evaluate(() => { const A = window.__app; return { live: A.train.live, st: A.game.fighters[1].state }; });
  ok('mannequin revenu au calme : l’enchaînement est terminé', !t.live, JSON.stringify(t));
  // éjecté : il revient sur le terrain, à ses dégâts de départ après un KO
  await page.evaluate(() => { const g = window.__app.game, d = g.fighters[1]; d.x = g.main.x2 + 160; d.y = 40; g.unground(d); d.state = 'air'; d.vx = d.vy = 0; d.jumps = d.ch.airJumps; d.used = {}; });
  await page.waitForFunction(() => { const d = window.__app.game.fighters[1]; return d.grounded && d.state === 'ground'; }, null, { timeout: 8000 }).catch(() => {});
  t = await page.evaluate(() => { const g = window.__app.game, d = g.fighters[1]; return { grounded: d.grounded, x: Math.round(d.x), on: d.x >= g.main.x1 && d.x <= g.main.x2 }; });
  ok('poussé hors du terrain, le mannequin revient tout seul', t.grounded && t.on, JSON.stringify(t));
  await page.evaluate(() => { const g = window.__app.game, d = g.fighters[1]; d.pct = 140; d.y = 3000; g.unground(d); d.state = 'air'; });
  await page.waitForFunction(() => { const d = window.__app.game.fighters[1]; return d.state !== 'dead' && d.state !== 'respawn' && d.y < 500; }, null, { timeout: 9000 }).catch(() => {});
  t = await page.evaluate(() => { const A = window.__app, d = A.game.fighters[1]; return { pct: d.pct, stocks: d.stocks, over: A.game.over, screen: A.screen }; });
  ok('après un KO, il revient à 60 % et le combat continue', Math.abs(t.pct - 60) < 0.01 && t.stocks === 99 && !t.over && t.screen === 'fight', JSON.stringify(t));
  // menu pause de l'entraînement
  await page.keyboard.press('KeyP'); await page.waitForTimeout(250);
  let p = await page.evaluate(() => { const A = window.__app; return { paused: A.paused, n: A.regions.length, last: A.regions.length ? A.regions[A.regions.length - 1] : null, H: window.__dbg.View.H }; });
  if (!p.paused) { await page.keyboard.press('Enter'); await page.waitForTimeout(250); p = await page.evaluate(() => { const A = window.__app; return { paused: A.paused, n: A.regions.length, last: A.regions[A.regions.length - 1], H: window.__dbg.View.H }; }); }
  ok('pause d’entraînement : toutes les lignes tiennent à l’écran', p.paused && p.last && p.last.y + p.last.h <= p.H, JSON.stringify({ paused: p.paused, bas: p.last && Math.round(p.last.y + p.last.h), H: p.H })); await shot('pause-entrainement');
  await page.evaluate(() => { const A = window.__app; A.pauseSel = 2; }); await page.keyboard.press('ArrowRight'); await page.waitForTimeout(150);
  t = await page.evaluate(() => window.__app.cfg.dummy); ok('pause : ◀ ▶ change le comportement du mannequin', t === 'jump', t);
  await page.evaluate(() => { const A = window.__app; A.pauseSel = 3; }); await page.keyboard.press('ArrowRight'); await page.waitForTimeout(150);
  t = await page.evaluate(() => ({ d: window.__app.cfg.dmg0, pct: window.__app.game.fighters[1].pct })); ok('pause : les dégâts du mannequin s’appliquent tout de suite', t.d === 100 && t.pct === 100, JSON.stringify(t));
  await page.evaluate(() => { const A = window.__app; A.game.fighters[0].x = 300; A.pauseSel = 1; }); await page.keyboard.press('Enter'); await page.waitForTimeout(300);
  t = await page.evaluate(() => { const A = window.__app, g = A.game; return { paused: A.paused, x: Math.round(g.fighters[0].x), pct: g.fighters[1].pct, p2: g.fighters[1].ch.id, intro: g.intro, tr: A.track === window.__dbg.Music.id }; });
  ok('« Replacer » : mêmes combattants à leur place, dégâts remis, même musique, sans décompte', !t.paused && t.x !== 300 && t.pct === 100 && t.p2 === 'tonk' && t.intro === 0 && t.tr, JSON.stringify(t));
  await page.waitForTimeout(1200);
  t = await page.evaluate(() => { const d = window.__app.game.fighters[1]; return { air: !d.grounded || d.state === 'jumpsquat' }; });
  const jumps = []; for (let i = 0; i < 12; i++) { jumps.push(await page.evaluate(() => !window.__app.game.fighters[1].grounded)); await page.waitForTimeout(110); }
  ok('mannequin « Saute » : il saute régulièrement', jumps.some(Boolean) && jumps.some(v => !v), jumps.map(v => (v ? '↑' : '_')).join(''));

  console.log('Ralenti du coup fatal');
  await page.evaluate(() => { const A = window.__app; Object.assign(A.cfg, { opp: 'cpu', p1: 'kael', p2: 'tonk', stage: 'socle', stocks: 1, time: 0 }); A.screen = 'setup'; }); await page.waitForTimeout(100);
  await page.keyboard.press('Escape', { delay: 50 }); await page.waitForFunction(() => window.__app.screen === 'fight'); 
  await page.evaluate(() => { const A = window.__app, g = A.game; g.intro = 0; A.ais = A.ais.map(a => a && ({ act: () => window.__dbg.blankRaw() })); const [a, d] = g.fighters; a.x = 0; d.x = 70; a.facing = 1; d.pct = 190; g.startMove(a, 'fsmash'); window.__log = []; });
  let armed = false, slow = 0, f0 = 0, sl0 = 0, rate = null, bands = false;
  for (let i = 0; i < 90; i++) {
    const q = await page.evaluate(() => { const A = window.__app; return { slow: A.slowT || 0, fr: A.game ? A.game.frame : 0, t: performance.now(), f: !!window.__dbg.View.slowF, screen: A.screen }; });
    if (q.slow > 0 && !armed) { armed = true; f0 = q.fr; sl0 = q.slow; await shot('ralenti'); bands = q.f; }
    if (armed && q.slow > 0) { slow = q.slow; if (sl0 - q.slow >= 18) rate = (q.fr - f0) / (sl0 - q.slow); }      // pas de jeu par image affichée
    if (armed && q.slow === 0) break;
    await page.waitForTimeout(50);
  }
  ok('dernière vie : après l’arrêt sur image, le jeu passe au ralenti, caméra sur la victime', armed && bands, 'ralenti ' + armed + ', caméra ' + bands);
  ok('le ralenti joue à un tiers de la vitesse', rate !== null && rate > 0.2 && rate < 0.5, rate === null ? 'non mesuré' : rate.toFixed(2));
  await page.waitForFunction(() => window.__app.screen === 'results', null, { timeout: 9000 }).catch(() => {});
  t = await page.evaluate(() => ({ screen: window.__app.screen, slow: window.__app.slowT, id: window.__dbg.Music.id }));
  ok('puis le combat se termine normalement, retour au thème des menus', t.screen === 'results' && !t.slow, JSON.stringify(t));
  console.log('erreurs', errors.length ? errors.join('\n') : 'aucune', '\n' + (fails || errors.length ? `${fails} ÉCHEC(S)` : 'Tout est bon.'));
  await browser.close(); process.exit(fails || errors.length ? 1 : 0);
})();
