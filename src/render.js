'use strict';
// ============================================================
//  ÉCLATS — rendu (canvas 2D) : décors, combattants, effets, interface
// ============================================================
const FONT = 'system-ui, -apple-system, "Avenir Next", "Segoe UI", Roboto, sans-serif';
const SLOT_COLORS = ['#ff5a5f', '#4da3ff', '#ffd23f', '#5fd38d'];
const View = { W: 0, H: 0, dpr: 1, cam: { x: 0, y: -160, z: 0.5 }, shake: 0, parts: [], inset: { l: 0, r: 0, t: 0, b: 0 }, decoCache: {}, debug: false, fin: null, lit: true, light: null };
const LIGHTS = { peaks: { col: '#ffc9a3', dir: 1 }, forest: { col: '#fff3b0', dir: -1 }, moons: { col: '#e9d5ff', dir: -1 }, stars: { col: '#ffcf70', dir: 1 }, crystals: { col: '#a5f3fc', dir: 1 } };

function colorsOf(f) { const L = f.ch.look, n = +f.alt || 0; return n ? Object.assign({}, L, L.skins[(n - 1) % L.skins.length]) : L; }
function font(px, w) { return `${w || 800} ${Math.round(px)}px ${FONT}`; }
function seeded(seed) { let s = seed >>> 0; return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296); }
function rr(ctx, x, y, w, h, r) {
  ctx.beginPath(); ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
}
function pctColor(p) {
  const stops = [[0, [255, 255, 255]], [40, [255, 236, 150]], [80, [255, 160, 60]], [120, [240, 60, 50]], [180, [150, 20, 40]]];
  for (let i = 1; i < stops.length; i++) {
    if (p <= stops[i][0]) {
      const a = stops[i - 1], b = stops[i], t = (p - a[0]) / (b[0] - a[0]);
      return `rgb(${a[1].map((v, k) => Math.round(lerp(v, b[1][k], t))).join(',')})`;
    }
  }
  return 'rgb(150,20,40)';
}

// ------------------------------------------------ caméra
function updateCamera(g, snap) {
  const b = g.stage.blast, V = View;
  // cadrage rapproché (par défaut) : moins de vide autour des combattants, pour qu'ils soient plus grands à l'écran ; « large » garde l'ancien cadre
  const T = !V.wide, px = T ? 125 : 170, pt = T ? 95 : 135, pb = T ? 75 : 105;
  let x1 = T ? -250 : -290, x2 = -x1, y1 = T ? -165 : -200, y2 = T ? 40 : 50;
  for (const f of g.fighters) {
    if (f.state === 'dead') continue;
    x1 = Math.min(x1, f.x - px); x2 = Math.max(x2, f.x + px);
    y1 = Math.min(y1, f.y - f.ch.h - pt); y2 = Math.max(y2, f.y + pb);
  }
  x1 = Math.max(x1, b.l + 120); x2 = Math.min(x2, b.r - 120); y1 = Math.max(y1, b.t + 120); y2 = Math.min(y2, b.b - 60);
  const hudPad = T ? 54 * clamp(V.H / 400, 0.8, 1.5) : 78;
  let z = Math.min(V.W / (x2 - x1), (V.H - hudPad) / (y2 - y1));
  z = Math.min(z, V.H / (T ? 335 : 395));
  const tx = (x1 + x2) / 2, ty = (y1 + y2) / 2 + hudPad / 2 / z;
  const c = V.cam; let k = snap ? 1 : 0.09, fx = tx, fy = ty, fz = z;
  if (V.fin && !snap) { const q = V.fin; fx = q.x; fy = q.y - 10; fz = Math.max(z, V.H / (q.last ? 330 : 420)); k = 0.3; }
  else if (V.slowF && !snap) { const q = V.slowF; fx = clamp(q.x, b.l + 200, b.r - 200); fy = clamp(q.y - q.ch.h * 0.5, b.t + 160, b.b - 120); fz = Math.max(z, V.H / 400); k = 0.2; }   // ralenti : la caméra suit celui qui s'envole
  c.x += (fx - c.x) * k; c.y += (fy - c.y) * k; c.z += (fz - c.z) * k;
}

// ------------------------------------------------ particules
function addPart(p) { if (View.parts.length < 400) View.parts.push(p); }
// ------------------------------------------------ répliques : chaque personnage parle selon son caractère
const SAID = new WeakMap();
function say(g, f, lines, delay, life) {
  const p = f && f.ch.perso; if (!p || !lines) return;
  const txt = Array.isArray(lines) ? lines[Math.floor(rnd(lines.length)) % lines.length] : lines;
  View.says = (View.says || []).filter(s => s.g === g && s.id !== f.id);
  View.says.push({ g, id: f.id, txt, at: g.frame + (delay || 0), end: g.frame + (delay || 0) + (life || 110) });
}
function speechTriggers(g) {
  let st = SAID.get(g); if (!st) { st = { intro: false, win: false }; SAID.set(g, st); View.says = []; }
  if (!st.intro && g.intro > 0) { st.intro = true; g.fighters.forEach((f, i) => say(g, f, f.ch.perso && f.ch.perso.intro, 12 + i * 55, 95)); }
  if (!st.win && g.over && g.winner >= 0) { st.win = true; const w = g.fighters[g.winner]; say(g, w, w.ch.perso && w.ch.perso.win, 40, 200); }
}
function drawSpeech(ctx, g) {
  const V = View, c = V.cam; if (!V.says) return;
  V.says = V.says.filter(s => s.g === g && g.frame < s.end);
  for (const s of V.says) {
    const f = g.fighters[s.id]; if (g.frame < s.at || f.state === 'dead') continue;
    const age = g.frame - s.at, left = s.end - g.frame, k = Math.min(1, age / 7) * Math.min(1, left / 8), pop = 1 + 0.25 * Math.max(0, 1 - age / 7);
    const sx = (f.x - c.x) * c.z + V.W / 2, sy = (f.y - f.ch.h - 62 - (f.ch.look.kind === 'mage' ? 20 : 0) - c.y) * c.z + V.H / 2, px = 11.5;
    ctx.save(); ctx.font = font(px, 800);
    const tw = ctx.measureText(s.txt).width, bw = tw + 18, bh = px + 13, bx = clamp(sx, bw / 2 + 6 + V.inset.l, V.W - bw / 2 - 6 - V.inset.r), by = Math.max(V.inset.t + bh + 4, sy - 8);
    ctx.globalAlpha = k; ctx.translate(bx, by); ctx.scale(pop, pop);
    ctx.fillStyle = '#ffffff'; ctx.strokeStyle = '#10121a'; ctx.lineWidth = 2.5; ctx.lineJoin = 'round';
    const tx = clamp(sx - bx, -bw / 2 + 12, bw / 2 - 12);
    ctx.beginPath(); ctx.moveTo(tx - 6, -1); ctx.lineTo(tx + (sx - bx - tx) * 0.2, 11); ctx.lineTo(tx + 6, -1); ctx.closePath(); ctx.stroke(); 
    rr(ctx, -bw / 2, -bh, bw, bh, 9); ctx.stroke(); ctx.fill();
    ctx.beginPath(); ctx.moveTo(tx - 6, -1.5); ctx.lineTo(tx + (sx - bx - tx) * 0.2, 11); ctx.lineTo(tx + 6, -1.5); ctx.closePath(); ctx.fill();
    ctx.fillStyle = SLOT_COLORS[f.id % 4]; rr(ctx, -bw / 2 + 3, -bh + 3, 4, bh - 6, 2); ctx.fill();
    ctx.fillStyle = '#10121a'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(s.txt, 2, -bh / 2 + 0.5);
    ctx.restore();
  }
}

