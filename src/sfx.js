'use strict';
// ------------------------------------------------ bruitages
// Les sons sont des enregistrements (banque SAMPLES, voir plus bas) ; la synthèse d'origine reste en secours : bruit filtré, oscillateurs, modulation de fréquence, voix à formants.
// Trois étages : les briques (SfxKit), les recettes (SFX : un son = quelques briques), le metteur en son (SfxDir : il regarde les combattants et décide quoi jouer).

// Identité sonore de chaque combattant : vs = jeu de voix enregistrées, r = vitesse de lecture (hauteur) ; pour la synthèse de secours : v = type de voix, p = hauteur de la voix (Hz, ou facteur pour les os), step = matière des pas, clink = ferraille portée.
const SOUND = {
  kael:    { v: 'man',    p: 150,  step: 'boot', vw: 'e', sh: 1.08, vs: 'A', r: 1 },
  tonk:    { v: 'golem',  p: 52,   step: 'stone', vs: 'O', r: 0.72, rockv: 1 },
  vif:     { v: 'bone',   p: 1.3,  step: 'bone', extra: 'hiss', vs: 'Z', r: 1.3, bones: 1 },
  nova:    { v: 'synth',  p: 520,  step: 'soft', vs: 'D', r: 1.2 },
  braise:  { v: 'robot',  p: 170,  step: 'metal', vs: 'R', r: 0.72 },
  plume:   { v: 'bird',   p: 1500, step: 'claw', vs: 'C', r: 1.3 },
  garok:   { v: 'beast',  p: 58,   step: 'paw', clink: 1, extra: 'clink', vs: 'O', r: 0.9 },
  brak:    { v: 'beast',  p: 96,   step: 'paw', extra: 'hoot', vs: 'Go', r: 1.05 },
  mio:     { v: 'bone',   p: 1.6,  step: 'bone', extra: 'bell', vs: 'Z', r: 1.6, bones: 1 },
  tic:     { v: 'robot',  p: 330,  step: 'metal', vs: 'R', r: 1.35 },
  rotin:   { v: 'bone',   p: 1.0,  step: 'bone', extra: 'wood', bones: 1, woodv: 1 },
  osgar:   { v: 'bone',   p: 0.72, step: 'bone', clink: 1, extra: 'clink', vs: 'Z', r: 0.78, bones: 1 },
  morvane: { v: 'bone',   p: 0.9,  step: 'bone', extra: 'wail', vs: 'Sh', r: 1, bones: 1 },
  zig:     { v: 'imp',    p: 430,  step: 'claw', vs: 'G', r: 1.3 },
  groik:   { v: 'goblin', p: 138,  step: 'paw', vw: 'o', sh: 0.76, vs: 'M', r: 0.92 },
  sylve:   { v: 'woman',  p: 300,  step: 'boot', vw: 'a', sh: 1.2, vs: 'F1', r: 1 },
  brom:    { v: 'man',    p: 104,  step: 'boot', rough: 1, vw: 'a', sh: 0.86, vs: 'H', r: 0.9 },
  mirel:   { v: 'woman',  p: 245,  step: 'soft', vw: 'i', sh: 1.1, vs: 'F3', r: 1 },
  aldric:  { v: 'man',    p: 124,  step: 'boot', clink: 1, vw: 'o', sh: 0.96, vs: 'S', r: 0.95 },
  yoru:    { v: 'man',    p: 170,  step: 'soft', vw: 'i', sh: 1.12, vs: 'A', r: 1.12 },
  tibur:   { v: 'man',    p: 96,   step: 'boot', rough: 1, vw: 'a', sh: 0.9, vs: 'H', r: 1.0 },
  ortie:   { v: 'woman',  p: 330,  step: 'soft', vw: 'i', sh: 1.25, vs: 'F1', r: 1.18 },
  rivet:   { v: 'robot',  p: 92,   step: 'metal', clink: 1, vs: 'R', r: 0.6 },
  senn:    { v: 'man',    p: 108,  step: 'soft', vw: 'o', sh: 1.0, vs: 'A', r: 0.82 },
};
let sfxRnd = Math.random;                                   // hasard des variations ; les tests le remplacent par une suite fixe
const soundOf = ch => (ch && SOUND[ch.id]) || { v: 'man', p: 140, step: 'boot' };
const VOWEL = { a: [800, 1250], e: [520, 1850], i: [310, 2350], o: [460, 860], u: [340, 720] };
// Élément d'un projectile → famille de bruit d'impact.
const PROJ_EL = { arrow: 'pierce', dagger: 'pierce', dart: 'pierce', axe: 'slash', blade: 'slash', wave: 'slash', shard: 'slash', comet: 'fire', meteor: 'fire', ember: 'fire', gust: 'wind', roar: 'wind', foam: 'wind',
  rock: 'blunt', pebble: 'blunt', mug: 'blunt', pillar: 'blunt', trap: 'blunt', mine: 'fire', blast: 'fire', slug: 'fire', shuriken: 'slash', kunai: 'pierce', saw: 'slash', keg: 'blunt', quake: 'blunt', clod: 'blunt' };
const elFamily = el => (!el ? 'blunt' : el === 'slash' || el === 'blunt' || el === 'fire' || el === 'wind' || el === 'magic' || el === 'pierce' ? el : PROJ_EL[el] || 'magic');

// --- briques : chacune pose quelques nœuds sur le contexte audio `ac`, branchés sur `out`, à partir de l'instant t0.
class SfxKit {
  constructor(ac, out, t0, det) { this.ac = ac; this.out = out; this.t0 = t0; this.det = det || 1; }
  j(x, k) { return x * this.det * (1 + (sfxRnd() * 2 - 1) * (k === undefined ? 0.04 : k)); }                 // légère variation de hauteur : deux coups ne sonnent jamais pareil
  static noiseBuf(ac) {
    if (!ac._nz) { const n = Math.floor(ac.sampleRate * 1.5), b = ac.createBuffer(1, n, ac.sampleRate), d = b.getChannelData(0); for (let i = 0; i < n; i++) d[i] = sfxRnd() * 2 - 1; ac._nz = b; }
    return ac._nz;
  }
  // enveloppe : montée (atk, en fraction de la durée) puis extinction exponentielle
  env(g, t, dur, vol, atk) {
    const a = Math.max(0.002, (atk || 0) * dur); g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(vol, t + a); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  }
  // bruit filtré : type de filtre, fréquence qui glisse de f0 à f1
  n(o) {
    const ac = this.ac, t = this.t0 + (o.at || 0), dur = o.dur, s = ac.createBufferSource(), fl = ac.createBiquadFilter(), g = ac.createGain();
    s.buffer = SfxKit.noiseBuf(ac); s.loop = true; fl.type = o.type || 'lowpass'; fl.Q.value = o.q || 0.8;
    const f0 = Math.max(30, o.f0 || 1000), f1 = Math.max(30, o.f1 || f0); fl.frequency.setValueAtTime(f0, t); if (f1 !== f0) fl.frequency.exponentialRampToValueAtTime(f1, t + dur);
    this.env(g, t, dur, o.vol, o.atk); s.connect(fl); fl.connect(g); g.connect(this.out); s.start(t, sfxRnd()); s.stop(t + dur + 0.03);
  }
  // oscillateur : hauteur qui glisse de f0 à f1 ; am = tremblement (grognements)
  o(o) {
    const ac = this.ac, t = this.t0 + (o.at || 0), dur = o.dur, s = ac.createOscillator(), g = ac.createGain();
    s.type = o.type || 'sine'; const f0 = Math.max(20, o.f0), f1 = Math.max(20, o.f1 || o.f0); s.frequency.setValueAtTime(f0, t); if (f1 !== f0) s.frequency.exponentialRampToValueAtTime(f1, t + (o.glide || dur));
    this.env(g, t, dur, o.vol, o.atk); let last = g;
    if (o.lp) { const fl = ac.createBiquadFilter(); fl.type = 'lowpass'; fl.frequency.value = o.lp; s.connect(fl); fl.connect(g); } else s.connect(g);
    if (o.am) { const m = ac.createOscillator(), mg = ac.createGain(), v = ac.createGain(); m.frequency.value = o.am; mg.gain.value = 0.5; v.gain.value = 0.5; m.connect(mg); mg.connect(v.gain); g.connect(v); last = v; m.start(t); m.stop(t + dur + 0.03); }
    last.connect(this.out); s.start(t); s.stop(t + dur + 0.03);
  }
  // modulation de fréquence : timbres métalliques (rapport non entier) ou cloches
  fm(o) {
    const ac = this.ac, t = this.t0 + (o.at || 0), dur = o.dur, c = ac.createOscillator(), m = ac.createOscillator(), mg = ac.createGain(), g = ac.createGain();
    c.frequency.setValueAtTime(o.fc, t); if (o.f1) c.frequency.exponentialRampToValueAtTime(o.f1, t + dur); m.frequency.value = o.fc * (o.ratio || 1.41);
    mg.gain.setValueAtTime(o.fc * (o.idx || 2), t); mg.gain.exponentialRampToValueAtTime(Math.max(1, o.fc * 0.05), t + dur);
    this.env(g, t, dur, o.vol, o.atk); m.connect(mg); mg.connect(c.frequency); c.connect(g); g.connect(this.out); c.start(t); m.start(t); c.stop(t + dur + 0.03); m.stop(t + dur + 0.03);
  }
  // voix : une source riche (dents de scie) et un souffle passent dans deux formants (ceux d'une voyelle)
  vox(o) {
    const ac = this.ac, t = this.t0 + (o.at || 0), dur = o.dur, s = ac.createOscillator(), g = ac.createGain(), F = VOWEL[o.vowel || 'a'], k = o.shift || 1;
    s.type = 'sawtooth'; s.frequency.setValueAtTime(Math.max(30, o.f0), t); s.frequency.exponentialRampToValueAtTime(Math.max(30, o.f1 || o.f0), t + dur);
    if (o.vib) { const l = ac.createOscillator(), lg = ac.createGain(); l.frequency.value = o.vib; lg.gain.value = o.f0 * 0.035; l.connect(lg); lg.connect(s.frequency); l.start(t); l.stop(t + dur + 0.03); }
    const pre = ac.createGain(); pre.gain.value = 1; s.connect(pre);
    if (o.rough) { const m = ac.createOscillator(), mg = ac.createGain(); m.frequency.value = o.rough; mg.gain.value = 0.6; pre.gain.value = 0.55; m.connect(mg); mg.connect(pre.gain); m.start(t); m.stop(t + dur + 0.03); }   // voix rocailleuse
    const nz = ac.createBufferSource(), ng = ac.createGain(); nz.buffer = SfxKit.noiseBuf(ac); nz.loop = true; ng.gain.value = o.breath === undefined ? 0.25 : o.breath; nz.connect(ng); ng.connect(pre);
    [[F[0] * k, 7, 1], [F[1] * k, 9, 0.7], [2900 * k, 8, 0.22]].forEach(([f, q, v]) => { const b = ac.createBiquadFilter(), bg = ac.createGain(); b.type = 'bandpass'; b.frequency.value = f; b.Q.value = q; bg.gain.value = v; pre.connect(b); b.connect(bg); bg.connect(g); });
    this.env(g, t, dur, o.vol * (o.vowel === 'i' ? 4.6 : 6) * (o.rough ? 1.5 : 1), o.atk === undefined ? 0.12 : o.atk); g.connect(this.out); s.start(t); nz.start(t, sfxRnd()); s.stop(t + dur + 0.03); nz.stop(t + dur + 0.03);
  }
}

