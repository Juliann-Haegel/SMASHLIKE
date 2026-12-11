// ============================================================
//  ROTIN, le pantin d'entraînement (mannequin et animations « KayKit Character Animations » de Kay Lousberg, CC0).
//  Joué par les animations de son modèle, comme Garok. Le bâton est tenu dans la main droite, là où les animations placent l'arme.
// ============================================================
const PAN = { look: [1, 1, 1], shade: 0.55, ol: 0.9, st: new WeakMap(), moves: {}, idle: ['Melee_2H_Idle', 0], hips: 'hips', hand: 'hand.r', legs: { clip: 'Jump_Idle', f: 8 }, legRe: /leg|foot|toes/, armRe: /arm|wrist|hand/ };
SKIN3D.pantin = function (c) { const m = g3model('pantin'); if (!m) return false; clipSkin(c, m, PAN); };

// Point du bâton à la distance k de la main (unités du modèle), dans le repère du jeu.
PAN.staff = [-0.55, 1.45];
function panAt(m, G, k) {
  const W = m.an.W, a = m.id['handslot.r'] * 12, L = G.L, x = W[a + 3] + W[a + 1] * k, y = W[a + 7] + W[a + 5] * k, z = W[a + 11] + W[a + 9] * k;
  return [L[0] * x + L[1] * y + L[2] * z + G.t[0], L[3] * x + L[4] * y + L[5] * z + G.t[1], L[6] * x + L[7] * y + L[8] * z + G.t[2]];
}
PAN.after = function (c, m, G, A) {
  if (G3.model) G3.model.tex = panTex(m, c.L);
  if (A.noStaff) return;
  const at = k => panAt(m, G, k), s0 = PAN.staff[0], s1 = PAN.staff[1], r = c.h * 0.021, wood = '#c89a5b', cap = c.L.accent;
  g3limb(at(s0), at(s1), r, r, wood, { pat: ['strand', 0.1, 14] });
  for (const [u, v] of [[s0 - 0.01, s0 + 0.16], [s1 - 0.16, s1 + 0.01]]) g3limb(at(u), at(v), r * 1.5, r * 1.5, cap, { spec: 0.5 });
  for (const u of [0.02, 0.36]) g3limb(at(u - 0.05), at(u + 0.05), r * 1.3, r * 1.3, shade(c.L.dark, 0.1), { ol: 0.6 });
};

