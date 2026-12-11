// ============================================================
//  Combattants joués par des animations de bibliothèque (voir clipSkin dans gorilla.js) :
//   - Osgar, Morvane, Vif et Mio, squelettes « KayKit Skeletons » (Kay Lousberg, CC0), sur le squelette et les animations de Rotin ;
//   - Sylve, Brom et Mirel, aventuriers « KayKit Adventurers » (Kay Lousberg, CC0), sur le même squelette et les mêmes animations ;
//   - Braise, grand mannequin « KayKit Character Animations » (Kay Lousberg, CC0), avec ses propres animations ;
//   - Nova, mannequin « Universal Animation Library 2 » (Quaternius, CC0), avec les animations de cette bibliothèque ;
//   - Zig le diablotin et Groïk le puglin, « Bestiary - Dungeon Monsters » (Quaternius), animés par « Universal Animation Library 2 » (Quaternius, CC0).
// ============================================================
const KK = { hips: 'hips', hand: 'hand.r', legs: { clip: 'Jump_Idle', f: 8 }, legRe: /leg|foot|toes/, armRe: /arm|wrist|hand/ };
const QT = { hips: 'pelvis', hand: 'hand_r', legs: { clip: 'NinjaJump_Idle_Loop', f: 0 }, legRe: /thigh|calf|foot|ball/, armRe: /clavicle|arm|hand|index|middle|ring|thumb/ };
const SQU = Object.assign({ model: 'squel', look: [1, 1, 1], shade: 0.55, ol: 0.9, st: new WeakMap(), moves: {}, idle: ['Skeletons_Idle', 0] }, KK);
const NEC = Object.assign({ model: 'necro', look: [1, 1, 1], shade: 0.55, ol: 0.9, st: new WeakMap(), moves: {}, idle: ['Skeletons_Idle', 0] }, KK);
const IMP = Object.assign({ model: 'imp', k: 1.04, look: [1.7, 1.6, 1.6], shade: 0.5, ol: 0.6, st: new WeakMap(), moves: {}, idle: ['Idle_No_Loop', 0] }, QT);
const PUG = Object.assign({ model: 'puglin', k: 1.08, look: [1.35, 1.35, 1.3], shade: 0.5, ol: 0.6, st: new WeakMap(), moves: {}, idle: ['Idle_No_Loop', 0] }, QT);
const ROG = Object.assign({ model: 'rogue', look: [1, 1, 1], shade: 0.55, ol: 0.9, st: new WeakMap(), moves: {}, idle: ['Melee_Unarmed_Idle', 0] }, KK);
const LRG = Object.assign({ model: 'large', look: [1, 1, 1], shade: 0.55, ol: 0.9, st: new WeakMap(), moves: {}, idle: ['Melee_Unarmed_Idle', 0] }, KK);
const MQF = Object.assign({ model: 'manqf', look: [1, 1, 1], shade: 0.5, ol: 0.8, st: new WeakMap(), moves: {}, idle: ['Idle_FoldArms_Loop', 0] }, QT);
const MIN = Object.assign({ model: 'minion', look: [1, 1, 1], shade: 0.55, ol: 0.9, st: new WeakMap(), moves: {}, idle: ['Skeletons_Idle', 0] }, KK);
const RNG = Object.assign({ model: 'ranger', look: [1, 1, 1], shade: 0.55, ol: 0.9, st: new WeakMap(), moves: {}, idle: ['Ranged_Bow_Idle', 0] }, KK);
const BAR = Object.assign({ model: 'barbar', look: [1, 1, 1], shade: 0.55, ol: 0.9, st: new WeakMap(), moves: {}, idle: ['Melee_2H_Idle', 0] }, KK);
const ARC = Object.assign({ model: 'arcan', look: [1, 1, 1], shade: 0.55, ol: 0.9, st: new WeakMap(), moves: {}, idle: ['Idle_B', 0] }, KK);
const KNI = Object.assign({ model: 'knight', look: [1, 1, 1], shade: 0.55, ol: 0.9, st: new WeakMap(), moves: {}, idle: ['Melee_2H_Idle', 0] }, KK);
// Héros « RPG Characters » (Quaternius, CC0) : leur squelette a des pieds à part ; ils jouent leurs propres animations et celles de Rotin, reportées par le convertisseur.
const RP = { hips: 'Body', hand: 'FistR', legs: { clip: 'Jump_Idle', f: 8 }, legRe: /Leg|Foot/, armRe: /Shoulder|Arm|Fist|Thumb|Weapon/ };
const MNK = Object.assign({ model: 'monk', look: [1, 1, 1], shade: 0.55, ol: 0.9, st: new WeakMap(), moves: {}, idle: ['Idle', 0] }, RP);
const MEC = Object.assign({ model: 'mech', look: [1, 1, 1], shade: 0.55, ol: 0.9, st: new WeakMap(), moves: {}, idle: ['Idle', 0] }, RP, { armRe: /Shoulder|Arm|Palm|Thumb|Index|Ring|Pinky/ });
// Personnages « Ultimate Animated Character Pack » (Quaternius, CC0) : même squelette que les héros « RPG Characters », couleurs unies.
const UA = { hips: 'Body', hand: 'FistR', legs: { clip: 'Jump_Idle', f: 8 }, legRe: /Leg|Foot/, armRe: /Shoulder|Arm|Fist/ };
const NIN = Object.assign({ model: 'ninja', look: [1, 1, 1], shade: 0.55, ol: 0.9, st: new WeakMap(), moves: {}, idle: ['Idle', 0] }, UA);
const PIR = Object.assign({ model: 'pirate', look: [1, 1, 1], shade: 0.55, ol: 0.9, st: new WeakMap(), moves: {}, idle: ['Idle', 0] }, UA);
const WIT = Object.assign({ model: 'witch', look: [1, 1, 1], shade: 0.55, ol: 0.9, st: new WeakMap(), moves: {}, idle: ['Idle', 0] }, UA);
// Kael : épéiste « epeiste-fantasy-rig-v22 » (modèle et animations fournis par l'auteur du jeu), une animation par état et par coup.
const EP = { hips: 'Hips', hand: 'RightHand', legs: { clip: 'Saut', f: 14 }, legRe: /UpLeg|Leg$|Foot|Toe/, armRe: /Clavicle|Arm$|ForeArm|Hand|Weapon/ };
const KAE = Object.assign({ model: 'kael', look: [1, 1, 1], shade: 0.6, ol: 0.6, st: new WeakMap(), moves: {}, idle: ['Garde', 0] }, EP);
const CLIPCHAR = { kael: KAE, ninja: NIN, pirate: PIR, witch: WIT, mech: MEC, monk: MNK, knight: KNI, squel: SQU, necro: NEC, rogue: ROG, imp: IMP, puglin: PUG, large: LRG, manqf: MQF, minion: MIN, ranger: RNG, barbar: BAR, arcan: ARC };
for (const k in CLIPCHAR) { const O = CLIPCHAR[k]; SKIN3D[k] = function (c) { const m = g3model(O.model); if (!m) return false; clipSkin(c, m, O); }; SKIN[k] = SKIN.robot; }
SKIN.kael = SKIN.blade;                                                      // sans la 3D, Kael garde sa silhouette dessinée

// ---------- Animations de chaque état du jeu ----------
// [animation, image] : pose fixe ; [animation, début, fin] : passage joué au fil de l'état ; walk/run : [animation, pixels par cycle, images du cycle].
const KKS = {
  idle: ['Skeletons_Idle', 0.3], crouch: ['Crouching', 0.25], walk: ['Walking_A', 110, 32], run: ['Running_A', 165, 24], brake: ['Jump_Land', 6],
  squat: ['Jump_Start', 5], land: ['Jump_Land', 3, 12], rise: ['Jump_Start', 12, 18], fall: ['Jump_Idle', 0.5], ball: ['Jump_Land', 6, 0.42],
  tumble: ['Death_A', 7], hitAir: ['Death_A', 5], hit: ['Hit_B', 2, 13], shield: ['Melee_Blocking', 0.4], shieldHit: ['Melee_Block_Hit', 2, 22],
  dodge: ['Dodge_Left', 0, 12], airdodge: ['Dodge_Left', 8], down: ['Lie_Idle', 0.3], getup: ['Lie_StandUp', 12, 66], ledge: ['Cheering', 16], ledgeup: ['Lie_StandUp', 42, 68],
  hold: ['Melee_Unarmed_Attack_Punch_A', 17], held: ['Hit_A', 6], stun: ['Hit_B', 12], taunt: ['Skeletons_Taunt', 0, 30], rebound: ['Hit_A', 6], helpless: ['Death_A', 5],
  throwf: ['Melee_1H_Attack_Slice_Horizontal', 12, 22], throwb: ['Melee_2H_Attack_Spin', 21, 32], throwu: ['Melee_Dualwield_Attack_Slice', 5, 15], throwd: ['Melee_1H_Attack_Chop', 8, 18],
};
SQU.S = KKS; NEC.S = KKS; MNK.S = Object.assign({}, KKS, { throwcmd: ['Melee_2H_Attack_Spin', 21, 32], idle: ['Idle_Attacking', 0.3], walk: ['Walk', 95, 38], run: ['Run', 165, 26], taunt: ['Cheering', 0, 40], hit: ['RecieveHit', 2, 14] });
// Rivet : ses propres animations pour ce qu'il a (repos, marche, course, saut, coup reçu, salut), celles du jeu pour le reste.
// Yoru, Tibur, Ortie : en garde, l'arme devant eux ; leurs propres animations pour le coup reçu et le salut.
NIN.S = Object.assign({}, KKS, { idle: ['Melee_Unarmed_Idle', 0.35], run: ['Running_B', 150, 24, -0.2], hit: ['RecieveHit', 2, 14], taunt: ['Interact', 2, 36], hold: ['Melee_1H_Attack_Stab', 13] });
PIR.S = Object.assign({}, KKS, { idle: ['Melee_2H_Idle', 0.3], walk: ['Walking_B', 105, 32], hit: ['RecieveHit', 2, 14], taunt: ['Victory', 2, 54], hold: ['Melee_1H_Attack_Stab', 13] });
WIT.S = Object.assign({}, KKS, { idle: ['Melee_2H_Idle', 0.28], walk: ['Walking_C', 100, 48], hit: ['RecieveHit', 2, 14], taunt: ['Victory', 2, 54], hold: ['Melee_1H_Attack_Stab', 13] });
MEC.S = Object.assign({}, KKS, { idle: ['Idle', 0.5], crouch: ['Pickup', 22, 0], walk: ['Walk', 120, 32], run: ['Run', 210, 32, -0.05], brake: ['Jump', 26], squat: ['Jump', 5], land: ['Jump', 24, 33], rise: ['Jump', 9, 13],
  hit: ['HitRecieve_1', 2, 16], hold: ['Punch', 13], taunt: ['Hello', 2, 54], stun: ['HitRecieve_2', 8] });
// Vif : en garde, dagues levées ; elle court penchée, les bras repliés.
ROG.S = Object.assign({}, KKS, { idle: ['Melee_Unarmed_Idle', 0.35], run: ['Running_B', 150, 24, -0.14], hold: ['Melee_1H_Attack_Stab', 13], taunt: ['Cheering', 0, 40] });
const QTS = {
  idle: ['Idle_No_Loop', 0.3], crouch: ['Farm_Harvest', 30, 0], walk: ['Zombie_Walk_Fwd_Loop', 100, 40], run: ['Zombie_Walk_Fwd_Loop', 150, 40, -0.22], brake: ['Slide_Exit', 9],
  squat: ['NinjaJump_Start', 1], land: ['NinjaJump_Land', 5, 22], rise: ['NinjaJump_Start', 5, 12], fall: ['NinjaJump_Idle_Loop', 0.5], ball: ['NinjaJump_Idle_Loop', 0],
  tumble: ['Hit_Knockback', 5], hitAir: ['Hit_Knockback', 4], hit: ['Idle_Shield_Break', 3, 16], shield: ['Idle_Shield_Loop', 0.3], shieldHit: ['Idle_Shield_Break', 2, 14],
  dodge: ['Sword_Block', 0, 12], airdodge: ['NinjaJump_Idle_Loop', 0], down: ['Hit_Knockback', 0.0001, 24], getup: ['LayToIdle', 6, 44], ledge: ['Idle_Rail_Call', 30], ledgeup: ['ClimbUp_1m', 4, 20],
  hold: ['Melee_Hook', 9], held: ['Idle_Shield_Break', 6], stun: ['Idle_Shield_Break', 9], taunt: ['Idle_Rail_Call', 0, 75], rebound: ['Idle_Shield_Break', 5], helpless: ['Hit_Knockback', 4],
  throwf: ['Melee_Hook', 3, 10], throwb: ['Sword_Regular_B', 4, 14], throwu: ['Sword_Regular_A', 3, 11], throwd: ['TreeChopping_Loop', 17, 29],
};
// La bibliothèque n'a pas de course : celle de Rotin (« KayKit Character Animations ») est reportée sur leur squelette par le convertisseur.
// Braise : grand mannequin (ses propres animations de combat ; sauts, chutes et relevées viennent du squelette moyen).
LRG.S = {
  idle: ['Melee_Unarmed_Idle', 0.3], crouch: ['Crouching', 0.25], walk: ['Walking_A', 120, 32], run: ['Running_A', 190, 32, -0.12], brake: ['Jump_Land', 6],
  squat: ['Jump_Start', 5], land: ['Jump_Land', 3, 12], rise: ['Jump_Start', 12, 18], fall: ['Jump_Idle', 0.5], ball: ['Jump_Land', 6, 0.42],
  tumble: ['Death_A', 12], hitAir: ['Death_A', 9], hit: ['Hit_A', 2, 13], shield: ['Melee_Blocking', 0.4], shieldHit: ['Melee_Block_Hit', 2, 20],
  dodge: ['Dodge_Left', 0, 10], airdodge: ['Dodge_Left', 7], down: ['Lie_Idle', 0.3], getup: ['Lie_StandUp', 12, 66], ledge: ['Cheering', 16], ledgeup: ['Lie_StandUp', 42, 68],
  hold: ['Melee_Unarmed_Punch', 18], held: ['Hit_A', 6], stun: ['Hit_A', 12], taunt: ['Flexing', 4, 70], rebound: ['Hit_A', 6], helpless: ['Death_A', 9],
  throwf: ['Melee_2H_Attack', 10, 20], throwb: ['Melee_1H_Slash', 20, 33], throwu: ['Melee_Dualwield_SlashCombo', 18, 28], throwd: ['Melee_Dualwield_Slash', 10, 20],
};
// Sylve : l'arc au poing ; Brom : la hache à deux mains ; Mirel : baguette et grimoire.
RNG.S = Object.assign({}, KKS, { idle: ['Ranged_Bow_Idle', 0.3], run: ['Running_HoldingBow', 160, 24, -0.1], taunt: ['Waving', 0, 40], hold: ['Melee_1H_Attack_Stab', 13] });
BAR.S = Object.assign({}, KKS, { idle: ['Melee_2H_Idle', 0.3], walk: ['Walking_B', 100, 32], run: ['Running_B', 150, 24, -0.12], taunt: ['Use_Item', 2, 46], tumble: ['Death_A', 12], hitAir: ['Death_A', 9], helpless: ['Death_A', 9] });
KNI.S = Object.assign({}, KKS, { idle: ['Melee_2H_Idle', 0.3], walk: ['Walking_A', 100, 32], taunt: ['Cheering', 0, 40] });
ARC.S = Object.assign({}, KKS, { idle: ['Idle_B', 0.3], walk: ['Walking_C', 100, 48], taunt: ['Interact', 0, 39], hold: ['Interact', 15] });
MIN.S = Object.assign({}, KKS, { throwcmd: ['Ranged_Magic_Raise', 14, 32] });   // Mio : la main levée, elle soulève sa prise à distance
// Nova : mannequin de bibliothèque, bras croisés ; elle ne marche pas, elle flotte (voir MQF.tweak).
MQF.S = Object.assign({}, QTS, { idle: ['Idle_FoldArms_Loop', 0.3], walk: ['Idle_FoldArms_Loop', 400, 76], run: ['Idle_Lantern_Loop', 600, 76, -0.3], brake: ['Sword_Block', 8],
  throwd: ['Sword_Heavy_Combo', 70, 80], taunt: ['Consume', 2, 38], ledge: ['Consume', 20] });
IMP.S = Object.assign({}, QTS, { run: ['Running_A', 190, 24] }); PUG.S = Object.assign({}, QTS, { walk: ['Walk_Carry_Loop', 70, 60], run: ['Running_A', 130, 24] });

