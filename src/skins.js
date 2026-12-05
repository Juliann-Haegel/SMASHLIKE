'use strict';
// ============================================================
//  ÉCLATS — apparence détaillée des six combattants
//  Chaque personnage fournit ses couches, de l'arrière vers l'avant :
//  back (cape, cheveux, queue), arm, leg, torso, head (repère de la tête), front (arme, magie).
// ============================================================
const SKIN = {};

function oseg(ctx, a, b, k0, k1, wd, col) { seg(ctx, a, b, k0, k1, wd + 3.2, OUTLINE); seg(ctx, a, b, k0, k1, wd, col); }
function unit(a, b) { const dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy) || 1; return { x: dx / d, y: dy / d }; }
// buste : volume principal + moitié arrière ombrée
function torsoBase(c, col, bulge) {
  const { ctx, tp, shW, hipW } = c, b = bulge || 2;
  poly(ctx, [tp(-shW / 2, 1), tp(shW / 2, 1), tp(shW / 2 + b, 0.68), tp(hipW / 2 + 1, 0.22), tp(hipW / 2, -0.1), tp(-hipW / 2, -0.1), tp(-hipW / 2 - 1, 0.3), tp(-shW / 2 - 1, 0.7)], col);
  poly(ctx, [tp(-shW / 2 + 1, 0.96), tp(-shW * 0.14, 0.96), tp(-hipW * 0.16, -0.06), tp(-hipW / 2 + 1, -0.06), tp(-hipW / 2, 0.3), tp(-shW / 2, 0.7)], shade(col, -0.2), true);
}
function feather(ctx, x, y, dx, dy, len, wd, col, tip) {
  const d = Math.hypot(dx, dy) || 1; dx /= d; dy /= d; const nx = -dy, ny = dx;
  const at = (a, b) => [x + dx * len * a + nx * wd * b, y + dy * len * a + ny * wd * b];
  poly(ctx, [at(0, 0.3), at(0.6, 0.5), at(1, 0), at(0.6, -0.5), at(0, -0.3)], col);
  if (tip) poly(ctx, [at(0.7, 0.42), at(1, 0), at(0.7, -0.42)], tip, true);
  pline(ctx, [at(0.12, 0), at(0.86, 0)], 'rgba(0,0,0,0.2)', 1);
}

function ell(ctx, x, y, rx, ry, rot, col, noLine) {
  ctx.beginPath(); ctx.ellipse(x, -y, rx, ry, rot || 0, 0, TAU); ctx.fillStyle = col; ctx.fill();
  if (!noLine) { ctx.strokeStyle = OUTLINE; ctx.lineWidth = 1.8; ctx.stroke(); }
}
// yeux ronds brillants, communs aux personnages « tout en rondeurs »
function bigEye(ctx, x, y, r, ex, iris) {
  if (ex === 'dizzy') { pline(ctx, [[x - r, y + r], [x + r, y - r]], INK, 2.2); pline(ctx, [[x - r, y - r], [x + r, y + r]], INK, 2.2); return; }
  if (ex === 'hurt') { pline(ctx, [[x - r, y + r * 0.9], [x + r * 0.6, y], [x - r, y - r * 0.9]], INK, 2.4); return; }
  if (ex === 'ko' || ex === 'blink') { pline(ctx, [[x - r, y + r * 0.2], [x, y - r * 0.3], [x + r, y + r * 0.2]], INK, 2.2); return; }
  if (ex === 'happy') { pline(ctx, [[x - r * 0.9, y - r * 0.35], [x, y + r * 0.6], [x + r * 0.9, y - r * 0.35]], INK, 2.6); return; }
  if (ex === 'smug') { ell(ctx, x, y - r * 0.25, r * 0.86, r * 0.5, 0, '#ffffff'); dot(ctx, x + r * 0.3, y - r * 0.25, r * 0.42, iris || INK); dot(ctx, x + r * 0.32, y - r * 0.25, r * 0.22, INK); pline(ctx, [[x - r * 1.0, y + r * 0.3], [x + r * 1.0, y + r * 0.3]], INK, 2.6); pline(ctx, [[x - r * 0.9, y + r * 1.0], [x + r * 1.0, y + r * 1.25]], INK, 2); return; }
  ell(ctx, x, y, r * 0.82, r * (ex === 'atk' || ex === 'focus' || ex === 'angry' ? 0.8 : ex === 'worried' ? 1.12 : 1), 0, '#ffffff');
  if (ex === 'worried') { dot(ctx, x + r * 0.12, y - r * 0.1, r * 0.4, iris || INK); dot(ctx, x + r * 0.14, y - r * 0.1, r * 0.2, INK); dot(ctx, x + r * 0.3, y + r * 0.2, r * 0.16, '#ffffff'); pline(ctx, [[x - r * 1.0, y + r * 1.1], [x + r * 0.9, y + r * 1.6]], INK, 2.2); return; }
  dot(ctx, x + r * 0.2, y - r * 0.05, r * 0.6, iris || INK); dot(ctx, x + r * 0.22, y - r * 0.05, r * 0.3, INK);
  dot(ctx, x + r * 0.42, y + r * 0.34, r * 0.24, '#ffffff');
  if (ex === 'atk' || ex === 'shout' || ex === 'focus' || ex === 'angry') pline(ctx, [[x - r * 1.1, y + r * 1.5], [x + r * 1.0, y + r * 0.95]], INK, 2.6);
}

// ============ KAEL — le bretteur : cape, épaulière, baudrier, épée longue ============
SKIN.blade = {
  neck: L => shade(L.skin, -0.14),
  back(c) {
    const { ctx, L, shB, w, T, D, fr, hr } = c, amp = 0.6 + Math.min(4, c.sp * 0.4), ph = fr * 0.3;
    ribbon(ctx, shB.x - 3, shB.y, -0.3, -0.95, D, 5, T * 0.26, w * 0.3, w * 0.7, L.dark, ph + 1, amp);                 // doublure
    ribbon(ctx, shB.x - 1, shB.y + 2, -0.5, -0.87, D, 5, T * 0.28, w * 0.36, w * 0.92, L.accent, ph, amp);            // cape
    const b = c.hp(-hr * 0.9, hr * 0.32);
    ribbon(ctx, b.x, b.y, -0.95, -0.3, D, 4, hr * 0.5, 3.6, 2.4, shade(L.accent, -0.2), ph * 1.3, amp * 0.7);         // pans du bandeau
    ribbon(ctx, b.x, b.y + 1, -0.9, 0.1, D, 4, hr * 0.42, 3.6, 2.4, L.accent, ph * 1.3 + 2, amp * 0.7);
  },
  arm(c, A, S0, front) {
    const { ctx, L, th } = c, k = front ? 0 : -0.22;
    drawLimb(ctx, S0, A.j, A.e, th * 0.98, th * 0.88, shade(L.main, k), front ? shade(L.main, 0.3) : null);
    seg(ctx, A.j, A.e, 0.28, 0.96, th * 0.94, shade(LEATHER, k));                                                     // brassard
    seg(ctx, A.j, A.e, 0.28, 0.42, th * 0.98, shade(L.accent, k));
    blob(ctx, A.e.x, A.e.y, th * 0.58, shade(LEATHER, k - 0.22));                                                     // gant
    if (front) { blob(ctx, S0.x - 1.5, S0.y + 2.5, th * 0.74, shade(STEEL, -0.12)); gloss(ctx, S0.x - 1.5, S0.y + 2.5, th * 0.44); dot(ctx, S0.x - 1.5, S0.y + 2.2, th * 0.16, L.accent); }
  },
  leg(c, G, H0, front) {
    const { ctx, L, th } = c, k = front ? 0 : -0.22;
    drawLimb(ctx, H0, G.j, G.e, th * 1.1, th * 0.95, shade(L.dark, k + 0.12), null);
    seg(ctx, G.j, G.e, 0.18, 1, th * 1.0, shade(LEATHER, k));                                                          // bottes hautes
    seg(ctx, G.j, G.e, 0.18, 0.32, th * 1.06, shade(L.accent, k - 0.08));
    shoe(ctx, G.j, G.e, th, shade(LEATHER, k - 0.12), shade(LEATHER, -0.55), front ? c.flatF : c.flatB);
  },
  torso(c) {
    const { ctx, L, tp, shW, hipW, D } = c, sw = clamp(D.x * 5, -5, 5);
    poly(ctx, [tp(-hipW / 2 - 1, 0.08), tp(hipW / 2 + 2, 0.06), tp(hipW / 2 + 3 + sw * 0.5, -0.3), tp(2 + sw * 0.5, -0.2), tp(-hipW / 2 - 2 + sw, -0.34)], shade(L.main, -0.14));   // pans de tunique
    torsoBase(c, L.main);
    poly(ctx, [tp(-2, 1), tp(shW * 0.36, 1), tp(shW * 0.1, 0.64)], shade(L.dark, 0.1));                               // col en V
    pline(ctx, [tp(shW * 0.36, 1), tp(shW * 0.1, 0.64), tp(shW * 0.1, 0.24)], L.accent, 1.6);
    pline(ctx, [tp(shW * 0.44, 0.94), tp(-hipW * 0.44, 0.26)], LEATHER, 3.2);                                         // baudrier
    poly(ctx, [tp(-hipW / 2 - 1.5, 0.22), tp(hipW / 2 + 1.5, 0.19), tp(hipW / 2 + 1.5, 0.03), tp(-hipW / 2 - 1.5, 0.06)], LEATHER);   // ceinture
    poly(ctx, [tp(hipW * 0.06, 0.22), tp(hipW * 0.42, 0.21), tp(hipW * 0.42, 0.02), tp(hipW * 0.06, 0.03)], L.accent);
    const b = tp(hipW * 0.24, 0.12); dot(ctx, b[0], b[1], 1.3, INK);
  },
  head(c) {
    const { ctx, L, hr, Dh, P } = c, sx = Dh.x * hr * 0.3, sy = (Dh.y + 1) * hr * 0.3;
    blob(ctx, 0, 0, hr, L.skin);
    dot(ctx, -hr * 0.2, -hr * 0.12, hr * 0.2, shade(L.skin, -0.16));
    poly(ctx, [[hr * 1.0, hr * 0.3], [hr * 1.32, hr * 0.9], [hr * 0.8, hr * 0.92], [hr * 0.86, hr * 1.6], [hr * 0.3, hr * 1.18], [hr * 0.08, hr * 1.82], [-hr * 0.42, hr * 1.22], [-hr * 0.98, hr * 1.66], [-hr * 1.0, hr * 1.0],
      [-hr * 1.85 + sx, hr * 1.12 + sy], [-hr * 1.25, hr * 0.45], [-hr * 1.8 + sx, -hr * 0.12 + sy], [-hr * 1.0, -hr * 0.4], [-hr * 0.5, hr * 0.22], [hr * 0.3, hr * 0.6], [hr * 0.72, hr * 0.52]], L.hair);
    pline(ctx, [[hr * 0.62, hr * 1.22], [hr * 0.2, hr * 0.98], [hr * 0.02, hr * 1.42]], shade(L.hair, 0.32), 1.5); pline(ctx, [[-hr * 0.5, hr * 0.98], [-hr * 0.8, hr * 1.3]], shade(L.hair, 0.32), 1.5);
    pline(ctx, [[-hr * 0.8, hr * 0.6], [-hr * 1.3 + sx * 0.6, hr * 0.9 + sy * 0.6]], shade(L.hair, 0.32), 1.3);
    oline(ctx, [[hr * 0.96, hr * 0.44], [-hr * 0.98, hr * 0.3]], L.accent, 2.8);                                      // bandeau
    drawFace(ctx, hr, P.face, { brow: shade(L.hair, -0.3), y: 0.02, r: 0.25 });
  },
  front(c) {
    const { ctx, L, sk, aF, P, fr } = c, hd = aF.e;
    let dx, dy, bl = sk.blade;
    if (P.wTip) { dx = P.wTip.x - hd.x; dy = P.wTip.y - hd.y; const d = Math.hypot(dx, dy) || 1; dx /= d; dy /= d; bl = clamp(d, bl * 0.8, bl * 1.3); }
    else { dx = Math.cos(P.wA); dy = Math.sin(P.wA); }
    const nx = -dy, ny = dx, at = (a, b) => [hd.x + dx * a + nx * b, hd.y + dy * a + ny * b];
    oline(ctx, [at(-6, 0), at(5, 0)], LEATHER, 3.6);                                                                  // fusée
    const pm = at(-8, 0); blob(ctx, pm[0], pm[1], 3.2, L.accent);                                                     // pommeau
    poly(ctx, [at(6, 3.7), at(bl - 11, 3.2), at(bl, 0), at(bl - 11, -3.2), at(6, -3.7)], '#f4f7fc');                  // lame
    poly(ctx, [at(6.5, 0), at(bl - 3, 0), at(bl - 11, -2.6), at(6.5, -3.1)], '#b4c1d8', true);                        // biseau ombré
    pline(ctx, [at(10, 0.5), at(bl - 15, 0.5)], '#8fa0bd', 1.2);                                                      // gouttière
    oline(ctx, [at(8, 9.5), at(5, 5), at(5, -5), at(8, -9.5)], L.accent, 3.4);                                        // garde
    const gm = at(5, 0); dot(ctx, gm[0], gm[1], 2, L.main);
    if (P.drive > 0.5 || P.face === 'focus') {                                                                        // éclat sur le fil
      const g = at(bl * 0.82, 0), s = 5 + Math.sin(fr * 0.9) * 2;
      ctx.save(); ctx.globalAlpha *= 0.9; pline(ctx, [[g[0] - s, g[1]], [g[0] + s, g[1]]], '#ffffff', 1.6); pline(ctx, [[g[0], g[1] - s], [g[0], g[1] + s]], '#ffffff', 1.6); ctx.restore();
    }
  },
};

