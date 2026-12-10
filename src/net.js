// ------------------------------------------------ jeu à deux appareils (chacun son écran)
// Les deux appareils font tourner le même combat, image par image, en s'échangeant seulement leurs commandes :
// une image n'est calculée que lorsque les commandes des deux joueurs pour cette image sont arrivées (elles sont jouées NET_DELAY images après avoir été lues).
// Le moteur étant déterministe, les deux écrans montrent la même chose. Par sécurité, les deux comparent une empreinte de l'état toutes les 30 images ;
// au moindre écart, l'hôte envoie l'état complet du combat et l'invité repart de là.
const NET_DELAY = 3, NET_PROTO = 1;

// --- copie de l'état d'un combat : tout objet devient un numéro, les données fixes (combattants, coups, terrains) un chemin
const NetSnap = {
  map: null,
  statics() {
    if (!this.map) { const m = this.map = new Map(), walk = (o, p) => { if (!o || typeof o !== 'object' || m.has(o)) return; m.set(o, p); for (const k of Object.keys(o)) walk(o[k], p.concat(k)); }; walk(CHARS, ['C']); walk(STAGES, ['S']); }
    return this.map;
  },
  save(g) {
    const st = this.statics(), ids = new Map(), nodes = [];
    const enc = v => {
      if (v === null || typeof v === 'boolean' || typeof v === 'string') return v;
      if (typeof v === 'number') return Number.isFinite(v) && !Object.is(v, -0) ? v : { n: Object.is(v, -0) ? '-0' : String(v) };
      if (typeof v !== 'object' || ArrayBuffer.isView(v)) return { u: 1 };
      const p = st.get(v); if (p) return { s: p };
      let id = ids.get(v);
      if (id === undefined) {
        id = nodes.length; ids.set(v, id);
        if (Array.isArray(v)) { const node = { a: null }; nodes.push(node); node.a = v.map(enc); }
        else { const node = { o: null }, c = v.constructor && v.constructor.name; if (c && c !== 'Object') node.c = c; nodes.push(node); const o = {}; for (const k of Object.keys(v)) if (k !== 'events') o[k] = enc(v[k]); node.o = o; }
      }
      return { r: id };
    };
    enc(g); return nodes;
  },
  load(nodes) {
    const CLS = { Game, Fighter, Ctl }, objs = nodes.map(n => (n.a ? [] : n.c && CLS[n.c] ? Object.create(CLS[n.c].prototype) : {}));
    const dec = v => {
      if (v === null || typeof v !== 'object') return v;
      if (v.r !== undefined) return objs[v.r];
      if (v.s) return v.s.slice(1).reduce((o, k) => o[k], v.s[0] === 'C' ? CHARS : STAGES);
      if (v.n) return v.n === '-0' ? -0 : Number(v.n);
      return undefined;
    };
    nodes.forEach((n, i) => { if (n.a) for (const v of n.a) objs[i].push(dec(v)); else for (const k of Object.keys(n.o)) objs[i][k] = dec(n.o[k]); });
    objs[0].events = []; return objs[0];
  },
  // empreinte de l'état : positions, vitesses, dégâts, états — au chiffre près
  hash(g) {
    let h = 2166136261; const add = v => { const s = String(v); for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619); h = Math.imul(h ^ 124, 16777619); };
    add(g.frame); add(g.timeLeft); add(g.over);
    for (const f of g.fighters) { add(f.x); add(f.y); add(f.vx); add(f.vy); add(f.lvx); add(f.lvy); add(f.pct); add(f.stocks); add(f.state); add(f.t); add(f.mt); add(f.facing); add(f.shield); add(f.hitlag); add(f.move ? f.move.name : ''); }
    add(g.projs.length); for (const p of g.projs) { add(p.x); add(p.y); add(p.kind); }
    return h >>> 0;
  },
};

// --- commandes : les sticks sont arrondis au centième, pour que les deux appareils calculent avec exactement les mêmes nombres
const netPack = r => [Math.round(r.lx * 100), Math.round(r.ly * 100), Math.round(r.rx * 100), Math.round(r.ry * 100), r.attack | 0, r.special | 0, r.jump | 0, r.shield | 0, r.grab | 0, r.taunt | 0];
const netRaw = a => ({ lx: a[0] / 100, ly: a[1] / 100, rx: a[2] / 100, ry: a[3] / 100, attack: a[4], special: a[5], jump: a[6], shield: a[7], grab: a[8], taunt: a[9] });

