'use strict';
// ============================================================
//  ÉCLATS — application : entrées (manette, clavier, tactile), menus, boucle, son
// ============================================================
const canvas = document.getElementById('c');
const ctx = canvas.getContext('2d');

const DEFAULT_MAP = { attack: [1, -1], special: [0, -1], jump: [2, 3], shield: [6, 7], grab: [4, 5] };
const DEFAULT_CFG = { p1: 'kael', skin1: 0, opp: 'cpu', level: 4, p2: 'random', skin2: 0, stage: 'random', stocks: 3, time: 7, tapJump: false, cTilt: false, layout: 0, dz: 0.22, map: null, fx: 2, g3: 1, cadre: 1, music: 2, sfx: 2, voice: 1, dummy: 'stand', dmg0: 0 };
const DUMMY_NAMES = { stand: 'Immobile', jump: 'Saute', shield: 'Se protège', cpu: 'Attaque (ordi)' };
function cloneMap(m) { const o = {}; for (const k in DEFAULT_MAP) o[k] = (m && Array.isArray(m[k]) ? m[k] : DEFAULT_MAP[k]).slice(0, 2); return o; }
function loadCfg() {
  let c = {};
  try { c = JSON.parse(localStorage.getItem('eclats-cfg') || '{}') || {}; } catch (e) { c = {}; }
  if (!c.g3) { c.fx = c.fx === 0 ? 0 : 2; c.g3 = 1; }                  // les personnages en volume deviennent le réglage par défaut
  const r = Object.assign({}, DEFAULT_CFG, c);
  if (!r.map) { r.map = cloneMap(null); if (r.layout === 1) { r.map.attack = [0, -1]; r.map.special = [1, -1]; } } else r.map = cloneMap(r.map);
  if (![0, 1, 2, 3].includes(r.music)) r.music = 2; if (![0, 1, 2, 3].includes(r.sfx)) r.sfx = 2; if (![0, 1].includes(r.voice)) r.voice = 1; if (!DUMMY_NAMES[r.dummy]) r.dummy = 'stand';
  if (!CHARS[r.p1]) r.p1 = 'kael'; if (r.p2 !== 'random' && !CHARS[r.p2]) r.p2 = 'random';
  return r;
}
function saveCfg() { try { localStorage.setItem('eclats-cfg', JSON.stringify(App.cfg)); } catch (e) { /* stockage indisponible */ } }

const App = {
  screen: 'title', game: null, ais: [], cfg: loadCfg(), sel: 0, pauseSel: 0, resSel: 0, paused: false, helpFrom: 'setup',
  acc: 0, last: 0, tick: 0, touchMode: false, padSeen: false, regions: [], taps: [], titleGame: null,
};
window.__app = App;
window.__dbg = { Music, TRACKS, Snd: () => Snd, SFX, SOUND, SfxDir, AI, Sel2: () => Sel2, Net, NetSnap, Bank, SMP, blankRaw, pauseOpts, pauseAction, cycleRow: (k, d) => cycle(ROW[k], d), Sel: () => Sel, thumbs: () => ({ ids: typeof THUMBS === 'undefined' ? [] : THUMBS.ids, ok: !!(ThumbImg && ThumbImg.complete && ThumbImg.naturalWidth) }), openControls: f => openControls(f), RS, G3, g3model, g3pose, g3poseApply, g3jointAt, gorG, GOR, PAN, panAt, clipSkin, CLIPCHAR, MODELS, CHARS, CHAR_IDS, STAGES, Game, AI, View, drawFighter, drawProj, drawPortrait, computePose, partCircles, blankRaw, K };

// ------------------------------------------------ entrées
const Keys = {};
// --- plein écran : seulement là où le navigateur l'accorde à la page, et toujours sur un geste (toucher, clic, touche).
// Au premier geste le jeu le demande de lui-même ; un bouton (écran titre, pause) et la touche F le basculent ensuite.
const Full = {
  el: document.documentElement, tried: false, btn: null,
  can() { const d = document; return !!((d.fullscreenEnabled || d.webkitFullscreenEnabled) && (this.el.requestFullscreen || this.el.webkitRequestFullscreen)) && (!navigator.webdriver || !!window.__fullTest); },
  on() { return !!(document.fullscreenElement || document.webkitFullscreenElement); },
  enter() {
    this.tried = true;
    try {
      const p = this.el.requestFullscreen ? this.el.requestFullscreen({ navigationUI: 'hide' }) : this.el.webkitRequestFullscreen();
      if (p && p.then) p.then(() => { try { const o = screen.orientation; if (o && o.lock) o.lock('landscape').catch(() => {}); } catch (e) { /* non disponible */ } }).catch(() => {});
    } catch (e) { /* refusé */ }
  },
  exit() { try { const f = document.exitFullscreen || document.webkitExitFullscreen, p = f && f.call(document); if (p && p.catch) p.catch(() => {}); } catch (e) { /* refusé */ } },
  toggle() { if (this.on()) this.exit(); else this.enter(); },
  hit(p) { const b = this.btn; return !!(b && p && this.can() && p.x >= b.x && p.x <= b.x + b.w && p.y >= b.y && p.y <= b.y + b.h); },
  gesture(p) {                                    // à appeler dans le gestionnaire même du geste, sinon le navigateur refuse
    if (!this.can()) return;
    if (this.hit(p)) this.toggle(); else if (!this.tried && !this.on()) this.enter();
  },
};
for (const ev of ['fullscreenchange', 'webkitfullscreenchange']) document.addEventListener(ev, () => { resize(); setTimeout(resize, 250); });
window.addEventListener('keydown', e => {
  Keys[e.code] = true; Snd.unlock();
  if (!e.repeat) { if (e.code === 'KeyF') { if (Full.can()) Full.toggle(); } else if (e.code !== 'Escape') Full.gesture(null); }
  if (e.code === 'KeyH' && !e.repeat) View.debug = !View.debug;
  if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space', 'Backspace'].includes(e.code)) e.preventDefault();
});
window.addEventListener('keyup', e => { Keys[e.code] = false; });
window.addEventListener('blur', () => { for (const k in Keys) Keys[k] = false; });

// Lancé depuis l'écran d'accueil d'un iPhone, WebKit ne transmet la manette que si la page s'adresse à elle alors que la vue web a déjà
// reçu un vrai tap. Dans ce mode on n'interroge donc pas la manette avant le premier clic du système ; partout ailleurs, tout de suite.
const Pad = { live: !(navigator.standalone === true), clicks: 0 };
function padWake() {
  Pad.clicks++; if (Pad.live || Pad.waking) return; Pad.waking = true;
  setTimeout(() => { Pad.live = true; window.addEventListener('gamepadconnected', padSeen); }, 250);
}
function padSeen() { App.padSeen = true; PadDiag.ev++; }
function pads() {
  let list = []; if (!Pad.live) return list;
  try { list = navigator.getGamepads ? Array.from(navigator.getGamepads()) : []; PadDiag.err = ''; } catch (e) { list = []; PadDiag.err = String((e && e.name) || e).slice(0, 24); }
  PadDiag.slots = list.length;
  return list.filter(p => p && p.connected !== false);
}
// Manettes dans l'ordre des joueurs : J1 d'abord, J2 ensuite ; « Échanger les manettes » inverse les deux premières.
function playerPads() { const ps = pads(); return App.padSwap && ps.length > 1 ? [ps[1], ps[0]].concat(ps.slice(2)) : ps; }
// diagnostic affiché en petit sur l'écran titre : ce que le navigateur dit de la manette (utile quand elle ne répond pas)
const PadDiag = { ev: 0, err: '', slots: 0, ver: 'v80' };
function padDiag() {
  const n = navigator, ps = pads(), o = [];
  const ios = /OS (\d+)[_.](\d+)/.exec(n.userAgent || ''); let framed = false, app = false;
  try { framed = window.top !== window.self; } catch (e) { framed = true; }
  try { app = !!n.standalone || matchMedia('(display-mode: standalone)').matches || matchMedia('(display-mode: fullscreen)').matches; } catch (e) { /* inconnu */ }
  let focus = false; try { focus = document.hasFocus(); } catch (e) { /* inconnu */ }
  o.push(PadDiag.ver, 'API ' + (typeof n.getGamepads !== 'function' ? 'NON' : Pad.live ? 'oui' : 'en attente du toucher'), 'https ' + (window.isSecureContext ? 'oui' : 'NON'), framed ? 'dans un cadre' : app ? 'appli' : 'onglet');
  if (ios) o.push('iOS ' + ios[1] + '.' + ios[2]);
  o.push(Snd.diag());
  if (View.rot) o.push('tourné ' + View.ww + '×' + View.wh + ' (page ' + window.innerWidth + '×' + window.innerHeight + ', écran ' + screen.width + '×' + screen.height + ')');
  o.push('clics ' + Pad.clicks, 'focus ' + (focus ? 'oui' : 'non'), 'emplacements ' + PadDiag.slots, 'signaux ' + PadDiag.ev);
  if (PadDiag.err) o.push('erreur ' + PadDiag.err);
  const gp = ps[0];
  if (gp) {
    const on = []; for (let i = 0; i < gp.buttons.length; i++) if (padBtn(gp, i)) on.push(i);
    o.push('« ' + (gp.mapping || 'sans disposition') + ' »', gp.buttons.length + ' boutons', gp.axes.length + ' axes', 'appuis ' + (on.length ? on.join(' ') : '–'), 'stick ' + (gp.axes[0] || 0).toFixed(1) + ' ' + (gp.axes[1] || 0).toFixed(1));
  }
  return o.join(' · ');
}
function padBtn(gp, i) { const b = gp.buttons[i]; return !!(b && (b.pressed || b.value > 0.45)); }
function readPad(gp) {
  const r = blankRaw(), dz = App.cfg.dz || 0.22, M = App.cfg.map;
  const stick = (x, y) => {
    const m = Math.hypot(x, y); if (m < dz) return [0, 0];
    const k = Math.min(1, (m - dz) / (0.95 - dz)) / m; return [x * k, y * k];
  };
  [r.lx, r.ly] = stick(gp.axes[0] || 0, gp.axes[1] || 0);
  [r.rx, r.ry] = stick(gp.axes[2] || 0, gp.axes[3] || 0);
  // un bit par touche physique : appuyer sur Y pendant que X est tenu compte comme un nouvel appui
  const bit = (i, v) => (i >= 0 && padBtn(gp, i) ? v : 0);
  for (const a in M) r[a] = bit(M[a][0], 1) | bit(M[a][1], 2);
  r.taunt = bit(12, 1) | bit(13, 2) | bit(14, 4) | bit(15, 8);          // croix directionnelle : provocation
  return r;
}
function keyRaw() {
  const r = blankRaw();
  r.lx = (Keys.ArrowRight || Keys.KeyD ? 1 : 0) - (Keys.ArrowLeft || Keys.KeyA ? 1 : 0);
  r.ly = (Keys.ArrowDown || Keys.KeyS ? 1 : 0) - (Keys.ArrowUp || Keys.KeyW ? 1 : 0);
  r.attack = Keys.KeyJ ? 1 : 0; r.special = Keys.KeyK ? 1 : 0; r.jump = (Keys.Space ? 1 : 0) | (Keys.KeyI ? 2 : 0); r.shield = Keys.KeyL ? 1 : 0; r.grab = Keys.KeyU ? 1 : 0; r.taunt = Keys.KeyT ? 1 : 0;
  if (Keys.KeyO) r.ry = -1; else if (Keys.KeyM) r.rx = (Keys.ArrowLeft || Keys.KeyA) ? -1 : 1;
  return r;
}
function mergeRaw(a, b, shift) {
  if (Math.hypot(b.lx, b.ly) > Math.hypot(a.lx, a.ly)) { a.lx = b.lx; a.ly = b.ly; }
  if (Math.hypot(b.rx, b.ry) > Math.hypot(a.rx, a.ry)) { a.rx = b.rx; a.ry = b.ry; }
  for (const k of BTN) a[k] |= (b[k] | 0) << shift;
  return a;
}

