const fs = require('fs'), path = require('path'), vm = require('vm');
vm.runInThisContext(['data.js', 'engine.js', 'ai.js'].map(f => fs.readFileSync(path.join(__dirname, '../src', f), 'utf8')).join('\n') + '\n;globalThis.__x={CHARS,CHAR_IDS,Game,AI,blankRaw};');
const { Game, AI, blankRaw } = globalThis.__x;
const V = process.argv[2];
let okc = 0, n = 0;
for (const [x, y] of [[-230, 150], [-150, 220], [-320, 60], [230, 150], [-90, 120], [-260, -80], [300, 250], [-380, 200]]) {
  const g = new Game({ stage: 'socle', stocks: 3, time: 0, players: [{ char: 'mio', kind: 'human' }, { char: 'kael', kind: 'human' }] }); g.intro = 0;
  const f = g.fighters[0], m = g.main, bot = new AI(9);
  f.x = (x < 0 ? m.x1 : m.x2) + x; f.y = y; f.grounded = false; f.plat = null; f.state = 'air'; f.vx = f.vy = 0; f.jumps = 0;
  let got = false, log = [];
  for (let i = 0; i < 300 && !got && f.state !== 'dead'; i++) {
    const r = bot.act(g, f); g.step([r, blankRaw()]); g.events.length = 0;
    if (V && i % 6 === 0) log.push(`${i} ${f.state}/${f.move ? f.move.name : ''} f=${f.x | 0},${f.y | 0} p=${f.steerP ? (f.steerP.x | 0) + ',' + (f.steerP.y | 0) : '-'} st=${r.lx.toFixed(1)},${r.ly.toFixed(1)}${r.special ? ' S' : ''}`);
    got = f.state === 'ledge' || f.grounded;
  }
  n++; if (got) okc++; console.log(x, y, got ? 'ok' : 'RATÉ ' + f.state); if (V && !got) console.log(log.join('\n'));
}
console.log(okc + '/' + n);
