// Diagnostic d'un personnage joué par l'ordinateur : usage et rendement de chaque coup.  node test/diag.js <perso> [adversaires séparés par des virgules] [matchs par terrain]
const fs = require('fs'), path = require('path'), vm = require('vm');
vm.runInThisContext(['data.js', 'engine.js', 'ai.js'].map(f => fs.readFileSync(path.join(__dirname, '../src', f), 'utf8')).join('\n')
  + '\n;globalThis.__x={CHARS,CHAR_IDS,STAGES,STAGE_IDS,Game,AI,blankRaw,K};');
const { CHAR_IDS, STAGE_IDS, Game, AI } = globalThis.__x;
const ID = process.argv[2], OPP = (process.argv[3] || 'kael,tonk,nova,garok').split(','), N = +(process.argv[4] || 2), LV = 9;
const use = {}, dm = {}; let wins = 0, tot = 0, dealt = 0, taken = 0, frames = 0, kos = 0, falls = 0;
for (const b of OPP) for (let r = 0; r < N; r++) for (const st of STAGE_IDS) for (const side of [0, 1]) {
  const pl = [{ char: ID, kind: 'cpu', level: LV }, { char: b, kind: 'cpu', level: LV }]; if (side) pl.reverse();
  const g = new Game({ stage: st, stocks: 3, time: 7, players: pl }); g.intro = 0; const ais = g.fighters.map(f => new AI(f.level));
  const me = g.fighters[side], him = g.fighters[1 - side]; let seq = -1, lastP = 0;
  while (!g.over && g.frame < 30000) {
    g.step(g.fighters.map((f, i) => ais[i].act(g, f)));
    if (me.state === 'attack' && me.move && me.moveSeq !== seq) { seq = me.moveSeq; use[me.move.name] = (use[me.move.name] || 0) + 1; }
    if (him.pct > lastP) { const e = g.events.find(e => e.type === 'hit'); const k = (g.lastEl && 0) || (me.state === 'attack' && me.move ? me.move.name : 'autre'); dm[k] = (dm[k] || 0) + him.pct - lastP; }
    lastP = him.pct; g.events.length = 0;
  }
  tot++; if (g.winner === side) wins++; dealt += me.dealt; taken += him.dealt; frames += g.frame; kos += me.kos; falls += me.falls;
}
console.log(ID, 'contre', OPP.join(','), '→', (100 * wins / tot).toFixed(0) + ' % de victoires sur', tot, '· infligés', (dealt / tot).toFixed(0), '· subis', (taken / tot).toFixed(0), '· KO', (kos / tot).toFixed(2), '· chutes', (falls / tot).toFixed(2), '· durée', (frames / tot / 60).toFixed(0) + ' s');
const names = Object.keys(use).sort((a, b) => use[b] - use[a]);
console.log(names.map(k => `${k} ${(use[k] / tot).toFixed(1)}× ${((dm[k] || 0) / tot).toFixed(0)}%`).join(' | '));
console.log('hors coup (projectiles, etc.) :', ((dm.autre || 0) / tot).toFixed(0) + '%');
