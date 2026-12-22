// Shaders GLSL (no WebGPU o Babylon converte para WGSL). A câmera fica sempre na origem (origem flutuante), então
// a posição de mundo de cada fragmento (vW) já é a posição RELATIVA à nave: cameraPosition = 0.
import { Effect } from '@babylonjs/core';

const NOISE = `
float h3(vec3 p){ return fract(sin(dot(p,vec3(127.1,311.7,74.7)))*43758.5453); }
float n3(vec3 p){ vec3 i=floor(p),f=fract(p); f=f*f*(3.-2.*f);
  return mix(mix(mix(h3(i),h3(i+vec3(1,0,0)),f.x),mix(h3(i+vec3(0,1,0)),h3(i+vec3(1,1,0)),f.x),f.y),
             mix(mix(h3(i+vec3(0,0,1)),h3(i+vec3(1,0,1)),f.x),mix(h3(i+vec3(0,1,1)),h3(i+vec3(1,1,1)),f.x),f.y),f.z); }
float fbm(vec3 p){ return n3(p)*.5+n3(p*2.1)*.25+n3(p*4.3)*.125+n3(p*8.7)*.0625; }`;
const VS_BASE = `
precision highp float;
attribute vec3 position; attribute vec3 normal; uniform mat4 world; uniform mat4 worldViewProjection;
varying vec3 vP; varying vec3 vNw; varying vec3 vW;
void main(){ vP=normalize(position); vNw=normalize(mat3(world)*normal); vec4 w=world*vec4(position,1.); vW=w.xyz; gl_Position=worldViewProjection*vec4(position,1.); }`;

const S = Effect.ShadersStore;