// --- tactile (secours si aucune manette)
const Touch = { map: new Map(), stick: null };
function touchLayout() {
  const V = View, W = V.W, H = V.H, R = V.inset.r + 14, B = V.inset.b + 70, u = clamp(H / 390, 0.8, 1.3);
  return {
    attack: { x: W - R - 52 * u, y: H - B - 34 * u, r: 36 * u, label: 'A' },
    special: { x: W - R - 132 * u, y: H - B + 6 * u, r: 30 * u, label: 'B' },
    jump: { x: W - R - 48 * u, y: H - B - 118 * u, r: 30 * u, label: '↑' },
    shield: { x: W - R - 134 * u, y: H - B - 78 * u, r: 28 * u, label: '◍' },
    grab: { x: W - R - 208 * u, y: H - B - 22 * u, r: 24 * u, label: '✊' },
  };
}
function touchRaw() {
  const r = blankRaw();
  for (const t of Touch.map.values()) {
    if (t.role === 'stick') {
      let dx = (t.x - t.sx) / 52, dy = (t.y - t.sy) / 52; const m = Math.hypot(dx, dy);
      if (m > 1) { dx /= m; dy /= m; } if (m < 0.18) { dx = 0; dy = 0; }
      r.lx = dx; r.ly = dy;
    } else if (t.role) r[t.role] = 1;
  }
  return r;
}
function pointerPos(t) {
  const V = View;
  if (V.rot) return V.rot > 0 ? { x: t.clientY, y: V.ww - t.clientX } : { x: V.wh - t.clientY, y: t.clientX };      // écran tourné d'un quart de tour
  const b = canvas.getBoundingClientRect(); return { x: t.clientX - b.left, y: t.clientY - b.top };
}
// Sur iPhone, la page ne reçoit la manette qu'une fois que l'écran a reçu un vrai « tap » du système (la vue web prend alors la main).
// On ne bloque donc le geste natif que pour les commandes tactiles du combat ; ailleurs le tap passe, et le clic de synthèse qui le suit est ignoré.
canvas.addEventListener('touchstart', e => {
  Snd.unlock(); App.touchMode = true; requestWake(); Touch.at = performance.now(); let held = false;
  for (const t of e.changedTouches) {
    const p = pointerPos(t); let role = null;
    if (App.screen === 'fight' && !App.paused) {
      const lay = touchLayout();
      for (const k in lay) { const b = lay[k]; if (Math.hypot(p.x - b.x, p.y - b.y) < b.r * 1.25) role = k; }
      if (!role && p.x < View.W * 0.45 && p.y > View.H * 0.2 && ![...Touch.map.values()].some(q => q.role === 'stick')) role = 'stick';
    }
    if (Full.hit(p)) role = 'full';
    Touch.map.set(t.identifier, { x: p.x, y: p.y, sx: p.x, sy: p.y, role });
    if (!role) App.taps.push(p);
    if (role && role !== 'full') held = true;
  }
  if (held) e.preventDefault();
}, { passive: false });
canvas.addEventListener('touchmove', e => {
  e.preventDefault();
  for (const t of e.changedTouches) { const q = Touch.map.get(t.identifier); if (q) { const p = pointerPos(t); q.x = p.x; q.y = p.y; } }
}, { passive: false });
const touchEnd = e => {
  let held = false; Touch.at = performance.now();
  for (const t of e.changedTouches) { const q = Touch.map.get(t.identifier); if (!q || (q.role && q.role !== 'full')) held = true; if (e.type === 'touchend') Full.gesture(pointerPos(t)); Touch.map.delete(t.identifier); }
  if (held) e.preventDefault();
};
canvas.addEventListener('touchend', touchEnd, { passive: false });
canvas.addEventListener('touchcancel', touchEnd, { passive: false });
const afterTouch = () => performance.now() - (Touch.at || -1e9) < 900;        // souris de synthèse qui suit un toucher : déjà traité
canvas.addEventListener('mousedown', e => { Snd.unlock(); canvas.focus(); if (afterTouch()) return; const p = pointerPos(e); if (!Full.hit(p)) App.taps.push(p); });
canvas.addEventListener('mousemove', e => { if (App.screen === 'setup' && !afterTouch()) { const p = pointerPos(e); Sel.x = p.x; Sel.y = p.y; } });   // à la souris, le curseur du menu suit le pointeur
canvas.addEventListener('click', e => { padWake(); if (!afterTouch()) Full.gesture(pointerPos(e)); });
canvas.addEventListener('contextmenu', e => e.preventDefault());
// Le son ne peut démarrer que dans un vrai geste : sur iPhone, la fin du toucher ou le clic comptent, pas son début. On retente donc à chaque geste, où qu'il tombe, tant que le son ne tourne pas.
for (const ev of ['touchend', 'pointerup', 'mouseup', 'click', 'keydown']) window.addEventListener(ev, () => Snd.unlock(), { capture: true, passive: true });
document.addEventListener('visibilitychange', () => { if (!document.hidden && Snd.ac) Snd.unlock(); });

let wakeLock = null;
function requestWake() {
  try { if (!wakeLock && navigator.wakeLock) navigator.wakeLock.request('screen').then(w => { wakeLock = w; w.addEventListener('release', () => { wakeLock = null; }); }).catch(() => {}); } catch (e) { /* non disponible */ }
}

// --- navigation dans les menus (toutes sources confondues)
const Nav = { st: {}, rep: {}, out: {} };
function pollNav() {
  const cur = { up: false, down: false, left: false, right: false, ok: false, back: false, start: false, alt: false, sw: false, any: false };
  for (const gp of pads()) {
    const x = gp.axes[0] || 0, y = gp.axes[1] || 0;
    cur.up = cur.up || padBtn(gp, 12) || y < -0.6; cur.down = cur.down || padBtn(gp, 13) || y > 0.6;
    cur.left = cur.left || padBtn(gp, 14) || x < -0.6; cur.right = cur.right || padBtn(gp, 15) || x > 0.6;
    cur.ok = cur.ok || padBtn(gp, 0); cur.back = cur.back || padBtn(gp, 1); cur.start = cur.start || padBtn(gp, 9);
    cur.alt = cur.alt || padBtn(gp, 2) || padBtn(gp, 3); cur.sw = cur.sw || padBtn(gp, 4) || padBtn(gp, 5) || padBtn(gp, 6) || padBtn(gp, 7);
    for (let i = 0; i < Math.min(gp.buttons.length, 17); i++) if (padBtn(gp, i)) { cur.any = true; App.touchMode = false; App.padSeen = true; }
  }
  cur.up = cur.up || !!(Keys.ArrowUp || Keys.KeyW); cur.down = cur.down || !!(Keys.ArrowDown || Keys.KeyS);
  cur.left = cur.left || !!(Keys.ArrowLeft || Keys.KeyA); cur.right = cur.right || !!(Keys.ArrowRight || Keys.KeyD);
  cur.ok = cur.ok || !!(Keys.Enter || Keys.Space || Keys.KeyJ); cur.back = cur.back || !!(Keys.Backspace || Keys.KeyK);
  cur.start = cur.start || !!(Keys.Escape || Keys.KeyP); cur.alt = cur.alt || !!(Keys.KeyX || Keys.KeyL); cur.sw = cur.sw || !!(Keys.KeyQ || Keys.KeyE);
  cur.any = cur.any || cur.ok || cur.back || cur.start;
  const out = {};
  for (const k in cur) {
    const edge = cur[k] && !Nav.st[k];
    let fire = edge;
    if (cur[k] && (k === 'up' || k === 'down' || k === 'left' || k === 'right')) {
      Nav.rep[k] = edge ? 0 : (Nav.rep[k] || 0) + 1;
      if (Nav.rep[k] > 20 && Nav.rep[k] % 7 === 0) fire = true;
    }
    out[k] = fire; Nav.st[k] = cur[k];
  }
  Nav.out = out;
}

// ------------------------------------------------ réglages du combat (l'écran de choix des combattants les dispose autour de la grille)
const ROWS = [
  { k: 'p1', label: 'Ton combattant', vals: () => CHAR_IDS, fmt: v => CHARS[v].name },
  { k: 'skin1', label: 'Ta tenue', vals: () => [0, 1, 2, 3], fmt: v => SKIN_NAMES[v] },
  { k: 'opp', label: 'Adversaire', vals: () => ['cpu', 'human', 'net', 'train'], fmt: v => (v === 'cpu' ? 'Ordinateur' : v === 'human' ? 'Joueur 2' : v === 'net' ? 'Autre téléphone' : 'Entraînement') },
  { k: 'level', label: "Niveau de l'ordi", vals: () => [1, 2, 3, 4, 5, 6, 7, 8, 9], fmt: v => v + ' / 9', show: c => c.opp === 'cpu' },
  { k: 'dummy', label: 'Mannequin', vals: () => ['stand', 'jump', 'shield', 'cpu'], fmt: v => DUMMY_NAMES[v], show: c => c.opp === 'train' },
  { k: 'dmg0', label: 'Dégâts du mannequin', vals: () => [0, 30, 60, 100, 150], fmt: v => v + ' %', show: c => c.opp === 'train' },
  { k: 'music', label: 'Musique', vals: () => [2, 3, 0, 1], fmt: v => ['Coupée', 'Douce', 'Normale', 'Forte'][v] },
  { k: 'sfx', label: 'Bruitages', vals: () => [2, 3, 0, 1], fmt: v => ['Coupés', 'Doux', 'Normaux', 'Forts'][v] },
  { k: 'voice', label: 'Voix', vals: () => [1, 0], fmt: v => (v ? 'Oui' : 'Non') },
  { k: 'p2', label: 'Combattant adverse', vals: () => ['random', ...CHAR_IDS], fmt: v => (v === 'random' ? 'Aléatoire' : CHARS[v].name) },
  { k: 'skin2', label: 'Tenue adverse', vals: () => [0, 1, 2, 3], fmt: v => SKIN_NAMES[v], show: c => c.p2 !== 'random' },
  { k: 'stage', label: 'Terrain', vals: () => ['random', ...STAGE_IDS], fmt: v => (v === 'random' ? 'Aléatoire' : STAGES[v].name) },
  { k: 'stocks', label: 'Vies', vals: () => [1, 2, 3, 4, 5], fmt: v => String(v) },
  { k: 'time', label: 'Durée', vals: () => [3, 5, 7, 10, 0], fmt: v => (v ? v + ' min' : 'Illimitée') },
  { k: 'fx', label: 'Graphismes', vals: () => [2, 1, 0], fmt: v => (v === 2 ? 'Volume 3D' : v ? 'Dessin 2D' : 'Légers (plus fluide)') },
  { k: 'cadre', label: 'Caméra', vals: () => [1, 0], fmt: v => (v ? 'Rapprochée' : 'Large') },
];
const ROW = {}; for (const r of ROWS) ROW[r.k] = r;
function cycle(row, d) {
  const vals = row.vals(), i = vals.indexOf(App.cfg[row.k]), net = App.cfg.opp === 'net' && Net.linked();
  if (net && Net.role === 'guest' && (row.k === 'stage' || row.k === 'stocks' || row.k === 'time')) { Snd.play('back'); return; }   // à deux téléphones, l'hôte décide des règles
  App.cfg[row.k] = vals[(i + d + vals.length) % vals.length]; saveCfg(); Snd.play('tick');
  if (row.k === 'opp') { Net.close(); App.netPad = null; if (App.cfg.p2 !== 'random' && !CHARS[App.cfg.p2]) App.cfg.p2 = 'random'; } else if (net && row.k === 'skin1') Net.ready = false;
}
function pick(a) { return a[Math.floor(Math.random() * a.length)]; }

