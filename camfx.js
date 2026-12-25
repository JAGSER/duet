/* Camera effects for the call before a game. Only the person changes, the room behind stays real: the silhouette comes from camfx/seg.js,
   the place behind a person is filled with what the camera has already seen there. Two families, see KINDS: particles and an elastic sheet.
   Loaded on first use. Everything is drawn on one WebGL canvas over the two <video> elements of the stage: the layout (window or 50/50)
   stays in CSS, this file only reads the rectangles. Touches are kept in coordinates of the video frame, so both phones see the same thing. */
window.CamFX = (() => {
'use strict';
const HEAD = '#version 300 es\nprecision highp float;precision highp int;precision highp sampler2D;\n';
const cl = (x, a, b) => x < a ? a : x > b ? b : x, ss = (a, b, x) => { x = cl((x - a) / (b - a), 0, 1); return x * x * (3 - 2 * x); }, lerp = (a, b, t) => a + (b - a) * t;
let gl = null, cv = null, opt = null, mode = '', raf = 0, last = 0, time = 0, quality = 0, acc = 0, cnt = 0, warm = 0, drawn = false, FMT = null, P = {}, vao = null, lost = false;

function prog(v, f) {
  const p = gl.createProgram();
  for (const [t, s] of [[gl.VERTEX_SHADER, v], [gl.FRAGMENT_SHADER, f]]) { const o = gl.createShader(t); gl.shaderSource(o, HEAD + s); gl.compileShader(o); if (!gl.getShaderParameter(o, gl.COMPILE_STATUS) && !gl.isContextLost()) throw Error(gl.getShaderInfoLog(o)); gl.attachShader(p, o); }
  gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS) && !gl.isContextLost()) throw Error(gl.getProgramInfoLog(p));
  const u = {}; for (let i = (gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS) || 0) - 1; i >= 0; i--) { const a = gl.getActiveUniform(p, i); u[a.name.replace('[0]', '')] = gl.getUniformLocation(p, a.name); }
  return { p, u };
}
function tex(w, h, f, filter, data) {
  const x = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, x); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 4); gl.texImage2D(gl.TEXTURE_2D, 0, f[0], w, h, 0, f[1], f[2], data || null);
  for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, filter], [gl.TEXTURE_MAG_FILTER, filter], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
  return x;
}
const bind = (p, n, unit, t) => { gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, t); gl.uniform1i(p.u[n], unit); };

/* ---------------- shaders ---------------- */
const VQ = 'out vec2 uv;void main(){uv=vec2((gl_VertexID<<1)&2,gl_VertexID&2);gl_Position=vec4(uv*2.-1.,0,1);}';
// crop: screen -> video frame (object-fit: cover, mirrored for the own front camera)
const VID = 'uniform sampler2D VT;uniform vec2 crop;vec3 video(vec2 u){return pow(texture(VT,.5+(u-.5)*crop).rgb,vec3(2.2));}';
const KIN = 'uniform sampler2D MK;uniform float hasM;float man(vec2 f){return hasM<.5?1.:texture(MK,f).r;}';
const GRID = 'uniform ivec3 G;uniform float asp;const float CAM=3.4;vec2 cell(int i){return vec2((float(i%G.x)+.5)/float(G.x)*2.-1.,(float(i/G.x)+.5)/float(G.y)*2.-1.)*vec2(asp,1);}';
/* P: place, w = how free the particle is (1 just hit .. 0 at home). V: speed, w = is there a person at home. C: colour, frozen while it flies.
   kind: 0 balls, 1 sand, 2 smoke, 3 sparks falling off whatever moves */
const FS_SIM = `${VID}${KIN}${GRID}
layout(location=0) out vec4 oP;layout(location=1) out vec4 oV;layout(location=2) out vec4 oC;
uniform sampler2D P,V,C,M;uniform float dt,t,snap;uniform int kind;uniform vec4 m0,m1;uniform vec4 fg[6];uniform vec2 fv[6];
float hash(float n){return fract(sin(n)*43758.5453);}
vec3 flow(vec3 p){p*=1.7;return vec3(sin(p.y*1.3+t*.7)+cos(p.z*2.1-t*.5),sin(p.z*1.4-t*.6)+cos(p.x*1.9+t*.4),sin(p.x*1.6+t*.5)+cos(p.y*2.3+t*.8));}
void main(){ivec2 c=ivec2(gl_FragCoord.xy);int id=c.y*G.z+c.x;vec4 p=texelFetch(P,c,0),v=texelFetch(V,c,0);float s=hash(float(id)*.731+3.1),s2=fract(s*57.31),s3=fract(s*913.7);
 vec3 T=vec3(cell(id),0);vec2 hu=T.xy/vec2(asp,1)*.5+.5,hf=.5+(hu-.5)*crop;vec3 now=texture(VT,hf).rgb;if(kind==0)T.z=dot(now*now,vec3(.3,.59,.11))*.24-.08;
 if(snap>.5){p=vec4(T,0.);v=vec4(0);if(kind==0){p=vec4(T+vec3((s2-.5)*.9,(s3-.5)*.9,s*.8),.7);v.w=smoothstep(.4,.6,man(hf));}}
 vec3 d=T-p.xyz;float dl=length(d),w=p.w,here=smoothstep(.4,.62,man(hf));
 if(w<.05&&dl<.12)v.w+=(here-v.w)*min(1.,dt*14.);
 vec4 col=w<.04&&dl<.05||snap>.5?vec4(now,1):texelFetch(C,c,0);
 vec2 su=p.xy*CAM/(CAM-p.z)/vec2(asp,1)*.5+.5;vec4 m=texture(M,su);vec2 mv=m.xy*2.;float ml=length(mv);if(ml>5.)mv*=5./ml;
 float hit=0.;vec3 F=vec3(0),tv=vec3(0);
 for(int i=0;i<6;i++){if(fg[i].w<=0.)continue;vec2 q=p.xy*CAM/(CAM-p.z)-fg[i].xy;vec2 b=-fv[i]*fg[i].z;float k=clamp(dot(q,b)/(dot(b,b)+1e-6),0.,1.);q-=b*k;float r=length(q)+1e-4,g=exp(-r*r/(fg[i].w*fg[i].w)),sp=min(1.,length(fv[i]));
  F+=vec3(q/r,0)*g*30.*m0.x+vec3(fv[i],0)*g*(9.+13.*s2*(1.-m0.z))*m0.y+vec3(0,0,1)*g*(s2-.3)*22.*(.35+sp)*(1.-m0.z)*m0.x;tv+=vec3(fv[i],0)*g;hit+=g*(.35+sp);}
 vec3 A;
 if(kind==3){
  if(w<=0.){p.xyz=T;v.xyz=vec3(0);float e=m.z*smoothstep(.12,.6,length(m.xy))*here;float r0=hash(s*13.1+fract(t*.618)*29.7);
   if(r0<e*.16||(hit>.3&&here>.5&&r0<.22)){w=1.;v.xyz=vec3(mv*min(1.,3.4/(ml+1e-3))*(.2+.85*s2*s2),0)+tv*(.3+.5*s2)+(vec3(hash(s*7.7+t),hash(s*5.1+t),hash(s*3.3+t))-.5)*.85;col=vec4(s3<.08?(s3<.03?vec3(1.,.76,.16):s3<.055?vec3(1.,.42,.6):vec3(1)):min(now*1.15+.02,1.),1);}}
  else{A=flow(p.xyz*1.5+s*.5)*.55+F*.5-vec3(0,1.5,0)*smoothstep(.95,.5,w)-v.xyz*1.2;v.xyz+=A*dt;p.xyz+=v.xyz*dt;w=max(0.,w-dt*(.42+.5*s2));}
  oP=vec4(p.xyz,w);oV=v;oC=col;return;}
 float alive=step(.35,v.w);
 if(kind==0){float r1=(1.-w)*(1.-w);A=d*mix(34.,90.,s2)*m1.z*r1*min(1.,.8/(dl+1e-3))-v.xyz*mix(m1.x,m1.w,1.-w);
  A+=flow(p.xyz*1.3+s*.6)*(smoothstep(.02,.6,dl)*1.1+w*1.2)*m0.w;
  float a=m.z*smoothstep(.55,1.6,length(m.xy))*alive*(1.-m0.z*.7);if(a>.001){A+=vec3(mv-v.xy*.7,0)*a*(5.+8.*s2)+vec3(s3-.5,fract(s*331.7)-.5,(s2-.3)*2.)*a*3.*(1.-m0.z);w=min(1.,w+a*dt*(5.+4.*min(2.,ml)));}
  A+=F+(tv*.95-v.xyz)*min(1.,hit)*26.*m0.z;w=min(1.,w+hit*dt*11.*alive);}
 else{if(hit>.22&&alive>.5)w=max(w,min(1.,hit*1.4));
  float a=m.z*smoothstep(1.1,2.2,length(m.xy))*alive;if(a>.35)w=max(w,a);
  if(kind==1&&id>=G.x&&alive>.5){int b=id-G.x;float u=texelFetch(P,ivec2(b%G.z,b/G.z),0).w;if(u>.9&&s2<.9&&w<.5)w=max(w,u-.02-.045*s);}
  float back=1.-smoothstep(0.,kind==1?.55:.8,w),k=mix(55.,120.,s2)*back*back;
  A=d*k*min(1.,.8/(dl+1e-3))-v.xyz*mix(kind==1?.5:2.3,2.*sqrt(max(k,1.)),back);
  if(kind==1)A+=F*.35*w+vec3((s-.5)*.7,-5.4,(s3-.5)*.5)*smoothstep(.3,.5,w);
  else A+=F*.5*w+(flow(p.xyz*2.2+vec3(0,-t*.5,s*.5))*1.1+vec3(0,1.25+.5*s,0))*smoothstep(0.,.35,w);}
 v.xyz+=A*dt;v.xyz*=min(1.,6./(length(v.xyz)+1e-4));vec3 x=p.xyz+v.xyz*dt;if(x.z<-.7){x.z=-.7;v.z*=-.3;}x.z=min(x.z,1.6);
 if(kind==1){float fl=-1.+.004+.075*s*s;if(x.y<fl){x.y=fl;v.xyz*=vec3(.6,-.12,.6);}}
 oP=vec4(x,max(0.,w-dt*m1.y));oV=v;oC=col;}`;
