// Осевая линия трассы: детерминированная функция пути s, позиция копится, кадры хранятся кольцом
import * as THREE from 'three';
export const DS = 5, RING = 2048, NS = 1024, BACK = 2555, W = 19200, KN = 5;
const ss = (a, b, x) => { x = Math.min(1, Math.max(0, (x - a) / (b - a))); return x * x * (3 - 2 * x); };
const s5 = x => { x = Math.min(1, Math.max(0, x)); return x * x * x * (x * (x * 6 - 15) + 10); };
// накопление с плавным разгоном и торможением (r доля разгона): 0..1, середина линейная
const run = (x, r = .16) => { if (x <= 0) return 0; if (x >= 1) return 1; const m = 1 / (1 - r); if (x < r) return m * x * x / (2 * r); if (x > 1 - r) return 1 - m * (1 - x) * (1 - x) / (2 * r); return m * (x - r / 2); };
const win = (x, r = .16) => x <= 0 || x >= 1 ? 0 : ss(0, r, x) * (1 - ss(1 - r, 1, x));
const TAU = Math.PI * 2;
export class Track {
  constructor(rnd) {
    this.rnd = rnd; this.ph = [0, 1, 2, 3].map(() => rnd() * TAU);
    this.P = new Float64Array(RING * 3); this.Q = new Float64Array(RING * 4); this.K = new Float64Array(RING * KN);
    this.bl = []; this.sec = []; this.n = -520; this.p = new THREE.Vector3(); this.last = null; this.kinds = self.__DBG?.kinds?.slice() || [];
    this.tex = new THREE.DataTexture(new Float32Array(NS * 3 * 4), NS, 3, THREE.RGBAFormat, THREE.FloatType);
    this.e = new THREE.Euler(0, 0, 0, 'YXZ'); this.q = new THREE.Quaternion(); this.v = new THREE.Vector3();
  }
  // участок мира собирается из блоков в случайном порядке: два туннеля, прыжок, трюк, прямая
  section(a, b, w) {
    this.sec.push([a, b]); if (this.sec.length > 5) this.sec.shift();
    const r = this.rnd, sh = x => { for (let i = x.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [x[i], x[j]] = [x[j], x[i]]; } return x; };
    if (!this.kinds.length) this.kinds = sh(['loop', 'helix', 'cork', 'loop2']); let st = this.kinds.pop(); if (w.up && st !== 'loop2') st = 'loop';
    const B = [{ k: 'tube', l: 2300 }, { k: 'jump', l: 2000 }, { k: st, l: { loop: 2500, loop2: 5200, helix: 4200, cork: 3000 }[st], stunt: 1 }, { k: 'tube', l: 1900 }, { k: w.sea ? 'tube' : 'open', l: 1500 }];
    let o; for (let t = 0; t < 40; t++) { o = sh(B.slice()); if (!o.some((q, i) => i && q.k === 'tube' && o[i - 1].k === 'tube') && !(o[0].stunt && a === 0)) break; }
    const sum = o.reduce((x, q) => x + q.l, 0), gap = (b - a - 1500 - sum) / (o.length + 1); let s = a + 700 + Math.max(60, gap);
    for (const q of o) { q.a = s; q.b = s + q.l; q.d = r() < .5 ? -1 : 1; s = q.b + Math.max(60, gap); if (q.k === 'loop2') { q.k = 'loop'; const e = q.b; q.b = q.a + 2500; q.l = 2500; this.bl.push(q); this.bl.push({ ...q, a: e - 2500, b: e }); continue; } if (q.k === 'jump') { q.g0 = q.a + q.l * .26; q.g1 = q.a + q.l * .74; } this.bl.push(q); }
  }
  zone(s) { for (const q of this.bl) if (s >= q.a && s <= q.b) return q; return null; }
  drop(s) { while (this.bl.length && this.bl[0].b < s) this.bl.shift(); }
  // полёт над разрывом: доля пути и высота над осевой
  air(s) { for (const q of this.bl) if (q.k === 'jump' && s > q.g0 && s < q.g1) { const u = (s - q.g0) / (q.g1 - q.g0); return { u, h: 7 * 4 * u * (1 - u), q }; } return null; }
  tubeAt(s) { let t = 0; for (const q of this.bl) if (q.k === 'tube' && s > q.a - 10 && s < q.b + 10) t = Math.max(t, ss(q.a, q.a + 240, s) * (1 - ss(q.b - 240, q.b, s))); return t; }
  // 2 там, где дороги нет
  // насколько стены каньона, льда и рифов расступились: на трюках и у порталов совсем, на прыжках наполовину
  wide(s) { let w = 0; for (const [a, b] of this.sec) if (s >= a && s < b) w = Math.max(a ? 1 - ss(60, 460, s - a) : 0, 1 - ss(60, 420, b - s)); for (const q of this.bl) if (q.stunt) w = Math.max(w, ss(q.a - 420, q.a - 70, s) * (1 - ss(q.b + 70, q.b + 420, s))); else if (q.k === 'jump') w = Math.max(w, .34 * ss(q.a - 100, q.a + 400, s) * (1 - ss(q.b - 400, q.b + 100, s))); return w; }
  code(s) { for (const q of this.bl) if (q.k === 'jump' && s >= q.g0 && s <= q.g1) return 2; return 0; }
  ang(s) {
    const p = this.ph, e = ss(150, 1600, s); let calm = 1; for (const q of this.bl) if (q.stunt || q.k === 'jump') calm = Math.min(calm, 1 - .75 * win((s - q.a + 200) / (q.l + 400), .1));
    let yaw = e * (.46 * Math.sin(s / 1350 + p[0]) + .19 * Math.sin(s / 430 + p[1]) * calm);
    let pit = e * (.17 * Math.sin(s / 1150 + p[2]) + .10 * Math.sin(s / 400 + p[3])) * calm + .02, roll = 0, dr = 0;
    let dy = e * (.46 / 1350 * Math.cos(s / 1350 + p[0]) + .19 / 430 * Math.cos(s / 430 + p[1]) * calm);
    for (const v of this.bl) {
      if (s < v.a) continue; const x = (s - v.a) / v.l;
      if (v.k === 'jump') { if (x < 1) pit += .17 * Math.sin(TAU * x) * ss(0, .12, x) * (1 - ss(.88, 1, x)); }
      else if (v.k === 'loop') { pit += TAU * run(x, .3); if (x < 1) dr += v.d * .11 * Math.sin(Math.PI * x) ** 2; }
      else if (v.k === 'helix') { yaw += v.d * TAU * 2 * run(x); if (x < 1) { dy += v.d * TAU * 2 * (run(x + .001) - run(x - .001)) / .002 / v.l; pit += .15 * win(x, .12); } }
      else if (v.k === 'cork') { const f = TAU * 3 * run(x), A = .30 * win(x, .14); roll += v.d * f; yaw += v.d * A * Math.sin(f - Math.PI / 2); pit += A * Math.cos(f - Math.PI / 2); }
    }
    roll += 1.15 * Math.tanh(dy * 950 / 1.15); return [yaw, pit, roll, dr];
  }
  ensure(sMax) {
    while (this.n * DS < sMax) {
      const s = this.n * DS, [y, p, r, dr] = this.ang(s), i = this.n & (RING - 1);
      this.e.set(p, y, r); this.q.setFromEuler(this.e);
      if (this.last) { this.v.set(dr, 0, -1).applyQuaternion(this.q); this.p.addScaledVector(this.v, DS * .5).addScaledVector(this.last, DS * .5); } else this.last = new THREE.Vector3();
      this.last.set(dr, 0, -1).applyQuaternion(this.q);
      const j = (this.n - 1) & (RING - 1), Q = this.Q; let sg = 1;
      if (Q[j * 4] * this.q.x + Q[j * 4 + 1] * this.q.y + Q[j * 4 + 2] * this.q.z + Q[j * 4 + 3] * this.q.w < 0) sg = -1;
      Q[i * 4] = this.q.x * sg; Q[i * 4 + 1] = this.q.y * sg; Q[i * 4 + 2] = this.q.z * sg; Q[i * 4 + 3] = this.q.w * sg;
      this.P[i * 3] = this.p.x; this.P[i * 3 + 1] = this.p.y; this.P[i * 3 + 2] = this.p.z;
      const t = this.tubeAt(s), k = i * KN; this.K[k] = 16 - 4.5 * t; this.K[k + 1] = .66 + (Math.PI - .66) * t; this.K[k + 2] = t; this.K[k + 3] = this.wide(s); this.K[k + 4] = this.code(s);
      this.n++;
    }
  }
  at(s, o) { // o: {x,y,z (абс.), q, R, A, tb, st}
    const f = s / DS, i0 = Math.floor(f), t = f - i0, a = i0 & (RING - 1), b = (i0 + 1) & (RING - 1), P = this.P, Q = this.Q, K = this.K, m = a * KN, n = b * KN;
    o.x = P[a * 3] + (P[b * 3] - P[a * 3]) * t; o.y = P[a * 3 + 1] + (P[b * 3 + 1] - P[a * 3 + 1]) * t; o.z = P[a * 3 + 2] + (P[b * 3 + 2] - P[a * 3 + 2]) * t;
    o.q.set(Q[a * 4] + (Q[b * 4] - Q[a * 4]) * t, Q[a * 4 + 1] + (Q[b * 4 + 1] - Q[a * 4 + 1]) * t, Q[a * 4 + 2] + (Q[b * 4 + 2] - Q[a * 4 + 2]) * t, Q[a * 4 + 3] + (Q[b * 4 + 3] - Q[a * 4 + 3]) * t).normalize();
    o.R = K[m] + (K[n] - K[m]) * t; o.A = K[m + 1] + (K[n + 1] - K[m + 1]) * t; o.tb = K[m + 2] + (K[n + 2] - K[m + 2]) * t; o.st = K[m + 3]; return o;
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
export const frame = () => ({ x: 0, y: 0, z: 0, q: new THREE.Quaternion(), R: 16, A: .66, tb: 0, st: 0 });
