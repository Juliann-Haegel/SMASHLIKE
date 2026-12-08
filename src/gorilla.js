// ============================================================
//  GORILLE cuirassé : modèle importé joué avec ses propres animations.
//  Chaque état du jeu et chaque coup lit un passage d'une animation (30 images/s) ; les poses s'enchaînent en fondu.
// ============================================================
const GOR = { look: [1, 1.12, 1.0], shade: 0.62, ol: 0.35, st: new WeakMap(), tmp: null, moves: {} };

// Repère du jeu pour une pose : échelle, lacet (π/2 = profil), bascule dans le plan de l'écran autour du bassin, décalage.
function gorG(h, A, m) {
  const s = h / 1.7 * (A.scale || 1), yaw = A.yaw === undefined ? 1.05 : A.yaw, cy = Math.cos(yaw), sy = Math.sin(yaw), c = m.an.clips[A.clip], T = m.an.tr.length;
  const ax = A.ax !== undefined ? A.ax : c ? c.t[0] : 0, az = A.az !== undefined ? A.az : c ? c.t[2] : 0;
  let L = [cy * s, 0, sy * s, 0, s, 0, -sy * s, 0, cy * s], t = [-(L[0] * ax + L[2] * az) + (A.ox || 0), A.oy || 0, -(L[6] * ax + L[8] * az)];
  if (A.pitch) {                                                             // bascule autour d'un point à mi-hauteur
    const a = A.pitch, ca = Math.cos(a), sa = Math.sin(a), R = [ca, -sa, 0, sa, ca, 0, 0, 0, 1], py = A.py === undefined ? h * 0.45 : A.py;
    L = m3mul(R, L); const x = t[0], y = t[1] - py; t = [ca * x - sa * y, sa * x + ca * y + py, t[2]];
  }
  return { L, t };
}