function consumeEvents(g, snd) {
  speechTriggers(g);
  for (const e of g.events) {
    if (snd) snd.e = e;
    switch (e.type) {
      case 'hit': {
        const k = e.a || 20, n = Math.min(22, 5 + Math.floor(k / 9));
        for (let i = 0; i < n; i++) {
          const a = rnd(TAU), sp = rnd(2, 5 + k / 10);
          addPart({ kind: 'spark', x: e.x, y: e.y, vx: Math.cos(a) * sp + (e.b || 0) * k / 30, vy: Math.sin(a) * sp, life: rnd(10, 22), max: 22, col: k > 110 ? '#ff7a59' : '#fff3b0', size: rnd(2, 5) });
        }
        addPart({ kind: 'ring', x: e.x, y: e.y, life: 14, max: 14, col: '#ffffff', size: 18 + k / 3 });
        addPart({ kind: 'star', x: e.x, y: e.y, life: 8, max: 8, col: '#ffffff', size: 22 + k / 2.2, rot: rnd(TAU) });
        hitElement(e, k);
        if (k > 100 && rnd() < 0.4) { const vf = g.fighters.find(q => q.state === 'hitstun' && q.lastHitT === g.frame); if (vf && !g.over) say(g, vf, vf.ch.perso && vf.ch.perso.ouch, 10, 70); }
        if (k > 55) View.shake = Math.max(View.shake, Math.min(16, k / 11));
        snd && snd.play('hit', k);
        break;
      }
      case 'ko': {
        const f = g.fighters[e.a], col = colorsOf(f).main, cx = 0, cy = -150;
        { const kl = f.koBy >= 0 ? g.fighters[f.koBy] : null; if (kl && kl.state !== 'dead' && !g.over && rnd() < 0.8) say(g, kl, kl.ch.perso && kl.ch.perso.ko, 26, 100); }
        const ang = Math.atan2(cy - e.y, cx - e.x);
        for (let i = 0; i < 46; i++) {
          const a = ang + rnd(-0.5, 0.5), sp = rnd(6, 34);
          addPart({ kind: 'spark', x: e.x, y: e.y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, life: rnd(20, 48), max: 48, col: i % 3 ? col : '#ffffff', size: rnd(4, 12) });
        }
        addPart({ kind: 'beam', x: e.x, y: e.y, rot: ang, life: 30, max: 30, col, size: 1 });
        View.shake = 20;
        snd && snd.play('ko');
        break;
      }
      case 'jump': for (let i = 0; i < 5; i++) addPart({ kind: 'dust', x: e.x + rnd(-14, 14), y: e.y, vx: rnd(-1.5, 1.5), vy: rnd(-0.5, 0.6), life: 16, max: 16, col: '#ffffff', size: rnd(5, 10) }); snd && snd.play('jump', e.a); break;
      case 'land': for (let i = 0; i < 4; i++) addPart({ kind: 'dust', x: e.x + rnd(-16, 16), y: e.y, vx: rnd(-2, 2), vy: rnd(-0.8, 0), life: 14, max: 14, col: '#ffffff', size: rnd(4, 9) }); snd && snd.play('land'); break;
      case 'bounce': addPart({ kind: 'ring', x: e.x, y: e.y, life: 12, max: 12, col: '#ffffff', size: 40 }); snd && snd.play('bounce'); break;
      case 'shield': addPart({ kind: 'ring', x: e.x, y: e.y, life: 12, max: 12, col: '#9be7ff', size: 34 }); snd && snd.play('shield'); break;
      case 'break':
        for (let i = 0; i < 24; i++) { const a = rnd(TAU), sp = rnd(3, 11); addPart({ kind: 'spark', x: e.x, y: e.y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, life: rnd(18, 34), max: 34, col: '#9be7ff', size: rnd(4, 9) }); }
        View.shake = 12; snd && snd.play('break'); break;
      case 'counter': addPart({ kind: 'ring', x: e.x, y: e.y, life: 18, max: 18, col: '#fbbf24', size: 90 }); addPart({ kind: 'star', x: e.x, y: e.y, life: 12, max: 12, col: '#fbbf24', size: 80, rot: 0.4 }); snd && snd.play('shield'); break;
      case 'chew': for (let i = 0; i < 5; i++) { const a = rnd(TAU), sp = rnd(2, 5); addPart({ kind: 'spark', x: e.x, y: e.y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 1, life: rnd(8, 14), max: 14, col: i % 2 ? '#ffffff' : '#fde68a', size: rnd(3, 6) }); } View.shake = Math.max(View.shake, 3); snd && snd.play('chew'); break;
      case 'spit': addPart({ kind: 'ring', x: e.x, y: e.y, life: 12, max: 12, col: '#ffffff', size: 46 }); for (let i = 0; i < 7; i++) addPart({ kind: 'dust', x: e.x, y: e.y + rnd(-10, 10), vx: (e.a || 0) * rnd(2, 6), vy: rnd(-2, 1), life: 16, max: 16, col: '#e0f2fe', size: rnd(3, 7) }); snd && snd.play('spit'); break;
      case 'grab': addPart({ kind: 'ring', x: e.x, y: e.y, life: 10, max: 10, col: '#ffffff', size: 30 }); snd && snd.play('grab'); break;
      case 'shoot': snd && snd.play('shoot'); break;
      case 'ledge': addPart({ kind: 'ring', x: e.x, y: e.y, life: 10, max: 10, col: '#ffffff', size: 22 }); snd && snd.play('ledge'); break;
      case 'dash': for (let i = 0; i < 4; i++) addPart({ kind: 'dust', x: e.x - (e.a || 0) * rnd(4, 20), y: e.y, vx: -(e.a || 0) * rnd(0.6, 2.6), vy: rnd(-0.7, 0), life: 15, max: 15, col: '#ffffff', size: rnd(4, 9) }); snd && snd.play('dash'); break;
      case 'ff': addPart({ kind: 'star', x: e.x, y: e.y, life: 9, max: 9, col: '#ffffff', size: 20, rot: 0.39 }); snd && snd.play('ff'); break;
      case 'tech': addPart({ kind: 'ring', x: e.x, y: e.y, life: 12, max: 12, col: '#8cf5b0', size: 36 }); addPart({ kind: 'star', x: e.x, y: e.y, life: 10, max: 10, col: '#8cf5b0', size: 30, rot: 0.2 }); snd && snd.play('tech'); break;
      case 'parry': addPart({ kind: 'ring', x: e.x, y: e.y, life: 20, max: 20, col: '#ffffff', size: 80 }); addPart({ kind: 'star', x: e.x, y: e.y, life: 14, max: 14, col: '#9be7ff', size: 90, rot: 0.4 }); View.shake = Math.max(View.shake, 6); snd && snd.play('parry'); break;
      case 'foot':
        addPart({ kind: 'ring', x: e.x, y: e.y, life: 12, max: 12, col: '#ffffff', size: 30 }); addPart({ kind: 'star', x: e.x, y: e.y, life: 9, max: 9, col: '#ffe066', size: 34, rot: 0.39 });
        for (let i = 0; i < 6; i++) addPart({ kind: 'dust', x: e.x + rnd(-16, 16), y: e.y + 6, vx: rnd(-2.5, 2.5), vy: rnd(0.5, 2), life: 14, max: 14, col: '#ffffff', size: rnd(4, 8) });
        snd && snd.play('foot'); break;
      case 'clank': {
        const k = e.a || 8;
        for (let i = 0; i < 14; i++) { const a = rnd(TAU), sp = rnd(3, 9); addPart({ kind: 'spark', x: e.x, y: e.y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, life: rnd(8, 18), max: 18, col: i % 2 ? '#ffffff' : '#ffe066', size: rnd(2, 4.5) }); }
        addPart({ kind: 'ring', x: e.x, y: e.y, life: 14, max: 14, col: '#ffe066', size: 26 + k }); addPart({ kind: 'star', x: e.x, y: e.y, life: 10, max: 10, col: '#ffffff', size: 46 + k, rot: rnd(TAU) });
        addPart({ kind: 'slash', x: e.x, y: e.y, rot: rnd(TAU), life: 8, max: 8, col: '#ffffff', size: 70 });
        View.shake = Math.max(View.shake, 5); snd && snd.play('clank'); break;
      }
      case 'guard': {                                   // bouclier d'Osgar : le projectile s'écrase dessus
        for (let i = 0; i < 10; i++) { const a = rnd(-1.1, 1.1) + ((e.a || 1) > 0 ? 0 : Math.PI), sp = rnd(3, 8); addPart({ kind: 'spark', x: e.x, y: e.y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, life: rnd(8, 16), max: 16, col: i % 2 ? '#ffffff' : '#fde68a', size: rnd(2, 4.5) }); }
        addPart({ kind: 'ring', x: e.x, y: e.y, life: 12, max: 12, col: '#fde68a', size: 34 }); addPart({ kind: 'star', x: e.x, y: e.y, life: 8, max: 8, col: '#ffffff', size: 40, rot: rnd(TAU) });
        View.shake = Math.max(View.shake, 3); snd && snd.play('clank'); break;
      }
      case 'curse': {                                   // malédiction : volutes violettes ; a = 3 à la pose, 1 à chaque brûlure
        const n = (e.a || 1) > 1 ? 10 : 4;
        for (let i = 0; i < n; i++) addPart({ kind: 'flame', x: e.x + rnd(-20, 20), y: e.y + rnd(-22, 26), vx: rnd(-0.5, 0.5), vy: rnd(-1.4, -0.3), life: rnd(14, 24), max: 24, col: i % 2 ? '#c084fc' : '#86efac', size: rnd(3, 6.5) });
        if (n > 4) { addPart({ kind: 'ring', x: e.x, y: e.y, life: 16, max: 16, col: '#c084fc', size: 46 }); snd && snd.play('curse'); } else snd && snd.play('tickc');
        break;
      }
      case 'leech': {                                   // vol de vie : des gouttes vertes reviennent vers Zig
        const n = clamp(Math.round((e.a || 1) * 1.5), 3, 9);
        for (let i = 0; i < n; i++) addPart({ kind: 'sparkle', x: e.x + rnd(-18, 18), y: e.y + rnd(-26, 20), vy: rnd(-1.6, -0.6), life: rnd(14, 24), max: 24, col: i % 2 ? '#86efac' : '#bbf7d0', size: rnd(5, 9), rot: rnd(TAU) });
        if ((e.a || 0) >= 3) addPart({ kind: 'ring', x: e.x, y: e.y, life: 12, max: 12, col: '#86efac', size: 36 });
        snd && snd.play('leech'); break;
      }
      case 'backstab': {                                // coup dans le dos : entaille violette en croix
        addPart({ kind: 'slash', x: e.x, y: e.y, rot: 0.7, life: 12, max: 12, col: '#e879f9', size: 110 }); addPart({ kind: 'slash', x: e.x, y: e.y, rot: -0.7, life: 12, max: 12, col: '#ffffff', size: 90 });
        addPart({ kind: 'ring', x: e.x, y: e.y, life: 14, max: 14, col: '#e879f9', size: 54 });
        for (let i = 0; i < 8; i++) { const a = rnd(-0.9, 0.9) + ((e.b || 1) > 0 ? 0 : Math.PI), sp = rnd(3, 8); addPart({ kind: 'spark', x: e.x, y: e.y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 1, life: rnd(8, 16), max: 16, col: i % 2 ? '#f5d0fe' : '#e879f9', size: rnd(2, 4.5) }); }
        View.shake = Math.max(View.shake, 5); snd && snd.play('backstab'); break;
      }
      case 'tk':                                        // poigne spectrale : la main se referme
        for (let i = 0; i < 10; i++) { const a = rnd(TAU), d = rnd(30, 48); addPart({ kind: 'sparkle', x: e.x + Math.cos(a) * d, y: e.y + Math.sin(a) * d, vx: -Math.cos(a) * 2.2, vy: -Math.sin(a) * 2.2, life: 14, max: 14, col: i % 2 ? '#ffffff' : '#a5f3fc', size: rnd(4, 8), rot: rnd(TAU) }); }
        addPart({ kind: 'ring', x: e.x, y: e.y, life: 12, max: 12, col: '#a5f3fc', size: 46 }); snd && snd.play('tk'); break;
      case 'boost':                                     // crochet-fusée : le poing s'allume
        for (let i = 0; i < 12; i++) addPart({ kind: 'flame', x: e.x - (e.a || 1) * rnd(10, 30), y: e.y + rnd(-14, 14), vx: -(e.a || 1) * rnd(2, 6), vy: rnd(-1.5, 1), life: rnd(12, 20), max: 20, col: i % 2 ? '#ffd166' : '#ff7a1a', size: rnd(6, 12) });
        addPart({ kind: 'ring', x: e.x, y: e.y, life: 10, max: 10, col: '#ffd166', size: 44 }); View.shake = Math.max(View.shake, 3); snd && snd.play('boost'); break;
      case 'swap':                                      // permutation : un éclair d'étoiles à chaque bout de l'échange
        for (let i = 0; i < 12; i++) { const a = rnd(0, TAU), sp = rnd(1, 4); addPart({ kind: 'sparkle', x: e.x + Math.cos(a) * 14, y: e.y + Math.sin(a) * 22, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, life: rnd(12, 22), max: 22, col: i % 2 ? '#ffffff' : (e.a ? '#fcd34d' : '#c4b5fd'), size: rnd(6, 12) }); }
        addPart({ kind: 'ring', x: e.x, y: e.y, life: 12, max: 12, col: e.a ? '#fcd34d' : '#c4b5fd', size: 56 }); if (e.a) { View.shake = Math.max(View.shake, 3); snd && snd.play('shade'); } break;
      case 'shade':                                     // pas de l'ombre : bouffée de fumée sombre
        for (let i = 0; i < 10; i++) addPart({ kind: 'smoke', x: e.x + rnd(-16, 16), y: e.y + rnd(-30, 30), vx: rnd(-1.2, 1.2) - (e.a || 0) * 0.8, vy: rnd(-1.2, 0.2), life: rnd(14, 22), max: 22, col: i % 3 ? '#3b3152' : '#7c6aa6', size: rnd(8, 15) });
        addPart({ kind: 'ring', x: e.x, y: e.y, life: 10, max: 10, col: '#a78bfa', size: 40 }); snd && snd.play('shade'); break;
      case 'crow': {                                    // cocorico : des ondes qui s'élargissent autour d'elle, et des notes aigres
        for (let i = 0; i < 3; i++) addPart({ kind: 'ring', x: e.x, y: e.y, life: 12 + i * 5, max: 12 + i * 5, col: i % 2 ? '#fde68a' : '#ffffff', size: 50 + i * 20 });
        for (let i = 0; i < 10; i++) { const a = rnd(-Math.PI, 0) + (i % 2 ? 0.5 : -0.5), sp = rnd(4, 8); addPart({ kind: 'sparkle', x: e.x + Math.cos(a) * 20, y: e.y - 20 + Math.sin(a) * 20, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, life: rnd(12, 20), max: 20, col: i % 2 ? '#ffffff' : '#fde68a', size: rnd(6, 11) }); }
        View.shake = Math.max(View.shake, 4);
        const cf = g.fighters.find(q => q.state === 'attack' && q.move && q.move.pose === 'crow' && Math.abs(q.x - e.x) < 4);
        if (snd) { if (cf && snd.voice) { snd.voice(cf, 'taunt', 1, true); } snd.play('parry'); }
        break;
      }
      case 'daze': for (let i = 0; i < 6; i++) { const a = i / 6 * TAU; addPart({ kind: 'sparkle', x: e.x + Math.cos(a) * 18, y: e.y - 6 + Math.sin(a) * 8, vx: Math.cos(a) * 2.5, vy: -1.5 + Math.sin(a), life: 18, max: 18, col: i % 2 ? '#ffffff' : '#fde68a', size: 9 }); } break;
      case 'snap': case 'snare':                        // piège à mâchoires : il claque
        for (let i = 0; i < 8; i++) { const a = rnd(-Math.PI, 0), sp = rnd(2, 6); addPart({ kind: 'spark', x: e.x, y: e.y - 6, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, life: rnd(8, 14), max: 14, col: i % 2 ? '#ffffff' : '#cbd5e1', size: rnd(2, 4) }); }
        addPart({ kind: 'ring', x: e.x, y: e.y - 6, life: 10, max: 10, col: '#e2e8f0', size: 30 }); View.shake = Math.max(View.shake, 4); snd && snd.play('snap'); break;
      case 'hook':                                   // le grappin mord le coin du terrain
        for (let i = 0; i < 6; i++) { const a = rnd(-Math.PI, 0), sp = rnd(2, 5); addPart({ kind: 'spark', x: e.x, y: e.y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, life: rnd(8, 12), max: 12, col: i % 2 ? '#ffffff' : '#fde68a', size: 3 }); }
        addPart({ kind: 'ring', x: e.x, y: e.y, life: 9, max: 9, col: '#e2e8f0', size: 20 }); snd && snd.play('snap'); break;
      case 'fizz':
        for (let i = 0; i < 6; i++) addPart({ kind: 'smoke', x: e.x + rnd(-10, 10), y: e.y + rnd(-8, 8), vx: rnd(-0.8, 0.8), vy: rnd(-1.4, -0.4), life: 16, max: 16, col: '#c4b5fd', size: rnd(5, 9) });
        snd && snd.play('dash'); break;
      case 'end': snd && snd.play('end'); break;
      case 'tip':
        addPart({ kind: 'star', x: e.x, y: e.y, life: 12, max: 12, col: '#bfe3ff', size: 70, rot: rnd(TAU) }); addPart({ kind: 'ring', x: e.x, y: e.y, life: 12, max: 12, col: '#ffffff', size: 30 });
        for (let i = 0; i < 8; i++) { const a = rnd(-0.7, 0.7) + ((e.b || 1) > 0 ? 0 : Math.PI), sp = rnd(5, 13); addPart({ kind: 'spark', x: e.x, y: e.y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, life: rnd(8, 16), max: 16, col: '#dbeafe', size: rnd(2, 5) }); }
        snd && snd.play('tip'); break;
      case 'shot': snd && snd.play('blast'); break;
      case 'splash':                                    // la motte s'écrase : gerbe de boue
        for (let i = 0; i < 12; i++) { const a = rnd(-Math.PI, 0), v = rnd(2, 7); addPart({ kind: 'spark', x: e.x, y: e.y - 4, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: rnd(10, 18), max: 18, col: i % 3 ? '#6b4a2b' : '#8b6b47', size: rnd(3, 6) }); }
        for (let i = 0; i < 4; i++) addPart({ kind: 'dust', x: e.x + rnd(-24, 24), y: e.y - 3, vx: rnd(-1.5, 1.5), vy: rnd(-1, -0.2), life: 16, max: 16, col: '#8b6b47', size: rnd(7, 12) });
        snd && snd.play('land'); break;      // tromblon : la détonation (la gerbe est dessinée avec le coup)
      case 'blast': {
        const r = e.a || 50;
        addPart({ kind: 'ring', x: e.x, y: e.y, life: 16, max: 16, col: '#ffffff', size: r * 0.7 }); addPart({ kind: 'ring', x: e.x, y: e.y, life: 22, max: 22, col: '#a5f3fc', size: r });
        addPart({ kind: 'star', x: e.x, y: e.y, life: 10, max: 10, col: '#ffffff', size: r * 1.6, rot: rnd(TAU) });
        for (let i = 0; i < 16; i++) { const a = rnd(TAU), sp = rnd(3, r / 6); addPart({ kind: 'sparkle', x: e.x, y: e.y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, life: rnd(16, 30), max: 30, col: i % 2 ? '#a5f3fc' : '#ffffff', size: rnd(4, 9), rot: rnd(TAU) }); }
        View.shake = Math.max(View.shake, 7); snd && snd.play('blast'); break;
      }
      case 'wind':
        for (let i = 0; i < 3; i++) addPart({ kind: 'swirl', x: e.x, y: e.y, life: 16 + i * 3, max: 16 + i * 3, col: '#ffffff', size: 18 + i * 12, rot: rnd(TAU) });
        for (let i = 0; i < 4; i++) addPart({ kind: 'feather', x: e.x, y: e.y, vx: rnd(-2, 2) + (e.b || 1) * 4, vy: rnd(-3, 0.5), life: rnd(26, 40), max: 40, col: '#ffffff', size: rnd(6, 9), rot: rnd(TAU) });
        snd && snd.play('dash'); break;
      case 'taunt': snd && snd.play('taunt'); { const tf = g.fighters.find(q => q.state === 'taunt' && q.t < 3); if (tf) say(g, tf, tf.ch.perso && tf.ch.perso.taunt, 4, 70); } break;
      case 'warp':
        addPart({ kind: 'ring', x: e.x, y: e.y, life: 16, max: 16, col: '#67e8f9', size: 60 }); addPart({ kind: 'star', x: e.x, y: e.y, life: 12, max: 12, col: '#ffffff', size: 70, rot: 0.4 });
        for (let i = 0; i < 8; i++) addPart({ kind: 'sparkle', x: e.x + rnd(-26, 26), y: e.y + rnd(-40, 40), life: rnd(12, 24), max: 24, col: '#a5f3fc', size: rnd(5, 11) });
        snd && snd.play('tip'); break;
      case 'plat': addPart({ kind: 'ring', x: e.x, y: e.y, life: 14, max: 14, col: '#67e8f9', size: 80 }); snd && snd.play('dash'); break;
      case 'heal':
        for (let i = 0; i < 10; i++) addPart({ kind: 'sparkle', x: e.x + rnd(-24, 24), y: e.y + rnd(-30, 30), vy: -1.2, life: rnd(14, 26), max: 26, col: '#86efac', size: rnd(6, 12) });
        addPart({ kind: 'ring', x: e.x, y: e.y, life: 14, max: 14, col: '#86efac', size: 50 }); snd && snd.play('tip'); break;
      case 'puff':                                                               // bouffée de soufre
        addPart({ kind: 'ring', x: e.x, y: e.y, life: 14, max: 14, col: '#fbbf24', size: 54 });
        for (let i = 0; i < 9; i++) addPart({ kind: 'flame', x: e.x + rnd(-16, 16), y: e.y + rnd(-34, 34), vx: rnd(-1.6, 1.6), vy: rnd(-2.6, -0.4), life: rnd(12, 22), max: 22, col: '#f97316', size: rnd(9, 16) });
        for (let i = 0; i < 6; i++) addPart({ kind: 'dust', x: e.x + rnd(-22, 22), y: e.y + rnd(-30, 36), vx: rnd(-1.4, 1.4), vy: rnd(-1.2, 0.2), life: rnd(16, 26), max: 26, size: rnd(8, 14) });
        snd && snd.play('spit'); break;
      case 'brace':                                                              // aplomb : le coup encaissé fait flamboyer la garde
        addPart({ kind: 'ring', x: e.x, y: e.y, life: 18, max: 18, col: '#fde047', size: 90 }); addPart({ kind: 'star', x: e.x, y: e.y, life: 12, max: 12, col: '#ffffff', size: 110, rot: 0.2 });
        for (let i = 0; i < 12; i++) { const a = rnd(TAU), sp = rnd(3, 8); addPart({ kind: 'spark', x: e.x, y: e.y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, life: rnd(12, 22), max: 22, col: i % 2 ? '#fde68a' : '#ffffff', size: rnd(4, 7) }); }
        View.shake = Math.max(View.shake, 5); snd && snd.play('parry'); break;
      case 'hone':
        for (let i = 0; i < 9; i++) addPart({ kind: 'sparkle', x: e.x + rnd(-20, 20), y: e.y + rnd(-40, 30), vy: -0.8, life: rnd(12, 24), max: 24, col: i % 2 ? '#fde68a' : '#ffffff', size: rnd(6, 12) });
        addPart({ kind: 'star', x: e.x, y: e.y - 10, life: 14, max: 14, col: '#ffffff', size: 70, rot: 0.3 }); snd && snd.play('tip'); break;
      case 'honehit':
        addPart({ kind: 'star', x: e.x, y: e.y, life: 16, max: 16, col: '#fde68a', size: 120, rot: 0.5 }); addPart({ kind: 'ring', x: e.x, y: e.y, life: 14, max: 14, col: '#ffffff', size: 70 });
        for (let i = 0; i < 8; i++) { const a = rnd(0, TAU), sp = rnd(4, 10); addPart({ kind: 'spark', x: e.x, y: e.y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, life: rnd(10, 20), max: 20, col: '#fde68a', size: rnd(4, 8) }); }
        View.shake = Math.max(View.shake, 7); break;
      case 'bury':
        for (let i = 0; i < 12; i++) { const a = -Math.PI * rnd(0.1, 0.9), sp = rnd(3, 9); addPart({ kind: 'spark', x: e.x + rnd(-14, 14), y: e.y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, life: rnd(14, 26), max: 26, col: i % 2 ? '#a8a29e' : '#57534e', size: rnd(4, 8) }); }
        addPart({ kind: 'ring', x: e.x, y: e.y, life: 14, max: 14, col: '#ffffff', size: 44 }); View.shake = Math.max(View.shake, 9); snd && snd.play('land'); break;
      case 'charged':
        addPart({ kind: 'star', x: e.x, y: e.y, life: 16, max: 16, col: '#ffffff', size: 90, rot: 0.3 }); addPart({ kind: 'ring', x: e.x, y: e.y, life: 16, max: 16, col: '#5eead4', size: 50 }); snd && snd.play('tip'); break;
      case 'sudden': View.shake = 14; snd && snd.play('finisher', 1); break;
      case 'finisher':
        View.fin = { x: e.x, y: e.y, t: 0, dur: e.a ? 40 : 22, last: !!e.a, dir: e.b || 1, seed: Math.floor(rnd(1000)) };
        View.shake = 0; snd && snd.play('finisher', e.a); if (e.a) View.slowArm = 1;      // dernière vie : ralenti dès que l'arrêt sur image se termine
        break;
    }
  }
  g.events.length = 0; if (snd) snd.e = null;
  for (const f of g.fighters) {
    fighterFx(g, f);
    // traînée de fumée derrière un combattant éjecté
    if (f.state !== 'hitstun' || f.frozen || !f.tumble) continue;
    const sp = Math.hypot(f.lvx, f.lvy);
    if (sp > 7) for (let i = 0; i < (sp > K.FAST ? 2 : 1); i++) addPart({ kind: 'smoke', x: f.x + rnd(-8, 8) - f.lvx * i * 0.5, y: f.y - f.ch.h * 0.5 + rnd(-8, 8) - f.lvy * i * 0.5, vx: rnd(-0.6, 0.6), vy: rnd(-0.6, 0.6), life: 26, max: 26, col: SLOT_COLORS[f.id % 4], size: clamp(sp * 0.9, 8, 22) });
  }
}
// Gerbe propre à la nature du coup : tranchant, feu, magie, vent ou choc.
function hitElement(e, k) {
  const el = e.el, n = Math.min(10, 3 + Math.floor(k / 18)), dir = e.b || 1;
  if (el === 'slash' || el === 'shard' || el === 'wave') {
    const a = rnd(-0.6, 0.6) + (dir > 0 ? 0 : Math.PI);
    addPart({ kind: 'slash', x: e.x, y: e.y, rot: a - 0.9, life: 9, max: 9, col: '#ffffff', size: 70 + k * 0.7 });
    if (k > 60) addPart({ kind: 'slash', x: e.x, y: e.y, rot: a + 0.7, life: 11, max: 11, col: '#dbeafe', size: 60 + k * 0.6 });
  } else if (el === 'fire' || el === 'ember') {
    for (let i = 0; i < n + 3; i++) addPart({ kind: 'flame', x: e.x + rnd(-12, 12), y: e.y + rnd(-10, 10), vx: rnd(-1.6, 1.6) + dir * rnd(0, 2), vy: rnd(-3.6, -0.8), life: rnd(14, 28), max: 28, col: '#ff9f1c', size: rnd(5, 10 + k / 22) });
  } else if (el === 'magic' || el === 'orb' || el === 'bolt') {
    for (let i = 0; i < n + 2; i++) { const a = rnd(TAU), sp = rnd(1.5, 5 + k / 30); addPart({ kind: 'sparkle', x: e.x, y: e.y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, life: rnd(16, 30), max: 30, col: i % 2 ? '#a5f3fc' : '#ffffff', size: rnd(4, 9), rot: rnd(TAU) }); }
    addPart({ kind: 'ring', x: e.x, y: e.y, life: 18, max: 18, col: '#a5f3fc', size: 12 + k / 4 });
  } else if (el === 'wind' || el === 'gust') {
    for (let i = 0; i < 3; i++) addPart({ kind: 'swirl', x: e.x, y: e.y, life: 16 + i * 3, max: 16 + i * 3, col: '#ffffff', size: 16 + i * 10 + k / 6, rot: rnd(TAU) });
    for (let i = 0; i < Math.min(5, n); i++) addPart({ kind: 'feather', x: e.x, y: e.y, vx: rnd(-3, 3) + dir * 2, vy: rnd(-3, 0.5), life: rnd(26, 40), max: 40, col: '#ffffff', size: rnd(6, 9), rot: rnd(TAU) });
  } else {
    const m = Math.min(8, 4 + Math.floor(k / 30));
    for (let i = 0; i < m; i++) { const a = (i / m) * TAU + rnd(0.3); addPart({ kind: 'shock', x: e.x, y: e.y, rot: a, life: 9, max: 9, col: '#ffffff', size: 22 + k / 3 }); }
  }
}
// Effets continus : flammes et étincelles sur les coups enchantés, charge, poussière de course, plumes.
function fighterFx(g, f) {
  if (f.state === 'attack' && f.move && f.move.brace && f.move.armor && f.mt >= f.move.armor[0] && f.mt <= f.move.armor[1] && g.frame % 3 === 0 && !f.frozen)   // aplomb : des étincelles montent du sol
    addPart({ kind: 'sparkle', x: f.x + f.facing * rnd(-6, 62), y: f.y - rnd(0, 26), vy: rnd(-2.4, -1.1), life: rnd(14, 24), max: 24, col: g.frame % 2 ? '#fde68a' : '#ffffff', size: rnd(5, 10) });
  if (f.hidden && f.move && f.move.burrow && f.state === 'attack') {       // terrier : la terre vole au-dessus de la galerie
    if (g.frame % 2 === 0) addPart({ kind: 'spark', x: f.x + rnd(-18, 18), y: f.y - 2, vx: rnd(-2.2, 2.2) - f.vx * 0.3, vy: rnd(-5.5, -2), life: rnd(12, 20), max: 20, col: g.frame % 4 ? '#8b6b47' : '#5b4630', size: rnd(3.5, 7) });
    if (g.frame % 5 === 0) addPart({ kind: 'dust', x: f.x + rnd(-20, 20), y: f.y - 3, vx: rnd(-1, 1), vy: rnd(-0.8, -0.2), life: 16, max: 16, col: '#d6c7ad', size: rnd(6, 11) });
  }
  if (f.state === 'dead' || f.hidden) return;
  if (f.curse > 0 && g.frame % 7 === 0) addPart({ kind: 'flame', x: f.x + rnd(-16, 16), y: f.y - f.ch.h * rnd(0.15, 0.95), vx: rnd(-0.3, 0.3), vy: rnd(-1.2, -0.5), life: 18, max: 18, col: g.frame % 14 ? '#c084fc' : '#86efac', size: rnd(2.5, 5) });
  const ch = f.ch, kind = ch.look.kind, L = colorsOf(f), fr = g.frame;
  if (f.haste > 0 && Math.abs(f.vx) > 2 && fr % 2 === 0) addPart({ kind: 'spark', x: f.x - f.facing * rnd(8, 24), y: f.y - ch.h * rnd(0.15, 0.85), vx: -sgn(f.vx) * rnd(3, 7), vy: 0, life: 8, max: 8, col: fr % 4 ? L.accent : '#ffffff', size: rnd(2, 4) });   // jeu de jambes : des traits de vitesse derrière lui
  if (f.haste > 0 && fr % 12 === 0) addPart({ kind: 'sparkle', x: f.x + rnd(-14, 14), y: f.y - rnd(0, 10), vy: rnd(-1.4, -0.6), life: 14, max: 14, col: L.accent, size: rnd(4, 7), rot: rnd(TAU) });
  if (f.mud > 0 && Math.abs(f.vx) > 0.6 && fr % 4 === 0) addPart({ kind: 'spark', x: f.x + rnd(-10, 10), y: f.y - 2, vx: rnd(-1.5, 1.5), vy: rnd(-3, -1), life: 10, max: 10, col: '#6b4a2b', size: rnd(3, 5) });   // englué : la boue gicle sous ses pas
  if (f.hex > 0 && fr % 8 === 0) addPart({ kind: 'sparkle', x: f.x + rnd(-18, 18), y: f.y - rnd(0, 14), vx: rnd(-0.4, 0.4), vy: rnd(-0.3, 0.6), life: 16, max: 16, col: fr % 16 ? '#86efac' : '#bef264', size: rnd(4, 7), rot: rnd(TAU) });   // maléfice du crapaud : les pieds collent
  if (f.state === 'attack' && f.move) {
    const m = f.move;
    for (const p of m.parts) {
      if (!p.sw.magic || f.mt < p.s || f.mt > p.e) continue;
      const q = swingAt(ch, p.sw, p.e > p.s ? (f.mt - p.s) / (p.e - p.s) : 1), r = p.sw.r, x = f.x + q.tx * f.facing + rnd(-r, r) * 0.6, y = f.y - q.ty + rnd(-r, r) * 0.6;
      if (ch.heat) addPart({ kind: 'flame', x, y, vx: rnd(-1, 1) - f.facing * 1.2, vy: rnd(-2.6, -0.6), life: rnd(12, 22), max: 22, col: L.accent, size: rnd(5, 10) });
      else if (kind === 'bird') { if (fr % 2 === 0) addPart({ kind: 'swirl', x, y, life: 12, max: 12, col: '#ffffff', size: rnd(10, 22), rot: rnd(TAU) }); }
      else addPart({ kind: 'sparkle', x, y, vx: rnd(-1.5, 1.5), vy: rnd(-1.5, 1.5), life: rnd(12, 22), max: 22, col: fr % 2 ? L.accent : '#ffffff', size: rnd(4, 8), rot: rnd(TAU) });
    }
    if (m.thrustFx && f.mt >= m.thrustFx[0] && f.mt <= m.thrustFx[1]) for (let i = 0; i < 2; i++) addPart({ kind: 'flame', x: f.x - f.facing * rnd(18, 34), y: f.y - ch.h * rnd(0.42, 0.68), vx: -f.facing * rnd(2, 5), vy: rnd(-1.2, 0.6), life: rnd(10, 18), max: 18, col: i ? '#ffd166' : L.accent, size: rnd(6, 11) });
    if (m.blastFx && f.mt === m.blastFx[0] && !f.frozen) {                   // tromblon : une gerbe de plombs et de fumée en cône
      const bx = f.x + f.facing * m.blastFx[2], by = f.y - m.blastFx[3];
      for (let i = 0; i < 16; i++) { const a = rnd(-0.42, 0.42), v = rnd(7, 17); addPart({ kind: 'spark', x: bx, y: by, vx: f.facing * Math.cos(a) * v, vy: Math.sin(a) * v, life: rnd(7, 13), max: 13, col: i % 3 ? '#ffd166' : '#ffffff', size: rnd(2, 4) }); }
      for (let i = 0; i < 7; i++) addPart({ kind: 'dust', x: bx + f.facing * rnd(0, 30), y: by + rnd(-10, 10), vx: f.facing * rnd(0.5, 3), vy: rnd(-1.2, -0.2), life: rnd(16, 26), max: 26, col: '#d6d3d1', size: rnd(8, 15) });
      addPart({ kind: 'ring', x: bx, y: by, life: 8, max: 8, col: '#ffd166', size: 40 }); View.shake = Math.max(View.shake, 5);
    }
    if (m.jetFx && f.mt >= m.jetFx[0] && f.mt <= m.jetFx[1]) for (let i = 0; i < 3; i++) addPart({ kind: 'flame', x: f.x + rnd(-14, 14), y: f.y + rnd(-6, 10), vx: rnd(-1.2, 1.2), vy: rnd(3, 7), life: rnd(10, 18), max: 18, col: i ? '#ffd166' : L.accent, size: rnd(7, 13) });   // tuyères : la flamme part vers le bas
    if (f.charge > 0 && m.charge !== undefined && f.mt === m.charge && fr % 5 === 0) {      // la charge aspire des étincelles
      const a = rnd(TAU), d = ch.h * rnd(0.6, 0.9);
      addPart({ kind: 'spark', x: f.x + Math.cos(a) * d, y: f.y - ch.h * 0.5 + Math.sin(a) * d, vx: -Math.cos(a) * d / 18, vy: -Math.sin(a) * d / 18, life: 9, max: 9, col: fr % 4 ? L.accent : '#ffffff', size: rnd(1.5, 3) });
    }
  }
  if (f.state === 'attack' && f.move && f.move.pull && f.mt >= f.move.pull.s && f.mt <= f.move.pull.e) {   // puits : la matière converge
    const q = f.move.pull, wx = f.x + q.x * f.facing, wy = f.y - q.y;
    for (let i = 0; i < 2; i++) { const a = rnd(TAU), d = rnd(60, q.r * 0.8); addPart({ kind: 'sparkle', x: wx + Math.cos(a) * d, y: wy + Math.sin(a) * d, vx: -Math.cos(a) * d / 8, vy: -Math.sin(a) * d / 8, life: 10, max: 10, col: i ? L.accent : '#ffffff', size: rnd(4, 7), rot: rnd(TAU) }); }
    if (fr % 5 === 0) addPart({ kind: 'swirl', x: wx, y: wy, life: 12, max: 12, col: L.accent, size: 26 + (f.mt - q.s), rot: fr * 0.4 });
  }
  if (f.state === 'attack' && f.move && f.move.gain && f.mt >= f.move.gain.s && f.mt <= f.move.gain.e) {
    const a = rnd(TAU), d = ch.h * rnd(0.5, 0.9);
    addPart({ kind: 'flame', x: f.x + Math.cos(a) * d, y: f.y - ch.h * 0.4 + Math.sin(a) * d * 0.6, vx: -Math.cos(a) * d / 12, vy: -Math.sin(a) * d / 14 - 1, life: 12, max: 12, col: L.accent, size: rnd(5, 9) });
  }
  if (ch.heat && f.heat >= 100 && f.state !== 'held') {                       // jauge pleine : elle flambe
    addPart({ kind: 'flame', x: f.x + rnd(-16, 16), y: f.y - ch.h * rnd(0.1, 0.95), vx: rnd(-0.6, 0.6), vy: rnd(-3, -1.2), life: rnd(12, 20), max: 20, col: fr % 2 ? '#ffd166' : L.accent, size: rnd(5, 10) });
  }
  if (f.store >= 110 && fr % 4 === 0 && f.state !== 'held') addPart({ kind: 'smoke', x: f.x + rnd(-12, 12), y: f.y - ch.h * 1.02, vx: rnd(-0.5, 0.5), vy: rnd(-2.2, -1), life: 20, max: 20, col: L.accent, size: rnd(4, 8) });   // poing prêt : la tête fume
  if (f.state === 'buried' && fr % 6 === 0) addPart({ kind: 'dust', x: f.x + rnd(-20, 20), y: f.y, vx: rnd(-1.5, 1.5), vy: rnd(-1, 0), life: 14, max: 14, col: '#d6d3d1', size: rnd(3, 7) });
  if (f.glide && fr % 3 === 0) addPart({ kind: 'swirl', x: f.x - f.facing * rnd(10, 30), y: f.y - ch.h * 0.5 + rnd(-8, 8), life: 12, max: 12, col: '#ffffff', size: rnd(8, 16), rot: rnd(TAU) });
  if (f.armor && !(f.move && f.move.brace) && fr % 12 === 0) addPart({ kind: 'ring', x: f.x, y: f.y - ch.h * 0.5, life: 10, max: 10, col: 'rgba(252,211,77,0.45)', size: ch.h * 0.5 });
  if (f.slideT > 0 && fr % 2 === 0) addPart({ kind: 'dust', x: f.x + rnd(-8, 8), y: f.y - ch.h * 0.92, vx: rnd(-1, 1), vy: rnd(0.4, 1.4), life: 12, max: 12, col: '#ffffff', size: rnd(3, 6) });
  if (f.state === 'ground' && f.gm === 'run' && fr % 6 === 0 && !ch.hover) addPart({ kind: 'dust', x: f.x - f.facing * 14, y: f.y, vx: -f.facing * rnd(0.5, 1.6), vy: rnd(-0.6, 0), life: 14, max: 14, col: '#ffffff', size: rnd(3, 7) });
  if (ch.hover && f.state === 'ground' && f.gm === 'run' && fr % 4 === 0) addPart({ kind: 'sparkle', x: f.x - f.facing * rnd(6, 22), y: f.y - rnd(2, 12), vx: -f.facing * rnd(0.3, 1), vy: rnd(-0.6, 0.2), life: 16, max: 16, col: L.accent, size: rnd(3, 6), rot: rnd(TAU) });
  if (kind === 'bird' && f.fxJ === 13) for (let i = 0; i < 4; i++) addPart({ kind: 'feather', x: f.x + rnd(-22, 22), y: f.y - ch.h * 0.55, vx: rnd(-2, 2), vy: rnd(0.5, 2.5), life: rnd(28, 42), max: 42, col: L.main, size: rnd(6, 9), rot: rnd(TAU) });
  if (ch.heat && fr % 5 === 0 && f.state !== 'down' && f.state !== 'held') addPart({ kind: 'flame', x: f.x + rnd(-10, 10) + f.facing * 12, y: f.y - ch.h * rnd(0.5, 0.75), vx: rnd(-0.4, 0.4), vy: rnd(-1.6, -0.6), life: 14, max: 14, col: L.accent, size: rnd(2.5, 4.5) });
}
function stepParts() {
  for (const p of View.parts) {
    p.life--;
    if (p.vx !== undefined) {
      p.x += p.vx; p.y += p.vy; p.vx *= 0.92; p.vy *= 0.92;
      if (p.kind === 'spark') p.vy += 0.15; else if (p.kind === 'flame') p.vy -= 0.12; else if (p.kind === 'feather') { p.vy += 0.12; p.vx += Math.sin(p.life * 0.3) * 0.25; p.rot += 0.12; }
    }
  }
  View.parts = View.parts.filter(p => p.life > 0);
  View.shake *= 0.86; if (View.shake < 0.3) View.shake = 0;
  if (View.fin && ++View.fin.t > View.fin.dur) View.fin = null;
}
function drawParts(ctx) {
  for (const p of View.parts) {
    const k = p.life / p.max;
    ctx.globalAlpha = Math.min(1, k * 1.4);
    if (p.kind === 'spark') {
      ctx.strokeStyle = p.col; ctx.lineWidth = p.size * k + 0.6; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.lineTo(p.x - p.vx * 2.2, p.y - p.vy * 2.2); ctx.stroke();
    } else if (p.kind === 'dust') {
      ctx.globalAlpha = k * 0.5; ctx.fillStyle = p.col; ctx.beginPath(); ctx.arc(p.x, p.y - (1 - k) * 8, p.size * (1.4 - k * 0.5), 0, TAU); ctx.fill();
    } else if (p.kind === 'smoke') {
      ctx.globalAlpha = k * 0.42; ctx.fillStyle = k > 0.6 ? '#ffffff' : p.col; ctx.beginPath(); ctx.arc(p.x, p.y, p.size * (1.25 - k * 0.6), 0, TAU); ctx.fill();
    } else if (p.kind === 'ring') {
      ctx.strokeStyle = p.col; ctx.lineWidth = 6 * k + 1; ctx.beginPath(); ctx.arc(p.x, p.y, p.size * (1.6 - k), 0, TAU); ctx.stroke();
    } else if (p.kind === 'star') {
      ctx.fillStyle = p.col; ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.rot); const s = p.size * (0.5 + k * 0.6);
      ctx.beginPath();
      for (let i = 0; i < 8; i++) { const r = i % 2 ? s * 0.22 : s, a = i / 8 * TAU; ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r); }
      ctx.closePath(); ctx.fill(); ctx.restore();
    } else if (p.kind === 'slash') {             // entaille : trait effilé qui s'ouvre puis se referme
      ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.rot); const L = p.size * (1.3 - k * 0.5), wd = p.size * 0.11 * Math.sin(k * Math.PI);
      ctx.fillStyle = p.col; ctx.beginPath(); ctx.moveTo(-L, 0); ctx.quadraticCurveTo(0, -wd * 2, L, 0); ctx.quadraticCurveTo(0, wd * 2, -L, 0); ctx.fill(); ctx.restore();
    } else if (p.kind === 'flame') {
      const r = p.size * (0.35 + k * 0.75);
      ctx.globalAlpha = Math.min(1, k * 1.6) * 0.85; ctx.fillStyle = k > 0.66 ? '#fff3b0' : k > 0.33 ? p.col : '#e2452b';
      ctx.beginPath(); ctx.arc(p.x, p.y, r, 0, TAU); ctx.fill(); ctx.beginPath(); ctx.moveTo(p.x - r, p.y); ctx.quadraticCurveTo(p.x - r * 0.3, p.y - r * 1.6, p.x + (p.vx || 0) * 1.5, p.y - r * 2.4); ctx.quadraticCurveTo(p.x + r * 0.5, p.y - r * 1.2, p.x + r, p.y); ctx.fill();
    } else if (p.kind === 'sparkle') {           // étoile à quatre branches qui scintille
      const r = p.size * (0.4 + 0.6 * Math.abs(Math.sin(p.life * 0.5 + p.rot))) * Math.min(1, k * 2);
      ctx.fillStyle = p.col; ctx.beginPath();
      for (let i = 0; i < 8; i++) { const q = i % 2 ? r * 0.22 : r, a = i / 8 * TAU; ctx.lineTo(p.x + Math.cos(a) * q, p.y + Math.sin(a) * q); }
      ctx.closePath(); ctx.fill();
    } else if (p.kind === 'swirl') {
      ctx.strokeStyle = p.col; ctx.lineWidth = 2.5 * k + 0.6; ctx.lineCap = 'round'; const a = p.rot + (1 - k) * 5, r = p.size * (1.4 - k * 0.5);
      ctx.globalAlpha = k * 0.8; ctx.beginPath(); ctx.arc(p.x, p.y, r, a, a + 2.4); ctx.stroke(); ctx.beginPath(); ctx.arc(p.x, p.y, r * 0.6, a + 3, a + 4.8); ctx.stroke();
    } else if (p.kind === 'feather') {
      ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.rot); ctx.globalAlpha = Math.min(1, k * 2);
      ctx.fillStyle = p.col; ctx.strokeStyle = 'rgba(16,18,26,0.55)'; ctx.lineWidth = 1; ctx.beginPath(); ctx.ellipse(0, 0, p.size, p.size * 0.32, 0, 0, TAU); ctx.fill(); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(-p.size, 0); ctx.lineTo(p.size, 0); ctx.stroke(); ctx.restore();
    } else if (p.kind === 'shock') {             // traits de choc qui s'écartent du point d'impact
      const r0 = p.size * (1.5 - k * 1.1), r1 = r0 + p.size * 0.6 * k, cx = Math.cos(p.rot), sy = Math.sin(p.rot);
      ctx.strokeStyle = p.col; ctx.lineWidth = 3.5 * k + 0.8; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(p.x + cx * r0, p.y + sy * r0); ctx.lineTo(p.x + cx * r1, p.y + sy * r1); ctx.stroke();
    } else if (p.kind === 'beam') {
      ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.rot);
      const w = 190 * k;
      const gr = ctx.createLinearGradient(0, -w, 0, w);
      gr.addColorStop(0, 'rgba(255,255,255,0)'); gr.addColorStop(0.35, p.col); gr.addColorStop(0.5, '#ffffff'); gr.addColorStop(0.65, p.col); gr.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.fillStyle = gr; ctx.fillRect(-200, -w, 2600, w * 2); ctx.restore();
    }
  }
  ctx.globalAlpha = 1;
}

