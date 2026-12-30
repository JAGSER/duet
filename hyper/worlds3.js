// Миры с большим событием. ev: at через сколько метров прямого участка, t сколько секунд волна идёт по небу, dir откуда, дальше свет после события. PH 0 небо до, 1 после
const d = (yaw, pitch) => { yaw *= Math.PI / 180; pitch *= Math.PI / 180; return [Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), -Math.cos(yaw) * Math.cos(pitch)]; };
export const SHOW = [
  { id: 11, off: 1, name: 'Сверхновая', sub: 'последний день звезды', sun: d(-9, 16), sunC: [4.0, 2.5, 1.15], a1: [1.5, .88, .34], a2: [1.45, .36, .07], fog: [.30, .16, .06, .00010], amb: 1.15, exp: .98, star: .8, flare: 0, cols: ['#7a3a06', '#ffd27a'],
    ev: { at: 1100, t: 3.4, dir: d(-9, 16), c: [5.5, 3.6, 1.7], dk: .72, sunC: [8.5, 6.2, 3.6], a1: [1.5, 1.05, .55], fog: [.75, .46, .20, .00020], amb: 1.35, exp: .92 } },
];
SHOW.push({ id: 12, off: 1, name: 'Удар', sub: 'небо падает на планету', sun: d(-108, 21), sunC: [4.2, 3.2, 2.4], a1: [1.5, .55, .12], a2: [.35, .75, 1.3], fog: [.13, .065, .04, .00006], amb: 1.25, exp: 1.02, star: 1, flare: .3, up: 1, land: 1, cols: ['#5a2412', '#ff9a4d'],
  ev: { at: 1500, t: 1.1, dir: d(7, 3), c: [5., 2.6, .9], dk: 0, l: 5900, pit: -.13, hit: 1, sunC: [3.4, 2.4, 1.7], a1: [1.5, .42, .06], fog: [.13, .055, .028, .00009], amb: 1.3, exp: 1.0 } });
SHOW.push({ id: 15, off: 1, name: 'Комета', sub: 'сквозь ледяное ядро', sun: d(34, 27), sunC: [2.3, 2.9, 2.9], a1: [.08, 1.35, .80], a2: [.45, .95, 1.4], fog: [.004, .022, .018, .00005], amb: 2.2, exp: 1.06, star: .9, flare: .4, cols: ['#06382c', '#7dffc6'],
  ev: { at: 1000, t: 5, dir: d(0, 3), c: [.5, 3., 1.7], dk: 0, sky: 0, l: 5600, hit: 1, nuc: 7.6, end: 9.4, hc: [.25, 2.6, 1.35], sunC: [2.3, 2.9, 2.9] } });
