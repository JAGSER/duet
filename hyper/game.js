// Правила гонки, движение, соперники, камера
import * as THREE from 'three';
import { Track, frame, W as SW } from './track.js';
import { WORLDS, BYID } from './worlds.js';
import { MODELS } from './gfx.js';
import { Epic, dist, front, CUT, CAM, HIT } from './epic.js';
const V3 = THREE.Vector3, cl = (x, a, b) => Math.min(b, Math.max(a, x)), damp = (a, b, k, dt) => a + (b - a) * (1 - Math.exp(-k * dt)), mod = (x, m) => ((x % m) + m) % m;
const wrap = a => mod(a + Math.PI, Math.PI * 2) - Math.PI;
// c: лак, g: свет, a: полоса
export const PAINTS = [
  { n: 'Алый', c: [.62, .012, .02], g: [1.6, .22, .08], a: [.9, .88, .85] }, { n: 'Лазер', c: [.95, .24, .01], g: [.1, .85, 1.7], a: [.02, .10, .30] }, { n: 'Неон', c: [.03, .035, .04], g: [.45, 1.7, .15], a: [.40, .95, .03] },
  { n: 'Глубина', c: [.01, .16, .72], g: [.08, .8, 1.7], a: [.9, .92, .95] }, { n: 'Плазма', c: [.40, .03, .62], g: [1.5, .2, 1.4], a: [.05, .85, .80] }, { n: 'Хром', c: [.82, .84, .88], g: [1.5, .35, .08], a: [.75, .05, .02] },
];
const RIV = [[[.95, .62, .02], [1.6, .9, .1], [.03, .03, .03]], [[.02, .42, .50], [.1, 1.3, 1.4], [.9, .9, .9]], [[.75, .05, .35], [1.6, .15, .8], [.95, .85, .1]], [[.85, .87, .9], [.9, 1.1, 1.5], [.02, .15, .7]], [[.05, .05, .06], [1.5, .1, .1], [.8, .04, .03]], [[.1, .5, .12], [.3, 1.5, .4], [.9, .9, .85]], [[.25, .1, .7], [.6, .35, 1.7], [1, .4, .05]]];

