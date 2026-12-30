// Лунная база: грунт, постройки, пламя и дым
import { NOISE, TRACK, WORLD } from './glsl.js';
// текстура грунта, рисуется один раз, повторяется без швов: нормаль xy, высота, альбедо
export const soilFS = /* glsl */`varying vec2 vUv;
vec4 hs(vec2 p,float s){vec4 q=fract(vec4(p.xyxy)*vec4(.1031,.1030,.0973,.1099)+s*.131);q+=dot(q,q.wzxy+33.33);return fract((q.xxyz+q.yzzw)*q.zywx);}
float vn(vec2 p,float P){vec2 i=floor(p),f=p-i;f=f*f*f*(f*(f*6.-15.)+10.);float a=hs(mod(i,P),P).x,b=hs(mod(i+vec2(1,0),P),P).x,c=hs(mod(i+vec2(0,1),P),P).x,d=hs(mod(i+1.,P),P).x;return mix(mix(a,b,f.x),mix(c,d,f.x),f.y);}
float cr(vec2 u,float P,float dens,float s,inout float al){vec2 p=u*P,i=floor(p);float h=0.;for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){vec2 c=i+vec2(x,y);vec4 r=hs(mod(c,P),s);if(r.w>dens)continue;float R=.12+.34*r.z*r.z;vec2 q=p-c-vec2(.25)-r.xy*.5;float an=atan(q.y,q.x);float d=length(q)/R*(1.+.05*sin(an*3.+r.x*9.)+.03*sin(an*7.+r.y*9.));if(d>2.2)continue;float ag=.35+.65*fract(r.w*17.);float b=d<1.?(d*d*1.0-1.)*.9:0.;float rim=exp(-pow((d-1.)/(d<1.?.16:.42),2.))*.42;h+=(b*smoothstep(1.02,.9,d)+rim)*R*ag;al+=ag*smoothstep(1.9,.9,d)*.10*step(.8,fract(r.w*31.));}return h/P;}
float H(vec2 u,out float al){al=0.;float h=0.,a=.5,P=6.;for(int i=0;i<8;i++){h+=a*vn(u*P,P);P*=2.;a*=.52;}h*=.030;h+=cr(u,3.,.75,1.,al)*.9;h+=cr(u,7.,.65,2.,al);h+=cr(u,17.,.6,3.,al);h+=cr(u,41.,.55,4.,al)*1.1;h+=cr(u,97.,.5,5.,al)*1.1;
  vec2 p=u*140.,i=floor(p);for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){vec2 c=i+vec2(x,y);vec4 r=hs(mod(c,140.),9.);if(r.w>.16)continue;float R=.10+.26*r.z*r.z;float d=length(p-c-vec2(.3)-r.xy*.4)/R;h+=sqrt(max(1.-d*d,0.))*R/140.*1.1;}return h;}
void main(){float a,b;vec2 e=vec2(1./2048.,0.);float h=H(vUv,a);float hx=H(vUv+e,b),hy=H(vUv+e.yx,b);vec2 g=vec2(h-hx,h-hy)/e.x;vec3 n=normalize(vec3(g*1.15,1.));float t=vn(vUv*11.,11.)*.5+vn(vUv*37.,37.)*.3+vn(vUv*160.,160.)*.2;gl_FragColor=vec4(n.xy*.5+.5,clamp(h*7.+.35,0.,1.),clamp(.30+.42*t+a,0.,1.));}`;
export const landVS = /* glsl */`uniform vec3 uCam;uniform float uGY;varying vec3 vW;void main(){vec3 w=vec3(uCam.x+position.x,uGY-.02*0.,uCam.z+position.z);vW=w;gl_Position=projectionMatrix*viewMatrix*vec4(w,1.);}`;
export const landFS = NOISE + WORLD + /* glsl */`varying vec3 vW;uniform sampler2D uSoil;uniform vec2 uGO;uniform vec4 uFl[4];
void main(){vec3 V0=uCam-vW;float dist=length(V0);vec3 V=V0/dist,D=-V;int k=(uPoS<1e8&&thr(D)&&dist>uPoS*.9)?1:0;if(abs(uWk[k]-13.)>.5)discard;vec2 p=vW.xz+uGO;
  vec4 a=texture2D(uSoil,p/173.),b=texture2D(uSoil,mat2(.8,.6,-.6,.8)*p/911.+.37),c=texture2D(uSoil,mat2(.28,-.96,.96,.28)*p/37.);float nr=smoothstep(260.,40.,dist),md=smoothstep(3800.,900.,dist);
  vec2 n=(a.xy*2.-1.)*mix(.35,1.,md)+(b.xy*2.-1.)*1.15+(c.xy*2.-1.)*.55*nr;vec3 N=normalize(vec3(n.x,1.15,n.y));float al=.115+.17*a.w+.12*(b.w-.35)+.05*(c.w-.5)*nr;al*=mix(1.,.72+.6*a.z,.6);
  vec3 S=uSun[k];float nl=max(dot(N,S),0.)*smoothstep(.02,.16,dot(N,S));float op=pow(max(dot(V,S),0.),3.)*.35;vec3 col=al*(vec3(1.,.985,.96))*(nl*uSunC[k]*(1.+op)+env(k,vec3(0.,1.,0.),7.)*uAmb[k]);
  for(int i=0;i<4;i++){vec3 l=uFl[i].xyz-vW;float r2=dot(l,l);col+=al*(uFl[i].w<0.?vec3(1.,.93,.82):vec3(1.,.50,.18))*abs(uFl[i].w)*max(dot(N,l),0.)/sqrt(r2)/(1.+r2*.0005);}
  col=mix(col,env(k,normalize(vec3(D.x,-.012,D.z)),1.),smoothstep(3600.,6400.,dist));gl_FragColor=vec4(col,1.);}`;