// ---------- Habillage : corps en rotin tressé, tête de toile rembourrée, foulard et bandes de tissu ----------
// La texture du modèle est une palette de colonnes (64 px), repeinte pour chaque tenue : 1 cuir (articulations, sangles), 2 rivets, 3 bout des mains,
// 4 et 7 rotin (le tressage est dessiné par le shader). Les sommets de la tête sont détachés des colonnes du corps : 0 anneau de bois, 5 foulard, 6 bouton. En bas : la toile du visage et la cible cousue sur la poitrine.
PAN.head = 0.88;                                                             // la tête est un peu réduite, autour de la base du cou
PAN.fix = W => { const m = G3M.pantin; if (!m) return; const a = m.id.head * 12, s = PAN.head; for (let r = 0; r < 3; r++) for (let e = 0; e < 3; e++) W[a + r * 4 + e] *= s; };
function panPrep(m) {
  const gl = G3.gl, uv = m.uv, hd = m.id.head; m.prep = true;
  for (let i = 0; i < m.nv; i++) if (m.jn[i * 4] === hd && uv[i * 2 + 1] < 0.5) { const k = Math.floor(uv[i * 2] * 8), to = { 4: 5, 7: 5, 1: 0, 2: 6 }[k]; if (to !== undefined) uv[i * 2] += (to - k) / 8; }
  gl.bindBuffer(gl.ARRAY_BUFFER, m.ub); gl.bufferData(gl.ARRAY_BUFFER, uv, gl.STATIC_DRAW);
  m.rb = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, m.rb); gl.bufferData(gl.ARRAY_BUFFER, m.pos, gl.STATIC_DRAW);
}
function panTex(m, L) {
  const gl = G3.gl; if (!m.img || !gl) return m.tex;
  if (!m.prep) panPrep(m);
  if (G3.model) G3.model.wv = 1;
  if (!m.skins || m.skins.of !== m.tex) m.skins = { of: m.tex, map: {} };
  const key = L.main + L.hair + L.skin + L.dark + L.accent; if (m.skins.map[key]) return m.skins.map[key];
  const S = m.img.width, u = S / 512, cv = document.createElement('canvas'); cv.width = cv.height = S;
  const x = cv.getContext('2d'); x.scale(u, u);
  const rgb = h => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
  const tone = (col, k) => 'rgb(' + rgb(col).map(v => Math.round(k > 1 ? v + (255 - v) * (k - 1) : v * k)).join(',') + ')';
  const grad = (x0, x1, col, top, bot) => { const g = x.createLinearGradient(0, 0, 0, 256); g.addColorStop(0, tone(col, top)); g.addColorStop(1, tone(col, bot)); x.fillStyle = g; x.fillRect(x0, 0, x1 - x0, 256); };   // dégradé vertical : clair en haut, sombre en bas
  grad(0, 64, L.main, 0.72, 0.5); grad(64, 128, L.dark, 1.16, 0.7); grad(128, 192, L.dark, 1.3, 0.9); grad(192, 256, L.skin, 1.0, 0.8);
  grad(256, 320, L.main, 1.1, 0.62); grad(448, 512, L.main, 1.1, 0.62); grad(320, 384, L.hair, 1.08, 0.62); grad(384, 448, L.accent, 1.06, 0.7);
  // toile du visage : yeux en boutons, sourire cousu, pommettes
  const g = x.createLinearGradient(0, 256, 0, 512); g.addColorStop(0, tone(L.skin, 1.04)); g.addColorStop(1, tone(L.skin, 0.84)); x.fillStyle = g; x.fillRect(0, 256, 256, 256);
  const ink = shade(L.dark, -0.45), EY = 392, MX = 128;
  x.fillStyle = 'rgba(232,96,84,0.34)'; for (const ex of [62, 194]) { x.beginPath(); x.ellipse(ex, 426, 17, 11, 0, 0, 6.3); x.fill(); }
  for (const ex of [84, 172]) {
    x.fillStyle = ink; x.beginPath(); x.arc(ex, EY, 16, 0, 6.3); x.fill();
    x.fillStyle = tone(L.skin, 1.1); for (const d of [-5, 5]) { x.beginPath(); x.arc(ex + d, EY + 1, 2.6, 0, 6.3); x.fill(); }          // les deux trous du bouton
    x.fillStyle = 'rgba(255,255,255,0.85)'; x.beginPath(); x.arc(ex - 6, EY - 8, 3.6, 0, 6.3); x.fill();
  }
  x.strokeStyle = ink; x.lineCap = 'round'; x.lineWidth = 5; x.beginPath(); x.arc(MX, 404, 40, 0.62, Math.PI - 0.62); x.stroke();
  x.lineWidth = 3.4; for (let i = 0; i < 5; i++) { const a = 0.76 + i * (Math.PI - 1.52) / 4, px = MX + Math.cos(a) * 40, py = 404 + Math.sin(a) * 40; x.beginPath(); x.moveTo(px - Math.cos(a) * 7, py - Math.sin(a) * 7); x.lineTo(px + Math.cos(a) * 7, py + Math.sin(a) * 7); x.stroke(); }
  // cible cousue sur la poitrine
  x.fillStyle = tone(L.skin, 0.96); x.fillRect(256, 256, 256, 256);
  [[104, L.accent], [74, tone(L.skin, 1.04)], [46, L.accent], [18, tone(L.skin, 1.04)]].forEach(([r, c]) => { x.fillStyle = c; x.beginPath(); x.arc(384, 384, r, 0, 6.3); x.fill(); });
  x.strokeStyle = ink; x.lineWidth = 5; x.setLineDash([16, 12]); x.strokeRect(268, 268, 232, 232); x.setLineDash([]);
  const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, cv); gl.generateMipmap(gl.TEXTURE_2D);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  return (m.skins.map[key] = t);
}

