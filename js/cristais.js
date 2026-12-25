'use strict';
/* ============================================================
   MÓDULO: Cristais — "centelhas de horizonte", o coletável dos mundos do buraco negro (Miller, Mann)
   Não são anéis: nuvens de centelhas rubi flutuam em volta (e dentro) de cada mundo. Não há trilha, combo nem erro:
   é só voar por entre elas. Qualquer passada perto colhe a centelha; indo devagar, elas são ATRAÍDAS até a nave
   (voo contemplativo). Cada uma dá 1 ponto e um pouco de tempo; as colhidas renascem depois de um tempo.
   ============================================================ */
const Cristais = (() => {
  const { scene } = Cena;
  const COR = '#ff3d6e', COR3 = 0xff3d6e, N = Cena.lite ? 80 : 150, RAIO_COLETA = 600, RAIO_IMA = 5200, V_IMA = 190;
  const VS = 'attribute float aSz;attribute float aPh;uniform float uT,uK,uVh;varying float vA;void main(){vec4 mv=1modelViewMatrix*vec4(position,1.);float s=aSz*(.75+.25*sin(uT*2.+aPh*6.28));vA=s;gl_PointSize=clamp(s*uK/max(1.,-mv.z),aSz>0.?3.:0.,64.);gl_Position=projectionMatrix*mv;}';
  const FS = 'uniform vec3 uC;uniform float uO;varying float vA;void main(){vec2 p=gl_PointCoord-.5;float r=length(p)*2.;float g=pow(max(0.,1.-r),2.2);float cruz=max(0.,1.-abs(p.x)*9.)*max(0.,1.-abs(p.y)*2.2)+max(0.,1.-abs(p.y)*9.)*max(0.,1.-abs(p.x)*2.2);float a=(g+cruz*.45)*uO*step(.01,vA);gl_FragColor=vec4(mix(uC,vec3(1.),g*.6)*a,1.);}';
  const mundos = []; let aviso = new Set(), total = 0;
  function criar(o) {
    const P = new Float32Array(N * 3), S = new Float32Array(N), F = new Float32Array(N), M = [];
    for (let i = 0; i < N; i++) M.push({ vivo: true, t: 0, vx: 0, vy: 0, vz: 0 });
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(P, 3)); geo.setAttribute('aSz', new THREE.BufferAttribute(S, 1)); geo.setAttribute('aPh', new THREE.BufferAttribute(F, 1));
    const mat = new THREE.ShaderMaterial({ vertexShader: VS, fragmentShader: FS, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false,
      uniforms: { uC: { value: new THREE.Color(COR3) }, uT: { value: 0 }, uK: { value: 520 * 3 }, uO: { value: 1 }, uVh: { value: 0 } } });
    const pts = new THREE.Points(geo, mat); pts.frustumCulled = false; pts.renderOrder = 6; pts.visible = false; scene.add(pts);
    const w = { o, P, S, F, M, geo, mat, pts, ang: 0 };
    for (let i = 0; i < N; i++) nasce(w, i, true);
    mundos.push(w);
  }
  function nasce(w, i, ini) { // casca de 1,15R a 4R (do lado de fora da superfície) em volta do mundo (as de dentro se veem de dentro do planeta)
    const R = w.o.R, u = Math.random() * 2 - 1, a = Math.random() * 6.283, s = Math.sqrt(1 - u * u), q = R * (1.15 + Math.pow(Math.random(), 1.1) * 2.9);
    w.P[i * 3] = s * Math.cos(a) * q; w.P[i * 3 + 1] = u * q * .8; w.P[i * 3 + 2] = s * Math.sin(a) * q;
    w.S[i] = 240 + Math.random() * 160; w.F[i] = Math.random(); w.M[i].vivo = true;
    w.geo.attributes.position.needsUpdate = w.geo.attributes.aSz.needsUpdate = w.geo.attributes.aPh.needsUpdate = true;
  }
  const _l = new THREE.Vector3();
  // retorna quantas centelhas foram colhidas neste quadro; pos = nave (mundo)
  function atualizar(dt, t, pos, speed, vis, ativo) {
    if (!mundos.length) for (const o of Profundo.objetos) if (o.tipo === 'mundoBN') criar(o);
    let colhidas = 0;
    for (const w of mundos) {
      const o = w.o, dx = pos.x - o.pos.x, dy = pos.y - o.pos.y, dz = pos.z - o.pos.z, d = Math.sqrt(dx * dx + dy * dy + dz * dz);
      const perto = vis > .03 && d < o.R * 22; w.pts.visible = perto; if (!perto) continue;
      w.ang += dt * .04; w.pts.position.copy(o.pos); w.pts.rotation.y = w.ang; w.mat.uniforms.uT.value = t; w.mat.uniforms.uK.value = innerHeight * Cena.ren.getPixelRatio() / 1.4; w.mat.uniforms.uO.value = vis;
      if (ativo && d < o.R * 12 && !aviso.has(o.nome)) { aviso.add(o.nome); Boosts.mostrar('✦ centelhas de ' + o.nome + ' · voe devagar para atraí-las'); }
      const c = Math.cos(w.ang), s = Math.sin(w.ang); // posição da nave no referencial do grupo (rotação em Y)
      _l.set(dx * c - dz * s, dy, dx * s + dz * c);
      let mudou = false;
      for (let i = 0; i < N; i++) {
        const m = w.M[i];
        if (!m.vivo) { if ((m.t -= dt) <= 0) nasce(w, i); continue; }
        const px = w.P[i * 3] - _l.x, py = w.P[i * 3 + 1] - _l.y, pz = w.P[i * 3 + 2] - _l.z, dd = Math.sqrt(px * px + py * py + pz * pz);
        if (!ativo) continue;
        if (dd < RAIO_COLETA) { // colhida
          m.vivo = false; m.t = 40 + Math.random() * 30; w.S[i] = 0; w.geo.attributes.aSz.needsUpdate = true; colhidas++;
          _l.set(w.P[i * 3], w.P[i * 3 + 1], w.P[i * 3 + 2]); // brilho no ponto onde estava
          Faiscas.estouro(new THREE.Vector3(o.pos.x + _l.x * c + _l.z * s, o.pos.y + _l.y, o.pos.z - _l.x * s + _l.z * c), 8, .96, 20);
          _l.set(dx * c - dz * s, dy, dx * s + dz * c);
        } else if (dd < RAIO_IMA && speed < V_IMA) { // voando devagar: a centelha vem até você
          const f = (1 - dd / RAIO_IMA) * 900 * dt / dd; w.P[i * 3] -= px * f; w.P[i * 3 + 1] -= py * f; w.P[i * 3 + 2] -= pz * f; mudou = true;
        }
      }
      if (mudou) w.geo.attributes.position.needsUpdate = true;
    }
    total += colhidas; return colhidas;
  }
  return { atualizar, cor: COR, get total() { return total; } };
})();
