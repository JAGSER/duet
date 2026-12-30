// Ледяной спутник: снег и синий лёд, обрывы, пещеры, гейзеры
import { NOISE, TRACK, WORLD } from './glsl.js';
import { DEEP } from './deep.js';
// текстура снега: нормаль xy, высота, трещины; рисуется один раз, повторяется без швов
export const snowFS = /* glsl */`varying vec2 vUv;
vec4 hs(vec2 p,float s){vec4 q=fract(vec4(p.xyxy)*vec4(.1031,.1030,.0973,.1099)+s*.131);q+=dot(q,q.wzxy+33.33);return fract((q.xxyz+q.yzzw)*q.zywx);}
float vn(vec2 p,vec2 P,float s){vec2 i=floor(p),f=p-i;f=f*f*f*(f*(f*6.-15.)+10.);float a=hs(mod(i,P),s).x,b=hs(mod(i+vec2(1,0),P),s).x,c=hs(mod(i+vec2(0,1),P),s).x,d=hs(mod(i+1.,P),s).x;return mix(mix(a,b,f.x),mix(c,d,f.x),f.y);}
float edge(vec2 u,float P,float s,float wd){vec2 p=u*P+vec2(vn(u*P*3.,vec2(P*3.),s+4.)-.5,vn(u*P*3.,vec2(P*3.),s+5.)-.5)*.35,i=floor(p);float a=9.,b=9.;for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){vec2 c=i+vec2(x,y);vec2 q=c+hs(mod(c,P),s).xy;float d=length(p-q);if(d<a){b=a;a=d;}else if(d<b)b=d;}return exp(-pow((b-a)/wd,2.));}
float H(vec2 u,out float ck){float h=0.,a=.5;vec2 P=vec2(5.,9.);for(int i=0;i<7;i++){float n=vn(u*P+float(i)*vec2(3.7,1.3),P,float(i)+1.);h+=a*(i<4?1.-abs(n*2.-1.):n);P*=2.;a*=.52;}h*=.030;
  float e1=edge(u,4.,21.,.045),e2=edge(u,11.,22.,.05),e3=edge(u,29.,23.,.06);ck=clamp(e1+e2*.6*step(.45,vn(u*6.,vec2(6.),31.))+e3*.35*step(.6,vn(u*9.,vec2(9.),32.)),0.,1.);
  h+=(exp(-pow((sqrt(-log(max(e1,1e-6)))-1.5)/.6,2.))*.010-e1*.012);h-=e2*.004;
  vec2 p=u*90.,i=floor(p);for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){vec2 c=i+vec2(x,y);vec4 r=hs(mod(c,90.),9.);if(r.w>.10)continue;float R=.10+.30*r.z*r.z;float d=length(p-c-vec2(.3)-r.xy*.4)/R;h+=sqrt(max(1.-d*d,0.))*R/90.*.9;}return h;}
void main(){float a,b;vec2 e=vec2(1./2048.,0.);float h=H(vUv,a),hx=H(vUv+e,b),hy=H(vUv+e.yx,b);vec2 g=vec2(h-hx,h-hy)/e.x;vec3 n=normalize(vec3(g*1.0,1.));gl_FragColor=vec4(n.xy*.5+.5,clamp(h*11.,0.,1.),a);}`;

