'use strict';
/* ============================================================
   MÓDULO: Absocorp — a empresa por trás do jogo (a história está em HISTORIA.md; aqui dentro quase nada é dito)
   Mapa: mundo que ainda não foi mapeado aparece em cinza na interface e derruba o radar de quem chega perto.
         Entrar na atmosfera descobre o mundo: a cor aparece, o radar volta e o portal passa a chegar lá. Antes disso, só pela dobra.
   Sede: uma estação espacial grande, longe acima da Terra. A cúpula de observação acompanha a nave.
   ============================================================ */
const Mapa = (() => {
  const SEMPRE = ['Terra', 'Lua', 'Sol']; // já entregues por quem veio antes
  const POR_S_ESTRELA = 4; // % de dados por segundo perto de uma estrela
  let feitos = new Set(SEMPRE), prog = {}, todos = [], aqui = null, coleta = false, fora = false, livre = false; // livre: "Liberar tudo", todo lugar conta como descoberto e o portal chega lá · fora: em outro universo nada foi mapeado, e nada do que se vê lá conta aqui
  const conhecido = n => !n || livre && !fora || !(fora && todos.includes(n)) && conhecidoCasa(n), conhecidoCasa = n => feitos.has(n) || !todos.includes(n);
  return { conhecido, get total() { return todos.length; }, faltam: () => todos.filter(n => !conhecidoCasa(n)),
    registrar(l) { todos = [...new Set(l.filter(Boolean))]; },
    // n: lugar não mapeado onde a nave está (ou null). dentro: já entrou na atmosfera — o mundo é descoberto na hora.
    // Estrela e objeto distante não têm onde entrar: coletam dados só por estar perto. Devolve o nome quando acaba de ser descoberto
    liberar() { livre = true; }, outroUniverso(v) { fora = v; aqui = null; },
    passo(dt, n, estrela, dentro) {
      if (fora) { aqui = null; return null; }
      aqui = n && !conhecido(n) ? n : null; if (!aqui) return null; coleta = !!estrela;
      if (estrela) prog[n] = (prog[n] || 0) + dt * POR_S_ESTRELA; if (!dentro && !(estrela && prog[n] >= 100)) return null;
      feitos.add(n); delete prog[n]; aqui = null; return n;
    },
    get semSinal() { return !!aqui; }, get pct() { return aqui && coleta ? Math.floor((prog[aqui] || 0) / 5) * 5 : -1; }, // -1: não é por coleta. De 5 em 5: o HTML não muda a todo quadro
    guardar() { return { f: [...feitos], p: prog }; },
    carregar(m, vis) { feitos = new Set(SEMPRE.concat(m && m.f || vis || [])); prog = Object.assign({}, m && m.p); aqui = null; } }; // partida antiga: o que já tinha sido visitado conta como mapeado
})();

