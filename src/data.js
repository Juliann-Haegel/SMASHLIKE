'use strict';
// ============================================================
//  ÉCLATS — données : personnages, coups, terrains
//  Tout est original : noms, valeurs, formes.
//  Échelle : 1 unité ≈ 1/92 de la taille de Kael. 60 images/s.
// ============================================================
const TAU = Math.PI * 2, D2R = Math.PI / 180;
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const sgn = v => (v < 0 ? -1 : v > 0 ? 1 : 0);
const lerp = (a, b, t) => a + (b - a) * t;
const rnd = (a = 1, b) => (b === undefined ? Math.random() * a : a + Math.random() * (b - a));
const approach = (v, target, step) => (v < target ? Math.min(target, v + step) : Math.max(target, v - step));

// --- Trajectoires de frappe. Angles en degrés : 0 = devant, 90 = haut, -90 = bas, 180 = derrière.
// arc    : le membre (ou l'arme) balaie de a0 à a1 à la distance len de son pivot (épaule ou hanche).
// thrust : le membre s'étend de l0 à l1 dans la direction a.
// zone   : zone fixe par rapport aux pieds (x vers l'avant, y vers le haut).
function arc(limb, a0, a1, len, r, o) { return Object.assign({ limb, a0, a1, l0: len, l1: len, r }, o || {}); }
// sweep : balayage dont l'allonge change en route (a0→a1 et l0→l1) ; px/py déplacent le pivot.
function sweep(limb, a0, a1, l0, l1, r, o) { return Object.assign({ limb, a0, a1, l0, l1, r }, o || {}); }
function thrust(limb, a, l0, l1, r, o) { return Object.assign({ limb, a0: a, a1: a, l0, l1, r }, o || {}); }
function zone(x, y, r, o) { return Object.assign({ limb: 'fx', x, y, r }, o || {}); }
// hp : une frappe active des images s à e. dégâts, angle (361 = angle « standard »), éjection de base, croissance.
function hp(s, e, sw, dmg, ang, bkb, kbg, o) { return Object.assign({ s, e, sw, dmg, ang, bkb, kbg, g: 0, dir: 'face' }, o || {}); }
// Rapetisse un jeu de coups : hauteurs des zones et des tirs multipliées par k (personnage plus petit que le gabarit d'origine).
function shrink(mv, k) {
  for (const m of Object.values(mv)) {
    for (const q of m.parts || []) { const w = q.sw; if (!w) continue; if (w.limb === 'fx') { if (w.y > 0) w.y = Math.round(w.y * k); } else if (w.py != null) w.py = Math.round(w.py * k); }
    if (m.proj && m.proj.y > 0 && !m.proj.ground) m.proj.y = Math.round(m.proj.y * k);
  }
  return mv;
}
function move(name, total, parts, o) { return Object.assign({ name, total, parts, air: false, landLag: 0 }, o || {}); }

function swingAt(ch, sw, k) {
  if (sw.limb === 'fx') return { px: sw.x, py: sw.y, a: 0, len: 0, tx: sw.x, ty: sw.y };
  const sk = ch.sk, leg = sw.limb === 'foot' || sw.limb === 'footB';
  const px = sw.px !== undefined ? sw.px : (leg ? sk.hip[0] : sk.sh[0]);
  const py = sw.py !== undefined ? sw.py : (leg ? sk.hip[1] : sk.sh[1]);
  const a = lerp(sw.a0, sw.a1, k) * D2R, len = lerp(sw.l0, sw.l1, k);
  return { px, py, a, len, tx: px + Math.cos(a) * len, ty: py + Math.sin(a) * len };
}
// Cercles de collision d'une frappe à l'image t (repère local du combattant).
function partCircles(ch, p, t, out) {
  const sw = p.sw, k = p.e > p.s ? clamp((t - p.s) / (p.e - p.s), 0, 1) : 1, q = swingAt(ch, sw, k);
  if (sw.limb === 'fx') { out.push({ x: q.tx, y: q.ty, r: sw.r }); return out; }
  const cx = Math.cos(q.a), sy = Math.sin(q.a);
  if (sw.limb === 'wpn') {
    out.push({ x: q.px + cx * (q.len - sw.r * 0.4), y: q.py + sy * (q.len - sw.r * 0.4), r: sw.r, tip: true });
    out.push({ x: q.px + cx * q.len * 0.6, y: q.py + sy * q.len * 0.6, r: sw.r });
    out.push({ x: q.px + cx * q.len * 0.28, y: q.py + sy * q.len * 0.28, r: sw.r * 0.85 });
  } else {
    out.push({ x: q.tx, y: q.ty, r: sw.r });
    out.push({ x: q.px + cx * q.len * 0.5, y: q.py + sy * q.len * 0.5, r: sw.r * 0.8 });
  }
  return out;
}

// Coups communs (saisies, attaques de relevée) adaptés à l'allonge de chaque personnage.
function common(limb, limbB, reach, r, gs, slide, o) {
  return {
    grab: move('grab', gs + 28, [hp(gs, gs + 1, thrust('hand', -14, 16, reach * 0.64, 13), 0, 0, 0, 0, { grab: true })]),
    dashGrab: move('dashGrab', gs + 36, [hp(gs + 3, gs + 5, thrust('hand', -14, 16, reach * 0.72, 14), 0, 0, 0, 0, { grab: true })], { vel: { s: 1, e: gs + 3, vx: slide } }),
    ledgeAtk: move('ledgeAtk', 54, [hp(24, 26, thrust(limb, 0, 20, reach, r, o), 9, 45, 90, 20)], { intang: [1, 22] }),
    getupAtk: move('getupAtk', 46, [
      hp(18, 19, thrust(limb, 0, 20, reach * 0.9, r, Object.assign({ py: 24 }, o)), 7, 48, 80, 50, { dir: 'away' }),
      hp(22, 23, thrust(limbB, 180, 20, reach * 0.9, r, Object.assign({ py: 24 }, o)), 7, 48, 80, 50, { dir: 'away' })], { intang: [1, 22], pose: 'crouch' }),
  };
}
function throwsFor(P) {
  return {
    f: { dmg: 7 * P, ang: 42, bkb: 62, kbg: 55, dir: 'face' },
    b: { dmg: 9 * P, ang: 42, bkb: 62, kbg: 78, dir: 'back' },
    u: { dmg: 6.5 * P, ang: 88, bkb: 60, kbg: 72, dir: 'face' },
    d: { dmg: 5 * P, ang: 72, bkb: 55, kbg: 30, dir: 'face' },
  };
}

// Tenues supplémentaires (la 1re tenue alternative est définie avec le personnage).
const SKINS_EXTRA = {
  kael: [{ main: '#d7dbe4', dark: '#4b5563', accent: '#ef4444', hair: '#111827' }, { main: '#15803d', dark: '#14342b', accent: '#a78bfa', hair: '#7c2d12' }],
  tonk: [{ main: '#1d4ed8', dark: '#172554', accent: '#e2e8f0', hair: '#0f172a', skin: '#d6d3d1' }, { main: '#52525b', dark: '#18181b', accent: '#a3e635', hair: '#27272a', skin: '#78716c' }],
  vif: [{ main: '#7c3aed', dark: '#2e1065', accent: '#fde047', skin: '#e9e2f5', hair: '#a78bfa' }, { main: '#1f2937', dark: '#0b0f17', accent: '#ef4444', skin: '#d6d3d1', hair: '#64748b' }],
  nova: [{ main: '#0d9488', dark: '#134e4a', accent: '#fca5a5', hair: '#fef3c7' }, { main: '#334155', dark: '#030712', accent: '#c084fc', hair: '#e5e7eb' }],
  braise: [{ main: '#7c3aed', dark: '#1e1b4b', accent: '#f472b6', skin: '#ede9fe', hair: '#3b2a6b' }, { main: '#f59e0b', dark: '#292524', accent: '#ef4444', skin: '#fef3c7', hair: '#44403c' }],
  plume: [{ main: '#fde68a', dark: '#92400e', accent: '#16a34a', hair: '#16a34a' }, { main: '#fbcfe8', dark: '#9d174d', accent: '#7c3aed', hair: '#7c3aed' }],
  mio: [{ main: '#6366f1', dark: '#1e1b4b', accent: '#fb923c', skin: '#e0e7ff', hair: '#475569' }, { main: '#ef4444', dark: '#450a0a', accent: '#fef9c3', skin: '#e7e5e4', hair: '#292524' }],
  tic: [{ main: '#86efac', dark: '#14532d', accent: '#fde047', skin: '#f97316', hair: '#7c2d12' }, { main: '#3f3f46', dark: '#09090b', accent: '#a78bfa', skin: '#e879f9', hair: '#701a75' }],
  rotin: [{ main: '#8a5a34', dark: '#2b1a10', accent: '#facc15', skin: '#f1e4c8', hair: '#3f8f4f' }, { main: '#3f3f46', dark: '#111114', accent: '#a3e635', skin: '#e5e5e5', hair: '#7c3aed' }],
  osgar: [{ main: '#15803d', dark: '#292524', accent: '#fb923c', skin: '#fef3c7', hair: '#a16207' }, { main: '#18181b', dark: '#09090b', accent: '#f43f5e', skin: '#d4d4d8', hair: '#3f3f46' }],
  morvane: [{ main: '#0f766e', dark: '#134e4a', accent: '#fb7185', skin: '#ecfccb', hair: '#facc15' }, { main: '#1c1917', dark: '#0c0a09', accent: '#f97316', skin: '#d6d3d1', hair: '#dc2626' }],
  zig: [{ main: '#84a81c', dark: '#3f4a12', accent: '#fde047', skin: '#84a81c', hair: '#e7e5e4' }, { main: '#57534e', dark: '#1c1917', accent: '#ef4444', skin: '#57534e', hair: '#fca5a5' }],
  groik: [{ main: '#2f7f9f', dark: '#164e63', accent: '#fb923c', skin: '#2f7f9f', hair: '#7c2d12' }, { main: '#8a8580', dark: '#44403c', accent: '#22d3ee', skin: '#a8a29e', hair: '#57534e' }],
  brak: [{ main: '#e5e7eb', dark: '#44403c', accent: '#f43f5e', skin: '#fbcfc0', hair: '#cbd5e1' }, { main: '#3f3f46', dark: '#0c0a09', accent: '#a3e635', skin: '#d6d3d1', hair: '#18181b' }],
  sylve: [{ main: '#b91c1c', dark: '#292524', accent: '#fef3c7', skin: '#f2c9a0', hair: '#1f2937' }, { main: '#6d28d9', dark: '#1e1b4b', accent: '#5eead4', skin: '#e9d5c0', hair: '#e5e7eb' }],
  brom: [{ main: '#3a3230', dark: '#7a1f1f', accent: '#f97316', skin: '#e8b48a', hair: '#e5e7eb' }, { main: '#a8743a', dark: '#3f5a2a', accent: '#a3e635', skin: '#d6c2ad', hair: '#3b2a20' }],
  aldric: [{ main: '#3f8f4f', dark: '#4a3a2a', accent: '#d9b45a', skin: '#f0c8a0', hair: '#b4532a' }, { main: '#7c3aed', dark: '#1f1f24', accent: '#4a4a58', skin: '#d9b08c', hair: '#e7e5e4' }],
  yoru: [{ main: '#3d3d46', dark: '#16161a', accent: '#f59e0b', skin: '#e3b48f', hair: '#9aa3b2' }, { main: '#e5e7eb', dark: '#64748b', accent: '#38bdf8', skin: '#d9a27a', hair: '#cbd5e1' }],
  tibur: [{ main: '#3f7d4f', dark: '#3b2a1a', accent: '#f8fafc', skin: '#c58f66', hair: '#fbbf24' }, { main: '#3a3340', dark: '#16131a', accent: '#a78bfa', skin: '#e8c39e', hair: '#e5e7eb' }],
  ortie: [{ main: '#1f6f6b', dark: '#3a2a1a', accent: '#f472b6', skin: '#c9a7e8', hair: '#fde68a' }, { main: '#e8e4d8', dark: '#57534e', accent: '#22c55e', skin: '#f0c8a0', hair: '#7c2d12' }],
  rivet: [{ main: '#d9a520', dark: '#4a370a', accent: '#1f2937', skin: '#9ca3af', hair: '#e5e7eb' }, { main: '#3b6fd4', dark: '#14244d', accent: '#fbbf24', skin: '#9ca3af', hair: '#e5e7eb' }],
  senn: [{ main: '#a8324a', dark: '#3b1220', accent: '#fde68a', skin: '#e8c39e', hair: '#f1f5f9' }, { main: '#3f6b4f', dark: '#16261c', accent: '#fca5a5', skin: '#e8c39e', hair: '#e7e5e4' }],
  mirel: [{ main: '#b3261e', dark: '#431407', accent: '#fcd34d', skin: '#f0c8a0', hair: '#fde68a' }, { main: '#e7e5e4', dark: '#334155', accent: '#38bdf8', skin: '#e2d4c8', hair: '#7c2d12' }],
};
const SKIN_NAMES = ['Classique', 'Tenue 2', 'Tenue 3', 'Tenue 4'];
const CHARS = {};
const CHAR_IDS = [];
// Kit de poids lourd : tous les coups sont ralentis d'un facteur k (élan, frappe, récupération) et frappent dk fois plus fort.
function heavyKit(moves, k, dk, skip, rec) {
  const F = v => Math.round(v * k), F2 = a => [F(a[0]), F(a[1])];
  for (const n in moves) {
    const m = moves[n]; if (skip && skip[n]) continue;
    const e0 = m.parts.length ? m.parts[m.parts.length - 1].e : m.proj ? m.proj.at : 0, tot0 = m.total;
    for (const p of m.parts) { const len = p.e - p.s; p.s = F(p.s); p.e = p.s + Math.max(len, Math.round(len * k)); if (p.dmg) p.dmg = Math.round(p.dmg * dk * 10) / 10; if (p.cmd) p.cmd.dmg = Math.round(p.cmd.dmg * dk * 10) / 10; }
    const e1 = m.parts.length ? m.parts[m.parts.length - 1].e : m.proj ? F(m.proj.at) : 0; m.total = e1 + Math.round((tot0 - e0) * (rec || 1));   // l'élan s'allonge, la récupération beaucoup moins
    if (typeof m.charge === 'number') m.charge = F(m.charge);
    for (const key of ['armor', 'ac', 'intang', 'counter']) if (Array.isArray(m[key])) m[key] = F2(m[key]);
    for (const key of ['nextFrom', 'landLag', 'ledgeFrom']) if (typeof m[key] === 'number') m[key] = F(m[key]);
    if (m.vel) { m.vel = Object.assign({}, m.vel, { s: F(m.vel.s), e: F(m.vel.e) }); if (m.vel.vx && m.vel.e > m.vel.s) m.vel.vx = Math.round(m.vel.vx / k * 10) / 10; }
    if (m.proj) m.proj = Object.assign({}, m.proj, { at: F(m.proj.at), dmg: Math.round(m.proj.dmg * dk * 10) / 10 });
  }
  return moves;
}
function defChar(id, o, moves) {
  const c = Object.assign({ id, airJumps: 1, squat: 3, zoner: 0, airBase: 0.05, pow: 1, tipper: 0, heat: 0, glide: 0 }, o);
  c.initDash *= 0.8; c.run *= 0.76;          // sprint un peu moins rapide (réglage global)
  // attaques puissantes : élan plus long pour tout le monde (+35 % et 2 images, soit entre 6 et 8 images) ; la frappe et la récupération ne changent pas
  for (const n of ['fsmash', 'usmash', 'dsmash']) {
    const m = moves[n]; if (!m || !m.parts.length) continue;
    const d = Math.max(4, Math.min(6, Math.round(m.parts[0].s * 0.35))) + 2;
    for (const p of m.parts) { p.s += d; p.e += d; }
    m.total += d; if (typeof m.charge === 'number') m.charge += d;
    for (const key of ['armor', 'intang']) if (Array.isArray(m[key])) m[key] = [m[key][0] + d, m[key][1] + d];
    if (m.vel) m.vel = Object.assign({}, m.vel, { s: m.vel.s + d, e: m.vel.e + d });
  }
  c.moves = moves; c.throws = throwsFor(c.pow);
  c.look.skins = [c.look.alt].concat(SKINS_EXTRA[id] || []);
  CHARS[id] = c; CHAR_IDS.push(id);
}

// ---------- KAEL : bretteur — allonge, coups en arc, contre ----------
defChar('kael', {
  name: 'Kael', title: 'Le bretteur', desc: 'La pointe de sa lame frappe plus fort. Estoc à charger, volte en quatre coups (spécial côté ×4 ; stick vers le haut ou le bas pour changer la suite), contre, croissant aérien qui éjecte selon l\'endroit touché.',
  trait: 'Pointe de lame', tipper: 1.25, fxJ: 20,
  weight: 98, walk: 6.2, initDash: 10.4, run: 9.2, dashLen: 11, traction: 0.6,
  air: 5.3, airAdd: 0.38, airFric: 0.07, grav: 0.46, fall: 8.6, jump: 12.6, shorthop: 8.8, djump: 12.6,
  h: 92, w: 38, range: 96,
  ledge: { upT: 36, upX: 28, rollT: 46, rollX: 150 },                      // remontées calées sur ses animations
  sk: { hip: [0, 38], sh: [2, 68], headR: 13.5, headD: 14.5, armU: 17, armL: 17, legU: 20, legL: 20, th: 8, blade: 60 },
  look: { kind: 'kael', pose: 'blade', main: '#a3202c', dark: '#3b0d12', accent: '#e8c36a', skin: '#f2c9a5', hair: '#2a1d1a',
    alt: { main: '#2f6fe4', dark: '#1b2f6b', accent: '#fbbf24', hair: '#253a8a' } },
}, Object.assign(common('wpn', 'wpn', 96, 16, 7, 7), {
  // Chaque coup suit son animation (modèle « épéiste v22 ») : les images actives et l'arc de la lame sont mesurés sur la pointe de l'épée, image par image.
  jab: move('jab', 25, [hp(3, 6, sweep('wpn', -27, 14, 58, 75, 15, { px: 11, py: 53 }), 4, 361, 30, 25)], { next: 'jab2', nextFrom: 9 }),
  jab2: move('jab2', 28, [hp(2, 4, sweep('wpn', -4, 1, 81, 77, 15, { px: -3, py: 54 }), 5, 361, 50, 70)]),
  ftilt: move('ftilt', 33, [hp(6, 10, sweep('wpn', -59, 74, 50, 86, 16, { px: 18, py: 46 }), 9.5, 361, 40, 85)]),
  utilt: move('utilt', 33, [hp(5, 10, sweep('wpn', -19, 176, 64, 45, 16, { px: 5, py: 79 }), 7.5, 102, 45, 82)]),
  dtilt: move('dtilt', 23, [hp(5, 7, sweep('wpn', -10, -14, 77, 86, 13, { px: -1, py: 34 }), 8, 18, 35, 55)], { pose: 'crouch' }),
  dash: move('dash', 49, [hp(10, 16, sweep('wpn', -53, 56, 58, 84, 16, { px: 11, py: 52 }), 10, 60, 60, 55)], { vel: { s: 1, e: 16, vx: 9.5 } }),
  // Attaques puissantes : images écrites avant l'allongement commun de l'élan (6 images ajoutées à tous les personnages).
  fsmash: move('fsmash', 51, [
    hp(9, 10, sweep('wpn', 89, 31, 70, 77, 19, { px: 8, py: 55 }), 15.5, 361, 38, 87),
    hp(11, 12, sweep('wpn', 13, -13, 80, 80, 19, { px: 8, py: 40 }), 15.5, 361, 38, 87)], { charge: 4 }),
  usmash: move('usmash', 58, [
    hp(9, 12, sweep('wpn', -11, 87, 55, 88, 17, { px: -1, py: 50 }), 14.5, 88, 40, 98),
    hp(13, 18, sweep('wpn', 92, 87, 86, 85, 17, { px: 8, py: 58 }), 14.5, 88, 40, 98)], { charge: 4 }),
  dsmash: move('dsmash', 55, [
    hp(3, 6, sweep('wpn', -38, -17, 56, 87, 16, { px: -8, py: 44 }), 9, 32, 40, 85),
    hp(19, 20, sweep('wpn', -139, -165, 64, 81, 16, { px: -6, py: 44 }), 13, 35, 40, 90, { dir: 'back', g: 1 }),
    hp(21, 21, sweep('wpn', -163, -163, 64, 64, 16, { px: -21, py: 39 }), 13, 35, 40, 90, { dir: 'back', g: 1 })], { charge: 2 }),
  // Double moulinet : un premier coup montant devant lui, puis la lame retombe, remonte au-dessus de sa tête et retombe encore.
  nair: move('nair', 49, [
    hp(3, 8, sweep('wpn', -47, 87, 29, 58, 16, { px: 21, py: 44 }), 3.5, 75, 30, 20, { hl: 0.6 }),
    hp(11, 14, sweep('wpn', 46, -9, 55, 55, 15, { px: 17, py: 54 }), 6.5, 361, 38, 82, { g: 1, dir: 'away' }),
    hp(16, 18, sweep('wpn', 117, 120, 60, 61, 15, { px: 13, py: 66 }), 6.5, 361, 38, 82, { g: 1, dir: 'away' }),
    hp(19, 20, sweep('wpn', 54, -11, 55, 62, 15, { px: 10, py: 55 }), 6.5, 361, 38, 82, { g: 1, dir: 'away' }),
    hp(21, 22, sweep('wpn', -25, -41, 64, 59, 15, { px: 3, py: 57 }), 6.5, 361, 38, 82, { g: 1, dir: 'away' })], { air: true, landLag: 8, ac: [3, 32] }),
  fair: move('fair', 37, [
    hp(5, 6, sweep('wpn', 82, -4, 37, 76, 16, { px: 3, py: 58 }), 8.5, 38, 32, 82),
    hp(7, 8, sweep('wpn', -39, -74, 69, 74, 16, { px: 9, py: 56 }), 8.5, 38, 32, 82)], { air: true, landLag: 12, ac: [3, 27] }),
  bair: move('bair', 39, [
    hp(5, 6, sweep('wpn', -103, -146, 69, 86, 15, { px: 3, py: 61 }), 10, 28, 35, 88, { dir: 'back' }),
    hp(7, 9, sweep('wpn', -176, -202, 61, 68, 15, { px: -20, py: 43 }), 10, 28, 35, 88, { dir: 'back' })], { air: true, landLag: 11, ac: [4, 30] }),
  uair: move('uair', 45, [
    hp(5, 7, sweep('wpn', 2, 111, 53, 56, 16, { px: 8, py: 79 }), 9, 72, 30, 85),
    hp(8, 9, sweep('wpn', 152, 157, 85, 76, 16, { px: 30, py: 66 }), 9, 72, 30, 85)], { air: true, landLag: 8, ac: [3, 30] }),
  // Croissant : large coup circulaire sous lui, de l'arrière vers l'avant ; on est éjecté dans le prolongement de la lame.
  dair: move('dair', 59, [hp(8, 12, sweep('wpn', -168, -15, 81, 78, 17, { px: 0, py: 59 }), 11, 270, 22, 78, { radial: true })], { air: true, landLag: 15, ac: [5, 44] }),
  // Percée : estoc à charger (spécial maintenu). À pleine charge, il brise un bouclier intact.
  nspecial: move('nspecial', 55, [hp(22, 26, sweep('wpn', 4, -1, 68, 87, 15, { px: 8, py: 50 }), 8, 361, 42, 78, { sd: 44 })], { charge: 14, chargeMax: 70, chargeMul: 1.5, vel: { s: 20, e: 24, vx: 7 } }),
  // Volte : quatre coups enchaînés en rappuyant sur spécial. À partir du deuxième, le stick choisit la suite :
  // neutre = devant, haut = vers le haut, bas = au ras du sol. Le quatrième conclut : éjection devant, en l'air, ou série de cinq piqûres.
  sspecial: move('sspecial', 39, [hp(6, 10, sweep('wpn', -57, 20, 57, 82, 16, { px: 8, py: 54 }), 3.5, 66, 26, 6)], { vel: { s: 1, e: 10, vx: 3.2 }, next: 'sspecial2', nextUp: 'sspecial2u', nextBtn: 'special', nextFrom: 11, nextTo: 32 }),
  sspecial2: move('sspecial2', 38, [hp(3, 6, sweep('wpn', 30, -9, 71, 85, 16, { px: 5, py: 50 }), 3.5, 60, 28, 6)], { vel: { s: 1, e: 8, vx: 2.8 }, next: 'sspecial3', nextUp: 'sspecial3u', nextDown: 'sspecial3d', nextBtn: 'special', nextFrom: 8, nextTo: 32 }),
  sspecial2u: move('sspecial2u', 38, [
    hp(2, 3, sweep('wpn', -6, 21, 62, 71, 16, { px: 5, py: 51 }), 3.5, 84, 30, 6),
    hp(4, 6, sweep('wpn', 45, 64, 77, 82, 16, { px: 12, py: 53 }), 3.5, 84, 30, 6)], { vel: { s: 1, e: 8, vx: 2 }, next: 'sspecial3', nextUp: 'sspecial3u', nextDown: 'sspecial3d', nextBtn: 'special', nextFrom: 8, nextTo: 32 }),
  sspecial3: move('sspecial3', 43, [hp(2, 5, sweep('wpn', -22, 26, 61, 85, 16, { px: 9, py: 48 }), 4, 50, 30, 8)], { vel: { s: 1, e: 8, vx: 2.8 }, next: 'sspecial4', nextUp: 'sspecial4u', nextDown: 'sspecial4d', nextBtn: 'special', nextFrom: 8, nextTo: 34 }),
  sspecial3u: move('sspecial3u', 43, [
    hp(3, 4, sweep('wpn', 0, 45, 52, 78, 16, { px: 9, py: 53 }), 4, 86, 32, 8),
    hp(5, 6, sweep('wpn', 62, 80, 67, 73, 16, { px: 17, py: 63 }), 4, 86, 32, 8)], { vel: { s: 1, e: 8, vx: 2 }, next: 'sspecial4', nextUp: 'sspecial4u', nextDown: 'sspecial4d', nextBtn: 'special', nextFrom: 8, nextTo: 34 }),
  sspecial3d: move('sspecial3d', 43, [
    hp(2, 3, sweep('wpn', 26, -1, 63, 72, 16, { px: -6, py: 48 }), 4, 22, 30, 8),
    hp(4, 5, sweep('wpn', -23, -28, 53, 55, 16, { px: 27, py: 35 }), 4, 22, 30, 8)], { vel: { s: 1, e: 8, vx: 2.8 }, next: 'sspecial4', nextUp: 'sspecial4u', nextDown: 'sspecial4d', nextBtn: 'special', nextFrom: 8, nextTo: 34 }),
  sspecial4: move('sspecial4', 55, [
    hp(5, 5, sweep('wpn', 42, 42, 50, 50, 18, { px: 18, py: 57 }), 7, 34, 50, 100),
    hp(6, 8, sweep('wpn', -5, 7, 61, 69, 18, { px: 27, py: 48 }), 7, 34, 50, 100)], { vel: { s: 1, e: 9, vx: 3.6 } }),
  sspecial4u: move('sspecial4u', 44, [
    hp(3, 4, sweep('wpn', -4, 35, 60, 76, 17, { px: 1, py: 54 }), 7, 84, 52, 92),
    hp(5, 7, sweep('wpn', 62, 92, 68, 78, 17, { px: 14, py: 62 }), 7, 84, 52, 92)], { vel: { s: 1, e: 8, vx: 2 } }),
  sspecial4d: move('sspecial4d', 74, [
    hp(5, 6, sweep('wpn', -9, -7, 70, 78, 13, { px: 7, py: 40 }), 2, 30, 14, 4, { hl: 0.5 }),
    hp(8, 9, sweep('wpn', -16, -7, 60, 82, 13, { px: 5, py: 39 }), 2, 30, 14, 4, { hl: 0.5, g: 1 }),
    hp(11, 12, sweep('wpn', -16, -9, 60, 83, 13, { px: 6, py: 39 }), 2, 30, 14, 4, { hl: 0.5, g: 2 }),
    hp(14, 15, sweep('wpn', -17, -10, 55, 80, 13, { px: 11, py: 38 }), 2, 30, 14, 4, { hl: 0.5, g: 3 }),
    hp(17, 19, sweep('wpn', -15, -11, 58, 84, 14, { px: 13, py: 37 }), 5, 40, 46, 82, { g: 4 })], { vel: { s: 1, e: 6, vx: 3 } }),
  uspecial: move('uspecial', 47, [
    hp(4, 5, sweep('wpn', -12, 32, 78, 77, 20, { px: 5, py: 46 }), 8, 82, 75, 60),
    hp(6, 8, sweep('wpn', 72, 107, 75, 87, 20, { px: 12, py: 61 }), 8, 82, 75, 60),
    hp(9, 18, sweep('wpn', 115, 103, 85, 77, 16, { px: 9, py: 65 }), 4, 75, 40, 50, { g: 1 })], { vel: { s: 5, e: 5, vy: -16.2 }, helpless: true, ledgeFrom: 14, once: 'up' }),
  dspecial: move('dspecial', 62, [], { counter: [6, 29], pose: 'guard' }),
  counterAtk: move('counterAtk', 40, [
    hp(3, 4, sweep('wpn', -23, -3, 31, 63, 22, { px: 21, py: 47 }), 8, 361, 45, 90),
    hp(5, 6, sweep('wpn', -5, -8, 74, 75, 22, { px: 10, py: 47 }), 8, 361, 45, 90)], { noClank: true }),
  // Saisies : sur place, en course, et en pivot (en course, stick ramené en arrière : il se retourne en saisissant).
  grab: move('grab', 34, [hp(7, 9, thrust('hand', -14, 16, 60, 13), 0, 0, 0, 0, { grab: true })]),
  dashGrab: move('dashGrab', 42, [hp(10, 12, thrust('hand', -14, 16, 68, 14), 0, 0, 0, 0, { grab: true })], { vel: { s: 1, e: 10, vx: 7 } }),
  pivotGrab: move('pivotGrab', 37, [hp(9, 12, thrust('hand', -10, 20, 74, 14), 0, 0, 0, 0, { grab: true })]),
  ledgeAtk: move('ledgeAtk', 55, [
    hp(22, 23, sweep('wpn', 106, 22, 28, 35, 16, { px: 5, py: 38 }), 9, 45, 90, 20),
    hp(24, 25, sweep('wpn', -7, -9, 55, 60, 16, { px: 13, py: 36 }), 9, 45, 90, 20)], { intang: [1, 22] }),
  getupAtk: move('getupAtk', 46, [
    hp(14, 17, sweep('wpn', -27, -19, 69, 87, 16, { px: -7, py: 43 }), 7, 48, 80, 50, { dir: 'away' }),
    hp(22, 23, sweep('wpn', -149, -163, 72, 80, 16, { px: -6, py: 44 }), 7, 48, 80, 50, { dir: 'away' })], { intang: [1, 22], pose: 'crouch' }),
}));