// сканы настоящего рельефа: xy нормаль, z высота вместе с затенением щелей
export const SCAN = /* glsl */`uniform sampler2D uI1,uI2,uSn;uniform vec2 uGO;
vec4 tri(sampler2D t,vec3 p,vec3 n,float k){vec3 w=abs(n);w*=w;w*=w;w*=w;w/=w.x+w.y+w.z;w=max(w-.06,0.);w/=w.x+w.y+w.z;p*=k;vec3 dx=dFdx(p),dy=dFdy(p);vec4 r=vec4(0);
  if(w.x>0.){vec3 a=textureGrad(t,p.zy,dx.zy,dy.zy).rgb;r+=vec4(0.,a.y*2.-1.,a.x*2.-1.,a.z)*w.x;}if(w.z>0.){vec3 a=textureGrad(t,p.xy,dx.xy,dy.xy).rgb;r+=vec4(a.x*2.-1.,a.y*2.-1.,0.,a.z)*w.z;}if(w.y>0.){vec3 a=textureGrad(t,p.xz,dx.xz,dy.xz).rgb;r+=vec4(a.x*2.-1.,0.,a.y*2.-1.,a.z)*w.y;}return r;}
`;
// море: до двух участков, начало и конец по земле; vr клетки льдин
const SEA = /* glsl */`uniform vec4 uSea[2];
float seaD(vec2 p){float d=1e5;for(int i=0;i<2;i++){vec4 s=uSea[i];vec2 ab=s.zw-s.xy;float l=dot(ab,ab);if(l<1.)continue;float t=clamp(dot(p-s.xy,ab)/l,0.,1.);d=min(d,length(p-s.xy-ab*t));}return d;}
vec2 h22(vec2 p){vec3 q=fract(vec3(p.xyx)*vec3(.1031,.1030,.0973));q+=dot(q,q.yzx+33.33);return fract((q.xx+q.yz)*q.zy);}
// расстояние до края льдины в метрах и её случайное число
vec2 floe(vec2 p,float C){p/=C;vec2 i=floor(p),f=p-i,mr=vec2(0),mg=vec2(0);float md=9.;for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){vec2 g=vec2(x,y),r=g+.12+.76*h22(i+g)-f;float d=dot(r,r);if(d<md){md=d;mr=r;mg=g;}}float e=9.;for(int y=-2;y<=2;y++)for(int x=-2;x<=2;x++){vec2 g=mg+vec2(x,y),r=g+.12+.76*h22(i+g)-f;if(dot(mr-r,mr-r)>1e-5)e=min(e,dot(.5*(mr+r),normalize(r-mr)));}return vec2(e*C,h22(i+mg+7.3).x);}
`;
export const landFS = NOISE + WORLD + DEEP + SCAN + SEA + /* glsl */`varying vec3 vW;uniform sampler2D uSoil;
void main(){vec3 V0=uCam-vW;float dist=length(V0);vec3 V=V0/dist,D=-V;int k=(uPoS<1e8&&thr(D)&&dist>uPoS*.9)?1:0;if(abs(uWk[k]-14.)>.5)discard;vec2 p=vW.xz+uGO;
  float nr=smoothstep(300.,50.,dist),md=smoothstep(3800.,700.,dist);vec3 S=uSun[k],H=normalize(S+V);vec3 am=env(k,vec3(0.,1.,0.),7.)*uAmb[k]+vec3(.030,.062,.092);
  // вода и льдины
  float px=max(length(dFdx(p)),length(dFdy(p)));float sd=seaD(p),sw=sd<900.?smoothstep(500.,440.,sd+(N4(vec3(p*.011,2.)).x-.5)*150.+(N4(vec3(p*.05,5.)).x-.5)*40.):0.,fl=1.,rim=0.,und=0.;
  if(sw>.001){vec2 wq=p+(vec2(N4(vec3(p*.06,1.)).x,N4(vec3(p*.06,4.)).x)-.5)*16.+(vec2(N4(vec3(p*.21,1.)).x,N4(vec3(p*.21,4.)).x)-.5)*4.;vec2 a=floe(wq,74.),b=floe(wq*1.0+31.,23.);float edge=smoothstep(.0,1.,sd/470.);
    float ga=a.x-4.-14.*a.y*(1.-edge*.6),gb=b.x-1.6-4.*b.y;bool ha=a.y>.52-.42*edge*edge,hb=b.y>.60-.3*edge;float da=ha?ga:-30.,db=hb?gb:-30.;if(a.x<5.)da=min(da,ga);float d=max(da,db);float aa=.12+.8*px;fl=max(smoothstep(-aa,aa,d),1.-sw);rim=smoothstep(2.6,.2,abs(d-.6))*sw/(1.+px*.4);und=smoothstep(-9.,0.,d)*(1.-smoothstep(-.2,.4,d));}
  vec3 col=vec3(0);
  if(fl<.999){float tm=uT*.9;vec2 w1=N4(vec3(p*.045+tm*.05,tm*.25)).yz-.5,w2=N4(vec3(p*.17-tm*.12,tm*.4+5.)).yz-.5,w3=N4(vec3(p*.62+tm*.2,tm*.7+9.)).yz-.5;vec2 g=w1*.16+w2*.13*md+w3*.11*nr;g/=1.+px*.12;vec3 N=normalize(vec3(g.x,1.,g.y));vec3 R=reflect(D,N);R.y=abs(R.y);float F=.02+.98*pow(1.-max(dot(N,V),0.),5.);
    vec3 deep=vec3(.0015,.012,.020)*(uSunC[k]*.5+1.);vec3 wc=mix(deep,vec3(.02,.30,.36)*(uSunC[k]*.22+am*1.4),und*.85);col=wc*(1.-F)+env(k,R,1.+dist*.0012)*F+uSunC[k]*pow(max(dot(R,S),0.),420.)*6.*(.25+.75*nr);}
  if(fl>.001){
    vec3 a=texture2D(uSn,p/41.).rgb,b=texture2D(uSn,mat2(.8,.6,-.6,.8)*p/173.+.37).rgb,c=texture2D(uSn,mat2(.28,-.96,.96,.28)*p/11.).rgb,i2=texture2D(uI2,mat2(.6,-.8,.8,.6)*p/390.).rgb;vec4 q=texture2D(uSoil,mat2(.8,.6,-.6,.8)*p/1170.+.37);
    float m=N4(vec3(p*.0023,4.)).x*.6+N4(vec3(p*.0091,9.)).x*.28+N4(vec3(p*.036,2.)).x*.12;m+=(i2.z-.5)*.10*md;float ic=smoothstep(.600,.640,m)*(1.-sw);
    vec2 n=(a.xy*2.-1.)*1.25*md+(b.xy*2.-1.)*1.0+(c.xy*2.-1.)*.8*nr+(i2.xy*2.-1.)*.85;vec3 N=normalize(vec3(n.x*(1.-ic*.92),1.05,n.y*(1.-ic*.92)));float nl=max(dot(N,S),0.),cr=q.w*(1.-ic);
    float oc=mix(1.,.55+.6*b.z,.8)*mix(1.,.7+.4*a.z,md);vec3 sn=(.64+.10*(i2.z-.5))*(vec3(.98,.988,1.)*nl*uSunC[k]*.95*mix(.75,1.,oc)+vec3(.60,.86,1.)*am*1.55*oc+vec3(.05,.17,.21)*uSunC[k]*.17*(1.-nl));
    
#ifndef MOB
    if(nr>.01){vec3 sp=N4(vec3(p*3.1,1.)).yzw-.5;sn+=uSunC[k]*pow(max(dot(normalize(N+sp*1.5),H),0.),90.)*.55*nr*(1.-ic);}
#endif
    sn=mix(sn,vec3(.055,.26,.32)*(nl*uSunC[k]*.5+am*2.),cr*.75);
    if(ic>.002){vec3 dr=vec3(D.x,D.z,-D.y)/1.31;vec2 pz=dr.xy/max(dr.z,.30);vec3 f1=texture2D(uI1,(p+pz*.5)/64.).rgb,f2=texture2D(uI1,(p.yx+pz.yx*3.)/150.).rgb;vec3 di=deepIce(p,dr,.02*dist/60.,uSunC[k]*.55*max(S.y,0.),am*1.6);di+=(vec3(.30,.52,.58)*pow(1.-f1.z,3.)*.9+vec3(.03,.26,.30)*smoothstep(.35,.9,f2.z)*.7)*(uSunC[k]*.22+am);float F=.03+.97*pow(1.-max(V.y,0.),5.);vec3 R=reflect(D,normalize(vec3(n.x*.07,1.,n.y*.07)));di=di*(1.-F)+env(k,R,2.2)*F*.9+uSunC[k]*pow(max(dot(R,S),0.),260.)*2.5;di=mix(di,sn,smoothstep(.62,.8,b.z)*.45);sn=mix(sn,di,ic);}
    sn=mix(sn,mix(vec3(.10,.55,.62),vec3(.55,.85,.92),nl)*(uSunC[k]*.30+am),rim*.6);col=mix(col,sn,fl);}
  col=mix(col,env(k,normalize(vec3(D.x,-.012,D.z)),1.),smoothstep(3400.,6400.,dist));gl_FragColor=vec4(col,1.);}`;

