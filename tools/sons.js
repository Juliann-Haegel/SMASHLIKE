// Fabrique la banque de sons enregistrés : src/samples.js.
//   node tools/sons.js <dossier des packs> [liste]
// Le dossier contient un sous-dossier par pack d'OpenGameArt (nom = fin de l'adresse de la page), décompressé dans <pack>/x/.
// Chaque extrait est ramené en mono 44,1 kHz, débarrassé du silence de tête, coupé à sa durée utile, mis au même niveau, puis encodé en MP3.
// Tous les packs sont sous licence CC0 (voir le README pour les auteurs).
'use strict';
const fs = require('fs'), path = require('path'), { spawnSync } = require('child_process');
const ROOT = process.argv[2]; if (!ROOT) { console.error('usage : node tools/sons.js <dossier des packs> [liste]'); process.exit(1); }
const SR = 44100;
const K = '150-combat-sound-effects', RPG = 'rpg-sound-pack', KR = '50-rpg-sound-effects', FW = 'fantasy-weapons-and-apparel-sfx-library', BFH = '75-cc0-breaking-falling-hit-sfx', C1 = '80-cc0-creature-sfx', C2 = '80-cc0-creture-sfx-2',
  R80 = '80-cc0-rpg-sfx', DIG = '63-digital-sound-effects-lasers-phasers-space-etc', UI = 'interface-sounds', SCI = '50-cc0-sci-fi-sfx', ZS = 'zombie-skeleton-monster-voice-effects', FEM = 'female-rpg-voice-starter-pack', MAN = 'voice-clip-pack-male-adventurer-rpg',
  ANN = 'voiceover-pack-fighter-40-taunts', H37 = '37-hitspunches', SW = '20-sword-sound-effects-attacks-and-clashes';
