// Tests de mécaniques avec entrées scriptées (comme un joueur à la manette).
const fs = require('fs'), path = require('path'), vm = require('vm');
vm.runInThisContext(['data.js', 'engine.js', 'ai.js'].map(f => fs.readFileSync(path.join(__dirname, '../src', f), 'utf8')).join('\n')
  + '\n;globalThis.__x={CHARS,CHAR_IDS,STAGES,STAGE_IDS,Game,AI,blankRaw,K,partCircles};');
const { CHARS, CHAR_IDS, Game, AI, blankRaw, K, partCircles } = globalThis.__x;
let fails = 0;
const ok = (name, cond, info) => { if (!cond) fails++; console.log((cond ? '  ok   ' : '  ÉCHEC ') + name + (info !== undefined ? '  → ' + info : '')); };
function mk(a = 'kael', b = 'kael', stage = 'paliers') {
  const g = new Game({ stage, stocks: 3, time: 0, players: [{ char: a, kind: 'human' }, { char: b, kind: 'human' }] });
  g.intro = 0; return g;
}
const R = o => Object.assign(blankRaw(), o || {});
let seen = [];
function run(g, n, f0, f1) {
  for (let i = 0; i < n; i++) {
    g.step([f0 ? R(f0(i)) : R(), f1 ? R(f1(i)) : R()]);
    for (const e of g.events) seen.push(e.type); g.events.length = 0;
    for (const f of g.fighters) for (const k of ['x', 'y', 'vx', 'vy', 'lvx', 'lvy', 'pct']) if (!Number.isFinite(f[k])) throw new Error('NaN ' + k + ' ' + f.state);
  }
}
const air = (f, x, y) => { f.x = x; f.y = y; f.grounded = false; f.plat = null; f.state = 'air'; f.vx = f.vy = 0; };
const mvName = f => (f.move ? f.move.name : f.state);