// обрывы, глыбы, арки, пещера, горы. aU.z: 0 лёд, 2 изнутри пещеры, 3 опора, 4 гора
export const iceFS = NOISE + WORLD + SCAN + /* glsl */`uniform float uGY;
varying vec3 vW,vN,vO,vF,vL;varying float vS,vSd,vH;varying vec4 vU;
void main(){vec3 V0=uCam-vW;float dist=length(V0);vec3 V=V0/dist,D=-V;int k=vS>uPoS?1:0;if(k==1&&!thr(D))discard;vec3 Ng=normalize(vN);if(dot(Ng,V)<0.)Ng=-Ng;
  float hg=vW.y-uGY;float cv=step(1.5,vU.z)*step(vU.z,2.5),mt=step(3.5,vU.z);vec3 p=vec3(vW.x+uGO.x,hg,vW.z+uGO.y);float lo=smoothstep(1500.,240.,dist),nr=smoothstep(130.,20.,dist);
  vec4 A=tri(uI1,p,Ng,mix(1./78.,1./260.,mt)),B=tri(uI2,p.yzx.zxy+17.,Ng,mix(1./30.,1./64.,mt));
#ifdef MOB
  vec4 C=vec4(0.,0.,0.,.5);float lb=N4(p*.021).x;
#else
  vec4 C=nr>.01?tri(uI1,p+5.,Ng,1./9.5):vec4(0.,0.,0.,.5);float lb=N4(p*.017).x*.65+N4(p*.05+9.).x*.35;
#endif

  float h=A.w*.60+B.w*.40;vec3 N=normalize(Ng+A.xyz*1.25+B.xyz*(.35+.60*lo)+C.xyz*.45*nr);h=clamp(h+(C.w-.5)*.22*nr,0.,1.);
  vec3 S=uSun[k];float nl=dot(N,S),l=max(nl,0.)*smoothstep(-.25,.15,dot(Ng,S)),wr=clamp(nl*.5+.5,0.,1.);
  float t=clamp(h*1.15+(lb-.5)*.7,0.,1.);
  vec3 ic=mix(vec3(.010,.115,.180),vec3(.105,.40,.50),smoothstep(.08,.45,t));ic=mix(ic,vec3(.46,.66,.75),smoothstep(.42,.95,t));
  vec3 am=env(k,N,6.)*uAmb[k]+vec3(.030,.075,.110)*(.75+.25*N.y);float ao=(.40+.60*smoothstep(-2.,16.,hg))*mix(.45,1.1,smoothstep(.05,.6,h));vec3 col;
  if(cv>.5){float th=smoothstep(.20,.95,t),up=max(-Ng.y,0.);vec3 g=mix(vec3(.004,.055,.095),vec3(.10,.60,.74),th*th)+vec3(.45,.72,.76)*pow(th,5.)*.55;col=g*g*uSunC[k]*(.115+.27*up)*(.35+.95*max(dot(N,V),0.));vec3 R=reflect(D,N);float F=.03+.6*pow(1.-max(dot(N,V),0.),5.);col+=mix(vec3(.02,.16,.20)*uSunC[k]*.3,env(k,R,4.),.2)*F+uA1[k]*.05*pow(1.-max(dot(N,V),0.),3.);
    
#ifndef MOB
  float cs=pow(max(1.-abs(N4(p*.09+3.).x*2.-1.),0.),7.);col+=vec3(.20,.75,.95)*cs*th*.10;
#endif

  }else{float sn=smoothstep(.52,.74,Ng.y+(h-.5)*.55+(lb-.5)*.4)*(1.-.0*mt);sn=max(sn,smoothstep(6.,.0,hg-(h-.35)*9.)*.80*(1.-mt));if(vU.z>2.5&&vU.z<3.5)sn*=.6;
    col=ic*(uSunC[k]*l*.80*mix(.42,1.08,smoothstep(.10,.75,h))+am*2.5*ao);vec3 ss=mix(vec3(.02,.24,.30),vec3(.12,.40,.46),t)*uSunC[k]*(.05+.22*wr*wr)*mix(1.15,.55,h);col+=ss*ao;vec3 H=normalize(S+V);float gl=mix(.55,.12,smoothstep(.4,.9,t));col+=uSunC[k]*pow(max(dot(N,H),0.),70.)*gl*step(0.,nl)*(1.-sn);vec3 R=reflect(D,N);col+=env(k,R,3.2)*(.03+.40*pow(1.-max(dot(N,V),0.),5.))*ao*(1.-sn);
    if(sn>.003){vec3 w=tri(uSn,p,Ng,1./37.).xyz;vec3 M=normalize(Ng+w*.9+A.xyz*mix(.45,1.15,mt)+B.xyz*.5*mt*lo);float sl=max(dot(M,S),0.);vec3 sc=(.50+.20*h)*(vec3(.98,.988,1.)*uSunC[k]*sl*.95+vec3(.60,.86,1.)*am*1.6*ao+vec3(.05,.17,.21)*uSunC[k]*.13);col=mix(col,sc,sn);}
  }
  col=mix(col,env(k,normalize(vec3(D.x,max(D.y,-.012),D.z)),1.),smoothstep(2650.,3600.,vS));gl_FragColor=vec4(col,1.);}`;