// ---------- Passages d'animation de chaque coup : [image du jeu, image de l'animation] (voir GOR.moves) ----------
PAN.moves = {
  jab: { clip: 'Melee_1H_Attack_Stab', blend: 3, out: 6, k: [[0, 5], [4, 12.5], [7, 14.5], [18, 24]] },
  jab2: { clip: 'Melee_1H_Attack_Slice_Diagonal', blend: 3, out: 17, k: [[0, 5], [4, 10.5], [7, 13], [11, 14.5], [28, 15]] },
  ftilt: { clip: 'Melee_2H_Attack_Slice', k: [[0, 1], [8, 11.2], [11, 14.5], [18, 19], [30, 33]] },
  utilt: { clip: 'Melee_1H_Attack_Chop', out: 8, k: [[0, 1], [6, 5.5], [11, 13.5], [15, 13.5], [28, 2]] },
  dtilt: { clip: 'Crouching', blend: 3, k: [[0, 0], [26, 8]], lunge: [[0, -8], [6, 12], [9, 14], [26, 0]] },
  dash: { clip: 'Melee_2H_Attack_Stab', k: [[0, 3], [8, 13], [18, 24], [40, 46]] },
  fsmash: { clip: 'Melee_2H_Attack_Chop', s0: 14, yawk: [[0, 0], [8, 0.7], [12, 0.7], [16, 0], [50, 0]], k: [[0, 0], [10, 17], [14, 21], [17, 27.5], [32, 34], [50, 48]] },
  usmash: { clip: 'Melee_Dualwield_Attack_Slice', s0: 12, out: 12, k: [[0, 1], [12, 5.5], [17, 15], [26, 16], [48, 5]] },
  dsmash: { clip: 'Melee_Dualwield_Attack_Slice', s0: 12, out: 10, k: [[0, 12], [8, 15.5], [12, 17.5], [14, 20], [19, 24.5], [21, 26], [34, 30], [54, 35]] },
  nair: { clip: 'Melee_2H_Attack_Spinning', loop: true, legs: 1, out: 10, k: [[0, 0], [4, 1], [20, 21], [34, 23]] },
  fair: { clip: 'Melee_1H_Attack_Chop', legs: 1, out: 10, k: [[0, 6], [5, 14], [7, 16], [11, 18.6], [17, 21], [32, 30]] },
  bair: { clip: 'Melee_2H_Attack_Spin', legs: 1, out: 20, k: [[0, 21], [8, 27], [12, 32], [14, 34], [34, 35]] },
  uair: { clip: 'Ranged_Magic_Raise', legs: 1, out: 10, k: [[0, 8], [6, 15], [10, 19], [20, 30], [32, 48]] },
  dair: { clip: 'Melee_2H_Attack_Chop', legs: 1, out: 12, pitch: -0.55, k: [[0, 12], [10, 21], [13, 27], [18, 28.5], [30, 32], [46, 40]] },
  nspecial: { clip: 'Throw', k: [[0, 4], [10, 16], [18, 24], [26, 30], [50, 41]] },
  sspecial: { clip: 'Melee_2H_Attack_Slice', pitch: -0.5, blend: 3, out: 10, k: [[0, 1], [10, 9], [14, 11.2], [18, 14.5], [28, 19], [47, 33]] },          // grande fauche : penché, le bâton rase le sol
  dspecial: { clip: 'Melee_2H_Attack_Spinning', loop: true, blend: 3, out: 8, k: [[0, 0], [5, 4], [17, 25], [24, 37], [43, 42]] },                    // moulinet tenu : un tour par reprise
  grab: { clip: 'Melee_Unarmed_Attack_Punch_A', blend: 4, k: [[0, 6], [7, 16], [10, 18], [35, 34]] },
  dashGrab: { clip: 'Melee_Unarmed_Attack_Punch_A', blend: 4, k: [[0, 6], [10, 16], [14, 18], [43, 34]] },
  ledgeAtk: { clip: 'Melee_2H_Attack_Stab', k: [[0, 3], [20, 10], [25, 14], [54, 46]] },
  getupAtk: { clip: 'Melee_2H_Attack_Spin', k: [[0, 14], [18, 21.5], [23, 30], [46, 60]] },
};