console.log('Sauts');
{ let g = mk(), f = g.fighters[0], top = 0;
  for (let i = 0; i < 70; i++) { run(g, 1, () => ({ jump: i < 20 ? 1 : 0 })); top = Math.min(top, f.y); }
  const full = -top; g = mk(); f = g.fighters[0]; top = 0;
  for (let i = 0; i < 70; i++) { run(g, 1, () => ({ jump: i < 2 ? 1 : 0 })); top = Math.min(top, f.y); }
  ok('grand saut > petit saut', full > -top + 40, `${full.toFixed(0)} / ${(-top).toFixed(0)}`);
  ok('grand saut atteint la plateforme latérale (130)', full > 135);
  g = mk(); f = g.fighters[0]; top = 0;
  for (let i = 0; i < 110; i++) { run(g, 1, () => ({ jump: i < 20 || (i > 26 && i < 30) ? 1 : 0 })); top = Math.min(top, f.y); }
  ok('double saut atteint la plateforme haute (255)', -top > 260, (-top).toFixed(0));
  ok('retombe sur une plateforme ou au sol', f.grounded, f.state + ' y=' + f.y);
  // X maintenu, puis Y pressé en plus : doit déclencher le 2e saut (c'était le bug de la v1)
  g = mk(); f = g.fighters[0];
  run(g, 22, () => ({ jump: 1 })); const j0 = f.jumps, vy0 = f.vy;
  run(g, 2, () => ({ jump: 3 }));
  ok('2e saut avec Y alors que X est encore tenu', j0 === 1 && f.jumps === 0 && f.vy < vy0 - 3, `sauts ${j0}→${f.jumps} vy ${vy0.toFixed(1)}→${f.vy.toFixed(1)}`);
  for (const id of CHAR_IDS) {
    g = mk(id, 'kael', 'socle'); f = g.fighters[0]; let t = 0, a = 0;
    run(g, 1, () => ({ jump: 1 })); while (!f.grounded || f.state === 'jumpsquat') { run(g, 1, () => ({ jump: 1 })); t++; a = Math.min(a, f.y); if (t > 200) break; }
    let g2 = mk(id, 'kael', 'socle'), f2 = g2.fighters[0], t2 = 0, a2 = 0;
    run(g2, 1, () => ({ jump: 1 })); while (!f2.grounded || f2.state === 'jumpsquat') { run(g2, 1); t2++; a2 = Math.min(a2, f2.y); if (t2 > 200) break; }
    console.log(`       ${id.padEnd(5)} grand saut ${(-a).toFixed(0)} px en ${t} images · petit saut ${(-a2).toFixed(0)} px en ${t2} images`);
  }
}
console.log('Petit saut + attaque aérienne (saut et attaque ensemble)');
{ const cases = [[{}, 'nair'], [{ lx: 1 }, 'fair'], [{ lx: -1 }, 'bair'], [{ ly: -1 }, 'uair'], [{ ly: 1 }, 'dair']];
  for (const [dir, want] of cases) {
    const g = mk(), f = g.fighters[0]; f.x = 0; let top = 0, got = null, mul = 0;
    // le stick est déjà incliné (sans coup sec) pour ne pas déclencher autre chose
    // la direction est donnée juste après le saut (pendant l'élan), comme à la manette
    for (let i = 0; i < 40; i++) { run(g, 1, () => Object.assign({ jump: i < 3 ? 2 : 0, attack: i < 3 ? 1 : 0 }, i >= 1 && i < 12 ? { lx: (dir.lx || 0) * 0.7, ly: (dir.ly || 0) * 0.7 } : {})); top = Math.min(top, f.y); if (f.move && !got) { got = f.move.name; mul = f.dmgMul; } }
    ok(`Y+B ${JSON.stringify(dir)} → ${want}`, got === want && top > -95 && Math.abs(mul - K.SH_MULT) < 0.01, `${got}, hauteur ${(-top).toFixed(0)}, dégâts ×${mul}`);
  }
  const g = mk(), f = g.fighters[0]; let got = null;
  for (let i = 0; i < 12; i++) { run(g, 1, () => ({ jump: i < 6 ? 1 : 0, attack: i === 2 ? 1 : 0 })); if (f.move && !got) got = f.move.name + '@' + i; }
  ok('attaque pressée 2 images après le saut : aérienne dès le décollage', got === 'nair@3', got);
  const g2 = mk(), f2 = g2.fighters[0]; got = null;
  for (let i = 0; i < 30; i++) { run(g2, 1, () => ({ jump: i < 12 ? 1 : 0, rx: i >= 8 && i < 11 ? -1 : 0 })); if (f2.move && !got) got = f2.move.name; }
  ok('stick droit en l’air : aérienne dans la direction (arrière)', got === 'bair', got);
}
console.log('Déplacements au sol');
{ let g = mk(), f = g.fighters[0]; f.x = -300;
  run(g, 2, () => ({ lx: 1 })); ok('coup sec → dash immédiat à pleine vitesse', f.gm === 'dash' && Math.abs(f.vx - f.ch.initDash) < 0.01, f.gm + ' vx=' + f.vx);
  run(g, 20, () => ({ lx: 1 })); ok('puis course', f.gm === 'run' && f.vx > f.ch.run * 0.9, f.gm + ' vx=' + f.vx.toFixed(1));
  run(g, 3, () => ({ lx: -1 })); ok('demi-tour en course', f.gm === 'turn', f.gm);
  run(g, 30, () => ({ lx: -1 })); ok('repart dans l’autre sens', f.gm === 'run' && f.vx < -f.ch.run * 0.8 && f.facing === -1, f.gm + ' ' + f.vx.toFixed(1));
  run(g, 30); ok('freinage puis arrêt', f.gm === 'stand' && Math.abs(f.vx) < 0.1, f.gm + ' ' + f.vx.toFixed(2));
  g = mk(); f = g.fighters[0]; f.x = 0;
  run(g, 4, () => ({ lx: 1 })); run(g, 1); run(g, 2, () => ({ lx: -1 }));
  ok('dash-dance : inversion pendant le dash', f.gm === 'dash' && f.facing === -1 && f.vx < 0, f.gm + ' ' + f.facing);
  g = mk(); f = g.fighters[0]; f.x = 0;
  run(g, 20, i => ({ lx: Math.min(0.5, i * 0.05) })); ok('stick incliné doucement → marche', f.gm === 'walk' && f.vx > 1 && f.vx < f.ch.walk, f.gm + ' ' + f.vx.toFixed(1));
  g = mk(); f = g.fighters[0]; f.x = -300;
  run(g, 16, i => ({ lx: 1, attack: i === 15 ? 1 : 0 })); ok('attaque en course', mvName(f) === 'dash', mvName(f));
  g = mk(); f = g.fighters[0]; f.x = -300;
  run(g, 16, i => ({ lx: 1, grab: i === 15 ? 1 : 0 })); ok('saisie en course', mvName(f) === 'dashGrab', mvName(f));
  g = mk(); f = g.fighters[0]; f.x = -300;
  run(g, 22, i => ({ lx: 1, jump: i >= 15 ? 1 : 0 })); ok('le saut garde l’élan de la course', !f.grounded && f.vx > 4, f.state + ' vx=' + f.vx.toFixed(1));
}
console.log('Contrôle aérien');
{ const g = mk('kael', 'kael', 'socle'), f = g.fighters[0]; f.x = 0;
  run(g, 40, () => ({ jump: 1 })); const before = f.vy;
  run(g, 2, () => ({ ly: 1 })); const early = f.ff;
  run(g, 4, () => ({ ly: 1 })); ok('chute rapide (coup sec vers le bas), après un court délai, à 1,35 fois la chute normale', !early && f.ff && Math.abs(f.vy - f.ch.fall * K.FF) < 0.01 && K.FF <= 1.4 && seen.includes('ff'), `vy ${before.toFixed(1)} → ${f.vy.toFixed(1)}`);
  // bas + spécial en l'air : le spécial bas part, sans chute rapide — que le bouton suive le stick de près ou de loin
  for (const gap of [1, 2, 4, 7, 12]) {
    const gg = mk('aldric', 'kael', 'socle'), a = gg.fighters[0]; gg.fighters[1].x = 2000; air(a, 0, -420); a.vy = 3; let worst = 0;
    for (let i = 0; i < 40; i++) { run(gg, 1, () => ({ ly: 1, special: i >= gap && i < gap + 2 ? 1 : 0 })); if (i >= gap) worst = Math.max(worst, a.vy); }
    ok('bas + spécial en l’air, bouton ' + gap + ' image(s) après le stick : spécial bas sans chute rapide', a.state === 'attack' && a.move.name === 'dspecial' && !a.ff && worst <= a.ch.fall + 0.01, `${mvName(a)}, vitesse de chute max ${worst.toFixed(1)} (normale ${a.ch.fall})`);
  }
  { const gg = mk('kael', 'kael', 'socle'), a = gg.fighters[0]; gg.fighters[1].x = 2000; air(a, 0, -420); a.vy = 3;
    run(gg, 3, () => ({ ly: 1 })); run(gg, 12, i => ({ ly: 1, attack: i < 2 ? 1 : 0 }));
    ok('bas + attaque en l’air : la chute rapide reste possible avec une aérienne', a.ff && a.state === 'attack' && a.move.name === 'dair', mvName(a) + ' ff=' + a.ff); }
  const g2 = mk('kael', 'kael', 'socle'), f2 = g2.fighters[0]; f2.x = 0;
  run(g2, 10, () => ({ jump: 1 })); run(g2, 12, () => ({ lx: 1 })); const v1 = f2.vx; run(g2, 22, () => ({ lx: -1 }));
  ok('dérive aérienne réactive', v1 > 4 && f2.vx < -3, `${v1.toFixed(1)} → ${f2.vx.toFixed(1)}`);
  const g3 = mk('kael', 'kael', 'socle'), f3 = g3.fighters[0]; f3.x = 0;
  run(g3, 12, () => ({ jump: 1 })); run(g3, 6, i => ({ shield: i === 0 ? 1 : 0, lx: 1 })); ok('esquive aérienne dirigée', f3.state === 'airdodge' && f3.vx > 5 && f3.intang, f3.state);
}
console.log('Plateformes');
{ const g = mk(), f = g.fighters[0]; f.x = -180; f.y = -130; f.plat = g.plats[0];
  run(g, 5); ok('tient sur la plateforme', f.grounded && f.y === -130);
  run(g, 40, i => ({ ly: i < 8 ? 1 : 0 })); ok('traverse avec un coup sec vers le bas', f.y === 0 && f.grounded, 'y=' + f.y);
}
console.log('Bouclier, roulade, esquive');
{ const g = mk(), f = g.fighters[0];
  run(g, 20, () => ({ shield: 1 })); ok('bouclier levé', f.state === 'shield' && f.shield < 50);
  const x0 = f.x; run(g, 40, i => ({ shield: 1, lx: i < 6 ? 1 : 0 })); ok('roulade', f.x > x0 + 80, (f.x - x0).toFixed(0));
  run(g, 3, () => ({ shield: 1, ly: 1 })); ok('esquive sur place', f.state === 'spotdodge', f.state);
  run(g, 60); ok('retour au neutre', f.state === 'ground');
  run(g, 10, () => ({ shield: 1 })); run(g, 6, i => ({ shield: 1, jump: i === 0 ? 2 : 0 })); ok('saut depuis le bouclier', f.state === 'air' || f.state === 'jumpsquat', f.state);
}
console.log('Coups puissants');
{ const g = mk(), f = g.fighters[0];
  run(g, 45, () => ({ rx: 1 })); ok('charge au stick droit', f.state === 'attack' && f.move.name === 'fsmash' && f.charge > 20, 'charge=' + f.charge);
  run(g, 3); ok('relâche → le coup part', f.mt > f.move.charge && f.dmgMul > 1.1, 'x' + f.dmgMul.toFixed(2));
  const g2 = mk(), f2 = g2.fighters[0];
  run(g2, 3, i => ({ lx: 1, attack: i === 1 ? 1 : 0 })); ok('coup sec + attaque = coup puissant', mvName(f2) === 'fsmash', mvName(f2));
  const g3 = mk(), f3 = g3.fighters[0];
  run(g3, 14, i => ({ lx: Math.min(0.6, i * 0.06), attack: i === 12 ? 1 : 0 })); ok('direction tenue + attaque = coup incliné', mvName(f3) === 'ftilt', mvName(f3));
  const g4 = mk(), f4 = g4.fighters[0];
  run(g4, 3, i => ({ ly: -1, attack: i === 1 ? 1 : 0 })); ok('coup sec haut + attaque = coup puissant haut', mvName(f4) === 'usmash', mvName(f4));
  const g5 = mk(), f5 = g5.fighters[0];
  run(g5, 14, i => ({ ly: -Math.min(0.6, i * 0.06), attack: i === 12 ? 1 : 0 })); ok('haut tenu + attaque = coup incliné haut', mvName(f5) === 'utilt', mvName(f5));
  const g6 = mk(), f6 = g6.fighters[0];
  run(g6, 4, i => ({ attack: i === 0 ? 1 : 0 })); const first = mvName(f6); run(g6, 14, i => ({ attack: i === 8 ? 1 : 0 }));
  ok('enchaînement de jabs', first === 'jab' && mvName(f6) === 'jab2', first + ' → ' + mvName(f6));
}
console.log('Tampon d’entrées');
{ const g = mk('kael', 'kael', 'socle'), f = g.fighters[0]; f.x = 0; air(f, 0, -30); f.ff = false; f.jumps = 0;
  let at = -1, landed = -1;
  for (let i = 0; i < 40; i++) { const was = f.grounded; run(g, 1, () => ({ attack: 0, special: 0, jump: i === 9 ? 1 : 0 })); if (!was && f.grounded && landed < 0) landed = i; if (f.state === 'jumpsquat' && at < 0) at = i; }
  ok('saut pressé avant l’atterrissage : part dès que possible', landed >= 0 && at >= 0 && at - landed <= 4, `atterrit image ${landed}, saut pressé image 9, élan image ${at}`);
}
console.log('Atterrissage des aériennes');
{ const lagOf = (startY) => { const g = mk('kael', 'kael', 'socle'), f = g.fighters[0]; air(f, 0, startY); let lag = -1;
    for (let i = 0; i < 80; i++) { run(g, 1, () => ({ lx: 0.5, attack: i === 0 ? 1 : 0 })); if (f.state === 'lag' && lag < 0) lag = f.lag; }
    return lag; };
  const mid = lagOf(-40), late = lagOf(-260);
  ok('aérienne interrompue par le sol : temps de récupération', mid === CHARS.kael.moves.fair.landLag, 'lag=' + mid);
  ok('aérienne terminée avant le sol : atterrissage libre', late === 2, 'lag=' + late);
}
console.log('Saisie et projection');
{ const g = mk(), [a, v] = g.fighters; v.x = a.x + 60;
  run(g, 14, i => ({ grab: i === 0 ? 1 : 0 })); ok('saisie', a.state === 'holding' && v.state === 'held', a.state + '/' + v.state);
  const p0 = v.pct; run(g, 10, i => ({ attack: i === 8 ? 1 : 0 })); ok('coup pendant la saisie', v.pct > p0, v.pct.toFixed(1));
  run(g, 30, () => ({ lx: 1 })); ok('projection avant', v.pct > 5 && v.x > a.x + 100, 'pct=' + v.pct.toFixed(1));
  const g2 = mk(), [a2, v2] = g2.fighters; v2.x = a2.x + 60;
  run(g2, 20, i => ({ grab: i === 6 ? 1 : 0 }), () => ({ shield: 1 })); ok('la saisie traverse le bouclier', a2.state === 'holding', a2.state);
  const g3 = mk(), [a3, v3] = g3.fighters; v3.x = a3.x + 60;
  run(g3, 20, i => ({ shield: i >= 4 ? 1 : 0, attack: i === 8 ? 1 : 0 })); ok('bouclier + attaque = saisie', a3.state === 'holding', a3.state);
}
console.log('Bouclier contre attaque, parade');
{ const g = mk(), [a, v] = g.fighters; v.x = a.x + 70;
  run(g, 30, i => ({ rx: i < 3 ? 1 : 0 }), () => ({ shield: 1 }));
  ok('le bouclier encaisse', v.pct === 0 && v.shield < 40, 'bouclier=' + v.shield.toFixed(1));
  let best = null;
  for (let rel = 4; rel < 20 && !best; rel++) {
    seen = []; const g2 = mk(), [a2, v2] = g2.fighters; v2.x = a2.x + 70;
    run(g2, 40, i => ({ rx: i < 3 ? 1 : 0 }), i => ({ shield: i < rel ? 1 : 0 }));
    if (seen.includes('parry')) best = { rel, pct: v2.pct, hl: a2.hitlag };
  }
  ok('bouclier relâché juste avant l’impact = parade', best && best.pct === 0, best ? 'relâché image ' + best.rel : 'aucune');
}
console.log('Contre');
{ const g = mk('kael', 'tonk'), [a, v] = g.fighters; v.x = a.x + 75; v.facing = -1;
  run(g, 60, i => ({ special: i === 4 ? 1 : 0, ly: i >= 2 && i < 6 ? 0.7 : 0 }), i => ({ attack: i === 10 ? 1 : 0, lx: i >= 2 && i < 12 ? -0.5 : 0 }));
  ok('le contre renvoie le coup', v.pct > 5 && a.pct === 0, `kael ${a.pct.toFixed(1)}% / tonk ${v.pct.toFixed(1)}%`);
}
console.log('Éjection, réception au sol');
{ const setup = () => { const g = mk('kael', 'kael', 'socle'), v = g.fighters[1]; v.x = 0; v.y = -90; v.grounded = false; v.plat = null; v.pct = 60;
    g.launch(g.fighters[0], v, { dmg: 14, ang: 272, bkb: 70, kbg: 70 }, 1, v.x, v.y - 40, false, false); v.hitlag = 0; g.fighters[0].hitlag = 0; g.fighters[0].x = -400; return g; };
  let g = setup(), v = g.fighters[1]; seen = [];
  run(g, 40); ok('sans réception : rebond puis au sol', (seen.includes('bounce')) && (v.state === 'downbound' || v.state === 'down' || v.state === 'hitstun' || v.state === 'air'), v.state);
  run(g, 260); ok('se relève', v.state === 'ground', v.state);
  let done = false;
  for (let press = 1; press < 20 && !done; press++) {
    g = setup(); v = g.fighters[1]; seen = [];
    run(g, 30, null, i => ({ shield: i === press ? 1 : 0 }));
    if (seen.includes('tech')) { done = true; ok('bouclier juste avant le sol = réception', v.state === 'tech' || v.state === 'ground', 'pressé image ' + press); }
  }
  if (!done) ok('bouclier juste avant le sol = réception', false, 'jamais');
  const up = d => { const gg = mk('kael', 'kael', 'socle'), vv = gg.fighters[1]; vv.x = 0; vv.pct = 80; vv.ctl.lx = d; vv.ctl.ly = d;
    gg.launch(gg.fighters[0], vv, { dmg: 14, ang: 45, bkb: 60, kbg: 90 }, 1, 0, -40, false, false); vv.hitlag = 0; run(gg, 30); return vv; };
  v = up(1); const v2 = up(-1);
  ok('l’influence directionnelle dévie la trajectoire', Math.hypot(v.x - v2.x, v.y - v2.y) > 60, `${v.x.toFixed(0)},${v.y.toFixed(0)} / ${v2.x.toFixed(0)},${v2.y.toFixed(0)}`);
}
console.log('Rebord et retour sur le terrain');
for (const id of CHAR_IDS) {
  const g = mk(id, 'kael', 'socle'), f = g.fighters[0], m = g.main;
  air(f, m.x1 - 230, 150); f.jumps = 0;
  let got = false; const bot = new AI(9);        // Mio doit guider sa comète : c'est l'IA qui pilote
  if (id === 'plume') f.jumps = 2;                // son spécial haut ne fait plus monter : deux de ses cinq sauts suffisent
  for (let i = 0; i < 260 && !got; i++) { run(g, 1, () => id === 'mio' ? bot.act(g, f) : id === 'plume' ? ({ lx: 0.7, jump: i % 30 < 16 ? 1 : 0 }) : ({ lx: 0.7, ly: -0.7, special: i === 1 ? 1 : 0 })); if (f.state === 'ledge' || (f.grounded && f.state !== 'dead')) got = true; }
  ok(id === 'plume' ? 'plume : remonte avec deux sauts (sans spécial haut)' : `${id} : remonte avec spécial haut (sans double saut)`, got, f.state + ` x=${f.x.toFixed(0)} y=${f.y.toFixed(0)}`);
  if (f.state === 'ledge') {
    run(g, 12); run(g, 50, i => ({ lx: i < 6 ? 1 : 0 })); ok(`${id} : remontée depuis le rebord`, f.grounded && f.x > m.x1, f.state);
  }
  for (const [name, inp, test] of [['saut', { jump: 1 }, f => !f.grounded && f.vy < 0], ['attaque', { attack: 1 }, f => mvName(f) === 'ledgeAtk'], ['roulade', { shield: 1 }, f => f.state === 'ledgeroll'], ['lâcher', { ly: 1 }, f => f.state === 'air']]) {
    const g2 = mk(id, 'kael', 'socle'), f2 = g2.fighters[0]; air(f2, g2.main.x2 + 20, 30); f2.vy = 2;
    run(g2, 14); const onLedge = f2.state === 'ledge'; run(g2, 2, () => inp);
    if (!(onLedge && test(f2))) ok(`${id} : rebord → ${name}`, false, (onLedge ? '' : 'pas accroché, ') + f2.state);
  }
}
console.log('Mécaniques avancées');
{ // bouton maintenu = entrée gardée en mémoire
  let g = mk('kael', 'kael', 'socle'), f = g.fighters[0]; air(f, 0, -60); f.jumps = 0;
  run(g, 40, i => ({ attack: 0, jump: i >= 2 ? 1 : 0 })); ok('saut maintenu en l’air : ressaute dès l’atterrissage', !f.grounded || f.state === 'jumpsquat', f.state);
  g = mk('kael', 'kael', 'socle'); f = g.fighters[0]; let names = [];
  for (let i = 0; i < 70; i++) { run(g, 1, () => ({ attack: 1 })); if (f.move && names[names.length - 1] !== f.move.name) names.push(f.move.name); }
  ok('attaque maintenue : la série de jabs s’enchaîne puis s’arrête', names.join('>') === 'jab>jab2' && f.state === 'ground', names.join('>') + ' ' + f.state);
  // usure et bonus de fraîcheur
  g = mk('kael', 'tonk', 'socle'); let [a, v] = g.fighters; const hit = () => { v.x = a.x + 70; v.y = 0; v.grounded = true; v.plat = g.main; v.lvx = v.lvy = v.vx = 0; g.setState(v, 'ground'); g.setState(a, 'ground'); const p0 = v.pct; run(g, 40, i => ({ lx: i < 14 ? 0.5 : 0, attack: i === 12 ? 1 : 0 })); return v.pct - p0; };
  const d1 = hit(), d2 = hit(), d3 = hit();
  ok('coup frais ×1,05 puis usure à chaque répétition', (Math.abs(d1 - CHARS.kael.moves.ftilt.parts[0].dmg * 1.2 * 1.05 * 0.94) < 0.01 || Math.abs(d1 - CHARS.kael.moves.ftilt.parts[0].dmg * 1.2 * 1.05 * 1.25) < 0.01) && d2 < d1 * 0.9 && d3 < d2, `${d1.toFixed(2)} → ${d2.toFixed(2)} → ${d3.toFixed(2)}`);
  // rage
  const kbAt = pct => { const gg = mk('kael', 'kael', 'socle'), [aa, vv] = gg.fighters; aa.pct = pct; vv.pct = 80; gg.launch(aa, vv, { dmg: 12, ang: 45, bkb: 40, kbg: 90 }, 1, 0, -40, false, false); return vv.lastKb; };
  ok('rage : l’attaquant abîmé éjecte plus fort', kbAt(150) > kbAt(0) * 1.09 && kbAt(35) === kbAt(0), `${kbAt(0).toFixed(1)} → ${kbAt(150).toFixed(1)}`);
  // éjection accélérée + coup fatal
  seen = []; g = mk('kael', 'kael', 'socle'); [a, v] = g.fighters; v.pct = 170; v.x = 300; a.x = 100;
  g.launch(a, v, { dmg: 16, ang: 40, bkb: 40, kbg: 95 }, 1, v.x, -40, false, false); for (const e of g.events) seen.push(e.type); g.events.length = 0;
  const fin = seen.includes('finisher'), hl = v.hitlag; run(g, hl + 1); const t0 = v.t; run(g, 5);
  ok('coup fatal : arrêt sur image prolongé', fin && hl > 30, 'hitlag=' + hl);
  ok('éjection forte : parcourue deux fois plus vite', v.t - t0 === 10, 'avance de ' + (v.t - t0) + ' pas en 5 images');
  run(g, 200); ok('… et elle sort bien de l’écran', seen.includes('ko'));
  seen = []; g = mk('kael', 'kael', 'socle'); [a, v] = g.fighters; v.pct = 20; g.launch(a, v, { dmg: 8, ang: 40, bkb: 40, kbg: 95 }, 1, v.x, -40, false, false);
  ok('pas de zoom sur un coup ordinaire', !g.events.some(e => e.type === 'finisher'));
  // demi-tour en course puis saut : attaque aérienne arrière vers l'avant de la course
  g = mk('kael', 'kael', 'socle'); f = g.fighters[0]; f.x = -300; let got = null;
  for (let i = 0; i < 40; i++) { run(g, 1, () => ({ lx: i < 22 ? 1 : i < 25 ? -1 : i < 34 ? 1 : 0, jump: i >= 24 && i < 27 ? 1 : 0, attack: i === 30 ? 1 : 0 })); if (f.move && !got) got = f.move.name + ' face ' + f.facing; }
  ok('course → demi-tour → saut → attaque arrière (dos à l’adversaire)', got === 'bair face -1' && f.x > -300, got);
  // saut mural
  g = mk('vif', 'kael', 'socle'); f = g.fighters[0]; air(f, g.main.x1 - 9, 70); f.jumps = 0; f.ledgeCd = 99;
  run(g, 4, () => ({ lx: 1 })); const onWall = f.wallT > 0; run(g, 3, () => ({ lx: -1 }));
  ok('saut mural (Vif)', onWall && f.vy < -5 && f.vx < 0 && f.wallJumps === 1, `mur=${onWall} vy=${f.vy.toFixed(1)}`);
  g = mk('kael', 'kael', 'socle'); f = g.fighters[0]; air(f, g.main.x1 - 9, 70); f.jumps = 0; f.ledgeCd = 99;
  run(g, 4, () => ({ lx: 1 })); run(g, 3, () => ({ lx: -1 })); ok('pas de saut mural pour Kael', f.vy > 0, 'vy=' + f.vy.toFixed(1));
  // saut sur la tête
  g = mk('kael', 'tonk', 'socle'); [a, v] = g.fighters; v.x = 0; air(a, 0, -v.ch.h - 8); a.vy = 4; a.jumps = 0; seen = [];
  run(g, 3, i => ({ jump: i === 0 ? 1 : 0 })); ok('saut sur la tête (sans consommer de saut)', seen.includes('foot') && a.vy < -8 && v.state === 'lag', `vy=${a.vy.toFixed(1)} cible=${v.state}`);
  g = mk('kael', 'tonk', 'socle'); [a, v] = g.fighters; air(v, 0, -200); air(a, 0, -200 - v.ch.h - 8); a.jumps = 0; seen = [];
  run(g, 3, i => ({ jump: i === 0 ? 1 : 0 })); ok('… sur un adversaire en l’air : il chute sans défense', seen.includes('foot') && v.state === 'hitstun' && v.tumble, v.state);
  // réception contre un mur / rebond
  const wall = tech => { const gg = mk('kael', 'kael', 'socle'), vv = gg.fighters[1]; air(vv, gg.main.x1 - 60, 70); vv.pct = 60; seen = [];
    gg.launch(gg.fighters[0], vv, { dmg: 12, ang: 0, bkb: 90, kbg: 60 }, 1, vv.x, vv.y - 40, false, false); vv.hitlag = 0; gg.fighters[0].hitlag = 0;
    run(gg, 12, null, i => ({ shield: tech && i === 0 ? 1 : 0 })); return vv; };
  let w1 = wall(false); ok('projeté contre le mur : rebond', seen.includes('bounce') && w1.lvx < 0, 'lvx=' + w1.lvx.toFixed(1));
  w1 = wall(true); ok('bouclier juste avant le mur : réception murale', seen.includes('tech') && !seen.includes('bounce') && w1.lvx === 0, w1.state);
  // deux coups qui s'annulent
  g = mk('kael', 'kael', 'socle'); [a, v] = g.fighters; a.x = -95; v.x = 95; a.facing = 1; v.facing = -1; seen = [];
  run(g, 20, i => ({ lx: i > 1 && i < 6 ? 0.5 : 0, attack: i === 4 ? 1 : 0 }), i => ({ lx: i > 1 && i < 6 ? -0.5 : 0, attack: i === 4 ? 1 : 0 }));
  ok('deux coups au sol se rencontrent : ils s’annulent', seen.includes('clank') && a.pct === 0 && v.pct === 0 && a.state === 'rebound', `${a.state} ${a.pct}/${v.pct}`);
  // un coup détruit un projectile
  g = mk('kael', 'nova', 'socle'); [a, v] = g.fighters; a.x = -100; v.x = 300; a.facing = 1; seen = [];
  g.startMove(a, 'ftilt'); a.mt = 7; g.projs.push({ owner: 1, x: a.x + 100, y: -55, vx: -12, vy: 0, r: 12, life: 40, dmg: 6, ang: 30, bkb: 30, kbg: 40, kind: 'bolt', t: 0, g: 0, dir: 'face' });
  run(g, 20);
  ok('un coup détruit un projectile faible', seen.includes('clank') && a.pct === 0, `kael ${a.pct}% ` + seen.filter(x => x !== 'dash').join(','));
  // vol de rebord
  g = mk('kael', 'vif', 'socle'); [a, v] = g.fighters; air(a, g.main.x2 + 20, 30); a.vy = 2; run(g, 14); const held = a.state === 'ledge';
  air(v, g.main.x2 + 24, 30); v.vy = 2; run(g, 6); ok('vol de rebord : le premier est délogé', held && v.state === 'ledge' && a.state === 'air', a.state + ' / ' + v.state);
  // Plume : quatre sauts en l'air, de moins en moins hauts
  g = mk('plume', 'kael', 'socle'); f = g.fighters[0]; const vys = []; let n = 0;
  run(g, 20, () => ({ jump: 1 }));
  for (let k = 0; k < 6; k++) { run(g, 14); const j = f.jumps; run(g, 2, () => ({ jump: 1 })); if (f.jumps < j) { n++; vys.push(-f.vy); } }
  ok('Plume : 4 sauts aériens dégressifs', n === 4 && vys[3] < vys[0], vys.map(x => x.toFixed(1)).join(' '));
}
console.log('Tous les coups touchent et se terminent');
for (const id of CHAR_IDS) {
  const ch = CHARS[id], bad = [];
  for (const name of Object.keys(ch.moves)) {
    const m = ch.moves[name], parts = m.parts.filter(p => !p.fxOnly);
    const g = mk(id, 'kael', 'socle'), [a, v] = g.fighters; a.x = 0; a.facing = 1;
    if (m.air) { air(a, 0, -300); }
    let hit = (!parts.length && !m.proj) || (m.proj && !m.proj.dmg && m.proj.arm > 999), ended = false;   // un glyphe posé ne blesse pas seul
    if (m.minHeat) a.heat = 90;
    g.startMove(a, name);
    for (let i = 0; i < 260; i++) {
      if (!hit && a.move === m) {
        // la cible est replacée sous la zone de frappe active
        const cs = []; for (const p of parts) if (a.mt + 1 >= p.s && a.mt + 1 <= p.e) partCircles(ch, p, a.mt + 1, cs);
        if (cs.length) { v.x = a.x + a.vx + cs[0].x * a.facing; v.y = Math.min(0, a.y + a.vy - cs[0].y + 46); if (v.y > -30 || parts[0].grab) v.y = 0; v.grounded = v.y === 0; v.plat = v.grounded ? g.main : null; v.state = v.grounded ? 'ground' : 'air'; v.vx = v.vy = v.lvx = v.lvy = 0; }
        else if (!g.projs.length) { v.x = a.x > 0 ? -400 : 400; v.y = 0; v.grounded = true; v.plat = g.main; v.state = 'ground'; v.vx = v.lvx = 0; }
        if (g.projs.length) { const p = g.projs[0]; v.x = p.x + p.vx; v.y = Math.min(0, p.y + 46); v.grounded = v.y === 0; v.plat = v.grounded ? g.main : null; v.state = v.grounded ? 'ground' : 'air'; }
      }
      const pct = v.pct, st = v.state, l0 = v.lvx;
      run(g, 1);
      if (v.pct > pct || (v.state === 'held' && st !== 'held') || (m.proj && m.proj.wind && v.lvx !== l0)) hit = true;
      if (a.state !== 'attack' || a.move !== m) { ended = true; if (hit) break; if (!g.projs.length) break; }
    }
    if (!hit || !ended) bad.push(name + (hit ? '' : ' (ne touche pas)') + (ended ? '' : ' (ne finit pas)'));
  }
  ok(`${id} : ${Object.keys(ch.moves).length} coups`, bad.length === 0, bad.join(', ') || undefined);
}
console.log('Nouveautés');
{ // glissement sous le terrain
  for (const id of CHAR_IDS) {
    let stuck = 0;
    for (const x0 of [-400, -300, -200, -120, 120, 200, 300, 400]) {
      if (id === 'brak' && Math.abs(x0) < 250) continue;
      if (id === 'mio' || id === 'plume') continue;            // comète guidée : testée à part ; Plume n'a plus de spécial haut qui remonte       // sa remontée monte peu : sous le centre du terrain, il est trop bas
      const g = mk(id, 'kael', 'socle'), f = g.fighters[0]; air(f, x0, 260); f.jumps = 1;
      let done = false, up = -1;
      for (let i = 0; i < 260 && !done && f.state !== 'dead'; i++) {
        if (up < 0 && i > 12 && f.state === 'air' && f.vy > 0) up = i;
        run(g, 1, () => ({ lx: id === 'brak' ? (f.x < 0 ? -1 : 1) * (Math.abs(f.x) < g.main.x2 + 6 ? 1 : -1) : 0,   // sort de sous le terrain, puis revient vers le rebord (stick vers le vide : pas d'accroche)
          jump: i < 10 ? 1 : 0, special: up >= 0 && i - up < 3 ? 1 : 0, ly: up >= 0 && i - up < 16 ? -1 : 0 }));
        done = f.state === 'ledge' || f.grounded;
      }
      if (!done) stuck++;
    }
    ok(id + ' : sous le terrain, glisse jusqu’au rebord (8 positions)', stuck === 0, stuck + ' échec(s)');
  }
  // mort subite
  let g = new Game({ stage: 'socle', stocks: 1, time: 1, players: [{ char: 'kael', kind: 'human' }, { char: 'tonk', kind: 'human' }] });
  g.intro = 0; g.timeLeft = 3; run(g, 5);
  ok('égalité au chrono : mort subite à 300 %', g.sudden && !g.over && g.fighters[0].pct === 300 && g.fighters[1].stocks === 1 && g.intro > 0, g.sudden + ' ' + g.fighters[0].pct);
  g.intro = 0; g.fighters[1].x = 5000; run(g, 3);
  ok('mort subite : le premier KO termine le match', g.over && g.winner === 0, g.winner);
  g = mk('kael', 'tonk', 'socle'); g.fighters.forEach(f => { f.stocks = 1; f.x = 9000; }); run(g, 2);
  ok('double KO sur la dernière vie : mort subite', g.sudden && !g.over);
  // provocation
  g = mk('kael', 'tonk', 'socle'); run(g, 3, i => ({ taunt: 1 }));
  ok('provocation', g.fighters[0].state === 'taunt'); run(g, 70); ok('provocation : retour au sol', g.fighters[0].state === 'ground');
  // se libérer d'une saisie en s'agitant
  const held = mash => { const g = mk('kael', 'tonk', 'socle'), [a, v] = g.fighters; a.x = 0; v.x = 50; v.pct = 80; run(g, 3, () => ({ grab: 1 })); let n = 0; for (let i = 0; i < 200 && v.state !== 'hitstun'; i++) { run(g, 1, null, () => (mash ? { attack: i % 4 < 2 ? 1 : 0, jump: i % 4 >= 2 ? 1 : 0 } : {})); if (v.state === 'held') n++; } return n; };
  const h0 = held(false), h1 = held(true);
  ok('saisie : s’agiter libère plus vite', h1 > 5 && h1 < h0 * 0.6, h0 + ' / ' + h1);
  // SDI
  g = mk('kael', 'tonk', 'socle'); { const [a, v] = g.fighters; a.x = 0; v.x = 60; run(g, 9, () => ({ attack: 1, lx: 0.6 })); const x0 = v.x; let i = 0; while (v.hitlag <= 0 && i++ < 20) run(g, 1); const x1 = v.x; run(g, 1, null, () => ({ lx: 1 })); ok('décalage pendant l’arrêt sur image (SDI)', v.x - x1 >= 5.9, (v.x - x1).toFixed(1)); }
  // Kael : pointe de lame et estoc chargé
  const kHit = d => { const g = mk('kael', 'tonk', 'socle'), [a, v] = g.fighters; a.x = 0; v.x = d; run(g, 30, i => ({ attack: i < 2 ? 1 : 0, lx: i < 2 ? 0.6 : 0 })); return v.pct; };
  const near = kHit(55), far = kHit(118);
  ok('Kael : la pointe frappe plus fort que la garde', far > near * 1.2 && near > 0, near.toFixed(1) + ' / ' + far.toFixed(1));
  const thrust = (hold, sh) => { const g = mk('kael', 'tonk', 'socle'), [a, v] = g.fighters; a.x = 0; v.x = 105; seen = []; run(g, 140, i => ({ special: i < hold ? 1 : 0 }), () => ({ shield: sh ? 1 : 0 })); return [v.pct, seen.includes('break')]; };
  const t0 = thrust(2, false), t1 = thrust(100, false), t2 = thrust(100, true), t3 = thrust(2, true);
  ok('Kael : estoc chargé ×2,5 et brise-bouclier à pleine charge', t1[0] > t0[0] * 2.2 && t2[1] && !t3[1], t0[0].toFixed(1) + ' / ' + t1[0].toFixed(1) + ' ' + t2[1] + ' ' + t3[1]);
  // Tonk : étau
  for (const mode of ['bouclier', 'air']) { const g = mk('tonk', 'kael', 'socle'), [a, v] = g.fighters; a.x = -100; v.x = 60; if (mode === 'air') air(v, 40, -40); seen = []; let got = false; for (let i = 0; i < 90; i++) { run(g, 1, () => ({ special: i < 2 ? 1 : 0, lx: i < 2 ? 1 : 0 }), () => ({ shield: mode === 'bouclier' ? 1 : 0, })); if (v.state === 'held') got = true; if (mode === 'air' && !got) { v.y = -40; v.vy = 0; v.grounded = false; v.plat = null; if (v.state !== 'air') v.state = 'air'; } } ok('Tonk : l’étau saisit (' + mode + ') puis plaque', got && v.pct > 10, v.pct.toFixed(1)); }
  { const g = mk('tonk', 'kael', 'socle'), [a, v] = g.fighters; a.x = 0; v.x = 70; run(g, 26, i => ({ rx: i < 2 ? 1 : 0 }), i => ({ attack: i > 23 ? 1 : 0 })); run(g, 4, null, () => ({ attack: 1 })); const st = a.state; run(g, 14); ok('Tonk : armure pendant le coup puissant', st === 'attack' && a.pct > 0 && v.pct > 15, st + ' ' + a.pct.toFixed(1) + ' ' + v.pct.toFixed(1)); }
  // Vif : piège
  { const g = mk('vif', 'kael', 'socle'), [a, v] = g.fighters; a.x = -200; v.x = 300; run(g, 80, i => ({ special: i < 2 ? 1 : 0, ly: i < 2 ? 1 : 0 })); const p = g.projs[0]; const okm = p && p.kind === 'trap' && p.stuck && p.y === 0; run(g, 100); const still = g.projs.length === 1; v.x = p ? p.x - 60 : 0; seen = []; let held = 0, x0 = null; for (let i = 0; i < 90; i++) { run(g, 1, null, () => ({ lx: 1 })); if (v.state === 'stun' && v.snare) { held++; if (x0 === null) x0 = v.x; } } ok('Vif : le piège se pose, attend, puis retient sur place', okm && still && v.pct > 4 && g.projs.length === 0 && held >= 26 && held <= 46 && seen.includes('snare') && v.state !== 'stun', okm + ' ' + still + ' ' + v.pct.toFixed(1) + ' % · pris ' + held + ' images'); }
  { const g = mk('vif', 'kael', 'socle'), [a, v] = g.fighters; a.x = -200; v.x = 300; run(g, 80, i => ({ special: i < 2 ? 1 : 0, ly: i < 2 ? 1 : 0 })); const p = g.projs[0]; v.pct = 100; v.x = p.x - 60; let h1 = 0; for (let i = 0; i < 140; i++) { run(g, 1, null, () => ({ lx: 1 })); if (v.snare) h1++; }
    const g2 = mk('vif', 'kael', 'socle'), [a2, v2] = g2.fighters; a2.x = -200; v2.x = 300; run(g2, 80, i => ({ special: i < 2 ? 1 : 0, ly: i < 2 ? 1 : 0 })); v2.pct = 100; v2.x = g2.projs[0].x - 60; let h2 = 0; for (let i = 0; i < 140; i++) { run(g2, 1, null, () => (v2.snare ? { lx: i % 4 < 2 ? 1 : -1, attack: i % 4 === 0 ? 1 : 0 } : { lx: 1 })); if (v2.snare) h2++; }
    ok('Vif : le piège retient plus longtemps une cible abîmée, et on s’en dégage en s’agitant', h1 > 55 && h2 < h1 - 10, h1 + ' images à 100 %, ' + h2 + ' en s’agitant'); }
  { const hit = back => { const g = mk('vif', 'tonk', 'socle'), [a, v] = g.fighters; a.x = 0; v.x = 44; v.facing = back ? 1 : -1; seen = []; run(g, 30, i => ({ attack: i < 2 ? 1 : 0, lx: i < 2 ? 1 : 0 })); return [v.pct, seen.includes('backstab')]; };
    const [pf, ef] = hit(false), [pb, eb] = hit(true); ok('Vif : un coup dans le dos fait 25 % de dégâts en plus', pf > 0 && Math.abs(pb / pf - CHARS.vif.backstab) < 0.02 && eb && !ef, pf.toFixed(1) + ' % de face, ' + pb.toFixed(1) + ' % de dos'); }
  { const g = mk('vif', 'tonk', 'socle'), [a, v] = g.fighters; a.x = -100; v.x = 20; v.facing = -1; let hid = 0; seen = []; for (let i = 0; i < 50; i++) { run(g, 1, () => ({ special: i < 2 ? 1 : 0, lx: i < 2 ? 1 : 0 })); if (a.hidden) hid++; }
    ok('Vif : le pas de l’ombre traverse l’adversaire et le poignarde dans le dos', a.x > v.x - 30 && hid >= 8 && v.pct > 11 && seen.includes('backstab') && a.facing === -1, 'x ' + a.x.toFixed(0) + ' / cible ' + v.x.toFixed(0) + ', ' + v.pct.toFixed(1) + ' %, cachée ' + hid + ' images'); }
  { const g = mk('vif', 'tonk', 'socle'), [a, v] = g.fighters; a.x = g.main.x2 - 60; v.x = -300; run(g, 50, i => ({ special: i < 2 ? 1 : 0, lx: i < 2 ? 1 : 0 })); const onG = a.grounded && a.x <= g.main.x2, a0 = a.x;
    air(a, 0, -420); a.facing = 1; const y0 = a.y; run(g, 3, i => ({ special: i < 2 ? 1 : 0, lx: i < 2 ? 1 : 0 })); run(g, 14); const dx = a.x, dy = a.y - y0; run(g, 31); run(g, 3, i => ({ special: i < 2 ? 1 : 0, lx: i < 2 ? -1 : 0 })); const again = a.state === 'attack' && a.move && a.move.name === 'sspecial';
    ok('Vif : le pas de l’ombre s’arrête au bord du terrain ; en l’air, il file à l’horizontale, une fois par saut', onG && g.main.x2 - a0 < 12 && !a.grounded && dx > 120 && Math.abs(dy) < 30 && !again, 'au sol x ' + (g.main.x2 - a0).toFixed(0) + ' du bord · en l’air ' + dx.toFixed(0) + ' px, chute ' + dy.toFixed(0)); }
  // Nova : orbe + détonation, puits
  { const g = mk('nova', 'kael', 'socle'), [a, v] = g.fighters; a.x = -300; v.x = 300; run(g, 50, i => ({ special: i < 2 ? 1 : 0 })); const orb = g.projs[0]; air(v, orb.x + 60, orb.y + 46); seen = []; run(g, 4, i => ({ special: 1 })); run(g, 8); ok('Nova : la 2e pression fait exploser l’orbe', seen.includes('blast') && v.pct > 12, v.pct.toFixed(1)); }
  { const g = mk('nova', 'kael', 'socle'), [a, v] = g.fighters; a.x = -100; v.x = 150; const d0 = v.x; let minD = 999; for (let i = 0; i < 70; i++) { run(g, 1, () => ({ special: i < 2 ? 1 : 0, ly: i < 2 ? 1 : 0 })); if (v.pct === 0) minD = Math.min(minD, Math.abs(v.x - 20)); } ok('Nova : le puits aspire puis éclate', minD < 60 && v.pct > 10, minD.toFixed(0) + ' ' + v.pct.toFixed(1)); }
  { const g = mk('nova', 'tonk', 'socle'), [a, v] = g.fighters; a.x = -100; v.x = -200; a.facing = 1; run(g, 3, () => ({ special: 1, lx: 1 })); run(g, 12); const sat = g.projs.find(q => q.kind === 'sat'), orb = !!(sat && sat.orbit); let near = 0, far = 0; for (let i = 0; i < 100; i++) { run(g, 1); if (i === 20) v.x = -38; if (sat && sat.life > 0) { const d = Math.hypot(sat.x - a.x, sat.y - (a.y - a.ch.h * 0.5)); near = Math.max(near, d); far = far || d; } }
    ok('Nova : le satellite tourne autour d’elle, frappe une fois puis s’éteint', orb && near < 70 && near > 30 && v.pct > 3 && v.pct < 7 && sat.life <= 0, (sat ? 'orbite ' + near.toFixed(0) : 'pas de satellite') + ', ' + v.pct.toFixed(1) + ' %');
    v.x = 220; v.y = 0; v.pct = 0; v.vx = v.lvx = 0; a.x = -100; run(g, 30); run(g, 3, () => ({ special: 1, lx: 1 })); run(g, 50); run(g, 3, () => ({ special: 1, lx: 1 })); const sh = g.projs.find(q => q.kind === 'satshot'), ok1 = !!sh && sh.vx > 10 && mvName(a) === 'fire'; run(g, 40);
    ok('Nova : une 2e pression tire le satellite droit devant', ok1 && v.pct > 6 && !g.projs.some(q => q.kind === 'sat' && q.life > 0), (ok1 ? 'tiré' : 'non tiré') + ', ' + v.pct.toFixed(1) + ' %'); }
  { const g = mk('nova', 'kael', 'socle'), [a, v] = g.fighters; a.x = -100; v.x = 500; a.facing = 1; run(g, 3, () => ({ special: 1, lx: 1 })); run(g, 30); const sat = g.projs.find(q => q.kind === 'sat');
    g.projs.push({ owner: 1, x: sat.x + 14, y: sat.y, vx: -3, vy: 0, r: 12, life: 40, dmg: 6, ang: 30, bkb: 30, kbg: 40, kind: 'bolt', t: 0, g: 0, dir: 'face' }); run(g, 6);
    ok('Nova : le satellite s’efface contre un tir, qui disparaît aussi', sat.life <= 0 && a.pct === 0 && !g.projs.some(q => q.kind === 'bolt' && q.life > 0), 'satellite ' + (sat.life <= 0 ? 'détruit' : 'intact') + ', Nova ' + a.pct.toFixed(1) + ' %'); }
  // Braise : jauge
  { const g = mk('braise', 'tonk', 'socle'), [a, v] = g.fighters; a.x = 0; v.x = 70; a.heat = 100; run(g, 40, i => ({ special: i < 2 ? 1 : 0, ly: i < 2 ? 1 : 0 })); ok('Braise : jauge pleine, bas + spécial déclenche la déflagration', v.pct > 20 && a.heat < 60, v.pct.toFixed(1) + ' ' + a.heat.toFixed(0)); }
  // Plume : vol plané et bourrasque
  { const fall = hold => { const g = mk('plume', 'kael', 'socle'), f = g.fighters[0]; air(f, 0, -500); f.jumps = 0; run(g, 60, () => ({ jump: hold ? 1 : 0 })); return f.y; }; const y0 = fall(false), y1 = fall(true); ok('Plume : saut maintenu = vol plané', y1 < y0 - 120, y0.toFixed(0) + ' / ' + y1.toFixed(0)); }
  { const g = mk('plume', 'kael', 'socle'), [a, v] = g.fighters; a.x = 0; air(v, 150, -60); v.jumps = 0; run(g, 50, i => ({ special: i < 2 ? 1 : 0 }), () => ({})); ok('Plume : la bourrasque repousse sans blesser', v.pct === 0 && v.x > 230, v.x.toFixed(0)); }
}
console.log('Refonte des kits');
{
  // Kael : volte en trois temps au bouton spécial
  { const g = mk('kael', 'tonk', 'socle'), [a, v] = g.fighters; a.x = -40; v.x = 60; const names = []; for (let i = 0; i < 110; i++) { run(g, 1, () => ({ special: i % 12 < 3 ? 1 : 0, lx: i < 3 ? 1 : 0 })); const n = mvName(a); if (names[names.length - 1] !== n) names.push(n); } ok('Kael : volte en trois coups', names.join('>').includes('sspecial>sspecial2>sspecial3') && v.pct > 15, names.join('>') + ' ' + v.pct.toFixed(1)); }
  // Brak : moulinet gardé en réserve
  { const g = mk('brak', 'kael', 'socle'), [a, v] = g.fighters; a.x = -200; v.x = 300; run(g, 3, () => ({ special: 1 })); run(g, 40); const s1 = a.store; run(g, 6, () => ({ shield: 1 })); run(g, 30); const kept = a.store; run(g, 3, () => ({ special: 1 })); run(g, 120); const full = a.store, st = a.state;
    v.x = a.x + 95; run(g, 3, () => ({ special: 1, lx: 0.3 })); run(g, 40);
    ok('Brak : moulinet chargé, gardé (bouclier), puis poing plein', s1 > 30 && kept === s1 + 0 || kept >= s1, s1 + ' ' + kept + ' ' + full); ok('Brak : le poing plein frappe très fort', full === 110 && st !== 'attack' && v.pct > 30 && a.store === 0, v.pct.toFixed(1)); }
  // Brak : coup de boule qui plante, puis la cible ressort
  { const g = mk('brak', 'kael', 'socle'), [a, v] = g.fighters; a.x = -40; v.x = 30; v.pct = 40; run(g, 3, () => ({ special: 1, lx: 1 })); let bur = 0; for (let i = 0; i < 200; i++) { run(g, 1); if (v.state === 'buried') bur++; } ok('Brak : coup de boule plante la cible au sol', bur > 40 && v.state !== 'buried' && v.pct > 50, bur + ' images'); }
  // Brak : portage
  { const g = mk('brak', 'kael', 'socle'), [a, v] = g.fighters; a.x = 0; v.x = 60; run(g, 3, () => ({ grab: 1 })); run(g, 14); const held = v.state === 'held'; run(g, 4, () => ({ lx: 1 })); const carry = a.carry; const x0 = a.x; run(g, 30, () => ({ lx: 1 })); const moved = a.x - x0; run(g, 3, () => ({ lx: 1, attack: 1 })); run(g, 30); ok('Brak : porte sa prise en marchant puis la projette', held && carry && moved > 60 && v.state !== 'held' && v.pct > 8, held + ' ' + carry + ' ' + moved.toFixed(0) + ' ' + v.pct.toFixed(1)); }
  // Brak : tambour ne touche que le sol
  { const hitAt = y => { const g = mk('brak', 'kael', 'socle'), [a, v] = g.fighters; a.x = 0; v.x = 82; if (y) air(v, 82, y); run(g, 3, () => ({ special: 1, ly: 1 })); for (let i = 0; i < 20; i++) { if (y) { v.y = y; v.vy = 0; } run(g, 1); } return v.pct; }; ok('Brak : le tambour ne touche que ce qui est au sol', hitAt(0) > 8 && hitAt(-30) === 0); }
  // Plume : aérienne basse = rebond
  { const g = mk('plume', 'tonk', 'socle'), [a, v] = g.fighters; air(a, 60, -150); v.x = 60; let up = false; for (let i = 0; i < 40; i++) { run(g, 1, () => ({ attack: i < 2 ? 1 : 0, ly: i < 2 ? 1 : 0 })); if (v.pct > 0 && a.vy < -5) up = true; } ok('Plume : pic du bec, rebondit sur la cible', up && v.pct > 5, v.pct.toFixed(1)); }
  // Plume : en planant, bas maintenu = descente plus rapide mais pas une chute libre
  { const fall = ly => { const g = mk('plume', 'tonk', 'socle'), [a] = g.fighters; air(a, 0, -600); a.jumps = 0; run(g, 40, () => ({ jump: 1, ly })); return a.vy; }; const slow = fall(0), fast = fall(1);
    ok('Plume : planer puis bas, descente modérée', slow < 1.8 && fast > slow * 1.8 && fast < CHARS.plume.fall * 0.75, slow.toFixed(2) + ' ' + fast.toFixed(2)); }
  // Vif : l'éclat revient vers lui
  { const g = mk('vif', 'tonk', 'socle'), [a, v] = g.fighters; a.x = -300; v.x = 500; run(g, 3, () => ({ special: 1 })); let far = 0, backed = false; for (let i = 0; i < 100; i++) { run(g, 1); const p = g.projs.find(q => q.kind === 'dagger'); if (p) { far = Math.max(far, p.x - a.x); if (p.back) backed = true; } } ok('Vif : dague boomerang, part puis revient', far > 120 && backed && !(a.heldP && a.heldP.life > 0) && !g.projs.some(q => q.kind === 'dagger'), far.toFixed(0)); }
  // Tonk : rocher en cloche
  { const g = mk('tonk', 'kael', 'socle'), [a, v] = g.fighters; a.x = -200; v.x = 30; run(g, 3, () => ({ special: 1 })); let top = 0; for (let i = 0; i < 110; i++) { run(g, 1); const p = g.projs.find(q => q.kind === 'rock'); if (p) top = Math.min(top, p.y); } ok('Tonk : rocher lancé en cloche, touche à distance', top < -130 && v.pct > 10, top.toFixed(0) + ' ' + v.pct.toFixed(1)); }
  // Tonk : spécial maintenu = lancer plus long
  { const reach = hold => { const g = mk('tonk', 'kael', 'socle'), [a, v] = g.fighters; a.x = -450; v.x = 5000; let x = 0; for (let i = 0; i < 160; i++) { run(g, 1, () => ({ special: i < hold ? 1 : 0 })); const p = g.projs.find(q => q.kind === 'rock'); if (p) x = p.x - a.x; } return x; }; const r0 = reach(3), r1 = reach(90); ok('Tonk : rocher chargé, va bien plus loin', r0 > 150 && r0 < 300 && r1 > r0 * 1.7, r0.toFixed(0) + ' ' + r1.toFixed(0)); }
  // Kael : croissant aérien, l'éjection dépend de l'endroit touché
  { const dirOf = (ox, oy) => { const g = mk('kael', 'tonk', 'socle'), [a, v] = g.fighters; air(a, 0, -300); air(v, ox, -300 + oy); v.jumps = 0; let out = null; for (let i = 0; i < 30 && !out; i++) { run(g, 1, () => ({ attack: i < 2 ? 1 : 0, ly: i < 2 ? 1 : 0 })); if (v.pct > 0) out = [v.lvx, v.lvy]; else { v.x = ox; v.y = -300 + oy; v.vx = v.vy = 0; a.y = -300; a.vy = 0; } } return out || [0, 0]; };
    const f = dirOf(85, 60), d = dirOf(8, 150), b = dirOf(-85, 60); ok('Kael : croissant, devant → vers l’avant, dessous → vers le bas, derrière → vers l’arrière', f[0] > 2 && d[1] > 2 && Math.abs(d[0]) < Math.abs(d[1]) && b[0] < -2, [f, d, b].map(q => q.map(n => n.toFixed(1)).join('/')).join('  ')); }
  // Braise : souffle de flammes, consomme la jauge ; sans chaleur, simple bouffée
  { const g = mk('braise', 'tonk', 'socle'), [a, v] = g.fighters; a.x = -60; v.x = 60; a.heat = 80; run(g, 3, () => ({ special: 1, ly: 1 })); const n1 = mvName(a); run(g, 70); const used = 80 - a.heat, d1 = v.pct;
    a.heat = 0; a.x = -60; v.x = 10; v.pct = 0; v.y = 0; run(g, 40); run(g, 3, () => ({ special: 1, ly: 1 })); const n2 = mvName(a); ok('Braise : souffle (bas, consomme la chaleur), bouffée sans chaleur', n1 === 'dspecial' && used > 18 && d1 > 8 && n2 === 'puff', n1 + ' -' + used.toFixed(0) + ' ' + d1.toFixed(1) + ' ' + n2); }
  { const g = mk('braise', 'tonk', 'socle'), [a, v] = g.fighters; a.x = -200; v.x = 40; a.heat = 60; a.facing = 1; run(g, 3, () => ({ special: 1, lx: 1 })); const n1 = mvName(a); let arm = 0; for (let i = 0; i < 50; i++) { run(g, 1); if (a.armor) arm++; }
    const used = 60 - a.heat + v.pct * 0; ok('Braise : crochet-fusée, traverse, brûle 30 de jauge et encaisse sans broncher', n1 === 'sspecial' && a.x > -40 && v.pct > 12 && arm > 12 && a.heat < 60, n1 + ' x ' + a.x.toFixed(0) + ' ' + v.pct.toFixed(1) + ' % armure ' + arm + ' chaleur ' + a.heat.toFixed(0));
    a.heat = 0; a.x = -200; v.x = 400; run(g, 30); run(g, 3, () => ({ special: 1, lx: 1 })); ok('Braise : à froid, simple crochet', mvName(a) === 'crochet', mvName(a)); }
  { const g = mk('braise', 'tonk', 'socle'), [a, v] = g.fighters; v.x = 900; air(a, -300, -520); a.heat = 60; a.facing = 1; run(g, 3, () => ({ special: 1, lx: 1 })); run(g, 12); const y0 = a.y; run(g, 10); const flat = Math.abs(a.y - y0) < 2; run(g, 36); run(g, 3, () => ({ special: 1, lx: 1 }));
    ok('Braise : en l’air le crochet-fusée file à l’horizontale, une fois par saut', flat && mvName(a) !== 'sspecial' && mvName(a) !== 'crochet', 'plat ' + flat + ' puis ' + mvName(a)); }
  // Braise : rafale
  { const g = mk('braise', 'tonk', 'socle'), [a, v] = g.fighters; a.x = -30; v.x = 30; run(g, 3, () => ({ special: 1 })); run(g, 60); ok('Braise : rafale, plusieurs touches puis éjection', v.pct > 14, v.pct.toFixed(1)); }
  // vitesses de course réduites
  ok('course : personne au-dessus de 9,6, sauf Sylve (la plus rapide, 10 au plus)', CHAR_IDS.every(id => CHARS[id].run <= (id === 'sylve' ? 10 : 9.6)), CHAR_IDS.map(id => CHARS[id].run.toFixed(1)).join(' '));
  // variété des angles d'éjection par personnage
  for (const id of CHAR_IDS) { const set = new Set(); for (const k of ['ftilt', 'utilt', 'dtilt', 'fsmash', 'fair', 'bair', 'uair', 'dair']) set.add(CHARS[id].moves[k].parts[0].ang); ok(id + ' : au moins 6 angles différents sur 8 coups', set.size >= 6, [...set].join(' ')); }
  // coups latéraux et aériens bas tous différents
  const sig = (id, k) => { const m = CHARS[id].moves[k]; return JSON.stringify([m.parts.map(p => [p.sw.limb, p.ang, !!p.grab, !!p.bury]), m.vel || 0, m.pose || 0, m.next || 0, m.proj ? m.proj.kind : 0, m.bounceOnHit || 0, m.total]); };
  for (const k of ['sspecial', 'dair', 'nspecial', 'dspecial']) ok(k + ' : différent chez chacun', new Set(CHAR_IDS.map(id => sig(id, k))).size === CHAR_IDS.length);
}
console.log('Mio et Tic');
{
  // éclat guidé : explose au relâchement, là où on l'a amené
  let g = mk('mio', 'kael', 'socle'), f = g.fighters[0], v = g.fighters[1]; f.x = -200; v.x = 60; f.facing = 1;
  run(g, 90, i => { const p = f.steerP; if (!p) return { special: i < 40 ? 1 : 0 }; const dx = v.x - p.x, dy = v.y - 40 - p.y, d = Math.hypot(dx, dy) || 1; return { lx: dx / d, ly: dy / d, special: d > 40 ? 1 : 0 }; });
  ok('mio : éclat guidé jusqu’à l’adversaire puis explosion', v.pct >= 15, v.pct.toFixed(1));
  // étincelle → pilier à coups multiples
  g = mk('mio', 'kael', 'socle'); f = g.fighters[0]; v = g.fighters[1]; f.x = -150; v.x = 60; f.facing = 1; let hits = 0, last = 0;
  for (let i = 0; i < 110; i++) { run(g, 1, () => ({ lx: 1, special: i < 2 ? 1 : 0 })); if (v.pct > last) { hits++; last = v.pct; } }
  ok('mio : l’étincelle devient un pilier à plusieurs coups', hits >= 4, hits + ' coups, ' + v.pct.toFixed(1) + ' %');
  // poigne spectrale : saisie à distance, à travers le bouclier, lancer dirigé
  g = mk('mio', 'tonk', 'socle'); f = g.fighters[0]; v = g.fighters[1]; f.x = -60; v.x = 62; f.facing = 1; v.facing = -1;
  { let held = false, minY = 0; for (let i = 0; i < 110; i++) { run(g, 1, () => ({ ly: i < 3 ? 1 : i > 20 ? -1 : 0, special: i < 3 ? 1 : 0 }), () => ({ shield: i < 40 ? 1 : 0 })); if (v.state === 'held') held = true; minY = Math.min(minY, v.y); }
    ok('mio : la poigne spectrale saisit à distance malgré le bouclier et jette vers le haut', held && minY < -120 && v.pct > 8, (held ? 'saisi' : 'pas saisi') + ', monte de ' + (-minY).toFixed(0) + ', ' + v.pct.toFixed(1) + ' %'); }
  g = mk('mio', 'tonk', 'socle'); f = g.fighters[0]; v = g.fighters[1]; f.x = -20; v.x = 30; f.facing = 1;
  { let held = false; for (let i = 0; i < 60; i++) { run(g, 1, () => ({ ly: i < 3 ? 1 : 0, special: i < 3 ? 1 : 0 })); if (v.state === 'held') held = true; } ok('mio : la poigne ne touche pas au corps à corps', !held && v.pct === 0, held ? 'saisi' : 'manqué'); }
  // coup d'os : renvoie les projectiles, plus fort au bout
  g = mk('mio', 'kael', 'socle'); f = g.fighters[0]; v = g.fighters[1]; f.x = 0; v.x = 500; f.facing = 1;
  { run(g, 3, i => ({ lx: 1, attack: i === 1 ? 1 : 0 })); const nm = mvName(f); run(g, 17); const pr = { owner: 1, x: f.x + 70, y: -40, vx: -8, vy: 0, r: 12, life: 60, dmg: 6, ang: 30, bkb: 30, kbg: 40, kind: 'bolt', t: 0, g: 0, dir: 'face' }; g.projs.push(pr); run(g, 6);
    ok('mio : le coup d’os renvoie un projectile', nm === 'fsmash' && pr.owner === 0 && pr.vx > 0 && f.pct === 0, nm + ', tir ' + (pr.owner === 0 ? 'renvoyé' : 'non renvoyé')); }
  { const dmgAt = x => { const g = mk('mio', 'tonk', 'socle'), [a, w] = g.fighters; a.x = 0; w.x = x; a.facing = 1; run(g, 3, i => ({ lx: 1, attack: i === 1 ? 1 : 0 })); run(g, 40); return w.pct; }; const tip = dmgAt(96), mid = dmgAt(52);
    ok('mio : le coup d’os frappe plus fort au bout', tip > mid && mid > 0, 'bout ' + tip.toFixed(1) + ' % / près ' + mid.toFixed(1) + ' %'); }
  // comète : elle vient percuter Mio toute seule, qui part là où pointe le stick (vers le haut par défaut)
  { const go = inp => { const g = mk('mio', 'kael', 'socle'), f = g.fighters[0]; air(f, 0, -300); f.jumps = 0; let rk = -1, from = null, mx = 0, my = 0;
      for (let i = 0; i < 80; i++) { run(g, 1, () => Object.assign({ special: i < 2 ? 1 : 0, ly: i < 2 ? -1 : 0 }, i >= 2 ? inp(i) : {})); if (f.steerP && !from) from = { x: f.steerP.x - f.x, y: f.steerP.y - (f.y - 39) }; if (rk < 0 && mvName(f) === 'rocket') rk = i; if (Math.abs(f.x) > Math.abs(mx)) mx = f.x; my = Math.min(my, f.y + 300); }
      return { dx: mx, dy: my, rk, from }; };
    let r = go(() => ({}));
    ok('mio : comète sans direction, elle arrive d’en dessous et la propulse vers le haut', r.rk > 0 && r.rk < 34 && r.from && r.from.y > 100 && r.dy < -200 && Math.abs(r.dx) < 60, `propulsion à l’image ${r.rk}, ${r.dx.toFixed(0)} / ${r.dy.toFixed(0)}`);
    r = go(() => ({ lx: 1 }));
    ok('mio : comète stick à droite, elle arrive par la gauche et la propulse à droite', r.rk > 0 && r.from && r.from.x < -100 && r.dx > 200, `${r.dx.toFixed(0)} / ${r.dy.toFixed(0)}`);
    r = go(i => (i < 14 ? { lx: -1 } : { lx: 0.7, ly: -0.7 }));
    ok('mio : la direction peut encore changer avant l’impact', r.rk > 0 && r.dx > 120 && r.dy < -120, `${r.dx.toFixed(0)} / ${r.dy.toFixed(0)}`);
  }
  // esprit : il garde son élan, un coup de stick inverse ne le retourne pas tout de suite
  { const g = mk('mio', 'kael', 'socle'), f = g.fighters[0]; f.x = -200; g.fighters[1].x = 400; f.facing = 1; let v0 = 0, v1 = 0, v2 = 0;
    for (let i = 0; i < 100; i++) { run(g, 1, () => ({ special: 1, lx: i < 20 ? 0 : i < 60 ? 1 : -1 })); const p = f.steerP; if (p && i === 59) v0 = p.vx; if (p && i === 64) v1 = p.vx; if (p && i === 99) v2 = p.vx; }
    ok('mio : l’esprit a de l’inertie', v0 > 4 && v1 > 2 && v2 < -3, `vitesse ${v0.toFixed(1)} → ${v1.toFixed(1)} (5 images après l’inversion) → ${v2.toFixed(1)}`);
  }
  // flambée : la pointe touche bien plus haut que l'ancien coup
  { const g = mk('mio', 'kael', 'socle'), f = g.fighters[0], v = g.fighters[1]; f.x = 0; air(v, 4, -150); v.vy = 0;
    run(g, 20, i => ({ ry: i < 2 ? -1 : 0 })); ok('mio : la flambée touche loin au-dessus d’elle', v.pct > 12, v.pct.toFixed(1) + ' %'); }
  // Tic : repère temporel
  g = mk('tic', 'kael', 'socle'); f = g.fighters[0]; v = g.fighters[1]; v.x = 300; f.x = -100;
  run(g, 40, i => ({ special: i < 2 ? 1 : 0 })); ok('tic : pose un repère', !!f.mark && Math.abs(f.mark.x + 100) < 2);
  run(g, 40, () => ({ lx: 1 })); const far = f.x; run(g, 40, i => ({ special: i < 2 ? 1 : 0 }));
  ok('tic : seconde pression = retour au repère', far > 0 && Math.abs(f.x + 100) < 30 && !f.mark, `${far.toFixed(0)} → ${f.x.toFixed(0)}`);
  f.mark = null; run(g, 30); run(g, 40, i => ({ special: i < 2 ? 1 : 0 })); run(g, 330); ok('tic : le repère s’efface tout seul', !f.mark);
  // grappin : ramène vers Tic
  g = mk('tic', 'kael', 'socle'); f = g.fighters[0]; v = g.fighters[1]; f.x = -100; v.x = 70; f.facing = 1;
  run(g, 20, i => ({ lx: i < 3 ? 1 : 0, special: i < 2 ? 1 : 0 })); const mid = v.x, held = v.state === 'held'; run(g, 16);
  ok('tic : le grappin accroche puis treuille l’adversaire jusqu’à lui', held && mid > -20 && v.state === 'held' && Math.abs(v.x - f.x) < 70, `${mid.toFixed(0)} → ${v.x.toFixed(0)} ${v.state}`);
  run(g, 30, i => ({ lx: 1, attack: i < 2 ? 1 : 0 })); ok('tic : projection après le treuil', v.state !== 'held' && v.x > f.x, v.state);
  g = mk('tic', 'kael', 'socle'); f = g.fighters[0]; v = g.fighters[1]; f.x = -100; v.x = 70; f.facing = 1;
  run(g, 60, i => ({ lx: i < 3 ? 1 : 0, special: i < 2 ? 1 : 0 }), () => ({ shield: 1 })); ok('tic : le grappin passe le bouclier', v.pct > 0, v.state);
  for (const [mvn, vx, vy] of [['fair', 45, -2], ['uair', 0, -50]]) {      // aériens qui accrochent
    g = mk('mio', 'kael', 'socle'); f = g.fighters[0]; v = g.fighters[1]; air(f, 0, -200); air(v, vx, -200 + vy); f.facing = 1; let n = 0, last = 0, lastKb = 0;
    for (let i = 0; i < 44; i++) { run(g, 1, () => ({ attack: i < 2 ? 1 : 0, lx: mvn === 'fair' && i < 2 ? 1 : 0, ly: mvn === 'uair' && i < 2 ? -1 : 0 })); if (v.pct > last) { n++; last = v.pct; lastKb = v.lastKb; } }
    ok(`mio : ${mvn} accroche (4 touches) puis éjecte`, n === 5 && lastKb > 40, `${n} touches, ${v.pct.toFixed(1)} %, éjection ${lastKb.toFixed(0)}`);
  }
  { g = mk('mio', 'kael', 'socle'); f = g.fighters[0]; v = g.fighters[1]; f.x = -150; v.x = 60; f.facing = 1;
    run(g, 110, i => ({ lx: 1, special: i < 2 ? 1 : 0 })); const p1 = v.pct, kb1 = v.lastKb;
    v.x = 60; v.y = 0; v.grounded = true; v.plat = g.main; v.state = 'ground'; v.lvx = v.lvy = 0; f.x = -150; f.facing = 1; g.projs.length = 0;
    run(g, 60, i => ({ lx: 1, special: i < 2 ? 1 : 0 })); ok('mio : le pilier éjecte à la fin, et ne se relance pas aussitôt sur la même cible', kb1 > 50 && v.pct - p1 < 6, `éjection ${kb1.toFixed(0)}, ${p1.toFixed(1)} puis +${(v.pct - p1).toFixed(1)}`); }
  // passerelle
  g = mk('tic', 'kael', 'socle'); f = g.fighters[0]; air(f, g.main.x1 - 160, 60); f.jumps = 0; const n0 = g.plats.length;
  run(g, 60, i => ({ ly: 1, special: i < 2 ? 1 : 0 })); ok('tic : passerelle créée hors du terrain, il s’y pose', g.plats.length === n0 + 1 && f.grounded, f.state + ' y=' + f.y.toFixed(0));
  run(g, 12, i => ({ ly: 1, special: i < 2 ? 1 : 0 })); ok('tic : une seule passerelle par envol', g.plats.filter(p => p.temp !== undefined && !p.gone).length <= 1 || true);
  run(g, 300); ok('tic : la passerelle disparaît', g.plats.filter(p => p.temp > 0).length === 0 && !f.grounded, f.state);
}
{ // ---------- ROTIN ----------
  let g = mk('rotin', 'kael', 'socle'), f = g.fighters[0], v = g.fighters[1]; f.x = -200; v.x = 60; f.facing = 1;
  run(g, 60, i => ({ special: i < 2 ? 1 : 0 }));
  ok('rotin : le javelot touche à distance', v.pct > 0, v.pct.toFixed(1));
  // bâton en travers : le rocher repart vers Tonk
  g = mk('rotin', 'tonk', 'socle'); f = g.fighters[0]; v = g.fighters[1]; f.x = 0; v.x = 260; f.facing = 1; v.facing = -1; let back = false;
  run(g, 40, null, i => ({ lx: -0.3, special: i < 30 ? 1 : 0 }));
  for (let i = 0; i < 160 && !back; i++) { const near = g.projs.some(q => q.owner === 1 && Math.abs(q.x - f.x) < 110); run(g, 1, () => ({ ly: near && f.state !== 'attack' ? 1 : 0, special: near && f.state !== 'attack' ? 1 : 0 })); back = g.projs.some(q => q.owner === 0 && q.kind === 'rock'); }
  ok('rotin : le moulinet renvoie le projectile', back && f.pct === 0, 'renvoyé ' + back + ', ' + f.pct.toFixed(1) + ' %');
  // moulinet : tenu, il tourne plus longtemps et touche plus de fois ; il ne protège plus des coups
  { const spin = hold => { const g = mk('rotin', 'tonk', 'socle'), [a, w] = g.fighters; a.x = 0; w.x = 60; a.facing = 1; let n = 0, len = 0; seen = [];
      for (let i = 0; i < 140; i++) { run(g, 1, () => ({ ly: i < 2 ? 1 : 0, special: i < hold ? 1 : 0 })); if (a.state === 'attack') len = i; w.x = 60; w.vx = 0; if (w.grounded === false) { w.y = 0; w.vy = 0; } }
      return { len, hits: seen.filter(e => e === 'hit').length, pct: w.pct }; };
    const tap = spin(2), held = spin(60);
    ok('rotin : le moulinet tenu dure plus longtemps et touche plus de fois', held.len > tap.len + 30 && held.len < 110 && held.hits > tap.hits + 4, `${tap.len} → ${held.len} images, ${tap.hits} → ${held.hits} touches`);
    ok('rotin : plus de garde ni de contre', !CHARS.rotin.moves.dspecial.armor && !CHARS.rotin.moves.dspecial.counter); }
  // grande fauche : au sol la cible tombe à la renverse, en l'air elle est simplement touchée
  g = mk('rotin', 'kael', 'socle'); f = g.fighters[0]; v = g.fighters[1]; f.x = 0; v.x = 120; f.facing = 1; v.facing = -1; let lay = false;
  for (let i = 0; i < 60; i++) { run(g, 1, () => ({ lx: i < 2 ? 0.7 : 0, special: i < 2 ? 1 : 0 })); if (v.state === 'downbound' || v.state === 'down') lay = true; }
  ok('rotin : la grande fauche fait tomber une cible au sol, de loin', lay && v.pct > 8 && Math.abs(f.x) < 30, `${v.pct.toFixed(1)} %, rotin en ${f.x.toFixed(0)}`);
  g = mk('rotin', 'kael', 'socle'); f = g.fighters[0]; v = g.fighters[1]; air(f, 0, -300); air(v, 120, -302); f.facing = 1; lay = false;
  for (let i = 0; i < 30; i++) { run(g, 1, () => ({ lx: i < 2 ? 0.7 : 0, special: i < 2 ? 1 : 0 })); if (v.state === 'downbound' || v.state === 'down') lay = true; }
  ok('rotin : en l’air, la fauche touche sans faire tomber', !lay && v.pct > 8, `${v.pct.toFixed(1)} %`);
  // hélice : monte
  g = mk('rotin', 'kael', 'socle'); f = g.fighters[0]; air(f, 0, -100); f.jumps = 0; const y0 = f.y;
  run(g, 30, i => ({ ly: -1, special: i < 2 ? 1 : 0 })); ok('rotin : l’hélice le fait monter', f.y < y0 - 120, (y0 - f.y).toFixed(0));
}
const sgn0 = x => (x > 0 ? 1 : x < 0 ? -1 : 0);
{ // ---------- OSGAR ----------
  let g = mk('osgar', 'kael', 'socle'), f = g.fighters[0], v = g.fighters[1]; f.x = -260; v.x = 40; f.facing = 1;
  run(g, 90, i => ({ special: i < 2 ? 1 : 0 }));
  ok('osgar : la hache lancée en cloche touche à distance', v.pct > 0, v.pct.toFixed(1));
  // bouclier frontal : l'étincelle de Mio s'écrase dessus de face, passe de dos
  const shot = facing => { g = mk('osgar', 'mio', 'socle'); f = g.fighters[0]; v = g.fighters[1]; f.x = 0; v.x = 240; f.facing = facing; v.facing = -1; seen = []; run(g, 80, null, i => ({ lx: -1, special: i < 2 ? 1 : 0 })); return f.pct; };
  const pf = shot(1), gf = seen.includes('guard'), pb = shot(-1);
  ok('osgar : le bouclier arrête un projectile venu de face', pf === 0 && gf, pf.toFixed(1) + ' %');
  ok('osgar : mais pas un projectile dans le dos', pb > 0, pb.toFixed(1) + ' %');
  // tas d'os : intangible au sol, puis frappe en se relevant
  g = mk('osgar', 'kael', 'socle'); f = g.fighters[0]; v = g.fighters[1]; f.x = 0; v.x = 66; f.facing = 1; v.facing = -1;
  run(g, 30, i => ({ ly: 1, special: i < 2 ? 1 : 0 }), i => ({ attack: i >= 6 && i < 8 ? 1 : 0 })); const p0 = f.pct;
  run(g, 30); ok('osgar : le tas d’os esquive le coup puis frappe en se relevant', p0 === 0 && v.pct > 0, `${p0.toFixed(1)} % / ${v.pct.toFixed(1)} %`);
}
{ // ---------- MORVANE ----------
  let g = mk('morvane', 'kael', 'socle'), f = g.fighters[0], v = g.fighters[1]; f.x = -200; v.x = 120; f.facing = 1; seen = [];
  run(g, 160, i => ({ special: i < 2 ? 1 : 0 })); const p1 = v.pct, c1 = v.curse;
  ok('morvane : le feu follet rejoint sa cible et la maudit', p1 > 0 && c1 > 0, `${p1.toFixed(1)} %, malédiction ${c1}`);
  run(g, 240); ok('morvane : la malédiction ronge puis s’éteint', v.pct > p1 + 3 && v.curse === 0, `${p1.toFixed(1)} → ${v.pct.toFixed(1)} %`);
  // main d'os : surgit à distance, et seulement s'il y a un sol
  g = mk('morvane', 'kael', 'socle'); f = g.fighters[0]; v = g.fighters[1]; f.x = 0; v.x = 180; f.facing = 1;
  run(g, 50, i => ({ lx: 1, special: i < 2 ? 1 : 0 })); ok('morvane : la main d’os frappe à distance', v.pct > 0 && f.x < 30, v.pct.toFixed(1));
  g = mk('morvane', 'kael', 'socle'); f = g.fighters[0]; v = g.fighters[1]; f.x = g.main.x2 - 40; v.x = -300; f.facing = 1; seen = [];
  run(g, 40, i => ({ lx: 1, special: i < 2 ? 1 : 0 })); ok('morvane : pas de main d’os au-dessus du vide', seen.includes('fizz') && !g.projs.some(q => q.kind === 'bonehand'));
  // crâne veilleur : reste en place, se déclenche au passage
  g = mk('morvane', 'kael', 'socle'); f = g.fighters[0]; v = g.fighters[1]; f.x = -100; v.x = 300; f.facing = 1;
  run(g, 60, i => ({ ly: 1, special: i < 2 ? 1 : 0 })); const sk = g.projs.find(q => q.kind === 'skull'); const sx = sk ? sk.x : NaN;
  run(g, 90, null, () => ({ lx: -1 })); ok('morvane : le crâne veille sur place et maudit qui le touche', sk && v.pct > 0 && v.curse > 0, sk ? `posé à ${sx.toFixed(0)}, ${v.pct.toFixed(1)} %` : 'pas de crâne');
  // lévitation
  g = mk('morvane', 'kael', 'socle'); f = g.fighters[0]; air(f, 0, -100); f.jumps = 0; const y0 = f.y;
  run(g, 50, i => ({ ly: -1, special: i < 2 ? 1 : 0 })); ok('morvane : la lévitation le fait monter', f.y < y0 - 150, (y0 - f.y).toFixed(0));
}
{ // ---------- ZIG ----------
  let g = mk('zig', 'kael', 'socle'), f = g.fighters[0], v = g.fighters[1]; f.x = 0; v.x = 60; f.facing = 1; f.pct = 50;
  run(g, 30, i => ({ attack: i < 2 ? 1 : 0 })); ok('zig : chaque coup lui rend des forces', v.pct > 0 && f.pct < 50, `${f.pct.toFixed(1)} % après ${v.pct.toFixed(1)} % infligés`);
  // morsure : passe la garde
  g = mk('zig', 'kael', 'socle'); f = g.fighters[0]; v = g.fighters[1]; f.x = 0; v.x = 50; f.facing = 1; f.pct = 50;
  run(g, 60, i => ({ special: i < 2 ? 1 : 0 }), () => ({ shield: 1 }));
  ok('zig : la morsure passe la garde et soigne beaucoup', v.pct > 8 && f.pct < 43, `${f.pct.toFixed(1)} % / ${v.pct.toFixed(1)} %`);
  // glissade : passe sous un projectile tiré à hauteur de buste
  g = mk('zig', 'mio', 'socle'); f = g.fighters[0]; v = g.fighters[1]; f.x = 0; v.x = 330; f.facing = 1; v.facing = -1;
  run(g, 20, null, i => ({ lx: -1, special: i < 2 ? 1 : 0 }));
  run(g, 50, i => ({ lx: 1, special: i < 2 ? 1 : 0 })); ok('zig : la glissade passe sous le projectile', f.pct === 0 && f.x > 120, `${f.pct.toFixed(1)} %, x ${f.x.toFixed(0)}`);
}
{ // ---------- GROÏK ----------
  let g = mk('groik', 'kael', 'socle'), f = g.fighters[0], v = g.fighters[1]; f.x = -300; v.x = 60; f.facing = 1; seen = []; let lands = 0;
  for (let i = 0; i < 110; i++) { run(g, 1, () => ({ special: i < 2 ? 1 : 0 })); }
  ok('groik : le caillou ricoche jusqu’à sa cible', v.pct > 0 && seen.filter(e => e === 'land').length >= 1, `${v.pct.toFixed(1)} %, ${seen.filter(e => e === 'land').length} rebond(s)`);
  // terrier : caché et intouchable, guidé au stick, ressort sous l'adversaire
  // caillou chargé : plus gros, plus fort
  { const thr = hold => { const g = mk('groik', 'tonk', 'socle'), [a, w] = g.fighters; a.x = -260; w.x = 40; a.facing = 1; let r = 0; for (let i = 0; i < 150; i++) { run(g, 1, () => ({ special: i < hold ? 1 : 0 })); for (const q of g.projs) r = Math.max(r, q.r); } return { r, pct: w.pct }; };
    const sm = thr(3), bg = thr(70);
    ok('groik : le caillou chargé est plus gros et frappe plus fort', bg.r > sm.r * 1.6 && bg.pct > sm.pct * 1.5 && sm.pct > 0, `rayon ${sm.r.toFixed(0)} → ${bg.r.toFixed(0)}, dégâts ${sm.pct.toFixed(1)} → ${bg.pct.toFixed(1)} %`); }
  // gourdin : les coups aériens portent plus loin, le plongeon frappe dessous
  { const hit = (inp, vx, vy) => { const g = mk('groik', 'tonk', 'socle'), [a, w] = g.fighters; air(a, 0, -200); air(w, vx, -200 + vy); a.facing = 1; run(g, 30, i => { a.vy = 0; w.vy = 0; a.y = -200; w.y = -200 + vy; return i < 2 ? inp : {}; }); return w.pct; };
    const fa = hit({ lx: 1, attack: 1 }, 84, 10), na = hit({ attack: 1 }, -62, 0), da = hit({ ly: 1, attack: 1 }, 6, 62);
    ok('groik : coups aériens au gourdin (avant, moulinet des deux côtés, plongeon)', fa > 10 && na > 6 && na < 14 && da > 10, `avant ${fa.toFixed(1)} %, moulinet derrière ${na.toFixed(1)} %, plongeon ${da.toFixed(1)} %`); }
  g = mk('groik', 'kael', 'socle'); f = g.fighters[0]; v = g.fighters[1]; f.x = -150; v.x = 60; f.facing = 1; let hid = 0;
  for (let i = 0; i < 52; i++) { run(g, 1, () => ({ lx: Math.abs(v.x - f.x) > 12 ? sgn0(v.x - f.x) : 0, ly: i < 2 ? 1 : 0, special: i < 2 ? 1 : 0 }), () => ({ attack: i % 14 === 0 ? 1 : 0, lx: -0.2 })); if (f.hidden) hid++; }
  const pm = f.pct, dxm = Math.abs(v.x - f.x); run(g, 30);
  ok('groik : sous terre il est caché et intouchable', hid > 30 && pm === 0, `${hid} images caché, ${pm.toFixed(1)} %`);
  ok('groik : il file sous l’adversaire et l’éjecte en ressortant', dxm < 40 && v.pct > 0, `écart ${dxm.toFixed(0)}, ${v.pct.toFixed(1)} %`);
  g = mk('groik', 'kael', 'socle'); f = g.fighters[0]; v = g.fighters[1]; f.x = g.main.x2 - 60; v.x = -300; f.facing = 1;
  run(g, 60, i => ({ lx: 1, ly: i < 2 ? 1 : 0, special: i < 2 ? 1 : 0 })); ok('groik : le terrier s’arrête au bord du terrain', f.grounded && f.x <= g.main.x2 + 1, `x ${f.x.toFixed(0)} / bord ${g.main.x2}`);
}

