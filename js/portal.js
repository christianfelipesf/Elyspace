'use strict';
/* ============================================================
   MÓDULO: Portal — visual dos portais da viagem cinematográfica (tecla 1 com um planeta mirado)
   Cada portal: aro duplo luminoso + disco de vórtice (shader espiral, centro claro) + faíscas girando no aro.
   abrir(p, dir, cor, raio): nasce com um "estalo" elástico · fechar(): encolhe e some. Barato: 3 malhas + 1 Points.
   Também cuida das faixas de cinema (letterbox) e do título do destino.
   ============================================================ */
const Portal = (() => {
  const { scene } = Cena;
  const VS = 'varying vec2 vUv;void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}';
  const FS = `uniform float uT,uA;uniform vec3 uC;varying vec2 vUv;
void main(){vec2 p=vUv*2.-1.;float r=length(p);if(r>1.)discard;float a=atan(p.y,p.x);
float esp=.5+.5*sin(a*5.+log(r+.02)*9.-uT*7.);float esp2=.5+.5*sin(a*9.-log(r+.02)*14.+uT*4.);
float borda=smoothstep(1.,.82,r),miolo=exp(-r*r*7.);
vec3 c=mix(uC,vec3(.75,.55,1.),esp2*.5)*(.35+.65*esp)+vec3(1.)*miolo*1.3;
float al=uA*borda*(.25+.55*esp+.6*miolo);gl_FragColor=vec4(c*al,1.);}`;
  const gDisco = new THREE.CircleGeometry(1, 64), gAro = new THREE.TorusGeometry(1, .05, 10, 72), gAro2 = new THREE.TorusGeometry(1.12, .02, 8, 72);
  const NF = 70;
  function criar() {
    const g = new THREE.Group(); g.visible = false; scene.add(g);
    const dm = new THREE.ShaderMaterial({ vertexShader: VS, fragmentShader: FS, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, fog: false,
      uniforms: { uT: { value: 0 }, uA: { value: 0 }, uC: { value: new THREE.Color(0x5fd8ff) } } });
    const disco = new THREE.Mesh(gDisco, dm);
    const am = new THREE.MeshBasicMaterial({ color: 0xbfefff, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, fog: false });
    const aro = new THREE.Mesh(gAro, am), aro2 = new THREE.Mesh(gAro2, am.clone());
    const fp = new Float32Array(NF * 3), fa = Array.from({ length: NF }, () => [Math.random() * 6.283, .95 + Math.random() * .35, (Math.random() < .5 ? -1 : 1) * (1.2 + Math.random() * 2.5), (Math.random() - .5) * .25]);
    const fg = new THREE.BufferGeometry(); fg.setAttribute('position', new THREE.BufferAttribute(fp, 3));
    const pts = new THREE.Points(fg, new THREE.PointsMaterial({ color: 0xe6f8ff, size: 2.2, sizeAttenuation: false, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }));
    [disco, aro, aro2, pts].forEach(o => { o.frustumCulled = false; g.add(o); });
    let tA = 0, estado = 'fechado', raio = 40;
    return {
      g,
      abrir(p, dir, cor, r) { g.position.copy(p); g.lookAt(p.clone().add(dir)); raio = r || 40; dm.uniforms.uC.value.set(cor || 0x5fd8ff); estado = 'abrindo'; tA = 0; g.visible = true; },
      fechar() { if (estado !== 'fechado') { estado = 'fechando'; tA = 0; } },
      atualizar(dt, t) {
        if (!g.visible) return;
        tA += dt;
        let s;
        if (estado === 'abrindo') { const k = Math.min(1, tA / .6); s = 1 + Math.sin(k * Math.PI * 1.5) * (1 - k) * .35; s *= k < 1 ? Utils.suave(0, 1, k * 1.6) : 1; if (k >= 1) estado = 'aberto'; } // estalo elástico
        else if (estado === 'fechando') { const k = Math.min(1, tA / .45); s = 1 - k * k; if (k >= 1) { estado = 'fechado'; g.visible = false; return; } }
        else s = 1 + .025 * Math.sin(t * 6);
        g.scale.setScalar(Math.max(.001, s) * raio);
        dm.uniforms.uT.value = t; dm.uniforms.uA.value = Math.min(1, s * 1.2);
        aro.material.opacity = .9 * Math.min(1, s); aro2.material.opacity = .45 * Math.min(1, s); aro.rotation.z += dt * .6; aro2.rotation.z -= dt * .9;
        const P = fg.attributes.position;
        for (let i = 0; i < NF; i++) { const f = fa[i]; f[0] += f[2] * dt; f[1] += (.85 - f[1]) * dt * .4; if (f[1] < .9) f[1] = 1.3; P.setXYZ(i, Math.cos(f[0]) * f[1], Math.sin(f[0]) * f[1], f[3]); }
        P.needsUpdate = true; pts.material.opacity = Math.min(1, s);
      },
      get aberto() { return g.visible; },
    };
  }
  const A = criar(), B = criar();
  // faixas de cinema e título
  const ui = document.createElement('div'); ui.id = 'cenaUI';
  ui.innerHTML = '<div class="lbT"></div><div class="lbB"><span></span></div>';
  document.body.appendChild(ui);
  const titulo = ui.querySelector('.lbB span');
  return {
    A, B,
    atualizar(dt, t) { A.atualizar(dt, t); B.atualizar(dt, t); },
    cinema(on, txt) { document.body.classList.toggle('cena', !!on); if (txt !== undefined) titulo.textContent = txt; },
  };
})();