export const moonFS = NOISE + WORLD + /* glsl */`
varying vec3 vW,vN,vO,vF,vL;varying float vS,vSd,vH;varying vec4 vU;uniform vec4 uFl[4];
#define vSc 1.
void main(){vec3 V0=uCam-vW;float dist=length(V0);vec3 V=V0/dist,D=-V;int k=vS>uPoS?1:0;if(k==1&&!thr(D))discard;vec3 N=normalize(vN);if(dot(N,V)<0.)N=-N;
  float kd=floor(vU.z+.5);vec2 u=vU.xy;float fw=max(fwidth(u.x),fwidth(u.y)),ff=clamp(1.-fw*.7,0.,1.);float rn=fract(vU.w*7.13+vSd*3.7);vec3 al,em=vec3(0);float sp=.04,ro=6.;
  vec4 n1=N4(vec3(u*.21,rn*20.)),n2=N4(vec3(u*vec2(1.3,.35),rn*31.));float gr=smoothstep(.45,.85,n1.x*.6+n2.x*.4);
  float sun=kd>7.5?0.:1.;if(kd<.5||kd>6.5){bool dm=kd>6.5&&kd<7.5;vec2 c=dm?vec2(1.,1.):vec2(3.6,2.4);if(vSc>3.)c*=3.;vec2 g=u/c;vec2 id=floor(g),f=g-id;vec2 e=min(f,1.-f)*c;float sm=(1.-smoothstep(.03,.07+fw*.8,min(e.x,e.y)))*ff;float h=h21(id+rn*50.);al=mix(vec3(.62,.61,.585),vec3(.80,.79,.77),mix(.5,h,ff));al*=1.-.34*gr;al*=1.-.62*sm;if(h>.93)al*=mix(1.,.55,ff);if(!dm){vec2 g2=u/vec2(1.2,.8);float h2=h21(floor(g2)+rn*9.);al*=1.-.16*step(.8,h2)*ff;}sp=.10;
    if(dm){float w=step(.86,h21(id*vec2(1.,3.)+rn))*step(abs(f.y-.5),.22)*step(abs(f.x-.5),.34)*ff;em+=vec3(1.,.78,.46)*w*1.1;al*=1.-.8*w;}}
  else if(kd<1.5){al=vec3(.19,.195,.205)*(.7+.6*n1.x);al=mix(al,vec3(.30,.17,.09),smoothstep(.60,.85,n1.y)*.45);sp=.25;ro=5.;}
  else if(kd<2.5){float h=h21(floor(u/vec2(1.5,3.))+rn*40.);al=vec3(.05);em=mix(vec3(1.,.76,.44),vec3(.75,.88,1.),step(.7,rn))*(.25+1.3*step(.35,h))*step(abs(fract(u.x/1.5)-.5),mix(.5,.40,ff));sp=.3;}
  else if(kd<3.5){vec2 g=u/6.;vec2 f=abs(fract(g)-.5);al=vec3(.40,.39,.375)*(.70+.45*n1.x);al*=1.-.4*step(.485,max(f.x,f.y))*ff;al*=1.-.25*gr;}
  else if(kd<4.5){al=vec3(.72,.27,.055)*(.75+.4*n1.x);float st=step(.5,fract((u.x+u.y)*.35));al=mix(al,vec3(.06),st*.8*step(.5,rn));sp=.10;}
  else if(kd<5.5){al=vec3(.1);em=vec3(5.,.35,.18)*(.25+.75*step(.5,fract(uT*.7+vSd*9.)));}
  else{al=vec3(.1);em=vec3(.55,.85,1.7)*3.2;}
  vec3 S=uSun[k];float nl=dot(N,S);float s=smoothstep(-.01,.05,nl)*max(nl,0.);float ao=.35+.65*smoothstep(-1.,7.,vH);
  // свет, отражённый от залитого солнцем грунта, и голубой от Земли
  vec3 am=env(k,N,6.5)*uAmb[k]*ao+uSunC[k]*vec3(.060,.058,.054)*(.5-.5*N.y)*1.0+vec3(.010,.016,.030)*(.6+.4*dot(N,normalize(vec3(0.,.35,-1.))));
  s*=sun;if(sun<.5)am=vec3(.030,.034,.042)*(.6+.4*N.y);vec3 col=al*(s*uSunC[k]+am*2.2);vec3 H=normalize(S+V);col+=uSunC[k]*sp*pow(max(dot(N,H),0.),40.)*step(0.,nl)*1.3*sun+env(k,reflect(D,N),ro)*sp*(.4+.6*pow(1.-max(dot(N,V),0.),4.));
  for(int i=0;i<4;i++){vec3 l=uFl[i].xyz-vW;float r2=dot(l,l);col+=al*(uFl[i].w<0.?vec3(1.,.93,.82):vec3(1.,.50,.18))*abs(uFl[i].w)*max(dot(N,l),0.)/sqrt(r2)/(1.+r2*.0006);}
  col+=em;col=mix(col,env(k,normalize(vec3(D.x,max(D.y,-.012),D.z)),1.),smoothstep(2650.,3600.,vS));gl_FragColor=vec4(col,1.);}`;
