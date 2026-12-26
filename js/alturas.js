'use strict';
/* ============================================================
   MÓDULO: Alturas — o vento cresce com a altura e bate forte nas montanhas, como na vida real
   k (0–1) = altura da nave (sobe até ~1,3 vez a altura de escala do ar e some onde o ar acaba) + relevo alto embaixo dela, com rajadas lentas.
   Quem usa: vento.js (copas, grama e nuvens na montanha), game.js (empurra a nave de lado e treme), sons.js (vento forte e uivo), e os fiapos de ar daqui.
   FIAPOS: riscos largos e macios que correm na direção do vento. Vivem numa caixa que dá a volta em torno da câmera; nunca passam perto dela.
   ============================================================ */
const Alturas = (() => {
  const { scene } = Cena, lite = Cena.lite || Cena.coarse || Cena.cru, { clamp } = Utils, V = () => new THREE.Vector3(), suave = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
  const e = { k: 0, monte: 0, raj: 0, puxa: V() }, d = V(), des = V(), CX = 340, N = lite ? 14 : 44; let t = Math.random() * 300, tM = 0, alvoM = 0;
  const g = new THREE.InstancedBufferGeometry(), s = new Float32Array(N * 4); for (let i = 0; i < s.length; i++) s[i] = Math.random();
  g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, -1, 1, 0, 1, 1, 0], 3)); g.setIndex([0, 1, 2, 1, 3, 2]); g.setAttribute('aS', new THREE.InstancedBufferAttribute(s, 4)); g.instanceCount = N;
  const u = { uD: { value: V() }, uO: { value: V() }, uUp: { value: V() }, uK: { value: 0 }, uT: { value: 0 }, uSol: Planetas.uSol }, m = new THREE.Mesh(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: u,
    vertexShader: `attribute vec4 aS;uniform vec3 uD,uO;uniform float uK,uT;varying vec2 vQ;varying float vA,vS;
void main(){vec3 c=(fract(aS.xyz+uO)-.5)*${CX.toFixed(1)};float r=length(c),L=22.+34.*aS.w;vec3 l=cross(uD,c/max(r,1.));float q=length(l);vS=aS.w*40.;vQ=position.xy;
vA=uK*smoothstep(45.,90.,r)*smoothstep(${(CX / 2).toFixed(1)},${(CX * .34).toFixed(1)},r)*smoothstep(.25,.6,q)*(.5+.5*sin(uT*.5+aS.w*40.));if(vA<.01){gl_Position=vec4(2.,2.,2.,1.);return;}
gl_Position=projectionMatrix*vec4(mat3(viewMatrix)*(c+uD*position.x*L+l/q*(position.y*(5.+4.*aS.w)+sin(position.x*2.+vS)*3.)),1.);}`,
    fragmentShader: `precision highp float;uniform vec3 uSol,uUp;varying vec2 vQ;varying float vA,vS;void main(){float y=1.-abs(vQ.y),x=1.-abs(vQ.x),a=y*y*smoothstep(0.,.7,x)*vA*.085;if(a<.004)discard;float l=smoothstep(-.12,.25,dot(uUp,normalize(uSol)));gl_FragColor=vec4(mix(vec3(.05,.07,.1),vec3(.93,.96,1.),l),a);}` }));
  m.frustumCulled = false; m.visible = false; m.renderOrder = 4; scene.add(m);
  // s: { dt, P, pos, alt, radial, rho, ativo, solo }
  function atualizar(s) {
    const { dt, P } = s, ar = s.ativo && P && !P.sol && !P.vazio && P.rho0 > 0; if (!ar) { e.k = e.monte = e.raj = 0; e.puxa.set(0, 0, 0); m.visible = false; return; }
    t += dt; tM -= dt; if (tM <= 0) { tM = .5; alvoM = P.nome === 'Terra' && s.alt < 4000 ? suave(.26, .5, Planetas.campoTerra(s.radial.x, s.radial.y, s.radial.z).v) : 0; }
    e.monte += (alvoM - e.monte) * Math.min(1, dt * .8); e.raj = .5 + .3 * Math.sin(t * .43) + .2 * Math.sin(t * 1.07 + 2);
    const alto = suave(50, P.H * 1.3, s.alt) * suave(.03, .26, s.rho / P.rho0); e.k = clamp(alto * .8 + e.monte * .6 * suave(P.H * 2, P.H * .5, s.alt), 0, 1) * (.65 + .35 * e.raj);
    d.copy(Vento.u.uVD.value).addScaledVector(s.radial, -s.radial.dot(Vento.u.uVD.value)); if (d.lengthSq() < 1e-4) d.set(1, 0, 0).addScaledVector(s.radial, -s.radial.x); d.normalize();
    if (s.solo) e.puxa.set(0, 0, 0); else e.puxa.copy(d).multiplyScalar(7 * e.k * e.raj);
    m.visible = e.k > .12 && dt >= 0; if (!m.visible) return; des.addScaledVector(d, dt * (18 + 60 * e.k) / CX); des.set(des.x % 1, des.y % 1, des.z % 1);
    u.uK.value = suave(.12, .8, e.k); u.uT.value = t; u.uD.value.copy(d); u.uUp.value.copy(s.radial);
  }
  m.onBeforeRender = (r, sc, cam) => { const c = m.position.setFromMatrixPosition(cam.matrixWorld), f = (x, y) => ((x - y / CX) % 1 + 1) % 1; u.uO.value.set(f(des.x, c.x), f(des.y, c.y), f(des.z, c.z)); m.material.uniformsNeedUpdate = true; }; // a caixa anda com a câmera sem arrastar os fiapos
  return { atualizar, estado: e, malha: m };
})();