// Mannequin d'entraînement : immobile, sauteur, en garde, ou l'ordinateur habituel. Éjecté hors du terrain, il revient comme l'ordinateur.
class Dummy {
  constructor(lv) { this.lv = lv; this.ai = new AI(lv); this.up = true; }
  act(g, f) {
    const mode = App.cfg.dummy, m = g.main;
    if (this.lv !== App.cfg.level) { this.lv = App.cfg.level; this.ai = new AI(this.lv); }
    if (mode === 'cpu' || (!f.grounded && (f.x < m.x1 + 10 || f.x > m.x2 - 10 || f.y > 0)) || f.state === 'ledge') return this.ai.act(g, f);
    const r = blankRaw();
    if (mode === 'jump') r.jump = f.grounded && g.frame % 56 < 14 ? 1 : 0;
    else if (mode === 'shield') { if (f.shield < 14) this.up = false; else if (f.shield > 42) this.up = true; r.shield = this.up ? 1 : 0; }
    return r;
  }
}
// again : « Replacer » à l'entraînement — mêmes combattants, même terrain, même musique, sans décompte.
// Un pas de simulation. Si une erreur survient, le combat continue (les combattants en cause reviennent au neutre) au lieu de rester figé.
function safeStep(g, raws) {
  try { g.step(raws); return true; } catch (e) {
    if (!App.stepErr) { App.stepErr = String((e && e.stack) || e).slice(0, 400); if (typeof console !== 'undefined') console.error(e); }
    for (const f of g.fighters) {
      for (const k of ['x', 'y', 'vx', 'vy', 'lvx', 'lvy', 'pct']) if (!Number.isFinite(f[k])) f[k] = 0;
      if (f.state === 'attack' || f.state === 'holding' || f.state === 'held') { f.move = null; f.grabbedBy = null; g.setState(f, f.grounded ? 'ground' : 'air'); }
    }
    return false;
  }
}
function startFight(again) {
  const c = App.cfg, train = c.opp === 'train', L = again ? App.lastFight : null; View.lit = c.fx !== 0; View.g3d = c.fx === 2; View.tags = null; Net.sess = null;
  const stage = L ? L.stage : c.stage === 'random' ? pick(STAGE_IDS) : c.stage, p2 = L ? L.p2 : c.p2 === 'random' ? pick(CHAR_IDS) : c.p2;
  let s2 = c.p2 === 'random' ? 0 : c.skin2; if (p2 === c.p1 && s2 === c.skin1) s2 = (s2 + 1) % 4;       // même perso, même tenue : on décale
  const players = [{ char: c.p1, kind: 'human', alt: c.skin1 }, { char: p2, kind: c.opp === 'human' ? 'human' : 'cpu', level: c.level, alt: s2 }];
  App.lastFight = { stage, p2 };
  App.game = new Game({ stage, stocks: train ? 99 : c.stocks, time: train ? 0 : c.time, tapJump: c.tapJump, cTilt: c.cTilt, players });
  App.game.training = train;
  App.ais = App.game.fighters.map(f => (f.kind === 'cpu' ? (train ? new Dummy(f.level) : new AI(f.level)) : null));
  App.train = train ? { n: 0, dmg: 0, last: 0, live: false, show: 0, pct: c.dmg0, dead: false } : null;
  if (train) { App.game.intro = again ? 0 : 50; App.game.fighters[1].pct = c.dmg0; }
  View.parts = []; View.shake = 0; View.fin = null; View.slowArm = 0; View.slowF = null; App.slowT = 0; updateCamera(App.game, true);
  if (!again || !App.track) { App.track = Music.pickFight(); App.trackT = 300; }
  App.screen = 'fight'; App.paused = false; App.lastCount = train ? 0 : 4; Snd.play('start'); requestWake();
}
// Entraînement : vies infinies, dégâts de départ du mannequin, compteur d'enchaînement (un coup compte tant que le mannequin n'a pas repris la main).
// ------------------------------------------------ combat à deux téléphones
function localRaw() { const ps = pads(), r = ps[0] ? readPad(ps[0]) : blankRaw(); mergeRaw(r, keyRaw(), 2); mergeRaw(r, touchRaw(), 4); return r; }
// o = { stage, stocks, time, d (retard des commandes, en images), p: [{ char, skin, tap } ×2] } : décidé par l'hôte, identique sur les deux appareils
function startNetFight(o) {
  const c = App.cfg; View.lit = c.fx !== 0; View.g3d = c.fx === 2;
  App.game = new Game({ stage: STAGES[o.stage] ? o.stage : STAGE_IDS[0], stocks: o.stocks, time: o.time, tapJump: false, players: o.p.map(q => ({ char: q.char, kind: 'human', alt: q.skin })) });
  App.game.fighters.forEach((f, i) => { f.tapJump = !!o.p[i].tap; f.cTilt = !!o.p[i].ct; });
  App.ais = [null, null]; App.train = null; App.lastFight = null;
  Net.sess = new NetSession(Net.role, App.game, m => Net.send(m), o.d); Net.sess.onGame = g => { App.game = g; View.slowF = null; };
  Net.ready = false; Net.theirPause = false; Net.myPause = false; View.tags = Net.role === 'host' ? ['TOI', 'ADV'] : ['ADV', 'TOI'];
  View.parts = []; View.shake = 0; View.fin = null; View.slowArm = 0; View.slowF = null; App.slowT = 0; updateCamera(App.game, true);
  App.track = Music.pickFight(); App.trackT = 300;
  App.screen = 'fight'; App.paused = false; App.lastCount = 4; Snd.play('start'); requestWake();
}
function netReady() {
  if (!Net.linked()) { Snd.play('back'); App.netHint = App.tick; return; }
  if (!Net.sameVersion()) { Snd.play('back'); return; }
  Net.ready = !Net.ready; Snd.play(Net.ready ? 'ok' : 'back');
}
// retour au choix des combattants en restant reliés ; again : « Revanche », on se déclare prêt tout de suite
function netToLobby(again) { Net.sess = null; Net.ready = !!again; Net.send({ t: 'lobby' }); App.screen = 'setup'; App.paused = false; }
function netTick() {
  const c = App.cfg; Net.ver = PadDiag.ver;
  if (!Net.linked()) return;
  Net.lobby({ char: CHARS[c.p1] ? c.p1 : CHAR_IDS[0], skin: c.skin1, tap: !!c.tapJump, ct: !!c.cTilt }, { stage: c.stage, stocks: c.stocks, time: c.time });
  if (Net.sess) { const pz = App.paused || App.screen !== 'fight'; if (pz !== Net.myPause) { Net.myPause = pz; Net.send({ t: 'pz', on: pz }); } }
  const t = Net.them; if (App.screen !== 'setup' || !t) return;
  c.p2 = t.char; c.skin2 = t.skin;
  if (Net.role === 'guest' && t.rules) { if (t.rules.stage === 'random' || STAGES[t.rules.stage]) c.stage = t.rules.stage; c.stocks = t.rules.stocks; c.time = t.rules.time; }
  if (Net.role === 'host' && Net.ready && t.ready && Net.sameVersion()) {
    const mine = CHARS[c.p1] ? c.p1 : CHAR_IDS[0]; let s2 = t.skin; if (t.char === mine && s2 === c.skin1) s2 = (s2 + 1) % 4;
    const o = { stage: c.stage === 'random' ? pick(STAGE_IDS) : c.stage, stocks: c.stocks, time: c.time, d: clamp(Math.ceil((Net.rtt || 20) / 2 / 16.7) + 2, 3, 10), p: [{ char: mine, skin: c.skin1, tap: !!c.tapJump, ct: !!c.cTilt }, { char: t.char, skin: s2, tap: t.tap, ct: t.ct }] };
    Net.send({ t: 'start', o }); startNetFight(o);
  }
}
Net.onStart = o => { if (o && Array.isArray(o.p) && o.p.length === 2 && o.p.every(q => q && CHARS[q.char])) startNetFight(o); };
Net.onLobby = () => { if (App.screen === 'fight' && Net.sess) { Net.sess = null; Net.ready = false; App.screen = 'setup'; App.paused = false; } };
Net.onLost = () => { if (View.tags && (App.screen === 'fight' || App.screen === 'results' || App.screen === 'help' || App.screen === 'controls')) { App.screen = 'setup'; App.paused = false; } };
function tickTraining(g) {
  const T = App.train, d = g.fighters[1];
  for (const f of g.fighters) f.stocks = 99;
  const dead = d.state === 'dead' || d.state === 'respawn';
  if (T.dead && !dead || (dead && d.pct !== App.cfg.dmg0 && d.state === 'respawn')) { d.pct = App.cfg.dmg0; T.pct = d.pct; }
  T.dead = dead;
  const hurt = d.pct - T.pct; T.pct = d.pct;
  const stuck = d.hitlag > 0 || d.state === 'hitstun' || d.state === 'held' || d.state === 'buried' || d.state === 'stun' || dead;
  if (hurt > 0.01) { if (T.live) { T.n++; T.dmg += hurt; } else { T.n = 1; T.dmg = hurt; } T.live = true; T.last = hurt; T.show = 170; }
  else if (!stuck) T.live = false;
  if (T.show > 0 && !T.live) T.show--;
}
function fightRaws() {
  const g = App.game, ps = playerPads(), twoHumans = g.fighters.filter(f => f.kind === 'human').length > 1;
  return g.fighters.map((f, i) => {
    if (f.kind === 'cpu') return App.ais[i].act(g, f);
    let r = blankRaw();
    if (ps[i]) r = readPad(ps[i]);
    if (i === 0) { if (!twoHumans || !ps[0] || ps[1]) mergeRaw(r, keyRaw(), 2); mergeRaw(r, touchRaw(), 4); }
    else if (!ps[i] && ps[0]) mergeRaw(r, keyRaw(), 2);
    return r;
  });
}

// ------------------------------------------------ réglage des commandes
const BTN_NAMES = { 0: 'A (bas)', 1: 'B (droite)', 2: 'X (gauche)', 3: 'Y (haut)', 4: 'LB', 5: 'RB', 6: 'LT', 7: 'RT', 8: 'Select', 10: 'Clic stick G', 11: 'Clic stick D', 16: 'Home' };
const CTRL_ROWS = [
  { a: 'attack', i: 0, label: 'Attaque' }, { a: 'special', i: 0, label: 'Spécial' },
  { a: 'jump', i: 0, label: 'Saut' }, { a: 'jump', i: 1, label: 'Saut (2e bouton)' },
  { a: 'shield', i: 0, label: 'Bouclier' }, { a: 'shield', i: 1, label: 'Bouclier (2e bouton)' },
  { a: 'grab', i: 0, label: 'Saisie' }, { a: 'grab', i: 1, label: 'Saisie (2e bouton)' },
  { k: 'tapJump', label: 'Sauter avec le stick', vals: [false, true], fmt: v => (v ? 'Oui' : 'Non') },
  { k: 'cTilt', label: 'Stick droit (au sol)', vals: [false, true], fmt: v => (v ? 'Coups normaux' : 'Coups puissants') },
  { k: 'dz', label: 'Zone morte des sticks', vals: [0.12, 0.22, 0.32], fmt: v => (v < 0.2 ? 'Petite' : v < 0.3 ? 'Normale' : 'Grande') },
  { k: 'reset', label: 'Rétablir les commandes par défaut' },
  { k: 'back', label: 'Retour' },
];
function openControls(from) { App.ctrlFrom = from; App.ctrlSel = 0; App.capture = null; App.screen = 'controls'; Snd.play('ok'); }
function closeControls() { saveCfg(); App.capture = null; App.screen = App.ctrlFrom === 'fight' ? 'fight' : 'setup'; if (App.game) { App.game.tapJump = !!App.cfg.tapJump; App.game.cTilt = !!App.cfg.cTilt; } Snd.play('tick'); }
function padPressed() { for (const gp of pads()) for (let i = 0; i < Math.min(gp.buttons.length, 17); i++) if (padBtn(gp, i)) return i; return -1; }
function assignButton(a, i, b) {
  const M = App.cfg.map, old = M[a][i];
  for (const k in M) for (let j = 0; j < 2; j++) if (M[k][j] === b && !(k === a && j === i)) M[k][j] = (k === a ? -1 : old);   // bouton déjà pris : on échange
  M[a][i] = b; saveCfg();
}
function ctrlActivate(row, d) {
  if (row.a) { App.capture = { a: row.a, i: row.i, armed: false, t: 0 }; Snd.play('ok'); }
  else if (row.vals) { const n = row.vals.length, j = row.vals.indexOf(App.cfg[row.k]); App.cfg[row.k] = row.vals[((j < 0 ? 0 : j) + (d || 1) + n) % n]; saveCfg(); Snd.play('tick'); }
  else if (row.k === 'reset') { App.cfg.map = cloneMap(null); App.cfg.tapJump = false; App.cfg.cTilt = false; App.cfg.dz = 0.22; saveCfg(); Snd.play('ok'); }
  else closeControls();
}
function tickControls(nav) {
  const cap = App.capture;
  if (cap) {
    cap.t++;
    const b = padPressed();
    if (!cap.armed) { if (b < 0 && cap.t > 6) cap.armed = true; }            // on attend que tout soit relâché
    else if (b === 9 || Keys.Escape || Keys.Backspace) { App.capture = null; Snd.play('tick'); Nav.st.start = true; Nav.st.back = true; }
    else if (b >= 0 && !(b >= 12 && b <= 15)) { assignButton(cap.a, cap.i, b); App.capture = null; Snd.play('ok'); Nav.st.ok = true; Nav.st.back = true; }
    else if (cap.t > 480) App.capture = null;
    App.taps.length = 0;
    return;
  }
  const n = CTRL_ROWS.length;
  if (nav.up) { App.ctrlSel = (App.ctrlSel + n - 1) % n; Snd.play('tick'); }
  if (nav.down) { App.ctrlSel = (App.ctrlSel + 1) % n; Snd.play('tick'); }
  const row = CTRL_ROWS[App.ctrlSel];
  if (nav.ok || (row.vals && nav.right)) ctrlActivate(row, 1);
  else if (row.vals && nav.left) ctrlActivate(row, -1);
  else if (nav.back || nav.start) closeControls();
  tapRegions();
}
function drawControls() {
  const V = View, W = V.W, H = V.H;
  if (App.ctrlFrom === 'fight') { drawWorld(ctx, App.game); dim(0.86); } else menuBg();
  const L = V.inset.l + 18, top = V.inset.t + 10, colW = Math.min(W - L - V.inset.r - 18, 560);
  skewText(ctx, 'COMMANDES', L + 80, top + 14, Math.max(16, H * 0.055), '#ffffff', '#e11d48', 5);
  const st = padStatus();
  text((st.ok ? '● ' + st.txt : '○ Aucune manette détectée'), L + colW, top + 14, 10.5, st.ok ? '#86efac' : '#fca5a5', 'right', 600);
  const y0 = top + 34, rh = Math.min(34, (H - y0 - V.inset.b - 22) / CTRL_ROWS.length), fs = clamp(rh * 0.46, 9.5, 15);
  CTRL_ROWS.forEach((row, i) => {
    const y = y0 + i * rh, sel = i === App.ctrlSel, cap = App.capture && App.capture.a === row.a && App.capture.i === row.i && row.a;
    ctx.fillStyle = cap ? 'rgba(225,29,72,0.55)' : sel ? 'rgba(255,255,255,0.16)' : 'rgba(255,255,255,0.05)'; rr(ctx, L, y + 2, colW, rh - 4, 8); ctx.fill();
    if (sel) { ctx.strokeStyle = '#ffd23f'; ctx.lineWidth = 2; ctx.stroke(); }
    if (row.a) {
      text(row.label, L + 12, y + rh / 2, fs, 'rgba(255,255,255,0.85)', 'left', 600);
      const b = App.cfg.map[row.a][row.i];
      text(cap ? 'Appuie sur un bouton…' : b < 0 ? '— aucun —' : (BTN_NAMES[b] || 'Bouton ' + b), L + colW - 14, y + rh / 2, fs * 1.05, cap ? '#ffffff' : b < 0 ? 'rgba(255,255,255,0.4)' : '#ffd23f', 'right', 800);
    } else if (row.vals) {
      text(row.label, L + 12, y + rh / 2, fs, 'rgba(255,255,255,0.85)', 'left', 600);
      text('◀  ' + row.fmt(App.cfg[row.k]) + '  ▶', L + colW - 14, y + rh / 2, fs * 1.05, '#ffffff', 'right', 800);
    } else text(row.label, L + colW / 2, y + rh / 2, fs, '#ffffff', 'center', 900);
    region(L, y, colW, rh, () => { App.ctrlSel = i; ctrlActivate(row, 1); });
  });
  text(App.capture ? 'Start ou Échap : annuler · la croix directionnelle reste réservée aux provocations' : 'A : modifier · B : retour · Stick droit = ' + (App.cfg.cTilt ? 'coups normaux' : 'coups puissants') + ' / aériennes · Croix = provocation', L + colW / 2, H - V.inset.b - 10, 9.5, 'rgba(255,255,255,0.55)', 'center', 500);
}

