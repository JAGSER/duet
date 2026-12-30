import { DEEP } from './deep.js';
// Общие куски шейдеров: шум, кадр трассы, окружение, портал, отражения огней туннеля
export const NOISE = /* glsl */`
uniform highp sampler3D uN;
const mat3 MR=mat3(.00,.80,.60,-.80,.36,-.48,-.60,-.48,.64);
vec4 N4(vec3 p){vec3 i=floor(p),f=p-i;f=f*f*f*(f*(f*6.-15.)+10.);return textureLod(uN,(i+f+.5)/64.,0.);}
float fbm(vec3 p,int o){float a=.5,s=0.;for(int i=0;i<o;i++){s+=a*N4(p).x;p=MR*p*2.03+1.7;a*=.5;}return s;}
vec3 fbm3(vec3 p,int o){float a=.5;vec3 s=vec3(0);for(int i=0;i<o;i++){s+=a*N4(p).xyz;p=MR*p*2.03+1.7;a*=.5;}return s;}
float ridge(vec3 p,int o){float a=.5,s=0.;for(int i=0;i<o;i++){float n=1.-abs(N4(p).x*2.-1.);s+=a*n*n;p=MR*p*2.07+3.1;a*=.5;}return s;}
float h11(float n){return fract(sin(n*12.9898)*43758.5453);}
float h21(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
`;

export const TRACK = /* glsl */`
uniform highp sampler2D uFr; uniform float uFs0,uSm,uBk; // uSm: s камеры-машины по модулю 19200
const float DS=5.; const float SW=19200.;
float gKf=1.;
void frameAt(float s,out vec3 P,out mat3 B,out vec3 prm){
  float f=clamp((s-uFs0)/DS,0.,1534.99);int i=int(f);f-=float(i);
  vec4 a=texelFetch(uFr,ivec2(i,0),0),b=texelFetch(uFr,ivec2(i+1,0),0);
  vec4 q=normalize(mix(texelFetch(uFr,ivec2(i,1),0),texelFetch(uFr,ivec2(i+1,1),0),f));
  vec4 c=mix(texelFetch(uFr,ivec2(i,2),0),texelFetch(uFr,ivec2(i+1,2),0),f);
  vec3 q2=q.xyz*2.;float xx=q.x*q2.x,yy=q.y*q2.y,zz=q.z*q2.z,xy=q.x*q2.y,xz=q.x*q2.z,yz=q.y*q2.z,wx=q.w*q2.x,wy=q.w*q2.y,wz=q.w*q2.z;
  B=mat3(1.-yy-zz,xy+wz,xz-wy, xy-wz,1.-xx-zz,yz+wx, xz+wy,yz-wx,1.-xx-yy);
  P=mix(a.xyz,b.xyz,f);
  float ex=s-(uFs0+clamp((s-uFs0)/DS,0.,1534.99)*DS);P-=B[2]*ex;
  prm=vec3(mix(a.w,b.w,f),c.x,c.y);gKf=clamp(c.z,.04,1.); // R, A, труба
}
float gapAt(float s){float f=clamp((s-uFs0)/DS,0.,1534.);int i=int(f);return mix(texelFetch(uFr,ivec2(i,2),0).w,texelFetch(uFr,ivec2(i+1,2),0).w,f-float(i));}
uniform vec4 uH[8];uniform float uHx[8];uniform int uHn;uniform vec3 uHc;uniform float uEx;
// расстояние до края дыры в метрах (внутри минус), ht время с удара ближайшей
float holeD(float s,float arc,out float ht){float d=1e3;ht=-99.;for(int i=0;i<8;i++){if(i>=uHn)break;vec4 h=uH[i];float a=s-h.x;a-=SW*floor(a/SW+.5);if(abs(a)>h.w+34.)continue;float t=uEx-uHx[i],g=clamp(t*5.,0.,1.);float w=arc-h.y;
  // край рваный: крупные сколы плит плюс мелкая крошка
  float an=atan(w,a*.6);float j=.17*sin(an*3.+h.x)+.13*sin(an*7.+h.x*1.7)+.08*sin(an*13.-h.x);vec2 q=vec2(a/h.w,w/h.z);float r=pow(pow(abs(q.x),3.)+pow(abs(q.y),3.),1./3.);float e=(r-(1.+j*.55)*mix(.25,1.,g))*min(h.w,h.z);if(t<0.)e=max(e,0.)+30.+0.*e;if(e<d){d=e;ht=t;}}return d;}
vec3 surfL(float th,float h,float R){th*=gKf;R/=gKf;return vec3((R-h)*sin(th),R-(R-h)*cos(th),0.);}
float relS(float s){float r=s-uSm;return r-SW*floor(r/SW+.5);}
`;