const Absocorp = (() => {
  // LOGO: img/absocorp.webp é o da abertura recortado, branco com transparência (a cor vem de quem usa)
  const img = new Image(), espera = []; img.onload = () => { for (const f of espera) f(); espera.length = 0; }; img.src = 'img/absocorp.webp?v=1';
  function textura(w, h, desenhar) { const cv = document.createElement('canvas'); cv.width = w; cv.height = h; const t = new THREE.CanvasTexture(cv); t.anisotropy = Cena.aniso || 1; const f = () => { desenhar(cv.getContext('2d'), w, h); t.needsUpdate = true; }; if (img.complete && img.naturalWidth) f(); else espera.push(f); return t; }
  const marca = () => textura(512, 322, (c, w, h) => c.drawImage(img, 0, 0, w, h)); // para o casco da nave
  // ---------- SEDE: uma estação grande (~300 u; a estação espacial tem 46). Torre central, anel habitado que gira devagar, painéis solares e doca.
  // Na ponta voltada para a Terra há uma cúpula de observação: é ela que acompanha a nave
  const g = new THREE.Group(), roda = new THREE.Group(), RAIO = 170, mats = [];
  const mt = m => { mats.push(m); return m; }, por = (geo, m, x, y, z, pai = g) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); pai.add(o); return o; };
  const casco = mt(Reflexo.material('branco', 0xb9bec9, { transparent: true })), escuro = mt(Reflexo.material('metal', 0x3a3f4c, { transparent: true })), solar = mt(Reflexo.material('solar', 0x2f3563, { transparent: true, celula: 4 })), luz = mt(new THREE.MeshBasicMaterial({ color: 0xffe2b0, transparent: true, fog: false }));
  const cil = (r0, r1, h, n = 24) => new THREE.CylinderGeometry(r0, r1, h, n);
  por(cil(17, 17, 150), casco, 0, 0, 0); por(cil(21, 21, 26), escuro, 0, 0, 0); por(cil(9, 17, 22), casco, 0, 86, 0); por(cil(4, 9, 40), escuro, 0, 116, 0); por(cil(17, 11, 18), escuro, 0, -84, 0); // torre
  for (const y of [-52, -30, 32, 54]) por(cil(18.2, 18.2, 3), escuro, 0, y, 0);
  for (const [y, r] of [[142, 1.2], [150, .7]]) por(cil(r, r, 40, 6), escuro, 0, y, 0); // antena
  por(new THREE.TorusGeometry(100, 9, 12, 72).rotateX(Math.PI / 2), casco, 0, 0, 0, roda); por(new THREE.TorusGeometry(100, 9.6, 6, 72, 6.2832).rotateX(Math.PI / 2).scale(1, .22, 1), escuro, 0, 0, 0, roda);
  for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2, r = por(cil(3.2, 3.2, 74, 10).rotateZ(Math.PI / 2), escuro, Math.cos(a) * 57, 0, Math.sin(a) * 57, roda); r.rotation.y = -a; const m = por(new THREE.BoxGeometry(26, 24, 34), casco, Math.cos(a) * 100, 0, Math.sin(a) * 100, roda); m.rotation.y = -a; }
  g.add(roda);
  for (const s of [-1, 1]) { por(cil(2, 2, 120, 8).rotateZ(Math.PI / 2), escuro, s * 76, -66, 0); for (const x of [62, 90, 118]) for (const z of [-1, 1]) por(new THREE.BoxGeometry(24, .8, 58), solar, s * x, -66, z * 33); } // painéis solares
  // janelas acesas, a qualquer hora
  { const G = new THREE.BoxGeometry(1.6, 1.1, .5), n = 168, im = new THREE.InstancedMesh(G, luz, n), M = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Vector3(1, 1, 1), p = new THREE.Vector3(), Y = new THREE.Vector3(0, 1, 0);
    for (let i = 0; i < n; i++) { const a = (i % 28) / 28 * 6.2832 + ((i * 13) % 5) * .02; p.set(Math.sin(a) * 17.1, [-44, -40, 40, 44, 62, 66][Math.floor(i / 28)] , Math.cos(a) * 17.1); M.compose(p, Q.setFromAxisAngle(Y, a), E); if ((i * 7) % 11 < 4) M.makeScale(0, 0, 0); im.setMatrixAt(i, M); } im.frustumCulled = false; g.add(im);
    const im2 = new THREE.InstancedMesh(G, luz, 120); for (let i = 0; i < 120; i++) { const a = i / 120 * 6.2832; p.set(Math.sin(a) * 108.9, 1.5, Math.cos(a) * 108.9); M.compose(p, Q.setFromAxisAngle(Y, a), E); if ((i * 7) % 11 < 4) M.makeScale(0, 0, 0); im2.setMatrixAt(i, M); } im2.frustumCulled = false; roda.add(im2); }
  // o logo, pintado na torre: do tamanho de uma marca de casco, não de um letreiro
  { const m = mt(new THREE.MeshLambertMaterial({ map: marca(), color: 0x5400ad, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2, fog: false })); for (const a of [0, Math.PI]) { const G = new THREE.PlaneGeometry(1, 13, 12, 1), P = G.attributes.position; for (let i = 0; i < P.count; i++) { const b = a + P.getX(i) * 1.18; P.setXYZ(i, Math.sin(b) * 17.15, P.getY(i) + 21.5, Math.cos(b) * 17.15); } G.computeVertexNormals(); g.add(new THREE.Mesh(G, m)); } }
  // cúpula de observação
  por(cil(11, 13, 10).rotateX(Math.PI / 2), escuro, 0, 0, 22);
  const olho = new THREE.Mesh(new THREE.SphereGeometry(9.5, 28, 18), mt(new THREE.MeshBasicMaterial({ transparent: true, fog: false, map: (() => { const cv = document.createElement('canvas'); cv.width = 256; cv.height = 128; const c = cv.getContext('2d'); c.fillStyle = '#14121c'; c.fillRect(0, 0, 256, 128);
    for (const [r, k] of [[25, '#2b0066'], [21, '#7a35d8'], [9, '#05000c']]) { c.fillStyle = k; c.beginPath(); c.arc(64, 64, r, 0, 7); c.fill(); } return new THREE.CanvasTexture(cv); })() })));
  olho.position.set(0, 0, 28); g.add(olho); // a íris (u = .25) aponta para +z
  // DOCA: plataforma acima do anel, do lado oposto à cúpula. A nave entra de um lado e sai do outro (eixo x); braço, berço com quatro garras e seis refletores apontados para ela
  const DOCA = new THREE.Vector3(0, 66, -74), dk = new THREE.Group(), garra = [], feixes = [], faixa = mt(new THREE.MeshBasicMaterial({ color: 0x7a4fd0, transparent: true, fog: false }));
  const lampada = new THREE.MeshBasicMaterial({ color: 0x6a5a48, fog: false }), feixeM = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, fog: false, blending: THREE.AdditiveBlending, uniforms: { uK: { value: 0 } },
    vertexShader: 'varying float vH;varying vec3 vN,vV;void main(){vH=uv.y;vec4 m=modelViewMatrix*vec4(position,1.);vN=normalMatrix*normal;vV=-m.xyz;gl_Position=projectionMatrix*m;}',
    fragmentShader: 'precision highp float;uniform float uK;varying float vH;varying vec3 vN,vV;void main(){float b=abs(dot(normalize(vN),normalize(vV)));gl_FragColor=vec4(vec3(1.,.93,.82)*uK*.2*b*b*(.16+.84*vH*vH)*smoothstep(0.,.12,vH),1.);}' });
  // branco suave: a sombra é calculada aqui, sem depender da força das luzes, e por isso nunca estoura. dP/dN: posição e normal na doca
  const piso = new THREE.ShaderMaterial({ transparent: true, fog: false, uniforms: { uK: { value: 0 }, uV: { value: 1 } },
    vertexShader: 'attribute vec3 dP,dN;varying vec3 p,n;void main(){p=dP;n=dN;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: `precision highp float;uniform float uK,uV;varying vec3 p,n;
      float ln(float x,float w){float d=abs(fract(x-.5)-.5),f=fwidth(x)+1e-4;return (1.-smoothstep(w,w+f*1.5,d))*clamp(w*4./f,0.,1.);}
      void main(){vec3 N=normalize(n);float c=.55+.32*max(N.y,0.)+.07*N.x-.05*N.z-.16*max(-N.y,0.);float r=length(p.xz);
        if(N.y>.9&&p.y<-4.2&&p.y>-4.6&&abs(p.x)<12.1&&abs(p.z)<13.1){
          c-=.1*max(ln(p.x/4.,.006),ln(p.z/4.,.006));                      // juntas dos painéis
          c-=.2*smoothstep(4.2,1.8,r)+.09*smoothstep(9.,3.,length(p.xz*vec2(1.,.8))); // sombra do pedestal e da nave
          c+=mix(-.03,.05*smoothstep(12.,5.,r)-.07*smoothstep(8.,14.,r),uK);}   // a luz dos refletores cai para as bordas
        gl_FragColor=vec4(vec3(.985,.995,1.02)*c*mix(.9,1.,uK),uV);}` });
  dk.position.copy(DOCA); g.add(dk);
  por(new THREE.BoxGeometry(5, 5, 48), piso, 0, -8, 36, dk); por(new THREE.BoxGeometry(2, 2, 46), piso, 0, -3.8, 38, dk); // braço até a torre
  por(new THREE.BoxGeometry(24, 1.6, 26), piso, 0, -5.2, 0, dk); por(new THREE.BoxGeometry(17, 2.2, 19), piso, 0, -6.6, 0, dk); por(cil(1.1, 2.4, 3, 16), piso, 0, -3, 0, dk); por(cil(1.7, 1.2, .5, 16), piso, 0, -1.35, 0, dk);
  for (const s of [-1, 1]) { por(new THREE.BoxGeometry(24, .25, .7), faixa, 0, -4.3, s * 11.4, dk); por(new THREE.BoxGeometry(.7, .25, 22), faixa, s * 11.4, -4.3, 0, dk); }
  for (const x of [-1, 1]) for (const z of [-1, 1]) { const p = new THREE.Group(); p.position.set(x * 3.1, -4.4, z * 3.1); p.rotation.y = Math.atan2(x, z); dk.add(p); por(cil(.16, .3, 3.2, 8), piso, 0, 1.6, 0, p); por(new THREE.BoxGeometry(.6, .16, 1.9), piso, 0, 3.25, -.8, p); por(new THREE.BoxGeometry(.62, .1, .3), faixa, 0, 3.36, -.2, p); garra.push(p); }
  for (const [x, y, z] of [[-13, 11, -14], [13, 11, -14], [-13, 11, 14], [13, 11, 14], [0, 15, 15], [0, 13, -15]]) { // postes finos e refletores
    por(cil(.35, .5, y + 5, 8), piso, x, (y - 5) / 2, z, dk); por(new THREE.BoxGeometry(Math.abs(x) > 1 ? 3 : 1, .8, 3.4), piso, x * .92, -5.2, z * .93, dk);
    const p = new THREE.Group(); p.position.set(x, y, z); dk.add(p); // aponta para a nave
    p.quaternion.setFromUnitVectors(new THREE.Vector3(0, -1, 0), new THREE.Vector3(-x, -y, -z).normalize());
    por(cil(.7, 1.5, 2, 14), piso, 0, 0, 0, p); por(new THREE.CircleGeometry(1.35, 18).rotateX(Math.PI / 2), lampada, 0, -1.02, 0, p);
    const h = Math.hypot(x, y, z), c = por(new THREE.CylinderGeometry(1.35, 5.2, h, 28, 1, true), feixeM, 0, -1 - h / 2, 0, p); c.visible = false; c.renderOrder = 6; feixes.push(c); }
  // torres de solda, no meio dos postes: o cano aponta para +z do próprio grupo (casco.js mira e desenha o laser)
  const torres = [[-12.6, 5, -13.6], [12.6, 5, -13.6], [-12.6, 6, 13.6], [12.6, 6, 13.6], [0, 8, 14.4]].map(([x, y, z]) => { const p = new THREE.Group(); p.position.set(x, y, z); dk.add(p); por(new THREE.SphereGeometry(.62, 16, 12), piso, 0, 0, 0, p); por(cil(.16, .26, 1.5, 10).rotateX(Math.PI / 2), piso, 0, 0, .75, p); por(cil(.2, .2, .18, 10).rotateX(Math.PI / 2), faixa, 0, 0, 1.45, p); return p; });
  // o poste entre a câmera e a nave sai da frente (lâmpada, feixe e torre juntos)
  const postes = dk.children.filter(o => Math.hypot(o.position.x, o.position.z) > 12 && o.position.z < 20), cL = new THREE.Vector3();
  const abrirVista = cam => { if (cam) cL.copy(cam).applyMatrix4(mInv.copy(dk.matrixWorld).invert()); for (const o of postes) o.visible = !cam || Math.hypot(o.position.x - cL.x, o.position.z - cL.z) > 13; }, mInv = new THREE.Matrix4();
  dk.updateMatrixWorld(true); { const inv = dk.matrixWorld.clone().invert(), m = new THREE.Matrix4(), nm = new THREE.Matrix3(); // grava em cada peça onde ela fica na doca
    dk.traverse(o => { if (o.material !== piso) return; m.multiplyMatrices(inv, o.matrixWorld); nm.getNormalMatrix(m); o.geometry.setAttribute('dP', o.geometry.attributes.position.clone().applyMatrix4(m)); o.geometry.setAttribute('dN', o.geometry.attributes.normal.clone().applyNormalMatrix(nm)); }); }
  let luzK = -1; const cascoA = casco.color.clone();
  const garras = k => { for (const p of garra) p.rotation.x = .95 * (1 - k); }; garras(0);
  const luzes = k => { if (k === luzK) return; luzK = k; feixeM.uniforms.uK.value = k; for (const c of feixes) c.visible = k > .01; piso.uniforms.uK.value = k; casco.color.copy(cascoA).multiplyScalar(1 - .6 * k); /* a torre atrás também não estoura */ lampada.color.setRGB(.2 + 1.6 * k, .18 + 1.45 * k, .16 + 1.2 * k); }; luzes(0);
  Cosmos.estacao.parent.add(g);
  const lugar = new THREE.Vector3(0, 40000, 0), sobre = (u, h) => { const l = new THREE.Vector3().crossVectors(u, h).normalize(); lugar.copy(u).multiplyScalar(Config.terraR + 17500).addScaledVector(h, 21000).addScaledVector(l, 13500); }; // u: para cima no aeroporto de partida · h: rumo da pista
  const q = new THREE.Quaternion(), qi = new THREE.Quaternion(), w = new THREE.Vector3(), oP = new THREE.Vector3(), Z = new THREE.Vector3(0, 0, 1);
  function atualizar(dt, camPos) {
    g.position.copy(lugar).add(Cosmos.CENTRO); // ~35° acima do horizonte de quem sai da pista, sempre em pé
    const vis = !Cosmos.estacaoViva ? 0 : Math.max(Cosmos.ceuVis(), 1 - Utils.suave(4000, 9000, g.position.distanceTo(camPos))); g.visible = vis > .02; if (!g.visible) return;
    for (const m of mats) m.opacity = vis; piso.uniforms.uV.value = vis; dk.visible = g.position.distanceToSquared(camPos) < 1.4e8;
    g.lookAt(Cosmos.CENTRO); g.updateMatrixWorld(); roda.rotation.y += dt * .05; // de frente para a Terra
    w.copy(camPos).sub(olho.getWorldPosition(oP)).normalize().applyQuaternion(qi.copy(g.quaternion).conjugate()); q.setFromUnitVectors(Z, w); olho.quaternion.slerp(q, Math.min(1, dt * 1.2)); // atrasado de propósito: dá para ver que ele se vira
  }
  atualizar(0, new THREE.Vector3());
  return { sobre, atualizar, marca, g, DOCA, doca: dk, torres, abrirVista, garras, luzes, get luz() { return luzK; }, sede: { nome: 'ABSOCORP', mesh: { position: g.position }, R: RAIO, sol: true, estrela: true, saidaD: 1200 } };
})();