// ------------------------------------------------ choix des combattants : grille, curseur et réglages sur un seul écran
// Un curseur (stick gauche, croix ou flèches) clique comme un doigt : A choisit pour le joueur dont le cadre est allumé, X pour l'autre, les gâchettes changent de joueur.
const Sel = { x: -1, y: -1, slot: 0, kv: 0, b: null };
function selPick(slot, id) {
  const c = App.cfg;
  if (c.opp === 'net') { slot = 0; Net.ready = false; }                                    // à deux téléphones, chacun ne choisit que pour lui
  if (slot === 0) { let v = id; if (v === 'random') { do v = pick(CHAR_IDS); while (CHAR_IDS.length > 1 && v === c.p1); } c.p1 = v; } else c.p2 = id;
  saveCfg(); Snd.play('ok'); { const pc = CHARS[slot === 0 ? c.p1 : id]; if (pc) Snd.emit('voice', 0, { ch: pc, kind: 'pick', gap: 0.15 }); }   // le combattant choisi se fait entendre
}
const Sel2 = { x: -1, y: -1, kv: 0 };                                                // le curseur de J2, quand deux manettes sont branchées
function handMove(S, gps, keys) {
  const dz = Math.max(0.2, App.cfg.dz || 0.22); let ax = 0, ay = 0, kx = 0, ky = 0;
  for (const gp of gps) {
    const x = gp.axes[0] || 0, y = gp.axes[1] || 0, m = Math.hypot(x, y);
    if (m > dz) { const k = Math.pow(Math.min(1, (m - dz) / (0.95 - dz)), 1.6) / m; ax += x * k; ay += y * k; }      // stick : lent près du centre, rapide à fond
    kx += (padBtn(gp, 15) ? 1 : 0) - (padBtn(gp, 14) ? 1 : 0); ky += (padBtn(gp, 13) ? 1 : 0) - (padBtn(gp, 12) ? 1 : 0);
  }
  if (keys) { kx += (Keys.ArrowRight || Keys.KeyD ? 1 : 0) - (Keys.ArrowLeft || Keys.KeyA ? 1 : 0); ky += (Keys.ArrowDown || Keys.KeyS ? 1 : 0) - (Keys.ArrowUp || Keys.KeyW ? 1 : 0); }
  kx = clamp(kx, -1, 1); ky = clamp(ky, -1, 1);
  S.kv = kx || ky ? Math.min(1, (S.kv || 0.3) + 0.04) : 0;                                                           // croix et flèches : le curseur prend de la vitesse
  const sp = 11 * clamp(View.H / 390, 0.8, 1.8), mx = clamp(ax, -1, 1) * sp + kx * sp * S.kv * 0.8, my = clamp(ay, -1, 1) * sp + ky * sp * S.kv * 0.8, b = Sel.b;
  if ((mx || my) && b) { App.touchMode = false; S.x = clamp(S.x + mx, b[0], b[2]); S.y = clamp(S.y + my, b[1], b[3]); }
}
function tickSelect(nav) {
  if (Sel.tick !== App.tick - 1) Sel.slot = 0;                                                                         // on arrive sur l'écran : c'est d'abord à J1 de choisir
  Sel.tick = App.tick;
  const ps = playerPads(), dual = Sel.dual = App.cfg.opp === 'human' && ps.length >= 2;
  if (dual) {                                                                                                          // deux joueurs, deux manettes : chacun déplace sa main et choisit avec A
    [Sel, Sel2].forEach((S, i) => { handMove(S, [ps[i]], i === 0); const ok = padBtn(ps[i], 0); if (ok && !S.pok) App.taps.push({ x: S.x, y: S.y, slot: i }); S.pok = ok; });
    if (Keys.Enter || Keys.Space) { if (!Sel.kok) App.taps.push({ x: Sel.x, y: Sel.y, slot: 0 }); Sel.kok = true; } else Sel.kok = false;
  } else {
    handMove(Sel, ps, true);
    if (nav.sw) { Sel.slot = 1 - Sel.slot; Snd.play('tick'); }
    if (nav.ok || nav.alt) App.taps.push({ x: Sel.x, y: Sel.y, alt: !nav.ok });
  }
  if (App.netPad !== null && App.netPad !== undefined) { if (nav.back) { App.netPad = null; Snd.play('back'); } }
  else if (nav.start) { if (App.cfg.opp === 'net') netReady(); else startFight(); } else if (nav.back) { Net.close(); App.screen = 'title'; }
  tapRegions();
}

// ------------------------------------------------ logique par image
function tapRegions() {
  let hit = false;
  for (const p of App.taps) {
    for (let i = App.regions.length - 1; i >= 0; i--) {
      const r = App.regions[i];
      if (p.x >= r.x && p.x <= r.x + r.w && p.y >= r.y && p.y <= r.y + r.h) { r.fn(p); hit = true; break; }
    }
  }
  const n = App.taps.length; App.taps.length = 0;
  return { n, hit };
}
function tickApp() {
  netTick();
  App.tick++;
  pollNav();
  const nav = Nav.out;
  switch (App.screen) {
    case 'title': {
      if (!App.titleGame || App.titleGame.over) {
        App.titleGame = new Game({ stage: pick(STAGE_IDS), stocks: 99, time: 0, players: [{ char: pick(CHAR_IDS), kind: 'cpu', level: 7 }, { char: pick(CHAR_IDS), kind: 'cpu', level: 7 }] });
        App.titleGame.intro = 0; App.titleGame.fighters[1].alt = App.titleGame.fighters[1].ch === App.titleGame.fighters[0].ch;
        App.titleAis = App.titleGame.fighters.map(f => new AI(f.level)); updateCamera(App.titleGame, true);
      }
      const tg = App.titleGame;
      safeStep(tg, tg.fighters.map((f, i) => App.titleAis[i].act(tg, f)));
      consumeEvents(tg, null); stepParts(); updateCamera(tg);
      const t = tapRegions();
      if (nav.any || t.n) { App.screen = 'setup'; View.parts = []; Snd.play('ok'); requestWake(); }
      break;
    }
    case 'setup': tickSelect(nav); break;
    case 'controls': tickControls(nav); break;
    case 'help': {
      const t = tapRegions();
      if (nav.ok || nav.back || nav.start || t.n) { App.screen = App.helpFrom; Snd.play('tick'); }
      break;
    }
    case 'fight': {
      let g = App.game;
      if (App.paused) {
        const list = pauseOpts(), opts = list.length; App.pauseSel = Math.min(App.pauseSel, opts - 1);
        if (nav.up) { App.pauseSel = (App.pauseSel + opts - 1) % opts; Snd.play('tick'); }
        if (nav.down) { App.pauseSel = (App.pauseSel + 1) % opts; Snd.play('tick'); }
        if (nav.start || nav.back) App.paused = false;
        else if (nav.ok) pauseAction(App.pauseSel);
        else if ((nav.left || nav.right) && list[App.pauseSel].row) pauseAction(App.pauseSel, nav.left ? -1 : 1);
        tapRegions();
        break;
      }
      const t = tapRegions(); void t;
      if (nav.start && !g.over && g.intro <= 0) { App.paused = true; App.pauseSel = 0; Snd.play('pause'); break; }
      if (g.intro > 0) { const n = Math.ceil(g.intro / 50); if (n !== App.lastCount) { App.lastCount = n; Snd.play('count', n); } }
      else if (App.lastCount !== 0) { App.lastCount = 0; Snd.play('go'); }
      if (App.freeze) break;                 // (tests) arrêt sur image
      // Coup fatal sur la dernière vie : après l'arrêt sur image, l'envol se joue au ralenti (un pas de jeu sur trois), caméra sur la victime.
      if (View.slowArm && !g.fighters.some(f => f.hitlag > 0)) {
        View.slowArm = 0; App.slowT = App.slowN = 54;
        View.slowF = g.fighters.filter(f => f.state === 'hitstun').sort((p, q) => Math.hypot(q.lvx, q.lvy) - Math.hypot(p.lvx, p.lvy))[0] || null;
      }
      let run = true;
      if (App.slowT > 0) { App.slowT--; run = App.slowT % 3 === 0; if (App.slowT <= 0 || !View.slowF || View.slowF.state === 'dead') { App.slowT = 0; View.slowF = null; } }
      if (App.trackT > 0) App.trackT--;
      if (run && Net.sess) { run = Net.sess.tick(App.script ? () => App.script(g) : localRaw) > 0; g = App.game; }           // deux téléphones : l'image n'avance que si les commandes des deux joueurs sont arrivées
      else if (run) { safeStep(g, App.script ? App.script(g) : fightRaws()); if (App.train) tickTraining(g); }
      Snd.g = g; consumeEvents(g, Snd); if (run) SfxDir.step(g, Snd); stepParts(); updateCamera(g);
      if (g.over && g.overT > 150) { App.screen = 'results'; App.resSel = 0; }
      break;
    }
    case 'results': {
      stepParts();
      if (nav.left || nav.right || nav.up || nav.down) { App.resSel = 1 - App.resSel; Snd.play('tick'); }
      if (nav.ok || nav.start) { if (View.tags) netToLobby(App.resSel === 0); else if (App.resSel === 0) startFight(); else App.screen = 'setup'; }
      else if (nav.back) { if (View.tags) netToLobby(false); else App.screen = 'setup'; }
      tapRegions();
      break;
    }
  }
}
function pauseOpts() {
  const c = App.cfg, o = [{ t: 'Reprendre', fn: () => { App.paused = false; } }];
  if (App.game && App.game.training) {
    o.push({ t: 'Replacer les combattants', fn: () => startFight(true) });
    o.push({ t: 'Mannequin : ' + DUMMY_NAMES[c.dummy], row: ROW.dummy });
    if (c.dummy === 'cpu') o.push({ t: "Niveau de l'ordi : " + c.level + ' / 9', row: ROW.level });
    o.push({ t: 'Dégâts du mannequin : ' + c.dmg0 + ' %', row: ROW.dmg0, after: () => { const d = App.game.fighters[1]; d.pct = c.dmg0; if (App.train) App.train.pct = d.pct; } });
  } else if (!Net.sess) o.push({ t: 'Recommencer', fn: () => startFight() });
  o.push({ t: 'Musique : ' + ROW.music.fmt(c.music), row: ROW.music });
  o.push({ t: 'Bruitages : ' + ROW.sfx.fmt(c.sfx), row: ROW.sfx });
  o.push({ t: 'Voix des combattants : ' + ROW.voice.fmt(c.voice), row: ROW.voice });
  o.push({ t: 'Aide des commandes', fn: () => { App.helpFrom = 'fight'; App.screen = 'help'; } });
  if (!Net.sess) o.push({ t: 'Régler les commandes', fn: () => openControls('fight'), quiet: true });
  o.push({ t: 'Quitter le combat', fn: () => { if (Net.sess) netToLobby(false); else { App.screen = 'setup'; App.paused = false; } } });
  return o;
}
function pauseAction(i, d) {
  const o = pauseOpts()[i]; if (!o) return;
  if (o.row) { cycle(o.row, d || 1); if (o.after) o.after(); return; }
  o.fn(); if (!o.quiet) Snd.play('ok');
}