export const WORLD = /* glsl */`
uniform samplerCube uEnv0,uEnv1; uniform vec3 uSun[2],uSunC[2],uA1[2],uA2[2]; uniform vec4 uFog[2]; uniform float uAmb[2],uWk[2];
uniform vec3 uCam,uPoC,uPoN; uniform float uPoR,uPoS,uShS,uT;
vec3 dec(vec3 e){e*=e;return e/(1.0039-e);}
uniform samplerCube uEnvX;uniform vec4 uEv;uniform vec3 uEvC;uniform float uEvD;
float evM(vec3 d,float l){float a=acos(clamp(dot(d,uEv.xyz),-1.,1.)),q=.03+l*.09;return smoothstep(uEv.w+q,uEv.w-q,a);}
vec3 env(int k,vec3 d,float l){if(k==1)return dec(textureLod(uEnv1,d,l).rgb);vec3 c=dec(textureLod(uEnv0,d,l).rgb);c*=1.-uEvD;
  if(uEv.w>0.){float m=evM(d,l);if(m>.001)c=mix(c,dec(textureLod(uEnvX,d,l).rgb),m);float a=acos(clamp(dot(d,uEv.xyz),-1.,1.)),w=.05+uEv.w*.05+l*.12,b=(a-uEv.w)/w;c+=uEvC*(exp(-b*b)*.9+exp(-max(uEv.w-a,0.)*3.)*.25*step(a,uEv.w))*exp(-uEv.w*.55)*(.05/(w));}
  return c;}
bool thr(vec3 d){float dn=dot(d,uPoN);if(dn<=0.)return false;float t=dot(uPoC-uCam,uPoN)/dn;if(t<0.)return false;vec3 h=uCam+d*t-uPoC;return dot(h,h)<uPoR*uPoR;}
vec3 haze(int k,vec3 c,vec3 d,float dist,float s){
  float f=1.-exp(-pow(dist*uFog[k].w,1.4));
  c=mix(c,mix(env(k,d,4.5),uFog[k].rgb,.5),f);
#ifdef FARR
  return mix(c,env(k,d,.5),smoothstep(3900.,4950.,s));
#else
  return mix(c,env(k,d,.5),smoothstep(1900.,2420.,s));
#endif
}
float bInt(float x,float P,float w){float c=floor(x/P+.5);return c*w+clamp(x-c*P,-w*.5,w*.5);}
float pulse(float x,float P,float w,float fw){fw=max(fw,.002);return clamp((bInt(x+fw*.5,P,w)-bInt(x-fw*.5,P,w))/fw,0.,1.);}
float D_GGX(float nh,float a){float a2=a*a,d=nh*nh*(a2-1.)+1.;return a2/(3.1416*d*d+1e-5);}
vec3 sunSpec(int k,vec3 N,vec3 V,float ro,vec3 F0){vec3 H=normalize(V+uSun[k]);float nl=max(dot(N,uSun[k]),0.),nh=max(dot(N,H),0.),vh=max(dot(V,H),0.);
  float a=max(ro*ro,.004);return min(D_GGX(nh,a)*(F0+(1.-F0)*pow(1.-vh,5.))*nl*.25/max(.12,nl*max(dot(N,V),.1)),vec3(30.))*uSunC[k]*nl;}
// отражения огней трассы: p сечение, sa абсолютный s, d луч в осях трассы (x,y,вперёд)
vec3 lights(int k,vec2 p,float sa,vec3 d,float ro,vec3 prm){
  float R=prm.x,A=prm.y,tb=prm.z;vec3 c=vec3(0);
  vec2 dn=d.xy;float dl=length(dn)+1e-4;dn/=dl;
  for(int i=0;i<2;i++){float th=(i==0?-A:A);vec2 E=vec2((R-.5)*sin(th),R-(R-.5)*cos(th))-p;float t=dot(E,dn);if(t>0.){float q=length(E-dn*t),w=.16+ro*t*.9;c+=uA1[k]*w*.2/(q*q+w*w)*(.22/w)*smoothstep(0.,.6,t);}}
  if(tb>.02){vec2 o=p-vec2(0,R);float b=dot(o,dn),q=b*b-dot(o,o)+R*R;if(q>0.){float t=-b+sqrt(q);vec2 h=o+dn*t;float th=atan(h.x,-h.y),tt=t/dl,sh=sa+d.z*tt,w=ro*tt*.8+uShS*.9;
    float rib=pulse(sh,48.,1.4,w);float wall=smoothstep(.95,1.25,abs(th));
    float l=0.;l+=exp(-pow((abs(th)-1.75)*R/(.22+ro*t),2.));l+=exp(-pow((abs(th)-2.6)*R/(.22+ro*t),2.));
    c+=tb*wall*(mix(uA1[k],uA2[k],.5+.5*sin(sh*.0131))*rib*1.5+uA2[k]*l*.75);}}
  return c;
}
`;

// трасса, рельсы, рёбра
export const surfVS = TRACK + /* glsl */`
#ifdef SHD
uniform vec3 uSun[2],uCam;uniform float uWk[2],uGY;varying float vHs;
#endif
attribute vec2 aSU; attribute vec3 aB; // aB: смещение по дуге, высота, сторона
varying vec3 vW,vN,vF,vX,vY;varying vec3 vPrm;varying vec4 vS;varying vec3 vB;
#ifdef RIB
attribute float iS;
#endif
void main(){vec3 P;mat3 B;vec3 pr;
#ifdef RIB
  float s=relS(iS)+aSU.x;
#else
  float s=aSU.x;
#endif
  frameAt(s,P,B,pr);float R=pr.x,A=pr.y;float u=aSU.y;float th=u*A;float h=aB.y;
#ifdef RAIL
  th=u*(A+aB.x/R);
#endif
#ifdef RIB
  float ar=abs(u)*A*R;float inn=mix(-.12,.42,smoothstep(10.,13.,ar)*pr.z);h=aB.y>0.?inn:inn-1.5;
  if(s<-60.||s>2440.)h=0.;
#endif
  vec3 L=surfL(th,h,R);vec3 w=P+B*L;
  vX=B[0];vY=B[1];vF=-B[2];
  vN=B*vec3(-sin(th*gKf),cos(th*gKf),0.);
#ifdef RAIL
  vec3 tg=B*vec3(cos(th*gKf),sin(th*gKf),0.);vN=normalize(vN*aB.z+tg*sign(u)*(1.-abs(aB.z))*(aB.x>.3?1.:-1.));
#endif
#ifdef RIB
  vec3 sd=vF*sign(aSU.x);vN=aB.z>.5?sd:(aB.y>0.?vN:-vN);
#endif
#ifdef SHD
  {vec3 L=uSun[uWk[0]>12.5&&uWk[0]<14.5?0:1];float gy=uGY+.06,up=w.y-gy;vHs=up;w.xz-=L.xz/L.y*max(up,0.);w.y=gy+min(distance(w,uCam)*.0006,.16);}
#endif
  vW=w;vPrm=pr;vS=vec4(s,s+uSm,u*A*R,th);vB=aB;
  gl_Position=projectionMatrix*viewMatrix*vec4(w,1.);
}`;

