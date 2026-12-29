// Формы для миров: всё строится кодом. aU: x,y развёртка, z вид поверхности, w запас
import * as THREE from 'three';
const TAU = Math.PI * 2;
const rng = s => () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
const hs = (x, y, z) => { const s = Math.sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453; return s - Math.floor(s); };
export const ns = (x, y, z) => { const i = Math.floor(x), j = Math.floor(y), k = Math.floor(z), f = x - i, a = y - j, b = z - k, u = f * f * (3 - 2 * f), w = a * a * (3 - 2 * a), t = b * b * (3 - 2 * b), L = (p, q, r) => p + (q - p) * r; return L(L(L(hs(i, j, k), hs(i + 1, j, k), u), L(hs(i, j + 1, k), hs(i + 1, j + 1, k), u), w), L(L(hs(i, j, k + 1), hs(i + 1, j, k + 1), u), L(hs(i, j + 1, k + 1), hs(i + 1, j + 1, k + 1), u), w), t); };
const fb = (x, y, z, o = 4) => { let a = .5, s = 0; for (let i = 0; i < o; i++) { s += a * ns(x, y, z); x = x * 2.03 + 1.7; y = y * 2.03 + 9.2; z = z * 2.03 + 4.1; a *= .5; } return s; };
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], cr = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], nz = a => { const l = Math.hypot(...a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };

class GB {
  constructor() { this.P = []; this.N = []; this.U = []; this.I = []; }
  v(p, n, u) { this.P.push(...p); this.N.push(...n); this.U.push(u[0] || 0, u[1] || 0, u[2] || 0, u[3] || 0); return this.P.length / 3 - 1; }
  quad(a, b, c, d, ua, ub, uc, ud) { const n = nz(cr(sub(b, a), sub(d, a))); const i = this.v(a, n, ua); this.v(b, n, ub); this.v(c, n, uc); this.v(d, n, ud); this.I.push(i, i + 1, i + 2, i, i + 2, i + 3); }
  tri(a, b, c, u) { const n = nz(cr(sub(b, a), sub(c, a))); const i = this.v(a, n, u); this.v(b, n, u); this.v(c, n, u); this.I.push(i, i + 1, i + 2); }
  // сетка со сглаженными нормалями: f(u,v) -> точка, k(u,v,p) -> aU
  grid(nu, nv, f, k, o = {}) {
    const p = []; for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) p.push(f(i / nu, j / nv)); const at = (i, j) => { if (o.wrap) i = (i + nu) % nu; else i = Math.min(nu, Math.max(0, i)); return p[Math.min(nv, Math.max(0, j)) * (nu + 1) + i]; }; const b = this.P.length / 3;
    for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) { let n = cr(sub(at(i + 1, j), at(i - 1, j)), sub(at(i, j + 1), at(i, j - 1))); if (Math.hypot(...n) < 1e-9) { const jj = j ? j - 1 : j + 1; n = cr(sub(at(i + 1, jj), at(i - 1, jj)), sub(at(i, jj + 1), at(i, jj - 1))); } n = nz(n); if (o.flip) n = n.map(x => -x); const q = p[j * (nu + 1) + i]; this.v(q, n, k ? k(i / nu, j / nv, q) : [i / nu, j / nv, 0, 0]); }
    for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = b + j * (nu + 1) + i, c = a + 1, d = a + nu + 1, e = d + 1; if (o.flip) this.I.push(a, d, c, c, d, e); else this.I.push(a, c, d, c, e, d); }
    return this;
  }
  box(c, s, u = [0, 0, 0, 0], m) { // m: функция поворота точки
    const f = [[0, 1, 2, 1], [0, 1, 2, -1], [1, 2, 0, 1], [1, 2, 0, -1], [2, 0, 1, 1], [2, 0, 1, -1]]; for (const [a, b, n, sg] of f) { const P = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([x, y]) => { const q = [0, 0, 0]; q[a] = x * s[a] / 2 * sg; q[b] = y * s[b] / 2; q[n] = sg * s[n] / 2; const r = [q[0] + c[0], q[1] + c[1], q[2] + c[2]]; return m ? m(r) : r; }); const w = s[a], h = s[b]; this.quad(...P, [0, 0, u[2], u[3]], [w, 0, u[2], u[3]], [w, h, u[2], u[3]], [0, h, u[2], u[3]]); } return this;
  }
  blob(c, r, det, u, sq = [1, 1, 1], ns0 = 0) { const g = new THREE.IcosahedronGeometry(1, det), p = g.attributes.position, map = new Map(); for (let i = 0; i < p.count; i++) { const q = nz([p.getX(i), p.getY(i), p.getZ(i)]), k = q.map(x => Math.round(x * 1e3)).join(); let j = map.get(k); if (j === undefined) { const w = 1 + ns0 * (ns(q[0] * 2 + c[0] * 9, q[1] * 2 + c[1] * 7, q[2] * 2 + c[2] * 5) - .5); j = this.v([c[0] + q[0] * r * sq[0] * w, c[1] + q[1] * r * sq[1] * w, c[2] + q[2] * r * sq[2] * w], nz([q[0] / sq[0], q[1] / sq[1], q[2] / sq[2]]), u); map.set(k, j); } this.I.push(j); } return this; }
  done() { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(this.P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(this.N, 3)); g.setAttribute('aU', new THREE.Float32BufferAttribute(this.U, 4)); g.setIndex(this.I); return g; }
}