export const shadFS = WORLD + /* glsl */`varying vec3 vW,vN,vO,vF,vL;varying float vS,vSd,vH;varying vec4 vU;void main(){vec3 V0=uCam-vW;float dist=length(V0);vec3 D=-V0/dist;int k=vS>uPoS?1:0;if(k==1&&!thr(D))discard;float a=.70*smoothstep(1900.,1200.,dist);gl_FragColor=vec4(vec3(.0035,.0042,.0065)*a,a);}`;
// ---- пламя: сидит под ракетой, длина и дрожь от тяги ----
const PLM = /* glsl */`uniform float uTm;
#define uFT uTm
attribute vec4 iA,iB;attribute vec3 iC;attribute float iF;varying vec2 vU;varying vec3 vW;varying float vS,vT,vK;
`;
export const flameVS = TRACK + PLM + /* glsl */`
void main(){float s=relS(iA.x),t=(iF-s)/430.;if(t<-.7||s<-uBk||s>3700.||iC.x<=0.){gl_Position=vec4(2.,2.,2.,1.);return;}vec3 P;mat3 B;vec3 pr;frameAt(s,P,B,pr);vec3 r=normalize(vec3(B[0].x,0.,B[0].z));float q=max(t,0.);vec3 a=P+r*(iA.y+iB.x*q*q*.5)+vec3(r.z,0.,-r.x)*iB.y+vec3(0.,iA.z+7.*q*q+iC.z*4.2,0.);
  float L=iC.y*smoothstep(-.7,.8,t)*(1.+.06*sin(uFT*41.+iA.w*50.)+.04*sin(uFT*67.));vec3 b=a-vec3(0.,L,0.);vec4 va=viewMatrix*vec4(a,1.),vb=viewMatrix*vec4(b,1.);if(va.z>-3.||vb.z>-3.){gl_Position=vec4(2.,2.,2.,1.);return;}float y=position.y+.5;vec4 p=mix(va,vb,y);vec2 d=vb.xy/-vb.z-va.xy/-va.z;float l=length(d);d=l>1e-5?d/l:vec2(0.,-1.);p.xy+=vec2(-d.y,d.x)*position.x*iC.x*(1.+1.5*y);p.xy-=d*(1.-y)*iC.x*.6*step(y,.01);gl_Position=projectionMatrix*p;vU=vec2(position.x,y);vW=mix(a,b,y);vS=s;vT=t;vK=iA.w;}`;
