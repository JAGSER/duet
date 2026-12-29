// Воздушный футбол: стадион в зелёной чаше, ворота-амбары, болельщики на склонах.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { VC, tint, cyl, ico } from './zveri.js';
const PI = Math.PI, V = (x, y, z) => new THREE.Vector3(x, y, z), C = h => new THREE.Color(h);
const clamp = (v, a, b) => v < a ? a : v > b ? b : v, lerp = (a, b, t) => a + (b - a) * t, ss = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); }, rand = (a, b) => a + (b - a) * Math.random();
export const GX = 122, GW = 15, GH = 20, GD = 24, FL = 8; // линия ворот, полуширина, высота, глубина, уровень поля
const riverX = z => 7 * Math.sin(z * .021) + 16 * Math.sin(z * .009) * ss(90, 200, Math.abs(z)), VZ = -178, VX0 = Math.round(riverX(VZ));
const el = (x, z) => Math.hypot(x / 150, z / 94);
const flats = [[VX0 - 80, VZ, 12, 35, 24], [VX0 + 80, VZ, 9, 34, 17], [-196, 138, 34, 16, 30], [200, 140, 34, 14, 30], [214, -128, 30, 18, 30], [-212, -118, 22, 20, 30], [-262, 10, 16, 22, 36], [268, 20, 16, 20, 36]];
const fields = [[-250, 78, 50, 46, .3, 0], [-262, -66, 48, 50, -.2, 1], [262, 86, 46, 50, .1, 3], [256, -70, 44, 46, .3, 2], [-110, 232, 66, 44, .1, 1], [120, 236, 70, 40, -.1, 0], [-120, -252, 60, 40, .2, 2], [140, -246, 64, 42, -.2, 1]]
  .map(f => ({ x: f[0], z: f[1], w: f[2], d: f[3], a: f[4], c: ['#e7bf52', '#a779c9', '#9ccb4f', '#d9854f'][f[5]], s: ['#cf9f38', '#7f55ab', '#78ab38', '#b96a3b'][f[5]], k: f[5] }));
const roads = [[[-196, 100], [-196, 176]], [[-232, 138], [-160, 138]], [[200, 104], [200, 178]], [[164, 140], [238, 140]], [[-196, 176], [-150, 210], [-60, 206]], [[200, 178], [150, 212], [70, 206]]];
function relief({ noise, fbm }) { return (x, z) => {
  const r = Math.hypot(x, z); let h = 8 + (fbm(x * .011 + 91, z * .011 + 33) - .42) * 44; h = Math.max(h, 4 + h * .25);
  for (const f of flats) { const d = Math.hypot(x - f[0], z - f[1]); if (d < f[2] + f[4]) h = lerp(f[3], h, ss(f[2], f[2] + f[4], d)); }
  const e = el(x, z); if (e < 2) { const rim = FL + (25 + 5 * noise(x * .03, z * .03)) * ss(1, 1.42, e); h = lerp(rim, h, ss(1.44, 1.98, e)); }
  const q = Math.max(Math.abs(z) - 25, Math.abs(x) - GX - GD - 6); if (Math.abs(x) > 90 && q < 9) h = lerp(FL, h, ss(0, 9, q));
  const dr = Math.abs(x - riverX(z)); if (dr < 27) h = lerp(-11, h, ss(7, 27, dr));
  if (r > 315) { const m = ss(315, 455, r); h += m * (45 + 120 * fbm(x * .017 + 3, z * .017 + 17)) * (dr < 60 ? ss(20, 60, dr) : 1); } return h; }; }
