// лёд с глубиной: трещины на трёх уровнях под поверхностью. p метры на поверхности, r направление взгляда внутрь (вдоль p.x, p.y, вниз), w размытие
export const DEEP = /* glsl */`
float ckl(vec2 p,float f,float s,float k){vec4 w=N4(vec3(p*f*.45,s+7.));float n=N4(vec3(p*f+(w.xy-.5)*1.1,s)).x;return pow(max(1.-abs(n*2.-1.),0.),k);}
vec3 deepIce(vec2 p,vec3 r,float w,vec3 sun,vec3 amb){float iz=1./max(r.z,.35);vec2 dr=r.xy*iz;float q=clamp(1.-w*.55,0.,1.);
  vec2 p1=p+dr*.25,p2=p+dr*1.3,p3=p+dr*4.;float cl=N4(vec3(p3*.055,3.)).x*.6+N4(vec3(p3*.17,8.)).x*.4,cm=N4(vec3(p2*.13,5.)).x*.55+N4(vec3(p2*.41,2.)).x*.45;
  float a=ckl(p1,.115,1.,34.)*q+ckl(p1,.33,4.,26.)*.45*q*q,b=ckl(p2,.07,9.,18.)*mix(.4,1.,q),c=ckl(p3,.032,14.,9.);
  float bub=smoothstep(.72,.86,N4(vec3(p2*1.9,6.)).x)*smoothstep(.52,.70,cm)*q;
  vec3 col=mix(vec3(.004,.035,.052),vec3(.022,.150,.180),smoothstep(.30,.72,cl))+vec3(.020,.115,.130)*smoothstep(.45,.80,cm);
  col+=vec3(.03,.21,.23)*c*.55+vec3(.10,.34,.36)*b*.45+vec3(.50,.66,.70)*a*.30+vec3(.25,.42,.45)*bub*.35;return col*(sun+amb);}
`;