// ============ TONK — le colosse : armure ronde, heaume à visière, cornes, gantelets énormes ============
SKIN.brute = {
  back(c) {
    const { ctx, L, hr, D, fr } = c, b = c.hp(-hr * 0.2, hr * 0.95), amp = 0.6 + Math.min(3, c.sp * 0.3);
    ribbon(ctx, b.x, b.y, -0.8, 0.6, D, 4, hr * 0.5, hr * 0.5, hr * 0.2, '#ef4444', fr * 0.3, amp);                     // panache
  },
  arm(c, A, S0, front) {
    const { ctx, L, th } = c, k = front ? 0 : -0.22, u = unit(A.j, A.e);
    drawLimb(ctx, S0, A.j, A.e, th * 0.8, th * 0.78, shade(L.skin, k - 0.12), null);
    blob(ctx, A.e.x, A.e.y, th * 1.28, shade(L.accent, k));                                                            // gantelet : une grosse boule dorée
    ctx.save(); ctx.globalAlpha *= 0.5; dot(ctx, A.e.x - th * 0.35, A.e.y + th * 0.45, th * 0.42, '#ffffff'); ctx.restore();
    oseg(ctx, A.j, A.e, 0.6, 0.76, th * 1.5, shade(L.dark, k + 0.1));                                                  // manchette
    for (const o of [-0.6, 0, 0.6]) dot(ctx, A.e.x + u.x * th * 0.78 - u.y * th * o, A.e.y + u.y * th * 0.78 + u.x * th * o, th * 0.2, shade(L.dark, k));
    blob(ctx, S0.x - 1, S0.y, th * 1.0, shade(L.main, k + 0.06));                                                      // épaulière ronde
    ctx.strokeStyle = shade(L.accent, k); ctx.lineWidth = 2.2; ctx.beginPath(); ctx.arc(S0.x - 1, -S0.y, th * 0.62, Math.PI * 1.05, Math.PI * 1.95); ctx.stroke();
  },
  leg(c, G, H0, front) {
    const { ctx, L, th } = c, k = front ? 0 : -0.22;
    drawLimb(ctx, H0, G.j, G.e, th * 0.85, th * 0.8, shade(L.dark, k + 0.08), null);
    blob(ctx, G.j.x, G.j.y, th * 0.6, shade(L.accent, k - 0.05));                                                      // genouillère
    shoe(ctx, G.j, G.e, th * 1.05, shade(L.main, k - 0.08), shade(L.dark, k), front ? c.flatF : c.flatB, 1.3);
  },
  torso(c) {
    const { ctx, L, sh, hip, w, T, tp, shW, hipW } = c, mx = (sh.x + hip.x) / 2, my = (sh.y + hip.y) / 2, ta = Math.atan2(sh.x - hip.x, sh.y - hip.y);
    ell(ctx, mx, my, w * 0.56, T * 0.66, ta, L.main);                                                                  // cuirasse en tonneau
    ctx.save(); ctx.globalAlpha *= 0.22; ell(ctx, mx - w * 0.2, my, w * 0.3, T * 0.56, ta, INK, true); ctx.restore();
    ell(ctx, mx + w * 0.12, my - T * 0.02, w * 0.3, T * 0.4, ta, shade(L.main, 0.22), true);                           // plastron clair
    ctx.strokeStyle = shade(L.dark, 0.05); ctx.lineWidth = 1.6; ctx.beginPath(); ctx.ellipse(mx + w * 0.12, -(my - T * 0.02), w * 0.3, T * 0.4, ta, 0, TAU); ctx.stroke();
    const e = tp(shW * 0.12, 0.56); poly(ctx, [[e[0], e[1] + 8], [e[0] + 6, e[1]], [e[0], e[1] - 8], [e[0] - 6, e[1]]], L.accent);   // losange doré
    for (const q of [[-0.06, 0.84], [0.3, 0.8], [0.34, 0.3], [-0.04, 0.26]]) { const a = tp(shW * q[0], q[1]); dot(ctx, a[0], a[1], 1.8, shade(L.dark, 0.1)); }   // rivets
    poly(ctx, [tp(-hipW / 2 - 5, 0.14), tp(hipW / 2 + 6, 0.1), tp(hipW / 2 + 5, -0.1), tp(-hipW / 2 - 4, -0.06)], L.dark);   // ceinturon
    const b = tp(hipW * 0.22, 0.02); blob(ctx, b[0], b[1], 4.6, L.accent);
  },
  head(c) {
    const { ctx, L, hr, P } = c, ex = P.face;
    for (const s of [-1, 1]) {                                                                                         // cornes
      const bx = s < 0 ? -hr * 0.62 : hr * 0.3, k = s < 0 ? -0.2 : 0;
      ctx.fillStyle = shade('#fef3c7', k); ctx.strokeStyle = OUTLINE; ctx.lineWidth = 1.8; ctx.beginPath(); ctx.moveTo(bx - hr * 0.26, -hr * 0.72);
      ctx.quadraticCurveTo(bx - hr * 0.5 * s - hr * 0.1, -hr * 1.5, bx + hr * 0.5 * s, -hr * 1.78); ctx.quadraticCurveTo(bx + hr * 0.12, -hr * 1.3, bx + hr * 0.3, -hr * 0.7); ctx.closePath(); ctx.fill(); ctx.stroke();
    }
    blob(ctx, 0, 0, hr, L.skin);                                                                                       // heaume
    ctx.save(); ctx.globalAlpha *= 0.2; ell(ctx, -hr * 0.34, -hr * 0.1, hr * 0.5, hr * 0.8, 0, INK, true); ctx.restore();
    ctx.save(); ctx.globalAlpha *= 0.55; ell(ctx, hr * 0.2, hr * 0.62, hr * 0.34, hr * 0.14, -0.2, '#ffffff', true); ctx.restore();
    oline(ctx, [[-hr * 0.1, hr * 0.98], [0, hr * 0.3]], L.accent, 2.6);                                                // arête dorée
    ctx.fillStyle = '#17131f'; ctx.strokeStyle = OUTLINE; ctx.lineWidth = 1.8; rr(ctx, -hr * 0.22, -hr * 0.36, hr * 1.2, hr * 0.62, hr * 0.3); ctx.fill(); ctx.stroke();   // visière
    const y = hr * 0.06, col = ex === 'hurt' || ex === 'dizzy' || ex === 'ko' ? '#fca5a5' : L.accent;
    for (const x of [hr * 0.2, hr * 0.68]) {                                                                           // yeux lumineux
      if (ex === 'dizzy') { pline(ctx, [[x - 2.5, y + 2.5], [x + 2.5, y - 2.5]], col, 1.8); pline(ctx, [[x - 2.5, y - 2.5], [x + 2.5, y + 2.5]], col, 1.8); }
      else if (ex === 'hurt') pline(ctx, [[x - 2.6, y + 2.4], [x + 2, y], [x - 2.6, y - 2.4]], col, 1.8);
      else if (ex === 'ko' || ex === 'blink') pline(ctx, [[x - 2.8, y], [x + 2.8, y]], col, 1.8);
      else if (ex === 'happy') pline(ctx, [[x - 2.8, y - 1.5], [x, y + 2.2], [x + 2.8, y - 1.5]], col, 2);
      else if (ex === 'worried') { ell(ctx, x, y, hr * 0.1, hr * 0.14, 0, col, true); pline(ctx, [[x - 3, y + hr * 0.22], [x + 3, y + hr * 0.36]], col, 1.6); }
      else { ell(ctx, x, y, hr * 0.14, hr * (ex === 'atk' || ex === 'shout' || ex === 'angry' || ex === 'smug' ? 0.13 : 0.2), 0, col, true); dot(ctx, x + 0.8, y + 1.2, hr * 0.05, '#ffffff'); }
    }
    if (ex === 'atk' || ex === 'shout' || ex === 'focus') pline(ctx, [[hr * 0.02, hr * 0.3], [hr * 0.9, hr * 0.14]], '#17131f', 3.2);   // visière froncée
    for (const q of [0.25, 0.5, 0.75]) pline(ctx, [[hr * (0.1 + q * 0.7), -hr * 0.5], [hr * (0.1 + q * 0.7), -hr * 0.74]], shade(L.skin, -0.4), 1.5);   // évents
  },
  front() {},
};

