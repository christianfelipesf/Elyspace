'use strict';
/* ============================================================
   MÓDULO: Orografia — como as montanhas mudam o vento e as nuvens
   LADO DO VENTO: o ar bate na encosta e sobe; ali a nuvem engrossa e a nave ganha sustentação.
   CRISTA: o ar aperta para passar por cima e corre mais.
   ABRIGO: atrás do morro o vento é fraco, o ar desce e a nuvem se desfaz.
   DESVIO: sem força para subir, o vento contorna o morro pelo lado mais baixo.
   em(): a conta de um ponto (poeira e nave) · mapa: a mesma ideia em 32×32 quadrados de 440 u, para as nuvens volumétricas da Terra (nuvens.js)
   ============================================================ */
const Orografia = (() => {
  const { suave, clamp } = Utils, V = () => new THREE.Vector3(), a = V(), la = V();
  // h(direção) = altura do chão · p: ponto no chão, a partir do centro do mundo · w: direção do vento, rente ao chão
  function em(h, p, w, o) {
    const h0 = p.length(), up = la.copy(p).multiplyScalar(1 / h0), L = o.lado.crossVectors(up, w), H = (x, y) => h(a.copy(p).addScaledVector(w, x).addScaledVector(L, y).normalize()) - h0;
    const t2 = H(-250, 0), t7 = H(-700, 0), t15 = H(-1500, 0), f2 = H(250, 0), f7 = H(700, 0);
    o.abrigo = suave(.14, .5, Math.max(t2 / 250, t7 / 700, t15 / 1500)); o.sobe = suave(.1, .5, (f2 - t2) / 500) * (1 - o.abrigo); o.crista = suave(30, 170, -(t7 + f7) / 2) * (1 - o.abrigo);
    o.k = clamp(1 - .75 * o.abrigo + .4 * o.crista, .2, 1.4);
    const barra = suave(.18, .6, Math.max(f2 / 250, f7 / 700)); o.giro = 0; if (barra > .01) { const e = H(350, 450), d = H(350, -450); o.giro = barra * .95 * clamp((d - e) / 160, -1, 1); } // positivo: para o lado L
    return o;
  }
  const novo = () => ({ abrigo: 0, sobe: 0, crista: 0, k: 1, giro: 0, lado: V() });
  // vira a velocidade v para contornar o morro
  const desviar = (v, o) => { if (!o.giro) return v; const c = Math.cos(o.giro), s = Math.sin(o.giro), n = v.length(); return v.multiplyScalar(c).addScaledVector(o.lado, s * n); };

  // CABE: nuvem de cartão (plana, gira para a câmera) perto de morro mais alto que ela aparecia cortada ao meio pela encosta. Ela se afasta do lado alto; não dando, encolhe; não cabendo, não nasce
  // h(direção): altura do chão, medida como 'base' · c: centro (a partir do centro do mundo, alterado aqui) · r: meia largura · devolve quanto sobrou do tamanho (0 = não cabe)
  const na = V(), le = V(), pt = V(), ida = V();
  function cabe(h, c, r, base) {
    const R0 = c.length(); let k = 1;
    for (let t = 0; t < 5; t++) {
      na.copy(c).normalize(); (Math.abs(na.y) > .99 ? le.set(1, 0, 0) : le.set(0, 1, 0)).cross(na).normalize(); const no = pt.crossVectors(na, le).clone(), L = r * k; let pior = h(na) - base, x = 0, y = 0;
      /* nuvem grande pede mais pontos: com 16 fixos, um pico passava entre eles e cortava a nuvem ao meio */ const np = Math.min(56, Math.max(16, Math.ceil((L / 300) ** 2 * .8))); for (let z = 0; z < np; z++) { const f = Math.sqrt((z + .9) / np), g = z * 2.39996, a = Math.cos(g) , b = Math.sin(g), e = h(ida.copy(c).addScaledVector(le, a * L * f).addScaledVector(no, b * L * f).normalize()) - base; if (e > 0) { x -= a * e; y -= b * e; } if (e > pior) pior = e; }
      if (pior <= 0) return k; const n = Math.hypot(x, y); if (n > 1) c.addScaledVector(le, x / n * L * .55).addScaledVector(no, y / n * L * .55).setLength(R0); k *= .8;
    }
    return 0;
  }

  // ---------- MAPA das nuvens: quadrados presos ao chão, então andar com a nave não muda o valor de lugar nenhum
  const N = 32, M = 5, G = N + M * 2, CEL = 440, LONGE = 40000, dado = new Uint8Array(N * N).fill(128), tex = new THREE.DataTexture(dado, N, N, THREE.RedFormat); tex.magFilter = tex.minFilter = THREE.LinearFilter; tex.unpackAlignment = 1; tex.needsUpdate = true;
  const u = { tOr: { value: tex }, uOrA: { value: new THREE.Vector4() }, uOrB: { value: new THREE.Vector4() }, uOrK: { value: 0 } };
  // o mesmo mapa para o que está no chão (árvores e grama): o ponto vem contado da âncora do chão (ancora.js). uOrV: quanto o vento já mudou no lugar da nave, para não contar duas vezes
  const uV = { tOr: u.tOr, uOrK: u.uOrK, uOrT: { value: new THREE.Vector4() }, uOrS: { value: new THREE.Vector4() }, uOrV: { value: 1 } }; let X = 0, Y = 0;
  const c0 = V(), e1 = V(), e2 = V(), d = V(), q = V(), alt = new Map(), hs = new Float32Array(G * G); let I = 0, J = 0, tem = false, cheio = false, k = 0, tV = 0, fila = 0, nI = 0, nJ = 0;
  const altura = (i, j) => { q.copy(c0).addScaledVector(e1, i * CEL / R).addScaledVector(e2, j * CEL / R).normalize(); return Math.max(0, Planetas.alturaTerra(q.x, q.y, q.z)); }, R = Config.terraR;
  const chave = (i, j) => (i + 2048) * 4096 + j + 2048;
  function pintar(w) {
    const wx = w.dot(e1), wy = w.dot(e2), n = Math.hypot(wx, wy) || 1, x = wx / n, y = wy / n, h = (a, b) => { const i = Math.floor(a), j = Math.floor(b), s = a - i, t = b - j, o = j * G + i; return (hs[o] * (1 - s) + hs[o + 1] * s) * (1 - t) + (hs[o + G] * (1 - s) + hs[o + G + 1] * s) * t; };
    for (let j = 0; j < G; j++) for (let i = 0; i < G; i++) hs[j * G + i] = alt.get(chave(nI - G / 2 + i, nJ - G / 2 + j));
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const a = i + M, b = j + M, h0 = h(a, b), A = z => h(a + x * z, b + y * z) - h0; // z em quadrados, contra o vento é negativo
      const ab = suave(.05, .26, Math.max(-0, A(-1) / CEL, A(-2) / 2 / CEL, A(-3.5) / 3.5 / CEL)), so = suave(.04, .24, (A(1.2) - A(-1.2)) / 2.4 / CEL), cr = suave(20, 120, -(A(-1.6) + A(1.6)) / 2); dado[j * N + i] = Math.round(128 + 127 * clamp(Math.max(so, cr * .8) * (1 - ab) - ab * .8, -1, 1)); }
    I = nI; J = nJ; tex.needsUpdate = true; cheio = true;
  }
  const POR = Cena.lite || Cena.coarse ? 16 : 48; // pontos novos por quadro
  // l: câmera a partir do centro da Terra · w: vento · A: âncora do chão · mudou: quanto o vento mudou onde a nave está
  function mapa(dt, l, w, vale, A, mudou) {
    uV.uOrV.value = 1 / Math.max(.2, mudou); if (!vale) { k = u.uOrK.value = 0; return; } d.copy(l).normalize();
    if (!tem || d.distanceTo(c0) * R > LONGE) { c0.copy(d); (Math.abs(d.y) > .99 ? e1.set(1, 0, 0) : e1.set(0, 1, 0)).cross(d).normalize(); e2.crossVectors(c0, e1); alt.clear(); tem = true; cheio = false; k = 0; nI = nJ = 0; fila = 0; tV = 0; }
    const s = R / d.dot(c0), x = d.dot(e1) * s / CEL, y = d.dot(e2) * s / CEL; if (fila >= G * G && Math.max(Math.abs(x - nI), Math.abs(y - nJ)) > 3) { nI = Math.round(x); nJ = Math.round(y); fila = 0; if (alt.size > 12000) alt.clear(); } if (fila < G * G && !cheio && Math.max(Math.abs(x - nI), Math.abs(y - nJ)) > 8) { nI = Math.round(x); nJ = Math.round(y); fila = 0; }
    if (fila < G * G) { let c = 0; while (fila < G * G && c < POR) { const i = nI - G / 2 + fila % G, j = nJ - G / 2 + (fila / G | 0), z = chave(i, j); if (!alt.has(z)) { alt.set(z, altura(i, j)); c++; } fila++; } if (fila >= G * G) { pintar(w); tV = 3; } } else if ((tV -= dt) <= 0) { tV = 3; pintar(w); } // o vento gira devagar
    k += ((cheio ? 1 : 0) - k) * Math.min(1, dt * .4); u.uOrK.value = k; X = (x - I + N / 2 + .5) / N; Y = (y - J + N / 2 + .5) / N; const e = 1 / (CEL * N); q.copy(A).sub(l); uV.uOrT.value.set(e1.x * e, e1.y * e, e1.z * e, X + q.dot(e1) * e); uV.uOrS.value.set(e2.x * e, e2.y * e, e2.z * e, Y + q.dot(e2) * e);
  }
  // ---------- LUGAR: em 48×48 quadrados de 1400 u presos ao chão, r = serra em volta, g = altura da meia encosta, b = umidade (meteo.js).
  // Antes as nuvens do céu inteiro usavam o relevo e o tempo DEBAIXO DA NAVE: passando por uma serra, todas se desmanchavam ou cresciam juntas
  const NL = 48, GL = NL + 2, CL = 1400, meio = THREE.DataUtils.toHalfFloat, dL = new Uint16Array(NL * NL * 4), tL = new THREE.DataTexture(dL, NL, NL, THREE.RGBAFormat, THREE.HalfFloatType); tL.magFilter = tL.minFilter = THREE.LinearFilter; tL.needsUpdate = true;
  Object.assign(u, { tLu: { value: tL }, uLuA: { value: new THREE.Vector4() }, uLuB: { value: new THREE.Vector4() }, uLuK: { value: 0 }, uLuU: { value: 0 } });
  const l0 = V(), l1 = V(), l2 = V(), relv = new Map(), vL = new Float32Array(GL * GL), hL = new Float32Array(GL * GL), nL = new Float32Array(GL * GL); let temL = false, prontoL = false, fL = 0, iL = 0, jL = 0, aL = 0, bL = 0, XL = 0, YL = 0;
  function lugar(l) { // l: câmera a partir do centro da Terra; uma volta completa leva 1 a 2 s
    d.copy(l).normalize(); if (!temL || d.distanceTo(l0) * R > 3e5) { l0.copy(d); (Math.abs(d.y) > .99 ? l1.set(1, 0, 0) : l1.set(0, 1, 0)).cross(d).normalize(); l2.crossVectors(l0, l1); relv.clear(); temL = true; prontoL = false; fL = iL = jL = 0; }
    const s = R / d.dot(l0), x = d.dot(l1) * s / CL, y = d.dot(l2) * s / CL; if (Math.max(Math.abs(x - iL), Math.abs(y - jL)) > NL * .4) { prontoL = false; fL = 0; } if (!fL) { iL = Math.round(x); jL = Math.round(y); if (relv.size > 16000) relv.clear(); }
    const t0 = performance.now(), max = prontoL ? .25 : 3; do { const i = iL - GL / 2 + fL % GL, j = jL - GL / 2 + (fL / GL | 0), z = chave(i, j); q.copy(l0).addScaledVector(l1, i * CL / R).addScaledVector(l2, j * CL / R).normalize(); let c = relv.get(z); if (!c) { const m = Planetas.campoTerra(q.x, q.y, q.z); relv.set(z, c = [m.v * (.42 + .58 * suave(170, 430, m.h)), Math.max(0, m.h)]); } vL[fL] = c[0]; hL[fL] = c[1]; nL[fL] = Meteo.nuv(q.x, q.y, q.z); fL++; } while (fL < GL * GL && performance.now() - t0 < max);
    if (fL >= GL * GL) { fL = 0; aL = iL; bL = jL; prontoL = true; for (let j = 0; j < NL; j++) for (let i = 0; i < NL; i++) { let v = 0, mn = 1e9, mx = 0; const k = (j + 1) * GL + i + 1, o = (j * NL + i) * 4; for (let b = -1; b < 2; b++) for (let a = -1; a < 2; a++) { const z = k + b * GL + a; v = Math.max(v, vL[z]); mn = Math.min(mn, hL[z]); mx = Math.max(mx, hL[z]); } dL[o] = meio(suave(.4, .8, v)); dL[o + 1] = meio(mn + (mx - mn) * .4); dL[o + 2] = meio(nL[k]); } tL.needsUpdate = true; }
    u.uLuK.value = prontoL ? 1 : 0; XL = (x - aL + NL / 2 + .5) / NL; YL = (y - bL + NL / 2 + .5) / NL;
  }
  // eixos da câmera, para as nuvens: chamada logo antes de desenhá-las
  function vista(cam) { const e = 1 / (CEL * N); q.copy(e1).transformDirection(cam.matrixWorldInverse); u.uOrA.value.set(q.x * e, q.y * e, q.z * e, X); q.copy(e2).transformDirection(cam.matrixWorldInverse); u.uOrB.value.set(q.x * e, q.y * e, q.z * e, Y); const w = 1 / (CL * NL); q.copy(l1).transformDirection(cam.matrixWorldInverse); u.uLuA.value.set(q.x * w, q.y * w, q.z * w, XL); q.copy(l2).transformDirection(cam.matrixWorldInverse); u.uLuB.value.set(q.x * w, q.y * w, q.z * w, YL); }
  const CHAO = `uniform sampler2D tOr;uniform vec4 uOrT,uOrS;uniform float uOrK,uOrV;
float oroV(vec3 P){vec2 q=vec2(dot(uOrT.xyz,P)+uOrT.w,dot(uOrS.xyz,P)+uOrS.w),b=min(q,1.-q);float k=smoothstep(0.,.14,min(b.x,b.y))*uOrK,o=k>0.?(textureLod(tOr,q,0.).r*255.-128.)/127.*k:0.;return clamp((1.+o*(o>0.?.4:.75))*uOrV,.2,2.);}`;
  // −1 (abrigado: a nuvem se desfaz) … 1 (o ar sobe: a nuvem engrossa); some na borda do mapa
  const GLSL = `uniform highp sampler2D tLu;uniform vec4 uLuA,uLuB;uniform float uLuK,uLuU;
vec3 lugar(vec3 p){return uLuK>.5?textureLod(tLu,vec2(dot(uLuA.xyz,p)+uLuA.w,dot(uLuB.xyz,p)+uLuB.w),0.).rgb:vec3(0.);}
uniform sampler2D tOr;uniform vec4 uOrA,uOrB;uniform float uOrK;
float oroN(vec3 p){vec2 q=vec2(dot(uOrA.xyz,p)+uOrA.w,dot(uOrB.xyz,p)+uOrB.w),b=min(q,1.-q);float k=smoothstep(0.,.14,min(b.x,b.y))*uOrK;return k>.0?(textureLod(tOr,q,0.).r*255.-128.)/127.*k:0.;}`;
  return { em, novo, cabe, desviar, mapa, lugar, vista, u, uV, GLSL, CHAO, dado, _: () => ({ k, cheio, nI, nJ, min: Math.min(...dado), max: Math.max(...dado) }) };
})();
