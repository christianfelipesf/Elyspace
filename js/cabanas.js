'use strict';
/* ============================================================
   MÓDULO: Cabanas — gente que mora na montanha: lugarejos de poucas casas nas encostas mansas da serra
   · da(...) decide quem mora em cada quadrado de CQ u (sempre o mesmo resultado). A paisagem põe as casas perto da câmera, com janelas acesas à noite;
   · de longe, cada casa é um ponto de luz no MESMO lugar: quem voa até a luz encontra a casa. O ponto cede às janelas quando a nave chega.
   ============================================================ */
const Cabanas = (() => {
  const CQ = 900, ALC = Cena.lite ? 9000 : 15000, NP = Cena.lite ? 500 : 1500, R = Config.terraR, h = Mundos.h3, V = () => new THREE.Vector3(), memo = new Map(), NADA = [];
  const MAD = [[.5, .34, .22], [.62, .45, .3], [.42, .3, .24], [.72, .66, .58], [.55, .26, .18]]; // madeira, pedra clara, barro
  function em(ia, sg, b, c) { const r2 = R * R - b * b - c * c; if (r2 <= 0) return null; const a = Math.sqrt(r2); if (a < Math.abs(b) || a < Math.abs(c)) return null; const d = [0, 0, 0]; d[ia] = sg * a / R; d[(ia + 1) % 3] = b / R; d[(ia + 2) % 3] = c / R; return d; }
  const mora = d => { const c = Planetas.campoTerra(d[0], d[1], d[2]); return c.v > .2 && c.v < .8 && c.cid < .02 && c.lago < -.05 && c.rio > .08 && !(c.pista > 0); };
  // casas do quadrado (i, j) da face: { d: direção no globo, yaw, e: tamanho, cor, luz: 0 a 1 }
  function da(ia, sg, i, j) {
    const k = ((ia * 2 + (sg > 0 ? 0 : 1)) * 65536 + i + 32768) * 65536 + j + 32768; let l = memo.get(k); if (l) return l; if (memo.size > 9000) memo.clear(); l = NADA; const s = 5000 + ia * 2 + (sg > 0 ? 0 : 1), H = n => h(i, j, s + n * 11);
    if (H(0) < .65) { const b = (i + .2 + .6 * H(1)) * CQ, c = (j + .2 + .6 * H(2)) * CQ, m = em(ia, sg, b, c);
      if (m && Math.abs(m[1]) < .82 && mora(m)) { const n = 2 + (H(3) * H(3) * 7 | 0), P = []; for (let q = 0; q < n * 3 && P.length < n; q++) { const w = H(10 + q) * 6.283, r = 14 + 110 * H(40 + q), x = b + Math.cos(w) * r, y = c + Math.sin(w) * r; if (P.some(p => (p.x - x) ** 2 + (p.y - y) ** 2 < 420)) continue;
          const d = em(ia, sg, x, y); if (!d || Paisagem.inclinacao(d[0], d[1], d[2]) > .045 || !mora(d) || Paisagem.naRua(d[0], d[1], d[2])) continue; P.push({ x, y, d, yaw: H(70 + q) * 6.283, e: .85 + .4 * H(100 + q), cor: MAD[H(130 + q) * 5 | 0], luz: H(160 + q) < .85 ? .5 + .5 * H(190 + q) : 0 }); }
        if (P.length) l = P; } }
    memo.set(k, l); return l;
  }
  // ---------- as luzes vistas de longe
  const g = new THREE.BufferGeometry(), pP = new Float32Array(NP * 3), pL = new Float32Array(NP), U = { uN: { value: 0 }, uPx: { value: 700 } }; for (const [n, a, k] of [['position', pP, 3], ['aL', pL, 1]]) g.setAttribute(n, new THREE.BufferAttribute(a, k)); g.setDrawRange(0, 0);
  const luzes = new THREE.Points(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor, uniforms: U,
    vertexShader: `attribute float aL;uniform float uPx;varying vec3 c;void main(){vec4 m=modelViewMatrix*vec4(position,1.);float d=length(m.xyz);c=mix(vec3(1.,.55,.22),vec3(1.,.8,.5),fract(aL*7.))*(.7+aL*1.1)*step(.01,aL)*smoothstep(160.,600.,d)*(1.-smoothstep(${(ALC * .6).toFixed(1)},${ALC.toFixed(1)},d));m.xyz*=.985;gl_Position=projectionMatrix*m;gl_PointSize=aL<.01?0.:clamp(9.*uPx/d,6.5,30.);}`,
    fragmentShader: 'precision highp float;uniform float uN;varying vec3 c;void main(){float r=length(gl_PointCoord-.5)*2.;if(r>1.)discard;gl_FragColor=vec4(c*(pow(1.-r,2.5)*.6+smoothstep(.42,.12,r))*uN,0.);}' }));
  luzes.frustumCulled = false; luzes.visible = false; luzes.renderOrder = 3; if (Cena.ultra) luzes.layers.set(1); Cena.scene.add(luzes);
  const A = V(), c0 = V(1), novo = V(); c0.set(1e12, 0, 0); let tarefa = null, prazo = 0;
  function* busca(cx, cy, cz) { // do centro para fora não importa: a troca é de uma vez, no fim
    const c = [cx, cy, cz], P = [], L = [], lim = R / Math.sqrt(3) - ALC;
    for (let ia = 0; ia < 3; ia++) for (const sg of [1, -1]) { if (sg * c[ia] < lim) continue; const b = c[(ia + 1) % 3], e = c[(ia + 2) % 3], n = Math.ceil(ALC / CQ), i0 = Math.floor(b / CQ), j0 = Math.floor(e / CQ);
      for (let i = i0 - n; i <= i0 + n; i++) for (let j = j0 - n; j <= j0 + n; j++) { if ((i - i0) ** 2 + (j - j0) ** 2 > n * n) continue; if (performance.now() > prazo) yield; for (const q of da(ia, sg, i, j)) if (q.luz && L.length < NP) { const r = R + Planetas.alturaMalha(q.d[0], q.d[1], q.d[2]) + 5; P.push(q.d[0] * r - cx, q.d[1] * r - cy, q.d[2] * r - cz); L.push(q.luz); } } }
    pP.set(P); pL.set(L); A.set(cx, cy, cz); g.setDrawRange(0, L.length); g.attributes.position.needsUpdate = g.attributes.aL.needsUpdate = true;
  }
  // cl: câmera em relação ao centro da Terra
  function atualizar(cen, cl, terra) {
    const d = cl.length(), hs = cl.dot(Planetas.uSol.value) / (d * Planetas.uSol.value.length()), n = 1 - Paisagem.sst(-.03, .1, hs); if (!terra || d - R > 12000 || n <= 0) { luzes.visible = false; return; }
    novo.copy(cl).multiplyScalar(R / d); if (!tarefa && novo.distanceToSquared(c0) > 4e6) { c0.copy(novo); tarefa = busca(novo.x, novo.y, novo.z); }
    if (tarefa) { prazo = performance.now() + .7; if (tarefa.next().done) tarefa = null; }
    luzes.visible = g.drawRange.count > 0; luzes.position.copy(cen).add(A); U.uN.value = n; U.uPx.value = Cena.ren.domElement.height * .9;
  }
  return { da, CQ, atualizar, info: () => g.drawRange.count, pontos: () => [pP, A] };
})();
