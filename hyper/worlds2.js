// Мегаполис и новые космические миры: описание и небо
const d = (yaw, pitch) => { yaw *= Math.PI / 180; pitch *= Math.PI / 180; return [Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), -Math.cos(yaw) * Math.cos(pitch)]; };
export const CITY = { id: 2, name: 'Мегаполис', sub: 'башни над туманом', sun: d(25, 7), sunC: [3.4, 1.75, .85], a1: [.10, .80, 1.35], a2: [1.35, .70, .22], fog: [.34, .24, .26, .00042], amb: 1.15, exp: 1.0, star: .3, flare: .8, up: 1, cols: ['#123a5c', '#ff9a4d'] };
export const NEW = [
  { id: 8, name: 'Пульсар', sub: 'маяк на краю', sun: d(13, 17), sunC: [2.2, 2.9, 4.4], a1: [.15, .62, 1.6], a2: [1.35, .35, .12], fog: [.02, .04, .10, .00005], amb: 1.7, exp: 1.05, star: 1, flare: .7, cols: ['#0b1f66', '#9fd0ff'] },
  { id: 9, name: 'Столкновение', sub: 'два мира в огне', sun: d(-118, 32), sunC: [3.2, 2.9, 2.6], a1: [1.5, .42, .06], a2: [.25, .65, 1.35], fog: [.12, .05, .03, .00006], amb: 1.5, exp: 1.0, star: .9, flare: 0, cols: ['#4a1208', '#ff8a3a'] },
  { id: 10, name: 'Кладбище кораблей', sub: 'сквозь мёртвый флот', sun: d(-24, 18), sunC: [3.4, 2.6, 1.7], a1: [1.3, .62, .12], a2: [.15, .85, .95], fog: [.16, .13, .09, .00022], amb: 1.7, exp: 1.05, star: .7, flare: .6, cols: ['#1d3a3c', '#e0a860'] },
];

export const SKY2 = {};
// 2 — сумерки над городом: ровный закат, слои дальних башен, светящийся туман
SKY2[2] = /* glsl */`
float far1(float az,float n,float seed,out vec2 cell){float x=az*n;float i=floor(x);float h=0.;cell=vec2(0);for(int k=-1;k<=1;k++){float j=i+float(k);float w=.32+.45*h11(j+seed);float c=j+.5+(h11(j+seed+9.)-.5)*.5;float dx=abs(x-c);float H=pow(h11(j*1.7+seed+3.),2.2);float ta=dx<w*.5?H:(dx<w*.32+.0?H:0.);if(dx<w*.18)ta=H*1.18;if(dx<.02)ta=H*1.18+.12*step(.6,h11(j+seed+5.));if(ta>h){h=ta;cell=vec2(j,(x-c)/w);}}return h;}
vec3 sky(vec3 d){vec3 S=uSd;float y=d.y,h=max(y,0.);float ca=dot(normalize(d*vec3(1,.25,1)),normalize(S*vec3(1,.25,1)));float w=smoothstep(-.4,1.,ca);
  vec3 hz=mix(vec3(.26,.24,.42),vec3(1.75,.72,.26),w*w);vec3 md=mix(vec3(.10,.17,.36),vec3(.62,.42,.42),w*w*w),up=vec3(.018,.055,.15);
  vec3 c=mix(hz,md,smoothstep(0.,.17,h));c=mix(c,up,smoothstep(.10,.75,h));vec3 bg=galaxy(d,normalize(vec3(.6,.6,-.1)),vec3(1.,.8,.7),vec3(.3,.45,.95),5.)*.35*smoothstep(.25,.7,y);c+=bg;
  vec3 b0=vec3(0);vec3 m=moon(d,dirv(-19.,27.),.105,normalize(vec3(.85,-.10,.42)),vec3(1.9,1.6,1.4),vec3(.62,.58,.60),6.,b0);if(vis<.5)c=c*.55+m*1.1;
  vec3 b1=vec3(0);float v0=vis;vis=1.;m=moon(d,dirv(-6.,39.),.026,normalize(vec3(.85,-.1,.42)),vec3(1.8),vec3(.7,.6,.55),9.,b1);if(vis<.5)c=c*.7+m;vis=min(vis,v0);
  if(y>.015){vec2 q=d.xz/(y+.10);vec3 n=fbm3(vec3(q*.42,2.),4)-.5;float cl=fbm(vec3(q*vec2(.38,1.25)+n.xy*2.,1.),7);float a=smoothstep(.50,.76,cl)*smoothstep(.015,.10,y)*smoothstep(.9,.25,y);float e=fbm(vec3(q*vec2(.38,1.25)+n.xy*2.+S.xz*.35,1.),5);vec3 k=mix(vec3(.17,.16,.30),vec3(2.1,.82,.36),sat((cl-e)*2.6+.35)*(.25+.75*w));c=mix(c,k,a*.80);vis*=1.-a*.8;}
  c+=sunDisc(d,S,vec3(1.,.66,.36),.030,.75)*smoothstep(-.01,.03,y);
  // туман внизу, подсвеченный городом
  if(y<.035){vec3 fc=mix(hz*.62,vec3(.17,.17,.27),smoothstep(0.,-.5,y));vec2 q=d.xz/(max(-y,.0)+.055);vec3 wv=fbm3(vec3(q*.5,6.),4)-.5;float n=fbm(vec3(q*1.1+wv.xy*1.8,3.),7),n2=fbm(vec3((q+S.xz*.16)*1.1+wv.xy*1.8,3.),5);
    fc*=.55+1.0*n;fc+=hz*sat((n-n2)*2.4)*.75;float gl=pow(sat(fbm(vec3(q*1.7,9.),4)*1.5-.36),3.);fc+=mix(vec3(1.5,.62,.22),vec3(.35,.65,1.1),smoothstep(.45,.6,N4(vec3(q*.8,4.)).x))*gl*1.1*smoothstep(0.,-.12,y);c=mix(c,fc,smoothstep(.03,-.035,y));vis=0.;}
  // дальние башни в дымке, три слоя
  float az=atan(d.x,-d.z);for(int i=0;i<3;i++){float fi=float(i);vec2 ce;float n=13.+fi*9.;n=floor(n*3.14159*2.)/6.28318;float H=far1(az+10.,n*(2.6-fi*.55),fi*31.+4.,ce)*(.060+.055*fi);float e=smoothstep(.0012,-.0012,y-H);if(e>0.){float dep=1.-fi*.27;vec3 tc=mix(vec3(.030,.040,.075),mix(hz,c,.35),dep*.86);
      vec2 g=vec2(ce.y*(9.+4.*h11(ce.x)),y*(900.-260.*fi));float wn=step(.60,h21(floor(g*vec2(1.,.33))+ce.x))*step(.35,h21(floor(g)+ce.x*3.))*smoothstep(.0,.03,y);tc+=vec3(1.,.62,.30)*wn*.40*(1.-dep*.75);tc=mix(tc,c,smoothstep(.055,.0,y)*.85);c=mix(c,tc,e);vis=0.;}}
  vis*=smoothstep(.2,.6,y);return c;}`;
