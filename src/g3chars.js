// ================= Personnages en volume, modelés dans le code : Vif, Nova, Braise, Bako, Mio, Tic =================
// Même principe que Plume : des formes simples posées sur le squelette du jeu, avec une matière par surface.
const vdot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const G3CREAM = '#fff7c2';

// repère du tronc : u vers l'avant, v de la hanche (0) à l'épaule (1), z vers la caméra
function g3body(c, dz) {
  const { hip, sh, shW, hipW } = c, ax = vnorm([sh.x - hip.x, sh.y - hip.y, 0]), px = [ax[1], -ax[0], 0], rH = hipW * 0.5, rS = shW * 0.5, k = dz || 0.82;
  const tp3 = (u, v, z) => [hip.x + (sh.x - hip.x) * v + px[0] * u, hip.y + (sh.y - hip.y) * v + px[1] * u, z || 0];
  // point posé sur le flanc tourné vers la caméra (ou vers le fond si side = -1)
  const surf = (u, v, out, side) => { const r = lerp(rH, rS, clamp(v, 0, 1)), q = clamp(u / r, -0.98, 0.98); return tp3(u, v, (side || 1) * (Math.sqrt(1 - q * q) * r * k + (out || 0.6))); };
  const strap = (u0, v0, u1, v1, r, col, o) => { const n = 5; let p = surf(u0, v0, r * 0.5); for (let i = 1; i <= n; i++) { const q = surf(lerp(u0, u1, i / n), lerp(v0, v1, i / n), r * 0.5); g3limb(p, q, r, r, col, o || { ol: 0.8 }); p = q; } };
  return { ax, px, rH, rS, zs: shW * 0.42, zh: hipW * 0.34, tp3, surf, strap, dz: k };
}
// étoffe ou mèche qui flotte : une chaîne de segments qui part vers « dir » puis se laisse porter par l'élan D
// (o.band : ruban plat qui vrille légèrement ; sinon mèche en volume)
function g3ribbon(p, dir, D, n, seg, r0, r1, col, ph, amp, o) {
  let q0 = p; const band = o && o.band, dzz = dir[2] || 0;
  for (let i = 1; i <= n; i++) {
    const k = i / n, kk = Math.pow(k, 0.6), d = vnorm([lerp(dir[0], D.x, kk), lerp(dir[1], D.y, kk), 0]), nn = [-d[1], d[0], 0], wv = Math.sin(ph - i * 1.1) * amp * k;
    const q1 = [q0[0] + d[0] * seg + nn[0] * wv, q0[1] + d[1] * seg + nn[1] * wv, q0[2] + dzz * seg];
    const ra = lerp(r0, r1, (i - 1) / n), rb = lerp(r0, r1, k);
    if (band) {
      const sv = vsub(q1, q0), sl = vlen(sv) || 1, sd = vmul(sv, 1 / sl), sn = [-sd[1], sd[0], 0], tw = Math.sin(ph * 0.7 + i * 0.9) * 0.55, ct = Math.cos(tw), st = Math.sin(tw), wd = ra + rb;
      g3box(vmix(q0, q1, 0.5), vmul(sd, sl + ra * 0.7), [sn[0] * ct * wd, sn[1] * ct * wd, st * wd], [-sn[0] * st * band, -sn[1] * st * band, ct * band], col, o);
    } else g3limb(q0, q1, ra, rb, col, o);
    q0 = q1;
  }
  return q0;
}
// chaussure : une coque et sa semelle, à plat au sol ou dans le prolongement du tibia
function g3shoe(c, G, z, front, R, col, sole, len) {
  const kn = v3(G.j, z), ft = v3(G.e, z * 1.05), flat = front ? c.flatF : c.flatB, sd = vnorm(vsub(ft, kn)), fw = flat ? [1, 0, 0] : vnorm([-sd[1], sd[0], 0]), fu = flat ? [0, 1, 0] : vmul(sd, -1), l = len || 1;
  const fc = vadd(vadd(ft, fw, R * 0.5 * l), fu, -R * 0.1);
  g3ell(fc, vmul(fw, R * 1.02 * l), vmul(fu, R * 0.5), [0, 0, R * 0.58], col);
  g3ell(vadd(fc, fu, -R * 0.32), vmul(fw, R * 1.06 * l), vmul(fu, R * 0.2), [0, 0, R * 0.62], sole);
}
const g3blush = (at, hr, s) => g3ell(at(0.66, -0.34, s), [hr * 0.15, 0, 0], [0, hr * 0.11, 0], [0, 0, hr * 0.15], '#ff8fa6', { ol: 0, emis: 0.5 });

// ---------- VIF : ninja encapuchonné, masque, bandeau d'acier, longue écharpe, bandelettes ----------
SKIN3D.scarf = function (c) {
  const { L, P, th, T, hr, sh, shF, shB, hipF, hipB, aF, aB, lF, lB, D, fr } = c, { ax, px, rH, rS, zs, zh, tp3, surf, strap, dz } = g3body(c);
  const amp = 0.8 + Math.min(4.5, c.sp * 0.45), ph = fr * 0.33, cloth = { pat: ['weave', 0.06, 22] };
  // lame courte dans le dos, pans de ceinture et d'écharpe
  g3limb(tp3(-rS * 1.5, 1.12, -zs * 0.4), tp3(rS * 0.3, 0.1, -zs * 1.0), 1.9, 1.6, shade(L.dark, -0.25));
  g3limb(tp3(-rS * 1.62, 1.2, -zs * 0.36), tp3(-rS * 1.14, 0.9, -zs * 0.5), 1.8, 1.8, L.accent, { ol: 0.9, pat: ['bands', 0.25, 4] });
  g3ribbon(tp3(-rH * 0.9, 0.1, rH * 0.3), [-0.4, -0.9, 0], D, 3, 6, 2.3, 1.5, shade(L.accent, -0.15), ph + 3, amp * 0.6, { band: 1.1, ol: 1.1 });
  g3ribbon([sh.x - 4, sh.y + 3, -2.5], [-0.8, -0.35, 0], D, 6, 8, 3.2, 2.2, shade(L.accent, -0.2), ph + 1.5, amp, { band: 1.2, ol: 1.1 });
  g3ribbon([sh.x - 3, sh.y + 5, 2], [-0.9, 0.12, 0], D, 7, 8, 3.5, 2.2, L.accent, ph, amp, { band: 1.2, ol: 1.1 });
  // jambes bandées, chaussons
  for (const [G, H0, z, front] of [[lB, hipB, -zh, false], [lF, hipF, zh, true]]) {
    const k = front ? 0 : -0.16, h3 = v3(H0, z * 0.8), kn = v3(G.j, z), ft = v3(G.e, z * 1.05), col = shade(L.dark, k + 0.08);
    g3limb(h3, kn, th * 0.6, th * 0.5, col); g3limb(kn, ft, th * 0.5, th * 0.44, col);
    for (const q of [0.3, 0.5, 0.7]) g3tube(vmix(kn, ft, q), vmix(kn, ft, q + 0.1), th * 0.53, th * 0.51, shade(L.accent, k), { ol: 0 });
    g3shoe(c, G, z, front, th * 0.92, shade(L.dark, k + 0.2), shade(CLOTH, k), 1.1);
  }
  // tronc : tunique croisée, ceinture nouée, gros col d'écharpe
  g3limb(tp3(0, 0.02, 0), tp3(0, 0.9, 0), rH, rS, L.main, Object.assign({ flat: dz }, cloth));
  strap(rS * 0.8, 0.94, -rH * 0.6, 0.28, 1.1, L.dark); strap(-rS * 0.6, 0.94, rH * 0.8, 0.28, 1.1, L.dark);
  g3tube(tp3(0, 0.05, 0), tp3(0, 0.2, 0), rH + 0.7, rH + 0.8, shade(L.dark, -0.1), { flat: dz, ol: 0.9 });
  g3ball(surf(-rH * 0.8, 0.13, 0.6), 2.2, shade(L.accent, -0.1), { ol: 0.9 });
  g3ell(tp3(0.6, 1.08, 0), vmul(px, rS * 1.0), vmul(ax, T * 0.17), [0, 0, rS * 0.9], L.accent);
  // bras : manche, avant-bras bandé
  for (const [A, S0, z, front] of [[aB, shB, -zs, false], [aF, shF, zs, true]]) {
    const k = front ? 0 : -0.16, s0 = v3(S0, z), el = v3(A.j, z * 1.1), hd = v3(A.e, z * 0.9);
    g3limb(s0, el, th * 0.52, th * 0.45, shade(L.main, k), cloth);
    g3limb(el, hd, th * 0.46, th * 0.42, shade(L.dark, k));
    for (const q of [0.25, 0.48, 0.71]) g3tube(vmix(el, hd, q), vmix(el, hd, q + 0.1), th * 0.49, th * 0.47, shade(L.accent, k), { ol: 0 });
    g3ball(hd, th * 0.52, shade(L.skin, k));
  }
  // tête : capuche pointue, masque, bandeau
  const hf = g3headFrame(c, 0.62), at = hf.at, sway = [D.x * hr * 0.4, (D.y + 1) * hr * 0.4, 0];
  g3limb([sh.x + 1, sh.y - 2, 0], vadd(hf.H, hf.U, -hr * 0.6), th * 0.34, th * 0.34, L.dark, { ol: 0 });
  g3ball(hf.H, hr, L.skin);
  g3ell(at(-0.22, 0.1, 0), vmul(hf.F, hr * 1.0), vmul(hf.U, hr * 1.07), vmul(hf.S, hr * 1.1), L.main, cloth);
  g3tube(at(-0.55, 0.45, 0), vadd(at(-1.5, 1.2, 0), sway), hr * 0.62, hr * 0.05, L.main, cloth);
  g3ell(at(0.13, -0.62, 0), vmul(hf.F, hr * 0.99), vmul(hf.U, hr * 0.62), vmul(hf.S, hr * 1.0), L.dark, { ol: 0.8 });
  g3tube(at(0.04, 0.36, 0), at(0.04, 0.6, 0), hr * 1.1, hr * 1.02, STEEL, { spec: 1, ol: 0.9 });
  g3box(at(0.98, 0.47, 0), vmul(hf.F, hr * 0.16), vmul(hf.U, hr * 0.3), vmul(hf.S, hr * 0.7), shade(STEEL, 0.1), { spec: 1, ol: 0.8 });
  g3face(hf, P.face, { noMouth: true, brow: L.dark, skin: L.skin, iris: '#0b3b33', r: 0.27 });
};