// --- voix : une famille par type de créature ; kind = effort (coup), big (coup puissant), hurt (touché), ko, taunt, pick (choisi au menu)
function sfxVoice(P, o) {
  const sd = soundOf(o.ch), p = sd.p, kind = o.kind || 'effort', V = (o.vol || 1) * 0.9;
  switch (sd.v) {
    case 'man': case 'woman': case 'imp': case 'goblin': {
      const hi = sd.v === 'imp', sh = sd.sh || (hi ? 1.3 : sd.v === 'goblin' ? 0.88 : 1), vw = sd.vw || (hi ? 'i' : 'a'), rough = sd.rough ? 38 : sd.v === 'goblin' ? 52 : hi ? 74 : 0, base = { shift: sh, rough };
      if (kind === 'effort') P.vox(Object.assign({ f0: P.j(p * 1.2), f1: p * 0.92, dur: 0.13, vol: 0.13 * V, vowel: vw }, base));
      else if (kind === 'big') P.vox(Object.assign({ f0: P.j(p * 1.38), f1: p * 1.02, dur: hi ? 0.22 : 0.3, vol: 0.17 * V, vowel: vw, atk: 0.08 }, base));
      else if (kind === 'hurt') P.vox(Object.assign({ f0: P.j(p * 1.6), f1: p * 1.12, dur: 0.17, vol: 0.15 * V, vowel: hi ? 'i' : sd.v === 'goblin' ? 'o' : 'u', breath: 0.4 }, base));
      else if (kind === 'ko') P.vox(Object.assign({ f0: p * 2.0, f1: p * 0.95, dur: 0.75, vol: 0.2 * V, vowel: 'a', vib: 7, atk: 0.06 }, base));
      else if (kind === 'taunt') [0, 0.13, 0.26].slice(0, hi ? 3 : 2).forEach((at, i) => P.vox(Object.assign({ at, f0: p * (1.25 + i * 0.12), f1: p * (1.05 + i * 0.12), dur: 0.1, vol: 0.14 * V, vowel: hi ? 'i' : 'a' }, base)));
      else P.vox(Object.assign({ f0: p * 1.05, f1: p * 1.4, dur: 0.16, vol: 0.14 * V, vowel: hi ? 'i' : 'e' }, base));
      if (sd.v === 'goblin') P.n({ dur: 0.07, vol: 0.1 * V, type: 'bandpass', f0: 1100, f1: 700, q: 4, at: kind === 'ko' ? 0.1 : 0 });   // reniflement
      break;
    }
    case 'beast': case 'golem': {                                          // grognement : dents de scie graves, tremblées, étouffées
      const g = sd.v === 'golem', am = g ? 22 : 36, lp = g ? 950 : 1100, d = kind === 'ko' ? 0.8 : kind === 'big' ? 0.34 : kind === 'taunt' ? 0.42 : 0.17;
      const up = kind === 'hurt' ? 1.9 : kind === 'ko' ? 2.2 : kind === 'pick' ? 1.2 : 1.5;
      P.o({ type: 'sawtooth', f0: P.j(p * up), f1: p * (kind === 'pick' ? 1.7 : 0.9), dur: d, vol: (g ? 0.42 : 0.3) * V, am, lp, atk: 0.1 });
      P.o({ type: 'square', f0: P.j(p * up * 0.5), f1: p * 0.5, dur: d, vol: 0.12 * V, am, lp: lp * 0.7, atk: 0.1 });
      if (g) P.n({ dur: d * 0.9, vol: 0.2 * V, type: 'bandpass', f0: 900, f1: 380, q: 1.2, atk: 0.2 });                                         // la pierre qui racle
      else if (sd.extra === 'hoot') (kind === 'taunt' ? [0.02, 0.2] : [0.01]).forEach(at => P.o({ at, type: 'sine', f0: p * 4.2, f1: p * (kind === 'hurt' || kind === 'ko' ? 3 : 5.8), dur: kind === 'ko' ? 0.5 : 0.12, vol: 0.13 * V, atk: 0.2 }));   // le singe : « hou »
      else if (sd.extra === 'clink') P.fm({ fc: P.j(2500), ratio: 1.73, idx: 2.2, dur: 0.09, vol: 0.06 * V });                                         // le cuirassé : sa cuirasse tinte
      break;
    }
    case 'bone': {                                                         // les squelettes n'ont pas de voix : ils cliquettent
      const n = kind === 'ko' ? 9 : kind === 'big' || kind === 'taunt' ? 5 : kind === 'hurt' ? 4 : 3;
      for (let i = 0; i < n; i++) { const at = i * (kind === 'ko' ? 0.055 : 0.034) * (0.8 + sfxRnd() * 0.5), f = (760 + sfxRnd() * 720) * p * (kind === 'ko' ? 1 - i * 0.05 : 1);
        P.o({ at, type: 'triangle', f0: f, f1: f * 0.72, dur: 0.035, vol: 0.13 * V }); P.n({ at, dur: 0.02, vol: 0.08 * V, type: 'bandpass', f0: f * 2.2, q: 3 }); }
      if (kind === 'ko' || kind === 'hurt') P.fm({ fc: 420 * p, ratio: 2.76, idx: 1.2, dur: kind === 'ko' ? 0.4 : 0.12, vol: 0.09 * V, f1: 260 * p });   // le crâne qui sonne creux
      const L = kind === 'ko' ? 0.5 : kind === 'big' || kind === 'taunt' ? 0.22 : 0.12;
      if (sd.extra === 'hiss') P.n({ dur: L, vol: 0.09 * V, type: 'highpass', f0: 5200, atk: 0.3 });                                                    // coupe-jarret : un sifflement entre les dents
      else if (sd.extra === 'wood') [0, 0.05].forEach(at => P.fm({ at, fc: P.j(540), ratio: 1.5, idx: 1.2, dur: 0.06, vol: 0.14 * V }));                    // pantin de bois : deux coups de claves
      else if (sd.extra === 'clink') P.fm({ fc: P.j(2700), ratio: 1.73, idx: 2.4, dur: L, vol: 0.07 * V });                                          // vieux soldat : la ferraille suit
      else if (sd.extra === 'wail') P.o({ type: 'sine', f0: P.j(330), f1: kind === 'ko' ? 150 : 260, dur: L + 0.1, vol: 0.09 * V, am: 9, atk: 0.3 });   // nécromancien : une plainte
      else if (sd.extra === 'bell') P.fm({ fc: P.j(1760), ratio: 2, idx: 0.9, dur: L + 0.12, vol: 0.08 * V });                                       // médium : une clochette
      break;
    }
    case 'robot': {                                                        // bips carrés
      const seq = kind === 'effort' ? [2, 3] : kind === 'big' ? [2, 3, 4] : kind === 'hurt' ? [4, 3, 2.2] : kind === 'taunt' ? [2, 3, 2, 4] : kind === 'pick' ? [2, 2.5, 3, 4] : null;
      if (seq) seq.forEach((m, i) => P.o({ at: i * 0.045, type: 'square', f0: p * m, f1: p * m, dur: 0.045, vol: 0.14 * V, lp: 2600 }));
      else { P.o({ type: 'square', f0: p * 4, f1: p * 0.5, dur: 0.6, vol: 0.16 * V, lp: 2400, am: 30 }); P.n({ dur: 0.5, vol: 0.1 * V, type: 'bandpass', f0: 3000, f1: 500, q: 2 }); }   // KO : la tension tombe
      break;
    }
    case 'synth': {                                                        // Nova : carillons
      if (kind === 'ko') { P.fm({ fc: p * 2, f1: p * 0.5, ratio: 2, idx: 1.5, dur: 0.7, vol: 0.24 * V }); P.o({ type: 'sine', f0: p * 3, f1: p * 0.75, dur: 0.7, vol: 0.1 * V, am: 9 }); }
      else if (kind === 'hurt') P.fm({ fc: P.j(p * 1.5), f1: p * 0.8, ratio: 2, idx: 2, dur: 0.16, vol: 0.2 * V });
      else if (kind === 'taunt' || kind === 'pick') [1, 1.25, 1.5, 2].forEach((m, i) => P.fm({ at: i * 0.07, fc: p * m, ratio: 2, idx: 1, dur: 0.22, vol: 0.15 * V }));
      else P.fm({ fc: P.j(p * (kind === 'big' ? 1 : 1.25)), f1: p * (kind === 'big' ? 2 : 1.6), ratio: 2, idx: 1.2, dur: kind === 'big' ? 0.24 : 0.12, vol: 0.18 * V });
      break;
    }
    case 'bird': {                                                         // pépiements, et un cri rauque quand ça fait mal
      if (kind === 'hurt' || kind === 'ko') { const d = kind === 'ko' ? 0.6 : 0.14; P.o({ type: 'sawtooth', f0: P.j(p * 0.75), f1: p * (kind === 'ko' ? 0.3 : 0.55), dur: d, vol: 0.16 * V, am: 60 }); P.n({ dur: d, vol: 0.12 * V, type: 'bandpass', f0: 2600, f1: 1500, q: 4 }); }
      else (kind === 'effort' ? [0] : kind === 'big' ? [0, 0.07] : [0, 0.08, 0.16]).forEach((at, i) => P.o({ at, type: 'sine', f0: P.j(p * (1 + i * 0.12)), f1: p * (1.55 + i * 0.12), dur: 0.06, vol: 0.2 * V, atk: 0.1 }));
      break;
    }
  }
}

