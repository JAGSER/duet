import { NOISE } from './glsl.js';
import { CITY, NEW, SKY2 } from './worlds2.js';
import { SHOW, SKY3 } from './worlds3.js';
// Миры: небо каждого рисуется один раз в кубическую карту (HDR, с планетами), альфа = видимость звёзд.
const d = (yaw, pitch) => { yaw *= Math.PI / 180; pitch *= Math.PI / 180; return [Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), -Math.cos(yaw) * Math.cos(pitch)]; };
// yaw>0 вправо от направления трассы
export const WORLDS = [
  { id: 0, name: 'Орбита', sub: 'рассвет над океаном', sun: d(27, 24), sunC: [3.4, 3.1, 2.7], a1: [.05, .75, 1.3], a2: [1.3, .55, .12], fog: [.02, .04, .08, .00004], amb: 1.3, exp: 1.05, star: 1, flare: 1, cols: ['#0b3f8f', '#5fd0ff'] },
  { id: 1, name: 'Туманность', sub: 'колыбель звёзд', sun: d(-22, 24), sunC: [2.6, 1.9, 2.4], a1: [1.35, .12, .85], a2: [.12, .8, 1.3], fog: [.12, .03, .12, .00012], amb: 1.9, exp: 1.1, star: 1, flare: .35, cols: ['#7a1b6e', '#ff8ad0'] },
  CITY,
  { id: 3, name: 'Кольца', sub: 'лёд и золото', sun: d(-38, 26), sunC: [3.6, 3.1, 2.4], a1: [1.35, .62, .08], a2: [.35, .75, 1.3], fog: [.10, .08, .06, .00006], amb: 1.2, exp: 1.02, star: .9, flare: .8, cols: ['#6b4a26', '#ffd9a0'] },
  { id: 4, name: 'Звезда', sub: 'край короны', sun: d(17, 15), sunC: [5.0, 2.3, .8], a1: [1.5, .32, .03], a2: [1.4, .85, .25], fog: [.5, .13, .02, .00016], amb: .8, exp: .88, star: .4, flare: 0, cols: ['#7a1c02', '#ffb03a'] },
  { id: 6, name: 'Чёрная дыра', sub: 'горизонт событий', sun: d(12, 15), sunC: [2.8, 1.7, .9], a1: [1.45, .5, .06], a2: [.25, .5, 1.4], fog: [.05, .025, .015, .00006], amb: 1.5, exp: 1.08, star: 1, flare: 0, cols: ['#1c0d06', '#ff9a3c'] },
  ...NEW,
  ...SHOW.filter(w => !w.off || self.__DBG?.all),
];

export const BYID = Object.fromEntries(WORLDS.map(w => [w.id, w]));