// Dessin d'un combattant joué par les animations de son modèle. O : réglages du personnage (aspect, état du fondu, os…).
function clipSkin(c, m, O) {
  const f = c.f, A = (f && f.dbgAnim) || c.P.anim || { clip: O.idle[0], f: O.idle[1], key: 'x' }, buf = k => O[k] || (O[k] = g3poseNew(m));
  let st = f ? O.st.get(f) : null; if (f && !st) { st = { key: null, last: g3poseNew(m), from: g3poseNew(m), bt: 0, bn: 0, fr: -9 }; O.st.set(f, st); }
  const tg = g3pose(m, A.clip, A.f, buf('tmp'), A.loop, A.ramp);
  // la pose est exprimée autour du point d'ancrage de son animation : le bassin est ramené à l'origine avant mélange
  const hip = m.an.tr[0] * 3, hz = m.an.hz, cl = m.an.clips[A.clip]; tg.t[hip] -= A.ax !== undefined ? A.ax : cl.t[0]; tg.t[hip + hz] -= A.az !== undefined ? A.az : cl.t[hz];
  if (A.hy !== undefined) tg.t[m.id[O.hips] * 3 + m.an.up] = A.hy;
  if (A.mix) {
    const X = A.mix, o = g3pose(m, X.clip, X.f, buf('tmp2'), X.loop, X.ramp), c2 = m.an.clips[X.clip];
    o.t[hip] -= X.ax !== undefined ? X.ax : c2.t[0]; o.t[hip + hz] -= X.az !== undefined ? X.az : c2.t[hz]; g3poseMix(tg, o, X.k, tg);
  }
  let out = tg;
  if (st && !(f && f.dbgAnim)) {
    const gap = c.fr - st.fr; if (gap > 3 || gap < 0) { st.key = A.key; st.bn = 0; }
    if (st.key !== A.key) { st.from.q.set(st.last.q); st.from.t.set(st.last.t); st.bt = 0; st.bn = A.blend === undefined ? 6 : A.blend; st.key = A.key; }
    if (gap > 0) st.bt += Math.min(gap, 2);
    if (st.bn > 0 && st.bt < st.bn) out = g3poseMix(st.from, tg, easeIO(st.bt / st.bn), st.last); else { st.last.q.set(tg.q); st.last.t.set(tg.t); out = st.last; }
    st.fr = c.fr;
  }
  const part = (src, re, key) => {                                         // certains os prennent la pose d'une autre animation
    const cp = buf('tmp3'); if (out !== cp) { cp.q.set(out.q); cp.t.set(out.t); out = cp; }
    for (const n of O[key] || (O[key] = m.names.map((n, i) => (re.test(n) ? i : -1)).filter(i => i >= 0))) for (let e = 0; e < 4; e++) out.q[n * 4 + e] = src.q[n * 4 + e];
  };
  if (A.legs) part(g3pose(m, O.legs.clip, O.legs.f, buf('tmp2'), false, 3), O.legRe, 'legBones');   // coup aérien : les jambes quittent leur appui au sol pour une pose de saut
  if (A.arms) part(g3pose(m, A.arms.clip, A.arms.f, buf('tmp2')), O.armRe, 'armBones');             // les bras jouent une autre animation que le corps
  if (A.turn) { if (out !== O.tmp3) { const cp = buf('tmp3'); cp.q.set(out.q); cp.t.set(out.t); out = cp; } for (const q of A.turn) g3poseTurn(m, out, q[0], q[1], q[2]); }
  const G = gorG(c.h * (O.k || 1), Object.assign({}, A, { ax: 0, az: 0 }), m);
  O.A = A; g3poseApply(m, out, G, O);
  if (A.hide) { const M = m.mats; for (const n of A.hide) { const j = m.id[n] * 12; for (const e of [0, 1, 2, 4, 5, 6, 8, 9, 10]) M[j + e] = 0; } g3skin(m); }   // accessoire lancé ou rangé : ses sommets sont ramenés en un point
  const shift = (dx, dy) => { const M = m.mats; for (let j = 0; j < m.names.length; j++) { M[j * 12 + 3] += dx; M[j * 12 + 7] += dy; } G.t[0] += dx; G.t[1] += dy; g3skin(m); };
  if (A.hang) { const p = g3jointAt(m, O.hand, G); shift(A.hang[0] - p[0], A.hang[1] - p[1] - c.h * 0.06); }      // suspendu au rebord : la main levée est amenée sur le rebord
  if (A.floor !== undefined) {                                             // pose couchée ou glissée : rien ne passe sous le sol
    let lo = 1e9; const V = m.out; for (let i = 1, n = m.nv * 6; i < n; i += 6) if (V[i] < lo) lo = V[i];
    if (lo < A.floor || A.sit) shift(0, A.floor - lo);
  }
  O.G = G; O.m = m; if (O.after) O.after(c, m, G, A);
}
Object.assign(GOR, { idle: ['Attack', 70], hips: 'Hips', hand: 'RightHand', legs: { clip: 'slide_right', f: 6 }, legRe: /UpLeg|Leg|Foot|Toe/, armRe: /Shoulder|Arm|Hand/ });
SKIN3D.gorilla = function (c) { const m = g3model('gorilla'); if (!m) return false; clipSkin(c, m, GOR); };

