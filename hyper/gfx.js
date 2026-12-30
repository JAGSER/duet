// Рендер: небо, трасса, предметы, машины, постобработка
import * as THREE from 'three';
import * as IC from './ice.js';
import * as MN from './moon.js';
import { landFS } from './glsl4.js';
import * as G from './glsl.js';
import * as H from './glsl2.js';
import { WORLDS, BYID, bakeVS, bakeFS } from './worlds.js';
import * as Q from './glsl3.js';
import * as S from './props.js';
import carData from './car.js';
const V3 = THREE.Vector3;
const v3 = a => new V3(...a);

// сопло: x, y, z, радиус (минус = плоская щель); след: разнос, высота; линии стыков панелей: |x|*a + y*b + z*c = d
const PL = a => { const r = a.map(v => new THREE.Vector4(...v)); while (r.length < 8) r.push(new THREE.Vector4(0, 0, 0, 99)); return r; };
const ST = a => ({ s1: [0, 1, 2, 3].map(i => new THREE.Vector4(...(a[i]?.[0] || [0, 0, 0, 0]))), s2: [0, 1, 2, 3].map(i => new THREE.Vector4(...(a[i]?.[1] || [0, 0, 0, 0]))) });
// полосы: линия (|x|,y,z,d) и [полуширина, z от, z до, y от]
export const MODELS = [
  { key: 'b', mdl: 1, n: 'Скат', noz: [.235, .46, -2.06, -.225], tr: [1.16, .42], hov: .14, lines: PL([[.75, 0, 1, 2.02], [.6, 0, 1, -.10], [-.35, 0, 1, -1.25], [1, 0, .22, .62]]), ...ST([[[1, 0, 0, 0], [.055, 1.45, 9, .3]], [[.62, 0, 1, 1.72], [.055, -9, 9, .37]], [[.62, 0, 1, 1.56], [.014, -9, 9, .37]], [[0, .5, 1, -1.42], [.06, -9, 9, .55]]]) },
];
export class Gfx {
  constructor(canvas, o = {}) {
    this.mob = o.mobile; this.R = new THREE.WebGLRenderer({ canvas, antialias: false, alpha: false, depth: false, stencil: false, powerPreference: 'high-performance' });
    this.R.autoClear = false; this.R.info.autoReset = false; this.R.outputColorSpace = THREE.LinearSRGBColorSpace;
    { const x = this.R.getContext(), e = x.getExtension('WEBGL_debug_renderer_info'), n = e ? String(x.getParameter(e.UNMASKED_RENDERER_WEBGL)) : ''; this.low = o.low ?? (!!o.lite || /HD Graphics|GeForce GT |GeForce [2-8]\d\dM|Mali-(4|T|G5[12])|Adreno.*[345]\d\d\b|SwiftShader|llvmpipe/.test(n)); }
    this.samples = o.samples ?? (this.mob || this.low ? 0 : 4); this.cube = o.cube || (o.lite ? 768 : this.mob || this.low ? 1024 : 1536); this.ns = this.mob || this.low ? 10 : 16;
    this.cam = new THREE.PerspectiveCamera(70, 1, .3, 14000); this.camera2D = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    this.noise = this.mkNoise();
    const mkCube = this.mkCube = (z = this.cube) => { const t = new THREE.WebGLCubeRenderTarget(z, { type: THREE.UnsignedByteType, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter, generateMipmaps: true, depthBuffer: false }); t.texture.colorSpace = THREE.NoColorSpace; return t; };
    this.cubes = [mkCube(), mkCube()]; this.cur = 0; this.cw = [WORLDS[0], WORLDS[1]];
    const u = v => ({ value: v });
    this.U = {
      uN: u(this.noise), uFr: u(null), uFs0: u(0), uBk: u(140), uSm: u(0), uEnv0: u(this.cubes[0].texture), uEnv1: u(this.cubes[1].texture), uEnvX: u(this.cubes[1].texture), uEv: u(new THREE.Vector4(0, 0, -1, 0)), uEvC: u(new V3()), uEvD: u(0), uEx: u(-99), uH: u(Array.from({ length: 8 }, () => new THREE.Vector4())), uHx: u(new Float32Array(8).fill(99)), uHc: u(new V3(3, .55, .06)), uHn: u(0), uGY: u(-260), uGO: u(new THREE.Vector2()), uFl: u(Array.from({ length: 4 }, () => new THREE.Vector4(0, 1e4, 0, 0))), uSoil: u(null), uI1: u(null), uI2: u(null), uSn: u(null), uSpr: u(null), uSea: u(Array.from({ length: 2 }, () => new THREE.Vector4())), uBgF: u(0), uRf: u(Array.from({ length: 3 }, () => new THREE.Vector2(0, -99))),
      uSun: u([new V3(), new V3()]), uSunC: u([new V3(), new V3()]), uA1: u([new V3(), new V3()]), uA2: u([new V3(), new V3()]), uFog: u([new THREE.Vector4(), new THREE.Vector4()]), uAmb: u([1, 1]), uWk: u([0, 1]),
      uCam: u(new V3()), uPoC: u(new V3()), uPoN: u(new V3(0, 0, -1)), uPoR: u(36), uPoS: u(1e9), uShS: u(0), uT: u(0), uTm: u(0), uAsp: u(1),
      uCars: u(Array.from({ length: 8 }, () => new THREE.Vector4())), uCarC: u(Array.from({ length: 8 }, () => new V3())), uGl: u(Array.from({ length: 8 }, () => new V3())), uAc: u(Array.from({ length: 8 }, () => new V3())),
    };
    // карты планет для неба: мир -> картинка
    this.pic = {}; for (const [id, f, c] of [[13, 'earth.jpg', [20, 45, 110, 255]], [14, 'giant.jpg', [120, 150, 160, 255]]]) { const t = new THREE.DataTexture(new Uint8Array(c), 1, 1); t.needsUpdate = true; const p = this.pic[id] = { u: { value: t }, ok: 0 }; const e = new THREE.TextureLoader().load(f, () => { p.u.value = e; p.ok = 1; }, undefined, () => { p.ok = 1; }); e.colorSpace = THREE.NoColorSpace; e.anisotropy = 4; }
    this.A = new THREE.Scene(); this.B = new THREE.Scene(); this.bakeM = {}; this.build(); this.post(); this.scale = 1; this.fl = 0;
  }
  mkNoise() {
    const n = 64, d = new Uint8Array(n * n * n * 4); let s = 1234567; for (let i = 0; i < d.length; i++) { s ^= s << 13; s ^= s >>> 17; s ^= s << 5; d[i] = s & 255; }
    const t = new THREE.Data3DTexture(d, n, n, n); t.format = THREE.RGBAFormat; t.type = THREE.UnsignedByteType; t.minFilter = t.magFilter = THREE.LinearFilter; t.wrapS = t.wrapT = t.wrapR = THREE.RepeatWrapping; t.needsUpdate = true; return t;
  }
  mat(vs, fs, o = {}) {
    const m = new THREE.ShaderMaterial({ vertexShader: vs, fragmentShader: fs, uniforms: { ...this.U, ...(o.u || {}) }, defines: { ...(o.d || {}), ...(this.mob || this.low ? { MOB: 1 } : {}) }, side: o.side ?? THREE.FrontSide, transparent: !!o.tr, depthWrite: o.dw ?? !o.tr, depthTest: o.dt ?? true });
    if (o.tr) { m.blending = THREE.CustomBlending; m.blendSrc = THREE.OneFactor; m.blendDst = THREE.OneMinusSrcAlphaFactor; m.blendEquation = THREE.AddEquation; }
    return m;
  }
  add(sc, g, m, order = 0) { const x = new THREE.Mesh(g, m); x.frustumCulled = false; x.renderOrder = order; x.matrixAutoUpdate = false; sc.add(x); return x; }
  inst(geo, attrs, cap) { const g = new THREE.InstancedBufferGeometry(); g.index = geo.index; for (const k in geo.attributes) g.setAttribute(k, geo.attributes[k]); for (const [k, n] of attrs) { const a = new THREE.InstancedBufferAttribute(new Float32Array(cap * n), n); a.setUsage(THREE.DynamicDrawUsage); g.setAttribute(k, a); } g.instanceCount = cap; return g; }