// ---------- TONK : colosse — lent, portée de poings, énorme puissance ----------
defChar('tonk', {
  name: 'Tonk', title: 'Le colosse', desc: 'Lent et lourd. Rocher à charger (spécial maintenu = plus loin), roule en boulet en courant, étau qui saisit sous bouclier, plongeon de tout son poids en l\'air. Toupie (spécial haut) : lancée du sol, elle tourne sur place sans décoller.',
  trait: 'Armure', 
  weight: 152, walk: 4.3, initDash: 8.2, run: 7.5, dashLen: 14, traction: 0.5, squat: 5, roll: { spd: 10.5, e: 12, tot: 23 },
  air: 4.6, airAdd: 0.26, airFric: 0.06, grav: 0.52, fall: 8.8, jump: 12.8, shorthop: 8.7, djump: 12.4,
  h: 116, w: 60, range: 82, pow: 1.3,
  sk: { hip: [0, 42], sh: [5, 84], headR: 18, headD: 17, armU: 26, armL: 30, legU: 22, legL: 22, th: 14 },
  look: { kind: 'brute', main: '#c2410c', dark: '#5b2412', accent: '#fcd34d', skin: '#a8a29e', hair: '#44403c',
    alt: { main: '#0f766e', dark: '#134e4a', accent: '#fda4af', hair: '#1f2937' } },
}, heavyKit(Object.assign(common('hand', 'handB', 84, 26, 8, 6), {
  jab: move('jab', 24, [hp(5, 7, thrust('hand', 0, 24, 68, 22), 5.5, 361, 30, 25)], { next: 'jab2', nextFrom: 12 }),
  jab2: move('jab2', 34, [hp(7, 9, thrust('handB', 5, 24, 76, 24), 7.5, 361, 55, 70)]),
  ftilt: move('ftilt', 35, [hp(9, 12, arc('hand', 70, -20, 76, 26), 13, 46, 40, 90)], { armor: [5, 12] }),
  // Claque au-dessus de la tête : les deux mains se rejoignent en l'air.
  utilt: move('utilt', 38, [hp(9, 13, zone(6, 138, 38), 10, 86, 50, 75), hp(7, 9, zone(30, 98, 24), 7, 92, 45, 55)], { pose: 'clapUp' }),
  dtilt: move('dtilt', 26, [hp(7, 9, thrust('foot', -6, 26, 80, 22, { py: 20 }), 10, 70, 40, 50)], { pose: 'crouch' }),
  // Boulet : il se met en boule et roule sur l'adversaire.
  dash: move('dash', 46, [hp(6, 15, zone(0, 44, 46), 12, 78, 70, 55), hp(16, 26, zone(0, 44, 42), 8, 70, 50, 45)], { vel: { s: 1, e: 26, vx: 7.6 }, pose: 'ball', armor: [4, 20] }),
  // Coup de tonnerre : il écarte les bras et claque des mains, l'onde de choc porte un peu plus loin.
  fsmash: move('fsmash', 58, [hp(18, 21, zone(60, 74, 36), 21, 48, 30, 96), hp(19, 22, zone(90, 74, 20), 13, 48, 30, 78)], { charge: 8, armor: [15, 21], pose: 'clap' }),
  usmash: move('usmash', 52, [hp(14, 19, arc('hand', 25, 150, 90, 32), 18, 88, 30, 94)], { charge: 7, armor: [10, 19] }),
  dsmash: move('dsmash', 58, [
    hp(18, 21, zone(74, 14, 40), 17, 30, 40, 84, { dir: 'away' }),
    hp(18, 21, zone(-74, 14, 40), 17, 30, 40, 84, { dir: 'away' })], { charge: 6, pose: 'slam', armor: [12, 21] }),
  nair: move('nair', 44, [
    hp(5, 10, zone(0, 58, 56), 11, 361, 35, 78, { dir: 'away' }),
    hp(11, 24, zone(0, 58, 48), 7, 361, 25, 60, { dir: 'away' })], { air: true, landLag: 8, ac: [4, 30], pose: 'spin' }),
  fair: move('fair', 42, [hp(9, 12, arc('hand', 115, -50, 84, 30), 14, 50, 35, 95)], { air: true, landLag: 13, ac: [4, 34] }),
  bair: move('bair', 40, [hp(7, 10, thrust('footB', 180, 26, 86, 28), 15, 26, 30, 94, { dir: 'back' })], { air: true, landLag: 11, ac: [4, 28] }),
  uair: move('uair', 40, [hp(7, 12, arc('hand', 25, 155, 88, 28), 12, 92, 30, 85)], { air: true, landLag: 10, ac: [4, 28] }),
  dair: move('dair', 52, [hp(12, 28, zone(0, 22, 48), 15, 52, 40, 88, { dir: 'away' })], { air: true, landLag: 17, ac: [5, 44], pose: 'plunge', vel: { s: 12, e: 28, vy: 10.5 } }),
  // Rocher : il arrache un bloc et le lance ; spécial maintenu = lancer plus long.
  nspecial: move('nspecial', 62, [], { proj: { at: 30, x: 34, y: 104, vx: 5.4, vy: -5.0, grav: 0.4, r: 25, life: 130, dmg: 13, ang: 46, bkb: 48, kbg: 64, kind: 'rock' }, charge: 22, chargeMax: 45, projCharge: 1.15, armor: [10, 30], pose: 'tear' }),
  // Étau : saisie en fonçant, imparable (bouclier, en l'air), suivie d'un plaquage.
  sspecial: move('sspecial', 68, [hp(14, 36, zone(32, 54, 22), 0, 0, 0, 0, { grab: true, cmd: { dmg: 12, ang: 58, bkb: 78, kbg: 52, dir: 'face' } })],
    { vel: { s: 12, e: 36, vx: 8.4 }, once: 'side', turn: true, pose: 'tackle', noClank: true }),
  uspecial: move('uspecial', 54, [hp(8, 27, zone(0, 62, 54), 11, 75, 70, 60)], { vel: { s: 8, e: 27, vy: -8.6 }, helpless: true, ledgeFrom: 22, once: 'up', pose: 'spin', groundVersion: 'uspecialGround' }),
  // Lancée du sol, la toupie ne décolle pas : elle tourne sur place, frappe des deux côtés, et le stick la fait glisser un peu. (Même nom de coup : même animation, même usure.)
  uspecialGround: move('uspecial', 52, [hp(8, 27, zone(0, 50, 58), 11, 70, 68, 72, { dir: 'away' })], { creep: { s: 8, e: 27, v: 2.4 }, pose: 'spin', ground: true }),
  dspecial: move('dspecial', 56, [
    hp(20, 24, zone(76, 14, 44), 14, 80, 65, 65, { dir: 'away' }),
    hp(20, 24, zone(-76, 14, 44), 14, 80, 65, 65, { dir: 'away' })], { airVersion: 'dspecialAir', pose: 'slam' }),
  dspecialAir: move('dspecialAir', 90, [hp(14, 90, zone(0, 12, 44), 13, 280, 30, 70)],
    { air: true, vel: { s: 14, e: 90, vx: 0, vy: 21 }, landMove: 'quake', pose: 'plunge' }),
  quake: move('quake', 36, [
    hp(1, 4, zone(64, 12, 44), 8, 70, 65, 55, { dir: 'away' }),
    hp(1, 4, zone(-64, 12, 44), 8, 70, 65, 55, { dir: 'away' })], { pose: 'slam' }),
}), 1.22, 1.22, { quake: 1, sspecial: 1 }, 1.0));

// ---------- VIF : squelette voleuse — très rapide, fragile, frappe dans le dos, pose des pièges ----------
// Modèle et dagues : « KayKit Skeletons » de Kay Lousberg (CC0).
defChar('vif', {
  name: 'Vif', title: 'La coupe-jarret', desc: 'Très rapide et fragile, deux dagues. Ses coups portés dans le dos font 25 % de dégâts en plus. Pas de l\'ombre (spécial côté) : elle disparaît, traverse l\'adversaire et le poignarde par-derrière. Piège à mâchoires qui retient sur place, dague boomerang (à relancer seulement une fois revenue), vrille en l\'air.',
  trait: 'Coup dans le dos', backstab: 1.25,
  weight: 74, walk: 6.4, initDash: 9.6, run: 10.1, dashLen: 10, traction: 0.65,
  air: 5.3, airAdd: 0.38, airFric: 0.08, grav: 0.66, fall: 9.3, jump: 15.0, shorthop: 10.3, djump: 15.4,
  h: 80, w: 34, range: 60, pow: 0.9, wallJump: true,
  sk: { hip: [0, 32], sh: [2, 56], headR: 14, headD: 14, armU: 14, armL: 15, legU: 17, legL: 18, th: 8, blade: 24 },
  look: { kind: 'rogue', pose: 'scarf', main: '#0f9f77', dark: '#3f3f46', accent: '#f472b6', skin: '#efe6cf', hair: '#8a93a3',
    alt: { main: '#d97706', dark: '#451a03', accent: '#67e8f9', skin: '#fef3c7', hair: '#a8a29e' } },
}, Object.assign(common('wpn', 'wpn', 58, 14, 6, 9, { py: 36 }), {
  // Pique de la droite, revers, puis les deux dagues ensemble.
  jab: move('jab', 15, [hp(2, 3, thrust('wpn', 0, 14, 46, 13, { py: 38 }), 2.5, 361, 25, 15, { hl: 0.7 })], { next: 'jab2', nextFrom: 6 }),
  jab2: move('jab2', 17, [hp(2, 3, thrust('wpn', 0, 14, 48, 13, { py: 38 }), 2.5, 361, 25, 15, { hl: 0.7 })], { next: 'jab3', nextFrom: 6 }),
  jab3: move('jab3', 30, [hp(4, 6, thrust('wpn', 0, 18, 56, 15, { py: 36 }), 4.5, 361, 55, 80)]),
  ftilt: move('ftilt', 26, [hp(5, 8, arc('wpn', 55, -20, 54, 15, { px: 6, py: 38 }), 7, 361, 35, 88)]),
  utilt: move('utilt', 24, [hp(4, 10, arc('wpn', 25, 140, 52, 15, { px: 2, py: 44 }), 6, 96, 35, 78)]),
  dtilt: move('dtilt', 18, [hp(4, 6, thrust('wpn', -4, 16, 56, 12, { py: 12 }), 5, 75, 35, 60)]),
  // Fente : elle se jette en avant, dagues pointées.
  dash: move('dash', 34, [hp(5, 12, zone(28, 32, 24), 8, 65, 60, 50)], { vel: { s: 1, e: 13, vx: 11 } }),
  // Les deux dagues s'abattent l'une après l'autre.
  fsmash: move('fsmash', 44, [hp(12, 15, arc('wpn', 95, -15, 58, 19, { px: 12, py: 34 }), 14, 361, 35, 100)], { charge: 5, vel: { s: 8, e: 12, vx: 4 } }),
  usmash: move('usmash', 44, [hp(7, 13, arc('wpn', 15, 160, 58, 19, { px: 2, py: 44 }), 13, 85, 35, 100)], { charge: 4 }),
  // Bras en croix : une dague devant, l'autre derrière.
  dsmash: move('dsmash', 44, [
    hp(6, 8, thrust('wpn', 0, 18, 60, 17, { py: 34 }), 12, 28, 35, 90),
    hp(10, 12, thrust('wpn', 180, 18, 60, 17, { py: 34 }), 12, 28, 35, 90, { dir: 'back', g: 1 })], { charge: 3 }),
  // Toupie, lames écartées.
  nair: move('nair', 40, [
    hp(3, 6, zone(0, 38, 33), 7.5, 361, 30, 90, { dir: 'away' }),
    hp(7, 24, zone(0, 38, 29), 4.5, 361, 20, 60, { dir: 'away' })], { air: true, landLag: 6, ac: [2, 30] }),
  fair: move('fair', 34, [hp(6, 9, arc('wpn', 85, -40, 54, 17, { px: 6, py: 42 }), 8, 66, 30, 90)], { air: true, landLag: 9, ac: [3, 26] }),
  bair: move('bair', 32, [hp(4, 6, thrust('wpn', 180, 16, 58, 18, { py: 40 }), 10.5, 24, 30, 98, { dir: 'back' })], { air: true, landLag: 8, ac: [2, 22] }),
  uair: move('uair', 30, [hp(4, 8, arc('wpn', 25, 155, 54, 17, { px: 2, py: 48 }), 7, 96, 25, 90)], { air: true, landLag: 7, ac: [2, 22] }),
  // Vrille : elle pique en tournant sur elle-même, trois entailles puis un coup qui éjecte.
  dair: move('dair', 42, [
    hp(5, 6, thrust('wpn', -86, 14, 56, 16, { py: 34 }), 2, 270, 22, 4, { hl: 0.5 }),
    hp(9, 10, thrust('wpn', -86, 14, 56, 16, { py: 34 }), 2, 270, 22, 4, { hl: 0.5, g: 1 }),
    hp(13, 14, thrust('wpn', -86, 14, 56, 16, { py: 34 }), 2, 270, 22, 4, { hl: 0.5, g: 2 }),
    hp(19, 21, thrust('wpn', -86, 14, 58, 18, { py: 34 }), 4, 62, 45, 85, { g: 3 })], { air: true, landLag: 12, ac: [3, 34] }),
  // Dague boomerang : elle traverse, ralentit, puis revient dans sa main (une seule à la fois).
  nspecial: move('nspecial', 28, [], { proj: { at: 10, x: 30, y: 46, vx: 15.5, r: 14, life: 90, dmg: 4.5, ang: 72, bkb: 30, kbg: 14, kind: 'dagger', boom: 12, pierce: true, uniq: true, held: true }, single: true }),
  // Pas de l'ombre : elle s'évanouit, file tout droit à travers l'adversaire, ressort retournée et poignarde — donc dans le dos de qui s'est fait traverser.
  sspecial: move('sspecial', 46, [hp(21, 24, thrust('wpn', 0, 14, 62, 17, { py: 38 }), 8, 361, 42, 70)],
    { vel: [{ s: 7, e: 15, vx: 18, vy: 0, keep: true }, { s: 16, e: 16, vx: 0 }], flip: 16, intang: [5, 17], hidden: [7, 15], fxAt: [[7, 'shade'], [16, 'shade']], once: 'side', turn: true }),
  uspecial: move('uspecial', 40, [hp(8, 18, zone(0, 40, 30), 6, 70, 55, 50)], { aim: { at: 8, speed: 17, dur: 12 }, helpless: true, ledgeFrom: 14, once: 'up' }),
  // Piège à mâchoires : posé au sol 8 s (un seul à la fois), il se referme sur qui marche dessus et le retient sur place — le temps de passer dans son dos.
  dspecial: move('dspecial', 36, [], { proj: { at: 12, x: 24, y: 30, vx: 5.5, vy: -5, grav: 0.6, stick: true, arm: 18, uniq: true, r: 16, life: 480, dmg: 5, ang: 80, bkb: 50, kbg: 30, kind: 'trap', snare: 30 },
    airVersion: 'dspecialAir' }),
  // Piqué : en l'air, elle plonge en biais, dagues en avant, et rebondit si elle touche.
  dspecialAir: move('dspecialAir', 60, [hp(8, 60, thrust('wpn', -52, 38, 58, 18, { py: 34 }), 8, 60, 55, 60)],
    { air: true, vel: { s: 8, e: 60, vx: 13, vy: 16 }, landLag: 14, bounceOnHit: -12, once: 'down' }),
}));

// ---------- NOVA : arcaniste — flottante, magie à mi-distance, projectiles ----------
defChar('nova', {
  name: 'Nova', title: "L'astronome", desc: 'Flottante. Orbe à faire exploser à distance, satellite qui tourne autour d\'elle, frappe une fois ou pare un tir (côté ; une 2e pression le tire droit devant), puits qui aspire, téléportation.',
  trait: 'Satellite', hover: true,
  weight: 93, walk: 5.6, initDash: 9.6, run: 8.2, dashLen: 12, traction: 0.5,
  air: 5.9, airAdd: 0.42, airFric: 0.06, grav: 0.38, fall: 6.8, jump: 11.5, shorthop: 8.0, djump: 11.7,
  h: 98, w: 36, range: 74, zoner: 1,
  sk: { hip: [0, 40], sh: [2, 68], headR: 14.5, headD: 15, armU: 16, armL: 17, legU: 20, legL: 21, th: 7.5 },
  look: { kind: 'manqf', pose: 'mage', main: '#7c4ddb', dark: '#33186b', accent: '#67e8f9', skin: '#f8d9b8', hair: '#fde68a',
    alt: { main: '#db2777', dark: '#6b0f3a', accent: '#fde047', hair: '#f5f5f4' } },
}, Object.assign(common('hand', 'handB', 78, 22, 8, 6, { magic: 1 }), {
  jab: move('jab', 18, [hp(4, 6, thrust('hand', 0, 20, 62, 19, { magic: 1 }), 3, 361, 25, 20)], { next: 'jab2', nextFrom: 10 }),
  jab2: move('jab2', 28, [hp(5, 8, thrust('handB', 5, 20, 68, 22, { magic: 1 }), 5, 361, 50, 65)]),
  ftilt: move('ftilt', 30, [hp(7, 10, arc('hand', 55, -20, 74, 21, { magic: 1 }), 9.5, 14, 35, 88)]),
  utilt: move('utilt', 30, [hp(7, 13, arc('hand', 5, 165, 74, 21, { magic: 1 }), 7.5, 112, 40, 75)]),
  dtilt: move('dtilt', 20, [hp(5, 7, thrust('foot', -3, 18, 60, 16, { py: 12 }), 5.5, 80, 30, 50)], { pose: 'crouch' }),
  dash: move('dash', 40, [hp(7, 16, thrust('hand', 0, 30, 64, 25, { magic: 1 }), 10, 60, 60, 55)], { vel: { s: 1, e: 16, vx: 7.5 } }),
  fsmash: move('fsmash', 50, [hp(16, 19, thrust('hand', 0, 30, 94, 29, { magic: 1 }), 15.5, 26, 32, 92)], { charge: 7 }),
  usmash: move('usmash', 52, [hp(11, 17, arc('hand', 20, 160, 84, 25, { magic: 1 }), 14, 88, 35, 100)], { charge: 6 }),
  dsmash: move('dsmash', 46, [
    hp(10, 13, zone(52, 18, 28, { magic: 1 }), 12, 80, 35, 90, { dir: 'away' }),
    hp(10, 13, zone(-52, 18, 28, { magic: 1 }), 12, 80, 35, 90, { dir: 'away' })], { charge: 5 }),
  nair: move('nair', 42, [
    hp(5, 9, zone(0, 50, 50, { magic: 1 }), 9, 361, 35, 80, { dir: 'away' }),
    hp(10, 24, zone(0, 50, 40, { magic: 1 }), 5, 361, 20, 55, { dir: 'away' })], { air: true, landLag: 8, ac: [4, 28], pose: 'spin' }),
  fair: move('fair', 40, [hp(7, 10, thrust('hand', 8, 24, 82, 23, { magic: 1 }), 12.5, 20, 30, 90)], { air: true, landLag: 11, ac: [4, 30] }),
  bair: move('bair', 40, [hp(6, 8, thrust('footB', 180, 18, 66, 21), 12, 45, 30, 95, { dir: 'back' })], { air: true, landLag: 11, ac: [3, 28] }),
  uair: move('uair', 40, [hp(7, 11, thrust('hand', 90, 24, 86, 25, { magic: 1 }), 12, 88, 30, 92)], { air: true, landLag: 10, ac: [4, 30] }),
  dair: move('dair', 48, [hp(10, 14, zone(0, -16, 40, { magic: 1 }), 10, 292, 25, 70)], { air: true, landLag: 14, ac: [5, 36], vel: { s: 10, e: 10, vy: -5 }, pose: 'cast' }),
  // Orbe lent ; une 2e pression sur spécial le fait exploser où il se trouve.
  nspecial: move('nspecial', 44, [], { proj: { at: 18, x: 44, y: 60, vx: 5.2, r: 26, life: 150, dmg: 7, ang: 45, bkb: 40, kbg: 55, kind: 'orb', uniq: true },
    detonate: { kind: 'blast', r: 62, dmg: 10, ang: 62, bkb: 50, kbg: 68, life: 6, pierce: true }, pose: 'cast' }),
  detonate: move('detonate', 24, [], { pose: 'cast' }),
  // Satellite : une petite lune qui tourne autour d'elle cinq secondes ; elle s'éteint au premier coup porté ou contre un tir. Une 2e pression la tire droit devant.
  sspecial: move('sspecial', 36, [], { proj: { at: 13, x: 30, y: 60, vx: 0, r: 13, life: 300, dmg: 4, ang: 68, bkb: 34, kbg: 24, kind: 'sat', uniq: true, orbit: { r: 64, w: 0.08 } },
    relaunch: { kind: 'satshot', vx: 17, life: 44, dmg: 7, ang: 30, bkb: 32, kbg: 44 }, turn: true }),
  fire: move('fire', 26, [], { turn: true }),
  uspecial: move('uspecial', 48, [], { aim: { at: 12, speed: 20, dur: 13 }, intang: [10, 26], hidden: [12, 24], helpless: true, ledgeFrom: 24, once: 'up', pose: 'cast' }),
  // Puits : aspire vers un point devant elle puis éclate.
  dspecial: move('dspecial', 62, [hp(40, 44, zone(120, 50, 60, { magic: 1 }), 10, 82, 60, 68, { dir: 'away' })],
    { pull: { s: 10, e: 39, x: 120, y: 50, r: 215, f: 5.5 }, pose: 'cast' }),
}));

