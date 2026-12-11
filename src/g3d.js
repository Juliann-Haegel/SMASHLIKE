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
      varying vec3 vN; varying vec3 vP;
      void main() {
        vec3 p = aP; vP = aP; p.xz *= mix(uT.x, uT.y, clamp(p.y, 0.0, 1.0));
        vec4 w = uM * vec4(p, 1.0); vec3 n = normalize(uN * aN);
        w.xyz += n * uO; vN = n;
        gl_Position = vec4(w.x * uV.x, (w.y - uV.z) * uV.y, -w.z * 0.003, 1.0);
      }`);
    const fs = sh(gl.FRAGMENT_SHADER, `
      #ifdef GL_FRAGMENT_PRECISION_HIGH
      precision highp float;
      #else
      precision mediump float;
      #endif
      varying vec3 vN; varying vec3 vP; uniform vec3 uC; uniform vec4 uK; uniform vec3 uL; uniform vec3 uP;
      void main() {
        if (uK.z > 0.5) { gl_FragColor = vec4(uC, 1.0); return; }
        vec3 n = normalize(vN); float d = dot(n, uL);
        float b = smoothstep(-0.06, 0.06, d) * 0.6 + smoothstep(0.5, 0.6, d) * 0.2;
        // matière : un léger moutonnement partout, plus un motif propre à la surface (mèches, trame, mouchetures, bandes, barbes de plume, tôle)
        float t = 0.0, id = uP.x, a = atan(vP.z, vP.x);
        if (id > 0.5) {
          if (id < 1.5) t = smoothstep(0.2, 0.9, sin(a * uP.z + sin(vP.y * 7.0) * 1.2));
          else if (id < 2.5) t = 0.5 + 0.5 * sin(vP.y * uP.z * 3.0) * sin(a * uP.z);
          else if (id < 3.5) { vec3 q = vP * uP.z; t = smoothstep(0.35, 0.75, sin(q.x * 1.7 + sin(q.y * 2.3)) * sin(q.y * 1.9 + sin(q.z * 2.1)) * sin(q.z * 2.3 + q.x)); }
          else if (id < 4.5) t = smoothstep(0.34, 0.48, abs(fract(vP.y * uP.z) - 0.5));
          else if (id < 5.5) t = max(smoothstep(0.3, 0.9, sin((vP.x * 1.2 + abs(vP.y)) * uP.z)) * 0.7, 1.0 - smoothstep(0.03, 0.1, abs(vP.y)));
          else if (id < 6.5) t = max(smoothstep(0.93, 0.99, sin(vP.y * uP.z)), smoothstep(0.93, 0.99, sin(vP.x * uP.z * 0.7 + 1.0)));
          else t = smoothstep(0.25, 0.9, sin(a * uP.z + sin(vP.y * 9.0) * 1.6)) * smoothstep(-0.1, 0.7, sin(vP.y * uP.z * 0.9 + a * 5.0));
        }
        float mo = sin(vP.x * 6.1 + sin(vP.y * 4.3) * 1.7) * sin(vP.y * 5.3 + sin(vP.z * 3.9) * 1.7);
        vec3 base = uC * (1.0 - t * uP.y) * (1.0 + mo * 0.04);
        vec3 dark = base * vec3(0.46, 0.43, 0.62);
        vec3 c = mix(dark, base, 0.2 + b);
        c *= 0.94 + 0.08 * smoothstep(-0.6, 0.9, n.y);
        float rim = pow(1.0 - max(n.z, 0.0), 2.5) * smoothstep(0.0, 0.7, n.y * 0.7 - n.x * 0.5 + 0.25);
        c += rim * 0.3 * vec3(0.75, 0.88, 1.0);
        vec3 h = normalize(uL + vec3(0.0, 0.0, 1.0));
        c = mix(c, vec3(1.0), smoothstep(0.9, 0.95, dot(n, h)) * uK.x);
        c = mix(c, base, uK.y);
        c = mix(c, vec3(1.0), uK.w);
        gl_FragColor = vec4(c, 1.0);
      }`);
    const pr = gl.createProgram(); gl.attachShader(pr, vs); gl.attachShader(pr, fs); gl.bindAttribLocation(pr, 0, 'aP'); gl.bindAttribLocation(pr, 1, 'aN'); gl.linkProgram(pr);
    if (!gl.getProgramParameter(pr, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(pr));
    G3.prog = pr; G3.prog2 = null; for (const k in G3M) delete G3M[k];
    G3.u = {}; for (const k of ['uM', 'uN', 'uT', 'uV', 'uO', 'uC', 'uK', 'uL', 'uP']) G3.u[k] = gl.getUniformLocation(pr, k);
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
// --- formes (o : spec = reflet, emis = couleur pleine, ol = épaisseur du contour, 0 pour aucun, pat = [motif, force, finesse])
const G3PAT = { strand: 1, weave: 2, spots: 3, bands: 4, feather: 5, plate: 6, fur: 7 };
function g3push(mesh, org, X, Y, Z, col, t0, t1, o) {
  if ((X[1] * Y[2] - X[2] * Y[1]) * Z[0] + (X[2] * Y[0] - X[0] * Y[2]) * Z[1] + (X[0] * Y[1] - X[1] * Y[0]) * Z[2] < 0) Z = [-Z[0], -Z[1], -Z[2]];   // repère toujours direct : les faces restent orientées vers l'extérieur
  const inv = v => { const l = v[0] * v[0] + v[1] * v[1] + v[2] * v[2] || 1; return [v[0] / l, v[1] / l, v[2] / l]; }, a = inv(X), b = inv(Y), c = inv(Z);
  G3.list.push({ mesh, M: [X[0], X[1], X[2], 0, Y[0], Y[1], Y[2], 0, Z[0], Z[1], Z[2], 0, org[0], org[1], org[2], 1], N: [a[0], a[1], a[2], b[0], b[1], b[2], c[0], c[1], c[2]], t0, t1, col: g3col(col), spec: (o && o.spec) || 0, emis: (o && o.emis) || 0, ol: o && o.ol !== undefined ? o.ol : 1.5, pat: o && o.pat ? [G3PAT[o.pat[0]] || 0, o.pat[1], o.pat[2]] : null });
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
  const px = Math.min(G3.size, Math.max(128, Math.ceil(2 * R * sc * 1.5 / 32) * 32));
  gl.viewport(0, 0, px, px); gl.enable(gl.SCISSOR_TEST); gl.scissor(0, 0, px + 2, px + 2); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT); gl.disable(gl.SCISSOR_TEST);
  gl.uniform3f(u.uV, 1 / R, 1 / R, cy);
  g3drawModel(flash, R, cy);
  const ink = g3col(OUTLINE);
  for (let pass = 0; pass < 2; pass++) {
    gl.cullFace(pass ? gl.BACK : gl.FRONT);
    let cur = null;
    for (const q of G3.list) {
      if (!pass && !q.ol) continue;
      if (q.mesh !== cur) { cur = q.mesh; gl.bindBuffer(gl.ARRAY_BUFFER, cur.vb); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, cur.ib); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 24, 0); gl.vertexAttribPointer(1, 3, gl.FLOAT, false, 24, 12); }
      gl.uniformMatrix4fv(u.uM, false, q.M); gl.uniformMatrix3fv(u.uN, false, q.N); gl.uniform2f(u.uT, q.t0, q.t1);
      if (!pass) { gl.uniform1f(u.uO, q.ol); gl.uniform3f(u.uC, ink[0], ink[1], ink[2]); gl.uniform4f(u.uK, 0, 0, 1, 0); }
      else { gl.uniform1f(u.uO, 0); gl.uniform3f(u.uC, q.col[0], q.col[1], q.col[2]); gl.uniform4f(u.uK, q.spec, q.emis, 0, flash || 0); if (q.pat) gl.uniform3f(u.uP, q.pat[0], q.pat[1], q.pat[2]); else gl.uniform3f(u.uP, 0, 0, 0); }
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
      g3ell(e, vmul(S, hr * er * 0.85 + 0.75), vmul(U, hr * er * 1.25 * eh + 0.75), vmul(F, hr * 0.06), INK, { ol: 0, emis: 1 });
      g3ell(vadd(e, F, hr * 0.02), vmul(S, hr * er * 0.85), vmul(U, hr * er * 1.25 * eh), vmul(F, hr * 0.075), '#ffffff', { ol: 0, emis: 0.7 });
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
    const up = ex === 'angry' || ex === 'worried' || ex === 'ko' || ex === 'dizzy' ? -0.06 : ex === 'atk' || ex === 'focus' ? 0 : 0.06, sm = ex === 'smug' ? 0.07 : 0, mc = o.mouth || '#6b2a2a';
    const on = (u, s) => at(Math.sqrt(Math.max(0.1, 1 - u * u - s * s)) + 0.005, u, s), pts = [on(-0.44 + up, -0.1), on(-0.47, 0.06), on(-0.44 + up + sm, 0.24)];
    for (let i = 0; i < 2; i++) g3limb(pts[i], pts[i + 1], hr * 0.032, hr * 0.032, mc, { ol: 0, emis: 1 });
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

// ---------- PLUME : oiseau tout en rondeurs, ailes en éventail de plumes, crête, queue, bec et serres ----------
function g3mixc(a, b, k) { const A = g3col(a), B = g3col(b); return `rgb(${Math.round((A[0] + (B[0] - A[0]) * k) * 255)},${Math.round((A[1] + (B[1] - A[1]) * k) * 255)},${Math.round((A[2] + (B[2] - A[2]) * k) * 255)})`; }
// plume : une feuille mince posée de sa base vers « dir », avec une pointe colorée
function g3feather(base, dir, len, wd, col, tip, o) {
  const d = vnorm(dir); let n = vcross([0, 0, 1], d); if (vlen(n) < 0.05) n = [0, 1, 0]; n = vnorm(n); const z = vcross(d, n), th = (o && o.thick) || wd * 0.3, ol = o && o.ol !== undefined ? o.ol : 0.9;
  g3ell(vadd(base, d, len * 0.5), vmul(d, len * 0.52), vmul(n, wd), vmul(z, th), col, { ol, pat: ['feather', 0.13, 26] });
  if (tip) g3ell(vadd(base, d, len * 0.8), vmul(d, len * 0.225), vmul(n, wd * 0.72), vmul(z, th * 1.12), tip, { ol: 0 });
}
SKIN3D.bird = function (c) {
  const { L, P, sk, th, w, T, hr, hip, sh, shF, shB, hipF, hipB, aF, aB, lF, lB, D, fr, shW, hipW } = c;
  const ax = vnorm([sh.x - hip.x, sh.y - hip.y, 0]), px = [ax[1], -ax[0], 0], zs = w * 0.33, zh = w * 0.17;
  const tp3 = (u, v, z) => [hip.x + (sh.x - hip.x) * v + px[0] * u, hip.y + (sh.y - hip.y) * v + px[1] * u, z];
  const grey = shade(L.dark, 0.3), soft = shade(L.main, -0.1);
  // queue : quatre grandes plumes en éventail, qui suivent l'élan
  for (let i = 0; i < 4; i++) {
    const zf = (i - 1.5) * 0.7, dir = [-0.95 + D.x * 0.45, 0.5 - i * 0.27 + (D.y + 1) * 0.5 + Math.sin(fr * 0.13 + i) * 0.04, zf * 0.22];
    g3feather(tp3(-w * 0.2, 0.08 - i * 0.03, zf * 2.4), dir, w * (0.86 - i * 0.05), 4.6, i % 2 ? L.main : soft, i % 2 ? L.accent : grey, { thick: 1.3 });
  }
  // aile : os, couvertures, puis rémiges en éventail (primaires au bout, secondaires le long de l'avant-bras)
  const wing = (A, S0, z, front) => {
    const k = front ? 0 : -0.12, S = v3(S0, z * 0.85), J = v3(A.j, z * 1.1), E = v3(A.e, z), u = vnorm(vsub(E, J)), v = vnorm(vsub(J, S));
    let n = [u[1], -u[0], 0]; if (n[0] * -0.45 - n[1] < 0) n = vmul(n, -1);                                        // bord de fuite : vers le bas et l'arrière
    const zo = front ? 1 : -1, base = shade(L.main, k), lay = i => [0, 0, -zo * (0.5 + i * 0.28)];
    for (let i = 0; i < 2; i++) { const p = vadd(vmix(S, J, 0.78 - i * 0.42), lay(8 + i)); g3feather(p, vadd(n, v, 0.2), th * (2.3 - i * 0.5), th * 0.62, base, shade(grey, k), { thick: 1.1 }); }
    for (let i = 0; i < 3; i++) { const p = vadd(vmix(J, E, 0.74 - i * 0.3), lay(5 + i)); g3feather(p, vadd(n, u, 0.25), th * 2.8, th * 0.66, base, shade(grey, k), { thick: 1.1 }); }
    for (let i = 0; i < 4; i++) { const q = i / 3, dir = vadd(vmul(u, 1 - q * 0.85), n, 0.15 + q * 0.95); g3feather(vadd(vadd(E, u, -th * 0.3), lay(i)), dir, th * (3.7 - q * 0.7), th * 0.6, base, shade(L.accent, k), { thick: 1.1 }); }
    g3limb(S, J, th * 0.46, th * 0.4, base, { flat: 0.8, ol: 0.9 }); g3limb(J, E, th * 0.4, th * 0.3, base, { flat: 0.8, ol: 0.9 });
    const nv = (() => { let q = [v[1], -v[0], 0]; if (q[0] * n[0] + q[1] * n[1] < 0) q = vmul(q, -1); return q; })();
    g3ell(vadd(vadd(vmix(S, J, 0.5), nv, th * 0.34), [0, 0, zo * 0.5]), vmul(v, vlen(vsub(J, S)) * 0.66), vmul(nv, th * 0.9), [0, 0, th * 0.56], base, { ol: 0.8 });   // couvertures du bras
    g3ell(vadd(vadd(vmix(J, E, 0.5), n, th * 0.38), [0, 0, zo * 0.4]), vmul(u, vlen(vsub(E, J)) * 0.62), vmul(n, th * 0.82), [0, 0, th * 0.5], shade(L.main, k - 0.03), { ol: 0.8 });   // et de l'avant-bras
    g3ball(vadd(S, [0, 0, zo * 0.4]), th * 0.62, base, { ol: 0.9 });
  };
  wing(aB, shB, -zs, false);
  // pattes : cuisse emplumée, tarse fin bagué, serres à trois doigts et un ergot
  for (const [G, H0, z, front] of [[lB, hipB, -zh, false], [lF, hipF, zh, true]]) {
    const k = front ? 0 : -0.14, h3 = v3(H0, z * 0.8), kn = v3(G.j, z), ft = v3(G.e, z * 1.05), col = shade(L.skin, k), flat = front ? c.flatF : c.flatB;
    g3limb(h3, kn, th * 0.92, th * 0.46, shade(L.main, k - 0.04));
    g3limb(kn, ft, th * 0.3, th * 0.27, col);
    g3tube(vmix(kn, ft, 0.45), vmix(kn, ft, 0.68), th * 0.42, th * 0.42, shade(L.accent, k), { ol: 0.8 });
    const sd = vnorm(vsub(ft, kn)), fw = flat ? [1, 0, 0] : vnorm([-sd[1] * 0.85 + sd[0] * 0.4, sd[0] * 0.85 + sd[1] * 0.4, 0]), dn = flat ? [0, -1, 0] : sd, lift = th * 0.42;
    for (const zz of [-0.55, 0, 0.55]) g3limb(ft, vadd(vadd(vadd(ft, fw, th * (zz ? 1.25 : 1.55)), dn, lift * 0.75), [0, 0, 1], zz * th * 1.1), th * 0.27, th * 0.14, col, { ol: 1.1 });
    g3limb(ft, vadd(vadd(ft, fw, -th * 0.75), dn, lift * 0.75), th * 0.25, th * 0.13, col, { ol: 1.1 });
  }
  // corps : un œuf dodu, ventre rosé, duvet sur le poitrail, collerette
  const bc = tp3(0, 0.44, 0);
  g3ell(bc, vmul(px, w * 0.41), vmul(ax, T * 0.78), [0, 0, w * 0.37], L.main, { pat: ['spots', 0.07, 7] });
  g3ell(vadd(vadd(bc, px, w * 0.1), ax, -T * 0.08), vmul(px, w * 0.37), vmul(ax, T * 0.62), [0, 0, w * 0.31], g3mixc(L.main, L.accent, 0.28), { ol: 0 });
  for (const [u, v0, z] of [[0.36, 0.66, 0.1], [0.4, 0.46, -0.05], [0.36, 0.28, 0.12], [0.3, 0.56, 0.2], [0.3, 0.36, 0.22]]) { const p = tp3(w * u, v0, w * z); g3tube(p, vadd(vadd(p, px, 2.2), ax, -3.6), 1.7, 0.1, soft, { ol: 0.5 }); }
  for (let i = 0; i < 9; i++) {
    const a = i / 9 * TAU + 0.3, cs = Math.cos(a), sn = Math.sin(a), r = shW * 0.34, p = tp3(cs * r, 0.94, sn * r * 0.9);
    g3tube(p, vadd(vadd(vadd(p, px, cs * 4.4), [0, 0, 1], sn * 4.4), ax, -5.2), 3.5, 0.2, i % 2 ? L.main : shade(L.main, -0.08), { ol: 0.8 });
  }
  // tête : crête, marque de l'œil, bec, grands yeux
  const hf = g3headFrame(c, 0.62), at = hf.at, ex = P.face;
  g3limb([sh.x + 1, sh.y - 3, 0], vadd(hf.H, hf.U, -hr * 0.5), th * 0.8, th * 0.8, L.main, { ol: 0 });
  const fl = Math.sin(fr * 0.2 + (c.f ? c.f.id : 0)) * 0.08;
  [[-0.35, 1.0, 1.3], [-0.75, 0.8, 1.15], [-1.0, 0.35, 0.95]].forEach((q, i) => {
    const b = at(-0.1 - i * 0.2, 0.8 - i * 0.2, 0), dir = vadd(vadd(vmul(hf.F, q[0]), hf.U, q[1] + fl), [D.x * 0.5, (D.y + 1) * 0.5, 0]);
    g3feather(b, dir, hr * q[2], hr * 0.27, i % 2 ? shade(L.accent, -0.15) : L.accent, null, { thick: hr * 0.2 });
  });
  g3ball(hf.H, hr, L.main, { pat: ['spots', 0.05, 6] });
  for (const s of [1, -1]) {
    g3ell(at(0.2, 0.24, s * 0.8), vmul(hf.F, hr * 0.62), vmul(hf.U, hr * 0.2), vmul(hf.S, hr * 0.24), L.accent, { ol: 0 });           // marque de l'œil, étirée vers l'arrière
    g3ell(at(0.6, -0.38, s * 0.62), vmul(hf.F, hr * 0.14), vmul(hf.U, hr * 0.14), vmul(hf.S, hr * 0.2), g3mixc(L.main, L.accent, 0.5), { ol: 0 });   // joue
  }
  const open = P.beak !== undefined ? P.beak : ex === 'shout' || ex === 'hurt' ? 0.3 : ex === 'atk' ? 0.12 : 0;
  g3tube(at(0.72, -0.34, 0), at(1.5, -0.3 - open, 0), hr * 0.25, hr * 0.03, shade(L.skin, -0.22), { ol: 1.1 });                       // bec inférieur
  g3tube(at(0.7, -0.14, 0), at(1.9, -0.2 + open * 0.4, 0), hr * 0.36, hr * 0.03, L.skin, { ol: 1.1 });                               // bec supérieur
  g3ball(at(0.76, -0.14, 0), hr * 0.36, L.skin, { ol: 0 });
  g3ball(at(1.08, 0.02, 0.2), hr * 0.05, shade(L.skin, -0.45), { ol: 0, emis: 1 });
  g3face(hf, ex, { noMouth: true, noBrow: !(ex === 'atk' || ex === 'shout' || ex === 'focus' || ex === 'angry'), brow: L.dark, skin: L.main, iris: '#3b1d4a', r: 0.29 });
  wing(aF, shF, zs, true);
};

// ================= Modèles importés (.glb riggés, convertis par tools/model.py) =================
// Le maillage est déformé par ses os côté processeur, puis dessiné avec sa texture, le même ombrage et le même contour.
const G3M = {}, G3AN = {};
function g3model(kind) {
  let m = G3M[kind]; if (m) return m.ready ? m : null;
  const src = typeof MODELS !== 'undefined' ? MODELS[kind] : null; if (!src || !g3init()) return null;
  const gl = G3.gl, raw = s => { const b = atob(s), u = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) u[i] = b.charCodeAt(i); return u; };
  m = G3M[kind] = { ready: false, nv: src.nv, ni: src.ni, names: src.names, parent: src.parent, bind: src.bind, id: {} };
  src.names.forEach((n, i) => { m.id[n] = i; });
  const qp = new Uint16Array(raw(src.pos).buffer), qn = new Int8Array(raw(src.nrm).buffer), quv = new Uint16Array(raw(src.uv).buffer), qw = raw(src.wt);
  m.pos = new Float32Array(m.nv * 3); m.nrm = new Float32Array(m.nv * 3); m.jn = raw(src.jn); m.wt = new Float32Array(m.nv * 4); m.out = new Float32Array(m.nv * 6);
  for (let i = 0; i < m.nv * 3; i++) { const a = i % 3; m.pos[i] = src.lo[a] + qp[i] / 65535 * (src.hi[a] - src.lo[a]); m.nrm[i] = qn[i] / 127; }
  m.cent = src.names.map(() => [0, 0, 0, 0]);
  for (let i = 0; i < m.nv; i++) { const c = m.cent[m.jn[i * 4]]; c[0] += m.pos[i * 3]; c[1] += m.pos[i * 3 + 1]; c[2] += m.pos[i * 3 + 2]; c[3]++; }
  m.cent = m.cent.map(c => (c[3] ? [c[0] / c[3], c[1] / c[3], c[2] / c[3]] : [0, 0, 0]));
  for (let i = 0; i < m.nv; i++) { const s = (qw[i * 4] + qw[i * 4 + 1] + qw[i * 4 + 2] + qw[i * 4 + 3]) || 1; for (let k = 0; k < 4; k++) m.wt[i * 4 + k] = qw[i * 4 + k] / s; }
  const uv = new Float32Array(m.nv * 2); for (let i = 0; i < uv.length; i++) uv[i] = quv[i] / 65535;
  m.vb = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, m.vb); gl.bufferData(gl.ARRAY_BUFFER, m.out, gl.DYNAMIC_DRAW);
  m.uv = uv; m.ub = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, m.ub); gl.bufferData(gl.ARRAY_BUFFER, uv, gl.STATIC_DRAW);
  m.ib = gl.createBuffer(); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, m.ib); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(raw(src.idx).buffer), gl.STATIC_DRAW);
  m.mats = new Float32Array(src.names.length * 12);
  if (src.anim) {                                                           // animations embarquées : rotations locales par image
    const from = src.anim.from || kind; let B = G3AN[from];                 // « from » : mêmes os qu'un autre modèle, dont les animations sont partagées
    if (!B) {
      const A = MODELS[from].anim; B = G3AN[from] = { fps: A.fps, order: A.order, restT: new Float32Array(A.restT), restQ: new Float32Array(A.restQ), ibm: new Float32Array(A.ibm), rot: A.rot, tr: A.tr, hz: A.up === 2 ? 1 : 2, up: A.up || 1, clips: {} };   // hz : second axe horizontal des déplacements (racine couchée : Z vers le haut)
      for (const k in A.clips) { const c = A.clips[k]; B.clips[k] = { n: c.n, q: new Int16Array(raw(c.q).buffer), t: new Float32Array(raw(c.t).buffer) }; }
    }
    m.an = Object.assign({}, B, { W: new Float32Array(src.names.length * 12) });
  }
  if (src.fur) { m.fur = true; m.rb = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, m.rb); gl.bufferData(gl.ARRAY_BUFFER, m.pos, gl.STATIC_DRAW); }
  if (!G3.prog2) {
    const sh = (type, s) => { const o = gl.createShader(type); gl.shaderSource(o, s); gl.compileShader(o); if (!gl.getShaderParameter(o, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(o)); return o; };
    const p = gl.createProgram();
    gl.attachShader(p, sh(gl.VERTEX_SHADER, `attribute vec3 aP; attribute vec3 aN; attribute vec2 aUV; attribute vec3 aR; uniform vec3 uV; uniform float uO; varying vec3 vN; varying vec2 vUV; varying vec3 vR;
      void main() { vec3 n = normalize(aN); vec3 w = aP + n * uO; vN = n; vUV = aUV; vR = aR; gl_Position = vec4(w.x * uV.x, (w.y - uV.z) * uV.y, -w.z * 0.003, 1.0); }`));
    gl.attachShader(p, sh(gl.FRAGMENT_SHADER, `
      #ifdef GL_FRAGMENT_PRECISION_HIGH
      precision highp float;
      #else
      precision mediump float;
      #endif
      varying vec3 vN; varying vec2 vUV; varying vec3 vR; uniform sampler2D uTex; uniform vec4 uK; uniform vec3 uL; uniform vec3 uG; uniform float uF; uniform float uFur; uniform float uWv;
      void main() {
        if (uK.z > 0.5) { gl_FragColor = vec4(0.063, 0.071, 0.102, 1.0); return; }
        vec3 n = normalize(vN); if (!gl_FrontFacing) n = -n;
        vec3 t = texture2D(uTex, vUV).rgb; t = pow(t, vec3(uG.x)) * uG.y; t = mix(vec3(dot(t, vec3(0.3, 0.6, 0.1))), t, uG.z);
        if (uFur > 0.0) {                                                    // pelage : fines mèches dessinées dans la position de repos, là où la matière est du poil
          float fm = (1.0 - smoothstep(0.52, 0.6, vUV.x)) * smoothstep(0.12, 0.2, vUV.x) + 0.4 * smoothstep(0.7, 0.76, vUV.x) * (1.0 - smoothstep(0.82, 0.86, vUV.x));
          float s1 = sin(vR.x * 210.0 + sin(vR.y * 26.0 + vR.z * 40.0) * 2.2) * sin(vR.z * 190.0 + sin(vR.y * 31.0 + vR.x * 37.0) * 2.2);
          float s2 = sin(vR.x * 520.0 + vR.y * 55.0 + sin(vR.z * 310.0 + vR.y * 40.0) * 1.6);
          t *= 1.0 + uFur * fm * (s1 * 0.26 + s2 * 0.1);
        }
        if (uWv > 0.0) {                                                     // vannerie : brins tressés autour des montants, dessinés dans la position de repos, là où la matière est du rotin
          float wm = step(vUV.y, 0.5) * (step(0.5, vUV.x) * step(vUV.x, 0.625) + step(0.875, vUV.x));
          float arm = step(0.27, abs(vR.x)) * step(0.6, vR.y), leg = step(vR.y, 0.42) * (1.0 - arm);
          float ax = mix(vR.y, abs(vR.x), arm);
          vec2 ar = mix(vec2(vR.x - sign(vR.x) * 0.13 * leg, vR.z), vec2(vR.y - 0.85, vR.z), arm);
          float row = ax * 21.0, fr = fract(row), par = mod(floor(row), 2.0);
          float cu = abs(sin(atan(ar.y, ar.x) * mix(mix(5.0, 3.0, leg), 3.0, arm) + par * 1.5708));   // chaque brin passe dessus puis plonge sous le montant, en quinconce d'un rang à l'autre
          float bu = sin(fr * 3.14159) * mix(0.3, 1.0, pow(cu, 0.55));
          t *= 1.0 + uWv * wm * (bu * 0.5 - 0.3);
        }
        float d = dot(n, uL), b = smoothstep(-0.08, 0.08, d) * 0.6 + smoothstep(0.5, 0.62, d) * 0.2;
        vec3 c = mix(t * vec3(0.46, 0.43, 0.62), t, uF + b * (1.0 - uF) / 0.8);
        float rim = pow(1.0 - max(n.z, 0.0), 2.5) * smoothstep(0.0, 0.7, n.y * 0.7 - n.x * 0.5 + 0.25);
        c += rim * 0.3 * (1.2 - uF) * vec3(0.75, 0.88, 1.0);
        c = mix(c, vec3(1.0), uK.w);
        gl_FragColor = vec4(c, 1.0);
      }`));
    gl.bindAttribLocation(p, 0, 'aP'); gl.bindAttribLocation(p, 1, 'aN'); gl.bindAttribLocation(p, 2, 'aUV'); gl.bindAttribLocation(p, 3, 'aR'); gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p));
    G3.prog2 = p; G3.u2 = {}; for (const k of ['uV', 'uO', 'uK', 'uL', 'uG', 'uTex', 'uF', 'uFur', 'uWv']) G3.u2[k] = gl.getUniformLocation(p, k);
  }
  const img = new Image();
  img.onload = () => {
    if (!G3.ok) return;
    m.tex = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, m.tex); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, img); gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    m.img = img; m.ready = true;
  };
  img.src = src.tex;
  return null;
}

// Rotation la plus courte qui amène le vecteur unité a sur b (matrice 3×3, par lignes).
function g3arc(a, b) {
  const v = vcross(a, b), c = a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  if (c < -0.9999) { const p = Math.abs(a[2]) < 0.9 ? vnorm(vcross(a, [0, 0, 1])) : [1, 0, 0]; return [2 * p[0] * p[0] - 1, 2 * p[0] * p[1], 2 * p[0] * p[2], 2 * p[1] * p[0], 2 * p[1] * p[1] - 1, 2 * p[1] * p[2], 2 * p[2] * p[0], 2 * p[2] * p[1], 2 * p[2] * p[2] - 1]; }
  const k = 1 / (1 + c);
  return [c + k * v[0] * v[0], k * v[0] * v[1] - v[2], k * v[0] * v[2] + v[1], k * v[1] * v[0] + v[2], c + k * v[1] * v[1], k * v[1] * v[2] - v[0], k * v[2] * v[0] - v[1], k * v[2] * v[1] + v[0], c + k * v[2] * v[2]];
}
const m3mul = (A, B) => { const r = new Array(9); for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) r[i * 3 + j] = A[i * 3] * B[j] + A[i * 3 + 1] * B[3 + j] + A[i * 3 + 2] * B[6 + j]; return r; };
const m3v = (A, v) => [A[0] * v[0] + A[1] * v[1] + A[2] * v[2], A[3] * v[0] + A[4] * v[1] + A[5] * v[2], A[6] * v[0] + A[7] * v[1] + A[8] * v[2]];

// Pose un modèle humanoïde (os nommés façon Mixamo) sur le squelette 2D du jeu : chaque os part de l'articulation du jeu,
// pointe vers la suivante et s'étire le long de son axe pour tomber juste. Le bras/la jambe « Right » du modèle est côté caméra.
function g3rigPose(c, m, o) {
  const { P, sk, th, hip, sh, aF, aB, lF, lB } = c, s = o.scale, yaw = o.yaw, cy = Math.cos(yaw), sy = Math.sin(yaw), K = P.spinK || 0, zK = P.zK === undefined ? 1 : P.zK;
  const mix = (a, b, k) => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k];
  const RY = [cy, 0, sy, 0, 1, 0, -sy, 0, cy], B = n => { const i = m.id[n] * 3; return [m.bind[i], m.bind[i + 1], m.bind[i + 2]]; };
  const set = {};
  // L = R · Ryaw · (étirement k le long de d, en repère modèle) · s ; le pivot (repère modèle) arrive sur la cible (repère jeu)
  const mk = (R, d, k, pivot, target) => {
    let S = [1, 0, 0, 0, 1, 0, 0, 0, 1]; if (d) S = [1 + (k - 1) * d[0] * d[0], (k - 1) * d[0] * d[1], (k - 1) * d[0] * d[2], (k - 1) * d[1] * d[0], 1 + (k - 1) * d[1] * d[1], (k - 1) * d[1] * d[2], (k - 1) * d[2] * d[0], (k - 1) * d[2] * d[1], 1 + (k - 1) * d[2] * d[2]];
    const L = m3mul(R ? m3mul(R, RY) : RY, S).map(x => x * s), p = m3v(L, pivot);
    return { L, t: [target[0] - p[0], target[1] - p[1], target[2] - p[2]] };
  };
  const ap = (M, v) => { const p = m3v(M.L, v); return [p[0] + M.t[0], p[1] + M.t[1], p[2] + M.t[2]]; };
  // tronc
  const bH = B('Hips'), shY = (B('LeftArm')[1] + B('RightArm')[1]) / 2 - (o.shDrop || 0), up = [0, 1, 0], axv = [(sh.x - hip.x - sk.sh[0]) * (o.leanK || 1), sh.y - hip.y - (o.hipUp || 0), 0], tl = vlen(axv), ax = vmul(axv, 1 / tl);
  const MT = mk(g3arc(up, ax), up, clamp(tl / (s * (shY - bH[1])), 0.5, 2.2), bH, [hip.x, hip.y + (o.hipUp || 0) + (o.lift || 0), 0]);
  for (const n of ['Hips', 'Spine', 'Spine1', 'Spine2', 'LeftShoulder', 'RightShoulder']) set[n] = MT;
  // tête : accrochée au cou, inclinée comme dans le jeu
  { const a = -c.ha, yw = ((yaw + Math.PI) % TAU + TAU) % TAU - Math.PI, dl = K > 0 || P.noLook || o.look3 === false ? 0 : clamp((1.4 - yw) * 0.7, -0.75, 0.75), R = m3mul([Math.cos(a), -Math.sin(a), 0, Math.sin(a), Math.cos(a), 0, 0, 0, 1], [Math.cos(dl), 0, Math.sin(dl), 0, 1, 0, -Math.sin(dl), 0, Math.cos(dl)]); if (m.id.Neck !== undefined) set.Neck = mk(R, null, 1, B('Neck'), ap(MT, B('Neck'))); }
  const MR = mk(g3arc(up, ax), null, 1, bH, [hip.x, hip.y + (o.hipUp || 0) + (o.lift || 0), 0]);
  const bone = (name, next, from, to, kmin) => {
    const b0 = B(name), d = vsub(B(next), b0), len = vlen(d), dm = vmul(d, 1 / len), tv = vsub(to, from), tlen = vlen(tv) || 0.01, R = g3arc(vnorm(m3v(RY, dm)), vmul(tv, 1 / tlen));
    set[name] = mk(R, dm, Math.max(kmin || 0.3, tlen / (s * len)), b0, from); return R;
  };
  const zOf = (n, k) => m3v(RY, vsub(B(n), bH))[2] * s * (k || 1);
  // cinématique inverse à deux os dans l'espace : le coude (ou le genou) plie du côté du vecteur « pole »
  const ik = (a, b, l1, l2, pole) => {
    const dv = vsub(b, a), dl = vlen(dv) || 0.01, n = vmul(dv, 1 / dl);
    if (dl >= (l1 + l2) * 0.995) return mix(a, b, l1 / (l1 + l2));
    const dd = Math.max(dl, Math.abs(l1 - l2) + 0.5), x = (l1 * l1 - l2 * l2 + dd * dd) / (2 * dd), h = Math.sqrt(Math.max(0, l1 * l1 - x * x)), pn = pole[0] * n[0] + pole[1] * n[1] + pole[2] * n[2];
    let p = [pole[0] - n[0] * pn, pole[1] - n[1] * pn, pole[2] - n[2] * pn]; const pl = vlen(p); p = pl > 1e-3 ? vmul(p, 1 / pl) : [0, -1, 0];
    return [a[0] + n[0] * x + p[0] * h, a[1] + n[1] * x + p[1] * h, a[2] + n[2] * x + p[2] * h];
  };
  const blen = (a, b) => s * vlen(vsub(B(b), B(a))); let handR = null;
  for (const [side, A, G, flat0, footY] of [['Left', aB, lB, c.flatB, P.fB.y], ['Right', aF, lF, c.flatF, P.fF.y]]) {
    const dr = side === 'Left' ? 1 : -1, zh = side === 'Left' ? P.zB : P.zF, zf = side === 'Left' ? P.zfB : P.zfF;
    // bras : épaule fixée au tronc, poing là où le jeu le place, coude calculé dans l'espace
    const pS = ap(MT, B(side + 'Arm')); let fist = [A.e.x, A.e.y, zOf(side + 'Hand', o.armZ)];
    if (zh !== undefined) fist[2] = lerp(fist[2], zh, zK);
    if (side === 'Right') handR = fist;
    if (K > 0) { const R = (sk.armU + sk.armL) * 1.05; fist = mix(fist, [pS[0] + dr * cy * R, pS[1] - R * 0.08, pS[2] - dr * sy * R], K); }
    const tf = vsub(fist, pS), df = vlen(tf) || 1, fl = Math.min(o.fist * s, df * 0.5), wr = [fist[0] - tf[0] / df * fl, fist[1] - tf[1] / df * fl, fist[2] - tf[2] / df * fl];
    const el = ik(pS, wr, blen(side + 'Arm', side + 'ForeArm'), blen(side + 'ForeArm', side + 'Hand'), m3v(RY, P.elbowP ? [dr * P.elbowP[0], P.elbowP[1], P.elbowP[2]] : [dr * 0.75, -0.7, -0.6]));
    bone(side + 'Arm', side + 'ForeArm', pS, el);
    const Rf = bone(side + 'ForeArm', side + 'Hand', el, wr);
    set[side + 'Hand'] = mk(Rf, null, 1, B(side + 'Hand'), wr);
    // jambes : hanche fixée au tronc, cheville posée pour que la semelle touche le sol, genou vers l'avant du corps
    const pH = ap(MT, B(side + 'UpLeg')), ankY = footY + s * B(side + 'Foot')[1] * o.foot; let an = [G.e.x, ankY, zf !== undefined ? zf : zOf(side + 'Foot', o.legZ)];
    if (K > 0) an = mix(an, ap(MR, B(side + 'Foot')), K);
    const kn = ik(pH, an, blen(side + 'UpLeg', side + 'Leg') * (o.legK || 1), blen(side + 'Leg', side + 'Foot') * (o.legK || 1), m3v(RY, [dr * (P.kneeOut === undefined ? 0.35 : P.kneeOut), 0.1, 1]));
    bone(side + 'UpLeg', side + 'Leg', pH, kn);
    const Rl = bone(side + 'Leg', side + 'Foot', kn, an);
    const flat = flat0 && K < 0.5;
    set[side + 'Foot'] = mk(flat ? null : Rl, null, 1, vmul(B(side + 'Foot'), 1), an);
    if (flat) { const M = set[side + 'Foot'], k = o.foot; M.L = M.L.map((x, i) => (i % 3 === 1 ? x * k : x)); const p = m3v(M.L, B(side + 'Foot')); M.t = [an[0] - p[0], an[1] - p[1], an[2] - p[2]]; }
  }
  // arme tenue en main : elle pointe là où le jeu place la lame, étirée à sa longueur de jeu
  if (o.weapon && handR && m.id[o.weapon.bone] !== undefined) {
    let dx, dy, bl = sk.blade;
    if (P.wTip) { dx = P.wTip.x - handR[0]; dy = P.wTip.y - handR[1]; const dd = Math.hypot(dx, dy) || 1; dx /= dd; dy /= dd; bl = clamp(dd, bl * 0.8, bl * 1.3); } else { dx = Math.cos(P.wA); dy = Math.sin(P.wA); }
    set[o.weapon.bone] = mk(g3arc([0, -1, 0], [dx, dy, 0]), [0, -1, 0], bl / (s * o.weapon.len), B(o.weapon.bone), ap(set.RightHand, B(o.weapon.bone)));
  }
  // cape : chaîne d'os qui pend du dos et suit l'élan du personnage
  if (o.cape && m.id[o.cape[0]] !== undefined) {
    let from = ap(MT, B(o.cape[0])), Rp = null; const n = o.cape.length, Dv = c.D || { x: -0.22, y: -1 };
    for (let i = 0; i < n; i++) {
      const name = o.cape[i], nxt = o.cape[i + 1];
      if (!nxt) { set[name] = mk(Rp, null, 1, B(name), from); break; }
      const bd = vsub(B(nxt), B(name)), len = s * vlen(bd), d0 = vnorm(m3v(MT.L, bd)), dT = vnorm([-0.25 + Dv.x * 0.9, -0.95 + (Dv.y + 1) * 0.9, d0[2] * 0.6]), d = vnorm(mix(d0, dT, 0.3 + 0.7 * (i + 1) / n));
      const to = [from[0] + d[0] * len, from[1] + d[1] * len, from[2] + d[2] * len]; Rp = bone(name, nxt, from, to); from = to;
    }
  }
  // bloc d'épaule arraché (lancer de rocher) : il suit la main, disparaît au lancer puis repousse
  if (P.rock && m.id['Shoulder.R'] !== undefined) {
    const cen = m.cent[m.id['Shoulder.R']], rk = P.rock, place = (L, tg) => { const p = m3v(L, cen); return { L, t: [tg[0] - p[0], tg[1] - p[1], tg[2] - p[2]] }; };
    if (rk.gone) set['Shoulder.R'] = place(set.RightArm.L.map(x => x * rk.grow), ap(set.RightArm, cen));
    else { const a = rk.rot, R = [Math.cos(a), -Math.sin(a), 0, Math.sin(a), Math.cos(a), 0, 0, 0, 1]; set['Shoulder.R'] = place(m3mul(R, RY).map(x => x * s * rk.s), [rk.x, rk.y, rk.z]); }
  }
  // les os non pilotés (doigts, orteils…) suivent leur parent
  const mats = m.mats;
  for (let i = 0; i < m.names.length; i++) {
    let M = set[m.names[i]], j = i; while (!M && m.parent[j] >= 0) { j = m.parent[j]; M = set[m.names[j]]; } if (!M) M = MT; set[m.names[i]] = M;
    for (let r = 0; r < 3; r++) { mats[i * 12 + r * 4] = M.L[r * 3]; mats[i * 12 + r * 4 + 1] = M.L[r * 3 + 1]; mats[i * 12 + r * 4 + 2] = M.L[r * 3 + 2]; mats[i * 12 + r * 4 + 3] = M.t[r]; }
  }
  if (o.noSkin) return;
  g3skin(m);
  G3.model = { m, look: o.look || [1, 1, 1], ol: o.ol === undefined ? 1.5 : o.ol, shade: o.shade === undefined ? 0.2 : o.shade, fur: m.fur ? (o.fur === undefined ? 1 : o.fur) : 0 };
}
// Déformation du maillage par les matrices d'os (m.mats : 3×4 par os, de la pose de repos vers l'espace du jeu).
function g3skin(m) {
  const mats = m.mats;
  const pos = m.pos, nrm = m.nrm, jn = m.jn, wt = m.wt, out = m.out;
  for (let i = 0; i < m.nv; i++) {
    const x = pos[i * 3], y = pos[i * 3 + 1], z = pos[i * 3 + 2], nx = nrm[i * 3], ny = nrm[i * 3 + 1], nz = nrm[i * 3 + 2];
    let px = 0, py = 0, pz = 0, qx = 0, qy = 0, qz = 0;
    for (let k = 0; k < 4; k++) {
      const w = wt[i * 4 + k]; if (w === 0) continue; const a = jn[i * 4 + k] * 12;
      px += w * (mats[a] * x + mats[a + 1] * y + mats[a + 2] * z + mats[a + 3]); py += w * (mats[a + 4] * x + mats[a + 5] * y + mats[a + 6] * z + mats[a + 7]); pz += w * (mats[a + 8] * x + mats[a + 9] * y + mats[a + 10] * z + mats[a + 11]);
      qx += w * (mats[a] * nx + mats[a + 1] * ny + mats[a + 2] * nz); qy += w * (mats[a + 4] * nx + mats[a + 5] * ny + mats[a + 6] * nz); qz += w * (mats[a + 8] * nx + mats[a + 9] * ny + mats[a + 10] * nz);
    }
    const o6 = i * 6; out[o6] = px; out[o6 + 1] = py; out[o6 + 2] = pz; out[o6 + 3] = qx; out[o6 + 4] = qy; out[o6 + 5] = qz;
  }
}

// ================= Animations embarquées : pose d'une image, mélange de poses, déformation =================
// Une pose = rotations locales (quaternions) et positions locales de tous les os.
// Texture de rechange d'un modèle (tenue), chargée à la première demande ; en attendant, la texture d'origine.
function g3alt(m, kind, i) {
  const list = MODELS[kind].texs; if (!list || !list[i]) return m.tex;
  if (!m.alts || m.alts.of !== m.tex) m.alts = { of: m.tex, t: [] };
  const A = m.alts; if (A.t[i]) return A.t[i].tex || m.tex;
  const e = A.t[i] = { tex: null }, img = new Image(), gl = G3.gl;
  img.onload = () => {
    if (!G3.ok || m.alts !== A) return;
    e.tex = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, e.tex); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, img); gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  };
  img.src = list[i]; return m.tex;
}
function g3poseNew(m) { return { q: new Float32Array(m.an.restQ), t: new Float32Array(m.an.restT) }; }
// Pose de l'animation « name » à l'image fpos (30 images/s, fractionnaire) ; loop : la dernière image rejoint la première.
function g3pose(m, name, fpos, out, loop, ramp) {
  const an = m.an, c = an.clips[name]; out = out || g3poseNew(m); out.q.set(an.restQ); out.t.set(an.restT); if (!c) return out;
  const last = c.n - 1, f = loop ? ((fpos % last) + last) % last : clamp(fpos, 0, last), i0 = Math.min(last - 1, Math.floor(f)), k = f - i0, A = an.rot.length, T = an.tr.length, q = out.q, t = out.t, hz = an.hz;
  for (let a = 0; a < A; a++) {
    const j = an.rot[a] * 4, o0 = (i0 * A + a) * 4, o1 = o0 + A * 4;
    const x = c.q[o0] + (c.q[o1] - c.q[o0]) * k, y = c.q[o0 + 1] + (c.q[o1 + 1] - c.q[o0 + 1]) * k, z = c.q[o0 + 2] + (c.q[o1 + 2] - c.q[o0 + 2]) * k, w = c.q[o0 + 3] + (c.q[o1 + 3] - c.q[o0 + 3]) * k, l = Math.hypot(x, y, z, w) || 1;
    q[j] = x / l; q[j + 1] = y / l; q[j + 2] = z / l; q[j + 3] = w / l;
  }
  for (let a = 0; a < T; a++) { const j = an.tr[a] * 3, o0 = (i0 * T + a) * 3, o1 = o0 + T * 3; for (let e = 0; e < 3; e++) t[j + e] = c.t[o0 + e] + (c.t[o1 + e] - c.t[o0 + e]) * k;
    if (ramp === 3) { t[j] = c.t[a * 3]; t[j + hz] = c.t[a * 3 + hz]; }                                // ramp 3 : l'os reste à l'aplomb de sa première image
    else if (ramp) { const oe = (last * T + a) * 3, u = f / last; t[j] -= (c.t[oe] - c.t[a * 3]) * (ramp === 2 ? 1 : u) ; t[j + hz] -= (c.t[oe + hz] - c.t[a * 3 + hz]) * (ramp === 2 ? 1 : u); } }   // ramp : le déplacement d'ensemble est retiré (1 : au fil de l'animation, 2 : d'un bloc)
  return out;
}
// Amplifie une pose autour de la pose moyenne de son animation (amp > 1 : gestes plus amples), pour allonger une foulée par exemple.
function g3poseAmp(m, name, pose, amp) {
  const an = m.an, c = an.clips[name], A = an.rot.length, T = an.tr.length; if (!c) return;
  if (!c.mq) {                                                             // pose moyenne, calculée une fois
    c.mq = new Float32Array(A * 4); c.mt = new Float32Array(T * 3);
    for (let a = 0; a < A; a++) { let sx = 0, sy = 0, sz = 0, sw = 0; for (let i = 0; i < c.n; i++) { const o = (i * A + a) * 4, sg = c.q[o] * c.q[a * 4] + c.q[o + 1] * c.q[a * 4 + 1] + c.q[o + 2] * c.q[a * 4 + 2] + c.q[o + 3] * c.q[a * 4 + 3] < 0 ? -1 : 1; sx += sg * c.q[o]; sy += sg * c.q[o + 1]; sz += sg * c.q[o + 2]; sw += sg * c.q[o + 3]; }
      const l = Math.hypot(sx, sy, sz, sw) || 1; c.mq[a * 4] = sx / l; c.mq[a * 4 + 1] = sy / l; c.mq[a * 4 + 2] = sz / l; c.mq[a * 4 + 3] = sw / l; }
    for (let a = 0; a < T * 3; a++) { let sm = 0; for (let i = 0; i < c.n; i++) sm += c.t[i * T * 3 + a]; c.mt[a] = sm / c.n; }
  }
  const q = pose.q, t = pose.t, mq = c.mq;
  for (let a = 0; a < A; a++) {
    const j = an.rot[a] * 4, o = a * 4, sg = q[j] * mq[o] + q[j + 1] * mq[o + 1] + q[j + 2] * mq[o + 2] + q[j + 3] * mq[o + 3] < 0 ? -1 : 1;
    const x = mq[o] + amp * (sg * q[j] - mq[o]), y = mq[o + 1] + amp * (sg * q[j + 1] - mq[o + 1]), z = mq[o + 2] + amp * (sg * q[j + 2] - mq[o + 2]), w = mq[o + 3] + amp * (sg * q[j + 3] - mq[o + 3]), l = Math.hypot(x, y, z, w) || 1;
    q[j] = x / l; q[j + 1] = y / l; q[j + 2] = z / l; q[j + 3] = w / l;
  }
  for (let a = 0; a < T; a++) { const j = an.tr[a] * 3 + 1; t[j] = c.mt[a * 3 + 1] + amp * (t[j] - c.mt[a * 3 + 1]); }
}
// Mélange de deux poses (k = 0 : a, k = 1 : b), rangé dans out (qui peut être a ou b).
function g3poseMix(a, b, k, out) {
  const n = a.q.length / 4, qa = a.q, qb = b.q, q = out.q;
  for (let i = 0; i < n; i++) {
    const o = i * 4, d = qa[o] * qb[o] + qa[o + 1] * qb[o + 1] + qa[o + 2] * qb[o + 2] + qa[o + 3] * qb[o + 3], sg = d < 0 ? -k : k;
    const x = qa[o] * (1 - k) + qb[o] * sg, y = qa[o + 1] * (1 - k) + qb[o + 1] * sg, z = qa[o + 2] * (1 - k) + qb[o + 2] * sg, w = qa[o + 3] * (1 - k) + qb[o + 3] * sg, l = Math.hypot(x, y, z, w) || 1;
    q[o] = x / l; q[o + 1] = y / l; q[o + 2] = z / l; q[o + 3] = w / l;
  }
  for (let i = 0; i < a.t.length; i++) out.t[i] = a.t[i] + (b.t[i] - a.t[i]) * k;
  return out;
}
// Rotation supplémentaire d'un os, dans le repère de son parent : axe (unité) et angle.
function g3poseTurn(m, pose, name, ax, ang) {
  const j = m.id[name]; if (j === undefined || !ang) return; const o = j * 4, q = pose.q, s = Math.sin(ang / 2), ax_ = ax[0] * s, ay = ax[1] * s, az = ax[2] * s, aw = Math.cos(ang / 2), bx = q[o], by = q[o + 1], bz = q[o + 2], bw = q[o + 3];
  q[o] = aw * bx + ax_ * bw + ay * bz - az * by; q[o + 1] = aw * by - ax_ * bz + ay * bw + az * bx; q[o + 2] = aw * bz + ax_ * by - ay * bx + az * bw; q[o + 3] = aw * bw - ax_ * bx - ay * by - az * bz;
}
// Matrices d'os d'une pose : monde (repère du modèle) dans m.an.W, puis vers le jeu par G = { L : 3×3 par lignes, t } et déformation.
function g3poseApply(m, pose, G, o) {
  const an = m.an, W = an.W, q = pose.q, t = pose.t, ord = an.order, par = m.parent, ib = an.ibm, mats = m.mats, L = G.L, gt = G.t;
  for (let n = 0; n < ord.length; n++) {
    const j = ord[n], o4 = j * 4, x = q[o4], y = q[o4 + 1], z = q[o4 + 2], w = q[o4 + 3], a = j * 12, p = par[j];
    const r0 = 1 - 2 * (y * y + z * z), r1 = 2 * (x * y - z * w), r2 = 2 * (x * z + y * w), r3 = 2 * (x * y + z * w), r4 = 1 - 2 * (x * x + z * z), r5 = 2 * (y * z - x * w), r6 = 2 * (x * z - y * w), r7 = 2 * (y * z + x * w), r8 = 1 - 2 * (x * x + y * y);
    const tx = t[j * 3], ty = t[j * 3 + 1], tz = t[j * 3 + 2];
    if (p < 0) { W[a] = r0; W[a + 1] = r1; W[a + 2] = r2; W[a + 3] = tx; W[a + 4] = r3; W[a + 5] = r4; W[a + 6] = r5; W[a + 7] = ty; W[a + 8] = r6; W[a + 9] = r7; W[a + 10] = r8; W[a + 11] = tz; continue; }
    const b = p * 12;
    for (let r = 0; r < 3; r++) {
      const m0 = W[b + r * 4], m1 = W[b + r * 4 + 1], m2 = W[b + r * 4 + 2];
      W[a + r * 4] = m0 * r0 + m1 * r3 + m2 * r6; W[a + r * 4 + 1] = m0 * r1 + m1 * r4 + m2 * r7; W[a + r * 4 + 2] = m0 * r2 + m1 * r5 + m2 * r8; W[a + r * 4 + 3] = m0 * tx + m1 * ty + m2 * tz + W[b + r * 4 + 3];
    }
  }
  if (o && o.fix) o.fix(W);
  const S = g3poseApply.tmp || (g3poseApply.tmp = new Float32Array(12));
  for (let j = 0; j < m.names.length; j++) {
    const a = j * 12;
    for (let r = 0; r < 3; r++) {                                            // S = W · matrice de repos inverse
      const m0 = W[a + r * 4], m1 = W[a + r * 4 + 1], m2 = W[a + r * 4 + 2];
      S[r * 4] = m0 * ib[a] + m1 * ib[a + 4] + m2 * ib[a + 8]; S[r * 4 + 1] = m0 * ib[a + 1] + m1 * ib[a + 5] + m2 * ib[a + 9]; S[r * 4 + 2] = m0 * ib[a + 2] + m1 * ib[a + 6] + m2 * ib[a + 10]; S[r * 4 + 3] = m0 * ib[a + 3] + m1 * ib[a + 7] + m2 * ib[a + 11] + W[a + r * 4 + 3];
    }
    for (let r = 0; r < 3; r++) {
      const l0 = L[r * 3], l1 = L[r * 3 + 1], l2 = L[r * 3 + 2];
      mats[a + r * 4] = l0 * S[0] + l1 * S[4] + l2 * S[8]; mats[a + r * 4 + 1] = l0 * S[1] + l1 * S[5] + l2 * S[9]; mats[a + r * 4 + 2] = l0 * S[2] + l1 * S[6] + l2 * S[10]; mats[a + r * 4 + 3] = l0 * S[3] + l1 * S[7] + l2 * S[11] + gt[r];
    }
  }
  if (o && o.noSkin) return;
  g3skin(m);
  G3.model = { m, look: (o && o.look) || [1, 1, 1], ol: !o || o.ol === undefined ? 1.5 : o.ol, shade: !o || o.shade === undefined ? 0.2 : o.shade, fur: 0 };
}
// Position d'un os (repère du jeu) après g3poseApply.
function g3jointAt(m, name, G) { const a = m.id[name] * 12, W = m.an.W, x = W[a + 3], y = W[a + 7], z = W[a + 11], L = G.L; return [L[0] * x + L[1] * y + L[2] * z + G.t[0], L[3] * x + L[4] * y + L[5] * z + G.t[1], L[6] * x + L[7] * y + L[8] * z + G.t[2]]; }

function g3drawModel(flash, R, cy) {
  const q = G3.model; if (!q) return; G3.model = null;
  const gl = G3.gl, u = G3.u2, m = q.m;
  gl.useProgram(G3.prog2); gl.enableVertexAttribArray(2);
  gl.bindBuffer(gl.ARRAY_BUFFER, m.vb); gl.bufferSubData(gl.ARRAY_BUFFER, 0, m.out); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 24, 0); gl.vertexAttribPointer(1, 3, gl.FLOAT, false, 24, 12);
  gl.bindBuffer(gl.ARRAY_BUFFER, m.ub); gl.vertexAttribPointer(2, 2, gl.FLOAT, false, 0, 0); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, m.ib);
  if (q.fur || q.wv) { gl.enableVertexAttribArray(3); gl.bindBuffer(gl.ARRAY_BUFFER, m.rb); gl.vertexAttribPointer(3, 3, gl.FLOAT, false, 0, 0); gl.bindBuffer(gl.ARRAY_BUFFER, m.ub); }
  gl.uniform1f(u.uFur, q.fur); gl.uniform1f(u.uWv, q.wv || 0);
  gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, q.tex || m.tex); gl.uniform1i(u.uTex, 0);
  const L = [0.42, 0.72, 0.55], ll = Math.hypot(L[0], L[1], L[2]); gl.uniform3f(u.uL, L[0] / ll, L[1] / ll, L[2] / ll);
  gl.uniform3f(u.uV, 1 / R, 1 / R, cy); gl.uniform3f(u.uG, q.look[0], q.look[1], q.look[2]); gl.uniform1f(u.uF, q.shade);
  if (q.ol) { gl.cullFace(gl.FRONT); gl.uniform1f(u.uO, q.ol); gl.uniform4f(u.uK, 0, 0, 1, 0); gl.drawElements(gl.TRIANGLES, m.ni, gl.UNSIGNED_SHORT, 0); }
  gl.disable(gl.CULL_FACE); gl.uniform1f(u.uO, 0); gl.uniform4f(u.uK, 0, 0, 0, flash || 0); gl.drawElements(gl.TRIANGLES, m.ni, gl.UNSIGNED_SHORT, 0); gl.enable(gl.CULL_FACE);
  gl.disableVertexAttribArray(2); if (q.fur || q.wv) gl.disableVertexAttribArray(3); gl.useProgram(G3.prog);
}

// ---------- TONK : golem de pierre (modèle importé) ----------
SKIN3D.brute = function (c) {
  const m = g3model('brute'); if (!m) return false;
  g3rigPose(c, m, { scale: c.h / 1.7 * 1.02, yaw: c.P.gth === undefined ? 1.05 : c.P.gth, fist: 0.3, foot: 0.62, armZ: 0.55, legZ: 0.8, hipUp: 10, leanK: 0.8, look: [0.9, 1.42, 1.0], shade: 0.74, ol: 0.3 });
};

