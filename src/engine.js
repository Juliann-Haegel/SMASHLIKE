'use strict';
// ============================================================
//  ÉCLATS — moteur de simulation (60 images/s, sans dépendance au DOM)
// ============================================================
const K = { LAUNCH: 0.15, DECAY: 0.255, HITSTUN: 0.4, BUF: 9, SHIELD_MAX: 50, DMG1V1: 1.2, TUMBLE: 80, SH_MULT: 0.85, FAST: 16, GROW: 1.22, LEDGE_INV: 30, EDGE_GO: 0.8, LEDGE_MAX: 6, FF: 1.35, FF_ARM: 3, JOSTLE: 2.2, SEP: 2.4 };   // GROW : part de l'éjection qui grandit avec les dégâts (1,4 jusqu'à la v35) · LEDGE_INV : images d'invincibilité en attrapant le rebord (44 jusqu'à la v35)
// Usure : chaque coup déjà placé parmi les 9 derniers perd de sa force ; un coup « frais » gagne 5 %.
const STALE = [0.09, 0.0855, 0.0764, 0.0679, 0.0595, 0.0504, 0.0426, 0.0335, 0.025];
const BTN = ['attack', 'special', 'jump', 'shield', 'grab', 'taunt'];
function blankRaw() {
  return { lx: 0, ly: 0, rx: 0, ry: 0, attack: 0, special: 0, jump: 0, shield: 0, grab: 0, taunt: 0 };
}

// Entrées d'un joueur. Chaque bouton est un masque de bits (un bit par touche physique) :
// appuyer sur une 2e touche de saut pendant que la 1re est tenue compte comme un nouvel appui.
const easeOutQ = k => 1 - (1 - k) * (1 - k);
class Ctl {
  constructor() {
    this.lx = 0; this.ly = 0; this.d = {}; this.buf = {}; this.m = {}; this.pend = {};
    for (const b of BTN) { this.d[b] = false; this.buf[b] = 0; this.m[b] = 0; this.pend[b] = false; }
    this.hx = [0, 0, 0]; this.hy = [0, 0, 0];
    this.fx = 0; this.fxT = 0; this.fy = 0; this.fyT = 0;
    this.cs = null; this.csT = 0; this.cHeld = false;
    this.techT = 0; this.techLock = 0; this.mash = 0;
  }
  update(r) {
    if (this.techT > 0) this.techT--;
    if (this.techLock > 0) this.techLock--;
    this.mash = 0;
    for (const b of BTN) {
      const v = r[b], n = v === true ? 1 : (v | 0);
      if (n & ~this.m[b]) {
        this.mash++;
        this.buf[b] = K.BUF; this.pend[b] = true;
        if (b === 'shield' && this.techLock <= 0) { this.techT = 11; this.techLock = 40; }
      } else if (this.buf[b] > 1 || (this.buf[b] === 1 && !(n && this.pend[b]))) this.buf[b]--;   // bouton maintenu : l'appui reste en mémoire
      if (!n) this.pend[b] = false;
      this.m[b] = n; this.d[b] = n !== 0;
    }
    const px = this.lx, py = this.ly;
    this.lx = r.lx; this.ly = r.ly;
    // coup sec : le stick atteint le bord alors qu'il était au centre (ou de l'autre côté) 3 images plus tôt
    const sx = sgn(r.lx), sy = sgn(r.ly);
    if (Math.abs(r.lx) >= 0.8 && px * sx < 0.8 && Math.min(this.hx[0] * sx, this.hx[1] * sx, this.hx[2] * sx) < 0.4) { this.fx = sx; this.fxT = K.BUF; }
    else if (this.fxT > 0) this.fxT--;
    if (this.fxT === K.BUF || this.fyT === K.BUF) this.mash++;
    if (Math.abs(r.ly) >= 0.8 && py * sy < 0.8 && Math.min(this.hy[0] * sy, this.hy[1] * sy, this.hy[2] * sy) < 0.4) { this.fy = sy; this.fyT = K.BUF; }
    else if (this.fyT > 0) this.fyT--;
    this.hx.push(r.lx); this.hx.shift(); this.hy.push(r.ly); this.hy.shift();
    if (this.csT > 0) this.csT--;
    const cm = Math.hypot(r.rx, r.ry);
    if (cm > 0.6) {
      const d = Math.abs(r.rx) > Math.abs(r.ry) ? (r.rx > 0 ? 'r' : 'l') : (r.ry < 0 ? 'u' : 'd');
      if (!this.cHeld) { this.cs = d; this.csT = K.BUF; }
      this.cHeld = true;
    } else if (cm < 0.4) this.cHeld = false;
  }
  use(b) { if (this.buf[b] > 0) { this.buf[b] = 0; this.pend[b] = false; return true; } return false; }
  useC() { if (this.csT > 0) { this.csT = 0; return this.cs; } return null; }
  any() { return BTN.some(b => this.d[b]) || Math.abs(this.lx) > 0.5 || Math.abs(this.ly) > 0.5; }
}

// Incline la course d'un projectile de `a` radians vers le haut (du côté où il part).
function tiltProj(p, a) { const d = sgn(p.vx) || 1, sp = Math.hypot(p.vx, p.vy), b = Math.atan2(-p.vy, Math.abs(p.vx)) + a; p.vx = d * Math.cos(b) * sp; p.vy = -Math.sin(b) * sp; p.v0 = p.vx; }
function stickDir(c) {
  const ax = Math.abs(c.lx), ay = Math.abs(c.ly);
  if (ay > 0.45 && ay >= ax) return c.ly < 0 ? 'u' : 'd';
  if (ax > 0.4) return 'x';
  return 'n';
}

class Fighter {
  constructor(id, ch, p, stocks) {
    this.id = id; this.ch = ch; this.kind = p.kind; this.level = p.level || 0; this.alt = +p.alt || 0;
    this.ctl = new Ctl();
    this.x = 0; this.y = 0; this.vx = 0; this.vy = 0; this.lvx = 0; this.lvy = 0;
    this.facing = 1; this.grounded = true; this.plat = null;
    this.pct = 0; this.stocks = stocks; this.state = 'ground'; this.t = 0;
    this.gm = 'stand'; this.gmT = 0;
    this.move = null; this.mt = 0; this.hitIds = {}; this.charge = 0; this.chargeBy = 'a'; this.dmgMul = 1;
    this.moveAir = false; this.moveSeq = 0;
    this.jumps = ch.airJumps; this.ff = false; this.hitlag = 0; this.frozen = false; this.stun = 0; this.lag = 0;
    this.sh = false; this.bufAir = null; this.shortHopped = false; this.tumble = false; this.lying = false;
    this.shield = K.SHIELD_MAX; this.invuln = 0; this.intang = false; this.hidden = false; this.armor = false; this.crouch = false;
    this.ledgeSide = 0; this.ledgeCd = 0; this.ledgeUsed = false; this.ledgeGrabs = 0; this.offT = 0; this.ledgeNeutral = false;
    this.dropT = 0; this.used = {}; this.airdodged = false; this.freeDodge = false; this.adAfter = false; this.adDir = false;
    this.grabbed = null; this.grabbedBy = null; this.holdMax = 0; this.pummelCd = 0; this.throwDir = 'f';
    this.rollDir = 1; this.rollFwd = true; this.aimX = 0; this.aimY = -1; this.counterDmg = 0;
    this.flash = 0; this.lastHit = null; this.lastHitT = -9999; this.lastKb = 0;
    this.kos = 0; this.falls = 0; this.dealt = 0;
    this.stale = []; this.staleSeq = -1; this.wallT = 0; this.wallAway = 0; this.wallJumps = 0; this.footCd = 0; this.fxJ = 0;
    this.lj = 0; this.cool = {}; this.hook = null; this.adX = 0; this.adY = 0; this.cloak = 0; this.hex = 0; this.haste = 0; this.mud = 0; this.doom = null; this.loops = 0; this.heat = 0; this.glide = false; this.glideT = 0; this.pullX = 0; this.pullY = 0; this.sdi = 0; this.cmd = null; this.tip = 0; this.store = 0; this.storeUsed = 0; this.carry = false; this.steerP = null; this.steerT = 0; this.mark = null; this.reel = null; this.noBurst = 0;
  }
}

class Game {
  constructor(o) {
    this.stage = STAGES[o.stage];
    this.frame = 0; this.projs = []; this.events = [];
    this.timeLimit = o.time > 0 ? o.time * 3600 : 0; this.timeLeft = this.timeLimit;
    this.intro = 150; this.over = false; this.overT = 0; this.winner = -1; this.tapJump = !!o.tapJump; this.cTilt = !!o.cTilt;
    const m = this.stage.main;
    this.main = { x1: m.x1, x2: m.x2, y: 0, soft: false, vx: 0, depth: m.depth, lip: m.lip, ins: m.ins };
    this.sudden = false; this.banner = 0;
    this.plats = this.stage.plats.map(p => ({ x1: p.x1, x2: p.x2, y: p.y, soft: true, vx: 0, base: p, w: p.x2 - p.x1 }));
    this.surfaces = [this.main, ...this.plats];
    this.fighters = o.players.map((p, i) => {
      const f = new Fighter(i, CHARS[p.char], p, o.stocks);
      f.x = this.stage.spawn[i % 4]; f.y = 0; f.plat = this.main; f.facing = f.x <= 0 ? 1 : -1;
      return f;
    });
  }
  // Dessous du terrain : une coque en biseau, fine au rebord (lip) et profonde au centre (depth).
  under(x) {
    const m = this.main, e = Math.min(x - m.x1, m.x2 - x);
    return m.lip + (m.depth - m.lip) * clamp(e / m.ins, 0, 1);
  }
  ev(type, x, y, a, b) { this.events.push({ type, x, y, a, b, el: type === 'hit' || type === 'shield' ? this.el : undefined }); }

  // ------------------------------------------------ boucle principale
  step(raws) {
    this.frame++;
    for (const p of this.plats) {
      if (p.base.moveRange) {
        const cx = (p.base.x1 + p.base.x2) / 2 + Math.sin(this.frame * p.base.moveSpeed) * p.base.moveRange;
        const nx1 = cx - p.w / 2; p.vx = nx1 - p.x1; p.x1 = nx1; p.x2 = nx1 + p.w;
      }
    }
    if (this.intro > 0) { this.intro--; return; }
    if (this.over) { this.overT++; return; }
    for (const p of this.plats) if (p.fresh > 0) p.fresh--;
    for (const p of this.plats) if (p.temp && --p.temp <= 0) {                  // passerelle éphémère : elle disparaît
      for (const f of this.fighters) if (f.plat === p) { this.unground(f); if (f.state === 'ground' || f.state === 'shield') this.setState(f, 'air'); }
      p.gone = true; this.ev('land', (p.x1 + p.x2) / 2, p.y);
    }
    if (this.plats.some(p => p.gone)) { this.plats = this.plats.filter(p => !p.gone); this.surfaces = [this.main, ...this.plats]; }
    for (const f of this.fighters) { if (f.mark && --f.mark.t <= 0) f.mark = null; if (f.noBurst > 0) f.noBurst--; if (f.noDaze > 0) f.noDaze--; }
    for (const f of this.fighters) f.ctl.update(raws[f.id] || blankRaw());
    for (const f of this.fighters) { f.jx = f.x; f.jSolid = this.solid(f); }
    for (const f of this.fighters) this.stepFighter(f);
    for (const f of this.fighters) this.moveFighter(f);
    // Éjections fortes : la trajectoire est la même mais parcourue deux fois plus vite tant que la vitesse est élevée.
    for (const f of this.fighters) {
      if (f.state === 'hitstun' && !f.frozen && !f.grounded && f.t < f.stun && Math.hypot(f.lvx, f.lvy) > K.FAST) {
        f.t++; f.vy = Math.min(f.ch.fall, f.vy + f.ch.grav); this.moveFighter(f);
      }
    }
    this.jostle();
    for (const f of this.fighters) if (f.state === 'held' && f.grabbedBy) this.placeHeld(f);
    this.stepProjs();
    this.resolveHits();
    this.checkBlast();
    if (this.timeLimit && !this.over) {
      this.timeLeft--;
      if (this.timeLeft <= 0) this.finish(true);
    }
  }

  // ------------------------------------------------ bousculade : au sol, deux combattants ne se traversent pas
  // Solide : debout au sol, en garde, en plein coup sur place… Les roulades, esquives, coups qui déplacent, prises et corps à terre traversent.
  solid(f) {
    if (!f.grounded || !f.plat || f.intang || f.hidden) return false;
    const s = f.state;
    if (s === 'attack') return !(f.move && (f.move.vel || f.move.blink || f.move.low));
    return s === 'ground' || s === 'jumpsquat' || s === 'lag' || s === 'shield' || s === 'shielddrop' || s === 'shieldstun' || s === 'stun' || s === 'taunt' || s === 'rebound' || s === 'buried';
  }
  jostle() {
    const F = this.fighters;
    for (let i = 0; i < F.length; i++) for (let k = i + 1; k < F.length; k++) {
      const a = F[i], b = F[k];
      if (a.plat !== b.plat || !this.solid(a) || !this.solid(b)) continue;
      const p = a.plat, min = (a.ch.w + b.ch.w) * 0.48;
      // Tous deux déjà solides à l'image précédente : le côté de chacun est celui d'avant, on ne se croise pas. Sinon (atterrissage, fin de roulade…) ils s'écartent en douceur.
      const hard = a.jSolid && b.jSolid && Math.abs(a.x - a.jx) < 40 && Math.abs(b.x - b.jx) < 40;
      const side = (hard && sgn(b.jx - a.jx)) || sgn(b.x - a.x) || (a.id < b.id ? 1 : -1);
      const pen = min - (b.x - a.x) * side;
      if (pen <= 0) continue;
      const pen0 = hard ? Math.max(0, min - (b.jx - a.jx) * side) : pen;
      const sep = Math.min(pen0, K.SEP), mot = Math.max(0, pen - pen0), wa = a.ch.weight, wb = b.ch.weight;
      const ma = a.frozen ? 0 : Math.max(0, (a.x - a.jx - p.vx) * side), mb = b.frozen ? 0 : Math.max(0, -(b.x - b.jx - p.vx) * side), mt = ma + mb;
      const ua = mt > 0 ? mot * ma / mt : mot / 2, ub = mot - ua;                                  // ce que chacun a avancé dans l'autre
      const push = (ma > 0 && !b.frozen ? Math.min(ua, K.JOSTLE * wa / wb) : 0) - (mb > 0 && !a.frozen ? Math.min(ub, K.JOSTLE * wb / wa) : 0);   // le plus lourd pousse plus fort
      let ax = a.x + side * (push - ua - sep * wb / (wa + wb)), bx = b.x + side * (push + ub + sep * wa / (wa + wb));
      // Au bord : celui qui est libre de ses mouvements peut être poussé dans le vide ; les autres s'arrêtent au bord, et le pousseur avec eux.
      const AX0 = ax;
      const lim = (f, x) => (f.state === 'ground' ? x : clamp(x, p.x1, p.x2));
      const ca = lim(a, ax), cb = lim(b, bx);
      ax = lim(a, ca + (cb - bx)); bx = lim(b, cb + (ca - AX0));
      a.x = ax; b.x = bx;
      for (const f of [a, b]) if (f.x < p.x1 - 0.01 || f.x > p.x2 + 0.01) {
        this.unground(f); this.setState(f, 'air'); f.jumps = f.ch.airJumps; f.ledgeCd = Math.max(f.ledgeCd, 8); f.offT = 8; f.vx = clamp(f.vx, -f.ch.air, f.ch.air);
      }
    }
  }