// 8 — остаток сверхновой вокруг пульсара (сами лучи живые, рисуются отдельно)
SKY2[8] = /* glsl */`
vec3 sky(vec3 d){vec3 S=uSd;vec3 bg=galaxy(d,normalize(vec3(-.4,.8,.3)),vec3(.8,.7,.8),vec3(.14,.28,.9),14.)*.36;vec3 acc=vec3(0);float T=1.;
  float g=acos(clamp(dot(d,S),-1.,1.));for(int i=0;i<30;i++){float t=.55+.032*(float(i)+fract(52.98*fract(dot(gl_FragCoord.xy,vec2(.0671,.00584)))));vec3 p=d*t-S;float r=length(p*vec3(.72,1.,.9));if(r>.82)continue;vec3 w=fbm3(p*2.6+5.,4)-.5;
    float sh=smoothstep(.12,.42,r)*smoothstep(.82,.52,r+w.x*.18);float f=ridge(p*5.2+w*2.4,6);float f2=ridge(p*12.+w*3.,4);float fil=smoothstep(.68,.95,f*.8+f2*.28)*sh;
    vec3 fc=mix(vec3(1.5,.34,.08),vec3(.10,.95,.62),smoothstep(.45,.62,w.y+.5));fc=mix(fc,vec3(1.35,.14,.28),smoothstep(.55,.7,w.z+.5));acc+=T*fc*fil*.20*(.5+f2);T*=exp(-fil*.10);
    float syn=exp(-r*5.2)*(.45+1.2*fbm(p*7.+w*4.,4));acc+=T*vec3(.10,.28,1.05)*syn*.12;acc+=T*vec3(.10,.14,.42)*sh*fbm(p*4.+w*2.,4)*.014;}
  // кольца ветра вокруг звезды
  vec3 sp=normalize(normalize(cross(S,vec3(.25,1.,.1)))*.94+cross(normalize(cross(S,vec3(.25,1.,.1))),S)*.34);vec3 q=d*dot(S,sp)/dot(d,sp)-S;if(dot(S,sp)/dot(d,sp)<0.)q=vec3(9.);
  vec3 z=d-S*dot(d,S);float al=dot(z,sp),ac=length(z-sp*al);float e=length(vec2(al*3.1,ac));for(int i=0;i<4;i++){float R=.035+.036*float(i);acc+=vec3(.35,.62,1.5)*exp(-pow((e-R)/(.0045+.0015*float(i)),2.))*(.65-.13*float(i))*(.5+fbm(d*40.,3));}
  acc+=vec3(.4,.6,1.5)*exp(-pow(ac/(.006+abs(al)*.10),2.))*exp(-abs(al)*7.)*.7*(.4+1.2*fbm(vec3(al*30.,ac*60.,1.),4));
  vis=T;vec3 c=bg*T+acc*1.15;c+=vec3(1.,1.25,1.8)*(smoothstep(.0085,.006,g)*30.+.0006/(g*g+.0002)+.10*exp(-g*7.));return c;}`;