SHOW.push({ id: 13, name: 'Лунная база', sub: 'великий старт', sun: d(58, 25), sunC: [3.75, 3.62, 3.40], a1: [1.15, 1.12, 1.05], a2: [1.4, .72, .22], fog: [.0, .0, .0, .000001], amb: 1.0, exp: 1.0, star: .75, flare: .55, up: 1, flat: 1, land: 1, far: 1, len: 27000, cols: ['#3b3d42', '#e8e6df'] });
SHOW.push({ id: 14, name: 'Ледяной спутник', sub: 'океан и ледяные горы', sun: d(-66, 27), sunC: [3.0, 3.12, 3.30], a1: [.22, 1.20, 1.42], a2: [.75, 1.05, 1.25], fog: [.030, .055, .080, .000020], amb: 1.15, exp: 1.0, star: .8, flare: .5, up: 1, flat: 1, land: 1, far: 1, len: 28200, cols: ['#123f52', '#c9f2ff'] });
export const SKY3 = {};
SKY3[11] = /* glsl */`
// огонь: от тёмно-красного через рыжий к белому
vec3 fire(float t){t=max(t,0.);return vec3(1.,.235,.035)*t+vec3(.45,.55,.17)*t*t*.95+vec3(.2,.5,.75)*max(t-1.,0.)*max(t-1.,0.)*.8;}
vec3 star(vec3 d,vec3 C,float r,inout float hitv){float t;float b=dot(d,C),dc=sqrt(max(0.,1.-b*b));vec3 nr=normalize(d*b-C);
  if(sph(d,C,r,t)){hitv=1.;vec3 n=normalize(d*t-C);float mu=max(dot(n,-d),0.);vec3 w=fbm3(n*2.6+3.,5)-.5,w2=fbm3(n*11.+w*5.,4)-.5;
    float gr=ridge(n*17.+w*8.+w2*3.,6),big=fbm(n*2.7+w*2.6,6),fil=smoothstep(.50,.84,ridge(n*4.2+w*3.6,7)),act=smoothstep(.55,.74,fbm(n*3.6+w*3.+7.,5));
    float h=.13+.34*gr*gr*gr+.9*max(big-.42,0.)+act*(.7+gr)-fil*.22;h=max(h,.018);h*=mix(.55,1.,pow(mu,.45));h+=.55*pow(1.-mu,3.5)*(.4+1.2*fbm(n*16.+w*4.,4));
    // трещина, из которой вот-вот рванёт
    vec3 f=normalize(-C+cross(C,vec3(0,1,0))*-.35+vec3(0,-.25,0));float fa=acos(clamp(dot(n,f),-1.,1.)),ang=ridge(n*6.+w*2.,5);h+=exp(-fa*fa*26.)*2.6+exp(-fa*3.4)*(.15+1.3*pow(ang,3.));return fire(h*1.05);}
  float h=b<0.?9.:max(0.,(dc-r)/r);float an=fbm(nr*8.+3.,5),str=pow(fbm(nr*15.+an*2.5,6),2.4);float e=exp(-h/.016)*.9+exp(-h/(.06+.30*str))*(.06+2.4*str)+exp(-h/.42)*(.035+str*.42);vec3 c=fire(e);
  for(int i=0;i<13;i++){float fi=float(i);vec3 ap=normalize(cross(C,vec3(h11(fi*3.1)-.5,h11(fi*5.7+1.)-.5,h11(fi*7.3+2.)-.5)));vec3 bp=normalize(ap-C*dot(ap,C)),tn=normalize(cross(bp,C));float u=dot(nr,tn),v=(dc-r)/r;if(b<0.||dot(nr,bp)<.2)continue;float R=.07+.20*h11(fi*9.1);vec2 z=vec2(u,v);z+=(fbm3(vec3(z*9.,fi),5).xy-.5)*.17;float rd=length(z*vec2(1.,.60));float a=exp(-pow((rd-R)/(.010+.022*h11(fi)),2.))*(.10+2.2*pow(fbm(vec3(z*34.,fi+3.),5),2.4));c+=fire(a*1.25);}
  return c;}
vec3 sky(vec3 d){vec3 S=uSd;vec3 C=S;vec3 bg=galaxy(d,normalize(vec3(.75,.55,.2)),vec3(1.,.8,.6),vec3(.16,.26,.62),5.)*.40;float a=acos(clamp(dot(d,S),-1.,1.));
  vec3 e1=normalize(cross(S,vec3(0,1,0))),e2=cross(e1,S);vec3 pj=d-S*dot(d,S);vec2 q=vec2(dot(pj,e1),dot(pj,e2));vec3 P1=dirv(15.,21.);
#if PH==0
  vec3 dw=fbm3(d*2.4,5)-.5;float hv=0.;vec3 c=star(d,C,.345,hv);bg+=fire(.55*pow(fbm(d*3.+dw*3.,7),4.)*exp(-a*1.7)*1.6)+vec3(.05,.02,.012)*pow(fbm(d*2.+dw*2.+5.,6),3.);vec3 col=bg*(1.-hv)*smoothstep(.2,.9,a)+c;vis=(1.-hv)*smoothstep(.40,1.05,a);
  // диск из газа, сорванного со звезды, проходит перед ней
  vec3 ax=normalize(vec3(.30,.90,.34));float pt=dot(C,ax)/dot(d,ax);if(pt>0.){vec3 z=d*pt-C;float rr=length(z);if(rr<1.5&&rr>.37){vec3 u1=normalize(cross(ax,vec3(0,0,1))),u2=cross(ax,u1);float ph=atan(dot(z,u1),dot(z,u2)),lg=log(rr)*2.6;vec3 sq=vec3(cos(ph+lg)*2.2,sin(ph+lg)*2.2,rr*4.);vec3 dq=fbm3(sq*1.2,4)-.5;float n=fbm(sq*1.7+dq*2.2,8),f=ridge(sq*vec3(3.,3.,5.)+dq*3.,6);float al=smoothstep(.42,.70,n+f*.12)*smoothstep(.37,.50,rr)*smoothstep(1.5,.75,rr);
      float ds=step(.80,N4(floor(d*420.)+.5).x)*step(.6,N4(floor(d*420.)+7.5).y);vec3 gc=fire((.05+.42*f*f)*(.35+1.3*exp(-(rr-.37)*3.0)))+vec3(1.,.6,.28)*ds*.45*al;float fr=pt<1.?1.:1.-hv;col=mix(col,gc,al*.80*fr);vis*=1.-al*fr;}}
  // планета с кольцом
  {float t;vec3 L=normalize(C-P1*.8);if(sph(d,P1,.085,t)){vec3 n=normalize(d*t-P1);float nl=dot(n,L);vec3 w=fbm3(n*4.,5)-.5;vec3 al=mix(vec3(.20,.16,.15),vec3(.52,.44,.36),fbm(n*3.+w*2.5,7));al=mix(al,vec3(.75,.68,.60),smoothstep(.52,.66,fbm(n*4.+w*5.+3.,7))*.8);col=al*(max(nl,0.)*vec3(1.9,1.15,.55)+vec3(.05,.03,.025))+vec3(1.1,.42,.12)*pow(1.-max(dot(n,-d),0.),3.5)*smoothstep(-.2,.7,nl);vis=0.;}}
  return col;
#else
  // взрыв: слепящее ядро, рваные оболочки, лучи; газ затопил небо
  vec3 w=fbm3(d*2.6+4.,5)-.5,w2=fbm3(d*7.+w*4.,5)-.5;float an=atan(q.x,q.y);vec3 rd=vec3(cos(an),sin(an),0.);float ray=pow(ridge(rd*7.+w*.6,5),3.),ray2=pow(ridge(rd*21.+w*.9+a*.4,4),4.);
  float gas=fbm(d*3.2+w*3.4,8);float hole=smoothstep(.30,.62,fbm(d*2.1+w*2.6+9.,6)+.12*exp(-a*2.));float e=.004+.85*pow(max(gas-.34,0.)*2.1,2.8)*(.25+1.2*exp(-a*1.3))*hole;
  for(int k=0;k<3;k++){float fk=float(k);float R=.40+.30*fk+w.x*(.20+.10*fk)+.12*(fbm(rd*5.+fk*7.,5)-.5);float x=(a-R)/(.050+.05*fk);float f=ridge(d*(9.-2.*fk)+w*5.+w2*1.6+fk*5.,8),f3=ridge(d*(23.-5.*fk)+w*8.+w2*3.,6);float sh=exp(-x*x)*1.5+.45*exp(-max(R-a,0.)*4.)*step(a,R);e+=sh*(pow(f,5.)*1.5+pow(f3,4.)*.55*f+.03)*(1.-.24*fk);}
  e+=ray*exp(-a*4.2)*1.1*(.4+gas)+ray2*exp(-a*4.)*.35;e+=.0085/(a*a+.0045)+.45*exp(-a*7.);vec3 col=fire(e)+bg*1.1*exp(-e*5.)+vec3(.03,.05,.10)*(1.-hole)*exp(-e*4.);col+=vec3(1.,.86,.62)*exp(-a*a*900.)*24.;
  // планета, сдутая в пыль: раскалённый огрызок и хвост от звезды
  {vec3 o=normalize(P1-S*dot(P1,S)),o2=cross(o,S);vec3 z=d-P1;float u=dot(z,o),v=dot(z,o2);float tw=.075+max(u,0.)*.36;vec3 nq=vec3(u*6.,v*20./(1.+u*3.),2.);vec3 dq=fbm3(nq,5)-.5;float n=fbm(nq+dq*2.6,8),r2=ridge(nq*vec3(1.2,1.8,1.)+dq*2.,7);float tl=smoothstep(-.075,.02,u)*exp(-max(u,0.)*1.3)*exp(-v*v/(tw*tw))*smoothstep(.30,.52,n);col=mix(col,vec3(.030,.013,.010)+fire(.9*pow(r2,5.)+.7*smoothstep(.03,-.07,u)+.10*n),tl*.97);
    float t;if(sph(d,P1,.080,t)){vec3 n3=normalize(d*t-P1);vec3 L=normalize(C-P1*.8);vec3 w3=fbm3(n3*3.,5)-.5;float ed=smoothstep(.44,.52,fbm(n3*4.+w3*3.,7)+.10+dot(n3,L)*.22);float cr=ridge(n3*3.4+w3*2.4+2.,7);vec3 pc=vec3(.10,.065,.05)*(.10+max(dot(n3,L),0.)*2.2)*(.5+fbm(n3*14.,5))+fire(smoothstep(.66,.95,cr)*1.1+pow(max(dot(n3,L),0.),6.)*.8);col=mix(col,pc,ed);}}
  // обломки с огненными хвостами
  for(int i=0;i<46;i++){float f=float(i);float aa=h11(f*3.1)*6.283,rr=.20+1.0*pow(h11(f*5.3+1.),1.3);vec3 p=normalize(S+(e1*sin(aa)+e2*cos(aa))*rr);float r=.0025+.017*pow(h11(f*7.7),4.);vec3 o=normalize(p-S*dot(p,S));vec3 z=d-p;float u=dot(z,o),v=length(z-o*u);if(v<r*3.&&u>-r*3.&&u<r*24.){vec3 zz=z/r;vec3 w3=fbm3(zz*.7+f*3.,4)-.5;float k=length(zz*vec3(1.,1.2,1.)+w3*1.5);float ww=1.+.05*u/r;col+=fire(exp(-v*v/(r*r*ww)*1.5)*exp(-max(u,0.)/r*.17)*smoothstep(-r*1.2,r*.4,u)*.8*(.4+fbm(zz*vec3(1.5)+f,4)));if(k<.95){vec3 nn=normalize(zz+w3*2.);col=vec3(.05,.03,.022)*(.4+fbm(zz*3.,4))+fire(pow(max(dot(nn,-o),0.),2.)*1.1+.5*smoothstep(.62,.9,ridge(zz*.9+f,5)));}}}
  vis=.0;return min(col,vec3(60.));
#endif
}`;

