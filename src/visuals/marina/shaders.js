// The Marina's shaders. C is the list of colours, in the order set out in colours.js.
import { EYE, F, HORIZON } from './helpers.js';

const COMMON = `#version 300 es
precision highp float;
uniform vec3 C[28];
uniform float time;
float h2(vec2 p){p=fract(p*vec2(.1031,.1030));p+=dot(p,p.yx+33.33);return fract((p.x+p.y)*p.x);}
float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h2(i),h2(i+vec2(1,0)),f.x),mix(h2(i+vec2(0,1)),h2(i+vec2(1,1)),f.x),f.y);}
float grain(vec2 p){return (h2(p+fract(time)*61.)+h2(p+17.+fract(time)*37.)-1.)*.012;}
`;
// Sky, hills, river, grass, path and railing in one go.
export const BACK_V = `#version 300 es
void main(){gl_Position=vec4(vec2(gl_VertexID&1,gl_VertexID>>1)*4.-1.,0,1);}`;
export const BACK_F =
  COMMON +
  `
uniform vec2 res; uniform float vx, travel, camX; uniform vec4 sun, moon; uniform float stars, fog, castleX, treble; uniform float wet, ring, lean, over, sync;
out vec4 o;
void main(){
  vec2 p=vec2(gl_FragCoord.x,res.y-gl_FragCoord.y)*1080./res.y; float px=1080./res.y;
  float X=p.x-vx, up=${HORIZON}.-p.y; vec3 c;
  float t=clamp(p.y/${HORIZON}.,0.,1.);
  c=t<.5?mix(C[0],C[1],t*2.):mix(C[1],C[2],t*2.-1.);
  if(up>0.){
    vec2 cell=floor(p/9.); float s=h2(cell); vec2 q=(cell+.5+.6*(vec2(h2(cell+3.),h2(cell+7.))-.5))*9.;
    c+=stars*step(.982,s)*smoothstep(1.7,.4,length(p-q))*(.45+.35*sin(time*(.5+s*40.)+s*900.))*smoothstep(480.,200.,p.y)*(1.+1.6*treble*step(.5,h2(cell+floor(time*5.))));
    float d=length(p-sun.xy); c=mix(c,C[3],sun.w*(.55*exp(-d/170.)+.35*exp(-d/420.))); c=mix(c,C[3],smoothstep(56.,50.,d)*sun.z);
    d=length(p-moon.xy); c=mix(c,vec3(.99,.94,.83),moon.w*(.32*exp(-d/110.)+.16*exp(-d/330.))); c=mix(c,vec3(.99,.94,.84),smoothstep(35.,32.,d)*moon.z);
    // overcast: banks of soft cloud close over the sky, sun, moon and all
    if(over>.005){vec2 q=vec2(X*.0021*(1.+1.4*t)+time*.012,p.y*.0085); float n1=vn(q*1.5)*.66+vn(q*3.3+7.)*.28+vn(q*6.5+time*.02)*.06, n2=vn(q*vec2(1.1,2.3)+vec2(20.-time*.008,3.));
      vec3 lit=pow(C[26],vec3(1.1+1.7*(1.-C[26].r))), low=vec3(.92,.93,.94)*lit, high=vec3(.73,.77,.82)*lit; vec3 g=mix(high,low,smoothstep(.05,1.,t)); g*=.93+.11*smoothstep(.25,.75,n1); g=mix(g,high*.95,.34*smoothstep(.5,.75,n2)*(1.-t*.6));
      g+=C[3]*.05*sun.w*exp(-length(p-sun.xy)/260.); float close=smoothstep(0.,.35,over*1.35-.35*n1); c=mix(c,g,close*.97);}
    float hx=X+1070.;
    for(int i=0;i<3;i++){float f=float(i),hh=(150.-45.*f)*(.62+.3*sin(hx/(330.-60.*f)+f*2.1)+.12*sin(hx/(120.-18.*f)+f));
      vec3 k=mix(mix(C[6+i],C[9],.55),C[6+i],clamp(up/(hh+1.),0.,1.)); c=mix(c,k,smoothstep(1.6,-1.6,up-hh));}
  }
  float down=max(-up,.6), z=${F}.*${EYE}/down, x=-X*z/${F}.+camX, w=z+travel, aa=max(fwidth(x),.001)*1.2, near=exp(-z/45.);
  // river
  float g=clamp(-up/330.,0.,1.); vec3 r=mix(C[10],C[11],g);
  float wz=${F}.*${(EYE + 1.3).toFixed(1)}/down, wx=-X*wz/${F}.+camX;
  float s1=vn(vec2(wx*.16+time*.05,(wz+travel*.25)*.9+time*.35)), s2=vn(vec2(wx*.45-time*.08,(wz+travel*.25)*2.6-time*.5));
  float glint=smoothstep(.56-.1*treble,.86-.12*treble,s1*.62+s2*.42); float col=exp(-pow((p.x-sun.x)/(110.+g*260.),2.))*sun.w+exp(-pow((p.x-moon.x)/(70.+g*220.),2.))*moon.w;
  r=mix(r,C[12],glint*(.2+.62*col)*(1.-.35*g)); r=mix(r,C[12],col*.16*(1.-g)); r=mix(r,C[11],smoothstep(.5,.25,s1)*.22*g);
  r=mix(r,C[8],.3*smoothstep(26.,2.,-up)*smoothstep(150.,60.,abs(p.x-castleX)));
  // land
  vec3 gr=mix(C[13],C[14],clamp(-up/470.,0.,1.)); gr=mix(gr,C[13],.28*(vn(vec2(x*.35,w*.35))-.35)*near); gr=mix(gr,C[14],.3*vn(vec2(x*1.7,w*1.1))*near);
  vec3 pa=mix(C[15],C[16],clamp(-up/470.,0.,1.)); pa=mix(pa,C[16],.35*(vn(vec2(x*1.2,w*.7))-.3)*near); pa=mix(pa,mix(C[15],vec3(1.),.2),smoothstep(-aa,aa,abs(x)-2.68)*.6);
  float edge=2.9+.012*sin(w*1.7)*near; vec3 land=mix(pa,gr,smoothstep(-aa,aa,abs(x)-edge));
  // broken shade under the trees: broad, soft edged, moving a little with the wind
  vec2 sp=vec2(x+lean*9.+.06*sin(time*.9+w*.7),w*.8+.05*sin(time*.7+x)); float n=vn(sp*.62)*.5+vn(sp*1.35+9.)*.32+vn(sp*3.1+4.)*.18;
  float dap=mix(.5,smoothstep(.4,.6,n),exp(-z/34.)); land=mix(land,C[17],(.1+.3*dap)*smoothstep(10.,7.,abs(x))*(1.-.25*stars));
  // a wet path: it takes on the sky, with rings where the drops land
  if(wet>.01&&z<60.){float pud=smoothstep(.35,.7,vn(vec2(x*.7+3.,w*.45))); vec3 sheen=mix(C[2],C[0],.35); float on=smoothstep(3.6,2.6,abs(x)); land=mix(land,mix(C[17],land,.6),wet*.35); land=mix(land,sheen,wet*on*(.16+.4*pud)*(.4+.6*smoothstep(2.,26.,z)));
    vec2 rp=vec2(x,w)*1.7, rc=floor(rp); float rh=h2(rc), age=fract(ring+(sync>.5?floor(rh*3.6)*.5:rh*7.)); // with music, every ring starts on a beat
     vec2 rd=(fract(rp)-.5-.3*(vec2(h2(rc+5.),h2(rc+9.))-.5))/1.7; float rl=length(rd); land=mix(land,C[12],wet*on*step(rh,.55)*exp(-z/14.)*(1.-age)*.32*smoothstep(.02+z*.002,0.,abs(rl-age*.2)));}
  float bank=8.7+.12*vn(vec2(w*.8,1.)); land=mix(land,mix(C[14],C[18],.4),smoothstep(.55,.05,bank-x)*.7);
  vec3 ground=mix(r,land,smoothstep(aa,-aa,x-bank)); if(x<bank) ground=mix(ground,C[9],(1.-exp(-z/fog))*.8);
  c=mix(c,ground,smoothstep(-1.,1.,-up));
  o=vec4(c+grain(gl_FragCoord.xy),1.);
}`;
// The railing on its own, so the river can go behind it.
export const RAIL_F =
  COMMON +
  `
uniform vec2 res; uniform float vx, travel, camX, fog; out vec4 o;
void main(){float px=1080./res.y, X=gl_FragCoord.x*px-vx, up=${HORIZON}.-(res.y-gl_FragCoord.y)*px; if(X>-40.||up>4.) discard;
  float rz=${F}.*(8.35-camX)/-X, ry=${EYE}+up*rz/${F}., m=rz/${F}.*px;
  float bar=max(smoothstep(.03+m,.03,abs(ry-1.02)),smoothstep(.025+m,.025,abs(ry-.55))), post=smoothstep(.045+m*2.,.045,abs(mod(rz+travel,2.6)-1.3)*(rz<60.?1.:9.))*step(0.,ry)*step(ry,1.04);
  float a=max(bar,post)*.85*smoothstep(110.,45.,rz); o=vec4(mix(C[18],C[9],1.-exp(-rz/fog))*a,a);}`;
