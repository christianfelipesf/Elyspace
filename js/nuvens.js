'use strict';
/* ============================================================
   MÓDULO: Nuvens — nuvens volumétricas da Terra (ULTRA)
   O raio de cada pixel atravessa a camada de nuvens somando densidade (ruído 3D) e, em cada ponto, outro raio curto vai até o Sol
   para saber quanta luz chega ali: miolo escuro, borda prateada, base azulada. Feito numa imagem menor, acumulada entre quadros,
   e desenhado dentro da cena com a distância média (relevo, nave, chamas e anéis ficam na frente ou atrás certo).
   Pesou: voltam as nuvens de antes (planetas.js).
   ============================================================ */
const Nuvens = (() => {
  const { ren, scene, cam } = Cena;
  if (!Traco.pode) return { on: false, ativa: false, preparar() {}, religar() {}, testar: () => null, desligar() { return false; }, u: null };
  let on = true, ativa = false;
  const T = 64;
  // cada mundo com ar tem a sua camada: b/t = base e topo (u acima do chão) · cob = cobertura · tom = cor · carga = quão escura e elétrica
  const TERRA = { b: 300, t: 560, cob: .5, tom: [1, 1, 1] }, MUNDOS = { Terra: TERRA,
    'Vênus': { b: 380, t: 860, cob: 1, tom: [1.05, .84, .5] }, 'Júpiter': { b: 260, t: 1100, cob: .62, tom: [1.02, .84, .66] }, 'Saturno': { b: 260, t: 900, cob: .5, tom: [1.04, .92, .7] },
    'Urano': { b: 260, t: 640, cob: .3, tom: [.74, 1, 1.02] }, 'Netuno': { b: 260, t: 760, cob: .45, tom: [.56, .74, 1.1] }, 'Marte': { b: 420, t: 540, cob: .08, tom: [1.05, .82, .66] } };
  let mundo = null, piscou = 0;
  // ruído 3D que se repete sem emenda: r = manchas (3 oitavas), g = bolhas (células), feito uma vez
  const tex = (() => {
    const d = new Uint8Array(T * T * T * 2); let s = 9301; const rnd = () => ((s = Math.imul(s, 1103515245) + 12345 & 0x7fffffff) / 0x7fffffff);
    const oit = [4, 8, 16].map(n => ({ n, v: Float32Array.from({ length: n ** 3 }, rnd) })), cel = [5, 10].map(n => ({ n, v: Float32Array.from({ length: n ** 3 * 3 }, rnd) }));
    const f3 = t => t * t * (3 - 2 * t); let o = 0;
    for (let z = 0; z < T; z++) for (let y = 0; y < T; y++) for (let x = 0; x < T; x++) {
      let a = 0, w = .57; for (const { n, v } of oit) { const X = x / T * n, Y = y / T * n, Z = z / T * n, i = X | 0, j = Y | 0, k = Z | 0, u = f3(X - i), t = f3(Y - j), q = f3(Z - k), i1 = (i + 1) % n, j1 = (j + 1) % n * n, k1 = (k + 1) % n * n * n, J = j * n, K = k * n * n;
        a += w * ((((v[i + J + K] * (1 - u) + v[i1 + J + K] * u) * (1 - t) + (v[i + j1 + K] * (1 - u) + v[i1 + j1 + K] * u) * t)) * (1 - q) + ((v[i + J + k1] * (1 - u) + v[i1 + J + k1] * u) * (1 - t) + (v[i + j1 + k1] * (1 - u) + v[i1 + j1 + k1] * u) * t) * q); w *= .5; }
      let b = 0, wb = .65; for (const { n, v } of cel) { const X = x / T * n, Y = y / T * n, Z = z / T * n, i = X | 0, j = Y | 0, k = Z | 0; let m = 9;
        for (let e = -1; e < 2; e++) for (let f = -1; f < 2; f++) for (let g = -1; g < 2; g++) { const c = ((i + e + n) % n + (j + f + n) % n * n + (k + g + n) % n * n * n) * 3, p = i + e + v[c] - X, q = j + f + v[c + 1] - Y, r = k + g + v[c + 2] - Z, l = p * p + q * q + r * r; if (l < m) m = l; }
        b += wb * Math.max(0, 1 - Math.sqrt(m)); wb = .35; }
      d[o++] = Math.min(255, a * 255); d[o++] = Math.min(255, b * 255);
    }
    const t = new THREE.Data3DTexture(d, T, T, T); t.format = THREE.RGFormat; t.type = THREE.UnsignedByteType; t.minFilter = t.magFilter = THREE.LinearFilter; t.wrapS = t.wrapT = t.wrapR = THREE.RepeatWrapping; t.unpackAlignment = 1; t.needsUpdate = true; return t;
  })();
  // u: usado também por traco.js (sombra das nuvens no chão)
  const u = { tN: { value: tex }, uCob: { value: .5 }, uVen: { value: new THREE.Vector3() }, uCen: { value: new THREE.Vector3() }, uGi: { value: new THREE.Matrix3() }, uSolC: { value: new THREE.Vector3() }, uCs: { value: new THREE.Vector4(1, 1, 2, 1) }, uTom: { value: new THREE.Vector3(1, 1, 1) }, ...Raios.u };
  const DENS = `precision highp sampler3D;uniform sampler3D tN;uniform float uCob;uniform vec3 uVen;uniform vec4 uCs;
float dens(vec3 L,bool fino){float h=(length(L)-uCs.y)/(uCs.z-uCs.y);if(h<0.||h>1.)return 0.;vec3 s=L+uVen;
 float cob=smoothstep(.36,.7,texture(tN,s/3100.).r+uCob*.32-.1);if(cob<=.01)return 0.;
 vec2 b=texture(tN,s/760.).rg;float topo=.3+.7*cob,pf=smoothstep(0.,.1,h)*(1.-smoothstep(topo*.45,topo,h));
 float d=(b.r*.5+b.g*.62)*pf-(1.-cob)*.35-.3;if(d<=0.)return 0.;
 if(fino){vec2 e=texture(tN,s/170.).rg;d-=(1.-(e.g*.7+e.r*.3))*.2*(1.-smoothstep(0.,.32,d));}
 return clamp(d*3.4,0.,1.)*uCs.w;}`;
  const U = { ...u, uP: { value: new THREE.Vector4() }, uPA: { value: new THREE.Vector4() }, uAnt: { value: new THREE.Matrix4() }, tH: { value: null }, tHd: { value: null }, uQ: { value: 0 }, uMis: { value: 1 }, uHaze: Planetas.uHaze, uHazeK: Planetas.uHazeK, uAlt: { value: 0 } };
  const mat = new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, depthTest: false, depthWrite: false, uniforms: U, vertexShader: 'out vec2 vUv;void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}',
    fragmentShader: `precision highp float;layout(location=0) out vec4 oC;layout(location=1) out vec4 oD;in vec2 vUv;${DENS}
uniform vec4 uP,uPA;uniform mat4 uAnt;uniform mat3 uGi;uniform vec3 uCen,uSolC,uHaze;uniform sampler2D tH,tHd;uniform float uQ,uMis,uHazeK,uAlt,uTemp;uniform vec4 uRa;uniform vec3 uTom;
vec2 esf(float b,float c,float r){float h=b*b-(c-r*r);if(h<0.)return vec2(1e9,-1e9);h=sqrt(h);return vec2(-b-h,-b+h);}
void main(){vec3 d=normalize(vec3((vUv*2.-1.)*uP.xy,-1.));float b=dot(d,-uCen),c=dot(uCen,uCen);vec2 e=esf(b,c,uCs.z),i=esf(b,c,uCs.y),g=esf(b,c,uCs.x);
float rc=sqrt(c),t0=max(e.x,0.),t1=e.y; // trecho do raio dentro da camada
if(rc<uCs.y)t0=max(i.y,0.);else if(i.x>0.&&i.x<1e8)t1=min(t1,i.x);
if(g.x>0.&&g.x<1e8)t1=min(t1,g.x);
vec4 cor=vec4(0.);float dm=0.,w=0.;t1=min(t1,t0+3600.);
if(t1>t0&&t0<30000.){vec3 dl=uGi*d,ol=-(uGi*uCen),sl=uGi*uSolC;float n=mix(34.,64.,smoothstep(300.,1800.,t1-t0)),dt=(t1-t0)/n,j=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715)))+uQ*.618034),t=t0+dt*j,tr=1.;
 float mu=dot(d,uSolC),fase=.55+.45*mu*mu+1.5*pow(max(mu,0.),14.);vec3 up0=normalize(ol+dl*(t0+dt));float el=dot(up0,sl),dia=smoothstep(-.1,.18,el);
 vec3 solC=mix(vec3(1.1,.5,.24),vec3(1.12,1.05,.96),smoothstep(-.02,.3,el))*dia,amb=mix(max(vec3(.025,.035,.07),uHaze*.6),vec3(.5,.6,.76),dia);
 for(int k=0;k<64;k++){if(float(k)>=n||tr<.02)break;vec3 L=ol+dl*t;float x=dens(L,t<5000.);
  if(x>.002){float s=0.,q=9.;for(int m=0;m<5;m++){s+=dens(L+sl*q,false)*q*.75;q*=1.75;} // raio até o Sol
   float h=clamp((length(L)-uCs.y)/(uCs.z-uCs.y),0.,1.),bs=exp(-s*.026)*.8+exp(-s*.005)*.36,po=1.-exp(-x*4.-.35); // luz direta + a que se espalha lá dentro
   vec3 li=(solC*bs*fase*po*1.15+amb*(.66+.42*h))*uTom*mix(1.,.2+.62*h*h,uTemp*smoothstep(.0,.5,x+.25)); // carregada: base cor de chumbo, topo ainda claro
   if(uRa.w>.01){vec3 dr=L-uRa.xyz;float r2=dot(dr,dr);li+=vec3(.7,.8,1.)*uRa.w*(2.6*exp(-r2/9000.)+.75*exp(-r2/90000.))*(.45+.55*po);} // o raio acende a nuvem por dentro
   float a=1.-exp(-x*dt*.045);cor.rgb+=tr*a*li;dm+=t*tr*a;w+=tr*a;tr*=1.-a;}
  t+=dt;}
 cor.a=1.-tr;if(w>0.){dm/=w;float hz=1.-exp(-dm*uHazeK*.55);cor.rgb=mix(cor.rgb,uHaze*cor.a,clamp(hz,0.,1.)*uAlt);}}
if(dm<=0.)dm=max((t0+min(t1,t0+500.))*.5,1.);
vec3 q=(uAnt*vec4(d*dm,1.)).xyz;vec2 v=q.xy/(-q.z*uPA.xy)*.5+.5;
if(uMis<1.&&q.z<0.&&v.x>0.&&v.y>0.&&v.x<1.&&v.y<1.){cor=mix(texture(tH,v),cor,uMis);float da=texture(tHd,v).r;if(da>0.)dm=mix(da,dm,uMis);}
oC=cor;oD=vec4(min(dm,6e4));}` });
  const alvo = () => { const r = new THREE.WebGLRenderTarget(1, 1, { count: 2, type: THREE.HalfFloatType, format: THREE.RGBAFormat, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, depthBuffer: false }); return r; };
  const rt = [alvo(), alvo()], quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), mat); quad.frustumCulled = false; const cq = new THREE.Scene(); cq.add(quad); const camQ = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  const Uf = { tC: { value: null }, tZ: { value: null }, uPx: { value: new THREE.Vector2() }, uNF: { value: new THREE.Vector2() } };
  const folha = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ uniforms: Uf, transparent: true, depthWrite: false, fog: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
    vertexShader: 'varying vec2 vUv;void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}',
    fragmentShader: `precision highp float;varying vec2 vUv;uniform sampler2D tC,tZ;uniform vec2 uPx,uNF;void main(){vec4 c=texture2D(tC,vUv)*.4;for(int i=0;i<4;i++){vec2 o=vec2(i<2?float(i)*2.-1.:0.,i<2?0.:float(i)*2.-5.);c+=texture2D(tC,vUv+o*uPx)*.15;}if(c.a<.004)discard;
gl_FragDepth=clamp(uNF.y/(uNF.y-uNF.x)*(1.-uNF.x/max(texture2D(tZ,vUv).r,uNF.x)),0.,1.);gl_FragColor=c;}` }));
  folha.frustumCulled = false; folha.renderOrder = -40; folha.layers.set(1); cam.layers.enable(1); folha.visible = false; scene.add(folha); // camada 1: só a câmera do jogo vê (o reflexo da nave não)
  const sz = new THREE.Vector2(), mA = new THREE.Matrix4(), mN = new THREE.Matrix4(), rel = new THREE.Vector3(); let vez = 0, ok = false, w0 = 0, h0 = 0, tA = 0, cob = .5;
  function preparar(c) { // antes de desenhar a cena
    if (!mundo) { ativa = folha.visible = false; ok = false; return; } const terra = mundo.mesh, R = mundo.R, mT = mundo.mesh === Espaco.terra, dm = cam.position.distanceTo(terra.position), some = mT ? 1 : Utils.clamp((16000 - (dm - R)) / 8000, 0, 1); ativa = on && Traco.mundoNormal() && dm < R * 14 && some > 0; folha.visible = ativa; if (!ativa || c !== cam) { ok = false; return; }
    ren.getDrawingBufferSize(sz); const k = Math.min(.5, 1100 / sz.x), w = Math.max(1, sz.x * k | 0), h = Math.max(1, sz.y * k | 0); if (w !== w0 || h !== h0) { w0 = w; h0 = h; rt[0].setSize(w, h); rt[1].setSize(w, h); ok = false; }
    const e = c.projectionMatrix.elements, dt = Math.min(.1, (performance.now() - tA) / 1000 || 0); tA = performance.now();
    U.uP.value.set(1 / e[0], 1 / e[5], c.near, c.far); mN.multiplyMatrices(c.matrixWorldInverse, terra.matrixWorld); U.uAnt.value.copy(mN).invert().premultiply(mA); mA.copy(mN); if (!ok) U.uPA.value.copy(U.uP.value);
    u.uCen.value.copy(terra.position).applyMatrix4(c.matrixWorldInverse); u.uGi.value.setFromMatrix4(mN).transpose(); u.uSolC.value.copy(Astros.atual.pos).sub(c.position).normalize().transformDirection(c.matrixWorldInverse);
    u.uCs.value.set(R, R + mundo.k.b, R + mundo.k.t, some); u.uTom.value.set(...mundo.k.tom); 
    cob += (mundo.k.cob + (mT ? Clima.nivel().chuva * .6 : 0) - cob) * Math.min(1, dt * .5); u.uCob.value = cob; u.uVen.value.addScaledVector(Vento.u.uVD.value, -dt * 7 * Vento.u.uVF.value); for (const x of ['x', 'y', 'z']) u.uVen.value[x] %= 3100 * 760 * 17;
    U.uAlt.value = Utils.clamp(1.3 - (c.position.distanceTo(terra.position) - R) / 2500, 0, 1); U.uQ.value = (U.uQ.value + 1) % 1024; if (u.uRa.value.w > .03) piscou = 14; U.uMis.value = !ok ? 1 : piscou-- > 0 ? .5 : .1; /* durante o raio a nuvem responde na hora, sem rastro */ U.tH.value = rt[vez].textures[0]; U.tHd.value = rt[vez].textures[1];
    const a = ren.info.autoReset, t0 = ren.getRenderTarget(); ren.info.autoReset = false; ren.setRenderTarget(rt[1 - vez]); ren.render(cq, camQ); ren.setRenderTarget(t0); ren.info.autoReset = a; vez = 1 - vez; ok = true; U.uPA.value.copy(U.uP.value);
    Uf.tC.value = rt[vez].textures[0]; Uf.tZ.value = rt[vez].textures[1]; Uf.uPx.value.set(1 / w, 1 / h); Uf.uNF.value.set(c.near, c.far);
  }
  // mundo mais próximo com ar (game.js): { nome, tipo, mesh, R, atmoCor }
  // o mundo da vez é desenhado cedo (chão, ar, nuvens): assim o ar não pinta por cima da nuvem, nem a nuvem por cima das chamas da nave
  const ordem = (c, a, b) => { if (c && c.casca) { c.mesh.renderOrder = a; c.casca.renderOrder = b; } };
  function onde(c) {
    if (mundo && c && mundo.mesh === c.mesh) return; if (mundo) ordem(mundo.c, 0, 2); if (!c) { mundo = null; return; } if (c.mesh !== Espaco.terra) ordem(c, -45, -44); let k = MUNDOS[c.nome];
    if (!k) { const a = new THREE.Color(c.atmoCor || 0xffffff), t = [a.r, a.g, a.b].map(v => .55 + .55 * v); k = c.tipo === 'gas' ? { b: 260, t: 950, cob: .55, tom: t } : c.tipo === 'lava' ? { b: 320, t: 760, cob: .6, tom: [.5, .4, .36] } : c.tipo === 'oceano' ? TERRA : { b: 380, t: 580, cob: .22, tom: t }; }
    mundo = { c, mesh: c.mesh, R: c.R, k }; cob = k.cob; ok = false;
  }
  return { u, DENS, imagem: Uf.tC, fundo: Uf.tZ, preparar, onde, religar() { on = true; }, get on() { return on; }, get ativa() { return ativa; }, testar(v) { const a = on; on = v; return () => { on = a; }; }, desligar() { if (!on) return false; on = false; ativa = folha.visible = false; for (const r of rt) r.dispose(); w0 = 0; return true; } };
})();