// ------------------------------------------------ dessin des écrans
function region(x, y, w, h, fn) { App.regions.push({ x, y, w, h, fn }); }
function dim(a) { ctx.fillStyle = `rgba(6,8,16,${a})`; ctx.fillRect(0, 0, View.W, View.H); }
function text(t, x, y, px, col, align, w) { ctx.font = font(px, w || 700); ctx.fillStyle = col; ctx.textAlign = align || 'left'; ctx.textBaseline = 'middle'; ctx.fillText(t, x, y); }
function menuBg() {
  const V = View, gr = ctx.createLinearGradient(0, 0, V.W, V.H);
  gr.addColorStop(0, '#0d1024'); gr.addColorStop(0.55, '#1b1740'); gr.addColorStop(1, '#3a1438');
  ctx.fillStyle = gr; ctx.fillRect(0, 0, V.W, V.H);
  ctx.save(); ctx.globalAlpha = 0.07; ctx.fillStyle = '#ffffff';
  const off = (App.tick * 0.4) % 80;
  for (let x = -V.H; x < V.W + 80; x += 80) { ctx.beginPath(); ctx.moveTo(x + off, 0); ctx.lineTo(x + off + 26, 0); ctx.lineTo(x + off + 26 - V.H * 0.35, V.H); ctx.lineTo(x + off - V.H * 0.35, V.H); ctx.fill(); }
  ctx.restore();
}
function padStatus() {
  const ps = pads();
  if (ps.length) {
    const id = String(ps[0].id || '').replace(/\s*\(.*$/, '').slice(0, 26);
    return { ok: true, txt: 'Manette détectée' + (ps.length > 1 ? ' ×' + ps.length : '') + (id ? ' : ' + id : '') + (ps[0].mapping && ps[0].mapping !== 'standard' ? ' (disposition non standard)' : '') };
  }
  return { ok: false, txt: 'ontouchstart' in window ? (Pad.live ? 'Aucune manette détectée — appuie sur un bouton de la manette' : 'Touche l’écran une fois pour activer la manette') : 'Aucune manette détectée — appuie sur un bouton de la manette' };
}

function drawTitle() {
  const V = View, W = V.W, H = V.H;
  if (App.titleGame) drawWorld(ctx, App.titleGame, { noTag: true });
  dim(0.42);
  const pulse = 0.5 + 0.5 * Math.sin(App.tick * 0.08);
  const ls = Math.min(H * 0.24, W * 0.14);
  skewText(ctx, 'ÉCLATS', W / 2, V.inset.t + H * 0.2, ls, '#ffffff', '#e11d48');
  skewText(ctx, 'COMBAT DE PLATEFORMES', W / 2, V.inset.t + H * 0.2 + ls * 0.64, Math.min(H * 0.055, W * 0.032), '#ffd23f', 'rgba(0,0,0,0.6)', 4);
  ctx.globalAlpha = 0.55 + 0.45 * pulse;
  text('Appuie sur un bouton', W / 2, H * 0.74, Math.max(16, H * 0.06), '#ffffff', 'center', 800);
  ctx.globalAlpha = 1;
  const st = padStatus();
  text((st.ok ? '● ' : '○ ') + st.txt, W / 2, H * 0.84, Math.max(11, H * 0.036), st.ok ? '#86efac' : '#fca5a5', 'center', 600);
  text('Jeu original · sans objets · terrains plats', W / 2, H - V.inset.b - 24, Math.max(10, H * 0.03), 'rgba(255,255,255,0.5)', 'center', 500);
  text('Manette — ' + padDiag(), W / 2, H - V.inset.b - 9, Math.max(8.5, Math.min(H * 0.026, W * 0.0125)), 'rgba(255,255,255,0.42)', 'center', 500);
}

function drawStageMini(st, x, y, w, h) {
  const b = { l: -620, r: 620, t: -360, b: 150 }, s = Math.min(w / (b.r - b.l), h / (b.b - b.t));
  ctx.save(); rr(ctx, x, y, w, h, 10); ctx.clip();
  const gr = ctx.createLinearGradient(0, y, 0, y + h); gr.addColorStop(0, st.look.sky[0]); gr.addColorStop(0.6, st.look.sky[1]); gr.addColorStop(1, st.look.sky[2]);
  ctx.fillStyle = gr; ctx.fillRect(x, y, w, h);
  ctx.translate(x + w / 2, y + h / 2 - (b.t + b.b) / 2 * s); ctx.scale(s, s);
  const m = st.main;
  ctx.fillStyle = st.look.rock; hullPath(ctx, m); ctx.fill();
  ctx.fillStyle = st.look.top; ctx.fillRect(m.x1 - 8, 0, m.x2 - m.x1 + 16, 14);
  for (const p of st.plats) { ctx.fillRect(p.x1, p.y, p.x2 - p.x1, 12); if (p.moveRange) { ctx.globalAlpha = 0.35; ctx.fillRect(p.x1 - p.moveRange, p.y + 4, (p.x2 - p.x1) + p.moveRange * 2, 4); ctx.globalAlpha = 1; } }
  ctx.restore();
}

const ThumbImg = (() => { if (typeof THUMBS === 'undefined' || typeof Image === 'undefined') return null; const im = new Image(); im.src = THUMBS.src; return im; })();
// Vignette d'un combattant dans la grille : image toute faite (tools/vignettes.js), donc aucun modèle 3D à charger pour afficher tout le monde.
function drawThumb(id, x, y, w, h) {
  const T = ThumbImg ? THUMBS : null, i = T ? T.ids.indexOf(id) : -1;
  if (i >= 0 && ThumbImg.complete && ThumbImg.naturalWidth) {
    const sw = Math.min(T.w, T.h * w / h), sh = Math.min(T.h, T.w * h / w);                                           // recadrée au format de la case, le haut conservé
    ctx.drawImage(ThumbImg, (i % T.cols) * T.w + (T.w - sw) / 2, Math.floor(i / T.cols) * T.h, sw, sh, x, y, w, h);
    return;
  }
  const ch = CHARS[id], g = View.g3d; View.g3d = false;                                                               // personnage sans vignette : portrait tracé en 2D, sans charger son modèle
  drawPortrait(ctx, ch, 0, x + w / 2, y + h * 1.6, h * 1.75 * ch.h / 100); View.g3d = g;
}
function fitText(t, x, y, px, maxW, col, align, w) { ctx.font = font(px, w || 700); const m = ctx.measureText(t).width; text(t, x, y, m > maxW ? Math.max(5, px * maxW / m) : px, col, align, w); }
function wrapLines(t, px, maxW, maxN, w) {
  ctx.font = font(px, w || 500); const out = [''];
  for (const wd of t.replace(/ ([:;!?»])/g, '\u00a0$1').replace(/« /g, '«\u00a0').split(' ')) { const cur = out[out.length - 1], nx = cur ? cur + ' ' + wd : wd; if (ctx.measureText(nx).width > maxW && cur) out.push(wd); else out[out.length - 1] = nx; }   // jamais de « : » ou « ; » seul en début de ligne
  if (out.length > maxN) { out.length = maxN; let l = out[maxN - 1]; while (l.length > 4 && ctx.measureText(l + '…').width > maxW) l = l.slice(0, -1); out[maxN - 1] = l.replace(/[ ,;:.—]+$/, '') + '…'; }
  return out;
}
function drawHand(x, y, u, col, tag) {
  ctx.save(); ctx.translate(x, y); ctx.scale(u, u); ctx.lineJoin = 'round';
  ctx.beginPath(); [[0, 0], [0, 19], [4.6, 14.6], [8, 22], [11.4, 20.4], [8, 13.4], [14.5, 13.4]].forEach((p, i) => (i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1]))); ctx.closePath();
  ctx.lineWidth = 5; ctx.strokeStyle = 'rgba(8,8,24,0.55)'; ctx.stroke(); ctx.fillStyle = '#ffffff'; ctx.fill(); ctx.lineWidth = 2.2; ctx.strokeStyle = col; ctx.stroke();
  const tw = tag.length * 6 + 9; ctx.fillStyle = col; rr(ctx, 12, 20, tw, 12.5, 6); ctx.fill(); ctx.restore();
  text(tag, x + (12 + tw / 2) * u, y + 26.6 * u, 8.6 * u, '#0b0b1c', 'center', 900);
}
function drawSetup() {
  const V = View, W = V.W, H = V.H, c = App.cfg;
  menuBg();
  const L = V.inset.l + 12, R = W - V.inset.r - 12, T = V.inset.t + 6, B = H - V.inset.b - 6, UW = R - L, u = clamp(Math.min((B - T) / 366, UW / 640), 0.7, 1.8), g = 4 * u;
  const ptr = !App.touchMode, dual = !!Sel.dual && c.opp === 'human', inS = (S, x, y, w, h) => S.x >= x && S.x < x + w && S.y >= y && S.y < y + h, hot = (x, y, w, h) => ptr && (inS(Sel, x, y, w, h) || (dual && inS(Sel2, x, y, w, h)));
  const tags = c.opp === 'net' ? ['TOI', 'ADV'] : ['J1', c.opp === 'human' ? 'J2' : c.opp === 'train' ? 'CIBLE' : 'ORDI'], YEL = '#ffd23f';
  // --- en-tête : titre, état de la manette
  const hh = 20 * u, st = padStatus();
  skewText(ctx, 'COMBATTANTS', L + 66 * u, T + hh / 2, 14 * u, '#ffffff', '#e11d48', 4 * u);
  fitText((st.ok ? '● ' : '○ ') + st.txt, R, T + hh / 2, 9 * u, UW * 0.42, st.ok ? '#86efac' : '#fca5a5', 'right', 600);
  const dw = UW * 0.58 - 146 * u; if (!st.ok && dw > 60) fitText(padDiag(), L + 140 * u + dw / 2, T + hh / 2, 8 * u, dw, 'rgba(255,255,255,0.4)', 'center', 500);
  // --- grille : tous les combattants, puis « aléatoire »
  const ids = [...CHAR_IDS, 'random'], n = ids.length, nr = n > 24 ? 3 : 2, cols = Math.ceil(n / nr), gy = T + hh + 2 * u, gh = (nr === 2 ? 116 : 150) * u;
  const cw = (UW - g * (cols - 1)) / cols, chh = (gh - g * (nr - 1)) / nr; let hov = null;
  Sel.b = [L, T, R, B];
  if (Sel.x < L || Sel.x > R || Sel.y < T || Sel.y > B) { const i = Math.max(0, ids.indexOf(c.p1)); Sel.x = L + (i % cols) * (cw + g) + cw * 0.5; Sel.y = gy + Math.floor(i / cols) * (chh + g) + chh * 0.55; }
  if (Sel2.x < L || Sel2.x > R || Sel2.y < T || Sel2.y > B) { const i = Math.max(0, ids.indexOf(c.p2)); Sel2.x = L + (i % cols) * (cw + g) + cw * 0.5; Sel2.y = gy + Math.floor(i / cols) * (chh + g) + chh * 0.55; }
  ids.forEach((id, i) => {
    const x = L + (i % cols) * (cw + g), y = gy + Math.floor(i / cols) * (chh + g), h = hot(x, y, cw, chh), ch = id === 'random' ? null : CHARS[id], is = [c.p1 === id, c.p2 === id], nh = 12 * u;
    if (h) hov = id;
    ctx.save(); rr(ctx, x, y, cw, chh, 7 * u);
    const gr = ctx.createLinearGradient(0, y, 0, y + chh); gr.addColorStop(0, ch ? ch.look.main : '#64748b'); gr.addColorStop(1, '#141432');
    ctx.fillStyle = gr; ctx.fill(); ctx.fillStyle = h ? 'rgba(12,12,34,0.08)' : 'rgba(12,12,34,0.4)'; ctx.fill(); ctx.clip();
    if (ch) drawThumb(id, x, y + 1, cw, chh - 9 * u); else skewText(ctx, '?', x + cw / 2, y + (chh - nh) * 0.52, chh * 0.56, '#ffffff', 'rgba(0,0,0,0.35)');
    ctx.fillStyle = 'rgba(8,8,24,0.82)'; ctx.fillRect(x, y + chh - nh, cw, nh);
    fitText(ch ? ch.name.toUpperCase() : 'ALÉATOIRE', x + cw / 2, y + chh - nh / 2 + 0.5, 8.2 * u, cw - 6, '#ffffff', 'center', 800);
    ctx.restore();
    rr(ctx, x, y, cw, chh, 7 * u); ctx.lineWidth = (h ? 2.6 : 2) * u;
    if (h) { ctx.strokeStyle = YEL; ctx.stroke(); } else if (is[0] || is[1]) { ctx.strokeStyle = SLOT_COLORS[is[0] ? 0 : 1]; ctx.stroke(); }
    is.forEach((on, k) => {                                                                                              // pastilles : qui a pris ce combattant
      if (!on) return; const tw = (tags[k].length * 5.4 + 8) * u, tx = k ? x + cw - tw - 2 * u : x + 2 * u;
      ctx.fillStyle = SLOT_COLORS[k]; rr(ctx, tx, y + 2 * u, tw, 11 * u, 5 * u); ctx.fill(); text(tags[k], tx + tw / 2, y + 7.9 * u, 7.6 * u, '#0b0b1c', 'center', 900);
    });
    region(x, y, cw, chh, p => selPick(p.slot !== undefined ? p.slot : p.alt ? 1 - Sel.slot : Sel.slot, id));
  });
  // --- fiche du combattant survolé (ou de celui du joueur qui choisit)
  const iy = gy + gh + 3 * u, ih = 31 * u, iid = hov || (Sel.slot ? c.p2 : c.p1), ich = iid === 'random' ? null : CHARS[iid];
  ctx.fillStyle = 'rgba(8,8,24,0.45)'; rr(ctx, L, iy, UW, ih, 6 * u); ctx.fill();
  ctx.font = font(10 * u, 900); const nm = ich ? ich.name.toUpperCase() : 'ALÉATOIRE', nw = ctx.measureText(nm).width;
  text(nm, L + 8 * u, iy + 7.5 * u, 10 * u, YEL, 'left', 900);
  { const t1 = ich ? ich.title + (ich.trait ? ' · ' + ich.trait : '') + (ich.perso ? ' — ' + ich.perso.bio : '') : 'Tiré au sort', mw1 = UW - nw - 24 * u;
    ctx.font = font(8.6 * u, 600); const px1 = clamp(8.6 * u * mw1 / ctx.measureText(t1).width, 7 * u, 8.6 * u);                                 // un peu trop longue : on resserre le corps avant de couper
    text(wrapLines(t1, px1, mw1, 1, 600)[0], L + 14 * u + nw, iy + 7.5 * u, px1, 'rgba(255,255,255,0.8)', 'left', 600); }
  { const dt = ich ? ich.desc : 'Un combattant tiré au sort : tout de suite pour toi, au début du combat pour ton adversaire.';
    let dl = wrapLines(dt, 8.3 * u, UW - 16 * u, 99); const many = dl.length > 2; if (many) dl = wrapLines(dt, 8.3 * u, UW - 34 * u, 99);          // trop longue pour deux lignes : elle se lit en plusieurs pages, qui tournent toutes seules
    if (Sel.descId !== iid) { Sel.descId = iid; Sel.descT = App.tick; }
    const pages = Math.ceil(dl.length / 2), el = App.tick - Sel.descT, pg = Math.floor(el / 330) % pages, ph = el % 330, al = pages > 1 ? clamp(Math.min(ph / 14, (330 - ph) / 14), 0, 1) : 1;
    dl.slice(pg * 2, pg * 2 + 2).forEach((ln, k) => text(ln, L + 8 * u, iy + (17.8 + k * 9.2) * u, 8.3 * u, `rgba(255,255,255,${(0.72 * al).toFixed(2)})`, 'left', 500));
    if (pages > 1) for (let k = 0; k < pages; k++) { ctx.fillStyle = k === pg ? YEL : 'rgba(255,255,255,0.3)'; ctx.beginPath(); ctx.arc(L + UW - (8 + (pages - 1 - k) * 6.5) * u, iy + 27 * u, 1.9 * u, 0, TAU); ctx.fill(); } }
  // --- bas de l'écran : les deux joueurs de part et d'autre, les règles au milieu
  const py = iy + ih + g, ph = B - py, pw = clamp(UW * 0.29, 150 * u, 260 * u), mx = L + pw + g * 1.5, mw = UW - 2 * (pw + g * 1.5), fh = 26 * u;
  const field = (k, x, y, w, h, label) => {
    const row = ROW[k], hl = hot(x, y, w / 2, h), hr = hot(x + w / 2, y, w / 2, h);
    ctx.fillStyle = hl || hr ? 'rgba(255,255,255,0.2)' : 'rgba(255,255,255,0.09)'; rr(ctx, x, y, w, h, 6 * u); ctx.fill();
    text(label, x + w / 2, y + h * 0.27, 7.4 * u, 'rgba(255,255,255,0.55)', 'center', 600);
    fitText(row.fmt(c[k]), x + w / 2, y + h * 0.67, 10.5 * u, w - 34 * u, '#ffffff', 'center', 800);
    text('◀', x + 10 * u, y + h / 2, 10 * u, hl ? YEL : 'rgba(255,255,255,0.5)', 'center'); text('▶', x + w - 10 * u, y + h / 2, 10 * u, hr ? YEL : 'rgba(255,255,255,0.5)', 'center');
    region(x, y, w / 2, h, p => { if (!p.alt) cycle(row, -1); }); region(x + w / 2, y, w / 2, h, p => { if (!p.alt) cycle(row, 1); });
  };
  const button = (label, x, y, w, h, fn, big) => {
    const ht = hot(x, y, w, h);
    ctx.fillStyle = big ? (ht ? '#fb4a6e' : '#e11d48') : ht ? 'rgba(255,255,255,0.22)' : 'rgba(255,255,255,0.09)'; rr(ctx, x, y, w, h, 7 * u); ctx.fill();
    if (ht) { ctx.strokeStyle = YEL; ctx.lineWidth = 2 * u; ctx.stroke(); }
    fitText(label, x + w / 2, y + h / 2 + 0.5, (big ? 14 : 9.5) * u, w - 10 * u, '#ffffff', 'center', 900);
    region(x, y, w, h, p => { if (!p.alt) fn(); });
  };
  [0, 1].forEach(i => {
    const x = i ? R - pw : L, id = i ? c.p2 : c.p1, ch = id === 'random' ? null : CHARS[id], act = dual || Sel.slot === i, col = SLOT_COLORS[i], pz = pw * 0.42, zx = i ? x + pw - pz : x;   // portrait côté extérieur, face à l'autre
    ctx.fillStyle = act ? 'rgba(255,255,255,0.12)' : 'rgba(255,255,255,0.06)'; rr(ctx, x, py, pw, ph, 10 * u); ctx.fill();
    ctx.save(); rr(ctx, x, py, pw, ph, 10 * u); ctx.clip(); ctx.fillStyle = col; ctx.fillRect(x, py, pw, 4 * u);
    ctx.beginPath(); ctx.rect(zx, py + 4 * u, pz, ph); ctx.clip();
    if (ch) drawPortrait(ctx, ch, i ? (id === c.p1 && c.skin2 === c.skin1 ? (c.skin2 + 1) % 4 : c.skin2) : c.skin1, zx + pz * 0.5, py + ph - 20 * u, Math.min(ph * 0.6, pz * 1.15) * ch.h / 100, i ? -1 : 1);
    else skewText(ctx, '?', zx + pz / 2, py + ph * 0.5, ph * 0.45, 'rgba(255,255,255,0.85)', 'rgba(0,0,0,0.4)');
    ctx.restore();
    if (act) { rr(ctx, x, py, pw, ph, 10 * u); ctx.strokeStyle = col; ctx.lineWidth = 2 * u; ctx.stroke(); }
    const tw = (tags[i].length * 6.4 + 10) * u, tx = i ? x + pw - tw - 6 * u : x + 6 * u; ctx.fillStyle = col; rr(ctx, tx, py + 9 * u, tw, 13 * u, 6 * u); ctx.fill(); text(tags[i], tx + tw / 2, py + 15.8 * u, 9 * u, '#0b0b1c', 'center', 900);
    fitText(act ? 'choisit' : (ptr ? 'clique ici' : 'touche ici'), zx + pz / 2, py + ph - 8 * u, 8 * u, pz - 6 * u, act ? col : 'rgba(255,255,255,0.45)', 'center', act ? 800 : 500);
    region(zx, py, pz, ph, p => { if (!p.alt && p.slot === undefined) { Sel.slot = i; Snd.play('tick'); } });
    const fx = i ? x + 6 * u : x + pz + 2 * u, fw = pw - pz - 8 * u; let fy = py + 9 * u;
    fitText(ch ? ch.name.toUpperCase() : 'ALÉATOIRE', fx + fw / 2, fy + 6 * u, 12.5 * u, fw, '#ffffff', 'center', 900);
    fitText(ch ? ch.title : 'tiré au sort', fx + fw / 2, fy + 18 * u, 8.4 * u, fw, YEL, 'center', 700); fy += 27 * u;
    for (const f of (i ? [['opp', 'Adversaire'], c.opp === 'cpu' && ['level', "Niveau de l'ordi"], c.opp === 'train' && ['dummy', 'Mannequin'], ch && c.opp !== 'net' && ['skin2', 'Tenue']] : [['skin1', 'Tenue'], ['music', 'Musique'], ['sfx', 'Bruitages']])) if (f) { field(f[0], fx, fy, fw, fh, f[1]); fy += fh + g; }
    if (i && c.opp === 'net') netPanel(fx, fy, fw, py + ph - fy - 4 * u, u, button, YEL);
    if (i && c.opp === 'human') {                                                                                    // qui tient quoi : la manette de J2, ou ce qui lui manque
      const np = pads().length, touch = 'ontouchstart' in window, okp = np >= 2, t1 = okp ? 'J2 : manette 2' : np === 1 ? (touch ? 'J2 n’a pas de manette' : 'J2 : clavier') : touch ? 'Aucune manette' : 'J1 : clavier';
      fitText(t1, fx + fw / 2, fy + 7 * u, 8.4 * u, fw, okp || !touch ? '#86efac' : '#fca5a5', 'center', 700);
      if (!okp && touch && fy + 26 * u < py + ph) ['Branche une 2ᵉ manette', '(Bluetooth) pour J2.'].forEach((t, k) => fitText(t, fx + fw / 2, fy + (17 + k * 9.5) * u, 7.8 * u, fw, 'rgba(255,255,255,0.55)', 'center', 500));
      if (okp && fy + 34 * u < py + ph) { const bw = Math.min(fw, 120 * u), bx = fx + (fw - bw) / 2, by = fy + 14 * u, bh = 17 * u, ht = hot(bx, by, bw, bh); ctx.fillStyle = ht ? 'rgba(255,255,255,0.22)' : 'rgba(255,255,255,0.09)'; rr(ctx, bx, by, bw, bh, 6 * u); ctx.fill(); if (ht) { ctx.strokeStyle = YEL; ctx.lineWidth = 2 * u; ctx.stroke(); }
        fitText('Échanger les manettes', bx + bw / 2, by + bh / 2 + 0.5, 8 * u, bw - 8 * u, '#ffffff', 'center', 800); region(bx, by, bw, bh, p => { if (!p.alt) { App.padSwap = !App.padSwap; Snd.play('ok'); } }); }
    }
    if (!i) (c.opp === 'net' ? (ptr ? ['A : choisir ton combattant', 'Start : prêt'] : ['Touche un portrait de la grille', 'pour choisir ton combattant.']) : dual ? ['Chaque joueur choisit', 'avec sa manette : A.', 'Start : combattre'] : ptr ? ['A : choisir', 'X : choisir pour ' + (c.opp === 'human' ? 'J2' : c.opp === 'train' ? 'la cible' : "l'ordi"), 'L / R : changer de joueur', 'Start : combattre'] : ['Touche un portrait de la grille', 'pour choisir ton combattant.', 'Touche le cadre d\'en face', 'pour choisir l\'adversaire.'])
      .forEach((t, k) => { if (fy + (14 + k * 10) * u < py + ph) fitText(t, fx + fw / 2, fy + (8 + k * 10) * u, 8 * u, fw, 'rgba(255,255,255,0.5)', 'center', 500); });
  });
  // terrain : aperçu, flèches de part et d'autre
  const sh = Math.max(30 * u, ph - fh * 2 - (24 + 34) * u - g * 4), stg = c.stage === 'random' ? null : STAGES[c.stage], hl = hot(mx, py, mw / 2, sh), hr = hot(mx + mw / 2, py, mw / 2, sh);
  if (stg) drawStageMini(stg, mx, py, mw, sh); else { ctx.fillStyle = 'rgba(255,255,255,0.09)'; rr(ctx, mx, py, mw, sh, 10); ctx.fill(); if (sh > 46 * u) skewText(ctx, '?', mx + mw / 2, py + 18 * u + (sh - 18 * u) * 0.52, (sh - 18 * u) * 0.62, 'rgba(255,255,255,0.7)', 'rgba(0,0,0,0.35)'); }   // le « ? » seulement s'il tient sous l'étiquette
  if (hl || hr) { rr(ctx, mx, py, mw, sh, 10); ctx.strokeStyle = YEL; ctx.lineWidth = 2 * u; ctx.stroke(); }
  ctx.fillStyle = 'rgba(8,8,24,0.6)'; rr(ctx, mx + mw * 0.17, py + 3 * u, mw * 0.66, 15 * u, 7 * u); ctx.fill();
  fitText('Terrain : ' + (stg ? stg.name : 'aléatoire'), mx + mw / 2, py + 10.8 * u, 9.5 * u, mw * 0.62, '#ffffff', 'center', 800);
  [[hl, mx + 12 * u, '◀'], [hr, mx + mw - 12 * u, '▶']].forEach(([on, ax, t]) => { ctx.fillStyle = 'rgba(8,8,24,0.6)'; ctx.beginPath(); ctx.arc(ax, py + sh / 2, 9 * u, 0, TAU); ctx.fill(); text(t, ax, py + sh / 2 + 0.5, 10 * u, on ? YEL : '#ffffff', 'center'); });
  region(mx, py, mw / 2, sh, p => { if (!p.alt) cycle(ROW.stage, -1); }); region(mx + mw / 2, py, mw / 2, sh, p => { if (!p.alt) cycle(ROW.stage, 1); });
  let y = py + sh + g; const hw = (mw - g) / 2;
  if (c.opp === 'train') field('dmg0', mx, y, mw, fh, 'Dégâts du mannequin au départ'); else { field('stocks', mx, y, hw, fh, 'Vies'); field('time', mx + hw + g, y, hw, fh, 'Durée'); }
  y += fh + g;
  field('fx', mx, y, hw, fh, 'Graphismes'); field('cadre', mx + hw + g, y, hw, fh, 'Caméra'); y += fh + g;
  button('Régler les commandes', mx, y, hw, 24 * u, () => openControls('setup')); button('Voir les commandes', mx + hw + g, y, hw, 24 * u, () => { App.helpFrom = 'setup'; App.screen = 'help'; Snd.play('tick'); }); y += 24 * u + g;
  if (c.opp === 'net') button(!Net.linked() ? (Net.state === 'waiting' ? 'ON ATTEND L’AUTRE TÉLÉPHONE…' : 'CRÉE OU REJOINS UNE PARTIE →') : !Net.sameVersion() ? 'VERSIONS DIFFÉRENTES' : !Net.ready ? 'PRÊT !' : Net.them && Net.them.ready ? 'C’EST PARTI…' : 'PRÊT — ON ATTEND L’ADVERSAIRE', mx, y, mw, B - y, () => netReady(), true);
  else button(c.opp === 'train' ? 'S’ENTRAÎNER !' : 'COMBATTRE !', mx, y, mw, B - y, () => startFight(), true);
  if (App.netPad !== null && App.netPad !== undefined) netKeypad(u, hot, YEL);
  if (ptr && dual) { drawHand(Sel2.x, Sel2.y, u, SLOT_COLORS[1], tags[1]); drawHand(Sel.x, Sel.y, u, SLOT_COLORS[0], tags[0]); }
  else if (ptr) drawHand(Sel.x, Sel.y, u, SLOT_COLORS[Sel.slot], tags[Sel.slot]);
}
// Cadre de l'adversaire, à deux téléphones : créer une partie (un code à 4 chiffres s'affiche) ou en rejoindre une, puis l'état de la liaison.
function netPanel(x, y, w, h, u, button, YEL) {
  const st = Net.state, mid = x + w / 2, bh = 21 * u, line = (t, yy, px, col, wt) => fitText(t, mid, yy, px * u, w, col || '#ffffff', 'center', wt || 700);
  if (!Net.avail()) { line('Indisponible sur ce navigateur', y + 12 * u, 8.4, '#fca5a5'); return; }
  if (st === 'off' || st === 'lost') {
    if (Net.note) line(Net.note, y + 8 * u, 7.8, '#fca5a5', 600); else line('Chacun joue sur son téléphone.', y + 8 * u, 7.8, 'rgba(255,255,255,0.6)', 500);
    if (App.netHint && App.tick - App.netHint < 120) line('Relie d’abord les deux téléphones.', y + 18 * u, 7.8, YEL, 700);
    button('Créer une partie', x, y + 26 * u, w, bh, () => { Net.host(); Snd.play('ok'); });
    button('Rejoindre avec un code', x, y + 26 * u + bh + 4 * u, w, bh, () => { App.netPad = ''; Snd.play('ok'); });
  } else if (st === 'linked') {
    const t = Net.them, okv = Net.sameVersion();
    line('● Relié · partie ' + Net.code, y + 8 * u, 8.4, '#86efac');
    if (!okv) line('Versions différentes : relancez le jeu des deux côtés.', y + 20 * u, 7.6, '#fca5a5', 600);
    else line(!t ? '…' : t.ready ? 'Adversaire : PRÊT' : 'Adversaire : choisit…', y + 20 * u, 8.6, t && t.ready ? YEL : 'rgba(255,255,255,0.7)', 800);
    line(Net.role === 'host' ? 'Tu choisis terrain, vies et durée.' : 'L’hôte choisit terrain, vies et durée.', y + 31 * u, 7.4, 'rgba(255,255,255,0.5)', 500);
    if (y + 38 * u + bh <= y + h) button('Quitter la partie', x, y + 38 * u, w, bh, () => { Net.close(); Snd.play('back'); });
  } else {
    if (st === 'waiting') { line('Code de la partie', y + 7 * u, 7.8, 'rgba(255,255,255,0.6)', 500); line(Net.code.split('').join(' '), y + 23 * u, 21, YEL, 900); line('À saisir sur l’autre téléphone', y + 39 * u, 7.6, 'rgba(255,255,255,0.6)', 500); }
    else line(st === 'joining' ? 'Recherche de la partie ' + Net.code + '…' : 'Connexion…', y + 20 * u, 8.6, '#ffffff', 700);
    if (y + 47 * u + bh <= y + h) button('Annuler', x, y + 47 * u, w, bh, () => { Net.close(); Snd.play('back'); });
  }
}
// Saisie du code : un pavé de chiffres par-dessus l'écran (doigt, souris ou curseur de la manette).
function netKeypad(u, hot, YEL) {
  const V = View, W = V.W, H = V.H, kw = 46 * u, kh = 30 * u, g = 5 * u, pw = kw * 3 + g * 2 + 28 * u, ph = kh * 5 + g * 4 + 72 * u, px = (W - pw) / 2, py = Math.max(V.inset.t + 4, (H - ph) / 2), code = App.netPad || '';
  dim(0.72); region(0, 0, W, H, () => {});                                      // le reste de l'écran ne répond plus
  ctx.fillStyle = '#1b1c3a'; rr(ctx, px, py, pw, ph, 12 * u); ctx.fill(); ctx.strokeStyle = 'rgba(255,255,255,0.18)'; ctx.lineWidth = 1.5 * u; ctx.stroke();
  text('Code de la partie', W / 2, py + 14 * u, 10 * u, '#ffffff', 'center', 800);
  for (let i = 0; i < 4; i++) { const sx = W / 2 + (i - 1.5) * 30 * u; ctx.fillStyle = 'rgba(255,255,255,0.1)'; rr(ctx, sx - 12 * u, py + 26 * u, 24 * u, 28 * u, 6 * u); ctx.fill(); if (code[i]) text(code[i], sx, py + 40.5 * u, 19 * u, YEL, 'center', 900); }
  const key = (label, x, y, w, fn, on) => { const ht = hot(x, y, w, kh); ctx.fillStyle = on ? (ht ? '#fb4a6e' : '#e11d48') : ht ? 'rgba(255,255,255,0.26)' : 'rgba(255,255,255,0.11)'; rr(ctx, x, y, w, kh, 7 * u); ctx.fill(); if (ht) { ctx.strokeStyle = YEL; ctx.lineWidth = 2 * u; ctx.stroke(); }
    fitText(label, x + w / 2, y + kh / 2 + 0.5, 13 * u, w - 6 * u, '#ffffff', 'center', 900); region(x, y, w, kh, p => { if (!p.alt) fn(); }); };
  const kx = px + 14 * u, ky = py + 62 * u, full = code.length === 4;
  const go = () => { if (App.netPad.length === 4) { Net.join(App.netPad); App.netPad = null; Snd.play('ok'); } else Snd.play('back'); };
  ['1', '2', '3', '4', '5', '6', '7', '8', '9', '⌫', '0', 'OK'].forEach((k, i) => key(k, kx + (i % 3) * (kw + g), ky + Math.floor(i / 3) * (kh + g), kw,
    k === '⌫' ? () => { App.netPad = App.netPad.slice(0, -1); Snd.play('tick'); } : k === 'OK' ? go : () => { if (App.netPad.length < 4) { App.netPad += k; Snd.play('tick'); } }, k === 'OK' && full));
  const cw = 90 * u; key('Annuler', W / 2 - cw / 2, ky + 4 * (kh + g) - 1 * u, cw, () => { App.netPad = null; Snd.play('back'); });
}
const HELP = [
  ['Stick gauche', 'Marcher (doucement) · coup sec : dash puis course · en l’air, coup sec bas : chute rapide · au sol, les persos se poussent'],
  ['Attaque', 'Jab · + direction : coup incliné · en courant : attaque en course · en l’air : aérienne'],
  ['Saut + Attaque', 'Ensemble : petit saut + attaque aérienne immédiate, dans la direction du stick'],
  ['Saut', 'Bref : petit saut · maintenu : grand saut · re-saut en l’air · mur : saut mural (Vif, Braise) · sur la tête adverse : rebond'],
  ['Stick droit', 'Au sol : coup puissant (maintenir pour charger), ou coup normal incliné selon le réglage · en l’air : aérienne dans la direction'],
  ['Spécial', 'Neutre, côté, bas, et HAUT pour remonter · propres à chaque perso (voir sa fiche) · certains se chargent ou s’enchaînent'],
  ['Bouclier', '+ côté : roulade · + bas : esquive · en l’air : esquive · relâché au bon moment : parade'],
  ['Saisie', 'Attrape (traverse le bouclier) · Attaque : coup · direction : projection · attrapé ? martèle les boutons pour te libérer'],
  ['Réception', 'Projeté ? Bouclier juste avant le sol, un mur ou un plafond pour te rattraper (+ côté : en roulant)'],
  ['Rebord', 'Vers le terrain : remonter · Saut · Attaque · Bouclier : roulade · bas / arrière : lâcher · sous le terrain, on glisse vers le rebord'],
  ['Croix directionnelle', 'Provocation · Égalité à la fin du temps ou double KO : mort subite à 300 %'],
  ['Réglages', 'Boutons modifiables dans « Régler les commandes » (préparation ou pause) · planté dans le sol ? martèle les boutons'],
];
function drawHelp() {
  const V = View, W = V.W, H = V.H;
  if (App.helpFrom === 'fight') { drawWorld(ctx, App.game); dim(0.82); } else menuBg();
  const L = V.inset.l + 22, top = V.inset.t + 12;
  skewText(ctx, 'COMMANDES', L + 80, top + 14, Math.max(16, H * 0.055), '#ffffff', '#e11d48', 5);
  const nm = k => (App.cfg.map[k] || []).filter(b => b >= 0).map(b => (BTN_NAMES[b] || 'Bouton ' + b).split(' ')[0]).join(' / ') || '—';
  const y0 = top + 38, rh = Math.min(34, (H - y0 - V.inset.b - 40) / HELP.length), fs = clamp(rh * 0.4, 9.5, 14);
  HELP.forEach((r, i) => {
    const y = y0 + i * rh + rh / 2;
    let k = r[0]; const mk = { 'Attaque': 'attack', 'Spécial': 'special', 'Saut': 'jump', 'Bouclier': 'shield', 'Saisie': 'grab' }[k]; if (mk) k += ' : ' + nm(mk);
    text(k, L, y, fs, '#ffd23f', 'left', 800);
    text(r[1], L + Math.min(W * 0.2, 200), y, fs * 0.95, 'rgba(255,255,255,0.9)', 'left', 500);
  });
  text('Clavier (test) : flèches · J attaque · K spécial · Espace / I saut · L bouclier · U saisie · O / M coup puissant · P pause', L, H - V.inset.b - 26, 9.5, 'rgba(255,255,255,0.45)', 'left', 500);
  text('Appuie sur un bouton pour revenir', W / 2, H - V.inset.b - 10, 11, 'rgba(255,255,255,0.7)', 'center', 700);
}