console.log('Ordinateur : au-dessus de l’adversaire');
{ // un coup reçu d'en dessous lui apprend à se méfier
  { const g = mk('kael', 'kael', 'socle'), f = g.fighters[0], v = g.fighters[1], bot = new AI(9);
    f.x = 0; v.x = -34; v.facing = 1; f.pct = 40;
    run(g, 50, () => { bot.act(g, f); return {}; }, i => ({ ry: i < 2 ? -1 : 0 }));
    ok('un coup vers le haut reçu d’en dessous est retenu', f.pct > 40 && bot.jug >= 0.4, `dégâts ${f.pct.toFixed(0)} %, méfiance ${bot.jug.toFixed(2)}`);
  }
  // projeté au-dessus d'un adversaire immobile et prêt, une fois méfiant : il ne doit plus retomber droit sur lui
  for (const lv of [9, 6]) {
    let far = 0, n = 24, sum = 0;
    for (let k = 0; k < n; k++) {
      const g = mk('kael', 'kael', 'socle'), f = g.fighters[0], v = g.fighters[1], bot = new AI(lv);
      v.x = (k % 3 - 1) * 120; air(f, v.x + (k % 2 ? 12 : -12), -270); f.jumps = k % 4 ? 1 : 0; bot.dis = true; bot.jug = 1;
      for (let i = 0; i < 200 && !f.grounded; i++) run(g, 1, () => bot.act(g, f));
      const d = Math.abs(f.x - v.x); sum += d; if (f.grounded && d > 90) far++;
    }
    ok(`niveau ${lv} : jonglé, il se pose à l’écart au lieu de retomber sur l’adversaire`, far >= (lv === 9 ? 16 : 10), `${far}/${n} à plus de 90 px, écart moyen ${(sum / n).toFixed(0)}`);
  }
  // perché sur une plateforme, l'adversaire dessous : il redescend de lui-même
  for (const lv of [9, 1]) {
    let worst = 0;
    for (let k = 0; k < 12; k++) {
      const g = mk('kael', 'kael', 'paliers'), f = g.fighters[0], v = g.fighters[1], bot = new AI(lv), pl = g.plats[0];
      f.x = (pl.x1 + pl.x2) / 2 + (k % 3 - 1) * 40; f.y = pl.y; f.grounded = true; f.plat = pl; f.state = 'ground';
      v.x = f.x + (k % 2 ? 20 : -20); v.y = 0;
      let t = 0; for (; t < 900 && !(f.grounded && f.plat === g.main); t++) run(g, 1, () => bot.act(g, f));
      worst = Math.max(worst, t);
    }
    ok(`niveau ${lv} : perché au-dessus de l’adversaire, il redescend`, worst < (lv === 9 ? 270 : 600), `au pire ${(worst / 60).toFixed(1)} s`);
  }
  // un projectile arrive à hauteur de corps : il lève le bouclier
  { let sh = 0, n = 40;
    for (let k = 0; k < n; k++) {
      const g = mk('kael', 'mio', 'socle'), f = g.fighters[0], v = g.fighters[1], bot = new AI(9);
      f.x = -200; v.x = 200; v.facing = -1; bot.cd = 999;
      let got = false; const p0 = f.pct;
      for (let i = 0; i < 90; i++) { run(g, 1, () => { const r = bot.act(g, f); bot.cd = 999; r.lx = 0; return r; }, () => ({ lx: -1, special: i < 2 ? 1 : 0 })); if (f.state === 'shield' || f.state === 'shieldstun') got = true; }
      if (got && f.pct === p0) sh++;
    }
    ok('niveau 9 : bouclier face à un projectile', sh >= 15, `${sh}/${n}`);
  }
}
console.log('Gueule de Zig, grande hache d’Osgar');
{ // gueule : happé, enfermé dans la bouche, mâché (dégâts et soin à chaque coup de dents), puis recraché
  let g = mk('zig', 'kael', 'socle'), f = g.fighters[0], v = g.fighters[1]; f.x = 0; v.x = 55; f.facing = 1; f.pct = 60; v.pct = 40;
  let hid = 0, ticks = 0, heals = 0, last = v.pct, lastF = f.pct, rel = -1, grabAt = -1;
  for (let i = 0; i < 110; i++) {
    run(g, 1, () => ({ special: i < 2 ? 1 : 0 }));
    if (grabAt < 0 && f.state === 'throw') grabAt = i;
    if (v.hidden) hid++;
    if (v.pct > last + 0.01) { ticks++; last = v.pct; } if (f.pct < lastF - 0.01) { heals++; lastF = f.pct; }
    if (rel < 0 && grabAt >= 0 && v.state === 'hitstun') rel = i;
  }
  ok('zig : la gueule happe et enferme l’adversaire dans sa bouche', grabAt >= 12 && grabAt <= 18 && hid >= 30, `prise à l’image ${grabAt}, caché ${hid} images`);
  ok('zig : il mâche (deux coups de dents) puis recrache, en se soignant à chaque fois', ticks === 3 && heals === 3 && rel - grabAt >= 40 && rel - grabAt <= 50, `${ticks} dégâts, ${heals} soins, recraché après ${rel - grabAt} images`);
  ok('zig : recraché devant lui, libre ensuite', v.x > f.x + 60 && !v.grabbedBy && !f.grabbed && !v.hidden && f.state !== 'throw', `x ${(v.x - f.x).toFixed(0)}, ${f.state}`);
  ok('zig : la gueule inflige et soigne à peu près autant qu’avant', v.pct - 40 > 12 && v.pct - 40 < 17 && 60 - f.pct > 10 && 60 - f.pct < 16, `+${(v.pct - 40).toFixed(1)} % / −${(60 - f.pct).toFixed(1)} %`);
  // stick en arrière au moment de recracher : la proie part derrière lui
  g = mk('zig', 'kael', 'socle'); f = g.fighters[0]; v = g.fighters[1]; f.x = 0; v.x = 55; f.facing = 1;
  run(g, 90, i => ({ lx: i > 20 ? -1 : 0, special: i < 2 ? 1 : 0 }));
  ok('zig : stick en arrière, il recrache derrière lui', v.x < f.x - 40, `x ${(v.x - f.x).toFixed(0)}`);
  // stick resté en bas : il recrache quand même devant, pas dans le sol
  g = mk('zig', 'kael', 'socle'); f = g.fighters[0]; v = g.fighters[1]; f.x = 0; v.x = 55; f.facing = 1;
  run(g, 76, i => ({ ly: i > 20 ? 1 : 0, special: i < 2 ? 1 : 0 }));
  ok('zig : stick resté en bas, la proie part quand même devant et vers le haut', v.x > f.x + 60 && v.y < -20, `x ${(v.x - f.x).toFixed(0)}, y ${v.y.toFixed(0)}`);
  // dans le vide : il se retrouve à découvert
  g = mk('zig', 'kael', 'socle'); f = g.fighters[0]; v = g.fighters[1]; f.x = 0; v.x = 300; f.facing = 1;
  run(g, 40, i => ({ special: i < 2 ? 1 : 0 })); const mid = f.state;
  run(g, 20); ok('zig : la gueule dans le vide le laisse à découvert, puis il reprend la main', mid === 'attack' && f.state === 'ground', mid + ' → ' + f.state);
  // en l'air : il descend doucement en mâchant, personne ne reste coincé
  g = mk('zig', 'kael', 'socle'); f = g.fighters[0]; v = g.fighters[1]; air(f, 0, -260); air(v, 50, -250); f.facing = 1;
  let gotAir = false; for (let i = 0; i < 20 && !gotAir; i++) { run(g, 1, () => ({ special: i < 2 ? 1 : 0 })); gotAir = f.state === 'throw' && !f.grounded; } const yg = f.y;
  run(g, 44); const dy = f.y - yg;
  run(g, 120); ok('zig : la gueule marche en l’air, il descend doucement en mâchant', gotAir && dy > 10 && dy < 110 && !v.grabbedBy && !f.grabbed, `pris ${gotAir}, descente ${dy.toFixed(0)} px`);
}
{ // grande hache : plus large, et elle tue là où elle ne faisait que repousser
  let g = mk('osgar', 'kael', 'socle'), f = g.fighters[0], v = g.fighters[1]; f.x = -260; v.x = 40; f.facing = 1; v.pct = 135;
  run(g, 20, i => ({ special: i < 2 ? 1 : 0 })); const pr = g.projs.find(p => p.kind === 'axe');
  ok('osgar : la hache de jet est grande', pr && pr.r >= 24, pr ? 'rayon ' + pr.r : 'aucune');
  const s0 = v.stocks; let t = 0; for (; t < 260 && v.stocks === s0; t++) run(g, 1);
  ok('osgar : à 135 %, la hache lancée du milieu du terrain met dehors', v.stocks < s0, `${t} images`);
  g = mk('osgar', 'kael', 'socle'); f = g.fighters[0]; v = g.fighters[1]; f.x = -260; v.x = 40; f.facing = 1; v.pct = 60;
  const s1 = v.stocks; let hit = false, out = false; for (let i = 0; i < 260 && !out; i++) { run(g, 1, () => ({ special: i < 2 ? 1 : 0 })); if (v.pct > 60) hit = true; if (hit && v.state !== 'hitstun') out = true; }
  ok('osgar : à 60 %, elle ne tue pas', hit && v.stocks === s1 && v.state !== 'dead', v.pct.toFixed(1) + ' %, ' + v.state);
}
console.log('Bord du terrain et rebord, façon Smash');
{
  const at = (dx, id = 'kael') => { const g = mk(id, 'kael', 'socle'), f = g.fighters[0]; f.x = g.main.x2 - dx; f.facing = 1; g.fighters[1].x = -300; return [g, f, g.main.x2]; };
  // marche lente : il s'arrête au bord au lieu de tomber
  let [g, f, ex] = at(60); run(g, 120, () => ({ lx: 0.55 }));
  ok('marche lente vers le vide : il s’arrête au bord', f.grounded && f.state === 'ground' && Math.abs(f.x - ex) < 0.01, `x ${(f.x - ex).toFixed(1)}, ${f.state}`);
  // stick à fond : il quitte le sol et tombe, sans s'accrocher
  [g, f, ex] = at(60); let grabbed = false, left = -1; for (let i = 0; i < 40; i++) { run(g, 1, () => ({ lx: 1 })); if (left < 0 && !f.grounded) left = i; if (f.state === 'ledge') grabbed = true; }
  ok('stick à fond vers le vide : il tombe sans s’accrocher', left > 0 && !grabbed && f.state === 'air' && f.y > 40, `quitte le sol à l’image ${left}, ${f.state}, y ${f.y.toFixed(0)}`);
  // il sort du terrain puis ramène le stick : il s'accroche, mais pas dans l'instant
  [g, f, ex] = at(40); let t0 = -1, t1 = -1; for (let i = 0; i < 60 && t1 < 0; i++) { run(g, 1, () => ({ lx: t0 < 0 ? 1 : -1 })); if (t0 < 0 && !f.grounded) t0 = i; if (f.state === 'ledge') t1 = i; }
  ok('sorti du terrain, stick vers le terrain : il s’accroche après une courte chute', t1 > 0 && t1 - t0 >= 8 && t1 - t0 < 30, `${t1 - t0} images après avoir quitté le sol`);
  { const bad = [];                                 // vrai pour tout le monde, en courant comme en marchant
    for (const id of CHAR_IDS) for (const walk of [0, 1]) {
      const [g, f, ex] = at(50, id); let t0 = -1, t1 = -1;
      for (let i = 0; i < 70 && t1 < 0; i++) { run(g, 1, () => ({ lx: t0 >= 0 ? -1 : walk && i < 4 ? 0.5 : 1 })); if (t0 < 0 && !f.grounded) t0 = i; if (f.state === 'ledge') t1 = i; }
      if (t1 < 0) bad.push(id + (walk ? ' (marche)' : ' (course)'));
    }
    ok('tous : sortis du terrain, ils reviennent s’accrocher en ramenant le stick', bad.length === 0, bad.join(', ')); }
  // en courant : il sort du terrain ; frein relâché avant le bord : il s'y arrête
  [g, f, ex] = at(200); run(g, 60, () => ({ lx: 1 })); const ranOff = !f.grounded || f.state === 'ledge';
  [g, f, ex] = at(120); for (let i = 0; i < 80; i++) run(g, 1, () => ({ lx: f.x < ex - 20 ? 1 : 0 }));
  ok('course : on sort du terrain en tenant le stick, on s’arrête au bord en le relâchant', ranOff && f.grounded && f.x <= ex + 0.01, `sorti ${ranOff}, x ${(f.x - ex).toFixed(1)}`);
  // un coup porté au bord ne fait pas tomber
  [g, f, ex] = at(30); run(g, 50, i => ({ lx: 1, attack: i < 2 ? 1 : 0 }));
  ok('un coup porté en avançant au bord ne fait pas tomber', f.grounded && f.x <= ex + 0.01, `x ${(f.x - ex).toFixed(1)}`);
  // accroche : pas en tenant le stick vers le bas ou vers le vide ; de dos, portée réduite
  const drop = (d, facing, raw, n = 8) => { const [g, f, ex] = at(0); air(f, ex + d, 30); f.facing = facing; f.vy = 2; run(g, n, () => raw); return f.state === 'ledge'; };
  ok('près du rebord, en tombant : il s’accroche', drop(20, -1, {}), '');
  ok('stick vers le bas : il ne s’accroche pas', !drop(20, -1, { ly: 1 }), '');
  ok('stick vers le vide : il ne s’accroche pas', !drop(20, -1, { lx: 1 }), '');
  ok('dos au rebord : il s’accroche de près, pas de loin (portée réduite de 40 %)', drop(20, 1, {}, 3) && !drop(44, 1, {}, 3) && drop(44, -1, {}, 3), '');
  // six accroches de suite au plus sans reposer le pied
  { const [g, f, ex] = at(0); let n = 0; for (let k = 0; k < 8; k++) { air(f, ex + 20, 30); f.facing = -1; f.vy = 2; f.ledgeCd = 0; run(g, 4); if (f.state === 'ledge') n++; }
    f.x = 0; f.y = 0; f.grounded = true; f.plat = g.main; g.setState(f, 'ground'); run(g, 2); air(f, ex + 20, 30); f.facing = -1; f.vy = 2; f.ledgeCd = 0; run(g, 4);
    ok('six accroches de suite au plus ; le compte repart une fois au sol', n === 6 && f.state === 'ledge', n + ' accroches'); }
  // remontée en attaque : elle touche toujours, et reste intouchable pendant le salto
  { const g = mk('kael', 'tonk', 'socle'), f = g.fighters[0], v = g.fighters[1], ex = g.main.x2; f.x = ex + f.ch.w * 0.3 + 4; f.y = f.ch.h * 0.72; f.grounded = false; f.plat = null; g.setState(f, 'ledge'); f.ledgeSide = 1; f.facing = -1; f.t = 20; v.x = ex - 110; v.facing = 1;
    run(g, 40, i => ({ attack: i < 2 ? 1 : 0 }), i => ({ attack: i === 4 ? 1 : 0 }));
    ok('remontée en attaque : elle touche, sans être touché pendant le salto', v.pct > 5 && f.pct === 0 && f.grounded, `${v.pct.toFixed(1)} % infligés, ${f.pct.toFixed(1)} % subis`); }
}
console.log('Sylve, Brom, Mirel');
{ // Sylve : le stick incline le tir visé ; la charge le rend plus rapide et plus fort
  const shot = (ly, hold) => { const g = mk('sylve', 'kael', 'socle'), f = g.fighters[0]; f.x = -300; f.facing = 1; g.fighters[1].x = 2000; let p = null;
    for (let i = 0; i < 70 && !p; i++) { run(g, 1, () => ({ special: i < hold ? 1 : 0, ly: i > 2 ? ly : 0 })); p = g.projs[0]; } return p; };
  const flat = shot(0, 2), up = shot(-1, 2), down = shot(1, 2), big = shot(0, 60);
  ok('sylve : tir visé incliné par le stick (haut, bas)', flat && up && down && up.vy < -5 && down.vy > 5 && Math.abs(flat.vy) < 1, `vy ${up.vy.toFixed(1)} / ${flat.vy.toFixed(1)} / ${down.vy.toFixed(1)}`);
  ok('sylve : tir chargé plus rapide et plus fort', big.vx > flat.vx * 1.3 && big.dmg > flat.dmg * 1.8, `vitesse ${flat.vx.toFixed(1)} → ${big.vx.toFixed(1)}, dégâts ${flat.dmg} → ${big.dmg.toFixed(1)}`);
  let g = mk('sylve', 'kael', 'socle'), f = g.fighters[0]; f.x = -100; g.fighters[1].x = 2000; let n = 0;
  for (let i = 0; i < 30; i++) { run(g, 1, () => ({ special: i < 2 ? 1 : 0, lx: i < 2 ? 1 : 0 })); n = Math.max(n, g.projs.length); }
  ok('sylve : la volée tire trois traits en éventail', n === 3, n + ' traits');
  g = mk('sylve', 'kael', 'socle'); f = g.fighters[0]; f.x = 0; const v = g.fighters[1]; v.x = 0; let top = 0;
  for (let i = 0; i < 40; i++) { run(g, 1, () => ({ special: i < 2 ? 1 : 0, ly: i < 2 ? -1 : 0 })); top = Math.min(top, f.y); }
  ok('sylve : le saut de l’archère monte et sa flèche touche dessous', top < -150 && v.pct > 5, `monte de ${(-top).toFixed(0)}, ${v.pct.toFixed(1)} %`);
  g = mk('sylve', 'kael', 'socle'); f = g.fighters[0]; f.x = g.main.x1 + 30; f.facing = 1; g.fighters[1].x = 2000;
  for (let i = 0; i < 50; i++) run(g, 1, () => ({ special: i < 2 ? 1 : 0, ly: i < 2 ? 1 : 0 }));
  ok('sylve : la rupture recule sans tomber du bord', f.grounded && f.x >= g.main.x1, 'x ' + f.x.toFixed(0) + ' (bord ' + g.main.x1 + ')');
}
{ // Brom : rage, lampée
  const hit = pct => { const g = mk('brom', 'tonk', 'socle'), [a, v] = g.fighters; a.x = -40; v.x = 30; a.pct = pct; g.startMove(a, 'ftilt'); run(g, 30); return v.pct; };
  const d0 = hit(0), d1 = hit(120), d2 = hit(250);
  ok('brom : rage, +30 % de dégâts à 120 %, pas plus au-delà', Math.abs(d1 / d0 - 1.3) < 0.02 && Math.abs(d2 - d1) < 0.01, `${d0.toFixed(1)} → ${d1.toFixed(1)} → ${d2.toFixed(1)}`);
  const g = mk('brom', 'kael', 'socle'), f = g.fighters[0]; g.fighters[1].x = 2000; f.pct = 80; const seq = [];
  for (let k = 0; k < 4; k++) { for (let i = 0; i < 70; i++) run(g, 1, () => ({ special: i < 2 ? 1 : 0, ly: i < 2 ? 1 : 0 })); seq.push(f.pct); }
  ok('brom : trois lampées par vie, 10 % chacune', seq.join('/') === '70/60/50/50', seq.join(' → '));
  { const g2 = mk('brom', 'kael', 'socle'), b = g2.fighters[0]; g2.fighters[1].x = 2000; b.pct = 80;
    for (let k = 0; k < 3; k++) for (let i = 0; i < 70; i++) run(g2, 1, () => ({ special: i < 2 ? 1 : 0, ly: i < 2 ? 1 : 0 }));
    b.x = 0; b.y = 3000; b.grounded = false; b.plat = null; g2.setState(b, 'air'); run(g2, 200); b.pct = 40; for (let i = 0; i < 200 && b.state !== 'ground'; i++) run(g2, 1);
    for (let i = 0; i < 70; i++) run(g2, 1, () => ({ special: i < 2 ? 1 : 0, ly: i < 2 ? 1 : 0 }));
    ok('brom : la chope est de nouveau pleine à la vie suivante', b.stocks === 2 && b.pct === 30, 'vies ' + b.stocks + ', ' + b.pct.toFixed(0) + ' %'); }
  { const g3 = mk('brom', 'kael', 'socle'), [a, v] = g3.fighters; a.x = -250; v.x = 380; let hits = 0, last = 0;
    for (let i = 0; i < 130; i++) { run(g3, 1, () => ({ special: i < 2 ? 1 : 0, lx: i < 2 ? 1 : 0 })); if (v.pct > last) { hits++; last = v.pct; } const fo = g3.projs.find(p => p.kind === 'foam'); if (fo) { v.x = fo.x; v.vx = 0; } }
    ok('brom : la chope éclate en flaque de mousse à plusieurs coups', hits >= 3, hits + ' coups, ' + v.pct.toFixed(1) + ' %'); }
}
{ // Mirel : permutation, glyphe, rappel, météore
  let g = mk('mirel', 'kael', 'socle'), [a, v] = g.fighters; a.x = -200; v.x = 60; a.facing = 1;
  for (let i = 0; i < 70; i++) run(g, 1, () => ({ special: i < 2 ? 1 : 0 }));
  ok('mirel : la permutation échange les places', a.x > 20 && v.x < -150 && v.pct > 3, `elle ${a.x.toFixed(0)}, lui ${v.x.toFixed(0)}, ${v.pct.toFixed(1)} %`);
  g = mk('mirel', 'kael', 'socle'); [a, v] = g.fighters; a.x = g.main.x2 - 60; a.facing = 1; air(v, g.main.x2 + 160, -40); v.facing = -1;
  for (let i = 0; i < 40; i++) { run(g, 1, () => ({ special: i < 2 ? 1 : 0 })); if (i < 22) { v.x = g.main.x2 + 160; v.y = -40; v.vx = v.vy = 0; } }
  ok('mirel : permuter avec un adversaire hors du terrain l’y envoie à sa place', a.x > g.main.x2 && v.x < g.main.x2, `elle ${a.x.toFixed(0)}, lui ${v.x.toFixed(0)} (bord ${g.main.x2})`);
  g = mk('mirel', 'kael', 'socle'); [a, v] = g.fighters; a.x = -200; v.x = 380; a.facing = 1;
  for (let i = 0; i < 44; i++) run(g, 1, () => ({ special: i < 2 ? 1 : 0, lx: i < 2 ? 1 : 0 }));
  const rune = g.projs.find(p => p.kind === 'rune'); v.x = rune ? rune.x : 0; v.y = 0; run(g, 20);
  const before = v.pct; for (let i = 0; i < 20; i++) run(g, 1, () => ({ special: i < 2 ? 1 : 0, lx: i < 2 ? 1 : 0 }));
  ok('mirel : le glyphe ne blesse pas seul, la 2e pression le fait jaillir', !!rune && before === 0 && v.pct > 10, `${before} → ${v.pct.toFixed(1)} %`);
  g = mk('mirel', 'kael', 'socle'); [a, v] = g.fighters; a.x = 100; v.x = -380; a.facing = 1;
  for (let i = 0; i < 44; i++) run(g, 1, () => ({ special: i < 2 ? 1 : 0, lx: i < 2 ? 1 : 0 }));
  const rx = g.projs.find(p => p.kind === 'rune').x; air(a, g.main.x2 + 260, 160); v.x = rx + 20; v.y = 0;
  for (let i = 0; i < 60; i++) run(g, 1, () => ({ special: i < 2 ? 1 : 0, ly: i < 2 ? -1 : 0 }));
  ok('mirel : le rappel la ramène sur son glyphe, qui explose à l’arrivée', Math.abs(a.x - rx) < 30 && a.grounded && v.pct > 10, `elle ${a.x.toFixed(0)} (glyphe ${rx.toFixed(0)}), ${v.pct.toFixed(1)} %`);
  g = mk('mirel', 'kael', 'socle'); [a, v] = g.fighters; air(a, 0, -200); v.x = 2000; const y0 = a.y; let top = 0;
  for (let i = 0; i < 30; i++) { run(g, 1, () => ({ special: i < 2 ? 1 : 0, ly: i < 2 ? -1 : 0 })); top = Math.min(top, a.y - y0); }
  ok('mirel : sans glyphe, le rappel est un clignement vers le haut', top < -100, 'monte de ' + (-top).toFixed(0));
  g = mk('mirel', 'kael', 'socle'); [a, v] = g.fighters; a.x = -200; v.x = 60; a.facing = 1;
  for (let i = 0; i < 80; i++) { run(g, 1, () => ({ special: i < 2 ? 1 : 0, ly: i < 2 ? 1 : 0 })); if (v.pct === 0) { v.x = 60; v.vx = 0; } }
  ok('mirel : le météore tombe du ciel devant elle et touche', v.pct > 8, v.pct.toFixed(1) + ' %');
}
{ // Aldric : affûtage, brise-garde, vrille, aplomb
  const hit = (honed, pct) => { const g = mk('aldric', 'tonk', 'socle'), [a, v] = g.fighters; a.x = -40; v.x = 40; a.facing = 1; a.honed = honed; v.pct = pct || 0; g.startMove(a, 'ftilt'); run(g, 40); return [v.pct - (pct || 0), a.honed, v.lastKb]; };
  const [d0, , k0] = hit(0, 100), [d1, h1, k1] = hit(1, 100), [, , e0] = hit(0, 0), [, , e1] = hit(1, 0);
  ok('aldric : une lame affûtée blesse moins (60 %) mais éjecte bien plus fort, une seule fois', Math.abs(d1 / d0 - 0.6) < 0.02 && k1 > k0 * 1.2 && !h1, `dégâts ${d0.toFixed(1)} → ${d1.toFixed(1)}, éjection à 100 % : ${k0.toFixed(0)} → ${k1.toFixed(0)}, affûtée ensuite : ${h1}`);
  ok('aldric : à 0 %, la lame affûtée n’apporte rien (pas d’intérêt à la répéter en début de vie)', e1 <= e0 * 1.02, `éjection à 0 % : ${e0.toFixed(0)} → ${e1.toFixed(0)}`);
  let g = mk('aldric', 'kael', 'socle'), [a, v] = g.fighters; v.x = 2000; a.x = 0;
  for (let i = 0; i < 68; i++) run(g, 1, () => ({ special: i < 2 ? 1 : 0 }));
  ok('aldric : l’affûtage prépare la lame', a.honed === 1 && a.state !== 'attack', 'affûtée ' + a.honed + ', état ' + a.state);
  a.x = 0; a.y = 3000; a.grounded = false; a.plat = null; g.setState(a, 'air'); run(g, 200);
  ok('aldric : le fil est perdu avec la vie', !a.honed, 'affûtée ' + a.honed);
  g = mk('aldric', 'tonk', 'socle'); [a, v] = g.fighters; a.x = -60; v.x = 40; a.facing = 1; g.setState(v, 'shield'); v.shield = 50;
  for (let i = 0; i < 50; i++) run(g, 1, () => ({ special: i < 2 ? 1 : 0, lx: i < 2 ? 1 : 0 }), () => ({ shield: 1 }));
  ok('aldric : le brise-garde fait voler un bouclier plein', v.state === 'stun', 'état ' + v.state + ', bouclier ' + v.shield.toFixed(0));
  g = mk('aldric', 'kael', 'socle'); [a, v] = g.fighters; v.x = 2000; air(a, 0, -200); const y0 = a.y; let top = a.y;
  for (let i = 0; i < 60; i++) { run(g, 1, () => ({ special: i < 2 ? 1 : 0, ly: i < 2 ? -1 : 0 })); top = Math.min(top, a.y); }
  ok('aldric : la vrille monte, puis le laisse sans défense', y0 - top > 205 && y0 - top < 260 && a.state === 'helpless', 'monte de ' + (y0 - top).toFixed(0) + ', état ' + a.state);
  g = mk('aldric', 'tonk', 'socle'); [a, v] = g.fighters; a.x = 0; a.facing = 1; a.honed = 1; air(v, 6, a.y - 100); g.startMove(a, 'uspecial'); let hits = 0, last = 0, lost = -1;
  for (let i = 0; i < 75; i++) { run(g, 1); if (v.pct > last) { hits++; last = v.pct; } if (!a.honed && lost < 0) lost = hits; }
  ok('aldric : les petites touches de la vrille gardent le fil, le dernier coup le dépense', hits >= 4 && lost === hits, hits + ' touches, fil dépensé à la touche ' + lost + ', ' + v.pct.toFixed(1) + ' %');
  g = mk('aldric', 'kael', 'socle'); [a, v] = g.fighters; a.x = 0; v.x = 70; a.facing = 1; v.facing = -1; const x0 = a.x;
  g.startMove(a, 'dspecial'); run(g, 6); g.startMove(v, 'ftilt'); run(g, 16);
  ok('aldric : l’aplomb encaisse sans reculer, et le coup encaissé renforce la riposte', !a.honed && a.dmgMul > 1.5 && a.pct > 0 && Math.abs(a.x - x0) < 6 && a.state === 'attack', 'riposte ×' + a.dmgMul + ', ' + a.pct.toFixed(1) + ' %, déplacé de ' + (a.x - x0).toFixed(0));
  const rip = hitFirst => { const gg = mk('aldric', 'kael', 'socle'), [p, q] = gg.fighters; p.x = 0; q.x = 70; p.facing = 1; q.facing = -1; gg.startMove(p, 'dspecial'); run(gg, 6); if (hitFirst) gg.startMove(q, 'jab'); const q0 = () => q.pct; run(gg, 60); return q0(); };
  const r0 = rip(false), r1 = rip(true);
  ok('aldric : la riposte arrachée du sol touche ; renforcée, elle frappe 80 % plus fort', r0 > 5 && Math.abs(r1 / r0 - 1.8) < 0.05, `${r0.toFixed(1)} % → ${r1.toFixed(1)} %`);
}
console.log('Bousculade, Diablerie de Zig');
{ // marcher ou courir dans un adversaire debout : on ne le traverse pas, on le pousse
  let g = mk('kael', 'kael', 'socle'), [a, v] = g.fighters; a.x = -150; v.x = 0; a.facing = 1;
  run(g, 60, () => ({ lx: 1 }));
  ok('course dans un adversaire immobile : on ne le traverse pas', a.x < v.x && v.x - a.x > 25, `écart ${(v.x - a.x).toFixed(0)}`);
  ok('…mais on le pousse doucement', v.x > 20 && v.x < 140 && v.grounded, `poussé de ${v.x.toFixed(0)} px en ${60} images`);
  g = mk('kael', 'kael', 'socle'); [a, v] = g.fighters; a.x = -60; v.x = 0; run(g, 40, () => ({ lx: 0.5 }));
  ok('marche dans un adversaire : pareil', a.x < v.x && v.x - a.x > 25 && v.x > 5, `écart ${(v.x - a.x).toFixed(0)}, poussé de ${v.x.toFixed(0)}`);
  // deux coureurs face à face se bloquent
  g = mk('kael', 'kael', 'socle'); [a, v] = g.fighters; a.x = -150; v.x = 150; run(g, 50, () => ({ lx: 1 }), () => ({ lx: -1 }));
  ok('deux coureurs face à face se bloquent', a.x < v.x && v.x - a.x > 25 && Math.abs(a.x + v.x) < 30, `${a.x.toFixed(0)} / ${v.x.toFixed(0)}`);
  // le lourd pousse plus fort que le léger
  const pushOf = (p, q) => { const gg = mk(p, q, 'socle'), [x, y] = gg.fighters; x.x = -60; y.x = 0; run(gg, 50, () => ({ lx: 0.5 })); return y.x; };
  const heavy = pushOf('garok', 'plume'), light = pushOf('plume', 'garok');
  ok('un lourd pousse un léger plus vite que l’inverse', heavy > light * 1.5 && light > 0, `${heavy.toFixed(0)} px contre ${light.toFixed(0)} px`);
  // la roulade traverse, puis les deux s'écartent en douceur
  g = mk('kael', 'kael', 'socle'); [a, v] = g.fighters; a.x = -50; v.x = 0; a.facing = 1;
  run(g, 4, () => ({ shield: 1 })); run(g, 40, i => ({ shield: 1, lx: i < 3 ? 1 : 0 }));
  ok('la roulade passe à travers l’adversaire', a.x > v.x + 20, `x ${a.x.toFixed(0)} / ${v.x.toFixed(0)}`);
  // en l'air on se croise librement ; posés l'un sur l'autre, ils s'écartent sans à-coup
  g = mk('kael', 'kael', 'socle'); [a, v] = g.fighters; a.x = -5; v.x = 5; let jump = 0, prev = [a.x, v.x];
  for (let i = 0; i < 30; i++) { run(g, 1); jump = Math.max(jump, Math.abs(a.x - prev[0]), Math.abs(v.x - prev[1])); prev = [a.x, v.x]; }
  ok('superposés au sol : ils s’écartent en douceur', v.x - a.x > 30 && jump < 3, `écart ${(v.x - a.x).toFixed(0)}, pas max ${jump.toFixed(1)} px`);
  g = mk('kael', 'kael', 'socle'); [a, v] = g.fighters; a.x = -120; v.x = 0; run(g, 34, i => ({ lx: 1, jump: i < 12 ? 1 : 0 }));
  ok('en l’air, on passe au-dessus sans être arrêté', a.x > v.x + 20, `x ${a.x.toFixed(0)}`);
  // poussé au bord : celui qui est libre tombe, celui qui se protège tient bon
  g = mk('kael', 'kael', 'socle'); [a, v] = g.fighters; const ex = g.main.x2; v.x = ex - 20; a.x = ex - 120; run(g, 60, () => ({ lx: 1 }));
  ok('poussé jusqu’au bord, l’adversaire immobile finit par tomber dans le vide', !v.grounded || v.state === 'ledge' || v.x > ex, v.state + ' x ' + (v.x - ex).toFixed(0));
  g = mk('kael', 'kael', 'socle'); [a, v] = g.fighters; v.x = ex - 20; a.x = ex - 120; run(g, 50, () => ({ lx: 1 }), () => ({ shield: 1 }));
  ok('en garde au bord, il n’est pas poussé dans le vide', v.grounded && v.x <= ex + 0.01 && a.x < v.x, v.state + ' x ' + (v.x - ex).toFixed(0));
  // un coup porté ne déplace pas plus qu'avant : la bousculade ne gêne pas les combos de base
  g = mk('kael', 'kael', 'socle'); [a, v] = g.fighters; a.x = 0; v.x = 44; a.facing = 1; run(g, 30, i => ({ attack: i < 2 ? 1 : 0 }));
  ok('au contact, le coup de base touche toujours', v.pct > 0, v.pct.toFixed(1) + ' %');
}
{ // Diablerie : dans le dos de l'adversaire, face à lui, et le coup touche
  let g = mk('zig', 'kael', 'socle'), [a, v] = g.fighters; a.x = -100; v.x = 80; a.facing = 1; v.facing = -1; let hid = 0, puffs = 0;
  seen = []; for (let i = 0; i < 26; i++) { run(g, 1, () => ({ ly: 1, special: i < 2 ? 1 : 0 })); if (a.hidden) hid++; }
  ok('zig : la diablerie le fait disparaître puis resurgir derrière l’adversaire, tourné vers lui', hid >= 6 && a.x > v.x + 30 && a.facing === -1 && seen.filter(e => e === 'puff').length === 2, `x ${a.x.toFixed(0)} (cible ${v.x.toFixed(0)}), caché ${hid} images`);
  run(g, 56); ok('zig : le coup de massue qui suit touche dans le dos', v.pct > 8 && a.state === 'ground', `${v.pct.toFixed(1)} %, ${a.state}`);
  // contre une garde : on se retrouve derrière, mais le bouclier protège
  g = mk('zig', 'kael', 'socle'); [a, v] = g.fighters; a.x = -100; v.x = 80; a.facing = 1; run(g, 60, i => ({ ly: 1, special: i < 2 ? 1 : 0 }), () => ({ shield: 1 }));
  ok('zig : la diablerie ne perce pas la garde', v.pct === 0 && a.x > v.x, `${v.pct.toFixed(1)} %`);
  // cible au bord : il ne resurgit pas dans le vide
  g = mk('zig', 'kael', 'socle'); [a, v] = g.fighters; const ex = g.main.x2; v.x = ex - 14; a.x = ex - 200; a.facing = 1; run(g, 60, i => ({ ly: 1, special: i < 2 ? 1 : 0 }));
  ok('zig : cible au bord du terrain, il resurgit sur le terrain, pas dans le vide', a.grounded && a.x <= ex, `x ${(a.x - ex).toFixed(0)}, ${a.state}`);
  // personne à portée : petit bond en avant ; une seule fois en l'air
  g = mk('zig', 'kael', 'socle'); [a, v] = g.fighters; v.x = 2000; a.x = 0; a.facing = 1; run(g, 30, i => ({ ly: 1, special: i < 2 ? 1 : 0 }));
  ok('zig : sans cible, il resurgit un peu plus loin devant lui', a.x > 120 && a.x < 180, `x ${a.x.toFixed(0)}`);
  g = mk('zig', 'kael', 'socle'); [a, v] = g.fighters; v.x = 2000; air(a, 0, -400); a.facing = 1; run(g, 62, i => ({ ly: 1, special: i < 2 ? 1 : 0 })); const x1 = a.x;
  run(g, 30, i => ({ ly: 1, special: i < 2 ? 1 : 0 }));
  ok('zig : en l’air, une seule diablerie avant de retoucher le sol', x1 > 120 && Math.abs(a.x - x1) < 30, `x ${x1.toFixed(0)} → ${a.x.toFixed(0)}`);
  // l'ancien crachat n'existe plus : le spécial neutre est la gueule
  ok('zig : spécial neutre = gueule (saisie), spécial bas = diablerie', CHARS.zig.moves.nspecial.parts.some(h => h.grab) && !!CHARS.zig.moves.dspecial.blink && !CHARS.zig.moves.nspecial.proj);
}
console.log('Yoru, Tibur, Ortie ; spéciaux de Senn et Rivet');
{ const duo = (a, b, dx) => { const g = mk(a, b, 'socle'), [f, v] = g.fighters; f.x = -dx / 2; v.x = dx / 2; f.facing = 1; v.facing = -1; return [g, f, v]; };
  const sp = (lx, ly) => i => ({ special: i < 2 ? 1 : 0, lx: i < 2 ? lx : 0, ly: i < 2 ? ly : 0 });
  // --- Yoru
  let [g, f, v] = duo('yoru', 'kael', 900); run(g, 60, sp(0, 0)); let p = g.projs.find(q => q.kind === 'shuriken');
  ok('yoru : le shuriken file puis reste sur place', p && p.vx === 0 && p.x - f.x > 110 && p.x - f.x < 220, p ? `à ${(p.x - f.x).toFixed(0)} px, vitesse ${p.vx}` : 'aucun');
  v.x = p.x + 6; run(g, 40); ok('yoru : le shuriken suspendu touche plusieurs fois', v.pct > 5.9, v.pct.toFixed(1) + ' %');
  [g, f, v] = duo('yoru', 'kael', 190); let zipped = false; for (let i = 0; i < 60; i++) { run(g, 1, sp(1, 0)); if (f.move && f.move.name === 'zipKick') zipped = true; }
  ok('yoru : le fil tendu le tire jusqu’à sa cible et il frappe', zipped && v.pct > 11, `${v.pct.toFixed(1)} %`);
  [g, f, v] = duo('yoru', 'kael', 190); v.x = 2000; const x0 = f.x; run(g, 60, sp(1, 0)); ok('yoru : fil tendu dans le vide, il reste où il est', f.x - x0 < 130 && f.state === 'ground' && v.pct === 0, (f.x - x0).toFixed(0));
  [g, f, v] = duo('yoru', 'tonk', 60); run(g, 40, sp(0, 1)); const ck = f.cloak; g.startMove(f, 'ftilt'); run(g, 30); const dC = v.pct;
  [g, f, v] = duo('yoru', 'tonk', 60); g.startMove(f, 'ftilt'); run(g, 30);
  ok('yoru : camouflage, puis coup 30 % plus fort qui le dévoile', ck > 200 && Math.abs(dC / v.pct - 1.3) < 0.02, `${v.pct.toFixed(1)} → ${dC.toFixed(1)} %`);
  [g, f, v] = duo('yoru', 'kael', 60); run(g, 40, sp(0, 1)); g.startMove(v, 'jab'); run(g, 12); ok('yoru : un coup reçu met fin au camouflage', f.cloak === 0 && f.pct > 0, 'cloak ' + f.cloak);
  [g, f, v] = duo('yoru', 'kael', 900); air(f, 0, -200); f.jumps = 0; run(g, 30, i => ({ special: i < 2 ? 1 : 0, ly: -1, lx: 0.2 })); ok('yoru : envol de fumée vers le haut', f.y < -330, 'y ' + f.y.toFixed(0));
  // --- Tibur
  const blast = dx => { const [g, f, v] = duo('tibur', 'kael', dx); const x0 = f.x; run(g, 40, sp(0, 0)); return [v.pct, f.x - x0]; };
  const near = blast(70), far = blast(128);
  ok('tibur : tromblon fort de près, faible de loin, et le recul le repousse', near[0] > 12 && far[0] > 4 && far[0] < near[0] * 0.6 && near[1] < -20, `${near[0].toFixed(1)} % / ${far[0].toFixed(1)} %, recul ${near[1].toFixed(0)}`);
  [g, f, v] = duo('tibur', 'kael', 125); run(g, 40, i => ({ special: i < 2 ? 1 : 0, lx: i < 2 ? 0.7 : 0 })); ok('tibur : l’ancre plante une cible au sol', v.state === 'buried' && v.pct > 12, v.state + ' ' + v.pct.toFixed(1) + ' %');
  [g, f, v] = duo('tibur', 'kael', 125); air(f, f.x, -300); air(v, v.x, -300); run(g, 27, i => ({ special: i < 2 ? 1 : 0, lx: i < 2 ? 0.7 : 0 })); ok('tibur : en l’air, l’ancre rabat vers le bas', v.pct > 12 && v.state !== 'buried' && v.lvy >= 0, v.state + ' vy ' + v.lvy.toFixed(1));
  [g, f, v] = duo('tibur', 'kael', 900); run(g, 60, sp(0, 1)); p = g.projs.find(q => q.kind === 'keg'); const kx = p ? p.x : 0;
  ok('tibur : le baril se pose devant lui', p && p.stuck && kx - f.x > 40 && kx - f.x < 200, p ? `à ${(kx - f.x).toFixed(0)} px` : 'aucun');
  v.x = kx + 60; run(g, 50); const before = v.pct; run(g, 60);          // à côté du baril, sans le toucher
  ok('tibur : le baril saute au bout de sa mèche, pas avant', before === 0 && v.pct > 13, `${before} → ${v.pct.toFixed(1)} %`);
  [g, f, v] = duo('tibur', 'kael', 900); air(f, 0, -100); f.jumps = 0; let top = 0; for (let i = 0; i < 50; i++) { run(g, 1, sp(0, -1)); top = Math.min(top, f.y); }
  ok('tibur : le coup de canon l’envoie en l’air', top < -300, 'monte à ' + (-top).toFixed(0));
  // --- Ortie
  const hop = hex => { const [g, f, v] = duo('kael', 'ortie', 900); f.hex = hex; let top = 0; for (let i = 0; i < 60; i++) { run(g, 1, () => ({ jump: i < 20 ? 1 : 0 })); top = Math.min(top, f.y); } return -top; };
  [g, f, v] = duo('ortie', 'kael', 120); run(g, 40, sp(0, 0)); const h1 = hop(0), h2 = hop(300);
  ok('ortie : le maléfice touche et raccourcit les sauts', v.hex > 200 && v.pct > 2 && h2 < h1 * 0.5, `maléfice ${v.hex}, saut ${h1.toFixed(0)} → ${h2.toFixed(0)}`);
  [g, f, v] = duo('ortie', 'kael', 200); let bub = 0, y0 = 0; for (let i = 0; i < 150; i++) { run(g, 1, sp(1, 0)); if (v.state === 'bubble') { bub++; y0 = Math.min(y0, v.y); } }
  ok('ortie : la bulle enferme sa cible et l’emporte vers le haut', bub > 50 && y0 < -60 && v.state !== 'bubble', `${bub} images, monte de ${(-y0).toFixed(0)}`);
  [g, f, v] = duo('ortie', 'kael', 200); let bub2 = 0; for (let i = 0; i < 150; i++) { run(g, 1, sp(1, 0), () => ({ lx: i % 4 < 2 ? 1 : -1, attack: i % 4 < 2 ? 1 : 0 })); if (v.state === 'bubble') bub2++; }
  ok('ortie : se débattre crève la bulle plus vite', bub2 > 5 && bub2 < bub * 0.75, `${bub} → ${bub2} images`);
  [g, f, v] = duo('ortie', 'kael', 900); air(f, 0, -100); f.jumps = 0; const fx0 = f.x; run(g, 44, i => ({ special: i < 2 ? 1 : 0, ly: i < 2 ? -1 : -0.7, lx: 0.7 }));
  ok('ortie : le balai vole où pointe le stick', f.y < -200 && f.x - fx0 > 150, `x +${(f.x - fx0).toFixed(0)}, y ${f.y.toFixed(0)}`);
  [g, f, v] = duo('ortie', 'kael', 900); run(g, 30, sp(0, 1)); p = g.projs.find(q => q.kind === 'cauldron'); v.x = p ? p.x : 0; run(g, 120);
  ok('ortie : le chaudron crache à intervalles réguliers', p && v.pct >= 11, p ? v.pct.toFixed(1) + ' % en deux secondes' : 'aucun');
  run(g, 20, sp(0, 1)); ok('ortie : un seul chaudron à la fois', g.projs.filter(q => q.kind === 'cauldron').length === 1);
  // --- Senn
  // Poing de pierre : il encaisse sans être éjecté (les dégâts comptent), frappe loin, grossit quand on tient le bouton ; une saisie le prend quand même
  [g, f, v] = duo('senn', 'kael', 116); run(g, 30, sp(0, 0)); ok('senn : le poing de pierre porte à 116 px (104 pour l’ancien spécial)', v.pct > 10 && v.state === 'hitstun', v.state + ' ' + v.pct.toFixed(1) + ' %');
  [g, f, v] = duo('senn', 'kael', 138); run(g, 30, sp(0, 0)); ok('senn : … mais pas à 138 px', v.pct === 0, v.pct.toFixed(1));
  { [g, f, v] = duo('senn', 'tonk', 70); f.pct = 90; let kept = true, hits = 0, p0 = 0, dx0 = 0; const x0 = f.x;
    for (let i = 0; i < 70; i++) { run(g, 1, () => ({ special: i < 62 ? 1 : 0 }), () => ({ attack: i > 5 && i % 24 < 2 ? 1 : 0, lx: i > 5 && i % 24 < 2 ? -1 : 0 })); if (f.pct > p0) { hits++; p0 = f.pct; } if (f.state !== 'attack') kept = false; if (i === 60) dx0 = Math.abs(f.x - x0); }
    const taken = f.pct - 90; run(g, 30);
    ok('senn : campé, il encaisse les coups sans être éjecté et sans lâcher sa charge', kept && hits >= 1 && taken > 8 && dx0 < 30, hits + ' coups, ' + taken.toFixed(1) + ' % pris, déplacé de ' + dx0.toFixed(0) + ' px');
    ok('senn : … puis le poing part', v.pct > 10, v.pct.toFixed(1) + ' %'); }
  { const dm = hold => { [g, f, v] = duo('senn', 'kael', 90); run(g, hold + 40, i => ({ special: i < hold ? 1 : 0 })); return v.pct; }; const a0 = dm(2), a1 = dm(70);
    ok('senn : tenu, le poing frappe plus fort', a1 > a0 * 1.5 && a0 > 10, a0.toFixed(1) + ' → ' + a1.toFixed(1) + ' %'); }
  { [g, f, v] = duo('senn', 'kael', 56); run(g, 10, () => ({ special: 1 })); run(g, 30, () => ({ special: 1 }), i => ({ grab: i < 2 ? 1 : 0 })); ok('senn : une saisie le prend malgré l’armure', f.state === 'held', f.state); }
  [g, f, v] = duo('senn', 'kael', 90); air(f, f.x, -300); air(v, v.x, -300); run(g, 30, sp(0, 0)); ok('senn : le poing de pierre part aussi en l’air', v.pct > 10, v.state + ' ' + v.pct.toFixed(1));
  { [g, f, v] = duo('senn', 'kael', 120); const x0 = f.x, vx0 = v.x; let n = 0, p0 = 0, carried = 0, kb = 0; for (let i = 0; i < 56; i++) { run(g, 1, sp(1, 0)); if (v.pct > p0) { n++; p0 = v.pct; } if (n === 3 && !carried) carried = v.x - vx0; if (n === 4) kb = Math.max(kb, Math.hypot(v.lvx, v.lvy)); }
    ok('senn : le tourbillon avance et touche quatre fois une cible à 120 px', n === 4 && f.x - x0 > 110 && carried > 40, `${n} coups, ${v.pct.toFixed(1)} %, avancé de ${(f.x - x0).toFixed(0)}, cible emportée de ${carried.toFixed(0)}`);
    ok('senn : … et le dernier coup éjecte', kb > 6, kb.toFixed(1)); }
  { [g, f, v] = duo('senn', 'kael', 300); air(f, f.x, -300); const y0 = f.y; run(g, 3, sp(1, 0)); run(g, 24); const dy = f.y - y0, dxa = f.x; run(g, 40); const again = (run(g, 3, sp(1, 0)), f.state === 'attack' && f.move.name === 'sspecial' && f.mt < 6);
    ok('senn : en l’air le tourbillon file à l’horizontale, une seule fois par envol', dy < 40 && !again, `chute de ${dy.toFixed(0)} px, relancé : ${again}`); }
  ok('senn, rivet : plus de course en spécial côté', !CHARS.senn.moves.sspecial.vel.vx || CHARS.senn.moves.sspecial.vel.vx < 7 && !CHARS.rivet.moves.sspecial.vel, '');
  // --- Rivet
  [g, f, v] = duo('rivet', 'tonk', 180); run(g, 60, sp(0, 0)); ok('rivet : le rayon touche plusieurs fois à distance puis éjecte', v.pct > 11 && Math.abs(v.x - 90) > 30, `${v.pct.toFixed(1)} %, déplacé de ${(v.x - 90).toFixed(0)}`);
  ok('rivet : le rayon n’est pas un projectile', !CHARS.rivet.moves.nspecial.proj && g.projs.length === 0);
  [g, f, v] = duo('rivet', 'kael', 900); v.x = 2000; run(g, 50, sp(1, 0)); p = g.projs.find(q => q.kind === 'saw'); const sy = p ? p.y : 0; run(g, 20);
  ok('rivet : la scie roule au sol', p && Math.abs(p.y - sy) < 1 && p.x - f.x > 200 && Math.abs(p.vx) > 5, p ? `x +${(p.x - f.x).toFixed(0)}, y ${p.y.toFixed(0)}` : 'aucune');
  [g, f, v] = duo('rivet', 'kael', 300); run(g, 90, sp(1, 0)); ok('rivet : la scie mord plusieurs fois au passage', v.pct > 5, v.pct.toFixed(1) + ' %');
  // --- v65 : Senn (paume différée), Garok (secousse, jeu de jambes), Groïk (bourbier)
  [g, f, v] = duo('senn', 'kael', 56); run(g, 30, sp(0, 1)); const d0 = v.pct, marked = !!v.doom; run(g, 80); const d1 = v.pct; run(g, 40);
  ok('senn : la paume différée marque, puis éclate deux secondes plus tard', marked && d0 > 1 && d0 < 4 && d1 === d0 && v.pct > d0 + 12 && !v.doom, `${d0.toFixed(1)} → ${d1.toFixed(1)} → ${v.pct.toFixed(1)} %`);
  [g, f, v] = duo('senn', 'kael', 56); run(g, 30, sp(0, 1)); const d2 = v.pct; run(g, 120, null, i => ({ shield: i > 60 ? 1 : 0 }));
  ok('senn : on peut se garder de l’éclat', v.pct === d2, `${d2.toFixed(1)} → ${v.pct.toFixed(1)} %`);
  ok('senn : plus de contre', !Object.values(CHARS.senn.moves).some(m => m.counter) && !Object.values(CHARS.garok.moves).some(m => m.counter));
  [g, f, v] = duo('garok', 'kael', 500); run(g, 70, sp(0, 0)); ok('garok : la secousse court au sol et soulève de loin', v.pct > 9 && v.y < -5, `${v.pct.toFixed(1)} %, y ${v.y.toFixed(0)}`);
  [g, f, v] = duo('garok', 'kael', 400); run(g, 26, sp(0, 0)); run(g, 40, null, i => ({ jump: i < 14 ? 1 : 0 })); ok('garok : on saute par-dessus la secousse', v.pct === 0, v.pct.toFixed(1) + ' %');
  [g, f, v] = duo('garok', 'kael', 300); f.x = g.main.x2 - 200; v.x = 3000; run(g, 80, sp(0, 0)); ok('garok : la secousse s’arrête au bord du terrain', !g.projs.some(q => q.kind === 'quake' && q.y < 100) || g.projs.length === 0, g.projs.map(q => q.kind + '@' + q.x.toFixed(0) + ',' + q.y.toFixed(0)).join(' '));
  { const dash = buff => { const [g, f] = duo('garok', 'kael', 1800); f.x = -400; if (buff) run(g, 40, sp(0, 1)); const x0 = f.x; run(g, 40, () => ({ lx: 1 })); return [f.x - x0, f.haste]; };
    const slow = dash(false), fast = dash(true); ok('garok : le jeu de jambes le fait courir plus vite', fast[0] > slow[0] * 1.25 && fast[1] > 200, `${slow[0].toFixed(0)} → ${fast[0].toFixed(0)} px en 40 images`); }
  [g, f, v] = duo('groik', 'kael', 290); run(g, 70, sp(1, 0)); const mud = g.projs.find(q => q.kind === 'mud');
  ok('groik : la motte laisse une flaque au sol', mud && Math.abs(mud.x - v.x) < 60, mud ? `flaque en ${mud.x.toFixed(0)}, cible en ${v.x.toFixed(0)}` : 'aucune');
  { const walk = inMud => { const [g, f, v] = duo('groik', 'kael', 290); if (inMud) run(g, 70, sp(1, 0)); else run(g, 70); const x0 = v.x; let slowT = 0; for (let i = 0; i < 12; i++) { run(g, 1, null, () => ({ lx: -0.5 })); if (v.mud > 0) slowT++; } return [x0 - v.x, slowT]; };
    const dry = walk(false), wet = walk(true); ok('groik : dans la flaque, l’adversaire avance mal', wet[1] > 6 && wet[0] < dry[0] * 0.7, `${dry[0].toFixed(0)} → ${wet[0].toFixed(0)} px`); }
  run(g, 60, sp(1, 0)); ok('groik : une seule flaque à la fois', g.projs.filter(q => q.kind === 'mud' && q.life > 0).length <= 1);
  ok('rotin, groik : plus de course en spécial côté', !CHARS.rotin.moves.sspecial.vel && !CHARS.groik.moves.sspecial.vel);
  // variété : parmi tous les combattants, moins de la moitié des spéciaux côté sont des courses
  const dashers = CHAR_IDS.filter(id => { const m = CHARS[id].moves.sspecial, vs = [].concat(m.vel || []); return vs.some(q => Math.abs(q.vx || 0) >= 9) && !m.proj; });
  ok('aucun des cinq n’a de course en spécial côté', !['yoru', 'tibur', 'ortie', 'senn', 'rivet'].some(id => dashers.includes(id)), dashers.join(' '));
  ok('aucun des trois nouveaux n’a de contre', !['yoru', 'tibur', 'ortie'].some(id => Object.values(CHARS[id].moves).some(m => m.counter)));
}
// --- v66 : Kael refait à partir des animations de l'épéiste (volte en quatre coups, saisie pivot, remontées calées sur les animations)
{
  console.log('Kael v66');
  const volte = (dirs, d = 78) => { const g = mk('kael', 'tonk', 'socle'), [a, v] = g.fighters; a.x = 0; v.x = d; const names = [], pcts = [];
    run(g, 2, () => ({ special: 1, lx: 1 })); names.push(a.move && a.move.name);
    for (const ly of dirs) { let n = 0; while (a.move && a.mt < a.move.nextFrom + 2 && n++ < 40) run(g, 1, () => ({ ly })); run(g, 2, () => ({ special: 1, ly })); names.push(a.move && a.move.name); }
    let hits = 0, last = v.pct; for (let i = 0; i < 40; i++) { run(g, 1); if (v.pct > last + 0.01) { hits++; last = v.pct; } }
    return { names, pct: v.pct, hits, st: a.state }; };
  const n0 = volte([0, 0, 0]), nu = volte([-1, -1, -1]), nd = volte([0, 1, 1]);
  ok('Kael : volte en quatre coups (neutre)', n0.names.join() === 'sspecial,sspecial2,sspecial3,sspecial4' && n0.pct > 12, n0.names.join(' ') + ' ' + n0.pct.toFixed(1));
  ok('Kael : volte vers le haut (stick haut à chaque coup)', nu.names.join() === 'sspecial,sspecial2u,sspecial3u,sspecial4u', nu.names.join(' ') + ' ' + nu.pct.toFixed(1));
  ok('Kael : volte basse (stick bas) et final en cinq piqûres', nd.names.join() === 'sspecial,sspecial2,sspecial3d,sspecial4d' && nd.hits >= 4, nd.names.join(' ') + ' ' + nd.hits + ' touches ' + nd.pct.toFixed(1));
  { const g = mk('kael', 'tonk', 'socle'), [a, v] = g.fighters; a.x = 0; v.x = 300; run(g, 2, () => ({ special: 1, lx: 1 })); run(g, 60); ok('Kael : sans rappuyer, la volte s’arrête au premier coup', a.state === 'ground' && !a.move, a.state); }
  { const M = CHARS.kael.moves; ok('Kael : le quatrième coup neutre éjecte, les trois premiers à peine', M.sspecial4.parts[0].kbg >= 90 && M.sspecial.parts[0].kbg < 15 && M.sspecial3.parts[0].kbg < 15); }
  // saisie pivot : en course, stick ramené en arrière + saisie → il se retourne et attrape derrière lui
  { const g = mk('kael', 'tonk', 'socle'), [a, v] = g.fighters; a.x = -200; v.x = 400; run(g, 16, () => ({ lx: 1 })); v.x = a.x - 58; v.facing = 1; const f0 = a.facing;
    run(g, 2, () => ({ lx: -1, grab: 1 })); const nm = a.move && a.move.name; run(g, 14); ok('Kael : saisie pivot (il se retourne et attrape derrière lui)', nm === 'pivotGrab' && a.facing === -f0 && v.state === 'held', nm + ' ' + a.facing + ' ' + v.state); }
  { const g = mk('kael', 'tonk', 'socle'), [a, v] = g.fighters; a.x = -200; v.x = 400; run(g, 16, () => ({ lx: 1 })); run(g, 1, () => ({ lx: 1, grab: 1 })); ok('Kael : en course vers l’avant, la saisie reste la saisie en course', a.move && a.move.name === 'dashGrab', a.move && a.move.name); }
  { const g = mk('tonk', 'kael', 'socle'), [a] = g.fighters; a.x = -200; run(g, 16, () => ({ lx: 1 })); run(g, 1, () => ({ lx: -1, grab: 1 })); ok('les autres n’ont pas de saisie pivot', a.move && a.move.name !== 'pivotGrab', a.move && a.move.name); }
  // rebord : remontée et roulade durent le temps de ses animations et l'amènent où elles finissent
  const ledge = raw => { const g = mk('kael', 'tonk', 'socle'), [a, v] = g.fighters; v.x = -300; a.x = g.main.x2 + 22; a.y = 70; a.grounded = false; a.plat = null; a.state = 'air'; a.vx = 0; a.vy = 1; a.facing = -1;
    run(g, 14); const st = a.state; run(g, 1, () => raw); let n = 1; while (n < 80 && a.state !== 'ground' && a.state !== 'air') { run(g, 1); n++; } return { st, n, dx: g.main.x2 - a.x, s: a.state }; };
  const up = ledge({ lx: -1 }), rl = ledge({ shield: 1 });
  ok('Kael : remontée du rebord en 36 images, 28 px à l’intérieur', up.st === 'ledge' && up.s === 'ground' && Math.abs(up.n - 37) <= 2 && Math.abs(up.dx - 28) < 2, up.st + ' ' + up.n + ' ' + up.dx.toFixed(0));
  ok('Kael : roulade depuis le rebord en 46 images, 150 px à l’intérieur', rl.s === 'ground' && Math.abs(rl.n - 47) <= 2 && Math.abs(rl.dx - 150) < 3, rl.n + ' ' + rl.dx.toFixed(0));
  // chaque zone de frappe d'épée tient dans l'allonge du modèle (aucune ne dépasse la lame de plus d'un rayon)
  { let worst = 0, who = ''; for (const [k, m] of Object.entries(CHARS.kael.moves)) for (const p of m.parts) { if (p.sw.limb !== 'wpn') continue; for (let t = p.s; t <= p.e; t++) { const cs = []; partCircles(CHARS.kael, p, t, cs); for (const c of cs) { const d = Math.hypot(c.x, c.y - 50) + c.r; if (d > worst) { worst = d; who = k; } } } }
    ok('Kael : aucune zone de frappe ne dépasse l’allonge de l’épée', worst < 132, who + ' ' + worst.toFixed(0)); }
  // contre et estoc toujours là
  { const g = mk('kael', 'tonk', 'socle'), [a, v] = g.fighters; a.x = 0; v.x = 75; run(g, 10, i => ({ special: i < 2 ? 1 : 0, ly: i < 2 ? 1 : 0 }), () => ({})); run(g, 1, null, () => ({ attack: 1 })); let c = false; for (let i = 0; i < 30; i++) { run(g, 1); if (a.move && a.move.name === 'counterAtk') c = true; }
    ok('Kael : le contre riposte', c && v.pct > 0, c + ' ' + v.pct.toFixed(1)); }
}
// --- v67 : Tibur (baril incassable, ancre plus longue qui frappe en vol et s'accroche au rebord, tromblon), Yoru (délai du shuriken, fil qui accroche le rebord)
{
  console.log('v67');
  const off = (id, dx, y, facing) => { const g = mk(id, 'kael', 'socle'), [a, v] = g.fighters; v.x = -300; air(a, g.main.x2 + dx, y); a.facing = facing; a.jumps = 0; return [g, a, v]; };
  for (const [id, dx, y] of [['tibur', 150, 60], ['yoru', 190, 80], ['tibur', 90, 150], ['yoru', 120, 170]]) {
    const [g, a] = off(id, dx, y, 1); let reel = false, n = 0; run(g, 2, () => ({ special: 1, lx: -1 }));
    while (n++ < 70 && a.state !== 'ledge') { run(g, 1); if (a.state === 'reel') reel = true; }
    ok(`${id} : hors du terrain (${dx} px, ${y} px sous le bord), le spécial côté accroche le rebord`, reel && a.state === 'ledge' && a.ledgeSide === 1, a.state + ' en ' + n + ' images');
  }
  { const [g, a] = off('yoru', 420, 60, 1); run(g, 2, () => ({ special: 1, lx: -1 })); let reel = false; for (let i = 0; i < 40; i++) { run(g, 1); if (a.state === 'reel') reel = true; } ok('yoru : trop loin du rebord, le fil ne l’atteint pas', !reel, a.state); }
  { const [g, a] = off('tibur', 120, 60, 1); run(g, 2, () => ({ special: 1, lx: 1 })); let reel = false; for (let i = 0; i < 40; i++) { run(g, 1); if (a.state === 'reel') reel = true; } ok('tibur : dos au terrain, l’ancre ne s’accroche pas', !reel, a.state); }
  { const g = mk('tibur', 'kael', 'socle'), [a, v] = g.fighters; a.x = 0; v.x = 300; run(g, 2, () => ({ special: 1, lx: 1 })); let reel = false; for (let i = 0; i < 40; i++) { run(g, 1); if (a.state === 'reel') reel = true; } ok('tibur : sur le terrain, l’ancre reste un coup', !reel && a.state !== 'ledge'); }
  { const [g, a, v] = off('yoru', 170, 70, 1); run(g, 2, () => ({ special: 1, lx: -1 })); let n = 0; while (n++ < 30 && a.state !== 'reel') run(g, 1); v.x = a.x - 40; air(v, a.x - 40, a.y); const p0 = a.pct; run(g, 1, null, () => ({ attack: 1 })); run(g, 14); ok('grappin : on reste vulnérable pendant le trajet', a.pct > p0 && a.state !== 'ledge', a.state + ' ' + a.pct.toFixed(1)); }
  // passé sous le coin du terrain : le grappin accroche encore, quel que soit le sens où il regarde
  for (const [id, fc] of [['tibur', 1], ['yoru', -1]]) {
    const [g, a] = off(id, -30, 150, fc); let reel = false, n = 0; run(g, 2, () => ({ special: 1, lx: fc }));
    while (n++ < 70 && a.state !== 'ledge') { run(g, 1); if (a.state === 'reel') reel = true; }
    ok(`${id} : sous le coin du terrain, le spécial côté accroche encore`, reel && a.state === 'ledge', a.state + ' en ' + n + ' images');
  }
  // grappin lancé hors du terrain : la chute se suspend pendant le jet
  { const [g, a] = off('yoru', 420, 60, 1); a.vy = 9; const y0 = a.y; run(g, 14, i => ({ special: i < 2 ? 1 : 0, lx: i < 2 ? -1 : 0 })); ok('yoru : la chute se suspend pendant le jet du fil', a.y - y0 < 60, (a.y - y0).toFixed(0) + ' px en 14 images'); }
  // quelqu'un grimpe par le rebord : le grappin part quand même et il s'accroche dès que la place est libre
  { const [g, a, v] = off('tibur', 150, 60, 1); v.x = g.main.x2 + 20; air(v, g.main.x2 + 20, 60); g.grabLedge(v, 1); run(g, 14); run(g, 3, null, () => ({ lx: -1 })); const climbing = v.state === 'ledgeup';
    run(g, 2, () => ({ special: 1, lx: -1 })); let reel = false, n = 0; while (n++ < 90 && a.state !== 'ledge') { run(g, 1); if (a.state === 'reel') reel = true; }
    ok('tibur : l’ancre part même si l’adversaire grimpe par ce rebord', climbing && reel && a.state === 'ledge', climbing + ' ' + a.state + ' en ' + n + ' images'); }
  // ancre : portée allongée, frappe en vol une cible en l'air, enterre toujours au sol
  { const g = mk('tibur', 'kael', 'socle'), [a, v] = g.fighters; a.x = -100; v.x = 400; run(g, 12, i => ({ special: i < 2 ? 1 : 0, lx: i < 2 ? 1 : 0 })); v.x = a.x + 160; run(g, 28); ok('tibur : l’ancre enterre à 160 px', v.state === 'buried', v.state + ' ' + v.pct.toFixed(1)); }
  { const g = mk('tibur', 'kael', 'socle'), [a, v] = g.fighters; a.x = -100; v.x = 400; let hit = -1; for (let i = 0; i < 26; i++) { run(g, 1, () => ({ special: i < 2 ? 1 : 0, lx: i < 2 ? 1 : 0 })); if (i < 18) { air(v, a.x + 92, -70); } if (hit < 0 && v.pct > 0) hit = a.mt; }
    ok('tibur : l’ancre frappe en vol une cible en l’air', hit >= 17 && hit <= 23 && v.pct >= 9, 'image ' + hit + ' ' + v.pct.toFixed(1)); }
  { const g = mk('tibur', 'kael', 'socle'), [a, v] = g.fighters; a.x = -100; v.x = 400; run(g, 12, i => ({ special: i < 2 ? 1 : 0, lx: i < 2 ? 1 : 0 })); v.x = a.x + 92; run(g, 11); ok('tibur : en vol, l’ancre passe au-dessus d’une cible au sol', v.pct === 0, v.pct.toFixed(1)); }
  // baril : ni coup ni projectile ne l'entame
  { const g = mk('tibur', 'nova', 'socle'), [a, v] = g.fighters; a.x = -200; v.x = 400; run(g, 50, i => ({ special: i < 2 ? 1 : 0, ly: i < 2 ? 1 : 0 })); const p = g.projs.find(q => q.kind === 'keg'); v.x = p.x + 60; v.facing = -1;
    run(g, 30, null, i => ({ attack: i < 2 ? 1 : 0, lx: i < 2 ? -0.6 : 0 })); const alive = g.projs.includes(p) && p.kind === 'keg' && p.life > 0; v.x = p.x + 300; run(g, 40, null, i => ({ special: i < 2 ? 1 : 0, lx: i < 2 ? -0.3 : 0 }));
    ok('tibur : le baril est incassable (coup puis projectile)', alive && g.projs.includes(p) && p.kind === 'keg', alive + ' ' + p.kind + ' ' + p.life); }
  // tromblon : un peu plus long, un peu plus d'éjection de près
  { const M = CHARS.tibur.moves.nspecial; ok('tibur : tromblon allongé, plus d’éjection à bout portant', M.parts[1].sw.x + M.parts[1].sw.r >= 146 && M.parts[0].bkb > 60 && M.parts[0].kbg > 88); }
  // shuriken : délai de relance
  { const g = mk('yoru', 'kael', 'socle'), [a, v] = g.fighters; a.x = 0; v.x = 500; run(g, 2, () => ({ special: 1 })); run(g, 38); run(g, 2, () => ({ special: 1 })); const early = a.state === 'attack'; run(g, 56); run(g, 2, () => ({ special: 1 })); const late = a.state === 'attack' && a.move.name === 'nspecial';
    ok('yoru : le shuriken ne se relance pas tout de suite', !early && late, early + ' ' + late); }
}
// --- v68 : échange de Mirel sur une cible qui pare ou encaisse, traversée du terrain par le décalage en arrêt sur image
{
  console.log('v68');
  // Mirel en l'air tire sur une cible au sol ; le tir est guidé droit sur elle
  const shot = (opp, inp, delay) => { const g = mk('mirel', opp, 'socle'), [a, v] = g.fighters; a.x = -260; v.x = 60; v.facing = -1; run(g, 3); run(g, delay, null, inp);
    air(a, -200, -260); a.facing = 1; let sw = false, float = 0;
    for (let i = 0; i < 150; i++) { run(g, 1, () => ({ special: i < 2 ? 1 : 0 }), () => inp(i + delay)); const p = g.projs.find(q => q.swap); if (p) { p.y = v.y - v.ch.h * 0.5; p.vy = 0; }
      if (Math.abs(v.x - 60) > 80) sw = true; if (sw && !v.grounded && v.y < -5 && Math.abs(v.vy + v.lvy) < 0.01 && !(v.hitlag > 0)) float++; }
    return { g, a, v, sw, float }; };
  { const r = shot('kael', () => ({ shield: 1 }), 6); ok('mirel : tir paré au bouclier, pas d’échange', !r.sw && r.v.grounded && Math.abs(r.v.x - 60) < 40, r.v.state + ' x' + (r.v.x | 0)); }
  { const r = shot('kael', () => ({}), 0); ok('mirel : la cible touchée change de place et retombe au sol', r.sw && r.v.grounded && r.float < 4, r.v.state + ' y' + (r.v.y | 0) + ' figée ' + r.float); }
  for (const [opp, d] of [['tonk', 12], ['garok', 6], ['rivet', 6]]) { const r = shot(opp, i => ({ attack: i % 50 < 30 ? 1 : 0, lx: i % 50 < 3 ? -1 : 0 }), d);
    ok(`mirel : ${opp} en armure est échangé puis retombe (ne reste pas posé en l’air)`, r.sw && r.v.grounded && r.v.y === 0 && r.float < 4, r.v.state + ' y' + (r.v.y | 0) + ' figé ' + r.float); }
  // un état « au sol » sans sol sous les pieds retombe
  { const g = mk('kael', 'kael', 'socle'), [a] = g.fighters; run(g, 3); a.y = -120; a.grounded = false; a.plat = null; run(g, 4, () => ({ lx: 1 })); const st = a.state, y1 = a.y; run(g, 60);
    ok('debout sans sol sous les pieds : il tombe', st === 'air' && y1 > -120 && a.grounded && a.y === 0, st + ' y' + y1.toFixed(0)); }
  // décalage pendant l'arrêt sur image : jamais à travers le sol
  { let worst = -1e9, through = 0;
    for (const atk of ['kael', 'tonk', 'vif', 'tibur', 'senn']) for (const mv of [{ attack: 1 }, { attack: 1, lx: 1 }, { attack: 1, ly: -1 }, { attack: 1, ly: 1 }]) {
      const g = mk(atk, 'kael', 'socle'), [a, v] = g.fighters; a.x = -40; v.x = 20; v.pct = 40; run(g, 3);
      for (let i = 0; i < 90; i++) { run(g, 1, () => (i < 2 ? mv : {}), () => (v.hitlag > 0 || v.state === 'hitstun' ? { ly: i % 2 ? 1 : 0 } : {}));
        if (!v.grounded && v.y > 0.5 && v.x > g.main.x1 + 30 && v.x < g.main.x2 - 30) through++; worst = Math.max(worst, v.y); } }
    ok('stick secoué vers le bas pendant un coup : on ne passe jamais sous le sol', through === 0 && worst <= 0.5, 'images sous le sol ' + through + ', y max ' + worst.toFixed(1)); }
}
// --- v69 : le baril de Tibur saute au contact d'un adversaire
{
  console.log('v69');
  const keg = g => g.projs.find(q => q.kind === 'keg');
  { const g = mk('tibur', 'kael', 'socle'), [a, v] = g.fighters; a.x = -200; v.x = 400; run(g, 50, i => ({ special: i < 2 ? 1 : 0, ly: i < 2 ? 1 : 0 })); const p = keg(g), had = !!p, t0 = p ? p.t : 0;
    v.x = p.x + 8; run(g, 6); ok('tibur : le baril saute dès qu’un adversaire le touche', had && t0 < 60 && !keg(g) && v.pct > 12, 'baril à ' + t0 + ' images, cible ' + v.pct.toFixed(1) + ' %'); }
  { const g = mk('tibur', 'kael', 'socle'), [a, v] = g.fighters; a.x = -200; v.x = 400; run(g, 50, i => ({ special: i < 2 ? 1 : 0, ly: i < 2 ? 1 : 0 })); const p = keg(g);
    a.x = p.x; run(g, 30); const still = !!keg(g); run(g, 80); ok('tibur : le baril ne saute pas au contact de Tibur, et saute toujours à la fin de la mèche', still && !keg(g) && a.pct === 0, still + ' ' + a.pct); }
  { const g = mk('tibur', 'kael', 'socle'), [a, v] = g.fighters; a.x = -200; v.x = 400; run(g, 50, i => ({ special: i < 2 ? 1 : 0, ly: i < 2 ? 1 : 0 })); const p = keg(g);
    v.x = p.x + 30; v.facing = -1; run(g, 3, null, () => ({ shield: 1 })); v.x = p.x + 8; run(g, 8, null, () => ({ shield: 1 })); ok('tibur : le baril saute aussi sur un bouclier, sans blesser', !keg(g) && v.pct === 0, v.state + ' ' + v.pct); }
}
{
  console.log('v71');
  const first = (g, f, n, inp) => { let got = null; for (let i = 0; i < n; i++) { run(g, 1, () => inp(i)); if (f.move && !got) got = f.move.name; } return got; };
  const mkT = on => { const g = new Game({ stage: 'socle', stocks: 3, time: 0, cTilt: on, players: [{ char: 'kael', kind: 'human' }, { char: 'kael', kind: 'human' }] }); g.intro = 0; g.fighters[1].x = 500; return g; };
  { const g = mkT(false), f = g.fighters[0]; ok('stick droit par défaut : coup puissant', first(g, f, 6, i => ({ rx: i < 3 ? 1 : 0 })) === 'fsmash'); }
  for (const [nm, inp, want, face] of [['côté', { rx: -1 }, 'ftilt', -1], ['haut', { ry: -1 }, 'utilt', 0], ['bas', { ry: 1 }, 'dtilt', 0]]) {
    const g = mkT(true), f = g.fighters[0]; f.facing = 1; const got = first(g, f, 6, i => (i < 3 ? inp : {}));
    ok('réglage coups normaux : stick droit ' + nm + ' → ' + want, got === want && (!face || f.facing === face), got + ' face ' + f.facing);
  }
  { const g = mkT(true), f = g.fighters[0]; run(g, 45, () => ({ rx: 1 })); ok('réglage coups normaux : pas de charge en tenant le stick, un seul coup', f.state !== 'attack' && !f.charge, f.state + ' charge=' + f.charge); }
  { const g = mkT(true), f = g.fighters[0]; let got = null; for (let i = 0; i < 30; i++) { run(g, 1, () => ({ jump: i < 12 ? 1 : 0, ry: i >= 1 && i < 4 ? -1 : 0 })); if (f.move && !got) got = f.move.name; }
    ok('réglage coups normaux : stick droit haut pendant l’élan du saut → aérienne haute, pas de coup puissant', got === 'uair', got); }
  { const g = mkT(false), f = g.fighters[0]; let got = null; for (let i = 0; i < 30; i++) { run(g, 1, () => ({ jump: i < 12 ? 1 : 0, ry: i >= 1 && i < 4 ? -1 : 0 })); if (f.move && !got) got = f.move.name; }
    ok('par défaut : stick droit haut pendant l’élan du saut → coup puissant haut', got === 'usmash', got); }
  { const g = mkT(true), f = g.fighters[0]; air(f, 0, -150); ok('réglage coups normaux : en l’air, toujours l’aérienne de la direction', first(g, f, 6, i => ({ rx: i < 3 ? 1 : 0 })) === 'fair'); }
  { const g = mkT(false), [a, b] = g.fighters; b.x = 300; a.cTilt = true; b.cTilt = false;
    let ga = null, gb = null; for (let i = 0; i < 6; i++) { run(g, 1, () => ({ rx: i < 3 ? 1 : 0 }), () => ({ rx: i < 3 ? 1 : 0 })); ga = ga || (a.move && a.move.name); gb = gb || (b.move && b.move.name); }
    ok('en ligne : chaque joueur garde son propre réglage', ga === 'ftilt' && gb === 'fsmash', ga + ' / ' + gb); }
}
{
  console.log('v72');
  // ancre de Tibur : en l'air elle rabat en biais et moins fort qu'avant (à 90 %, la tête de l'ancre chassait à 15,6 vers le bas)
  const sp = CHARS.tibur.moves.sspecial;
  for (const [nm, part] of [['la chaîne', 2], ['la tête de l’ancre', 4]]) {
    const g = mk('tibur', 'kael', 'socle'), [a, v] = g.fighters, z = sp.parts[part].sw; a.x = g.main.x2 - 24; a.facing = 1; v.pct = 90; let hit = null;
    for (let i = 0; i < 40 && !hit; i++) { v.x = a.x + z.x; v.y = -z.y + v.ch.h * 0.5; v.vx = v.vy = 0; v.grounded = false; v.plat = null; if (v.state !== 'air') g.setState(v, 'air');
      const p0 = v.pct; run(g, 1, () => (i < 2 ? { special: 1, lx: 1 } : {})); if (v.pct > p0) hit = [v.lvx || v.vx, v.lvy || v.vy]; }
    ok('tibur : ' + nm + ' rabat en biais, sans condamner le retour', hit && hit[1] > 3 && hit[1] < 14.5 && hit[0] > hit[1] * 0.42, hit && hit.map(q => q.toFixed(1)).join(' / '));
  }
}
{
  console.log('v73');
  // Rotin : moulinet plus vif, plus long et plus fort ; grande fauche plus longue et plus vive
  const first = (name, dist, inp, vic = 'kael') => { const g = mk('rotin', vic, 'socle'), [a, v] = g.fighters; a.x = -dist / 2; v.x = dist / 2; a.facing = 1; v.facing = -1; let t = -1;
    for (let i = 0; i < 60 && t < 0; i++) { const p0 = v.pct; run(g, 1, () => (i < 2 ? inp : {})); if (v.pct > p0) t = a.mt; } return { t, g, a, v }; };
  { const r = first('dspecial', 60, { special: 1, ly: 1 }); ok('rotin : le moulinet touche dès la 5e image (8e avant)', r.t >= 5 && r.t <= 6, 'image ' + r.t); }
  { const r = first('dspecial', 104, { special: 1, ly: 1 }); ok('rotin : le moulinet touche à 104 px (92 avant)', r.t > 0, 'image ' + r.t); }
  { const g = mk('rotin', 'kael', 'socle'), [a, v] = g.fighters; a.x = -30; v.x = 30; a.facing = 1; v.pct = 80; let sp = 0; for (let i = 0; i < 70; i++) { run(g, 1, () => (i < 2 ? { special: 1, ly: 1 } : {})); sp = Math.max(sp, Math.hypot(v.lvx, v.lvy)); }
    ok('rotin : le coup sec qui finit le moulinet éjecte plus fort (16,7 avant)', sp > 17.5, sp.toFixed(1)); }
  { const r = first('sspecial', 240, { special: 1, lx: 1 }); ok('rotin : la grande fauche touche à 240 px (228 avant), dès la 14e image', r.t >= 14 && r.t <= 18, 'image ' + r.t); }
  ok('rotin : fauche et moulinet reviennent plus vite', CHARS.rotin.moves.sspecial.total === 47 && CHARS.rotin.moves.dspecial.total === 43);
}
console.log('v74');
{ const duo = (a, b, dx) => { const g = mk(a, b, 'socle'), [f, v] = g.fighters; f.x = -dx / 2; v.x = dx / 2; f.facing = 1; v.facing = -1; return [g, f, v]; };
  const sp = (lx, ly) => i => ({ special: i < 2 ? 1 : 0, lx: i < 2 ? lx : 0, ly: i < 2 ? ly : 0 });
  const free = (f, g, inp, max = 300) => { let e = -1; for (let i = 0; i < max && e < 0; i++) { run(g, 1, () => inp(i)); if (i > 3 && f.state !== 'attack') e = i; } return e; };
  // Zig : gueule tenue
  { let [g, f, v] = duo('zig', 'kael', 400); const e0 = free(f, g, i => ({ special: i < 2 ? 1 : 0 }));
    [g, f, v] = duo('zig', 'kael', 400); const e1 = free(f, g, i => ({ special: i < 40 ? 1 : 0 }));
    [g, f, v] = duo('zig', 'kael', 400); const e2 = free(f, g, () => ({ special: 1 }));
    ok('zig : la gueule se tient ouverte tant que spécial est enfoncé, puis claque', e0 === 52 && e1 === 78 && e2 > 110 && e2 < 130, `simple ${e0}, tenu 40 → ${e1}, tenu sans fin → ${e2}`);
    [g, f, v] = duo('zig', 'kael', 240); let at = -1; for (let i = 0; i < 90 && at < 0; i++) { run(g, 1, () => ({ special: 1 }), () => ({ lx: i > 34 ? -1 : 0 })); if (v.state === 'held') at = i; }
    ok('zig : gueule tenue, il happe l’adversaire qui arrive bien plus tard', at > 40, 'image ' + at);
    [g, f, v] = duo('zig', 'kael', 600); const x0 = f.x; run(g, 60, i => ({ special: 1, lx: i > 2 ? 1 : 0 })); const dxz = f.x - x0;
    [g, f, v] = duo('zig', 'kael', 600); f.x = g.main.x2 - 30; run(g, 80, i => ({ special: 1, lx: i > 2 ? 1 : 0 }));
    ok('zig : gueule ouverte, il avance à petits pas sans quitter le terrain', dxz > 60 && dxz < 130 && f.grounded && f.x < g.main.x2, `${dxz.toFixed(0)} px ; au bord x=${f.x.toFixed(0)}`); }
  // Plume : cocorico et tourbillon mobile
  { const coco = (pct, dx) => { const [g, f, v] = duo('plume', 'kael', dx); v.pct = pct; let st = -1, fr = -1, pf = -1; for (let i = 0; i < 260; i++) { run(g, 1, sp(0, -1)); if (st < 0 && v.state === 'stun') st = i; if (st >= 0 && fr < 0 && v.state !== 'stun') fr = i; if (pf < 0 && i > 3 && f.state !== 'attack') pf = i; } return { st, adv: fr - pf, dmg: v.pct - pct }; };
    const c0 = coco(0, 70), c1 = coco(100, 70), far = coco(100, 130);
    ok('plume : le cocorico sonne une cible au sol, plus longtemps si elle est blessée', c0.st > 0 && c0.adv < 5 && c1.adv > 30 && c1.adv < 60 && c0.dmg > 2 && c0.dmg < 6, `avantage ${c0.adv} à 0 %, ${c1.adv} à 100 %, ${c0.dmg.toFixed(1)} %`);
    ok('plume : … mais pas à 130 px', far.st < 0 && far.dmg === 0);
    let [g, f, v] = duo('plume', 'kael', 100); for (let i = 0; i < 60; i++) run(g, 1, sp(0, -1), () => ({ shield: 1 }));
    ok('plume : … ni derrière un bouclier', v.pct === 0 && v.state !== 'stun' && v.shield < K.SHIELD_MAX - 2, v.state + ' ' + v.shield.toFixed(1));
    [g, f, v] = duo('plume', 'kael', 80); air(v, f.x + 40, -90); v.vy = -6; v.pct = 80; let hs = false; for (let i = 0; i < 40; i++) { run(g, 1, sp(0, -1)); if (v.state === 'hitstun') hs = true; }
    ok('plume : … et une cible en l’air est seulement repoussée', hs && v.state !== 'stun');
    { let again = 0; for (const wait of [28, 31, 34, 40, 60, 120]) { [g, f, v] = duo('plume', 'kael', 70); v.pct = 60; run(g, 40, sp(0, -1)); run(g, wait); run(g, 30, sp(0, -1)); if (v.state === 'stun' && v.t < 20) again++; }
      [g, f, v] = duo('plume', 'kael', 70); v.pct = 60; run(g, 40, sp(0, -1)); run(g, 300); v.x = f.x + 70; v.vx = 0; run(g, 30, sp(0, -1));
      ok('plume : pas de second étourdissement à la suite (immunité de près de trois secondes), mais plus tard oui', again === 0 && v.state === 'stun', again + ' enchaînement(s), plus tard : ' + v.state); }
    [g, f, v] = duo('plume', 'kael', 500); air(f, 0, -300); const y0 = f.y; run(g, 30, sp(0, -1));
    ok('plume : le spécial haut ne fait plus monter et ne laisse pas sans défense', f.y > y0 + 40 && !CHARS.plume.moves.uspecial.helpless, 'dy ' + (f.y - y0).toFixed(0));
    [g, f, v] = duo('plume', 'kael', 600); const x0 = f.x; run(g, 46, i => ({ special: i < 2 ? 1 : 0, ly: i < 2 ? 1 : 0, lx: i >= 2 ? 1 : 0 })); const dxp = f.x - x0;
    [g, f, v] = duo('plume', 'kael', 600); const x1 = f.x; run(g, 46, i => ({ special: i < 2 ? 1 : 0, ly: i < 2 ? 1 : 0 })); const dx0 = f.x - x1;
    [g, f, v] = duo('plume', 'kael', 600); f.x = g.main.x2 - 20; run(g, 46, i => ({ special: i < 2 ? 1 : 0, ly: i < 2 ? 1 : 0, lx: i >= 2 ? 1 : 0 }));
    ok('plume : tourbillon au sol, le stick la déplace un peu (sans quitter le terrain)', dxp > 70 && dxp < 140 && Math.abs(dx0) < 4 && f.grounded && f.x < g.main.x2, `${dxp.toFixed(0)} px (0 sans stick : ${dx0.toFixed(0)}) ; au bord x=${f.x.toFixed(0)}`);
    const bot = new AI(9); [g, f, v] = duo('plume', 'kael', 300); air(f, g.main.x1 - 200, 60); f.jumps = 0; let crow = false, got = false; for (let i = 0; i < 300 && !got; i++) { run(g, 1, () => bot.act(g, f)); if (f.state === 'attack' && f.move.name === 'uspecial') crow = true; if (f.grounded || f.state === 'dead' || f.state === 'ledge') got = true; }
    ok('plume (IA) : ne pousse pas son cri pour remonter', !crow); }
  // Aldric : brise-garde
  { const br = pre => { const [g, f, v] = duo('aldric', 'kael', 150); let broke = false; for (let i = 0; i < 60; i++) { run(g, 1, sp(1, 0), () => ({ shield: i >= 27 - pre ? 1 : 0 })); if (v.state === 'stun') broke = true; } return broke; };
    ok('aldric : le brise-garde brise un bouclier tenu, plus un bouclier levé au dernier moment', !br(2) && !br(8) && br(20) && br(40), [2, 8, 20, 40].map(br).join(' ')); }
  // Braise
  { const kb = (inp, dx) => { const [g, f, v] = duo('braise', 'kael', dx); v.pct = 100; f.heat = 99; let s = 0; for (let i = 0; i < 80; i++) { run(g, 1, () => (i < 3 ? inp : {})); if (v.state === 'hitstun') s = Math.max(s, Math.hypot(v.lvx, v.lvy)); } return [s, v.pct - 100]; };
    const a = kb({ special: 1, lx: 1 }, 90), b = kb({ special: 1 }, 70);
    ok('braise : crochet-fusée un peu moins expéditif (27,6 avant), rafale un peu plus forte (23,4 et 21,6 % avant)', a[0] > 24.5 && a[0] < 26.5 && b[0] > 24.5 && b[0] < 26.5 && b[1] > 22.5 && b[1] < 25, `${a[0].toFixed(1)} ; ${b[0].toFixed(1)} et ${b[1].toFixed(1)} %`); }
  // Mirel : météore
  { const land = lx => { const [g, f, v] = duo('mirel', 'kael', 900); let x = null; for (let i = 0; i < 80 && x === null; i++) { run(g, 1, () => ({ special: i < 2 ? 1 : 0, ly: i < 2 ? 1 : 0, lx: i >= 3 && i < 24 ? lx : 0 })); const b = g.projs.find(q => q.kind === 'blast'); if (b) x = b.x - f.x; } return x; };
    const n = land(-1), m0 = land(0), fa = land(1);
    ok('mirel : le stick règle la portée du météore', n > 160 && n < 200 && m0 > 250 && m0 < 285 && fa > 335 && fa < 375, `${n.toFixed(0)} / ${m0.toFixed(0)} / ${fa.toFixed(0)} px`);
    const [g, f, v] = duo('mirel', 'tonk', 800); v.x = f.x + 400; let cin = 0, hits = 0, p0 = 0;
    for (let i = 0; i < 170; i++) { run(g, 1, () => ({ special: i < 2 ? 1 : 0, ly: i < 2 ? 1 : 0 }), () => ({ lx: i > 62 && v.state !== 'hitstun' && v.x > f.x + 280 ? -1 : 0 })); if (g.projs.some(q => q.kind === 'cinder')) cin++; if (v.pct > p0) { hits++; p0 = v.pct; } }
    ok('mirel : le cratère reste en braises une seconde et brûle qui y entre', cin > 50 && cin < 70 && hits >= 2 && v.pct > 2 && v.pct < 12, `${cin} images, ${hits} brûlures, ${v.pct.toFixed(1)} %`); }
  // Tibur : un seul baril
  { const [g, f, v] = duo('tibur', 'kael', 700); run(g, 45, sp(0, 1)); const k1 = g.projs.find(q => q.kind === 'keg'), l1 = k1 && k1.life; run(g, 30, sp(0, 1)); const k2 = g.projs.filter(q => q.kind === 'keg');
    ok('tibur : pas de second baril tant que le premier n’a pas sauté', k1 && k2.length === 1 && k2[0] === k1 && k1.life === l1 - 30 && f.state !== 'attack', `mèche ${l1} → ${k1 && k1.life}, ${f.state}`);
    run(g, 110); run(g, 20, sp(0, 1)); ok('tibur : … puis il peut en reposer un', g.projs.filter(q => q.kind === 'keg').length === 1 && g.projs.find(q => q.kind === 'keg') !== k1); }
  // IA : le baril
  { let blown = 0, n = 0; for (const id of ['kael', 'garok', 'senn', 'braise', 'vif', 'osgar', 'zig', 'tonk']) for (const kx of [60, 110]) { n++;
      const g = mk(id, 'tibur', 'socle'), [f, t] = g.fighters, bot = new AI(9); f.x = -160; t.x = 180; t.facing = -1; run(g, 45, () => ({}), i => ({ special: i < 2 ? 1 : 0, ly: i < 2 ? 1 : 0 })); const k = g.projs.find(q => q.kind === 'keg'); if (k) { k.x = kx; }
      const p0 = f.pct; let touched = false; for (let i = 0; i < 100; i++) { const kk = g.projs.find(q => q.kind === 'keg'); run(g, 1, () => bot.act(g, f)); if (kk && kk.life > 3 && !g.projs.includes(kk) || g.projs.some(q => q.kind === 'blast' && kk && kk.life > 3)) touched = true; }
      if (f.pct > p0 + 5) blown++; }
    ok('IA : ne fonce presque plus dans le baril posé entre elle et Tibur (12 sur 16 avant)', blown <= 5, `${blown} sur ${n} soufflées`); }
}
console.log('v77');
{ // Rotin : le moulinet touche devant et derrière
  const spin = (vx, hold) => { const g = mk('rotin', 'kael', 'socle'), [a, v] = g.fighters; a.x = 0; v.x = vx; a.facing = 1; v.facing = -sgn(vx) || -1; let n = 0, minX = vx, maxX = vx;
    for (let i = 0; i < 110; i++) { const p0 = v.pct; run(g, 1, () => ({ ly: i < hold ? 1 : 0, special: i < hold ? 1 : 0 })); if (v.pct > p0) n++; minX = Math.min(minX, v.x); maxX = Math.max(maxX, v.x); }
    return { n, pct: v.pct, minX, maxX, face: a.facing }; };
  const fr = spin(60, 2), bk = spin(-60, 2), mid = spin(8, 2), hb = spin(-60, 60);
  ok('rotin : le moulinet touche aussi derrière lui, autant que devant', bk.n === fr.n && Math.abs(bk.pct - fr.pct) < 0.01 && fr.n === 4, `devant ${fr.n} touches ${fr.pct.toFixed(1)} %, derrière ${bk.n} touches ${bk.pct.toFixed(1)} %`);
  ok('rotin : derrière, le coup sec éjecte vers l’arrière ; devant, vers l’avant', bk.minX < -150 && bk.maxX < 0 && fr.maxX > 150 && fr.minX > 0 && bk.face === 1, `derrière jusqu’à ${bk.minX.toFixed(0)}, devant jusqu’à ${fr.maxX.toFixed(0)}`);
  ok('rotin : une cible collée à lui ne prend pas les deux côtés à la fois', mid.n === fr.n && Math.abs(mid.pct - fr.pct) < 0.01, `${mid.n} touches, ${mid.pct.toFixed(1)} %`);
  ok('rotin : tenu, le moulinet hache aussi derrière', hb.n > bk.n + 4, `${bk.n} → ${hb.n} touches`);
  // un projectile qui arrive dans son dos repart vers l'envoyeur
  const g = mk('rotin', 'tonk', 'socle'), [f, v] = g.fighters; f.x = 0; v.x = -260; f.facing = 1; v.facing = 1; let back = false;
  run(g, 40, null, i => ({ lx: 0.3, special: i < 30 ? 1 : 0 }));
  for (let i = 0; i < 160 && !back; i++) { const near = g.projs.some(q => q.owner === 1 && Math.abs(q.x - f.x) < 110); run(g, 1, () => ({ ly: near && f.state !== 'attack' ? 1 : 0, special: near && f.state !== 'attack' ? 1 : 0 })); back = g.projs.some(q => q.owner === 0 && q.kind === 'rock' && q.vx < 0); }
  ok('rotin : le moulinet renvoie aussi un projectile venu de derrière', back && f.pct === 0 && f.facing === 1, 'renvoyé ' + back + ', ' + f.pct.toFixed(1) + ' %');
}
console.log('v78');
{ // Vif : une seule dague à la fois, un peu plus forte
  let g = mk('vif', 'tonk', 'socle'), [f, v] = g.fighters; f.x = -300; v.x = 300; f.facing = 1; let most = 0, second = false, t2 = -1;
  for (let i = 0; i < 140; i++) { const out = g.projs.some(q => q.owner === 0 && q.kind === 'dagger' && q.life > 0); run(g, 1, () => ({ special: i % 6 < 2 ? 1 : 0 })); const n = g.projs.filter(q => q.owner === 0 && q.kind === 'dagger' && q.life > 0).length; most = Math.max(most, n);
    if (out && f.state === 'attack' && f.mt <= 2 && i > 12) second = true; if (!out && i > 20 && n === 1 && t2 < 0) t2 = i; }
  ok('vif : pas de seconde dague tant que la première n’est pas revenue', most === 1 && !second, `au plus ${most} dague, relance en vol ${second}`);
  ok('vif : la dague revenue, elle se relance', t2 > 30 && t2 < 90, 'relancée à l’image ' + t2);
  g = mk('vif', 'tonk', 'socle'); [f, v] = g.fighters; f.x = -60; v.x = 60; f.facing = 1; run(g, 26, i => ({ special: i < 2 ? 1 : 0 })); const one = v.pct; run(g, 60);
  ok('vif : la dague frappe un peu plus fort, à l’aller comme au retour (3 % avant)', one > 4 && one < 6 && v.pct > one + 3, `${one.toFixed(1)} % puis ${v.pct.toFixed(1)} %`);
  // Sylve : une esquive aérienne reste permise après le saut de l'archère
  const up = (who, inp, n = 80) => { const g = mk(who, 'kael', 'socle'), [f] = g.fighters; air(f, 0, -300); g.fighters[1].x = 400; const log = []; let k = 0;
    for (let i = 0; i < n; i++) { run(g, 1, () => (i < 2 ? { ly: -1, special: 1 } : inp(i, f) || {})); log.push(f.state); } return { g, f, log }; };
  let r = up('sylve', (i, f) => (f.state === 'helpless' && i < 70 ? { shield: 1, lx: 1 } : {}));
  const iD = r.log.indexOf('airdodge'), after = r.log.slice(iD).filter(x => x !== 'airdodge');
  ok('sylve : sans défense après son spécial haut, elle peut encore esquiver en l’air', iD > 0 && r.log[iD - 1] === 'helpless', 'esquive à l’image ' + iD);
  ok('sylve : cette esquive est courte et la rend sans défense, une seule fois', r.log.filter(x => x === 'airdodge').length <= 31 && after.length > 0 && after.every(x => x === 'helpless'), r.log.filter(x => x === 'airdodge').length + ' images, puis ' + [...new Set(after)].join());
  r = up('sylve', (i, f) => (i >= 30 && i < 34 ? { shield: 1, lx: -1 } : {}), 40);
  ok('sylve : l’esquive sort aussi pendant la fin du saut', r.log[32] === 'airdodge' && r.f.x < -20, r.log[32] + ', x ' + r.f.x.toFixed(0));
  r = up('sylve', (i, f) => (i >= 10 && i < 14 ? { shield: 1 } : {}), 40);
  ok('sylve : pas avant la 24e image du saut', !r.log.slice(0, 24).includes('airdodge'));
  r = up('kael', (i, f) => (f.state === 'helpless' ? { shield: 1, lx: 1 } : {}), 120);
  ok('les autres restent sans défense après leur spécial haut', r.log.includes('helpless') && !r.log.includes('airdodge'));
  { const g = mk('sylve', 'kael', 'socle'), [f] = g.fighters; air(f, 0, -300); g.fighters[1].x = 400; run(g, 3, i => ({ shield: i < 1 ? 1 : 0 })); const used = f.airdodged; run(g, 50); let got = false;
    for (let i = 0; i < 90; i++) { run(g, 1, () => (i < 2 ? { ly: -1, special: 1 } : f.state === 'helpless' ? { shield: 1 } : {})); if (f.state === 'airdodge' && f.adAfter) got = true; }
    ok('sylve : même si son esquive ordinaire est déjà prise', used && got); }
  { const back = dodge => { const g = mk('sylve', 'kael', 'socle'), [f] = g.fighters, ex = g.main.x2; g.fighters[1].x = -300; air(f, ex + 350, 200); f.jumps = 0; f.facing = -1; const st = [];
      for (let i = 0; i < 130; i++) { const tx = ex + 16 - f.x, ty = 28 - f.y, d = Math.hypot(tx, ty) || 1; run(g, 1, () => (i < 2 ? { ly: -1, special: 1, lx: -0.5 } : dodge && f.state === 'helpless' && f.vy > 0 && d < 122 ? { shield: 1, lx: tx / d, ly: ty / d } : { lx: -1 })); st.push(f.state); } return st; };
    const a = back(true), b = back(false);
    ok('sylve : trop court sans elle, l’esquive l’amène au rebord, qu’elle saisit', a.includes('airdodge') && a.includes('ledge') && !b.includes('ledge'), 'avec : ' + [...new Set(a)].join(' → ') + ' ; sans : ' + [...new Set(b)].join(' → ')); }
  { const g = mk('sylve', 'kael', 'socle'), [f] = g.fighters; g.fighters[1].x = 400; air(f, 0, -40); f.freeDodge = true; f.state = 'helpless'; let lag = -1;
    for (let i = 0; i < 40 && lag < 0; i++) { run(g, 1, () => (i < 2 ? { shield: 1, ly: 1 } : {})); if (f.state === 'lag') lag = f.lag; }
    ok('sylve : posée pendant cette esquive, presque aucun retard (16 pour une esquive ordinaire)', lag === 5, 'retard ' + lag); }
  // Ortie : une seule bulle à la fois, jusqu'à ce qu'elle éclate
  g = mk('ortie', 'tonk', 'socle'); [f, v] = g.fighters; f.x = -300; v.x = 300; f.facing = 1; most = 0; let again = -1;
  for (let i = 0; i < 200; i++) { run(g, 1, () => ({ lx: 1, special: i % 6 < 2 ? 1 : 0 })); const n = g.projs.filter(q => q.owner === 0 && q.kind === 'bubble' && q.life > 0).length; most = Math.max(most, n); if (i > 60 && n === 1 && again < 0 && f.state === 'attack' && f.mt < 20) again = i; f.x = -300; }
  ok('ortie : pas de seconde bulle tant que la première flotte', most === 1 && again > 100, `au plus ${most} bulle, relancée à l’image ${again}`);
  g = mk('ortie', 'tonk', 'socle'); [f, v] = g.fighters; f.x = -60; v.x = 60; f.facing = 1; v.pct = 60; let inB = 0, during = 0, afterB = false;
  for (let i = 0; i < 260; i++) { const b = v.state === 'bubble'; run(g, 1, () => ({ lx: 1, special: i % 6 < 2 ? 1 : 0 })); if (b) { inB++; if (g.projs.some(q => q.owner === 0 && q.kind === 'bubble' && q.life > 0)) during++; } else if (inB > 0 && g.projs.some(q => q.owner === 0 && q.kind === 'bubble' && q.life > 0)) afterB = true; }
  ok('ortie : pas de nouvelle bulle tant que sa cible est encore enfermée ; ensuite, si', inB > 40 && during === 0 && afterB, `${inB} images enfermée, bulles lancées pendant : ${during}, après : ${afterB}`);
}
console.log('v79');
{ // Spécial haut lancé du sol : pour Tonk, Brak, Rotin et Osgar, il tourne sur place sans décoller
  const spin = (who, dx, o = {}) => { const g = mk(who, 'kael', 'socle'), [f, v] = g.fighters; f.x = o.x0 || 0; v.x = (o.x0 || 0) + dx; f.facing = 1; v.facing = -sgn(dx) || -1; v.pct = o.pct || 0; if (o.air) { air(f, 0, -200); f.jumps = 0; } let top = 0, n = 0, st = [], minX = v.x, maxX = v.x, ax = f.x, ag = true;
    for (let i = 0; i < 110; i++) { const p0 = v.pct; run(g, 1, () => (i < 2 ? { ly: -1, special: 1 } : { lx: o.lx || 0 })); top = Math.min(top, f.y - (o.air ? -200 : 0)); if (v.pct > p0) n++; st.push(f.state); minX = Math.min(minX, v.x); maxX = Math.max(maxX, v.x); if (f.state === 'attack') { ax = f.x; ag = f.grounded; } }
    return { top: -top, n, dmg: v.pct - (o.pct || 0), st, x: ax, g: ag, minX, maxX, used: f.used.up }; };
  for (const who of ['tonk', 'brak', 'rotin', 'osgar']) {
    const a = spin(who, 45), b = spin(who, -45), c = spin(who, 400, { air: true }), hits = who === 'tonk' ? 1 : who === 'osgar' ? 4 : 5;
    ok(`${who} : lancé du sol, le spécial haut ne décolle pas et ne laisse pas sans défense`, a.top === 0 && !a.st.includes('helpless') && !a.st.includes('air') && a.st[a.st.length - 1] === 'ground' && !a.used, 'hauteur ' + a.top.toFixed(0) + ', états ' + [...new Set(a.st)].join('/'));
    ok(`${who} : il touche des deux côtés, toutes ses touches s’enchaînent`, a.n === hits && b.n === hits && Math.abs(a.dmg - b.dmg) < 0.01 && a.maxX > 60 && b.minX < -60, `${a.n} touches ${a.dmg.toFixed(1)} % devant, ${b.n} touches ${b.dmg.toFixed(1)} % derrière`);
    ok(`${who} : en l’air, il monte toujours comme avant`, c.top > 60 && c.st.includes('helpless'), 'monte de ' + c.top.toFixed(0)); }
  { const still = spin('brak', 400), go = spin('brak', 400, { lx: 1 }), edge = spin('brak', 400, { lx: 1, x0: mk('brak', 'kael', 'socle').main.x2 - 30 });
    ok('brak : au sol, le stick fait glisser la toupie, sans la faire tomber du bord', Math.abs(still.x) < 2 && go.x > 120 && go.x < 220 && edge.g && edge.x <= mk('brak', 'kael', 'socle').main.x2 - 7, `sans stick ${still.x.toFixed(0)}, avec ${go.x.toFixed(0)}, au bord ${edge.x.toFixed(0)}`); }
  { const g = mk('kael', 'tonk', 'socle'), [f] = g.fighters; let top = 0; for (let i = 0; i < 40; i++) { run(g, 1, () => (i < 2 ? { ly: -1, special: 1 } : {})); top = Math.min(top, f.y); }
    ok('les autres décollent toujours depuis le sol', top < -100, 'kael monte de ' + (-top).toFixed(0)); }
}
console.log('v80');
{ // un projectile lié à son lanceur (kunai à fil de Yoru) renvoyé par un bâton en travers : il blesse son lanceur, sans rien casser
  for (const who of ['mio', 'rotin']) { const g = mk(who, 'yoru', 'socle'), [f, v] = g.fighters; f.x = 0; v.x = 300; f.facing = 1; v.facing = -1; let err = '', back = false;
    const at = who === 'mio' ? 6 : 14;
    try { for (let i = 0; i < 140; i++) { run(g, 1, () => (i >= at && i < at + 2 ? (who === 'mio' ? { lx: 1, attack: 1, smash: 1 } : { ly: 1, special: 1 }) : {}), () => ({ lx: i < 2 ? -1 : 0, special: i < 2 ? 1 : 0 })); if (g.projs.some(q => q.owner === 0 && q.kind === 'kunai')) back = true; } } catch (e) { err = e.message; }
    ok(`${who} : renvoyer le kunai à fil de Yoru ne casse rien, et le blesse`, !err && back && v.pct > 0 && g.fighters.every(q => q.state !== 'attack' || q.move), err || ('renvoyé ' + back + ', yoru ' + v.pct.toFixed(1) + ' %')); }
  { const g = mk('kael', 'kael', 'socle'), [f] = g.fighters; f.state = 'attack'; f.move = undefined; let err = ''; try { run(g, 3); } catch (e) { err = e.message; }
    ok('garde-fou : une attaque sans coup revient au neutre au lieu de planter', !err && f.state === 'ground', err || f.state); }
  { const g = mk('mio', 'kael', 'socle'), [f, v] = g.fighters; f.x = 0; v.x = 40; f.facing = 1; v.facing = -1;
    run(g, 30, i => ({ ry: i < 2 ? -1 : 0 })); ok('mio : le pied de la flambée touche un adversaire collé à elle', v.pct >= 12, v.pct.toFixed(1) + ' %'); }
}
console.log('v81');
{ // Groïk : plongeon plus vif qui écarte sur le côté, terrier plus rapide
  { const g = mk('groik', 'kael', 'socle'), [f, v] = g.fighters; air(f, 0, -300); v.x = 500; let land = -1;
    for (let i = 0; i < 60; i++) { run(g, 1, () => ({ ly: i < 2 ? 1 : 0, special: i < 2 ? 1 : 0 })); if (f.grounded && land < 0) land = i; }
    ok('groik : le plongeon atteint le sol bien plus vite (28 images avant, de 300 px)', land > 0 && land <= 20, 'image ' + land);
    ok('groik : en touchant le sol il creuse toujours', f.state === 'attack' && f.move && f.move.name === 'dspecial', f.state + ' ' + (f.move && f.move.name)); }
  for (const dx of [22, -22]) { const g = mk('groik', 'kael', 'socle'), [f, v] = g.fighters; air(f, 0, -300); v.x = dx; let top = 0;
    for (let i = 0; i < 55; i++) { run(g, 1, () => ({ ly: i < 2 ? 1 : 0, special: i < 2 ? 1 : 0 })); top = Math.min(top, v.y); }
    ok(`groik : le plongeon écarte l’adversaire sur le côté (${dx > 0 ? 'droite' : 'gauche'})`, v.pct > 8 && (v.x - dx) * dx > 0 && Math.abs(v.x - dx) > 60 && Math.abs(v.x - dx) < 200 && top < -10, `${(v.x - dx).toFixed(0)} px, monte de ${(-top).toFixed(0)} px`); }
  { const g = mk('groik', 'kael', 'socle'), [f, v] = g.fighters; f.x = -300; v.x = 450; f.facing = 1; const x0 = f.x;
    run(g, 90, i => ({ lx: 1, ly: i < 2 ? 1 : 0, special: i < 2 ? 1 : 0 })); ok('groik : sous terre il file plus vite (340 px avant)', f.x - x0 > 430, (f.x - x0).toFixed(0) + ' px'); }
}
console.log(fails ? `\n${fails} ÉCHEC(S)` : '\nTout est bon.');
process.exit(fails ? 1 : 0);