// 9 — два мира сталкиваются
SKY2[9] = /* glsl */`
vec3 world(vec3 d,vec3 C,float r,float t,vec3 X,vec3 S,float seed,vec3 t1,vec3 t2){vec3 n=normalize(d*t-C);vec3 p=n*2.4+seed;vec3 w=fbm3(p*1.7,5)-.5;float h=fbm(p*1.8+w*1.4,9);float near=length(n*r+C-X)/r;float he=exp(-near*1.55);
  float cr=ridge(p*1.9+w*1.5,7),cr2=ridge(p*5.5+w*2.5,6);float th=mix(.90,.40,sat(he*1.5));float lava=smoothstep(th,th+.10,cr)+.7*smoothstep(th+.04,th+.14,cr2)*sat(he*2.);
  float e=.03;float hx=fbm((p+S*e)*1.8+w*1.4,7);float nl=dot(n,S);float li=smoothstep(-.05,.20,nl)*max(nl,0.)*sat(1.+(fbm(p*1.8+w*1.4,7)-hx)*14.);vec3 al=mix(t1,t2,smoothstep(.40,.56,h))*(.15+1.7*h*cr+.25*fbm(p*9.,5));al=mix(al,vec3(.05,.04,.04),sat(he*1.7-.15));
  vec3 c=al*li*4.2;vec3 L2=normalize(X-(n*r+C));c+=al*vec3(1.6,.55,.15)*max(dot(n,L2)+.25,0.)*exp(-near*1.5)*4.;c+=vec3(3.6,.75,.08)*lava*(.25+1.5*he)+vec3(3.,1.9,.8)*pow(sat(he*1.35-.30),2.)*3.;float mu=max(dot(n,-d),0.);c+=mix(vec3(.25,.45,.9)*sat(nl+.2),vec3(2.2,.6,.12),sat(he*2.))*pow(1.-mu,3.)*(.35+he);return c;}
vec3 sky(vec3 d){vec3 S=uSd;vec3 c=galaxy(d,normalize(vec3(.35,.8,.4)),vec3(.95,.7,.6),vec3(.16,.30,.85),4.)*.45;c+=sunDisc(d,S,vec3(1.,.95,.88),.016,.6);
  vec3 A=dirv(-17.,15.),B=dirv(24.,25.);float ra=.42,rb=.285;vec3 X=normalize(mix(A,B,.585))*.96;vec3 dc=normalize(d-X);float g=length(d*dot(X,d)-X);
  // выброс: веер струй и кольцо обломков
  vec3 u=normalize(B-A),v=normalize(cross(u,X)),z=d*dot(X,d)-X;float px=dot(z,u),py=dot(z,v),an=atan(px,py);float rr=length(vec2(px*1.7,py));float st=pow(fbm(vec3(cos(an)*7.,sin(an)*7.,rr*1.2),6),2.6);float st2=pow(ridge(vec3(cos(an)*13.,sin(an)*13.,rr*3.),4),3.);
  vec3 ej=vec3(2.6,.70,.14)*st*exp(-rr*4.4)*5.+vec3(2.6,1.2,.4)*st2*exp(-rr*3.)*.9;ej+=vec3(1.8,.55,.15)*exp(-pow((rr-.62-.05*fbm(vec3(an*3.,1.,1.),4))/.035,2.))*(.3+st*5.)*.35;ej+=vec3(3.,1.6,.6)*exp(-g*9.)*1.2;
  vec3 dw=fbm3(d*3.,4)-.5;ej+=vec3(.55,.16,.06)*pow(fbm(d*5.+dw*3.,6),2.)*exp(-g*2.2)*1.4;ej*=smoothstep(.0,.55,dot(d,normalize(X)));c+=ej*.36;
  float ta,tb;bool ha=sph(d,A,ra,ta),hb=sph(d,B,rb,tb);if(ha&&(!hb||ta<tb)){c=world(d,A,ra,ta,X,S,3.,vec3(.10,.16,.24),vec3(.38,.33,.27));vis=0.;}else if(hb){c=world(d,B,rb,tb,X,S,17.,vec3(.24,.12,.08),vec3(.50,.36,.26));vis=0.;}
  c+=vec3(3.2,1.7,.65)*(.0042/(g*g+.0050))*(.55+.7*st)*smoothstep(0.,.5,dot(d,X))+ej*.07*(ha||hb?1.:0.);
  // крупные раскалённые обломки
  for(int i=0;i<34;i++){float f=float(i);float a=h11(f*3.1)*6.283,q=.16+.75*pow(h11(f*5.3+1.),1.5);vec3 p=normalize(X+(u*sin(a)*.62+v*cos(a))*q);float r=.004+.017*pow(h11(f*7.7),3.);float k=acos(clamp(dot(d,p),-1.,1.))/r;if(k<1.6){vec3 lc=(d-p)/r;float n=fbm(lc*1.1+f*3.,5);if(k<.72+n*.55){float hot=ridge(lc*1.3+f,4);vec3 N=normalize(lc-d*sqrt(max(0.,1.-k*k)));c=vec3(.10,.08,.07)*(max(dot(N,S),0.)*2.5+.1)+vec3(3.2,.7,.1)*smoothstep(.55,.8,hot)*.8+vec3(1.4,.4,.1)*max(dot(N,normalize(X-p)),0.)*.35;vis=0.;}}}
  return c;}`;