function drawTouchControls() {
  const lay = touchLayout(), held = touchRaw();
  ctx.save();
  for (const k in lay) {
    const b = lay[k];
    ctx.globalAlpha = held[k] ? 0.6 : 0.28; ctx.fillStyle = '#ffffff'; ctx.beginPath(); ctx.arc(b.x, b.y, b.r, 0, TAU); ctx.fill();
    ctx.globalAlpha = 0.8; ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 2; ctx.stroke();
    text(b.label, b.x, b.y + 1, b.r * 0.8, '#10131f', 'center', 900);
  }
  for (const t of Touch.map.values()) {
    if (t.role !== 'stick') continue;
    ctx.globalAlpha = 0.22; ctx.fillStyle = '#ffffff'; ctx.beginPath(); ctx.arc(t.sx, t.sy, 56, 0, TAU); ctx.fill();
    let dx = t.x - t.sx, dy = t.y - t.sy; const m = Math.hypot(dx, dy); if (m > 52) { dx *= 52 / m; dy *= 52 / m; }
    ctx.globalAlpha = 0.6; ctx.beginPath(); ctx.arc(t.sx + dx, t.sy + dy, 26, 0, TAU); ctx.fill();
  }
  ctx.globalAlpha = 0.5; const px = View.W - View.inset.r - 34, py = View.inset.t + 22;
  ctx.fillStyle = '#ffffff'; rr(ctx, px - 16, py - 14, 32, 28, 6); ctx.fill(); text('II', px, py + 1, 14, '#10131f', 'center', 900);
  ctx.restore();
  region(px - 26, py - 24, 52, 48, () => { if (!App.game.over && App.game.intro <= 0) { App.paused = true; App.pauseSel = 0; } });
}

