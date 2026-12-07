// Bruitages (enregistrements) : chaque recette est rendue hors ligne puis mesurée (niveau, durée, timbre), et un combat scripté vérifie que le metteur en son déclenche les bons sons.
// node test/sons.js [dossier]   (avec un dossier : écrit sons.json, les mesures de chaque son)
const { chromium } = require('/opt/node22/lib/node_modules/playwright'); const fs = require('fs'), path = require('path');
const out = process.argv[2];
(async () => {
  const browser = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required'] }); let bad = 0; const errs = [];
  const ok = (name, c, info) => { console.log((c ? '  ok   ' : '  ÉCHEC ') + name + (info !== undefined ? '  → ' + info : '')); if (!c) bad++; };
  const page = await browser.newPage({ viewport: { width: 900, height: 420 } }); page.on('pageerror', e => errs.push(e.message));
  await page.addInitScript(() => { try { localStorage.clear(); } catch (e) {} });
  await page.goto('file://' + path.join(__dirname, '..', 'index.html')); await page.waitForTimeout(900);
  // --- 1. mesures hors ligne
  const M = await page.evaluate(async () => {
    const D = window.__dbg, S = D.Snd(), CH = id => window.__app && (typeof CHARS !== 'undefined' ? CHARS[id] : null);
    const fft = (re, im) => { const n = re.length; for (let i = 1, j = 0; i < n; i++) { let b = n >> 1; for (; j & b; b >>= 1) j ^= b; j ^= b; if (i < j) { [re[i], re[j]] = [re[j], re[i]]; [im[i], im[j]] = [im[j], im[i]]; } }
      for (let len = 2; len <= n; len <<= 1) { const an = -2 * Math.PI / len, wr = Math.cos(an), wi = Math.sin(an); for (let i = 0; i < n; i += len) { let cr = 1, ci = 0; for (let k = 0; k < len / 2; k++) { const a = i + k, b = a + len / 2, xr = re[b] * cr - im[b] * ci, xi = re[b] * ci + im[b] * cr; re[b] = re[a] - xr; im[b] = im[a] - xi; re[a] += xr; im[a] += xi; const t = cr * wr - ci * wi; ci = cr * wi + ci * wr; cr = t; } } } };
    const measure = d => { let peak = 0, sq = 0, last = 0, nan = false; for (let i = 0; i < d.length; i++) { const v = d[i]; if (!(v === v)) nan = true; const a = Math.abs(v); if (a > peak) peak = a; sq += v * v; if (a > 0.004) last = i; }
      const N = 65536, re = new Float64Array(N), im = new Float64Array(N); for (let i = 0; i < Math.min(N, d.length); i++) re[i] = d[i]; fft(re, im); let num = 0, den = 0, lo = 0, hi = 0, mid = 0; const bands = new Array(16).fill(0); let up = 0; for (let k = 1; k < N / 2; k++) { const p = re[k] * re[k] + im[k] * im[k], f = k * 44100 / N; num += p * f; den += p; if (f < 250) lo += p; if (f > 300) up += p; if (f > 3000) hi += p; if (f >= 300 && f <= 5000) mid += p; const bi = Math.floor(Math.log2(f / 60) * 2); if (bi >= 0 && bi < 16) bands[bi] += p; }
      return { peak: +peak.toFixed(3), rms: +Math.sqrt(sq / Math.max(1, last)).toFixed(4), dur: +(last / 44100).toFixed(3), cen: Math.round(num / (den || 1)), lo: +(lo / (den || 1)).toFixed(3), hi: +(hi / (den || 1)).toFixed(3), mid: +(Math.sqrt(sq / Math.max(1, last)) * Math.sqrt(mid / (den || 1))).toFixed(4), up: +(up / (den || 1)).toFixed(3), bands: bands.map(b => +(b / (den || 1)).toFixed(3)), nan }; };
    S.seed(12345);                                                         // mesures reproductibles
    const list = [];
    for (const el of ['blunt', 'slash', 'pierce', 'fire', 'magic', 'wind']) for (const k of [20, 70, 160]) list.push(['hit', k, { el }, 'hit:' + el + ':' + k]);
    for (const kind of ['limb', 'blade', 'magic', 'fire', 'wind']) for (const s of [0.2, 0.9]) list.push(['swing', s, { kind }, 'swing:' + kind + ':' + s]);
    for (const mat of ['boot', 'bone', 'stone', 'metal', 'paw', 'claw', 'soft']) list.push(['step', 0.5, { mat }, 'step:' + mat]);
    list.push(['jump', 0.3, {}, 'jump:sol'], ['jump', 0.3, { air: 1 }, 'jump:air'], ['jump', 0.3, { bird: 1 }, 'jump:ailes'], ['land', 0.15, {}, 'land:léger'], ['land', 0.95, { mat: 'stone' }, 'land:lourd']);
    for (const n of Object.keys(D.SFX)) if (!['hit', 'swing', 'step', 'jump', 'land', 'voice'].includes(n)) list.push([n, n === 'blast' ? 60 : 0.5, {}, n]);
    for (const id of Object.keys(D.SOUND)) for (const kind of ['effort', 'big', 'hurt', 'ko', 'taunt', 'pick']) list.push(['voice', 0, { ch: { id }, kind }, 'voice:' + id + ':' + kind]);
    const res = {}; for (const [n, a, o, key] of list) res[key] = measure(await S.render(n, a, o, 1.7));
    S.seed(); return res;
  });
  const keys = Object.keys(M), g = k => M[k];
  const same = (a, b) => a.bands.reduce((t, v, i) => t + Math.abs(v - b.bands[i]), 0) < 0.3 && Math.abs(a.dur - b.dur) < 0.03;       // même allure spectrale et même durée
  ok(keys.length + ' sons rendus, aucun échantillon invalide', keys.every(k => !g(k).nan));
  const mute = keys.filter(k => g(k).peak < 0.02), loud = keys.filter(k => g(k).peak > 1.3), long = keys.filter(k => g(k).dur > (k === 'end' ? 2.4 : k === 'ko' || k === 'finisher' ? 1.45 : 1.25));
  ok('aucun son muet', !mute.length, mute.join(' ')); ok('aucun son démesuré (crête ≤ 1,3 avant le compresseur)', !loud.length, loud.map(k => k + ' ' + g(k).peak).join(' ')); ok('aucun son qui traîne (≤ 1,25 s)', !long.length, long.map(k => k + ' ' + g(k).dur).join(' '));
  const thin = keys.filter(k => (/^(hit|land|voice|ko|finisher|shield)/.test(k) && g(k).mid < 0.012) || (/^(step|jump|swing)/.test(k) && g(k).up < 0.3));
  ok('coups, pas, sauts et voix ont du médium (audibles sur le haut-parleur d’un téléphone)', !thin.length, thin.map(k => k + ' ' + g(k).mid + '/' + g(k).up).join(' '));
  const els = ['blunt', 'slash', 'pierce', 'fire', 'magic', 'wind'];
  ok('un coup fort est plus sonore et plus long qu’un coup faible, pour chaque matière', els.every(e => g('hit:' + e + ':160').rms * g('hit:' + e + ':160').dur > g('hit:' + e + ':20').rms * g('hit:' + e + ':20').dur * 1.5 && g('hit:' + e + ':160').dur > g('hit:' + e + ':20').dur),
    els.map(e => e + ' ' + g('hit:' + e + ':20').dur + '→' + g('hit:' + e + ':160').dur + ' s').join(' · '));
  ok('le tranchant sonne plus aigu que le contondant', g('hit:slash:70').hi > g('hit:blunt:70').hi * 1.5 && g('hit:slash:70').cen > g('hit:blunt:70').cen, `aigus ${g('hit:blunt:70').hi} → ${g('hit:slash:70').hi}, centre ${g('hit:blunt:70').cen} → ${g('hit:slash:70').cen} Hz`);
  const cens = els.map(e => g('hit:' + e + ':70').cen), durs = els.map(e => g('hit:' + e + ':70').dur); let close = [];
  for (let i = 0; i < els.length; i++) for (let j = i + 1; j < els.length; j++) if (same(g('hit:' + els[i] + ':70'), g('hit:' + els[j] + ':70'))) close.push(els[i] + '≈' + els[j]);
  ok('les six matières de coup se distinguent (timbre ou durée)', !close.length, close.join(' ') || els.map((e, i) => e + ' ' + cens[i] + ' Hz ' + durs[i] + ' s').join(' · '));
  ok('une lame siffle plus aigu qu’un poing, un grand coup plus grave et plus long qu’un petit', g('swing:blade:0.2').cen > g('swing:limb:0.2').cen * 1.5 && g('swing:limb:0.9').dur > g('swing:limb:0.2').dur && g('swing:limb:0.9').cen < g('swing:limb:0.2').cen, `poing ${g('swing:limb:0.2').cen} Hz, lame ${g('swing:blade:0.2').cen} Hz`);
  ok('les sifflements restent discrets devant les impacts', ['limb', 'blade', 'magic', 'fire', 'wind'].every(k => g('swing:' + k + ':0.9').peak < g('hit:blunt:70').peak * 0.6), 'crêtes ' + ['limb', 'blade', 'magic', 'fire', 'wind'].map(k => g('swing:' + k + ':0.9').peak).join(' '));
  const mats = ['boot', 'bone', 'stone', 'metal', 'paw', 'claw', 'soft'], mc = mats.map(m => g('step:' + m).cen);
  ok('les pas : pierre et pattes graves, os clairs, griffes les plus aiguës, et tous restent discrets', mc[2] < mc[1] && mc[4] < mc[1] && mc[1] > mc[0] && mc[5] > mc[1] && mats.every(m => g('step:' + m).peak < 0.5 && g('step:' + m).dur < 0.26), mats.map((m, i) => m + ' ' + mc[i] + ' Hz').join(' · '));
  ok('saut au sol, saut en l’air et battement d’ailes diffèrent', !same(g('jump:air'), g('jump:sol')) && !same(g('jump:ailes'), g('jump:air')) && !same(g('jump:ailes'), g('jump:sol')), `${g('jump:sol').cen} / ${g('jump:air').cen} / ${g('jump:ailes').cen} Hz`);
  ok('une réception lourde est bien plus forte et plus longue qu’une légère', g('land:lourd').peak > g('land:léger').peak * 1.8 && g('land:lourd').dur > g('land:léger').dur, `${g('land:léger').peak} → ${g('land:lourd').peak}`);
  const ids = Object.keys(M).filter(k => /^voice:.*:effort$/.test(k)).map(k => k.split(':')[1]);
  const fam = id => M['voice:' + id + ':big'], pairs = []; for (let i = 0; i < ids.length; i++) for (let j = i + 1; j < ids.length; j++) { const a = fam(ids[i]), b = fam(ids[j]); if (same(a, b)) pairs.push(ids[i] + '≈' + ids[j]); }
  ok(ids.length + ' voix, toutes différentes', ids.length === 21 && !pairs.length, pairs.join(' ') || ids.map(id => id + ' ' + fam(id).cen).join(' · '));
  ok('le cri de KO est le plus long de chaque voix, l’effort le plus court', ids.every(id => M['voice:' + id + ':ko'].dur > M['voice:' + id + ':effort'].dur * 1.3 && M['voice:' + id + ':ko'].dur >= M['voice:' + id + ':hurt'].dur), ids.filter(id => !(M['voice:' + id + ':ko'].dur > M['voice:' + id + ':effort'].dur * 1.3 && M['voice:' + id + ':ko'].dur >= M['voice:' + id + ':hurt'].dur)).map(id => id + ' ' + M['voice:' + id + ':effort'].dur + '/' + M['voice:' + id + ':hurt'].dur + '/' + M['voice:' + id + ':ko'].dur).join(' '));
  ok('les voix restent sous les impacts', ids.every(id => ['effort', 'big', 'hurt', 'taunt', 'pick'].every(k => M['voice:' + id + ':' + k].peak < 0.75)), ids.map(id => id + ' ' + M['voice:' + id + ':big'].peak).join(' '));
  const bank = await page.evaluate(() => { const B = window.__dbg.Bank, S = window.SAMPLES_N; return { n: B.n, bad: B.bad, total: B.total, fam: Object.keys(B.buf).length, miss: Object.keys(window.__dbg.SMP).filter(k => !window.__dbg.SFX[k]) }; });
  ok('la banque d’enregistrements est décodée en entier', bank.total > 400 && bank.n === bank.total && !bank.bad && !bank.miss.length, `${bank.n} extraits sur ${bank.total}, ${bank.fam} familles`);
  if (out) { fs.mkdirSync(out, { recursive: true }); fs.writeFileSync(path.join(out, 'sons.json'), JSON.stringify(M, null, 1)); }
  // --- 2. le metteur en son, sur des gestes scriptés
  await page.evaluate(() => { const A = window.__app; Object.assign(A.cfg, { p1: 'aldric', p2: 'rotin', stage: 'socle', opp: 'cpu', sfx: 2, voice: 1, music: 0 }); A.screen = 'setup'; });
  await page.mouse.click(450, 200); await page.waitForTimeout(300); await page.keyboard.press('Escape'); await page.waitForFunction(() => window.__app.game && window.__app.screen === 'fight', null, { timeout: 20000 });
  const play = (script, frames) => page.evaluate(async ({ script, frames }) => {
    const A = window.__app, D = window.__dbg, S = D.Snd(), g = A.game, seen = {}; g.intro = 0; S.spy = (n, a, o) => { seen[n] = (seen[n] || 0) + 1; if (n === 'swing') { const f = g.fighters.find(q => q.id === o.key); seen.who = (seen.who || '') + ' ' + (f ? f.ch.id + ':' + (f.move && f.move.name) + '@' + f.mt : '?'); } }; S.last = {}; S.voiceT = {};
    const fn = new Function('g', 'i', 'R', script); let i = 0; A.script = gg => { const R = [D.blankRaw(), D.blankRaw()]; fn(gg, i++, R); return R; };
    await new Promise(r => { const t = setInterval(() => { if (i >= frames) { clearInterval(t); r(); } }, 30); }); A.script = null; S.spy = null; return { seen, state: S.ac && S.ac.state, err: S.err };
  }, { script, frames });
  const place = "if (i === 0) { g.fighters[0].x = -300; g.fighters[1].x = 300; g.fighters.forEach(f => { f.pct = 0; }); }";
  let r = await play(place + "R[0].lx = i < 70 ? 1 : 0;", 100);
  ok('le son tourne pendant le combat', r.state === 'running' && !r.err, r.state + ' ' + r.err);
  ok('courir fait entendre des pas, et s’arrêter un crissement', r.seen.step >= 4 && r.seen.step <= 14 && r.seen.dash >= 1, JSON.stringify(r.seen));
  r = await play(place + "R[0].jump = i === 5 || i === 30; ", 110);
  ok('sauter, re-sauter en l’air, retomber : trois sons', r.seen.jump === 2 && r.seen.land >= 1, JSON.stringify(r.seen));
  r = await play(place + "if (i === 5) g.startMove(g.fighters[0], 'fsmash'); if (i === 80) g.startMove(g.fighters[0], 'jab');", 120);
  ok('un coup dans le vide siffle, sans bruit d’impact', r.seen.swing >= 2 && !r.seen.hit, JSON.stringify(r.seen));
  r = await play("if (i === 0) { g.fighters[0].x = -40; g.fighters[1].x = 40; g.fighters[1].pct = 120; } if (i === 5) g.startMove(g.fighters[0], 'fsmash');", 150);
  ok('un coup qui porte : sifflement, impact, et la victime se fait entendre', r.seen.swing >= 1 && r.seen.hit >= 1 && r.seen.voice >= 1, JSON.stringify(r.seen));
  r = await play(place + "R[0].shield = i > 5 && i < 40; R[0].lx = i > 60 && i < 64 ? -1 : 0; R[0].shield = R[0].shield || (i > 58 && i < 66);", 120);
  ok('lever puis baisser le bouclier, rouler', r.seen.shieldUp >= 1 && r.seen.shieldDown >= 1 && r.seen.roll >= 1, JSON.stringify(r.seen));
  // --- 3. un vrai combat entre ordinateurs : pas d'avalanche de sons
  const fight = await page.evaluate(async () => { const A = window.__app, D = window.__dbg, S = D.Snd(), seen = {}; let n = 0; S.spy = name => { seen[name] = (seen[name] || 0) + 1; n++; };
    const g = A.game, ais = g.fighters.map(() => new D.AI(9)); g.fighters.forEach((f, k) => { f.x = k ? 120 : -120; f.pct = 0; }); let i = 0; A.script = gg => { i++; return gg.fighters.map((f, k) => ais[k].act(gg, f)); };
    const t0 = performance.now(); await new Promise(r => { const t = setInterval(() => { if (i >= 900 || A.screen !== 'fight') { clearInterval(t); r(); } }, 50); }); A.script = null; S.spy = null; return { seen, n, frames: i, err: S.err }; });
  ok('combat entre ordinateurs : des sons variés, sans avalanche (moins de 12 par seconde en moyenne)', fight.n / (fight.frames / 60) < 12 && Object.keys(fight.seen).length >= 8 && !fight.err, Math.round(fight.n / (fight.frames / 60) * 10) / 10 + ' sons/s · ' + JSON.stringify(fight.seen));
  const stat = await page.evaluate(() => { const st = window.__dbg.Snd().stat; return { smp: st.smp, syn: st.syn, names: Object.keys(st.names) }; });
  ok('tout ce qui a sonné pendant ces combats était un enregistrement, jamais la synthèse de secours', stat.smp > 80 && stat.syn === 0, `${stat.smp} enregistrements, ${stat.syn} sons de synthèse ${stat.names.join(' ')}`);
  console.log('erreurs', errs.length ? errs.join(' | ') : 'aucune'); await browser.close();
  console.log(bad || errs.length ? bad + ' échec(s)' : 'Tout est bon.'); process.exit(bad || errs.length ? 1 : 0);
})();