// ============ VIF — le furtif : capuche, écharpe à deux pans, bandelettes ============
SKIN.scarf = {
  neck: L => L.dark,
  back(c) {
    const { ctx, L, sh, tp, shW, hipW, D, fr } = c, amp = 0.8 + Math.min(4.5, c.sp * 0.45), ph = fr * 0.33;
    oline(ctx, [tp(-shW * 0.8, 1.14), tp(shW * 0.12, 0.08)], shade(L.dark, -0.25), 3.2);                               // lame courte dans le dos
    pline(ctx, [tp(-shW * 0.8, 1.14), tp(-shW * 0.56, 0.87)], L.accent, 3);
    const st = tp(-hipW * 0.45, 0.1); ribbon(ctx, st[0], st[1], -0.4, -0.9, D, 3, 6, 4.6, 3, shade(L.accent, -0.15), ph + 3, amp * 0.6);   // pan de ceinture
    ribbon(ctx, sh.x - 4, sh.y + 3, -0.8, -0.35, D, 6, 8, 6, 4.4, shade(L.accent, -0.2), ph + 1.5, amp);               // écharpe
    ribbon(ctx, sh.x - 3, sh.y + 5, -0.9, 0.12, D, 7, 8, 6.6, 4.4, L.accent, ph, amp);
  },
  arm(c, A, S0, front) {
    const { ctx, L, th } = c, k = front ? 0 : -0.22;
    drawLimb(ctx, S0, A.j, A.e, th * 0.96, th * 0.86, shade(L.main, k), front ? shade(L.main, 0.3) : null);
    seg(ctx, A.j, A.e, 0.1, 0.96, th * 0.9, shade(L.dark, k));                                                         // avant-bras bandé
    for (const q of [0.25, 0.48, 0.71]) seg(ctx, A.j, A.e, q, q + 0.1, th * 0.92, shade(L.accent, k));
    blob(ctx, A.e.x, A.e.y, th * 0.52, shade(L.skin, k));
  },
  leg(c, G, H0, front) {
    const { ctx, L, th } = c, k = front ? 0 : -0.22;
    drawLimb(ctx, H0, G.j, G.e, th * 1.04, th * 0.9, shade(L.dark, k + 0.08), null);
    for (const q of [0.3, 0.5, 0.7]) seg(ctx, G.j, G.e, q, q + 0.1, th * 0.94, shade(L.accent, k));
    shoe(ctx, G.j, G.e, th * 0.95, shade(L.dark, k + 0.2), shade(CLOTH, k), front ? c.flatF : c.flatB, 1.15);
  },
  torso(c) {
    const { ctx, L, tp, shW, hipW } = c;
    torsoBase(c, L.main);
    pline(ctx, [tp(shW * 0.42, 0.94), tp(-hipW * 0.3, 0.3)], L.dark, 2.2); pline(ctx, [tp(-shW * 0.3, 0.94), tp(hipW * 0.44, 0.3)], L.dark, 2.2);   // croisé
    poly(ctx, [tp(-hipW / 2 - 1.5, 0.24), tp(hipW / 2 + 1.5, 0.2), tp(hipW / 2 + 1.5, 0.02), tp(-hipW / 2 - 1.5, 0.06)], L.accent);   // ceinture nouée
    const kn = tp(-hipW * 0.36, 0.13); blob(ctx, kn[0], kn[1], 2.8, shade(L.accent, -0.15));
    poly(ctx, [tp(-shW * 0.52, 0.96), tp(shW * 0.56, 0.96), tp(shW * 0.42, 1.34), tp(-shW * 0.4, 1.3)], L.accent);    // col de l'écharpe
    pline(ctx, [tp(-shW * 0.36, 1.12), tp(shW * 0.44, 1.16)], shade(L.accent, -0.25), 1.4);
  },
  head(c) {
    const { ctx, L, hr, Dh, P } = c, sx = Dh.x * hr * 0.4, sy = (Dh.y + 1) * hr * 0.4;
    blob(ctx, 0, 0, hr, L.skin);
    ctx.fillStyle = L.main; ctx.strokeStyle = OUTLINE; ctx.lineWidth = 1.8; ctx.lineJoin = 'round'; ctx.beginPath(); ctx.arc(0, 0, hr * 1.08, -Math.PI * 0.42, Math.PI * 0.25, true);
    ctx.lineTo(-hr * 1.5 + sx, -(hr * 1.3 + sy)); ctx.closePath(); ctx.fill(); ctx.stroke();                           // capuche
    pline(ctx, [[-hr * 0.2, hr * 0.95], [-hr * 0.9 + sx * 0.5, hr * 0.9 + sy * 0.5]], shade(L.main, 0.3), 1.5);
    poly(ctx, [[hr * 1.02, -hr * 0.12], [-hr * 0.25, -hr * 0.08], [-hr * 0.35, -hr * 0.98], [hr * 0.62, -hr * 0.88]], L.dark);   // masque
    poly(ctx, [[hr * 0.3, hr * 0.82], [hr * 1.04, hr * 0.56], [hr * 1.08, hr * 0.3], [hr * 0.34, hr * 0.5]], STEEL);              // bandeau frontal
    pline(ctx, [[hr * 0.55, hr * 0.6], [hr * 0.85, hr * 0.5]], '#8fa0bd', 1.3);
    drawFace(ctx, hr, P.face, { noMouth: true, y: 0.14, r: 0.26, brow: L.dark, browW: 2.4 });
  },
  front() {},
};