export const trackFS = NOISE + TRACK + WORLD + DEEP + /* glsl */`
uniform vec4 uFl[4];uniform vec2 uRf[3];
varying vec3 vW,vN,vF,vX,vY;varying vec3 vPrm;varying vec4 vS;varying vec3 vB;
uniform vec4 uCars[8];uniform vec3 uCarC[8];uniform float uGlow,uBeat;
void main(){
  vec3 V0=uCam-vW;float dist=length(V0);vec3 V=V0/dist,D=-V;
  int k=vS.x>uPoS?1:0;if(k==1&&!thr(D))discard;
  float gp=gapAt(vS.x);if(gp>1.45||vS.x<-uBk)discard;
  float tb=vPrm.z,ht=-99.,hd=1e3;if(uHn>0){hd=holeD(vS.y,vS.z,ht);if(hd<0.){
    // толщина плиты: взгляд упирается в дальний скол
    vec3 n0=normalize(vN);float dn=max(abs(dot(D,n0)),.03);float dp=min(1.5/dn,7.);vec3 x0=normalize(cross(vF,n0));float h2;float d2=holeD(vS.y+dot(D,vF)*dp,vS.z+dot(D,x0)*dp,h2);if(d2<0.)discard;
    vec2 u=vec2(vS.y,vS.z);float ly=clamp(-hd/max(-hd+d2,.01),0.,1.),n=fbm(vec3(u*.9,ly*3.),4);vec3 c=vec3(.10,.095,.09)*(.3+n)*(env(k,-D,6.5)*uAmb[k]+uSunC[k]*.25);c+=uHc*1.1*pow(max(1.-ly,0.),3.)*(.35+n)*(.35+.65*exp(-max(ht,0.)*.4))+uHc*smoothstep(.62,.8,n)*.7;gl_FragColor=vec4(haze(k,c,D,dist,vS.x),1.);return;}}
  float sa=vS.y,arc=vS.z,a=abs(arc),edge=vPrm.y*vPrm.x;
  float fs=fwidth(vS.x)+uShS,fa=fwidth(arc)*1.2+.004;
  float road=1.-smoothstep(10.4-fa,10.4+fa,a);
#ifdef GLASS
  if(road>.5||tb<.02)discard;
#else
  float cut=mix(1.,road,step(.02,tb));if(cut<.5)discard;
#endif
  vec3 N=normalize(vN);bool back=!gl_FrontFacing;if(back)N=-N;
  float nz=N4(vec3(arc*3.1,sa*.35/(1.+uShS*.6),0.)).x;float nf=N4(vec3(arc*.35,sa*.02,5.)).x;
  vec3 up=normalize(vN),X=normalize(cross(vF,up));
  vec3 A1=uA1[k],A2=uA2[k];vec3 col;
#ifndef GLASS
  if(back&&abs(uWk[k]-14.)<.5){ // изнанка ледяного жёлоба
    float n=N4(vec3(arc*.35,sa*.12,3.)).x*.6+N4(vec3(arc*1.3,sa*.5,7.)).x*.4;vec3 am=env(k,N,6.)*uAmb[k]+vec3(.03,.075,.11);col=mix(vec3(.02,.15,.21),vec3(.42,.66,.74),smoothstep(.35,.75,n))*(am*1.8+uSunC[k]*(max(dot(N,uSun[k]),0.)*.7+.08));vec3 R=reflect(D,N);col+=env(k,R,3.5)*(.03+.5*pow(1.-max(dot(N,V),0.),5.));col+=A1*.9*smoothstep(.25+fa,.0,abs(a-edge+.6));gl_FragColor=vec4(haze(k,col,D,dist,vS.x),1.);return;}
  if(back){ // изнанка
    float pn=pulse(sa,24.,.5,fs)+pulse(arc,5.,.12,fa);vec3 al=vec3(.045,.05,.06)*(.7+.6*nf);
    float r=.38;col=al*(env(k,N,7.)*uAmb[k]+max(dot(N,uSun[k]),0.)*uSunC[k]*.5)*(1.-.6*clamp(pn,0.,1.));
    vec3 R=reflect(D,N);col+=env(k,R,4.)*(.06+.5*pow(1.-max(dot(N,V),0.),5.));
    col+=A1*1.4*smoothstep(.25+fa,.0,abs(a-edge+1.6))+A2*pulse(sa,48.,1.2,fs)*smoothstep(.2+fa,.0,abs(a-4.))*2.;
    gl_FragColor=vec4(haze(k,col,D,dist,vS.x),1.);return;}
#endif
#ifndef GLASS
  if(uWk[k]>12.5&&uWk[k]<13.5){
    vec2 u=vec2(arc,sa);vec4 n1=N4(vec3(u*vec2(.35,.10),1.)),n2=N4(vec3(u*vec2(1.7,.55),3.)),n3=N4(vec3(u*.045,5.)),n4=N4(vec3(u*vec2(2.6,.035),7.));float da=clamp(1.-fs*.35,0.,1.);
    vec2 id=floor(vec2((arc+5.28)/5.28,sa/12.));float tint=h21(id+3.);float sm=max(pulse(sa,12.,.16,fs),pulse(arc,5.28,.07,fa));
    vec3 c0=vec3(.265,.265,.262)*(.55+.34*tint+.42*n3.x+.34*(n2.x-.5)*da+.40*(n1.x-.5));c0*=1.-.60*smoothstep(.50,.80,n4.x)*smoothstep(7.,1.,abs(a-3.));c0*=1.-.65*sm;
    float w1=smoothstep(.16+fa,.10,abs(a-9.3)),w2=pulse(sa,24.,9.,fs)*smoothstep(.16+fa,.10,a),w3=pulse(sa,144.,14.,fs)*(smoothstep(.55+fa,.45,abs(a-5.2))+smoothstep(.55+fa,.45,abs(a-7.)));float wr=.55+.45*smoothstep(.25,.5,n2.x+n1.x*.3);c0=mix(c0,vec3(.74),clamp(w1+w2+w3,0.,1.)*wr);
    float shd=1.;vec3 gl=vec3(0);vec3 S=uSun[k];vec2 sv=-vec2(dot(S,X),dot(S,vF))/max(dot(S,N),.2);
    for(int i=0;i<8;i++){vec4 c=uCars[i];if(c.w<.5)continue;float ds=vS.x-c.x,dd=arc-c.y*vPrm.x;if(abs(ds)>26.||abs(dd)>9.)continue;float m=9.;for(int j=0;j<4;j++){float hh=.10+.28*float(j);vec2 q=vec2(dd,ds)-sv*hh;vec2 e=max(abs(q)-vec2(j<2?1.05:.42,j<2?1.95:1.3),0.);m=min(m,length(e));}shd*=smoothstep(.0,.10+fa+.012*abs(ds),m);
      float bk=-2.2-ds;if(bk>0.)gl+=uCarC[i]*exp(-bk*.22)*exp(-pow(max(abs(dd)-.7,0.)/(.5+bk*.07),2.))*(.5+c.z*2.)*.10;}
    float nl=max(dot(N,S),0.);for(int i=0;i<3;i++){float ra=sa-uRf[i].x;ra-=SW*floor(ra/SW+.5);nl*=1.-smoothstep(uRf[i].y+4.,uRf[i].y-4.,abs(ra));}vec3 c1=c0*(env(k,N,7.)*uAmb[k]+nl*uSunC[k]*mix(1.,shd,.94));for(int i=0;i<4;i++){vec3 l=uFl[i].xyz-vW;float r2=dot(l,l);c1+=c0*(uFl[i].w<0.?vec3(1.,.93,.82):vec3(1.,.52,.20))*abs(uFl[i].w)*max(dot(N,l),0.)/sqrt(r2)/(1.+r2*.0006);}
    float g0=pow(1.-max(dot(N,V),0.),5.);c1+=env(k,reflect(D,N),5.)*g0*.10+gl;
    c1+=A1*pulse(sa,48.,.5,fs)*smoothstep(.3+fa,.1,abs(a-9.9))*2.5;c1=mix(c1,c1*vec3(1.,.92,.8)+A1*0.,0.);
    if(uHn>0&&hd<26.){vec2 cp=vec2(sa*.55,arc*.55);float c2=pow(1.-abs(N4(vec3(cp*.55,2.)).x*2.-1.),14.),c3=pow(1.-abs(N4(vec3(cp*1.5,4.)).x*2.-1.),10.);float cr=max(c2*exp(-hd*.13),c3*exp(-hd*.34));c1*=1.-.92*smoothstep(.12,.5,cr);c1*=1.-.55*exp(-hd*.5);}
    gl_FragColor=vec4(haze(k,c1,D,dist,vS.x),1.);return;}
  if(uWk[k]>13.5&&uWk[k]<14.5){ // чистый лёд: видно вглубь, снег по краям
    vec3 S=uSun[k];vec2 u=vec2(arc,sa);float shd=1.;vec3 gl=vec3(0);vec2 sv=-vec2(dot(S,X),dot(S,vF))/max(dot(S,N),.2);
    for(int i=0;i<8;i++){vec4 c=uCars[i];if(c.w<.5)continue;float ds=vS.x-c.x,dd=arc-c.y*vPrm.x;if(abs(ds)>26.||abs(dd)>9.)continue;float m=9.;for(int j=0;j<4;j++){float hh=.10+.28*float(j);vec2 q=vec2(dd,ds)-sv*hh;vec2 e=max(abs(q)-vec2(j<2?1.05:.42,j<2?1.95:1.3),0.);m=min(m,length(e));}shd*=smoothstep(-.05,.45+fa+.012*abs(ds),m);
      vec2 qq=vec2(max(abs(dd)-1.1,0.),max(abs(ds)-2.3,0.));gl+=uCarC[i]*exp(-dot(qq,qq)*.9)*.10;float bk=-2.2-ds;if(bk>0.)gl+=uCarC[i]*smoothstep(0.,4.,bk)*exp(-bk*.15)*exp(-pow(max(abs(dd)-.7,0.)/(.5+bk*.07),2.))*(.6+c.z*2.4)*.20;}
    float nl=max(dot(N,S),0.),rf0=1.;for(int i=0;i<3;i++){float ra=sa-uRf[i].x;ra-=SW*floor(ra/SW+.5);rf0*=1.-smoothstep(uRf[i].y+6.,uRf[i].y-10.,abs(ra));}
    vec3 am=env(k,N,7.)*uAmb[k]+vec3(.030,.062,.092);vec3 r=vec3(dot(D,X),dot(D,vF)*.16,max(-dot(D,N),.02)*1.31);
    vec3 su=uSunC[k]*(.16+.52*nl*mix(.35,1.,shd))*mix(.42,1.,rf0);vec3 c1=deepIce(vec2(arc,sa*.16),r,fs*.16,su,am*1.7);
    float n1=N4(vec3(arc*1.9,sa*.006,3.)).x,n2=N4(vec3(arc*5.3,sa*.017,8.)).x,n3=N4(vec3(arc*.30,sa*.010,5.)).x;float sc=pow(1.-abs(n1*2.-1.),18.)*.8+pow(1.-abs(n2*2.-1.),14.)*.5;c1+=vec3(.34,.50,.54)*sc*(su*.30+am*.4);
    // снег: намёты по краям и лёгкая позёмка полосами
    float e0=N4(vec3(arc*.21,sa*.028,2.)).x,sn=smoothstep(8.1,10.0,a*10.56/edge+(e0-.5)*4.6)*.95;sn=max(sn,smoothstep(.62,.86,n3*.7+n2*.3)*.42);float g0=N4(vec3(arc*.9,sa*.05,1.)).x*.6+N4(vec3(arc*2.9,sa*.16,4.)).x*.4;vec3 sw=(.52+.30*g0)*(vec3(.97,.985,1.)*uSunC[k]*nl*1.05*mix(.35,1.,shd)*mix(.25,1.,rf0)+vec3(.62,.86,1.)*am*1.35);
    vec3 Nb=normalize(N+X*((n1-.5)*.05+(n2-.5)*.03));vec3 R=reflect(D,Nb);float F=.035+.965*pow(1.-max(dot(Nb,V),0.),5.);vec3 rfl=mix(vec3(.02,.16,.20)*uSunC[k]*.35,env(k,R,1.6+n3*1.5),rf0*.85+.15);
    vec3 dl=vec3(dot(R,vX),dot(R,vY),dot(R,vF));vec2 p2=surfL(vS.w,.02,vPrm.x).xy;rfl+=lights(k,p2,sa,dl,.16,vPrm)*.8;c1=c1*(1.-F)+rfl*F*.92*mix(.45,1.,shd)+sunSpec(k,Nb,V,.20,vec3(.04))*shd*rf0*.8;
    c1=mix(c1,sw,sn)+gl*(1.-.4*sn);c1+=A1*smoothstep(.16+fa,.06,abs(a-edge+.51))*.9;
    gl_FragColor=vec4(haze(k,c1,D,dist,vS.x),1.);return;}
#endif
  // мелкая рябь покрытия
  float ro=mix(.13,.34,smoothstep(.35,.7,nf))+.05*nz;
  vec3 Nb=normalize(N+X*(nz-.5)*.018);
#ifdef GLASS
  ro=.06;Nb=N;
#endif
  float nv=max(dot(Nb,V),.001);vec3 R=reflect(D,Nb);
  float F=.045+.955*pow(1.-nv,5.);F*=1.-ro*.6;
  vec3 dl=vec3(dot(R,vX),dot(R,vY),dot(R,vF));
  vec2 p2=surfL(vS.w,.02,vPrm.x).xy;
  vec3 rf=env(k,R,ro*9.)*mix(1.,.8,tb)+lights(k,p2,sa,dl,ro,vPrm);
#ifdef GLASS
  // стекло туннеля: видно космос, лёгкие соты и блики
  float seam=max(pulse(sa,48.,.25,fs),pulse(sa+12.,24.,.08,fs));
  float ln=exp(-pow((abs(vS.w)-1.75)*vPrm.x/.13,2.))+exp(-pow((abs(vS.w)-2.6)*vPrm.x/.13,2.));
  float kb=smoothstep(.22+fa,.0,abs(a-10.6));
  col=rf*F+A2*ln*3.+A1*kb*3.5+A1*seam*.25;
  float al=clamp(F*.9+ln+kb+seam*.3,0.,1.)*tb;
  col=mix(col,env(k,D,.5)*al,smoothstep(3900.,4950.,vS.x));
  gl_FragColor=vec4(col*tb,al);
#else
  vec3 alb=vec3(.026,.028,.033)*(.75+.5*nf)*(.85+.3*nz);
  float seam=max(pulse(sa,24.,.14,fs),pulse(arc+2.6,5.2,.05,fa));
  alb*=1.-.75*seam;
  // тени и подсветка машин
  float sh=1.;vec3 gl=vec3(0);
  for(int i=0;i<8;i++){vec4 c=uCars[i];if(c.w<.5)continue;float ds=vS.x-c.x,da=arc-c.y*vPrm.x;if(abs(ds)>26.||abs(da)>9.)continue;
    vec2 q=vec2(max(abs(da)-.98,0.),max(abs(ds)-2.2,0.));float e=length(q);
    sh*=1.-.9*exp(-e*e*3.2);
    gl+=uCarC[i]*exp(-pow(max(abs(da)-1.1,0.)*1.5,2.))*exp(-pow(max(abs(ds)-2.4,0.)*1.1,2.))*.3*smoothstep(.0,.6,e);
    float bk=-2.2-ds;if(bk>0.)gl+=uCarC[i]*exp(-bk*.16)*exp(-pow(max(abs(da)-.7,0.)/(.5+bk*.07),2.))*(.8+c.z*3.)*.26;
    float fr=ds-2.2;if(fr>0.)gl+=vec3(.75,.88,1.)*exp(-fr*.13)*exp(-pow(da/(1.+fr*.11),2.))*.34*smoothstep(0.,3.,fr);}
  vec3 irr=env(k,N,7.)*uAmb[k];
  irr+=A1*(.10+.5/(1.+pow((edge-a)*.7,2.)))*(1.-.7*tb)+A2*tb*.04;
  float nl=max(dot(N,uSun[k]),0.);
  col=alb*(irr*mix(sh,1.,.1)+nl*uSunC[k]*sh);
  col+=(rf*F)*mix(sh,1.,.25)+sunSpec(k,Nb,V,ro+.16,vec3(.04))*sh*.6;
  col+=gl*(.35+.65*(1.-nv))*(.55+.6*nz);
  // разметка
  float ln=smoothstep(.09+fa,.05,abs(a-9.7));col+=A1*ln*2.6;
  float ds2=pulse(sa,12.,4.5,fs)*smoothstep(.07+fa,.04,abs(a-3.4));col+=vec3(.9,.95,1.)*ds2*.55;
  col+=A1*pulse(sa,96.,1.,fs)*.5*(1.-tb)+A1*smoothstep(.55,1.2,gp)*3.;
  if(uHn>0){
    if(hd<26.){float ag=exp(-max(ht,0.)*.35);vec2 cp=vec2(sa*.55,arc*.55);float c1=pow(1.-abs(N4(vec3(cp*.55,2.)).x*2.-1.),14.),c2=pow(1.-abs(N4(vec3(cp*1.5,4.)).x*2.-1.),10.);float cr=max(c1*exp(-hd*.13),c2*exp(-hd*.34));
      col*=1.-.80*exp(-hd*.22)*(.55+.45*nz);col*=1.-.9*smoothstep(.15,.6,cr);col+=uHc*(exp(-hd*hd*14.)*1.5+exp(-hd*1.6)*.22*ag+cr*1.1*exp(-hd*.24)*(.25+.75*ag))*smoothstep(3.,25.,dist+8.);col+=(uHc*1.3+.4)*exp(-hd*.16)*exp(-max(ht,0.)*6.);}
    // куда прилетит: сжимающееся кольцо на дороге
    for(int i=0;i<8;i++){if(i>=uHn)break;vec4 h=uH[i];float t=uEx-uHx[i];if(t>.05||t<-1.9)continue;float a=sa-h.x;a-=SW*floor(a/SW+.5);if(abs(a)>h.w*2.6)continue;float q=length(vec2(a/h.w,(arc-h.y)/h.z)),u=-t/1.9;float w=max(fwidth(q),.05)+.03;float in2=smoothstep(1.02+w,.98,q);col=mix(col,vec3(1.5,.13,.03),in2*(.30+.30*(1.-u)));col+=vec3(3.6,.35,.08)*(exp(-pow((q-1.)/w,2.))*1.2+exp(-pow((q-1.-u*1.4)/w,2.))*.9)*smoothstep(1.9,1.6,-t);}
  }
  gl_FragColor=vec4(haze(k,col,D,dist,vS.x),1.);
#endif
}`;