const COMMON = NOISE + /* glsl */`
varying vec2 vP;uniform int uFace;uniform vec3 uSd;
vec3 dirv(float yaw,float pitch){yaw=radians(yaw);pitch=radians(pitch);return vec3(sin(yaw)*cos(pitch),sin(pitch),-cos(yaw)*cos(pitch));}
vec3 fdir(){float s=vP.x,t=vP.y;vec3 d=uFace==0?vec3(1.,-t,-s):uFace==1?vec3(-1.,-t,s):uFace==2?vec3(s,1.,t):uFace==3?vec3(s,-1.,-t):uFace==4?vec3(s,-t,1.):vec3(-s,-t,-1.);return normalize(d);}
float vis=1.;
float sat(float x){return clamp(x,0.,1.);}
vec3 bb(float t){return mix(mix(vec3(1.,.25,.05),vec3(1.,.72,.42),sat(t*2.)),vec3(.65,.8,1.),sat(t*2.-1.));}
// полоса галактики с пылью
vec3 galaxy(vec3 d,vec3 n,vec3 warm,vec3 cool,float seed){float h=dot(d,n);vec3 q=d*3.+seed;vec3 w=fbm3(q*.9,4)-.5;
  float band=exp(-pow((h+w.x*.16)*4.2,2.));float g=fbm(d*6.+w*1.6+seed,6);float dust=smoothstep(.42,.66,ridge(d*4.2+w*1.4+seed*2.,6))*exp(-pow((h+w.y*.1)*6.5,2.));
  vec3 c=mix(cool,warm,sat(band*1.2*g+.1))*band*(.25+1.5*g*g);{vec3 q2=d*250.,ii=floor(q2);vec4 r=N4(ii+.001);vec3 o=fract(q2)-.5-(r.yzw-.5)*.5;c+=mix(warm,vec3(.8,.9,1.),r.z)*exp(-dot(o,o)*26.)*step(.74,r.x)*band*.75*r.y;}c*=1.-.88*dust;
  vec3 wisp=cool*pow(fbm(d*2.2+w*2.+seed*3.,6),3.)*.55;return c*.5+wisp*.4;}
bool sph(vec3 d,vec3 C,float r,out float t){float b=dot(d,C),h=b*b-dot(C,C)+r*r;if(h<0.)return false;t=b-sqrt(h);return t>0.;}
vec3 sunDisc(vec3 d,vec3 s,vec3 c,float r,float g){float a=acos(clamp(dot(d,s),-1.,1.));return c*(smoothstep(r,r*.82,a)*22.+g*(.0016/(a*a+.0012)+.05*exp(-a*5.)));}
// каменистая луна
vec3 moon(vec3 d,vec3 C,float r,vec3 L,vec3 sc,vec3 tint,float seed,inout vec3 bg){float t;if(sph(d,C,r,t)){vec3 n=normalize(d*t-C);vec3 p=n*2.6+seed;
    float e=.02;float h=fbm(p*2.,8);vec3 g=vec3(fbm((p+vec3(e,0,0))*2.,7),fbm((p+vec3(0,e,0))*2.,7),fbm((p+vec3(0,0,e))*2.,7))-fbm(p*2.,7);
    float cr=0.;vec3 cg=vec3(0);for(int i=0;i<4;i++){float f=3.*pow(2.1,float(i));vec3 c=floor(p*f);vec3 bs=vec3(9.);float bd=9.;for(int x=0;x<8;x++){vec3 o=vec3(x&1,(x>>1)&1,(x>>2)&1)+floor(fract(p*f)-.5);vec3 q=c+o;vec3 ct=q+.25+.5*N4(q+.01).xyz-p*f;float dd=length(ct)-(.12+.2*N4(q*1.3+3.).x);if(dd<bd){bd=dd;bs=ct;}}
      float rim=exp(-bd*bd*300.);float in0=smoothstep(.0,-.12,bd);cg+=normalize(bs)*(in0*.5-rim*.35)/(1.+float(i)*.5);cr+=in0*.25;}
    vec3 N=normalize(n-g*2.4+cg*.55);float nl=max(dot(N,L),0.)*smoothstep(-.05,.1,dot(n,L));vec3 al=tint*(.35+.75*h-cr*.2);bg=vec3(0);vis=0.;return al*nl*sc+al*.012;}
  return vec3(0);}
`;

