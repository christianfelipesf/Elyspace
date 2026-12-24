'use strict';
/* ============================================================
   MÓDULO: Sol — atividade solar: coroa em raios, arcos de plasma e explosões que se abrem em bolha na borda;
   ERUPCAO é o trecho somado ao shader da superfície (space.js): faixas que acendem e se apagam.
   A quantidade segue o gráfico (Q): menos arcos, fios e explosões e desenho mais curto no Médio, no celular e no Desempenho.
   ============================================================ */
const Sol = (() => {
  // E: erupções na superfície · A: arcos · F: fios por arco · B: explosões · S: até onde a coroa vai (raios do Sol) · fino: ruído extra
  const Q = Cena.ultra ? { E: 5, A: 7, F: 3, B: 2, S: 3.2, fino: 1 } : Cena.cru ? { E: 1, A: 2, F: 1, B: 1, S: 2.3, fino: 0 } : Cena.lite ? { E: 2, A: 3, F: 1, B: 1, S: 2.4, fino: 0 } : { E: 3, A: 4, F: 2, B: 1, S: 2.7, fino: 0 };
  const S = Q.S, RUIDO = `float hs(vec3 p){p=fract(p*.3183099+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
float vn(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);return mix(mix(mix(hs(i),hs(i+vec3(1,0,0)),f.x),mix(hs(i+vec3(0,1,0)),hs(i+vec3(1,1,0)),f.x),f.y),mix(mix(hs(i+vec3(0,0,1)),hs(i+vec3(1,0,1)),f.x),mix(hs(i+vec3(0,1,1)),hs(i+vec3(1,1,1)),f.x),f.y),f.z);}`;
  const ERUPCAO = `for(int i=0;i<${Q.E};i++){float fi=float(i),T=uT*.001/(9.+fi*2.7)+fi*.37,k=floor(T),f=T-k;vec3 q=vec3(hs(vec3(k,fi,1.7)),hs(vec3(fi,k,4.1)),hs(vec3(k,2.3,fi)))*2.-1.;q=normalize(q+normalize(uAtiv)*.7);
float d=length(N-q)/(.1+.12*hs(vec3(fi,k,9.))),e=smoothstep(0.,.08,f)*pow(1.-f,2.2);if(d<2.)c+=(vec3(3.2,2.1,1.1)*exp(-d*d*2.5)*smoothstep(.45,.75,${Q.fino ? 'vn(N*26.+k)*.6+vn(N*70.-uT*.0012)*.4' : 'vn(N*30.+k)'})+vec3(1.,.4,.08)*exp(-d*d*1.4)*.7)*e;}`;
  function criar(RSOL) {
    const m = Relat.shader(new THREE.ShaderMaterial({ uniforms: { uT: Planetas.uT, uEsc: { value: 1 } }, transparent: true, depthWrite: false, fog: false, blending: THREE.AdditiveBlending,
      vertexShader: `uniform float uEsc;varying vec2 vQ;void main(){vQ=position.xy*${S.toFixed(1)};vec4 mv=modelViewMatrix*vec4(vec3(0.),1.);float D=length(mv.xyz),k=${RSOL.toFixed(1)}*uEsc/D;vec3 zc=-mv.xyz/D,cy=normalize(mat3(viewMatrix)*vec3(0.,1.,0.)),xc=normalize(cross(cy,zc)),yc=cross(zc,xc);
vec4 mv2=mv;mv2.xyz+=(xc*vQ.x+yc*vQ.y)*${RSOL.toFixed(1)}*uEsc/sqrt(max(.05,1.-k*k));mv2.xyz=relV(mv2.xyz);gl_Position=projectionMatrix*mv2;if(gl_VertexID<0){gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}}`, // (a última atribuição só satisfaz Relat.shader; o centro fica escrito de outro jeito para ele não entortá-lo: entortar centro E vértices tirava a coroa do lugar)
      fragmentShader: `precision highp float;uniform float uT;varying vec2 vQ;
${RUIDO}
void main(){float r=length(vQ);if(r<.9||r>${S.toFixed(1)})discard;float s=uT*.001;vec2 d=vQ/r;vec3 c=vec3(0.);
float n=${Q.fino ? 'vn(vec3(d*2.6,r*.7-s*.05))*.6+vn(vec3(d*8.,r*1.4-s*.12))*.4' : 'vn(vec3(d*4.5,r*.9-s*.07))'},fim=1.-smoothstep(1.7,${S.toFixed(1)},r);
c+=vec3(1.,.62,.3)*pow(1./max(r,1.),5.)*smoothstep(.25,.8,n)*.75*fim; // coroa em raios
c+=vec3(1.,.36,.1)*exp(-max(r-1.,0.)*30.)*${Q.fino ? '(.5+.7*vn(vec3(d*24.,s*.35)))' : '.85'}; // cromosfera serrilhada
${Q.fino ? 'vec2 w=(vec2(vn(vec3(vQ*7.,s*.3)),vn(vec3(vQ*7.+9.,s*.3)))-.5)*.09;' : 'vec2 w=vec2(sin(vQ.y*17.+s*.5)+sin(vQ.x*29.-s*.7),sin(vQ.x*19.+s*.6)+sin(vQ.y*31.+s*.4))*.011;'}
if(r<1.75)for(int i=0;i<${Q.A};i++){float fi=float(i),T=s/(16.+fi*3.)+fi*.29,k=floor(T),f=T-k,a=hs(vec3(k,fi,3.3))*6.2832,h=.07+.24*hs(vec3(fi,k,7.7));vec2 u=vec2(cos(a),sin(a)),q=vec2(dot(vQ+w,vec2(-u.y,u.x)),dot(vQ+w,u)-.985);
 if(q.y<-.05||abs(q.x)>.6||q.y>.7)continue;float g=h*(.35+.65*smoothstep(0.,.45,f)),e=smoothstep(0.,.12,f)*(1.-smoothstep(.7,1.,f));
 for(int j=0;j<${Q.F};j++){float fj=float(j),x=abs(length(q*vec2(1.,.72+.1*fj))-g*(1.-fj*.2));c+=vec3(1.,.4,.12)*(exp(-x*x*9000.)*1.5+exp(-x*36.)*.22)*e*(.35+.9*vn(vec3(q*30.,s*.8+fj)));}} // arcos de plasma
for(int i=0;i<${Q.B};i++){float fi=float(i),T=s/(${Q.B > 1 ? '23.' : '17.'}+fi*11.)+fi*.55,k=floor(T),f=T-k;if(hs(vec3(k,fi,5.))<.25)continue;float a=hs(vec3(fi,k,6.1))*6.2832;vec2 u=vec2(cos(a),sin(a)),q=vec2(dot(vQ+w*2.,vec2(-u.y,u.x)),dot(vQ+w*2.,u)-1.);
 float R=1.7*(1.-pow(1.-f,1.8))+.01,o=(1.-f)*(1.-f),l=length(q-vec2(0.,R*.55)),x=(l-R*.62)/(.03+.12*R),cone=smoothstep(-.1,.15,q.y);
 float fil=.25+1.1*pow(vn(vec3(normalize(q+1e-4)*7.,l*5.-s*.9)),1.5);
 c+=(vec3(1.,.5,.18)*exp(-x*x)*1.5+vec3(1.,.3,.07)*(1.-smoothstep(0.,R*.66,l))*.4)*fil*o*cone; // explosão: bolha de plasma que cresce e se desfaz
 c+=vec3(1.3,1.05,.7)*exp(-dot(q,q)*70.)*smoothstep(0.,.03,f)*exp(-f*9.)*3.;} // clarão no pé
gl_FragColor=vec4(c*smoothstep(.93,1.,r)*(1.-smoothstep(${(S * .8).toFixed(2)},${S.toFixed(1)},r)),1.);}` }), 'coroa');
    const o = new THREE.Mesh(new THREE.PlaneGeometry(2, 2, 40, 40), m); /* malha fina: na dobra a luz entorta cada vértice, como no disco do Sol */ o.frustumCulled = false; o.renderOrder = -79; return o;
  }
  return { ERUPCAO, criar };
})();