// ============ NOVA — la mage : grand chapeau, robe, orbe ============
SKIN.mage = {
  legsUnder: true,
  neck: L => shade(L.skin, -0.14),
  back(c) {
    const { ctx, L, hr, D, fr } = c, amp = 0.6 + Math.min(4, c.sp * 0.4), b = c.hp(-hr * 0.55, -hr * 0.1);
    const cp = c.tp(-c.shW * 0.4, 0.92); ribbon(ctx, cp[0], cp[1], -0.45, -0.9, D, 6, hr * 0.78, c.shW * 0.9, c.shW * 1.5, shade(L.dark, -0.1), fr * 0.2, amp * 0.8);   // cape
    ribbon(ctx, b.x, b.y, -0.35, -0.94, D, 6, hr * 0.62, hr * 1.25, hr * 0.35, shade(L.hair, -0.14), fr * 0.25, amp);   // longue chevelure
    ribbon(ctx, b.x + 2, b.y + 2, -0.2, -0.98, D, 5, hr * 0.6, hr * 1.0, hr * 0.3, L.hair, fr * 0.25 + 1.3, amp);
  },
  arm(c, A, S0, front) {
    const { ctx, L, th } = c, k = front ? 0 : -0.22, u = unit(A.j, A.e), nx = -u.y, ny = u.x, col = shade(L.main, k);
    drawLimb(ctx, S0, A.j, A.e, th * 0.92, th * 0.8, col, front ? shade(L.main, 0.3) : null);
    const e0 = lerp2(A.j, A.e, 0.1), e1 = lerp2(A.j, A.e, 0.82);                                                      // manche évasée
    poly(ctx, [[e0.x + nx * th * 0.46, e0.y + ny * th * 0.46], [e1.x + nx * th * 0.95, e1.y + ny * th * 0.95], [e1.x - nx * th * 1.3, e1.y - ny * th * 1.3], [e0.x - nx * th * 0.46, e0.y - ny * th * 0.46]], col);
    pline(ctx, [[e1.x + nx * th * 0.8, e1.y + ny * th * 0.8], [e1.x - nx * th * 1.15, e1.y - ny * th * 1.15]], shade(L.accent, k), 2);
    blob(ctx, A.e.x, A.e.y, th * 0.5, shade(L.skin, k));
  },
  leg(c, G, H0, front) {
    const { ctx, L, th } = c, k = front ? 0 : -0.22;
    drawLimb(ctx, H0, G.j, G.e, th * 0.95, th * 0.85, shade(L.dark, k + 0.1), null);
    shoe(ctx, G.j, G.e, th, shade(L.dark, k - 0.1), shade(L.accent, k - 0.1), front ? c.flatF : c.flatB, 1.25);
  },
  torso(c) {
    const { ctx, L, tp, shW, hipW, P, D } = c;
    const x0 = Math.min(P.fB.x, P.fF.x) - 9, x1 = Math.max(P.fB.x, P.fF.x) + 9, hy = (P.fF.y + P.fB.y) / 2 + 8, sw = clamp(D.x * 7, -9, 9);
    const tl = tp(-shW / 2, 1), tr = tp(shW / 2, 1), wl = tp(-hipW / 2 - 1, 0.1), wr = tp(hipW / 2 + 1, 0.1), mx = (x0 + x1) / 2;
    poly(ctx, [tl, tr, tp(shW / 2 + 1.5, 0.66), wr, [x1 + sw * 0.6, hy], [x0 + sw, hy], wl], L.main);                 // robe
    poly(ctx, [[tl[0] + 1, tl[1] - 1], tp(-shW * 0.12, 0.97), [lerp(x0, x1, 0.3) + sw * 0.9, hy + 0.8], [x0 + sw + 1.2, hy + 0.8], [wl[0] + 0.8, wl[1]]], shade(L.main, -0.18), true);
    poly(ctx, [[x0 + sw, hy], [x1 + sw * 0.6, hy], [lerp(x1, wr[0], 0.14) + sw * 0.5, hy + 7], [lerp(x0, wl[0], 0.14) + sw * 0.85, hy + 7]], L.dark);   // ourlet
    for (const q of [0.2, 0.5, 0.8]) dot(ctx, lerp(x0, x1, q) + sw * 0.8, hy + 3.2, 1.5, L.accent);
    pline(ctx, [tp(1, 0.94), tp(1, 0.1), [mx + sw * 0.8, hy + 6.5]], L.accent, 2.8);                                  // galon central
    poly(ctx, [tp(-hipW / 2 - 2, 0.24), tp(hipW / 2 + 2, 0.2), tp(hipW / 2 + 2, 0.06), tp(-hipW / 2 - 2, 0.1)], L.dark);   // ceinture
    const kn = tp(hipW * 0.2, 0.14); blob(ctx, kn[0], kn[1], 2.6, L.accent);
    poly(ctx, [tp(-shW / 2 - 3, 1.0), tp(shW / 2 + 3, 1.0), tp(shW / 2 + 4.5, 0.74), tp(1, 0.6), tp(-shW / 2 - 4.5, 0.72)], L.dark);   // pèlerine
    pline(ctx, [tp(shW / 2 + 3.5, 0.76), tp(1, 0.63), tp(-shW / 2 - 3.5, 0.75)], L.accent, 1.5);
    const br = tp(shW * 0.16, 0.9); poly(ctx, [[br[0] - 8, br[1] + 5], [br[0], br[1]], [br[0] - 8, br[1] - 5]], L.accent); poly(ctx, [[br[0] + 8, br[1] + 5], [br[0], br[1]], [br[0] + 8, br[1] - 5]], L.accent); blob(ctx, br[0], br[1], 2.6, '#fff7c2');   // nœud
    for (const q of [[0.3, 0.3], [0.72, 0.42], [0.55, 0.16]]) { const sx2 = lerp(x0, x1, q[0]) + sw * 0.6, sy2 = lerp(hy + 8, wl[1], q[1]); poly(ctx, [[sx2, sy2 + 3.4], [sx2 + 2.2, sy2], [sx2, sy2 - 3.4], [sx2 - 2.2, sy2]], '#fff7c2', true); }   // étoiles brodées
  },
  head(c) {
    const { ctx, L, hr, Dh, P } = c, sx = Dh.x * hr, sy = (Dh.y + 1) * hr, ex = P.face;
    blob(ctx, 0, 0, hr, L.skin);
    ctx.fillStyle = L.hair; ctx.strokeStyle = OUTLINE; ctx.lineWidth = 1.8; ctx.beginPath(); ctx.arc(-hr * 0.15, -hr * 0.1, hr * 1.06, Math.PI * 0.6, Math.PI * 1.75); ctx.closePath(); ctx.fill(); ctx.stroke();
    poly(ctx, [[-hr * 0.3, hr * 0.82], [hr * 1.03, hr * 0.56], [hr * 0.92, hr * 0.12], [hr * 0.5, hr * 0.52], [hr * 0.12, hr * 0.12], [-hr * 0.25, hr * 0.42]], L.hair);   // frange
    pline(ctx, [[-hr * 0.1, hr * 0.7], [hr * 0.55, hr * 0.56]], shade(L.hair, 0.4), 1.3);
    bigEye(ctx, hr * 0.44, hr * 0.0, hr * 0.26, ex, L.main);
    if (ex !== 'hurt' && ex !== 'dizzy' && ex !== 'ko' && ex !== 'blink') pline(ctx, [[hr * 0.62, hr * 0.22], [hr * 0.86, hr * 0.38]], INK, 1.4);   // cil
    if (ex === 'shout' || ex === 'hurt') ell(ctx, hr * 0.56, -hr * 0.58, hr * 0.14, hr * 0.17, 0, '#5b1620'); else pline(ctx, [[hr * 0.4, -hr * 0.54], [hr * 0.58, -hr * 0.62], [hr * 0.76, -hr * 0.52]], INK, 1.6);
    ctx.save(); ctx.globalAlpha *= 0.45; dot(ctx, hr * 0.42, -hr * 0.34, hr * 0.17, '#ff7896'); ctx.restore();
    // chapeau : bord, cône dont la pointe suit le mouvement, ruban et étoile
    ctx.fillStyle = L.dark; ctx.strokeStyle = OUTLINE; ctx.lineWidth = 1.8; ctx.beginPath(); ctx.ellipse(0, -hr * 0.66, hr * 2.0, hr * 0.42, 0.08, 0, TAU); ctx.fill(); ctx.stroke();
    const tx = -hr * 1.7 + sx * 0.9, ty = -hr * 3.0 - sy * 0.6;
    ctx.fillStyle = L.main; ctx.beginPath(); ctx.moveTo(-hr * 1.05, -hr * 0.74); ctx.lineTo(hr * 1.05, -hr * 0.86);
    ctx.quadraticCurveTo(hr * 0.2, -hr * 2.3, tx, ty); ctx.quadraticCurveTo(-hr * 0.8, -hr * 1.7, -hr * 1.05, -hr * 0.74); ctx.fill(); ctx.stroke();
    ctx.strokeStyle = shade(L.main, 0.3); ctx.lineWidth = 1.6; ctx.beginPath(); ctx.moveTo(hr * 0.55, -hr * 1.2); ctx.quadraticCurveTo(hr * 0.05, -hr * 2.0, tx * 0.6, ty * 0.82); ctx.stroke();
    oline(ctx, [[-hr * 0.98, hr * 0.98], [hr * 0.94, hr * 1.08]], L.accent, 2.6);
    ctx.fillStyle = '#fff7c2'; ctx.strokeStyle = OUTLINE; ctx.lineWidth = 1.4; ctx.beginPath(); ctx.arc(hr * 0.3, -hr * 1.5, hr * 0.36, 0.6, Math.PI * 1.75); ctx.arc(hr * 0.44, -hr * 1.58, hr * 0.27, Math.PI * 1.6, 0.75, true); ctx.closePath(); ctx.fill(); ctx.stroke();   // croissant de lune
    for (const q of [[-0.5, 1.25, 1.6], [-0.15, 1.9, 1.2], [0.75, 1.2, 1.1]]) dot(ctx, hr * q[0], hr * q[1], q[2], '#fff7c2');
    dot(ctx, tx, -ty, 2.6, L.accent); ctx.strokeStyle = OUTLINE; ctx.lineWidth = 1.2; ctx.stroke();
  },
  front(c) {
    const { ctx, L, aF, P, fr } = c, r = 6 * Math.max(1, P.magic), ox = aF.e.x + 6, oy = aF.e.y + 4 + Math.sin(fr * 0.1) * 1.5;
    const gr = ctx.createRadialGradient(ox, -oy, 0, ox, -oy, r * 2.4);
    gr.addColorStop(0, '#ffffff'); gr.addColorStop(0.35, L.accent); gr.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = gr; ctx.beginPath(); ctx.arc(ox, -oy, r * 2.4, 0, TAU); ctx.fill();
    ctx.save(); ctx.globalAlpha *= 0.8; ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 1.4; ctx.beginPath(); ctx.ellipse(ox, -oy, r * 1.5, r * 0.5, fr * 0.06, 0, TAU); ctx.stroke(); ctx.restore();
    for (let i = 0; i < 2; i++) { const a = fr * 0.16 + i * Math.PI; dot(ctx, ox + Math.cos(a) * r * 1.7, oy + Math.sin(a) * r * 1.0, 1.5, '#ffffff'); }
  },
};

