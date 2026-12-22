// O que existe entre os mundos: estrelas (3 camadas, como no original), poeira espacial, chuva/neve/raios, cinturões de asteroides e de
// Kuiper (com colisão), estação espacial e satélites. Poeira e clima usam o código original; cinturões usam as mesmas regras de sorteio.
import { Mesh, MeshBuilder, VertexData, StandardMaterial, Color3, Vector3, TransformNode, Quaternion } from '@babylonjs/core';
import { THREE, converteMaterial, converteInstancias, converteLinhas } from './tres.js';
import { Utils, Config, criaPoeira, criaClima } from './orig.gen.js';
import { C } from './config.js';
const { clamp, suave, lerp } = Utils, UA = C.UA;

export function criarEntorno(scene, NIVEL, alvos, SOL, terra) {
  const motor = scene.getEngine(), ultra = NIVEL === 'ultra', cru = NIVEL === 'desempenho' || NIVEL === 'retro', cel = matchMedia('(pointer:coarse)').matches;
  const marca = (m, g = 1) => { m.renderingGroupId = g; m.isPickable = false; m.alwaysSelectAsActiveMesh = true; return m; };
  // ---------- pontos: quadradinhos de tamanho fixo em pixels (o WebGPU não tem gl_PointSize) ----------
  function pontos(P, cores, tam, atenua) { // P: Float32Array xyz
    const n = P.length / 3, pos = new Float32Array(n * 12), cor = new Float32Array(n * 12), can = new Float32Array(n * 8), ix = new Uint32Array(n * 6), Q = [[-1, -1], [1, -1], [1, 1], [-1, 1]];
    for (let i = 0; i < n; i++) { for (let k = 0; k < 4; k++) { const j = i * 4 + k; for (let a = 0; a < 3; a++) { pos[j * 3 + a] = P[i * 3 + a]; cor[j * 3 + a] = cores ? cores[i * 3 + a] : 1; } can[j * 2] = Q[k][0]; can[j * 2 + 1] = Q[k][1]; } ix.set([i * 4, i * 4 + 1, i * 4 + 2, i * 4, i * 4 + 2, i * 4 + 3], i * 6); }
    const m = marca(new Mesh('pontos', scene)), vd = new VertexData(); vd.positions = pos; vd.indices = ix; vd.applyToMesh(m, true); m.setVerticesData('aC', cor, false, 3); m.setVerticesData('aQ', can, false, 2);
    const u = { uPx: { value: 1 }, uAsp: { value: 1 }, uO: { value: 1 }, uCin: { value: 0 }, uT: { value: 0 } };
    m.material = converteMaterial(scene, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: u, vertexShader: `uniform float uPx,uAsp,uCin,uT;attribute vec3 aC;attribute vec2 aQ;varying vec3 vC;
void main(){vec4 p=projectionMatrix*modelViewMatrix*vec4(position,1.);p.xy+=aQ*vec2(uPx/uAsp,uPx)*${atenua ? '1.' : 'p.w'};float h=fract(sin(dot(position,vec3(12.9898,78.233,37.719)))*43758.5453);vC=aC*(1.-uCin*.45*(.5+.5*sin(uT*(5.+h*9.)+h*60.)));gl_Position=p;}`,
      fragmentShader: 'uniform float uO;varying vec3 vC;void main(){gl_FragColor=vec4(vC,uO);}' }));
    return { m, u, pos, P, n, quadro(op, cin, t) { const h = motor.getRenderHeight(), cssH = motor.getRenderingCanvas().clientHeight || h; u.uPx.value = atenua ? tam : tam / cssH; u.uAsp.value = motor.getRenderWidth() / h; u.uO.value = op; u.uCin.value = cin; u.uT.value = t; m.setEnabled(op > .01); } };
  }
  const camadas = [];
  function estrelas(qtd, tam, b0, b1, faixa) {
    const pos = new Float32Array(qtd * 3), cor = new Float32Array(qtd * 3), nl = Math.hypot(.32, 1, .28), nx = .32 / nl, ny = 1 / nl, nz = .28 / nl;
    for (let i = 0; i < qtd; i++) {
      const u = Math.random() * 2 - 1, a = Math.random() * 6.283, s = Math.sqrt(1 - u * u); let x = s * Math.cos(a), y = u, z = s * Math.sin(a);
      if (faixa && i % 2 === 0) { const d = x * nx + y * ny + z * nz, q = 1 - (.03 + Math.random() * .12); x -= nx * d * q; y -= ny * d * q; z -= nz * d * q; const l = Math.hypot(x, y, z); x /= l; y /= l; z /= l; }
      const j = i * 3; pos[j] = x * 3e4; pos[j + 1] = y * 3e4; pos[j + 2] = z * 3e4; const br = b0 + Math.random() * (b1 - b0), t = Math.random(); let c = [1, 1, 1]; if (t < .12) c = [1, .8, .62]; else if (t < .38) c = [.76, .85, 1];
      cor[j] = c[0] * br; cor[j + 1] = c[1] * br; cor[j + 2] = c[2] * br;
    }
    const p = pontos(pos, cor, tam); p.m.renderingGroupId = 0; p.m.infiniteDistance = true; p.m.alphaIndex = 0; camadas.push(p);
  }
  const k = ultra ? 1 : 0; estrelas(2200 + k * 4800, 1.5, .35, .7, true); estrelas(700 + k * 900, 2.2, .6, .95, true); estrelas(150 + k * 90, 3, .9, 1, false); estrelas(ultra ? 2600 : 1200, 2.2, .9, 1, false);

  // ---------- poeira, chuva e neve (código original) ----------
  const cap = [], Cena = { lite: cel || cru, ultra, scene: { add: (...m) => cap.push(...m) }, cam: { matrixWorldInverse: new THREE.Matrix4() } };
  const Poeira = criaPoeira(THREE, Cena, Utils), poeira = converteLinhas(scene, cap[0], 'poeira'); cap.length = 0;
  const Clima = criaClima(THREE, Cena, Utils, Config), chuva = converteLinhas(scene, cap[0], 'chuva'), oNeve = cap[1], neve = pontos(oNeve.geometry.attributes.position.array, null, Config.neveTam * .7, true);
  const giro = new Quaternion(), eY = new Vector3(0, 1, 0), upB = new Vector3(), inv = new Quaternion(), loc = new Vector3(), dl = new Vector3(), ult = { x: 0, y: 0, z: 0, ok: false }, cp = new THREE.Vector3(), pn = new THREE.Vector3(), ps = new THREE.Vector3();
  let climaT = 0, climaA = 0, prox = 25, proxRaio = 4, clarao = 0;
  const raio = MeshBuilder.CreateLines('raio', { points: Array.from({ length: 12 }, () => new Vector3()), updatable: true }, scene); marca(raio); raio.color = new Color3(1, 1, 1); raio.setEnabled(false); let raioT = 0;

  // ---------- cinturões ----------
  const solU = { value: new THREE.Vector3(0, 0, 1) };
  function campo(o) {
    const im = new THREE.InstancedMesh(o.geo, new THREE.ShaderMaterial({ uniforms: { uSol: solU }, side: THREE.DoubleSide, vertexShader: 'attribute vec3 aCor;varying vec3 vN,vC;void main(){vN=mat3(modelMatrix*instanceMatrix)*normal;vC=aCor;gl_Position=projectionMatrix*viewMatrix*(modelMatrix*instanceMatrix*vec4(position,1.));}',
      fragmentShader: 'uniform vec3 uSol;varying vec3 vN,vC;void main(){float d=max(dot(normalize(vN),normalize(uSol)),0.);gl_FragColor=vec4(vC*(d*1.15+.1),1.);}' }), 360); im.material.side = THREE.DoubleSide;
    const cor = new THREE.InstancedBufferAttribute(new Float32Array(360 * 3), 3); o.geo.setAttribute('aCor', cor); im.count = 0; const m = converteInstancias(scene, im, o.nome);
    const f = MeshBuilder.CreateDisc(o.nome + '_faixa', { radius: o.r2, tessellation: 160 }, scene); f.rotation.x = Math.PI / 2; marca(f, 0); f.alphaIndex = 2;
    const u = { uO: { value: 0 }, uR: { value: new THREE.Vector2(o.r1, o.r2) }, uC: { value: new THREE.Color(...o.poeira) } }; const uu = { uO: u.uO, uR1: { value: o.r1 / 1e6 }, uR2: { value: o.r2 / 1e6 }, uC: u.uC };
    f.material = converteMaterial(scene, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: uu, vertexShader: 'varying vec2 vR;void main(){vR=position.xy*1e-6;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader: 'uniform float uO,uR1,uR2;uniform vec3 uC;varying vec2 vR;float h(float x){return fract(sin(x*127.1)*43758.5);}void main(){float t=(length(vR)-uR1)/(uR2-uR1);if(t<0.||t>1.)discard;float x=t*40.,i=floor(x),n=mix(h(i),h(i+1.),smoothstep(0.,1.,fract(x)));gl_FragColor=vec4(uC,sin(t*3.14159)*(.55+.45*n)*.5*uO);}' }));
    const no = new TransformNode(o.nome, scene), alvo = { nome: o.rot, deep: true, tipo: -3, area: true, R: 1000, Rv: 1, mesh: no, p: { x: SOL.p.x + o.r1, y: SOL.p.y, z: SOL.p.z }, cor: o.corR }; alvos.push(alvo);
    return { ...o, im, cor, m, f, uO: u.uO, alvo, cel0: '', n: 0, x: [], y: [], z: [], r: [], anc: { x: 0, y: 0, z: 0 } };
  }
  const _c = new THREE.Color(), M4 = new THREE.Matrix4(), q4 = new THREE.Quaternion(), e4 = new THREE.Euler(), v4 = new THREE.Vector3(), s4 = new THREE.Vector3();
  const campos = [
    campo({ nome: 'asteroides', rot: 'Cinturão de asteroides', corR: '#d8b48a', r1: 1.55 * UA, r2: 1.85 * UA, h: 5000, cel: 5000, tam: [10, 140], geo: new THREE.DodecahedronGeometry(1, 0), poeira: [.59, .51, .43], pinta: f => _c.setHSL(.07 + f * .05, .12 + f * .15, .34 + f * .2) }),
    campo({ nome: 'Kuiper', rot: 'Cinturão de Kuiper', corR: '#a9d4ff', r1: 3.2 * UA, r2: 3.75 * UA, h: 9000, cel: 7000, tam: [40, 420], geo: new THREE.IcosahedronGeometry(1, 0), poeira: [.59, .7, .82], pinta: f => f < .7 ? _c.setHSL(.55 + f * .05, .25, .72 + f * .2) : _c.setHSL(.06, .2, .4 + f * .15) }),
  ];
  function campoQuadro(c, pos, vis) {
    const x = pos.x - SOL.p.x, y = pos.y - SOL.p.y, z = pos.z - SOL.p.z, rr = Math.hypot(x, z) || 1, fora = Math.max(Math.abs(y), c.r1 - rr, rr - c.r2), r = clamp(rr, c.r1, c.r2);
    c.alvo.p = { x: SOL.p.x + x / rr * r, y: SOL.p.y, z: SOL.p.z + z / rr * r }; c.dentro = rr === r && Math.abs(y) < c.h * 3;
    c.uO.value = .5 * .5 * vis * suave(60000, 2000000, fora); c.f.setEnabled(c.uO.value > .005); const s = 4.2e5 / (rr + c.r2); c.f.scaling.setAll(s); c.f.position.set(-x * s, -y * s, -z * s); // encolhido em volta da câmera: mesma imagem, dentro do alcance
    const perto = rr > c.r1 - 40000 && rr < c.r2 + 40000 && Math.abs(y) < c.h + 40000, ix = Math.floor(x / c.cel), iz = Math.floor(z / c.cel), ch = perto ? ix + ',' + iz : '';
    if (ch !== c.cel0) { c.cel0 = ch; c.n = 0; c.anc = { x: (ix + .5) * c.cel, y: 0, z: (iz + .5) * c.cel };
      if (perto) for (let a = -4; a <= 4; a++) for (let b = -4; b <= 4; b++) { const cx = ix + a, cz = iz + b, rc = Math.hypot((cx + .5) * c.cel, (cz + .5) * c.cel); if (rc < c.r1 || rc > c.r2) continue;
        for (let k = 0; k < 3 && c.n < 360; k++) { const h = j => Utils.hash(cx * 7919 + cz * 104729 + k * 31 + j, c.nome.length * 977); if (h(0) > .7) continue; const i = c.n++, f = h(5);
          c.x[i] = (cx + h(1)) * c.cel; c.z[i] = (cz + h(2)) * c.cel; c.y[i] = (h(3) - .5) * 2 * c.h * Math.min(1, .3 + h(7)); c.r[i] = c.tam[0] + Math.pow(h(4), 3) * (c.tam[1] - c.tam[0]);
          M4.compose(v4.set(c.x[i] - c.anc.x, c.y[i], c.z[i] - c.anc.z), q4.setFromEuler(e4.set(h(6) * 6, f * 6, 0)), s4.setScalar(c.r[i])); M4.toArray(c.im.instanceMatrix.array, i * 16); c.pinta(f); c.cor.array.set([_c.r, _c.g, _c.b], i * 3); } }
      c.im.count = c.n; c.im.instanceMatrix.needsUpdate = true; c.m.sincronizar(); }
    c.m.position.set(c.anc.x - x, -y, c.anc.z - z);
  }

  // ---------- estação espacial e satélites (escala humana) ----------
  const std = (nome, h, e) => { const m = new StandardMaterial(nome, scene); m.diffuseColor = Color3.FromHexString(h); m.specularColor = new Color3(e, e, e); return m; }, mt = [std('mod', '#d8dce2', .3), std('trel', '#8a93a3', .5), std('pain', '#3b3f6e', .8), std('rad', '#f2f2f2', .1), std('sat', '#d6c48a', .6), std('psat', '#2747a8', .8)];
  const est = new TransformNode('estacao', scene), junta = (g, m, x, y, z, rx = 0, rz = 0, pai = est) => { marca(g); g.parent = pai; g.material = m; g.position.set(x, y, z); g.rotation.set(rx, 0, rz); return g; }, caixa = (w, h, d) => MeshBuilder.CreateBox('cx', { width: w, height: h, depth: d }, scene), cil = h => MeshBuilder.CreateCylinder('cl', { diameter: 2.2, height: h, tessellation: 12 }, scene);
  junta(caixa(46, .9, .9), mt[1], 0, 0, 0); for (const x of [-21, -17, 17, 21]) for (const s of [-1, 1]) junta(caixa(3.2, .06, 11), mt[2], x, 0, s * 6.4);
  for (const z of [0, 7, -6.5]) junta(cil(7), mt[0], 0, -1.6, z, Math.PI / 2); junta(cil(6), mt[0], 3.5, -1.6, 2, 0, Math.PI / 2); junta(caixa(7, .06, 2.4), mt[3], -8, 0, 2.2); junta(caixa(7, .06, 2.4), mt[3], 8, 0, -2.2);
  const orb = (e, x) => { const n = new Vector3(...e).normalize(), a = Vector3.Cross(n, new Vector3(1, 0, 0)).normalize(), b = Vector3.Cross(n, a); return { a, b, ...x, p: (ang, r) => ({ x: (a.x * Math.cos(ang) + b.x * Math.sin(ang)) * r, y: (a.y * Math.cos(ang) + b.y * Math.sin(ang)) * r, z: (a.z * Math.cos(ang) + b.z * Math.sin(ang)) * r }) }; };
  const oEst = orb([.35, 1, .1], { r: 3480, ang: 2.1, vel: .038 }), aEst = { nome: 'Estação espacial', deep: true, tipo: -3, area: true, perto: 6e5, R: 60, Rv: 1, mesh: est, p: { x: 0, y: 0, z: 0 }, cor: '#e8f4ff' }; alvos.push(aEst);
  const sats = Array.from({ length: cru ? 8 : 22 }, (_, k) => { const no = new TransformNode('sat', scene), alto = k % 3 === 2; junta(caixa(1.6, 1.6, 2.6), mt[4], 0, 0, 0, 0, 0, no); for (const s of [1, -1]) junta(caixa(3.4, .08, 1.5), mt[5], 2.6 * s, 0, 0, 0, 0, no); return orb([Math.random() - .5, 3, Math.random() - .5], { no, r: alto ? 7200 + Math.random() * 1800 : 3500 + Math.random() * 600, ang: Math.random() * 6.283, vel: alto ? .012 : .035 + Math.random() * .015 }); });
  const st = { chuva: 0, neve: 0, clima: 0, clarao: 0, batida: false };
  return {
    st, campos, set tempo(v) { climaT = v; prox = 1e9; },
    // antes de posicionar os corpos: órbitas da estação e os pontos dos cinturões
    orbitas(dt, pos) { oEst.ang += oEst.vel * dt; const p = oEst.p(oEst.ang, oEst.r); aEst.p.x = terra.p.x + p.x; aEst.p.y = terra.p.y + p.y; aEst.p.z = terra.p.z + p.z; est.lookAt(est.position.add(new Vector3(-p.x, -p.y, -p.z)), 0, Math.PI / 2); void pos; },
    atualizar(dt, t, pos, ceu, terraPerto, alt, hiper, up) {
      const op = Math.max(1 - ceu.dia, 0) * (1 - st.clima * .9), cin = ceu.atm; camadas.forEach((c, i) => c.quadro(op * (i === 3 ? .9 * (.1 + .9 * ceu.espacial) : 1), cin, t));
      cp.set(pos.x, pos.y, pos.z); Cena.cam.matrixWorldInverse.fromArray(scene.activeCamera.getViewMatrix().m); Poeira.atualizar(dt, pn.copy(cp), ceu.atm < .02 && !hiper, ps.set(SOL.p.x, SOL.p.y, SOL.p.z)); poeira.position.setAll(0); poeira.sincronizar();
      // tempo: chuva e neve só na Terra, dentro do ar
      prox -= dt; if (prox <= 0) { climaT = climaT > 0 ? 0 : .4 + Math.random() * .6; prox = 40 + Math.random() * 60; } climaA += (climaT - climaA) * Math.min(1, .4 * dt);
      const alvo = terraPerto ? climaA * ceu.atm * (1 - suave(500, 1400, alt)) : 0, fria = Utils.vn(pos.x * .003 + 300, pos.z * .003 + 300) - alt / 1800 < .3; st.clima = terraPerto ? climaA * ceu.atm : 0;
      upB.copyFrom(up); Quaternion.FromUnitVectorsToRef(eY, upB, giro); Quaternion.InverseToRef(giro, inv); if (ult.ok && Math.hypot(pos.x - ult.x, pos.y - ult.y, pos.z - ult.z) < 3000) { dl.copyFromFloats(pos.x - ult.x, pos.y - ult.y, pos.z - ult.z).applyRotationQuaternionInPlace(inv); loc.addInPlace(dl); } ult.x = pos.x; ult.y = pos.y; ult.z = pos.z; ult.ok = true; // a chuva cai para o chão LOCAL
      Clima.atualizar(dt, alvo, fria, cp.set(loc.x, loc.y, loc.z), t * 1000); const n = Clima.nivel(); st.chuva = n.chuva; st.neve = n.neve;
      chuva.sincronizar(); if (chuva.isEnabled()) { chuva.rotationQuaternion = giro; chuva.position.copyFrom(loc).applyRotationQuaternionInPlace(giro).scaleInPlace(-1); }
      const nv = oNeve.visible; neve.quadro(nv ? Config.neveOp * n.neve : 0, 0, t); if (nv) { for (let i = 0; i < neve.n; i++) for (let k = 0; k < 4; k++) { const j = (i * 4 + k) * 3; neve.pos[j] = neve.P[i * 3]; neve.pos[j + 1] = neve.P[i * 3 + 1]; neve.pos[j + 2] = neve.P[i * 3 + 2]; } neve.m.updateVerticesData('position', neve.pos); neve.m.rotationQuaternion = giro; neve.m.position.copyFrom(loc).applyRotationQuaternionInPlace(giro).scaleInPlace(-1); }
      // raios
      if (st.clima > .5) { proxRaio -= dt; if (proxRaio <= 0) { proxRaio = 4 + Math.random() * 9; clarao = 1; raioT = .14; const f = scene.activeCamera.getForwardRay().direction, b = f.subtract(upB.scale(Vector3.Dot(f, upB))).normalize().scale(300 + Math.random() * 300), s = Vector3.Cross(upB, b).normalize(), p = b.add(s.scale((Math.random() - .5) * 400)), pts = []; for (let i = 0; i < 12; i++) { pts.push(p.add(upB.scale(260 - i * 34))); p.addInPlace(s.scale((Math.random() - .5) * 34)); } MeshBuilder.CreateLines('raio', { points: pts, instance: raio }); } }
      raioT -= dt; raio.setEnabled(raioT > 0); clarao = Math.max(0, clarao - dt * 3); st.clarao = clarao;
      // cinturões e satélites
      const sx = SOL.p.x - pos.x, sy = SOL.p.y - pos.y, sz = SOL.p.z - pos.z, sl = Math.hypot(sx, sy, sz); solU.value.set(sx / sl, sy / sl, sz / sl); st.batida = false;
      for (const c of campos) { campoQuadro(c, pos, Math.max(1 - ceu.dia, ceu.espacial) * (sl < 9 * UA ? 1 : 0)); if (!hiper) for (let i = 0; i < c.n; i++) { const dx = pos.x - SOL.p.x - c.x[i], dy = pos.y - SOL.p.y - c.y[i], dz = pos.z - SOL.p.z - c.z[i], R = c.r[i] * 1.05 + 6, d = Math.hypot(dx, dy, dz); if (d < R) { const s = (R + 14) / (d || 1); pos.x += dx * (s - 1); pos.y += dy * (s - 1); pos.z += dz * (s - 1); st.batida = true; break; } } }
      const tx = terra.p.x - pos.x, ty = terra.p.y - pos.y, tz = terra.p.z - pos.z, on = Math.hypot(tx, ty, tz) < 6e4;
      for (const s of sats) { s.no.setEnabled(on); if (!on) continue; s.ang += s.vel * dt; const p = s.p(s.ang, s.r); s.no.position.set(tx + p.x, ty + p.y, tz + p.z); }
    },
  };
}
void lerp;
