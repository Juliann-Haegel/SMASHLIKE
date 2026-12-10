'use strict';
// ============================================================
//  ÉCLATS — animation et dessin des combattants
//  Squelette articulé (cinématique inverse), poses par état, et membres
//  d'attaque pilotés par les mêmes trajectoires que les zones de frappe.
//  Chaque coup suit trois temps : élan (le corps se ramasse à l'opposé),
//  frappe (fente, torsion du buste, contre-balancier) et retour en garde.
//  Repère des poses : x vers l'avant, y vers le haut, origine aux pieds.
// ============================================================
const OUTLINE = '#10121a', INK = '#141821', LEATHER = '#6d4c33', STEEL = '#d5dde9', CLOTH = '#efe7d6';
const easeIO = k => (k <= 0 ? 0 : k >= 1 ? 1 : k * k * (3 - 2 * k));
const easeOut = k => (k <= 0 ? 0 : k >= 1 ? 1 : 1 - (1 - k) * (1 - k));
const easeIn = k => (k <= 0 ? 0 : k >= 1 ? 1 : k * k);
const lerp2 = (a, b, k) => ({ x: a.x + (b.x - a.x) * k, y: a.y + (b.y - a.y) * k });

// éclaircit (k > 0) ou assombrit (k < 0) une couleur #rrggbb
const SHADES = {};
function shade(col, k) {
  if (!k || col[0] !== '#' || col.length !== 7) return col;
  const key = col + (k * 100 | 0); if (SHADES[key]) return SHADES[key];
  const n = parseInt(col.slice(1), 16), t = k > 0 ? 255 : 0, a = Math.min(1, Math.abs(k));
  const r = Math.round((n >> 16) + (t - (n >> 16)) * a), g = Math.round(((n >> 8) & 255) + (t - ((n >> 8) & 255)) * a), b = Math.round((n & 255) + (t - (n & 255)) * a);
  return (SHADES[key] = `rgb(${r},${g},${b})`);
}

function ik2(R, T, l1, l2, bend, stretch) {
  let dx = T.x - R.x, dy = T.y - R.y, d = Math.hypot(dx, dy) || 0.001;
  const ux = dx / d, uy = dy / d;
  if (stretch && d > l1 + l2 - 0.5) { const s = Math.min(stretch, d / (l1 + l2 - 0.5)); l1 *= s; l2 *= s; }  // étirement « smear » des coups rapides
  const max = l1 + l2 - 0.5, min = Math.abs(l1 - l2) + 0.5;
  d = clamp(d, min, max);
  const e = { x: R.x + ux * d, y: R.y + uy * d };
  const a = (l1 * l1 - l2 * l2 + d * d) / (2 * d), hh = Math.sqrt(Math.max(0, l1 * l1 - a * a));
  return { j: { x: R.x + ux * a - uy * hh * bend, y: R.y + uy * a + ux * hh * bend }, e };
}

// État de rendu propre à chaque combattant : inertie des capes, écharpes, cheveux et plumes.
const RS = new WeakMap();
function rstate(f, fr, live) {
  let r = RS.get(f);
  if (!r) { r = { fr: fr - 1, px: f.x, py: f.y, face: f.facing, dx: -0.22, dy: -1, vdx: 0, vdy: 0, sp: 0 }; RS.set(f, r); }
  if (live && fr !== r.fr) {
    r.fr = fr;
    const vx = clamp(f.x - r.px, -28, 28) * f.facing, vy = clamp(r.py - f.y, -28, 28);
    r.px = f.x; r.py = f.y;
    if (f.facing !== r.face) { r.face = f.facing; r.dx = -r.dx; r.vdx = -r.vdx; }
    const tx = -0.22 - vx * 0.17, ty = -1 - vy * 0.12;
    r.vdx = (r.vdx + (tx - r.dx) * 0.2) * 0.76; r.vdy = (r.vdy + (ty - r.dy) * 0.2) * 0.76;
    r.dx += r.vdx; r.dy += r.vdy; r.sp += (Math.hypot(vx, vy) - r.sp) * 0.3;
    r.idle = f.state === 'ground' && f.gm === 'stand' && Math.abs(f.vx) < 0.4 ? (r.idle || 0) + 1 : 0;
  }
  return r;
}

function computePose(f, fr) {
  const ch = f.ch, sk = ch.sk, h = ch.h, w = ch.w, S = f.state, t = f.t, H = sk.hip[1], T = sk.sh[1] - H;
  const leg = sk.legU + sk.legL, kind = ch.look.pose || ch.look.kind;
  const P = {
    hx: 0, hy: H, lean: 0.06, rot: 0, sx: 1, sy: 1, ox: 0, oy: 0, twist: 0.3, head: 0, face: 'idle', drive: 0, glow: 0, st: {},
    hF: { x: w * 0.42, y: H + T * 0.3 }, hB: { x: -w * 0.3, y: H + T * 0.25 },
    fF: { x: w * 0.3, y: 0 }, fB: { x: -w * 0.28, y: 0 }, wA: 62 * D2R, wTip: null, trails: [], magic: 0,
  };
  const vyT = (f.vy || 0) + (f.lvy || 0), br = Math.sin(fr * 0.07 + f.id * 2), hop = Math.abs(Math.sin(fr * 0.17 + f.id));
  const U = { fr };
  // garde propre à chaque personnage (live : respiration et petits sautillements)
  U.stance = live => {
    const b = live ? br : 0, hp = live ? hop : 0.3;
    switch (kind) {
      case 'blade':
        P.hy = H * 0.95 + b * 1.1; P.lean = 0.1; P.twist = 0.45; P.fF = { x: w * 0.46, y: 0 }; P.fB = { x: -w * 0.4, y: 0 };
        P.hF = { x: w * 0.52, y: P.hy + T * 0.42 + b }; P.hB = { x: -w * 0.3, y: P.hy + T * 0.36 + b }; P.wA = (34 + b * 2.5) * D2R; break;
      case 'brute':
        P.hy = H * 0.93 + b * 1.6; P.lean = 0.2; P.twist = 0.35; P.fF = { x: w * 0.42, y: 0 }; P.fB = { x: -w * 0.4, y: 0 };
        P.hF = { x: w * 0.6, y: P.hy + T * 0.24 + b * 1.6 }; P.hB = { x: -w * 0.02, y: P.hy + T * 0.16 + b * 1.6 }; P.head = -0.05;
        break;
      case 'scarf':
        P.hy = H * 0.84 + hp * 3.5; P.lean = 0.24; P.twist = 0.5; P.fF = { x: w * 0.52, y: 0 }; P.fB = { x: -w * 0.5, y: 0 };
        P.hF = { x: w * 0.6, y: P.hy + T * 0.6 }; P.hB = { x: -w * 0.42, y: P.hy + T * 0.44 }; break;
      case 'mage':
        P.hy = H + 1 + b * 2; P.lean = 0.03; P.twist = 0.25; P.fF = { x: w * 0.2, y: 0 }; P.fB = { x: -w * 0.2, y: 0 };
        P.hF = { x: w * 0.64, y: P.hy + T * 0.66 + b * 1.6 }; P.hB = { x: -w * 0.34, y: P.hy + T * 0.3 }; break;
      case 'ember':
        P.hy = H * 0.92 + hp * 2.6; P.lean = 0.14; P.twist = 0.55; P.fF = { x: w * 0.46, y: 0 }; P.fB = { x: -w * 0.42, y: 0 };
        P.hF = { x: w * 0.62, y: P.hy + T * 0.86 + hp }; P.hB = { x: w * 0.26, y: P.hy + T * 0.7 - hp }; break;
      default:
        P.hy = H + b * 1.2; P.lean = 0.12; P.twist = 0.2; P.fF = { x: w * 0.22, y: 0 }; P.fB = { x: -w * 0.2, y: 0 };
        P.hF = { x: -w * 0.1, y: P.hy + T * 0.02 }; P.hB = { x: -w * 0.3, y: P.hy + T * 0.1 };
        if (live) { P.head = Math.sin(fr * 0.045 + f.id) * 0.12; P.hx = Math.sin(fr * 0.09) * 0.8; }
    }
  };
  // Tic d'attente : au bout de quelques secondes sans bouger, chacun s'occupe à sa façon.
  U.fidget = () => {
    const rs = RS.get(f), n = rs ? (rs.idle || 0) % 330 : 0;
    if (n < 190 || n > 290) return;
    const k = (n - 190) / 100, e = Math.min(1, Math.sin(k * Math.PI) * 1.7), wv = Math.sin(k * Math.PI * 6);
    switch (kind) {
      case 'blade': P.wA += easeIO(k) * TAU * 2; P.hF = lerp2(P.hF, { x: w * 0.6, y: P.hy + T * 0.75 }, e); P.lean -= 0.06 * e; P.face = 'smug'; break;                   // moulinet d'épée, l'air de rien
      case 'brute': P.hF = lerp2(P.hF, { x: w * 0.5, y: P.hy + T * 1.75 }, e); P.hB = lerp2(P.hB, { x: -w * 0.55, y: P.hy + T * 1.7 }, e); P.lean -= 0.3 * e; P.sy = 1 + 0.04 * e; P.head = -0.25 * e; P.face = 'blink'; break;   // s'étire en bâillant
      case 'scarf': P.oy = -Math.abs(wv) * 9 * e; P.hx += wv * 4 * e; P.hF = lerp2(P.hF, { x: w * 0.1, y: P.hy + T * 0.7 }, e); P.hB = lerp2(P.hB, { x: w * 0.3, y: P.hy + T * 0.5 }, e); P.face = 'angry'; break;            // sautille, bras croisés : elle s'impatiente
      case 'mage': P.head = -0.5 * e; P.hF = lerp2(P.hF, { x: w * 0.3, y: P.hy + T * 1.02 }, e); P.oy = -5 * e; P.lean -= 0.08 * e; break;                                 // main au menton, le nez dans les étoiles
      case 'ember': { const m = Math.max(0, wv); P.hF = lerp2(P.hF, { x: w * (0.34 + 0.12 * m), y: P.hy + T * 0.62 }, e); P.hB = lerp2(P.hB, { x: w * (0.6 - 0.14 * m), y: P.hy + T * 0.62 }, e); P.magic = m * e; P.face = 'angry'; break; }   // poing dans la paume
      case 'bird': P.head = 0.85 * e; P.hB = lerp2(P.hB, { x: -w * 0.1, y: P.hy + T * (0.9 + 0.12 * wv) }, e); P.lean += 0.12 * e; P.face = 'blink'; break;                // se lisse les plumes
      case 'ape': P.hF = lerp2(P.hF, { x: w * 0.12, y: P.hy + T * 1.72 + wv * 4 }, e); P.hB = lerp2(P.hB, { x: w * 0.1, y: P.hy + T * 0.35 - wv * 3 }, e); P.head = 0.12 * e; P.face = 'happy'; break;   // se gratte la tête et le ventre
      case 'psy': P.hx += Math.sin(fr * 1.4) * 1.3 * e; P.hF = lerp2(P.hF, { x: w * 0.22, y: P.hy + T * 0.72 }, e); P.hB = lerp2(P.hB, { x: w * 0.12, y: P.hy + T * 0.6 }, e); P.head = -0.22 * e * Math.sign(wv); P.face = 'worried'; break;   // frissonne et jette des coups d'œil
      case 'robot': P.head = easeIO(k) * TAU; P.hF = lerp2(P.hF, { x: w * 0.5, y: P.hy + T * (0.5 + 0.2 * wv) }, e); break;                                             // la tête fait un tour complet
    }
  };
  U.crouch = k => {
    P.hy = H * (1 - 0.42 * k); P.lean = 0.06 + 0.3 * k; P.fF = { x: w * 0.42, y: 0 }; P.fB = { x: -w * 0.4, y: 0 };
    P.hF = { x: w * 0.5, y: P.hy + T * 0.35 }; P.hB = { x: -w * 0.15, y: P.hy + T * 0.3 }; P.head = 0.12 * k;
    if (kind === 'bird') { P.hF = { x: -w * 0.1, y: P.hy + T * 0.1 }; P.hB = { x: -w * 0.32, y: P.hy + T * 0.16 }; }
    if (kind === 'blade') P.wA = 20 * D2R;
  };
  U.air = () => {
    const k = clamp(vyT / 6, -1, 1) * 0.5 + 0.5;
    P.fF = { x: lerp(w * 0.32, w * 0.16, k), y: lerp(H * 0.52, H * 0.1, k) };
    P.fB = { x: lerp(-w * 0.38, -w * 0.24, k), y: lerp(H * 0.2, H * 0.3, k) };
    P.hF = { x: w * 0.62, y: H + T * lerp(0.8, 1.3, k) }; P.hB = { x: -w * 0.62, y: H + T * lerp(0.65, 1.2, k) };
    P.lean = lerp(0.16, -0.05, k); P.wA = lerp(40, 95, k) * D2R; P.twist = 0.25; P.head = lerp(0.15, -0.2, k);
    if (kind === 'bird') { P.hF = { x: w * 0.55, y: H + T * lerp(0.5, 1.5, k) }; P.hB = { x: -w * 0.7, y: H + T * lerp(0.45, 1.4, k) }; }
    if (kind === 'mage') { P.fF = { x: w * 0.1, y: lerp(H * 0.2, H * 0.05, k) }; P.fB = { x: -w * 0.2, y: lerp(H * 0.12, H * 0.16, k) }; }
  };
  U.ball = () => {
    P.hy = H * 0.85; P.fF = { x: w * 0.3, y: H * 0.5 }; P.fB = { x: -w * 0.05, y: H * 0.42 };
    P.hF = { x: w * 0.4, y: H * 0.85 + T * 0.3 }; P.hB = { x: w * 0.05, y: H * 0.85 + T * 0.2 }; P.lean = 0.55; P.wA = 150 * D2R; P.head = -0.3;
  };
  U.splay = () => {
    P.hF = { x: w * 0.85, y: H + T * 1.2 }; P.hB = { x: -w * 0.9, y: H + T * 1.0 };
    P.fF = { x: w * 0.6, y: H * 0.25 }; P.fB = { x: -w * 0.7, y: H * 0.4 }; P.lean = -0.15; P.wA = 30 * D2R; P.head = 0.45;
  };
  U.lying = () => {
    P.rot = -Math.PI / 2; P.oy = h * 0.5 - w * 0.34; P.lean = 0;
    P.fF = { x: w * 0.12, y: 2 }; P.fB = { x: -w * 0.12, y: 0 }; P.hF = { x: w * 0.5, y: H + T * 0.2 }; P.hB = { x: -w * 0.5, y: H + T * 0.2 }; P.wA = -60 * D2R;
  };
  U.cycle = (stride, lift, sp, leanV) => {
    const ph = f.x * sp * f.facing, a = Math.sin(ph), b = Math.cos(ph);
    P.fF = { x: a * stride, y: Math.max(0, b) * lift }; P.fB = { x: -a * stride, y: Math.max(0, -b) * lift };
    P.hy = H - 3 + Math.abs(b) * 3; P.lean = leanV; P.twist = 0.3 - a * 0.35; return a;
  };

  switch (S) {
    case 'ground':
      if (f.crouch) U.crouch(1);
      else if (f.gm === 'walk') {
        const a = U.cycle(leg * 0.42, leg * 0.2, 0.085, 0.1);
        P.hF = { x: -a * w * 0.45 + w * 0.2, y: H + T * 0.3 }; P.hB = { x: a * w * 0.45 - w * 0.05, y: H + T * 0.3 };
        if (kind === 'blade') { P.hF = { x: w * 0.45 - a * 3, y: H + T * 0.38 }; P.wA = 30 * D2R; }
        if (kind === 'ember') { P.hF = { x: w * 0.58 - a * 4, y: H + T * 0.8 }; P.hB = { x: w * 0.22 + a * 4, y: H + T * 0.66 }; }
        if (kind === 'bird') { P.hF = { x: -w * 0.1, y: H + T * 0.05 }; P.hB = { x: -w * 0.3, y: H + T * 0.12 }; P.head = Math.sin(f.x * 0.17) * 0.12; P.hx = Math.sin(f.x * 0.17) * 1.5; }
        if (kind === 'mage') { P.hF = { x: w * 0.6, y: H + T * 0.64 }; P.hy = H + 1; }
      } else if (f.gm === 'dash' || f.gm === 'run') {
        const a = U.cycle(leg * 0.66, leg * 0.34, 0.07, f.gm === 'dash' ? 0.52 : 0.42);
        P.head = 0.1;
        if (kind === 'scarf') { P.hF = { x: -w * 0.9, y: H + T * 0.55 }; P.hB = { x: -w * 1.05, y: H + T * 0.4 }; P.lean += 0.12; }
        else if (kind === 'blade') { P.hF = { x: -w * 0.35, y: H + T * 0.3 }; P.hB = { x: a * w * 0.6, y: H + T * 0.45 }; P.wA = 168 * D2R; }
        else if (kind === 'mage') {     // glisse au ras du sol
          P.hy = H + 3 + Math.sin(fr * 0.2) * 1.2; P.lean = 0.36; P.fF = { x: -w * 0.1, y: 5 }; P.fB = { x: -w * 0.5, y: 10 };
          P.hF = { x: w * 0.75, y: P.hy + T * 0.7 }; P.hB = { x: -w * 0.65, y: P.hy + T * 0.5 };
        } else if (kind === 'bird') { P.hF = { x: -w * 0.75, y: H + T * 0.8 + a * 3 }; P.hB = { x: -w * 0.9, y: H + T * 0.62 - a * 3 }; P.lean += 0.1; }
        else if (kind === 'brute') { P.hF = { x: -a * w * 0.55 + w * 0.3, y: H + T * 0.4 }; P.hB = { x: a * w * 0.55 - w * 0.05, y: H + T * 0.35 }; }
        else { P.hF = { x: -a * w * 0.7 + w * 0.25, y: H + T * 0.5 }; P.hB = { x: a * w * 0.7 - w * 0.1, y: H + T * 0.45 }; }
      } else if (f.gm === 'turn') {
        P.lean = 0.38; P.hy = H * 0.86; P.fF = { x: w * 0.05, y: 0 }; P.fB = { x: -w * 0.85, y: 0 }; P.twist = -0.2;
        P.hF = { x: w * 0.55, y: H + T * 0.35 }; P.hB = { x: -w * 0.6, y: H + T * 0.7 };
      } else if (f.gm === 'brake') {
        P.lean = -0.25; P.hy = H * 0.9; P.fF = { x: w * 0.7, y: 0 }; P.fB = { x: -w * 0.05, y: 0 }; P.head = -0.15;
        P.hF = { x: w * 0.6, y: H + T * 0.6 }; P.hB = { x: -w * 0.5, y: H + T * 0.5 };
      } else { U.stance(true); U.fidget(); }
      break;
    case 'jumpsquat':
      U.crouch(0.85); P.hF = { x: -w * 0.3, y: P.hy + T * 0.25 }; P.hB = { x: -w * 0.62, y: P.hy + T * 0.35 }; P.sy = 0.94; P.sx = 1.05; P.wA = 150 * D2R; break;
    case 'lag': {
      const k = 1 - Math.min(1, t / Math.max(1, f.lag));
      U.crouch(0.25 + 0.5 * k); P.sy = 1 - 0.08 * k; P.sx = 1 + 0.06 * k;
      if (kind !== 'bird') { P.hF = { x: w * 0.7, y: P.hy + T * 0.45 }; P.hB = { x: -w * 0.6, y: P.hy + T * 0.42 }; } else { P.hF = { x: w * 0.5, y: P.hy + T * 0.9 }; P.hB = { x: -w * 0.75, y: P.hy + T * 0.85 }; }
      break;
    }
    case 'air':
      U.air();
      if (vyT < -7) { P.sy = 1.05; P.sx = 0.96; }
      if (f.fxJ > 0 && !f.tumble) {          // saut en l'air : battement d'ailes, salto ou vrille selon le personnage
        const k = 1 - f.fxJ / 14;
        if (kind === 'bird') { const y = H + T * lerp(1.7, -0.2, easeOut(k)); P.hF = { x: w * 0.8, y }; P.hB = { x: -w * 0.85, y }; P.sy = 1.06; }
        else if (kind === 'scarf' || kind === 'ember') { U.ball(); P.rot = easeIO(k) * TAU; }
        else if (kind === 'mage') { const c = Math.cos(k * TAU); P.sx = (c < 0 ? -1 : 1) * Math.max(0.3, Math.abs(c)); P.hF = { x: w * 0.8, y: H + T * 0.9 }; P.hB = { x: -w * 0.8, y: H + T * 0.9 }; }
        else { const q = Math.sin(k * Math.PI); P.fF = { x: w * 0.3, y: H * (0.3 + 0.3 * q) }; P.fB = { x: -w * 0.1, y: H * (0.2 + 0.3 * q) }; P.hF = { x: w * 0.5, y: H + T * lerp(1.3, 0.2, easeOut(k)) }; P.hB = { x: -w * 0.6, y: H + T * lerp(1.2, 0.2, easeOut(k)) }; }
      }
      if (f.tumble) { U.splay(); P.rot = fr * 0.16 * (f.vx * f.facing >= 0 ? 1 : -1); P.face = 'hurt'; }
      if (f.glide) {                          // vol plané : ailes grandes ouvertes, corps à l'horizontale
        const fl = Math.sin(fr * 0.25) * T * 0.12;
        P.lean = 0.55; P.hF = { x: w * 1.15, y: H + T * 0.95 + fl }; P.hB = { x: -w * 1.2, y: H + T * 0.9 + fl };
        P.fF = { x: -w * 0.35, y: H * 0.45 }; P.fB = { x: -w * 0.6, y: H * 0.5 }; P.head = -0.35; P.face = 'focus';
      }
      break;
    case 'helpless': U.air(); P.hF.y = H + T * 1.5; P.hB.y = H + T * 1.45; P.rot = Math.sin(t * 0.3) * 0.2; P.face = 'focus'; break;
    case 'reel': U.air(); P.hF = { x: w * 0.95, y: H + T * 1.35 }; P.lean = 0.25; P.face = 'focus'; break;      // halé vers le rebord : un bras tendu vers le coin
    case 'hitstun':
      P.face = 'hurt';
      if (!f.grounded) {
        U.splay();
        if (f.tumble) P.rot = t * 0.24 * (f.lvx * f.facing >= 0 ? 1 : -1); else P.lean = -0.4;
        if (f.frozen) { P.sx = 0.92; P.sy = 1.08; }
      } else { P.lean = -0.42; P.hF = { x: w * 0.4, y: H + T * 1.3 }; P.hB = { x: -w * 0.6, y: H + T * 0.9 }; P.head = 0.5; P.hy = H * 0.95; P.fF = { x: w * 0.4, y: 0 }; }
      break;
    case 'shield': case 'shieldstun': case 'shielddrop':
      U.crouch(0.25); P.hF = { x: w * 0.58, y: P.hy + T * 0.78 }; P.hB = { x: w * 0.36, y: P.hy + T * 0.52 }; P.wA = 98 * D2R; P.twist = 0.6; P.face = 'focus'; P.head = 0;
      if (S === 'shieldstun') { P.lean -= 0.12; P.hx = -3; }
      break;
    case 'roll': case 'techroll': case 'getuproll':
      U.ball(); P.rot = (t / 30) * TAU * (f.rollDir * f.facing); P.face = 'focus'; break;
    case 'spotdodge': P.lean = -0.35; P.sx = 0.6 + 0.4 * Math.abs(Math.cos(t / 26 * Math.PI)); P.face = 'focus'; break;
    case 'airdodge': U.ball(); P.rot = (t / 40) * TAU; P.face = 'focus'; break;
    case 'tech': U.crouch(0.7); P.hF = { x: w * 0.55, y: 3 }; P.face = 'focus'; break;
    case 'downbound': U.lying(); P.oy -= Math.sin(Math.min(1, t / 24) * Math.PI) * 18; P.face = 'ko'; break;
    case 'down': U.lying(); P.face = 'ko'; break;
    case 'getup': { const k = easeIO(t / 26); U.crouch(1 - k); P.rot = lerp(-Math.PI / 2, 0, k); P.oy = (h * 0.5 - w * 0.34) * (1 - k); P.face = 'focus'; break; }
    case 'ledge': case 'ledgeup': case 'ledgeroll': {
      const lx = w * 0.3 + 4, ly = h * 0.72, arm = sk.armU + sk.armL;
      P.face = 'focus';
      if (S === 'ledge') {
        const shy = ly - arm * 0.86;
        P.hF = { x: lx + 3, y: ly }; P.hB = { x: lx - 1, y: ly - 1 }; P.hy = shy - T; P.hx = -3; P.lean = 0.08; P.head = 0.3;
        const sway = Math.sin(fr * 0.06) * 2;
        P.fF = { x: 3 + sway, y: P.hy - leg * 0.9 }; P.fB = { x: -5 + sway * 0.6, y: P.hy - leg * 0.95 }; P.wA = -80 * D2R;
      } else if (S === 'ledgeup') {
        const k = easeIO(t / 30); U.crouch(1 - k * 0.8); P.ox = k * (lx + 38); P.oy = -Math.min(1, k * 1.6) * ly;
      } else {
        const k = t / 36; U.ball(); P.rot = k * TAU * 1.5; P.ox = easeOut(k) * (lx + 150); P.oy = -Math.min(1, k * 3) * ly;
      }
      break;
    }
    case 'holding': if (f.carry) { const a = f.grounded && Math.abs(f.vx) > 0.5 ? U.cycle(leg * 0.5, 9, 0.09, 0.08) : (U.stance(false), 0); void a; P.hF = { x: w * 0.25, y: H + T * 1.75 }; P.hB = { x: -w * 0.3, y: H + T * 1.7 }; P.face = 'atk'; break; }
      U.stance(false); P.lean = 0.2; P.hF = { x: w * 0.98, y: H + T * 0.64 }; P.hB = { x: w * 0.82, y: H + T * 0.46 }; P.wA = 125 * D2R; P.fF.x = w * 0.5; P.twist = 0.7; P.face = 'atk'; break;
    case 'bubble': case 'held': P.hy = H + 3; P.lean = -0.18 + Math.sin(fr * 0.5) * 0.05; P.hF = { x: -w * 0.05, y: H + T * 0.05 }; P.hB = { x: -w * 0.4, y: H + T * 0.1 }; P.fF = { x: w * 0.12 + Math.sin(fr * 0.5) * 3, y: 2 }; P.fB = { x: -w * 0.2 - Math.sin(fr * 0.5) * 3, y: 3 }; P.face = 'hurt'; P.head = 0.3; break;
    case 'throw': {
      const k = easeOut(Math.min(1, t / 12)), d = f.throwDir;
      U.stance(false); P.face = 'shout';
      if (d === 'f') { P.lean = lerp(-0.2, 0.45, k); P.hx = w * 0.15 * k; P.twist = lerp(-0.3, 1, k); P.hF = { x: lerp(w * 0.5, w * 1.15, k), y: H + T * 0.7 }; P.hB = { x: lerp(w * 0.3, w * 0.95, k), y: H + T * 0.5 }; P.fF.x = w * (0.45 + 0.3 * k); }
      else if (d === 'b') { P.lean = lerp(0.2, -0.5, k); P.twist = lerp(0.6, -0.6, k); P.hF = { x: lerp(w * 0.9, -w * 0.9, k), y: H + T * (0.6 + 0.7 * Math.sin(k * Math.PI)) }; P.hB = { x: lerp(w * 0.8, -w * 0.7, k), y: H + T * 0.6 }; P.head = 0.3 * k; }
      else if (d === 'u') { P.hy = H * lerp(0.82, 1, k); P.sy = 1 + 0.06 * k; P.hF = { x: w * 0.4, y: H + T * lerp(0.6, 1.9, k) }; P.hB = { x: w * 0.15, y: H + T * lerp(0.5, 1.8, k) }; P.head = 0.4 * k; }
      else { U.crouch(k * 0.8); P.hF = { x: w * 0.8, y: lerp(H + T * 0.6, 8, k) }; P.hB = { x: w * 0.6, y: lerp(H + T * 0.5, 6, k) }; }
      P.wA = 130 * D2R;
      break;
    }
    case 'stun': P.lean = Math.sin(t * 0.13) * 0.22; P.hy = H * 0.94; P.hF = { x: w * 0.3, y: H * 0.8 }; P.hB = { x: -w * 0.3, y: H * 0.78 }; P.wA = -70 * D2R; P.face = 'dizzy'; P.head = Math.cos(t * 0.13) * 0.25; break;
    case 'taunt': {
      const k = t / 58, bo = Math.abs(Math.sin(k * Math.PI * 3)), up = Math.sin(Math.min(1, k * 3) * Math.PI / 2) * (k > 0.85 ? (1 - k) / 0.15 : 1);
      U.stance(false); P.face = 'shout';
      if (kind === 'blade') { P.lean = -0.12 * up; P.hF = lerp2(P.hF, { x: w * 0.25, y: H + T * 2.0 }, up); P.wA = lerp(P.wA, 92 * D2R, up); P.hB = lerp2(P.hB, { x: -w * 0.5, y: H + T * 0.3 }, up); P.head = -0.2 * up; P.glow = 0.3 * up; }
      else if (kind === 'brute') { P.hy = H * (0.93 - 0.06 * bo); P.hF = { x: w * 0.62, y: P.hy + T * (1.0 + 0.25 * bo) }; P.hB = { x: -w * 0.62, y: P.hy + T * (1.0 + 0.25 * bo) }; P.lean = 0.02; P.twist = 0; P.head = -0.15; }
      else if (kind === 'scarf') { const c = Math.cos(Math.min(1, k * 1.6) * TAU); P.sx = (c < 0 ? -1 : 1) * Math.max(0.3, Math.abs(c)); P.hF = { x: w * 0.9, y: H + T * 1.1 }; P.hB = { x: -w * 0.5, y: H + T * 0.2 }; P.lean = -0.1; }
      else if (kind === 'mage') { P.oy = -10 * up - Math.sin(fr * 0.2) * 2; P.hF = { x: w * 0.75, y: H + T * (0.9 + 0.5 * up) }; P.hB = { x: -w * 0.75, y: H + T * (0.9 + 0.5 * up) }; P.magic = 1.2; P.head = -0.2 * up; P.face = 'focus'; }
      else if (kind === 'ember') { P.oy = -14 * bo; P.hF = { x: w * 0.35, y: H + T * (1.2 + 0.7 * bo) }; P.hB = { x: -w * 0.4, y: H + T * 0.5 }; P.lean = -0.08; P.head = -0.2; }
      else { const fl = Math.sin(k * Math.PI * 8); P.hF = { x: w * 0.9, y: H + T * (0.8 + 0.6 * fl) }; P.hB = { x: -w * 0.9, y: H + T * (0.8 + 0.6 * fl) }; P.oy = -4 * Math.max(0, -fl); P.head = -0.25; }
      break;
    }
    case 'buried': U.stance(false); P.oy = h * 0.46; P.lean = Math.sin(t * 0.5) * 0.07; P.hF = { x: w * 0.6, y: H + T * (1.1 + 0.2 * Math.sin(t * 0.6)) }; P.hB = { x: -w * 0.6, y: H + T * (1.1 - 0.2 * Math.sin(t * 0.6)) }; P.face = 'hurt'; break;
    case 'rebound': {                        // coup repoussé : le bras part en arrière, le corps recule
      const k = 1 - easeOut(Math.min(1, t / Math.max(1, f.lag)));
      U.stance(false); P.lean -= 0.4 * k; P.hx = -w * 0.14 * k; P.head = 0.3 * k; P.twist = 0.3 - 0.7 * k; P.face = 'hurt';
      P.hF = lerp2(P.hF, { x: -w * 0.2, y: H + T * 1.5 }, k); P.hB = lerp2(P.hB, { x: -w * 0.8, y: H + T * 0.7 }, k); P.wA = lerp(P.wA, 120 * D2R, k);
      P.fF = { x: w * 0.3 + w * 0.2 * k, y: 0 };
      break;
    }
    case 'attack': attackPose(P, f, U); break;
    default: U.stance(true);
  }
  if (P.face === 'idle' && ((fr + f.id * 53) % 190) < 7) P.face = 'blink';
  if (View.g3d) { if (f.ch.look.kind === 'brute') golemPose(P, f, U, fr); else if (f.ch.look.kind === 'blade') kaelPose(P, f, U, fr); else if (f.ch.look.kind === 'ape') beastPose(P, f, U, fr); else if (f.ch.look.kind === 'gorilla') gorPose(P, f, U, fr); else if (f.ch.look.kind === 'pantin') panPose(P, f, U, fr); else if (CLIPCHAR[f.ch.look.kind]) clipPose(P, f, U, fr, CLIPCHAR[f.ch.look.kind]); else if (f.ch.look.kind === 'robot' && S === 'ground' && f.gm === 'walk' && !f.crouch) P.anim = { clip: 'Marche_lourde', f: f.x * f.facing / 96 * 50, loop: true, amp: 2.3 }; }
  if (S === 'attack') chargePose(P, f, fr);
  return P;
}