// ---- брызги: 24 всплеска в наборе, у каждого своя дуга и своя картинка из тысяч капель. iC: высота, размер, разлёт. iB: x вид (0 гейзер, 1 всплеск, 2 снегопад со скалы), y сдвиг вперёд, z сколько секунд бьёт
export const jetVS = TRACK + /* glsl */`uniform vec3 uCam,uSun[2];attribute vec4 iA,iB,aU;attribute vec3 iC;attribute float iF;varying vec2 vU;varying vec3 vW;varying float vS,vA,vM,vD,vE;varying vec2 vQ;
float hh(float n){return fract(sin(n)*43758.5453);}
void main(){float s=relS(iA.x),t=(iF-s)/430.;gl_Position=vec4(2.,2.,2.,1.);vS=s;vA=0.;if(t<0.||s<-uBk-60.||s>3300.||iC.x<=0.)return;float md=iB.x,sd=iA.w*91.7+aU.x*317.3,bu=step(.5,md)*step(md,1.5),fa=step(1.5,md);
  float G=fa>.5?7.:24.,v0=sqrt(2.*G*iC.x),lf=fa>.5?sqrt(2.*iC.x/G):2.*v0/G*(.55+.45*hh(sd)),ph=hh(sd+1.7)*(bu>.5?iB.z:lf),k=bu>.5?0.:floor((t-ph)/lf),ag=t-ph-k*lf;if(ag<0.||ag>lf||t-ag>iB.z)return;sd+=k*7.77;
  float a=6.2832*hh(sd+2.),q=hh(sd+3.),mist=step(.74,aU.y),pw=fa>.5?0.:(.40+.60*sqrt(hh(sd+4.)))*(1.-.22*mist);vec3 v=vec3(cos(a),0.,sin(a))*iC.z*sqrt(q)*v0*.5;v.y=v0*pw*(1.-.25*q*iC.z);if(fa>.5)v=vec3(cos(a)*1.6,0.,sin(a)*1.6);
  vec3 P;mat3 B;vec3 pr;frameAt(s,P,B,pr);vec3 r=normalize(vec3(B[0].x,0.,B[0].z)),f=vec3(r.z,0.,-r.x);vec3 c=P+r*iA.y+f*iB.y+vec3(0.,iA.z,0.);if(fa>.5)c+=f*(hh(sd+5.)-.5)*iC.z;
  float dr=1./(1.+ag*.10);vec3 pos=c+vec3(v.x,0.,v.z)*ag*dr+vec3(0.,v.y*ag-.5*G*ag*ag,0.);vec3 ve=vec3(v.x*dr,v.y-G*ag,v.z*dr);if(fa<.5&&pos.y<c.y-6.)return;
  vec4 vp=viewMatrix*vec4(pos,1.);float z=-vp.z;if(z<2.)return;float sp=length(ve);vec2 ax=(mat3(viewMatrix)*vec3(v.x*1.6,max(v.y,v0*.25)+.01,v.z*1.6)).xy;ax=normalize(ax+vec2(0.,1e-3));ax=normalize(mix(ax,vec2(-ax.y,ax.x),(hh(sd+7.)-.5)*(mist>.5?6.:.35)));
  float u=ag/lf,w=iC.y*(1.7+2.6*hh(sd+6.))*(.45+.55*min(ag*.9,2.4))*(mist>.5?1.45:1.),ln=w*(mist>.5?1.:1.12+sp*.007);vp.xy+=vec2(-ax.y,ax.x)*position.x*w+ax*position.y*ln;
  float id=floor(hh(sd+8.)*(mist>.5?4.:12.))+(mist>.5?0.:4.);vec2 cl=vec2(mod(id,4.),floor(id/4.)),e=position.xy,sv=(mat3(viewMatrix)*uSun[0]).xy;vQ=vec2(dot(sv,vec2(-ax.y,ax.x)),dot(sv,ax));if(hh(sd+9.)>.5){e.x=-e.x;vQ.x=-vQ.x;}vU=(cl+.5+e*.492)/4.;
  vM=mist;vW=uCam+transpose(mat3(viewMatrix))*vp.xyz;vD=dot(normalize(vec3(pos.x-c.x,1.+iC.x*.02,pos.z-c.z)),uSun[0]);vE=u;vA=smoothstep(0.,.05,u)*smoothstep(1.,.70,u)*(mist>.5?.42:1.)*smoothstep(w*.5+2.,w*1.8+14.,z)*smoothstep(3300.,2500.,s);gl_Position=projectionMatrix*vp;}`;