// ---------- BRAISE : cogneuse — mannequin de frappe aux gros poings, jauge de chaleur ----------
defChar('braise', {
  name: 'Braise', title: 'La cogneuse', desc: 'Lourde et trapue. Sa chaleur monte à chaque coup donné ou reçu. Rafale de poings, crochet-fusée qui traverse l\'écran (côté, brûle 30 de jauge), souffle de flammes (bas). Jauge pleine : bas + spécial, déflagration.',
  trait: 'Jauge de chaleur', heat: 1.25,
  weight: 109, walk: 5.4, initDash: 9.6, run: 9.4, dashLen: 11, traction: 0.66,
  air: 5.2, airAdd: 0.34, airFric: 0.07, grav: 0.52, fall: 9.2, jump: 13.0, shorthop: 9.0, djump: 12.6,
  h: 92, w: 44, range: 66,
  sk: { hip: [0, 38], sh: [2, 66], headR: 13, headD: 14, armU: 18, armL: 19, legU: 19, legL: 20, th: 10 },
  look: { kind: 'large', pose: 'ember', main: '#e11d48', dark: '#27272f', accent: '#ff9f1c', skin: '#d9dde6', hair: '#3a3f4d',
    alt: { main: '#0ea5e9', dark: '#0f172a', accent: '#a3e635', skin: '#e2e8f0', hair: '#334155' } },
}, Object.assign(common('hand', 'handB', 66, 21, 7, 8, { magic: 1 }), {
  jab: move('jab', 16, [hp(3, 4, thrust('hand', 0, 16, 52, 16), 2.5, 361, 25, 15, { hl: 0.7 })], { next: 'jab2', nextFrom: 7 }),
  jab2: move('jab2', 18, [hp(3, 4, thrust('handB', 4, 16, 54, 16), 2.5, 361, 25, 15, { hl: 0.7 })], { next: 'jab3', nextFrom: 7 }),
  jab3: move('jab3', 30, [hp(5, 7, thrust('foot', 12, 18, 62, 19), 5, 361, 55, 80)]),
  // Crochet large.
  ftilt: move('ftilt', 30, [hp(7, 10, arc('hand', 60, -20, 64, 20), 9.5, 361, 35, 92)]),
  utilt: move('utilt', 28, [hp(6, 11, arc('hand', 20, 140, 60, 20), 7, 94, 38, 80)]),
  // Marteau : les deux poings abattus devant elle.
  dtilt: move('dtilt', 24, [hp(6, 8, thrust('hand', -32, 18, 58, 17, { py: 46 }), 6.5, 75, 32, 60)]),
  dash: move('dash', 36, [hp(6, 13, zone(34, 40, 30), 9.5, 82, 60, 55)], { vel: { s: 1, e: 14, vx: 10 }, pose: 'tackle' }),
  fsmash: move('fsmash', 50, [hp(15, 18, thrust('hand', 0, 22, 84, 26, { magic: 1 }), 17.5, 42, 33, 100)], { charge: 6, vel: { s: 11, e: 15, vx: 4 } }),
  usmash: move('usmash', 48, [hp(11, 16, thrust('hand', 86, 22, 84, 24, { magic: 1 }), 15.5, 86, 35, 98)], { charge: 5 }),
  // Pilon : les deux poings au sol, l'onde part des deux côtés.
  dsmash: move('dsmash', 50, [
    hp(12, 15, zone(52, 16, 30, { magic: 1 }), 13.5, 32, 35, 92, { dir: 'away' }),
    hp(12, 15, zone(-52, 16, 30, { magic: 1 }), 13.5, 32, 35, 92, { dir: 'away' })], { charge: 5 }),
  // Toupie : bras tendus, deux tours.
  nair: move('nair', 42, [
    hp(5, 9, zone(0, 46, 48), 9.5, 361, 30, 88, { dir: 'away' }),
    hp(10, 24, zone(0, 46, 40), 5, 361, 20, 60, { dir: 'away' })], { air: true, landLag: 8, ac: [3, 30] }),
  // Double marteau, de haut en bas.
  fair: move('fair', 42, [hp(9, 13, arc('hand', 85, -35, 62, 23, { magic: 1 }), 13, 46, 32, 94)], { air: true, landLag: 11, ac: [4, 32] }),
  // Réacteur : une explosion dans son dos, qui la propulse vers l'avant.
  bair: move('bair', 36, [hp(7, 10, zone(-54, 50, 32, { magic: 1 }), 12.5, 32, 30, 98, { dir: 'back' })], { air: true, landLag: 10, ac: [3, 26], vel: { s: 7, e: 7, vx: 5.5 } }),
  // Vrille de flammes : trois touches au-dessus d'elle.
  uair: move('uair', 34, [hp(4, 6, zone(0, 92, 27, { magic: 1 }), 2.5, 90, 20, 8, { hl: 0.5 }), hp(9, 11, zone(0, 94, 27, { magic: 1 }), 2.5, 90, 20, 8, { hl: 0.5, g: 1 }), hp(14, 17, zone(0, 98, 30, { magic: 1 }), 5, 82, 40, 96, { g: 2 })], { air: true, landLag: 8, ac: [2, 26], pose: 'spin' }),
  // Poing plongeant.
  dair: move('dair', 46, [
    hp(11, 12, thrust('hand', -82, 18, 62, 20, { py: 36 }), 13.5, 270, 25, 85),
    hp(13, 20, thrust('hand', -82, 62, 62, 18, { py: 36 }), 8, 48, 30, 70)], { air: true, landLag: 15, ac: [4, 36] }),
  // Rafale : cinq poings enflammés à toute vitesse puis un direct qui éjecte.
  nspecial: move('nspecial', 56, [
    hp(6, 7, zone(46, 52, 27, { magic: 1 }), 2, 20, 10, 4, { hl: 0.5 }), hp(10, 11, zone(48, 60, 27, { magic: 1 }), 2, 20, 10, 4, { hl: 0.5, g: 1 }),
    hp(14, 15, zone(46, 48, 27, { magic: 1 }), 2, 20, 10, 4, { hl: 0.5, g: 2 }), hp(18, 19, zone(48, 62, 27, { magic: 1 }), 2, 20, 10, 4, { hl: 0.5, g: 3 }),
    hp(22, 23, zone(46, 52, 27, { magic: 1 }), 2, 20, 10, 4, { hl: 0.5, g: 4 }),
    hp(30, 34, thrust('hand', 20, 20, 78, 25), 10, 44, 55, 105, { g: 5 })], { vel: { s: 4, e: 24, vx: 1.6 }, pose: 'flurry' }),
  // Crochet-fusée : le poing s'allume et l'emporte droit devant, sans broncher sous les coups. Brûle 30 de jauge ; à froid, un simple pas chassé.
  sspecial: move('sspecial', 54, [hp(14, 27, zone(42, 50, 30, { magic: 1 }), 13.5, 40, 60, 77)],
    { vel: [{ s: 13, e: 27, vx: 13.5, vy: 0 }, { s: 28, e: 28, vx: 4 }], armor: [10, 27], drain: { s: 13, e: 27, per: 2 }, minHeat: 30, lowVersion: 'crochet', once: 'side', turn: true, thrustFx: [13, 27], fxAt: [[13, 'boost']] }),
  crochet: move('crochet', 44, [hp(13, 19, zone(38, 50, 26), 9, 361, 45, 72)], { vel: [{ s: 11, e: 19, vx: 9, vy: 0 }, { s: 20, e: 20, vx: 3 }], once: 'side', turn: true }),
  uspecial: move('uspecial', 46, [
    hp(6, 9, thrust('hand', 80, 20, 74, 24, { magic: 1 }), 10, 80, 70, 65),
    hp(10, 20, thrust('hand', 88, 70, 74, 18, { magic: 1 }), 5, 75, 40, 50)], { vel: { s: 6, e: 6, vy: -15.6 }, helpless: true, ledgeFrom: 14, once: 'up' }),
  // Souffle : un jet de flammes qui consomme la jauge de chaleur ; sans chaleur, une simple bouffée. Jauge pleine → Déflagration.
  dspecial: move('dspecial', 64, [].concat(...[0, 1, 2, 3, 4, 5].map(i => [[52, 22], [92, 26], [132, 29]].map(([x, r]) =>
    hp(12 + i * 6, 14 + i * 6, zone(x, 56, r, { magic: 1, nofx: 1 }), i < 5 ? 2.1 : 4.5, i < 5 ? 30 : 40, i < 5 ? 16 : 55, i < 5 ? 6 : 70, { hl: 0.4, heat: true, g: i })))),
    { drain: { s: 12, e: 44, per: 1.35 }, minHeat: 20, lowVersion: 'puff', maxVersion: 'deflag', jet: [12, 45, 50, 58], turn: true }),
  puff: move('puff', 34, [hp(10, 13, zone(50, 56, 24, { magic: 1 }), 4, 45, 32, 30)], { turn: true }),
  deflag: move('deflag', 70, [hp(22, 28, zone(0, 48, 102, { magic: 1 }), 18, 55, 55, 76, { dir: 'away' })], { armor: [12, 28], pose: 'slam', noClank: true }),
}));

// ---------- PLUME : planeuse — très légère, cinq sauts, joue dans les airs ----------
defChar('plume', {
  name: 'Plume', title: 'La planeuse', desc: 'Très légère. Cinq sauts, vol plané (saut maintenu, bas pour descendre), pic du bec vers le bas, piqué en arc, bourrasque. Cocorico (spécial haut) : un cri strident qui laisse sonné sur place qui l\'entend de près, les pieds au sol. Tourbillon de plumes (spécial bas) : au sol, elle peut glisser de quelques pas en tournant.',
  trait: 'Vol plané', glide: 1.5,
  weight: 91, walk: 5.0, initDash: 8.8, run: 8.4, dashLen: 11, traction: 0.5,
  air: 6.4, airAdd: 0.45, airFric: 0.05, grav: 0.34, fall: 6.0, jump: 11.0, shorthop: 7.6, djump: 9.8,
  airJumps: 4, djumpDecay: 0.9, h: 74, w: 36, range: 54, pow: 0.88,
  sk: { hip: [0, 26], sh: [2, 50], headR: 12, headD: 12, armU: 15, armL: 17, legU: 13, legL: 14, th: 6.5 },
  look: { kind: 'bird', main: '#f1f5f9', dark: '#475569', accent: '#fb7185', skin: '#fbbf24', hair: '#fb7185',
    alt: { main: '#1e293b', dark: '#020617', accent: '#22d3ee', hair: '#22d3ee' } },
}, Object.assign(common('hand', 'handB', 56, 18, 7, 7), {
  jab: move('jab', 16, [hp(3, 4, thrust('hand', 0, 14, 44, 14), 2.5, 361, 25, 15, { hl: 0.7 })], { next: 'jab2', nextFrom: 7 }),
  jab2: move('jab2', 26, [hp(4, 6, arc('handB', 50, -20, 48, 16), 5, 361, 50, 75)]),
  // Coups normaux au bec (les coups puissants restent des coups d'aile) : un coup de bec droit devant, un autre vers le ciel.
  ftilt: move('ftilt', 28, [hp(6, 9, thrust('hand', -4, 16, 60, 18), 7, 361, 35, 86)], { pose: 'peck' }),
  utilt: move('utilt', 26, [hp(5, 11, thrust('hand', 86, 18, 60, 22), 6, 90, 36, 78)], { pose: 'peckUp' }),
  dtilt: move('dtilt', 20, [hp(5, 7, thrust('foot', -3, 14, 48, 13, { py: 10 }), 5, 70, 30, 55)], { pose: 'crouch' }),
  dash: move('dash', 34, [hp(6, 13, zone(24, 30, 24), 7, 62, 55, 50)], { vel: { s: 1, e: 13, vx: 9 }, pose: 'tackle' }),
  fsmash: move('fsmash', 46, [hp(14, 17, arc('hand', 120, -30, 62, 22), 14.5, 30, 36, 99)], { charge: 5 }),
  usmash: move('usmash', 44, [hp(9, 15, arc('hand', -10, 190, 58, 21), 12, 88, 36, 100)], { charge: 4 }),
  dsmash: move('dsmash', 42, [
    hp(8, 11, zone(46, 16, 26), 11, 30, 35, 88, { dir: 'away' }),
    hp(8, 11, zone(-46, 16, 26), 11, 30, 35, 88, { dir: 'away' })], { charge: 3, pose: 'crouch' }),
  nair: move('nair', 38, [
    hp(4, 7, zone(0, 36, 40), 7, 361, 30, 85, { dir: 'away' }),
    hp(8, 22, zone(0, 36, 33), 4, 361, 20, 55, { dir: 'away' })], { air: true, landLag: 6, ac: [3, 28], pose: 'spin' }),
  fair: move('fair', 32, [hp(6, 9, thrust('foot', -15, 16, 50, 18), 9.5, 18, 32, 90)], { air: true, landLag: 9, ac: [3, 24] }),
  bair: move('bair', 34, [hp(7, 10, arc('handB', 115, 225, 52, 19), 11, 26, 30, 90, { dir: 'back' })], { air: true, landLag: 9, ac: [3, 24] }),
  uair: move('uair', 30, [hp(5, 9, thrust('hand', 90, 16, 54, 18), 8, 96, 25, 88)], { air: true, landLag: 7, ac: [2, 22] }),
  // Pic : elle se retourne et plonge bec en avant. Le début du plongeon pique vers le bas, la suite repousse ; toucher la fait rebondir.
  dair: move('dair', 46, [hp(10, 15, zone(14, 10, 22, { nofx: 1 }), 11, 270, 25, 76), hp(16, 32, zone(14, 10, 20, { nofx: 1 }), 7, 64, 45, 55)],
    { air: true, landLag: 16, vel: { s: 10, e: 32, vx: 1.6, vy: 11.5 }, bounceOnHit: -8.5, pose: 'beak' }),
  nspecial: move('nspecial', 34, [], { proj: { at: 12, x: 30, y: 40, vx: 14, r: 26, life: 34, dmg: 0, ang: 0, bkb: 0, kbg: 0, kind: 'gust', wind: 10 }, pose: 'cast' }),
  // Piqué : plonge puis remonte en arc, en emportant ce qu'elle croise vers le haut.
  sspecial: move('sspecial', 50, [hp(12, 31, zone(18, 30, 30), 7, 82, 55, 48)], { vel: [{ s: 8, e: 18, vx: 10.5, vy: 6 }, { s: 19, e: 31, vx: 10.5, vy: -7.5 }], once: 'side', turn: true, pose: 'tackle' }),
  // Cocorico : elle se dresse et pousse un cri strident. Qui l'entend de près, les pieds au sol, reste sonné sur place (d'autant plus longtemps qu'il est blessé) ;
  // en l'air, le cri ne fait que repousser. Il ne la fait plus monter : ses cinq sauts et son vol plané s'en chargent.
  uspecial: move('uspecial', 60, [hp(20, 23, zone(0, 46, 82, { magic: 1 }), 3, 55, 42, 30, { dir: 'away', daze: 34 })], { pose: 'crow', fxAt: [[20, 'crow']], noRecover: true }),
  // Tourbillon de plumes : au sol, le stick la laisse glisser de quelques pas pendant qu'elle tourne.
  dspecial: move('dspecial', 46, [
    hp(6, 9, zone(0, 36, 52, { magic: 1 }), 2.5, 95, 22, 10, { dir: 'away', hl: 0.5 }),
    hp(12, 15, zone(0, 36, 52, { magic: 1 }), 2.5, 95, 22, 10, { dir: 'away', hl: 0.5, g: 1 }),
    hp(20, 24, zone(0, 36, 58, { magic: 1 }), 8, 60, 60, 86, { dir: 'away', g: 2 })], { pose: 'spin', creep: { s: 2, e: 30, v: 3.4 } }),
}));

// ---------- GAROK : gorille cuirassé — boxeur lourd. Tout son kit suit les animations de son modèle 3D (src/gorilla.js). ----------
// Les zones de frappe sont relevées sur la trajectoire des poings et des pieds du modèle (test/track.js).
defChar('garok', {
  name: 'Garok', title: 'Le cuirassé', desc: 'Boxe lourde : rafale de directs, marteau, double uppercut. Secousse qui court au sol et soulève (on la saute), charge blindée tête baissée, jeu de jambes qui le rend vif quelques secondes, uppercut vrillé.',
  trait: 'Jeu de jambes',
  weight: 134, walk: 5.5, initDash: 10.4, run: 10.4, dashLen: 12, traction: 0.58,
  air: 5.6, airAdd: 0.34, airFric: 0.06, grav: 0.53, fall: 9.2, jump: 13.4, shorthop: 9.0, djump: 12.4,
  h: 116, w: 62, range: 92, pow: 1.26,
  sk: { hip: [0, 46], sh: [6, 86], headR: 18, headD: 18, armU: 30, armL: 32, legU: 22, legL: 24, th: 15 },
  look: { kind: 'gorilla', pose: 'brute', main: '#6b6f7a', dark: '#23252c', accent: '#facc15', skin: '#3a3d46', hair: '#2a2c33',
    alt: { main: '#7a6a5a', dark: '#2a2019', accent: '#38bdf8', skin: '#463c33', hair: '#2f2620' } },
}, Object.assign(common('hand', 'handB', 92, 26, 8, 6), {
  // Direct du gauche, puis rafale : droite, gauche, et une droite qui éjecte.
  jab: move('jab', 22, [hp(4, 6, thrust('hand', 1, 24, 66, 22, { px: 28, py: 88 }), 4.5, 361, 28, 20)], { next: 'jab2', nextFrom: 9 }),
  jab2: move('jab2', 36, [
    hp(5, 7, thrust('handB', 2, 24, 68, 23, { px: 28, py: 88 }), 2.5, 80, 20, 5, { hl: 0.6 }),
    hp(11, 13, thrust('hand', 2, 24, 69, 24, { px: 28, py: 90 }), 2.5, 80, 20, 5, { hl: 0.6, g: 1 }),
    hp(17, 20, thrust('handB', 2, 24, 70, 26, { px: 28, py: 90 }), 7.5, 361, 55, 90, { g: 2 })]),
  // Coup de pied frontal, haut et long.
  ftilt: move('ftilt', 34, [hp(8, 11, thrust('foot', 16, 20, 56, 25, { px: 30, py: 72 }), 13.5, 38, 42, 92)], { armor: [4, 11] }),
  // Les deux bras montent d'un bloc.
  utilt: move('utilt', 34, [hp(7, 12, arc('hand', -30, 95, 62, 27, { px: 22, py: 88 }), 11, 92, 46, 84)]),
  // Balayage bas, accroupi.
  dtilt: move('dtilt', 28, [hp(7, 10, thrust('hand', 2, 18, 62, 21, { px: 12, py: 24 }), 8.5, 30, 36, 60)]),
  // Glissade pieds en avant.
  dash: move('dash', 46, [
    hp(7, 24, zone(54, 20, 26), 12, 62, 70, 55), hp(7, 24, zone(18, 28, 26), 12, 62, 70, 55)], { vel: { s: 1, e: 24, vx: 7.8 }, armor: [5, 16] }),
  // Marteau : le poing monte très haut puis s'abat devant.
  fsmash: move('fsmash', 52, [hp(14, 18, arc('hand', 82, -32, 76, 28, { px: 10, py: 75 }), 21.5, 40, 34, 99)], { charge: 9, armor: [8, 18] }),
  // Double uppercut : la droite arrache du sol, la gauche suit.
  usmash: move('usmash', 50, [
    hp(12, 17, arc('hand', -40, 112, 78, 28, { px: 20, py: 95 }), 17, 88, 34, 95),
    hp(18, 23, zone(82, 104, 26), 12, 80, 32, 84)], { charge: 6, armor: [8, 17] }),
  // Frappe au sol à deux poings ; l'onde part des deux côtés.
  dsmash: move('dsmash', 54, [
    hp(13, 14, zone(80, 62, 32), 18, 68, 40, 85),
    hp(15, 18, zone(60, 16, 36), 16, 62, 40, 82, { dir: 'away' }),
    hp(15, 18, zone(-42, 14, 30), 11, 62, 40, 72, { dir: 'away', groundOnly: true })], { charge: 8, armor: [9, 14] }),
  // Tour complet : la droite hache, le revers gauche éjecte.
  nair: move('nair', 46, [
    hp(7, 11, arc('hand', 75, -40, 58, 26, { px: 26, py: 60 }), 6, 70, 30, 20),
    hp(18, 25, thrust('handB', 0, 20, 64, 27, { px: 12, py: 56 }), 10, 361, 36, 88, { g: 1 })], { air: true, landLag: 9, ac: [4, 34] }),
  // Crochet large.
  fair: move('fair', 38, [hp(8, 12, thrust('hand', 15, 28, 82, 28, { px: 5, py: 80 }), 14.5, 361, 36, 94)], { air: true, landLag: 10, ac: [4, 32] }),
  // Revers remontant dans le dos.
  bair: move('bair', 38, [hp(8, 13, arc('handB', 205, 128, 66, 27, { px: -5, py: 72 }), 14.5, 38, 32, 98, { dir: 'back' })], { air: true, landLag: 10, ac: [4, 30] }),
  // Poing levé droit au-dessus.
  uair: move('uair', 34, [hp(6, 10, thrust('hand', 90, 34, 82, 26, { px: 5, py: 88 }), 12.5, 88, 30, 92)], { air: true, landLag: 9, ac: [3, 26] }),
  // Coup de pied plongeant.
  dair: move('dair', 48, [hp(12, 18, thrust('hand', -130, 6, 62, 28, { px: 96, py: 66 }), 15, 285, 30, 86)], { air: true, landLag: 16, ac: [5, 40] }),
  // Secousse : il cogne le sol ; l'onde court par terre, soulève qui s'y tient et s'arrête au bord. On la saute.
  nspecial: move('nspecial', 50, [], { proj: { at: 18, x: 66, y: 18, vx: 10.5, vy: 0, grav: 0.7, roll: true, groundOnly: true, r: 22, life: 44, dmg: 10.5, ang: 80, bkb: 60, kbg: 60, kind: 'quake' } }),
  // Charge blindée, tête baissée.
  sspecial: move('sspecial', 56, [hp(10, 34, zone(42, 66, 36), 13.5, 42, 62, 80)], { armor: [5, 34], vel: { s: 8, e: 34, vx: 9.4 } }),
  // Uppercut vrillé : monte en tournant, poing levé.
  uspecial: move('uspecial', 62, [
    hp(8, 10, zone(6, 110, 44), 5, 88, 70, 10, { dir: 'away' }),
    hp(14, 15, zone(6, 124, 42), 1.5, 88, 40, 5, { hl: 0.5, g: 1 }), hp(19, 20, zone(6, 124, 42), 1.5, 88, 40, 5, { hl: 0.5, g: 2 }),
    hp(24, 25, zone(6, 124, 42), 1.5, 88, 40, 5, { hl: 0.5, g: 3 }),
    hp(30, 34, zone(6, 140, 42), 6, 78, 60, 92, { g: 4 })],
    { vel: [{ s: 8, e: 8, vy: -16.2 }, { s: 9, e: 36, drift: 4.5 }], armor: [4, 9], helpless: true, ledgeFrom: 18, once: 'up' }),
  // Jeu de jambes : deux sautillements, et le voilà vif quelques secondes — il court, marche et se déplace en l'air bien plus vite.
  dspecial: move('dspecial', 38, [], { haste: { at: 14, dur: 330 } }),
}));

// ---------- BAKO (identifiant « brak ») : mandrill — bras immenses, poing gardé en réserve, coup de boule qui plante, portage ----------
defChar('brak', {
  name: 'Bako', title: 'Le singe', desc: 'Moulinet à charger et garder en réserve (bouclier), coup de boule qui plante au sol, porte sa prise (saisie puis avant), toupie (lancée du sol, elle reste à terre et glisse où va le stick), tambour.',
  trait: 'Poing en réserve',
  weight: 121, walk: 5.6, initDash: 10.2, run: 9.8, dashLen: 12, traction: 0.55,
  air: 5.4, airAdd: 0.34, airFric: 0.06, grav: 0.5, fall: 8.7, jump: 13.2, shorthop: 9.0, djump: 12.6,
  h: 110, w: 62, range: 88, pow: 1.2,
  cargo: { f: { dmg: 10, ang: 40, bkb: 72, kbg: 60, dir: 'face' }, u: { dmg: 9, ang: 88, bkb: 72, kbg: 66, dir: 'face' }, d: { dmg: 8, ang: 68, bkb: 60, kbg: 40, dir: 'face' } },
  sk: { hip: [0, 40], sh: [6, 78], headR: 19, headD: 19, armU: 28, armL: 32, legU: 20, legL: 21, th: 14 },
  look: { kind: 'ape', pose: 'brute', main: '#c7772b', dark: '#5a3310', accent: '#2dd4bf', skin: '#f8dcb4', hair: '#8a4b16',
    alt: { main: '#6b4a3a', dark: '#2a1710', accent: '#fbbf24', skin: '#f1cfa8', hair: '#3b2416' } },
}, Object.assign(common('hand', 'handB', 90, 26, 8, 6), {
  jab: move('jab', 22, [hp(4, 6, thrust('hand', 0, 26, 74, 22), 5, 361, 30, 25)], { next: 'jab2', nextFrom: 12 }),
  jab2: move('jab2', 34, [hp(6, 9, thrust('handB', 8, 26, 82, 24), 7, 361, 55, 70)]),
  ftilt: move('ftilt', 30, [hp(7, 10, arc('hand', 62, -22, 86, 24), 11.5, 30, 40, 86)]),
  utilt: move('utilt', 34, [hp(7, 13, arc('hand', 20, 172, 88, 24), 9, 96, 48, 76)]),
  dtilt: move('dtilt', 24, [hp(6, 8, thrust('hand', -6, 30, 90, 18, { py: 22 }), 7, 18, 35, 55)], { pose: 'crouch' }),
  dash: move('dash', 40, [hp(7, 18, zone(34, 50, 40), 11, 72, 70, 50)], { vel: { s: 1, e: 20, vx: 7.5 }, pose: 'ball' }),
  fsmash: move('fsmash', 57, [hp(18, 21, thrust('hand', 0, 30, 98, 30), 19, 42, 30, 89)], { charge: 9 }),
  usmash: move('usmash', 50, [hp(14, 17, zone(4, 128, 36), 19, 90, 30, 98)], { charge: 7, pose: 'slam' }),
  dsmash: move('dsmash', 54, [
    hp(12, 15, zone(72, 22, 38), 17, 76, 40, 82, { dir: 'away' }),
    hp(12, 15, zone(-72, 22, 38), 17, 76, 40, 82, { dir: 'away' })], { charge: 6, pose: 'slam' }),
  nair: move('nair', 44, [
    hp(6, 11, zone(0, 58, 60), 11, 361, 35, 78, { dir: 'away' }),
    hp(12, 26, zone(0, 58, 50), 7, 361, 25, 60, { dir: 'away' })], { air: true, landLag: 9, ac: [4, 32], pose: 'spin' }),
  fair: move('fair', 46, [hp(14, 17, arc('hand', 120, -62, 88, 30), 15, 282, 30, 78)], { air: true, landLag: 16, ac: [5, 42] }),
  bair: move('bair', 34, [hp(6, 9, thrust('footB', 180, 26, 84, 26), 13, 30, 30, 90, { dir: 'back' })], { air: true, landLag: 10, ac: [4, 28] }),
  uair: move('uair', 36, [hp(6, 9, zone(8, 122, 30), 12, 90, 30, 90)], { air: true, landLag: 9, ac: [3, 26] }),
  dair: move('dair', 50, [hp(13, 16, thrust('foot', -90, 26, 82, 30), 14, 270, 30, 82)], { air: true, landLag: 17, ac: [5, 40] }),
  // Moulinet : charge le poing (spécial pour frapper, bouclier pour garder la charge). Plein : frappe blindée.
  nspecial: move('nspecial', 26, [], { wind: { max: 110, punch: 'punch' }, pose: 'windup' }),
  punch: move('punch', 52, [hp(12, 16, thrust('hand', 0, 24, 102, 34), 9, 40, 40, 80)], { storeMul: 1.95, storeMax: 110, armorFull: [1, 16], noClank: true }),
  // Coup de boule : plante dans le sol une cible debout, pique vers le bas une cible en l'air.
  sspecial: move('sspecial', 54, [hp(17, 21, zone(48, 92, 32), 10, 270, 35, 70, { bury: true })], { armor: [8, 21], vel: { s: 1, e: 17, vx: 2.4 }, pose: 'headbutt' }),
  // Toupie : tourne bras tendus, avance beaucoup mais monte peu.
  uspecial: move('uspecial', 72, [
    hp(6, 8, zone(0, 60, 62), 5, 85, 45, 10, { dir: 'away' }),
    hp(13, 14, zone(0, 60, 58), 1.5, 85, 30, 5, { hl: 0.5, g: 1 }), hp(20, 21, zone(0, 60, 58), 1.5, 85, 30, 5, { hl: 0.5, g: 2 }),
    hp(27, 28, zone(0, 60, 58), 1.5, 85, 30, 5, { hl: 0.5, g: 3 }), hp(34, 35, zone(0, 60, 58), 1.5, 85, 30, 5, { hl: 0.5, g: 4 }),
    hp(42, 46, zone(0, 60, 62), 4, 50, 60, 90, { dir: 'away', g: 5 })],
    { vel: [{ s: 6, e: 6, vy: -12.5 }, { s: 7, e: 50, drift: 8.5, fallCap: 2.2 }], armor: [4, 10], helpless: true, ledgeFrom: 20, once: 'up', pose: 'spin', groundVersion: 'uspecialGround' }),
  // Toupie au sol : il ne décolle pas, tourne bras tendus et glisse où le stick l'emmène ; les premiers tours ramènent la cible vers lui, le dernier l'éjecte.
  uspecialGround: move('uspecial', 62, [
    hp(6, 8, zone(0, 50, 62), 3, 80, 18, 6, { hl: 0.5, dir: 'in' }),
    hp(13, 14, zone(0, 50, 60), 1.5, 80, 18, 6, { hl: 0.5, dir: 'in', g: 1 }), hp(20, 21, zone(0, 50, 60), 1.5, 80, 18, 6, { hl: 0.5, dir: 'in', g: 2 }),
    hp(27, 28, zone(0, 50, 60), 1.5, 80, 18, 6, { hl: 0.5, dir: 'in', g: 3 }),
    hp(34, 38, zone(0, 50, 64), 6, 48, 60, 78, { dir: 'away', g: 4 })],
    { creep: { s: 6, e: 38, v: 5.2 }, armor: [4, 10], pose: 'spin', ground: true }),
  // Tambour : frappe le sol des deux mains, deux fois ; ne touche que ce qui est au sol.
  dspecial: move('dspecial', 46, [
    hp(12, 15, zone(82, 10, 48), 9, 88, 70, 45, { dir: 'away', groundOnly: true }), hp(12, 15, zone(-82, 10, 48), 9, 88, 70, 45, { dir: 'away', groundOnly: true }),
    hp(27, 30, zone(82, 10, 48), 9, 88, 75, 60, { dir: 'away', groundOnly: true, g: 1 }), hp(27, 30, zone(-82, 10, 48), 9, 88, 75, 60, { dir: 'away', groundOnly: true, g: 1 })],
    { airVersion: 'dspecialAir', pose: 'slam' }),
  dspecialAir: move('dspecialAir', 46, [hp(16, 20, thrust('hand', -78, 30, 86, 30), 12, 276, 30, 75)], { air: true, landLag: 18 }),
}));