const SKY = [];
// 0 — орбита над живой планетой
SKY[0] = /* glsl */`
vec3 sky(vec3 d){vec3 S=uSd;vec3 bg=galaxy(d,normalize(vec3(.45,.75,.35)),vec3(.95,.66,.6),vec3(.16,.34,.9),3.)*.42;
  bg+=sunDisc(d,S,vec3(1.,.93,.82),.026,.8);
  bg+=moon(d,dirv(-24.,27.),.085,normalize(vec3(.9,.25,.1)),vec3(3.),vec3(.52,.48,.45),2.,bg);
  vec3 C=dirv(-30.,-50.);float r=.875;float b=dot(d,C);float cl=sqrt(max(0.,1.-b*b));vec3 near=normalize(d*b-C);
  float t;float sl=dot(near,S);
  if(sph(d,C,r,t)){vis=0.;vec3 n=normalize(d*t-C);vec3 p=n*2.4+vec3(5.1,2.,.7);vec3 w=fbm3(p*1.6,5)-.5;float h=fbm(p*1.35+w*.9,10);float lat=n.y;
    float land=smoothstep(.505,.52,h);float mt=ridge(p*9.+w*3.,7);
    vec3 oc=mix(vec3(.006,.045,.16),vec3(.02,.22,.30),smoothstep(.42,.51,h));
    vec3 ln=mix(vec3(.05,.085,.025),vec3(.24,.17,.09),smoothstep(.4,.62,fbm(p*5.+3.,6)));ln=mix(ln,vec3(.34,.30,.26),smoothstep(.5,.8,mt)*.7);ln*=.6+.8*fbm(p*30.,5);
    vec3 cw=fbm3(p*2.2+w*1.6,5)-.5;float c1=fbm(p*vec3(3.2,4.4,3.2)+cw*3.4,9);float c2=fbm(p*14.+cw*5.,7);float cd=smoothstep(.55,.74,c1*.72+c2*.34);
    float c1s=fbm((p+S*.03)*vec3(3.2,4.4,3.2)+cw*3.4,6);float cs=smoothstep(.5,.75,c1s*.95);
    float nl=dot(n,S)+.20;float day=smoothstep(-.04,.24,nl);vec3 sc=mix(vec3(1.4,.62,.32),vec3(1.,.96,.90),smoothstep(-.02,.20,nl))*3.4;
    vec3 al=mix(oc,ln,land);vec3 col=al*day*sc*(1.-.6*cs)*max(nl,.05)*2.3;
    vec3 H=normalize(S-d);col+=(1.-land)*(1.-cd)*pow(max(dot(n,H),0.),90.)*sc*1.6*day;
    float cb=fbm((p-S*.012)*14.+cw*5.,6)-c2;col=mix(col,vec3(.85,.88,.93)*sc*(day*max(nl,.03)*1.5+.012)*(.85+3.*cb),cd);
    float nt=smoothstep(.06,-.1,nl);float ct=pow(fbm(p*7.+2.,5),2.)*smoothstep(.55,.8,ridge(p*22.,5))+pow(N4(p*170.).x,7.)*1.5*smoothstep(.4,.62,fbm(p*9.,4));
    col+=vec3(1.,.55,.2)*ct*land*nt*(1.-cd*.85)*1.7;
    float mu=max(dot(n,-d),0.);float th=1.-exp(-.085/(mu+.06));vec3 ac=mix(vec3(1.3,.36,.10),vec3(.16,.42,1.05),smoothstep(-.06,.26,nl));
    col=mix(col,ac*(day*1.5+.004),th*sat(day+.12));
    // сияние у ночного края
    float au=smoothstep(.30,.0,abs(mu-.17)-.02)*nt*pow(fbm(vec3(atan(n.x,n.z)*9.,mu*3.,2.),5),3.)*2.;col+=vec3(.1,1.,.6)*au*.22;
    return col;}
  float h=b<0.?9.:max(0.,(cl-r)/r);float g1=exp(-h/.0065),g2=exp(-h/.028);float day=smoothstep(-.16,.22,sl);
  vec3 ac=mix(vec3(1.7,.38,.08),vec3(.22,.55,1.35),smoothstep(-.05,.3,sl));float fw=pow(max(dot(d,S),0.),24.);
  bg*=1.-.9*g1;vis=1.-sat(g1*1.4+g2*.5);bg+=ac*(g1*1.7+g2*.32)*(day+.02)*(1.+fw*4.);bg+=vec3(.08,.9,.5)*exp(-pow((h-.022)/.008,2.))*(1.-day)*.16*fbm(d*30.,4);
  return bg;}`;