// clé : [ [pack, expression sur le chemin dans le pack, découpes], ... ], options { max : durée gardée (s), fade : fondu de fin (s) }
// découpes (facultatif) : [[début, durée], ...] en secondes, pour un fichier qui enchaîne plusieurs prises
const BANK = {
  // --- impacts
  pm: [[[K, /impact_punch_medium/]], { max: 0.3 }],
  ph: [[[K, /impact_punch_heavy/]], { max: 0.4 }],
  smack: [[[H37, /hit(10|11|12|13|14|16|23)\./], ['thwack-sounds', /thwack-0[79]\.wav/]], { max: 0.32 }],
  thud: [[[H37, /hit(22|26|27|29|30)\./], ['thwack-sounds', /thwack-(06|10)\.wav/]], { max: 0.32 }],
  body: [[[H37, /hit(20|21|34)\./], [KR, /dropLeather/], ['thwack-sounds', /thwack-08\.wav/]], { max: 0.4 }],
  slice: [[[K, /knife_slice/], [R80, /blade_0[123]/]], { max: 0.32 }],
  firehit: [[[K, /Fire Spell Impact/], [R80, /spell_fire_07/]], { max: 0.8, fade: 0.3 }],
  icehit: [[[K, /Ice Spell Impact/]], { max: 0.7, fade: 0.3 }],
  zap: [[[K, /(ElectroZap|EnergyZap|HeavyZap)_/]], { max: 0.4 }],
  windhit: [[[K, /Wind Spell Impact/]], { max: 0.7, fade: 0.3 }],
  rock: [[[BFH, /rock_breaking_0[13]|rock_falling_0[23]/], [R80, /stones_0[1-4]/]], { max: 0.5 }],
  boom: [[[K, /BlastImpact_0[123]/], ['explosions-4', /explosion[23]\.|explosions4/]], { max: 0.9, fade: 0.35 }],
  bigboom: [[[K, /explosion_crunch_00[0123]/]], { max: 1.3, fade: 0.5 }],
  glass: [[[K, /BreakGlass_0[123]/], [BFH, /glass_breaking_0[125]/]], { max: 0.6 }],
  block: [[['10-impactshield-blocks', /impact\.\d+\./]], { max: 0.28 }],
  clash: [[[SW, /sword_clash\.(1|2|3|4|5|6|7|8|10)\./]], { max: 0.36 }],
  metal: [[[BFH, /metal_hit_0[2-5]/]], { max: 0.3 }],
  wood: [[[BFH, /wood_hit_0[123]/], ['100-cc0-sfx-2', /wood_hit_0[123]/]], { max: 0.3 }],
  ring: [[[RPG, /inventory\/metal-ringing/]], { max: 0.45 }],
  // --- sifflements et tissus
  sw: [[['swishes-sound-pack', /swish-\d+\./], [RPG, /battle\/swing\d?\./]], { max: 0.14 }],
  swl: [[['swish-bamboo-stick-weapon-swhoshes', /swosh-(05|07|10|11|12|14|15|16|17|20|22)\./]], { max: 0.32 }],
  blade: [[[SW, /sword - StarNinjas\/sword\.(1|2|3|4|5|6|7)\./]], { max: 0.4 }],
  cloth: [[[KR, /cloth[1-4]\./], [RPG, /inventory\/cloth(-heavy)?\./]], { max: 0.4 }],
  // --- pas, sauts, réceptions
  stepB: [[[KR, /footstep0\d/], [FW, /boots-leather-step-0[1-3]/]], { max: 0.24 }],
  stepS: [[['fantozzis-footsteps-grasssand-stone', /ogg\/Fantozzi-Stone/]], { max: 0.34 }],
  stepP: [[['fantozzis-footsteps-grasssand-stone', /ogg\/Fantozzi-Sand/]], { max: 0.34 }],
  stepM: [[['metal-footsteps-on-concrete', /metal_steps_(01|04|05|10|12|14|15|18|22|24)\./]], { max: 0.14 }],
  stepK: [[['bones-rattle', /(^|\/)\d\.\w+$/]], { max: 0.14 }],
  clink: [[[RPG, /inventory\/(chainmail[12]|armor-light|metal-small[123])\./], [R80, /chain_0[12]/]], { max: 0.34 }],
  jumpB: [[[FW, /boots-leather-jump-0[123]/]], { max: 0.32 }],
  land: [[['jump-landing-sound', /jumpland\.wav/], [FW, /boots-leather-step-04/], [KR, /footstep0[456]/]], { max: 0.26 }],
  // --- effets
  fireshot: [[[R80, /spell_fire_0[126]/]], { max: 0.55, fade: 0.25 }],
  spell: [[[R80, /spell_0[12]/], [RPG, /battle\/magic1/]], { max: 0.5, fade: 0.2 }],
  laser: [[[K, /Laser Pistol [134]/], [SCI, /retro_laser_01/], [DIG, /laser[569]\./]], { max: 0.4, fade: 0.15 }],
  power: [[[DIG, /powerUp(2|4|5|6|7|8|9)\./]], { max: 0.3 }],
  rise: [[[DIG, /powerUp1[01]\./], [DIG, /phaserUp[23]\./]], { max: 0.45 }],
  fall: [[[DIG, /phaserDown[123]\./]], { max: 0.4 }],
  warp: [[[SCI, /teleport_01/], [DIG, /phaseJump[1-5]\./]], { max: 0.36 }],
  bubUp: [[[UI, /maximize_00[1-4]/]], { max: 0.4 }],
  bubDown: [[[UI, /minimize_00[1-4]/]], { max: 0.4 }],
  slime: [[[RPG, /NPC\/slime\/slime\d+\./]], { max: 0.4 }],
  bite: [[[RPG, /NPC\/beetle\/bite/], [C1, /eat_0[1-4]/]], { max: 0.35 }],
  spit: [[[C1, /spit_0[123]/]], { max: 0.4 }],
  leather: [[[KR, /handleSmallLeather|beltHandle|clothBelt2/]], { max: 0.3 }],
  latch: [[[KR, /metalLatch|metalClick/]], { max: 0.3 }],
  bell: [[['100-cc0-sfx', /bell_0[123]/]], { max: 0.7, fade: 0.3 }],
  pluck: [[[UI, /pluck_00[12]/]], { max: 0.14 }],
  // --- interface et annonceur
  uiTick: [[[UI, /select_00[127]/]], { max: 0.1 }],
  uiOk: [[[UI, /confirmation_00[13]/]], { max: 0.4 }],
  uiBack: [[[UI, /back_00[24]/]], { max: 0.12 }],
  uiPause: [[[UI, /switch_00[24]/]], { max: 0.2 }],
  uiErr: [[[UI, /error_00[12]/]], { max: 0.2 }],
  ann3: [[[ANN, /Audio\/3\./]], { max: 1.0 }], ann2: [[[ANN, /Audio\/2\./]], { max: 1.0 }], ann1: [[[ANN, /Audio\/1\./]], { max: 1.0 }],
  annGo: [[[ANN, /Audio\/fight\./]], { max: 1.2 }], annTime: [[[ANN, /Audio\/time\./]], { max: 1.2 }], annWin: [[[ANN, /Audio\/winner\./]], { max: 1.4 }],
  // --- voix : _e effort, _b gros effort, _h douleur, _k K.-O., _t provocation, _p choix, _j saut
  vA_e: [[[MAN, /attack[012478]\./]], { max: 0.4 }], vA_b: [[[MAN, /attackbig[2345]\./]], { max: 0.6 }], vA_h: [[[MAN, /hurt[013678]\./]], { max: 0.42 }], vA_k: [[[MAN, /death1\./]], { max: 1.2 }], vA_t: [[[MAN, /victory1\./]], { max: 0.9 }], vA_p: [[[MAN, /greet0\./]], { max: 0.5 }], vA_j: [[[MAN, /jump[01]\./]], { max: 0.3 }],
  vS_e: [[['15-vocal-male-strainhurtpainjump-sounds', /slightscream-(02|08|11|12)\./]], { max: 0.4 }], vS_b: [[['15-vocal-male-strainhurtpainjump-sounds', /slightscream-(05|10)\./]], { max: 0.65 }],
  vS_h: [[['15-vocal-male-strainhurtpainjump-sounds', /slightscream-(01|03|04|06|07|09|13|14)\./]], { max: 0.45 }], vS_k: [[['15-vocal-male-strainhurtpainjump-sounds', /slightscream-15\./]], { max: 0.7 }],
  vH_e: [[[ZS, /humanYell[1-5]\./]], { max: 0.4 }], vH_h: [[['pain-sounds-by-emopreben', /Track [125] /], ['playersounds-1-by-emopreben', /ogg\/Playersounds - Hurt1/]], { max: 0.6 }], vH_k: [[[ZS, /humanDeath[12]\./]], { max: 0.7 }],
  vF1_e: [[[FEM, /Type 1\/attack[123]\./]], { max: 0.4 }], vF1_h: [[[FEM, /Type 1\/damaged[123]\./]], { max: 0.45 }], vF1_j: [[[FEM, /Type 1\/jump[123]\./]], { max: 0.3 }], vF1_t: [[[FEM, /Type 1\/healed1\./]], { max: 0.7 }], vF1_k: [[['female-hurt-grunts-groans', /female_hurt/, [[4.96, 1.12], [11.7, 0.82]]]], { max: 1.1 }],
  vF3_e: [[[FEM, /Type 3\/attack[123]\./]], { max: 0.4 }], vF3_h: [[[FEM, /Type 3\/damaged[123]\./]], { max: 0.45 }], vF3_j: [[[FEM, /Type 3\/jump[123]\./]], { max: 0.3 }], vF3_t: [[[FEM, /Type 3\/healed1\./]], { max: 0.7 }], vF3_k: [[['female-hurt-grunts-groans', /female_hurt/, [[9.39, 0.86], [7.35, 0.7]]]], { max: 1.1 }],
  vG_e: [[['goblins-sound-pack', /goblin-(1|2|6|8|10|13)\./]], { max: 0.3 }], vG_h: [[['goblins-sound-pack', /goblin-(5|7|11|14)\./]], { max: 0.35 }], vG_b: [[['goblins-sound-pack', /goblin-(4|9)\./]], { max: 0.55 }], vG_k: [[['goblins-sound-pack', /goblin-12\./]], { max: 0.8 }],
  vG_t: [[['tiny-creatures-sounds', /laugh/]], { max: 1.3 }],
  vM_e: [[[RPG, /gutteral beast\/mnstr(1|2|3|12|15)\./]], { max: 0.36 }], vM_h: [[[RPG, /gutteral beast\/mnstr(4|6|7|8|13)\./]], { max: 0.5 }], vM_b: [[[RPG, /gutteral beast\/mnstr(9|11|14)\./]], { max: 0.6 }], vM_k: [[[RPG, /gutteral beast\/mnstr5\./]], { max: 0.8 }],
  vO_e: [[[RPG, /NPC\/ogre\/ogre[15]\./], [RPG, /NPC\/giant\/giant3\./]], { max: 0.4 }], vO_h: [[[RPG, /NPC\/ogre\/ogre[234]\./]], { max: 0.5 }], vO_b: [[[RPG, /NPC\/giant\/giant[1245]\./]], { max: 0.6 }],
  vGo_e: [[['gorilla-sounds', /ogg\/gorilla_snarl_0[1234]/]], { max: 0.45, fade: 0.15 }], vGo_b: [[['gorilla-sounds', /ogg\/gorilla_roar/]], { max: 1.2, fade: 0.3 }], vGo_h: [[['gorilla-sounds', /ogg\/gorilla_grunt/, [[0.26, 1.27], [1.82, 0.2], [2.35, 1.1]]]], { max: 0.5, fade: 0.15 }],
  vSh_e: [[[RPG, /NPC\/shade\/shade(1|2|3|5|14|15)\./]], { max: 0.46 }], vSh_h: [[[RPG, /NPC\/shade\/shade(4|10|11)\./]], { max: 0.6 }], vSh_k: [[[RPG, /NPC\/shade\/shade1[23]\./]], { max: 0.95 }],
  vZ_e: [[[ZS, /zombieYell(2|3|7|8|9|10)\./]], { max: 0.4 }], vZ_h: [[[ZS, /zombieYell(1|4|5|6)\./]], { max: 0.4 }], vZ_k: [[[ZS, /zombieDeath[1-4]\./]], { max: 0.6 }],
  vK_k: [[['bones-2', /bones-2\.wav/]], { max: 1.0 }],
  vD_e: [[[DIG, /phaseJump[1-5]\./]], { max: 0.36 }], vD_h: [[[DIG, /phaserDown[123]\./]], { max: 0.4 }], vD_b: [[[DIG, /phaserUp[147]\./]], { max: 0.4 }], vD_k: [[[DIG, /zapThreeToneDown/]], { max: 1.2 }], vD_t: [[[DIG, /threeTone[12]\./]], { max: 0.6 }], vD_p: [[[DIG, /highUp/]], { max: 0.4 }],
  vR_e: [[[SCI, /retro_beep_0[123]|\/beep_0[123]/]], { max: 0.3 }], vR_h: [[[SCI, /terminal_0[1245679]/]], { max: 0.3 }], vR_b: [[[SCI, /retro_beep_0[456]/]], { max: 0.5 }], vR_k: [[['electricity-game-sound-pack', /powerdown/]], { max: 1.1, fade: 0.4 }], vR_t: [[[DIG, /twoTone[12]\./]], { max: 0.5 }],
  vC_e: [[[C1, /cute_0[178]|cute_10/]], { max: 0.4 }], vC_h: [[[C1, /cute_0[245]/]], { max: 0.46 }], vC_b: [[[C1, /cute_0[369]/]], { max: 0.56 }],
};
// ------------------------------------------------ recherche des fichiers
const AUDIO = /\.(wav|ogg|mp3|flac)$/i, cache = {};
function walk(d, out) { for (const e of fs.readdirSync(d, { withFileTypes: true })) { const p = path.join(d, e.name); if (e.isDirectory()) { if (e.name !== '__MACOSX') walk(p, out); } else if (AUDIO.test(e.name) && !e.name.startsWith('._')) out.push(p); } return out; }
function find(pack, re) {
  const base = path.join(ROOT, pack, 'x'); const all = cache[pack] || (cache[pack] = walk(base, []).sort());
  const hit = all.filter(p => re.test(path.relative(base, p).split(path.sep).join('/'))); const seen = new Set();
  return hit.filter(p => { const k = path.basename(p).replace(AUDIO, ''); if (seen.has(k)) return false; seen.add(k); return true; });        // un même son livré en plusieurs formats : un seul
}
// ------------------------------------------------ traitement
function decode(p) { const r = spawnSync('ffmpeg', ['-v', 'quiet', '-nostdin', '-i', p, '-ac', '1', '-ar', String(SR), '-f', 'f32le', '-'], { maxBuffer: 1 << 28 }); const b = r.stdout; return new Float32Array(b.buffer, b.byteOffset, b.length >> 2); }
function shape(a, o) {
  let pk = 0; for (const v of a) pk = Math.max(pk, Math.abs(v)); if (!pk) return null;
  let s = 0; while (s < a.length && Math.abs(a[s]) < pk * 0.02) s++; s = Math.max(0, s - 40);
  let e = a.length; while (e > s && Math.abs(a[e - 1]) < pk * 0.012) e--;
  const n = Math.min(e - s, Math.round((o.max || 1) * SR)), cut = n < e - s, out = Float32Array.from(a.subarray(s, s + n));
  const fd = Math.min(n, Math.round((cut ? (o.fade || Math.min(0.08, (o.max || 1) * 0.3)) : 0.006) * SR)); for (let i = 0; i < fd; i++) out[n - 1 - i] *= i / fd;
  for (let i = 0; i < Math.min(30, n); i++) out[i] *= i / 30;
  // même niveau perçu pour tous : énergie de la fenêtre de 50 ms la plus forte, sans jamais saturer
  const w = Math.min(n, Math.round(0.05 * SR)); let acc = 0, best = 0; for (let i = 0; i < n; i++) { acc += out[i] * out[i]; if (i >= w) acc -= out[i - w] * out[i - w]; if (i >= w - 1) best = Math.max(best, acc / w); }
  pk = 0; for (const v of out) pk = Math.max(pk, Math.abs(v));
  const g = Math.min(0.95 / pk, 0.3 / Math.sqrt(best || 1e-9)); for (let i = 0; i < n; i++) out[i] *= g;
  return out;
}
function encode(a) { const r = spawnSync('ffmpeg', ['-v', 'quiet', '-nostdin', '-f', 'f32le', '-ar', String(SR), '-ac', '1', '-i', '-', '-c:a', 'libmp3lame', '-q:a', '6', '-write_xing', '0', '-id3v2_version', '0', '-f', 'mp3', '-'], { input: Buffer.from(a.buffer, a.byteOffset, a.byteLength), maxBuffer: 1 << 26 }); return r.stdout; }
const out = {}, used = {}, list = []; let total = 0, n = 0, bad = 0;
for (const key of Object.keys(BANK)) {
  const [srcs, o] = BANK[key]; out[key] = [];
  for (const [pack, re, cuts] of srcs) {
    const files = find(pack, re); if (!files.length) { console.error('RIEN pour', key, pack, String(re)); bad++; }
    for (const f of files) for (const c of cuts || [null]) { let pcm = decode(f); if (c) pcm = pcm.subarray(Math.max(0, Math.round((c[0] - 0.03) * SR)), Math.round((c[0] + c[1] + 0.05) * SR)); const a = shape(pcm, o); if (!a) { console.error('vide', f); bad++; continue; } const m = encode(a); if (!m.length) { console.error('encodage raté', f); bad++; continue; }
      out[key].push(m.toString('base64')); total += m.length; n++; used[pack] = (used[pack] || 0) + 1; list.push(key + '\t' + (a.length / SR).toFixed(2) + 's\t' + path.relative(ROOT, f)); }
  }
}
const js = "'use strict';\n// Banque de sons enregistrés (MP3 mono, en base64). Fichier fabriqué par tools/sons.js : ne pas modifier à la main.\n// Sources : packs sous licence CC0 d'OpenGameArt, voir le README.\nconst SAMPLES = {\n" +
  Object.keys(out).map(k => '  ' + k + ': [' + out[k].map(s => "'" + s + "'").join(', ') + '],').join('\n') + '\n};\n';
fs.writeFileSync(path.join(__dirname, '../src/samples.js'), js);
if (process.argv[3]) fs.writeFileSync(process.argv[3], list.join('\n') + '\n');
console.log(n + ' extraits, ' + Object.keys(out).length + ' familles, ' + Math.round(total / 1024) + ' Ko de MP3, src/samples.js ' + Math.round(js.length / 1024) + ' Ko' + (bad ? ', ' + bad + ' PROBLÈME(S)' : ''));
console.log('packs utilisés : ' + Object.keys(used).sort().map(p => p + ' ×' + used[p]).join(', '));