// Orientation d'un modèle 3D : l'écart avec la posture précédente se résorbe en quelques images ; un demi-tour passe face à la caméra.
function rigTurn(P, f, fr, th, key) {
  const rs = RS.get(f); if (!rs) return th;
  if (rs.gFr !== fr) {
    const prev = rs.gOut === undefined ? th : (rs.gFace !== undefined && rs.gFace !== f.facing ? -rs.gOut : rs.gOut);
    if (rs.gFr === undefined || fr - rs.gFr > 3 || fr < rs.gFr) rs.gOff = 0;
    else if (key !== rs.gKey || rs.gFace !== f.facing) { let o = (prev - th) % TAU; if (o > Math.PI) o -= TAU; if (o < -Math.PI) o += TAU; rs.gOff = o; }
    else rs.gOff *= P.snap ? 0.45 : 0.7;
    rs.gFr = fr; rs.gKey = key; rs.gFace = f.facing; rs.gOut = th + rs.gOff;
  }
  return rs.gOut;
}

// ---------- BAKO (bête sculptée) : le buste pivote avec chaque coup, les bras travaillent en profondeur ----------
function beastPose(P, f, U, fr) {
  const ch = f.ch, sk = ch.sk, w = ch.w, H = sk.hip[1], T = sk.sh[1] - H, arm = sk.armU + sk.armL, S = f.state, t = f.t, m = f.move, air = !f.grounded;
  let th = 1.0, key = S, place = null;
  P.zfF = w * 0.2; P.zfB = -w * 0.2; P.zF = w * 0.36; P.zB = -w * 0.34; P.zK = 1; P.kneeOut = 0.6;
  // bras et pieds donnés dans le repère du corps : lat = écart sur le côté, fw = vers l'avant du torse ; k = part de cette pose
  const arms = (a, latF, yF, fwF, latB, yB, fwB, k) => { const c = Math.cos(a), s = Math.sin(a);
    P.hF = lerp2(P.hF, { x: P.hx - c * latF + s * fwF, y: yF }, k); P.zF = lerp(P.zF, s * latF + c * fwF, k);
    P.hB = lerp2(P.hB, { x: P.hx + c * latB + s * fwB, y: yB }, k); P.zB = lerp(P.zB, -s * latB + c * fwB, k); };
  const legs = (a, latF, yF, fwF, latB, yB, fwB, k) => { const c = Math.cos(a), s = Math.sin(a);
    P.fF = lerp2(P.fF, { x: -c * latF + s * fwF, y: yF }, k); P.zfF = lerp(P.zfF, s * latF + c * fwF, k);
    P.fB = lerp2(P.fB, { x: c * latB + s * fwB, y: yB }, k); P.zfB = lerp(P.zfB, -s * latB + c * fwB, k); };
  const feet = (a, hw, k) => { if (air) return; const c = Math.cos(a), s = Math.sin(a); P.fF = lerp2(P.fF, { x: -c * hw, y: 0 }, k); P.zfF = lerp(P.zfF, s * hw, k); P.fB = lerp2(P.fB, { x: c * hw, y: 0 }, k); P.zfB = lerp(P.zfB, -s * hw, k); };
  switch (S) {
    case 'ground':
      if (f.crouch) th = 1.05;
      else if (f.gm === 'walk' || f.gm === 'dash' || f.gm === 'run') {      // démarche lourde : grands bras qui balancent à contretemps des jambes
        const run = f.gm !== 'walk', leg = sk.legU + sk.legL, ph = f.x * (run ? 0.05 : 0.06) * f.facing, sn = Math.sin(ph), cs = Math.cos(ph), st = leg * (run ? 0.85 : 0.55), lf = leg * (run ? 0.42 : 0.26);
        P.fF = { x: sn * st, y: Math.max(0, cs) * lf }; P.fB = { x: -sn * st, y: Math.max(0, -cs) * lf }; P.hy = H - (run ? 5 : 2) + Math.abs(cs) * (run ? 5 : 3); P.lean = run ? 0.36 : 0.12;
        P.hF = { x: w * 0.22 - sn * w * (run ? 0.7 : 0.45), y: H * (run ? 0.7 : 0.5) + Math.max(0, -sn) * (run ? 12 : 5) }; P.hB = { x: w * 0.1 + sn * w * (run ? 0.7 : 0.45), y: H * (run ? 0.7 : 0.5) + Math.max(0, sn) * (run ? 12 : 5) };
        th = (run ? 1.28 : 1.1) - (run ? 0.24 : 0.15) * sn; key = 'move';
      }
      else if (f.gm === 'turn') th = 0.3;
      else if (f.gm === 'brake') th = 0.7;
      else th = 1.0 + 0.05 * Math.sin(fr * 0.05 + f.id);
      break;
    case 'jumpsquat': case 'lag': th = 1.05; break;
    case 'air': if (f.tumble) th = 0.45; else { const up = (f.vy || 0) < 0; th = up ? 1.15 : 0.85; key = up ? 'rise' : 'fall'; } break;
    case 'helpless': th = 0.5; break;
    case 'hitstun': th = air ? 0.4 : 0.55; break;
    case 'shield': case 'shieldstun': case 'shielddrop': th = 0.75; key = 'shield'; break;
    case 'spotdodge': th = 1.0 + easeIO(clamp(t / 24, 0, 1)) * TAU; P.snap = true; P.sx = 1; break;
    case 'stun': th = 0.45 + Math.sin(t * 0.13) * 0.35; break;
    case 'taunt': {                                                       // face à nous : il se frappe le torse à tour de bras
      const k = easeOut(clamp(t / 10, 0, 1)), b = Math.sin(t * 0.85); th = 1.0 - 0.85 * k;
      place = a => { arms(a, w * 0.12, P.hy + T * (0.62 + 0.2 * Math.max(0, b)), w * (0.34 + 0.16 * Math.max(0, b)), w * 0.12, P.hy + T * (0.62 + 0.2 * Math.max(0, -b)), w * (0.34 + 0.16 * Math.max(0, -b)), k); feet(a, w * 0.42, k); };
      P.face = 'shout'; break;
    }
    case 'holding': th = 0.8; break;
    case 'attack': if (m) {
      key = 'atk' + m.name;
      const n = m.name, mt = f.mt, s0 = m.parts.length ? m.parts[0].s : 8, e1 = m.parts.length ? m.parts[m.parts.length - 1].e : s0 + 6;
      const u = clamp(mt / Math.max(1, s0), 0, 1), span = clamp((mt - s0) / Math.max(1, e1 - s0), 0, 1), back = mt > e1 ? easeIO((mt - e1) / Math.max(1, m.total - e1)) : 0, live = 1 - back;
      // le buste s'arme (a0) puis se détend (a1) avec la frappe
      const turn = (a0, a1) => mt < s0 ? (u < 0.7 ? lerp(1.0, a0, easeOut(u / 0.7)) : lerp(a0, a1, 0.3 * easeIn((u - 0.7) / 0.3))) : mt <= e1 ? lerp(a0, a1, 0.3 + 0.7 * easeOut(span)) : lerp(a1, 1.0, back);
      const hit = mt < s0 ? easeIn(u) : live;                                 // 1 quand le coup porte
      if (P.spinA !== undefined) {                                            // toupie : il tourne vraiment sur lui-même, bras tendus en hélice penchée, jambes écartées
        const k = P.spinA, c = Math.cos(P.gth), lat = w * 0.4 + arm * 0.95, tilt = 0.17; th = P.gth; P.snap = true; P.noLook = k > 0.5; P.kneeOut = lerp(0.6, 1.3, k);
        P.lean = lerp(P.lean, 0.02 + tilt * 0.7 * c, k); P.hy = lerp(P.hy, H * (air ? 0.95 : 0.84) + 1.5 * Math.sin(2 * th), k); P.head = lerp(P.head || 0, 0, k);
        place = a => { arms(a, lat, P.hy + T + tilt * lat, 0, lat, P.hy + T - tilt * lat, 0, k); legs(a, w * 0.36, air ? 9 : 0, w * 0.04, w * 0.3, air ? 3 : 0, -w * 0.04, k); };
        P.st.hF = P.st.hB = k > 0.6;
      }
      else if (n === 'usmash') {                                              // les deux bras montent en grand arc et claquent au-dessus de la tête
        const wk = easeOut(Math.min(1, u / 0.5)), k = mt < s0 ? easeIn(clamp((u - 0.5) / 0.5, 0, 1)) : 1, al = lerp(lerp(-1.15, -0.6, wk), Math.PI / 2, k), R = arm * 0.95;
        const kin = easeOut(clamp(mt / 5, 0, 1)) * live;
        th = 1.0 - 0.9 * Math.min(1, wk * 1.4) * live; P.hy += (-H * 0.12 * wk * (1 - k) + 2 * k) * live; P.lean = lerp(P.lean, 0.02, live);
        place = a => { arms(a, R * Math.cos(al) + 3, P.hy + T + R * Math.sin(al), w * 0.26, R * Math.cos(al) + 3, P.hy + T + R * Math.sin(al), w * 0.26, kin); feet(a, w * 0.5, kin); };
        P.st.hF = P.st.hB = k > 0.6 && !back;
        if (mt >= s0 && mt < s0 + 8) P.fx = { type: 'clap', x: 4, y: P.hy + T + R, k: (mt - s0) / 8, r: 34 };
      }
      else if (n === 'uair') {                                                // ramassé, puis les deux griffes jaillissent en V au-dessus de lui
        const tuck = mt < s0 ? easeOut(Math.min(1, u / 0.6)) : 1, k = easeOut(clamp((mt - s0 + 3) / 4, 0, 1)), R = arm * 0.92;
        th = 1.0 - 0.7 * tuck * live; P.hy += (-5 * tuck * (1 - k) + 5 * k) * live; P.head = lerp(P.head || 0, 0.3, k * live);
        const lat = lerp(3, R * 0.5, k), y = lerp(P.hy + T * 0.45, P.hy + T + R * 0.86, k), fw = lerp(w * 0.36, w * 0.08, k);
        place = a => arms(a, lat, y, fw, lat, y - 2, fw, tuck * live);
        P.fF = lerp2(P.fF, { x: 4, y: lerp(H * 0.45, -6, k) }, tuck * live); P.fB = lerp2(P.fB, { x: -6, y: lerp(H * 0.5, -2, k) }, tuck * live);
        P.st.hF = P.st.hB = k > 0.5 && !back;
      }
      else if (n === 'dsmash' || n === 'dspecial') {                          // tambour : face à nous, les poings s'abattent de chaque côté (et se relèvent entre deux frappes)
        const ws = []; for (const q of m.parts) if (!ws.some(x => x.s === q.s)) ws.push(q);
        let i = ws.findIndex(q => mt <= q.e); const done = i < 0; if (done) i = ws.length - 1;
        const q = ws[i], pe = i > 0 ? ws[i - 1].e : 0, r0 = easeOut(clamp(mt / Math.max(1, ws[0].s - 3) / 0.75, 0, 1));
        const raise = i === 0 ? r0 : easeIO(clamp((mt - pe) / Math.max(1, q.s - 3 - pe), 0, 1)), kd = easeOut(clamp((mt - q.s + 3) / 4, 0, 1)), up = done ? 0 : raise * (1 - kd);
        const kin = easeOut(clamp(mt / 5, 0, 1)) * live;
        th = 1.0 - 0.85 * Math.min(1, r0 * 1.4) * live; P.hy = lerp(P.hy, lerp(H * 0.74, H * 1.02, up), kin); P.lean = lerp(P.lean, 0.1 - 0.14 * up, kin); P.kneeOut = lerp(0.6, 1.1, kin * (1 - up));
        const lat = lerp(w * 0.98, w * 0.42, up), y = lerp(5, P.hy + T + arm * 0.82, up), fw = lerp(w * 0.3, w * 0.12, up);
        place = a => { arms(a, lat, y, fw, lat, y, fw, kin); feet(a, w * 0.46, kin); };
        P.st.hF = P.st.hB = kd > 0.5 && !back;
      }
      else if (n === 'fair' || n === 'dspecialAir') {                         // marteau : les deux poings joints s'abattent
        const j = (mt < s0 ? easeOut(Math.min(1, u / 0.4)) : 1) * live; th = turn(0.8, 1.4);
        P.hB = lerp2(P.hB, { x: P.hF.x - 5, y: P.hF.y - 4 }, j); P.zF = lerp(P.zF, w * 0.1, j); P.zB = lerp(P.zB, -w * 0.06, j); P.st.hB = P.st.hF;
        P.lean += 0.25 * (mt < s0 ? -u : span) * live;
      }
      else if (n === 'dair') {                                                // pieds joints vers le bas, bras levés pour l'équilibre
        const j = (mt < s0 ? easeOut(u) : 1) * live; th = 1.0;
        P.fB = lerp2(P.fB, { x: P.fF.x - 9, y: P.fF.y + 4 }, j); P.zfF = lerp(P.zfF, w * 0.1, j); P.zfB = lerp(P.zfB, -w * 0.1, j);
        P.hy = Math.min(P.hy, P.fF.y + (sk.legU + sk.legL) * 1.2);                // tout le corps plonge avec les pieds plutôt que d'étirer les jambes
        place = a => arms(a, w * 0.5, P.hy + T + arm * 0.6, w * 0.1, w * 0.5, P.hy + T + arm * 0.55, w * 0.1, j);
      }
      else if (n === 'bair') { th = turn(1.15, 0.5); P.zfB = lerp(P.zfB, 0, hit); P.hF = lerp2(P.hF, { x: w * 0.55, y: P.hy + T * 0.7 }, hit); }
      else if (n === 'jab2') { th = turn(1.5, 0.45); P.zB = lerp(P.zB, -w * 0.04, hit); }
      else if (n === 'utilt') { th = turn(1.5, 0.5); P.zF = lerp(P.zF, w * 0.16, hit); }
      else if (n === 'fsmash' || n === 'punch') {                             // grand direct : le poing s'arme loin derrière, l'autre bras vise, puis tout le buste part
        const cock = mt < s0 ? easeOut(Math.min(1, u / 0.5)) * (1 - easeIn(clamp((u - 0.75) / 0.25, 0, 1))) : 0, k = mt < s0 ? easeIn(clamp((u - 0.75) / 0.25, 0, 1)) : live;
        th = turn(0.3, 1.95); P.zF = lerp(lerp(P.zF, w * 0.5, cock), w * 0.06, k);
        P.hF = lerp2(P.hF, { x: -w * 0.62, y: P.hy + T * 0.82 }, cock);
        P.hB = lerp2(lerp2(P.hB, { x: w * 0.62, y: P.hy + T * 0.8 }, cock), { x: -w * 0.5, y: P.hy + T * 0.6 }, k); P.zB = lerp(P.zB, -w * 0.1, cock);
        P.lean += -0.08 * cock;
      }
      else if (n === 'jab' || n === 'ftilt' || n === 'dtilt') { th = turn(0.7, 1.75); P.zF = lerp(P.zF, w * 0.08, hit); }
      else if (n === 'nspecial') { th = 0.8; P.zF = w * 0.5; P.zB = -w * 0.2; P.hB = lerp2(P.hB, { x: w * 0.6, y: P.hy + T * 0.75 }, easeOut(clamp(mt / 6, 0, 1))); }   // moulinet : buste ouvert vers nous, le bras tourne sur le côté, l'autre vise
      else if (n === 'sspecial') {                                            // coup de tête : il se cabre bras écartés, puis plonge front en avant, bras rejetés en arrière
        const kk = mt < s0 ? -easeOut(u) : mt <= e1 ? lerp(-1, 1, easeOut(clamp((mt - s0 + 4) / 5, 0, 1))) : live, up = Math.max(0, -kk), dn = Math.max(0, kk);
        th = turn(0.75, 1.35);
        place = a => arms(a, w * (0.62 - 0.1 * dn), P.hy + T * (0.5 + 0.35 * up - 0.1 * dn), w * (0.05 * up - 0.75 * dn), w * (0.62 - 0.1 * dn), P.hy + T * (0.5 + 0.3 * up - 0.1 * dn), w * (0.05 * up - 0.75 * dn), Math.min(1, Math.abs(kk) * 1.6));
      }
      else if (n === 'dash') th = 1.25;
      else th = 1.0 + 0.35 * (P.drive || 0);
    } break;
    case 'roll': case 'techroll': case 'getuproll': case 'airdodge': th = 1.3; break;
    case 'ledge': case 'ledgeup': case 'ledgeroll': th = 1.5; break;
    case 'down': case 'downbound': case 'getup': case 'tech': th = 1.2; break;
    default: th = 1.0;
  }
  th = rigTurn(P, f, fr, th, key); P.gth = th;
  if (place) place(th);
  // de face, les coudes viennent vers nous plutôt que derrière le corps
  { const fk = clamp((Math.cos(th) - 0.35) / 0.45, 0, 1); P.elbowP = [lerp(0.75, 0.85, fk), -0.7, lerp(-0.6, 0.5, fk)]; }
}