const VS_DOT = `${GRID}
uniform sampler2D P,V,C;uniform float H,rad;uniform int kind;out vec3 col;out float up,al;
void main(){int id=gl_VertexID;ivec2 c=ivec2(id%G.z,id/G.z);vec4 p=texelFetch(P,c,0);float pr=texelFetch(V,c,0).w;vec2 T=cell(id);col=pow(texelFetch(C,c,0).rgb,vec3(2.2));up=p.z;al=1.;float s=fract(float(id)*.61803),off=max(length(p.xy-T),0.),R=rad*(.86+.28*s);
 float z=CAM-p.z;gl_Position=vec4(p.xy*CAM/vec2(asp,1),(z-1.)/5.*z*2.-z,z);bool no=pr<.06;
 if(kind==0){R*=pr;col=col*1.12+.003;}else if(kind==3){no=p.w<=0.;R*=(.7+1.5*s*s)*smoothstep(0.,.3,p.w);}
 else{float a=max(smoothstep(.0,.06,off),smoothstep(.0,.1,p.w));no=no||a<.02;if(kind==1){R*=1.18;col*=.8+.42*s;}else{float o=smoothstep(0.,.5,off);R*=1.9+o*6.5;al=mix(.9,.075,o)*a;col=mix(col,vec3(dot(col,vec3(.34)))+.1,o*.4);}}
 if(no){gl_Position=vec4(9,9,9,1);gl_PointSize=1.;return;}gl_PointSize=max(1.5,R*CAM/z*H);}`;
const FS_DOT = `in vec3 col;in float up,al;uniform int kind;out vec4 o;const vec3 L=vec3(-.457,.545,.703);
void main(){vec2 q=gl_PointCoord*2.-1.;q.y=-q.y;float r=dot(q,q);if(r>1.)discard;if(kind==2){float a=al*(1.-r)*(1.-r*.3);o=vec4(pow(min(col,1.),vec3(.4545))*a,a);return;}
 vec3 n=vec3(q,sqrt(1.-r));float d=max(0.,dot(n,L)*.85+.15);if(kind==1){o=vec4(pow(min(col*(.74+.4*d),1.),vec3(.4545)),1);return;}
 vec3 c=col*(vec3(1.62,1.55,1.46)*d+vec3(.22,.23,.28)*(.5+.5*n.y)+.05);c+=pow(max(0.,dot(n,normalize(L+vec3(0,0,1)))),30.)*.16;c*=mix(.62,1.08,smoothstep(-.6,.45,up));o=vec4(pow(min(c,1.),vec3(.4545)),1);}`;
/* what the camera saw behind the person, learned while they move; places never seen are filled from the surroundings (mip levels) */
const FS_PLATE = `${KIN}in vec2 uv;uniform sampler2D VT;out vec4 o;void main(){float m=man(uv);for(int i=0;i<8;i++){float a=float(i)*.785;m=max(m,man(uv+vec2(cos(a),sin(a))*(i%2==0?.022:.045)));}o=vec4(texture(VT,uv).rgb,smoothstep(.22,.06,m)*.3);}`;
const FS_BASE = `${KIN}${GRID}in vec2 uv;uniform sampler2D VT,PL,D,P;uniform vec2 crop;uniform ivec2 N;uniform int md;out vec4 o;
vec3 room(vec2 f){vec4 s=vec4(0);for(int l=0;l<9;l++){vec4 q=textureLod(PL,f,float(l));s+=q*(1.-s.a);if(s.a>.97)break;}return s.a>.02?s.rgb/s.a:texture(VT,f).rgb;}
float gone(int id){ivec2 c=ivec2(id%G.z,id/G.z);vec4 p=texelFetch(P,c,0);return max(smoothstep(.012,.07,length(p.xy-cell(id))),smoothstep(.0,.12,p.w));}
void main(){vec2 f=.5+(uv-.5)*crop;vec3 v=texture(VT,f).rgb;float m=man(f),a=0.;if(md<3)for(int i=0;i<8;i++){float q=float(i)*.785;m=max(m,man(f+vec2(cos(q),sin(q))*(i%2==0?.009:.018)));}
 if(md==0){if(hasM>.5)a=smoothstep(.08,.35,m)*smoothstep(.002,.016,length(texture(D,(f*vec2(N-1)+.5)/vec2(N)).xy));}
 else if(md==1)a=smoothstep(.08,.35,m);
 else if(md==2){vec2 g=uv*vec2(G.xy)-.5;ivec2 i=clamp(ivec2(floor(g)),ivec2(0),G.xy-2);vec2 k=clamp(g-vec2(i),0.,1.);int q=i.y*G.x+i.x;a=mix(mix(gone(q),gone(q+1),k.x),mix(gone(q+G.x),gone(q+G.x+1),k.x),k.y)*smoothstep(.1,.4,m);}
 o=vec4(a>.003?mix(v,room(f),a):v,1);}`;
// rubber sheet: vertices move, the picture stays glued to them; what is pulled out lies on top and catches the light
const VS_RUB = `uniform sampler2D D;uniform ivec2 N;uniform vec2 crop;uniform float as;out vec2 tc;out vec3 nn;out float ht;
float hh(ivec2 c){return length(texelFetch(D,clamp(c,ivec2(0),N-1),0).xy);}
void main(){int q=gl_VertexID/6,k=gl_VertexID%6;ivec2 c=ivec2(q%(N.x-1),q/(N.x-1))+ivec2(k==1||k==2||k==4?1:0,k==2||k==4||k==5?1:0);vec2 d=texelFetch(D,c,0).xy;tc=vec2(c)/vec2(N-1);
 ht=hh(c);nn=vec3(hh(c-ivec2(1,0))-hh(c+ivec2(1,0)),hh(c+ivec2(0,1))-hh(c-ivec2(0,1)),0.)*float(N.y)*.22;nn.x*=sign(crop.x);
 vec2 s=(tc+d/vec2(as,1)-.5)/crop;gl_Position=vec4(s*2.,.5-min(.45,ht),1);}`;
const FS_RUB = `${KIN}uniform sampler2D VT;in vec2 tc;in vec3 nn;in float ht;out vec4 o;
void main(){float A=smoothstep(.3,.62,man(tc));if(A<.02)discard;vec3 c=pow(texture(VT,tc).rgb,vec3(2.2));vec3 n=normalize(vec3(nn.xy,1));float a=smoothstep(.004,.05,ht);const vec3 L=vec3(-.457,.545,.703);
 c*=mix(1.,.55+.64*max(0.,dot(n,L)),a);c+=pow(max(0.,dot(n,normalize(L+vec3(0,0,1)))),28.)*.10*a*smoothstep(.05,.5,length(nn.xy));o=vec4(pow(min(c,1.),vec3(.4545))*A,A);}`;
const FS_HAND = `${KIN}in vec2 uv;uniform sampler2D VT;uniform vec2 crop;uniform float va,sz;uniform vec2 pt[21];uniform ivec2 bn[24];out vec4 o;
void main(){vec2 f=.5+(uv-.5)*crop,q=f*vec2(va,1);float d=9.;for(int i=0;i<24;i++){vec2 a=pt[bn[i].x],b=pt[bn[i].y]-a;float k=clamp(dot(q-a,b)/(dot(b,b)+1e-7),0.,1.);d=min(d,length(q-a-b*k)-(i<15?0.:.06*sz));}
 float a=smoothstep(.145*sz,.10*sz,d)*smoothstep(.25,.6,man(f));if(a<.01)discard;o=vec4(texture(VT,f).rgb*a,a);}`;
const FS_BOX = `uniform vec4 R;uniform float rr;uniform vec4 colr;out vec4 o;void main(){vec2 q=abs(gl_FragCoord.xy-R.xy-R.zw*.5)-R.zw*.5+rr;if(length(max(q,0.))>rr)discard;o=colr;}`;

