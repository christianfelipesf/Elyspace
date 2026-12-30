'use strict';
/* ============================================================
   MÓDULO: Paisagem — florestas, rochas e CIDADES na Terra, só perto da nave
   · posições fixas no planeta (grade de "faces de cubo" com sorteio por célula): voltar ao mesmo lugar mostra o mesmo lugar;
   · tudo segue o chão desenhado: a árvore pega a cor do bioma do chão embaixo dela (floresta tropical, temperada, taiga,
     savana) e não nasce onde o chão é praia, rio, lago, encosta de pedra, neve ou cidade;
   · cidades (o mesmo campo que pinta o chão de cinza) ganham prédios com janelas que acendem à noite;
   · 4 malhas instanciadas (4 chamadas de desenho) com a MESMA luz e a MESMA bruma do chão (não "descolam" do terreno).
   ============================================================ */
const Paisagem = (() => {
  const { scene } = Cena, lite = Cena.lite;
  const U = Cena.ultra; // ultra: árvores, rochas e prédios até mais longe (menos coisas "surgindo" no horizonte)
  const QT = Cena.op.paisagem; // quantidade: 0 poucos · 1 médio · 2 muitos (gráficos avançados)
  const RAIO = QT < 1 ? 1060 : QT > 1 ? 2300 : 1500, CEL = QT < 1 ? 44 : QT > 1 ? 23 : 34, FAZ = (CEL / 520) ** 2 /* uma fazenda a cada ~500 u */, MAXI = QT < 1 ? 1400 : QT > 1 ? 15000 : 3800, DET = 750, PASSO = RAIO * (U ? .12 : .13) /* quanto a nave anda até refazer o lote */, FOLGA = PASSO * 1.25, MAXR = QT < 1 ? 260 : QT > 1 ? 1500 : 700, MAXB = QT < 1 ? 2600 : QT > 1 ? 13000 : 6000, MAXC = QT < 1 ? 2200 : QT > 1 ? 10000 : 5000;
  const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);

  // geometria low-poly com "parte" por vértice (0 tronco, 1 copa) — tudo numa malha só por tipo
  function junta(partes) {
    const pos = [], nor = [], pt = [], uvs = [];
    for (const [geo, k] of partes) {
      const g = geo.index ? geo.toNonIndexed() : geo; if (k !== 3 && !geo.redonda) g.computeVertexNormals();
      pos.push(...g.attributes.position.array); nor.push(...g.attributes.normal.array);
      for (let i = 0; i < g.attributes.position.count; i++) { pt.push(k); if (U) uvs.push(k === 3 ? g.attributes.uv.getX(i) : 0, k === 3 ? g.attributes.uv.getY(i) : 0); }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
    g.setAttribute('aParte', new THREE.Float32BufferAttribute(pt, 1)); if (U) g.setAttribute('aUv', new THREE.Float32BufferAttribute(uvs, 2));
    return g;
  }
  const tronco = (r, h) => { const g = new THREE.CylinderGeometry(r * .7, r, h, 5); g.translate(0, h / 2, 0); return g; };
  const cone = (r, h, y) => { const g = new THREE.ConeGeometry(r, h, 7); g.translate(0, y + h / 2, 0); return g; };
  const bola = (r, y, sx = 1, sy = 1) => { const g = new THREE.IcosahedronGeometry(r, 0); g.scale(sx, sy, sx); g.translate(0, y, 0); return g; };
  const gPinho = !U ? junta([[tronco(.35, 3), 0], [cone(2.6, 5.5, 2), 1], [cone(2, 4.5, 5), 1], [cone(1.3, 3.6, 8), 1]])
    : junta([[tronco(.32, 3), 0], ...[[2.9, 2.6, 1.7], [2.5, 2.5, 3.3], [2.05, 2.4, 4.9], [1.55, 2.3, 6.5], [1.05, 2.2, 8.1], [.55, 1.9, 9.8]].map(([r, h, y], i) => { const g = new THREE.ConeGeometry(r, h, 10, 1, true), p = g.attributes.position; for (let k = 0; k < p.count; k++) if (p.getY(k) < 0) { const f = k % 2 ? 1.1 : .74; p.setXYZ(k, p.getX(k) * f, p.getY(k) - (k % 2 ? .35 : 0), p.getZ(k) * f); } g.rotateY(i * 1.1); g.translate(0, y + h / 2, 0); return [g, 1]; })]); // ultra: galhos em pontas
  const irreg = (g, f) => { const p = g.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), k = 1 + f * (Math.sin(x * 2.3 + y * 1.7) * Math.cos(z * 2.9 - y * 1.1) + .5 * Math.sin(x * 5.1 + z * 4.3)); p.setXYZ(i, x * k, y, z * k); } return g; };
  // ramos de folhas (parte 3): cartões recortados em volta de cada bola da copa, com a normal da bola (luz macia)
  const BOLAS = [[2.5, 0, 6.3, 0], [1.9, 1.9, 5.5, .6], [1.8, -1.5, 5.7, 1.2], [1.7, .1, 8.1, -.5]];
  const ramos = () => { const p = [], n = [], uv = [], d = V(), a = V(), b = V(), c = V(); let s = 5; const rd = () => (s = s * 16807 % 2147483647) / 2147483647;
    for (const [r, x, y, z] of BOLAS) { const q = Math.round(r * r * 6.5); for (let i = 0; i < q; i++) { const h = 1 - 2 * (i + .5) / q, w = Math.sqrt(1 - h * h), t = i * 2.39996; d.set(Math.cos(t) * w, h, Math.sin(t) * w);
      c.set(rd() - .5, rd() - .5, rd() - .5).multiplyScalar(1.5).add(d).normalize(); a.set(rd() - .5, rd() - .5, rd() - .5).cross(c).normalize(); b.crossVectors(c, a); const l = .95 + rd() * .45, k = r * (.86 + rd() * .2), u0 = rd() < .5 ? 0 : .5, v0 = rd() < .5 ? 0 : .5;
      for (const [e, f] of [[-1, -1], [1, -1], [1, 1], [-1, -1], [1, 1], [-1, 1]]) { p.push(x + d.x * k + (a.x * e + b.x * f) * l, y + d.y * k * .85 + (a.y * e + b.y * f) * l, z + d.z * k + (a.z * e + b.z * f) * l); n.push(d.x, d.y, d.z); uv.push(u0 + (e + 1) * .25, v0 + (f + 1) * .25); } } }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); return g; };
  const texFol = !U ? null : (() => { const c = document.createElement('canvas'), T = 512; c.width = c.height = T; const g = c.getContext('2d'); let s = 11; const rd = () => (s = s * 16807 % 2147483647) / 2147483647;
    g.fillStyle = 'rgba(110,110,110,.004)'; g.fillRect(0, 0, T, T);
    for (let q = 0; q < 4; q++) { g.save(); g.beginPath(); g.rect(q % 2 * 256, (q >> 1) * 256, 256, 256); g.clip(); g.translate(q % 2 * 256 + 128, (q >> 1) * 256 + 128); // 4 desenhos de ramo
      for (let i = 0; i < 120; i++) { const a = rd() * 6.283, r = Math.sqrt(rd()) * 98, k = 13 + rd() * 9, v = 95 + (i / 120) * 75 + rd() * 40 | 0; g.save(); g.translate(Math.cos(a) * r, Math.sin(a) * r); g.rotate(a + (rd() - .5) * 2.4);
        g.fillStyle = `rgb(${v},${v},${v})`; g.beginPath(); g.moveTo(-k, 0); g.quadraticCurveTo(-k * .1, -k * .62, k, 0); g.quadraticCurveTo(-k * .1, k * .62, -k, 0); g.fill(); g.strokeStyle = `rgb(${v * .72 | 0},${v * .72 | 0},${v * .72 | 0})`; g.lineWidth = 1.2; g.beginPath(); g.moveTo(-k, 0); g.lineTo(k * .9, 0); g.stroke(); g.restore(); }
      g.restore(); }
    const t = new THREE.CanvasTexture(c); t.anisotropy = 4; return t; })();
  const gCopa = !U ? null : junta([[ramos(), 3], [tronco(.42, 4.6), 0], ...BOLAS.map(([r, x, y, z]) => { const g = new THREE.IcosahedronGeometry(r * .84, 1); g.scale(1, .85, 1); irreg(g, .13); g.translate(x, y, z); return [g, 1]; })]);
  const gCopa0 = U ? gCopa : junta([[tronco(.45, 4.2), 0], [bola(3.1, 6.2, 1, .85), 1], [bola(2, 7.8, 1, .8), 1]]);
  const gPedra = (() => { const g = new THREE.DodecahedronGeometry(1.6, 0); const p = g.attributes.position;
    for (let i = 0; i < p.count; i++) p.setXYZ(i, p.getX(i) * (1 + .25 * Math.sin(i * 1.7)), p.getY(i) * .62, p.getZ(i) * (1 + .2 * Math.cos(i * 2.3)));
    g.translate(0, .45, 0); return junta([[g, U ? 2 : 1]]); })(); // parte 2: pedra (não balança, foto de rocha)
  // prédio: caixa unitária com a base no chão (enterrada um pouco para não flutuar em terreno inclinado)
  const gPredio = (() => { const g = new THREE.BoxGeometry(1, 1, 1); g.translate(0, .5, 0); if (!U) return junta([[g, 1]]);
    // Ultra: mureta no alto. O shader troca y por medida em u: 2 = topo da mureta · 3 = topo, lado de dentro · 4 = laje, lado de dentro
    const p = [], n = [], quad = (a, b, c, d, m) => { for (const v of [a, b, c, a, c, d]) { p.push(...v); n.push(...m); } }, C = [[-.5, .5], [.5, .5], [.5, -.5], [-.5, -.5]], M = [[0, 0, 1], [1, 0, 0], [0, 0, -1], [-1, 0, 0]];
    for (let k = 0; k < 4; k++) { const [a, b] = C[k], [c, d] = C[(k + 1) % 4], m = M[k]; quad([a, 0, b], [c, 0, d], [c, 2, d], [a, 2, b], m); quad([a, 2, b], [c, 2, d], [c, 3, d], [a, 3, b], [0, 1, 0]); quad([c, 4, d], [a, 4, b], [a, 3, b], [c, 3, d], m.map(v => -v)); }
    quad([-.5, 4, .5], [.5, 4, .5], [.5, 4, -.5], [-.5, 4, -.5], [0, 1, 0]);
    const G = new THREE.BufferGeometry(); G.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); G.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3)); G.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(p.length / 3 * 2), 2)); G.computeBoundingSphere(); return junta([[G, 1.02]]); })();
  // casa: paredes e telhado de duas águas
  const gCasa = (() => { const g = new THREE.BoxGeometry(1, .66, 1); g.translate(0, .33, 0); const t = new THREE.BufferGeometry(), a = [-.54, .64, -.56], b = [.54, .64, -.56], c = [.54, .64, .56], d = [-.54, .64, .56], e = [0, 1, -.56], f = [0, 1, .56], T = [d, f, e, d, e, a, b, e, f, b, f, c, a, e, b, c, f, d]; t.setAttribute('position', new THREE.Float32BufferAttribute(T.flat(), 3)); t.computeVertexNormals(); t.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(36), 2)); return junta([[g, 1], [t, 2]]); })();

  // construções próprias de cada porte (partes: 1 parede com janelas · 2 telha · 4 cor da peça · 5 caiado · 6 escuro · 7 pás do moinho, que giram)
  const cx_ = (x, y, z, a, b, c, ry) => { const g = new THREE.BoxGeometry(a, b, c); if (ry) g.rotateY(ry); g.translate(x, y + b / 2, z); return g; }, cil = (r1, r0, h, x, y, z, n = 8) => { const g = new THREE.CylinderGeometry(r1, r0, h, n); g.translate(x, y + h / 2, z); return g; };
  const agudo = (x, y, z, a, h) => { const g = new THREE.ConeGeometry(a * .74, h, 4); g.rotateY(Math.PI / 4); g.translate(x, y + h / 2, z); return g; };
  const duasAguas = (a, y, h, z0, z1) => { const g = new THREE.CylinderGeometry(1, 1, 1, 3); g.rotateX(Math.PI / 2); g.rotateZ(Math.PI); g.computeBoundingBox(); const b = g.boundingBox; g.translate(0, -b.min.y, 0); g.scale(a / (b.max.x - b.min.x), h / (b.max.y - b.min.y), z1 - z0); g.translate(0, y, (z0 + z1) / 2); return g; };
  const gIgreja = () => junta([[cx_(0, -1, 1, 7.5, 7.5, 13), 1], [duasAguas(8.6, 6.4, 3.6, -5.8, 8), 2], [cx_(0, -1, -7, 4, 13.6, 4), 1], [agudo(0, 12.6, -7, 4.6, 4.4), 2], [cx_(0, 17, -7, .22, 1.8, .22), 6], [cx_(0, 17.9, -7, 1.1, .22, .22), 6]]);
  // igreja das cidades frias: torres com cúpulas em forma de cebola (parte 4: a cor da cúpula vem da peça)
  const cebola = (r, x, y, z) => { const g = new THREE.LatheGeometry([[.5, 0], [.62, .1], [.98, .55], [1, .85], [.82, 1.25], [.45, 1.65], [.14, 2.05], [.05, 2.6], [0, 2.62]].map(([a, b]) => new THREE.Vector2(a * r, b * r)), 12); g.redonda = true; g.translate(x, y, z); return g; };
  const gCebolas = () => junta([[cx_(0, -1, 0, 13, 11, 13), 5], [cx_(0, 9.6, 0, 14, .8, 14), 2], [cil(2.5, 2.7, 9, 0, 9, 0, 10), 5], [cebola(3.3, 0, 18, 0), 4], ...[[-1, -1, 13], [1, -1, 15], [1, 1, 13], [-1, 1, 15]].flatMap(([a, b, h]) => [[cil(1.4, 1.5, h - 8, a * 4.6, 9, b * 4.6, 8), 5], [cebola(1.9, a * 4.6, h + 1, b * 4.6), 4]]), [cx_(0, -1, 8.5, 5, 7, 5), 1], [agudo(0, 6, 8.5, 5.6, 3), 2], ...[-3.4, 0, 3.4].flatMap(x => [[cx_(x, 2.6, 6.56, 1.1, 4, .1), 6], [cx_(x, 2.6, -6.56, 1.1, 4, .1), 6]])]);
  const gMoinho = () => junta([[cil(2.1, 3.3, 11.5, 0, -1, 0), 5], [cil(.2, 2.7, 2.8, 0, 10.4, 0), 2], [cx_(0, -.5, -3, 1.4, 2.9, .6), 6], ...[0, 1, 2, 3].map(k => { const g = new THREE.BoxGeometry(1.5, 5.6, .12); g.translate(.5, 3.5, 0); g.rotateZ(k * Math.PI / 2); g.translate(0, 9.6, -2.9); return [g, 7]; })]);
  const gCaixaA = () => junta([...[[-2, -2], [2, -2], [-2, 2], [2, 2]].map(([x, z]) => [cil(.22, .28, 13.5, x, -1, z, 4), 6]), [cil(3.3, 3.3, 4.6, 0, 12, 0, 10), 4], [cil(.3, 3.6, 1.7, 0, 16.6, 0, 10), 6]]);
  const gGalpao = () => { const p = [[cx_(0, 0, 0, 1, .8, 1), 4]]; for (let k = 0; k < 4; k++) { const g = new THREE.CylinderGeometry(.16, .16, 1.02, 6, 1, false); g.rotateX(Math.PI / 2); g.scale(.8, .9, 1); g.translate(-.375 + k * .25, .79, 0); p.push([g, 4]); } return junta(p); }; // galpão de telhado em ondas
  // trecho de ponte (comprimento 1 em z, topo do asfalto em y = 0) e torre com cabos (o vão inteiro em z)
  const gPonte = () => junta([[cx_(0, -1.7, 0, 24, 1.7, 1), 6], [cx_(-11.7, 0, 0, .7, 1.3, 1), 5], [cx_(11.7, 0, 0, .7, 1.3, 1), 5], [cx_(0, 0, 0, .45, .06, .5), 4], [cx_(-7.2, 0, 0, .3, .05, 1), 5], [cx_(7.2, 0, 0, .3, .05, 1), 5], [cx_(-7, -26, 0, 2.4, 24.4, .1), 5], [cx_(7, -26, 0, 2.4, 24.4, .1), 5]]);
  const gPonteD = () => { const p = [[cx_(0, -1.7, 0, 43, 1.7, 1), 6], [cx_(0, 0, 0, 1.1, 1.2, 1), 5]]; for (const s of [-1, 1]) p.push([cx_(s * 21.2, 0, 0, .7, 1.3, 1), 5], [cx_(s * 10.5, 0, 0, .35, .06, .45), 5], [cx_(s * 17.2, 0, 0, .35, .05, 1), 5], [cx_(s * 3.7, 0, 0, .35, .05, 1), 4], [cx_(s * 13, -26, 0, 2.6, 24.4, .1), 5]); return junta(p); }; // pista dupla
  const gTorreP = () => { const p = []; for (const s of [-1, 1]) { p.push([cx_(s * 12.8, -26, 0, 2, 74, .016), 5]); for (const d of [-1, 1]) for (let k = 1; k < 7; k++) { const z = d * k * .075, h = 45 - (6 - k) * 3.2, g = new THREE.CylinderGeometry(.42, .42, 1, 4); g.applyMatrix4(new THREE.Matrix4().makeBasis(new THREE.Vector3(1, 0, 0), new THREE.Vector3(0, h, -z), new THREE.Vector3(0, 0, .006)).setPosition(s * 12.6, h / 2, z / 2)); p.push([g, 5]); } } p.push([cx_(0, 40, 0, 25, 2, .012), 5]); return junta(p); };
  // ponte da ferrovia (treliça), barragem de comportas, torre de energia, fios (vão 1 em z), vagão, barco e grupo de copas
  const gPonteF = () => { const p = [[cx_(0, -1, 0, 7.6, 1, 1), 6], [cx_(-1.1, 0, 0, .2, .14, 1), 5], [cx_(1.1, 0, 0, .2, .14, 1), 5], [cx_(0, -26, 0, 3, 25, .08), 5]]; for (const s of [-1, 1]) { p.push([cx_(s * 3.7, 6.4, 0, .5, .5, 1), 4]); for (const d of [-1, 1]) { const g = new THREE.BoxGeometry(.4, 1, .012); g.applyMatrix4(new THREE.Matrix4().makeBasis(new THREE.Vector3(1, 0, 0), new THREE.Vector3(0, 6.6, d * .5), new THREE.Vector3(0, 0, 1)).setPosition(s * 3.7, 3.3, d * .25)); p.push([g, 4]); } } return junta(p); };
  const gBarragem = () => junta([[cx_(0, -26, 0, 10, 26.4, .16), 5], [cx_(0, -26, 0, 3, 24.8, 1), 5], [cx_(-3, .2, 0, 5, .8, 1), 5], [cx_(3.4, .2, 0, 1.6, 5.5, .13), 5], [cx_(3.4, 5.6, 0, 2.4, .8, 1), 4]]);
  // RODOVIA: placa de beira, pórtico, radar, boca de túnel, canteiro de obra com máquinas, posto, pedágio, adutora, subestação, hidrelétrica e prédio em obra (4 leva a cor da peça). x: atravessado na pista · z: ao longo
  const inc = (x, y, z, a, b, c, rx) => { const g = new THREE.BoxGeometry(a, b, c); g.rotateX(rx); g.translate(x, y, z); return g; }, deit = (r, l, x, y, z, n = 10) => { const g = new THREE.CylinderGeometry(r, r, l, n); g.rotateZ(Math.PI / 2); g.translate(x, y, z); return g; };
  const gPlaca = () => junta([[cx_(-1.7, -1, 0, .2, 4.4, .2), 6], [cx_(1.7, -1, 0, .2, 4.4, .2), 6], [cx_(0, 2.6, 0, 5.4, 3, .16), 5], [cx_(0, 2.75, 0, 5.1, 2.7, .24), 4], [cx_(-.7, 4.5, 0, 2.8, .3, .3), 5], [cx_(-1, 3.8, 0, 2.2, .3, .3), 5], [cx_(-.5, 3.1, 0, 3.2, .3, .3), 5], [cx_(1.9, 3.4, 0, .3, 1.5, .3), 5]]);
  const gPortico = () => { const p = [[cx_(0, 9, 0, 29, .35, .35), 5], [cx_(0, 10.3, 0, 29, .35, .35), 5]]; for (const s of [-1, 1]) { p.push([cx_(s * 14.4, -2, 0, .7, 12.6, .7), 5]); for (const x of [4.2, 10.2]) p.push([cx_(s * x, 7.6, s * .5, 5.4, 4.2, .2), 5], [cx_(s * x, 7.8, s * .5, 5, 3.8, .3), 4], [cx_(s * x, 10.3, s * .5, 3.4, .45, .36), 5], [cx_(s * x, 9.4, s * .5, 2.6, .45, .36), 5], [cx_(s * x, 8.1, s * .5, .4, 1, .36), 5]); } return junta(p); };
  const gRadar = () => junta([[cx_(0, -1, 0, .35, 7.6, .35), 5], [cx_(-1.4, 6.3, 0, 3, .22, .22), 5], [cx_(-2.7, 5.7, 0, 1, .9, 1.5), 4], [cx_(-2.7, 5.9, .8, .5, .5, .2), 6], [cx_(0, .2, 0, 1, 1.9, .8), 4], [cx_(0, .8, 0, 1.06, .35, .86), 6], [(() => { const g = new THREE.CylinderGeometry(1, 1, .14, 14); g.rotateX(Math.PI / 2); g.translate(0, 3.8, .3); return g; })(), 2], [(() => { const g = new THREE.CylinderGeometry(.74, .74, .2, 14); g.rotateX(Math.PI / 2); g.translate(0, 3.8, .3); return g; })(), 5]]);
  const gPortal = () => junta([[cx_(-14.5, -8, 0, 5, 23, 100), 5], [cx_(14.5, -8, 0, 5, 23, 100), 5], [cx_(0, 11, 0, 34, 6, 100), 5], [cx_(0, 11.6, 0, 35, .9, 101), 6], [cx_(0, -2, 0, 25, 14, 92), 6]]);
  const gEscav = (x, z) => [[cx_(x - 1.6, 0, z, 1, 1.5, 6), 6], [cx_(x + 1.6, 0, z, 1, 1.5, 6), 6], [cx_(x, 1.5, z - .5, 4, 2.4, 5), 4], [cx_(x - 1, 3.9, z + .6, 1.8, 1.8, 2.2), 6], [inc(x + .8, 5.6, z + 4.2, .8, .9, 7.4, -.75), 4], [inc(x + .8, 5.2, z + 8.2, .7, .7, 6.2, 1.05), 4], [cx_(x + .8, .9, z + 9.6, 1.8, 1.7, 1.6), 6]];
  const gCacamba = (x, z) => [[cx_(x, .7, z, 3.2, .8, 9.4), 6], [cx_(x, 1, z + 3.8, 3.2, 3, 2.4), 4], [cx_(x, 2.6, z + 5.02, 2.7, 1.1, .1), 6], [inc(x, 3.1, z - 1.2, 3.6, 2.3, 6.4, .12), 4], ...[-3, -1.4, 3.4].map(k => [deit(.8, 3.7, x, .8, z + k), 6])];
  const gCanteiro = () => { const p = [...gEscav(-9, -14), ...gEscav(12, 16), ...gCacamba(0, -20), ...gCacamba(12, -8)]; const m = (x, z, r, h) => { const g = new THREE.ConeGeometry(r, h, 9); g.translate(x, h / 2 - .5, z); p.push([g, 2]); }; m(-10, 4, 7, 5); m(-3, 11, 5, 3.4); m(-13, 14, 4.4, 3);
    p.push([deit(1.5, 4, 2, 1.5, 2, 14), 6], [cx_(2, 1.6, 4.6, 3, 2, 4), 4], [cx_(2, 3.6, 5, 2.8, 1.7, 2.2), 5], [cx_(-13, 0, 26, 6, 3.6, 13), 5], [cx_(-13, 3.6, 26, 6.4, .3, 13.4), 6]); // rolo compressor e escritório
    for (let k = 0; k < 9; k++) p.push([cx_(-19, 0, -30 + k * 7.5, .5, 1.2, 4.6), k & 1 ? 5 : 2]); // barreiras
    p.push([cx_(8, 0, 30, 4, 1.8, 11), 4], [inc(8, 13, 34, 1.1, 1.1, 27, -1.05), 4], [cx_(8, 12, 40.6, .12, 13, .12), 6]); return junta(p); }; // guindaste sobre rodas
  const gPosto = () => { const p = [[cx_(0, 6, 0, 24, 1.3, 15), 5], [cx_(0, 6.3, 0, 24.4, .7, 15.4), 4], [cx_(17, -1, 0, 9, 5.6, 17), 1], [cx_(17, 4.6, 0, 9.6, .5, 17.6), 6], [cx_(0, -1, 0, 46, 1.15, 40), 6], [cx_(-19, 0, 15, .7, 13, .7), 5], [cx_(-19, 9, 15, 4, 5, .8), 4]]; for (const s of [-1, 1]) for (const z of [-4, 4]) p.push([cx_(s * 6, 0, z, .7, 6, .7), 5], [cx_(s * 6, 0, z + 2, 1.2, 2.2, .9), 4]); return junta(p); };
  const gPedagio = () => { const p = [[cx_(0, 6.4, 0, 50, 1.4, 13), 5], [cx_(0, 6.7, 0, 50.4, .8, 13.4), 4]]; for (let k = -3; k < 4; k++) p.push([cx_(k * 7, -.5, 0, 1.6, 3.8, 4.4), 5], [cx_(k * 7, .9, 0, 1.7, 1.2, 3.2), 6], [cx_(k * 7, 0, 3.6, .5, 6.4, .5), 5], [cx_(k * 7 + 2.6, 1.2, 3.2, 4, .2, .2), k & 1 ? 2 : 5]); p.push([cx_(34, -1, 0, 10, 6, 20), 1], [cx_(34, 5, 0, 10.6, .5, 20.6), 6]); return junta(p); };
  const gCano = () => { const g = new THREE.CylinderGeometry(1.5, 1.5, 1.004, 10); g.rotateX(Math.PI / 2); return junta([[g, 4], ...[-.5, .5].map(z => { const a = new THREE.CylinderGeometry(1.8, 1.8, .02, 10); a.rotateX(Math.PI / 2); a.translate(0, 0, z); return [a, 6]; })]); };
  const gSubest = () => { const p = [[cx_(0, -1, 0, 44, 1.2, 56), 5]]; for (const z of [-20, 0, 20]) { p.push([cx_(-15, 0, z, .7, 15, .7), 4], [cx_(15, 0, z, .7, 15, .7), 4], [cx_(0, 14, z, 31, .7, .7), 4]); for (const x of [-8, 0, 8]) p.push([cil(.3, .45, 3, x, 11, z, 6), 2], [cx_(x, 13.4, z + 10, .12, .12, 20), 6]); } for (const x of [-9, 6]) for (const z of [-10, 10]) { p.push([cx_(x, 0, z, 6, 5, 8), 4], [cx_(x - 3.4, .6, z, .8, 3.6, 7), 6]); for (const k of [-2, 0, 2]) p.push([cil(.25, .4, 2.2, x, 5, z + k, 6), 2]); } p.push([cx_(17, 0, 22, 7, 4, 10), 1]); for (const s of [-1, 1]) p.push([cx_(s * 22, 0, 0, .2, 2.4, 56), 6], [cx_(0, 0, s * 28, 44, 2.4, .2), 6]); return junta(p); };
  // hidrelétrica: o vão inteiro em z (de margem a margem), jusante em +x. Paredão, vertedouro com água, comportas, tubos e casa de força
  const gUsina = () => { const p = [], par = (z0, z1, x0, y0, x1, y1, e, k) => { const g = new THREE.BoxGeometry(Math.hypot(x1 - x0, y1 - y0), e, z1 - z0); g.rotateZ(Math.atan2(y1 - y0, x1 - x0)); g.translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2); p.push([g, k]); };
    p.push([cx_(0, -30, 0, 11, 46, 1.1), 4], [cx_(-4.8, 16, 0, .5, 1.3, 1.1), 5], [cx_(4.8, 16, 0, .5, 1.3, 1.1), 5], [cx_(0, 16, 0, 8.6, .12, 1.1), 6]); par(-.46, .46, 3, 15, 25, -7, 5, 4); // corpo
    for (let k = 0; k < 5; k++) { const z = -.4 + k * .095; par(z, z + .07, 6.4, 15.3, 28, -5.6, 5.6, 5); p.push([cx_(5.6, 9, z + .035, 1.4, 6, .07), 2], [cx_(3, 16, z - .012, 9, 7, .014), 4], [cx_(32, -4, z + .035, 14, 4.4, .085), 5]); } p.push([cx_(2, 22.6, -.21, 5, 1.2, .5), 2]);
    for (let k = 0; k < 4; k++) { const z = .14 + k * .085; par(z, z + .03, 8, 13, 27, -1, 7, 6); } p.push([cx_(33, -14, .27, 16, 24, .36), 1], [cx_(33, 10, .27, 17, .8, .37), 6]); return junta(p); };
  const gObraP = () => { const p = []; for (let k = 0; k < 9; k++) { p.push([cx_(0, k * 5, 0, 24, .6, 20), 5]); if (k < 8) for (const x of [-10.5, 0, 10.5]) for (const z of [-8.5, 8.5]) p.push([cx_(x, k * 5, z, 1, 5.2, 1), 5]); if (k < 4) p.push([cx_(0, k * 5, 0, 23, 5, 19), 2]); } for (const x of [-10, -3, 4, 10]) p.push([cx_(x, 40, 8.5, .2, 2.4, .2), 6]);
    for (let k = 0; k < 16; k++) for (const [a, b] of [[-1, -1], [1, 1], [-1, 1], [1, -1]]) p.push([inc(17 + a, k * 4.4 + 2, b, .3, 4.5, .3, k & 1 ? .3 : -.3), 4]); p.push([cx_(17, 70, 0, 2.4, 3, 2.6), 5], [cx_(3, 73, 0, 52, 1, 1.4), 4], [cx_(3, 75, 0, 40, .4, .4), 4], [cx_(17, 73, 0, .8, 6, .8), 4], [cx_(27, 70.6, 0, 5, 3, 2.4), 6], [cx_(-14, 52, 0, .16, 21, .16), 6], [cx_(-14, 50, 0, 4, 2, 1.2), 2]); return junta(p); }; // guindaste de torre
  const barraE = (a, b, e, n = 3) => { const y = b.clone().sub(a), l = y.length(), g = new THREE.CylinderGeometry(e, e, l, n); g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), y.normalize())); g.translate((a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2); return g; };
  const gPosteE = () => { const p = [], v = (x, y, z) => new THREE.Vector3(x, y, z); for (const a of [-1, 1]) for (const b of [-1, 1]) p.push([barraE(v(a * 4.4, -2, b * 4.4), v(a * 1, 34, b * 1), .3), 4], [barraE(v(a * 1, 34, b * 1), v(0, 58, 0), .24), 4]); for (const [y, r] of [[8, 3.5], [18, 2.55], [27, 1.7]]) for (const s of [-1, 1]) p.push([barraE(v(-r, y, s * r), v(r * .75, y + 9, s * r * .75), .16), 4], [barraE(v(s * r, y, -r), v(s * r * .75, y + 9, r * .75), .16), 4]); for (const [y, l] of [[36, 11], [44, 9], [52, 7]]) p.push([cx_(0, y, 0, l * 2, .7, .7), 4]); { const g = new THREE.IcosahedronGeometry(.6, 0); g.translate(0, 59.2, 0); p.push([g, 4.25]); } /* 4.25: lâmpada vermelha que pisca à noite */ return junta(p); };
  const gFios = () => { const p = [], v = (x, y, z) => new THREE.Vector3(x, y, z), Z = [-.5, -.25, 0, .25, .5]; for (const [y, l] of [[36, 10.6], [44, 8.6], [52, 6.6]]) for (const s of [-1, 1]) for (let i = 0; i < 4; i++) { const h = t => y - 1.2 - 9 * (1 - 4 * t * t), q = new THREE.BufferGeometry(), a = v(s * l, h(Z[i]), Z[i]), b = v(s * l, h(Z[i + 1]), Z[i + 1]), e = .2; q.setAttribute('position', new THREE.Float32BufferAttribute([a.x - e, a.y, a.z, b.x - e, b.y, b.z, b.x + e, b.y, b.z, a.x - e, a.y, a.z, b.x + e, b.y, b.z, a.x + e, a.y, a.z, a.x, a.y - e, a.z, b.x, b.y + e, b.z, b.x, b.y - e, b.z, a.x, a.y - e, a.z, a.x, a.y + e, a.z, b.x, b.y + e, b.z], 3)); q.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(24), 2)); q.computeVertexNormals(); p.push([q, 4]); } return junta(p); };
  const gVagao = () => junta([[cx_(0, 1.1, 0, 4.4, 4.6, .92), 4], [cx_(0, .1, 0, 3, 1, .8), 6], [cx_(0, 5.6, 0, 1, .25, .86), 6]]);
  const gBarco = () => { const g = new THREE.CylinderGeometry(3.4, 2.4, 2.4, 8); g.scale(1, 1, 3.4); g.translate(0, .6, 0); return junta([[g, 4], [cx_(0, 1.7, -3, 3.6, 3.2, 5), 5], [cx_(0, 4.9, -3, 4.2, .4, 5.8), 6], [cx_(0, 1.8, 4.5, .35, 5, .35), 6]]); };
  const gMataG = () => { const p = []; let s = 91; const rd = () => (s = s * 16807 % 2147483647) / 2147483647, n = QT < 1 ? 7 : 12, L = QT < 1 ? 5 : 6; for (let i = 0; i < n; i++) { // cada copa: base fina, barriga, ombro e topo torto. A normal sai do meio da copa (redonda com poucos triângulos) e a fração da parte dá o tom de cada árvore
    const a = i * 2.39996, d = 20 * Math.sqrt((i + .3) / n), r = (QT < 1 ? 7.6 : 5.6) + rd() * 2.4, h = 7.5 + rd() * 5.5, x = Math.cos(a) * d, z = Math.sin(a) * d, tx = x + (rd() - .5) * r * .5, tz = z + (rd() - .5) * r * .5, P = [], Nn = [], irr = Array.from({ length: L }, () => .8 + rd() * .38), g = new THREE.BufferGeometry();
    const c = (q, R, y, g0) => { const w = (q + g0) * 6.28319 / L + i, m = irr[q % L] * R; return [x + Math.cos(w) * m, y, z + Math.sin(w) * m]; }, F = [[r * .62, -2, 0], [r, h * .4, 0], [r * .7, h * .8, .5]], tri = (...v) => { const [m, o, t] = v, A = o.map((e, k) => e - m[k]), B = t.map((e, k) => e - m[k]), f = [A[1] * B[2] - A[2] * B[1], A[2] * B[0] - A[0] * B[2], A[0] * B[1] - A[1] * B[0]], lf = Math.hypot(...f) || 1; for (const q of v) { P.push(...q); const e = [q[0] - x, (q[1] - h * .36) * 1.15, q[2] - z], l = Math.hypot(...e); for (let k = 0; k < 3; k++) Nn.push(e[k] / l * .5 + f[k] / lf * .6); } };
    for (let q = 0; q < L; q++) { for (let k = 0; k < 2; k++) { const A = c(q, ...F[k]), B = c(q + 1, ...F[k]), C = c(q, ...F[k + 1]), D = c(q + 1, ...F[k + 1]); tri(A, C, B); tri(B, C, D); } tri(c(q, ...F[2]), [tx, h, tz], c(q + 1, ...F[2])); }
    g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(Nn, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(P.length / 3 * 2), 2)); g.redonda = true; p.push([g, .76 + (i * 5 % n) / n * .44]); } return junta(p); };
  const gEolica = () => junta([[cil(.13, .27, 9.6, 0, -.3, 0, 8), 5], [cx_(0, 9.35, .15, .42, .45, 1.1), 5], ...[0, 1, 2].map(k => { const g = new THREE.CylinderGeometry(.03, .2, 5.2, 4); g.scale(1, 1, .3); g.translate(0, 2.7, 0); g.rotateZ(k * Math.PI * 2 / 3); g.translate(0, 9.6, -.55); return [g, 7]; })]); // turbina eólica (escala 10)
  // cidades: fileira de casinhas (27 u; a fração da parte dá a cor de cada uma), fábrica, estádio e piscina
  const gFila = () => { const p = [], A = [[-11.6, 3.7, 4.2, 9.4], [-7.2, 4.6, 6.4, 8.6], [-2.6, 4.4, 3.6, 10.4], [1.9, 4.4, 5.6, 8.2], [6.5, 4.6, 7.6, 9.6], [11.3, 4.4, 4, 8.8]]; A.forEach(([x, w, h, d], k) => { p.push([cx_(x, -2, (k * 7 % 5) * .3 - .6, w, h + 2, d), 1.08 + k * .06]); if (k % 3 === 0) { const t = duasAguas(w + .7, h, 1.2, -d / 2 - .6, d / 2); p.push([t.translate(x, 0, 0), 2]); } else if (k % 3 === 1) p.push([lite ? cx_(x + .8, h, -1.5, 1.4, 1.1, 1.4) : cil(.75, .75, 1.1, x + .8, h, -1.5, 6), 3.4]); else p.push([cx_(x, h, 1.4, w, 2.4, d * .5), 1.1 + k * .05]); }); return junta(p); };
  const gFabrica = () => { const p = [[cx_(-8, -2, 0, 62, 11.5, 46), 4], [cx_(33, -2, -8, 20, 17, 30), 5], [cx_(33, 15, -8, 21, .5, 31), 6]]; for (let k = 0; k < 6; k++) { const g = new THREE.BufferGeometry(), x = -39 + k * 10.33, X = x + 10.33, y = 9.5, h = 5; const a = [x, y, -23], b = [X, y, -23], c = [x, y + h, -23], d = [x, y, 23], e = [X, y, 23], f = [x, y + h, 23]; g.setAttribute('position', new THREE.Float32BufferAttribute([c, f, e, c, e, b, a, d, f, a, f, c, a, c, b, d, e, f].flat(), 3)); g.computeVertexNormals(); g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(36), 2)); p.push([g, k & 1 ? 4 : 5]); } // telhado em dente de serra
    for (const [x, z, h] of [[30, 16, 42], [39, 16, 36]]) p.push([cil(1.5, 2.4, h, x, 0, z, 10), 5], [cil(1.66, 1.8, 3.4, x, h - 7, z, 10), 2], [cil(1.6, 1.62, 3, x, h - 1, z, 10), 2]); for (const [x, z] of [[-30, 34], [-16, 34], [-2, 34]]) p.push([cil(5, 5, 9, x, -1, z, 14), 5], [cil(.6, 5, 1.6, x, 8, z, 14), 4]); p.push([cx_(14, 7, 28, 40, 1, 1), 6], [cx_(14, 5.6, 29.4, 40, .7, .7), 6]); return junta(p); };
  const gEstadio = () => { const g = new THREE.LatheGeometry([[34, 0], [36, 1.2], [55, 14], [56, 14], [56, -2]].map(q => new THREE.Vector2(q[0], q[1])), 32), t = new THREE.LatheGeometry([[46, 18.5], [59, 16.4], [59, 15.8], [46, 17.9]].map(q => new THREE.Vector2(q[0], q[1])), 32), c = new THREE.CylinderGeometry(35, 35, .5, 32), p = [[g, 4], [t, 5], [c, 8]]; for (const x of [-1, 1]) for (const z of [-1, 1]) p.push([cx_(x * 47, 0, z * 47, .8, 34, .8), 6], [cx_(x * 46, 32, z * 46, 5, 3, 1.2, x * z * -.785), 5]); for (const [q] of p) q.scale(1.18, 1, .82); return junta(p); };
  const gPiscina = () => junta([[cx_(0, -1, 0, 9.4, 1.16, 5.4), 5], [cx_(0, -1, 0, 8, 1.24, 4), 4]]);
  const gSilo = () => junta([[cil(2.4, 2.4, 11, 0, -1, 0, 9), 4], [cil(.5, 2.5, 1.7, 0, 10, 0, 9), 5]]);
  const gEscada = () => junta([[cx_(0, 0, 0, 1, .56, 1), 1], [cx_(0, .56, 0, .76, .24, .76), 1], [cx_(0, .8, 0, .5, .13, .5), 1], [cil(.012, .05, .07, 0, .93, 0, 5), 6]]); // arranha-céu que afina em degraus

  // Luz igual à do chão (Planetas): difusa suave pelo Sol real, ambiente azulado do céu à noite, mesma bruma e o mesmo
  // "sumir na bruma rente ao horizonte". A normal da árvore é puxada para o "para cima" do chão: a copa acende junto com o terreno.
  const LUZ = `vec3 L=normalize(uSol),up=normalize(vW-uCen),V=normalize(-vW);
float nlc=dot(up,L),dia=smoothstep(-.12,.2,nlc),night=1.-dia;
vec3 Nl=normalize(N*${Cena.cru || U ? '.9+up*.35' : '.55+up*.75'});float nl=dot(Nl,L),dif=clamp((nl+.08)/1.08,0.,1.);dif=mix(dif,smoothstep(0.,1.,dif),.35)*smoothstep(-.15,.1,nlc);${Cena.cru ? 'dif=(.4+.32*smoothstep(.28,.32,dif)+.3*smoothstep(.6,.64,dif))*smoothstep(-.1,.1,nlc);col=max(mix(vec3(dot(col,vec3(.3,.59,.11))),col,1.3),0.)*1.12;' : ''} // desempenho: luz em degraus (cartoon)
vec3 ouro=mix(vec3(1.),vec3(1.24,.95,.66),(1.-smoothstep(.05,.45,nlc))*smoothstep(-.12,.05,nlc));
vec3 c=col*(dif*1.12*ouro+.035)+col*(vec3(.1,.13,.18)+uHaze*.2)*${U ? '1.5*mix(.68,1.,smoothstep(.05,.4,nlc))*(.58+.32*max(dot(N,up),0.)+.2*dot(N,L))*' : ''}dia*(1.-.75*dif)+col*vec3(.1,.19,.29)*night;${U ? 'c+=col*.07*dia*(.5+.5*dot(N,up))+vec3(.5,.16,.05)*exp(-pow((nlc-.03)/.075,2.))*(.25+.75*min(dot(col,vec3(.4)),1.))*.4*(.3+.9*smoothstep(-.3,.6,dot(N,L)));' : ''}`;
  const BRUMA = `float dist=length(-vW),hz=clamp(1.-exp(-dist*uHazeK${Cena.cru ? '*.6' : ''}),0.,1.);
hz=max(hz,pow(1.-max(dot(up,V),0.),4.)*clamp(uHazeK*16000.,0.,1.)*.85*smoothstep(90.,uBrL,dist));c=mix(c,uHaze+vec3(1.,.7,.38)*pow(max(dot(-V,L),0.),7.)*.32*smoothstep(-.15,.15,nlc),hz);c=msCor(c,vW);`;
  const AN = V(), AG = V(); // âncora das árvores visíveis e da geração em curso (ancora.js)
  // NADA APARECE DE ESTALO: cada peça guarda (no canto livre da matriz) até que distância ela existe, e cresce aos poucos antes disso.
  // canto = máx + 4096·mín (mín: versão simples, só de longe); negativo = peça esticada, que engorda sem encolher no comprimento.
  // máx = DET: par detalhada/simples, troca seca no mesmo lugar. uOff: quanto a câmera se afastou do meio do lote (o que passar disso ainda não existe)
  const uOff = { value: RAIO }, CRESCE = `uniform float uOff;float cresce(out bool fio){float D=instanceMatrix[3].w;fio=D<0.;D=abs(D);bool dt=D>9e6;/* veículo: distância direta, sem o desconto do lote */if(dt)D-=1e7;float mn=dt?0.:floor(D/4096.);D-=mn*4096.;
vec3 o=instanceMatrix[3].xyz+uBas,n=normalize(uCen);o-=n*dot(o,n);float d=length(o),L=dt?D:max(D-uOff,1.),h=fract(dot(instanceMatrix[0].xyz,vec3(17.3,31.7,11.9))),e=L*(.9+.1*h);
float k=abs(D-${DET}.)<.5?step(d,L):1.-smoothstep(e*.84,e,d);if(mn>.5){float S=max(mn-uOff,1.);/* nunca negativo: em voo rápido a conta se invertia e a mata inteira sumia */k*=abs(mn-${DET}.)<.5?step(S,d):smoothstep(S*.8,S*1.15,d);}return k;}`;
  const uni = () => ({ ...Massa.u, uSol: Planetas.uSol, uHaze: Planetas.uHaze, uHazeK: Planetas.uHazeK, uBrL: Planetas.uBrL, uCen: { value: V() }, uBas: { value: V() }, uAncP: { value: AN }, uOff });
  const VS = `uniform vec3 uCen,uBas,uAncP,uAnc;${U ? Vento.GLSL + 'uniform float uArv;uniform vec4 uVN;attribute vec2 aUv;varying vec2 vF;' : Orografia.CHAO + 'uniform float uVT,uVF,uVA,uArv;uniform vec3 uVD;'}attribute float aParte;attribute vec3 aCor;varying vec3 vN,vW,vC,vL,vNo;varying float vP,vH;flat varying float vS;
${CRESCE}
void main(){bool fio;float kc=cresce(fio);if(kc<.004){gl_Position=vec4(2.,2.,2.,1.);return;}vec3 qc=position*(fio?vec3(kc,kc,1.):vec3(kc));vec4 w=instanceMatrix*vec4(qc,1.);w.w=1.;vN=normalize(mat3(instanceMatrix)*normal);vW=w.xyz;vC=aCor;vP=aParte;
vL=qc*vec3(length(instanceMatrix[0].xyz),length(instanceMatrix[1].xyz),length(instanceMatrix[2].xyz));vNo=normal;${U ? 'vF=aUv;if(uArv>.5&&(aParte<1.5||aParte>2.5)&&vL.y>1.){vec3 o=instanceMatrix[3].xyz,up=normalize(o+uAncP);float k=min(vL.y*vL.y*.0105*(1.+.7*smoothstep(1.,1.7,uVF)),vL.y*.1);vec3 oa=o+uAncP-uAnc,v=vento(oa,up),dn=oa-uVN.xyz;float al=-dot(dn,up)-vL.y;dn+=up*(al+vL.y);float r=length(dn)+.01;v+=dn/r*uVN.w*exp(-r*.05)*smoothstep(70.,12.,al)*(1.1+.5*sin(uVT*15.-r*.8));vW+=v*k+min(aParte,1.6)*k*.35*uVF*vec3(sin(uVT*7.+vL.x*2.+o.x),sin(uVT*6.3+vL.z*2.+o.y),sin(uVT*7.7+vL.y+o.z))*.5;w.xyz=vW;}' : /* fora do Ultra: onda simples que atravessa a mata, sem ruído */ 'if(uArv>.5&&aParte<1.5&&vL.y>1.){vec3 up=normalize(uCen);float vf=uVF*oroV(instanceMatrix[3].xyz+uAncP-uAnc),f=uVA*.047-dot(w.xyz,vec3(.031,.023,.027));vec3 dv=uVD-up*dot(uVD,up);w.xyz+=dv/max(length(dv),.05)*(min(vL.y*vL.y*.011,2.4)*(.35+.45*sin(f)+.2*sin(f*2.7+vL.x))*vf+min(vL.y*vL.y*.012,3.)*smoothstep(.9,1.6,vf)*(.4+.55*sin(f*1.9+instanceMatrix[3].x)+.3*sin(uVT*4.3+instanceMatrix[3].z)));}'}vW=w.xyz+uBas;vH=length(instanceMatrix[1].xyz);vS=fract(instanceMatrix[3].x*.137+instanceMatrix[3].z*.071);
gl_Position=projectionMatrix*modelViewMatrix*w;}`; // vW e uCen: relativos à câmera
  const mat = new THREE.ShaderMaterial({ uniforms: Object.assign(uni(), { ...Pbr.u, uFol: { value: texFol }, uTr: { value: new THREE.Color(.24, .17, .11) }, uArv: { value: 1 }, ...Vento.u, ...Ancora.u }), vertexShader: VS,
    fragmentShader: `precision highp float;${Pbr.GLSL}${U ? 'uniform sampler2D uFol;varying vec2 vF;' : ''}${Massa.GLSL}uniform vec3 uSol,uHaze,uCen,uTr;uniform float uHazeK,uBrL;varying vec3 vN,vW,vC,vL,vNo;varying float vP;flat varying float vS;
${U ? 'float hf(vec3 p){p=fract(p*.3183099+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}float nf(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);return mix(mix(mix(hf(i),hf(i+vec3(1,0,0)),f.x),mix(hf(i+vec3(0,1,0)),hf(i+vec3(1,1,0)),f.x),f.y),mix(mix(hf(i+vec3(0,0,1)),hf(i+vec3(1,0,1)),f.x),mix(hf(i+vec3(0,1,1)),hf(i+vec3(1,1,1)),f.x),f.y),f.z);}' : ''}
void main(){vec3 N=normalize(vN),col=mix(uTr,vC,step(.5,vP));if(vP>.5&&vP<1.5&&abs(vP-1.)>.004)col*=(1.+(vP-1.)*1.1)*mix(vec3(.5,.56,.6),vec3(1.14,1.12,.95),smoothstep(-1.,11.,vL.y));${U ? `float pd=1.-smoothstep(120.,420.,length(-vW));if(vP>2.5){vec4 t=texture2D(uFol,vF);if(t.a<.42)discard;col*=(.75+2.1*t.r)*(.8+.4*nf(vL*.9+vS*9.))*vec3(1.08,1.,.85);pd=0.;}else if(vP>.5&&vP<1.5)col*=mix(1.,.72,pd);if(pd>0.){float a=nf(vL*2.6),b=nf(vL*6.5+3.);col*=mix(1.25,.85+a*.75+b*.55,pd);N=normalize(N+(vec3(a,b,nf(vL*4.+9.))-.5)*.9*pd);
if(vP>.5&&vP<1.5){float bo=abs(dot(normalize(vN),normalize(-vW)));if(nf(vL*4.3+vS*7.)*.6+nf(vL*9.+3.)*.4<mix(.6,.12,smoothstep(.0,.62,bo))*pd)discard;}}` : ''}
${Pbr.GLSL ? `if(uPbr>0.&&pd>0.){vec3 q=vL*(vP>.5?.3:.55),dx=dFdx(q),dy=dFdy(q),gg=normalize(vNo+1e-5);pz();if(vP>1.5&&vP<2.5)pt(2.,vL*.3,pw(gg),dx,dy,1.);else if(vP>.5)pt(0.,q,pw(gg),dx,dy,1.);else pt(13.,q,normalize(vec3(abs(gg.x),0.,abs(gg.z))+1e-4),dx,dy,1.);vec3 ra=gA/max(gW,.01);col*=mix(vec3(1.),vP>.5&&vP<1.5?ra*ra*1.2+.25:ra*1.15,uPbr*pd);N=normalize(N+gN/max(gW,.01)*.7*uPbr*pd);}` : ''}
{vec3 un=normalize(vW-uCen);float iv=smoothstep(.66,.72,abs(un.y)+.02*sin(un.x*23.)+.02*sin(un.z*31.+un.y*17.));if(iv>0.&&vP>.5)col=mix(col,vec3(.92,.95,1.),iv*.8*smoothstep(.3,.62,dot(normalize(vN),un)));} // neve do inverno (Mundos.inverno)
${LUZ}
${U ? 'if(vP>.5&&vP<1.5||vP>2.5)c+=vC*vec3(1.,1.05,.3)*(pow(max(dot(-V,L),0.),3.)*.6+.12)*dia;' : 'if(vP>.5&&vP<1.5)c+=vC*vec3(1.,1.05,.3)*pow(max(dot(-V,L),0.),3.)*.6*dia;'} // luz atravessando a folha
c+=col*.1*dia*max(dot(N,up),0.); // céu iluminando o topo da copa
${BRUMA}gl_FragColor=vec4(c,1.);}` });
  if (U) mat.userData.furo = { dec: 'uniform sampler2D uFol;varying vec2 vF;varying float vP;varying vec3 vC;', cod: 'if(vP>2.5&&texture2D(uFol,vF).a<.42)discard;float m=max(vC.r,max(vC.g,vC.b)),q=(m-min(vC.r,min(vC.g,vC.b)))/max(m,.01);', cor: 'vP<.5?vec3(0.):vC/max(m,.3)*smoothstep(.12,.6,q)*(vP>1.5&&vP<2.5?.8:.42)' }; // a luz atravessa folha e cristal e chega colorida ao chão (pedra cinza não deixa passar)
  // na sombra, a folha continua recortada
  if (U) mat.side = THREE.DoubleSide; // folhas vistas dos dois lados
  // Prédios: fachada com andares e janelas (coordenadas locais em u). De dia, vidro escuro que reflete o céu;
  // à noite, cerca de metade das janelas acende (amarelo quente / branco frio), sorteadas por janela e por prédio.
  const FUNDURA = `
// PEÇAS COM FUNDURA (perto): o raio do olho entra no vão da parede. Janela recuada com lateral e sombra do Sol, sacada com guarda-corpo, aparelho de ar que salta da parede, e um quarto de verdade atrás do vidro
vec3 rT=vec3(0.),Tg=vec3(1.,0.,0.),Up=vec3(0.,1.,0.),qua=vec3(0.);float fu=0.,somb=0.,cort=0.,luzQ=1.,sacN=0.;
if((abs(vP-1.02)<.01)){jan*=step((id.y+1.)*(torre?3.4:3.2)+7.2,vH+step(yt,4.)*99.);}
if(lado>.5&&(abs(vP-1.02)<.01)&&dV<460.&&yt>.3){fu=1.-smoothstep(260.,460.,dV);Up=normalize(vW-uCen);vec3 Nw=normalize(vN);Tg=normalize(cross(Up,Nw))*sign(vNo.z-vNo.x);vec3 rd=normalize(vW),sl=normalize(uSol);
 rT=vec3(dot(rd,Tg),dot(rd,Up),max(-dot(rd,Nw),.06));vec2 vr=rT.xy/rT.z,vs=vec2(dot(sl,Tg),dot(sl,Up))/max(dot(sl,Nw),.08);
 vec2 vi=1./(vr+(step(vec2(0.),vr)*2.-1.)*1e-4);bool lj_=yt<4.;vec2 cs=torre?vec2(1.7,3.4):vec2(2.4,3.2),c0=cel;if(lj_){cs=vec2(3.4,3.);c0=vec2(f.x/3.4,yt/3.);}vec2 i0=floor(c0),p0=fract(c0);
 bool topo=!lj_&&(i0.y+1.)*cs.y+7.2>vH;float col3=mod(i0.x+floor(sd),3.);bool sac=!lj_&&!torre&&est<.44&&col3<.5;vec2 mr=sac?vec2(.05,.06):torre?vec2(.05,.07):est>.3?vec2(.2,.24):vec2(.12,.3);
 if(!lj_&&!topo){vec2 aa=fwidth(cel)+1e-3,h2_=smoothstep(mr-aa,mr+aa,p0)*smoothstep(mr-aa,mr+aa,1.-p0);float vao=h2_.x*h2_.y,gd=sac?1.-smoothstep(.37-aa.y,.37+aa.y,p0.y):0.;
  float d=(sac?1.5:torre?.12:.34)*fu;vec2 p=p0+vr*d/cs;
  if(vao>.01){vec2 fo=step(p,mr)+step(1.-mr,p),lim=mix(mr,1.-mr,step(vec2(0.),vr));vec2 td=(lim-p0)*cs*vi;float prof=min(min(td.x,td.y),d);
   vec2 pp=p0+vr*prof/cs;vec2 ps=pp+vs*prof/cs;somb=max(step(ps.x,mr.x)+step(1.-mr.x,ps.x)+step(1.-mr.y,ps.y),0.);somb=min(somb,1.);if(dot(sl,Nw)<.02)somb=1.;
   vec3 par=torre?vec3(.12,.13,.14):col;
   if(fo.x+fo.y>.5){bool vert=td.y<td.x;N=normalize(mix(N,vert?-Up*sign(vr.y):-Tg*sign(vr.x),fu));col=mix(col,par*(vert?(vr.y<0.?.92:.5):.72)*mix(1.,.6,prof/max(d,.01)*(sac?1.:.4)),vao*fu);jan*=1.-fu;sacN=sac?.6*prof/1.5:0.;}
   else{float ca=torre?0.:max(1.-smoothstep(.02,.03,abs(p.x-.5)),sac?0.:1.-smoothstep(.018,.03,abs(p.y-(1.-mr.y)+.17)));ca=max(ca,torre?0.:1.-smoothstep(.015,.03,min(min(p.x-mr.x,1.-mr.x-p.x),min(p.y-mr.y,1.-mr.y-p.y))));ca*=1.-smoothstep(.02,.09,max(aa.x,aa.y));
    vec3 cxl=fract(sd*.291)<.55?vec3(.72,.72,.7):vec3(.16,.15,.14);col=mix(col,cxl*(1.-.35*somb),ca*vao);jan=mix(jan,vao*(1.-ca),fu);sacN=sac?.35:0.;c0=i0+p;}
   if(gd>0.){float vdr=step(.5,fract(sd*.617));vec3 cg=vdr>.5?mix(col,vec3(.5,.62,.62),.5):col;float bar=vdr>.5?1.:step(.5,fract(p0.x*cs.x*4.));float g=gd*vao*(vdr>.5?.75:fract(sd*.93)<.5?1.:bar);g=max(g,vao*(1.-smoothstep(.0,aa.y+.012,abs(p0.y-.37))));
    vec3 pg=vdr>.5?vec3(.42,.52,.53):fract(sd*.93)<.5?vC*.92:vec3(.2,.2,.21);col=mix(col,pg,g*fu);jan*=1.-g*fu;somb*=1.-g*fu;sacN*=1.-g*fu;N=normalize(mix(N,Nw,g*fu));}}
  if(!torre){ // parede: escorrido embaixo da janela, mancha de umidade no alto e aparelho de ar-condicionado
   float ab=(1.-vao)*fu,dx_=smoothstep(mr.x-.03,mr.x+.03,p0.x)*smoothstep(mr.x-.03,mr.x+.03,1.-p0.x),su=smoothstep(.42,.8,vh(vec2(f.x*5.+sd,i0.y*3.1+f.y*.25)))*dx_*smoothstep(0.,mr.y,p0.y)*step(p0.y,mr.y);
   float vel=.4+.6*fract(sd*.457);col*=1.-ab*vel*(.34*su+.2*smoothstep(.5,.78,vh(vec2(f.x*.9+sd,f.y*.16)))*smoothstep(vH-9.,vH-.5,f.y));
   if(!sac&&hs(i0*1.31+sd+floor(vNo.xz*3.+.5))<.2){vec2 ce=vec2(.32+.36*hs(i0+7.+sd),mr.y*.48),ta=vec2(.17,.085);float dA=.42*fu,a1=0.,lA=0.;vec2 q=p0-vr*dA/cs;for(int k=0;k<4;k++){vec2 z=abs(q+vr*dA/cs*float(k)/3.-ce);if(z.x<ta.x&&z.y<ta.y){a1=1.;lA=k==0?1.:.62;break;}}
    if(a1>.5){vec2 e=(q-ce)*cs;float gr=lA>.9?smoothstep(.17,.14,abs(length(e-vec2(-.1,0.))-.0))*.55*(.7+.3*sin(length(e)*70.)):0.;col=mix(col,vec3(.74,.74,.71)*lA*(1.-gr),fu);somb=0.;jan*=1.-fu;}
    else{vec2 z=abs(p0+vs*.3/cs-ce);if(z.x<ta.x&&z.y<ta.y)somb=max(somb,.8);col*=1.-.3*fu*smoothstep(.05,.0,abs(p0.x-ce.x))*step(p0.y,ce.y);}}}}
 // o quarto: caixa atrás do vidro (parede do fundo, laterais, chão e teto)
 if(jan>.02){vec2 ir=floor(c0),p=fract(c0);float D=lj_?6.:torre?5.:3.6,h1=hs(ir*1.7+sd),h2=hs(ir*2.9+sd+3.);vec2 larg=cs;if(torre){larg.x*=3.;p.x=(p.x+mod(ir.x,3.))/3.;ir.x=floor(ir.x/3.);h1=hs(ir*1.7+sd);h2=hs(ir*2.9+sd+3.);}
  vec2 tb=(step(vec2(0.),vr)-p)*larg*vi;float t=min(min(tb.x,tb.y),D);vec3 h=vec3(p+vr*t/larg,t/D);vec3 pa_=mix(vec3(.72,.66,.56),vec3(.5,.58,.62),h1);
  if(t==D){qua=pa_;vec2 e=abs(h.xy-vec2(.3+.4*h2,.55));if(e.x<.14&&e.y<.13)qua=vec3(h2,.35+.3*h1,1.-h2)*.6;if(h.y<.34&&abs(h.x-.5)<.36)qua=mix(vec3(.3,.2,.13),vec3(.35,.38,.45),step(.5,h2));if(lj_&&h.y>.1&&h.y<.8)qua=mix(qua,vec3(hs(floor(h.xy*vec2(14.,6.))+sd),hs(floor(h.xy*vec2(14.,6.))+sd+3.),.4),.6);}
  else if(tb.y<tb.x)qua=vr.y>0.?vec3(.85)+vec3(1.4)*step(abs(h.x-.5),.12)*step(abs(h.z-.45),.16)*step(.0,h1):vec3(.42,.3,.2)*(.8+.2*step(.5,fract(h.x*6.)));else qua=pa_*.82;
  luzQ=1./(1.+3.*dot(vec3(h.x-.5,h.y-.95,h.z-.45),vec3(h.x-.5,h.y-.95,h.z-.45)))*1.35;qua*=mix(1.,.28,h.z);
  if(!torre&&!lj_){float ab=.12+.5*h2,l=h1<.5?step(p.x,mr.x+ab*(1.-2.*mr.x)):h1<.72?step(1.-ab,p.y):0.;cort=l;if(l>0.)qua=mix(vec3(.8,.77,.7),vec3(.55+.3*h2,.5,.45),step(.6,h2))*(.82+.18*sin(p.x*cs.x*26.));}}
}
`;
  const matP = new THREE.ShaderMaterial({ uniforms: Object.assign(uni(), { uArv: { value: 0 }, uPin: { value: 0 }, uT: Planetas.uT, ...Ancora.u, ...Orografia.uV }, U ? { ...Vento.u, ...Ancora.u, ...Pbr.u } : {}), vertexShader: 'uniform float uT;' + VS.replace('void main(){', 'void main(){vec3 position=position0(),normal=normal0();').replace('attribute float aParte;', 'attribute float aParte;mat2 pas(){float a=uT*.0009+instanceMatrix[3].x;return mat2(cos(a),sin(a),-sin(a),cos(a));}vec3 position0(){vec3 p=position;if(abs(aParte-1.02)<.005&&p.y>1.5){float sy=1.1/length(instanceMatrix[1].xyz);if(p.y>2.5)p.xz-=sign(p.xz)*.35/vec2(length(instanceMatrix[0].xyz),length(instanceMatrix[2].xyz));p.y=p.y>3.5?1.:1.+sy;}if(abs(aParte-4.25)<.1)p+=normalize(p-vec3(0.,59.2,0.))*min(length(instanceMatrix[3].xyz+uBas)*.0022,3.);if(abs(aParte-7.)<.4)p.xy=pas()*(p.xy-vec2(0.,9.6))+vec2(0.,9.6);return p;}vec3 normal0(){vec3 n=normal;if(abs(aParte-7.)<.4)n.xy=pas()*n.xy;return n;}'),
    fragmentShader: `precision highp float;${Pbr.GLSL}${Massa.GLSL}uniform vec3 uSol,uHaze,uCen;uniform float uHazeK,uBrL,uT,uPin;varying vec3 vN,vW,vC,vL,vNo;varying float vP,vH;flat varying float vS; // uPin: 1 veículo (tinta com verniz) · 2 chapa ondulada em pé (galpão, fábrica, hangar) · 3 chapa em anéis (silo, caixa d'água)
float hs(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);} // hash estável (o de seno chuviscava nas janelas)
float vh(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hs(i),hs(i+vec2(1,0)),f.x),mix(hs(i+vec2(0,1)),hs(i+vec2(1,1)),f.x),f.y);}
void main(){vec3 N=normalize(vN),col=vC;vec3 nF=floor(vNo+.5);float sd=fract(vS*.6180339)*97.;
vec2 f=abs(vNo.x)>.5?vL.zy:vL.xy;float lado=1.-step(.5,abs(vNo.y));
vec2 cel=vec2(f.x/2.4,(f.y-1.2)/3.),id=floor(cel),fr=fract(cel);
float jan=lado*step(.18,fr.x)*step(fr.x,.82)*step(.25,fr.y)*step(fr.y,.8)*step(0.,cel.y),vid=0.,loja=0.;
${Pbr.GLSL ? `float est=fract(vS*7.31),dV=length(-vW),fN=1.-smoothstep(250.,700.,dV),yt=f.y-3.;bool torre=est>.62;
cel=vec2(f.x/(torre?1.7:2.4)+.5,(yt-4.)/(torre?3.4:3.2));id=floor(cel);fr=fract(cel);
{vec2 mr=torre?vec2(.05,.07):est>.3?vec2(.2,.24):vec2(.12,.3);vec2 aa=fwidth(cel)+1e-3,j=smoothstep(mr-aa,mr+aa,fr)*smoothstep(mr-aa,mr+aa,1.-fr);jan=lado*step(0.,cel.y)*j.x*j.y;
float cx=1.-smoothstep(.02,.02+aa.x,abs(fr.x-.5));if(!torre)jan*=1.-cx*fN*.8; // caixilho
loja=lado*step(yt,3.4)*step(.35,yt);float lx=fract(f.x/3.4);jan=max(jan,loja*smoothstep(.04,.07,lx)*smoothstep(.04,.07,1.-lx)*step(yt,2.7));}
if(uPbr>0.&&fN>0.){vec3 q=vL/6.,dx=dFdx(q),dy=dFdy(q);pz();pt(lado>.5?12.:3.,q,abs(nF),dx,dy,1.);vec3 ra=gA/max(gW,.01);col*=mix(vec3(1.),ra,fN*uPbr);N=normalize(N+gN/max(gW,.01)*.5*fN*uPbr*(1.-jan));}
if(lado>.5){float an=smoothstep(.0,.05,abs(fr.y-.02)-.03);if(!torre)col*=mix(1.,.72+.28*an,fN*step(0.,cel.y)); // laje de cada andar
col*=1.-.28*smoothstep(7.,0.,yt)*(.5+.5*hs(floor(f*1.5)))*.7;col*=mix(1.,.7+.3*smoothstep(0.,1.,fr.y),jan*0.);col=mix(col,vec3(.13,.13,.14),loja*(1.-jan)*.6);if(torre)col=mix(col,vec3(.2,.22,.25),.6);}
else{col=mix(vec3(.34,.33,.32),col,.35);vec2 tq=vL.xz/3.1+sd;float tr=hs(floor(tq));vec2 tf=abs(fract(tq)-.5);col*=1.-.22*step(.72,tr)*step(max(tf.x,tf.y),.36)*fN;col=mix(col,vec3(.62,.63,.65),step(.9,tr)*step(max(tf.x,tf.y),.3)*fN*.7);} // telhado: máquinas e remendos
if(lado>.5&&!torre&&vP<1.04){float kf=fract(sd*.713);vec3 pf=kf<.2?vec3(.80,.72,.60):kf<.38?vec3(.66,.42,.33):kf<.55?vec3(.84,.83,.80):kf<.7?vec3(.55,.58,.62):kf<.85?vec3(.78,.63,.50):vec3(.62,.66,.60);col=mix(col,pf*(dot(col,vec3(.333))/.6),.6);} // cada prédio com a sua pintura` : ''}
${U && Pbr.GLSL ? FUNDURA : ''}
bool lamp=abs(vP-4.25)<.1;if(vP>1.04&&vP<1.5){float k=fract(vP*7.3+vS*.37);col=mix(col,k<.3?vec3(.62,.36,.27):k<.5?vec3(.78,.7,.56):k<.65?vec3(.42,.6,.68):k<.8?vec3(.8,.6,.32):vec3(.7,.68,.64),.65);}if(vP>8.5){col=vP>10.5?vec3(1.,.45,.1):vP>9.5?vec3(.55,.05,.04):vec3(.92,.92,.86);jan=0.;}else if(vP>7.5){col=vec3(.24,.52,.2)*(.92+.16*step(.5,fract(vL.x/11.)));vec2 z=abs(vL.xz);float l=min(abs(max(z.x-29.,z.y-18.)),max(z.y-18.,z.x));l=min(l,abs(length(z)-5.));col=mix(col,vec3(.93),step(l,.3)*step(max(z.x-29.3,z.y-18.3),0.));jan=0.;}else if(vP>3.3&&vP<3.5)col=vec3(.2,.42,.62);else if(vP>2.5){col=vP<4.5?vC:vP<5.5||vP>6.5?vec3(.9,.87,.8):vec3(.26,.25,.25);jan=0.;}else if(vP>1.5){col=mix(vec3(.5,.24,.16),vec3(.3,.29,.3),step(.6,fract(vS*3.71)))*(.85+.3*fract(vS*7.7));jan=0.;}
${Pbr.GLSL ? `// MATERIAL: aspereza e oclusão da foto, escorridos e manchas na parede, onda e ferrugem na chapa de metal, verniz no carro
float ro=.74,br=0.,fe=0.,fer=0.,ve=uPin>.5&&uPin<1.5&&vP>3.3&&vP<5.1?1.:0.;{vec3 ex=dFdx(vW),ey=dFdy(vW);vec2 on=uPin>2.5?f.yy:lado>.5?f.xx:vL.xx;float ph=on.x*9.,lp=1.-smoothstep(.5,1.9,fwidth(ph));vec2 df=vec2(dFdx(ph),dFdy(ph));
if(fN>0.&&uPbr>0.){float mz=vh(f*.33+sd)*.6+vh(f*1.6+sd)*.4,esc=vh(vec2(f.x*1.9+sd,f.y*.13+sd));
if(uPin>1.5&&abs(vP-4.)<.1){fe=1.;vec3 r1=cross(ey,N),r2=cross(N,ex),g=(df.x*r1+df.y*r2)*sign(dot(ex,r1));N=normalize(N-g/max(length(g),1e-6)*cos(ph)*.42*lp*fN);
fer=smoothstep(.5,.78,mz*.75+esc*.35+.12*smoothstep(5.,0.,f.y))*fN;col*=1.-.22*(1.-abs(sin(ph*.5)))*lp*fN;col=mix(col,vec3(.36,.2,.12)*(.7+.6*mz),fer*.6);ro=mix(.4,.92,fer);br=mix(1.2,.15,fer);}
else if(vP<1.6){vec2 rr=mix(vec2(1.),rao(),fN);col*=mix(1.,clamp(rr.y,.5,1.2),.6)*(1.-lado*(1.-jan)*fN*(${U ? '.17' : '.3'}*smoothstep(.42,.75,esc*.7+mz*.4)+.12*smoothstep(.55,.8,mz)));ro=.74*rr.x;br=.4*(1.-jan);}
else if(vP>2.5&&vP<7.){col*=1.-.16*smoothstep(.5,.8,mz)*fN*(1.-ve);br=.35;}}}` : ''}
{vec3 un=normalize(vW-uCen);float iv=smoothstep(.66,.72,abs(un.y)+.02*sin(un.x*23.)+.02*sin(un.z*31.+un.y*17.));if(iv>0.&&vP<8.4)col=mix(col,vec3(.92,.95,1.),iv*.95*smoothstep(.3,.62,dot(normalize(vN),un)));} // neve do inverno (Mundos.inverno)
${LUZ}
${U && Pbr.GLSL ? 'c-=col*dif*1.12*ouro*somb*fu*(1.-jan);c*=1.-sacN*.55;' : ''}${Pbr.GLSL ? 'c+=col*(.14+.1*dot(N,up))*dia;c+=brilhoPbr(N,V,L,clamp(ro,.08,1.))*br*dif;' : ''}
${Pbr.GLSL ? `{vec3 Ng=normalize(vN+(hs(id+sd)-.5)*.025),rf=reflect(-V,Ng);float ry=dot(rf,up),fr2=.1+.9*pow(1.-max(dot(V,Ng),0.),4.);
vec3 ceu=mix(uHaze*1.05,vec3(.2,.42,.75),smoothstep(0.,.6,ry));ceu=mix(uHaze*.45+vec3(.05),ceu,smoothstep(-.06,.03,ry))*(dia*.9+.06);{float es=dot(up,L),cre=smoothstep(-.16,.0,es)*(1.-smoothstep(.12,.34,es));vec3 po=mix(vec3(.95,.52,.34),vec3(.30,.33,.55),smoothstep(-.05,.55,ry))*(.30+.55*pow(max(dot(rf,L)*.5+.5,0.),3.));ceu=mix(ceu,po*mix(.45,1.,smoothstep(-.08,.04,ry)),cre*.85);} // o vidro reflete céu em cima e cidade embaixo · no pôr do sol, o laranja do lado do Sol e o azul do outro
vec3 den=mix(vec3(.05,.06,.075),vec3(.2,.18,.15),hs(id*1.7+sd)*.6)*(dia*.8+.1);${U ? 'if(fu>0.&&jan>.02)den=mix(den,qua*(cort>.5?.2*dia+.55*dif*(1.-somb):.55*dia+.02),fu);' : ''}vec3 vd=mix(den,ceu,clamp(fr2+(torre?.42:.12),0.,1.));if(torre){float kt=fract(sd*.377);vd*=kt<.35?vec3(.86,1.,1.12):kt<.6?vec3(.86,1.06,1.):kt<.8?vec3(1.12,1.,.84):vec3(1.);}vd+=vec3(1.,.93,.8)*pow(max(dot(rf,L),0.),220.)*2.*dia;c=mix(c,vd,jan);
if(ve+fe>0.){float nv=max(dot(V,normalize(vN)),0.);c+=(ceu*(.05+.95*pow(1.-nv,5.))*.9+vec3(1.,.95,.86)*pow(max(dot(rf,L),0.),700.)*4.*dia)*ve;c=mix(c,ceu*col*1.5,fe*(1.-fer)*(.12+.4*pow(1.-nv,4.)));}}` : `c=mix(c,mix(vec3(.12,.16,.22),vec3(.35,.45,.55)*(dif+.15),.5*dia),jan*.85); // vidro`}
float fac=abs(nF.z)*7.+nF.x*3.+sd*.37,anda=hs(vec2(id.y+fac,sd)),pa=clamp((.12+.3*fract(sd*.531))*(.35+1.3*anda*anda),0.,.75)*(.45+.55*smoothstep(.5,1.,night)),sj=hs(id+vec2(sd,fac)); // acende por andar: uns cheios, outros quase vazios; no fim da tarde, poucas
float lj=clamp(1.7-1.7*max(fwidth(cel.x),fwidth(cel.y)),0.,1.),aceso=mix(pa*.6,step(1.-pa,sj)*(.4+.6*hs(id*1.9+sd))*(.72+.4*fr.y),lj)*jan; // de longe vira a média: sem chuvisco
${U ? '' : `{vec3 rf=reflect(-L,normalize(vN+(hs(id*1.3+sd)-.5)*.09)),rh=rf-up*dot(rf,up),vh=V-up*dot(V,up);float fl=jan*smoothstep(.95,.995,dot(rh,vh)/max(length(rh)*length(vh),.001))*dif*smoothstep(1.,.35,nlc);c=mix(c,vec3(1.,.8,.3)*1.12,fl);} // o Sol pisca nas janelas (só conta o rumo: visto de cima, a conta exata nunca acenderia)`}
c+=aceso*mix(vec3(1.,.74,.42),vec3(.86,.92,1.),step(.78,hs(id.yx+sd*1.3+5.)))*1.25*smoothstep(.15,.85,night)${U && Pbr.GLSL ? '*(fu>0.?mix(vec3(1.),qua*luzQ*2.1,fu*.85):vec3(1.))' : ''};
${U ? `{float nz=smoothstep(.2,.8,night),n1=hs(vec2(sd,3.1)),tt=uT*.001,alt=f.y,meia=abs(f.x);vec3 cn=.5+.5*cos(6.2832*(n1*3.7+vec3(0.,.33,.67)));cn=mix(cn,vec3(1.,.82,.55),.25);
${Pbr.GLSL ? "" : "bool torre=fract(vS*7.31)>.62;"}if(torre&&vH>24.){float fx=smoothstep(.55,.2,abs(alt-vH+1.1))*lado;if(n1>.45)c+=cn*fx*2.6*nz;else if(n1>.25){float sb=lado*smoothstep(.5,.15,abs(fract(alt/11.)-.5)*11.)*step(vH*.55,alt);c+=cn*sb*1.5*nz;}} // friso e anéis de néon no alto das torres
if(n1<.3&&vH>17.&&nF.x+nF.z>.5){vec2 o=vec2(meia/3.2,(alt-vH*.62)/(vH*.2));float in1=smoothstep(1.,.96,abs(o.x))*smoothstep(1.,.96,abs(o.y));if(in1>0.){float cena=floor(tt*.25+n1*40.);vec3 a1=.5+.5*cos(6.2832*(hs(vec2(cena,sd))+vec3(0.,.35,.62))),a2=.5+.5*cos(6.2832*(hs(vec2(cena+9.,sd))+vec3(.1,.4,.7)));
float ds=smoothstep(.1,.0,abs(length(o*vec2(1.,.8)-vec2(sin(tt*.7+sd)*.3,0.))-.42))+step(.72,fract(o.y*2.5+tt*.2))*.5;vec3 pn=mix(a1*(.35+.4*(o.y*.5+.5)),a2,clamp(ds,0.,1.));c=mix(c,pn*mix(.55,1.9,nz),in1);}}} // painel luminoso que troca de anúncio` : ''}
if(vP>10.5)c=vec3(2.6,1.05,.22);else if(vP>8.5)c+=(vP>9.5?vec3(1.,.05,.03):vec3(1.,.93,.78))*2.6*smoothstep(.35,.9,night);
if(lamp)c=mix(vec3(.55,.08,.06)*(.3+dia),vec3(1.,.1,.06)*(.3+1.5*smoothstep(0.,.1,fract(uT*.00055+vS*7.))*smoothstep(.55,.35,fract(uT*.00055+vS*7.))),smoothstep(.2,.7,night));
${BRUMA}gl_FragColor=vec4(c,1.${U ? '-.3*step(.5,jan)' + (Pbr.GLSL ? '-(ve*(vP<3.5?.3:.18)+fe*(1.-step(.35,fer))*.18)*(1.-step(.5,jan))' : '') : ''});}` }); // Ultra: o alfa marca o vidro (.7) e a chapa (.82) para traco.js
  const vC = V(), relC = (r, sc, cam, g, m) => { if (!m.uniforms) return; /* teste do ?debug com material simples */ m.uniforms.uCen.value.copy(CEN).sub(vC.setFromMatrixPosition(cam.matrixWorld)); m.uniforms.uBas.value.copy(m.uniforms.uCen.value).add(AN); m.uniformsNeedUpdate = true; };
  function malha(geo, n, m0) {
    const m = new THREE.InstancedMesh(geo, m0 || mat, n);
    m.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    const cor = new THREE.InstancedBufferAttribute(new Float32Array(n * 3), 3); cor.setUsage(THREE.DynamicDrawUsage);
    geo.setAttribute('aCor', cor); m.count = 0; m.frustumCulled = false; scene.add(m); if (!m0 || m0 === matP) m.userData.muda = ['uCen', 'uBas', 'uPin']; /* o que muda de uma peça para outra: o resto do material é igual, e a placa repete o desenho gravado (webgpu.js) */ m.onBeforeRender = m0 === matP ? (r, sc, cam, g, mt) => { if (mt.uniforms && mt.uniforms.uPin) mt.uniforms.uPin.value = m.userData.pin || 0; relC(r, sc, cam, g, mt); } : relC; return { m, cor, n, k: 0, sm: new Float32Array(n * 16), sc: new Float32Array(n * 3) };
  }
  // SOMBRA PERTO DA NAVE: o mapa cobre só ~380 u, mas desenhava a floresta e a cidade inteiras a cada quadro (milhões de triângulos fora do mapa).
  // Cada tipo ganha uma gêmea (camada 4) só com as peças que podem cair no mapa, escolhidas de novo quando a câmera anda, o Sol gira ou o lote muda. A sombra é a mesma
  const gemeas = [], sD = V(), sP = V(), FOLGA_S = 40;
  function fazSombra(g) {
    g.m.layers.enable(5); const G = g.m.geometry, geo = new THREE.BufferGeometry(); for (const k in G.attributes) if (k !== 'aCor') geo.setAttribute(k, G.attributes[k]); geo.setIndex(G.index);
    const m = new THREE.InstancedMesh(geo, g.m.material, 0), t = { g, m, n: 0, v: -1, p: V(1e30, 0, 0), s: V(), r: 0, cor: null }; if (!G.boundingSphere) G.computeBoundingSphere(); t.r = G.boundingSphere.center.length() + G.boundingSphere.radius;
    m.count = 0; m.visible = false; m.frustumCulled = false; m.layers.set(4); m.onBeforeRender = relC; scene.add(m); gemeas.push(t);
  }
  function sombrear(cam, sol, E, Z) { // E: meio lado do mapa · Z: alcance na direção do Sol
    for (const t of gemeas) {
      const { g, m } = t, o = g.m; m.visible = false; if (!o.visible || !o.count) continue; sP.copy(cam).sub(o.position); m.position.copy(o.position); const v = o.instanceMatrix.version;
      if (v !== t.v || sP.distanceToSquared(t.p) > FOLGA_S * FOLGA_S || sol.dot(t.s) < .99999) {
        t.v = v; t.p.copy(sP); t.s.copy(sol); const A = o.instanceMatrix.array, C = g.cor.array, L = E * 1.92 + FOLGA_S, l = []; // 1,92: a diagonal do quadro, que ainda vai meio lado à frente
        for (let i = 0; i < o.count; i++) { const j = i * 16, x = A[j + 12] - sP.x, y = A[j + 13] - sP.y, z = A[j + 14] - sP.z, d2 = x * x + y * y + z * z;
          const r = t.r * Math.sqrt(Math.max(A[j] ** 2 + A[j + 1] ** 2 + A[j + 2] ** 2, A[j + 4] ** 2 + A[j + 5] ** 2 + A[j + 6] ** 2, A[j + 8] ** 2 + A[j + 9] ** 2 + A[j + 10] ** 2)), k = x * sol.x + y * sol.y + z * sol.z; if (Math.abs(k) < Z + FOLGA_S + r + 10 && d2 - k * k < (L + r + 10) ** 2) l.push(i); }
        if (l.length > t.n) { t.n = Math.min(g.n, Math.ceil(l.length * 1.5) + 8); m.dispose(); m.instanceMatrix = new THREE.InstancedBufferAttribute(new Float32Array(t.n * 16), 16); m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); t.cor = new THREE.InstancedBufferAttribute(new Float32Array(t.n * 3), 3); t.cor.setUsage(THREE.DynamicDrawUsage); m.geometry.setAttribute('aCor', t.cor); }
        l.forEach((i, q) => { m.instanceMatrix.array.set(A.subarray(i * 16, i * 16 + 16), q * 16); t.cor.array.set(C.subarray(i * 3, i * 3 + 3), q * 3); }); m.count = l.length; if (l.length) m.instanceMatrix.needsUpdate = t.cor.needsUpdate = true;
      }
      if (m.count) { m.visible = true; m.updateMatrixWorld(); }
    }
  }
  const pinhos = malha(gPinho, MAXI), copas = malha(gCopa0, MAXI), pedras = malha(gPedra, MAXR), predios = malha(gPredio, MAXB, matP), casas = malha(gCasa, MAXC, matP);
  // cx: caixa de batida (largura, altura, fundo) para a escala 1
  const placas = malha(gPlaca(), 60, matP), porticos = malha(gPortico(), 24, matP), radares = malha(gRadar(), 24, matP), portais = malha(gPortal(), 24, matP), canteiros = malha(gCanteiro(), 8, matP), postosG = malha(gPosto(), 10, matP), pedagios = malha(gPedagio(), 4, matP), canos = malha(gCano(), 460, matP), pilares = malha(junta([[cx_(0, 0, 0, 1.6, .94, 1.2), 5], [cx_(0, .92, 0, 4, .08, 1.6), 5]]), 240, matP), pontesD = malha(gPonteD(), 320, matP), subest = malha(gSubest(), 8, matP), usinas = malha(gUsina(), 6, matP), obrasP = malha(gObraP(), 24, matP), VIAS = [placas, porticos, radares, portais, canteiros, postosG, pedagios, canos, pilares, pontesD, subest, usinas, obrasP]; obrasP.cx = [24, 42, 20];
  // PALMEIRA: tronco curvo com anéis e dez folhas arqueadas · ICEBERG: bloco facetado com ponta, a maior parte debaixo da água
  const gPalma = () => { const p = [], T = 9; for (let k = 0; k < 5; k++) { const g = new THREE.CylinderGeometry(.2 - k * .018, .25 - k * .018, T / 5 + .1, 6), a = k / 5; g.rotateZ(-a * .22); g.translate(a * a * 1.5, (k + .5) * T / 5, 0); p.push([g, 0]); }
    for (let k = 0; k < 10; k++) { const w = k * .6283, c = k & 1 ? .15 : .42; let y = T, r = 0; for (let q = 0; q < 3; q++) { const inc = c - q * .55, l = 1.55, g = new THREE.ConeGeometry(q === 2 ? .42 : .5, l * 1.25, 4); g.scale(1, 1, .16); if (q < 2) g.rotateX(Math.PI); g.rotateX(Math.PI / 2 - inc); if (q === 2) { /* a ponta afina para fora */ } g.translate(0, y + Math.sin(inc) * l / 2, r + Math.cos(inc) * l / 2); y += Math.sin(inc) * l; r += Math.cos(inc) * l; g.rotateY(w); g.translate(1.25, 0, 0); p.push([g, 1]); } } return junta(p); };
  const gGelo = () => { const l = []; for (const [x, z, r, h, s] of [[0, 0, 9, 1.15, 1], [7, 3, 6, .7, 4], [-6, 5, 5, .5, 7], [3, -5, 5, 1.5, 2]]) { const g = new THREE.IcosahedronGeometry(r, 1), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const a = p.getX(i), b = p.getY(i), c = p.getZ(i), k = 1 + .22 * Math.sin(a * .7 + s) * Math.cos(c * .6 + b * .5 + s); p.setXYZ(i, a * k, Math.min(b * k * h, r * h * .72 + a * .22), c * k); } g.translate(x, 0, z); l.push([g, 2]); } return junta(l); };
  const palmas = malha(gPalma(), Math.round(MAXI * .5)), gelos = malha(gGelo(), 160), cebolas = malha(gCebolas(), 30, matP);
  const igrejas = malha(gIgreja(), 40, matP), moinhos = malha(gMoinho(), 40, matP), caixas = malha(gCaixaA(), 40, matP), silos = malha(gSilo(), 60, matP), eolicas = malha(gEolica(), 60, matP), galpoes = malha(gGalpao(), 260, matP), pontesT = malha(gPonte(), 420, matP), torresP = malha(gTorreP(), 16, matP), pontesF = malha(gPonteF(), 220, matP), barragens = malha(gBarragem(), 80, matP), postesE = malha(gPosteE(), 170, matP), fios = malha(gFios(), 170, matP), barcos = malha(gBarco(), 40, matP), vagoes = malha(gVagao(), 14, matP), matas = malha(gMataG(), QT < 1 ? 1300 : QT > 1 ? 6000 : 3000), escadas = malha(gEscada(), lite ? 120 : 500, matP), filas = malha(gFila(), QT < 1 ? 1000 : QT > 1 ? 4500 : 2200, matP), fabricas = malha(gFabrica(), 60, matP), estadios = malha(gEstadio(), 6, matP), piscinas = malha(gPiscina(), lite ? 160 : 600, matP); galpoes.m.userData.pin = fabricas.m.userData.pin = 2; silos.m.userData.pin = caixas.m.userData.pin = 3; filas.cx = [27, 6.5, 10]; fabricas.cx = [84, 15, 56]; estadios.cx = [130, 17, 90]; predios.cx = casas.cx = [1, 1, 1]; escadas.cx = [.9, .94, .9]; igrejas.cx = [6, 12, 16]; moinhos.cx = [6, 13, 6]; caixas.cx = [6.6, 18, 6.6]; silos.cx = [4.8, 11, 4.8]; galpoes.cx = [1, 1, 1]; postesE.cx = [3, 54, 3]; eolicas.cx = [.6, 9.8, .6];
  // ultra: árvores detalhadas até ~1150 u; além disso, a versão simples (mesma cor e tamanho, ~1/8 dos triângulos)
  // PINHEIRO DA NEVE: tronco à mostra e galhos ralos e tortos, como os que o vento da serra deixa. De longe vira o pinheiro simples
  const gNevado = () => { let s = 37; const rd = () => (s = s * 16807 % 2147483647) / 2147483647, p = [[tronco(.36, 12.4), 0]]; for (let k = 0; k < (U ? 26 : 15); k++) { const f = k / (U ? 26 : 15), y = 2.6 + f * 9.6, w = k * 2.4 + rd(), l = (4.8 - f * 3.7) * (.6 + rd() * .6), g = new THREE.ConeGeometry(.8 + l * .24, l, 5); g.scale(1, 1, .4); g.rotateX(Math.PI / 2); g.rotateX(.12 + rd() * .3); g.translate(0, 0, l * .5); g.rotateY(w); g.translate(0, y, 0); p.push([g, 1]); } const g = new THREE.ConeGeometry(.55, 2, 5); g.translate(.1, 12.6, 0); p.push([g, 1]); return junta(p); };
  const nevados = malha(gNevado(), Math.round(MAXI * .4));
  const simples = (r, h, y, c) => junta(c ? [[tronco(.42, 4.6), 0], [bola(3.3, 6.5, 1, .95), 1]] : [[tronco(.32, 3), 0], [(() => { const g = new THREE.ConeGeometry(r, h, 6, 1, true); g.translate(0, y + h / 2, 0); return g; })(), 1]]);
  const pinhosL = U ? malha(simples(2.5, 10, 1.7, false), MAXI) : pinhos, copasL = U ? malha(simples(0, 0, 0, true), MAXI) : copas;
  // ---------- ultra: luzes da noite — postes, torres de TV, faróis na costa, antenas e holofotes ----------
  const tubo = (r0, r1, h, x, y, z, n = 5) => { const g = new THREE.CylinderGeometry(r1, r0, h, n, 1, true); g.translate(x, y + h / 2, z); return g; }, cubo = (x, y, z, a, b, c) => { const g = new THREE.BoxGeometry(a, b, c); g.translate(x, y, z); return g; };
  const esf = (r, y) => { const g = new THREE.IcosahedronGeometry(r, 1); g.translate(0, y, 0); return g; };
  // partes: 0 metal · 1 luz vermelha que pisca · 2 lâmpada quente · 4 faixa branca · 5 clarão branco curto · 6 pintura na cor da peça (listra do farol)
  const barra = (a, b, r) => { const d = b.clone().sub(a), g = new THREE.CylinderGeometry(r, r, d.length(), 4, 1, true); g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), d.clone().normalize())); g.translate((a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2); return g; };
  const gTorre = () => { const l = [], H = 74, c = (i, y) => { const w = 4.6 * Math.pow(1 - y / H, 1.5) + .45, a = i * Math.PI / 2 + .785; return V(Math.cos(a) * w, y, Math.sin(a) * w); }, ys = [-2, 9, 19, 28, 36, 44, 51, 58];
    for (let k = 0; k < ys.length - 1; k++) for (let i = 0; i < 4; i++) { const y0 = Math.max(0, ys[k]), y1 = ys[k + 1]; l.push([barra(c(i, y0).setY(ys[k]), c(i, y1), .22), k % 2 ? 4 : 0], [barra(c(i, y1), c(i + 1, y1), .13), 0], [barra(c(i, y0), c(i + 1, y1), .1), k % 2 ? 4 : 0]); }
    l.push([tubo(.45, .12, 18, 0, 57, 0), 4], [tubo(1.6, 1.6, 1.2, 0, 52, 0, 8), 0], [esf(.75, 75.4), 1], [esf(.5, 76.8), 5]); for (const y of [28, 51]) for (let i = 0; i < 4; i++) { const p = c(i, y), g = new THREE.IcosahedronGeometry(.5, 0); g.translate(p.x, p.y, p.z); l.push([g, 1]); } return junta(l); };
  const matL = new THREE.ShaderMaterial({ side: THREE.DoubleSide, uniforms: Object.assign(uni(), { uT: Planetas.uT, uArv: { value: 0 }, ...Vento.u, ...Ancora.u }), vertexShader: VS, fragmentShader: `precision highp float;${Massa.GLSL}uniform vec3 uSol,uHaze,uCen;uniform float uHazeK,uBrL,uT;varying vec3 vN,vW,vC,vL,vNo;varying float vP,vH;flat varying float vS;
void main(){vec3 N=normalize(vN),col=vP>3.5&&vP<4.5?vec3(.82):vC;${LUZ}
float nz=smoothstep(.1,.7,night),f=fract(uT*.00055+vS*7.);if(vP>.5&&vP<1.5)c=vec3(1.,.09,.05)*(.25+3.4*mix(.25,1.,nz)*smoothstep(0.,.08,f)*smoothstep(.55,.3,f));else if(vP>1.5&&vP<2.5)c=mix(vec3(.75,.74,.7)*(.3+dia),vec3(1.,.74,.4)*3.2,nz);else if(vP>4.5&&vP<5.5)c=vec3(1.)*(.2+5.*step(fract(uT*.0008+vS*3.),.05));
else c+=col*vec3(1.,.72,.4)*.1*nz;${BRUMA}gl_FragColor=vec4(c,1.);}` });
  const postes = U && malha(junta([[tubo(.09, .06, 5.6, 0, -.6, 0, 4), 0], [cubo(0, 5, .75, .08, .08, 1.5), 0], [cubo(0, 4.93, 1.45, .3, .1, .62), 2]]), 7000, matL);
  // POSTES DA RODOVIA, em todos os níveis: braço para a pista (-x); na duplicada, no canteiro, com dois braços. A luz no chão é de campos.js (rdP); em ponte e viaduto o tabuleiro ganha a própria mancha (clarP)
  const bracoR = s => [[cubo(s * 1.9, 12.75, 0, 3.8, .16, .16), 0], [cubo(s * 4, 12.7, 0, 1.5, .24, .62), 0], [cubo(s * 4, 12.55, 0, 1.3, .1, .5), 2]];
  const postesR = malha(junta([[tubo(.2, .11, 13.9, 0, -1, 0, 5), 0], ...bracoR(-1)]), 420, matL), postesR2 = malha(junta([[tubo(.22, .12, 13.9, 0, -1, 0, 5), 0], ...bracoR(-1), ...bracoR(1)]), 260, matL);
  const matC = new THREE.ShaderMaterial({ side: THREE.DoubleSide, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor, uniforms: { uSol: Planetas.uSol, uCen: { value: V() }, uBas: { value: V() }, uOff },
    vertexShader: `attribute float aParte;attribute vec3 aCor;uniform vec3 uCen,uBas;varying vec2 v;varying vec3 vW;varying float vX,vT;${CRESCE}void main(){bool fio;float kc=cresce(fio);if(kc<.004){gl_Position=vec4(2.,2.,2.,1.);return;}v=vec2(position.x*12.,position.z*80.);vX=aCor.x;vT=kc;vec4 w=instanceMatrix*vec4(position,1.);w.w=1.;vW=w.xyz+uBas;gl_Position=projectionMatrix*modelViewMatrix*w;}`,
    fragmentShader: `precision highp float;uniform vec3 uSol,uCen;varying vec2 v;varying vec3 vW;varying float vX,vT;void main(){float nz=1.-smoothstep(-.12,0.,dot(normalize(vW-uCen),normalize(uSol)));if(nz<.01)discard;vec2 p=vX>.75?vec2(abs(v.x)*1.75-6.,v.y):vec2(v.x-(vX>.25?8.4:-8.4),v.y);float I=1./pow(1.+dot(p,p)/200.,2.)*smoothstep(40.,30.,abs(v.y));gl_FragColor=vec4(vec3(.3,.21,.115)*I*nz*vT*1.9,0.);}` });
  const clarP = malha((() => { const g = new THREE.PlaneGeometry(2, 1); g.rotateX(-Math.PI / 2); g.setAttribute('aParte', new THREE.Float32BufferAttribute(new Float32Array(4), 1)); return g; })(), 160, matC); clarP.m.renderOrder = 3;
  const torresTV = U && malha(gTorre(), 60, matL), antenas = U && malha(junta([[tubo(.22, .06, 11, 0, 0, 0, 4), 4], [tubo(.8, .8, .5, 0, 5, 0, 6), 0], [esf(.36, 11.2), 1]]), 700, matL);
  const farois = U && malha(junta([[tubo(2.5, 1.7, 7, 0, -1.5, 0, 12), 4], [tubo(1.95, 1.75, 5, 0, 5.5, 0, 12), 6], [tubo(1.75, 1.55, 5, 0, 10.5, 0, 12), 4], [tubo(1.55, 1.35, 5, 0, 15.5, 0, 12), 6], [tubo(2.1, 2.1, .4, 0, 20.5, 0, 12), 0], [tubo(1.05, 1.05, 2.1, 0, 20.9, 0, 8), 2], [(() => { const g = new THREE.ConeGeometry(1.4, 1.3, 10); g.translate(0, 23.6, 0); return g; })(), 6]]), 160, matL);
  // feixes de luz no ar: cone macio somado à cena; 1 = farol (dois lados, girando), 2 = holofote (balança devagar)
  const cone2 = (tipo, L, r) => { const g = new THREE.LatheGeometry(tipo === 1 ? [[r, -L], [.7, -1], [.7, 1], [r, L]].map(p => new THREE.Vector2(...p)) : [[.6, 0], [r, L]].map(p => new THREE.Vector2(...p)), 24); if (tipo === 1) g.rotateX(Math.PI / 2); g.setAttribute('aParte', new THREE.Float32BufferAttribute(new Float32Array(g.attributes.position.count).fill(tipo), 1)); return g; };
  const matF = !U ? null : new THREE.ShaderMaterial({ side: THREE.DoubleSide, transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor, uniforms: { uT: Planetas.uT, uSol: Planetas.uSol, uCen: { value: V() }, uBas: { value: V() }, uOff, uVl: { value: 0 } }, // uVl: a luz com volume (luzar.js) está ligada, e o cone pintado cede lugar a ela perto da câmera
    vertexShader: `attribute float aParte;attribute vec3 aCor;uniform vec3 uCen,uBas;uniform float uT;varying vec3 vN,vW,vC;varying float vA;${CRESCE}void main(){bool fio;float kc=cresce(fio);vec3 p=position,n=normal;float f=instanceMatrix[3].x*.7+instanceMatrix[3].z;vA=length(p)/(aParte<1.5?420.:380.);vC=aCor*kc;
float a=aParte<1.5?uT*.0006+f:sin(uT*.00023+f)*.42,b=aParte<1.5?0.:sin(uT*.00031+f*2.)*.42;mat3 R1=aParte<1.5?mat3(cos(a),0.,-sin(a),0.,1.,0.,sin(a),0.,cos(a)):mat3(cos(a),sin(a),0.,-sin(a),cos(a),0.,0.,0.,1.)*mat3(1.,0.,0.,0.,cos(b),sin(b),0.,-sin(b),cos(b));p=R1*p;n=R1*n;if(aParte<1.5)p.y+=21.9;
vec4 w=instanceMatrix*vec4(p,1.);w.w=1.;vW=w.xyz+uBas;vN=mat3(instanceMatrix)*n;gl_Position=projectionMatrix*modelViewMatrix*w;}`,
    fragmentShader: `precision highp float;uniform vec3 uSol,uCen;uniform float uVl;varying vec3 vN,vW,vC;varying float vA;void main(){vec3 V=normalize(-vW);float nz=1.-smoothstep(-.12,.06,dot(normalize(vW-uCen),normalize(uSol)));float d=pow(abs(dot(normalize(vN),V)),2.2);
gl_FragColor=vec4(vC*d*pow(1.-min(vA,1.),1.7)*nz*.34*(1.-uVl*.6*smoothstep(3200.,1200.,length(vW)))*smoothstep(2.,30.,length(vW)),0.);}` });
  const feixes = U && malha(cone2(1, 420, 17), 160, matF), holofotes = U && malha(cone2(2, 380, 13), 60, matF); if (U) feixes.m.renderOrder = holofotes.m.renderOrder = 4;
  const todas = U ? [pinhos, copas, pedras, predios, casas, pinhosL, copasL, postes, torresTV, antenas, farois, feixes, holofotes, igrejas, moinhos, caixas, silos, eolicas, galpoes, pontesT, torresP, pontesF, barragens, postesE, fios, barcos, matas, escadas, filas, fabricas, estadios, piscinas] : [pinhos, copas, pedras, predios, casas, igrejas, moinhos, caixas, silos, eolicas, galpoes, pontesT, torresP, pontesF, barragens, postesE, fios, barcos, matas, escadas, filas, fabricas, estadios, piscinas];
  todas.push(postesR, postesR2, clarP, nevados, palmas, gelos, cebolas, ...VIAS); for (const g of todas) { if (U) g.m.layers.set(1); if (SombraU.on && g !== feixes && g !== holofotes) fazSombra(g); } // o reflexo da nave (câmera cúbica) não precisa redesenhar a floresta

  // sorteio determinístico por célula
  const hsh = (a, b, c, s) => { let n = Math.imul(a | 0, 374761393) + Math.imul(b | 0, 668265263) + Math.imul(c | 0, 1274126177) + Math.imul(s, 362437) | 0; n = Math.imul(n ^ (n >>> 13), 1274126177); return ((n ^ (n >>> 16)) >>> 0) / 4294967296; };
  const o3 = new THREE.Object3D(), up = V(), qa = new THREE.Quaternion(), qy = new THREE.Quaternion(), Y = V(0, 1, 0), tc = new THREE.Color();
  const centro = V(1e9, 0, 0), CEN = V(), cLocal = V(), tmp = V(), ta = V(), tb = V();
  // M: o mundo da vez { campo, alt, cor, sol, S }. Terra por padrão; nos outros, os campos e as cores saem de mundos.js
  let R = 1, KQ = 1; const TERRA = { terra: true, campo: Planetas.campoTerra, alt: Planetas.alturaMalha, sol: Planetas.uSol, S: null }; let M = TERRA; const chaos = new WeakMap();

  // cor do chão (a mesma conta do shader da Terra, sem o ruído fino): a copa é um tom mais escuro dela
  const sst = (a, b, x) => { const t = Utils.clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
  const mixC = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
  const TROP = [.12, .4, .14], TEMP = [.3, .54, .2], TAI = [.15, .32, .2], TUN = [.5, .5, .4], SAV = [.64, .6, .3], DES = [.88, .73, .46];
  function corChao(lat, u) {
    let verde = mixC(TROP, TEMP, sst(.12, .42, lat)); verde = mixC(verde, TAI, sst(.5, .64, lat)); verde = mixC(verde, TUN, sst(.66, .78, lat)); if (U) { const m = (verde[0] + verde[1] + verde[2]) * .4; verde = mixC(verde, [m * 1.15, m * 1.12, m * .62], .3); } // ultra: verde menos puro (igual ao chão em planetas.js)
    let arido = mixC(DES, SAV, sst(.32, .52, lat)); arido = mixC(arido, TUN, sst(.6, .74, lat));
    return mixC(verde, arido, sst(.45, .72, u));
  }
  const IPES = [[1.25, .86, .14], [1.18, .5, .8], [.78, .46, 1.1]], OUTONO = [[1.15, .42, .12], [1.2, .74, .16], [.95, .24, .14]];
  TERRA.cor = corChao;
  // chão de um mundo qualquer (para plantas, grama e pedras); null se não tem relevo próprio
  function chao(c) {
    if (!c || c.nome === 'Terra') return TERRA; const rel = c.mesh.userData && c.mesh.userData.rel; if (!rel || rel.nivel !== 2) return null; let m = chaos.get(rel); if (m) return m;
    const S = rel.S, p = S.pal, mU = c.mesh.material.uniforms; m = { terra: false, S, sol: mU.uSol, campo: (x, y, z) => Planetas.campoDe(rel, x, y, z), alt: (x, y, z) => Planetas.alturaDe(rel, x, y, z),
      cor: (lat, u) => mixC(mixC(mixC(mixC(p[0], p[1], sst(.12, .42, lat)), p[2], sst(.5, .64, lat)), p[3], sst(.66, .78, lat)), mixC(mixC(p[5], p[4], sst(.32, .52, lat)), p[3], sst(.6, .74, lat)), sst(.45, .72, u)) };
    chaos.set(rel, m); return m;
  }
  // inclinação do chão DESENHADO (mesma conta da rocha no shader): 1 - cos do ângulo entre a normal e o "para cima"
  function inclinacao(nx, ny, nz, m = M) {
    up.set(nx, ny, nz); ta.set(ny, -nx, 0); if (ta.lengthSq() < 1e-6) ta.set(0, nz, -ny); ta.normalize(); tb.crossVectors(up, ta);
    const e = 10 / R, h0 = m.alt(nx, ny, nz);
    const ha = m.alt(nx + ta.x * e, ny + ta.y * e, nz + ta.z * e) - h0, hb = m.alt(nx + tb.x * e, ny + tb.y * e, nz + tb.z * e) - h0;
    return 1 - 1 / Math.sqrt(1 + (ha * ha + hb * hb) / 100);
  }

  let LI = RAIO; // até onde vale a peça que está sendo posta (ver CRESCE)
  // LUGAR DAS CONSTRUÇÕES: a regra é uma só e mora aqui; toda construção passa por ela em poe(). Não fica na água, na estrada nem na pista do aeroporto,
  // não encosta em outra e assenta pelo canto mais baixo (sem vão embaixo); ladeira demais para o tamanho dela, não constrói.
  // regra 2: confere tudo · 1: só reserva o chão (usina na beira do rio, posto, torre da linha: o lugar já foi escolhido por quem põe)
  for (const [q, l] of [[2, [predios, casas, igrejas, moinhos, caixas, silos, eolicas, galpoes, escadas, filas, fabricas, estadios, piscinas, cebolas, obrasP, torresTV, farois]], [1, [subest, usinas, postosG, postesE]]]) for (const g of l) if (g) { g.m.geometry.computeBoundingBox(); const b = g.m.geometry.boundingBox; g.pe = [b.min.x, b.max.x, b.min.z, b.max.z, b.min.y, b.max.y]; g.regra = q; }
  const OCUP = new Map(), TO = 32, eX = V(), eZ = V(), cn = V(), chO = (a, b, c) => Math.imul(a, 73856093) ^ Math.imul(b, 19349663) ^ Math.imul(c, 83492791);
  let URB = 0; // 1 vilarejo: o quarteirão já conferiu estrada e água, falta a ladeira · 2 cidade: chão plano, só falta o vizinho
  const molhado = c => c.v <= .012 || c.rio < .046 || c.lago > -.012;
  const cruza = (a, b) => { for (let k = 0; k < 4; k++) { const q = k < 2 ? a : b, ex = k & 1 ? q.zx : q.xx, ey = k & 1 ? q.zy : q.xy, ez = k & 1 ? q.zz : q.xz, d = (a.x - b.x) * ex + (a.y - b.y) * ey + (a.z - b.z) * ez; if (Math.abs(d) >= (Math.abs(a.xx * ex + a.xy * ey + a.xz * ez) * a.a + Math.abs(a.zx * ex + a.zy * ey + a.zz * ez) * a.c + Math.abs(b.xx * ex + b.xy * ey + b.xz * ez) * b.a + Math.abs(b.zx * ex + b.zy * ey + b.zz * ez) * b.c) * .95) return false; } return true; };
  // devolve quanto afundar a peça, ou -1 se ela não cabe ali. qa já é a rotação dela
  function cabe(g, x, y, z, sx, sy, sz, af) {
    const p = g.pe; eX.set(1, 0, 0).applyQuaternion(qa); eZ.set(0, 0, 1).applyQuaternion(qa); const mx = (p[0] + p[1]) / 2 * sx, mz = (p[2] + p[3]) / 2 * sz, a = (p[1] - p[0]) / 2 * sx, c = (p[3] - p[2]) / 2 * sz, ra = Math.hypot(a, c);
    const o = { x: x * R + eX.x * mx + eZ.x * mz, y: y * R + eX.y * mx + eZ.y * mz, z: z * R + eX.z * mx + eZ.z * mz, a, c, xx: eX.x, xy: eX.y, xz: eX.z, zx: eZ.x, zy: eZ.y, zz: eZ.z, ra };
    const i0 = Math.floor((o.x - ra - 2) / TO), i1 = Math.floor((o.x + ra + 2) / TO), j0 = Math.floor((o.y - ra - 2) / TO), j1 = Math.floor((o.y + ra + 2) / TO), k0 = Math.floor((o.z - ra - 2) / TO), k1 = Math.floor((o.z + ra + 2) / TO);
    if (g.regra === 2) {
      for (let i = i0; i <= i1; i++) for (let j = j0; j <= j1; j++) for (let k = k0; k <= k1; k++) { const l = OCUP.get(chO(i, j, k)); if (l) for (const q of l) if ((q.x - o.x) ** 2 + (q.y - o.y) ** 2 + (q.z - o.z) ** 2 < (q.ra + ra) ** 2 && cruza(o, q)) return -1; }
      if (URB < 2 && M.terra) { let beira = false; if (!URB) { const f = M.campo(x, y, z); if (molhado(f) || f.pista > .02 || naRua(x, y, z, Math.min(ra, 24) + 9)) return -1; beira = f.rio < .1 || f.lago > -.12 || f.v < .04; } const h0 = M.alt(x, y, z); let lo = h0, hi = h0;
        for (let k = 0; k < 4; k++) { const u = k & 1 ? a : -a, v = k & 2 ? c : -c; cn.set(o.x + eX.x * u + eZ.x * v, o.y + eX.y * u + eZ.y * v, o.z + eX.z * u + eZ.z * v).normalize(); if (beira && molhado(M.campo(cn.x, cn.y, cn.z))) return -1; const h = M.alt(cn.x, cn.y, cn.z); lo = Math.min(lo, h); hi = Math.max(hi, h); }
        if (hi - lo > (p[5] - p[4]) * sy * .45) return -1; af = Math.max(af, h0 - lo + p[4] * sy + .2); } }
    for (let i = i0; i <= i1; i++) for (let j = j0; j <= j1; j++) for (let k = k0; k <= k1; k++) { const q = chO(i, j, k), l = OCUP.get(q); l ? l.push(o) : OCUP.set(q, [o]); }
    return af;
  }
  // árvore e pedra não nascem dentro de construção: passe final, para não depender de quem foi posto primeiro
  function* limpaMato() {
    for (const g of new Set([copas, pinhos, copasL, pinhosL, nevados, palmas, pedras])) { let n = 0; for (let i = 0; i < g.k; i++) { if (!(i & 255) && performance.now() > prazo) { yield; prazo = performance.now() + (Telas.preparando ? 22 : BUD); }
      const j = i * 16; cn.set(g.sm[j + 12] + AG.x, g.sm[j + 13] + AG.y, g.sm[j + 14] + AG.z).setLength(R); /* OCUP é medido no nível do mar */ const x = cn.x, y = cn.y, z = cn.z, l = OCUP.get(chO(Math.floor(x / TO), Math.floor(y / TO), Math.floor(z / TO))); let fora = false;
      if (l) for (const q of l) { const a = x - q.x, b = y - q.y, c = z - q.z; if (Math.abs(a * q.xx + b * q.xy + c * q.xz) < q.a + 1.2 && Math.abs(a * q.zx + b * q.zy + c * q.zz) < q.c + 1.2) { fora = true; break; } }
      if (fora) continue; if (n !== i) { g.sm.copyWithin(n * 16, j, j + 16); g.sc.copyWithin(n * 3, i * 3, i * 3 + 3); } n++; } g.k = n; }
  }
  function poe(g, x, y, z, sx, sy, sz, yaw, r, gg, b, afunda) { // true se a peça foi posta
    if (g.k >= g.n) return false;
    up.set(x, y, z); if (sz < 0) { sz = -sz; b1x.negate(); b1z.negate(); } /* virada para o outro lado da rua */ if (yaw === null) qa.setFromRotationMatrix(mB.makeBasis(b1x, up, b1z)); else { qa.setFromUnitVectors(Y, up); qy.setFromAxisAngle(Y, yaw); qa.multiply(qy); }
    if (g.regra && (afunda = cabe(g, x, y, z, sx, sy, sz, afunda)) === -1) return false;
    const h = R + M.alt(x, y, z) - afunda;
    o3.position.set(x * h - AG.x, y * h - AG.y, z * h - AG.z); o3.quaternion.copy(qa); o3.scale.set(sx, sy, sz); o3.updateMatrix();
    o3.matrix.toArray(g.sm, g.k * 16); g.sm[g.k * 16 + 15] = Math.round(LI); g.sc[g.k * 3] = r; g.sc[g.k * 3 + 1] = gg; g.sc[g.k * 3 + 2] = b; g.k++; return true; // grava no rascunho: só vai para a malha visível no fim
  }
  // árvore: perto a detalhada, longe a simples (no Ultra); as duas existem na faixa em que a troca pode cair
  function par(g, gL, dist, ...p) { if (g === gL || LI < RAIO) return poe(g, ...p); if (dist < DET) { LI = DET; poe(g, ...p); } if (dist > DET - 2 * FOLGA) { LI = RAIO + 4096 * DET; poe(gL, ...p); } LI = RAIO; }
  const cG = V(); const com = (l, fn) => { LI = l; fn(); LI = RAIO; };
  const CORES_R = [[.62, .3, .22], [.3, .42, .52], [.36, .46, .32], [.74, .6, .34], [.5, .34, .24]] /* madeira pintada do norte */, CUP = [[.95, .72, .2], [.14, .5, .34], [.16, .34, .68], [.62, .16, .2]], BRANCA = [.95, .95, .94];
  const CORES_V = [[.86, .82, .74], [.8, .68, .5], [.72, .52, .42], [.84, .8, .78], [.6, .66, .66]], mod = (a, n) => (a % n + n) % n; // casas de vilarejo: caiadas, ocre, barro
  const CORES_P = [[.62, .6, .57], [.72, .68, .6], [.48, .5, .53], [.55, .58, .62], [.78, .74, .66], [.4, .42, .46]];
  // CIDADES (cidades.js): bairro a bairro, quarteirão a quarteirão, com a mesma planta pintada no chão (planetas.js)
  const b1x = V(), b1z = V(), mB = new THREE.Matrix4(), CORES_F = [[.62, .36, .26], [.66, .5, .4], [.5, .56, .6], [.74, .62, .4], [.6, .58, .54]];
  function noPlano(ia, ib, ic, sg, b, c) { const r2 = R * R - b * b - c * c; if (r2 <= 0) return false; const a = Math.sqrt(r2); if (a < Math.abs(b) || a < Math.abs(c)) return false; tmp.setComponent(ia, sg * a); tmp.setComponent(ib, b); tmp.setComponent(ic, c); tmp.multiplyScalar(1 / R); return true; }
  function* cidade(ia, ib, ic, sg, ci, cj, c) {
    const Z = Cidades, Q = Z.Q; let tem = 0; // algum povoado nesta quadra grande?
    for (let k = 0; k < 25 && !tem; k++) { const p = Z.lugar(ci, cj, (k % 5 + .5) * Q / 5, ((k / 5 | 0) + .5) * Q / 5); if (noPlano(ia, ib, ic, sg, p[0], p[1]) && Planetas.cidade(tmp.x, tmp.y, tmp.z) > .05) tem = 1; } if (!tem) return;
    const D2 = [[], []], bairro = (id, v) => D2[v][id] || (D2[v][id] = Z.bairro(ci, cj, id, !!v));
    for (const vila of [0, 1]) for (let id = 0; id < 4; id++) for (const B of Z.quadras(bairro(id, vila))) {
      if (performance.now() > prazo) yield;
      URB = vila ? 1 : 2; const D = bairro(id, vila), um = (B.x0 + B.x1) / 2, vm = (B.y0 + B.y1) / 2; let p = Z.local(D, um, vm); const gm = Z.lugar(ci, cj, p[0], p[1]), dq = (gm[0] - c[ib]) ** 2 + (gm[1] - c[ic]) ** 2; if (dq > RAIO * RAIO || !noPlano(ia, ib, ic, sg, gm[0], gm[1])) continue;
      const c0 = Planetas.campoTerra(tmp.x, tmp.y, tmp.z), cid = c0.cid, por = c0.por, u0 = c0.u, lat = Math.abs(tmp.y); if (cid < .25 || !!c0.vila !== !!vila || c0.pista > .02 || inclinacao(tmp.x, tmp.y, tmp.z) > .04) continue;
      const frioC = Mundos.inverno(tmp.x, tmp.y, tmp.z) > .5, molha = c0.rio < .16 || c0.lago > -.3 || c0.v < .07; /* água por perto: confere peça por peça */ const h = k => hsh(B.i, B.j, D.s + ci * 31 + cj * 57, 100 + k), h1 = (B.h & 255) / 255, h2 = (B.h >>> 8 & 255) / 255, longe = dq / (RAIO * RAIO), w = B.x1 - B.x0, d = B.y1 - B.y0, pequena = por < .5, ch = corChao(lat, u0);
      // põe em (u, v) da planta, com a frente virada pela rua. m: folga de que precisa até a avenida
      const em = (u, v, m) => { const q = Z.local(D, u, v), x = q[0], y = q[1]; if (Z.folga(D, x, y) < m) return false; const g = Z.lugar(ci, cj, x, y), b = g[0], cc = g[1]; if (!noPlano(ia, ib, ic, sg, b, cc)) return false; { const X = b + 70 * Math.sin(cc * .000546364) + 20 * Math.sin(cc * .002731819 + 1), Y = cc + 70 * Math.sin(b * .000546364 + 2) + 20 * Math.sin(b * .002731819), e = Campos.ROD, rx = Campos.mod(X + e / 2, e) - e / 2, ry = Campos.mod(Y, e) - e / 2, rf = Campos.mod(X, e) - e / 2; if (Math.min(Math.abs(rx), Math.abs(ry)) < 13 + m || Math.abs(rf) < 9 + m) return false; } if (molha && molhado(M.campo(tmp.x, tmp.y, tmp.z))) return false;
        const q2 = Z.local(D, u + 3, v), g2 = Z.lugar(ci, cj, q2[0], q2[1]); b1x.set(0, 0, 0).setComponent(ib, g2[0] - b).setComponent(ic, g2[1] - cc); b1x.addScaledVector(tmp, -b1x.dot(tmp)).normalize(); b1z.crossVectors(b1x, tmp); return true; };
      const por_ = (g, u, v, m, a, b, e, k, s, af) => em(u, v, m) && poe(g, tmp.x, tmp.y, tmp.z, a, b, e, null, k[0] * s, k[1] * s, k[2] * s, af);
      const arv = (u, v, k, e) => { if (!em(u, v, -1)) return; const t = .6 + h(k) * .2; poe(copas, tmp.x, tmp.y, tmp.z, e, e * (.9 + h(k + 1) * .3), e, h(k + 2) * 6.28, ch[0] * t * .85, ch[1] * t, ch[2] * t * .8, .4); };
      const L1 = RAIO - 45, meio = k => { LI = h(k) < .5 ? RAIO * .632 - 45 : L1; return longe < .38 || LI === L1; }; LI = L1;
      // postes: um de cada lado da rua, a cada `passo`, a `fora` da beira do quarteirão, longe `mg` da esquina, com a lâmpada virada para a rua
      const postear = (passo, fora, mg, aceso) => { LI = 940; for (let s = 0; s < 4; s++) { const a = (s < 2 ? B.x0 : B.y0) + mg, z = (s < 2 ? B.x1 : B.y1) - mg; for (let k = Math.ceil(a / passo - .5); (k + .5) * passo < z; k++) { if (aceso && !aceso(s, k)) continue; const t = (k + .5) * passo, l = s & 1 ? 1 : -1, u = s < 2 ? t : l > 0 ? B.x1 + fora : B.x0 - fora, v = s < 2 ? (l > 0 ? B.y1 + fora : B.y0 - fora) : t; if (!em(u, v, -2.5)) continue; if (s < 2) { if (l < 0) { b1z.negate(); b1x.negate(); } b1z.negate(); b1x.negate(); } else { const x = b1x.clone(); b1x.copy(b1z).multiplyScalar(l); b1z.copy(x).multiplyScalar(l); b1x.crossVectors(tmp, b1z); } poe(postes, tmp.x, tmp.y, tmp.z, 1, 1, 1, null, .3, .31, .33, 0); } } LI = L1; };
      if (vila && U && dq < 9e5) postear(22, -4, 11, (s, k) => (Campos.H(k, s < 2 ? (B.j + (s & 1)) * 2 + 1 : (B.i + (s & 1)) * 2 + 800, 8) & 255) >= 128);
      if (vila) { // VILAREJO: casas soltas à beira da estrada de terra, quintal com árvore atrás, roças no fundo; a capela com o largo dela, um moinho, um celeiro
        const cap = h1 < .16; if (cap) { frioC ? por_(cebolas, B.x0 + 16, B.y0 + 15, 10, .8, .8, .8, CUP[h2 * 3.99 | 0], 1, 0) : por_(igrejas, B.x0 + 16, B.y0 + 14, 9, 1, 1, 1, [.88, .85, .78], 1, 0); arv(B.x0 + 30, B.y0 + 8, 210, 1); arv(B.x0 + 5, B.y0 + 30, 214, .9); }
        if (h2 < .14) por_(moinhos, um, vm, 6, 1, 1, 1, [.9, .88, .8], 1, 0); else if (h2 < .34) { por_(casas, um + 10, vm, 9, 10, 9, 17, [.56, .2, .15], 1, 1); if (h2 < .24) por_(silos, um + 21, vm, 4, 1, 1, 1, [.7, .72, .74], 1, 0); } else if (h2 < .42) por_(caixas, B.x1 - 30, vm, 5, 1, 1, 1, [.62, .7, .74], 1, 0);
        for (const [lado, n] of [[0, w / 22 | 0], [1, w / 22 | 0], [2, (d - 34) / 24 | 0], [3, (d - 34) / 24 | 0]]) for (let k = 0; k < n; k++) { const s = 400 + lado * 90 + k * 8; if (h(s) > .35 + cid * .45) { if (h(s + 1) < .3) { LI = RAIO * .632 - 45; const v = (k + .5) * 22; lado < 2 ? arv(B.x0 + v, lado ? B.y1 - 14 : B.y0 + 14, s + 2, .7 + h(s + 5) * .6) : arv(lado > 2 ? B.x1 - 14 : B.x0 + 14, B.y0 + 17 + v, s + 2, .7 + h(s + 5) * .6); LI = L1; } continue; }
          const rec = 7 + h(s + 2) * 7, v = (k + .5) * (lado < 2 ? 22 : 24) + (h(s + 3) - .5) * 7, U1 = lado < 2 ? B.x0 + v : lado > 2 ? B.x1 - rec : B.x0 + rec, V1 = lado < 2 ? (lado ? B.y1 - rec : B.y0 + rec) : B.y0 + 17 + v; if (cap && U1 < B.x0 + 36 && V1 < B.y0 + 36) continue; const c1 = c0.il === 5 ? BRANCA : (frioC ? CORES_R : CORES_V)[h(s + 4) * 5 | 0];
          if (em(U1, V1, 4)) { const e = h(s + 5), g = h(s + 6) < .35; poe(casas, tmp.x, tmp.y, tmp.z, 5.8 + e * 2.4, 5.4 + h(s + 7) * 1.5, 6.6 + e * 3, null, c1[0] * 1.1, c1[1] * 1.1, c1[2] * 1.1, 1); if (g) { LI = RAIO * .632 - 45; const r2 = rec + 13; lado < 2 ? arv(U1 + 6, lado ? B.y1 - r2 : B.y0 + r2, s + 2, .8) : arv(lado > 2 ? B.x1 - r2 : B.x0 + r2, V1 + 6, s + 2, .8); LI = L1; } } }
        continue; }
      const tp = D.tp, centro = cid * (pequena ? .45 : por < .8 ? .75 : 1);
      if (tp !== 4 && h1 < Z.PRACA * (frioC ? 2 : 1)) { // praça, com a igreja nas cidades pequenas
        const ig = pequena || frioC || h2 < .3; if (ig && frioC) por_(cebolas, um, vm - d * .22, 9, 1.25, 1.35, 1.25, CUP[h2 * 3.99 | 0], 1, 0); else if (ig) por_(igrejas, um, vm - d * .22, 8, 1, 1, 1, [.86, .8, .68], 1, 0); const n = Math.min(14, w * d / 170 | 0); LI = RAIO * .8; for (let k = 0; k < n; k++) { const a = (h(40 + k) - .5) * w * .9, b = (h(60 + k) - .5) * d * .9; if (Math.abs(a) < 3.5 || Math.abs(b) < 3.5 || ig && Math.hypot(a, b + d * .22) < 13) continue; arv(um + a, vm + b, 240 + k * 3, .7 + h(80 + k) * .5); } LI = L1; continue; }
      if ((tp === 1 || tp === 3) && h1 < Z.CAMPO) continue; // campinho
      // calçada arborizada (o bairro rico tem mais; a favela e a indústria, quase nada) e postes nas poças de luz do chão
      const nA = tp === 2 ? 1 : tp === 3 || tp === 4 ? .12 : .5; if (dq < (U ? 1.2e6 : 2.4e5)) { LI = U ? 1060 : 480; const pa = lite ? 21 : 13; for (let s = 0; s < 2; s++) for (let u = B.x0 + 5; u < B.x1 - 3; u += pa) { const k = 700 + s * 60 + (u - B.x0) | 0; if (h(k) < nA * .7) arv(u, s ? B.y1 + 1.6 : B.y0 - 1.6, k + 200, .42 + h(k + 1) * .2); } LI = L1; }
      if (U && dq < 9e5) postear(15.33, 2.1, 0);
      if (tp === 4) { // INDÚSTRIA: fábrica com chaminés, galpões, silos; na cidade pequena, só um galpão ou outro
        const q = [[.74, .76, .78], [.5, .58, .66], [.68, .62, .54], [.58, .3, .24]][h(3) * 4 | 0];
        if (h2 < .07 && por > .6 && w > 130) { por_(estadios, um, vm, 40, 1, 1, 1, [.82, .84, .86], 1, 0); continue; }
        if (pequena ? h2 < .16 : h2 < .42) { por_(fabricas, um, vm, 30, 1, 1, h(5) < .5 ? 1 : -1, q, 1, 0); if (h(6) < .6) for (let k = 0; k < 3; k++) por_(silos, B.x0 + 12 + k * 7, B.y1 - 10, 4, 1.2, 1.1 + h(7 + k) * .3, 1.2, [.74, .75, .76], 1, 0); if (w > 150) por_(galpoes, B.x1 - 22, vm, 24, 26, 10, d * .62, q, 1.05, 2); continue; }
        const n = Math.max(1, w / 58 | 0); for (let k = 0; k < n; k++) for (let j = 0; j < 2; j++) { const s = 20 + k * 9 + j * 5; if (h(s) > (pequena ? .4 : .82)) continue; const a = w / n * (.6 + h(s + 1) * .22), b = d * .5 * (.6 + h(s + 2) * .22), c1 = [[.74, .76, .78], [.5, .58, .66], [.68, .62, .54], [.58, .3, .24], [.8, .78, .72]][h(s + 3) * 5 | 0]; por_(galpoes, B.x0 + (k + .5) * w / n, B.y0 + (j + .5) * d / 2, Math.max(a, b) * .45, a, 8 + h(s + 4) * 7, b, c1, 1, 2); }
        if (h(9) < .3) por_(caixas, B.x0 + 6, B.y0 + 6, 4, 1, 1, 1, [.62, .7, .74], 1, 0); continue; }
      if (tp === 3) { if (longe > .36) continue; /* mais longe, os telhados estão pintados no chão */ // BAIRRO POBRE: casinhas coladas, fileira nas costas de fileira, cada uma de um jeito
        const n = Math.max(1, Math.round(w / 27)), e = w / n / 27; for (let k = 0; k < n; k++) for (let j = 0; j < 2; j++) { const s = 20 + k * 6 + j * 3; if (h(s) > .55 + cid * .6 || longe > .16 && h(s + 1) < .45) continue; LI = h(s + 1) < .45 ? RAIO * .4 : RAIO * .6; por_(filas, B.x0 + (k + .5) * w / n, j ? B.y1 - 6.2 : B.y0 + 6.2, 9, e, .85 + h(s + 2) * (.25 + cid * .5), j ? -1 : 1, CORES_F[h(s + 1) * 5 | 0], 1.1, 1.5); } LI = L1; continue; }
      if (pequena && h2 < .035) { por_(caixas, um, vm, 5, 1, 1, 1, [.62, .7, .74], 1, 0); continue; }
      if (tp === 2) { // BAIRRO RICO: casas grandes e soltas, jardim, piscina no fundo; no meio da metrópole, prédios altos com jardim em volta
        if (centro > .52 && h2 < .45) { for (let k = 0; k < 2; k++) { const s = 20 + k * 6, a = 32 + h(s) * (12 + centro * 55), cp = CORES_P[h(s + 1) * 6 | 0]; por_(predios, um + (k - .5) * w * .5, vm, 11, 17 + h(s + 2) * 4, a, 17, cp, 1.25, 3); } for (let k = 0; k < 8; k++) arv(B.x0 + h(60 + k) * w, vm + (h(70 + k) < .5 ? -1 : 1) * d * .42, 240 + k * 3, .8); continue; }
        const n = Math.max(1, w / 26 | 0); for (let k = 0; k < n; k++) for (let j = 0; j < 2; j++) { const s = 20 + k * 14 + j * 7, U1 = B.x0 + (k + .5) * w / n, sg2 = j ? -1 : 1, V0 = j ? B.y1 : B.y0; if (h(s) > .5 + cid * .7 || !meio(s + 1)) continue; const c1 = [[.88, .86, .82], [.82, .76, .66], [.74, .72, .72]][h(s + 1) * 3 | 0]; por_(casas, U1, V0 + sg2 * (13 + h(s + 2) * 4), 8, 12 + h(s + 3) * 4, 7.6 + h(s + 4) * 2, 11 + h(s + 5) * 3, c1, 1.1, 1.5);
          if (longe < .3) { LI = RAIO * .55; if (h(s + 6) < .55) por_(piscinas, U1 + 3, V0 + sg2 * 26, 5, 1, 1, 1, [.25, .68, .8], 1, 0); arv(U1 - w / n * .4, V0 + sg2 * 9, s + 300, .75 + h(s + 5) * .5); if (!lite) arv(U1 - 6, V0 + sg2 * 28, s + 330, .8 + h(s + 4) * .5); } } LI = L1; continue; }
      // CENTRO e CLASSE MÉDIA: o lote dá para a rua; no centro os prédios se encostam e sobem conforme o tamanho da cidade
      if (tp !== 3 && !pequena && h1 > .11 && h1 < .145 && w > 46) { por_(obrasP, um, vm, 14, 1, 1, 1, h(3) < .5 ? [.95, .72, .1] : [.85, .2, .14], 1, 1); continue; } // prédio em obra, com guindaste
      if (tp === 0 && por >= .5 && cid > .5 && h2 < .16 + cid * .14) { const n = w > 62 ? 2 : 1; for (let k = 0; k < n; k++) { const s = 20 + k * 6, a = por < .8 ? 20 + h(s) * (12 + cid * 38) : 32 + h(s) * (24 + cid * 92), W = Math.min(26, w / n - 6), cp = CORES_P[h(s + 1) * 6 | 0]; if (por >= .8 && a > 55 && h(s + 2) < .4) { por_(escadas, B.x0 + (k + .5) * w / n, vm, W * .6, W, a, W, cp, 1.15, 3); continue; }
          if (!em(B.x0 + (k + .5) * w / n, vm, W * .6)) continue; if (!poe(predios, tmp.x, tmp.y, tmp.z, W - h(s + 3) * 5, a, W - h(s + 4) * 5, null, cp[0] * 1.15, cp[1] * 1.15, cp[2] * 1.15, 3)) continue; if (W > 19 && a > 34 && h(s + 6) < .14) { if (topoG.length < 8) { const u = V(tmp.x, tmp.y, tmp.z).normalize(), n = V(-u.z, 0, u.x).normalize(), q = Math.round(u.x * R / 9) * 31 ^ Math.round(u.z * R / 9) * 17 ^ Math.round(u.y * R / 9); topoG.push({ k: 't' + q, u, n, h: M.alt(u.x, u.y, u.z) + a - 2.4, s: Campos.H(q & 65535, q >> 16 & 65535, 83), sobe: 175 }); } continue; } if (U && a > 38 && h(s + 5) < .6) poe(antenas, tmp.x, tmp.y, tmp.z, 1, .7 + h(s + 5), 1, 0, .4, .4, .42, 3 - a); if (U && a > 60 && h(s + 5) > .8) poe(holofotes, tmp.x, tmp.y, tmp.z, 1, 1, 1, 0, .85, .85, .95, 3 - a); } continue; }
      const com = tp === 0, lote = com ? 15 : 13.5, n = Math.max(1, Math.round(w / lote)), lg = w / n; for (let j = 0; j < 2; j++) for (let k = 0; k < n; k++) { const s = 20 + k * 12 + j * 6; if (h(s) > (com ? .62 : .55) + cid * .45) continue;
        const pr = com ? .25 + centro * .75 : centro > .42 ? (centro - .42) * .9 : pequena && h(s + 1) > .97 ? 1 : 0, predio = h(s + 1) < pr, fu = d / 2 - 1.5, W = predio ? lg * (com ? .96 : .86) : Math.min(11, lg * .78), Dp = Math.min(fu, predio ? 14 + h(s + 2) * 4 : 10 + h(s + 2) * 3), rec = predio && com ? .4 : 1.6 + h(s + 3) * 2.4, V1 = (j ? B.y1 - rec - Dp / 2 : B.y0 + rec + Dp / 2), U1 = B.x0 + (k + .5) * lg; if (!predio && !meio(s + 4)) continue; LI = predio ? L1 : LI;
        if (!em(U1, V1, Math.max(W, Dp) * .5)) continue; const cp = (predio ? CORES_P : CORES_V)[h(s + 5) * (predio ? 6 : 5) | 0];
        if (predio) { const a = 10 + Math.pow(h(s + 4), 1.7) * (pequena ? 7 : por < .8 ? 12 + centro * 24 : 14 + centro * 48); poe(predios, tmp.x, tmp.y, tmp.z, W, a, Dp, null, cp[0] * 1.15, cp[1] * 1.15, cp[2] * 1.15, 3); }
        else poe(casas, tmp.x, tmp.y, tmp.z, W, 5.8 + h(s + 4) * 2.6, Dp, null, cp[0] * 1.08, cp[1] * 1.08, cp[2] * 1.08, 1.5); }
      LI = L1;
    }
  }
  // peça esticada de A a B (posições a partir do centro do mundo): a prumo, na inclinação certa, para as emendas casarem
  const vX = V(), vZ = V(), vC2 = V();
  function vao(g, A, B, sx, sy, r, gg, b, i = g.k, AO = AG) {
    if (i >= g.n) return; vC2.copy(A).add(B).multiplyScalar(.5); up.copy(vC2).normalize(); vZ.copy(B).sub(A); vX.crossVectors(up, vZ).normalize().multiplyScalar(sx); const j = i * 16;
    g.sm.set([vX.x, vX.y, vX.z, 0, up.x * sy, up.y * sy, up.z * sy, 0, vZ.x, vZ.y, vZ.z, 0, vC2.x - AO.x, vC2.y - AO.y, vC2.z - AO.z, -Math.round(LI)], j); g.sc[i * 3] = r; g.sc[i * 3 + 1] = gg; g.sc[i * 3 + 2] = b; if (i === g.k) g.k++;
  }
  let PIS = []; // aeroportos em volta do lote que está sendo feito (gerar). Não usar a lista de planetas.js: ela segue a nave e, ao nascer numa pista, ainda era a do lugar anterior: a torre caía no meio da pista
  // LINHAS DE ENERGIA: torres e os fios entre elas (só onde as duas torres cabem)
  function energia(ia, ib, ic, sg, c) {
    for (const l of Campos.energia(c[ib], c[ic], RAIO)) { let ant = null, cidA = 0; for (const s of l) { let p = null, cd = 0; if (noPlano(ia, ib, ic, sg, s[0], s[1])) cd = Math.abs(M.campo(tmp.x, tmp.y, tmp.z).cid) >= .06 ? 1 : 0;
      if ((s[0] - c[ib]) ** 2 + (s[1] - c[ic]) ** 2 < RAIO * RAIO && noPlano(ia, ib, ic, sg, s[0], s[1])) { const x = tmp.x, y = tmp.y, z = tmp.z, cp = M.campo(x, y, z); if (cp.v > .045 && cp.v < .4 && cp.lago < -.01 && cp.rio > .046 && Math.abs(cp.cid) < .06 && Math.abs(y) < .66 && inclinacao(x, y, z) < .16 && !PIS.some(q => (q.d[0] - x) ** 2 + (q.d[1] - y) ** 2 + (q.d[2] - z) ** 2 < (3500 / R) ** 2)) p = V(x, y, z).multiplyScalar(R + M.alt(x, y, z)); }
      if (p && ant) com(RAIO - 150, () => vao(fios, ant, p, 1, 1, .36, .38, .4)); if (p) { b1x.set(0, 0, 0).setComponent(ib, 1); up.copy(p).normalize(); b1x.addScaledVector(up, -b1x.dot(up)).normalize(); b1z.crossVectors(b1x, up); poe(postesE, up.x, up.y, up.z, 1, 1, 1, null, .62, .64, .67, .5); }
      if (p && cidA || !p && ant && cd) { const q = p || ant; up.copy(q).normalize(); b1x.set(0, 0, 0).setComponent(ib, 1); b1x.addScaledVector(up, -b1x.dot(up)).normalize(); b1z.crossVectors(b1x, up); tmp.copy(up).addScaledVector(b1x, 48 / R).normalize(); const x = tmp.x, y = tmp.y, z = tmp.z; if (inclinacao(x, y, z) < .02 && M.campo(x, y, z).rio > .09 && Math.abs(Campos.em(tmp.getComponent(ib) * R, tmp.getComponent(ic) * R).rod) > 45) { poe(subest, x, y, z, 1, 1, 1, null, .62, .66, .7, 0); LIMPO.push([x, y, z, 42]); } } // a linha chega à cidade por uma subestação
      cidA = cd; ant = p; } }
  }
  // TREM: anda no horário dele, sem ligar para a nave. Onde o trilho some (serra), o vagão está no túnel
  let topo = [], topoG = []; // helipontos no alto dos prédios (o voo é de veiculos.js)
  const PF = [], tremV = []; for (let i = 0; i < 15; i++) tremV.push(V()); let tremOk = false;
  function trem(cLocal) {
    const g = vagoes; g.m.visible = false; if (!M.terra || !tremOk) return; const c = [cLocal.x, cLocal.y, cLocal.z], ax = c.map(Math.abs), ia = ax[0] >= ax[1] && ax[0] >= ax[2] ? 0 : ax[1] >= ax[2] ? 1 : 2, ib = (ia + 1) % 3, ic = (ia + 2) % 3, sg = Math.sign(c[ia]), q = Campos.trem(c[ib], c[ic], Planetas.uT.value, RAIO * 1.3); if (!q) return;
    const N = g.n, vale = []; g.k = 0; for (let i = 0; i <= N; i++) { const t = q.t - q.s * i * 25.5, s = q.em(t); vale[i] = false; if (!noPlano(ia, ib, ic, sg, s[0], s[1])) continue; const x = tmp.x, y = tmp.y, z = tmp.z, f = PF.find(o => o.k === q.k && t > o.a && t < o.z); let h; if (f) h = f.ha + (f.hz - f.ha) * (t - f.a) / (f.z - f.a); else { const cp = M.campo(x, y, z); if (!Campos.passa(cp, Math.abs(y), 0)) continue; h = M.alt(x, y, z) + .2; } vale[i] = true; tremV[i].set(x, y, z).multiplyScalar(R + h); }
    for (let i = 0; i < N; i++) if (vale[i] && vale[i + 1]) { const k = i ? CV[mod(i * 7 + q.k, 4)] : [.86, .3, .1]; vao(g, tremV[i], tremV[i + 1], 1, i ? 1 : 1.12, k[0], k[1], k[2], g.k, AN); }
    if (!g.k) return; g.m.visible = true; g.m.count = g.k; g.m.position.copy(CEN).add(AN); g.m.instanceMatrix.array.set(g.sm.subarray(0, g.k * 16)); g.cor.array.set(g.sc.subarray(0, g.k * 3)); g.m.instanceMatrix.needsUpdate = g.cor.needsUpdate = true;
  }
  const CV = [[.5, .24, .16], [.24, .36, .5], [.6, .58, .52], [.32, .42, .28]];
  // ESTRADAS (Mundos.via): ponte sobre a água, viaduto nos vales, boca de túnel na serra e o que há na beira: placas, radares, obras, postos, pedágio e a adutora
  const LIMPO = [], vA_ = V(), vB_ = V(), vC_ = V(), AMAR = [.96, .7, .08], VERDE = [.04, .36, .17], AZUL = [.08, .24, .52];
  function* estradas(ia, ib, ic, sg, c) {
    const P = 26, f = ia * 2 + (sg > 0 ? 0 : 1), D = Campos.ROD, w0 = c[ib] + 70 * Math.sin(c[ic] * .000546364) + 20 * Math.sin(c[ic] * .002731819 + 1), u0 = c[ic] + 70 * Math.sin(c[ib] * .000546364 + 2) + 20 * Math.sin(c[ib] * .002731819), fora = d => { const x = d[0] * R - c[0], y = d[1] * R - c[1], z = d[2] * R - c[2]; return x * x + y * y + z * z > RAIO * RAIO; };
    for (let e = 0; e < 3; e++) { const pr = e === 1 ? u0 : w0, t0 = e === 1 ? w0 : u0, of = e ? D / 2 : 0;
      for (let n = Math.ceil((pr - RAIO - of) / D); n * D + of <= pr + RAIO; n++) { const tp = Mundos.tipoRua(e, n), L = Mundos.LARG[tp], cano = e === 1 && hsh(mod(n, 22), 5, 0, 811) < .55; const AD = [], ponteEm = t => { for (let k = -2; k < 3; k++) { const m = Mundos.via(f, e, n, t + k * P).m; if (m === 2 || m === 3) return true; } return false; }; /* a ponte avança 2 trechos por cima da estrada: a emenda nunca fica no ar */ let a = null, ini = null, to = null, falta = 0;
        for (let i = Math.floor((t0 - RAIO) / P); i <= (t0 + RAIO) / P; i++) { if (performance.now() > prazo) { yield; prazo = performance.now() + (Telas.preparando ? 22 : BUD); }
          const t = i * P; let q = Mundos.via(f, e, n, t); if (!q.m || fora(q.d)) q = null; const vao_ = q && ponteEm(t), va = a && ponteEm(t - P);
          if (q && a) { vA_.set(...a.d).multiplyScalar(R + a.h + .35); vB_.set(...q.d).multiplyScalar(R + q.h + .35);
            if (vao_ && va) { const pe = Math.min(2.4, Math.max(1, (Math.max(q.h - q.hn, a.h - a.hn) + 4) / 25)); if (e === 2) { vao(pontesF, vA_, vB_, 1, 1, .55, .2, .14); PF.push({ k: n * 10 + 5, a: t - P, z: t, ha: a.h + .35, hz: q.h + .35 }); } else vao(tp === 1 ? pontesD : pontesT, vA_, vB_, tp === 1 ? 1 : L / 11, pe, .93, .72, .16); if (ini && q.m === 2) ini.agua++; }
            if (vao_ && !va) ini = { t, p: vB_.clone(), agua: 0 };
            if (va && !vao_ && ini) { const l = t - P - ini.t; if (e !== 2 && ini.agua * P > 120) vao(torresP, ini.p, vA_, L / 11, Math.min(1.5, l / 200), .93, .72, .16); ini = null; }
            if ((q.m === 4) !== (a.m === 4)) { const s = q.m === 4 ? 1 : -1, B = q.m === 4 ? a : q; vA_.set(...B.d).multiplyScalar(R + B.h); vB_.set(...(s > 0 ? q : a).d).multiplyScalar(R + B.h).sub(vA_).normalize(); vA_.addScaledVector(vB_, -6); vB_.add(vA_); vao(portais, vA_, vB_, (L + 1) / 12, e === 2 ? .8 : 1, .7, .7, .68); }
          } else if (!q) ini = null;
          // POSTES: um a cada 50 u, alternando o lado (a mesma conta de rodovia(), em campos.js). Estrada de terra, túnel e cidade (que tem os dela) ficam sem
          if (q && a && e < 2 && tp !== 2 && q.m !== 4 && a.m !== 4 && Math.abs(q.cid) < .045) { const z = Math.floor(t / 50) * 50, u = (z - t + P) / P, cz = Math.abs(mod(z + D / 4, D / 2) - D / 4);
            if (u > 0 && u <= 1) { const pon = vao_ && va, h = a.h + (q.h - a.h) * u + .35, n1 = e ? 0 : Math.round((z - D / 2) / D), rot = !e && !cz && mod(z, D) > 1 && Math.abs(q.cid) < .03 && !pon && (Mundos.temRua(f, 1, n1, n * D - 90) || Mundos.temRua(f, 1, n1, n * D + 90));
              up.set(...a.d).lerp(vB_.set(...q.d), u).normalize(); vA_.copy(up); b1z.set(...q.d).sub(vB_.set(...a.d)); b1z.addScaledVector(vA_, -b1z.dot(vA_)).normalize(); b1x.crossVectors(vA_, b1z).normalize(); const X = b1x.clone(), Z = b1z.clone();
              if (rot) { for (let k = 0; k < 2; k++) { poe(postesR2, vA_.x, vA_.y, vA_.z, 1.5, 1.35, 1.5, null, .34, .35, .37, 0); b1x.copy(Z); b1z.copy(X).negate(); } }
              else if (cz >= 70) { const s = (mod(z / 50, 2) < .5 ? -1 : 1) * (e ? 1 : -1) * (sg > 0 ? 1 : -1), g = tp === 1 ? postesR2 : postesR; if (tp !== 1) { tmp.copy(vA_).addScaledVector(X, s * (pon ? 11.6 : 12.4) / R).normalize(); b1x.multiplyScalar(s); b1z.multiplyScalar(s); } else tmp.copy(vA_);
                const x = tmp.x, y = tmp.y, w = tmp.z; poe(g, x, y, w, 1, 1, 1, null, .34, .35, .37, pon ? M.alt(x, y, w) - h : 0);
                if (pon) { const i = (q.h - a.h) / P; vC_.copy(vA_).multiplyScalar(R + h + .12 - 40 * i).addScaledVector(Z, -40); vB_.copy(vA_).multiplyScalar(R + h + .12 + 40 * i).addScaledVector(Z, 40); vao(clarP, vC_, vB_, tp === 1 ? 21 : 11.4, 1, tp === 1 ? 1 : s > 0 ? .5 : 0, 0, 0); } } } }
          // beira da pista
          if (q && a && q.m === 1 && a.m === 1) { up.set(...q.d); vA_.set(...a.d); b1z.copy(up).sub(vA_); b1z.addScaledVector(up, -b1z.dot(up)).normalize(); b1x.crossVectors(up, b1z).normalize(); const X = b1x.clone(), Z = b1z.clone(), cr = Math.abs(mod(t + D / 4, D / 2) - D / 4), s = hsh(mod(i, 9731), mod(n, 22), e * 7 + f, 801), s2 = hsh(mod(i, 9731), n, e, 802), ld = s2 < .5 ? 1 : -1;
            const em = (g, x, z, k, a, r) => { tmp.set(...q.d).addScaledVector(X, x / R).addScaledVector(Z, z / R).normalize(); b1x.copy(X).multiplyScalar(k); b1z.copy(Z).multiplyScalar(k); if (r && (inclinacao(tmp.x, tmp.y, tmp.z) > .012 || M.campo(tmp.x, tmp.y, tmp.z).rio < .1 || q.cid > .04)) return; poe(g, tmp.x, tmp.y, tmp.z, 1, 1, 1, null, a[0], a[1], a[2], 0); if (r) LIMPO.push([tmp.x, tmp.y, tmp.z, r]); };
            if (e < 2 && cr > 110 && q.cid < .2) { LI = RAIO - 60;
              if (tp === 1 && s > .985 && q.cid < .03) em(pedagios, 0, 0, 1, AZUL, 30);
              else if (s < .04) em(placas, ld * (L + 4), 0, ld, tp === 2 ? AMAR : VERDE);
              else if (s < .056 && tp !== 2) { const g = porticos, k = g.k; em(g, 0, 0, 1, VERDE); if (g.k > k && tp === 1) for (let j = 0; j < 3; j++) g.sm[k * 16 + j] *= 1.6; }
              else if (s < .075 && tp !== 2) em(radares, ld * (L + 3.5), 0, ld, AMAR);
              else if (s < .084) em(canteiros, ld * (L + 24), 0, -ld, AMAR, 46);
              else if (s < .092 && tp !== 2) em(postosG, ld * (L + 30), 0, ld, s2 < .3 || s2 > .8 ? [.8, .12, .08] : [.06, .42, .24], 34); LI = RAIO; } }
          // linha de alta tensão de cidade em cidade: acompanha a rodovia por cima de rio, vale e morro (pula uma torre onde não há chão firme) e termina na subestação
          if (e < 2 && tp !== 2 && mod(i, 11) === 0) { const v = Mundos.via(f, e, n, t), W = n * D + of - 96, g = v.m ? e ? Campos.lugar(0, 0, t, W) : Campos.lugar(0, 0, W, t) : null; let p = null, fim = !g;
            if (g && noPlano(ia, ib, ic, sg, g[0], g[1]) && !fora([tmp.x, tmp.y, tmp.z])) { const x = tmp.x, y = tmp.y, z = tmp.z, cp = M.campo(x, y, z), cd = Math.abs(cp.cid) >= .06; b1x.set(0, 0, 0).setComponent(e ? ic : ib, 1); b1x.addScaledVector(tmp, -b1x.dot(tmp)).normalize(); b1z.crossVectors(b1x, tmp);
              if (cp.pista > 0 || !longePista(x, y, z) || corredor(x, y, z)) fim = true; else if (cp.v > .02 && cp.lago < -.012 && cp.rio > .046) { p = V(x, y, z).multiplyScalar(R + M.alt(x, y, z)); if (cd) { fim = true; if (to) { if (inclinacao(x, y, z) < .03) { poe(subest, x, y, z, 1, 1, 1, null, .62, .66, .7, 0); LIMPO.push([x, y, z, 42]); } com(RAIO - 150, () => vao(fios, to, p.multiplyScalar(1 - 22 / R), 1, 1, .36, .38, .4)); } p = null; } else { poe(postesE, x, y, z, 1, 1, 1, null, .62, .64, .67, .5); LIMPO.push([x, y, z, 12]); } } } else fim = true;
            if (p && to) com(RAIO - 150, () => vao(fios, to, p, 1, 1, .36, .38, .4)); if (p) { to = p; falta = 0; } else if (fim || ++falta > 2) to = null; }
          // adutora, ao lado da estrada: aqui só se mede o chão (o ponto e o meio do caminho até o próximo)
          if (cano) { let p = null; const cr = Math.abs(mod(t + D / 4, D / 2) - D / 4); if (q && q.m !== 4 && cr > 70) { let g = Campos.lugar(0, 0, t + 13, n * D + of + 64), h2 = -1e9; if (noPlano(ia, ib, ic, sg, g[0], g[1])) h2 = M.alt(tmp.x, tmp.y, tmp.z); g = Campos.lugar(0, 0, t, n * D + of + 64);
              if (noPlano(ia, ib, ic, sg, g[0], g[1])) { const x = tmp.x, y = tmp.y, z = tmp.z, cp = M.campo(x, y, z); if (cp.cid < .2 && !(cp.pista > 0)) { const h = M.alt(x, y, z); p = { d: V(x, y, z), h, g: Math.max(h, h2), agua: cp.v <= .001 || cp.lago > -.005 || cp.rio < .042 }; } else if (AD.length && AD[AD.length - 1] && cp.cid >= .2) AD[AD.length - 1].fim = true; } }
            AD.push(p || (q ? 0 : null)); }
          a = q; }
        // o cano: nunca encosta no chão, muda de altura devagar, passa reto por cima da água e entra na terra onde acaba
        for (let k = 0; k < AD.length; k++) if (AD[k]) { let z = k; while (z + 1 < AD.length && AD[z + 1]) z++; const N = z - k + 1, l = AD.slice(k, z + 1); if (N > 4) {
          l.forEach((p, j) => { p.H = -1e9; for (let m = Math.max(0, j - 14); m <= Math.min(N - 1, j + 14); m++) p.H = Math.max(p.H, l[m].g + 4 - Math.abs(m - j) * 5); });
          for (let j = 0; j < N; j++) if (l[j].agua) { let m = j; while (m + 1 < N && l[m + 1].agua) m++; const A = l[Math.max(0, j - 1)].H, B = l[Math.min(N - 1, m + 1)].H; for (let r = j; r <= m; r++) l[r].H = Math.max(l[r].H, A + (B - A) * (r - j + 1) / (m - j + 2), l[r].g + 9); j = m; }
          if (k && AD[k - 1] === 0) l[0].H = l[0].h - 4; if (AD[z + 1] === 0) l[N - 1].H = l[N - 1].h - 4; LI = RAIO - 60;
          l.forEach((p, j) => { if (j) { vA_.copy(l[j - 1].d).multiplyScalar(R + l[j - 1].H); vB_.copy(p.d).multiplyScalar(R + p.H); vao(canos, vA_, vB_, 1, 1, .3, .5, .66); } if (j & 1 && p.H - p.h > 1.5) { up.copy(p.d); b1z.copy(l[Math.min(N - 1, j + 1)].d).sub(l[j - 1].d); b1z.addScaledVector(up, -b1z.dot(up)).normalize(); b1x.crossVectors(up, b1z).normalize(); poe(pilares, up.x, up.y, up.z, 1, p.H - p.h + 1.2, 1, null, .7, .7, .68, 2.6); }
            if (p.fim) for (const s of [0, 1]) { b1x.set(0, 0, 0).setComponent(ib, 1); b1x.addScaledVector(p.d, -b1x.dot(p.d)).normalize(); tmp.copy(p.d).addScaledVector(b1x, (s * 26 - 13) / R).normalize(); if (M.campo(tmp.x, tmp.y, tmp.z).rio > .06) poe(silos, tmp.x, tmp.y, tmp.z, 4.4, .75, 4.4, 0, .72, .8, .86, 1); } }); LI = RAIO; } k = z; } } }
  }
  // BARRAGENS (campos.js acha os rios). Rio largo ganha hidrelétrica, com linha de energia
  const pA = V(), pB = V();
  function ponte(ia, ib, ic, sg, c) {
    const ver = (b, d) => { if (!noPlano(ia, ib, ic, sg, b, d)) return 2; const cp = M.campo(tmp.x, tmp.y, tmp.z); if (cp.v <= .001) return cp.lago > 0 || cp.v > -.02 ? 0 : 2; if (cp.rio < .041 || cp.lago > -.005) return 0; return Campos.passa(cp, Math.abs(tmp.y), 0) ? 1 : 2; };
    for (const q of Campos.pontes(c[ib], c[ic], RAIO, ver)) {
      const no = t => { const s = q.em(t); return noPlano(ia, ib, ic, sg, s[0], s[1]); }, a = q.a - 8, z = q.z + 8, n = Math.max(2, Math.round((z - a) / 26)); if (!no(a)) continue; const ha = M.alt(tmp.x, tmp.y, tmp.z); pA.copy(tmp); if (inclinacao(pA.x, pA.y, pA.z) > .09 || !no(z) || inclinacao(tmp.x, tmp.y, tmp.z) > .09) continue; const hz = M.alt(tmp.x, tmp.y, tmp.z); if (Math.abs(hz - ha) > (z - a) * (q.tipo ? .05 : .09) || q.tipo === 2 && z - a > 420) continue; // lago não ganha barragem
      if (z - a > 62) { no(a); vA_.copy(tmp).multiplyScalar(R + ha); no(z); vB_.copy(tmp).multiplyScalar(R + hz); const p = tmp.clone(); vao(usinas, vA_, vB_, 1, Math.min(1.5, .7 + (z - a) / 300), .52, .52, .49); up.copy(p); b1z.copy(vB_).sub(vA_).normalize(); b1x.crossVectors(up, b1z).normalize(); const X = b1x.clone(), Z = b1z.clone();
        const lg = (g, x, zz, r) => { tmp.copy(p).addScaledVector(X, x / R).addScaledVector(Z, zz / R).normalize(); const cp = M.campo(tmp.x, tmp.y, tmp.z); if (cp.rio < .055 || cp.lago > -.02 || cp.pista > 0 || !longePista(tmp.x, tmp.y, tmp.z) || corredor(tmp.x, tmp.y, tmp.z)) return null; b1x.copy(X); b1z.copy(Z); poe(g, tmp.x, tmp.y, tmp.z, 1, 1, 1, null, .62, .66, .7, 0); LIMPO.push([tmp.x, tmp.y, tmp.z, r]); return tmp.clone().multiplyScalar(R + M.alt(tmp.x, tmp.y, tmp.z)); };
        lg(subest, 60, 62, 42); let ant = null; for (let k = 0; k < 4; k++) { const t = lg(postesE, 60, 120 + k * 240, 8); if (t && ant) vao(fios, ant, t, 1, 1, .36, .38, .4); ant = t; } continue; }
      const arco = q.tipo ? 0 : Math.min(7, (z - a) * .035), alto = f => ha + (hz - ha) * f + arco * 4 * f * (1 - f) + .35, trecho = (g, f0, f1, sx, sy, r = .93, gg = .72, bb = .16) => { if (!no(a + (z - a) * f0)) return; pA.copy(tmp).multiplyScalar(R + alto(f0)); if (!no(a + (z - a) * f1)) return; pB.copy(tmp).multiplyScalar(R + alto(f1)); vao(g, pA, pB, sx, sy, r, gg, bb); };
      if (q.tipo === 1) PF.push({ k: q.k, a, z, ha: ha + .35, hz: hz + .35 }); const g = [pontesT, pontesF, barragens][q.tipo]; for (let i = 0; i < n; i++) trecho(g, i / n, (i + 1) / n, 1, 1, ...(q.tipo === 1 ? [.55, .2, .14] : []));
      if (!q.tipo && z - a > 130) trecho(torresP, 0, 1, 1, Math.min(1.5, (z - a) / 200)); if (q.tipo === 2) { const f = 14 / (z - a); trecho(galpoes, 0, 2 * f, 26, 17, .7, .7, .68); } // casa de força na margem
    }
  }
  // no caminho de quem pousa e decola (faixa da pista esticada para os dois lados)? Torre e fio não entram
  const corredor = (x, y, z) => PIS.some(q => { const a = (x - q.d[0]) * R, b = (y - q.d[1]) * R, c = (z - q.d[2]) * R; return Math.abs(a * q.h[0] + b * q.h[1] + c * q.h[2]) < 2400 && Math.abs(a * q.s[0] + b * q.s[1] + c * q.s[2]) < 260 && a * a + b * b + c * c < 9e6; });
  const longePista = (x, y, z) => !PIS.some(q => (q.d[0] - x) ** 2 + (q.d[1] - y) ** 2 + (q.d[2] - z) ** 2 < (600 / R) ** 2);
  // SÍTIO de uma quadra cultivada (campos.js): casa, celeiros, silos e as árvores em volta do terreiro
  function sitio(ia, ib, ic, sg, i, j, s0, c) {
    const s = Campos.sitio(i, j); if (!s || (s[0] - c[ib]) ** 2 + (s[1] - c[ic]) ** 2 > RAIO * RAIO || !noPlano(ia, ib, ic, sg, s[0], s[1])) return; const x = tmp.x, y = tmp.y, z = tmp.z, cp = { ...M.campo(x, y, z) }, lat = Math.abs(y);
    if (cp.rio < .1 || !Campos.serve(cp, lat, inclinacao(x, y, z)) || !longePista(x, y, z) || Ambiente.clareira(x, y, z) || Colossos.clareira(x, y, z)) return;
    b1x.set(0, 0, 0).setComponent(ib, 1).addScaledVector(tmp, -tmp.getComponent(ib)).normalize(); b1z.crossVectors(b1x, tmp); const h = k => hsh(i, j, s0, 500 + k), em = (g, ox, oz, l, a, p, yaw, cr, k = 1, af = 1) => { if (noPlano(ia, ib, ic, sg, s[0] + ox, s[1] + oz)) poe(g, tmp.x, tmp.y, tmp.z, l, a, p, yaw, cr[0] * k, cr[1] * k, cr[2] * k, af); };
    em(casas, -14, -12, 9, 8, 11, null, CORES_V[h(1) * 5 | 0], 1.1); em(casas, 14, 8, 13, 11, 22, null, h(2) < .6 ? [.56, .2, .15] : [.62, .62, .6]); if (h(3) < .6) em(casas, -12, 16, 8, 6, 14, null, [.5, .4, .3]); if (h(4) < .5) em(casas, 14, -22, 11, 6, 14, null, [.66, .68, .7]);
    for (let k = 0; k < 1 + h(5) * 3; k++) em(silos, 27, 2 + k * 9, 1, 1, 1, 0, [.7, .72, .74], 1, 0); if (h(6) < .3) em(caixas, -26, 2, 1, 1, 1, 0, [.7, .7, .68], 1, 0);
    const ch = corChao(lat, cp.u), n = lite ? 7 : 14; for (let k = 0; k < n; k++) { const w = (k + h(20 + k) * .7) / n * 6.283, r = 40 + h(40 + k) * 13, e = .9 + h(60 + k) * .8; if (Math.abs(Math.cos(w) + 1) < .06) continue; em(lat > .5 ? pinhos : copas, Math.cos(w) * r, Math.sin(w) * r, e, e, e, h(80 + k) * 6.28, [ch[0] * .85, ch[1], ch[2] * .8], .62 + h(k + 90) * .2, .5); }
  }
  // mata fechada: onde a floresta é densa, cada árvore ganha companheiras menores em volta
  // rodovia fora da terra de cultivo (o capim nascia no asfalto): só onde a estrada existe mesmo
  // o vagão mais perto de o (relativo ao centro da Terra), para o som do trem
  function tremPerto(o, out) { if (!vagoes.m.visible) return 1e9; const m = vagoes.m.instanceMatrix.array; let b = 1e18; for (let i = 0; i < vagoes.m.count; i++) { const j = i * 16, x = m[j + 12] + AN.x, y = m[j + 13] + AN.y, z = m[j + 14] + AN.z, d = (x - o.x) ** 2 + (y - o.y) ** 2 + (z - o.z) ** 2; if (d < b) { b = d; out.set(x, y, z); } } return Math.sqrt(b); }
  const naRua = (x, y, z, folga = 12) => { const a = Math.abs(x), b = Math.abs(y), c = Math.abs(z), q = a >= b && a >= c ? 0 : b >= c ? 1 : 2, B = (q === 0 ? y : q === 1 ? z : x) * R, C = (q === 0 ? z : q === 1 ? x : y) * R; if (Campos.em(B, C).rod >= folga) return false; const D = Campos.ROD, w = B + 70 * Math.sin(C * .000546364) + 20 * Math.sin(C * .002731819 + 1), u = C + 70 * Math.sin(B * .000546364 + 2) + 20 * Math.sin(B * .002731819), f = q * 2 + ((q === 0 ? x : q === 1 ? y : z) > 0 ? 0 : 1), n0 = Math.round(w / D), n1 = Math.round(u / D - .5); return Math.abs(w - n0 * D) < 45 && Mundos.via(f, 0, n0, Math.round(u / 26) * 26).m > 0 || Math.abs(u - n1 * D - D / 2) < 45 && Mundos.via(f, 1, n1, Math.round(w / 26) * 26).m > 0; };
  const naPista = (x, y, z) => { if (!M.terra) return false; const a = Math.abs(x), b = Math.abs(y), c = Math.abs(z), q = a >= b && a >= c ? Campos.em(y * R, z * R) : b >= c ? Campos.em(z * R, x * R) : Campos.em(x * R, y * R); return q.rod < 16; };
  function moita(i, j, s0, nx, ny, nz, mancha, pin, e, alto, ch, k, perto) {
    const n = lite ? mancha > .62 ? 1 : 0 : mancha > .66 ? 3 : mancha > .5 ? 2 : mancha > .38 ? 1 : 0; if (!n) return; const g = pin ? pinhos : copas, gL = pin ? pinhosL : copasL; if ((perto < DET ? g : gL).k > g.n * .92) return;
    for (let q = 0; q < n; q++) {
      const w = (hsh(i, j, s0, 60 + q) + q) * 2.6, d = (6 + 7 * hsh(i, j, s0, 64 + q)) / R; up.set(nx, ny, nz); ta.set(ny, -nx, 0); if (ta.lengthSq() < 1e-6) ta.set(0, nz, -ny); ta.normalize(); tb.crossVectors(up, ta); tmp.set(nx, ny, nz).addScaledVector(ta, Math.cos(w) * d).addScaledVector(tb, Math.sin(w) * d).normalize();
      const x = tmp.x, y = tmp.y, z = tmp.z; if (naPista(x, y, z)) continue; const f = e * (.55 + .4 * hsh(i, j, s0, 68 + q)), t = k * (.88 + .24 * hsh(i, j, s0, 72 + q)); par(g, gL, perto, x, y, z, f, f * alto, f, w * 3, ch[0] * t, ch[1] * t, ch[2] * t, .6 * f); }
  }
  // vegetação dos outros mundos: densidade, forma, tamanho e cor sorteados com o planeta
  function planta(i, j, s0, nx, ny, nz, cp, perto) {
    const S = M.S, lat = Math.abs(ny), hN = cp.v, seco = cp.u, cri = S.flora === 'cristal', sorte = hsh(i, j, s0, 3); if (hN <= .09 || cp.lago > -.03 || cp.rio < .07 || lat + hN * .1 > S.cap - .04) return;
    const mancha = Utils.vn((nx * 61 + ny * 17 + 40) * KQ, (nz * 61 - ny * 23 + 9) * KQ), dens = S.dens * (U ? .38 + 1.1 * mancha * mancha : (lite ? .28 + .87 * mancha : .42 + .95 * mancha)) * (cri ? .45 : 1 - sst(.45, .72, seco) * .9) * (1 - sst(.34, .5, hN)) * (S.flora === 'cogumelo' ? .6 : 1); if (sorte > dens) return;
    const incl = inclinacao(nx, ny, nz); if (!cri && Math.max(sst(.07, .17, incl), sst(.36, .56, hN)) > .35 || incl > .2 || sst(.6, .72, hN + S.neve - incl * .9) > .3) return;
    const h7 = hsh(i, j, s0, 7), v = hsh(i, j, s0, 8), e = (.75 + h7 * h7 * 1.7) * S.tam * (hsh(i, j, s0, 12) > .97 ? 1.8 : 1), a = e * S.alto * (.85 + .3 * hsh(i, j, s0, 9)), yaw = hsh(i, j, s0, 4) * 6.283, mf = Utils.vn((nx * 150 + 7) * KQ, (nz * 150 + ny * 90) * KQ), flor = S.flo && S.flora !== 'pinho' && hsh(i, j, s0, 11) < sst(.5, .72, mf) * .8 + .05, ch = flor ? S.pal[hsh(i, j, s0, 13) < .7 ? 16 : 17].map(q => q * (U ? .8 : 1.35)) : M.cor(lat, seco), k = .66 + v * .3, d = .6 * e;
    if (cri) { const q = S.cristal || S.pal[0], b = 1.15 + v * .7; return poe(cristais(), nx, ny, nz, e * .8, a, e * .8, yaw, q[0] * b, q[1] * b, q[2] * b, d); }
    if (S.flora === 'cogumelo') { const q = v < .3 ? S.pal[2] : S.pal[1], b = 1.05 + v * .5; return poe(cogumelos(), nx, ny, nz, e, a, e, yaw, q[0] * b, q[1] * b, q[2] * b, d); }
    moita(i, j, s0, nx, ny, nz, mancha, S.flora === 'pinho' || !flor && S.flora === 'misto' && lat > .45, e * .8, S.alto, ch, k, perto);
    if (S.flora === 'pinho' || !flor && S.flora === 'misto' && (lat > .45 || hN > .24 || v < .3)) par(pinhos, pinhosL, perto, nx, ny, nz, e, a, e, yaw, ch[0] * k, ch[1] * k, ch[2] * k, d); else par(copas, copasL, perto, nx, ny, nz, e, a, e, yaw, ch[0] * k * 1.1, ch[1] * k * 1.1, ch[2] * k * 1.1, d);
  }
  // formas de fora da Terra: feitas só quando um mundo precisa delas
  let gCo = null, gCr = null; const extra = g => { if (U) g.m.layers.set(1); if (SombraU.on) fazSombra(g); g.m.visible = ativo; g.m.position.copy(CEN).add(AN); todas.push(g); return g; };
  const cogumelos = () => gCo || (gCo = extra(malha(junta([[(() => { const g = new THREE.CylinderGeometry(.42, .7, 7.2, 7); g.translate(0, 3, 0); return g; })(), 0], [(() => { const g = new THREE.SphereGeometry(3.1, 11, 6, 0, 6.2832, 0, 1.75); g.scale(1, .72, 1); g.translate(0, 6.1, 0); return g; })(), 2], [(() => { const g = new THREE.CircleGeometry(3, 11); g.rotateX(Math.PI / 2); g.translate(0, 6.2, 0); return g; })(), 0]]), Math.round(MAXI * .5))));
  const cristais = () => gCr || (gCr = extra(malha(junta([[0, 0, 0, 1], [.5, .3, .9, .62], [-.55, .4, 2.6, .5], [.35, -.55, 4.4, .72]].map(([x, z, r, k]) => { const g = new THREE.CylinderGeometry(.06, .75, 8.5, 5), p = g.attributes.position; for (let q = 0; q < p.count; q++) if (p.getY(q) > 4) p.setY(q, 4.25); g.scale(k, k, k); g.translate(0, 4.2 * k, 0); g.rotateZ(x * .55); g.rotateX(z * .5); g.rotateY(r); g.translate(x * 1.2, -.3, z * 1.2); return [g, 2]; })), Math.round(MAXI * .5))));
  // há mar de verdade a uns 130 do ponto? (planície baixa não conta)
  function beiraMar(ia, ib, ic, sg, pb, pc) { let s = false; for (let k = 0; k < 8 && !s; k++) s = noPlano(ia, ib, ic, sg, pb + Math.cos(k * .785) * 130, pc + Math.sin(k * .785) * 130) && M.campo(tmp.x, tmp.y, tmp.z).v < 0; return s; }
  function* gerar(cx, cy, cz) { // (cx,cy,cz): ponto da superfície (relativo ao centro da Terra) sob a câmera
    topoG = []; for (const g of todas) g.k = 0; AG.copy(Ancora.mundo.A); PF.length = LIMPO.length = 0; OCUP.clear(); URB = 0; cG.set(cx, cy, cz); LI = RAIO; { const l = Math.hypot(cx, cy, cz) || 1; PIS = M.terra ? Mundos.portosPerto(cx / l, cy / l, cz / l, 1) : []; }
    const eixos = [[0, 1, 2], [1, 2, 0], [2, 0, 1]], c = [cx, cy, cz], lim = R / Math.sqrt(3) - RAIO;
    for (const [ia, ib, ic] of eixos) for (const sg of [1, -1]) {
      if (sg * c[ia] < lim) continue; // esta face do cubo não encosta na região
      if (M.terra) { const q = Cidades.Q; for (let i = Math.floor((c[ib] - RAIO - 90) / q); i <= (c[ib] + RAIO + 90) / q; i++) for (let j = Math.floor((c[ic] - RAIO - 90) / q); j <= (c[ic] + RAIO + 90) / q; j++) { URB = 2; for (const _ of cidade(ia, ib, ic, sg, i, j, c)) { yield; prazo = performance.now() + (Telas.preparando ? 22 : BUD); } } URB = 0; LI = RAIO; } // cidades e vilarejos
      if (M.terra) { LI = RAIO - 40; for (const _ of estradas(ia, ib, ic, sg, c)) yield; LI = RAIO - 40; ponte(ia, ib, ic, sg, c); LI = RAIO; energia(ia, ib, ic, sg, c); }
      if (M.terra) { const CQ = Campos.Q, s1 = (ia * 2 + (sg > 0 ? 0 : 1)) * 7919; for (let i = Math.floor((c[ib] - RAIO) / CQ) - 1; i <= (c[ib] + RAIO) / CQ + 1; i++) for (let j = Math.floor((c[ic] - RAIO) / CQ) - 1; j <= (c[ic] + RAIO) / CQ + 1; j++) { if (performance.now() > prazo) { yield; prazo = performance.now() + (Telas.preparando ? 22 : BUD); } LI = RAIO - 60; sitio(ia, ib, ic, sg, i, j, s1, c); LI = RAIO;
        for (const t of Campos.galpoes(i, j)) { if ((t[0] - c[ib]) ** 2 + (t[1] - c[ic]) ** 2 > RAIO * RAIO || !noPlano(ia, ib, ic, sg, t[0], t[1])) continue; const x = tmp.x, y = tmp.y, z = tmp.z, cp = M.campo(x, y, z); if (cp.rio < .1 || !Campos.serve(cp, Math.abs(y), inclinacao(x, y, z)) || !longePista(x, y, z)) continue;
          b1x.set(0, 0, 0).setComponent(ib, 1).addScaledVector(tmp, -tmp.getComponent(ib)).normalize(); b1z.crossVectors(b1x, tmp); const q = [[.74, .76, .78], [.5, .58, .66], [.68, .62, .54], [.58, .3, .24]][t[5] * 4 | 0]; poe(galpoes, x, y, z, t[2], t[4], t[3], null, q[0], q[1], q[2], 2); }
        for (const t of Campos.turbinas(i, j)) { if ((t[0] - c[ib]) ** 2 + (t[1] - c[ic]) ** 2 > RAIO * RAIO || !noPlano(ia, ib, ic, sg, t[0], t[1])) continue; const x = tmp.x, y = tmp.y, z = tmp.z, cp = M.campo(x, y, z); if (cp.rio > .09 && Campos.serve(cp, Math.abs(y), inclinacao(x, y, z)) && !PIS.some(q => (q.d[0] - x) ** 2 + (q.d[1] - y) ** 2 + (q.d[2] - z) ** 2 < (3500 / R) ** 2)) poe(eolicas, x, y, z, 10, 10, 10, .6, .9, .9, .9, 4); } } }
      if (M.terra) { const q = Cabanas.CQ; for (let i = Math.floor((c[ib] - RAIO) / q); i <= (c[ib] + RAIO) / q; i++) for (let j = Math.floor((c[ic] - RAIO) / q); j <= (c[ic] + RAIO) / q; j++) { if (performance.now() > prazo) { yield; prazo = performance.now() + (Telas.preparando ? 22 : BUD); } // casas na montanha (cabanas.js), com o mato aberto em volta
        LI = RAIO; for (const p of Cabanas.da(ia, sg, i, j)) { const [x, y, z] = p.d, e = p.e; if ((x * R - cx) ** 2 + (y * R - cy) ** 2 + (z * R - cz) ** 2 > RAIO * RAIO) continue; poe(casas, x, y, z, 6.8 * e, 6.6 * e, 8.4 * e, p.yaw, p.cor[0] * 1.1, p.cor[1] * 1.1, p.cor[2] * 1.1, 1.1); LIMPO.push([x, y, z, 13]); } } }
      const b0 = Math.floor((c[ib] - RAIO) / CEL), b1 = Math.ceil((c[ib] + RAIO) / CEL), c0 = Math.floor((c[ic] - RAIO) / CEL), c1 = Math.ceil((c[ic] + RAIO) / CEL);
      for (let i = b0; i <= b1; i++) for (let j = c0; j <= c1; j++) {
        if (performance.now() > prazo) { yield; prazo = performance.now() + (Telas.preparando ? 22 : BUD); } // devolve o quadro: a geração é feita em fatias de ~1,5 ms
        const s0 = (ia * 2 + (sg > 0 ? 0 : 1)) * 7919, h1 = hsh(i, j, s0, 1);
        let pb = (i + .1 + .8 * h1) * CEL, pc = (j + .1 + .8 * hsh(i, j, s0, 2)) * CEL; const r2 = R * R - pb * pb - pc * pc;
        if (r2 <= 0) continue;
        const pa = sg * Math.sqrt(r2);
        if (Math.abs(pa) < Math.abs(pb) || Math.abs(pa) < Math.abs(pc)) continue; // o ponto pertence a outra face
        const p = [0, 0, 0]; p[ia] = pa; p[ib] = pb; p[ic] = pc;
        const dx = p[0] - cx, dy = p[1] - cy, dz = p[2] - cz; if (dx * dx + dy * dy + dz * dz > RAIO * RAIO) continue; const dist = Math.sqrt(dx * dx + dy * dy + dz * dz); LI = RAIO;
        let nx = p[0] / R, ny = p[1] / R, nz = p[2] / R; const cp = M.campo(nx, ny, nz); if (cp.pista > .5 || M.terra && (Ambiente.clareira(nx, ny, nz) || Colossos.clareira(nx, ny, nz))) continue; // aeroporto e cenas de ambiente.js: campo aberto
        const cc = cp.vila ? cp.cid > .27 ? 1 : 0 : cp.cid; if (cc > .16) continue; // cidade: os quarteirões vêm depois. O mato chega até a beira do vilarejo
        if (!M.terra) { planta(i, j, s0, nx, ny, nz, cp, dist); continue; }
        if (U && s0 >= 0) { const hr = hsh(i, j, s0, 77); // sozinhos na paisagem: farol na beira do mar, torre de TV nos morros
          if (cp.v > .035 && cp.v < .085 && cp.lago < -.06 && cp.rio > .09 && hr < .003 && cp.cid < .1 && hsh(Math.floor(pb / 1600), Math.floor(pc / 1600), s0, 79) < .5 && beiraMar(ia, ib, ic, sg, pb, pc) ) { if (poe(farois, nx, ny, nz, 1.25, 1.25, 1.25, hr * 900, .75, .12, .1, 0)) poe(feixes, nx, ny, nz, 1.25, 1.25, 1.25, 0, 1, .93, .75, 0); continue; }
          if (cp.v > .16 && cp.v < .5 && hr > .9985 && cp.lago < -.05 && cp.rio > .1) { const e = .8 + hsh(i, j, s0, 78) * .5; poe(torresTV, nx, ny, nz, e, e, e, hr * 9000, .7, .13, .1, 0); continue; } }
        if (M.terra && cp.rio < .02 && cp.v > .03 && cp.v < .3 && hsh(i, j, s0, 90) < (CEL / 420) ** 2 * 5) { // barco ancorado no meio do rio, com a proa na correnteza
          const at = noPlano(ia, ib, ic, sg, pb + 20, pc) ? M.campo(tmp.x, tmp.y, tmp.z).rs : 0, bt = noPlano(ia, ib, ic, sg, pb, pc + 20) ? M.campo(tmp.x, tmp.y, tmp.z).rs : 0, r0 = M.campo(nx, ny, nz).rs, s = hsh(i, j, s0, 91), e = .8 + s * .7, k = [[.85, .85, .82], [.16, .3, .5], [.62, .16, .12], [.2, .42, .34]][s * 4 | 0];
          pA.set(nx, ny, nz).multiplyScalar(R + M.alt(nx, ny, nz)); vZ.set(0, 0, 0); vZ.setComponent(ib, bt - r0); vZ.setComponent(ic, r0 - at); if (vZ.lengthSq() > 1e-12) { up.set(nx, ny, nz); vZ.addScaledVector(up, -vZ.dot(up)).normalize().multiplyScalar(e / 2); pB.copy(pA).add(vZ); pA.sub(vZ); vao(barcos, pA, pB, e, e, k[0], k[1], k[2]); } continue; }
        if (cp.v < -.03) { if (Math.abs(ny) > .69 && hsh(i, j, s0, 96) < (CEL / 420) ** 2 * (cp.fi > .3 ? 1.6 : 2)) { const s = hsh(i, j, s0, 97), e = .7 + s * s * s * 6; poe(gelos, nx, ny, nz, e, e * (.7 + .7 * hsh(i, j, s0, 98)), e, s * 90, .8, .93, 1.04, 0); } continue; } // icebergs nos mares frios
        if (cp.oa > .3 && cp.lago < .0 || cp.il && cp.il < 5 && cp.v < .3) { // palmeiras: beira do oásis e ilhas quentes
          const s = hsh(i, j, s0, 3), beira = cp.oa ? cp.lago > -.35 && cp.lago < -.01 : true, d = cp.oa ? beira ? .95 : 0 : cp.il < 3 ? .5 : cp.v < .11 ? .75 : 0; if (d && cp.v > .032) { if (s < d) { const e = .8 + hsh(i, j, s0, 7) * .6, k = .7 + hsh(i, j, s0, 8) * .4; poe(palmas, nx, ny, nz, e, e * (.85 + .4 * hsh(i, j, s0, 9)), e, hsh(i, j, s0, 4) * 6.283, .2 * k, .42 * k, .13 * k, .3); } continue; } if (cp.oa || cp.il < 3) continue; }
        if (cp.bd > .45 || cp.bl > .45) continue; // dunas: nada cresce
        if (cp.v <= .06 || cp.lago > -.03 || cp.rio < .052) continue; // mar, praia, lago, rio (com margem)
        const hN = cp.v, lat = Math.abs(ny), seco = cp.u, yaw = hsh(i, j, s0, 4) * 6.283; let sorte = hsh(i, j, s0, 3), mata = false, menor = 1;
        if (LIMPO.length && LIMPO.some(q => (q[0] - nx) ** 2 + (q[1] - ny) ** 2 + (q[2] - nz) ** 2 < (q[3] / R) ** 2)) continue; // posto, obra, subestação
        const incl = inclinacao(nx, ny, nz), ca = Campos.serve(cp, lat, incl) ? Campos.em(pb, pc) : null, roca = ca && ca.on; if (cp.rio < .07 && !roca || cp.lago > -2 && (ca || Campos.em(pb, pc)) && Campos.o.rod < 17) continue; // na rodovia, nada
        if (roca) { // chão cultivado: mata na beira do rio e no talhão dela, cerca viva nas divisas, fardos na palha; no resto, quase nada
          if (ca.sitio < 62) continue; const s1 = hsh(i, j, s0, 21);
          if (cp.rio < .083 || ca.t === Campos.MATA && !(ca.estrada && ca.d < 9)) mata = true;
          else if (!ca.estrada && ca.cerca && ca.d < CEL * .6) { if (s1 < .1) continue; pb += ca.db; pc += ca.dc; if (!noPlano(ia, ib, ic, sg, pb, pc)) continue; nx = tmp.x; ny = tmp.y; nz = tmp.z; menor = .72; }
          else if (ca.t === Campos.POMAR) { if (ca.d < 9 || U && s1 > .6) continue; const px = (Math.floor(ca.x / 14) + .5) * 14 - ca.x, py = (Math.floor(ca.y / 14) + .5) * 14 - ca.y; pb += ca.tr ? py : px; pc += ca.tr ? px : py; if (!noPlano(ia, ib, ic, sg, pb, pc)) continue; nx = tmp.x; ny = tmp.y; nz = tmp.z; menor = .5; }
          else if (ca.t === Campos.PALHA && ca.d > 12 && s1 < (lite ? .5 : .3)) { poe(pedras, nx, ny, nz, 1.5, 1.35, 1.5, yaw, .84, .7, .4, .5); continue; }
          else if (!(ca.t === Campos.PASTO && ca.d > 14 && s1 < .035)) continue;
          sorte = 0; } else if (cp.ba > .5 && incl < (cp.il ? .16 : .13)) { mata = true; sorte = 0; } /* Amazônia e ilhas de mata: floresta fechada */ else if (cp.bp > .5) { const mp = Utils.vn((nx * 131 + 7) * KQ, (nz * 131 + ny * 80) * KQ); if (hsh(i, j, s0, 3) > (mp > .6 ? .5 : .06)) continue; sorte = 0; if (hsh(i, j, s0, 6) < .45) { const e = .9 + hsh(i, j, s0, 7) * .5; poe(palmas, nx, ny, nz, e, e * 1.1, e, yaw, .2, .36, .12, .3); continue; } } /* pantanal: campo aberto com ilhas de mata e palmeiras */ else if (Campos.arboriza(cp, lat, incl) && Campos.floresta(pb, pc) > 0) { mata = true; sorte = 0; }
        if (naPista(nx, ny, nz)) { if (M.campo(nx, ny, nz).lago > -2) continue; } // a cerca viva anda até a divisa
        if (mata) { // FLORESTA DENSA: grupos de copas; árvores inteiras só em volta da nave
          const INT = U ? DET + 10 : 330 + FOLGA, inteira = dist < INT && (U || hsh(i, j, s0, 92) < .5), todo = U || hsh(i, j, s0, 95) < .4 /* longe, o chão pintado já faz a mata */; LI = U ? RAIO + 4096 * Math.round(300 + FOLGA) /* no Ultra os grupos dão lugar às árvores */ : todo ? RAIO : RAIO * .62 + FOLGA; if ((todo || dist < LI) && incl < .1 && hN <= .5 && lat <= .66 && (!U || !(i & 1 || j & 1))) { const ch = corChao(lat, seco), v = hsh(i, j, s0, 93), k = .44 + v * .16, frio = sst(.42, .55, lat), e = (U ? 46 : CEL) / 46 * (.98 + v * .2); let r = ch[0] * k * .85, gg = ch[1] * k, b = ch[2] * k * (.8 + .3 * frio); if (lat > .36 && lat < .56 && hsh(i, j, s0, 94) < .08) { const q = OUTONO[v * 3 | 0]; r = r * .45 + q[0] * .27; gg = gg * .45 + q[1] * .27; b = b * .45 + q[2] * .2; } poe(matas, nx, ny, nz, e, .9 + v * .35 + frio * .2, e, yaw, r, gg, b, 1); }
          if (!inteira) continue; LI = INT; }
        else if (cp.v <= .09) continue;
        const rocha = Math.max(sst(.07, .17, incl), sst(.36, .56, hN)), neve = sst(.6, .72, hN - incl * .9);
        if (hN > .5 || lat > .66) { // encosta e vale gelados: pinheiros espalhados, em manchas, até onde a serra ainda deixa
          const mn = Utils.vn((nx * 97 + ny * 31 + 11) * KQ, (nz * 97 - ny * 29 + 5) * KQ), dn = (.2 + 1.9 * mn * mn) * (1 - sst(.74, .92, hN)) * (1 - sst(.1, .2, incl)) * (1 - sst(.76, .82, lat)) * (1 - sst(.5, .75, seco) * .7); if (sorte < dn && !roca) { const v = hsh(i, j, s0, 8), e = .85 + hsh(i, j, s0, 7) * 1.05, b = (.8 + v * .35) * (U ? .52 : 1); par(nevados, pinhosL, dist, nx, ny, nz, e, e * (.8 + hsh(i, j, s0, 9) * .45), e, yaw, .25 * b, .27 * b, (.13 + .05 * v) * b, .5); continue; } }
        if (neve > .3) continue;
        if (!Pbr.GLSL && sorte < rocha * .3 + sst(.55, .8, seco) * .05) { const v = .38 + hsh(i, j, s0, 5) * .2, e = .8 + hsh(i, j, s0, 6) * 2.6; poe(pedras, nx, ny, nz, e, e, e, yaw, v * 1.02, v, v * .95, .6 * e); continue; }
        if (rocha > .35 || cc > .08) continue; // encosta de pedra e subúrbio: sem árvore
        if (!roca && hsh(i, j, s0, 79) < FAZ && cp.cid < .01 && hN < .2 && lat < .66 && seco < .62 && incl < .05 && !PIS.some(q => (q.d[0] - nx) ** 2 + (q.d[1] - ny) ** 2 + (q.d[2] - nz) ** 2 < (600 / R) ** 2)) { // fazenda sozinha no campo: casa e celeiro
          const c = CORES_V[(yaw * 9 | 0) % 2], w = 20 / R; if (!poe(casas, nx, ny, nz, 7.5, 7, 9, yaw, c[0] * 1.1, c[1] * 1.1, c[2] * 1.1, 1)) continue; LIMPO.push([nx, ny, nz, 34]);
          up.set(nx, ny, nz); ta.set(ny, -nx, 0).normalize(); tmp.copy(up).addScaledVector(ta, w).normalize(); poe(casas, tmp.x, tmp.y, tmp.z, 10, 10, 16, yaw + 1.57, .56, .2, .15, 1);
          tmp.copy(up).addScaledVector(ta, w * 1.75).normalize(); poe(silos, tmp.x, tmp.y, tmp.z, 1, 1, 1, 0, .7, .72, .74, 0); continue; }
        // densidade da floresta: manchas grandes + clareiras; menos no seco, nada no gelo e no alto da montanha
        const mancha = mata ? .72 : roca ? 0 : Utils.vn((nx * 61 + ny * 17 + 40) * KQ, (nz * 61 - ny * 23 + 9) * KQ);
        const dens = (U ? .38 + 1.1 * mancha * mancha : (lite ? .28 + .87 * mancha : .42 + .95 * mancha)) * (mata ? 1 : (1 - sst(.45, .72, seco) * .9) * (1 - sst(.3, .42, hN))) /* na mata, as árvores nascem onde havia grupo: senão ela sumia ao chegar perto */ * (1 - sst(.68, .78, lat));
        if (sorte > dens) continue;
        const e = (.9 + hsh(i, j, s0, 7) * 1.3) * menor, var1 = hsh(i, j, s0, 8), alt = e * (.85 + .3 * hsh(i, j, s0, 9)), ch = corChao(lat, seco);
        if (menor !== .5 && (lat > .5 || hN > .26 || (lat > .35 && var1 < .5))) /* .5: pomar, só folhosas */ { // conífera: verde-escuro azulado do mesmo bioma
          const k = .5 + var1 * .18; moita(i, j, s0, nx, ny, nz, mancha, true, e, 1, ch, k, dist); par(pinhos, pinhosL, dist, nx, ny, nz, e, alt, e, yaw, ch[0] * k * .8, ch[1] * k, ch[2] * k * 1.05, .6 * e);
        } else { // folhosa: o verde do chão, mais escuro e saturado (na savana, árvore baixa e esparsa)
          const k = .62 + var1 * .22, mf = Utils.vn((nx * 150 + 7) * KQ, (nz * 150 + ny * 90) * KQ), hf = hsh(i, j, s0, 11), sv = (seco > .55 ? .6 : 1) * (cp.ba > .5 && !cp.il ? (hsh(i, j, s0, 12) > .9 ? 2.3 : 1.25) : (hsh(i, j, s0, 12) > .975 ? 1.7 : 1)); // Amazônia: copas altas e, por cima delas, as gigantes · fora dela, de vez em quando, uma gigante
          if (lat > .33 ? hf < sst(.42, .64, mf) * .85 : seco < .56 && hf < sst(.6, .76, mf) * .7 + .025) { const q = (lat > .33 ? OUTONO : IPES)[hsh(i, j, s0, 13) * 3 | 0]; const b = U ? .46 : 1, z = U ? .07 : 0; ch[0] = q[0] * b + z; ch[1] = q[1] * b + z; ch[2] = q[2] * b + z; } /* outono nas matas frias; ipês e jacarandás nas quentes */ par(copas, copasL, dist, nx, ny, nz, e * sv, alt * sv, e * sv, yaw, ch[0] * k * .85, ch[1] * k, ch[2] * k * .8, .6 * e);
          if (seco < .56) moita(i, j, s0, nx, ny, nz, mancha, false, e, 1, ch, k, dist);
        }
      }
    }
    for (const _ of limpaMato()) yield;
    tremOk = true; topo = topoG; AN.copy(AG); cMos.copy(cG); durG = Math.min(4, (performance.now() - t0G) / 1000); for (const g of todas) g.m.position.copy(CEN).add(AN);
    for (const g of todas) { g.m.instanceMatrix.array.set(g.sm.subarray(0, g.k * 16)); g.cor.array.set(g.sc.subarray(0, g.k * 3)); g.m.count = g.k; g.m.instanceMatrix.needsUpdate = true; g.cor.needsUpdate = true; }
  }
  const cMos = V(1e9, 0, 0), cAnt = V(1e9, 0, 0), vel = V(); let t0G = 0, durG = .3, tAnt = 0; // meio do lote à mostra; velocidade rente ao chão
  const BUD = U ? 2.6 : 1.5; let prazo = 0, tarefa = null;
  let ativo = false;
  // camPos: câmera; cen e raio: do mundo c (Terra, ou outro mundo com plantas)
  const olhoV = V(); let altC = null, confT = 0; const altV = V();
  function alturas() { const l = []; for (let i = 0; i < 5; i++) { const e = i ? RAIO * .12 : 0, w = i * 1.571; altV.set(centro.x + Math.cos(w) * e, centro.y + Math.sin(w * 1.3) * e, centro.z + Math.sin(w) * e).normalize(); l.push(M.alt(altV.x, altV.y, altV.z)); } return l; }
  function atualizar(camPos, cen, raio, c) {
    const novo = chao(c) || TERRA; if (novo !== M) { M = novo; centro.set(1e9, 0, 0); tarefa = null; cMos.set(1e9, 0, 0); for (const g of todas) { g.m.count = 0; g.k = 0; } for (const m of [mat, matP, matL, matF, matC]) if (m) m.uniforms.uSol = M.sol; const p = M.S && M.S.pal; mat.uniforms.uTr.value.setRGB(...(p ? M.S.flora === 'cogumelo' ? mixC(p[10], p[7], .4) : mixC(p[6], p[2], .3) : [.24, .17, .11])); }
    R = raio; KQ = Math.max(1, R / 14400); CEN.copy(cen);
    cLocal.copy(camPos).sub(cen); const d = cLocal.length(), alt = d - R; Cabanas.atualizar(cen, cLocal, M.terra);
    const on = alt < 2600 && (M.terra || M.S.dens > 0);
    if (on !== ativo) { ativo = on; for (const g of todas) g.m.visible = on; if (!on) { centro.set(1e9, 0, 0); tarefa = null; } }
    if (!on) { vagoes.m.visible = false; Veiculos.atualizar(cen, cLocal, false, R); return; }
    for (const g of todas) g.m.position.copy(cen).add(AN);
    olhoV.copy(cLocal); cLocal.multiplyScalar(R / d); // ponto da superfície sob a câmera
    { const ag = performance.now(), dt = Math.max(0, Math.min(.1, (ag - tAnt) / 1000)); if (dt > .001 || ag < tAnt) { tAnt = ag; tmp.copy(cLocal).sub(cAnt); if (tmp.lengthSq() < 1e6) vel.lerp(tmp.multiplyScalar(1 / Math.max(dt, .004)), .15); else vel.set(0, 0, 0); cAnt.copy(cLocal); }
      const q = cMos.x > 1e8 ? RAIO : Math.min(RAIO, Math.max(FOLGA, tmp.copy(cLocal).sub(cMos).length())); uOff.value = q > uOff.value ? q : q + (Math.min(RAIO, uOff.value) - q) * Math.exp(-dt * 1.8); }
    if (!tarefa && performance.now() > confT) { confT = performance.now() + 900; const n = alturas(); if (altC && centro.x < 1e8 && n.some((v, i) => Math.abs(v - altC[i]) > 1.2)) { centro.set(1e9, 0, 0); } } // o chão ganhou detalhe depois que tudo foi posto: assenta de novo
    if (!tarefa && tmp.copy(cLocal).sub(centro).lengthSq() > Math.max(PASSO * .35, PASSO - vel.length() * durG) ** 2) { /* rápido: começa o próximo lote mais cedo */ centro.copy(cLocal).addScaledVector(vel, Math.min(durG * 1.5, RAIO * .45 / (vel.length() + 1))) /* mira onde a nave estará na metade da vida deste lote: ele fica pronto em durG e vale mais durG, até o próximo */; centro.multiplyScalar(R / centro.length()); t0G = performance.now(); for (const g of todas) g.k = 0; tarefa = gerar(centro.x, centro.y, centro.z); altC = alturas(); confT = performance.now() + 900; }
    if (tarefa) { prazo = performance.now() + (Telas.preparando ? 22 : BUD); if (tarefa.next().done) tarefa = null; }
    trem(cLocal); Veiculos.atualizar(cen, cLocal, M.terra && tremOk && alt < 2800, R, olhoV);
  }
  // folhosas a menos de r da câmera (o: relativo ao centro da Terra), para as folhas soltas (vida.js)
  function copasPerto(o, r) { const A = copas.m.instanceMatrix.array, C = copas.cor.array, l = []; for (let i = 0; i < copas.m.count && l.length < 160; i++) { const j = i * 16, x = A[j + 12] + AN.x, y = A[j + 13] + AN.y, z = A[j + 14] + AN.z; if ((x - o.x) ** 2 + (y - o.y) ** 2 + (z - o.z) ** 2 < r * r) l.push({ x, y, z, e: Math.hypot(A[j], A[j + 1], A[j + 2]), r: C[i * 3], g: C[i * 3 + 1], b: C[i * 3 + 2] }); } return l; }
  // há árvore, prédio ou torre a menos de r do ponto (direção unitária u, no chão)? Usado pelo pouso
  function obstaculo(u, r, Rt) {
    const ax = u.x * Rt, ay = u.y * Rt, az = u.z * Rt; if (!ativo) return false; for (const g of todas) { if (g === pedras) continue; const A = g.m.instanceMatrix.array; for (let i = 0; i < g.m.count; i++) { const j = i * 16, x = A[j + 12] + AN.x, y = A[j + 13] + AN.y, z = A[j + 14] + AN.z, l = Rt / (Math.hypot(x, y, z) || 1), rr = r + (g.cx ? Math.hypot(A[j], A[j + 1], A[j + 2]) * .7 * g.cx[0] : 0);
      if ((x * l - ax) ** 2 + (y * l - ay) ** 2 + (z * l - az) ** 2 < rr * rr) return true; } } return false; }
  // há construção no corredor à frente? p: relativo ao centro · f: direção rente ao chão
  function noCaminho(p, f, comp, larg) {
    if (!ativo) return false; for (const g of todas) { if (!g.cx) continue; const A = g.m.instanceMatrix.array; for (let i = 0; i < g.m.count; i++) { const j = i * 16, x = A[j + 12] + AN.x - p.x, y = A[j + 13] + AN.y - p.y, z = A[j + 14] + AN.z - p.z, l = x * f.x + y * f.y + z * f.z; if (l < 0 || l > comp) continue;
      const q = x * x + y * y + z * z - l * l, r = larg + Math.hypot(A[j], A[j + 1], A[j + 2]) * .7 * g.cx[0]; if (q < r * r) return true; } } return false; }
  // batida nos prédios e casas. p: relativo ao centro da Terra · r: folga da nave · nrm: recebe a direção de saída. Devolve quanto a nave entrou (0 = livre)
  // A lista dos que estão perto é refeita a cada 60 u andados ou meio segundo; por quadro só ela é testada
  const cx = [], cxP = V(); let cxT = -1;
  function bater(p, r, nrm) {
    if (!ativo) return 0; const ag = performance.now();
    if (ag - cxT > 500 || p.distanceToSquared(cxP) > 3600) { cxT = ag; cxP.copy(p); cx.length = 0; const X = p.x - AN.x, Y0 = p.y - AN.y, Z = p.z - AN.z;
      for (const g of todas) { if (!g.cx) continue; const A = g.m.instanceMatrix.array; for (let i = 0; i < g.m.count; i++) { const j = i * 16, x = A[j + 12] - X, y = A[j + 13] - Y0, z = A[j + 14] - Z; if (x * x + y * y + z * z > 44100) continue; const s = [0, 4, 8].map(k => Math.hypot(A[j + k], A[j + k + 1], A[j + k + 2]) || 1), m = g.cx; cx.push({ x: A[j + 12] + AN.x, y: A[j + 13] + AN.y, z: A[j + 14] + AN.z, s: s.map((l, k) => l * m[k]), e: s.map((l, k) => [A[j + k * 4] / l, A[j + k * 4 + 1] / l, A[j + k * 4 + 2] / l]) }); } } }
    let fundo = 0; for (const b of cx) { const x = p.x - b.x, y = p.y - b.y, z = p.z - b.z, d = b.e.map(e => x * e[0] + y * e[1] + z * e[2]), fy = b.s[1] + r - d[1], fx = b.s[0] / 2 + r - Math.abs(d[0]), fz = b.s[2] / 2 + r - Math.abs(d[2]); if (fy <= 0 || fx <= 0 || fz <= 0) continue;
      const k = fy < fx && fy < fz ? 1 : fx < fz ? 0 : 2, f = k === 1 ? fy : k ? fz : fx, g = k !== 1 && d[k] < 0 ? -1 : 1; if (f > fundo) { fundo = f; nrm.set(...b.e[k]).multiplyScalar(g); } }
    return fundo;
  }
  // os n postes mais perto de p (mundo): enche `l` com [distância, x, y, z da lâmpada]. A busca inteira só a cada 10 quadros ou quando o lote muda
  let pQ = 0, pV = -1; const pL = [], pM = new THREE.Matrix4(), pP = V();
  function postesPerto(p, n, l) {
    l.length = 0; if (!U || !postes.m.visible || !postes.m.count) return; const m = postes.m, e = m.instanceMatrix.array, w = m.matrixWorld; pP.copy(p).applyMatrix4(pM.copy(w).invert());
    if (pV !== m.instanceMatrix.version || --pQ <= 0) { pQ = 10; pV = m.instanceMatrix.version; pL.length = 0; for (let i = 0; i < m.count; i++) { const o = i * 16, d = (e[o + 12] - pP.x) ** 2 + (e[o + 13] - pP.y) ** 2 + (e[o + 14] - pP.z) ** 2; if (d < 4e4) pL.push([d, i]); } pL.sort((a, b) => a[0] - b[0]); pL.length = Math.min(pL.length, n + 1); }
    for (const [, i] of pL) { const o = i * 16; tmp.set(e[o + 12] + e[o + 4] * 4.8 + e[o + 8] * 1.45, e[o + 13] + e[o + 5] * 4.8 + e[o + 9] * 1.45, e[o + 14] + e[o + 6] * 4.8 + e[o + 10] * 1.45); const d = tmp.distanceTo(pP); tmp.applyMatrix4(w); l.push([d, tmp.x, tmp.y, tmp.z]); }
  }
  // LUZ NO AR (luzar.js): os 2 faróis e os 3 holofotes mais perto, com o mesmo balanço do desenho (matF)
  const fcP = V(), fcD = V(), fcL = [];
  function fachosPerto(p, por) {
    matF.uniforms.uVl.value = Cena.op.luzAr ? 1 : 0; const uT = Planetas.uT.value;
    for (const [g, qt, tp] of [[feixes, 2, 1], [holofotes, 3, 2]]) { const m = g.m; if (!m.visible || !m.count) continue; const e = m.instanceMatrix.array; pP.copy(p).applyMatrix4(pM.copy(m.matrixWorld).invert()); fcL.length = 0;
      for (let i = 0; i < m.count; i++) { const o = i * 16, d = (e[o + 12] - pP.x) ** 2 + (e[o + 13] - pP.y) ** 2 + (e[o + 14] - pP.z) ** 2; if (d < 9e6) fcL.push([d, o]); } fcL.sort((a, b) => a[0] - b[0]);
      for (let q = 0; q < Math.min(qt, fcL.length); q++) { const o = fcL[q][1], f = e[o + 12] * .7 + e[o + 14], h = tp === 1 ? 21.9 : 0, k = 1 - Utils.suave(2000, 3000, Math.sqrt(fcL[q][0])); let x, y, z;
        if (tp === 1) { const a = uT * .0006 + f; x = Math.sin(a); y = 0; z = Math.cos(a); } else { const a = Math.sin(uT * .00023 + f) * .42, b = Math.sin(uT * .00031 + f * 2) * .42; x = -Math.sin(a) * Math.cos(b); y = Math.cos(a) * Math.cos(b); z = Math.sin(b); }
        fcP.set(e[o + 12] + e[o + 4] * h, e[o + 13] + e[o + 5] * h, e[o + 14] + e[o + 6] * h).applyMatrix4(m.matrixWorld); fcD.set(e[o] * x + e[o + 4] * y + e[o + 8] * z, e[o + 1] * x + e[o + 5] * y + e[o + 9] * z, e[o + 2] * x + e[o + 6] * y + e[o + 10] * z).transformDirection(m.matrixWorld);
        por(fcP, fcD, .045, 520, 1, .93, .8, .7 * k); if (tp === 1) por(fcP, fcD.negate(), .045, 520, 1, .93, .8, .7 * k); } }
  }
  return { fachosPerto, sombrear, kit: { get PECAS() { return { pinhos, copas, pedras, predios, casas, torresTV, antenas, farois, igrejas, moinhos, caixas, silos, eolicas, galpoes, barragens, postesE, barcos, matas, escadas, filas, fabricas, estadios, piscinas, postes, postesR, postesR2, nevados, palmas, gelos, cebolas, placas, porticos, radares, portais, postosG, pedagios, subest, usinas, obrasP }; } /* para a auditoria (ferramentas) */, junta, malha, matP, cx_, cil, AN, uOff, RAIO, CEL, LUZ, BRUMA, get ativo() { return ativo && cMos.x < 1e8; }, get TOPO() { return topo; } }, naPista, naRua, tremPerto, postesPerto, atualizar, falta: () => ativo && (tarefa || centro.x > 1e8) ? 1 : 0, chao, obstaculo, noCaminho, bater, copasPerto, sst, corChao, inclinacao, info: () => todas.map(g => g.k), conta: k => ({ palmas, gelos, cebolas, copas })[k].m.count };
})();