// ---------- État du jeu → pose (commun à tous ces combattants) ----------
function clipPose(P, f, U, fr, O) {
  const ch = f.ch, h = ch.h, w = ch.w, S = f.state, t = f.t, m = f.move, air = !f.grounded, Y = O.Y || 1.2, C = O.S;
  P.rot = 0; P.sx = 1; P.sy = 1; if (S === 'down' || S === 'downbound' || S === 'getup') { P.ox = 0; P.oy = 0; }   // couché : l'animation et le calage au sol s'en chargent
  let A, th = Y, key = S;
  const an = (clip, cf, o) => Object.assign({ clip, f: cf }, o), fix = (c, o) => an(c[0], c[1], o), span = (c, k, o) => an(c[0], lerp(c[1], c[2], clamp(k, 0, 1)), o), cyc = (c, o) => an(c[0], fr * c[1] + f.id * 9, Object.assign({ loop: true }, o));
  const idle = () => cyc(C.idle), fall = () => (O.fallA ? O.fallA(f, an) : cyc(C.fall, { blend: 6 }));
  const ball = (k, dir) => fix(C.ball, { hy: C.ball[2], pitch: -easeIO(clamp(k, 0, 1)) * TAU * dir, py: h * 0.42, blend: 4 });   // roulé-boulé
  if (O.over) {                                                            // le personnage a sa propre animation pour cet état
    const r = O.over(f, { an, fix, span, cyc, idle, fall, Y, h, w, fr, t, S, P });
    if (r) { A = r.A; if (r.th !== undefined) th = r.th; if (r.key) key = r.key; if (r.snap) P.snap = true; }
  }
  if (!A) switch (S) {
    case 'ground':
      if (f.crouch) { A = C.crouch[2] === 0 ? fix(C.crouch) : cyc(C.crouch); key = 'crouch'; }
      else if (f.gm === 'walk') { A = an(C.walk[0], f.x * f.facing / C.walk[1] * C.walk[2], { loop: true }); key = 'walk'; }
      else if (f.gm === 'dash' || f.gm === 'run') { A = an(C.run[0], f.x * f.facing / C.run[1] * C.run[2], { loop: true, pitch: C.run[3] === undefined ? -0.08 : C.run[3] }); key = 'run'; th = Y + 0.1; }
      else if (f.gm === 'turn') { A = idle(); th = 0.3; key = 'turn'; }
      else if (f.gm === 'brake') { A = fix(C.brake, { pitch: 0.16 }); key = 'brake'; }
      else { A = idle(); key = 'stand'; th = O.Yidle || 0.95; }
      break;
    case 'jumpsquat': A = fix(C.squat, { blend: 3 }); break;
    case 'lag': A = span(C.land, t / 15, { blend: 3 }); break;
    case 'air':
      if (f.tumble) { A = fix(C.tumble, { pitch: fr * 0.16 * (f.vx * f.facing >= 0 ? -1 : 1), py: h * 0.45 }); key = 'tumble'; }
      else if (f.fxJ > 0) { A = ball(1 - f.fxJ / 14, 1); key = 'flip'; }
      else if (f.vy < -2) { A = an(C.rise[0], clamp(C.rise[2] + f.vy * 0.5, C.rise[1], C.rise[2]), { blend: 4 }); key = 'rise'; }
      else { A = fall(); key = 'air'; }
      break;
    case 'helpless': A = cyc(C.fall, { blend: 8, pitch: Math.sin(t * 0.3) * 0.15, mix: { clip: C.helpless[0], f: C.helpless[1], k: 0.45 } }); break;
    case 'reel': { const tb = O.moves.sspecial, mv = f.ch.moves.sspecial;                                  // halé vers le rebord : bras tendu comme au lancer, jambes pendantes
      if (tb && f.hook) { A = an(tb.clip, gorTime(tb, mv, f.hook.at + 10), { blend: 4 }); A.legs = 1; A.pitch = -0.25; A.py = h * 0.5; } else A = fall(); key = 'reel'; break; }
    case 'hitstun':
      if (air) { A = an(C.hitAir[0], C.hitAir[1] + Math.sin(fr * 0.4), { pitch: f.tumble ? t * 0.22 * (f.lvx * f.facing >= 0 ? -1 : 1) : 0.15, py: h * 0.45, blend: 3 }); key = 'hitair'; }
      else A = span(C.hit, t / 14, { blend: 2 });
      break;
    case 'shield': case 'shielddrop': A = cyc(C.shield, { blend: 4 }); key = 'shield'; break;
    case 'shieldstun': A = span(C.shieldHit, t / 20, { blend: 2 }); break;
    case 'roll': case 'techroll': case 'getuproll': case 'ledgeroll': A = ball(t / (S === 'ledgeroll' ? 36 : 30), f.rollDir * f.facing >= 0 || S === 'ledgeroll' ? 1 : -1); A.floor = 0; key = 'roll'; break;
    case 'spotdodge': A = an(C.dodge[0], lerp(C.dodge[1], C.dodge[2], Math.sin(clamp(t / 24, 0, 1) * Math.PI)), { ramp: 0, blend: 3 }); break;
    case 'airdodge': A = fix(C.airdodge, { ramp: 3, legs: 1, blend: 3 }); th = Y + easeIO(clamp(t / 30, 0, 1)) * TAU; P.snap = true; break;
    case 'tech': A = fix(C.brake, { blend: 3 }); break;
    case 'down': case 'downbound': A = (C.down[2] ? an(C.down[0], C.down[2]) : cyc(C.down)); Object.assign(A, { floor: (S === 'downbound' ? Math.sin(Math.min(1, t / 24) * Math.PI) * 18 : 0), blend: 4 }); key = 'down'; break;
    case 'getup': A = span(C.getup, t / 26, { blend: 5 }); break;
    case 'ledge': { const lx = w * 0.3 + 4, ly = h * 0.72; A = fix(C.ledge, { hang: [lx, ly], legs: 1, pitch: -0.12 + Math.sin(fr * 0.06) * 0.04, py: ly, blend: 5 }); break; }
    case 'ledgeup': A = span(C.ledgeup, t / 30, { blend: 5 }); break;
    case 'holding': A = fix(C.hold, { blend: 4 }); break;
    case 'bubble': case 'held': A = an(C.held[0], C.held[1] + 3 * Math.sin(fr * 0.4), { pitch: -0.4, py: h * 0.4, blend: 4 }); break;
    case 'throw': { const d = f.throwDir, cu = O.custom && O.custom['throw' + d]; A = cu ? cu(f, { an, fix, span, cyc, h, fr, t }) : span(C['throw' + d] || C.throwf, t / 14, { blend: 3 }); key = 'throw' + d; break; }
    case 'stun': A = an(C.stun[0], C.stun[1] + 2 * Math.sin(t * 0.13), { pitch: Math.sin(t * 0.13) * 0.14, py: 0 }); break;
    case 'taunt': A = span(C.taunt, t / 58); th = 0.8; break;
    case 'buried': A = idle(); break;
    case 'rebound': A = fix(C.rebound, { pitch: 0.2, blend: 3 }); break;
    case 'attack': if (m) {
      key = 'atk' + m.name; const tb = O.moves[m.name], mt = f.mt, X = { an, fix, span, cyc, idle, fall, Y, h, air, fr, mt, P };
      const r = m.name === 'ledgeAtk' && mt < 13 && C.ball ? { A: fix(C.ball, { hy: C.ball[2], blend: 3 }), key: 'vault' }     // salto groupé par-dessus le rebord (la rotation est donnée au dessin)
        : O.custom && O.custom[m.name] ? O.custom[m.name](f, m, X) : null;
      if (r) { A = r.A || r; if (r.th !== undefined) th = r.th; if (r.snap) P.snap = true; if (r.key) key = r.key; }
      else if (tb) {
        A = an(tb.clip, gorTime(tb, m, mt), { ramp: tb.ramp, loop: tb.loop, blend: tb.blend, floor: tb.floor });
        if (tb.pitch) { const s0 = m.parts[0].s, e1 = m.parts[m.parts.length - 1].e; A.pitch = tb.pitch * (mt < s0 ? easeIO(mt / s0) : mt <= e1 ? 1 : 1 - easeIO((mt - e1) / Math.max(1, m.total - e1))); A.py = h * 0.5; }
        if (tb.legs && air) A.legs = 1;
        if (tb.hy !== undefined) A.hy = tb.hy;
        if (tb.arms) A.arms = { clip: tb.arms, f: gorTime({ k: tb.ka }, m, mt) };
        if (tb.lunge) A.ox = gorTime({ k: tb.lunge, s0: tb.s0 }, m, mt);
        if (tb.rise) A.oy = gorTime({ k: tb.rise }, m, mt);
        if (tb.yawk) th = Y + gorTime({ k: tb.yawk, s0: tb.s0 }, m, mt);
        if (tb.spin) { const k = clamp((mt - tb.spin[0]) / (tb.spin[1] - tb.spin[0]), 0, 1); th = Y + TAU * tb.spin[2] * k; P.snap = true; }
        if (tb.hide && mt >= tb.hide[0] && mt < tb.hide[1]) A.hide = tb.hide[2];
        if (tb.out && mt > m.total - tb.out) { A = air ? fall() : idle(); A.blend = tb.out; key = 'out' + m.name; }
      } else A = idle();
    } else A = idle(); break;
    default: A = idle();
  }
  if (O.tweak) O.tweak(f, A, S);
  A.key = A.key || key; A.yaw = rigTurn(P, f, fr, th, key);
  P.anim = A;
}

