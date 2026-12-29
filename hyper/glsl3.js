// Шейдеры новых миров: город, корабли, огоньки, лучи пульсара
import { NOISE, TRACK, WORLD, propVS } from './glsl.js';

// предметы с собственным движением: код правит ps (точка) до масштаба
export const propX = code => propVS.replace('varying float vS,vSd;', 'attribute vec4 aU;varying vec4 vU;varying float vH;varying float vS,vSd;' + NOISE)
  .replace('vec3 q=position*iC;', `vec3 ps=position,nn=normal;vU=aU;${code || ''}vec3 q=ps*iC;`).replace('normalize(normal/iC)', 'normalize(nn/iC)').replace('vL=normal;', 'vL=nn;vU.x*=iC.x;').replace('vS=s;vSd', 'vH=w.y-P.y;vS=s;vSd');

const HEAD = NOISE + WORLD + /* glsl */`
varying vec3 vW,vN,vO,vF,vL;varying float vS,vSd,vH;varying vec4 vU;
#define PRE vec3 V0=uCam-vW;float dist=length(V0);vec3 V=V0/dist,D=-V;int k=vS>uPoS?1:0;if(k==1&&!thr(D))discard;vec3 N=normalize(vN);if(dot(N,V)<0.)N=-N;
// низ растворяется в дымке мира
vec3 mist(int k,vec3 c,vec3 D,float lo,float hi){return mix(env(k,D,3.),c,smoothstep(lo,hi,vH));}
vec3 lit(int k,vec3 al,vec3 N,float ao){return al*(env(k,N,6.5)*uAmb[k]*ao+max(dot(N,uSun[k]),0.)*uSunC[k]*smoothstep(-.05,.15,dot(N,uSun[k])));}
vec3 bump(vec3 N,vec3 p,float a){float h=fbm(p,4);return normalize(N-a*(vec3(fbm(p+vec3(.12,0,0),4),fbm(p+vec3(0,.12,0),4),fbm(p+vec3(0,0,.12),4))-h));}
`;
const F = body => HEAD + `void main(){PRE\n` + body + `\ngl_FragColor=vec4(haze(k,col,D,dist,vS),1.);}`;