// --- recettes : (P, a, o) — a est un nombre (puissance, taille…), o des précisions (élément, matière, combattant)
const SFX = {
  // Impact. a = force (≈ éjection, de 10 à 200) ; o.el = tranchant, contondant, feu, magie, vent, perçant.
  hit(P, a, o) {
    const p = clamp((a || 20) / 150, 0.08, 1), el = elFamily(o.el), B = { blunt: 1, slash: 0.42, pierce: 0.5, fire: 0.6, magic: 0.32, wind: 0.42 }[el], D = el === 'pierce' ? 0.4 : 1;
    // le corps du coup : un « poc » dans le médium (un haut-parleur de téléphone ne rend pas les graves) doublé d'une basse
    P.o({ type: 'triangle', f0: P.j(340 - 110 * p), f1: 90, dur: (0.07 + 0.13 * p) * D, vol: (0.26 + 0.26 * p) * B });
    P.o({ type: 'sine', f0: 150 - 50 * p, f1: 45, dur: (0.08 + 0.2 * p) * D, vol: (0.16 + 0.2 * p) * B });
    if (p > 0.5) { P.o({ type: 'sine', f0: 72, f1: 27, dur: 0.3 + 0.35 * p, vol: 0.22 * p }); P.n({ dur: 0.26 + 0.3 * p, vol: 0.28 * p, f0: 2400, f1: 300 }); }     // coup lourd : un grondement en dessous
    if (p > 0.8) P.n({ dur: 0.4, vol: 0.1, type: 'bandpass', f0: 600, f1: 2400, q: 1.2, atk: 0.5, at: 0.03 });        // et l'air que fend la victime qui s'envole
    switch (el) {
      case 'slash': P.n({ dur: 0.07 + 0.11 * p, vol: 0.4 + 0.3 * p, type: 'bandpass', f0: P.j(7600), f1: 2400, q: 1.1 }); P.n({ dur: 0.03, vol: 0.22, type: 'highpass', f0: 5200 }); P.fm({ fc: P.j(2300 - 500 * p), ratio: 1.41, idx: 2.5, dur: 0.11 + 0.14 * p, vol: 0.11 + 0.1 * p }); break;
      case 'pierce': P.n({ dur: 0.028, vol: 0.34 + 0.18 * p, type: 'bandpass', f0: 3600, q: 1.5 }); P.o({ type: 'triangle', f0: P.j(680), f1: 210, dur: 0.045, vol: 0.26 + 0.14 * p }); break;
      case 'fire': P.n({ dur: 0.2 + 0.26 * p, vol: 0.3 + 0.24 * p, f0: 520, f1: 3800, q: 0.7, atk: 0.15 }); for (let i = 0; i < 4 + Math.floor(p * 5); i++) P.n({ at: 0.02 + sfxRnd() * (0.12 + 0.2 * p), dur: 0.012, vol: 0.2, type: 'highpass', f0: 2500 + sfxRnd() * 3000 }); break;
      case 'magic': P.fm({ fc: P.j(1320), f1: 880, ratio: 3.5, idx: 1.4, dur: 0.3 + 0.24 * p, vol: 0.2 + 0.1 * p }); P.fm({ fc: P.j(1980), ratio: 2, idx: 0.8, dur: 0.24, vol: 0.11, at: 0.02 }); P.n({ dur: 0.12 + 0.1 * p, vol: 0.12 + 0.1 * p, type: 'highpass', f0: 5200 }); break;
      case 'wind': P.n({ dur: 0.24 + 0.2 * p, vol: 0.3 + 0.22 * p, type: 'bandpass', f0: 3400, f1: 600, q: 1.6, atk: 0.2 }); P.n({ dur: 0.1, vol: 0.12, type: 'highpass', f0: 6000, atk: 0.3 }); break;
      default: P.n({ dur: 0.05 + 0.09 * p, vol: 0.3 + 0.13 * p, f0: P.j(1900 + 2500 * p), f1: 380 }); if (p > 0.3) P.n({ dur: 0.022, vol: 0.14 + 0.2 * p, type: 'bandpass', f0: 2200, q: 0.8 });   // contondant : claque sèche
    }
  },
  // Sifflement d'un coup qui part. a = ampleur (0 à 1) ; o.kind = limb (poing, pied), blade (lame), magic, fire, wind.
  swing(P, a, o) {
    const s = clamp(a || 0.3, 0, 1), k = o.kind || 'limb';
    if (k === 'blade') { P.n({ dur: 0.1 + 0.12 * s, vol: 0.09 + 0.1 * s, type: 'bandpass', f0: P.j(1500 - 500 * s), f1: 5200 - 2200 * s, q: 2.6, atk: 0.45 }); P.n({ dur: 0.07 + 0.06 * s, vol: 0.04 + 0.03 * s, type: 'highpass', f0: 6000, atk: 0.5, at: 0.02 }); }
    else if (k === 'magic') { P.o({ type: 'sine', f0: P.j(620), f1: 1300, dur: 0.14 + 0.1 * s, vol: 0.05 + 0.04 * s, atk: 0.4 }); P.n({ dur: 0.12 + 0.1 * s, vol: 0.04 + 0.04 * s, type: 'highpass', f0: 4500, atk: 0.4 }); }
    else if (k === 'fire') P.n({ dur: 0.16 + 0.16 * s, vol: 0.1 + 0.1 * s, f0: 300, f1: 1700, q: 1, atk: 0.4 });
    else if (k === 'wind') P.n({ dur: 0.16 + 0.14 * s, vol: 0.09 + 0.09 * s, type: 'bandpass', f0: 400, f1: 1900, q: 1.2, atk: 0.5 });
    else P.n({ dur: 0.08 + 0.12 * s, vol: 0.08 + 0.12 * s, type: 'bandpass', f0: P.j(420 + 300 * (1 - s)), f1: 1500 - 650 * s, q: 1.5, atk: 0.4 });
  },
  // Pas. o.mat = matière ; a = poids (0 léger, 1 lourd) ; o.alt alterne les deux pieds.
  step(P, a, o) {
    const w = clamp(a || 0.4, 0, 1), d = o.alt ? 0.93 : 1.05, v = (o.walk ? 0.6 : 1);
    switch (o.mat) {
      case 'bone': P.o({ type: 'triangle', f0: P.j(1150 * d, 0.12), f1: 760, dur: 0.03, vol: 0.085 * v }); P.o({ type: 'triangle', f0: P.j(820 * d, 0.12), f1: 600, dur: 0.025, vol: 0.05 * v, at: 0.028 }); break;
      case 'stone': P.o({ type: 'triangle', f0: 300 * d, f1: 110, dur: 0.1, vol: 0.14 * v }); P.n({ dur: 0.11, vol: 0.3 * v, f0: 1800, f1: 380 }); break;
      case 'metal': P.o({ type: 'triangle', f0: 210 * d, f1: 90, dur: 0.05, vol: 0.1 * v }); P.fm({ fc: P.j(1700 * d), ratio: 2.3, idx: 1.5, dur: 0.04, vol: 0.06 * v }); break;
      case 'paw': P.o({ type: 'triangle', f0: (330 - 70 * w) * d, f1: 130, dur: 0.06, vol: (0.08 + 0.06 * w) * v }); P.n({ dur: 0.055, vol: 0.17 * v, f0: 1100, f1: 380 }); break;
      case 'claw': P.n({ dur: 0.014, vol: 0.085 * v, type: 'highpass', f0: 3000 * d }); P.n({ dur: 0.012, vol: 0.05 * v, type: 'highpass', f0: 3600, at: 0.03 }); break;
      case 'soft': P.n({ dur: 0.045, vol: 0.17 * v, f0: 800 * d, f1: 340 }); break;
      default: P.n({ dur: 0.05, vol: 0.18 * v, f0: P.j(1500 * d), f1: 400 }); P.o({ type: 'triangle', f0: (330 - 70 * w) * d, f1: 140, dur: 0.045, vol: (0.06 + 0.05 * w) * v });
    }
    if (o.clink) P.fm({ fc: P.j(3000, 0.15), ratio: 1.73, idx: 2, dur: 0.045, vol: 0.03 * v, at: 0.012 });           // la ferraille de l'armure
  },
  // Saut. o.air = saut en l'air ; a = poids ; o.bird = battement d'ailes.
  jump(P, a, o) {
    const w = clamp(a || 0.4, 0, 1);
    if (o.bird) { [0, 0.075].forEach(at => P.n({ at, dur: 0.07, vol: 0.13, f0: 950, f1: 420, atk: 0.25 })); return; }
    if (o.air) { P.o({ type: 'sine', f0: P.j(520 - 180 * w), f1: 1080 - 300 * w, dur: 0.12, vol: 0.085, atk: 0.15 }); P.n({ dur: 0.14, vol: 0.09, type: 'bandpass', f0: 900, f1: 2700, q: 1.4, atk: 0.35 }); }
    else { P.n({ dur: 0.12, vol: 0.12 + 0.05 * w, type: 'bandpass', f0: 520, f1: 1700 - 450 * w, q: 1.3, atk: 0.3 }); P.o({ type: 'triangle', f0: P.j(390 - 130 * w), f1: 640 - 200 * w, dur: 0.08, vol: 0.055 }); }
  },
  // Réception. a = choc (poids × vitesse de chute, 0 à 1) ; o.mat, o.clink.
  land(P, a, o) {
    const k = clamp(a === undefined ? 0.25 : a, 0.05, 1);
    P.o({ type: 'triangle', f0: P.j(270 - 110 * k), f1: 70, dur: 0.05 + 0.11 * k, vol: 0.1 + 0.3 * k }); P.o({ type: 'sine', f0: 120 - 50 * k, f1: 40, dur: 0.06 + 0.12 * k, vol: 0.06 + 0.24 * k }); P.n({ dur: 0.05 + 0.09 * k, vol: 0.12 + 0.3 * k, f0: 1000 + 1500 * k, f1: 300 });
    if (o.mat === 'bone') P.o({ type: 'triangle', f0: P.j(980, 0.15), f1: 640, dur: 0.035, vol: 0.07, at: 0.01 });
    else if (o.mat === 'stone') P.n({ dur: 0.16, vol: 0.14, f0: 380, f1: 110, at: 0.02 });
    else if (o.mat === 'metal') P.fm({ fc: P.j(1500), ratio: 2.3, idx: 1.5, dur: 0.05, vol: 0.05 });
    if (o.clink) P.fm({ fc: P.j(2800, 0.15), ratio: 1.73, idx: 2.2, dur: 0.07, vol: 0.045, at: 0.01 });
  },
  ff(P) { P.n({ dur: 0.09, vol: 0.07, type: 'bandpass', f0: 2600, f1: 700, q: 1.6 }); },
  dash(P, a, o) { P.n({ dur: 0.11, vol: 0.12, type: 'bandpass', f0: 650, f1: 2300, q: 1.2, atk: 0.25 }); P.n({ dur: 0.05, vol: 0.09, f0: 800, f1: 300 }); },
  skid(P) { P.n({ dur: 0.14, vol: 0.085, type: 'bandpass', f0: P.j(1900), f1: 850, q: 3 }); },
  shieldUp(P) { P.o({ type: 'sine', f0: 280, f1: 470, dur: 0.1, vol: 0.09, atk: 0.2 }); P.o({ type: 'triangle', f0: 560, f1: 940, dur: 0.1, vol: 0.035, atk: 0.2 }); },
  shieldDown(P) { P.o({ type: 'sine', f0: 430, f1: 250, dur: 0.07, vol: 0.05 }); },
  // Coup arrêté par le bouclier : choc sourd et résonance de bulle ; la matière du coup s'entend par-dessus.
  shield(P, a, o) {
    const el = elFamily(o.el);
    P.o({ type: 'sine', f0: P.j(640), f1: 520, dur: 0.13, vol: 0.2 }); P.fm({ fc: P.j(960), ratio: 2.4, idx: 1.4, dur: 0.16, vol: 0.085 }); P.n({ dur: 0.06, vol: 0.24, f0: 950, f1: 300 });
    if (el === 'slash' || el === 'pierce') P.fm({ fc: P.j(2600), ratio: 1.41, idx: 2.5, dur: 0.08, vol: 0.07 });
  },
  shieldBreak(P) {
    for (let i = 0; i < 7; i++) P.fm({ at: sfxRnd() * 0.22, fc: 1700 + sfxRnd() * 2600, ratio: 1.6, idx: 2, dur: 0.12 + sfxRnd() * 0.15, vol: 0.09 });
    P.n({ dur: 0.35, vol: 0.4, type: 'highpass', f0: 3200 }); P.o({ type: 'sine', f0: 240, f1: 50, dur: 0.4, vol: 0.4 }); P.o({ type: 'square', f0: 1500, f1: 220, dur: 0.38, vol: 0.1, lp: 3000 });
  },
  roll(P) { P.n({ dur: 0.2, vol: 0.12, type: 'bandpass', f0: 480, f1: 1500, q: 1.2, atk: 0.45 }); },
  spot(P) { P.n({ dur: 0.1, vol: 0.085, type: 'bandpass', f0: 1500, f1: 3100, q: 2, atk: 0.4 }); },
  airdodge(P) { P.n({ dur: 0.16, vol: 0.11, type: 'bandpass', f0: 900, f1: 2900, q: 1.5, atk: 0.4 }); P.o({ type: 'sine', f0: 700, f1: 1250, dur: 0.12, vol: 0.035, atk: 0.3 }); },
  getup(P) { P.n({ dur: 0.12, vol: 0.11, f0: 700, f1: 1500, atk: 0.4 }); },
  ledge(P) { P.n({ dur: 0.02, vol: 0.12, type: 'highpass', f0: 2600 }); P.o({ type: 'triangle', f0: 700, f1: 920, dur: 0.05, vol: 0.075 }); P.n({ dur: 0.05, vol: 0.07, f0: 600 }); },
  grab(P) { P.n({ dur: 0.06, vol: 0.2, f0: 1300, f1: 380 }); P.o({ type: 'square', f0: 210, f1: 140, dur: 0.05, vol: 0.08, lp: 1200 }); },
  throwing(P) { P.n({ dur: 0.2, vol: 0.16, type: 'bandpass', f0: 380, f1: 1700, q: 1.3, atk: 0.4 }); },
  body(P, a) { const k = clamp(a || 0.5, 0.1, 1); P.o({ type: 'triangle', f0: 220, f1: 60, dur: 0.12, vol: 0.24 * k + 0.08 }); P.n({ dur: 0.1, vol: 0.2 * k + 0.06, f0: 1100, f1: 240 }); },   // corps qui heurte le sol ou un mur
  // Sortie de l'écran : détonation, grondement, et un sifflet qui monte
  ko(P) {
    P.o({ type: 'sine', f0: 115, f1: 26, dur: 0.95, vol: 0.5 }); P.o({ type: 'triangle', f0: 320, f1: 60, dur: 0.5, vol: 0.3 }); P.n({ dur: 0.8, vol: 0.5, f0: 4200, f1: 260 }); P.n({ dur: 0.05, vol: 0.4, type: 'bandpass', f0: 2400, q: 0.7 });
    P.o({ type: 'sawtooth', f0: 320, f1: 2500, dur: 0.5, vol: 0.09, lp: 3500, atk: 0.3 }); for (let i = 0; i < 5; i++) P.fm({ at: 0.05 + i * 0.07, fc: 1500 + i * 420, ratio: 2, idx: 1, dur: 0.2, vol: 0.05 });
  },
  respawn(P) { [660, 990, 1320].forEach((f, i) => P.fm({ at: i * 0.07, fc: f, ratio: 2, idx: 0.8, dur: 0.3, vol: 0.06 })); },
  charge(P, a) { const k = clamp(a || 0, 0, 1); P.o({ type: 'triangle', f0: 200 * (1 + k * 1.4), f1: 228 * (1 + k * 1.4), dur: 0.075, vol: 0.04 + 0.025 * k, atk: 0.3 }); },
  charged(P) { P.fm({ fc: 1760, ratio: 2, idx: 1, dur: 0.22, vol: 0.09 }); P.fm({ fc: 2640, ratio: 2, idx: 0.8, dur: 0.2, vol: 0.06, at: 0.05 }); },
  finisher(P, a) { P.n({ dur: 0.5, vol: 0.5, f0: 2200, f1: 400 }); P.o({ type: 'sine', f0: 90, f1: 34, dur: 0.7, vol: 0.5 }); P.o({ type: 'triangle', f0: 300, f1: 70, dur: 0.35, vol: 0.3 }); P.o({ type: 'sawtooth', f0: a ? 220 : 330, f1: a ? 1760 : 1320, dur: 0.45, vol: 0.14, at: 0.04, lp: 4000 }); P.n({ dur: 0.03, vol: 0.3, type: 'highpass', f0: 3000 }); },
  // --- effets propres aux coups spéciaux
  chew(P) { P.n({ dur: 0.05, vol: 0.16, f0: 900 }); P.o({ type: 'square', f0: 170, f1: 90, dur: 0.07, vol: 0.12, lp: 1400 }); },
  spit(P) { P.n({ dur: 0.12, vol: 0.2, f0: 2600, f1: 900 }); P.o({ type: 'triangle', f0: 300, f1: 700, dur: 0.1, vol: 0.13 }); },
  shoot(P, a, o) {
    const el = elFamily(o.el);
    if (el === 'pierce' || el === 'slash') { P.o({ type: 'triangle', f0: P.j(190), f1: 120, dur: 0.09, vol: 0.16 }); P.n({ dur: 0.1, vol: 0.12, type: 'bandpass', f0: 2500, f1: 5000, q: 3, atk: 0.2 }); }      // corde qui claque, trait qui file
    else if (el === 'fire') { P.n({ dur: 0.22, vol: 0.2, f0: 400, f1: 2400, atk: 0.2 }); P.o({ type: 'sawtooth', f0: 160, f1: 90, dur: 0.14, vol: 0.08, lp: 900 }); }
    else if (el === 'blunt') { P.n({ dur: 0.1, vol: 0.16, type: 'bandpass', f0: 500, f1: 1500, q: 1.3, atk: 0.3 }); P.o({ type: 'sine', f0: 150, f1: 90, dur: 0.07, vol: 0.12 }); }
    else if (el === 'wind') P.n({ dur: 0.24, vol: 0.18, type: 'bandpass', f0: 420, f1: 2200, q: 1.2, atk: 0.4 });
    else { P.fm({ fc: P.j(980), f1: 520, ratio: 2, idx: 1.6, dur: 0.16, vol: 0.11 }); P.n({ dur: 0.1, vol: 0.06, type: 'highpass', f0: 4800 }); }
  },
  foot(P) { P.o({ type: 'square', f0: 520, f1: 180, dur: 0.09, vol: 0.13, lp: 2400 }); P.n({ dur: 0.05, vol: 0.18, f0: 900 }); },
  tip(P) { P.fm({ fc: 2400, f1: 3200, ratio: 2, idx: 1, dur: 0.12, vol: 0.13 }); P.fm({ fc: 3600, ratio: 1.5, idx: 1.5, dur: 0.08, vol: 0.06 }); },
  blast(P, a) { const k = clamp((a || 50) / 90, 0.4, 1.2); P.o({ type: 'sine', f0: 150, f1: 34, dur: 0.3 * k + 0.1, vol: 0.5 }); P.n({ dur: 0.28 * k + 0.08, vol: 0.34, f0: 3000, f1: 300 }); P.n({ dur: 0.02, vol: 0.3, type: 'highpass', f0: 2500 }); },
  taunt(P) { [523, 659, 784].forEach((f, i) => P.o({ type: 'square', f0: f, f1: f, dur: 0.09, vol: 0.06, at: i * 0.08, lp: 2800 })); },
  clank(P) { P.fm({ fc: P.j(1900), ratio: 1.41, idx: 3, dur: 0.14, vol: 0.16 }); P.fm({ fc: P.j(2700), ratio: 1.73, idx: 2, dur: 0.1, vol: 0.09, at: 0.01 }); P.n({ dur: 0.04, vol: 0.2, type: 'highpass', f0: 5000 }); },
  parry(P) { P.fm({ fc: 1500, f1: 2400, ratio: 2, idx: 1.2, dur: 0.16, vol: 0.14 }); P.o({ type: 'triangle', f0: 900, f1: 1800, dur: 0.18, vol: 0.12, at: 0.03 }); },
  curse(P) { P.o({ type: 'sawtooth', f0: 220, f1: 110, dur: 0.35, vol: 0.1, lp: 1500 }); P.o({ type: 'sine', f0: 660, f1: 330, dur: 0.3, vol: 0.09, at: 0.03, am: 11 }); },
  backstab(P) { P.n({ dur: 0.08, vol: 0.2, type: 'bandpass', f0: 6500, f1: 3000, q: 1.5 }); P.fm({ fc: 2800, f1: 1900, ratio: 1.41, idx: 2, dur: 0.14, vol: 0.11, at: 0.02 }); P.o({ type: 'sawtooth', f0: 1400, f1: 500, dur: 0.12, vol: 0.08, lp: 3000 }); },
  tk(P) { P.o({ type: 'sine', f0: 520, f1: 980, dur: 0.16, vol: 0.11 }); P.o({ type: 'triangle', f0: 1560, f1: 1040, dur: 0.12, vol: 0.07, at: 0.04 }); },
  boost(P) { P.n({ dur: 0.22, vol: 0.2, f0: 1400, f1: 2600 }); P.o({ type: 'sawtooth', f0: 160, f1: 420, dur: 0.2, vol: 0.1, lp: 1800 }); },
  shade(P) { P.n({ dur: 0.14, vol: 0.1, f0: 900, f1: 300 }); P.o({ type: 'sine', f0: 300, f1: 140, dur: 0.16, vol: 0.08 }); },
  snap(P) { P.fm({ fc: 1700, f1: 900, ratio: 1.41, idx: 3, dur: 0.06, vol: 0.14 }); P.n({ dur: 0.06, vol: 0.24, type: 'highpass', f0: 3600 }); P.o({ type: 'triangle', f0: 240, f1: 160, dur: 0.1, vol: 0.12, at: 0.02 }); },
  tickc(P) { P.o({ type: 'sine', f0: 330, f1: 250, dur: 0.08, vol: 0.06 }); },
  leech(P) { P.o({ type: 'triangle', f0: 520, f1: 880, dur: 0.1, vol: 0.1 }); P.o({ type: 'sine', f0: 780, f1: 1180, dur: 0.1, vol: 0.07, at: 0.05 }); },
  tech(P) { P.o({ type: 'triangle', f0: 620, f1: 1240, dur: 0.08, vol: 0.13 }); P.n({ dur: 0.04, vol: 0.12, f0: 900 }); },
  // --- interface
  tick(P) { P.o({ type: 'triangle', f0: 880, f1: 760, dur: 0.035, vol: 0.09 }); },
  ok(P) { P.o({ type: 'triangle', f0: 620, f1: 620, dur: 0.06, vol: 0.12 }); P.o({ type: 'triangle', f0: 930, f1: 930, dur: 0.11, vol: 0.12, at: 0.055 }); },
  back(P) { P.o({ type: 'triangle', f0: 620, f1: 620, dur: 0.05, vol: 0.1 }); P.o({ type: 'triangle', f0: 415, f1: 415, dur: 0.09, vol: 0.1, at: 0.05 }); },
  start(P) { P.n({ dur: 0.3, vol: 0.16, type: 'bandpass', f0: 400, f1: 3200, q: 1.2, atk: 0.6 }); [392, 587, 784].forEach(f => P.o({ type: 'triangle', f0: f, f1: f, dur: 0.4, vol: 0.085, at: 0.2 })); P.o({ type: 'sine', f0: 98, f1: 60, dur: 0.3, vol: 0.3, at: 0.2 }); },
  pause(P) { P.o({ type: 'triangle', f0: 700, f1: 520, dur: 0.08, vol: 0.1 }); },
  count(P) { P.o({ type: 'square', f0: 440, f1: 440, dur: 0.11, vol: 0.085, lp: 2200 }); P.o({ type: 'sine', f0: 880, f1: 880, dur: 0.08, vol: 0.06 }); P.n({ dur: 0.02, vol: 0.1, type: 'highpass', f0: 3000 }); },
  go(P) { [587, 880, 1175].forEach(f => P.o({ type: 'square', f0: f, f1: f, dur: 0.34, vol: 0.06, lp: 3200 })); P.o({ type: 'sine', f0: 147, f1: 110, dur: 0.3, vol: 0.25 }); P.n({ dur: 0.25, vol: 0.12, type: 'highpass', f0: 4000, atk: 0.05 }); },
  end(P) { P.o({ type: 'sine', f0: 120, f1: 40, dur: 0.5, vol: 0.5 }); P.n({ dur: 0.3, vol: 0.25, f0: 2500, f1: 300 }); [392, 494, 587, 784].forEach((f, i) => P.o({ type: 'triangle', f0: f, f1: f, dur: 0.5, vol: 0.13, at: 0.12 + i * 0.09 })); },
  voice(P, a, o) { sfxVoice(P, o); },
};
SFX.dodge = SFX.spot; SFX.break = SFX.shieldBreak;