SKY3[12] = /* glsl */`
vec3 sky(vec3 d){vec3 S=uSd;float y=d.y;vec3 I=dirv(7.,0.);vec3 bg=galaxy(d,normalize(vec3(.55,.62,.56)),vec3(1.,.82,.66),vec3(.22,.34,.80),3.)*.26;vec3 c=bg;
  float ca=dot(normalize(vec3(d.x,0.,d.z)+1e-4),normalize(vec3(S.x,0.,S.z)));
  // два спутника, один расколот
  vec3 b0=vec3(0);vec3 m=moon(d,dirv(-21.,33.),.085,S,vec3(2.6,2.2,1.9),vec3(.46,.40,.36),4.,b0);if(vis<.5)c=m;float v0=vis;
  vis=1.;m=moon(d,dirv(31.,46.),.030,S,vec3(2.4,2.1,1.9),vec3(.40,.38,.40),8.,b0);if(vis<.5)c=m;vis=min(vis,v0);
  c+=sunDisc(d,S,vec3(1.,.86,.70),.016,.55);
#if PH==0
  float g=exp(-max(y,0.)*13.);c+=vec3(.42,.17,.075)*g*(.35+.65*smoothstep(-.5,1.,ca))+vec3(.9,.42,.18)*exp(-max(y,0.)*48.)*.35;vis*=1.-g*.75;
#else
  // пыль поднялась и подсвечена снизу
  float b=acos(clamp(dot(d,I),-1.,1.));vec3 w=fbm3(d*3.+2.,5)-.5;float n=fbm(vec3(d.x*5.,d.y*8.,d.z*5.)+w*3.,8),n1=fbm(vec3(d.x*5.,d.y*8.,d.z*5.)+w*3.+I*.12,6);float near=exp(-b*1.9);float g=smoothstep(.0,1.,exp(-max(y,0.)*mix(17.,6.,near))*(.35+1.5*n))*(.35+.65*near);
  vec3 dc=mix(vec3(.050,.022,.014),vec3(.30,.125,.055),n)*(.35+1.1*near)+vec3(1.5,.42,.07)*clamp((n-n1)*3.,0.,1.)*near*1.2;c=mix(c,dc,clamp(g*.92,0.,1.));c+=vec3(1.5,.42,.07)*exp(-b*8.)*.7+vec3(.42,.16,.065)*exp(-max(y,0.)*40.)*.6;vis*=1.-g;
#endif
  if(y<0.){float t=.09/(-y+.004);vec2 q=d.xz*t;vec3 w=fbm3(vec3(q*.7,1.),4)-.5;float n=fbm(vec3(q*1.6+w.xy*2.,3.),7);vec3 gc=mix(vec3(.20,.070,.030),vec3(.46,.20,.095),n)*(.5+.8*smoothstep(-.6,1.,ca))*.75;
#if PH==1
    gc+=vec3(.9,.25,.04)*exp(-acos(clamp(dot(normalize(d*vec3(1,0,1)),I),-1.,1.))*1.8)*.35;
#endif
    c=mix(c,gc,smoothstep(.002,-.004,y));vis=0.;}
  return c;}`;