// ---------- Passages d'animation de chaque coup : [image du jeu, image de l'animation] (voir GOR.moves) ----------
SQU.k = 0.95; NEC.k = 0.93;
SQU.moves = {
  jab: { clip: 'Melee_1H_Attack_Slice_Diagonal', blend: 3, out: 6, k: [[0, 5], [4, 10.5], [5.9, 13], [18, 18]] },
  jab2: { clip: 'Melee_1H_Attack_Slice_Horizontal', blend: 3, out: 10, k: [[0, 3], [6, 7], [8.8, 10], [17, 16], [28, 30]] },
  ftilt: { clip: 'Melee_Block_Attack', blend: 3, k: [[0, 2], [7, 10], [9.8, 14.5], [17.1, 18], [30, 32]] },
  utilt: { clip: 'Melee_1H_Attack_Chop', blend: 3, out: 8, k: [[0, 19], [6, 17], [11, 9], [18, 7], [28, 3]] },                                    // coupe montante : la hache remonte du sol
  dtilt: { clip: 'Melee_Unarmed_Attack_Kick', blend: 3, lunge: [[0, 0], [6, 12], [8.6, 14], [24, 0]], k: [[0, 4], [6, 11], [8.6, 14], [24, 26]] },
  dash: { clip: 'Melee_Blocking', loop: true, pitch: -0.3, k: [[0, 0], [38, 20]] },
  fsmash: { clip: 'Melee_Dualwield_Attack_Chop', s0: 14, lunge: [[0, 0], [10.5, -4], [14, 10], [17.8, 14], [50, 0]], k: [[0, 0], [10.5, 10], [14, 13], [17.8, 17.5], [31.1, 24], [50, 36]] },
  usmash: { clip: 'Melee_Dualwield_Attack_Slice', s0: 11, out: 12, k: [[0, 1], [11, 5.5], [16.8, 15], [26.6, 16], [48, 5]] },
  dsmash: { clip: 'Melee_2H_Attack_Spin', s0: 12, out: 20, k: [[0, 10], [12, 20.5], [15, 23.5], [21, 27.5], [24, 32], [56, 34]] },
  nair: { clip: 'Melee_2H_Attack_Spinning', loop: true, legs: 1, out: 10, k: [[0, 0], [5, 1], [24, 22], [38, 24]] },
  fair: { clip: 'Melee_1H_Attack_Jump_Chop', legs: 1, out: 10, k: [[0, 11], [7, 18], [9, 20.5], [13, 24], [22, 28], [36, 38]] },          // bond : la hache levée à deux mains retombe devant lui
  bair: { clip: 'Melee_Block_Attack', legs: 1, out: 10, yawk: [[0, 0], [6.2, 2.7], [14.7, 2.7], [28.2, 0], [34, 0]], k: [[0, 3], [6, 9], [8, 12], [12, 15], [20, 20], [34, 30]] },   // volte : coup de bouclier dans le dos
  uair: { clip: 'Melee_1H_Attack_Stab', legs: 1, out: 10, pitch: 1.15, k: [[0, 4], [6, 12], [8, 15], [11, 17], [20, 24], [32, 40]] },      // renversé en arrière, il plante la hache droit au-dessus
  dair: { clip: 'Melee_2H_Attack_Chop', legs: 1, ramp: 3, out: 12, pitch: -0.6, k: [[0, 12], [10, 21], [13, 27], [19, 28.5], [32, 32], [48, 40]] },
  nspecial: { clip: 'Throw', hide: [16, 37.2, ['handslot.r']], k: [[0, 4], [9.6, 16], [16, 24], [23.1, 30], [46, 41]] },
  grab: { clip: 'Melee_Unarmed_Attack_Punch_A', ramp: 3, blend: 4, k: [[0, 6], [7, 16], [10, 18], [35, 34]] },
  dashGrab: { clip: 'Melee_Unarmed_Attack_Punch_A', ramp: 3, blend: 4, k: [[0, 6], [10, 16], [14, 18], [43, 34]] },
  ledgeAtk: { clip: 'Melee_1H_Attack_Slice_Horizontal', k: [[0, 3], [22, 6.5], [26, 10], [54, 30]] },
  getupAtk: { clip: 'Melee_2H_Attack_Spin', k: [[0, 14], [18, 21.5], [23, 30], [46, 34]] },
};
SQU.custom = {
  // charge : il court, le haut du corps derrière son bouclier
  sspecial: (f, m, X) => ({ A: X.an('Running_A', f.x * f.facing / 150 * 24, { loop: true, pitch: X.mt < 8 ? -0.3 * X.mt / 8 : X.mt > 36 ? -0.3 * (1 - (X.mt - 36) / 22) : -0.3, arms: { clip: 'Melee_Blocking', f: 6 }, blend: 4 }), th: X.Y + 0.12 }),
  // toupie
  uspecial: (f, m, X) => { const s0 = m.parts[0].s, e1 = m.parts[m.parts.length - 1].e, k = clamp((X.mt - s0) / Math.max(1, e1 - s0), 0, 1);
    return { A: X.an('Melee_2H_Attack_Spinning', X.mt < s0 ? lerp(0, 4, X.mt / s0) : 6, { legs: X.mt >= s0 && !m.ground ? 1 : 0, blend: 4 }), th: X.Y + (X.mt < s0 ? 0 : TAU * 3 * k), snap: true }; },
  // tas d'os : il s'écroule, reste en vrac, puis se remonte d'un bond
  dspecial: (f, m, X) => { const t = X.mt;
    if (t < 31) return { A: X.an('Skeletons_Death', gorTime({ k: [[0, 0], [8, 20], [30, 34]] }, m, t), { floor: 0, blend: 2, ox: 56 * clamp(t / 8, 0, 1) }), key: 'pile' };   // l'animation tombe à la renverse : on la ramène sous lui
    return { A: X.an('Skeletons_Awaken_Floor', gorTime({ k: [[31, 22], [36, 32], [44, 44], [58, 68]] }, m, t), { blend: 3, ramp: 3 }), key: 'rise' }; },
};
NEC.moves = {
  jab: { clip: 'Melee_1H_Attack_Stab', blend: 3, out: 6, k: [[0, 5], [4, 12.5], [5.9, 14.5], [18, 24]] },
  ftilt: { clip: 'Melee_2H_Attack_Stab', blend: 3, out: 8, k: [[0, 0], [8, 5], [11, 13], [19.5, 22], [31, 36]] },                                // estoc de la hampe
  utilt: { clip: 'Melee_1H_Attack_Chop', blend: 3, out: 10, k: [[0, 19], [7, 17], [12, 9], [20, 7], [30, 3]] },                                   // la hampe remonte du sol jusqu'au-dessus de la tête
  dtilt: { clip: 'PickUp', blend: 3, out: 8, k: [[0, 3], [6, 12], [8.9, 16], [16.5, 22], [26, 36]] },
  dash: { clip: 'Melee_2H_Attack_Stab', k: [[0, 3], [9, 13], [18, 24], [40, 46]] },
  fsmash: { clip: 'Ranged_Magic_Shoot', s0: 17, k: [[0, 0], [13.6, 5], [17, 9], [20.9, 13], [36.5, 18], [54, 28]] },
  usmash: { clip: 'Ranged_Magic_Raise', s0: 12, out: 12, k: [[0, 2], [12, 17], [20, 28], [34, 44], [50, 60]] },
  dsmash: { clip: 'Ranged_Magic_Spellcasting_Long', s0: 12, out: 12, k: [[0, 0], [12, 14], [15.1, 22], [35, 40], [56, 70]] },
  nair: { clip: 'Ranged_Magic_Spellcasting_Long', legs: 1, spin: [4, 24, 2], out: 10, k: [[0, 12], [38, 58]] },                          // incantation : il tourne sur lui-même, les âmes autour de lui
  fair: { clip: 'Ranged_Magic_Shoot', legs: 1, out: 10, k: [[0, 1], [9, 9], [12, 12], [22, 18], [36, 28]] },
  bair: { clip: 'Melee_2H_Attack_Spin', legs: 1, out: 20, k: [[0, 21], [9, 27], [12, 33], [16, 34], [36, 35]] },
  uair: { clip: 'Ranged_Magic_Raise', legs: 1, out: 10, k: [[0, 6], [6, 16], [10.8, 22], [20.4, 40], [30, 60]] },
  dair: { clip: 'Melee_2H_Attack_Stab', legs: 1, ramp: 3, out: 12, pitch: -1.25, k: [[0, 3], [12, 13], [18, 16], [30, 24], [44, 40]] },
  nspecial: { clip: 'Ranged_Magic_Shoot', out: 8, k: [[0, 1], [14, 9], [20.9, 14], [40, 28]] },
  sspecial: { clip: 'Ranged_Magic_Spellcasting_Long', out: 10, k: [[0, 0], [16, 22], [29.1, 40], [46, 70]] },
  dspecial: { clip: 'Ranged_Magic_Raise', out: 10, k: [[0, 6], [12, 18], [21.2, 34], [36, 60]] },
  grab: { clip: 'Melee_Unarmed_Attack_Punch_A', ramp: 3, blend: 4, k: [[0, 6], [8, 16], [11, 18], [36, 34]] },
  dashGrab: { clip: 'Melee_Unarmed_Attack_Punch_A', ramp: 3, blend: 4, k: [[0, 6], [11, 16], [15, 18], [44, 34]] },
  ledgeAtk: { clip: 'Melee_2H_Attack_Stab', k: [[0, 3], [20, 10], [25, 14], [54, 46]] },
  getupAtk: { clip: 'Melee_2H_Attack_Spin', k: [[0, 14], [18, 21.5], [23, 30], [46, 60]] },
};
NEC.custom = {
  // lévitation : assis en tailleur, il monte en se balançant
  uspecial: (f, m, X) => ({ A: X.an('Sit_Floor_Idle', X.fr * 0.4, { loop: true, pitch: Math.sin(X.mt * 0.12) * 0.1, py: X.h * 0.3, blend: 6, oy: X.mt < 8 ? 0 : -6 }), key: 'levit' }),
};
ROG.k = 1.07;
ROG.moves = {
  jab: { clip: 'Melee_1H_Attack_Stab', blend: 2, out: 5, k: [[0, 9], [2, 12.5], [3.9, 14.5], [15, 22]] },
  jab2: { clip: 'Melee_1H_Attack_Slice_Horizontal', blend: 2, out: 6, k: [[0, 5], [2, 7.5], [4, 10], [17, 18]] },
  jab3: { clip: 'Melee_Dualwield_Attack_Stab', blend: 3, out: 8, lunge: [[0, 0], [4, 8], [7, 10], [30, 0]], k: [[0, 6], [4, 11], [6.9, 14], [16, 20], [30, 40]] },
  ftilt: { clip: 'Melee_1H_Attack_Slice_Diagonal', blend: 3, out: 8, k: [[0, 5], [5, 10.5], [8.5, 13], [16, 17], [26, 22]] },
  utilt: { clip: 'Melee_1H_Attack_Chop', blend: 3, out: 8, k: [[0, 19], [4, 17], [10, 9], [16, 7], [24, 3]] },                                   // coupe montante d'une seule dague
  dtilt: { clip: 'PickUp', blend: 3, out: 6, k: [[0, 5], [4, 12], [6.5, 16], [12, 22], [18, 32]] },
  dash: { clip: 'Melee_2H_Attack_Stab', blend: 3, out: 8, pitch: -0.22, k: [[0, 6], [5, 13], [12, 16], [22, 24], [34, 44]] },
  fsmash: { clip: 'Melee_Dualwield_Attack_Chop', s0: 12, out: 10, lunge: [[0, 0], [9, -3], [12, 8], [15.5, 12], [44, 0]], k: [[0, 2], [9, 10], [12, 13], [15.5, 17.5], [26, 28], [44, 38]] },
  usmash: { clip: 'Melee_Dualwield_Attack_Slice', s0: 7, out: 12, rise: [[0, 0], [13, 3], [19, -16], [32, 0], [50, 0]], k: [[0, 1], [7, 5.5], [13, 15], [24, 16], [44, 5]] },
  dsmash: { clip: 'Melee_Dualwield_Attack_Slice', s0: 6, out: 10, k: [[0, 14], [6, 18.5], [8.5, 22], [10, 24], [12.5, 27], [24, 31], [44, 36]] },
  fair: { clip: 'Melee_Dualwield_Attack_Chop', legs: 1, out: 8, k: [[0, 5], [5, 11.5], [6, 13], [9, 17.5], [18, 26], [34, 36]] },         // les deux dagues s'abattent ensemble
  bair: { clip: 'Melee_1H_Attack_Slice_Horizontal', legs: 1, out: 10, yawk: [[0, 0], [3.5, 2.7], [9, 2.7], [24, 0], [32, 0]], k: [[0, 4], [4, 7], [6.5, 10], [14, 16], [32, 30]] },
  uair: { clip: 'Melee_Dualwield_Attack_Slice', legs: 1, out: 8, k: [[0, 3], [4, 6], [8.5, 14.5], [16, 16], [30, 6]] },
  dair: { clip: 'Melee_Dualwield_Attack_Slice', legs: 1, out: 10, pitch: -Math.PI, spin: [4, 24, 3], k: [[0, 5], [5, 11], [21, 13], [30, 14], [42, 8]] },   // tête en bas, dagues tendues vers le sol, elle tourne sur elle-même
  nspecial: { clip: 'Throw', out: 6, k: [[0, 10], [6, 17], [10, 24], [16, 30], [30, 41]] },
  dspecial: { clip: 'PickUp', blend: 3, out: 8, k: [[0, 3], [8, 12], [12, 16], [22, 24], [36, 36]] },
  dspecialAir: { clip: 'Melee_2H_Attack_Stab', legs: 1, ramp: 3, pitch: -0.75, k: [[0, 5], [8, 14], [60, 16]] },
  grab: { clip: 'Melee_Unarmed_Attack_Punch_A', ramp: 3, blend: 4, k: [[0, 6], [6, 16], [9, 18], [34, 34]] },
  dashGrab: { clip: 'Melee_Unarmed_Attack_Punch_A', ramp: 3, blend: 4, k: [[0, 6], [9, 16], [13, 18], [42, 34]] },
  ledgeAtk: { clip: 'Melee_1H_Attack_Slice_Horizontal', k: [[0, 3], [22, 6.5], [26, 10], [54, 30]] },
  getupAtk: { clip: 'Melee_2H_Attack_Spin', k: [[0, 14], [18, 21.5], [23, 30], [46, 34]] },
};
ROG.custom = {
  // aérienne neutre : roue de lames — corps tendu, dagues écartées, elle fait deux tours complets
  nair: (f, m, X) => {
    if (X.mt > m.total - 8) return { A: Object.assign(X.fall(), { blend: 8 }), key: 'outnair' };
    return { A: X.an('Melee_Dualwield_Attack_Slice', 15, { pitch: -easeIO(clamp((X.mt - 1) / 26, 0, 1)) * TAU * 2, py: X.h * 0.5, legs: 1, blend: 3 }), key: 'roue' };
  },
  // pas de l'ombre : elle se ramasse et disparaît ; ressortie retournée, elle poignarde
  sspecial: (f, m, X) => { const t = X.mt;
    if (t < 16) return { A: X.an('Dodge_Forward', lerp(0, 8, t / 16), { blend: 3, pitch: -0.3 * clamp(t / 6, 0, 1) }), key: 'shadeIn' };
    return { A: X.an('Melee_1H_Attack_Stab', gorTime({ k: [[0, 8], [16, 8], [21, 12.5], [24.5, 14.5], [36, 22], [46, 24]] }, m, t), { blend: 2, legs: X.air ? 1 : 0 }), snap: true, key: 'shadeOut' }; },
  // vrille : détente, deux tours groupée, puis elle se déplie
  uspecial: (f, m, X) => { const t = X.mt;
    if (t < 8) return { A: X.an('Jump_Start', lerp(0, 10, t / 8), { blend: 3 }) };
    if (t < 22) return { A: X.an('Jump_Land', 6, { hy: 0.42, pitch: -TAU * 2 * (t - 8) / 14 * (f.aimX * f.facing < -0.3 ? -1 : 1), py: X.h * 0.42, blend: 3 }), key: 'vrille' };
    return { A: X.fall(), key: 'vrilleOut' }; },
};
// la dague lancée n'est plus dans sa main tant qu'elle vole
ROG.tweak = (f, A) => { if (f.heldP && f.heldP.life > 0 && !(f.state === 'attack' && f.move && f.move.name === 'nspecial' && f.mt < 10)) A.hide = (A.hide || []).concat(['handslot.r']); };
IMP.moves = {
  jab: { clip: 'Sword_Regular_A', blend: 2, out: 5, k: [[0, 3], [3, 6.3], [5, 8], [16, 13]] },
  jab2: { clip: 'Sword_Regular_B', blend: 2, out: 5, k: [[0, 2], [4, 6.4], [6, 8], [18, 12]] },
  jab3: { clip: 'Sword_Regular_C', blend: 3, out: 10, k: [[0, 2], [6, 5], [9, 6.5], [16, 9], [30, 14]] },
  ftilt: { clip: 'Sword_Regular_C', blend: 3, out: 8, lunge: [[0, 0], [7, 8], [10, 12], [28, 0]], k: [[0, 16], [7, 19], [10, 21.5], [18, 26], [28, 34]] },
  utilt: { clip: 'Sword_Regular_A', blend: 3, out: 8, k: [[0, 4], [5, 7], [9, 9.5], [16, 12], [26, 13]] },
  dtilt: { clip: 'Slide_Start', blend: 3, ramp: 3, out: 8, floor: 0, k: [[0, 2], [5, 8], [8, 12], [16, 14], [24, 14]] },
  dash: { clip: 'Sword_Dash', ramp: 3, out: 10, k: [[0, 4], [7, 9], [9, 10], [13, 10.4], [20, 13], [36, 24]] },
  fsmash: { clip: 'Sword_Heavy_Combo', ramp: 3, s0: 13, out: 12, lunge: [[0, 0], [13, -4], [16, 12], [46, 0]], k: [[0, 44], [9, 50], [13, 52.5], [16, 55], [26, 57], [46, 58]] },
  usmash: { clip: 'Sword_Heavy_Combo', ramp: 3, s0: 10, out: 16, k: [[0, 63], [10, 70], [15, 78], [44, 79]] },
  dsmash: { clip: 'Sword_Heavy_Combo', ramp: 3, s0: 10, out: 10, k: [[0, 70], [8, 75.5], [10, 77], [14, 81], [30, 96], [48, 108]] },
  fair: { clip: 'Sword_Regular_B', legs: 1, out: 8, k: [[0, 2], [6, 6.4], [9, 8.2], [18, 12], [28, 13]] },
  bair: { clip: 'Melee_Hook', legs: 1, ramp: 3, out: 10, yawk: [[0, 0], [6, 2.7], [14, 2.7], [26, 0], [30, 0]], k: [[0, 2], [7, 7], [10, 9], [20, 12], [30, 14]] },
  uair: { clip: 'Sword_Regular_A', legs: 1, out: 8, k: [[0, 4], [5, 7], [9, 9.5], [16, 12], [26, 13]] },
  dair: { clip: 'Sword_Heavy_Combo', legs: 1, ramp: 3, out: 10, k: [[0, 70], [9, 75.5], [11, 77], [15, 81], [28, 96], [40, 104]] },
  grab: { clip: 'Melee_Hook', ramp: 3, blend: 4, out: 10, k: [[0, 2], [6, 6], [9, 9], [34, 14]] },
  dashGrab: { clip: 'Melee_Hook', ramp: 3, blend: 4, out: 10, k: [[0, 2], [9, 6], [13, 9], [42, 14]] },
  ledgeAtk: { clip: 'Sword_Regular_C', k: [[0, 0], [20, 5], [24, 7], [26, 10], [54, 16]] },
  getupAtk: { clip: 'Sword_Regular_B', k: [[0, 0], [18, 5], [23, 12], [46, 16]] },
};
IMP.custom = {
  // roulade en l'air : groupé, un tour et demi
  nair: (f, m, X) => ({ A: X.an('NinjaJump_Idle_Loop', 0, { pitch: -easeIO(clamp(X.mt / 24, 0, 1)) * TAU * 1.5, py: X.h * 0.45, blend: 3 }) }),
  // glissade : il se jette au sol, glisse, se relève en courant
  sspecial: (f, m, X) => { const t = X.mt;
    if (t < 8) return { A: X.an('Slide_Start', lerp(2, 14, t / 8), { ramp: 3, floor: 0, blend: 3 }) };
    if (t < 30) return { A: X.an('Slide_Loop', X.fr * 0.5, { loop: true, floor: 0, blend: 3 }), key: 'slide' };
    return { A: X.an('Slide_Exit', lerp(0, 12, (t - 30) / 16), { ramp: 3, floor: 0, blend: 3 }), key: 'slideout' }; },
  // bond du diable : détente, groupé, puis la massue part vers le haut
  uspecial: (f, m, X) => { const t = X.mt;
    if (t < 14) return { A: X.an('NinjaJump_Start', lerp(0, 12, t / 14), { ramp: 3, blend: 3 }) };
    if (t < 30) return { A: X.an('Sword_Regular_A', gorTime({ k: [[14, 5], [16, 7], [22, 9.5], [30, 12]] }, m, t), { legs: 1, blend: 3 }), key: 'bondHit' };
    return { A: X.fall(), key: 'bondOut' }; },
  // gueule : il se cabre, la tête enfle et la mâchoire s'ouvre en grand, puis tout le buste plonge en avant, museau relevé
  nspecial: (f, m, X) => { const t = X.mt, k = easeOutQ(clamp((t - 10) / 4, 0, 1)), out = 1 - easeIO(clamp((t - 22) / 14, 0, 1));
    return { A: X.an('Zombie_Scratch', gorTime({ k: [[0, 7], [10, 12.5], [22, 11.5], [40, 4], [52, 0]] }, m, t), { blend: 3, pitch: lerp(IMP.back * easeIO(clamp(t / 9, 0, 1)), IMP.dive, k) * out, py: 0, floor: 0, turn: IMP.lift(0.55 * k * out) }) }; },
  // diablerie : il se ramasse et disparaît ; il resurgit massue levée et l'abat
  dspecial: (f, m, X) => { const t = X.mt;
    if (t < 18) return { A: X.an('NinjaJump_Start', lerp(0, 9, clamp(t / 10, 0, 1)), { ramp: 3, blend: 3 }) };
    return { A: X.an('Sword_Heavy_Combo', gorTime({ k: [[18, 71], [27, 75.5], [28, 76], [31, 80], [34, 82], [46, 96], [58, 108]] }, m, t), { ramp: 3, blend: 2 }), key: 'diab' }; },
  // gueule pleine : il se redresse, mâche en se dandinant, se cabre puis recrache d'un coup de tête
  throwcmd: (f, X) => { const t = X.t, cw = f.cmd && f.cmd.chew, ev = cw ? cw.every : 11, rel = cw ? 12 + cw.n * ev : 12, Z = 'Zombie_Scratch', py = 0;
    if (t < 8) { const k = 1 - easeIO(t / 8); return X.an(Z, lerp(10, 12.5, k), { blend: 2, floor: 0, pitch: IMP.dive * k, py, turn: IMP.lift(0.55 * k) }); }
    if (t < rel - 6) return X.an(Z, 10 + 1.3 * Math.sin((t - 12) / ev * TAU), { blend: 3, pitch: 0.05 * Math.sin((t - 12) / ev * TAU), py });
    if (t < rel - 1) { const k = easeIO((t - rel + 6) / 5); return X.an(Z, lerp(10, 13, k), { blend: 2, pitch: IMP.back * 1.2 * k, py }); }
    const k = easeOutQ(clamp((t - rel + 1) / 4, 0, 1)), out = 1 - easeIO(clamp((t - rel - 5) / 14, 0, 1));
    return X.an(Z, lerp(13, 4, 1 - out), { blend: 2, floor: 0, pitch: lerp(IMP.back * 1.2, IMP.dive, k) * out, py, turn: IMP.lift(0.55 * k * out) }); },
};
IMP.back = 0.2; IMP.dive = -0.5; IMP.lift = k => [['neck_01', [1, 0, 0], -0.36 * k], ['Head', [1, 0, 0], -0.9 * k]];
// ---------- La gueule de Zig ----------
// Sa tête est un seul os. Au premier dessin, le menton, la lèvre du bas et les dents du bas passent sur un os libre du bout
// d'un doigt : cet os suit la tête et pivote autour de la charnière de la mâchoire. La tête elle-même enfle pendant la morsure.
IMP.jawBone = 'index_04_leaf_l'; IMP.hinge = [0, 1.452, 0.055];
function impJaw(m) {
  if (m.jawOk) return; m.jawOk = true;
  const H = m.id.Head, B = m.id[IMP.jawBone], bs = atob(MODELS.imp.idx), u8 = new Uint8Array(bs.length); for (let i = 0; i < bs.length; i++) u8[i] = bs.charCodeAt(i);
  const idx = new Uint16Array(u8.buffer), par = new Int32Array(m.nv), seen = new Map();
  for (let i = 0; i < m.nv; i++) { const k = Math.round(m.pos[i * 3] * 5000) + ',' + Math.round(m.pos[i * 3 + 1] * 5000) + ',' + Math.round(m.pos[i * 3 + 2] * 5000); if (!seen.has(k)) seen.set(k, i); par[i] = seen.get(k); }
  const find = i => { while (par[i] !== i) { par[i] = par[par[i]]; i = par[i]; } return i; };
  for (let t = 0; t < idx.length; t += 3) { const a = find(idx[t]); par[find(idx[t + 1])] = a; par[find(idx[t + 2])] = a; }
  const cnt = new Map(), low = new Map();                                    // morceaux du maillage : la peau d'un seul tenant, chaque dent à part
  for (let i = 0; i < m.nv; i++) { const r = find(i); cnt.set(r, (cnt.get(r) || 0) + 1); low.set(r, Math.min(low.has(r) ? low.get(r) : 9, m.pos[i * 3 + 1])); }
  for (let i = 0; i < m.nv; i++) {
    let k = -1, e = -1; for (let q = 0; q < 4; q++) { if (m.jn[i * 4 + q] === H && m.wt[i * 4 + q] > 0) k = q; else if (m.wt[i * 4 + q] === 0) e = q; }
    if (k < 0 || e < 0) continue;
    const r = find(i), y = m.pos[i * 3 + 1], z = m.pos[i * 3 + 2]; let w = 0;
    if (cnt.get(r) > 500) { if (y < 1.428) { const u = clamp((z - 0.05) / 0.08, 0, 1); w = u * u * (3 - 2 * u); } }
    else if (cnt.get(r) < 60 && y < 1.45 && z > 0.14 && low.get(r) < 1.405) w = 1;
    if (w > 0) { const wh = m.wt[i * 4 + k]; m.jn[i * 4 + e] = B; m.wt[i * 4 + e] = wh * w; m.wt[i * 4 + k] = wh * (1 - w); }
  }
  const ib = m.an.ibm; for (let q = 0; q < 12; q++) ib[B * 12 + q] = q % 5 === 0 ? 1 : 0;   // os libre : aucun sommet d'un autre modèle ne s'en sert
}
IMP.tweak = (f, A, S) => {                        // taille de la tête, ouverture de la mâchoire, joues gonflées
  let hs = 1, jaw = 0, puff = 0;
  if (S === 'attack' && f.move && f.move.name === 'nspecial') { const t = f.mt;
    hs = 1 + 1.5 * (t < 18 ? easeOutQ(clamp(t / 9, 0, 1)) : 1 - easeIO(clamp((t - 18) / 16, 0, 1)));
    jaw = 1.05 * easeOutQ(clamp((t - 1) / 8, 0, 1)) * (1 - clamp((t - 14) / 3, 0, 1));
  } else if (S === 'throw' && f.throwDir === 'cmd' && f.cmd && f.cmd.chew) { const t = f.t, cw = f.cmd.chew, rel = 12 + cw.n * cw.every;
    if (t < rel - 2) { const u = ((t - 12 + cw.every * 8) % cw.every) / cw.every;
      hs = 2.5 + 0.25 * clamp(t / 8, 0, 1); jaw = t < 12 ? 0.9 * (1 - clamp(t / 5, 0, 1)) : 0.34 * Math.sin(u * Math.PI); puff = (0.16 + 0.06 * Math.sin(u * TAU)) * clamp(t / 8, 0, 1); }
    else { const k = t - rel; hs = 2.75 - 1.75 * easeIO(clamp((k - 5) / 14, 0, 1)); jaw = 1.15 * clamp((k + 2) / 3, 0, 1) * (1 - easeIO(clamp((k - 6) / 9, 0, 1))); puff = k < 0 ? 0.24 : 0; }
  }
  A.hs = hs; A.jaw = jaw; A.puff = puff;
};
IMP.cs = 1.26;                                    // sa massue, grossie autour de la poigne (même procédé que le gourdin de Groïk)
IMP.fix = W => {
  const m = G3M.imp, A = IMP.A; if (!m || !m.an) return; impJaw(m); pugClub(m);
  { const a = m.id.hand_r * 12, b = m.id[IMP.clubBone] * 12, s = IMP.cs; for (let r = 0; r < 3; r++) { W[b + r * 4] = W[a + r * 4] * s; W[b + r * 4 + 1] = W[a + r * 4 + 1] * s; W[b + r * 4 + 2] = W[a + r * 4 + 2] * s; W[b + r * 4 + 3] = W[a + r * 4 + 3]; } }
  const a = m.id.Head * 12, b = m.id[IMP.jawBone] * 12, s = (A && A.hs) || 1, ja = (A && A.jaw) || 0, px = (A && A.puff) || 0, ib = m.an.ibm, h = IMP.hinge;
  if (s !== 1 || px) for (let r = 0; r < 3; r++) { W[a + r * 4] *= s * (1 + px); W[a + r * 4 + 1] *= s * (1 - px * 0.3); W[a + r * 4 + 2] *= s * (1 + px * 0.4); }
  // mâchoire = tête · (repos inverse de la tête) · rotation autour de la charnière
  const c = Math.cos(ja), sn = Math.sin(ja), R = [1, 0, 0, 0, c, -sn, 0, sn, c], T = [h[0] - h[0], h[1] - (c * h[1] - sn * h[2]), h[2] - (sn * h[1] + c * h[2])], P = new Array(12);
  for (let r = 0; r < 3; r++) { const i0 = ib[a + r * 4], i1 = ib[a + r * 4 + 1], i2 = ib[a + r * 4 + 2];
    for (let q = 0; q < 3; q++) P[r * 4 + q] = i0 * R[q] + i1 * R[3 + q] + i2 * R[6 + q];
    P[r * 4 + 3] = i0 * T[0] + i1 * T[1] + i2 * T[2] + ib[a + r * 4 + 3]; }
  for (let r = 0; r < 3; r++) { const w0 = W[a + r * 4], w1 = W[a + r * 4 + 1], w2 = W[a + r * 4 + 2];
    for (let q = 0; q < 3; q++) W[b + r * 4 + q] = w0 * P[q] + w1 * P[4 + q] + w2 * P[8 + q];
    W[b + r * 4 + 3] = w0 * P[3] + w1 * P[7] + w2 * P[11] + W[a + r * 4 + 3]; }
};
PUG.moves = {
  jab: { clip: 'Sword_Regular_B', blend: 3, out: 6, k: [[0, 3], [4, 7.5], [6, 9], [18, 14]] },
  jab2: { clip: 'Melee_Hook', ramp: 3, blend: 3, out: 10, k: [[0, 2], [5, 7], [8, 8.6], [18, 12], [28, 14]] },
  ftilt: { clip: 'Sword_Regular_B', blend: 3, out: 10, lunge: [[0, 0], [8, 12], [11, 14], [32, 0]], k: [[0, 1], [8, 6.4], [11, 8.2], [20, 12], [32, 14]] },
  utilt: { clip: 'TreeChopping_Loop', blend: 3, out: 10, k: [[0, 5], [7, 9], [11, 18], [20, 22], [30, 24]] },
  dtilt: { clip: 'Farm_Harvest', blend: 3, out: 8, k: [[0, 6], [7, 15], [10, 20], [18, 30], [28, 40]] },
  dash: { clip: 'Shield_Dash', ramp: 3, out: 8, k: [[0, 0], [8, 3], [16, 12], [28, 20], [40, 30]] },
  fsmash: { clip: 'Sword_Heavy_Combo', ramp: 3, s0: 15, out: 10, lunge: [[0, 0], [15, -4], [18, 8], [52, 0]], k: [[0, 66], [11, 74], [15, 76.5], [18, 81], [34, 96], [52, 106]] },
  usmash: { clip: 'Sword_Regular_A', s0: 12, out: 12, k: [[0, 3], [10, 6], [12, 7], [16, 9.3], [30, 12], [48, 13]] },
  dsmash: { clip: 'Sword_Heavy_Combo', ramp: 3, s0: 13, out: 10, k: [[0, 0], [10, 5], [13, 8], [17, 20], [30, 28], [54, 36]] },
  nair: { clip: 'Shield_Dash', ramp: 3, out: 10, pitch: 0.35, k: [[0, 0], [5, 4], [24, 10], [34, 16]] },
  fair: { clip: 'TreeChopping_Loop', loop: true, legs: 1, out: 10, k: [[0, 18], [8, 22], [10, 24], [13, 34], [36, 36]] },
  bair: { clip: 'Melee_Hook', legs: 1, ramp: 3, out: 10, yawk: [[0, 0], [7, 2.7], [15, 2.7], [28, 0], [34, 0]], k: [[0, 2], [8, 7], [11, 8.6], [22, 12], [34, 14]] },
  uair: { clip: 'Sword_Regular_A', legs: 1, out: 8, k: [[0, 4], [6, 7], [10, 9.4], [18, 12], [30, 13]] },
  dair: { clip: 'Slide_Loop', loop: true, out: 8, k: [[0, 0], [44, 20]] },
  nspecial: { clip: 'OverhandThrow', ramp: 3, out: 8, k: [[0, 2], [14, 7], [20, 12], [30, 22], [50, 38]] },
  sspecial: { clip: 'OverhandThrow', ramp: 3, out: 8, k: [[0, 2], [12, 7], [18, 12], [28, 22], [46, 38]] },                         // bourbier : la motte lancée par-dessus l'épaule
  dspecialAir: { clip: 'Slide_Loop', loop: true, pitch: 0.3, k: [[0, 0], [60, 30]] },
  grab: { clip: 'Melee_Hook', ramp: 3, blend: 4, out: 10, k: [[0, 2], [7, 6], [10, 9], [35, 14]] },
  dashGrab: { clip: 'Melee_Hook', ramp: 3, blend: 4, out: 10, k: [[0, 2], [10, 6], [14, 9], [43, 14]] },
  ledgeAtk: { clip: 'Sword_Regular_B', k: [[0, 0], [20, 5], [26, 12], [54, 16]] },
  getupAtk: { clip: 'Sword_Regular_B', k: [[0, 0], [18, 5], [23, 12], [46, 16]] },
};
// Le gourdin de Groïk fait partie de son maillage, lié à la main droite. Au premier dessin, ses sommets (ceux que la main
// gauche n'a pas en miroir) passent sur un os libre du bout de l'index : cet os recopie la main, grossi autour de la poigne.
PUG.clubBone = IMP.clubBone = 'index_04_leaf_r';
function pugClub(m) {
  if (m.club) return; m.club = true;
  const H = m.id.hand_r, HL = m.id.hand_l, B = m.id[PUG.clubBone], left = [];
  for (let i = 0; i < m.nv; i++) if (m.jn[i * 4] === HL || m.jn[i * 4 + 1] === HL) left.push(i);
  for (let i = 0; i < m.nv; i++) {
    let w = 0; for (let k = 0; k < 4; k++) if (m.jn[i * 4 + k] === H) w += m.wt[i * 4 + k];
    if (w < 0.9) continue;
    const x = -m.pos[i * 3], y = m.pos[i * 3 + 1], z = m.pos[i * 3 + 2]; let near = false;
    for (const j of left) if (Math.abs(m.pos[j * 3] - x) + Math.abs(m.pos[j * 3 + 1] - y) + Math.abs(m.pos[j * 3 + 2] - z) < 0.02) { near = true; break; }
    if (!near) { m.jn[i * 4] = B; m.jn[i * 4 + 1] = m.jn[i * 4 + 2] = m.jn[i * 4 + 3] = 0; m.wt[i * 4] = 1; m.wt[i * 4 + 1] = m.wt[i * 4 + 2] = m.wt[i * 4 + 3] = 0; }
  }
  const ib = m.an.ibm; for (let e = 0; e < 12; e++) ib[B * 12 + e] = ib[H * 12 + e];
}
PUG.cs = 1;
PUG.tweak = f => {                                // taille du gourdin : elle enfle au départ du coup, dégonfle à la fin
  const mv = f.state === 'attack' && f.move, c = mv && mv.club ? mv.club : 1;
  PUG.cs = c > 1 ? 1 + (c - 1) * easeOutQ(clamp(Math.min((f.mt + (f.charge || 0) * 0.2) / 5, (mv.total - f.mt) / 7), 0, 1)) : 1;
};
PUG.fix = W => {
  const m = G3M.puglin; if (!m || !m.an) return; pugClub(m);
  const a = m.id.hand_r * 12, b = m.id[PUG.clubBone] * 12, s = PUG.cs;
  for (let r = 0; r < 3; r++) { W[b + r * 4] = W[a + r * 4] * s; W[b + r * 4 + 1] = W[a + r * 4 + 1] * s; W[b + r * 4 + 2] = W[a + r * 4 + 2] * s; W[b + r * 4 + 3] = W[a + r * 4 + 3]; }
};
PUG.custom = {
  // moulinet : il tourne sur lui-même, le gourdin tendu à bout de bras
  nair: (f, m, X) => ({ A: X.an('Sword_Regular_B', 9.5, { legs: 1, blend: 3 }), th: X.Y + TAU * 2 * easeOutQ(clamp((X.mt - 3) / 22, 0, 1)), snap: true, key: 'moulinet' }),
  // plongeon : plié en deux, le gourdin planté vers le bas
  dair: (f, m, X) => ({ A: X.an('Sword_Heavy_Combo', gorTime({ k: [[0, 70], [8, 76], [11, 84], [26, 90], [44, 104]] }, m, X.mt), { legs: 1, blend: 3 }), key: 'plonge' }),
  // bond : détente puis gourdin dressé à deux mains
  uspecial: (f, m, X) => { const t = X.mt;
    if (t < 10) return { A: X.an('NinjaJump_Start', lerp(0, 8, t / 10), { ramp: 3, blend: 3 }) };
    return { A: X.an('TreeChopping_Loop', gorTime({ k: [[10, 12], [16, 21], [30, 24], [56, 25]] }, m, t), { legs: 1, blend: 4 }), th: X.Y + TAU * clamp((t - 10) / 20, 0, 1), snap: true, key: 'bondHit' }; },
  // terrier : il plonge dans le sol ; caché, puis rejaillit
  dspecial: (f, m, X) => { const t = X.mt;
    if (t < 56) return { A: X.an('Farm_Harvest', gorTime({ k: [[0, 6], [10, 26], [14, 30]] }, m, Math.min(t, 14)), { blend: 3, oy: t < 14 ? t * 3 : 60 }), key: 'dig' };
    return { A: X.an('NinjaJump_Start', gorTime({ k: [[56, 2], [62, 8], [84, 12]] }, m, t), { ramp: 3, blend: 2, oy: t < 62 ? (62 - t) * 5 - (t - 56) * 6 : -36 * Math.sin(clamp((84 - t) / 22, 0, 1) * Math.PI / 2) }), key: 'pop' }; },
};
MIN.k = 1.0;
MIN.moves = {
  jab: { clip: 'Melee_Unarmed_Attack_Punch_A', ramp: 3, blend: 2, out: 5, k: [[0, 8], [3, 16], [5, 18], [16, 30]] },
  jab2: { clip: 'Melee_Block_Attack', blend: 2, out: 8, k: [[0, 6], [4, 12], [6, 14.5], [14, 18], [26, 32]] },
  ftilt: { clip: 'Ranged_Magic_Shoot', blend: 3, out: 8, k: [[0, 1], [7, 9], [9, 12], [18, 18], [28, 28]] },
  utilt: { clip: 'Melee_1H_Attack_Chop', blend: 3, out: 8, k: [[0, 19], [5, 17], [10, 9], [18, 7], [26, 3]] },                                    // un revers de main qui remonte au-dessus d'elle
  dtilt: { clip: 'Melee_Unarmed_Attack_Kick', blend: 3, lunge: [[0, 0], [5, 10], [7, 12], [20, 0]], k: [[0, 4], [5, 11], [7, 14], [20, 26]] },
  dash: { clip: 'Melee_Blocking', loop: true, pitch: -0.3, k: [[0, 0], [36, 20]] },
  fsmash: { clip: 'Melee_2H_Attack_Slice', s0: 15, out: 10, k: [[0, 1], [11, 9], [15, 11.5], [18, 15], [28, 20], [50, 33]] },
  usmash: { clip: 'Ranged_Magic_Raise', s0: 10, out: 12, k: [[0, 2], [10, 17], [16, 26], [30, 44], [46, 60]] },
  dsmash: { clip: 'Ranged_Magic_Spellcasting_Long', s0: 9, out: 12, k: [[0, 0], [9, 14], [12, 22], [30, 40], [44, 70]] },
  nair: { clip: 'Sit_Floor_Idle', hy: 0.42, spin: [3, 24, 2], out: 10, k: [[0, 0], [38, 30]] },                                          // assise en tailleur, elle lévite et tourne
  fair: { clip: 'Jump_Idle', loop: true, arms: 'Melee_Unarmed_Attack_Punch_A', ka: [[0, 6], [6, 17], [8, 13], [10, 17], [12, 13], [14, 17], [16, 13], [18, 17], [21, 11], [23, 18], [30, 22], [44, 34]], out: 10, k: [[0, 4], [44, 20]] },   // rafale de paumes : quatre poussées, puis une grande
  bair: { clip: 'Melee_Unarmed_Attack_Kick', out: 8, yawk: [[0, 0], [6, 2.7], [13, 2.7], [26, 0], [34, 0]], k: [[0, 4], [7, 11], [10, 14], [34, 26]] },
  uair: { clip: 'Cheering', legs: 1, out: 10, k: [[0, 6], [5, 14], [24, 34], [38, 46]] },                                                 // les deux bras levés, elle agite les esprits
  dair: { clip: 'Jump_Start', out: 10, k: [[0, 2], [8, 5], [11, 13], [14, 18], [42, 18]] },                                               // genoux repliés, puis elle tend les deux pieds
  sspecial: { clip: 'Ranged_Magic_Shoot', out: 8, k: [[0, 1], [12, 9], [16, 13], [30, 20], [50, 28]] },
  uspecial: { clip: 'Ranged_Magic_Raise', legs: 1, out: 8, k: [[0, 4], [12, 22], [40, 60]] },
  dspecial: { clip: 'Ranged_Magic_Shoot', out: 10, k: [[0, 1], [14, 9], [18, 12], [26, 13], [40, 18], [58, 28]] },
  grab: { clip: 'Melee_Unarmed_Attack_Punch_A', ramp: 3, blend: 4, k: [[0, 6], [7, 16], [10, 18], [35, 34]] },
  dashGrab: { clip: 'Melee_Unarmed_Attack_Punch_A', ramp: 3, blend: 4, k: [[0, 6], [10, 16], [14, 18], [43, 34]] },
  ledgeAtk: { clip: 'Ranged_Magic_Shoot', k: [[0, 1], [20, 9], [25, 13], [54, 28]] },
  getupAtk: { clip: 'Melee_2H_Attack_Spin', k: [[0, 14], [18, 21.5], [23, 30], [46, 60]] },
};
MIN.custom = {
  // éclat : elle l'invoque puis le guide, les mains agitées, tant que spécial est tenu
  nspecial: (f, m, X) => (X.mt < 16 ? { A: X.an('Ranged_Magic_Spellcasting_Long', lerp(0, 20, X.mt / 16), { blend: 3 }) } : { A: X.an('Ranged_Magic_Spellcasting_Long', 20 + (X.fr * 0.6) % 36, { blend: 4 }), key: 'guide' }),
  // comète rattrapée : roulée en boule, elle file
  rocket: (f, m, X) => ({ A: X.an('Jump_Land', 6, { hy: 0.42, pitch: -X.mt * 0.55 * (f.aimX * f.facing < -0.3 ? -1 : 1), py: X.h * 0.42, blend: 3 }), key: 'boule' }),
};
// ---------- Sylve, Brom, Mirel ----------
// Tir à l'arc : l'arc se bande jusqu'à l'image du tir, puis la corde se détend. `o` : pose (tangage, jambes…), `th` : lacet, `at` : image du tir.
function bowShot(draw, rel, o) {
  o = o || {};
  return (f, m, X) => {
    const s = o.at || (m.parts.length ? m.parts[0].s : m.proj.at), q = Object.assign({ blend: 3 }, typeof o.A === 'function' ? o.A(f, X) : o.A), r = { key: 'arc' };
    if (X.mt > m.total - 8) { r.A = Object.assign(X.air ? X.fall() : X.idle(), { blend: 8 }); r.key = 'out'; return r; }
    r.A = X.mt < s ? X.an(draw, lerp(3, 30, clamp(X.mt / Math.max(1, s - 1), 0, 1)), q) : X.an(rel, lerp(7, 34, clamp((X.mt - s) / Math.max(1, m.total - 8 - s), 0, 1)), q);
    if (o.th !== undefined) r.th = X.Y + o.th * clamp(Math.min(X.mt / 5, (m.total - 6 - X.mt) / 8), 0, 1);
    return r;
  };
}
RNG.k = 1.06;
RNG.moves = {
  jab: { clip: 'Melee_1H_Attack_Slice_Diagonal', blend: 2, out: 5, k: [[0, 6], [4, 11], [6, 15], [16, 26]] },
  jab2: { clip: 'Melee_Unarmed_Attack_Kick', blend: 2, out: 7, k: [[0, 4], [5, 11], [8, 14], [23, 26]] },
  ftilt: { clip: 'Melee_1H_Attack_Stab', blend: 3, out: 7, k: [[0, 4], [7, 12], [10, 17], [17, 24], [27, 40]] },
  utilt: { clip: 'Melee_Dualwield_Attack_Slice', out: 7, k: [[0, 2], [6, 7], [11, 14], [25, 30]] },
  dtilt: { clip: 'Melee_1H_Attack_Chop', pitch: -0.45, blend: 3, out: 6, k: [[0, 4], [5, 10], [8, 16], [19, 28]] },
  dsmash: { clip: 'Melee_2H_Attack_Spin', s0: 8, out: 9, k: [[0, 12], [8, 21], [17, 32], [28, 46], [43, 66]] },
  nair: { clip: 'Melee_Unarmed_Attack_Kick', spin: [3, 23, 2], out: 8, k: [[0, 6], [4, 12.5], [24, 13.5], [35, 26]] },                 // hélice : la jambe tendue, elle tourne
  fair: { clip: 'Melee_Dualwield_Attack_Stab', legs: 1, pitch: -0.3, out: 8, k: [[0, 5], [6, 12], [10, 17], [18, 24], [29, 40]] },
  grab: { clip: 'Melee_Unarmed_Attack_Punch_A', ramp: 3, blend: 4, k: [[0, 6], [7, 16], [10, 18], [35, 34]] },
  dashGrab: { clip: 'Melee_Unarmed_Attack_Punch_A', ramp: 3, blend: 4, k: [[0, 6], [10, 16], [14, 18], [43, 34]] },
  ledgeAtk: { clip: 'Melee_1H_Attack_Stab', k: [[0, 2], [20, 12], [26, 17], [54, 40]] },
  getupAtk: { clip: 'Melee_2H_Attack_Spin', k: [[0, 14], [18, 21.5], [23, 30], [46, 60]] },
};
const rngTilt = f => clamp(-(f.ctl ? f.ctl.ly : 0), -1, 1) * 0.5;
RNG.custom = {
  // roulade : en boule au ras du sol, puis elle se redresse
  dash: (f, m, X) => (X.mt < 16 ? { A: X.an('Jump_Land', 6, { hy: 0.52, pitch: -X.mt / 16 * TAU, py: X.h * 0.52, blend: 3 }), key: 'roule' } : { A: X.an('Jump_Land', lerp(6, 20, (X.mt - 16) / 15), { blend: 4 }), key: 'debout' }),
  fsmash: bowShot('Ranged_Bow_Draw', 'Ranged_Bow_Release'),
  usmash: bowShot('Ranged_Bow_Draw_Up', 'Ranged_Bow_Release_Up', { A: (f, X) => ({ pitch: 0.2, py: X.h * 0.4 }) }),
  bair: bowShot('Ranged_Bow_Draw', 'Ranged_Bow_Release', { A: { legs: 1 }, th: 2.75 }),
  uair: bowShot('Ranged_Bow_Draw_Up', 'Ranged_Bow_Release_Up', { A: (f, X) => ({ pitch: 0.62, py: X.h * 0.5, legs: 1 }) }),
  dair: bowShot('Ranged_Bow_Draw', 'Ranged_Bow_Release', { A: (f, X) => ({ pitch: -1.4 * clamp(X.mt / 7, 0, 1), py: X.h * 0.5, legs: 1 }) }),
  nspecial: bowShot('Ranged_Bow_Draw', 'Ranged_Bow_Release', { A: (f, X) => ({ pitch: rngTilt(f), py: X.h * 0.45, legs: X.air ? 1 : 0 }) }),
  sspecial: bowShot('Ranged_Bow_Draw', 'Ranged_Bow_Release', { A: (f, X) => ({ legs: X.air ? 1 : 0 }) }),
  // saut de l'archère : détente, puis l'arc pointé sous elle
  uspecial: (f, m, X) => (X.mt < 7 ? { A: X.an('Jump_Start', lerp(2, 12, X.mt / 7), { blend: 3 }) }
    : { A: X.an('Ranged_Bow_Release', lerp(4, 30, clamp((X.mt - 8) / 30, 0, 1)), { pitch: -1.45 * (1 - easeIO(clamp((X.mt - 24) / 16, 0, 1))), py: X.h * 0.5, legs: 1, blend: 4 }), key: 'plonge' }),
  // rupture : roulade arrière, puis elle bande et tire
  dspecial: (f, m, X) => (X.mt < 3 ? { A: X.an('Crouching', 4, { blend: 3 }) }
    : X.mt < 14 ? { A: X.an('Jump_Land', 6, { hy: 0.52, pitch: (X.mt - 3) / 11 * TAU, py: X.h * 0.52, blend: 3 }), key: 'recule' }
    : X.mt < 21 ? { A: X.an('Ranged_Bow_Draw', lerp(12, 30, (X.mt - 14) / 7), { blend: 4 }), key: 'bande' }
    : X.mt > m.total - 7 ? { A: Object.assign(X.idle(), { blend: 7 }), key: 'out' } : { A: X.an('Ranged_Bow_Release', lerp(7, 30, (X.mt - 21) / 14), { blend: 2 }), key: 'tire' }),
};
// ---------- Rivet ----------
MEC.k = 1.0; MEC.alts = [0, 1, 2];
MEC.after = (c, m) => { if (G3.model) G3.model.tex = qtTex(c, m, MEC); };
MEC.moves = {
  jab: { clip: 'Punch', blend: 2, out: 5, k: [[0, 7], [4, 12.5], [6, 14.5], [20, 21]] },
  jab2: { clip: 'SwordSlash', blend: 2, out: 7, k: [[0, 4], [6, 9], [9, 12.5], [18, 17], [30, 23]] },
  ftilt: { clip: 'Kick', blend: 3, out: 8, k: [[0, 4], [8, 12], [11, 15.5], [21, 20], [32, 23]] },
  utilt: { clip: 'Hello', blend: 3, out: 8, k: [[0, 1], [7, 9], [12, 16], [20, 42], [30, 54]] },
  dtilt: { clip: 'Pickup', blend: 3, out: 7, k: [[0, 6], [7, 15], [10, 22], [20, 36], [30, 48]] },
  dash: { clip: 'Run_Holding', loop: true, blend: 3, out: 8, pitch: -0.16, k: [[0, 0], [42, 46]] },
  fsmash: { clip: 'Melee_2H_Attack_Chop', s0: 16, out: 10, k: [[0, 3], [10, 13], [16, 20], [19, 27], [32, 38], [52, 49]] },
  usmash: { clip: 'Cheering', s0: 12, out: 12, k: [[0, 4], [12, 11], [17, 17], [30, 30], [48, 44]] },                                              // les deux poings jetés vers le ciel (le coup normal ne lève qu'un bras)
  dsmash: { clip: 'Melee_2H_Attack_Spin', s0: 10, pitch: 0.14, out: 10, k: [[0, 12], [10, 21], [12, 24], [16, 28], [18, 31], [30, 44], [50, 62]] },
  nair: { clip: 'Melee_Blocking', loop: true, spin: [4, 24, 2], out: 10, k: [[0, 0], [42, 30]] },
  fair: { clip: 'SwordSlash', pitch: -0.15, out: 8, k: [[0, 3], [9, 9], [12, 12.5], [24, 17], [38, 23]] },
  bair: { clip: 'Kick', out: 10, yawk: [[0, 0], [5, 2.7], [13, 2.7], [26, 0], [36, 0]], k: [[0, 4], [8, 12], [11, 15.5], [22, 20], [36, 23]] },
  uair: { clip: 'Hello', out: 8, k: [[0, 1], [6, 9], [10, 16], [20, 42], [32, 54]] },
  dair: { clip: 'Jump', out: 10, k: [[0, 6], [14, 18], [22, 22], [32, 27], [46, 33]] },
  nspecial: { clip: 'Shoot', blend: 6, out: 10, lunge: [[0, 0], [13, 0], [17, -4], [33, -5], [46, 0]], k: [[0, 0], [10, 6], [13, 9], [33, 11], [43, 15], [54, 19]] },   // rayon : le bras-canon tendu, il recule sous la poussée
  sspecial: { clip: 'SwordSlash', blend: 4, out: 10, k: [[0, 3], [14, 9], [18, 12.5], [32, 17], [48, 23]] },                                                   // scie : lâchée d'un revers
  uspecial: { clip: 'Jump_Idle', loop: true, blend: 5, out: 10, k: [[0, 0], [56, 40]] },
  dspecial: { clip: 'Jump', blend: 4, out: 10, k: [[0, 1], [12, 5], [14, 6], [17, 10], [30, 12], [38, 24], [52, 33]] },
  grab: { clip: 'Punch', ramp: 3, blend: 4, k: [[0, 5], [8, 12.5], [11, 14], [36, 21]] },
  dashGrab: { clip: 'Punch', ramp: 3, blend: 4, k: [[0, 5], [11, 12.5], [14, 14], [44, 21]] },
  ledgeAtk: { clip: 'Kick', k: [[0, 3], [22, 10], [26, 15], [54, 23]] },
  getupAtk: { clip: 'Melee_2H_Attack_Spin', k: [[0, 14], [18, 21.5], [23, 30], [46, 60]] },
};