// ---------- planetas (4 tipos de superfície) ----------
S['planetaVertexShader'] = VS_BASE;
S['planetaFragmentShader'] = `
precision highp float;
varying vec3 vP; varying vec3 vNw; varying vec3 vW;
uniform vec3 uSun; uniform vec3 uA; uniform vec3 uB; uniform vec3 uC; uniform float uTipo; uniform float uSeed; uniform float uAlt; uniform float uT; uniform float uR; uniform sampler2D uHeight;
${NOISE}
void main(){
  vec3 n=normalize(vP)+vec3(uSeed*.37,uSeed*.91,uSeed*.53);
  vec3 col; float spec=0.; vec3 luzNoite=vec3(0.); float land=1.;
  float perto=1.-clamp(uAlt/900.,0.,1.);
  if(uTipo<.5){                                  // Terra: oceano, terra, gelo polar, nuvens, luzes de cidade
    vec4 tm=texture2D(uHeight,vec2(atan(n.x,n.z)*.1591549+.5,asin(clamp(n.y,-1.,1.))*.3183099+.5)); float h=tm.r+(fbm(n*30.)-.45)*.05*perto; land=smoothstep(.5,.54,h);
    vec3 sea=mix(vec3(.01,.06,.25),vec3(.04,.22,.5),smoothstep(.2,.5,h));
    vec3 grass=mix(vec3(.08,.36,.1),vec3(.42,.36,.25),smoothstep(.58,.78,h));
    col=mix(sea,grass,land); col=mix(col,vec3(.92,.95,1.),smoothstep(.82,.95,abs(vP.y)));
    col=mix(col,vec3(1.),smoothstep(.52,.72,fbm(n*5.+uT*.004))*.85*clamp(uAlt/700.,0.,1.));
    luzNoite=vec3(1.,.8,.4)*land*step(.62,h3(floor(n*260.)))*.35;
    if(perto>0.){ // paisagem de voo baixo: florestas (copas), campos e cidades em quadras
      float forest=smoothstep(.55,.6,h)*(1.-smoothstep(.72,.82,h)); float cop=h3(floor(vP*uR*.9));
      col=mix(col,col*(.55+.7*cop)*vec3(.8,1.05,.8),forest*perto*land);
      float campo=step(.5,h3(floor(vP*uR*.06)))*smoothstep(.54,.58,h)*(1.-forest); col=mix(col,col*vec3(1.25,1.15,.7),campo*.5*perto*land);
      float cid=step(.64,tm.g)*land*step(h,.62); vec3 cel=fract(vP*uR*.22); float bl=step(.18,cel.x)*step(.18,cel.y)*step(.1,h3(floor(vP*uR*.22)+vec3(3.))); 
      col=mix(col,vec3(.5,.5,.56)*(.7+.5*h3(floor(vP*uR*.22))),cid*bl*perto);
      luzNoite+=vec3(1.,.8,.45)*cid*bl*perto*.5*step(.5,h3(floor(vP*uR*.22)+vec3(9.)));
    }
  } else if(uTipo<1.5){                          // rochoso: manchas e crateras
    float h=fbm(n*4.); float c=fbm(n*15.); float cr=smoothstep(.55,.62,n3(n*22.));
    col=mix(uA,uB,h)*(.78+.45*c)*(1.-.28*cr);
  } else if(uTipo<2.5){                          // gasoso: faixas turbulentas e tempestades
    float turb=fbm(vec3(n.x*3.,n.y*16.,n.z*3.)+uT*.01);
    float band=sin(n.y*20.+turb*4.5)*.5+.5; col=mix(uA,uB,band);
    col=mix(col,uC,smoothstep(.58,.9,fbm(n*6.+vec3(0.,uT*.003,0.)))*.7);
    float lg=atan(n.x,n.z)+uSeed*.9; vec2 dd=vec2(sin(lg-1.1)*.9,(n.y+.3+uSeed*.03)*1.8); float tem=smoothstep(.34,.05,length(dd*vec2(.8,1.)));
    float giro=sin(atan(dd.y,dd.x)*3.+length(dd)*14.-uT*.3)*.5+.5; col=mix(col,mix(uC*1.15,vec3(1.,.9,.8),giro*.4),tem*.85);
  } else {                                       // gelo: pálido, com rachaduras
    float h=fbm(n*5.); col=mix(uA,uB,h); col*=1.-.35*smoothstep(.02,0.,abs(n3(n*34.)-.5));
  }
  if(uTipo>.5&&uTipo<1.5||uTipo>2.5){ float det=n3(vP*uR*1.2)*.5+n3(vP*uR*4.)*.3+n3(vP*uR*14.)*.2; col*=mix(1.,.65+.7*det,perto); } // relevo fino em voo rasante
  vec3 N=normalize(vNw), L=normalize(uSun), V=normalize(-vW);
  if(uTipo!=2.&&perto>0.){ // relevo: gradiente do ruído inclina a normal (montanhas e crateras iluminadas de lado)
    vec3 q=vP*uR*.05; float e=.35; float h0=fbm(q)+.4*n3(q*7.);
    vec3 g=vec3(fbm(q+vec3(e,0,0))+.4*n3((q+vec3(e,0,0))*7.)-h0,fbm(q+vec3(0,e,0))+.4*n3((q+vec3(0,e,0))*7.)-h0,fbm(q+vec3(0,0,e))+.4*n3((q+vec3(0,0,e))*7.)-h0);
    N=normalize(N-g*(uTipo<.5?1.2:3.)*perto); }
  float nl=dot(N,L), l=clamp(nl*1.25+.06,0.,1.);
  if(uTipo<.5){ spec=pow(max(dot(reflect(-L,N),V),0.),120.)*(1.-land)*.45*clamp(uAlt/900.,0.,1.); luzNoite*=smoothstep(.1,-.2,nl); }
  gl_FragColor=vec4(col*l+vec3(.008,.01,.02)*col+luzNoite+spec*vec3(1.,.95,.85),1.);
}`;

// ---------- halo de atmosfera ----------
S['atmoVertexShader'] = VS_BASE;
S['atmoFragmentShader'] = `
precision highp float;
varying vec3 vP; varying vec3 vNw; varying vec3 vW; uniform vec3 uSun; uniform vec3 uCor; uniform float uVis;
void main(){
  vec3 N=normalize(vNw), V=normalize(-vW);
  float rim=1.-abs(dot(N,V)); float nl=dot(N,normalize(uSun)); float l=clamp(nl*1.2+.45,0.,1.);
  float a=pow(rim,3.2)*uVis*(.25+.9*l);
  vec3 c=mix(uCor,vec3(1.,.55,.3),exp(-pow(nl*3.5,2.))*.5);
  gl_FragColor=vec4(c*a,a);
}`;