export const railFS = NOISE + TRACK + WORLD + /* glsl */`
varying vec3 vW,vN,vF,vX,vY;varying vec3 vPrm;varying vec4 vS;varying vec3 vB;
void main(){vec3 V0=uCam-vW;float dist=length(V0);vec3 V=V0/dist,D=-V;int k=vS.x>uPoS?1:0;if(k==1&&!thr(D))discard;
  if(gapAt(vS.x)>1.45||vS.x<-uBk)discard;
  if(uHn>0){float ht;if(holeD(vS.y,vS.z,ht)<0.)discard;}
  vec3 N=normalize(vN);if(dot(N,V)<0.)N=-N;float fs=fwidth(vS.x)+uShS;
  vec3 R=reflect(D,N);float F=.5+.5*pow(1.-max(dot(N,V),0.),5.);
  vec3 col;
#ifdef RIB
  float ar=abs(vS.z);float inner=vB.z<.5&&vB.y>0.?1.:0.;float wall=smoothstep(10.6,11.4,ar)*vPrm.z;
  vec3 al=vec3(.10,.105,.115);
  col=al*(env(k,N,7.)*uAmb[k]*1.3+max(dot(N,uSun[k]),0.)*uSunC[k])+env(k,R,3.5)*vec3(.3,.31,.33)*F;
  vec3 lc=mix(uA1[k],uA2[k],.5+.5*sin(vS.y*.0131));
  float sg=.75+.25*step(.5,fract(ar*.25));
  col+=lc*(inner*4.2*sg+(1.-inner)*.12)*wall;
  col+=(1.-wall)*lc*inner*.3;
#else
  vec3 al=vec3(.09,.095,.105);
  col=al*(env(k,N,7.)*uAmb[k]*1.3+max(dot(N,uSun[k]),0.)*uSunC[k])+env(k,R,3.)*vec3(.34,.35,.37)*F;
  col*=1.-.6*pulse(vS.y,24.,.3,fs);
  float strip=(vB.z<.5&&vB.x<.3)?1.:0.;float top=vB.z>.5?1.:0.;
  float pu=.75+.6*pulse(vS.y-uT*260.,600.,150.,60.);
  col+=uA1[k]*(strip*5.5+top*.7)*pu;
#endif
  gl_FragColor=vec4(haze(k,col,D,dist,vS.x),1.);}`;