/* ---------------- motion in the picture (pyramidal Lucas-Kanade, the shake of the phone itself is subtracted) ---------------- */
class Flow {
  constructor(a) {
    const L = 80; this.w = Math.max(3, Math.round((a < 1 ? L * a : L) / 8)) * 8; this.h = Math.max(3, Math.round((a < 1 ? L : L / a) / 8)) * 8; const n = this.w * this.h, f = () => new Float32Array(n);
    this.F = new Float32Array(n * 4); this.A = []; this.B = []; for (let l = 0; l < 3; l++) { const m = (this.w >> l) * (this.h >> l); this.A.push(new Float32Array(m)); this.B.push(new Float32Array(m)); }
    this.t = Array.from({ length: 11 }, f); this.bt = new Float32Array(512); this.hist = new Uint32Array(256); this.noise = 2; this.n = 0; this.c = document.createElement('canvas'); this.c.width = this.w; this.c.height = this.h; this.x = this.c.getContext('2d', { willReadFrequently: true, alpha: false });
  }
  box(s, d, w, h, r) {
    const q = 1 / (2 * r + 1), T = this.t[7], bt = this.bt;
    for (let y = 0; y < h; y++) { const o = y * w; let a = s[o] * (r + 1); for (let x = 1; x <= r; x++) a += s[o + Math.min(x, w - 1)]; for (let x = 0; x < w; x++) { T[o + x] = a * q; a += s[o + Math.min(x + r + 1, w - 1)] - s[o + Math.max(x - r, 0)]; } }
    for (let x = 0; x < w; x++) { let a = T[x] * (r + 1); for (let y = 1; y <= r; y++) a += T[Math.min(y, h - 1) * w + x]; for (let y = 0; y < h; y++) { bt[y] = a * q; a += T[Math.min(y + r + 1, h - 1) * w + x] - T[Math.max(y - r, 0) * w + x]; } for (let y = 0; y < h; y++) d[y * w + x] = bt[y]; }
  }
  down(p) { for (let l = 1; l < 3; l++) { const w = this.w >> l, h = this.h >> l, s = p[l - 1], W = w * 2, d = p[l]; for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const o = y * 2 * W + x * 2; d[y * w + x] = (s[o] + s[o + 1] + s[o + W] + s[o + W + 1]) * .25; } } }
  // v: video, r: visible part of the frame [x, y, w, h], mir: mirrored
  tick(v, r, mir, dtv) {
    const W0 = this.w, H0 = this.h, n = W0 * H0, x = this.x; x.setTransform(mir ? -1 : 1, 0, 0, 1, mir ? W0 : 0, 0); x.drawImage(v, r[0], r[1], r[2], r[3], 0, 0, W0, H0); const D = x.getImageData(0, 0, W0, H0).data;
    [this.A, this.B] = [this.B, this.A]; const g = this.B[0]; let m = 0; for (let i = 0; i < n; i++) { const q = D[i * 4] * .3 + D[i * 4 + 1] * .59 + D[i * 4 + 2] * .11; g[i] = q; m += q; } m /= n; let s = 0; for (let i = 0; i < n; i++) s += Math.abs(g[i] - m); s = 42 / Math.max(14, s / n); for (let i = 0; i < n; i++) g[i] = (g[i] - m) * s;
    this.down(this.B); if (++this.n < 3) { this.F.fill(0); return; }
    const [t0, t1, t2, t3, t4, t5, t6, , fu, fv] = this.t;
    const bil = (I, w, h, x, y) => { x = x < 0 ? 0 : x > w - 1.001 ? w - 1.001 : x; y = y < 0 ? 0 : y > h - 1.001 ? h - 1.001 : y; const i = x | 0, j = y | 0, a = x - i, b = y - j, o = j * w + i; return (I[o] * (1 - a) + I[o + 1] * a) * (1 - b) + (I[o + w] * (1 - a) + I[o + w + 1] * a) * b; };
    for (let l = 2; l >= 0; l--) {
      const w = W0 >> l, h = H0 >> l, B = this.B[l], A = this.A[l], k = w * h;
      if (l === 2) { fu.fill(0, 0, k); fv.fill(0, 0, k); } else { const cw = w >> 1, ch = h >> 1; t5.set(fu.subarray(0, cw * ch)); t6.set(fv.subarray(0, cw * ch)); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { fu[y * w + x] = 2 * bil(t5, cw, ch, x * .5 - .25, y * .5 - .25); fv[y * w + x] = 2 * bil(t6, cw, ch, x * .5 - .25, y * .5 - .25); } }
      for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const o = y * w + x; t0[o] = .5 * (B[y * w + Math.min(x + 1, w - 1)] - B[y * w + Math.max(x - 1, 0)]); t1[o] = .5 * (B[Math.min(y + 1, h - 1) * w + x] - B[Math.max(y - 1, 0) * w + x]); }
      for (let i = 0; i < k; i++) { t2[i] = t0[i] * t0[i]; t3[i] = t0[i] * t1[i]; t4[i] = t1[i] * t1[i]; } this.box(t2, t2, w, h, 2); this.box(t3, t3, w, h, 2); this.box(t4, t4, w, h, 2);
      for (let it = l ? 2 : 1; it--;) {
        for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const o = y * w + x, r = bil(A, w, h, x - fu[o], y - fv[o]) - B[o]; t5[o] = t0[o] * r; t6[o] = t1[o] * r; } this.box(t5, t5, w, h, 2); this.box(t6, t6, w, h, 2);
        for (let i = 0; i < k; i++) { const a = t2[i] + 3, b = t3[i], c = t4[i] + 3, D = a * c - b * b; let u = (c * t5[i] - b * t6[i]) / D, v = (a * t6[i] - b * t5[i]) / D; const m = Math.hypot(u, v); if (m > 1.5) { u *= 1.5 / m; v *= 1.5 / m; } fu[i] += u; fv[i] += v; }
        this.box(fu, fu, w, h, 1); this.box(fv, fv, w, h, 1);
      }
    }
    const us = [], vs = []; for (let i = 0; i < n; i += 3) if (t2[i] + t4[i] > 18) { us.push(fu[i]); vs.push(fv[i]); }
    let gx = 0, gy = 0; if (us.length > 40) { const md = a => Float32Array.from(a).sort()[a.length >> 1], a = md(us), b = md(vs); let c = 0; for (let i = 0; i < us.length; i++) if (Math.hypot(us[i] - a, vs[i] - b) < .45 + .25 * Math.hypot(a, b)) c++; if (c > us.length * .55) { gx = a; gy = b; } }
    const A = this.A[0], B = this.B[0], hist = this.hist; hist.fill(0); for (let y = 0; y < H0; y++) for (let x = 0; x < W0; x++) { const o = y * W0 + x, d = Math.abs(B[o] - bil(A, W0, H0, x - gx, y - gy)); t0[o] = d; hist[Math.min(255, d * 8 | 0)]++; }
    let q = 0, k = 0; while (k < 255 && q < n * .5) q += hist[k++]; const md = Math.min(5, k / 8); this.noise += (md - this.noise) * (md < this.noise ? .3 : .05); const nz = this.noise;
    this.box(t0, t0, W0, H0, 2); for (let o = 0; o < n; o++) { const v = Math.hypot(fu[o] - gx, fv[o] - gy); t1[o] = ss(nz * 1.4 + 1.6, nz * 2.6 + 6, t0[o]) * ss(.22, .8, v); } this.box(t1, t1, W0, H0, 2);
    const kx = 1 / (dtv * H0), F = this.F; for (let y = 0; y < H0; y++) for (let x = 0; x < W0; x++) { const o = y * W0 + x, p = ((H0 - 1 - y) * W0 + x) * 4, m = Math.min(1, t1[o] * 1.7), a = F[p + 2] * .5, M = Math.max(m, a), z = m / (m + a + 1e-4); F[p] += ((fu[o] - gx) * kx - F[p]) * z; F[p + 1] += (-(fv[o] - gy) * kx - F[p + 1]) * z; F[p + 2] = M < .02 ? 0 : M; }
  }
}

/* ---------------- what the person is made of ----------------
   particles: k kind, R size of the touch, m0 = push, drag, how sticky (follows the finger), swirl; m1 = air drag, how fast it comes back, spring, drag at home
   sheet: tn/tv tension and its viscosity, k pull to the place, c damping, lim how far it stretches (face widths), hw/hc sway of the head, skull hardness, mem keeps the shape, slip only strokes */
const KINDS = {
  dots: { k: 0, R: .82, m0: [1, 1, 0, 1], m1: [1.3, .62, 1, 13], n: 0 },
  wild: { k: 0, R: 1.7, m0: [2.1, 1.75, 0, 2.3], m1: [.55, .4, .75, 7], n: 0 },
  honey: { k: 0, R: 1.15, m0: [.22, .5, 1, 0], m1: [6.5, .27, .45, 20], n: 0 },
  sand: { k: 1, R: .8, m0: [1, 1, 0, 1], m1: [1, .28, 1, 1], n: 1 },
  smoke: { k: 2, R: .85, m0: [.5, .8, 0, 1], m1: [1, .36, 1, 1], n: 1 },
  emit: { k: 3, R: .8, m0: [1, 1, 0, 1], m1: [1, 1, 1, 1], n: 2 },
  rub: { tn: 5200, tv: 7, k: 1, c: 5, lim: 1.5, hw: 150, hc: 6, skull: 1 },
  jelly: { tn: 1700, tv: .7, k: .3, c: .9, lim: 1.1, hw: 60, hc: 1.6, skull: .5 },
  clay: { tn: 5200, tv: 12, k: 1.2, c: 18, lim: .9, hw: 150, hc: 14, skull: .3, mem: 1 },
  stroke: { tn: 5200, tv: 10, k: .6, c: 9, lim: .3, hw: 110, hc: 8, skull: .5, slip: 1 },
  skin: { tn: 5200, tv: 14, k: 2.1, c: 22, lim: .2, hw: 150, hc: 11, skull: 4 },
};
const kd = () => KINDS[mode], dotty = () => !!kd().m0;