SKY3[15] = /* glsl */`
vec3 sky(vec3 d){vec3 S=uSd;vec3 bg=galaxy(d,normalize(vec3(-.5,.62,.6)),vec3(.75,.95,.9),vec3(.10,.34,.42),21.)*.42;vec3 A=dirv(-4.,6.);float ca=clamp(dot(d,A),-1.,1.),a=acos(ca);
  // хвост: струи расходятся от точки впереди и обтекают весь путь
  vec3 pj=normalize(d-A*ca+1e-5);vec3 w0=fbm3(d*1.7+3.,4)-.5;vec3 q=vec3(pj*2.1+w0*1.3)+vec3(0.,0.,a*.55);vec3 w=fbm3(q*1.4+7.,5)-.5;
  float n=fbm(vec3(q.xy*2.4+w.xy*2.2,q.z*1.2+w.z),8),f=ridge(vec3(q.xy*3.1,q.z*1.1)+w*2.3,8),f2=ridge(vec3(q.xy*7.5,q.z*2.2)+w*4.2,6);float band=smoothstep(.50,.78,fbm(pj*1.5+w0*1.2+11.,4)+.10);
  float dens=band*smoothstep(.40,.74,n)*(.30+.70*smoothstep(2.9,.5,a));float fil=pow(f,6.)*(.15+1.7*n*n);
  vec3 c=bg*(1.-.8*dens);c+=vec3(.006,.085,.056)*dens*dens*1.3+vec3(.06,.80,.44)*fil*dens*1.25+vec3(.55,1.2,.95)*pow(f2,8.)*f*dens*1.1+vec3(.010,.060,.11)*pow(n,3.)*(1.-band)*.9;
  c+=vec3(.0015,.0085,.0090)*(.3+1.4*n)+vec3(.05,.55,.33)*exp(-a*5.)*.12;
  // далёкая ледяная планета
  vec3 b0=vec3(0);vec3 m=moon(d,dirv(-33.,30.),.060,S,vec3(2.,2.5,2.6),vec3(.40,.55,.60),6.,b0);if(vis<.5)c=m+vec3(.02,.16,.10)*dens;float v0=vis;vis=min(v0,1.-dens*.85);
  c+=sunDisc(d,S,vec3(.80,1.,.97),.013,.5);return c;}`;