// ---------- Sol e corona ----------
S['solVertexShader'] = VS_BASE;
S['solFragmentShader'] = `
precision highp float;
varying vec3 vP; varying vec3 vNw; varying vec3 vW; uniform float uT; uniform vec3 uTint;
${NOISE}
void main(){
  vec3 N=normalize(vNw), V=normalize(-vW); float mu=clamp(dot(N,V),0.,1.);
  float g=n3(vP*26.+uT*.05)*.6+n3(vP*60.-uT*.08)*.4;
  vec3 c=mix(vec3(1.,.42,.08),vec3(1.,.96,.78),pow(mu,.45))*(.85+.3*g);
  gl_FragColor=vec4(c*1.25*uTint,1.);
}`;
S['coronaVertexShader'] = `
precision highp float; attribute vec3 position; attribute vec2 uv; uniform mat4 worldViewProjection; varying vec2 vUv;
void main(){ vUv=uv; gl_Position=worldViewProjection*vec4(position,1.); }`;
S['coronaFragmentShader'] = `
precision highp float; varying vec2 vUv; uniform vec3 uCor; uniform float uK;
void main(){ float r=length(vUv-.5)*2.; if(r>=1.) discard; float a=r<.15?mix(.9,.35,r/.15):r<.5?mix(.35,.08,(r-.15)/.35):mix(.08,0.,(r-.5)/.5); a*=uK; gl_FragColor=vec4(uCor,a); }`;

// ---------- anel (Saturno) ----------
S['anelVertexShader'] = `
precision highp float; attribute vec3 position; uniform mat4 worldViewProjection; varying vec2 vXY;
void main(){ vXY=position.xy; gl_Position=worldViewProjection*vec4(position,1.); }`;
S['anelFragmentShader'] = `
precision highp float; varying vec2 vXY; uniform float uIn; uniform float uRo; uniform float uOp; uniform float uEst; uniform vec3 uCor;
void main(){ float r=length(vXY)/uRo; if(r>1.||r<uIn) discard; float t=(r-uIn)/(1.-uIn), b;
  if(uEst>.5){ b=.4+.6*abs(sin(t*256.*43./256.)*.55+sin(t*14.+2.)*.45); if(t>.6&&t<.65) b*=.04; }
  else { b=(.3+.7*abs(sin(t*31.)))*(t>.8?1.4:.6); }
  gl_FragColor=vec4(uCor,min(1.,b*uOp)); }`;

// ---------- céu estrelado ----------
S['estrelasVertexShader'] = `
precision highp float; attribute vec3 position; uniform mat4 worldViewProjection; varying vec3 vP;
void main(){ vP=position; gl_Position=worldViewProjection*vec4(position,1.); }`;
S['estrelasFragmentShader'] = `
precision highp float;
varying vec3 vP; uniform float uVis; uniform vec3 uBg;
${NOISE}
vec3 camada(vec3 d,float esc,float lim){
  vec3 p=d*esc, id=floor(p), f=fract(p)-.5; float r=h3(id);
  vec3 off=(vec3(h3(id+1.7),h3(id+2.9),h3(id+4.1))-.5)*.7;
  float s=step(lim,r)*smoothstep(.16,.0,length(f-off));
  float t=h3(id+9.3); vec3 tint=mix(vec3(.7,.8,1.),vec3(1.,.85,.65),t);
  return tint*s*(.5+1.2*h3(id+5.5)); }
void main(){
  vec3 d=normalize(vP);
  vec3 c=vec3(0.);
  float band=exp(-pow(d.y*2.4+.25*sin(d.x*3.+d.z*2.),2.)); float nb=n3(d*6.)*.6+n3(d*14.)*.4;
  c+=vec3(.55,.5,.7)*band*nb*.07;
  gl_FragColor=vec4(uBg+c*uVis,1.);
}`;

// ---------- pós-processamento retrô (cor de 15 bits) ----------
S['retroFragmentShader'] = `
precision highp float;
varying vec2 vUV; uniform sampler2D textureSampler;
void main(){ vec3 c=texture2D(textureSampler,vUV).rgb; float l=dot(c,vec3(.299,.587,.114)); c=mix(vec3(l),c,1.18);
  c=clamp(floor(c*31.+.5)/31.,0.,1.); gl_FragColor=vec4(c,1.); }`;

// ---------- espaço profundo: nuvens/galáxias em "billboard" (o próprio vértice gira para a câmera) ----------
S['nuvemVertexShader'] = `
precision highp float; attribute vec3 position; attribute vec2 uv;
uniform mat4 world; uniform mat4 view; uniform mat4 projection; uniform float uRot; uniform vec2 uOff; varying vec2 vUv;
void main(){ vUv=uv; float s=length(world[0].xyz);
  float cs=cos(uRot), sn=sin(uRot); vec2 p=vec2(position.x*cs-position.y*sn, position.x*sn+position.y*cs);
  vec4 cc=view*world*vec4(0.,0.,0.,1.); cc.xy+=uOff*s; gl_Position=projection*(cc+vec4(p*s,0.,0.)); }`;
