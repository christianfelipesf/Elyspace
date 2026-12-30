'use strict';
/* ============================================================
   MÓDULO: Nevoa — a névoa baixa da Terra como volume (ULTRA): amanhecer, anoitecer e depois da chuva
   Um mapa de quadrados presos ao chão guarda a altura do FUNDO do vale em volta: a névoa se deita ali, e morro, árvore e prédio saem dela.
   traco.js (passo final) anda pelo raio de cada ponto da tela dentro da camada e soma a névoa que há até ele.
   Sem o passo final (Médio, Desempenho, ou opções desligadas) quem aparece é a névoa de cartões, em ambiente.js.
   ============================================================ */
const Nevoa = (() => {
  const pode = !!Cena.ultra && !Cena.coarse, { suave } = Utils, R = Config.terraR, V = () => new THREE.Vector3();
  const N = 64, M = 3, G = N + M * 2, CEL = 120, P = 800, SOBE = 62, meio = THREE.DataUtils.toHalfFloat; // P: o ruído se repete a cada P u · SOBE: espessura máxima
  const dado = new Uint16Array(N * N * 4), tex = new THREE.DataTexture(dado, N, N, THREE.RGBAFormat, THREE.HalfFloatType); tex.magFilter = tex.minFilter = THREE.LinearFilter; tex.needsUpdate = true;
  // uNe: altitude da câmera, topo da camada, força, passos · uNeA/uNeB: ponto da câmera -> mapa · uNeO: onde o mapa está no ruído (xy) e o vento (zw)
  const u = { tNe: { value: tex }, uNe: { value: new THREE.Vector4() }, uNeA: { value: new THREE.Vector4() }, uNeB: { value: new THREE.Vector4() }, uNeO: { value: new THREE.Vector4() } };
  const c0 = V(), e1 = V(), e2 = V(), d = V(), q = V(), alt = new Map(), hs = new Float32Array(G * G), mn = new Float32Array(G * G); let tem = false, pronto = false, fila = 0, nI = 0, nJ = 0, I = 0, J = 0, topo = 0, k = 0, wx = 0, wy = 0;
  const chave = (i, j) => (i + 4096) * 8192 + j + 4096;
  function pintar() {
    for (let z = 0; z < G * G; z++) hs[z] = alt.get(chave(nI - G / 2 + z % G, nJ - G / 2 + (z / G | 0)));
    const em = (m, i, j) => m[Math.min(G - 1, Math.max(0, j)) * G + Math.min(G - 1, Math.max(0, i))];
    for (let j = 0; j < G; j++) for (let i = 0; i < G; i++) { let v = 1e9; for (let b = -1; b < 2; b++) for (let a = -1; a < 2; a++) v = Math.min(v, em(hs, i + a, j + b)); mn[j * G + i] = v; } // o ponto mais baixo em volta: na encosta ele fica debaixo da terra, e ali não há névoa
    topo = 0; for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { let f = 0, m = 0; const x = i + M, y = j + M; for (let b = -1; b < 2; b++) for (let a = -1; a < 2; a++) f += em(mn, x + a, y + b) / 9; for (let b = -3; b < 4; b += 3) for (let a = -3; a < 4; a += 3) m += em(hs, x + a, y + b) / 9;
      const w = Math.max(1 - suave(50, 190, f), suave(18, 80, m - f)) * (1 - suave(170, 270, f)), o = (j * N + i) * 4; if (w > .02) topo = Math.max(topo, f + SOBE); dado[o] = meio(f); dado[o + 1] = meio(w); } // baixada junto da água, ou vale fechado no alto
    I = nI; J = nJ; tex.needsUpdate = true; pronto = true;
  }
  // l: câmera a partir do centro da Terra · v: força pedida · w: direção do vento
  function quadro(dt, l, v, w) {
    if (v > .01 || k > .01) {
      d.copy(l).normalize(); if (!tem || d.distanceTo(c0) * R > 40000) { c0.copy(d); (Math.abs(d.y) > .99 ? e1.set(1, 0, 0) : e1.set(0, 1, 0)).cross(d).normalize(); e2.crossVectors(c0, e1); alt.clear(); tem = true; pronto = false; k = fila = nI = nJ = 0; }
      const s = R / d.dot(c0), x = Math.round(d.dot(e1) * s / CEL), y = Math.round(d.dot(e2) * s / CEL), longe = Math.max(Math.abs(x - nI), Math.abs(y - nJ)); if (fila >= G * G && longe > 3 || longe > 20) { nI = x; nJ = y; fila = 0; if (alt.size > 24000) alt.clear(); }
      if (fila < G * G) { const t0 = performance.now(), max = pronto && longe < 12 ? .5 : 3; do { const i = nI - G / 2 + fila % G, j = nJ - G / 2 + (fila / G | 0), z = chave(i, j); if (!alt.has(z)) { q.copy(c0).addScaledVector(e1, i * CEL / R).addScaledVector(e2, j * CEL / R).normalize(); alt.set(z, Math.max(0, Planetas.alturaTerra(q.x, q.y, q.z))); } fila++; } while (fila < G * G && performance.now() - t0 < max); if (fila >= G * G) pintar(); }
      wx = (wx + w.dot(e1) * dt * 2.4) % P; wy = (wy + w.dot(e2) * dt * 2.4) % P;
    }
    k += ((pronto ? v : 0) - k) * Math.min(1, dt * (v > k ? 1.6 : .5)); /* chega logo, vai embora devagar */
  }
  const l = V(), mod = v => ((v % P) + P) % P;
  // logo antes do passo final: centro da Terra (ou null, quando a nave não está nela) e quantos passos dar
  function vista(cam, cen, passos) {
    if (!cen || !pronto || k < .01) { u.uNe.value.z = 0; return; } l.copy(cam.position).sub(cen); const r = l.length(), s = R / d.copy(l).normalize().dot(c0), e = 1 / (CEL * N);
    u.uNe.value.set(r - R, topo, k * (1 - .9 * Raios.u.uTemp.value), passos); /* a chuva forte lava a névoa baixa */ q.copy(e1).transformDirection(cam.matrixWorldInverse); u.uNeA.value.set(q.x * e, q.y * e, q.z * e, (d.dot(e1) * s / CEL - I + N / 2 + .5) / N); q.copy(e2).transformDirection(cam.matrixWorldInverse); u.uNeB.value.set(q.x * e, q.y * e, q.z * e, (d.dot(e2) * s / CEL - J + N / 2 + .5) / N);
    u.uNeO.value.set(mod((I - N / 2 - .5) * CEL), mod((J - N / 2 - .5) * CEL), wx, wy);
  }
  const L = (CEL * N).toFixed(1);
  // c: cor pronta · z: profundidade · cb: nuvem que já está na frente · so: quanto do Sol chega ao lugar. Usa uP, uCen, uSol, uHaze, uQ (traco.js) e tN (nuvens.js)
  const GLSL = `uniform highp sampler2D tNe;uniform highp vec4 uNe,uNeA,uNeB,uNeO;
vec3 nevoa(vec3 c,float z,float cb,float anel){if(uNe.z<=.01)return c;vec3 d=vec3((vUv*2.-1.)*uP.xy,-1.);float lg=length(d);d/=lg;vec3 up=-normalize(uCen);float b=dot(d,up),t0=0.,t1=min(z*lg,3700.),ac=uNe.x-uNe.y;
 if(ac>0.){if(b>-1e-4)return c;t0=ac/-b;}else if(b>1e-4)t1=min(t1,-ac/b);if(t1<=t0)return c;
 float n=uNe.w,j=fract(ru(gl_FragCoord.xy)+uQ*.618034),tau=0.,cl=0.,dentro=1.-smoothstep(0.,300.,t0),fa=0.,ts=0.;
 for(int i=0;i<48;i++){if(float(i)>=n||tau>4.)break;float f=(float(i)+j)/n,t=t0+(t1-t0)*mix(f,f*f,dentro),dt=(t1-t0)/n*mix(1.,2.*f,dentro);
  vec3 p=d*t;vec2 q=vec2(dot(uNeA.xyz,p)+uNeA.w,dot(uNeB.xyz,p)+uNeB.w);float bo=1.-smoothstep(.34,.48,length(q-.5));if(bo<=0.)continue;
  vec2 m=textureLod(tNe,q,0.).rg;float h=uNe.x+t*b-m.r;if(m.g<=.01||h>${SOBE}.)continue;
  vec3 s=vec3(q*${L}+uNeO.xy-uNeO.zw,h*1.6);float g=textureLod(tN,s/800.,0.).r,ba=smoothstep(.4,.58,g);vec2 e=textureLod(tN,s/200.+.37,0.).rg;
  float H=mix(12.,${SOBE}.,ba*.7+e.g*.3),x=h/H;if(x>=1.)continue;float r=(1.-smoothstep(.25,1.,x+(e.r-.5)*.7))*mix(.12,1.,ba)*mix(.55,1.3,smoothstep(.3,.65,e.r))*m.g*bo;
  float a=r*dt*.0125;ts+=a;cl+=exp(-tau)*(1.-exp(-a))*clamp(x,0.,1.);fa+=exp(-tau)*(1.-exp(-a));tau+=a;}
 if(ts<=0.)return c;float al=(1.-exp(-ts))*uNe.z*(1.-cb)*mix(.94,.4,anel),es=dot(up,uSol),dia=smoothstep(-.12,.16,es),mu=max(dot(d,uSol),0.);
 vec3 sol=mix(vec3(1.05,.56,.3),vec3(1.,.95,.86),smoothstep(.02,.32,es))*dia,ceu=mix(uHaze,vec3(.97,1.,1.06)*dot(uHaze,vec3(.2126,.7152,.0722)),.7);
 vec3 cor=ceu*vec3(1.02,1.04,1.14)*mix(.86,1.14,cl/max(fa,1e-3))+sol*(.05+.12*cl/max(fa,1e-3)+.5*pow(mu,10.)*.7);return mix(c,cor,al);}
`;
  return { pode, u, GLSL, quadro, vista, get k() { return k; }, _: () => ({ k: +k.toFixed(2), pronto, topo: Math.round(topo), alt: Math.round(u.uNe.value.x), fila }) };
})();