// ---------- NOVA : grand chapeau pointu, robe étoilée, pèlerine, longue chevelure ----------
SKIN3D.mage = function (c) {
  const { L, P, th, T, hr, sh, shF, shB, hipF, hipB, aF, aB, lF, lB, D, fr } = c, { ax, px, rH, rS, zs, zh, tp3, surf, dz } = g3body(c, 0.8);
  const amp = 0.6 + Math.min(4, c.sp * 0.4), hf = g3headFrame(c, 0.62), at = hf.at, ex = P.face, cloth = { pat: ['weave', 0.05, 26] }, hair = { pat: ['strand', 0.14, 9] };
  // cape et longue chevelure
  { const cp = { flat: 0.22, pat: ['weave', 0.05, 20] }, b = tp3(-rS * 0.7, 0.9, -3);
    g3ribbon(b, [-0.62, -0.78, 0], D, 6, hr * 0.7, rS * 0.72, rS * 0.3, shade(L.dark, -0.16), fr * 0.2, amp * 0.5, cp);
    g3ribbon(vadd(b, [0, 0, 0.6]), [-0.3, -0.95, 0], D, 6, hr * 0.68, rS * 0.72, rS * 0.34, shade(L.dark, -0.06), fr * 0.2 + 0.8, amp * 0.5, cp); }
  g3ribbon(at(-0.55, -0.1, -0.35), [-0.35, -0.94, 0], D, 6, hr * 0.62, hr * 0.62, hr * 0.18, shade(L.hair, -0.14), fr * 0.25, amp, Object.assign({ flat: 0.55 }, hair));
  g3ribbon(at(-0.5, -0.05, 0.35), [-0.2, -0.98, 0], D, 5, hr * 0.6, hr * 0.5, hr * 0.15, L.hair, fr * 0.25 + 1.3, amp, Object.assign({ flat: 0.55 }, hair));
  // jambes (presque cachées par la robe)
  for (const [G, H0, z, front] of [[lB, hipB, -zh, false], [lF, hipF, zh, true]]) {
    const k = front ? 0 : -0.16, h3 = v3(H0, z * 0.8), kn = v3(G.j, z), ft = v3(G.e, z * 1.05), col = shade(L.dark, k + 0.1);
    g3limb(h3, kn, th * 0.5, th * 0.44, col); g3limb(kn, ft, th * 0.44, th * 0.4, col);
    g3shoe(c, G, z, front, th * 0.95, shade(L.dark, k - 0.1), shade(L.accent, k - 0.1), 1.2);
  }
  // robe : une cloche jusqu'aux chevilles, ourlet sombre piqué de perles, galon et étoiles brodées
  const x0 = Math.min(P.fB.x, P.fF.x) - 9, x1 = Math.max(P.fB.x, P.fF.x) + 9, hy = (P.fF.y + P.fB.y) / 2 + 8, sw = clamp(D.x * 7, -9, 9);
  const wst = tp3(0, 0.12, 0), hem = [(x0 + x1) / 2 + sw * 0.8, hy, 0], hR = (x1 - x0) / 2, rk = 0.8, rAt = q => lerp(rH + 1, hR, q);
  const onRobe = (q, u, out) => { const r = rAt(q), p = vmix(wst, hem, q), uu = clamp(u, -0.97, 0.97); return [p[0] + uu * r, p[1], Math.sqrt(1 - uu * uu) * r * rk + (out || 0.5)]; };
  g3tube(wst, hem, rH + 1, hR, L.main, Object.assign({ flat: rk }, cloth));
  g3ell(hem, [hR * 0.98, 0, 0], [0, 1.4, 0], [0, 0, hR * rk * 0.98], shade(L.dark, -0.3), { ol: 0 });
  g3tube(vmix(wst, hem, 0.84), hem, rAt(0.84) + 0.6, hR + 0.7, L.dark, { flat: rk });
  for (const u of [-0.6, 0, 0.6]) g3ball(onRobe(0.92, u, 0.8), 1.5, L.accent, { ol: 0, emis: 0.4 });
  { let p = surf(1, 0.94, 0.9); for (const q of [surf(1, 0.5, 0.9), surf(1, 0.14, 1.2), onRobe(0.45, 0.02, 0.9), onRobe(0.84, 0.02, 0.9)]) { g3limb(p, q, 1.4, 1.4, L.accent, { ol: 0 }); p = q; } }
  for (const [q, u] of [[0.42, -0.5], [0.3, 0.55], [0.66, 0.28], [0.7, -0.3]]) { const p = onRobe(q, u, 0.6); g3tube(vadd(p, [0, 3.4, 0]), vadd(p, [0, -3.4, 0]), 0.2, 0.2, G3CREAM, { ol: 0 }); g3ell(p, [2.3, 0, 0], [0, 3.6, 0], [0, 0, 0.5], G3CREAM, { ol: 0, emis: 0.7 }); }
  g3limb(tp3(0, 0.1, 0), tp3(0, 0.9, 0), rH, rS, L.main, Object.assign({ flat: dz }, cloth));
  g3tube(tp3(0, 0.06, 0), tp3(0, 0.22, 0), rH + 1.5, rH + 1.3, L.dark, { flat: dz });
  g3ball(surf(rH * 0.4, 0.14, 1.6), 2.6, L.accent, { spec: 0.6 });
  // pèlerine, nœud
  g3tube(tp3(0, 0.6, 0), tp3(0, 1.02, 0), rS + 4.4, rS + 0.4, L.dark, { flat: 0.92 });
  g3tube(tp3(0, 0.57, 0), tp3(0, 0.64, 0), rS + 4.7, rS + 4.5, L.accent, { flat: 0.92, ol: 0 });
  g3ell(tp3(0, 1.0, 0), vmul(px, rS + 0.8), vmul(ax, 2.6), [0, 0, (rS + 0.8) * 0.9], L.dark, { ol: 0 });
  { const br = vadd(tp3(rS * 0.55, 0.88, 0), [0, 0, (rS + 2) * 0.86]); for (const s of [-1, 1]) g3tube(vadd(br, [s * 7.5, 0, -0.5]), br, 4.4, 0.6, L.accent, { flat: 0.5, ol: 1 }); g3ball(vadd(br, [0, 0, 0.8]), 2.5, G3CREAM, { ol: 0.8 }); }
  // bras : manche évasée bordée d'un galon
  for (const [A, S0, z, front] of [[aB, shB, -zs, false], [aF, shF, zs, true]]) {
    const k = front ? 0 : -0.16, s0 = v3(S0, z), el = v3(A.j, z * 1.1), hd = v3(A.e, z * 0.9), col = shade(L.main, k);
    g3limb(s0, el, th * 0.5, th * 0.44, col, cloth);
    g3tube(vmix(el, hd, 0.05), vmix(el, hd, 0.8), th * 0.46, th * 1.08, col, cloth);
    g3tube(vmix(el, hd, 0.8), vmix(el, hd, 0.9), th * 1.08, th * 0.4, shade(L.main, k - 0.3), { ol: 0 });
    g3tube(vmix(el, hd, 0.72), vmix(el, hd, 0.8), th * 1.04, th * 1.12, shade(L.accent, k), { ol: 0 });
    g3ball(el, th * 0.46, col, { ol: 0 }); g3ball(hd, th * 0.5, shade(L.skin, k));
  }
  // tête : chevelure, frange, visage
  g3limb([sh.x + 1, sh.y - 2, 0], vadd(hf.H, hf.U, -hr * 0.6), th * 0.32, th * 0.32, shade(L.skin, -0.14), { ol: 0 });
  g3ball(hf.H, hr, L.skin);
  g3ell(at(-0.22, 0.04, 0), vmul(hf.F, hr * 1.0), vmul(hf.U, hr * 1.04), vmul(hf.S, hr * 1.07), L.hair, hair);
  g3ell(at(0.46, 0.6, 0), vmul(hf.F, hr * 0.62), vmul(hf.U, hr * 0.3), vmul(hf.S, hr * 0.9), L.hair, { ol: 0.8 });
  for (const s of [-1, 1]) g3tube(at(0.5, 0.5, s * 0.78), at(0.42, -0.5, s * 0.92), hr * 0.2, hr * 0.03, L.hair, { ol: 0.8 });
  g3face(hf, ex, { skin: L.skin, iris: L.main, brow: shade(L.hair, -0.45), r: 0.3 });
  for (const s of [-0.62, 0.62]) g3blush(at, hr, s);
  // chapeau, incliné vers nous pour montrer son bord : cône dont la pointe suit le mouvement, ruban, croissant de lune
  const hU = vnorm(vadd(hf.U, [0.05, 0, 0.3])), hF = vnorm(vsub(hf.F, vmul(hU, vdot(hf.F, hU)))), hS = vcross(hF, hU), hb = at(0, 0.6, 0), sway = [D.x * hr, -(D.y + 1) * hr * 0.6, 0];
  const hp = (f, u, s) => [hb[0] + (hF[0] * f + hU[0] * u + hS[0] * s) * hr, hb[1] + (hF[1] * f + hU[1] * u + hS[1] * s) * hr, hb[2] + (hF[2] * f + hU[2] * u + hS[2] * s) * hr];
  g3ell(hp(0, 0, 0), vmul(hF, hr * 2.0), vmul(hU, hr * 0.13), vmul(hS, hr * 2.0), L.dark, cloth);
  const cone = [[hp(0, 0.08, 0), 1.05], [hp(-0.28, 1.0, 0), 0.72], [vadd(hp(-0.9, 1.8, 0), sway, 0.45), 0.4], [vadd(hp(-1.75, 2.35, 0), sway, 0.9), 0.07]];
  for (let i = 0; i < 3; i++) g3limb(cone[i][0], cone[i + 1][0], hr * cone[i][1], hr * cone[i + 1][1], L.main, cloth);
  g3tube(hp(0, 0.1, 0), hp(-0.07, 0.36, 0), hr * 1.1, hr * 1.0, L.accent, { ol: 0.9 });
  { const m = hp(-0.14, 0.82, 0.74); g3ell(m, vmul(hF, hr * 0.34), vmul(hU, hr * 0.34), vmul(hS, hr * 0.1), G3CREAM, { ol: 0.8, emis: 0.6 }); g3ell(vadd(vadd(vadd(m, hF, hr * 0.15), hU, hr * 0.09), hS, hr * 0.06), vmul(hF, hr * 0.27), vmul(hU, hr * 0.27), vmul(hS, hr * 0.1), L.main, { ol: 0 }); }
  for (const [f, u, s] of [[0.55, 0.62, 0.66], [-0.62, 0.72, 0.5], [-0.3, 1.4, 0.52]]) g3ball(hp(f, u, s), 1.3, G3CREAM, { ol: 0, emis: 0.8 });
  g3ball(cone[3][0], 2.6, L.accent, { spec: 0.6 });
};