  setState(f, s) {
    f.state = s; f.t = 0; f.snare = false;
    if (s !== 'attack') f.move = null;
    f.lying = s === 'down' || s === 'downbound';
    if (s === 'ground') {
      f.used = {}; f.airdodged = false; f.freeDodge = false; f.jumps = f.ch.airJumps; f.ff = false; f.ledgeUsed = false; f.ledgeGrabs = 0;
      f.gm = 'stand'; f.gmT = 0; f.tumble = false; f.shortHopped = false; f.wallJumps = 0; f.glideT = 0;
    }
  }
  unground(f) { f.grounded = false; f.plat = null; }
  // Permutation : le lanceur et sa cible échangent leurs places (le lanceur doit être libre de ses mouvements ou en plein coup).
  swapPlaces(a, v) {
    if (!a || a === v || !['ground', 'air', 'attack', 'helpless', 'land'].includes(a.state)) return;
    // tir paré au bouclier, cible tenue, en pleine saisie ou accrochée à un grappin : pas d'échange
    if (['dead', 'respawn', 'shield', 'shieldstun', 'held', 'holding', 'throw', 'reel'].includes(v.state)) return;
    const ax = a.x, ay = a.y, vx = v.x, vy = v.y;
    this.ev('swap', ax, ay - a.ch.h * 0.5, 0); this.ev('swap', vx, vy - v.ch.h * 0.5, 1);
    a.x = vx; a.y = vy - 2; v.x = ax; v.y = ay - 2; a.vx = 0; a.vy = Math.min(a.vy, 0);
    this.unground(a); this.unground(v);
    if (a.state === 'attack') a.moveAir = true; else if (a.state !== 'air' && a.state !== 'helpless') this.setState(a, 'air');
    // la cible n'a pas forcément été projetée (armure, coup en cours, à terre…) : elle aussi passe en l'air, sinon elle restait posée dans le vide
    if (v.state === 'attack') v.moveAir = true;
    else if (!['hitstun', 'air', 'helpless', 'airdodge', 'bubble'].includes(v.state)) { this.setState(v, 'air'); v.jumps = Math.min(v.jumps, v.ch.airJumps); }
    a.facing = sgn(v.x - a.x) || a.facing;
  }

  spd(f) { return (f.haste > 0 ? 1.35 : 1) * (f.mud > 0 ? 0.45 : 1); }   // vitesse au sol : jeu de jambes, boue
  startMove(f, name, by) {
    const m = f.ch.moves[name];
    f.state = 'attack'; f.t = 0; f.move = m; f.mt = 0; f.hitIds = {}; f.loops = 0; f.charge = 0; f.lying = false;
    f.chargeBy = by || 'a'; f.dmgMul = 1; f.moveAir = !f.grounded; f.moveSeq++; f.tumble = false; f.steerP = null;
  }
  startSpecial(f) {
    const c = f.ctl, d = stickDir(c);
    let name = d === 'u' ? 'uspecial' : d === 'd' ? 'dspecial' : d === 'x' ? 'sspecial' : 'nspecial';
    let m = f.ch.moves[name];
    if (m.detonate) {                      // l'orbe déjà lancé explose à la seconde pression
      const p = this.projs.find(q => q.owner === f.id && q.kind === m.proj.kind && q.life > 0);
      if (p) {
        if (p.t < 8) return false;
        Object.assign(p, m.detonate, { vx: 0, vy: 0, hit: {}, t: 0 });
        if (m.detonate.lift) p.y -= m.detonate.lift;
        this.ev('blast', p.x, p.y, p.r);
        this.startMove(f, 'detonate');
        return true;
      }
    }
    if (m.relaunch) {                      // satellite : déjà en orbite, la seconde pression le tire droit devant
      const p = this.projs.find(q => q.owner === f.id && q.kind === m.proj.kind && q.orbit && q.life > 0);
      if (p) {
        if (p.t < 10) return false;
        if (Math.abs(c.lx) > 0.25) f.facing = sgn(c.lx);
        Object.assign(p, m.relaunch, { orbit: null, vx: m.relaunch.vx * f.facing, vy: 0, v0: m.relaunch.vx * f.facing, pierce: false, hit: null, rehit: 0, t: 0, x: f.x + f.facing * 40, y: f.y - f.ch.h * 0.6 });
        this.ev('shoot', p.x, p.y);
        this.startMove(f, 'fire');
        return true;
      }
    }
    if (m.mark) {                          // repère temporel : posé à la première pression, rejoint à la seconde
      if (f.mark) { this.startMove(f, m.rewind, 's'); return true; }
      f.mark = { x: f.x, y: f.y, t: m.mark, max: m.mark };
    }
    if (m.wind) {
      if (Math.abs(c.lx) > 0.25) f.facing = sgn(c.lx);
      if (f.store >= m.wind.max) { this.punch(f, m.wind.punch); return true; }
    }
    if (m.maxVersion && f.heat >= 100) { name = m.maxVersion; m = f.ch.moves[name]; f.heat = 0; }
    else if (m.minHeat && f.heat < m.minHeat) { name = m.lowVersion; m = f.ch.moves[name]; }
    else if (!f.grounded && m.airVersion) { name = m.airVersion; m = f.ch.moves[name]; }
    else if (f.grounded && m.groundVersion) { name = m.groundVersion; m = f.ch.moves[name]; }   // lancé du sol : une version qui ne décolle pas
    if (m.once && !f.grounded && f.used[m.once]) return false;
    if (m.single && (this.projs.some(q => q.owner === f.id && q.kind === m.proj.kind && q.life > 0) || (m.proj.bubble && this.fighters.some(v => v.state === 'bubble' && v.bubbleBy === f.id)))) { this.ev('fizz', f.x + f.facing * 14, f.y - f.ch.h * 0.6); return false; }   // un seul à la fois : pas de second tant que le premier est là
    if (m.cool) { if (f.cool[name] > 0) { this.ev('fizz', f.x + f.facing * 14, f.y - f.ch.h * 0.6); return false; } f.cool[name] = m.cool; }   // délai avant de pouvoir le relancer
    if (Math.abs(c.lx) > 0.25) f.facing = sgn(c.lx);
    if (m.once) f.used[m.once] = true;
    f.freeDodge = !!m.dodge;
    if (!f.grounded) { if (f.ff && f.vy > f.ch.fall) f.vy = f.ch.fall; f.ff = false; if (c.fy > 0) c.fyT = 0; }   // bas + spécial en l'air : pas de chute rapide
    this.startMove(f, name, 's');
    return true;
  }
  punch(f, name) {
    const m = f.ch.moves[name];
    this.startMove(f, name, 's');
    f.dmgMul = 1 + m.storeMul * f.store / m.storeMax; f.storeUsed = f.store; f.store = 0;
  }
  startJump(f) { f.sh = false; f.bufAir = null; this.setState(f, 'jumpsquat'); }
  airAttack(f, cs) {
    const c = f.ctl; let name;
    if (cs) name = cs === 'u' ? 'uair' : cs === 'd' ? 'dair' : ((cs === 'r' ? 1 : -1) === f.facing ? 'fair' : 'bair');
    else {
      const d = stickDir(c);
      name = d === 'u' ? 'uair' : d === 'd' ? 'dair' : d === 'x' ? (sgn(c.lx) === f.facing ? 'fair' : 'bair') : 'nair';
    }
    this.startMove(f, name);
    if (f.shortHopped) f.dmgMul *= K.SH_MULT;
  }
  endMove(f) {
    const m = f.move;
    if (f.grounded) this.setState(f, 'ground');
    else this.setState(f, m && m.helpless ? 'helpless' : 'air');
  }