// ---------- État du jeu → pose ----------
function panPose(P, f, U, fr) {
  const ch = f.ch, h = ch.h, w = ch.w, S = f.state, t = f.t, m = f.move, air = !f.grounded, Y = 1.2;
  P.rot = 0; P.sx = 1; P.sy = 1; if (S === 'down' || S === 'downbound' || S === 'getup') { P.ox = 0; P.oy = 0; }   // couché : l'animation et le calage au sol s'en chargent
  let A, th = Y, key = S;
  const an = (clip, cf, o) => Object.assign({ clip, f: cf }, o), idle = () => an('Melee_2H_Idle', fr * 0.3 + f.id * 9, { loop: true });
  const fall = () => an('Jump_Idle', fr * 0.5, { loop: true, blend: 6 });
  const ball = (k, dir) => an('Jump_Land', 6, { hy: 0.42, pitch: -easeIO(clamp(k, 0, 1)) * TAU * dir, py: h * 0.42, blend: 4 });   // roulé-boulé
  switch (S) {
    case 'ground':
      if (f.crouch) { A = an('Crouching', fr * 0.25, { loop: true }); key = 'crouch'; }
      else if (f.gm === 'walk') { A = an('Walking_A', f.x * f.facing / 110 * 32, { loop: true }); key = 'walk'; }
      else if (f.gm === 'dash' || f.gm === 'run') { A = an('Running_A', f.x * f.facing / 165 * 24, { loop: true, pitch: -0.08 }); key = 'run'; th = Y + 0.1; }
      else if (f.gm === 'turn') { A = idle(); th = 0.3; key = 'turn'; }
      else if (f.gm === 'brake') { A = an('Jump_Land', 6, { pitch: 0.16 }); key = 'brake'; }
      else { A = idle(); key = 'stand'; th = 0.95; }
      break;
    case 'jumpsquat': A = an('Jump_Start', 5, { blend: 3 }); break;
    case 'lag': A = an('Jump_Land', clamp(3 + t * 0.6, 3, 12), { blend: 3 }); break;
    case 'air':
      if (f.tumble) { A = an('Death_A', 7, { pitch: fr * 0.16 * (f.vx * f.facing >= 0 ? -1 : 1), py: h * 0.45 }); key = 'tumble'; }
      else if (f.fxJ > 0) { A = ball(1 - f.fxJ / 14, 1); key = 'flip'; }
      else if (f.vy < -2) { A = an('Jump_Start', clamp(18 + f.vy * 0.5, 12, 18), { blend: 4 }); key = 'rise'; }
      else { A = fall(); key = 'air'; }
      break;
    case 'helpless': A = an('Jump_Idle', fr * 0.5, { loop: true, blend: 8, pitch: Math.sin(t * 0.3) * 0.15, mix: { clip: 'Death_A', f: 5, k: 0.45 } }); break;
    case 'hitstun':
      if (air) { A = an('Death_A', 5 + Math.sin(fr * 0.4), { pitch: f.tumble ? t * 0.22 * (f.lvx * f.facing >= 0 ? -1 : 1) : 0.15, py: h * 0.45, blend: 3 }); key = 'hitair'; }
      else A = an('Hit_B', clamp(2 + t * 0.8, 2, 13), { blend: 2 });
      break;
    case 'shield': case 'shielddrop': A = an('Melee_Blocking', fr * 0.4, { loop: true, blend: 4 }); key = 'shield'; break;
    case 'shieldstun': A = an('Melee_Block_Hit', clamp(2 + t, 2, 22), { blend: 2 }); break;
    case 'roll': case 'techroll': case 'getuproll': case 'ledgeroll': A = ball(t / (S === 'ledgeroll' ? 36 : 30), f.rollDir * f.facing >= 0 || S === 'ledgeroll' ? 1 : -1); A.floor = 0; key = 'roll'; break;
    case 'spotdodge': A = an('Dodge_Left', 12 * Math.sin(clamp(t / 24, 0, 1) * Math.PI), { ramp: 0, blend: 3 }); break;
    case 'airdodge': A = an('Dodge_Left', 8, { ramp: 3, legs: 1, blend: 3 }); th = Y + easeIO(clamp(t / 30, 0, 1)) * TAU; P.snap = true; break;
    case 'tech': A = an('Jump_Land', 6, { blend: 3 }); break;
    case 'down': case 'downbound': A = an('Lie_Idle', fr * 0.3, { loop: true, floor: (S === 'downbound' ? Math.sin(Math.min(1, t / 24) * Math.PI) * 18 : 0), blend: 4 }); key = 'down'; break;
    case 'getup': A = an('Lie_StandUp', lerp(12, 66, clamp(t / 26, 0, 1)), { blend: 5 }); break;
    case 'ledge': { const lx = w * 0.3 + 4, ly = h * 0.72; A = an('Cheering', 16, { hang: [lx, ly], legs: 1, pitch: -0.12 + Math.sin(fr * 0.06) * 0.04, py: ly, blend: 5 }); break; }
    case 'ledgeup': A = an('Lie_StandUp', lerp(42, 68, clamp(t / 30, 0, 1)), { blend: 5 }); break;
    case 'holding': A = an('Melee_Unarmed_Attack_Punch_A', 17, { blend: 4 }); break;
    case 'bubble': case 'held': A = an('Hit_A', 6 + 3 * Math.sin(fr * 0.4), { pitch: -0.4, py: h * 0.4, blend: 4 }); break;
    case 'throw': {
      const k = clamp(t / 14, 0, 1), d = f.throwDir;
      A = d === 'b' ? an('Melee_2H_Attack_Spin', lerp(21, 32, k)) : d === 'u' ? an('Melee_Dualwield_Attack_Slice', lerp(5, 15, k)) : d === 'd' ? an('Melee_2H_Attack_Chop', lerp(20, 28, k)) : an('Melee_2H_Attack_Slice', lerp(9, 15, k));
      A.blend = 3; key = 'throw' + d; break;
    }
    case 'stun': A = an('Hit_B', 12 + 2 * Math.sin(t * 0.13), { pitch: Math.sin(t * 0.13) * 0.14, py: 0 }); break;
    case 'taunt': A = an('Cheering', clamp(t / 58, 0, 1) * 50); th = 0.8; break;
    case 'buried': A = idle(); break;
    case 'rebound': A = an('Hit_A', 6, { pitch: 0.2, blend: 3 }); break;
    case 'attack': if (m) {
      key = 'atk' + m.name; const tb = PAN.moves[m.name], mt = f.mt;
      if (m.name === 'uspecial') {                                        // hélice : bâton levé, tout le corps tourne sur lui-même en montant
        const s0 = m.parts[0].s, e1 = m.parts[m.parts.length - 1].e, k = clamp((mt - s0) / Math.max(1, e1 - s0), 0, 1);
        A = an('Cheering', mt < s0 ? lerp(2, 10, mt / s0) : 14, { legs: mt >= s0 && !m.ground ? 1 : 0, blend: 4 });   // au sol, les jambes restent en appui
        th = Y + (mt < s0 ? 0 : TAU * 3 * k + 0.4 * (mt > e1 ? clamp((mt - e1) / 12, 0, 1) : 0)); P.snap = true;
      } else if (tb) {
        A = an(tb.clip, gorTime(tb, m, mt), { ramp: tb.ramp, loop: tb.loop, blend: tb.blend, floor: tb.floor });
        if (tb.pitch) { const s0 = m.parts[0].s, e1 = m.parts[m.parts.length - 1].e; A.pitch = tb.pitch * (mt < s0 ? easeIO(mt / s0) : mt <= e1 ? 1 : 1 - easeIO((mt - e1) / Math.max(1, m.total - e1))); A.py = h * 0.5; }
        if (tb.legs && air) A.legs = 1;
        if (tb.arms) A.arms = { clip: tb.arms, f: gorTime({ k: tb.ka }, m, mt) };
        if (tb.lunge) A.ox = gorTime({ k: tb.lunge }, m, mt);
        if (tb.yawk) th = Y + gorTime({ k: tb.yawk, s0: tb.s0 }, m, mt);   // l'élan se prend de trois quarts dos : le bâton levé reste visible
        if (m.name === 'nspecial' && m.proj && mt >= m.proj.at && mt < m.total - 8) A.noStaff = true;   // le bâton est parti : il en ressort un de son dos
        if (tb.out && mt > m.total - tb.out) { A = air ? fall() : idle(); A.blend = tb.out; key = 'out' + m.name; }
      } else A = idle();
    } else A = idle(); break;
    default: A = idle();
  }
  A.key = key; A.yaw = rigTurn(P, f, fr, th, key);
  P.anim = A;
}