function drawPause() {
  const V = View, W = V.W, H = V.H, tr = App.game && App.game.training;
  dim(0.8);
  skewText(ctx, tr ? 'ENTRAÎNEMENT' : 'PAUSE', W / 2, H * 0.13, H * 0.11, '#ffffff', '#e11d48');
  const opts = pauseOpts(), n = opts.length, y0 = H * 0.24, gap = 5, bh = Math.min(40, (H * 0.97 - y0) / n - gap), bw = Math.min(360, W * 0.6);
  ctx.fillStyle = 'rgba(10,10,26,0.9)'; rr(ctx, W / 2 - bw / 2 - 10, y0 - 10, bw + 20, n * (bh + gap) - gap + 20, 16); ctx.fill();      // panneau : l'affichage du combat ne transparaît plus sous les choix
  ctx.strokeStyle = 'rgba(255,255,255,0.14)'; ctx.lineWidth = 1.5; ctx.stroke();
  opts.forEach((o, i) => {
    const x = W / 2 - bw / 2, y = y0 + i * (bh + gap), sel = i === App.pauseSel;
    ctx.fillStyle = sel ? '#e11d48' : 'rgba(255,255,255,0.1)'; rr(ctx, x, y, bw, bh, 10); ctx.fill();
    if (sel) { ctx.strokeStyle = '#ffd23f'; ctx.lineWidth = 2; ctx.stroke(); }
    fitText(o.t, W / 2, y + bh / 2, bh * 0.44, bw - (o.row ? 64 : 20), '#ffffff', 'center', 800);
    if (o.row) { text('◀', x + 16, y + bh / 2, bh * 0.4, sel ? '#ffd23f' : 'rgba(255,255,255,0.55)', 'center'); text('▶', x + bw - 16, y + bh / 2, bh * 0.4, sel ? '#ffd23f' : 'rgba(255,255,255,0.55)', 'center'); }
    region(x, y, bw, bh, p => { App.pauseSel = i; pauseAction(i, o.row && p.x < x + bw * 0.3 ? -1 : 1); });
  });
}
// Par-dessus le combat : bandes du ralenti, titre du morceau, compteur d'entraînement.
function drawFightExtras() {
  const V = View, W = V.W, H = V.H, u = clamp(H / 390, 0.8, 1.6);
  if (Net.sess && Net.sess.stall > 40 && !App.paused) {                      // deux téléphones : l'autre ne répond pas encore
    const t = Net.theirPause ? 'L’adversaire a mis en pause' : 'En attente de l’adversaire…'; ctx.font = font(13 * u, 800); const tw = ctx.measureText(t).width + 28 * u;
    ctx.fillStyle = 'rgba(8,8,24,0.72)'; rr(ctx, W / 2 - tw / 2, H * 0.3 - 15 * u, tw, 30 * u, 9 * u); ctx.fill(); text(t, W / 2, H * 0.3, 13 * u, '#ffffff', 'center', 800);
  }
  if (App.slowT > 0) {                                                       // ralenti : les bords de l'image s'assombrissent
    const k = Math.min(1, App.slowT / 10, (App.slowN - App.slowT) / 6), gr = ctx.createRadialGradient(W / 2, H / 2, H * 0.28, W / 2, H / 2, Math.hypot(W, H) * 0.56);
    gr.addColorStop(0, 'rgba(5,5,12,0)'); gr.addColorStop(1, `rgba(5,5,12,${0.78 * k})`); ctx.fillStyle = gr; ctx.fillRect(0, 0, W, H);
  }
  if (App.trackT > 0 && App.track && App.cfg.music > 0 && Snd.ac && Snd.ac.state === 'running' && !App.paused) {
    const a = Math.min(1, App.trackT / 40, (300 - App.trackT) / 20), t = '♪  ' + TRACKS[App.track].name; ctx.save(); ctx.globalAlpha = Math.max(0, a);
    ctx.font = font(10.5 * u, 700); const tw = ctx.measureText(t).width + 18 * u, x = V.inset.l + 10 * u, y = V.inset.t + 8 * u;
    ctx.fillStyle = 'rgba(8,8,24,0.62)'; rr(ctx, x, y, tw, 19 * u, 9 * u); ctx.fill(); text(t, x + 9 * u, y + 10 * u, 10.5 * u, '#ffffff', 'left', 700); ctx.restore();
  }
  if (App.train && !App.paused) {
    const T = App.train, cy = V.inset.t + 16 * u;
    ctx.fillStyle = 'rgba(8,8,24,0.55)'; rr(ctx, W / 2 - 62 * u, cy - 9 * u, 124 * u, 18 * u, 9 * u); ctx.fill(); text('ENTRAÎNEMENT', W / 2, cy + 0.5, 10 * u, '#ffd23f', 'center', 900);
    if (T.show > 0) { const a = Math.min(1, T.show / 30); ctx.save(); ctx.globalAlpha = a;
      skewText(ctx, T.n > 1 ? T.n + ' COUPS' : 'TOUCHÉ', W / 2, cy + 30 * u, 19 * u, T.live ? '#ffffff' : 'rgba(255,255,255,0.75)', T.n > 1 ? '#e11d48' : 'rgba(0,0,0,0.5)');
      text((T.n > 1 ? 'enchaînement : ' : 'coup : ') + T.dmg.toFixed(1) + ' %' + (T.n > 1 ? '  ·  dernier coup : ' + T.last.toFixed(1) + ' %' : ''), W / 2, cy + 48 * u, 9.5 * u, '#ffffff', 'center', 700); ctx.restore(); }
  }
}

