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
  { n: 'Глубина', c: [.01, .16, .72], g: [.08, .8, 1.7], a: [.95, .75, .05] }, { n: 'Плазма', c: [.40, .03, .62], g: [1.5, .2, 1.4], a: [.05, .85, .80] }, { n: 'Хром', c: [.82, .84, .88], g: [1.5, .35, .08], a: [.75, .05, .02] },
];
const RIV = [[[.95, .62, .02], [1.6, .9, .1], [.03, .03, .03]], [[.02, .42, .50], [.1, 1.3, 1.4], [.9, .9, .9]], [[.75, .05, .35], [1.6, .15, .8], [.95, .85, .1]], [[.85, .87, .9], [.9, 1.1, 1.5], [.02, .15, .7]], [[.05, .05, .06], [1.5, .1, .1], [.8, .04, .03]], [[.1, .5, .12], [.3, 1.5, .4], [.9, .9, .85]], [[.25, .1, .7], [.6, .35, 1.7], [1, .4, .05]]];

// заставка: пять секунд на полном ходу в «Орбите». Всё в ней повторяется кадр в кадр, поэтому готовый ролик ложится на живую игру
export const IN = { seed: 11, len: 5, nit: 3.54, hz: 120, asp: 9 / 16 };
const seeded = s => () => { s = (s + 0x6D2B79F5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const sm = x => { x = cl(x, 0, 1); return x * x * (3 - 2 * x); }, mx = (a, b, t) => a + (b - a) * t;
export class Game {
  constructor(gfx, snd, ui, hap) { this.g = gfx; this.snd = snd; this.hap = hap; this.ui = ui; this.f0 = frame(); this.f1 = frame(); this.f2 = frame(); this.o = { x: 0, y: 0, z: 0 }; this.paint = 0; this.model = 0; this.camMode = 0; this.mode = 'menu'; this.inp = { x: 0, drag: 0 }; this.camQ = new THREE.Quaternion(); this.time = 0; this.idle = 9; this.cs = 0; }
  // начать новый заезд с мира w0
  setup(mode, w0, intro = false, net = null) {
    const race = mode === 'race'; this.net = net; this.rnd = net ? seeded(net.seed + 2) : intro ? seeded(IN.seed) : Math.random; this.ro = net ? seeded(net.seed + 3) : Math.random; this.tr = new Track(net ? seeded(net.seed + 1) : this.rnd); this.g.U.uFr.value = this.tr.tex; this.g.clearProps(); this.mode = mode; this.race = race;
    this.seq = []; this.bounds = [0]; this.w0 = w0; this.order = [w0]; this.WL = 14800; this.addWorld(); if (intro) { this.tr.rnd = Math.random; this.tr.kinds = []; } this.addWorld(); this.addWorld();
    this.s = 0; this.v = mode === 'race' ? 0 : 150; this.th = 0; this.tth = 0; this.lv = 0; this.wi = 0; this.nit = race ? 35 : 60; this.boost = 0; this.pad = 0; this.nOn = false; this.slip = 0; this.hit = 0; this.shake = 0; this.flash = 0; this.fc = [1, 1, 1]; this.yaw = this.roll = this.pit = 0; this.cth = 0; this.t = 0; this.top = 0; this.gen = 40; this.nextF = 900; this.feats = []; this.rg = []; this.wasT = 0; this.lastBar = 0; this.av = 0; this.fin = false; this.swT = 0; this.launch = race ? 0 : 1; this.lastWhoosh = 0;
    this.orbN = this.padN = this.barN = this.warnN = this.beacN = 0; this.breaks = []; this.dang = 0; this.mech = this.mv = 0; this.airK = 0; this.airh = 0; this.inAir = null; for (const k of ['pads', 'bars', 'orbs', 'warn', 'beac']) { this.g[k].attributes.iA.array.fill(0); this.g[k].attributes.iA.needsUpdate = true; if (this.g[k].attributes.iD) { this.g[k].attributes.iD.array.fill(0); this.g[k].attributes.iD.needsUpdate = true; } }
    this.riv = race ? RIV.map((c, i) => ({ s: 8 + Math.floor((i + 1) / 2) * 9, th: ((i % 2) ? -1 : 1) * .22 * (1 + (i % 3) * .3), tth: 0, v: 0, sk: .97 + i * .0095, c: c[0], g: c[1], a: c[2], m: 0, b: 0, bt: 3 + this.rnd() * 9, lt: 2 + this.rnd() * 3, yaw: 0, roll: 0, hist: 0, off: 0, ph: this.rnd() * 9 })) : [];
    if (race) { this.riv.forEach((r, i) => { r.tth = r.th = [-.38, .38, -.14, .14, -.38, .38, .0][i]; r.s = [9, 9, 18, 18, 27, 27, 36][i]; }); }
    if (net) { const m = this.riv[0], p = PAINTS[net.paint] || PAINTS[0], sd = net.host ? -1 : 1; Object.assign(m, { mate: 1, s: 0, c: p.c, g: p.g, a: p.a }); m.th = m.tth = -sd * .2; this.th = this.tth = this.cth = sd * .2; }
    this.raceLen = this.WL * 7; this.setW(); this.g.setBack(140); this.tr.ensure(2600); this.tr.at(0, this.f0); this.o = { x: this.f0.x, y: this.f0.y, z: this.f0.z }; this.g.has = false; this.spawnTo(2470); this.intro = null; this.stg = 0; this.calm = 0; this.epF = 0; this.ep?.hide();
    if (intro) { this.ep ||= new Epic(this.g); this.so = null; this.intro = { t: 0, cut: -1, n120: 0 }; this.time = 0; this.s = 20; this.v = this.av = 372; this.launch = 1; this.nit = 40; this.boost = .15; this.idle = 9; const q = [[15, -.36], [-8, .34], [30, .30], [-46, -.34], [52, -.26], [9, .52], [70, .24]]; this.riv.forEach((r, i) => { r.s = 20 + q[i][0]; r.th = r.tth = q[i][1]; r.v = 372; r.lt = 9; r.bt = 2.2 + i * .9; }); this.run(1 / IN.hz); }
  }
  // маршрут случайный: за гонку семь разных миров, недавние стараемся не повторять
  wAt(i) { const o = this.order; while (o.length <= i) { const near = o.slice(-6), past = this.net ? [] : this.past || []; const all = WORLDS.map(w => w.id).filter(k => !near.includes(k)), f = self.__DBG?.next ? [self.__DBG.next[(o.length - 1) % self.__DBG.next.length]] : all.filter(k => !past.includes(k)); const c = f.length ? f : all; const n = c[Math.floor(this.ro() * c.length)]; o.push(n); this.past = [...past, n].slice(-7); } return BYID[o[i]]; }
  addWorld() { const i = this.seq.length, a = this.bounds[i], b = a + this.WL; this.seq.push(this.wAt(i)); this.bounds.push(b); this.tr.section(a, b, this.wAt(i)); }
  setW() { this.g.setWorlds(this.wAt(this.wi), this.wAt(this.wi + 1)); }
  nextBake() { const n = this.wAt(this.wi + 1).id, m = this.wAt(this.wi + 2).id; this.g.startBake(n, 1 - this.g.cur); this.g.prewarm(m); this.g.prewarmProps(n); this.g.prewarmProps(m); }
  // ---- наполнение мира ----
  spawnTo(sMax) {
    while (this.gen < sMax) {
      const s = this.gen, i = this.bounds.findIndex((b, k) => s < this.bounds[k + 1]), w = this.wAt(i), a = this.bounds[i], b = this.bounds[i + 1], r = this.rnd, g = this.g, edge = Math.min(s - a, b - s), zn = this.tr.zone(s), stunt = zn?.stunt; this.gen += 40;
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
        case 8: case 9: case 10: this.space(w.id, s, stunt, at, rock); break;
      }
      // события на дороге
      if (zn?.k === 'jump') this.nextF = Math.max(this.nextF, zn.b); else if (s > this.nextF && edge > 420) { const tb = this.tr.tubeAt(s), q = r(), cen = tb > .9 ? (r() - .5) * 2.4 : (r() - .5) * .9; this.nextF = s + 380 + r() * 420; const wall = this.race && s - this.lastBar > 1500 && s > 3000 && tb < .02 && edge > 900 && this.fair(s);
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
    }
  }
  space(id, s, st, at, rock) {
    const r = this.rnd, g = this.g, ax = sp => [r() - .5, r() - .5, r() - .5, (r() - .5) * sp];
    const glow = (n, k, d0, d1, a, b, cs) => { for (let i = 0; i < n; i++) { const t = r() * 6.283, D = d0 + (d1 - d0) * r() ** 1.5, c = cs[Math.floor(r() * cs.length)], q = .35 + r() * r() * 1.4; g.prop('glow', s + r() * 40, Math.cos(t) * D, Math.sin(t) * D + 8, r(), [c[0] * q, c[1] * q, c[2] * q, k], [a + (b - a) * r() ** 3, .0022, 1]); } };
    switch (id) {
      case 8: if (r() < .75) rock(34, 250, 2, 32); glow(1, 0, 40, 240, 1.5, 6, [[.4, .7, 1.8]]); break;
      case 9: if (r() < .95) rock(32, 250, 3, 44); if (r() < .5) rock(24, 70, .8, 4); glow(3, 2, 16, 120, .5, 2.2, [[2.2, .7, .12], [2., 1., .3]]); break;
      case 10: if (!st && at(13, 200)) g.prop(r() < .5 ? 'hull1' : 'hull2', s, 0, 9, r(), [0, 0, 1, 0], [1, 1, 1]); if (r() < (st ? .22 : .38)) { const z = .35 + r() * .75; const t = r() * 6.283, D = 34 + z * 168 + 180 * r() ** 1.3; g.prop(r() < .5 ? 'ship1' : 'ship2', s + r() * 40, Math.cos(t) * D, Math.sin(t) * D * .8 + 9, r(), [r() - .5, r() - .5, r() - .5, (r() - .5) * .03], [z, z, z]); } if (r() < .5) rock(26, 120, .5, 3); break;
    }
  }
  slot(geo, cap, key, a, d) { const i = this[key]++ % cap; geo.attributes.iA.array.set(a, i * 4); geo.attributes.iA.needsUpdate = true; if (d) { geo.attributes.iD.array.set(d, i * 4); geo.attributes.iD.needsUpdate = true; } return i; }
  addPad(s, th) { this.feats.push({ k: 'pad', s, th, w: 3.2, i: this.slot(this.g.pads, 24, 'padN', [s % SW, th, 3, 30], [1, 0, 0, 0]) }); }
  // стена ставится только на открытом почти прямом участке, где её видно за километр
  fair(s) { for (const d of [-300, 0, 250, 500, 750, 1000]) if (this.tr.tubeAt(s - d) > .02 || this.tr.zone(s - d)?.k === 'jump' || this.tr.zone(s - d)?.stunt) return false; const a = this.tr.ang(s); for (const d of [250, 500, 800, 1100]) { const b = this.tr.ang(s - d); if (Math.abs(a[0] - b[0]) > .38 || Math.abs(a[1] - b[1]) > .24 || Math.abs(a[2] - b[2]) > .8) return false; } return true; }
  // sd: какая половина дороги закрыта (-1 левая, 1 правая); объезд всегда с другой стороны
  addBar(s, sd) { const hw = 4.7, th = sd * 5.3 / 16, L = 1000, free = -sd; const i = this.slot(this.g.bars, 12, 'barN', [s % SW, th, hw, 1], [1, 1, free, 0]); this.slot(this.g.warn, 12, 'warnN', [mod(s - L / 2, SW), th, hw, L], [1, 2, free, 0]); for (const e of [-1, 1]) this.slot(this.g.beac, 24, 'beacN', [s % SW, th + e * hw / 16, .55, 1], [1, 3, 0, 0]); this.feats.push({ k: 'bar', s, th, w: hw + .7, i, free, L }); }
  addOrbs(s, th, dth) { for (let k = 0; k < 7; k++) { const t = th + dth * Math.sin(k / 6 * Math.PI) * .8, q = s + k * 30; this.feats.push({ k: 'orb', s: q, th: t, w: 2.7, i: this.slot(this.g.orbs, 90, 'orbN', [q % SW, t, 1, k]) }); } }

  // ---- шаг ----
  step(dt) {
    const { g } = this; this.time += dt; const U = g.U; if (this.mode === 'load') return;
    const tr = this.tr, f = this.f0; tr.ensure(this.s + 2700); this.spawnTo(this.s + 2470);
    this.av = damp(this.av || 0, this.v, .16, dt); const live = this.mode === 'race' || this.mode === 'fly', auto = !live || this.fin || !!this.intro || (this.mode === 'fly' && this.idle > 3.5);
    tr.at(this.s, f); const R = f.R, lim = f.A - 1.45 / R, open = f.tb < .97;
    // скорость
    let vt = this.mode === 'menu' ? 170 : 330 + 11 * Math.min(8, this.wi); if (!this.launch) vt = 0;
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
    if (live) for (const q of this.feats) { if (q.x || q.s < s0 - 3 || q.s > this.s + 3) continue; const da = Math.abs(wrap(q.th - this.th)) * R; if (da > q.w) continue; q.x = 1;
      if (q.k === 'pad') { this.pad = 2.3; this.shake = .5; this.flash = .10; this.fc = [.2, 1, .8]; this.snd.play('boost', .8); this.hap.ev('pad'); } else if (q.k === 'orb') { this.nit = Math.min(100, this.nit + (this.nOn ? 3 : 8)); g.orbs.attributes.iA.array[q.i * 4 + 2] = 0; g.orbs.attributes.iA.needsUpdate = true; this.combo = (this.time - (this.lo || 0) < .5) ? (this.combo + 1) : 0; this.lo = this.time; this.snd.play('orb', .5, 1 + this.combo * .09); this.hap.ev('orb', this.combo); }
      else { this.hit = .45; this.v *= .86; this.shake = .55; this.flash = .05; this.fc = [1, .3, .1]; this.breaks.push({ i: q.i, t: 1 }); for (let n = 0; n < 5; n++) this.sparkAt(this.s, this.th + (n - 2) * .09, 10, n - 2); this.snd.play('smash', .75); this.hap.ev('smash'); } }
    // объехал впритык: бонус
    if (live) for (const q of this.feats) if (q.k === 'bar' && !q.x && !q.d && q.s < this.s) { q.d = 1; if (!auto) { this.nit = Math.min(100, this.nit + (this.nOn ? 8 : 22)); this.pad = Math.max(this.pad, .9); this.snd.play('orb', .55, 1.5); this.hap.ev('dodge'); this.ui.note('clean'); } }
    // насколько машина сейчас на пути к стене (0..1), для подсказки вибрацией и звуком
    this.dang = 0; if (live && !auto) for (const q of this.feats) if (q.k === 'bar' && !q.x && !q.d) { const d = q.s - this.s; if (d > 0 && d < q.L && Math.abs(wrap(q.th - this.th)) * R < q.w) this.dang = 1 - d / q.L; }
    for (const b of this.breaks) { b.t -= dt * 2.4; g.bars.attributes.iD.array[b.i * 4] = Math.max(0, b.t); g.bars.attributes.iD.needsUpdate = true; } if (this.breaks[0]?.t <= 0) this.breaks.shift();
    if (this.rg.length && this.rg[0] < this.s) { this.rg.shift(); if (live) { this.snd.play('ring', .55, .9 + this.v / 2000); this.hap.ev('ring'); } }
    if (f.tb > .5 !== !!this.wasT) { this.wasT = f.tb > .5; if (live) { this.snd.play('ring', .4, 1.4); this.hap.ev('tube'); } }
    if (this.feats.length && this.feats[0].s < this.s - 60 && (this.feats[0].k !== 'bar' || this.feats[0].d || this.feats[0].x || !live)) this.feats.shift();
    if (this.riv.length) this.rivals(dt, s0);
    // смена мира
    const camS = this.s - 7; const nb = this.bounds[this.wi + 1];
    if (camS >= nb) { while (g.job && !g.job.done) g.bakeStep(8); this.wi++; g.cur = 1 - g.cur; this.addWorld(); if (this.race && this.wi >= 7 && !this.fin) this.finish(); this.setW(); this.nextBake(); this.flash = 2.2; const a = this.wAt(this.wi).a1; this.fc = a.map(x => .12 + x); this.shake = 1.1; this.snd.play('portal', 1); if (live) this.hap.ev('portal'); if (live) this.ui.world(this.wAt(this.wi)); }
    if ((this.swT -= dt) < 0 && !this.intro) { this.swT = .4; g.sweep(this.s - Math.max(150, U.uBk.value)); tr.drop(this.s - 3500); }
    this.shake = damp(this.shake, 0, 3.2, dt); this.flash = damp(this.flash, 0, 6.5, dt); this.paintCars(dt); g.sparkStep(dt); this.camera(dt);
    U.uT.value = this.time % 1000; U.uTm.value = this.time % 1000; g.uSpin.value = (this.s / .38) % 6.28318;
  }
  autoSteer(dt) { let t = Math.sin(this.time * .23) * .2, best = 1e9; const s = this.s; for (const q of this.feats) { const d = q.s - s; if (d < 20 || d > 700) continue; if (q.k === 'bar' && d < 500 && Math.abs(wrap(q.th - this.th)) * this.f0.R < q.w + 2) { t = q.free * 5 / this.f0.R; best = 0; break; } if (q.k !== 'bar' && d < best) { best = d; t = q.th; } } this.tth = damp(this.tth, t, 1.6, dt); this.inp.drag = 0; }
  sparkAt(s, th, n, dir) { const R = this.f0.R; this.g.sparks(s - this.s + 1.5, Math.sin(th) * R, R - Math.cos(th) * R + .3, n, dir); }
  rivals(dt, s0) {
    const R = this.f0.R, tr = this.tr; let slip = 0; this.calm = Math.max(0, (this.calm || 0) - dt);
    const N = this.net, rr = () => N ? Math.random() : this.rnd(), ref = N && this.riv[0].tg ? (this.s + this.riv[0].s) / 2 : this.s;
    for (const r of this.riv) { if (N && (r.mate || !N.host)) this.puppet(r, dt); else { const gap = r.s - ref; let vt = this.launch ? Math.max(334 + 11 * Math.min(8, this.wi), this.av - 26) * r.sk : 0;
      if (gap > 160) vt -= cl((gap - 160) * .15, 0, 110); if (gap < -70) vt += cl((-gap - 70) * .22, 0, 85);
      r.bt -= dt; if (r.bt < 0) { r.bt = 6 + rr() * 11; r.bo = 2.2; } r.bo = Math.max(0, (r.bo || 0) - dt); if (r.bo > 0) vt += 60; r.b = damp(r.b, r.bo > 0 ? .8 : (r.v < 280 ? .8 : .12), 5, dt);
      if (r.hit > 0) { r.hit -= dt; vt *= .8; } r.v += (vt - r.v) * (1 - Math.exp(-dt * (r.v < 200 ? 1.02 : .7))); const o = r.s; r.s += r.v * dt; tr.at(cl(r.s, this.s - 150, this.s + 2600), this.f2); const lim = this.f2.A - 1.5 / this.f2.R;
      r.lt -= dt; if (r.lt < 0) { r.lt = 1.6 + rr() * 3.5; r.tth = (rr() - .5) * (this.f2.tb > .9 ? 2.6 : 1.0); }
      if (r.s - s0 < 900) for (const q of this.feats) if (q.k === 'bar' && !q.x) { const d = q.s - r.s; if (d > 0 && d < 620 && Math.abs(wrap(q.th - r.tth)) * this.f2.R < q.w + 1.6) r.tth = q.free * (3.4 + 3 * (r.sk % .02) * 50) / this.f2.R; }
      // выход из заставки: соперники сами уступают дорогу, чтобы никто не врезался в первые секунды
      if (this.intro) { if (r === this.riv[6] && this.intro.t > 4.1) r.tth = .60; } else if (this.calm > 0 && !N && gap > -8 && gap < 170) { const a = wrap(r.th - this.th) * R; if (Math.abs(a) < 6) r.tth = this.th + (Math.sign(a) || 1) * 7 / R; }
      r.tth = cl(r.tth, -Math.min(lim, 2.4), Math.min(lim, 2.4)); const lv = cl((r.tth - r.th) * this.f2.R * 2.4, -17, 17); r.lv = damp(r.lv || 0, lv, 6, dt); r.th += r.lv * dt / this.f2.R; r.th = cl(r.th, -lim, lim); r.yaw = -cl(r.lv / 90, -.2, .2); r.roll = -cl(r.lv / 95, -.22, .22); r.sl = r.lv / this.f2.R / Math.max(80, r.v); }
      const ds = r.s - this.s, da = wrap(r.th - this.th) * R;
      if (Math.abs(ds) < 4.5 && Math.abs(da) < 2.25 && this.launch) { const sg = Math.sign(da) || 1, p = (2.25 - Math.abs(da)); r.th += sg * p * .6 / R; r.tth = r.th + sg * 2.5 / R; r.lv = sg * 14; this.th -= sg * p * .4 / R; this.tth = this.th - sg * 1.2 / R; if (this.time - (this.lb || 0) > .35) { this.lb = this.time; this.shake = Math.max(this.shake, .7); this.sparkAt(this.s, this.th + sg * 1.1 / R, 16, -sg); this.snd.play('bump', .7); this.hap.ev('bump'); if (ds < 0) this.v += 8; else { this.v -= 10; r.v += 16; } } }
      if (ds > 4 && ds < 60 && Math.abs(da) < 2.2) slip = 1; if ((r.pd || 0) * ds < 0 && Math.abs(ds) < 40 && this.launch) { this.snd.play('pass', cl(1 - Math.abs(da) / 40, .15, .8), .9 + rr() * .3); if (r.mate && this.launch && !this.fin) this.ui.pass(ds < 0); if (ds < 0 && Math.abs(da) < 9 && !this.fin) this.hap.ev('pass'); } r.pd = ds; }
    this.slip = damp(this.slip, slip, slip ? 1.4 : 2.5, dt); this.pos = 1 + this.riv.filter(r => r.s > this.s).length;
    if (!this.fin) this.fpos = this.pos;
  }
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
  pt(s, th, h, o) { const f = this.tr.at(this.s + s, this.f2); o.set((f.R - h) * Math.sin(th), f.R - (f.R - h) * Math.cos(th), 0).applyQuaternion(f.q); o.x += f.x - this.o.x; o.y += f.y - this.o.y; o.z += f.z - this.o.z; return o; }
  camera(dt) {
    const g = this.g, c = g.cam, tr = this.tr, f = tr.at(this.s, this.f0); const dO = { x: f.x - this.o.x, y: f.y - this.o.y, z: f.z - this.o.z }; this.o = { x: f.x, y: f.y, z: f.z }; this.dO = dO;
    const U = g.U; U.uFs0.value = tr.upload(this.s, this.o); U.uSm.value = mod(this.s, SW);
    const pb = this.bounds[this.wi + 1] - this.s; if (pb < 2440) { tr.at(this.s + pb, this.f1); const q = this.f1; U.uPoS.value = pb; U.uPoN.value.set(0, 0, -1).applyQuaternion(q.q); const up = new V3(0, 9, 0).applyQuaternion(q.q); U.uPoC.value.set(q.x - this.o.x + up.x, q.y - this.o.y + up.y, q.z - this.o.z + up.z); g.portU.uRs.value = pb; g.port.visible = true; } else { U.uPoS.value = 1e9; g.port.visible = false; }
    const pos = this._p ||= new V3(), look = this._l ||= new V3(), up = this._u ||= new V3(), m = this._m ||= new THREE.Matrix4(); const asp = g.w / g.h; let fov, hf;
    const sp = cl((this.v - 150) / 420, 0, 1);
    if (this.mode === 'menu') { const T = this.time % 30, ps = asp < 1; const a = T < 12 ? -1.15 + T * .07 : T < 20 ? 2.55 + (T - 12) * .12 : 1.3 - (T - 20) * .085; const front = T >= 12 && T < 20; const rd = asp < 1 ? 6.8 : 7.8; this.cth = this.th; this.pt(-Math.cos(a) * rd, this.th + Math.sin(a) * rd / f.R, front ? .75 : 1.35, pos); this.pt(.1, this.th, front ? (ps ? -.25 : -.2) : (ps ? -.1 : .1), look); up.set(-Math.sin(this.th), Math.cos(this.th), 0).applyQuaternion(f.q); hf = ps ? 52 : 66; g.uFill.value = 1; }
    else {
      g.uFill.value = 0; this.cth = damp(this.cth, this.th, 7.5, dt); const hood = this.camMode === 2, far = this.camMode === 1; const B = this.boost, ah = this.airh, bk = (far ? 11 : 6.3 + 1.1 * B + .7 * sp) + 2.4 * this.airK, hh = (far ? 3.6 : 2.05) + ah * .95 + 1.5 * this.airK;
      if (hood) { this.pt(.9, this.th, 1.02 + ah, pos); this.pt(26, this.th + this.lv * .004, .9 + ah * .8, look); } else { this.pt(-bk, this.cth + (this.cth - this.th) * .15, hh, pos); this.pt(20, this.cth + (this.th - this.cth) * .7 + this.lv * .0025, 1.25 + ah * .9 + 2.2 * this.airK, look); }
      const cu = this.cth * .75 + this.th * .25; tr.at(this.s + 6, this.f1); up.set(-Math.sin(cu), Math.cos(cu), 0).applyQuaternion(this.f1.q); hf = 74 + 13 * sp + 11 * B + 6 * this.airK + (hood ? 8 : 0);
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
  view(dt) { const w = this.wAt(this.wi), sp = cl((this.v - 150) / 420, 0, 1); const V = this.stg ? 3 : this.v; this.g.U.uShS.value = V * .016; this.g.dust.uAmt.value = this.stg ? 0 : .25 + sp * .9; this.g.dust.uLen.value = 2 + this.v * .035; this.g.stream.uAmt.value = w.id === 2 ? 1 : .0; if (this.wAt(this.wi + 1).id === 2 && this.bounds[this.wi + 1] - this.s < 300) this.g.stream.uAmt.value = 0;
    return { dt, dO: this.dO, shut: .016 + .008 * this.boost, maxBlur: this.mode === 'menu' ? .05 : .06 + .035 * this.boost, ab: .004 + .010 * this.boost * sp + this.shake * .008 + this.flash * .02, flash: this.flash + (this.epF || 0), exp: w.exp, vg: .38 + .3 * sp }; }
}