// feuille / mèche / flamme : une forme mince de p0 à p1 dont le plat regarde vers « out », avec une pointe colorée
function g3leaf(p0, p1, wd, thick, col, tip, out, o) {
  const dv = vsub(p1, p0), len = vlen(dv) || 1, d = vmul(dv, 1 / len); let r = out || [0, 0, 1]; r = vsub(r, vmul(d, vdot(r, d))); if (vlen(r) < 0.05) r = [0, 1, 0]; r = vnorm(r); const sd = vcross(d, r);
  const oo = Object.assign({ ol: 0.9 }, o), mid = vmix(p0, p1, 0.5);
  g3ell(mid, vmul(d, len * 0.54), vmul(sd, wd), vmul(r, thick), col, oo);
  if (tip) g3ell(vmix(p0, p1, 0.8), vmul(d, len * 0.235), vmul(sd, wd * 0.72), vmul(r, thick * 1.12), tip, Object.assign({}, oo, { ol: 0, pat: null }));
}

// épi ou flamme : une goutte à base ronde qui s'incurve vers « bend » ; « core » y pose un cœur plus clair
function g3spike(b, dir, len, r, col, core, bend, o) {
  const d = vnorm(dir), bd = bend || [0, 0, 0], m = vadd(vadd(b, d, len * 0.5), bd, len * 0.1), e = vadd(vadd(b, d, len), bd, len * 0.42);
  g3limb(b, m, r, r * 0.62, col, o); g3tube(m, e, r * 0.62, 0.05, col, o);
  if (core) { const z = [0, 0, r * 0.42], oo = Object.assign({}, o, { ol: 0, pat: null }), b2 = vadd(vmix(b, m, 0.15), z), m2 = vadd(vmix(b, m, 0.95), z), e2 = vadd(vmix(m, e, 0.62), z); g3limb(b2, m2, r * 0.52, r * 0.36, core, oo); g3tube(m2, e2, r * 0.36, 0.05, core, oo); }
}