// ============ BRAISE — le cogneur : chevelure de flammes, veste ouverte, poings ardents ============
SKIN.ember = {
  neck: L => shade(L.skin, -0.14),
  back(c) {
    const { ctx, L, hr, tp, hipW, D, fr } = c, amp = 0.7 + Math.min(4, c.sp * 0.4), ph = fr * 0.3, b = c.hp(-hr * 0.8, hr * 0.55);
    ribbon(ctx, b.x, b.y, -0.8, 0.45, D, 7, hr * 0.62, hr * 0.95, hr * 0.12, L.accent, ph, amp);                        // queue de cheval : une longue flamme lisse
    ribbon(ctx, b.x + 1, b.y, -0.8, 0.45, D, 6, hr * 0.56, hr * 0.6, hr * 0.1, L.hair, ph, amp);
    const j = tp(-hipW * 0.42, 0.14); ribbon(ctx, j[0], j[1], -0.35, -0.94, D, 3, 7, hipW * 0.5, hipW * 0.72, shade(L.main, -0.25), ph * 0.8, amp * 0.6);   // basque de la veste
  },
  arm(c, A, S0, front) {
    const { ctx, L, th } = c, k = front ? 0 : -0.22, u = unit(A.j, A.e), nx = -u.y, ny = u.x;
    drawLimb(ctx, S0, A.j, A.e, th * 1.0, th * 0.9, shade(L.main, k), front ? shade(L.main, 0.3) : null);
    seg(ctx, A.j, A.e, 0.16, 1, th * 0.88, shade(L.skin, k));                                                          // avant-bras nu
    seg(ctx, A.j, A.e, 0.06, 0.2, th * 0.96, shade(L.main, k - 0.25));                                                 // manche retroussée
    seg(ctx, A.j, A.e, 0.46, 0.92, th * 0.9, shade(CLOTH, k));                                                         // bandages
    for (const q of [0.58, 0.72, 0.84]) { const p = lerp2(A.j, A.e, q); pline(ctx, [[p.x + nx * th * 0.4 + u.x, p.y + ny * th * 0.4 + u.y], [p.x - nx * th * 0.4 - u.x, p.y - ny * th * 0.4 - u.y]], shade(CLOTH, k - 0.3), 1.1); }
    blob(ctx, A.e.x, A.e.y, th * 0.78, shade(L.dark, k + 0.18));                                                       // gant clouté
    for (const o of [-0.45, 0, 0.45]) dot(ctx, A.e.x + u.x * th * 0.42 - u.y * th * o, A.e.y + u.y * th * 0.42 + u.x * th * o, th * 0.16, shade(L.accent, k));
  },
  leg(c, G, H0, front) {
    const { ctx, L, th } = c, k = front ? 0 : -0.22, q = lerp2(G.j, G.e, 0.66);
    drawLimb(ctx, H0, G.j, G.e, th * 1.08, th * 0.95, shade(L.dark, k + 0.18), null);
    pline(ctx, [[H0.x, H0.y], [G.j.x, G.j.y], [q.x, q.y]], shade(L.main, k), 1.8);                                     // bande latérale
    seg(ctx, G.j, G.e, 0.7, 0.84, th * 1.0, shade(L.main, k - 0.1));
    shoe(ctx, G.j, G.e, th, shade(L.main, k), '#f8fafc', front ? c.flatF : c.flatB, 1.3);
  },
  torso(c) {
    const { ctx, L, tp, shW, hipW } = c;
    torsoBase(c, shade(L.dark, 0.16));
    poly(ctx, [tp(-shW / 2 - 1, 1.0), tp(shW * 0.05, 1.0), tp(-hipW * 0.05, 0.5), tp(-hipW * 0.1, 0.0), tp(-hipW / 2 - 2, -0.02), tp(-hipW / 2 - 1.5, 0.3), tp(-shW / 2 - 1.5, 0.7)], shade(L.main, -0.12));   // pan arrière de la veste
    poly(ctx, [tp(shW * 0.3, 1.0), tp(shW / 2 + 1, 1.0), tp(shW / 2 + 3, 0.68), tp(hipW / 2 + 2, 0.2), tp(hipW / 2 + 2.5, 0.0), tp(hipW * 0.25, 0.02), tp(hipW * 0.3, 0.5)], L.main);                          // pan avant
    pline(ctx, [tp(shW * 0.3, 0.97), tp(hipW * 0.3, 0.5), tp(hipW * 0.25, 0.05)], CLOTH, 1.3);                         // fermeture
    pline(ctx, [tp(shW * 0.05, 0.97), tp(-hipW * 0.05, 0.5), tp(-hipW * 0.1, 0.03)], CLOTH, 1.3);
    const em = tp(-shW * 0.24, 0.62); dot(ctx, em[0], em[1], 2.4, L.accent);                                            // écusson
    poly(ctx, [tp(-hipW / 2 - 1.5, 0.1), tp(hipW / 2 + 1.5, 0.07), tp(hipW / 2 + 1.5, -0.06), tp(-hipW / 2 - 1.5, -0.03)], L.accent);   // ceinture
    const bk = tp(hipW * 0.12, 0.02); dot(ctx, bk[0], bk[1], 1.8, INK);
    poly(ctx, [tp(-shW * 0.32, 0.98), tp(shW * 0.44, 0.98), tp(shW * 0.36, 1.2), tp(-shW * 0.22, 1.22)], shade(L.main, -0.18));        // col relevé
  },
  head(c) {
    const { ctx, L, hr, P } = c, ex = P.face;
    blob(ctx, 0, 0, hr, L.skin);
    ctx.fillStyle = L.hair; ctx.strokeStyle = OUTLINE; ctx.lineWidth = 1.8; ctx.beginPath(); ctx.arc(-hr * 0.12, -hr * 0.06, hr * 1.08, Math.PI * 0.7, Math.PI * 1.62); ctx.closePath(); ctx.fill(); ctx.stroke();   // chevelure
    poly(ctx, [[-hr * 0.6, hr * 0.9], [hr * 0.2, hr * 1.12], [hr * 1.1, hr * 0.7], [hr * 1.0, hr * 0.36], [hr * 0.7, hr * 0.62], [hr * 0.5, hr * 0.4], [hr * 0.2, hr * 0.62], [-hr * 0.2, hr * 0.44]], L.hair);            // mèches
    poly(ctx, [[hr * 0.05, hr * 1.02], [hr * 0.55, hr * 1.55], [hr * 0.5, hr * 0.98]], L.accent); poly(ctx, [[-hr * 0.45, hr * 0.98], [-hr * 0.2, hr * 1.42], [0, hr * 1.0]], shade(L.accent, -0.12));                // épis ardents
    oline(ctx, [[hr * 0.98, hr * 0.62], [-hr * 0.9, hr * 0.56]], L.accent, 3);                                           // bandeau
    bigEye(ctx, hr * 0.46, -hr * 0.02, hr * 0.27, ex, shade(L.accent, -0.2));
    if (ex === 'shout' || ex === 'hurt') ell(ctx, hr * 0.56, -hr * 0.56, hr * 0.17, hr * 0.2, 0, '#5b1620');
    else if (ex === 'atk') pline(ctx, [[hr * 0.36, -hr * 0.56], [hr * 0.78, -hr * 0.5]], INK, 2);
    else pline(ctx, [[hr * 0.36, -hr * 0.5], [hr * 0.56, -hr * 0.6], [hr * 0.8, -hr * 0.48]], INK, 1.8);                 // sourire en coin
    ctx.save(); ctx.globalAlpha *= 0.4; dot(ctx, hr * 0.2, -hr * 0.34, hr * 0.17, '#ff7896'); ctx.restore();
    poly(ctx, [[-hr * 0.02, -hr * 0.2], [hr * 0.24, -hr * 0.14], [hr * 0.2, -hr * 0.3], [-hr * 0.06, -hr * 0.36]], CLOTH);   // pansement
  },
  front(c) {
    const { ctx, L, th, aF, aB, P, fr } = c;
    for (const e of [aB.e, aF.e]) {                                                                                    // poings ardents : une lueur, sans flammèches
      const hot = P.magic > 1 && (e === aF.e ? (P.st.hF || !P.st.hB) : P.st.hB), r = th * (hot ? 2.6 : 1.5) * (1 + 0.08 * Math.sin(fr * 0.3 + e.x));
      const gr = ctx.createRadialGradient(e.x, -e.y, 0, e.x, -e.y, r);
      gr.addColorStop(0, hot ? 'rgba(255,255,255,0.9)' : 'rgba(255,209,102,0.55)'); gr.addColorStop(0.45, L.accent); gr.addColorStop(1, 'rgba(255,120,0,0)');
      ctx.save(); ctx.globalAlpha *= hot ? 0.8 : 0.4; ctx.fillStyle = gr; ctx.beginPath(); ctx.arc(e.x, -e.y, r, 0, TAU); ctx.fill(); ctx.restore();
    }
  },
};