// --- un combat partagé : l'hôte est le combattant 0, l'invité le 1
class NetSession {
  constructor(role, game, send, delay) {
    this.role = role; this.me = role === 'host' ? 0 : 1; this.g = game; this.send = send; this.D = delay === undefined ? NET_DELAY : delay;
    this.f = 0; this.inF = 0; this.loc = {}; this.rem = {}; this.hs = {}; this.rhs = {};
    this.stall = 0; this.desyncs = 0; this.resyncs = 0; this.want = false; this.asked = false; this.parts = null; this.onGame = null;
  }
  // Une image d'affichage : lit la commande locale (sample), l'envoie, puis avance le combat si les commandes des deux joueurs sont là. Renvoie le nombre d'images calculées.
  tick(sample) {
    for (let k = 0; k < 2 && this.inF <= this.f + this.D; k++) { const a = netPack(sample()); this.loc[this.inF] = a; this.send({ t: 'i', f: this.inF, r: a }); this.inF++; }
    const max = this.rem[this.f + this.D + 2] !== undefined ? 2 : 1;                       // l'autre a de l'avance : on rattrape, deux images d'un coup
    let n = 0;
    while (n < max && this.loc[this.f] !== undefined && this.rem[this.f] !== undefined) {
      const mine = netRaw(this.loc[this.f]), theirs = netRaw(this.rem[this.f]);
      this.g.step(this.me === 0 ? [mine, theirs] : [theirs, mine]); this.f++; n++;
      if (this.f % 30 === 0) { const h = NetSnap.hash(this.g); this.hs[this.f] = h; this.send({ t: 'h', f: this.f, h }); this.check(this.f); }
      if (this.role === 'host' && this.want) { this.want = false; this.hs = {}; this.rhs = {}; this.sendSnap(); }
      if (this.f % 120 === 0) for (const tab of [this.loc, this.rem, this.hs, this.rhs]) for (const k in tab) if (+k < this.f - 240) delete tab[k];
    }
    this.stall = n ? 0 : this.stall + 1;
    return n;
  }
  check(f) {
    if (this.hs[f] === undefined || this.rhs[f] === undefined || this.hs[f] === this.rhs[f]) return;
    this.desyncs++; if (this.role === 'guest' && !this.asked) { this.asked = true; this.send({ t: 'rs' }); }
  }
  // l'état complet part en morceaux : un seul message trop gros pourrait être refusé
  sendSnap() {
    const s = JSON.stringify(NetSnap.save(this.g)), n = Math.ceil(s.length / 12000);
    for (let i = 0; i < n; i++) this.send({ t: 's', f: this.f, i, n, d: s.slice(i * 12000, (i + 1) * 12000) });
  }
  recv(m) {
    if (m.t === 'i') this.rem[m.f] = m.r;
    else if (m.t === 'h') { this.rhs[m.f] = m.h; this.check(m.f); }
    else if (m.t === 'rs') { if (this.role === 'host') this.want = true; }
    else if (m.t === 's' && this.role === 'guest') {
      if (m.i === 0) this.parts = []; if (!this.parts) return; this.parts.push(m.d); if (this.parts.length < m.n) return;
      const g = NetSnap.load(JSON.parse(this.parts.join(''))); this.parts = null;
      this.g = g; this.f = m.f; this.hs = {}; this.rhs = {}; this.asked = false; this.resyncs++; if (this.inF < this.f) this.inF = this.f;
      if (this.onGame) this.onGame(g);
    }
  }
}