S['nuvemFragmentShader'] = `
precision highp float; varying vec2 vUv;
uniform float uModo; uniform float uSeed; uniform float uK; uniform float uT; uniform vec3 uC1; uniform vec3 uC2; uniform float uTilt;
${NOISE}
void main(){
  vec2 p=(vUv-.5)*2.; float r=length(p); if(r>=1.) discard;
  float f=1.-r; vec3 col=uC1; float a=0.;
  if(uModo<.5){
    float n=fbm(vec3(p*2.4+uSeed*7.3,uSeed)); float n2=fbm(vec3(p*5.+uSeed*3.1,uSeed+4.));
    a=pow(f,1.4)*(.15+1.1*smoothstep(.3,.75,n))*(.6+.8*n2); col=mix(uC1,uC2,n2);
  } else if(uModo<1.5){
    vec3 q=vec3(p*38.,uSeed); vec3 id=floor(q); vec3 fr=fract(q)-.5; float h=h3(id);
    float dens=pow(f,2.2); float s=step(1.-dens*.55,h)*smoothstep(.34,.0,length(fr.xy));
    a=s*(.5+h3(id+3.1))+pow(f,5.)*.7; col=mix(uC1,uC2,h3(id+7.));
  } else if(uModo<2.5){
    vec2 e=vec2(p.x,p.y/uTilt); float re=length(e); float ang=atan(e.y,e.x);
    float arms=pow(.5+.5*sin(2.*ang+log(re+.04)*5.5+uSeed),3.);
    a=exp(-re*3.2)*1.1+arms*exp(-re*2.2)*(.4+.6*fbm(vec3(e*6.,uSeed)));
    a*=smoothstep(1.,.7,re); col=mix(uC1,uC2,clamp(re*1.6,0.,1.));
  } else if(uModo<3.5){
    a=exp(-r*r*26.)+.35*exp(-abs(p.x)*18.)*exp(-r*2.)+.35*exp(-abs(p.y)*18.)*exp(-r*2.); col=uC1;
  } else if(uModo>4.5){
    float n=fbm(vec3(p*2.2+uSeed*5.,uSeed)); float n2=fbm(vec3(p*6.+uSeed,uSeed+2.)); float al=pow(f,.9)*smoothstep(.25,.7,n)*(.7+.5*n2); gl_FragColor=vec4(.0,.0,.01,clamp(al*uK,0.,.96)); return;
  } else {
    float n=fbm(vec3(p*3.+uSeed,uT*.01)); a=pow(f,2.4)*.7; float ring=smoothstep(.1,.0,abs(r-.62))*(.5+n); a+=ring*.9; col=mix(uC1,uC2,r);
  }
  a*=uK; gl_FragColor=vec4(col*a,a);
}`;
// feixe/cauda: cilindro/cone com brilho no centro (fresnel) e apagando ao longo do comprimento (uv.y)
S['feixeVertexShader'] = `
precision highp float; attribute vec3 position; attribute vec3 normal; attribute vec2 uv;
uniform mat4 world; uniform mat4 worldViewProjection; varying vec3 vNw; varying vec3 vW; varying vec2 vUv;
void main(){ vUv=uv; vNw=normalize(mat3(world)*normal); vec4 w=world*vec4(position,1.); vW=w.xyz; gl_Position=worldViewProjection*vec4(position,1.); }`;
S['feixeFragmentShader'] = `
precision highp float; varying vec3 vNw; varying vec3 vW; varying vec2 vUv; uniform vec3 uCor; uniform float uK; uniform float uT;
${NOISE}
void main(){ vec3 N=normalize(vNw), V=normalize(-vW); float nv=abs(dot(N,V)); float t=vUv.y;
  float a=pow(nv,1.6)*pow(1.-t,1.3)*uK*(.75+.5*n3(vec3(vUv.x*8.,t*14.-uT*3.,uT)));
  gl_FragColor=vec4(uCor*a,a); }`;
// disco de acreção do buraco negro
S['discoVertexShader'] = `
precision highp float; attribute vec3 position; uniform mat4 worldViewProjection; varying vec2 vXY;
void main(){ vXY=position.xy; gl_Position=worldViewProjection*vec4(position,1.); }`;
S['discoFragmentShader'] = `
precision highp float; varying vec2 vXY; uniform float uIn; uniform float uT;
${NOISE}
void main(){ float r=length(vXY); if(r>1.||r<uIn) discard; float t=(r-uIn)/(1.-uIn); float ang=atan(vXY.y,vXY.x);
  float sw=n3(vec3(cos(ang+uT*.6/(.2+t))*3.*(1.+t),sin(ang+uT*.6/(.2+t))*3.*(1.+t),t*6.));
  float doppler=.65+.55*cos(ang-.6);
  vec3 c=mix(vec3(1.,.97,.85),vec3(1.,.35,.05),pow(t,.5)); c=mix(c,vec3(.45,.05,.0),pow(t,2.));
  float a=(1.-t)*(.45+.9*sw)*doppler*smoothstep(0.,.06,t); gl_FragColor=vec4(c*a*1.6,a); }`;