// 10 — пыльный свет над мёртвым флотом
SKY2[10] = /* glsl */`
float wreck(vec2 p,float s){float b=max(abs(p.x)-1.,abs(p.y)-.15*(1.-.55*smoothstep(-.2,1.,-p.x)));b=min(b,max(abs(p.x-.62)-.20,abs(p.y-.18)-.10));b=min(b,max(abs(p.x-.70)-.05,abs(p.y-.33)-.10));b=max(b,-(abs(p.x+.05+.12*sin(p.y*30.+s)+p.y*.8)-.07));for(int i=0;i<6;i++){float f=float(i);b=min(b,max(abs(p.x-(h11(f+s)*1.7-.85))-.04-.05*h11(f+s+2.),abs(p.y-.14)-.05*h11(f+s+4.)-.02));}return b;}
vec3 sky(vec3 d){vec3 S=uSd;vec3 c=galaxy(d,normalize(vec3(.2,.85,.4)),vec3(1.,.8,.6),vec3(.12,.32,.42),9.)*.45;vec3 w=fbm3(d*1.8+2.,5)-.5;float n=fbm(d*2.6+w*2.6,8),n2=fbm(d*2.2+w*2.+11.,7);float sd=max(dot(d,S),0.);
  c+=mix(vec3(.020,.115,.130),vec3(.42,.21,.075),smoothstep(-.05,1.,dot(d,S)))*pow(smoothstep(.34,.74,n),1.5)*.85;c+=vec3(.9,.48,.20)*pow(n2,3.)*pow(sd,3.)*2.;float dk=smoothstep(.50,.66,ridge(d*2.4+w*2.,6));c*=1.-.72*dk;vis=1.-.75*smoothstep(.36,.6,n);
  c+=sunDisc(d,S,vec3(1.,.80,.56),.021,.95)+vec3(.8,.42,.18)*pow(sd,9.)*.35;vis=1.;c+=moon(d,dirv(27.,20.),.17,normalize(vec3(-.86,.22,.30)),vec3(2.4,1.9,1.4),vec3(.40,.36,.31),21.,c);
  // силуэты флота вдали
  for(int i=0;i<13;i++){float f=float(i);float ya=h11(f*3.7+.3)*250.-125.,pi=h11(f*5.1+2.)*62.-24.;vec3 C=dirv(ya,pi);if(dot(d,C)<.8)continue;vec3 X=normalize(cross(C,vec3(0,1,0))),Y=cross(X,C);float sc=.035+.085*pow(h11(f*7.3),2.);float a=(h11(f*9.1)-.5)*1.5;vec2 p=vec2(dot(d,X),dot(d,Y))/sc;p=mat2(cos(a),sin(a),-sin(a),cos(a))*p;if(h11(f+.5)>.5)p.x=-p.x;float b=wreck(p,f*7.);if(b<.0){float ha=.35+.55*h11(f*2.3);
    vec3 hc=vec3(.035,.038,.042)*(1.+2.*step(.5,h21(floor(p*vec2(16.,26.)))));hc+=vec3(1.,.7,.45)*max(dot(Y*sign(p.y)*.8+X*.3,S),0.)*.16*smoothstep(-.09,-.0,b);hc+=vec3(1.,.6,.3)*step(.965,h21(floor(p*vec2(50.,60.))))*.5;c=mix(hc,c,ha*.72);vis=0.;}}
  return c;}`;