// 1 — объёмная туманность
SKY[1] = /* glsl */`
vec3 sky(vec3 d){vec3 S=uSd;vec3 L1=S*2.0,L2=dirv(27.,16.)*2.5,L3=dirv(6.,-24.)*2.1;
  vec3 acc=vec3(0);float T=1.;float dt=.078;float t=.95+dt*fract(52.98*fract(dot(gl_FragCoord.xy,vec2(.0671,.00584))));
  for(int i=0;i<38;i++){vec3 p=d*t;vec3 w=fbm3(p*.8+4.,3)-.5;float big=fbm(p*.95+w*1.8+1.,3);float n=fbm(p*2.1+w*2.8+9.,7);float rg=ridge(p*2.4+w*3.+2.,6);
    float r1=length(p-L1),r2=length(p-L2);float cav=smoothstep(.22,.95,r1)*smoothstep(.12,.7,r2);
    float den=smoothstep(.50,.66,big*.42+n*.40+rg*.22)*cav;
    float a1=r1*r1,a2=r2*r2,a3=dot(p-L3,p-L3);
    vec3 em=vec3(1.,.40,.30)*.62/(a1+.10)+vec3(.06,.62,1.)*.52/(a2+.12)+vec3(1.,.10,.52)*.30/(a3+.25)+vec3(.030,.012,.07);
    em*=mix(vec3(1.05,.45,.8),vec3(.35,.95,1.1),smoothstep(.38,.62,w.z+.5));
    float dn=smoothstep(.50,.66,big*.42+fbm((p+normalize(L1-p)*.07)*2.1+w*2.8+9.,4)*.44+rg*.18)*cav;float lit=clamp((den-dn)*1.6+.30,0.03,1.4);
    acc+=T*em*den*lit*dt*5.2;T*=exp(-den*dt*15.);
    acc+=T*dt*(vec3(1.,.45,.55)*.020/(a1+.04)+vec3(.08,.5,1.)*.016/(a2+.05)+vec3(.5,.04,.35)*.010/(a3+.2));if(T<.01)break;t+=dt;}
  vec3 bg=galaxy(d,normalize(vec3(-.5,.7,.2)),vec3(1.,.5,.6),vec3(.2,.25,.9),8.)*.6+vec3(.006,.004,.02);
  vis=T;vec3 c=acc+bg*T;c+=sunDisc(d,S,vec3(1.,.85,.85),.011,.6)*mix(T,1.,.5);
  for(int i=0;i<18;i++){float f=float(i);vec3 q=normalize(S+(vec3(h11(f),h11(f+20.),h11(f+40.))-.5)*.34);float a=acos(clamp(dot(q,d),-1.,1.));c+=vec3(.8,.88,1.)*(.000012/(a*a+.0000035))*(.15+h11(f+3.));}
  return pow(max(c,0.),vec3(1.15))*1.9;}`;
