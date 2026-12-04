// Test de robustesse : combats IA contre IA + étalonnage des pourcentages de KO.
const fs = require('fs'), path = require('path'), vm = require('vm');
const src = ['data.js', 'engine.js', 'ai.js'].map(f => fs.readFileSync(path.join(__dirname, '../src', f), 'utf8')).join('\n')
  + '\n;globalThis.__x={CHARS,CHAR_IDS,STAGES,STAGE_IDS,Game,AI,blankRaw,K,partCircles};';
vm.runInThisContext(src);
const { CHARS, CHAR_IDS, STAGE_IDS, Game, AI, blankRaw } = globalThis.__x;

function check(g) {
  for (const f of g.fighters) {
    for (const k of ['x', 'y', 'vx', 'vy', 'lvx', 'lvy', 'pct']) {
      if (!Number.isFinite(f[k])) throw new Error(`NaN ${k} char=${f.ch.id} state=${f.state} frame=${g.frame}`);
    }
  }
}

let matches = 0, timeouts = 0, frames = 0;
const wins = {}, stateSeen = {}, moveSeen = {};
for (const a of CHAR_IDS) for (const b of CHAR_IDS) for (const st of STAGE_IDS) {
  const g = new Game({ stage: st, stocks: 3, time: 7, players: [{ char: a, kind: 'cpu', level: 9 }, { char: b, kind: 'cpu', level: 5 + Math.floor(Math.random() * 5), alt: a === b }] });
  const ais = g.fighters.map(f => new AI(f.level));
  while (!g.over && g.frame < 30000) {
    g.step(g.fighters.map((f, i) => ais[i].act(g, f)));
    g.events.length = 0; check(g);
    for (const f of g.fighters) { stateSeen[f.state] = (stateSeen[f.state] || 0) + 1; if (f.move) moveSeen[f.ch.id + '.' + f.move.name] = 1; }
  }
  matches++; frames += g.frame;
  if (g.timeout || !g.over) timeouts++;
  const w = g.winner >= 0 ? g.fighters[g.winner].ch.id : 'nul';
  wins[w] = (wins[w] || 0) + 1;
}
console.log(`matchs=${matches} durée moyenne=${(frames / matches / 60).toFixed(1)}s temps écoulé=${timeouts}`);
console.log('victoires', wins);
console.log('états', Object.keys(stateSeen).sort().join(' '));
const allMoves = []; for (const c of CHAR_IDS) for (const m of Object.keys(CHARS[c].moves)) allMoves.push(c + '.' + m);
console.log('coups jamais utilisés:', allMoves.filter(m => !moveSeen[m]).join(' ') || 'aucun');

// Étalonnage : à quel pourcentage un coup met-il KO une cible immobile ?
function koPct(att, vic, mv, startX, dir) {
  for (let pct = 0; pct <= 300; pct += 2) {
    const g = new Game({ stage: 'socle', stocks: 1, time: 0, players: [{ char: att, kind: 'cpu' }, { char: vic, kind: 'cpu' }] });
    g.intro = 0;
    const [a, v] = g.fighters; const m = CHARS[att].moves[mv], p0 = m.parts[m.parts.length - 1];
    const cs = []; globalThis.__x.partCircles(CHARS[att], p0, (p0.s + p0.e) / 2, cs); const h = cs[0];
    v.x = startX; v.pct = pct; a.facing = dir; a.x = v.x - dir * h.x; v.y = 0;
    if (m.air) { a.grounded = false; a.plat = null; a.state = 'air'; v.y = -200; v.grounded = false; v.plat = null; v.state = 'air'; a.y = v.y - 46 + h.y; }
    g.startMove(a, mv);
    let real = false;
    for (let i = 0; i < 400 && !g.over; i++) {
      if (m.air && v.state === 'air') v.vy = -v.ch.grav;
      g.step([blankRaw(), blankRaw()]);
      for (const e of g.events) if (e.type === 'ko' && e.y < g.stage.blast.b - 1) real = true;
      g.events.length = 0;
    }
    if (real) return pct;
  }
  return '>300';
}
for (const c of CHAR_IDS) {
  console.log(c.padEnd(5), 'sur kael :',
    'fsmash centre', koPct(c, 'kael', 'fsmash', 0, 1), '| fsmash bord', koPct(c, 'kael', 'fsmash', 440, 1),
    '| usmash', koPct(c, 'kael', 'usmash', 0, 1), '| fair bord', koPct(c, 'kael', 'fair', 440, 1),
    '| bair bord', koPct(c, 'kael', 'bair', 440, -1));
}
