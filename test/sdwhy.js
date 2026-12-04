// Pourquoi un personnage tombe-t-il seul ? Dernier coup utilisé avant chaque chute sans agresseur.
const fs = require('fs'), path = require('path'), vm = require('vm');
vm.runInThisContext(['data.js', 'engine.js', 'ai.js'].map(f => fs.readFileSync(path.join(__dirname, '../src', f), 'utf8')).join('\n') + '\n;globalThis.__x={CHAR_IDS,STAGE_IDS,Game,AI};');
const { CHAR_IDS, STAGE_IDS, Game, AI } = globalThis.__x;
const who = process.argv[2] || 'vif', cnt = {}; let n = 0, kd = {};
for (let r = 0; r < 3; r++) for (const b of CHAR_IDS) for (const st of STAGE_IDS) {
  if (b === who) continue;
  const g = new Game({ stage: st, stocks: 3, time: 7, players: [{ char: who, kind: 'cpu', level: 9 }, { char: b, kind: 'cpu', level: 9 }] });
  g.intro = 0; const ais = g.fighters.map(f => new AI(f.level)), f = g.fighters[0]; let last = '', falls = 0, o = g.fighters[1], ok = 0;
  while (!g.over && g.frame < 30000) {
    if (f.move) last = f.move.name; const lh = f.lastHit, lt = g.frame - f.lastHitT;
    g.step(g.fighters.map((q, i) => ais[i].act(g, q)));
    for (const e of g.events) if (e.type === 'hit' && o.state === 'hitstun' && f.move) o._by = f.move.name;
    g.events.length = 0;
    if (f.falls > falls) { falls = f.falls; if (lh === null || lt >= 600) { cnt[last] = (cnt[last] || 0) + 1; } }
    if (o.falls > ok) { ok = o.falls; kd[o._by] = (kd[o._by] || 0) + 1; }
  }
  n++;
}
console.log(who, 'matchs', n, 'chutes seul par dernier coup', cnt); console.log('KO obtenus par', kd);