// ------------------------------------------------ décor
function decoFor(st) {
  if (View.decoCache[st.id]) return View.decoCache[st.id];
  const r = seeded(st.id.length * 7919 + st.id.charCodeAt(0) * 131), d = { items: [], hull: [], clouds: [] };
  const n = { stars: 120, crystals: 14, moons: 70, forest: 30, peaks: 11 }[st.look.deco] || 10;
  for (let i = 0; i < n; i++) d.items.push({ x: r(), y: r(), s: r(), k: r() });
  for (let i = 0; i < 16; i++) d.hull.push({ x: r(), s: r(), k: r() });
  for (let i = 0; i < 7; i++) d.clouds.push({ x: r(), y: r(), s: r(), k: r() });
  return (View.decoCache[st.id] = d);
}
function bgGlow(ctx, x, y, r, c0, c1) {
  const g = ctx.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, c0); g.addColorStop(1, c1 || 'rgba(0,0,0,0)');
  ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fill();
}
// Décor : ciel, astres, plans lointains en parallaxe. Chaque terrain a son ambiance.
function drawBackground(ctx, st, frame) {
  const V = View, L = st.look, W = V.W, H = V.H, deco = L.deco;
  const gr = ctx.createLinearGradient(0, 0, 0, H);
  gr.addColorStop(0, L.sky[0]); gr.addColorStop(0.6, L.sky[1]); gr.addColorStop(1, L.sky[2]);
  ctx.fillStyle = gr; ctx.fillRect(0, 0, W, H);
  const d = decoFor(st), ox = -V.cam.x * V.cam.z * 0.12, oy = -(V.cam.y + 160) * V.cam.z * 0.12;
  const wrap = (x, span) => ((x % span) + span) % span;
  const stars = a => {
    ctx.fillStyle = '#ffffff';
    for (const it of d.items) {
      const tw = 0.4 + 0.6 * Math.abs(Math.sin(frame * 0.02 + it.k * 9));
      ctx.globalAlpha = (0.2 + 0.6 * it.s * tw) * a;
      const x = wrap(it.x * W * 1.2 + ox * 0.4, W * 1.2) - W * 0.1, y = it.y * H * 0.85, s = 0.6 + it.s * 1.7;
      ctx.beginPath(); ctx.arc(x, y, s, 0, TAU); ctx.fill();
      if (it.s > 0.86) { ctx.fillRect(x - s * 3.2, y - 0.4, s * 6.4, 0.8); ctx.fillRect(x - 0.4, y - s * 3.2, 0.8, s * 6.4); }
    }
    ctx.globalAlpha = 1;
  };
  const clouds = (a, yb) => {
    for (const c of d.clouds) {
      const span = W * 1.5, x = wrap(c.x * span + frame * 0.06 * (0.3 + c.s) + ox * 0.6, span) - W * 0.25, y = H * (yb + c.y * 0.34) + oy * 0.5, s = H * (0.05 + c.s * 0.06);
      ctx.fillStyle = `rgba(255,255,255,${a * (0.5 + c.k * 0.5)})`;
      for (let i = 0; i < 4; i++) { ctx.beginPath(); ctx.ellipse(x + (i - 1.5) * s * 1.5, y + (i % 2) * s * 0.3, s * (1.9 - Math.abs(i - 1.5) * 0.4), s * (0.75 - Math.abs(i - 1.5) * 0.12), 0, 0, TAU); ctx.fill(); }
    }
  };
  const ridge = (par, base, amp, col, jag, snow) => {
    const px = ox * par, n = d.items.length, tops = [];
    ctx.fillStyle = col; ctx.beginPath(); ctx.moveTo(-60, H + 10);
    for (let i = 0; i < n; i++) {
      const it = d.items[(i * 3 + Math.floor(par * 5)) % n], x = (i / (n - 1)) * (W + 360) - 180 + px, top = H * base - it.s * H * amp + oy * par;
      ctx.lineTo(x - (W / n) * 0.62, H * base + H * amp * 0.25 * jag + oy * par); ctx.lineTo(x - (W / n) * 0.2, top + H * amp * 0.3 * it.k * jag); ctx.lineTo(x, top);
      tops.push([x, top, it.s]);
    }
    ctx.lineTo(W + 60, H + 10); ctx.closePath(); ctx.fill();
    if (snow) { ctx.fillStyle = snow; for (const [x, y, s] of tops) if (s > 0.45) { const q = H * 0.035 * s; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + q * 0.9, y + q * 1.3); ctx.lineTo(x + q * 0.2, y + q); ctx.lineTo(x - q * 0.4, y + q * 1.5); ctx.lineTo(x - q * 1.1, y + q * 1.2); ctx.closePath(); ctx.fill(); } }
  };

  if (deco === 'peaks') {                              // crépuscule sur les sommets
    const sx = W * 0.7 + ox * 0.3, sy = H * 0.7 + oy * 0.3;
    bgGlow(ctx, sx, sy, H * 0.75, 'rgba(255,200,170,0.55)'); bgGlow(ctx, sx, sy, H * 0.11, 'rgba(255,246,230,0.95)', 'rgba(255,220,190,0.75)');
    stars(0.5); clouds(0.07, 0.1);
    ridge(0.5, 0.78, 0.3, 'rgba(70,62,120,0.55)', 0.6, 'rgba(255,255,255,0.2)');
    ridge(1.0, 0.88, 0.3, 'rgba(38,36,84,0.8)', 1, 'rgba(255,225,215,0.32)');
    ridge(1.8, 1.0, 0.22, 'rgba(14,16,40,0.92)', 1.2, null);
    const mg = ctx.createLinearGradient(0, H * 0.6, 0, H); mg.addColorStop(0, 'rgba(245,158,139,0)'); mg.addColorStop(1, 'rgba(245,158,139,0.28)'); ctx.fillStyle = mg; ctx.fillRect(0, H * 0.6, W, H * 0.4);
  } else if (deco === 'forest') {                      // sous-bois au petit matin
    bgGlow(ctx, W * 0.22 + ox * 0.3, H * 0.2 + oy * 0.3, H * 0.9, 'rgba(253,230,138,0.5)'); bgGlow(ctx, W * 0.22 + ox * 0.3, H * 0.2 + oy * 0.3, H * 0.08, 'rgba(255,255,240,0.95)', 'rgba(253,230,138,0.6)');
    ctx.save(); ctx.globalAlpha = 0.07; ctx.fillStyle = '#fef9c3';
    for (let i = 0; i < 5; i++) { const x = W * (0.1 + i * 0.16) + ox * 0.4; ctx.beginPath(); ctx.moveTo(W * 0.22, H * 0.2); ctx.lineTo(x + W * 0.3, H); ctx.lineTo(x + W * 0.36 + i * 8, H); ctx.closePath(); ctx.fill(); }
    ctx.restore();
    clouds(0.06, 0.08);
    for (let layer = 0; layer < 3; layer++) {
      const par = 0.5 + layer * 0.7, base = H * (0.7 + layer * 0.12) + oy * par, col = ['rgba(31,92,69,0.55)', 'rgba(17,60,46,0.85)', 'rgba(7,30,24,0.95)'][layer];
      ctx.fillStyle = col; ctx.beginPath(); ctx.moveTo(-20, H + 10);
      for (let x = -20; x <= W + 20; x += 24) ctx.lineTo(x, base + Math.sin((x - ox * par) * 0.006 + layer * 2) * H * 0.04 + Math.sin((x - ox * par) * 0.017 + layer) * H * 0.015);
      ctx.lineTo(W + 20, H + 10); ctx.closePath(); ctx.fill();
      d.items.forEach((it, i) => {
        if (i % 3 !== layer) return;
        const x = wrap(it.x * (W + 300) + ox * par, W + 300) - 150, s = H * (0.07 + it.s * 0.09) * (0.7 + layer * 0.3), y = base + Math.sin((x - ox * par) * 0.006 + layer * 2) * H * 0.04 + 6;
        ctx.fillRect(x - s * 0.05, y - s * 0.3, s * 0.1, s * 0.3);
        for (let k = 0; k < 3; k++) { const yy = y - s * (0.2 + k * 0.3), ww = s * (0.34 - k * 0.08); ctx.beginPath(); ctx.moveTo(x - ww, yy); ctx.lineTo(x, yy - s * 0.48); ctx.lineTo(x + ww, yy); ctx.closePath(); ctx.fill(); }
      });
    }
    for (const it of d.items) {                        // lucioles
      const x = wrap(it.x * W * 1.2 + Math.sin(frame * 0.011 + it.k * 20) * 30 + ox * 1.4, W * 1.2) - W * 0.1, y = H * (0.3 + it.y * 0.65) + Math.cos(frame * 0.013 + it.s * 20) * 18;
      const a = Math.max(0, Math.sin(frame * 0.04 + it.k * 40)); if (a < 0.05) continue;
      ctx.globalAlpha = a * 0.8; bgGlow(ctx, x, y, 7, 'rgba(253,240,150,0.9)'); ctx.fillStyle = '#fffbe0'; ctx.beginPath(); ctx.arc(x, y, 1.3, 0, TAU); ctx.fill();
    }
    ctx.globalAlpha = 1;
  } else if (deco === 'crystals') {                    // grotte aux cristaux
    ctx.save(); ctx.fillStyle = '#8be0d4';
    for (let i = 0; i < 4; i++) { ctx.globalAlpha = 0.05 + 0.02 * Math.sin(frame * 0.01 + i); const x = W * (0.12 + i * 0.26) + ox * 0.5; ctx.beginPath(); ctx.moveTo(x, -10); ctx.lineTo(x + W * 0.09, -10); ctx.lineTo(x - W * 0.12, H + 10); ctx.lineTo(x - W * 0.3, H + 10); ctx.closePath(); ctx.fill(); }
    ctx.restore();
    bgGlow(ctx, W * 0.5 + ox * 0.3, H * 1.05 + oy * 0.3, H * 0.8, 'rgba(139,224,212,0.4)');
    ctx.fillStyle = 'rgba(2,12,24,0.6)'; ctx.beginPath(); ctx.moveTo(-10, -10);       // voûte et stalactites
    for (let i = 0; i <= 14; i++) { const it = d.items[i % d.items.length], x = (i / 14) * (W + 200) - 100 + ox * 0.7; ctx.lineTo(x - W * 0.03, H * 0.04); ctx.lineTo(x, H * (0.06 + it.s * 0.16)); ctx.lineTo(x + W * 0.03, H * 0.04); }
    ctx.lineTo(W + 10, -10); ctx.closePath(); ctx.fill();
    for (const it of d.items) {
      const par = 0.5 + it.s, x = wrap(it.x * W * 1.3 + ox * par, W * 1.3) - W * 0.15, y = H * (0.15 + it.y * 0.75) + Math.sin(frame * 0.01 + it.k * 7) * 8 + oy * par, s = 12 + it.s * 38, a = 0.1 + it.s * 0.28;
      ctx.save(); ctx.translate(x, y); ctx.rotate((it.k - 0.5) * 0.7);
      ctx.fillStyle = `rgba(139,224,212,${a})`; ctx.beginPath(); ctx.moveTo(0, -s * 1.7); ctx.lineTo(s * 0.55, -s * 0.5); ctx.lineTo(s * 0.4, s * 1.2); ctx.lineTo(0, s * 1.7); ctx.lineTo(-s * 0.4, s * 1.2); ctx.lineTo(-s * 0.55, -s * 0.5); ctx.closePath(); ctx.fill();
      ctx.fillStyle = `rgba(230,255,250,${a * 0.8})`; ctx.beginPath(); ctx.moveTo(0, -s * 1.7); ctx.lineTo(-s * 0.55, -s * 0.5); ctx.lineTo(-s * 0.4, s * 1.2); ctx.lineTo(-s * 0.1, s * 1.0); ctx.lineTo(-s * 0.15, -s * 0.5); ctx.closePath(); ctx.fill();
      ctx.fillStyle = `rgba(3,17,31,${a * 0.9})`; ctx.beginPath(); ctx.moveTo(0, -s * 1.7); ctx.lineTo(s * 0.55, -s * 0.5); ctx.lineTo(s * 0.4, s * 1.2); ctx.lineTo(s * 0.2, s * 0.9); ctx.lineTo(s * 0.25, -s * 0.5); ctx.closePath(); ctx.fill();
      ctx.restore();
      const a2 = Math.abs(Math.sin(frame * 0.03 + it.k * 30)); ctx.globalAlpha = a2 * 0.6; ctx.fillStyle = '#e6fffa';
      ctx.beginPath(); ctx.arc(wrap(it.y * W * 1.2 + ox * 1.5 + frame * 0.1 * it.s, W * 1.2) - W * 0.1, H * it.x + Math.sin(frame * 0.02 + it.k * 9) * 10, 1 + it.s, 0, TAU); ctx.fill(); ctx.globalAlpha = 1;
    }
  } else if (deco === 'moons') {                       // nuit aux deux lunes
    stars(1);
    for (let i = 0; i < 2; i++) {                      // aurore
      ctx.beginPath();
      for (let x = -20; x <= W + 20; x += 20) { const y = H * (0.3 + i * 0.12) + Math.sin(x * 0.006 + frame * 0.006 + i * 2) * H * 0.06 + Math.sin(x * 0.015 - frame * 0.004) * H * 0.02 + oy * 0.3; if (x === -20) ctx.moveTo(x, y); else ctx.lineTo(x, y); }
      ctx.strokeStyle = i ? 'rgba(196,181,253,0.13)' : 'rgba(249,168,212,0.13)'; ctx.lineWidth = H * (0.12 - i * 0.04); ctx.lineCap = 'round'; ctx.stroke();
    }
    const m1x = W * 0.24 + ox, m1y = H * 0.3 + oy, r1 = H * 0.15;
    bgGlow(ctx, m1x, m1y, r1 * 2.6, 'rgba(255,200,235,0.4)');
    ctx.save(); ctx.beginPath(); ctx.arc(m1x, m1y, r1, 0, TAU); ctx.fillStyle = '#ffe1f0'; ctx.fill(); ctx.clip();
    ctx.fillStyle = 'rgba(190,120,170,0.35)'; for (const [cx, cy, cr] of [[-0.3, -0.2, 0.22], [0.25, 0.3, 0.3], [0.4, -0.35, 0.14], [-0.45, 0.4, 0.16], [0, 0, 0.1]]) { ctx.beginPath(); ctx.arc(m1x + cx * r1, m1y + cy * r1, cr * r1, 0, TAU); ctx.fill(); }
    ctx.fillStyle = 'rgba(60,20,80,0.35)'; ctx.beginPath(); ctx.arc(m1x + r1 * 0.5, m1y + r1 * 0.25, r1 * 1.15, 0, TAU); ctx.rect(m1x - r1 * 2, m1y - r1 * 2, r1 * 4, r1 * 4); ctx.fill('evenodd');
    ctx.restore();
    const m2x = W * 0.36 + ox * 1.2, m2y = H * 0.19 + oy * 1.2, r2 = H * 0.065;
    bgGlow(ctx, m2x, m2y, r2 * 2.4, 'rgba(196,181,253,0.4)'); ctx.fillStyle = '#d6c8ff'; ctx.beginPath(); ctx.arc(m2x, m2y, r2, 0, TAU); ctx.fill();
    ctx.fillStyle = 'rgba(90,60,150,0.4)'; ctx.beginPath(); ctx.arc(m2x + r2 * 0.25, m2y - r2 * 0.2, r2 * 0.3, 0, TAU); ctx.fill();
    clouds(0.05, 0.3);
    d.items.slice(0, 7).forEach((it, i) => {            // îlots lointains
      const par = 0.8 + it.s * 1.4, x = wrap(it.x * (W + 400) + ox * par, W + 400) - 200, y = H * (0.5 + it.y * 0.4) + Math.sin(frame * 0.008 + i) * 5 + oy * par, s = W * (0.03 + it.s * 0.05);
      ctx.fillStyle = `rgba(26,11,46,${0.4 + it.s * 0.4})`;
      ctx.beginPath(); ctx.moveTo(x - s, y); ctx.lineTo(x + s, y); ctx.lineTo(x + s * 0.5, y + s * 0.5); ctx.lineTo(x + s * 0.1, y + s * (0.9 + it.k * 0.5)); ctx.lineTo(x - s * 0.5, y + s * 0.45); ctx.closePath(); ctx.fill();
      ctx.fillStyle = 'rgba(196,181,253,0.25)'; ctx.fillRect(x - s, y - 2, s * 2, 2);
    });
  } else {                                             // orbite
    bgGlow(ctx, W * 0.2 + ox * 0.3, H * 0.3 + oy * 0.3, H * 0.7, 'rgba(96,60,180,0.28)'); bgGlow(ctx, W * 0.62 + ox * 0.3, H * 0.15 + oy * 0.3, H * 0.6, 'rgba(20,120,150,0.22)');
    stars(1);
    const sh = frame % 420; if (sh < 26) { const k = sh / 26, x = W * (0.2 + 0.5 * ((frame - sh) % 7) / 7) + k * W * 0.25, y = H * 0.1 + k * H * 0.16; const sg = ctx.createLinearGradient(x - W * 0.08, y - H * 0.05, x, y); sg.addColorStop(0, 'rgba(255,255,255,0)'); sg.addColorStop(1, `rgba(255,255,255,${0.9 * Math.sin(k * Math.PI)})`); ctx.strokeStyle = sg; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(x - W * 0.08, y - H * 0.05); ctx.lineTo(x, y); ctx.stroke(); }
    const px = W * 0.78 + ox, py = H * 0.95 + oy, pr = H * 0.5;
    bgGlow(ctx, px, py, pr * 1.5, 'rgba(251,191,36,0.3)');
    const ring = front => { ctx.strokeStyle = 'rgba(253,224,160,0.5)'; ctx.lineWidth = pr * 0.07; ctx.beginPath(); ctx.ellipse(px, py, pr * 1.55, pr * 0.34, -0.22, front ? 0 : Math.PI, front ? Math.PI : TAU); ctx.stroke(); ctx.strokeStyle = 'rgba(255,255,255,0.25)'; ctx.lineWidth = pr * 0.02; ctx.beginPath(); ctx.ellipse(px, py, pr * 1.72, pr * 0.39, -0.22, front ? 0 : Math.PI, front ? Math.PI : TAU); ctx.stroke(); };
    ring(false);
    ctx.save(); ctx.beginPath(); ctx.arc(px, py, pr, 0, TAU); const pg = ctx.createLinearGradient(px - pr, py - pr, px + pr * 0.6, py + pr * 0.6); pg.addColorStop(0, '#fcd34d'); pg.addColorStop(0.5, '#d97706'); pg.addColorStop(1, '#451a03'); ctx.fillStyle = pg; ctx.fill(); ctx.clip();
    ctx.strokeStyle = 'rgba(255,255,255,0.12)'; ctx.lineWidth = pr * 0.06; for (let i = 0; i < 5; i++) { ctx.beginPath(); ctx.ellipse(px, py - pr * (0.75 - i * 0.24), pr * 1.2, pr * 0.2, -0.22, 0, TAU); ctx.stroke(); }
    ctx.restore();
    ring(true);
  }
  const vg = ctx.createRadialGradient(W / 2, H / 2, Math.min(W, H) * 0.45, W / 2, H / 2, Math.max(W, H) * 0.75);
  vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, 'rgba(0,0,0,0.42)'); ctx.fillStyle = vg; ctx.fillRect(0, 0, W, H);
}
// Contour de la coque du terrain (le même biseau que la collision).
function hullPath(ctx, m) {
  ctx.beginPath(); ctx.moveTo(m.x1 - 8, 3); ctx.lineTo(m.x2 + 8, 3); ctx.lineTo(m.x2 + 6, m.lip * 0.7); ctx.lineTo(m.x2 - 6, m.lip + 4);
  ctx.lineTo(m.x2 - m.ins, m.depth); ctx.lineTo(m.x1 + m.ins, m.depth); ctx.lineTo(m.x1 + 6, m.lip + 4); ctx.lineTo(m.x1 - 6, m.lip * 0.7); ctx.closePath();
}
function drawStage(ctx, g) {
  const m = g.main, L = g.stage.look, deco = L.deco, d = decoFor(g.stage), fr = g.frame, cx = (m.x1 + m.x2) / 2;
  const under = x => m.lip + (m.depth - m.lip) * clamp(Math.min(x - m.x1, m.x2 - x) / m.ins, 0, 1);
  // ce qui pend sous la coque
  for (const it of d.hull) {
    const x = m.x1 + 40 + it.x * (m.x2 - m.x1 - 80), y = under(x) - 3, s = 10 + it.s * 26;
    if (deco === 'crystals') {
      ctx.fillStyle = shade(L.top, -0.1); ctx.globalAlpha = 0.85; ctx.beginPath(); ctx.moveTo(x - s * 0.3, y); ctx.lineTo(x + s * 0.3, y); ctx.lineTo(x + s * 0.12, y + s * 1.3); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#ffffff'; ctx.globalAlpha = 0.35; ctx.beginPath(); ctx.moveTo(x - s * 0.3, y); ctx.lineTo(x - s * 0.05, y); ctx.lineTo(x + s * 0.12, y + s * 1.3); ctx.closePath(); ctx.fill(); ctx.globalAlpha = 1;
    } else if (deco === 'forest') {
      ctx.strokeStyle = it.k > 0.5 ? '#2f5d3a' : '#4a3b2a'; ctx.lineWidth = 2.5; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(x, y);
      const sw = Math.sin(fr * 0.02 + it.k * 9) * 4; ctx.quadraticCurveTo(x + sw * 0.4, y + s * 0.8, x + sw, y + s * 1.6); ctx.stroke();
      if (it.k > 0.5) { ctx.fillStyle = '#86efac'; ctx.beginPath(); ctx.ellipse(x + sw, y + s * 1.6, 3.5, 2, 0.5, 0, TAU); ctx.fill(); }
    } else if (deco === 'stars') {
      if (it.k > 0.55) continue;
      ctx.fillStyle = '#27272a'; ctx.fillRect(x - 5, y - 2, 10, s * 0.5 + 6); ctx.fillStyle = it.k > 0.3 ? '#93c5fd' : '#fbbf24'; ctx.globalAlpha = 0.5 + 0.5 * Math.sin(fr * 0.08 + it.k * 30); ctx.fillRect(x - 2, y + s * 0.5, 4, 3); ctx.globalAlpha = 1;
    } else {
      ctx.fillStyle = shade(L.rock, -0.35); ctx.beginPath(); ctx.moveTo(x - s * 0.35, y); ctx.lineTo(x + s * 0.35, y); ctx.lineTo(x + s * 0.05, y + s * (0.7 + it.k * 0.6)); ctx.closePath(); ctx.fill();
    }
  }
  if (deco === 'stars') {                              // réacteurs
    for (const sx of [-0.45, 0.45]) { const x = cx + sx * (m.x2 - m.x1) * 0.5 * 0.6, y = under(x), fl = 26 + Math.sin(fr * 0.5 + sx * 9) * 6; const fg = ctx.createLinearGradient(0, y, 0, y + fl + 20); fg.addColorStop(0, 'rgba(255,255,255,0.95)'); fg.addColorStop(0.3, 'rgba(147,197,253,0.8)'); fg.addColorStop(1, 'rgba(147,197,253,0)'); ctx.fillStyle = fg; ctx.beginPath(); ctx.moveTo(x - 16, y); ctx.lineTo(x + 16, y); ctx.lineTo(x, y + fl + 20); ctx.closePath(); ctx.fill(); ctx.fillStyle = '#18181b'; rr(ctx, x - 20, y - 8, 40, 12, 3); ctx.fill(); }
  }
  // coque
  const gr = ctx.createLinearGradient(0, 0, 0, m.depth);
  gr.addColorStop(0, shade(L.rock, 0.12)); gr.addColorStop(0.35, L.rock); gr.addColorStop(1, shade(L.rock, -0.6));
  ctx.fillStyle = gr; hullPath(ctx, m); ctx.fill();
  ctx.save(); hullPath(ctx, m); ctx.clip();
  ctx.fillStyle = 'rgba(255,255,255,0.07)'; ctx.beginPath(); ctx.moveTo(m.x1 - 8, 0); ctx.lineTo(cx - 40, 0); ctx.lineTo(m.x1 + m.ins, m.depth); ctx.lineTo(m.x1 - 8, m.lip); ctx.closePath(); ctx.fill();      // pan éclairé
  ctx.fillStyle = 'rgba(0,0,0,0.2)'; ctx.beginPath(); ctx.moveTo(m.x2 + 8, 0); ctx.lineTo(cx + 120, 0); ctx.lineTo(m.x2 - m.ins, m.depth); ctx.lineTo(m.x2 + 8, m.lip); ctx.closePath(); ctx.fill();           // pan dans l'ombre
  if (deco === 'stars') {                              // plaques de métal et hublots
    ctx.strokeStyle = 'rgba(0,0,0,0.35)'; ctx.lineWidth = 2;
    for (let x = m.x1 + 50; x < m.x2; x += 86) { ctx.beginPath(); ctx.moveTo(x, 24); ctx.lineTo(x + (x < cx ? 22 : -22), m.depth); ctx.stroke(); }
    ctx.beginPath(); ctx.moveTo(m.x1, 62); ctx.lineTo(m.x2, 62); ctx.stroke();
    for (let x = m.x1 + 120; x < m.x2 - 100; x += 86) { ctx.fillStyle = '#0b1220'; ctx.beginPath(); ctx.arc(x, 44, 8, 0, TAU); ctx.fill(); ctx.fillStyle = `rgba(251,191,36,${0.5 + 0.4 * Math.sin(fr * 0.03 + x)})`; ctx.beginPath(); ctx.arc(x, 44, 5, 0, TAU); ctx.fill(); }
  } else {                                             // strates et fissures
    ctx.strokeStyle = 'rgba(0,0,0,0.22)'; ctx.lineWidth = 3; ctx.lineJoin = 'round';
    for (const k of [0.42, 0.72]) { ctx.beginPath(); ctx.moveTo(m.x1 - 10, m.lip * k + 16); ctx.lineTo(m.x1 + m.ins * k, 24 + (m.depth - 30) * k); ctx.lineTo(m.x2 - m.ins * k, 24 + (m.depth - 30) * k); ctx.lineTo(m.x2 + 10, m.lip * k + 16); ctx.stroke(); }
    ctx.strokeStyle = 'rgba(255,255,255,0.06)'; ctx.lineWidth = 2;
    for (const it of d.hull) { const x = m.x1 + 30 + it.x * (m.x2 - m.x1 - 60), y = 26 + it.s * 40; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + (it.k - 0.5) * 30, y + 14 + it.s * 18); ctx.lineTo(x + (it.k - 0.5) * 12, y + 30 + it.s * 26); ctx.stroke(); }
    if (deco === 'crystals' || deco === 'moons') { ctx.fillStyle = L.top; for (const it of d.hull) { ctx.globalAlpha = 0.25 + 0.25 * Math.sin(fr * 0.04 + it.k * 20); const x = m.x1 + 30 + it.s * (m.x2 - m.x1 - 60), y = 30 + it.x * 60; ctx.beginPath(); ctx.moveTo(x, y - 5); ctx.lineTo(x + 3, y); ctx.lineTo(x, y + 5); ctx.lineTo(x - 3, y); ctx.closePath(); ctx.fill(); } ctx.globalAlpha = 1; }
  }
  if (deco !== 'stars') {                              // assise de pierres taillées sous le plateau
    for (let row = 0; row < 2; row++) {
      const y0 = 22 + row * 15, off = row ? 31 : 0;
      for (let x = m.x1 - 20 + off; x < m.x2 + 20; x += 62) {
        const k = ((Math.sin(x * 12.9898 + row * 78.233) * 43758.5453) % 1 + 1) % 1;
        ctx.fillStyle = k > 0.5 ? 'rgba(255,255,255,0.055)' : 'rgba(0,0,0,0.10)'; rr(ctx, x + 2, y0 + 2, 58, 11, 3); ctx.fill();
        ctx.fillStyle = 'rgba(255,255,255,0.10)'; ctx.fillRect(x + 5, y0 + 2.5, 52, 1.2);
      }
    }
    const sh2 = ctx.createLinearGradient(0, 20, 0, 60); sh2.addColorStop(0, 'rgba(0,0,0,0.3)'); sh2.addColorStop(1, 'rgba(0,0,0,0)'); ctx.fillStyle = sh2; ctx.fillRect(m.x1 - 10, 20, m.x2 - m.x1 + 20, 40);
  }
  const rim = ctx.createLinearGradient(m.x1, 0, m.x2, 0), lc = (LIGHTS[deco] || { col: '#ffffff', dir: 1 });   // lumière du décor sur un flanc
  rim.addColorStop(lc.dir > 0 ? 1 : 0, lc.col); rim.addColorStop(lc.dir > 0 ? 0.62 : 0.38, 'rgba(0,0,0,0)'); rim.addColorStop(lc.dir > 0 ? 0 : 1, 'rgba(0,0,0,0)');
  ctx.globalAlpha = 0.22; ctx.fillStyle = rim; ctx.fillRect(m.x1 - 10, 0, m.x2 - m.x1 + 20, m.depth); ctx.globalAlpha = 1;
  ctx.restore();
  ctx.strokeStyle = 'rgba(0,0,0,0.45)'; ctx.lineWidth = 2.5; ctx.lineJoin = 'round'; hullPath(ctx, m); ctx.stroke();
  // dessus
  ctx.fillStyle = shade(L.rock, -0.55); rr(ctx, m.x1 - 10, 0, m.x2 - m.x1 + 20, 22, 7); ctx.fill();
  const tg = ctx.createLinearGradient(0, 0, 0, 8); tg.addColorStop(0, shade(L.top, 0.25)); tg.addColorStop(1, shade(L.top, -0.2));
  ctx.fillStyle = tg; rr(ctx, m.x1 - 10, 0, m.x2 - m.x1 + 20, 8, 4); ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.55)'; ctx.fillRect(m.x1 - 4, 0, m.x2 - m.x1 + 8, 1.6);
  ctx.fillStyle = 'rgba(0,0,0,0.25)'; for (let x = m.x1 + 40; x < m.x2 - 20; x += 80) ctx.fillRect(x, 9, 2, 10);
  if (deco === 'forest' || deco === 'peaks') {         // mousse qui retombe du bord, petites fleurs
    ctx.fillStyle = shade(L.top, -0.28);
    for (const it of d.hull) { const x = m.x1 + 10 + it.s * (m.x2 - m.x1 - 20), wd = 8 + it.k * 12, ln = 5 + it.x * 11; ctx.beginPath(); ctx.moveTo(x - wd, 7); ctx.quadraticCurveTo(x, 7 + ln * 2, x + wd, 7); ctx.closePath(); ctx.fill(); }
    for (const it of d.hull) { if (it.k < 0.45) continue; const x = m.x1 + 30 + it.x * (m.x2 - m.x1 - 60), sw = Math.sin(fr * 0.03 + it.k * 12) * 1.5; ctx.strokeStyle = shade(L.top, -0.2); ctx.lineWidth = 1.4; ctx.beginPath(); ctx.moveTo(x + 9, 1); ctx.lineTo(x + 9 + sw, -7); ctx.stroke(); ctx.fillStyle = it.s > 0.5 ? '#fde68a' : '#fbcfe8'; ctx.beginPath(); ctx.arc(x + 9 + sw, -8, 2.2, 0, TAU); ctx.fill(); ctx.fillStyle = '#ffffff'; ctx.beginPath(); ctx.arc(x + 9 + sw, -8, 0.9, 0, TAU); ctx.fill(); }
    ctx.strokeStyle = shade(L.top, deco === 'forest' ? 0 : -0.1); ctx.lineWidth = 2; ctx.lineCap = 'round';
    for (const it of d.hull) { const x = m.x1 + 16 + it.x * (m.x2 - m.x1 - 32), sw = Math.sin(fr * 0.03 + it.k * 12) * 2; for (let b = -1; b <= 1; b++) { ctx.beginPath(); ctx.moveTo(x + b * 3, 1); ctx.lineTo(x + b * 5 + sw, -5 - it.s * 5 + Math.abs(b) * 2); ctx.stroke(); } }
  }
  for (const s of [-1, 1]) {                           // balises de rebord
    const ex = s < 0 ? m.x1 : m.x2, pulse = 0.6 + 0.4 * Math.sin(fr * 0.07 + s);
    ctx.globalAlpha = 0.35 * pulse; bgGlow(ctx, ex + s * 4, 10, 22, L.top); ctx.globalAlpha = 1;
    ctx.fillStyle = '#ffffff'; rr(ctx, ex + s * 4 - 3, 4, 6, 12, 3); ctx.fill(); ctx.fillStyle = L.top; ctx.globalAlpha = pulse; rr(ctx, ex + s * 4 - 1.8, 5.5, 3.6, 9, 1.8); ctx.fill(); ctx.globalAlpha = 1;
  }
  for (const p of g.plats) {
    const pc = (p.x1 + p.x2) / 2;
    if (p.temp) {                                      // passerelle éphémère : une lame de lumière crantée qui s'efface
      const a = p.temp < 60 ? 0.35 + 0.65 * Math.abs(Math.sin(p.temp * 0.25)) : 1, col = colorsOf(g.fighters[p.owner]).accent;
      ctx.save(); ctx.globalAlpha = 0.3 * a; bgGlow(ctx, pc, p.y + 6, p.w * 0.55, col); ctx.globalAlpha = 0.85 * a;
      ctx.fillStyle = col; rr(ctx, p.x1, p.y, p.w, 7, 3.5); ctx.fill(); ctx.fillStyle = '#ffffff'; ctx.fillRect(p.x1 + 4, p.y, p.w - 8, 1.6);
      ctx.fillStyle = col; for (let x = p.x1 + 8 + (fr * 0.5) % 16; x < p.x2 - 10; x += 16) ctx.fillRect(x, p.y + 7, 8, 4);
      ctx.globalAlpha = 0.9 * a; ctx.fillStyle = '#ffffff'; ctx.fillRect(p.x1 + 6, p.y + 12, (p.w - 12) * p.temp / p.max, 1.5); ctx.restore();
      continue;
    }
    if (p.base.moveRange) { const fl = 10 + Math.sin(fr * 0.6) * 3; const fg = ctx.createLinearGradient(0, p.y + 14, 0, p.y + 22 + fl); fg.addColorStop(0, 'rgba(255,255,255,0.9)'); fg.addColorStop(1, 'rgba(147,197,253,0)'); ctx.fillStyle = fg; for (const o of [-0.3, 0.3]) { ctx.beginPath(); ctx.moveTo(pc + o * p.w - 7, p.y + 14); ctx.lineTo(pc + o * p.w + 7, p.y + 14); ctx.lineTo(pc + o * p.w - p.vx * 3, p.y + 22 + fl); ctx.closePath(); ctx.fill(); } }
    ctx.globalAlpha = 0.22; bgGlow(ctx, pc, p.y + 16, p.w * 0.5, L.top); ctx.globalAlpha = 1;
    ctx.fillStyle = shade(L.rock, -0.45); ctx.beginPath(); ctx.moveTo(p.x1 + 6, p.y + 6); ctx.lineTo(p.x2 - 6, p.y + 6); ctx.lineTo(p.x2 - 26, p.y + 19); ctx.lineTo(p.x1 + 26, p.y + 19); ctx.closePath(); ctx.fill();
    ctx.fillStyle = shade(L.rock, -0.2); rr(ctx, p.x1, p.y, p.w, 12, 6); ctx.fill();
    ctx.fillStyle = tg; rr(ctx, p.x1, p.y, p.w, 5.5, 2.75); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.5)'; ctx.fillRect(p.x1 + 4, p.y, p.w - 8, 1.3);
  }
}