// 3 — газовый гигант с кольцами
SKY[3] = /* glsl */`
vec3 giant(vec3 n,vec3 ax,out float bw){vec3 a=normalize(cross(ax,vec3(0,0,1))),b=cross(ax,a);float la=dot(n,ax),lo=atan(dot(n,a),dot(n,b));vec3 q=vec3(cos(lo),la*2.6,sin(lo));
  vec3 w=fbm3(q*vec3(2.2,5.,2.2),6)-.5;float sh=sin(la*17.)*.5;vec3 w2=fbm3(q*vec3(7.,16.,7.)+w*3.+sh,5)-.5;float v=la+w.x*.055+w2.x*.030;
  float b1=fbm(vec3(v*7.5,1.3,.2),5),b2=fbm(vec3(v*30.,2.,7.),5),f=fbm(q*vec3(14.,60.,14.)+w2*6.,5);
  vec3 c=mix(vec3(.46,.20,.08),vec3(.98,.78,.50),smoothstep(.36,.60,b1));c=mix(c,vec3(.72,.34,.15),smoothstep(.46,.66,b2)*.85);c=mix(c,vec3(.42,.52,.62),smoothstep(.45,.95,abs(la))*.7);
  c*=.5+1.0*f;vec2 st=vec2(lo-2.55,(la+.22)*2.6);float sr=length(st*vec2(1.,1.5));float sp=smoothstep(.34,.16,sr);float sw=fbm(vec3(st*7.+vec2(sin(sr*24.),cos(sr*24.))*.8,2.),5);c=mix(c,vec3(.75,.27,.13)*(.6+.8*sw),sp*.85);bw=f;return c;}
vec3 sky(vec3 d){vec3 S=uSd;vec3 bg=galaxy(d,normalize(vec3(.3,.8,-.5)),vec3(.9,.7,.7),vec3(.14,.34,.9),11.)*.5;bg+=sunDisc(d,S,vec3(1.,.94,.84),.017,.8);
  bg+=moon(d,dirv(-15.,12.),.035,S,vec3(3.2),vec3(.7,.66,.6),4.,bg);bg+=moon(d,dirv(-7.,31.),.018,S,vec3(3.2),vec3(.5,.62,.75),9.,bg);
  vec3 C=dirv(19.,17.);float r=.355;vec3 ax=normalize(vec3(-.30,.93,.23));vec3 L=normalize(vec3(-.78,.40,.52));float t=1e9;vec3 col=bg;bool hit=sph(d,C,r,t);
  float dc=length(cross(d,C));
  if(hit){vis=0.;vec3 n=normalize(d*t-C);float bw;vec3 al=giant(n,ax,bw);float nl=dot(n,L);float li=smoothstep(-.10,.25,nl)*max(nl+.04,0.);
    vec3 P=n*r;float rt=-dot(P,ax)/dot(L,ax);float rs=1.;if(rt>0.){float rr=length(P+L*rt)/r;rs=1.-.72*smoothstep(.28,.6,fbm(vec3(rr*11.,1.,1.),6))*smoothstep(1.28,1.36,rr)*smoothstep(2.6,2.45,rr);}
    col=al*li*rs*1.55;float fr=pow(1.-max(dot(n,-d),0.),3.);col+=vec3(1.,.72,.45)*fr*sat(nl+.25)*.75;col+=al*.006;}
  else{float h=dot(d,C)<0.?9.:max(0.,(dc-r)/r);col+=vec3(1.,.7,.42)*exp(-h/.012)*.55*smoothstep(-.3,.6,dot(normalize(d-C),L));}
  float pt=dot(C,ax)/dot(d,ax);if(pt>0.&&(!hit||pt<t)){vec3 q=d*pt-C;float rr=length(q)/r;if(rr>1.25&&rr<2.75){
      float dn=fbm(vec3(rr*11.,1.,1.),6),df=fbm(vec3(rr*90.,4.,1.),5);float a=smoothstep(.28,.6,dn)*(.55+.75*df)*smoothstep(1.28,1.36,rr)*smoothstep(2.6,2.45,rr)*(1.-.92*smoothstep(.035,.015,abs(rr-2.06)))*(1.-.8*smoothstep(.012,.004,abs(rr-2.36)));a=sat(a);
      float s=1.;float bq=dot(-q,L);if(bq>0.){float cd=length(q+L*bq)/r;s=mix(.02,1.,smoothstep(.985,1.03,cd));}
      vec3 rc=mix(vec3(.55,.34,.20),vec3(1.,.84,.64),smoothstep(.35,.7,dn+.2*(df-.5)))*(.6+.8*df);float fs=pow(max(dot(d,L),0.),6.);
      col=mix(col,rc*s*(.82+fs*1.2),a*.94);vis*=1.-a;}}
  return col;}`;