// --- la liaison : un service public met les deux appareils en relation (code à 4 chiffres), puis ils se parlent directement
const Net = {
  state: 'off',                       // off · opening (connexion au service) · waiting (hôte : attend l'invité) · joining · linked · lost
  role: null, code: '', note: '', peer: null, conn: null, sess: null, lastRx: 0, lastTx: 0, sent: '', timer: null,
  ready: false, them: null, theirPause: false, ver: '', rtt: 0, peerTs: 0, peerAt: 0, myPause: false,
  PREFIX: 'pf-duel-a1-',
  OPTS: { debug: 0, config: { iceServers: [{ urls: 'stun:stun.l.google.com:19302' }] } },
  avail() { return typeof window !== 'undefined' && typeof window.Peer === 'function' && !!window.RTCPeerConnection; },
  linked() { return this.state === 'linked'; },
  host() { this.close(); this.role = 'host'; this.code = String(1000 + Math.floor(Math.random() * 9000)); this.open(this.PREFIX + this.code); },
  join(code) { this.close(); this.role = 'guest'; this.code = code; this.open(null); },
  open(id) {
    if (!this.avail()) { this.state = 'lost'; this.note = 'Ce navigateur ne permet pas la liaison directe.'; return; }
    this.state = 'opening'; this.note = '';
    let peer; try { peer = this.peer = id ? new window.Peer(id, this.OPTS) : new window.Peer(this.OPTS); } catch (e) { this.fail('Liaison impossible ici.'); return; }
    this.timer = setTimeout(() => { if (peer === this.peer && (this.state === 'opening' || this.state === 'joining')) this.fail(this.state === 'joining' ? 'Aucune partie trouvée avec ce code.' : 'Le service de mise en relation ne répond pas.'); }, 14000);
    peer.on('open', () => {
      if (peer !== this.peer) return;
      if (this.role === 'host') this.state = 'waiting';
      else { this.state = 'joining'; this.bind(peer.connect(this.PREFIX + this.code, { reliable: true, serialization: 'json' })); }
    });
    peer.on('connection', c => { if (peer !== this.peer || this.role !== 'host' || this.conn) { try { c.close(); } catch (e) { /* déjà fermé */ } return; } this.bind(c); });
    peer.on('error', e => {
      if (peer !== this.peer) return; const t = e && e.type;
      if (t === 'unavailable-id' && this.role === 'host') { this.host(); return; }                                       // code déjà pris : on en tire un autre
      if (this.state === 'linked') return;                                                                               // une fois reliés, le service n'est plus nécessaire
      this.fail(t === 'peer-unavailable' ? 'Aucune partie trouvée avec ce code.' : t === 'browser-incompatible' ? 'Ce navigateur ne permet pas la liaison directe.' : 'Mise en relation impossible (réseau ?).');
    });
  },
  bind(c) {
    this.conn = c;
    c.on('open', () => { if (c !== this.conn) return; this.state = 'linked'; this.lastRx = Date.now(); this.sent = ''; this.ready = false; this.them = null; this.note = ''; });
    c.on('data', m => { if (c === this.conn) this.rx(m); });
    c.on('close', () => { if (c === this.conn) this.fail('L’adversaire a quitté la partie.'); });
    c.on('error', () => { if (c === this.conn) this.fail('La liaison a été coupée.'); });
  },
  send(m) { try { if (this.conn && this.conn.open) { this.conn.send(m); this.lastTx = Date.now(); } } catch (e) { /* liaison en train de tomber */ } },
  fail(note) { this.close(); this.state = 'lost'; this.note = note; if (this.onLost) this.onLost(); },
  close() {
    clearTimeout(this.timer); const p = this.peer, c = this.conn; this.peer = null; this.conn = null; this.sess = null; this.state = 'off'; this.ready = false; this.them = null; this.theirPause = false; this.sent = '';
    try { if (c) c.close(); } catch (e) { /* déjà fermé */ } try { if (p) p.destroy(); } catch (e) { /* déjà détruit */ }
  },
  // Appelé à chaque image tant que la liaison existe : annonce mes choix quand ils changent, surveille le silence de l'autre.
  // mine = { char, skin, tap } ; rules = { stage, stocks, time } (l'hôte décide des règles)
  lobby(mine, rules) {
    if (!this.linked()) return;
    const now = Date.now(), msg = { t: 'hello', v: NET_PROTO, ver: this.ver, char: mine.char, skin: mine.skin, tap: !!mine.tap, ct: !!mine.ct, ready: this.ready, rules: this.role === 'host' ? rules : null }, s = JSON.stringify(msg);
    if (s !== this.sent || now - this.lastTx > 1500) { this.sent = s; msg.ts = now; if (this.peerTs) { msg.echo = this.peerTs; msg.hold = now - this.peerAt; } this.send(msg); }
    if (now - this.lastRx > 20000) this.fail('L’adversaire ne répond plus.');
  },
  rx(m) {
    this.lastRx = Date.now(); if (!m || typeof m !== 'object') return;
    if (m.t === 'hello') { const now = Date.now(); this.peerTs = m.ts; this.peerAt = now; if (m.echo) { const rtt = Math.max(1, now - m.echo - (m.hold || 0)); this.rtt = Math.min(rtt, (this.rtt || 999) * 1.25 + 3); }   // aller-retour récent le plus court
      this.them = { char: CHARS[m.char] ? m.char : CHAR_IDS[0], skin: m.skin | 0, tap: !!m.tap, ct: !!m.ct, ready: !!m.ready, rules: m.rules || null, v: m.v, ver: String(m.ver || '') }; }
    else if (m.t === 'start') { if (this.role === 'guest' && this.onStart) this.onStart(m.o); }
    else if (m.t === 'lobby') { this.theirPause = false; if (this.them) this.them.ready = false; if (this.onLobby) this.onLobby(); }
    else if (m.t === 'pz') this.theirPause = !!m.on;
    else if (this.sess) this.sess.recv(m);
  },
  sameVersion() { return !this.them || (this.them.v === NET_PROTO && this.them.ver === this.ver); },
};
