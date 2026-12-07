// ------------------------------------------------ musique
// Aucun fichier audio : chaque morceau est une petite partition (accords, mélodie, basse, batterie) jouée par le synthétiseur du jeu.
// Écriture d'une mesure : 16 cases (doubles croches). Mélodie : 1-7 = degrés de la gamme, a-g = les mêmes une octave au-dessus,
// T-Z = une octave en dessous, « - » = note tenue, « . » = silence. Basse : 1 fondamentale, 3 tierce, 5 quinte, 7 septième, 8 octave.
// Arpège : 0-4 = notes de l'accord en montant. Batterie : x = frappe.
const SCALES = { min: [0, 2, 3, 5, 7, 8, 10], dor: [0, 2, 3, 5, 7, 9, 10], maj: [0, 2, 4, 5, 7, 9, 11] };
const TRACKS = {
  menu: { name: 'Avant le combat', bpm: 96, key: 67, scale: 'maj', lead: 'triangle', vol: 0.9,
    bass: '1.......5.......', arp: '0.1.2.1.3.1.2.1.', kick: 'x.......x.......', snare: '................', hat: '....x.......x...',
    parts: {
      I: { ch: ['G', 'Em'] },
      A: { ch: ['G', 'Em', 'C', 'D', 'G', 'Em', 'C', 'D'],
        mel: ['3-------5---3---', '1-------3---6---', '4-------6---a---', '7---5---2-------', '3-------5---a---', 'c-------a---6---', '6---4---6---a---', 'b-------7-------'] },
      B: { ch: ['C', 'D', 'Em', 'Em', 'C', 'D', 'G', 'G'],
        mel: ['a---6---4---6---', 'b---7---5---7---', 'c-------a---6---', '3-------........', 'a---6---a---d---', 'b---7---b---e---', 'c-------b---a---', 'a-------........'] },
    }, form: ['I:ap', 'A:lapb', 'A:lapbd', 'B:lapbd'], loop: 1 },
  acier: { name: 'Éclats d\'acier', bpm: 152, key: 57, scale: 'min', lead: 'square',
    bass: '1.1.8.1.1.1.8.5.', arp: '0.2.1.2.3.2.1.2.', kick: 'x.....x.x.......', snare: '....x.......x...', hat: 'x.x.x.x.x.x.x.x.',
    parts: {
      I: { ch: ['Am', 'Am'] },
      A: { ch: ['Am', 'F', 'C', 'G', 'Am', 'F', 'G', 'Am'],
        mel: ['5-..5.3.5-a-..7.', '6-..6.a.6-5-..3.', '5-..5.7.b-a-7-5-', '4---2-4-7---..4.', '5-..5.3.5-a-..c.', 'c-a-6-a-c---a-6-', 'b-7-4-7-b---7-b-', 'a-----5-a-......'] },
      B: { ch: ['Dm', 'Am', 'Dm', 'Em', 'F', 'G', 'Am', 'Am'],
        mel: ['4-6-a---6-4-6---', '3-5-a---5-3-5---', '4-6-a-b-c---a-6-', 'b---7---5---7-b-', 'c---a---6---a-c-', 'd---b---7---b-d-', 'e-------c-a-5-3-', '1-------........'] },
    }, form: ['I:bd', 'A:lbd', 'A:lbda', 'B:lbdp', 'K:bda', 'A:lbdap', 'B:lbdap'], loop: 1 },
  nuit: { name: 'Nuit sur le Socle', bpm: 124, key: 62, scale: 'dor', lead: 'sawtooth',
    bass: '1..1..5.1..1.8.7', arp: '..0...2...1...2.', kick: 'x..x..x...x..x..', snare: '....x.......x...', hat: 'x.x.x.x.x.x.x.xx',
    parts: {
      I: { ch: ['Dm7', 'Dm7'] },
      A: { ch: ['Dm7', 'Dm7', 'G', 'G', 'Dm7', 'Dm7', 'C', 'G'],
        mel: ['..5.a-.5..7.5-3.', '1---..1.3.5.3.1.', '..4.6-.4..a.6-4.', '4---..4.6.a.6.4.', '..5.a-.5..c.a-7.', 'a---..a.c.a.7.5.', '..7.b-.7..d.b-7.', 'a-------6---4---'] },
      B: { ch: ['Am', 'Am', 'G', 'G', 'F', 'F', 'G', 'A'],
        mel: ['5.5.7.5.b---7-5-', 'b.b.7.b.d---b-7-', 'a.a.6.a.b---a-6-', '4---6---a---6---', '3.3.5.3.7---5-3-', '7.7.5.7.a---7-5-', '6-a-b-a-6-a-b-d-', 'e-------........'] },
    }, form: ['I:bd', 'A:lbd', 'A:lbdp', 'B:lbdpa', 'K:bdp', 'A:lbdpa', 'B:lbdpa'], loop: 1 },
  vent: { name: 'Vent d\'est', bpm: 138, key: 64, scale: 'min', lead: 'square',
    bass: '1.1.1.1.1.1.5.8.', arp: '0.1.2.3.2.1.2.1.', kick: 'x...x...x...x.x.', snare: '....x.......x...', hat: 'x.x.x.x.x.x.x.x.',
    parts: {
      I: { ch: ['Em', 'Em'] },
      A: { ch: ['Em', 'C', 'D', 'Em', 'Em', 'C', 'D', 'Bm'],
        mel: ['1-3-4-5---7-5-4-', '3---1---3-4-5---', '4-5-7-a---7-5-4-', '5-------3-4-5-7-', 'a-7-5-7-a---c---', 'c---a---7-a-c---', 'd---b---7---4---', '5---7---b-------'] },
      B: { ch: ['C', 'D', 'Em', 'Em', 'C', 'D', 'Em', 'Em'],
        mel: ['a.a.a-7.a.c.a-7.', '7.7.7-5.7.b.7-5.', '5-7-a-------7-5-', '3-4-5-------....', 'a.a.a-7.a.c.a-c.', 'd.d.d-b.d.e.d-b.', 'e-------c-a-7-5-', 'a-------........'] },
    }, form: ['I:bd', 'A:lbd', 'A:lbda', 'B:lbdap', 'K:bda', 'A:lbdap', 'B:lbdap'], loop: 1 },
  paliers: { name: 'Les Paliers', bpm: 132, key: 60, scale: 'maj', lead: 'square',
    bass: '1...5...1...5.8.', arp: '0.2.1.2.3.2.1.2.', kick: 'x.......x..x....', snare: '....x.......x...', hat: '..x...x...x...x.',
    parts: {
      I: { ch: ['C', 'G'] },
      A: { ch: ['C', 'G', 'Am', 'F', 'C', 'G', 'F', 'G'],
        mel: ['c-c.b-c-e---c---', 'b-b.a-b-d---b---', 'a-a.7-a-c---a---', '6---a---6-5-4---', 'c-c.b-c-e---c-e-', 'd-d.c-d-e---d-b-', 'a---6---4---6---', '5-7-b-d-e-------'] },
      B: { ch: ['Am', 'Em', 'F', 'C', 'Am', 'Em', 'F', 'G'],
        mel: ['a---c-a-6---a---', '7---b-7-5---7---', '6---a-6-4---6---', '5---3-5-a-------', 'a---c-a-e---c---', 'b---e-b-g---e---', 'f---e-d-c---a---', 'b-------d-e-d-b-'] },
    }, form: ['I:bda', 'A:lbda', 'A:lbdap', 'B:lbdap', 'K:bda', 'A:lbdap', 'B:lbdap'], loop: 1 },
  vie: { name: 'Dernière vie', bpm: 164, key: 62, scale: 'min', lead: 'sawtooth',
    bass: '1.8.1.8.1.8.1.8.', arp: '0.2.3.2.0.2.3.2.', kick: 'x...x...x...x...', snare: '....x.......x.xx', hat: 'x.x.x.x.x.x.x.x.',
    parts: {
      I: { ch: ['Dm', 'Dm'] },
      A: { ch: ['Dm', 'Bb', 'C', 'Dm', 'Dm', 'Bb', 'C', 'A'],
        mel: ['a.a.5.a.c.a.5.3.', 'a.a.6.a.c.a.6.3.', 'b.b.7.b.d.b.7.4.', 'a-------5-6-5-3-', 'c.c.a.c.e.c.a.5.', 'c.c.a.c.f.c.a.6.', 'd.d.b.d.g.d.b.7.', 'e-------b---e---'] },
      B: { ch: ['Gm', 'Dm', 'Gm', 'A', 'Bb', 'C', 'Dm', 'Dm'],
        mel: ['4---6---a---6-4-', '5---3---1---3-5-', '4---6---a---d---', 'e---b---5-------', 'f---c---a---c---', 'g---d---b---d---', 'a-c-e-c-a-c-e-c-', 'a-------........'] },
    }, form: ['I:bd', 'A:lbd', 'A:lbda', 'B:lbdp', 'K:bda', 'A:lbdap', 'B:lbdap'], loop: 1 },
};
const FIGHT_TRACKS = ['acier', 'nuit', 'vent', 'paliers', 'vie'];
const NOTE_PC = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
function chordOf(n) {
  const m = /^([A-G])(b|#)?(m)?(7)?$/.exec(n);
  return { root: (NOTE_PC[m[1]] + (m[2] === 'b' ? 11 : m[2] === '#' ? 1 : 0)) % 12, tones: [0, m[3] ? 3 : 4, 7].concat(m[4] ? [10] : []) };
}
// Hauteur (numéro MIDI) d'un caractère de mélodie.
function melNote(tr, c) {
  const sc = SCALES[tr.scale]; let i = '1234567'.indexOf(c), o = 0;
  if (i < 0) { i = 'abcdefg'.indexOf(c); o = 1; }
  if (i < 0) { i = 'TUVWXYZ'.indexOf(c); o = -1; }
  return i < 0 ? null : tr.key + sc[i] + 12 * o;
}
// Déroulé complet d'un morceau, mesure par mesure.
function trackBars(tr) {
  if (tr.bars) return tr.bars;
  const bars = []; let loopAt = 0;
  tr.form.forEach((it, k) => {
    const [p, fl] = it.split(':'), part = tr.parts[p] || { ch: tr.parts.A.ch.slice(0, 4) }; if (k === tr.loop) loopAt = bars.length;     // K : respiration de quatre mesures sans mélodie, sur les premiers accords
    part.ch.forEach((cn, i) => bars.push({ ch: chordOf(cn), mel: fl.includes('l') && part.mel ? part.mel[i] : null, fl }));
  });
  tr.bars = bars; tr.loopAt = loopAt; return bars;
}
const Music = {
  ac: null, bus: null, cur: null, id: null, step: 0, next: 0, last: null, nbuf: null, lvl: -1,
  LEVELS: [0, 0.3, 0.55, 0.85],
  // Morceau voulu (ou null pour le silence). Un changement repart du début, sur une nouvelle sortie : l'ancienne s'éteint en fondu.
  set(id) {
    if (id === this.id) return;
    this.id = id; this.cur = id ? TRACKS[id] : null; this.step = 0; this.next = 0;
    if (this.bus && this.ac) { const old = this.bus, t = this.ac.currentTime; try { old.gain.cancelScheduledValues(t); old.gain.setTargetAtTime(0.0001, t, 0.08); setTimeout(() => { try { old.disconnect(); } catch (e) { /* déjà coupée */ } }, 900); } catch (e) { /* ignore */ } }
    this.bus = null; this.lvl = -1;
  },
  pickFight() { let id; do { id = FIGHT_TRACKS[Math.floor(Math.random() * FIGHT_TRACKS.length)]; } while (id === this.last && FIGHT_TRACKS.length > 1); this.last = id; return id; },
  // Appelée à chaque image : programme les notes du quart de seconde à venir.
  tick(ac, out, level) {
    if (!ac || ac.state !== 'running' || !this.cur) return;
    this.ac = ac;
    if (!this.bus) { this.bus = ac.createGain(); this.bus.gain.value = 0.0001; this.bus.connect(out); this.lvl = -1; this.next = 0; }
    if (level !== this.lvl) { this.lvl = level; this.bus.gain.setTargetAtTime(Math.max(0.0001, level * (this.cur.vol || 1)), ac.currentTime, 0.12); }
    if (level <= 0) { this.next = 0; return; }
    const d = 15 / this.cur.bpm;
    if (this.next < ac.currentTime + 0.02) this.next = ac.currentTime + 0.06;       // retard (onglet en veille, saccade) : on reprend d'ici
    while (this.next < ac.currentTime + 0.24) { this.sched(this.step, this.next); this.next += d; this.step++; }
  },
  barAt(step) { const bars = trackBars(this.cur), n = Math.floor(step / 16); return bars[n < bars.length ? n : this.cur.loopAt + (n - bars.length) % (bars.length - this.cur.loopAt)]; },
  sched(step, t) {
    const tr = this.cur, b = this.barAt(step), s = step % 16, d = 15 / tr.bpm, fl = b.fl, ch = b.ch;
    const hold = (str, i) => { let n = 1; while (i + n < 16 && str[i + n] === '-') n++; return n; };
    if (fl.includes('d')) {
      if (tr.kick[s] === 'x') this.kick(t);
      if (tr.snare[s] === 'x') this.snare(t);
      if (tr.hat[s] === 'x') this.hat(t);
    }
    if (fl.includes('b') && tr.bass[s] !== '.' && tr.bass[s] !== '-') {
      const k = tr.bass[s], semi = k === '3' ? ch.tones[1] : k === '5' ? 7 : k === '7' ? 10 : k === '8' ? 12 : 0, n = hold(tr.bass, s);
      this.voice('sawtooth', 36 + ch.root + semi, t, d * (n > 1 ? n : 1.7) * 0.9, 0.2, 520, 0.006); this.voice('square', 36 + ch.root + semi, t, d * (n > 1 ? n : 1.7) * 0.9, 0.07, 900, 0.006);
    }
    if (fl.includes('a') && tr.arp[s] >= '0' && tr.arp[s] <= '4') {
      const i = +tr.arp[s], tones = ch.tones.slice(0, 3), semi = tones[i % 3] + 12 * Math.floor(i / 3);
      this.voice('triangle', 60 + ch.root + semi, t, d * 1.5, 0.075, 0, 0.004);
    }
    if (fl.includes('p') && s === 0) for (const tn of ch.tones.slice(0, 3)) { this.voice('sawtooth', 48 + ch.root + tn, t, d * 15.2, 0.028, 900, 0.09, 6); this.voice('sawtooth', 48 + ch.root + tn, t, d * 15.2, 0.028, 900, 0.09, -6); }
    if (b.mel) {
      const m = melNote(tr, b.mel[s]);
      if (m !== null) { const len = d * hold(b.mel, s) * 0.94; this.voice(tr.lead, m, t, len, tr.lead === 'triangle' ? 0.2 : 0.11, tr.lead === 'triangle' ? 0 : 2600, 0.008); this.voice(tr.lead === 'triangle' ? 'sine' : tr.lead, m, t, len, 0.05, 2000, 0.008, 9); }
    }
  },
  voice(type, midi, t, dur, vol, cut, att, det) {
    const ac = this.ac, o = ac.createOscillator(), g = ac.createGain(); o.type = type; o.frequency.value = 440 * Math.pow(2, (midi - 69) / 12); if (det) o.detune.value = det;
    let n = o; if (cut) { const f = ac.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = cut; f.Q.value = 0.7; o.connect(f); n = f; }
    n.connect(g); g.connect(this.bus);
    g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(vol, t + att); g.gain.setTargetAtTime(vol * 0.62, t + att, 0.1); g.gain.setTargetAtTime(0.0001, t + Math.max(att + 0.01, dur), 0.03);
    o.start(t); o.stop(t + dur + 0.22);
  },
  noiseSrc() {
    const ac = this.ac;
    if (!this.nbuf || this.nbuf.sampleRate !== ac.sampleRate) { const n = Math.floor(ac.sampleRate * 0.4); this.nbuf = ac.createBuffer(1, n, ac.sampleRate); const dd = this.nbuf.getChannelData(0); for (let i = 0; i < n; i++) dd[i] = Math.random() * 2 - 1; }
    const s = ac.createBufferSource(); s.buffer = this.nbuf; return s;
  },
  kick(t) {
    const ac = this.ac, o = ac.createOscillator(), g = ac.createGain(); o.type = 'sine';
    o.frequency.setValueAtTime(155, t); o.frequency.exponentialRampToValueAtTime(44, t + 0.11);
    g.gain.setValueAtTime(0.5, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.17); o.connect(g); g.connect(this.bus); o.start(t); o.stop(t + 0.2);
  },
  snare(t) {
    const ac = this.ac, s = this.noiseSrc(), f = ac.createBiquadFilter(), g = ac.createGain(); f.type = 'highpass'; f.frequency.value = 1400;
    g.gain.setValueAtTime(0.26, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.13); s.connect(f); f.connect(g); g.connect(this.bus); s.start(t); s.stop(t + 0.15);
    const o = ac.createOscillator(), g2 = ac.createGain(); o.type = 'triangle'; o.frequency.setValueAtTime(210, t); o.frequency.exponentialRampToValueAtTime(130, t + 0.07);
    g2.gain.setValueAtTime(0.16, t); g2.gain.exponentialRampToValueAtTime(0.001, t + 0.08); o.connect(g2); g2.connect(this.bus); o.start(t); o.stop(t + 0.1);
  },
  hat(t) {
    const ac = this.ac, s = this.noiseSrc(), f = ac.createBiquadFilter(), g = ac.createGain(); f.type = 'highpass'; f.frequency.value = 7500;
    g.gain.setValueAtTime(0.085, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.035); s.connect(f); f.connect(g); g.connect(this.bus); s.start(t); s.stop(t + 0.05);
  },
};