// жёсткие предметы вдоль трассы
export const propVS = TRACK + /* glsl */`
#ifdef SHD
uniform vec3 uSun[2],uCam;uniform float uWk[2],uGY;
#endif
attribute vec4 iA,iB;attribute vec3 iC;attribute float iF; // s,x,y,seed | ось вращения+скорость | масштаб
uniform float uTm;
varying vec3 vW,vN,vO,vF,vL;varying float vS,vSd;
mat3 rot(vec3 a,float t){float c=cos(t),s=sin(t);vec3 k=a*(1.-c);return mat3(k.x*a.x+c,k.x*a.y+a.z*s,k.x*a.z-a.y*s,k.y*a.x-a.z*s,k.y*a.y+c,k.y*a.z+a.x*s,k.z*a.x+a.y*s,k.z*a.y-a.x*s,k.z*a.z+c);}
void main(){vec3 P;mat3 B;vec3 pr;float s=relS(iA.x);
#ifdef FLY
  float ft=uEx-iF;s+=iB.x*ft;if(ft<0.||ft>7.||iC.x<=0.||(iA.w>1.&&iA.w<2.&&ft>1.7))s=9999.;
#endif
#ifdef DRF
  s+=iB.x*s/430.;
#endif
#ifdef FARP
  #ifdef SHD
  if(s>1900.)s=9999.;
#endif
  if(s<-uBk||s>3700.||iC.x<=0.){gl_Position=vec4(2.,2.,2.,1.);vS=0.;return;}
#else
  if(s<-uBk||s>2470.){gl_Position=vec4(2.,2.,2.,1.);vS=0.;return;}
#endif
  frameAt(s,P,B,pr);vec3 c;mat3 M;
#ifdef UPR
  vec3 r=normalize(vec3(B[0].x,0.,B[0].z));vec3 b=vec3(-r.z,0.,r.x);M=mat3(r,vec3(0,1,0),-b)*rot(vec3(0,1,0),iB.w);c=P+r*iA.y+vec3(0,iA.z,0);
#ifdef RKT
  float rt=max((iF-s)/430.,0.);c.y+=7.*rt*rt;c+=r*iB.x*rt*rt*.5;c-=b*iB.y;
#elif defined(DRF)
  c+=r*iB.y*(2450.-s)/430.;
#elif !defined(TWF)
  c-=b*iF;
#endif
  #ifdef TILT
  M=M*rot(normalize(vec3(iB.x,0.,iB.z)+.001),iB.y);
  #endif
#else
#ifdef FLY
  M=B*rot(normalize(vec3(sin(iA.w*40.),cos(iA.w*71.),sin(iA.w*93.)+.1)),iA.w*6.28+uEx*iB.w);c=P+B*vec3(iA.y+iB.y*ft,iA.z+iB.z*ft,0.);if(iA.w>2.)c.y-=17.*ft*ft;
#else
  M=B*rot(normalize(iB.xyz),iA.w*6.28+uTm*iB.w);c=P+B*vec3(iA.y,iA.z,0.);
#endif
#endif
  vec3 q=position*iC;vec3 w=c+M*q;vN=M*normalize(normal/iC);vO=q;vL=normal;vF=M[1];
#ifdef SHD
  {vec3 L=uSun[uWk[0]>12.5&&uWk[0]<14.5?0:1];float gy=uGY+.06;w.xz-=L.xz/L.y*max(w.y-gy,0.);w.y=gy+min(distance(w,uCam)*.0006,.16);}
#endif
vW=w;vS=s;vSd=iA.w;
  gl_Position=projectionMatrix*viewMatrix*vec4(w,1.);}`;