// Dessins portés par un combattant : rayon de découpe, ancre au bout de sa chaîne, bulle qui l'enferme.
function drawOver(ctx, f, g) {
  if (f.state === 'dead') return;
  const h = f.ch.h, m = f.state === 'attack' && f.move, L = colorsOf(f), d = f.facing;
  if (f.state === 'bubble') {
    const r = h * 0.72, wb = 1 + 0.05 * Math.sin(g.frame * 0.35), k = clamp(f.t / Math.max(1, f.stun), 0, 1);
    ctx.save(); ctx.translate(f.x, f.y - h * 0.5); ctx.scale(wb, 2 - wb);
    ctx.fillStyle = 'rgba(170,230,255,0.2)'; ctx.strokeStyle = k > 0.75 && g.frame % 6 < 3 ? '#ffffff' : 'rgba(255,255,255,0.8)'; ctx.lineWidth = 2.4; ctx.beginPath(); ctx.arc(0, 0, r, 0, TAU); ctx.fill(); ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,0.8)'; ctx.beginPath(); ctx.ellipse(-r * 0.42, -r * 0.48, r * 0.2, r * 0.1, -0.6, 0, TAU); ctx.fill(); ctx.restore();
  }
  if (f.haste > 0 && (f.haste > 60 || g.frame % 8 < 5)) {                        // jeu de jambes : deux chevrons aux pieds tant que l'élan dure (ils clignotent à la fin)
    ctx.save(); ctx.strokeStyle = L.accent; ctx.lineWidth = 3; ctx.lineCap = 'round'; ctx.lineJoin = 'round'; ctx.globalAlpha = 0.85;
    for (let i = 0; i < 2; i++) { const x = f.x - d * (f.ch.w * 0.5 + 6 + i * 11 + (g.frame % 12) * 0.5), y = f.y - 9; ctx.globalAlpha = 0.85 - i * 0.35; ctx.beginPath(); ctx.moveTo(x - d * 6, y - 7); ctx.lineTo(x, y); ctx.lineTo(x - d * 6, y + 7); ctx.stroke(); }
    ctx.restore();
  }
  if (m && m.parts && m.parts[0] && m.parts[0].doom && f.mt >= 9 && f.mt <= 18) {   // la paume qui pose le sceau : un anneau dans la main, de la couleur du sceau
    const k = (f.mt - 9) / 9, x = f.x + d * 62, y = f.y - 46; ctx.save(); ctx.strokeStyle = L.accent; ctx.globalAlpha = 0.9 * (1 - k * 0.7); ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(x, y, 8 + 18 * k, 0, TAU); ctx.stroke(); ctx.beginPath(); ctx.arc(x, y, 4 + 8 * k, 0, TAU); ctx.stroke(); ctx.restore();
  }
  if (f.doom) {                                                                // paume différée : un sceau sur la poitrine, dont l'anneau se referme jusqu'à l'éclat
    const k = clamp(f.doom.t / f.doom.max, 0, 1), x = f.x, y = f.y - h * 0.55, hot = f.doom.t < 30 && g.frame % 6 < 3, col = hot ? '#ffffff' : colorsOf(g.fighters[f.doom.by]).accent;
    ctx.save(); ctx.strokeStyle = col; ctx.lineWidth = 3; ctx.globalAlpha = 0.9; ctx.beginPath(); ctx.arc(x, y, 9 + 26 * k, 0, TAU); ctx.stroke();
    ctx.fillStyle = col; ctx.beginPath(); ctx.arc(x, y, 5 + 2 * Math.sin(g.frame * 0.4), 0, TAU); ctx.fill();
    ctx.lineWidth = 2; ctx.globalAlpha = 0.6; for (let i = 0; i < 4; i++) { const a = g.frame * 0.06 + i * TAU / 4; ctx.beginPath(); ctx.moveTo(x + Math.cos(a) * 9, y + Math.sin(a) * 9); ctx.lineTo(x + Math.cos(a) * 15, y + Math.sin(a) * 15); ctx.stroke(); }
    ctx.restore();
  }
  if (m && m.beam && f.mt >= m.beam[0] && f.mt <= m.beam[1]) {                 // rayon : un trait blanc gainé de couleur, qui vibre
    const x0 = f.x + d * m.beam[2], x1 = f.x + d * m.beam[4], y = f.y - m.beam[3], last = f.mt >= m.beam[1] - 4, wd = (last ? 15 : 8) + Math.sin(g.frame * 1.7) * 2.5;
    ctx.save(); ctx.lineCap = 'round'; ctx.globalAlpha = 0.35; ctx.strokeStyle = L.accent; ctx.lineWidth = wd * 2.2; ctx.beginPath(); ctx.moveTo(x0, y); ctx.lineTo(x1, y); ctx.stroke();
    ctx.globalAlpha = 0.9; ctx.lineWidth = wd; ctx.beginPath(); ctx.moveTo(x0, y); ctx.lineTo(x1, y); ctx.stroke();
    ctx.strokeStyle = '#ffffff'; ctx.lineWidth = wd * 0.42; ctx.beginPath(); ctx.moveTo(x0, y); ctx.lineTo(x1, y); ctx.stroke();
    ctx.fillStyle = '#ffffff'; ctx.beginPath(); ctx.arc(x0, y, wd * 0.9, 0, TAU); ctx.fill(); ctx.restore();
    if (g.frame % 2 === 0) addPart({ kind: 'spark', x: x1 + rnd(-6, 6), y: y + rnd(-6, 6), vx: d * rnd(1, 4), vy: rnd(-3, 3), life: 8, max: 8, col: g.frame % 4 ? L.accent : '#ffffff', size: rnd(2, 4) });
  }
  if (m && m.blastFx && f.mt >= 5 && f.mt <= m.blastFx[1] + 12) {             // tromblon : canon évasé au bout du bras tendu, il se cabre au départ du coup
    const kick = f.mt >= m.blastFx[0] && f.mt < m.blastFx[0] + 6 ? -0.35 * (1 - (f.mt - m.blastFx[0]) / 6) : 0, k = clamp((f.mt - 5) / 5, 0, 1) * clamp((m.blastFx[1] + 12 - f.mt) / 5, 0, 1);
    ctx.save(); ctx.translate(f.x + d * (m.blastFx[2] - 22), f.y - m.blastFx[3]); ctx.scale(d * k, k); ctx.rotate(kick); ctx.lineJoin = 'round'; ctx.strokeStyle = '#10121a'; ctx.lineWidth = 2.2;
    ctx.fillStyle = '#6a4426'; ctx.beginPath(); ctx.moveTo(-9, -3); ctx.lineTo(4, -3); ctx.lineTo(4, 3); ctx.lineTo(-5, 4); ctx.lineTo(-10, 11); ctx.lineTo(-14, 9); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#9aa3b2'; ctx.beginPath(); ctx.moveTo(3, -3.5); ctx.lineTo(16, -3.5); ctx.lineTo(23, -7.5); ctx.lineTo(23, 7.5); ctx.lineTo(16, 3.5); ctx.lineTo(3, 3.5); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#e2b23a'; ctx.fillRect(6, -3.5, 3, 7); ctx.restore();
  }
  if (f.state === 'reel' && f.hook) {                                             // grappin : l'ancre (ou le kunai) file au coin du terrain, puis la chaîne (ou le fil) le hale
    const hk = f.hook, sd = f.ledgeSide, ex = sd < 0 ? g.main.x1 : g.main.x2, hx = f.x + d * 14, hy = f.y - h * 0.6, k = clamp(f.t / hk.wait, 0, 1), ax = lerp(hx, ex, k), ay = lerp(hy, 0, k);
    ctx.save(); ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    if (hk.kind === 'anchor') {
      ctx.strokeStyle = '#10121a'; ctx.lineWidth = 4.5; ctx.setLineDash([5, 4]); ctx.beginPath(); ctx.moveTo(hx, hy); ctx.lineTo(ax, ay); ctx.stroke();
      ctx.strokeStyle = '#aab3c2'; ctx.lineWidth = 2.2; ctx.stroke(); ctx.setLineDash([]);
      ctx.translate(ax, ay + 4); ctx.scale(d, 1); ctx.rotate(k < 1 ? Math.atan2(ay - hy, (ax - hx) * d) + Math.PI / 2 : 0.5);
      for (const [col, lw] of [['#10121a', 9], ['#7b8494', 5]]) { ctx.strokeStyle = col; ctx.lineWidth = lw;
        ctx.beginPath(); ctx.moveTo(0, -22); ctx.lineTo(0, 8); ctx.moveTo(-9, -15); ctx.lineTo(9, -15); ctx.moveTo(-17, -4); ctx.quadraticCurveTo(-13, 12, 0, 9); ctx.quadraticCurveTo(13, 12, 17, -4); ctx.stroke();
        ctx.beginPath(); ctx.arc(0, -26, 4, 0, TAU); ctx.stroke(); }
    } else {
      ctx.strokeStyle = 'rgba(255,255,255,0.8)'; ctx.lineWidth = 1.6; ctx.beginPath(); ctx.moveTo(hx, hy); ctx.lineTo(ax, ay); ctx.stroke();
      ctx.translate(ax, ay); ctx.rotate(Math.atan2(0 - hy, ex - hx)); ctx.fillStyle = '#e5e7eb'; ctx.strokeStyle = '#10121a'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(12, 0); ctx.lineTo(-4, -6); ctx.lineTo(-10, 0); ctx.lineTo(-4, 6); ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.strokeStyle = L.accent; ctx.lineWidth = 2.6; ctx.beginPath(); ctx.moveTo(-10, 0); ctx.lineTo(-17, 0); ctx.stroke();
    }
    ctx.restore();
    if (f.t === hk.wait && !f.frozen) for (let i = 0; i < 5; i++) addPart({ kind: 'spark', x: ex, y: 0, vx: rnd(-3, 3), vy: rnd(-4, -1), life: 9, max: 9, col: i % 2 ? '#ffd166' : '#ffffff', size: rnd(1.5, 3) });
  }
  if (m && m.anchor && f.mt >= m.anchor[0] && f.mt <= m.anchor[2] + 10) {      // ancre : elle part en cloche, se plante, puis la chaîne la ramène
    const [s, hit, e, reach] = m.anchor, hx = f.x + d * 16, hy = f.y - h * 0.62; let ax, ay, rot;
    if (f.mt <= hit) { const k = (f.mt - s) / (hit - s); ax = hx + d * (reach - 16) * k; ay = lerp(hy, f.y - 12, k) - Math.sin(k * Math.PI) * 78; rot = -1.2 + k * 1.2; }
    else if (f.mt <= e) { ax = f.x + d * reach; ay = f.y - 12; rot = 0; }
    else { const k = (f.mt - e) / 10; ax = lerp(f.x + d * reach, hx, k); ay = lerp(f.y - 12, hy, k) - Math.sin(k * Math.PI) * 20; rot = -k; }
    ctx.save(); ctx.strokeStyle = '#10121a'; ctx.lineWidth = 4.5; ctx.setLineDash([5, 4]); ctx.beginPath(); ctx.moveTo(hx, hy); ctx.quadraticCurveTo((hx + ax) / 2, Math.min(hy, ay) - (f.mt <= hit ? 26 : 4), ax, ay - 20); ctx.stroke();
    ctx.strokeStyle = '#aab3c2'; ctx.lineWidth = 2.2; ctx.stroke(); ctx.setLineDash([]);
    ctx.translate(ax, ay); ctx.scale(d, 1); ctx.rotate(rot); ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    for (const [col, lw] of [['#10121a', 9], ['#7b8494', 5]]) { ctx.strokeStyle = col; ctx.lineWidth = lw;
      ctx.beginPath(); ctx.moveTo(0, -22); ctx.lineTo(0, 8); ctx.moveTo(-9, -15); ctx.lineTo(9, -15); ctx.moveTo(-17, -4); ctx.quadraticCurveTo(-13, 12, 0, 9); ctx.quadraticCurveTo(13, 12, 17, -4); ctx.stroke();
      ctx.beginPath(); ctx.arc(0, -26, 4, 0, TAU); ctx.stroke(); }
    ctx.restore();
    if (f.mt === hit && !f.frozen) { for (let i = 0; i < 8; i++) addPart({ kind: 'dust', x: ax + rnd(-22, 22), y: f.y - 3, vx: rnd(-2.5, 2.5), vy: rnd(-2.2, -0.4), life: rnd(12, 20), max: 20, col: '#d6c7ad', size: rnd(7, 12) }); View.shake = Math.max(View.shake, 6); }
  }
}
function drawProj(ctx, p, g) {
  const L = colorsOf(g.fighters[p.owner]), d = sgn(p.vx) || 1;
  ctx.save(); ctx.translate(p.x, p.y); ctx.scale(d, 1);
  if (p.kind === 'arrow' || p.kind === 'dart') {      // flèche : elle suit sa course, pointe en avant
    const len = p.kind === 'arrow' ? 36 : 24, big = p.big || 0; ctx.rotate(Math.atan2(p.vy, Math.abs(p.vx) || 0.001));
    const gt = ctx.createLinearGradient(-len * 2.4, 0, 0, 0); gt.addColorStop(0, 'rgba(255,255,255,0)'); gt.addColorStop(1, big > 0.5 ? L.accent : 'rgba(255,255,255,0.55)');
    ctx.strokeStyle = gt; ctx.lineWidth = 3 + big * 5; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(-len * (1.6 + big), 0); ctx.lineTo(-len * 0.3, 0); ctx.stroke();
    ctx.strokeStyle = '#10121a'; ctx.lineWidth = 5; ctx.beginPath(); ctx.moveTo(-len * 0.6, 0); ctx.lineTo(len * 0.4, 0); ctx.stroke();
    ctx.strokeStyle = '#c9a26b'; ctx.lineWidth = 2.6; ctx.beginPath(); ctx.moveTo(-len * 0.6, 0); ctx.lineTo(len * 0.4, 0); ctx.stroke();
    ctx.fillStyle = '#e5e7eb'; ctx.strokeStyle = '#10121a'; ctx.lineWidth = 1.6; ctx.lineJoin = 'round'; ctx.beginPath(); ctx.moveTo(len * 0.62, 0); ctx.lineTo(len * 0.3, -5); ctx.lineTo(len * 0.3, 5); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.fillStyle = L.main; for (const s of [-1, 1]) { ctx.beginPath(); ctx.moveTo(-len * 0.6, 0); ctx.lineTo(-len * 0.72, s * 5.5); ctx.lineTo(-len * 0.42, s * 5.5); ctx.lineTo(-len * 0.36, 0); ctx.closePath(); ctx.fill(); ctx.stroke(); }
  } else if (p.kind === 'quake') {              // secousse : une vague de terre soulevée qui court au ras du sol, des éclats de pierre devant
    const gy = p.r * 0.8, fade = clamp(p.life / 10, 0, 1), k = 1 + 0.12 * Math.sin(p.t * 0.9);
    ctx.globalAlpha = fade; ctx.fillStyle = '#8b7355'; ctx.strokeStyle = '#10121a'; ctx.lineWidth = 2.2; ctx.lineJoin = 'round';
    ctx.beginPath(); ctx.moveTo(-46, gy); ctx.quadraticCurveTo(-24, gy - 8 * k, -10, gy - 20 * k); ctx.lineTo(2, gy - 40 * k); ctx.lineTo(9, gy - 22 * k); ctx.lineTo(18, gy - 30 * k); ctx.lineTo(24, gy - 12); ctx.lineTo(30, gy); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#c9b48f'; ctx.beginPath(); ctx.moveTo(-8, gy); ctx.lineTo(1, gy - 30 * k); ctx.lineTo(7, gy - 14 * k); ctx.lineTo(13, gy); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = L.accent; ctx.lineWidth = 3; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(30, gy - 2); ctx.lineTo(44, gy - 2); ctx.stroke(); ctx.globalAlpha = 1;
    if (p.t % 2 === 0 && !p.vy) addPart({ kind: 'dust', x: p.x - d * rnd(10, 40), y: p.y + gy - 3, vx: -d * rnd(0.3, 1.5), vy: rnd(-1.6, -0.4), life: 14, max: 14, col: '#d6c7ad', size: rnd(6, 11) });
  } else if (p.kind === 'clod') {               // motte de boue : une boule molle qui goutte
    ctx.rotate(p.t * 0.3); ctx.fillStyle = '#6b4a2b'; ctx.strokeStyle = '#10121a'; ctx.lineWidth = 2.2; ctx.lineJoin = 'round';
    ctx.beginPath(); for (let i = 0; i < 9; i++) { const a = i / 9 * TAU, r = p.r * (0.82 + 0.22 * Math.sin(i * 2.3)); ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r); } ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#8b6b47'; ctx.beginPath(); ctx.arc(-p.r * 0.25, -p.r * 0.3, p.r * 0.3, 0, TAU); ctx.fill();
    if (p.t % 4 === 0) addPart({ kind: 'spark', x: p.x, y: p.y, vx: rnd(-1, 1), vy: rnd(0.5, 2), life: 10, max: 10, col: '#6b4a2b', size: rnd(3, 5) });
  } else if (p.kind === 'mud') {                // flaque de boue : étalée sur le sol, des bulles crèvent à la surface ; elle clignote avant de sécher
    const gy = p.r * 0.55, grow = clamp(p.t / 10, 0.15, 1), rx = p.r * grow, ry = 9 * grow;
    if (p.life < 70 && p.life % 12 < 6) ctx.globalAlpha = 0.45;
    ctx.fillStyle = '#5a3d22'; ctx.strokeStyle = '#10121a'; ctx.lineWidth = 2; ctx.beginPath(); ctx.ellipse(0, gy, rx, ry, 0, 0, TAU); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#7a5a36'; ctx.beginPath(); ctx.ellipse(-rx * 0.2, gy - 2, rx * 0.62, ry * 0.5, 0, 0, TAU); ctx.fill();
    ctx.fillStyle = '#a58560'; for (let i = 0; i < 3; i++) { const ph = (p.t * 0.03 + i * 0.37) % 1, bx = (i - 1) * rx * 0.5 + Math.sin(i * 5 + Math.floor(p.t * 0.03 + i * 0.37)) * 8; ctx.beginPath(); ctx.arc(bx, gy - 3 - ph * 4, 1.5 + 3 * ph, 0, TAU); ctx.fill(); }
    ctx.globalAlpha = 1;
  } else if (p.kind === 'shuriken') {           // shuriken : étoile à quatre branches qui tourne ; elle clignote avant de tomber
    if (p.life < 30 && p.life % 8 < 4) ctx.globalAlpha = 0.45;
    if (!p.vx) { ctx.strokeStyle = 'rgba(255,255,255,0.35)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(0, 0, p.r * 1.25, p.t * 0.3, p.t * 0.3 + 2.2); ctx.stroke(); ctx.beginPath(); ctx.arc(0, 0, p.r * 1.25, p.t * 0.3 + 3.1, p.t * 0.3 + 5.3); ctx.stroke(); }
    ctx.rotate(p.t * 0.6); ctx.fillStyle = '#cbd5e1'; ctx.strokeStyle = '#10121a'; ctx.lineWidth = 2; ctx.lineJoin = 'round';
    ctx.beginPath(); for (let i = 0; i < 8; i++) { const a = i / 8 * TAU, r = i % 2 ? p.r * 0.34 : p.r * 1.05; ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r); } ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.fillStyle = L.accent; ctx.beginPath(); ctx.arc(0, 0, p.r * 0.2, 0, TAU); ctx.fill(); ctx.globalAlpha = 1;
  } else if (p.kind === 'kunai') {              // kunai : une lame courte au bout d'un fil tendu jusqu'à la main
    const o = g.fighters[p.owner], ox = (o.x + o.facing * 18 - p.x) * d, oy = o.y - o.ch.h * 0.56 - p.y;
    ctx.strokeStyle = 'rgba(255,255,255,0.75)'; ctx.lineWidth = 1.6; ctx.beginPath(); ctx.moveTo(ox, oy); ctx.lineTo(-14, 0); ctx.stroke();
    ctx.fillStyle = '#e5e7eb'; ctx.strokeStyle = '#10121a'; ctx.lineWidth = 2; ctx.lineJoin = 'round';
    ctx.beginPath(); ctx.moveTo(16, 0); ctx.lineTo(0, -6); ctx.lineTo(-6, 0); ctx.lineTo(0, 6); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.strokeStyle = '#10121a'; ctx.lineWidth = 5; ctx.beginPath(); ctx.moveTo(-6, 0); ctx.lineTo(-14, 0); ctx.stroke(); ctx.strokeStyle = L.accent; ctx.lineWidth = 2.6; ctx.beginPath(); ctx.moveTo(-6, 0); ctx.lineTo(-14, 0); ctx.stroke();
  } else if (p.kind === 'saw') {                // scie circulaire : un disque denté qui roule, des étincelles au sol
    ctx.save(); ctx.rotate(p.t * 0.5); ctx.fillStyle = '#aab3c2'; ctx.strokeStyle = '#10121a'; ctx.lineWidth = 2.2; ctx.lineJoin = 'round';
    ctx.beginPath(); for (let i = 0; i < 20; i++) { const a = i / 20 * TAU, r = i % 2 ? p.r * 0.78 : p.r * 1.08; ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r); } ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#6b7280'; ctx.beginPath(); ctx.arc(0, 0, p.r * 0.5, 0, TAU); ctx.fill(); ctx.fillStyle = L.accent; ctx.beginPath(); ctx.arc(0, 0, p.r * 0.2, 0, TAU); ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.6)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(-p.r * 0.45, 0); ctx.lineTo(p.r * 0.45, 0); ctx.stroke(); ctx.restore();
    if (p.t % 3 === 0 && !p.vy) addPart({ kind: 'spark', x: p.x - d * p.r * 0.5, y: p.y + p.r * 0.8, vx: -d * rnd(1.5, 4), vy: rnd(-4, -1.5), life: 9, max: 9, col: p.t % 2 ? '#ffd166' : '#ffffff', size: rnd(1.5, 3) });
  } else if (p.kind === 'keg') {                // baril de poudre : douves, cerclages, et une mèche qui se consume
    const last = p.life < 40 && p.life % 8 < 4, k = clamp(p.life / 120, 0, 1);
    if (!p.stuck) ctx.rotate(p.t * 0.3); else ctx.translate(0, -14);
    ctx.fillStyle = last ? '#f8d9a0' : '#8a5a33'; ctx.strokeStyle = '#10121a'; ctx.lineWidth = 2.4; ctx.lineJoin = 'round';
    ctx.beginPath(); ctx.moveTo(-11, -15); ctx.lineTo(11, -15); ctx.quadraticCurveTo(17, 0, 11, 15); ctx.lineTo(-11, 15); ctx.quadraticCurveTo(-17, 0, -11, -15); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.strokeStyle = '#3b3f4a'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(-13.5, -8); ctx.lineTo(13.5, -8); ctx.moveTo(-13.5, 8); ctx.lineTo(13.5, 8); ctx.stroke();
    ctx.strokeStyle = 'rgba(0,0,0,0.25)'; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.moveTo(-4, -15); ctx.lineTo(-5, 15); ctx.moveTo(5, -15); ctx.lineTo(6, 15); ctx.stroke();
    const fx = 3 + 9 * k, fy = -15 - 9 * k; ctx.strokeStyle = '#d6c7ad'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(0, -15); ctx.quadraticCurveTo(0, fy, fx, fy); ctx.stroke();
    ctx.fillStyle = p.t % 4 < 2 ? '#ffffff' : '#ffb347'; ctx.beginPath(); ctx.arc(fx, fy, 3.4 + (p.t % 3), 0, TAU); ctx.fill();
  } else if (p.kind === 'bubble') {             // bulle : grosse, lente, irisée
    const wb = 1 + 0.06 * Math.sin(p.t * 0.3), r = p.r * 1.1;
    ctx.scale(wb, 2 - wb); ctx.fillStyle = 'rgba(170,230,255,0.22)'; ctx.strokeStyle = 'rgba(255,255,255,0.85)'; ctx.lineWidth = 2.2; ctx.beginPath(); ctx.arc(0, 0, r, 0, TAU); ctx.fill(); ctx.stroke();
    ctx.strokeStyle = L.accent; ctx.globalAlpha = 0.6; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(0, 0, r * 0.8, 0.5, 1.9); ctx.stroke(); ctx.globalAlpha = 1;
    ctx.fillStyle = 'rgba(255,255,255,0.8)'; ctx.beginPath(); ctx.ellipse(-r * 0.4, -r * 0.45, r * 0.22, r * 0.12, -0.6, 0, TAU); ctx.fill();
  } else if (p.kind === 'cauldron') {           // chaudron : marmite de fonte, bouillon qui clapote, il gonfle avant de cracher
    const ev = p.pulse ? p.pulse.every : 48, k = (p.t % ev) / ev, sw = 1 + 0.12 * Math.max(0, k - 0.75) * 4, y0 = p.gy !== undefined ? p.gy - p.y : 14;
    if (p.life < 60 && p.life % 10 < 5) ctx.globalAlpha = 0.45;
    ctx.translate(0, y0); ctx.scale(clamp(p.t / 8, 0.2, 1) * sw, clamp(p.t / 8, 0.2, 1));
    ctx.fillStyle = '#23262f'; ctx.strokeStyle = '#10121a'; ctx.lineWidth = 2.4; ctx.lineJoin = 'round';
    for (const o of [-13, 13]) { ctx.beginPath(); ctx.moveTo(o - 3, -4); ctx.lineTo(o, 0); ctx.lineTo(o + 3, -4); ctx.closePath(); ctx.fill(); ctx.stroke(); }
    ctx.beginPath(); ctx.moveTo(-19, -26); ctx.quadraticCurveTo(-27, -4, -12, -3); ctx.lineTo(12, -3); ctx.quadraticCurveTo(27, -4, 19, -26); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.fillStyle = L.accent; ctx.beginPath(); ctx.ellipse(0, -26, 19, 5.5, 0, 0, TAU); ctx.fill(); ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,0.75)'; for (let i = 0; i < 3; i++) { const ph = (p.t * 0.05 + i / 3) % 1; ctx.beginPath(); ctx.arc(-10 + i * 10, -27 - ph * (8 + 14 * k), 2 + 2.5 * (1 - ph), 0, TAU); ctx.fill(); }
    ctx.fillStyle = 'rgba(255,255,255,0.18)'; ctx.beginPath(); ctx.ellipse(-12, -15, 3, 8, 0.3, 0, TAU); ctx.fill(); ctx.globalAlpha = 1;
  } else if (p.kind === 'slug') {              // obus : une ogive de métal, la traînée de poudre derrière
    const gt = ctx.createLinearGradient(-70, 0, 0, 0); gt.addColorStop(0, 'rgba(255,255,255,0)'); gt.addColorStop(1, 'rgba(255,214,150,0.75)');
    ctx.strokeStyle = gt; ctx.lineWidth = 9; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(-70, 0); ctx.lineTo(-12, 0); ctx.stroke();
    ctx.fillStyle = '#fff3c4'; ctx.globalAlpha = 0.55 + 0.35 * Math.sin(p.t * 1.3); ctx.beginPath(); ctx.arc(-13, 0, 7, 0, TAU); ctx.fill(); ctx.globalAlpha = 1;
    ctx.fillStyle = '#9aa3b2'; ctx.strokeStyle = '#10121a'; ctx.lineWidth = 2.2; ctx.lineJoin = 'round';
    ctx.beginPath(); ctx.moveTo(-12, -7); ctx.lineTo(4, -7); ctx.quadraticCurveTo(17, -5, 19, 0); ctx.quadraticCurveTo(17, 5, 4, 7); ctx.lineTo(-12, 7); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.fillStyle = L.accent; ctx.fillRect(-7, -6, 4, 12); ctx.fillStyle = 'rgba(255,255,255,0.5)'; ctx.fillRect(-11, -5, 22, 2.4);
  } else if (p.kind === 'roar') {              // cri de guerre : des ondes qui s'élargissent
    ctx.lineCap = 'round'; const fade = clamp(p.life / 10, 0, 1);
    for (let i = 0; i < 3; i++) { const rr2 = p.r * (0.5 + i * 0.34) * (1 + p.t * 0.02); ctx.globalAlpha = (0.85 - i * 0.22) * fade; ctx.strokeStyle = i % 2 ? L.accent : '#ffffff'; ctx.lineWidth = 5 - i; ctx.beginPath(); ctx.arc(-p.r * 0.9 + i * 9, 0, rr2, -0.95, 0.95); ctx.stroke(); }
    ctx.globalAlpha = 1;
  } else if (p.kind === 'mug') {               // chope lancée : elle tournoie en perdant sa mousse
    ctx.rotate(p.t * (p.spin || 0.3)); const r = p.r;
    ctx.fillStyle = '#8a5a34'; ctx.strokeStyle = '#10121a'; ctx.lineWidth = 2.2; ctx.lineJoin = 'round';
    ctx.beginPath(); ctx.arc(r * 0.75, 0, r * 0.5, -1.4, 1.4); ctx.stroke(); ctx.lineWidth = 5; ctx.strokeStyle = '#8a5a34'; ctx.beginPath(); ctx.arc(r * 0.75, 0, r * 0.5, -1.2, 1.2); ctx.stroke(); ctx.strokeStyle = '#10121a'; ctx.lineWidth = 2.2;
    ctx.beginPath(); ctx.rect(-r * 0.7, -r * 0.8, r * 1.4, r * 1.6); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#b9bcc4'; ctx.fillRect(-r * 0.7, -r * 0.35, r * 1.4, r * 0.22); ctx.fillRect(-r * 0.7, r * 0.3, r * 1.4, r * 0.22);
    ctx.fillStyle = '#fff7e0'; ctx.beginPath(); ctx.arc(-r * 0.35, -r * 0.85, r * 0.42, 0, TAU); ctx.arc(r * 0.1, -r * 0.98, r * 0.46, 0, TAU); ctx.arc(r * 0.45, -r * 0.82, r * 0.36, 0, TAU); ctx.fill();
  } else if (p.kind === 'foam') {              // flaque de mousse : des bulles qui crèvent
    const fade = clamp(p.life / 8, 0, 1), grow = clamp(p.t / 5, 0, 1), r = p.r * grow;
    ctx.globalAlpha = 0.85 * fade; ctx.fillStyle = '#fff3d6'; ctx.beginPath(); ctx.ellipse(0, r * 0.5, r * 1.05, r * 0.3, 0, 0, TAU); ctx.fill();
    for (let i = 0; i < 9; i++) { const a = i * 2.4 + p.x * 0.01, ph = (p.t * 0.09 + i * 0.37) % 1, bx = Math.cos(a) * r * 0.85, by = r * 0.45 - ph * r * (0.9 + (i % 3) * 0.3), br = (4 + (i % 4) * 2.2) * (1 - ph * 0.5);
      ctx.globalAlpha = (1 - ph) * fade; ctx.fillStyle = i % 3 ? '#fffaf0' : '#f6d58a'; ctx.beginPath(); ctx.arc(bx, by, br, 0, TAU); ctx.fill(); ctx.strokeStyle = 'rgba(120,80,30,0.5)'; ctx.lineWidth = 1; ctx.stroke(); }
    ctx.globalAlpha = 1;
  } else if (p.kind === 'cinder') {            // cratère de braises : un lit rougeoyant et des flammes qui dansent au ras du sol
    const fade = clamp(p.life / 10, 0, 1), grow = clamp(p.t / 4, 0, 1), r = p.r * grow, y0 = p.r * 0.5;
    const gr = ctx.createRadialGradient(0, y0, r * 0.1, 0, y0, r * 1.15); gr.addColorStop(0, 'rgba(255,226,150,0.95)'); gr.addColorStop(0.5, 'rgba(249,115,22,0.75)'); gr.addColorStop(1, 'rgba(249,115,22,0)');
    ctx.globalAlpha = fade; ctx.save(); ctx.translate(0, y0); ctx.scale(1, 0.26); ctx.translate(0, -y0); ctx.fillStyle = gr; ctx.beginPath(); ctx.arc(0, y0, r * 1.15, 0, TAU); ctx.fill(); ctx.restore();
    for (let i = 0; i < 9; i++) {
      const bx = (i - 4) / 4 * r * 0.88 + Math.sin(p.t * 0.13 + i * 1.9) * 2.5, fl = 0.72 + 0.28 * Math.sin(p.t * 0.45 + i * 2.3), fw = (9 + (i % 3) * 3.5) * grow, fh = (26 + ((i * 7) % 4) * 9) * fl * grow * (1 - Math.abs(i - 4) * 0.09);
      const tip = bx + Math.sin(p.t * 0.3 + i) * 4;
      for (let k = 0; k < 2; k++) { const w2 = fw * (k ? 0.5 : 1), h2 = fh * (k ? 0.55 : 1);
        ctx.globalAlpha = fade * (k ? 0.95 : 0.85); ctx.fillStyle = k ? '#fff3c4' : i % 2 ? '#fb923c' : L.accent;
        ctx.beginPath(); ctx.moveTo(bx - w2, y0); ctx.quadraticCurveTo(bx - w2 * 0.9, y0 - h2 * 0.45, tip, y0 - h2); ctx.quadraticCurveTo(bx + w2 * 0.9, y0 - h2 * 0.45, bx + w2, y0); ctx.closePath(); ctx.fill(); }
    }
    for (let i = 0; i < 5; i++) { const ph = (p.t * 0.05 + i * 0.23) % 1, ex = Math.cos(i * 2.4 + p.x * 0.013) * r * 0.7 + Math.sin(p.t * 0.2 + i) * 4; ctx.globalAlpha = (1 - ph) * fade; ctx.fillStyle = '#fde68a'; ctx.beginPath(); ctx.arc(ex, y0 - 18 - ph * 52, 2.2 * (1 - ph * 0.5), 0, TAU); ctx.fill(); }
    ctx.globalAlpha = 1;
  } else if (p.kind === 'swap') {              // orbe de permutation : deux moitiés qui se poursuivent
    const r = p.r * (1 + Math.sin(p.t * 0.3) * 0.06), a = p.t * 0.22;
    const gr = ctx.createRadialGradient(0, 0, r * 0.2, 0, 0, r * 1.7); gr.addColorStop(0, 'rgba(255,255,255,0.55)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); ctx.fillStyle = gr; ctx.beginPath(); ctx.arc(0, 0, r * 1.7, 0, TAU); ctx.fill();
    ctx.rotate(a);
    for (let i = 0; i < 2; i++) { ctx.rotate(Math.PI); ctx.fillStyle = i ? L.accent : L.main; ctx.beginPath(); ctx.arc(0, 0, r, 0, Math.PI); ctx.arc(-r / 2, 0, r / 2, Math.PI, 0, true); ctx.arc(r / 2, 0, r / 2, Math.PI, 0); ctx.fill();
      ctx.fillStyle = '#ffffff'; ctx.beginPath(); ctx.arc(r / 2, 0, r * 0.16, 0, TAU); ctx.fill(); }
    ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(0, 0, r, 0, TAU); ctx.stroke();
  } else if (p.kind === 'rune') {              // glyphe : un cercle de runes couché sur le sol, qui palpite ; il clignote avant de s'effacer
    const pu = 0.5 + 0.5 * Math.sin(p.t * 0.14), y0 = p.gy !== undefined ? p.gy - p.y : 8, rx = 34 * clamp(p.t / 8, 0, 1), ry = 9 * clamp(p.t / 8, 0, 1);
    if (p.life < 70 && p.life % 12 < 6) ctx.globalAlpha = 0.4;
    const gr = ctx.createLinearGradient(0, y0, 0, y0 - 46); gr.addColorStop(0, L.accent); gr.addColorStop(1, 'rgba(255,255,255,0)'); ctx.save(); ctx.globalAlpha *= 0.22 + 0.16 * pu; ctx.fillStyle = gr; ctx.fillRect(-rx * 0.8, y0 - 46, rx * 1.6, 46); ctx.restore();
    ctx.strokeStyle = L.accent; ctx.lineWidth = 3; ctx.beginPath(); ctx.ellipse(0, y0, rx, ry, 0, 0, TAU); ctx.stroke();
    ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.ellipse(0, y0, rx * 0.66, ry * 0.66, 0, 0, TAU); ctx.stroke();
    ctx.fillStyle = '#ffffff'; for (let i = 0; i < 5; i++) { const a = p.t * 0.05 + i / 5 * TAU; ctx.beginPath(); ctx.arc(Math.cos(a) * rx * 0.83, y0 + Math.sin(a) * ry * 0.83, 2.4, 0, TAU); ctx.fill(); }
    ctx.globalAlpha = 1;
  } else if (p.kind === 'meteor') {            // météore : roche ardente et sa traînée
    const sp = Math.hypot(p.vx, p.vy) || 1; ctx.rotate(Math.atan2(p.vy, Math.abs(p.vx)));
    for (let i = 0; i < 3; i++) { const gt = ctx.createLinearGradient(-p.r * (5 - i), 0, 0, 0); gt.addColorStop(0, 'rgba(255,255,255,0)'); gt.addColorStop(1, i === 2 ? '#fff7d6' : i ? '#fb923c' : L.accent); ctx.strokeStyle = gt; ctx.lineCap = 'round'; ctx.lineWidth = p.r * (1.9 - i * 0.55); ctx.beginPath(); ctx.moveTo(-p.r * (5 - i) * (0.9 + 0.1 * Math.sin(p.t + i)), 0); ctx.lineTo(0, 0); ctx.stroke(); }
    ctx.fillStyle = '#4a3a34'; ctx.strokeStyle = '#10121a'; ctx.lineWidth = 2.2; ctx.lineJoin = 'round'; ctx.beginPath(); const r = p.r * 0.85;
    [[1, 0.1], [0.6, 0.8], [-0.3, 0.95], [-0.95, 0.3], [-0.8, -0.6], [0, -1], [0.8, -0.6]].forEach((q, i) => (i ? ctx.lineTo(q[0] * r, q[1] * r) : ctx.moveTo(q[0] * r, q[1] * r))); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#fb923c'; ctx.beginPath(); ctx.arc(r * 0.25, -r * 0.1, r * 0.3, 0, TAU); ctx.arc(-r * 0.35, r * 0.35, r * 0.2, 0, TAU); ctx.fill();
  } else if (p.kind === 'wave') {
    ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 7; ctx.lineCap = 'round'; ctx.beginPath(); ctx.arc(-p.r, 0, p.r * 1.4, -0.9, 0.9); ctx.stroke();
    ctx.strokeStyle = L.accent; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(-p.r - 8, 0, p.r * 1.4, -0.8, 0.8); ctx.stroke();
  } else if (p.kind === 'staff') {            // bâton lancé comme un javelot : il file pointe en avant en vrillant un peu
    ctx.rotate(Math.sin(p.t * 0.5) * 0.06); const l = 40, w2 = 4.2;
    ctx.globalAlpha = 0.35; ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 2; ctx.lineCap = 'round'; for (const o of [-7, 7]) { ctx.beginPath(); ctx.moveTo(-l - 26, o); ctx.lineTo(-l + 6, o); ctx.stroke(); } ctx.globalAlpha = 1;
    ctx.strokeStyle = '#10121a'; ctx.lineWidth = w2 + 3.4; ctx.beginPath(); ctx.moveTo(-l, 0); ctx.lineTo(l, 0); ctx.stroke();
    ctx.strokeStyle = '#c89a5b'; ctx.lineWidth = w2; ctx.beginPath(); ctx.moveTo(-l, 0); ctx.lineTo(l, 0); ctx.stroke();
    ctx.strokeStyle = L.accent; ctx.lineWidth = w2 + 1.6; for (const [u, v] of [[-l, -l + 9], [l - 9, l]]) { ctx.beginPath(); ctx.moveTo(u, 0); ctx.lineTo(v, 0); ctx.stroke(); }
  } else if (p.kind === 'rock') {
    ctx.rotate(p.t * 0.16); const r = p.r;
    ctx.fillStyle = '#b98a2f'; ctx.strokeStyle = '#10121a'; ctx.lineWidth = 2.2; ctx.lineJoin = 'round'; ctx.beginPath();
    [[1, 0.1], [0.6, 0.8], [-0.2, 1], [-0.95, 0.45], [-0.85, -0.5], [-0.1, -1], [0.75, -0.7]].forEach((q, i) => (i ? ctx.lineTo(q[0] * r, q[1] * r) : ctx.moveTo(q[0] * r, q[1] * r))); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,0.22)'; ctx.beginPath(); ctx.moveTo(-0.1 * r, -1 * r); ctx.lineTo(0.75 * r, -0.7 * r); ctx.lineTo(0.2 * r, -0.2 * r); ctx.lineTo(-0.5 * r, -0.4 * r); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = 'rgba(0,0,0,0.35)'; ctx.lineWidth = 1.6; ctx.beginPath(); ctx.moveTo(-0.5 * r, 0.1 * r); ctx.lineTo(0, 0.3 * r); ctx.lineTo(0.3 * r, 0.05 * r); ctx.stroke();
  } else if (p.kind === 'dagger') {             // dague boomerang : elle tournoie, un sillage clair derrière elle
    ctx.rotate(p.t * 0.75); const r = p.r;
    ctx.globalAlpha = 0.28; ctx.strokeStyle = L.accent; ctx.lineWidth = 4; ctx.lineCap = 'round'; ctx.beginPath(); ctx.arc(0, 0, r * 1.25, -2.4, -0.3); ctx.stroke(); ctx.beginPath(); ctx.arc(0, 0, r * 1.25, 0.75, 2.85); ctx.stroke(); ctx.globalAlpha = 1;
    ctx.lineJoin = 'round'; ctx.strokeStyle = '#10121a'; ctx.lineWidth = 2;
    ctx.fillStyle = '#dbe2ea'; ctx.beginPath(); ctx.moveTo(r * 1.7, 0); ctx.lineTo(r * 0.5, r * 0.42); ctx.lineTo(-r * 0.15, r * 0.3); ctx.lineTo(-r * 0.15, -r * 0.3); ctx.lineTo(r * 0.5, -r * 0.42); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#ffffff'; ctx.beginPath(); ctx.moveTo(r * 1.5, 0); ctx.lineTo(r * 0.5, -r * 0.26); ctx.lineTo(0, -r * 0.16); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#8a8f98'; ctx.fillRect(-r * 0.3, -r * 0.62, r * 0.2, r * 1.24); ctx.strokeRect(-r * 0.3, -r * 0.62, r * 0.2, r * 1.24);
    ctx.fillStyle = L.main; ctx.fillRect(-r * 1.15, -r * 0.2, r * 0.85, r * 0.4); ctx.strokeRect(-r * 1.15, -r * 0.2, r * 0.85, r * 0.4);
  } else if (p.kind === 'sat' || p.kind === 'satshot') {   // satellite de Nova : petite lune cerclée ; tirée, elle laisse une traîne
    const r = p.r * 0.8;
    if (p.kind === 'satshot') { const gt = ctx.createLinearGradient(-r * 7, 0, 0, 0); gt.addColorStop(0, 'rgba(255,255,255,0)'); gt.addColorStop(1, L.accent); ctx.strokeStyle = gt; ctx.lineWidth = r * 1.5; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(-r * 7, 0); ctx.lineTo(0, 0); ctx.stroke(); }
    const g2 = ctx.createRadialGradient(0, 0, r * 0.3, 0, 0, r * 2.2); g2.addColorStop(0, L.accent); g2.addColorStop(1, 'rgba(255,255,255,0)'); ctx.globalAlpha = 0.45; ctx.fillStyle = g2; ctx.beginPath(); ctx.arc(0, 0, r * 2.2, 0, TAU); ctx.fill(); ctx.globalAlpha = 1;
    if (p.life < 60 && p.life % 10 < 5 && p.kind === 'sat') ctx.globalAlpha = 0.45;      // elle clignote avant de s'éteindre
    ctx.fillStyle = '#f4f1e6'; ctx.strokeStyle = '#10121a'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(0, 0, r, 0, TAU); ctx.fill(); ctx.stroke();
    ctx.fillStyle = 'rgba(60,50,90,0.28)'; for (const [x, y, q] of [[-0.3, -0.25, 0.26], [0.35, 0.2, 0.2], [-0.1, 0.45, 0.14]]) { ctx.beginPath(); ctx.arc(x * r, y * r, q * r, 0, TAU); ctx.fill(); }
    ctx.strokeStyle = L.accent; ctx.lineWidth = 2.2; ctx.beginPath(); ctx.ellipse(0, 0, r * 1.75, r * 0.5, -0.4, 0, TAU); ctx.stroke();
  } else if (p.kind === 'trap') {               // piège à mâchoires : ouvert et armé, il brille par à-coups
    const armed = p.t >= p.arm, last = p.life < 90 && p.life % 12 < 6, gl = armed ? 0.5 + 0.5 * Math.sin(p.t * 0.2) : 0;
    if (!p.stuck) ctx.rotate(p.t * 0.45);
    trapJaws(ctx, p.stuck ? (armed ? 1 : clamp(p.t / p.arm, 0.2, 1)) : 0.25, last ? '#ffffff' : L.accent, gl);
  } else if (p.kind === 'shard') {
    ctx.rotate(p.t * 0.6); ctx.fillStyle = L.accent; ctx.beginPath(); ctx.moveTo(p.r * 1.3, 0); ctx.lineTo(0, p.r * 0.5); ctx.lineTo(-p.r * 1.3, 0); ctx.lineTo(0, -p.r * 0.5); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#ffffff'; ctx.beginPath(); ctx.arc(0, 0, p.r * 0.3, 0, TAU); ctx.fill();
  } else if (p.kind === 'ember') {
    const r = p.r * (1 + Math.sin(p.t * 0.6) * 0.1), gr = ctx.createRadialGradient(0, 0, 0, 0, 0, r * 1.6);
    gr.addColorStop(0, '#ffffff'); gr.addColorStop(0.3, '#ffd166'); gr.addColorStop(0.65, L.accent); gr.addColorStop(1, 'rgba(255,90,0,0)');
    ctx.fillStyle = gr; ctx.beginPath(); ctx.moveTo(r * 1.5, 0); ctx.quadraticCurveTo(0, r * 1.7, -r * 3.2, Math.sin(p.t * 0.7) * r * 0.6); ctx.quadraticCurveTo(0, -r * 1.7, r * 1.5, 0); ctx.fill();
    ctx.beginPath(); ctx.arc(0, 0, r * 1.2, 0, TAU); ctx.fill();
  } else if (p.kind === 'gust') {
    ctx.strokeStyle = 'rgba(255,255,255,0.8)'; ctx.lineCap = 'round';
    for (let i = 0; i < 3; i++) { const a = p.t * 0.5 + i * 2.1, rr2 = p.r * (0.45 + i * 0.28); ctx.lineWidth = 4 - i; ctx.beginPath(); ctx.arc(-i * 6, 0, rr2, a, a + 2.6); ctx.stroke(); }
    ctx.strokeStyle = L.accent; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(-p.r * 2.2, -p.r * 0.5); ctx.lineTo(-p.r * 0.9, -p.r * 0.5); ctx.moveTo(-p.r * 2.6, p.r * 0.4); ctx.lineTo(-p.r * 1.1, p.r * 0.4); ctx.stroke();
  } else if (p.kind === 'mine') {
    const armed = p.t >= p.arm, bl = armed ? 0.5 + 0.5 * Math.sin(p.t * 0.25) : 0, last = p.life < 90 && p.life % 12 < 6;
    if (!p.stuck) ctx.rotate(p.t * 0.5);
    ctx.fillStyle = '#1b1f2a'; ctx.strokeStyle = L.accent; ctx.lineWidth = 2.5; ctx.lineJoin = 'round';
    ctx.beginPath(); for (let i = 0; i < 8; i++) { const a = i / 8 * TAU - Math.PI / 2, r = i % 2 ? 5 : 13; ctx.lineTo(Math.cos(a) * r, -5 + Math.sin(a) * r * 0.9); } ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.fillStyle = armed ? (last ? '#ffffff' : `rgba(255,80,80,${0.5 + bl * 0.5})`) : '#64748b'; ctx.beginPath(); ctx.arc(0, -5, 3.4, 0, TAU); ctx.fill();
    if (armed) { ctx.globalAlpha = 0.25 * bl; ctx.strokeStyle = '#ff5050'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(0, -5, 10 + bl * 8, 0, TAU); ctx.stroke(); ctx.globalAlpha = 1; }
  } else if (p.kind === 'blast') {
    const k = 1 - p.life / 6, r = p.r * (0.55 + 0.45 * k), gr = ctx.createRadialGradient(0, 0, r * 0.1, 0, 0, r);
    gr.addColorStop(0, '#ffffff'); gr.addColorStop(0.5, L.accent); gr.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.globalAlpha = 0.9 - 0.5 * k; ctx.fillStyle = gr; ctx.beginPath(); ctx.arc(0, 0, r, 0, TAU); ctx.fill(); ctx.globalAlpha = 1;
  } else if (p.kind === 'pillar') {             // colonne : flammes d'esprit qui montent
    for (let i = 0; i < 3; i++) {
      const wd = p.r * (1 - i * 0.28), hh = p.r * (3.2 - i * 0.7) * (0.85 + 0.15 * Math.sin(p.t * 0.9 + i)), wob = Math.sin(p.t * 0.7 + i * 2) * 5;
      ctx.globalAlpha = Math.min(1, p.life / 8) * (0.55 + i * 0.2); ctx.fillStyle = i === 2 ? '#ffffff' : i ? L.accent : L.main;
      ctx.beginPath(); ctx.moveTo(-wd, p.r); ctx.quadraticCurveTo(-wd * 1.1, -hh * 0.4, wob, -hh); ctx.quadraticCurveTo(wd * 1.1, -hh * 0.4, wd, p.r); ctx.closePath(); ctx.fill();
    }
    ctx.globalAlpha = 1;
  } else if (p.kind === 'spirit') {             // esprit : petit fantôme pâle, deux yeux, une queue qui ondule derrière lui
    const sp = Math.hypot(p.vx, p.vy), ux = sp > 0.3 ? -Math.abs(p.vx) / sp : 0, uy = sp > 0.3 ? -p.vy / sp : 1, R = p.r * (1.05 + 0.06 * Math.sin(p.t * 0.3)), nx = -uy, ny = ux;
    const tl = R * (1.5 + Math.min(1.6, sp * 0.35)), w1 = Math.sin(p.t * 0.35) * R * 0.5, w2 = Math.sin(p.t * 0.35 + 1.7) * R * 0.6;
    const gl = ctx.createRadialGradient(0, 0, R * 0.3, 0, 0, R * 2.4); gl.addColorStop(0, L.main); gl.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.globalAlpha = 0.4; ctx.fillStyle = gl; ctx.beginPath(); ctx.arc(0, 0, R * 2.4, 0, TAU); ctx.fill();
    const head = () => { ctx.beginPath(); ctx.arc(0, 0, R, 0, TAU); };
    const tail = () => {                                                             // queue effilée qui ondule
      ctx.beginPath(); ctx.moveTo(nx * R * 0.96, ny * R * 0.96);
      ctx.bezierCurveTo(nx * R * 0.9 + ux * tl * 0.5 + nx * w1, ny * R * 0.9 + uy * tl * 0.5 + ny * w1, ux * tl * 0.8 + nx * w2, uy * tl * 0.8 + ny * w2, ux * tl * 1.25 + nx * w2 * 0.6, uy * tl * 1.25 + ny * w2 * 0.6);
      ctx.bezierCurveTo(ux * tl * 0.75 + nx * (w2 - R * 0.3), uy * tl * 0.75 + ny * (w2 - R * 0.3), -nx * R * 0.9 + ux * tl * 0.45 + nx * w1, -ny * R * 0.9 + uy * tl * 0.45 + ny * w1, -nx * R * 0.96, -ny * R * 0.96);
      ctx.closePath();
    };
    ctx.globalAlpha = 0.95; ctx.lineJoin = 'round'; ctx.strokeStyle = L.main; ctx.lineWidth = 5; head(); ctx.stroke(); tail(); ctx.stroke();
    ctx.fillStyle = '#f4fbf9'; head(); ctx.fill(); tail(); ctx.fill();
    ctx.globalAlpha = 1; ctx.fillStyle = '#10121a';                                  // yeux tournés vers là où il va, bouche ronde
    const ex = -ux * R * 0.3, ey = -uy * R * 0.3 - R * 0.1;
    for (const o of [-1, 1]) { ctx.beginPath(); ctx.ellipse(ex + o * R * 0.36, ey, R * 0.17, R * 0.26, 0, 0, TAU); ctx.fill(); }
    ctx.beginPath(); ctx.arc(ex, ey + R * 0.45, R * 0.13, 0, TAU); ctx.fill();
    ctx.fillStyle = L.accent; ctx.globalAlpha = 0.9; for (const o of [-1, 1]) { ctx.beginPath(); ctx.arc(ex + o * R * 0.36, ey - R * 0.06, R * 0.07, 0, TAU); ctx.fill(); }
    ctx.globalAlpha = 1;
  } else if (p.kind === 'comet') {              // comète : tête ardente, longue queue effilée, étincelles semées derrière
    const sp = Math.hypot(p.vx, p.vy) || 1, ux = -Math.abs(p.vx) / sp, uy = -p.vy / sp, nx = -uy, ny = ux, R = p.r, tl = R * 6.5 * Math.min(1, 0.3 + p.t / 6);
    const h = n => { const x = Math.sin(n * 127.1) * 43758.5453; return x - Math.floor(x); };
    for (let i = 0; i < 3; i++) {
      const w = R * (1.05 - i * 0.3), l = tl * (1 - i * 0.22);
      ctx.globalAlpha = 0.45 + i * 0.22; ctx.fillStyle = i === 2 ? '#ffffff' : i ? '#fde68a' : L.accent;
      ctx.beginPath(); ctx.moveTo(nx * w, ny * w); ctx.quadraticCurveTo(ux * l * 0.4 + nx * w * 0.5, uy * l * 0.4 + ny * w * 0.5, ux * l, uy * l); ctx.quadraticCurveTo(ux * l * 0.4 - nx * w * 0.5, uy * l * 0.4 - ny * w * 0.5, -nx * w, -ny * w); ctx.closePath(); ctx.fill();
    }
    ctx.fillStyle = '#ffffff';
    for (let i = 0; i < 6; i++) { const k = ((p.t * 0.09 + h(i)) % 1), d = tl * (0.3 + k * 0.9), o = (h(i + 9) - 0.5) * R * 2.2 * k; ctx.globalAlpha = 1 - k; const s = R * 0.2 * (1 - k * 0.5), x = ux * d + nx * o, y = uy * d + ny * o; ctx.beginPath(); ctx.moveTo(x - s, y); ctx.lineTo(x, y - s); ctx.lineTo(x + s, y); ctx.lineTo(x, y + s); ctx.closePath(); ctx.fill(); }
    const gr = ctx.createRadialGradient(0, 0, 0, 0, 0, R * 1.9); gr.addColorStop(0, '#ffffff'); gr.addColorStop(0.35, '#fef3c7'); gr.addColorStop(0.7, L.accent); gr.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.globalAlpha = 1; ctx.fillStyle = gr; ctx.beginPath(); ctx.arc(0, 0, R * 1.9, 0, TAU); ctx.fill();
    ctx.fillStyle = '#ffffff'; ctx.strokeStyle = OUTLINE; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(0, 0, R * 0.62, 0, TAU); ctx.fill(); ctx.stroke();
  } else if (p.kind === 'axe') {                // grande hache de jet à deux tranchants : elle tournoie
    ctx.rotate(p.t * (p.spin || 0.5)); const l = p.r * 1.45;
    ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    ctx.globalAlpha = 0.3; ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 4; ctx.beginPath(); ctx.arc(0, 0, l * 1.05, -2.4, -0.5); ctx.stroke(); ctx.beginPath(); ctx.arc(0, 0, l * 1.05, 0.75, 2.2); ctx.stroke(); ctx.globalAlpha = 1;
    ctx.strokeStyle = '#10121a'; ctx.lineWidth = 9.5; ctx.beginPath(); ctx.moveTo(-l, 0); ctx.lineTo(l * 0.98, 0); ctx.stroke();
    ctx.strokeStyle = '#8a6a44'; ctx.lineWidth = 5.6; ctx.beginPath(); ctx.moveTo(-l, 0); ctx.lineTo(l * 0.98, 0); ctx.stroke();
    ctx.strokeStyle = '#5b4630'; ctx.lineWidth = 5.6; ctx.beginPath(); ctx.moveTo(-l * 0.72, 0); ctx.lineTo(-l * 0.5, 0); ctx.stroke();
    for (const sd of [-1, 1]) {
      ctx.fillStyle = '#c3c9d4'; ctx.strokeStyle = '#10121a'; ctx.lineWidth = 2.6;
      ctx.beginPath(); ctx.moveTo(l * 0.36, sd * 2.5); ctx.quadraticCurveTo(l * 0.42, sd * l * 0.8, l * 1.18, sd * l * 0.86); ctx.quadraticCurveTo(l * 0.9, sd * l * 0.36, l * 1.04, sd * 2.5); ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.strokeStyle = 'rgba(255,255,255,0.8)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(l * 0.56, sd * l * 0.7); ctx.quadraticCurveTo(l * 0.84, sd * l * 0.84, l * 1.08, sd * l * 0.8); ctx.stroke();
    }
    ctx.fillStyle = '#6b7280'; ctx.strokeStyle = '#10121a'; ctx.lineWidth = 2.2; ctx.beginPath(); ctx.rect(l * 0.5, -5.5, l * 0.42, 11); ctx.fill(); ctx.stroke();
  } else if (p.kind === 'wisp') {               // feu follet : flamme pâle qui traîne une queue ondulante
    const sp = Math.hypot(p.vx, p.vy) || 1, ux = -Math.abs(p.vx) / sp, uy = -p.vy / sp, r = p.r * (0.9 + 0.1 * Math.sin(p.t * 0.4));
    ctx.lineCap = 'round';
    for (let i = 0; i < 4; i++) { const k = i / 4, w = Math.sin(p.t * 0.35 - i * 1.1) * r * 0.5; ctx.globalAlpha = 0.5 - k * 0.38; ctx.strokeStyle = i % 2 ? '#c084fc' : '#86efac'; ctx.lineWidth = r * (1.3 - k * 0.9); ctx.beginPath(); ctx.moveTo(ux * r * (0.6 + i * 0.9) - uy * w, uy * r * (0.6 + i * 0.9) + ux * w); ctx.lineTo(ux * r * (1.4 + i * 0.9) + uy * w, uy * r * (1.4 + i * 0.9) - ux * w); ctx.stroke(); }
    const gr = ctx.createRadialGradient(0, 0, 0, 0, 0, r * 1.7); gr.addColorStop(0, '#ffffff'); gr.addColorStop(0.35, '#bbf7d0'); gr.addColorStop(0.7, 'rgba(168,85,247,0.75)'); gr.addColorStop(1, 'rgba(88,28,135,0)');
    ctx.globalAlpha = 0.95; ctx.fillStyle = gr; ctx.beginPath(); ctx.arc(0, 0, r * 1.7, 0, TAU); ctx.fill();
    ctx.globalAlpha = 1; ctx.fillStyle = '#1e1033'; ctx.beginPath(); ctx.ellipse(r * 0.2, -r * 0.12, r * 0.14, r * 0.22, 0, 0, TAU); ctx.ellipse(r * 0.62, -r * 0.12, r * 0.14, r * 0.22, 0, 0, TAU); ctx.fill();
  } else if (p.kind === 'bonehand') {           // main d'os : le sol se fend, puis elle jaillit et se referme
    ctx.scale(d * (p.face || 1), 1); const gy = (p.gy || p.y + 36) - p.y, up = clamp((p.t - p.arm + 4) / 7, 0, 1), out = clamp(p.life / 6, 0, 1), k = Math.min(up, out), H = 74 * k;
    ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    ctx.globalAlpha = 0.5 * out; ctx.fillStyle = '#7c3aed'; ctx.beginPath(); ctx.ellipse(0, gy, 34, 6, 0, 0, TAU); ctx.fill();
    ctx.globalAlpha = out; ctx.strokeStyle = '#1e1033'; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.moveTo(-30, gy); ctx.lineTo(-12, gy - 3); ctx.lineTo(-2, gy + 2); ctx.lineTo(14, gy - 2); ctx.lineTo(30, gy + 1); ctx.stroke();
    if (k > 0) {
      const bone = (x0, y0, x1, y1, w) => { ctx.strokeStyle = '#10121a'; ctx.lineWidth = w + 3; ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); ctx.stroke(); ctx.strokeStyle = '#ece7d6'; ctx.lineWidth = w; ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); ctx.stroke(); };
      const cl = clamp((p.t - p.arm) / 8, 0, 1) * 0.5;                              // les doigts se referment
      bone(-5, gy, -4, gy - H * 0.5, 7); bone(5, gy, 4, gy - H * 0.5, 7);           // avant-bras
      ctx.fillStyle = '#ece7d6'; ctx.strokeStyle = '#10121a'; ctx.lineWidth = 2.2; ctx.beginPath(); ctx.ellipse(0, gy - H * 0.58, 13 * k, 9 * k, 0, 0, TAU); ctx.fill(); ctx.stroke();
      for (let i = 0; i < 4; i++) { const a = -Math.PI / 2 + (i - 1.5) * 0.36, bx = Math.cos(a) * 11 * k, by = gy - H * 0.62 + Math.sin(a) * 6 * k, l1 = H * 0.26, a2 = a + cl * 1.6 * (i < 2 ? -0.4 : 1), mx = bx + Math.cos(a) * l1, my = by + Math.sin(a) * l1; bone(bx, by, mx, my, 4.4); bone(mx, my, mx + Math.cos(a2 + cl) * l1 * 0.8, my + Math.sin(a2 + cl) * l1 * 0.8, 3.6); }
      bone(12 * k, gy - H * 0.52, 12 * k + 14 * k, gy - H * 0.62 - 10 * k * (1 - cl), 4.2);     // pouce
    }
    ctx.globalAlpha = 1;
  } else if (p.kind === 'skull') {              // crâne flottant : il veille, les orbites s'allument quand il est armé
    const armed = p.t >= p.arm, bob = Math.sin(p.t * 0.09) * 4, last = p.life < 90 && p.life % 12 < 6, r = 14;
    ctx.translate(0, bob);
    const gr = ctx.createRadialGradient(0, 0, 2, 0, 0, r * 2.4); gr.addColorStop(0, armed ? 'rgba(192,132,252,0.75)' : 'rgba(148,163,184,0.4)'); gr.addColorStop(1, 'rgba(88,28,135,0)');
    ctx.globalAlpha = 0.6 + 0.3 * Math.sin(p.t * 0.2); ctx.fillStyle = gr; ctx.beginPath(); ctx.arc(0, 0, r * 2.4, 0, TAU); ctx.fill(); ctx.globalAlpha = 1;
    ctx.fillStyle = last ? '#ffffff' : '#ece7d6'; ctx.strokeStyle = '#10121a'; ctx.lineWidth = 2.4; ctx.lineJoin = 'round';
    ctx.beginPath(); ctx.arc(0, -2, r, Math.PI * 0.93, Math.PI * 2.07); ctx.lineTo(r * 0.62, r * 0.55); ctx.lineTo(r * 0.5, r * 1.0); ctx.lineTo(-r * 0.5, r * 1.0); ctx.lineTo(-r * 0.62, r * 0.55); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.fillStyle = armed ? '#a855f7' : '#3b3350'; for (const o of [-0.42, 0.42]) { ctx.beginPath(); ctx.ellipse(o * r, -r * 0.1, r * 0.26, r * 0.3, 0, 0, TAU); ctx.fill(); }
    if (armed) { ctx.fillStyle = '#f5d0fe'; for (const o of [-0.42, 0.42]) { ctx.beginPath(); ctx.arc(o * r, -r * 0.1, r * 0.1, 0, TAU); ctx.fill(); } }
    ctx.fillStyle = '#10121a'; ctx.beginPath(); ctx.moveTo(0, r * 0.2); ctx.lineTo(-r * 0.12, r * 0.45); ctx.lineTo(r * 0.12, r * 0.45); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = '#10121a'; ctx.lineWidth = 1.4; ctx.beginPath(); for (const o of [-0.25, 0, 0.25]) { ctx.moveTo(o * r, r * 0.62); ctx.lineTo(o * r, r * 1.0); } ctx.stroke();
  } else if (p.kind === 'spit') {               // crachat de braise : goutte brûlante et sa traîne
    const sp = Math.hypot(p.vx, p.vy) || 1, ux = -Math.abs(p.vx) / sp, uy = -p.vy / sp, r = p.r * 0.85;
    ctx.lineCap = 'round'; for (let i = 0; i < 3; i++) { ctx.globalAlpha = 0.5 - i * 0.15; ctx.strokeStyle = i ? '#fb923c' : '#fde047'; ctx.lineWidth = r * (1.3 - i * 0.35); ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(ux * r * (1.6 + i * 1.1), uy * r * (1.6 + i * 1.1)); ctx.stroke(); }
    ctx.globalAlpha = 1; const gr = ctx.createRadialGradient(0, 0, 0, 0, 0, r * 1.2); gr.addColorStop(0, '#ffffff'); gr.addColorStop(0.4, '#fde047'); gr.addColorStop(0.8, '#f97316'); gr.addColorStop(1, 'rgba(220,38,38,0)');
    ctx.fillStyle = gr; ctx.beginPath(); ctx.arc(0, 0, r * 1.2, 0, TAU); ctx.fill();
  } else if (p.kind === 'pebble') {             // caillou : il roule et ricoche
    ctx.rotate(p.t * (p.spin || 0.3)); const r = p.r * 0.95;
    ctx.fillStyle = '#9a9488'; ctx.strokeStyle = '#10121a'; ctx.lineWidth = 2.2; ctx.lineJoin = 'round'; ctx.beginPath();
    [[1, 0.15], [0.55, 0.85], [-0.3, 0.95], [-1, 0.3], [-0.8, -0.6], [0, -1], [0.8, -0.65]].forEach((q, i) => (i ? ctx.lineTo(q[0] * r, q[1] * r) : ctx.moveTo(q[0] * r, q[1] * r))); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,0.3)'; ctx.beginPath(); ctx.moveTo(0, -r); ctx.lineTo(0.8 * r, -0.65 * r); ctx.lineTo(0.25 * r, -0.2 * r); ctx.lineTo(-0.45 * r, -0.4 * r); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = 'rgba(0,0,0,0.3)'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(-0.5 * r, 0.2 * r); ctx.lineTo(0.05 * r, 0.35 * r); ctx.stroke();
  } else if (p.kind === 'orb') {
    if (p.kind === 'comet') { const sp = Math.hypot(p.vx, p.vy) || 1; ctx.strokeStyle = L.accent; ctx.lineCap = 'round'; for (let i = 0; i < 3; i++) { ctx.globalAlpha = 0.5 - i * 0.14; ctx.lineWidth = p.r * (1.3 - i * 0.35); ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(-Math.abs(p.vx) / sp * p.r * (2.2 + i * 1.4), -p.vy / sp * p.r * (2.2 + i * 1.4)); ctx.stroke(); } ctx.globalAlpha = 1; }
    ctx.strokeStyle = L.accent; ctx.lineWidth = 2; ctx.globalAlpha = 0.7;
    for (let i = 0; i < 2; i++) { ctx.beginPath(); ctx.ellipse(0, 0, p.r * 1.25, p.r * 0.45, p.t * 0.12 + i * 1.57, 0, TAU); ctx.stroke(); }
    ctx.globalAlpha = 1;
    const r = p.r * (1 + Math.sin(p.t * 0.3) * 0.08), gr = ctx.createRadialGradient(0, 0, 0, 0, 0, r * 1.5);
    gr.addColorStop(0, '#ffffff'); gr.addColorStop(0.4, L.accent); gr.addColorStop(0.75, L.main); gr.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = gr; ctx.beginPath(); ctx.arc(0, 0, r * 1.5, 0, TAU); ctx.fill();
  } else {
    const gr = ctx.createLinearGradient(-p.r * 5, 0, p.r, 0); gr.addColorStop(0, 'rgba(255,255,255,0)'); gr.addColorStop(1, L.accent);
    ctx.strokeStyle = gr; ctx.lineWidth = p.r * 1.1; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(-p.r * 5, 0); ctx.lineTo(p.r * 0.5, 0); ctx.stroke();
    ctx.fillStyle = '#ffffff'; ctx.beginPath(); ctx.arc(p.r * 0.5, 0, p.r * 0.5, 0, TAU); ctx.fill();
  }
  ctx.restore();
}