// ------------------------------------------------ enregistrements
// Les sons du jeu sont de vrais enregistrements (SAMPLES, fabriqué par tools/sons.js). La synthèse ci-dessus ne sert plus que de secours :
// tant que la banque n'est pas décodée, ou pour un son qui n'a pas d'enregistrement.
const Bank = {
  buf: {}, last: {}, ready: false, n: 0, bad: 0, total: 0, started: false, waiters: [],
  load() {
    if (this.started || typeof SAMPLES === 'undefined' || typeof window === 'undefined') return; this.started = true;
    const OC = window.OfflineAudioContext || window.webkitOfflineAudioContext; if (!OC) return;
    let ctx; try { ctx = new OC(1, 2, 44100); } catch (e) { return; }                                  // décoder ne demande pas de geste de l'utilisateur : la banque est prête avant le premier toucher
    const jobs = []; for (const k of Object.keys(SAMPLES)) SAMPLES[k].forEach(d => jobs.push([k, d])); this.total = jobs.length; let next = 0;
    const lead = b => { const d = b.getChannelData(0), n = Math.min(d.length, 4000); let i = 0; while (i < n && Math.abs(d[i]) < 0.012) i++; return i >= n ? 0 : Math.max(0, i - 20) / b.sampleRate; };   // silence de tête laissé par le MP3
    const run = () => {
      if (next >= jobs.length) return; const [k, d] = jobs[next++]; let fired = false;
      const fin = b => { if (fired) return; fired = true; if (b) { (this.buf[k] || (this.buf[k] = [])).push({ b, off: lead(b) }); this.n++; } else this.bad++;
        if (this.n + this.bad >= this.total) { this.ready = this.n > 0; this.waiters.splice(0).forEach(f => f()); } else run(); };
      try { const bin = atob(d), u = new Uint8Array(bin.length); for (let j = 0; j < bin.length; j++) u[j] = bin.charCodeAt(j);
        const pr = ctx.decodeAudioData(u.buffer, b => fin(b), () => fin(null)); if (pr && pr.catch) pr.catch(() => fin(null)); } catch (e) { fin(null); }
    };
    for (let j = 0; j < 8; j++) run();
  },
  whenReady() { return new Promise(res => { if (this.ready || !this.started || (this.total && this.n + this.bad >= this.total)) res(); else this.waiters.push(res); }); },
  has(key) { const L = this.buf[key]; return !!(L && L.length); },
  pick(key, i) { const L = this.buf[key]; if (!L || !L.length) return null; if (i === undefined) { i = Math.floor(sfxRnd() * L.length); if (L.length > 1 && i === this.last[key]) i = (i + 1) % L.length; } this.last[key] = i; return L[i % L.length]; },   // jamais deux fois de suite le même extrait
};
class SmpKit {
  constructor(ac, out, t0, P) { this.ac = ac; this.out = out; this.t0 = t0; this.P = P; }
  // Joue un extrait de la famille `key`. o : vol, rate (vitesse, donc hauteur), jit (écart de vitesse tiré au hasard), at (retard), max (durée gardée, fondu compris), i (extrait imposé), lp / hp (filtre).
  s(key, o) {
    o = o || {}; const e = Bank.pick(key, o.i); if (!e) return false;
    const ac = this.ac, src = ac.createBufferSource(), g = ac.createGain(), t = this.t0 + (o.at || 0), jit = o.jit === undefined ? 0.07 : o.jit, rate = (o.rate || 1) * (1 + (sfxRnd() * 2 - 1) * jit), vol = o.vol === undefined ? 1 : o.vol;
    src.buffer = e.b; src.playbackRate.value = rate; g.gain.value = vol; let node = src;
    if (o.lp || o.hp) { const f = ac.createBiquadFilter(); f.type = o.lp ? 'lowpass' : 'highpass'; f.frequency.value = o.lp || o.hp; src.connect(f); node = f; }
    node.connect(g); g.connect(this.out);
    if (o.max && o.max < (e.b.duration - e.off) / rate) { g.gain.setValueAtTime(vol, t + o.max * 0.55); g.gain.linearRampToValueAtTime(0, t + o.max); src.start(t, e.off); src.stop(t + o.max + 0.03); } else src.start(t, e.off);
    return true;
  }
}
const VOICE_CHAIN = { effort: ['e'], big: ['b', 'e'], hurt: ['h', 'e'], ko: ['k', 'b', 'h', 'e'], taunt: ['t', 'b', 'e'], pick: ['p', 'j', 't', 'e'], jump: ['j'] };
const VOICE_VOL = { effort: 0.42, big: 0.56, hurt: 0.5, ko: 0.68, taunt: 0.56, pick: 0.52, jump: 0.34 };
// Les recettes en enregistrements. Mêmes noms et mêmes paramètres que SFX ; une recette qui renvoie false laisse la main à la synthèse.
const SMP = {
  hit(B, a, o) {
    const p = clamp((a || 20) / 150, 0.08, 1), el = elFamily(o.el), big = p > 0.66, mid = p > 0.33;
    const body = v => B.s(big ? 'ph' : 'pm', { vol: v * (0.5 + 0.5 * p), rate: big ? 1.08 - 0.12 * p : 1.3 - 0.45 * p });
    switch (el) {
      case 'slash': B.s('slice', { vol: 0.45 + 0.4 * p, rate: 1.2 - 0.35 * p }); body(0.6); if (mid) B.s('smack', { vol: 0.25 + 0.35 * p, rate: 1.05 }); if (big) B.s('blade', { vol: 0.42, rate: 0.82 }); break;
      case 'pierce': B.s('slice', { vol: 0.4 + 0.25 * p, rate: 1.55, max: 0.12 + 0.1 * p }); B.s('pm', { vol: 0.42 + 0.3 * p, rate: 1.45, max: 0.1 + 0.12 * p }); if (big) B.s('smack', { vol: 0.4, rate: 1.3 }); break;
      case 'fire': B.s('firehit', { vol: 0.42 + 0.45 * p, max: 0.28 + 0.5 * p, rate: 1.2 - 0.35 * p }); B.s('fireshot', { vol: 0.24 + 0.16 * p, rate: 1.25, max: 0.16 + 0.24 * p }); body(0.62); if (mid) B.s('smack', { vol: 0.3 * p, rate: 0.95 }); if (big) B.s('thud', { vol: 0.5, rate: 0.8 }); break;
      case 'magic': if (mid) B.s('icehit', { vol: 0.4 + 0.4 * p, max: 0.26 + 0.42 * p, rate: 1.15 - 0.25 * p }); else B.s('zap', { vol: 0.42, rate: 1.25 }); body(0.5); if (big) B.s('thud', { vol: 0.55, rate: 0.8 }); break;
      case 'wind': B.s('windhit', { vol: 0.45 + 0.35 * p, rate: 1.7 - 0.5 * p, max: 0.22 + 0.34 * p }); B.s('swl', { vol: 0.3 + 0.2 * p, rate: 1.5 - 0.5 * p }); body(0.5); break;
      default: body(1); B.s('smack', { vol: 0.3 + 0.5 * p, rate: 1.25 - 0.4 * p, max: mid ? 0 : 0.16 }); if (mid) B.s('thud', { vol: 0.25 + 0.4 * p, rate: 1.1 - 0.25 * p });
    }
    if (p > 0.78) B.s('boom', { vol: 0.28 + 0.5 * (p - 0.78), rate: 1.15, max: 0.6 });                     // gros coup : la détonation de l'éjection
  },
  swing(B, a, o) {
    const s = clamp(a || 0.3, 0, 1), k = o.kind || 'limb';
    if (k === 'blade') { B.s('blade', { vol: 0.16 + 0.16 * s, rate: 1.3 - 0.45 * s, max: 0.16 + 0.16 * s }); B.s('sw', { vol: 0.14 + 0.1 * s, rate: 2 - 0.6 * s }); }
    else if (k === 'magic') B.s('spell', { vol: 0.13 + 0.12 * s, rate: 1.35 - 0.35 * s, max: 0.2 + 0.12 * s });
    else if (k === 'fire') B.s('fireshot', { vol: 0.14 + 0.13 * s, rate: 1.3 - 0.3 * s, max: 0.2 + 0.14 * s });
    else if (k === 'wind') B.s('swl', { vol: 0.24 + 0.14 * s, rate: 1.25 - 0.25 * s });
    else if (s > 0.55) B.s('swl', { vol: 0.2 + 0.18 * s, rate: 1.9 - 0.7 * s }); else B.s('sw', { vol: 0.2 + 0.2 * s, rate: 2.4 - 0.9 * s });
  },
  step(B, a, o) {
    const w = clamp(a || 0.4, 0, 1), v = o.walk ? 0.6 : 1;
    switch (o.mat) {
      case 'bone': B.s('stepK', { vol: 0.2 * v, rate: 1.05 }); break;
      case 'stone': B.s('stepS', { vol: 0.34 * v, rate: 0.72, max: 0.22 }); B.s('land', { vol: 0.22 * v, rate: 0.8, max: 0.14 }); break;
      case 'metal': B.s('stepM', { vol: 0.34 * v, rate: 1 - 0.2 * w }); break;
      case 'paw': B.s('stepB', { vol: (0.24 + 0.1 * w) * v, rate: 0.86 - 0.12 * w, max: 0.18 }); B.s('land', { vol: (0.1 + 0.08 * w) * v, rate: 1.1, max: 0.12 }); break;
      case 'claw': B.s('stepK', { vol: 0.13 * v, rate: 1.7, max: 0.06 }); break;
      case 'soft': B.s('stepP', { vol: 0.17 * v, rate: 1.1, max: 0.16 }); break;
      default: B.s('stepB', { vol: (0.26 + 0.1 * w) * v, rate: 1.1 - 0.2 * w, max: 0.2 });
    }
    if (o.clink) B.s('clink', { vol: 0.09 * v, rate: 1.25, max: 0.12 });
  },
  jump(B, a, o) {
    const w = clamp(a || 0.4, 0, 1);
    if (o.bird) { B.s('cloth', { vol: 0.34, rate: 1.9, max: 0.09 }); B.s('cloth', { vol: 0.3, rate: 2.1, max: 0.09, at: 0.085 }); return; }
    if (o.air) { B.s('sw', { vol: 0.3, rate: 1.7 - 0.4 * w }); B.s('cloth', { vol: 0.22, rate: 1.6, max: 0.16 }); }
    else { B.s('jumpB', { vol: 0.36 + 0.1 * w, rate: 1.2 - 0.3 * w }); B.s('cloth', { vol: 0.2, rate: 1.35, max: 0.2 }); }
  },
  land(B, a, o) {
    const k = clamp(a === undefined ? 0.25 : a, 0.05, 1);
    B.s('land', { vol: 0.2 + 0.46 * k, rate: 1.25 - 0.45 * k });
    if (k > 0.45) B.s('thud', { vol: 0.16 + 0.4 * (k - 0.45), rate: 0.9 });
    if (o.mat === 'bone') { B.s('stepK', { vol: 0.2, at: 0.01 }); B.s('stepK', { vol: 0.14, at: 0.05, rate: 1.2 }); }
    else if (o.mat === 'stone') B.s('rock', { vol: 0.2 + 0.25 * k, rate: 0.8, max: 0.3 });
    else if (o.mat === 'metal') B.s('metal', { vol: 0.14 + 0.1 * k, rate: 0.8, max: 0.14 });
    if (o.clink) B.s('clink', { vol: 0.14, at: 0.01, max: 0.2 });
  },
  ff(B) { B.s('sw', { vol: 0.2, rate: 2.5 }); },
  dash(B) { B.s('swl', { vol: 0.26, rate: 1.9, max: 0.15 }); B.s('stepB', { vol: 0.26, rate: 1.1 }); },
  skid(B) { B.s('cloth', { vol: 0.2, rate: 1.7, max: 0.14 }); },
  shieldUp(B) { B.s('bubUp', { vol: 0.3, rate: 0.72 }); },
  shieldDown(B) { B.s('bubDown', { vol: 0.22, rate: 0.72 }); },
  shield(B, a, o) { const el = elFamily(o.el); B.s('block', { vol: 0.7 }); B.s('pm', { vol: 0.34, rate: 0.9 }); if (el === 'slash' || el === 'pierce') B.s('clash', { vol: 0.3, rate: 1.1, max: 0.2 }); },
  shieldBreak(B) { B.s('glass', { vol: 0.8 }); B.s('glass', { vol: 0.6, rate: 0.75, at: 0.06 }); B.s('boom', { vol: 0.5, rate: 1.1, max: 0.6 }); B.s('fall', { vol: 0.25, at: 0.05 }); },
  roll(B) { B.s('cloth', { vol: 0.36, rate: 1.05 }); },
  spot(B) { B.s('cloth', { vol: 0.26, rate: 1.6, max: 0.14 }); },
  airdodge(B) { B.s('sw', { vol: 0.3, rate: 1.3 }); B.s('cloth', { vol: 0.22, rate: 1.35, max: 0.2 }); },
  getup(B) { B.s('cloth', { vol: 0.28, rate: 1.2, max: 0.2 }); },
  ledge(B) { B.s('leather', { vol: 0.3, max: 0.18 }); B.s('stepB', { vol: 0.24, rate: 1.2 }); },
  grab(B) { B.s('leather', { vol: 0.4, rate: 0.9, max: 0.2 }); B.s('pm', { vol: 0.3, rate: 1.45, max: 0.1 }); },
  throwing(B) { B.s('swl', { vol: 0.42, rate: 1.05 }); B.s('cloth', { vol: 0.25, rate: 1.1 }); },
  body(B, a) { const k = clamp(a || 0.5, 0.1, 1); B.s('body', { vol: 0.3 + 0.5 * k, rate: 1.15 - 0.25 * k }); if (k > 0.6) B.s('thud', { vol: 0.3 * k, rate: 0.85 }); },
  ko(B) { B.s('bigboom', { vol: 0.9 }); B.s('boom', { vol: 0.7, rate: 0.95, at: 0.02 }); B.s('swl', { vol: 0.4, rate: 0.7, at: 0.05 }); },
  respawn(B) { B.s('rise', { vol: 0.26 }); },
  charge(B, a) { const k = clamp(a || 0, 0, 1); B.s('uiTick', { vol: 0.12 + 0.08 * k, rate: 0.75 + 1.1 * k, jit: 0, i: 0 }); },
  charged(B) { B.s('power', { vol: 0.3 }); },
  finisher(B, a) { B.s('bigboom', { vol: 0.8, rate: 1.12 }); B.s('ph', { vol: 0.8, rate: 0.9 }); B.s('smack', { vol: 0.6, rate: 0.85 }); if (a) B.s('ring', { vol: 0.3, rate: 0.8 }); },
  chew(B) { B.s('bite', { vol: 0.5 }); },
  spit(B) { B.s('spit', { vol: 0.5 }); },
  shoot(B, a, o) {
    const el = elFamily(o.el);
    if (el === 'pierce') { B.s('pluck', { vol: 0.45 }); B.s('sw', { vol: 0.28, rate: 2.2 }); }
    else if (el === 'slash') { B.s('sw', { vol: 0.3, rate: 1.6 }); B.s('blade', { vol: 0.2, rate: 1.2, max: 0.16 }); }
    else if (el === 'fire') B.s('fireshot', { vol: 0.42 });
    else if (el === 'blunt') B.s('swl', { vol: 0.36, rate: 1.35 });
    else if (el === 'wind') B.s('swl', { vol: 0.42, rate: 1 });
    else B.s('spell', { vol: 0.36, rate: 1.1 });
  },
  foot(B) { B.s('body', { vol: 0.42, rate: 1.5, max: 0.16 }); B.s('stepB', { vol: 0.34 }); },
  tip(B) { B.s('ring', { vol: 0.36, rate: 1.35, max: 0.3 }); B.s('smack', { vol: 0.3, rate: 1.4, max: 0.12 }); },
  blast(B, a) { const k = clamp((a || 50) / 90, 0.4, 1.2); B.s('boom', { vol: 0.5 + 0.3 * k, rate: 1.25 - 0.3 * k }); },
  taunt(B) { B.s('uiOk', { vol: 0.3 }); },
  clank(B) { B.s('clash', { vol: 0.6 }); },
  parry(B) { B.s('clash', { vol: 0.5, rate: 1.2 }); B.s('ring', { vol: 0.34, rate: 1.1 }); },
  curse(B) { B.s('vSh_k', { vol: 0.34, rate: 0.75 }); },
  backstab(B) { B.s('slice', { vol: 0.5, rate: 1.3 }); B.s('blade', { vol: 0.3, at: 0.02 }); },
  tk(B) { B.s('warp', { vol: 0.34 }); },
  boost(B) { B.s('fireshot', { vol: 0.4, rate: 1.3 }); B.s('swl', { vol: 0.3, rate: 1.2 }); },
  shade(B) { B.s('warp', { vol: 0.3, rate: 0.7 }); },
  snap(B) { B.s('latch', { vol: 0.6 }); B.s('metal', { vol: 0.3 }); },
  tickc(B) { B.s('uiTick', { vol: 0.13, rate: 0.6, jit: 0, i: 0 }); },
  leech(B) { B.s('slime', { vol: 0.34, rate: 1.3 }); },
  tech(B) { B.s('block', { vol: 0.4, rate: 1.45 }); B.s('cloth', { vol: 0.2, rate: 1.5, max: 0.12 }); },
  // --- interface et annonceur
  tick(B) { B.s('uiTick', { vol: 0.32, jit: 0.02 }); },
  ok(B) { B.s('uiOk', { vol: 0.36, jit: 0 }); },
  back(B) { B.s('uiBack', { vol: 0.42, jit: 0.02 }); },
  start(B) { B.s('rise', { vol: 0.24, i: 0 }); B.s('swl', { vol: 0.3, rate: 0.9 }); },
  pause(B) { B.s('uiPause', { vol: 0.4, jit: 0 }); },
  count(B, a, o) { B.s('uiTick', { vol: 0.3, rate: 0.7, jit: 0, i: 1 }); if (o.say !== false && (a === 3 || a === 2 || a === 1)) B.s('ann' + a, { vol: 0.62, jit: 0, rate: 1.06 }); },
  go(B, a, o) { B.s('boom', { vol: 0.3, rate: 1.35, max: 0.4 }); if (o.say !== false) B.s('annGo', { vol: 0.75, jit: 0 }); else B.s('uiOk', { vol: 0.4, jit: 0 }); },
  end(B, a, o) { B.s('boom', { vol: 0.45, rate: 0.9, max: 0.8 }); if (o.say !== false) B.s(o.time ? 'annTime' : 'annWin', { vol: 0.7, jit: 0, at: o.time ? 0.05 : 0.9 }); },
  // Voix : o.ch = combattant, o.kind = effort, big, hurt, ko, taunt, pick, jump.
  voice(B, a, o) {
    const sd = soundOf(o.ch), kind = o.kind || 'effort', V = (o.vol || 1) * (VOICE_VOL[kind] || 0.45), r = sd.r || 1; let done = false;
    if (sd.vs) { for (const c of VOICE_CHAIN[kind] || ['e']) { const key = 'v' + sd.vs + '_' + c; if (!Bank.has(key)) continue;
      const far = kind === 'ko' && c !== 'k', low = (kind === 'big' || kind === 'taunt') && c === 'e';          // pas d'extrait propre : on ralentit celui qui s'en rapproche le plus
      done = B.s(key, { vol: V * (far ? 1.15 : 1), rate: r * (far ? 0.78 : low ? 0.88 : 1), max: kind === 'ko' ? 1.15 : 0 }); break; } }
    if (sd.rockv && kind !== 'pick') B.s('rock', { vol: V * 0.7, rate: 0.85, max: kind === 'ko' ? 0.5 : 0.25 });                                         // le golem : des pierres qui roulent
    if (sd.woodv) { B.s('wood', { vol: V * 1.1, rate: kind === 'ko' ? 0.7 : 1 }); if (kind === 'ko' || kind === 'big') B.s('wood', { vol: V * 0.8, rate: 0.85, at: 0.09 }); done = true; }   // le pantin : du bois qui claque
    if (sd.bones) { if (kind === 'ko') B.s('vK_k', { vol: V * 0.8, rate: r > 1.2 ? 1.2 : 1 }); else { B.s('stepK', { vol: V * 0.7, rate: r > 1.2 ? 1.25 : 1 }); B.s('stepK', { vol: V * 0.5, at: 0.05 }); } done = true; }
    if (sd.extra === 'bell' && (kind === 'hurt' || kind === 'taunt' || kind === 'pick')) B.s('bell', { vol: V * 0.5, rate: 1.5, max: 0.4 });
    return done;
  },
};
SMP.dodge = SMP.spot; SMP.break = SMP.shieldBreak;
// Joue une recette : l'enregistrement s'il existe et que la banque est prête, la synthèse sinon.
function sfxRun(name, ac, out, t0, det, a, o) {
  const P = new SfxKit(ac, out, t0, det);
  if (Bank.ready && SMP[name] && SMP[name](new SmpKit(ac, out, t0, P), a, o) !== false) return 'smp';
  SFX[name](P, a, o); return 'syn';
}