const propHead = NOISE + WORLD + /* glsl */`
varying vec3 vW,vN,vO,vF,vL;varying float vS,vSd;
#define PRE vec3 V0=uCam-vW;float dist=length(V0);vec3 V=V0/dist,D=-V;int k=vS>uPoS?1:0;if(k==1&&!thr(D))discard;vec3 N=normalize(vN);
`;
export const rockFS = propHead + /* glsl */`
void main(){PRE
  vec3 p=vO*.16+vSd*31.;float e=.35;float n0=fbm(p,5);float lod=smoothstep(900.,200.,dist);
  vec3 g=vec3(fbm(p+vec3(e,0,0)*.3,4),fbm(p+vec3(0,e,0)*.3,4),fbm(p+vec3(0,0,e)*.3,4))-fbm(p,4);
  N=normalize(N-g*5.*lod);
  float w=uWk[k];float cr=ridge(p*.8,4);
  vec3 al=mix(vec3(.11,.09,.08),vec3(.30,.26,.23),n0*n0*1.6);float ro=.8;float ice=0.,lava=0.;
  if(w>2.5&&w<3.5){ice=smoothstep(.42,.55,n0);al=mix(vec3(.28,.25,.22),vec3(.75,.85,.95),ice);ro=mix(.8,.25,ice);}
  if((w>3.5&&w<4.5)||(w>8.5&&w<9.5)){al*=.45;lava=smoothstep(.55,.72,cr);}
  if(w>.5&&w<1.5)al*=vec3(1.5,1.25,1.8);if(w>4.5)al*=1.35;if(w>7.5&&w<8.5)al*=vec3(.8,.95,1.35);
  if(w>11.5&&w<12.5)al*=vec3(1.1,.75,.55);if(w>10.5&&w<11.5){al*=.55;lava=smoothstep(.60,.80,cr)*.35;}
#ifdef FLY
  al*=.5;lava=smoothstep(.50,.76,cr)*.9+pow(max(dot(N,uSun[k]),0.),3.)*.12;
#endif
  if(w>14.5&&w<15.5){al=mix(vec3(.055,.065,.070),vec3(.45,.60,.64),smoothstep(.46,.60,n0+N.y*.12));lava*=.5;}
  float nl=dot(N,uSun[k]);float sh=smoothstep(-.02,.12,nl)*max(nl,0.);
  vec3 col=al*(env(k,N,6.5)*uAmb[k]*(.4+.9*n0)+sh*uSunC[k]);
  float nv=max(dot(N,V),0.);vec3 R=reflect(D,N);
  col+=env(k,R,mix(6.,2.,ice))*(.03+.5*pow(1.-nv,5.))*(.4+ice)+sunSpec(k,N,V,ro,vec3(.04));
  col+=ice*vec3(.12,.35,.5)*pow(1.-nv,2.)*env(k,-N,6.);
  col+=lava*(w>14.5&&w<15.5?vec3(.3,4.6,2.3):vec3(6.,1.3,.15))*(.4+n0);
  gl_FragColor=vec4(haze(k,col,D,dist,vS),1.);}`;