function paint(t) { // стриженая трава полосами и белая разметка
  t.save(); t.beginPath(); t.ellipse(0, 0, 143, 88, 0, 0, 7); t.clip(); for (let i = -12; i < 12; i++) { t.fillStyle = i % 2 ? '#8fcf4e' : '#7cbd42'; t.fillRect(i * 12, -90, 12, 180); } t.restore();
  t.strokeStyle = '#fbfff2'; t.lineWidth = 1.5; t.lineJoin = 'round'; t.beginPath(); t.roundRect(-GX, -74, GX * 2, 148, 26); t.stroke(); t.beginPath(); t.arc(0, 0, 40, 0, 7); t.stroke();
  for (const s of [1, -1]) { t.strokeRect(s > 0 ? GX - 34 : -GX, -34, 34, 68); t.beginPath(); t.arc(s * (GX - 34), 0, 14, s > 0 ? PI / 2 : -PI / 2, s > 0 ? PI * 1.5 : PI / 2); t.stroke(); t.fillStyle = '#e3cf98'; t.beginPath(); t.ellipse(s * GX, 0, 11, 17, 0, 0, 7); t.fill(); }
}
export const LAND = { riverX, flats, fields, roads, relief, R: (x, z) => Math.hypot(x, z), SZ: 1000, WX: 1, VX0, VZ, paint, plaza: [-196, 138, 9], bal: [[-120, 104, -118, '#ef5b3c', '#fff1cf'], [130, 112, -128, '#1c9fa8', '#ffe08a'], [-150, 118, 150, '#8a5bb0', '#ffd0c0'], [120, 106, 160, '#f2b632', '#fff6e2']], walk: [[-196, 104, -196, 172], [200, 106, 200, 174], [-228, 138, -164, 138]], boat: [215, 40], tractor: 0 };

export function place(X) {
  const { Site, H, rr, occ, trees } = X;
  X.viaduct(VX0, VZ, 0); X.windmill(-262, 10, 1.7, '#d5583a'); X.windmill(268, 20, -1.7, '#3f7f8c'); X.windmill(-212, -118, .9, '#e0a63a'); X.barn(214, -128, .7, '#c5432f');
  let i = 0; for (const [cx, cz] of [[-196, 138], [200, 140]]) for (const z of [-26, 0, 26]) for (const s of [1, -1]) if (z) X.house(cx + s * (15 + rr(0, 2)), cz + z, -s * PI / 2, i++); for (const [cx, cz] of [[-196, 138], [200, 140]]) X.waterTower && cx > 0 && X.waterTower(cx + 44, cz - 36, .4);
  for (let x = -120; x <= 120; x += 40) occ.push([x, 0, 104]); for (const s of [1, -1]) occ.push([s * 150, 0, 46]);
  /* деревья венцом по гребню чаши */
  for (let k = 0; k < 74; k++) { const a = k / 74 * 2 * PI + rr(-.03, .03), e = rr(1.46, 1.62), x = Math.cos(a) * 150 * e, z = Math.sin(a) * 94 * e; if (Math.abs(x - riverX(z)) < 34 || Math.abs(z) < 30) continue; trees.push([k % 5 === 0 ? 3 : k % 3 === 0 ? 1 : k % 3 === 1 ? 0 : 2, x, z, rr(1.1, 1.7)]); }
  /* твёрдые стены ворот: их же видит камера и звери */
  for (const s of [1, -1]) { const S = new Site(s * GX, 0, s > 0 ? PI / 2 : -PI / 2, FL); for (const e of [1, -1]) S.box(1.6, GH, GD, e * (GW + .8), GH / 2, GD / 2, 0); S.box(GW * 2 + 3, GH, 1.6, 0, GH / 2, GD, 0); S.box(GW * 2 + 5, 3, GD + 1, 0, GH + 1.6, GD / 2, 0); S.box(GW * 1.3, 8, GD + 1, 0, GH + 6, GD / 2, 0); }
}