// ============ PLUME — la planeuse : ailes à trois rangs de plumes, crête, queue en éventail ============
function wing(c, A, S0, front) {
  const { ctx, L, th } = c, E = A.e, J = A.j, k = front ? 0 : -0.14, u = unit(J, E), v = unit(S0, J);
  let nx = u.y, ny = -u.x; if (nx * -0.45 - ny < 0) { nx = -nx; ny = -ny; }                                            // bord de fuite : vers le bas et l'arrière
  const base = shade(L.main, k), lineC = shade(L.main, k - 0.32), tips = [];
  for (let i = 0; i < 4; i++) {                                                                                       // rémiges primaires : éventail au bout de l'aile
    const q = i / 3, dx = u.x * (1 - q * 0.85) + nx * (0.15 + q * 0.95), dy = u.y * (1 - q * 0.85) + ny * (0.15 + q * 0.95), d = Math.hypot(dx, dy) || 1, len = th * (3.6 - q * 0.7);
    tips.push({ x: E.x + dx / d * len, y: E.y + dy / d * len, ref: E, col: shade(L.accent, k), sz: 0.62 });
  }
  for (let i = 0; i < 3; i++) { const p = lerp2(J, E, 0.72 - i * 0.3), len = th * 2.7; tips.push({ x: p.x + (nx + u.x * 0.25) * len, y: p.y + (ny + u.y * 0.25) * len, ref: p, col: shade(L.dark, k + 0.3), sz: 0.3 }); }   // secondaires
  for (let i = 0; i < 2; i++) { const p = lerp2(S0, J, 0.75 - i * 0.42), len = th * (2.2 - i * 0.5); tips.push({ x: p.x + (nx + v.x * 0.2) * len, y: p.y + (ny + v.y * 0.2) * len, ref: p, col: shade(L.dark, k + 0.3), sz: 0.3 }); }   // tertiaires
  const o = th * 0.42, pts = [[S0.x - nx * o, S0.y - ny * o], [J.x - nx * o, J.y - ny * o], [E.x - nx * o * 0.8 + u.x * 2, E.y - ny * o * 0.8 + u.y * 2]], notch = [];
  tips.forEach((t, i) => {
    pts.push([t.x, t.y]);
    if (i < tips.length - 1) { const n = tips[i + 1], mx = (t.x + n.x) / 2, my = (t.y + n.y) / 2, q = [mx + (t.ref.x - mx) * 0.3, my + (t.ref.y - my) * 0.3]; notch.push(q); pts.push(q); }
  });
  pts.push([S0.x + nx * th * 0.5, S0.y + ny * th * 0.5]);
  poly(ctx, pts, base);
  tips.forEach((t, i) => {                                                                                            // pointes colorées
    const a = i ? notch[i - 1] : pts[2], b = i < notch.length ? notch[i] : pts[pts.length - 1];
    poly(ctx, [[t.x, t.y], [lerp(t.x, a[0], t.sz), lerp(t.y, a[1], t.sz)], [lerp(t.x, b[0], t.sz), lerp(t.y, b[1], t.sz)]], t.col, true);
  });
  notch.forEach((q, i) => { const r = tips[i].ref; pline(ctx, [q, [lerp(q[0], r.x, 0.55), lerp(q[1], r.y, 0.55)]], lineC, 1.1); });   // séparation des plumes
  const cv = th * 0.95; pline(ctx, [[S0.x + nx * cv * 0.8, S0.y + ny * cv * 0.8], [J.x + nx * cv, J.y + ny * cv], [E.x + nx * cv * 0.7, E.y + ny * cv * 0.7]], lineC, 1.3);   // rang des couvertures
  ctx.beginPath(); ctx.moveTo(pts[0][0], -pts[0][1]); for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], -pts[i][1]); ctx.closePath(); ctx.strokeStyle = OUTLINE; ctx.lineWidth = 1.8; ctx.lineJoin = 'round'; ctx.stroke();
  pline(ctx, [[S0.x, S0.y], [J.x, J.y], [E.x, E.y]], shade(L.main, k + 0.35), 1.6);                                    // reflet du bord d'attaque
}
SKIN.bird = {
  legsUnder: true,
  back(c) {
    const { ctx, L, hip, w, D } = c;
    for (let i = 0; i < 4; i++) feather(ctx, hip.x - 3, hip.y + 4 - i, -0.95 + D.x * 0.45, 0.5 - i * 0.27 + (D.y + 1) * 0.5, w * (0.74 - i * 0.05), 7.5, i % 2 ? L.main : shade(L.main, -0.12), i % 2 ? L.accent : shade(L.dark, 0.2));   // queue
  },
  arm: wing,
  leg(c, G, H0, front) {
    const { ctx, L, th } = c, k = front ? 0 : -0.2, flat = front ? c.flatF : c.flatB, s = unit(G.j, G.e);
    drawLimb(ctx, H0, G.j, G.e, th * 1.2, th * 0.5, shade(L.skin, k), null);
    oseg(ctx, H0, G.j, 0, 0.92, th * 1.25, shade(L.main, k - 0.06));                                                   // cuisse emplumée
    seg(ctx, G.j, G.e, 0.5, 0.68, th * 0.62, shade(L.accent, k));                                                      // bague
    let ux = 1, uy = 0; if (!flat) { ux = -s.y * 0.85 + s.x * 0.4; uy = s.x * 0.85 + s.y * 0.4; }
    const col = shade(L.skin, k), e = G.e, d = flat ? { x: 0, y: -1 } : s;
    oline(ctx, [[e.x - ux * th * 0.7 + d.x * 1.5, e.y - uy * th * 0.7 + d.y * 1.5], [e.x, e.y], [e.x + ux * th * 1.5 + d.x * 2, e.y + uy * th * 1.5 + d.y * 2]], col, th * 0.4);   // serres
    oline(ctx, [[e.x, e.y], [e.x + ux * th * 1.3 - d.x * 1.2, e.y + uy * th * 1.3 - d.y * 1.2]], col, th * 0.36);
  },
  torso(c) {
    const { ctx, L, sh, hip, w, T, tp, shW } = c, mx = (sh.x + hip.x) / 2, my = (sh.y + hip.y) / 2 - 2, ta = Math.atan2(sh.x - hip.x, sh.y - hip.y);
    ctx.beginPath(); ctx.ellipse(mx, -my, w * 0.4, T * 0.74, ta, 0, TAU); ctx.fillStyle = L.main; ctx.fill(); ctx.strokeStyle = OUTLINE; ctx.lineWidth = 1.8; ctx.stroke();
    ctx.save(); ctx.globalAlpha *= 0.3; ctx.beginPath(); ctx.ellipse(mx + w * 0.1, -(my - 2), w * 0.22, T * 0.46, ta, 0, TAU); ctx.fillStyle = L.accent; ctx.fill(); ctx.restore();
    ctx.save(); ctx.globalAlpha *= 0.18; ctx.beginPath(); ctx.ellipse(mx - w * 0.17, -my, w * 0.2, T * 0.6, ta, 0, TAU); ctx.fillStyle = INK; ctx.fill(); ctx.restore();   // dos ombré
    const tuft = shade(L.main, -0.25);
    for (const q of [[0.12, 0.62], [0.2, 0.42], [0.1, 0.26]]) { const a = tp(shW * q[0] - 3, q[1] + 0.05), b = tp(shW * q[0], q[1] - 0.04), d = tp(shW * q[0] + 3, q[1] + 0.05); pline(ctx, [a, b, d], tuft, 1.3); }   // duvet
    poly(ctx, [tp(-shW * 0.36, 0.95), tp(-shW * 0.2, 0.76), tp(0, 0.9), tp(shW * 0.16, 0.72), tp(shW * 0.4, 0.92), tp(shW * 0.3, 1.1), tp(-shW * 0.3, 1.1)], shade(L.main, -0.07));   // collerette
  },
  head(c) {
    const { ctx, L, hr, P, Dh, fr, f } = c, ex = P.face, fl = Math.sin(fr * 0.2 + f.id) * 0.08;
    const cr = [[-0.35, 1.0, 1.25], [-0.75, 0.8, 1.1], [-1.0, 0.35, 0.9]];
    cr.forEach((q, i) => feather(ctx, -hr * 0.15 - i * hr * 0.2, hr * (0.8 - i * 0.18), q[0] + Dh.x * 0.5, q[1] + fl + (Dh.y + 1) * 0.5, hr * q[2], hr * 0.5, i % 2 ? shade(L.accent, -0.15) : L.accent, null));   // crête
    blob(ctx, 0, 0, hr, L.main);
    ctx.save(); ctx.globalAlpha *= 0.85; poly(ctx, [[hr * 0.3, hr * 0.28], [-hr * 0.55, hr * 0.42], [-hr * 0.35, -hr * 0.02]], L.accent, true); ctx.restore();   // marque de l'œil
    const open = ex === 'shout' || ex === 'hurt' ? 0.26 : ex === 'atk' ? 0.1 : 0;
    poly(ctx, [[hr * 0.74, -hr * 0.14], [hr * 1.5, -hr * (0.2 + open)], [hr * 0.72, -hr * 0.52]], shade(L.skin, -0.22));           // bec inférieur
    poly(ctx, [[hr * 0.72, hr * 0.34], [hr * 1.3, hr * (0.22 + open * 0.3)], [hr * 1.88, -hr * (0.1 - open * 0.5)], [hr * 0.75, -hr * 0.14]], L.skin);   // bec supérieur
    dot(ctx, hr * 1.02, hr * 0.12, 1, shade(L.skin, -0.45));
    drawFace(ctx, hr, ex, { noMouth: true, noBrow: !(ex === 'atk' || ex === 'shout' || ex === 'focus'), x: 0.4, y: 0.12, r: 0.24, brow: L.dark, browW: 2.2 });
    ctx.save(); ctx.globalAlpha *= 0.45; dot(ctx, hr * 0.2, -hr * 0.38, hr * 0.2, L.accent); ctx.restore();
  },
  front(c) {
    const { ctx, P, fr, h, w } = c;
    if (P.magic <= 1) return;
    ctx.save(); ctx.globalAlpha *= 0.6; ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 2; ctx.lineCap = 'round';
    for (let i = 0; i < 3; i++) { const a = fr * 0.5 + i * 2.1; ctx.beginPath(); ctx.ellipse(0, -h * (0.25 + i * 0.25), w * (0.9 - i * 0.12), h * 0.07, 0, a, a + 2.2); ctx.stroke(); }
    ctx.restore();
  },
};

