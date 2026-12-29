'use strict';
/* ============================================================
   MÓDULO: Alturas — o vento cresce com a altura e bate forte nas montanhas, como na vida real
   serra/vale: relevo em volta, para as nuvens baixas (nuvens.js) e as águias (vida.js).
   k (0–1) = altura da nave (sobe até ~1,3 vez a altura de escala do ar e some onde o ar acaba) + relevo alto embaixo dela, com rajadas lentas.
   Quem usa: vento.js (copas, grama e nuvens na montanha), game.js (empurra a nave de lado e treme), sons.js (vento forte e uivo), e os fiapos de ar daqui.
   FIAPOS: riscos largos e macios que correm na direção do vento. Vivem numa caixa que dá a volta em torno da câmera; nunca passam perto dela.
   ============================================================ */
const Alturas = (() => {
  const { scene } = Cena, lite = Cena.lite || Cena.coarse || Cena.cru, { clamp } = Utils, V = () => new THREE.Vector3(), suave = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
  const e = { k: 0, monte: 0, serra: 0, vale: 300, raj: 0, puxa: V(), oro: Orografia.novo(), exp: 1, sobe: 0 }, d = V(), des = V(), CX = 340, N = lite ? 14 : 44; let t = Math.random() * 300, tM = 0, alvoM = 0, alvoS = 0, alvoV = 300; const q1 = V(), q2 = V(), q3 = V(), ult = V(), oroN = Orografia.novo(), P0 = V(), cu = V(), ce = V(), cn = V(); let hc = 0;
  const g = new THREE.InstancedBufferGeometry(), s = new Float32Array(N * 4); for (let i = 0; i < s.length; i++) s[i] = Math.random();
  g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, -1, 1, 0, 1, 1, 0], 3)); g.setIndex([0, 1, 2, 1, 3, 2]); g.setAttribute('aS', new THREE.InstancedBufferAttribute(s, 4)); g.instanceCount = N;
  const u = { uD: { value: V() }, uO: { value: V() }, uUp: { value: V() }, uK: { value: 0 }, uIn: { value: new THREE.Vector4() }, uLe: { value: V() }, uNo: { value: V() }, uHc: { value: 1e4 }, uT: { value: 0 }, uSol: Planetas.uSol }, m = new THREE.Mesh(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: u,
    vertexShader: `attribute vec4 aS;uniform vec3 uD,uO,uUp,uLe,uNo;uniform vec4 uIn;uniform float uK,uT,uHc;varying vec2 vQ;varying float vA,vS;
float livre(vec3 c){float e=dot(c,uLe),n=dot(c,uNo);return uHc+dot(c,uUp)-(e>0.?uIn.x*e:-uIn.y*e)-(n>0.?uIn.z*n:-uIn.w*n);} // altura sobre a encosta
void main(){vec3 c=(fract(aS.xyz+uO)-.5)*${CX.toFixed(1)};float r=length(c),L=22.+34.*aS.w;vec3 l=cross(uD,c/max(r,1.));float q=length(l);vS=aS.w*40.;vQ=position.xy;
vA=uK*smoothstep(45.,90.,r)*smoothstep(${(CX / 2).toFixed(1)},${(CX * .34).toFixed(1)},r)*smoothstep(.25,.6,q)*(.5+.5*sin(uT*.5+aS.w*40.));vA*=smoothstep(10.,45.,min(livre(c),min(livre(c+uD*L),livre(c-uD*L))));if(vA<.01){gl_Position=vec4(2.,2.,2.,1.);return;}
gl_Position=projectionMatrix*vec4(mat3(viewMatrix)*(c+uD*position.x*L+l/q*(position.y*(5.+4.*aS.w)+sin(position.x*2.+vS)*3.)),1.);}`,
    fragmentShader: `precision highp float;uniform vec3 uSol,uUp;varying vec2 vQ;varying float vA,vS;void main(){float y=1.-abs(vQ.y),x=1.-abs(vQ.x),a=y*y*smoothstep(0.,.7,x)*vA*.085;if(a<.004)discard;float l=smoothstep(-.12,.25,dot(uUp,normalize(uSol)));gl_FragColor=vec4(mix(vec3(.05,.07,.1),vec3(.93,.96,1.),l),a);}` }));
  m.frustumCulled = false; m.visible = false; m.renderOrder = 4; scene.add(m);
  // relevo em volta: serra = há montanha alta por perto (mesmo com a nave no vale) · vale = altura da meia encosta
  function volta(r, R) { q1.set(0, 1, 0).cross(r); if (q1.lengthSq() < 1e-6) q1.set(1, 0, 0); q1.normalize(); q2.crossVectors(r, q1); let mx = 0, mn = 1e9, alto = 0, v0 = 0; for (let i = 0; i < 9; i++) { const l = i ? (i & 1 ? 900 : 2000) / R : 0, a = i * .785; q3.copy(r).addScaledVector(q1, Math.cos(a) * l).addScaledVector(q2, Math.sin(a) * l).normalize(); const c = Planetas.campoTerra(q3.x, q3.y, q3.z), v = c.v * (.42 + .58 * suave(170, 430, c.h)); if (!i) v0 = v; mx = Math.max(mx, v); mn = Math.min(mn, c.h); alto = Math.max(alto, c.h); }
    alvoS = suave(.4, .8, mx); alvoM = Math.max(suave(.26, .5, v0), alvoS * .6); alvoV = Math.max(0, mn) + (alto - Math.max(0, mn)) * .4; }
  // CHÃO em volta da câmera (altura e quatro inclinações): o fiapo é um risco comprido e reto, e saía de dentro da encosta
  function chao(s, h) { const c = q3.copy(s.cam.position).sub(P0.copy(s.P.mesh.position)), r = c.length(), L = 130; u.uUp.value.copy(s.radial); cu.copy(c).multiplyScalar(1 / r); ce.set(0, 1, 0).cross(cu); if (ce.lengthSq() < 1e-6) ce.set(1, 0, 0); ce.normalize(); cn.crossVectors(cu, ce); const h0 = h(cu), H = (e, x) => (h(q1.copy(cu).multiplyScalar(r).addScaledVector(e, x).normalize()) - h0) / L; u.uIn.value.set(H(ce, L), H(ce, -L), H(cn, L), H(cn, -L)); u.uLe.value.copy(ce); u.uNo.value.copy(cn); hc = h0; }
  // s: { dt, P, pos, alt, radial, rho, ativo, solo }
  function atualizar(s) {
    const { dt, P } = s, ar = s.ativo && P && !P.sol && !P.vazio && P.rho0 > 0; if (!ar) { e.k = e.monte = e.serra = e.raj = 0; e.puxa.set(0, 0, 0); m.visible = false; return; }
    t += dt; tM -= dt; if (tM <= 0) { tM = .5; alvoM = alvoS = 0; oroN.k = 1; oroN.sobe = oroN.abrigo = 0; if (P.nome === 'Terra' || P.mesh.userData && P.mesh.userData.rel) if (s.alt < 3600) { const h = x => s.superf(P, x); q1.copy(Vento.u.uVD.value).addScaledVector(s.radial, -s.radial.dot(Vento.u.uVD.value)); if (q1.lengthSq() > 1e-4) Orografia.em(h, q2.copy(s.radial).multiplyScalar(h(s.radial)), q1.normalize(), oroN); chao(s, h); }  if (P.nome === 'Terra' && s.alt < 4000) volta(s.radial, P.R); if (ult.distanceToSquared(s.radial) * P.R * P.R > 9e6) { e.serra = alvoS; e.vale = alvoV; e.monte = alvoM; } ult.copy(s.radial); } // chegou de uma vez (partida, dobra): já entra pronto
    const j = Math.min(1, dt * .5); e.serra += (alvoS - e.serra) * j; e.vale += (alvoV - e.vale) * j; e.monte += (alvoM - e.monte) * Math.min(1, dt * .8); { const p = suave(700, 120, s.alt - Math.max(0, hc - P.R)), i = Math.min(1, dt * .9); e.exp += (1 + (oroN.k - 1) * p - e.exp) * i; e.sobe += ((oroN.sobe - oroN.abrigo * .7) * p - e.sobe) * i; } e.raj = .5 + .3 * Math.sin(t * .43) + .2 * Math.sin(t * 1.07 + 2);
    const alto = suave(50, P.H * 1.3, s.alt) * suave(.03, .26, s.rho / P.rho0); e.k = clamp(alto * .8 + e.monte * .6 * suave(P.H * 2, P.H * .5, s.alt), 0, 1) * (.65 + .35 * e.raj);
    d.copy(Vento.u.uVD.value).addScaledVector(s.radial, -s.radial.dot(Vento.u.uVD.value)); if (d.lengthSq() < 1e-4) d.set(1, 0, 0).addScaledVector(s.radial, -s.radial.x); d.normalize();
    if (s.solo) e.puxa.set(0, 0, 0); else e.puxa.copy(d).multiplyScalar(7 * e.k * e.raj * e.exp).addScaledVector(s.radial, 6 * e.sobe * Math.min(1.3, Vento.u.uVF.value)); // de frente para a encosta o ar levanta a nave; atrás do morro ele desce
    m.visible = e.k > .12 && dt >= 0; if (!m.visible) return; des.addScaledVector(d, dt * (18 + 60 * e.k) / CX); des.set(des.x % 1, des.y % 1, des.z % 1);
    u.uK.value = suave(.12, .8, e.k); u.uT.value = t; u.uD.value.copy(d); u.uUp.value.copy(s.radial); u.uHc.value = s.alt < 1500 ? s.cam.position.distanceTo(s.P.mesh.position) - hc : 1e4;
  }
  m.onBeforeRender = (r, sc, cam) => { const c = m.position.setFromMatrixPosition(cam.matrixWorld), f = (x, y) => ((x - y / CX) % 1 + 1) % 1; u.uO.value.set(f(des.x, c.x), f(des.y, c.y), f(des.z, c.z)); m.material.uniformsNeedUpdate = true; }; // a caixa anda com a câmera sem arrastar os fiapos
  return { atualizar, estado: e, malha: m };
})();