function drawResults() {
  const V = View, W = V.W, H = V.H, g = App.game;
  menuBg();
  const w = g.winner >= 0 ? g.fighters[g.winner] : null;
  if (w) {
    const col = SLOT_COLORS[w.id % 4];
    ctx.save(); ctx.globalAlpha = 0.25; ctx.fillStyle = col; ctx.beginPath(); ctx.arc(W * 0.24, H * 0.56, H * 0.42, 0, TAU); ctx.fill(); ctx.restore();
    drawPortrait(ctx, w.ch, w.alt, W * 0.24, H * 0.86, H * 0.56 * w.ch.h / 100);
    skewText(ctx, 'VICTOIRE', W * 0.64, V.inset.t + H * 0.13, H * 0.13, '#ffd23f', 'rgba(0,0,0,0.7)');
    skewText(ctx, (View.tags ? View.tags[w.id] : w.kind === 'cpu' ? 'ORDI' : 'J' + (w.id + 1)) + ' · ' + w.ch.name.toUpperCase(), W * 0.64, V.inset.t + H * 0.27, H * 0.075, col, 'rgba(0,0,0,0.7)', 5);
    if (w.ch.perso) { ctx.save(); ctx.font = font(H * 0.036, 700); const q = '« ' + w.ch.perso.win + ' »', qw = ctx.measureText(q).width + 24, qx = W * 0.24, qy = H * 0.2; ctx.fillStyle = '#ffffff'; ctx.strokeStyle = '#10121a'; ctx.lineWidth = 3; rr(ctx, Math.max(8, qx - qw / 2), qy - H * 0.035, qw, H * 0.07, 12); ctx.stroke(); ctx.fill(); ctx.fillStyle = '#10121a'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(q, Math.max(8 + qw / 2, qx), qy); ctx.restore(); }
  } else skewText(ctx, 'ÉGALITÉ', W * 0.5, V.inset.t + H * 0.16, H * 0.14, '#ffffff', 'rgba(0,0,0,0.7)');
  const tx = W * 0.44, tw = Math.min(W * 0.5, 380), ty = V.inset.t + H * 0.38, rh = Math.min(30, H * 0.085);
  const cols = ['', 'KO', 'Chutes', 'Dégâts', '% final'];
  cols.forEach((c, i) => text(c, tx + tw * (i === 0 ? 0 : 0.36 + (i - 1) * 0.2), ty, rh * 0.38, 'rgba(255,255,255,0.6)', i ? 'center' : 'left', 700));
  g.fighters.forEach((f, i) => {
    const y = ty + (i + 1) * rh;
    ctx.fillStyle = 'rgba(255,255,255,0.07)'; rr(ctx, tx - 8, y - rh * 0.42, tw + 16, rh * 0.84, 6); ctx.fill();
    text((View.tags ? View.tags[i] + ' ' : f.kind === 'cpu' ? 'ORDI ' : 'J' + (i + 1) + ' ') + f.ch.name, tx, y, rh * 0.44, SLOT_COLORS[i % 4], 'left', 900);
    [f.kos, f.falls, Math.round(f.dealt) + '%', f.stocks > 0 ? Math.round(f.pct) + '%' : '—'].forEach((v, k) => text(String(v), tx + tw * (0.36 + k * 0.2), y, rh * 0.46, '#ffffff', 'center', 800));
  });
  const by = H - V.inset.b - Math.min(60, H * 0.17), bw = Math.min(170, W * 0.22), bh = Math.min(42, H * 0.12);
  ['Revanche', 'Changer de réglages'].forEach((o, i) => {
    const x = tx + i * (bw + 12), sel = i === App.resSel;
    ctx.fillStyle = sel ? '#e11d48' : 'rgba(255,255,255,0.1)'; rr(ctx, x, by, bw, bh, 10); ctx.fill();
    if (sel) { ctx.strokeStyle = '#ffd23f'; ctx.lineWidth = 2; ctx.stroke(); }
    text(o, x + bw / 2, by + bh / 2, Math.min(14, bh * 0.36), '#ffffff', 'center', 800);
    region(x, by, bw, bh, () => { if (View.tags) netToLobby(i === 0); else if (i === 0) startFight(); else App.screen = 'setup'; });
  });
}

// Bouton « plein écran », en haut à droite de l'écran titre et de la pause — absent si le navigateur ne le permet pas.
function drawFullBtn() {
  if (!Full.can()) return;
  const V = View, on = Full.on(), bh = clamp(V.H * 0.085, 28, 38), label = on ? 'Quitter le plein écran' : 'Plein écran';
  ctx.font = font(bh * 0.4, 800); const bw = ctx.measureText(label).width + bh * 1.5, x = V.W - V.inset.r - bw - 12, y = V.inset.t + 10, s = bh * 0.2, cx = x + bh * 0.62, cy = y + bh / 2;
  ctx.fillStyle = 'rgba(0,0,0,0.5)'; rr(ctx, x, y, bw, bh, bh / 2); ctx.fill(); ctx.strokeStyle = 'rgba(255,255,255,0.55)'; ctx.lineWidth = 1.5; ctx.stroke();
  ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 2; ctx.lineCap = 'round'; ctx.lineJoin = 'round'; ctx.beginPath();
  for (const [sx, sy] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { const k = on ? 0.45 : 1, q = on ? 1 : 0.45; ctx.moveTo(cx + sx * s * k, cy + sy * s * q); ctx.lineTo(cx + sx * s * (on ? 0.45 : 1), cy + sy * s * (on ? 0.45 : 1)); ctx.lineTo(cx + sx * s * q, cy + sy * s * k); }
  ctx.stroke();
  text(label, x + bh * 1.15, cy + 0.5, bh * 0.4, '#ffffff', 'left', 800);
  Full.btn = { x: x - 6, y: y - 6, w: bw + 12, h: bh + 12 };
}
function render() {
  const V = View;
  App.regions.length = 0; Full.btn = null;
  ctx.setTransform(V.dpr, 0, 0, V.dpr, 0, 0);
  switch (App.screen) {
    case 'title': drawTitle(); drawFullBtn(); break;
    case 'setup': drawSetup(); break;
    case 'help': drawHelp(); break;
    case 'controls': drawControls(); break;
    case 'results': drawResults(); break;
    case 'fight':
      drawWorld(ctx, App.game); drawHUD(ctx, App.game); drawFightExtras();
      if (App.touchMode && !App.paused) drawTouchControls();
      if (App.paused) { drawPause(); drawFullBtn(); }
      break;
  }
}

// ------------------------------------------------ boucle et dimensionnement
// Le jeu reste affiché en paysage : si le téléphone est en portrait (ou y est verrouillé), l'image est tournée d'un quart de tour et couvre tout l'écran.
// Le sens est celui du dernier paysage connu (haut du téléphone à gauche par défaut).
const Side = { v: 1 };
try { if (localStorage.getItem('eclats-cote') === '-1') Side.v = -1; } catch (e) { /* stockage indisponible */ }
// Taille réelle de la page. Sur iPhone, innerWidth / innerHeight arrivent parfois en retard ou trop courts (il restait alors une bande non couverte au bord) :
// on prend la plus grande des mesures, et l'écran entier quand le jeu est lancé depuis l'écran d'accueil.
function viewSize() {
  const d = document.documentElement, b = document.getElementById('safe').getBoundingClientRect();
  let w = Math.max(window.innerWidth || 0, d.clientWidth || 0, b.width || 0), h = Math.max(window.innerHeight || 0, d.clientHeight || 0, b.height || 0);
  if (navigator.standalone === true && screen.width > 0 && screen.height > 0) {
    const a = Math.min(screen.width, screen.height), c = Math.max(screen.width, screen.height);
    if (h >= w) { w = Math.max(w, a); h = Math.max(h, c); } else { w = Math.max(w, c); h = Math.max(h, a); }
  }
  return { w: Math.round(w), h: Math.round(h) };
}
function resize() {
  const V = View, sz = viewSize(), ww = sz.w, wh = sz.h;
  let coarse = false; try { coarse = matchMedia('(pointer: coarse)').matches; } catch (e) { /* inconnu */ }
  const rot = wh > ww && (coarse || !!window.__rotTest);
  if (!rot && coarse) {
    let a = typeof window.orientation === 'number' ? window.orientation : (screen.orientation && typeof screen.orientation.angle === 'number' ? screen.orientation.angle : 0);
    if (a === 270) a = -90;
    if (a === 90 || a === -90) { const v = a === 90 ? 1 : -1; if (v !== Side.v) { Side.v = v; try { localStorage.setItem('eclats-cote', String(v)); } catch (e) { /* stockage indisponible */ } } }
  }
  const w = rot ? wh : ww, h = rot ? ww : wh, st = canvas.style, hs = document.documentElement.style, bs = document.body.style;
  V.rot = rot ? Side.v : 0; V.ww = ww; V.wh = wh;
  V.dpr = Math.min(2, window.devicePixelRatio || 1); V.W = w; V.H = h;
  canvas.width = Math.round(w * V.dpr); canvas.height = Math.round(h * V.dpr);
  if (rot) {                                                                    // tout est posé en pixels, sur l'écran lui-même : rien ne dépend d'une hauteur de page mal annoncée
    hs.height = wh + 'px'; bs.right = 'auto'; bs.bottom = 'auto'; bs.width = ww + 'px'; bs.height = wh + 'px';
    st.position = 'fixed'; st.right = 'auto'; st.bottom = 'auto'; st.left = '0'; st.top = '0'; st.width = w + 'px'; st.height = h + 'px'; st.transformOrigin = '0 0';
    st.transform = Side.v > 0 ? `translate(${ww}px, 0) rotate(90deg)` : `translate(0, ${wh}px) rotate(-90deg)`;
  } else { for (const k of ['position', 'right', 'bottom', 'left', 'top', 'width', 'height', 'transformOrigin', 'transform']) st[k] = ''; hs.height = ''; for (const k of ['right', 'bottom', 'width', 'height']) bs[k] = ''; }
  const cs = getComputedStyle(document.getElementById('safe'));
  const i = { l: parseFloat(cs.paddingLeft) || 0, r: parseFloat(cs.paddingRight) || 0, t: parseFloat(cs.paddingTop) || 0, b: parseFloat(cs.paddingBottom) || 0 };
  V.inset = !rot ? i : Side.v > 0 ? { l: i.t, r: i.b, t: i.r, b: i.l } : { l: i.b, r: i.t, t: i.l, b: i.r };
}
window.addEventListener('resize', resize);
window.addEventListener('orientationchange', () => { setTimeout(resize, 250); setTimeout(resize, 800); });
if (Pad.live) window.addEventListener('gamepadconnected', padSeen);
document.addEventListener('visibilitychange', () => { if (document.hidden && App.screen === 'fight' && App.game && !App.game.over && App.game.intro <= 0) App.paused = true; App.last = 0; });

function loop(ts) {
  View.g3d = App.cfg && App.cfg.fx === 2;
  View.wide = !!App.cfg && App.cfg.cadre === 0;
  requestAnimationFrame(loop);
  if (!App.last) App.last = ts;
  let dt = Math.min(0.1, (ts - App.last) / 1000); App.last = ts;
  // cale le pas sur la fréquence de l'écran pour éviter les saccades (60, 120, 30 Hz…)
  for (const hz of [60, 120, 30, 90, 144]) if (Math.abs(dt - 1 / hz) < 0.0022) { dt = 1 / hz; break; }
  { const sz = viewSize(); if (sz.w !== View.ww || sz.h !== View.wh) resize(); }      // sur iPhone la nouvelle taille arrive parfois après l'événement de rotation, ou sans événement du tout
  App.acc += dt; let n = 0;
  while (App.acc >= 1 / 60 - 1e-5 && n < 4) { tickApp(); App.acc = Math.max(0, App.acc - 1 / 60); n++; }
  if (n === 4) App.acc = 0;
  { const sc = App.screen, inFight = !!App.game && (sc === 'fight' || (sc === 'help' && App.helpFrom === 'fight') || (sc === 'controls' && App.ctrlFrom === 'fight'));
    Snd.level = Snd.LEVELS[App.cfg.sfx]; Snd.voices = !!App.cfg.voice; if (Snd.fx) Snd.fx.gain.value = 0.6 * Snd.level; Snd.panOf = x => (x - View.cam.x) * View.cam.z / (View.W * 0.5);
    Music.set(inFight ? App.track || 'acier' : 'menu'); Music.tick(Snd.ac, Snd.master, Music.LEVELS[App.cfg.music] * (inFight && (App.paused || sc !== 'fight') ? 0.4 : 1)); }
  render();
}
resize();
requestAnimationFrame(loop);
