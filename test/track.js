// Trajectoire des os d'une animation, en unités du jeu (x vers l'avant, y vers le haut).  node test/track.js <perso> <animation> <début> <fin> [pas] [lacet] [bascule]
const { chromium } = require('playwright');
const path = require('path');
const [ID, CLIP, A0, A1] = [process.argv[2], process.argv[3], +process.argv[4], +process.argv[5]], STEP = +process.argv[6] || 1, YAW = process.argv[7] === undefined ? 1.05 : +process.argv[7], PITCH = +process.argv[8] || 0, RAMP = +process.env.RAMP || 0;
(async () => {
  const browser = await chromium.launch(); const page = await browser.newPage();
  await page.goto('file://' + path.resolve(__dirname, '../index.html')); await page.waitForTimeout(300);
  const kind = await page.evaluate(id => window.__dbg.CHARS[id].look.kind, ID);
  await page.evaluate(k => { window.__dbg.g3model(k); }, kind); await page.waitForTimeout(900);
  const rows = await page.evaluate(({ id, clip, a0, a1, step, yaw, pitch, kind, ramp }) => {
    const D = window.__dbg, m = D.g3model(kind), h = D.CHARS[id].h, out = [], J = ['Hips', 'Head', 'LeftArm', 'LeftHand', 'RightArm', 'RightHand', 'LeftFoot', 'RightFoot'].filter(n => m.id[n] !== undefined);
    for (let fi = a0; fi <= a1 + 1e-6; fi += step) {
      const A = { clip, f: fi, yaw, pitch, ramp }, pose = D.g3pose(m, clip, fi, null, false, ramp), hip = m.an.tr[0] * 3, c = m.an.clips[clip]; pose.t[hip] -= c.t[0]; pose.t[hip + 2] -= c.t[2];
      const G = D.gorG(h, Object.assign({}, A, { ax: 0, az: 0 }), m); D.g3poseApply(m, pose, G, D.GOR);
      out.push(fi.toFixed(1).padStart(5) + '  ' + J.map(n => { const p = D.g3jointAt(m, n, G); return n.replace('Left', 'L').replace('Right', 'R').padEnd(6) + String(Math.round(p[0])).padStart(4) + ',' + String(Math.round(p[1])).padStart(3) + ',' + String(Math.round(p[2])).padStart(3); }).join(' | '));
    }
    return out;
  }, { id: ID, clip: CLIP, a0: A0, a1: A1, step: STEP, yaw: YAW, pitch: PITCH, kind, ramp: RAMP });
  console.log(rows.join('\n')); await browser.close();
})();