// ---------- aberração relativística + Doppler + bolha de dobra (pós-processamento) ----------
// lente da bolha de dobra + ar tremendo de calor (js/brilho.js)
S['lenteFragmentShader'] = `
precision highp float;
varying vec2 vUV; uniform sampler2D textureSampler; uniform vec2 uLc; uniform float uLr; uniform float uLk; uniform float uAsp; uniform float uOnda; uniform float uT;
void main(){
  vec2 uv=vUV+uOnda*.0035*vec2(sin(vUV.y*70.+uT*9.)+.5*sin(vUV.y*23.-uT*5.),cos(vUV.x*60.+uT*7.));
  if(uLk>0.){vec2 d=uv-uLc;d.x*=uAsp;float r=length(d)+1e-5;float w=uLr*.22;float g=exp(-(r-uLr)*(r-uLr)/(w*w));uv-=d/r*vec2(1./uAsp,1.)*g*w*.55*uLk;}
  gl_FragColor=texture2D(textureSampler,uv);
}`;
S['relatFragmentShader'] = `
precision highp float;
varying vec2 vUV; uniform sampler2D textureSampler; uniform float uBeta; uniform float uW; uniform float uAsp; uniform float uTH; uniform float uT;
void main(){
  vec2 p=(vUV-.5)*2.; p.x*=uAsp; float pl=length(p);
  vec2 uv=vUV; float D=1.;
  if(uBeta>.001&&pl>1e-4){
    float th=atan(pl*uTH), c=cos(th);
    float cs=(c-uBeta)/(1.-uBeta*c); float ths=acos(clamp(cs,-1.,1.));
    float rs=ths>1.5?60.:tan(ths)/uTH;
    vec2 q=p/pl*rs; q.x/=uAsp; uv=clamp(q*.5+.5,.002,.998);
    float g=1./sqrt(1.-uBeta*uBeta); D=1./(g*(1.-uBeta*cs));
  }
  vec3 col=texture2D(textureSampler,uv).rgb;
  if(uBeta>.001){
    float b=clamp(pow(D,2.2),.15,6.); col*=b;
    col=mix(col,col*vec3(.75,.95,1.5),clamp(D-1.,0.,1.)); col=mix(col,col*vec3(1.4,.85,.55),clamp(1.-D,0.,1.)*.8);
  }
  if(uW>.001){
    vec2 dir=(vUV-.5); vec3 acc=vec3(0.); float tot=0.;
    for(int i=0;i<10;i++){ float k=float(i)/9.; vec3 s=texture2D(textureSampler,vUV-dir*k*.28*uW).rgb; float w=1.-k*.6; acc+=s*w; tot+=w; }
    col=mix(col,acc/tot*1.25,clamp(uW*1.2,0.,1.));
    float rr=length(dir)*2.; float shell=smoothstep(.0,.9,rr)*uW; col+=vec3(.15,.4,1.)*shell*shell*.7;
    col+=vec3(.3,.5,1.)*exp(-pow((rr-(.55+.1*sin(uT*3.)))*7.,2.))*uW*.25;
  }
  gl_FragColor=vec4(col,1.);
}`;
// portal: redemoinho
S['portalVertexShader'] = `
precision highp float; attribute vec3 position; uniform mat4 worldViewProjection; varying vec2 vXY;
void main(){ vXY=position.xy; gl_Position=worldViewProjection*vec4(position,1.); }`;
S['portalFragmentShader'] = `
precision highp float; varying vec2 vXY; uniform float uT; uniform vec3 uC1; uniform vec3 uC2;
${NOISE}
void main(){ float r=length(vXY); if(r>1.) discard; float a=atan(vXY.y,vXY.x);
  float sw=n3(vec3(cos(a+uT*.9+r*7.)*2.5*(.5+r),sin(a+uT*.9+r*7.)*2.5*(.5+r),r*4.-uT*.4));
  vec3 c=mix(uC1,uC2,sw)*(.5+1.4*(1.-r)); float al=(.35+.65*sw)*smoothstep(1.,.78,r)+(1.-r)*.3;
  gl_FragColor=vec4(c*al,al); }`;
