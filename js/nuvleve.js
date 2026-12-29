'use strict';
/* ============================================================
   MÓDULO: NuvLeve — nuvens leves dos outros mundos com ar (médio e desempenho; no ultra só entram se as volumétricas saírem por peso)
   A Terra já tem as dela (planetas.js), espalhadas pelo globo. Aqui o mundo pode ter 50 mil u de raio: em vez de cobrir tudo, um punhado de
   nuvens acompanha a nave. A que fica para trás reaparece à frente, já apagada pela distância, então ninguém a vê nascer.
   Altura, quantidade e cor são as mesmas do ultra (Nuvens.camada). Posições relativas à câmera, feitas em JS: não tremem longe da origem.
   ============================================================ */
const NuvLeve = (() => {
  const { scene } = Cena, cru = Cena.cru, lite = Cena.lite, V = () => new THREE.Vector3(), { suave, clamp } = Utils, RA = 2800;
  const VS = `attribute vec3 aP;attribute vec4 aS;uniform vec3 uRel,uUp,uAnc;uniform mat3 uQ;uniform float uRa,uK,uLm;varying vec2 vUv;varying vec3 vC,vR;varying float vSeed,vH,vD,vSz,vA,vAl;${NuvSprite.VAR + 'varying vec3 vV;'}
#include <fog_pars_vertex>
void main(){vec3 q=uQ*aP,c=q+uRel;vR=normalize(q+uQ*uAnc);vC=mod(aP,vec3(4096.));vUv=position.xy;vSeed=aS.y;vH=aS.z;vec3 h=c-uUp*dot(c,uUp);vA=smoothstep(uRa,uRa*.7,length(h))*uK;vSz=aS.x;vec3 e0_=normalize(cross(uUp,abs(uUp.y)<.9?vec3(0.,1.,0.):vec3(1.,0.,0.))),n0_=cross(e0_,uUp);float gy_=aS.y*43.;vec3 Ea=e0_*cos(gy_)-n0_*sin(gy_),Na=e0_*sin(gy_)+n0_*cos(gy_);${NuvSprite.CARTAO('c', 'vSz', 'aS.y', 'Ea', 'Na', 'uUp', '1.')}vV=-(c+of_*vSz*step(.004,vPto));
vAl=aS.w+dot(of_,vR)*vSz; // altura deste pedaço: some macio antes de encostar no chão
vec4 mvPosition=vec4(mat3(viewMatrix)*(c+of_*vSz*step(.004,vPto)),1.);vD=length(mvPosition.xyz);gl_Position=vA<.01?vec4(2.,2.,2.,1.):projectionMatrix*mvPosition;
#include <fog_vertex>
}`;
  const FS = `precision highp float;uniform mat3 uMt;uniform vec3 uSol,uTom,uUp;varying float vD,vSz,vA,vAl;varying vec3 vR,vV;
#include <fog_pars_fragment>
${NuvSprite.VAR + NuvSprite.LUZ}
void main(){float cl;vec4 t=nuvemT(uSol,vR,normalize(vV),vD/vSz,cl);float a=t.a*smoothstep(0.,60.,vAl)*vA;if(a<.01)discard;float nl=dot(vR,uSol),day=smoothstep(-.1,.28,nl);vec3 k=mix(t.rgb*vec3(.36,.4,.54),t.rgb,day)*uTom;gl_FragColor=vec4(max(uMt*k,0.),a);
#include <fog_fragment>
}`;
  // punhado de bolotas: n lugares · P: posição em torno do centro do mundo · S: tamanho, semente, altura na nuvem
  function novo(n) {
    const g = new THREE.InstancedBufferGeometry(); NuvSprite.geo(g); g.instanceCount = 0;
    const P = new THREE.InstancedBufferAttribute(new Float32Array(n * 3), 3), S = new THREE.InstancedBufferAttribute(new Float32Array(n * 4), 4); g.setAttribute('aP', P); g.setAttribute('aS', S);
    const u = THREE.UniformsUtils.merge([THREE.UniformsLib.fog]); Object.assign(u, { uRel: { value: V() }, uAnc: { value: V() }, uUp: { value: V() }, uSol: { value: V() }, uTom: { value: V() }, uMt: Planetas.uMt, uQ: { value: new THREE.Matrix3() }, uRa: { value: RA }, uLm: { value: 0 }, uNvT: { value: NuvSprite.tex }, uK: { value: 0 } });
    const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ uniforms: u, vertexShader: VS, fragmentShader: FS, fog: true, transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.SrcAlphaFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor }));
    m.frustumCulled = false; m.visible = false; m.renderOrder = 1; if (Cena.ultra) m.layers.set(1); Planetas.relCam(m, u.uRel); scene.add(m); return { m, u, g, P, S };
  }
  const NC = cru ? 22 : 34, NB = cru ? 2 : 3, L = novo(NC * NB), nv = [...Array(NC)].map(() => ({ d: V(), on: false }));
  const up = V(), e = V(), f = V(), d = V(), t1 = V(), t2 = V(), ant = V(), rd = (a, b) => a + Math.random() * (b - a);
  const AL = Ancora.nova(); L.u.uAnc.value = AL.A; let c0 = null, k = null, usa = 0;
  // nasce em volta da nave; com rumo, nasce à frente dela
  function nascer(i, r0, r1, rumo) {
    const o = nv[i], R = c0.R, g = rumo ? rd(-1.4, 1.4) : rd(0, 6.283), r = r0 + (r1 - r0) * Math.sqrt(Math.random()); if (rumo) { e.copy(rumo); } else { e.set(up.y, -up.x, .01).addScaledVector(up, -.01 * up.z).normalize(); } f.crossVectors(up, e);
    const x = r / (R + k.b); o.d.copy(up).addScaledVector(e, Math.cos(g) * Math.tan(Math.min(1.2, x))).addScaledVector(f, Math.sin(g) * Math.tan(Math.min(1.2, x))).normalize(); o.on = true;
    const esc = clamp((k.t - k.b) / 260, .8, 1.7), base = R + k.b + 40 + rd(0, 90) * esc; t1.crossVectors(o.d, e).normalize(); t2.crossVectors(o.d, t1);
    for (let b = 0; b < NB; b++) { let T = rd(270, 520) * esc * (b ? rd(.45, .7) : 1); const j = i * NB + b, q = Math.random() * 6.283; d.copy(o.d).multiplyScalar(base + T * .36).addScaledVector(t1, b ? Math.cos(q) * T : 0).addScaledVector(t2, b ? Math.sin(q) * T : 0); { const rl = c0.mesh.userData && c0.mesh.userData.rel; if (rl) { const alto = T * .36, l = d.length(), kc = Orografia.cabe(v => Planetas.alturaDe(rl, v.x, v.y, v.z) * (c0.K || 1), d, T * .6, l - R - alto - 25); if (kc) { T *= kc; d.setLength(l - alto * (1 - kc)); } else T = 1; } } /* não coube entre os morros: fica um ponto, até renascer adiante */ Lt[j].p.copy(d); Lt[j].s = [T, Math.random(), 1, d.length() - R]; }
  }
  // da mais distante para a mais próxima: a de trás não pode ser pintada por cima da de frente
  const Lt = Array.from({ length: NC * NB }, () => ({ p: V(), s: [0, 0, 0, 0], q: 0, cg: 0, A: 1, eixos(E, N) { e0.crossVectors(up, Math.abs(up.y) < .9 ? EY : EX).normalize(); n0.crossVectors(e0, up); const g = this.s[1] * 43, c = Math.cos(g), s = Math.sin(g); E.copy(e0).multiplyScalar(c).addScaledVector(n0, -s); N.copy(e0).multiplyScalar(s).addScaledVector(n0, c); } })), od = [], e0 = V(), n0 = V(), EY = new THREE.Vector3(0, 1, 0), EX = new THREE.Vector3(1, 0, 0);
  const bolotas = NuvPerto.nova(scene, { uSol: L.u.uSol, uUp: L.u.uUp, uTom: L.u.uTom, uK: L.u.uK, uMt: Planetas.uMt, uEsc: { value: 1 } }, 'uniform mat3 uMt;uniform vec3 uTom;uniform float uK;', 'float day=smoothstep(-.1,.28,dot(uUp,uSol));vec3 k=mix(c*vec3(.36,.4,.54),c,day)*uTom;gl_FragColor=vec4(max(uMt*k,0.),a*uK);', NuvPerto.MAX); bolotas.pos = V(); L.bolotas = bolotas;
  function ordenar(p) { od.length = 0; for (let j = 0; j < usa * NB; j++) { Lt[j].q = Lt[j].p.distanceToSquared(p); const o = Lt[j]; o.x = o.p.x; o.y = o.p.y; o.z = o.p.z; o.T = o.s[0]; o.s1 = o.s[1]; o.pr = 1 - suave(RA * .7, RA, Math.sqrt(o.q)); od.push(o); } od.sort((a, b) => b.q - a.q); od.forEach((o, j) => { L.P.array.set([o.p.x - AL.A.x, o.p.y - AL.A.y, o.p.z - AL.A.z], j * 3); L.S.array.set(o.s, j * 4); }); L.P.needsUpdate = L.S.needsUpdate = true; }
  // c: mundo mais próximo com ar, ou null · pos: nave
  let qtd = 1;
  function atualizar(dt, c, pos, cam) {
    if (!c || c.mesh === Espaco.terra || Nuvens.on || Cena.op.nuvens === 'nao' || c.tipo === undefined) { L.m.visible = bolotas.m.visible = false; c0 = null; return; }
    up.copy(pos).sub(c.mesh.position); const r = up.length(), alt = r - c.R; if (alt > 3200 || c.R < 900) { L.m.visible = bolotas.m.visible = false; c0 = null; return; } const anc = AL.em(up); pr.copy(up); up.multiplyScalar(1 / r);
    const novas = !c0 || c0.mesh !== c.mesh || qtd !== Cena.op.nuvQtd; if (novas) { qtd = Cena.op.nuvQtd; c0 = c; k = Nuvens.camada(c); usa = Math.max(3, Math.round(NC * clamp(.12 + k.cob, 0, 1) * qtd)); ant.copy(up); for (let i = 0; i < usa; i++) nascer(i, 200, RA); L.g.instanceCount = usa * NB; L.u.uTom.value.set(...k.tom).multiplyScalar(1 - .22 * clamp(Raios.u.uTemp.value, 0, 1)); L.u.uK.value = 0; }
    t2.copy(up).sub(ant); const andou = t2.lengthSq() * c.R * c.R > 400; if (andou) ant.copy(up); // só procura quem ficou para trás depois de andar
    if (andou) { t2.addScaledVector(up, -t2.dot(up)).normalize(); const rumo = d3.copy(t2), lim = RA * 1.04 / c.R; for (let i = 0; i < usa; i++) if (nv[i].d.distanceTo(up) > lim) nascer(i, RA * .86, RA, rumo); }
    if (anc || novas || pr.distanceToSquared(antO) > 3600) { antO.copy(pr); ordenar(pr); }
    const F = Furacao.estado, alvo = suave(3200, 1500, alt) * (1 - F.olho) * (1 - suave(.02, .3, Planetas.uFo.value.x + Planetas.uFo.value.y)); L.u.uK.value += (alvo - L.u.uK.value) * Math.min(1, dt * 1.2); L.u.uUp.value.copy(up); L.u.uSol.value.copy((c.mesh.material.uniforms || L.u).uSol.value); L.m.position.copy(c.mesh.position).add(AL.A); L.m.visible = L.u.uK.value > .01; bolotas.pos.copy(c.mesh.position); L.u.uLm.value = bolotas.atualizar(L.m.visible && Cena.op.nuvPerto ? od : [], pr, up);
  }
  const d3 = V(), pr = V(), antO = V(); return { atualizar, novo, L, get n() { return usa; }, cru, lite };
})();
