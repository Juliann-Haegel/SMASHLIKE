// Jeu à deux appareils, sans navigateur : copie de l'état d'un combat, synchronisation image par image sur une liaison simulée (retard, à-coups), rattrapage après un écart.
const fs = require('fs'), path = require('path'), vm = require('vm');
vm.runInThisContext(['data.js', 'engine.js', 'net.js'].map(f => fs.readFileSync(path.join(__dirname, '../src', f), 'utf8')).join('\n')
  + '\n;globalThis.__x={CHARS,CHAR_IDS,STAGES,STAGE_IDS,Game,blankRaw,NetSnap,NetSession,netPack,netRaw};');
const { CHAR_IDS, STAGE_IDS, Game, blankRaw, NetSnap, NetSession, netPack, netRaw } = globalThis.__x;
let fails = 0; const ok = (name, c, info) => { if (!c) fails++; console.log((c ? '  ok   ' : '  ÉCHEC ') + name + (info !== undefined ? '  → ' + info : '')); };
const rng = seed => { let x = seed >>> 0; return () => { x = (x * 1664525 + 1013904223) >>> 0; return x / 4294967296; }; };
// un « joueur » agité : il tient une direction quelques images, appuie sur des boutons au hasard
const player = seed => { const r = rng(seed); let cur = blankRaw(), left = 0; return () => { if (left-- <= 0) { left = 2 + Math.floor(r() * 22); cur = blankRaw(); cur.lx = [-1, -0.37, 0, 0, 0.52, 1][Math.floor(r() * 6)]; cur.ly = [-1, 0, 0, 0, 0.71, 1][Math.floor(r() * 6)];
  for (const b of ['attack', 'special', 'jump', 'shield', 'grab']) cur[b] = r() < 0.22 ? 1 : 0; if (r() < 0.08) cur.rx = r() < 0.5 ? -1 : 1; } return Object.assign({}, cur); }; };
const mk = (a, b, stage) => { const g = new Game({ stage, stocks: 3, time: 0, players: [{ char: a, kind: 'human' }, { char: b, kind: 'human' }] }); g.intro = 0; return g; };
const pairs = CHAR_IDS.map((c, i) => [c, CHAR_IDS[(i * 7 + 3) % CHAR_IDS.length]]);

console.log('Copie de l’état');
{ let bad = [], sizes = [];
  pairs.forEach(([a, b], k) => { const g = mk(a, b, STAGE_IDS[k % STAGE_IDS.length]), p1 = player(11 + k), p2 = player(977 + k); let h2 = null, log = [];
    for (let i = 0; i < 1500; i++) { const raws = [netRaw(netPack(p1())), netRaw(netPack(p2()))]; log.push(raws); g.step(raws); g.events.length = 0; }
    // rejoue le même combat en passant, toutes les 97 images, par une copie (texte) de l'état
    let c = mk(a, b, STAGE_IDS[k % STAGE_IDS.length]);
    for (let i = 0; i < 1500; i++) { if (i % 97 === 50) { const s = JSON.stringify(NetSnap.save(c)); sizes.push(s.length); c = NetSnap.load(JSON.parse(s)); } c.step(log[i]); c.events.length = 0; }
    if (NetSnap.hash(c) !== NetSnap.hash(g) || JSON.stringify(NetSnap.save(c)) !== JSON.stringify(NetSnap.save(g))) bad.push(a + '/' + b); });
  ok(pairs.length + ' combats rejoués à travers des copies de l’état : résultat identique', !bad.length, bad.join(' ') || 'copie ≈ ' + Math.round(Math.max(...sizes) / 1024) + ' Ko au plus');
}

