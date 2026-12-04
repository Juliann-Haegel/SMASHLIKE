// ================= Personnages en volume : petit moteur 3D (WebGL) =================
// Les combattants sont modelés à partir de formes simples (sphères, tubes, prismes), posés sur le même squelette
// que le dessin 2D, puis rendus à part et recopiés dans l'image du jeu. Ombrage « dessin animé » et contour noir.
const G3 = { ok: null, size: 1024, cv: null, gl: null, list: [], mesh: {}, cols: {} };

function g3init() {
  if (G3.ok !== null) return G3.ok;
  G3.ok = false;
  if (typeof document === 'undefined') return false;
  try {
    const cv = document.createElement('canvas'); cv.width = cv.height = G3.size;
    const gl = cv.getContext('webgl', { antialias: true, alpha: true, premultipliedAlpha: true, depth: true });
    if (!gl) return false;
    cv.addEventListener('webglcontextlost', e => { e.preventDefault(); G3.ok = false; });
    cv.addEventListener('webglcontextrestored', () => { G3.ok = null; });
    const sh = (type, src) => { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s)); return s; };
    const vs = sh(gl.VERTEX_SHADER, `
      attribute vec3 aP; attribute vec3 aN;
      uniform mat4 uM; uniform mat3 uN; uniform vec2 uT; uniform vec3 uV; uniform float uO;
      varying vec3 vN;
      void main() {
        vec3 p = aP; p.xz *= mix(uT.x, uT.y, clamp(p.y, 0.0, 1.0));
        vec4 w = uM * vec4(p, 1.0); vec3 n = normalize(uN * aN);
        w.xyz += n * uO; vN = n;
        gl_Position = vec4(w.x * uV.x, (w.y - uV.z) * uV.y, -w.z * 0.003, 1.0);
      }`);
    const fs = sh(gl.FRAGMENT_SHADER, `
      precision mediump float;
      varying vec3 vN; uniform vec3 uC; uniform vec4 uK; uniform vec3 uL;
      void main() {
        if (uK.z > 0.5) { gl_FragColor = vec4(uC, 1.0); return; }
        vec3 n = normalize(vN); float d = dot(n, uL);
        float b = smoothstep(-0.06, 0.06, d) * 0.6 + smoothstep(0.5, 0.6, d) * 0.2;
        vec3 dark = uC * vec3(0.46, 0.43, 0.62);
        vec3 c = mix(dark, uC, 0.2 + b);
        float rim = pow(1.0 - max(n.z, 0.0), 2.5) * smoothstep(0.0, 0.7, n.y * 0.7 - n.x * 0.5 + 0.25);
        c += rim * 0.3 * vec3(0.75, 0.88, 1.0);
        vec3 h = normalize(uL + vec3(0.0, 0.0, 1.0));
        c = mix(c, vec3(1.0), smoothstep(0.9, 0.95, dot(n, h)) * uK.x);
        c = mix(c, uC, uK.y);
        c = mix(c, vec3(1.0), uK.w);
        gl_FragColor = vec4(c, 1.0);
      }`);
    const pr = gl.createProgram(); gl.attachShader(pr, vs); gl.attachShader(pr, fs); gl.bindAttribLocation(pr, 0, 'aP'); gl.bindAttribLocation(pr, 1, 'aN'); gl.linkProgram(pr);
    if (!gl.getProgramParameter(pr, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(pr));
    G3.u = {}; for (const k of ['uM', 'uN', 'uT', 'uV', 'uO', 'uC', 'uK', 'uL']) G3.u[k] = gl.getUniformLocation(pr, k);
    const mk = (v, idx) => { const vb = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, vb); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(v), gl.STATIC_DRAW); const ib = gl.createBuffer(); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ib); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(idx), gl.STATIC_DRAW); return { vb, ib, n: idx.length }; };
    { // sphère unité
      const v = [], ix = [], LA = 12, LO = 20;
      for (let i = 0; i <= LA; i++) for (let j = 0; j <= LO; j++) { const t = i / LA * Math.PI, p = j / LO * TAU, x = Math.sin(t) * Math.cos(p), y = Math.cos(t), z = Math.sin(t) * Math.sin(p); v.push(x, y, z, x, y, z); }
      for (let i = 0; i < LA; i++) for (let j = 0; j < LO; j++) { const a = i * (LO + 1) + j, b = a + LO + 1; ix.push(a, a + 1, b, b, a + 1, b + 1); }
      G3.mesh.sphere = mk(v, ix);
    }
    const tube = (n, flat) => {
      const v = [], ix = [];
      if (!flat) { for (let j = 0; j <= n; j++) { const p = j / n * TAU, x = Math.cos(p), z = Math.sin(p); v.push(x, 0, z, x, 0, z, x, 1, z, x, 0, z); } for (let j = 0; j < n; j++) { const a = j * 2; ix.push(a, a + 1, a + 2, a + 2, a + 1, a + 3); } }
      else for (let j = 0; j < n; j++) { const p0 = j / n * TAU, p1 = (j + 1) / n * TAU, pm = (p0 + p1) / 2, nx = Math.cos(pm), nz = Math.sin(pm), a = v.length / 6;
        for (const [p, y] of [[p0, 0], [p0, 1], [p1, 0], [p1, 1]]) v.push(Math.cos(p), y, Math.sin(p), nx, 0, nz); ix.push(a, a + 1, a + 2, a + 2, a + 1, a + 3); }
      return mk(v, ix);
    };
    G3.mesh.tube = tube(16, false); G3.mesh.prism = tube(4, true);
    { // cube unité
      const v = [], ix = [], F = [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]];
      for (const n of F) { const u = [n[1], n[2], n[0]], w = [n[1] * u[2] - n[2] * u[1], n[2] * u[0] - n[0] * u[2], n[0] * u[1] - n[1] * u[0]], a = v.length / 6;
        for (const [s, t] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) v.push((n[0] + u[0] * s + w[0] * t) / 2, (n[1] + u[1] * s + w[1] * t) / 2, (n[2] + u[2] * s + w[2] * t) / 2, n[0], n[1], n[2]); ix.push(a, a + 1, a + 2, a + 2, a + 1, a + 3); }
      G3.mesh.box = mk(v, ix);
    }
    gl.useProgram(pr); gl.enableVertexAttribArray(0); gl.enableVertexAttribArray(1);
    gl.enable(gl.DEPTH_TEST); gl.enable(gl.CULL_FACE); gl.clearColor(0, 0, 0, 0);
    const L = [0.42, 0.72, 0.55], ll = Math.hypot(L[0], L[1], L[2]); gl.uniform3f(G3.u.uL, L[0] / ll, L[1] / ll, L[2] / ll);
    G3.cv = cv; G3.gl = gl; G3.ok = true;
  } catch (e) { G3.ok = false; G3.err = String(e); }
  return G3.ok;
}