export const jetFS = NOISE + WORLD + /* glsl */`uniform sampler2D uSpr;uniform float uGY;varying vec2 vU;varying vec3 vW;varying float vS,vA,vM,vD,vE;varying vec2 vQ;
void main(){float x=texture2D(uSpr,vU).r;float al=vM>.5?x*smoothstep(vE*.5,vE*.5+.5,x+.12):smoothstep(vE*.16,.62+vE*.2,x);al*=vA*smoothstep(.2,9.,vW.y-uGY);if(al<.004)discard;vec3 V0=uCam-vW;float dist=length(V0);vec3 D=-V0/dist;int k=vS>uPoS?1:0;float x1=textureLod(uSpr,vU,3.5).r,x2=textureLod(uSpr,vU+vQ*.018,3.5).r,rl=clamp(.5+(x1-x2)*2.4,0.,1.);if(k==1&&!thr(D))discard;
  float bk=pow(max(dot(D,uSun[k]),0.),6.),sh=smoothstep(-.7,.9,vD)*.55+rl*.45;vec3 c=mix(vec3(.30,.52,.64),vec3(.95,.985,1.),smoothstep(.15,.8,sh))*(uSunC[k]*(.035+.30*sh*sh+.05*x+.35*bk)+vec3(.05,.10,.13));gl_FragColor=vec4(c*al,al);}`;

