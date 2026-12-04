// Quels coups font les dégâts et les KO d'un personnage (IA 9 contre tout le monde).
const fs = require('fs'), path = require('path'), vm = require('vm');
vm.runInThisContext(['data.js', 'engine.js', 'ai.js'].map(f => fs.readFileSync(path.join(__dirname, '../src', f), 'utf8')).join('\n') + '\n;globalThis.__x={CHARS,CHAR_IDS,STAGE_IDS,Game,AI};');
const { CHAR_IDS, STAGE_IDS, Game, AI } = globalThis.__x;
const who = process.argv[2], N = +(process.argv[3] || 1);
const D = {}, KO = {}, C = {}; let deaths = 0, kos = 0, games = 0, wins = 0, pctAtKo = 0, pctAtDeath = 0;
for (let r = 0; r < N; r++) for (const b of CHAR_IDS) for (const st of STAGE_IDS) {
  if (b === who) continue;
  const g = new Game({ stage: st, stocks: 3, time: 7, players: [{ char: who, kind: 'cpu', level: 9 }, { char: b, kind: 'cpu', level: 9 }] });
  g.intro = 0; const ais = g.fighters.map(f => new AI(f.level)); const L = g.launch.bind(g); let last = '', lastPct = [0, 0];
  g.launch = function (a, v, h, ...rest) { const p0 = v.pct; const k = a.id === 0 ? ((a.move && a.state === 'attack' ? a.move.name : 'proj')) : null; const out = L(a, v, h, ...rest); if (k) { D[k] = (D[k] || 0) + v.pct - p0; C[k] = (C[k] || 0) + 1; last = k; } return out; };
  while (!g.over && g.frame < 30000) { const st0 = g.fighters.map(f => f.stocks); lastPct = g.fighters.map((f, i) => f.pct > 0 ? f.pct : lastPct[i]); g.step(g.fighters.map((f, i) => ais[i].act(g, f)));
    if (g.fighters[1].stocks < st0[1]) { KO[last] = (KO[last] || 0) + 1; kos++; pctAtKo += lastPct[1]; } if (g.fighters[0].stocks < st0[0]) { deaths++; pctAtDeath += lastPct[0]; } g.events.length = 0; }
  games++; if (g.winner === 0) wins++;
}
console.log(who, 'victoires', (100 * wins / games).toFixed(0) + ' %', 'KO/match', (kos / games).toFixed(2), 'à', (pctAtKo / kos).toFixed(0) + ' %', '| morts/match', (deaths / games).toFixed(2), 'à', (pctAtDeath / deaths).toFixed(0) + ' %');
console.log(Object.keys(D).sort((a, b) => D[b] - D[a]).map(k => `${k}: ${(D[k] / games).toFixed(0)}% (${(C[k] / games).toFixed(1)}x) KO ${((KO[k] || 0) / games).toFixed(2)}`).join('\n'));