// ---------- KAEL (épéiste) : le buste tourne avec les coups de lame, les appuis s'écartent en profondeur ----------
function kaelPose(P, f, U, fr) {
  const ch = f.ch, sk = ch.sk, w = ch.w, H = sk.hip[1], S = f.state, t = f.t, m = f.move, air = !f.grounded;
  let th = 0.95, key = S;
  P.zfF = w * 0.3; P.zfB = -w * 0.3; P.zF = w * 0.34; P.zB = -w * 0.32; P.zK = 1;
  switch (S) {
    case 'ground':
      if (f.crouch) th = 1.0;
      else if (f.gm === 'walk' || f.gm === 'dash' || f.gm === 'run') {      // longues foulées : cadence plus lente, pied qui monte haut derrière
        const run = f.gm !== 'walk', leg = sk.legU + sk.legL, ph = f.x * (run ? 0.046 : 0.06) * f.facing, sn = Math.sin(ph), cs = Math.cos(ph), st = leg * (run ? 0.82 : 0.56), lf = leg * (run ? 0.46 : 0.24);
        P.fF = { x: sn * st, y: Math.max(0, cs) * lf }; P.fB = { x: -sn * st, y: Math.max(0, -cs) * lf }; P.hy = H - (run ? 6 : 3) + Math.abs(cs) * (run ? 5 : 3);
        if (run) { P.hB = { x: sn * w * 0.7, y: H + (sk.sh[1] - H) * 0.45 }; P.hF = { x: -w * 0.35 - sn * 3, y: H + (sk.sh[1] - H) * 0.3 }; } else P.hB = { x: sn * w * 0.4 - w * 0.05, y: H + (sk.sh[1] - H) * 0.3 };
        th = (run ? 1.3 : 1.12) - (run ? 0.26 : 0.16) * sn; key = 'move'; P.lean = run ? 0.46 : -0.03;
      }
      else if (f.gm === 'turn') th = 0.3;
      else if (f.gm === 'brake') th = 0.7;
      else th = 0.95 + 0.04 * Math.sin(fr * 0.05 + f.id);
      break;
    case 'jumpsquat': case 'lag': th = 1.0; break;
    case 'air':
      if (f.tumble) th = 0.45;
      else if (f.fxJ > 0) { U.ball(); P.rot = easeIO(1 - f.fxJ / (ch.fxJ || 14)) * TAU; P.wA = 150 * D2R; th = 1.3; key = 'flip'; }      // double saut : salto avant, corps groupé
      else { const up = (f.vy || 0) < 0; th = up ? 1.15 : 0.85; key = up ? 'rise' : 'fall'; }
      break;
    case 'helpless': th = 0.5; break;
    case 'hitstun': th = air ? 0.4 : 0.55; break;
    case 'shield': case 'shieldstun': case 'shielddrop': th = 0.75; key = 'shield'; break;
    case 'spotdodge': th = 0.95 + easeIO(clamp(t / 24, 0, 1)) * TAU; P.snap = true; P.sx = 1; break;
    case 'stun': th = 0.45 + Math.sin(t * 0.13) * 0.35; break;
    case 'taunt': th = 0.95 - 0.7 * easeOut(clamp(t / 12, 0, 1)); break;
    case 'attack': if (m) {
      key = 'atk' + m.name; const mt = f.mt, ps = m.parts.filter(q => q.sw.limb !== 'fx');
      if (m.pose === 'guard') th = 0.7;
      else if (ps.length) {
        // coup descendant d'avant en arrière (coup droit) : il s'ouvre puis referme l'épaule ; revers : l'inverse ; coup vers l'arrière : il se retourne
        const aim = q => { const sw = q.sw, mid = ((sw.a0 + sw.a1) / 2 + 360) % 360, thrust = sw.a0 === sw.a1; return thrust ? [0.7, 1.7] : mid > 135 && mid < 250 ? [1.2, 2.45] : sw.a1 < sw.a0 ? [0.4, 1.8] : [1.75, 0.55]; };
        let i = ps.findIndex(q => mt <= q.e); if (i < 0) i = ps.length - 1;
        const q = ps[i], A = aim(q), prev = i > 0 ? ps[i - 1] : null, from = prev ? aim(prev)[1] : A[0], t0 = prev ? prev.e : 0;
        if (!prev && mt < q.s) { const u = mt / Math.max(1, q.s); th = lerp(0.95, A[0], easeOut(Math.min(1, u / 0.7))); }
        else if (mt <= q.e) th = lerp(from, A[1], easeOut(clamp((mt - (prev ? t0 : q.s)) / Math.max(1, q.e - (prev ? t0 : q.s)), 0, 1)) * (prev ? 1 : 0.85) + (prev ? 0 : 0.15));
        else th = lerp(A[1], 0.95, easeIO(clamp((mt - q.e) / Math.max(1, m.total - q.e), 0, 1)));
      }
    } break;
    case 'roll': case 'techroll': case 'getuproll': case 'airdodge': th = 1.3; break;
    case 'ledge': case 'ledgeup': case 'ledgeroll': th = 1.5; break;
    default: th = 1.1;
  }
  P.gth = rigTurn(P, f, fr, th, key);
  if (P.grip2) P.zB = lerp(P.zB, P.zF - 2, P.grip2);
}

// ---------- charge des attaques puissantes : une posture propre à chaque direction ----------
// côté : armé loin derrière, le poids sur la jambe arrière ; haut : ramassé près du sol, prêt à bondir ; bas : dressé de toute sa hauteur, prêt à abattre
function chargePose(P, f, fr) {
  const m = f.move; if (!m || !m.charge || !(f.charge > 0) || !f.grounded || !/^[fud]smash$/.test(m.name)) return;
  const ch = f.ch, sk = ch.sk, w = ch.w, H = sk.hip[1], T = sk.sh[1] - H, dir = m.name[0];
  const s0 = m.parts.length ? m.parts[0].s : m.charge + 6, q = Math.min(1, f.charge / (m.chargeMax || 60));
  const k = easeOut(Math.min(1, f.charge / 8)) * (f.mt === m.charge ? 1 : clamp(1 - (f.mt - m.charge) / Math.min(6, Math.max(1, s0 - m.charge)), 0, 1));
  if (k <= 0) return;
  const tr = Math.sin(fr * 1.9) * (0.5 + 1.3 * q), mp = m.parts.find(p => p.sw.limb !== 'fx'), L = mp ? mp.sw.limb : 'hand';
  const num = (key, v) => { P[key] = lerp(P[key] || 0, v, k); }, pt = (key, x, y) => { P[key] = lerp2(P[key], { x, y }, k); };
  const g3 = View.g3d && (ch.look.kind === 'brute' || ch.look.kind === 'blade');
  if (ch.look.kind === 'brute' && View.g3d) {                    // golem : postures écrites dans le repère du corps
    if (dir === 'f') return;                                     // le grand clap a déjà sa propre charge, bras écartés
    const th = lerp(P.gth, 0, k), c = Math.cos(th), s = Math.sin(th); P.gth = th; { const e = P.elbowP || [0.75, -0.7, -0.6]; P.elbowP = [lerp(e[0], 0.85, k), lerp(e[1], -0.7, k), lerp(e[2], 0.5, k)]; }
    const put = (key, xm, y, zm) => { pt(key, P.hx + c * xm + s * zm, y); const zk = key === 'hF' ? 'zF' : 'zB'; P[zk] = lerp(P[zk] || 0, -s * xm + c * zm, k); };
    if (dir === 'u') {                                           // accroupi, le poing traîne au ras du sol derrière lui, l'autre bras en garde
      num('hy', H * 0.76); num('lean', 0.22); num('head', -0.3); P.kneeOut = 1.1;
      put('hB', w * 0.86, H * 0.34 + tr, w * 0.3); put('hF', -w * 0.62, P.hy + T * 0.62, w * 0.6);
    } else {                                                     // face à nous, les deux poings levés au-dessus de la tête
      num('hy', H * 1.0); num('lean', -0.1); num('head', 0.2);
      put('hF', -w * 0.42, P.hy + T * 1.95 + tr, w * 0.5); put('hB', w * 0.42, P.hy + T * 1.95 - tr, w * 0.5);
    }
    return;
  }
  const blade = L === 'wpn', kick = L === 'foot' || L === 'footB';
  const sword = (hx, hy, deg) => {                               // place la main et l'arme, la seconde main sur le pommeau
    const a = deg * D2R, bl = sk.blade || 40; pt('hF', hx, hy); const tip = { x: hx + Math.cos(a) * bl, y: hy + Math.sin(a) * bl };
    if (P.wTip) P.wTip = lerp2(P.wTip, tip, k); if (k >= 1) P.wTip = tip; let da = a - P.wA; da = Math.atan2(Math.sin(da), Math.cos(da)); P.wA += da * k;
    pt('hB', hx - Math.cos(a) * 5, hy - Math.sin(a) * 5); if (g3) { P.zF = lerp(P.zF || 0, w * 0.1, k); P.zB = lerp(P.zB || 0, w * 0.1 - 2, k); }
  };
  const S1 = L === 'handB' ? 'hB' : 'hF', S2 = L === 'handB' ? 'hF' : 'hB';
  if (dir === 'f') {
    P.hx -= w * (kick ? 0.1 : 0.22) * k; num('hy', H * 0.9); num('lean', -0.15); num('twist', -0.5); num('head', 0.08);
    pt('fB', -w * 0.55, 0); if (!kick) pt('fF', w * 0.5, 0);
    if (blade) { sword(P.hx - w * 0.3, P.hy + T * 0.98 + tr, 158 - 14 * q); if (g3) num('gth', 1.72); }
    else if (kick) { pt(L === 'foot' ? 'fF' : 'fB', -w * 0.12, H * 0.42 + tr); pt('hF', P.hx + w * 0.42, P.hy + T * 0.82); pt('hB', P.hx - w * 0.3, P.hy + T * 0.62); }
    else { pt(S1, P.hx - w * 0.6, P.hy + T * 0.48 + tr); pt(S2, P.hx + w * 0.48, P.hy + T * 0.86); }
  } else if (dir === 'u') {
    num('hy', H * 0.7 + tr * 0.5); num('lean', 0.24); num('head', -0.35); pt('fF', w * 0.52, 0); pt('fB', -w * 0.5, 0);
    if (blade) { sword(P.hx - w * 0.05, P.hy + T * 0.32, 212 + 8 * q); if (g3) num('gth', 0.6); }
    else { pt(S1, P.hx + w * 0.3, H * 0.4 + tr * 0.5); pt(S2, P.hx - w * 0.28, H * 0.44); }
  } else {
    num('hy', H * 1.03); P.sy = (P.sy || 1) * (1 + 0.03 * k); num('lean', -0.1); num('head', 0.28); num('twist', 0);
    if (blade) { pt('fF', w * 0.24, 0); pt('fB', -w * 0.22, 0); sword(P.hx + w * 0.3, P.hy + T * 1.62 + tr, 104 + 6 * q); if (g3) num('gth', 0.3); }
    else if (kick) { pt(L === 'foot' ? 'fF' : 'fB', w * 0.16, H * 0.5 + tr); pt('hF', P.hx + w * 0.72, P.hy + T * 0.95); pt('hB', P.hx - w * 0.72, P.hy + T * 0.95); }
    else { pt('fF', w * 0.24, 0); pt('fB', -w * 0.22, 0); pt('hF', P.hx + w * 0.26, P.hy + T * 1.85 + tr); pt('hB', P.hx - w * 0.2, P.hy + T * 1.8 - tr); }
  }
}