// Everything that stands up: flat paintings facing us, all in one draw call.
export const STAND_V = `#version 300 es
precision highp float;
layout(location=0) in vec4 box;   // centre x, bottom y, width, height (1080ths of the screen height)
layout(location=1) in vec4 uvBox;
layout(location=2) in vec4 a;     // layer, kind, fog 0-1, opacity
layout(location=3) in vec4 b;     // sway, turn, colour, seed
uniform vec2 res, groove; uniform float time;
out vec3 uv; out vec4 va; out vec4 vb;
void main(){
  vec2 q=vec2(gl_VertexID&1,gl_VertexID>>1); vec2 p=(q-vec2(.5,0.))*box.zw;
  float bend=smoothstep(.22,1.,q.y); p.x+=b.x*box.z*bend*(sin(time*.8+b.w)+.45*sin(time*1.7+b.w*2.3+q.x)); p.y+=b.x*box.w*.35*bend*sin(time*1.1+b.w+q.x*2.);
  if(a.y<.5){float g=min(b.x/.0045,1.); p.x+=groove.x*g*box.z*bend*(.8+.4*fract(b.w*.37)); p.y-=groove.y*g*box.w*.012*bend;} else if(a.y>3.5&&a.y<4.5) p.x+=groove.x*box.z*14.*step(b.y,.001);
  if(b.y!=0.){vec2 m=vec2(0.,box.w*.5);p-=m;p=mat2(cos(b.y),sin(b.y),-sin(b.y),cos(b.y))*p;p+=m;}
  vec2 s=vec2(box.x+p.x,box.y-p.y)*res.y/1080.; gl_Position=vec4(s.x/res.x*2.-1.,1.-s.y/res.y*2.,0,1);
  uv=vec3(uvBox.xy+vec2(q.x,1.-q.y)*uvBox.zw,a.x); va=a; vb=b;
}`;
export const STAND_F =
  COMMON +
  `
precision highp sampler2DArray;
uniform sampler2DArray art; uniform float lamps; uniform vec3 W[12]; uniform float hit, bare;
in vec3 uv; in vec4 va; in vec4 vb; out vec4 o;
void main(){
  int kind=int(va.y+.5); vec3 q=uv; if(kind==0){float up=va.x>3.5&&va.x<4.5?1.:smoothstep(.6,.42,uv.y); q.xy+=up*vec2(sin(time*1.9+uv.y*19.+vb.w)*.0014+hit*.0016*sin(time*9.+uv.y*55.+uv.x*31.+vb.w),cos(time*1.6+uv.x*17.+vb.w)*.0012+hit*.0016*cos(time*8.+uv.x*51.+vb.w));}
  vec4 t=texture(art,q); if(t.a<.004) discard; vec3 s=t.rgb/t.a, c; float al=t.a*va.w;
  if(kind==0){vec3 leaf=s.r<.5?mix(C[20],C[21],s.r*2.):mix(C[21],C[22],s.r*2.-1.); c=mix(leaf,mix(C[18],C[19],s.r),s.g); if(va.x<3.5&&bare>.01) al*=mix(smoothstep(bare*1.2-.16,bare*1.2,vn(uv.xy*34.+vb.w*7.)*.66+vn(uv.xy*83.+vb.w)*.34),1.-smoothstep(.5,.72,bare),s.g);}   // tree
  else if(kind==1) c=mix(C[5],C[4],s.r);                                                                              // cloud
  else if(kind==2){c=mix(mix(C[8],C[18],.4),mix(C[8],C[2],.55),s.r); c=mix(c,mix(C[18],vec3(1.,.82,.5),lamps),s.g);}        // castle
  else if(kind==3||kind==12){ if(kind==12){float a=max(0.,min(s.r,s.b)-s.g), b=max(0.,min(s.g,s.b)-s.r); int w=int(vb.w+.5); s+=a*(W[w%16]-vec3(1,0,1))+b*(W[w/16]-vec3(0,1,1));} // their clothes
    c=s*mix(min(C[26]*1.14,vec3(1.)),vec3(1.,.91,.78),vb.z);}                                                                                         // people and things
  else if(kind==4) c=C[23+int(vb.z+.5)];                                                                               // flowers and leaves
  else if(kind==5) c=mix(C[18],vec3(.55,.57,.62),.35); else if(kind==9){o=vec4(C[17]*al,al);return;}                                                                                           // lamp posts
  else {c=(kind==11?vec3(1.,.3,.25):kind==6?C[27]:kind==7?vec3(1.,.95,.84):C[3])*al; o=vec4(c,0.); return;}                                        // light
  c=mix(c,C[9],va.z); o=vec4((c+grain(gl_FragCoord.xy))*al,al);
}`;