// ---- город ---- основание 1x1, высота от -.5 до .5; kind 0 фасад, 1 крыша, 2 шпиль, 3 световая корона
function poly(n, f) { const p = Array.from({ length: n }, (_, i) => f(i)); let l = [0]; for (let i = 0; i < n; i++) l.push(l[i] + Math.hypot(p[(i + 1) % n][0] - p[i][0], p[(i + 1) % n][1] - p[i][1])); return { p, l, n }; }
const oct = c => [[.5, -.5 + c], [.5, .5 - c], [.5 - c, .5], [-.5 + c, .5], [-.5, .5 - c], [-.5, -.5 + c], [-.5 + c, -.5], [.5 - c, -.5]];
function tier(b, S, y0, y1, w0, w1, k = 0, d0 = 1, d1 = 1) { for (let i = 0; i < S.n; i++) { const a = S.p[i], c = S.p[(i + 1) % S.n], A = [a[0] * w0, y0, a[1] * w0 * d0], B = [c[0] * w0, y0, c[1] * w0 * d0], C = [c[0] * w1, y1, c[1] * w1 * d1], D = [a[0] * w1, y1, a[1] * w1 * d1]; b.quad(B, A, D, C, [S.l[i + 1] * w0, y0, k], [S.l[i] * w0, y0, k], [S.l[i] * w1, y1, k], [S.l[i + 1] * w1, y1, k]); } }
const cap = (b, S, y, w, d = 1) => { for (let i = 1; i < S.n - 1; i++) { const g = q => [q[0] * w, y, q[1] * w * d]; b.tri(g(S.p[0]), g(S.p[i + 1]), g(S.p[i]), [0, 0, 1]); } };
export function towerA() { const b = new GB(), S = poly(8, i => oct(.12)[i]); const L = [[-.5, .16, 1], [.16, .32, .82], [.32, .43, .62], [.43, .47, .40]]; for (const [a, c, w] of L) { tier(b, S, a, c, w, w); tier(b, S, c, c + .004, w * 1.012, w * 1.012, 3); cap(b, S, c + .004, w * 1.012); } tier(b, S, .47, .5, .05, .012, 2); return b.done(); }
export function towerB() { const b = new GB(), n = 16; const R = (a, y) => { const c = Math.cos(a), s = Math.sin(a), r = .5 / Math.pow(Math.abs(c) ** 5 + Math.abs(s) ** 5, .2) * (1 - .42 * Math.max(0, y + .1) ** 1.3 * 1.5), t = (y + .5) * 1.9; return [r * (c * Math.cos(t) - s * Math.sin(t)), y, r * (c * Math.sin(t) + s * Math.cos(t))]; }; b.grid(n, 22, (u, v) => R(-u * TAU, v - .5), (u, v) => [u * 3.7, v - .5, 0, 0], { wrap: 1 }); b.grid(n, 1, (u, v) => { const q = R(-u * TAU, .5); return [q[0] * (1 - v), .5 + v * .012, q[2] * (1 - v)]; }, () => [0, 0, 1, 0], { wrap: 1 }); return b.done(); }
export function towerC() { const b = new GB(), n = 20; const cut = (x, z) => .5 - .055 * (x + .5); const E = (u, v) => { const a = -u * TAU, x = Math.cos(a) * .5, z = Math.sin(a) * .36, w = 1 - .10 * v; return [x * w, -.5 + v * (cut(x, z) + .5), z * w]; }; b.grid(n, 8, E, (u, v) => [u * 2.7, E(u, v)[1], 0, 0], { wrap: 1 }); b.grid(n, 1, (u, v) => { const q = E(u, 1); return [q[0] * (1 - v), q[1] + (cut(0, 0) - q[1]) * v, q[2] * (1 - v)]; }, () => [0, 0, 4, 0], { wrap: 1 }); b.box([-.47, .39, 0], [.035, .32, .05], [0, 0, 2, 0]); return b.done(); }