SKY3[13] = /* glsl */`
uniform sampler2D uEa;
vec3 sky(vec3 d){vec3 S=uSd;vec3 c=galaxy(d,normalize(vec3(.35,.80,.50)),vec3(1.,.90,.80),vec3(.40,.50,.80),9.)*.035;
  vec3 C=dirv(-4.,15.);float r=.205;vec3 e1=normalize(cross(C,vec3(0.,1.,0.))),e2=cross(e1,C);vec2 q=vec2(dot(d,e1),dot(d,e2))/sin(r);float q2=dot(q,q);float ed=(sqrt(q2)-1.)*r;
  if(dot(d,C)>0.){vec3 L=normalize(vec3(.62,.30,.72));if(q2<1.){vec3 n=vec3(q,sqrt(1.-q2));float nl=dot(n,L);vec3 t=texture2D(uEa,q*.4985+.5).rgb;t=pow(t,vec3(2.0));float dy=smoothstep(-.10,.22,nl);vec3 e=t*vec3(3.1,3.05,3.0)*max(nl,0.)*1.15+t*.004;vec3 hv=normalize(L+vec3(0.,0.,1.));float sea=smoothstep(.05,.0,t.r-t.b*.8);e+=vec3(1.,.95,.85)*pow(max(dot(n,hv),0.),60.)*.10*sea;float fr=pow(1.-n.z,2.6);e=mix(e,vec3(.22,.50,1.15)*dy*1.25,clamp(fr*.92,0.,1.));c=mix(e,c,smoothstep(-.0006,.0006,ed));vis=0.;}
    else{float dy=smoothstep(-.25,.5,dot(normalize(q),L.xy/length(L.xy))*.8+.15);c+=vec3(.16,.42,1.15)*exp(-ed*95.)*1.05*dy+vec3(.05,.14,.42)*exp(-ed*17.)*.22*dy;vis*=1.-exp(-ed*60.);}}
  c+=sunDisc(d,S,vec3(1.,.97,.92),.0125,.42);
  // холмы на горизонте и грунт под ними
  float az=atan(d.x,-d.z);vec3 ap=vec3(sin(az),cos(az),0.);for(int i=0;i<3;i++){float fi=float(i);float hh=(.012+.050*pow(fbm(ap*(3.2+fi*2.4)+fi*9.,5),1.7))*(1.25-.33*fi)-.003;float e=smoothstep(.0008,-.0008,d.y-hh);if(e>0.){float h2=(.012+.050*pow(fbm(vec3(sin(az+.012),cos(az+.012),0.)*(3.2+fi*2.4)+fi*9.,5),1.7))*(1.25-.33*fi)-.003;float sl=clamp((h2-hh)*85.,-1.,1.);vec3 p=vec3(ap.xy*(26.+fi*9.),d.y*170.);float n=fbm(p+fi*3.,6),g=fbm(p+vec3(.35,.0,.2)+fi*3.,5)-n;float li=clamp(.42-sl*sign(sin(az-1.0))*.5+g*2.4,0.03,1.);c=mix(c,vec3(1.,.985,.955)*(.10+.30*n)*li*1.55*(.75+.18*(2.-fi)),e);vis*=1.-e;}}
  if(d.y<.0){vec2 g=d.xz/(-d.y+.004)*.12;float n=fbm(vec3(g,1.),6);vec3 gc=vec3(1.,.985,.955)*(.15+.20*n);c=mix(c,gc,smoothstep(0.,-.006,d.y));vis=0.;}
  return c;}`;