// --- petite algèbre
const v3 = (p, z) => [p.x, p.y, z || 0];
const vadd = (a, b, k) => [a[0] + b[0] * (k === undefined ? 1 : k), a[1] + b[1] * (k === undefined ? 1 : k), a[2] + b[2] * (k === undefined ? 1 : k)];
const vsub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const vmul = (a, k) => [a[0] * k, a[1] * k, a[2] * k];
const vlen = a => Math.hypot(a[0], a[1], a[2]);
const vnorm = a => { const l = vlen(a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
const vcross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const vmix = (a, b, k) => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k];
function g3col(c) {
  let r = G3.cols[c];
  if (!r) { let h = c; if (h[0] !== '#') { const m = /(\d+)[^\d]+(\d+)[^\d]+(\d+)/.exec(h); r = m ? [m[1] / 255, m[2] / 255, m[3] / 255] : [1, 0, 1]; } else { if (h.length === 4) h = '#' + h[1] + h[1] + h[2] + h[2] + h[3] + h[3]; r = [parseInt(h.slice(1, 3), 16) / 255, parseInt(h.slice(3, 5), 16) / 255, parseInt(h.slice(5, 7), 16) / 255]; } G3.cols[c] = r; }
  return r;
}
// --- formes (o : spec = reflet, emis = couleur pleine, ol = épaisseur du contour, 0 pour aucun)
function g3push(mesh, org, X, Y, Z, col, t0, t1, o) {
  if ((X[1] * Y[2] - X[2] * Y[1]) * Z[0] + (X[2] * Y[0] - X[0] * Y[2]) * Z[1] + (X[0] * Y[1] - X[1] * Y[0]) * Z[2] < 0) Z = [-Z[0], -Z[1], -Z[2]];   // repère toujours direct : les faces restent orientées vers l'extérieur
  const inv = v => { const l = v[0] * v[0] + v[1] * v[1] + v[2] * v[2] || 1; return [v[0] / l, v[1] / l, v[2] / l]; }, a = inv(X), b = inv(Y), c = inv(Z);
  G3.list.push({ mesh, M: [X[0], X[1], X[2], 0, Y[0], Y[1], Y[2], 0, Z[0], Z[1], Z[2], 0, org[0], org[1], org[2], 1], N: [a[0], a[1], a[2], b[0], b[1], b[2], c[0], c[1], c[2]], t0, t1, col: g3col(col), spec: (o && o.spec) || 0, emis: (o && o.emis) || 0, ol: o && o.ol !== undefined ? o.ol : 1.5 });
}
function g3tube(a, b, r1, r2, col, o) {
  const d = vsub(b, a), len = vlen(d); if (len < 0.01) return;
  const ax = vmul(d, 1 / len); let s1 = vcross(ax, [0, 0, 1]); if (vlen(s1) < 0.01) s1 = [1, 0, 0]; s1 = vnorm(s1); const s2 = vcross(s1, ax), R = Math.max(r1, r2, 0.01), fl = (o && o.flat) || 1;
  g3push(o && o.prism ? G3.mesh.prism : G3.mesh.tube, a, vmul(s1, R), d, vmul(s2, R * fl), col, r1 / R, r2 / R, o);
}
function g3ball(c, r, col, o) { const rr3 = typeof r === 'number' ? [r, r, r] : r; g3push(G3.mesh.sphere, c, [rr3[0], 0, 0], [0, rr3[1], 0], [0, 0, rr3[2]], col, 1, 1, o); }
function g3ell(c, X, Y, Z, col, o) { g3push(G3.mesh.sphere, c, X, Y, Z, col, 1, 1, o); }
function g3limb(a, b, r1, r2, col, o) { g3tube(a, b, r1, r2, col, o); const fl = (o && o.flat) || 1; g3ball(a, [r1, r1, r1 * fl], col, o); g3ball(b, [r2, r2, r2 * fl], col, o); }
function g3box(c, X, Y, Z, col, o) { g3push(G3.mesh.box, c, X, Y, Z, col, 1, 1, o); }

// Rend la liste de formes dans une vignette carrée couvrant x ∈ [-R, R], y ∈ [cy - R, cy + R], puis la recopie dans le canevas 2D courant.
function g3flush(ctx, R, cy, flash) {
  const gl = G3.gl, u = G3.u, m = ctx.getTransform(), sc = Math.max(Math.hypot(m.a, m.b), Math.hypot(m.c, m.d));
  const px = Math.min(G3.size, Math.max(96, Math.ceil(2 * R * sc / 32) * 32));
  gl.viewport(0, 0, px, px); gl.enable(gl.SCISSOR_TEST); gl.scissor(0, 0, px, px); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT); gl.disable(gl.SCISSOR_TEST);
  gl.uniform3f(u.uV, 1 / R, 1 / R, cy);
  const ink = g3col(OUTLINE);
  for (let pass = 0; pass < 2; pass++) {
    gl.cullFace(pass ? gl.BACK : gl.FRONT);
    let cur = null;
    for (const q of G3.list) {
      if (!pass && !q.ol) continue;
      if (q.mesh !== cur) { cur = q.mesh; gl.bindBuffer(gl.ARRAY_BUFFER, cur.vb); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, cur.ib); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 24, 0); gl.vertexAttribPointer(1, 3, gl.FLOAT, false, 24, 12); }
      gl.uniformMatrix4fv(u.uM, false, q.M); gl.uniformMatrix3fv(u.uN, false, q.N); gl.uniform2f(u.uT, q.t0, q.t1);
      if (!pass) { gl.uniform1f(u.uO, q.ol); gl.uniform3f(u.uC, ink[0], ink[1], ink[2]); gl.uniform4f(u.uK, 0, 0, 1, 0); }
      else { gl.uniform1f(u.uO, 0); gl.uniform3f(u.uC, q.col[0], q.col[1], q.col[2]); gl.uniform4f(u.uK, q.spec, q.emis, 0, flash || 0); }
      gl.drawElements(gl.TRIANGLES, cur.n, gl.UNSIGNED_SHORT, 0);
    }
  }
  G3.list.length = 0;
  ctx.drawImage(G3.cv, 0, G3.size - px, px, px, -R, -(cy + R), 2 * R, 2 * R);
}