export function pole(X) {
  const { H, scene, puff, snd, splash, camera, rr, animals } = X, tasks = [];
  const box = (w, h, d, x, y, z, c) => tint(new THREE.BoxGeometry(w, h, d).translate(x, y, z), c), sp = (r, x, y, z, c, a = 1, b = 1, d = 1) => tint(ico(r, 1).scale(a, b, d).translate(x, y, z), c), cone = (r, h, x, y, z, c, m = 6) => tint(new THREE.ConeGeometry(r, h, m).translate(x, y, z), c);
  const B = new THREE.Matrix4(), M1 = new THREE.Matrix4(), M2 = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(), p0 = V(), s0 = V(), O3 = [0, 0, 0], d0 = V();
  function crowd(parts, n) { const ms = parts.map(([g]) => { const m = new THREE.InstancedMesh(g, VC, n); m.frustumCulled = false; m.receiveShadow = true; scene.add(m); return m; });
    return { ms, set(i, p, yaw, s, rots = [], pitch = 0, roll = 0) { Q.setFromEuler(E.set(pitch, yaw, roll, 'YXZ')); B.compose(p, Q, s0.set(s, s, s)); ms.forEach((m, k) => { const o = parts[k][1]; if (!o) return m.setMatrixAt(i, B); M1.makeRotationFromEuler(E.set(...(rots[k] || O3), 'XYZ')); M1.setPosition(...o); m.setMatrixAt(i, M2.multiplyMatrices(B, M1)); }); }, done() { for (const m of ms) m.instanceMatrix.needsUpdate = true; }, tint(i, c) { for (const m of ms) m.setColorAt(i, C(c)); } }; }
  const far = (x, z, d) => (camera.position.x - x) ** 2 + (camera.position.z - z) ** 2 > d * d;
  const wing = (s, c, l = .8, w = .55) => tint(ico(.5, 1).scale(l, .12, w).translate(s * l * .5, 0, 0), c);

  /* стая: сидит на своих местах, при пролёте разлетается, потом возвращается */
  function flock(o) {
    const A = o.homes.map(h => ({ h, p: h.clone(), v: V(), st: 0, t: 0, a: rr(0, 6), k: rr(0, 6) })), Cr = crowd(o.parts, A.length), c = o.homes.reduce((a, b) => a.add(b), V()).divideScalar(A.length); let rad = 0; A.forEach((b, i) => { rad = Math.max(rad, b.h.distanceTo(c)); if (o.cols) Cr.tint(i, o.cols[i % o.cols.length]); }); let quiet = 0, awake = true;
    tasks.push((dt, t) => { const f = far(c.x, c.z, rad + 300); if (f) { if (awake) Cr.ms.forEach(m => m.visible = false); awake = false; return; } if (!awake) Cr.ms.forEach(m => m.visible = true); awake = true; quiet -= dt; const L = animals().filter(a => !(a.out > 0) && a.p.distanceTo(c) < rad + 60); let scare = 0;
      A.forEach((b, i) => {
        if (b.st === 0) { for (const a of L) { const d = a.p.distanceTo(b.p); if (d < o.R) { b.st = 1; b.t = rand(...o.fly); d0.copy(b.p).sub(a.p).normalize(); b.v.copy(d0).multiplyScalar(rand(5, 10) * (o.sp || 1)).addScaledVector(a.f, a.sp * rand(.15, .45)); b.v.y = Math.abs(b.v.y) * .4 + rand(...o.up); if (++scare < 9) for (let k = 0; k < 2; k++) puff(b.p, o.fe[k % o.fe.length], { v: 5, l: rand(.8, 1.5), s: rand(.35, .7), g: 2.4, gr: 0 }); break; } } }
        else if (b.st === 1) { b.t -= dt; b.v.y -= (o.g || 0) * dt; if (o.lift) { b.v.multiplyScalar(Math.exp(-.35 * dt)); b.v.y += (b.h.y + o.lift - b.p.y) * .5 * dt; const s = Math.sin(b.k) * .9 * dt, vx = b.v.x; b.v.x += b.v.z * s; b.v.z -= vx * s; if (b.v.lengthSq() < 90) b.v.multiplyScalar(1 + dt); } b.p.addScaledVector(b.v, dt); const g = Math.max(H(b.p.x, b.p.z), 0) + .1; if (b.p.y < g) { b.p.y = g; b.v.multiplyScalar(.4); b.v.y = o.g ? rand(1, 4) : 4; } if (b.t <= 0) b.st = 2; }
        else { d0.copy(b.h).sub(b.p); const l = d0.length(), v = (o.g ? 6 : 13) * dt; if (l < v + .1) { b.p.copy(b.h); b.st = 0; b.v.set(0, 0, 0); } else { b.v.lerp(d0.multiplyScalar((o.g ? 6 : 13) / l), Math.min(1, 2.5 * dt)); b.p.addScaledVector(b.v, dt); if (o.g) b.p.y = Math.max(H(b.p.x, b.p.z) + .1 + Math.abs(Math.sin(t * 9 + i)) * .25, b.p.y - 5 * dt * (l > 3 ? 1 : 0)); } }
        const fl = b.st === 1 || b.st === 2 && !o.g; if (b.v.x || b.v.z) b.a = Math.atan2(b.v.x, b.v.z); else if (Math.random() < dt * .25) b.a += rand(-1, 1);
        const w = fl ? Math.sin(t * (o.fq || 26) + i * 2) * .95 : 0, pk = b.st ? 0 : Math.max(0, Math.sin(t * 2.2 + i * 1.7)) ** 3; d0.copy(b.p); if (!b.st && o.bob) d0.y += Math.sin(t * 1.8 + i) * .1; Cr.set(i, d0, b.a, o.s, [0, [0, 0, fl ? w : -1.1], [0, 0, fl ? -w : 1.1], [o.g || o.peck ? pk * .9 : 0, 0, 0]], fl ? clamp(-b.v.y * .03, -.5, .5) : 0);
      }); Cr.done(); if (scare && quiet <= 0) { quiet = .5; const p = c.clone(); o.voice(p, scare); } }); return A;
  }
  const bird = (body, head, wc, l, w) => [[mergeGeometries(body)], [wing(1, wc, l, w), [.28, .75, 0]], [wing(-1, wc, l, w), [-.28, .75, 0]], [mergeGeometries(head), [0, .95, .5]]];
  const st = { e: 0, go: [0, 0], ex: 0 };
  /* ворота-амбары: синий и красный */
  const goals = [-1, 1].map((s, n) => {
    const A = n ? '#cf4632' : '#2f86b5', D = n ? '#a93a28' : '#246a92', W = '#fbf3e0', L = [], b = (w, h, d, x, y, z, c, r) => { const g = new THREE.BoxGeometry(w, h, d); if (r) g.applyMatrix4(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(...r))); L.push(tint(g.translate(x, y, z), c)); };
    for (const e of [1, -1]) {
      b(1.6, GH, GD, e * (GW + .8), GH / 2, GD / 2, A); for (let k = 0; k < 6; k++) b(.4, GH, .5, e * (GW + 1.7), GH / 2, 2 + k * 4, D);
      b(2.6, GH + .4, 2.2, e * (GW + .6), GH / 2, -.2, W); const a = e * -.42; b(13, GH - 2, .6, e * (GW + 7.4), GH / 2 - .6, -3, A, [0, a, 0]); for (const q of [1, -1]) b(21, 1, .4, e * (GW + 7.4), GH / 2 - .6, -3.45, W, [0, a, q * .92]); for (const y of [-.44, .44]) b(13, 1, .4, e * (GW + 7.4), GH / 2 - .6 + y * GH, -3.45, W, [0, a, 0]);
      for (let k = 0; k < 3; k++) { b(4.4, 3.6, 5, e * (GW - 2.6), 1.8, 7 + k * 6, '#e5bd4f'); if (k) b(3.6, 3, 4.4, e * (GW - 2.4), 5, 7 + k * 6, '#d9ad3e'); }
    }
    b(GW * 2 + 3, GH, 1.6, 0, GH / 2, GD, D); b(GW * 2 + 5, 2.4, 2.4, 0, GH + .6, -.2, W);
    for (let k = 0; k <= 10; k++) b(.18, GH, .18, -GW + k * 3, GH / 2, GD - 1.2, '#ffffff'); for (let k = 0; k <= 6; k++) b(GW * 2, .18, .18, 0, k * 3.2 + .4, GD - 1.2, '#ffffff'); // сетка
    const hw = GW + 2, rise = 13, a = Math.atan2(rise, hw), len = Math.hypot(rise, hw) + 3; for (const e of [1, -1]) b(len, 1, GD + 5, e * (hw / 2 + .9), GH + 1.6 + rise / 2 - .6, GD / 2 - .6, '#5d6672', [0, 0, -e * a]); b(1.4, 1, GD + 5.4, 0, GH + rise + 2.2, GD / 2 - .6, '#4b535e');
    const T = new THREE.BufferGeometry(); T.setAttribute('position', new THREE.Float32BufferAttribute([hw, 0, 0, -hw, 0, 0, 0, rise, 0, -hw, 0, GD, hw, 0, GD, 0, rise, GD], 3)); T.computeVertexNormals(); L.push(tint(T.translate(0, GH + 1.4, 0), A));
    L.push(tint(cyl(3.4, 3.4, .8, 24).rotateX(PI / 2).translate(0, GH + 6.4, -.3), W), tint(cyl(2.7, 2.7, 1, 24).rotateX(PI / 2).translate(0, GH + 6.4, -.4), '#3d2a25')); for (const y of [0, 1]) L.push(tint(new THREE.BoxGeometry(y ? .5 : 5.4, y ? 5.4 : .5, .4).translate(0, GH + 6.4, -.95), W));
    const m = new THREE.Mesh(mergeGeometries(L.map(g => { g = g.index ? g.toNonIndexed() : g; for (const k in g.attributes) if (!/^(position|normal|color)$/.test(k)) g.deleteAttribute(k); return g; })), VC); m.position.set(s * GX, FL - .05, 0); m.rotation.y = s > 0 ? PI / 2 : -PI / 2; m.castShadow = m.receiveShadow = true; scene.add(m);
    const box = (x0, x1, y0, y1, z1) => ({ x0: Math.min(s * x0, s * x1), x1: Math.max(s * x0, s * x1), y0: FL + y0, y1: FL + y1, z0: -z1, z1 }), sd = (e) => ({ ...box(GX - 1, GX + GD, 0, GH + 1, 0), z0: Math.min(e * GW, e * (GW + 2.4)), z1: Math.max(e * GW, e * (GW + 2.4)) });
    return { s, m, c: V(s * GX, FL + GH * .5, 0), boxes: [sd(1), sd(-1), box(GX + GD - 1.5, GX + GD + 2, 0, GH, GW + 2), box(GX - 1.6, GX + GD + 2, GH - .4, GH + 4, GW + 2.4), box(GX - 1, GX + GD + 2, GH + 4, GH + 10, GW * .62)] };
  });
  const ringM = new THREE.MeshBasicMaterial({ color: '#fff', transparent: true, opacity: .5, depthWrite: false });
  /* болельщики: коровы, овцы, свиньи рядами на склонах, прыгают от радости */
  const q4 = (b, h, l) => mergeGeometries([...b, ...h, ...[1, -1].flatMap(x => [1, -1].map(z => box(.34, 1.1, .34, x * .5, .55, z * .8, l)))]), mug = (c, n, y = 2.3) => [sp(.62, 0, y, 1.35, c, .95, .95, 1.05), sp(.36, 0, y - .16, 1.95, n, 1.15, .8, .7), sp(.13, .28, y + .22, 1.86, '#1b1b22'), sp(.13, -.28, y + .22, 1.86, '#1b1b22')];
  const fans = [q4([sp(1, 0, 1.75, 0, '#fdf9f0', .95, .9, 1.45), sp(.5, .62, 2, .4, '#7d4a32', .6, 1, 1), sp(.5, -.6, 1.9, -.4, '#7d4a32', .6, 1, 1)], [...mug('#fdf9f0', '#f5b9b6'), box(1.5, .14, .14, 0, 2.9, 1.2, '#f1e2c0')], '#e9dfd0'), q4([[0, 1.8, 0, 1], [.45, 2, .6, .6], [-.45, 2, -.4, .6], [.4, 2, -.7, .6], [-.4, 1.9, .6, .6]].map(a => sp(a[3], a[0], a[1], a[2], '#fff8e8')), mug('#4b3b3a', '#5d4a48', 2.2), '#4b3b3a'), q4([sp(1, 0, 1.6, 0, '#f3a3ad', .9, .85, 1.35)], [...mug('#f3a3ad', '#ffc3c8', 2.05), cone(.2, .5, .36, 2.75, 1.2, '#e88b98', 4), cone(.2, .5, -.36, 2.75, 1.2, '#e88b98', 4)], '#e88b98')];
  { const L = [[], [], []]; for (let row = 0; row < 5; row++) { const e = 1.1 + row * .068, n = 58; for (let k = 0; k < n; k++) { const a = (k + (row % 2) * .5) / n * 2 * PI, x = Math.cos(a) * 150 * e, z = Math.sin(a) * 94 * e; if (Math.abs(z) < 40 || Math.abs(x - riverX(z)) < 27 || rr(0, 1) < .12) continue; L[(k * 7 + row * 3) % 3].push({ x, z, y: H(x, z) - .15, a: Math.atan2(-x, -z), s: rr(1.35, 1.75), k: rr(0, 6), side: x < 0 ? 0 : 1 }); } }
    const sc = ['#2f86b5', '#cf4632'], Cs = fans.map((g, i) => crowd([[g]], L[i].length)), fg = mergeGeometries([box(.14, 3.6, .14, 0, 1.8, 0, '#a5734c'), tint(new THREE.PlaneGeometry(2.3, 1.4, 3, 1).translate(1.2, 2.9, 0), '#ffffff')]), FA = L.flat().filter((_, i) => i % 5 === 0), Fl = crowd([[fg]], FA.length); Fl.ms[0].material = VC.clone(); Fl.ms[0].material.side = THREE.DoubleSide; FA.forEach((o, i) => Fl.tint(i, sc[o.side]));
    let ac = 0; tasks.push((dt, t) => { ac += dt; const joy = st.e; if (ac < (joy > .1 ? 0 : .05)) return; ac = 0; L.forEach((A, i) => { A.forEach((o, j) => { const w = Math.max(joy * (st.team === undefined || st.team === o.side ? 1 : .2), .12 * Math.max(0, Math.sin(t * .7 - o.x * .02)) ** 6), h = Math.abs(Math.sin(t * 8.5 + o.k)) * w * 2.6; p0.set(o.x, o.y + h, o.z); Cs[i].set(j, p0, o.a + Math.sin(t * 1.3 + o.k) * .2, o.s, [], -h * .1); }); Cs[i].done(); }); FA.forEach((o, i) => { p0.set(o.x + Math.cos(o.a) * 1.8, o.y, o.z - Math.sin(o.a) * 1.8); Fl.set(i, p0, o.a + PI / 2, 1.4, [], 0, Math.sin(t * (2 + joy * 7) + o.k) * (.16 + joy * .5)); }); Fl.done(); }); }
  /* куры живут в воротах: от гола разлетаются */
  for (const s of [-1, 1]) { const L = []; for (let i = 0; i < 16; i++) { const e = i % 2 ? 1 : -1; L.push(V(s * (GX + 7 + (i >> 1) * 2.1), FL + (i % 4 < 2 ? 3.7 : 6.7), e * (GW - 2.5 + rr(-.6, .6)))); } for (let i = 0; i < 6; i++) L.push(V(s * (GX + rr(12, 20)), FL + .1, rr(-8, 8)));
    flock({ homes: L, R: 12, fly: [2, 4], up: [9, 17], g: 13, s: 1.35, fe: ['#ffffff', '#fff1d0', '#d9a066'], cols: ['#ffffff', '#ffffff', '#c98a52', '#f0c88a'], parts: bird([sp(.62, 0, .72, 0, '#ffffff', .85, .85, 1.15), tint(new THREE.ConeGeometry(.42, .9, 5).rotateX(-.9).translate(0, 1.15, -.65), '#ffffff')], [sp(.3, 0, .25, .1, '#ffffff'), box(.1, .3, .4, 0, .58, .1, '#e23b2e'), tint(new THREE.ConeGeometry(.1, .3, 5).rotateX(PI / 2).translate(0, .22, .48), '#f0a52e')], '#ffffff', .95, .6), voice: p => { snd(['hen1', 'hen2', 'hen3'], p, 1); setTimeout(() => snd(['hen1', 'hen2', 'hen3'], p, .9), 170); snd('flap', p, .9); } }); }
  /* мячи */
  const F = (1 + Math.sqrt(5)) / 2, foot = tint(new THREE.IcosahedronGeometry(1, 10), '#ffffff'), beach = foot.clone(), melon = foot.clone(); for (const g of [foot, beach, melon]) { const P = g.attributes.position; g.computeVertexNormals(); for (let i = 0; i < P.count; i++) { p0.fromBufferAttribute(P, i).normalize(); g.attributes.normal.setXYZ(i, p0.x, p0.y, p0.z); } }
  const pum = mergeGeometries([...Array.from({ length: 10 }, (_, i) => tint(ico(.62, 2).scale(.62, 1.22, .75).rotateY(-i * PI / 5).translate(Math.cos(i * PI / 5) * .55, 0, Math.sin(i * PI / 5) * .55), i % 2 ? '#ee7f28' : '#f79440')), tint(cyl(.12, .2, .5, 7).translate(0, .9, 0), '#5b7f33')]);
  const kinds = [{ g: foot, R: 4.3, G: 15, e: .74, dr: .2, pw: 1, n: '' }, { g: beach, R: 6, G: 8, e: .86, dr: .55, pw: 1.08, n: 'Пляжный мяч: лёгкий!' }, { g: pum, R: 5, G: 24, e: .5, dr: .16, pw: .92, n: 'Тыква: тяжёлая!' }, { g: melon, R: 4.6, G: 18, e: .62, dr: .12, pw: 1.1, n: 'Арбуз: быстрый!' }];
  const skin = { value: 0 }, ball = new THREE.Mesh(foot, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .5, transparent: true })); scene.add(ball); // узор считается в шейдере, поэтому края ровные вблизи
  ball.material.onBeforeCompile = s => { s.uniforms.sk = skin; s.vertexShader = 'varying vec3 vB;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vB=position;'); s.fragmentShader = 'varying vec3 vB;uniform float sk;\n' + s.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
    {vec3 n=normalize(vB);float a=atan(n.z,n.x);if(sk<.5){vec3 b=abs(n);float f=${F.toFixed(5)},l=inversesqrt(1.+f*f);float m=max(max(b.x+f*b.y,b.y+f*b.z),b.z+f*b.x)*l;float w=fwidth(m)+.002;diffuseColor.rgb=mix(vec3(1.),vec3(.018,.028,.04),smoothstep(.93-w,.93+w,m));
      float m2=min(min(b.x+f*b.y,b.y+f*b.z),b.z+f*b.x);}
    else if(sk<1.5){float k=floor((a+3.14159)/1.0472);vec3 c=mod(k,2.)>.5?vec3(1.):k<1.?vec3(1.,.1,.11):k<3.?vec3(1.,.56,.05):vec3(.05,.45,.68);float e=abs(fract((a+3.14159)/1.0472)-.5);c=mix(c,vec3(1.),smoothstep(.985,.992,abs(n.y)));diffuseColor.rgb=c;}
    else if(sk>2.5){float q=sin(a*9.+sin(n.y*9.)*.5+sin(n.y*23.+a*3.)*.35),w=fwidth(q)+.02;diffuseColor.rgb=mix(vec3(.27,.63,.1),vec3(.03,.2,.045),smoothstep(-w,w,q-.1));}}`); };
  const sh = new THREE.Mesh(new THREE.CircleGeometry(1, 28).rotateX(-PI / 2), new THREE.MeshBasicMaterial({ color: '#10231a', transparent: true, opacity: .38, depthWrite: false })), hoop = new THREE.Mesh(new THREE.RingGeometry(1.12, 1.3, 40).rotateX(-PI / 2), ringM); sh.renderOrder = hoop.renderOrder = 2; scene.add(sh, hoop);
  const slots = [[-60, 24, 52], [60, 24, -52], [0, 32, 60], [0, 32, -60], [-88, 20, -46], [88, 20, 46], [-34, 40, 0], [34, 40, 0]].map(([x, y, z]) => ({ x, y: FL + y, z }));
  const q0 = { i: 0, x: 0, y: 30, z: 0, tx: 1, tz: 0, yaw: PI / 2, u: 0, fl: FL, slope: 0, w: 60 };
  return { goals, kinds, skin, ball, sh, hoop, slots, st, riverX, main: [q0], N: 1, L: 1, at: () => q0, near: () => ({ q: q0, lat: 0, al: 0 }), zone: () => '', gust: () => false, grot: () => false, soon: () => false,
    R: (x, z) => 298 * Math.hypot(x / 176, z / 118),
    joy(team, k = 1) { st.team = team; st.e = k; st.ex = 3.6; },
    update(dt, t) { st.ex -= dt; if (st.ex < 0) st.e = Math.max(0, st.e - dt * .6); for (const g of goals) { const k = g.w = Math.max(0, (g.w || 0) - dt * 1.1); g.m.scale.set(1 + Math.sin(k * 26) * .05 * k, 1 - Math.sin(k * 26) * .13 * k, 1 + Math.sin(k * 26) * .05 * k); } for (const f of tasks) f(dt, t); } };
}
