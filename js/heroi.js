'use strict';
/* Heroi — nave DETALHADA usada só na tela de título e na decolagem (a nave leve do jogo continua a mesma depois).
   Mesma identidade do jogo (casco azul-marinho, canopy ciano, detalhes âmbar, motores gêmeos), mas com malha lisa,
   materiais iluminados com reflexo de ambiente procedural, painéis, luzes de navegação e chamas dos motores.
   Fica invisível (e fora do desenho) durante o jogo; as 2 luzes de apoio ficam na cena sempre, com intensidade 0,
   para não recompilar os materiais da cena quando a abertura termina. */
const Heroi = (() => {
  const { scene, ren } = Cena;
  const g = new THREE.Group(); g.scale.setScalar(1.5); g.rotation.order = 'YXZ'; g.visible = false;
  // reflexo do metal: vem do módulo Reflexo (ambiente do lugar; no ultra, um cubo fotografado em volta da nave)
  const std = (cor, m, r, ex) => Reflexo.usar(new THREE.MeshStandardMaterial(Object.assign({ color: cor, metalness: m, roughness: r, fog: false }, ex || {})), (ex && ex.envMapIntensity) || 1.2);
  // NAVE no Ultra: camada de VERNIZ (MeshPhysical) por cima da tinta e mapa de NORMAIS no lugar do relevo simples: junta e rebite nítidos de qualquer ângulo, e a chapa com uma ondulação de leve
  const verniz = (m, r, ex, k) => { if (!Cena.ultra) return std(0xffffff, m, r, ex); const { bumpMap, bumpScale, ...e } = ex; return Reflexo.usar(new THREE.MeshPhysicalMaterial(Object.assign({ color: 0xffffff, metalness: m, roughness: r, fog: false, clearcoat: .5, clearcoatRoughness: .1, normalMap: normais(bumpMap), normalScale: new THREE.Vector2(k, k) }, e)), e.envMapIntensity); };
  function normais(t) { const o = t.image, W = o.width, H = o.height, d = o.getContext('2d').getImageData(0, 0, W, H).data, h = new Float32Array(W * H), c = document.createElement('canvas'), z = c.getContext('2d'), s = new ImageData(W, H); c.width = W; c.height = H;
    for (let y = 0, i = 0; y < H; y++) for (let x = 0; x < W; x++, i++) h[i] = d[i * 4] / 255 + .05 * Math.sin(x / W * 88) * Math.sin(y / H * 57); // ondulação: a chapa nunca é um plano perfeito
    for (let y = 0, i = 0; y < H; y++) for (let x = 0; x < W; x++, i++) { const a = h[y * W + (x + 1) % W] - h[y * W + (x + W - 1) % W], b = h[Math.min(H - 1, y + 1) * W + x] - h[Math.max(0, y - 1) * W + x], n = 127.5 / Math.hypot(a, b, 1); s.data[i * 4] = 127.5 - a * n; s.data[i * 4 + 1] = 127.5 + b * n; s.data[i * 4 + 2] = 127.5 + n; s.data[i * 4 + 3] = 255; }
    z.putImageData(s, 0, 0); const r = new THREE.CanvasTexture(c); r.anisotropy = Cena.aniso; r.wrapS = t.wrapS; r.wrapT = t.wrapT; r.repeat.copy(t.repeat); r.offset.copy(t.offset); return r; }
  const bas = (cor, op) => new THREE.MeshBasicMaterial({ color: cor, fog: false, transparent: op !== undefined, opacity: op === undefined ? 1 : op, blending: op !== undefined ? THREE.AdditiveBlending : THREE.NormalBlending, depthWrite: op === undefined });
  // textura de painéis para a fuselagem (costuras, rebites e faixa ciano)
  const cv = document.createElement('canvas'); cv.width = 1024; cv.height = 512; const x = cv.getContext('2d');
  const base = x.createLinearGradient(0, 0, 0, 512); base.addColorStop(0, '#2c4a86'); base.addColorStop(.5, '#1d3563'); base.addColorStop(1, '#15264a');
  x.fillStyle = base; x.fillRect(0, 0, 1024, 512);
  x.strokeStyle = 'rgba(5,10,28,.85)'; x.lineWidth = 3;
  for (let i = 1; i < 12; i++) { x.beginPath(); x.moveTo(i * 85, 0); x.lineTo(i * 85, 512); x.stroke(); }
  for (const v of [60, 150, 250, 330, 420]) { x.beginPath(); x.moveTo(0, v); x.lineTo(1024, v); x.stroke(); }
  x.fillStyle = 'rgba(120,170,230,.35)'; for (let i = 0; i < 160; i++) x.fillRect((i * 97) % 1024, 20 + (i * 53) % 480, 3, 3);
  for (const u of [243, 1024 - 255]) { x.fillStyle = '#44ddff'; x.fillRect(u, 0, 12, 512); x.fillStyle = '#ffb040'; x.fillRect(u, 215, 12, 30); } // faixa ciano nos DOIS lados do corpo (antes só no direito: parecia uma costura solta)
  const texCasco = new THREE.CanvasTexture(cv); texCasco.anisotropy = Cena.aniso;
  // mesmo desenho dos painéis, em cinza: RUGOSIDADE (chapas lisas, juntas e rebites foscos) e RELEVO (juntas afundadas, rebites saltados)
  const pinta = (fundo, junta, rebite, ruido) => { const c2 = document.createElement('canvas'); c2.width = 1024; c2.height = 512; const y = c2.getContext('2d'); y.fillStyle = fundo; y.fillRect(0, 0, 1024, 512);
    if (ruido) for (let i = 0; i < 900; i++) { y.fillStyle = 'rgba(' + ruido + ',' + (Math.random() * .12).toFixed(3) + ')'; y.fillRect(Math.random() * 1024, Math.random() * 512, 6 + Math.random() * 30, 2 + Math.random() * 6); } // marcas de uso
    y.strokeStyle = junta; y.lineWidth = 4; for (let i = 1; i < 12; i++) { y.beginPath(); y.moveTo(i * 85, 0); y.lineTo(i * 85, 512); y.stroke(); } for (const v of [60, 150, 250, 330, 420]) { y.beginPath(); y.moveTo(0, v); y.lineTo(1024, v); y.stroke(); }
    y.fillStyle = rebite; for (let i = 0; i < 160; i++) y.fillRect((i * 97) % 1024, 20 + (i * 53) % 480, 3, 3);
    const t2 = new THREE.CanvasTexture(c2); t2.anisotropy = Cena.aniso; return t2; };
  // ---- texturas de chapa para ASA, DERIVA e NACELES: cada desenho sai em 3 versões (cor · rugosidade · relevo)
  const MODOS = { cor: { junta: 'rgba(5,10,28,.6)', rebite: 'rgba(120,170,230,.38)', gasto: 'rgba(160,180,210,.22)' }, rug: { fundo: 'rgb(85,85,85)', junta: 'rgb(225,225,225)', rebite: 'rgb(150,150,150)', gasto: 'rgb(165,165,165)' }, rel: { fundo: 'rgb(128,128,128)', junta: 'rgb(40,40,40)', rebite: 'rgb(235,235,235)', gasto: 'rgb(128,128,128)' } };
  function chapas(W, H, fundoCor, desenho, rep) {
    const out = {};
    for (const modo of ['cor', 'rug', 'rel']) {
      const c3 = document.createElement('canvas'); c3.width = W; c3.height = H; const z = c3.getContext('2d'), M = MODOS[modo];
      if (modo === 'cor') { const gz = z.createLinearGradient(0, 0, W, H); gz.addColorStop(0, fundoCor[0]); gz.addColorStop(1, fundoCor[1]); z.fillStyle = gz; } else z.fillStyle = M.fundo;
      z.fillRect(0, 0, W, H);
      if (modo === 'rug') for (let i = 0; i < W; i++) { z.fillStyle = 'rgba(255,255,255,' + (Math.random() * .1).toFixed(3) + ')'; z.fillRect(Math.random() * W, Math.random() * H, 4 + Math.random() * 26, 2 + Math.random() * 5); } // marcas de uso
      desenho(z, M, modo);
      const t3 = new THREE.CanvasTexture(c3); t3.anisotropy = Cena.aniso; if (rep) { t3.wrapS = t3.wrapT = THREE.RepeatWrapping; rep(t3); } out[modo] = t3;
    }
    return out;
  }
  const linha = (z, x0, y0, x1, y1) => { z.beginPath(); z.moveTo(x0, y0); z.lineTo(x1, y1); z.stroke(); };
  const rebites = (z, x0, y0, x1, y1, passo, r) => { const L = Math.hypot(x1 - x0, y1 - y0), n = Math.max(1, Math.floor(L / passo)); for (let i = 0; i <= n; i++) { const k = i / n; z.fillRect(x0 + (x1 - x0) * k - r / 2, y0 + (y1 - y0) * k - r / 2, r, r); } };
  // ASA: UV = coordenadas da forma (x: envergadura .3..3.4 · y: corda -.7..1.6) → textura cobre x 0..3.5, y -.8..1.7
  const AW = 1024, AH = 732, AX = x => x / 3.5 * AW, AY = y => (1 - (y + .8) / 2.5) * AH, LE = x => -.7 + (x - .3) / 3.1, TE = x => 1.3 + .146 * (x - .3);
  const texAsa = chapas(AW, AH, ['#24407a', '#18305d'], (z, M, modo) => {
    z.strokeStyle = M.gasto; z.lineWidth = AH * .045; linha(z, AX(.3), AY(LE(.3) + .06), AX(3.4), AY(LE(3.4) + .06)); // bordo de ataque gasto
    // asa LISA (sem grade): só a linha da dobradiça do aileron/flap, bem fina, e uma fileira discreta de rebites na raiz
    z.strokeStyle = M.junta; z.lineWidth = 2; linha(z, AX(.3), AY(TE(.3) - .2), AX(2.35), AY(TE(2.35) - .2));
    z.fillStyle = M.rebite; rebites(z, AX(.42), AY(LE(.42) + .1), AX(.42), AY(TE(.42) - .1), 16, 2.5);
    if (modo === 'cor') { z.fillStyle = 'rgba(68,221,255,.5)'; z.fillRect(AX(.5), AY(.42), AW * .006, AH * .1); }
  }, t => { t.repeat.set(1 / 3.5, 1 / 2.5); t.offset.set(0, .8 / 2.5); });
  // DERIVA e DUTOS DE AR (u: corda ou volta · v: altura ou comprimento): cavernas, longarina e bordo de ataque gasto
  const texDer = chapas(512, 512, ['#24407a', '#18305d'], (z, M, modo) => {
    if (modo !== 'rel') { const b = z.createLinearGradient(0, 0, 26, 0); b.addColorStop(0, M.gasto); b.addColorStop(1, 'rgba(0,0,0,0)'); z.fillStyle = b; z.fillRect(0, 0, 26, 512); }
    z.strokeStyle = M.junta; z.lineWidth = 2.5; for (const y of [120, 262, 396]) linha(z, 0, y, 512, y); linha(z, 150, 0, 150, 512); linha(z, 330, 120, 330, 396);
    z.fillStyle = M.rebite; for (const y of [120, 262, 396]) rebites(z, 14, y + 8, 498, y + 8, 14, 2.5); rebites(z, 158, 8, 158, 504, 14, 2.5);
  });
  // NACELES (cilindro: u em volta, v ao longo): anéis de junção, juntas longitudinais e rebites nos anéis
  const texNac = chapas(512, 256, ['#141c33', '#0b1226'], (z, M) => {
    z.strokeStyle = M.junta; z.lineWidth = 3; for (const v of [.22, .55, .85]) linha(z, 0, 256 * v, 512, 256 * v); for (let k = 0; k < 8; k++) linha(z, k * 64, 0, k * 64, 256);
    z.fillStyle = M.rebite; for (const v of [.22, .55, .85]) { rebites(z, 0, 256 * v - 7, 512, 256 * v - 7, 12, 3); rebites(z, 0, 256 * v + 7, 512, 256 * v + 7, 12, 3); }
  });
  const chapaMat = (t, m, extra) => verniz(Cena.ultra ? Math.min(.92, m + .2) : m, Cena.ultra ? .5 : 1, Object.assign({ map: t.cor, roughnessMap: t.rug, bumpMap: t.rel, bumpScale: .008, envMapIntensity: Cena.ultra ? 1.8 : 1.2 }, extra || {}), .8);
  const matAsaT = chapaMat(texAsa, .7), matDer = chapaMat(texDer, .7), matNac = chapaMat(texNac, .6);
  const texRug = pinta('rgb(80,80,80)', 'rgb(225,225,225)', 'rgb(150,150,150)', '255,255,255'), texRel = pinta('rgb(128,128,128)', 'rgb(40,40,40)', 'rgb(235,235,235)', null);
  const casco = verniz(Cena.ultra ? .85 : .55, Cena.ultra ? .62 : 1, { map: texCasco, roughnessMap: texRug, bumpMap: texRel, bumpScale: .012, envMapIntensity: Cena.ultra ? 1.7 : 1.2 }, 1), painel = Reflexo.material('solar', 0x2a4378), escuro = Reflexo.material('escuro', 0x0b1226);
  // VIDRO da cabine: de frente quase não se vê; de lado reflete o céu (fresnel), com um fio dourado de filtro solar
  const vidro = Reflexo.material('vidro', 0x1c3440, { transparent: true, opacity: .9, emissive: 0x02080c, depthWrite: false, side: THREE.DoubleSide }); // dois lados: aberta, a face de dentro também aparece
  vidro.onBeforeCompile = s => { s.fragmentShader = s.fragmentShader.replace('#include <opaque_fragment>', `float fz=pow(1.-abs(dot(normalize(normal),normalize(vViewPosition))),2.2);outgoingLight+=vec3(.16,.11,.04)*fz*dot(outgoingLight,vec3(.4));
diffuseColor.a=clamp(.15+.5*fz+dot(max(outgoingLight-diffuseColor.rgb*.5,0.),vec3(.33))*.75,0.,.92);
#include <opaque_fragment>`); }; vidro.customProgramCacheKey = () => 'cupula';
  const ciano = new THREE.MeshBasicMaterial({ color: 0x44ddff, fog: false, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending }), filetes = [], ambar = bas(0xffb040);
  // ---- fuselagem lisa (torno) com o nariz para -Z
  const pf = new THREE.SplineCurve([[0, 2.6], [.07, 2.45], [.16, 2.05], [.28, 1.55], [.39, .95], [.45, .3], [.47, -.3], [.44, -.9], [.36, -1.4], [.27, -1.78], [.17, -2.12], [.085, -2.38], [.0, -2.44]].map(p => new THREE.Vector2(p[0], p[1]))).getPoints(60).reverse(); // do fundo (y menor) para o nariz: a normal do torno aponta para fora
  const fg = new THREE.LatheGeometry(pf, 48); fg.rotateX(-Math.PI / 2); fg.translate(0, 0, .15);
  g.add(new THREE.Mesh(fg, casco));
  // CABINE vista de fora: bolha em gota apoiada no casco. alt(x, z): altura da fuselagem ali; bolha(a, r): a = volta, r = 0 no topo e 1 na borda
  const raioF = z => { const y = .15 - z; for (let i = 1; i < pf.length; i++) if (pf[i].y >= y && pf[i - 1].y < y || pf[i].y < y && pf[i - 1].y >= y) { const k = (y - pf[i - 1].y) / (pf[i].y - pf[i - 1].y); return pf[i - 1].x + (pf[i].x - pf[i - 1].x) * k; } return .4; };
  const altF = (x, z) => Math.sqrt(Math.max(.001, raioF(z) ** 2 - x * x)), CZ = -.64, CL = .56, CW = .235, CH = .2;
  const chaoF = (a, r) => { const z = CZ - Math.cos(a) * r * CL, x = Math.sin(a) * r * CW * (1 - .22 * Math.max(0, Math.cos(a)) * r); return [x, altF(x, z), z]; }; // ponta mais fina para o nariz
  const bolha = (a, r, m = 0) => { const p = chaoF(a, r), c = Math.cos(a) * r; p[1] += .008 + m + CH * Math.pow(Math.max(0, 1 - r * r), .62) * (1 - .16 * c - .1 * c * c); return p; };
  const casca = (f, nr, na) => { const P = [], I = []; for (let j = 0; j <= nr; j++) for (let i = 0; i <= na; i++) { P.push(...f(i / na * 6.283185, j / nr)); if (j < nr && i < na) { const q = j * (na + 1) + i; I.push(q, q + na + 1, q + 1, q + 1, q + na + 1, q + na + 2); } } const G = new THREE.BufferGeometry(); G.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); G.setIndex(I); G.computeVertexNormals(); return G; };
  const gBolha = casca((a, r) => bolha(a, Math.sin(r * 1.5708)), Cena.coarse ? 10 : 16, Cena.coarse ? 28 : 44); gBolha.translate(0, -.3, .6);
  const cup = new THREE.Mesh(gBolha, vidro); cup.position.set(0, .3, -.6); g.add(cup);
  const metal = Reflexo.material('metal', 0x9aa3b2), bocalM = Reflexo.material('queimado', 0x3a3d44);
  const tuboF = (pts, r, f) => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map(p => new THREE.Vector3(...p)), f), pts.length * 2, r, 6, f);
  const volta = [...Array(28)].map((_, i) => i / 28 * 6.283185), gAro = tuboF(volta.map(a => bolha(a, 1, .006)), .0125, true); gAro.translate(0, -.22, .6); gAro.rotateX(-Math.PI / 2);
  const aro = new THREE.Mesh(gAro, metal); aro.rotation.x = Math.PI / 2; aro.position.set(0, .22, -.6); g.add(aro); // moldura: metal, abre com o vidro
  for (const zo of [-.27, .2]) { const l = []; for (let i = 0; i <= 14; i++) { const u = i / 7 - 1, m = Math.sqrt(1 - zo * zo) * u, r = Math.min(1, Math.hypot(m, zo)); l.push(bolha(Math.atan2(m, -zo), r, .003)); } const G = tuboF(l, zo < 0 ? .0085 : .011, false); G.translate(0, -.3, .6); cup.add(new THREE.Mesh(G, metal)); } // arco do para-brisa e arco de trás
  // ---------- PEÇAS LISAS: superfícies feitas de cortes. Cada linha é um corte (lista de [x, y, z, u, v]); cada grupo de linhas é um pedaço com quina própria
  function pele(grupos, fecha) {
    const P = [], T = [], I = [], pares = []; let b = 0;
    for (const L of grupos) { const n = L[0].length; let vol = 0; const c = new THREE.Vector3(), q = [0, 1, 2].map(() => new THREE.Vector3()), i0 = I.length;
      for (const l of L) for (const p of l) { P.push(p[0], p[1], p[2]); T.push(p[3], p[4]); }
      for (let j = 0; j < L.length - 1; j++) for (let i = 0; i < n - 1; i++) { const a = b + j * n + i; I.push(a, a + 1, a + n, a + 1, a + n + 1, a + n); }
      for (let j = 0; j < L.length; j++) if (fecha) pares.push([b + j * n, b + j * n + n - 1]);
      for (const l of L) for (const p of l) c.add(q[0].set(p[0], p[1], p[2])); c.divideScalar(L.length * n);
      for (let i = i0; i < I.length; i += 3) { for (let k = 0; k < 3; k++) q[k].fromArray(P, I[i + k] * 3).sub(c); vol += q[0].dot(q[1].cross(q[2])); }
      if (vol < 0) for (let i = i0; i < I.length; i += 3) { const t = I[i + 1]; I[i + 1] = I[i + 2]; I[i + 2] = t; } // o lado de fora é sempre o de fora
      b += L.length * n; }
    const G = new THREE.BufferGeometry(); G.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); G.setAttribute('uv', new THREE.Float32BufferAttribute(T, 2)); G.setIndex(I); G.computeVertexNormals();
    const N = G.attributes.normal, a = new THREE.Vector3(), d = new THREE.Vector3(); for (const [i, j] of pares) { a.fromBufferAttribute(N, i).add(d.fromBufferAttribute(N, j)).normalize(); N.setXYZ(i, a.x, a.y, a.z); N.setXYZ(j, a.x, a.y, a.z); } return G; // sem emenda onde a volta se fecha
  }
  // corte de asa: bordo de ataque redondo e bordo de fuga fino. le/te: pontas · e: espessura · eixo: para onde engrossa · t0/t1: que pedaço da corda existe · uv(t, ponto)
  const meia = t => 5 * (.2969 * Math.sqrt(t) - .126 * t - .3516 * t * t + .2843 * t ** 3 - .1036 * t ** 4), NC = Cena.coarse ? 9 : 14;
  function corte(le, te, e, eixo, t0, t1, uv) { const o = [], L = (t, l) => { t = Math.min(t1, Math.max(t0, t)); const p = [0, 1, 2].map(k => le[k] + (te[k] - le[k]) * t); p[eixo] += l * e * meia(t); o.push([...p, ...uv(t, p)]); };
    if (t1 < 1) { o.push(null); } for (let i = NC; i >= 0; i--) L(1 - Math.cos(i / NC * Math.PI / 2), 1); for (let i = t0 > 0 ? 0 : 1; i <= NC; i++) L(1 - Math.cos(i / NC * Math.PI / 2), -1);
    if (t1 < 1) { const a = o[1], z = o[o.length - 1]; o[0] = a.map((v, k) => (v + z[k]) / 2); o.push(o[0].slice()); } return o; }
  // ---- asas varridas com chanfro + filete luminoso no bordo de ataque
  // Asa inteira (como sempre foi). No vácuo ela VARRE para trás girando no próprio plano em torno da raiz TRASEIRA:
  // assim ela se afasta da fuselagem (nunca entra no casco nem nos motores). Uma "luva" fixa, da mesma chapa, cobre o vão
  // que abre na raiz (como nos caças de asa de geometria variável); no ar ela fica escondida dentro da asa.
  const PX = .3, PZ = 1.3, VARRE = .5; // dobradiça na raiz traseira e ângulo de varredura no vácuo (~29°)
  const teA = x => x < 2.35 ? 1.3 + .1463 * (x - .3) : x < 3.05 ? 1.6 - (x - 2.35) * .857 : 1 - (x - 3.05) * 2, espA = x => .125 - .024 * x, uvA = (t, p) => [p[0], p[2]]; // UV: as próprias coordenadas da asa, como na textura
  const RAIZ = .66, LEr = x => x < RAIZ ? -.12 : LE(x); // dentro do duto a asa começa atrás do funil: nada cruza a boca do respirador
  const cA = (x, t1 = 1, k = 1) => corte([x, -.01, LEr(x)], [x, -.01, Math.max(teA(x), LE(x) + .02)], espA(x) * k, 1, 0, t1, uvA), dob = x => (teA(x) - .2 - LEr(x)) / (teA(x) - LEr(x)); // dob: dobradiça das superfícies móveis
  const faixaX = (a, b, n) => Array.from({ length: n + 1 }, (_, i) => a + (b - a) * i / n);
  const ag = pele([faixaX(.3, .53, 2).map(x => cA(x)), [cA(.53), cA(.53, dob(.53)).slice(1, -1)], [.53, .6, RAIZ - .004].map(x => cA(x, dob(x))), [RAIZ - .004, RAIZ].map(x => cA(x, dob(x))), [RAIZ, ...faixaX(.85, 2.27, 7)].map(x => cA(x, dob(x))), [cA(2.27, dob(2.27)).slice(1, -1), cA(2.27)], [2.27, 2.35, 2.6, 2.85, 3.05, 3.2, 3.32, 3.385].map(x => cA(x)).concat([cA(3.4, 1, .05)])]); ag.translate(-PX, 0, -PZ); // origem na dobradiça
  const gBordo = pele([[RAIZ - .002, ...faixaX(RAIZ, 3.39, 10)].map(x => corte([x, -.01, LE(x) - .006], [x, -.01, teA(x)], espA(x) * (x < RAIZ ? .05 : 1.1), 1, 0, Math.min(.5, .05 / Math.max(.05, teA(x) - LE(x))), uvA))]); // bordo de ataque: chapa de metal que veste a asa
  const gLuva = pele([[.3, .5, RAIZ - .004, RAIZ, ...faixaX(.75, 1.54, 6)].map(x => corte([x, -.01, LEr(x) + .012], [x, -.01, Math.min(1.2, 1.938 - (x - .3) * 1.789) + .013], .07 * (1.62 - x), 1, 0, 1, uvA))]); // luva fixa
  // ---- fogo volumétrico (shader): chamas dos motores, bainha de plasma e esteira da reentrada.
  // Cada volume é um sólido liso; o shader acende o CENTRO (fresnel), apaga nas bordas e na ponta, e agita com ruído 3D animado.
  const VSF = 'varying vec3 vN,vV;varying vec2 vUv;void main(){vUv=uv;vec4 mv=modelViewMatrix*vec4(position,1.);vN=normalMatrix*normal;vV=-mv.xyz;gl_Position=projectionMatrix*mv;}';
  const FSF = `precision highp float;uniform float uT,uI,uSeed,uEdge,uDia,uTipo;uniform vec3 uC1,uC2;varying vec3 vN,vV;varying vec2 vUv;
float h(vec3 p){p=fract(p*.3183099+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
float vn(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);return mix(mix(mix(h(i),h(i+vec3(1.,0.,0.)),f.x),mix(h(i+vec3(0.,1.,0.)),h(i+vec3(1.,1.,0.)),f.x),f.y),mix(mix(h(i+vec3(0.,0.,1.)),h(i+vec3(1.,0.,1.)),f.x),mix(h(i+vec3(0.,1.,1.)),h(i+vec3(1.,1.,1.)),f.x),f.y),f.z);}
void main(){
 vec3 N=normalize(vN),V=normalize(vV);float nv=abs(dot(N,V)),ang=vUv.x*6.2832,ca=cos(ang),sa=sin(ang),s=vUv.y,a=0.,mc=0.,dia=0.;
 if(uTipo<.5){ // chama: s=0 no bocal, 1 na ponta
  float n=vn(vec3(ca*1.6,sa*1.6,s*3.5-uT*7.+uSeed))*.65+vn(vec3(ca*4.,sa*4.,s*9.-uT*14.))*.35;
  a=pow(nv,uEdge)*pow(1.-s,1.25)*(.55+.9*n)*uI; mc=clamp(s*1.4+(n-.5)*.5,0.,1.);
  dia=uDia*pow(abs(sin(s*20.-uT*3.)),6.)*(1.-s)*nv*.6; // diamantes de choque no jato forte
 }else{ // bainha de plasma (elipsoide em volta do casco): s=1 na traseira, 0 no nariz
  float n=vn(vec3(ca*3.+s*6.,sa*3.,s*5.-uT*9.+uSeed));
  float front=pow(1.-s,3.),rim=pow(1.-nv,1.6);
  a=min(.5,(rim*rim*1.1*smoothstep(0.,.45,nv)+front*.16)*(.35+1.1*n)*uI)*(1.-s*.6); mc=clamp(s*1.1+(n-.5)*.4,0.,1.);
 }
 gl_FragColor=vec4(mix(uC1,uC2,mc)+dia,a);
}`;
  const fogoMat = (tipo, c1, c2, edge, dia, seed) => new THREE.ShaderMaterial({ vertexShader: VSF, fragmentShader: FSF, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false,
    uniforms: { uT: { value: 0 }, uI: { value: 0 }, uSeed: { value: seed || 0 }, uEdge: { value: edge || 1.5 }, uDia: { value: dia || 0 }, uTipo: { value: tipo }, uC1: { value: new THREE.Color(c1) }, uC2: { value: new THREE.Color(c2) } } });
  const pfl = []; for (let i = 0; i <= 14; i++) { const q = i / 14; pfl.push(new THREE.Vector2(Math.pow(1 - q, .9) * (1 + 1.4 * q * (1 - q)), q)); } // gota: larga no bocal, afina até a ponta
  const gChama = new THREE.LatheGeometry(pfl, 16); gChama.rotateX(Math.PI / 2); // bocal em z=0, ponta em +z (para trás da nave)
  const matsFogo = [];
  const volume = (geo, mat, x, y, z, sx, sy, sz) => { const m = new THREE.Mesh(geo, mat); m.renderOrder = 6; m.position.set(x, y, z); m.scale.set(sx, sy, sz); m.frustumCulled = false; matsFogo.push(mat); return m; };
  // PILOTO e cúpula que abre: capacete, banco e poço escuro dentro do vidro (contempla.js diz para onde ele olha e quando abre)
  // Por dentro: forro escuro sobre o casco, soleira, capa e painel aceso, banco e consoles. Tudo acima da fuselagem, que é fechada
  const poco = new THREE.Group(); { const L = (c, e) => new THREE.MeshLambertMaterial({ color: c, emissive: e || 0, fog: false, side: THREE.DoubleSide }), Y = altF(0, -.6), mE = L(0x141821, 0x030406), mC = L(0x2a313d, 0x040508), mB = L(0x4a382b, 0x050403), cx = (w, h, d, x, y, z, m, rx = 0, rz = 0) => { const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); o.position.set(x, Y + y, z); o.rotation.set(rx, 0, rz); poco.add(o); return o; };
    poco.add(new THREE.Mesh(casca((a, r) => { const p = chaoF(a, r * .985); p[1] += .005; return p; }, 5, 28), mE));
    const capaP = new THREE.Mesh(new THREE.SphereGeometry(.13, 18, 8, 0, 6.2832, 0, 1.5708), mC); capaP.scale.set(1, .5, .8); capaP.position.set(0, Y - .012, -.9); poco.add(capaP); // capa do painel
    cx(.2, .05, .012, 0, .022, -.795, mC, -.35); const T = (w, x, c) => { const o = new THREE.Mesh(new THREE.PlaneGeometry(w, .03), new THREE.MeshBasicMaterial({ color: c, fog: false })); o.position.set(x, Y + .026, -.787); o.rotation.x = -.35; poco.add(o); }; T(.05, -.062, 0x1f9fbe); T(.044, 0, 0x2fae86); T(.05, .062, 0x1f9fbe);
    const hv = new THREE.Mesh(new THREE.PlaneGeometry(.075, .055), new THREE.MeshBasicMaterial({ color: 0x5dffc4, transparent: true, opacity: .16, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, fog: false })); hv.position.set(0, Y + .082, -.83); hv.rotation.x = -.5; poco.add(hv); // vidro do HUD
    cx(.12, .028, .13, 0, .012, -.55, mB); cx(.125, .15, .03, 0, .075, -.455, mB, .22); cx(.07, .04, .028, 0, .15, -.437, mC, .22); // banco e apoio da cabeça
    for (const l of [-1, 1]) { cx(.04, .022, .3, l * .125, -.012, -.62, mC, 0, l * -.25); cx(.012, .075, .012, l * .035, .08, -.476, L(0x9a5f18), .22); } cx(.15, .05, .16, 0, .012, -.33, mE, .1); /* aviônicos atrás do banco */ }
  g.add(poco);
  const piloto = new THREE.Group(), capa = new THREE.Mesh(new THREE.SphereGeometry(.085, 16, 12), new THREE.MeshLambertMaterial({ color: 0xe9edf2, fog: false })), viseira = new THREE.Mesh(new THREE.SphereGeometry(.087, 16, 8, Math.PI * 1.12, Math.PI * .76, Math.PI * .34, Math.PI * .3), new THREE.MeshLambertMaterial({ color: 0x1a2026, emissive: 0x3a2508, fog: false }));
  // A cúpula gira na dobradiça da borda de trás, que fica POR CIMA do casco (nada afunda na fuselagem), empurrada por dois pistões que esticam
  const DZ = CZ + CL, DY = bolha(Math.PI, 1, .006)[1], suave = k => { k = Math.min(1, Math.max(0, k)); return k * k * (3 - 2 * k); };
  const naAro = (G, m) => { G.translate(0, -.22, .6); G.rotateX(-Math.PI / 2); aro.add(new THREE.Mesh(G, m)); }, eixo = (w, r, x) => { const G = new THREE.CylinderGeometry(r, r, w, 14); G.rotateZ(Math.PI / 2); G.translate(x, DY, DZ + .012); return G; };
  naAro(eixo(.05, .0165, 0), metal); { const G = new THREE.BoxGeometry(.042, .012, .06); G.translate(0, DY + .012, DZ - .016); naAro(G, metal); } // miolo da dobradiça: gira com o vidro
  for (const l of [-1, 1]) { poco.add(new THREE.Mesh(eixo(.03, .0165, l * .042), bocalM)); const s = new THREE.Mesh(new THREE.BoxGeometry(.03, .04, .05), bocalM); s.position.set(l * .042, DY - .016, DZ + .02); poco.add(s); } // mancais presos ao casco
  const gTubo = new THREE.CylinderGeometry(.0125, .0125, 1, 12), gHaste = new THREE.CylinderGeometry(.0065, .0065, 1, 10), gPino = new THREE.SphereGeometry(.0155, 12, 8); for (const G of [gTubo, gHaste]) { G.translate(0, .5, 0); G.rotateX(Math.PI / 2); } // de 0 a 1 no +z: lookAt aponta
  const pistoes = [-1, 1].map(l => { const p = bolha(l * 1.95, 1, .004), q = chaoF(l * 2.42, .84), m = [new THREE.Mesh(gTubo, bocalM), new THREE.Mesh(gHaste, metal), new THREE.Mesh(gPino, metal), new THREE.Mesh(gPino, bocalM)]; p[0] *= .94; m[3].position.set(q[0], q[1] + .014, q[2]); poco.add(...m); return { p, b: m[3].position, m, t: new THREE.Vector3(), d: new THREE.Vector3(), z: new THREE.Vector3(0, 0, 1) }; });
  let capAnt = -1; const capota = a => { if (a === capAnt) return; capAnt = a; const c = Contempla.anguloCupula(a), e = suave(a / .3) * .006, cs = Math.cos(c), sn = Math.sin(c); for (const [m, y, r] of [[cup, .3, 0], [aro, .22, Math.PI / 2]]) { const v = y - DY, w = -.6 - DZ; m.rotation.x = r + c; m.position.set(0, DY + e + v * cs - w * sn, DZ + v * sn + w * cs); }
    for (const { p, b, m, t, d, z } of pistoes) { const v = p[1] - DY, w = p[2] - DZ; t.set(p[0], DY + e + v * cs - w * sn, DZ + v * sn + w * cs); const L = d.subVectors(t, b).length(); d.divideScalar(L); const T = pistoes.T || (pistoes.T = L * .86); m[0].position.copy(b); m[0].quaternion.setFromUnitVectors(z, d); m[0].scale.z = T; m[1].position.copy(b).addScaledVector(d, L - T); m[1].quaternion.copy(m[0].quaternion); m[1].scale.z = T; m[2].position.copy(t); } };
  const PY = altF(0, -.56) + .112; piloto.add(capa, viseira); piloto.position.set(0, PY, -.545); piloto.scale.setScalar(.64); g.add(piloto);
  { const mT = new THREE.MeshLambertMaterial({ color: 0x4a5a3c, fog: false }), tr = new THREE.Mesh(new THREE.SphereGeometry(.07, 14, 10), mT); tr.scale.set(1, .85, .6); tr.position.set(0, PY - .085, -.53); poco.add(tr); for (const l of [-1, 1]) { const br = new THREE.Mesh(new THREE.CapsuleGeometry(.017, .09, 3, 8), mT); br.position.set(l * .07, PY - .1, -.6); br.rotation.set(1.25, 0, l * -.25); poco.add(br); } } /* tronco e braços ficam parados: só a cabeça vira */ let brasa = 0;
  const luzes = [], motores = [], asas = [], quentes = [casco, painel, escuro, matAsaT, matDer, matNac], pintadas = [casco, matAsaT, matDer, matNac];
  // calor da reentrada: esquenta onde o ar bate (nariz e bordo de ataque das asas); o resto do casco mal muda de cor
  const uQn = { value: 0 }, uVN = { value: new THREE.Matrix4() }, mGi = new THREE.Matrix4();
  for (const mt of quentes) { mt.onBeforeCompile = sh => { sh.uniforms.uQn = uQn; sh.uniforms.uVN = uVN;
    sh.vertexShader = 'uniform mat4 uVN;varying vec3 vNv;\n' + sh.vertexShader.replace('#include <project_vertex>', '#include <project_vertex>\nvNv=(uVN*mvPosition).xyz;');
    sh.fragmentShader = 'uniform float uQn;varying vec3 vNv;\n' + sh.fragmentShader.replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
if(uQn>.001){float ax=abs(vNv.x),bo=exp(-max(vNv.z+.8-ax*.32,0.)*4.5)*smoothstep(.3,.6,ax),na=smoothstep(-.1,-1.7,vNv.z)*(1.-smoothstep(.3,.6,ax)),q=uQn*(max(bo,na)+.07);totalEmissiveRadiance+=vec3(q*1.1,q*q*.5,q*q*q*.22);}`); };
    mt.customProgramCacheKey = () => 'calor'; }
  // ---- ACABAMENTO da pintura (sede da ABSOCORP): um só programa para todos; trocar de acabamento é trocar números, sem recompilar nada.
  // uAc: tipo · metal · aspereza · variação das chapas. O desenho sai da posição na própria peça (vLp): não escorrega e não tem emenda.
  const uAc = { value: new THREE.Vector4(0, 0, 0, 0) }, uTp = { value: 0 }, uTom = { value: new THREE.Color(0x2c4a86) };
  // VERNIZ por acabamento: [força, aspereza]. Fosco, camuflado e magma não têm; o cromado já é espelho. Nunca é 0 de verdade: zerar recompilaria o programa na troca
  const VERNIZ = { original: [.5, .1], plastico: [.9, .05], metalica: [1, .03], perolada: [1, .05], escovada: [.35, .14], carbono: [1, .03] }, SEM = [.0001, .3];
  const ACAB = { // [tipo, metal, aspereza, variação, reflexo, relevo]
    original: [0, 0, 0, 0, 1, 1], plastico: [1, 0, .1, .04, 1.5, .1], fosca: [2, 0, .92, .1, .3, .6], metalica: [3, .72, .27, .2, 1.5, .5], perolada: [4, .4, .2, .1, 1.5, .3],
    escovada: [5, 1, .4, .25, 1.7, .8], cromada: [6, 1, .045, .05, 1.6, .2], carbono: [7, .3, .22, .08, 1.3, .3], camuflada: [8, 0, .85, .15, .4, .8], magma: [9, 0, .95, .1, .3, 1] };
  const uCh = { value: 0 }, uSuj = { value: 0 }, uSujC = { value: new THREE.Color(0x5a4836) };
  const FS_AC = `uniform float uCh;uniform float uSuj;uniform vec3 uSujC;uniform vec4 uAc;uniform float uTp;uniform vec3 uTom;varying vec3 vLp,vLn;float gSj=0.;
float aH(vec3 p){p=fract(p*.3183099+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
float aN(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);return mix(mix(mix(aH(i),aH(i+vec3(1,0,0)),f.x),mix(aH(i+vec3(0,1,0)),aH(i+vec3(1,1,0)),f.x),f.y),mix(mix(aH(i+vec3(0,0,1)),aH(i+vec3(1,0,1)),f.x),mix(aH(i+vec3(0,1,1)),aH(i+vec3(1,1,1)),f.x),f.y),f.z);}
void acabar(inout vec3 c,inout vec3 e,vec3 n,vec3 v,float luz){float t=uAc.x,d=clamp(dot(n,v),0.,1.),fw=max(length(fwidth(vLp)),1e-5);vec3 r=reflect(-v,n);
if(t<1.5){c*=1.12;if(luz>.5)c=c*.95+.5*step(.955,r.y*.6+r.z*.55+.12);}
else if(t<2.5){c=mix(c,vec3(dot(c,vec3(.33))),.12)*.95;}
else if(t<3.5){float k=smoothstep(.012,.003,fw),g=aH(floor(vLp*190.));c*=1.15+k*(step(.86,g)*1.3-.12);if(luz>.5)c*=.75+.75*smoothstep(.15,.75,r.y);}
else if(t<4.5){float f=1.-d;vec3 p=.5+.5*cos(6.2832*(f*.95+vec3(0.,.33,.67)+.12));c=mix(c*1.25,(c+.12)*(.45+1.5*p),smoothstep(.08,.75,f)*.85);}
else if(t<5.5){float k=smoothstep(.03,.006,fw),g=aN(vec3(vLp.x*90.,vLp.y*90.,vLp.z*2.))-.5;c=mix(c,sqrt(c),.35)*(1.+g*1.1*k);if(luz>.5)c*=.7+.7*smoothstep(-.1,.6,r.y);}
else if(t<6.5){c=mix(c,sqrt(c),.35);if(luz>.5)c=mix(c*.28,c*1.35+.12,smoothstep(-.02,.04,r.y))*(1.-.45*smoothstep(.62,.7,r.y))+.55*smoothstep(.9,.93,r.y);}
else if(t<7.5){vec3 a=abs(vLn);vec2 q=(a.y>a.x&&a.y>a.z?vLp.xz:a.x>a.z?vLp.zy:vLp.xy)*26.;vec2 i=floor(q),f=fract(q);float k=smoothstep(.045,.012,fw),s=mod(i.x+i.y,2.);float w=s<.5?sin(f.x*3.1416):sin(f.y*3.1416);c=mix(vec3(.035),c,.3)*mix(1.,.35+1.35*w*(s<.5?1.:.62),k)+vec3(.05)*pow(1.-d,3.);if(luz>.5)c+=.1*step(.9,r.y);}
else if(t<8.5){vec3 q=vec3(vLp.x,vLp.y*.6,vLp.z)*2.3;float a=aN(q)+.4*aN(q*2.7+7.),b=aN(q*1.3+21.)+.4*aN(q*3.1+3.);c*=a>.82?.42:b>.8?1.75:1.;c=mix(c,vec3(dot(c,vec3(.33))),.2);}
else{vec3 q=vLp*2.3;q+=.35*vec3(aN(q*2.),aN(q*2.+5.),aN(q*2.+9.));float a=abs(aN(q)-.5),b=abs(aN(q*1.9+11.)-.5),k=smoothstep(.045,0.,a)+.6*smoothstep(.04,0.,b);vec3 m=uTom/max(max(uTom.r,uTom.g),max(uTom.b,.05));c=vec3(.05,.045,.045)*(.6+.9*aN(vLp*22.));e+=(mix(m,vec3(1.,.95,.8),k*k*.45)*k*1.5+m*.35*smoothstep(.16,0.,a))*(.75+.25*sin(uTp*1.3+aN(vLp*1.5)*9.));}
c=max(c,0.);}
// chuva no casco: a chapa escurece e brilha, filetes escorrem pelos lados e gotas ficam (e estouram) em cima. Devolve onde há água
float molhar(inout vec3 c){float ca=vLp.z*34.,id=floor(ca),r=aH(vec3(id,3.,1.)),fw=max(length(fwidth(vLp)),1e-5),v=smoothstep(.05,.012,fw),y=vLp.y*1.7+uTp*(.22+.5*r)+r*9.,l=1.-abs(vLn.y),x=fract(ca)-.5+.22*sin(vLp.y*11.+r*20.);
float fi=smoothstep(.16,.03,abs(x))*.75*step(.55,aH(vec3(id,floor(y),5.)))*(1.-.8*fract(y))*l;
vec3 g=vLp*vec3(21.,9.,19.)+vLp.zxy*1.7,gi=floor(g),gf=fract(g)-.5;float h1=fract(sin(dot(gi,vec3(12.99,78.23,37.72)))*4375.85),tq=uTp*2.3+h1*9.,h2=fract(sin(dot(gi+floor(tq),vec3(39.35,11.13,83.16)))*2375.4),h3=fract(h1*57.3),dg=length(gf.xz-.66*vec2(h3-.5,fract(h1*131.7)-.5)),rg=.05+.12*fract(h1*311.1);
float go=(smoothstep(rg,rg*.55,dg)*step(.5,h1)*.4+step(.7,h2)*smoothstep(.06,.0,abs(dg-fract(tq)*.4))*(1.-fract(tq)))*max(vLn.y,0.),k=uCh*max(fi,go)*v;c*=1.-.24*uCh;c=mix(c,c*2.1+.035,k*.7);return k;}
// sujeira: a tinta continua aparecendo. Um pó fino e quase uniforme tira o brilho; ele junta mais embaixo, nas quinas e em respingos miúdos; riscos finos correm com o vento
// e a fuligem fica atrás, perto dos motores. (Antes eram manchas grandes e opacas: parecia camuflagem.) Devolve quanto cobre
float sujH=0.; // altura da crosta, em u: dá o relevo
float sujar(inout vec3 c){vec3 q=mat3(.36,.48,-.8,-.8,.6,0.,.48,.64,.6)*vLp;q+=.05*vec3(aN(q*7.),aN(q*7.+31.),aN(q*7.+57.)); // eixos tortos: o ruído não aparece em quadrados
float lq=max(length(dFdx(vLp)),length(dFdy(vLp))),n1=aN(q*23.),n2=mix(aN(q*61.+5.),.5,smoothstep(.004,.014,lq)),n3=mix(aN(q*137.+9.),.5,smoothstep(.0018,.006,lq)), // o que é menor que um ponto da tela vira média: sem chuvisco
n=.4*n1+.35*n2+.25*n3,ma=smoothstep(.35,.7,.65*aN(q*2.3+13.)+.35*aN(q*6.1)),b=.5-.5*vLn.y,tr=smoothstep(-.6,2.2,vLp.z),ds=uSuj*uSuj;
float r=smoothstep(.55,.85,aN(vec3(vLp.xy*47.+aN(q*3.)*2.,vLp.z*1.1))),jun=clamp(.25+.55*ma+.35*b+.3*tr,0.,1.); // jun: onde a sujeira junta (embaixo, atrás e em manchas largas e suaves)
float f=clamp(uSuj*(.2+.6*jun*(.5+1.*n))+ds*.16*r*jun,0.,.8);vec3 po=mix(uSujC,vec3(dot(uSujC,vec3(.3333))),.12)*(.7+.7*n);
c=mix(mix(c,vec3(dot(c,vec3(.3,.59,.11))),uSuj*.2),po,f);
float cr=smoothstep(.46,.74,.5*n1+.5*n2)*smoothstep(.45,.95,jun)*uSuj,p=smoothstep(.74,.84,n3)*jun*uSuj; // grumos de barro seco · respingos
c=mix(c,po*(.55+.75*n3),cr*.55);c*=1.-p*.35;float g=smoothstep(.6,2.3,vLp.z)*smoothstep(.25,1.,uSuj)*(.3+.4*r+.35*n);c*=1.-.5*g; // fuligem dos motores
sujH=.0065*cr+.0012*n3*f;return clamp(max(max(f,g*.8),cr*.9),0.,1.);}
`;
  for (const mt of pintadas) { const calor = mt.onBeforeCompile; mt.onBeforeCompile = sh => { calor(sh); Object.assign(sh.uniforms, { uAc, uTp, uTom, uSuj, uSujC, uCh });
    sh.vertexShader = 'varying vec3 vLp,vLn;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvLp=position;vLn=normal;');
    sh.fragmentShader = FS_AC + sh.fragmentShader.replace('#include <emissivemap_fragment>', `if(uAc.x>.5){
#ifdef STANDARD
float vr=roughnessFactor/max(roughness,.01)-.33;roughnessFactor=clamp(uAc.z+vr*uAc.w,.03,1.);metalnessFactor=uAc.y;acabar(diffuseColor.rgb,totalEmissiveRadiance,normal,normalize(vViewPosition),0.);
#else
acabar(diffuseColor.rgb,totalEmissiveRadiance,normal,normalize(vViewPosition),1.);
#endif
}
if(uCh>.01){float ag=molhar(diffuseColor.rgb);
#ifdef STANDARD
roughnessFactor=mix(mix(roughnessFactor,.2,uCh*.65),.04,ag);
#endif
}
if(uSuj>.004){float sj=sujar(diffuseColor.rgb);gSj=min(1.,sj*1.5);totalEmissiveRadiance*=1.-.8*sj;
#ifdef STANDARD
{vec3 px=dFdx(-vViewPosition),py=dFdy(-vViewPosition),r1=cross(py,normal),r2=cross(normal,px);float dt=dot(px,r1),lp=max(length(px),length(py));vec3 gr=sign(dt)*(dFdx(sujH)*r1+dFdy(sujH)*r2);
gr*=(1.-smoothstep(.008,.035,lp))*min(1.,.38*abs(dt)/max(length(gr),1e-9));vec3 ns=normalize(abs(dt)*normal-gr);normal=ns; // relevo do barro; some quando fica menor que um ponto da tela
}
roughnessFactor=mix(roughnessFactor,.96,min(1.,sj*1.5));metalnessFactor*=1.-min(1.,sj*1.4);
#endif
}
#include <emissivemap_fragment>`).replace('#include <lights_physical_fragment>', `#include <lights_physical_fragment>
#ifdef USE_CLEARCOAT
material.clearcoat=max(material.clearcoat,uCh*.75)*(1.-gSj);material.clearcoatRoughness=mix(material.clearcoatRoughness,.05,uCh*.7); // poeira e barro tampam o verniz; a chuva faz um por cima até do fosco
#endif`); };
    mt.customProgramCacheKey = () => 'tinta'; mt.userData.env0 = mt.envMapIntensity; mt.userData.rel0 = mt.normalMap ? mt.normalScale.x : mt.bumpScale; }
  const canhoes = [], pontas = []; // pontas: onde o rastro sai em cada asa [esquerda, direita]
  // DUTO DE AR: uma peça só, da boca ao lado da cabine até o motor. A boca é quase quadrada e inclinada, e a seção vai virando círculo
  const VOLTA = Cena.coarse ? 20 : 36, DT = [[-.86, .575, .1, .165, 5], [-.5, .565, .125, .19, 4.5], [0, .52, .165, .215, 3.6], [.5, .46, .21, .235, 2.7], [1, .425, .245, .247, 2.1], [1.45, .42, .24, .24, 2], [1.98, .42, .205, .205, 2]]; // z · centro x · meia largura · meia altura · quão quadrada
  const dutoEm = (z, k = 1) => { let i = 0; while (i < DT.length - 2 && z > DT[i + 1][0]) i++; const a = DT[i], b = DT[i + 1], f = Utils.clamp((z - a[0]) / (b[0] - a[0]), 0, 1), m = j => a[j] + (b[j] - a[j]) * f, o = [];
    for (let n = 0; n <= VOLTA; n++) { const w = n / VOLTA * Math.PI * 2, c = Math.cos(w), d = Math.sin(w), e = 2 / m(4), y = Math.sign(d) * Math.abs(d) ** e * m(3) * k; o.push([m(1) + Math.sign(c) * Math.abs(c) ** e * m(2) * k, -.04 + y, z - .55 * y * Utils.clamp((-.4 - z) / .46, 0, 1), n / VOLTA, Utils.clamp((z + .86) / 1.9, 0, 1)]); } return o; };
  const gDuto = pele([faixaX(-.86, 1.02, 16).map(z => dutoEm(z))], true), gNac = pele([[[1, 1.02], [1.02, 1.035], [1.2, 1.03], [1.45, 1.03], [1.7, 1.03], [1.9, 1.03], [1.985, .98]].map(([z, k]) => dutoEm(z, k).map(p => [p[0], p[1], p[2], p[3], (z - 1) / .985]))], true);
  const gLabio = pele([[[-.8, 1.015], [-.862, 1.035], [-.885, .99], [-.87, .9], [-.8, .88]].map(([z, k]) => dutoEm(Math.max(z, -.86), k).map(p => [p[0], p[1], p[2] + Math.min(0, z + .86), p[3], p[4]]))], true);
  const gFunil = pele([[[-.85, .9], [-.5, .84], [-.2, .7], [-.19, .02]].map(([z, k]) => dutoEm(z, k))], true), escuroD = new THREE.MeshLambertMaterial({ color: 0x090c13, side: THREE.DoubleSide, fog: false });
  // TUBEIRA de foguete: garganta estreita e sino que abre para trás, com nervuras
  const gBocal = pele([[[-.02, .212], [.02, .218], [.06, .19], [.12, .205], [.2, .236], [.31, .262], [.312, .25], [.2, .22], [.1, .185]].map(([z, r]) => Array.from({ length: 65 }, (_, i) => { const w = i / 64 * Math.PI * 2, k = z > .06 && i % 4 === 0 ? .975 : 1; return [Math.cos(w) * r * k, Math.sin(w) * r * k, z, i / 64, z * 3]; }))], true);
  for (const s of [1, -1]) {
    const lado = new THREE.Group(); lado.scale.x = s; lado.rotation.z = -s * .035; g.add(lado);
    // ASA: tudo dentro de "asa" (chapa, bordo de ataque, ailerons, luzes), que gira em torno da raiz traseira
    const matAsa = matAsaT; // chapa com nervuras, longarinas, rebites e bordo de ataque gasto
    lado.add(new THREE.Mesh(gLuva, matAsa));
    const asa = new THREE.Group(); asa.position.set(PX, 0, PZ); lado.add(asa);
    const corpo = new THREE.Group(); corpo.position.set(-PX, 0, -PZ); asa.add(corpo); // filhos usam as coordenadas antigas da asa
    asa.add(new THREE.Mesh(ag, matAsa));
    corpo.add(new THREE.Mesh(gBordo, metal));
    // FILETES de luz da nave adaptativa: apagados no normal, acendem quando ela muda ou reage ao lugar (adapta.js)
    for (const [cx, cz, ry, dx] of [[1.95, .02, -.312, 2.5], [1.95, 1.02, -.1, 2.1]]) { const l = new THREE.Mesh(new THREE.BoxGeometry(dx, .012, .045), ciano); l.rotation.y = ry; l.position.set(cx, cz < .5 ? .05 : .035, cz); l.renderOrder = 5; l.visible = false; corpo.add(l); filetes.push(l); }
    // CANHÃO LASER embaixo da asa (tecla 3): anda com ela, mas aponta sempre para a frente
    const can = new THREE.Group(); can.position.set(1.75, -.12, .1); corpo.add(can);
    const tubo = new THREE.Mesh(new THREE.CylinderGeometry(.032, .05, .95, 12).rotateX(-Math.PI / 2), metal); tubo.position.z = -.42; can.add(tubo);
    const berco = new THREE.Mesh(new THREE.BoxGeometry(.11, .12, .42), escuro); berco.position.set(0, .03, .02); can.add(berco);
    const boca = new THREE.Object3D(); boca.position.z = -.9; can.add(boca); can.visible = false;
    // escotilha: duas portinhas rentes à chapa de baixo; abrem para o canhão descer e fecham depois do tiro
    const portas = [-1, 1].map(l => { const ax = new THREE.Group(); ax.position.set(1.75 + l * .1, -.057, .02); const p = new THREE.Mesh(new THREE.BoxGeometry(.1, .008, .62), matDer); p.position.x = -l * .05; ax.add(p); corpo.add(ax); ax.l = l; return ax; });
    canhoes.push({ can, boca, portas });
    // superfícies móveis no bordo de fuga: aileron (externo) e flap (interno), dobradiça na frente de cada uma
    const sup = (x0, x1) => {
      const ax = new THREE.Group(), a0 = new THREE.Vector2(.3, 1.3), a1 = new THREE.Vector2(2.35, 1.6), k0 = (x0 - a0.x) / (a1.x - a0.x), k1 = (x1 - a0.x) / (a1.x - a0.x);
      const z0 = a0.y + (a1.y - a0.y) * k0 - .2, z1 = a0.y + (a1.y - a0.y) * k1 - .2, L = Math.hypot(x1 - x0, z1 - z0);
      ax.position.set((x0 + x1) / 2, -.01, (z0 + z1) / 2); ax.rotation.y = -Math.atan2(z1 - z0, x1 - x0); corpo.add(ax);
      const gS = new THREE.BoxGeometry(L * .985, .032, .2), pS = gS.attributes.position; for (let i = 0; i < pS.count; i++) if (pS.getZ(i) > 0) pS.setY(i, pS.getY(i) * .2); gS.computeVertexNormals(); { const u = gS.attributes.uv; for (let i = 0; i < u.count; i++) u.setXY(i, 1 + u.getX(i) * .5, .8 + u.getY(i) * .1); } const pl = new THREE.Mesh(gS, matAsaT); pl.position.z = .1; ax.add(pl); return ax;
    };
    const aileron = sup(1.325, 2.26), flap = sup(.54, 1.315);
    asas.push({ s, asa, aileron, flap });
    // nacele do motor + TUBEIRA de metal (sino aberto, sem anel luminoso) + miolo quente que só brilha com empuxo + chama.
    // A tubeira é VETORIAL: gira num cardã (junta) na saída da nacele e leva a chama junto.
    const nac = new THREE.Mesh(gNac, matNac), duto = new THREE.Mesh(gDuto, matDer), labio = new THREE.Mesh(gLabio, metal), funil = new THREE.Mesh(gFunil, escuroD); for (const m of [nac, duto, labio, funil]) { m.scale.x = s; g.add(m); }
    const carda = new THREE.Group(); carda.position.set(.42 * s, -.04, 1.97); g.add(carda);
    const sino = new THREE.Mesh(gBocal, bocalM); sino.material.side = THREE.DoubleSide; carda.add(sino);
    const ion = new THREE.Mesh(new THREE.TorusGeometry(.188, .008, 6, 32), new THREE.MeshBasicMaterial({ color: 0x3aa0d8, fog: false })); ion.position.z = .09; carda.add(ion); // anel de íons na garganta, sempre aceso
    const miolo = new THREE.Mesh(new THREE.CircleGeometry(.19, 24), new THREE.MeshBasicMaterial({ color: 0x000000, fog: false })); miolo.position.set(0, 0, .02); carda.add(miolo); // fundo da câmara: escuro parado, laranja-quente com empuxo
    const cor = 0xffc890; // as duas turbinas iguais (antes uma ciano e outra âmbar)
    const f = new THREE.Group(); f.position.set(0, 0, .01);
    const nuc = volume(gChama, fogoMat(0, 0xe8f6ff, 0x7fc8ff, 1.1, 1, s * 3.1), 0, 0, 0, .1, .1, 1);   // núcleo branco-azulado
    const fora = volume(gChama, fogoMat(0, 0xfff0b0, 0xff5a12, 1.5, 0, s * 7.7), 0, 0, 0, .17, .17, 1);  // chama principal amarelo → laranja
    const halo = volume(gChama, fogoMat(0, 0xff8a30, 0x7a1405, 3.4, 0, s * 1.3), 0, 0, 0, .27, .27, 1);  // halo avermelhado, mais largo e fraco
    f.add(halo, fora, nuc); carda.add(f);
    const brilho = new THREE.Sprite(new THREE.SpriteMaterial({ map: null, color: cor, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, fog: false })); brilho.position.set(0, 0, .03); carda.add(brilho);
    // HIDROJATO (só debaixo d'água): a chama apaga, um anel azul acende na boca da tubeira e uma turbina de seis pás gira dentro dela
    const hidro = new THREE.Group(); hidro.visible = false; hidro.position.z = .16; carda.add(hidro);
    const anelH = new THREE.Mesh(new THREE.TorusGeometry(.245, .026, 8, 28), new THREE.MeshBasicMaterial({ color: 0x59e0ff, fog: false })), pv = []; for (let k = 0; k < 6; k++) { const a0 = k / 6 * 6.2832, P = (r, da, z) => [Math.cos(a0 + da) * r, Math.sin(a0 + da) * r, z], A = P(.04, 0, -.03), B = P(.215, -.24, -.05), D = P(.215, .3, .05), E = P(.04, .5, .03); pv.push(...A, ...B, ...D, ...A, ...D, ...E); }
    const gP = new THREE.BufferGeometry(); gP.setAttribute('position', new THREE.Float32BufferAttribute(pv, 3)); const pas = new THREE.Mesh(gP, new THREE.MeshBasicMaterial({ color: 0xa9c6d6, side: THREE.DoubleSide, fog: false })); hidro.add(anelH, pas);
    motores.push({ f, nuc, fora, halo, brilho, miolo, carda, hidro, anelH, pas });
    // LUZES DE NAVEGAÇÃO de verdade, embutidas na ponta da asa: vermelha à esquerda (bombordo), verde à direita (boreste),
    // sempre acesas; encostado atrás delas, na mesma ponta, o estroboscópio branco que dá dois clarões curtos
    const lente = new THREE.Mesh(new THREE.SphereGeometry(.05, 12, 10), bas(s > 0 ? 0x3dff7a : 0xff2a2a)); lente.scale.set(1, .7, 1.4); lente.position.set(3.4, -.01, .37); corpo.add(lente); luzes.push({ m: lente, tipo: 'nav' });
    const strobe = new THREE.Mesh(new THREE.SphereGeometry(.035, 10, 8), bas(0xffffff)); strobe.position.set(3.39, -.01, .435); corpo.add(strobe); luzes.push({ m: strobe, tipo: 'strobe' }); { const o = new THREE.Object3D(); o.position.set(3.36, -.01, .6); corpo.add(o); pontas[s > 0 ? 1 : 0] = o; }
  }
  // ---- DERIVA enflechada, com perfil de asa, leme que se move de verdade e a luz de cauda numa carenagem atrás da ponta
  const dH = k => .2 + .7 * k, dA = k => .72 + 1.06 * k ** .92, dF = k => 1.88 + .42 * k, eD = k => .085 - .05 * k, uvD = k => t => [t, k], TC = .7;
  const cD = (k, t0, t1, e = 1) => corte([0, dH(k), dA(k)], [0, dH(k), dF(k)], eD(k) * e, 0, t0, t1, uvD(k)), alt = (a, b, n) => faixaX(a, b, n);
  g.add(new THREE.Mesh(pele([alt(0, .16, 2).map(k => cD(k, 0, 1)), [cD(.16, 0, 1), cD(.16, 0, TC).slice(1, -1)], alt(.16, .9, 6).map(k => cD(k, 0, TC)), [cD(.9, 0, TC).slice(1, -1), cD(.9, 0, 1)], [.9, .95, .985].map(k => cD(k, 0, 1)).concat([cD(1, .03, .97, .1).slice(1, -1).map(p => p)])]), matDer));
  const lemeG = new THREE.Group(), lemeM = new THREE.Group(); { const p = k => new THREE.Vector3(0, dH(k), dA(k) + (dF(k) - dA(k)) * TC), a = p(.17); lemeG.position.copy(a); lemeG.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), p(.89).sub(a).normalize()); g.add(lemeG); lemeG.add(lemeM); lemeG.updateMatrix();
    const G = pele([[cD(.17, TC, 1, .05), ...alt(.17, .89, 5).map(k => cD(k, TC + .012, 1)), cD(.89, TC, 1, .05)]]); G.applyMatrix4(lemeG.matrix.clone().invert()); lemeM.add(new THREE.Mesh(G, matDer)); }
  // DORSO: carenagem que nasce atrás do canopy e entra na raiz da deriva
  { const raio = z => { const y = .15 - z; for (let i = 1; i < pf.length; i++) if (pf[i].y >= y) { const a = pf[i - 1], b = pf[i]; return a.x + (b.x - a.x) * (y - a.y) / (b.y - a.y || 1); } return .4; };
    g.add(new THREE.Mesh(pele([[[-.1, .1, -.012], [0, .125, .03], [.2, .125, .058], [.5, .11, .062], [.8, .09, .062], [1.1, .07, .06], [1.5, .055, .05], [1.8, .04, .03], [1.95, .02, -.01]].map(([z, w, h]) => Array.from({ length: 15 }, (_, i) => { const a = i / 14 * Math.PI, x = Math.cos(a) * w, y0 = Math.sqrt(raio(z) ** 2 - x * x); return [x, y0 - .012 + (h + .012) * Math.sin(a) ** .8, z, .5 + x, (z + .1) / 2]; }))]), matDer)); }
  const bulbo = new THREE.Mesh(new THREE.SphereGeometry(1, 14, 10), matDer); bulbo.scale.set(.034, .034, .17); bulbo.position.set(0, .865, 2.2); g.add(bulbo);
  // ---------- TOQUE ESPACIAL: peças rentes ao casco (nada muda na escala nem na cabine)
  const luzL = new THREE.MeshBasicMaterial({ color: 0x4fc4ee, fog: false }), raioC = z => { const y = .15 - z; for (let i = 1; i < pf.length; i++) if (pf[i].y >= y) { const a = pf[i - 1], b = pf[i]; return a.x + (b.x - a.x) * (y - a.y) / (b.y - a.y || 1); } return .02; };
  { // barriga: proteção térmica lisa, escura; a tinta não muda a cor dela
    const zs = [-2.05, -1.95, -1.8, -1.6, -1.3, -.9, -.5, 0, .5, 1, 1.4, 1.75, 2], m = std(0x24272d, .3, .62, { envMapIntensity: .7 });
    g.add(new THREE.Mesh(pele([zs.map(q => { const ab = 1.02 * Math.sin(Math.PI * Math.min(1, (q + 2.12) / .9) / 2); return Array.from({ length: 17 }, (_, i) => { const w = -Math.PI / 2 + (i / 8 - 1) * ab, R = raioC(q) + (i % 16 ? .007 : -.004); return [Math.cos(w) * R, Math.sin(w) * R, q, w * 1.6, q * 1.25]; }); })]), m)); }
  { // nariz: ponta de sensores com um anel de luz, no lugar da sonda de avião
    const r = raioC(-2.16) + .004, a = new THREE.Mesh(new THREE.TorusGeometry(r, .007, 6, 28), luzL); a.position.z = -2.16; g.add(a);
    g.add(new THREE.Mesh(pele([[-2.292, -2.28, -2.25, -2.21, -2.175].map(z => Array.from({ length: 21 }, (_, i) => { const w = i / 20 * Math.PI * 2, R = z < -2.29 ? .002 : raioC(z) + .005; return [Math.cos(w) * R, Math.sin(w) * R, z, i / 20, z]; }))], true), escuro)); }
  const gBico2 = pele([-.08, 0, .08].map(q => [[.02, .012], [.06, .026], [.058, .02], [.03, .004]].map(([x, R]) => Array.from({ length: 11 }, (_, i) => { const w = i / 10 * Math.PI * 2; return [x, Math.cos(w) * R, q + Math.sin(w) * R, i / 10, x]; }))), true);
  for (const s of [1, -1]) {
    // blocos de manobra no nariz: três bicos cada, onde o gás sai no vácuo
    const R = raioC(-1.5), b = new THREE.Group(); b.position.set(s * (R * .97), -.07, -1.5); b.scale.x = s; g.add(b);
    const cx = new THREE.Mesh(new THREE.SphereGeometry(1, 14, 10), escuro); cx.scale.set(.035, .06, .17); b.add(cx); b.add(new THREE.Mesh(gBico2, metal));
    // aletas gêmeas inclinadas em cima dos motores, com um fio de luz no bordo de fuga
    const al = new THREE.Group(); al.position.set(s * .53, .13, 0); al.rotation.z = -s * .62; g.add(al); const aH = k => .56 * k, aA = k => 1.12 + .56 * k, aF = k => 1.8 + .28 * k, cK = (k, e = 1) => corte([0, aH(k), aA(k)], [0, aH(k), aF(k)], (.05 - .028 * k) * e, 0, 0, 1, t => [t, k]);
    al.add(new THREE.Mesh(pele([[0, .3, .6, .9, .97].map(k => cK(k)).concat([cK(1, .1)])]), matDer)); const fio = new THREE.Mesh(new THREE.CylinderGeometry(.007, .007, .5, 6), luzL); fio.rotation.x = Math.atan2(.28, .56); fio.position.set(0, .29, 1.952); al.add(fio);
    // filete de luz correndo pelo ombro do duto
    const n0 = Math.round(VOLTA * .15), fl = new THREE.Mesh(pele([faixaX(-.74, .94, 12).map(z => { const D = dutoEm(z, 1.012), p = D[n0]; return [[p[0], p[1] - .008, p[2], 0, 0], [p[0] + .004, p[1], p[2], .5, 0], [p[0], p[1] + .008, p[2], 1, 0]]; })]), luzL); luzL.side = THREE.DoubleSide; fl.scale.x = s; g.add(fl);
    // grelhas de radiador na nacele
    const gre = new THREE.Mesh(pele([1.3, 1.4, 1.5, 1.6].map(z => [z, z + .045].map(y => dutoEm(y, 1.045).slice(1, Math.round(VOLTA * .22)).map((p, i) => [p[0], p[1], p[2], i, y])))), escuroD); gre.scale.x = s; g.add(gre);
  }
  // farol anticolisão vermelho no dorso (pisca lento) e luz branca de cauda fixa
  const beacon = new THREE.Mesh(new THREE.SphereGeometry(.045, 10, 8), bas(0xff3020)); beacon.scale.set(1, .6, 1); beacon.position.set(0, .535, .62); g.add(beacon); luzes.push({ m: beacon, tipo: 'beacon' });
  const cauda = new THREE.Mesh(new THREE.SphereGeometry(.024, 10, 8), bas(0xfff4e0)); cauda.scale.set(.8, .8, 1.2); cauda.position.set(0, .865, 2.37); g.add(cauda); luzes.push({ m: cauda, tipo: 'nav', t: .13 });
  // ---- TREM DE POUSO anfíbio: três pernas com roda (dobram para dentro) e dois flutuadores (descem de baixo das asas)
  const pneu = new THREE.MeshLambertMaterial({ color: 0x17191c, fog: false }), gRoda = new THREE.TorusGeometry(.115, .055, 8, 20).rotateY(Math.PI / 2), gCubo = new THREE.CylinderGeometry(.075, .075, .09, 12).rotateZ(Math.PI / 2), pernas = [], boias = [];
  const perna = (x, y, z, eixo, sinal) => { const p = new THREE.Group(), L = 1.12 - .17 + y; p.position.set(x, y, z); // L: do pivô ao cubo da roda, para as três tocarem o mesmo plano
    const cil = new THREE.Mesh(new THREE.CylinderGeometry(.045, .055, L * .62, 10), metal), has = new THREE.Mesh(new THREE.CylinderGeometry(.028, .028, L * .6, 8), Reflexo.material('metal', 0xdfe6ee)), pe = new THREE.Group(); cil.position.y = -L * .31; has.position.y = L * .22; pe.position.y = -L; pe.add(has);
    const rds = (x ? [0] : [-.09, .09]).map(o => { const r = new THREE.Group(); r.position.x = o; r.add(new THREE.Mesh(gRoda, pneu), new THREE.Mesh(gCubo, metal)); pe.add(r); return r; });
    const bra = new THREE.Mesh(new THREE.CylinderGeometry(.02, .02, L * .75, 6), escuro); bra.position.set(0, -L * .3, .16); bra.rotation.x = -.45; const porta = new THREE.Mesh(new THREE.BoxGeometry(.02, .34, .5), matDer); porta.position.set(x ? Math.sign(x) * .12 : .16, -.17, 0);
    p.add(cil, pe, bra, porta); p.visible = false; g.add(p); pernas.push({ p, pe, rds, eixo, sinal, L, nariz: !x }); };
  perna(0, -.26, -1.05, 'x', -1); perna(.72, -.1, .72, 'z', -1); perna(-.72, -.1, .72, 'z', 1);
  { const pf = [[0, -1.9], [.07, -1.72], [.15, -1.3], [.2, -.7], [.21, 0], [.19, .7], [.13, 1.3], [.08, 1.6], [0, 1.62]].map(a => new THREE.Vector2(a[0], a[1])), gB = new THREE.LatheGeometry(pf, 18); gB.rotateX(Math.PI / 2); gB.scale(1, .95, 1);
    const pint = Reflexo.material('pintura', 0xe9edf2), azul = Reflexo.material('pintura', 0x24407a);
    for (const s of [1, -1]) { const b = new THREE.Group(), faixa = new THREE.Mesh(new THREE.TorusGeometry(.2, .018, 6, 20), azul); faixa.position.z = -.75; b.add(new THREE.Mesh(gB, pint), faixa); b.visible = false; g.add(b);
      const hs = [-.35, .75].map(z => { const h = new THREE.Mesh(new THREE.CylinderGeometry(.035, .045, 1, 8), metal); h.position.set(1.35 * s, 0, z); h.visible = false; g.add(h); return h; }); boias.push({ b, hs, s }); } }
  function trem(st) {
    const k = st ? st.trem || 0 : 0, w = st ? st.boia || 0 : 0, ks = k * k * (3 - 2 * k), ws = w * w * (3 - 2 * w), cmp = st ? st.comp || 0 : 0;
    for (const r of pernas) { r.p.visible = k > .01; if (!r.p.visible) continue; r.p.rotation[r.eixo] = (1 - ks) * 1.5 * r.sinal; r.p.scale.setScalar(.75 + .25 * ks); r.pe.position.y = -r.L + cmp; r.pe.rotation.y = r.nariz ? Utils.clamp((st.leme || 0) * .35, -.5, .5) : 0; for (const o of r.rds) o.rotation.x = -(st.giro || 0); }
    for (const { b, hs, s } of boias) { b.visible = w > .01; const y = -.14 - .58 * ws; b.position.set(s * (.95 + .4 * ws), y, .2); b.scale.set(.35 + .65 * ws, .35 + .65 * ws, .5 + .5 * ws); for (const h of hs) { h.visible = b.visible; h.position.x = b.position.x; h.position.y = (y - .02) / 2; h.scale.y = Math.max(.01, -y); } }
  }
  // brilho suave compartilhado (sprites dos motores e das luzes)
  const bc = document.createElement('canvas'); bc.width = bc.height = 64; const bx = bc.getContext('2d'), bg = bx.createRadialGradient(32, 32, 0, 32, 32, 32);
  bg.addColorStop(0, 'rgba(255,255,255,1)'); bg.addColorStop(.3, 'rgba(255,255,255,.4)'); bg.addColorStop(1, 'rgba(255,255,255,0)'); bx.fillStyle = bg; bx.fillRect(0, 0, 64, 64);
  const texBrilho = new THREE.CanvasTexture(bc);
  for (const m of motores) m.brilho.material.map = texBrilho;
  // halo pequeno e colado em cada lente (a luz "está ali"); o tamanho só cresce no clarão do estroboscópio
  for (const l of luzes) { const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: texBrilho, color: l.m.material.color, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, fog: false })); sp.position.copy(l.m.position); sp.scale.setScalar(l.t || (l.tipo === 'nav' ? .32 : .25)); l.m.parent.add(sp); l.h = sp; }
  // ---- RCS: bicos de manobra (nariz, cauda e laterais). No vácuo soltam jatos curtos de gás quando a NAVE gira.
  // O gás vive no referencial da nave (sem ar, ele só se afasta do bico e se expande) e sai contra o giro: -(ω × r).
  const bicoM = Reflexo.material('metal', 0x8e96a4), gBico = new THREE.CylinderGeometry(.025, .035, .06, 8);
  const RCS = [[0, 0, -1.55], [0, .12, 1.75], [.68, .06, .25], [-.68, .06, .25]].map(p => { const b = new THREE.Mesh(gBico, bicoM); b.position.set(p[0], p[1], p[2]); g.add(b); return { r: new THREE.Vector3(p[0], p[1], p[2]), t: 0 }; });
  const texGas = (() => { const c = document.createElement('canvas'); c.width = c.height = 32; const x2 = c.getContext('2d'), gr = x2.createRadialGradient(16, 16, 0, 16, 16, 16); gr.addColorStop(0, 'rgba(255,255,255,.9)'); gr.addColorStop(.5, 'rgba(235,242,255,.35)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); x2.fillStyle = gr; x2.fillRect(0, 0, 32, 32); return new THREE.CanvasTexture(c); })();
  const puffs = Array.from({ length: 28 }, () => { const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: texGas, color: 0xeef4ff, transparent: true, depthWrite: false, fog: false, opacity: 0 })); sp.visible = false; g.add(sp); return { sp, v: new THREE.Vector3(), vida: 0 }; });
  let puffI = 0;
  function soltaGas(p, dir, vel, vida = .32, op = .7) { const u = puffs[puffI = (puffI + 1) % puffs.length]; u.sp.position.copy(p).addScaledVector(dir, .04); u.v.copy(dir).multiplyScalar(vel || 5 + Math.random() * 2); u.vida = u.dur = vida; u.op = op; u.sp.visible = true; }
  // ---- plasma de reentrada: bainha justa em volta do casco (com a onda de choque um pouco à frente do nariz) + esteira curta
  const gSph = new THREE.SphereGeometry(1, 28, 18); gSph.rotateX(Math.PI / 2);
  // logo da ABSOCORP: marca discreta nos dois lados da fuselagem, acima da raiz da asa. O pedaço acompanha a curva do casco
  { const raioEm = z => { const y = .15 - z; for (let i = 1; i < pf.length; i++) if (pf[i].y >= y) { const a = pf[i - 1], b = pf[i]; return a.x + (b.x - a.x) * (y - a.y) / (b.y - a.y || 1); } return .4; };
    const m = std(0xc4d0ea, .2, .7, { map: Absocorp.marca(), transparent: true, opacity: .3, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }), LZ = .5, LA = LZ / 1.58 / .47, Z = .3, A = .62; // comprimento, arco (rad), centro ao longo do casco e elevação
    for (const s of [1, -1]) { const G = new THREE.PlaneGeometry(1, 1, 10, 8), p = G.attributes.position; for (let i = 0; i < p.count; i++) { const z = Z - s * p.getX(i) * LZ, a = A + p.getY(i) * LA, r = raioEm(z) + .006; p.setXYZ(i, s * Math.cos(a) * r, Math.sin(a) * r, z); } G.computeVertexNormals(); g.add(new THREE.Mesh(G, m)); } }
  const bainha = volume(gSph, fogoMat(1, 0xffb468, 0xff3c0c, 1.5, 0, 4.2), 0, 0, -.2, .8, .66, 2.9);
  const esteira = volume(gChama, fogoMat(0, 0xffb050, 0x8a1604, 1.2, 0, 9.1), 0, 0, 1.5, .62, .62, 1);
  bainha.visible = esteira.visible = false; g.add(bainha, esteira);
  // DESEMPENHO (cartoon): contorno de tinta. É a mesma malha das peças grandes virada do avesso e um pouco maior. São 4 malhas (corpo, cada asa e a moldura da cúpula),
  // cada uma presa à parte que se move: no vácuo as asas varrem para trás e o contorno vai junto
  if (Cena.cru) {
    g.updateMatrixWorld(true); const M = new THREE.Matrix4(), N3 = new THREE.Matrix3(), a = new THREE.Vector3(), moveis = [...asas.map(x => x.asa), aro] /* a moldura da cúpula leva o contorno dela quando abre */, solto = new Set([poco, lemeM, ...asas.flatMap(x => [x.aileron, x.flap])]);
    const L = new Map([g, ...moveis].map(o => [o, { inv: o.matrixWorld.clone().invert(), P: [], N: [] }]));
    g.traverse(o => {
      if (!o.isMesh || !o.material.isMeshLambertMaterial || o.material.transparent) return;
      let dono = null; for (let p = o; p; p = p.parent) { if (p !== g && !p.visible || solto.has(p)) return; if (L.has(p)) { dono = L.get(p); break; } }
      const G = o.geometry; G.computeBoundingSphere(); if (G.boundingSphere.radius < .3) return;
      const s = G.index ? G.toNonIndexed() : G, pp = s.attributes.position, nn = s.attributes.normal; M.multiplyMatrices(dono.inv, o.matrixWorld); N3.getNormalMatrix(M); const vira = M.determinant() < 0;
      for (let i = 0; i < pp.count; i++) { const j = vira ? i - i % 3 + [0, 2, 1][i % 3] : i; a.fromBufferAttribute(pp, j).applyMatrix4(M); dono.P.push(a.x, a.y, a.z); a.fromBufferAttribute(nn, j).applyMatrix3(N3).normalize(); dono.N.push(a.x, a.y, a.z); }
    });
    const tintaM = new THREE.ShaderMaterial({ side: THREE.BackSide, fog: false,
      vertexShader: 'void main(){vec4 p=modelViewMatrix*vec4(position,1.);p.xyz+=normalize(normalMatrix*normal)*clamp(-p.z*.0032,.02,.4);gl_Position=projectionMatrix*p;}', // espessura quase constante na tela
      fragmentShader: 'void main(){gl_FragColor=vec4(.02,.04,.12,1.);}' });
    for (const [o, { P, N }] of L) { const G = new THREE.BufferGeometry(); G.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); G.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); const m = new THREE.Mesh(G, tintaM); m.frustumCulled = false; o.add(m); }
  }
  scene.add(g);
  // ---- PINTURA (escolhida na sede da ABSOCORP): o desenho das chapas é o mesmo; só a tinta azul é trocada. Faixas ciano e âmbar ficam
  const CORES = [['azul', 'Azul original', '#2c4a86'], ['branco', 'Branco', '#dfe4ea'], ['preto', 'Preto', '#1b1d22'], ['vermelho', 'Vermelho', '#a81e22'], ['laranja', 'Laranja', '#d2691a'], ['verde', 'Verde', '#2c6b45'], ['ferrugem', 'Ferrugem de Marte', '#8f4326'], ['turquesa', 'Turquesa', '#159a94'], ['netuno', 'Azul Netuno', '#2f6be0'], ['rosa', 'Rosa', '#d8437f'], ['ouro', 'Dourado', '#b98a2c'], ['roxo', 'Roxo ABSOCORP', '#5a1fa8'], ['bordo', 'Bordô', '#5c1024'], ['duna', 'Duna', '#b59a6a'], ['ciano', 'Ciano', '#19b8dc'], ['neon', 'Verde neon', '#5bd92c']];
  const ACABAMENTOS = [['original', 'Original'], ['plastico', 'Plástico'], ['fosca', 'Fosco'], ['metalica', 'Metálico'], ['perolada', 'Perolado'], ['escovada', 'Metal escovado'], ['carbono', 'Fibra de carbono'], ['camuflada', 'Camuflado'], ['magma', 'Magma'], ['cromada', 'Cromado']];
  const telas = [texCasco, texAsa.cor, texDer.cor, texNac.cor].map(t => ({ t, o: null })); let corAtual = 'azul';
  function pintar(id) {
    const c = CORES.find(k => k[0] === id); if (!c || id === corAtual) return; corAtual = id; const n = parseInt(c[2].slice(1), 16), R = n >> 16, G = n >> 8 & 255, B = n & 255;
    for (const e of telas) {
      const cv = e.t.image, z = cv.getContext('2d', { willReadFrequently: true }); if (!e.o) e.o = z.getImageData(0, 0, cv.width, cv.height);
      if (id === 'azul') z.putImageData(e.o, 0, 0); else {
        const o = e.o.data, s = new ImageData(cv.width, cv.height), d = s.data;
        for (let i = 0; i < o.length; i += 4) { const r = o[i], g = o[i + 1], b = o[i + 2], M = Math.max(r, g, b), m = Math.min(r, g, b); d[i + 3] = 255;
          if (M > 165 && M - m > M * .5) { d[i] = r; d[i + 1] = g; d[i + 2] = b; continue; } const k = (r * .3 + g * .59 + b * .11) / 70; d[i] = R * k; d[i + 1] = G * k; d[i + 2] = B * k; }
        z.putImageData(s, 0, 0); }
      e.t.needsUpdate = true;
    }
    uTom.value.setRGB(R / 255, G / 255, B / 255); Cabine.pintar(n);
  }
  let acabAtual = 'original';
  function acabar(id) { const a = ACAB[id]; if (!a) return; acabAtual = id; uAc.value.set(a[0], a[1], a[2], a[3]); for (const m of pintadas) if (m.isMeshStandardMaterial) { m.envMapIntensity = a[0] ? a[4] : m.userData.env0; if (m.normalMap) { m.normalScale.setScalar(m.userData.rel0 * a[5]); const [k, r] = VERNIZ[id] || SEM; m.clearcoat = k; m.clearcoatRoughness = r; } else m.bumpScale = m.userData.rel0 * a[5]; } }
  try { const p = (localStorage.getItem('elyPintura') || '').split('|'); pintar(p[0]); if (p[1]) acabar(p[1]); } catch (_) {} // 'cor|acabamento'
  // ---- duas luzes de apoio (chave quente + contraluz ciano), sempre na cena
  const chave = new THREE.DirectionalLight(0xffe2c4, 0), rim = new THREE.DirectionalLight(0x6fd0ff, 0);
  const refl = new THREE.DirectionalLight(0xffffff, 0); // luz que o PLANETA reflete de baixo para cima (azul na Terra, laranja em Marte)
  g.traverse(o => { if (o.isMesh && quentes.includes(o.material)) o.onBeforeRender = (r, s, c) => { uVN.value.multiplyMatrices(mGi.copy(g.matrixWorld).invert(), c.matrixWorld); }; });
  scene.add(chave, chave.target, rim, rim.target, refl, refl.target);
  const v = new THREE.Vector3();
  const CLARAO = new THREE.Color(.72, .82, 1), CONTRA = rim.color.clone(); let raioAnt = false;
  let armaOn = false, armaK = 0; // canhões: escondidos na asa até o tiro
  let tAnt = 0, vac = 0, quente = 0, empS = 0, empAnt = 0, tosse = 0;
  const qAnt = new THREE.Quaternion(), qW = new THREE.Quaternion(), wL = new THREE.Vector3(), wS = new THREE.Vector3(), vR = new THREE.Vector3();
  const C = h => new THREE.Color(h);
  const COR_AR = [[C(0xe8f6ff), C(0x7fc8ff)], [C(0xfff0b0), C(0xff5a12)], [C(0xff8a30), C(0x7a1405)]];
  const COR_VAC = [[C(0xeef4ff), C(0x9fc0ff)], [C(0xb9d4ff), C(0x5b62ff)], [C(0x7c8cff), C(0x2c1770)]];
  const LUZ_AR = C(0xff8a3c), LUZ_VAC = C(0x8fa8ff), corE = C(0);
  const COR_MAR = [[C(0xf2ffff), C(0x9fefff)], [C(0xc9f7ff), C(0x35b4e6)], [C(0x7fdcff), C(0x0c4f86)]], COR_LAVA = [[C(0xfffbe0), C(0xffd27a)], [C(0xffe0a0), C(0xff8a2a)], [C(0xffa040), C(0x8a2404)]], BR_MAR = C(0x8fe6ff); let mar = 0; // debaixo d'água: jato de água, sem fogo
  const corL = C(0); let faseL = 0; const CI = ciano.color.clone(), BR_AR = C(0xffc890), BR_VAC = C(0xa9c2ff);
  g.userData.move = true; // vetores de movimento (movimento.js)
  if (SombraU.on) g.traverse(o => o.layers.enable(4)); // faz sombra (sombra.js)
  const junta = Cena.ultra ? null : Juntar.nova(g, asas.map(x => x.asa)); // peças paradas num desenho só (juntar.js)
  // SOMBRA DA NAVE NELA MESMA: o mapa do mundo (sombra.js) tem pontos de 19 cm, grossos demais para o leme cair na asa. Este é só da nave, visto do Sol, e vale em qualquer lugar
  const propria = !SombraU.on ? null : (() => {
    const T = Cena.ultra ? 1024 : 768, uM = { value: new THREE.Matrix4() }, uT = { value: null }, uK = { value: 0 }, L = 6, cs = new THREE.OrthographicCamera(-1, 1, 1, -1, -1, 1), prof = new THREE.MeshBasicMaterial({ color: 0, fog: false, side: THREE.DoubleSide }), local = new THREE.Matrix4(), mI = new THREE.Matrix4(), m = new THREE.Matrix4(), s = new THREE.Vector3(), z0 = new THREE.Vector3(), up = new THREE.Vector3(), cc = new THREE.Color(), feitos = new Set(), pecas = [];
    cs.layers.set(L); cs.matrixAutoUpdate = cs.matrixWorldAutoUpdate = false; let rt = null;
    g.updateMatrixWorld(true); const cx = new THREE.Box3(), w = new THREE.Vector3(); let S = 0;
    g.traverse(o => { if (!o.isMesh) return; const mt = o.material; if (!mt || Array.isArray(mt) || mt.transparent || !(mt.isMeshStandardMaterial || mt.isMeshLambertMaterial)) return; o.layers.enable(L); cx.setFromObject(o); g.worldToLocal(w.copy(cx.min)); S = Math.max(S, w.length()); g.worldToLocal(w.copy(cx.max)); S = Math.max(S, w.length());
      const a = o.onBeforeRender; o.onBeforeRender = function (r, sc, c, ...x) { a.call(this, r, sc, c, ...x); uM.value.multiplyMatrices(local, mI.copy(g.matrixWorld).invert()).multiply(c.matrixWorld); };
      if (feitos.has(mt)) return; feitos.add(mt); const b = mt.onBeforeCompile, k = mt.customProgramCacheKey === THREE.Material.prototype.customProgramCacheKey ? b.toString() : mt.customProgramCacheKey();
      mt.onBeforeCompile = (sh, r) => { b.call(mt, sh, r); sh.uniforms.tSn = uT; sh.uniforms.uSnM = uM; sh.uniforms.uSnK = uK;
        sh.fragmentShader = `uniform highp sampler2D tSn;uniform highp mat4 uSnM;uniform float uSnK;
float sombraNave(vec3 v,vec3 n){if(uSnK<=0.)return 1.;highp vec3 s=(uSnM*vec4(v+n*.03,1.)).xyz;if(max(abs(s.x),max(abs(s.y),abs(s.z)))>=.99)return 1.;s=s*.5+.5;highp vec2 p=s.xy*${T}.-.5,i=floor(p);vec2 f=p-i;float l=0.;
for(int y=-1;y<3;y++)for(int x=-1;x<3;x++){float e=(x<0?1.-f.x:x>1?f.x:1.)*(y<0?1.-f.y:y>1?f.y:1.);highp float z=texelFetch(tSn,ivec2(i)+ivec2(x,y),0).r;l+=e*step(s.z-.004,z);}return mix(1.,l/9.,uSnK);}
` + sh.fragmentShader.replace('#include <lights_fragment_begin>', '#include <lights_fragment_begin>\nfloat sNv=sombraNave(-vViewPosition,normalize(normal));reflectedLight.directDiffuse*=sNv;reflectedLight.directSpecular*=sNv;'); };
      mt.customProgramCacheKey = () => k + 'nave'; mt.needsUpdate = true; });
    S = Math.min(S * 1.05, 14);
    return () => { const { ren, scene } = Cena, sol = Astros.atual && Astros.atual.pos; if (!g.visible || !sol || !Cena.op.sombra) { uK.value = 0; return; }
      if (!rt) { rt = new THREE.WebGLRenderTarget(T, T, { minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, generateMipmaps: false }); rt.depthTexture = new THREE.DepthTexture(T, T, THREE.UnsignedIntType); }
      g.updateMatrixWorld(true); s.copy(sol).sub(g.position).normalize(); m.lookAt(s, z0, up.set(Math.abs(s.y) < .9 ? 0 : 1, Math.abs(s.y) < .9 ? 1 : 0, 0)); cs.matrix.copy(m).setPosition(g.position); cs.matrixWorld.copy(cs.matrix); cs.matrixWorldInverse.copy(cs.matrix).invert();
      cs.left = cs.bottom = -S; cs.right = cs.top = S; cs.near = -S; cs.far = S; cs.updateProjectionMatrix(); local.multiplyMatrices(cs.projectionMatrix, cs.matrixWorldInverse).multiply(g.matrixWorld);
      const alvo = ren.getRenderTarget(), al = ren.getClearAlpha(), au = scene.matrixWorldAutoUpdate, fu = scene.background; ren.getClearColor(cc); scene.matrixWorldAutoUpdate = false; scene.background = null; uT.value = null; uK.value = 0;
      pecas.length = 0; g.traverse(o => { if (o.isMesh && o.layers.isEnabled(L)) { pecas.push(o); o.__n = o.material; o.material = prof; } }); /* as peças juntas de juntar.js entram aqui */ ren.setRenderTarget(rt); ren.setClearColor(0, 1); ren.clear();
      try { ren.render(scene, cs); } finally { for (const o of pecas) { o.material = o.__n; o.__n = null; } scene.matrixWorldAutoUpdate = au; scene.background = fu; ren.setClearColor(cc, al); ren.setRenderTarget(alvo); }
      uT.value = rt.depthTexture; uK.value = .92; };
  })();
  return { pontas, sombraPropria() { if (propria) propria(); },
    g, fogo: { geo: gChama, mat: fogoMat },
    // eu: a nave leve do jogo (posição/rotação a copiar) · emp: empuxo 0..2 · t: segundos
    atualizar(eu, emp, t, q, jogo, calor, st) {
      g.visible = true; cup.visible = aro.visible = poco.visible = piloto.visible = !(st && st.dentro); const jt = Contempla.jeito;
      { capota(jt.cupula); piloto.rotation.set(jt.pit + Utils.clamp(Gestos.pit + Nuances.pit + Matizes.pit + Temporal.pit, -.7, .7), jt.yaw + Utils.clamp(Gestos.yaw + Nuances.yaw + Matizes.yaw + Temporal.yaw, -1.5, 1.5), Gestos.rol + Nuances.rol, 'YXZ'); piloto.position.y = PY + .03 * jt.cupula; piloto.position.z = -.545 + Gestos.z * .6; } g.position.copy(eu.position); g.quaternion.copy(eu.quaternion); uCh.value = jogo ? Temporal.u.uCh.value : 0; if (jogo && !(st && st.dentro)) g.rotateZ(Temporal.bal); // a rajada balança a nave na suspensão
      const dt = Math.min(.1, Math.max(0, t - tAnt)); tAnt = t; uTp.value = t;
      // vac: 0 no ar, 1 no vácuo (com margem no jogo). As asas dobram/abrem em ~1,5 s com início e fim suaves.
      trem(st);
      const vAlvo = st ? st.vac : 0; vac += Utils.clamp(vAlvo - vac, -dt / 1.5, dt / 1.5);
      mar += Utils.clamp((st && st.mar || 0) - mar, -dt / .7, dt / .9); const mr = mar * mar * (3 - 2 * mar), CM = st && st.lava ? COR_LAVA : COR_MAR;
      { // a nave se adapta sozinha (HISTORIA.md): enquanto muda de forma os filetes pulsam em ciano; depois mostram o que ela sente no lugar (cores em adapta.js)
        const A = Adapta.forma, m = Math.min(1, Math.max(mar * (1 - mar), vac * (1 - vac)) * 5), a = jogo ? A.k : 0; faseL += dt * (m > .05 ? 11 : A.ritmo * 4); ciano.color.copy(CI).lerp(corL.copy(A.luz), a / Math.max(a + m, 1e-3));
        const o = Math.max(m * (.55 + .45 * Math.sin(faseL)), a * (.62 + .28 * Math.sin(faseL))); ciano.opacity = o; for (const l of filetes) l.visible = o > .02; }
      const vs = vac * vac * (3 - 2 * vac), ar = 1 - vs, vr = Math.max(vs, mr * .72, jogo ? Adapta.forma.varre : 0); // vr: quanto a asa varre (vácuo por inteiro; na água recolhe para cortar melhor)
      const yaw = st ? st.yaw : 0, pit = st ? st.pitch : 0, inc = st ? st.bank : 0;
      armaK = Utils.clamp(armaK + (armaOn ? dt / .4 : -dt / .7), 0, 1); const ak = armaK * armaK * (3 - 2 * armaK), ab = Math.min(1, ak * 2.5);
      for (const c of canhoes) { c.can.visible = ak > .02; c.can.rotation.y = VARRE * vr; c.can.position.y = .02 - .14 * ak; c.can.scale.set(1, .3 + .7 * ak, .35 + .65 * ak); for (const p of c.portas) p.rotation.z = -p.l * 1.7 * ab; }
      for (const a of asas) {
        a.asa.rotation.y = -VARRE * vr; // no vácuo a asa varre para trás (no próprio plano, longe do casco); no ar ela abre
        const rol = Utils.clamp(-inc * 1.1 + yaw * .25 + jt.ail, -.6, .6) + (Gestos.ail + Nuances.ail + (jogo ? Temporal.ail : 0)) * a.s, prof = Utils.clamp(pit * .3, -.45, .45);
        a.asa.rotation.z += (Utils.clamp((((st && st.g) || 1) - 1) * .028, 0, .13) * ar + (jogo ? (Adapta.forma.arco + Matizes.asa + Temporal.asa) * ar : 0) - a.asa.rotation.z) * Math.min(1, 5 * dt); a.asa.rotation.z += (Gestos.asa - (a.gz || 0)); a.gz = Gestos.asa; // a asa verga com a força da curva
        a.aileron.rotation.x += ((rol + prof) * ar - a.aileron.rotation.x) * Math.min(1, 10 * dt); // superfícies só trabalham no ar
        a.flap.rotation.x += ((prof * .6 + (st && st.lento ? .35 : 0) + jt.flap + (jogo ? Nuances.flap + Simula.e.flap * .32 : 0)) * ar - a.flap.rotation.x) * Math.min(1, 6 * dt);
      }
      lemeM.rotation.y += (Utils.clamp(-yaw * .35 + jt.ail * .4 + Nuances.ail * .4 + (jogo ? Temporal.ail * 1.5 : 0), -.42, .42) * Math.max(ar, .0) - lemeM.rotation.y) * Math.min(1, 9 * dt); // leme acompanha a curva, só no ar
      // ω da nave (referencial dela), para os bicos de manobra
      if (dt > 0) { qW.copy(qAnt).invert().multiply(eu.quaternion); const sw = Math.sqrt(Math.max(0, 1 - qW.w * qW.w)); const ang = 2 * Math.acos(Utils.clamp(Math.abs(qW.w), -1, 1)); if (sw > 1e-6) wL.set(qW.x, qW.y, qW.z).multiplyScalar((qW.w < 0 ? -1 : 1) * ang / sw / dt); else wL.set(0, 0, 0); wS.lerp(wL, Math.min(1, 12 * dt)); }
      qAnt.copy(eu.quaternion);
      if (vs > .6 && jogo) for (const b of RCS) {
        b.t -= dt; vR.crossVectors(wS, b.r); const fz = vR.length();
        if (fz > .16 && b.t <= 0) { b.t = .1 + Math.random() * .05; soltaGas(b.r, vR.multiplyScalar(-1 / fz)); }
      }
      for (const u of puffs) if (u.vida > 0) {
        u.vida -= dt; const k = 1 - u.vida / u.dur; u.sp.position.addScaledVector(u.v, dt); u.sp.scale.setScalar(.08 + k * .55); u.sp.material.opacity = u.op * (1 - k) * (1 - k);
        if (u.vida <= 0) u.sp.visible = false;
      }
      for (const mt of matsFogo) mt.uniforms.uT.value = t;
      // casco quente: depois da reentrada o metal fica vermelho-escuro e esfria devagar (~10 s), em vez de apagar com o plasma
      quente = Math.max(Math.min(1, (calor || 0) * 1.6), quente - dt / 10);
      uQn.value = quente;
      // motor "acordando": o empuxo sobe com um pequeno engasgo (~0,35 s) em vez de aparecer cheio de uma vez
      if (emp > empAnt + .45 && empS < .9) tosse = .35; empAnt = emp; tosse = Math.max(0, tosse - dt);
      empS += (emp - empS) * Math.min(1, (emp > empS ? 5 : 9) * dt);
      emp = empS * (tosse > 0 ? .62 + .38 * Math.abs(Math.sin(tosse * 42)) : 1);
      const vz = jogo ? Math.max(vs, Matizes.azul * .9) : vs; // a primeira chama sai azul
      for (let i = 0; i < motores.length; i++) {
        const m = motores[i], jj = 1 + .1 * Math.sin(t * 38 + i * 2) + .05 * Math.sin(t * 71), on = emp > .04, ik = Math.min(1.4, emp * 1.5);
        m.f.visible = on;
        // tubeira vetorial: aponta contra o comando (até ~9°)
        m.carda.rotation.x += (Utils.clamp(-pit * .1 + (jogo ? Adapta.forma.bicoX + Matizes.bx : 0), -.24, .24) - m.carda.rotation.x) * Math.min(1, 8 * dt);
        m.carda.rotation.y += (Utils.clamp(yaw * .1 + (jogo ? Adapta.forma.bicoY + Matizes.by : 0), -.24, .24) - m.carda.rotation.y) * Math.min(1, 8 * dt);
        // no VÁCUO o jato se abre (sem ar em volta para apertá-lo), fica mais curto e azul-violeta, sem fogo laranja
        const lx = 1 + .7 * vs + .55 * mr, lz = (jogo ? Adapta.forma.forca * Nuances.chama : 1) * (1 - .3 * vs) * (1 - .42 * mr) * (1 + Gestos.dif * (i ? -1 : 1)); // na curva, o motor de fora empurra mais
        m.nuc.scale.set(.1 * lx, .1 * lx, (.35 + 1.5 * emp) * jj * lz); m.fora.scale.set(.17 * lx, .17 * lx, (.7 + 2.4 * emp) * jj * lz); m.halo.scale.set(.27 * lx * 1.2, .27 * lx * 1.2, (.9 + 3.2 * emp) * jj * lz);
        for (const [mm, k] of [[m.nuc, 0], [m.fora, 1], [m.halo, 2]]) { mm.material.uniforms.uC1.value.copy(COR_AR[k][0]).lerp(COR_VAC[k][0], vz).lerp(CM[k][0], mr); mm.material.uniforms.uC2.value.copy(COR_AR[k][1]).lerp(COR_VAC[k][1], vz).lerp(CM[k][1], mr); }
        m.brilho.material.color.copy(BR_AR).lerp(BR_VAC, vs).lerp(BR_MAR, st && st.lava ? 0 : mr);
        m.hidro.visible = mr > .02; if (m.hidro.visible) { m.hidro.scale.setScalar(.35 + .65 * mr); m.pas.rotation.z += (i ? -1 : 1) * dt * (5 + 16 * Math.min(1.3, emp)); const lz2 = .55 + .45 * Math.min(1, emp); if (st && st.lava) m.anelH.material.color.setRGB(lz2, .55 * lz2, .15 * lz2); else m.anelH.material.color.setRGB(.25 * lz2, .8 * lz2, lz2); }
        const im = ik * (1 - .5 * mr); m.nuc.material.uniforms.uI.value = 1.7 * im; m.fora.material.uniforms.uI.value = 1.3 * im; m.halo.material.uniforms.uI.value = .5 * im;
        m.nuc.material.uniforms.uDia.value = emp > .8 && mr < .5 ? 1 : 0;
        m.brilho.visible = !Traco.ativo; m.brilho.scale.setScalar(.2 + emp * .55); m.brilho.material.opacity = Math.min(.4, emp * .35); // só o calor do jato, sem bola de luz parada
        brasa = Math.max(ik * .8, brasa - dt / 36); const ib = Math.max(ik, brasa * brasa); m.miolo.material.color.setRGB(Math.min(1, .08 + ib * .9), Math.min(1, .03 + Math.max(ik * .45, ib * .22) /* contínuo: a troca seca fazia o motor piscar entre laranja e creme */), ik * .12); if (mr > 0) { m.miolo.material.color.lerp(CM[2][1], mr); brasa = Math.max(0, brasa - dt * mr); /* a água esfria o metal na hora */ } // desligado, o metal continua em brasa e esfria devagar
        // câmara aquece com o empuxo
      }
      const on2 = (calor || 0) > .03; esteira.visible = on2; bainha.visible = on2 && !(st && st.dentro); // de dentro, quem mostra o plasma é o vidro da cabine
      if (on2) { bainha.material.uniforms.uI.value = Math.min(1.2, calor * 1.5); esteira.material.uniforms.uI.value = calor * 1.3; esteira.scale.set(.62, .62, (1.2 + 3.8 * calor) * (1 + .06 * Math.sin(t * 29))); }
      // navegação: fixas · estroboscópio: dois clarões de 60 ms a cada 1,2 s · farol: um pulso vermelho por segundo
      const ct = t % 1.2, flash = jt.pisca > 0 ? t % .3 < .11 : !jt.dorme && (ct < .06 || (ct > .16 && ct < .22)), bt = t % (jt.dorme ? 2.6 : Gestos.pressa ? .5 : 1), // parada há um tempo: o estroboscópio apaga e o farol pulsa devagar
        bk = bt < .12 ? 1 : Math.max(0, 1 - (bt - .12) * 6);
      const noite = jogo ? 1 + .9 * Adapta.forma.noite : 1, some = jogo && Adapta.forma.apaga > .5; // escondida: a nave apaga as próprias luzes
      const real = Traco.ativo; // Ultra: a lâmpada é um ponto muito claro, o halo sai do bloom (brilho.js) e a luz cai no casco (emissao.js). Sem path tracing, halo desenhado
      for (const l of luzes) {
        l.cor = l.cor || l.m.material.color.clone(); if (some || jogo && Nuances.luzes < 1 && luzes.indexOf(l) >= Nuances.luzes * luzes.length) { l.m.visible = false; if (l.h) l.h.visible = false; continue; } if (l.tipo !== 'strobe') { l.m.visible = true; if (l.h) l.h.visible = true; }
        if (l.tipo === 'strobe') { l.m.visible = flash; l.h.visible = flash; l.h.scale.setScalar(.9 * noite); }
        else if (l.tipo === 'beacon') { l.h.material.opacity = bk; l.h.scale.setScalar((.22 + .3 * bk) * noite); l.m.material.color.setRGB(.35 + .65 * bk, .07 + .12 * bk, .05); l.cor.copy(l.m.material.color); }
        else if (l.h) { l.s0 = l.s0 || l.h.scale.x; l.h.scale.setScalar(l.s0 * Gestos.luz * noite); }
        if (real) l.h.visible = false; if (l.tipo === 'beacon' ? real : l.real !== real) { l.real = real; l.m.material.color.copy(l.cor); if (real) l.m.material.color.multiply(l.cor); l.m.material.color.multiplyScalar(!real ? 1 : l.tipo === 'strobe' ? 60 : l.tipo === 'beacon' ? 1 + 40 * bk * bk : 26); }
      }
      chave.intensity += ((jogo ? Cena.ultra ? .75 * vs : 0 : 2.3) - chave.intensity) * .06; rim.intensity += ((jogo ? .9 : 1.9) - rim.intensity) * .06; // no jogo só o Sol real ilumina; o contraluz ciano segue de leve, e no ultra uma luz fraca no vácuo não deixa a nave sumir contra o preto
      chave.position.set(-9, 11, -7).applyQuaternion(q).add(eu.position); chave.target.position.copy(eu.position);
      rim.position.set(8, 3, 14).applyQuaternion(q).add(eu.position); rim.target.position.copy(eu.position);
      { const r = jogo ? Temporal.raio : 0; if (r > 0) { rim.color.copy(CLARAO); rim.intensity = r * (Cena.ultra ? 1.6 : 2.8); rim.position.copy(Temporal.dir).multiplyScalar(14).addScaledVector(st && st.upP || Temporal.dir, 5).add(eu.position); } else if (raioAnt) { rim.color.copy(CONTRA); rim.intensity = .9; } raioAnt = r > 0; } // o raio ilumina a nave e a pista do lado em que caiu
      if (st && st.corP) { refl.color.copy(st.corP); refl.intensity += ((jogo ? st.kP : 0) - refl.intensity) * .1; refl.position.copy(eu.position).addScaledVector(st.upP, -10); refl.target.position.copy(eu.position); } else refl.intensity = 0;
      if (junta) junta.passo();
    },
    junta, grupo: g, gas: soltaGas, pintadas, sujar(k, c) { uSuj.value = k; uSujC.value.copy(c); }, CORES, ACABAMENTOS, pintar, acabar, get cor() { return corAtual; }, get acab() { return acabAtual; }, armar(on) { armaOn = on; },
    estudio(on) { if (!Cena.cru) for (const m of pintadas) m.envMap = on ? Reflexo.PRONTOS.oficina : Reflexo.atual; // no espaço quase não há o que refletir: a oficina empresta as lâmpadas dela para o metal aparecer
      chave.intensity = on ? Cena.cru ? .45 : .3 : 0; }, // luz de apoio para escolher a cor mesmo sem Sol
    boca(k, out) { const b = canhoes[k].boca; b.updateWorldMatrix(true, false); return out.setFromMatrixPosition(b.matrixWorld); }, // de onde sai o laser
    // luzes que a nave emite neste quadro: por(A, B, cor, força) — usado pela Emissão (ultra)
    emissores(por) {
      if (!g.visible) return; const tr = .9 + .1 * Math.sin(tAnt * 41) * Math.sin(tAnt * 17); // o fogo tremula, e a luz dele também
      if (empS > .04) for (const m of motores) por(v.set(0, 0, .2).applyMatrix4(m.carda.matrixWorld), vR.set(0, 0, .3 + m.fora.scale.z * .55).applyMatrix4(m.carda.matrixWorld), corE.copy(LUZ_AR).lerp(LUZ_VAC, vac), 75 * Math.min(1.6, empS) * tr);
      if (bainha.visible) por(v.setFromMatrixPosition(bainha.matrixWorld), v, corE.setRGB(1, .45, .16), 50 * Math.min(1, bainha.material.uniforms.uI.value));
      for (const l of luzes) { if (!l.m.visible) continue; const k = l.tipo === 'strobe' ? .5 : l.tipo === 'beacon' ? .6 * l.h.material.opacity : .35; por(v.set(0, .35, 0).applyMatrix4(l.m.matrixWorld), v, l.cor || l.m.material.color, k, true, true); } // colada na lente e fraca: o claro na asa nasce na própria lâmpada (mais alta, parecia vir de outro ponto; forte, a nave inteira piscava)
    },
    ocultar() { g.visible = false; chave.intensity = 0; rim.intensity = 0; refl.intensity = 0; },
  };
})();