// ================= Modèles =================
const SKIN3D = {};

// Tête commune : repère (avant F, haut U, côté S tourné vers la caméra) + visage expressif posé sur la sphère.
function g3headFrame(c, yaw) {
  const a = -c.ha, cy = Math.cos(yaw), sy = Math.sin(yaw);
  const F = [cy * Math.cos(a), cy * Math.sin(a), sy], U = [-Math.sin(a), Math.cos(a), 0], S = vcross(F, U), H = v3(c.head, 0), hr = c.hr;
  return { F, U, S, H, hr, at: (f, u, s) => [H[0] + (F[0] * f + U[0] * u + S[0] * s) * hr, H[1] + (F[1] * f + U[1] * u + S[1] * s) * hr, H[2] + (F[2] * f + U[2] * u + S[2] * s) * hr] };
}
function g3face(hf, ex, o) {
  const { F, U, S, hr, at } = hf, iris = o.iris || INK, brow = o.brow || INK, er = o.r || 0.24;
  const closed = ex === 'blink' || ex === 'ko' || ex === 'hurt' || ex === 'happy', fierce = ex === 'atk' || ex === 'shout' || ex === 'focus' || ex === 'angry';
  const eh = closed ? 0.14 : ex === 'smug' ? 0.55 : fierce ? 0.78 : ex === 'worried' ? 1.1 : 1;
  for (const s of [1, -1]) {
    const e = at(0.86, 0.06, s * 0.36), tilt = closed ? (ex === 'happy' ? -0.35 : ex === 'hurt' ? 0.5 : 0) * s : 0;
    const Ux = vadd(vmul(U, Math.cos(tilt)), S, Math.sin(tilt)), Sx = vadd(vmul(S, Math.cos(tilt)), U, -Math.sin(tilt));
    if (closed) g3ell(e, vmul(Sx, hr * er * 0.95), vmul(Ux, hr * er * 0.22), vmul(F, hr * 0.06), INK, { ol: 0, emis: 1 });
    else {
      g3ell(e, vmul(S, hr * er * 0.85), vmul(U, hr * er * 1.25 * eh), vmul(F, hr * 0.07), '#ffffff', { ol: 0.9, emis: 0.7 });
      const pk = ex === 'worried' ? 0.6 : 1, pe = vadd(vadd(e, F, hr * 0.045), S, hr * er * 0.12);
      g3ell(pe, vmul(S, hr * er * 0.52 * pk), vmul(U, hr * er * Math.min(0.95, 1.1 * eh) * pk), vmul(F, hr * 0.06), iris, { ol: 0, emis: 0.6 });
      g3ell(vadd(pe, F, hr * 0.03), vmul(S, hr * er * 0.26 * pk), vmul(U, hr * er * Math.min(0.6, 0.6 * eh) * pk), vmul(F, hr * 0.05), INK, { ol: 0, emis: 1 });
      g3ell(vadd(vadd(vadd(pe, F, hr * 0.06), U, hr * er * 0.42 * eh), S, hr * er * 0.2), vmul(S, hr * er * 0.2), vmul(U, hr * er * 0.2), vmul(F, hr * 0.04), '#ffffff', { ol: 0, emis: 1 });
    }
    if (!o.noBrow) {                                    // sourcil : sa pente dit l'humeur
      const sl = fierce ? -0.2 : ex === 'worried' || ex === 'hurt' ? 0.22 : ex === 'smug' ? (s > 0 ? 0.16 : 0) : 0.04, by = 0.06 + er * (closed ? 0.9 : 1.25 * eh + 0.42);
      g3limb(at(0.9, by + sl * 0.6, s * 0.36 - s * er * 0.9), at(0.84, by - sl * 0.6, s * 0.36 + s * er * 0.9), hr * 0.07, hr * 0.06, brow, { ol: 0 });
    }
  }
  if (o.noMouth) return;
  const m = at(0.93, -0.46, 0.05);
  if (ex === 'shout' || ex === 'hurt') { g3ell(m, vmul(S, hr * 0.2), vmul(U, hr * (ex === 'shout' ? 0.24 : 0.18)), vmul(F, hr * 0.06), '#5b1620', { ol: 0.8, emis: 1 }); if (ex === 'shout') g3ell(vadd(vadd(m, U, hr * 0.12), F, hr * 0.03), vmul(S, hr * 0.14), vmul(U, hr * 0.05), vmul(F, hr * 0.04), '#ffffff', { ol: 0, emis: 1 }); }
  else if (ex === 'happy') g3ell(m, vmul(S, hr * 0.2), vmul(U, hr * 0.13), vmul(F, hr * 0.06), '#5b1620', { ol: 0.8, emis: 1 });
  else {
    const up = ex === 'angry' || ex === 'worried' || ex === 'ko' || ex === 'dizzy' ? -0.07 : ex === 'atk' || ex === 'focus' ? 0 : 0.07, sm = ex === 'smug' ? 0.08 : 0;
    g3limb(at(0.9, -0.46 + up, -0.16), at(0.94, -0.46, 0.04), hr * 0.045, hr * 0.045, INK, { ol: 0, emis: 1 });
    g3limb(at(0.94, -0.46, 0.04), at(0.86, -0.46 + up + sm, 0.26), hr * 0.045, hr * 0.045, INK, { ol: 0, emis: 1 });
  }
  g3ball(at(0.98, -0.16, 0.02), hr * 0.09, shade(o.skin, -0.12), { ol: 0 });       // nez
}