export const flameFS = NOISE + WORLD + /* glsl */`varying vec2 vU;varying vec3 vW;varying float vS,vT,vK;void main(){vec3 D=normalize(vW-uCam);int k=vS>uPoS?1:0;if(k==1&&!thr(D))discard;float n=N4(vec3(vU.x*2.2,vU.y*7.-uT*7.,vK*40.)).x*.6+N4(vec3(vU.x*5.,vU.y*17.-uT*15.,vK*70.)).x*.4;float x=abs(vU.x)*(1.+(n-.5)*.7*vU.y);float w=mix(.42,.95,sqrt(vU.y));float e=smoothstep(w,w*.12,x);float core=smoothstep(w*.45,0.,x)*exp(-vU.y*3.2);float dm=.75+.45*pow(.5+.5*cos(vU.y*42.),6.)*exp(-vU.y*7.);float f=pow(1.-vU.y,1.35);vec3 c=mix(vec3(1.,.30,.05),vec3(1.,.72,.34),clamp(e*f*1.4,0.,1.))*e*e*f*(1.0+1.5*n)*2.3+vec3(1.,.93,.80)*core*dm*7.;c+=vec3(1.,.45,.14)*exp(-pow(length(vec2(vU.x,vU.y*4.-.2))*1.5,2.))*.5*(1.-vU.x*vU.x);gl_FragColor=vec4(c*smoothstep(3600.,2600.,vS)*smoothstep(-.7,.1,vT),0.);}`;
// ---- клубы дыма: шар с настоящим светом сбоку и заревом от пламени ----
export const smokeVS = TRACK + PLM + /* glsl */`uniform vec3 uCam;uniform float uBgF;varying float vA,vG;varying vec3 vR,vQ;
void main(){float s0=relS(iA.x),t=(iF-s0)/430.,tj=abs(iB.x),ag=t-tj;if(ag<0.||ag>15.||s0<-uBk-120.||s0>3700.||iC.x<=0.){gl_Position=vec4(2.,2.,2.,1.);return;}vec3 P;mat3 B;vec3 pr;frameAt(s0,P,B,pr);vec3 r=normalize(vec3(B[0].x,0.,B[0].z)),f=vec3(r.z,0.,-r.x);float sz,y;vec2 h;
  if(iB.x<0.){float R=iC.z*(1.-exp(-ag*.85));h=iB.yz*R;sz=iC.x*(.35+iC.y*(1.-exp(-ag*.7)));y=sz*.42+iB.w*R*.22;}
  else{h=iB.yz*(1.5+ag*2.6);sz=iC.x*(.55+iC.y*(1.-exp(-ag*.55)));y=7.*tj*tj-2.*min(ag,4.)+3.;}
  // дым не заходит на дорогу: клуб на её высоте отодвигается вбок
  float X=iA.y+h.x,md=sz*.95+13.;if(abs(X)<md&&abs(iA.z+y-4.)<sz+9.)X=(iA.y<0.?-1.:1.)*md;
  vec3 c=P+r*X+f*h.y+vec3(0.,iA.z+y,0.);if(iC.x>28.)c+=f*uBgF;vec4 v=viewMatrix*vec4(c,1.);float a=iA.w*6.28+ag*.10*(iA.w-.5);vec2 q=mat2(cos(a),sin(a),-sin(a),cos(a))*position.xy;vR=vec3(viewMatrix[0][0],viewMatrix[1][0],viewMatrix[2][0]);vQ=vec3(viewMatrix[0][1],viewMatrix[1][1],viewMatrix[2][1]);v.xyz+=vec3(position.xy*sz,sz*.5);vA=smoothstep(0.,.25,ag)*smoothstep(15.,5.,ag)*smoothstep(sz*.7+4.,sz*2.1+34.,-v.z)*smoothstep(3600.,2600.,s0);
  float up=7.*max(t,0.)*max(t,0.);vG=exp(-abs(up-y)/38.)*exp(-ag*.55)*smoothstep(-.2,.3,t);vU=position.xy;vW=c+(vR*position.x+vQ*position.y)*sz;vS=s0;vT=ag;vK=iA.w;gl_Position=projectionMatrix*v;}`;