// ------------------------------------------------ scène complète
function drawWorld(ctx, g, opts) {
  const V = View, c = V.cam;
  ctx.setTransform(V.dpr, 0, 0, V.dpr, 0, 0);
  drawBackground(ctx, g.stage, g.frame);
  const shx = V.shake ? rnd(-V.shake, V.shake) : 0, shy = V.shake ? rnd(-V.shake, V.shake) : 0;
  ctx.setTransform(c.z * V.dpr, 0, 0, c.z * V.dpr, (V.W / 2 - c.x * c.z + shx) * V.dpr, (V.H / 2 - c.y * c.z + shy) * V.dpr);
  V.light = LIGHTS[g.stage.look.deco] || null;
  drawStage(ctx, g);
  if (V.fin) drawFinisher(ctx, V.fin);
  drawShadows(ctx, g);
  for (const f of g.fighters) if (f.mark) {            // repère temporel : un cadran fantôme là où Tic reviendra
    const L = colorsOf(f), x = f.mark.x, y = f.mark.y - f.ch.h * 0.5, r = 22, k = f.mark.t / f.mark.max, a = g.frame * 0.08;
    ctx.save(); ctx.globalAlpha = 0.22 + 0.1 * Math.sin(g.frame * 0.15); bgGlow(ctx, x, y, 46, L.accent); ctx.globalAlpha = 0.85; ctx.strokeStyle = L.accent; ctx.lineWidth = 3; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.arc(x, y, r, -Math.PI / 2, -Math.PI / 2 + TAU * k); ctx.stroke(); ctx.globalAlpha = 0.35; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.stroke();
    ctx.globalAlpha = 0.9; ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + Math.cos(a) * r * 0.7, y + Math.sin(a) * r * 0.7); ctx.moveTo(x, y); ctx.lineTo(x + Math.cos(a / 12) * r * 0.45, y + Math.sin(a / 12) * r * 0.45); ctx.stroke(); ctx.restore();
  }
  for (const f of g.fighters) if (f.hidden && f.state === 'attack' && f.move && f.move.burrow) {     // terrier : un monticule file sous la surface
    const w = 30 + Math.sin(g.frame * 0.7) * 3, hh = 13 + Math.sin(g.frame * 0.9) * 2.5;
    ctx.save(); ctx.fillStyle = '#6b5236'; ctx.strokeStyle = '#10121a'; ctx.lineWidth = 2.4; ctx.lineJoin = 'round';
    ctx.beginPath(); ctx.moveTo(f.x - w, f.y); ctx.quadraticCurveTo(f.x - w * 0.5, f.y - hh * 1.5, f.x, f.y - hh); ctx.quadraticCurveTo(f.x + w * 0.5, f.y - hh * 1.5, f.x + w, f.y); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#8b6b47'; ctx.beginPath(); ctx.ellipse(f.x - w * 0.3, f.y - hh * 0.75, w * 0.28, hh * 0.3, -0.3, 0, TAU); ctx.fill(); ctx.restore();
  }
  for (const f of g.fighters) if (f.state === 'held') drawFighter(ctx, f, g, opts);
  for (const f of g.fighters) if (f.state !== 'held') drawFighter(ctx, f, g, opts);
  for (const f of g.fighters) drawLedgeSlash(ctx, f);
  for (const f of g.fighters) drawOver(ctx, f, g);
  for (const p of g.projs) drawProj(ctx, p, g);
  drawWards(ctx, g);
  drawParts(ctx);
  ctx.setTransform(V.dpr, 0, 0, V.dpr, 0, 0);
  drawAmbient(ctx, g);
  if (!opts || !opts.noTag) { drawBubbles(ctx, g); drawSpeech(ctx, g); }
}