// ------------------------------------------------ sortie : déblocage, niveaux, placement gauche-droite, limitation des répétitions
const Snd = {
  ac: null, master: null, fx: null, comp: null, tries: 0, err: '', level: 0.75, voices: true, last: {}, e: null, g: null, panOf: null,
  LEVELS: [0, 0.4, 0.75, 1.15], stat: { smp: 0, syn: 0, names: {} },                                  // combien de sons joués en enregistrement, combien en synthèse de secours
  unlock() {
    try {
      if (!this.ac) {
        const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
        const ac = this.ac = new AC(); this.master = ac.createGain(); this.master.gain.value = 0.5; this.master.connect(ac.destination);                 // musique
        this.fx = ac.createGain(); this.fx.gain.value = 0.6;                                                                                              // bruitages : un compresseur les empêche de saturer quand tout tape en même temps
        try { this.comp = ac.createDynamicsCompressor(); this.comp.threshold.value = -16; this.comp.knee.value = 12; this.comp.ratio.value = 5; this.comp.attack.value = 0.003; this.comp.release.value = 0.14; this.fx.connect(this.comp); this.comp.connect(ac.destination); }
        catch (e) { this.fx.connect(ac.destination); }
      }
      const ac = this.ac;
      if (ac.state !== 'running') {                                   // « suspended », ou « interrupted » sur iPhone (appel, retour d'arrière-plan)
        this.tries++; const p = ac.resume(); if (p && p.catch) p.catch(() => {});
        const s = ac.createBufferSource(); s.buffer = ac.createBuffer(1, 1, 22050); s.connect(ac.destination); s.start(0);   // un échantillon muet joué dans le geste : c'est ce qui réveille le son sur iPhone
      }
    } catch (e) { this.err = String((e && e.name) || e).slice(0, 24); }
  },
  diag() { return !(window.AudioContext || window.webkitAudioContext) ? 'son NON' : !this.ac ? 'son en attente du toucher' : this.ac.state === 'running' ? 'son oui' : 'son bloqué (' + this.ac.state + ' ×' + this.tries + (this.err ? ' ' + this.err : '') + ')'; },
  // Joue une recette. o.x = position dans le monde (placement gauche-droite), o.gap = écart minimal entre deux fois le même son, o.vol.
  emit(name, a, o) {
    const ac = this.ac; if (!ac || ac.state !== 'running' || this.level <= 0 || !SFX[name]) return false;
    o = o || {}; if (name === 'voice' && !this.voices) return false;
    const now = ac.currentTime, key = name + (o.key || ''), gap = o.gap === undefined ? 0.03 : o.gap; if (now - (this.last[key] || -9) < gap) return false; this.last[key] = now;
    this.count = (this.count || 0) + 1; if (this.spy) this.spy(name, a, o);
    try {
      let out = this.fx; const x = o.x !== undefined ? o.x : this.e ? this.e.x : undefined, vol = o.vol === undefined ? 1 : o.vol;
      if (vol !== 1 || (x !== undefined && this.panOf)) {
        const g = ac.createGain(); g.gain.value = vol; let tail = g;
        if (x !== undefined && this.panOf && ac.createStereoPanner) { const pn = ac.createStereoPanner(); pn.pan.value = clamp(this.panOf(x), -1, 1) * 0.6; g.connect(pn); tail = pn; }
        tail.connect(this.fx); out = g;
      }
      const how = sfxRun(name, ac, out, now + 0.004, o.det, a, o); this.stat[how] = (this.stat[how] || 0) + 1; if (how === 'syn') this.stat.names[name] = 1;
    } catch (e) { this.err = String((e && e.message) || e).slice(0, 40); }
    return true;
  },
  near(x, y, r) { let best = null, bd = r || 90; if (this.g) for (const f of this.g.fighters) { const d = Math.hypot(f.x - x, (f.y - f.ch.h * 0.5) - y); if (d < bd && f.state !== 'dead') { bd = d; best = f; } } return best; },
  // Les événements du jeu arrivent ici par leur nom ; on choisit la recette et ses précisions.
  play(type, a, o) {
    const e = this.e, g = this.g; o = o || {};
    switch (type) {
      case 'hit': {
        this.emit('hit', a, { el: e && e.el, key: e ? elFamily(e.el) : '', gap: 0.025 });
        if (g && e && (a || 0) > 78) { const v = g.fighters.find(q => q.state === 'hitstun' && q.lastHitT === g.frame); if (v) this.voice(v, 'hurt', 0.75); }
        return;
      }
      case 'shield': this.emit('shield', a, { el: e && e.el }); return;
      case 'jump': { const f = e && this.near(e.x, e.y - 30, 80), p = f && SfxDir.prev.get(f.id); this.emit('jump', f ? clamp((f.ch.weight - 70) / 80, 0, 1) : 0.4, { air: !!(e && e.a) || !!(p && !p.grounded), bird: !!(f && f.ch.glide), key: f ? f.id : '' }); return; }
      case 'land': { const f = e && this.near(e.x, e.y - 30, 60), p = f && SfxDir.prev.get(f.id), sd = f && soundOf(f.ch);
        this.emit('land', f ? clamp((f.ch.weight / 150) * (0.25 + Math.max(0, p ? p.vy : 6) / 16), 0.08, 1) : 0.15, { mat: sd && sd.step, clink: sd && sd.clink, key: f ? f.id : '' }); return; }
      case 'bounce': this.emit('body', 0.7); return;
      case 'ko': { this.emit('ko'); const f = g && g.fighters[a]; if (f) this.voice(f, 'ko', 1, true); return; }
      case 'taunt': { const f = g && g.fighters.find(q => q.state === 'taunt' && q.t < 3); if (f) this.voice(f, 'taunt', 1, true); else this.emit('taunt'); return; }
      case 'shoot': { const p = g && e && g.projs.slice().sort((p1, p2) => Math.hypot(p1.x - e.x, p1.y - e.y) - Math.hypot(p2.x - e.x, p2.y - e.y))[0]; this.emit('shoot', 0, { el: p ? p.kind : 'orb', key: p ? elFamily(p.kind) : '' }); return; }
      case 'dash': this.emit('dash', a, o); return;
      case 'count': case 'go': this.emit(type, a, { say: this.voices }); return;
      case 'end': this.emit('end', 0, { say: this.voices, time: !!(g && g.timeout) }); return;
      default: this.emit(type, a, o);
    }
  },
  voiceT: {},
  voice(f, kind, chance, force) {
    const ac = this.ac; if (!ac || !this.voices || (chance < 1 && sfxRnd() > chance)) return;
    const now = ac.currentTime; if (!force && now - (this.voiceT[f.id] || -9) < 0.4) return; this.voiceT[f.id] = now;
    this.emit('voice', 0, { ch: f.ch, kind, x: f.x, key: f.id + kind, gap: 0.1 });
  },
  seed(n) { let x = n >>> 0; sfxRnd = n === undefined ? Math.random : () => { x = (x * 1664525 + 1013904223) >>> 0; return x / 4294967296; }; },
  // Rendu hors ligne d'une recette (tests, et écoute des formes d'onde) : renvoie les échantillons.
  render(name, a, o, dur) {
    const OC = window.OfflineAudioContext || window.webkitOfflineAudioContext, sr = 44100, oc = new OC(1, Math.floor(sr * (dur || 1.6)), sr);
    return Bank.whenReady().then(() => { sfxRun(name, oc, oc.destination, 0.01, 1, a, o || {}); return oc.startRendering(); }).then(b => b.getChannelData(0));
  },
};