// ---------- MIO : médium — projectiles guidés au stick, comète qui la propulse, aimant qui absorbe ----------
defChar('mio', {
  name: 'Mio', title: 'La médium', desc: 'Petite et légère. Esprit guidé au stick, qui garde son élan et explose quand on relâche ; comète qui la percute et la propulse où pointe le stick ; étincelle en colonne ; flambée de sa bougie vers le haut. Poigne spectrale (bas) : une main saisit à distance, même derrière un bouclier, et jette où pointe le stick.',
  trait: 'Projectiles guidés', tipper: 1.15, blunt: true,
  weight: 96, walk: 5.4, initDash: 9.6, run: 9.4, dashLen: 11, traction: 0.5,
  air: 6.0, airAdd: 0.42, airFric: 0.05, grav: 0.4, fall: 7.2, jump: 12.2, shorthop: 8.2, djump: 13.2,
  h: 78, w: 38, range: 58, zoner: 1,
  sk: { hip: [0, 27], sh: [2, 50], headR: 15, headD: 15, armU: 13, armL: 14, legU: 13, legL: 15, th: 7 },
  look: { kind: 'minion', pose: 'mage', main: '#14b8a6', dark: '#134e4a', accent: '#fde047', skin: '#f3ead6', hair: '#5b6170',
    alt: { main: '#f472b6', dark: '#831843', accent: '#a5f3fc', skin: '#fdf2f8', hair: '#6b5a66' } },
}, Object.assign(common('hand', 'handB', 58, 18, 7, 7, { magic: 1 }), {
  jab: move('jab', 16, [hp(3, 4, thrust('hand', 0, 14, 46, 14, { magic: 1 }), 3, 361, 25, 15, { hl: 0.7 })], { next: 'jab2', nextFrom: 7 }),
  jab2: move('jab2', 26, [hp(4, 6, thrust('handB', 6, 14, 52, 16, { magic: 1 }), 5, 361, 50, 75)]),
  ftilt: move('ftilt', 28, [hp(7, 9, thrust('hand', 5, 16, 60, 18, { magic: 1 }), 8, 361, 35, 88)]),
  utilt: move('utilt', 26, [hp(5, 10, arc('hand', 10, 170, 54, 18, { magic: 1 }), 7, 92, 38, 80)]),
  dtilt: move('dtilt', 20, [hp(5, 7, thrust('foot', -3, 14, 50, 13, { py: 10 }), 5, 30, 30, 50)], { pose: 'crouch' }),
  dash: move('dash', 36, [hp(6, 13, zone(26, 30, 26), 8, 55, 55, 55)], { vel: { s: 1, e: 13, vx: 7.5 }, pose: 'tackle' }),
  // Coup d'os : elle sort un grand os et frappe comme à la batte. Plus fort au bout ; renvoie les projectiles.
  fsmash: move('fsmash', 50, [hp(15, 18, arc('wpn', 62, -22, 82, 17, { py: 38 }), 17.5, 38, 36, 105)], { charge: 6, deflect: { s: 12, e: 20, x: 44, r: 46 } }),
  // Flambée : la flamme de sa bougie jaillit en colonne, loin au-dessus d'elle. Plus forte à la pointe.
  usmash: move('usmash', 46, [
    hp(10, 16, zone(0, 150, 24, { magic: 1 }), 14.5, 88, 35, 104),
    hp(10, 13, zone(0, 64, 26, { magic: 1 }), 12.5, 88, 40, 110),                                       // le pied de la flamme : touche aussi qui est collé à elle
    hp(10, 16, zone(0, 108, 22, { magic: 1 }), 12, 88, 35, 100)], { charge: 5, flare: 174 }),            // le pied de la flamme : touche aussi qui est collé à elle
  dsmash: move('dsmash', 44, [
    hp(9, 12, zone(48, 16, 27, { magic: 1 }), 12, 28, 35, 90, { dir: 'away' }),
    hp(9, 12, zone(-48, 16, 27, { magic: 1 }), 12, 28, 35, 90, { dir: 'away' })], { charge: 4, pose: 'crouch' }),
  nair: move('nair', 38, [
    hp(4, 8, zone(0, 38, 40, { magic: 1 }), 9, 361, 30, 85, { dir: 'away' }),
    hp(9, 22, zone(0, 38, 33, { magic: 1 }), 5, 361, 20, 55, { dir: 'away' })], { air: true, landLag: 7, ac: [3, 28], pose: 'spin' }),
  fair: move('fair', 44, [
    hp(6, 7, zone(44, 42, 25, { magic: 1 }), 1.8, 30, 18, 6, { hl: 0.75, link: [50, 42, 6] }), hp(10, 11, zone(46, 42, 25, { magic: 1 }), 1.8, 30, 18, 6, { hl: 0.75, g: 1, link: [50, 42, 6] }),
    hp(14, 15, zone(46, 42, 25, { magic: 1 }), 1.8, 30, 18, 6, { hl: 0.75, g: 2, link: [50, 42, 6] }), hp(18, 19, zone(46, 42, 25, { magic: 1 }), 1.8, 30, 18, 6, { hl: 0.75, g: 3, link: [50, 42, 7] }),
    hp(23, 26, zone(50, 42, 30, { magic: 1 }), 5.5, 48, 42, 108, { g: 4, hl: 1.5 })], { air: true, landLag: 11, ac: [3, 36], pose: 'cast' }),
  bair: move('bair', 34, [hp(7, 10, thrust('footB', 180, 16, 56, 20), 12.5, 30, 30, 102, { dir: 'back' })], { air: true, landLag: 9, ac: [3, 24] }),
  uair: move('uair', 38, [
    hp(5, 6, zone(0, 86, 27, { magic: 1 }), 1.7, 90, 18, 6, { hl: 0.75, link: [0, 90, 6] }), hp(9, 10, zone(0, 86, 27, { magic: 1 }), 1.7, 90, 18, 6, { hl: 0.75, g: 1, link: [0, 90, 6] }),
    hp(13, 14, zone(0, 86, 27, { magic: 1 }), 1.7, 90, 18, 6, { hl: 0.75, g: 2, link: [0, 90, 6] }), hp(17, 18, zone(0, 86, 27, { magic: 1 }), 1.7, 90, 18, 6, { hl: 0.75, g: 3, link: [0, 90, 7] }),
    hp(22, 24, zone(0, 90, 31, { magic: 1 }), 5, 84, 40, 112, { g: 4, hl: 1.5 })], { air: true, landLag: 9, ac: [2, 30], pose: 'cast' }),
  dair: move('dair', 42, [hp(11, 14, thrust('foot', -90, 14, 54, 20), 12, 270, 20, 80)], { air: true, landLag: 14, ac: [4, 32] }),
  // Esprit : un petit fantôme poussé au stick tant que spécial est maintenu. Il a de l'élan : il faut anticiper ses virages. Il explose quand on relâche.
  nspecial: move('nspecial', 50, [], { steer: { at: 16, max: 110, speed: 4.8, acc: 0.28, hold: true,
    proj: { x: 22, y: 78, vx: 1.6, vy: -2.4, r: 14, life: 220, dmg: 0, ang: 0, bkb: 0, kbg: 0, kind: 'spirit', arm: 999, uniq: true },
    burst: { kind: 'blast', r: 60, dmg: 12, ang: 70, bkb: 45, kbg: 73, life: 8, arm: 0 } }, pose: 'cast' }),
  // Étincelle : touche puis se dresse en colonne qui frappe plusieurs fois.
  sspecial: move('sspecial', 50, [], { proj: { at: 16, x: 30, y: 46, vx: 9, r: 11, life: 40, dmg: 3, ang: 60, bkb: 42, kbg: 20, kind: 'spark', uniq: true,
    burst: { kind: 'pillar', r: 30, dmg: 2.2, ang: 86, bkb: 24, kbg: 10, life: 27, rehit: 6, cd: 170, fin: { dmg: 4, ang: 68, bkb: 64, kbg: 62 } } }, turn: true, pose: 'cast' }),
  // Comète : elle surgit dans son dos et la percute d'elle-même ; Mio part là où pointe le stick (vers le haut si rien n'est tenu).
  uspecial: move('uspecial', 40, [], { steer: { at: 12, max: 40, speed: 10.5, auto: 165, rocket: 'rocket',
    proj: { x: 2, y: 104, vx: 0, vy: 0, r: 13, life: 60, dmg: 6, ang: 60, bkb: 30, kbg: 20, kind: 'comet', uniq: true } }, helpless: true, once: 'up', pose: 'cast' }),
  rocket: move('rocket', 42, [hp(1, 19, zone(0, 38, 38, { magic: 1 }), 19, 52, 68, 100)], { air: true, aim: { at: 1, speed: 16.5, dur: 19, preset: true }, helpless: true, ledgeFrom: 6, pose: 'ball' }),
  // Poigne spectrale : une main surgit à distance, saisit (même derrière un bouclier), soulève et jette où pointe le stick. Ne touche pas au corps à corps.
  dspecial: move('dspecial', 58, [hp(18, 24, zone(122, 42, 30, { magic: 1, nofx: 1 }), 0, 0, 0, 0, { grab: true, cmd: { dmg: 10, ang: 48, bkb: 74, kbg: 62, dir: 'face', aim: true, far: true } })], { ghost: [10, 30, 122, 42], turn: true }),
}));

// ---------- TIC : automate — repère temporel où revenir, grappin qui ramène, passerelle éphémère, ressort ----------
defChar('tic', {
  name: 'Tic', title: "La sentinelle", desc: 'Pose un repère et y revient d\'une seconde pression (spécial neutre), ramène l\'adversaire au grappin, fait apparaître une passerelle sous ses pieds, bondit sur ressort.',
  trait: 'Retour dans le temps',
  weight: 105, walk: 5.4, initDash: 9.8, run: 9.6, dashLen: 11, traction: 0.6,
  air: 5.8, airAdd: 0.4, airFric: 0.06, grav: 0.5, fall: 8.4, jump: 12.8, shorthop: 8.6, djump: 12.2,
  h: 92, w: 46, range: 66,
  sk: { hip: [0, 33], sh: [2, 60], headR: 15, headD: 15, armU: 16, armL: 18, legU: 16, legL: 18, th: 9 },
  look: { kind: 'robot', pose: 'ember', main: '#e2e8f0', dark: '#334155', accent: '#22d3ee', skin: '#f59e0b', hair: '#b45309',
    alt: { main: '#fde68a', dark: '#713f12', accent: '#f43f5e', skin: '#0ea5e9', hair: '#075985' } },
}, Object.assign(common('hand', 'handB', 66, 20, 7, 7), {
  jab: move('jab', 18, [hp(4, 5, thrust('hand', 0, 16, 54, 16), 4, 361, 28, 20, { hl: 0.7 })], { next: 'jab2', nextFrom: 8 }),
  jab2: move('jab2', 28, [hp(5, 7, thrust('handB', 6, 16, 60, 18), 6, 361, 52, 75)]),
  ftilt: move('ftilt', 30, [hp(8, 11, arc('hand', 80, -25, 68, 21), 10.5, 361, 40, 98)]),
  utilt: move('utilt', 30, [hp(5, 11, arc('hand', 15, 165, 68, 21), 9, 95, 42, 84)]),
  dtilt: move('dtilt', 22, [hp(6, 8, thrust('hand', -5, 20, 70, 15, { py: 14 }), 7, 20, 35, 55)], { pose: 'crouch' }),
  dash: move('dash', 35, [hp(7, 15, zone(30, 40, 30), 10, 60, 60, 55)], { vel: { s: 1, e: 15, vx: 7.8 }, pose: 'tackle' }),
  // Scie : quatre petites touches puis une grosse.
  fsmash: move('fsmash', 52, [
    hp(14, 15, zone(58, 46, 26), 2.5, 20, 12, 4, { hl: 0.5 }), hp(18, 19, zone(60, 46, 26), 2.5, 20, 12, 4, { hl: 0.5, g: 1 }),
    hp(22, 23, zone(60, 46, 26), 2.5, 20, 12, 4, { hl: 0.5, g: 2 }), hp(26, 27, zone(60, 46, 26), 2.5, 20, 12, 4, { hl: 0.5, g: 3 }),
    hp(31, 34, zone(62, 46, 32), 11, 40, 46, 122, { g: 4 })], { charge: 8, saw: [12, 34], pose: 'cast' }),
  usmash: move('usmash', 48, [hp(11, 15, thrust('hand', 90, 20, 98, 22), 15.5, 90, 38, 106)], { charge: 6 }),
  dsmash: move('dsmash', 48, [
    hp(9, 13, zone(54, 16, 29), 13.5, 32, 40, 98, { dir: 'away' }),
    hp(9, 13, zone(-54, 16, 29), 13.5, 32, 40, 98, { dir: 'away' })], { charge: 5, pose: 'crouch' }),
  nair: move('nair', 40, [
    hp(4, 9, zone(0, 44, 45), 10, 361, 34, 88, { dir: 'away' }),
    hp(10, 24, zone(0, 44, 38), 6, 361, 24, 60, { dir: 'away' })], { air: true, landLag: 8, ac: [3, 30], pose: 'spin' }),
  fair: move('fair', 40, [
    hp(6, 8, thrust('hand', 0, 20, 68, 19), 3, 25, 16, 5, { hl: 0.5 }), hp(11, 12, thrust('hand', 0, 20, 70, 19), 3, 25, 16, 5, { hl: 0.5, g: 1 }),
    hp(16, 19, thrust('hand', 0, 20, 72, 22), 8, 42, 42, 112, { g: 2 })], { air: true, landLag: 10, ac: [4, 30] }),
  bair: move('bair', 36, [hp(8, 11, thrust('footB', 180, 20, 68, 23), 13, 28, 32, 100, { dir: 'back' })], { air: true, landLag: 10, ac: [3, 26] }),
  uair: move('uair', 32, [hp(5, 10, arc('hand', 20, 160, 68, 21), 11.5, 85, 30, 98)], { air: true, landLag: 8, ac: [3, 24] }),
  dair: move('dair', 46, [hp(12, 15, thrust('foot', -90, 20, 66, 24), 13, 270, 25, 80)], { air: true, landLag: 15, ac: [5, 36] }),
  // Repère : une première pression pose un repère (5 s), la seconde y ramène Tic, intouchable un instant.
  nspecial: move('nspecial', 22, [], { mark: 320, rewind: 'rewind', pose: 'guard' }),
  rewind: move('rewind', 36, [hp(13, 16, zone(0, 44, 52, { magic: 1 }), 7, 70, 50, 60, { dir: 'away' })], { warp: 10, intang: [6, 16], pose: 'spin' }),
  // Grappin : un câble qui ramène l'adversaire contre lui.
  sspecial: move('sspecial', 60, [hp(16, 24, thrust('hand', 0, 40, 190, 14), 3, 0, 0, 0, { grab: true, reel: 16 })], { tether: [13, 32], turn: true, airVersion: 'grapAir' }),
  grapAir: move('grapAir', 50, [hp(15, 23, thrust('hand', 0, 40, 190, 15), 7, 40, 92, 0, { dir: 'in' })], { tether: [13, 31], turn: true, air: true }),
  // Ressort : grand bond ; il peut encore agir après.
  uspecial: move('uspecial', 38, [hp(5, 14, zone(0, 30, 40), 7, 85, 60, 50)], { vel: { s: 5, e: 5, vy: -17.5 }, once: 'up', ledgeFrom: 10, pose: 'spin' }),
  // Passerelle : une plate-forme éphémère sous ses pieds (en l'air) ou au-dessus de lui (au sol).
  dspecial: move('dspecial', 30, [], { plat: { at: 10, w: 150, life: 260, up: 105 }, once: 'down', pose: 'slam' }),
}));

// ---------- ROTIN : pantin d'entraînement — bâton long. Tout son kit suit les animations de son modèle (src/pantin.js). ----------
// Mannequin et animations : « KayKit Character Animations » de Kay Lousberg (CC0). Les zones de frappe suivent le bâton (test/track.js).
defChar('rotin', {
  name: 'Rotin', title: 'Le pantin', desc: 'Bâton long aux bouts ferrés : pique, fauche, moulinet des deux côtés. Lance son bâton comme un javelot, fauche très loin au ras du sol pour faire tomber, s\'envole en hélice (lancée du sol, l\'hélice tourne sur place sans décoller). Moulinet (spécial bas, à maintenir) : le bâton tourne autour de lui, hache ce qui approche des deux côtés et renvoie les projectiles.',
  trait: 'Moulinet qui renvoie', tipper: 1.15, blunt: true,
  weight: 106, walk: 5.8, initDash: 10.4, run: 9.6, dashLen: 11, traction: 0.6,
  air: 5.6, airAdd: 0.4, airFric: 0.06, grav: 0.48, fall: 8.6, jump: 12.8, shorthop: 8.8, djump: 12.4,
  h: 100, w: 44, range: 104,
  sk: { hip: [0, 33], sh: [2, 58], headR: 21, headD: 21, armU: 14, armL: 14, legU: 16, legL: 16, th: 10, blade: 70 },
  look: { kind: 'pantin', pose: 'blade', main: '#d3a562', dark: '#5a3a22', accent: '#d8432f', skin: '#f4ead2', hair: '#2f6f8f',
    alt: { main: '#c4472f', dark: '#3a140d', accent: '#fbbf24', skin: '#fff3e0', hair: '#2b3a55' } },
}, Object.assign(common('wpn', 'wpn', 104, 15, 7, 7, { py: 36 }), {
  // Pique, puis taille en travers.
  jab: move('jab', 18, [hp(4, 6, thrust('wpn', 2, 60, 112, 12, { px: 5, py: 35 }), 4, 361, 28, 20)], { next: 'jab2', nextFrom: 9 }),
  jab2: move('jab2', 28, [hp(4, 7, arc('wpn', 70, -20, 80, 14, { px: 13, py: 37 }), 6, 361, 50, 76)]),
  // Fauche à deux mains.
  ftilt: move('ftilt', 30, [hp(8, 11, thrust('wpn', 10, 36, 86, 15, { px: 10, py: 31 }), 10.5, 361, 40, 94)]),
  // Le bâton remonte devant lui jusqu'à la verticale.
  utilt: move('utilt', 28, [hp(6, 11, arc('wpn', 55, 105, 85, 15, { px: 6, py: 45 }), 8, 96, 44, 82)]),
  // Pique basse, accroupi.
  dtilt: move('dtilt', 26, [hp(6, 9, thrust('wpn', 8, 60, 108, 12, { px: 2, py: 22 }), 7.5, 22, 35, 58)]),
  // Fente en courant.
  dash: move('dash', 40, [hp(8, 16, thrust('wpn', 1, 60, 106, 14, { px: 0, py: 34 }), 10.5, 55, 60, 58)], { vel: { s: 1, e: 16, vx: 8.6 } }),
  // Le bâton monte derrière la tête puis s'abat devant.
  fsmash: move('fsmash', 50, [hp(14, 17, arc('wpn', 100, -32, 84, 17, { px: 13, py: 32 }), 17.5, 361, 38, 100)], { charge: 9 }),
  // Grand arc du sol jusqu'au-dessus de la tête.
  usmash: move('usmash', 48, [hp(12, 17, arc('wpn', 28, 96, 85, 17, { px: 6, py: 47 }), 15.5, 88, 40, 104)], { charge: 7 }),
  // Fauchage au ras du sol : devant, puis derrière.
  dsmash: move('dsmash', 54, [
    hp(12, 14, arc('wpn', 45, -8, 98, 16, { px: 14, py: 36 }), 12, 30, 40, 88),
    hp(19, 21, thrust('wpn', 180, 34, 64, 17, { px: 4, py: 34 }), 14, 35, 40, 92, { dir: 'back', g: 1 })], { charge: 6 }),
  // Moulinet : un tour complet, le bâton à l'horizontale.
  nair: move('nair', 34, [
    hp(4, 6, thrust('wpn', 0, 34, 86, 15, { px: 6, py: 40 }), 3.5, 70, 30, 15, { hl: 0.6 }),
    hp(10, 13, thrust('wpn', 180, 34, 86, 15, { px: -8, py: 40 }), 3.5, 70, 30, 15, { hl: 0.6, dir: 'back', g: 1 }),
    hp(18, 21, thrust('wpn', 0, 34, 86, 16, { px: 6, py: 40 }), 7, 361, 40, 102, { g: 2 })], { air: true, landLag: 8, ac: [3, 28] }),
  // Abat le bâton devant lui.
  fair: move('fair', 32, [hp(7, 11, arc('wpn', 100, -8, 85, 15, { px: 6, py: 42 }), 11, 40, 34, 100)], { air: true, landLag: 8, ac: [3, 26] }),
  // Volte : le bâton part dans le dos.
  bair: move('bair', 34, [hp(8, 12, thrust('wpn', 180, 50, 86, 15, { px: -12, py: 40 }), 13.5, 36, 30, 102, { dir: 'back' })], { air: true, landLag: 9, ac: [4, 28] }),
  // Bâton dressé droit au-dessus.
  uair: move('uair', 32, [hp(6, 10, thrust('wpn', 86, 36, 85, 14, { px: 19, py: 67 }), 10, 86, 30, 90)], { air: true, landLag: 8, ac: [3, 26] }),
  // Plonge, le bâton pointé vers le bas.
  dair: move('dair', 46, [hp(12, 18, thrust('wpn', -64, 30, 85, 15, { px: -3, py: 28 }), 13, 280, 30, 82)], { air: true, landLag: 15, ac: [5, 38] }),
  // Javelot : il lance son bâton droit devant, puis en sort un autre de son dos.
  nspecial: move('nspecial', 50, [], { proj: { at: 18, x: 55, y: 55, vx: 13, r: 13, life: 30, dmg: 9, ang: 42, bkb: 42, kbg: 66, kind: 'staff', uniq: true } }),
  // Grande fauche : le bâton tenu par le bout rase le sol très loin devant. Qui a les pieds par terre tombe à la renverse.
  sspecial: move('sspecial', 47, [hp(14, 18, thrust('wpn', -3, 30, 146, 15, { py: 12 }), 9, 32, 40, 52, { trip: true })], { turn: true }),
  // Hélice : le bâton tournoie au-dessus de sa tête et l'emporte.
  uspecial: move('uspecial', 60, [
    hp(8, 10, zone(0, 78, 44), 3, 88, 70, 10, { dir: 'away' }),
    hp(14, 15, zone(0, 88, 48), 1.5, 88, 40, 5, { hl: 0.5, g: 1 }), hp(19, 20, zone(0, 88, 48), 1.5, 88, 40, 5, { hl: 0.5, g: 2 }),
    hp(24, 25, zone(0, 88, 48), 1.5, 88, 40, 5, { hl: 0.5, g: 3 }),
    hp(30, 34, zone(0, 94, 50), 5, 80, 60, 90, { g: 4 })],
    { vel: [{ s: 8, e: 8, vy: -15.6 }, { s: 9, e: 36, drift: 4.8 }], helpless: true, ledgeFrom: 18, once: 'up', groundVersion: 'uspecialGround' }),
  // Hélice au sol : il ne décolle pas ; le bâton tournoie au-dessus de sa tête, happe ce qui est contre lui ou au-dessus, puis l'envoie en l'air.
  uspecialGround: move('uspecial', 54, [
    hp(8, 10, zone(0, 72, 52), 2.5, 84, 18, 6, { hl: 0.5, dir: 'in' }),
    hp(14, 15, zone(0, 76, 52), 1.5, 84, 18, 6, { hl: 0.5, dir: 'in', g: 1 }), hp(19, 20, zone(0, 76, 52), 1.5, 84, 18, 6, { hl: 0.5, dir: 'in', g: 2 }),
    hp(24, 25, zone(0, 76, 52), 1.5, 84, 18, 6, { hl: 0.5, dir: 'in', g: 3 }),
    hp(30, 34, zone(0, 80, 56), 6, 82, 60, 116, { dir: 'away', g: 4 })],
    { creep: { s: 8, e: 34, v: 2.6 }, ground: true }),
  // Moulinet : le bâton tourne autour de lui tant que spécial reste enfoncé (un peu plus d'une seconde au plus) ; il hache ce qui approche des deux côtés, renvoie les projectiles, et finit d'un coup sec.
  // Chaque touche existe devant et derrière (même groupe : une cible n'en prend qu'une) ; derrière, elle éjecte vers l'arrière.
  dspecial: move('dspecial', 43, [].concat(...[[5, 6, 0], [9, 10, 1], [13, 14, 2]].map(([s, e, g]) => [
    hp(s, e, zone(44, 44, 40), 1.7, 75, 22, 6, { hl: 0.5, g }), hp(s, e, zone(-44, 44, 40), 1.7, 75, 22, 6, { hl: 0.5, g, dir: 'back' })]),
    [hp(20, 23, zone(52, 42, 38), 7, 42, 64, 98, { g: 3 }), hp(20, 23, zone(-52, 42, 38), 7, 42, 64, 98, { g: 3, dir: 'back' })]),
    { sustain: { s: 5, e: 17, max: 4 }, deflect: { s: 3, e: 19, x: 26, r: 54, both: true } }),
}));