// заставка: пять секунд на полном ходу в «Орбите». Всё в ней повторяется кадр в кадр, поэтому готовый ролик ложится на живую игру
export const IN = { seed: 11, len: 5, nit: 3.54, hz: 120, asp: 9 / 16 };
const seeded = s => () => { s = (s + 0x6D2B79F5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const sm = x => { x = cl(x, 0, 1); return x * x * (3 - 2 * x); }, mx = (a, b, t) => a + (b - a) * t;
const SOLID = new Set(['rock1', 'rock2', 'rock3', 'ice', 'tA', 'tB', 'tC', 'ship1', 'ship2']), CARL = 5.8, CARW = 3.3; // место, которое занимает машина
export class Game {
  constructor(gfx, snd, ui, hap) { this.g = gfx; { const put = gfx.prop.bind(gfx); gfx.prop = (n, s, x, y, sd, b, c, f = 0) => { if (SOLID.has(n) && this.onRoad(n, s, x, y, c, f)) return; put(n, s, x, y, sd, b, c, f); }; } this.snd = snd; this.hap = hap; this.ui = ui; this.f0 = frame(); this.f1 = frame(); this.f2 = frame(); this.o = { x: 0, y: 0, z: 0 }; this.paint = 0; this.model = 0; this.camMode = 0; this.mode = 'menu'; this.inp = { x: 0, drag: 0 }; this.camQ = new THREE.Quaternion(); this.time = 0; this.idle = 9; this.cs = 0; }
  // начать новый заезд с мира w0
  setup(mode, w0, intro = false, net = null) {
    const race = mode === 'race'; this.net = net; this.rnd = net ? seeded(net.seed + 2) : intro ? seeded(IN.seed) : Math.random; this.ro = net ? seeded(net.seed + 3) : Math.random; this.tr = new Track(net ? seeded(net.seed + 1) : this.rnd); this.g.U.uFr.value = this.tr.tex; this.g.clearProps(); this.mode = mode; this.race = race;
    this.seq = []; this.bounds = [0]; this.w0 = w0; this.order = [w0]; this.WL = 14800; this.addWorld(); if (intro) { this.tr.rnd = Math.random; this.tr.kinds = []; } this.addWorld(); this.addWorld();
    this.s = 0; this.v = mode === 'race' ? 0 : 150; this.th = 0; this.tth = 0; this.lv = 0; this.wi = 0; this.nit = race ? 35 : 60; this.boost = 0; this.pad = 0; this.nOn = false; this.slip = 0; this.hit = 0; this.shake = 0; this.flash = 0; this.fc = [1, 1, 1]; this.yaw = this.roll = this.pit = 0; this.cth = 0; this.t = 0; this.top = 0; this.gen = 40; this.nextF = 900; this.feats = []; this.rg = []; this.wasT = 0; this.lastBar = 0; this.av = 0; this.fin = false; this.swT = 0; this.launch = race ? 0 : 1; this.lastWhoosh = 0;
    this.orbN = this.padN = this.barN = this.warnN = this.beacN = 0; this.breaks = []; this.dang = 0; this.mech = this.mv = 0; this.airK = 0; this.airh = 0; this.inAir = null; for (const k of ['pads', 'bars', 'orbs', 'warn', 'beac']) { this.g[k].attributes.iA.array.fill(0); this.g[k].attributes.iA.needsUpdate = true; if (this.g[k].attributes.iD) { this.g[k].attributes.iD.array.fill(0); this.g[k].attributes.iD.needsUpdate = true; } }
    this.riv = race ? RIV.map((c, i) => ({ s: 8 + Math.floor((i + 1) / 2) * 9, th: ((i % 2) ? -1 : 1) * .22 * (1 + (i % 3) * .3), tth: 0, v: 0, sk: .97 + i * .0095, c: c[0], g: c[1], a: c[2], m: 0, b: 0, bt: 3 + this.rnd() * 9, lt: 2 + this.rnd() * 3, yaw: 0, roll: 0, hist: 0, off: 0, ph: this.rnd() * 9 })) : [];
    if (race) { this.riv.forEach((r, i) => { r.tth = r.th = (net ? [0, 0, -.54, .54, 0, -.54, .54] : [-.30, .30, -.54, .54, -.30, .30, -.54])[i]; r.s = [10, 10, 22, 22, 34, 34, 46][i]; r.lt = 2.6 + i * .25; r.brk = 0; }); }
    if (net) { const m = this.riv[0], p = PAINTS[net.paint] || PAINTS[0], sd = net.host ? -1 : 1; Object.assign(m, { mate: 1, s: 0, c: p.c, g: p.g, a: p.a }); m.th = m.tth = -sd * .27; this.th = this.tth = this.cth = sd * .27; }
    this.raceLen = 0; for (let i = 0; i < 7; i++) this.raceLen += this.wAt(i).len || this.WL; this.setW(); this.evB = -1; this.evOn = -1; this.holes = []; this.rk = []; this.roof = []; this.pc13 = new Map(); this.oc = []; this.nx13 = {}; this.nx14 = {}; this.seas = []; this.gk = -1; this.evF = null; this.g.setBack(140); this.tr.ensure(5300); this.tr.at(0, this.f0); this.o = { x: this.f0.x, y: this.f0.y, z: this.f0.z }; this.g.has = false; this.spawnTo(2470); this.intro = null; this.stg = 0; this.calm = 0; this.epF = 0; this.ep?.hide();
    if (intro) { this.ep ||= new Epic(this.g); this.so = null; this.intro = { t: 0, cut: -1, n120: 0 }; this.time = 0; this.s = 20; this.v = this.av = 372; this.launch = 1; this.nit = 40; this.boost = .15; this.idle = 9; const q = [[15, -.36], [-8, .34], [30, .30], [-46, -.34], [52, -.26], [9, .52], [70, .24]]; this.riv.forEach((r, i) => { r.s = 20 + q[i][0]; r.th = r.tth = q[i][1]; r.v = 372; r.lt = 9; r.bt = 2.2 + i * .9; }); this.run(1 / IN.hz); }
  }
  // маршрут случайный: за гонку семь разных миров, недавние стараемся не повторять
  wAt(i) { const o = this.order; while (o.length <= i) { const near = o.slice(-6), past = this.net ? [] : this.past || []; const fl = BYID[o[o.length - 1]].flat, all = WORLDS.map(w => w.id).filter(k => !near.includes(k) && !(fl && BYID[k].flat)), f = self.__DBG?.next ? [self.__DBG.next[(o.length - 1) % self.__DBG.next.length]] : all.filter(k => !past.includes(k)); const c = f.length ? f : all; const n = c[Math.floor(this.ro() * c.length)]; o.push(n); this.past = [...past, n].slice(-7); } return BYID[o[i]]; }
  addWorld() { const i = this.seq.length, a = this.bounds[i], b = a + (this.wAt(i).len || this.WL); this.seq.push(this.wAt(i)); this.bounds.push(b); this.tr.section(a, b, this.wAt(i)); }
  setW() { this.g.setWorlds(this.wAt(this.wi), this.wAt(this.wi + 1)); }
  nextBake() { const c = this.wAt(this.wi); if (c.ev && c.ev.sky !== 0 && this.evB !== this.wi && !this.intro) { this.evB = this.wi; this.nbW = 1; this.g.startBake(c.id, 2, 1); return; } this.nbW = 0; const n = this.wAt(this.wi + 1).id, m = this.wAt(this.wi + 2).id; this.g.startBake(n, 1 - this.g.cur); this.g.prewarm(m); this.g.prewarmProps(n); this.g.prewarmProps(m); }
  // ---- наполнение мира ----
  spawnTo(sMax) {
    while (this.gen < sMax || (this.gen < sMax + 1230 && this.wAt(this.bounds.findIndex((b, k) => this.gen < this.bounds[k + 1])).far)) {
      const s = this.gen, i = this.bounds.findIndex((b, k) => s < this.bounds[k + 1]), w = this.wAt(i), a = this.bounds[i], b = this.bounds[i + 1], r = this.rnd, g = this.g, edge = Math.min(s - a, b - s), zn = this.tr.zone(s), stunt = zn?.stunt; this.gen += 40; this.kd = w.id;
      const ang = () => { const t = r() * 6.283; return t; }, S = () => r(), ax = sp => [r() - .5, r() - .5, r() - .5, (r() - .5) * sp];
      const rock = (d0, d1, z0, z1) => { if (stunt) d1 = Math.min(d1, 100); const t = ang(), d = d0 + (d1 - d0) * r() ** 1.5, z = z0 + (z1 - z0) * r() ** 2.6; g.prop('rock' + (1 + Math.floor(r() * 3)), s + r() * 40, Math.cos(t) * (d + z), Math.sin(t) * (d + z) + 9, r(), ax(.5), [z * (.8 + .5 * r()), z, z * (.8 + .5 * r())]); };
      const ring = (R, z) => stunt ? 0 : (this.rg.push(s), g.prop('ring', s, 0, 9, r(), [0, 0, 1, (r() < .5 ? -1 : 1) * .12], [R, R, z]));
      const at = (p, o = 0) => Math.floor((s - a + o) / 40) % p === 0;
      if (i === 0 && s < 120 && this.race) { if (s === 40) { g.prop('ring', 60, 0, 9, .3, [0, 0, 1, 0], [30, 30, 7]); } }
      if (edge > 60) switch (w.id) {
        case 0: if (r() < .42) rock(46, 240, 2, 26); if (at(26, 400)) ring(62, 16); if (at(26, 520)) ring(62, 9); break;
        case 1: if (r() < .9) rock(34, 260, 3, 46); if (r() < .4) rock(26, 60, 1, 4); if (at(44, 300)) ring(58, 12); break;
        case 2: if (stunt) { if (!zn.fe) { zn.fe = 1; this.ground(zn, w.id); } } else this.fill(w.id, s, 0, 0, at); break;
        case 3: for (let k = 0; k < 6; k++) { const t = ang(), d = 24 + 190 * r() ** 1.3, z = .5 + 3.2 * r() ** 3; g.prop('ice', s + r() * 40, Math.cos(t) * d, Math.sin(t) * d * .5 + 6, r(), ax(1.2), [z, z * .8, z * 1.1]); } if (r() < .55) rock(40, 220, 3, 30); if (at(50, 900)) ring(60, 14); break;
        case 4: if (r() < .8) rock(36, 240, 3, 40); if (at(18, 300)) ring(54, 8); break;
        case 6: if (r() < .7) rock(38, 260, 2, 34); if (at(22, 200)) { ring(66, 18); } if (at(22, 240)) ring(74, 5); break;
        case 13: if (stunt && zn.k === 'loop') { if (!zn.fe) { zn.fe = 1; this.loop13(zn); } } else if (stunt) { if (!zn.fl) { zn.fl = 1; this.scene13(zn); } if (this.tr.h(s) > 3.5 && Math.round(s / 40) % 2 === 0) this.pylon(s, this.tr.h(s)); } else this.fill(w.id, s, 0, 0, at); break;
        case 14: if (stunt && zn.k === 'loop') { if (!zn.fe) { zn.fe = 1; this.loop14(zn); } } else if (stunt) { if (!zn.fl) { zn.fl = 1; this.scene14(zn); } if (this.tr.h(s) > 3.5 && Math.round(s / 40) % 2 === 0) this.pylon(s, this.tr.h(s)); } else this.base14(s); break;
        case 12: if (stunt) { if (!zn.fe) { zn.fe = 1; this.ground(zn, w.id); } } else { this.fill(w.id, s, 0, 0, at); this.space(w.id, s, 0, at, rock); } break;
        case 8: case 9: case 10: case 11: case 15: this.space(w.id, s, stunt, at, rock); break;
      }
      // события на дороге
      if (zn?.k === 'jump' || (zn?.k === 'show' && (w.ev?.hit || w.ev?.twr) && s > zn.a + w.ev.at - 600)) this.nextF = Math.max(this.nextF, zn.b); else if (s > this.nextF && edge > 420) { const tb = this.tr.tubeAt(s), q = r(), cen = tb > .9 ? (r() - .5) * 2.4 : (r() - .5) * .9; this.nextF = s + 380 + r() * 420; const wall = this.race && s - this.lastBar > 1500 && s > 3000 && tb < .02 && edge > 900 && this.fair(s);
        if (wall) { this.addBar(s, r() < .5 ? -1 : 1); this.lastBar = s; this.nextF = s + 420; } else if (q < .38) this.addPad(s, cen); else if (!wall) this.addOrbs(s, cen, (r() - .5) * (tb > .9 ? 1.6 : .55)); else { this.addBar(s, r() < .5 ? -1 : 1); this.lastBar = s; this.nextF = s + 420; } }
    }
  }
  // линия земли под петлёй: от входа до выхода, выход чуть сбоку
  base(z) { const t = this.tr; t.ensure(z.b + 40); const a = t.at(z.a, frame()), b = t.at(z.b, frame()), r = new V3(1, 0, 0).applyQuaternion(a.q).setY(0).normalize(), f = new V3(r.z, 0, -r.x), d = new V3(b.x - a.x, 0, b.z - a.z); return { len: d.dot(f), side: d.dot(r) }; }
// под петлёй всё расставляется вдоль прямой по земле
  ground(z, id) { const { len, side } = this.base(z); this.off = side; for (let d = -40; d < Math.max(400, len) + 40; d += 40) this.fill(id, z.a, d, 1, p => Math.round(d / 40) % p === 0); this.off = 0; }
  // миры, где есть верх и низ. s место на трассе, f сдвиг вперёд по земле, st мы под трюком
  fill(id, s, f, st, at) {
    const r = this.rnd, g = this.g, S = () => st ? s : s + r() * 40, F = () => st ? f + r() * 40 : 0, off = this.off || 0, P = (n, x, y, b, c) => g.prop(n, S(), x + (Math.sign(x) === Math.sign(off) ? off : 0), y, r(), b, c, F()), sg = () => r() < .5 ? -1 : 1, Y = [0, 1, 0, 0], T = () => [0, 1, 0, r() * 6.28];
    switch (id) {
      case 2: for (const sd of [-1, 1]) for (let k = 0; k < 4; k++) { if (!at([2, 2, 3, 3][k]) || r() < .10) continue; const q = r(), n = q < .52 ? 'tA' : q < .72 ? 'tB' : 'tC', ww = (k ? 40 : 30) + r() * 24, x = sd * (44 + [0, 74, 165, 280][k] + r() * 26 + ww * .5), top = k === 0 ? -72 + 104 * r() : k === 1 ? -20 + 190 * r() : 30 + 330 * r() ** 1.3, h = 440 + 160 * r(); P(n, x, top - h / 2, [0, 1, 0, r() < .7 ? 0 : (r() - .5) * .8], [ww, h, ww * (.8 + .4 * r())]); } break;
      case 13: this.base13(s, f, st); break;
      // скалы: на прямом участке расступаются, чтобы горизонт был открыт
      case 12: { const z = this.tr.zone(s), sh = !st && z?.k === 'show' ? sm((s - z.a + 500) / 900) * (1 - sm((s - z.b + 200) / 700)) : 0; for (const sd of [-1, 1]) for (let k = 0; k < 3; k++) { if (r() > [.30, .34, .30][k] * (1 - .30 * sh)) continue; const sp = r() < .3, ww = (sp ? 30 : 60) + r() * (sp ? 40 : 110) * (1 + k * .5), x = sd * (46 + sh * 34 + [0, 130, 340][k] + r() * 90 + ww * .75), top = -150 + (sh > .5 ? 100 : 270) * r() ** 1.4 + k * 30 + (sp ? 40 : 0), h = 380 + 60 * r(); P(sp ? 'spire' : r() < .5 ? 'mesa1' : 'mesa2', x, top - h / 2, T(), [ww, h, ww * (.7 + .6 * r())]); } } break;
    }
  }
  // обломок летит навстречу: th когда поравняется, x y где пройдёт, v скорость, z размер
  fly(E, th, x, y, v, z, tl = 1, sp = 1) { const r = this.rnd, g = this.g, T = 1.7, s = E + 430 * th + v * T, sd = r(), vx = x * .22 * r(), vy = y * .22 * r(), A = [s, x - vx * T, y - vy * T, sd], B = [-v, vx, vy, (r() - .5) * 3 * sp]; g.prop('fly', A[0], A[1], A[2], sd, B, [z * (.55 + .5 * r()), z * (.8 + .5 * r()), z * (.9 + .8 * r())], th - T); if (tl) g.prop('ftr', A[0], A[1], A[2], sd, B, [z * 2.3, z * (12 + 10 * r()), tl], th - T); }
  // удар по дороге: E начало события, th через сколько секунд до неё доедем, a угол, W и L полуширина и полудлина, ft свободная полоса
  smash(E, th, a, W, L, ft) {
    const g = this.g, r = this.rnd, R = 16, s = E + 430 * th, xh = th - 1.35, X = R * Math.sin(a), Y = R - R * Math.cos(a), T = 1.7, sd = 1 + r() * .98, vs = 380 + 260 * r(), y0 = 230 + 190 * r(), x0 = (r() - .5) * 300, z = 10 + W * 1.6;
    const B = [-vs, -x0 / T, -y0 / T, (r() - .5) * 3]; g.prop('fly', s + vs * T, X + x0, Y + y0, sd, B, [z * .8, z * .9, z], xh - T); g.prop('ftr', s + vs * T, X + x0, Y + y0, sd, B, [z * 1.7, z * 13, 2.4], xh - T); g.prop('boom', s, X, Y, r(), [0, 0, 0, 0], [24 + W * 4, 1, 1], xh);
    for (let i = 0; i < 5; i++) { const q = W * (.7 + .7 * r()), p = r() * 6.283, v = 4 + 12 * r(); g.prop('slab', s + (r() * 2 - 1) * L * .75, X + Math.sin(p) * W * .45, Y - .6, 2 + r() * .98, [60 * r(), Math.sin(p) * v * 1.4, (i < 2 ? 34 : 6) * r(), (r() - .5) * (i < 2 ? 5 : 2.4)], [q * 1.3, 1.3, q * (1.4 + r())], xh + r() * .15); }
    for (let i = 0; i < 6; i++) { const q = 1.2 + 3 * r() * r(), p = r() * 6.283, v = 8 + 26 * r(); g.prop('fly', s + Math.cos(p) * L * .7, X + Math.sin(p) * W * .7, Y + .5, 2 + r() * .98, [Math.cos(p) * v * 1.5 + 40 * r(), Math.sin(p) * v, 14 + 44 * r(), (r() - .5) * 9], [q * 1.6, q * .5, q * 1.9], xh); }
    this.feats.push({ k: 'hole', s, th: a, w: W, L, ft, xh, wi: this.bounds.findIndex((b, k) => s < this.bounds[k + 1]) }); (this.holes ||= []).push(this.feats[this.feats.length - 1]);
  }
  // узор ударов: каждый раз другой порядок, всегда остаётся место проехать
  barrage(E, end) {
    const r = this.rnd, q = 1 / 16; let t = 2.3, last = -1; while (430 * t < end - E - 250) { let k; do k = Math.floor(r() * 6); while (k === last); last = k; const sd = r() < .5 ? -1 : 1;
      if (k === 0) this.smash(E, t, sd * 4.6 * q, 5.4, 34, -sd * 5.6 * q);
      else if (k === 1) this.smash(E, t, 0, 3.7, 32, sd * 7 * q);
      else if (k === 2) { this.smash(E, t, -7.4 * q, 3.7, 30, 0); this.smash(E, t + .06, 7.4 * q, 3.7, 34, 0); }
      else if (k === 3) { this.smash(E, t, sd * 5.4 * q, 4.8, 26, -sd * 4.5 * q); t += .56; this.smash(E, t, -sd * 5.4 * q, 4.8, 26, sd * 4.5 * q); }
      else if (k === 4) this.smash(E, t, sd * 7.2 * q, 4.2, 80, -sd * 3 * q);
      else { this.smash(E, t, sd * 2.2 * q, 3.2, 26, -sd * 5.5 * q); this.smash(E, t + .2, sd * 8.6 * q, 3, 28, -sd * 5.5 * q); }
      t += .95 + r() * .25; }
  }
  // предмет не должен стоять на полотне другого витка петли или спирали
  onRoad(n, s, x, y, C, F) {
    const t = this.tr; if (!t.bl.some(q => q.stunt && s > q.a - 1500 && s < q.b + 1500)) return false; const p = this.g.pools[n], up = n[0] === 't', f = t.at(s, this._pg ||= frame()), c = this._cv ||= new V3(), e = this._ce ||= new V3();
    const b = p.bx ||= (() => { p.g.computeBoundingBox(); const q = p.g.boundingBox, h = [q.max.x - q.min.x, q.max.y - q.min.y, q.max.z - q.min.z].map(v => v / 2); return [(q.max.y + q.min.y) / 2, Math.hypot(h[0], h[2]) * .9, h[1], Math.hypot(...h) * .8]; })(); t.ensure(s + 2700);
    if (up) { e.set(1, 0, 0).applyQuaternion(f.q).setY(0).normalize(); c.set(f.x + e.x * x + e.z * F, f.y + y + b[0] * C[1], f.z + e.z * x - e.x * F); } else c.set(x, y, 0).applyQuaternion(f.q).add(e.set(f.x, f.y, f.z));
    const z = Math.max(...C), rr = (up ? b[1] * Math.max(C[0], C[2]) : b[3] * z) + 12, ry = (up ? b[2] * C[1] : b[3] * z) + 9, T = t.P, n1 = Math.min(Math.floor((s + 2600) / 5), t.n - 1); for (let i = Math.max(Math.ceil((s - 2600) / 5), t.n - 2000, 0); i < n1; i += 2) { if (Math.abs(i * 5 - s) < 90) continue; const k = (i & 2047) * 3, dx = T[k] - c.x, dy = T[k + 1] - c.y, dz = T[k + 2] - c.z; if (Math.abs(dy) < ry && dx * dx + dz * dz < rr * rr) return true; } return false;
  }
  // ---- лунная база ----. Декорации берут обычную случайность: их число зависит от частоты кадров, а поток this.rnd у двоих игроков должен идти одинаково
  // точки дороги в плане, чтобы ничего не стояло на пути ни у одного витка
  free13(x, z, rad, top, s, own = 0, oth = 0) {
    const t = this.tr, C = this.pc13 ||= new Map(), F = this._pf ||= frame(), i0 = Math.max(Math.ceil((s - 6500) / 40), Math.ceil((t.n - 2030) * 5 / 40), 0), i1 = Math.floor((s + 2900) / 40); t.ensure(s + 3000);
    if (this.seas && !this.sw && this.kd === 14) for (const q of this.seas) { const ax = q[2] - q[0], az = q[3] - q[1], u = Math.max(0, Math.min(1, ((x - q[0]) * ax + (z - q[1]) * az) / (ax * ax + az * az))); if (Math.hypot(x - q[0] - ax * u, z - q[1] - az * u) < 500 + Math.min(rad, 120)) return false; }
    for (const q of this.oc) if ((q[0] - x) ** 2 + (q[1] - z) ** 2 < (Math.min(rad, 90) + q[2]) ** 2) return false;
    for (let i = i0; i <= i1; i++) { let p = C.get(i); if (!p) { t.at(i * 40, F); C.set(i, p = [F.x, F.z, t.h(i * 40)]); } const dx = p[0] - x, dz = p[1] - z, lim = own && Math.abs(i * 40 - s) < 200 ? rad + 11 : Math.max(rad + 24, oth); if (dx * dx + dz * dz < lim * lim && top > p[2] - 5) return false; } return true;
  }
  put13(n, s, x, f, w, c, rad, top, own) { const F = this._pg ||= frame(), t = this.tr; t.at(s, F); const e = new V3(1, 0, 0).applyQuaternion(F.q).setY(0).normalize(), X = F.x + e.x * x + e.z * f, Z = F.z + e.z * x - e.x * f; if (!this.free13(X, Z, rad, top, s, own)) return false; this.g.prop(n, s, x, -t.h(s), Math.random(), [0, 1, 0, w], c, f); return true; }
  // ракета с площадкой и башней. D0: за сколько метров до неё старт
  rocket(s, x, D0, n, k = 1, rad = 44) {
    const F = this._pg ||= frame(), t = this.tr; t.at(s, F); const e = new V3(1, 0, 0).applyQuaternion(F.q).setY(0).normalize(); if (!this.free13(F.x + e.x * x, F.z + e.z * x, rad, 400, s, 1, 76)) return false;
    const g = this.g, r = Math.random, sd = Math.sign(x), lean = sd * r() * .8, L = k > 1 ? 'l' : 'm', y = -t.h(s); g.prop(L + 'Pad', s, x, y, r(), [0, 1, 0, sd > 0 ? 0 : Math.PI], [1, 1, 1]); g.prop(L + 'Tow', s, x + sd * 15, y + 4, r(), [0, 1, 0, sd > 0 ? 0 : Math.PI], [1, .82, 1]); g.prop(L + 'Rkt', s, x, y + 5, r(), [lean, 0, 0, r() * 6], [1, 1, 1], D0); this.fire13(s, x, 0, y, D0, n, k, lean); return true;
  }
  fire13(s, x, f, y, D0, n, k, lean, big = 1, low = 0) {
    const g = this.g, r = Math.random, b0 = big > 1 ? 4.6 : 1; g.prop('mFlm', s, x, y + 5 * b0, r(), [lean, f, 0, 0], [3.4 * big, 46 * b0, b0], D0); (this.rk ||= []).push([s, x, D0, y, big, f]); if (this.rk.length > 90) this.rk.shift();
    const a = low ? n : Math.round(n * .45), b = n - a, m = big > 1 ? 2.6 : 1; for (let i = 0; i < a; i++) { const q = (i + r() * .7) / a * 6.283; g.prop('mSmk', s, x, y + 3, r(), [-(.05 + r() * 1.1), Math.cos(q), Math.sin(q), r() * .8], [(9 + 8 * r()) * k * m, 1.25, (26 + 48 * r()) * k * (big > 1 ? 1.1 : 1)], D0); } for (let i = 0; i < b; i++) { const q = r() * 6.283, t = .5 + 6.6 * ((i + r() * .5) / b) ** .72; g.prop('mSmk', s, x, y + 4, r(), [t, Math.cos(q), Math.sin(q), 0], [(5.5 + 3 * r()) * k * (n < 14 ? 1.6 : 1) * (big > 1 ? 2.8 : 1), 1.5, 1], D0); }
  }
  // грузовик проходит над самой дорогой прямо перед носом; когда до него 120 м, он ровно над полосой
  crossShip(s, k, up) { const r = Math.random, v = (r() < .5 ? -1 : 1) * (45 + 40 * r()); this.g.prop('mShip', s, -v * 2330 / 430, up, r(), [0, v, 0, v > 0 ? -1.57 : 1.57], [k, k, k]); }
  // под колонной нет другой дороги: верхний виток спирали проходит над нижним
  under(s, x, hh) { const t = this.tr; t.ensure(s + 3000); const F = t.at(s, this._ph ||= frame()), e = (this._ue ||= new V3()).set(1, 0, 0).applyQuaternion(F.q).setY(0).normalize(), X = F.x + e.x * x, Z = F.z + e.z * x, P = t.P; for (let i = Math.max(t.n - 2040, 0); i < t.n; i += 2) { if (Math.abs(i * 5 - s) < 150) continue; const k = (i & 2047) * 3, dx = P[k] - X, dz = P[k + 2] - Z; if (dx * dx + dz * dz < 1225 && P[k + 1] < F.y - 6) return false; } return true; }
  // опора: балка лежит вдоль наклона дороги, каждая колонна доходит до своего края
  pylon(s, hh) { const F = this.tr.at(s, this._pg ||= frame()), ey = new V3(1, 0, 0).applyQuaternion(F.q).y; for (const sd of [-1, 1]) { const x = sd * 7.4, H = hh + x * ey - 2.2; if (H > .5 && this.under(s, x, hh)) this.g.prop(this.kd === 14 ? 'iPyl' : 'mPyl', s, x, -hh, this.kd === 14 ? Math.random() : .4, [0, 1, 0, 0], [1, H, 1]); } this.g.prop(this.kd === 14 ? 'iBeam' : 'mBeam', s, 0, 0, 0, [0, 1, 0, 0], [1, 1, 1]); }
  base13(s, f, st) {
    const r = Math.random, g = this.g, t = this.tr, N = this.nx13 ||= {}, z = st ? null : t.zone(s), zk = z?.k, hh = t.h(s), near = zk === 'hang' ? 0 : 1, H = () => Math.floor(r() * 4) * Math.PI / 2, P = (n, x, w, c, rad, top, d = 0) => this.put13(n, s, x, d, w, c, rad, top, 1);
    if (z && !z.fl) { z.fl = 1; this.scene13(z); }
    // опоры под эстакадой
    if (hh > 3.5 && Math.round(s / 40) % 2 === 0 && zk !== 'gate' && !(zk === 'jump' && s > z.g0 - 25 && s < z.g1 + 25)) this.pylon(s, hh);
    for (const sd of [-1, 1]) {
      const free = k => !(s < N[sd * 10 + sd * k]), take = (k, l) => { N[sd * 10 + sd * k] = s + l; };
      if (near && free(0)) { const q = r(); if (q < .34) { P('mBox', sd * (30 + 10 * r()), r() < .7 ? 0 : 1.57, [1, 1, 1], 13, 9); take(0, 70 + 90 * r()); } else if (q < .60) { P('mMast', sd * (20 + 6 * r()), H(), [1, .8 + .5 * r(), 1], 3, 24); take(0, 40 + 60 * r()); } else if (q < .72) { P('mDish', sd * (42 + 8 * r()), 2.4 + r() * 1.4, [.8, .8, .8], 10, 18); take(0, 110 + 60 * r()); } else take(0, 60 + 80 * r()); }
      if (free(1)) { const q = r(), rocketish = zk === 'esses' || zk === 'jump' || zk === 'run' ? 0 : s - this.bounds[this.bounds.findIndex((b, k) => s < this.bounds[k + 1])] < 1000 ? .55 : .26; if (zk !== 'hang' && zk !== 'gate' && q < rocketish) { const el = hh > 20, tp = el ? Math.sqrt((hh + 5 + 55 * r()) / 7) : 1.3 + 3 * r(); this.rocket(s, sd * (el ? 38 + 14 * r() : 92 + 20 * r()), 430 * tp, g.mob ? 18 : 28, 1, el ? 26 : 44); take(1, el ? 150 + 80 * r() : 190); } else if (q < .72) { const R = 15 + 13 * r(); P('mDome', sd * (52 + R * 1.25 + 10 * r() + (near ? 0 : 60)), r() * 6, [R, R, R], R * 1.3, R); take(1, R * 3 + 20); } else if (q < .94) { P('mHab', sd * (70 + 16 * r() + (near ? 0 : 40)), r() < .6 ? 1.57 * (r() < .5 ? 1 : -1) : 0, [1, 1, 1], 22, 11); if (r() < .5) P('mHab', sd * (116 + 14 * r()), 0, [1, 1, 1], 22, 11); take(1, 60 + 26 * r()); } else take(1, 60); }
      if (free(2)) { if (r() < (zk === 'jump' || zk === 'run' || zk === 'esses' ? 0 : .34) && this.rocket(s, sd * (245 + 40 * r()), 700 + 1900 * r(), g.mob ? 11 : 15, 1.15)) take(2, 210); else { P(r() < .5 ? 'mBlk1' : 'mBlk2', sd * (228 + 30 * r()), H(), [1, 1, 1], 100, 42); take(2, 165 + 30 * r()); } }
      if (free(3)) { if (r() < (zk === 'jump' || zk === 'run' || zk === 'esses' ? 0 : .40) && this.rocket(s, sd * (430 + 80 * r()), 900 + 2400 * r(), g.mob ? 8 : 11, 1.3)) take(3, 230); else { P(r() < .5 ? 'lBlk1' : 'lBlk2', sd * (430 + 50 * r()), H(), [1.35, 1.2, 1.35], 135, 50); take(3, 215 + 60 * r()); } }
      if (free(4)) { if (r() < .42 && this.rocket(s, sd * (720 + 260 * r()), 1200 + 2400 * r(), g.mob ? 7 : 9, 1.5)) take(4, 330); else { P(r() < .5 ? 'lBlk1' : 'lBlk2', sd * (760 + 200 * r()), H(), [2.1, 1.35, 2.1], 210, 56); take(4, 340); } }
      if (free(5)) { const k = .55 + .8 * r() ** 2, w = sd > 0 ? 1.57 : -1.57; g.prop('mShip', s, sd * (140 + 620 * r()), 130 + 330 * r(), r(), [0, -sd * (6 + 12 * r()), 0, w], [k, k, k]); take(5, 330 + 420 * r()); }
    }
    // корабли пересекают дорогу низко
    if (!(s < N.x) && !['hang', 'gate', 'loop', 'spir', 'tube', 'jump'].includes(zk)) { this.crossShip(s, .42 + .3 * r(), 24 + 22 * r()); N.x = s + 620 + 620 * r(); }
  }
  // под петлёй постройки стоят вдоль прямой по земле
  loop13(z) { const { len } = this.base(z), r = Math.random; for (let f = -60; f < Math.max(300, len) + 60; f += 60) for (const sd of [-1, 1]) for (const [n, x, c, rad, top] of [['mHab', 75, [1, 1, 1], 22, 11], ['mBox', 38, [1, 1, 1], 13, 9], [r() < .5 ? 'mBlk1' : 'mBlk2', 240, [1, 1, 1], 100, 42], ['lBlk1', 470, [1.35, 1.2, 1.35], 135, 50]]) if (r() < (rad > 90 ? .4 : .7)) this.put13(n, z.a, sd * (x + 20 * r()), f, Math.floor(r() * 4) * 1.5708, c, rad, top, 0); }
  // ракета в поле: x сбоку от дороги, D0 за сколько метров старт
  launch13(s, x, D0, n, far, low = 0) { const g = this.g, r = Math.random, t = this.tr, hh = t.h(s), sd = Math.sign(x) || 1, F = t.at(s, this._pg ||= frame()), e = (this._le ||= new V3()).set(1, 0, 0).applyQuaternion(F.q).setY(0).normalize(), X = F.x + e.x * x, Z = F.z + e.z * x; if (!low && !this.free13(X, Z, hh > 30 ? 10 : 46, 400, s, 1, 76)) return false; this.oc.push([X, Z, 34]); if (this.oc.length > 260) this.oc.splice(0, 60);
    const y = -hh, k = (r() - .5) * 1.4 + (Math.abs(x) < 60 ? sd * .5 : 0), w = Math.floor(r() * 4) * Math.PI / 2, w1 = Math.abs(x) < 60 ? (sd > 0 ? 0 : Math.PI) : r() < .5 ? 0 : Math.PI; g.prop('lPad', s, x, y, r(), [0, 1, 0, Math.abs(x) < 60 ? w1 : w], [1, 1, 1]); g.prop('lTow', s, x + (w1 ? -15 : 15), y + 4, r(), [0, 1, 0, w1], [1, .82, 1]); g.prop(far ? 'lRkt' : 'mRkt', s, x, y + 5, r(), [low ? 0 : k, 0, 0, r() * 6], [1, 1, 1], D0); this.fire13(s, x, 0, y, D0, n, far ? 1.3 : 1, low ? 0 : k, 1, 1); return true; }
  // космодром: площадки равномерно по всей равнине, до W м в обе стороны, у самой дороги не гуще, чем везде.
  // старт подобран по тому, где ракета окажется в кадре, пока до неё ещё ехать dv метров. k: ракет на километр
  field13(a, b, k, W = 700) { const r = Math.random, t = this.tr, L = b - a, m = this.g.mob; t.ensure(b + 60); const N = Math.round(L / 1000 * k * (m ? .8 : 1));
    for (let i = 0; i < N; i++) for (let q = 0; q < 5; q++) { const s = a + L * (i + r()) / N, H = t.h(s), lo = H > 30 ? 21 : 60, x = (r() < .5 ? -1 : 1) * (lo + (W - lo) * r()), n = Math.abs(x) < 70 && H > 60, T = n ? Math.sqrt(Math.max(8, H - 40 + 100 * r()) / 7) : r() < .14 ? .3 + r() : Math.min(8.4, Math.sqrt((10 + (H * 1.4 + 180) * r()) / 7) + (150 + 1250 * r()) / 430); if (this.launch13(s, x, 430 * T, m ? 5 : 7, Math.abs(x) > 130)) break; }
  }
  // большая сцена отрезка
  scene13(z) {
    const g = this.g, r = Math.random, t = this.tr, q = 1 / 16;
    if (z.k === 'hang') for (let i = 0; i < 3; i++) { const s = z.a + 240 + i * 510; g.prop('mHang', s, 0, .02, r(), [0, 1, 0, i % 2 ? Math.PI : 0], [1, 1, 1]); (this.roof ||= []).push([s, 212]); for (const sd of [-1, 1]) for (const d of [-130, 10, 140]) if (r() < .8) g.prop('mShip', s + d, sd * 33, 7, r(), [0, 0, 0, r() < .5 ? 0 : Math.PI], [.26, .26, .26]); }
    if (z.k === 'gate') { const s = z.a + z.l * .5; g.prop('mGate', s, 0, 0, .4, [0, 1, 0, 0], [1, 1, 1]); (this.roof ||= []).push([s, 322]); for (let i = 0; i < 6; i++) { const sd = i % 2 ? 1 : -1; g.prop('mShip', s - 500 + 260 * i, sd * (170 + 160 * r()), -30 + 130 * r(), r(), [0, 0, 0, Math.PI], [1 + r(), 1 + r(), 1 + r()].fill(1 + r() * .9)); } }
    // стартовая полоса: вокруг космодром, тягачи с ракетами ждут в стороне, сверху идёт носитель
    if (z.k === 'run') { this.field13(z.a + 120, z.b, 34); for (const d of [420, 1080, 1760]) this.put13('mCrw', z.a + d, (r() < .5 ? -1 : 1) * (95 + 50 * r()), 0, 1.57, [1, 1, 1], 34, 60, 1); g.prop('mShip', z.a + 1200, -20, 150, .5, [50, 0, 0, Math.PI], [4.6, 4.6, 4.6]); }
    if (z.k === 'esses') this.field13(z.a, z.b, 34, 560);
    // прыжок: старты идут по всему полю, часть ракет проходит высоту дороги рядом с машиной
    if (z.k === 'jump') { this.field13(z.a - 60, z.b + 700, 50, 430);
      // две ракеты выходят из-под разрыва впереди и успевают уйти вверх
      for (const u of [.35 + .2 * r(), .75 + .2 * r()]) { const s = z.g0 + (z.g1 - z.g0) * u; this.launch13(s, (r() - .5) * 90, 430 * (Math.sqrt(t.h(s) / 7) + 1.75), 5, 0, 1); } }
    if (z.k === 'dive') for (let i = 0; i < 5; i++) { const s = z.a + 500 + i * 460, k = 2 + 2.2 * r(), sd = i % 2 ? 1 : -1; g.prop('mShip', s, sd * (150 + 190 * r()), 10 + 90 * r(), r(), [30, 0, 0, Math.PI], [k, k, k]); }
    if (z.k === 'spir') { t.ensure(z.b + 60); const A = [.28, .5, .72].map(u => { const f = t.at(z.a + z.l * u, frame()); return [f.x, f.z]; }), [a, b, c] = A, D = 2 * (a[0] * (b[1] - c[1]) + b[0] * (c[1] - a[1]) + c[0] * (a[1] - b[1])), S = p => p[0] * p[0] + p[1] * p[1], cx = (S(a) * (b[1] - c[1]) + S(b) * (c[1] - a[1]) + S(c) * (a[1] - b[1])) / D, cz = (S(a) * (c[0] - b[0]) + S(b) * (a[0] - c[0]) + S(c) * (b[0] - a[0])) / D;
      const F = t.at(z.a, frame()), e = new V3(1, 0, 0).applyQuaternion(F.q).setY(0).normalize(), dx = cx - F.x, dz = cz - F.z, x = dx * e.x + dz * e.z, f = dx * e.z - dz * e.x, RR = Math.hypot(a[0] - cx, a[1] - cz);
      // три огромные ракеты внутри витка, вплотную к дороге: взлетают по очереди, когда подъезжаешь
      for (const u0 of [.30, .56, .82]) { const X = Math.sign(x) * 100, u = [0, .04, -.04, .08, -.08, .12].map(d => u0 + d).find(u => { const f = t.at(z.a + z.l * u, frame()), v = new V3(1, 0, 0).applyQuaternion(f.q).setY(0).normalize(); return this.free13(f.x + v.x * X, f.z + v.z * X, 72, 500, z.a + z.l * u, 1, 130); }); if (!u) continue; const s = z.a + z.l * u, y = -t.h(s), K = 5, D0 = 1250; g.prop('bRkt', s, X, y + 5, r(), [0, 0, 0, r() * 6], [K, K, K], D0); this.fire13(s, X, 0, y, D0, g.mob ? 20 : 30, 1, 0, K); g.prop('lPad', s, X, y, r(), [0, 1, 0, X > 0 ? Math.PI : 0], [2, 1.2, 2]); g.prop('mTow', s, X + Math.sign(x) * 52, y, r(), [0, 1, 0, x > 0 ? 0 : Math.PI], [2.4, 2.7, 2.4]); }
      // база вокруг и внутри витка
      for (let i = 0; i < 90; i++) { const X = x + (r() - .5) * 2100, Y = f + (r() - .5) * 1500, d = Math.hypot(X - x, Y - f); if (d > RR - 190 && d < RR + 20) continue; const u = r(); if (u < .30) this.put13('mBlk' + (r() < .5 ? 1 : 2), z.a, X, Y, Math.floor(r() * 4) * 1.5708, [1, 1, 1], 100, 42, 0); else if (u < .62) { const R = 16 + 16 * r(); this.put13('mDome', z.a, X, Y, r() * 6, [R, R, R], R * 1.3, R, 0); } else this.put13('mHab', z.a, X, Y, r() * 6, [1, 1, 1], 22, 11, 0); } }
  }
  // четыре ближайших пламени освещают грунт, полосу и постройки
  fires(w) { const U = this.g.U, L = []; if (w.id === 13 && this.rk) for (const q of this.rk) { const d = q[0] - this.s, t = (q[2] - d) / 430; if (t < -.3 || t > (q[4] > 1 ? 8 : 5) || (d < -160 && q[4] === 1) || d > 1500) continue; L.push([q[4] > 1 ? 0 : Math.hypot(d, q[1]) + t * 40, q, t, d]); } let lamp = 0; U.uRf.value.forEach((v, i) => { const q = this.roof?.[this.roof.length - 3 + i]; if (q) { v.set(mod(q[0], SW), q[1]); if (Math.abs(q[0] - this.s) < q[1] + 60) lamp = 1; } else v.set(0, -99); }); L.sort((a, b) => a[0] - b[0]); const F = this._ff ||= frame(); for (let i = 0; i < 4; i++) { const v = U.uFl.value[i], l = L[i]; if (lamp && w.id === 13) { this.pt(-20 + i * 46 - this.s % 46, 0, 24, this._lp ||= new V3()); v.set(this._lp.x, this._lp.y, this._lp.z, -.42); continue; } if (!l) { v.w = 0; continue; } this.tr.at(l[1][0], F); const e = new V3(1, 0, 0).applyQuaternion(F.q).setY(0).normalize(), t = Math.max(l[2], 0); const B = l[1][4], fo = l[1][5]; v.set(F.x - this.o.x + e.x * l[1][1] + e.z * fo, F.y - this.o.y + l[1][3] + 7 * B + 7 * t * t, F.z - this.o.z + e.z * l[1][1] - e.x * fo, 5.5 * (B > 1 ? 1.5 : 1) * sm((l[2] + .3) / .6) * (.93 + .07 * Math.sin(this.time * 50 + i))); } }
  // ---- ледяной спутник ----
  // столб брызг: n наборов по 40 капель. x, f место на земле, y низ, w ширина разлёта, dur сколько секунд бьёт
  jet(s, x, f, y, H, w, dr, D0, dur, n, md = 0) { const r = Math.random; n = Math.max(1, Math.round(n * (this.g.mob ? .6 : 1))); for (let i = 0; i < n; i++) this.g.prop('iJet', s, x, y, r(), [md, f, dur, 0], [H * (md > 1 ? 1 : .72 + .28 * r()), dr * (.8 + .4 * r()), w], D0); }
  // гейзер: x сбоку, H высота столба, D0 за сколько метров до него извержение
  geyser(s, x, H, D0) { const g = this.g, r = Math.random, t = this.tr, hh = t.h(s), F = t.at(s, this._pg ||= frame()), e = (this._le ||= new V3()).set(1, 0, 0).applyQuaternion(F.q).setY(0).normalize(), X = F.x + e.x * x, Z = F.z + e.z * x; if (!this.free13(X, Z, 9 + H * .05, H, s, 1, 24 + H * .14)) return false; const R = 12 + H * .14; this.oc.push([X, Z, R]); if (this.oc.length > 260) this.oc.splice(0, 60);
    g.prop('iMt' + (1 + Math.floor(r() * 3)), s, x, -hh, r(), [0, 1, 0, r() * 6], [R, 5 + H * .05, R]); this.jet(s, x, 0, -hh + 3 + H * .03, H, .20 + .08 * r(), 2.6 + H * .013, D0, 1e4, 4 + H / 70); return true; }
  // извержения по всей равнине, до W м в обе стороны; у дороги не гуще, чем везде. k: на километр
  geysers(a, b, k, W = 620) { const r = Math.random, t = this.tr, L = b - a, q0 = L / 1000 * k, N = Math.floor(q0) + (r() < q0 % 1 ? 1 : 0); t.ensure(b + 60);
    for (let i = 0; i < N; i++) for (let q = 0; q < 5; q++) { const s = a + L * (i + r()) / N, h = t.h(s), H = (95 + 190 * r() ** 1.6) * (1 + h / 300), lo = 70 + H * .34, x = (r() < .5 ? -1 : 1) * (lo + (W - lo) * r()); if (this.geyser(s, x, H, 430 * (.5 + 3.2 * r()) + 500 + 1700 * r())) break; } }
  // место на воде занято существом: льдины-горы туда не ставить
  keepOut(s, x, f, R) { const F = this.tr.at(s, this._pg ||= frame()), e = new V3(1, 0, 0).applyQuaternion(F.q).setY(0).normalize(); this.oc.push([F.x + e.x * x + e.z * f, F.z + e.z * x - e.x * f, R]); }
  // прыгун. x, y где середина дуги, L длина, H высота, W половина дуги, a куда летит, ro обороты вокруг себя, D0 когда вынырнул
  leap(s, x, y, L, H, W, a, ro, D0) { const r = Math.random, R = (W * W + H * H) / (2 * H), a0 = Math.acos(Math.max(-1, Math.min(1, (R - H) / R))), dx = Math.sin(a), df = Math.cos(a), T = 2 * a0 * R / 44, k = L / 90; for (const q of [-1.1, -.6, .6, 1.1]) this.keepOut(s, x + dx * W * q, df * W * q, 45); this.g.prop('iLep', s, x, y, r(), [dx, df, 0, ro], [L, H, W], D0);
    for (const [q, t0, n, h] of [[-1, -.1, 4, 30], [1, T - .1, 5, 44]]) this.jet(s, x + dx * W * q, df * W * q, y, h * k, .95, 3.8 * k, D0 - t0 * 430, 1.5, n, 1); }
  // пучок кристаллов на стене пещеры: th угол по своду (0 справа, pi слева), R радиус свода
  cry(s, x, y, a, k, lean = 0) { this.g.prop(Math.random() < .5 ? 'iCry1' : 'iCry2', s, x, y, Math.random(), [lean, a, 1, 0], [k * (.8 + .5 * Math.random()), k, k * (.8 + .5 * Math.random())]); }
  base14(s) {
    const r = Math.random, g = this.g, t = this.tr, N = this.nx14 ||= {}, z = t.zone(s), zk = z?.k, hh = t.h(s), P = (n, x, w, c, rad, top, d = 0) => this.put13(n, s, x, d, w, c, rad, top, 1), two = (a, b) => r() < .5 ? a : b, mt = () => 'iMt' + (1 + Math.floor(r() * 3));
    if (z && !z.fl) { z.fl = 1; this.scene14(z); }
    if (hh > 3.5 && Math.round(s / 40) % 2 === 0 && !(zk === 'jump' && s > z.g0 - 25 && s < z.g1 + 25)) this.pylon(s, hh);
    const wall = zk === 'canyon' && s > z.a + 60 && s < z.b - 60, cave = zk === 'cave' && s > z.a - 30 && s < z.b + 30, sea = zk === 'sea'; if (!zk || zk === 'chute') this.geysers(s, s + 40, 2.2);
    for (const sd of [-1, 1]) { const free = k => !(s < N[sd * 10 + sd * k]), take = (k, l) => { N[sd * 10 + sd * k] = s + l; };
      if (free(0)) { const q = r(); if (wall || cave || sea) take(0, 40); else if (q < .60) { const k = 5 + 9 * r(); P(two('iBl1', 'iBl2'), sd * (20 + k + 16 * r()), r() * 6, [k * 1.3, k * (.5 + .4 * r()), k], k * .7, k); take(0, 40 + 80 * r()); } else take(0, 60); }
      if (free(1)) { const q = r(); if (wall || cave || sea) take(1, 40); else if (q < .45) { const k = 26 + 26 * r(); P(two('iBl1', 'iBl2'), sd * (54 + k + 36 * r()), r() * 6, [k * 1.3, k * (.5 + .5 * r()), k], k * .72, k); take(1, k * 2.2 + 40 * r()); } else take(1, 90); }
      if (free(2)) { if (wall) { const k = 1.05 + .55 * r(); this.put13(two('iCl1', 'iCl2'), s, sd * (30 + 5 * r()), 0, sd > 0 ? 0 : Math.PI, [1, k, 1.12], 13, 60, 1); take(2, 80); } else if (cave) take(2, 80); else if (r() < .5) { const k = 70 + 80 * r(); P(mt(), sd * (190 + k * .8 + 60 * r()), r() * 6, [k, k * (.7 + .5 * r()), k], k * 1.08, k); take(2, k * 1.7); } else take(2, 130); }
      if (free(3)) { if (r() < .6) { const k = 150 + 110 * r(); P(mt(), sd * (440 + k * .5 + 90 * r()), r() * 6, [k, k * (.65 + .4 * r()), k], k * 1.08, k); take(3, k * 1.6); } else take(3, 180); }
      if (free(4)) { const k = 330 + 240 * r(); P(mt(), sd * (900 + k * .5 + 260 * r()), r() * 6, [k, k * (.6 + .3 * r()), k], k * 1.08, k * .8); take(4, k * 1.3 + 160 * r()); } }
    if (cave) { const i = Math.round((s - z.a) / 40), n = i % 14; if (n !== 10) { g.prop('iCa' + (1 + i * 7 % 3), s, 0, -hh - .5, .37, [0, 1, 0, 0], [1, 1, 1]);
      // кристаллы: из стен, из свода и от пола, над дорогой всегда не ниже 15 м
      for (let q = 0, m = g.mob ? 3 : 5; q < m; q++) { const d = s + (r() - .5) * 38, u = r(); if (u < .52) { const sd = r() < .5 ? -1 : 1, th = .12 + .55 * r(), k = 8 + 9 * r() ** 2; this.cry(d, sd * Math.cos(th) * 36, Math.sin(th) * 31 - hh, sd * (Math.PI / 2 + th), k, (r() - .5) * .6); } else if (u < .74) { const th = .75 + r() * 1.64, k = 6 + 7 * r(); this.cry(d, Math.cos(th) * 36, Math.sin(th) * 31 - hh, Math.atan2(Math.cos(th), -Math.sin(th)), k, (r() - .5) * .5); } else { const sd = r() < .5 ? -1 : 1, k = 4 + 6 * r(); this.cry(d, sd * (21 + 8 * r()), -hh - .5, sd * (.1 + .4 * r()), k, (r() - .5) * .5); } } } } // раз в полкилометра просвет в своде
    else if (!wall && !sea && zk !== 'chute' && r() < .10) { const sd = r() < .5 ? -1 : 1, x = sd * (26 + 70 * r()), k = 9 + 12 * r(), F = t.at(s, this._pg ||= frame()), e = new V3(1, 0, 0).applyQuaternion(F.q).setY(0).normalize(); if (this.free13(F.x + e.x * x, F.z + e.z * x, k * .6, k, s, 1)) this.cry(s, x, -hh - .5, sd * .2 * r(), k); }
  }
  loop14(z) { const { len } = this.base(z), r = Math.random; for (let f = -60; f < Math.max(300, len) + 60; f += 60) for (const sd of [-1, 1]) for (const [n, m, x, k, rad, top, q] of [['iBl1', 'iBl2', 36, 9, 8, 9, .5], ['iBl1', 'iBl2', 86, 34, 26, 26, .6], ['iMt1', 'iMt2', 270, 110, 119, 110, .32], ['iMt3', 'iMt1', 580, 240, 260, 240, .24]]) if (r() < q) this.put13(r() < .5 ? n : m, z.a, sd * (x + 26 * r()), f, r() * 6, [k, k * (.6 + .5 * r()), k], rad, top, 0); this.geysers(z.a - 100, z.a + 60, 12); }
  scene14(z) {
    const g = this.g, r = Math.random, t = this.tr; t.ensure(z.b + (z.k === 'spir' ? 940 : 60));
    // океан: мост над водой, киты перепрыгивают дорогу и играют по сторонам
    if (z.k === 'sea') {
      const A = t.at(z.a + 480, frame()), B = t.at(z.b - 480, frame()); (this.seas ||= []).push([A.x, A.z, B.x, B.z, z.b]); if (this.seas.length > 2) this.seas.shift();
      // прыгуны: один через дорогу, ещё двое или трое в стороне, все разные по росту, дуге и повороту
      { const s = z.a + z.l * (.20 + .12 * r()), a = (r() < .5 ? -1 : 1) * (.9 + .8 * r()); this.leap(s, 0, -t.h(s), 92 + 16 * r(), 74 + 10 * r(), 84 + 14 * r(), a, (r() < .5 ? -1 : 1) * (.15 + .3 * r()), 1750 + 200 * r());
        const n = 2 + Math.floor(r() * 2); for (let i = 0; i < n; i++) { const s = z.a + z.l * (.10 + .82 * (i + r()) / n), q = r(), L = 46 + 70 * q, k = L / 90; this.leap(s, (r() < .5 ? -1 : 1) * (170 + 210 * r()), -t.h(s), L, (22 + 58 * r()) * k, (54 + 46 * r()) * k, r() * 6.283, (r() < .5 ? -1 : 1) * (.1 + 1.5 * r() * r()), 1300 + 1300 * r()); } }
      // один змей проползает над мостом; парящие кружат поодиночке, у каждого своя высота, круг и темп
      { const s = z.a + z.l * (.52 + .16 * r()), y = -t.h(s), sd = r() < .5 ? -1 : 1, a = sd * (1.15 + .5 * r()); for (let u = -260; u < 380; u += 70) this.keepOut(s, Math.sin(a) * u, Math.cos(a) * u, 50); g.prop('iSer', s, 0, y, r(), [Math.sin(a), Math.cos(a), 0, r() * 6.28], [430, 50 + 8 * r(), 26 + 16 * r()], 2500 + 250 * r()); }
      { const n = 3 + Math.floor(r() * 2); for (let i = 0; i < n; i++) { const s = z.a + z.l * (.10 + .84 * (i + r() * .8) / n), q = r(), L = 34 + 58 * q * q, R = 90 + 150 * r(), x = (r() < .5 ? -1 : 1) * (R * .5 + 60 + 150 * r()); g.prop('iGld', s, x, -t.h(s) + 58 + L * .6 + 110 * r() ** 1.5, r(), [r() * 6.28, r() < .5 ? -1 : 1, 0, 1.3 + 60 / L * (.8 + .5 * r())], [L, 17 + 12 * r(), R], 2600); } }
      this.sw = 1; for (let i = 0; i < 20; i++) { const s = z.a + z.l * (.06 + .88 * r()), k = 22 + 46 * r() ** 2, x = (r() < .5 ? -1 : 1) * (60 + k + 330 * r()); this.put13(r() < .6 ? 'iMt' + (1 + Math.floor(r() * 3)) : 'iBl1', s, x, 0, r() * 6, [k, k * (.5 + .5 * r()), k], k * .8, k, 1); } this.sw = 0; }
    // прыжок над полем гейзеров: самый большой бьёт прямо под разрывом
    if (z.k === 'jump') { this.geysers(z.a - 60, z.b + 300, 2, 520); const s = (z.g0 + z.g1) / 2, h = t.h(s); for (const [d, x, D0] of [[-240, 26, 1500], [60, -28, 1750], [330, 24, 2050]]) this.jet(s + d, x, 0, -t.h(s + d), Math.max(60, t.h(s + d) * .92), .22, 4, D0, 1e4, 6); }
    // ущелье: ледяные мосты над дорогой
    if (z.k === 'canyon') for (const u of [.15, .33, .51, .69, .86]) { const s = z.a + z.l * (u + .04 * r()), k = 1.02 + .2 * r(); g.prop('iArc', s, 0, -t.h(s) - 2, r(), [0, 1, 0, (r() - .5) * .3], [k, k * (.95 + .25 * r()), k * (1 + .8 * r())]); }
    if (z.k === 'cave') (this.roof ||= []).push([(z.a + z.b) / 2, z.l / 2 + 40]);
    if (z.k === 'spir') { const A = [.28, .5, .72].map(u => { const f = t.at(z.a + z.l * u, frame()); return [f.x, f.z]; }), [a, b, c] = A, D = 2 * (a[0] * (b[1] - c[1]) + b[0] * (c[1] - a[1]) + c[0] * (a[1] - b[1])), S = p => p[0] * p[0] + p[1] * p[1], cx = (S(a) * (b[1] - c[1]) + S(b) * (c[1] - a[1]) + S(c) * (a[1] - b[1])) / D, cz = (S(a) * (c[0] - b[0]) + S(b) * (a[0] - c[0]) + S(c) * (b[0] - a[0])) / D;
      const F = t.at(z.a, frame()), e = new V3(1, 0, 0).applyQuaternion(F.q).setY(0).normalize(), dx = cx - F.x, dz = cz - F.z, x = dx * e.x + dz * e.z, f = dx * e.z - dz * e.x, RR = Math.hypot(a[0] - cx, a[1] - cz), y = -t.h(z.a), H = 500;
      // дорога поднимается вокруг ледяной горы, с вершины бьёт столб воды
      let Rm = RR; for (let q = z.a - 700, w = frame(); q < z.b + 900; q += 20) { t.at(q, w); Rm = Math.min(Rm, Math.hypot(w.x - cx, w.z - cz)); } Rm = (Rm - 30) / 1.08; g.prop('iMt1', z.a, x, y, .3, [0, 1, 0, r() * 6], [Rm, H, Rm], f); this.oc.push([cx, cz, RR - 60]); this.jet(z.a, x, f, y + H * .80, 210, .30, 7, 3200, 1e4, 9);
      for (const u of [.30, .78]) { const s = z.a + z.l * u; this.geyser(s, Math.sign(x) * -(130 + 60 * r()), t.h(s) + 150 + 90 * r(), 1300 + 300 * r()); }
      for (let i = 0; i < 90; i++) { const X = x + (r() - .5) * 2100, Y = f + (r() - .5) * 1500, d = Math.hypot(X - x, Y - f); if (d < RR + 30) continue; const u = r(); if (u < .22) { const k = 80 + 70 * r(); this.put13('iMt' + (1 + Math.floor(r() * 3)), z.a, X, Y, r() * 6, [k, k * .8, k], k * 1.08, k * .8, 0); } else if (u < .62) { const k = 18 + 40 * r(); this.put13(r() < .5 ? 'iBl1' : 'iBl2', z.a, X, Y, r() * 6, [k * 1.3, k * .6, k], k * .72, k, 0); } } }
  }
  space(id, s, st, at, rock) {
    const r = this.rnd, g = this.g, ax = sp => [r() - .5, r() - .5, r() - .5, (r() - .5) * sp];
    const glow = (n, k, d0, d1, a, b, cs) => { for (let i = 0; i < n; i++) { const t = r() * 6.283, D = d0 + (d1 - d0) * r() ** 1.5, c = cs[Math.floor(r() * cs.length)], q = .35 + r() * r() * 1.4; g.prop('glow', s + r() * 40, Math.cos(t) * D, Math.sin(t) * D + 8, r(), [c[0] * q, c[1] * q, c[2] * q, k], [a + (b - a) * r() ** 3, .0022, 1]); } };
    switch (id) {
      case 15: { for (let k = 0; k < 3; k++) { const t = r() * 6.283, d = 26 + 190 * r() ** 1.3, z = .5 + 3 * r() ** 3; g.prop('ice', s + r() * 40, Math.cos(t) * d, Math.sin(t) * d * .7 + 6, r(), ax(1.2), [z, z * .8, z * 1.1]); } if (r() < .4) rock(44, 240, 2, 26); glow(1, 2, 14, 120, .3, 1.3, [[.12, 1.5, .85], [.5, 1.4, 1.3]]); const z = this.tr.zone(s); if (z?.k === 'show' && !z.fl) { z.fl = 1; const e = this.wAt(this.bounds.findIndex((b, k) => s < this.bounds[k + 1])).ev, E = z.a + e.at; if (this.mode !== 'menu') this.barrage(E, Math.min(z.b, E + e.end * 430 + 250)); for (let i = 0; i < 34; i++) { const t = 1.4 + 7 * (i + r()) / 34, a = r() * 6.283, big = r() < .15, q = big ? 7 + 10 * r() : 1 + 4 * r() ** 2, d = 24 + q * 1.6 + (big ? 70 : 110) * r() ** 1.3; this.fly(E, t, Math.cos(a) * d, Math.max(Math.sin(a) * d, -40) + 6, 160 + 260 * r(), q, 1); } } } break;
      case 12: { const z = this.tr.zone(s); if (z?.k === 'show' && !z.fl) { z.fl = 1; const E = z.a + this.wAt(this.bounds.findIndex((b, k) => s < this.bounds[k + 1])).ev.at; if (this.mode !== 'menu') this.barrage(E, z.b); for (let i = 0; i < 44; i++) { const t = 1.6 + 8 * (i + r()) / 44, a = r() * 3.14, big = r() < .15, q = big ? 8 + 14 * r() : 1.2 + 5 * r() ** 2, d = 24 + q * 1.6 + (big ? 80 : 130) * r() ** 1.3; this.fly(E, t, Math.cos(a) * d, Math.sin(a) * d + 4, 260 + 380 * r(), q, 1.4); } } } break;
      case 11: { if (r() < .5) rock(40, 250, 2, 30); glow(1, 2, 16, 130, .4, 1.8, [[2.2, .6, .08], [2., 1., .3]]); const z = this.tr.zone(s); if (z?.k === 'show' && !z.fl) { z.fl = 1; const E = z.a + this.wAt(this.bounds.findIndex((b, k) => s < this.bounds[k + 1])).ev.at; for (let i = 0; i < 88; i++) { const t = 1.8 + 6.6 * (i + r()) / 88, a = r() * 6.283, big = r() < .16, q = big ? 9 + 16 * r() : 1.2 + 5 * r() ** 2, d = 22 + q * 1.6 + (big ? 90 : 120) * r() ** 1.4; this.fly(E, t, Math.cos(a) * d, Math.max(Math.sin(a) * d, -30) + 8, 420 + 520 * r(), q, 1.6); } } } break;
      case 8: if (r() < .75) rock(34, 250, 2, 32); glow(1, 0, 40, 240, 1.5, 6, [[.4, .7, 1.8]]); break;
      case 9: if (r() < .95) rock(32, 250, 3, 44); if (r() < .5) rock(24, 70, .8, 4); glow(3, 2, 16, 120, .5, 2.2, [[2.2, .7, .12], [2., 1., .3]]); break;
      case 10: if (!st && at(13, 200)) g.prop(r() < .5 ? 'hull1' : 'hull2', s, 0, 9, r(), [0, 0, 1, 0], [1, 1, 1]); if (r() < (st ? .22 : .38)) { const z = .35 + r() * .75; const t = r() * 6.283, D = 34 + z * 168 + 180 * r() ** 1.3; g.prop(r() < .5 ? 'ship1' : 'ship2', s + r() * 40, Math.cos(t) * D, Math.sin(t) * D * .8 + 9, r(), [r() - .5, r() - .5, r() - .5, (r() - .5) * .03], [z, z, z]); } if (r() < .5) rock(26, 120, .5, 3); break;
    }
  }
  slot(geo, cap, key, a, d) { const i = this[key]++ % cap; geo.attributes.iA.array.set(a, i * 4); geo.attributes.iA.needsUpdate = true; if (d) { geo.attributes.iD.array.set(d, i * 4); geo.attributes.iD.needsUpdate = true; } return i; }
  addPad(s, th) { this.feats.push({ k: 'pad', s, th, w: 3.2, i: this.slot(this.g.pads, 24, 'padN', [s % SW, th, 3, 30], [1, 0, 0, 0]) }); }
  // стена ставится только на открытом почти прямом участке, где её видно за километр
  fair(s) { for (const d of [-300, 0, 250, 500, 750, 1000]) if (this.tr.tubeAt(s - d) > .02 || ['show', 'run', 'hang', 'gate', 'spir', 'esses', 'dive', 'canyon', 'cave', 'sea', 'chute'].includes(this.tr.zone(s - d)?.k) || this.tr.h(s - d) > 3 || this.tr.zone(s - d)?.k === 'jump' || this.tr.zone(s - d)?.stunt) return false; const a = this.tr.ang(s); for (const d of [250, 500, 800, 1100]) { const b = this.tr.ang(s - d); if (Math.abs(a[0] - b[0]) > .38 || Math.abs(a[1] - b[1]) > .24 || Math.abs(a[2] - b[2]) > .8) return false; } return true; }
  // sd: какая половина дороги закрыта (-1 левая, 1 правая); объезд всегда с другой стороны
  addBar(s, sd) { const hw = 4.7, th = sd * 5.3 / 16, L = 1000, free = -sd; const i = this.slot(this.g.bars, 12, 'barN', [s % SW, th, hw, 1], [1, 1, free, 0]); this.slot(this.g.warn, 12, 'warnN', [mod(s - L / 2, SW), th, hw, L], [1, 2, free, 0]); for (const e of [-1, 1]) this.slot(this.g.beac, 24, 'beacN', [s % SW, th + e * hw / 16, .55, 1], [1, 3, 0, 0]); this.feats.push({ k: 'bar', s, th, w: hw + .7, i, free, L }); }
  addOrbs(s, th, dth) { for (let k = 0; k < 7; k++) { const t = th + dth * Math.sin(k / 6 * Math.PI) * .8, q = s + k * 30; this.feats.push({ k: 'orb', s: q, th: t, w: 2.7, i: this.slot(this.g.orbs, 90, 'orbN', [q % SW, t, 1, k]) }); } }

  // ---- шаг ----
  step(dt) {
    const { g } = this; this.time += dt; const U = g.U; if (this.mode === 'load') return;
    const tr = this.tr, f = this.f0; tr.ensure(this.s + 5300); this.spawnTo(this.s + 2470);
    this.av = damp(this.av || 0, this.v, .16, dt); const live = this.mode === 'race' || this.mode === 'fly', auto = !live || this.fin || !!this.intro || (this.mode === 'fly' && this.idle > 3.5);
    tr.at(this.s, f); const R = f.R, lim = f.A - 1.45 / R, open = f.tb < .97;
    // скорость
    let vt = this.mode === 'menu' ? 170 : 330 + 11 * Math.min(8, this.wi); if (!this.launch) vt = 0; if (this.fin) vt = 190; // после финиша катимся спокойно
    // нитро включается само: полоса полная, машина на дороге и прямо перед ней нет стены; горит, пока полоса не опустеет
    if (!live || this.fin || !this.launch || this.nit <= 0) this.nOn = false; else if (!this.nOn && this.nit >= 100 && !this.inAir && this.v > 240 && !this.feats.some(q => q.k === 'bar' && q.s > this.s && q.s < this.s + 700)) this.nOn = true; if (this.nOn && !this.wasN) this.hap.ev('nitro'); this.wasN = this.nOn; if (this.nOn) { this.nit = Math.max(0, this.nit - 27 * dt); vt += 175; } else if (live) this.nit = Math.min(100, this.nit + 1.6 * dt);
    this.pad = Math.max(0, this.pad - dt); if (this.pad > 0) vt += 100; vt += this.slip * 45; if (this.net && this.launch && !this.fin && this.riv[0].tg) vt += cl((this.riv[0].s - this.s - 80) * .07, 0, 28); if (this.hit > 0) { this.hit -= dt; vt *= .8; }
    this.v += (vt - this.v) * (1 - Math.exp(-dt * (vt > this.v ? (this.v < 200 ? 1.1 : .75) : (this.hit > 0 ? 2.4 : .55)))); const s0 = this.s; this.s += this.v * dt; this.top = Math.max(this.top, this.v); if (live && this.launch && !this.fin) this.t = this.net ? Math.max(0, this.net.T()) : this.t + dt;
    this.boost = damp(this.boost, this.nOn ? 1 : (this.pad > 0 ? .65 : (this.launch && this.v < 280 && this.mode === 'race' ? .8 : .12)), 5, dt);
    if (this.intro) { const n = this.intro; n.t += dt; if (n.t >= IN.nit && !n.n) { n.n = 1; this.nit = 100; this.nOn = true; } if (n.t >= IN.len - 1e-6) { this.intro = null; this.calm = 4; this.ep?.hide(); this.epF = 0; this.g.uFill.value = 0; this.rnd = Math.random; this.idle = 0; } }
    // руль
    const k = this.inp; if (Math.abs(k.x) > .01 || k.drag) this.idle = 0; else this.idle += dt; const old = this.th;
    if (auto) this.autoSteer(dt); else { this.tth += k.x * 25 * dt / R + k.drag / R; k.drag = 0; }
    if (!auto && f.tb > .5) { tr.at(this.s + 520, this.f1); if (this.f1.tb < .35) this.tth = damp(this.tth, Math.round(this.tth / 6.28318) * 6.28318, 1.1, dt); }
    if (open) { if (Math.abs(this.th) > Math.PI) { const n = Math.round(this.th / 6.28318) * 6.28318; this.th -= n; this.tth -= n; this.cth -= n; } this.tth = cl(this.tth, -lim, lim); }
    const want = cl((this.tth - this.th) * R * 7, -34, 34); this.lv = damp(this.lv, want, 13, dt); this.th += this.lv * dt / R; if (open && Math.abs(this.th) > lim) { this.th = Math.sign(this.th) * lim; if (Math.abs(this.lv) > 12 && live) { this.sparkAt(this.s, Math.sign(this.th) * f.A, 5, -Math.sign(this.th)); } }
    this.yaw = damp(this.yaw, -cl(this.lv / 90, -.24, .24), 9, dt); this.roll = damp(this.roll, -cl(this.lv / 95, -.26, .26), 7, dt); this.pit = damp(this.pit, (vt - this.v) / 330 * .035, 4, dt); this.slope = damp(this.slope || 0, this.lv / R / Math.max(80, this.v), 6, dt);
    // превращение на нитро: детали доезжают с лёгким пружинным перелётом
    this.mv += ((this.nOn ? 1 : 0) - this.mech) * 150 * dt - this.mv * 15 * dt; this.mech = cl(this.mech + this.mv * dt, 0, 1.12);
    // полёт над разрывом
    const air = tr.air(this.s); this.hap.fly(!!air && live); if (!air && this.inAir && live) { this.shake = Math.max(this.shake, .35); this.snd.play('bump', .35, .7); this.hap.ev('land'); } this.inAir = air; this.airh = air ? air.h : 0; this.airK = damp(this.airK, air ? 1 : 0, 3.5, dt); if (air) this.pit += (1 - 2 * air.u) * .010;
    // в петлях и спиралях видна вся дорога, включая пройденную часть
    const zc = tr.zone(this.s) || tr.zone(this.s - 300); g.setBack(zc?.stunt ? cl(Math.min(this.s - zc.a + 700, this.s - this.bounds[this.wi]), 140, 2540) : 140);
    // предметы
    if (live) for (const q of this.feats) { const hl = q.k === 'hole', L = hl ? q.L * .8 : 3; if (q.x || q.s + L < s0 || q.s - L > this.s) continue; const da = Math.abs(wrap(q.th - this.th)) * R; if (da > (hl ? q.w - .7 : q.w)) { if (hl && da < q.w + 2.2) q.nr = 1; continue; } q.x = 1;
      if (hl) { if (this.fin || this.inAir) continue; this.hit = .7; this.v *= .74; this.shake = 1.2; this.flash = .12; this.fc = [1, .35, .1]; this.dip = 1; for (let n = 0; n < 7; n++) this.sparkAt(this.s, this.th + (n - 3) * .07, 10, n - 3); this.snd.play(q.nv ? 'bump' : 'smash', .9, .8); this.hap.ev('smash'); continue; }
      if (q.k === 'pad') { this.pad = 2.3; this.shake = .5; this.flash = .10; this.fc = [.2, 1, .8]; this.snd.play('boost', .8); this.hap.ev('pad'); } else if (q.k === 'orb') { this.nit = Math.min(100, this.nit + (this.nOn ? 3 : 8)); g.orbs.attributes.iA.array[q.i * 4 + 2] = 0; g.orbs.attributes.iA.needsUpdate = true; this.combo = (this.time - (this.lo || 0) < .5) ? (this.combo + 1) : 0; this.lo = this.time; this.snd.play('orb', .5, 1 + this.combo * .09); this.hap.ev('orb', this.combo); }
      else { this.hit = .45; this.v *= .86; this.shake = .55; this.flash = .05; this.fc = [1, .3, .1]; this.breaks.push({ i: q.i, t: 1 }); for (let n = 0; n < 5; n++) this.sparkAt(this.s, this.th + (n - 2) * .09, 10, n - 2); this.snd.play('smash', .75); this.hap.ev('smash'); } }
    // удары по дороге впереди: слышно и чувствуется через саму дорогу
    if (live && this.holes) for (const q of this.holes) if (q.wi === this.wi && !q.b && this.evX() >= q.xh) { q.b = 1; this.snd.play('smash', .45, .55 + Math.random() * .15); this.shake = Math.max(this.shake, .45); this.hap.ev('bump'); } else if (q.nr && !q.x && !q.d && q.s + q.L < this.s) { q.d = 1; if (!auto) { this.nit = Math.min(100, this.nit + (this.nOn ? 6 : 14)); this.snd.play('orb', .5, 1.5); this.ui.note('clean'); } }
    if (this.holes?.length && this.holes[0].s < this.s - 9000) this.holes.shift();
    this.dip = Math.max(0, (this.dip || 0) - dt * 2.2);
    // объехал впритык: бонус
    if (live) for (const q of this.feats) if (q.k === 'bar' && !q.x && !q.d && q.s < this.s) { q.d = 1; if (!auto) { this.nit = Math.min(100, this.nit + (this.nOn ? 8 : 22)); this.pad = Math.max(this.pad, .9); this.snd.play('orb', .55, 1.5); this.hap.ev('dodge'); this.ui.note('clean'); } }
    // насколько машина сейчас на пути к стене (0..1), для подсказки вибрацией и звуком
    this.dang = 0; if (live && !auto) for (const q of this.feats) if ((q.k === 'bar' || q.k === 'hole') && !q.x && !q.d) { const d = q.s - this.s; if (d > 0 && d < (q.k === 'hole' ? 600 : q.L) && Math.abs(wrap(q.th - this.th)) * R < q.w) this.dang = 1 - d / (q.k === 'hole' ? 600 : q.L); }
    for (const b of this.breaks) { b.t -= dt * 2.4; g.bars.attributes.iD.array[b.i * 4] = Math.max(0, b.t); g.bars.attributes.iD.needsUpdate = true; } if (this.breaks[0]?.t <= 0) this.breaks.shift();
    if (this.rg.length && this.rg[0] < this.s) { this.rg.shift(); if (live) { this.snd.play('ring', .55, .9 + this.v / 2000); this.hap.ev('ring'); } }
    if (f.tb > .5 !== !!this.wasT) { this.wasT = f.tb > .5; if (live) { this.snd.play('ring', .4, 1.4); this.hap.ev('tube'); } }
    if (this.feats.length && this.feats[0].s < this.s - 60 && (this.feats[0].k !== 'bar' || this.feats[0].d || this.feats[0].x || !live)) this.feats.shift();
    if (this.riv.length) this.rivals(dt, s0);
    // смена мира
    const camS = this.s - 7; const nb = this.bounds[this.wi + 1];
    if (camS >= nb) { while (g.job && !g.job.done) g.bakeStep(8); if (this.nbW) { this.nextBake(); while (g.job && !g.job.done) g.bakeStep(8); } this.wi++; g.cur = 1 - g.cur; this.addWorld(); if (this.race && this.wi >= 7 && !this.fin) this.finish(); this.setW(); if (!this.fin || !this.race) this.nextBake(); this.flash = 2.2; const a = this.wAt(this.wi).a1; this.fc = a.map(x => .12 + x); this.shake = 1.1; this.snd.play('portal', 1); if (live) this.hap.ev('portal'); if (live) this.ui.world(this.wAt(this.wi)); }
    // второе небо мира с событием рисуется заранее, когда готово небо следующего мира
    { const w = this.wAt(this.wi); if (this.nbW && (!g.job || g.job.done)) this.nextBake(); const x = this.evX(); if (w.ev && this.evOn !== this.wi && x > 0 && this.evReady()) { this.evOn = this.wi; this.flash = w.ev.sky === 0 ? 0 : .9; this.fc = w.ev.c.map(v => .15 + v * .4); } }
    if ((this.swT -= dt) < 0 && !this.intro) { this.swT = .4; g.sweep(this.s - Math.max(150, U.uBk.value)); tr.drop(this.s - 3500); }
    this.shake = damp(this.shake, 0, 3.2, dt); this.flash = damp(this.flash, 0, 6.5, dt); this.paintCars(dt); g.sparkStep(dt); this.camera(dt);
    U.uT.value = this.time % 1000; U.uTm.value = this.time % 1000; g.uSpin.value = (this.s / .38) % 6.28318;
  }
  autoSteer(dt) { let t = Math.sin(this.time * .23) * .2, best = 1e9; const s = this.s; for (const q of this.feats) { const d = q.s - s; if (d < 20 || d > 700) continue; if ((q.k === 'bar' || q.k === 'hole') && d < 500 && Math.abs(wrap(q.th - this.th)) * this.f0.R < q.w + 2) { t = q.k === 'hole' ? q.ft : q.free * 5 / this.f0.R; best = 0; break; } if (q.k !== 'bar' && q.k !== 'hole' && d < best) { best = d; t = q.th; } } this.tth = damp(this.tth, t, best ? 1.6 : 4, dt); this.inp.drag = 0; }
  sparkAt(s, th, n, dir) { const R = this.f0.R; const k = this.f0.kf, r = R / k; this.g.sparks(s - this.s + 1.5, Math.sin(th * k) * r, r - Math.cos(th * k) * r + .3, n, dir); }
  rivals(dt, s0) {
    const R = this.f0.R, tr = this.tr; let slip = 0; this.calm = Math.max(0, (this.calm || 0) - dt);
    const N = this.net, rr = () => N ? Math.random() : this.rnd(), ref = N && this.riv[0].tg ? (this.fin ? this.riv[0].s : (this.s + this.riv[0].s) / 2) : this.s;
    for (const r of this.riv) { if (N && (r.mate || !N.host)) this.puppet(r, dt); else { const gap = r.s - ref; let vt = this.launch ? Math.max(334 + 11 * Math.min(8, this.wi), this.av - 26) * r.sk : 0;
      if (gap > 160) vt -= cl((gap - 160) * .15, 0, 110); if (gap < -70) vt += cl((-gap - 70) * .22, 0, 85);
      r.bt -= dt; if (r.bt < 0) { r.bt = 6 + rr() * 11; r.bo = 2.2; } r.bo = Math.max(0, (r.bo || 0) - dt); if (r.bo > 0) vt += 60; r.b = damp(r.b, r.bo > 0 ? .8 : (r.v < 280 ? .8 : .12), 5, dt);
      if (r.brk > 0) { vt = Math.min(vt, r.brk); r.v = Math.min(r.v, r.brk + 12); r.brk = 0; } if (r.hit > 0) { r.hit -= dt; vt *= .8; } r.v += (vt - r.v) * (1 - Math.exp(-dt * (r.v < 200 ? 1.02 : .7))); const o = r.s; r.s += r.v * dt; tr.at(cl(r.s, this.s - 150, this.s + 2600), this.f2); const lim = this.f2.A - 1.5 / this.f2.R;
      r.lt -= dt; if (r.lt < 0) { r.lt = 1.6 + rr() * 3.5; r.tth = (rr() - .5) * (this.f2.tb > .9 ? 2.6 : 1.0); }
      let nh = 0; if (r.s - s0 < 900) for (const q of this.feats) if (q.k === 'hole') { const d = q.s - r.s; if (d > -q.L - 5 && d < 520 && (!nh || Math.abs(q.s - nh) < 40) && (nh = q.s) && Math.abs(wrap(q.th - r.tth)) * this.f2.R < q.w + 1.4) { r.tth = q.ft + ((r.sk % .02) * 50 - .5) * 1.6 / this.f2.R; r.lt = 1; r.dg = .3; } if (Math.abs(d) < q.L * .8 && !(r.hit > 0) && this.evX() > q.xh && Math.abs(wrap(q.th - r.th)) * this.f2.R < q.w - .7) { r.hit = .8; r.v *= .74; if (Math.abs(r.s - this.s) < 400) this.sparkAt(r.s, r.th, 12, 0); } } else if (q.k === 'bar' && !q.x) { const d = q.s - r.s; if (d > 0 && d < 620 && Math.abs(wrap(q.th - r.tth)) * this.f2.R < q.w + 1.6) r.tth = q.free * (3.4 + 3 * (r.sk % .02) * 50) / this.f2.R; }
      // выход из заставки: соперники сами уступают дорогу, чтобы никто не врезался в первые секунды
      if (this.intro) { if (r === this.riv[6] && this.intro.t > 4.1) r.tth = .60; } else if (this.calm > 0 && !N && gap > -8 && gap < 170) { const a = wrap(r.th - this.th) * R; if (Math.abs(a) < 6) r.tth = this.th + (Math.sign(a) || 1) * 7 / R; }
      if (!this.intro) this.dodge(r, R, Math.min(lim, 2.4));
      r.tth = cl(r.tth, -Math.min(lim, 2.4), Math.min(lim, 2.4)); const lv = cl((r.tth - r.th) * this.f2.R * (r.dg > 0 ? 5 : 2.4), r.dg > 0 ? -32 : -17, r.dg > 0 ? 32 : 17); r.dg = Math.max(0, (r.dg || 0) - dt); r.lv = damp(r.lv || 0, lv, 6, dt); r.th += r.lv * dt / this.f2.R; r.th = cl(r.th, -lim, lim); r.yaw = -cl(r.lv / 90, -.2, .2); r.roll = -cl(r.lv / 95, -.22, .22); r.sl = r.lv / this.f2.R / Math.max(80, r.v); }
      const ds = r.s - this.s, da = wrap(r.th - this.th) * R;
      if (this.intro && Math.abs(ds) < 4.5 && Math.abs(da) < 2.25 && this.launch) { const sg = Math.sign(da) || 1, p = (2.25 - Math.abs(da)); r.th += sg * p * .6 / R; r.tth = r.th + sg * 2.5 / R; r.lv = sg * 14; this.th -= sg * p * .4 / R; this.tth = this.th - sg * 1.2 / R; if (this.time - (this.lb || 0) > .35) { this.lb = this.time; this.shake = Math.max(this.shake, .7); this.sparkAt(this.s, this.th + sg * 1.1 / R, 16, -sg); this.snd.play('bump', .7); this.hap.ev('bump'); if (ds < 0) this.v += 8; else { this.v -= 10; r.v += 16; } } }
      if (ds > 4 && ds < 60 && Math.abs(da) < 2.2) slip = 1; if ((r.pd || 0) * ds < 0 && Math.abs(ds) < 40 && this.launch) { this.snd.play('pass', cl(1 - Math.abs(da) / 40, .15, .8), .9 + rr() * .3); if (r.mate && this.launch && !this.fin) this.ui.pass(ds < 0); if (ds < 0 && Math.abs(da) < 9 && !this.fin) this.hap.ev('pass'); } r.pd = ds; }
    if (this.launch && !this.intro) this.bodies();
    this.slip = damp(this.slip, slip, slip ? 1.4 : 2.5, dt); this.pos = 1 + this.riv.filter(r => r.s > this.s).length;
    if (!this.fin) this.fpos = this.pos;
  }
  // бот не едет туда, где уже кто-то есть: объезжает переднего, уступает быстрому сзади, а если объехать негде, держится за ним
  dodge(r, R, lim) {
    const W = CARW + .5, all = this.riv.concat(this), x = r.th * R, ln = lim * R; let near = 1e9, nb = null;
    for (const o of all) { if (o === r) continue; const d = o.s - r.s, c = r.v - o.v, ox = r.th * R + wrap(o.th - r.th) * R; if (d > 0 ? d > CARL + 6 + Math.max(0, c) * 1.3 : -d > CARL + 5 + Math.max(0, -c) * 1.0) continue;
      if (Math.abs(r.tth * R - ox) < W && Math.abs(d) < near) { near = Math.abs(d); nb = [o, d, ox]; }
      if (d > CARL * .6 && d < CARL + 2 + Math.max(0, c) * .45 && Math.abs(x - ox) < CARW) r.brk = Math.max(1, o.v - 3); }
    if (!nb) return; const [o, , ox] = nb; let sd = Math.sign(x - ox) || (r.sk > 1 ? 1 : -1), best = null; for (const k of [sd, -sd]) { const t = ox + k * (W + .7); if (Math.abs(t) > ln) continue; const busy = all.some(q => q !== r && q !== o && Math.abs(q.s - r.s) < CARL + 3 && Math.abs(wrap(q.th - r.th) * R + x - t) < CARW); if (!busy) { best = t; break; } }
    if (best === null) best = Math.abs(ox + sd * W) < ln ? ox + sd * W : x; r.tth = best / R; r.lt = Math.max(r.lt, .5); r.dg = .2;
  }
  // машины твёрдые: сзади упёрся и держится за передним, сбоку расталкиваются
  bodies() {
    const R = this.f0.R, N = this.net, all = [this, ...this.riv], own = r => r === this || !(N && (r.mate || !N.host));
    for (let k = 0; k < 2; k++) for (let i = 0; i < all.length; i++) for (let j = i + 1; j < all.length; j++) { const a = all[i], b = all[j], me = i === 0, dz = b.s - a.s, dx = wrap(b.th - a.th) * R; let pz = CARL - Math.abs(dz), px = CARW - Math.abs(dx); if (pz <= 0 || px <= 0) continue; if (this.calm > 2.8 && !me) { pz *= .06; px *= .06; } // сразу после заставки боты расходятся плавно, без скачка на стыке с видео
        const was = me ? this.pz0?.[j] : undefined;
        if (pz < px * 1.6 || (was !== undefined && Math.abs(was) >= CARL && was * dz > 0)) { const f = dz > 0 ? b : a, q = dz > 0 ? a : b; if (own(q)) { q.s -= pz; const hit = q.v - f.v; q.v = Math.min(q.v, f.v - 2); if (own(f) && f !== this) f.v += Math.min(14, Math.max(0, hit) * .3); if (me && hit > 6) this.knock(Math.sign(dx) || 1, dz > 0 ? .9 : -.9, hit); } }
        else { const sg = Math.sign(dx) || 1, oa = own(a) ? 1 : 0, ob = own(b) ? 1 : 0, w = N && b.mate ? 2 : oa + ob; if (!w) continue; const lim = this.f0.A * R - 1.45; let ax = a.th * R - sg * px * oa / w, bx = b.th * R + sg * px * ob / w; if (this.f0.tb < .5) { if (ob && Math.abs(bx) > lim) { const e = Math.abs(bx) - lim; bx -= Math.sign(bx) * e; if (oa) ax -= sg * e; } if (oa && Math.abs(ax) > lim) { const e = Math.abs(ax) - lim; ax -= Math.sign(ax) * e; if (ob) bx += sg * e; } }
          if (oa) { a.th = ax / R; if (sg * (a.tth - a.th) > 0) a.tth = a.th; a.lv = sg > 0 ? Math.min(a.lv || 0, -3) : Math.max(a.lv || 0, 3); } if (ob) { b.th = bx / R; if (sg * (b.tth - b.th) < 0) b.tth = b.th + sg * 1.2 / R; b.lv = sg > 0 ? Math.max(b.lv || 0, 8) : Math.min(b.lv || 0, -8); } if (me) this.knock(sg, 0, 10); } }
    this.pz0 = all.map(r => r.s - this.s);
  }
  knock(sg, fr, k) { if (this.time - (this.lb || 0) < .35) return; this.lb = this.time; this.shake = Math.max(this.shake, Math.min(.7, .3 + k * .01)); this.sparkAt(this.s + fr * 2.4, this.th + (fr ? 0 : sg * 1.3 / this.f0.R), 14, -sg); this.snd.play('bump', .6); this.hap.ev('bump'); }
  // чужая машина: место по часам гонки с поправкой на задержку связи, поправки вносятся плавно
  puppet(r, dt) {
    const q = r.tg, R = this.f0.R; if (!q || !this.launch) return; const T = this.net.T(), lag = cl(T - q.T, 0, 1.5), s = q.s + q.v * lag, e = s - r.s; r.v = q.v;
    if (Math.abs(e) > 160) r.s = s; else r.s += (T - q.T < 1.5 ? q.v * dt : 0) + (e - (T - q.T < 1.5 ? q.v * dt : 0)) * (1 - Math.exp(-5 * dt)); const th = q.th + q.lv / R * Math.min(lag, .25); r.th += wrap(th - r.th) * (1 - Math.exp(-12 * dt)); r.tth = r.th;
    r.lv = damp(r.lv || 0, q.lv, 9, dt); r.yaw = -cl(r.lv / 90, -.24, .24); r.roll = -cl(r.lv / 95, -.26, .26); r.sl = r.lv / R / Math.max(80, r.v); r.b = damp(r.b, q.b, 6, dt); r.bo = q.n;
  }
  // что отправить напарнику: своя машина, а от ведущего ещё и боты
  snap() { const n = this.net, k = v => Math.round(v * 1000) / 1000, k1 = v => Math.round(v * 10) / 10; const o = { q: [k(n.T()), k1(this.s), k1(this.v), k(wrap(this.th)), k1(this.lv), k1(this.boost), this.nOn ? 1 : 0] }; if (n.host) o.B = this.riv.slice(1).map(r => [k1(r.s), k1(r.v), k(wrap(r.th)), k1(r.lv || 0), k1(r.b), r.bo > 0 ? 1 : 0]); return o; }
  apply(m) { const set = (r, T, a) => { if (r && !(r.tg && r.tg.T > T)) r.tg = { T, s: a[0], v: a[1], th: a[2], lv: a[3], b: a[4], n: a[5] }; }; const [T, ...a] = m.q; set(this.riv[0], T, a); if (m.B && !this.net.host) m.B.forEach((b, i) => set(this.riv[i + 1], T, b)); }
  // напарник ушёл: его машину дальше ведёт игра, гонка не прерывается
  alone() { this.net = null; this.rnd = Math.random; this.riv.forEach(r => { r.mate = 0; r.tg = null; r.tth = r.th; r.lt = 1; }); }
  finish() { this.fin = true; this.ui.finish({ pos: this.fpos, t: this.t, top: this.top * 3.6 }); this.snd.play('win', .9); this.hap.ev('win'); }
  paintCars() {
    const g = this.g, U = g.U, p = PAINTS[this.paint], hv = Math.sin(this.time * 2.1) * .016, M = MODELS;
    const cnt = [0];
    const put = (geo, i, k, l, c) => { geo.attributes.iK.array.set(k, i * 4); geo.attributes.iL.array.set(l, i * 4); if (c) geo.attributes.iP.array.set(c, i * 3); };
    const car = (ci, m, s, r, b, paint, slope, h, mc) => { const K = [s, r.th, M[m].hov + hv + h, r.yaw], L = [r.roll, r.pit || 0, b, ci + mc * .45];
      if (ci === 0) put(g.pl[m], 0, K, L, paint); else put(g.rv[m], cnt[m]++, K, L, paint);
      put(g.fl8, ci, K, L); g.fl8.attributes.iN.array.set(M[m].noz, ci * 4); put(g.tr8, ci, K, L); g.tr8.attributes.iD.array.set([slope || 0, M[m].tr[0], M[m].tr[1]], ci * 3); };
    g.pl.forEach((q, i) => { q.mesh.visible = i === this.model; });
    car(0, this.model, 0, this, this.boost, p.c, this.slope, this.airh, this.mech); U.uCars.value[0].set(0, this.th, this.boost, 1); U.uCarC.value[0].fromArray(p.g); U.uGl.value[0].fromArray(p.g); U.uAc.value[0].fromArray(p.a);
    const n = this.riv.length; g.fl8.instanceCount = g.tr8.instanceCount = n + 1;
    this.riv.forEach((r, i) => { let s = r.s - this.s; const it = this.intro?.t; if (it >= CUT && !this.stg) s += 30 * (1 - sm((it - 3.65) / .95)) * Math.exp(-((s / 15) ** 2)); const far = s > 2300 || s < -90; r.mc = damp(r.mc || 0, r.bo > 0 ? 1 : 0, 6, .016); car(i + 1, r.m, far ? -95 : s, r, r.b, r.c, r.sl, this.tr.air(r.s)?.h || 0, r.mc); U.uCars.value[i + 1].set(s, r.th, r.b, far ? 0 : 1); U.uCarC.value[i + 1].fromArray(r.g); U.uGl.value[i + 1].fromArray(r.g); U.uAc.value[i + 1].fromArray(r.a); });
    g.rv.forEach((q, i) => { q.instanceCount = cnt[i]; });
    for (let i = n + 1; i < 8; i++) U.uCars.value[i].w = 0; for (const q of [...g.pl, ...g.rv, g.fl8, g.tr8]) for (const k of ['iK', 'iL', 'iP', 'iD', 'iN']) if (q.attributes[k]) q.attributes[k].needsUpdate = true;
  }
  // высота земли: плавно следует за дорогой, под трюками идёт прямо
  gyAt(s) { const t = this.tr, F = this._gf ||= frame(), y = q => t.at(Math.max(q, 0), F).y; const Y = q => { const z = t.zone(q); if (z?.stunt) { t.ensure(z.b + 40); const u = cl((q - z.a) / (z.b - z.a), 0, 1); return y(z.a) + (y(z.b) - y(z.a)) * u; } return y(q); }; let a = 0; for (let i = -4; i <= 4; i++) a += Y(s + i * 260); return a / 9; }
  // секунды от начала события мира (по пути, поэтому у всех одинаково)
  evX(wi = this.wi, s = this.s) { const w = this.wAt(wi); if (!w.ev) return -99; const E = this.evS ||= {}; let a = E[wi]; if (a === undefined || E.o !== this.order) { if (E.o !== this.order) { this.evS = { o: this.order }; } const z = this.tr.bl.find(q => q.k === 'show' && q.a > this.bounds[wi] && q.a < this.bounds[wi] + this.WL); a = this.evS[wi] = z ? z.a + (w.ev.at || 900) : -1e9; } return a < 0 ? 99 : (s - a) / 430; }
  evReady() { const g = this.g; if (this.wAt(this.wi).ev?.sky === 0) return true; return this.evB === this.wi && !(g.job && !g.job.done && g.job.slot === 2); }
  // свет и небо события: q доля перехода
  evStep() {
    const g = this.g, U = g.U, w = this.wAt(this.wi); let r = 0, q = 0, dk = 0; const x = this.evF === null ? this.evX() : this.evF ? 99 : -99;
    if (w.ev && (this.evReady() || this.evF !== null)) { if (this.evF === null) { const k = cl(x / w.ev.t, 0, 1); r = x > 0 ? .02 + 3.4 * (k * .45 + k * k * .55) : 0; if (x > w.ev.t) r = 9; dk = w.ev.dk * sm((x + 1.9) / 1.5) * (x > 0 ? 1 - sm(x / .25) : 1); } q = sm(x / (w.ev.t * .75)); }
    if (w.ev) { U.uEv.value.set(...w.ev.dir, this.evF === null && w.ev.sky !== 0 ? r : 0); U.uHc.value.fromArray(w.ev.hc || [3, .55, .06]); U.uEvC.value.fromArray(w.ev.c); const A = (k, a, b) => U[k].value[0].fromArray(a.map((v, i) => v + (b[i] - v) * q)); A('uSunC', w.sunC, w.ev.sunC); A('uA1', w.a1, w.ev.a1 || w.a1); A('uFog', w.fog, w.ev.fog || w.fog); U.uAmb.value[0] = w.amb + ((w.ev.amb ?? w.amb) - w.amb) * q; if (this.evF === null && g.cubes[2]) U.uEnvX.value = g.cubes[2].texture; } else U.uEv.value.w = 0;
    // ядро кометы: место на трассе запоминается, раскрывается по мере приближения
    { const g = this.g, e = w.ev, on = e?.nuc !== undefined && x > -900; let vis = false; if (on) { const sc = this.s + (e.nuc - (this.evF === null ? x : this.evX())) * 430, k = this.wi; if ((this.nuc?.k !== k || this.nuc.o !== this.order) && sc - this.s < 6500) { this.tr.ensure(sc + 60); const f = this.tr.at(sc, frame()); this.nuc = { k, o: this.order, p: [f.x, f.y, f.z], m: new THREE.Matrix4().makeRotationFromQuaternion(f.q) }; } const n = this.nuc; if (n?.k === k && n.o === this.order && x < e.nuc + 5) { vis = true; g.nu.p.value.set(n.p[0] - this.o.x, n.p[1] - this.o.y + 6, n.p[2] - this.o.z); g.nu.m.value.setFromMatrix4(n.m); const op = x > 0 ? 1 - Math.exp(-Math.pow(x / 3.1, 1.7)) : 0; g.nu.o.value.set(op, .07 + .93 * sm((x + .5) / 2.2)); } } for (const m of g.nucM) m.visible = vis; }
    U.uEvD.value = dk; { let n = 0; if (w.ev && this.holes) for (const h of this.holes) if (!h.nv && h.wi === this.wi && h.s > this.s - 220 && h.s < this.s + 1300 && x > h.xh - 1.95 && n < 8) { U.uH.value[n].set(mod(h.s, SW), h.th * 16, h.vw || h.w, h.L); U.uHx.value[n++] = h.xh; } U.uHn.value = n; } this.evq = q; this.evx = x; U.uEx.value = x;
    this.fires(w); { const i = w.flat ? this.wi : this.wAt(this.wi + 1).flat ? this.wi + 1 : -1; if (i >= 0) { const b = this.bounds[i] + (i ? 700 : 0); if (this.gk !== i || this.gko !== this.order) { this.tr.ensure(b + 10); if (b > this.s - 4000) { this.gk = i; this.gko = this.order; this.gya = this.tr.at(b, this._gf ||= frame()).y; } } U.uGY.value = this.gya - this.o.y - .30; U.uGO.value.set(this.o.x, this.o.z); } for (let i = 0; i < 2; i++) { const q = this.seas?.[i], v = U.uSea.value[i]; if (q && q[4] > this.s - 3000) v.set(q[0], q[1], q[2], q[3]); else v.set(0, 0, 0, 0); } }
    if ((w.land || this.wAt(this.wi + 1).land) && !w.flat && !this.wAt(this.wi + 1).flat) { U.uGY.value = this.gyAt(this.s) - this.o.y - 330; U.uGO.value.set(this.o.x, this.o.z); }
  }
  pt(s, th, h, o) { const f = this.tr.at(this.s + s, this.f2), a = th * f.kf, R = f.R / f.kf; o.set((R - h) * Math.sin(a), R - (R - h) * Math.cos(a), 0).applyQuaternion(f.q); o.x += f.x - this.o.x; o.y += f.y - this.o.y; o.z += f.z - this.o.z; return o; }
  camera(dt) {
    const g = this.g, c = g.cam, tr = this.tr, f = tr.at(this.s, this.f0); const dO = { x: f.x - this.o.x, y: f.y - this.o.y, z: f.z - this.o.z }; this.o = { x: f.x, y: f.y, z: f.z }; this.dO = dO;
    const U = g.U; U.uFs0.value = tr.upload(this.s, this.o); U.uSm.value = mod(this.s, SW); this.evStep();
    const pb = this.bounds[this.wi + 1] - this.s; if (pb < (!g.job || g.job.done && !this.nbW ? 4900 : 2440)) { tr.at(this.s + pb, this.f1); const q = this.f1; U.uPoS.value = pb; U.uPoN.value.set(0, 0, -1).applyQuaternion(q.q); const up = new V3(0, 9, 0).applyQuaternion(q.q); U.uPoC.value.set(q.x - this.o.x + up.x, q.y - this.o.y + up.y, q.z - this.o.z + up.z); g.portU.uRs.value = pb; g.port.visible = true; } else { U.uPoS.value = 1e9; g.port.visible = false; }
    const pos = this._p ||= new V3(), look = this._l ||= new V3(), up = this._u ||= new V3(), m = this._m ||= new THREE.Matrix4(); const asp = g.w / g.h; let fov, hf;
    const sp = cl((this.v - 150) / 420, 0, 1);
    if (this.mode === 'menu') { const T = this.time % 30, ps = asp < 1; const a = T < 12 ? -1.15 + T * .07 : T < 20 ? 2.55 + (T - 12) * .12 : 1.3 - (T - 20) * .085; const front = T >= 12 && T < 20; const rd = asp < 1 ? 6.8 : 7.8; this.cth = this.th; this.pt(-Math.cos(a) * rd, this.th + Math.sin(a) * rd / f.R, front ? .75 : 1.35, pos); this.pt(.1, this.th, front ? (ps ? -.25 : -.2) : (ps ? -.1 : .1), look); up.set(-Math.sin(this.th * f.kf), Math.cos(this.th * f.kf), 0).applyQuaternion(f.q); hf = ps ? 52 : 66; g.uFill.value = 1; }
    else {
      g.uFill.value = 0; this.cth = damp(this.cth, this.th, 7.5, dt); const hood = this.camMode === 2, far = this.camMode === 1; const hz = this.tr.zone(this.s), hv = !hood && hz?.k === 'show' && this.wAt(this.wi).ev?.hit ? sm((this.s - hz.a - 300) / 900) * (1 - sm((this.s - hz.b + 700) / 600)) : hood || !this.wAt(this.wi).flat ? 0 : .85 * sm((.8 - tr.at(this.s + 60, this.f1).kf) / .5) * sm((.8 - f.kf) / .5), B = this.boost, ah = this.airh, bk = (far ? 11 : 6.3 + 1.1 * B + .7 * sp) + 2.2 * hv + 2.4 * this.airK, hh = (far ? 3.6 : 2.05) + ah * .95 + 1.5 * this.airK + 3.1 * hv;
      if (hood) { this.pt(.9, this.th, 1.02 + ah, pos); this.pt(26, this.th + this.lv * .004, .9 + ah * .8, look); } else { this.pt(-bk, this.cth + (this.cth - this.th) * .15, hh, pos); this.pt(20, this.cth + (this.th - this.cth) * .7 + this.lv * .0025, 1.25 + ah * .9 + 2.2 * this.airK + .4 * hv, look); }
      if (tr.sec.length && this.wAt(this.wi).flat && !hood) { const c = cl(tr.ang(this.s + 150)[0] - tr.ang(this.s)[0], -.42, .42) * .45; if (Math.abs(c) > .002) { const rt = this._rt ||= new V3(); rt.set(1, 0, 0).applyQuaternion(f.q); look.addScaledVector(rt, -Math.tan(c) * (20 + bk)); } }
      const cu = this.cth * .75 + this.th * .25; tr.at(this.s + 6, this.f1); up.set(-Math.sin(cu * this.f1.kf), Math.cos(cu * this.f1.kf), 0).applyQuaternion(this.f1.q); hf = 74 + 13 * sp + 11 * B + 6 * this.airK + (hood ? 8 : 0);
      const sh = (.012 * sp + .02 * B) + this.shake * .10, t = this.time; pos.x += sh * (Math.sin(t * 61) + Math.sin(t * 37.3)) * .5; pos.y += sh * (Math.sin(t * 53.7 + 1) + Math.sin(t * 83.1)) * .5; look.y += sh * Math.sin(t * 47) * 1.5;
    }
    const nat = (A, H) => A < 1 ? Math.min(100, 2 * Math.atan(Math.tan(Math.max(48, H * .72) * Math.PI / 360) / Math.max(A, .42)) * 180 / Math.PI) : 2 * Math.atan(Math.tan(H * Math.PI / 360) / Math.max(1.3, A)) * 180 / Math.PI;
    if (this.intro) { this.shots(asp, hf, nat, pos, look, up, f, m); return; }
    if (asp < 1) { const h = Math.max(48, hf * .72); fov = 2 * Math.atan(Math.tan(h * Math.PI / 360) / Math.max(asp, .42)) * 180 / Math.PI; fov = Math.min(fov, 100); } else fov = 2 * Math.atan(Math.tan(hf * Math.PI / 360) / Math.max(1.3, asp)) * 180 / Math.PI;
    c.position.copy(pos); m.lookAt(pos, look, up); c.quaternion.setFromRotationMatrix(m); c.fov = damp(c.fov, fov, 6, dt || 1); c.aspect = asp; c.updateProjectionMatrix();
  }
  // камера заставки. Первый кадр: штатив у дороги. Второй: вплотную вокруг машины и ровно в гоночную камеру
  shots(asp, hf, nat, pos, look, up, f, m) {
    const g = this.g, c = g.cam, t = this.intro.t, th = this.th, R = f.R, p = asp < 1, ah = this.airh; let F;
    if (t < CUT && !this.stg) return;
    if (this.stg && t < CUT) { const tt = this.tt ?? t, k = sm((tt - 2.05) / .5), sh = .9 * Math.exp(-Math.max(0, tt - HIT.t - .25) * 5) * (tt > HIT.t + .25 ? 1 : 0) + .5 * Math.exp(-(((tt - 2.38) / .16) ** 2)); this.pt(CAM.s - this.s, CAM.x / R, CAM.h, pos); this.pt(CAM.s - this.s - 30, mx(.2, -2.6, k) / R, mx(12.5, 6.5, k), look); look.x += sh * .5 * Math.sin(tt * 91); look.y += sh * .7 * Math.sin(tt * 77); F = p ? mx(74, 82, k) : mx(50, 58, k); this.tr.at(CAM.s, this.f1); up.set(.05, 1, 0).applyQuaternion(this.f1.q); g.uFill.value = 1.7; }
    else {
      const a = (mx(9, 30, sm((t - 2.7) / .75)) + 150 * sm((t - 3.32) / .92)) * Math.PI / 180, r = mx(6.1, 4.7, sm((t - 2.7) / .8)) + 1.0 * sm((t - 3.7) / .5), e = sm((t - 3.86) / .72), q = this._q ||= new V3(), l = this._r ||= new V3(), sh = .05 * (1 - sm((t - 2.7) / 1.2));
      q.copy(pos); l.copy(look); this.pt(Math.cos(a) * r, th + Math.sin(a) * r / R, mx(.62, 1.25, sm((t - 3.1) / .8)) + ah, pos); this.pt(.15, th, mx(1.35, .75, sm((t - 3.0) / .7)) + ah, look); pos.lerp(q, e); look.lerp(l, e); pos.y += sh * Math.sin(t * 83); pos.x += sh * Math.sin(t * 61);
      F = mx(p ? mx(66, 74, sm((t - 3.2) / .6)) : 44, nat(p ? IN.asp : asp, hf), e); g.uFill.value = 2.1 * (1 - sm((t - 3.7) / .7)); g.setBack(Math.max(20, mx(30, 2540, sm((t - 3.4) / .5)))); if (t < 4.1) for (const [q2] of g.long) q2.setDrawRange(0, Infinity);
    }
    if (p && asp > IN.asp) F = 2 * Math.atan(Math.tan(F * Math.PI / 360) * IN.asp / asp) * 180 / Math.PI;
    c.position.copy(pos); m.lookAt(pos, look, up); c.quaternion.setFromRotationMatrix(m); c.fov = F; c.aspect = asp; c.updateProjectionMatrix(); c.updateMatrixWorld();
  }
  // довести заставку до момента t (секунды ролика) точными шагами
  run(t) { const d = { x: 0, y: 0, z: 0 }; let k = 0; while (this.intro && this.intro.n120 * 1 < Math.round(Math.min(t, IN.len) * IN.hz)) { this.intro.n120++; this.step(1 / IN.hz); d.x += this.dO.x; d.y += this.dO.y; d.z += this.dO.z; k++; }
    const one = this.intro && t < CUT; this.tt = t; if (this.stg && !one) { this.g.has = false; this.stg = 0; } if (k && !one) this.dO = d; if (one) this.stage(t); if (this.intro && this.cover) { this.ep.hide(); this.epF = 0; } else if (this.intro) { this.ep.update(this, t); this.epF = this.ep.flash; this.fc = [1, .52, .16]; } if (one) this.unstage(); return k; }
  unstage() { const [sv, rs, D] = this.sv; [this.s, this.th, this.yaw, this.roll, this.boost, this.mech, this.airh, this.o, this.cth, this.slope] = sv; this.riv.forEach((r, i) => { [r.s, r.th, r.b, r.roll, r.yaw, r.mc] = rs[i]; }); this.dO = D; }
  // первый кадр: камера стоит у дороги, машины расставлены по сценарию, физика идёт своим чередом под ним
  stage(t) {
    const g = this.g, R = 16, sv = [this.s, this.th, this.yaw, this.roll, this.boost, this.mech, this.airh, this.o, this.cth, this.slope], rs = this.riv.map(r => [r.s, r.th, r.b, r.roll, r.yaw, r.mc]);
    const d = dist(t); this.s = CAM.s - d; this.th = mx(-1.6, .75, sm((t - .9) / 1.2)) / R; this.roll = -.42 * sm((t - 1.75) / .45); this.yaw = .05 * Math.sin(t * 3); this.boost = .75; this.mech = 0; this.airh = .25 * sm((t - 1.9) / .3); this.slope = 0;
    const L = [[26, -.36], [34, -.12], [44, .10], [66, .16], [58, -.22], [16, -.40], [78, -.05]]; this.riv.forEach((r, i) => { r.s = CAM.s - d + L[i][0] * (.45 + .55 * cl(d / 170, 0, 1)) + 40 * sm((t - 1.4) / .8); r.th = L[i][1]; if (i === 6) { r.s = CAM.s + (t - .42) * 260; r.th = -.02; } r.b = .7; r.roll = r.yaw = 0; r.mc = 0; });
    this.o = this.so || { x: 0, y: 0, z: 0 }; this.stg = 1; this.camera(0); this.so = this.o; const D = this.dO; this.paintCars(0);
    g.setBack(t > HIT.t ? Math.max(20, this.s - front(t)) : 2540); if (t > HIT.t) for (const [q, n] of g.long) q.setDrawRange(0, Infinity);
    this.sv = [sv, rs, D];
  }
  view(dt) { const w = this.wAt(this.wi), sp = cl((this.v - 150) / 420, 0, 1); const st = this.stg, V = st ? 3 : this.v; this.g.U.uShS.value = V * .016; this.g.dust.uAmt.value = st ? 0 : .25 + sp * .9; this.g.dust.uLen.value = 2 + this.v * .035; this.g.stream.uAmt.value = w.id === 2 ? 1 : .0; if (this.wAt(this.wi + 1).id === 2 && this.bounds[this.wi + 1] - this.s < 300) this.g.stream.uAmt.value = 0;
    return { dt, dO: this.dO, shut: .016 + .008 * this.boost, maxBlur: this.mode === 'menu' ? .05 : .06 + .035 * this.boost, ab: .004 + .010 * this.boost * sp + this.shake * .008 + this.flash * .02, flash: this.flash + (this.epF || 0), exp: w.exp + ((w.ev?.exp ?? w.exp) - w.exp) * (this.evq || 0), vg: .38 + .3 * sp }; }
}
