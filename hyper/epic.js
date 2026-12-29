// Сюжет заставки: галактика, падающий астероид, взрыв трассы, стена огня за машиной
import * as THREE from 'three';
import { NOISE } from './glsl.js';
const V3 = THREE.Vector3, cl = (x, a, b) => Math.min(b, Math.max(a, x)), sm = (a, b, x) => { x = cl((x - a) / (b - a), 0, 1); return x * x * (3 - 2 * x); };
const rng = s => () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
export const HIT = { t: .95, s: 560 }, CUT = 2.7, CAM = { s: 900, x: 3.5, h: 1.15 };
// путь машины в первом кадре: летит издалека и у самого объектива время замедляется
const KEY = [[0, 340], [.95, 176], [1.55, 70], [1.9, 24], [2.15, 7.5], [2.4, .2], [2.7, -11]];
export const dist = t => { let i = 0; while (i < KEY.length - 2 && t > KEY[i + 1][0]) i++; const s = k => { const a = KEY[Math.max(0, k - 1)], b = KEY[Math.min(KEY.length - 1, k + 1)]; return (b[1] - a[1]) / (b[0] - a[0]); }, [t0, y0] = KEY[i], [t1, y1] = KEY[i + 1], h = t1 - t0, u = (t - t0) / h; return (2 * u ** 3 - 3 * u * u + 1) * y0 + (u ** 3 - 2 * u * u + u) * h * s(i) + (-2 * u ** 3 + 3 * u * u) * y1 + (u ** 3 - u * u) * h * s(i + 1); };
export const front = t => HIT.s + (870 - HIT.s) * Math.pow(cl((t - HIT.t) / 1.7, 0, 1), .8);

const puffVS = `attribute vec4 iP,iQ;varying vec2 vU;varying vec4 vQ;void main(){vec4 v=viewMatrix*vec4(iP.xyz,1.);float a=iQ.w,c=cos(a),s=sin(a);v.xy+=mat2(c,s,-s,c)*position.xy*iP.w;gl_Position=projectionMatrix*v;vU=position.xy;vQ=vec4(iQ.xyz,smoothstep(1.5,9.,-v.z));}`;
const puffFS = NOISE + `varying vec2 vU;varying vec4 vQ;uniform float uTT;void main(){float r=length(vU);if(r>1.)discard;vec3 q=vec3(vU*1.35,vQ.y*23.+uTT*.55);vec3 w=fbm3(q*1.1,2)-.5;float n=fbm(q*1.25+w*1.5,6),k=ridge(q*1.5+w*2.,4);float d=smoothstep(0.,.42,(1.-r)*1.15+(n-.5)*1.5-.10)*smoothstep(1.,.86,r);
  float e=vQ.x*1.25+(n-.5)*1.5+(k-.45)*.55-r*.30;vec3 c=vec3(.030,.024,.024)*(.4+2.*n);c=mix(c,vec3(1.7,.20,.02),smoothstep(.12,.48,e));c=mix(c,vec3(2.7,.82,.10),smoothstep(.42,.80,e));c=mix(c,vec3(4.6,2.7,.95),smoothstep(.86,1.45,e));float a=d*vQ.z*vQ.w;gl_FragColor=vec4(c*a,a);}`;
const solVS = `varying vec3 vN,vO,vW;varying float vI;void main(){vec4 p=vec4(position,1.);vec3 n=normal;
#ifdef USE_INSTANCING
  p=instanceMatrix*p;n=mat3(instanceMatrix)*(normal/vec3(dot(instanceMatrix[0].xyz,instanceMatrix[0].xyz),dot(instanceMatrix[1].xyz,instanceMatrix[1].xyz),dot(instanceMatrix[2].xyz,instanceMatrix[2].xyz)));vI=float(gl_InstanceID);
#else
  p=modelMatrix*p;n=mat3(modelMatrix)*normal;vI=0.;
#endif
  vN=n;vO=position;vW=p.xyz;gl_Position=projectionMatrix*viewMatrix*p;}`;
