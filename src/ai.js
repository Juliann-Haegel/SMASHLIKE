'use strict';
// ============================================================
//  ÉCLATS — adversaire contrôlé par l'ordinateur (niveaux 1 à 9)
// ============================================================
class AI {
  constructor(level) {
    this.lv = level; this.raw = blankRaw(); this.cd = 0; this.shieldT = 0; this.jumpHold = 0;
    this.seen = -1; this.rollNext = 0; this.ledgeDelay = 20; this.spHold = 0; this.egT = 0; this.egSide = 0;
    this.dis = false; this.esc = 0; this.escT = 0; this.escSide = 1; this.seenA = -1; this.seenP = null; this.offT = 0; this.offSide = 1; this.jug = 0; this.pct0 = 0;
  }
  // Coups propres à chaque personnage. Renvoie true si une action a été choisie.
  kit(g, f, o, r, adx, dy, dir, p, oOff) {
    const id = f.ch.id, ady = Math.abs(dy), own = k => g.projs.find(q => q.owner === f.id && q.kind === k && q.life > 0);
    const sp = (lx, ly, cd, hold) => { r.lx = lx; r.ly = ly; r.special = true; this.cd = cd; this.spHold = hold || 0; return true; };
    if (f.grounded && f.ch.moves.uspecial.groundVersion && adx < 58 && dy > -70 && dy < 26 && o.state !== 'shield' && o.invuln <= 0 && rnd() < p * ((o.x - f.x) * f.facing < 0 ? 0.09 : 0.035)) return sp(dir * 0.6, -1, 50);   // spécial haut lancé du sol : toupie sur place, surtout si l'adversaire est dans son dos
    if (id === 'kael') {
      if (o.state === 'shield' && adx > 70 && adx < 135 && ady < 40 && rnd() < p * 0.5) return sp(dir * 0.3, 0, 100, 80);          // estoc à pleine charge sur un bouclier
      if (adx > 110 && adx < 210 && ady < 40 && rnd() < p * 0.05) return sp(dir * 0.3, 0, 60, 8 + Math.floor(rnd(34)));
      if (f.grounded && o.grounded && adx > 45 && adx < 100 && ady < 36 && o.state !== 'shield' && rnd() < p * 0.09) return sp(dir, 0, 14);        // volte : premier coup, la suite s'enchaîne d'elle-même
    } else if (id === 'tonk') {
      if (adx > 60 && adx < 230 && ady < 50 && (o.state === 'shield' ? rnd() < p * 0.5 : rnd() < p * 0.05)) return sp(dir, 0, 50);   // étau
      if (adx > 190 && adx < 470 && dy > -90 && dy < 60 && rnd() < p * 0.06) return sp(dir * 0.3, 0, 50, 22 + Math.round(clamp((adx - 225) / 250, 0, 1) * 45));                           // rocher en cloche
    } else if (id === 'vif') {
      const front = (f.x - o.x) * o.facing > 0;                                                                                       // l'adversaire la regarde
      if (f.grounded && o.grounded && adx > 95 && adx < 150 && ady < 30 && front && (o.snare ? rnd() < p * 0.8 : o.state !== 'shield' && rnd() < p * 0.09)) return sp(dir, 0, 46);   // pas de l'ombre : ressort dans son dos
      if (f.grounded && adx > 230 && !own('trap') && rnd() < p * 0.07) return sp(0, 1, 30);                                           // piège posé à distance
      if (adx > 110 && adx < 300 && ady < 60 && !own('dagger') && rnd() < p * 0.07) return sp(dir * 0.3, 0, 30);                     // dague boomerang
    } else if (id === 'nova') {
      const sat = own('sat');
      if (!sat && adx > 150 && rnd() < p * 0.06) return sp(dir, 0, 40);                                                               // satellite mis en orbite à distance
      if (sat && sat.t > 30 && adx > 130 && adx < 430 && ady < 34 && rnd() < p * 0.12) return sp(dir, 0, 30);                        // … puis tiré quand la cible est en face
      if (adx > 80 && adx < 200 && ady < 80 && !oOff && rnd() < p * 0.1) return sp(dir * 0.3, 1, 50);                                 // puits
    } else if (id === 'braise') {
      if (f.heat >= 100 && adx < 125 && ady < 95 && rnd() < p * 0.7) return sp(0, 1, 50);                                             // déflagration
      if (adx < 78 && ady < 40 && rnd() < p * 0.09) return sp(dir * 0.3, 0, 40);
      if (f.heat >= 30 && adx > 130 && adx < 280 && ady < 40 && rnd() < p * 0.08) return sp(dir, 0, 60);                              // crochet-fusée
      if (f.heat >= 35 && f.heat < 100 && adx > 60 && adx < 165 && ady < 45 && rnd() < p * 0.08) return sp(0, 1, 60);              // souffle de flammes                                                      // rafale de poings
    } else if (id === 'brak') {
      const full = f.store >= 110;
      if (full && adx < 125 && ady < 45 && rnd() < p * 0.5) return sp(dir * 0.3, 0, 50);                                             // poing en réserve
      if (!full && (adx > 330 || oOff) && rnd() < p * 0.1) return sp(0, 0, 20);                                                      // charge le moulinet à distance
      if (adx < 100 && ady < 40 && o.grounded && rnd() < p * 0.07) return sp(dir, 0, 60);                                            // coup de boule
      if (adx > 50 && adx < 135 && ady < 30 && o.grounded && rnd() < p * 0.05) return sp(0, 1, 50);                                  // tambour
    } else if (id === 'garok') {
      if (!f.haste && f.grounded && (adx > 260 || oOff) && rnd() < p * 0.06) return sp(0, 1, 90);                                     // jeu de jambes, quand il a le temps
      if (o.grounded && adx > 110 && adx < 420 && ady < 40 && rnd() < p * 0.07) return sp(0, 0, 45);                                  // secousse au sol
      if (adx > 110 && adx < 260 && ady < 36 && o.grounded && rnd() < p * 0.05) return sp(dir, 0, 80);                               // charge blindée
    } else if (id === 'rotin') {
      if (g.projs.some(q => q.owner !== f.id && q.dmg > 0 && !q.stuck && Math.abs(q.x - f.x) < 130 && Math.abs(q.y - (f.y - 45)) < 60 && sgn(q.vx) === sgn(f.x - q.x)) && rnd() < p * 0.5) return sp(0, 1, 40, 24);   // moulinet : renvoie le projectile
      if (adx > 170 && adx < 400 && ady < 40 && rnd() < p * 0.06) return sp(0, 0, 50);                                                // javelot
      if (adx > 90 && adx < 225 && ady < 30 && o.grounded && f.grounded && rnd() < p * 0.08) return sp(dir, 0, 60);                   // grande fauche
      if (adx < 90 && ady < 50 && rnd() < p * 0.06) return sp(0, 1, 60, 20 + Math.floor(rnd(30)));                                     // moulinet tenu au contact
    } else if (id === 'mio') {
      if (adx > 150 && adx < 330 && ady < 50 && rnd() < p * 0.07) return sp(dir, 0, 40);                                              // étincelle
      if (adx > 240 && rnd() < p * 0.018) return sp(0, 0, 90);                                                                        // éclat guidé
      if (adx > 96 && adx < 148 && dy > -30 && dy < 50 && (o.state === 'shield' ? rnd() < p * 0.5 : rnd() < p * 0.06)) return sp(0, 1, 60);   // poigne spectrale, surtout sur un bouclier
    } else if (id === 'tic') {
      if (!f.mark && f.x > g.main.x1 + 160 && f.x < g.main.x2 - 160 && rnd() < p * 0.03) return sp(0, 0, 30);                                    // pose un repère
      if (adx > 105 && adx < 185 && ady < 34 && rnd() < p * 0.04) return sp(dir, 0, 70);                                              // grappin
    } else if (id === 'osgar') {
      const wind = o.state === 'attack' && o.move && o.move.parts.length && o.mt <= o.move.parts[0].s;
      if (wind && adx < 100 && ady < 55 && rnd() < p * 0.3) return sp(0, 1, 60);                                                      // tas d'os : s'effondre sous le coup, se relève en frappant
      if (adx > 190 && adx < 350 && dy > -80 && dy < 50 && !own('axe') && rnd() < p * 0.07) return sp(dir * 0.3, 0, 50);             // hache en cloche
      if (adx > 110 && adx < 250 && ady < 36 && o.grounded && rnd() < p * 0.05) return sp(dir, 0, 70);                               // charge au bouclier
    } else if (id === 'morvane') {
      const ox = o.x + o.vx * 20;                                                                                                     // où sera l'adversaire quand la main surgira
      if (Math.abs(ox - f.x - dir * 180) < 34 && ady < 50 && o.grounded && rnd() < p * 0.3) return sp(dir, 0, 30);                    // main d'os sous les pieds de l'adversaire
      if (adx > 140 && !own('wisp') && !(o.curse >= 60) && rnd() < p * 0.12) return sp(dir * 0.3, 0, 30);                                // feu follet
      if (adx > 210 && !own('skull') && rnd() < p * 0.06) return sp(0, 1, 30);                                                        // crâne veilleur
    } else if (id === 'zig') {
      if (adx < 62 && ady < 36 && o.grounded && (o.state === 'shield' ? rnd() < p * 0.5 : rnd() < p * (f.pct > 40 ? 0.1 : 0.05))) return sp(0, 0, 50, Math.floor(rnd(12)));   // morsure : passe la garde et rend des forces
      if (f.grounded && o.grounded && adx > 62 && adx < 150 && ady < 36 && o.vx * dir < -2.5 && rnd() < p * 0.09) return sp(dir * 0.3, 0, 60, 16 + Math.floor(rnd(30)));   // l'adversaire accourt : il l'attend gueule ouverte
      const shot = g.projs.some(q => q.owner !== f.id && q.dmg > 0 && Math.abs(q.x - f.x) < 190 && Math.abs(q.y - (f.y - 60)) < 34 && sgn(q.vx) === sgn(f.x - q.x));
      if (adx > 100 && adx < 240 && ady < 36 && o.grounded && rnd() < p * (shot ? 0.6 : 0.06)) return sp(dir, 0, 50);                // glissade, sous les projectiles
      if (adx > 95 && adx < 300 && ady < 60 && f.grounded && o.grounded && !oOff && !f.used.down && (o.state === 'shield' || shot ? rnd() < p * 0.3 : rnd() < p * 0.045)) return sp(0, 1, 50);   // diablerie : dans le dos d'une garde, ou pour esquiver un tir
    } else if (id === 'groik') {
      if (adx > 110 && adx < 300 && ady < 50 && f.grounded && !oOff && rnd() < p * 0.06) return sp(dir * 0.3, 1, 90);                 // terrier
      if (adx > 190 && adx < 420 && dy > -60 && dy < 70 && rnd() < p * 0.06) return sp(dir * 0.3, 0, 60, adx > 280 ? 16 + Math.floor(rnd(44)) : 0);   // caillou ricochet, plus gros s'il a le temps
      if (o.grounded && !own('mud') && !own('clod') && adx > 170 && adx < 310 && ady < 50 && rnd() < p * 0.08) return sp(dir, 0, 60);  // bourbier sous les pieds de l'adversaire
    } else if (id === 'sylve') {
      if (adx > 190 && adx < 620 && ady < 150 && rnd() < p * 0.12) { const ok = sp(dir * 0.3, 0, 50, adx > 320 ? 12 + Math.floor(rnd(30)) : 0); this.aimLy = clamp(dy / Math.max(120, adx) * 1.6, -1, 1); return ok; }   // tir visé, incliné vers la cible
      if (adx > 60 && adx < 170 && dy > -90 && dy < 50 && rnd() < p * 0.07) return sp(dir, 0, 40);                                    // volée
      if (adx < 110 && ady < 40 && f.grounded && o.state === 'attack' && rnd() < p * 0.25) return sp(dir * 0.3, 1, 60);               // rupture : elle se dégage et tire
    } else if (id === 'brom') {
      if (f.pct > 45 && (f.sips || 0) < 3 && f.grounded && (adx > 330 || oOff) && rnd() < p * 0.2) return sp(0, 1, 30);                // lampée, quand il a le temps
      if (adx > 230 && adx < 330 && dy > -60 && dy < 30 && rnd() < p * 0.04) return sp(dir, 0, 60);                                   // chope en cloche
      if (adx < 120 && ady < 50 && (o.state === 'attack' || oOff) && rnd() < p * 0.12) return sp(dir * 0.3, 0, 60);                   // cri de guerre
    } else if (id === 'aldric') {
      if (!f.honed && f.grounded && o.pct > 60 && (adx > 300 || oOff) && rnd() < p * 0.25) return sp(dir * 0.3, 0, 30);                       // affûtage, quand il a le temps et que l'adversaire est mûr : la lame affûtée achève mais blesse moins
      if (adx > 70 && adx < 170 && ady < 40 && o.grounded && (o.state === 'shield' ? rnd() < p * 0.6 : rnd() < p * 0.05)) return sp(dir, 0, 70);   // brise-garde, surtout sur un bouclier
      if (adx < 120 && ady < 50 && f.grounded && o.state === 'attack' && rnd() < p * 0.14) return sp(dir * 0.3, 1, 50);               // aplomb : encaisse, puis riposte renforcée
    } else if (id === 'mirel') {
      const rune = own('rune'), off = f.x < g.main.x1 || f.x > g.main.x2;
      if (!rune && f.grounded && !off && !oOff && adx > 90 && adx < 380 && ady < 80 && rnd() < p * 0.08) return sp(dir, 0, 36);                           // pose un glyphe
      if (!own('swap') && adx > 110 && adx < 560 && ady < 70 && rnd() < p * (oOff && !off ? 0.02 : 0.1)) return sp(dir * 0.3, 0, 40); // permutation
      if (adx > 160 && adx < 365 && dy > -60 && dy < 60 && rnd() < p * (o.state === 'stun' || o.state === 'buried' || o.state === 'down' ? 0.3 : 0.08)) return sp(dir * 0.3, 1, 60);   // météore (la portée se règle pendant l'incantation)
    } else if (id === 'senn') {
      if (adx > 70 && adx < 190 && ady < 34 && o.state !== 'shield' && !(f.used.side && !f.grounded) && rnd() < p * (o.state === 'attack' || o.state === 'lag' ? 0.16 : 0.07)) return sp(dir, 0, 56);   // tourbillon : il comble la distance en toupie
      if (o.state === 'attack' && o.move && !o.move.parts.some(q => q.grab) && adx < 125 && ady < 46 && f.pct < 110 && rnd() < p * 0.13) return sp(dir * 0.3, 0, 62, 6 + Math.floor(rnd(16)));   // poing de pierre : il encaisse le coup qui part et riposte
      if (adx > 58 && adx < 118 && ady < 34 && o.state !== 'shield' && rnd() < p * 0.07) return sp(dir * 0.3, 0, 58, Math.floor(rnd(18)));                                          // … ou le lance à bonne distance
      if (!o.doom && adx < 78 && ady < 36 && o.state !== 'shield' && rnd() < p * 0.2) return sp(0, 1, 44);                                                                         // paume différée
    } else if (id === 'rivet') {
      if (adx > 80 && adx < 230 && dy > -50 && dy < 30 && rnd() < p * 0.07) return sp(dir * 0.3, 0, 60);                                                     // rayon de découpe
      if (f.grounded && o.grounded && !own('saw') && adx > 150 && adx < 520 && ady < 40 && rnd() < p * 0.08) return sp(dir, 0, 50);                          // scie lâchée au sol
      if (adx < 100 && ady < 70 && (o.state === 'attack' || rnd() < 0.25) && rnd() < p * 0.1) return sp(0, 1, 60);                                           // décharge
    } else if (id === 'yoru') {
      if (!f.cloak && f.grounded && (adx > 300 || oOff) && rnd() < p * 0.03) return sp(0, 1, 120);                                                            // camouflage, quand il a le temps
      if (adx > 120 && adx < 250 && ady < 34 && rnd() < p * (f.cloak ? 0.03 : 0.1)) return sp(dir, 0, 46);                                                   // fil tendu
      if (!f.cloak && !own('shuriken') && !(f.cool.nspecial > 0) && adx > 130 && adx < 330 && dy > -70 && dy < 40 && rnd() < p * 0.08) return sp(dir * 0.3, 0, 40);                   // shuriken laissé sur la route
    } else if (id === 'tibur') {
      if (adx < 140 && adx > 30 && dy > -40 && dy < 40 && rnd() < p * (adx < 80 ? 0.11 : 0.05)) return sp(dir * 0.3, 0, 50);                                 // tromblon, de près
      if (f.grounded && adx > 128 && adx < 190 && dy > -20 && dy < 60 && (o.state === 'shield' || o.state === 'stun' || o.state === 'buried' ? rnd() < p * 0.3 : rnd() < p * 0.06)) return sp(dir, 0, 70);   // ancre
      if (!o.grounded && adx > 50 && adx < 150 && dy > -125 && dy < -45 && rnd() < p * 0.07) return sp(dir, 0, 70);                                         // ancre en cloche sur une cible en l'air
      if (f.grounded && !own('keg') && adx > 160 && adx < 420 && ady < 60 && rnd() < p * 0.06) return sp(0, 1, 40);                                          // poudrière
    } else if (id === 'ortie') {
      const off = f.x < g.main.x1 || f.x > g.main.x2;
      if (!own('bubble') && o.state !== 'bubble' && adx > 90 && adx < 300 && dy > -40 && dy < 40 && rnd() < p * 0.09) return sp(dir, 0, 46);                                         // bulle
      if (f.grounded && !off && !own('cauldron') && adx > 150 && rnd() < p * 0.08) return sp(0, 1, 40);                                                      // chaudron
      if (adx > 50 && adx < 140 && ady < 46 && !o.hex && rnd() < p * 0.1) return sp(dir * 0.3, 0, 44);                                                       // maléfice
    } else if (id === 'plume') {
      if (oOff && adx < 380 && ady < 70 && rnd() < p * 0.18) return sp(dir * 0.3, 0, 30);                                             // bourrasque sur un adversaire hors terrain
      if (f.grounded && o.grounded && adx < 84 && ady < 40 && o.state !== 'stun' && o.state !== 'shield' && rnd() < p * (o.pct > 45 ? 0.16 : 0.05)) return sp(0, -1, 64);   // cocorico : sonne l'adversaire au sol, surtout s'il est déjà blessé
      if (f.grounded && adx < 70 && ady < 30 && rnd() < p * 0.05) return sp(dir * 0.3, 1, 50);                                        // tourbillon de plumes, au contact
    }
    return false;
  }
  act(g, f) { return this.wary(g, f, this.think(g, f)); }
  // Baril à mèche adverse : il ne fonce plus dedans — il s'arrête avant, s'en écarte quand la mèche finit, et lève sa garde s'il est trop tard.
  wary(g, f, r) {
    if (this.lv < 4 || g.over) return r;
    let kg = null; for (const q of g.projs) if (q.owner !== f.id && q.life > 0 && (q.fuse && q.touch && q.burst || q.kind === 'blast' && q.r > 60)) { kg = q; break; }
    if (!kg) return r;
    const boom = !kg.burst, m = g.main, S = f.state, kd = kg.x - f.x, ka = Math.abs(kd), ks = kd >= 0 ? 1 : -1, half = f.ch.w * 0.5, R = (boom ? kg.r : kg.burst.r) + half, up = f.y - kg.y;
    if (f.x < m.x1 || f.x > m.x2 || ka > R + 150 || Math.abs(up) > 170) return r;            // hors du terrain, revenir passe avant tout
    if (S !== 'ground' && S !== 'air' && S !== 'shield' && S !== 'jumpsquat') return r;
    const ow = g.fighters.find(q => q.id === kg.owner), beyond = !!ow && (ow.x - kg.x) * ks > 0;   // le baril est entre lui et son poseur
    const calm = () => { r.attack = r.special = r.grab = false; r.rx = r.ry = 0; };
    const lx0 = r.lx, soon = kg.life < 64;
    if (boom) {                                                                               // il vient de sauter : ne pas entrer dans le souffle
      if (ka < R + 20 + Math.max(Math.abs(f.vx), f.ch.run || 7) * 6 && Math.abs(up) < 130) { if (lx0 * ks > 0.1) r.lx = 0; if ((r.special && Math.abs(lx0) > 0.5 && lx0 * ks > 0) || ((r.attack || r.grab) && f.vx * ks > 3.5)) calm(); }
      return r;
    }
    if (f.grounded) {
      if (soon && ka < R + 16 && Math.abs(up) < 90) {                                         // la mèche s'achève : il sort du souffle, ou lève sa garde s'il est trop tard
        calm(); r.jump = false; this.jumpHold = 0;
        if (kg.life < 12) { r.shield = true; this.shieldT = 3; r.lx = 0; } else if (!r.shield) r.lx = -ks;
        return r;
      }
      const brake = Math.max(Math.abs(f.vx), f.ch.run || 7) * 6, hold = (beyond ? R + 12 : kg.r + half + 12) + brake;
      if (ka < hold && Math.abs(up) < 70) {
        if (lx0 * ks > 0.1) r.lx = 0;                                                         // il allait marcher dedans : il s'arrête avant
        if (beyond && r.jump) { r.jump = false; this.jumpHold = 0; }                          // et ne saute pas par-dessus
      }
      if (ka < hold + 70 && Math.abs(up) < 70 && ((r.special && Math.abs(lx0) > 0.5 && lx0 * ks > 0) || ((r.attack || r.grab) && f.vx * ks > 3.5))) calm();   // ni ruée, ni attaque ou saisie en course à travers le baril
    } else if (S === 'air') {
      const near = kg.r + half + 40;
      if (ka < near + 50 && up > -150 && up < 30) calm();                                    // pas de coup aérien qui l'emporterait dessus
      if (ka < near && up < -8 && f.vy >= -2) { r.lx = ka < 4 ? (f.x < (m.x1 + m.x2) / 2 ? 1 : -1) : -ks; r.ly = 0; }   // il retombe dessus : il s'écarte en l'air
      else if (soon && ka < R + 16) { r.lx = -ks; r.ly = 0; }                                // la mèche s'achève : il dérive hors du souffle
      else if (lx0 * ks > 0.1 && ka < near + 30 && up > -120) r.lx = 0;
    }
    return r;
  }
  think(g, f) {
    const r = this.raw, lv = this.lv;
    r.attack = r.special = r.grab = false; r.taunt = false; r.rx = r.ry = 0; r.ly = 0;
    r.jump = this.jumpHold > 0; if (this.jumpHold > 0) this.jumpHold--;
    r.shield = this.shieldT > 0; if (this.shieldT > 0) this.shieldT--;
    if (this.cd > 0) this.cd--;
    let o = null, bd = 1e9;
    for (const q of g.fighters) {
      if (q === f || q.state === 'dead') continue;
      const d = Math.abs(q.x - f.x) + Math.abs(q.y - f.y);
      if (d < bd) { bd = d; o = q; }
    }
    if (!o) o = g.fighters.find(q => q !== f) || null;        // adversaire à terre : il faut quand même revenir sur le terrain
    if (!o || g.over || g.intro > 0) { r.lx = 0; return r; }
    const m = g.main, S = f.state, ch = f.ch;
    const ck = o.cloak > 0 ? Math.sin(g.frame * 0.05 + f.id * 2) * (150 - lv * 8) : 0;                // adversaire camouflé : il ne sait plus très bien où il est
    const dx = o.x + ck - f.x, dy = o.y - f.y, adx = Math.abs(dx), dir = dx >= 0 ? 1 : -1;
    const p = 0.12 + lv * 0.1;
    const range = ch.range + ch.w * 0.3;
    // Mémoire du match : chaque coup reçu d'en dessous, en l'air, lui apprend à ne plus retomber sur l'adversaire.
    const hurt = f.pct > this.pct0 + 0.01; this.pct0 = f.pct;
    if (this.jug > 0) this.jug -= 0.0005;
    if (hurt && !f.grounded && adx < 130 && (dy > 20 || (S === 'hitstun' && f.lvy < -4 && Math.abs(f.lvx) < -f.lvy))) this.jug = Math.min(1, this.jug + 0.5);

    if (this.spHold > 0) {                       // spécial maintenu (charge)
      this.spHold--;
      if (S === 'attack' && f.move && f.move.charge !== undefined) { r.lx = 0; r.special = true; if (f.move.proj && f.move.proj.tilt) r.ly = this.aimLy || 0; return r; }
      if (S !== 'ground' && S !== 'attack') this.spHold = 0;
    }
    if (S === 'attack' && f.move && f.move.proj && f.move.proj.tilt && f.mt <= f.move.proj.at) r.ly = this.aimLy || 0;   // tir visé : garde l'inclinaison jusqu'au départ de la flèche
    if (S === 'attack' && f.move && f.move.proj && f.move.proj.reach && f.mt <= f.move.proj.at && lv >= 3) {      // météore : il règle la portée sur l'adversaire
      const pj = f.move.proj, fall = pj.y * (ch.h / 92) / pj.vy, lead = fall + pj.at - f.mt, tx = o.x + (o.grounded ? o.vx * lead * 0.35 : o.vx * lead * 0.6);
      const k = ((tx - f.x) * f.facing - pj.x) / fall / pj.vx - 1;
      r.lx = clamp(k / pj.reach[k < 0 ? 0 : 1], -1, 1) * f.facing; return r;
    }
    if (S === 'attack' && f.move && f.move.sustain && f.move.creep && this.spHold > 0) {                          // gueule ouverte : il la tient tant que l'adversaire est devant, et avance à petits pas
      if (dx * f.facing < -20 || adx > 230 || o.state === 'dead') this.spHold = 0; else { r.special = true; r.lx = adx > 56 ? f.facing : 0; return r; }
    }
    if (S === 'attack' && f.move && f.move.burrow) { r.lx = adx > 16 ? dir : 0; return r; }                    // terrier : file sous l'adversaire
    if (S === 'attack' && f.move && f.move.wind) { r.lx = 0; if (adx < 180 && !(o.x < m.x1 - 10 || o.x > m.x2 + 10)) { r.shield = true; this.shieldT = 3; } return r; }   // moulinet : garde la charge si on approche
    if (S === 'attack' && f.move && f.move.nextBtn && f.mt >= f.move.nextFrom && f.mt <= f.move.nextFrom + 6) {
      r.lx = dir * 0.5; r.special = rnd() < 0.3 + lv * 0.05;
      // suite au choix (volte) : vers le haut si l'adversaire est au-dessus, au ras du sol une fois sur deux tant qu'il n'est pas bon à éjecter
      if (f.move.nextUp && o.y < f.y - 45) { r.ly = -1; r.lx = 0; } else if (f.move.nextDown && o.pct < 75 && ((f.id + (g.frame >> 7)) & 1)) { r.ly = 1; r.lx = 0; }
      return r; }   // enchaînement au bouton spécial
    if (S === 'holding' && f.carry) {             // portage : marche vers le bord le plus proche puis projette
      const out = f.x > (m.x1 + m.x2) / 2 ? 1 : -1, edge = out > 0 ? m.x2 : m.x1;
      r.lx = out; if (Math.abs(edge - f.x) < 60 || f.t > f.holdMax - 10 || rnd() < 0.01) { r.attack = true; r.lx = out; }
      return r;
    }
    if (S === 'respawn') { r.lx = f.t > 60 ? dir : 0; return r; }
    if (S === 'held') { r.lx = 0; if (lv >= 3) { const k = g.frame % 6; r.attack = k < 2; r.jump = k >= 3 && k < 5; } return r; }       // s'agite pour se libérer
    if (ch.id === 'nova' && (S === 'ground' || S === 'air') && lv >= 2) {      // fait exploser l'orbe quand la cible est dedans
      const orb = g.projs.find(q => q.owner === f.id && q.kind === 'orb' && q.life > 0);
      if (orb && orb.t >= 8 && o.invuln <= 0 && Math.hypot(orb.x - o.x, orb.y - (o.y - o.ch.h / 2)) < 64 && rnd() < 0.2 + lv * 0.08) { r.lx = 0; r.ly = 0; r.special = true; return r; }
    }
    if (ch.id === 'mirel' && (S === 'ground' || S === 'air') && lv >= 2) {     // fait jaillir le glyphe quand la cible passe dessus
      const ru = g.projs.find(q => q.owner === f.id && q.kind === 'rune' && q.life > 0);
      if (ru && ru.t >= 10 && o.invuln <= 0 && Math.abs(ru.x - o.x) < 52 && o.y > ru.y - 95 && o.y < ru.y + 30 && rnd() < 0.2 + lv * 0.08) { r.lx = dir; r.ly = 0; r.special = true; return r; }
    }
    if (S === 'hitstun') {
      this.dis = true; this.esc = 0;
      r.lx = lv >= 3 ? (f.x > 0 ? -1 : 1) : 0; r.ly = lv >= 5 ? -0.6 : 0;
      // jonglé d'en dessous : le stick s'écarte de l'adversaire pour dévier le prochain coup, par à-coups pendant l'arrêt sur image
      if (lv >= 4 && !f.grounded && dy > 20 && adx < 150 && f.x > m.x1 + 70 && f.x < m.x2 - 70 && f.y > -420) {
        r.lx = adx > 8 ? -dir : (f.x > 0 ? -1 : 1); r.ly = 0;
        if (lv >= 7 && f.hitlag > 0 && g.frame % 3 === 0) r.lx = 0;
      }
      // réception au sol
      if (lv >= 4 && f.tumble && !f.grounded && f.vy + f.lvy > 2 && f.y > -70 && f.y < 0 && f.x > m.x1 && f.x < m.x2 && rnd() < 0.04 * lv) r.shield = true;
      return r;
    }
    if (S === 'down') {
      r.lx = 0;
      if (f.t > 4 + (9 - lv) * 4 && rnd() < 0.15) { const k = rnd(); if (k < 0.4) r.ly = -1; else if (k < 0.75) r.lx = rnd() < 0.5 ? 1 : -1; else r.attack = true; }
      return r;
    }
    if (S === 'downbound' || S === 'getup' || S === 'getuproll' || S === 'tech' || S === 'techroll' || S === 'ledgeroll') { r.lx = 0; return r; }
    if (S === 'ledge') {
      r.lx = 0; this.dis = false; this.esc = 0;
      if (f.t <= 1) this.ledgeDelay = 14 + Math.floor(rnd(40));
      if (f.t > this.ledgeDelay) {
        const k = rnd();
        if (k < 0.4) r.lx = -f.ledgeSide; else if (k < 0.65) r.jump = true; else if (k < 0.85) r.shield = true; else r.attack = true;
      }
      return r;
    }
    if (S === 'ledgeup') { r.lx = 0; return r; }

    // ---------- retour sur le terrain
    const offX = f.x < m.x1 ? -1 : f.x > m.x2 ? 1 : 0;
    if (S === 'attack' && f.steerP && f.move && f.move.steer) {                 // projectile guidé
      const pr = f.steerP, cy = f.y - ch.h * 0.5;
      if (f.move.steer.hold) {                    // éclat : vers l'adversaire, relâché une fois dessus
        const ax = o.x - pr.x, ay = (o.y - o.ch.h * 0.5) - pr.y, d = Math.hypot(ax, ay) || 1;
        const sp = f.move.steer.speed, wx = ax / d * sp - pr.vx, wy = ay / d * sp - pr.vy, wd = Math.hypot(wx, wy);      // il a de l'élan : le stick corrige la vitesse, pas la position
        if (f.move.steer.acc && wd > 0.6) { r.lx = wx / wd; r.ly = wy / wd; } else { r.lx = ax / d; r.ly = ay / d; }
        r.special = d > 46 && f.steerT < 112; return r;
      }
      // comète : il suffit de pointer où partir — le rebord s'il est hors du terrain, sinon l'adversaire
      let gx, gy;
      if (offX !== 0 || f.y > 30) { const side = offX || (f.x < (m.x1 + m.x2) / 2 ? -1 : 1), ex = (side < 0 ? m.x1 : m.x2) + side * 14; gx = ex - f.x; gy = -46 - f.y; }
      else { gx = o.x - f.x; gy = (o.y - o.ch.h * 0.5) - cy; }
      const gd = Math.hypot(gx, gy) || 1; r.lx = gx / gd; r.ly = gy / gd;
      return r;
    }
    if (ch.id === 'tic' && !f.grounded && (offX !== 0 || f.y > 30) && (S === 'air' || S === 'helpless')) {
      const edge = offX < 0 ? m.x1 : m.x2, far = offX ? Math.abs(f.x - edge) : 0;
      if (S === 'air' && f.mark && f.mark.x > m.x1 + 30 && f.mark.x < m.x2 - 30 && f.mark.y <= 0 && (f.y > 40 || far > 200) && this.cd <= 0) { r.lx = 0; r.ly = 0; r.special = true; this.cd = 14; return r; }   // retour au repère
      if (S === 'air' && f.jumps === 0 && f.used.up && !f.used.down && f.vy > 0 && f.y > -20 && f.y < 200 && this.cd <= 0) { r.lx = 0; r.ly = 1; r.special = true; this.cd = 14; return r; }      // passerelle sous les pieds
    }
    if (S === 'attack' && f.move && f.move.fly && !f.grounded) {                 // vol libre : vers le rebord s'il est sorti, sinon vers l'adversaire
      if (offX !== 0 || f.y > 30) { const ex = (offX < 0 || (!offX && f.x < (m.x1 + m.x2) / 2) ? m.x1 + 30 : m.x2 - 30), ax = ex - f.x, ay = -40 - f.y, d = Math.hypot(ax, ay) || 1; r.lx = ax / d; r.ly = ay / d; }
      else { r.lx = dir * 0.7; r.ly = dy > 30 ? 0.7 : dy < -60 ? -0.7 : 0.1; }
      return r;
    }
    if (S === 'attack' && f.move && f.move.aim && !f.grounded && f.mt <= f.move.aim.at && (offX !== 0 || f.y > 30)) {
      // remontée orientable : vise le rebord le plus proche
      const side = offX || (f.x < (m.x1 + m.x2) / 2 ? -1 : 1), ex = (side < 0 ? m.x1 : m.x2) + side * 18;
      const ax = ex - f.x, ay = 40 - f.y, d = Math.hypot(ax, ay) || 1;
      r.lx = ax / d; r.ly = ay / d; return r;
    }
    if (!f.grounded && (offX !== 0 || f.y > 30)) {
      const toward = offX !== 0 ? -offX : (f.x < (m.x1 + m.x2) / 2 ? -1 : 1);
      r.lx = toward;
      const edgeX = offX < 0 ? m.x1 : m.x2, hdist = offX ? Math.abs(f.x - edgeX) : 0;
      // sorti exprès pour gêner un retour : il poursuit un instant, tant qu'il peut encore revenir lui-même
      // (il s'aventure d'autant plus loin qu'il lui reste un saut ; sans saut, il ne s'éloigne que s'il garde sa remontée)
      const chase = this.egT > 0 && S === 'air' && o.state !== 'ledge' && o.state !== 'dead' && (f.jumps > 0 ? hdist < 240 && f.y < 120 : !f.used.up && hdist < 130 && f.y < 30);
      if (this.egT > 0) this.egT--;
      if (chase) r.lx = adx > 24 ? dir : 0; else this.egT = 0;
      if (S === 'attack' && f.move && f.move.hook && offX === 0 && f.mt <= f.move.hook.to) r.lx = 0;   // grappin lancé de sous le coin : il ne dérive pas
      if (f.freeDodge && offX !== 0 && f.vy >= 0 && (S === 'helpless' || (S === 'attack' && f.move && f.move.dodge && f.mt >= f.move.dodge))) {   // esquive accordée après le spécial : droit vers le rebord, quand elle retombe hors de sa portée
        const tx = edgeX + offX * 16 - f.x, ty = 28 - f.y, d = Math.hypot(tx, ty);
        if (d > 30 && d < 125 && (f.y > 8 || hdist > 110)) { r.shield = true; r.lx = tx / d; r.ly = ty / d; return r; }
      }
      if (S === 'air' && this.cd <= 0) {
        const sm = ch.moves.sspecial;
        const hx = offX !== 0 ? edgeX : (f.x < (m.x1 + m.x2) / 2 ? m.x1 : m.x2), under = offX === 0 && f.y > 30 && Math.abs(f.x - hx) < 60;
        if (sm.hook && (offX !== 0 || under) && f.y > -20 && f.ledgeGrabs < K.LEDGE_MAX && (f.jumps === 0 || f.y > 50) && Math.hypot(f.x - hx, f.y + 38 - ch.h * 0.56) < sm.hook.reach * 0.96 && !(this.egT > 0) && (f.jumps === 0 || rnd() < 0.6)) {   // grappin : il s'accroche au rebord dès qu'il est à portée
          r.special = true; r.lx = offX !== 0 ? toward : (sgn(hx - f.x) || toward); r.ly = 0; this.cd = 12; return r;
        }
        if (adx < range + 30 && Math.abs(dy) < 110 && o.invuln <= 0 && !o.intang && o.state !== 'ledge' && o.state !== 'ledgeroll' && o.state !== 'ledgeup' && o.state !== 'dead' && f.y < (f.jumps > 0 ? 90 : f.used.up ? -200 : -100) && rnd() < p * (chase ? 0.9 : 0.5)) {
          r.lx = dir; r.attack = true; this.cd = 16;
          if (dy < -46 && adx < 54) { r.lx = dir * 0.2; r.ly = -1; }           // (jamais de coup vers le bas hors du terrain : la chute rapide l'emporterait)
        } else if (chase && f.jumps > 0 && dy < -40 && f.vy >= 0 && f.y < 40) {   // l'adversaire passe au-dessus : il saute vers lui
          r.jump = true; this.cd = 10;
        } else if (f.y > -10 && f.vy >= 0) {
          if (f.jumps > 0) { r.jump = true; this.cd = 10; }
          else if (ch.glide && f.glideT < 140 && hdist > 90 && f.y < 0) { this.jumpHold = 12; r.jump = true; }   // plane vers le terrain
          else if (ch.moves.uspecial.noRecover) { if (sm.once === 'side' && sm.vel && !f.used.side && hdist > 60) { r.special = true; r.lx = toward; this.cd = 12; } }   // pas de spécial haut pour remonter : le piqué, en dernier recours
          else if (!f.used.up && (f.y > 60 || hdist < 120)) {
            r.special = true; r.ly = -1; r.lx = toward * (hdist > 160 ? 0.8 : 0.35); this.cd = 10;
          }
        } else if (hdist > 330 && sm.once === 'side' && sm.vel && !f.used.side && rnd() < p) {
          r.special = true; r.lx = toward; this.cd = 12;
        }
      }
      return r;
    }

    const oOff = o.x < m.x1 - 10 || o.x > m.x2 + 10 || o.y > 40;
    const untouch = o.state === 'respawn' || (o.invuln > 30 && o.state !== 'ledge');
    let tx = o.x;
    if (oOff) tx = clamp(o.x, m.x1 + (lv >= 4 ? 34 : 70), m.x2 - (lv >= 4 ? 34 : 70));
    if (untouch) tx = clamp(f.x - dir * 220, m.x1 + 90, m.x2 - 90);

    // ---------- défense
    if (S === 'shield' || S === 'shieldstun') {
      r.lx = 0;
      if (this.rollNext) { r.lx = this.rollNext; this.rollNext = 0; r.shield = true; return r; }
      const om = o.state === 'attack' && o.move && o.move.parts.length ? o.move : null;
      if (lv >= 7 && om && adx < 190 && o.mt <= om.parts[om.parts.length - 1].e && f.shield > 14) { r.shield = true; if (this.shieldT < 2) this.shieldT = 2; return r; }   // le coup n'est pas fini : il garde
      if (S === 'shield' && f.t > 1 && adx < range + 15 && Math.abs(dy) < 60 && rnd() < p) { r.attack = true; r.shield = true; }
      return r;
    }
    if (S === 'ground' && o.state === 'attack' && o.move && o.moveSeq !== this.seen && adx < 210 && Math.abs(dy) < 150) {
      this.seen = o.moveSeq;
      if (rnd() < lv * 0.075 + Math.max(0, lv - 7) * 0.04) {
        const k = rnd();
        if (k < 0.65) { this.shieldT = 16 + Math.floor(rnd(14)); r.shield = true; }
        else if (k < 0.85) { this.shieldT = 4; r.shield = true; this.rollNext = -dir; }
        else { r.jump = true; this.jumpHold = 8; r.lx = -dir; }
        r.lx = r.lx || 0; this.cd = 6;
        return r;
      }
    }
    if (S === 'ground' && lv >= 5 && ch.id !== 'rotin') {                           // un projectile arrive à hauteur de corps : bouclier
      for (const q of g.projs) {
        if (q.owner === f.id || !(q.dmg > 0) || q.stuck || q.life <= 0 || q === this.seenP || q.orbit || Math.abs(q.vx) < 2 || sgn(q.vx) !== sgn(f.x - q.x)) continue;
        const eta = Math.abs(f.x - q.x) / Math.abs(q.vx);
        if (eta > 13 || eta > q.life) continue;
        const qy = q.y + q.vy * eta + 0.5 * (q.grav || 0) * eta * eta;
        if (qy < f.y - ch.h - 22 || qy > f.y + 10) continue;
        this.seenP = q;
        if (rnd() < lv * 0.07) { this.shieldT = Math.ceil(eta) + 5; r.shield = true; r.lx = 0; this.cd = 4; return r; }
      }
    }
    if (S === 'holding') {
      r.lx = 0;
      if (f.t > 10) {
        const out = f.x > 0 ? 1 : -1, k = rnd();
        if (k < 0.1) r.attack = true;
        else if (k < 0.25) {
          if (o.pct > 90) r.lx = out;
          else { const q = rnd(); if (q < 0.4) r.ly = 1; else if (q < 0.7) r.ly = -1; else r.lx = out; }
        }
      }
      return r;
    }

    // ---------- en l'air, au-dessus du terrain
    const oBusy = o.state === 'hitstun' || o.state === 'lag' || o.state === 'stun' || o.state === 'down' || o.state === 'downbound' || o.state === 'helpless';
    if (!f.grounded) {
      this.offT = 0;
      let ddx = tx - f.x;
      // Au-dessus d'un adversaire prêt à frapper : il ne retombe plus droit sur lui. Il choisit un côté où se poser,
      // garde son second saut et son esquive pour le moment où le coup part, et ne conteste qu'une fois sur quelques-unes.
      const free = S === 'air' || S === 'attack' || S === 'airdodge' || S === 'helpless';
      const thr = free && lv >= 3 && dy > (o.grounded ? 55 : 28) && !oOff && !oBusy && o.state !== 'dead' && o.state !== 'ledge';
      if (this.esc && !(thr && adx < 320)) this.esc = 0;
      if (this.esc && --this.escT <= 0) this.esc = 0;
      if (!this.esc && thr && (this.dis ? adx < 150 : adx < 115 && dy > 120)) {
        this.escT = 40 + Math.floor(rnd(40));
        if (!untouch && rnd() > clamp((lv - 3) * 0.05 + this.jug * (0.4 + lv * 0.06), 0, 0.93)) this.esc = 2;                     // conteste : redescend en frappant
        else {
          let side = adx < 14 ? (sgn(f.vx) || (f.x > (m.x1 + m.x2) / 2 ? -1 : 1)) : -dir;
          if (((side > 0 ? m.x2 : m.x1) - o.x) * side < 170 && (f.jumps > 0 || dy > 170 || ((side > 0 ? m.x2 : m.x1) - o.x) * side < 90)) side = -side;   // pas de place de ce côté : il passe par-dessus
          this.esc = 1; this.escSide = side;
        }
      }
      if (this.esc === 1) {
        const side = this.escSide, ex = clamp(o.x + side * 240, m.x1 + 36, m.x2 - 36);
        ddx = ex - f.x;
        r.lx = Math.abs(ddx) > 24 ? sgn(ddx) : 0;
        if (S !== 'air' || this.cd > 0) return r;
        const wind = o.state === 'attack' && o.move && o.moveSeq !== this.seenA && adx < 130 && dy < 200;
        if (wind) {                                                                   // le coup part : esquive ou second saut
          this.seenA = o.moveSeq;
          const k = rnd();
          if (k < lv * (f.jumps > 0 ? 0.05 : 0.08) && !f.airdodged && dy < 150) {
            r.shield = true; this.cd = 12;
            const land = f.x + side * 130;                                              // jamais d'esquive dirigée qui l'emporterait au-delà du bord
            if (dy < 105 && land > m.x1 + 24 && land < m.x2 - 24) { r.lx = side * 0.8; r.ly = 0.6; }   // près du sol : esquive vers le côté choisi
            else if (f.x > m.x1 + 10 && f.x < m.x2 - 10) { r.lx = 0; r.ly = 0; }
            else { r.shield = false; r.lx = -sgn(f.x - (m.x1 + m.x2) / 2); }
            return r;
          }
          if (k < lv * 0.09 && f.jumps > 0 && dy > 40) { r.jump = true; this.jumpHold = 4; r.lx = side; this.cd = 10; return r; }
        }
        const track = o.vx * side > 2.5 && adx < 70;                                  // il le suit à la course
        if (f.jumps > 0 && f.vy > 1 && dy < 210 && adx < 95 && rnd() < p * (track ? 0.12 : 0.04)) {
          if (track && ((side > 0 ? m.x1 : m.x2) - o.x) * -side > 170) { this.escSide = -side; r.lx = -side; }   // demi-tour en l'air
          r.jump = true; this.jumpHold = 4; this.cd = 10; return r;
        }
        if (!f.ff && f.vy > 2 && adx > 95 && f.x > m.x1 + 30 && f.x < m.x2 - 30 && rnd() < p * 0.3) { r.ly = 1; this.cd = 4; return r; }   // la voie est libre : chute rapide
        if (!untouch && dy < 105 && adx < 62 && rnd() < p * 0.45) {                   // trop tard pour s'écarter : il couvre sa retombée
          if (dy > 60 && f.x > m.x1 + 24 && f.x < m.x2 - 24 && rnd() < 0.5) { r.ly = 1; r.lx = 0; }
          r.attack = true; this.cd = 14;
        }
        return r;
      }
      // sinon il vise le sol à côté de l'adversaire, à portée de coup, plutôt que sa tête
      if (thr && !this.esc && !untouch) ddx = clamp(o.x + (adx > 14 ? -dir : sgn(f.vx) || 1) * (this.dis ? clamp(adx, 135, 210) : clamp(range * 0.85, 60, 115)), m.x1 + 30, m.x2 - 30) - f.x;
      r.lx = Math.abs(ddx) > 30 ? sgn(ddx) : 0;
      if (S === 'air' && this.cd <= 0) {
        const lands = f.x + f.vx * 24;                 // sans saut de réserve, pas de coup qui l'emporterait au-delà du bord
        if (!untouch && adx < range + 40 && Math.abs(dy) < 130 && !(f.jumps === 0 && (lands < m.x1 + 12 || lands > m.x2 - 12)) && rnd() < p) {
          if (dy < -55 && adx < 70) { r.ly = -1; r.lx *= 0.3; }
          else if (dy > 60 && adx < 60 && o.x > m.x1 + 24 && o.x < m.x2 - 24) { r.ly = 1; r.lx = 0; }      // coup vers le bas seulement s'il y a du sol dessous
          else if (adx < 45 && Math.abs(dy) < 50) { r.lx = 0; }
          else r.lx = dir;
          r.attack = true; this.cd = 14;
        } else if (dy < -140 && adx < 160 && f.jumps > 0 && f.vy > 0 && rnd() < p * 0.5) { r.jump = true; this.jumpHold = 1; this.cd = 12; }
      }
      return r;
    }
    if (S !== 'ground') {
      r.lx = this.egT > 0 && S === 'air' ? this.egSide : 0;
      if (S === 'attack' && f.move && f.move.next && f.mt >= f.move.nextFrom && rnd() < 0.5) r.attack = true;
      return r;
    }

    // ---------- au sol, libre
    const ddx = tx - f.x;
    if (Math.abs(ddx) > range * 0.9) r.lx = sgn(ddx) * (Math.abs(ddx) > range + 90 ? 1 : 0.6);
    else r.lx = dir * 0.3;
    if (lv >= 5 && !untouch && !oOff && dy < -50 && adx < 300 && o.state !== 'dead' && !(o.grounded && o.plat === m)) {   // elle est au-dessus : il va se placer là où elle retombe
      const px = o.x + (o.grounded ? 0 : (o.vx + o.lvx) * 6) - f.x;
      r.lx = Math.abs(px) > 22 ? sgn(px) * (Math.abs(px) > 60 ? 1 : 0.6) : 0;
    }
    this.dis = false; this.esc = 0;
    // perché sur une plateforme, l'adversaire dessous : il redescend au lieu d'attendre qu'on vienne le déloger
    if (f.plat && f.plat !== m && f.plat.soft && dy > 45 && adx < 170 && !oOff && !untouch && o.state !== 'dead') {
      const pl = f.plat;
      if (this.offT > 0) { this.offT--; r.lx = this.offSide; return r; }
      if (rnd() < 0.025 + lv * 0.02) {
        if (adx < 70 && !oBusy && rnd() < 0.3 + lv * 0.04) {                          // juste dessous et prêt : il sort par le côté
          let side = adx > 6 ? -dir : (f.x - pl.x1 < pl.x2 - f.x ? -1 : 1);
          const lx = (side < 0 ? pl.x1 : pl.x2) + side * 50;
          if (lx < m.x1 + 30 || lx > m.x2 - 30) side = -side;
          this.offSide = side; this.offT = 50; r.lx = side; return r;
        }
        r.ly = 1; r.lx = 0; this.cd = 0; this.esc = 2; this.escT = 50; return r;       // traverse la plateforme et tombe dessus
      }
    } else this.offT = 0;
    if (ch.zoner && !untouch && !oOff && !oBusy && adx > range + 10 && adx < 230 && Math.abs(dy) < 120) {
      const room = dir > 0 ? f.x - m.x1 : m.x2 - f.x;
      if (room > 150) r.lx = -dir;
    }
    if (f.plat === g.main && ((f.x < m.x1 + 25 && r.lx < 0) || (f.x > m.x2 - 25 && r.lx > 0))) r.lx = dir * 0.25;
    if (this.cd > 0) return r;
    const canHit = !untouch && o.state !== 'dead';
    if (canHit && this.kit(g, f, o, r, adx, dy, dir, p, oOff)) return r;
    // ---------- l'adversaire revient de loin : il sort du terrain pour lui couper la route
    if (this.egT > 0) { if (!oOff) this.egT = 0; else { r.lx = this.egSide; return r; } }
    if (oOff && canHit && lv >= 3 && f.plat === g.main && o.state !== 'ledge' && o.state !== 'ledgeup' && o.state !== 'ledgeroll' && o.state !== 'reel' && f.pct < 150) {
      const side = o.x < (m.x1 + m.x2) / 2 ? -1 : 1, ex = side < 0 ? m.x1 : m.x2, out = (o.x - ex) * side;
      if (Math.abs(f.x - ex) < 260 && out > 16 && out < 330 && o.y > -170 && o.y < 210 && rnd() < 0.02 + lv * 0.022) {
        r.lx = side; this.egSide = side; this.egT = 84; this.cd = 4;
        if (o.y < 20) { r.jump = true; this.jumpHold = o.y < -70 ? 10 : 2; }      // sinon il se laisse tomber du bord pour frapper plus bas
        return r;
      }
    }
    if (!canHit && untouch && o.state === 'respawn' && o.t < 30 && lv >= 4 && rnd() < 0.03) { r.lx = 0; r.taunt = true; this.cd = 70; return r; }

    if (canHit && adx < range + 10 && Math.abs(dy) < 45) {
      if (rnd() < p) {
        const k = rnd();
        const lagging = o.state === 'lag' || o.state === 'stun' || o.state === 'helpless' || (o.state === 'attack' && o.mt > 12);
        r.lx = dir * 0.3;
        // temps qu'il reste à l'adversaire avant de pouvoir agir : s'il suffit, le coup puissant part à coup sûr
        const rem = o.state === 'attack' && o.move ? o.move.total - o.mt : o.state === 'lag' ? o.lag - o.t : 0;
        if (o.state === 'stun' && lv >= 5) { r.rx = dir; this.cd = 30; }               // garde brisée : coup puissant à coup sûr
        else if (lv >= 7 && o.pct > 55 && adx < range && rem > ch.moves.fsmash.parts[0].s + 1) { r.rx = dir; this.cd = 30; }
        else if (o.state === 'shield' && k < 0.6) { r.grab = true; this.cd = 20; }
        else if ((lagging || (o.pct > 75 && (ch.moves.fsmash.parts[0].s <= 20 || rnd() < 0.35))) && k < 0.35) { if (k < 0.07) r.ry = 1; else r.rx = dir; this.cd = 30; }
        else if (k < 0.5) { r.attack = true; this.cd = 8; }
        else if (k < 0.68) { r.lx = dir * 0.7; r.attack = true; this.cd = 18; }
        else if (k < 0.8) { r.ly = 0.7; r.attack = true; this.cd = 14; }
        else if (k < 0.9) { r.grab = true; this.cd = 20; }
        else if (ch.ownKit) { if (k < 0.95) { r.ly = -0.7; r.lx = dir * 0.2; } r.attack = true; this.cd = 12; }               // leurs spéciaux ne se lancent pas au corps à corps (voir kit)
        else if (k < 0.95) { r.lx = dir; r.special = true; this.cd = 30; }
        else { r.ly = 1; r.lx = 0; r.special = true; this.cd = 30; }
      }
    } else if (canHit && adx < 75 && dy < -45 && dy > -200) {
      if (rnd() < p) {
        if (o.pct > 70 && dy > -150 && rnd() < 0.5) r.ry = -1;
        else if (dy > -130) { r.ly = -0.7; r.lx = dir * 0.2; r.attack = true; }
        else { r.jump = true; this.jumpHold = 6; }
        this.cd = 16;
      }
    } else if (dy < -100 && adx < 200 && rnd() < p * 0.4) { r.jump = true; this.jumpHold = 8; this.cd = 14; }
    else if (canHit && adx > range + 10 && adx < range + 130 && Math.abs(dy) < 40 && Math.abs(f.vx) > ch.run * 0.8 && rnd() < p * 0.3) {
      r.lx = dir; if (o.state === 'shield' || rnd() < 0.25) r.grab = true; else r.attack = true; this.cd = 20;
    } else if (canHit && ch.zoner === 1 && !ch.ownKit && adx > 170 && adx < 620 && Math.abs(dy) < 80 && rnd() < p * 0.2) {
      const hasOrb = g.projs.some(q => q.owner === f.id && q.kind === 'orb');
      if (!hasOrb && (adx < 340 || rnd() < 0.5)) r.lx = dir * 0.3; else r.lx = dir;       // un orbe à la fois, sinon trait rapide
      r.special = true; this.cd = 24;
    } else if (canHit && adx > range * 0.7 && adx < range + 170 && Math.abs(dy) < 70 && rnd() < p * 0.09) {
      r.jump = true; r.attack = true; r.lx = dir; this.cd = 22;      // petit saut + attaque aérienne
    } else if (canHit && adx > 120 && adx < 260 && Math.abs(dy) < 80 && rnd() < p * 0.03) {
      r.jump = true; r.lx = dir; this.cd = 10;
    } else if (oOff && lv >= 6 && canHit && Math.abs(o.x - f.x) < 260 && o.y > -80 && o.y < 160 && rnd() < 0.02) {
      r.jump = true; this.jumpHold = 8; r.lx = dir; this.cd = 10;
    }
    return r;
  }
}