export const smokeFS = NOISE + WORLD + /* glsl */`varying vec2 vU;varying vec3 vW;varying float vS,vT,vK,vA,vG;varying vec3 vR,vQ;void main(){float r2=dot(vU,vU);if(r2>1.)discard;vec3 D=normalize(vW-uCam);int k=vS>uPoS?1:0;if(k==1&&!thr(D))discard;float z=sqrt(1.-r2);vec3 p=vec3(vU*1.15,vK*40.+vT*.05);vec4 a=N4(p),b=N4(p*2.6+vec3(0.,-vT*.12,7.)),c=N4(p*6.1+vec3(0.,-vT*.2,3.));float n=a.x*.5+b.x*.32+c.x*.18;n=clamp((n-.5)*1.9+.5,0.,1.);
  // край рваный и мягкий, середина без дыр: клуб читается дымом, а не камнем
  float rr=sqrt(r2)+(n-.5)*.55;float al=smoothstep(1.02,.18,rr+.10*smoothstep(0.,1.,r2));al*=al*(1.6-.6*al);al*=smoothstep(1.,.72,r2)*vA*.95;if(al<.004)discard;
  vec3 nv=normalize(vec3(vU*.75,z*.8+.25)+((a.yzw-.5)*.8+(b.yzw-.5)*.55+(c.yzw-.5)*.25));vec3 N=normalize(vR*nv.x+vQ*nv.y-D*nv.z);vec3 S=uSun[k];float l=clamp((dot(N,S)+.75)/1.75,0.,1.);l*=l;float th2=.55+.45*smoothstep(.2,.9,n);
  vec3 cc=vec3(.60,.57,.53)*(l*uSunC[k]*.60*th2+vec3(.030,.034,.048)+uSunC[k]*.022);cc+=vec3(1.,.42,.12)*vG*(.20+.9*(1.-z)*n+2.2*n*n*n)*.75;gl_FragColor=vec4(cc*al,al)*1.;}`;