// ---------- OSGAR : squelette vétéran — hache et bouclier. Joué par les animations du squelette de Rotin (src/clipchars.js). ----------
// Modèle et accessoires : « KayKit Skeletons » de Kay Lousberg (CC0).
defChar('osgar', {
  name: 'Osgar', title: 'Le vétéran', desc: 'Hache courte et grand bouclier. Debout ou en marche, son bouclier arrête tout ce qu\'on lui tire de face. Grande hache lancée en cloche qui éjecte fort, charge au bouclier, toupie (sur place si lancée du sol). Tas d\'os (spécial bas) : il s\'écroule, intouchable, puis se remonte d\'un coup.',
  trait: 'Bouclier levé', frontGuard: true, blunt: false,
  weight: 114, walk: 5.6, initDash: 10.4, run: 9.6, dashLen: 12, traction: 0.62,
  air: 5.5, airAdd: 0.38, airFric: 0.06, grav: 0.52, fall: 9.4, jump: 12.6, shorthop: 8.6, djump: 12.2,
  h: 96, w: 46, range: 72,
  sk: { hip: [0, 32], sh: [2, 56], headR: 22, headD: 22, armU: 13, armL: 13, legU: 15, legL: 15, th: 11, blade: 44 },
  look: { kind: 'squel', pose: 'blade', main: '#8b2635', dark: '#3f3f46', accent: '#fbbf24', skin: '#e8dcc0', hair: '#71717a',
    alt: { main: '#1d4ed8', dark: '#1e293b', accent: '#7dd3fc', skin: '#f1f5f9', hair: '#94a3b8' } },
}, Object.assign(common('wpn', 'wpn', 64, 15, 7, 6.5, { py: 40 }), {
  // Taille en biais, puis de travers.
  jab: move('jab', 18, [hp(4, 6, arc('wpn', 60, -5, 54, 15, { px: 12, py: 38 }), 4.5, 361, 28, 20)], { next: 'jab2', nextFrom: 8 }),
  jab2: move('jab2', 28, [hp(6, 9, thrust('wpn', 0, 20, 66, 16, { px: 4, py: 42 }), 8, 361, 48, 84)]),
  // Écarte du bouclier, puis frappe.
  ftilt: move('ftilt', 30, [hp(7, 11, arc('wpn', 60, -15, 72, 17, { px: 10, py: 44 }), 12, 361, 44, 96)]),
  // La hache monte au-dessus du casque.
  utilt: move('utilt', 28, [hp(6, 11, arc('wpn', 30, 115, 68, 17, { px: 6, py: 52 }), 9.5, 94, 44, 86)]),
  // Coup de botte dans les tibias.
  dtilt: move('dtilt', 24, [hp(6, 9, zone(40, 22, 18), 8, 28, 38, 62)]),
  // Fonce derrière son bouclier.
  dash: move('dash', 38, [hp(7, 18, zone(34, 44, 27), 12, 50, 64, 62)], { vel: { s: 1, e: 18, vx: 8.8 }, guard: [4, 22] }),
  // Hache et bouclier s'abattent ensemble.
  fsmash: move('fsmash', 50, [hp(14, 19, arc('wpn', 95, -12, 54, 21, { px: 26, py: 34 }), 20, 361, 42, 100)], { charge: 9 }),
  usmash: move('usmash', 48, [hp(11, 18, arc('wpn', 20, 110, 70, 18, { px: 6, py: 54 }), 16, 88, 40, 104)], { charge: 7 }),
  // Volte : la hache fauche devant, puis derrière.
  dsmash: move('dsmash', 56, [
    hp(12, 15, thrust('wpn', 0, 24, 62, 17, { px: 2, py: 37 }), 13, 30, 40, 88),
    hp(21, 24, thrust('wpn', 180, 24, 62, 17, { px: -8, py: 37 }), 15, 32, 40, 92, { dir: 'back', g: 1 })], { charge: 6 }),
  nair: move('nair', 38, [
    hp(5, 8, thrust('wpn', 0, 30, 70, 16, { px: 6, py: 44 }), 4, 70, 30, 15, { hl: 0.6 }),
    hp(12, 15, thrust('wpn', 180, 30, 70, 16, { px: -6, py: 44 }), 4, 70, 30, 15, { hl: 0.6, dir: 'back', g: 1 }),
    hp(20, 24, thrust('wpn', 0, 30, 72, 17, { px: 6, py: 44 }), 8, 361, 40, 106, { g: 2 })], { air: true, landLag: 8, ac: [3, 32] }),
  fair: move('fair', 36, [hp(9, 13, arc('wpn', 100, -10, 68, 17, { px: 8, py: 46 }), 12.5, 42, 34, 100)], { air: true, landLag: 10, ac: [4, 30] }),
  bair: move('bair', 34, [hp(8, 12, thrust('wpn', 180, 20, 66, 17, { px: -4, py: 42 }), 13.5, 38, 32, 104, { dir: 'back' })], { air: true, landLag: 10, ac: [4, 30] }),
  // Renversé en arrière, il plante la hache droit au-dessus de lui.
  uair: move('uair', 32, [hp(6, 11, thrust('wpn', 84, 26, 74, 17, { px: 4, py: 54 }), 10.5, 84, 30, 92)], { air: true, landLag: 8, ac: [3, 26] }),
  dair: move('dair', 48, [hp(13, 19, thrust('wpn', -70, 20, 66, 17, { px: 4, py: 36 }), 14, 275, 28, 84)], { air: true, landLag: 16, ac: [5, 40] }),
  // Hache lancée en cloche : une grande hache de jet, qui passe au-dessus des tirs tendus, retombe et éjecte fort.
  nspecial: move('nspecial', 46, [], { proj: { at: 16, x: 40, y: 70, vx: 8.6, vy: -8.2, grav: 0.44, r: 26, life: 80, dmg: 14, ang: 48, bkb: 60, kbg: 94, kind: 'axe', uniq: true, spin: 0.42 } }),
  // Charge au bouclier : rien ne l'arrête de face.
  sspecial: move('sspecial', 58, [hp(11, 32, zone(36, 44, 29), 14, 42, 64, 88)], { vel: { s: 9, e: 32, vx: 9.8 }, armor: [7, 32], guard: [4, 38] }),
  // Toupie : la hache tournoie et l'emporte vers le haut.
  uspecial: move('uspecial', 62, [
    hp(9, 11, zone(0, 50, 46), 3, 88, 70, 10, { dir: 'away' }),
    hp(16, 17, zone(0, 54, 50), 2, 88, 40, 5, { hl: 0.5, g: 1 }), hp(23, 24, zone(0, 54, 50), 2, 88, 40, 5, { hl: 0.5, g: 2 }),
    hp(30, 34, zone(0, 56, 52), 6, 76, 60, 96, { g: 3 })],
    { vel: [{ s: 9, e: 9, vy: -15.2 }, { s: 10, e: 36, drift: 4.2 }], helpless: true, ledgeFrom: 18, once: 'up', groundVersion: 'uspecialGround' }),
  // Toupie au sol : il ne décolle pas ; la hache tourne à hauteur de corps, des deux côtés, et le dernier tour éjecte.
  uspecialGround: move('uspecial', 56, [
    hp(9, 11, zone(0, 48, 52), 3, 80, 18, 6, { hl: 0.5, dir: 'in' }),
    hp(16, 17, zone(0, 48, 52), 2, 80, 18, 6, { hl: 0.5, dir: 'in', g: 1 }), hp(23, 24, zone(0, 48, 52), 2, 80, 18, 6, { hl: 0.5, dir: 'in', g: 2 }),
    hp(30, 34, zone(0, 50, 56), 7, 46, 60, 76, { dir: 'away', g: 3 })],
    { creep: { s: 9, e: 34, v: 2.8 }, ground: true }),
  // Tas d'os : il s'écroule en vrac, intouchable, puis se remonte d'un bond qui éjecte.
  dspecial: move('dspecial', 58, [hp(34, 38, zone(0, 52, 50), 14, 80, 72, 92, { dir: 'away' })], { intang: [4, 32] }),
}));

// ---------- MORVANE : squelette nécromancien — tient à distance, maudit, flotte. ----------
// Modèle et bâton : « KayKit Skeletons » de Kay Lousberg (CC0).
defChar('morvane', {
  name: 'Morvane', title: 'Le nécromancien', desc: 'Frappe de loin avec les étincelles de son bâton. Feu follet lent qui poursuit et maudit (des dégâts qui continuent de tomber), main d\'os qui surgit du sol à distance, crâne veilleur posé en l\'air. Lévitation assise pour revenir.',
  trait: 'Malédiction', zoner: 2,
  weight: 91, walk: 4.8, initDash: 9.4, run: 8.8, dashLen: 11, traction: 0.5,
  air: 5.2, airAdd: 0.34, airFric: 0.05, grav: 0.38, fall: 7.0, jump: 12.0, shorthop: 8.2, djump: 12.6,
  h: 96, w: 42, range: 100,
  sk: { hip: [0, 32], sh: [2, 56], headR: 22, headD: 22, armU: 13, armL: 13, legU: 15, legL: 15, th: 10, blade: 50 },
  look: { kind: 'necro', pose: 'blade', main: '#a1263d', dark: '#44403c', accent: '#fde047', skin: '#eadfc8', hair: '#c2410c',
    alt: { main: '#5b21b6', dark: '#1e1b4b', accent: '#86efac', skin: '#e9d5ff', hair: '#22d3ee' } },
}, Object.assign(common('wpn', 'wpn', 74, 15, 8, 6, { py: 40 }), {
  jab: move('jab', 18, [hp(4, 7, thrust('wpn', 0, 14, 74, 14, { px: 6, py: 42 }), 5, 361, 36, 44)]),
  // Le bâton pointé crache une étincelle.
  ftilt: move('ftilt', 31, [hp(8, 12, zone(84, 50, 25, { magic: 1 }), 10.5, 361, 42, 96), hp(8, 12, thrust('wpn', 0, 10, 62, 14, { px: 4, py: 46 }), 7, 361, 40, 70)]),
  utilt: move('utilt', 30, [hp(7, 13, zone(14, 122, 27, { magic: 1 }), 9, 90, 44, 88), hp(7, 12, thrust('wpn', 80, 14, 84, 14, { px: 8, py: 46 }), 6, 90, 40, 60)]),
  // Se penche : une étincelle claque au ras du sol.
  dtilt: move('dtilt', 26, [hp(6, 10, zone(52, 14, 23, { magic: 1 }), 7.5, 78, 42, 60), hp(6, 9, zone(24, 16, 16), 5, 78, 36, 50)]),
  dash: move('dash', 40, [hp(9, 16, thrust('wpn', 0, 30, 80, 14, { px: 4, py: 40 }), 9.5, 55, 60, 58)], { vel: { s: 1, e: 16, vx: 7.6 } }),
  // Longue incantation, puis une gerbe éclate devant lui.
  fsmash: move('fsmash', 54, [hp(17, 22, zone(100, 52, 37, { magic: 1 }), 19, 361, 42, 106), hp(17, 21, thrust('wpn', 0, 10, 60, 16, { px: 4, py: 48 }), 13, 361, 40, 92)], { charge: 10 }),
  usmash: move('usmash', 50, [hp(12, 21, zone(12, 138, 37, { magic: 1 }), 16, 88, 42, 106), hp(12, 18, thrust('wpn', 84, 14, 90, 16, { px: 8, py: 48 }), 11, 88, 40, 90)], { charge: 8 }),
  // Bâton planté : le sol claque des deux côtés.
  dsmash: move('dsmash', 56, [
    hp(12, 16, zone(60, 18, 30, { magic: 1 }), 14, 32, 42, 96),
    hp(12, 16, zone(-60, 18, 30, { magic: 1 }), 14, 32, 42, 96, { dir: 'back' })], { charge: 7 }),
  // Incantation tournante : une âme passe devant, une derrière, puis elles éclatent tout autour.
  nair: move('nair', 36, [
    hp(5, 8, zone(40, 46, 24, { magic: 1 }), 3, 70, 30, 15, { hl: 0.6 }),
    hp(12, 15, zone(-40, 46, 24, { magic: 1 }), 3, 70, 30, 15, { hl: 0.6, dir: 'back', g: 1 }),
    hp(20, 23, zone(0, 46, 44, { magic: 1 }), 6, 361, 40, 96, { g: 2, dir: 'away' })], { air: true, landLag: 8, ac: [3, 30] }),
  fair: move('fair', 36, [hp(9, 14, zone(82, 50, 26, { magic: 1 }), 12, 44, 38, 104), hp(9, 13, thrust('wpn', 0, 10, 60, 14, { px: 4, py: 46 }), 8, 44, 36, 80)], { air: true, landLag: 10, ac: [4, 32] }),
  bair: move('bair', 36, [hp(9, 12, thrust('wpn', 180, 30, 76, 15, { px: -8, py: 42 }), 12, 38, 34, 102, { dir: 'back' })], { air: true, landLag: 9, ac: [4, 30] }),
  uair: move('uair', 30, [hp(6, 12, zone(12, 120, 28, { magic: 1 }), 10, 82, 34, 96), hp(6, 11, thrust('wpn', 82, 14, 84, 14, { px: 8, py: 46 }), 7, 82, 30, 70)], { air: true, landLag: 8, ac: [3, 26] }),
  dair: move('dair', 44, [hp(12, 18, thrust('wpn', -75, 20, 72, 15, { px: 4, py: 36 }), 11, 272, 26, 78)], { air: true, landLag: 14, ac: [5, 36] }),
  // Feu follet : lent, il suit sa cible et la maudit (huit brûlures en quatre secondes).
  nspecial: move('nspecial', 40, [], { proj: { at: 14, x: 62, y: 62, vx: 5.6, r: 16, life: 180, dmg: 5, ang: 60, bkb: 34, kbg: 30, kind: 'wisp', home: 0.16, curse: 240, uniq: true } }),
  // Main d'os : elle surgit du sol à distance et projette vers le haut.
  sspecial: move('sspecial', 46, [], { vel: { s: 0, e: 22, vx: 0 }, proj: { at: 16, x: 180, y: 38, ground: true, vx: 0, r: 34, life: 26, arm: 8, pierce: true, dmg: 13, ang: 84, bkb: 70, kbg: 78, kind: 'bonehand' } }),
  // Lévitation : assis en tailleur, il s'élève lentement et se dirige.
  uspecial: move('uspecial', 72, [hp(8, 12, zone(0, 44, 42, { magic: 1 }), 5, 80, 60, 40, { dir: 'away' })],
    { vel: [{ s: 8, e: 48, vy: -7.2 }, { s: 8, e: 60, drift: 5.2 }], helpless: true, ledgeFrom: 14, once: 'up' }),
  // Crâne veilleur : il reste suspendu là où il l'a posé, éclate au contact et maudit.
  dspecial: move('dspecial', 36, [], { proj: { at: 12, x: 50, y: 70, vx: 0, r: 22, life: 480, arm: 22, dmg: 10, ang: 70, bkb: 64, kbg: 60, kind: 'skull', curse: 180, uniq: true } }),
}));

// ---------- ZIG : diablotin — rapide, fragile, se soigne en frappant. Animé par « Universal Animation Library 2 ». ----------
// Modèle : « Bestiary - Dungeon Monsters » de Quaternius ; animations : Quaternius (CC0).
defChar('zig', {
  name: 'Zig', title: 'Le diablotin', desc: 'Léger et teigneux : chaque coup porté le soigne de près d\'un tiers des dégâts. Trois coups de massue enchaînés, glissade qui passe sous les tirs, grand bond. Gueule (spécial neutre) : sa tête enfle, il avale l\'adversaire, le mâche en se soignant, puis le recrache où pointe le stick — spécial tenu, il garde la gueule ouverte et avance à petits pas. Diablerie (spécial bas) : il disparaît dans une bouffée de soufre et resurgit dans le dos de l\'adversaire, massue levée.',
  trait: 'Vol de vie', leech: 0.3, blunt: true,
  weight: 89, walk: 6.4, initDash: 12.6, run: 11.8, dashLen: 10, traction: 0.56,
  air: 6.6, airAdd: 0.5, airFric: 0.07, grav: 0.56, fall: 10.2, jump: 13.4, shorthop: 9.2, djump: 13.0,
  h: 100, w: 40, range: 64,
  sk: { hip: [0, 40], sh: [2, 66], headR: 13, headD: 13, armU: 15, armL: 15, legU: 20, legL: 20, th: 9, blade: 40 },
  look: { kind: 'imp', pose: 'blade', main: '#c2412d', dark: '#4a1d1d', accent: '#fbbf24', skin: '#c2412d', hair: '#e7e5e4',
    alt: { main: '#5b8fc0', dark: '#1e3a5f', accent: '#f472b6', skin: '#5b8fc0', hair: '#e7e5e4' } },
}, Object.assign(common('wpn', 'wpn', 69, 14, 6, 8, { py: 48 }), {
  // Trois coups de massue : de bas en haut, en biais, puis d'estoc.
  jab: move('jab', 16, [hp(3, 5, arc('wpn', -15, 40, 65, 13, { px: 2, py: 43 }), 3, 361, 26, 15, { hl: 0.7 })], { next: 'jab2', nextFrom: 7 }),
  jab2: move('jab2', 18, [hp(4, 6, thrust('wpn', 0, 26, 60, 14, { px: 0, py: 41 }), 3, 361, 26, 15, { hl: 0.7 })], { next: 'jab3', nextFrom: 8 }),
  jab3: move('jab3', 30, [hp(6, 9, thrust('wpn', 4, 30, 82, 14, { px: 0, py: 48 }), 5.5, 361, 50, 84)]),
  ftilt: move('ftilt', 28, [hp(7, 10, thrust('wpn', 0, 26, 71, 14, { px: 10, py: 45 }), 9, 361, 40, 92)]),
  utilt: move('utilt', 26, [hp(5, 9, arc('wpn', -10, 85, 69, 14, { px: 0, py: 52 }), 7.5, 92, 44, 84)]),
  // Petit tacle glissé.
  dtilt: move('dtilt', 24, [hp(5, 8, thrust('foot', 0, 14, 50, 13, { px: 0, py: 12 }), 6.5, 72, 40, 56)], { vel: { s: 3, e: 8, vx: 4 } }),
  dash: move('dash', 36, [hp(7, 13, thrust('wpn', 0, 26, 65, 15, { px: 4, py: 50 }), 9.5, 55, 60, 58)], { vel: { s: 1, e: 13, vx: 9.6 } }),
  fsmash: move('fsmash', 46, [hp(13, 16, thrust('wpn', 0, 26, 76, 17, { px: 12, py: 45 }), 17, 361, 38, 103)], { charge: 8 }),
  usmash: move('usmash', 44, [hp(10, 15, arc('wpn', 150, 50, 71, 17, { px: 0, py: 50 }), 14.5, 88, 40, 104)], { charge: 6 }),
  dsmash: move('dsmash', 48, [hp(10, 14, arc('wpn', 70, -35, 67, 17, { px: 6, py: 41 }), 13, 28, 44, 88)], { charge: 6 }),
  // Roulade : tout le corps frappe.
  nair: move('nair', 30, [hp(4, 9, zone(0, 46, 36), 7, 361, 36, 80), hp(10, 20, zone(0, 46, 32), 5, 361, 28, 60)], { air: true, landLag: 7, ac: [3, 24] }),
  fair: move('fair', 28, [hp(6, 9, arc('wpn', 30, -20, 63, 14, { px: 0, py: 43 }), 9, 44, 34, 98)], { air: true, landLag: 8, ac: [3, 22] }),
  bair: move('bair', 30, [hp(7, 10, thrust('wpn', 180, 26, 82, 15, { px: -4, py: 35 }), 12, 38, 30, 100, { dir: 'back' })], { air: true, landLag: 9, ac: [3, 24] }),
  uair: move('uair', 26, [hp(5, 9, arc('wpn', -10, 85, 69, 14, { px: 0, py: 52 }), 8, 84, 30, 90)], { air: true, landLag: 7, ac: [3, 20] }),
  dair: move('dair', 40, [hp(11, 15, arc('wpn', 60, -45, 67, 15, { px: 6, py: 41 }), 12, 272, 26, 80)], { air: true, landLag: 14, ac: [5, 32] }),
  // Gueule : sa tête enfle, il happe l'adversaire à travers la garde, le mâche (chaque coup de dents le soigne) puis le recrache — devant lui, ou là où pointe le stick.
  // Spécial tenu : il garde la gueule béante (un peu plus d'une seconde au plus) et peut avancer à petits pas ; elle claque dès qu'on relâche.
  nspecial: move('nspecial', 52, [hp(13, 17, zone(46, 64, 25), 0, 0, 0, 0, { grab: true, cmd: { dmg: 7, ang: 42, bkb: 80, kbg: 72, dir: 'face', leech: 0.9, aim: true, chew: { n: 3, every: 11, dmg: 2.5 } } })],
    { sustain: { s: 13, e: 14, max: 70 }, creep: { s: 13, e: 13, v: 2.3 } }),
  // Glissade : au ras du sol, sous les tirs, et elle soulève ce qu'elle touche.
  sspecial: move('sspecial', 46, [hp(8, 26, thrust('foot', 0, 16, 46, 15, { px: 0, py: 12 }), 8, 76, 58, 58)], { vel: { s: 6, e: 26, vx: 11.5 }, low: [6, 30], lowK: 0.27 }),   // plus grand qu'avant, mais aussi ras du sol en glissant
  // Bond du diable : il jaillit, puis frappe vers le haut.
  uspecial: move('uspecial', 52, [
    hp(6, 10, zone(0, 50, 36), 4, 86, 70, 20, { dir: 'away' }),
    hp(16, 22, arc('wpn', -10, 85, 69, 16, { px: 0, py: 52 }), 7, 78, 56, 88, { g: 1 })],
    { vel: [{ s: 6, e: 6, vy: -17.5 }, { s: 7, e: 30, drift: 5.5 }], helpless: true, ledgeFrom: 10, once: 'up' }),
  // Diablerie : il s'évanouit dans une bouffée de soufre et resurgit dans le dos de l'adversaire le plus proche, massue levée. Personne à portée : il resurgit un peu plus loin devant lui.
  dspecial: move('dspecial', 58, [hp(28, 31, arc('wpn', 115, 0, 69, 16, { px: 2, py: 48 }), 10, 48, 48, 80)],
    { blink: { at: 18, behind: 58, range: 330, fwd: 150 }, hidden: [11, 18], intang: [9, 20], vel: { s: 6, e: 20, vx: 0, vy: 0 }, once: 'down' }),
}));

// ---------- GROÏK : puglin — petit, trapu, lourd. Il creuse. Animé par « Universal Animation Library 2 ». ----------
// Modèle : « Bestiary - Dungeon Monsters » de Quaternius ; animations : Quaternius (CC0).
defChar('groik', {
  name: 'Groïk', title: 'Le fouisseur', desc: 'Petit et lourd, difficile à éjecter. Son gourdin grossit quand il frappe fort : moulinet, plongeon et grands arcs en l\'air. Caillou qui ricoche, plus gros si on maintient spécial. Bourbier : une motte de boue qui laisse une flaque où l\'adversaire court et saute mal. Terrier (spécial bas) : il s\'enfonce, file sous terre au stick et rejaillit sous son adversaire ; en l\'air, il plonge droit au sol en écartant qui il touche.',
  trait: 'Terrier', blunt: true,
  weight: 118, walk: 4.8, initDash: 10.2, run: 9.6, dashLen: 11, traction: 0.7,
  air: 5.1, airAdd: 0.36, airFric: 0.06, grav: 0.6, fall: 10.8, jump: 12.6, shorthop: 8.6, djump: 12.8,
  h: 68, w: 50, range: 60,
  sk: { hip: [0, 22], sh: [2, 40], headR: 18, headD: 18, armU: 12, armL: 12, legU: 10, legL: 10, th: 12, blade: 34 },
  look: { kind: 'puglin', pose: 'blade', main: '#7c8a1e', dark: '#3f4a12', accent: '#f472b6', skin: '#7c8a1e', hair: '#7c2d12',
    alt: { main: '#b0524c', dark: '#4a1818', accent: '#fde047', skin: '#b0524c', hair: '#7c2d12' } },
}, Object.assign(common('wpn', 'wpn', 56, 15, 7, 6, { py: 24 }), {
  jab: move('jab', 18, [hp(4, 6, thrust('wpn', 0, 16, 54, 13, { px: 4, py: 27 }), 4, 361, 28, 20)], { next: 'jab2', nextFrom: 9, vel: { s: 2, e: 5, vx: 3 }, club: 1.1 }),
  jab2: move('jab2', 28, [hp(5, 8, thrust('wpn', 0, 20, 72, 15, { px: 2, py: 21 }), 7, 361, 46, 80)], { vel: { s: 3, e: 7, vx: 3 }, club: 1.2 }),
  ftilt: move('ftilt', 32, [hp(8, 11, thrust('wpn', 0, 12, 54, 17, { px: 18, py: 26 }), 11, 361, 42, 94)], { club: 1.3 }),
  utilt: move('utilt', 30, [hp(7, 11, arc('wpn', 50, 125, 62, 16, { px: 0, py: 29 }), 9, 92, 46, 84)], { club: 1.25 }),
  // Fauche au ras du sol.
  dtilt: move('dtilt', 28, [hp(7, 10, thrust('wpn', -4, 18, 62, 13, { px: 6, py: 10 }), 8, 26, 36, 62)], { club: 1.25 }),
  // Coup d'épaule en courant.
  dash: move('dash', 40, [hp(8, 16, zone(30, 26, 26), 11, 55, 62, 58)], { vel: { s: 1, e: 16, vx: 8.4 } }),
  // Le gourdin, énorme, s'abat de toute sa hauteur.
  fsmash: move('fsmash', 52, [hp(15, 18, arc('wpn', 120, -30, 74, 21, { px: 8, py: 24 }), 20, 361, 40, 102)], { charge: 10, club: 1.7 }),
  usmash: move('usmash', 48, [hp(12, 16, arc('wpn', -20, 80, 72, 19, { px: 0, py: 24 }), 16, 88, 40, 104)], { charge: 7, club: 1.55 }),
  // Fauche tournante : le gourdin, énorme, balaie le sol des deux côtés.
  dsmash: move('dsmash', 54, [
    hp(13, 17, zone(54, 18, 30), 14, 36, 40, 90),
    hp(13, 17, zone(-54, 18, 30), 14, 36, 40, 90, { dir: 'back' })], { charge: 6, club: 1.6 }),
  // Moulinet : il tourne sur lui-même, le gourdin à bout de bras.
  nair: move('nair', 36, [
    hp(5, 9, zone(46, 34, 22), 10, 361, 36, 88), hp(5, 9, zone(-46, 34, 22), 10, 361, 36, 88, { dir: 'back' }), hp(5, 9, zone(0, 34, 30), 10, 361, 36, 88, { dir: 'away' }),
    hp(10, 22, zone(44, 34, 20), 7, 361, 28, 62), hp(10, 22, zone(-44, 34, 20), 7, 361, 28, 62, { dir: 'back' }), hp(10, 22, zone(0, 34, 28), 7, 361, 28, 62, { dir: 'away' })], { air: true, landLag: 8, ac: [3, 28], club: 1.45 }),
  fair: move('fair', 36, [hp(9, 13, arc('wpn', 130, 30, 70, 19, { px: 0, py: 29 }), 13.5, 361, 34, 102)], { air: true, landLag: 10, ac: [4, 30], club: 1.55 }),
  bair: move('bair', 34, [hp(8, 11, thrust('wpn', 180, 20, 80, 17, { px: -2, py: 22 }), 13, 38, 30, 102, { dir: 'back' })], { air: true, landLag: 9, ac: [3, 28], club: 1.45 }),
  uair: move('uair', 30, [hp(6, 10, arc('wpn', -10, 85, 72, 17, { px: 0, py: 24 }), 10, 84, 30, 92)], { air: true, landLag: 8, ac: [3, 24], club: 1.45 }),
  // Plongeon : le gourdin pointé vers le bas, de tout son poids.
  dair: move('dair', 44, [hp(11, 24, thrust('wpn', -22, 10, 66, 18, { px: 2, py: 0 }), 13, 270, 26, 80)], { air: true, landLag: 16, ac: [5, 36], club: 1.5 }),
  // Caillou : il ricoche trois fois sur le sol. Spécial maintenu : il en ramasse un plus gros.
  nspecial: move('nspecial', 50, [], { proj: { at: 20, x: 32, y: 70, vx: 7.5, vy: -4.6, grav: 0.5, bounce: 3, r: 14, life: 130, dmg: 8, ang: 60, bkb: 40, kbg: 55, kind: 'pebble', spin: 0.3 },
    charge: 15, chargeMax: 42, projCharge: 0.12, projGrow: { r: 0.8, dmg: 0.9, kbg: 0.3 } }),
  // Bourbier : une motte de boue lancée en cloche. Elle cogne au passage et laisse une flaque où l'adversaire s'englue (une seule à la fois).
  sspecial: move('sspecial', 46, [], { proj: { at: 18, x: 30, y: 62, vx: 6.6, vy: -6.4, grav: 0.5, r: 14, life: 110, dmg: 7, ang: 62, bkb: 40, kbg: 36, kind: 'clod', pierce: true, spin: 0.3, crash: true,
    burst: { kind: 'mud', r: 52, dmg: 0, ang: 0, bkb: 0, kbg: 0, life: 330, mud: true, arm: 9999, spin: 0 } }, turn: true }),
  // Bond, le gourdin dressé.
  uspecial: move('uspecial', 56, [
    hp(7, 10, zone(0, 36, 36), 4, 88, 70, 10, { dir: 'away' }),
    hp(14, 15, zone(4, 60, 34), 2, 88, 40, 5, { hl: 0.5, g: 1 }),
    hp(22, 27, zone(4, 62, 36), 6, 80, 58, 92, { g: 2 })],
    { vel: [{ s: 7, e: 7, vy: -19.6 }, { s: 8, e: 56, drift: 5.8 }], helpless: true, ledgeFrom: 14, once: 'up' }),
  // Terrier : il s'enfonce, file sous terre au stick, puis rejaillit.
  dspecial: move('dspecial', 84, [hp(56, 60, zone(0, 40, 44), 13, 85, 72, 78, { dir: 'away' })],
    { hidden: [14, 52], intang: [10, 54], vel: { s: 14, e: 52, drift: 8.8, keep: true }, burrow: [14, 52], airVersion: 'dspecialAir' }),
  // En l'air : il plonge, et creuse en touchant le sol.
  dspecialAir: move('dspecialAir', 60, [hp(7, 60, zone(0, 14, 30), 9, 38, 44, 38, { dir: 'away' })], { air: true, vel: { s: 7, e: 60, vx: 0, vy: 22 }, landMove: 'dspecial' }),
}));