  build() {
    const DBL = THREE.DoubleSide, { A, B } = this;
    // небо и звёзды
    const quad = new THREE.PlaneGeometry(2, 2); this.quad = quad;
    this.uIVP = { value: new THREE.Matrix4() };
    this.add(A, quad, this.mat(G.skyVS, G.skyFS, { u: { uIVP: this.uIVP }, dt: false, dw: false }), -10);
    { const n = this.mob ? 3600 : 6500, p = new Float32Array(n * 3), c = new Float32Array(n * 4); const r = Math.random;
      for (let i = 0; i < n; i++) { const z = r() * 2 - 1, a = r() * 6.283, q = Math.sqrt(1 - z * z); p.set([q * Math.cos(a), z, q * Math.sin(a)], i * 3); const m = .12 + .5 * Math.pow(r(), 5) * 5 + (r() < .012 ? 4 : 0), t = r(); c.set([t < .3 ? 1 : .75 + .2 * r(), t < .3 ? .72 : .86, t < .3 ? .5 : 1, m], i * 4); }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('aC', new THREE.BufferAttribute(c, 4)); this.uPx = { value: 1 };
      const s = new THREE.Points(g, this.mat(G.starVS, G.starFS, { tr: true, u: { uPx: this.uPx } })); s.frustumCulled = false; s.renderOrder = -9; A.add(s); }
    // трасса
    const rows = []; for (let s = -2540; s < -61; s += 16) rows.push(s); const nb = rows.length; for (let s = -60; s < 2450;) { rows.push(s); s += s < 60 ? 3 : Math.min(16, 3 + (s - 60) * .02); } for (let s = 2450; s < 5100; s += 44) rows.push(s);
    const strip = (cols, f) => { const su = [], b = [], ix = [], n = cols.length; rows.forEach((s, i) => { cols.forEach(c => { su.push(s, c[0]); b.push(c[1], c[2], c[3]); }); if (i) f(ix, (i - 1) * n, i * n); }); const g = new THREE.BufferGeometry(); g.setAttribute('aSU', new THREE.Float32BufferAttribute(su, 2)); g.setAttribute('aB', new THREE.Float32BufferAttribute(b, 3)); g.setIndex(ix); return g; };
    const nc = 48, cols = Array.from({ length: nc + 1 }, (_, i) => [i / nc * 2 - 1, 0, 0, 1]);
    const tg = strip(cols, (ix, a, b) => { for (let j = 0; j < nc; j++) ix.push(a + j, a + j + 1, b + j, b + j, a + j + 1, b + j + 1); });
    this.add(A, tg, this.mat(G.surfVS, G.trackFS, { side: DBL, d: { FARR: 1 } }), 0); this.long = [[tg, nb * nc * 6]];
    this.add(A, tg, this.mat(G.surfVS, G.trackFS, { side: DBL, d: { GLASS: 1, FARR: 1 }, tr: true }), 5);
    const rc = []; for (const u of [-1, 1]) rc.push([u, 0, 0, 0], [u, 0, .5, 0], [u, 0, .5, 1], [u, .6, .5, 1], [u, .6, .5, 0], [u, .6, -.7, 0], [u, .6, -.7, -1], [u, 0, -.7, -1]);
    const rg = strip(rc, (ix, a, b) => { for (let j = 0; j < 16; j += 2) ix.push(a + j, a + j + 1, b + j, b + j, a + j + 1, b + j + 1); }); this.long.push([rg, nb * 48]); this.add(A, rg, this.mat(G.surfVS, G.railFS, { side: DBL, d: { RAIL: 1, FARR: 1 } }));
    // рёбра
    { const su = [], b = [], ix = []; const fs = [[-.6, 1, .6, 1, 0], [.6, 1, .6, -1, 1], [.6, -1, -.6, -1, 0], [-.6, -1, -.6, 1, 1]]; const n = 56; for (const [s0, h0, s1, h1, sd] of fs) { const o = su.length / 2; for (let i = 0; i <= n; i++) { const w = i / n * 2 - 1; su.push(s0, w, s1, w); b.push(0, h0, sd, 0, h1, sd); if (i) { const q = o + i * 2; ix.push(q - 2, q - 1, q, q, q - 1, q + 1); } } }
      const g = new THREE.BufferGeometry(); g.setAttribute('aSU', new THREE.Float32BufferAttribute(su, 2)); g.setAttribute('aB', new THREE.Float32BufferAttribute(b, 3)); g.setIndex(ix);
      const ig = this.inst(g, [['iS', 1]], 54); this.ribs = ig.attributes.iS; this.add(A, ig, this.mat(G.surfVS, G.railFS, { side: DBL, d: { RIB: 1 } })); }
    // предметы вдоль трассы
    const at = [['iA', 4], ['iB', 4], ['iC', 3], ['iF', 1]]; this.pools = {}; this.own = [];
    const pool = (name, geo, cap, fs, d) => { const g = this.inst(geo, at, cap); const m = this.add(A, g, this.mat(G.propVS, fs, { d })); this.pools[name] = { g, m, cap, i: 0, top: 0, abs: new Float64Array(cap).fill(-1e9) }; };
    const q = this.mob ? .7 : 1;
    [1, 2, 3].forEach(k => pool('rock' + k, rockGeo(k * 7.3, this.mob ? 5 : 8), 110, G.rockFS)); pool('ice', rockGeo(3.1, 3), 640, G.rockFS);
    // тени не складываются: каждая точка грунта темнеет один раз
    const once = this.once = m => { m.stencilWrite = true; m.stencilRef = 0; m.stencilFunc = THREE.EqualStencilFunc; m.stencilZPass = THREE.IncrementStencilOp; return m; };
    // новые формы: видны и собираются только в своих мирах
    const pw = (w, name, geo, cap, vs, fs, o = {}) => { const g = this.inst(geo, at, cap); const m = this.add(A, g, this.mat(vs, fs, { side: DBL, d: o.fly ? { FLY: 1 } : o.up === 0 ? { ...o.dd } : { UPR: 1, ...(o.tilt ? { TILT: 1 } : {}), ...o.dd }, tr: o.tr, dw: o.dw, u: o.u }), o.tr ? (o.ord || 4) : 0); m.visible = false; this.own.push([w, m]); if (o.sh) { const q = this.add(A, g, once(this.mat(vs, o.shf || MN.shadFS, { side: DBL, d: { UPR: 1, FARP: 1, SHD: 1, ...o.dd }, tr: true })), 1); q.visible = false; this.own.push([w, q]); } this.pools[name] = { g, m, cap, i: 0, top: 0, rev: o.rev, abs: new Float64Array(cap).fill(-1e9) }; };
    const X = Q.propX(''), up0 = { up: 0 };
    pw([2], 'tA', S.towerA(), 420, X, Q.towerFS); pw([2], 'tB', S.towerB(), 170, X, Q.towerFS); pw([2], 'tC', S.towerC(), 220, X, Q.towerFS);
    pw([10], 'hull1', S.hullGeo(5), 8, X, Q.hullFS, up0); pw([10], 'hull2', S.hullGeo(41), 8, X, Q.hullFS, up0); pw([10], 'ship1', S.shipGeo(3), 34, X, Q.hullFS, up0); pw([10], 'ship2', S.shipGeo(77), 34, X, Q.hullFS, up0);
    pw([8, 9, 11, 15], 'glow', new THREE.PlaneGeometry(2, 2), this.mob ? 640 : 900, Q.glowVS, Q.glowFS, { tr: 1, ord: 5 });
    { const m = this.add(A, quad, this.mat(G.skyVS, Q.fxFS, { tr: true, dt: false, dw: false, u: { uIVP: this.uIVP } }), 7); m.visible = false; this.own.push([[8, 11], m]); }
    // летящие обломки событий: корпус и огненный хвост
    pw([11, 12, 15], 'fly', rockGeo(5.7, this.mob ? 5 : 7, 1), 220, G.propVS, G.rockFS, { fly: 1 }); pw([11, 12, 15], 'ftr', new THREE.PlaneGeometry(2, 1, 1, 10), 90, Q.ftrVS, Q.ftrFS, { tr: 1, ord: 5, up: 0 }); pw([12, 15], 'boom', new THREE.PlaneGeometry(2, 2), 24, Q.boomVS, Q.boomFS, { tr: 1, ord: 5, up: 0 });
    pw([12, 15], 'slab', S.slabGeo(5), 110, Q.propX('').replace('varying float vH;', 'varying float vH,vT0,iX;').replace('vS=s;vSd=iA.w;', 'vS=s;vSd=iA.w;vT0=iF;iX=iC.x;'), Q.slabFS, { fly: 1 });
    { const c = this.mob ? 60 : 110; pw([12], 'mesa1', S.mesaGeo(3), c, X, Q.mesaFS); pw([12], 'mesa2', S.mesaGeo(11), c, X, Q.mesaFS); pw([12], 'spire', S.mesaGeo(7, 1), c, X, Q.mesaFS); }
    for (const id of [12]) { const m = this.add(A, quad, this.mat(G.skyVS, landFS, { tr: true, dw: false, d: { WLD: id }, u: { uIVP: this.uIVP } }), .5); m.visible = false; this.own.push([[id], m]); }
    // ядро кометы: 14 глыб радиусом с гору, у каждой свой путь в сторону от дороги
    { const N = this.nu = { p: { value: new V3() }, m: { value: new THREE.Matrix3() }, o: { value: new THREE.Vector2() } }, U3 = { uNp: N.p, uNm: N.m, uNo: N.o }; let sd = 11; const r = () => (sd = (sd * 16807) % 2147483647) / 2147483647; const R = 640, C = [];
      for (let i = 0; i < 14; i++) { const y = 1 - (i + .5) / 14 * 2, a = i * 2.39996 + .6, q = Math.sqrt(1 - y * y); const c = [q * Math.cos(a), y, q * Math.sin(a)].map(v => v * R * .60), z = R * (.40 + .16 * r()); let l = Math.hypot(c[0], c[1]); if (l < 30) { c[0] += 40; l = Math.hypot(c[0], c[1]); } const need = Math.max(70, z * 1.12 + 62 - l) + 60 * r(); C.push([c, z, [c[0] / l * need, c[1] / l * need, c[2] * .35]]); }
      this.nucM = []; [2.3, 8.1].forEach((k, j) => { const g = this.inst(rockGeo(k, this.mob ? 10 : 18, 1), [['iA', 4], ['iB', 4]], 7); C.filter((_, i) => i % 2 === j).forEach(([c, z, m], i) => { g.attributes.iA.array.set([...c, z * 1.25], i * 4); g.attributes.iB.array.set([...m, r()], i * 4); }); const m = this.add(A, g, this.mat(Q.nucVS, Q.nucFS, { u: U3 })); m.visible = false; this.nucM.push(m); });
      const g = this.inst(new THREE.PlaneGeometry(2, 1, 1, 8), [['iA', 4]], 9); for (let i = 0; i < 9; i++) { const y = 1 - (i + .5) / 9 * 2, a = i * 2.39996, q = Math.sqrt(1 - y * y); g.attributes.iA.array.set([q * Math.cos(a), y, q * Math.sin(a) * .5, 1300 + 900 * r()], i * 4); } const m = this.add(A, g, this.mat(Q.jetVS, Q.jetFS, { tr: true, side: DBL, u: U3 }), 3); m.visible = false; this.nucM.push(m); }
    this.moon(pw, DBL); this.icy(pw, DBL);
    pool('ring', ringGeo(), 24, G.ringFS);
    // элементы игры
    const grid = (nx, f) => { const p = [], ix = []; for (let i = 0; i <= nx; i++) { p.push(...f(i / nx * 2 - 1, 0), ...f(i / nx * 2 - 1, 1)); if (i) { const k = i * 2; ix.push(k - 2, k, k - 1, k - 1, k, k + 1); } } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setIndex(ix); return g; };
    const pm = this.mat(G.padVS, G.padFS, { tr: true, side: DBL });
    this.pads = this.inst(grid(8, (x, y) => [x, y - .5, 0]), [['iA', 4], ['iD', 4]], 24); this.add(A, this.pads, pm, 6);
    this.bars = this.inst(grid(20, (x, y) => [x, 0, y * 12]), [['iA', 4], ['iD', 4]], 12); this.add(A, this.bars, pm, 7);
    { const p = [], ix = [], n = 70; for (let i = 0; i <= n; i++) { const t = 1 - (1 - i / n) ** 1; for (const x of [-1, 0, 1]) p.push(x, t - .5, 0); if (i) { const k = i * 3; for (const q of [0, 1]) ix.push(k - 3 + q, k - 2 + q, k + q, k + q, k - 2 + q, k + 1 + q); } } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setIndex(ix); this.warn = this.inst(g, [['iA', 4], ['iD', 4]], 12); this.add(A, this.warn, pm, 6); }
    this.beac = this.inst(grid(2, (x, y) => [x, 0, y * 60]), [['iA', 4], ['iD', 4]], 24); this.add(A, this.beac, pm, 8);
    const og = new THREE.OctahedronGeometry(.62, 0); og.scale(.8, 1.25, .8); this.orbs = this.inst(og, [['iA', 4]], 90); this.add(A, this.orbs, this.mat(G.orbVS, G.orbFS));
    // линии скорости
    const lg = new THREE.PlaneGeometry(2, 1); lg.translate(0, .5, 0);
    const line = (n, per, f) => { const g = this.inst(lg, [['iA', 4], ['iB', 4]], n); for (let i = 0; i < n; i++) { const [a, b] = f(i); g.attributes.iA.array.set(a, i * 4); g.attributes.iB.array.set(b, i * 4); } const u = { uPer: { value: per }, uLen: { value: 6 }, uAmt: { value: 1 } }; this.add(A, g, this.mat(G.lineVS, G.lineFS, { tr: true, side: DBL, u }), 8); return u; };
    const r = Math.random;
    this.dust = line(this.mob ? 170 : 300, 400, () => { const a = r() * 6.283, d = 17 + 60 * r() * r(); return [[r() * 400, Math.cos(a) * d, Math.sin(a) * d, .25 + .8 * r()], [0, 0, 0, .012 + .02 * r()]]; });
    this.stream = line(this.mob ? 150 : 260, 2400, i => { const sd = r() < .5 ? -1 : 1, up = r() < .5, l = Math.floor(r() * 4), dir = r() < .5; return [[r() * 2400, sd * (32 + l * 9 + r() * 2), (up ? 1 : -1) * (14 + l * 7) - 6, .9 + r()], [dir ? 4 : 3, dir ? -90 - r() * 60 : 60 + r() * 60, 7 + r() * 16, .14]]; });
    // портал
    { const n = 96, p = [], ix = []; const rs = [.72, .9, .98, 1.02, 1.12, 1.3, 1.62]; for (let i = 0; i <= n; i++) for (const q of rs) p.push(Math.cos(i / n * 6.28318) * q, Math.sin(i / n * 6.28318) * q, 0); const m = rs.length; for (let i = 0; i < n; i++) for (let j = 0; j < m - 1; j++) { const a = i * m + j; ix.push(a, a + 1, a + m, a + m, a + 1, a + m + 1); }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setIndex(ix); this.portU = { uRs: { value: 0 }, uPRad: { value: 36 }, uPY: { value: 9 } }; this.port = this.add(A, g, this.mat(G.portVS, G.portFS, { tr: true, side: DBL, u: this.portU }), 9); this.port.visible = false; }
    // машины: три модели, у каждой подробная версия для игрока и лёгкая для соперников
    const ka = [['iK', 4], ['iL', 4], ['iP', 3]]; this.uSpin = { value: 0 }; this.uFill = { value: 0 };
    const cu = m => ({ uSpin: this.uSpin, uFill: this.uFill, uPl: { value: MODELS[m].lines }, uS1: { value: MODELS[m].s1 }, uS2: { value: MODELS[m].s2 } }); const cm = (vs, m) => this.mat(vs, H.carFS, { u: cu(m), side: DBL, d: { MDL: MODELS[m].mdl } });
    this.pl = []; this.rv = [];
    MODELS.forEach((M, m) => { const d = carData[M.key]; const p = this.inst(carGeo(d.hi), ka, 1); p.mesh = this.add(B, p, cm(H.carVS, m)); this.pl.push(p); const r = this.inst(carGeo(d.lo), ka, 7); r.instanceCount = 0; this.add(B, r, cm(H.carVS, m)); this.rv.push(r); });
    { const p = [], nn = [], ix = [], sg = 14, st = 9; for (const x of [-1, 1]) { const o = p.length / 3; for (let j = 0; j <= st; j++) for (let i = 0; i <= sg; i++) { const a = i / sg * 6.28318; p.push(x, 0, j / st); nn.push(Math.cos(a), Math.sin(a), 0); if (i && j) { const k = o + j * (sg + 1) + i; ix.push(k, k - 1, k - sg - 1, k - 1, k - sg - 2, k - sg - 1); } } }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nn, 3)); g.setIndex(ix);
      this.fl8 = this.inst(g, [['iK', 4], ['iL', 4], ['iN', 4]], 8); this.add(B, this.fl8, this.mat(H.flameVS, H.flameFS, { tr: true, side: DBL }), 3); }
    { const p = [], ix = [], n = 24; for (const z of [-1, 1]) { const o = p.length / 3; for (let i = 0; i <= n; i++) { const t = (i / n) ** 1.6; p.push(-1, t, z, 0, t, z, 1, t, z); if (i) { const k = o + i * 3; ix.push(k - 3, k - 2, k, k, k - 2, k + 1, k - 2, k - 1, k + 1, k + 1, k - 1, k + 2); } } }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setIndex(ix); this.tr8 = this.inst(g, [['iK', 4], ['iL', 4], ['iD', 3]], 8); this.add(B, this.tr8, this.mat(H.trailVS, H.trailFS, { tr: true, side: DBL }), 2); }
    { const g = this.inst(new THREE.PlaneGeometry(2, 1).translate(0, .5, 0), [['iA', 4], ['iB', 4]], 90); this.spk = g; this.spi = 0; this.add(B, g, this.mat(H.sparkVS, H.sparkFS, { tr: true, side: DBL }), 4); }
  }
  // ---- лунная база ----
  moon(pw, DBL) {
    const X = Q.propX(''), F = MN.moonFS, W = [13], q = this.mob ? .8 : 1, P = (n, g, c, dd = {}, x = {}) => pw(W, n, g, Math.round(c * q), X, F, { sh: 1, dd: { FARP: 1, ...dd }, ...x });
    P('mDome', S.moonDome(), 110); P('mHab', S.moonHab(), 130); P('mBox', S.moonBox(), 130); P('mMast', S.moonMast(), 130); P('mDish', S.moonDish(), 50); P('mTow', S.moonTower(), 44); P('mPad', S.moonPad(), 44);
    P('mBlk1', S.moonBlock(3, +this.mob), 60); P('mBlk2', S.moonBlock(19, +this.mob), 60); P('mRkt', S.rocketGeo(), 100, { RKT: 1 }, { sh: 0 }); P('mPyl', S.moonPylon(), 190); P('mBeam', S.moonBeam(), 100, {}, { up: 0, sh: 0 }); P('mHang', S.moonHangar(), 5, {}, { sh: 0 }); P('mGate', S.moonGate(), 2); P('mCrw', S.moonCrawler(), 6, { DRF: 1 }); P('bRkt', S.rocketGeo(0), 4, { RKT: 1 }); P('mShip', S.moonShip(), 90, { DRF: 1 }, { sh: 0 });
    // дальние ряды: те же силуэты, но проще, и без теней
    const no = { sh: 0 }; P('lTow', S.moonTower(1), 250, {}, no); P('lPad', S.moonPad(1), 250, {}, no); P('lRkt', S.rocketGeo(1), 210, { RKT: 1 }, no); P('lBlk1', S.moonBlock(3, 1), 90, {}, no); P('lBlk2', S.moonBlock(19, 1), 90, {}, no);
    const pl = new THREE.PlaneGeometry(2, 1, 1, 12), sm = new THREE.PlaneGeometry(2, 2);
    pw(W, 'mSmk', sm, this.mob ? 1000 : 1700, MN.smokeVS, MN.smokeFS, { tr: 1, ord: 4, up: 0 }); pw(W, 'mFlm', pl, 260, MN.flameVS, MN.flameFS, { tr: 1, ord: 5, up: 0 });
    // грунт: текстура печётся один раз
    const z = this.mob || this.low ? 1024 : 2048, rt = this.soil = new THREE.WebGLRenderTarget(z, z, { type: THREE.UnsignedByteType, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter, generateMipmaps: true, depthBuffer: false }); rt.texture.wrapS = rt.texture.wrapT = THREE.RepeatWrapping; rt.texture.anisotropy = Math.min(8, this.R.capabilities.getMaxAnisotropy()); rt.texture.colorSpace = THREE.NoColorSpace; this.U.uSoil.value = rt.texture;
    const gp = [], gi = [], rs = [0, 12, 30, 70, 160, 360, 800, 1700, 3400, 6500, 12000], n = 40; for (const r of rs) for (let i = 0; i < n; i++) gp.push(Math.cos(i / n * 6.28318) * r, 0, Math.sin(i / n * 6.28318) * r); for (let j = 0; j < rs.length - 1; j++) for (let i = 0; i < n; i++) { const a = j * n + i, b = j * n + (i + 1) % n; gi.push(a, b, a + n, a + n, b, b + n); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(gp, 3)); g.setIndex(gi); this.landG = g; const m = this.add(this.A, g, this.mat(MN.landVS, MN.landFS, { side: DBL }), .2); m.visible = false; this.own.push([W, m]);
    { const q = this.add(this.A, this.long[0][0], this.once(this.mat(G.surfVS, G.roadShadFS, { side: DBL, d: { SHD: 1 }, tr: true })), 1); q.visible = false; this.own.push([[13, 14], q]); }
  }
  // ---- ледяной спутник ----
  icy(pw, DBL) {
    const X = Q.propX(''), F = IC.iceFS, W = [14], q = this.mob ? .8 : 1, shf = MN.shadFS.replace('.70*smooth', '.52*smooth').replace('vec3(.0035,.0042,.0065)', 'vec3(.020,.060,.100)'), P = (n, g, c, x = {}) => pw(W, n, g, Math.round(c * q), X, F, { sh: 1, shf, dd: { FARP: 1 }, ...x }), no = { sh: 0 }, lt = +this.mob;
    P('iCl1', S.iceCliff(3, lt), 90); P('iCl2', S.iceCliff(17, lt), 90); P('iBl1', S.iceBlock(5, lt), 150); P('iBl2', S.iceBlock(23, lt), 150); P('iArc', S.iceArch(4, lt), 14); P('iCa1', S.iceCave(6, lt), 40, no); P('iCa2', S.iceCave(13, lt), 40, no); P('iCa3', S.iceCave(27, lt), 40, no); P('iPyl', S.icePillar(), 190); P('iBeam', S.iceBeam(), 100, { up: 0, sh: 0, dd: {} });
    P('iMt1', S.iceMount(3, lt), 60, no); P('iMt2', S.iceMount(11, lt), 60, no); P('iMt3', S.iceMount(23, lt), 60, no);
    pw(W, 'iCry1', S.iceCrystal(2), Math.round(230 * q), X, IC.cryFS, { tilt: 1 }); pw(W, 'iCry2', S.iceCrystal(9), Math.round(230 * q), X, IC.cryFS, { tilt: 1 });
    pw(W, 'iSer', S.serpent(lt), 3, IC.serpVS, IC.creFS, { up: 0, dd: { SERP: 1 } }); pw(W, 'iLep', S.leaper(lt), 10, IC.leapVS, IC.creFS, { up: 0, dd: { LEAP: 1 } }); pw(W, 'iGld', S.glider(lt), 14, IC.glidVS, IC.creFS, { up: 0 }); pw(W, 'iJet', S.jetGeo(), this.mob ? 170 : 300, IC.jetVS, IC.jetFS, { tr: 1, ord: 5, up: 0 });
    this.scan = 0; for (const [u, f] of [['uI1', 'ice1.jpg'], ['uI2', 'ice2.jpg'], ['uSn', 'snow.jpg'], ['uSpr', 'spray.jpg']]) { const t = new THREE.DataTexture(new Uint8Array([128, 128, 128, 255]), 1, 1); t.needsUpdate = true; this.U[u].value = t; const e = new THREE.TextureLoader().load(f, () => { this.U[u].value = e; for (const [w, m] of this.own) if (m.material.uniforms?.[u]) m.material.uniforms[u].value = e; this.scan++; }, undefined, () => { this.scan++; }); e.colorSpace = THREE.NoColorSpace; e.wrapS = e.wrapT = THREE.RepeatWrapping; e.anisotropy = this.mob ? 4 : Math.min(8, this.R.capabilities.getMaxAnisotropy()); }
    const z = this.mob || this.low ? 1024 : 2048, rt = this.snow = new THREE.WebGLRenderTarget(z, z, { type: THREE.UnsignedByteType, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter, generateMipmaps: true, depthBuffer: false }); rt.texture.wrapS = rt.texture.wrapT = THREE.RepeatWrapping; rt.texture.anisotropy = Math.min(8, this.R.capabilities.getMaxAnisotropy()); rt.texture.colorSpace = THREE.NoColorSpace;
    const m = this.add(this.A, this.landG, this.mat(MN.landVS, IC.landFS, { side: DBL, u: { uSoil: { value: rt.texture } } }), .2); m.visible = false; this.own.push([W, m]);
  }
  soilBake(i = 13) { const ice = i === 14, key = ice ? '_sn' : '_so'; if (this[key]) return; this[key] = 1; const m = new THREE.ShaderMaterial({ vertexShader: H.fsVS, fragmentShader: ice ? IC.snowFS : MN.soilFS, depthTest: false, depthWrite: false, blending: THREE.NoBlending }); const f = this.fsq ||= this.mkFs(); f.m.material = m; this.R.setRenderTarget(ice ? this.snow : this.soil); this.R.render(f.s, this.camera2D); this.R.setRenderTarget(null); }
  // ---- мир и небо ----
  bakeMat(i, ph = 0) { return this.bakeM[i + '_' + ph] ||= new THREE.ShaderMaterial({ vertexShader: bakeVS, fragmentShader: (this.mob || this.low ? '#define MOB\n' : '') + bakeFS(i, ph), uniforms: { ...(this.pic[i] ? { uEa: this.pic[i].u } : {}), uN: { value: this.noise }, uFace: { value: 0 }, uSd: { value: v3(BYID[i].sun) } }, depthTest: false, depthWrite: false, blending: THREE.NoBlending }); }
  prewarm(i, ph = 0) { const m = this.bakeMat(i, ph); if (m._w) return; m._w = 1; const s = new THREE.Scene(); s.add(new THREE.Mesh(this.quad, m)); this.R.compileAsync?.(s, this.camera2D).catch(() => {}); }
  // заранее собрать шейдеры предметов будущего мира, чтобы не было рывка на портале
  prewarmProps(i) { if (i === 13 || i === 14) this.soilBake(i); if ((this.pwd ||= {})[i]) return; this.pwd[i] = 1; const s = new THREE.Scene(); for (const [w, m] of this.own) if (w.includes(i)) { const c = new THREE.Mesh(m.geometry, m.material); c.frustumCulled = false; s.add(c); } if (s.children.length) this.R.compileAsync?.(s, this.cam).catch(() => {}); }
  startBake(i, slot, ph = 0) { if (slot === 2) this.cubes[2] ||= this.mkCube(Math.min(this.cube, this.mob || this.low ? 768 : 1024)); this.job = { i, slot, ph, f: 0, t: 0, n: Math.max(1, Math.round(this.cubes[slot].width / (i === 2 || i > 6 ? 128 : 256))), done: false }; }
  bakeStep(k = 1) {
    const j = this.job; if (!j || j.done) return 1; if (this.pic[j.i] && (!this.pic[j.i].ok || (j.i === 14 && this.scan < 4)) && (j.w = (j.w || 0) + 1) < 900) return 0; const rt = this.cubes[j.slot], m = this.bakeMat(j.i, j.ph), z = rt.width / j.n; this.fsq ||= this.mkFs(); this.fsq.m.material = m;
    while (k-- > 0 && !j.done) {
      const lastT = j.f === 5 && j.t === j.n * j.n - 1; rt.texture.generateMipmaps = lastT || !rt._i; m.uniforms.uFace.value = j.f; rt.scissorTest = true; rt.viewport.set(0, 0, rt.width, rt.width); rt.scissor.set((j.t % j.n) * z, Math.floor(j.t / j.n) * z, z, z);
      this.R.setRenderTarget(rt, j.f); this.R.render(this.fsq.s, this.camera2D); rt._i = 1; if (++j.t >= j.n * j.n) { j.t = 0; if (++j.f > 5) j.done = true; }
    }
    this.R.setRenderTarget(null); return (j.f * j.n * j.n + j.t) / (6 * j.n * j.n);
  }
  mkFs() { const s = new THREE.Scene(), m = new THREE.Mesh(this.quad); m.frustumCulled = false; s.add(m); return { s, m }; }
  setWorlds(a, b) { this.cw = [a, b]; for (const w of [a, b]) if (w.id === 13 || w.id === 14) this.soilBake(w.id); const U = this.U; [a, b].forEach((w, k) => { U.uSun.value[k].fromArray(w.sun); U.uSunC.value[k].fromArray(w.sunC); U.uA1.value[k].fromArray(w.a1); U.uA2.value[k].fromArray(w.a2); U.uFog.value[k].fromArray(w.fog); U.uAmb.value[k] = w.amb; U.uWk.value[k] = w.id; }); for (const [w, m] of this.own) m.visible = w.includes(a.id) || w.includes(b.id); U.uEnv0.value = this.cubes[this.cur].texture; U.uEnv1.value = this.cubes[1 - this.cur].texture; }
  // ---- предметы ----
  prop(name, s, x, y, seed, b, c, f = 0) { const p = this.pools[name], g = p.g.attributes; let i = p.i; for (let k = 0; k < p.cap && p.abs[i] > this.keep; k++) i = p.rev ? (i + p.cap - 1) % p.cap : (i + 1) % p.cap; if (p.abs[i] > this.keep) { if (self.__DBG) (self.__drop ||= {})[name] = (self.__drop[name] || 0) + 1; return; } g.iA.array.set([((s % 19200) + 19200) % 19200, x, y, seed], i * 4); g.iB.array.set(b, i * 4); g.iC.array.set(c, i * 3); g.iF.array[i] = f; g.iF.needsUpdate = true; p.abs[i] = s; p.i = p.rev ? (i + p.cap - 1) % p.cap : (i + 1) % p.cap; p.g.instanceCount = p.top = Math.max(p.top, i + 1); g.iA.needsUpdate = g.iB.needsUpdate = g.iC.needsUpdate = true; }
  // дальняя часть дороги позади рисуется только внутри петель и спиралей
  setBack(m) { this.U.uBk.value = m; for (const [g, n] of this.long) g.setDrawRange(m > 141 ? 0 : n, Infinity); }
  sweep(s) { this.keep = s; for (const k in this.pools) { const p = this.pools[k], a = p.g.attributes.iC; let ch = false; for (let i = 0; i < p.cap; i++) if (p.abs[i] > -1e8 && p.abs[i] < s) { p.abs[i] = -1e9; a.array[i * 3] = a.array[i * 3 + 1] = a.array[i * 3 + 2] = 0; ch = true; } if (ch) a.needsUpdate = true; p.g.instanceCount = p.top; } }
  clearProps() { this.keep = -1e6; for (const k in this.pools) { const a = this.pools[k].g.attributes.iC; a.array.fill(0); a.needsUpdate = true; this.pools[k].top = 0; this.pools[k].i = this.pools[k].rev ? this.pools[k].cap - 1 : 0; this.pools[k].abs.fill(-1e9); } }
  sparks(s, x, y, n, dir) { const a = this.spk.attributes.iA.array, b = this.spk.attributes.iB.array; for (let k = 0; k < n; k++) { const i = this.spi = (this.spi + 1) % 90; a.set([s + Math.random() * 2 - 1, x, y + Math.random() * .4, .6 + Math.random() * .5], i * 4); b.set([-20 - Math.random() * 60, dir * (3 + Math.random() * 14) + (Math.random() - .5) * 8, 2 + Math.random() * 12], i * 4); } }
  sparkStep(dt) { const a = this.spk.attributes.iA, b = this.spk.attributes.iB; for (let i = 0; i < 90; i++) { const k = i * 4; if (a.array[k + 3] <= 0) continue; a.array[k] += b.array[k] * dt; a.array[k + 1] += b.array[k + 1] * dt; a.array[k + 2] += b.array[k + 2] * dt; b.array[k + 2] -= 26 * dt; a.array[k + 3] -= dt * 1.5; } a.needsUpdate = b.needsUpdate = true; }

  // ---- кадр ----
  post() {
    const u = v => ({ value: v }), M = (fs, un, d, dep) => new THREE.ShaderMaterial({ vertexShader: H.fsVS, fragmentShader: fs, uniforms: un, defines: d || {}, depthTest: !!dep, depthWrite: !!dep, depthFunc: THREE.AlwaysDepth, blending: THREE.NoBlending });
    this.fs = this.mkFs();
    this.mBlur = M(H.blurFS, { tD: u(null), tC: u(null), uIVP: this.uIVP, uPVP: u(new THREE.Matrix4()), uSh: u(1), uMax: u(.075), uAsp: this.U.uAsp, uRes: u(new THREE.Vector2()) }, { NS: this.ns }, true);
    this.mDown = M(H.downFS, { tC: u(null), uPx: u(new THREE.Vector2()), uFirst: u(0) }); this.mUp = M(H.upFS, { tC: u(null), uPx: u(new THREE.Vector2()), uK: u(1) }); this.mUp.blending = THREE.AdditiveBlending; this.mUp.blending = THREE.CustomBlending; this.mUp.blendSrc = this.mUp.blendDst = THREE.OneFactor;
    this.mComp = M(H.compFS, { tC: u(null), tB: u(null), tD: u(null), uAsp: this.U.uAsp, uAb: u(0), uFl: u(0), uFlC: u(new V3(1, 1, 1)), uTime: u(0), uExp: u(1), uVg: u(.5), uSat: u(1.12), uSunP: u(new V3()), uSunCol: u(new V3()) });
    this.mFx = M(H.fxaaFS, { tC: u(null), uPx: u(new THREE.Vector2()) });
    this.pvp = new THREE.Matrix4(); this.vp = new THREE.Matrix4(); this.tm = new THREE.Matrix4(); this.has = false;
  }
  resize(w, h, budget) {
    const k = Math.min(1, Math.sqrt(budget / (w * h))); const W = Math.max(2, Math.round(w * k)), Hh = Math.max(2, Math.round(h * k)); if (W === this.w && Hh === this.h) return; this.w = W; this.h = Hh;
    this.R.setPixelRatio(1); this.R.setSize(W, Hh, false); this.U.uAsp.value = W / Hh; this.uPx.value = Math.max(.75, Hh / 900);
    [this.rA, this.rB, this.rF, ...(this.bl || [])].forEach(t => { t?.depthTexture?.dispose(); t?.dispose(); });
    const hf = { type: THREE.HalfFloatType, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, generateMipmaps: false };
    const dt = new THREE.DepthTexture(W, Hh, THREE.UnsignedInt248Type); dt.format = THREE.DepthStencilFormat; dt.minFilter = dt.magFilter = THREE.NearestFilter;
    this.rA = new THREE.WebGLRenderTarget(W, Hh, { ...hf, samples: this.samples, depthTexture: dt, depthBuffer: true, stencilBuffer: true }); this.rB = new THREE.WebGLRenderTarget(W, Hh, { ...hf, samples: this.samples, depthBuffer: true });
    this.rF = this.samples ? null : new THREE.WebGLRenderTarget(W, Hh, { minFilter: THREE.LinearFilter, generateMipmaps: false, depthBuffer: false });
    this.bl = []; let a = W, b = Hh; for (let i = 0; i < 6; i++) { a = Math.max(2, a >> 1); b = Math.max(2, b >> 1); this.bl.push(new THREE.WebGLRenderTarget(a, b, { ...hf, depthBuffer: false })); } this.has = false;
  }
  pass(m, rt) { this.fs.m.material = m; this.R.setRenderTarget(rt); this.R.render(this.fs.s, this.camera2D); }
  // dO: сдвиг начала координат с прошлого кадра
  prime() { const { cam } = this; cam.updateMatrixWorld(); cam.matrixWorldInverse.copy(cam.matrixWorld).invert(); this.pvp.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse); this.has = true; }
  render(st) {
    const { R, cam, U } = this, ac = st.acc; if (ac) { const e = cam.projectionMatrix.elements; e[8] += ac.x * 2 / this.w; e[9] += ac.y * 2 / this.h; } cam.updateMatrixWorld(); cam.matrixWorldInverse.copy(cam.matrixWorld).invert(); this.vp.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse); this.uIVP.value.copy(this.vp).invert(); U.uCam.value.copy(cam.position);
    if (!this.has) { this.pvp.copy(this.vp); this.has = true; } const pv = this.mBlur.uniforms.uPVP.value; pv.copy(this.pvp).multiply(this.tm.makeTranslation(st.dO.x, st.dO.y, st.dO.z));
    R.info.reset(); R.setClearColor(0, 1); R.setRenderTarget(this.rA); R.clear(true, true, true); R.render(this.A, cam); this.calls = R.info.render.calls; this.tris = R.info.render.triangles;
    const b = this.mBlur.uniforms; b.tC.value = this.rA.texture; b.tD.value = this.rA.depthTexture; b.uSh.value = st.dt > 0 ? Math.min(3, (st.shut || .018) / st.dt) : 0; b.uMax.value = st.maxBlur || .075;
    R.setRenderTarget(this.rB); R.clear(true, true, false); this.pass(this.mBlur, this.rB); R.render(this.B, cam);
    let hdr = this.rB; if (ac) { if (!this.rH) { this.rH = new THREE.WebGLRenderTarget(this.w, this.h, { type: THREE.HalfFloatType, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, generateMipmaps: false, depthBuffer: false }); const m = this.mAcc = new THREE.ShaderMaterial({ vertexShader: H.fsVS, fragmentShader: 'varying vec2 vUv;uniform sampler2D tC;uniform float uK;void main(){gl_FragColor=vec4(min(textureLod(tC,vUv,0.).rgb,vec3(60.))*uK,1.);}', uniforms: { tC: { value: null }, uK: { value: 1 } }, depthTest: false, depthWrite: false }); m.blending = THREE.CustomBlending; m.blendSrc = m.blendDst = THREE.OneFactor; m.blendEquation = THREE.AddEquation; }
      if (this.rH.width !== this.w || this.rH.height !== this.h) this.rH.setSize(this.w, this.h); if (!ac.i) { R.setRenderTarget(this.rH); R.setClearColor(0, 0); R.clear(true, false, false); R.setClearColor(0, 1); } this.mAcc.uniforms.tC.value = this.rB.texture; this.mAcc.uniforms.uK.value = 1 / ac.n; this.pass(this.mAcc, this.rH); this.pvp.copy(this.vp); if (ac.i < ac.n - 1) return; hdr = this.rH; }
    const d = this.mDown.uniforms; let src = hdr; this.bl.forEach((t, i) => { d.tC.value = src.texture; d.uPx.value.set(1 / src.width, 1 / src.height); d.uFirst.value = i ? 0 : 1; this.pass(this.mDown, t); src = t; });
    const up = this.mUp.uniforms; for (let i = this.bl.length - 1; i > 0; i--) { up.tC.value = this.bl[i].texture; up.uPx.value.set(1 / this.bl[i].width, 1 / this.bl[i].height); up.uK.value = .95; this.pass(this.mUp, this.bl[i - 1]); }
    const c = this.mComp.uniforms; c.tC.value = hdr.texture; c.tB.value = this.bl[0].texture; c.tD.value = this.rA.depthTexture; c.uAb.value = st.ab || 0; c.uFl.value = st.flash || 0; c.uTime.value = U.uT.value; c.uExp.value = st.exp || 1; c.uVg.value = st.vg ?? .5;
    const w = this.cw[0], s = new V3().fromArray(w.sun); const q = s.clone().multiplyScalar(5000).add(cam.position).project(cam); const fw = s.dot(new V3(0, 0, -1).applyQuaternion(cam.quaternion)); const on = w.flare && fw > .05 && Math.abs(q.x) < 1.15 && Math.abs(q.y) < 1.15; c.uSunP.value.set(q.x * .5 + .5, q.y * .5 + .5, on ? w.flare : 0); c.uSunCol.value.fromArray(w.sunC).multiplyScalar(.3);
    if (this.rF && !ac) { this.pass(this.mComp, this.rF); this.mFx.uniforms.tC.value = this.rF.texture; this.mFx.uniforms.uPx.value.set(1 / this.w, 1 / this.h); this.pass(this.mFx, null); } else this.pass(this.mComp, null);
    this.pvp.copy(this.vp);
  }
}
// ---------- геометрия ----------
function b64(s, T) { const b = atob(s), a = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) a[i] = b.charCodeAt(i); return new T(a.buffer); }
function carGeo(d) {
  const P = Float32Array.from(b64(d.p, Int16Array), v => v / 32767 * 3), N = Float32Array.from(b64(d.n, Int8Array), v => v / 127), C = Float32Array.from(b64(d.c, Uint8Array), v => v / 255), Q = Float32Array.from(b64(d.q, Uint8Array), v => v / 255);
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.BufferAttribute(N, 3)); g.setAttribute('aC', new THREE.BufferAttribute(C, 4)); g.setAttribute('aQ', new THREE.BufferAttribute(Q, 4)); g.setAttribute('aM', new THREE.BufferAttribute(Float32Array.from(b64(d.m, Uint8Array)), 1)); g.setIndex(new THREE.BufferAttribute(b64(d.i, d.w === 2 ? Uint16Array : Uint32Array), 1)); return g;
}
function rockGeo(seed, det, sharp = 0) { // sharp: обломок, сколотый плоскостями
  const g = new THREE.IcosahedronGeometry(1, det), p = g.attributes.position, v = new V3(); const h = (x, y, z) => { const s = Math.sin(x * 127.1 + y * 311.7 + z * 74.7 + seed * 53.3) * 43758.5453; return s - Math.floor(s); };
  const n = (x, y, z) => { const i = Math.floor(x), j = Math.floor(y), k = Math.floor(z), f = x - i, a = y - j, b = z - k, u = f * f * (3 - 2 * f), w = a * a * (3 - 2 * a), t = b * b * (3 - 2 * b), L = (p, q, r) => p + (q - p) * r; return L(L(L(h(i, j, k), h(i + 1, j, k), u), L(h(i, j + 1, k), h(i + 1, j + 1, k), u), w), L(L(h(i, j, k + 1), h(i + 1, j, k + 1), u), L(h(i, j + 1, k + 1), h(i + 1, j + 1, k + 1), u), w), t); };
  for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i).normalize(); let r = .62, a = .55, f = 1.35; for (let o = 0; o < 4; o++) { const q = n(v.x * f + seed, v.y * f, v.z * f); r += a * (o === 1 ? 1 - Math.abs(q * 2 - 1) : q); a *= .46; f *= 2.1; } if (sharp) for (let c = 0; c < 11; c++) { const x = h(c, 1, 2) * 2 - 1, y = h(c, 3, 4) * 2 - 1, z = h(c, 5, 6) * 2 - 1, l = Math.hypot(x, y, z) || 1, q = (v.x * x + v.y * y + v.z * z) / l, lim = .42 + .45 * h(c, 7, 8); if (q > .05) r = Math.min(r, lim / q * (1 + (r - 1) * .15)); } v.multiplyScalar(r * .82); p.setXYZ(i, v.x, v.y, v.z); }
  g.deleteAttribute('uv'); g.deleteAttribute('normal'); // сшить вершины и сгладить
  const m = new Map(), P = [], I = []; for (let i = 0; i < p.count; i++) { const k = [p.getX(i), p.getY(i), p.getZ(i)].map(x => Math.round(x * 1e4)).join(); let j = m.get(k); if (j === undefined) { j = P.length / 3; m.set(k, j); P.push(p.getX(i), p.getY(i), p.getZ(i)); } I.push(j); }
  const o = new THREE.BufferGeometry(); o.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); o.setIndex(I); o.computeVertexNormals(); return o;
}
function ringGeo() { // r 1..1.12, глубина ±.5
  const P = [], N = [], n = 120; const q = (a, b, c, d, nn) => { P.push(...a, ...b, ...c, ...b, ...d, ...c); for (let i = 0; i < 6; i++) N.push(...nn(i)); };
  for (let i = 0; i < n; i++) { const a = i / n * 6.28318, b = (i + 1) / n * 6.28318, p = (r, t, z) => [Math.cos(t) * r, Math.sin(t) * r, z], ri = 1, ro = 1.13, am = [a, a, b, a, b, b];
    const am1 = [a, b, a, b, b, a]; q(p(ri, a, -.5), p(ri, b, -.5), p(ri, a, .5), p(ri, b, .5), k => [-Math.cos(am1[k]), -Math.sin(am1[k]), 0]); q(p(ro, a, .5), p(ro, b, .5), p(ro, a, -.5), p(ro, b, -.5), k => [Math.cos(am1[k]), Math.sin(am1[k]), 0]);
    q(p(ri, a, .5), p(ri, b, .5), p(ro, a, .5), p(ro, b, .5), () => [0, 0, 1]); q(p(ro, a, -.5), p(ro, b, -.5), p(ri, a, -.5), p(ri, b, -.5), () => [0, 0, -1]); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); return g;
}