// ---------- GOLEM (Tonk) : orientation libre dans l'espace, postures écrites dans le repère du corps ----------
// th = angle du buste vu de dessus : 0 = face à la caméra, π/2 = plein profil, au-delà il montre son dos.
function golemPose(P, f, U, fr) {
  const ch = f.ch, sk = ch.sk, w = ch.w, H = sk.hip[1], T = sk.sh[1] - H, S = f.state, t = f.t, m = f.move, air = !f.grounded, d = P.drive || 0;
  const rs = RS.get(f), br = Math.sin(fr * 0.07 + f.id * 2);
  let th = 1.1, place = null, key = S; P.kneeOut = air ? 0.5 : 1.0;
  // repère du corps → écran : xm vers sa gauche (bras « B »), zm vers l'avant de son torse
  const put = (c, s, k, xm, y, zm) => { P[k] = { x: P.hx + c * xm + s * zm, y }; P[k === 'hF' ? 'zF' : k === 'hB' ? 'zB' : k === 'fF' ? 'zfF' : 'zfB'] = -s * xm + c * zm; };
  const feet = (a, hw, g) => { const c = Math.cos(a), s = Math.sin(a); P.fF = { x: -c * hw + s * g, y: 0 }; P.zfF = s * hw + c * g; P.fB = { x: c * hw - s * g, y: 0 }; P.zfB = -s * hw - c * g; };
  const depth = k => { P.zfF = w * k; P.zfB = -w * k; };
  const hands = (c, s, lat, y, fwd, dy) => { put(c, s, 'hF', -lat, y + (dy || 0), fwd); put(c, s, 'hB', lat, y - (dy || 0), fwd); };
  switch (S) {
    case 'ground':
      if (f.crouch) { th = 0.9; place = (c, s) => { feet(0.7, w * 0.52, w * 0.08); hands(c, s, w * 0.55, P.hy + T * 0.2, w * 0.4); }; }
      else if (f.gm === 'walk' || f.gm === 'dash' || f.gm === 'run') {
        const run = f.gm !== 'walk'; let a = 0;
        // grandes enjambées lourdes : la cadence est lente, le pied se lève haut
        const leg = sk.legU + sk.legL, ph = f.x * (run ? 0.036 : 0.04) * f.facing, sn = Math.sin(ph), cs = Math.cos(ph), st = leg * (run ? 0.74 : 0.58), lf = leg * (run ? 0.42 : 0.3);
        P.fF = { x: sn * st, y: Math.max(0, cs) * lf }; P.fB = { x: -sn * st, y: Math.max(0, -cs) * lf }; P.hy = H - 2 + Math.abs(cs) * 4; P.lean = run ? 0.22 : 0.06; P.kneeOut = 0.3;
        a = sn; th = (run ? 1.32 : 1.12) - (run ? 0.34 : 0.24) * sn; key = 'move';
        place = (c, s) => { depth(0.3); put(c, s, 'hF', -w * 0.6, H + T * (run ? 0.35 : 0.12) + a * 4, -a * w * (run ? 0.7 : 0.45)); put(c, s, 'hB', w * 0.6, H + T * (run ? 0.35 : 0.12) - a * 4, a * w * (run ? 0.7 : 0.45)); };
      } else if (f.gm === 'turn') { th = 0.25; place = () => depth(0.3); }
      else if (f.gm === 'brake') { th = 0.6; place = (c, s) => { depth(0.3); hands(c, s, w * 0.75, H + T * 0.5, w * 0.35); }; }
      else {
        const n = rs ? (rs.idle || 0) % 330 : 0, fk = n > 190 && n < 290 ? Math.sin((n - 190) / 100 * Math.PI) : 0;   // tic d'attente : il regarde autour de lui
        th = 0.8 + 0.05 * br - 0.75 * fk * Math.sin((n - 190) / 100 * TAU);
        place = (c, s) => { feet(0.7, w * 0.5, w * 0.08); P.lean = 0.02; P.head = 0; hands(c, s, w * 0.66, P.hy + T * 0.02 + br * 2, w * 0.22, 2); };
      }
      break;
    case 'jumpsquat': th = 0.9; place = (c, s) => { feet(0.7, w * 0.52, w * 0.08); hands(c, s, w * 0.6, P.hy + T * 0.1, -w * 0.45); }; break;
    case 'lag': th = 0.8; place = (c, s) => { feet(0.7, w * 0.54, w * 0.08); hands(c, s, w * 0.85, P.hy + T * 0.25, w * 0.2); }; break;
    case 'air':
      if (f.tumble) { th = 0.4; place = (c, s) => { depth(0.35); hands(c, s, w * 0.85, H + T * 0.9, -w * 0.2, 6); }; }
      else if (f.fxJ > 0) { const k = 1 - f.fxJ / 14; th = 1.1 + easeIO(k) * TAU; key = 'spin'; P.snap = true; P.rot = 0; place = (c, s) => { depth(0.3); hands(c, s, w * 0.5, H + T * 0.75, w * 0.35); }; }   // double saut : un tour sur lui-même
      else { const up = clamp(-(f.vy || 0) / 9, -1, 1); th = up > 0 ? 1.1 : 0.72; key = up > 0 ? 'rise' : 'fall'; place = (c, s) => { depth(0.32); hands(c, s, w * (0.7 + 0.15 * Math.max(0, -up)), H + T * (0.75 + 0.45 * up), w * 0.2, 4); }; }
      break;
    case 'helpless': th = 0.35; place = (c, s) => { depth(0.3); hands(c, s, w * 0.75, H + T * 1.4 + Math.sin(t * 0.5) * 5, w * 0.1, Math.cos(t * 0.5) * 5); }; break;
    case 'hitstun':
      th = air ? 0.3 : 0.5;
      place = (c, s) => { if (air) depth(0.4); else feet(0.6, w * 0.5, w * 0.05); put(c, s, 'hF', -w * 0.9, H + T * 0.95, -w * 0.25); put(c, s, 'hB', w * 0.85, H + T * 1.2, -w * 0.3); };
      break;
    case 'shield': case 'shieldstun': case 'shielddrop':               // avant-bras croisés devant le torse
      th = 0.62; key = 'shield';
      place = (c, s) => { feet(0.7, w * 0.54, w * 0.08); put(c, s, 'hF', w * 0.16, P.hy + T * 0.88, w * 0.5); put(c, s, 'hB', -w * 0.14, P.hy + T * 0.62, w * 0.46); };
      break;
    case 'spotdodge': th = 0.8 + easeIO(clamp(t / 24, 0, 1)) * TAU; P.snap = true; P.sx = 1; P.lean = -0.12; place = (c, s) => { feet(0.7, w * 0.4, w * 0.05); hands(c, s, w * 0.4, P.hy + T * 0.6, w * 0.3); }; break;
    case 'stun': th = 0.35 + Math.sin(t * 0.13) * 0.45; place = (c, s) => { feet(0.5, w * 0.45, 0); hands(c, s, w * 0.62, H + T * 0.05, w * 0.1, Math.sin(t * 0.13) * 5); }; break;
    case 'taunt': {                                                     // face à nous : il gonfle les bras puis se frappe le torse
      const k = clamp(t / 12, 0, 1), beat = t > 26 ? Math.sin(t * 0.9) : 0; th = 0.8 - 0.8 * easeOut(k);
      place = (c, s) => { feet(0.2, w * 0.5, 0); P.lean = -0.04; P.hy = H * 0.97; if (t <= 26) hands(c, s, w * 0.85, P.hy + T * (0.3 + 1.0 * easeOut(k)), w * 0.1); else { put(c, s, 'hF', -w * (0.12 + 0.3 * Math.max(0, beat)), P.hy + T * 0.72, w * (0.5 + 0.25 * Math.max(0, beat))); put(c, s, 'hB', w * (0.12 + 0.3 * Math.max(0, -beat)), P.hy + T * 0.72, w * (0.5 + 0.25 * Math.max(0, -beat))); } };
      break;
    }
    case 'buried': th = 0.3; break;
    case 'roll': P.rot = (t / ((ch.roll && ch.roll.tot) || 30)) * TAU * (f.rollDir * f.facing); th = 1.3; break;
    case 'techroll': case 'getuproll': case 'airdodge': th = 1.3; break;
    case 'attack': if (m) {
      key = 'atk' + m.name;
      const s0 = m.parts.length ? m.parts[0].s : (m.proj ? m.proj.at : 8), e1 = m.parts.length ? m.parts[m.parts.length - 1].e : s0 + 6, mt = f.mt, u = clamp(mt / Math.max(1, s0), 0, 1), wind = easeIO(u);
      const back = mt > e1 ? easeIO((mt - e1) / Math.max(1, m.total - e1)) : 0;
      if (P.gth !== undefined) { th = P.gth; place = () => { if (!air && !P.spinK) { if (m.pose === 'clapUp') feet(0.3, w * 0.5, w * 0.04); else depth(0.3); } }; }
      else if (m.pose === 'slam') {                                   // face à nous, les deux poings s'abattent de chaque côté
        const k = mt < s0 ? 0 : easeOut(clamp((mt - s0 + 3) / 4, 0, 1)), X = Math.abs(m.parts[0].sw.x) - 4, live = 1 - back;
        th = 0.8 - 0.8 * Math.min(1, wind * 1.6) * live;
        place = (c, s) => { feet(0.3, w * 0.56, w * 0.05); const lat = lerp(w * 0.4, X, k) * live + w * 0.62 * back, y = lerp(P.hy + T * (0.3 + 1.5 * wind), 8, k) * live + (P.hy + T * 0.05) * back; hands(c, s, lat, y, w * 0.25); P.st.hF = P.st.hB = k > 0.5 && live > 0.5; };
      } else if (m.pose === 'plunge') {                                 // il ramène les genoux puis détend les jambes d'un coup
        const k = mt < s0 ? 0 : easeOut(clamp((mt - s0 + 2) / 5, 0, 1)), tuck = Math.min(1, wind * 1.4) * (1 - k); th = 0.8 - 0.5 * wind * (1 - back); P.kneeOut = 0.4 + 0.9 * tuck;
        place = (c, s) => { const y = lerp(lerp(H * 0.25, H * 0.66, tuck), -6, k) * (1 - back) + H * 0.2 * back, lat = 9 + 14 * tuck; put(c, s, 'fF', -lat, y, w * 0.25 * tuck); put(c, s, 'fB', lat, y + 3, w * 0.25 * tuck); P.fF.x -= P.hx; P.fB.x -= P.hx;
          P.hy += 5 * tuck - 4 * k * (1 - back); hands(c, s, w * lerp(0.6, 0.85, k), H + T * lerp(1.5, 0.75, k), w * 0.1, 3); };
      }
      else if (m.pose === 'tackle') {                                 // il fonce bras grands ouverts et les referme sur sa prise
        const cl = mt < s0 ? 0 : easeOut(clamp((mt - s0) / 6, 0, 1)); th = 1.42;
        place = (c, s) => { depth(0.3); hands(c, s, lerp(w * 0.8, w * 0.16, cl) * (1 - back) + w * 0.6 * back, P.hy + T * 0.6, w * (0.35 + 0.45 * wind) * (1 - back) + w * 0.2 * back); };
      } else if (m.pose === 'ball') th = 1.3;
      else if (!air && (m.name === 'usmash' || m.name === 'dtilt')) {  // de face : c'est le membre du côté de l'adversaire qui frappe, l'autre reste bien visible
        const fk = Math.min(1, wind * 1.6) * (1 - back), tipH = P.hF, tipF = P.fF, stH = P.st.hF, stF = P.st.fF; th = 0.8 * (1 - fk);
        place = (c, s) => {
          if (m.name === 'usmash') {
            feet(0.3 * fk + 0.75 * (1 - fk), w * 0.56, w * 0.05);
            const rest = { x: P.hx - c * w * 0.72, y: P.hy + T * (0.5 - 0.22 * Math.max(0, d)) };
            P.hB = lerp2(P.hB, tipH, fk); P.zB = lerp(-s * w * 0.6 + c * w * 0.2, w * 0.34, fk); P.hF = lerp2(tipH, rest, fk); P.zF = lerp(s * w * 0.6 + c * w * 0.2, w * 0.3, fk);
            P.st.hB = stH && fk > 0.5; P.st.hF = stH && fk <= 0.5;
          } else {
            P.fB = lerp2(P.fB, tipF, fk); P.zfB = w * 0.12 * fk - w * 0.3 * (1 - fk); P.fF = lerp2(tipF, { x: -w * 0.5, y: 0 }, fk); P.zfF = w * 0.3 * (1 - fk);
            P.st.fB = stF && fk > 0.5; P.st.fF = stF && fk <= 0.5; P.kneeOut = 1.0;
            hands(c, s, w * 0.66, P.hy + T * (0.42 + 0.12 * Math.max(0, d)), w * 0.34, 3 * d);
          }
        };
      }
      else {                                                          // coups portés par un membre : le buste tourne avec la frappe
        const mp = m.parts.find(q => q.sw.limb !== 'fx'), L = mp ? mp.sw.limb : 'hand';
        const SW = { ftilt: [0.3, 2.05], usmash: [0.25, 2.3], fair: [0.35, 2.0], uair: [0.45, 1.95], bair: [1.2, 2.6] }[m.name] || { hand: [0.55, 1.85], handB: [1.85, 0.45], foot: [0.9, 1.45], footB: [1.3, 2.3] }[L] || [0.8, 1.3];
        th = d < 0 ? lerp(0.8, SW[0], Math.min(1, -d)) : lerp(0.8, SW[1], Math.min(1, d));
        place = (c, s) => {
          if (L === 'hand' || L === 'handB') {
            if (!air && m.pose !== 'crouch') feet(0.75, w * (0.5 + 0.08 * Math.abs(d)), w * 0.1); else depth(0.3);
            const o = L === 'hand' ? 'hB' : 'hF', sg = L === 'hand' ? 1 : -1;                    // l'autre bras fait contrepoids
            if (!m.parts.some(q => q.sw.limb === (L === 'hand' ? 'handB' : 'hand'))) put(c, s, o, sg * w * 0.6, P.hy + T * (0.5 - 0.15 * d), w * (0.25 - 0.45 * Math.max(0, d)));
          } else { depth(0.3); hands(c, s, w * 0.7, P.hy + T * 0.6, w * 0.25, 5 * d); }
        };
      }
    } break;
    case 'ledge': case 'ledgeup': case 'ledgeroll': th = 1.5; break;
    case 'down': case 'downbound': case 'getup': case 'tech': th = 1.2; break;
    default: th = 1.1;
  }
  th = rigTurn(P, f, fr, th, key);
  P.gth = th; P.zK = 1;
  if (place) place(Math.cos(th), Math.sin(th));
  // de face, les bras viennent vers nous : l'épaule derrière le coude, le coude derrière l'avant-bras
  { const fk = clamp((Math.cos(th) - 0.35) / 0.45, 0, 1); P.elbowP = [lerp(0.75, 0.85, fk), -0.7, lerp(-0.6, 0.5, fk)]; if (P.zF !== undefined) P.zF += w * 0.3 * fk; if (P.zB !== undefined) P.zB += w * 0.3 * fk; }
}