/* ---------------- one person on the screen ---------------- */
const ROWS = 64;
class Panel {
  constructor(key) { this.key = key; this.t = new Map(); this.vt = null; this.ct = -1; this.lt = 0; this.r = null; this.crop = [1, -1]; this.has = false; this.lm = null; this.seen = 0; }
  get video() { return opt.video(this.key); }
  // where the person is now on the stage; false = nothing to draw
  place(box, k) {
    const v = this.video; if (!v || !v.srcObject || !v.videoWidth || v.readyState < 2 || !opt.shown(this.key)) { this.r = null; return false; }
    const b = v.getBoundingClientRect(); if (b.width < 8 || b.height < 8) { this.r = null; return false; }
    // whole pixels, so that the two halves meet without a gap
    const x0 = Math.round((b.left - box.left) * k), x1 = Math.round((b.right - box.left) * k), y0 = Math.round((box.bottom - b.bottom) * k), y1 = Math.round((box.bottom - b.top) * k);
    this.r = [x0, y0, x1 - x0, y1 - y0]; this.b = b; this.asp = b.width / b.height; this.mir = opt.mirror(this.key);
    const va = v.videoWidth / v.videoHeight; this.va = va; const cx = Math.min(1, this.asp / va), cy = Math.min(1, va / this.asp); this.crop = [this.mir ? -cx : cx, -cy]; this.cut = [v.videoWidth * (1 - cx) / 2, v.videoHeight * (1 - cy) / 2, v.videoWidth * cx, v.videoHeight * cy];
    return true;
  }
  grabTo(name) {
    const v = this.video; if (!this[name]) this[name] = tex(1, 1, [gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE], gl.LINEAR, new Uint8Array([40, 30, 70, 255]));
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, this[name]); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 4); try { gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, v); return true; } catch (e) { return false; }
  }
  // live picture: only until the first silhouette, or when this phone has none
  frame() { if (seg.on && this.hasM) return; const v = this.video; if (v.currentTime === this.ct && this.has) return; this.ct = v.currentTime; if (this.grabTo('vt')) this.has = true; if (seg.bad) { this.plate(); this.wind(); } else if (this.pk === undefined || !this.pl) this.plate(); }
  // the next frame waits here while its silhouette is being found
  take() { this.nk = this.fmt(); return this.grabTo('vn'); }
  fmt() { return Math.round(this.va * 50) + (this.mir ? 'm' : ''); }
  matched(m, w, h) { if (!this.vn || this.nk !== this.fmt() || !this.r) return; [this.vt, this.vn] = [this.vn, this.vt]; this.has = true; this.setMask(m, w, h); this.plate(); }
  wind() {
    if (!dotty()) return; const now = performance.now(); if (now - this.lt < 45) return; const d = (now - this.lt) / 1000; this.lt = now;
    const key = Math.round(this.asp * 20) + (this.mir ? 'm' : ''); if (this.fk !== key) { this.fk = key; this.flow = new Flow(this.asp); if (this.mt) gl.deleteTexture(this.mt); this.mt = tex(this.flow.w, this.flow.h, [gl.RGBA16F, gl.RGBA, gl.FLOAT], gl.LINEAR, this.flow.F); }
    if (d > .5) this.flow.n = 0;
    try { this.flow.tick(this.video, this.cut, this.mir, cl(d, .03, .15)); } catch (e) { return; }
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, this.mt); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 4); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, this.flow.w, this.flow.h, gl.RGBA, gl.FLOAT, this.flow.F);
  }
  setMask(m, w, h) {
    if (!this.mb || this.mb.length !== m.length) { this.mb = m; if (this.mk) gl.deleteTexture(this.mk); this.mk = tex(w, h, [gl.R8, gl.RED, gl.UNSIGNED_BYTE], gl.LINEAR); } else for (let i = 0; i < m.length; i++) this.mb[i] = m[i];
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, this.mk); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, w, h, gl.RED, gl.UNSIGNED_BYTE, this.mb); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 4); this.hasM = 1;
  }
  bindM(p, unit) { if (!this.mk) { this.mk = tex(1, 1, [gl.R8, gl.RED, gl.UNSIGNED_BYTE], gl.LINEAR, new Uint8Array([255, 0, 0, 0])); this.mb = null; } bind(p, 'MK', unit, this.mk); gl.uniform1f(p.u.hasM, this.hasM ? 1 : 0); }
  plate() {
    const k = this.fmt(); if (this.pk !== k) { this.pk = k; if (this.pl) { gl.deleteTexture(this.pl); gl.deleteFramebuffer(this.pf); } const h = this.va < 1 ? 320 : 240, w = Math.round(h * this.va); this.ps2 = [w, h]; this.pl = tex(w, h, [gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE], gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); this.pf = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, this.pf); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, this.pl, 0); gl.clear(gl.COLOR_BUFFER_BIT); }
    if (!this.hasM) return; const p = P.plate; gl.useProgram(p.p); gl.bindFramebuffer(gl.FRAMEBUFFER, this.pf); gl.viewport(0, 0, this.ps2[0], this.ps2[1]); gl.disable(gl.DEPTH_TEST); gl.disable(gl.STENCIL_TEST); gl.disable(gl.SCISSOR_TEST); gl.enable(gl.BLEND); gl.blendFuncSeparate(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA, gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    bind(p, 'VT', 0, this.vt); this.bindM(p, 1); gl.drawArrays(gl.TRIANGLES, 0, 3); gl.disable(gl.BLEND); gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, this.pl); gl.generateMipmap(gl.TEXTURE_2D);
  }
  base(md) {
    const p = P.base; gl.disable(gl.DEPTH_TEST); gl.disable(gl.BLEND); gl.useProgram(p.p); bind(p, 'VT', 0, this.vt); this.bindM(p, 1); bind(p, 'PL', 2, this.pl); gl.uniform2f(p.u.crop, this.crop[0], this.crop[1]); gl.uniform1i(p.u.md, md);
    if (md === 2) { bind(p, 'P', 3, this.D[this.pi].a); gl.uniform1f(p.u.asp, this.asp); gl.uniform3i(p.u.G, ...this.g); } else bind(p, 'P', 3, this.vt);
    if (md === 0) { bind(p, 'D', 4, this.dt); gl.uniform2i(p.u.N, this.nx, this.ny); } else bind(p, 'D', 4, this.vt); gl.drawArrays(gl.TRIANGLES, 0, 3);
  }
  /* touches: q is a point of the video frame, 0..1, y down */
  toFrame(px, py) { const u = (px - this.b.left) / this.b.width, w = 1 - (py - this.b.top) / this.b.height; return [cl(.5 + (u - .5) * this.crop[0], 0, 1), cl(.5 + (w - .5) * this.crop[1], 0, 1)]; }
  toPanel(q) { return [((q[0] - .5) / this.crop[0]) * 2 * this.asp, ((q[1] - .5) / this.crop[1]) * 2]; }
  touch(id, q, own) { let o = this.t.get(id); if (!o) { if (this.t.size > 5) return; this.t.set(id, o = { q: [...q], g: [...q], own, v: [0, 0], fresh: 1 }); } o.g = q; o.at = performance.now(); }
  end(id) { this.t.delete(id); }
  moveTouches(dt) { const now = performance.now(), k = 1 - Math.exp(-dt * 30); for (const [id, o] of this.t) { if (!o.own && now - o.at > 1600) { this.t.delete(id); continue; } const x = o.q[0], y = o.q[1]; o.q[0] += (o.g[0] - x) * (o.own === 1 ? .7 : k); o.q[1] += (o.g[1] - y) * (o.own === 1 ? .7 : k); const a = this.toPanel([x, y]), b = this.toPanel(o.q); for (let i = 0; i < 2; i++) o.v[i] += (cl((b[i] - a[i]) / dt, -6, 6) - o.v[i]) * .5; } }

  /* ---- little balls ---- */
  dotsInit() {
    const area = this.r[2] * this.r[3], small = this.b.height < 230 || this.b.width < 130, kn = kd().n, want = (small ? [5200, 9000, 3200][kn] : [[26000, 18000, 12000, 8000], [44000, 30000, 19000, 12000], [14000, 10000, 7000, 5000]][kn][quality]) * cl(area / (cv.width * cv.height) * (small ? 1 : 2), .55, 1) | 0;
    const gh = Math.max(20, Math.round(Math.sqrt(want / this.asp))), gw = Math.max(12, Math.round(gh * this.asp)), key = gw + 'x' + gh; if (this.dk === key) return; this.dk = key; this.dotsFree();
    const n = gw * gh, q = Math.ceil(Math.sqrt(n)); this.g = [gw, gh, q]; this.n = n; this.D = [0, 1].map(() => { const a = tex(q, q, FMT, gl.NEAREST), b = tex(q, q, FMT, gl.NEAREST), c = tex(q, q, [gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE], gl.NEAREST), f = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, a, 0); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT1, gl.TEXTURE_2D, b, 0); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT2, gl.TEXTURE_2D, c, 0); gl.drawBuffers([gl.COLOR_ATTACHMENT0, gl.COLOR_ATTACHMENT1, gl.COLOR_ATTACHMENT2]); return { a, b, c, f }; }); this.pi = 0; this.snap = 1;
  }
  dotsFree() { if (this.D) this.D.forEach(d => { gl.deleteTexture(d.a); gl.deleteTexture(d.b); gl.deleteTexture(d.c); gl.deleteFramebuffer(d.f); }); this.D = null; }
  common(p) { if (p.u.crop) gl.uniform2f(p.u.crop, this.crop[0], this.crop[1]); if (p.u.asp) gl.uniform1f(p.u.asp, this.asp); if (p.u.G) gl.uniform3i(p.u.G, this.g[0], this.g[1], this.g[2]); }
  dotsStep(dt) {
    if (!this.mt) this.wind(); if (!this.mt) return; this.dotsInit(); const p = P.sim, a = this.D[this.pi], b = this.D[1 - this.pi], fg = new Float32Array(24), fv = new Float32Array(12); let i = 0; const K = kd(), R = Math.min(.26, .3 * Math.sqrt(this.asp)) * K.R;
    for (const o of this.t.values()) { if (i > 5) break; const w = this.toPanel(o.q); fg.set([w[0], w[1], dt, R], i * 4); fv.set(o.v, i * 2); i++; }
    gl.useProgram(p.p); gl.disable(gl.BLEND); gl.disable(gl.DEPTH_TEST); gl.disable(gl.SCISSOR_TEST); gl.disable(gl.STENCIL_TEST); gl.bindFramebuffer(gl.FRAMEBUFFER, b.f); gl.viewport(0, 0, this.g[2], this.g[2]);
    bind(p, 'P', 0, a.a); bind(p, 'V', 1, a.b); bind(p, 'VT', 2, this.vt); bind(p, 'M', 3, this.mt); bind(p, 'C', 4, a.c); this.bindM(p, 5); this.common(p); gl.uniform1i(p.u.kind, K.k); gl.uniform4fv(p.u.m0, K.m0); gl.uniform4fv(p.u.m1, K.m1); gl.disable(gl.BLEND); gl.uniform1f(p.u.dt, dt); gl.uniform1f(p.u.t, time); gl.uniform1f(p.u.snap, this.snap); gl.uniform4fv(p.u.fg, fg); gl.uniform2fv(p.u.fv, fv); gl.drawArrays(gl.TRIANGLES, 0, 3); this.snap = 0; this.pi = 1 - this.pi; gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  }
  dotsDraw() {
    if (!this.D) { this.base(3); return; }
    const K = kd(), s = this.D[this.pi]; this.base(K.k === 0 ? 1 : K.k === 3 ? 3 : 2);
    const p = P.dot; gl.useProgram(p.p); if (K.k === 2) { gl.enable(gl.BLEND); gl.blendFuncSeparate(gl.ONE, gl.ONE_MINUS_SRC_ALPHA, gl.ZERO, gl.ONE); } else gl.enable(gl.DEPTH_TEST);
    bind(p, 'P', 0, s.a); bind(p, 'V', 1, s.b); bind(p, 'C', 2, s.c); this.common(p); gl.uniform1i(p.u.kind, K.k); gl.uniform1f(p.u.H, this.r[3]); gl.uniform1f(p.u.rad, 1.14 / this.g[1]); gl.drawArrays(gl.POINTS, 0, this.n); gl.disable(gl.BLEND);
  }

  /* ---- rubber ---- */
  rubInit() {
    const nx = Math.max(16, Math.round(ROWS * this.va)) + 1, ny = ROWS + 1; if (this.nx === nx && this.dt) return; this.nx = nx; this.ny = ny; const n = this.N = nx * ny, f = () => new Float32Array(n);
    [this.ux, this.uy, this.vx, this.vy, this.ax, this.ay, this.K, this.W, this.qx, this.qy, this.rx, this.ry] = Array.from({ length: 12 }, f); this.off = [0, 0]; this.used = 0; this.DT = new Float32Array(n * 4); if (this.dt) gl.deleteTexture(this.dt); this.dt = tex(nx, ny, [gl.RGBA16F, gl.RGBA, gl.FLOAT], gl.LINEAR, this.DT); this.gr = new Map(); this.ps = [0, 0]; this.pv = [0, 0]; this.stiff(); this.e = 0;
  }
  // face points -> what is soft (nose, ears, cheeks, lips, chin) and what stays in place (skull, the room behind)
  setFace(lm) {
    if (!lm) { if (performance.now() - this.seen > 1500 && this.lm) { this.lm = null; this.stiff(); } return; }
    this.seen = performance.now(); const v = this.video, h = v.videoHeight || 1, q = lm.map(p => [p[0] / h, p[1] / h]);
    if (this.lm && Math.hypot(q[30][0] - this.lm[30][0], q[30][1] - this.lm[30][1]) < .25) { const o = this.c; this.lm = this.lm.map((p, i) => [lerp(p[0], q[i][0], .6), lerp(p[1], q[i][1], .6)]); this.face(); this.moved(this.c[0] - o[0], this.c[1] - o[1]); if (this.gr) for (const g of this.gr.values()) { g.a[0] += this.c[0] - o[0]; g.a[1] += this.c[1] - o[1]; g.dirty = 1; } } else { this.lm = q; this.face(); }
    this.stiff();
  }
  face() {
    const q = this.lm, L = q[0], R = q[16], f = this.f = Math.max(.06, Math.hypot(R[0] - L[0], R[1] - L[1])), rt = [(R[0] - L[0]) / f, (R[1] - L[1]) / f], up = [rt[1], -rt[0]]; this.rt = rt; this.up = up; this.c = [(L[0] + R[0]) / 2, (L[1] + R[1]) / 2];
    const mid = (...a) => [a.reduce((s, i) => s + q[i][0], 0) / a.length, a.reduce((s, i) => s + q[i][1], 0) / a.length], o = (a, x, y) => [a[0] + (rt[0] * x + up[0] * y) * f, a[1] + (rt[1] * x + up[1] * y) * f], s = (p, r, k) => ({ p, r: r * f, k });
    this.soft = [s(q[30], .19, 1), s(o(L, -.04, .04), .19, 1), s(o(R, .04, .04), .19, 1), s(mid(4, 48, 31), .2, .9), s(mid(12, 54, 35), .2, .9), s(mid(51, 57), .2, .85), s(q[8], .18, .8), s(mid(18, 20), .13, .55), s(mid(23, 25), .13, .55), s(o(mid(19, 24), 0, .5), .3, .75)];
  }
  // the person moved in the picture: a modelled shape stays on the face (kept in its own frame, so it does not blur away)
  moved(x, y) { if (!this.off) return; this.off[0] += x; this.off[1] += y; if (this.used) this.rest(); }
  at(A, i, j) { const { nx, ny } = this; if (i < 0 || j < 0 || i > nx - 1.001 || j > ny - 1.001) return 0; const a = i | 0, b = j | 0, x = i - a, y = j - b, o = b * nx + a; return (A[o] * (1 - x) + A[o + 1] * x) * (1 - y) + (A[o + nx] * (1 - x) + A[o + nx + 1] * x) * y; }
  rest() { const { nx, ny } = this, dx = this.off[0] / this.va * (nx - 1), dy = this.off[1] * (ny - 1); for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { const o = j * nx + i; this.rx[o] = this.at(this.qx, i - dx, j - dy); this.ry[o] = this.at(this.qy, i - dx, j - dy); } }
  model(dt) { const { nx, ny } = this, dx = this.off[0] / this.va * (nx - 1), dy = this.off[1] * (ny - 1), k = 1 - Math.exp(-dt * 7); for (const g of this.gr.values()) { const R = g.r * 3.2, X = (g.a[0] - this.off[0]), Y = (g.a[1] - this.off[1]), cx = this.va / (nx - 1), cy = 1 / (ny - 1); for (let j = Math.max(2, Math.floor((Y - R) / cy)); j <= Math.min(ny - 3, (Y + R) / cy); j++) for (let i = Math.max(2, Math.floor((X - R) / cx)); i <= Math.min(nx - 3, (X + R) / cx); i++) { const o = j * nx + i, w = k * (1 - ss(.5, 1, Math.hypot(i * cx - X, j * cy - Y) / R)); if (w <= 0) continue; this.qx[o] += (this.at(this.ux, i + dx, j + dy) - this.qx[o]) * w; this.qy[o] += (this.at(this.uy, i + dx, j + dy) - this.qy[o]) * w; } } this.used = 1; this.rest(); }
  still() { if (!this.ux) return; for (const a of [this.ux, this.uy, this.vx, this.vy, this.qx, this.qy, this.rx, this.ry]) a.fill(0); this.used = 0; this.off = [0, 0]; this.ps = [0, 0]; this.pv = [0, 0]; this.gr.clear(); this.calm = 0; }
  stiff() {
    if (!this.K) return; const { nx, ny } = this, sk = kd() && kd().skull || 1;
    for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
      const o = j * nx + i, x = i / (nx - 1) * this.va, y = j / (ny - 1); let k = 170, w = 0;
      if (this.lm) { const dx = x - this.c[0], dy = y - this.c[1], X = (dx * this.rt[0] + dy * this.rt[1]) / this.f, Y = (dx * this.up[0] + dy * this.up[1]) / this.f, e = Math.hypot(X / .62, (Y - .0) / .82); w = 1 - ss(.85, 1.7, e); let q = 0; for (const s of this.soft) q = Math.max(q, s.k * (1 - ss(.55, 1.4, Math.hypot(x - s.p[0], y - s.p[1]) / s.r))); k = lerp(lerp(150, 1400, ss(1.3, 2.4, e)), lerp(900 * sk, 70, q), ss(0, .7, w)); }
      const b = Math.min(i, j, nx - 1 - i, ny - 1 - j); if (b < 4) k += 2600 * (1 - b / 4); this.K[o] = k; this.W[o] = w;
    }
  }
  bindGrab(g) { g.i = []; g.w = []; const { nx, ny, va } = this, R = g.r * 1.25, cx = va / (nx - 1), cy = 1 / (ny - 1), x0 = Math.max(1, Math.floor((g.a[0] - R) / cx)), x1 = Math.min(nx - 2, Math.ceil((g.a[0] + R) / cx)), y0 = Math.max(1, Math.floor((g.a[1] - R) / cy)), y1 = Math.min(ny - 2, Math.ceil((g.a[1] + R) / cy)); for (let j = y0; j <= y1; j++) for (let i = x0; i <= x1; i++) { const w = 1 - ss(.4, 1.25, Math.hypot(i * cx - g.a[0], j * cy - g.a[1]) / g.r); if (w > .01) { g.i.push(j * nx + i); g.w.push(w); } } g.dirty = 0; }
  disp(x, y) { const i = cl(Math.round(x / this.va * (this.nx - 1)), 0, this.nx - 1), j = cl(Math.round(y * (this.ny - 1)), 0, this.ny - 1), o = j * this.nx + i; return [this.ux[o], this.uy[o]]; }
  rubStep(dt) {
    this.rubInit(); const { nx, N, ux, uy, vx, vy, ax, ay, K, W, rx, ry } = this, Z = kd(), va = this.va, f = this.lm ? this.f : .3;
    for (const id of [...this.gr.keys()]) if (!this.t.has(id)) this.gr.delete(id);
    let tx = 0, ty = 0;
    for (const [id, o] of this.t) {
      const q = [o.q[0] * va, o.q[1]]; let g = this.gr.get(id);
      if (!g) { // take what is under the finger, also when that place is already pulled away
        let a = [...q]; for (let i = 0; i < 5; i++) { const d = this.disp(a[0], a[1]); a = [q[0] - d[0], q[1] - d[1]]; }
        let r = f * .24; if (this.lm && !Z.slip) { let bd = 1.25; for (const s of this.soft) { const d = Math.hypot(a[0] - s.p[0], a[1] - s.p[1]) / s.r; if (d < bd) { bd = d; r = s.r * .85; g = s; } } if (g) a = [lerp(a[0], g.p[0], .55), lerp(a[1], g.p[1], .55)]; }
        const d = this.disp(a[0], a[1]); g = { a, r: Math.max(r, 1.9 / ROWS), o: [a[0] + d[0] - q[0], a[1] + d[1] - q[1]], t: 0, dirty: 1 }; this.gr.set(id, g);
      }
      if (g.dirty) this.bindGrab(g); g.t += dt; const e = Math.exp(-g.t * 5); let dx = q[0] + g.o[0] * e - g.a[0], dy = q[1] + g.o[1] * e - g.a[1]; const l = Math.hypot(dx, dy), m = f * Z.lim; if (Z.slip && l > m) { const q = (l - m) / l; g.a[0] += dx * q; g.a[1] += dy * q; dx -= dx * q; dy -= dy * q; g.dirty = 1; } const s = Z.slip ? 1 : l > 1e-6 ? m * Math.tanh(l / m) / l : 1; g.d = [dx * s, dy * s]; tx += g.d[0]; ty += g.d[1];
    }
    if (Z.mem && this.gr.size) this.model(dt);
    if (!this.t.size && this.e < 1e-4 && !this.used) { if (!this.calm) { ux.fill(0); uy.fill(0); vx.fill(0); vy.fill(0); this.up2(); this.calm = 1; } return; } this.calm = 0;
    const n = Math.max(2, Math.ceil(dt / .0048)), h = dt / n, TN = Z.tn, TV = Z.tv, KS = Z.k, C = Z.c, mx = f * .1, L = Math.hypot(tx, ty) * .2, z = L > 1e-6 ? mx * Math.tanh(L / mx) / L * .2 : 0; let en = 0;
    for (let k = 0; k < n; k++) {
      // the whole head follows a little and sways back
      for (let i = 0; i < 2; i++) { const T = (i ? ty : tx) * z; this.pv[i] += (Z.hw * (T - this.ps[i]) - Z.hc * this.pv[i]) * h; this.ps[i] += this.pv[i] * h; }
      const px = this.ps[0], py = this.ps[1];
      for (let j = 1; j < this.ny - 1; j++) for (let o = j * nx + 1, e = j * nx + nx - 1; o < e; o++) { ax[o] = TN * (ux[o - 1] + ux[o + 1] + ux[o - nx] + ux[o + nx] - 4 * ux[o]) + TV * (vx[o - 1] + vx[o + 1] + vx[o - nx] + vx[o + nx] - 4 * vx[o]) - KS * K[o] * (ux[o] - rx[o] - px * W[o]) - C * vx[o]; ay[o] = TN * (uy[o - 1] + uy[o + 1] + uy[o - nx] + uy[o + nx] - 4 * uy[o]) + TV * (vy[o - 1] + vy[o + 1] + vy[o - nx] + vy[o + nx] - 4 * vy[o]) - KS * K[o] * (uy[o] - ry[o] - py * W[o]) - C * vy[o]; }
      for (let o = 0; o < N; o++) { vx[o] += ax[o] * h; vy[o] += ay[o] * h; ux[o] += vx[o] * h; uy[o] += vy[o] * h; }
      for (const g of this.gr.values()) for (let i = 0; i < g.i.length; i++) { const o = g.i[i], w = g.w[i] * .55; ux[o] += (g.d[0] - ux[o]) * w; uy[o] += (g.d[1] - uy[o]) * w; vx[o] *= 1 - w; vy[o] *= 1 - w; }
    }
    for (let o = 0; o < N; o += 3) en = Math.max(en, Math.abs(ux[o]) + Math.abs(uy[o]) + .02 * (Math.abs(vx[o]) + Math.abs(vy[o]))); if (!(en < 50)) { ux.fill(0); uy.fill(0); vx.fill(0); vy.fill(0); en = 0; } this.e = en; this.up2();
  }
  up2() { const D = this.DT; for (let o = 0; o < this.N; o++) { D[o * 4] = this.ux[o]; D[o * 4 + 1] = this.uy[o]; } gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, this.dt); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 4); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, this.nx, this.ny, gl.RGBA, gl.FLOAT, D); }
  rubDraw() { if (this.calm || this.e < 1e-4 && !this.used) { this.base(3); return; } this.base(0); gl.enable(gl.DEPTH_TEST); gl.enable(gl.BLEND); gl.blendFuncSeparate(gl.ONE, gl.ONE_MINUS_SRC_ALPHA, gl.ZERO, gl.ONE); const p = P.rub; gl.useProgram(p.p); bind(p, 'D', 0, this.dt); bind(p, 'VT', 1, this.vt); this.bindM(p, 2); this.common(p); gl.uniform2i(p.u.N, this.nx, this.ny); gl.uniform1f(p.u.as, this.va); gl.drawArrays(gl.TRIANGLES, 0, (this.nx - 1) * (this.ny - 1) * 6); gl.disable(gl.BLEND); }

  draw(k) {
    const [x, y, w, h] = this.r, st = getComputedStyle(this.video), bw = parseFloat(st.borderTopWidth) || 0, rr = parseFloat(st.borderTopLeftRadius) || 0, win = bw > 0;
    gl.viewport(0, 0, cv.width, cv.height); gl.enable(gl.SCISSOR_TEST); gl.scissor(x, y, w, h); gl.disable(gl.DEPTH_TEST); gl.clear(gl.DEPTH_BUFFER_BIT | gl.STENCIL_BUFFER_BIT);
    if (win) { // a window with a white frame and round corners
      const p = P.box, q = (d, c) => { gl.uniform4f(p.u.R, x + d, y + d, w - 2 * d, h - 2 * d); gl.uniform1f(p.u.rr, Math.max(1, rr * k - d)); gl.uniform4f(p.u.colr, c, c, c, 1); gl.drawArrays(gl.TRIANGLES, 0, 3); };
      gl.useProgram(p.p); gl.enable(gl.STENCIL_TEST); gl.stencilFunc(gl.ALWAYS, 0, 255); gl.stencilOp(gl.KEEP, gl.KEEP, gl.KEEP); q(0, 1); gl.stencilFunc(gl.ALWAYS, 1, 255); gl.stencilOp(gl.KEEP, gl.KEEP, gl.REPLACE); q(bw * k, .12); gl.stencilFunc(gl.EQUAL, 1, 255); gl.stencilOp(gl.KEEP, gl.KEEP, gl.KEEP);
    } else gl.disable(gl.STENCIL_TEST);
    gl.viewport(x, y, w, h); if (!this.hasM && !seg.bad) this.base(3); else if (dotty()) this.dotsDraw(); else this.rubDraw(); gl.disable(gl.STENCIL_TEST); gl.disable(gl.SCISSOR_TEST);
  }
  reset() { this.vt = this.vn = this.mt = this.D = this.dt = this.mk = this.mb = this.pl = null; this.hasM = 0; this.dk = this.fk = this.pk = ''; this.nx = 0; this.has = false; this.ct = -1; this.t.clear(); if (this.gr) this.gr.clear(); }
}
const pan = { r: new Panel('r'), l: new Panel('l') };