// ---------- Passages d'animation de chaque coup : [image du jeu, image de l'animation] ----------
// s0 : image de frappe telle qu'écrite dans le kit (les attaques puissantes sont décalées au chargement, les repères suivent).
// ramp : 1 retire l'avancée d'ensemble de l'animation, 3 garde le bassin sur place.  legs : en l'air, les jambes prennent une pose de saut.
GOR.moves = {
  jab: { clip: 'Punch_Combo_1', blend: 3, k: [[0, 12], [4, 18.5], [7, 20.2], [22, 12.5]] },
  jab2: { clip: 'Punch_Combo_1', blend: 3, k: [[0, 21.5], [5, 25.5], [8, 28], [11, 32.5], [14, 34.5], [17, 39.5], [21, 41.5], [36, 48]] },
  ftilt: { clip: 'Spartan_Kick', k: [[0, 7], [8, 18.3], [12, 21.5], [34, 36]] },
  utilt: { clip: 'Attack', k: [[0, 3], [7, 10], [13, 19], [20, 22], [34, 5]] },
  dtilt: { clip: 'Axe_Spin_Attack', out: 9, dy: -1.1, k: [[0, 19.5], [7, 25.5], [10, 28.5], [28, 32]] },
  dash: { clip: 'slide_right', ramp: 3, floor: 0, out: 8, k: [[0, 13.5], [7, 17], [26, 32], [46, 50]] },
  fsmash: { clip: 'Double_Combo_Attack', s0: 14, out: 18, k: [[0, 0], [9, 10], [14, 17.5], [18, 21.5], [30, 24], [52, 26]] },
  usmash: { clip: 'Double_Combo_Attack', ramp: 3, s0: 12, out: 12, k: [[0, 26.5], [6, 29.5], [12, 33.5], [17, 38.5], [24, 43], [50, 53]] },
  dsmash: { clip: 'Attack', s0: 13, out: 10, k: [[0, 8], [8, 22], [13, 30.5], [16, 34], [26, 40], [54, 60]] },
  nair: { clip: 'Axe_Spin_Attack', legs: 1, out: 12, k: [[0, 15], [7, 23.5], [12, 29], [18, 41], [26, 47], [46, 58]] },
  fair: { clip: 'Left_Hook_from_Guard', legs: 1, out: 10, k: [[0, 1], [8, 7], [12, 10], [19, 14], [38, 24]] },
  bair: { clip: 'Double_Combo_Attack', ramp: 3, legs: 1, out: 10, k: [[0, 53], [8, 58], [14, 64], [22, 70], [38, 80]] },
  uair: { clip: 'slide_right', ramp: 3, out: 10, k: [[0, 1], [6, 5], [10, 8], [14, 9], [34, 2]] },
  dair: { clip: 'Attack', legs: 1, out: 12, k: [[0, 6], [7, 19], [11, 31.4], [13, 33], [18, 34.5], [28, 38], [48, 44]] },
  nspecial: { clip: 'Attack', out: 10, k: [[0, 8], [12, 22], [18, 30.5], [21, 34], [32, 40], [50, 60]] },                 // secousse : le poing s'abat au sol
  dspecial: { clip: 'Block1', blend: 3, out: 8, rise: [[0, 0], [5, 20], [10, 0], [15, 22], [21, 0], [38, 0]], k: [[0, 26], [6, 31], [14, 33], [24, 40], [38, 52]] },   // jeu de jambes : deux sautillements en garde
  grab: { clip: 'Punch_Combo_1', blend: 4, k: [[0, 12], [8, 18.5], [12, 20], [36, 12]] },
  dashGrab: { clip: 'Punch_Combo_1', blend: 4, k: [[0, 12], [11, 18.5], [14, 20], [44, 12]] },
  ledgeAtk: { clip: 'Punch_Combo_1', k: [[0, 21.5], [24, 25.5], [27, 28], [54, 21.5]] },
  getupAtk: { clip: 'Attack', k: [[0, 44], [10, 26], [18, 31.5], [23, 34], [46, 58]] },
};
function gorTime(tb, m, mt) {
  const k = tb.k, d = tb.s0 !== undefined && m.parts.length ? m.parts[0].s - tb.s0 : 0, g = i => (i === 0 ? 0 : k[i][0] + d);
  let i = 0; while (i < k.length - 2 && mt > g(i + 1)) i++;
  const a = g(i), b = g(i + 1); return lerp(k[i][1], k[i + 1][1], clamp((mt - a) / Math.max(1, b - a), 0, 1));
}

