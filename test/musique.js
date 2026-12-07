// node test/musique.js — relit les partitions de src/music.js : longueurs, caractères, et notes tenues qui frotteraient contre l'accord.
const fs = require('fs'), path = require('path'), vm = require('vm');
vm.runInThisContext(fs.readFileSync(path.join(__dirname, '../src/music.js'), 'utf8') + '\n;globalThis.__m={TRACKS,FIGHT_TRACKS,SCALES,chordOf,melNote,trackBars,Music};');
const { TRACKS, FIGHT_TRACKS, chordOf, melNote, trackBars, Music } = globalThis.__m;
let fails = 0; const ok = (n, c, i) => { if (!c) fails++; console.log((c ? '  ok   ' : '  ÉCHEC ') + n + (i !== undefined ? '  → ' + i : '')); };
const NAMES = ['do', 'do#', 'ré', 'mib', 'mi', 'fa', 'fa#', 'sol', 'sol#', 'la', 'sib', 'si'];
for (const id in TRACKS) {
  const tr = TRACKS[id], bad = [], clash = []; let notes = 0, strong = 0, strongIn = 0, lo = 999, hi = 0;
  for (const k of ['bass', 'arp', 'kick', 'snare', 'hat']) if (tr[k].length !== 16) bad.push(k + ' : ' + tr[k].length + ' cases');
  for (const p in tr.parts) { const part = tr.parts[p];
    if (part.mel && part.mel.length !== part.ch.length) bad.push(p + ' : ' + part.mel.length + ' mesures de mélodie pour ' + part.ch.length + ' accords');
    part.ch.forEach((cn, i) => {
      let ch; try { ch = chordOf(cn); } catch (e) { bad.push(p + ' accord ' + cn); return; }
      const m = part.mel && part.mel[i]; if (!m) return;
      if (m.length !== 16) bad.push(`${p}${i + 1} : ${m.length} cases`);
      if (!/^[1-7a-gT-Z.\-]+$/.test(m)) bad.push(`${p}${i + 1} : caractère inconnu`);
      if (m[0] === '-') bad.push(`${p}${i + 1} : commence par une tenue`);
      const pcs = ch.tones.map(t => (ch.root + t) % 12);
      for (let s = 0; s < 16; s++) { const n = melNote(tr, m[s]); if (n === null) continue; notes++; lo = Math.min(lo, n); hi = Math.max(hi, n);
        let len = 1; while (s + len < 16 && m[s + len] === '-') len++;
        const pc = n % 12, inCh = pcs.includes(pc);
        if (s % 8 === 0) { strong++; if (inCh) strongIn++; }
        // une note tenue (une noire ou plus) un demi-ton au-dessus d'une note de l'accord : c'est la dissonance qui s'entend comme une fausse note
        if (len >= 4 && !inCh && pcs.some(q => (pc - q + 12) % 12 === 1)) clash.push(`${p}${i + 1} (${cn}) : ${NAMES[pc]} tenu`);
      }
    });
  }
  const bars = trackBars(tr), secs = bars.length * 16 * 15 / tr.bpm;
  ok(`${id} « ${tr.name} » : partition bien formée`, !bad.length, bad.join(' ; ') || `${bars.length} mesures, ${secs.toFixed(0)} s avant de boucler, ${notes} notes`);
  ok(`${id} : aucune note tenue qui frotte contre l'accord`, !clash.length, clash.join(' ; ') || undefined);
  ok(`${id} : la mélodie s'appuie sur les accords (temps forts)`, strongIn / strong >= 0.8, Math.round(100 * strongIn / strong) + ' % des temps forts sur une note de l\'accord');
  ok(`${id} : mélodie dans un registre audible sur un téléphone`, lo >= 52 && hi <= 91, `MIDI ${lo} à ${hi}`);
}
ok('cinq morceaux de combat, tous différents du thème des menus', FIGHT_TRACKS.length === 5 && FIGHT_TRACKS.every(i => TRACKS[i] && i !== 'menu'));
{ const seen = new Set(); let rep = 0, prev = null; for (let i = 0; i < 300; i++) { const id = Music.pickFight(); seen.add(id); if (id === prev) rep++; prev = id; }
  ok('tirage au sort : tous les morceaux sortent, jamais deux fois de suite le même', seen.size === 5 && rep === 0, seen.size + ' morceaux, ' + rep + ' répétitions'); }
console.log(fails ? `\n${fails} ÉCHEC(S)` : '\nTout est bon.'); process.exit(fails ? 1 : 0);
