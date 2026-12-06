// Comment meurt-on ? Part des vies perdues en éjection directe depuis le terrain, sur un coup reçu hors du terrain, ou faute d'avoir pu revenir.
// node test/morts.js [tours] [niveau] [GROW]   — ordinateur contre ordinateur, toutes les affiches
const fs = require('fs'), path = require('path'), vm = require('vm');
vm.runInThisContext(['data.js', 'engine.js', 'ai.js'].map(f => fs.readFileSync(path.join(__dirname, '../src', f), 'utf8')).join('\n')
  + '\n;globalThis.__x={CHARS,CHAR_IDS,STAGES,STAGE_IDS,Game,AI,blankRaw,K};');
const { CHAR_IDS, STAGE_IDS, Game, AI, K } = globalThis.__x;
const N = +(process.argv[2] || 1), LV = +(process.argv[3] || 9); if (process.argv[4]) K.GROW = +process.argv[4];
let frames = 0, games = 0; const C = { A: 0, B: 0, C: 0 }, P = { A: 0, B: 0, C: 0 };
// A : éjecté d'un coup reçu sur le terrain · B : touché hors du terrain (empêché de revenir) · C : sorti du terrain vivant, n'a pas réussi à revenir
const ko0 = Game.prototype.ko, la0 = Game.prototype.launch;
Game.prototype.launch = function (a, v) { const m = this.main; v.__off = v.x < m.x1 - 10 || v.x > m.x2 + 10 || v.y > 30; return la0.apply(this, arguments); };
Game.prototype.ko = function (f) { const k = f.__off ? 'B' : f.state === 'hitstun' ? 'A' : 'C'; C[k]++; P[k] += f.pct; f.__off = false; return ko0.call(this, f); };
for (let r = 0; r < N; r++) for (const a of CHAR_IDS) for (const b of CHAR_IDS) {
  if (a === b) continue;
  for (const st of STAGE_IDS) {
    const g = new Game({ stage: st, stocks: 3, time: 7, players: [{ char: a, kind: 'cpu', level: LV }, { char: b, kind: 'cpu', level: LV }] });
    g.intro = 0; const ais = g.fighters.map(f => new AI(f.level));
    while (!g.over && g.frame < 30000) { g.step(g.fighters.map((f, i) => ais[i].act(g, f))); g.events.length = 0; }
    frames += g.frame; games++;
  }
}
const t = C.A + C.B + C.C, pc = k => `${(100 * C[k] / t).toFixed(0)} % (à ${(P[k] / Math.max(1, C[k])).toFixed(0)} %)`;
console.log(`GROW ${K.GROW} · ${games} matchs · ${t} vies perdues · éjecté depuis le terrain ${pc('A')} · touché hors du terrain ${pc('B')} · n'a pas pu revenir ${pc('C')} · durée moyenne ${(frames / games / 60).toFixed(0)} s`);