  // ------------------------------------------------ logique d'un combattant
  stepFighter(f) {
    const c = f.ctl, ch = f.ch;
    if (f.flash > 0) f.flash--;
    if (f.state === 'dead') { f.t++; if (f.t >= 70 && f.stocks > 0) this.respawn(f); return; }
    if (f.hitlag > 0) {
      // pendant l'arrêt sur image, chaque coup sec du stick décale un peu la victime
      if (f.state === 'hitstun' && f.sdi < 3 && (c.fxT === K.BUF || c.fyT === K.BUF)) {
        f.sdi++;
        if (c.fxT === K.BUF) f.x += c.fx * 6;
        if (c.fyT === K.BUF && !f.grounded) {
          let ny = f.y + c.fy * 6;
          // le décalage ne fait jamais passer à travers un sol : il s'arrête juste au-dessus (c'était la traversée du terrain)
          if (ny > f.y) for (const sf of this.surfaces) if (!sf.soft && f.y <= sf.y + 0.01 && ny > sf.y - 1 && f.x >= sf.x1 - 8 && f.x <= sf.x2 + 8) ny = Math.min(ny, sf.y - 1);
          f.y = ny;
        }
      }
      f.hitlag--; f.frozen = true; return;
    }
    f.frozen = false;
    f.t++;
    if (f.invuln > 0) f.invuln--;
    if (f.ledgeCd > 0) f.ledgeCd--;
    if (f.offT > 0) f.offT--;
    if (f.dropT > 0) f.dropT--;
    if (f.wallT > 0) f.wallT--;
    if (f.footCd > 0) f.footCd--;
    if (f.fxJ > 0) f.fxJ--;
    if (f.state !== 'shield' && f.state !== 'shieldstun' && f.shield < K.SHIELD_MAX) f.shield = Math.min(K.SHIELD_MAX, f.shield + 0.08);
    f.intang = false; f.hidden = false; f.eat = 0; f.armor = false; f.crouch = false; f.glide = false; f.low = false;
    if (f.lj > 0) f.lj--;
    for (const k in f.cool) if (f.cool[k] > 0) f.cool[k]--;
    if (f.haste > 0) f.haste--;                                              // jeu de jambes : il court et saute plus vite
    if (f.mud > 0) f.mud--;                                                  // englué dans une flaque de boue
    if (f.doom) {                                                            // paume différée : la marque éclate à retardement
      if (f.state === 'dead' || f.state === 'respawn') f.doom = null;
      else if (--f.doom.t <= 0) { const b = f.doom.b; this.projs.push(Object.assign({ owner: f.doom.by, x: f.x, y: f.y - ch.h * 0.5, vx: 0, vy: 0, t: 0, g: 0, dir: 'face', grav: 0, stick: false, arm: 0, wind: 0, pierce: true, stuck: null, hit: {}, boom: 0, v0: 0, back: false }, b)); this.ev('blast', f.x, f.y - ch.h * 0.5, b.r); f.doom = null; }
    }
    if (f.cloak > 0) f.cloak--;                                              // camouflage : presque invisible tant qu'il dure
    if (f.hex > 0) { f.hex--; if (f.hex % 40 === 0 && f.state !== 'dead' && f.state !== 'respawn') this.ev('curse', f.x, f.y - ch.h * 0.6, 1); }   // maléfice du crapaud : sauts raccourcis
    if (f.curse > 0) {                                                       // malédiction : un point de dégâts toutes les demi-secondes
      f.curse--;
      if (f.curse % 30 === 0 && f.state !== 'dead' && f.state !== 'respawn') { f.pct += K.DMG1V1; const a = this.fighters[f.curseBy]; if (a) a.dealt += K.DMG1V1; this.ev('curse', f.x, f.y - ch.h * 0.6, 1); }
    }
    if (f.slideT > 0) f.slideT--;
    const tr = ch.traction;

    if (!f.grounded && (f.state === 'ground' || f.state === 'shield' || f.state === 'shieldstun' || f.state === 'shielddrop')) this.setState(f, 'air');   // plus de sol sous les pieds : il tombe
    switch (f.state) {
      case 'ground': this.stepGround(f); break;
      case 'jumpsquat': {
        f.vx = approach(f.vx, 0, tr * 0.15);
        if (c.ly < -0.5 && c.use('special')) { this.startSpecial(f); break; }
        const cs = c.useC(), ct = f.cTilt === undefined ? this.cTilt : f.cTilt;      // stick droit réglé sur les coups normaux : pas de smash haut en sortie de saut
        if (cs === 'u' && !ct) { this.startMove(f, 'usmash', 'c'); break; }
        if (cs) f.bufAir = cs;
        if (c.buf.attack > 0) {
          c.buf.attack = 0;
          if (c.fyT > 0 && c.fy < 0) { c.fyT = 0; this.startMove(f, 'usmash'); break; }
          f.bufAir = f.bufAir || 'a'; f.sh = true;      // saut + attaque = petit saut + attaque aérienne
        }
        if (c.buf.jump > 0) { c.buf.jump = 0; f.sh = true; } // deux touches de saut = petit saut
        if (f.t >= ch.squat) {
          const full = !f.sh && (c.d.jump || ((f.tapJump === undefined ? this.tapJump : f.tapJump) && c.ly < -0.6));
          f.vy = -(full ? ch.jump : ch.shorthop) * (f.hex > 0 ? 0.62 : 1) * (f.mud > 0 ? 0.78 : 1);
          f.vx = clamp(f.vx, -ch.air * 1.25, ch.air * 1.25);
          this.unground(f); this.setState(f, 'air'); f.jumps = ch.airJumps; f.shortHopped = !full;
          this.ev('jump', f.x, f.y);
          if (f.bufAir) { const b = f.bufAir; f.bufAir = null; this.airAttack(f, b === 'a' ? null : b); }
        }
        break;
      }
      case 'air': this.airPhysics(f, 1); this.airActions(f); break;
      case 'helpless': if (this.freeDodge(f)) break; this.airPhysics(f, 0.8); break;
      case 'attack': this.stepAttack(f); break;
      case 'lag': f.vx = approach(f.vx, 0, tr); if (f.t >= f.lag) this.setState(f, 'ground'); break;
      case 'stun': f.vx = approach(f.vx, 0, tr); if (f.snare && c.mash) f.stun -= 4 * c.mash; if (f.t >= f.stun) this.setState(f, 'ground'); break;
      case 'taunt': f.vx = approach(f.vx, 0, tr); if (f.t >= 58) this.setState(f, 'ground'); break;
      case 'bubble':                                                         // pris dans une bulle : il monte lentement, et se débat pour la crever
        f.lvx = f.lvy = 0; f.vx = approach(f.vx, 0, 0.4); f.vy = approach(f.vy, -1.5, 0.3); if (c.mash) f.stun -= 4 * c.mash;
        if (f.t >= f.stun) { f.vy = 0; f.jumps = Math.max(f.jumps, 1); this.setState(f, 'air'); this.ev('puff', f.x, f.y - ch.h * 0.5); }
        break;
      case 'buried':
        f.vx = 0; if (c.mash) f.stun -= 5 * c.mash;
        if (f.t >= f.stun) { this.unground(f); f.y -= 1; f.vy = -7; this.setState(f, 'air'); f.jumps = ch.airJumps; this.ev('jump', f.x, f.y); }
        break;
      case 'rebound': f.vx = approach(f.vx, 0, tr * 0.6); if (f.t >= f.lag) this.setState(f, 'ground'); break;
      case 'shield': {
        f.vx = approach(f.vx, 0, tr);
        f.shield -= 0.15;
        if (f.shield <= 0) { this.shieldBreak(f); break; }
        if (c.use('jump')) { this.startJump(f); break; }
        if (c.use('attack') || c.use('grab')) { this.startMove(f, 'grab'); break; }
        if (c.fxT > 0) { f.rollDir = c.fx; f.rollFwd = c.fx === f.facing; c.fxT = 0; this.setState(f, 'roll'); break; }
        if (c.fyT > 0 && c.fy > 0) { c.fyT = 0; this.setState(f, 'spotdodge'); break; }
        if (!c.d.shield && f.t >= 3) this.setState(f, 'shielddrop');
        break;
      }
      case 'shielddrop': f.vx = approach(f.vx, 0, tr); if (f.t >= 11) this.setState(f, 'ground'); break;
      case 'shieldstun':
        f.vx = approach(f.vx, 0, tr * 0.5);
        if (f.t >= f.stun) this.setState(f, c.d.shield ? 'shield' : 'shielddrop');
        break;
      case 'roll': {
        const R = f.ch.roll || {}, fw = f.rollFwd, i0 = fw ? 4 : 5, i1 = (R.e ? R.e - 2 : 15) + (fw ? 0 : 1), tot = (R.tot || 30) + (fw ? 0 : 5);
        if (f.t >= i0 && f.t <= i1) f.intang = true;
        f.vx = f.t >= 3 && f.t <= (R.e || 20) ? f.rollDir * (R.spd || 8.2) : approach(f.vx, 0, 2);
        if (f.t >= tot) { if (fw) f.facing = -f.facing; f.vx = 0; this.setState(f, 'ground'); }
        break;
      }
      case 'spotdodge':
        f.vx = approach(f.vx, 0, tr);
        if (f.t >= 3 && f.t <= 17) f.intang = true;
        if (f.t >= 26) this.setState(f, 'ground');
        break;
      case 'airdodge':
        if (f.adDir) {
          if (f.t <= 12) { f.vx *= 0.9; f.vy *= 0.9; } else this.airPhysics(f, 0.5);
          if (f.t >= 3 && f.t <= 21) f.intang = true;
          if (f.t >= (f.adAfter ? 30 : 62)) this.setState(f, f.adAfter ? 'helpless' : 'air');
        } else {
          this.airPhysics(f, 0.8);
          if (f.t >= 3 && f.t <= 29) f.intang = true;
          if (f.t >= (f.adAfter ? 34 : 44)) this.setState(f, f.adAfter ? 'helpless' : 'air');
        }
        break;
      case 'hitstun':
        if (!f.grounded) { f.vy += ch.grav; if (f.vy > ch.fall) f.vy = ch.fall; }
        if (f.t >= f.stun) this.setState(f, f.grounded ? 'ground' : 'air');
        break;
      // --- au sol après une éjection
      case 'tech': f.vx = 0; if (f.t <= 20) f.intang = true; if (f.t >= 26) this.setState(f, 'ground'); break;
      case 'techroll':
        if (f.t <= 20) f.intang = true;
        f.vx = f.t >= 3 && f.t <= 24 ? f.rollDir * 7.5 : approach(f.vx, 0, 2);
        if (f.t >= 40) { f.vx = 0; this.setState(f, 'ground'); }
        break;
      case 'downbound': f.vx = approach(f.vx, 0, tr * 0.6); if (f.t >= 24) this.setState(f, 'down'); break;
      case 'down':
        f.vx = approach(f.vx, 0, tr);
        if (c.use('attack')) { this.startMove(f, 'getupAtk'); }
        else if (Math.abs(c.lx) > 0.6) { f.rollDir = sgn(c.lx); this.setState(f, 'getuproll'); }
        else if (c.ly < -0.5 || c.use('jump') || c.use('shield') || f.t > 80) this.setState(f, 'getup');
        break;
      case 'getup': f.vx = 0; if (f.t <= 22) f.intang = true; if (f.t >= 30) this.setState(f, 'ground'); break;
      case 'getuproll':
        if (f.t <= 22) f.intang = true;
        f.vx = f.t >= 4 && f.t <= 24 ? f.rollDir * 7 : approach(f.vx, 0, 2);
        if (f.t >= 35) { f.vx = 0; this.setState(f, 'ground'); }
        break;
      // --- rebord
      case 'ledge': {
        f.vx = f.vy = 0;
        const s = f.ledgeSide;
        if (Math.abs(c.lx) < 0.4 && Math.abs(c.ly) < 0.4) f.ledgeNeutral = true;
        if (f.t >= 8) {
          const ex = s < 0 ? this.main.x1 : this.main.x2;
          if (c.use('jump')) {
            f.vy = -ch.jump * 0.97; f.vx = -s * 2.5; f.ledgeCd = 25; f.invuln = Math.max(f.invuln, 6); f.lj = 24;
            this.setState(f, 'air'); f.jumps = ch.airJumps; this.ev('jump', f.x, f.y);
          } else if (c.use('attack')) {
            f.x = ex - s * 34; f.y = 0; f.grounded = true; f.plat = this.main; f.facing = -s;
            this.startMove(f, 'ledgeAtk');
          } else if (c.use('shield')) this.setState(f, 'ledgeroll');
          else if (f.ledgeNeutral && (c.lx * -s > 0.6 || c.ly < -0.6)) this.setState(f, 'ledgeup');
          else if ((f.ledgeNeutral && (c.lx * s > 0.6 || c.ly > 0.6)) || f.t > 360) {
            f.ledgeCd = 30; f.x += s * 6; f.vy = 1; this.setState(f, 'air'); f.jumps = ch.airJumps;
          }
        }
        break;
      }
      // --- grappin : halé le long de la chaîne (ou du fil) jusqu'au rebord ; il reste vulnérable pendant le trajet
      case 'reel': {
        const s = f.ledgeSide, hk = f.hook, tx = (s < 0 ? this.main.x1 : this.main.x2) + s * (ch.w * 0.3 + 4), ty = ch.h * 0.72;
        f.vx = f.vy = 0;
        if (f.t > hk.wait) {
          const dx = tx - f.x, dy = ty - f.y, d = Math.hypot(dx, dy);
          if (d <= hk.pull) {                             // arrivé : il s'accroche, sauf si quelqu'un est en train de monter par ce rebord (il attend au bout du filin)
            if (!this.fighters.some(o => o !== f && (o.state === 'ledgeup' || o.state === 'ledgeroll') && o.ledgeSide === s)) this.grabLedge(f, s);
            break;
          }
          f.x += dx / d * hk.pull; f.y += dy / d * hk.pull;
        }
        break;
      }
      case 'ledgeup': case 'ledgeroll': {
        f.intang = true;
        const roll = f.state === 'ledgeroll', L = ch.ledge || {};
        if (f.t >= (roll ? L.rollT || 36 : L.upT || 32)) {
          const s = f.ledgeSide, ex = s < 0 ? this.main.x1 : this.main.x2;
          f.x = ex - s * (roll ? L.rollX || 150 : L.upX || 38); f.y = 0; f.grounded = true; f.plat = this.main; f.facing = -s;
          this.setState(f, 'ground');
        }
        break;
      }
      // --- saisie
      case 'holding': {
        const v = f.grabbed;
        f.vx = approach(f.vx, 0, tr);
        if (!v || v.state !== 'held') { f.grabbed = null; f.reel = null; this.setState(f, 'ground'); break; }
        if (f.reel) break;                      // le treuil ramène encore la cible
        if (f.carry) {                          // portage : on se déplace avec la cible sur l'épaule
          if (v.ctl.mash) f.holdMax -= 4 * v.ctl.mash;
          if (Math.abs(c.lx) > 0.3) f.facing = sgn(c.lx);
          f.vx = approach(f.vx, c.lx * ch.walk * 0.8, f.grounded ? 0.7 : 0.3);
          if (f.grounded) { if (c.use('jump')) { f.vy = -ch.jump * 0.82; this.unground(f); f.y -= 1; this.ev('jump', f.x, f.y); } }
          else { f.vy = Math.min(ch.fall, f.vy + ch.grav); }
          if (c.use('attack') || c.use('grab') || c.use('special')) {
            f.cmd = ch.cargo[c.ly < -0.5 ? 'u' : c.ly > 0.5 ? 'd' : 'f']; f.throwDir = 'cmd'; f.carry = false; this.setState(f, 'throw'); break;
          }
          if (f.t >= f.holdMax) { f.grabbed = null; v.grabbedBy = null; f.carry = false; v.lvx = f.facing * 5; v.stun = 12; v.tumble = false; this.setState(v, 'hitstun'); if (!f.grounded) { v.grounded = false; v.plat = null; } f.lag = 22; this.setState(f, f.grounded ? 'lag' : 'air'); }
          break;
        }
        if (f.pummelCd > 0) f.pummelCd--;
        if (v.ctl.mash) f.holdMax -= 4 * v.ctl.mash;       // la victime s'agite pour se libérer plus vite
        if (f.t > 6) {
          let d = null;
          if (Math.abs(c.lx) > 0.6) d = sgn(c.lx) === f.facing ? 'f' : 'b';
          else if (c.ly < -0.6) d = 'u'; else if (c.ly > 0.6) d = 'd';
          if (d === 'f' && ch.cargo) { f.carry = true; f.holdMax += 50; c.buf.attack = 0; this.ev('grab', f.x, f.y - ch.h); break; }
          if (d) { f.throwDir = d; this.setState(f, 'throw'); break; }
          if (c.use('attack') && f.pummelCd <= 0) {
            const dm = 1.3 * ch.pow * K.DMG1V1;
            v.pct += dm; f.dealt += dm; f.pummelCd = 16; v.flash = 4; f.hitlag = 4; v.hitlag = 4;
            this.ev('hit', v.x, v.y - v.ch.h * 0.5, 12, f.facing);
          }
        }
        if (f.t >= f.holdMax) {
          f.grabbed = null; v.grabbedBy = null;
          v.lvx = f.facing * 5; v.stun = 12; v.tumble = false; this.setState(v, 'hitstun');
          f.lag = 22; this.setState(f, 'lag');
        }
        break;
      }
      case 'held': break;
      case 'throw': {
        const v = f.grabbed, cw = f.throwDir === 'cmd' && f.cmd.chew ? f.cmd.chew : null, rel = 12 + (cw ? cw.n * cw.every : 0);   // gueule : il mâche avant de recracher
        if (!f.grounded) { if (f.t < rel) { f.vx *= 0.8; f.vy = cw && f.t >= 12 ? Math.min(f.vy + 0.14, 2.4) : 0; } else this.airPhysics(f, 0.6); }
        if (cw && v && f.t > 12 && f.t < rel && (f.t - 12) % cw.every === 0) {       // un coup de dents : quelques dégâts, et il s'en nourrit
          const d = cw.dmg * K.DMG1V1, hv = d * (f.cmd.leech || ch.leech || 0);
          v.pct += d; f.dealt += d; f.pct = Math.max(0, f.pct - hv);
          this.ev('chew', v.x, v.y - 10, f.id);
        }
        if (f.t === rel && v) {
          let th = f.throwDir === 'cmd' ? f.cmd : ch.throws[f.throwDir];
          f.grabbed = null; v.grabbedBy = null;
          let dirx = th.dir === 'back' ? -f.facing : f.facing;
          if (th.aim && Math.hypot(c.lx, c.ly) > 0.4 && !(cw && c.ly > 0.5 && Math.abs(c.lx) < 0.5)) {                    // lancer dirigé : la cible part où pointe le stick (pas plus bas que 30° sous l'horizontale)
            if (Math.abs(c.lx) > 0.3) dirx = sgn(c.lx);
            let deg = Math.atan2(-c.ly, Math.abs(c.lx)) / D2R; deg = Math.max(-30, deg); th = Object.assign({}, th, { ang: deg < 0 ? deg + 360 : deg });
          }
          this.el = 'blunt';
          const key = 'throw' + f.throwDir, mul = this.staleMul(f, key);
          this.staleAdd(f, key, this.frame);
          if (cw) { v.x = f.x + dirx * (ch.w * 0.5 + v.ch.w * 0.5 + 6); v.y = f.y - 8; v.grounded = false; v.plat = null; this.ev('spit', v.x, v.y - v.ch.h * 0.5, dirx); }
          this.launch(f, v, { dmg: th.dmg * mul, ang: th.ang, bkb: th.bkb, kbg: th.kbg, leech: th.leech, curse: th.curse }, dirx, v.x, v.y - v.ch.h * 0.5, false, true);
        }
        if (f.t >= rel + 20) this.setState(f, f.grounded ? 'ground' : 'air');
        break;
      }
      case 'respawn': {
        f.x = this.stage.spawn[f.id % 4] * 0.4; f.y = lerp(-600, -360, Math.min(1, f.t / 40));
        f.vx = f.vy = 0; f.invuln = 110;
        if ((f.t > 45 && c.any()) || f.t > 200) { this.setState(f, 'air'); f.jumps = ch.airJumps; }
        break;
      }
    }
  }

  // Déplacement au sol : marche, élan initial (dash), course, demi-tour, freinage.
  startDash(f, d) {
    f.facing = d; f.gm = 'dash'; f.gmT = 0; f.vx = d * f.ch.initDash * this.spd(f);
    this.ev('dash', f.x, f.y, d);
  }
  stepGround(f) {
    const c = f.ctl, ch = f.ch, ax = Math.abs(c.lx), dir = sgn(c.lx), tr = ch.traction;
    f.gmT++;
    if (f.plat && f.plat.soft && c.fyT > 0 && c.fyT <= K.BUF - K.FF_ARM && c.fy > 0 && !(c.buf.special > 0)) {
      c.fyT = 0; f.dropT = 14; this.unground(f); f.y += 1; f.vy = 2; this.setState(f, 'air'); f.jumps = ch.airJumps; return;
    }
    switch (f.gm) {
      case 'stand': case 'walk':
        if (c.fxT > 0 && ax > 0.75) { c.fxT = 0; this.startDash(f, c.fx); break; }
        if (c.ly > 0.6 && ax < 0.5) { f.crouch = true; f.gm = 'stand'; f.vx = approach(f.vx, 0, tr); }
        else if (ax > 0.2) { f.facing = dir; f.gm = 'walk'; f.vx = approach(f.vx, c.lx * ch.walk * this.spd(f), sgn(f.vx) === dir ? ch.walk * 0.14 : tr + ch.walk * 0.14); }
        else { f.gm = 'stand'; f.vx = approach(f.vx, 0, tr); }
        break;
      case 'dash':
        f.vx = f.facing * ch.initDash * this.spd(f);
        if (c.fxT > 0 && c.fx === -f.facing) { c.fxT = 0; this.startDash(f, -f.facing); break; }
        if (f.gmT >= ch.dashLen) {
          if (ax > 0.6 && dir === f.facing) { f.gm = 'run'; f.gmT = 0; }
          else { f.gm = 'brake'; f.gmT = 0; }
        }
        break;
      case 'run':
        if (ax > 0.6 && dir === f.facing) f.vx = approach(f.vx, f.facing * ch.run * this.spd(f), ch.run * 0.1);
        else if (ax > 0.6 && dir === -f.facing) { f.gm = 'turn'; f.gmT = 0; f.facing = -f.facing; }   // se retourne tout de suite : saut + aérienne arrière
        else { f.gm = 'brake'; f.gmT = 0; }
        break;
      case 'turn':
        f.vx = approach(f.vx, 0, tr * 1.8);
        if (f.gmT >= 9) {
          f.gmT = 0;
          if (ax > 0.6 && dir === f.facing) { f.gm = 'run'; f.vx = f.facing * ch.run * 0.7 * this.spd(f); } else f.gm = 'stand';
        }
        break;
      case 'brake':
        f.vx = approach(f.vx, 0, tr * 1.4);
        if (c.fxT > 0 && ax > 0.75) { c.fxT = 0; this.startDash(f, c.fx); break; }
        if (f.gmT >= 8 || Math.abs(f.vx) < 0.6) f.gm = 'stand';
        break;
    }
    this.groundActions(f);
  }

  groundActions(f) {
    const c = f.ctl, moving = f.gm === 'dash' || f.gm === 'run';
    const grab = () => {                                                      // en course, stick ramené en arrière (ou en plein demi-tour) : saisie en pivot, pour qui en a une
      if (f.ch.moves.pivotGrab && (f.gm === 'turn' || (moving && c.lx * f.facing < -0.5))) { if (f.gm !== 'turn') f.facing = -f.facing; return 'pivotGrab'; }
      return moving ? 'dashGrab' : 'grab';
    };
    if (c.use('grab')) { this.startMove(f, grab()); return true; }
    if (c.d.shield) {
      if (c.use('attack')) { this.startMove(f, grab()); return true; }
      c.buf.shield = 0; this.setState(f, 'shield'); return true;
    }
    if (c.use('jump') || ((f.tapJump === undefined ? this.tapJump : f.tapJump) && c.fyT > 0 && c.fy < 0 && (c.fyT = 0, true))) { this.startJump(f); return true; }
    const cs = c.useC();
    if (cs) {
      if (f.cTilt === undefined ? this.cTilt : f.cTilt) {                      // réglage « stick droit = coups normaux » : il donne les coups inclinés
        if (cs === 'l' || cs === 'r') { f.facing = cs === 'r' ? 1 : -1; f.vx *= 0.5; this.startMove(f, 'ftilt'); }
        else this.startMove(f, cs === 'u' ? 'utilt' : 'dtilt');
      }
      else if (cs === 'l' || cs === 'r') { f.facing = cs === 'r' ? 1 : -1; this.startMove(f, 'fsmash', 'c'); }
      else this.startMove(f, cs === 'u' ? 'usmash' : 'dsmash', 'c');
      return true;
    }
    if (c.use('special')) return this.startSpecial(f);
    if (c.use('taunt')) { f.vx *= 0.3; this.setState(f, 'taunt'); this.ev('taunt', f.x, f.y - f.ch.h); return true; }
    if (c.use('attack')) {
      const d = stickDir(c);
      if (c.fyT > 0 && c.fy < 0 && c.ly < -0.5) { c.fyT = 0; this.startMove(f, 'usmash'); }
      else if (c.fyT > 0 && c.fy > 0 && c.ly > 0.5) { c.fyT = 0; this.startMove(f, 'dsmash'); }
      else if (f.gm === 'dash' && f.gmT <= 4 && Math.abs(c.lx) > 0.5) { f.vx *= 0.3; this.startMove(f, 'fsmash'); }
      else if (c.fxT > 0 && Math.abs(c.lx) > 0.5) { f.facing = c.fx; c.fxT = 0; this.startMove(f, 'fsmash'); }
      else if (d === 'u') this.startMove(f, 'utilt');
      else if (d === 'd') this.startMove(f, 'dtilt');
      else if (moving) this.startMove(f, 'dash');
      else if (d === 'x') { f.facing = sgn(c.lx); this.startMove(f, 'ftilt'); }
      else this.startMove(f, 'jab');
      return true;
    }
    return false;
  }