// ---------- Yoru, Tibur, Ortie (modèles « Ultimate Animated Character Pack ») ----------
// Leurs matières sont des couleurs unies rangées en pastilles sous la texture : une tenue repeint les pastilles dont la couleur d'origine est connue.
function flatTex(c, m, O) {
  const L = c.L; if (!clipAlt(L)) return m.tex;
  return clipTex(m, 'flat' + L.main + L.dark + L.accent + L.skin + L.hair, (x, S) => {
    const u = S / 16, d = x.getImageData(0, Math.round(S * 992 / 1024), S, 1).data;
    for (let i = 0; i < 16; i++) { const o = Math.round((i + 0.5) * u) * 4;
      for (const role in O.flat) { const v = parseInt(O.flat[role].slice(1), 16), dr = d[o] - (v >> 16), dg = d[o + 1] - (v >> 8 & 255), db = d[o + 2] - (v & 255);
        if (dr * dr + dg * dg + db * db < 1500) { x.fillStyle = L[role]; x.fillRect(Math.floor(i * u), Math.floor(S - u), Math.ceil(u), Math.ceil(u)); } } }
  });
}
NIN.flat = { main: '#2a3160', accent: '#c8324a', dark: '#8f98ad', skin: '#e3b48f' };
PIR.flat = { main: '#27457a', accent: '#c0392b', dark: '#6a4426', skin: '#d9a27a', hair: '#e2b23a' };
WIT.flat = { main: '#3d3560', accent: '#e07a1f', dark: '#2f2848', skin: '#8fc46a', hair: '#ecebf2' };
NIN.k = 1.14; PIR.k = 1.08; WIT.k = 1.18;                                  // tailles d'affichage resserrées entre humanoïdes (v75)
for (const O of [NIN, PIR, WIT]) { O.after = (c, m) => { if (G3.model) G3.model.tex = flatTex(c, m, O); }; }
// Tibur : texture peinte (tools/tibur72.py), une par tenue.
PIR.after = (c, m) => { if (!G3.model) return; const n = clipAlt(c.L); G3.model.tex = n ? g3alt(m, PIR.model, n - 1) : m.tex; };
const UAG = {
  grab: { clip: 'Melee_Unarmed_Attack_Punch_A', ramp: 3, blend: 4, k: [[0, 6], [7, 16], [10, 18], [35, 34]] },
  dashGrab: { clip: 'Melee_Unarmed_Attack_Punch_A', ramp: 3, blend: 4, k: [[0, 6], [10, 16], [14, 18], [43, 34]] },
  getupAtk: { clip: 'Melee_2H_Attack_Spin', k: [[0, 14], [18, 21.5], [23, 30], [46, 34]] },
};
NIN.moves = Object.assign({}, UAG, {
  jab: { clip: 'Melee_1H_Attack_Slice_Horizontal', blend: 2, out: 5, k: [[0, 5], [2.5, 7.5], [4.5, 10], [16, 18]] },
  jab2: { clip: 'Melee_1H_Attack_Stab', blend: 2, out: 7, lunge: [[0, 0], [4, 6], [7, 8], [28, 0]], k: [[0, 8], [4, 12.5], [6, 14.5], [16, 20], [28, 26]] },
  ftilt: { clip: 'Melee_1H_Attack_Slice_Diagonal', blend: 3, out: 8, k: [[0, 5], [6, 10.5], [9, 13], [17, 17], [27, 22]] },
  utilt: { clip: 'Melee_Dualwield_Attack_Slice', blend: 3, out: 8, k: [[0, 3], [5, 6.5], [10, 14], [17, 15.5], [25, 4]] },
  dtilt: { clip: 'Melee_Unarmed_Attack_Kick', pitch: 0.5, blend: 3, out: 6, k: [[0, 6], [4, 12], [6, 15.5], [12, 20], [20, 28]] },                    // balayette : couché en arrière, le pied rase le sol
  dash: { clip: 'Melee_Unarmed_Attack_Kick', pitch: 0.75, blend: 3, out: 8, k: [[0, 6], [5, 13], [12, 15.5], [22, 20], [34, 28]] },                  // glissade
  fsmash: { clip: 'Melee_1H_Attack_Chop', s0: 13, out: 10, lunge: [[0, 0], [9, -3], [13, 8], [16, 12], [44, 0]], k: [[0, 3], [9, 9], [13, 12], [16, 17], [28, 24], [44, 32]] },
  usmash: { clip: 'Melee_Unarmed_Attack_Kick', pitch: 1.25, s0: 8, out: 12, k: [[0, 5], [8, 12], [13, 15.5], [24, 21], [42, 28]] },
  dsmash: { clip: 'Melee_2H_Attack_Spin', s0: 7, pitch: 0.18, out: 10, k: [[0, 12], [7, 21], [9, 24], [12, 28], [14, 31], [26, 44], [44, 62]] },
  nair: { clip: 'Melee_Unarmed_Attack_Kick', spin: [3, 22, 2], out: 10, k: [[0, 8], [4, 13], [22, 15], [38, 24]] },
  fair: { clip: 'Melee_1H_Attack_Slice_Diagonal', legs: 1, out: 8, k: [[0, 5], [6, 10.5], [9, 13], [18, 17], [32, 22]] },
  bair: { clip: 'Melee_Unarmed_Attack_Kick', out: 10, yawk: [[0, 0], [4, 2.7], [10, 2.7], [22, 0], [30, 0]], k: [[0, 6], [5, 12], [7, 15.5], [16, 21], [30, 28]] },
  uair: { clip: 'Melee_Unarmed_Attack_Kick', pitch: 1.25, out: 8, k: [[0, 6], [4, 12], [8, 15.5], [17, 21], [28, 28]] },
  dair: { clip: 'Melee_Unarmed_Attack_Kick', pitch: -0.85, out: 10, k: [[0, 5], [10, 13], [30, 15.5], [42, 24]] },                                    // piqué, le talon devant
  nspecial: { clip: 'Melee_1H_Attack_Slice_Horizontal', blend: 3, out: 6, k: [[0, 3], [8, 6.5], [12, 10.5], [22, 18], [34, 30]] },                    // un revers du poignet
  sspecial: { clip: 'Throw', blend: 3, out: 8, k: [[0, 8], [10, 17], [14, 24], [26, 30], [44, 41]] },
  zipKick: { clip: 'Melee_Unarmed_Attack_Kick', pitch: -0.25, blend: 2, out: 8, k: [[0, 9], [4, 12.5], [8, 15.5], [18, 21], [30, 28]] },
  uspecial: { clip: 'Jump_Start', blend: 3, out: 10, k: [[0, 2], [9, 10], [20, 17], [44, 18]] },
  dspecial: { clip: 'Interact', blend: 3, out: 8, k: [[0, 2], [10, 11], [22, 16], [34, 30]] },                                                        // le signe, la lame devant le visage
  ledgeAtk: { clip: 'Melee_1H_Attack_Slice_Horizontal', k: [[0, 3], [22, 6.5], [26, 10], [54, 30]] },
});
PIR.moves = Object.assign({}, UAG, {
  jab: { clip: 'Melee_Block_Attack', blend: 2, out: 6, k: [[0, 3], [4, 8], [6, 11], [18, 26]] },
  jab2: { clip: 'Melee_1H_Attack_Slice_Diagonal', blend: 3, out: 8, k: [[0, 5], [5, 10.5], [8, 13], [18, 17], [30, 22]] },
  ftilt: { clip: 'Melee_1H_Attack_Slice_Horizontal', blend: 3, out: 8, k: [[0, 2], [7, 6.5], [10, 10.5], [14, 13], [22, 24], [30, 36]] },
  utilt: { clip: 'Melee_1H_Attack_Chop', blend: 3, out: 8, k: [[0, 19], [6, 17], [11, 9], [19, 7], [28, 3]] },                                  // coupe montante : le fendoir joué à rebours, du sol jusqu'au-dessus de la tête
  dtilt: { clip: 'Melee_2H_Attack_Stab', pitch: -0.4, blend: 3, out: 8, k: [[0, 0], [6, 5], [9, 13], [16, 22], [24, 36]] },
  dash: { clip: 'Melee_1H_Attack_Stab', blend: 3, out: 10, k: [[0, 5], [7, 12], [10, 17], [13, 17.5], [26, 24], [38, 40]] },
  fsmash: { clip: 'Melee_2H_Attack_Chop', s0: 15, out: 10, k: [[0, 2], [11, 13], [15, 20], [18, 27], [32, 36], [50, 49]] },
  usmash: { clip: 'Ranged_Magic_Raise', s0: 10, out: 12, k: [[0, 2], [8, 7], [10, 9], [15, 15], [28, 40], [46, 62]] },
  dsmash: { clip: 'Melee_2H_Attack_Spin', s0: 9, pitch: 0.14, out: 10, k: [[0, 12], [9, 21], [11, 24], [15, 28], [17, 31], [30, 44], [48, 62]] },
  nair: { clip: 'Melee_2H_Attack_Spinning', loop: true, legs: 1, out: 10, k: [[0, 12], [4, 21], [14, 41], [19, 49], [30, 54], [40, 54]] },
  fair: { clip: 'Melee_1H_Attack_Chop', legs: 1, out: 8, k: [[0, 5], [8, 11], [11, 17], [22, 24], [36, 32]] },
  bair: { clip: 'Melee_1H_Attack_Slice_Horizontal', legs: 1, out: 10, yawk: [[0, 0], [6, 2.7], [13, 2.7], [26, 0], [34, 0]], k: [[0, 2], [7, 6.5], [9, 10], [13, 13], [24, 26], [34, 36]] },
  uair: { clip: 'Melee_Dualwield_Attack_Slice', legs: 1, out: 8, k: [[0, 3], [6, 6.5], [10, 14], [18, 16], [30, 6]] },
  dair: { clip: 'Melee_2H_Attack_Stab', legs: 1, pitch: -1.35, out: 10, k: [[0, 4], [11, 13], [22, 16], [32, 24], [42, 36]] },
  nspecial: { clip: 'Shoot_OneHanded', blend: 4, out: 10, lunge: [[0, 0], [14, 0], [18, -9], [40, 0]], k: [[0, 0], [10, 5], [14, 8], [18, 11], [34, 14], [46, 16]] },   // tromblon : le recul le fait reculer d'un pas
  sspecial: { clip: 'Throw', blend: 4, out: 10, k: [[0, 4], [20, 19], [24, 23.5], [40, 32], [62, 40]] },                                                      // l'ancre, lancée par-dessus l'épaule
  uspecial: { clip: 'Jump_Idle', loop: true, blend: 4, out: 10, k: [[0, 0], [48, 34]] },
  dspecial: { clip: 'PickUp', blend: 3, out: 8, k: [[0, 3], [10, 12], [16, 17], [26, 24], [40, 36]] },
  ledgeAtk: { clip: 'Melee_1H_Attack_Stab', k: [[0, 2], [20, 12], [26, 17], [54, 40]] },
});
WIT.moves = Object.assign({}, UAG, {
  jab: { clip: 'Melee_1H_Attack_Stab', blend: 2, out: 6, k: [[0, 8], [4, 12.5], [6, 14.5], [18, 22]] },
  jab2: { clip: 'Melee_1H_Attack_Slice_Horizontal', blend: 3, out: 8, k: [[0, 4], [5, 7], [8, 10.5], [18, 18], [30, 30]] },
  ftilt: { clip: 'Melee_2H_Attack_Slice', blend: 3, out: 8, k: [[0, 2], [7, 10.5], [10, 15], [20, 20], [30, 33]] },
  utilt: { clip: 'Ranged_Magic_Raise', blend: 3, out: 8, k: [[0, 3], [6, 10], [11, 15], [20, 34], [28, 56]] },
  dtilt: { clip: 'Melee_2H_Attack_Stab', pitch: -0.4, blend: 3, out: 8, k: [[0, 0], [6, 5], [9, 13], [16, 22], [24, 36]] },
  dash: { clip: 'Melee_2H_Attack_Stab', pitch: -0.25, blend: 3, out: 10, k: [[0, 6], [6, 13], [14, 16], [24, 24], [36, 44]] },
  fsmash: { clip: 'Melee_2H_Attack_Chop', s0: 15, out: 10, k: [[0, 2], [11, 13], [15, 20], [18, 27], [32, 36], [48, 49]] },
  usmash: { clip: 'Ranged_Magic_Summon', s0: 10, out: 10, k: [[0, 84], [10, 98], [15, 108], [30, 122], [46, 129]] },
  dsmash: { clip: 'Melee_2H_Attack_Spin', s0: 9, pitch: 0.14, out: 10, k: [[0, 12], [9, 21], [11, 24], [15, 28], [17, 31], [30, 44], [46, 62]] },
  nair: { clip: 'Melee_2H_Attack_Spinning', loop: true, legs: 1, out: 10, k: [[0, 12], [4, 21], [14, 41], [19, 49], [30, 54], [40, 54]] },
  fair: { clip: 'Melee_2H_Attack_Slice', legs: 1, out: 8, k: [[0, 2], [8, 10.5], [11, 15], [22, 20], [36, 30]] },
  bair: { clip: 'Melee_Block_Attack', legs: 1, out: 8, yawk: [[0, 0], [6, 2.7], [13, 2.7], [26, 0], [34, 0]], k: [[0, 6], [7, 12], [9, 15], [20, 20], [34, 30]] },
  uair: { clip: 'Ranged_Magic_Raise', legs: 1, out: 8, k: [[0, 3], [6, 10], [10, 15], [20, 34], [30, 56]] },
  dair: { clip: 'Melee_2H_Attack_Stab', legs: 1, pitch: -1.35, out: 10, k: [[0, 4], [12, 13], [22, 16], [32, 24], [42, 36]] },
  nspecial: { clip: 'Ranged_Magic_Shoot', blend: 3, out: 8, k: [[0, 1], [9, 9], [13, 13], [26, 20], [40, 28]] },
  sspecial: { clip: 'Interact', blend: 3, out: 8, k: [[0, 4], [10, 11], [16, 15], [30, 26], [44, 34]] },                                               // elle souffle la bulle dans le creux de sa main
  uspecial: { clip: 'Sit_Floor_Idle', loop: true, hy: 0.4, pitch: -0.2, blend: 5, out: 10, k: [[0, 0], [64, 40]] },                                    // à califourchon sur son bâton
  dspecial: { clip: 'Ranged_Magic_Summon', blend: 3, out: 8, k: [[0, 86], [12, 98], [18, 108], [32, 122], [44, 129]] },
  ledgeAtk: { clip: 'Melee_2H_Attack_Slice', k: [[0, 1], [20, 9], [26, 15], [54, 33]] },
});

