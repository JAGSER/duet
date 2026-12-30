// Шейдеры новых миров: город, корабли, огоньки, лучи пульсара
import { NOISE, TRACK, WORLD, propVS } from './glsl.js';

// предметы с собственным движением: код правит ps (точка) до масштаба
export const propX = code => propVS.replace('varying float vS,vSd;', 'attribute vec4 aU;varying vec4 vU;varying float vH;varying float vS,vSd;' + NOISE)
  .replace('vec3 q=position*iC;', `vec3 ps=position,nn=normal;vU=aU;${code || ''}vec3 q=ps*iC;`).replace('normalize(normal/iC)', 'normalize(nn/iC)').replace('vL=normal;', 'vL=nn;vU.x*=iC.x;').replace('vS=s;vSd', 'vH=w.y-P.y;vS=s;vSd');

const HEAD = NOISE + WORLD + /* glsl */`
uniform float uEx;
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

// ---- скалы на поверхности планет ----
export const mesaFS = F(/* glsl */`
  float w=uWk[k],lod=smoothstep(1500.,250.,dist);vec3 p=vO*.045+vSd*17.;N=bump(N,p*vec3(1.,.55,1.),1.5*lod);N=bump(N,p*4.,.7*lod);float n=fbm(p,5),st=N4(vec3(vO.y*.085+n*1.6+vSd*9.,vSd*5.,2.)).x,st2=N4(vec3(vO.y*.5+n*3.,vSd*5.,7.)).x;vec3 al,x2=vec3(0);
  if(w<12.5){al=mix(vec3(.16,.052,.026),vec3(.54,.25,.125),st*.65+n*.35);al=mix(al,al*1.35+vec3(.03,.012,.006),smoothstep(.55,.75,st2)*.5);al=mix(al,vec3(.46,.22,.115),smoothstep(.55,.85,N.y)*.7);}
  else if(w<13.5)al=mix(vec3(.16),vec3(.36,.355,.35),n);
  else{al=mix(vec3(.30,.50,.66),vec3(.82,.92,1.),smoothstep(.35,.65,n+N.y*.2));x2=vec3(.03,.22,.42)*pow(ridge(p*1.3,5),3.)*1.4;}
  float ao=.45+.55*smoothstep(.30,.60,n);vec3 col=lit(k,al,N,ao)+x2;
  if(w<12.5&&uEx>0.){float g=1.-exp(-uEx*.62);vec3 L=normalize(uEv.xyz+vec3(0.,.10,0.));col+=al*vec3(1.,.36,.09)*max(dot(N,L),0.)*g*mix(9.,2.6,smoothstep(0.,6.,uEx));}
  if(w>13.5){vec3 R=reflect(D,N);col+=env(k,R,3.)*(.06+.6*pow(1.-max(dot(N,V),0.),4.));}
  col=mix(env(k,normalize(vec3(D.x,.015,D.z)),3.),col,smoothstep(-330.,-120.,vH)*exp(-dist*.00012));`);

// ---- плиты дороги ----
export const slabFS = F(/* glsl */`
  float kd=vU.z,n=fbm(vO*.35+vSd*20.,5),ag=exp(-max(uEx-vT0,0.)*.5);vec3 al=vec3(.05,.052,.058)*(.5+n);if(kd>.5)al=vec3(.12,.105,.095)*(.4+n);vec3 col=lit(k,al,N,1.)+env(k,reflect(D,N),kd<.5?2.:6.)*(kd<.5?.12:.02);
  if(kd<.5){col+=uA1[k]*smoothstep(.22,.05,abs(vO.x-iX*.32))*1.6;col*=1.-.7*smoothstep(.55,.8,ridge(vO*.3+vSd*9.,4));}
  if(kd>1.5)col+=uHc*(.25+n)*(.3+.9*ag);col+=uHc*.85*smoothstep(.70,.88,ridge(vO*.22+vSd*5.,5))*ag;`).replace('void main(){', 'uniform vec3 uHc;varying float vT0,iX;void main(){');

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

// ---- огненный хвост летящего обломка ----
export const ftrVS = TRACK + /* glsl */`
attribute vec4 iA,iB;attribute vec3 iC;attribute float iF;varying vec2 vU;varying vec3 vW;varying float vS,vK,vD;
void main(){float ft=uEx-iF;float s=relS(iA.x)+iB.x*ft;if(ft<0.||ft>7.||(iA.w>1.&&ft>1.7)||s<-140.||s>2470.||iC.x<=0.){gl_Position=vec4(2.,2.,2.,1.);return;}vec3 P;mat3 B;vec3 pr;frameAt(s,P,B,pr);
  float L=iC.y*min(1.,ft*1.4+.15);vec3 v=B*vec3(iB.y,iB.z,-iB.x);vec3 dir=normalize(v);vec3 c=P+B*vec3(iA.y+iB.y*ft,iA.z+iB.z*ft,0.);vec3 a=c+dir*iC.x*.8,b=c-dir*L;vec4 va=viewMatrix*vec4(a,1.),vb=viewMatrix*vec4(b,1.);if(vb.z>-2.){float q=clamp((-2.-va.z)/(vb.z-va.z),0.,1.);vb=mix(va,vb,q);}
  if(va.z>-2.){gl_Position=vec4(2.,2.,2.,1.);return;}
  float t=position.y+.5;vec4 p=mix(va,vb,t);vec2 d=vb.xy/-vb.z-va.xy/-va.z;float l=length(d);d=l>1e-4?d/l:vec2(0.,1.);vec2 n=vec2(-d.y,d.x);float w=max(iC.x*(1.05+1.1*t),-p.z*.0016);p.xy+=n*position.x*w;p.xy-=d*iC.x*1.0*(1.-t);gl_Position=projectionMatrix*p;vU=vec2(position.x,t);vW=mix(a,b,t);vS=s;vK=iA.w;vD=iC.z*smoothstep(40.,300.,-p.z);}`;
export const ftrFS = NOISE + WORLD + /* glsl */`varying vec2 vU;varying vec3 vW;varying float vS,vK,vD;uniform float uEx;void main(){vec3 D=normalize(vW-uCam);int k=vS>uPoS?1:0;if(k==1)discard;float n=fbm(vec3(vU.x*1.6,vU.y*7.-uEx*9.,vK*50.),3);float x=abs(vU.x)+(n-.5)*.7*vU.y;float a=smoothstep(1.,.0,x);a*=a;float e=a*exp(-vU.y*3.2)*(.5+1.2*n)*vD*smoothstep(0.,.03,vU.y)*smoothstep(1.,.55,vU.y);
  vec3 fc=uWk[k]>14.5?vec3(.08,1.,.55)*e+vec3(.45,.6,.6)*e*e:vec3(1.,.27,.05)*e+vec3(.6,.6,.25)*e*e;gl_FragColor=vec4(fc*smoothstep(2470.,1900.,vS),0.);}`;

// ---- лучи пульсара поверх сцены ----
export const fxFS = NOISE + WORLD + /* glsl */`
varying vec2 vP;uniform mat4 uIVP;uniform float uEx;
void main(){vec4 h=uIVP*vec4(vP,1.,1.);vec3 D=normalize(h.xyz/h.w-uCam);int k=(uPoS<1e8&&thr(D))?1:0;float w=uWk[k];vec3 S=uSun[k],c=vec3(0);
  if(w>7.5&&w<8.5){vec3 o=-S*2600.,x=normalize(cross(S,vec3(.25,1.,.1))),sp=normalize(x*.94+cross(x,S)*.34);float ca=dot(sp,-S)+.025,sa=sqrt(1.-ca*ca);vec3 e1=normalize(-S-sp*dot(sp,-S)),e2=cross(sp,e1);
    for(int j=0;j<2;j++){float t=uT*1.05+float(j)*3.14159;vec3 a=sp*ca*(j==0?1.:-1.)+(e1*cos(t)+e2*sin(t))*sa;float b=dot(a,D),d1=dot(a,o),d2=dot(D,o),den=max(1.-b*b,1e-4),m=(d1-b*d2)/den,l=max((b*d1-d2)/den,0.);m=max(dot(o+D*l,a),0.);l=max(dot(a*m-o,D),0.);float q=length(o+D*l-a*m),r=9.+m*.034;
      c+=vec3(.42,.68,1.5)*exp(-q*q/(r*r))*(.55+60./(m*.6+60.))*.55+vec3(.9,1.,1.2)*exp(-q*q/(r*r*.07))*.35;}
    float g=acos(clamp(dot(D,S),-1.,1.));c+=vec3(.7,.85,1.4)*.0011/(g*g+.0006)*(.8+.2*sin(uT*12.5));}
  // сверхновая: сорванный газ летит мимо
  if(w>10.5&&w<11.5&&uEx>.6&&uEx<9.){float a=acos(clamp(dot(D,S),-1.,1.));vec3 p=D-S*dot(D,S);float sl=max(length(p),1e-3);vec3 rd=p/sl;float x=uEx,en=smoothstep(.9,2.4,x)*exp(-max(x-3.,0.)*.55);float g=ridge(rd*5.+vec3(0.,0.,log(a+.04)*.9-x*1.5),5),g2=ridge(rd*17.+vec3(0.,0.,log(a+.04)*1.6-x*3.2),4);
    float e=(pow(g,4.)*.55+pow(g2,5.)*.8)*en*smoothstep(.10,.75,a);c+=vec3(1.,.30,.06)*e+vec3(.5,.5,.2)*e*e;}
  gl_FragColor=vec4(c,0.);}`;

// ---- удар о дорогу: вспышка, столб огня и пыли, искры ----
export const boomVS = TRACK + /* glsl */`
attribute vec4 iA;attribute vec3 iC;attribute float iF;varying vec2 vU;varying vec3 vW;varying float vS,vT,vK;
void main(){float t=uEx-iF,s=relS(iA.x);if(t<0.||t>3.2||s<-30.||s>2470.||iC.x<=0.){gl_Position=vec4(2.,2.,2.,1.);return;}vec3 P;mat3 B;vec3 pr;frameAt(s,P,B,pr);float z=iC.x*(1.6+2.4*(1.-exp(-t*3.)));vec3 c=P+B*vec3(iA.y,iA.z+z*.55,0.);vec4 v=viewMatrix*vec4(c,1.);vec3 u=normalize(mat3(viewMatrix)*B[1]);u.z=0.;u=normalize(u);vec3 r=vec3(u.y,-u.x,0.);v.xyz+=(r*position.x+u*position.y)*z;gl_Position=projectionMatrix*v;vU=position.xy;vW=c;vS=s;vT=t;vK=iA.w;}`;
export const boomFS = NOISE + WORLD + /* glsl */`varying vec2 vU;varying vec3 vW;varying float vS,vT,vK;void main(){vec3 D=normalize(vW-uCam);int k=vS>uPoS?1:0;if(k==1&&!thr(D))discard;vec2 q=vU+vec2(0.,.55);float r=length(q);float an=atan(q.x,q.y);if(q.y<-.05||r>1.5)discard;
  float n=fbm(vec3(q*2.6-vec2(0.,vT*.7),vK*30.+vT*.25),3);float ray=pow(1.-abs(N4(vec3(sin(an)*4.,cos(an)*4.,vK*20.)).x*2.-1.),3.);float R=(1.-exp(-vT*4.))*(.55+.85*ray*cos(an*.8));float body=smoothstep(R+.06,R*.45,r+(n-.5)*.55)*smoothstep(-.05,.05,q.y);float cool=smoothstep(.0,.9,vT);
  float e=body*(1.-cool)*(1.2+2.*n)+exp(-r*r*9.)*exp(-vT*9.)*9.+pow(ray,3.)*exp(-pow((r-R*1.05)/.12,2.))*exp(-vT*2.6)*1.5;float a=body*cool*smoothstep(2.0,.5,vT)*.42*smoothstep(.34,.66,n+.12);vec3 dc=(env(k,vec3(0.,1.,0.),6.5)*uAmb[k]+uSunC[k]*.35)*vec3(.34,.20,.14)*(.35+n)+vec3(1.4,.35,.05)*exp(-vT*2.2)*n;bool ic=uWk[k]>14.5;if(ic)dc=vec3(.12,.34,.29)*(.4+n)+vec3(.05,.9,.5)*exp(-vT*2.2)*n;gl_FragColor=vec4(dc*a+(ic?vec3(.05,.55,.31)*e+vec3(.40,.60,.52)*e*e*.35:vec3(1.,.24,.035)*e+vec3(.6,.46,.12)*e*e*.6),a);}`;

// ---- ядро кометы: гигантские глыбы, которые расходятся, внутри свет ----
export const nucVS = /* glsl */`
attribute vec4 iA,iB;uniform vec3 uNp;uniform mat3 uNm;uniform vec2 uNo;varying vec3 vW,vN,vO;varying float vK;
mat3 rot(vec3 a,float t){float c=cos(t),s=sin(t);vec3 k=a*(1.-c);return mat3(k.x*a.x+c,k.x*a.y+a.z*s,k.x*a.z-a.y*s,k.y*a.x-a.z*s,k.y*a.y+c,k.y*a.z+a.x*s,k.z*a.x+a.y*s,k.z*a.y-a.x*s,k.z*a.z+c);}
void main(){float h=iB.w;mat3 M=rot(normalize(vec3(sin(h*40.),cos(h*71.),sin(h*93.)+.2)),h*6.28+uNo.x*(h-.5)*.55);vec3 q=M*(position*iA.w);vec3 c=iA.xyz+iB.xyz*uNo.x+q;vW=uNp+uNm*c;vN=uNm*(M*normal);vO=position*iA.w+h*900.;vK=h;gl_Position=projectionMatrix*viewMatrix*vec4(vW,1.);}`;
export const nucFS = NOISE + WORLD + /* glsl */`
varying vec3 vW,vN,vO;varying float vK;uniform vec3 uNp;uniform vec2 uNo;
void main(){vec3 V0=uCam-vW;float dist=length(V0);vec3 V=V0/dist,D=-V;if(uPoS<1e8&&thr(D)&&dist>uPoS)discard;vec3 p=vO*.0085;vec4 a=N4(p),b=N4(p*3.3+3.),c=N4(p*11.),e4=N4(p*37.);float nr=smoothstep(1700.,250.,dist),nq=smoothstep(520.,60.,dist);
  vec3 N=normalize(normalize(vN)+(a.yzw-.5)*.7+(b.yzw-.5)*.85+(c.yzw-.5)*.85*nr+(e4.yzw-.5)*.6*nq);float n=a.x*.42+b.x*.28+c.x*.18+e4.x*.12;
  vec3 al=mix(vec3(.040,.046,.050),vec3(.20,.225,.23),smoothstep(.32,.68,n));al=mix(al,vec3(.50,.66,.68),smoothstep(.60,.72,b.x*.36+c.x*.22+e4.x*.12+a.x*.15+N.y*.28)*.55);
  vec3 lc=uNp-vW;float ld=length(lc);vec3 L=lc/ld;float in2=dot(normalize(vN),L);float g=max(dot(N,L),0.)*smoothstep(-.25,.45,in2);float pw=uNo.y;
  vec3 col=al*(env(0,N,6.5)*uAmb[0]*(.35+.9*n)+max(dot(N,uSun[0]),0.)*uSunC[0]*.95);
  col+=al*vec3(.10,1.,.56)*g*pw*6.*(ld/(ld+420.))/(1.+ld*ld/250000.);
  float m=a.x*.50+b.x*.30+c.x*.14+e4.x*.06;float cr=pow(1.-min(abs(m-.5)*9.,1.),5.)*smoothstep(.45,.62,a.y)+pow(1.-min(abs(m-.5)*3.2,1.),5.)*.10;col+=vec3(.10,1.9,1.)*cr*smoothstep(-.2,.75,in2)*(.05+pw)*1.5;
  col+=vec3(.05,.55,.33)*pow(1.-max(dot(N,V),0.),3.)*(.12+.5*pw);
  float hz=1.-exp(-dist*.00011);col=mix(col,env(0,D,2.5),hz*.80);gl_FragColor=vec4(col,1.);}`;
// свет из трещин: струи газа из середины
export const jetVS = /* glsl */`
attribute vec4 iA;uniform vec3 uNp;uniform mat3 uNm;uniform vec2 uNo;varying vec2 vU;varying vec3 vW;varying float vK,vF;
void main(){vec3 dr=normalize(iA.xyz);float L=iA.w*(.35+.65*uNo.x);vec3 a=uNp,b=uNp+uNm*dr*L;vec4 va=viewMatrix*vec4(a,1.),vb=viewMatrix*vec4(b,1.);vF=smoothstep(120.,1100.,-va.z);if(va.z>-60.){gl_Position=vec4(2.,2.,2.,1.);return;}if(vb.z>-20.)vb=mix(va,vb,(-20.-va.z)/(vb.z-va.z));float t=position.y+.5;vec4 p=mix(va,vb,t);vec2 dd=vb.xy/-vb.z-va.xy/-va.z;float l=length(dd);dd=l>1e-4?dd/l:vec2(0.,1.);p.xy+=vec2(-dd.y,dd.x)*position.x*(26.+t*L*.30);gl_Position=projectionMatrix*p;vU=vec2(position.x,t);vW=mix(a,b,t);vK=fract(iA.w*.137);}`;
export const jetFS = NOISE + WORLD + /* glsl */`varying vec2 vU;varying vec3 vW;varying float vK,vF;uniform vec2 uNo;void main(){vec3 D=normalize(vW-uCam);if(uPoS<1e8&&thr(D))discard;float n=N4(vec3(vU.x*1.7,vU.y*3.4-uT*.9,vK*40.)).x*.62+N4(vec3(vU.x*4.4,vU.y*8.-uT*1.9,vK*70.)).x*.38;float x=abs(vU.x)+(n-.5)*.9*smoothstep(0.,.5,vU.y);float e=smoothstep(1.,.0,x);e*=e*(.25+1.5*n*n)*pow(max(1.-vU.y,0.),1.5)*uNo.y*vF;gl_FragColor=vec4(vec3(.06,.80,.43)*e*.85+vec3(.4,.6,.5)*e*e*1.6*exp(-vU.y*6.),0.);}`;
