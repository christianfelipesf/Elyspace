'use strict';
/* ============================================================
   MÓDULO: Bolha — a bolha de dobra (estilo Alcubierre) em volta da nave
   A hipervelocidade é justificada por um motor de dobra: a nave fica PARADA dentro de uma bolha de espaço plano;
   o espaço encolhe na frente e estica atrás. Por isso não há força G, a chama apaga e o tempo não dilata.
   - carga: a bolha se forma tremulando (0 → 1)
   - dobra: casca transparente com brilho na borda (frente azulada, trás avermelhada) e ondas correndo para trás
   - saída: a bolha estoura e solta à frente a luz/partículas que acumulou (onda de choque)
   - no ULTRA a parede ainda funciona como LENTE: entorta as estrelas atrás dela (passo de tela do Brilho)
   Custo: 1 malha (48×24) + 1 sprite. Some sozinho fora da dobra.
   ============================================================ */
const Bolha = (() => {
  const { scene } = Cena;
  const RX = 8, RY = 5.2, RZ = 13; // semieixos (unidades do mundo): cobre a nave com folga, alongada no sentido da viagem
  const mat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, fog: false,
    uniforms: { uA: { value: 0 }, uT: { value: 0 }, uV: { value: 0 }, uTrem: { value: 0 } },
    vertexShader: `varying vec3 vN,vV;varying float vZ;uniform float uT,uTrem;
void main(){vZ=position.z;vec3 p=position;p*=1.+uTrem*.06*sin(uT*37.+position.z*9.+position.x*7.);
vec4 mv=modelViewMatrix*vec4(p,1.);vN=normalize(normalMatrix*normal);vV=normalize(-mv.xyz);gl_Position=projectionMatrix*mv;}`,
    fragmentShader: `varying vec3 vN,vV;varying float vZ;uniform float uA,uT,uV;
void main(){float f=1.-abs(dot(vN,vV));f=pow(f,3.4);
float fr=smoothstep(.3,-.9,vZ); // z<0 é a frente (nariz): azulada; a traseira puxa para o violeta escuro
vec3 c=mix(vec3(.55,.3,.75),vec3(.6,.82,1.),fr);
float onda=.5+.5*sin(vZ*9.-uT*(6.+uV*10.));
float a=uA*(f*(.55+.45*onda))*.42;gl_FragColor=vec4(c*a,1.);}`,
  });
  const malha = new THREE.Mesh(new THREE.SphereGeometry(1, 48, 24), mat);
  malha.frustumCulled = false; malha.visible = false; malha.renderOrder = 5; scene.add(malha);
  // onda de choque da saída: anel de luz que nasce à frente e se espalha
  const cv = document.createElement('canvas'); cv.width = cv.height = 128;
  { const c = cv.getContext('2d'), g = c.createRadialGradient(64, 64, 20, 64, 64, 64);
    g.addColorStop(0, 'rgba(255,255,255,0)'); g.addColorStop(.6, 'rgba(160,200,255,.25)'); g.addColorStop(.82, 'rgba(235,245,255,1)'); g.addColorStop(1, 'rgba(255,255,255,0)');
    c.fillStyle = g; c.fillRect(0, 0, 128, 128); }
  const choque = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(cv), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false }));
  choque.visible = false; choque.frustumCulled = false; scene.add(choque);
  let a = 0, estouro = 0, choqueT = 0; const pv = new THREE.Vector3(), pr = new THREE.Vector3(), dirE = new THREE.Vector3();
  // s: { dt, t, pos, q, nose, carga (0..1, <0 sem carga), hiper, frac (0..1 da dobra), fp, cam }
  function atualizar(s) {
    const dt = s.dt; mat.uniforms.uT.value = s.t;
    let alvo = 0, trem = 0;
    if (s.hiper) { alvo = .55 + .35 * s.frac; trem = Math.max(0, 1 - a * 2) * .5; }
    else if (s.carga > 0) { alvo = .55 * s.carga * (.6 + .4 * Math.sin(s.t * 31) * Math.sin(s.t * 13)); trem = 1; } // formando: tremula
    if (estouro > 0) { // saída: a casca se expande e some
      estouro = Math.max(0, estouro - dt / .55); const k = 1 - estouro;
      malha.scale.set(RX * (1 + 2.5 * k), RY * (1 + 2.5 * k), RZ * (1 + 1.5 * k)); a = .9 * estouro;
    } else {
      a += (alvo - a) * Math.min(1, (alvo > a ? 4 : 8) * dt);
      const k = s.hiper ? 1 : .7 + .3 * Math.max(0, s.carga);
      malha.scale.set(RX * k, RY * k, RZ * k);
    }
    malha.visible = a > .01;
    if (malha.visible) {
      malha.position.copy(s.pos).addScaledVector(s.nose, -1.5); malha.quaternion.copy(s.q);
      mat.uniforms.uA.value = a * (s.fp ? .45 : 1); mat.uniforms.uV.value = s.frac; mat.uniforms.uTrem.value = trem;
    }
    if (choqueT > 0) {
      choqueT = Math.max(0, choqueT - dt / .9); const k = 1 - choqueT;
      choque.position.copy(s.pos).addScaledVector(dirE, 40 + 260 * k); choque.scale.setScalar(20 + 520 * k);
      choque.material.opacity = choqueT * choqueT; choque.visible = true;
    } else choque.visible = false;
    // lente (só tem efeito com o Brilho ligado): centro e raio da bolha na tela
    if (Brilho.ligado && s.cam) {
      const forca = s.hiper && !s.fp ? a : 0;
      if (forca > .02) {
        pv.copy(malha.position).project(s.cam);
        pr.set(RX, 0, 0).applyQuaternion(s.cam.quaternion).add(malha.position).project(s.cam);
        const raio = Math.hypot((pr.x - pv.x) * s.cam.aspect, pr.y - pv.y) * .5;
        Brilho.lente(pv.x * .5 + .5, pv.y * .5 + .5, pv.z < 1 ? raio : 0, forca);
      } else Brilho.lente(0, 0, 0, 0);
    }
  }
  return {
    atualizar,
    // saída da dobra: estoura a bolha e solta a onda de choque à frente
    estourar(nose) { estouro = 1; choqueT = 1; dirE.copy(nose); },
    get alfa() { return a; },
  };
})();