// ------------------------------------------------ metteur en son : il compare chaque combattant à son état de l'image précédente
const SfxDir = {
  prev: new Map(), g: null,
  swingKind(f, h) { const sw = h.sw; return !sw ? 'limb' : sw.magic ? (f.ch.heat ? 'fire' : f.ch.glide ? 'wind' : 'magic') : sw.limb === 'wpn' && !f.ch.blunt ? 'blade' : sw.limb === 'fx' ? (f.ch.heat ? 'fire' : 'magic') : 'limb'; },
  step(g, snd) {
    if (this.g !== g) { this.g = g; this.prev.clear(); }
    snd.g = g;
    for (const f of g.fighters) {
      const sd = soundOf(f.ch), w = clamp((f.ch.weight - 70) / 80, 0, 1), x = f.x;
      let p = this.prev.get(f.id); if (!p) { p = { state: f.state, move: f.move, mt: f.mt, gm: f.gm, grounded: f.grounded, x: f.x, vy: 0, acc: 0, alt: 0, charge: 0, sw: -99 }; this.prev.set(f.id, p); }
      if (f.hitlag > 0 && f.state === p.state) { p.vy = f.vy; continue; }                    // arrêt sur image : rien ne bouge, rien ne sonne
      // --- attaques : l'effort au départ du coup, le sifflement quand il devient dangereux
      if (f.state === 'attack' && f.move) {
        const m = f.move, fresh = m !== p.move || f.mt < p.mt;
        if (fresh) { p.sw = -99; const big = /smash/.test(m.name), spec = f.chargeBy === 's', dmg = Math.max(0, ...m.parts.map(h => h.dmg || 0));
          if (big || spec || dmg >= 11) snd.voice(f, big || dmg >= 15 ? 'big' : 'effort', big ? 0.9 : spec ? 0.6 : 0.4); }
        for (const h of m.parts) if (h.s > (fresh ? -1 : p.mt) && h.s <= f.mt && h.s - p.sw >= 6 && !h.grab) { p.sw = h.s;
          snd.emit('swing', clamp((h.dmg || 4) / 20 + w * 0.25, 0.1, 1), { kind: this.swingKind(f, h), x, key: f.id, gap: 0.05 }); break; }
        if (m.charge && f.charge > p.charge && f.charge % 7 === 1) snd.emit('charge', f.charge / (m.chargeMax || 60), { x, key: f.id });
        if (m.hidden && f.mt === m.hidden[0]) snd.emit('shade', 0, { x });
      }
      // --- changements d'état
      if (f.state !== p.state) {
        switch (f.state) {
          case 'shield': if (p.state !== 'shieldstun') snd.emit('shieldUp', 0, { x, key: f.id }); break;
          case 'shielddrop': snd.emit('shieldDown', 0, { x, key: f.id }); break;
          case 'roll': case 'techroll': case 'getuproll': case 'ledgeroll': snd.emit('roll', 0, { x, key: f.id }); break;
          case 'spotdodge': snd.emit('spot', 0, { x, key: f.id }); break;
          case 'airdodge': snd.emit('airdodge', 0, { x, key: f.id }); break;
          case 'getup': case 'ledgeup': snd.emit('getup', 0, { x, key: f.id }); break;
          case 'throw': snd.emit('throwing', 0, { x, key: f.id }); snd.voice(f, 'effort', 0.7); break;
          case 'down': snd.emit('body', 0.5 + w * 0.5, { x, key: f.id }); break;
          case 'respawn': snd.emit('respawn', 0, { x }); break;
        }
      }
      // --- course : un pas tous les « stride » pixels parcourus ; freinage et demi-tour crissent
      if (f.state === 'ground' && f.grounded && (f.gm === 'run' || f.gm === 'walk' || f.gm === 'dash') && !f.ch.hover) {
        if (Math.abs(f.x - p.x) < 40) p.acc += Math.abs(f.x - p.x); const stride = f.ch.h * (f.gm === 'walk' ? 0.42 : 0.62) + 14;
        if (p.acc >= stride) { p.acc = 0; p.alt ^= 1; snd.emit('step', w, { mat: sd.step, clink: sd.clink, alt: p.alt, walk: f.gm === 'walk', x, key: f.id, gap: 0.06 }); }
      } else p.acc = f.state === 'ground' ? p.acc * 0.5 : 0;
      if (f.state === 'ground' && f.gm !== p.gm && (f.gm === 'brake' || f.gm === 'turn') && Math.abs(f.vx) > 3) snd.emit('skid', 0, { x, key: f.id, gap: 0.2 });
      p.state = f.state; p.move = f.move; p.mt = f.mt; p.gm = f.gm; p.grounded = f.grounded; p.x = f.x; p.vy = f.vy; p.charge = f.charge;
    }
  },
};
try { Bank.load(); } catch (e) { /* pas de son enregistré : la synthèse prend le relais */ }