// ---------- BRAISE : chevelure de flammes en mèches superposées, gros blouson, gros gants ----------
SKIN3D.ember = function (c) {
  const { L, P, th, w, T, hr, sh, shF, shB, hipF, hipB, aF, aB, lF, lB, D, fr, shW } = c, { ax, px, tp3 } = g3body(c);
  const hf = g3headFrame(c, 0.62), at = hf.at, ex = P.face, zs = w * 0.3, zh = w * 0.17;
  const jd = shade(L.main, -0.16), pants = shade(L.dark, 0.14), hot = g3mixc(L.accent, '#fff1a8', 0.65), hairP = { pat: ['strand', 0.12, 7] }, fire = { pat: ['strand', 0.1, 6], emis: 0.3 };
  const sway = [D.x * 0.5, (D.y + 1) * 0.5, 0];
  // queue de cheval : quatre grandes flammes en éventail, qui suivent l'élan
  for (let i = 0; i < 4; i++) {
    const zf = (i - 1.5) * 0.5, b = at(-0.72, 0.4 - i * 0.16, zf * 0.4), dir = [-0.95 + D.x * 0.45, 0.5 - i * 0.3 + (D.y + 1) * 0.5 + Math.sin(fr * 0.16 + i) * 0.06, zf * 0.2];
    g3spike(b, dir, hr * (2.7 - i * 0.25), hr * 0.44, i % 2 ? shade(L.accent, -0.1) : L.accent, hot, [0, 0.9 + Math.sin(fr * 0.2 + i * 1.3) * 0.25, 0], Object.assign({ flat: 0.62 }, fire));
  }
  // jambes : pantalon ample, grosses baskets
  for (const [G, H0, z, front] of [[lB, hipB, -zh, false], [lF, hipF, zh, true]]) {
    const k = front ? 0 : -0.15, h3 = v3(H0, z * 0.8), kn = v3(G.j, z), ft = v3(G.e, z * 1.05), col = shade(pants, k);
    g3limb(h3, kn, th * 0.84, th * 0.66, col); g3limb(kn, ft, th * 0.66, th * 0.56, col);
    g3shoe(c, G, z, front, th * 1.22, shade(L.main, k), '#f8fafc', 1.2);
  }
  // bras : manche de blouson, gros gant
  const arm = (A, S0, z, front) => {
    const k = front ? 0 : -0.15, s0 = v3(S0, z), el = v3(A.j, z * 1.1), hd = v3(A.e, z), u = vnorm(vsub(hd, el)), n = [-u[1], u[0], 0];
    g3ball(s0, th * 0.84, shade(L.main, k));
    g3limb(s0, el, th * 0.74, th * 0.62, shade(L.main, k)); g3limb(el, hd, th * 0.6, th * 0.66, shade(L.main, k));
    g3tube(vmix(el, hd, 0.7), vmix(el, hd, 0.95), th * 0.78, th * 0.82, shade(jd, k), { ol: 0.9 });
    const g = vadd(hd, u, th * 0.55);
    g3ell(g, vmul(u, th * 1.15), vmul(n, th * 1.02), [0, 0, th * 0.98], shade(L.accent, k - 0.04), { spec: 0.4 });
    g3ball(vadd(vadd(g, n, -th * 0.5), [0, 0, (front ? 1 : -1) * th * 0.86]), th * 0.44, shade(L.accent, k - 0.12), { ol: 0 });
  };
  arm(aB, shB, -zs, false);
  // corps : bassin, blouson rebondi ouvert sur un maillot sombre, basques en pointes, col relevé
  g3ell(tp3(0, 0.04, 0), vmul(px, w * 0.3), vmul(ax, T * 0.36), [0, 0, w * 0.27], pants);
  for (let i = 0; i < 8; i++) {
    const a = i / 8 * TAU + 0.35, cs = Math.cos(a), sn = Math.sin(a), r = w * 0.27, p = tp3(cs * r, 0.3, sn * r * 0.9);
    g3tube(p, vadd(vadd(vadd(p, px, cs * 3.4), [0, 0, 1], sn * 3.4), ax, -T * 0.42), w * 0.14, 0.3, i % 2 ? L.main : jd, { ol: 0.8 });
  }
  const bc = tp3(0, 0.58, 0);
  g3ell(bc, vmul(px, w * 0.37), vmul(ax, T * 0.56), [0, 0, w * 0.34], L.main, { pat: ['weave', 0.05, 22] });
  g3ell(vadd(vadd(bc, px, w * 0.11), ax, -T * 0.03), vmul(px, w * 0.3), vmul(ax, T * 0.5), [0, 0, w * 0.27], shade(L.dark, 0.05), { ol: 0 });
  for (let i = 0; i < 9; i++) {
    const a = i / 9 * TAU + 0.2, cs = Math.cos(a), sn = Math.sin(a), r = shW * 0.36; if (cs > 0.55) continue;
    const p = tp3(cs * r, 0.95, sn * r * 0.9); g3tube(p, vadd(vadd(vadd(p, px, cs * 3.2), [0, 0, 1], sn * 3.2), ax, T * 0.3), w * 0.12, 0.3, i % 2 ? jd : shade(L.main, -0.06), { ol: 0.8 });
  }
  // tête : visage, chevelure en mèches-flammes superposées
  g3limb([sh.x + 1, sh.y - 2, 0], vadd(hf.H, hf.U, -hr * 0.6), th * 0.4, th * 0.4, shade(L.skin, -0.14), { ol: 0 });
  g3ball(hf.H, hr, L.skin);
  g3ell(at(-0.3, 0.16, 0), vmul(hf.F, hr * 0.9), vmul(hf.U, hr * 0.98), vmul(hf.S, hr * 1.05), L.hair, hairP);
  const rad = p => vnorm(vsub(p, hf.H)), lock = (p0, p1, wd, col, tip) => g3leaf(p0, p1, hr * wd, hr * 0.2, col, tip, rad(vmix(p0, p1, 0.5)), hairP);
  for (const [s, f1, u1, sh2] of [[-0.75, 0.6, 0.5, -0.08], [-0.3, 0.9, 0.5, 0], [0.2, 0.92, 0.44, -0.06], [0.68, 0.72, 0.4, 0]]) lock(at(0.0, 1.0, s * 0.55), at(f1, u1, s * 1.02), 0.32, shade(L.hair, sh2), null);   // frange
  for (const [f, u, sd, len] of [[0.1, 1.0, 0.1, 0.95], [-0.45, 0.95, -0.15, 1.15], [-0.85, 0.6, 0.15, 1.1], [-0.3, 0.8, 0.8, 0.9], [-0.4, 0.75, -0.8, 0.85], [-1.0, 0.1, 0.25, 0.9]]) {      // épis dressés
    const d = vnorm([f, u, sd]), b = at(d[0] * 0.6 - 0.14, d[1] * 0.6 + 0.08, d[2] * 0.64), dir = vadd(vadd(vmul(hf.F, d[0] - 0.2), hf.U, d[1]), hf.S, d[2]);
    g3spike(b, dir, hr * len, hr * 0.4, L.hair, null, vadd(vmul(hf.F, -0.7), sway), hairP);
  }
  g3face(hf, ex, { skin: L.skin, iris: shade(L.accent, -0.25), brow: shade(L.hair, -0.35), r: 0.27 });
  g3blush(at, hr, 0.62); g3blush(at, hr, -0.62);
  arm(aF, shF, zs, true);
};