  airPhysics(f, ctrl) {
    const c = f.ctl, ch = f.ch, ax = Math.abs(c.lx);
    // vol plané : saut maintenu pendant la chute
    if (ch.glide && f.state === 'air' && c.d.jump && f.vy > 0.4 && f.glideT < 170) { f.glide = true; f.glideT++; f.ff = false; }   // bas maintenu : descente plus franche, mais toujours en planant
    const cap = (f.glide ? ch.air * 1.25 : ch.air) * (f.haste > 0 ? 1.2 : 1);
    if (ax > 0.2) {
      const acc = (ch.airBase + ch.airAdd * ax) * ctrl;
      if (Math.abs(f.vx) <= cap || sgn(f.vx) !== sgn(c.lx)) f.vx = approach(f.vx, c.lx * cap, acc);
      else f.vx = approach(f.vx, sgn(f.vx) * cap, ch.airFric);
    } else f.vx = approach(f.vx, 0, ch.airFric);
    // Chute rapide : le coup sec vers le bas ne compte qu'après un court délai — un spécial pressé entre-temps l'annule — et jamais pendant un coup spécial.
    const spec = f.state === 'attack' && f.chargeBy === 's';
    if (!f.ff && !f.glide && !spec && f.vy > -1 && c.fyT > 0 && c.fyT <= K.BUF - K.FF_ARM && c.fy > 0 && !(c.buf.special > 0)) { f.ff = true; c.fyT = 0; this.ev('ff', f.x, f.y - f.ch.h * 0.5); }
    f.vy += ch.grav;
    const mf = f.ff ? ch.fall * K.FF : ch.fall;
    if (f.vy > mf || (f.ff && f.vy > 0)) f.vy = mf;
    if (f.glide) { const gl = ch.glide * (1 + 1.5 * clamp(c.ly, 0, 1)); if (f.vy > gl) f.vy = Math.max(gl, f.vy - 0.9); }
  }

  // Esquive aérienne. after : accordée après un spécial (voir m.dodge) — plus courte, elle rend la main sans défense, permet de saisir le rebord et pose presque sans retard.
  airDodge(f, after) {
    const c = f.ctl, mag = Math.hypot(c.lx, c.ly); f.tumble = false; f.adAfter = !!after;
    if (mag > 0.4) { f.adDir = true; f.vx = c.lx / mag * 13.5; f.vy = c.ly / mag * 13.5; f.adX = c.lx / mag * f.facing; f.adY = c.ly / mag; } else { f.adDir = false; f.adX = f.adY = 0; }
    f.ff = false; this.setState(f, 'airdodge');
  }
  freeDodge(f) { if (!f.freeDodge || f.grounded || !f.ctl.use('shield')) return false; f.freeDodge = false; this.airDodge(f, true); return true; }
  airActions(f) {
    const c = f.ctl, ch = f.ch;
    if (f.tumble && c.fxT > 0) { f.tumble = false; c.fxT = 0; }
    if (!f.airdodged && c.use('shield')) { f.airdodged = true; this.airDodge(f, false); return true; }
    if (c.buf.jump > 0 && f.footCd <= 0) {              // saut sur la tête d'un adversaire
      const v = this.footTarget(f);
      if (v) {
        c.use('jump'); f.footCd = 24; f.vy = -ch.jump * 0.95; f.ff = false; f.tumble = false; f.shortHopped = false; f.fxJ = f.ch.fxJ || 14;
        if (v.grounded) { if (v.state === 'ground' || v.state === 'lag' || v.state === 'shielddrop' || v.state === 'jumpsquat') { v.lag = 18; v.vx = 0; this.setState(v, 'lag'); } }
        else if (v.state !== 'hitstun') { v.vx *= 0.3; v.vy = 5; v.lvx = v.lvy = 0; v.stun = 30; v.ff = false; this.setState(v, 'hitstun'); v.tumble = true; }
        this.ev('foot', v.x, v.y - v.ch.h); this.ev('jump', f.x, f.y, 1);
        return true;
      }
    }
    if (ch.wallJump && f.wallT > 0 && f.wallJumps < 3 && c.fxT > 0 && c.fx === f.wallAway) {   // saut mural : coup sec à l'opposé du mur
      c.fxT = 0; f.wallT = 0; f.vy = -ch.jump * 0.88 * Math.pow(0.85, f.wallJumps); f.vx = f.wallAway * ch.air * 1.15; f.facing = f.wallAway;
      f.wallJumps++; f.ff = false; f.tumble = false; f.fxJ = f.ch.fxJ || 14; this.ev('jump', f.x, f.y, 1); return true;
    }
    const cs = c.useC();
    if (cs) { this.airAttack(f, cs); return true; }
    if (c.use('special')) { if (this.startSpecial(f)) return true; }
    if (c.use('attack')) { this.airAttack(f, null); return true; }
    if (f.jumps > 0 && (c.use('jump') || ((f.tapJump === undefined ? this.tapJump : f.tapJump) && c.fyT > 0 && c.fy < 0 && (c.fyT = 0, true)))) {
      f.vy = -ch.djump * Math.pow(ch.djumpDecay || 1, ch.airJumps - f.jumps) * (f.hex > 0 ? 0.62 : 1); f.jumps--; f.ff = false; f.shortHopped = false; f.tumble = false;
      if (Math.abs(c.lx) > 0.3) f.vx = c.lx * ch.air * 0.9; else f.vx *= 0.7;
      f.fxJ = f.ch.fxJ || 14;
      this.ev('jump', f.x, f.y, 1);
    }
    return false;
  }

  footTarget(f) {
    for (const o of this.fighters) {
      const s = o.state;
      if (o === f || s === 'dead' || s === 'respawn' || s === 'held' || s === 'holding' || s === 'ledge' || s === 'ledgeup' || s === 'ledgeroll' || o.intang || o.invuln > 0) continue;
      const top = o.y - (o.lying ? o.ch.h * 0.32 : o.crouch ? o.ch.h * 0.65 : o.ch.h);
      if (Math.abs(f.x - o.x) < (f.ch.w + o.ch.w) * 0.45 && f.y > top - 30 && f.y < top + 24) return o;
    }
    return null;
  }
  // Projeté contre un mur ou un plafond : réception (bouclier juste avant) ou rebond.
  wallHit(f, nx, ny) {
    if (f.state !== 'hitstun') return;
    const sp = Math.hypot(f.lvx, f.lvy), c = f.ctl;
    if (sp < 4) return;
    if (c.techT > 0) {
      c.techT = 0; f.lvx = f.lvy = 0; f.vx = f.vy = 0; f.tumble = false; this.setState(f, 'air'); f.invuln = Math.max(f.invuln, 18);
      if (c.ly < -0.5 || c.d.jump) { f.vy = -f.ch.jump * 0.85; f.vx = nx * f.ch.air; f.fxJ = f.ch.fxJ || 14; }
      this.ev('tech', f.x, f.y - f.ch.h * 0.5);
    } else {
      if (nx) f.lvx = -f.lvx * 0.75; if (ny) f.lvy = -f.lvy * 0.75;
      f.hitlag = Math.max(f.hitlag, 3); this.ev('bounce', f.x, f.y - f.ch.h * 0.5);
    }
  }

  stepAttack(f) {
    const c = f.ctl, ch = f.ch, m = f.move;
    if (!m) { this.setState(f, f.grounded ? 'ground' : 'air'); return; }        // garde-fou : jamais d'attaque sans coup
    if (m.dodge && f.mt >= m.dodge && this.freeDodge(f)) return;
    if (m.wind) {                             // moulinet : la charge se garde en réserve
      f.store++; f.mt = f.mt >= m.total - 1 ? 1 : f.mt + 1;
      if (f.grounded) f.vx = approach(f.vx, 0, ch.traction); else this.airPhysics(f, 0.7);
      if (f.store >= m.wind.max) { f.store = m.wind.max; this.ev('charged', f.x, f.y - ch.h * 0.6); this.endMove(f); return; }
      if (f.t > 8 && c.use('special')) { this.punch(f, m.wind.punch); return; }
      if (f.t > 4 && c.d.shield) { this.endMove(f); return; }
      return;
    }
    const cmax = m.chargeMax || 60;
    if (m.charge && f.mt === m.charge && f.charge < cmax && (f.chargeBy === 'c' ? c.cHeld : f.chargeBy === 's' ? c.d.special : c.d.attack)) {
      f.charge++; f.dmgMul = 1 + (m.chargeMul || 0.4) * f.charge / cmax;
      if (f.grounded) f.vx = approach(f.vx, 0, ch.traction); else this.airPhysics(f, 0.6);
      if (m.armor && m.armor[0] <= m.charge) f.armor = !!m.chargeArmor && (f.charge > 8 || m.chargeArmor === 'full');   // 'full' : campé dès le début, sans trou dans l'armure
      return;
    }
    if (m.steer && f.steerP) {                // projectile guidé au stick : le lanceur reste concentré
      const s = m.steer, p = f.steerP;
      if (p.life <= 0) { f.steerP = null; }
      else {
        const mag = Math.hypot(c.lx, c.ly);
        if (s.auto) {                           // comète : elle fonce d'elle-même sur sa lanceuse, qui n'a qu'à pointer où elle veut partir
          const tx = f.x - p.x, ty = f.y - ch.h * 0.5 - p.y, d = Math.hypot(tx, ty) || 1;
          p.vx = tx / d * s.speed + f.vx; p.vy = ty / d * s.speed + f.vy;
          if (mag > 0.4) { f.aimX = c.lx / mag; f.aimY = c.ly / mag; }
        } else if (s.acc) {                     // inertie : le stick pousse l'orbe, qui garde son élan
          if (mag > 0.4) { p.vx += c.lx / mag * s.acc; p.vy += c.ly / mag * s.acc; } else { p.vx *= 0.985; p.vy *= 0.985; }
          const v = Math.hypot(p.vx, p.vy); if (v > s.speed) { p.vx *= s.speed / v; p.vy *= s.speed / v; }
        } else if (mag > 0.4) { const cur = Math.atan2(p.vy, p.vx); let d = Math.atan2(c.ly, c.lx) - cur; while (d > Math.PI) d -= TAU; while (d < -Math.PI) d += TAU; const a = cur + clamp(d, -s.turn, s.turn); p.vx = Math.cos(a) * s.speed; p.vy = Math.sin(a) * s.speed; }
        if (f.grounded) f.vx = approach(f.vx, 0, ch.traction); else { f.vx = approach(f.vx, 0, 0.3); f.vy = Math.min(1.1, f.vy + ch.grav); }
        f.steerT++; f.t++;
        if (s.hold && ((!c.d.special && f.steerT > 10) || f.steerT >= s.max)) {
          Object.assign(p, s.burst, { vx: 0, vy: 0, hit: {}, t: 0, pierce: true, steer: false }); this.ev('blast', p.x, p.y, p.r); f.steerP = null; return;
        }
        if (!s.hold && f.steerT >= s.max) { p.life = 0; f.steerP = null; return; }
        if (s.rocket && (s.auto || f.steerT > 16) && Math.hypot(p.x - f.x, p.y - (f.y - ch.h * 0.5)) < p.r + ch.w * 0.5 + 8) {
          const ax = f.aimX, ay = f.aimY, ix = f.x - p.x, iy = f.y - ch.h * 0.5 - p.y, sp = Math.hypot(ix, iy) || 1; p.life = 0; this.ev('blast', f.x, f.y - ch.h * 0.5, 50);
          this.startMove(f, s.rocket, 's'); if (s.auto) { f.aimX = ax; f.aimY = ay; } else { f.aimX = ix / sp; f.aimY = iy / sp; }      // propulsée à l'opposé du point d'impact if (Math.abs(f.aimX) > 0.3) f.facing = sgn(f.aimX); return;
        }
        return;
      }
    }
    f.mt++;
    if (m.sustain && f.mt === m.sustain.e && c.d.special && f.loops < m.sustain.max) { f.mt = m.sustain.s; f.loops++; f.hitIds = {}; }   // coup tenu : la fenêtre active reprend tant que spécial reste enfoncé
    const t = f.mt;
    if (f.grounded) {
      const cr = m.creep;
      if (cr && t >= cr.s && t <= cr.e && Math.abs(c.lx) > 0.2) {      // coup qui laisse faire quelques pas, sans quitter le sol
        const sf = f.plat || this.main;
        f.vx = clamp(approach(f.vx, c.lx * cr.v, 0.8), Math.min(0, sf.x1 + 8 - f.x), Math.max(0, sf.x2 - 8 - f.x));
      } else f.vx = approach(f.vx, 0, ch.traction * 0.9);
    }
    else this.airPhysics(f, 1);
    if (m.steer && t === m.steer.at) {
      const pr = this.spawnProj(f, m.steer.proj); pr.steer = true; f.steerP = pr; f.steerT = 0;
      if (m.steer.auto) {                       // elle surgit à l'opposé de la direction voulue (par défaut : d'en dessous, pour monter)
        const mag = Math.hypot(c.lx, c.ly); f.aimX = mag > 0.4 ? c.lx / mag : 0; f.aimY = mag > 0.4 ? c.ly / mag : -1;
        pr.x = f.x - f.aimX * m.steer.auto; pr.y = f.y - ch.h * 0.5 - f.aimY * m.steer.auto; pr.vx = f.aimX * m.steer.speed; pr.vy = f.aimY * m.steer.speed; pr.ghost = true;
      }
    }
    if (m.warp && t === m.warp && f.mark) {     // retour au repère temporel
      this.ev('warp', f.x, f.y - ch.h * 0.5); f.x = f.mark.x; f.y = f.mark.y - 1; f.vx = f.vy = f.lvx = f.lvy = 0; this.unground(f); f.moveAir = true; f.mark = null; f.ff = false;
      this.ev('warp', f.x, f.y - ch.h * 0.5);
    }
    if (m.blink && t === m.blink.at) {         // diablerie : il resurgit dans le dos de l'adversaire le plus proche (ou un peu plus loin devant, faute de cible)
      const b = m.blink, sf = f.plat; let o = null, bd = b.range;
      for (const q of this.fighters) { if (q === f || q.state === 'dead' || q.state === 'respawn' || q.hidden) continue; const d = Math.hypot(q.x - f.x, q.y - f.y); if (d < bd) { bd = d; o = q; } }
      this.ev('puff', f.x, f.y - ch.h * 0.5);
      if (o) {
        const s = sgn(o.x - f.x) || f.facing; f.x = o.x + s * b.behind; f.y = o.y - 1;
        if (o.grounded && o.plat) f.x = clamp(f.x, o.plat.x1 + 6, o.plat.x2 - 6);            // jamais au-delà du bord où se tient la cible
        f.facing = sgn(o.x - f.x) || -s;
      } else { f.x += f.facing * b.fwd; if (sf) f.x = clamp(f.x, sf.x1 + 6, sf.x2 - 6); f.y -= 1; }
      f.vx = f.vy = f.lvx = f.lvy = 0; this.unground(f); f.moveAir = true; f.ff = false;
      this.ev('puff', f.x, f.y - ch.h * 0.5);
    }
    if (m.plat && t === m.plat.at) {           // passerelle éphémère sous ses pieds (ou au-dessus d'elle, au sol)
      for (const q of this.plats) if (q.owner === f.id) q.temp = 1;
      const y = f.grounded ? f.y - m.plat.up : f.y + 3, q = { x1: f.x - m.plat.w / 2, x2: f.x + m.plat.w / 2, y, soft: true, vx: 0, base: {}, w: m.plat.w, temp: m.plat.life, max: m.plat.life, owner: f.id, fresh: 16 };
      this.plats.push(q); this.surfaces.push(q); if (!f.grounded) { f.vy = 2; f.ff = false; } this.ev('plat', f.x, y);
    }
    if (m.vel) for (const q of (Array.isArray(m.vel) ? m.vel : [m.vel])) {
      if (t < q.s || t > q.e) continue;
      if (q.vx !== undefined) f.vx = q.vx * f.facing;
      if (q.drift) f.vx = c.lx * q.drift;
      if (q.keep && f.grounded) { const sf = f.plat || this.main; f.vx = clamp(f.vx, Math.min(0, sf.x1 + 8 - f.x), Math.max(0, sf.x2 - 8 - f.x)); }   // sous terre, dans l'ombre : s'arrête au bord
      if (q.fallCap !== undefined && f.vy > q.fallCap) f.vy = q.fallCap;
      if (q.vy !== undefined && !(f.grounded && q.vy >= 0)) {
        f.vy = q.vy;
        if (f.grounded) { this.unground(f); f.moveAir = true; f.y -= 1; }
      }
    }
    if (m.aim) {
      const a = m.aim;
      if (t === a.at && !a.preset) {
        let ax = c.lx, ay = c.ly; const mag = Math.hypot(ax, ay);
        if (mag < 0.4) { ax = 0; ay = -1; } else { ax /= mag; ay /= mag; }
        f.aimX = ax; f.aimY = ay; if (Math.abs(ax) > 0.3) f.facing = sgn(ax);
        if (m.recall) {                                                        // rappel : son glyphe posé l'attire à lui et explose à l'arrivée
          const p = this.projs.find(q => q.owner === f.id && q.kind === m.recall.kind && q.life > 0 && q.t >= 8);
          if (p) {
            this.ev('shade', f.x, f.y - ch.h * 0.5, f.facing); f.x = p.x; f.y = (p.gy !== undefined ? p.gy : p.y) - 2; this.unground(f); f.moveAir = true; f.aimX = 0; f.aimY = 0;
            const b = m.recall.burst; Object.assign(p, b, { hit: {}, t: 0 }); if (b.lift) p.y -= b.lift; this.ev('blast', p.x, p.y, p.r);
          }
        }
      }
      if (t >= a.at && t < a.at + a.dur) {
        f.vx = f.aimX * a.speed; f.vy = f.aimY * a.speed;
        if (f.grounded) { if (f.aimY < -0.1) { this.unground(f); f.moveAir = true; f.y -= 1; } else f.vy = 0; }
      }
      if (t === a.at + a.dur) { f.vx *= 0.3; f.vy *= 0.3; }
    }
    if (m.haste && t === m.haste.at) { f.haste = m.haste.dur; this.ev('boost', f.x, f.y - ch.h * 0.5, f.facing); }       // jeu de jambes
    if (m.cloak && t === m.cloak.at) { f.cloak = m.cloak.dur; this.ev('puff', f.x, f.y - ch.h * 0.5); }                 // camouflage : il s'efface dans un nuage
    if (m.fly && t >= m.fly.s && t <= m.fly.e) {                                                                        // vol libre : le stick dirige, dans toutes les directions
      const q = m.fly; if (t === q.s && f.grounded) { this.unground(f); f.moveAir = true; f.y -= 1; }
      f.vx = approach(f.vx, c.lx * q.speed, q.acc); f.vy = approach(f.vy - ch.grav, (Math.hypot(c.lx, c.ly) > 0.3 ? c.ly * q.speed : -q.speed * 0.55), q.acc);   // la pesanteur de l'image est annulée
      if (Math.abs(c.lx) > 0.4) f.facing = sgn(c.lx);
    }
    if (m.flip && t === m.flip) f.facing = -f.facing;                          // pas de l'ombre : ressort retourné
    if (m.fxAt) for (const q of m.fxAt) if (t === q[0]) this.ev(q[1], f.x, f.y - ch.h * 0.5, f.facing);
    if (m.intang && t >= m.intang[0] && t <= m.intang[1]) f.intang = true;
    if (m.hidden && t >= m.hidden[0] && t <= m.hidden[1]) f.hidden = true;
    if (m.name === 'ledgeAtk' && t === 17) this.ev('land', f.x, f.y);        // fin du salto par-dessus le rebord
    if (m.low && t >= m.low[0] && t <= m.low[1]) f.low = m.lowK || 0.3;                // glissade : passe sous les coups hauts
    if (m.armor && t >= m.armor[0] && t <= m.armor[1]) f.armor = true;
    if (m.armorFull && f.storeUsed >= m.storeMax && t >= m.armorFull[0] && t <= m.armorFull[1]) f.armor = true;
    if (m.hook && !f.grounded && t <= m.hook.to && (f.x < this.main.x1 || f.x > this.main.x2 || f.y > 0)) {   // grappin lancé hors du terrain : la chute se suspend le temps du jet
      if (f.vy > 2.5) f.vy = 2.5; f.ff = false;
    }
    if (m.hook && t >= m.hook.at && t <= m.hook.to && this.tryHook(f, m.hook)) return;
    if (m.proj && t === m.proj.at) {
      const k = f.charge / (m.chargeMax || 60), pr = this.spawnProj(f, m.proj, m.projCharge ? 1 + m.projCharge * k : 1);
      if (pr && m.proj.reach) { const a = clamp(f.ctl.lx * f.facing, -1, 1); pr.vx *= 1 + a * m.proj.reach[a < 0 ? 0 : 1]; }   // portée réglée au stick (arrière : plus près ; avant : plus loin)
      if (pr && m.proj.tilt) tiltProj(pr, -clamp(f.ctl.ly, -1, 1) * m.proj.tilt);                     // tir visé : le stick incline la flèche
      if (pr && m.proj.fan) for (const a of m.proj.fan) { const q = this.spawnProj(f, m.proj, 1); if (q) tiltProj(q, a); }   // volée : d'autres traits en éventail
      if (pr && m.projGrow) { const q = m.projGrow; pr.r *= 1 + q.r * k; pr.dmg *= 1 + q.dmg * k; pr.kbg *= 1 + (q.kbg || 0) * k; pr.y -= pr.r - m.proj.r; pr.big = k; }   // caillou chargé : plus gros, plus lourd
    }
    if (m.brace && t === 7 && f.grounded) this.ev('land', f.x + f.facing * 44, f.y);                                       // aplomb : la lame se plante
    if (m.hone && t === m.hone) { f.honed = 1; this.ev('hone', f.x + f.facing * 20, f.y - ch.h * 0.6); }                 // affûtage : la lame est prête
    if (m.heal && t === m.heal.at) {                                                   // lampée : quelques gorgées par vie
      if ((f.sips || 0) < m.heal.max) { f.sips = (f.sips || 0) + 1; f.pct = Math.max(0, f.pct - m.heal.amt); this.ev('heal', f.x, f.y - ch.h * 0.6); }
      else this.ev('fizz', f.x + f.facing * 14, f.y - ch.h * 0.7);
    }
    if (m.drain && t >= m.drain.s && t <= m.drain.e) f.heat = Math.max(0, f.heat - m.drain.per);
    if (m.gain && t >= m.gain.s && t <= m.gain.e) f.heat = Math.min(100, f.heat + m.gain.per);
    if (m.pull && t >= m.pull.s && t <= m.pull.e) {
      const q = m.pull, wx = f.x + q.x * f.facing, wy = f.y - q.y;
      for (const v of this.fighters) {
        if (v === f || !this.hittable(v)) continue;
        const vs = v.state;
        if (vs === 'ledge' || vs === 'ledgeup' || vs === 'ledgeroll' || vs === 'held' || vs === 'holding') continue;
        const dx = wx - v.x, dy = wy - (v.y - v.ch.h * 0.5), d = Math.hypot(dx, dy);
        if (d > q.r || d < 6) continue;
        const k = q.f * (0.45 + 0.55 * (1 - d / q.r));
        v.pullX += dx / d * k; v.pullY += dy / d * k * 0.7;
      }
    }
    if (m.next && m.nextBtn && t >= m.nextFrom && t <= (m.nextTo || m.total) && c.use(m.nextBtn)) {   // enchaînement : stick vers le haut ou le bas = variante de la suite, quand le coup en a une
      if (Math.abs(c.lx) > 0.4 && !m.nextUp) f.facing = sgn(c.lx);
      this.startMove(f, (c.ly < -0.5 && m.nextUp) || (c.ly > 0.5 && m.nextDown) || m.next, 's'); return;
    }
    if (m.next && !m.nextBtn && t >= m.nextFrom && (c.use('attack') || (c.d.attack && t >= m.nextFrom + 2))) { this.startMove(f, m.next); return; }   // attaque maintenue : la série de jabs s'enchaîne
    if (t >= m.total) this.endMove(f);
  }