/* ---------------- drawing ---------------- */
function build() { vao = gl.createVertexArray(); gl.bindVertexArray(vao); P = { sim: prog(VQ, FS_SIM), dot: prog(VS_DOT, FS_DOT), base: prog(VQ, FS_BASE), plate: prog(VQ, FS_PLATE), hand: prog(VQ, FS_HAND), rub: prog(VS_RUB, FS_RUB), box: prog(VQ, FS_BOX) }; }
function setup() {
  if (gl) return true; cv = document.createElement('canvas'); cv.id = 'cfxCv';
  gl = cv.getContext('webgl2', { alpha: true, antialias: false, depth: true, stencil: true, powerPreference: 'high-performance' }); if (!gl) return false;
  const f32 = gl.getExtension('EXT_color_buffer_float'), f16 = f32 || gl.getExtension('EXT_color_buffer_half_float'); if (!f16) { gl = null; return false; }
  FMT = f32 ? [gl.RGBA32F, gl.RGBA, gl.FLOAT] : [gl.RGBA16F, gl.RGBA, gl.FLOAT];
  build(); gl.clearColor(0, 0, 0, 0);
  cv.addEventListener('webglcontextlost', e => { e.preventDefault(); lost = true; drawn = false; opt.live(false); }); cv.addEventListener('webglcontextrestored', () => { gl.getExtension('EXT_color_buffer_float') || gl.getExtension('EXT_color_buffer_half_float'); pan.r.reset(); pan.l.reset(); build(); gl.clearColor(0, 0, 0, 0); lost = false; });
  touches(); return true;
}
function tick(t) {
  if (!mode) return; raf = requestAnimationFrame(tick); const d = last ? t - last : 16; last = t; if (lost || document.hidden) return;
  if (!opt.active()) { hands.free(0); hands.free(1); if (drawn) { drawn = false; opt.live(false); } clearTouches(); return; }
  const box = cv.parentNode.getBoundingClientRect(); if (box.bottom < -40 || box.top > innerHeight + 40) return; // scrolled away
  step(Math.min(d, 40) / 1000, box);
  // too slow for this phone: fewer pixels first, then fewer balls
  if (d < 250) { acc += d; if (++cnt === 45) { const m = acc / 45; acc = cnt = 0; if (warm++ > 0 && m > 27 && quality < 3) { quality++; warm = 0; } } }
}
function step(dt, box) {
  box = box || cv.parentNode.getBoundingClientRect(); time += dt; const k = Math.min(devicePixelRatio || 1, [2, 1.6, 1.3, 1][quality]), w = Math.round(box.width * k), h = Math.round(box.height * k); if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; }
  gl.bindVertexArray(vao); const on = [pan.r, pan.l].filter(p => p.place(box, k) && (p.frame(), p.has));
  for (const p of on) { p.moveTouches(dt); if (p.hasM !== 1 && !seg.bad) { if (!dotty()) p.rubInit(); continue; } if (dotty()) p.dotsStep(dt); else p.rubStep(dt); }
  hands.step(); seg.ask(on);
  gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.disable(gl.SCISSOR_TEST); gl.viewport(0, 0, w, h); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT | gl.STENCIL_BUFFER_BIT);
  for (const p of on) { p.draw(k); if (p === hands.target()) hands.draw(p); } // the partner first, my window on top
  if (!drawn) { drawn = true; } opt.live(true, { r: on.includes(pan.r), l: on.includes(pan.l) });
}