function attackPose(P, f, U) {
  const m = f.move, t = f.mt, ch = f.ch, sk = ch.sk, w = ch.w, H = sk.hip[1], T = sk.sh[1] - H, arm = sk.armU + sk.armL, legL = sk.legU + sk.legL, kind = ch.look.pose || ch.look.kind;
  if (!m) { U.stance(false); return; }
  const air = !f.grounded;
  if (air) U.air(); else if (m.pose === 'crouch') U.crouch(0.85); else U.stance(false);
  const s0 = m.parts.length ? m.parts[0].s : (m.proj ? m.proj.at : m.aim ? m.aim.at : 8);
  const e1 = m.parts.length ? m.parts[m.parts.length - 1].e : s0 + 6;
  const span = clamp((t - s0) / Math.max(1, e1 - s0), 0, 1), u = clamp(t / Math.max(1, s0), 0, 1), wind = easeIO(u);
  const charging = f.charge > 0 && m.charge !== undefined && t === m.charge;
  // d : −1 au plus fort de l'élan, +1 en pleine frappe, 0 au repos
  let d;
  if (t < s0) d = u < 0.65 ? -easeOut(u / 0.65) : lerp(-1, 0.55, easeIn((u - 0.65) / 0.35));
  else if (t <= e1) d = lerp(0.55, 1, easeOut(span));
  else d = 1 - easeIO((t - e1) / Math.max(1, m.total - e1));
  if (charging) { d = -1.1 - Math.min(0.25, f.charge / 240); P.glow = f.charge / (m.chargeMax || 60); }
  P.drive = d;
  const dp = Math.max(0, d), dn = Math.min(0, d), heavy = /smash|special|counter/.test(m.name);
  P.face = heavy && t >= s0 - 2 && t <= e1 + 5 ? 'shout' : 'atk';
  let own = false;                           // la pose gère déjà tout le corps
  const golem = ch.look.kind === 'brute';
  switch (m.pose) {
    case 'peck': case 'peckUp': {            // coups de bec : la tête recule, puis tout le corps part derrière le bec (devant, ou vers le ciel)
      own = true;
      const k = t < s0 ? -0.6 * easeOut(u) : t <= e1 ? 1 : 1 - easeIO((t - e1) / Math.max(1, m.total - e1)), kp = Math.max(0, k), kn = Math.max(0, -k) / 0.6;
      if (m.pose === 'peck') {
        P.lean = 0.1 + 0.6 * kp - 0.25 * kn; P.hx = w * (0.5 * kp - 0.2 * kn); P.head = 0.2 * kp - 0.4 * kn; P.hy -= H * 0.06 * kp;
        P.hF = { x: -w * (0.15 + 0.7 * kp), y: P.hy + T * (0.3 + 0.5 * kp) }; P.hB = { x: -w * (0.35 + 0.6 * kp), y: P.hy + T * (0.25 + 0.45 * kp) };
      } else {
        P.hy += H * (0.16 * kp - 0.2 * kn); P.sy = 1 + 0.16 * kp - 0.1 * kn; P.lean = -0.2 * kp + 0.12 * kn; P.head = -1.3 * kp + 0.35 * kn;
        P.hF = { x: w * (0.3 - 0.35 * kp), y: P.hy + T * (0.35 - 0.2 * kp) }; P.hB = { x: -w * (0.35 + 0.1 * kp), y: P.hy + T * (0.3 - 0.2 * kp) };
      }
      P.beak = t >= s0 - 1 && t <= e1 + 1 ? 0.3 : 0.06; P.face = 'atk'; if (kind === 'bird') P.magic = 0;
      break;
    }
    case 'crow': {                           // cocorico : elle se ramasse, puis se dresse d'un coup, bec au ciel, ailes écartées qui battent
      own = true;
      if (t < s0) { const k = easeIO(u); P.hy -= H * 0.16 * k; P.lean = 0.22 * k; P.head = 0.35 * k; P.hF = { x: w * 0.25, y: H + T * (0.5 - 0.2 * k) }; P.hB = { x: -w * 0.35, y: H + T * (0.45 - 0.2 * k) }; P.sy = 1 - 0.07 * k; P.face = 'focus'; }
      else {
        const k = t <= e1 + 14 ? 1 : 1 - easeIO((t - e1 - 14) / Math.max(1, m.total - e1 - 14)), up = easeOut(clamp((t - s0) / 4, 0, 1)), fl = Math.sin((t - s0) * 1.1) * 0.22 * k;
        P.hy += H * 0.07 * up * k; P.lean = -0.3 * up * k; P.head = -1.0 * up * k; P.sy = 1 + 0.08 * up * k; if (t <= e1 + 14) P.beak = 0.5 + 0.12 * Math.sin((t - s0) * 1.6);
        P.hF = { x: w * (0.5 + 0.55 * k), y: H + T * (0.55 + (0.75 + fl) * k) }; P.hB = { x: -w * (0.45 + 0.6 * k), y: H + T * (0.5 + (0.8 - fl) * k) };
        P.face = k > 0.4 ? 'shout' : 'atk'; if (kind === 'bird') P.magic = 0;
      }
      break;
    }
    case 'spin': {
      own = true;
      const flipSpin = air && (kind === 'scarf' || kind === 'ember');
      P.hF = { x: w * 0.9, y: H + T * 0.75 }; P.hB = { x: -w * 0.9, y: H + T * 0.75 };
      if (air) { P.fF = { x: w * 0.55, y: H * 0.3 }; P.fB = { x: -w * 0.55, y: H * 0.3 }; }
      if (t < s0) { const k = easeIn(u); P.hF = lerp2({ x: w * 0.2, y: H + T * 0.5 }, P.hF, k); P.hB = lerp2({ x: -w * 0.1, y: H + T * 0.45 }, P.hB, k); P.hy -= H * 0.08 * Math.sin(u * Math.PI); }
      else if (t > e1) { const k = easeIO((t - e1) / Math.max(1, m.total - e1)); P.hF = lerp2(P.hF, { x: w * 0.4, y: H + T * 0.4 }, k); P.hB = lerp2(P.hB, { x: -w * 0.3, y: H + T * 0.35 }, k); }
      if (flipSpin) P.rot = span * TAU;
      else if (ch.look.kind === 'ape' && View.g3d) {                    // Bako : il s'arme à contresens puis part en toupie (bras, jambes et bascule réglés dans beastPose)
        const turns = Math.max(1, Math.round((e1 - s0) / 9));
        P.gth = 1.0 + (t < s0 ? -0.9 * easeOut(u) : t <= e1 ? -0.9 + TAU * turns * span : -0.9 * (1 - easeIO((t - e1) / Math.max(1, m.total - e1))));
        P.spinA = t < s0 ? easeIO(u) : t <= e1 ? 1 : 1 - easeIO(Math.min(1, (t - e1) / Math.max(1, (m.total - e1) * 0.7)));
        P.twist = 0;
      }
      else if (golem && View.g3d) {          // le golem pivote vraiment sur lui-même, bras tendus
        const turns = Math.max(1, Math.round((e1 - s0) / 9));
        P.gth = 0.8 + (t < s0 ? -0.8 * easeOut(u) : t <= e1 ? lerp(-0.8, TAU * turns, span) : 0);
        P.spinK = t < s0 ? easeIn(u) : t <= e1 ? 1 : 1 - easeIO((t - e1) / Math.max(1, m.total - e1));
        P.lean = 0.04; P.twist = 0;
      } else { const c = Math.cos(span * TAU * Math.max(1, Math.round((e1 - s0) / 9))); P.sx = (c < 0 ? -1 : 1) * Math.max(0.28, Math.abs(c)); P.twist = 0; }
      if (kind === 'mage' || kind === 'bird') P.magic = 1.4;
      break;
    }
    case 'clapUp': {                         // face à nous : les bras montent en grand arc de chaque côté et claquent au-dessus de la tête
      own = true;
      const wk = easeOut(Math.min(1, u / 0.5)), k = t < s0 ? easeIn(clamp((u - 0.5) / 0.5, 0, 1)) : 1, back = t > e1 ? easeIO((t - e1) / Math.max(1, m.total - e1)) : 0, live = 1 - back;
      const r0 = P.hF, r1 = P.hB, R = 57, al = lerp(lerp(-1.15, -0.7, wk), Math.PI / 2, k);
      P.gth = 0.8 - 0.8 * Math.min(1, wk * 1.4) * live; P.hy += -H * 0.09 * wk * (1 - k) + 3 * k * live; P.lean = 0.02;
      const c = Math.cos(P.gth), sn = Math.sin(P.gth), lat = R * Math.cos(al) + 3, y = P.hy + T + R * Math.sin(al), fw = w * 0.3;
      P.hF = lerp2({ x: P.hx - c * lat + sn * fw, y }, r0, back); P.hB = lerp2({ x: P.hx + c * lat + sn * fw, y }, r1, back);
      P.zF = sn * lat + c * fw; P.zB = -sn * lat + c * fw; P.zK = live; P.st.hF = P.st.hB = k > 0.6 && !back;
      if (t >= s0 && t < s0 + 8) P.fx = { type: 'clap', x: 6, y: 140, k: (t - s0) / 8, r: 40 };
      break;
    }
    case 'clap': {                           // coup de tonnerre : les deux bras partent loin derrière puis balaient à l'horizontale et claquent devant lui
      own = true;
      const wk = easeOut(Math.min(1, u / 0.42)), k = t < s0 ? easeIn(clamp((u - 0.7) / 0.3, 0, 1)) : 1, back = t > e1 + 6 ? easeIO((t - e1 - 6) / Math.max(1, m.total - e1 - 6)) : 0;
      const r0 = P.hF, r1 = P.hB, open = wk * (1 - k), live = 1 - back, tr = charging ? Math.sin(U.fr * 1.9) * 1.5 : 0;
      P.gth = 0.8 + 0.42 * wk * live - 0.12 * k * live; P.lean = 0.04 - 0.2 * open + 0.16 * k * live; P.hx += w * (-0.1 * open + 0.12 * k * live);
      if (!air) { P.fF = { x: w * (0.3 + 0.2 * k * live), y: 0 }; P.fB = { x: -w * 0.42, y: 0 }; }
      const ga = lerp(lerp(0.35, -0.85, wk), Math.PI / 2, k), R = lerp(54, 62, k), c = Math.cos(P.gth), sn = Math.sin(P.gth), lat = R * Math.cos(ga) + 2, fw = R * Math.sin(ga), y = P.hy + T - 10 + 4 * open + tr;
      P.hF = lerp2({ x: P.hx - c * lat + sn * fw, y }, r0, back); P.hB = lerp2({ x: P.hx + c * lat + sn * fw, y: y + 2 }, r1, back);
      P.zF = sn * lat + c * fw; P.zB = -sn * lat + c * fw; P.zK = live; P.st.hF = P.st.hB = k > 0.6 && !back;
      if (t >= s0 && t < s0 + 9) P.fx = { type: 'clap', x: 62, y: 72, k: (t - s0) / 9, r: 40, wave: 1 };
      break;
    }
    case 'tear': {                           // il s'arrache un bloc de l'épaule, le hisse à deux mains et le lance
      own = true;
      const s1 = m.charge || 22, sx0 = P.hx + Math.sin(P.lean) * T + sk.sh[0] + w * 0.04, sy0 = P.hy + Math.cos(P.lean) * T - 1, top = { x: -12, y: sk.sh[1] + arm * 0.86 }, rel = { x: m.proj.x, y: m.proj.y };
      const a = easeOut(clamp(t / 8, 0, 1)), b = clamp((t - 8) / 5, 0, 1), c = easeIO(clamp((t - 13) / Math.max(1, s1 - 13), 0, 1)), thr = easeIn(clamp((t - s1) / Math.max(1, s0 - s1), 0, 1));
      const r0 = P.hF, r1 = P.hB, brace = { x: w * 0.5, y: P.hy + T * 0.15 };
      P.gth = t < s0 ? 0.8 - 0.3 * a * (1 - c) + 0.2 * c + 0.95 * thr : lerp(1.95, 0.8, easeIO(clamp((t - s0) / Math.max(1, m.total - s0 - 4), 0, 1)));
      if (t < 8) { P.hB = lerp2(r1, { x: sx0, y: sy0 }, a); P.hF = lerp2(r0, brace, a); P.zB = w * 0.28; P.zK = a; P.lean += 0.06 * a; }
      else if (t < s0) {
        const tr = charging ? Math.sin(U.fr * 1.9) * 1.4 : 0;
        let pos = lerp2({ x: sx0 - 5 * b, y: sy0 + 5 * b }, top, c); if (thr > 0) pos = { x: lerp(top.x, rel.x, thr), y: lerp(top.y, rel.y, thr) + Math.sin(thr * Math.PI) * 10 }; pos.y += tr;
        P.hB = { x: pos.x - 7, y: pos.y - 9 }; P.hF = lerp2(brace, { x: pos.x + 9, y: pos.y - 9 }, c); P.st.hF = P.st.hB = c > 0.6;
        P.zB = lerp(w * 0.28, -w * 0.12, c); P.zF = w * 0.14; P.zK = 1;
        P.rock = { x: pos.x, y: pos.y, z: lerp(w * 0.3, 0, c), rot: -1.3 * c - 1.6 * thr, s: 1 + 0.75 * c };
        P.lean = 0.2 - 0.14 * Math.sin(b * Math.PI) * (1 - c) - 0.34 * c * (1 - thr) + 0.34 * thr; P.hx += w * (-0.1 * c * (1 - thr) + 0.2 * thr); if (t < 13) P.ox = Math.sin(t * 2.6) * 1.6;
        if (!air) { P.fF = { x: w * (0.44 + 0.25 * thr), y: 0 }; P.fB = { x: -w * 0.46, y: 0 }; }
        if (t > 8 && t < 20) P.fx = { type: 'chips', x: sx0, y: sy0, k: (t - 8) / 12 };
      } else {
        const k = easeIO(clamp((t - s0) / Math.max(1, m.total - s0 - 4), 0, 1));
        P.hF = lerp2({ x: w * 0.95, y: P.hy + T * 0.45 }, r0, k); P.hB = lerp2({ x: w * 0.7, y: P.hy + T * 0.3 }, r1, k); P.lean = lerp(0.54, 0.2, k); P.hx += w * 0.2 * (1 - k);
        P.zF = w * 0.14; P.zB = -w * 0.12; P.zK = 1 - k;
        if (!air) P.fF = { x: w * (0.44 + 0.25 * (1 - k)), y: 0 };
        P.rock = { gone: 1, grow: easeOut(clamp((t - s0 - 12) / 16, 0, 1)) };
      }
      break;
    }
    case 'flip': P.rot = -span * TAU; P.hF = { x: w * 0.35, y: P.hy + T * 0.6 }; P.hB = { x: -w * 0.4, y: P.hy + T * 0.5 }; if (t < s0 && !air) P.hy -= H * 0.14 * wind; own = true; break;
    case 'ball': U.ball(); P.rot = (t / 12) * TAU; own = true; break;
    case 'tackle': {
      own = true;
      const k = t < s0 ? wind : t <= e1 ? 1 : 1 - easeIO((t - e1) / Math.max(1, m.total - e1));
      if (kind === 'bird') {                 // piqué : corps à l'horizontale, ailes rabattues
        P.lean = 0.15 + 1.1 * k; P.hF = { x: -w * 0.75 * k, y: P.hy + T * (0.25 + 0.3 * k) }; P.hB = { x: -w * (0.3 + 0.6 * k), y: P.hy + T * (0.15 + 0.45 * k) };
        P.fF = { x: lerp(P.fF.x, -w * 0.6, k), y: lerp(P.fF.y, H * 0.7, k) }; P.fB = { x: lerp(P.fB.x, -w * 0.8, k), y: lerp(P.fB.y, H * 0.6, k) }; P.head = 0.5 * k;
      } else {
        if (!air) U.cycle(legL * 0.6, 12, 0.07, 0.2 + 0.55 * k); else P.lean = 0.2 + 0.55 * k;
        P.twist = 0.3 + 0.7 * k; P.head = 0.25 * k;
        if (kind === 'scarf') { P.hF = { x: -w * 0.85, y: H + T * 0.55 }; P.hB = { x: -w * 1.05, y: H + T * 0.4 }; }
        else { P.hF = { x: w * 0.5, y: P.hy + T * 0.55 }; P.hB = { x: -w * 0.5, y: P.hy + T * 0.5 }; }
      }
      break;
    }
    case 'slam': {
      own = true;
      if (View.g3d && ch.look.kind === 'ape') break;                              // en volume, les frappes au sol et le claquement de Bako sont réglés dans beastPose
      const k = t < s0 ? 0 : easeOut(clamp((t - s0 + 3) / 4, 0, 1));
      if (k > 0) { U.crouch(k); P.sy = 1 - 0.1 * k * (1 - span); P.sx = 1 + 0.07 * k * (1 - span); } else { P.hy += H * 0.08 * wind; P.sy = 1 + 0.06 * wind; P.lean = -0.12 * wind; P.head = 0.25 * wind; }
      P.hF = { x: w * lerp(0.3, 0.75, k), y: lerp(P.hy + T * 1.7 * wind, 8, k) }; P.hB = { x: w * lerp(0.1, -0.75, k), y: lerp(P.hy + T * 1.65 * wind, 8, k) };
      break;
    }
    case 'beak': {                           // pic : elle bascule tête en bas, ailes plaquées, bec en avant
      own = true;
      const k = t < s0 ? easeOut(t / Math.max(1, s0)) : t <= e1 ? 1 : 1 - easeIO((t - e1) / Math.max(1, m.total - e1));
      P.lean = 0.15 + 1.1 * k; P.rot = 1.3 * k; P.head = 0.3 * k; P.oy = -ch.h * 0.34 * k;
      P.hF = { x: -w * 0.8 * k, y: P.hy + T * (0.25 + 0.35 * k) }; P.hB = { x: -w * (0.3 + 0.6 * k), y: P.hy + T * (0.15 + 0.5 * k) };
      P.fF = { x: lerp(P.fF.x, -w * 0.7, k), y: lerp(P.fF.y, H * 0.75, k) }; P.fB = { x: lerp(P.fB.x, -w * 0.9, k), y: lerp(P.fB.y, H * 0.65, k) };
      break;
    }
    case 'flurry': {                         // rafale : les deux poings alternent à toute vitesse
      if (t < 27) {
        own = true; const ph = t * 1.57; P.lean = 0.28; P.twist = 0.5 * Math.sin(ph);
        P.hF = { x: P.hx + w * (0.75 + 0.55 * Math.sin(ph)), y: P.hy + T * (0.8 + 0.18 * Math.cos(ph * 0.7)) };
        P.hB = { x: P.hx + w * (0.75 - 0.55 * Math.sin(ph)), y: P.hy + T * (0.62 - 0.18 * Math.cos(ph * 0.7)) };
      }
      break;
    }
    case 'plunge': P.fF = { x: 3, y: -4 }; P.fB = { x: -5, y: 2 }; P.hF = { x: w * 0.5, y: H + T * 1.5 }; P.hB = { x: -w * 0.5, y: H + T * 1.5 }; P.lean = 0; P.sy = 1.08; P.sx = 0.94; own = true; break;
    case 'cast': {                           // lancer : le bras arme derrière puis jaillit
      own = true;
      P.hx += w * 0.1 * d * (air ? 0.5 : 1); P.lean += 0.2 * d; P.twist = clamp(0.3 + 0.7 * d, -0.6, 1);
      P.hF = { x: P.hx + w * (0.35 + 0.72 * d), y: P.hy + T * (0.82 - 0.12 * dn) };
      P.hB = kind === 'bird' ? { x: P.hx + w * (0.2 + 0.7 * d), y: P.hy + T * (0.55 - 0.1 * dn) } : { x: P.hx - w * (0.15 + 0.4 * d), y: P.hy + T * 0.5 };
      if (!air) P.fF = { x: w * (0.4 + 0.25 * dp), y: 0 };
      P.magic = 1 + dp * 0.7 - dn * 0.4; P.wA = lerp(120, 10, (d + 1) / 2) * D2R;
      break;
    }
    case 'windup': {                         // moulinet : le bras tourne autour de l'épaule, de plus en plus vite
      own = true;
      const k = f.store / 110, a = -(f.store * (0.22 + 0.25 * k)), r = sk.armU + sk.armL * 0.7;
      U.stance(false); P.lean = -0.08; P.twist = 0.6;
      P.hF = { x: sk.sh[0] - w * 0.1 + Math.cos(a) * r, y: sk.sh[1] + Math.sin(a) * r }; P.st.hF = true;
      P.hB = { x: w * 0.45, y: H + T * 0.55 }; P.fF = { x: w * 0.5, y: 0 }; P.fB = { x: -w * 0.5, y: 0 };
      P.glow = k * 0.9; P.face = 'focus';
      break;
    }
    case 'headbutt': {                       // se cabre puis abat la tête
      own = true;
      const k = t < s0 ? -easeOut(u) : t <= e1 ? lerp(-1, 1, easeOut(clamp((t - s0 + 4) / 5, 0, 1))) : 1 - easeIO((t - e1) / Math.max(1, m.total - e1));
      U.stance(false); P.lean = 0.1 + (k > 0 ? 0.75 * k : 0.45 * k); P.hx = w * 0.22 * k; P.head = -0.5 * k; P.hy = H * (1 - 0.1 * Math.max(0, k));
      P.hF = { x: w * (0.2 - 0.5 * k), y: P.hy + T * 0.4 }; P.hB = { x: -w * (0.3 + 0.4 * k), y: P.hy + T * 0.45 };
      P.fF = { x: w * (0.4 + 0.2 * Math.max(0, k)), y: 0 };
      break;
    }
    case 'guard': U.crouch(0.2); P.hF = { x: w * 0.42, y: P.hy + T * 0.95 }; P.hB = { x: w * 0.22, y: P.hy + T * 0.55 }; P.wA = 100 * D2R; P.twist = 0.7; P.face = 'focus'; own = true; break;
  }
  if (m.proj && !m.pose && !m.parts.length) { P.hF = { x: lerp(-w * 0.2, w, wind), y: H + T * 0.8 }; }

  // membres pilotés par les trajectoires de frappe
  const byLimb = {};
  let mainP = null;
  for (const p of m.parts) {
    if (p.sw.limb === 'fx') { if (t >= p.s && t <= p.e) P.trails.push({ p, k: 1, k0: 0 }); continue; }
    (byLimb[p.sw.limb] = byLimb[p.sw.limb] || []).push(p);
    if (!mainP || (t > mainP.e && p.s > mainP.s)) mainP = p;
  }
  const shS = { x: sk.sh[0], y: sk.sh[1] };
  const KEY = { hand: 'hF', handB: 'hB', foot: 'fF', footB: 'fB', wpn: 'hF' };
  for (const L in byLimb) {
    const list = byLimb[L];
    let i = list.findIndex(p => t <= p.e); if (i < 0) i = list.length - 1;
    const p = list[i], prev = i > 0 ? list[i - 1] : null;
    const tipOf = (pp, k) => { const q = swingAt(ch, pp.sw, k); return { x: q.tx, y: q.ty }; };
    const rest = L === 'wpn' ? { x: P.hF.x + Math.cos(P.wA) * sk.blade, y: P.hF.y + Math.sin(P.wA) * sk.blade } : P[KEY[L]];
    let tip, active = false, k = 0;
    if (t < p.s) {
      const t0 = prev ? prev.e : 0; k = easeIn((t - t0) / Math.max(1, p.s - t0));
      tip = lerp2(prev ? tipOf(prev, 1) : rest, tipOf(p, 0), k);
    } else if (t <= p.e) {
      k = (t - p.s) / Math.max(1, p.e - p.s); tip = tipOf(p, k); active = true;
      P.trails.push({ p, k, k0: Math.max(0, k - 4.6 / Math.max(1, p.e - p.s)) });
    } else { k = easeIO((t - p.e) / Math.max(1, m.total - p.e)); tip = lerp2(tipOf(p, 1), rest, k); }
    if (p.sw.magic) P.magic = Math.max(P.magic, active ? 1.6 : 1);
    if (L !== 'wpn') { P[KEY[L]] = tip; P.st[KEY[L]] = t >= p.s - 2 && t <= p.e + 3; }
    else {
      const dx = tip.x - shS.x, dy = tip.y - shS.y, dd = Math.hypot(dx, dy) || 1, hl = clamp(dd - sk.blade, 8, arm * 0.94);
      P.hF = { x: shS.x + dx / dd * hl, y: shS.y + dy / dd * hl }; P.wTip = tip; P.wA = Math.atan2(dy, dx); P.st.hF = true;
      if (View.g3d && kind === 'blade') {
        const sg = Math.sign(p.sw.a1 - p.sw.a0), lead = !sg ? 0 : t < p.s ? 0.42 * k : active ? 0.42 * (1 - k * k) : 0, a = Math.atan2(dy, dx) + sg * lead, h2 = hl * (1 - 0.28 * lead);
        P.hF = { x: shS.x + Math.cos(a) * h2, y: shS.y + Math.sin(a) * h2 }; P.wA = Math.atan2(tip.y - P.hF.y, tip.x - P.hF.x);
        if (/smash|air$|special/.test(m.name)) { const px = P.hF.x - Math.cos(P.wA) * 5, py = P.hF.y - Math.sin(P.wA) * 5, ds = Math.hypot(px - shS.x + 4, py - shS.y); P.grip2 = clamp((arm * 1.2 - ds) / (arm * 0.3), 0, 1) * (t > p.e ? 1 - k : 1); P.gripP = { x: px, y: py }; }
      }
    }
  }
  if (!mainP || own) return;

  // dynamique du corps : il accompagne la frappe principale
  const L = mainP.sw.limb, aim = swingAt(ch, mainP.sw, 0.75);
  let cx = aim.tx, cy = aim.ty - (H + T * 0.5); const cd = Math.hypot(cx, cy) || 1; cx /= cd; cy /= cd;
  const g = air ? 0.5 : 1, crouch = m.pose === 'crouch';
  if (L === 'hand' || L === 'handB' || L === 'wpn') {
    const s = (L === 'handB' ? -1 : 1) * (cx < -0.3 ? -1 : 1);
    P.hx += w * (0.2 * dp + 0.12 * dn) * cx * g;
    P.lean += (0.3 * dp + 0.2 * dn) * cx;
    P.twist = clamp(0.3 + s * 0.75 * d, -0.7, 1);
    P.head = -0.1 * dn + 0.25 * Math.max(0, cy) * dp;
    if (cy > 0.6) { P.sy *= 1 + 0.07 * dp; if (!air) P.hy += 3 * dp; P.lean -= 0.14 * dp; }
    if (cy < -0.6 && air) P.lean += 0.25 * dp;
    if (!air && !crouch) {
      P.fF = { x: w * (0.46 + 0.34 * dp * Math.max(0, cx) + 0.1 * dn), y: 0 }; P.fB = { x: -w * (0.42 + 0.1 * dp * Math.max(0, cx)), y: 0 };
      P.hy *= 1 - 0.07 * Math.abs(d) * (1 - Math.max(0, cy));
    }
    const oth = L === 'handB' ? 'hF' : 'hB';
    if (!byLimb[L === 'handB' ? 'hand' : 'handB'] && !(oth === 'hF' && byLimb.wpn)) P[oth] = { x: P.hx - w * 0.48 * cx * d + (oth === 'hF' ? w * 0.15 : -w * 0.1), y: P.hy + T * (0.55 - 0.1 * d) };
  } else {
    const supKey = L === 'foot' ? 'fB' : 'fF', supLimb = L === 'foot' ? 'footB' : 'foot';
    P.hx += w * 0.12 * d * cx * g;
    P.lean += -0.34 * dp * cx - 0.16 * dn * cx;     // le buste part à l'opposé du coup de pied
    P.twist = clamp(0.3 - 0.5 * dp * (cx < 0 ? -1 : 1), -0.6, 1);
    P.head = 0.12 * dp;
    if (!byLimb[supLimb]) {
      if (!air) { if (!crouch) { P[supKey] = { x: -cx * w * 0.14, y: 0 }; P.hy *= 1 - 0.06 * Math.abs(d); } }
      else P[supKey] = { x: -cx * w * 0.22, y: H * (0.38 + 0.12 * dp) };
    }
    if (!byLimb.hand && !byLimb.wpn) P.hF = { x: P.hx + w * (0.42 - 0.5 * cx * dp), y: P.hy + T * 0.8 };
    if (!byLimb.handB) P.hB = { x: P.hx - w * (0.3 + 0.5 * cx * dp), y: P.hy + T * 0.6 };
    if (cy < -0.7 && air) { P.hF.y = P.hy + T * (0.9 + 0.6 * dp); P.hB.y = P.hy + T * (0.8 + 0.6 * dp); P.sy *= 1 + 0.06 * dp; P.lean = 0.05; }
    if (cy > 0.6) P.lean -= 0.1 * dp;
  }
  if (P.grip2) P.hB = lerp2(P.hB, P.gripP, P.grip2);
  // le bassin et l'épaule se rapprochent de la cible pour que le membre l'atteigne
  for (const key of ['hF', 'hB', 'fF', 'fB']) {
    if (!P.st[key] || (key === 'hF' && byLimb.wpn)) continue;
    const up = key[0] === 'h', ox = P.hx + (up ? Math.sin(P.lean) * T + sk.sh[0] : 0), oy = P.hy + (up ? Math.cos(P.lean) * T : 0);
    const dx = P[key].x - ox, dy = P[key].y - oy, dd = Math.hypot(dx, dy), over = dd - (up ? arm : legL) * 1.12;
    if (over > 0) { P.hx += clamp(dx / dd * over, -w * 0.22, w * 0.22); if (air) P.hy += clamp(dy / dd * over, -H * 0.15, H * 0.15); }
  }
}