// ---------- État du jeu → pose ----------
function gorPose(P, f, U, fr) {
  const ch = f.ch, h = ch.h, w = ch.w, S = f.state, t = f.t, m = f.move, air = !f.grounded, Y = 1.2;
  P.rot = 0; P.sx = 1; P.sy = 1; if (S === 'down' || S === 'downbound' || S === 'getup') { P.ox = 0; P.oy = 0; }   // couché : l'animation et le calage au sol s'en chargent
  let A, th = Y, key = S;
  const an = (clip, cf, o) => Object.assign({ clip, f: cf }, o), idle = () => an('Attack', 82 + 1.6 * Math.sin(fr * 0.045 + f.id), { turn: [['Spine1', [1, 0, 0], 0.025 * Math.sin(fr * 0.06 + f.id)]] });
  // en l'air : bond bras écartés, qui s'étire bras levé à mesure que la chute s'accélère
  const fall = () => an('Running', 11.4, { ramp: 3, blend: 6, mix: { clip: 'Upside_Down_Rope_Hang_2', f: 13.2, ax: 0, az: -0.46, k: 0.5 * easeIO(clamp(((f.vy || 0) + 2) / (ch.fall + 2), 0, 1)) } });
  const tuck = { clip: 'Upside_Down_Rope_Hang_2', f: 9.5 };
  switch (S) {
    case 'ground':
      if (f.crouch) { A = an('Attack', 47); key = 'crouch'; th = 0.95; }
      else if (f.gm === 'walk') { A = an('Walking', f.x * f.facing / 120 * 31, { loop: true }); key = 'walk'; }
      else if (f.gm === 'dash' || f.gm === 'run') { A = an('Running', f.x * f.facing / 200 * 19, { loop: true, pitch: -0.1 }); key = 'run'; th = Y + 0.12; }
      else if (f.gm === 'turn') { A = idle(); th = 0.3; key = 'turn'; }
      else if (f.gm === 'brake') { A = an('Attack', 60, { pitch: 0.16 }); key = 'brake'; }
      else { A = idle(); key = 'stand'; th = 0.8; }
      break;
    case 'jumpsquat': A = an('Attack', 46, { blend: 3 }); break;
    case 'lag': A = an('Upside_Down_Rope_Hang_2', 19, { blend: 4 }); break;
    case 'air':
      if (f.tumble) { A = an('Fall2', fr * 0.4, { loop: true, pitch: fr * 0.16 * (f.vx * f.facing >= 0 ? -1 : 1), py: h * 0.5 }); key = 'tumble'; }
      else if (f.fxJ > 0) { const k = 1 - f.fxJ / 14; A = an('Attack', 47, { hy: 0.85, pitch: -easeIO(clamp(k, 0, 1)) * TAU, py: h * 0.5, blend: 4 }); key = 'flip'; }
      else { A = fall(); key = 'air'; }
      break;
    case 'helpless': A = an('Upside_Down_Rope_Hang_2', 12.6, { blend: 8, pitch: Math.sin(t * 0.3) * 0.15, ax: 0, az: -0.46, mix: { clip: 'Fall2', f: 6, k: 0.35 } }); break;
    case 'hitstun':
      if (air) { A = an('Fall2', fr * 0.4, { loop: true, pitch: f.tumble ? t * 0.22 * (f.lvx * f.facing >= 0 ? -1 : 1) : 0.15, py: h * 0.5, blend: 3 }); key = 'hitair'; }
      else A = an('Block1', 38 + Math.min(4, t * 0.5), { pitch: 0.22, blend: 3 });
      break;
    case 'shield': case 'shielddrop': A = an('Block1', 6 + 4 * Math.sin(fr * 0.05), { blend: 4 }); key = 'shield'; break;
    case 'shieldstun': A = an('Block1', clamp(34 + t * 0.9, 34, 44), { blend: 2 }); break;
    case 'roll': case 'techroll': case 'getuproll': { const k = clamp(t / 30, 0, 1); A = an('slide_right', lerp(10, 40, k), { ramp: 3, blend: 4, floor: 0 }); th = f.rollDir * f.facing >= 0 ? Y : Math.PI - Y; key = 'roll'; break; }
    case 'spotdodge': A = an('Block1', clamp(34 + t * 0.5, 34, 46), { blend: 3 }); th = Y + easeIO(clamp(t / 24, 0, 1)) * TAU; P.snap = true; break;
    case 'airdodge': A = an('Block1', 8, { legs: 1, blend: 3 }); th = Y + easeIO(clamp(t / 30, 0, 1)) * TAU; P.snap = true; break;
    case 'tech': A = an('Attack', 47, { blend: 3 }); break;
    case 'down': case 'downbound': A = an('Fall2', 4, { pitch: 0.85, py: h * 0.3, floor: (S === 'downbound' ? Math.sin(Math.min(1, t / 24) * Math.PI) * 18 : 0), blend: 4 }); key = 'down'; break;
    case 'getup': A = an('Upside_Down_Rope_Hang_2', lerp(18, 30, clamp(t / 26, 0, 1)), { blend: 6 }); break;
    case 'ledge': { const lx = w * 0.3 + 4, ly = h * 0.72; A = an('slide_right', 8, { ramp: 3, hang: [lx, ly], pitch: -0.42 + Math.sin(fr * 0.06) * 0.03, py: ly, blend: 5 }); break; }
    case 'ledgeup': { const k = clamp(t / 30, 0, 1); A = an('Upside_Down_Rope_Hang_2', lerp(17, 30, k), { blend: 5 }); break; }
    case 'ledgeroll': { const k = clamp(t / 36, 0, 1); A = an('slide_right', lerp(10, 40, k), { ramp: 3, blend: 4, floor: 0 }); break; }
    case 'holding': A = an('Punch_Combo_1', 18.5, { blend: 4 }); break;
    case 'bubble': case 'held': A = an('Fall2', fr * 0.5, { loop: true, pitch: -0.5, py: h * 0.4, blend: 4 }); break;
    case 'throw': {
      const k = clamp(t / 14, 0, 1), d = f.throwDir;
      A = d === 'b' ? an('Double_Combo_Attack', lerp(54, 66, k)) : d === 'u' ? an('Double_Combo_Attack', lerp(31, 40, k)) : d === 'd' ? an('Attack', lerp(26, 35, k)) : an('Left_Hook_from_Guard', lerp(5, 13, k));
      A.blend = 3; key = 'throw' + d; break;
    }
    case 'stun': A = an('Upside_Down_Rope_Hang_2', 40, { pitch: Math.sin(t * 0.13) * 0.14, py: 0, turn: [['Neck', [0, 0, 1], Math.cos(t * 0.13) * 0.3]] }); break;
    case 'taunt': { const k = t / 58, up = Math.sin(Math.min(1, k * 3) * Math.PI / 2) * (k > 0.8 ? (1 - k) / 0.2 : 1); A = an('Attack', lerp(1, 22, up) + Math.sin(k * 40) * 1.2 * up); th = Y - 0.5 * up; break; }
    case 'buried': A = idle(); break;
    case 'rebound': A = an('Block1', 39, { pitch: 0.3, blend: 3 }); break;
    case 'attack': if (m) {
      key = 'atk' + m.name; const tb = GOR.moves[m.name], mt = f.mt;
      if (m.name === 'sspecial') {                                        // charge tête baissée : course en boucle, calée sur l'avancée
        A = an('Male_Head_Down_Charge', mt * 0.68, { loop: true, ramp: 1, pitch: -0.18 * clamp(mt / 8, 0, 1), blend: 5 });
      } else if (m.name === 'uspecial') {                                 // uppercut vrillé : poing levé, tout le corps tourne sur lui-même en montant
        const s0 = m.parts[0].s, e1 = m.parts[m.parts.length - 1].e, k = clamp((mt - s0) / Math.max(1, e1 - s0), 0, 1);
        A = an('slide_right', mt < s0 ? lerp(1, 5.5, mt / s0) : lerp(5.5, 8.5, Math.min(1, k * 3)), { ramp: 3, blend: 4 });
        th = Y + (mt < s0 ? -0.5 * easeOut(mt / s0) : -0.5 + TAU * 2 * easeOut(k) + 0.5 * (mt > e1 ? clamp((mt - e1) / 12, 0, 1) : 0)); P.snap = true;
      } else if (tb) {
        A = an(tb.clip, gorTime(tb, m, mt), { ramp: tb.ramp, pitch: tb.pitch, blend: tb.blend, floor: tb.floor });
        if (tb.pitch) { const s0 = m.parts[0].s, e1 = m.parts[m.parts.length - 1].e; A.pitch = tb.pitch * (mt < s0 ? easeIO(mt / s0) : mt <= e1 ? 1 : 1 - easeIO((mt - e1) / Math.max(1, m.total - e1))); A.py = h * 0.55; }
        if (tb.legs && air) A.legs = 1;
        if (tb.dy) th = Y + tb.dy;
        if (tb.rise) A.oy = gorTime({ k: tb.rise }, m, mt);
        if (tb.arms) A.arms = { clip: tb.arms, f: gorTime({ k: tb.ka }, m, mt) };
        if (tb.out && mt > m.total - tb.out) { A = air ? fall() : idle(); A.blend = tb.out; key = 'out' + m.name; if (!air) th = 0.8; }
      } else A = idle();
    } else A = idle(); break;
    default: A = idle();
  }
  A.key = key; A.yaw = rigTurn(P, f, fr, th, key);
  if (S !== 'ledge' && S !== 'ledgeup' && S !== 'ledgeroll') { /* les décalages de rebord du jeu restent */ } 
  P.anim = A;
}
