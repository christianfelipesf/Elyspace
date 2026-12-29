'use strict';
/* ============================================================
   MÓDULO: Mar — vida na costa e no oceano da Terra
   · navios (carga, cruzeiro, pesqueiro), veleiros e lanchas que navegam, desviam da terra e balançam nas ondas, com esteira;
   · na praia: palmeiras, guarda-sóis, espreguiçadeiras, barracas de salva-vidas e píeres com barcos; faróis nas pontas (acesos à noite);
   · golfinhos que saltam perto da câmera e, de vez em quando, uma baleia que sobe e solta o jato.
   Cada tipo é uma InstancedMesh (uma chamada de desenho). O que é fixo sai de uma grade com sorteio pelo endereço: volta sempre igual.
   Tudo é relativo ao centro da Terra (a malha fica lá), então nada treme.
   ============================================================ */
const Mar = (() => {
  const { scene, coarse, ultra, cru } = Cena, R = Config.terraR, V = (x, y, z) => new THREE.Vector3(x, y, z), rnd = (a, b) => a + Math.random() * (b - a);
  const QT = cru ? .5 : coarse ? .7 : ultra ? 1.4 : 1, ALC = cru ? 900 : coarse ? 1200 : 1900, ALC_P = cru ? 380 : coarse ? 520 : ultra ? 900 : 700;
  // ---------- geometria: peças simples juntadas, com cor por vértice
  function junta(l) {
    const gs = l.map(([g, cor, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0]) => { g = g.index ? g.toNonIndexed() : g; if (rx) g.rotateX(rx); if (ry) g.rotateY(ry); if (rz) g.rotateZ(rz); g.translate(x, y, z); return [g, cor === 0xffeeb0 || cor === 0xfff2a8 ? new THREE.Color(cor).multiplyScalar(2) /* acima de 1: lâmpada (ver mat) */ : new THREE.Color(cor)]; });
    const n = gs.reduce((a, [g]) => a + g.attributes.position.count, 0), P = new Float32Array(n * 3), N = new Float32Array(n * 3), C = new Float32Array(n * 3); let o = 0;
    for (const [g, c] of gs) { g.computeVertexNormals(); P.set(g.attributes.position.array, o); N.set(g.attributes.normal.array, o); for (let i = 0; i < g.attributes.position.array.length; i += 3) c.toArray(C, o + i); o += g.attributes.position.array.length; g.dispose(); }
    const G = new THREE.BufferGeometry(); G.setAttribute('position', new THREE.BufferAttribute(P, 3)); G.setAttribute('normal', new THREE.BufferAttribute(N, 3)); G.setAttribute('color', new THREE.BufferAttribute(C, 3)); return G;
  }
  const B = (x, y, z) => new THREE.BoxGeometry(x, y, z), Ci = (a, b, h, n = 8) => new THREE.CylinderGeometry(a, b, h, n), Co = (r, h, n = 8) => new THREE.ConeGeometry(r, h, n);
  // casco com proa afilada (-Z) e fundo mais estreito
  function casco(L, W, H, proa = .3) { const s = new THREE.Shape(), h = L / 2, w = W / 2; s.moveTo(-w * .82, -h); s.lineTo(w * .82, -h); s.lineTo(w, -h + L * .1); s.lineTo(w, h - L * proa); s.quadraticCurveTo(w * .9, h - L * proa * .35, 0, h); s.quadraticCurveTo(-w * .9, h - L * proa * .35, -w, h - L * proa); s.lineTo(-w, -h + L * .1);
    const g = new THREE.ExtrudeGeometry(s, { depth: H, bevelEnabled: false, curveSegments: 5 }); g.rotateX(-Math.PI / 2); const P = g.attributes.position; for (let i = 0; i < P.count; i++) { const k = P.getY(i) / H; P.setX(i, P.getX(i) * (.72 + .28 * k)); if (P.getZ(i) < -h * .5) P.setZ(i, P.getZ(i) * (.9 + .1 * k)); } return g; }
  const vela = (b, h, cor, x, y, z) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0, 0, h, 0, .5, h * .3, b * .55, 0, 0, 0, .5, h * .3, b * .55, 0, 0, b], 3)); return [g, cor, x, y, z]; };
  const janelas = (L, W, y, h) => [B(W + .12, h, L), 0x1d3242, 0, y, 0];
  const G = {
    carga: () => { const l = [[casco(62, 10, 5.5, .2), 0x7a2620, 0, -1.6, 0], [casco(62.3, 10.2, .5, .2), 0xe4e4de, 0, 3.6, 0], [B(8.6, 9, 6), 0xe9ebe8, 0, 8.3, 23], [B(10.4, 1.3, 4), 0x20303c, 0, 11.4, 21.6], [B(10.8, .4, 6.4), 0xe9ebe8, 0, 13, 23], [Ci(1, 1.2, 4, 10), 0xd8742a, 0, 14.6, 25], [Ci(.12, .16, 7, 5), 0xdedede, 0, 7.4, -26]]; const co = [0xb4482f, 0x2f6d9c, 0x4c8a54, 0xc9a23a, 0x8b8f94, 0x7a4a7c]; let k = 0;
      for (let z = -20; z <= 16; z += 6.4) for (let x = -3.3; x <= 3.4; x += 3.3) { const a = 1 + (k * 7 + 3) % 4; for (let j = 0; j < a; j++) l.push([B(3.1, 2.6, 6.1), co[(k * 5 + j * 3) % 6], x, 5.4 + j * 2.65, z]); k++; } return junta(l); },
    gigante: () => { const l = [[casco(118, 17, 9, .17), 0x1f3c5c, 0, -2.4, 0], [casco(118.4, 17.2, .7, .17), 0xb23a2c, 0, .4, 0], [B(15, 15, 5), 0xf0f1ee, 0, 14, 34], [B(18, 1.6, 4), 0x20303c, 0, 20, 33], [B(18.4, .5, 5.4), 0xf0f1ee, 0, 21.4, 34], [Ci(1.6, 1.9, 7, 10), 0x1f3c5c, 0, 17, 47], [B(6, 4, 7), 0xe4e6e2, 0, 9, 47], [Ci(.16, .2, 9, 5), 0xdedede, 0, 10.4, -52]], co = [0xb4482f, 0x2f6d9c, 0x4c8a54, 0xc9a23a, 0xd9d9d4, 0x7a4a7c, 0xd0702a]; let k = 0;
      for (const z of [-44, -37, -30, -23, -16, -9, -2, 5, 12, 19, 26, 41, 54]) for (let x = -6.6; x < 7; x += 3.3) { const a = z < -40 ? 2 : z > 50 ? 3 : 3 + (k * 5 + 2) % 4; l.push([B(3.1, a * 2.7, 6.3), co[(k * 3 + (k >> 2)) % 7], x, 6.4 + a * 1.35, z]); if (a > 3) l.push([B(3.14, 2.6, 6.34), co[(k * 5 + 4) % 7], x, 6.4 + 2.7 * (a - 2) - 1.3, z]); k++; } return junta(l); },
    petroleiro: () => { const l = [[casco(104, 18, 7, .16), 0x8c2f24, 0, -2.6, 0], [casco(104.3, 18.1, 2.4, .16), 0x23282d, 0, 2.2, 0], [casco(103, 17.4, .2, .16), 0x9b4a38, 0, 4.7, 0], [B(14, 11, 7), 0xf2f2ee, 0, 10, 40], [B(17.4, 1.5, 4), 0x20303c, 0, 14.6, 38], [B(17.6, .4, 6), 0xf2f2ee, 0, 15.8, 39], [Ci(1.4, 1.7, 6, 10), 0xd8742a, 0, 16, 45], [B(.9, .9, 72), 0xb9bdbd, 0, 6, -6], [B(.6, .6, 70), 0xc9a23a, 1.6, 5.8, -6], [B(.6, .6, 70), 0x7f8b8f, -1.6, 5.8, -6], [Ci(.3, .4, 9, 6), 0xe8e8e2, 3, 9.4, -4], [Ci(.3, .4, 9, 6), 0xe8e8e2, -3, 9.4, -4], [B(17, .5, 1), 0xb9bdbd, 0, 6.4, -4]]; for (let z = -38; z < 32; z += 11) for (const x of [-5.6, 5.6]) l.push([Ci(1, 1.1, .9, 8), 0xb0532f, x, 5.3, z]); return junta(l); },
    cruzeiro: () => junta([[casco(74, 11, 6, .24), 0xf4f6f7, 0, -1.8, 0], [casco(74.2, 11.1, .7, .24), 0x1d4f86, 0, 1.2, 0], [B(10.2, 2.4, 52), 0xffffff, 0, 5.4, 3], janelas(50, 10.2, 5.5, .9), [B(9.4, 2.4, 46), 0xffffff, 0, 7.8, 4], janelas(44, 9.4, 7.9, .9), [B(8.6, 2.4, 38), 0xffffff, 0, 10.2, 5], janelas(36, 8.6, 10.3, .9), [B(9.6, 1.5, 5), 0x20303c, 0, 10, -17], [B(7, .3, 12), 0x39a7c9, 0, 11.6, 0], [Ci(1.9, 2.3, 4.6, 12), 0x1d4f86, 0, 13.4, 15], [B(.4, 1.2, 24), 0xf08a2a, 5.3, 4.6, 6], [B(.4, 1.2, 24), 0xf08a2a, -5.3, 4.6, 6]]),
    pesqueiro: () => junta([[casco(13, 4, 2.4, .36), 0x2c6e8e, 0, -.7, 0], [casco(13.1, 4.1, .3, .36), 0xf0efe6, 0, 1.6, 0], [B(2.5, 2.5, 3), 0xf3f3ee, 0, 2.8, 1.6], [B(2.6, .8, 2.4), 0x22343f, 0, 3.4, 1.4], [B(3, .2, 3.6), 0xc0452e, 0, 4.1, 1.6], [Ci(.08, .1, 6, 5), 0x8b6a45, 0, 4.6, -1.2], [Ci(.06, .06, 5, 5), 0x8b6a45, 0, 5, .9, 1.05], [B(1.4, .7, 1.2), 0xd5832d, 0, 1.9, 4.8]]),
    veleiro: () => junta([[casco(10, 2.9, 1.5, .5), 0xf7f7f4, 0, -.4, 0], [casco(9.6, 2.5, .12, .5), 0xa8794a, 0, 1.08, 0], [B(1.5, .6, 2.8), 0xf0f0ec, 0, 1.45, .4], [Ci(.06, .08, 12, 6), 0xd9dde0, 0, 7, -.9], vela(4.6, 9.6, 0xffffff, .02, 2.2, -.8), vela(3.4, -.01, 0xffffff, 0, 2, -.8), [(() => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, -3.7, .35, 4, -1.4, 0, 9.6, 0, 0, 0, -3.7, .3, .4, -.3, .35, 4, -1.4], 3)); return g; })(), 0xf3e6d4, 0, 1.6, -.95]]),
    lancha: () => junta([[casco(7, 2.3, 1.1, .45), 0xf7f7f4, 0, -.2, 0], [casco(7.05, 2.35, .25, .45), 0xc9342b, 0, .6, 0], [B(1.6, .5, .1), 0x2a4a5c, 0, 1.25, -.6, -.5], [B(1.6, .4, 1.6), 0xe7e1d2, 0, .95, 1.2], [B(.5, .8, .5), 0x22262b, 0, .9, 3.5]]),
    boia: () => junta([[Ci(.7, .9, .8, 10), 0xd23b2c, 0, .3, 0], [Co(.5, 2, 6), 0xd23b2c, 0, 1.6, 0], [Ci(.12, .12, .3, 6), 0xfff2a8, 0, 2.7, 0]]),
    palmeira: () => { const l = [], T = 8.4; for (let k = 0; k < 6; k++) { const a = k / 6; l.push([Ci(.17 - k * .012, .2 - k * .012, T / 6 + .06, 7), k & 1 ? 0x8d7350 : 0x7f6646, a * a * 1.5, (k + .5) * T / 6, 0, 0, 0, -a * .3]); }
      for (let k = 0; k < 9; k++) { const g = new THREE.BufferGeometry(), a = k * .698, p = [], q = [[0, 0, .1], [1.2, .55, .42], [2.5, .35, .4], [3.6, -.6, .05]]; for (let i = 0; i < 3; i++) { const [r0, y0, w0] = q[i], [r1, y1, w1] = q[i + 1]; for (const s of [1, -1]) { const m0 = [r0, y0, 0], m1 = [r1, y1, 0], e0 = [r0, y0 - w0 * .45, s * w0], e1 = [r1, y1 - w1 * .45, s * w1]; p.push(...m0, ...m1, ...e1, ...m0, ...e1, ...e0); } } g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); l.push([g, k & 1 ? 0x3f7d33 : 0x4f9140, 1.35, T, 0, 0, a, 0]); }
      for (const [x, z] of [[.2, .1], [-.1, .2], [0, -.2]]) l.push([new THREE.SphereGeometry(.16, 6, 5), 0x5e4526, 1.35 + x, T - .22, z]); return junta(l.map(e => { if (e[0].attributes.position.count === 36 && e[6]) { const g = e[0]; g.rotateY(e[6]); e[6] = 0; } return e; })); },
    guardasol: () => { const g = new THREE.ConeGeometry(1.5, .7, 12, 1, true).toNonIndexed(), a = []; const P = g.attributes.position.array, l = []; for (let i = 0; i < P.length; i += 9) { const t = new THREE.BufferGeometry(); t.setAttribute('position', new THREE.Float32BufferAttribute(Array.from(P.slice(i, i + 9)), 3)); l.push([t, (i / 9 | 0) % 4 < 2 ? 0xffffff : 0xe2513a, 0, 2.3, 0]); }
      return junta([...l, [Ci(.04, .04, 2.4, 5), 0xe6e2d8, 0, 1.2, 0], [B(.7, .12, 1.9), 0xf3ead7, 1.1, .35, 0], [B(.7, .1, .8), 0xf3ead7, 1.1, .62, 1.05, -.7], [B(.7, .12, 1.9), 0x7cc3d6, -1.1, .35, 0], [B(.7, .1, .8), 0x7cc3d6, -1.1, .62, 1.05, -.7]]); },
    guarita: () => junta([[B(2.6, 2, 2.4), 0xf2c14a, 0, 3.6, 0], [B(3.4, .2, 3.4), 0xc9432f, 0, 4.7, 0], [B(3.4, .15, 3.6), 0xe9e4d6, 0, 2.5, .2], ...[[-1.3, -1.3], [1.3, -1.3], [-1.3, 1.5], [1.3, 1.5]].map(([x, z]) => [Ci(.1, .1, 2.9, 5), 0xe9e4d6, x, 1.1, z]), [B(1.4, .8, .1), 0x27404e, 0, 3.8, -1.2], [B(.9, .1, 3.6), 0xe9e4d6, 0, 1.2, 3.3, .75]]),
    pier: () => { const l = [[B(3.2, .25, 44), 0x9a7850, 0, 1.6, -18], [B(9, .25, 6), 0x9a7850, 0, 1.6, -42]]; for (let z = 0; z > -44; z -= 6) for (const x of [-1.4, 1.4]) l.push([Ci(.16, .16, 6, 6), 0x6d5436, x, -.8, z]); for (const x of [-4.2, 4.2]) l.push([Ci(.16, .16, 6, 6), 0x6d5436, x, -.8, -44]); l.push([casco(6, 2, 1, .45), 0xf4f4ef, 3.2, -.05, -26], [casco(6.5, 2.1, 1, .45), 0x2f7fa8, -3.3, -.05, -33], [B(.12, .9, 44), 0xbfa27a, 1.55, 2.4, -18]); return junta(l); },
    farol: () => junta([[Ci(1.9, 2.7, 6, 14), 0xf4f3ee, 0, 3, 0], [Ci(1.6, 1.9, 4, 14), 0xcf3a2c, 0, 8, 0], [Ci(1.3, 1.6, 4, 14), 0xf4f3ee, 0, 12, 0], [Ci(1.15, 1.3, 2.6, 14), 0xcf3a2c, 0, 15.3, 0], [Ci(1.9, 1.9, .3, 14), 0x35393d, 0, 16.7, 0], [Ci(.9, .9, 1.7, 10), 0xffeeb0, 0, 17.7, 0], [Co(1.3, 1.3, 12), 0x35393d, 0, 19.2, 0], [B(5, 3, 4), 0xf4f3ee, 4.4, 1.4, 0], [new THREE.CylinderGeometry(.01, 3.4, 1.8, 4), 0xb04a34, 4.4, 3.7, 0, 0, .785]]),
    golfinho: () => { const g = new THREE.LatheGeometry([[0, -1.3], [.1, -1.1], [.22, -.6], [.3, 0], [.27, .5], [.17, .85], [.07, 1], [.05, 1.25], [0, 1.28]].map(p => new THREE.Vector2(...p)), 9); g.rotateX(-Math.PI / 2); return junta([[g, 0x6d7f8e], [Co(.16, .5, 4), 0x5b6c7a, 0, .42, .15, .5], [B(.9, .05, .3), 0x5b6c7a, 0, 0, 1.35], [B(.95, .05, .22), 0x5b6c7a, 0, -.12, -.3]]); },
    baleia: () => { const g = new THREE.SphereGeometry(1, 14, 10); g.scale(1.9, 1.5, 6.4); return junta([[g, 0x35424d], [B(4.6, .18, 1.5), 0x2d3841, 0, .3, 7.2], [Co(.4, 1, 5), 0x2d3841, 0, 1.5, 2.6], [B(5.6, .16, 1.1), 0x2d3841, 0, -.5, -2]]); },
  };
  const MAXI = { gigante: 3, petroleiro: 3, carga: 5, cruzeiro: 3, pesqueiro: 7, veleiro: 12, lancha: 7, boia: 16, palmeira: 260, guardasol: 130, guarita: 14, pier: 10, farol: 8, golfinho: 6, baleia: 1 };
  // lâmpada do farol e da boia: luz própria. Navios (chapa): casco e contêiner refletem, janela é vidro e, de noite, parte delas acende
  const uNoM = { value: 0 }, novoMat = nav => { const m = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }); m.onBeforeCompile = s => { s.uniforms.uNoM = uNoM; if (nav) s.vertexShader = 'varying vec3 vPo;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvPo=position;');
    s.fragmentShader = 'uniform float uNoM;' + (nav ? 'varying vec3 vPo;' : '') + '\n' + s.fragmentShader.replace('#include <opaque_fragment>', `${nav ? `float jv=step(vColor.r*1.5,vColor.b)*step(vColor.b,.33)*step(vColor.r,.2);if(jv>.5){vec2 jc=vec2(floor(vPo.z/1.3)+floor(vPo.x/1.3)*7.,floor(vPo.y/1.3));vec2 jf=abs(fract(vec2(vPo.z+vPo.x,vPo.y)/1.3)-.5);float ac=step(.45,fract(sin(dot(jc,vec2(12.99,78.23)))*43758.5));outgoingLight+=vec3(1.,.76,.44)*1.35*ac*uNoM*step(max(jf.x,jf.y),.4);}` : ''}
if(vColor.r>1.5)outgoingLight=vColor.rgb*(.42+1.3*uNoM);
#include <opaque_fragment>${nav && ultra ? '\ngl_FragColor.a=jv>.5?.7:.82;' : ''}`); }; m.customProgramCacheKey = () => 'mar' + (nav ? 1 : 0); return m; };
  const mat = novoMat(false), matNav = novoMat(true), NAVIO = /^(carga|gigante|petroleiro|cruzeiro|pesqueiro|veleiro|lancha)$/, T = {};
  function tipo(k) { let t = T[k]; if (t) return t; const n = Math.ceil(MAXI[k] * Math.max(1, QT)), m = new THREE.InstancedMesh(G[k](), NAVIO.test(k) ? matNav : mat, n); Ancora.malha(m).frustumCulled = false; m.count = 0; m.userData.move = true; m.visible = false; m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); if (ultra) m.layers.set(1); scene.add(m); return T[k] = { m, n, k: 0 }; }
  // esteira branca e clarão dos faróis
  const gE = new THREE.PlaneGeometry(1, 1, 1, 6); gE.rotateX(-Math.PI / 2); gE.translate(0, 0, .5);
  const cE = document.createElement('canvas'); cE.width = 64; cE.height = 128; { const x = cE.getContext('2d'); for (let y = 0; y < 128; y++) { const a = 1 - y / 128, w = 6 + y * .2; for (const s of [-1, 1]) { x.fillStyle = `rgba(255,255,255,${a * .6})`; x.fillRect(32 + s * (3 + y * .19) - 3, y, 6, 1); } x.fillStyle = `rgba(255,255,255,${a * a * .5})`; x.fillRect(32 - w / 2, y, w, 1); } for (let i = 0; i < 220; i++) x.clearRect(Math.random() * 64, Math.random() * 128, 1, 1); }
  const esteira = new THREE.InstancedMesh(gE, new THREE.MeshLambertMaterial({ map: new THREE.CanvasTexture(cE), transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -6 }), 40); Ancora.malha(esteira).frustumCulled = false; esteira.count = 0; esteira.visible = false; esteira.renderOrder = 1; if (ultra) esteira.layers.set(1); scene.add(esteira);
  const gL = new THREE.BufferGeometry(); gL.setAttribute('position', new THREE.BufferAttribute(new Float32Array(24 * 3).fill(0), 3));
  const cL = document.createElement('canvas'); cL.width = cL.height = 32; { const x = cL.getContext('2d'), g = x.createRadialGradient(16, 16, 0, 16, 16, 16); g.addColorStop(0, '#fff'); g.addColorStop(.3, 'rgba(255,236,170,.6)'); g.addColorStop(1, 'rgba(255,220,140,0)'); x.fillStyle = g; x.fillRect(0, 0, 32, 32); }
  const luz = new THREE.Points(gL, new THREE.PointsMaterial({ size: 16, map: new THREE.CanvasTexture(cL), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false, opacity: 0 })); luz.frustumCulled = false; luz.visible = false; scene.add(luz);
  // ---------- colocação
  const M = new THREE.Matrix4(), S = V(), u = V(), f = V(), l = V(), z = V(), p = V(), a = V(), o = V(), sd = V(), qx = new THREE.Quaternion();
  const matriz = (pos, cima, frente, e) => { z.copy(frente).addScaledVector(cima, -frente.dot(cima)).normalize().negate(); l.crossVectors(cima, z); M.makeBasis(l, cima, z); M.scale(S.setScalar(e)); return M.setPosition(pos); };
  function poe(k, pos, cima, frente, e) { const t = tipo(k); if (t.k >= t.n) return -1; t.m.setMatrixAt(t.k, matriz(pos, cima, frente, e)); return t.k++; }
  const prof = d => { const c = Planetas.campoTerra(d.x, d.y, d.z); return c.v; }; // < 0: mar (mais negativo = mais fundo)
  // FIXOS (praia, faróis, boias): grade em latitude/longitude, refeita quando a câmera anda
  const NLAT = Math.round((cru ? 300 : 420) * Config.K), DL = Math.PI / NLAT, h1 = (i, j, s) => { const n = Math.sin(i * 127.1 + j * 311.7 + s * 74.7) * 43758.5453; return n - Math.floor(n); }, uRef = V(9, 9, 9), farois = [];
  const FIXOS = ['palmeira', 'guardasol', 'guarita', 'pier', 'farol', 'boia'], dMar = V();
  function rumoMar(d, passo) { let b = 9; for (let k = 0; k < 8; k++) { const an = k * .785; a.copy(d).addScaledVector(e1, Math.cos(an) * passo / R).addScaledVector(e2, Math.sin(an) * passo / R).normalize(); const v = prof(a); if (v < b) { b = v; dMar.copy(a).sub(d).normalize(); } } return b; }
  const e1 = V(), e2 = V();
  // um quadrado da grade → lista de [tipo, posição, matriz] (ou null). Só é calculado uma vez: fica na memória
  const cache = new Map(), ALC_F = Math.min(ALC, ALC_P * 1.5), LIM = { palmeira: ALC_P, guardasol: ALC_P * .75, guarita: ALC_P * .85, pier: ALC_P * 1.2 };
  function celula(i, jj, dl) {
    const x1 = h1(i, jj, 1), t = (i + (h1(i, jj, 2) - .5) * .8) * DL, ph = (jj + (h1(i, jj, 3) - .5) * .8) * dl, d = p.set(Math.sin(t) * Math.cos(ph), Math.cos(t), Math.sin(t) * Math.sin(ph)); if (Math.abs(d.y) > .8) return null;
    const c = Planetas.campoTerra(d.x, d.y, d.z), v = c.v; if (c.pista > .2) return null; let L = null;
    const bota = (k, pos, cima, frente, e) => { (L = L || []).push([k, pos.clone(), matriz(pos, cima, frente, e).clone()]); };
    if (v < -.03 && v > -.2 && x1 < .018) { u.copy(d); o.copy(d).multiplyScalar(R + .1); bota('boia', o, u, a.set(0, 1, .1), 1.2); return L; }
    if (v < .004 || v > .1 || c.lago > -.05 || c.rio < .08 || c.cid > .25) return null; // só a faixa da praia
    u.copy(d); e1.set(-u.y, u.x, 0).normalize(); e2.crossVectors(u, e1); const fundo = rumoMar(u, 34); if (fundo > -.004) return null; const fr = dMar.clone(), la = V().crossVectors(fr, u), qu = Math.abs(u.y) < .52;
    const em = (df, ds) => { o.copy(u).multiplyScalar(R).addScaledVector(fr, df).addScaledVector(la, ds).normalize(); const cc = Planetas.campoTerra(o.x, o.y, o.z); if (cc.v < .006 || cc.v > .13 || cc.lago > -.03) return false; f.copy(o); o.multiplyScalar(R + Planetas.alturaMalha(o.x, o.y, o.z)); return true; };
    if (x1 > .983) { if (em(0, 0)) bota('farol', o, u, fr, 1.25); return L; }
    if (x1 > .94 && qu && em(6, 0)) { o.setLength(R + .4); bota('pier', o, u, fr, 1); return L; }
    if (!qu) return L;
    for (let k = 0; k < 7; k++) if (h1(i, jj, 20 + k) < .62 * Math.min(1, QT + .2) && em(-14 + h1(i, jj, 30 + k) * 26, (h1(i, jj, 40 + k) - .5) * 34)) bota('palmeira', o, V().copy(f).addScaledVector(fr, h1(i, jj, 60 + k) * .16).normalize(), a.copy(fr).applyAxisAngle(u, h1(i, jj, 50 + k) * 6.28), .75 + h1(i, jj, 70 + k) * .6);
    if (x1 < .55) { for (let k = 0; k < 5; k++) if (h1(i, jj, 80 + k) < .7 && em(4 + h1(i, jj, 85 + k) * 16, (h1(i, jj, 90 + k) - .5) * 32)) bota('guardasol', o, f.clone(), fr, 1); if (x1 < .09 && em(8, 0)) bota('guarita', o, u, fr, 1); }
    return L;
  }
  let obra = null, prazo = 0, primeira = true;
  function* construir(cu) { // trabalha em fatias de ~1 ms por quadro; no fim troca tudo de uma vez, com os mais próximos primeiro
    const itens = [], i0 = Math.round(Math.acos(cu.y) / DL), n = Math.ceil(ALC_F / R / DL), lon = Math.atan2(cu.z, cu.x), cos = Math.cos(ALC_F / R), cR = cu.clone().multiplyScalar(R); if (cache.size > 90000) cache.clear();
    for (let i = Math.max(2, i0 - n); i <= Math.min(NLAT - 2, i0 + n); i++) { const th = i * DL, st = Math.sin(th), ct = Math.cos(th), nl = Math.max(8, Math.round(2 * NLAT * st)), dl = 6.283185 / nl, j0 = Math.round(lon / dl), m = Math.min(nl >> 1, Math.ceil(ALC_F / R / (dl * st)));
      for (let j = j0 - m; j < j0 + m; j++) { const ph = j * dl; if (st * Math.cos(ph) * cu.x + ct * cu.y + st * Math.sin(ph) * cu.z < cos) continue; const jj = ((j % nl) + nl) % nl, ch = i * 1048576 + jj; let L = cache.get(ch); if (L === undefined) { L = celula(i, jj, dl); cache.set(ch, L); if (performance.now() > prazo) yield; }
        if (L) for (const x of L) { const di = x[1].distanceTo(cR); if (di < (LIM[x[0]] || ALC_F)) itens.push([di, x]); } }
      if (performance.now() > prazo) yield; }
    itens.sort((x, y) => x[0] - y[0]); for (const k of FIXOS) if (T[k]) T[k].k = 0; farois.length = 0;
    for (const [, x] of itens) { const t = tipo(x[0]); if (t.k >= t.n) continue; t.m.setMatrixAt(t.k++, x[2]); if (x[0] === 'farol') farois.push(x[1].clone().multiplyScalar(1 + 22 / R)); }
    for (const k of FIXOS) if (T[k]) { const t = T[k]; t.m.count = t.k; t.m.visible = t.k > 0; t.m.instanceMatrix.needsUpdate = true; }
  }
  // ---------- embarcações: navegam em círculo máximo e viram quando a água à frente fica rasa
  const FROTA = [['carga', 2.2, .17, 5.5, 74], ['gigante', 2.1, .19, 5.5, 124], ['petroleiro', 2.1, .19, 4.6, 110], ['carga', 2.2, .17, 5, 74], ['cruzeiro', 1.5, .17, 6.5, 84], ['pesqueiro', 1.2, .04, 3.2, 22], ['pesqueiro', 1.2, .04, 0, 0], ['veleiro', 1.25, .035, 3.6, 16], ['veleiro', 1.25, .035, 4.4, 16], ['veleiro', 1.4, .035, 3, 16], ['lancha', 1.1, .03, 15, 34], ['veleiro', 1.2, .035, 4, 16], ['pesqueiro', 1.3, .05, 3, 22], ['carga', 2, .17, 6, 74], ['lancha', 1.1, .03, 17, 34], ['veleiro', 1.3, .035, 3.5, 16]].slice(0, Math.round(12 * QT)).map(([t, e, fd, vel, es]) => ({ t, e, fd, vel, es, d: V(), r: V(), vivo: false, giro: 0, fase: rnd(0, 9), tz: 0 }));
  function nascer(b, cu, longe) { // procura água funda o bastante; se não achar, tenta de novo no próximo quadro
    for (let k = 0; k < 6; k++) { a.set(rnd(-1, 1), rnd(-1, 1), rnd(-1, 1)); a.addScaledVector(cu, -a.dot(cu)).normalize(); const di = (longe ? rnd(.75, .95) : Math.sqrt(rnd(.01, .9))) * ALC; b.d.copy(cu).addScaledVector(a, di / R).normalize(); if (Math.abs(b.d.y) > .8 || prof(b.d) > -b.fd) continue; b.r.set(rnd(-1, 1), rnd(-1, 1), rnd(-1, 1)); b.r.addScaledVector(b.d, -b.r.dot(b.d)).normalize(); let livre = true; for (const s of [-1, 0, 1]) { a.copy(b.d).addScaledVector(b.r, s * 45 / R).normalize(); if (prof(a) > -b.fd * .7) livre = false; } for (const x of FROTA) if (x !== b && x.vivo && x.d.distanceTo(b.d) * R < 60 + (x.es + b.es) * 1.8) livre = false; if (!livre) continue; b.vivo = true; b.giro = 0; b.tz = 0; return; }
  }
  let nE = 0;
  function navegar(dt, t, cu, d2) {
    for (const k of ['carga', 'gigante', 'petroleiro', 'cruzeiro', 'pesqueiro', 'veleiro', 'lancha']) if (T[k]) T[k].k = 0; nE = 0; let tenta = 2;
    for (const b of FROTA) {
      if (b.vivo && b.d.distanceTo(cu) * R > ALC * 1.1) b.vivo = false; if (!b.vivo) { if (tenta-- > 0) nascer(b, cu, d2); if (!b.vivo) continue; }
      if ((b.tz -= dt) < 0 && b.vel) { b.tz = .4 + Math.random() * .2; const v = w => { a.copy(b.r).applyAxisAngle(b.d, w); return prof(a.multiplyScalar((30 + b.vel * 8 + b.es * .5) / R).add(b.d).normalize()); }; const f0 = v(0); b.giro = f0 < -b.fd ? Math.sin(t * .05 + b.fase) * .01 : (v(.8) < v(-.8) ? 1 : -1) * Math.min(.35, 5 / (b.es || 20) + .05); if (f0 > -.005 && prof(b.d) > -.01) { b.vivo = false; continue; } }
      if (b.vel) for (const x of FROTA) if (x !== b && x.vivo) { a.copy(x.d).sub(b.d); const di = a.length() * R; if (di < 40 + (x.es + b.es) * 1.1 && a.dot(b.r) > 0) b.giro = (l.crossVectors(b.r, b.d).dot(a) > 0 ? 1 : -1) * Math.min(.35, 6 / b.es + .06); } // outro barco à frente: desvia
      b.r.applyAxisAngle(b.d, b.giro * dt); b.d.addScaledVector(b.r, b.vel * dt / R).normalize(); b.r.addScaledVector(b.d, -b.r.dot(b.d)).normalize();
      const m = b.es > 60 || b.t === 'cruzeiro' ? .012 : .05, on = Math.sin(t * (m > .02 ? 1.1 : .45) + b.fase); l.crossVectors(b.r, b.d);
      u.copy(b.d).addScaledVector(l, on * m - b.giro * .5 + (b.t === 'veleiro' ? .16 : 0)).addScaledVector(b.r, Math.sin(t * .8 + b.fase) * m * .6 - (b.t === 'lancha' ? .09 : 0)).normalize();
      o.copy(b.d).multiplyScalar(R + on * m * 4); poe(b.t, o, u, b.r, b.e);
      if (b.vel > 2 && nE < 39) { const L = b.es * b.e * (.5 + b.vel * .04), ha = b.es * b.e * .28; o.copy(b.d).multiplyScalar(R + .22).addScaledVector(b.r, ha * .6); matriz(o, b.d, b.r, 1); M.scale(S.set(b.es * b.e * .42, 1, L * 1.5)); esteira.setMatrixAt(nE++, M); }
    }
    const vz = Veiculos.derrame(); if (vz) { l.crossVectors(vz.n, vz.u); u.copy(vz.u).addScaledVector(l, .2).addScaledVector(vz.n, .07).normalize(); o.copy(vz.p).multiplyScalar(1 - 1.6 / R); poe('petroleiro', o, u, vz.n, 2.1); } // o que vaza: parado e adernado
    for (const k of ['carga', 'gigante', 'petroleiro', 'cruzeiro', 'pesqueiro', 'veleiro', 'lancha']) if (T[k]) { const t0 = T[k]; t0.m.count = t0.k; t0.m.visible = t0.k > 0; t0.m.instanceMatrix.needsUpdate = true; }
    esteira.count = nE; esteira.visible = nE > 0; esteira.instanceMatrix.needsUpdate = true;
  }
  // ---------- golfinhos (saltos em arco) e baleia (sobe, sopra e mergulha)
  const gol = { t: 0, vivo: false, d: V(), r: V(), n: 0 }, bal = { t: 0, vivo: false, d: V(), r: V(), espera: 14 };
  const JN = coarse ? 24 : 48, gJ = new THREE.BufferGeometry(), jP = new Float32Array(JN * 3); gJ.setAttribute('position', new THREE.BufferAttribute(jP, 3)); const jato = new THREE.Points(gJ, new THREE.PointsMaterial({ size: 2.2, map: luz.material.map, color: 0xe8f4ff, transparent: true, opacity: .5, depthWrite: false })); jato.frustumCulled = false; jato.visible = false; scene.add(jato);
  const perto = (b, cu, lo, hi, fd) => { for (let k = 0; k < 4; k++) { a.set(rnd(-1, 1), rnd(-1, 1), rnd(-1, 1)); a.addScaledVector(cu, -a.dot(cu)).normalize(); b.d.copy(cu).addScaledVector(a, rnd(lo, hi) / R).normalize(); if (prof(b.d) < -fd && Math.abs(b.d.y) < .78) { b.r.crossVectors(b.d, a).multiplyScalar(Math.random() < .5 ? 1 : -1).addScaledVector(a, -.3).normalize(); return true; } } return false; };
  function bichos(dt, t, cu, alt) {
    for (const k of ['golfinho', 'baleia']) if (T[k]) { T[k].k = 0; T[k].m.visible = false; }
    jato.visible = false; if (alt > 420) { gol.vivo = bal.vivo = false; return; }
    if (!gol.vivo) { if ((gol.t -= dt) < 0) { gol.t = 2; if (perto(gol, cu, 45, 150, .03)) { gol.vivo = true; gol.t = 0; gol.n = 3 + (Math.random() * 3 | 0); } } }
    else { gol.t += dt; gol.d.addScaledVector(gol.r, 8.5 * dt / R).normalize(); gol.r.addScaledVector(gol.d, -gol.r.dot(gol.d)).normalize(); if (gol.t > 16 || gol.d.distanceTo(cu) * R > 260 || prof(gol.d) > -.015) { gol.vivo = false; gol.t = rnd(5, 14); }
      else { l.crossVectors(gol.r, gol.d); const la = l.clone(); for (let i = 0; i < gol.n; i++) { const c = ((gol.t + i * .43) % 2.6) / 1.15; if (c > 1) continue; const y = Math.sin(c * Math.PI) * 2.7 - .5, inc = Math.cos(c * Math.PI) * .95; o.copy(gol.d).multiplyScalar(R + y).addScaledVector(la, (i - 2) * 2.4).addScaledVector(gol.r, (i % 3) * 3.1); f.copy(gol.r).multiplyScalar(Math.cos(inc)).addScaledVector(gol.d, Math.sin(inc)); u.crossVectors(la, f).normalize(); poe('golfinho', o, u, f, 1.35); } } }
    if (!coarse || !cru) { if (!bal.vivo) { if ((bal.espera -= dt) < 0) { bal.espera = 4; if (perto(bal, cu, 90, 260, .12)) { bal.vivo = true; bal.t = 0; } } }
      else { bal.t += dt; const c = bal.t / 11; if (c > 1) { bal.vivo = false; bal.espera = rnd(20, 50); } else { bal.d.addScaledVector(bal.r, 3 * dt / R).normalize(); const y = Math.sin(Math.min(1, c * 1.15) * Math.PI) * 3 - 2.6, inc = Math.cos(c * Math.PI) * .22; f.copy(bal.r).multiplyScalar(Math.cos(inc)).addScaledVector(bal.d, Math.sin(inc)); l.crossVectors(bal.r, bal.d); u.crossVectors(l, f).normalize(); o.copy(bal.d).multiplyScalar(R + y); poe('baleia', o, u, f, 1.3);
        const tj = bal.t - 3.6; if (tj > 0 && tj < 3) { jato.visible = true; jato.material.opacity = .5 * (1 - tj / 3) * dia; jato.position.copy(Ancora.mundo.A).add(gr); o.copy(bal.d).multiplyScalar(R + 1.4).addScaledVector(bal.r, 5); for (let i = 0; i < JN; i++) { const k = (i / JN), al = Math.max(0, Math.sin(Math.min(1, (tj + k * .8) / 2.6) * Math.PI)) * 9 * k; p.copy(o).addScaledVector(bal.d, al).addScaledVector(l, Math.sin(i * 7.1) * k * 1.7).addScaledVector(bal.r, Math.cos(i * 4.3) * k * 1.7); p.sub(Ancora.mundo.A).toArray(jP, i * 3); } gJ.attributes.position.needsUpdate = true; } } } }
    for (const k of ['golfinho', 'baleia']) if (T[k]) { const t0 = T[k]; t0.m.count = t0.k; t0.m.visible = t0.k > 0; t0.m.instanceMatrix.needsUpdate = true; }
  }
  let dia = 1, ativo = false, pronto = 0; const gr = V(), cu = V();
  function esconder() { if (!ativo) return; ativo = false; for (const k in T) T[k].m.visible = false; esteira.visible = luz.visible = jato.visible = false; uRef.set(9, 9, 9); obra = null; primeira = true; for (const b of FROTA) b.vivo = false; }
  return {
    // LUZ NO AR (luzar.js): o farol da praia gira um facho para cada lado
    fachosPerto(p, por) { if (!luz.visible) return; let q = 0; for (const x of farois) { o.copy(x).add(gr); if (q >= 2 || o.distanceToSquared(p) > 9e6) continue; q++; u.copy(x).normalize(); f.set(0, 1, 0).cross(u).normalize(); l.crossVectors(u, f); const w = Planetas.uT.value * .0006 + x.x; z.copy(f).multiplyScalar(Math.cos(w)).addScaledVector(l, Math.sin(w)); por(o, z, .045, 520, 1, .93, .75, .7); por(o, z.negate(), .045, 520, 1, .93, .75, .7); } },
    amostra: k => tipo(k).m, tipos: T, frota: FROTA, golfinhos: gol, baleia: bal,
    // camPos e cen em mundo; sol: direção Terra→Sol
    atualizar(dt, t, camPos, cen, sol) {
      cu.copy(camPos).sub(cen); const d = cu.length(); if (d > R + 1500) { esconder(); return; } cu.multiplyScalar(1 / d);
      const novo = ativo; ativo = true; gr.copy(cen); dia = Utils.clamp(cu.dot(sol) * 3 + .4, .12, 1);
      if (uRef.distanceToSquared(cu) > (90 / R) ** 2) { if (!obra) { uRef.copy(cu); obra = construir(cu.clone()); } }
      if (obra) { prazo = performance.now() + (primeira ? 5 : coarse ? .8 : 1.2); if (obra.next().done) { obra = null; primeira = false; } }
      navegar(dt, t, cu, novo && ++pronto > 40); bichos(dt, t, cu, d - R);
      for (const k in T) T[k].m.position.copy(cen); esteira.position.copy(cen);
      const n = 1 - Utils.clamp((cu.dot(sol) + .02) / .2, 0, 1); uNoM.value = n; luz.visible = n > .02 && farois.length > 0; if (luz.visible) { const AN = Ancora.mundo.A; luz.position.copy(cen).add(AN); const A = gL.attributes.position; let q = 0; for (const x of farois) if (q < 24) A.setXYZ(q++, x.x - AN.x, x.y - AN.y, x.z - AN.z); gL.setDrawRange(0, q); A.needsUpdate = true; luz.material.opacity = n * (.25 + .75 * Math.pow(Math.max(0, Math.sin(t * 1.4)), 6)); }
    },
  };
})();