// ---------- BAKO : bête velue et voûtée — pelage sombre hirsute, plastron clair, longs bras, griffes, crocs ----------
SKIN3D.ape = function (c) {
  const { L, P, th, w, T, hr, sh, shF, shB, hipF, hipB, aF, aB, lF, lB, D, fr, shW } = c, { ax, px, tp3 } = g3body(c);
  const ex = P.face, zs = w * 0.36, zh = w * 0.2;
  const fur = g3mixc(L.main, '#2b190d', 0.86), furD = shade(fur, -0.22), furL = shade(fur, 0.14), pale = g3mixc(L.skin, '#b3a590', 0.6), hide = g3mixc(pale, fur, 0.45), claw = '#d9c9a3';
  const fp = { pat: ['fur', 0.2, 16] }, sway = [D.x * 0.3, (D.y + 1) * 0.3, 0];
  // touffe : une pointe de poil qui pend (ou suit l'élan)
  const tuft = (p, dir, len, r, col) => g3tube(p, vadd(p, vnorm(vadd(vadd(dir, [0, -0.9, 0]), sway)), len), r, 0.15, col, { ol: 0.7, pat: ['fur', 0.2, 12] });
  // bras : longs, épais, avant-bras hirsute, main pâle à trois griffes
  const arm = (A, S0, z, front) => {
    const k = front ? 0 : -0.16, s0 = v3(S0, z), el = v3(A.j, z * 1.08), hd = v3(A.e, z * 0.95), u = vnorm(vsub(hd, el)), v = vnorm(vsub(el, s0)), zo = front ? 1 : -1;
    let n = [u[1], -u[0], 0]; if (n[1] > 0) n = vmul(n, -1); let nv = [v[1], -v[0], 0]; if (nv[0] > 0) nv = vmul(nv, -1);
    const col = shade(fur, k), cd = shade(furD, k);
    for (const q of [0.35, 0.7]) tuft(vadd(vmix(s0, el, q), nv, th * 0.35), vadd(nv, v, 0.4), th * 1.0, th * 0.4, cd);
    for (const q of [0.0, 0.25, 0.5, 0.74]) tuft(vadd(vmix(el, hd, q), n, th * 0.32), vadd(n, u, 0.5), th * (1.25 - q * 0.4), th * 0.4, cd);
    g3ball(vadd(s0, [-1, 1, 0]), th * 0.98, shade(furL, k - 0.06), Object.assign({ ol: 1 }, fp));
    g3limb(s0, el, th * 0.8, th * 0.72, col, fp); g3limb(el, hd, th * 0.74, th * 0.6, col, fp);
    const g = vadd(hd, u, th * 0.34);
    g3ell(g, vmul(u, th * 0.8), vmul(n, th * 0.66), [0, 0, th * 0.74], shade(pale, k - 0.06));
    for (const zz of [-0.62, 0, 0.62]) {
      const f0 = vadd(vadd(g, u, th * 0.45), [0, 0, zz * th * 0.7]), f1 = vadd(vadd(f0, u, th * 0.72), n, th * 0.3), f2 = vadd(vadd(f1, u, th * 0.42), n, th * 0.6);
      g3limb(f0, f1, th * 0.3, th * 0.26, shade(pale, k - 0.1), { ol: 1 }); g3tube(f1, f2, th * 0.24, 0.05, shade(claw, k), { ol: 1 });
    }
    { const t0 = vadd(vadd(g, n, th * 0.35), [0, 0, zo * th * 0.6]); g3tube(t0, vadd(vadd(t0, u, th * 0.55), n, th * 0.8), th * 0.24, 0.05, shade(claw, k), { ol: 1 }); }
  };
  arm(aB, shB, -zs, false);
  // jambes : cuisses massives, jarrets hirsutes, pieds pâles griffus
  for (const [G, H0, z, front] of [[lB, hipB, -zh, false], [lF, hipF, zh, true]]) {
    const k = front ? 0 : -0.16, h3 = v3(H0, z * 0.8), kn = v3(G.j, z), ft = v3(G.e, z * 1.05), col = shade(fur, k - 0.04), flat = front ? c.flatF : c.flatB;
    const sd = vnorm(vsub(ft, kn)), fw = flat ? [1, 0, 0] : vnorm([-sd[1], sd[0], 0]), fu = flat ? [0, 1, 0] : vmul(sd, -1), R = th * 1.0;
    for (const q of [0.1, 0.4, 0.68]) tuft(vadd(vmix(kn, ft, q), fw, -th * 0.34), vmul(fw, -0.6), th * 0.95, th * 0.38, shade(furD, k));
    for (const q of [0.4, 0.75]) tuft(vadd(vmix(h3, kn, q), [-th * 0.5, 0, 0]), [-0.6, 0, 0], th * 0.95, th * 0.4, shade(furD, k));
    g3limb(h3, kn, th * 0.98, th * 0.74, col, fp); g3limb(kn, ft, th * 0.72, th * 0.58, col, fp);
    const fc = vadd(vadd(ft, fw, R * 0.42), fu, -R * 0.02);
    g3ell(fc, vmul(fw, R * 0.98), vmul(fu, R * 0.46), [0, 0, R * 0.7], shade(pale, k - 0.06));
    for (const zz of [-0.52, 0, 0.52]) { const b0 = vadd(vadd(vadd(fc, fw, R * 0.7), fu, -R * 0.08), [0, 0, zz * R]); g3tube(b0, vadd(vadd(b0, fw, R * 0.6), fu, -R * 0.3), R * 0.24, 0.05, shade(claw, k), { ol: 1 }); }
  }
  // tronc : bassin, grand poitrail, bosse des épaules, plastron clair, poils du dos et des hanches
  const bc = tp3(0, 0.52, 0), RX = w * 0.47, RY = T * 0.7, RZ = w * 0.42;
  for (const [v0, zz] of [[1.0, 0.5], [0.84, -0.4], [0.66, 0.45], [0.48, -0.35], [0.3, 0.4], [0.14, -0.3]]) tuft(tp3(-RX * (0.8 + 0.12 * Math.sin(v0 * 3)), v0, zz * RZ), vmul(px, -0.7), w * 0.2, w * 0.09, furD);
  for (let i = 0; i < 8; i++) { const a = i / 8 * TAU + 0.4, cs = Math.cos(a), sn = Math.sin(a), r = w * 0.33, p = tp3(cs * r, 0.12, sn * r * 0.9); tuft(p, vadd(vmul(px, cs * 0.4), [0, 0, sn * 0.4]), T * 0.34, w * 0.11, i % 2 ? furD : shade(fur, -0.08)); }
  g3ell(tp3(0, 0.02, 0), vmul(px, w * 0.36), vmul(ax, T * 0.36), [0, 0, w * 0.33], shade(fur, -0.1), fp);
  g3ell(bc, vmul(px, RX), vmul(ax, RY), [0, 0, RZ], fur, fp);
  g3ell(tp3(-w * 0.1, 1.0, 0), vmul(px, w * 0.4), vmul(ax, T * 0.3), [0, 0, w * 0.4], furL, fp);
  g3ell(vadd(vadd(vadd(bc, px, w * 0.15), ax, T * 0.02), [0, 0, w * 0.08]), vmul(px, w * 0.36), vmul(ax, T * 0.52), [0, 0, w * 0.34], pale, { ol: 0, pat: ['spots', 0.1, 6] });
  for (const [u0, v0] of [[0.02, 0.98], [0.2, 1.02], [-0.06, 0.8]]) { const q = 1 - (u0 * w / RX) * (u0 * w / RX) - ((v0 - 0.52) * T / RY) * ((v0 - 0.52) * T / RY); tuft(tp3(u0 * w, v0, Math.sqrt(Math.max(0.05, q)) * RZ * 0.96), vmul(px, 0.2), w * 0.2, w * 0.09, furD); }
  // tête : petite, enfoncée dans les épaules ; masque de peau, arcade lourde, yeux enfoncés, mufle, crocs
  const h0 = g3headFrame(c, 0.56), K = 0.84, R = hr * K, at = (f, u, s) => h0.at(f * K + 0.06, u * K - 0.16, s * K), F = h0.F, U = h0.U, S = h0.S, H = at(0, 0, 0);
  const lock = (p0, p1, wd, col) => g3leaf(p0, p1, R * wd, R * 0.2, col, null, vnorm(vsub(vmix(p0, p1, 0.5), H)), { pat: ['fur', 0.2, 12] });
  g3ball(H, R, fur, fp);
  for (const [f, s, col] of [[0.2, 1.0, 0], [-0.4, 0.98, 1], [-0.95, 0.45, 0], [-1.02, -0.2, 1], [-0.4, -0.98, 0], [0.2, -1.0, 1]]) lock(at(f * 0.3 - 0.1, 0.92, s * 0.4), at(f, -0.95, s), 0.4, col ? furD : shade(fur, -0.06));
  g3ell(at(0.44, -0.08, 0), vmul(F, R * 0.6), vmul(U, R * 0.62), vmul(S, R * 0.7), hide, { ol: 0 });
  const closed = ex === 'blink' || ex === 'ko' || ex === 'hurt', rage = ex === 'atk' || ex === 'shout' || ex === 'focus' || ex === 'angry', open = ex === 'shout' || ex === 'hurt' ? 1 : ex === 'atk' ? 0.5 : 0;
  g3ell(at(0.66, 0.34 - (rage ? 0.05 : 0), 0), vmul(F, R * 0.36), vmul(U, R * 0.24), vmul(S, R * 0.84), shade(fur, -0.12), { ol: 0, pat: ['fur', 0.2, 12] });        // arcade
  for (const s of [1, -1]) {
    const e = at(0.93, 0.08, s * 0.36);
    const Sx = vnorm(vadd(S, U, 0.42 * s)), Ux = vcross(F, Sx);
    g3ell(e, vmul(Sx, R * 0.23), vmul(Ux, R * 0.12), vmul(F, R * 0.08), '#120a08', { ol: 0, emis: 1 });
    if (!closed) g3ell(vadd(e, F, R * 0.05), vmul(S, R * 0.06), vmul(U, R * (rage ? 0.04 : 0.055)), vmul(F, R * 0.05), ex === 'dizzy' || ex === 'worried' ? '#ffffff' : '#dbe9ff', { ol: 0, emis: 1 });
  }
  const MZ = [0.66, -0.5, 0.5, 0.36, 0.62], mz = (u, s, out) => at(MZ[0] + MZ[2] * Math.sqrt(Math.max(0, 1 - ((u - MZ[1]) / MZ[3]) * ((u - MZ[1]) / MZ[3]) - (s / MZ[4]) * (s / MZ[4]))) + (out || 0.02), u, s);
  g3ell(at(MZ[0], MZ[1], 0), vmul(F, R * MZ[2]), vmul(U, R * MZ[3]), vmul(S, R * MZ[4]), hide, { ol: 0.9 });
  g3ell(mz(-0.26, 0, 0), vmul(S, R * 0.24), vmul(U, R * 0.12), vmul(F, R * 0.1), shade(hide, -0.3), { ol: 0 });           // nez écrasé
  for (const s of [-0.1, 0.1]) g3ball(mz(-0.29, s, 0.07), R * 0.05, '#120a08', { ol: 0, emis: 1 });
  { const mu = -0.6 - open * 0.04, gape = 0.07 + open * 0.1, pts = [-0.42, -0.22, 0, 0.22, 0.42].map(s => mz(mu + Math.abs(s) * 0.12, s, 0.0));
    for (let i = 0; i < 4; i++) g3limb(pts[i], pts[i + 1], R * gape, R * gape, '#3a0d12', { ol: 0, emis: 1 });
    for (const [s, len] of [[-0.32, 0.2], [-0.12, 0.11], [0.1, 0.11], [0.32, 0.2]]) { const t0 = mz(mu + gape * 0.8 + Math.abs(s) * 0.12, s, 0.06); g3tube(t0, vadd(vadd(t0, U, -R * len), F, R * 0.02), R * 0.07, 0.03, '#fff8e6', { ol: 0, emis: 0.8 }); }
    for (const s of [-0.22, 0.22]) { const t0 = mz(mu - gape * 0.9 + 0.03, s, 0.05); g3tube(t0, vadd(t0, U, R * 0.15), R * 0.06, 0.03, '#fff8e6', { ol: 0, emis: 0.8 }); } }
  arm(aF, shF, zs, true);
};