// Solid things, in real perspective.
export const SOLID_V = `#version 300 es
precision highp float;
layout(location=0) in vec3 at; layout(location=1) in vec4 colour; layout(location=2) in vec3 extra;
uniform vec2 res; uniform float vx, camX, ahead, mirror, fogD, haze;
out vec4 c; out vec3 ex; out float f;
void main(){float y=mirror>.5?-2.6-at.y:at.y, z=at.z+ahead; float w=1080.*res.x/res.y;
  gl_Position=vec4((vx*z-${F}.*(at.x-camX))/w*2.-z,z-(${HORIZON}.*z+${F}.*(${EYE}-y))/1080.*2.,z*1.002-1.,z); c=colour; ex=extra; f=clamp(1.-exp(-z/fogD)+haze,0.,.94);}`;
export const SOLID_F =
  COMMON +
  `
precision highp sampler2DArray;
uniform sampler2DArray art; uniform vec2 res; uniform float vx, camX, mirror, lamps, opacity;
in vec4 c; in vec3 ex; in float f; out vec4 o;
void main(){vec3 k=c.rgb; if(ex.y>=0.) k=texture(art,vec3(ex.yz,9.)).rgb;
  k=mix(k*C[26],vec3(1.,.82,.52),lamps*ex.x*.92); k=mix(k,C[9],f); float a=c.a*opacity;
  if(mirror>.5){float p=1080./res.y, down=(res.y-gl_FragCoord.y)*p-${HORIZON}., X=gl_FragCoord.x*p-vx; if(down<1.||-X*${EYE}/down+camX<9.) discard;
    a*=.34*smoothstep(150.,0.,down)*(.6+.4*sin(down*1.1+time*2.+sin(X*.03)*2.)); k=mix(k,C[11],.25);}
  o=vec4((k+grain(gl_FragCoord.xy))*a,a);
}`;
