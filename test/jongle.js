// Banc « jongleur » : un joueur scripté se place sous l'ordinateur et enchaîne les coups vers le haut,
// comme le ferait quelqu'un qui exploite une IA qui retombe toujours au même endroit.
//   node test/jongle.js [chemin d'une autre ai.js] [N] [niveau]
// Mesure : coups vers le haut encaissés en l'air, plus longue série, temps passé perché au-dessus de l'adversaire.
const fs = require('fs'), path = require('path'), vm = require('vm');
const src = f => fs.readFileSync(path.join(__dirname, '../src', f), 'utf8');
const aiPath = process.argv[2] && process.argv[2] !== '-' ? process.argv[2] : path.join(__dirname, '../src/ai.js');
vm.runInThisContext(src('data.js') + '\n' + src('engine.js') + '\n' + fs.readFileSync(aiPath, 'utf8')
  + '\n;globalThis.__x={CHARS,CHAR_IDS,STAGES,STAGE_IDS,Game,AI,blankRaw,K};');
const { CHAR_IDS, STAGE_IDS, Game, AI, blankRaw } = globalThis.__x;
const N = +(process.argv[3] || 1), LV = +(process.argv[4] || 9);
const sgn = v => (v > 0 ? 1 : v < 0 ? -1 : 0);

// Le jongleur : une IA ordinaire, sauf quand l'adversaire est au-dessus de lui.
class Jongleur {
  constructor() { this.base = new AI(LV); this.cd = 0; this.hold = 0; }
  act(g, f) {
    const o = g.fighters.find(q => q !== f), m = g.main;
    const dx = o.x - f.x, dy = o.y - f.y, adx = Math.abs(dx);
    if (this.cd > 0) this.cd--;
    const above = dy < -50 && adx < 300 && o.state !== 'dead' && o.state !== 'respawn' && o.invuln <= 0 && o.x > m.x1 && o.x < m.x2 && f.x > m.x1 - 5 && f.x < m.x2 + 5;
    if (!above || !(f.state === 'ground' || f.state === 'air')) return this.base.act(g, f);
    const r = blankRaw();
    const px = o.x + o.vx * 6;                          // il vise l'endroit où elle va retomber
    r.lx = Math.abs(px - f.x) > 22 ? sgn(px - f.x) : 0;
    if (this.hold > 0) { this.hold--; r.jump = true; }
    if (this.cd > 0) return r;
    if (f.state === 'ground') {
      if (adx < 46 && dy > -150) { if (o.pct > 80) r.ry = -1; else { r.ly = -0.7; r.lx *= 0.2; r.attack = true; } this.cd = 14; }
      else if (adx < 90 && dy < -120 && dy > -330 && (o.vy >= -2 || o.grounded)) { r.jump = true; this.hold = dy < -200 ? 8 : 2; this.cd = 6; }
    } else if (adx < 62 && dy < -20 && dy > -140) { r.ly = -1; r.lx *= 0.3; r.attack = true; this.cd = 16; }
    else if (adx < 90 && dy < -150 && dy > -330 && f.jumps > 0 && f.vy > 0) { r.jump = true; this.hold = 4; this.cd = 8; }
    return r;
  }
}

let hits = 0, dmg = 0, best = 0, camp = 0, campMax = 0, stocks = 0, wins = 0, games = 0, frames = 0, airT = 0;
for (let k = 0; k < N; k++) for (const a of CHAR_IDS) for (const st of STAGE_IDS) {
  const b = CHAR_IDS[(CHAR_IDS.indexOf(a) + 3 + k * 2 + STAGE_IDS.indexOf(st)) % CHAR_IDS.length];
  const g = new Game({ stage: st, stocks: 3, time: 7, players: [{ char: a, kind: 'cpu', level: LV }, { char: b, kind: 'cpu', level: LV }] });
  g.intro = 0;
  const J = new Jongleur(), bot = new AI(LV), j = g.fighters[0], v = g.fighters[1];
  let lastPct = 0, serie = 0, sinceHit = 0, c = 0;
  while (!g.over && g.frame < 30000) {
    g.step([J.act(g, j), bot.act(g, v)]); g.events.length = 0;
    if (v.pct > lastPct && !v.grounded && v.y < j.y - 30 && Math.abs(v.x - j.x) < 120) {
      hits++; dmg += v.pct - lastPct; serie = sinceHit < 110 ? serie + 1 : 1; sinceHit = 0; if (serie > best) best = serie;
    }
    sinceHit++; lastPct = v.pct;
    if (v.grounded && v.plat && v.plat !== g.main && v.state === 'ground' && j.grounded && j.plat === g.main && j.y > v.y + 60) { c++; camp++; if (c > campMax) campMax = c; } else c = 0;
    if (!v.grounded && v.y < j.y - 60 && v.x > g.main.x1 && v.x < g.main.x2) airT++;
  }
  frames += g.frame; stocks += 3 - v.stocks; games++; if (g.winner === 0) wins++;
}
console.log(`IA testée : ${path.relative(process.cwd(), aiPath)} — ${games} matchs, niveau ${LV}`);
console.log(`coups vers le haut encaissés en l'air : ${(hits / games).toFixed(1)} par match (${(dmg / games).toFixed(0)} % de dégâts), plus longue série ${best}`);
console.log(`temps en l'air au-dessus du jongleur : ${(100 * airT / frames).toFixed(1)} % du match`);
console.log(`perchée sur une plateforme au-dessus de lui : ${(100 * camp / frames).toFixed(1)} % du match, plus long séjour ${(campMax / 60).toFixed(1)} s`);
console.log(`victoires du jongleur : ${(100 * wins / games).toFixed(0)} %`);

// Second scénario : un adversaire passif qui reste au sol, sous l'ordinateur, sans jamais attaquer.
{
  let camp = 0, campMax = 0, frames = 0, games = 0;
  for (const a of CHAR_IDS) for (const st of STAGE_IDS) {
    const g = new Game({ stage: st, stocks: 3, time: 3, players: [{ char: 'kael', kind: 'cpu', level: LV }, { char: a, kind: 'cpu', level: LV }] });
    if (!g.plats.length) continue;
    g.intro = 0;
    const bot = new AI(LV), j = g.fighters[0], v = g.fighters[1], r = blankRaw();
    let c = 0;
    while (!g.over && g.frame < 10800) {
      r.lx = j.grounded && j.state === 'ground' && Math.abs(v.x - j.x) > 30 && v.x > g.main.x1 + 40 && v.x < g.main.x2 - 40 ? sgn(v.x - j.x) * 0.5 : 0;
      g.step([r, bot.act(g, v)]); g.events.length = 0;
      if (v.grounded && v.plat && v.plat !== g.main && j.grounded && j.plat === g.main && j.y > v.y + 60) { c++; camp++; if (c > campMax) campMax = c; } else c = 0;
    }
    frames += g.frame; games++;
  }
  console.log(`face à un adversaire passif resté au sol (${games} matchs) : perchée ${(100 * camp / frames).toFixed(1)} % du temps, plus long séjour ${(campMax / 60).toFixed(1)} s`);
}