// Ambiance au premier plan : feuilles, flocons, poussières ou étincelles selon le décor (positions déduites de l'image, sans état).
function drawAmbient(ctx, g) {
  const V = View, deco = g.stage.look.deco, fr = g.frame, W = V.W, H = V.H, n = 16, top = g.stage.look.top;
  ctx.save();
  for (let i = 0; i < n; i++) {
    const a = (i * 0.618034) % 1, b = (i * 0.381966 + 0.13) % 1, sp = 0.35 + a * 0.6, sz = 1.6 + b * 2.6;
    let x, y, rot = fr * 0.03 * (a - 0.5) * 4 + i;
    if (deco === 'forest') { x = ((a * W + fr * sp * 0.5 + Math.sin(fr * 0.02 + i) * 20) % (W + 40)) - 20; y = ((b * H + fr * sp * 0.7) % (H + 40)) - 20;
      ctx.globalAlpha = 0.5; ctx.fillStyle = i % 3 ? '#86efac' : '#fde68a'; ctx.beginPath(); ctx.ellipse(x, y, sz * 1.5, sz * 0.7, rot, 0, TAU); ctx.fill();
    } else if (deco === 'peaks') { x = ((a * W - fr * sp * 0.6 + Math.sin(fr * 0.015 + i * 2) * 14) % (W + 40) + W + 40) % (W + 40) - 20; y = ((b * H + fr * sp * 0.45) % (H + 40)) - 20;
      ctx.globalAlpha = 0.28 + 0.3 * b; ctx.fillStyle = '#ffffff'; ctx.beginPath(); ctx.arc(x, y, sz * 0.6, 0, TAU); ctx.fill();
    } else if (deco === 'stars') { x = ((a * W - fr * sp * 2.4) % (W + 60) + W + 60) % (W + 60) - 30; y = b * H;
      ctx.globalAlpha = 0.25 + 0.3 * a; ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + 8 + sp * 16, y); ctx.stroke();
    } else { x = (a * W + Math.sin(fr * 0.01 + i * 1.7) * 26 + W) % W; y = H - ((b * H + fr * sp * 0.35) % (H + 30));
      const tw = 0.5 + 0.5 * Math.sin(fr * 0.08 + i * 2.3); ctx.globalAlpha = 0.15 + 0.4 * tw; ctx.fillStyle = top;
      ctx.beginPath(); ctx.moveTo(x, y - sz * 1.6); ctx.lineTo(x + sz * 0.5, y); ctx.lineTo(x, y + sz * 1.6); ctx.lineTo(x - sz * 0.5, y); ctx.closePath(); ctx.fill();
    }
  }
  ctx.restore();
}