/* ---------------- silhouettes ---------------- */
const seg = {
  w: null, on: false, bad: false, busy: 0, i: 0, at: 0,
  start() { if (this.w || this.bad) return; try { this.w = new Worker(opt.dir + 'seg.js'); this.w.onmessage = e => this.got(e.data); this.w.onerror = () => this.fail(); } catch (e) { this.fail(); } },
  // no silhouette on this phone: the effect takes the whole picture
  fail() { this.bad = true; this.on = false; pan.r.snap = pan.l.snap = 1; opt.note && opt.note('ready'); },
  got(m) {
    if (m.err) { this.fail(); return; } if (m.hand) { hands.loaded(m.hand > 0); return; } if (m.ok) { this.up = true; if (hands.want) hands.load(); return; } this.busy = 0; if (m.fail) { if (++this.n0 > 5 && !this.on) this.fail(); return; } if (!gl || lost || !mode) return;
    const p = pan[m.key]; if (m.key === 'l') hands.got(m.hands || []); p.matched(m.m, m.w, m.h); if (!p.live1) { p.live1 = 1; p.snap = 1; } if (!this.on) { this.on = true; opt.note && opt.note('ready'); }
  }, n0: 0,
  ask(on) {
    const now = performance.now(); if (!this.up || this.bad || !on.length || (this.busy && now - this.busy < 3000) || now - this.at < [12, 20, 33, 50][quality]) return;
    // the small window needs fewer frames, unless the hand is being followed in it
    const i = this.i++, big = on.find(p => p.b.width > 150) || on[0], sm = on.find(p => p !== big), p = sm && i % (hands.want || sm.b.width > 150 ? 2 : 3) === 0 ? sm : big, v = p.video, hd = hands.on && p === pan.l, k = Math.min(1, (hd ? 480 : 256) / Math.max(v.videoWidth, v.videoHeight));
    const c = this.c || (this.c = document.createElement('canvas')), w = Math.round(v.videoWidth * k), h = Math.round(v.videoHeight * k); if (c.width !== w || c.height !== h) { c.width = w; c.height = h; } if (!p.take()) return; c.getContext('2d').drawImage(v, 0, 0, w, h); p.wind(); this.busy = this.at = now;
    createImageBitmap(c).then(b => this.w.postMessage({ key: p.key, bmp: b, hands: hd }, [b]), () => { this.busy = 0; });
  },
};