// Bako sculpté (maillage généré par tools/beast.py) ; tant qu'il charge, la version en formes simples le remplace
const g3apeCode = SKIN3D.ape;
SKIN3D.ape = function (c) {
  const m = g3model('ape'); if (!m) return g3apeCode(c);
  g3rigPose(c, m, { scale: c.h / 1.7 * 1.0, yaw: G3.dbgYaw !== undefined ? G3.dbgYaw : c.P.gth === undefined ? 1.05 : c.P.gth, fist: 0.12, foot: 1, armZ: 0.55, legZ: 0.8, hipUp: 9, leanK: 0.8, look: [1, 1.08, 1.0], shade: 0.6, ol: 0.35 });
};

// ---------- MIO : poncho étoilé, coupe au bol, épi, talismans de papier qui lui tournent autour ----------
SKIN3D.psy = function (c) {
  const { L, P, th, w, h, T, hr, sh, shF, shB, hipF, hipB, aF, aB, lF, lB, D, fr, shW, hipW } = c, { ax, px, zs, zh, tp3 } = g3body(c);
  const hf = g3headFrame(c, 0.62), at = hf.at, ex = P.face, cloth = { pat: ['weave', 0.07, 24] }, hair = { pat: ['strand', 0.14, 9] };
  // talismans : deux feuillets qui orbitent vraiment autour d'elle
  for (const ph of [0, Math.PI]) {
    const a = fr * 0.05 + ph, p = [Math.cos(a) * w * 0.95, h * 0.52 + Math.sin(a * 2 + ph) * 5, Math.sin(a) * w * 0.8], r = Math.sin(a * 1.7) * 0.3, X = [Math.cos(r), Math.sin(r), 0], Y = [-Math.sin(r), Math.cos(r), 0];
    g3box(p, vmul(X, 8), vmul(Y, 16), [0, 0, 1.2], '#fffbea', { ol: 1.1 });
    for (const zz of [0.9, -0.9]) { g3box(vadd(p, [0, 0, zz]), vmul(X, 1.5), vmul(Y, 10), [0, 0, 0.4], L.accent, { ol: 0, emis: 0.6 }); g3box(vadd(vadd(p, Y, 1.5), [0, 0, zz]), vmul(X, 5), vmul(Y, 1.5), [0, 0, 0.4], L.accent, { ol: 0, emis: 0.6 }); }
  }
  // jambes fines, chaussures vives
  for (const [G, H0, z, front] of [[lB, hipB, -zh, false], [lF, hipF, zh, true]]) {
    const k = front ? 0 : -0.14, h3 = v3(H0, z * 0.8), kn = v3(G.j, z), ft = v3(G.e, z * 1.05), col = shade(L.dark, k + 0.1);
    g3limb(h3, kn, th * 0.44, th * 0.4, col); g3limb(kn, ft, th * 0.4, th * 0.36, col);
    g3shoe(c, G, z, front, th * 0.98, shade(L.accent, k - 0.05), shade(L.dark, k), 1.2);
  }
  // bras nus, manche courte
  const arm = (A, S0, z, front) => {
    const k = front ? 0 : -0.14, s0 = v3(S0, z), el = v3(A.j, z * 1.1), hd = v3(A.e, z * 0.9);
    g3limb(s0, el, th * 0.44, th * 0.38, shade(L.skin, k)); g3limb(el, hd, th * 0.38, th * 0.34, shade(L.skin, k));
    g3limb(s0, vmix(s0, el, 0.8), th * 0.66, th * 0.6, shade(L.main, k), cloth);
    g3ball(hd, th * 0.56, shade(L.skin, k));
  };
  arm(aB, shB, -zs, false);
  // poncho : une cloche à l'ourlet en dents, grande étoile, col ample
  const sw = clamp(D.x * 5, -6, 6), top = tp3(0, 1.05, 0), bot = vadd(tp3(0, -0.22, 0), [sw * 0.3, 0, 0]), r0 = shW * 0.44, r1 = hipW * 1.0, pk = 0.86;
  const onP = (q, u, out) => { const r = lerp(r0, r1, q), p = vmix(top, bot, q), uu = clamp(u, -0.97, 0.97); return [p[0] + px[0] * uu * r, p[1] + px[1] * uu * r, Math.sqrt(1 - uu * uu) * r * pk + (out || 0.5)]; };
  for (let i = 0; i < 9; i++) { const a = i / 9 * TAU + 0.35, cs = Math.cos(a), sn = Math.sin(a), p = [bot[0] + px[0] * cs * r1 * 0.9, bot[1] + px[1] * cs * r1 * 0.9 + 1, sn * r1 * pk * 0.9]; g3tube(p, vadd(vadd(p, ax, -6), [cs * 1.5, 0, sn * 1.5]), r1 * 0.3, 0.3, i % 2 ? L.main : shade(L.main, -0.1), { flat: 1, ol: 1 }); }
  g3tube(top, bot, r0, r1, L.main, Object.assign({ flat: pk }, cloth));
  g3ell(bot, vmul(px, r1 * 0.97), vmul(ax, 1.5), [0, 0, r1 * pk * 0.97], shade(L.main, -0.4), { ol: 0 });
  g3ell(top, vmul(px, r0), vmul(ax, 3), [0, 0, r0 * pk], L.main, { ol: 0 });
  { const e = onP(0.5, 0.12, 0.7), s = 5.6; g3ell(e, [s * 0.5, 0, 0], [0, s * 0.5, 0], [0, 0, 0.7], L.accent, { ol: 0, emis: 0.5 }); for (let i = 0; i < 5; i++) { const a = i * TAU / 5 + Math.PI / 2; g3tube(e, vadd(e, [Math.cos(a) * s, Math.sin(a) * s, 0]), s * 0.42, 0.1, L.accent, { flat: 0.3, ol: 0, emis: 0.5 }); } }
  g3ell(tp3(0, 1.0, 0), vmul(px, shW * 0.54), vmul(ax, T * 0.17), [0, 0, shW * 0.5], shade(L.dark, 0.1));
  // tête : coupe au bol, frange, épi, barrette étoile
  g3ball(hf.H, hr, L.skin);
  g3ell(at(-0.14, 0.14, 0), vmul(hf.F, hr * 1.04), vmul(hf.U, hr * 1.02), vmul(hf.S, hr * 1.1), L.hair, hair);
  g3ell(at(0.44, 0.58, 0), vmul(hf.F, hr * 0.66), vmul(hf.U, hr * 0.34), vmul(hf.S, hr * 0.96), L.hair, Object.assign({ ol: 0.8 }, hair));
  { const p0 = at(-0.1, 1.02, 0), p1 = at(0.15 + D.x * 0.3, 1.62, 0), p2 = at(0.62 + D.x * 0.4, 1.42, 0); g3limb(p0, p1, 1.5, 1.3, L.hair); g3limb(p1, p2, 1.3, 1.0, L.hair); }
  { const b = at(-0.12, 0.6, 0.98), s = hr * 0.27; g3ball(b, s * 0.5, L.accent, { ol: 0, emis: 0.5 }); for (let i = 0; i < 5; i++) { const a = i * TAU / 5 + Math.PI / 2; g3tube(b, vadd(vadd(b, hf.F, Math.cos(a) * s), hf.U, Math.sin(a) * s), s * 0.42, 0.1, L.accent, { flat: 0.5, ol: 0.7, emis: 0.5 }); } }
  g3face(hf, ex, { skin: L.skin, iris: L.main, brow: shade(L.hair, -0.3), r: 0.31 });
  g3blush(at, hr, 0.6); g3blush(at, hr, -0.6);
  arm(aF, shF, zs, true);
};