const solFS = NOISE + `varying vec3 vN,vO,vW;varying float vI;uniform vec3 uL,uF,uSunX;uniform float uHot,uRock;void main(){vec3 N=normalize(vN);float n=fbm(vO*(uRock>.5?1.7:3.1)+vI*3.7,6),k=ridge(vO*(uRock>.5?1.5:2.3)+vI*1.9,5);float h=fbm(vO*4.+vI,4);N=normalize(N+(vec3(n,h,k)-.45)*.9);
  vec3 al=mix(vec3(.035,.034,.036),vec3(.17,.15,.14),n);vec3 L=uF-vW;float d=length(L);vec3 c=al*(max(dot(N,uSunX),0.)*vec3(3.2,3.,2.7)+vec3(.10,.13,.24)+max(dot(N,L/d),0.)*vec3(9.,3.,.6)*uL.x/(1.+d*d*uL.y));c+=vec3(5.,1.1,.12)*smoothstep(.60,.80,k)*uHot;gl_FragColor=vec4(c,1.);}`;
export class Epic {
  constructor(g) {
    this.g = g; const A = this.A = new THREE.Group(); A.visible = false; g.A.add(A); const U = this.U = { uN: { value: g.noise }, uTT: { value: 0 }, uL: { value: new V3(0, .0004, 0) }, uF: { value: new V3() }, uSunX: { value: new V3() } };
    // галактика: картинка на бесконечности, видна только взгляду назад
    const tex = new THREE.TextureLoader().load('galaxy.jpg', () => { this.ok = 1; }); tex.colorSpace = THREE.NoColorSpace; this.ready = new Promise(r => { const f = () => this.ok ? r() : setTimeout(f, 30); f(); setTimeout(r, 4000); });
    const gm = new THREE.ShaderMaterial({ uniforms: { t: { value: tex } }, vertexShader: 'varying vec2 u;void main(){u=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);gl_Position.z=gl_Position.w*.99997;}', fragmentShader: 'uniform sampler2D t;varying vec2 u;void main(){vec3 c=texture2D(t,u).rgb;float l=max(c.r,max(c.g,c.b));c=pow(c,vec3(2.1))*2.3;c=mix(c,vec3(3.6,2.7,1.7),smoothstep(.93,1.,l)*exp(-dot(u-.5,u-.5)*260.)*.9)*mix(1.,.62,smoothstep(.6,.95,l)*(1.-exp(-dot(u-.5,u-.5)*260.)));gl_FragColor=vec4(c,0.);}', transparent: true, depthWrite: false, side: 2, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor });
    this.gal = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), gm); this.gal.frustumCulled = false; this.gal.renderOrder = -8; A.add(this.gal);
    const pg = new THREE.PlaneGeometry(2, 2); this.N = 150; this.pg = g.inst(pg, [['iP', 4], ['iQ', 4]], this.N); const pm = new THREE.ShaderMaterial({ uniforms: U, vertexShader: puffVS, fragmentShader: puffFS, transparent: true, depthWrite: false, side: 2, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor }); const m = new THREE.Mesh(this.pg, pm); m.frustumCulled = false; m.renderOrder = 12; A.add(m);
    const sol = (rock, hot) => new THREE.ShaderMaterial({ uniforms: { ...U, uHot: { value: hot }, uRock: { value: rock } }, vertexShader: solVS, fragmentShader: solFS });
    const rg = new THREE.BufferGeometry(), src = g.pools.rock2.g; rg.index = src.index; rg.setAttribute('position', src.attributes.position); rg.setAttribute('normal', src.attributes.normal); this.ast = new THREE.Mesh(rg, sol(1, .9)); this.ast.frustumCulled = false; A.add(this.ast);
    const D = 90; this.deb = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1, 2, 2, 2), sol(0, .55), D); const p = this.deb.geometry.attributes.position; { const r = rng(5); for (let i = 0; i < p.count; i++) { const h = Math.sin(p.getX(i) * 91 + p.getY(i) * 47 + p.getZ(i) * 33) * .16; p.setXYZ(i, p.getX(i) * (1 + h), p.getY(i) * (1 + h), p.getZ(i) * (1 - h)); } this.deb.geometry.computeVertexNormals(); } this.deb.frustumCulled = false; A.add(this.deb);
    const r = rng(77); this.pf = Array.from({ length: this.N }, () => [r(), r(), r(), r(), r(), r()]); this.db = Array.from({ length: D }, () => [r(), r(), r(), r(), r(), r(), r()]); this.o = new THREE.Object3D(); this.q = Array.from({ length: this.N }, () => ({ d: 0, v: new Float32Array(8) }));
  }
  tint(on) { const c = this.g.mComp.uniforms.uFlC.value; this.c0 ||= c.clone(); on ? c.setRGB ? c.setRGB(1, .42, .1) : c.set(1, .42, .1) : c.copy(this.c0); }
  hide() { this.A.visible = false; this.tint(false); }
  // t время заставки; G уже выставлен (this.s, this.o) для этого кадра
  update(G, t) {
    const A = this.A, one = t < CUT, c = this.g.cam, P = this._p ||= new V3(), Q = this._q ||= new V3(), H = this._h ||= new V3(); A.visible = t < 4.45; this.tint(t < 4); if (!A.visible) return; const U = this.U; U.uTT.value = t * (one ? 1.5 : 2.4); U.uSunX.value.copy(this.g.U.uSun.value[0]);
    // галактика стоит за спиной гонки, над дорогой
    const yaw = 184 * Math.PI / 180, pi = 24 * Math.PI / 180; Q.set(Math.sin(yaw) * Math.cos(pi), Math.sin(pi), -Math.cos(yaw) * Math.cos(pi)); this.gal.position.copy(c.position).addScaledVector(Q, 9000); this.gal.up.set(-.25, 1, 0); this.gal.lookAt(c.position); this.gal.scale.setScalar(12600); this.gal.visible = t < 4.2;
    G.pt(HIT.s - G.s, 0, 0, H); const tau = t - HIT.t; let n = 0; const put = (x, y, z, sz, heat, seed, al, rot) => { if (n >= this.N || al <= .01) return; const q = this.q[n++]; q.v.set([x, y, z, sz, heat, seed, al, rot]); q.d = (x - c.position.x) ** 2 + (y - c.position.y) ** 2 + (z - c.position.z) ** 2; };
    // астероид
    const dir = this._d ||= new V3(-.36, .80, .42).normalize(), as = this.ast; as.visible = one && tau < .06; as.position.copy(H).addScaledVector(dir, Math.max(0, -tau) * 560); as.scale.setScalar(44); as.rotation.set(t * 2.1, t * 1.3, .4);
    if (one && tau < .5) for (let i = 0; i < 34; i++) { const f = this.pf[i], a = i / 34, L = 8 + a * 230 + Math.max(0, tau) * 200; const w = 6 + a * 26; put(as.position.x + dir.x * L + (f[0] - .5) * w, as.position.y + dir.y * L + (f[1] - .5) * w, as.position.z + dir.z * L + (f[2] - .5) * w, 38 * (1 - a * .35) * (.8 + .5 * f[3]), 1.05 - a * .85, f[4], (1 - a * .75) * cl(1 - tau * 2.4, 0, 1), f[5] * 6.3); }
    // взрыв в точке удара
    if (one && tau > 0) { const R = 175 * (1 - Math.exp(-tau * 1.75)); for (let i = 34; i < 100; i++) { const f = this.pf[i], th = f[0] * 6.283, z = f[1] * 1.35 - .35, k = Math.sqrt(Math.max(0, 1 - z * z)) * (.45 + .6 * f[2]), rr = R * (.35 + .75 * f[3]); put(H.x + Math.cos(th) * k * rr * 1.15, H.y + z * rr * .95 + 6, H.z + Math.sin(th) * k * rr, (20 + 46 * f[4]) * (.35 + .75 * sm(0, .9, tau)), 1.22 - tau * .50 - f[3] * .34, f[5], sm(0, .07, tau), f[2] * 6.3 + tau * .2); } }
    // стена огня бежит по дороге за машинами
    const fr = one ? front(t) : G.s - (24 + 8 * sm(2.7, 3.4, t) + 190 * sm(3.35, 4.3, t)), al = one ? sm(.05, .5, tau) : 1 - sm(3.9, 4.4, t);
    if (tau > 0) for (let i = 100; i < this.N; i++) { const f = this.pf[i], a = (i - 100) / 50, th = f[0] * 6.283, rr = 5 + 30 * Math.sqrt(f[1]) * (.45 + a); G.pt(fr - a * (one ? 130 : 105) - f[5] * 10 - G.s, 0, 0, P); const x = Math.cos(th) * rr, y = Math.abs(Math.sin(th)) * rr * .95 - 2; G.pt(fr - a * 100 - G.s, x / 16, 0, Q); put(P.x + (Q.x - P.x), P.y + y, P.z + (Q.z - P.z), (8 + 17 * f[2]) * (.65 + .9 * a), 1.02 - a * .50 - f[4] * .38, f[3] + Math.floor(t * 0), al, f[2] * 6.3 + t * (f[4] - .5)); }
    U.uL.value.x = tau > 0 ? 1.3 * al : .9; U.uF.value.copy(H); if (tau > 0) { G.pt(fr - G.s, 0, 12, P); U.uF.value.copy(P); } else U.uF.value.copy(as.position);
    // обломки
    const o = this.o; this.deb.visible = tau > 0 && t < 4.35; for (let i = 0; i < this.db.length; i++) { const f = this.db[i], sz = 1 + 8 * f[3] ** 3; let k = 1; if (one) { const u = tau * (.55 + .45 * Math.exp(-Math.max(0, tau - .9) * 2)); const sp = 70 + 190 * f[0]; o.position.set(H.x + (f[1] - .5) * 2.2 * sp * u, H.y + (f[2] * 1.1 - .18) * sp * u - 14 * u * u, H.z + (-.25 - 1.15 * f[4]) * sp * u * 1.35); }
      else { const u = t - CUT, ln = (f[1] - .5) * 90; G.pt(-70 + 150 * f[0] - u * (30 + 90 * f[4]), 0, 0, P); const side = Math.abs(ln) < 9 ? 9 * Math.sign(ln || 1) : 0; Q.set(1, 0, 0).applyQuaternion(G.f0.q); o.position.copy(P).addScaledVector(Q, ln + side); o.position.y += -8 + 46 * f[2] - 10 * u * u; k = 1 - sm(3.95, 4.35, t); }
      o.rotation.set(f[4] * 6 + t * (2 + 5 * f[5]), f[5] * 6 + t * 3 * f[6], f[6] * 6); o.scale.set(sz * (1.2 + f[5]) * k, sz * .28 * k + .001, sz * k); o.updateMatrix(); this.deb.setMatrixAt(i, o.matrix); } this.deb.instanceMatrix.needsUpdate = true;
    const a = this.pg.attributes, L = this.q.slice(0, n).sort((x, y) => y.d - x.d); for (let i = 0; i < n; i++) { a.iP.array.set(L[i].v.subarray(0, 4), i * 4); a.iQ.array.set(L[i].v.subarray(4), i * 4); } a.iP.needsUpdate = a.iQ.needsUpdate = true; this.pg.instanceCount = n;
    this.flash = one ? .55 * Math.exp(-Math.max(0, tau) * 9) * (tau > 0 ? 1 : 0) + .5 * sm(2.55, 2.7, t) ** 2 : .06 * (1 - sm(2.7, 2.8, t));
  }
}