// ============ BAKO — le singe : grandes oreilles, frimousse claire, longue queue en spirale, bras immenses ============
SKIN.ape = {
  back(c) {
    const { ctx, L, hip, D, fr, th } = c, n = 9, pts = [];
    let x = hip.x - 5, y = hip.y + 2, a = 2.5 + D.x * 0.25;
    for (let i = 0; i <= n; i++) { pts.push([x, y]); const q = i / n; a -= 0.1 + q * q * 1.25 + Math.sin(fr * 0.07 + i * 0.5) * 0.04; x += Math.cos(a) * th * 0.95; y += Math.sin(a) * th * 0.95; }   // queue qui s'enroule
    pline(ctx, pts, OUTLINE, th * 0.62 + 3.2); pline(ctx, pts, shade(L.main, -0.1), th * 0.62);
  },
  arm(c, A, S0, front) {
    const { ctx, L, th } = c, k = front ? 0 : -0.2, u = unit(A.j, A.e);
    drawLimb(ctx, S0, A.j, A.e, th * 0.95, th * 1.2, shade(L.main, k), front ? shade(L.main, 0.18) : null);
    oseg(ctx, A.j, A.e, 0.66, 0.86, th * 1.26, shade(L.accent, k));                                                    // bracelet d'étoffe
    blob(ctx, A.e.x, A.e.y, th * 1.05, shade(L.skin, k - 0.04));                                                       // grande main claire
    for (const o of [-0.55, 0, 0.55]) pline(ctx, [[A.e.x + u.x * th * 0.5 - u.y * th * o, A.e.y + u.y * th * 0.5 + u.x * th * o], [A.e.x + u.x * th * 0.95 - u.y * th * o, A.e.y + u.y * th * 0.95 + u.x * th * o]], shade(L.skin, k - 0.4), 1.5);
    blob(ctx, S0.x - 1, S0.y - 1, th * 0.86, shade(L.main, k + 0.03));
  },
  leg(c, G, H0, front) {
    const { ctx, L, th } = c, k = front ? 0 : -0.2;
    drawLimb(ctx, H0, G.j, G.e, th * 0.95, th * 0.8, shade(L.main, k - 0.05), null);
    shoe(ctx, G.j, G.e, th * 0.92, shade(L.skin, k - 0.04), shade(L.skin, k - 0.3), front ? c.flatF : c.flatB, 1.45);
  },
  torso(c) {
    const { ctx, L, sh, hip, w, T, tp, shW } = c, mx = (sh.x + hip.x) / 2, my = (sh.y + hip.y) / 2, ta = Math.atan2(sh.x - hip.x, sh.y - hip.y);
    ell(ctx, mx, my, w * 0.5, T * 0.66, ta, L.main);
    ctx.save(); ctx.globalAlpha *= 0.2; ell(ctx, mx - w * 0.2, my, w * 0.26, T * 0.56, ta, INK, true); ctx.restore();
    ell(ctx, mx + w * 0.13, my - T * 0.06, w * 0.29, T * 0.44, ta, L.skin, true);                                       // ventre clair
    const nv = tp(shW * 0.2, 0.3); dot(ctx, nv[0], nv[1], 1.6, shade(L.skin, -0.35));
    for (const q of [[-0.2, 0.9], [0.0, 0.8], [0.2, 0.76], [0.4, 0.82]]) { const a = tp(shW * q[0], q[1]); blob(ctx, a[0], a[1], 3.3, L.accent); }   // collier de perles
    const pd = tp(shW * 0.1, 0.66); poly(ctx, [[pd[0] - 4, pd[1] + 3], [pd[0], pd[1] - 8], [pd[0] + 4, pd[1] + 3]], '#fff7ed');                 // croc en pendentif
    for (const q of [0.5, 0.36, 0.22]) { const a = tp(-shW * 0.5, q), b = tp(-shW * 0.5 - 6, q - 0.05), d = tp(-shW * 0.5 + 1, q - 0.1); poly(ctx, [a, b, d], shade(L.main, -0.14), true); }   // poils du dos
  },
  head(c) {
    const { ctx, L, hr, P } = c, ex = P.face;
    blob(ctx, -hr * 0.78, hr * 0.12, hr * 0.5, shade(L.skin, -0.14)); dot(ctx, -hr * 0.78, hr * 0.12, hr * 0.26, shade(L.skin, -0.38));    // oreille
    for (const [a, q] of [[2.0, 1.0], [1.65, 1.25], [1.3, 1.0]]) poly(ctx, [[Math.cos(a - 0.22) * hr * 0.9, Math.sin(a - 0.22) * hr * 0.9], [Math.cos(a) * hr * (1 + 0.32 * q), Math.sin(a) * hr * (1 + 0.32 * q)], [Math.cos(a + 0.22) * hr * 0.9, Math.sin(a + 0.22) * hr * 0.9]], shade(L.main, -0.14));   // houppette
    blob(ctx, 0, 0, hr, L.main);
    ell(ctx, hr * 0.3, hr * 0.14, hr * 0.56, hr * 0.5, 0, L.skin, true); ell(ctx, hr * 0.42, -hr * 0.36, hr * 0.62, hr * 0.44, 0, L.skin, true);   // frimousse
    ctx.fillStyle = L.skin; ctx.strokeStyle = OUTLINE; ctx.lineWidth = 1.6; ctx.beginPath(); ctx.ellipse(hr * 0.62, hr * 0.4, hr * 0.5, hr * 0.38, 0.1, -0.5, Math.PI * 0.95); ctx.stroke();   // contour du museau
    bigEye(ctx, hr * 0.34, hr * 0.2, hr * 0.26, ex, '#5b3413');
    dot(ctx, hr * 0.84, -hr * 0.16, hr * 0.05, INK); dot(ctx, hr * 1.0, -hr * 0.18, hr * 0.05, INK);                    // narines
    if (ex === 'shout' || ex === 'hurt') { ell(ctx, hr * 0.7, -hr * 0.52, hr * 0.24, hr * 0.2, 0, '#5b1620'); poly(ctx, [[hr * 0.56, -hr * 0.4], [hr * 0.62, -hr * 0.52], [hr * 0.68, -hr * 0.4]], '#ffffff', true); poly(ctx, [[hr * 0.74, -hr * 0.4], [hr * 0.8, -hr * 0.52], [hr * 0.86, -hr * 0.4]], '#ffffff', true); }
    else if (ex === 'atk') pline(ctx, [[hr * 0.46, -hr * 0.46], [hr * 0.72, -hr * 0.52], [hr * 0.98, -hr * 0.44]], INK, 2);
    else pline(ctx, [[hr * 0.44, -hr * 0.42], [hr * 0.62, -hr * 0.56], [hr * 0.86, -hr * 0.58], [hr * 1.0, -hr * 0.44]], INK, 1.8);   // sourire
    ctx.save(); ctx.globalAlpha *= 0.4; dot(ctx, hr * 0.2, -hr * 0.3, hr * 0.18, '#ff7896'); ctx.restore();
  },
  front() {},
};

// ============ MIO — la médium : grand poncho étoilé, coupe au bol, deux talismans de papier qui lui tournent autour ============
function talisman(c, ph, front) {
  const { ctx, L, h, w, fr } = c, a = fr * 0.05 + ph, z = Math.sin(a);
  if (c.g3) return;                                    // en volume, les talismans sont de vrais objets
  if ((z > 0) !== front) return;
  const x = Math.cos(a) * w * 0.95, y = h * 0.52 + Math.sin(a * 2 + ph) * 5, s = 1 + z * 0.12;
  ctx.save(); ctx.translate(x, -y); ctx.rotate(Math.sin(a * 1.7) * 0.3); ctx.globalAlpha *= front ? 1 : 0.7;
  ctx.fillStyle = '#fffbea'; ctx.strokeStyle = OUTLINE; ctx.lineWidth = 1.5; rr(ctx, -4 * s, -8 * s, 8 * s, 16 * s, 1.5); ctx.fill(); ctx.stroke();
  ctx.strokeStyle = L.accent; ctx.lineWidth = 1.6; ctx.beginPath(); ctx.moveTo(0, -5 * s); ctx.lineTo(0, 5 * s); ctx.moveTo(-2.4 * s, -1.5 * s); ctx.lineTo(2.4 * s, -1.5 * s); ctx.stroke();
  ctx.restore();
}
SKIN.psy = {
  legsUnder: true,
  back(c) { talisman(c, 0, false); talisman(c, Math.PI, false); },
  arm(c, A, S0, front) {
    const { ctx, L, th } = c, k = front ? 0 : -0.2;
    drawLimb(ctx, S0, A.j, A.e, th * 0.9, th * 0.72, shade(L.skin, k), null);
    oseg(ctx, S0, A.j, 0, 0.85, th * 1.25, shade(L.main, k));                                                          // manche courte
    blob(ctx, A.e.x, A.e.y, th * 0.58, shade(L.skin, k));
  },
  leg(c, G, H0, front) {
    const { ctx, L, th } = c, k = front ? 0 : -0.2;
    drawLimb(ctx, H0, G.j, G.e, th * 0.85, th * 0.75, shade(L.dark, k + 0.1), null);
    shoe(ctx, G.j, G.e, th * 1.0, shade(L.accent, k - 0.05), shade(L.dark, k), front ? c.flatF : c.flatB, 1.3);
  },
  torso(c) {
    const { ctx, L, tp, shW, hipW, D } = c, sw = clamp(D.x * 5, -6, 6), hm = [];
    const tl = tp(-shW * 0.42, 1.05), tr = tp(shW * 0.42, 1.05), bl = tp(-hipW * 1.0 + sw * 0.1, -0.22), br = tp(hipW * 1.0 + sw * 0.1, -0.22);
    for (let i = 0; i <= 6; i++) { const q = i / 6; hm.push([lerp(br[0], bl[0], q) + sw * 0.3, lerp(br[1], bl[1], q) - (i % 2 ? 5 : 0)]); }   // ourlet en dents
    poly(ctx, [tl, tr].concat(hm), L.main);                                                                           // poncho
    poly(ctx, [tl, tp(-shW * 0.1, 1.02), [lerp(bl[0], br[0], 0.3) + sw * 0.3, bl[1] + 1], [bl[0] + sw * 0.3 + 1, bl[1] + 1]], shade(L.main, -0.16), true);
    const e = tp(shW * 0.1, 0.42), s = 5.5, st = []; for (let i = 0; i < 10; i++) { const a = i * Math.PI / 5 + Math.PI / 2, r = i % 2 ? s * 0.45 : s; st.push([e[0] + Math.cos(a) * r, e[1] + Math.sin(a) * r]); }
    poly(ctx, st, L.accent);                                                                                           // étoile
    poly(ctx, [tp(-shW * 0.5, 1.12), tp(shW * 0.52, 1.12), tp(shW * 0.44, 0.84), tp(0, 0.74), tp(-shW * 0.44, 0.86)], shade(L.dark, 0.1));   // col ample
  },
  head(c) {
    const { ctx, L, hr, P, Dh } = c, ex = P.face;
    blob(ctx, 0, 0, hr, L.skin);
    ctx.fillStyle = L.hair; ctx.strokeStyle = OUTLINE; ctx.lineWidth = 1.8; ctx.beginPath(); ctx.arc(-hr * 0.08, -hr * 0.02, hr * 1.1, Math.PI * 0.62, Math.PI * 1.7); ctx.closePath(); ctx.fill(); ctx.stroke();   // coupe au bol
    poly(ctx, [[-hr * 0.7, hr * 0.86], [hr * 0.3, hr * 1.1], [hr * 1.1, hr * 0.5], [hr * 0.98, hr * 0.24], [hr * 0.62, hr * 0.5], [hr * 0.3, hr * 0.3], [-hr * 0.05, hr * 0.52], [-hr * 0.4, hr * 0.34]], L.hair);  // frange
    ctx.strokeStyle = OUTLINE; ctx.lineWidth = 4.6; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(-hr * 0.1, -hr * 1.02); ctx.quadraticCurveTo(hr * (0.2 + Dh.x * 0.3), -hr * 1.75, hr * (0.62 + Dh.x * 0.4), -hr * 1.4); ctx.stroke();
    ctx.strokeStyle = L.hair; ctx.lineWidth = 2.4; ctx.stroke();                                                       // épi
    bigEye(ctx, hr * 0.42, -hr * 0.04, hr * 0.28, ex, L.main);
    if (ex === 'shout' || ex === 'hurt') ell(ctx, hr * 0.52, -hr * 0.6, hr * 0.13, hr * 0.16, 0, '#5b1620'); else pline(ctx, [[hr * 0.4, -hr * 0.58], [hr * 0.54, -hr * 0.64], [hr * 0.68, -hr * 0.58]], INK, 1.6);
    ctx.save(); ctx.globalAlpha *= 0.45; dot(ctx, hr * 0.16, -hr * 0.4, hr * 0.17, '#ff7896'); ctx.restore();
    const b = [-hr * 0.5, hr * 0.62], st = []; for (let i = 0; i < 10; i++) { const a = i * Math.PI / 5 + Math.PI / 2, r = hr * (i % 2 ? 0.12 : 0.27); st.push([b[0] + Math.cos(a) * r, b[1] + Math.sin(a) * r]); }
    poly(ctx, st, L.accent);                                                                                           // barrette étoile
  },
  front(c) {
    const { ctx, L, aF, P, fr } = c;
    talisman(c, 0, true); talisman(c, Math.PI, true);
    if (P.magic > 1) { const r = 7 * P.magic, gr = ctx.createRadialGradient(aF.e.x, -aF.e.y, 0, aF.e.x, -aF.e.y, r * 2); gr.addColorStop(0, '#ffffff'); gr.addColorStop(0.4, L.accent); gr.addColorStop(1, 'rgba(255,255,255,0)'); ctx.save(); ctx.globalAlpha *= 0.8 + 0.2 * Math.sin(fr * 0.4); ctx.fillStyle = gr; ctx.beginPath(); ctx.arc(aF.e.x, -aF.e.y, r * 2, 0, TAU); ctx.fill(); ctx.restore(); }
  },
};