  // ------------------------------------------------ déplacement et collisions
  moveFighter(f) {
    if (f.frozen) return;
    const s = f.state, m = this.main;
    if (s === 'dead' || s === 'held' || s === 'respawn') return;
    if (s === 'ledge' || s === 'ledgeup' || s === 'ledgeroll') {
      const ex = f.ledgeSide < 0 ? m.x1 : m.x2;
      f.x = ex + f.ledgeSide * (f.ch.w * 0.3 + 4); f.y = f.ch.h * 0.72;
      return;
    }
    const lsp = Math.hypot(f.lvx, f.lvy);
    if (lsp > 0) {
      const ns = Math.max(0, lsp - (f.grounded ? K.DECAY * 2.2 : K.DECAY));
      f.lvx *= ns / lsp; f.lvy *= ns / lsp;
    }
    const px = f.x, py = f.y;
    let nx = px + f.vx + f.lvx + f.pullX, ny = py + f.vy + f.lvy + (f.grounded ? 0 : f.pullY);
    f.pullX = 0; f.pullY = 0;
    if (f.grounded) {
      const p = f.plat;
      nx += p.vx; ny = p.y; f.vy = 0; f.lvy = 0;
      if (nx < p.x1 || nx > p.x2) {
        // Comme dans Smash : en marchant doucement, en freinant ou en se retournant, on s'arrête au bord (en équilibre) ;
        // on ne quitte le sol qu'en courant, ou en marchant le stick poussé à fond vers le vide.
        const out = nx < p.x1 ? -1 : 1, go = s === 'ground' && (f.gm === 'dash' || f.gm === 'run' || (f.gm === 'walk' && f.ctl.lx * out > K.EDGE_GO));
        const far = nx < p.x1 - 80 || nx > p.x2 + 80;                // posé bien au-delà du bord (plateforme disparue, déplacement forcé) : il tombe
        if (go || far || s === 'hitstun' || (s === 'holding' && f.carry)) {
          this.unground(f);
          if (s === 'ground') { this.setState(f, 'air'); f.jumps = f.ch.airJumps; f.ledgeCd = Math.max(f.ledgeCd, 8); f.offT = 8; f.vx = clamp(f.vx, -f.ch.air * 1.1, f.ch.air * 1.1); }   // un pas dans le vide : pas d'accroche immédiate ; l'élan de course retombe à la vitesse aérienne, pour pouvoir revenir au rebord
        } else { nx = clamp(nx, p.x1, p.x2); f.vx = 0; f.lvx = 0; }
      }
      f.x = nx; f.y = ny;
      return;
    }
    let landed = null;
    if (ny - py >= 0) {
      for (const sf of this.surfaces) {
        const mg = sf.soft || f.offT > 0 ? 0 : 8;                 // il vient de quitter le bord en marchant : le terrain ne le rattrape pas
        if (py <= sf.y + 0.01 && ny >= sf.y && nx >= sf.x1 - mg && nx <= sf.x2 + mg) {
          if (sf.soft && !(sf.fresh > 0 && sf.owner === f.id) && (f.dropT > 0 || (f.ctl.ly > 0.65 && s !== 'hitstun'))) continue;
          if (!landed || sf.y < landed.y) landed = sf;
        }
      }
    }
    if (landed) {
      f.x = clamp(nx, landed.x1, landed.x2);
      this.onLand(f, landed);
      return;
    }
    const hw = 8, hh = f.ch.h * 0.9;
    if (nx > m.x1 - hw && nx < m.x2 + hw && ny > 0 && ny - hh < this.under(nx)) {
      if (px <= m.x1 - hw + 0.01) { nx = m.x1 - hw; f.vx = Math.min(f.vx, 0); if (f.lvx > 0) { if (s === 'hitstun') this.wallHit(f, -1, 0); else f.lvx = 0; } f.wallT = 8; f.wallAway = -1; }
      else if (px >= m.x2 + hw - 0.01) { nx = m.x2 + hw; f.vx = Math.max(f.vx, 0); if (f.lvx < 0) { if (s === 'hitstun') this.wallHit(f, 1, 0); else f.lvx = 0; } f.wallT = 8; f.wallAway = 1; }
      else if (py < 40 && ny < 40 && nx > m.x1 + 30 && nx < m.x2 - 30) {   // pieds juste sous la surface, loin des bords : il ne vient pas d'en dessous, on le repose sur le sol
        f.x = nx; f.y = 0; this.onLand(f, m); return;
      }
      else if (s === 'hitstun' && f.lvy < 0) { ny = this.under(nx) + hh; f.vy = Math.max(f.vy, 0); this.wallHit(f, 0, 1); }
      else {
        // Sous la coque : on glisse le long du biseau vers le rebord le plus proche au lieu de buter.
        const side = nx < (m.x1 + m.x2) / 2 ? -1 : 1, ex = side < 0 ? m.x1 : m.x2;
        const head = ny - hh, n0 = (head - m.lip) / (m.depth - m.lip) * m.ins, need = n0 < 30 ? -hw : n0;   // près du rebord : on ressort franchement
        const tx = ex - side * need, rise = Math.max(0, -(f.vy + f.lvy));
        const stepX = Math.min(Math.abs(tx - nx), 6 + rise * 0.9);
        nx += side * stepX;
        const u = this.under(nx);
        if (nx > m.x1 - hw && nx < m.x2 + hw && ny - hh < u) {
          ny = u + hh;
          if (f.vy < 0) f.vy *= 0.94; if (f.lvy < 0) f.lvy = 0;
        }
        if (sgn(f.vx) !== side) f.vx = approach(f.vx, side * 3, 1.2);
        f.wallT = 8; f.wallAway = side; f.slideT = 6;
      }
    }
    f.x = nx; f.y = ny;
    this.tryLedge(f);
  }

  onLand(f, surf) {
    const lvy0 = f.lvy, lsp = Math.hypot(f.lvx, f.lvy), s = f.state, tumble = f.tumble, hard = f.ff;
    f.grounded = true; f.plat = surf; f.y = surf.y; f.vy = 0; f.lvy = 0; f.ff = false;
    f.used = {}; f.airdodged = false; f.freeDodge = false; f.jumps = f.ch.airJumps; f.ledgeUsed = false; f.ledgeGrabs = 0; f.shortHopped = false; f.wallJumps = 0; f.glideT = 0;
    this.ev('land', f.x, f.y);
    if (s === 'hitstun' || (s === 'air' && tumble)) {
      f.tumble = false;
      if (!tumble) { f.lag = 4; this.setState(f, 'lag'); return; }
      const c = f.ctl;
      if (c.techT > 0) {            // réception : bouclier pressé juste avant de toucher le sol
        c.techT = 0; f.lvx = 0; f.vx = 0;
        if (Math.abs(c.lx) > 0.5) { f.rollDir = sgn(c.lx); this.setState(f, 'techroll'); } else this.setState(f, 'tech');
        this.ev('tech', f.x, f.y);
      } else if (s === 'hitstun' && lsp > 10 && lvy0 > 4) {
        f.tumble = true; f.lvy = -lvy0 * 0.75; this.unground(f); f.y -= 1; this.ev('bounce', f.x, f.y);
      } else { f.lvx *= 0.4; this.setState(f, 'downbound'); this.ev('bounce', f.x, f.y); }
      return;
    }
    if (s === 'air') { f.lag = hard ? 4 : 2; this.setState(f, 'lag'); }
    else if (s === 'helpless') { f.lag = 14; this.setState(f, 'lag'); }
    else if (s === 'airdodge') { f.lag = f.adAfter ? 5 : f.adDir ? 16 : 10; this.setState(f, 'lag'); }
    else if (s === 'attack') {
      const m = f.move;
      if (f.moveAir) {
        if (m.landMove) this.startMove(f, m.landMove);
        else if (m.air) {
          const auto = m.ac && (f.mt <= m.ac[0] || f.mt >= m.ac[1]);
          f.lag = auto ? 2 : (m.landLag || 4); this.setState(f, 'lag');
        } else if (m.helpless) { f.lag = 16; this.setState(f, 'lag'); }
        else f.moveAir = false;
      }
    }
  }