// ------------------------------------------------ primitives de dessin (y inversé)
function bone(ctx, a, j, b, wd, col) {
  ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  ctx.beginPath(); ctx.moveTo(a.x, -a.y); ctx.lineTo(j.x, -j.y); ctx.lineTo(b.x, -b.y);
  ctx.strokeStyle = OUTLINE; ctx.lineWidth = wd + 3.4; ctx.stroke();
  ctx.strokeStyle = col; ctx.lineWidth = wd; ctx.stroke();
}
// membre en deux tronçons d'épaisseurs différentes, avec reflet
function drawLimb(ctx, a, j, b, w1, w2, col, hi) {
  ctx.lineCap = 'round'; ctx.lineJoin = 'round'; ctx.strokeStyle = OUTLINE;
  ctx.lineWidth = w1 + 3.4; ctx.beginPath(); ctx.moveTo(a.x, -a.y); ctx.lineTo(j.x, -j.y); ctx.stroke();
  ctx.lineWidth = w2 + 3.4; ctx.beginPath(); ctx.moveTo(j.x, -j.y); ctx.lineTo(b.x, -b.y); ctx.stroke();
  ctx.strokeStyle = col;
  ctx.lineWidth = w1; ctx.beginPath(); ctx.moveTo(a.x, -a.y); ctx.lineTo(j.x, -j.y); ctx.stroke();
  ctx.lineWidth = w2; ctx.beginPath(); ctx.moveTo(j.x, -j.y); ctx.lineTo(b.x, -b.y); ctx.stroke();
  if (hi) {
    const o = w2 * 0.2; ctx.strokeStyle = hi; ctx.lineWidth = Math.max(1.2, w2 * 0.24); ctx.beginPath();
    ctx.moveTo(lerp(a.x, j.x, 0.2) - o * 0.5, -(lerp(a.y, j.y, 0.2) + o)); ctx.lineTo(j.x - o * 0.5, -(j.y + o)); ctx.lineTo(lerp(j.x, b.x, 0.8) - o * 0.5, -(lerp(j.y, b.y, 0.8) + o)); ctx.stroke();
  }
}
// tronçon coloré le long d'un membre (manchette, botte, bandage)
function seg(ctx, a, b, k0, k1, wd, col) {
  ctx.lineCap = 'butt'; ctx.strokeStyle = col; ctx.lineWidth = wd; ctx.beginPath();
  ctx.moveTo(lerp(a.x, b.x, k0), -lerp(a.y, b.y, k0)); ctx.lineTo(lerp(a.x, b.x, k1), -lerp(a.y, b.y, k1)); ctx.stroke(); ctx.lineCap = 'round';
}
function blob(ctx, x, y, r, col) {
  ctx.beginPath(); ctx.arc(x, -y, r, 0, TAU); ctx.fillStyle = col; ctx.fill(); ctx.strokeStyle = OUTLINE; ctx.lineWidth = 1.8; ctx.stroke();
}
function dot(ctx, x, y, r, col) { ctx.beginPath(); ctx.arc(x, -y, r, 0, TAU); ctx.fillStyle = col; ctx.fill(); }
function gloss(ctx, x, y, r) { ctx.strokeStyle = 'rgba(255,255,255,0.75)'; ctx.lineWidth = Math.max(1.2, r * 0.3); ctx.lineCap = 'round'; ctx.beginPath(); ctx.arc(x, -y, r, Math.PI * 1.1, Math.PI * 1.55); ctx.stroke(); }
function poly(ctx, pts, col, noLine) {
  ctx.beginPath(); ctx.moveTo(pts[0][0], -pts[0][1]);
  for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], -pts[i][1]);
  ctx.closePath(); ctx.fillStyle = col; ctx.fill();
  if (!noLine) { ctx.strokeStyle = OUTLINE; ctx.lineWidth = 1.8; ctx.lineJoin = 'round'; ctx.stroke(); }
}
function pline(ctx, pts, col, lw) {
  ctx.beginPath(); ctx.moveTo(pts[0][0], -pts[0][1]);
  for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], -pts[i][1]);
  ctx.lineCap = 'round'; ctx.lineJoin = 'round'; ctx.strokeStyle = col; ctx.lineWidth = lw; ctx.stroke();
}
function oline(ctx, pts, col, lw) { pline(ctx, pts, OUTLINE, lw + 3.2); pline(ctx, pts, col, lw); }
// chaussure orientée : à plat au sol, sinon dans le prolongement de la jambe
function shoe(ctx, knee, foot, th, col, sole, flat, len) {
  const dx = foot.x - knee.x, dy = foot.y - knee.y, d = Math.hypot(dx, dy) || 1, sx = dx / d, sy = dy / d;
  let ux = 1, uy = 0;
  if (!flat) { ux = -sy * 0.85 + sx * 0.4; uy = sx * 0.85 + sy * 0.4; const q = Math.hypot(ux, uy) || 1; ux /= q; uy /= q; }
  const L = th * (len || 1.2), nx = flat ? 0 : sx, ny = flat ? -1 : sy;
  const hx = foot.x - ux * th * 0.2, hy = foot.y - uy * th * 0.2, tx = foot.x + ux * L, ty = foot.y + uy * L;
  oline(ctx, [[hx, hy], [tx, ty]], col, th * 0.92);
  if (sole) { const o = th * 0.36; pline(ctx, [[hx + nx * o, hy + ny * o], [tx + nx * o, ty + ny * o]], sole, th * 0.26); }
}
// ruban souple : part de (x, y) dans la direction d0 puis se courbe vers la traînée D
function ribbon(ctx, x, y, d0x, d0y, D, n, sg, w0, w1, col, ph, amp) {
  const A = [], B = [];
  let cx = x, cy = y;
  for (let i = 0; i <= n; i++) {
    const k = i / n, kk = Math.pow(k, 0.6);
    let dx = lerp(d0x, D.x, kk), dy = lerp(d0y, D.y, kk); const d = Math.hypot(dx, dy) || 1; dx /= d; dy /= d;
    const nx = -dy, ny = dx, wv = Math.sin(ph - i * 1.1) * amp * k;
    if (i) { cx += dx * sg + nx * wv; cy += dy * sg + ny * wv; }
    const hw = lerp(w0, w1, k) / 2;
    A.push([cx + nx * hw, cy + ny * hw]); B.push([cx - nx * hw, cy - ny * hw]);
  }
  poly(ctx, A.concat(B.reverse()), col);
  return [cx, cy];
}
// flamme : goutte qui s'étire dans la direction (dx, dy)
function flame(ctx, x, y, r, dx, dy, len, ph, c0, c1) {
  const d = Math.hypot(dx, dy) || 1; dx /= d; dy /= d; const nx = -dy, ny = dx, wob = Math.sin(ph) * r * 0.45;
  const layer = (rr, ll, col) => {
    const tx = x + dx * ll + nx * wob, ty = y + dy * ll + ny * wob;
    ctx.fillStyle = col; ctx.beginPath(); ctx.arc(x, -y, rr, 0, TAU); ctx.fill();
    ctx.beginPath(); ctx.moveTo(x + nx * rr, -(y + ny * rr));
    ctx.quadraticCurveTo(x + dx * ll * 0.5 + nx * rr * 0.9, -(y + dy * ll * 0.5 + ny * rr * 0.9), tx, -ty);
    ctx.quadraticCurveTo(x + dx * ll * 0.5 - nx * rr * 0.9, -(y + dy * ll * 0.5 - ny * rr * 0.9), x - nx * rr, -(y - ny * rr)); ctx.closePath(); ctx.fill();
  };
  layer(r, len, c0); layer(r * 0.62, len * 0.62, c1); layer(r * 0.3, len * 0.3, '#ffffff');
}
// visage (repère de la tête) : œil, sourcil et bouche selon l'expression
function drawFace(ctx, hr, ex, o) {
  o = o || {};
  const x = hr * (o.x || 0.5), y = hr * (o.y || 0.08), er = hr * (o.r || 0.2), brow = o.brow || INK;
  ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  if (ex === 'hurt') {
    pline(ctx, [[x - er, y + er * 1.1], [x + er * 0.7, y], [x - er, y - er * 1.1]], INK, 2);
    if (!o.noMouth) { ctx.fillStyle = '#5b1620'; ctx.beginPath(); ctx.ellipse(hr * 0.56, hr * 0.52, hr * 0.17, hr * 0.24, 0, 0, TAU); ctx.fill(); }
    return;
  }
  if (ex === 'dizzy') {
    pline(ctx, [[x - er, y + er], [x + er, y - er]], INK, 2); pline(ctx, [[x - er, y - er], [x + er, y + er]], INK, 2);
    if (!o.noMouth) pline(ctx, [[hr * 0.3, -hr * 0.5], [hr * 0.48, -hr * 0.42], [hr * 0.66, -hr * 0.52], [hr * 0.84, -hr * 0.44]], INK, 1.6);
    return;
  }
  if (ex === 'ko' || ex === 'blink') {
    pline(ctx, [[x - er, y], [x, y - er * (ex === 'ko' ? 0.5 : 0.15)], [x + er, y]], INK, 1.8);
    if (ex === 'ko' && !o.noMouth) pline(ctx, [[hr * 0.45, -hr * 0.5], [hr * 0.75, -hr * 0.5]], INK, 1.6);
    else if (!o.noMouth) pline(ctx, [[hr * 0.52, -hr * 0.5], [hr * 0.78, -hr * 0.47]], INK, 1.5);
    return;
  }
  if (ex === 'happy') {
    pline(ctx, [[x - er * 1.1, y - er * 0.3], [x, y + er * 0.8], [x + er * 1.1, y - er * 0.3]], INK, 2.2);
    if (!o.noMouth) { ctx.fillStyle = '#5b1620'; ctx.beginPath(); ctx.ellipse(hr * 0.6, hr * 0.46, hr * 0.2, hr * 0.17, 0, 0, Math.PI); ctx.fill(); }
    return;
  }
  const fierce = ex === 'atk' || ex === 'shout' || ex === 'focus' || ex === 'angry';
  if (ex === 'smug') {                         // œil mi-clos, sourcil haussé
    ctx.fillStyle = '#ffffff'; ctx.beginPath(); ctx.ellipse(x, -y + er * 0.35, er * 1.15, er * 0.7, 0, 0, TAU); ctx.fill(); ctx.fillStyle = o.iris || INK; ctx.beginPath(); ctx.ellipse(x + er * 0.35, -y + er * 0.35, er * 0.6, er * 0.6, 0, 0, TAU); ctx.fill();
    pline(ctx, [[x - er * 1.3, y + er * 0.3], [x + er * 1.3, y + er * 0.3]], INK, 2.2); if (!o.noBrow) pline(ctx, [[x - er * 1.2, y + er * 1.5], [x + er * 1.3, y + er * 2.0]], brow, o.browW || 2.2);
    if (!o.noMouth) pline(ctx, [[hr * 0.44, -hr * 0.52], [hr * 0.66, -hr * 0.56], [hr * 0.86, -hr * 0.4]], INK, 2);
    return;
  }
  ctx.fillStyle = '#ffffff'; ctx.beginPath(); ctx.ellipse(x, -y, er * 1.15, er * (fierce ? 1.25 : 1.5), 0, 0, TAU); ctx.fill();
  ctx.fillStyle = o.iris || INK; ctx.beginPath(); ctx.ellipse(x + er * 0.3, -y, er * 0.72, er * (fierce ? 1.05 : 1.2), 0, 0, TAU); ctx.fill();
  ctx.fillStyle = '#ffffff'; ctx.beginPath(); ctx.arc(x + er * 0.05, -(y + er * 0.5), er * 0.3, 0, TAU); ctx.fill();
  if (!o.noBrow && ex === 'worried') pline(ctx, [[x - er * 1.3, y + er * 1.55], [x + er * 1.3, y + er * 2.5]], brow, o.browW || 2.2);
  else if (!o.noBrow) pline(ctx, fierce ? [[x - er * 1.4, y + er * 2.3], [x + er * 1.5, y + er * 1.25]] : [[x - er * 1.3, y + er * 2.0], [x + er * 1.3, y + er * 2.15]], brow, o.browW || 2.2);
  if (o.noMouth) return;
  if (ex === 'shout') { ctx.fillStyle = '#5b1620'; ctx.beginPath(); ctx.ellipse(hr * 0.58, hr * 0.52, hr * 0.2, hr * 0.26, 0.2, 0, TAU); ctx.fill(); ctx.fillStyle = '#ffffff'; ctx.fillRect(hr * 0.44, hr * 0.3, hr * 0.26, hr * 0.09); }
  else if (ex === 'atk') pline(ctx, [[hr * 0.42, -hr * 0.5], [hr * 0.8, -hr * 0.46]], INK, 2.4);
  else if (ex === 'angry') pline(ctx, [[hr * 0.42, -hr * 0.56], [hr * 0.6, -hr * 0.46], [hr * 0.82, -hr * 0.54]], INK, 2.2);
  else if (ex === 'smug') pline(ctx, [[hr * 0.44, -hr * 0.52], [hr * 0.66, -hr * 0.56], [hr * 0.86, -hr * 0.4]], INK, 2);
  else if (ex === 'worried') pline(ctx, [[hr * 0.42, -hr * 0.5], [hr * 0.52, -hr * 0.56], [hr * 0.62, -hr * 0.5], [hr * 0.72, -hr * 0.56], [hr * 0.82, -hr * 0.5]], INK, 1.6);
  else if (ex === 'focus') pline(ctx, [[hr * 0.5, -hr * 0.52], [hr * 0.78, -hr * 0.5]], INK, 1.8);
  else pline(ctx, [[hr * 0.48, -hr * 0.52], [hr * 0.62, -hr * 0.56], [hr * 0.8, -hr * 0.46]], INK, 1.6);
}