export const ringFS = propHead + /* glsl */`
void main(){PRE
  float an=atan(vO.y,vO.x),r=length(vO.xy);float la=an*r;
  vec2 uv=abs(vL.z)>.5?vec2(la,r):vec2(la,vO.z);
  vec2 g=uv/vec2(7.,3.);vec2 id=floor(g),f=g-id;float fw=max(fwidth(uv.x),fwidth(uv.y));if(fw>8.)fw=.2;
  float h=h21(id+floor(vSd*50.));vec2 id2=floor(uv/vec2(2.1,1.)+h*3.);float h2=h21(id2);
  float seam=1.-smoothstep(.02,.05+fw*.1,min(min(f.x,1.-f.x)*2.3,min(f.y,1.-f.y)));
  float ff=clamp(1.-fw*.5,0.,1.);h2=mix(.5,h2,ff);vec3 al=mix(vec3(.13,.135,.145),vec3(.25,.26,.28),h*.6+h2*.4)*(1.-.6*seam*ff);
  float ro=.3+.3*h2;vec3 R=reflect(D,N);float F=.25+.6*pow(1.-max(dot(N,V),0.),5.);
  vec3 col=al*(env(k,N,7.)*uAmb[k]*1.5+max(dot(N,uSun[k]),0.)*uSunC[k])+env(k,R,2.5+ro*6.)*F*al*1.5+sunSpec(k,N,V,ro,vec3(.3))*.5;
  float inn=step(.5,dot(vL,vec3(-vO.xy/r,0.)));
  float strip=smoothstep(.55+fw,.3,abs(vO.z))*inn;
  col+=uA1[k]*strip*5.*(.55+.45*step(.25,fract(la/18.+uT*.6)));
  float wl=step(.93,h2)*step(.4,h)*ff;col+=vec3(1.,.8,.5)*wl*1.1*(1.-strip);
  float bl=smoothstep(1.6,.2,abs(mod(la,60.)-30.))*step(.5,abs(vL.z));col+=uA2[k]*bl*3.;
  gl_FragColor=vec4(haze(k,col,D,dist,vS),1.);}`;

// наклейки и предметы игры на поверхности трассы
export const padVS = TRACK + /* glsl */`
attribute vec4 iA;attribute vec4 iD; // s, theta, полуширина(м), длина | вкл, вид, сторона объезда, вспышка
varying vec2 vU;varying float vS,vK,vD,vSd,vF;varying vec3 vW;
void main(){float s=relS(iA.x);vec3 P;mat3 B;vec3 pr;if(iD.x<=0.||s<(iD.y>1.5&&iD.y<2.5?-430.:-60.)||s>2100.){gl_Position=vec4(2.,2.,2.,1.);return;}
  float sv=s+position.y*iA.w;if(iD.y>1.5&&iD.y<2.5)sv=max(sv,-24.);frameAt(sv,P,B,pr);float th=iA.y+position.x*iA.z*(iD.y>2.5?max(1.,s/110.):1.)/pr.x;
  float h=.06+position.z;if(iD.y>.5&&iD.y<1.5)h=.06+position.z*(1.+2.2*(1.-iD.x));vec3 w=P+B*surfL(th,h,pr.x);
  vW=w;vU=vec2(position.x,(iD.y>.5&&iD.y<1.5)||iD.y>2.5?position.z:position.y);vS=sv;vK=iD.y;vD=iA.z;vSd=iD.z;vF=iD.x;
  gl_Position=projectionMatrix*viewMatrix*vec4(w,1.);}`;
export const padFS = NOISE + WORLD + /* glsl */`
varying vec2 vU;varying float vS,vK,vD,vSd,vF;varying vec3 vW;
void main(){vec3 D=normalize(vW-uCam);int k=vS>uPoS?1:0;if(k==1&&!thr(D))discard;vec3 c;float a;float fd=smoothstep(2100.,1800.,vS);float op=0.;
  if(vK<.5){ // ускоритель
    float y=vU.y*6.+abs(vU.x)*1.6-uT*5.;float ch=smoothstep(.5,.42,abs(fract(y)-.5)*1.25);float e=smoothstep(.93,.97,abs(vU.x));
    a=(ch*.9*(1.-e)+e+.12)*smoothstep(0.,.08,.5-abs(vU.y));c=mix(vec3(.02,.55,.38),vec3(.12,1.15,.85),ch)*1.5;
  }else if(vK<1.5){ // стена: крупные стрелки показывают свободную сторону
    float y=vU.y/12.;float x=vU.x*vD;float fr=smoothstep(.45,.2,vD-abs(x))+smoothstep(.06,.03,y)+smoothstep(.95,.975,y);fr=min(fr,1.);
    float q=x*vSd*.34-abs(y-.5)*1.5-uT*2.2;float ar=smoothstep(.10,.03,abs(fract(q)-.5)-.17);
    float hex=N4(vec3(x*.9,vU.y*.9-uT,uT*.6)).x;float dis=vF<.999?smoothstep(vF-.12,vF,N4(vec3(x*1.7,vU.y*1.7,3.)).x):0.;
    a=(.30+.14*hex+ar*.75+fr)*(1.-dis);c=mix(vec3(1.2,.02,.05),vec3(1.8,1.6,1.5),ar*.85)*(1.+fr*1.7);c+=vec3(3.,1.,.2)*(vF<.999?smoothstep(.12,.0,abs(N4(vec3(x*1.7,vU.y*1.7,3.)).x-vF)):0.);op=.62;
  }else if(vK<2.5){ // дорожка: заранее закрашенная опасная полоса, стрелки уводят вбок
    float x=vU.x*vD;float al=(vU.y+.5);float ed=smoothstep(.28,.12,vD-abs(x));float near=pow(al,1.3);
    float q=x*vSd*.30-uT*1.8;float yy=fract(al*36.);float ar=smoothstep(.12,.04,abs(fract(q-abs(yy-.5)*1.1)-.5)-.16)*smoothstep(.5,.36,abs(yy-.5));
    float pu=.75+.25*sin(uT*9.-al*18.);a=(.34+.22*near+ar*(.3+.3*near)+ed*.9)*smoothstep(0.,.12,al)*pu;c=mix(vec3(1.15,.015,.05),vec3(1.7,1.5,1.45),ar*.85);op=.95;
  }else{ // маяк
    float g=exp(-vU.x*vU.x*5.);a=g*pow(1.-vU.y/60.,1.4)*(.75+.25*sin(uT*9.));c=vec3(2.6,.10,.14)*1.7;op=.5;}
  gl_FragColor=vec4(c*a*fd,a*fd*op);}`;
export const orbVS = TRACK + /* glsl */`
attribute vec4 iA; // s,theta,вкл,фаза
uniform float uTm;varying vec3 vW,vN;varying float vS;
void main(){float s=relS(iA.x);vec3 P;mat3 B;vec3 pr;if(iA.z<.5||s<-20.||s>1500.){gl_Position=vec4(2.,2.,2.,1.);return;}
  frameAt(s,P,B,pr);float th=iA.y;vec3 up=B*vec3(-sin(th*gKf),cos(th*gKf),0.),rt=B*vec3(cos(th*gKf),sin(th*gKf),0.);
  float a=uTm*3.+iA.w;vec3 q=position;q.xz=mat2(cos(a),-sin(a),sin(a),cos(a))*q.xz;vec3 n=normal;n.xz=mat2(cos(a),-sin(a),sin(a),cos(a))*n.xz;
  vec3 c=P+B*surfL(th,1.15,pr.x);vW=c+rt*q.x+up*q.y-B[2]*q.z;vN=rt*n.x+up*n.y-B[2]*n.z;vS=s;
  gl_Position=projectionMatrix*viewMatrix*vec4(vW,1.);}`;