// liaison simulée : chaque message arrive dans l'ordre, après un retard variable ; un appareil rate parfois des images
function link(a, b, stage, o) {
  const ga = mk(a, b, stage), gb = mk(a, b, stage), r = rng(o.seed || 5), qa = [], qb = []; let now = 0;
  const lat = () => o.lat + Math.floor(r() * (o.jit + 1));
  const push = q => m => { const at = Math.max(now + lat(), q.length ? q[q.length - 1].at : 0); q.push({ at, m: JSON.parse(JSON.stringify(m)) }); };
  const H = new NetSession('host', ga, push(qb)), G = new NetSession('guest', gb, push(qa)), p1 = player(o.seed * 3 + 1), p2 = player(o.seed * 5 + 2);
  const ha = {}, hb = {}; let stalls = 0;
  const run = n => { for (let i = 0; i < n; i++, now++) {
    while (qa.length && qa[0].at <= now) H.recv(qa.shift().m); while (qb.length && qb[0].at <= now) G.recv(qb.shift().m);
    if (r() >= (o.dropA || 0)) { const k = H.tick(p1); if (!k) stalls++; if (k) ha[H.f] = NetSnap.hash(H.g); H.g.events.length = 0; }
    if (r() >= (o.dropB || 0)) { const k = G.tick(p2); if (k) hb[G.f] = NetSnap.hash(G.g); G.g.events.length = 0; }
  } };
  return { H, G, run, ha, hb, stalls: () => stalls, same: from => { let n = 0, bad = 0; for (const f in ha) if (+f >= (from || 0) && hb[f] !== undefined) { n++; if (ha[f] !== hb[f]) bad++; } return { n, bad }; } };
}
console.log('Synchronisation image par image');
{ const L = link('kael', 'aldric', 'socle', { lat: 1, jit: 0, seed: 3 }); L.run(1800); const s = L.same();
  ok('liaison rapide : les deux appareils calculent les mêmes images', s.n > 1500 && s.bad === 0 && L.H.desyncs === 0, `${s.n} images comparées, ${s.bad} différentes, hôte à l’image ${L.H.f}, invité ${L.G.f}`);
  ok('liaison rapide : presque aucune image d’attente', L.stalls() < 40, L.stalls() + ' attentes sur 1800');
}
{ let res = []; pairs.slice(0, 8).forEach(([a, b], k) => { const L = link(a, b, STAGE_IDS[k % STAGE_IDS.length], { lat: 2, jit: 4, seed: 20 + k, dropA: 0.03, dropB: 0.05 }); L.run(2400); const s = L.same(); res.push({ a, b, n: s.n, bad: s.bad, d: L.H.desyncs + L.G.desyncs, gap: Math.abs(L.H.f - L.G.f), f: L.H.f }); });
  ok('liaison irrégulière (retard variable, images sautées) : toujours identiques, et les deux restent à la même hauteur', res.every(x => x.bad === 0 && x.d === 0 && x.n > 1200 && x.gap <= 8), res.map(x => `${x.a}/${x.b} ${x.n} img, écart ${x.gap}`).join(' · '));
}
console.log('Rattrapage');
{ const L = link('nova', 'tic', 'paliers', { lat: 2, jit: 2, seed: 9 }); L.run(400); const f0 = L.G.f;
  L.G.g.fighters[1].x += 3.25; L.G.g.fighters[1].pct += 0.5;             // un écart apparaît chez l'invité (position, et dégâts : lui ne s'efface pas tout seul à la première chute)
  L.run(260); const mid = L.same(f0 + 1), fr = L.G.f; L.run(900); const end = L.same(fr + 30);
  ok('un écart est repéré, l’hôte renvoie l’état, l’invité repart d’aplomb', L.G.desyncs >= 1 && L.G.resyncs === 1 && end.n > 600 && end.bad === 0, `écarts vus ${L.G.desyncs}, rattrapages ${L.G.resyncs}, puis ${end.n} images identiques (${mid.bad} différentes avant le rattrapage)`);
  ok('après le rattrapage, les deux appareils avancent toujours ensemble', Math.abs(L.H.f - L.G.f) <= 8 && L.H.f > 1300, `hôte ${L.H.f}, invité ${L.G.f}`);
}
console.log(fails ? fails + ' échec(s)' : 'Tout est bon.'); process.exit(fails ? 1 : 0);