// ---------- TIC : automate à tête-écran, cadran d'horloge sur le torse, clé de remontoir dans le dos, pinces ----------
function g3robotCode(c) {
  const { L, P, th, T, hr, sh, shF, shB, hipF, hipB, aF, aB, lF, lB, fr, shW, hipW } = c, { ax, px, zs, zh, tp3 } = g3body(c);
  const hf = g3headFrame(c, 0.62), at = hf.at, ex = P.face, metal = { pat: ['plate', 0.22, 5.2], spec: 0.5 }, rod = shade(L.dark, 0.15), bz = shW * 0.42;
  // clé de remontoir : elle tourne vraiment sur son axe
  { const b = tp3(-shW * 0.5, 0.62, 0), e = vadd(vadd(b, px, -13), ax, 2), t = fr * 0.12, pp = vadd(vmul(ax, Math.cos(t)), [0, 0, 1], Math.sin(t)), nn = vcross(px, pp);
    g3limb(b, e, 1.7, 1.7, shade(L.dark, 0.2));
    for (const s of [-1, 1]) { const cc = vadd(vadd(e, px, -4), pp, s * 7.5); g3ell(cc, vmul(pp, 7), vmul(px, 5.4), vmul(nn, 1.5), L.skin, { spec: 0.8 }); g3ell(cc, vmul(pp, 3.6), vmul(px, 2.6), vmul(nn, 1.7), shade(L.skin, -0.4), { ol: 0 }); } }
  // bras : tube, avant-bras en manchon, rotules, pince
  const arm = (A, S0, z, front) => {
    const k = front ? 0 : -0.14, s0 = v3(S0, z), el = v3(A.j, z * 1.1), hd = v3(A.e, z * 0.9), u = vnorm(vsub(hd, el)), n = [-u[1], u[0], 0], or = shade(L.skin, k);
    g3limb(s0, el, th * 0.25, th * 0.25, shade(rod, k));
    g3limb(vmix(el, hd, 0.12), vmix(el, hd, 0.84), th * 0.54, th * 0.54, shade(L.main, k), { spec: 0.5 });
    g3tube(vmix(el, hd, 0.62), vmix(el, hd, 0.76), th * 0.6, th * 0.6, shade(L.accent, k), { ol: 0, emis: 0.3 });
    g3ball(el, th * 0.5, or, { spec: 0.8 }); g3ball(s0, th * 0.62, or, { spec: 0.8 });
    for (const s of [-1, 1]) { const p0 = vadd(hd, n, th * 0.25 * s), p1 = vadd(vadd(hd, u, th * 0.62), n, th * 0.78 * s), p2 = vadd(vadd(hd, u, th * 1.25), n, th * 0.32 * s); g3limb(p0, p1, th * 0.2, th * 0.19, or, { spec: 0.8 }); g3limb(p1, p2, th * 0.19, th * 0.15, or, { spec: 0.8 }); }
  };
  arm(aB, shB, -zs - th * 0.75, false);
  // jambes : tubes, genoux à rotule, gros souliers
  for (const [G, H0, z, front] of [[lB, hipB, -zh, false], [lF, hipF, zh, true]]) {
    const k = front ? 0 : -0.14, h3 = v3(H0, z * 0.8), kn = v3(G.j, z), ft = v3(G.e, z * 1.05);
    g3limb(h3, kn, th * 0.25, th * 0.25, shade(rod, k)); g3limb(kn, ft, th * 0.25, th * 0.25, shade(rod, k));
    g3ball(kn, th * 0.46, shade(L.skin, k), { spec: 0.8 });
    g3shoe(c, G, z, front, th * 1.1, shade(L.main, k - 0.04), shade(L.dark, k), 1.3);
  }
  // caisse rivetée, bassin, cadran dont les aiguilles tournent
  g3box(tp3(0, -0.14, 0), vmul(px, hipW * 0.94), vmul(ax, T * 0.3), [0, 0, hipW * 0.76], shade(L.dark, 0.1));
  g3box(tp3(0, 0.5, 0), vmul(px, shW * 1.08), vmul(ax, T * 1.12), [0, 0, bz * 2], L.main, metal);
  g3box(tp3(0, 1.04, 0), vmul(px, shW * 0.72), vmul(ax, T * 0.1), [0, 0, bz * 1.5], shade(L.main, -0.1), { ol: 0.9 });
  for (const [u, v] of [[-0.4, 0.92], [0.4, 0.92], [0.4, 0.1], [-0.4, 0.1]]) g3ball(tp3(shW * u, v, bz + 0.3), 1.6, shade(L.dark, 0.2), { ol: 0, spec: 0.8 });
  { const e = tp3(shW * 0.1, 0.56, bz), r = th * 1.08, a = fr * 0.05, a2 = a * 0.1 + 1;
    g3ell(e, [r + 1.6, 0, 0], [0, r + 1.6, 0], [0, 0, 1.0], L.skin, { spec: 0.8, ol: 1 }); g3ell(vadd(e, [0, 0, 0.5]), [r, 0, 0], [0, r, 0], [0, 0, 0.9], '#f8fafc', { ol: 0, emis: 0.5 });
    g3limb(vadd(e, [0, 0, 1.5]), vadd(e, [Math.cos(a) * r * 0.74, Math.sin(a) * r * 0.74, 1.5]), 0.7, 0.5, INK, { ol: 0, emis: 1 });
    g3limb(vadd(e, [0, 0, 1.5]), vadd(e, [Math.cos(a2) * r * 0.48, Math.sin(a2) * r * 0.48, 1.5]), 0.9, 0.7, INK, { ol: 0, emis: 1 });
    g3ball(vadd(e, [0, 0, 1.7]), 1.3, L.skin, { ol: 0 });
    for (let i = 0; i < 4; i++) { const q = i * Math.PI / 2; g3ball(vadd(e, [Math.cos(q) * r * 0.82, Math.sin(q) * r * 0.82, 1.3]), 0.7, shade(L.dark, 0.2), { ol: 0, emis: 1 }); } }
  // tête : boîtier, écran, yeux lumineux, antenne, boulons d'oreille
  g3limb([sh.x, sh.y - 1, 0], vadd(hf.H, hf.U, -hr * 0.8), th * 0.3, th * 0.3, rod);
  g3limb(at(-0.1, 0.9, 0), at(-0.2, 1.52, 0), 1.2, 1.2, shade(L.dark, 0.2), { ol: 0.9 });
  g3ball(at(-0.2, 1.62, 0), hr * (0.2 + 0.03 * Math.sin(fr * 0.15)), L.accent, { emis: 0.7, ol: 1 });
  for (const s of [1, -1]) g3ell(at(-0.05, -0.02, s * 0.9), vmul(hf.F, hr * 0.3), vmul(hf.U, hr * 0.3), vmul(hf.S, hr * 0.16), L.skin, { spec: 0.8 });
  g3box(hf.H, vmul(hf.F, hr * 1.9), vmul(hf.U, hr * 1.72), vmul(hf.S, hr * 1.68), L.main, metal);
  g3box(at(0, 0.9, 0), vmul(hf.F, hr * 1.5), vmul(hf.U, hr * 0.12), vmul(hf.S, hr * 1.3), shade(L.main, 0.3), { ol: 0.8 });
  g3box(at(0.94, -0.04, 0), vmul(hf.F, hr * 0.1), vmul(hf.U, hr * 1.06), vmul(hf.S, hr * 1.34), '#0f172a', { ol: 0.9, spec: 0.4 });
  const col = ex === 'hurt' || ex === 'dizzy' || ex === 'ko' || ex === 'angry' ? '#fca5a5' : L.accent, lit = { ol: 0, emis: 1 }, sp = (u, s) => at(1.0, u, s);
  for (const s of [0.34, -0.34]) {
    const y = 0.08, d = 0.17, ln = (u0, s0, u1, s1) => g3limb(sp(y + u0, s + s0), sp(y + u1, s + s1), hr * 0.05, hr * 0.05, col, lit);
    if (ex === 'dizzy') { ln(d, -d, -d, d); ln(-d, -d, d, d); }
    else if (ex === 'hurt') { ln(d, -d, 0, d * 0.8); ln(0, d * 0.8, -d, -d); }
    else if (ex === 'ko' || ex === 'blink') ln(0, -d, 0, d);
    else if (ex === 'happy') { ln(-d * 0.6, -d, d * 0.8, 0); ln(d * 0.8, 0, -d * 0.6, d); }
    else if (ex === 'atk' || ex === 'shout' || ex === 'focus' || ex === 'angry') { g3ell(sp(y - 0.04, s), vmul(hf.S, hr * 0.19), vmul(hf.U, hr * 0.15), vmul(hf.F, hr * 0.04), col, lit); ln(0.24, -d * (s > 0 ? -1 : 1), 0.1, d * (s > 0 ? -1 : 1)); }
    else if (ex === 'smug') { ln(0.08, -d, 0.08, d); g3ell(sp(y - 0.1, s), vmul(hf.S, hr * 0.15), vmul(hf.U, hr * 0.09), vmul(hf.F, hr * 0.04), col, lit); }
    else if (ex === 'worried') { g3ell(sp(y, s), vmul(hf.S, hr * 0.1), vmul(hf.U, hr * 0.12), vmul(hf.F, hr * 0.04), col, lit); ln(0.3, -d, 0.38, d); }
    else g3ell(sp(y, s), vmul(hf.S, hr * 0.17), vmul(hf.U, hr * 0.24), vmul(hf.F, hr * 0.04), col, lit);
  }
  if (ex === 'shout' || ex === 'hurt') { const zz = [[-0.3, -0.24], [-0.38, -0.08], [-0.3, 0.08], [-0.38, 0.24]]; for (let i = 0; i < 3; i++) g3limb(sp(zz[i][0], zz[i][1]), sp(zz[i + 1][0], zz[i + 1][1]), hr * 0.04, hr * 0.04, col, lit); }
  arm(aF, shF, zs + th * 0.75, true);
}