// 4 — поверхность звезды
SKY[4] = /* glsl */`
vec3 sky(vec3 d){vec3 S=uSd;vec3 bg=galaxy(d,normalize(vec3(.6,.6,.3)),vec3(1.,.55,.3),vec3(.5,.22,.2),2.)*.45;
  vec3 C=dirv(17.,10.);float r=.50;float t;float b=dot(d,C),dc=sqrt(max(0.,1.-b*b));vec3 nr=normalize(d*b-C);
  if(sph(d,C,r,t)){vis=0.;vec3 n=normalize(d*t-C);float mu=max(dot(n,-d),0.);vec3 w=fbm3(n*3.2,5)-.5;vec3 w2=fbm3(n*13.+w*5.,4)-.5;
    float gr=ridge(n*26.+w*7.+w2*3.,6);float big=fbm(n*3.4+w*2.6,6);float act=smoothstep(.56,.74,fbm(n*4.6+w*3.+7.,5));float fil=smoothstep(.60,.86,ridge(n*5.5+w*3.4,7));
    float h=.28+.55*gr*gr+.75*(big-.4)+act*1.0-fil*.62;float spot=smoothstep(.70,.80,fbm(n*6.2+3.,4));h-=spot*1.1;h=max(h,.015);
    vec3 c=vec3(1.75,.44,.055)*h+vec3(1.4,1.05,.42)*pow(h,3.2)*.9;c*=mix(.50,1.12,pow(mu,.55));c+=vec3(2.1,.5,.06)*pow(1.-mu,4.)*(.5+fbm(n*20.+w*4.,4));return c*1.12;}
  float h=b<0.?9.:max(0.,(dc-r)/r);vec3 q=nr*4.;float an=fbm(q*2.2+3.,4);float f=fbm(nr*17.+vec3(h*3.),5);float str=pow(fbm(nr*9.+an*2.,5),2.2);
  vec3 c=vec3(2.6,.72,.12)*exp(-h/.018)*1.1;c+=vec3(1.7,.42,.07)*exp(-h/.10)*(.25+2.2*str);c+=vec3(1.1,.40,.14)*exp(-h/.42)*str*.95;
  // протуберанцы
  for(int i=0;i<7;i++){float fi=float(i);vec3 ap=normalize(cross(C,vec3(h11(fi*3.1)-.5,h11(fi*5.7+1.)-.5,h11(fi*7.3+2.)-.5)));vec3 bp=normalize(ap-C*dot(ap,C));vec3 tn=normalize(cross(bp,C));float u=dot(nr,tn),v=(dc-r)/r;if(b<0.||dot(nr,bp)<.2)continue;
    float R=.045+.10*h11(fi*9.1);vec2 z=vec2(u,v*1.0);z+=(fbm3(vec3(z*16.,fi),4).xy-.5)*.075;float rd=length(z*vec2(1.,.72));float a=exp(-pow((rd-R)/(.010+.012*h11(fi)),2.));a*=.35+1.5*pow(fbm(vec3(z*46.,fi+3.),5),1.6);c+=vec3(3.4,.62,.07)*a*.8;}
  vis=exp(-3.*exp(-h/.4));return bg*(1.-exp(-h/.3))+c;}`;
