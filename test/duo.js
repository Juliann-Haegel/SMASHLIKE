// Deux téléphones : deux navigateurs se relient par le service public de mise en relation (code à 4 chiffres), choisissent leurs combattants et jouent le même combat.
// node test/duo.js [dossier]   (il faut un accès réseau au service ; avec un dossier : captures des deux écrans)
const { chromium } = require('/opt/node22/lib/node_modules/playwright'); const path = require('path');
const out = process.argv[2];
(async () => {
  const proxy = process.env.HTTPS_PROXY || process.env.https_proxy;
  const browser = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required'], proxy: proxy ? { server: proxy } : undefined }); let bad = 0; const errs = [];
  const ok = (name, c, info) => { console.log((c ? '  ok   ' : '  ÉCHEC ') + name + (info !== undefined ? '  → ' + info : '')); if (!c) bad++; };
  const open = async tag => { const ctx = await browser.newContext({ viewport: { width: 844, height: 390 }, deviceScaleFactor: out ? 2 : 1 }); const p = await ctx.newPage(); p.on('pageerror', e => errs.push(tag + ': ' + e.message));
    await p.addInitScript(() => { try { localStorage.clear(); } catch (e) {} }); await p.goto('file://' + path.resolve(__dirname, '../index.html')); await p.waitForTimeout(900); await p.mouse.click(420, 200); await p.waitForTimeout(300);
    await p.evaluate(() => { const A = window.__app; A.cfg.opp = 'net'; A.cfg.music = 0; A.screen = 'setup'; }); return p; };
  const H = await open('hôte'), G = await open('invité');
  const st = p => p.evaluate(() => { const A = window.__app, N = window.__dbg.Net, s = N.sess; return { screen: A.screen, state: N.state, code: N.code, note: N.note, role: N.role, ready: N.ready, them: N.them, p1: A.cfg.p1, p2: A.cfg.p2, stocks: A.cfg.stocks, stage: A.cfg.stage, rtt: N.rtt,
    f: s ? s.f : -1, desyncs: s ? s.desyncs : -1, resyncs: s ? s.resyncs : -1, d: s ? s.D : -1, stall: s ? s.stall : -1, tags: window.__dbg.tags ? window.__dbg.tags() : null, chars: A.game ? A.game.fighters.map(f => f.ch.id) : null, paused: A.paused }; });
  const until = async (p, fn, ms) => { try { await p.waitForFunction(fn, null, { timeout: ms || 20000 }); return true; } catch (e) { return false; } };
  // --- liaison
  await H.evaluate(() => window.__dbg.Net.host());
  const w = await until(H, () => window.__dbg.Net.state === 'waiting', 25000); let h = await st(H);
  ok('l’hôte crée une partie : un code à 4 chiffres', w && /^\d{4}$/.test(h.code), h.state + ' · code ' + h.code + (h.note ? ' · ' + h.note : ''));
  if (!w) { console.log('  (service de mise en relation injoignable : la suite ne peut pas être testée ici)'); await browser.close(); process.exit(1); }
  if (out) await H.screenshot({ path: path.join(out, 'hote-code.png') });
  // l'invité tape le code sur le pavé de chiffres
  await G.evaluate(() => { window.__app.netPad = ''; }); await G.waitForTimeout(200);
  let nk = 0; for (const d of h.code.split('').concat(['OK'])) { if (out && nk++ === 2) await G.screenshot({ path: path.join(out, 'invite-pave.png') });
    await G.evaluate(k => { const A = window.__app, keys = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '⌫', '0', 'OK'], n = A.regions.length, r = A.regions[n - 13 + keys.indexOf(k)]; A.taps.push({ x: r.x + r.w / 2, y: r.y + r.h / 2 }); }, d); await G.waitForTimeout(120); }
  const l1 = await until(G, () => window.__dbg.Net.state === 'linked' && !!window.__dbg.Net.them, 30000), l2 = await until(H, () => window.__dbg.Net.state === 'linked' && !!window.__dbg.Net.them, 15000); let g = await st(G); h = await st(H);
  ok('l’invité tape le code : les deux sont reliés', l1 && l2, `hôte ${h.state}, invité ${g.state}${g.note ? ' · ' + g.note : ''}`);
  if (!(l1 && l2)) { await browser.close(); console.log(bad + ' échec(s)'); process.exit(1); }
  // --- salon : chacun voit le choix de l'autre, l'hôte décide des règles
  await G.evaluate(() => { const A = window.__app; A.cfg.p1 = 'aldric'; A.cfg.skin1 = 2; }); await H.evaluate(() => { const A = window.__app; A.cfg.p1 = 'sylve'; A.cfg.stocks = 2; A.cfg.stage = 'socle'; A.cfg.time = 3; });
  await until(H, () => window.__app.cfg.p2 === 'aldric', 8000); await until(G, () => window.__app.cfg.p2 === 'sylve' && window.__app.cfg.stocks === 2, 8000); g = await st(G); h = await st(H);
  ok('chacun voit le combattant de l’autre', h.p2 === 'aldric' && g.p2 === 'sylve', `hôte voit ${h.p2}, invité voit ${g.p2}`);
  ok('les règles de l’hôte s’imposent à l’invité', g.stocks === 2 && g.stage === 'socle', `invité : ${g.stocks} vies, terrain ${g.stage}`);
  await G.evaluate(() => { const A = window.__app, D = window.__dbg; D.cycleRow('stocks', 1); }); await G.waitForTimeout(400); g = await st(G);
  ok('l’invité ne peut pas changer les règles', g.stocks === 2, g.stocks + ' vies');
  if (out) { await H.screenshot({ path: path.join(out, 'hote-salon.png') }); await G.screenshot({ path: path.join(out, 'invite-salon.png') }); }
  // --- prêt des deux côtés : le combat part sur les deux écrans
  await G.keyboard.press('Escape'); await G.waitForTimeout(500); h = await st(H); if (out) await G.screenshot({ path: path.join(out, 'invite-pret.png') });
  ok('l’invité se déclare prêt : l’hôte le voit, rien ne part encore', h.them && h.them.ready && h.screen === 'setup', JSON.stringify(h.them));
  await H.keyboard.press('Escape');
  const f1 = await until(H, () => window.__app.screen === 'fight' && !!window.__dbg.Net.sess, 10000), f2 = await until(G, () => window.__app.screen === 'fight' && !!window.__dbg.Net.sess, 10000); h = await st(H); g = await st(G);
  ok('l’hôte se déclare prêt : le combat démarre des deux côtés, mêmes combattants', f1 && f2 && JSON.stringify(h.chars) === JSON.stringify(g.chars) && h.chars[0] === 'sylve' && h.chars[1] === 'aldric', JSON.stringify(h.chars) + ' / ' + JSON.stringify(g.chars) + ' · retard ' + h.d + ' images · aller-retour ' + Math.round(h.rtt) + ' ms');
  // --- combat : deux joueurs agités, on note l'empreinte de chaque image de chaque côté
  const drive = (p, seed) => p.evaluate(seed => { const A = window.__app, D = window.__dbg, N = D.Net; let x = seed >>> 0; const r = () => { x = (x * 1664525 + 1013904223) >>> 0; return x / 4294967296; }; let cur = D.blankRaw(), left = 0;
    A.script = () => { if (left-- <= 0) { left = 2 + Math.floor(r() * 22); cur = D.blankRaw(); cur.lx = [-1, -0.37, 0, 0, 0.52, 1][Math.floor(r() * 6)]; cur.ly = [-1, 0, 0, 0, 0.71, 1][Math.floor(r() * 6)]; for (const b of ['attack', 'special', 'jump', 'shield', 'grab']) cur[b] = r() < 0.2 ? 1 : 0; } return Object.assign({}, cur); };
    window.__hs = {}; const s = N.sess, tick = s.tick.bind(s); window.__tk = [0, 0]; s.tick = fn => { const n = tick(fn); window.__tk[n ? 1 : 0]++; if (n) window.__hs[s.f] = D.NetSnap.hash(s.g); return n; }; window.__t0 = performance.now(); window.__f0 = s.f; }, seed);
  await drive(H, 41); await drive(G, 97);
  const hashes = p => p.evaluate(() => window.__hs), common = (a, b, from) => { let n = 0, diff = 0; for (const k in a) if (+k >= (from || 0) && b[k] !== undefined) { n++; if (a[k] !== b[k]) diff++; } return { n, diff }; };
  await until(H, () => window.__dbg.Net.sess && window.__dbg.Net.sess.f > 700, 40000); h = await st(H); g = await st(G);
  const sp = await H.evaluate(() => (window.__dbg.Net.sess.f - window.__f0) / ((performance.now() - window.__t0) / 1000)), tk = [await H.evaluate(() => window.__tk), await G.evaluate(() => window.__tk)], att = Math.max(tk[0][0] / (tk[0][0] + tk[0][1]), tk[1][0] / (tk[1][0] + tk[1][1])); let c = common(await hashes(H), await hashes(G));
  ok('700 images de combat : les deux écrans calculent exactement la même chose', c.n > 500 && c.diff === 0 && h.desyncs === 0 && g.desyncs === 0, `${c.n} images comparées, ${c.diff} différentes ; hôte à l’image ${h.f}, invité ${g.f}`);
  ok('le combat ne passe pas son temps à attendre l’autre', att < 0.15, Math.round(att * 100) + ' % des pas en attente au pire ; ' + Math.round(sp) + ' images par seconde sur cette machine de test (sans carte graphique)');
  if (out) { await H.screenshot({ path: path.join(out, 'hote-combat.png') }); await G.screenshot({ path: path.join(out, 'invite-combat.png') }); }
  // --- pause de l'invité : l'hôte attend
  await G.evaluate(() => { window.__app.paused = true; }); await H.waitForTimeout(1500); if (out) await H.screenshot({ path: path.join(out, 'hote-attente.png') }); h = await st(H); const hf = h.f; await H.waitForTimeout(600); h = await st(H);
  ok('l’invité met en pause : l’hôte attend, sans avancer seul', h.f === hf && h.stall > 40, `image ${hf} → ${h.f}, attente ${h.stall}`);
  await G.evaluate(() => { window.__app.paused = false; }); await H.evaluate(f => { window.__hf = f; }, hf); await until(H, () => window.__dbg.Net.sess.f > window.__hf + 20, 8000); h = await st(H); ok('reprise : le combat repart', h.f > hf + 20, `image ${h.f}`);
  // --- un écart provoqué chez l'invité est rattrapé
  const fx = await G.evaluate(() => { const s = window.__dbg.Net.sess; s.g.fighters[0].x += 2.5; return s.f; });
  await until(G, () => window.__dbg.Net.sess.resyncs > 0, 15000); const fr = await G.evaluate(() => { window.__fr = window.__dbg.Net.sess.f; return window.__fr; }); await until(G, () => window.__dbg.Net.sess.f > window.__fr + 160, 20000); await G.waitForTimeout(300); g = await st(G); c = common(await hashes(H), await hashes(G), fr + 40);
  ok('un écart provoqué chez l’invité est repéré puis rattrapé', g.resyncs === 1 && c.n > 60 && c.diff === 0, `rattrapages ${g.resyncs}, puis ${c.n} images identiques (écart créé à l’image ${fx}, rattrapé vers ${fr})`);
  // --- l'invité quitte le combat : retour au salon des deux côtés, toujours reliés
  await G.evaluate(() => { const A = window.__app; A.paused = true; const o = window.__dbg.pauseOpts(); A.pauseSel = o.length - 1; window.__dbg.pauseAction(o.length - 1); }); await H.waitForTimeout(1200); h = await st(H); g = await st(G);
  ok('l’invité quitte le combat : retour au choix des deux côtés, toujours reliés', h.screen === 'setup' && g.screen === 'setup' && h.state === 'linked' && g.state === 'linked', `hôte ${h.screen}/${h.state}, invité ${g.screen}/${g.state}`);
  // --- deuxième combat, mené jusqu'au bout : l'hôte se jette dans le vide
  await H.evaluate(() => { window.__app.cfg.stocks = 1; }); await until(G, () => window.__app.cfg.stocks === 1, 8000);
  await G.keyboard.press('Escape'); await until(H, () => window.__dbg.Net.them && window.__dbg.Net.them.ready, 8000); await H.keyboard.press('Escape');
  await until(H, () => window.__app.screen === 'fight' && !!window.__dbg.Net.sess, 10000); await until(G, () => window.__app.screen === 'fight' && !!window.__dbg.Net.sess, 10000);
  await H.evaluate(() => { const D = window.__dbg; window.__app.script = () => { const r = D.blankRaw(); r.lx = -1; return r; }; }); await G.evaluate(() => { const D = window.__dbg; window.__app.script = () => D.blankRaw(); });
  const r1 = await until(H, () => window.__app.screen === 'results', 60000), r2 = await until(G, () => window.__app.screen === 'results', 20000);
  const fin = p => p.evaluate(() => { const g = window.__app.game; return { f: g.frame, h: window.__dbg.NetSnap.hash(g), st: g.fighters.map(f => f.stocks) }; }); let eh = await fin(H), eg = await fin(G);
  ok('un combat mené jusqu’au bout : même fin des deux côtés', r1 && r2 && eh.f === eg.f && eh.h === eg.h && eh.st[0] === 0 && eh.st[1] === 1, `image ${eh.f} / ${eg.f}, vies ${eh.st} / ${eg.st}`);
  if (out) await G.screenshot({ path: path.join(out, 'invite-resultats.png') });
  // --- revanche : il faut que les deux la demandent
  await G.keyboard.press('Escape'); await until(H, () => window.__dbg.Net.them && window.__dbg.Net.them.ready, 8000); await H.waitForTimeout(700); h = await st(H); g = await st(G);
  ok('l’invité demande la revanche : il attend, l’hôte reste sur les résultats', g.screen === 'setup' && g.ready && h.screen === 'results', `invité ${g.screen} prêt ${g.ready}, hôte ${h.screen}`);
  await H.keyboard.press('Escape'); const v1 = await until(G, () => window.__app.screen === 'fight' && !!window.__dbg.Net.sess, 10000), v2 = await until(H, () => window.__app.screen === 'fight' && !!window.__dbg.Net.sess, 10000);
  ok('l’hôte la demande aussi : la revanche démarre des deux côtés', v1 && v2);
  await until(H, () => window.__dbg.Net.sess && window.__dbg.Net.sess.f > 60, 15000);
  // --- l'invité ferme le jeu en plein combat : l'hôte est prévenu et revient au choix
  await G.close(); const lost = await until(H, () => window.__dbg.Net.state === 'lost' && window.__app.screen === 'setup', 40000); h = await st(H);
  ok('l’invité ferme le jeu en plein combat : l’hôte est prévenu et revient au choix', lost && !!h.note, h.state + ' · ' + h.screen + ' · ' + h.note);
  if (out) await H.screenshot({ path: path.join(out, 'hote-perdu.png') });
  console.log('erreurs', errs.length ? errs.join(' | ') : 'aucune'); await browser.close();
  console.log(bad || errs.length ? bad + ' échec(s)' : 'Tout est bon.'); process.exit(bad || errs.length ? 1 : 0);
})();