/* ---------------- a hand in front of my camera touches the partner (me, when I am alone) ----------------
   Pinch = take and pull; in the particle and stroking modes the open fingers simply sweep. The hand itself is shown over the partner, like in a mirror. */
const BONES = [[1, 2], [2, 3], [3, 4], [5, 6], [6, 7], [7, 8], [9, 10], [10, 11], [11, 12], [13, 14], [14, 15], [15, 16], [17, 18], [18, 19], [19, 20], [0, 1], [1, 5], [0, 5], [0, 9], [0, 17], [5, 9], [9, 13], [13, 17], [0, 13]];
const hands = {
  want: false, on: false, h: [null, null],
  set(v) { this.want = v; if (!v) { this.on = false; this.got([]); return; } if (this.ok) this.on = true; else if (seg.up) this.load(); },
  load() { if (this.asked) return; this.asked = 1; seg.w.postMessage({ load: 'hand' }); },
  loaded(ok) { this.ok = ok; this.on = ok && this.want; if (!ok) { this.asked = 0; this.want = false; } opt.hand && opt.hand(ok); },
  target() { return pan.r.r ? pan.r : pan.l.r ? pan.l : null; },
  // my camera frame -> the partner's panel (both fill it like a mirror) -> the partner's frame
  view(p) { const l = pan.l, cx = Math.min(1, p.asp / l.va), cy = Math.min(1, l.va / p.asp); return p === l ? l.crop : [l.mir ? -cx : cx, -cy]; },
  map(p, q) { const c = this.view(p); return [cl(.5 + (q[0] - .5) / c[0] * p.crop[0], 0, 1), cl(.5 + (q[1] - .5) / c[1] * p.crop[1], 0, 1)]; },
  got(list) {
    if (!pan.l.va) return; const a = pan.l.va, D = (p, i, j) => Math.hypot((p[i][0] - p[j][0]) * a, p[i][1] - p[j][1], (p[i][2] - p[j][2]) * a * .6), used = new Set(), now = performance.now();
    list = list.filter((p, i) => !list.slice(0, i).some(z => Math.hypot(z[9][0] - p[9][0], z[9][1] - p[9][1]) < .06));
    for (const p of list) {
      let b = -1, bd = 1e9; for (let i = 0; i < 2; i++) if (!used.has(i)) { const o = this.h[i], d = o ? Math.hypot(o.p[9][0] - p[9][0], o.p[9][1] - p[9][1]) : .6; if (d < bd) { bd = d; b = i; } } if (b < 0) continue; used.add(b);
      const o = this.h[b] || (this.h[b] = { pin: 0, pr: 1 }), sz = Math.max(D(p, 0, 9), D(p, 5, 17) * 1.25, D(p, 0, 5), .02); o.size = o.size ? lerp(o.size, sz, .4) : sz; o.pr = lerp(o.pr, D(p, 4, 8) / sz, .7); o.pin = o.pin ? o.pr < .46 : o.pr < .33; o.p = p; o.at = now;
    }
    for (let i = 0; i < 2; i++) if (this.h[i] && !used.has(i) && now - this.h[i].at > 260) { this.free(i); this.h[i] = null; }
    if (!list.length && !this.want) for (let i = 0; i < 2; i++) { this.free(i); this.h[i] = null; }
  },
  free(i) { const t = this.t && this.t[i]; if (!t) return; t.end('h' + i); this.t[i] = null; opt.send({ a: 'u', w: t.key, i: 990 + i }); },
  step() {
    if (!this.t) this.t = [null, null]; const p = this.target();
    for (let i = 0; i < 2; i++) {
      const o = this.h[i], sweep = dotty() || kd().slip; if (!o || !p || !(sweep || o.pin) || !this.on) { this.free(i); continue; }
      if (this.t[i] && this.t[i] !== p) this.free(i); if (o.sent === o.at && this.t[i]) continue; o.sent = o.at;
      const a = o.p[sweep ? 8 : 4], b = o.p[sweep ? (dotty() ? 12 : 8) : 8], q = this.map(p, [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]), fresh = !this.t[i]; this.t[i] = p; p.touch('h' + i, q, 2);
      opt.send({ a: fresh ? 'd' : 'm', w: p.key, i: 990 + i, x: r4(q[0]), y: r4(q[1]) });
    }
  },
  draw(p) {
    const l = pan.l; if (p === l || !this.on || !l.vt || !l.hasM) return; const c = this.view(p), [x, y, w, h] = p.r;
    for (const o of this.h) {
      if (!o) continue; const pts = new Float32Array(42); let x0 = 9, x1 = -9, y0 = 9, y1 = -9; for (let i = 0; i < 21; i++) { pts[i * 2] = o.p[i][0] * l.va; pts[i * 2 + 1] = o.p[i][1]; const X = .5 + (o.p[i][0] - .5) / c[0], Y = .5 + (o.p[i][1] - .5) / c[1]; x0 = Math.min(x0, X); x1 = Math.max(x1, X); y0 = Math.min(y0, Y); y1 = Math.max(y1, Y); }
      const e = o.size * .35, ex = e / l.va / Math.abs(c[0]), ey = e / Math.abs(c[1]), sx = x + Math.max(0, Math.floor((x0 - ex) * w)), sy = y + Math.max(0, Math.floor((y0 - ey) * h)), sw = Math.min(x + w, x + Math.ceil((x1 + ex) * w)) - sx, sh = Math.min(y + h, y + Math.ceil((y1 + ey) * h)) - sy; if (sw < 2 || sh < 2) continue;
      const g = P.hand; gl.useProgram(g.p); gl.viewport(x, y, w, h); gl.enable(gl.SCISSOR_TEST); gl.scissor(sx, sy, sw, sh); gl.disable(gl.DEPTH_TEST); gl.enable(gl.BLEND); gl.blendFuncSeparate(gl.ONE, gl.ONE_MINUS_SRC_ALPHA, gl.ZERO, gl.ONE);
      bind(g, 'VT', 0, l.vt); l.bindM(g, 1); gl.uniform2f(g.u.crop, c[0], c[1]); gl.uniform1f(g.u.va, l.va); gl.uniform1f(g.u.sz, o.size); gl.uniform2fv(g.u.pt, pts); gl.uniform2iv(g.u.bn, new Int32Array(BONES.flat())); gl.drawArrays(gl.TRIANGLES, 0, 3); gl.disable(gl.BLEND); gl.disable(gl.SCISSOR_TEST);
    }
  },
};

