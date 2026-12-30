'use strict';
/* ============================================================
   MÓDULO: Feixes — a luz do Sol visível no ar (ULTRA, com nuvens volumétricas)
   1) MAPA: uma imagem pequena, vista do Sol, de quanta luz passa por cada ponto da camada de nuvens em volta da câmera. A sombra é a mesma ao longo
      de toda a linha até o Sol, então um mapa plano basta: a nuvem é calculada uma vez, e não a cada passo de cada raio.
   2) FEIXES: em 1/4 da tela, o raio de cada pixel anda pelo ar abaixo das nuvens e soma a luz que o mapa deixa passar. Para no chão, na nave ou na nuvem.
      Acumula entre quadros (preso ao planeta) e depois desfoca de leve: poucos passos, sem chuvisco.
   3) brilho.js soma na imagem final, olhando a profundidade para o feixe do fundo não vazar por cima da nave.
   4) PERTO DO CHÃO (v374): o mesmo raio consulta também os dois mapas de sombra.js. O ar que está na sombra de uma árvore, um prédio ou uma asa não brilha,
      e a luz que passa entre eles vira feixe. Vale com céu limpo; aparece mais com o Sol baixo e na direção dele (a fase é de brilho.js).
   5) MORROS (v375): 12 passos longos num terceiro mapa, o da serra (Sombra.serra), só com o Sol baixo.
   Força "Raios do Sol". Medido na RTX 3050 a 1080p: ~0,3 ms.
   ============================================================ */