// ---------- Senn ----------
MNK.k = 1.1; MNK.alts = [0, 1, 2];
MNK.after = (c, m) => { if (G3.model) G3.model.tex = qtTex(c, m, MNK); };
MNK.moves = {
  jab: { clip: 'Attack', blend: 2, out: 5, k: [[0, 10], [3, 14.5], [5, 16], [16, 23]] },
  jab2: { clip: 'Attack2', blend: 2, out: 7, lunge: [[0, 0], [5, 7], [8, 9], [30, 0]], k: [[0, 9], [5, 14.5], [7, 16.5], [18, 20], [30, 25]] },
  ftilt: { clip: 'Melee_Unarmed_Attack_Kick', blend: 3, out: 8, k: [[0, 5], [7, 12], [10, 15.5], [18, 21], [28, 28]] },
  utilt: { clip: 'Melee_Unarmed_Attack_Kick', pitch: 0.6, blend: 3, out: 8, k: [[0, 5], [5, 12], [10, 15.5], [18, 21], [26, 28]] },               // coup de pied haut, buste en arrière
  dtilt: { clip: 'PickUp', blend: 3, out: 6, k: [[0, 5], [5, 12], [7, 16], [14, 22], [22, 32]] },
  dash: { clip: 'Roll', blend: 3, out: 8, k: [[0, 6], [8, 12], [16, 20], [26, 26], [38, 30]] },
  fsmash: { clip: 'Attack2', s0: 14, out: 10, lunge: [[0, 0], [10, -4], [14, 10], [17, 14], [46, 0]], k: [[0, 3], [10, 10], [14, 14.5], [17, 16.5], [30, 20], [46, 25]] },
  usmash: { clip: 'Ranged_Magic_Raise', s0: 9, out: 12, k: [[0, 2], [9, 8], [14, 15], [28, 40], [44, 60]] },
  dsmash: { clip: 'Melee_2H_Attack_Spin', s0: 8, pitch: 0.18, out: 10, k: [[0, 12], [8, 21], [10, 24], [13, 28], [15, 31], [28, 44], [46, 62]] },
  nair: { clip: 'Melee_Unarmed_Attack_Kick', spin: [3, 22, 2], out: 10, k: [[0, 8], [4, 13], [22, 15], [38, 24]] },
  fair: { clip: 'Melee_Unarmed_Attack_Kick', pitch: -0.25, out: 8, k: [[0, 5], [7, 12], [11, 15.5], [20, 21], [34, 28]] },
  bair: { clip: 'Melee_Unarmed_Attack_Kick', out: 10, yawk: [[0, 0], [4, 2.7], [10, 2.7], [24, 0], [32, 0]], k: [[0, 6], [5, 12], [8, 15.5], [16, 21], [32, 28]] },
  uair: { clip: 'Melee_Unarmed_Attack_Kick', pitch: 1.25, out: 8, k: [[0, 6], [5, 12], [9, 15.5], [18, 21], [30, 28]] },
  dair: { clip: 'Melee_Unarmed_Attack_Kick', pitch: -1.9, out: 10, k: [[0, 5], [10, 12.5], [20, 15.5], [28, 20], [40, 27]] },
  nspecial: { clip: 'Attack', blend: 3, out: 10, lunge: [[0, 0], [12, -7], [17, -7], [20, 9], [23, 12], [54, 0]], k: [[0, 6], [12, 11], [17, 11.5], [20, 14.5], [23, 16], [36, 20], [54, 23]] },   // poing de pierre : campé, bras armé, puis le poing part
  sspecial: { clip: 'Melee_Unarmed_Attack_Kick', spin: [8, 31, 4], blend: 3, out: 10, k: [[0, 5], [8, 12.5], [31, 15.5], [40, 20], [54, 26]] },                                     // tourbillon : la toupie qui avance
  uspecial: { clip: 'Melee_Unarmed_Attack_Kick', spin: [5, 24, 3], out: 10, k: [[0, 5], [6, 12], [24, 15.5], [36, 20], [50, 26]] },
  dspecial: { clip: 'Melee_1H_Attack_Chop', blend: 3, out: 8, k: [[0, 3], [8, 9], [11, 13], [14, 16], [24, 22], [36, 31]] },                                 // paume différée : la main levée s'abat à plat
  grab: { clip: 'Melee_Unarmed_Attack_Punch_A', ramp: 3, blend: 4, k: [[0, 6], [6, 16], [9, 18], [34, 34]] },
  dashGrab: { clip: 'Melee_Unarmed_Attack_Punch_A', ramp: 3, blend: 4, k: [[0, 6], [9, 16], [13, 18], [42, 34]] },
  ledgeAtk: { clip: 'Melee_Unarmed_Attack_Kick', k: [[0, 3], [22, 11], [26, 15.5], [54, 28]] },
  getupAtk: { clip: 'Melee_2H_Attack_Spin', k: [[0, 14], [18, 21.5], [23, 30], [46, 34]] },
};
// ---------- Kael : chaque état et chaque coup a sa propre animation (modèle « épéiste v22 », 60 images/s à l'origine) ----------
// Les animations sont jouées à leur vitesse d'origine : image du jeu = 2 × image de l'animation (rangée à 30 images/s).
// Elles ne couvrent pas tout : coup reçu, culbute, bouclier, accroupi, étourdi, à terre et salut reprennent une image d'une autre animation.
const KHY = 0.73;                                                           // hauteur du bassin debout : en l'air, c'est le jeu qui déplace le corps, pas l'animation du saut
KAE.k = 1.05;
KAE.S = {
  idle: ['Garde', 0.5], crouch: ['Roulade_arriere', 2.5, 0], walk: ['Marche', 110, 29], run: ['Course', 170, 20, -0.04], brake: ['Depart_course', 1.5],
  squat: ['Saut', 1], land: ['Saut', 27, 29.5], rise: ['Saut', 3, 13.5], fall: ['Saut', 0.5],
  tumble: ['Roulade_arriere', 4], hitAir: ['Roulade_arriere', 2.5], hit: ['Esquive_sur_place', 1, 4.5], shield: ['Contre_posture', 0.5], shieldHit: ['Contre_posture', 3, 5],
  dodge: ['Esquive_sur_place', 0, 12], airdodge: ['Esquive_air_neutre', 6], down: ['Roulade_avant', 0, 8], getup: ['Roulade_avant', 8, 14.5], ledge: ['Bord_suspendu', 0], ledgeup: ['Bord_remontee', 0, 18],
  hold: ['Maintien_saisie', 0], held: ['Esquive_sur_place', 3.5], stun: ['Garde', 10], taunt: ['Smash_haut', 3, 12], rebound: ['Esquive_sur_place', 3], helpless: ['Esquive_air_neutre', 6],
  throwf: ['Projection_avant', 0, 17], throwb: ['Projection_arriere', 0, 22], throwu: ['Projection_haut', 0, 22], throwd: ['Projection_bas', 0, 23],
};
KAE.fallA = (f, an) => {                                                    // chute : seconde moitié de l'animation de saut, au rythme de la vitesse verticale
  const sh = f.shortHopped, ap = sh ? 10.5 : 13.5;
  return an(sh ? 'Saut_court' : 'Saut', clamp(ap + f.vy / f.ch.fall * (sh ? 8.5 : 10.5), ap, sh ? 19 : 24), { hy: KHY, blend: 6 });
};
const KAD = { neutre: 26, avant: 42, arriere: 42, haut: 58, bas: 34, haut_avant: 49, haut_arriere: 49, bas_avant: 40, bas_arriere: 40 };   // longueur des esquives aériennes
const KTH = { f: ['Projection_avant', 6, 17], b: ['Projection_arriere', 8, 22], u: ['Projection_haut', 6, 22], d: ['Projection_bas', 9, 23] };   // [animation, image du lâcher, fin]
const KLJ = [[4, -19], [6, -14], [8, -1], [10, 5], [12, 14], [14, 21], [17, 29]];                                                       // saut depuis le rebord : avancée du bassin dans l'animation (px), que le jeu fait déjà
KAE.ownLedge = true;                                                       // ses animations de rebord portent leur propre déplacement
KAE.over = function (f, X) {
  const { an, span, Y, h, w, fr, t, S } = X, k1 = v => clamp(v, 0, 1);
  const edge = { ax: 0, az: 0, ox: w * 0.3 + 8, oy: h * 0.72, blend: 3 };  // rebord : l'origine de ces animations est le coin du terrain, là où se pose la main
  switch (S) {
    case 'ground':
      if (f.gm === 'dash' && !f.crouch && f.gmT < 11) return { A: an('Depart_course', clamp(f.gmT / 2, 0, 5.5), { blend: 2, pitch: -0.04 }), key: 'dashstart', th: Y + 0.1 };
      return null;
    case 'air': {
      if (f.tumble) return null;
      if (f.lj > 0) {                                                       // saut depuis le rebord : il se hisse et se détend
        const cf = lerp(4, 17, 1 - f.lj / 24); let i = 0; while (i < KLJ.length - 2 && cf > KLJ[i + 1][0]) i++;
        const z = lerp(KLJ[i][1], KLJ[i + 1][1], k1((cf - KLJ[i][0]) / (KLJ[i + 1][0] - KLJ[i][0])));
        return { A: an('Bord_saut', cf, { hy: KHY, ax: 0, az: z / (h / 1.7), blend: 3 }), key: 'ledgejump' };
      }
      if (f.vy >= 0) return { A: X.fall(), key: 'air' };
      const sh = f.shortHopped, ap = sh ? 10.5 : 13.5;                      // montée : première moitié du saut (court ou plein)
      return { A: an(sh ? 'Saut_court' : 'Saut', clamp(ap + f.vy / (sh ? f.ch.shorthop : f.ch.jump) * (ap - 2), 2, ap), { hy: KHY, blend: 4 }), key: f.fxJ > 0 ? 'djump' : 'rise' };
    }
    case 'helpless': return { A: an('Esquive_air_neutre', 7 + Math.sin(t * 0.3) * 1.5, { pitch: Math.sin(t * 0.3) * 0.12, py: h * 0.45, blend: 8 }) };
    case 'roll': case 'techroll': case 'getuproll': {                       // vraies roulades, avant ou arrière
      const fw = S === 'roll' ? f.rollFwd : f.rollDir * f.facing >= 0, tot = S === 'roll' ? (fw ? 30 : 35) : 30;
      return { A: an(fw ? 'Roulade_avant' : 'Roulade_arriere', (fw ? 14.5 : 17) * k1(t / tot), { blend: 2, floor: 0 }), key: 'roll' + (fw ? 'f' : 'b') };
    }
    case 'spotdodge': return { A: an('Esquive_sur_place', 12.5 * k1(t / 26), { blend: 2 }) };
    case 'airdodge': {                                                      // neuf esquives aériennes : sur place et dans les huit directions
      const v = f.adDir ? (f.adY < -0.38 ? 'haut' : f.adY > 0.38 ? 'bas' : '') : '', hz = f.adDir ? (f.adX > 0.38 ? 'avant' : f.adX < -0.38 ? 'arriere' : '') : '';
      const n = [v, hz].filter(Boolean).join('_') || 'neutre';
      return { A: an('Esquive_air_' + n, KAD[n] * k1(t / (f.adDir ? 62 : 44)), { blend: 3 }), key: 'airdodge' };
    }
    case 'shield': case 'shielddrop': return { A: an('Contre_posture', 2.7, { blend: 4 }), key: 'shield' };
    case 'ledge': return { A: t < 10 ? an('Bord_accrochage', t / 2, edge) : an('Bord_suspendu', (t - 10) / 2, Object.assign({ loop: true }, edge)), key: 'ledge' };
    // remontées : le déplacement est dans l'animation elle-même, on annule donc le glissement générique du jeu
    case 'ledgeup': X.P.ox = X.P.oy = 0; return { A: an('Bord_remontee', 18 * k1(t / 36), edge), key: 'ledgeup' };
    case 'ledgeroll': { const k = k1(t / 46); X.P.ox = X.P.oy = 0; return { A: an('Bord_remontee_roulee', 27 * k, Object.assign({}, edge, { ox: edge.ox + 91 * easeIO(k1((k - 0.33) / 0.36)) })), key: 'ledgeroll' }; }
    case 'holding': return f.pummelCd > 0 ? { A: an('Coup_en_prise', (16 - f.pummelCd) / 16 * 9.5, { blend: 2 }), key: 'pummel' } : { A: an('Maintien_saisie', fr * 0.5, { loop: true, blend: 4 }), key: 'holding' };
    case 'throw': { const c = KTH[f.throwDir]; if (!c) return null; return { A: an(c[0], t <= 12 ? c[1] * t / 12 : lerp(c[1], c[2], k1((t - 12) / 20)), { blend: 3 }), key: 'throw' + f.throwDir }; }
  }
  return null;
};
const kNat = (clip, T, o) => Object.assign({ clip, blend: 2, k: [[0, 0], [T, T / 2]] }, o);
KAE.moves = {
  jab: kNat('Jab_1', 25), jab2: kNat('Jab_2', 28), ftilt: kNat('Taille_rapide', 33), utilt: kNat('Taille_haute', 33), dtilt: kNat('Taille_basse', 23), dash: kNat('Attaque_course', 49),
  // attaques puissantes : seul l'élan est étiré (les 6 images ajoutées à tout le monde), la frappe et le retour gardent la cadence de l'animation
  fsmash: { clip: 'Smash_avant', blend: 2, k: [[0, 0], [15, 4.5], [57, 25.5]] },
  usmash: { clip: 'Smash_haut', blend: 2, k: [[0, 0], [15, 4.5], [64, 29]] },
  dsmash: { clip: 'Smash_bas', blend: 2, k: [[0, 0], [9, 1.5], [61, 27.5]] },
  nair: kNat('Aerien_neutre', 49), fair: kNat('Coupe_aerienne_avant', 37), bair: kNat('Aerien_arriere', 39), uair: kNat('Aerien_haut', 45), dair: kNat('Aerien_bas', 59),
  nspecial: kNat('Estoc_special', 55),
  sspecial: kNat('Danse_1', 39), sspecial2: kNat('Danse_2_neutre', 38), sspecial2u: kNat('Danse_2_haut', 38),
  sspecial3: kNat('Danse_3_neutre', 43), sspecial3u: kNat('Danse_3_haut', 43), sspecial3d: kNat('Danse_3_bas', 43),
  sspecial4: kNat('Danse_4_neutre', 55), sspecial4u: kNat('Danse_4_haut', 44), sspecial4d: { clip: 'Danse_4_bas', blend: 2, k: [[0, 0], [74, 74]] },   // cinq estocs très rapides : animation embarquée à 60 images/s
  dspecial: { clip: 'Contre_posture', blend: 2, k: [[0, 0], [62, 32]] }, counterAtk: kNat('Contre_riposte', 40, { blend: 1 }),
  grab: kNat('Saisie_sur_place', 34), dashGrab: kNat('Saisie_course', 42),
  getupAtk: { clip: 'Smash_bas', blend: 4, k: [[0, 0], [14, 2], [18, 4], [21, 9], [24, 11], [46, 27.5]] },   // relevée : il balaie devant puis derrière
};
KAE.custom = {
  uspecial: (f, m, X) => ({ A: X.an(f.moveAir ? 'Dauphin_air' : 'Dauphin_sol', X.mt / 2, { blend: 2 }), key: 'atkuspecial' }),
  // saisie en pivot : l'animation part dos à sa cible et le retourne ; le recul du bassin est repris petit à petit
  pivotGrab: (f, m, X) => ({ A: X.an('Saisie_pivot', X.mt / 2, { blend: 2, ox: -18 * clamp(X.mt / 30, 0, 1) }), th: X.Y + Math.PI, snap: true, key: 'atkpivotGrab' }),
  // attaque depuis le rebord : l'animation part suspendu au coin du terrain, 34 px derrière lui
  ledgeAtk: (f, m, X) => ({ A: X.an('Bord_attaque', X.mt / 2, { ax: 0, az: 0, ox: -30, oy: 0, blend: 2 }), key: 'atkledgeAtk' }),
};
// Tenues : la cape, le tabard et les parements rouges prennent la couleur de la tenue (la bande du bas de la texture, palette de l'épée, n'est pas touchée).
function kaeTex(c, m) {
  const n = clipAlt(c.L); if (!n) return m.tex;
  return clipTex(m, 'kae' + n, (x, S) => {
    const H = Math.floor(S * 960 / 1024), d = x.getImageData(0, 0, S, H), p = d.data, v = parseInt(c.L.main.slice(1), 16), T = [v >> 16, v >> 8 & 255, v & 255], tm = Math.max(T[0], T[1], T[2], 1);
    for (let j = 0; j < p.length; j += 4) {
      const r = p[j], g = p[j + 1], b = p[j + 2]; if (r < 50 || r < g * 1.9 || r < b * 1.7) continue;     // rouge franc seulement : ni la peau, ni le cuir
      const q = Math.min(1.5, r / 150) * (0.55 + 0.45 * 200 / tm);
      p[j] = Math.min(255, T[0] * q); p[j + 1] = Math.min(255, T[1] * q); p[j + 2] = Math.min(255, T[2] * q);
    }
    x.putImageData(d, 0, 0);
  });
}
KAE.after = (c, m) => { if (G3.model) G3.model.tex = kaeTex(c, m); };
// ---------- Aldric ----------
KNI.k = 0.88;
KNI.moves = {
  jab: { clip: 'Melee_Block_Attack', blend: 2, out: 6, k: [[0, 3], [5, 8], [7, 11], [22, 30]] },
  jab2: { clip: 'Melee_1H_Attack_Slice_Diagonal', blend: 3, out: 8, k: [[0, 2], [8, 8], [11, 21], [22, 25], [36, 30]] },
  ftilt: { clip: 'Melee_1H_Attack_Slice_Horizontal', blend: 3, out: 8, k: [[0, 2], [8, 6], [11, 8], [15, 13], [26, 26], [40, 41]] },
  utilt: { clip: 'Fishing_Cast', blend: 3, out: 8, k: [[0, 24], [9, 29], [15, 41], [26, 48], [38, 56]] },                    // d'arrière en avant, par-dessus la tête
  dtilt: { clip: 'Melee_2H_Attack_Stab', pitch: -0.4, blend: 3, out: 8, k: [[0, 0], [9, 5], [12, 13], [22, 22], [32, 36]] },
  dash: { clip: 'Melee_1H_Attack_Stab', blend: 3, out: 10, k: [[0, 5], [10, 12], [13, 17], [30, 24], [46, 40]] },
  fsmash: { clip: 'Melee_2H_Attack_Spin', s0: 21, out: 10, k: [[0, 6], [14, 17], [21, 21], [25, 27], [34, 40], [46, 50], [62, 70]] },   // taille tournoyante
  usmash: { clip: 'Ranged_Magic_Raise', s0: 14, out: 10, k: [[0, 2], [11, 7], [15, 14], [30, 40], [44, 52], [56, 62]] },               // estoc au ciel
  dsmash: { clip: 'Melee_2H_Attack_Chop', pitch: -0.3, s0: 15, out: 10, k: [[0, 2], [10, 12], [15, 21], [19, 27], [40, 30], [58, 48]] },       // fichée : la lame plantée devant lui
  nair: { clip: 'Melee_2H_Attack_Spinning', loop: true, legs: 1, out: 10, k: [[0, 12], [8, 21], [18, 41], [23, 49], [34, 54], [44, 54]] },   // moulinet
  fair: { clip: 'Melee_1H_Attack_Jump_Chop', out: 10, rise: [[0, 0], [11, 0], [15, 40], [30, 16], [46, 0]], k: [[0, 9], [9, 16], [12, 18], [15, 23], [28, 28], [46, 38]] },                  // couperet
  bair: { clip: 'Melee_1H_Attack_Slice_Horizontal', legs: 1, out: 8, yawk: [[0, 0], [7, 2.7], [16, 2.7], [32, 0], [42, 0]], k: [[0, 2], [7, 6], [10, 8], [13, 13], [25, 26], [42, 41]] },
  uair: { clip: 'Fishing_Cast', legs: 1, out: 8, k: [[0, 0], [8, 4], [13, 18], [26, 22], [40, 26]] },                                  // d'avant en arrière, au-dessus de lui
  nspecial: { clip: 'Interact', out: 8, k: [[0, 2], [8, 11], [34, 16], [41, 22], [50, 36]] },                                         // affûtage : la lame dressée devant le visage
  sspecial: { clip: 'Chop', out: 12, k: [[0, 0], [14, 8], [24, 15], [27, 20], [31, 26], [68, 27]] },                                   // brise-garde
  grab: { clip: 'Melee_Unarmed_Attack_Punch_A', ramp: 3, blend: 4, k: [[0, 6], [9, 16], [12, 18], [37, 34]] },
  dashGrab: { clip: 'Melee_Unarmed_Attack_Punch_A', ramp: 3, blend: 4, k: [[0, 6], [12, 16], [16, 18], [45, 34]] },
  ledgeAtk: { clip: 'Melee_1H_Attack_Stab', k: [[0, 2], [20, 12], [26, 17], [54, 40]] },
  getupAtk: { clip: 'Melee_2H_Attack_Spin', k: [[0, 14], [18, 21.5], [23, 30], [46, 60]] },
};
KNI.custom = {
  // estoc plongeant : il bascule, la pointe vers le bas
  dair: (f, m, X) => (X.mt > m.total - 9 ? { A: Object.assign(X.fall(), { blend: 8 }), key: 'out' }
    : { A: X.an('Melee_2H_Attack_Stab', X.mt < 13 ? lerp(0, 5, X.mt / 13) : lerp(5, 14, clamp((X.mt - 13) / 4, 0, 1)), { pitch: -1.45 * easeIO(clamp(X.mt / 10, 0, 1)), py: X.h * 0.5, legs: 1, blend: 3 }), key: 'pique' }),
  // vrille : la lame dressée, il monte en tournant sur lui-même
  uspecial: (f, m, X) => (X.mt < 6 ? { A: X.an('Ranged_Magic_Raise', lerp(4, 14, X.mt / 6), { blend: 3 }) }
    : X.mt > m.total - 10 ? { A: Object.assign(X.fall(), { blend: 8 }), key: 'out' }
    : { A: X.an('Ranged_Magic_Raise', lerp(14, 30, clamp((X.mt - 6) / 24, 0, 1)), { legs: 1, blend: 3 }), th: X.Y + easeIO(clamp((X.mt - 6) / 24, 0, 1)) * TAU * 3, key: 'vrille' }),
  // aplomb : il abat l'espadon et le plante devant lui, tient bon, puis l'arrache du sol en taillant vers le haut (la même animation, rejouée à l'envers)
  dspecial: (f, m, X) => { const t = X.mt, C = 'Melee_2H_Attack_Chop', lg = X.air ? 1 : 0;
    if (t < 7) return { A: X.an(C, lerp(15, 29, easeIO(t / 7)), { blend: 3, legs: lg }), key: 'plante' };
    if (t < 25) return { A: X.an(C, 30 + 0.7 * Math.sin((t - 7) * 0.4), { blend: 2, legs: lg }), key: 'garde' };
    if (t > m.total - 7) return { A: Object.assign(X.air ? X.fall() : X.idle(), { blend: 7 }), key: 'out' };
    return { A: X.an(C, gorTime({ k: [[25, 30], [27, 27], [30, 17], [34, 8], [39, 4]] }, m, t), { blend: 2, legs: lg }), key: 'arrache' }; },
};
BAR.k = 0.88;
BAR.moves = {
  jab: { clip: 'Melee_2H_Attack_Stab', blend: 2, out: 6, k: [[0, 5], [4, 12], [6, 15], [20, 31]] },
  jab2: { clip: 'Chop', blend: 3, out: 8, k: [[0, 16], [8, 25], [11, 30], [34, 40]] },
  ftilt: { clip: 'Melee_2H_Attack_Slice', blend: 3, out: 8, k: [[0, 2], [10, 10.5], [14, 15], [24, 20], [38, 33]] },
  utilt: { clip: 'Melee_2H_Attack_Chop', blend: 3, out: 8, k: [[0, 29], [8, 27], [14, 19], [24, 16], [36, 6]] },                                 // fauchée montante : la hache remonte à deux mains
  dtilt: { clip: 'Dig', blend: 3, out: 8, k: [[0, 6], [8, 15], [11, 23], [20, 31], [30, 36]] },
  dash: { clip: 'Dodge_Forward', pitch: -0.3, out: 10, k: [[0, 0], [8, 6], [18, 9], [44, 12]] },
  fsmash: { clip: 'Melee_2H_Attack_Chop', s0: 19, out: 10, k: [[0, 1], [15, 18], [19, 22], [22, 27], [34, 30], [58, 49]] },
  usmash: { clip: 'Hammer', s0: 14, out: 12, k: [[0, 36], [14, 40], [20, 47.5], [36, 50], [54, 53]] },
  dsmash: { clip: 'Melee_2H_Attack_Spinning', loop: true, s0: 12, out: 10, k: [[0, 13], [12, 20], [14, 22], [19, 29], [22, 31], [40, 41], [56, 41]] },   // moulinet : un tour complet, la hache à l'horizontale
  nair: { clip: 'Push_Ups', hy: 0.38, blend: 5, out: 10, k: [[0, 0], [44, 4]] },                                                       // plaquage : à plat ventre
  fair: { clip: 'Hammer', legs: 1, out: 10, k: [[0, 4], [8, 11], [12, 14], [16, 20], [28, 24], [46, 34]] },
  bair: { clip: 'Melee_2H_Attack_Slice', legs: 1, out: 8, yawk: [[0, 0], [8, 2.7], [16, 2.7], [32, 0], [42, 0]], k: [[0, 2], [10, 10.5], [13, 15], [24, 20], [42, 30]] },
  uair: { clip: 'Pickaxe', legs: 1, out: 8, k: [[0, 6], [7, 9], [12, 19], [23, 22], [38, 28]] },
  dair: { clip: 'Sit_Floor_Down', hy: 0.42, out: 8, k: [[0, 0], [10, 8], [12, 12], [50, 14]] },                                         // séant : assis dans le vide
  nspecial: { clip: 'Cheering', out: 8, k: [[0, 0], [10, 6], [14, 10], [30, 22], [46, 40]] },                                           // cri de guerre : la hache brandie
  sspecial: { clip: 'Throw', hide: [0, 44, ['handslot.r']], out: 8, k: [[0, 4], [16, 19], [20, 23.5], [34, 32], [50, 40]] },
  uspecial: { clip: 'Melee_2H_Attack_Chop', legs: 1, k: [[0, 2], [9, 12], [24, 20], [28, 27], [44, 29], [56, 34]] },
  dspecial: { clip: 'Use_Item', hide: [3, 54, ['handslot.r']], out: 8, k: [[0, 2], [10, 10], [40, 36], [52, 46], [60, 48]] },
  grab: { clip: 'Melee_Unarmed_Attack_Punch_A', ramp: 3, blend: 4, k: [[0, 6], [9, 16], [12, 18], [37, 34]] },
  dashGrab: { clip: 'Melee_Unarmed_Attack_Punch_A', ramp: 3, blend: 4, k: [[0, 6], [12, 16], [16, 18], [45, 34]] },
  ledgeAtk: { clip: 'Melee_2H_Attack_Slice', k: [[0, 1], [20, 9], [26, 15], [54, 33]] },
  getupAtk: { clip: 'Melee_2H_Attack_Spin', k: [[0, 14], [18, 21.5], [23, 30], [46, 60]] },
};
ARC.k = 1.05;
ARC.moves = {
  jab: { clip: 'Ranged_1H_Shoot', blend: 2, out: 5, k: [[0, 2], [3, 8], [5, 13], [16, 22]] },
  jab2: { clip: 'Interact', blend: 2, out: 8, k: [[0, 4], [5, 11], [8, 15], [28, 34]] },
  ftilt: { clip: 'Melee_Block_Attack', blend: 3, out: 8, k: [[0, 6], [7, 12], [10, 15], [18, 20], [30, 32]] },
  utilt: { clip: 'Ranged_Magic_Raise', blend: 3, out: 8, k: [[0, 4], [6, 16], [12, 22], [20, 40], [28, 60]] },                                    // la baguette levée d'un geste bref
  dtilt: { clip: 'Fishing_Cast', pitch: -0.35, blend: 3, out: 6, k: [[0, 4], [6, 13], [9, 19], [16, 26], [24, 34]] },
  dash: { clip: 'Ranged_Magic_Spellcasting', loop: true, pitch: -0.4, k: [[0, 0], [36, 20]] },
  fsmash: { clip: 'Ranged_Magic_Summon', s0: 14, out: 10, k: [[0, 2], [14, 16], [18, 30], [30, 50], [50, 66]] },
  usmash: { clip: 'Ranged_Magic_Summon', s0: 11, out: 10, k: [[0, 84], [11, 98], [15, 104], [19, 110], [36, 122], [48, 129]] },
  dsmash: { clip: 'PickUp', s0: 10, out: 10, k: [[0, 2], [10, 14], [17, 20], [20, 22], [50, 38]] },
  nair: { clip: 'Ranged_Magic_Spellcasting', loop: true, legs: 1, out: 8, k: [[0, 0], [40, 40]] },
  fair: { clip: 'Melee_1H_Attack_Chop', legs: 1, out: 8, k: [[0, 5], [7, 11], [12, 17], [21, 24], [34, 32]] },
  bair: { clip: 'Melee_Block_Attack', legs: 1, out: 8, yawk: [[0, 0], [6, 2.7], [13, 2.7], [26, 0], [34, 0]], k: [[0, 6], [7, 12], [10, 15], [20, 20], [34, 30]] },
  uair: { clip: 'Fishing_Cast', legs: 1, pitch: 0.7, out: 8, k: [[0, 0], [6, 6], [11, 14], [20, 22], [32, 34]] },
  dair: { clip: 'Ranged_Magic_Summon', legs: 1, pitch: -1.2, out: 8, k: [[0, 6], [13, 30], [20, 44], [44, 60]] },
  nspecial: { clip: 'Ranged_Magic_Shoot', out: 8, k: [[0, 1], [10, 9], [14, 13], [26, 20], [38, 28]] },
  sspecial: { clip: 'Fishing_Cast', out: 8, k: [[0, 2], [9, 10], [13, 19], [22, 26], [32, 36]] },
  detonate: { clip: 'Interact', out: 6, k: [[0, 6], [5, 13], [11, 18], [20, 30]] },
  uspecial: { clip: 'Ranged_Magic_Spellcasting', loop: true, legs: 1, k: [[0, 0], [46, 20]] },
  dspecial: { clip: 'Ranged_Magic_Summon', out: 8, k: [[0, 86], [14, 100], [22, 110], [40, 122], [52, 129]] },
  grab: { clip: 'Melee_Unarmed_Attack_Punch_A', ramp: 3, blend: 4, k: [[0, 6], [7, 16], [10, 18], [35, 34]] },
  dashGrab: { clip: 'Melee_Unarmed_Attack_Punch_A', ramp: 3, blend: 4, k: [[0, 6], [10, 16], [14, 18], [43, 34]] },
  ledgeAtk: { clip: 'Ranged_Magic_Shoot', k: [[0, 1], [20, 9], [25, 13], [54, 28]] },
  getupAtk: { clip: 'Melee_2H_Attack_Spin', k: [[0, 14], [18, 21.5], [23, 30], [46, 60]] },
};
MQF.k = 1.0;
MQF.moves = {
  jab: { clip: 'Idle_FoldArms_Loop', blend: 3, out: 8, k: [[0, 0], [60, 20]], arms: 'Yes', ka: [[0, 6], [4, 13], [6, 16], [18, 22]] },
  jab2: { clip: 'Idle_FoldArms_Loop', blend: 3, out: 8, k: [[0, 0], [60, 20]], arms: 'Shield_OneShot', ka: [[0, 10], [5, 17], [8, 20], [28, 25]] },
  ftilt: { clip: 'Idle_FoldArms_Loop', blend: 3, out: 8, k: [[0, 0], [60, 20]], arms: 'Sword_Regular_B', ka: [[0, 2], [7, 6.4], [10, 8.2], [18, 12], [30, 16]] },
  utilt: { clip: 'Idle_FoldArms_Loop', blend: 3, out: 8, k: [[0, 0], [60, 20]], arms: 'Sword_Regular_A', ka: [[0, 4], [7, 7], [13, 9.5], [20, 12], [30, 13]] },
  dtilt: { clip: 'Farm_Harvest', blend: 3, out: 6, k: [[0, 6], [5, 15], [7, 20], [14, 30], [20, 40]] },
  dash: { clip: 'Idle_Lantern_Loop', loop: true, legs: 1, pitch: -0.4, k: [[0, 0], [40, 30]] },
  fsmash: { clip: 'OverhandThrow', ramp: 3, s0: 16, out: 10, lunge: [[0, 0], [12, -4], [16, 8], [19, 12], [50, 0]], k: [[0, 2], [12, 10], [16, 15], [19, 22], [32, 30], [50, 40]] },
  usmash: { clip: 'Sword_Heavy_Combo', blend: 3, out: 10, k: [[0, 63], [17, 70], [23, 78], [52, 79]] },                                            // tout le corps s'y met (les coups normaux ne sont qu'un geste des bras)
  dsmash: { clip: 'Farm_PlantSeed', s0: 10, out: 10, k: [[0, 4], [10, 16], [13, 20], [30, 40], [46, 70]] },
  nair: { clip: 'Idle_Lantern_Loop', legs: 1, spin: [4, 24, 2], out: 10, k: [[0, 0], [42, 20]] },
  fair: { clip: 'OverhandThrow', ramp: 3, legs: 1, out: 10, k: [[0, 4], [7, 14], [10, 20], [20, 26], [40, 38]] },
  bair: { clip: 'Melee_Hook', legs: 1, ramp: 3, out: 10, yawk: [[0, 0], [5, 2.7], [12, 2.7], [26, 0], [40, 0]], k: [[0, 2], [6, 7], [8, 9], [20, 12], [40, 14]] },
  uair: { clip: 'Sword_Regular_A', legs: 1, out: 8, k: [[0, 4], [7, 7], [11, 9.5], [18, 12], [40, 13]] },
  dair: { clip: 'Chest_Open', legs: 1, out: 10, k: [[0, 2], [10, 12], [14, 20], [30, 26], [48, 38]] },
  nspecial: { clip: 'Idle_Rail_Call', out: 8, k: [[0, 2], [12, 14], [18, 22], [30, 40], [44, 60]] },
  detonate: { clip: 'Idle_FoldArms_Loop', blend: 3, out: 8, k: [[0, 0], [60, 20]], arms: 'Yes', ka: [[0, 8], [6, 14], [14, 20], [24, 30]] },
  sspecial: { clip: 'Idle_FoldArms_Loop', blend: 3, out: 8, k: [[0, 0], [60, 20]], arms: 'Consume', ka: [[0, 4], [10, 10], [13, 16], [26, 28], [36, 38]] },
  fire: { clip: 'Idle_FoldArms_Loop', blend: 3, out: 8, k: [[0, 0], [60, 20]], arms: 'Shield_OneShot', ka: [[0, 8], [5, 17], [8, 20], [26, 25]] },
  uspecial: { clip: 'NinjaJump_Start', out: 20, k: [[0, 0], [12, 10], [24, 12], [48, 28]] },
  dspecial: { clip: 'Idle_Lantern_Loop', loop: true, out: 10, k: [[0, 0], [62, 62]] },
  grab: { clip: 'Melee_Hook', ramp: 3, blend: 4, out: 10, k: [[0, 2], [8, 6], [11, 9], [36, 14]] },
  dashGrab: { clip: 'Melee_Hook', ramp: 3, blend: 4, out: 10, k: [[0, 2], [11, 6], [15, 9], [44, 14]] },
  ledgeAtk: { clip: 'Sword_Regular_B', k: [[0, 0], [20, 5], [26, 12], [54, 16]] },
  getupAtk: { clip: 'Sword_Regular_B', k: [[0, 0], [18, 5], [23, 12], [46, 16]] },
};
// elle flotte : au sol, ses pieds ne touchent pas ; en déplacement, les jambes pendent
MQF.tweak = (f, A, S) => {
  if (!f.grounded || S === 'down' || S === 'downbound' || S === 'getup' || S === 'buried' || S === 'ledgeup' || A.floor !== undefined) return;
  A.oy = (A.oy || 0) + 5 + 2 * Math.sin(f.t * 0.07 + f.id);
  if (S === 'ground' && (f.gm === 'walk' || f.gm === 'dash' || f.gm === 'run')) A.legs = 1;
};
LRG.k = 1.05;
LRG.moves = {
  jab: { clip: 'Melee_Block_Attack', blend: 2, out: 5, k: [[0, 9], [3, 14.5], [4.5, 17], [16, 26]] },
  jab2: { clip: 'Melee_Unarmed_Punch', ramp: 3, blend: 2, out: 6, k: [[0, 10], [3, 16.5], [4.5, 19], [18, 30]] },
  jab3: { clip: 'Melee_Unarmed_Kick', ramp: 3, blend: 3, out: 8, k: [[0, 14], [5, 22.5], [7, 25.5], [16, 32], [30, 46]] },
  ftilt: { clip: 'Melee_2H_Attack', blend: 3, out: 8, k: [[0, 5], [7, 14], [10, 20], [18, 26], [30, 38]] },
  utilt: { clip: 'Melee_Dualwield_SlashCombo', blend: 3, out: 8, k: [[0, 19], [6, 24], [11, 28], [16, 28.5], [28, 20]] },
  dtilt: { clip: 'Melee_Dualwield_Slash', ramp: 3, blend: 3, out: 6, k: [[0, 8], [6, 16], [8, 19], [14, 22], [24, 30]] },
  dash: { clip: 'Melee_Blocking', loop: true, pitch: -0.3, k: [[0, 0], [36, 20]] },
  fsmash: { clip: 'Melee_1H_Stab', ramp: 3, s0: 15, out: 10, lunge: [[0, 0], [11, -6], [15, 14], [18, 20], [50, 0]], k: [[0, 2], [11, 17], [15, 22], [18, 26], [30, 32], [50, 40]] },
  usmash: { clip: 'Melee_Unarmed_Smash', s0: 11, out: 12, k: [[0, 3], [11, 10], [16, 17.5], [28, 18], [48, 5]] },
  dsmash: { clip: 'Melee_2H_Slam', ramp: 3, s0: 12, out: 10, k: [[0, 4], [9, 22], [12, 26], [15, 30], [30, 45], [50, 70]] },
  nair: { clip: 'Melee_2H_Attack', legs: 1, spin: [4, 24, 2], out: 10, k: [[0, 8], [5, 15], [24, 18], [42, 24]] },
  fair: { clip: 'Melee_Dualwield_Slash', legs: 1, out: 10, k: [[0, 4], [9, 15.5], [13, 19.5], [22, 24], [42, 31]] },
  bair: { clip: 'Melee_Block_Hit', legs: 1, out: 10, k: [[0, 2], [7, 6], [10, 10], [36, 20]] },
  uair: { clip: 'Melee_Dualwield_SlashCombo', legs: 1, spin: [3, 18, 2], out: 8, k: [[0, 20], [4, 25], [17, 27.5], [34, 22]] },
  dair: { clip: 'Melee_1H_Stab', legs: 1, ramp: 3, out: 12, pitch: -1.3, k: [[0, 6], [8, 18], [11, 22.5], [20, 26], [46, 36]] },
  sspecial: { clip: 'Melee_1H_Stab', ramp: 3, legs: 1, out: 10, pitch: -0.35, k: [[0, 4], [10, 19], [14, 24.5], [27, 25.5], [40, 34], [54, 41]] },
  crochet: { clip: 'Melee_2H_Attack', out: 8, k: [[0, 5], [11, 13], [13, 15], [19, 21], [44, 38]] },
  dspecial: { clip: 'Melee_1H_Stab', ramp: 3, out: 10, k: [[0, 8], [10, 22], [12, 24.5], [45, 25.5], [64, 40]] },
  puff: { clip: 'Melee_Block_Attack', out: 8, k: [[0, 9], [10, 15], [13, 18], [34, 30]] },
  deflag: { clip: 'Melee_Unarmed_Smash', ramp: 3, out: 12, k: [[0, 0], [14, 16], [22, 27], [28, 34], [50, 60], [70, 90]] },
  grab: { clip: 'Melee_Unarmed_Punch', ramp: 3, blend: 4, k: [[0, 8], [7, 16], [10, 19], [35, 34]] },
  dashGrab: { clip: 'Melee_Unarmed_Punch', ramp: 3, blend: 4, k: [[0, 8], [10, 16], [14, 19], [43, 34]] },
  ledgeAtk: { clip: 'Melee_2H_Attack', k: [[0, 5], [22, 13], [26, 20], [54, 38]] },
  getupAtk: { clip: 'Melee_2H_Attack', k: [[0, 5], [16, 12], [23, 21], [46, 38]] },
};
LRG.custom = {
  // rafale : les deux poings alternent, puis un grand direct
  nspecial: (f, m, X) => { const t = X.mt;
    if (t < 26) { const i = Math.max(0, Math.floor((t - 2) / 4)), q = ((t - 2) / 4) % 1, ev = i % 2 === 0;
      return { A: X.an(ev ? 'Melee_Unarmed_Punch' : 'Melee_Block_Attack', t < 2 ? (ev ? 12 : 11) : lerp(ev ? 12 : 11, ev ? 18.5 : 17, Math.min(1, q * 1.6)), { blend: 2 }), key: 'raf' + i }; }
    return { A: X.an('Melee_1H_Stab', gorTime({ k: [[0, 14], [26, 14], [30, 22.5], [34, 26], [44, 32], [56, 40]] }, m, t), { blend: 3, ramp: 3, ox: 10 * clamp((t - 26) / 4, 0, 1) * clamp((56 - t) / 14, 0, 1) }), key: 'rafEnd' }; },
  // poing montant : elle se ramasse, puis part en vrille, le poing dressé
  uspecial: (f, m, X) => { const t = X.mt;
    if (t < 6) return { A: X.an('Melee_Dualwield_SlashCombo', lerp(18, 23, t / 6), { blend: 3 }) };
    const k = clamp((t - 6) / 16, 0, 1);
    return { A: X.an('Melee_Dualwield_SlashCombo', lerp(24, 27.5, Math.min(1, k * 3)), { legs: 1, blend: 3 }), th: X.Y + TAU * 2 * easeOut(k), snap: true, key: 'upper' }; },
};