/* ---------------- fingers ---------------- */
const mine = new Map(); // pointerId -> { p: panel, x, y, far, at }
const r4 = x => Math.round(x * 1e4) / 1e4;
function clearTouches() { for (const [id, o] of mine) { o.p.end('m' + id); opt.send({ a: 'u', w: o.p.key, i: id }); } mine.clear(); }
function touches() {
  const hit = (x, y) => [pan.l, pan.r].sort((a, b) => (a.r ? a.r[2] * a.r[3] : 1e9) - (b.r ? b.r[2] * b.r[3] : 1e9)).find(p => p.r && x >= p.b.left && x <= p.b.right && y >= p.b.top && y <= p.b.bottom);
  let nid = 0, moved = false; const ids = new Map();
  cv.addEventListener('pointerdown', e => { if (e.button > 0 || mine.size > 3) return; const p = hit(e.clientX, e.clientY); moved = false; if (!p) return; try { cv.setPointerCapture(e.pointerId); } catch (x) {} const id = nid = (nid + 1) % 1000; ids.set(e.pointerId, id); const q = p.toFrame(e.clientX, e.clientY); mine.set(id, { p, x: e.clientX, y: e.clientY, at: performance.now() }); p.touch('m' + id, q, 1); opt.send({ a: 'd', w: p.key, i: id, x: r4(q[0]), y: r4(q[1]) }); });
  cv.addEventListener('pointermove', e => { const id = ids.get(e.pointerId), o = mine.get(id); if (!o || !o.p.r) return; if (Math.hypot(e.clientX - o.x, e.clientY - o.y) > 9) moved = true; const q = o.p.toFrame(e.clientX, e.clientY), n = performance.now(); o.p.touch('m' + id, q, 1); o.q = q; if (n - o.at > 32) { o.at = n; opt.send({ a: 'm', w: o.p.key, i: id, x: r4(q[0]), y: r4(q[1]) }); } });
  for (const t of ['pointerup', 'pointercancel', 'lostpointercapture']) cv.addEventListener(t, e => { const id = ids.get(e.pointerId), o = mine.get(id); ids.delete(e.pointerId); if (!o) return; mine.delete(id); o.p.end('m' + id); opt.send({ a: 'u', w: o.p.key, i: id }); });
  cv.addEventListener('click', e => { if (moved) e.stopPropagation(); moved = false; }); // a stroke is not a tap: it must not hide the buttons
  setInterval(() => { for (const [id, o] of mine) { if (performance.now() - o.at < 450) continue; o.at = performance.now(); const q = o.q || o.p.t.get('m' + id)?.g; if (q) opt.send({ a: 'm', w: o.p.key, i: id, x: r4(q[0]), y: r4(q[1]) }); } }, 500);
}
/* a touch from the other phone: the partner's "partner" is me */
function remote(m) {
  if (!mode) return; const p = m.w === 'r' ? pan.l : pan.r, id = 'p' + (m.i | 0); if (m.a === 'u') { p.end(id); return; }
  const x = +m.x, y = +m.y; if (!(x >= 0 && x <= 1 && y >= 0 && y <= 1)) return; p.touch(id, [x, y], 0);
}

/* ---------------- faces for the rubber mode ---------------- */
let looking = false;
async function look() {
  if (looking) return; looking = true;
  try { await opt.faceApi(); const o = new faceapi.TinyFaceDetectorOptions({ inputSize: 224, scoreThreshold: .3 }); let i = 0;
    while (mode && !dotty()) { const t0 = performance.now(), p = i++ % 2 ? pan.l : pan.r, v = p.video; if (p.r && !document.hidden && opt.active()) { try { const r = await faceapi.detectSingleFace(v, o).withFaceLandmarks(true); p.setFace(r ? r.landmarks.positions.map(q => [q.x, q.y]) : null); } catch (e) {} } await new Promise(r => setTimeout(r, Math.max(30, 130 - (performance.now() - t0)))); }
  } catch (e) {} looking = false;
}

return {
  init(o) { opt = o; },
  get mode() { return mode; },
  set(m) {
    if (m && !setup()) return false; if (m === mode) return true; if (mode) { clearTouches(); hands.free(0); hands.free(1); } mode = m; pan.r.t.clear(); pan.l.t.clear();
    for (const p of [pan.r, pan.l]) { p.snap = 1; p.lt = 0; p.dk = ''; if (p.D) p.dotsFree(); if (p.ux) { p.still(); if (m && !dotty()) p.stiff(); } }
    cancelAnimationFrame(raf); if (!m) { drawn = false; cv && cv.remove(); opt.live(false); return true; }
    if (!cv.isConnected) opt.stage().append(cv); last = 0; warm = acc = cnt = 0; raf = requestAnimationFrame(tick); seg.start(); if (!dotty()) look(); return true;
  },
  hands, clear() { pan.r.still(); pan.l.still(); }, get ready() { return seg.on || seg.bad; }, seg,
  remote, step, pan, get gl() { return gl; }, get quality() { return quality; }, stop() { cancelAnimationFrame(raf); },
};
})();