// ---------- SYLVE : archère — flèche en main au corps à corps, tirs dans toutes les directions ----------
defChar('sylve', {
  name: 'Sylve', title: 'La traqueuse', desc: 'Archère menue et très vive, la plus rapide à la course : une flèche à la main pour le corps à corps, l\'arc pour le reste. Tir visé à charger, que le stick incline vers le haut ou le bas ; volée de trois traits en éventail ; saut de l\'archère, qui décoche une flèche droit sous elle, puis laisse encore une esquive aérienne pour rejoindre le rebord ; rupture : roulade arrière intouchable puis tir tendu.',
  trait: 'Tirs orientables', blunt: false, ownKit: true,
  weight: 88, walk: 7.0, initDash: 13.4, run: 13.0, dashLen: 10, traction: 0.62,
  air: 7.1, airAdd: 0.5, airFric: 0.05, grav: 0.54, fall: 9.7, jump: 13.9, shorthop: 9.5, djump: 13.6,
  h: 81, w: 36, range: 60, zoner: 1,
  sk: { hip: [0, 27], sh: [2, 49], headR: 18, headD: 18, armU: 12, armL: 12, legU: 13, legL: 13, th: 8, blade: 28 },
  look: { kind: 'ranger', pose: 'scarf', main: '#2a9fe0', dark: '#5a4636', accent: '#fde047', skin: '#f2c9a0', hair: '#8a5a3a',
    alt: { main: '#3f8f4f', dark: '#3b2f25', accent: '#fdba74', skin: '#f2c9a0', hair: '#c2552d' } },
}, shrink(Object.assign(common('wpn', 'foot', 60, 14, 7, 7, { py: 44 }), {
  // Flèche tenue comme une dague : entaille, puis coup de pied.
  jab: move('jab', 16, [hp(4, 6, arc('wpn', 70, -10, 48, 13, { px: 10, py: 50 }), 3.5, 361, 26, 18)], { next: 'jab2', nextFrom: 7 }),
  jab2: move('jab2', 23, [hp(5, 8, thrust('foot', 5, 16, 56, 15, { px: 4, py: 34 }), 5.5, 361, 48, 80)]),
  ftilt: move('ftilt', 27, [hp(7, 10, thrust('wpn', 0, 20, 68, 13, { px: 6, py: 48 }), 8.5, 361, 38, 86)]),
  utilt: move('utilt', 25, [hp(6, 11, arc('wpn', 20, 160, 56, 15, { px: 0, py: 54 }), 7, 94, 40, 82)]),
  dtilt: move('dtilt', 19, [hp(5, 8, thrust('wpn', -4, 14, 58, 13, { px: 0, py: 10 }), 6, 70, 34, 56)], { pose: 'crouch' }),
  // Roulade : elle passe sous les coups hauts.
  dash: move('dash', 31, [hp(6, 14, zone(20, 26, 24), 7.5, 60, 52, 56)], { vel: { s: 1, e: 14, vx: 10.5, keep: true }, low: [4, 14], pose: 'tackle' }),
  // Tir à bout portant : dévastateur de près, il s'essouffle avec la distance.
  fsmash: move('fsmash', 45, [
    hp(14, 16, zone(54, 50, 22), 17, 38, 34, 104), hp(14, 17, zone(98, 50, 16), 11.5, 38, 30, 86), hp(15, 18, zone(138, 50, 13), 8, 38, 28, 70)], { charge: 8, shot: [14, 150, 0] }),
  // Tir en chandelle : il part en biais vers le haut, loin au-dessus d'elle.
  usmash: move('usmash', 43, [
    hp(12, 14, zone(24, 96, 26), 15, 84, 36, 100), hp(12, 16, zone(56, 136, 17), 10.5, 80, 34, 88), hp(13, 17, zone(80, 172, 13), 7.5, 78, 30, 78)], { charge: 7, shot: [12, 190, 58] }),
  // Fauchage : l'arc passe au ras du sol, devant puis derrière.
  dsmash: move('dsmash', 43, [
    hp(8, 11, zone(46, 14, 24), 12, 30, 36, 92, { dir: 'away' }), hp(14, 17, zone(-46, 14, 24), 13, 30, 36, 94, { dir: 'away' })], { charge: 5 }),
  // Hélice : jambe tendue, elle tourne sur elle-même.
  nair: move('nair', 35, [
    hp(4, 9, zone(0, 30, 40), 10.5, 361, 30, 90, { dir: 'away' }), hp(10, 22, zone(0, 30, 33), 6, 361, 22, 60, { dir: 'away' })], { air: true, landLag: 7, ac: [3, 26], pose: 'spin' }),
  // Flèche et arc plantés ensemble, de haut en bas devant elle.
  fair: move('fair', 29, [hp(6, 10, arc('wpn', 62, -48, 66, 19, { px: 4, py: 48 }), 12, 48, 30, 102)], { air: true, landLag: 8, ac: [3, 21] }),
  // Tir par-dessus l'épaule : elle se retourne et décoche derrière elle.
  bair: move('bair', 35, [
    hp(9, 12, zone(-50, 48, 31), 13, 35, 30, 104, { dir: 'back' }), hp(9, 13, zone(-98, 48, 22), 8.5, 35, 28, 78, { dir: 'back' })], { air: true, landLag: 10, ac: [4, 26], shot: [9, 108, 180] }),
  // Tir en chandelle.
  uair: move('uair', 31, [
    hp(6, 8, zone(2, 104, 24), 10.5, 86, 32, 98), hp(6, 10, zone(3, 148, 16), 7, 86, 30, 80)], { air: true, landLag: 8, ac: [3, 22], shot: [6, 158, 90] }),
  // Tir plongeant : la flèche part sous ses pieds et le recul la soulève un peu.
  dair: move('dair', 37, [
    hp(10, 13, zone(8, -12, 26), 11.5, 280, 24, 82), hp(10, 15, zone(10, -58, 20), 8, 280, 22, 68)], { air: true, landLag: 13, ac: [5, 28], vel: { s: 10, e: 10, vy: -4.5 }, shot: [10, 76, -84] }),
  // Tir visé : maintenir spécial bande l'arc (flèche plus rapide et plus forte) ; le stick, vers le haut ou le bas, incline le tir.
  nspecial: move('nspecial', 38, [], { proj: { at: 15, x: 34, y: 56, vx: 17, grav: 0.05, r: 12, life: 42, dmg: 7.5, ang: 40, bkb: 30, kbg: 58, kind: 'arrow', tilt: 0.55 },
    charge: 13, chargeMax: 40, projCharge: 0.5, projGrow: { r: 0, dmg: 1.1, kbg: 0.55 }, pose: 'cast' }),
  // Volée : trois traits courts en éventail, pour barrer le passage.
  sspecial: move('sspecial', 40, [], { proj: { at: 14, x: 34, y: 58, vx: 11, r: 8, life: 16, dmg: 4, ang: 55, bkb: 34, kbg: 40, kind: 'dart', fan: [-0.3, 0.3] }, pose: 'cast' }),
  // Saut de l'archère : elle bondit et décoche droit sous elle une flèche qui rabat. Ensuite, une esquive aérienne reste permise (une seule) : courte, elle peut finir sur le rebord et pose presque sans retard.
  uspecial: move('uspecial', 44, [], { vel: [{ s: 7, e: 7, vx: 0, vy: -14.4 }, { s: 8, e: 30, drift: 5 }],
    proj: { at: 8, x: 4, y: 34, vx: 0.01, vy: 14, r: 11, life: 22, dmg: 8, ang: 272, bkb: 30, kbg: 70, kind: 'arrow' }, helpless: true, ledgeFrom: 12, once: 'up', dodge: 24 }),
  // Rupture : roulade arrière intouchable, puis une flèche tendue.
  dspecial: move('dspecial', 42, [], { vel: [{ s: 3, e: 13, vx: -10.5, keep: true }, { s: 14, e: 14, vx: 0 }], intang: [3, 12],
    proj: { at: 21, x: 36, y: 44, vx: 17, r: 9, life: 30, dmg: 7, ang: 38, bkb: 40, kbg: 60, kind: 'arrow' } }),
}), 0.9));

// ---------- BROM : berserker — grande hache, plus il est blessé plus il frappe fort ----------
defChar('brom', {
  name: 'Brom', title: 'Le berserker', desc: 'Grande hache à deux mains, lente et lourde. Rage : ses coups gagnent jusqu\'à 30 % de dégâts à mesure qu\'il est blessé. Cri de guerre blindé qui repousse ; chope lancée en cloche, qui laisse une flaque de mousse ; bond du berserker ; lampée : trois gorgées par vie qui le soignent — et calment sa rage.',
  trait: 'Rage', rage: 0.3, blunt: false, ownKit: true,
  weight: 122, walk: 5.2, initDash: 10, run: 9.6, dashLen: 13, traction: 0.62,
  air: 5.5, airAdd: 0.38, airFric: 0.06, grav: 0.56, fall: 9.8, jump: 12.4, shorthop: 8.4, djump: 11.8,
  h: 100, w: 50, range: 80,
  sk: { hip: [0, 33], sh: [2, 60], headR: 22, headD: 22, armU: 15, armL: 15, legU: 16, legL: 16, th: 13, blade: 54 },
  look: { kind: 'barbar', pose: 'brute', main: '#8a7868', dark: '#8a4a32', accent: '#fbbf24', skin: '#e8b48a', hair: '#b9aea4',
    alt: { main: '#e5e1d8', dark: '#2f5d8a', accent: '#7dd3fc', skin: '#e8b48a', hair: '#c9772e' } },
}, Object.assign(common('wpn', 'wpn', 72, 16, 9, 6, { py: 46 }), {
  // Coup de pommeau, puis taille en biais.
  jab: move('jab', 20, [hp(4, 6, thrust('hand', 0, 14, 50, 16, { px: 6, py: 52 }), 4.5, 361, 30, 20)], { next: 'jab2', nextFrom: 9 }),
  jab2: move('jab2', 34, [hp(8, 11, arc('wpn', 80, -20, 70, 17, { px: 6, py: 54 }), 8.5, 361, 50, 84)]),
  ftilt: move('ftilt', 38, [hp(10, 14, arc('wpn', 40, -30, 82, 18, { px: 4, py: 48 }), 11, 361, 42, 88)]),
  utilt: move('utilt', 36, [hp(8, 14, arc('wpn', 10, 150, 76, 18, { px: 0, py: 56 }), 9.5, 94, 44, 80)]),
  // Pelletée : la hache racle le sol et soulève.
  dtilt: move('dtilt', 30, [hp(8, 11, thrust('wpn', -8, 20, 78, 15, { px: 0, py: 14 }), 9, 76, 40, 60)], { pose: 'crouch' }),
  // Coup d'épaule : il encaisse sans broncher pendant la charge.
  dash: move('dash', 44, [hp(8, 18, zone(28, 44, 28), 11, 50, 60, 62)], { vel: { s: 2, e: 18, vx: 8.5 }, armor: [6, 16], pose: 'tackle' }),
  fsmash: move('fsmash', 58, [hp(19, 22, arc('wpn', 110, -30, 88, 20, { px: 4, py: 52 }), 20, 40, 38, 100)], { charge: 9 }),
  usmash: move('usmash', 54, [hp(14, 20, arc('wpn', -10, 190, 84, 19, { px: 0, py: 58 }), 16, 88, 40, 96)], { charge: 8 }),
  // Moulinet : un tour complet, devant puis derrière.
  dsmash: move('dsmash', 56, [
    hp(12, 15, zone(62, 20, 28), 15, 32, 38, 92, { dir: 'away' }), hp(18, 21, zone(-62, 20, 28), 16, 32, 38, 96, { dir: 'away' })], { charge: 7 }),
  // Plaquage : à plat ventre, de tout son poids.
  nair: move('nair', 44, [
    hp(6, 10, zone(6, 30, 42), 12.5, 361, 36, 92), hp(11, 26, zone(6, 30, 35), 8, 361, 26, 62)], { air: true, landLag: 12, ac: [4, 32] }),
  // Fendoir : la hache levée bien haut s'abat devant lui.
  fair: move('fair', 46, [hp(12, 16, arc('wpn', 105, -40, 86, 21, { px: 4, py: 52 }), 15, 50, 36, 100)], { air: true, landLag: 15, ac: [5, 36] }),
  bair: move('bair', 42, [hp(10, 13, arc('wpn', 150, 215, 86, 20, { px: 0, py: 46 }), 14, 35, 34, 102, { dir: 'back' })], { air: true, landLag: 13, ac: [5, 32] }),
  uair: move('uair', 38, [hp(7, 12, arc('wpn', 30, 150, 82, 20, { px: 0, py: 58 }), 12, 84, 36, 96)], { air: true, landLag: 11, ac: [4, 28] }),
  // Séant : il s'assoit dans le vide et tombe comme une pierre.
  dair: move('dair', 50, [hp(12, 30, zone(0, 12, 38), 13, 275, 28, 76)], { air: true, landLag: 20, ac: [5, 42], vel: { s: 12, e: 30, vx: 0, vy: 12 }, bounceOnHit: -8 }),
  // Cri de guerre : il hurle sans broncher sous les coups ; le souffle repousse au loin, le cri frappe de près.
  nspecial: move('nspecial', 46, [hp(12, 16, zone(36, 52, 34, { magic: 1 }), 6, 50, 50, 40)], {
    proj: { at: 12, x: 40, y: 52, vx: 11, r: 30, life: 24, dmg: 0, ang: 0, bkb: 0, kbg: 0, kind: 'roar', wind: 13 }, armor: [6, 22] }),
  // Chope : lancée en cloche, elle se brise et laisse une flaque de mousse qui pique un moment.
  sspecial: move('sspecial', 50, [], { proj: { at: 20, x: 26, y: 84, vx: 6.4, vy: -8.5, grav: 0.5, r: 13, life: 90, dmg: 6, ang: 70, bkb: 40, kbg: 40, kind: 'mug', spin: 0.35, crash: true,
    burst: { kind: 'foam', r: 40, dmg: 1.6, ang: 80, bkb: 20, kbg: 8, life: 40, rehit: 7, arm: 0, fin: { dmg: 3, ang: 60, bkb: 50, kbg: 60 } } } }),
  // Bond du berserker : il s'élance où pointe le stick, blindé, puis retombe hache en avant.
  uspecial: move('uspecial', 56, [
    hp(10, 22, zone(8, 50, 34), 5, 80, 60, 40), hp(26, 44, thrust('wpn', -60, 20, 70, 20, { px: 6, py: 40 }), 11, 285, 30, 70, { g: 1 })],
    { aim: { at: 9, speed: 14.5, dur: 13 }, armor: [8, 22], helpless: true, ledgeFrom: 14, once: 'up' }),
  // Lampée : trois gorgées par vie. Chacune soigne 10 % — et sa rage retombe d'autant.
  dspecial: move('dspecial', 60, [], { heal: { at: 34, amt: 10, max: 3 } }),
}));

// ---------- MIREL : runiste — baguette et grimoire, elle joue avec les positions ----------
const MIREL_PILIER = { kind: 'pillar', r: 48, dmg: 13, ang: 86, bkb: 55, kbg: 84, life: 9, pierce: true, arm: 0, lift: 36, vx: 0, vy: 0 };
defChar('mirel', {
  name: 'Mirel', title: 'La runiste', desc: 'Baguette et grimoire. Permutation : un orbe lent qui échange sa place avec celle de la cible. Glyphe : une rune posée au sol, qu\'une seconde pression fait jaillir en pilier. Rappel (spécial haut) : elle se téléporte sur son glyphe, qui explose à l\'arrivée — sans glyphe, un simple clignement. Météore : il tombe du ciel en biais — le stick règle la portée — et laisse un cratère de braises.',
  trait: 'Permutation', blunt: true, ownKit: true,
  weight: 91, walk: 5.6, initDash: 9.8, run: 9.4, dashLen: 11, traction: 0.5,
  air: 6.0, airAdd: 0.4, airFric: 0.05, grav: 0.42, fall: 7.6, jump: 12.4, shorthop: 8.4, djump: 13,
  h: 88, w: 40, range: 60, zoner: 1,
  sk: { hip: [0, 29], sh: [2, 52], headR: 20, headD: 20, armU: 13, armL: 13, legU: 14, legL: 14, th: 9 },
  look: { kind: 'arcan', pose: 'mage', main: '#6a56b0', dark: '#b3186b', accent: '#e8742c', skin: '#f0c8a0', hair: '#1c1c22',
    alt: { main: '#0f8f8f', dark: '#f59e0b', accent: '#fda4af', skin: '#f0c8a0', hair: '#fff7ed' } },
}, Object.assign(common('hand', 'handB', 58, 17, 7, 7, { magic: 1 }), {
  // Étincelle au bout de la baguette, puis une plus grosse.
  jab: move('jab', 16, [hp(3, 5, zone(46, 52, 15, { magic: 1 }), 3, 361, 25, 15, { hl: 0.7 })], { next: 'jab2', nextFrom: 7 }),
  jab2: move('jab2', 28, [hp(5, 8, zone(56, 54, 20, { magic: 1 }), 5.5, 361, 50, 78)]),
  // Coup de grimoire.
  ftilt: move('ftilt', 30, [hp(7, 10, thrust('handB', 0, 14, 52, 17, { px: 6, py: 50 }), 8.5, 361, 38, 86)]),
  utilt: move('utilt', 28, [hp(6, 12, zone(4, 100, 24, { magic: 1 }), 7.5, 90, 40, 82)]),
  dtilt: move('dtilt', 24, [hp(6, 9, zone(50, 10, 18, { magic: 1 }), 6.5, 75, 36, 56)], { pose: 'crouch' }),
  dash: move('dash', 36, [hp(6, 16, zone(22, 44, 26, { magic: 1 }), 8, 55, 55, 55)], { vel: { s: 1, e: 16, vx: 7.8 } }),
  // Sceau : il éclate à un pas devant elle — bien plus fort en son centre.
  fsmash: move('fsmash', 50, [
    hp(14, 18, zone(80, 52, 30, { magic: 1 }), 17.5, 40, 36, 104), hp(14, 18, zone(44, 52, 20, { magic: 1 }), 12, 40, 34, 90)], { charge: 7, seal: [80, 52, 30] }),
  // Geyser de pages : une première gerbe soulève, la seconde éjecte.
  usmash: move('usmash', 48, [
    hp(11, 13, zone(0, 74, 26, { magic: 1 }), 4, 90, 30, 10, { hl: 0.8, link: [0, 110, 6] }), hp(15, 19, zone(0, 122, 32, { magic: 1 }), 12, 88, 36, 100, { g: 1 })], { charge: 6, seal: [0, 122, 32] }),
  // Aspiration : deux runes latérales ramènent contre elle, puis l'éclat central éjecte.
  dsmash: move('dsmash', 50, [
    hp(10, 12, zone(64, 22, 24, { magic: 1 }), 3.5, 20, 20, 8, { hl: 0.75, link: [0, 34, 7] }), hp(10, 12, zone(-64, 22, 24, { magic: 1 }), 3.5, 20, 20, 8, { hl: 0.75, link: [0, 34, 7] }),
    hp(17, 20, zone(0, 36, 40, { magic: 1 }), 10.5, 62, 38, 100, { g: 1, dir: 'away' })], { charge: 5, seal: [0, 36, 40] }),
  // Ronde : une étincelle fait le tour complet de son corps.
  nair: move('nair', 40, [hp(5, 22, arc('hand', 90, -270, 48, 22, { px: 0, py: 42, magic: 1 }), 10.5, 361, 30, 90, { dir: 'away' })], { air: true, landLag: 8, ac: [3, 30], pose: 'spin', orbit: [5, 22, 48, 42] }),
  // Éventail : la baguette trace un arc d'étincelles, de haut en bas devant elle.
  fair: move('fair', 34, [hp(7, 12, arc('hand', 58, -52, 68, 21, { px: 2, py: 46, magic: 1 }), 11, 45, 32, 98)], { air: true, landLag: 9, ac: [3, 25], pose: 'cast' }),
  // Revers de grimoire.
  bair: move('bair', 34, [hp(7, 10, thrust('handB', 180, 14, 58, 22, { px: 0, py: 48 }), 13, 35, 30, 104, { dir: 'back' })], { air: true, landLag: 9, ac: [3, 24] }),
  uair: move('uair', 32, [hp(6, 11, arc('hand', 20, 160, 62, 20, { px: 0, py: 54, magic: 1 }), 10.5, 80, 32, 98)], { air: true, landLag: 8, ac: [3, 24] }),
  // Pilon : elle se fige un instant dans les airs, puis l'éclat part sous elle. Il rabat au tout début.
  dair: move('dair', 44, [
    hp(13, 14, zone(0, -14, 31, { magic: 1 }), 12, 272, 22, 84), hp(15, 20, zone(0, -14, 27, { magic: 1 }), 8, 60, 30, 60)], { air: true, landLag: 14, ac: [5, 34], vel: { s: 5, e: 12, fallCap: 1 }, pose: 'cast' }),
  // Permutation : un orbe lent. S'il touche, Mirel et sa cible échangent leurs places.
  nspecial: move('nspecial', 38, [], { proj: { at: 14, x: 40, y: 56, vx: 11, r: 20, life: 58, dmg: 8, ang: 80, bkb: 46, kbg: 20, kind: 'swap', swap: true, uniq: true }, pose: 'cast' }),
  // Glyphe : une rune posée au sol devant elle, pour sept secondes. Une 2e pression la fait jaillir en pilier. Un coup adverse l'efface.
  sspecial: move('sspecial', 32, [], { proj: { at: 13, x: 110, y: 8, ground: true, vx: 0, r: 20, life: 420, dmg: 0, ang: 0, bkb: 0, kbg: 0, kind: 'rune', arm: 9999, uniq: true },
    detonate: MIREL_PILIER, pose: 'cast' }),
  detonate: move('detonate', 20, [], { pose: 'cast' }),
  // Rappel : elle se téléporte sur son glyphe, qui explose à son arrivée. Sans glyphe : un clignement dans la direction du stick.
  uspecial: move('uspecial', 46, [], { aim: { at: 10, speed: 24, dur: 8 }, recall: { kind: 'rune', burst: MIREL_PILIER }, intang: [8, 19], hidden: [10, 17], fxAt: [[10, 'shade'], [18, 'shade']],
    helpless: true, ledgeFrom: 18, once: 'up', pose: 'cast' }),
  // Météore : il tombe du ciel en biais et explose au sol. Le stick règle la portée pendant l'incantation (vers l'arrière : plus près ; vers l'avant : plus loin),
  // et le cratère reste en braises une seconde : qui y reste se brûle.
  dspecial: move('dspecial', 50, [], { proj: { at: 20, x: 70, y: 330, vx: 6.5, vy: 11, r: 24, life: 60, dmg: 12, ang: 300, bkb: 30, kbg: 70, kind: 'meteor', uniq: true, crash: true, reach: [0.46, 0.46],
    burst: { kind: 'blast', r: 64, dmg: 10, ang: 70, bkb: 50, kbg: 76, life: 7, arm: 0,
      then: { kind: 'cinder', r: 44, dmg: 1.3, ang: 82, bkb: 16, kbg: 5, life: 62, rehit: 12, arm: 0, lift: -13, quiet: true } } }, pose: 'cast' }),
}));

// ---------- ALDRIC : porte-glaive — espadon à deux mains, lent, longue allonge ; une lame affûtée frappe bien plus fort ----------
defChar('aldric', {
  name: 'Aldric', title: 'Le porte-glaive', desc: 'Chevalier à l\'espadon : lent, lourd, une allonge immense. Affûtage : il passe la pierre sur sa lame ; son prochain coup d\'épée éjecte bien plus fort mais blesse moins — à garder pour achever. Brise-garde : fendoir blindé qui fait voler en éclats un bouclier déjà entamé. Vrille : il monte en tournant, l\'épée dressée. Aplomb : il plante l\'espadon, encaisse sans broncher, puis l\'arrache du sol en taillant vers le haut — bien plus fort s\'il a encaissé un coup.',
  trait: 'Lame affûtée', hone: 0.6, honeKb: 1.6, blunt: false, ownKit: true,
  weight: 109, walk: 5.1, initDash: 9.6, run: 9.4, dashLen: 13, traction: 0.64,
  air: 5.5, airAdd: 0.38, airFric: 0.06, grav: 0.54, fall: 9.5, jump: 12.7, shorthop: 8.6, djump: 12.0,
  h: 98, w: 46, range: 98,
  sk: { hip: [0, 32], sh: [2, 58], headR: 21, headD: 21, armU: 15, armL: 15, legU: 16, legL: 16, th: 12, blade: 72 },
  look: { kind: 'knight', pose: 'blade', main: '#c0392b', dark: '#6b4a3a', accent: '#fbbf24', skin: '#f0c8a0', hair: '#c9a36a',
    alt: { main: '#2f5fae', dark: '#3b2f25', accent: '#e8edf2', skin: '#e8b48a', hair: '#3a2a20' } },
}, Object.assign(common('wpn', 'wpn', 84, 16, 9, 6, { py: 46 }), {
  // Coup de garde, puis taille en biais.
  jab: move('jab', 22, [hp(5, 7, thrust('wpn', 5, 14, 62, 16, { px: 6, py: 52 }), 5, 361, 30, 22)], { next: 'jab2', nextFrom: 10 }),
  jab2: move('jab2', 36, [hp(8, 11, arc('wpn', 95, -15, 90, 17, { px: 4, py: 52 }), 8.5, 361, 50, 86)]),
  // Grand revers à l'horizontale.
  ftilt: move('ftilt', 40, [hp(11, 15, arc('wpn', 32, -18, 100, 18, { px: 2, py: 52 }), 12.5, 361, 42, 90)]),
  // L'espadon passe par-dessus sa tête, d'arrière en avant.
  utilt: move('utilt', 38, [hp(9, 15, arc('wpn', 165, 15, 92, 18, { px: 0, py: 56 }), 10.5, 96, 44, 82)]),
  // Estoc au ras du sol.
  dtilt: move('dtilt', 32, [hp(9, 12, thrust('wpn', -5, 26, 104, 14, { px: 0, py: 16 }), 10, 68, 40, 62)], { pose: 'crouch' }),
  // Fente : il se jette en avant, pointe la première.
  dash: move('dash', 46, [hp(10, 17, thrust('wpn', 0, 30, 104, 16, { px: 6, py: 46 }), 12, 45, 56, 66)], { vel: { s: 2, e: 16, vx: 8 }, pose: 'tackle' }),
  // Taille tournoyante : un tour complet, la pointe frappe le plus fort devant, puis la lame balaie derrière lui.
  fsmash: move('fsmash', 62, [
    hp(21, 24, zone(112, 50, 22), 21.5, 40, 38, 102), hp(21, 24, zone(64, 50, 30), 18.5, 40, 38, 96), hp(25, 28, zone(-70, 50, 28), 14, 40, 36, 90, { dir: 'back' })], { charge: 10 }),
  // Estoc au ciel : la lame dressée droit au-dessus de lui.
  usmash: move('usmash', 56, [
    hp(14, 16, zone(20, 60, 26), 12, 92, 40, 70), hp(16, 22, thrust('wpn', 90, 40, 132, 19, { px: 6, py: 60 }), 17.5, 90, 40, 98)], { charge: 8 }),
  // Fichée : il plante l'espadon devant lui, la terre saute de part et d'autre.
  dsmash: move('dsmash', 58, [
    hp(15, 19, zone(46, 30, 32), 17, 72, 40, 98), hp(16, 19, zone(96, 10, 22), 9, 80, 50, 50, { groundOnly: true }), hp(16, 19, zone(-10, 10, 22), 9, 100, 50, 50, { groundOnly: true })], { charge: 7 }),
  // Moulinet : un tour complet, l'espadon à l'horizontale.
  nair: move('nair', 44, [
    hp(6, 10, zone(64, 44, 30), 10.5, 361, 36, 90), hp(11, 15, zone(-64, 44, 30), 9.5, 361, 34, 86, { dir: 'back', g: 1 }), hp(16, 20, zone(64, 44, 28), 7.5, 361, 30, 76, { g: 2 })], { air: true, landLag: 14, ac: [4, 32] }),
  // Couperet : bond, puis l'espadon s'abat de très haut.
  fair: move('fair', 46, [hp(12, 15, arc('wpn', 115, -50, 104, 21, { px: 2, py: 52 }), 14, 46, 36, 96)], { air: true, landLag: 17, ac: [5, 36] }),
  // Revers : demi-tour, la lame fauche derrière lui.
  bair: move('bair', 42, [hp(10, 13, arc('wpn', 140, 215, 102, 21, { px: 0, py: 48 }), 14, 34, 34, 96, { dir: 'back' })], { air: true, landLag: 13, ac: [5, 32] }),
  // Arc de cercle au-dessus de lui.
  uair: move('uair', 40, [hp(8, 13, arc('wpn', 20, 160, 100, 20, { px: 0, py: 58 }), 12.5, 86, 36, 96)], { air: true, landLag: 12, ac: [4, 30] }),
  // Estoc plongeant : la pointe vers le bas.
  dair: move('dair', 50, [
    hp(13, 16, zone(4, -82, 20), 15, 275, 28, 84), hp(13, 18, zone(4, -30, 26), 11, 290, 26, 70)], { air: true, landLag: 18, ac: [6, 40] }),
  // Affûtage : la pierre court sur la lame. Le prochain coup d'épée éjecte comme s'il frappait 60 % plus fort, mais n'inflige que 60 % de ses dégâts : un coup pour achever, pas pour user (perdu avec la vie).
  nspecial: move('nspecial', 50, [], { hone: 34 }),
  // Brise-garde : un pas, puis le fendoir. Blindé pendant l'élan ; un bouclier déjà entamé (tenu depuis un quart de seconde, ou abîmé) n'y résiste pas — un bouclier levé au dernier moment tient de justesse.
  sspecial: move('sspecial', 68, [hp(27, 31, arc('wpn', 118, -28, 106, 23, { px: 6, py: 54 }), 15, 42, 44, 90, { sdf: 28 })],
    { vel: { s: 15, e: 26, vx: 6.5, keep: true }, armor: [14, 29] }),
  // Vrille : il monte en tournant, la lame dressée entraîne tout ce qu'elle accroche.
  uspecial: move('uspecial', 54, [
    hp(7, 9, zone(4, 104, 32), 2.2, 90, 20, 8, { hl: 0.7, nh: 1, link: [0, 108, 7] }), hp(11, 13, zone(4, 104, 32), 2.2, 90, 20, 8, { hl: 0.7, nh: 1, g: 1, link: [0, 108, 7] }),
    hp(15, 17, zone(4, 104, 32), 2.2, 90, 20, 8, { hl: 0.7, nh: 1, g: 2, link: [0, 108, 7] }), hp(19, 21, zone(4, 104, 32), 2.2, 90, 20, 8, { hl: 0.7, nh: 1, g: 3, link: [0, 108, 7] }),
    hp(24, 28, zone(4, 108, 38), 6, 78, 52, 100, { g: 4 })],
    { vel: [{ s: 6, e: 24, vy: -9.1, drift: 4.6 }], helpless: true, ledgeFrom: 12, once: 'up' }),
  // Aplomb : il plante l'espadon devant lui et encaisse sans reculer, puis l'arrache du sol en taillant vers le haut. S'il a encaissé un coup, la riposte frappe bien plus fort.
  dspecial: move('dspecial', 46, [hp(27, 30, arc('wpn', -48, 82, 100, 20, { px: 6, py: 44 }), 7, 62, 58, 46)], { armor: [3, 25], brace: 1.8 }),
}));

