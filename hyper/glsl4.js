// Живая поверхность планет и большие события на горизонте (миры с land: 1)
import { NOISE, WORLD } from './glsl.js';
export const landFS = NOISE + WORLD + /* glsl */`
varying vec2 vP;uniform mat4 uIVP;uniform float uEx,uGY;uniform vec2 uGO;
#ifdef MOB
#define STP 9
#else
#define STP 22
#endif
vec3 fire(float t){t=max(t,0.);return vec3(1.,.20,.025)*t+vec3(.60,.36,.06)*t*t*.95+vec3(.2,.5,.6)*max(t-1.3,0.)*max(t-1.3,0.)*.6;}
#if WLD==12
#define HT 250.
float Hg(vec2 p,int o){float b=fbm(vec3(p/1500.,1.),4)+ (o>1?(fbm(vec3(p/170.,3.),3)-.45)*.07:0.);float h=smoothstep(.475,.500,b)*.40+smoothstep(.535,.555,b)*.32+smoothstep(.60,.62,b)*.20;h+=(o>1?fbm(vec3(p/90.,5.),4)*.10:.045);return h;}
vec3 alb(vec2 p,float h,float sl){float n=fbm(vec3(p/240.,2.),6),st=N4(vec3(h*34.,p*.0012)).x;vec3 a=mix(vec3(.24,.085,.036),vec3(.52,.25,.125),n);a=mix(a,mix(vec3(.15,.052,.028),vec3(.44,.20,.11),st),smoothstep(.10,.45,sl));return a*(.75+.5*N4(vec3(p/23.,1.)).x);}
#endif
vec3 hazeC(int k,vec3 D){return env(k,normalize(vec3(D.x,.015,D.z)),3.);}
void main(){vec4 h4=uIVP*vec4(vP,1.,1.);vec3 D=normalize(h4.xyz/h4.w-uCam);int k=(uPoS<1e8&&thr(D))?1:0;if(abs(uWk[k]-float(WLD))>.5)discard;
  float x=k==0?uEx:-99.;vec3 S=uSun[k],I=uEv.xyz;vec4 o=vec4(0.);vec3 Ih=normalize(vec3(I.x,0.,I.z));
#if WLD==12
  float az=atan(dot(D,vec3(-Ih.z,0.,Ih.x)),dot(D,Ih)),el=asin(clamp(D.y,-1.,1.));float Ld=max(9000.-400.*max(x,0.),6200.);
  // купол огня на горизонте
  float gr=x>0.?1.-exp(-x*.62):0.,Ra=.34*gr;vec3 dome=vec3(0.);float da=0.;
  if(x>0.&&el>-.03&&abs(az)<.9&&el<.8){vec2 q=vec2(az,el+.02);float r=length(q);float cool=smoothstep(.4,4.2,x);
    vec3 w=fbm3(vec3(q*7.,x*.05),4)-.5;
    if(r<Ra){vec3 n=vec3(q/Ra,sqrt(max(1.-r*r/(Ra*Ra),0.)));vec3 np=n*2.3+vec3(0.,-x*.05,0.);vec3 w3=fbm3(np*1.5,4)-.5;float cr=ridge(np*1.7+w3*2.,7),sm2=fbm(np*2.2+w3*2.5+3.,6);float hot=mix(1.4,.0,cool);float up2=smoothstep(.0,.9,n.y);float e=pow(cr,3.6)*(2.6-.5*cool)*(1.2-.5*up2)+hot*.8+exp(-n.y*5.)*.75+pow(1.-n.z,2.5)*.35;float cl=smoothstep(.40,.56,sm2+.10*cool-.10+n.y*.12)*(.35+.65*cool);e=mix(e,e*.22,cl);dome=fire(e)+vec3(.12,.066,.045)*cl*(.10+2.0*sm2*sm2)*(.4+1.1*max(dot(n,vec3(-.6,.6,.5)),0.));da=smoothstep(Ra,Ra*.985,r);}
    // выброс породы вокруг подножия
    float a2=atan(q.x,q.y);float jet=smoothstep(.30,.80,ridge(vec3(sin(a2)*5.,cos(a2)*5.,1.+x*.02)+w*.7,5));float ru=r/max(Ra,.01);float ej=smoothstep(.75,1.,ru)*exp(-max(ru-1.,0.)*mix(1.6,3.2,abs(cos(a2))))*jet*(.25+.75*smoothstep(1.,.45,abs(cos(a2))))*2.2;float n=fbm(vec3(q*16./(.4+gr),2.)+vec3(0.,-x*.25,0.)+w*2.,6);ej*=smoothstep(.25,.62,n);float base=exp(-pow(max(q.y,0.)/(.05+.05*gr),2.))*smoothstep(Ra*2.6,Ra*.9,abs(q.x))*smoothstep(.30,.60,n)*1.2;float ea=clamp(ej+base,0.,1.)*gr;vec3 ec=mix(vec3(.13,.055,.030),vec3(.42,.19,.09),n)+fire(1.5*exp(-max(ru-.95,0.)*2.4)*(.15+1.3*n*n)*(1.-.35*cool));dome=mix(dome,ec,ea*(da>0.?.75:1.));da=max(da,ea);
    // летящие глыбы
    #ifdef MOB
    for(int i=0;i<9;i++){
    #else
    for(int i=0;i<18;i++){
    #endif
      float f=float(i),t=x-.15-h11(f*3.3)*2.2;if(t<0.)continue;float sg=h11(f*7.1)*2.-1.;float v=.12+.16*h11(f*5.7),aa=sg*1.05;vec2 p=vec2(sin(aa),cos(aa)*1.15)*v*t-vec2(0.,.011*t*t)+vec2(sin(aa),cos(aa))*.10;if(p.y<-.02)continue;float rr=(.007+.026*pow(h11(f*9.9),2.5))*(1.+t*.10);vec2 vel=normalize(vec2(sin(aa),cos(aa)*1.15)*v-vec2(0.,.022*t));vec2 z=q-p;float u=dot(z,vel),vv=dot(z,vec2(-vel.y,vel.x));if(u>rr*2.||u<-rr*13.||abs(vv)>rr*3.)continue;
      float tn=fbm(vec3(z/rr*.8,f*3.)+vec3(vel*x*2.,0.),4);float ta=exp(-vv*vv/(rr*rr*(.5+.10*max(-u/rr,0.))))*exp(min(u,0.)/rr*.20)*smoothstep(rr,-rr*.4,u)*smoothstep(.25,.6,tn+.12);dome=mix(dome,vec3(.17,.075,.040)+fire(.9*exp(min(u,0.)/rr*.55)*(.4+tn)),ta*.85);da=max(da,ta*.85);
      float c2=cos(x*(.6+h11(f))+f),s2=sin(x*(.6+h11(f))+f);vec2 zz=mat2(c2,-s2,s2,c2)*z/rr;float rk=length(zz)+ (fbm(vec3(zz*1.1,f*7.),3)-.45)*.9;if(rk<1.){vec3 rn=vec3(zz,sqrt(max(1.-dot(zz,zz),0.)));float bu=fbm(rn*2.6+f,5);float cr=ridge(rn*1.6+f*2.,5);vec2 lc=normalize(-p-vec2(0.,.05));float li=max(dot(normalize(vec3(z/rr,.6)),vec3(lc,.25)),0.);dome=mix(vec3(.16,.09,.06)*(.2+bu)*(.25+li*3.6*vec3(1.6,.8,.35)),fire(1.),smoothstep(.62,.9,cr)*.55);da=1.;}}
  }
  // сам астероид падает из темноты
  if(x>-9.&&x<.05){float t=(x+9.)/9.;t=t*t*(.35+.65*t);vec3 A0=normalize(vec3(-.52,.86,-.62)),A1=normalize(I*vec3(1.,.0,1.)+vec3(0.,-.03,0.));vec3 C=normalize(mix(A0,A1,t));float R=mix(.035,.125,t);vec3 vel=normalize(A1-A0);vel=normalize(vel-C*dot(vel,C));vec3 z=D-C;float u=dot(z,vel),vv=length(z-vel*u);float hot=smoothstep(.10,.85,t);
    if(dot(D,C)>0.&&vv<R*3.6&&u<R*2.4&&u>-R*13.){float wd=R*(.95+.10*max(-u/R,0.));vec3 tp=vec3(vv/R*1.2,u/R*.42+x*2.6,dot(z,cross(vel,C))/R*1.3);float n=fbm(tp+fbm3(tp*1.3,3)*1.5,6);float tail=exp(-vv*vv/(wd*wd)*1.4)*exp(min(u,0.)/R*.23)*smoothstep(R*1.1,-R*.3,u)*smoothstep(.22,.70,n);float bow=exp(-pow((length(vec2(vv,u))-R*1.13)/(R*.12),2.))*smoothstep(-.4,.9,u/R);vec3 fc=fire((tail*1.8+bow*1.5)*hot)+vec3(.16,.10,.07)*tail*(1.-hot);dome+=fc;da=max(da,clamp(tail*.8,0.,1.));
      float tt;float b=dot(D,C),q2=1.-b*b;if(b>0.&&q2<R*R){vec3 n3=normalize(D*(b-sqrt(max(R*R-q2,0.)))-C);float an=x*.35;vec3 m=n3;m.xz=mat2(cos(an),-sin(an),sin(an),cos(an))*m.xz;float bu=fbm(m*2.4+5.,6);float ed=sqrt(q2)/R+(fbm(m*2.+1.,4)-.45)*.35;if(ed<1.){vec3 g3=vec3(fbm(m*2.4+vec3(5.12,5.,5.),5),fbm(m*2.4+vec3(5.,5.12,5.),5),fbm(m*2.4+vec3(5.,5.,5.12),5))-fbm(m*2.4+5.,5);vec3 nn=normalize(n3-g3*4.);float cr=ridge(m*2.1+2.,6);vec3 rc=vec3(.20,.15,.125)*(.35+bu)*(max(dot(nn,S),0.)*uSunC[k]+.05);rc+=fire(hot*(smoothstep(.60,.92,cr)*1.1+pow(max(dot(n3,vel),0.),2.2)*1.7*(.5+bu)));dome=mix(rc,dome,.0);da=1.;}}}}
  if(el>-.03){float hz=smoothstep(-.0035,.0015,D.y);dome*=1.;o=vec4(dome,da)*hz;}
#endif
  if(D.y<-.0012){
    float top=uGY+HT-uCam.y,bot=uGY-uCam.y;float t0=max(top/D.y,0.),t1=bot/D.y;if(bot>0.)discard;float t=t0,pt=t0,ph=1.;float hh=0.,rel=1.;float dn=fract(52.98*fract(dot(gl_FragCoord.xy,vec2(.0671,.00584))));bool hit=false;
    float st=(t1-t0)/float(STP);t=t0+st*dn;for(int i=0;i<STP;i++){vec2 p=uGO+uCam.xz+D.xz*t;hh=Hg(p,1);rel=(uCam.y+D.y*t-uGY)/HT;if(rel<hh){hit=true;break;}pt=t;ph=rel-hh;t+=st;}
    if(hit){float a=pt,b=t;for(int i=0;i<4;i++){float m=(a+b)*.5;vec2 p=uGO+uCam.xz+D.xz*m;if((uCam.y+D.y*m-uGY)/HT<Hg(p,1))b=m;else a=m;}t=b;}else t=t1;
    vec2 p=uGO+uCam.xz+D.xz*t;float dist=t;float e=max(5.,dist*.0045);float h0=Hg(p,2),hx=Hg(p+vec2(e,0.),2),hz=Hg(p+vec2(0.,e),2);vec3 N=normalize(vec3((h0-hx)*HT/e,1.,(h0-hz)*HT/e));float lod=exp(-dist/9000.);N=normalize(mix(vec3(0.,1.,0.),N,lod*.9+.1));
    float sh=1.;{vec2 sd=S.xz/max(length(S.xz),.1);float sl=S.y/max(length(S.xz),.1);for(int i=1;i<4;i++){float q=60.*float(i*i);sh=min(sh,smoothstep(-.14,.02,h0+.03+q*sl/HT-Hg(p+sd*q,1)));}sh=mix(1.,sh,lod);}
    vec3 al=alb(p,h0,1.-N.y);float nl=max(dot(N,S),0.);vec3 col=al*(env(k,N,6.5)*uAmb[k]*(.55+.45*smoothstep(0.,.5,h0))+nl*sh*uSunC[k]);
#if WLD==12
    if(x>0.){vec2 c2=Ih.xz*Ld;vec2 rp=D.xz*t-c2;float r=length(rp);vec3 Lf=normalize(vec3(-rp.x,900.*gr,-rp.y));float fl=max(dot(N,Lf),0.);float pw=mix(9.,3.2,smoothstep(0.,6.,x))*gr;col+=al*fire(1.)*fl*pw*(1.4*exp(-r/5200.)+.12);
      float R=1700.+1150.*x,wv=(r-R)/(260.+60.*x);float dn2=fbm(vec3(p/300.,x*.4),5);float wl=exp(-wv*wv)*smoothstep(.2,.6,dn2+.25)*smoothstep(9.,6.5,x);vec3 dc=vec3(.52,.24,.115)*(.4+dn2)*(uSunC[k]*.25+env(k,vec3(0.,1.,0.),6.5)*uAmb[k])+fire(.55*exp(-max(x-1.,0.)*.35)+.10);col=mix(col,dc,clamp(wl*1.3,0.,.95));float in2=smoothstep(R,R-1600.,r)*exp(-max(R-r,0.)/4200.);col=mix(col,dc*.55,in2*.45*smoothstep(.3,.6,dn2));col+=fire(pow(ridge(vec3(p/420.,1.),5),6.)*2.2)*exp(-max(r-1900.*gr,0.)/900.)*gr;}
#endif
    float hzf=1.-exp(-pow(dist/12000.,1.35));col=mix(col,hazeC(k,D),clamp(hzf,0.,1.));o=vec4(col,1.);}
  if(o.a<.002&&dot(o.rgb,o.rgb)<1e-6)discard;gl_FragColor=o;}`;