// ---- город: спокойное стекло, этажи горят группами ----
export const towerFS = F(/* glsl */`
  float kd=vU.z;vec3 col;float pale=step(.80,fract(vSd*3.7));
  if(kd>.5&&kd<1.5){col=lit(k,vec3(.030,.036,.048),N,1.2);vec2 g=vO.xz/9.;vec2 f=abs(fract(g)-.5);col*=1.-.4*step(.44,max(f.x,f.y));}
  else if(kd>1.5&&kd<2.5){col=lit(k,vec3(.08,.09,.11),N,1.)+env(k,reflect(D,N),3.)*.25;col+=vec3(3.,.25,.12)*smoothstep(.494,.5,vU.y)*(.6+.4*sin(uT*2.+vSd*40.));}
  else if(kd>2.5&&kd<3.5){col=mix(vec3(1.,.70,.40),uA1[k],step(.7,fract(vSd*9.)))*1.3;}
  else if(kd>3.5){float f=pow(1.-max(dot(N,V),0.),4.);vec2 q=vO.xz/5.;vec2 g=abs(fract(q)-.5);col=env(k,reflect(D,N),1.2)*(.30+.7*f)+vec3(1.,.62,.32)*(.12+.20*N4(vec3(floor(q)*.3,1.)).x)*(1.-.6*step(.45,max(g.x,g.y)));}
  else{
    vec2 uv=vec2(vU.x+vSd*90.,vO.y+vSd*60.);vec2 c=vec2(3.,4.2),g=uv/c,fw=fwidth(g);float fl=max(fw.x,fw.y);vec2 id=floor(g),f=g-id;
    float far=smoothstep(.22,.7,fw.y),farx=smoothstep(.22,.7,fw.x);
    float mul=smoothstep(.0,.05,f.x)*smoothstep(1.,.95,f.x),slab=smoothstep(.0,.08,f.y)*smoothstep(1.,.80,f.y);float win=mix(mul,.94,farx)*mix(slab,.80,far);
    vec2 pid=floor(g/vec2(2.,1.));vec3 jit=(vec3(h21(pid),h21(pid+7.3),h21(pid+3.1))-.5)*.022*(1.-smoothstep(.12,.5,fl));vec3 Nj=normalize(N+jit);
    vec3 R=reflect(D,Nj);float nv=max(dot(Nj,V),0.),Fr=.24+.76*pow(1.-nv,4.);vec3 gt=mix(vec3(.62,.82,1.),vec3(.95,.86,.76),step(.6,fract(vSd*7.)));
    col=lit(k,mix(mix(vec3(.028,.034,.045),vec3(.20,.19,.18),pale),vec3(.006,.012,.020),win),N,1.);col+=env(k,R,.4+fl*2.)*gt*Fr*mix(.25,1.,win)+sunSpec(k,Nj,V,.09,vec3(.12))*win*.5;
    // свет: мало, целыми этажами, тёплый
    float grp=floor(id.y/2.),run=N4(vec3(id.x*.10+vSd*31.,grp*.51+vSd*11.,1.)).x,oc=h21(vec2(grp,floor(vSd*77.))),blk=N4(vec3(grp*.09,vSd*50.,3.)).x;
    float lt=step(.80-.35*smoothstep(.5,.8,blk),oc)*(.35+.65*smoothstep(.25,.6,run));lt=mix(lt,max(lt,step(.955,h21(id+vSd))*.8),1.-smoothstep(.2,.6,fl));
    vec3 wc=mix(vec3(1.,.47,.15),vec3(1.,.68,.38),h21(vec2(grp,3.)));col+=wc*lt*win*(.3+.7*nv)*.72;
    float e=abs(fract(vU.x/24.+vSd)-.5)*24.;col+=mix(uA1[k],vec3(1.,.70,.40),step(.45,fract(vSd*9.)))*step(.80,fract(vSd*5.))*exp(-pow(e/(.30+dist*.0010),2.))*2.;
  }
  col=mist(k,col,D,-150.,20.);`);

// ---- корабли ----
export const hullFS = F(/* glsl */`
  float kd=vU.z;vec3 n=abs(vL);vec2 uv=vU.xy+vU.w*37.;vec2 g=uv/vec2(6.5,4.);vec2 id=floor(g),f=g-id;float fw=max(fwidth(uv.x),fwidth(uv.y)),ff=clamp(1.-fw*.5,0.,1.);
  float h=h21(id+floor(vU.w*50.)),h2=h21(floor(uv/vec2(2.2,1.3)+h*5.));float seam=(1.-smoothstep(.02,.06+fw*.1,min(min(f.x,1.-f.x)*1.6,min(f.y,1.-f.y))))*ff;
  float ru=fbm(vO*.045+vSd*9.,5),sc=smoothstep(.50,.66,fbm(vO*.022+3.,4));
  vec3 al=mix(vec3(.20,.205,.215),vec3(.38,.38,.37),mix(.5,h*.6+h2*.4,ff));al=mix(al,vec3(.26,.115,.05),smoothstep(.50,.68,ru)*.75);al*=1.-.75*sc;al*=1.-.6*seam;if(kd>.5&&kd<1.5)al*=.55;
  float ro=.45;vec3 R=reflect(D,N);vec3 col=lit(k,al,N,1.1)+env(k,R,5.)*al*(.6+2.*pow(1.-max(dot(N,V),0.),4.))+sunSpec(k,N,V,ro,vec3(.25))*.3;
  if(kd>2.5&&kd<3.5)col=vec3(1.,.66,.32)*(step(.45,h21(vec2(floor(vU.y/1.4+vU.x/1.4),vU.w*9.)))*1.6+.1)*step(.35,fract(vU.w*7.));
  if(kd>3.5)col=vec3(.05)+vec3(1.4,.35,.06)*.35*(.5+ru);
  float wl=step(.988,h2)*step(.6,h)*ff*step(kd,.5);col+=vec3(1.,.74,.42)*wl*1.1;`);