// ---------- KAEL : tunique, cape, épaulière, bottes, cheveux en pics, épée longue ----------
SKIN3D.blade = function (c) {
  const { L, P, sk, th, w, T, hr, hip, sh, shF, shB, hipF, hipB, aF, aB, lF, lB, D, fr, shW, hipW } = c;
  const zs = shW * 0.42, zh = hipW * 0.34, ax = vnorm([sh.x - hip.x, sh.y - hip.y, 0]), px = [ax[1], -ax[0], 0];
  const tp3 = (u, v, z) => [hip.x + (sh.x - hip.x) * v + px[0] * u, hip.y + (sh.y - hip.y) * v + px[1] * u, z];
  // cape : une étoffe épaisse qui suit l'élan
  { const amp = 0.6 + Math.min(4, c.sp * 0.4), rz = shW * 0.4; let p = [sh.x - px[0] * shW * 0.42 - ax[0] * 2, sh.y - px[1] * shW * 0.42 - ax[1] * 2, -0.5], dir = vnorm([-0.3 + D.x * 0.5, -0.95 + (D.y + 1) * 0.5, 0]);
    const rad = i => 2.4 + i * 0.85;
    for (let i = 0; i < 5; i++) {
      const sway = Math.sin(fr * 0.3 - i * 0.9) * amp * (0.5 + i * 0.45), nd = vnorm([dir[0] + D.x * 0.22 * i - 0.07 * i, dir[1] + (D.y + 1) * 0.2 * i, 0]);
      const q = [p[0] + nd[0] * T * 0.26 + sway * 0.5, p[1] + nd[1] * T * 0.26, -0.5];
      g3limb(p, q, rad(i), rad(i + 1), L.accent, { flat: rz / Math.max(rad(i), rad(i + 1)) * (1 + i * 0.08) });
      g3limb(vadd(p, [1.2, 0, 0]), vadd(q, [1.6, -1, 0]), rad(i) * 0.8, rad(i + 1) * 0.8, shade(L.dark, 0.05), { ol: 0, flat: rz * 0.9 / Math.max(rad(i), rad(i + 1)) });   // doublure sombre, côté corps
      p = q;
    } }
  // jambes : pantalon, bottes hautes à revers, pieds
  for (const [G, H0, z, front] of [[lB, hipB, -zh, false], [lF, hipF, zh, true]]) {
    const hp3 = v3(H0, z * 0.8), kn = v3(G.j, z), ft = v3(G.e, z * 1.05), k = front ? 0 : -0.14;
    g3limb(hp3, kn, th * 0.64, th * 0.52, shade(L.dark, 0.12 + k));
    g3limb(vmix(kn, ft, 0.2), ft, th * 0.6, th * 0.5, shade(LEATHER, k));
    g3tube(vmix(kn, ft, 0.12), vmix(kn, ft, 0.34), th * 0.7, th * 0.66, shade(L.accent, k - 0.05));
    const flat = front ? c.flatF : c.flatB, sd = vnorm(vsub(ft, kn)), fw = flat ? [1, 0, 0] : vnorm([-sd[1], sd[0], 0]), fu = flat ? [0, 1, 0] : vmul(sd, -1);
    const fc = vadd(vadd(ft, fw, th * 0.5), fu, -th * 0.12);
    g3ell(fc, vmul(fw, th * 1.02), vmul(fu, th * 0.48), [0, 0, th * 0.56], shade(LEATHER, k - 0.14));
    g3ell(vadd(fc, fu, -th * 0.3), vmul(fw, th * 1.06), vmul(fu, th * 0.2), [0, 0, th * 0.6], shade(LEATHER, -0.55));
  }
  // tronc : tunique évasée, ceinture, boucle, baudrier, col
  const rH = hipW * 0.5, rS = shW * 0.5, dz = 0.82;
  g3tube(tp3(0, -0.34, 0), tp3(0, 0.1, 0), rH + 3.2, rH + 0.6, shade(L.main, -0.16), { flat: dz });
  g3limb(tp3(0, 0.02, 0), tp3(0, 0.9, 0), rH, rS, L.main, { flat: dz });
  g3tube(tp3(0, 0.05, 0), tp3(0, 0.2, 0), rH + 0.9, rH + 1.1, LEATHER, { flat: dz });
  g3box(tp3(rH * 0.75, 0.125, rH * dz * 0.72), vmul(px, 3.6), vmul(ax, 4.4), [0, 0, 3], L.accent, { spec: 0.8 });
  g3limb(tp3(rS * 0.55, 0.92, rS * dz * 0.78), tp3(-rH * 0.2, 0.3, rH * dz + 1.4), 1.5, 1.5, LEATHER, { ol: 0.8 });
  g3limb(tp3(-rH * 0.2, 0.3, rH * dz + 1.4), tp3(-rH * 0.9, 0.2, rH * dz * 0.4), 1.5, 1.5, LEATHER, { ol: 0.8 });
  g3tube(tp3(0.5, 0.86, 0.5), tp3(0.8, 1.04, 0.5), rS * 0.62, rS * 0.5, shade(L.dark, 0.1), { flat: 0.9 });
  // bras : manche, brassard cerclé, gant ; épaulière d'acier devant
  for (const [A, S0, z, front] of [[aB, shB, -zs, false], [aF, shF, zs, true]]) {
    const s0 = v3(S0, z), el = v3(A.j, z * 1.12), hd = v3(A.e, z * 0.9), k = front ? 0 : -0.14;
    g3limb(s0, el, th * 0.56, th * 0.47, shade(L.main, k));
    g3limb(vmix(el, hd, 0.25), vmix(el, hd, 0.92), th * 0.52, th * 0.46, shade(LEATHER, k));
    g3tube(vmix(el, hd, 0.2), vmix(el, hd, 0.4), th * 0.6, th * 0.56, shade(L.accent, k));
    g3ball(hd, th * 0.6, shade(LEATHER, k - 0.2));
    if (front) { g3ell(vadd(s0, [-1, 2.5, 1]), [th * 0.86, 0, 0], [0, th * 0.74, 0], [0, 0, th * 0.86], shade(STEEL, -0.05), { spec: 1 }); g3ball(vadd(s0, [-1, 2.5, th * 0.86]), th * 0.2, L.accent, { ol: 0 }); }
  }
  // cou et tête
  const hf = g3headFrame(c, 0.62), at = hf.at;
  g3limb([sh.x + 1, sh.y - 2, 0], vadd(hf.H, hf.U, -hr * 0.6), th * 0.32, th * 0.32, shade(L.skin, -0.14));
  g3ball(hf.H, hr, L.skin);
  g3ball(at(-0.1, -0.05, 0.93), hr * 0.2, shade(L.skin, -0.08), { ol: 0.8 });                                            // oreille
  g3ell(at(-0.2, 0.22, 0), vmul(hf.F, hr * 0.98), vmul(hf.U, hr * 0.98), vmul(hf.S, hr * 1.04), L.hair);                 // chevelure
  const sway = [D.x * hr * 0.3, (D.y + 1) * hr * 0.3, 0];
  for (const [f, u, s, len, r, sw] of [[0.5, 0.92, 0.18, 0.85, 0.42, 0], [0.12, 1, -0.2, 1.0, 0.46, 0], [-0.28, 0.95, 0.3, 0.95, 0.46, 0.3], [-0.5, 0.8, -0.35, 0.9, 0.44, 0.4], [-0.82, 0.55, 0.15, 1.05, 0.46, 0.8],
    [-0.95, 0.1, -0.2, 1.0, 0.44, 1], [-0.9, -0.3, 0.25, 0.85, 0.4, 1], [0.75, 0.72, -0.3, 0.6, 0.34, 0], [0.2, 0.75, 0.75, 0.6, 0.36, 0.2], [-0.4, 0.5, 0.85, 0.7, 0.38, 0.5]]) {
    const d = vnorm([f, u, s]), b = at(d[0] * 0.55 - 0.1, d[1] * 0.55 + 0.12, d[2] * 0.6), tip = vadd(at(d[0] * (0.7 + len) - 0.1, d[1] * (0.7 + len) + 0.12, d[2] * (0.7 + len)), sway, sw);
    g3tube(b, tip, hr * r, 0, L.hair);
  }
  g3tube(at(0.02, 0.3, 0), at(0.02, 0.52, 0), hr * 1.045, hr * 1.0, L.accent, { ol: 0.9 });                               // bandeau
  { let p = at(-0.98, 0.4, 0.1); for (const [j, col] of [[0, L.accent], [1, shade(L.accent, -0.2)]]) { let q0 = p; for (let i = 0; i < 3; i++) { const q1 = [q0[0] + (-0.9 + D.x * 0.8) * hr * 0.42 + Math.sin(fr * 0.4 + i + j * 2) * 1.2, q0[1] + (-0.3 + j * 0.4 + (D.y + 1) * 0.6) * hr * 0.42, q0[2] - 0.5]; g3limb(q0, q1, 1.6, 1.4, col, { ol: 0.8, flat: 0.5 }); q0 = q1; } } }
  g3face(hf, P.face, { brow: shade(L.hair, -0.3), skin: L.skin, iris: '#1e3a8a', r: 0.3 });
  // épée : fusée, pommeau, garde, lame à deux pans et pointe
  { const hd = v3(aF.e, zs * 0.9); let dx, dy, bl = sk.blade;
    if (P.wTip) { dx = P.wTip.x - hd[0]; dy = P.wTip.y - hd[1]; const d = Math.hypot(dx, dy) || 1; dx /= d; dy /= d; bl = clamp(d, bl * 0.8, bl * 1.3); } else { dx = Math.cos(P.wA); dy = Math.sin(P.wA); }
    const at2 = (a, b) => [hd[0] + dx * a - dy * b, hd[1] + dy * a + dx * b, hd[2]];
    g3limb(at2(-6, 0), at2(5, 0), 1.7, 1.7, LEATHER);
    g3ball(at2(-8.5, 0), 3, L.accent, { spec: 1 });
    g3limb(at2(5.5, -9), at2(5.5, 9), 1.8, 1.8, L.accent, { spec: 1 }); g3ball(at2(5.5, 0), 2.6, L.main, { spec: 1 });
    g3tube(at2(6.5, 0), at2(bl - 11, 0), 4, 3.5, '#eef3fb', { prism: 1, flat: 0.34, spec: 0.5 });
    g3tube(at2(bl - 11, 0), at2(bl, 0), 3.5, 0.05, '#eef3fb', { prism: 1, flat: 0.34, spec: 0.5 });
    if (P.drive > 0.5 || P.face === 'focus') g3ball(at2(bl * 0.82, 0), 2.2 + Math.sin(fr * 0.9), '#ffffff', { ol: 0, emis: 1 });
  }
};