// 6 — чёрная дыра с линзированием
SKY[6] = /* glsl */`
vec3 back(vec3 d){vec3 g=galaxy(d,normalize(vec3(.25,.9,-.35)),vec3(1.,.72,.5),vec3(.28,.34,.8),6.)*.32;
  vec3 w=fbm3(d*2.,5)-.5;float n=pow(fbm(d*3.+w*3.,7),3.);g+=vec3(.42,.10,.03)*n*1.1+vec3(.05,.07,.2)*pow(fbm(d*2.4+w*2.+4.,6),3.)*1.4;
  for(int k=0;k<2;k++){float f=k==0?90.:170.;vec3 q=d*f,i=floor(q);vec4 r=N4(i+.001);vec3 o=fract(q)-.5-(r.yzw-.5)*.6;float s=exp(-dot(o,o)*60.)*step(.80,r.x);g+=mix(vec3(1.,.7,.5),vec3(.7,.85,1.),r.z)*s*1.5;}return g;}
vec3 sky(vec3 d){vec3 C=uSd;float D0=20.;vec3 o=-C*D0;
  vec3 ax=normalize(vec3(.23,.955,.20));ax=normalize(ax-C*(dot(ax,C)+.135));vec3 e1=normalize(cross(ax,C)),e2=cross(ax,e1);
  vec3 p=o,v=d;vec3 h=cross(p,v);float h2=dot(h,h);vec3 col=vec3(0);float T=1.;bool cap=false;float jt=fract(52.98*fract(dot(gl_FragCoord.xy,vec2(.0671,.00584))));
  float bi=dot(d,C);float ip=D0*sqrt(max(0.,1.-bi*bi));if(ip>18.||bi<0.){vis=1.;return back(d);}
  p+=v*(D0-18.);
  for(int i=0;i<260;i++){float r=length(p);if(r<1.){cap=true;break;}if(r>19.&&dot(p,v)>0.)break;
    float dt=clamp(r*.06,.03,.55);float y0=dot(p,ax);if(abs(y0)<.7)dt=min(dt,.05+abs(y0)*.35);if(i==0)dt*=jt;
    v+=-1.5*h2*p/pow(r,5.)*dt;p+=v*dt;float y=dot(p,ax);float rr=length(p-ax*y);
    if(rr>2.3&&rr<14.&&abs(y)<.42){float ph=atan(dot(p,e2),dot(p,e1));float om=5.2/pow(rr,1.5);float a2=ph+om*7.;
      vec3 q=vec3(cos(a2)*rr*.5,sin(a2)*rr*.5,rr*1.9);vec3 w=fbm3(vec3(q.xy*.8,rr*.8),3)-.5;float n=fbm(vec3(rr*3.4+w.x*1.3,cos(a2)*1.7,sin(a2)*1.7),5);float n2=fbm(vec3(q.xy*1.5,rr*4.5)+w*2.,5);
      float th=.05+.022*rr;float den=exp(-y*y/(th*th))*smoothstep(2.35,3.1,rr)*smoothstep(14.,7.,rr)*(.04+5.5*pow(n,3.2)*(.25+1.5*n2*n2));
      vec3 vel=normalize(cross(ax,p));float be=.62/sqrt(rr*.55);float dop=1./(1.+be*dot(vel,normalize(v)))*sqrt(max(.05,1.-1./rr));
      float tp=pow(3./rr,.75)*dop;vec3 em=vec3(1.,.30,.06)*tp*1.15+vec3(1.,.66,.34)*pow(tp,3.)*1.3+vec3(.65,.8,1.)*pow(tp,6.)*.5;em*=pow(dop,2.2);
      col+=T*em*den*dt*3.4;T*=exp(-den*dt*2.3);if(T<.02)break;}}
  vis=0.;if(!cap)col+=T*back(normalize(mix(normalize(v),d,smoothstep(11.,18.,ip))));
  float a=ip;col+=vec3(1.,.5,.2)*.05*exp(-a*.16);return col;}`;

for (const k in SKY2) SKY[k] = SKY2[k]; for (const k in SKY3) SKY[k] = SKY3[k];
export const bakeVS = `varying vec2 vP;void main(){vP=position.xy;gl_Position=vec4(position.xy,0.,1.);}`;
export const bakeFS = (i, ph = 0) => `#define PH ${ph}\n` + COMMON + SKY[i] + /* glsl */`
void main(){vec3 c=max(sky(fdir()),0.);c=sqrt(c/(1.+c));float n=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));gl_FragColor=vec4(c+(n-.5)/255.,clamp(vis,0.,1.));}`;
