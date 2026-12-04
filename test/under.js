// Remontée depuis le dessous du terrain : trace et bilan.
const fs = require('fs'), path = require('path'), vm = require('vm');
vm.runInThisContext(['data.js', 'engine.js', 'ai.js'].map(f => fs.readFileSync(path.join(__dirname, '../src', f), 'utf8')).join('\n')
  + '\n;globalThis.__x={CHARS,CHAR_IDS,Game,blankRaw};');
const { CHARS, CHAR_IDS, Game, blankRaw } = globalThis.__x;
const trace = process.argv[2];
for (const mode of ['vers le bord', 'neutre', 'vers le centre']) {
  let line = mode.padEnd(15);
  for (const id of CHAR_IDS) {
    let okc = 0, n = 0;
    for (const x0 of [-420, -380, -300, -220, -140, 140, 220, 300, 380, 420]) for (const y0 of [200, 260]) {
      const g = new Game({ stage: 'socle', stocks: 3, time: 0, players: [{ char: id, kind: 'human' }, { char: 'kael', kind: 'human' }] });
      g.intro = 0; const f = g.fighters[0];
      f.x = x0; f.y = y0; f.grounded = false; f.plat = null; f.state = 'air'; f.vx = f.vy = 0; f.jumps = 1;
      let done = false, up = -1;
      for (let i = 0; i < 300 && !done; i++) {
        const out = f.x < 0 ? -1 : 1, far = Math.abs(f.x) > 470, lx = far ? -out : mode === 'neutre' ? 0 : mode === 'vers le bord' ? out : -out;
        const r = blankRaw(); r.lx = lx; r.jump = i < 10 ? 1 : 0;
        if (up < 0 && i > 12 && f.state === 'air' && f.vy > 0) up = i;
        if (up >= 0 && i - up < 3) r.special = 1;
        if (up >= 0 && i - up < 16) { r.ly = -1; r.lx = lx * 0.5; }
        g.step([r, blankRaw()]); g.events.length = 0;
        if (trace === id + ':' + x0 + ':' + y0 + ':' + mode[0]) console.log(i, f.state, f.x.toFixed(0), f.y.toFixed(0), f.vx.toFixed(1), f.vy.toFixed(1));
        if (f.state === 'ledge' || f.grounded) done = true;
        if (f.state === 'dead') break;
      }
      n++; if (done) okc++;
    }
    line += ` ${id} ${okc}/${n}`;
  }
  console.log(line);
}