// газовый гигант с кольцами (карта настоящего Юпитера), ледяные обрывы на горизонте
SKY3[14] = /* glsl */`
uniform sampler2D uEa;
float rgD(float q){float n=N4(vec3(q*9.,3.,1.)).x*.45+N4(vec3(q*31.,7.,2.)).x*.33+N4(vec3(q*97.,1.,5.)).x*.22;float g=smoothstep(1.30,1.36,q)*smoothstep(2.36,2.30,q);g*=1.-.93*smoothstep(.030,.018,abs(q-1.98));g*=1.-.6*smoothstep(.012,.006,abs(q-2.21));return g*mix(.35,1.,smoothstep(1.36,1.62,q))*(.30+1.05*n);}
vec3 sky(vec3 d){vec3 S=uSd;vec3 c=galaxy(d,normalize(vec3(-.62,.55,.56)),vec3(1.,.90,.82),vec3(.26,.42,.80),13.)*.16;
  // планета и кольца без перспективы, как в длиннофокусный объектив: оси x вправо, y вверх, z к зрителю
  vec3 C=dirv(13.,24.),rg=normalize(cross(C,vec3(0.,1.,0.))),ug=cross(rg,C);float b=dot(d,C);vec3 L=normalize(vec3(-.66,.36,.66));const float R0=.40,op=.27,rl=.34;vec3 Nr=vec3(-sin(rl)*cos(op),cos(rl)*cos(op),-sin(op));
  if(b>.2){vec2 q=vec2(dot(d,rg),dot(d,ug))/b/R0;float q2=dot(q,q),px=.0022/R0;float z=sqrt(max(1.-q2,0.));vec3 n=vec3(q,z);
    if(q2<1.){vec3 e1=normalize(cross(Nr,vec3(0.,0.,1.))),e2=cross(e1,Nr);float la=asin(clamp(dot(n,Nr),-1.,1.)),lo=atan(dot(n,-e1),dot(n,-e2));if(abs(lo)>1.5708)lo=lo>0.?lo-3.14159:lo+3.14159;vec2 uv=vec2(clamp(.5+lo/3.14159*.98-.10,0.003,.997),.5+la/3.14159);
      vec3 w=fbm3(vec3(lo*7.,la*24.,1.),5)-.5;uv+=vec2(w.x*.008,w.y*.0030);vec3 t0=texture2D(uEa,uv).rgb;float fi=ridge(vec3(lo*17.,la*95.,2.)+w*5.,4);t0*=.90+.24*(fi-.42);t0=pow(t0,vec3(1.75));
      float nl=dot(n,L),dy=smoothstep(-.12,.32,nl),tt=-dot(n,Nr)/dot(L,Nr),sh=0.;if(tt>0.)sh=rgD(length(n+L*tt));
      vec3 pc=t0*vec3(1.55,1.64,1.70)*max(nl,0.)*(1.-.60*clamp(sh*1.3,0.,1.))+t0*.006;float fr=pow(1.-z,2.6);pc=mix(pc,vec3(.34,.68,.82)*dy*.95,clamp(fr*.80,0.,1.));c=mix(pc,c,smoothstep(1.-px*2.,1.,sqrt(q2)));vis=0.;}
    else{float ed=(sqrt(q2)-1.)*R0,dy=smoothstep(-.35,.6,dot(normalize(q),normalize(L.xy)));c+=vec3(.16,.42,.55)*exp(-ed*120.)*.62*dy+vec3(.04,.10,.15)*exp(-ed*14.)*.16*dy;vis*=1.-exp(-ed*40.);}
    float zr=-(Nr.x*q.x+Nr.y*q.y)/Nr.z;vec3 p=vec3(q,zr);float rr=length(p),a=rgD(rr);if(a>0.&&(q2>1.||zr>0.)){float ps=dot(p,L),dd=length(p-L*ps),s0=ps<0.?smoothstep(.96,1.04,dd):1.,nn=N4(vec3(rr*24.,9.,4.)).x;vec3 rc=mix(vec3(.42,.43,.43),vec3(.60,.51,.41),nn)*(.05+.95*s0);float al=clamp(a*1.02,0.,.95);c=mix(c,rc*(.35+.75*a),al);vis*=1.-al;}}
  c+=sunDisc(d,S,vec3(.95,.98,1.),.0135,.45);
  // дальние горы: острые гребни в снегу
  float az=atan(d.x,-d.z);for(int i=0;i<3;i++){float fi=float(i);float f=6.+fi*5.;vec3 ap=vec3(sin(az)*f,cos(az)*f,fi*7.);float pl=ridge(ap,6);float hh=.002+.150*pow(max(pl-.18,0.),1.5)*(1.15-.30*fi)*(.12+smoothstep(.34,.66,fbm(ap*.42+3.,3)));float e=smoothstep(.0008,-.0008,d.y-hh);
    if(e>0.){vec3 p=vec3(ap.xy*3.2,d.y*46.+fi*3.);float r0=ridge(p,6),r1=ridge(p+vec3(cos(az)*.16,-sin(az)*.16,.05),6);float li=clamp(.42+(r0-r1)*3.4*sign(sin(az+1.15)),.0,1.);vec3 wc=mix(vec3(.07,.19,.27),vec3(.70,.80,.87),li)*(.72+.4*r0);c=mix(c,wc*(.62+.10*(2.-fi)),e);vis*=1.-e;}}
  if(d.y<0.){vec2 g=d.xz/(-d.y+.004)*.12;float n=fbm(vec3(g,1.),6);c=mix(c,vec3(.52,.60,.68)*(.75+.5*n),smoothstep(0.,-.006,d.y));vis=0.;}
  return c;}`;