// ---------- Tenues ----------
// Rang de la tenue choisie (0 = tenue d'origine), retrouvé d'après les couleurs.
function clipAlt(L) { const sk = L.skins || []; for (let i = 0; i < sk.length; i++) if (sk[i].main === L.main && sk[i].accent === L.accent) return i + 1; return 0; }
// Texture dérivée de celle du modèle : `paint(ctx, taille)` la retouche une fois, le résultat est gardé sous `key`.
function clipTex(m, key, paint) {
  const gl = G3.gl; if (!m.img || !gl) return m.tex;
  if (!m.skins || m.skins.of !== m.tex) m.skins = { of: m.tex, map: {} };
  if (m.skins.map[key]) return m.skins.map[key];
  const S = m.img.width, cv = document.createElement('canvas'); cv.width = cv.height = S;
  const x = cv.getContext('2d'); x.drawImage(m.img, 0, 0); paint(x, S);
  const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, cv); gl.generateMipmap(gl.TEXTURE_2D);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  return (m.skins.map[key] = t);
}
// Squelettes : la texture est une palette de 8 × 4 pastilles en dégradé ; on repeint celles du tissu, des os et du métal.
const KKPAL = { main: [[2, 2, 1.15, 0.5]], dark: [[1, 2, 1.3, 0.6]], skin: [[1, 1, 1.3, 0.62]], hair: [[3, 0, 1.25, 0.45], [3, 1, 1.25, 0.45]] };
function kkTex(c, m, always, PAL, extra, tag) {
  const L = c.L; PAL = PAL || KKPAL; if (!always && !clipAlt(L)) return m.tex;
  return clipTex(m, L.main + L.dark + L.skin + L.hair + L.accent + (tag || ''), (x, S) => {
    const u = S / 8, v = S / 4, rgb = h => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
    for (const k in PAL) for (const [cx, cy, top, bot] of PAL[k]) {
      const col = rgb(L[k]), mk = q => 'rgb(' + col.map(w => Math.round(q > 1 ? w + (255 - w) * (q - 1) : w * q)).join(',') + ')', g = x.createLinearGradient(0, cy * v, 0, (cy + 1) * v);
      g.addColorStop(0, mk(top)); g.addColorStop(1, mk(bot)); x.fillStyle = g; x.fillRect(cx * u, cy * v, u, v);
    }
    if (extra) extra(x, S, L);
  });
}
SQU.tweak = (f, A, S) => { A.ws = S === 'attack' && f.move && f.move.name === 'nspecial' ? 1 + 0.45 * easeOutQ(clamp(f.mt / 9, 0, 1)) : 1; };   // la hache enfle dans sa main avant le lancer
SQU.fix = W => { const m = G3M.squel, A = SQU.A, s = A && A.ws; if (!m || !s || s === 1) return; const a = m.id['handslot.r'] * 12; for (let r = 0; r < 3; r++) { W[a + r * 4] *= s; W[a + r * 4 + 1] *= s; W[a + r * 4 + 2] *= s; } };
SQU.after = NEC.after = (c, m) => { if (G3.model) G3.model.tex = kkTex(c, m); };
ROG.after = (c, m) => { if (G3.model) G3.model.tex = kkTex(c, m, true); };   // Vif : capuche toujours repeinte à sa couleur
// Braise : même palette que Rotin (colonnes de 64 px : 0-2 gris, 3 blanc, 4 moitié gauche du corps, 7 moitié droite) ; une moitié à sa couleur, l'autre en dégradé de flamme.
function lrgTex(c, m) {
  const L = c.L;
  return clipTex(m, 'lrg' + L.main + L.accent + L.dark + L.skin + L.hair, (x, S) => {
    const u = S / 512, rgb = h => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)], mk = (col, k) => 'rgb(' + rgb(col).map(v => Math.round(k > 1 ? v + (255 - v) * (k - 1) : v * k)).join(',') + ')';
    const grad = (col, stops) => { const g = x.createLinearGradient(0, 0, 0, 256 * u); for (const [at, cl, k] of stops) g.addColorStop(at, mk(cl, k)); x.fillStyle = g; x.fillRect(col * 64 * u, 0, 64 * u, 256 * u); };
    grad(4, [[0, L.main, 1.1], [1, L.main, 0.5]]); grad(7, [[0, L.accent, 1.25], [0.45, L.accent, 0.95], [1, L.main, 0.75]]);
    grad(3, [[0, L.skin, 1.3], [1, L.skin, 0.72]]); grad(0, [[0, L.dark, 1.15], [1, L.dark, 0.6]]); grad(1, [[0, L.hair, 1.25], [1, L.hair, 0.7]]); grad(2, [[0, L.hair, 1.7], [1, L.hair, 1.0]]);
    // visage : teinte de la tête, sourcils froncés par-dessus le sourire d'origine
    x.globalCompositeOperation = 'multiply'; x.fillStyle = mk(L.skin, 1.15); x.fillRect(0, 256 * u, 256 * u, 256 * u); x.globalCompositeOperation = 'source-over';
    x.strokeStyle = '#1b1b22'; x.lineWidth = 9 * u; x.lineCap = 'round';
    for (const [a, b, c2, d] of [[58, 358, 104, 374], [198, 358, 152, 374]]) { x.beginPath(); x.moveTo(a * u, b * u); x.lineTo(c2 * u, d * u); x.stroke(); }
  });
}
LRG.after = (c, m) => { if (G3.model) G3.model.tex = lrgTex(c, m); };
// Nova : le mannequin n'a que deux pastilles de couleur (corps, articulations), repeintes à ses couleurs.
function mqfTex(c, m) {
  const L = c.L;
  return clipTex(m, 'mqf' + L.main + L.accent, (x, S) => { const u = S / 16; x.fillStyle = L.main; x.fillRect(0, S - 2 * u, u, 2 * u); x.fillStyle = L.accent; x.fillRect(u, S - 2 * u, u, 2 * u); });
}
// point à la distance k (unités du modèle) le long de l'axe d'un os, dans le repère du jeu
function clipBoneAt(m, G, bone, k, ax) {
  const W = m.an.W, a = m.id[bone] * 12, e = ax === undefined ? 1 : ax, L = G.L, x = W[a + 3] + W[a + e] * k, y = W[a + 7] + W[a + 4 + e] * k, z = W[a + 11] + W[a + 8 + e] * k;
  return [L[0] * x + L[1] * y + L[2] * z + G.t[0], L[3] * x + L[4] * y + L[5] * z + G.t[1], L[6] * x + L[7] * y + L[8] * z + G.t[2]];
}
MQF.after = (c, m, G) => {
  if (G3.model) G3.model.tex = mqfTex(c, m);
  // anneau d'astre autour de sa tête, penché vers nous pour rester lisible ; une perle en fait le tour
  const hd = g3jointAt(m, 'Head', G), nk = g3jointAt(m, 'neck_01', G); let n = vsub(hd, nk); n = vlen(n) < 0.01 ? [0, 1, 0] : vnorm(n);
  const ctr = vadd(hd, n, c.h * 0.085), tl = 0.42, u0 = vnorm(vcross(n, [0.2, 0.1, 1]));
  const nn = vnorm(vadd(vadd(vmul(n, Math.cos(tl)), [0, 0, 1], Math.sin(tl)), u0, 0.22 * Math.sin(c.fr * 0.03))), e1 = vnorm(vcross(nn, [0.3, 0.2, 1])), e2 = vcross(nn, e1), Rr = c.h * 0.16, N = 16;
  const at = i => { const a = i / N * TAU; return vadd(vadd(ctr, e1, Math.cos(a) * Rr), e2, Math.sin(a) * Rr); };
  for (let i = 0; i < N; i++) g3tube(at(i), at(i + 1), c.h * 0.011, c.h * 0.011, c.L.accent, { emis: 0.7, ol: 0.5 });
  g3ball(at(Math.round(c.fr * 0.12) % N), c.h * 0.03, c.L.hair, { emis: 0.8, ol: 0.6 });
};
// Mio : petit squelette ; sa cape (deux bruns d'origine) prend sa couleur, ses yeux la couleur de ses sorts.
const MINPAL = { main: [[6, 0, 1.2, 0.55], [5, 0, 0.95, 0.42]], dark: [[7, 0, 1.25, 0.6]], skin: [[1, 1, 1.25, 0.66]], hair: [[3, 0, 1.3, 0.5]] };
MIN.candle = [0.74, 0.2];
MIN.after = (c, m, G, A) => {
  if (G3.model) G3.model.tex = kkTex(c, m, true, MINPAL, (x, S, L) => { x.fillStyle = L.accent; x.fillRect(0, S * 0.875, S / 8, S / 8); });
  // bougie de médium plantée sur le crâne
  const hb = k => clipBoneAt(m, G, 'head', k), k0 = MIN.candle[0], k1 = k0 + MIN.candle[1], r = c.h * 0.034, fl = 1 + 0.18 * Math.sin(c.fr * 0.5 + (c.f ? c.f.id : 0));
  g3ball(hb(k0), [r * 1.9, r * 0.7, r * 1.9], '#f1ead8', { ol: 0.6 }); g3tube(hb(k0), hb(k1), r, r * 0.92, '#f6f0e2', { ol: 0.8 });
  g3ball(hb(k1 + 0.07 * fl), [r * 0.72, r * 1.35 * fl, r * 0.72], c.L.accent, { emis: 1, ol: 0 }); g3ball(hb(k1 + 0.05), r * 0.36, '#ffffff', { emis: 1, ol: 0 });
  const f = c.f;
  // flambée : la flamme de la bougie jaillit en colonne au-dessus d'elle
  if (f && f.state === 'attack' && f.move && f.move.flare && f.mt >= f.move.parts[0].s - 5 && f.mt <= f.move.parts[0].e + 6) {
    const F = [f.move.parts[0].s - 2, f.move.parts[0].e + 2, f.move.flare], k = clamp(Math.min((f.mt - F[0] + 3) / 4, (F[1] + 4 - f.mt) / 6), 0, 1), base = hb(k1), top = F[2] * (c.h / f.ch.h), len = Math.max(0, top - base[1]) * k;   // jusqu'en haut de la zone de frappe
    const N = 16;
    for (const [col, wd, zo] of [[c.L.accent, 1, 0], ['#fff6c8', 0.62, 0.6], ['#ffffff', 0.34, 1.2]]) for (let i = 0; i < N; i++) {
      const u = i / (N - 1), wob = Math.sin(c.fr * 0.8 + i * 0.9) * r * 0.9 * u * u, bulge = Math.sin(Math.min(1, u * 1.25) * Math.PI) * 0.75 + 0.45 * (1 - u);
      const rr = r * 4.8 * bulge * wd * (0.92 + 0.12 * Math.sin(c.fr * 1.1 + i * 1.7)) * (0.45 + 0.55 * k);
      g3ball([base[0] * (1 - 0.75 * u) + wob, base[1] + len * u * (zo ? 0.86 : 1), base[2] + zo * r * 5], [rr, rr * 1.6, rr * 0.5], col, { emis: 1, ol: 0 });
    }
  }
  // coup d'os : un grand os tenu à deux mains le temps de la frappe
  if (f && f.state === 'attack' && f.move && f.move.name === 'fsmash' && f.mt > 3 && f.mt < f.move.total - 8) {
    const ap = k => clipBoneAt(m, G, 'handslot.r', k), br = c.h * 0.04, bone = '#efe9d6', s0 = -0.16, s1 = 1.45;
    g3limb(ap(s0), ap(s1), br, br * 0.9, bone, { ol: 0.9 });
    for (const [k, q] of [[s0, 1.2], [s1, 1.75]]) for (const o of [-1, 1]) { const p = ap(k), d = vnorm(vsub(ap(k + 0.1), p)), sd = vnorm(vcross(d, [0, 0, 1])); g3ball(vadd(vadd(p, sd, o * br * q * 0.75), d, k === s0 ? -br * 0.4 : br * 0.4), br * q, bone, { ol: 0.9 }); }
  }
};
// Sylve, Brom, Mirel : tenues (cases de la palette du modèle repeintes) et accessoires de leurs coups.
const RNGPAL = { main: [[0, 1, 1.1, 0.5]], hair: [[1, 0, 1.15, 0.6]] };
const BARPAL = { main: [[7, 0, 1.1, 0.6]], dark: [[6, 0, 1.1, 0.6]], hair: [[1, 0, 1.15, 0.7]] };
const ARCPAL = { main: [[1, 1, 1.15, 0.45], [0, 1, 1.15, 0.45]], dark: [[2, 1, 1.1, 0.55]], hair: [[1, 0, 1, 0.4]], accent: [[5, 0, 1.1, 0.6]] };
RNG.after = (c, m, G) => {
  if (G3.model) G3.model.tex = kkTex(c, m, false, RNGPAL);
  const f = c.f, mv = f && f.state === 'attack' && f.move;
  if (mv && mv.shot && mv.parts.length) {                                     // tir à bout portant : le trait de la flèche
    const t = f.mt - mv.parts[0].s; if (t < 0 || t > 5) return;
    const k = c.h / f.ch.h, a = mv.shot[2] * Math.PI / 180, L = mv.shot[1] * k, u = t / 5, d = [Math.cos(a), Math.sin(a), 0], p = clipBoneAt(m, G, 'handslot.l', 0);
    const p0 = vadd(p, d, L * u * 0.7), p1 = vadd(p, d, L * Math.min(1, 0.45 + u * 0.7));
    g3tube(p0, p1, c.h * 0.03 * (1 - u), c.h * 0.012, c.L.accent, { emis: 1, ol: 0 }); g3tube(p0, p1, c.h * 0.012 * (1 - u * 0.5), c.h * 0.006, '#ffffff', { emis: 1, ol: 0 });
  }
};
// Aldric : tenue (cape, plumet, cuir ; l'armure prend la couleur d'accent des tenues), lame qui luit une fois affûtée, pierre à aiguiser pendant l'affûtage.
const KNIPAL = { main: [[0, 1, 1.1, 0.55]], hair: [[1, 0, 1.1, 0.6]], dark: [[6, 0, 1.1, 0.6]], accent: [[3, 0, 1.12, 0.72], [7, 0, 0.9, 0.58], [7, 1, 0.62, 0.42]] };
// lame affûtée : la case de texture de la lame passe à l'or pâle
const kniFil = (x, S) => { const u = S / 8, v = S / 4, g = x.createLinearGradient(0, v, 0, 2 * v); g.addColorStop(0, '#fffdf0'); g.addColorStop(1, '#fcd34d'); x.fillStyle = g; x.fillRect(3 * u, v, u, v); };
const KNI_TIP = 1.9;
KNI.after = (c, m, G) => {
  const f = c.f, hot = f && f.honed;
  if (G3.model) G3.model.tex = hot ? kkTex(c, m, true, clipAlt(c.L) ? KNIPAL : {}, kniFil, 'fil') : kkTex(c, m, false, KNIPAL);
  if (!f) return;
  const at = k => clipBoneAt(m, G, 'handslot.r', k), mv = f.state === 'attack' && f.move, n = mv && mv.name;
  if (n === 'nspecial' && f.mt > 8 && f.mt < mv.hone + 4) {                       // la pierre court le long de la lame, avec ses étincelles
    const u = 0.5 - 0.5 * Math.cos((f.mt - 8) * 0.5), p = vadd(at(lerp(0.5, KNI_TIP - 0.3, u)), [0, 0, 1], c.h * 0.05);
    g3ball(p, [c.h * 0.05, c.h * 0.03, c.h * 0.04], '#57534e', { ol: 0.8 }); g3ball(vadd(p, [0.4, 1, 0], c.h * 0.03), c.h * 0.014 * (1 + (f.mt % 3)), '#fde68a', { emis: 1, ol: 0 });
  }
  if (hot) { const w = 0.6 + 0.4 * Math.sin(Date.now() * 0.012); g3ball(at(KNI_TIP), c.h * 0.035 * w, '#ffffff', { emis: 1, ol: 0 }); }   // l'éclat au bout de la lame
};
BAR.tweak = (f, A, S) => { if (S === 'taunt') A.hide = (A.hide || []).concat(['handslot.r']); };
BAR.after = (c, m, G) => {
  if (G3.model) G3.model.tex = kkTex(c, m, false, BARPAL);
  const f = c.f, mv = f && f.state === 'attack' && f.move, n = mv && mv.name;       // chope : dans sa main tant qu'il boit ou avant de la lancer
  if ((n === 'sspecial' && f.mt < mv.proj.at) || (n === 'dspecial' && f.mt > 3 && f.mt < 54) || (f && f.state === 'taunt')) {
    const at = (k, ax) => clipBoneAt(m, G, 'handslot.r', k, ax), r = c.h * 0.05, b = at(-0.02), t = at(0.16), wood = '#8a5a34';
    g3tube(b, t, r, r * 1.08, wood, { ol: 0.9 }); g3ball(t, [r * 1.05, r * 0.5, r * 1.05], '#fff7e0', { ol: 0.5 });
    const md = at(0.07), sd = vnorm(vsub(clipBoneAt(m, G, 'handslot.r', 0.2, 0), clipBoneAt(m, G, 'handslot.r', 0, 0)));
    g3ball(vadd(md, sd, r * 1.25), [r * 0.5, r * 0.7, r * 0.5], wood, { ol: 0.8 });
  }
};
ARC.after = (c, m, G) => {
  if (G3.model) G3.model.tex = kkTex(c, m, false, ARCPAL);
  const f = c.f, mv = f && f.state === 'attack' && f.move; if (!mv) return;
  const k = c.h / f.ch.h, col = c.L.accent;
  if (mv.orbit && f.mt >= mv.orbit[0] - 2 && f.mt <= mv.orbit[1] + 2) {       // ronde : l'étincelle et sa traîne font le tour de son corps
    const o = mv.orbit, u = clamp((f.mt - o[0]) / (o[1] - o[0]), 0, 1);
    for (let i = 0; i < 6; i++) { const a = Math.PI / 2 - TAU * Math.max(0, u - i * 0.035), q = 1 - i / 6; g3ball([Math.cos(a) * o[2] * k, (o[3] + Math.sin(a) * o[2]) * k, c.h * 0.1], c.h * 0.07 * q, i ? col : '#ffffff', { emis: 1, ol: 0 }); }
  }
  if (mv.seal && mv.parts.length) {                                           // sceau : un cercle de runes se trace, puis éclate
    const s = mv.parts[mv.parts.length - 1].s, e = mv.parts[mv.parts.length - 1].e, t = f.mt; if (t < 4 || t > e + 3) return;
    const grow = clamp((t - 4) / Math.max(1, s - 4), 0, 1), hit = t >= s, R = mv.seal[2] * k * (hit ? 1.08 : 0.35 + 0.65 * grow), N = 14, cx = mv.seal[0] * k, cy = mv.seal[1] * k, rot = c.fr * 0.08;
    const at = (i, q) => { const a = rot + i / N * TAU; return [cx + Math.cos(a) * R * q, cy + Math.sin(a) * R * q, c.h * 0.12]; };
    for (let i = 0; i < N; i++) if (hit || i / N <= grow) g3tube(at(i, 1), at(i + 1, 1), c.h * 0.012, c.h * 0.012, hit ? '#ffffff' : col, { emis: 1, ol: 0 });
    for (let i = 0; i < 3; i++) if (hit || grow > 0.5) g3tube(at(i * N / 3, 1), at(i * N / 3 + N / 3, 1), c.h * 0.008, c.h * 0.008, col, { emis: 1, ol: 0 });
    if (hit) g3ball([cx, cy, c.h * 0.1], R * 0.55 * (1 - (t - s) / (e - s + 4)), '#ffffff', { emis: 1, ol: 0 });
  }
};
// Diablotin et puglin : deux textures de rechange livrées avec le modèle, la dernière tenue est une version cendrée de l'originale.
function qtTex(c, m, O) {
  const n = clipAlt(c.L); if (!n) return m.tex;
  const i = O.alts[n - 1]; if (i >= 0) return g3alt(m, O.model, i);
  return clipTex(m, 'ash', (x, S) => {
    const d = x.getImageData(0, 0, S, S), p = d.data;
    for (let j = 0; j < p.length; j += 4) { const r = p[j], g = p[j + 1], b = p[j + 2], l = 0.3 * r + 0.59 * g + 0.11 * b, mx = Math.max(r, g, b), sat = mx ? (mx - Math.min(r, g, b)) / mx : 0, k = sat > 0.25 ? 0.82 : 0.2, q = 1.25 + l / 500; p[j] = (r + (l * 0.92 - r) * k) * q; p[j + 1] = (g + (l * 0.9 - g) * k) * q; p[j + 2] = (b + (l * 1.08 - b) * k) * q; }
    x.putImageData(d, 0, 0);
  });
}
IMP.alts = [1, 0, -1]; PUG.alts = [0, 1, -1];
IMP.after = (c, m) => { if (G3.model) G3.model.tex = qtTex(c, m, IMP); };
PUG.after = (c, m, G) => {
  if (G3.model) G3.model.tex = qtTex(c, m, PUG);
  const f = c.f, mv = f && f.state === 'attack' && f.move;                       // caillou ramassé : il grossit dans sa main tant que spécial est tenu
  if (mv && mv.projGrow && f.mt >= 6 && f.mt < mv.proj.at) {
    const k = (f.charge || 0) / (mv.chargeMax || 60), r = mv.proj.r * (1 + mv.projGrow.r * k) * 0.9 * (c.h / f.ch.h) * clamp((f.mt - 5) / 6, 0.3, 1), p = g3jointAt(m, 'hand_l', G);
    g3ball([p[0], p[1] + r * 0.7, p[2]], [r, r * 0.85, r], '#9a9488', { ol: 0.9 }); g3ball([p[0] - r * 0.3, p[1] + r * 1.05, p[2] + r * 0.5], r * 0.4, '#c3bdb0', { ol: 0 });
  }
};