// ---- обитатели океана, свои, не земные. Время t идёт по расстоянию до места: iF минус s
// змей: длинное тело всё время скользит по одной и той же кривой с несколькими горбами над водой. iC: длина, высота главного горба, размах изгиба. iB: x,y куда ползёт, z сдвиг вперёд, w фаза
const CRE = /* glsl */`attribute vec4 iA,iB,aU;attribute vec3 iC;attribute float iF;varying vec3 vW,vN,vL;varying vec4 vU;varying float vS,vSd,vT;`;
export const serpVS = TRACK + CRE + /* glsl */`
float hump(float u,float c,float w){u=(u-c)/w;return exp(-u*u);}
vec3 path(float u){float p=iB.w;return vec3(u,-17.+(iC.y+17.)*hump(u,0.,60.)+(iC.y*.42+17.)*hump(u,-178.-20.*sin(p),36.)+(iC.y*.60+17.)*hump(u,196.+24.*cos(p),46.)+(iC.y*.22+17.)*hump(u,318.,30.),iC.z*(sin(u*.0135+p)-sin(p))+iC.z*.35*sin(u*.031+p*2.)-iC.z*.35*sin(p*2.));}
void main(){float s=relS(iA.x),t=(iF-s)/430.;gl_Position=vec4(2.,2.,2.,1.);if(t<-2.||s<-uBk-200.||s>3300.||iC.x<=0.)return;vec3 P;mat3 B;vec3 pr;frameAt(s,P,B,pr);vec3 r=normalize(vec3(B[0].x,0.,B[0].z)),f=vec3(r.z,0.,-r.x);vec3 c=P+r*iA.y+f*iB.z+vec3(0.,iA.z,0.);
  vec3 d=normalize(r*iB.x+f*iB.y),e=vec3(-d.z,0.,d.x),up=vec3(0.,1.,0.);vec3 q=position;float u=30.*t-70.-q.x*iC.x*.74;vec3 p0=path(u),p1=path(u+2.),T0=normalize(p1-p0);vec3 T=d*T0.x+up*T0.y+e*T0.z;vec3 S=normalize(cross(T,up)),U=cross(S,T);float ro=.35*sin(u*.02+iB.w*3.)+.2*sin(t*.7);vec3 U2=U*cos(ro)+S*sin(ro),S2=S*cos(ro)-U*sin(ro);
  float k=iC.x;if(aU.z>.5&&aU.z<1.5)q.y+=abs(aU.y)*(.012*sin(q.x*70.-t*3.6)+.006*sin(q.x*31.+t*2.));if(aU.z>1.5&&aU.z<2.5)q.z+=aU.y*.010*sin(q.x*52.-t*2.4);if(aU.z>2.5)q.yz*=1.+aU.y*(.30+.30*sin(t*1.3+iA.w*9.));
  vec3 w=c+d*p0.x+up*p0.y+e*p0.z+(U2*q.y+S2*q.z)*k;vN=-T*normal.x+U2*normal.y+S2*normal.z;vW=w;vL=position;vU=aU;vS=s;vSd=iA.w;vT=t;gl_Position=projectionMatrix*viewMatrix*vec4(w,1.);}`;
// парящий: кружит над водой, плавники идут волной от головы к хвосту. iC: длина, скорость, радиус круга. iB: x начальный угол, y сторона кружения, z сдвиг вперёд, w темп взмахов
export const glidVS = TRACK + CRE + /* glsl */`
void main(){float s=relS(iA.x),t=(iF-s)/430.+iA.w*40.;gl_Position=vec4(2.,2.,2.,1.);if(s<-uBk-200.||s>3300.||iC.x<=0.)return;vec3 P;mat3 B;vec3 pr;frameAt(s,P,B,pr);vec3 r=normalize(vec3(B[0].x,0.,B[0].z)),f=vec3(r.z,0.,-r.x),up=vec3(0.,1.,0.);
  float a=iB.x+iB.y*t*iC.y/iC.z,sd=iA.w*50.,ca=cos(a),sa=sin(a);vec3 c=P+r*(iA.y+ca*iC.z)+f*(iB.z+sa*iC.z)+up*(iA.z+iC.x*(.34*sin(t*.43+sd)+.14*sin(t*.9+sd*2.)));vec3 T=normalize((-r*sa+f*ca)*iB.y+up*(.20*cos(t*.43+sd)));
  vec3 S=normalize(cross(T,up)),U=cross(S,T);float ro=iB.y*(.20+22./iC.z)+.16*sin(t*.6+sd*3.);vec3 U2=U*cos(ro)+S*sin(ro),S2=S*cos(ro)-U*sin(ro);vec3 q=position,n=normal;float gl=smoothstep(-.3,.5,sin(t*.37+sd*5.)),am=mix(.35,1.,gl);
  if(aU.z>.5&&aU.z<1.5){float y=abs(aU.y),h=t*iB.w-aU.w*.62+sd,sg=sign(aU.y);q.y+=.15*pow(y,1.35)*am*sin(h-y*1.1)+.05*y*y;n=normalize(n-vec3(0.,0.,sg*.9*pow(y,.35)*am*sin(h-y*1.1)));}
  if(aU.z>1.5){float y=aU.y;q.y+=.055*y*sin(q.x*6.5-t*2.1+sd+aU.w)+.02*y*sin(q.x*15.-t*3.7);q.z+=.050*y*sin(q.x*5.-t*1.5+aU.w*2.);}
  q.y+=.022*sin(q.x*5.-t*iB.w*.8+sd);vec3 w=c+(-T*(q.x-.4)+U2*q.y+S2*q.z)*iC.x;vN=-T*n.x+U2*n.y+S2*n.z;vW=w;vL=position;vU=aU;vS=s;vSd=iA.w;vT=t;gl_Position=projectionMatrix*viewMatrix*vec4(w,1.);}`;