// ---------- SENN : vieux maître — mains nues, coups courts et rapides, onde de souffle, contre ----------
defChar('senn', {
  name: 'Senn', title: 'Le vieux maître', desc: 'Moine aux mains nues : rapide, précis, peu d\'allonge mais presque pas de temps mort. Poing de pierre : il s\'ancre et encaisse les coups sans être éjecté, puis frappe loin devant — à tenir pour frapper plus fort. Tourbillon : il part en toupie droit devant, trois coups de talon qui emportent la cible puis un quatrième qui l\'éjecte. Envol : coup de pied tournoyant qui l\'emporte vers le haut. Paume différée : une tape presque sans force, mais la marque qu\'elle laisse éclate deux secondes plus tard.',
  trait: 'Mains nues', ownKit: true,
  weight: 92, walk: 6.4, initDash: 11.6, run: 11.2, dashLen: 11, traction: 0.62,
  air: 6.2, airAdd: 0.42, airFric: 0.07, grav: 0.5, fall: 9.2, jump: 13.2, shorthop: 9.0, djump: 12.8,
  h: 82, w: 38, range: 62,
  sk: { hip: [0, 30], sh: [2, 52], headR: 17, headD: 17, armU: 14, armL: 14, legU: 15, legL: 15, th: 11, blade: 0 },
  look: { kind: 'monk', pose: 'scarf', main: '#8a6a3a', dark: '#3a2c1c', accent: '#fde047', skin: '#e8c39e', hair: '#f1f5f9',
    alt: { main: '#2f5f9e', dark: '#14243f', accent: '#7dd3fc', skin: '#e8c39e', hair: '#f8fafc' } },
}, Object.assign(common('hand', 'foot', 58, 14, 6, 8, { py: 44 }), {
  // Paume sèche, puis les deux paumes ensemble.
  jab: move('jab', 16, [hp(3, 4, thrust('hand', 0, 14, 54, 13, { py: 46 }), 3.5, 361, 26, 16, { hl: 0.7 })], { next: 'jab2', nextFrom: 7 }),
  jab2: move('jab2', 30, [hp(5, 7, thrust('hand', 0, 16, 62, 16, { py: 46 }), 6.5, 361, 52, 86)]),
  // Coup de pied de côté.
  ftilt: move('ftilt', 28, [hp(7, 10, thrust('foot', 8, 18, 72, 15, { py: 40 }), 9.5, 361, 36, 96)]),
  // Paume montante.
  utilt: move('utilt', 26, [hp(5, 10, arc('hand', 20, 135, 58, 16, { px: 4, py: 48 }), 7.5, 94, 36, 84)]),
  // Paume basse : il se baisse et frappe aux chevilles.
  dtilt: move('dtilt', 22, [hp(5, 7, thrust('hand', -4, 16, 58, 12, { py: 10 }), 6, 72, 36, 58)], { pose: 'crouch' }),
  // Roulade : il boule en avant et se détend à la sortie.
  dash: move('dash', 38, [hp(8, 16, zone(26, 26, 24), 8, 62, 58, 52)], { vel: { s: 1, e: 15, vx: 9.5 } }),
  // Double paume : un pas, puis les deux mains en avant.
  fsmash: move('fsmash', 46, [hp(14, 17, thrust('hand', 0, 18, 76, 20, { px: 4, py: 46 }), 16.5, 361, 38, 106)], { charge: 6, vel: { s: 9, e: 14, vx: 5 } }),
  // Paume au ciel.
  usmash: move('usmash', 44, [hp(9, 14, arc('hand', 35, 120, 66, 20, { px: 2, py: 50 }), 14.5, 88, 38, 102)], { charge: 5 }),
  // Fauchage tournant : devant, puis derrière.
  dsmash: move('dsmash', 46, [
    hp(8, 10, thrust('foot', 0, 18, 70, 16, { py: 14 }), 13.5, 30, 38, 96),
    hp(13, 15, thrust('foot', 180, 18, 70, 16, { py: 14 }), 13.5, 30, 38, 96, { dir: 'back', g: 1 })], { charge: 4 }),
  // Coup de pied tournant.
  nair: move('nair', 38, [
    hp(4, 8, zone(0, 36, 36), 9, 361, 32, 92, { dir: 'away' }),
    hp(9, 22, zone(0, 36, 28), 5, 361, 22, 62, { dir: 'away' })], { air: true, landLag: 7, ac: [3, 28] }),
  // Coup de pied sauté.
  fair: move('fair', 34, [hp(7, 11, thrust('foot', -8, 18, 72, 17, { py: 34 }), 10.5, 50, 32, 98)], { air: true, landLag: 9, ac: [3, 26] }),
  // Ruade : il se retourne à demi et détend la jambe derrière lui.
  bair: move('bair', 32, [hp(5, 8, thrust('foot', 180, 18, 72, 18, { py: 36 }), 12.5, 26, 32, 104, { dir: 'back' })], { air: true, landLag: 9, ac: [3, 24] }),
  // Coup de pied à la verticale.
  uair: move('uair', 30, [hp(5, 9, thrust('foot', 86, 20, 70, 17, { py: 40 }), 9, 90, 28, 96)], { air: true, landLag: 8, ac: [3, 22] }),
  // Talon plongeant.
  dair: move('dair', 40, [hp(10, 13, thrust('foot', -88, 16, 62, 17, { py: 30 }), 12, 275, 26, 82), hp(14, 20, thrust('foot', -88, 16, 56, 15, { py: 30 }), 7, 60, 30, 60)], { air: true, landLag: 14, ac: [4, 32] }),
  // Poing de pierre : il s'ancre, encaisse sans broncher tout ce qui arrive (les dégâts comptent, l'éjection non), puis détend le poing loin devant.
  // Spécial tenu : il reste campé et le coup grossit. Une saisie le prend quand même ; raté, le poing le laisse découvert.
  nspecial: move('nspecial', 54, [hp(20, 23, thrust('hand', 0, 18, 62, 21, { py: 46 }), 12, 40, 48, 86)],
    { charge: 12, chargeMax: 50, chargeMul: 0.7, armor: [5, 23], chargeArmor: 'full', vel: { s: 17, e: 19, vx: 4.5 } }),
  // Tourbillon : il part en toupie droit devant, jambe tendue. Trois coups de talon emportent la cible avec lui, le quatrième l'éjecte. En l'air il file à l'horizontale (une fois par envol).
  sspecial: move('sspecial', 54, [
    hp(9, 11, zone(16, 50, 36), 2.5, 30, 20, 8, { hl: 0.6, link: [30, 46, 7] }), hp(15, 17, zone(16, 50, 36), 2.5, 30, 20, 8, { hl: 0.6, g: 1, link: [30, 46, 7] }),
    hp(21, 23, zone(16, 50, 36), 2.5, 30, 20, 8, { hl: 0.6, g: 2, link: [30, 46, 7] }), hp(27, 31, zone(20, 52, 38), 6, 42, 56, 98, { g: 3 })],
    { vel: [{ s: 8, e: 30, vx: 6.2, vy: 0 }], once: 'side', turn: true }),
  // Envol : coup de pied tournoyant qui l'emporte vers le haut.
  uspecial: move('uspecial', 50, [
    hp(7, 9, zone(8, 60, 30), 2, 88, 22, 8, { hl: 0.7, link: [0, 70, 7] }), hp(12, 14, zone(8, 60, 30), 2, 88, 22, 8, { hl: 0.7, g: 1, link: [0, 70, 7] }),
    hp(17, 19, zone(8, 60, 30), 2, 88, 22, 8, { hl: 0.7, g: 2, link: [0, 70, 7] }), hp(23, 27, zone(10, 66, 34), 6, 72, 54, 106, { g: 3 })],
    { vel: [{ s: 6, e: 24, vy: -9.6, drift: 4.8 }], helpless: true, ledgeFrom: 12, once: 'up' }),
  // Paume différée : une tape presque sans force ; la marque qu'elle laisse éclate deux secondes plus tard (on peut s'en garder).
  dspecial: move('dspecial', 36, [hp(11, 13, thrust('hand', 0, 12, 62, 19, { py: 46 }), 2, 60, 18, 8, { doom: { t: 120, burst: { kind: 'blast', r: 44, dmg: 13, ang: 80, bkb: 58, kbg: 94, life: 6 } } })]),
}));

// ---------- Rivet : mécha de chantier (modèle « Animated Mech Pack », Quaternius, CC0) ----------
defChar('rivet', {
  name: 'Rivet', title: 'Le mécha de chantier', desc: 'Machine lourde et lente, blindée pendant ses gros coups. Rayon de découpe : un trait continu qui retient puis éjecte. Scie circulaire : une lame qui roule au sol en mordant tout sur son passage. Propulseurs : il décolle à la verticale, presque sans dévier. Décharge : il se ramasse et relâche un arc électrique tout autour de lui.',
  trait: 'Blindé', ownKit: true, blunt: true,
  weight: 130, walk: 5.0, initDash: 9.8, run: 9.8, dashLen: 13, traction: 0.66,
  air: 5.2, airAdd: 0.34, airFric: 0.06, grav: 0.58, fall: 10.4, jump: 12.0, shorthop: 8.2, djump: 11.4,
  h: 104, w: 56, range: 74,
  sk: { hip: [0, 33], sh: [2, 60], headR: 20, headD: 20, armU: 16, armL: 16, legU: 16, legL: 16, th: 14, blade: 0 },
  look: { kind: 'mech', pose: 'brute', main: '#3fa58f', dark: '#17322d', accent: '#f59e0b', skin: '#9ca3af', hair: '#e5e7eb',
    alt: { main: '#c8442f', dark: '#3d130c', accent: '#fde68a', skin: '#9ca3af', hair: '#e5e7eb' } },
}, Object.assign(common('hand', 'foot', 70, 17, 8, 6, { py: 54 }), {
  // Direct du droit, puis revers du bras.
  jab: move('jab', 20, [hp(4, 6, thrust('hand', 0, 18, 60, 16, { py: 68 }), 5, 361, 28, 18, { hl: 0.7 })], { next: 'jab2', nextFrom: 8 }),
  jab2: move('jab2', 30, [hp(6, 9, arc('hand', 50, -20, 68, 19, { py: 60 }), 7.5, 361, 55, 80)]),
  // Coup de pied de face.
  ftilt: move('ftilt', 32, [hp(8, 11, thrust('foot', 4, 20, 80, 18, { py: 40 }), 12, 38, 40, 90)]),
  // Revers au-dessus de la tête.
  utilt: move('utilt', 30, [hp(7, 11, arc('hand', 30, 140, 70, 20, { px: 4, py: 62 }), 10.5, 86, 40, 82)]),
  // Il se baisse et balaie le sol de sa pince.
  dtilt: move('dtilt', 30, [hp(7, 10, thrust('hand', -6, 18, 70, 15, { py: 12 }), 10, 68, 40, 60)], { pose: 'crouch' }),
  // Charge à l'épaule.
  dash: move('dash', 42, [hp(7, 12, zone(34, 52, 32), 12, 55, 70, 62), hp(13, 20, zone(34, 52, 28), 8, 60, 50, 50)], { vel: { s: 1, e: 20, vx: 8.6 }, armor: [5, 16] }),
  // Marteau : les deux bras levés, abattus devant lui.
  fsmash: move('fsmash', 52, [hp(16, 19, arc('hand', 80, -10, 84, 26, { px: 6, py: 56 }), 21, 42, 32, 100)], { charge: 7, armor: [11, 19] }),
  // Poing au ciel.
  usmash: move('usmash', 48, [hp(12, 17, arc('hand', 40, 115, 80, 24, { px: 2, py: 64 }), 17.5, 88, 34, 101)], { charge: 6 }),
  // Fauchage tournant : devant, puis derrière.
  dsmash: move('dsmash', 50, [
    hp(10, 12, thrust('hand', 0, 20, 80, 20, { py: 22 }), 16, 32, 40, 90),
    hp(16, 18, thrust('hand', 180, 20, 80, 20, { py: 22 }), 16, 32, 40, 90, { dir: 'back', g: 1 })], { charge: 5 }),
  // Toupie : bras écartés, il tourne sur lui-même.
  nair: move('nair', 42, [
    hp(5, 9, zone(0, 54, 46), 10, 361, 34, 84, { dir: 'away' }),
    hp(10, 24, zone(0, 54, 38), 6, 361, 24, 60, { dir: 'away' })], { air: true, landLag: 9, ac: [4, 32] }),
  // Revers plongeant.
  fair: move('fair', 38, [hp(9, 12, arc('hand', 60, -40, 76, 22, { py: 56 }), 13.5, 48, 34, 94)], { air: true, landLag: 11, ac: [4, 30] }),
  // Ruade.
  bair: move('bair', 36, [hp(8, 11, thrust('foot', 180, 20, 78, 20, { py: 40 }), 14, 30, 34, 102, { dir: 'back' })], { air: true, landLag: 11, ac: [4, 28] }),
  // Revers au-dessus de lui.
  uair: move('uair', 32, [hp(6, 10, arc('hand', 40, 135, 72, 20, { px: 2, py: 62 }), 10, 84, 30, 88)], { air: true, landLag: 9, ac: [4, 24] }),
  // Pilon : les deux pieds tendus sous lui.
  dair: move('dair', 46, [hp(14, 17, zone(0, 2, 30), 14, 270, 24, 80), hp(18, 22, zone(0, 2, 26), 9, 58, 34, 60)], { air: true, landLag: 16, ac: [5, 36] }),
  // Rayon de découpe : un trait continu devant lui, qui retient puis éjecte.
  nspecial: move('nspecial', 54, [].concat(...[0, 1, 2, 3, 4].map(i => [70, 128, 186].map(x =>
    hp(13 + i * 4, 14 + i * 4, zone(x, 72, 24, { nofx: 1 }), i < 4 ? 2.6 : 6, i < 4 ? 20 : 42, i < 4 ? 14 : 52, i < 4 ? 5 : 84, { hl: 0.5, g: i })))), { beam: [13, 33, 36, 72, 212] }),
  // Scie circulaire : une lame lâchée au sol, qui roule en mordant tout ce qu'elle croise et tombe au bout du terrain.
  sspecial: move('sspecial', 48, [], { proj: { at: 18, x: 40, y: 22, vx: 7.4, vy: 0, grav: 0.6, roll: true, r: 20, life: 92, dmg: 3.2, ang: 80, bkb: 30, kbg: 8, kind: 'saw', pierce: true, rehit: 9, spin: 0.5, uniq: true,
    fin: { dmg: 6, ang: 60, bkb: 54, kbg: 76 } }, turn: true }),
  // Propulseurs : la tuyère brûle ce qui est dessous, puis il monte tout droit.
  uspecial: move('uspecial', 56, [
    hp(10, 14, zone(0, -4, 34, { magic: 1 }), 7, 78, 50, 40), hp(15, 34, zone(0, 74, 30), 5, 80, 44, 60, { g: 1 })],
    { vel: [{ s: 10, e: 34, vy: -10.4, drift: 4.2 }], helpless: true, ledgeFrom: 14, once: 'up', jetFx: [9, 36] }),
  // Décharge : il se ramasse, puis relâche un arc électrique tout autour de lui.
  dspecial: move('dspecial', 52, [
    hp(14, 16, zone(0, 50, 66, { magic: 1 }), 3, 80, 20, 8, { hl: 0.7, dir: 'away', link: [0, 50, 6] }),
    hp(20, 22, zone(0, 50, 66, { magic: 1 }), 3, 80, 20, 8, { hl: 0.7, dir: 'away', g: 1, link: [0, 50, 6] }),
    hp(26, 30, zone(0, 50, 72, { magic: 1 }), 10, 58, 58, 92, { dir: 'away', g: 2 })], { armor: [10, 26] }),
}));

// ---------- Yoru : ninja (modèle « Ultimate Animated Character Pack », Quaternius, CC0) ----------
defChar('yoru', {
  name: 'Yoru', title: 'L\'ombre', desc: 'Léger, très rapide, saute contre les murs. Shuriken suspendu : il file, puis reste à tourner sur place en entaillant qui s\'en approche. Fil tendu : un kunai au bout d\'un fil — s\'il touche, Yoru est tiré jusqu\'à sa cible et frappe ; hors du terrain, il se plante dans le rebord et le ramène. Envol de fumée : il disparaît et reparaît où pointe le stick. Camouflage : presque invisible quelques secondes ; le premier coup porté depuis l\'ombre frappe 30 % plus fort.',
  trait: 'Camouflage', ownKit: true,
  weight: 82, walk: 6.6, initDash: 12.2, run: 12.2, dashLen: 10, traction: 0.6,
  air: 6.0, airAdd: 0.42, airFric: 0.07, grav: 0.6, fall: 9.8, jump: 14.6, shorthop: 9.8, djump: 14.4,
  h: 80, w: 34, range: 62, wallJump: true,
  sk: { hip: [0, 31], sh: [2, 54], headR: 16, headD: 16, armU: 14, armL: 14, legU: 16, legL: 17, th: 9, blade: 30 },
  look: { kind: 'ninja', pose: 'scarf', main: '#2a3160', dark: '#8f98ad', accent: '#c8324a', skin: '#e3b48f', hair: '#8f98ad',
    alt: { main: '#7a1f2b', dark: '#d6d3d1', accent: '#fde047', skin: '#e3b48f', hair: '#d6d3d1' } },
}, Object.assign(common('wpn', 'foot', 58, 14, 6, 9, { py: 38 }), {
  // Entaille, puis estoc.
  jab: move('jab', 16, [hp(3, 4, thrust('wpn', 0, 14, 50, 13, { py: 40 }), 3, 361, 25, 15, { hl: 0.7 })], { next: 'jab2', nextFrom: 6 }),
  jab2: move('jab2', 28, [hp(4, 6, thrust('wpn', 0, 18, 60, 15, { py: 38 }), 5, 361, 54, 84)]),
  ftilt: move('ftilt', 27, [hp(6, 9, arc('wpn', 50, -25, 60, 15, { px: 6, py: 40 }), 8, 361, 36, 90)]),
  utilt: move('utilt', 25, [hp(5, 10, arc('wpn', 20, 145, 56, 15, { px: 2, py: 44 }), 7, 92, 36, 80)]),
  // Balayette.
  dtilt: move('dtilt', 20, [hp(4, 6, thrust('foot', -4, 16, 60, 12, { py: 10 }), 6, 78, 36, 58)], { pose: 'crouch' }),
  // Glissade, pied en avant.
  dash: move('dash', 34, [hp(5, 12, zone(28, 18, 22), 8, 70, 60, 50)], { vel: { s: 1, e: 12, vx: 11.5 } }),
  // Un pas, et la lame s'abat.
  fsmash: move('fsmash', 44, [hp(13, 16, arc('wpn', 100, -10, 64, 19, { px: 10, py: 36 }), 15.5, 361, 38, 102)], { charge: 5, vel: { s: 8, e: 12, vx: 4 } }),
  // Coup de pied retourné vers le haut.
  usmash: move('usmash', 42, [hp(8, 13, arc('foot', 30, 150, 60, 19, { px: 2, py: 40 }), 14, 86, 38, 102)], { charge: 4 }),
  // Tourbillon bas : devant, puis derrière.
  dsmash: move('dsmash', 44, [
    hp(7, 9, thrust('wpn', 0, 18, 62, 16, { py: 20 }), 12.5, 30, 36, 92),
    hp(12, 14, thrust('wpn', 180, 18, 62, 16, { py: 20 }), 12.5, 30, 36, 92, { dir: 'back', g: 1 })], { charge: 3 }),
  nair: move('nair', 38, [
    hp(3, 7, zone(0, 36, 34), 8, 361, 30, 90, { dir: 'away' }),
    hp(8, 22, zone(0, 36, 28), 5, 361, 20, 60, { dir: 'away' })], { air: true, landLag: 6, ac: [2, 28] }),
  fair: move('fair', 32, [hp(6, 9, arc('wpn', 80, -40, 58, 17, { px: 6, py: 42 }), 9, 55, 30, 94)], { air: true, landLag: 8, ac: [3, 24] }),
  bair: move('bair', 30, [hp(5, 7, thrust('foot', 180, 16, 62, 17, { py: 36 }), 11, 25, 32, 101, { dir: 'back' })], { air: true, landLag: 8, ac: [2, 22] }),
  uair: move('uair', 28, [hp(4, 8, arc('foot', 30, 150, 58, 16, { px: 2, py: 44 }), 7.5, 88, 26, 92)], { air: true, landLag: 7, ac: [2, 20] }),
  // Piqué : il plonge en biais, le talon devant, et rebondit sur ce qu'il touche.
  dair: move('dair', 42, [hp(10, 30, zone(12, 8, 22), 9, 300, 30, 62)], { air: true, landLag: 14, vel: { s: 10, e: 30, vx: 5.5, vy: 12 }, bounceOnHit: -9.5 }),
  // Shuriken suspendu : il file, ralentit, puis reste à tourner sur place (un seul à la fois).
  nspecial: move('nspecial', 34, [], { proj: { at: 12, x: 30, y: 46, vx: 15, drag: 0.9, r: 16, life: 105, dmg: 2, ang: 75, bkb: 26, kbg: 10, kind: 'shuriken', pierce: true, rehit: 11, uniq: true, spin: 0.6,
    fin: { dmg: 4, ang: 60, bkb: 48, kbg: 60 } }, cool: 90 }),                                  // une seconde et demie avant de pouvoir en relancer un
  // Fil tendu : un kunai au bout d'un fil. S'il touche, Yoru est tiré jusqu'à sa cible et frappe. Hors du terrain, face au rebord, le kunai s'y plante et le fil le ramène.
  sspecial: move('sspecial', 44, [], { proj: { at: 14, x: 30, y: 44, vx: 17, r: 11, life: 16, dmg: 4, ang: 80, bkb: 34, kbg: 6, kind: 'kunai', zip: 'zipKick' }, turn: true, hook: { at: 14, to: 28, reach: 255, wait: 5, pull: 21, kind: 'wire' } }),
  zipKick: move('zipKick', 30, [hp(4, 8, zone(32, 38, 30), 8, 46, 52, 86)]),
  // Envol de fumée : il disparaît et reparaît où pointe le stick.
  uspecial: move('uspecial', 44, [], { aim: { at: 10, speed: 22, dur: 9 }, intang: [8, 20], hidden: [10, 18], fxAt: [[10, 'puff'], [19, 'puff']], helpless: true, ledgeFrom: 18, once: 'up' }),
  // Camouflage : presque invisible quelques secondes ; le premier coup porté depuis l'ombre frappe plus fort, et le dévoile.
  dspecial: move('dspecial', 34, [], { cloak: { at: 16, dur: 270 } }),
}));