// Main spectrale : paume, pouce et quatre doigts qui se referment (grip de 0 à 1), poignet qui s'effiloche.
function ghostHand(ctx, x, y, s, col, grip, fr) {
  ctx.save(); ctx.translate(x, y + Math.sin(fr * 0.2) * 2); ctx.scale(s, s); ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  const al = ctx.globalAlpha, gr = ctx.createRadialGradient(0, 0, 4, 0, 0, 36); gr.addColorStop(0, col); gr.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.globalAlpha = al * 0.4; ctx.fillStyle = gr; ctx.beginPath(); ctx.arc(0, 0, 36, 0, TAU); ctx.fill();
  for (const [lw, cl, a2] of [[9.5, '#10121a', 0.55], [6.5, col, 0.9], [2.5, '#ffffff', 0.7]]) {
    ctx.globalAlpha = al * a2; ctx.strokeStyle = cl; ctx.fillStyle = cl; ctx.lineWidth = lw;
    for (let i = 0; i < 4; i++) { const a = -Math.PI / 2 + (i - 1.5) * 0.26, l = (i === 0 || i === 3 ? 15 : 19) * (1 - 0.6 * grip), bx = (i - 1.5) * 6.6; ctx.beginPath(); ctx.moveTo(bx, -8); ctx.lineTo(bx + Math.cos(a) * l, -8 + Math.sin(a) * l); ctx.stroke(); }
    ctx.beginPath(); ctx.moveTo(-11, 2); ctx.lineTo(-11 - 9 * (1 - grip * 0.7), -5 + 7 * grip); ctx.stroke();
    if (lw > 3) { const e = lw > 8 ? 1.5 : 0; ctx.beginPath(); ctx.moveTo(-13 - e, -9 - e); ctx.lineTo(13 + e, -9 - e); ctx.lineTo(11 + e, 10); ctx.quadraticCurveTo(6, 24 + Math.sin(fr * 0.3) * 3 + e, 2, 12); ctx.quadraticCurveTo(-3, 28 + Math.cos(fr * 0.25) * 3 + e, -6, 12); ctx.quadraticCurveTo(-9, 19 + e, -11 - e, 10); ctx.closePath(); ctx.fill(); }
  }
  ctx.restore();
}

function drawTrails(ctx, f, P, L, zones) {
  const ch = f.ch, hot = ch.heat > 0;
  for (const tr of P.trails) {
    const p = tr.p, sw = p.sw;
    if (p.grab || sw.nofx || (sw.limb === 'fx') !== !!zones) continue;
    const tint = hot && sw.magic ? '#ffd166' : L.accent;
    if (sw.limb === 'fx') {
      const gx = sw.x, gy = -sw.y, r = sw.r;
      const gr = ctx.createRadialGradient(gx, gy, r * 0.1, gx, gy, r * 1.1);
      gr.addColorStop(0, 'rgba(255,255,255,0.75)'); gr.addColorStop(0.55, sw.magic ? tint : 'rgba(255,255,255,0.35)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.save(); ctx.globalAlpha *= sw.magic ? 0.5 : 0.16; ctx.fillStyle = gr; ctx.beginPath(); ctx.arc(gx, gy, r * 1.1, 0, TAU); ctx.fill();
      ctx.globalAlpha = sw.magic ? 0.7 : 0.45; ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 1.8; ctx.lineCap = 'round';
      for (let i = 0; i < 3; i++) { const a = f.mt * 0.7 + i * TAU / 3; ctx.beginPath(); ctx.arc(gx, gy, r * (0.92 - i * 0.14), a, a + 1.5); ctx.stroke(); }
      ctx.restore();
      continue;
    }
    const q1 = swingAt(ch, sw, tr.k), q0 = swingAt(ch, sw, tr.k0);
    ctx.save();
    if (sw.a0 !== sw.a1) {            // balayage : secteur lumineux + fil brillant sur le bord d'attaque
      const r1 = q1.len + sw.r * 0.55, r0 = q1.len * (sw.limb === 'wpn' ? 0.38 : 0.5), ccw = q1.a > q0.a;
      const gr = ctx.createRadialGradient(q1.px, -q1.py, r0, q1.px, -q1.py, r1);
      gr.addColorStop(0, 'rgba(255,255,255,0)'); gr.addColorStop(0.55, 'rgba(255,255,255,0.85)'); gr.addColorStop(1, tint);
      ctx.globalAlpha *= 0.6; ctx.fillStyle = gr; ctx.beginPath();
      ctx.arc(q1.px, -q1.py, r1, -q0.a, -q1.a, ccw); ctx.arc(q1.px, -q1.py, r0, -q1.a, -q0.a, !ccw); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 2.2; ctx.lineCap = 'round'; ctx.beginPath(); ctx.arc(q1.px, -q1.py, r1 - 2, -q0.a, -q1.a, ccw); ctx.stroke();
    } else {                          // estoc : traînée + éclat au bout + traits de vitesse
      const cx = Math.cos(q1.a), sy = Math.sin(q1.a), nx = -sy, ny = cx, r = sw.r;
      const bx = q1.px + cx * q1.len * 0.25, by = q1.py + sy * q1.len * 0.25;
      ctx.globalAlpha *= 0.5; ctx.fillStyle = tint; ctx.beginPath();
      ctx.moveTo(bx, -by); ctx.lineTo(q1.tx + nx * r * 0.8, -(q1.ty + ny * r * 0.8)); ctx.lineTo(q1.tx + cx * r, -(q1.ty + sy * r)); ctx.lineTo(q1.tx - nx * r * 0.8, -(q1.ty - ny * r * 0.8)); ctx.closePath(); ctx.fill();
      const gr = ctx.createRadialGradient(q1.tx, -q1.ty, 0, q1.tx, -q1.ty, r * 1.1);
      gr.addColorStop(0, 'rgba(255,255,255,0.95)'); gr.addColorStop(0.6, tint); gr.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.globalAlpha = Math.min(1, ctx.globalAlpha * 1.2); ctx.fillStyle = gr; ctx.beginPath(); ctx.arc(q1.tx, -q1.ty, r * 0.8, 0, TAU); ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,0.8)'; ctx.lineWidth = 1.6; ctx.lineCap = 'round';
      for (const o of [-0.7, 0.75]) { ctx.beginPath(); ctx.moveTo(bx + nx * r * o, -(by + ny * r * o)); ctx.lineTo(bx + nx * r * o + cx * q1.len * 0.45, -(by + ny * r * o + sy * q1.len * 0.45)); ctx.stroke(); }
    }
    ctx.restore();
  }
}

// Éclairage : le personnage est rendu sur un calque, puis reçoit une lumière haute, une ombre basse et la teinte du décor.
const LIT = { cv: null, ctx: null };
function litBegin(ctx, h, R) {
  const M = ctx.getTransform(), sc = Math.sqrt(Math.abs(M.a * M.d - M.b * M.c)), px = Math.min(380, Math.ceil(R * sc));
  const cx = M.e + M.c * (-h * 0.5), cy = M.f + M.d * (-h * 0.5), x0 = Math.round(cx - px), y0 = Math.round(cy - px), S = px * 2;
  if (!LIT.cv) { LIT.cv = document.createElement('canvas'); LIT.ctx = LIT.cv.getContext('2d'); }
  if (LIT.cv.width < S || LIT.cv.height < S) { LIT.cv.width = LIT.cv.height = S; }
  const o = LIT.ctx; o.setTransform(1, 0, 0, 1, 0, 0); o.globalCompositeOperation = 'source-over'; o.globalAlpha = 1; o.clearRect(0, 0, S, S);
  o.setTransform(M.a, M.b, M.c, M.d, M.e - x0, M.f - y0);
  return { ctx: o, x0, y0, S, cy: cy - y0, hh: h * 0.62 * sc };
}
function litEnd(ctx, lit, light) {
  const o = lit.ctx, S = lit.S; o.setTransform(1, 0, 0, 1, 0, 0); o.globalAlpha = 1; o.globalCompositeOperation = 'source-atop';
  const g1 = o.createLinearGradient(0, lit.cy - lit.hh, 0, lit.cy + lit.hh);
  g1.addColorStop(0, 'rgba(255,255,255,0.2)'); g1.addColorStop(0.38, 'rgba(255,255,255,0)'); g1.addColorStop(0.6, 'rgba(18,14,48,0)'); g1.addColorStop(1, 'rgba(18,14,48,0.36)');
  o.fillStyle = g1; o.fillRect(0, 0, S, S);
  if (light) {                                   // lumière du décor, venue d'un côté
    const lx = S / 2 + light.dir * lit.hh * 1.5, g2 = o.createRadialGradient(lx, lit.cy - lit.hh, 0, lx, lit.cy - lit.hh, lit.hh * 2.4);
    g2.addColorStop(0, light.col); g2.addColorStop(1, 'rgba(0,0,0,0)'); o.globalAlpha = 0.3; o.fillStyle = g2; o.fillRect(0, 0, S, S); o.globalAlpha = 1;
  }
  o.globalCompositeOperation = 'source-over';
  ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.drawImage(LIT.cv, 0, 0, S, S, lit.x0, lit.y0, S, S); ctx.restore();
}

const BUILD = { kael: [0.62, 0.5], ninja: [0.66, 0.5], pirate: [0.72, 0.52], witch: [0.64, 0.5], mech: [0.9, 0.6], monk: [0.72, 0.52], knight: [0.76, 0.54], ranger: [0.64, 0.5], barbar: [0.8, 0.56], arcan: [0.62, 0.5], large: [0.9, 0.6], manqf: [0.62, 0.5], minion: [0.64, 0.5], squel: [0.7, 0.52], necro: [0.66, 0.5], rogue: [0.64, 0.5], imp: [0.62, 0.5], puglin: [0.9, 0.62], pantin: [0.66, 0.5], gorilla: [1.06, 0.7], psy: [0.7, 0.5], robot: [0.74, 0.6], ape: [1.06, 0.7], blade: [0.62, 0.5], brute: [1.0, 0.64], scarf: [0.6, 0.46], mage: [0.56, 0.46], ember: [0.64, 0.48], bird: [0.66, 0.7] };

// Humeur du moment : dépend de ce qui vient d'arriver et du caractère de chacun.
function moodOf(g, f) {
  const p = f.ch.perso; if (!p || !g) return null;
  if (g.over) return g.winner === f.id ? 'happy' : g.winner >= 0 ? 'worried' : null;
  if (f.koT && g.frame - f.koT < 170) return p.onKo;
  if (f.lastHitT && g.frame - f.lastHitT < 80 && f.lastKb > 55) return p.onHit;
  if (p.rage && f.pct >= p.rage) return 'angry';
  if (p.fear && f.pct >= p.fear) return 'worried';
  return null;
}
function drawEmote(ctx, kind, x, y, fr) {
  ctx.save(); ctx.translate(x, y); ctx.lineJoin = 'round'; ctx.lineCap = 'round'; ctx.strokeStyle = OUTLINE; ctx.lineWidth = 2;
  if (kind === 'worried') {                    // goutte de sueur
    const b = (fr % 50) / 50; ctx.translate(0, b * 9); ctx.globalAlpha = 1 - b * b;
    ctx.fillStyle = '#9fdcff'; ctx.beginPath(); ctx.moveTo(0, -9); ctx.quadraticCurveTo(7, 2, 0, 5); ctx.quadraticCurveTo(-7, 2, 0, -9); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#ffffff'; ctx.beginPath(); ctx.arc(-1.5, 0, 1.6, 0, TAU); ctx.fill();
  } else if (kind === 'angry') {               // veine de colère
    const s = 1 + 0.18 * Math.sin(fr * 0.5); ctx.scale(s, s); ctx.strokeStyle = '#ef4444'; ctx.lineWidth = 3;
    for (let i = 0; i < 4; i++) { ctx.rotate(Math.PI / 2); ctx.beginPath(); ctx.moveTo(2.5, 8); ctx.quadraticCurveTo(2.5, 2.5, 8, 2.5); ctx.stroke(); }
  } else if (kind === 'smug' || kind === 'happy') {   // petites étoiles (fierté) ou note de musique (joie)
    if (kind === 'happy') {
      ctx.translate(Math.sin(fr * 0.15) * 3, -Math.abs(Math.sin(fr * 0.1)) * 5); ctx.fillStyle = '#ffffff';
      ctx.beginPath(); ctx.ellipse(-3, 4, 4, 3, -0.4, 0, TAU); ctx.fill(); ctx.stroke(); ctx.lineWidth = 2.5; ctx.strokeStyle = '#ffffff'; ctx.beginPath(); ctx.moveTo(0.5, 3); ctx.lineTo(0.5, -9); ctx.lineTo(7, -6); ctx.stroke();
    } else for (let j = 0; j < 2; j++) {
      const s = (0.6 + 0.4 * Math.abs(Math.sin(fr * 0.12 + j * 1.6))) * (j ? 0.6 : 1), ox = j ? 11 : 0, oy = j ? -7 : 0;
      ctx.fillStyle = '#ffe066'; ctx.beginPath(); for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4, r = (i % 2 ? 2.4 : 7.5) * s; ctx.lineTo(ox + Math.cos(a) * r, oy + Math.sin(a) * r); } ctx.closePath(); ctx.fill(); ctx.stroke();
    }
  }
  ctx.restore();
}