// прыгун: выныривает и уходит обратно по дуге, у каждого свой поворот вокруг оси. iC: длина, высота, половина дуги. iB: x,y куда, z сдвиг вперёд, w сколько оборотов
export const leapVS = TRACK + CRE + /* glsl */`
void main(){float s=relS(iA.x),t=(iF-s)/430.;gl_Position=vec4(2.,2.,2.,1.);if(t<-.6||t>14.||s<-uBk-200.||s>3300.||iC.x<=0.)return;vec3 P;mat3 B;vec3 pr;frameAt(s,P,B,pr);vec3 r=normalize(vec3(B[0].x,0.,B[0].z)),f=vec3(r.z,0.,-r.x),up=vec3(0.,1.,0.);vec3 c=P+r*iA.y+f*iB.z+vec3(0.,iA.z,0.);
  float L=iC.x,H=iC.y,W=iC.z,R=(W*W+H*H)/(2.*H),a0=acos(clamp((R-H)/R,-1.,1.)),sd=iA.w*50.;vec3 d=normalize(r*iB.x+f*iB.y),e=vec3(-d.z,0.,d.x);vec3 q=position,n=normal;
  if(aU.z>.5&&aU.z<1.5){float y=abs(aU.y),h=t*2.3-aU.w*.8+sd,sg=sign(aU.y);q.y+=.10*pow(y,1.35)*sin(h-y*1.1)+.03*y*y;n=normalize(n-vec3(0.,0.,sg*.7*pow(y,.35)*sin(h-y*1.1)));}
  if(aU.z>1.5&&aU.z<2.5){float y=aU.y;q.y+=.045*y*sin(q.x*7.-t*2.7+aU.w);q.z+=.035*y*sin(q.x*5.-t*2.+aU.w*2.);}if(aU.z>2.5)q.yz*=1.+aU.y*(.35+.35*sin(t*1.5+sd));
  float ph=clamp(-a0-.05+(44.*t-q.x*L)/R,-2.8,2.8),sw=.06*L*sin(q.x*3.2-t*1.6+sd)*q.x;vec3 T=d*cos(ph)-up*sin(ph),U=d*sin(ph)+up*cos(ph),S=cross(T,U);float ro=iB.w*(ph+a0)+.25*sin(t*.9+sd);vec3 U2=U*cos(ro)+S*sin(ro),S2=S*cos(ro)-U*sin(ro);
  vec3 w=c+d*R*sin(ph)+up*(R*cos(ph)+H-R)+e*sw+(U2*q.y+S2*q.z)*L;vN=-T*n.x+U2*n.y+S2*n.z;vW=w;vL=position;vU=aU;vS=s;vSd=iA.w;vT=t;gl_Position=projectionMatrix*viewMatrix*vec4(w,1.);}`;
// полупрозрачная кожа, внутри видны тёмные органы и бегущий свет. aU.z: 0 тело, 1 плавник, 2 гребень или лента, 3 лепестки пасти
export const creFS = NOISE + WORLD + /* glsl */`uniform sampler2D uI2;varying vec3 vW,vN,vL;varying vec4 vU;varying float vS,vSd,vT;
void main(){vec3 V0=uCam-vW;float dist=length(V0);vec3 V=V0/dist,D=-V;int k=vS>uPoS?1:0;if(k==1&&!thr(D))discard;vec3 N=normalize(vN);if(dot(N,V)<0.)N=-N;float body=step(vU.z,.5),fin=1.-body;vec3 S=uSun[k];
#ifdef SERP
  float X=vL.x*46.;const float SG=26.;
#else
  float X=vL.x*7.;const float SG=9.;
#endif
  vec2 uv=body>.5?vec2(X*.5,vU.y*2.):vec2(X*.6,vU.y*1.4+vU.w*.37);vec3 a=texture2D(uI2,uv*.55).rgb,b=texture2D(uI2,uv*1.9).rgb;vec2 g=(a.xy*2.-1.)*.40+(b.xy*2.-1.)*.30;vec3 T1=normalize(cross(N,vec3(.3,1.,.2))),T2=cross(N,T1);N=normalize(N+T1*g.x+T2*g.y);
  float nv=max(dot(N,V),0.),nl=max(dot(N,S),0.),bk=pow(max(dot(D,S),0.),3.),wr=max(dot(N,S)*.5+.5,0.);vec3 am=env(k,N,5.)*uAmb[k]+vec3(.03,.05,.08);

#ifdef LEAP
  vec3 A=vec3(1.25,.62,.16),A2=vec3(.06,.62,.78),M0=vec3(.012,.045,.060),M1=vec3(.05,.17,.20),Q=vec3(.03,.12,.14);
#else
  vec3 A=vec3(1.15,.34,.62),A2=vec3(.42,.30,1.15),M0=vec3(.035,.045,.095),M1=vec3(.17,.16,.30),Q=vec3(.12,.10,.22);
#endif
  float pu=pow(.5+.5*sin(vL.x*SG-vT*3.1),3.);vec3 c;
  if(body>.5){float in1=smoothstep(.05,1.,max(dot(normalize(vN)*sign(dot(vN,V)),V),0.)*.75+nv*.25);vec3 skin=mix(M0*2.2+vec3(.03,.05,.06),M1*1.2+vec3(.12,.19,.20),a.z);float org=smoothstep(.45,.75,N4(vec3(X*.42,vU.w*1.6,vSd*9.)).x);vec3 deep=mix(Q,M0*.8,org);vec3 al=mix(skin,deep,in1*.78);
    c=al*(uSunC[k]*nl*.85+am*2.1)+Q*uSunC[k]*(.05+.20*wr*wr)*(1.-.5*in1);c+=(A*pu*1.0+A2*.35)*in1*smoothstep(.55,.8,N4(vec3(X*.9,vU.w*2.4,vSd*5.+3.)).x)*1.3;
    float sg=abs(fract(X*1.05)-.5);c*=1.-.35*smoothstep(.10,.02,sg)*smoothstep(.2,.7,nv);c+=mix(A2,A,pu)*smoothstep(.10,.0,abs(vU.w-.05))*(.18+1.1*pu)*smoothstep(.5,.15,sg);}
  else{float y=abs(vU.y),ve=pow(1.-abs(sin((vU.x*5.+vU.w*1.7+y*.8)*3.1416)),6.);vec3 base=mix(M0,M1,y*.6+a.z*.4);c=base*(uSunC[k]*(.10+.34*wr+.55*bk)+am*1.3);c+=Q*1.6*uSunC[k]*pow(max(dot(-N,S),0.),1.5)*.35;c*=1.-.40*ve;c+=mix(A2,A,y)*(smoothstep(.86,.99,y)*.60+ve*(.06+.40*pu)*(1.-.5*y));if(vU.z>2.5)c+=A*(1.-y)*(1.-y)*1.5;}
  vec3 R=reflect(D,N);float F=.04+.96*pow(1.-nv,5.);c+=env(k,R,2.2)*F*.65+uSunC[k]*pow(max(dot(R,S),0.),60.)*.55*body;gl_FragColor=vec4(haze(k,c,D,dist,min(vS,1700.)),1.);}`;