// Piège à mâchoires, posé au point (0, 0) : open = 1 grand ouvert, 0 refermé.
function trapJaws(ctx, open, col, glow) {
  const w = 20, a = lerp(1.25, 0.2, open);
  ctx.lineJoin = 'round'; ctx.lineCap = 'round';
  if (glow) { ctx.globalAlpha = 0.22 * glow; ctx.fillStyle = col; ctx.beginPath(); ctx.ellipse(0, -2, w + 9, 7, 0, 0, TAU); ctx.fill(); ctx.globalAlpha = 1; }
  ctx.fillStyle = '#2b303b'; ctx.strokeStyle = '#10121a'; ctx.lineWidth = 2; ctx.beginPath(); ctx.ellipse(0, -2, w * 0.55, 3.2, 0, 0, TAU); ctx.fill(); ctx.stroke();
  for (const sd of [-1, 1]) {
    ctx.save(); ctx.scale(sd, 1); ctx.translate(0, -2); ctx.rotate(-a);
    ctx.fillStyle = '#aab2bf'; ctx.beginPath(); ctx.moveTo(0, 1.6); ctx.lineTo(w, 1.6);
    for (let i = 4; i >= 0; i--) { const x = i * w / 4.5 + 1; ctx.lineTo(x + w / 9, -1.6); ctx.lineTo(x, -7.5); ctx.lineTo(x - w / 9, -1.6); }
    ctx.closePath(); ctx.fill(); ctx.stroke(); ctx.restore();
  }
  ctx.fillStyle = col; ctx.beginPath(); ctx.arc(0, -2.5, 2.6, 0, TAU); ctx.fill();
}