// ---- кладбище кораблей ---- метры; kind 0 обшивка, 1 каркас, 2 раскалённый край, 3 окна, 4 сопло
export function hullGeo(seed) { // секция корпуса, через которую идёт трасса
  const b = new GB(), r = rng(seed), n = 10, R = 46, L = 168; const rot = a => p => { const c = Math.cos(a), s = Math.sin(a); return [p[0] * c - p[1] * s, p[0] * s + p[1] * c, p[2]]; }; const sd = 2 * R * Math.tan(Math.PI / n);
  for (let k = 0; k <= 9; k++) { const z = -L / 2 + k * L / 9, end = k === 0 || k === 9; for (let i = 0; i < n; i++) { if (end && r() < .45) continue; const m = rot(i / n * TAU); b.box([0, R, z], [sd + 1, 2.6, 1.7], [0, 0, 1, r()], m); b.box([0, R + 3.6, z], [sd * .9, 1, .8], [0, 0, 1, r()], m); if (r() < .3) b.box([sd * (r() - .5) * .6, R - 3, z], [1.1, 5, 1.1], [0, 0, 1, r()], m); } }
  for (let k = 0; k < 9; k++) { const z = -L / 2 + (k + .5) * L / 9, rag = Math.abs(k - 4) / 4; for (let i = 0; i < n; i++) { const m = rot(i / n * TAU); const q = r(); if (q < .60 - .42 * rag) { b.box([0, R + 5, z], [sd * 1.09, 1.4, L / 9 * .97], [0, 0, 0, r()], m); for (let g = 0; g < 4; g++) b.box([(r() - .5) * sd * .8, R + 6.4 + r(), z + (r() - .5) * 14], [2 + r() * 7, 1 + r() * 2.4, 2 + r() * 8], [0, 0, 0, r()], m); if (r() < .5) b.box([(r() - .5) * sd * .6, R + 4.1, z], [.7, .5, L / 9 * .8], [0, 0, 3, r()], m); } else if (q < .75) b.box([sd * (r() - .5) * .5, R + 5, z + 3], [sd * (.3 + r() * .4), 1.2, L / 9 * (.3 + r() * .4)], [0, 0, 0, r()], p => { const w = p[2]; return m([p[0] + (w - z) * .3, p[1] + (w - z) * .22, w]); }); } }
  for (let i = 0; i < n; i++) if (r() < .8) b.box([0, R + 2.4, (r() - .5) * 20], [1.2, 1.2, L * (.75 + r() * .25)], [0, 0, 1, r()], rot((i + .5) / n * TAU));
  for (let i = 0; i < 5; i++) { const m = rot(r() * TAU); b.box([0, R + 14 + r() * 6, (r() - .5) * L * .5], [24 + r() * 26, 12 + r() * 14, 30 + r() * 50], [0, 0, 0, r()], m); b.box([0, R + 16, (r() - .5) * L * .4], [30 + r() * 26, 1.2, 26], [0, 0, 3, r()], m); }
  return b.done();
}
export function shipGeo(seed) { // разломанный крейсер, нос вдоль -z, длина 300
  const b = new GB(), r = rng(seed); const W = z => { const t = (z + 150) / 300; return 7 + 23 * Math.min(1, t * 1.9) ** .8 * (t > .86 ? 1 - (t - .86) * 1.6 : 1); }, Hh = z => 5 + 12 * Math.min(1, ((z + 150) / 300) * 1.7);
  const S = [[1, -.15], [1, .2], [.62, .78], [.2, 1], [-.2, 1], [-.62, .78], [-1, .2], [-1, -.15], [-.55, -.85], [.55, -.85]], m = S.length;
  const half = (z0, z1, tf) => { const N = Math.round(Math.abs(z1 - z0) / 11); for (let j = 0; j < N; j++) { const a = z0 + (z1 - z0) * j / N, c = z0 + (z1 - z0) * (j + 1) / N; for (let i = 0; i < m; i++) { const nearCut = Math.min(Math.abs(a - 12), Math.abs(c - 12)); if (nearCut < 26 && r() < .6 - nearCut * .015) continue; if (r() < .05) continue; const p = S[i], q = S[(i + 1) % m]; const A = [p[0] * W(a), p[1] * Hh(a), a], B = [q[0] * W(a), q[1] * Hh(a), a], C = [q[0] * W(c), q[1] * Hh(c), c], D = [p[0] * W(c), p[1] * Hh(c), c]; const l = Math.hypot(...sub(A, B)), sd = r(); b.quad(...[A, B, C, D].map(tf), [0, a, 0, sd], [l, a, 0, sd], [l, c, 0, sd], [0, c, 0, sd]); }
      if (j % 2 === 0) for (let i = 0; i < m; i++) { const p = S[i], q = S[(i + 1) % m]; const u = .94, A = [p[0] * W(a) * u, p[1] * Hh(a) * u, a], B = [q[0] * W(a) * u, q[1] * Hh(a) * u, a], v = .84, C = [q[0] * W(a) * v, q[1] * Hh(a) * v, a], D = [p[0] * W(a) * v, p[1] * Hh(a) * v, a]; b.quad(...[A, B, C, D].map(tf), [0, 0, 1], [8, 0, 1], [8, 2, 1], [0, 2, 1]); }
    }
    for (let g = 0; g < 70; g++) { const z = z0 + (z1 - z0) * r(), top = r() < .7, x = (r() - .5) * W(z) * (top ? .8 : 1), s = [2 + r() * 9, 1 + r() * 4, 3 + r() * 14]; b.box([x, top ? Hh(z) * (1 - .25 * Math.abs(x) / W(z)) : -Hh(z) * .85, z], s, [0, 0, 0, r()], tf); }
    for (const sd of [-1, 1]) for (let g = 0; g < 7; g++) { const z = z0 + (z1 - z0) * (g + r()) / 7; b.box([sd * W(z), 1, z], [1.2, 1, 9], [0, 0, 3, r()], tf); } };
  half(-150, 6, p => p); const ang = .16 + r() * .1, tf = p => { const c = Math.cos(ang), s = Math.sin(ang), z = p[2] - 18; return [p[0] + z * .10, p[1] * c - z * s - 5, p[1] * s + z * c + 34]; }; half(18, 150, tf);
  b.box([0, 24, 104], [26, 16, 34], [0, 0, 0, .3], tf); b.box([0, 36, 100], [16, 10, 18], [0, 0, 0, .7], tf); b.box([0, 38, 90.6], [13, 2, .6], [0, 0, 3, .5], tf); b.box([5, 50, 104], [1, 22, 1], [0, 0, 1, .5], tf);
  for (const [x, y] of [[-14, 4], [14, 4], [0, -5], [0, 9]]) { b.grid(16, 1, (u, v) => tf([x + Math.cos(-u * TAU) * (5 + v * 2.4), y + Math.sin(-u * TAU) * (5 + v * 2.4), 146 + v * 14]), () => [0, 0, 0, .4], { wrap: 1 }); b.grid(16, 1, (u, v) => tf([x + Math.cos(u * TAU) * 6.4 * (1 - v), y + Math.sin(u * TAU) * 6.4 * (1 - v), 156 - v * 5]), () => [0, 0, 4, 0], { wrap: 1 }); }
  return b.done();
}