export const orbFS = WORLD + /* glsl */`
varying vec3 vW,vN;varying float vS;
void main(){vec3 D=normalize(vW-uCam);int k=vS>uPoS?1:0;if(k==1&&!thr(D))discard;vec3 N=normalize(vN);float nv=abs(dot(N,D));
  vec3 c=vec3(.1,.75,1.)*(1.2+4.*pow(1.-nv,2.))+vec3(1.)*pow(nv,6.)*2.+env(k,reflect(D,N),1.)*.5;
  gl_FragColor=vec4(c*smoothstep(1500.,1100.,vS),1.);}`;

// линии скорости и потоки огней
export const lineVS = TRACK + /* glsl */`
attribute vec4 iA,iB; // s,x,y,яркость | цвет/скорость/длина/толщина
uniform float uTm,uPer,uLen,uAsp;varying vec2 vU;varying float vI,vC;uniform float uShV;
void main(){float r=iA.x+iB.y*uTm-uSm;r=r-uPer*floor(r/uPer)-60.;float len=iB.z>0.?iB.z:uLen;
  vec3 P;mat3 B;vec3 pr;float s=r+(position.y)*len;frameAt(s,P,B,pr);vec3 a=P+B*vec3(iA.y,iA.z+pr.x*pr.z,0.);
  frameAt(s+1.,P,B,pr);vec3 b=P+B*vec3(iA.y,iA.z+pr.x*pr.z,0.);
  vec4 ca=projectionMatrix*viewMatrix*vec4(a,1.),cb=projectionMatrix*viewMatrix*vec4(b,1.);
  if(ca.w<.4||cb.w<.4){gl_Position=vec4(2.,2.,2.,1.);return;}
  vec2 d=cb.xy/cb.w-ca.xy/ca.w;d.x*=uAsp;d=normalize(d+1e-6);vec2 n=vec2(-d.y/uAsp,d.x);
  float w=max(iB.w/ca.w*1.4,.0013);ca.xy+=n*position.x*w*ca.w;gl_Position=ca;vU=vec2(position.x,position.y);
  vI=iA.w*smoothstep(uPer-60.,uPer*.6,r)*min(1.,iB.w/ca.w*1.4/.0013)*smoothstep(0.4,6.,ca.w);vC=iB.x;}`;
export const lineFS = WORLD + /* glsl */`
varying vec2 vU;varying float vI,vC;uniform float uAmt;
void main(){vec3 c=vC<.5?vec3(.8,.9,1.):(vC<1.5?uA1[0]:(vC<2.5?uA2[0]:(vC<3.5?vec3(1.,.12,.06):vec3(1.,.9,.7))));
  float a=(1.-vU.x*vU.x)*smoothstep(0.,.25,vU.y)*smoothstep(1.,.6,vU.y)*vI*uAmt;gl_FragColor=vec4(c*a,0.);}`;

export const skyVS = `varying vec2 vP;void main(){vP=position.xy;gl_Position=vec4(position.xy,.99999,1.);}`;
export const skyFS = WORLD + /* glsl */`
varying vec2 vP;uniform mat4 uIVP;uniform float uTun;
void main(){vec4 h=uIVP*vec4(vP,1.,1.);vec3 d=normalize(h.xyz/h.w-uCam);int k=(uPoS<1e8&&thr(d))?1:0;gl_FragColor=vec4(env(k,d,0.),1.);}`;

export const starVS = WORLD + /* glsl */`
attribute vec4 aC;varying vec3 vC;uniform float uPx;
void main(){vec3 d=normalize(position);int k=(uPoS<1e8&&thr(d))?1:0;float vis=k==0?(uEv.w>0.?mix(textureLod(uEnv0,d,0.).a,textureLod(uEnvX,d,0.).a,evM(d,0.)):textureLod(uEnv0,d,0.).a)*(1.-uEvD):textureLod(uEnv1,d,0.).a;
  gl_Position=projectionMatrix*vec4(mat3(viewMatrix)*d*1000.,1.);gl_Position.z=gl_Position.w*.99998;
  float m=aC.w*vis;gl_PointSize=clamp(sqrt(m)*2.1,1.2,6.)*uPx;vC=aC.rgb*m*2.;if(vis<.02)gl_Position=vec4(2.,2.,2.,1.);}`;
export const starFS = `varying vec3 vC;void main(){vec2 p=gl_PointCoord*2.-1.;float r=dot(p,p);gl_FragColor=vec4(vC*exp(-r*4.)*(1.-r),0.);}`;

export const portVS = TRACK + /* glsl */`
uniform float uRs;varying vec2 vU;varying vec3 vW;void main(){vec3 P;mat3 B;vec3 pr;frameAt(uRs,P,B,pr);vU=position.xy;vW=P+B*vec3(position.xy*uPR(),0.)+B[1]*uPY;gl_Position=projectionMatrix*viewMatrix*vec4(vW,1.);}`
  .replace('uPR()', 'uPRad').replace('uniform float uRs;', 'uniform float uRs,uPRad,uPY;');
export const portFS = NOISE + WORLD + /* glsl */`
varying vec2 vU;varying vec3 vW;
void main(){float r=length(vU),a=atan(vU.y,vU.x);vec3 q=vec3(cos(a)*2.,sin(a)*2.,0.);
  float n=ridge(vec3(q.xy*1.6,r*2.-uT*.9)+fbm3(q*1.5+uT*.3,2)*1.2,4);
  float e=abs(r-1.);float ring=.035/(e+.012);float out1=r>1.?exp(-(r-1.)*7.)*pow(n,2.)*7.:exp(-(1.-r)*22.)*pow(n,1.5)*5.;
  float rays=pow(n,3.)*exp(-abs(r-1.)*5.)*3.;
  vec3 c=mix(uA1[0],uA1[1],smoothstep(.9,1.1,r))*(ring*1.4+out1)+vec3(1.)*pow(ring,2.)*.12+uA2[1]*rays;
  float fd=smoothstep(4700.,3000.,uPoS)*smoothstep(1.62,1.3,r);gl_FragColor=vec4(c*fd,0.);}`;

export const roadShadFS = WORLD + /* glsl */`varying vec3 vW;varying vec4 vS;varying float vHs;void main(){vec3 V0=uCam-vW;float dist=length(V0);vec3 D=-V0/dist;int k=vS.x>uPoS?1:0;if(k==1&&!thr(D))discard;if(uWk[k]<12.5||uWk[k]>14.5||vHs<2.||abs(vS.z)>10.5||vS.x<-uBk0)discard;float a=.70*smoothstep(2.,8.,vHs)*smoothstep(2600.,1700.,dist);gl_FragColor=vec4(vec3(.0035,.0042,.0065)*a,a);}`.replace('uBk0','2500.');
