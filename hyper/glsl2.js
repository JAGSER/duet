import { NOISE, TRACK, WORLD } from './glsl.js';
// ---------- машины ----------
const CARX = /* glsl */`
attribute vec4 iK,iL; // s,theta,высота,рыскание | крен,тангаж,ускорение,цвет
vec3 cP;mat3 cB,cM,cT;vec3 cPr;
void carFrame(){frameAt(iK.x,cP,cB,cPr);float c=cos(iK.y*gKf),s=sin(iK.y*gKf);mat3 L=mat3(c,s,0.,-s,c,0.,0.,0.,1.);cT=cB*L;
  float a=iK.w,b=iL.y,g=iL.x;mat3 Y=mat3(cos(a),0.,-sin(a),0.,1.,0.,sin(a),0.,cos(a)),X=mat3(1.,0.,0.,0.,cos(b),sin(b),0.,-sin(b),cos(b)),Z=mat3(cos(g),sin(g),0.,-sin(g),cos(g),0.,0.,0.,1.);
  cM=cT*Y*X*Z;cP+=cB*surfL(iK.y,iK.z,cPr.x);}
`;
// превращение на нитро: m 0..1. Части: 1 кили, 2 крыло, 3 сопла, 4 выдвижные лезвия
const MORPH = /* glsl */`
attribute float aM;
void rz(inout vec3 p,inout vec3 n,vec2 c,float a){float s=sin(a),k=cos(a);mat2 r=mat2(k,s,-s,k);p.xy=c+r*(p.xy-c);n.xy=r*n.xy;}
void morph(inout vec3 p,inout vec3 n,float m){int id=int(aM+.5);if(id==0)return;float sx=p.x<0.?-1.:1.;p.x*=sx;n.x*=sx;
#if MDL==0
  if(id==1){rz(p,n,vec2(.90,.74),-.95*m);p+=vec3(.05,-.02,-.12)*m;}
  if(id==2)p+=vec3(0.,.13,-.30)*m;
  if(id==3){vec2 c=vec2(.78,.49);p.xy=c+(p.xy-c)*(1.+.20*m);p.z-=.26*m;}
  if(id==4){p.x+=.74*m;p.y+=.05*m;}
#elif MDL==1
  if(id==1){rz(p,n,vec2(1.235,.40),-1.15*m);p.z-=.10*m;}
  if(id==3){p.y=.46+(p.y-.46)*(1.+.42*m);p.x*=1.+.06*m;p.z-=.16*m;}
  if(id==4){p.y+=.60*m;p.x+=.06*m;}
#else
  if(id==2)p+=vec3(0.,.16,-.24)*m;
  if(id==3){vec2 c=vec2(.185,.46);p.xy=c+(p.xy-c)*(1.+.22*m);p.x+=.05*m;p.z-=.22*m;}
  if(id==4){p.x+=.80*m;}
#endif
  p.x*=sx;n.x*=sx;}
float mech(float w){return clamp(fract(w+.001)/.45,0.,1.15);}
`;
export const carVS = TRACK + CARX + MORPH + /* glsl */`
attribute vec4 aC,aQ;attribute vec3 iP;uniform float uSpin;uniform vec3 uAc[8];varying vec3 vAc;
varying vec3 vW,vN,vO,vUp,vF,vX,vY;varying vec4 vC,vQ;varying vec3 vPt;varying vec4 vE;varying vec3 vPrm;varying vec2 vSe;
void main(){carFrame();vec3 q=position,n=normal;float mm=mech(iL.w);morph(q,n,mm);
#if MDL==2
  q.y+=.20*mm;
#endif

#ifdef WHEEL
  attribute_dummy
#endif
  vec3 l=vec3(-q.x,q.y,-q.z),m=vec3(-n.x,n.y,-n.z);
  vW=cP+cM*l;vN=cM*m;vO=q;vUp=cT[1];vX=cB[0];vY=cB[1];vF=-cB[2];vC=vec4(aC.rgb*aC.rgb,aC.a);vQ=aQ;vPt=iP;vAc=uAc[int(iL.w+.5)];vE=vec4(iL.z,iK.x,iK.y,iK.z);vPrm=cPr;vSe=vec2(iL.w,0.);
  gl_Position=projectionMatrix*viewMatrix*vec4(vW,1.);}`.replace(/#ifdef WHEEL[\s\S]*?#endif/, '');
export const wheelVS = carVS.replace('attribute vec3 iP;', 'attribute vec3 iP;attribute vec4 iWh;').replace('vec3 q=position,n=normal;float mm=mech(iL.w);morph(q,n,mm);\n#if MDL==2\n  q.y+=.20*mm;\n#endif\n',
  `vec3 q=position,n=normal;float mm=mech(iL.w);if(iWh.x<0.){q.x=-q.x;q.z=-q.z;n.x=-n.x;n.z=-n.z;}float ca=cos(uSpin),sa=sin(uSpin);q.yz=mat2(ca,sa,-sa,ca)*q.yz;n.yz=mat2(ca,sa,-sa,ca)*n.yz;q=q*iWh.w;{float a=-1.36*mm*sign(iWh.x),s=sin(a),k=cos(a);mat2 r=mat2(k,s,-s,k);q.xy=r*q.xy;n.xy=r*n.xy;}q+=iWh.xyz+vec3(.20*sign(iWh.x),.10,0.)*mm;`);
export const carFS = NOISE + TRACK + WORLD + /* glsl */`
varying vec3 vW,vN,vO,vUp,vF,vX,vY;varying vec4 vC,vQ;varying vec3 vPt;varying vec4 vE;varying vec3 vPrm;varying vec2 vSe;
uniform vec3 uGl[8];uniform float uFill;varying vec3 vAc;uniform vec4 uPl[8],uS1[4],uS2[4];
void main(){vec3 V0=uCam-vW;float dist=length(V0);vec3 V=V0/dist,D=-V;int k=vE.y>uPoS?1:0;
  vec3 N=normalize(vN);if(dot(N,V)<0.&&!gl_FrontFacing)N=-N;vec3 up=normalize(vUp);
  int kd=int(vQ.w*8.+.5);float paint=vQ.z;vec3 base=mix(vC.rgb,vPt,paint);float me=vQ.x,ro=vQ.y;if(kd==7){base=vAc;kd=1;}
  if(paint>.5){float px=fwidth(vO.x)+fwidth(vO.y)+fwidth(vO.z);for(int i=0;i<4;i++){vec4 p=uS1[i],q=uS2[i];if(q.x<=0.)break;float d=abs(abs(vO.x)*p.x+vO.y*p.y+vO.z*p.z-p.w)-q.x;float m=smoothstep(px*.7,-px*.7,d)*step(q.y,vO.z)*step(vO.z,q.z)*smoothstep(q.w-px,q.w+px,vO.y);base=mix(base,vAc,m);paint*=1.-m;me=mix(me,.4,m);}}vec3 acc=uGl[int(vSe.x+.5)];
  float near=smoothstep(16.,5.,dist);
  vec3 Nf=N;if(paint>.5){vec3 h=N4(vO*420.).xyz-.5;Nf=normalize(N+h*.11*near);}
  float nv=max(dot(N,V),.001);
  vec2 p2=surfL(vE.z,vE.w+.6,vPrm.x).xy;float sa=vE.y+uSm+vO.z;
  float gy=clamp(vO.y*1.1,0.,1.);float ao=vC.a*vC.a*mix(.4,1.,smoothstep(-.9,.35,dot(N,up)));
  if(kd==1){float px=fwidth(vO.x)+fwidth(vO.y)+fwidth(vO.z);float g=0.;for(int i=0;i<8;i++){vec4 p=uPl[i];if(p.w>90.)break;float d=abs(abs(vO.x)*p.x+vO.y*p.y+vO.z*p.z-p.w);g=max(g,1.-smoothstep(.0035,.0035+px*.9,d));}g*=smoothstep(.03,.006,px);base*=1.-.9*g;me*=1.-g;ao*=1.-.7*g;}
  // диффузный свет
  vec3 irr=env(k,N,7.)*uAmb[k]*1.3+(.12+uFill*.4)*max(0.,dot(N,normalize(up+V)))+uA1[k]*.07+uA2[k]*vPrm.z*.10;irr+=acc*.35*smoothstep(.2,-.8,dot(N,up))*(1.-gy);
  vec3 sun=uSunC[k]*max(dot(N,uSun[k]),0.);
  vec3 col=base*(1.-me)*(irr*ao+sun);
  // металлик под лаком
  vec3 R=reflect(D,Nf);vec3 dl=vec3(dot(R,vX),dot(R,vY),dot(R,vF));
  float gr=smoothstep(.12,-.25,dot(R,up)); // отражение дороги вместо неба
  vec3 road=vec3(.012)+uA1[k]*.05+acc*.12*exp(-3.*gy);
  vec3 F0=mix(vec3(.04),base,me);vec3 F=F0+(max(vec3(1.-ro),F0)-F0)*pow(1.-nv,5.);
  vec3 sbx=normalize(up*.8+V*1.);vec3 sbc=mix(vec3(.8),uSunC[k]*.3+uA1[k]*.2,.5);
  vec3 e1=mix(env(k,R,ro*9.),road,gr)+sbc*(.75+uFill*1.1)*smoothstep(.45,.95,dot(R,sbx))+lights(k,p2,sa,dl,ro,vPrm)*(1.-gr)*.8;
  col+=e1*F*mix(ao,1.,.3)+sunSpec(k,Nf,V,ro,F0);
  // прозрачный лак
  if(kd==1||kd==2){vec3 R2=reflect(D,N);vec3 d2=vec3(dot(R2,vX),dot(R2,vY),dot(R2,vF));float g2=smoothstep(.05,-.12,dot(R2,up));
    float Fc=(kd==2?.06:.045)+.955*pow(1.-nv,5.);
    vec3 e2=mix(env(k,R2,.6),road,g2)+sbc*1.6*smoothstep(.80,.84,dot(R2,sbx))*smoothstep(.0,.35,abs(dot(R2,vX))+.12)+lights(k,p2,sa,d2,.03,vPrm)*(1.-g2)*1.5;
    col=col*(1.-Fc)+e2*Fc*mix(ao,1.,.3)+sunSpec(k,N,V,.06,vec3(.04))*.7;}
  if(!gl_FrontFacing)col*=.04;
  float bo=vE.x;
  if(kd==3)col+=vec3(3.6,.10,.05)*(1.1+bo);
  if(kd==4)col+=vec3(2.6,3.,3.6);
  float mch=clamp(fract(vSe.x+.001)/.45,0.,1.);if(kd==5)col+=mix(acc*(3.+2.5*bo),acc*5.+vec3(1.,1.4,1.9),mch);
  if(kd==6)col+=(vec3(3.6,4.4,5.6)+acc*1.6)*(.7+1.6*bo);
  gl_FragColor=vec4(haze(k,col,D,dist,vE.y),1.);}`;

export const flameVS = TRACK + CARX + /* glsl */`
attribute vec4 iN;uniform float uTm;varying float vT,vB,vCi;varying vec3 vN,vW;varying float vSs;
void main(){carFrame();float bo=iL.z;float mk=clamp(fract(iL.w+.001)/.45,0.,1.15);float len=(1.1+3.6*bo+3.4*mk)*(1.+.12*sin(uTm*71.+iL.w*9.+position.x*4.));
  float t=position.z;float rad=(.92+.25*bo+.25*mk)*mix(1.,.18,pow(t,.7))*(1.+.7*sin(3.14*min(t*3.,1.))*.35);
  vec3 q=vec3(sign(position.x)*iN.x+normal.x*rad*abs(iN.w),iN.y+normal.y*rad*(iN.w<0.?-iN.w*.42:iN.w),iN.z-.22*mk-t*len);
  vec3 l=vec3(-q.x,q.y,-q.z);vW=cP+cM*l;vN=cM*vec3(-normal.x,normal.y,0.);vT=t;vB=bo;vCi=iL.w;vSs=iK.x;gl_Position=projectionMatrix*viewMatrix*vec4(vW,1.);}`;
export const flameFS = /* glsl */`uniform vec3 uCam,uGl[8];varying float vT,vB,vCi;varying vec3 vN,vW;varying float vSs;
void main(){vec3 V=normalize(uCam-vW);float f=pow(abs(dot(normalize(vN),V)),2.2);float a=f*pow(1.-vT,1.6);
  float d=.8+.5*sin(vT*34.*(1.-.3*vB))*vB;vec3 c=mix(uGl[int(vCi+.5)]*.8+vec3(.02,.06,.16),vec3(.75,.95,1.3),pow(1.-vT,4.)*(.25+.65*vB));gl_FragColor=vec4(c*a*d*(.9+4.6*vB)*smoothstep(900.,300.,vSs),0.);}`;

export const trailVS = TRACK + CARX + /* glsl */`
attribute vec3 iD;varying float vT,vX1,vCi,vB;varying float vSs;
void main(){float L=(26.+60.*iL.z);float t=position.y;float s=iK.x-2.1-t*L;vec3 P;mat3 B;vec3 pr;frameAt(s,P,B,pr);
  float x=position.x;float side=sign(position.z);float th=iK.y-iD.x*(t*L)*exp(-t*1.2)+(side*iD.y+x*.05*(1.+t))/pr.x;
  vec3 w=P+B*surfL(th,iK.z+iD.z,pr.x);vT=t;vX1=x;vCi=iL.w;vB=iL.z;vSs=s;gl_Position=projectionMatrix*viewMatrix*vec4(w,1.);}`;
export const trailFS = /* glsl */`uniform vec3 uGl[8];varying float vT,vX1,vCi,vB;varying float vSs;
void main(){float a=(1.-vX1*vX1)*pow(1.-vT,2.)*smoothstep(0.,.02,vT);gl_FragColor=vec4(mix(uGl[int(vCi+.5)],vec3(1.,.12,.05),.35)*a*(1.1+2.*vB)*smoothstep(1100.,500.,vSs),0.);}`;

export const sparkVS = TRACK + /* glsl */`
attribute vec4 iA;attribute vec4 iB;uniform float uAsp;varying float vI;varying vec2 vU; // s,x,y,жизнь | vs,vx,vy
void main(){if(iA.w<=0.){gl_Position=vec4(2.,2.,2.,1.);return;}vec3 P;mat3 B;vec3 pr;frameAt(iA.x,P,B,pr);vec3 a=P+B*vec3(iA.y,iA.z,0.);vec3 b=a+B*vec3(iB.y,iB.z,-iB.x)*.03;
  vec4 ca=projectionMatrix*viewMatrix*vec4(a,1.),cb=projectionMatrix*viewMatrix*vec4(b,1.);if(ca.w<.3||cb.w<.3){gl_Position=vec4(2.,2.,2.,1.);return;}
  vec4 c=position.y>.5?cb:ca;vec2 d=cb.xy/cb.w-ca.xy/ca.w;d.x*=uAsp;d=normalize(d+1e-6);c.xy+=vec2(-d.y/uAsp,d.x)*position.x*max(.03*1.4,.002*c.w);gl_Position=c;vI=iA.w;vU=position.xy;}`;
export const sparkFS = `varying float vI;varying vec2 vU;void main(){gl_FragColor=vec4(mix(vec3(3.,.8,.15),vec3(5.,4.,3.),vI)*(1.-vU.x*vU.x)*vI*2.,0.);}`;

// ---------- постобработка ----------
export const fsVS = `varying vec2 vUv;void main(){vUv=position.xy*.5+.5;gl_Position=vec4(position.xy,0.,1.);}`;
export const blurFS = /* glsl */`
varying vec2 vUv;uniform highp sampler2D tD;uniform sampler2D tC;uniform mat4 uIVP,uPVP;uniform float uSh,uMax,uAsp;uniform vec2 uRes;
float ign(vec2 p){return fract(52.9829189*fract(dot(p,vec2(.06711056,.00583715))));}
void main(){float d=textureLod(tD,vUv,0.).r;float j=ign(gl_FragCoord.xy);float dn=d;
  float an=j*6.283;vec2 r=vec2(cos(an),sin(an))*.012;r.x/=uAsp;
  dn=min(dn,textureLod(tD,vUv+r,0.).r);dn=min(dn,textureLod(tD,vUv-r,0.).r);dn=min(dn,textureLod(tD,vUv+r.yx*vec2(1.,-1.),0.).r);dn=min(dn,textureLod(tD,vUv+r.yx*vec2(-1.,1.),0.).r);
  vec4 h=uIVP*vec4(vUv*2.-1.,dn*2.-1.,1.);vec4 p=uPVP*vec4(h.xyz/h.w,1.);
  vec2 v=p.w>.05?(vUv-(p.xy/p.w*.5+.5))*uSh:(vUv-.5);v.x*=uAsp;float l=length(v);v*=min(1.,uMax/max(l,1e-5));v.x/=uAsp;
  vec3 c=vec3(0.);float n=0.;
  if(l<.0006){c=textureLod(tC,vUv,0.).rgb;}else{
    for(int i=0;i<NS;i++){float t=(float(i)+j)/float(NS)-.5;c+=min(textureLod(tC,vUv+v*t,0.).rgb,vec3(40.));}c/=float(NS);}
  gl_FragColor=vec4(c,1.);gl_FragDepth=d;}`;
export const downFS = /* glsl */`varying vec2 vUv;uniform sampler2D tC;uniform vec2 uPx;uniform float uFirst;
vec3 s(vec2 o){vec3 c=textureLod(tC,vUv+o*uPx,0.).rgb;if(uFirst>.5){c=min(c,vec3(30.));float l=max(c.r,max(c.g,c.b));c*=smoothstep(.9,2.6,l);c/=1.+l*.12;}return c;}
void main(){vec3 c=s(vec2(0))*.25;c+=(s(vec2(-1,-1))+s(vec2(1,-1))+s(vec2(-1,1))+s(vec2(1,1)))*.125;c+=(s(vec2(-2,0))+s(vec2(2,0))+s(vec2(0,2))+s(vec2(0,-2)))*.0625;gl_FragColor=vec4(c,1.);}`;
export const upFS = /* glsl */`varying vec2 vUv;uniform sampler2D tC;uniform vec2 uPx;uniform float uK;
void main(){vec3 c=vec3(0);for(int x=-1;x<=1;x++)for(int y=-1;y<=1;y++){float w=(x==0?2.:1.)*(y==0?2.:1.)/16.;c+=textureLod(tC,vUv+vec2(x,y)*uPx,0.).rgb*w;}gl_FragColor=vec4(c*uK,1.);}`;
export const compFS = /* glsl */`
varying vec2 vUv;uniform sampler2D tC,tB;uniform highp sampler2D tD;uniform float uAsp,uAb,uFl,uTime,uExp,uVg,uSat;uniform vec3 uSunP,uSunCol,uFlC;
float h(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
vec3 aces(vec3 x){x*=mat3(.59719,.35458,.04823,.07600,.90834,.01566,.02840,.13383,.83777);x=(x*(x+.0245786)-.000090537)/(x*(.983729*x+.4329510)+.238081);return clamp(x*mat3(1.60475,-.53108,-.07367,-.10208,1.10813,-.00605,-.00327,-.07276,1.07602),0.,1.);}
vec3 ghost(vec2 uv,vec2 c,float r,vec3 col){vec2 q=uv-c;q.x*=uAsp;float d=length(q)/r;return col*smoothstep(1.,.82,d)*(.25+.75*pow(min(d,1.),3.));}
void main(){vec2 c=vUv-.5;float r2=dot(c*vec2(uAsp,1.),c*vec2(uAsp,1.))/(.25*max(uAsp*uAsp,1.)+.25);vec2 o=c*r2*uAb;
  vec3 col=vec3(textureLod(tC,vUv-o,0.).r,textureLod(tC,vUv,0.).g,textureLod(tC,vUv+o,0.).b);
  vec3 bl=textureLod(tB,vUv,0.).rgb;col+=bl*.075;
  if(uSunP.z>0.){float vis=0.;for(int i=0;i<9;i++){vec2 s=uSunP.xy+vec2(float(i%3)-1.,float(i/3)-1.)*vec2(.006/uAsp,.006);vis+=step(.99999,textureLod(tD,s,0.).r);}vis*=uSunP.z/9.;
    if(vis>0.){vec2 q=vUv-uSunP.xy;q.x*=uAsp;float d=length(q);float a=atan(q.y,q.x);
      vec3 f=uSunCol*(.028/(d+.03)+.35*exp(-d*3.2)*.35);f+=uSunCol*exp(-abs(q.y)*190.)*exp(-abs(q.x)*2.4)*.55*vec3(.55,.75,1.);
      f+=uSunCol*pow(max(0.,sin(a*8.+.6)),60.)*exp(-d*6.)*.25;
      vec2 ax=vec2(.5)-uSunP.xy;f+=(ghost(vUv,uSunP.xy+ax*1.5,.05,vec3(.10,.25,.32))+ghost(vUv,uSunP.xy+ax*1.9,.10,vec3(.22,.10,.28))+ghost(vUv,uSunP.xy+ax*.6,.03,vec3(.3,.22,.08))+ghost(vUv,uSunP.xy+ax*2.4,.17,vec3(.05,.12,.16)))*.32*dot(uSunCol,vec3(.33));
      col+=f*vis*.36;}}
  col*=uExp;col*=1.-uVg*smoothstep(.25,1.25,r2);col+=uFlC*uFl*(.35+1.3*exp(-r2*3.));
  col=aces(col*1.15);float l=dot(col,vec3(.2126,.7152,.0722));col=max(mix(vec3(l),col,uSat),0.);
  col=mix(12.92*col,1.055*pow(col,vec3(.41666))-.055,step(.0031308,col));
  col+=(h(gl_FragCoord.xy+fract(uTime)*91.)-.5)*.022;gl_FragColor=vec4(col,1.);}`;
export const fxaaFS = /* glsl */`varying vec2 vUv;uniform sampler2D tC;uniform vec2 uPx;
float L(vec3 c){return dot(c,vec3(.299,.587,.114));}
void main(){vec3 m=textureLod(tC,vUv,0.).rgb;float nw=L(textureLod(tC,vUv+vec2(-1,-1)*uPx,0.).rgb),ne=L(textureLod(tC,vUv+vec2(1,-1)*uPx,0.).rgb),sw=L(textureLod(tC,vUv+vec2(-1,1)*uPx,0.).rgb),se=L(textureLod(tC,vUv+vec2(1,1)*uPx,0.).rgb),lm=L(m);
  float mn=min(lm,min(min(nw,ne),min(sw,se))),mx=max(lm,max(max(nw,ne),max(sw,se)));vec2 d=vec2(-((nw+ne)-(sw+se)),(nw+sw)-(ne+se));
  float rd=max((nw+ne+sw+se)*.03125,.0078);d=clamp(d/(min(abs(d.x),abs(d.y))+rd),-8.,8.)*uPx;
  vec3 A=.5*(textureLod(tC,vUv+d*(1./3.-.5),0.).rgb+textureLod(tC,vUv+d*(2./3.-.5),0.).rgb);vec3 B=A*.5+.25*(textureLod(tC,vUv-d*.5,0.).rgb+textureLod(tC,vUv+d*.5,0.).rgb);float lb=L(B);
  gl_FragColor=vec4(lb<mn||lb>mx?A:B,1.);}`;
