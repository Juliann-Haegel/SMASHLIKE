// Nouvelle IA contre une ancienne : mêmes personnages des deux côtés, tous les terrains, côtés alternés.
//   node test/iaduel.js <ancienne ai.js> [N] [niveau]
const fs = require('fs'), path = require('path'), vm = require('vm');
const src = f => fs.readFileSync(path.join(__dirname, '../src', f), 'utf8');
if (!process.argv[2]) { console.log('usage : node test/iaduel.js <ancienne ai.js> [N] [niveau]'); process.exit(1); }
vm.runInThisContext(src('data.js') + '\n' + src('engine.js') + '\n' + src('ai.js')
  + '\n' + fs.readFileSync(process.argv[2], 'utf8').replace("'use strict';", '').replace('class AI {', 'class AIOld {')
  + '\n;globalThis.__x={CHARS,CHAR_IDS,STAGES,STAGE_IDS,Game,AI,AIOld,blankRaw,K};');
const { CHAR_IDS, STAGE_IDS, Game, AI, AIOld } = globalThis.__x;
const N = +(process.argv[3] || 1), LV = +(process.argv[4] || 9);
let w = 0, l = 0, n = 0, sdN = 0, sdO = 0; const per = {};
for (let k = 0; k < N; k++) for (const a of CHAR_IDS) for (const st of STAGE_IDS) for (const side of [0, 1]) {
  const g = new Game({ stage: st, stocks: 3, time: 7, players: [{ char: a, kind: 'cpu', level: LV }, { char: a, kind: 'cpu', level: LV }] });
  g.intro = 0;
  const ais = side ? [new AIOld(LV), new AI(LV)] : [new AI(LV), new AIOld(LV)];
  while (!g.over && g.frame < 30000) { g.step(g.fighters.map((f, i) => ais[i].act(g, f))); g.events.length = 0; }
  const me = g.fighters[side], ot = g.fighters[1 - side];
  n++; per[a] = per[a] || [0, 0]; per[a][1]++;
  if (g.winner === side) { w++; per[a][0]++; } else if (g.winner === 1 - side) l++;
  sdN += me.falls - ot.kos; sdO += ot.falls - me.kos;
}
console.log(`nouvelle IA contre ancienne, niveau ${LV} : ${(100 * w / n).toFixed(0)} % de victoires (${w}–${l} sur ${n})`);
console.log(`chutes seules par match : nouvelle ${(sdN / n).toFixed(2)}, ancienne ${(sdO / n).toFixed(2)}`);
console.log(CHAR_IDS.map(c => `${c} ${(100 * per[c][0] / per[c][1]).toFixed(0)}`).join('  '));