// Ombre portée sur la surface située sous chaque combattant : elle rétrécit avec la hauteur.
// Remontée en attaque : un grand croissant lumineux accompagne le coup porté à la retombée du salto.
function drawLedgeSlash(ctx, f) {
  const m = f.move; if (f.state !== 'attack' || !m || m.name !== 'ledgeAtk' || f.hidden) return;
  const k = (f.mt - m.parts[0].s + 3) / 11; if (k < 0 || k > 1) return;
  const L = colorsOf(f), ch = f.ch, R = Math.min(ch.range * 0.7 + 22, 92), a0 = -1.7, a1 = lerp(a0, 0.8, easeOut(Math.min(1, k * 2.4))), N = 14;
  ctx.save(); ctx.translate(f.x + f.facing * ch.w * 0.1, f.y - ch.h * 0.48); ctx.scale(f.facing, 1); ctx.lineCap = 'round';
  for (const [col, wd, al] of [[L.accent, 20, 0.5], ['#ffffff', 9, 0.95]]) {
    ctx.strokeStyle = col;
    for (let i = 0; i < N; i++) { const u0 = i / N, u1 = (i + 1) / N, th = Math.sin(((u0 + u1) / 2) * Math.PI);
      ctx.globalAlpha = al * (1 - k) * (0.35 + 0.65 * u1); ctx.lineWidth = Math.max(1, wd * th * (1 - k * 0.5));
      ctx.beginPath(); ctx.arc(0, 0, R * (1 + 0.05 * th), lerp(a0, a1, u0), lerp(a0, a1, u1) + 0.02); ctx.stroke(); }
  }
  ctx.restore();
}
function drawShadows(ctx, g) {
  for (const f of g.fighters) {
    if (f.state === 'dead' || f.hidden) continue;
    let sy = null;
    for (const s of g.surfaces) if (f.x >= s.x1 - 6 && f.x <= s.x2 + 6 && s.y >= f.y - 3 && (sy === null || s.y < sy)) sy = s.y;
    if (sy === null) continue;
    const d = sy - f.y, k = clamp(1 - d / 420, 0.25, 1);
    ctx.fillStyle = `rgba(0,0,0,${0.34 * k})`; ctx.beginPath(); ctx.ellipse(f.x, sy + 2.5, f.ch.w * 0.62 * k, 5.5 * k, 0, 0, TAU); ctx.fill();
  }
}

// Coup fatal : l'arrière-plan s'assombrit, des éclairs partent du point d'impact.
function drawFinisher(ctx, q) {
  const k = q.t / q.dur, fade = k < 0.8 ? 1 : (1 - k) / 0.2, r = seeded(q.seed + Math.floor(q.t / 3) * 7);
  ctx.save();
  ctx.fillStyle = `rgba(${q.last ? '30,0,12' : '8,8,24'},${(q.last ? 0.78 : 0.5) * fade})`; ctx.fillRect(q.x - 4000, q.y - 4000, 8000, 8000);
  ctx.globalAlpha = fade; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  const n = q.last ? 16 : 9;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * TAU + r() * 0.5, len = 260 + r() * 520; let x = q.x, y = q.y;
    ctx.beginPath(); ctx.moveTo(x, y);
    for (let s = 1; s <= 5; s++) { const d = len * s / 5, j = (r() - 0.5) * 46; x = q.x + Math.cos(a) * d - Math.sin(a) * j; y = q.y + Math.sin(a) * d + Math.cos(a) * j; ctx.lineTo(x, y); }
    ctx.strokeStyle = q.last ? (i % 2 ? '#ff2d55' : '#ffffff') : (i % 2 ? '#7dd3fc' : '#ffffff'); ctx.lineWidth = 2 + r() * 5; ctx.stroke();
  }
  const gr = ctx.createRadialGradient(q.x, q.y, 0, q.x, q.y, 150);
  gr.addColorStop(0, 'rgba(255,255,255,0.95)'); gr.addColorStop(0.35, q.last ? 'rgba(255,60,90,0.6)' : 'rgba(125,211,252,0.5)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = gr; ctx.beginPath(); ctx.arc(q.x, q.y, 150, 0, TAU); ctx.fill();
  ctx.restore();
}
// Aplomb : tant qu'il encaisse, un rempart de lumière dorée devant la lame plantée ; il blanchit quand un coup vient d'être absorbé.
function drawWards(ctx, g) {
  for (const f of g.fighters) {
    const m = f.move; if (f.state !== 'attack' || !m || !m.brace || !m.armor || f.mt < m.armor[0] || f.mt > m.armor[1] + 3 || f.hidden) continue;
    const k = clamp(Math.min((f.mt - m.armor[0] + 1) / 5, (m.armor[1] + 4 - f.mt) / 4), 0, 1), hot = f.dmgMul > 1, R = f.ch.h * 0.66, cx = f.x + f.facing * 4, cy = f.y - f.ch.h * 0.5, t = g.frame;
    const mid = f.facing > 0 ? 0 : Math.PI, a0 = mid - 1.2, a1 = mid + 1.2;
    ctx.save(); ctx.lineCap = 'round';
    ctx.globalAlpha = k; const gr = ctx.createRadialGradient(cx + f.facing * R * 0.7, cy, 4, cx + f.facing * R * 0.7, cy, R * 1.05);
    gr.addColorStop(0, hot ? 'rgba(255,255,255,0.34)' : 'rgba(253,224,71,0.2)'); gr.addColorStop(1, 'rgba(253,224,71,0)'); ctx.fillStyle = gr; ctx.beginPath(); ctx.arc(cx + f.facing * R * 0.7, cy, R * 1.05, 0, TAU); ctx.fill();
    ctx.strokeStyle = hot ? '#ffffff' : '#fde68a'; ctx.lineWidth = hot ? 6 : 4.5; ctx.beginPath(); ctx.arc(cx, cy, R, a0, a1); ctx.stroke();
    ctx.globalAlpha = k * 0.55; ctx.strokeStyle = '#fbbf24'; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.arc(cx, cy, R * 0.86, a0 + 0.22, a1 - 0.22); ctx.stroke();
    ctx.globalAlpha = k * 0.9; ctx.fillStyle = '#ffffff';                                    // éclats qui courent le long du rempart
    for (let i = 0; i < 3; i++) { const u = ((t * 0.035 + i / 3) % 1), a = a0 + (a1 - a0) * u, s = 2 + 2.5 * Math.sin(u * Math.PI); ctx.beginPath(); ctx.arc(cx + Math.cos(a) * R, cy + Math.sin(a) * R, s, 0, TAU); ctx.fill(); }
    if (f.grounded) { ctx.globalAlpha = k * 0.75; ctx.strokeStyle = '#fbbf24'; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.ellipse(f.x + f.facing * 26, f.y, 50 + 5 * Math.sin(t * 0.3), 9, 0, 0, TAU); ctx.stroke(); }
    ctx.restore();
  }
}
// Bulle au bord de l'écran quand un combattant sort du champ.
function drawBubbles(ctx, g) {
  const V = View, c = V.cam;
  for (const f of g.fighters) {
    if (f.state === 'dead' || f.state === 'respawn') continue;
    const sx = (f.x - c.x) * c.z + V.W / 2, sy = (f.y - f.ch.h * 0.5 - c.y) * c.z + V.H / 2, m = 30;
    if (sx > -8 && sx < V.W + 8 && sy > -8 && sy < V.H + 8) continue;
    const bx = clamp(sx, m + V.inset.l, V.W - m - V.inset.r), by = clamp(sy, m + V.inset.t, V.H - m - 70), col = SLOT_COLORS[f.id % 4];
    ctx.save(); ctx.beginPath(); ctx.arc(bx, by, 24, 0, TAU); ctx.fillStyle = 'rgba(10,12,22,0.8)'; ctx.fill(); ctx.lineWidth = 3; ctx.strokeStyle = col; ctx.stroke(); ctx.clip();
    drawPortrait(ctx, f.ch, f.alt, bx - 2, by + 30, 44); ctx.restore();
    const a = Math.atan2(sy - by, sx - bx);
    ctx.fillStyle = col; ctx.beginPath(); ctx.moveTo(bx + Math.cos(a) * 34, by + Math.sin(a) * 34); ctx.lineTo(bx + Math.cos(a + 0.5) * 25, by + Math.sin(a + 0.5) * 25); ctx.lineTo(bx + Math.cos(a - 0.5) * 25, by + Math.sin(a - 0.5) * 25); ctx.closePath(); ctx.fill();
  }
}

function skewText(ctx, txt, x, y, px, fill, stroke, lw) {
  ctx.save(); ctx.translate(x, y); ctx.transform(1, 0, -0.18, 1, 0, 0);
  ctx.font = font(px, 900); ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  if (stroke) { ctx.lineJoin = 'round'; ctx.lineWidth = lw || px * 0.16; ctx.strokeStyle = stroke; ctx.strokeText(txt, 0, 0); }
  ctx.fillStyle = fill; ctx.fillText(txt, 0, 0); ctx.restore();
}

function drawHUD(ctx, g) {
  const V = View, W = V.W, H = V.H, n = g.fighters.length, base = H - V.inset.b - 12;
  const sc = clamp(H / 400, 0.8, 1.5);
  g.fighters.forEach((f, i) => {
    const cx = W * (i + 1) / (n + 1), L = colorsOf(f), col = SLOT_COLORS[i % 4];
    const pw = 150 * sc, ph = 44 * sc, x = cx - pw / 2, y = base - ph;
    ctx.save();
    ctx.globalAlpha = f.stocks > 0 ? 1 : 0.4;
    ctx.fillStyle = 'rgba(8,10,18,0.72)'; ctx.beginPath(); ctx.moveTo(x + 14, y); ctx.lineTo(x + pw, y); ctx.lineTo(x + pw - 14, y + ph); ctx.lineTo(x, y + ph); ctx.closePath(); ctx.fill();
    ctx.fillStyle = col; ctx.beginPath(); ctx.moveTo(x + 14, y); ctx.lineTo(x + 22, y); ctx.lineTo(x + 8, y + ph); ctx.lineTo(x, y + ph); ctx.closePath(); ctx.fill();
    // portrait
    ctx.save(); ctx.beginPath(); ctx.arc(x + 40 * sc, y + ph * 0.5, 17 * sc, 0, TAU); ctx.fillStyle = L.dark; ctx.fill(); ctx.clip();
    drawPortrait(ctx, f.ch, f.alt, x + 38 * sc, y + ph * 0.5 + 56 * sc, 70 * sc); ctx.restore();
    // nom + vies (au-dessus du panneau)
    const label = (View.tags ? View.tags[i] + ' · ' : f.kind === 'cpu' ? 'ORDI · ' : 'J' + (i + 1) + ' · ') + f.ch.name.toUpperCase();
    ctx.font = font(10.5 * sc, 900); ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic'; ctx.lineJoin = 'round';
    ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(0,0,0,0.75)'; ctx.strokeText(label, x + 18, y - 5 * sc); ctx.fillStyle = '#ffffff'; ctx.fillText(label, x + 18, y - 5 * sc);
    const lw = ctx.measureText(label).width;
    for (let s = 0; s < (g.training ? 0 : f.stocks); s++) {
      ctx.beginPath(); ctx.arc(x + 18 + lw + 10 * sc + s * 11 * sc, y - 9 * sc, 4 * sc, 0, TAU);
      ctx.fillStyle = 'rgba(0,0,0,0.75)'; ctx.fill(); ctx.beginPath(); ctx.arc(x + 18 + lw + 10 * sc + s * 11 * sc, y - 9 * sc, 3.2 * sc, 0, TAU); ctx.fillStyle = col; ctx.fill();
    }
    // pourcentage
    if (f.stocks > 0 && f.state !== 'dead') {
      const shake = f.flash > 0 ? f.flash * 0.6 : 0, px = x + pw - 20 * sc + rnd(-shake, shake), py = y + ph * 0.5 + rnd(-shake, shake);
      const whole = Math.floor(f.pct), dec = Math.floor((f.pct - whole) * 10);
      ctx.save(); ctx.translate(px, py); ctx.transform(1, 0, -0.16, 1, 0, 0); ctx.textAlign = 'right'; ctx.textBaseline = 'middle';
      ctx.lineJoin = 'round'; ctx.strokeStyle = 'rgba(0,0,0,0.85)'; ctx.fillStyle = pctColor(f.pct);
      ctx.font = font(13 * sc, 900); ctx.lineWidth = 3; ctx.strokeText('.' + dec + '%', 0, 6 * sc); ctx.fillText('.' + dec + '%', 0, 6 * sc);
      const dw = ctx.measureText('.' + dec + '%').width;
      ctx.font = font(30 * sc, 900); ctx.lineWidth = 5; ctx.strokeText(whole, -dw - 1, 0); ctx.fillText(whole, -dw - 1, 0);
      ctx.restore();
    }
    if (f.ch.heat && f.stocks > 0) {           // jauge de chaleur
      const gx = x + 62 * sc, gy = y + ph - 8 * sc, gw = pw - 84 * sc, gh = 4.5 * sc, k = f.heat / 100, full = k >= 1;
      ctx.fillStyle = 'rgba(0,0,0,0.6)'; rr(ctx, gx - 1.5, gy - 1.5, gw + 3, gh + 3, 3); ctx.fill();
      const hg = ctx.createLinearGradient(gx, 0, gx + gw, 0); hg.addColorStop(0, '#f97316'); hg.addColorStop(1, '#fde047');
      ctx.fillStyle = full ? (g.frame % 12 < 6 ? '#ffffff' : '#fde047') : hg; rr(ctx, gx, gy, Math.max(2, gw * k), gh, 2); ctx.fill();
      if (full) { ctx.font = font(9 * sc, 900); ctx.textAlign = 'right'; ctx.textBaseline = 'alphabetic'; ctx.lineJoin = 'round'; ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(0,0,0,0.8)'; ctx.strokeText('↓ + SPÉCIAL !', x + pw - 4, y - 5 * sc); ctx.fillStyle = g.frame % 20 < 10 ? '#fde047' : '#ffffff'; ctx.fillText('↓ + SPÉCIAL !', x + pw - 4, y - 5 * sc); }
    }
    ctx.restore();
  });
  // chrono
  if (g.sudden && !g.over && g.intro <= 0) skewText(ctx, 'MORT SUBITE', W / 2, V.inset.t + 22 * sc, 15 * sc, g.frame % 40 < 20 ? '#fecdd3' : '#ffffff', '#e11d48', 4);
  if (g.timeLimit) {
    const s = Math.max(0, Math.ceil(g.timeLeft / 60)), txt = Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0');
    skewText(ctx, txt, W / 2, V.inset.t + 24 * sc, 24 * sc, s <= 30 ? '#ff6b6b' : '#ffffff', 'rgba(0,0,0,0.7)', 5);
  }
  // décompte
  if (g.intro > 0 && g.sudden) {
    const k = Math.min(1, (130 - g.intro) / 10);
    ctx.fillStyle = `rgba(60,0,14,${0.45 * k})`; ctx.fillRect(0, 0, W, H);
    skewText(ctx, 'MORT SUBITE', W / 2, H * 0.4, H * 0.19 * (1.5 - 0.5 * k), '#ffffff', '#e11d48');
    skewText(ctx, '300 % · une seule vie', W / 2, H * 0.56, H * 0.06, '#fecdd3', 'rgba(0,0,0,0.75)');
  } else if (g.intro > 0) {
    const n3 = Math.ceil(g.intro / 50), k = (g.intro % 50) / 50;
    skewText(ctx, String(n3), W / 2, H * 0.4, H * 0.3 * (0.8 + k * 0.4), '#ffffff', 'rgba(0,0,0,0.75)');
  } else if (g.frame - 150 < 45 && !g.over && !g.sudden && !g.training) {
    skewText(ctx, 'GO !', W / 2, H * 0.4, H * 0.3, '#ffd23f', 'rgba(0,0,0,0.75)');
  }
  if (g.over) {
    const k = Math.min(1, g.overT / 12);
    skewText(ctx, g.timeout ? 'TEMPS ÉCOULÉ !' : 'TERMINÉ !', W / 2, H * 0.42, H * 0.2 * (1.6 - 0.6 * k), '#ffffff', '#e11d48');
  }
}
