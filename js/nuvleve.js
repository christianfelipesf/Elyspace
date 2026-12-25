'use strict';
/* ============================================================
   MÓDULO: NuvLeve — nuvens leves dos outros mundos com ar (médio e desempenho; no ultra só entram se as volumétricas saírem por peso)
   A Terra já tem as dela (planetas.js), espalhadas pelo globo. Aqui o mundo pode ter 50 mil u de raio: em vez de cobrir tudo, um punhado de
   nuvens acompanha a nave. A que fica para trás reaparece à frente, já apagada pela distância, então ninguém a vê nascer.
   Altura, quantidade e cor são as mesmas do ultra (Nuvens.camada). Posições relativas à câmera, feitas em JS: não tremem longe da origem.
   ============================================================ */
const NuvLeve = (() => {
  const { scene } = Cena, cru = Cena.cru, lite = Cena.lite, V = () => new THREE.Vector3(), { suave, clamp } = Utils, RA = 2800;
  const VS = `attribute vec3 aP;attribute vec4 aS;uniform vec3 uRel,uUp,uAnc;uniform mat3 uQ;uniform float uRa,uK;varying vec2 vUv;varying vec3 vC,vR;varying float vSeed,vH,vD,vSz,vA,vAl;${NuvSprite.VAR + 'varying vec3 vV;'}
#include <fog_pars_vertex>
void main(){vec3 q=uQ*aP,c=q+uRel;vR=normalize(q+uQ*uAnc);vC=mod(aP,vec3(4096.));vec3 rt=vec3(viewMatrix[0][0],viewMatrix[1][0],viewMatrix[2][0]),up=vec3(viewMatrix[0][1],viewMatrix[1][1],viewMatrix[2][1]);
vUv=position.xy;vSeed=aS.y;vH=aS.z;vec3 h=c-uUp*dot(c,uUp);vA=smoothstep(uRa,uRa*.7,length(h))*uK;vSz=aS.x;${NuvSprite.EIXOS.replaceAll('UPN', 'uUp').replaceAll('CEN_', 'c') + 'vec3 e0_=normalize(cross(uUp,abs(uUp.y)<.9?vec3(0.,1.,0.):vec3(1.,0.,0.))),n0_=cross(e0_,uUp);float gy_=aS.y*43.;vec3 Ea=e0_*cos(gy_)-n0_*sin(gy_),Na=e0_*sin(gy_)+n0_*cos(gy_);' + NuvSprite.CARTAO('aS.y', 'Ea', 'Na') + 'rt=Ub;up=Uc*asp_;vV=-(c+(rt*position.x+up*position.y)*vSz);'}
vAl=aS.w+dot(rt*position.x+up*position.y,vR)*vSz; // altura deste pedaço: some macio antes de encostar no chão
vec4 mvPosition=vec4(mat3(viewMatrix)*(c+(rt*position.x+up*position.y)*vSz),1.);vD=length(mvPosition.xyz);gl_Position=vA<.01?vec4(2.,2.,2.,1.):projectionMatrix*mvPosition;
#include <fog_vertex>
}`;
  const FS = `precision highp float;uniform mat3 uMt;uniform vec3 uSol,uTom,uUp;varying float vD,vSz,vA,vAl;varying vec3 vR,vV;
#include <fog_pars_fragment>
${NuvSprite.VAR + NuvSprite.LUZ}
void main(){float cl;vec4 t=nuvemT(uSol,vR,normalize(vV),cl);float a=t.a*smoothstep(.12,.55,vD/vSz)*smoothstep(0.,60.,vAl)*vA;if(a<.01)discard;float nl=dot(vR,uSol),day=smoothstep(-.1,.28,nl);vec3 k=mix(t.rgb*vec3(.36,.4,.54),t.rgb,day)*uTom;gl_FragColor=vec4(max(uMt*k,0.),a);
#include <fog_fragment>
}`;
  // punhado de bolotas: n lugares · P: posição em torno do centro do mundo · S: tamanho, semente, altura na nuvem
  function novo(n) {
    const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, -1, 1, 0, 1, 1, 0], 3)); g.setIndex([0, 1, 2, 1, 3, 2]); g.instanceCount = 0;
    const P = new THREE.InstancedBufferAttribute(new Float32Array(n * 3), 3), S = new THREE.InstancedBufferAttribute(new Float32Array(n * 4), 4); g.setAttribute('aP', P); g.setAttribute('aS', S);
    const u = THREE.UniformsUtils.merge([THREE.UniformsLib.fog]); Object.assign(u, { uRel: { value: V() }, uAnc: { value: V() }, uUp: { value: V() }, uSol: { value: V() }, uTom: { value: V() }, uMt: Planetas.uMt, uQ: { value: new THREE.Matrix3() }, uRa: { value: RA }, uNvT: { value: NuvSprite.tex }, uK: { value: 0 } });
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
    for (let b = 0; b < NB; b++) { const j = i * NB + b, T = rd(270, 520) * esc * (b ? rd(.45, .7) : 1), q = Math.random() * 6.283; d.copy(o.d).multiplyScalar(base + T * .36).addScaledVector(t1, b ? Math.cos(q) * T : 0).addScaledVector(t2, b ? Math.sin(q) * T : 0); L.P.array.set([d.x - AL.A.x, d.y - AL.A.y, d.z - AL.A.z], j * 3); L.S.array.set([T, Math.random(), 1, d.length() - R], j * 4); L.P.addUpdateRange(j * 3, 3); L.S.addUpdateRange(j * 4, 4); }
    L.P.needsUpdate = L.S.needsUpdate = true;
  }
  for (const a of [L.P, L.S]) a.onUpload(() => a.clearUpdateRanges());
  // c: mundo mais próximo com ar, ou null · pos: nave
  function atualizar(dt, c, pos, cam) {
    if (!c || c.mesh === Espaco.terra || Nuvens.on || c.tipo === undefined) { L.m.visible = false; c0 = null; return; }
    up.copy(pos).sub(c.mesh.position); const r = up.length(), alt = r - c.R; if (alt > 3200 || c.R < 900) { L.m.visible = false; c0 = null; return; } if (AL.em(up)) { Ancora.mover(L.P.array, 3, AL.d); L.P.clearUpdateRanges(); L.P.needsUpdate = true; } up.multiplyScalar(1 / r);
    if (!c0 || c0.mesh !== c.mesh) { c0 = c; k = Nuvens.camada(c); usa = Math.max(3, Math.round(NC * clamp(.12 + k.cob, 0, 1))); ant.copy(up); for (let i = 0; i < usa; i++) nascer(i, 200, RA); L.g.instanceCount = usa * NB; L.u.uTom.value.set(...k.tom).multiplyScalar(1 - .22 * clamp(Raios.u.uTemp.value, 0, 1)); L.u.uK.value = 0; }
    t2.copy(up).sub(ant); const andou = t2.lengthSq() * c.R * c.R > 400; if (andou) ant.copy(up); // só procura quem ficou para trás depois de andar
    if (andou) { t2.addScaledVector(up, -t2.dot(up)).normalize(); const rumo = d3.copy(t2), lim = RA * 1.04 / c.R; for (let i = 0; i < usa; i++) if (nv[i].d.distanceTo(up) > lim) nascer(i, RA * .86, RA, rumo); }
    const F = Furacao.estado, alvo = suave(3200, 1500, alt) * (1 - F.olho) * (1 - suave(.02, .3, Planetas.uFo.value.x + Planetas.uFo.value.y)); L.u.uK.value += (alvo - L.u.uK.value) * Math.min(1, dt * 1.2); L.u.uUp.value.copy(up); L.u.uSol.value.copy((c.mesh.material.uniforms || L.u).uSol.value); L.m.position.copy(c.mesh.position).add(AL.A); L.m.visible = L.u.uK.value > .01;
  }
  const d3 = V(); return { atualizar, novo, L, get n() { return usa; }, cru, lite };
})();
