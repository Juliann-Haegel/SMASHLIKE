// Convertit des .fbx en .glb avec three.js (JavaScript pur) : node fbx2glb.mjs <dossier de sortie> <a.fbx> …
// Dépendance : npm i three (hors dépôt). Les modèles viennent des packs CC0 de Quaternius (voir le README, « Crédits des modèles »).
// Le squelette est remis à l'échelle 1 (les FBX de Blender ont un nœud à l'échelle 100 au-dessus des os), le maillage est ramené
// dans le repère du monde et les matrices de repos sont recalculées : le fichier obtenu est lisible par tools/model.py.
import fs from 'node:fs'; import path from 'node:path';
globalThis.window = globalThis; globalThis.self = globalThis;
globalThis.document = { createElementNS: () => ({ addEventListener() {}, removeEventListener() {}, style: {}, set src(v) { this._src = v; } }) };
globalThis.FileReader = class { readAsArrayBuffer(b) { b.arrayBuffer().then(r => { this.result = r; this.onloadend && this.onloadend(); }); } readAsDataURL(b) { b.arrayBuffer().then(r => { this.result = 'data:application/octet-stream;base64,' + Buffer.from(r).toString('base64'); this.onloadend && this.onloadend(); }); } };
const THREE = await import('three');
const { FBXLoader } = await import('three/examples/jsm/loaders/FBXLoader.js');
const { GLTFExporter } = await import('three/examples/jsm/exporters/GLTFExporter.js');
const out = process.argv[2]; fs.mkdirSync(out, { recursive: true });
console.warn = () => {};
const V = () => new THREE.Vector3(), Q = () => new THREE.Quaternion(), M = () => new THREE.Matrix4();
for (const f of process.argv.slice(3)) {
  const name = path.basename(f).replace(/\.fbx$/i, '').replace(/\s+/g, '_');
  try {
    const buf = fs.readFileSync(f); const ab = buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength);
    const obj = new FBXLoader().parse(ab, path.dirname(f) + '/'); obj.updateMatrixWorld(true);
    const mtl = {}; const mf = f.replace(/FBX/g, 'OBJ').replace(/\.fbx$/i, '.mtl');
    if (fs.existsSync(mf)) { let cur = null; for (const l of fs.readFileSync(mf, 'utf8').split('\n')) { const a = l.trim().split(/\s+/); if (a[0] === 'newmtl') cur = a[1]; else if (a[0] === 'Kd' && cur) mtl[cur] = a.slice(1, 4).map(Number); } }
    const tex = new Set(); let tris = 0; const skinned = [], bones = [], rigid = [];
    obj.traverse(o => {
      if (o.isBone) bones.push(o);
      if (!o.isMesh) return;
      (o.isSkinnedMesh ? skinned : rigid).push(o);
      const g = o.geometry; tris += (g.index ? g.index.count : g.attributes.position.count) / 3;
      for (const m of [].concat(o.material)) {
        for (const k of ['map', 'normalMap', 'emissiveMap', 'specularMap', 'alphaMap', 'bumpMap', 'aoMap']) if (m[k]) { if (k === 'map') tex.add(path.basename((m[k].image && m[k].image._src) || m[k].name || '?')); m[k] = null; }
        if (mtl[m.name]) m.color.setRGB(...mtl[m.name]);                    // couleurs des matériaux : celles du .mtl voisin (linéaires)
      }
    });
    let s = 1;
    for (const m of [...skinned, ...rigid]) { const uv = m.geometry.attributes.uv; if (uv) for (let i = 0; i < uv.count; i++) uv.setY(i, 1 - uv.getY(i)); }   // FBX : v vers le haut ; glTF : v vers le bas
    { const seen = new Set(); obj.animations = obj.animations.filter(a => { a.name = a.name.replace(/^.*\|/, ''); if (seen.has(a.name)) return false; seen.add(a.name); return true; }); }
    if (bones.length) {
      // Pieds « à part » (cibles de cinématique inverse, enfants de la racine) : rattachés au tibia, et leurs animations recalculées dans ce repère.
      const byName = Object.fromEntries(bones.map(b => [b.name, b])); const feet = ['L', 'R'].map(k => [byName['Foot' + k], byName['LowerLeg' + k]]).filter(([a, b]) => a && b && a.parent !== b);
      if (feet.length) {
        const mixer = new THREE.AnimationMixer(obj);
        for (const clip of obj.animations) {
          const act = mixer.clipAction(clip); act.play(); const n = Math.max(2, Math.round(clip.duration * 30) + 1), times = [], vals = feet.map(() => []);
          for (let i = 0; i < n; i++) {
            mixer.setTime(i / 30); obj.updateMatrixWorld(true); times.push(i / 30);
            feet.forEach(([ft, leg], k) => { const q = leg.getWorldQuaternion(Q()).invert().multiply(ft.getWorldQuaternion(Q())); vals[k].push(q.x, q.y, q.z, q.w); });
          }
          act.stop(); mixer.uncacheAction(clip);
          clip.tracks = clip.tracks.filter(t => !feet.some(([ft]) => t.name.split('.')[0] === ft.name));
          feet.forEach(([ft], k) => clip.tracks.push(new THREE.QuaternionKeyframeTrack(ft.name + '.quaternion', times, vals[k])));
        }
        mixer.stopAllAction(); feet.forEach(([ft, leg]) => leg.add(ft));
      }
      const top = bones.filter(b => !b.parent.isBone); const sc = V(); top[0].matrixWorld.decompose(V(), Q(), sc); s = sc.x;
      const root = new THREE.Group(); root.name = 'Armature';
      obj.updateMatrixWorld(true);
      const N = new Map();                                                  // repère « monde à l'échelle 1 » de chaque os et de chaque pièce rigide
      const norm = m => { const p = V(), q = Q(), k = V(); m.decompose(p, q, k); return { p: p.multiplyScalar(1 / s), q, k: k.multiplyScalar(1 / s) }; };
      for (const o of [...bones, ...rigid]) N.set(o, norm(o.matrixWorld));
      const relRigid = new Map(rigid.filter(r => N.get(r.parent)).map(r => [r, M().compose(N.get(r.parent).p, N.get(r.parent).q, V().set(1, 1, 1)).invert().multiply(M().compose(N.get(r).p, N.get(r).q, V().set(1, 1, 1)))]));
      for (const m of skinned) m.skeleton.bones.forEach((bn, i) => N.set(bn, norm(M().copy(m.skeleton.boneInverses[i]).invert())));   // pose de repos = pose de liaison du maillage
      const topPar = new Map(top.map(b => [b.name, norm(b.parent.matrixWorld)]));
      for (const a of obj.animations) {                                     // pistes des os de tête : exprimées dans le repère de leur ancien parent
        a.tracks = a.tracks.filter(t => !/\.scale$/.test(t.name));
        for (const t of a.tracks) {
          const [bn, prop] = t.name.split('.'); const P = topPar.get(bn); if (!P) continue;
          const v = t.values;
          if (prop === 'position') for (let i = 0; i < v.length; i += 3) { const p = V().set(v[i], v[i + 1], v[i + 2]).multiplyScalar(P.k.x * s / s).applyQuaternion(P.q).add(P.p); v[i] = p.x; v[i + 1] = p.y; v[i + 2] = p.z; }
          if (prop === 'quaternion') for (let i = 0; i < v.length; i += 4) { const q = P.q.clone().multiply(Q().set(v[i], v[i + 1], v[i + 2], v[i + 3])); v[i] = q.x; v[i + 1] = q.y; v[i + 2] = q.z; v[i + 3] = q.w; }
        }
      }
      for (const b of top) root.add(b);
      const mat = n => M().compose(n.p, n.q, V().set(1, 1, 1));
      const place = (o, k) => {                                             // transformation locale à partir des repères normalisés
        const par = o.parent === root ? M() : mat(N.get(o.parent)); const n = N.get(o); const loc = M().copy(par).invert().multiply(mat(n));
        loc.decompose(o.position, o.quaternion, o.scale); if (k) o.scale.copy(n.k);
      };
      for (const b of bones) place(b, false);
      for (const r of rigid) if (relRigid.get(r)) { relRigid.get(r).decompose(r.position, r.quaternion, r.scale); r.scale.copy(N.get(r).k); } else { const n = N.get(r); root.add(r); r.position.copy(n.p); r.quaternion.copy(n.q); r.scale.copy(n.k); }
      for (const m of skinned) {
        const G = M().makeScale(1 / s, 1 / s, 1 / s).multiply(m.bindMatrix); m.geometry.applyMatrix4(G);
        m.skeleton.boneInverses = m.skeleton.boneInverses.map(bi => mat(norm(M().copy(bi).invert())).invert());
        root.add(m); m.position.set(0, 0, 0); m.quaternion.identity(); m.scale.set(1, 1, 1); m.bindMatrix.identity(); m.bindMatrixInverse.identity(); m.bindMode = 'detached';
      }
      root.animations = obj.animations; root.updateMatrixWorld(true);
      let dev = 0; for (const m of skinned) m.skeleton.bones.forEach((b, i) => { const d = M().copy(b.matrixWorld).multiply(m.skeleton.boneInverses[i]).elements; for (let k = 0; k < 16; k++) dev = Math.max(dev, Math.abs(d[k] - (k % 5 === 0 ? 1 : 0))); });
      const glb = await new Promise((ok, ko) => new GLTFExporter().parse(root, ok, ko, { binary: true, animations: obj.animations, onlyVisible: false }));
      fs.writeFileSync(path.join(out, name + '.glb'), Buffer.from(glb));
      const box = new THREE.Box3(); for (const m of skinned) { m.geometry.computeBoundingBox(); box.union(m.geometry.boundingBox); }
      console.log(name, '|', Math.round(tris), 'tri |', skinned.length, 'peaux', rigid.length, 'rigides |', bones.length, 'os | échelle', s.toFixed(2), '| repos≠pose', dev.toFixed(4), '| boîte', box.min.toArray().map(x => x.toFixed(2)).join(','), '→', box.max.toArray().map(x => x.toFixed(2)).join(','), '|', obj.animations.map(a => a.name.replace(/^.*\|/, '')).join(' '), '|', [...tex].join(','));
    } else {
      const glb = await new Promise((ok, ko) => new GLTFExporter().parse(obj, ok, ko, { binary: true, onlyVisible: false }));
      fs.writeFileSync(path.join(out, name + '.glb'), Buffer.from(glb)); console.log(name, '|', Math.round(tris), 'tri | sans squelette |', [...tex].join(','));
    }
  } catch (e) { console.log('ÉCHEC', name, String(e.stack || e).slice(0, 400)); }
}