// Effets propres à une pose : éclat d'un claquement de mains, éclats de pierre arrachés.
function drawPoseFx(ctx, fx, L) {
  const k = clamp(fx.k, 0, 1);
  ctx.save(); ctx.translate(fx.x, -fx.y);
  if (fx.type === 'clap') {
    const r = fx.r * (0.35 + 0.9 * easeOut(k));
    ctx.globalAlpha = 0.75 * (1 - k); ctx.strokeStyle = '#fff'; ctx.lineWidth = 3 * (1 - k) + 1; ctx.beginPath(); ctx.arc(0, 0, r, 0, TAU); ctx.stroke();
    ctx.fillStyle = L.accent; ctx.beginPath();
    for (let i = 0; i < 16; i++) { const a = i / 16 * TAU + 0.2, rr = (i & 1 ? 0.3 : 1) * fx.r * (0.5 + 0.5 * easeOut(k)) * (1 - 0.5 * k); ctx.lineTo(Math.cos(a) * rr, Math.sin(a) * rr); }
    ctx.closePath(); ctx.fill(); ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(0, 0, fx.r * 0.3 * (1 - k), 0, TAU); ctx.fill();
    if (fx.wave) { ctx.lineWidth = 6 * (1 - k) + 1; ctx.strokeStyle = '#fff'; for (let i = 0; i < 2; i++) { const d = fx.r * (0.7 + 0.75 * easeOut(k)) - i * 11; ctx.beginPath(); ctx.arc(d - fx.r * 0.9, 0, fx.r * 0.9, -0.6, 0.6); ctx.stroke(); } }
  } else if (fx.type === 'chips' && k > 0) {
    ctx.globalAlpha = 1 - k * k; ctx.fillStyle = '#e8c46a'; ctx.strokeStyle = OUTLINE; ctx.lineWidth = 1.4;
    for (let i = 0; i < 7; i++) { const a = -2.6 + i * 0.75, v = 26 + (i * 37 % 17), x = Math.cos(a) * v * k, y = Math.sin(a) * v * k + 46 * k * k, sz = 2.5 + (i * 13 % 4); ctx.beginPath(); ctx.moveTo(x - sz, y); ctx.lineTo(x, y - sz); ctx.lineTo(x + sz, y + sz * 0.4); ctx.closePath(); ctx.fill(); ctx.stroke(); }
  }
  ctx.restore();
}
function drawFighter(ctx, f, g, opts) {
  if (f.state === 'dead' || f.hidden) return;
  const ch = f.ch, L = colorsOf(f), sk = ch.sk, h = ch.h, w = ch.w, S = f.state, kind = L.kind, fr = g ? g.frame : 0;
  const rs = rstate(f, fr, !!g), P = computePose(f, fr), mood = moodOf(g, f), T = sk.sh[1] - sk.hip[1], th = sk.th, hr = sk.headR, skin = SKIN[kind];
  if (mood && (P.face === 'idle' || (g && g.over && S === 'ground'))) P.face = mood;
  if (S === 'attack' && f.move && f.move.name === 'ledgeAtk' && f.mt < 17 && !(View.g3d && CLIPCHAR[kind] && CLIPCHAR[kind].ownLedge)) {           // remontée en attaque : il se hisse d'un salto par-dessus le rebord et retombe sur le terrain
    const k = f.mt / 17;
    P.ox = -(38 + w * 0.3) * (1 - easeOut(k)); P.oy = h * 0.72 * Math.pow(1 - Math.min(1, k * 1.6), 2) - Math.sin(k * Math.PI) * h * 0.5;
    P.rot = easeIO(clamp((f.mt - 1.5) / 15, 0, 1)) * TAU;
  } else if (S === 'ground' && f.gm === 'stand' && !f.crouch && f.grounded && f.plat && (f.facing > 0 ? f.plat.x2 - f.x : f.x - f.plat.x1) < 5) {
    P.rot = (P.rot || 0) + 0.09 + Math.sin(fr * 0.33) * 0.07;                           // en équilibre au bord : il vacille
  }
  ctx.save(); ctx.translate(f.x, f.y);
  if (f.eat) { ctx.translate(0, -h * 0.4); ctx.scale(1 - f.eat, 1 - f.eat); ctx.translate(0, h * 0.4); }   // happé : il rapetisse en entrant dans la gueule
  if (S === 'buried') { ctx.beginPath(); ctx.rect(-w * 2, -h * 2, w * 4, h * 2 + 1); ctx.clip(); }
  if ((f.invuln > 0 || f.intang) && ((fr >> 1) & 1)) ctx.globalAlpha = 0.45;
  if (f.cloak > 0) ctx.globalAlpha *= f.cloak < 40 ? (f.cloak % 10 < 5 ? 0.5 : 0.16) : 0.16;     // camouflage : une silhouette à peine visible, qui clignote avant de reparaître
  if (f.frozen && S === 'hitstun') ctx.translate(rnd(-4, 4), rnd(-3, 3));
  if (P.glow > 0) ctx.translate(rnd(-1, 1) * Math.min(1.2, 0.4 + P.glow), 0);
  ctx.scale(f.facing, 1);
  ctx.translate(P.ox, P.oy);
  if (P.rot) { ctx.translate(0, -h * 0.5); ctx.rotate(P.rot); ctx.translate(0, h * 0.5); }
  if (P.sx !== 1 || P.sy !== 1) { const cy = f.grounded === false ? -h * 0.5 : 0; ctx.translate(0, cy); ctx.scale(P.sx, P.sy); ctx.translate(0, -cy); }

  // --- squelette
  const ax = Math.sin(P.lean), ay = Math.cos(P.lean), px = ay, py = -ax;
  const hip = { x: P.hx, y: P.hy }, sh = { x: P.hx + ax * T + sk.sh[0], y: P.hy + ay * T };
  const sep = w * (kind === 'brute' ? 0.2 : 0.13) * P.twist;
  const drop = kind === 'brute' ? th * 0.45 : 0;
  const shF = { x: sh.x + px * sep, y: sh.y + py * sep - drop }, shB = { x: sh.x - px * sep - 1, y: sh.y - py * sep - 1 - drop };
  const hipF = { x: hip.x + 2.5, y: hip.y }, hipB = { x: hip.x - 2.5, y: hip.y };
  const hl = P.lean * 0.75, head = { x: sh.x + Math.sin(hl) * sk.headD + 2, y: sh.y + Math.cos(hl) * sk.headD }, ha = P.lean * 0.45 - P.head;
  const armIK = (R, tg, key) => { const d = Math.hypot(tg.x - R.x, tg.y - R.y) || 1; return ik2(R, tg, sk.armU, sk.armL, clamp(-1 - ((tg.x - R.x) / d + 0.1) * 5, -1, 1), P.st[key] ? 1.38 : 0); };
  const lift = th * 0.42;
  const aF = armIK(shF, P.hF, 'hF'), aB = armIK(shB, P.hB, 'hB');
  const lF = ik2(hipF, { x: P.fF.x, y: P.fF.y + lift }, sk.legU, sk.legL, 1, P.st.fF ? 1.38 : 0), lB = ik2(hipB, { x: P.fB.x, y: P.fB.y + lift }, sk.legU, sk.legL, 1, P.st.fB ? 1.38 : 0);
  const rotv = (v, a) => ({ x: Math.cos(a) * v.x - Math.sin(a) * v.y, y: Math.sin(a) * v.x + Math.cos(a) * v.y });
  const D = rotv({ x: rs.dx, y: rs.dy }, P.rot), Dh = rotv(D, ha), cha = Math.cos(ha), sha = Math.sin(ha);
  const flat = f.grounded !== false && !P.rot;
  const c = {
    ctx, f, P, L, sk, fr, rs, th, w, h, T, hr, hip, sh, shF, shB, hipF, hipB, head, ha, aF, aB, lF, lB, S, D, Dh, sp: rs.sp, air: f.grounded === false,
    shW: w * BUILD[kind][0], hipW: w * BUILD[kind][1], flatF: flat && P.fF.y < 1.5, flatB: flat && P.fB.y < 1.5,
    tp: (u, v) => [hip.x + (sh.x - hip.x) * v + px * u, hip.y + (sh.y - hip.y) * v + py * u],
    hp: (x, y) => ({ x: head.x + cha * x + sha * y, y: head.y - sha * x + cha * y }),
  };

  // --- lueur de charge
  if (P.glow > 0) {
    const r = h * (0.5 + 0.25 * Math.min(1, P.glow)), gr = ctx.createRadialGradient(0, -h * 0.5, r * 0.2, 0, -h * 0.5, r);
    gr.addColorStop(0, 'rgba(255,255,255,0)'); gr.addColorStop(0.7, L.accent); gr.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.save(); ctx.globalAlpha *= 0.08 + 0.06 * Math.sin(fr * 0.8) + 0.12 * Math.min(1, P.glow); ctx.fillStyle = gr; ctx.beginPath(); ctx.arc(0, -h * 0.5, r, 0, TAU); ctx.fill(); ctx.restore();
  }

  // --- personnage, de l'arrière vers l'avant ; avec l'éclairage, il est d'abord dessiné à part puis ombré d'un bloc
  const use3 = !!(View.g3d && SKIN3D[kind] && g3init() && SKIN3D[kind](c) !== false);
  if (use3) { g3flush(ctx, Math.max(h * 1.55, ch.range * 1.5 + 30), h * 0.5, f.flash > 0 ? f.flash / 8 * 0.6 : 0); if (kind !== 'blade' && kind !== 'brute' && kind !== 'gorilla' && kind !== 'pantin' && !CLIPCHAR[kind]) { c.g3 = true; skin.front(c); } }
  else {
  const main = ctx, lit = View.lit && g && typeof document !== 'undefined' ? litBegin(ctx, h, Math.max(h * 1.55, ch.range * 1.5 + 30)) : null;
  if (lit) { ctx = lit.ctx; c.ctx = ctx; }
  skin.back(c);
  skin.arm(c, aB, shB, false);
  skin.leg(c, lB, hipB, false);
  if (skin.legsUnder) skin.leg(c, lF, hipF, true);
  skin.torso(c);
  if (!skin.legsUnder) skin.leg(c, lF, hipF, true);
  if (skin.neck) bone(ctx, { x: sh.x + 1, y: sh.y - 2 }, head, head, th * 0.6, skin.neck(L));
  ctx.save(); ctx.translate(head.x, -head.y); ctx.rotate(ha); skin.head(c); ctx.restore();
  skin.arm(c, aF, shF, true);
  skin.front(c);
  if (lit) { ctx = main; c.ctx = main; litEnd(main, lit, View.light); }
  }

  // --- jet de flammes (souffle) : un cône animé qui part de la main
  if (S === 'attack' && f.move && f.move.jet && f.mt >= f.move.jet[0] && f.mt <= f.move.jet[1] && f.heat > 0) {
    const t0 = f.move.jet[0], k = clamp((f.mt - t0) / 6, 0, 1) * clamp((f.move.jet[1] - f.mt + 3) / 6, 0, 1), J = f.move.jet, ox = J.length > 2 ? J[2] : aF.e.x + 4, oy = J.length > 2 ? -J[3] : -(aF.e.y + 2), len = 150 * k;
    for (const [wd, a, col] of [[34, 0.5, L.accent], [24, 0.75, '#ffd166'], [12, 0.95, '#ffffff']]) {
      ctx.save(); ctx.globalAlpha *= a; ctx.fillStyle = col; ctx.beginPath(); ctx.moveTo(ox, oy - 3);
      for (let i = 1; i <= 8; i++) { const q = i / 8, wob = Math.sin(fr * 0.9 + i * 1.3 + wd) * 5 * q; ctx.lineTo(ox + len * q, oy - (3 + wd * q * (1 - q * 0.25)) + wob); }
      ctx.quadraticCurveTo(ox + len * 1.12, oy + Math.sin(fr * 0.7) * 6, ox + len, oy + wd * 0.75);
      for (let i = 7; i >= 0; i--) { const q = i / 8, wob = Math.sin(fr * 0.8 + i * 1.7 + wd) * 5 * q; ctx.lineTo(ox + len * q, oy + (3 + wd * q * (1 - q * 0.25)) + wob); }
      ctx.closePath(); ctx.fill(); ctx.restore();
    }
  }

  // --- poigne spectrale : la main de Mio apparaît à distance, puis tient et soulève sa prise
  if (S === 'attack' && f.move && f.move.ghost && f.mt >= f.move.ghost[0] && f.mt <= f.move.ghost[1]) {
    const gh = f.move.ghost, k = clamp((f.mt - gh[0]) / 6, 0, 1) * clamp((gh[1] - f.mt) / 5, 0, 1), p0 = f.move.parts[0];
    ctx.save(); ctx.globalAlpha *= k; ghostHand(ctx, gh[2], -gh[3] + (1 - k) * 14, 1.25, L.accent, f.mt >= p0.s ? clamp((f.mt - p0.s) / 4, 0, 1) : 0, fr); ctx.restore();
  }
  if (S === 'throw' && f.throwDir === 'cmd' && f.cmd && f.cmd.far && f.t < 24) {
    const k = Math.min(1, f.t / 12), lift = 26 * (1 - (1 - k) * (1 - k)), v = f.grabbed, vh = v ? v.ch.h : 80;
    ctx.save(); ctx.globalAlpha *= f.t < 12 ? 1 : clamp((24 - f.t) / 12, 0, 1); ghostHand(ctx, (f.farX - f.x) * f.facing, (f.farY - f.y) - lift - vh * 0.42, 1.5, L.accent, f.t < 12 ? 1 : 0.2, fr); ctx.restore();
  }
  // --- scie : un disque denté qui tourne au bout du bras
  if (S === 'attack' && f.move && f.move.saw && f.mt >= f.move.saw[0] && f.mt <= f.move.saw[1]) {
    const sx = aF.e.x + 14, sy = -aF.e.y, R = 22;
    ctx.save(); ctx.translate(sx, sy); ctx.rotate(fr * 0.9);
    ctx.fillStyle = '#cbd5e1'; ctx.strokeStyle = OUTLINE; ctx.lineWidth = 2.5; ctx.beginPath();
    for (let i = 0; i < 20; i++) { const a = i / 20 * TAU, r = i % 2 ? R : R - 7; ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r); }
    ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.fillStyle = L.accent; ctx.beginPath(); ctx.arc(0, 0, 6, 0, TAU); ctx.fill(); ctx.stroke(); ctx.restore();
    ctx.strokeStyle = 'rgba(255,255,255,0.6)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(sx, sy, R + 4, fr * 0.5, fr * 0.5 + 1.4); ctx.stroke();
  }
  // --- treuil : le câble relie la pince de Tic à la cible qu'il ramène
  if (S === 'holding' && f.reel && f.grabbed) {
    const v = f.grabbed, tx = (v.x - f.x) * f.facing - v.ch.w * 0.3, ty = (v.y - v.ch.h * 0.55) - f.y, hx = aF.e.x, hy = -aF.e.y;
    ctx.lineCap = 'round'; ctx.strokeStyle = OUTLINE; ctx.lineWidth = 5; ctx.beginPath(); ctx.moveTo(hx, hy); ctx.quadraticCurveTo((hx + tx) / 2, (hy + ty) / 2 + Math.sin(fr * 1.3) * 3, tx, ty); ctx.stroke();
    ctx.strokeStyle = L.accent; ctx.lineWidth = 2.4; ctx.setLineDash([6, 5]); ctx.lineDashOffset = fr * 5; ctx.stroke(); ctx.setLineDash([]);
    for (const s of [-1, 1]) { ctx.strokeStyle = OUTLINE; ctx.lineWidth = 6; ctx.beginPath(); ctx.moveTo(tx - 4, ty); ctx.quadraticCurveTo(tx + 8, ty + s * 16, tx + 20, ty + s * 9); ctx.stroke(); ctx.strokeStyle = L.skin; ctx.lineWidth = 3; ctx.stroke(); }
    ctx.fillStyle = '#ffffff'; ctx.globalAlpha = 0.5 + 0.5 * Math.sin(fr * 1.7); ctx.beginPath(); ctx.arc(tx, ty, 5, 0, TAU); ctx.fill(); ctx.globalAlpha = 1;
  }
  // --- grappin : un câble tendu de la pince jusqu'au crochet
  if (S === 'attack' && f.move && f.move.tether && f.mt >= f.move.tether[0] && f.mt <= f.move.tether[1]) {
    const p0 = f.move.parts[0], k = clamp((f.mt - p0.s) / (p0.e - p0.s), 0, 1) * clamp((f.move.tether[1] - f.mt) / 6, 0, 1), q = swingAt(ch, p0.sw, k), tx = Math.max(aF.e.x + 6, q.tx * (f.mt > p0.e ? k : 1)), ty = -aF.e.y;
    ctx.strokeStyle = OUTLINE; ctx.lineWidth = 5; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(aF.e.x, ty); ctx.lineTo(tx, ty + Math.sin(fr * 0.8) * 2); ctx.stroke();
    ctx.strokeStyle = shade(L.dark, 0.4); ctx.lineWidth = 2.4; ctx.setLineDash([5, 4]); ctx.stroke(); ctx.setLineDash([]);
    for (const s of [-1, 1]) { ctx.strokeStyle = OUTLINE; ctx.lineWidth = 6; ctx.beginPath(); ctx.moveTo(tx, ty); ctx.quadraticCurveTo(tx + 10, ty + s * 12, tx + 18, ty + s * 5); ctx.stroke(); ctx.strokeStyle = L.skin; ctx.lineWidth = 3; ctx.stroke(); }
  }

  // --- traînées de frappe, armure, contre
  if (P.fx) drawPoseFx(ctx, P.fx, L);
  if (P.trails.length) drawTrails(ctx, f, P, L);
  const m = f.move;
  if (S === 'attack' && m) {
    if (f.armor && !(f.move && f.move.brace)) { ctx.strokeStyle = '#ffb347'; ctx.lineWidth = 2; ctx.globalAlpha = 0.28 + 0.12 * Math.sin(fr * 0.6); ctx.setLineDash([10, 14]); ctx.lineDashOffset = -fr * 2; ctx.beginPath(); ctx.ellipse(0, -h * 0.5, w * 0.95, h * 0.62, 0, 0, TAU); ctx.stroke(); ctx.setLineDash([]); }
    if (m.counter && f.mt >= m.counter[0] && f.mt <= m.counter[1]) {
      ctx.strokeStyle = '#fbbf24'; ctx.lineWidth = 3; ctx.globalAlpha = 0.8; ctx.beginPath(); ctx.arc(0, -h * 0.5, h * 0.62, fr * 0.2, fr * 0.2 + 4.5); ctx.stroke();
      ctx.globalAlpha = 0.5; ctx.lineWidth = 1.6; ctx.beginPath(); ctx.arc(0, -h * 0.5, h * 0.52, -fr * 0.3, -fr * 0.3 + 3.5); ctx.stroke();
    }
  }
  ctx.restore();
  if (P.trails.length) { ctx.save(); ctx.translate(f.x, f.y); ctx.scale(f.facing, 1); drawTrails(ctx, f, P, L, true); ctx.restore(); }   // zones : hors de la rotation du corps, là où elles frappent vraiment

  // --- flash blanc à l'impact
  if (f.flash > 0 && !use3) {
    ctx.save(); ctx.globalAlpha = f.flash / 8 * 0.5; ctx.fillStyle = '#ffffff';
    ctx.beginPath(); ctx.ellipse(f.x, f.y - h * 0.5, w * 0.75, h * 0.55, 0, 0, TAU); ctx.fill(); ctx.restore();
  }
  // --- bouclier
  if (S === 'shield' || S === 'shieldstun') {
    const r = h * 0.66 * (0.45 + 0.55 * Math.max(0, f.shield) / K.SHIELD_MAX);
    ctx.save(); ctx.globalAlpha = 0.42; ctx.fillStyle = SLOT_COLORS[f.id % 4]; ctx.beginPath(); ctx.arc(f.x, f.y - h * 0.5, r, 0, TAU); ctx.fill();
    ctx.globalAlpha = 0.9; ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 2.5; ctx.stroke();
    ctx.globalAlpha = 0.5; ctx.beginPath(); ctx.arc(f.x - r * 0.3, f.y - h * 0.5 - r * 0.3, r * 0.3, 0, TAU); ctx.fillStyle = '#ffffff'; ctx.fill(); ctx.restore();
  }
  if (S === 'stun' && f.snare) { ctx.save(); ctx.translate(f.x, f.y + 1); trapJaws(ctx, 0.12 + 0.05 * Math.sin(fr * 0.5), '#f472b6', 0); ctx.restore(); }   // pris au piège : les mâchoires serrent la cheville
  else if (S === 'stun') {
    ctx.fillStyle = '#ffe066';
    for (let i = 0; i < 3; i++) { const a = fr * 0.12 + i * TAU / 3; ctx.beginPath(); ctx.arc(f.x + Math.cos(a) * w * 0.7, f.y - h * 1.12 + Math.sin(a) * 6, 5, 0, TAU); ctx.fill(); }
  }
  if (S === 'respawn') { ctx.fillStyle = 'rgba(255,255,255,0.85)'; rr(ctx, f.x - 60, f.y, 120, 10, 5); ctx.fill(); }
  if (mood && g && (S === 'ground' || S === 'air' || S === 'taunt' || S === 'shield')) drawEmote(ctx, mood, f.x - f.facing * w * 0.55, f.y - h - 6 - (kind === 'mage' ? 18 : 0), fr + f.id * 17);
  // --- étiquette du joueur
  if (!opts || !opts.noTag) {
    const col = SLOT_COLORS[f.id % 4], ty = f.y - h - 26 - (kind === 'mage' ? 22 : kind === 'blade' || kind === 'scarf' ? 0 : 10) + (f.lying ? h * 0.5 : 0);
    ctx.font = font(15, 900); ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    const label = View.tags ? View.tags[f.id] : f.kind === 'cpu' ? 'ORDI' : 'J' + (f.id + 1);
    ctx.lineWidth = 4; ctx.strokeStyle = 'rgba(0,0,0,0.6)'; ctx.strokeText(label, f.x, ty); ctx.fillStyle = col; ctx.fillText(label, f.x, ty);
    ctx.beginPath(); ctx.moveTo(f.x - 6, ty + 10); ctx.lineTo(f.x + 6, ty + 10); ctx.lineTo(f.x, ty + 18); ctx.closePath(); ctx.fill();
  }
  // --- mode mise au point : zones de collision
  if (View.debug && g) {
    ctx.save(); ctx.lineWidth = 1.5; ctx.strokeStyle = 'rgba(80,255,120,0.9)';
    const hw = f.lying ? h * 0.45 : w / 2, hh = f.lying ? h * 0.32 : f.crouch ? h * 0.65 : h;
    ctx.strokeRect(f.x - hw, f.y - hh, hw * 2, hh);
    if (S === 'attack' && m) {
      ctx.fillStyle = 'rgba(255,40,40,0.4)'; const cs = [];
      for (const p of m.parts) if (!p.fxOnly && f.mt >= p.s && f.mt <= p.e) partCircles(ch, p, f.mt, cs);
      for (const q of cs) { ctx.beginPath(); ctx.arc(f.x + q.x * f.facing, f.y - q.y, q.r, 0, TAU); ctx.fill(); }
    }
    ctx.restore();
  }
}

function drawPortrait(ctx, ch, alt, x, y, size, face) {
  const f = { ch, alt, x: 0, y: 0, vx: 0, vy: 0, lvx: 0, lvy: 0, facing: face || 1, grounded: true, state: 'ground', gm: 'stand', t: 0, id: 0, invuln: 0, flash: 0, move: null, shield: 50, charge: 0 };
  ctx.save(); ctx.translate(x, y); const s = size / ch.h; ctx.scale(s, s);
  drawFighter(ctx, f, null, { noTag: true }); ctx.restore();
}