// ---------- TIC : la sentinelle du désert (modèle importé), posée sur le squelette du jeu ----------
SKIN3D.robot = function (c) {
  const m = g3model('robot'); if (!m) return g3robotCode(c);
  const f = c.f, O = ROBOT3, dbg = f && f.dbgAnim, s = c.h / 1.7 * O.k, yaw = G3.dbgYaw !== undefined ? G3.dbgYaw : c.P.gth === undefined ? 1.05 : c.P.gth;
  let A = dbg || c.P.anim, k = A ? 1 : 0, st = f ? O.st.get(f) : null; if (f && !st) O.st.set(f, st = { k: 0, fr: -9, A: null });
  if (st && !dbg) {                                                         // fondu entre l'animation embarquée et les poses du jeu
    const gap = c.fr - st.fr; st.k = gap > 3 || gap < 0 ? k : clamp(st.k + (A ? 1 : -1) * gap / 7, 0, 1); st.fr = c.fr; k = st.k;
    if (A) st.A = A; else if (k > 0) A = st.A;
  }
  const mats = m.mats, ik = O.ik || (O.ik = new Float32Array(mats.length));
  if (k < 1 || !A) { g3rigPose(c, m, Object.assign({ scale: s, yaw, noSkin: k > 0 && !!A }, O)); if (!(k > 0 && A)) return; ik.set(mats); }
  // animation embarquée (marche lourde), amplifiée pour que la foulée suive la vitesse du jeu ; le pied d'appui reste au sol
  const pose = g3pose(m, A.clip, A.f, O.tmp || (O.tmp = g3poseNew(m)), A.loop, 3), hip = m.an.tr[0] * 3, cl = m.an.clips[A.clip]; pose.t[hip] -= cl.t[0]; pose.t[hip + 2] -= cl.t[2];
  if (A.amp) g3poseAmp(m, A.clip, pose, A.amp);
  const G = gorG(c.h * O.k, { clip: A.clip, yaw: A.yaw === undefined ? yaw : A.yaw, ax: 0, az: 0 }, m);
  g3poseApply(m, pose, G, { noSkin: true });
  const fy = Math.min(g3jointAt(m, 'LeftFoot', G)[1], g3jointAt(m, 'RightFoot', G)[1]), dy = m.bind[m.id.LeftFoot * 3 + 1] * s - fy, e = easeIO(k);
  for (let j = 0; j < m.names.length; j++) mats[j * 12 + 7] += dy;
  if (k < 1) for (let i = 0; i < mats.length; i++) mats[i] = ik[i] + (mats[i] - ik[i]) * e;
  g3skin(m); G3.model = { m, look: O.look, ol: O.ol, shade: O.shade, fur: 0 };
};
const ROBOT3 = { k: 1.1, fist: 0.1, foot: 1, armZ: 0.6, legZ: 0.7, hipUp: 4, lift: 12, look: [1, 1, 1], shade: 0.5, ol: 0.5, st: new WeakMap() };