const Feixes = (() => {
  if (!Traco.pode || !Nuvens.u) return { passar: () => null, testar: () => null };
  const { ren } = Cena, LADO = 256, ALC = 7000, N = Nuvens.u; let FORCA = .011, on = true, ok = false, vez = 0, corpo = null, w0 = 0, h0 = 0, tA = 0;
  const VS = 'out vec2 vUv;void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}', V3 = () => new THREE.Vector3();
  const alvo = (o) => new THREE.WebGLRenderTarget(1, 1, Object.assign({ type: THREE.HalfFloatType, format: THREE.RGBAFormat, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, depthBuffer: false }, o));
  const rtM = new THREE.WebGLRenderTarget(LADO, LADO, { minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter, generateMipmaps: true, depthBuffer: false }), rt = [alvo(), alvo()], rtB = alvo(), rtF = alvo();
  const U = { ...N, ...Sombra.u, uX: { value: V3() }, uY: { value: V3() }, uP: { value: new THREE.Vector4() }, uPA: { value: new THREE.Vector4() }, uAnt: { value: new THREE.Matrix4() }, uQ: { value: 0 }, uMis: { value: 1 }, uK: { value: 0 }, uKl: { value: 0 }, uKr: { value: 0 }, tM: { value: rtM.texture }, tD: { value: null }, tNv: Nuvens.imagem, tNz: Nuvens.fundo, tH: { value: null }, t: { value: null }, uD: { value: new THREE.Vector2() } };
  const mk = fs => new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, depthTest: false, depthWrite: false, uniforms: U, vertexShader: VS, fragmentShader: 'precision highp float;precision highp sampler2D;out vec4 oC;in vec2 vUv;' + fs });
  const mMapa = mk(`uniform vec3 uCen,uSolC,uX,uY;${Nuvens.DENS}
void main(){vec2 q=(vUv*2.-1.)*${ALC}.;vec3 p=(uX*q.x+uY*q.y)/uNvE,up=-normalize(uCen);float m=max(dot(uSolC,up),.1),t=-altN(p)/m,len=(uCs.z-uCs.y)/m,s=0.;
for(int i=0;i<12;i++)s+=dens(p+uSolC*(t+len*(float(i)+.5)/12.),0.);vec3 c=uPl+uGi*(p+uSolC*(t+len*.25))+uVen;float n=texture(tN,c/1900.).r*.65+texture(tN,c/760.+.4).r*.35; // a borda da nuvem é esburacada: é por ali que os feixes escapam
oC=vec4(vec3(exp(-s*min(len,2500.)/12.*.009*mix(.08,2.6,smoothstep(.32,.62,n)))),1.);}`);
  const mRaio = mk(`uniform vec3 uCen,uSolC,uX,uY;uniform vec4 uP,uPA,uHc,uCs;uniform mat4 uAnt;uniform sampler2D tM,tD,tNv,tNz,tH;uniform float uQ,uMis,uK,uKl,uNvE;uniform highp sampler2D tSM,tSL,tSR;uniform mat4 uSM,uSL,uSR;uniform float uSmK,uSlK,uSrK,uKr;
float altN(vec3 p){float s=2.*uHc.w*dot(p,-normalize(uCen))+dot(p,p);return uHc.y+s/(uHc.w+sqrt(max(uHc.w*uHc.w+s,0.)));}
void main(){float d0=texture(tD,vUv).r,z=d0>=1.?1e6:uP.z/max(1.-d0*(1.-uP.z/uP.w),uP.z*1e-6);vec3 e=vec3((vUv*2.-1.)*uP.xy,-1.);float l=length(e);vec3 d=e/l;
vec4 nv=texture(tNv,vUv);float fim=min(z*l,${ALC}.);fim=mix(fim,min(fim,texture(tNz,vUv).g*uNvE),smoothstep(.3,.9,nv.a)); // para onde a nuvem começa
float j=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715)))+uQ*.618034),alto=uCs.z-uCs.y,base=uCs.y-uCs.x,s=0.,ant=0.,cu=1./alto;
for(int i=0;i<20;i++){float f=(float(i)+j)/20.,t=fim*f*sqrt(f),dt=t-ant;ant=t;vec3 p=d*t;float h=altN(p/uNvE);if(h>alto)continue;vec2 q=vec2(dot(p,uX),dot(p,uY))/${ALC}.;
 // só o CONTRASTE conta: luz a mais ou a menos que a média em volta. A luz média já está na bruma do jogo; somada de novo, lavava tudo de branco
 float T=textureLod(tM,q*.5+.5,1.3).r-textureLod(tM,q*.5+.5,4.3).r;
 s+=T*(1.-smoothstep(.75,1.,max(abs(q.x),abs(q.y))))*(1.-smoothstep(.1,1.,h*cu))*exp(-max(h+base,0.)*.0007-t*.00018)*smoothstep(60.,1300.,t)*dt;} // o feixe em que a própria nave está não se vê: ele cobria a tela inteira // dentro da camada o feixe nasce aos poucos; o que está longe a bruma já cobre
s*=.0026*uK;s/=1.+abs(s)*1.7; // comprimido: a soma estourava e o feixe virava uma placa bege de borda dura, que pulava em voo rápido
if(uKl>0.){float al=min(fim,uSlK>0.?1100.:170.),v=0.;ant=0.;for(int i=0;i<24;i++){float f=(float(i)+j)/24.,t=al*f*f,dt=t-ant;ant=t;vec4 p=vec4(d*t,1.);float lu=1.,pe=0.; // passos curtos perto, onde os troncos são finos
 if(uSmK>0.){vec3 q=(uSM*p).xyz;float e=max(abs(q.x),abs(q.y));if(e<1.&&abs(q.z)<1.){q=q*.5+.5;pe=1.-smoothstep(.8,.98,e);lu=mix(1.,step(q.z-.0002,textureLod(tSM,q.xy,0.).r),pe);}}
 if(uSlK>0.&&pe<1.){vec3 q=(uSL*p).xyz;if(max(abs(q.x),abs(q.y))<1.&&abs(q.z)<1.){q=q*.5+.5;lu=min(lu,mix(step(q.z-.0002,textureLod(tSL,q.xy,0.).r),1.,pe));}}
 v+=(lu*(1.1+.14*exp(-t*.006))-1.)*exp(-t*.0045)*dt;} // no claro soma pouco (a bruma já tem a luz média); na sombra tira
 v*=uKl;s+=v/(1.+abs(v)*(v<0.?3.5:2.));} // extremos comprimidos: longe e contra o Sol a diferença entre luz e sombra crescia sem limite e o rastro de uma chaminé virava mancha
if(uKr>0.){float al=min(fim,4000.),v=0.;if(al>120.)for(int i=0;i<12;i++){float f=(float(i)+j)/12.,t=al*f;vec3 q=(uSR*vec4(d*t,1.)).xyz;if(max(abs(q.x),abs(q.y))>=1.||abs(q.z)>=1.)continue;q=q*.5+.5; // MORROS: sombra de quilômetros no ar do vale, e a luz que passa pelos passos da serra
 v+=(step(q.z-.0009,textureLod(tSR,q.xy,0.).r)*1.12-1.)*exp(-t*.0006)*al/12.;}
 v*=uKr;s+=v/(1.+abs(v)*3.);}
if(ruim(s))s=0.;float g=min(z,3e4);
vec3 q=(uAnt*vec4(d*min(fim*.5,2500.),1.)).xyz;vec2 v=q.xy/(-q.z*uPA.xy)*.5+.5;float a=uMis;{vec3 q1=(uAnt*vec4(d*min(fim,4000.),1.)).xyz,q2=(uAnt*vec4(d*min(fim*.25,700.),1.)).xyz;a=max(a,.5*smoothstep(.6,4.,length((q1.xy/(-q1.z)-q2.xy/(-q2.z))/uPA.xy*.5*vec2(textureSize(tH,0)))));} // voando rápido o feixe antigo ficava para trás
if(a<1.&&q.z<0.&&v.x>0.&&v.y>0.&&v.x<1.&&v.y<1.){vec4 h=texture(tH,v);if(!ruim(h)&&abs(h.g-g)<g*.15+2.)s=mix(h.r,s,a);else{float o=texture(tH,vUv).r;s=ruim(o)?s:mix(o,s,.4);}}
oC=vec4(s,g,0.,1.);}`);
  const mBorra = mk(`uniform sampler2D t;uniform vec2 uD;void main(){vec4 c=texture(t,vUv);float s=c.r,w=1.;for(int i=-3;i<4;i++){if(i==0)continue;vec4 o=texture(t,vUv+uD*float(i));float k=exp(-float(i*i)*.14)*max(0.,1.-abs(o.g-c.g)/(c.g*.25+2.));s+=o.r*k;w+=k;}oC=vec4(s/w,c.g,0.,1.);}`);
  const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), mMapa); quad.frustumCulled = false; const cq = new THREE.Scene(); cq.add(quad); const camQ = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  const passo = (m, a) => { quad.material = m; ren.setRenderTarget(a); ren.render(cq, camQ); };
  const mA = new THREE.Matrix4(), mN = new THREE.Matrix4(), S = V3(), cor = new THREE.Color(), up = V3(), solM = V3();
  // prof: profundidade da cena · devolve { tex, k, cor, sol } para brilho.js, ou null quando não há o que somar
  function passar(prof, cam, w, h) {
    const mundo = Nuvens.ativa && Traco.corpo(); if (!on || !mundo || !Cena.op.raios || Relat.beta() > .002) { ok = false; return null; }
    S.copy(N.uSolC.value); up.copy(N.uCen.value).normalize().negate(); const el = S.dot(up), alt = N.uHc.value.x * N.uNvE.value, topo = (N.uCs.value.z - N.uCs.value.x) * N.uNvE.value;
    const seco = 1 - Utils.suave(.15, .7, N.uTemp.value); /* na tempestade o Sol não chega: nenhum feixe */ if (seco <= .01) { ok = false; return null; }
    const kn = Utils.suave(.02, .16, el) * (1 - Utils.suave(topo * .8, topo * 1.3, alt)) * N.uCs.value.w * seco, kl = Sombra.u.uSmK.value || Sombra.u.uSlK.value ? Utils.suave(.0, .08, el) * (1.15 - .75 * Utils.suave(.15, .7, el)) * (1 - Utils.suave(500, 1300, alt))  * seco : 0, kr = FORCA > 0 ? Utils.suave(.0, .06, el) * (1 - Utils.suave(.35, .7, el)) * (1 - Utils.suave(900, 2200, alt)) * seco : 0; if (Math.max(kn, kl, kr) <= .01) { ok = false; return null; }
    const W = Math.max(1, w >> 2), H = Math.max(1, h >> 2); if (W !== w0 || H !== h0) { w0 = W; h0 = H; for (const r of [...rt, rtB, rtF]) r.setSize(W, H); ok = false; }
    // eixos do mapa presos ao mundo (e não à câmera): virar a cabeça não faz a sombra cintilar
    U.uX.value.set(.31, .9, .29).transformDirection(cam.matrixWorldInverse).cross(S).normalize(); U.uY.value.crossVectors(S, U.uX.value);
    const e = cam.projectionMatrix.elements, ag = performance.now(); if (ag - tA > 400 || corpo !== mundo) ok = false; tA = ag; corpo = mundo; U.uP.value.set(1 / e[0], 1 / e[5], cam.near, cam.far); if (!ok) U.uPA.value.copy(U.uP.value);
    mN.multiplyMatrices(cam.matrixWorldInverse, mundo.matrixWorld); U.uAnt.value.copy(mN).invert().premultiply(mA); mA.copy(mN);
    Sombra.serra(cam, solM.copy(Astros.atual.pos).sub(cam.position).normalize(), kr > .01 ? mundo : null); U.uKr.value = Sombra.u.uSrK.value * kr * FORCA * .16; U.uK.value = kn; U.uKl.value = kl * FORCA; U.uQ.value = (U.uQ.value + 1) % 1024; U.uMis.value = ok ? .12 : 1; U.tD.value = prof; U.tH.value = rt[vez].texture;
    passo(mMapa, rtM); passo(mRaio, rt[1 - vez]); vez = 1 - vez; ok = true; U.uPA.value.copy(U.uP.value);
    U.t.value = rt[vez].texture; U.uD.value.set(1 / W, 0); passo(mBorra, rtB); U.t.value = rtB.texture; U.uD.value.set(0, 1 / H); passo(mBorra, rtF);
    const b = Utils.suave(.45, .08, el); cor.setRGB(1, .93 - .2 * b, .78 - .4 * b).multiply(Astros.atual.cor || cor); return { tex: rtF.texture, k: Cena.op.raios * Math.min(1.3, Astros.atual.pot || 1), cor, sol: S, mapa: rtM.texture };
  }
  return { passar, perto(v) { const a = FORCA; FORCA = v ? a || .011 : 0; return () => { FORCA = a; }; }, set forca(v) { FORCA = v; }, soltar() { for (const r of [...rt, rtB, rtF]) r.dispose(); w0 = 0; ok = false; }, testar(v) { const a = on; on = v; return () => { on = a; }; }, mapa: rtM };
})();