// ============ TIC — l'automate : tête-écran, clé de remontoir dans le dos, cadran d'horloge sur le torse, pinces ============
SKIN.robot = {
  back(c) {
    const { ctx, L, tp, shW, fr } = c, b = tp(-shW * 0.5, 0.62), sq = Math.cos(fr * 0.12);
    oline(ctx, [b, [b[0] - 13, b[1] + 2]], shade(L.dark, 0.2), 3.4);                                                    // tige de la clé
    for (const s of [-1, 1]) { ctx.fillStyle = L.skin; ctx.strokeStyle = OUTLINE; ctx.lineWidth = 1.8; ctx.beginPath(); ctx.ellipse(b[0] - 17, -(b[1] + 2 + s * 8 * sq), 5.5, Math.max(1.6, 7 * Math.abs(sq)), 0, 0, TAU); ctx.fill(); ctx.stroke(); }
  },
  arm(c, A, S0, front) {
    const { ctx, L, th } = c, k = front ? 0 : -0.2, u = unit(A.j, A.e), n = { x: -u.y, y: u.x };
    oline(ctx, [[S0.x, S0.y], [A.j.x, A.j.y]], shade(L.dark, k + 0.15), th * 0.5);                                      // tube
    oseg(ctx, A.j, A.e, 0.1, 0.86, th * 1.05, shade(L.main, k));                                                        // avant-bras
    seg(ctx, A.j, A.e, 0.66, 0.78, th * 1.05, shade(L.accent, k));
    blob(ctx, A.j.x, A.j.y, th * 0.5, shade(L.skin, k)); blob(ctx, S0.x, S0.y, th * 0.62, shade(L.skin, k));           // rotules
    for (const s of [-1, 1]) oline(ctx, [[A.e.x + n.x * th * 0.25 * s, A.e.y + n.y * th * 0.25 * s], [A.e.x + u.x * th * 0.6 + n.x * th * 0.75 * s, A.e.y + u.y * th * 0.6 + n.y * th * 0.75 * s], [A.e.x + u.x * th * 1.2 + n.x * th * 0.35 * s, A.e.y + u.y * th * 1.2 + n.y * th * 0.35 * s]], shade(L.skin, k), th * 0.36);   // pince
  },
  leg(c, G, H0, front) {
    const { ctx, L, th } = c, k = front ? 0 : -0.2;
    oline(ctx, [[H0.x, H0.y], [G.j.x, G.j.y], [G.e.x, G.e.y]], shade(L.dark, k + 0.15), th * 0.5);
    blob(ctx, G.j.x, G.j.y, th * 0.46, shade(L.skin, k));
    shoe(ctx, G.j, G.e, th * 1.15, shade(L.main, k - 0.04), shade(L.dark, k), front ? c.flatF : c.flatB, 1.35);
  },
  torso(c) {
    const { ctx, L, tp, shW, hipW, fr, th } = c;
    poly(ctx, [tp(-shW * 0.5, 0.96), tp(-shW * 0.3, 1.06), tp(shW * 0.34, 1.06), tp(shW * 0.56, 0.94), tp(shW * 0.56, 0.12), tp(shW * 0.36, -0.06), tp(-shW * 0.34, -0.06), tp(-shW * 0.54, 0.1)], L.main);   // caisse
    poly(ctx, [tp(-shW * 0.5, 0.96), tp(-shW * 0.3, 1.04), tp(-shW * 0.12, 1.04), tp(-shW * 0.16, -0.04), tp(-shW * 0.34, -0.04), tp(-shW * 0.52, 0.1)], shade(L.main, -0.16), true);
    const e = tp(shW * 0.14, 0.56), r = th * 1.05, a = fr * 0.05;
    blob(ctx, e[0], e[1], r, '#f8fafc'); ctx.strokeStyle = L.skin; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(e[0], -e[1], r - 2, 0, TAU); ctx.stroke();   // cadran
    pline(ctx, [e, [e[0] + Math.cos(a) * r * 0.7, e[1] + Math.sin(a) * r * 0.7]], INK, 1.8); pline(ctx, [e, [e[0] + Math.cos(a * 0.1 + 1) * r * 0.45, e[1] + Math.sin(a * 0.1 + 1) * r * 0.45]], INK, 2.2); dot(ctx, e[0], e[1], 1.5, L.skin);
    for (const q of [[-0.36, 0.9], [0.42, 0.9], [0.42, 0.1], [-0.36, 0.1]]) { const p = tp(shW * q[0], q[1]); dot(ctx, p[0], p[1], 1.6, shade(L.dark, 0.2)); }
    poly(ctx, [tp(-hipW * 0.5, 0.02), tp(hipW * 0.52, 0.02), tp(hipW * 0.42, -0.24), tp(-hipW * 0.42, -0.24)], shade(L.dark, 0.1));                       // bassin
  },
  head(c) {
    const { ctx, L, hr, P, fr } = c, ex = P.face;
    oline(ctx, [[-hr * 0.1, hr * 0.9], [-hr * 0.2, hr * 1.55]], shade(L.dark, 0.2), 2.4);                              // antenne
    ctx.save(); ctx.globalAlpha *= 0.3 + 0.3 * Math.sin(fr * 0.15); dot(ctx, -hr * 0.2, hr * 1.62, hr * 0.42, L.accent); ctx.restore(); blob(ctx, -hr * 0.2, hr * 1.62, hr * 0.2, L.accent);
    blob(ctx, -hr * 0.92, 0, hr * 0.3, L.skin);                                                                        // boulon d'oreille
    ctx.fillStyle = L.main; ctx.strokeStyle = OUTLINE; ctx.lineWidth = 1.8; rr(ctx, -hr * 0.98, -hr * 0.92, hr * 2.0, hr * 1.78, hr * 0.5); ctx.fill(); ctx.stroke();   // tête
    ctx.save(); ctx.globalAlpha *= 0.16; ctx.fillStyle = INK; rr(ctx, -hr * 0.96, -hr * 0.9, hr * 0.5, hr * 1.74, hr * 0.4); ctx.fill(); ctx.restore();
    ctx.fillStyle = '#0f172a'; ctx.strokeStyle = OUTLINE; ctx.lineWidth = 1.6; rr(ctx, -hr * 0.3, -hr * 0.56, hr * 1.22, hr * 1.02, hr * 0.3); ctx.fill(); ctx.stroke();   // écran
    const col = ex === 'hurt' || ex === 'dizzy' || ex === 'ko' ? '#fca5a5' : L.accent, y = hr * 0.08;
    for (const x of [hr * 0.08, hr * 0.6]) {
      if (ex === 'dizzy') { pline(ctx, [[x - 3, y + 3], [x + 3, y - 3]], col, 2); pline(ctx, [[x - 3, y - 3], [x + 3, y + 3]], col, 2); }
      else if (ex === 'hurt') pline(ctx, [[x - 3, y + 3], [x + 2.4, y], [x - 3, y - 3]], col, 2);
      else if (ex === 'ko' || ex === 'blink') pline(ctx, [[x - 3.2, y], [x + 3.2, y]], col, 2);
      else if (ex === 'atk' || ex === 'shout' || ex === 'focus') poly(ctx, [[x - hr * 0.2, y + hr * 0.2], [x + hr * 0.2, y + hr * 0.02], [x + hr * 0.2, y - hr * 0.2], [x - hr * 0.2, y - hr * 0.2]], col, true);
      else if (ex === 'happy') pline(ctx, [[x - 3.4, y - 2], [x, y + 3], [x + 3.4, y - 2]], col, 2.4);
      else if (ex === 'smug') { pline(ctx, [[x - 3.4, y + 1.5], [x + 3.4, y + 1.5]], col, 2.4); ell(ctx, x, y - 1.5, hr * 0.15, hr * 0.1, 0, col, true); }
      else if (ex === 'worried') { ell(ctx, x, y, hr * 0.1, hr * 0.12, 0, col, true); pline(ctx, [[x - 3.4, y + hr * 0.26], [x + 3.4, y + hr * 0.4]], col, 1.6); }
      else if (ex === 'angry') poly(ctx, [[x - hr * 0.2, y + hr * 0.2], [x + hr * 0.2, y + hr * 0.02], [x + hr * 0.2, y - hr * 0.2], [x - hr * 0.2, y - hr * 0.2]], '#fca5a5', true);
      else ell(ctx, x, y, hr * 0.17, hr * 0.24, 0, col, true);
    }
    if (ex === 'shout' || ex === 'hurt') pline(ctx, [[hr * 0.12, -hr * 0.3], [hr * 0.26, -hr * 0.38], [hr * 0.4, -hr * 0.3], [hr * 0.54, -hr * 0.38]], col, 1.5);
    ctx.save(); ctx.globalAlpha *= 0.5; pline(ctx, [[-hr * 0.7, hr * 0.7], [hr * 0.5, hr * 0.7]], '#ffffff', 1.6); ctx.restore();
  },
  front() {},
};

SKIN.gorilla = SKIN.ape;
SKIN.pantin = SKIN.robot;      // dessin 2D de secours