  tryLedge(f) {
    if (f.ledgeCd > 0) return;
    const s = f.state, special = s === 'attack' && f.move && f.move.ledgeFrom && f.mt >= f.move.ledgeFrom;
    const dodge = s === 'airdodge' && f.adAfter && f.t >= 9;   // esquive accordée après un spécial : elle peut finir sur le rebord
    if (!(s === 'air' || s === 'helpless' || special || dodge)) return;
    if (f.vy + f.lvy < 0 && !special && !dodge && f.y < 12) return;       // en montant, on agrippe dès que la tête arrive au rebord
    if (f.ctl.ly > 0.5) return;                                  // stick vers le bas : on ne s'accroche pas
    if (f.ledgeGrabs >= K.LEDGE_MAX) return;                     // six accroches de suite sans toucher le sol ni être frappé, pas une de plus
    const m = this.main;
    for (const side of [-1, 1]) {
      const ex = side < 0 ? m.x1 : m.x2, d = (f.x - ex) * side;
      if (s === 'air' && !f.glide && f.ctl.lx * side > 0.3) continue;       // stick poussé vers le vide : on s'éloigne, on ne s'accroche pas
      const back = s === 'air' && f.facing === side && f.ctl.lx * side > -0.3;   // dos au rebord, sans ramener le stick vers lui : portée réduite de 40 %
      if (d < (back ? -6 : -10) || d > (back ? 32 : 54) || f.y < -6 || f.y > f.ch.h + 30) continue;
      if (this.fighters.some(o => o !== f && (o.state === 'ledgeup' || o.state === 'ledgeroll') && o.ledgeSide === side)) continue;
      this.grabLedge(f, side);
      return;
    }
  }

  grabLedge(f, side) {
    const ex = side < 0 ? this.main.x1 : this.main.x2;
    for (const o of this.fighters) {            // rebord déjà occupé : l'occupant est délogé
      if (o === f || o.state !== 'ledge' || o.ledgeSide !== side) continue;
      o.ledgeCd = 40; o.invuln = 0; this.setState(o, 'air'); o.x = ex + side * (o.ch.w * 0.3 + 14); o.vx = side * 2.5; o.vy = -4.5; o.jumps = o.ch.airJumps;
    }
    this.setState(f, 'ledge');
    f.ledgeSide = side; f.facing = -side; f.vx = f.vy = f.lvx = f.lvy = 0; f.tumble = false; f.shortHopped = false;
    f.jumps = f.ch.airJumps; f.used = {}; f.airdodged = false; f.freeDodge = false; f.ff = false; f.ledgeNeutral = false; f.wallJumps = 0; f.glideT = 0;
    if (!f.ledgeUsed) { f.invuln = Math.max(f.invuln, K.LEDGE_INV); f.ledgeUsed = true; }
    f.ledgeGrabs++;
    f.x = ex + side * (f.ch.w * 0.3 + 4); f.y = f.ch.h * 0.72;
    this.ev('ledge', ex, 0);
  }
  // Grappin de rebord (ancre, fil) : lancé hors du terrain, face au terrain, il s'accroche au coin s'il est à portée ; le combattant y est ensuite halé.
  tryHook(f, hk) {
    if (f.grounded || f.ledgeGrabs >= K.LEDGE_MAX || f.y < -30) return false;
    for (const side of [-1, 1]) {
      const ex = side < 0 ? this.main.x1 : this.main.x2;
      const out = (f.x - ex) * side;                     // > 0 : hors du terrain de ce côté ; sinon il est passé dessous, tout près du coin
      if (out >= 40 || f.y < 24 ? (out < 2 || f.facing !== -side) : out < -70) continue;   // sous le coin ou juste à côté : peu importe où il regarde
      if (Math.hypot(f.x - ex, f.y - f.ch.h * 0.56) > hk.reach) continue;
      for (const q of this.projs) if (q.owner === f.id && q.zip) q.life = 0;      // le kunai déjà parti sert de grappin
      this.setState(f, 'reel'); f.ledgeSide = side; f.hook = hk; f.vx = f.vy = f.lvx = f.lvy = 0; f.tumble = false; f.ff = false;
      this.ev('hook', ex, 0, side);
      return true;
    }
    return false;
  }

  placeHeld(v) {
    const a = v.grabbedBy;
    let ox = a.facing * (a.ch.w * 0.5 + v.ch.w * 0.5 + 8), oy = 0;
    if (a.state === 'holding' && a.carry) { ox = -a.facing * a.ch.w * 0.1; oy = -a.ch.h * 0.78; }
    if (a.reel && a.state === 'holding') {     // grappin : la cible est treuillée jusqu'à Tic
      const r = a.reel, k = Math.min(1, a.t / r.n), e = k * k * (3 - 2 * k);
      v.x = lerp(r.x, a.x + ox, e); v.y = lerp(r.y, a.y, e) - Math.sin(k * Math.PI) * 14; v.grounded = false; v.plat = null;
      if (k >= 1) { a.reel = null; this.ev('grab', v.x, v.y - v.ch.h / 2); } else return;
    }
    if (a.state === 'throw') {
      const k = Math.min(1, a.t / 12);
      if (a.throwDir === 'b') ox = lerp(ox, -ox, k);
      else if (a.throwDir === 'u') oy = -a.ch.h * 0.7 * k;
      else if (a.throwDir === 'cmd' && a.cmd.far) { ox = a.farX - a.x; oy = a.farY - a.y - 26 * easeOutQ(k); }   // poigne spectrale : soulevée là où elle a été prise
      else if (a.throwDir === 'cmd' && a.cmd.chew) { const e = easeOutQ(Math.min(1, a.t / 8)); ox = lerp(ox, a.facing * a.ch.w, e); oy = (v.ch.h * 0.4 - a.ch.h * 0.78) * e; v.eat = 0.8 * e; if (a.t >= 8) v.hidden = true; }   // gueule : aspirée puis enfermée dans la bouche
      else if (a.throwDir === 'cmd') { oy = -a.ch.h * 0.85 * Math.sin(k * Math.PI * 0.75); ox *= 1 - 0.5 * k; }
    }
    v.x = a.x + ox; v.y = a.y + oy; v.facing = -a.facing; v.vx = v.vy = v.lvx = v.lvy = 0;
    v.grounded = a.grounded; v.plat = a.plat;
    if (a.state === 'throw' && a.throwDir === 'cmd' && a.cmd.far) { v.grounded = false; v.plat = null; }
  }

  // ------------------------------------------------ coups
  hittable(v) {
    const s = v.state;
    return !(s === 'dead' || s === 'respawn' || v.intang || v.invuln > 0);
  }
  overlap(hx, hy, r, v) {
    let hw = v.ch.w / 2, h = v.low ? v.ch.h * v.low : v.crouch ? v.ch.h * 0.65 : v.ch.h;
    if (v.lying) { hw = v.ch.h * 0.45; h = v.ch.h * 0.32; }
    const cx = clamp(hx, v.x - hw, v.x + hw), cy = clamp(hy, v.y - h, v.y);
    return (hx - cx) * (hx - cx) + (hy - cy) * (hy - cy) <= r * r;
  }
  resolveHits() {
    const evs = [], cs = [];
    for (const a of this.fighters) {
      if (a.state !== 'attack' || !a.move) continue;
      const t = a.mt;
      for (const p of a.move.parts) {
        if (p.fxOnly || t < p.s || t > p.e || (p.heat && a.heat <= 0)) continue;
        cs.length = 0;
        partCircles(a.ch, p, t, cs);
        if (p.e > p.s && t > p.s && p.sw.limb !== 'fx') partCircles(a.ch, p, t - 0.5, cs);
        for (const v of this.fighters) {
          if (v === a || !this.hittable(v) || (p.groundOnly && !v.grounded) || (p.airOnly && v.grounded)) continue;
          const key = v.id + ':' + p.g;
          if (a.hitIds[key]) continue;
          let hit = null, tip = true;
          for (const c of cs) {
            const hx = a.x + c.x * a.facing, hy = a.y - c.y;
            if (this.overlap(hx, hy, c.r, v)) { if (!hit) hit = [hx, hy]; if (!c.tip) tip = false; }
          }
          if (hit) {
            a.hitIds[key] = 1;
            let mul = a.dmgMul; tip = tip && !!a.ch.tipper && !p.grab;
            if (a.ch.tipper && p.sw.limb === 'wpn') mul *= tip ? a.ch.tipper : 0.94;   // pointe de la lame : plus fort ; près de la garde : plus faible
            if (a.ch.heat) mul *= 1 + 0.08 * a.heat / 100;
            evs.push({ a, v, p, mul, tip, x: clamp(hit[0], v.x - v.ch.w / 2, v.x + v.ch.w / 2), y: clamp(hit[1], v.y - v.ch.h, v.y), mv: a.move });
          }
        }
      }
    }
    // Deux coups au sol qui se rencontrent sans toucher personne : ils s'annulent (ou le plus fort passe).
    const fs = this.fighters;
    for (let i = 0; i < fs.length; i++) for (let j = i + 1; j < fs.length; j++) {
      const a = fs[i], b = fs[j];
      if (!a.grounded || !b.grounded || a.state !== 'attack' || b.state !== 'attack' || a.move.air || b.move.air || a.move.noClank || b.move.noClank || a.armor || b.armor) continue;
      if (evs.some(e => (e.a === a && e.v === b) || (e.a === b && e.v === a))) continue;
      const ca = this.activeCircles(a), cb = this.activeCircles(b); let hit = null;
      for (const p of ca) { for (const q of cb) if (Math.hypot(p.x - q.x, p.y - q.y) < p.r + q.r) { hit = [p, q]; break; } if (hit) break; }
      if (!hit) continue;
      const da = hit[0].dmg, db = hit[1].dmg, mx = (hit[0].x + hit[1].x) / 2, my = (hit[0].y + hit[1].y) / 2;
      if (da <= db + 9) this.rebound(a, da); else a.hitlag = 5;
      if (db <= da + 9) this.rebound(b, db); else b.hitlag = 5;
      this.ev('clank', mx, my, Math.max(da, db));
    }
    for (const e of evs) if (e.a.state === 'attack' && e.a.move === e.mv) {
      const st = e.v.state;
      this.applyHit(e.a, e.v, e.p, e.mul, e.x, e.y, null, e.mv);
      if (e.tip && e.v.state === 'hitstun' && st !== 'shield') this.ev('tip', e.x, e.y, 0, e.a.facing);
    }
  }
  activeCircles(a) {
    const out = [];
    if (a.state !== 'attack' || !a.move) return out;
    for (const p of a.move.parts) {
      if (p.fxOnly || p.grab || a.mt < p.s || a.mt > p.e || (p.heat && a.heat <= 0)) continue;
      const cs = []; partCircles(a.ch, p, a.mt, cs);
      for (const c of cs) out.push({ x: a.x + c.x * a.facing, y: a.y - c.y, r: c.r, dmg: p.dmg * a.dmgMul });
    }
    return out;
  }
  rebound(f, dmg) {
    f.lag = clamp(Math.round(9 + dmg), 12, 28); f.vx = -f.facing * 2.5; f.hitlag = 6; this.setState(f, 'rebound');
  }