// ---- кристаллы: гранёные, со светом внутри. aU: x расстояние до ребра, y высота вдоль
export const cryFS = NOISE + WORLD + SCAN + /* glsl */`varying vec3 vW,vN,vO,vF,vL;varying float vS,vSd,vH;varying vec4 vU;
void main(){vec3 V0=uCam-vW;float dist=length(V0);vec3 V=V0/dist,D=-V;int k=vS>uPoS?1:0;if(k==1&&!thr(D))discard;vec3 N=normalize(vN),Nl=normalize(vL);if(dot(N,V)<0.)N=-N;float hu=fract(vSd*7.31);vec3 A=hu<.72?vec3(.05,.62,.95):hu<.90?vec3(.12,.34,1.05):vec3(.40,.26,1.05);
  // трещины и облака внутри: снимок льда на двух глубинах со сдвигом по взгляду
  vec3 rf=refract(D,N,.76);vec4 a=tri(uI1,vO*.9+rf*1.2+vSd*7.,Nl,1./7.),b=tri(uI2,vO*.9+rf*3.4+vSd*13.,Nl,1./13.);float nv=max(dot(N,V),0.),fr=pow(1.-nv,3.),cr=smoothstep(.42,.08,a.w),cl=smoothstep(.35,.85,b.w);
  float gw=.75+.25*sin(uT*1.1+vSd*40.),bs=1.-clamp(vU.y,0.,1.);vec3 hot=mix(A,vec3(1.),.62);
  vec3 col=A*(.10+.95*bs*bs*gw+.55*cl*(.4+.6*bs))+hot*(cr*.45+.85*bs*bs*bs*cl*gw);col*=1.05+1.25*nv;
  col+=hot*smoothstep(.42,.0,vU.x)*.42;vec3 R=reflect(D,normalize(N+a.xyz*.10));float F=.05+.95*pow(1.-nv,5.);col+=env(k,R,1.6)*F*.6+A*fr*.55+vec3(.85,.96,1.)*smoothstep(.86,.97,dot(R,normalize(vec3(.35,.85,.35))))*.55;
  gl_FragColor=vec4(haze(k,col,D,dist,min(vS,1500.)),1.);}`;
// холодный туман: тот же клуб, что у дыма, но белый и без зарева
export const mist = fs => { const a = 'vec3 cc=vec3(.60,.57,.53)*(l*uSunC[k]*.60*th2+vec3(.030,.034,.048)+uSunC[k]*.022);cc+=vec3(1.,.42,.12)*vG*(.20+.9*(1.-z)*n+2.2*n*n*n)*.75;'; if (!fs.includes(a)) throw Error('mist'); return fs.replace(a, 'vec3 cc=vec3(.92,.96,1.)*(l*uSunC[k]*.40*th2+vec3(.05,.10,.14)+uSunC[k]*.05);').replace('*vA*.95', '*vA*.62'); };
