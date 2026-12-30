'use strict';
/* ============================================================
   MÓDULO: Pos — três etapas da imagem pronta, usadas por brilho.js
   CANTOS: sombra nos cantos e encontros (parede com chão, pé de árvore, debaixo da nave) para quem não tem path tracing nem o modo leve de traco.js: é a do Médio.
     Meia resolução, só com a profundidade; o desfoque não atravessa bordas.
   RECONSTRUIR: com a resolução abaixo da tela, a cena é desenhada menor e reconstruída no tamanho da tela, seguindo a direção das bordas (o método do FSR 1:
     EASU, depois nitidez RCAS). Antes o navegador só esticava a imagem. O canvas do tamanho da tela é feito em scene.js (Cena.reconstruir).
   FOCO: desfoque de fundo do modo foto (estudio.js), desligado de fábrica.
   ============================================================ */
const Pos = (() => {
  const VS = 'varying vec2 vUv;void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}', V2 = () => new THREE.Vector2();
  const mk = (fs, u) => new THREE.ShaderMaterial({ vertexShader: VS, fragmentShader: 'precision highp float;precision highp sampler2D;varying vec2 vUv;' + fs, uniforms: u, depthTest: false, depthWrite: false });
  const alvo = o => new THREE.WebGLRenderTarget(1, 1, Object.assign({ minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, format: THREE.RGBAFormat, depthBuffer: false }, o)), tam = (r, w, h) => { if (r.width !== w || r.height !== h) r.setSize(w, h); };
  const U = { tD: { value: null }, t: { value: null }, tC: { value: null }, uP: { value: new THREE.Vector4() }, uD: { value: V2() }, uPx: { value: V2() }, uFo: { value: 14 }, uAb: { value: 1 }, uAsp: { value: 1 } };
  const PROF = 'uniform sampler2D tD;uniform vec4 uP;uniform vec2 uPx;float zD(vec2 u){float d=texture2D(tD,u).r;return uP.z/max(1.-d*(1.-uP.z/uP.w),uP.z*1e-6);}vec3 P(vec2 u){u=(floor(u/uPx)+.5)*uPx;float z=zD(u);return vec3((u*2.-1.)*uP.xy*z,-z);}float ru(vec2 p){return fract(52.9829189*fract(dot(p,vec2(.06711056,.00583715))));}';
  const lente = (cam, prof, w, h) => { const e = cam.projectionMatrix.elements; U.uP.value.set(1 / e[0], 1 / e[5], cam.near, cam.far); U.uPx.value.set(1 / w, 1 / h); U.tD.value = prof; };
  // r = quanto escurece (0 nada) · g = distância, para o desfoque e para brilho.js
  const mCanto = mk(PROF + `void main(){float z=zD(vUv);if(z>700.){gl_FragColor=vec4(0.,min(z,3e4),0.,1.);return;}vec3 p=P(vUv);vec2 e=uPx;
vec3 a=P(vUv+vec2(e.x,0.))-p,b=p-P(vUv-vec2(e.x,0.)),c=P(vUv+vec2(0.,e.y))-p,d=p-P(vUv-vec2(0.,e.y)),m=normalize(cross(abs(a.z)<abs(b.z)?a:b,abs(c.z)<abs(d.z)?c:d));
float o=0.,j=ru(gl_FragCoord.xy)*6.283;for(int k=0;k<2;k++){float r0=k==0?clamp(z*.05,.35,5.):clamp(z*.16,1.2,16.),s=0.;
for(int i=0;i<8;i++){float f=(float(i)+.5)/8.,g=j+float(i)*2.39996+float(k);vec2 q=vUv+vec2(cos(g),sin(g))*r0*sqrt(f)/(z*uP.xy)*.5;if(q.x<0.||q.y<0.||q.x>1.||q.y>1.)continue;vec3 v=P(q)-p;float l=length(v);s+=max(dot(v,m)/max(l,1e-3)-.12-z*.0002,0.)*(1.-smoothstep(r0*.6,r0*1.5,l));}
o+=s*(k==0?.25:.17);}gl_FragColor=vec4(clamp(o,0.,1.)*(1.-smoothstep(350.,700.,z)),min(z,3e4),0.,1.);}`, U);
  const mBorra = mk('uniform sampler2D t;uniform vec2 uD;void main(){vec2 c=texture2D(t,vUv).rg;float s=c.r,w=1.;for(int i=1;i<4;i++)for(int k=-1;k<2;k+=2){vec2 v=texture2D(t,vUv+uD*float(i*k)).rg;float q=exp(-float(i*i)*.14)*max(0.,1.-abs(v.g-c.g)/(c.g*.02+.05));s+=v.r*q;w+=q;}gl_FragColor=vec4(s/w,c.g,0.,1.);}', U);
  let rA = null, rB = null; const HF = { type: THREE.HalfFloatType };
  function cantos(passo, cam, prof, w, h) { if (!rA) { rA = alvo(HF); rB = alvo(HF); } const a = Math.max(1, w >> 1), b = Math.max(1, h >> 1); tam(rA, a, b); tam(rB, a, b); lente(cam, prof, w, h); passo(mCanto, rA); if (typeof PlacaGpu !== 'undefined' && PlacaGpu.borrar(Cena.ren, 'canto', rA, rB)) return rA.texture; U.t.value = rA.texture; U.uD.value.set(1 / a, 0); passo(mBorra, rB); U.t.value = rB.texture; U.uD.value.set(0, 1 / b); passo(mBorra, rA); return rA.texture; }
  // FOCO: quanto mais atrás (ou à frente) do ponto em foco, maior o círculo; quem está nítido não vaza para o fundo
  const mFoco = mk(PROF + `uniform sampler2D tC;uniform float uFo,uAb,uAsp;uniform vec3 uPt;float gF;float co(float z){return clamp((1.-gF/max(z,.01))*uAb,-1.,1.)*step(gF*.12,abs(z-gF));}
void main(){gF=uFo;if(uPt.x>=0.){gF=zD(uPt.xy);for(int i=0;i<4;i++)gF=min(gF,zD(uPt.xy+vec2(i<2?float(i)*2.-1.:0.,i<2?0.:float(i)*2.-5.)*.004));gF=clamp(gF,1.,2e4);} // o ponto que o jogador tocou na foto
vec4 c0=limpa(tC,vUv);float z=zD(vUv),r=abs(co(z));vec3 s=min(max(c0.rgb,vec3(0.)),vec3(6.));float w=1.,j=ru(gl_FragCoord.xy)*6.283;
for(int i=0;i<48;i++){float f=sqrt((float(i)+.5)/48.),a=j+float(i)*2.39996;vec2 q=vUv+vec2(cos(a)/uAsp,sin(a))*f*uPt.z;float zq=zD(q),c=abs(co(zq));if(zq>z)c=min(c,r*1.2);float k=smoothstep(f-.12,f+.04,c);s+=min(max(limpa(tC,q).rgb,vec3(0.)),vec3(6.))*k;w+=k;}gl_FragColor=vec4(s/w,c0.a);}`, U);
  U.uPt = { value: new THREE.Vector3() }; const ponto = new THREE.Vector3(-1, -1, .016); let rF = null, foco = 0; const pronta = (w, h) => { if (!rF) rF = alvo(HF); tam(rF, w, h); return rF; };
  function desfocar(passo, cam, prof, para, w, h) { lente(cam, prof, w, h); U.tC.value = rF.texture; U.uFo.value = foco; U.uPt.value.copy(ponto); U.uAsp.value = w / h; passo(mFoco, para); }
  // EASU: 12 vizinhos, com o peso esticado ao longo da borda
  const uE = { t: { value: null } }, mE = mk(`uniform sampler2D t;
vec3 F(ivec2 p){ivec2 s=textureSize(t,0);return texelFetch(t,clamp(p,ivec2(0),s-1),0).rgb;}float L(vec3 c){return c.b*.5+(c.r*.5+c.g);}
void S(inout vec2 d,inout float l,float w,float a,float b,float c,float e,float f){float x=max(abs(e-c),abs(c-b)),dx=e-b;x=x>0.?clamp(abs(dx)/x,0.,1.):0.;d.x+=dx*w;l+=x*x*w;float y=max(abs(f-c),abs(c-a)),dy=f-a;y=y>0.?clamp(abs(dy)/y,0.,1.):0.;d.y+=dy*w;l+=y*y*w;}
void T(inout vec3 a,inout float w,vec2 o,vec2 d,vec2 l,float lo,float cl,vec3 c){vec2 v=vec2(dot(o,d),dot(o,vec2(-d.y,d.x)))*l;float q=min(dot(v,v),cl),b=.4*q-1.,k=lo*q-1.;b*=b;k*=k;b=1.5625*b-.5625;float x=b*k;a+=c*x;w+=x;}
void main(){vec2 pp=vUv*vec2(textureSize(t,0))-.5,fp=floor(pp);pp-=fp;ivec2 i=ivec2(fp);
vec3 b=F(i+ivec2(0,-1)),c=F(i+ivec2(1,-1)),e=F(i+ivec2(-1,0)),f=F(i),g=F(i+ivec2(1,0)),h=F(i+ivec2(2,0)),m=F(i+ivec2(-1,1)),j=F(i+ivec2(0,1)),k=F(i+ivec2(1,1)),l=F(i+ivec2(2,1)),n=F(i+ivec2(0,2)),o=F(i+ivec2(1,2));
vec2 d=vec2(0.);float le=0.;S(d,le,(1.-pp.x)*(1.-pp.y),L(b),L(e),L(f),L(g),L(j));S(d,le,pp.x*(1.-pp.y),L(c),L(f),L(g),L(h),L(k));S(d,le,(1.-pp.x)*pp.y,L(f),L(m),L(j),L(k),L(n));S(d,le,pp.x*pp.y,L(g),L(j),L(k),L(l),L(o));
float r=dot(d,d);if(r<1./32768.)d=vec2(1.,0.);else d/=sqrt(r);le*=.5;le*=le;float st=1./max(abs(d.x),abs(d.y));vec2 l2=vec2(1.+(st-1.)*le,1.-.5*le);float lo=.5-.29*le,cl=1./lo;vec3 a=vec3(0.);float w=0.;
T(a,w,vec2(0.,-1.)-pp,d,l2,lo,cl,b);T(a,w,vec2(1.,-1.)-pp,d,l2,lo,cl,c);T(a,w,vec2(-1.,1.)-pp,d,l2,lo,cl,m);T(a,w,vec2(0.,1.)-pp,d,l2,lo,cl,j);T(a,w,-pp,d,l2,lo,cl,f);T(a,w,vec2(-1.,0.)-pp,d,l2,lo,cl,e);T(a,w,vec2(1.)-pp,d,l2,lo,cl,k);T(a,w,vec2(2.,1.)-pp,d,l2,lo,cl,l);T(a,w,vec2(2.,0.)-pp,d,l2,lo,cl,h);T(a,w,vec2(1.,0.)-pp,d,l2,lo,cl,g);T(a,w,vec2(1.,2.)-pp,d,l2,lo,cl,o);T(a,w,vec2(0.,2.)-pp,d,l2,lo,cl,n);
gl_FragColor=vec4(clamp(a/w,min(min(f,g),min(j,k)),max(max(f,g),max(j,k))),1.);}`, uE);
  const uN = { t: { value: null } }, mN = mk(`uniform sampler2D t;void main(){ivec2 p=ivec2(gl_FragCoord.xy),s=textureSize(t,0)-1;vec3 e=texelFetch(t,min(p,s),0).rgb,b=texelFetch(t,clamp(p+ivec2(0,-1),ivec2(0),s),0).rgb,d=texelFetch(t,clamp(p+ivec2(-1,0),ivec2(0),s),0).rgb,f=texelFetch(t,clamp(p+ivec2(1,0),ivec2(0),s),0).rgb,h=texelFetch(t,clamp(p+ivec2(0,1),ivec2(0),s),0).rgb;
vec3 mi=min(min(b,d),min(f,h)),ma=max(max(b,d),max(f,h)),l3=max(-min(mi,e)/max(4.*ma,vec3(1e-4)),(1.-max(ma,e))/min(4.*mi-4.,vec3(-1e-4)));float l=max(-.1875,min(max(l3.r,max(l3.g,l3.b)),0.))*.8;
gl_FragColor=vec4((l*(b+d+f+h)+e)/(4.*l+1.)+(fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))))-.5)/255.,1.);}`, uN); // com o pontilhado que evita faixas no céu
  let rI = null, rO = null;
  return { cantos, pronta, desfocar, get foco() { return foco; }, set foco(v) { foco = v; }, ponto, /* x, y na tela (0..1, -1 = foca na nave) · z: tamanho do borrão */
    // alvo da imagem pronta, no tamanho em que a cena foi desenhada; null = direto na tela
    entrada(w, h, W, H) { if (W <= w || H <= h) return null; if (!rI) { rI = alvo({ minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter }); rO = alvo({ minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter }); } tam(rI, w, h); tam(rO, W, H); return rI; },
    reconstruir(passo) { uE.t.value = rI.texture; passo(mE, rO); uN.t.value = rO.texture; passo(mN, null); },
    soltar() { for (const r of [rA, rB, rF, rI, rO]) if (r) r.dispose(); rA = rB = rF = rI = rO = null; } };
})();