// ---------- Tibur : pirate (modèle « Ultimate Animated Character Pack », Quaternius, CC0) ----------
defChar('tibur', {
  name: 'Tibur', title: 'Le flibustier', desc: 'Sabre d\'abordage et jambe de bois : bonne allonge, coups francs. Tromblon : une décharge en cône, terrible de près, dont le recul le repousse. Ancre : il la fait tournoyer et l\'abat loin devant — elle plante dans le sol qui s\'y trouve, frappe en l\'air sur son passage, et hors du terrain s\'accroche au rebord pour le haler. Coup de canon : la poudre explose sous ses pieds et l\'envoie en l\'air. Poudrière : un baril à mèche incassable, qui saute au bout de deux secondes ou dès qu\'un adversaire le touche — un seul à la fois.',
  trait: 'Poudre', ownKit: true,
  weight: 104, walk: 5.6, initDash: 10.6, run: 10.2, dashLen: 12, traction: 0.64,
  air: 5.2, airAdd: 0.38, airFric: 0.06, grav: 0.56, fall: 9.6, jump: 13.0, shorthop: 8.8, djump: 12.4,
  h: 88, w: 42, range: 78,
  sk: { hip: [0, 31], sh: [2, 56], headR: 19, headD: 19, armU: 14, armL: 14, legU: 15, legL: 15, th: 11, blade: 44 },
  look: { kind: 'pirate', pose: 'blade', main: '#27457a', dark: '#6a4426', accent: '#c0392b', skin: '#d9a27a', hair: '#e2b23a',
    alt: { main: '#8c2f2f', dark: '#3b2a1a', accent: '#1f2937', skin: '#d9a27a', hair: '#e5e7eb' } },
}, Object.assign(common('wpn', 'foot', 70, 15, 7, 7, { py: 42 }), {
  // Taille, puis revers.
  jab: move('jab', 18, [hp(4, 5, thrust('wpn', 0, 16, 62, 14, { py: 44 }), 4, 361, 26, 16, { hl: 0.7 })], { next: 'jab2', nextFrom: 8 }),
  jab2: move('jab2', 30, [hp(5, 8, arc('wpn', 40, -20, 70, 16, { py: 44 }), 6.5, 361, 55, 84)]),
  ftilt: move('ftilt', 30, [hp(7, 10, arc('wpn', 60, -20, 76, 17, { px: 6, py: 44 }), 10, 361, 38, 92)]),
  utilt: move('utilt', 28, [hp(6, 11, arc('wpn', 20, 150, 72, 17, { px: 2, py: 48 }), 8.5, 90, 38, 80)]),
  // Pique aux chevilles.
  dtilt: move('dtilt', 24, [hp(6, 8, thrust('wpn', -4, 18, 74, 13, { py: 12 }), 7.5, 70, 38, 58)], { pose: 'crouch' }),
  // Fente d'abordage.
  dash: move('dash', 38, [hp(7, 13, thrust('wpn', 0, 22, 80, 16, { py: 40 }), 10, 58, 64, 54)], { vel: { s: 1, e: 14, vx: 9.5 } }),
  // Grand coup de sabre, de haut en bas.
  fsmash: move('fsmash', 50, [hp(15, 18, arc('wpn', 105, -15, 82, 22, { px: 10, py: 40 }), 17.5, 361, 36, 104)], { charge: 6, vel: { s: 10, e: 14, vx: 3.5 } }),
  usmash: move('usmash', 46, [hp(10, 15, arc('wpn', 10, 165, 78, 21, { px: 2, py: 48 }), 15.5, 86, 36, 98)], { charge: 5 }),
  // Moulinet : devant, puis derrière.
  dsmash: move('dsmash', 48, [
    hp(9, 11, thrust('wpn', 0, 20, 78, 18, { py: 18 }), 14, 28, 38, 92),
    hp(15, 17, thrust('wpn', 180, 20, 78, 18, { py: 18 }), 14, 28, 38, 92, { dir: 'back', g: 1 })], { charge: 4 }),
  nair: move('nair', 40, [
    hp(4, 8, zone(0, 44, 42), 9, 361, 32, 88, { dir: 'away' }),
    hp(9, 22, zone(0, 44, 34), 5.5, 361, 22, 60, { dir: 'away' })], { air: true, landLag: 8, ac: [3, 30] }),
  fair: move('fair', 36, [hp(8, 11, arc('wpn', 85, -45, 76, 19, { px: 6, py: 46 }), 11, 50, 32, 96)], { air: true, landLag: 10, ac: [3, 28] }),
  bair: move('bair', 34, [hp(7, 9, thrust('wpn', 180, 18, 78, 19, { py: 42 }), 12.5, 28, 32, 100, { dir: 'back' })], { air: true, landLag: 10, ac: [3, 26] }),
  uair: move('uair', 30, [hp(6, 10, arc('wpn', 20, 160, 72, 18, { px: 2, py: 50 }), 9.5, 86, 28, 90)], { air: true, landLag: 8, ac: [3, 22] }),
  // Pointe en bas : le sabre planté sous lui.
  dair: move('dair', 42, [hp(11, 14, thrust('wpn', -88, 16, 70, 17, { py: 36 }), 12, 270, 26, 80), hp(15, 22, thrust('wpn', -88, 16, 64, 15, { py: 36 }), 7.5, 62, 32, 60)], { air: true, landLag: 15, ac: [4, 34] }),
  // Tromblon : une décharge en cône. Terrible à bout portant, faible au bout ; le recul le repousse.
  nspecial: move('nspecial', 46, [hp(14, 16, zone(48, 48, 30, { nofx: 1 }), 13, 42, 66, 92), hp(14, 17, zone(116, 50, 32, { nofx: 1 }), 6.5, 45, 40, 48)], { vel: { s: 14, e: 20, vx: -5.5 }, blastFx: [14, 19, 34, 48], fxAt: [[14, 'shot']], turn: true }),
  // Ancre : il la fait tournoyer au bout de sa chaîne et l'abat loin devant. Au sol, elle plante sa cible dans le terrain ; en l'air, elle la rabat.
  // Pendant sa course en cloche, elle frappe aussi qui se trouve en l'air sur son chemin. Hors du terrain, face au rebord, elle s'y accroche et le hale.
  // En l'air elle rabat en biais, vers le large plus que vers le bas, et sans grande force : elle gêne un retour, elle ne le condamne pas.
  sspecial: move('sspecial', 62, [
    hp(17, 18, zone(60, 104, 25, { nofx: 1 }), 10, 62, 50, 62, { airOnly: true }),
    hp(19, 20, zone(92, 110, 25, { nofx: 1 }), 10, 310, 34, 52, { airOnly: true }),
    hp(21, 22, zone(120, 86, 25, { nofx: 1 }), 10, 310, 34, 52, { airOnly: true }),
    hp(23, 23, zone(146, 44, 25, { nofx: 1 }), 12, 295, 34, 54, { airOnly: true }),
    hp(24, 27, zone(160, 16, 32, { nofx: 1 }), 14, 295, 34, 56, { bury: true }),
    hp(24, 26, zone(96, 36, 22, { nofx: 1 }), 8, 60, 44, 50)], { anchor: [14, 24, 34, 160], turn: true, hook: { at: 14, to: 24, reach: 215, wait: 7, pull: 17, kind: 'anchor' } }),
  // Coup de canon : la poudre explose sous ses pieds et l'envoie en l'air.
  uspecial: move('uspecial', 48, [hp(6, 9, zone(0, -4, 40, { magic: 1 }), 9, 66, 62, 58)],
    { vel: [{ s: 6, e: 6, vy: -17 }, { s: 7, e: 40, drift: 4.6 }], jetFx: [5, 13], fxAt: [[6, 'boost']], helpless: true, ledgeFrom: 12, once: 'up' }),
  // Poudrière : un baril à mèche posé devant lui. Il saute au bout de deux secondes, ou dès qu'un adversaire le touche ; rien ne l'entame avant (ni coup, ni projectile).
  // Un seul à la fois : tant que le baril n'a pas sauté, il ne peut pas en poser un autre.
  dspecial: move('dspecial', 40, [], { proj: { at: 16, x: 30, y: 34, vx: 3.2, vy: -4, grav: 0.5, stick: true, arm: 9999, r: 17, life: 120, dmg: 0, ang: 0, bkb: 0, kbg: 0, kind: 'keg', uniq: true, fuse: true, solid: true, touch: 8,
    burst: { kind: 'blast', r: 72, dmg: 15, ang: 72, bkb: 60, kbg: 84, life: 7, lift: 22 } }, single: true }),
}));

// ---------- Ortie : sorcière (modèle « Ultimate Animated Character Pack », Quaternius, CC0) ----------
defChar('ortie', {
  name: 'Ortie', title: 'La sorcière des marais', desc: 'Légère, flottante, longue allonge au bâton. Maléfice du crapaud : un nuage d\'étincelles qui raccourcit les sauts de qui le respire, cinq secondes durant. Bulle : lente et grosse, elle enferme sa cible et l\'emporte vers le haut (une seule à la fois, jusqu\'à ce qu\'elle éclate). Balai : elle vole librement, le stick dirige. Chaudron : posé au sol, il crache un bouillon brûlant à intervalles réguliers.',
  trait: 'Maléfices', blunt: true, ownKit: true,
  weight: 85, walk: 5.6, initDash: 9.8, run: 9.6, dashLen: 11, traction: 0.52,
  air: 5.6, airAdd: 0.36, airFric: 0.06, grav: 0.42, fall: 8.0, jump: 12.6, shorthop: 8.6, djump: 12.8,
  h: 84, w: 36, range: 84, zoner: 1,
  sk: { hip: [0, 30], sh: [2, 53], headR: 17, headD: 17, armU: 13, armL: 13, legU: 15, legL: 15, th: 9, blade: 50 },
  look: { kind: 'witch', pose: 'mage', main: '#3d3560', dark: '#2f2848', accent: '#e07a1f', skin: '#8fc46a', hair: '#ecebf2',
    alt: { main: '#7a2340', dark: '#3d1020', accent: '#fde047', skin: '#e9c9a8', hair: '#1c1c22' } },
}, Object.assign(common('wpn', 'wpn', 72, 15, 7, 7, { py: 40 }), {
  // Petit coup du bout du bâton, puis une claque.
  jab: move('jab', 18, [hp(4, 5, thrust('wpn', 0, 16, 64, 13, { py: 42 }), 3, 361, 26, 16, { hl: 0.7 })], { next: 'jab2', nextFrom: 8 }),
  jab2: move('jab2', 30, [hp(5, 8, arc('wpn', 40, -20, 72, 15, { py: 42 }), 5.5, 361, 54, 82)]),
  ftilt: move('ftilt', 30, [hp(7, 10, arc('wpn', 50, -25, 80, 16, { px: 6, py: 42 }), 8.5, 361, 36, 90)]),
  utilt: move('utilt', 28, [hp(6, 11, arc('wpn', 30, 150, 74, 16, { px: 2, py: 46 }), 7, 92, 36, 80)]),
  // Croche-pied au bâton.
  dtilt: move('dtilt', 24, [hp(6, 8, thrust('wpn', -4, 18, 78, 12, { py: 10 }), 6.5, 76, 36, 56)], { pose: 'crouch' }),
  // Un petit vol plané, bâton en avant.
  dash: move('dash', 36, [hp(6, 14, zone(30, 36, 24), 8.5, 60, 60, 52)], { vel: { s: 1, e: 14, vx: 10 } }),
  fsmash: move('fsmash', 48, [hp(15, 18, arc('wpn', 100, -15, 86, 21, { px: 10, py: 38 }), 16.5, 361, 38, 101)], { charge: 6 }),
  // Le bâton levé, une gerbe d'étincelles au bout.
  usmash: move('usmash', 46, [hp(10, 15, arc('wpn', 30, 150, 80, 22, { px: 2, py: 46, magic: 1 }), 14.5, 88, 38, 102)], { charge: 5 }),
  dsmash: move('dsmash', 46, [
    hp(9, 11, thrust('wpn', 0, 20, 82, 17, { py: 16 }), 12.5, 30, 36, 90),
    hp(15, 17, thrust('wpn', 180, 20, 82, 17, { py: 16 }), 12.5, 30, 36, 90, { dir: 'back', g: 1 })], { charge: 4 }),
  nair: move('nair', 40, [
    hp(4, 8, zone(0, 42, 44), 8.5, 361, 30, 86, { dir: 'away' }),
    hp(9, 24, zone(0, 42, 36), 5, 361, 20, 58, { dir: 'away' })], { air: true, landLag: 8, ac: [3, 30] }),
  fair: move('fair', 36, [hp(8, 11, arc('wpn', 80, -40, 80, 18, { px: 6, py: 44 }), 10.5, 52, 32, 96)], { air: true, landLag: 10, ac: [3, 28] }),
  bair: move('bair', 34, [hp(7, 9, thrust('wpn', 180, 18, 82, 18, { py: 40 }), 11, 26, 32, 102, { dir: 'back' })], { air: true, landLag: 10, ac: [3, 26] }),
  uair: move('uair', 30, [hp(6, 10, arc('wpn', 30, 150, 76, 17, { px: 2, py: 48 }), 8, 86, 26, 90)], { air: true, landLag: 8, ac: [3, 22] }),
  // Le bâton planté sous elle.
  dair: move('dair', 42, [hp(12, 15, thrust('wpn', -88, 16, 72, 16, { py: 34 }), 10, 275, 24, 78), hp(16, 22, thrust('wpn', -88, 16, 66, 14, { py: 34 }), 6.5, 64, 30, 58)], { air: true, landLag: 14, ac: [4, 34] }),
  // Maléfice du crapaud : un nuage d'étincelles. Qui le respire saute court pendant cinq secondes.
  nspecial: move('nspecial', 40, [hp(12, 18, zone(62, 46, 34, { magic: 1 }), 4, 70, 30, 20, { hex: 300 }), hp(13, 19, zone(112, 48, 28, { magic: 1 }), 3, 70, 26, 16, { hex: 300 })], { turn: true }),
  // Bulle : lente et grosse. Elle enferme sa cible et l'emporte vers le haut ; se débattre la crève plus vite.
  sspecial: move('sspecial', 44, [], { proj: { at: 16, x: 38, y: 48, vx: 3.6, vy: -0.4, r: 24, life: 110, dmg: 5, ang: 90, bkb: 0, kbg: 0, kind: 'bubble', bubble: 70, uniq: true }, turn: true, single: true }),
  // Balai : elle enfourche son bâton et vole librement, le stick dirige.
  uspecial: move('uspecial', 64, [hp(10, 54, zone(14, 30, 24), 5, 50, 40, 50)], { fly: { s: 8, e: 54, speed: 8.2, acc: 0.8 }, helpless: true, ledgeFrom: 14, once: 'up' }),
  // Chaudron : posé au sol devant elle, il crache un bouillon brûlant à intervalles réguliers (un seul à la fois).
  dspecial: move('dspecial', 44, [], { proj: { at: 18, x: 40, y: 4, ground: true, vx: 0, r: 20, life: 400, dmg: 0, ang: 0, bkb: 0, kbg: 0, kind: 'cauldron', arm: 9999, uniq: true,
    pulse: { every: 48, burst: { kind: 'pillar', r: 32, dmg: 7, ang: 86, bkb: 58, kbg: 46, life: 8, lift: 36 } } } }),
}));

// ---------- CARACTÈRES : qui ils sont, ce qu'ils disent, comment ils réagissent ----------
// onKo / onHit : humeur après avoir mis un KO / après un gros coup reçu ; fear : pourcentage à partir duquel le personnage s'inquiète (0 = jamais).
const PERSO = {
  kael: { bio: 'Duelliste vantard et théâtral. Persuadé d\'être le héros de l\'histoire — et un peu mauvais perdant.',
    intro: ['En garde ! Et tâche de durer.', 'Regarde bien, c\'est gratuit.'], ko: ['Touché.', 'Suivant !', 'Trop facile.'], ouch: ['Hé ! Ma cape !', 'Coup de chance.'], taunt: ['Admire le style.'],
    win: 'Un duel honorable. Surtout pour moi.', onKo: 'smug', onHit: 'angry', fear: 150 },
  tonk: { bio: 'Chevalier tout rond, doux et gourmand. Déteste se battre, s\'excuse à chaque coup… et tape très fort.',
    intro: ['Pardon d\'avance.', 'On fait doucement, hein ?'], ko: ['Oh ! Désolé !', 'Ça va, là-bas ?', 'Pardon, pardon.'], ouch: ['Aïe aïe aïe.', 'Mon armure !'], taunt: ['J\'ai un petit creux.'],
    win: 'C\'est fini ? On mange quoi ?', onKo: 'worried', onHit: 'worried', fear: 130 },
  vif: { bio: 'Voleuse d\'outre-tombe, pressée et insolente. Ne tient pas en place, finit tes phrases et déteste attendre.',
    intro: ['Trop lent. Déjà.', 'On y va, on y va !'], ko: ['T\'as cligné ?', 'Raté.', 'Allez, plus vite !'], ouch: ['Même pas mal.', 'Pff.'], taunt: ['Je m\'ennuie.'],
    win: 'C\'était l\'échauffement, non ?', onKo: 'smug', onHit: 'angry', fear: 0 },
  nova: { bio: 'Mannequin d\'observatoire devenu astronome. Hautaine, distraite, elle parle davantage aux étoiles qu\'aux gens.',
    intro: ['Voyons… où en étais-je ?', 'Faisons vite, j\'ai une comète à 21 h.'], ko: ['Conforme à mes calculs.', 'Prévisible.', 'Notez bien.'], ouch: ['Quelle impolitesse !', 'Mon anneau !'], taunt: ['Fascinant. Vraiment.'],
    win: 'Les étoiles l\'avaient prédit. Moi aussi.', onKo: 'smug', onHit: 'angry', fear: 120 },
  braise: { bio: 'Mannequin de frappe qui a fini par rendre les coups. Fonce d\'abord, réfléchit après. Rancunière deux minutes, loyale pour la vie.',
    intro: ['Ça va chauffer !', 'Viens, j\'te mords pas. Enfin si.'], ko: ['Et BOUM !', 'Cramé !', 'Qui d\'autre ?'], ouch: ['Tu vas le regretter !', 'Grrr !'], taunt: ['C\'est tout ce que t\'as ?'],
    win: 'Encore ! J\'suis à peine chaude !', onKo: 'happy', onHit: 'angry', fear: 0, rage: 90 },
  plume: { bio: 'Oiseau coquet et très fier. Soigne ses plumes entre deux coups et se vexe pour un rien.',
    intro: ['Cot. Admire.', 'Ne froisse pas mes plumes.'], ko: ['Naturellement.', 'Pfff. Vulgaire.', 'Cot cot.'], ouch: ['Mes plumes !', 'Malotru !'], taunt: ['Je sais, je suis superbe.'],
    win: 'Évidemment. Et sans une plume de travers.', onKo: 'smug', onHit: 'angry', fear: 100 },
  brak: { bio: 'Singe farceur et rigolard. Tout est un jeu, surtout quand il gagne. Ferait n\'importe quoi pour une banane.',
    intro: ['Hi hi ! On joue ?', 'Ouh ouh ! Chat !'], ko: ['Ouh ouh ah ah !', 'Hi hi hi !', 'Encore, encore !'], ouch: ['Ouille !', 'Hé, pas juste !'], taunt: ['Nananère !'],
    win: 'Banane pour Bako ! Hi hi !', onKo: 'happy', onHit: 'worried', fear: 140 },
  mio: { bio: 'Petit squelette médium, une bougie sur le crâne. S\'excuse tout le temps, a peur des esprits qu\'elle invoque… mais ne lâche jamais.',
    intro: ['Je… je vais faire de mon mieux.', 'Ils disent que ça ira. Je crois.'], ko: ['Pardon ! …Enfin, non.', 'J\'ai réussi ?', 'Oh !'], ouch: ['Aïe…', 'Pas si fort !'], taunt: ['Euh… bouh ?'],
    win: 'Les esprits disent que j\'ai bien joué.', onKo: 'happy', onHit: 'worried', fear: 70 },
  garok: { bio: 'Gorille cuirassé, calme et buté. Parle peu, cogne juste. Lourd, mais étonnamment vif dès qu\'il se met à sautiller.',
    intro: ['Hmf. Approche.', 'Garok attend.'], ko: ['Hmf.', 'Suivant.', 'Trop léger.'], ouch: ['Grrrh.', 'Rayé mon armure.'], taunt: ['Garok fort.'],
    win: 'Garok debout. Toi, non.', onKo: 'smug', onHit: 'angry', fear: 0 },
  tic: { bio: 'Sentinelle du désert, polie et très littérale. Obsédée par l\'heure, ne comprend pas les blagues et le dit.',
    intro: ['Bip. Début du combat : à l\'heure.', 'Analyse : adversaire en retard.'], ko: ['Retard : éliminé.', 'Tic. Tac. Fini.', 'Erreur corrigée.'], ouch: ['Choc non prévu.', 'Bip ?!'], taunt: ['Ceci est une moquerie.'],
    win: 'Durée du combat : acceptable.', onKo: 'smug', onHit: 'worried', fear: 0 },
  rotin: { bio: 'Pantin d\'entraînement qui en a eu assez de servir de cible. Souriant, increvable, il rend chaque coup reçu depuis des années.',
    intro: ['À mon tour de frapper !', 'Séance d\'entraînement. La tienne.'], ko: ['Et un de rendu !', 'Leçon terminée.', 'Même pas mal.'], ouch: ['J\'ai l\'habitude.', 'Ouf, la paille !'], taunt: ['Tape donc, pour voir !'],
    win: 'Des années à encaisser. Ça forme.', onKo: 'happy', onHit: 'happy', fear: 0 },
  osgar: { bio: 'Vieux soldat mort depuis trois siècles et toujours de garde. Bourru, ponctuel, il attend une relève qui ne viendra pas.',
    intro: ['Halte. Qui va là ?', 'Trois cents ans de garde. Pas une sieste.'], ko: ['Rompez.', 'Au suivant.', 'Consigné.'], ouch: ['Mes côtes ! Enfin… ma côte.', 'J\'ai connu pire. En 1312.'], taunt: ['De mon temps, on tapait plus fort.'],
    win: 'Poste tenu. Rien à signaler.', onKo: 'smug', onHit: 'angry', fear: 0 },
  morvane: { bio: 'Nécromancien distrait, mort par inadvertance en répétant un sort. Poli, lugubre, il collectionne les malédictions comme d\'autres les timbres.',
    intro: ['Ne bougez pas, c\'est pour ma collection.', 'Quel joli squelette vous avez là-dessous.'], ko: ['À bientôt, forcément.', 'Reposez en paix. Ou pas.', 'Noté dans le grimoire.'], ouch: ['Mon chapeau !', 'Aïe. Façon de parler.'], taunt: ['Je vous réserve une petite malédiction.'],
    win: 'Rien de personnel. C\'est le métier.', onKo: 'smug', onHit: 'worried', fear: 110 },
  zig: { bio: 'Diablotin évadé d\'un donjon, teigneux et mauvais joueur. Mord tout ce qui passe et jure que ce n\'est pas lui.',
    intro: ['Hé hé hé. À table !', 'T\'as l\'air appétissant.'], ko: ['Miam.', 'Hé hé hé !', 'Encore un !'], ouch: ['Hé ! Pas les cornes !', 'Je vais te mordre !'], taunt: ['Même pas cap !'],
    win: 'C\'est pas moi, c\'est la massue.', onKo: 'happy', onHit: 'angry', fear: 0, rage: 80 },
  groik: { bio: 'Puglin grognon tiré de son terrier. Ne pense qu\'à creuser, manger et qu\'on lui fiche la paix. Très rancunier pour sa taille.',
    intro: ['Grouik. Dégage de mon trou.', 'Mmh ? C\'est l\'heure de manger ?'], ko: ['Grouik !', 'Bon débarras.', 'Et reviens pas.'], ouch: ['Groïk !', 'Mon groin !'], taunt: ['Snrrrk.'],
    win: 'Grouik. Je retourne dormir.', onKo: 'smug', onHit: 'angry', fear: 140 },
  sylve: { bio: 'Chasseuse des hautes futaies. Patiente, moqueuse, incapable de rater une cible — ou de l\'admettre quand ça arrive.',
    intro: ['Ne bouge pas, ça ira plus vite.', 'Tu fais une belle cible.'], ko: ['En plein dans le mille.', 'Suivant.', 'Trop lent.'], ouch: ['Hé, mon arc !', 'Tu vas le regretter.'], taunt: ['Je vise où je veux.'],
    win: 'Jamais une flèche de trop.', onKo: 'smug', onHit: 'angry', fear: 110 },
  brom: { bio: 'Bûcheron du Nord devenu bagarreur de taverne. Rit fort, tape fort, et se bat mieux une chope à la main.',
    intro: ['Ha ! Enfin de la bagarre !', 'Tiens ma chope. Non, attends, je la garde.'], ko: ['HA HA !', 'À la tienne !', 'Du petit bois.'], ouch: ['Ça chatouille !', 'Encore ! Ça me réveille.'], taunt: ['Santé !'],
    win: 'Tournée générale !', onKo: 'happy', onHit: 'angry', fear: 0 },
  yoru: { bio: 'Ninja sans clan, payé à la mission. Ne dit presque rien, s\'excuse quand il gagne et disparaît avant qu\'on réponde.',
    intro: ['…', 'Tu ne me verras pas venir.'], ko: ['Pardon.', 'C\'est fait.', 'Sans rancune.'], ouch: ['Tss.', 'Bien vu.'], taunt: ['Où suis-je ?'],
    win: 'Mission accomplie. Pardon pour le dérangement.', onKo: 'smug', onHit: 'angry', fear: 0 },
  tibur: { bio: 'Flibustier à la jambe de bois, capitaine d\'un navire qu\'il a perdu aux cartes. Fort en gueule, généreux, sent la poudre.',
    intro: ['À l\'abordage !', 'Tu sens la terre ferme, toi.'], ko: ['Par-dessus bord !', 'Aux requins !', 'Et un de moins !'], ouch: ['Mille sabords !', 'Ma bonne jambe !'], taunt: ['Qui a pris mon rhum ?'],
    win: 'Hissez les couleurs — et servez à boire !', onKo: 'happy', onHit: 'angry', fear: 0 },
  ortie: { bio: 'Sorcière des marais, herboriste le jour. Ricane pour un rien, collectionne les crapauds et jure que ce sont d\'anciens clients.',
    intro: ['Hi hi hi… un nouveau crapaud ?', 'Approche, j\'ai du bouillon.'], ko: ['Coâ !', 'Hi hi hi !', 'Au bocal !'], ouch: ['Mon chapeau !', 'Malappris !'], taunt: ['Ça mijote, ça mijote…'],
    win: 'Encore un pour la mare. Hi hi hi !', onKo: 'happy', onHit: 'angry', fear: 0 },
  rivet: { bio: 'Mécha de chantier reconverti. Parle peu, par bips ; prend tout au pied de la lettre et déteste qu\'on raye sa peinture.',
    intro: ['Bip. Cible acquise.', 'Chantier ouvert.'], ko: ['Démolition terminée.', 'Bip bip.', 'Obstacle retiré.'], ouch: ['Alerte : carrosserie.', 'Bip ?!'], taunt: ['Niveau d\'huile : parfait.'],
    win: 'Chantier livré dans les délais.', onKo: 'proud', onHit: 'angry', fear: 0 },
  senn: { bio: 'Vieux maître d\'un monastère de montagne. Patient, pince-sans-rire, ne frappe jamais deux fois quand une suffit.',
    intro: ['Respire. Ensuite, tombe.', 'Montre-moi ce que tu sais.'], ko: ['Leçon terminée.', 'Tu penses trop.', 'Encore un effort.'], ouch: ['Pas mal, petit.', 'Tiens donc.'], taunt: ['Le thé refroidit.'],
    win: 'Reviens quand tu sauras tomber.', onKo: 'smug', onHit: 'smug', fear: 0 },
  aldric: { bio: 'Chevalier errant, sa pierre à aiguiser toujours à la ceinture. Parle peu, soigne son tranchant, tient ses serments.',
    intro: ['Ma lame est prête. Et toi ?', 'En garde, et sans rancune.'], ko: ['Bien tranché.', 'Le fil était bon.', 'Serment tenu.'], ouch: ['Ma garde…', 'Bien frappé.'], taunt: ['Un coup de pierre, et on reprend.'],
    win: 'Une lame bien tenue ne faillit pas.', onKo: 'smug', onHit: 'angry', fear: 20 },
  mirel: { bio: 'Runiste distraite, le nez dans son grimoire. Préfère déplacer le problème que l\'affronter — au sens propre.',
    intro: ['Attends, je finis ma page.', 'Reste où tu es. Enfin… pour l\'instant.'], ko: ['Changement de place !', 'C\'était écrit.', 'Page suivante.'], ouch: ['Mon marque-page !', 'Ce n\'était pas dans le livre.'], taunt: ['Tu étais là ? Plus maintenant.'],
    win: 'Tout était écrit page douze.', onKo: 'happy', onHit: 'worried', fear: 100 },
};
for (const id of CHAR_IDS) CHARS[id].perso = PERSO[id];

// ---------- TERRAINS (sans aléas, formats « compétitifs ») ----------
// y = 0 : sol principal. y négatif = vers le haut.
function stage(id, name, half, plats, look) {
  return {
    id, name, main: { x1: -half, x2: half, depth: 150, lip: 26, ins: half * 0.82 }, plats,
    blast: { l: -half - 720, r: half + 720, t: -960, b: 640 },
    spawn: [-half * 0.45, half * 0.45, -half * 0.15, half * 0.15], look,
  };
}
const STAGES = {};
const STAGE_IDS = [];
[
  stage('socle', 'Le Socle', 440, [], { sky: ['#0b1026', '#27306b', '#f59e8b'], rock: '#4b5563', top: '#a7f3d0', deco: 'peaks' }),
  stage('paliers', 'Trois Paliers', 400, [
    { x1: -260, x2: -100, y: -130 }, { x1: 100, x2: 260, y: -130 }, { x1: -85, x2: 85, y: -255 },
  ], { sky: ['#03111f', '#0e4a66', '#8be0d4'], rock: '#374151', top: '#fcd34d', deco: 'crystals' }),
  stage('jumelles', 'Les Jumelles', 420, [
    { x1: -300, x2: -110, y: -140 }, { x1: 110, x2: 300, y: -140 },
  ], { sky: ['#1a0b2e', '#5b2a6e', '#f9a8d4'], rock: '#44403c', top: '#c4b5fd', deco: 'moons' }),
  stage('navette', 'La Navette', 430, [
    { x1: -90, x2: 90, y: -150, moveRange: 210, moveSpeed: 0.0105 },
  ], { sky: ['#020617', '#1e3a5f', '#fbbf24'], rock: '#3f3f46', top: '#93c5fd', deco: 'stars' }),
  stage('balcon', 'Le Balcon', 410, [
    { x1: -115, x2: 115, y: -150 },
  ], { sky: ['#0c1a12', '#1f5c45', '#fde68a'], rock: '#3b3a36', top: '#86efac', deco: 'forest' }),
].forEach(s => { STAGES[s.id] = s; STAGE_IDS.push(s.id); });
