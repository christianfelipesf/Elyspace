'use strict';
/* ============================================================
   MÓDULO: Massa — as tempestades e a chuva como uma coisa no mundo, não como um filtro na câmera
   Um mapa de quadrados presos ao chão (CEL u) guarda a densidade, a cor e o topo do mau tempo em volta. A cada quadro ele vira uma tabela em leque:
   direção (LA fatias) × distância (LD passos) -> quanta tempestade há no caminho. Chão, prédios, grama, pedras e céu leem a MESMA tabela:
   quem está fora vê a massa cinza ao longe, com céu azul em volta; quem entra vai sendo coberto; quem sai a vê ficar para trás. Nada anda com a câmera.
   densidade: 1/u (quanto da luz se perde por u) · tau: densidade somada no caminho
   ============================================================ */
const Massa = (() => {
  const R = Config.terraR, V = () => new THREE.Vector3(), LA = 48, LD = 16, LONGE = 14000, P1 = LONGE / (LD - 1) ** 2, CEL = 1400, N = 21, M = N >> 1, CH = Cena.cru ? .6 : 1; // CH: no Desempenho a névoa é mais rala, como a bruma
  const meio = THREE.DataUtils.toHalfFloat, dado = new Uint16Array(LA * (LD + 1) * 4), /* a linha a mais guarda o topo da massa em cada rumo */ tex = new THREE.DataTexture(dado, LA, LD + 1, THREE.RGBAFormat, THREE.HalfFloatType); tex.magFilter = tex.minFilter = THREE.LinearFilter; tex.wrapS = THREE.RepeatWrapping; tex.needsUpdate = true;
  // uMsA: para cima (xyz) e altitude da câmera (w) · uMsB: rumo da fatia zero (xyz) e quanto vale (w)
  const u = { tMs: { value: tex }, uMsA: { value: new THREE.Vector4(0, 1, 0, 0) }, uMsB: { value: new THREE.Vector4(1, 0, 0, 0) }, uMsR: { value: new THREE.Vector4(0, 1, 0, 0) } }; // uMsR: rumo do raio e força do clarão
  const f = v => v.toFixed(4), GLSL = `uniform highp sampler2D tMs;uniform highp vec4 uMsA,uMsB,uMsR;
vec4 msL(float a,float d){vec4 m=textureLod(tMs,vec2(a,(sqrt(clamp(d,${f(P1)},${f(LONGE)})/${f(P1)})+.5)/${LD + 1}.),0.);m.a*=min(d/${f(P1)},1.);return m;}
float msA(vec3 h){return atan(dot(h,cross(uMsA.xyz,uMsB.xyz)),dot(h,uMsB.xyz))*.15915494+${f(.5 / LA)};}
float msTp(float a){return textureLod(tMs,vec2(a,${f((LD + .5) / (LD + 1))}),0.).r-uMsA.w;} // topo naquele rumo, acima da câmera
// trecho do caminho que passa por dentro da massa: a: fatia · s: distância rente ao chão · t: subida por u andado · tp: topo acima da câmera
vec4 msT(float a,float s,float t,float tp){float s0=0.,s1=s;if(tp>0.){if(t*s>tp)s1=tp/t;}else{if(t*s>=tp)return vec4(0.);s0=tp/t;}vec4 m=msL(a,s1);if(s0>0.)m.a=max(m.a-msL(a,s0).a,0.);m.a*=sqrt(1.+t*t)*uMsB.w;return m;}
// cor c de um ponto do mundo em w (a partir da câmera), vista através da massa
vec3 msCor(vec3 c,vec3 w){if(uMsB.w<=0.)return c;float z=dot(w,uMsA.xyz);vec3 h=w-uMsA.xyz*z;float s=max(length(h),1.),a=msA(h);vec4 m=msT(a,s,z/s,msTp(a));if(uMsR.w>.01){c*=1.+vec3(1.,1.12,1.35)*uMsR.w*(.35+.9*exp(-s*s*4e-8));m.rgb+=vec3(.55,.66,1.)*uMsR.w*(.13+.5*pow(max(dot(w,uMsR.xyz)/max(length(w),1.),0.),6.));}return mix(c,m.rgb,1.-exp(-m.a));}
`;
  // ---------- MAPA preso ao chão
  const c0 = V(), e1 = V(), e2 = V(), d = V(), q = V(), nCel = () => ({ on: false, chu: 0, den: 0, topo: 0, raso: 0, r: 0, g: 0, b: 0, est: 0 }); let mapa = Array.from({ length: N * N }, nCel), tem = false, fila = 0, novas = 0, vivo = 0, soma = 0;
  const alvo = new Float32Array(LA * LD * 4), at = new Float32Array(LA * LD * 4), tps = new Float32Array(LA), tpA = new Float32Array(LA), pas = new Float32Array(LA), PESO = [1 / 64, 6 / 64, 15 / 64, 20 / 64, 15 / 64, 6 / 64, 1 / 64], am = [0, 0, 0, 0, 0]; let topo = 1000, firme = 0;
  const ordem = Array.from({ length: N * N }, (_, i) => i).sort((a, b) => Math.hypot(a % N - M, (a / N | 0) - M) - Math.hypot(b % N - M, (b / N | 0) - M)); // do centro para fora
  function zerar() { for (const c of mapa) c.on = false; novas = N * N; fila = 0; firme = 0; }
  function mudar(l) { // o centro anda de quadrado em quadrado, com os eixos carregados junto: o que já se sabia do lugar continua valendo
    d.copy(l).normalize(); if (!tem || d.distanceTo(c0) * R > CEL * N * .5) { c0.copy(d); (Math.abs(d.y) > .99 ? e1.set(1, 0, 0) : e1.set(0, 1, 0)).cross(d).normalize(); e2.crossVectors(c0, e1); tem = true; zerar(); return; }
    const s = R / d.dot(c0), i = Math.round(d.dot(e1) * s / CEL), j = Math.round(d.dot(e2) * s / CEL); if (!i && !j) return;
    c0.addScaledVector(e1, i * CEL / R).addScaledVector(e2, j * CEL / R).normalize(); e1.addScaledVector(c0, -e1.dot(c0)).normalize(); e2.crossVectors(c0, e1);
    const m = []; novas = 0; for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const a = x + i, b = y + j, dentro = a >= 0 && b >= 0 && a < N && b < N; m.push(dentro ? mapa[b * N + a] : nCel()); if (!m[m.length - 1].on) novas++; } mapa = m;
  }
  // medir(direção, saída): densidade, cor de dia e topo do mau tempo naquele ponto
  const sai = { chu: 0, den: 0, topo: 0, raso: 0, r: 0, g: 0, b: 0 };
  function encher(medir) {
    const t0 = performance.now(), max = novas ? 2.5 : .35; let n = 0;
    do { const o = ordem[fila], c = mapa[o]; fila = (fila + 1) % (N * N); if (novas && c.on) { n++; continue; } q.copy(c0).addScaledVector(e1, (o % N - M) * CEL / R).addScaledVector(e2, ((o / N | 0) - M) * CEL / R).normalize(); medir(q, sai); if (!c.on) { c.on = true; novas--; } Object.assign(c, sai); n++; } while (n < N * N && performance.now() - t0 < max);
  }
  // uma tabela por quadro. fixo: o tempo escolhido no menu de testes vale no planeta inteiro · l: câmera a partir do centro da Terra · dia: 0..1
  function atualizar(dt, l, dia, medir, fixo) {
    const alt = l.length() - R; vivo = 1 - Utils.suave(5000, 9000, alt); if (vivo <= 0) { u.uMsB.value.w = 0; return; }
    mudar(l); if (!fixo) encher(medir); const s = R / d.dot(c0), X = d.dot(e1) * s / CEL + M, Y = d.dot(e2) * s / CEL + M, luz = .035 + .9 * dia, vol = Nuvens.ativa, sobre = vol ? 1 : Utils.suave(550, 900, alt); /* acima das nuvens a massa acaba no topo delas (raso): antes ela subia até 3800 u e acinzentava o céu limpo. Com nuvens de volume, sempre: a nuvem escura é a própria nuvem, e a massa é só a chuva embaixo dela */ let maior = 0, sT = 0, sP = 0;
    const ler = (x, y) => { am.fill(0); if (fixo) { am[0] = fixo.den; am[1] = fixo.r; am[2] = fixo.g; am[3] = fixo.b; am[4] = fixo.topo + (fixo.raso - fixo.topo) * sobre; return; }
      x = Math.min(N - 1.001, Math.max(0, x)); y = Math.min(N - 1.001, Math.max(0, y)); const i = x | 0, j = y | 0, fx = x - i, fy = y - j; let p = 0;
      for (let k = 0; k < 4; k++) { const c = mapa[(j + (k >> 1)) * N + i + (k & 1)], w = (k & 1 ? fx : 1 - fx) * (k >> 1 ? fy : 1 - fy) * c.den; if (w <= 0) continue; am[0] += w; am[1] += w * c.r; am[2] += w * c.g; am[3] += w * c.b; am[4] += w * (c.topo + (c.raso - c.topo) * sobre); p += w; } if (p > 0) for (let k = 1; k < 5; k++) am[k] /= p; };
    for (let a = 0; a < LA; a++) { const g = a / LA * 6.283185, cx = Math.cos(g) / CEL, cy = Math.sin(g) / CEL; let tau = 0, r = 0, v = 0, b = 0, ant = 0, aT = 0, aP = 0;
      for (let k = 0; k < LD; k++) { const ds = P1 * k * k, L = ds - ant, o = (k * LA + a) * 4; if (k) for (let z = 0; z < 2; z++) { const m = ant + L * (.25 + .5 * z); ler(X + cx * m, Y + cy * m); const w = am[0] * L * .5 * CH * (fixo ? 1 : 1 - Utils.suave(.5, .97, m / LONGE)) /* no limite do mapa ela ainda não existe e vai aparecendo: antes a tempestade surgia de estalo no horizonte */, vis = (1 - Math.exp(-w)) * Math.exp(-tau); /* a parte de trás da massa quase não aparece */ tau += w; r += vis * am[1]; v += vis * am[2]; b += vis * am[3]; sT += w * am[4]; sP += w; aT += vis * am[4]; aP += vis; } ant = ds; const q1 = r + v + b > 0, pe = Math.max(1e-9, 1 - Math.exp(-tau)); alvo[o] = q1 ? r / pe * luz : -1; alvo[o + 1] = v / pe * luz; alvo[o + 2] = b / pe * luz; alvo[o + 3] = tau; }
      for (let k = LD - 2; k >= 0; k--) { const o = (k * LA + a) * 4; if (alvo[o] < 0) for (let z = 0; z < 3; z++) alvo[o + z] = Math.max(0, alvo[o + LA * 4 + z]); } maior = Math.max(maior, tau); tpA[a] = aP > 1e-4 ? aT / aP : -1; }
    // cor de fatia vazia: a da vizinha mais próxima que tem massa, senão a borda escurecia
    for (let k = 0; k < LD; k++) for (let v = 0; v < 2; v++) for (let a = 0; a < LA * 2; a++) { const i = v ? LA - 1 - a % LA : a % LA, o = (k * LA + i) * 4, w = (k * LA + (i + (v ? 1 : LA - 1)) % LA) * 4; if (alvo[o + 3] <= 0 && alvo[w] > 0 && alvo[o] <= 0) for (let z = 0; z < 3; z++) alvo[o + z] = alvo[w + z]; }
    // borda macia: mistura o quanto cada fatia deixa passar com as vizinhas. Sem isto a massa densa acabava numa parede reta, de pé no horizonte
    if (!fixo) for (let k = 1; k < LD; k++) { for (let a = 0; a < LA; a++) pas[a] = Math.exp(-alvo[(k * LA + a) * 4 + 3]); for (let a = 0; a < LA; a++) { let v = 0; for (let z = -3; z < 4; z++) v += pas[(a + z + LA) % LA] * PESO[z + 3]; alvo[(k * LA + a) * 4 + 3] = v > .99999 ? 0 : -Math.log(Math.max(v, 1e-4)); } }
    const cedo = firme < 1 && !novas; if (!novas) firme = 1; const m = cedo ? 1 : Math.min(1, dt * 1.6); soma = 0; for (let i = 0; i < at.length; i++) { if ((i & 3) !== 3 && at[i] <= 0) at[i] = alvo[i]; at[i] += (alvo[i] - at[i]) * m; if ((i & 3) === 3) soma = Math.max(soma, at[i]); dado[i] = meio(Math.min(at[i], 6e4)); }
    if (sP > 1e-6) topo += (sT / sP - topo) * m; for (let a = 0; a < LA; a++) { const v = tpA[a] < 0 ? topo : tpA[a]; tps[a] = tps[a] ? tps[a] + (v - tps[a]) * m : v; } for (let a = 0; a < LA; a++) for (let z = 0; z < 4; z++) dado[(LD * LA + a) * 4 + z] = meio(tps[a]); u.uMsA.value.set(d.x, d.y, d.z, alt); u.uMsB.value.set(e1.x, e1.y, e1.z, soma > .004 ? vivo : 0); if (soma > .004) tex.needsUpdate = true;
  }
  // ---------- RAIO: cai onde a nuvem está carregada, perto ou longe. Devolve quanto há de tempestade em volta; em 'o', a direção sorteada (os de perto têm mais chance)
  function carregado(o) { if (!tem || vivo <= 0) return 0; const s = R / d.dot(c0), X = d.dot(e1) * s / CEL + M, Y = d.dot(e2) * s / CEL + M; let p = 0; const peso = i => { const c = mapa[i], v = c.on ? c.chu - .45 : 0; return v <= 0 ? 0 : v / (1 + (Math.hypot(i % N - X, (i / N | 0) - Y) * CEL / 3000) ** 2); };
    for (let i = 0; i < N * N; i++) p += peso(i); if (p <= 0 || !o) return p; let z = Math.random() * p, i = 0; for (; i < N * N - 1; i++) if ((z -= peso(i)) <= 0) break; o.copy(c0).addScaledVector(e1, (i % N - M + Math.random() - .5) * CEL / R).addScaledVector(e2, ((i / N | 0) - M + Math.random() - .5) * CEL / R).normalize(); return p; }
  // quanto da luz de um ponto w (a partir da câmera) atravessa a massa
  function passa(w) { if (!(u.uMsB.value.w > 0)) return 1; const z = w.dot(d), x = w.dot(e1), y = w.dot(e2), a = Math.round((Math.atan2(y, x) / 6.283185 + 1) * LA) % LA, k = Math.min(LD - 1, Math.round(Math.sqrt(Math.hypot(x, y) / P1))); return Math.exp(-at[(k * LA + a) * 4 + 3]); }
  const parar = () => { u.uMsB.value.w = 0; tem = false; };
  return { u, GLSL, atualizar, parar, zerar, sai, carregado, passa, get ativo() { return u.uMsB.value.w > 0; }, info: () => ({ novas, tau: +soma.toFixed(2), topo: Math.round(topo), vale: u.uMsB.value.w }), tabela: () => at, LA, LD };
})();