  applyHit(a, v, h, mul, hx, hy, proj, mv) {
    let dmg = h.dmg * mul;
    if (a.ch.rage && !h.grab) dmg *= 1 + a.ch.rage * Math.min(a.pct, 120) / 120;      // berserker : plus il est blessé, plus il frappe fort
    if (mv && mv.name === 'counterAtk') dmg = Math.max(dmg, a.counterDmg || 0);
    const kd = a.ch.look.kind, sw = h.sw;
    this.el = proj ? proj.kind : !sw ? 'blunt' : sw.magic ? (a.ch.heat ? 'fire' : kd === 'bird' ? 'wind' : 'magic') : sw.limb === 'wpn' && !a.ch.blunt ? 'slash' : 'blunt';
    const sKey = proj ? 'proj:' + proj.kind : mv ? mv.name : null;
    if (sKey && !h.grab) dmg *= this.staleMul(a, sKey);
    const dirx = proj ? (proj.orbit ? sgn(v.x - a.x) || a.facing : sgn(proj.vx) || sgn(v.x - proj.x) || a.facing)
      : h.dir === 'back' ? -a.facing : h.dir === 'away' ? (sgn(v.x - a.x) || a.facing) : h.dir === 'in' ? (sgn(a.x - v.x) || -a.facing) : a.facing;
    if (v.state === 'held' && v.grabbedBy !== a) return;
    let kdmg = 0;
    if (a.honed && !proj && !h.grab && !h.nh && dmg > 0) { kdmg = dmg * (a.ch.honeKb || 1); dmg *= a.ch.hone || 1.4; a.honed = 0; this.ev('honehit', hx, hy, 0, dirx); }   // lame affûtée : le coup d'épée suivant éjecte plus fort (et blesse moins), une fois
    if (proj && proj.wind) {               // bourrasque : pousse sans blesser
      const vs = v.state;
      if (vs === 'ledge' || vs === 'ledgeup' || vs === 'ledgeroll' || v.armor) return;
      v.lvx += dirx * proj.wind * (v.grounded ? 1.5 : 1); if (!v.grounded) v.vy = Math.min(v.vy, 1) - 1.5;
      this.ev('wind', hx, hy, 0, dirx);
      return;
    }
    const hl = Math.min(30, Math.floor((dmg * 0.65 + 6) * (h.hl || 1)));
    // contre
    if (!h.grab && v.state === 'attack' && v.move && v.move.counter && v.mt >= v.move.counter[0] && v.mt <= v.move.counter[1]) {
      v.counterDmg = dmg * 1.3; v.facing = sgn(a.x - v.x) || v.facing;
      this.startMove(v, 'counterAtk'); v.invuln = 12; v.hitlag = 10; if (!proj) a.hitlag = 14;
      this.ev('counter', v.x, v.y - v.ch.h / 2);
      return;
    }
    // parade : bouclier relâché dans les 5 images précédant l'impact
    if (!h.grab && v.state === 'shielddrop' && v.t <= 5) {
      this.setState(v, 'ground'); v.hitlag = 3; v.invuln = 8; if (!proj) a.hitlag = hl + 14;
      this.ev('parry', v.x, v.y - v.ch.h / 2);
      return;
    }
    // bouclier
    if (!h.grab && (v.state === 'shield' || v.state === 'shieldstun')) {
      v.shield -= dmg * 1.19 + (h.sd && mv ? h.sd * a.charge / (mv.chargeMax || 60) : 0) + (h.sdf || 0);
      if (v.shield <= 0) { this.shieldBreak(v); return; }
      const shl = Math.max(3, Math.floor(hl * 0.67));
      v.stun = Math.floor(dmg * 0.8 + 3); this.setState(v, 'shieldstun');
      v.vx = dirx * (1.2 + dmg * 0.2); v.hitlag = shl;
      if (!proj) { a.hitlag = shl; if (a.grounded) a.vx -= dirx * 1.4; }
      this.ev('shield', hx, hy);
      return;
    }
    if (h.grab) {
      if (proj || a.state !== 'attack' || a.move !== mv || (!v.grounded && !h.cmd && !h.reel)) return;
      const s = v.state;
      if (s === 'ledge' || s === 'ledgeup' || s === 'ledgeroll' || s === 'holding' || s === 'held' || s === 'throw' || s === 'buried' || v.lying) return;
      a.grabbed = v; a.holdMax = 55 + Math.floor(v.pct * 0.35); a.pummelCd = 0; a.vx = 0; a.carry = false;
      if (h.cmd) { a.cmd = h.cmd; a.throwDir = 'cmd'; a.vy = 0; a.farX = v.x; a.farY = v.y; this.setState(a, 'throw'); if (h.cmd.far) this.ev('tk', v.x, v.y - v.ch.h * 0.5, a.id); }
      else this.setState(a, 'holding');
      a.reel = h.reel ? { t: 0, n: h.reel, x: v.x, y: v.y } : null; if (h.reel) { a.holdMax += h.reel; if (h.dmg) { const dl = h.dmg * K.DMG1V1; v.pct += dl; a.dealt += dl; v.flash = 8; } }
      v.grabbedBy = a; this.setState(v, 'held'); v.vx = v.vy = v.lvx = v.lvy = 0;
      this.placeHeld(v);
      this.ev('grab', v.x, v.y - v.ch.h / 2);
      return;
    }
    if (h.bury && v.grounded && !v.armor && v.state !== 'buried') {       // coup de boule : la cible au sol est plantée dans le terrain
      const dealt = dmg * K.DMG1V1; v.pct += dealt; a.dealt += dealt; v.flash = 8;
      if (v.grabbed) { const q = v.grabbed; q.grabbedBy = null; v.grabbed = null; this.setState(q, q.grounded ? 'ground' : 'air'); }
      v.stun = Math.min(170, 50 + Math.floor(v.pct * 0.55)); this.setState(v, 'buried'); v.vx = v.lvx = v.lvy = 0;
      v.hitlag = hl; a.hitlag = hl; v.lastHit = a.id; v.lastHitT = this.frame;
      if (sKey) this.staleAdd(a, sKey, a.moveSeq);
      this.ev('hit', hx, hy, 60, dirx); this.ev('bury', v.x, v.y);
      return;
    }
    if (h.bubble && !v.armor && v.state !== 'bubble' && v.state !== 'buried' && v.state !== 'held' && v.state !== 'holding') {   // bulle : la cible est enfermée et emportée vers le haut
      const dealt = dmg * K.DMG1V1; v.pct += dealt; a.dealt += dealt; v.flash = 8;
      v.stun = Math.min(h.bubble + 70, h.bubble + Math.floor(v.pct * 0.4)); this.unground(v); v.y -= 2; v.vx *= 0.3; v.vy = -2.5; v.bubbleBy = a.id; this.setState(v, 'bubble'); v.tumble = false; v.ff = false;
      v.hitlag = hl; v.lastHit = a.id; v.lastHitT = this.frame; if (sKey) this.staleAdd(a, sKey, this.frame);
      this.ev('hit', hx, hy, 30, dirx); this.ev('snare', v.x, v.y - v.ch.h * 0.5);
      return;
    }
    if (h.hex && !v.armor) { v.hex = Math.max(v.hex, h.hex); this.ev('curse', v.x, v.y - v.ch.h * 0.6, 3); }
    if (h.doom && !v.armor && !v.doom) { v.doom = { t: h.doom.t, max: h.doom.t, by: a.id, b: h.doom.burst }; this.ev('curse', v.x, v.y - v.ch.h * 0.6, 3); }   // paume différée : la marque est posée
    if (h.trip && !proj && v.grounded && !v.armor && v.state !== 'buried' && v.state !== 'down' && v.state !== 'downbound' && v.state !== 'held' && v.state !== 'holding') {   // fauche : la cible au sol tombe à la renverse
      const dealt = dmg * K.DMG1V1; v.pct += dealt; a.dealt += dealt; v.flash = 8; v.cloak = 0;
      if (v.grabbed) { const q = v.grabbed; q.grabbedBy = null; v.grabbed = null; this.setState(q, q.grounded ? 'ground' : 'air'); }
      this.setState(v, 'downbound'); v.vx = dirx * 3; v.vy = v.lvx = v.lvy = 0; v.tumble = false;
      v.hitlag = hl; a.hitlag = hl; v.lastHit = a.id; v.lastHitT = this.frame; if (sKey) this.staleAdd(a, sKey, a.moveSeq);
      this.ev('hit', hx, hy, 30, dirx); this.ev('bounce', v.x, v.y);
      return;
    }
    if (h.snare && (proj || h.pin) && v.grounded && !v.armor && v.state !== 'stun' && v.state !== 'buried') {   // piège à mâchoires : la cible au sol reste prise par la cheville
      const dealt = dmg * K.DMG1V1; v.pct += dealt; a.dealt += dealt; v.flash = 8;
      if (v.grabbed) { const q = v.grabbed; q.grabbedBy = null; v.grabbed = null; this.setState(q, q.grounded ? 'ground' : 'air'); }
      v.stun = Math.min(h.snare + 50, h.snare + Math.floor(v.pct * 0.3)); this.setState(v, 'stun'); v.snare = true; v.vx = v.lvx = v.lvy = 0;
      v.hitlag = hl; if (!proj) a.hitlag = hl; v.lastHit = a.id; v.lastHitT = this.frame;
      if (sKey) this.staleAdd(a, sKey, proj ? this.frame : a.moveSeq);
      this.ev('hit', hx, hy, 40, dirx); this.ev('snare', v.x, v.y);
      return;
    }
    if (h.daze && v.grounded && !v.armor && !(v.noDaze > 0) && v.state !== 'stun' && v.state !== 'buried' && v.state !== 'held' && v.state !== 'holding') {   // cri strident : la cible au sol reste sonnée sur place
      const dealt = dmg * K.DMG1V1; v.pct += dealt; a.dealt += dealt; v.flash = 8; v.cloak = 0;
      if (v.grabbed) { const q = v.grabbed; q.grabbedBy = null; v.grabbed = null; this.setState(q, q.grounded ? 'ground' : 'air'); }
      v.stun = Math.min(h.daze + 55, h.daze + Math.floor(v.pct * 0.45)); v.noDaze = v.stun + 170; this.setState(v, 'stun');   // puis près de trois secondes à l'abri d'un second étourdissement v.vx = v.lvx = v.lvy = 0;
      v.hitlag = hl; if (!proj) a.hitlag = hl; v.lastHit = a.id; v.lastHitT = this.frame;
      if (sKey) this.staleAdd(a, sKey, proj ? this.frame : a.moveSeq);
      this.ev('hit', hx, hy, 30, dirx); this.ev('daze', v.x, v.y - v.ch.h);
      return;
    }
    if (sKey) this.staleAdd(a, sKey, proj ? this.frame : a.moveSeq);
    const back = !proj && a.ch.backstab && (a.x - v.x) * v.facing < -3;          // coup dans le dos : la cible tourne le dos à l'attaquant
    if (back) dmg *= a.ch.backstab;
    if (!proj && a.cloak > 0) { dmg *= 1.3; a.cloak = 0; this.ev('backstab', hx, hy, 0, dirx); }             // coup porté depuis l'ombre : plus fort, et il redevient visible
    let ang = h.ang, ldir = dirx;
    if (h.radial && !proj) {                      // coup circulaire : on est éjecté dans le prolongement de la lame, selon l'endroit touché
      const rx = v.x - a.x, ry = (a.y - a.ch.h * 0.5) - (v.y - v.ch.h * 0.5);
      ldir = sgn(rx) || a.facing; ang = Math.atan2(ry, Math.abs(rx)) * 180 / Math.PI; if (ang < 0) ang += 360;
    }
    this.launch(a, v, { dmg, kdmg, ang, bkb: h.bkb, kbg: h.kbg, hl: h.hl, link: proj ? null : h.link, curse: h.curse, leech: h.leech }, ldir, hx, hy, !!proj, false);
    if (back) this.ev('backstab', hx, hy, 0, ldir);
    if (!proj && mv && mv.bounceOnHit && a.state === 'attack' && a.move === mv) {
      a.vy = mv.bounceOnHit; a.vx *= 0.3; this.setState(a, 'air');
    }
  }

  staleMul(a, key) {
    let r = 0;
    for (let i = 0; i < a.stale.length; i++) if (a.stale[i] === key) r += STALE[i];
    return r > 0 ? 1 - r : 1.05;
  }
  staleAdd(a, key, seq) {
    if (a.staleSeq === key + seq) return;          // un coup à plusieurs frappes ne compte qu'une fois
    a.staleSeq = key + seq; a.stale.unshift(key); if (a.stale.length > 9) a.stale.length = 9;
  }
  // La cible sortira-t-elle de l'écran si elle ne fait rien ? (pour le zoom du coup fatal)
  predictKO(v) {
    const b = this.stage.blast, m = this.main, g = v.ch.grav, mf = v.ch.fall;
    let x = v.x, y = v.y, lx = v.lvx, ly = v.lvy, vy = 0;
    for (let i = 0; i < v.stun + 20; i++) {
      const sp = Math.hypot(lx, ly); if (sp > 0) { const ns = Math.max(0, sp - K.DECAY); lx *= ns / sp; ly *= ns / sp; }
      if (i >= 1) vy = Math.min(mf, vy + g);
      const py = y; x += lx; y += ly + vy;
      if (py <= 0 && y > 0 && x > m.x1 && x < m.x2) return false;
      if (x < b.l || x > b.r || y > b.b || (y < b.t && i < v.stun)) return true;
    }
    return false;
  }

  launch(a, v, d, dirx, hx, hy, isProj, isThrow) {
    const dealt = d.dmg * K.DMG1V1;
    v.pct += dealt; v.flash = 8; a.dealt += dealt; v.cloak = 0;
    if (a.ch.leech && a !== v) { const hv = dealt * (d.leech || a.ch.leech); a.pct = Math.max(0, a.pct - hv); if (hv >= 0.8) this.ev('leech', a.x, a.y - a.ch.h * 0.5, hv); }   // vol de vie
    if (d.curse) { v.curse = Math.max(v.curse || 0, d.curse); v.curseBy = a.id; this.ev('curse', v.x, v.y - v.ch.h * 0.6, 3); }
    if (a.ch.heat) a.heat = Math.min(100, a.heat + dealt * a.ch.heat);
    if (v.ch.heat) v.heat = Math.min(100, v.heat + dealt * v.ch.heat * 0.5);
    const kd = d.kdmg || d.dmg;                                // dégâts comptés pour l'éjection (lame affûtée : plus que les dégâts infligés)
    let kb = ((v.pct / 10 + v.pct * kd / 20) * 200 / (v.ch.weight + 100) * K.GROW + 18) * d.kbg / 100 + d.bkb;
    kb *= 1 + 0.1 * clamp((a.pct - 35) / 115, 0, 1);        // rage : plus l'attaquant est abîmé, plus il éjecte fort
    if (v.crouch && !isThrow) kb *= 0.85;                    // accroupi : encaisse mieux
    const hl = isThrow ? 0 : Math.min(30, Math.floor((kd * 0.65 + 6) * (d.hl || 1)));
    if (v.armor && !isThrow) {
      if (v.state === 'attack' && v.move && v.move.brace && v.dmgMul < v.move.brace) { v.dmgMul = v.move.brace; this.ev('brace', v.x + v.facing * 30, v.y - v.ch.h * 0.55); }   // aplomb : le coup encaissé renforce la riposte
      v.hitlag = Math.floor(hl / 2); if (!isProj) a.hitlag = hl;
      this.ev('hit', hx, hy, kb * 0.3, dirx);
      return;
    }
    if (v.grabbed) { const g = v.grabbed; g.grabbedBy = null; v.grabbed = null; this.setState(g, g.grounded ? 'ground' : 'air'); }
    let deg = d.ang;
    if (deg === 361) deg = v.grounded ? (kb < 60 ? 0 : kb < 88 ? lerp(0, 40, (kb - 60) / 28) : 40) : 45;
    const ang = deg * D2R;
    let lx = Math.cos(ang) * dirx, ly = -Math.sin(ang), k = kb;
    if (v.grounded && ly > 0.2) { ly = -ly; k *= 0.8; }
    // influence directionnelle : le stick dévie légèrement la trajectoire
    const c = v.ctl, pxp = -ly, pyp = lx;
    const di = clamp(c.lx * pxp + c.ly * pyp, -1, 1) * 0.17, cs = Math.cos(di), sn = Math.sin(di);
    const nlx = lx * cs + pxp * sn, nly = ly * cs + pyp * sn;
    lx = nlx; ly = nly;
    let sp = k * K.LAUNCH;
    if (Math.abs(lx) > 0.42) sp *= c.ly < 0 ? 1 - 0.095 * c.ly : 1 - 0.08 * c.ly;   // stick haut/bas : éjection un peu plus longue/courte
    if (v.state === 'ledge' || v.state === 'ledgeup' || v.state === 'ledgeroll') v.ledgeCd = 30;
    v.lvx = lx * sp; v.lvy = ly * sp; v.vx = 0; v.vy = 0;
    v.stun = Math.max(5, Math.floor(k * K.HITSTUN));
    v.ff = false; v.used = {}; v.airdodged = false; v.freeDodge = false; v.grabbedBy = null; v.shortHopped = false; v.sdi = 0; v.ledgeGrabs = 0;
    this.setState(v, 'hitstun');
    v.tumble = k >= K.TUMBLE;
    if (v.grounded) {
      if (ly > -0.25 && k < 70) { v.lvy = 0; v.tumble = false; }
      else { this.unground(v); v.y -= 1; }
    }
    if (d.link) {                              // coup qui accroche : la cible est ramenée dans l'attaque et suit l'attaquant jusqu'au coup suivant
      const tx = a.x + d.link[0] * a.facing, ty = a.y - d.link[1];
      v.lvx = a.vx + clamp((tx - v.x) * 0.22, -7, 7); v.lvy = a.vy + clamp((ty - (v.y - v.ch.h * 0.5)) * 0.22, -7, 7);
      v.stun = d.link[2]; v.tumble = false;
      if (v.grounded) { if (v.lvy < -1) { this.unground(v); v.y -= 1; } else v.lvy = 0; }
    }
    v.hitlag = hl; if (!isProj && !isThrow) a.hitlag = hl;
    v.lastHit = a.id; v.lastHitT = this.frame; v.lastKb = k;
    this.ev('hit', hx, hy, k, dirx);
    if (k >= 135 && this.predictKO(v)) {                    // coup fatal : arrêt sur image prolongé
      const last = v.stocks <= 1, extra = last ? 34 : 16;
      v.hitlag += extra; if (!isProj && !isThrow) a.hitlag += extra;
      this.ev('finisher', hx, hy, last ? 1 : 0, dirx);
    }
  }

  shieldBreak(v) {
    v.shield = K.SHIELD_MAX * 0.6; v.stun = 190; this.setState(v, 'stun');
    this.ev('break', v.x, v.y - v.ch.h / 2);
  }

