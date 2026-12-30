// Осевая линия трассы: детерминированная функция пути s, позиция копится, кадры хранятся кольцом
import * as THREE from 'three';
export const DS = 5, RING = 2048, NS = 1536, BACK = 2555, W = 19200, KN = 5;
const ss = (a, b, x) => { x = Math.min(1, Math.max(0, (x - a) / (b - a))); return x * x * (3 - 2 * x); };
const s5 = x => { x = Math.min(1, Math.max(0, x)); return x * x * x * (x * (x * 6 - 15) + 10); };
// накопление с плавным разгоном и торможением (r доля разгона): 0..1, середина линейная
const run = (x, r = .16) => { if (x <= 0) return 0; if (x >= 1) return 1; const m = 1 / (1 - r); if (x < r) return m * x * x / (2 * r); if (x > 1 - r) return 1 - m * (1 - x) * (1 - x) / (2 * r); return m * (x - r / 2); };
const win = (x, r = .16) => x <= 0 || x >= 1 ? 0 : ss(0, r, x) * (1 - ss(1 - r, 1, x));
const TAU = Math.PI * 2;
// плавные повороты отрезка: размах и число волн
const SWAY = { esses: [.62, 2], dive: [.46, 2], canyon: [.44, 2], field: [.50, 2], cave: [.30, 1.5], chute: [.60, 2.5], sea: [.34, 1.5] };
export class Track {
  constructor(rnd) {
    this.rnd = rnd; this.ph = [0, 1, 2, 3].map(() => rnd() * TAU);
    this.P = new Float64Array(RING * 3); this.Q = new Float64Array(RING * 4); this.K = new Float64Array(RING * KN);
    this.bl = []; this.hk = []; this.sec = []; this.n = -520; this.p = new THREE.Vector3(); this.last = null; this.kinds = self.__DBG?.kinds?.slice() || [];
    this.tex = new THREE.DataTexture(new Float32Array(NS * 3 * 4), NS, 3, THREE.RGBAFormat, THREE.FloatType);
    this.e = new THREE.Euler(0, 0, 0, 'YXZ'); this.q = new THREE.Quaternion(); this.v = new THREE.Vector3();
  }
  // участок мира собирается из блоков в случайном порядке: два туннеля, прыжок, трюк, прямая
  section(a, b, w) {
    this.sec.push([a, b, w.flat]); if (this.sec.length > 5) this.sec.shift();
    const r = this.rnd, sh = x => { for (let i = x.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [x[i], x[j]] = [x[j], x[i]]; } return x; };
    if (w.flat) { this.base(a, b, w, sh); return; }
    if (!this.kinds.length) this.kinds = sh(['loop', 'helix', 'cork', 'loop2']); let st = this.kinds.pop(); if ((w.up || w.ev) && st !== 'loop2') st = w.ev?.st || (w.up ? 'loop' : st); if (w.ev && st === 'loop2' || w.flat) st = 'loop';
    const B = [{ k: 'tube', l: 2300 }, { k: 'jump', l: 2000 }, { k: st, l: { loop: 2500, loop2: 5200, helix: 4200, cork: 3000 }[st], stunt: 1 }, { k: 'tube', l: 1900 }, { k: w.sea ? 'tube' : 'open', l: 1500 }];
    if (w.flat) B[1] = { k: 'open', l: 900 }; if (w.ev) { B.splice(3, 2, { k: 'show', l: w.ev.l || 4300, pit: w.ev.pit || 0 }); }
    let o; for (let t = 0; t < 40; t++) { o = sh(B.slice()); if (w.ev && (o[0].k === 'show' || o[3].k === 'show')) continue; if (!o.some((q, i) => i && q.k === 'tube' && o[i - 1].k === 'tube') && !(o[0].stunt && a === 0)) break; }
    const sum = o.reduce((x, q) => x + q.l, 0), gap = (b - a - 1500 - sum) / (o.length + 1); let s = a + 700 + Math.max(60, gap);
    for (const q of o) { q.fz = w.flat; q.a = s; q.b = s + q.l; q.d = r() < .5 ? -1 : 1; s = q.b + Math.max(60, gap); if (q.k === 'loop2') { q.k = 'loop'; const e = q.b; q.b = q.a + 2500; q.l = 2500; this.bl.push(q); this.bl.push({ ...q, a: e - 2500, b: e }); continue; } if (q.k === 'jump') { q.g0 = q.a + q.l * .26; q.g1 = q.a + q.l * .74; } this.bl.push(q); }
  }
  // мир на поверхности: восемь разных отрезков в случайном порядке. h: подъёмы и спуски [откуда, длина, высота]
  base(a, b, w, sh) {
    const M = w.id === 14 ? [
      { L: 4500, h: [[0, 620, 11], [3800, 620, -11]], q: [['sea', 520, 3400]] },
      { L: 3300, h: [[0, 650, 60], [2650, 650, -60]], q: [['jump', 650, 2000]] },
      { L: 5300, h: [[100, 2400, 300], [2550, 2700, -300]], q: [['spir', 100, 2400], ['dive', 2560, 2680]] },
      { L: 3200, h: [], q: [['canyon', 200, 2800]] },
      { L: 2500, h: [], q: [['cave', 150, 2200]] },
      { L: 2700, h: [], q: [['loop', 100, 2500]] },
      { L: 3900, h: [[0, 1050, 150], [1050, 2600, -150]], q: [['chute', 1000, 2600]] }] : [
      { L: 3600, h: [[0, 800, 70], [2800, 800, -70]], q: [['esses', 700, 2200]] },
      { L: 3300, h: [[0, 650, 60], [2650, 650, -60]], q: [['jump', 650, 2000]] },
      { L: 5300, h: [[100, 2400, 300], [2550, 2700, -300]], q: [['spir', 100, 2400], ['dive', 2560, 2680]] },
      { L: 1700, h: [], q: [['hang', 100, 1500]] },
      { L: 3000, h: [[0, 950, 90], [2050, 950, -90]], q: [['gate', 950, 1100]] },
      { L: 2700, h: [], q: [['loop', 100, 2500]] },
      { L: 2300, h: [], q: [['run', 50, 2200]] },
      { L: 2900, h: [[0, 600, 40], [2300, 600, -40]], q: [['tube', 300, 2300]] }];
    const pick = self.__DBG?.mod, r = this.rnd; let o; for (let t = 0; t < 40; t++) { o = sh(M.slice()); if (!['run', 'tube', 'hang', 'cave'].includes(o[0].q[0][0])) break; } if (pick !== undefined) o = [M[pick], ...o.filter(m => m !== M[pick])];
    const sum = o.reduce((x, m) => x + m.L, 0), gap = Math.max(40, (b - a - 1600 - sum) / (o.length + 1)); let s = a + 950;
    for (const m of o) { for (const [f, l, dh] of m.h) this.hk.push({ a: s + f, b: s + f + l, dh, mb: s + m.L }); for (const [k, f, l] of m.q) { const q = { k, a: s + f, b: s + f + l, l, d: r() < .5 ? -1 : 1, fz: 1 }; if (k === 'loop' || k === 'spir') q.stunt = 1; if (k === 'jump') { q.g0 = q.a + l * .26; q.g1 = q.a + l * .74; } this.bl.push(q); } s += m.L + gap; }
  }
  // высота дороги над грунтом и её уклон
  // высота дороги над грунтом. На прыжке к профилю h0 добавляется дуга самого трамплина, иначе постройки под разрывом висят в воздухе
  h(s) { let y = this.h0(s); for (const v of this.bl) if (v.fz && v.k === 'jump' && s > v.a && s < v.b) { this.arc(v); const x = (s - v.a) / DS, i = Math.min(Math.floor(x), v.T.length - 2); y += v.T[i] + (v.T[i + 1] - v.T[i]) * (x - i); } return y; }
  // набор высоты на прыжке или петле шагами DS: T отклонение от h0, dy поправка, чтобы в конце вернуться ровно на h0
  arc(v) {
    if (v.T) return; const e = new THREE.Euler().copy(this.e), q = new THREE.Quaternion(), u = new THREE.Vector3(), H = [0]; let h = 0; const n = Math.ceil(v.l / DS), up = z => { const [Y, X, Z, r] = this.ang(z); e.set(X, Y, Z); return u.set(r, 0, -1).applyQuaternion(q.setFromEuler(e)).y; };
    for (let i = 1; i <= n; i++) { h += (up(v.a + (i - 1) * DS) + up(v.a + i * DS)) * DS * .5; H.push(h); }
    v.T = H.map((y, i) => y - H[n] * i / n - (this.h0(v.a + i * DS) - this.h0(v.a)) + (this.h0(v.b) - this.h0(v.a)) * i / n);
  }
  h0(s) { let y = 0; for (const q of this.hk) if (s > q.a) y += q.dh * s5((s - q.a) / (q.b - q.a)); return y; }
  slope(s) { let y = 0; for (const q of this.hk) if (s > q.a && s < q.b) { const x = (s - q.a) / (q.b - q.a); y += q.dh * 30 * x * x * (1 - x) * (1 - x) / (q.b - q.a); } return y; }
  zone(s) { for (const q of this.bl) if (s >= q.a && s <= q.b) return q; return null; }
  drop(s) { while (this.bl.length && this.bl[0].b < s) this.bl.shift(); if (this.hk.length && this.hk[0].mb < s) this.hk = this.hk.filter(q => q.mb >= s); }
  // полёт над разрывом: доля пути и высота над осевой
  air(s) { for (const q of this.bl) if (q.k === 'jump' && s > q.g0 && s < q.g1) { const u = (s - q.g0) / (q.g1 - q.g0); return { u, h: 7 * 4 * u * (1 - u), q }; } return null; }
  tubeAt(s) { let t = 0; for (const q of this.bl) if (q.k === 'tube' && s > q.a - 10 && s < q.b + 10) t = Math.max(t, ss(q.a, q.a + 240, s) * (1 - ss(q.b - 240, q.b, s))); return t; }
  // бобслейный жёлоб: борта поднимаются
  chuteAt(s) { let t = 0; for (const q of this.bl) if (q.k === 'chute' && s > q.a - 10 && s < q.b + 10) t = Math.max(t, ss(q.a, q.a + 260, s) * (1 - ss(q.b - 300, q.b, s))); return t; }
  // 2 там, где дороги нет
  // насколько стены каньона, льда и рифов расступились: на трюках и у порталов совсем, на прыжках наполовину
  wide(s) { let w = 0; for (const [a, b] of this.sec) if (s >= a && s < b) w = Math.max(a ? 1 - ss(60, 460, s - a) : 0, 1 - ss(60, 420, b - s)); for (const q of this.bl) if (q.stunt) w = Math.max(w, ss(q.a - 420, q.a - 70, s) * (1 - ss(q.b + 70, q.b + 420, s))); else if (q.k === 'jump') w = Math.max(w, .34 * ss(q.a - 100, q.a + 400, s) * (1 - ss(q.b - 400, q.b + 100, s))); return w; }
  // 1 жёлоб, меньше: дорога распрямляется в плоскую полосу (мир на поверхности)
  flat(s) { let f = 0; for (const [a, b, w] of this.sec) if (w && s >= a - 500 && s < b) f = Math.max(f, ss(a - 200, a + 300, s) * (1 - ss(b - 420, b - 60, s))); if (!f) return 1; for (const q of this.bl) if (q.k === 'loop' || q.k === 'tube' || q.k === 'chute' || (q.stunt && !q.fz)) f = Math.min(f, 1 - ss(q.a - 260, q.a - 20, s) * (1 - ss(q.b + 20, q.b + 260, s))); return 1 - (.94 - .16 * ss(4, 25, this.h(s))) * f; }
  code(s) { for (const q of this.bl) if (q.k === 'jump' && s >= q.g0 && s <= q.g1) return 2; return 0; }
  ang(s) {
    const p = this.ph; let e = ss(150, 1600, s); let calm = 1; for (const q of this.bl) if (q.k === 'show' || q.k === 'hang' || q.k === 'gate' || q.k === 'run' || q.k === 'canyon' || q.k === 'cave' || q.k === 'sea' || q.k === 'chute') e *= 1 - .9 * ss(q.a - 500, q.a + 350, s) * (1 - ss(q.b - 350, q.b + 500, s)); else if (q.stunt || q.k === 'jump') calm = Math.min(calm, 1 - .75 * win((s - q.a + 200) / (q.l + 400), .1));
    let yaw = e * (.46 * Math.sin(s / 1350 + p[0]) + .19 * Math.sin(s / 430 + p[1]) * calm);
    let pit = e * (.17 * Math.sin(s / 1150 + p[2]) + .10 * Math.sin(s / 400 + p[3])) * calm + .02, roll = 0, dr = 0;
    let dy = e * (.46 / 1350 * Math.cos(s / 1350 + p[0]) + .19 / 430 * Math.cos(s / 430 + p[1]) * calm);
    for (const v of this.bl) {
      if (s < v.a) continue; const x = (s - v.a) / v.l;
      if (v.k === 'show') { if (x < 1) pit += v.pit * win(x, .2); }
      else if (v.k === 'jump') { if (x < 1) pit += .17 * Math.sin(TAU * x) * ss(0, .12, x) * (1 - ss(.88, 1, x)); }
      else if (SWAY[v.k]) { if (x < 1) { const [A, m] = SWAY[v.k], n = TAU * m, F = z => win(z, .14) * Math.sin(n * z); yaw += v.d * A * F(x); dy += v.d * A * (F(x + .002) - F(x - .002)) / .004 / v.l; } }
      else if (v.k === 'spir') { yaw += v.d * TAU * run(x); if (x < 1) dy += v.d * TAU * (run(x + .001) - run(x - .001)) / .002 / v.l; }
      else if (v.k === 'loop') { pit += TAU * run(x, .3); if (x < 1) dr += v.d * .11 * Math.sin(Math.PI * x) ** 2; }
      else if (v.k === 'helix') { yaw += v.d * TAU * 2 * run(x); if (x < 1) { dy += v.d * TAU * 2 * (run(x + .001) - run(x - .001)) / .002 / v.l; pit += .15 * win(x, .12); } }
      else if (v.k === 'cork') { const f = TAU * 3 * run(x), A = .30 * win(x, .14); roll += v.d * f; yaw += v.d * A * Math.sin(f - Math.PI / 2); pit += A * Math.cos(f - Math.PI / 2); }
    }
    { let f = 0; for (const [a, b, w] of this.sec) if (w) f = Math.max(f, ss(a - 900, a - 60, s) * (1 - ss(b + 60, b + 900, s))); if (f) { let st = 0; for (const v of this.bl) { if (s < v.a) continue; const x = (s - v.a) / v.l; if (v.k === 'loop') st += TAU * run(x, .3); else if (v.k === 'jump' && x < 1) st += .17 * Math.sin(TAU * x) * ss(0, .12, x) * (1 - ss(.88, 1, x)); } pit = pit * (1 - f) + (st + Math.asin(Math.min(.6, Math.max(-.6, this.slope(s))))) * f; dy *= 1 - f * (1 - .24 * ss(5, 30, this.h0(s))); } }
    roll += 1.15 * Math.tanh(dy * 950 / 1.15); return [yaw, pit, roll, dr];
  }
  ensure(sMax) {
    while (this.n * DS < sMax) {
      const s = this.n * DS, [y, p, r, dr] = this.ang(s), i = this.n & (RING - 1);
      this.e.set(p, y, r); this.q.setFromEuler(this.e);
      if (this.last) { this.v.set(dr, 0, -1).applyQuaternion(this.q); this.p.addScaledVector(this.v, DS * .5).addScaledVector(this.last, DS * .5); } else this.last = new THREE.Vector3();
      this.last.set(dr, 0, -1).applyQuaternion(this.q);
      // на поверхности петля должна вернуть дорогу ровно на ту же высоту
      for (const v of this.bl) if (v.fz && (v.k === 'loop' || v.k === 'jump') && s > v.a && s <= v.b) { if (v.dy === undefined) { const e = this.e.clone(), q = this.q.clone(), u = new THREE.Vector3(); let h = 0; for (let z = Math.ceil(v.a / DS) * DS; z <= v.b; z += DS) { const [Y, X, Z, r] = this.ang(z); e.set(X, Y, Z); u.set(r, 0, -1).applyQuaternion(q.setFromEuler(e)); h += u.y * DS; } v.dy = h - (this.h0(v.b) - this.h0(v.a)); } this.p.y -= v.dy * DS / v.l; }
      const j = (this.n - 1) & (RING - 1), Q = this.Q; let sg = 1;
      if (Q[j * 4] * this.q.x + Q[j * 4 + 1] * this.q.y + Q[j * 4 + 2] * this.q.z + Q[j * 4 + 3] * this.q.w < 0) sg = -1;
      Q[i * 4] = this.q.x * sg; Q[i * 4 + 1] = this.q.y * sg; Q[i * 4 + 2] = this.q.z * sg; Q[i * 4 + 3] = this.q.w * sg;
      this.P[i * 3] = this.p.x; this.P[i * 3 + 1] = this.p.y; this.P[i * 3 + 2] = this.p.z;
      const t = this.tubeAt(s), c = this.chuteAt(s), k = i * KN; this.K[k] = 16 - 4.5 * t; this.K[k + 1] = .66 + (Math.PI - .66) * t + .62 * c; this.K[k + 2] = t; this.K[k + 3] = this.flat(s); this.K[k + 4] = this.code(s);
      this.n++;
    }
  }
  at(s, o) { // o: {x,y,z (абс.), q, R, A, tb, st}
    const f = s / DS, i0 = Math.floor(f), t = f - i0, a = i0 & (RING - 1), b = (i0 + 1) & (RING - 1), P = this.P, Q = this.Q, K = this.K, m = a * KN, n = b * KN;
    o.x = P[a * 3] + (P[b * 3] - P[a * 3]) * t; o.y = P[a * 3 + 1] + (P[b * 3 + 1] - P[a * 3 + 1]) * t; o.z = P[a * 3 + 2] + (P[b * 3 + 2] - P[a * 3 + 2]) * t;
    o.q.set(Q[a * 4] + (Q[b * 4] - Q[a * 4]) * t, Q[a * 4 + 1] + (Q[b * 4 + 1] - Q[a * 4 + 1]) * t, Q[a * 4 + 2] + (Q[b * 4 + 2] - Q[a * 4 + 2]) * t, Q[a * 4 + 3] + (Q[b * 4 + 3] - Q[a * 4 + 3]) * t).normalize();
    o.R = K[m] + (K[n] - K[m]) * t; o.A = K[m + 1] + (K[n + 1] - K[m + 1]) * t; o.tb = K[m + 2] + (K[n + 2] - K[m + 2]) * t; o.kf = K[m + 3] + (K[n + 3] - K[m + 3]) * t; return o;
  }
  upload(s, o) { // окно кадров относительно машины
    const i0 = Math.floor((s - BACK) / DS), d = this.tex.image.data, P = this.P, Q = this.Q, K = this.K;
    for (let k = 0; k < NS; k++) {
      const i = (i0 + k) & (RING - 1), a = k * 4, b = (NS + k) * 4, c = (NS * 2 + k) * 4, m = i * KN;
      d[a] = P[i * 3] - o.x; d[a + 1] = P[i * 3 + 1] - o.y; d[a + 2] = P[i * 3 + 2] - o.z; d[a + 3] = K[m];
      d[b] = Q[i * 4]; d[b + 1] = Q[i * 4 + 1]; d[b + 2] = Q[i * 4 + 2]; d[b + 3] = Q[i * 4 + 3];
      d[c] = K[m + 1]; d[c + 1] = K[m + 2]; d[c + 2] = K[m + 3]; d[c + 3] = K[m + 4];
    }
    this.tex.needsUpdate = true; return i0 * DS - s;
  }
}
export const frame = () => ({ x: 0, y: 0, z: 0, q: new THREE.Quaternion(), R: 16, A: .66, tb: 0, st: 0, kf: 1 });