// ---- огоньки: звёзды, светлячки, искры, пузыри ----
export const glowVS = TRACK + /* glsl */`
attribute vec4 iA,iB;attribute vec3 iC;attribute float iF;uniform float uTm;varying vec2 vU;varying vec3 vW,vC;varying float vS,vK;
void main(){float s=relS(iA.x);if(s<-20.||s>2300.||iC.x<=0.){gl_Position=vec4(2.,2.,2.,1.);return;}vec3 P;mat3 B;vec3 pr;frameAt(s,P,B,pr);float K=iB.w;vec3 c=P+B*vec3(iA.y,iA.z,0.);
  float t=uTm+iA.w*50.,tw=1.;if(K>.5&&K<1.5){c+=vec3(sin(t*.7),sin(t*.9+2.),cos(t*.6))*2.4;tw=.35+.65*pow(.5+.5*sin(t*1.9),2.);}if(K>1.5&&K<2.5)tw=.6+.4*sin(t*13.);
  vec4 v=viewMatrix*vec4(c,1.);float sz=max(iC.x,-v.z*iC.y);v.xy+=position.xy*sz;gl_Position=projectionMatrix*v;vU=position.xy;vW=c;vS=s;vK=K;vC=iB.rgb*tw*min(1.,iC.x/sz*iC.x/sz+.12)*smoothstep(6.,30.,-v.z);}`;
export const glowFS = WORLD + /* glsl */`varying vec2 vU;varying vec3 vW,vC;varying float vS,vK;void main(){vec3 D=normalize(vW-uCam);int k=vS>uPoS?1:0;if(k==1&&!thr(D))discard;float r=length(vU);if(r>1.)discard;float e=1.-r;vec3 c;
  if(vK<.5){float co=exp(-r*r*140.),ha=exp(-r*7.)*.42,sp=exp(-abs(vU.x)*50.)*exp(-abs(vU.y)*5.)+exp(-abs(vU.y)*50.)*exp(-abs(vU.x)*5.);c=vec3(1.)*co*5.+vC*(ha+sp*.35+co*3.);}
  else c=vC*(exp(-r*r*26.)*1.6+exp(-r*5.)*.35);gl_FragColor=vec4(c*e*smoothstep(2300.,1700.,vS),0.);}`;

// ---- лучи пульсара поверх сцены ----
export const fxFS = NOISE + WORLD + /* glsl */`
varying vec2 vP;uniform mat4 uIVP;
void main(){vec4 h=uIVP*vec4(vP,1.,1.);vec3 D=normalize(h.xyz/h.w-uCam);int k=(uPoS<1e8&&thr(D))?1:0;float w=uWk[k];vec3 S=uSun[k],c=vec3(0);
  if(w>7.5&&w<8.5){vec3 o=-S*2600.,x=normalize(cross(S,vec3(.25,1.,.1))),sp=normalize(x*.94+cross(x,S)*.34);float ca=dot(sp,-S)+.025,sa=sqrt(1.-ca*ca);vec3 e1=normalize(-S-sp*dot(sp,-S)),e2=cross(sp,e1);
    for(int j=0;j<2;j++){float t=uT*1.05+float(j)*3.14159;vec3 a=sp*ca*(j==0?1.:-1.)+(e1*cos(t)+e2*sin(t))*sa;float b=dot(a,D),d1=dot(a,o),d2=dot(D,o),den=max(1.-b*b,1e-4),m=(d1-b*d2)/den,l=max((b*d1-d2)/den,0.);m=max(dot(o+D*l,a),0.);l=max(dot(a*m-o,D),0.);float q=length(o+D*l-a*m),r=9.+m*.034;
      c+=vec3(.42,.68,1.5)*exp(-q*q/(r*r))*(.55+60./(m*.6+60.))*.55+vec3(.9,1.,1.2)*exp(-q*q/(r*r*.07))*.35;}
    float g=acos(clamp(dot(D,S),-1.,1.));c+=vec3(.7,.85,1.4)*.0011/(g*g+.0006)*(.8+.2*sin(uT*12.5));}
  gl_FragColor=vec4(c,0.);}`;
