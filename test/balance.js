// Banc d'équilibrage : toutes les affiches, les deux côtés, ordinateur niveau 9 contre niveau 9.
const fs = require('fs'), path = require('path'), vm = require('vm');
vm.runInThisContext(['data.js', 'engine.js', 'ai.js'].map(f => fs.readFileSync(path.join(__dirname, '../src', f), 'utf8')).join('\n')
  + '\n;globalThis.__x={CHARS,CHAR_IDS,STAGES,STAGE_IDS,Game,AI,blankRaw,K};');
const { CHAR_IDS, STAGE_IDS, Game, AI } = globalThis.__x;
const N = +(process.argv[2] || 2), LV = +(process.argv[3] || 9);
const w = {}, n = {}, vs = {}, dmg = {}, sd = {};
for (const c of CHAR_IDS) { w[c] = 0; n[c] = 0; dmg[c] = 0; sd[c] = 0; vs[c] = {}; for (const d of CHAR_IDS) vs[c][d] = 0; }
for (let r = 0; r < N; r++) for (const a of CHAR_IDS) for (const b of CHAR_IDS) {
  if (a === b) continue;
  for (const st of STAGE_IDS) {
    const g = new Game({ stage: st, stocks: 3, time: 7, players: [{ char: a, kind: 'cpu', level: LV }, { char: b, kind: 'cpu', level: LV }] });
    g.intro = 0; const ais = g.fighters.map(f => new AI(f.level));
    while (!g.over && g.frame < 30000) { g.step(g.fighters.map((f, i) => ais[i].act(g, f))); g.events.length = 0; }
    n[a]++; n[b]++; dmg[a] += g.fighters[0].dealt; dmg[b] += g.fighters[1].dealt;
    sd[a] += g.fighters[0].falls - g.fighters[1].kos; sd[b] += g.fighters[1].falls - g.fighters[0].kos;
    if (g.winner === 0) { w[a]++; vs[a][b]++; } else if (g.winner === 1) { w[b]++; vs[b][a]++; }
  }
}
const per = N * STAGE_IDS.length * 2;
console.log('perso   victoires   dégâts/match  chutes seul   ' + CHAR_IDS.map(c => c.slice(0, 5).padStart(6)).join(''));
for (const c of CHAR_IDS) console.log(c.padEnd(7), (100 * w[c] / n[c]).toFixed(0).padStart(5) + ' %', (dmg[c] / n[c]).toFixed(0).padStart(11), (sd[c] / n[c]).toFixed(2).padStart(12), '   ',
  CHAR_IDS.map(d => (c === d ? '  –' : (100 * vs[c][d] / per).toFixed(0)).padStart(6)).join(''));