  // ------------------------------------------------ projectiles
  // Bouclier frontal (Osgar) : debout, en marche ou accroupi, et pendant les coups qui le tiennent devant.
  guarding(v) {
    if (!v.grounded) return false;
    if (v.state === 'ground') return v.gm !== 'dash' && v.gm !== 'run' && v.gm !== 'turn';
    return v.state === 'attack' && !!v.move && !!v.move.guard && v.mt >= v.move.guard[0] && v.mt <= v.move.guard[1];
  }
  // Fil tendu : le lanceur est tiré d'un trait jusqu'à sa cible et enchaîne (s'il est libre de ses mouvements).
  deflectProj(p, v, df) {                                                        // renvoi d'un projectile par un coup « deflect »
    v.hitlag = Math.max(v.hitlag, 4); this.ev('clank', p.x, p.y, p.dmg + 6);
    if (p.steer || p.orbit || Math.abs(p.vx) < 2) { p.life = 0; return; }        // guidé, en orbite ou immobile : simplement dissipé
    p.zip = null; p.swap = false;                                                // renvoyé, il perd ce qui le liait à son lanceur (fil du kunai, échange de place)
    p.owner = v.id; p.vx = (Math.abs(p.vx) * 1.15 + 1) * (df.both ? -sgn(p.vx) : v.facing); if (p.vy) p.vy = -Math.abs(p.vy) * 0.6;   // both : repart d'où il vient
    p.dmg = Math.round(p.dmg * 12) / 10; p.hit = {}; p.life = Math.max(p.life, 40);
  }
  zipTo(o, v, name) {
    if (!o || !['ground', 'air', 'attack', 'lag', 'helpless'].includes(o.state) || v.state === 'dead' || v.state === 'respawn') return;
    const d = sgn(v.x - o.x) || o.facing;
    this.ev('shade', o.x, o.y - o.ch.h * 0.5, d);
    o.x = v.x - d * (o.ch.w * 0.5 + v.ch.w * 0.5 + 16); o.facing = d; o.vx = o.vy = o.lvx = o.lvy = 0; o.ff = false;
    const sf = v.grounded && v.plat && o.x > v.plat.x1 && o.x < v.plat.x2 ? v.plat : null;                // cible au sol : il arrive les pieds sur le même sol ; sinon il surgit en l'air à sa hauteur
    if (sf) { o.y = v.y; o.grounded = true; o.plat = sf; } else { o.y = v.y - 2; this.unground(o); }
    this.startMove(o, name); o.moveAir = !sf;
    this.ev('shade', o.x, o.y - o.ch.h * 0.5, d);
  }
  spawnProj(f, p, mul) {
    const pr = {
      owner: f.id, x: f.x + p.x * f.facing, y: f.y - p.y * (f.ch.h / 92), vx: p.vx * f.facing * (mul || 1), vy: p.vy || 0,
      r: p.r, life: p.life, dmg: p.dmg, ang: p.ang, bkb: p.bkb, kbg: p.kbg, kind: p.kind, t: 0, g: 0, dir: 'face',
      grav: p.grav || 0, stick: !!p.stick, arm: p.arm || 0, wind: p.wind || 0, pierce: !!p.pierce, stuck: null, hit: p.pierce ? {} : null, boom: p.boom || 0, v0: p.vx * f.facing, back: false,
    };
    pr.snare = p.snare || 0; if (p.held) f.heldP = pr; pr.swap = !!p.swap; pr.crash = !!p.crash;
    pr.orbit = p.orbit ? { r: p.orbit.r, w: p.orbit.w * f.facing, a: f.facing > 0 ? -0.5 : Math.PI + 0.5 } : null;   // satellite : tourne autour de son lanceur                       // arme lancée : sa main reste vide tant qu'elle vole
    pr.groundOnly = !!p.groundOnly; pr.solid = !!p.solid; pr.touch = p.touch || 0; pr.drag = p.drag || 0; pr.fuse = !!p.fuse; pr.roll = !!p.roll; pr.zip = p.zip || null; pr.pulse = p.pulse || null; pr.bubble = p.bubble || 0; pr.hex = p.hex || 0;
    pr.burst = p.burst || null; pr.rehit = p.rehit || 0; pr.curse = p.curse || 0; pr.home = p.home || 0; pr.bounce = p.bounce || 0; pr.spin = p.spin || 0;
    if (p.ground) {                                                          // surgit du sol devant le lanceur : il faut un sol à cet endroit
      let best = null; for (const sf of this.surfaces) if (pr.x >= sf.x1 && pr.x <= sf.x2 && sf.y >= f.y - 40 && sf.y <= f.y + 90 && (!best || sf.y < best.y)) best = sf;
      if (!best) { this.ev('fizz', pr.x, f.y - 20); return null; }
      pr.y = best.y - p.y; pr.gy = best.y; pr.vx = 0; pr.face = f.facing;
    }
    if (p.uniq) for (const q of this.projs) if (q.owner === f.id && q.kind === p.kind) q.life = 0;
    this.projs.push(pr);
    this.ev('shoot', f.x, f.y - f.ch.h / 2);
    return pr;
  }
  stepProjs() {
    const m = this.main;
    for (const p of this.projs) {
      p.t++; p.life--;
      if (p.steer) { const o = this.fighters[p.owner]; if (o.state !== 'attack' || o.steerP !== p) p.life = 0; }
      if (p.fin && p.life <= 5) { Object.assign(p, p.fin, { rehit: 0, hit: {}, fin: null }); }      // dernier souffle de la colonne : il éjecte
      if (p.rehit && p.hit && p.t % p.rehit === 0) p.hit = {};
      if (p.fuse && p.burst && (p.life <= 0 || (p.touch && p.t >= p.touch && this.fighters.some(v => v.id !== p.owner && this.hittable(v) && this.overlap(p.x, p.y, p.r, v))))) { const b = p.burst; Object.assign(p, b, { vx: 0, vy: 0, grav: 0, hit: {}, t: 0, pierce: true, burst: null, fuse: false, stick: false, stuck: null, roll: false, arm: 0 }); if (b.lift) p.y -= b.lift; if (!b.quiet) this.ev('blast', p.x, p.y, p.r); }   // mèche consumée, ou un adversaire le touche : il saute
      if (p.mud) for (const v of this.fighters) if (v.id !== p.owner && v.grounded && Math.abs(v.x - p.x) < p.r + 8 && Math.abs(v.y - (p.y + p.r * 0.55)) < 16) v.mud = 3;   // flaque de boue : qui marche dedans s'englue
      if (p.pulse && p.t > 0 && p.t % p.pulse.every === 0 && p.life > 0) {                           // chaudron : il crache un bouillon à intervalles réguliers
        const b = p.pulse.burst; this.projs.push(Object.assign({ owner: p.owner, x: p.x, y: p.y - (b.lift || 0), vx: 0, vy: 0, t: 0, g: 0, dir: 'face', grav: 0, stick: false, arm: 0, wind: 0, pierce: true, stuck: null, hit: {}, boom: 0, v0: 0, back: false }, b));
        this.ev('blast', p.x, p.y - (b.lift || 0), b.r);
      }
      if (p.life > 0 && p.dmg > 0) for (const v of this.fighters) {              // aimant : absorbe les projectiles adverses et soigne
        const ab = v.state === 'attack' && v.move && v.move.absorb;
        if (!ab || v.id === p.owner || v.mt < ab.s || v.mt > ab.e || Math.hypot(p.x - v.x, p.y - (v.y - v.ch.h * 0.5)) > ab.r + p.r) continue;
        v.pct = Math.max(0, v.pct - p.dmg * 1.6); p.life = 0; this.ev('heal', v.x, v.y - v.ch.h * 0.5); break;
      }
      if (p.life > 0 && p.dmg > 0 && !p.stuck) for (const v of this.fighters) {  // bâton en travers : renvoie les projectiles adverses vers l'envoyeur
        const df = v.state === 'attack' && v.move && v.move.deflect;
        if (!df || v.id === p.owner || v.mt < df.s || v.mt > df.e) continue;
        const dy = p.y - (v.y - v.ch.h * 0.45), far = sx => Math.hypot(p.x - v.x - sx * df.x, dy) > df.r + p.r;
        if (far(v.facing) && (!df.both || far(-v.facing))) continue;              // both : le bâton couvre aussi le dos
        this.deflectProj(p, v, df); break;
      }
      if (p.stuck) {
        p.x += p.stuck.vx;
        if (p.x < p.stuck.x1 || p.x > p.stuck.x2) p.stuck = null;
      } else if (p.orbit) {
        const o = this.fighters[p.owner], q = p.orbit;
        if (o.state === 'dead' || o.state === 'respawn') { p.life = 0; continue; }
        q.a += q.w; p.x = o.x + Math.cos(q.a) * q.r; p.y = o.y - o.ch.h * 0.5 + Math.sin(q.a) * q.r * 0.6;
      } else {
        const py = p.y;
        if (p.grav) p.vy += p.grav;
        if (p.drag) { p.vx *= p.drag; if (Math.abs(p.vx) < 0.4) p.vx = 0; }       // freiné : il finit par rester sur place
        if (p.home) {                                 // feu follet : dérive vers l'adversaire le plus proche
          let tg = null, bd = 1e9; for (const v of this.fighters) { if (v.id === p.owner || v.state === 'dead' || v.state === 'respawn') continue; const d = Math.hypot(v.x - p.x, v.y - v.ch.h * 0.5 - p.y); if (d < bd) { bd = d; tg = v; } }
          if (tg) { const sp = Math.abs(p.v0); p.vx = approach(p.vx, (tg.x - p.x) / bd * sp, p.home); p.vy = approach(p.vy, (tg.y - tg.ch.h * 0.5 - p.y) / bd * sp, p.home); }
        }
        if (p.boom && p.t > p.boom) {                 // boomerang : ralentit, repart vers son lanceur, peut retoucher
          const o = this.fighters[p.owner];
          if (!p.back) { p.vx -= p.v0 * 0.09; if (p.vx * p.v0 <= 0) { p.back = true; p.hit = {}; } }
          else { const tx = o.x - p.x, ty = (o.y - o.ch.h * 0.5) - p.y, d = Math.hypot(tx, ty) || 1, sp = Math.abs(p.v0); p.vx = approach(p.vx, tx / d * sp, 1.4); p.vy = approach(p.vy, ty / d * sp, 1.4); if (d < 34) p.life = 0; }
        }
        p.x += p.vx; p.y += p.vy;
        if (p.bounce && p.vy > 0) for (const sf of this.surfaces) {   // ricochet : rebondit sur le sol, un peu moins haut à chaque fois
          if (py <= sf.y + 0.01 && p.y >= sf.y - p.r * 0.5 && p.x >= sf.x1 && p.x <= sf.x2) { p.y = sf.y - p.r * 0.5; p.vy = -Math.max(3.2, p.vy * 0.78); p.bounce--; if (p.bounce < 1) p.grav *= 1.6; this.ev('land', p.x, sf.y); break; }
        }
        if (p.roll && p.vy >= 0) for (const sf of this.surfaces) {     // roule : il suit le sol, et tombe au bout
          if (py <= sf.y - p.r * 0.8 + 0.01 + p.vy && p.y >= sf.y - p.r * 0.8 && p.x >= sf.x1 && p.x <= sf.x2) { p.y = sf.y - p.r * 0.8; p.vy = 0; break; }
        }
        if (p.crash && p.burst && p.vy > 0) for (const sf of this.surfaces) {   // se brise au sol : devient son éclat
          if (py <= sf.y + 0.01 && p.y >= sf.y - 4 && p.x >= sf.x1 && p.x <= sf.x2) { const b = p.burst; if (b.mud) for (const q of this.projs) if (q !== p && q.mud && q.owner === p.owner) q.life = 0;   // une seule flaque à la fois
            Object.assign(p, b, { y: sf.y - b.r * 0.55, vx: 0, vy: 0, grav: 0, hit: {}, t: 0, pierce: true, burst: b.then || null, fuse: !!b.then, crash: false }); this.ev(b.mud ? 'splash' : 'blast', p.x, b.mud ? sf.y : p.y, p.r); break; }
        }
        if (p.stick && p.vy > 0) for (const sf of this.surfaces) {
          if (py <= sf.y + 0.01 && p.y >= sf.y && p.x >= sf.x1 && p.x <= sf.x2) { p.y = sf.y; p.vx = p.vy = 0; p.stuck = sf; this.ev('land', p.x, p.y); break; }
        }
      }
      if (!p.stuck && !p.ghost && p.x > m.x1 && p.x < m.x2 && p.y > 2 && p.y < this.under(p.x)) p.life = 0;
      if (p.life <= 0) continue;
      for (const q of this.projs) {
        if (q === p || q.owner === p.owner || q.life <= 0 || p.solid || q.solid || Math.hypot(p.x - q.x, p.y - q.y) > p.r + q.r) continue;
        if (q.dmg <= p.dmg + 9) q.life = 0; if (p.dmg <= q.dmg + 9) p.life = 0;
        this.ev('clank', (p.x + q.x) / 2, (p.y + q.y) / 2, Math.max(p.dmg, q.dmg));
      }
      if (p.life <= 0) continue;
      for (const a of this.fighters) {
        if (a.id === p.owner || p.life <= 0 || p.solid) continue;                // solide (baril) : aucun coup ne l'entame
        for (const c of this.activeCircles(a)) {
          if (Math.hypot(p.x - c.x, p.y - c.y) > p.r + c.r || c.dmg + 9 < p.dmg) continue;
          const df = a.move && a.move.deflect;                                   // le coup qui renvoie garde la priorité sur la simple annulation
          if (df && a.mt >= df.s && a.mt <= df.e && p.dmg > 0 && !p.stuck) { this.deflectProj(p, a, df); break; }
          p.life = 0; a.hitlag = Math.max(a.hitlag, 3); this.ev('clank', p.x, p.y, p.dmg); break;
        }
      }
      if (p.life <= 0) continue;
      if (!p.stuck && p.vx) for (const v of this.fighters) {                     // bouclier tenu devant soi : arrête ce qui arrive de face
        if (v.id === p.owner || !v.ch.frontGuard || !this.guarding(v) || (p.x - v.x) * v.facing <= 0 || p.vx * v.facing >= 0 || !this.overlap(p.x, p.y, p.r + 6, v)) continue;
        p.life = 0; v.vx -= v.facing * 1.6; this.ev('guard', p.x, p.y, v.facing); break;
      }
      if (p.life <= 0) continue;
      for (const v of this.fighters) {
        if (v.id === p.owner || !this.hittable(v) || p.t < p.arm || (p.groundOnly && !v.grounded)) continue;
        if (p.pierce) {
          if (!p.hit[v.id] && this.overlap(p.x, p.y, p.r, v)) { p.hit[v.id] = 1; this.applyHit(this.fighters[p.owner], v, p, 1, v.x, v.y - v.ch.h * 0.5, p, null); }
          continue;
        }
        if (this.overlap(p.x, p.y, p.r, v)) {
          this.applyHit(this.fighters[p.owner], v, p, 1, p.x, p.y, p, null);
          if (p.swap) this.swapPlaces(this.fighters[p.owner], v);
          if (p.zip && this.fighters[p.owner].ch.moves[p.zip]) this.zipTo(this.fighters[p.owner], v, p.zip);
          if (p.kind === 'mine') this.ev('blast', p.x, p.y, 40);
          if (p.kind === 'trap') this.ev('snap', p.x, p.y);
          if (p.burst && !(v.noBurst > 0)) { v.noBurst = p.burst.cd || 0; Object.assign(p, p.burst, { vx: 0, vy: 0, grav: 0, hit: { [v.id]: 1 }, t: 0, pierce: true, burst: null }); this.ev('blast', p.x, p.y, p.r); break; }
          p.life = 0; break;
        }
      }
    }
    this.projs = this.projs.filter(p => p.life > 0);
  }

  // ------------------------------------------------ sorties de terrain
  checkBlast() {
    const b = this.stage.blast;
    for (const f of this.fighters) {
      const s = f.state;
      if (s === 'dead' || s === 'respawn' || s === 'held') continue;
      if (f.x < b.l || f.x > b.r || f.y > b.b || (f.y < b.t && s === 'hitstun')) this.ko(f);
    }
    if (!this.over && this.fighters.filter(q => q.stocks > 0).length <= 1) this.finish(false);
  }
  ko(f) {
    const b = this.stage.blast;
    this.ev('ko', clamp(f.x, b.l, b.r), clamp(f.y, b.t, b.b), f.id);
    f.stocks--; f.falls++;
    f.koBy = -1;
    if (f.lastHit !== null && this.frame - f.lastHitT < 600) { const kl = this.fighters[f.lastHit]; kl.kos++; kl.koT = this.frame; f.koBy = kl.id; }
    if (f.grabbed) { const g = f.grabbed; g.grabbedBy = null; f.grabbed = null; this.setState(g, g.grounded ? 'ground' : 'air'); }
    this.setState(f, 'dead');
    f.pct = 0; f.sips = 0; f.honed = 0; f.vx = f.vy = f.lvx = f.lvy = 0; f.lastHit = null; f.hitlag = 0; f.grounded = false; f.plat = null; f.tumble = false; f.stale = [];
    f.cloak = 0; f.hex = 0; f.haste = 0; f.mud = 0; f.doom = null; f.heat *= 0.5; f.curse = 0; f.store = 0; f.carry = false; f.mark = null; f.steerP = null; f.reel = null; f.noBurst = 0; f.noDaze = 0;
  }
  finish(timeout) {
    if (this.over) return;
    const rank = this.fighters.slice().sort((p, q) => (q.stocks - p.stocks) || (p.pct - q.pct));
    const a = rank[0], b = rank[1];
    const tied = b ? rank.filter(q => q.stocks === a.stocks && (!timeout || Math.abs(q.pct - a.pct) < 0.05)) : [a];
    if (tied.length > 1 && !this.sudden) { this.suddenDeath(tied); return; }
    this.over = true; this.overT = 0; this.timeout = timeout;
    this.winner = tied.length > 1 ? -1 : a.id;
    this.ev('end', 0, 0);
  }
  // Égalité : les ex æquo reviennent à 300 %, une seule vie, sans chrono.
  suddenDeath(tied) {
    this.sudden = true; this.timeLimit = 0; this.timeLeft = 0; this.intro = 130; this.banner = 130; this.projs = [];
    for (const f of this.fighters) {
      f.grabbed = null; f.grabbedBy = null; f.hitlag = 0; f.frozen = false; f.heat = 0;
      if (!tied.includes(f)) { f.stocks = 0; this.setState(f, 'dead'); continue; }
      f.stocks = 1; f.pct = 300; f.x = this.stage.spawn[f.id % 4]; f.y = 0; f.vx = f.vy = f.lvx = f.lvy = 0;
      f.grounded = true; f.plat = this.main; f.facing = f.x <= 0 ? 1 : -1; f.invuln = 0; f.shield = K.SHIELD_MAX; f.stale = [];
      this.setState(f, 'ground');
    }
    this.ev('sudden', 0, 0);
  }
  respawn(f) {
    this.setState(f, 'respawn');
    f.x = this.stage.spawn[f.id % 4] * 0.4; f.y = -600; f.vx = f.vy = 0; f.invuln = 110;
    f.shield = K.SHIELD_MAX; f.facing = f.x <= 0 ? 1 : -1; f.used = {}; f.airdodged = false; f.freeDodge = false; f.jumps = f.ch.airJumps;
  }
}
