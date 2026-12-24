'use strict';
/* ============================================================
   MÓDULO: Cenas — o que acontece em volta enquanto o piloto cumpre a missão. Ninguém avisa, nada tira o controle, nada machuca a nave.
   guerra: duas frotas, caças em combate e lasers para todo lado · esquadrilha: caças passam por cima em formação
   gigante: um cruzador passa rente, devagar · meteoros: chuva de pedra em brasa · lua: uma lua sem nome que racha e explode
   erupcao: jatos de plasma sobem do Sol · naufragio: cascos mortos caindo no buraco negro
   Tudo em peças repetidas (InstancedMesh) presas a uma âncora do mundo: sem cena, custo zero. As peças que ficam para trás voltam à frente.
   ============================================================ */
const Cenas = (() => {
  const { scene, coarse } = Cena, V = () => new THREE.Vector3(), { clamp } = Utils, r = Math.random, rr = (a, b) => a + r() * (b - a);
  const NC = coarse ? 12 : 36, NL = coarse ? 46 : 200, NE = coarse ? 8 : 20, ND = coarse ? 50 : 170, NG = 3;
  const g = new THREE.Group(); g.visible = false; scene.add(g);
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), um = new THREE.Vector3(1.5, 1.5, 1.5), zero = new THREE.Matrix4().makeScale(0, 0, 0), a = V(), b = V(), c = V(), esc = V(), O = V(), cor = new THREE.Color();
  function juntar(l) { // [geometria, cor, x, y, z] → uma malha só, com cor por vértice
    l = l.map(([h, k, x, y, z]) => { h = h.index ? h.toNonIndexed() : h; h.translate(x, y, z); return [h, new THREE.Color(k)]; }); const n = l.reduce((s, [h]) => s + h.attributes.position.count, 0), P = new Float32Array(n * 3), C = new Float32Array(n * 3); let o = 0;
    for (const [h, k] of l) { P.set(h.attributes.position.array, o); for (let i = 0; i < h.attributes.position.count; i++) k.toArray(C, o + i * 3); o += h.attributes.position.count * 3; h.dispose(); }
    const G = new THREE.BufferGeometry(); G.setAttribute('position', new THREE.BufferAttribute(P, 3)); G.setAttribute('color', new THREE.BufferAttribute(C, 3)); G.computeVertexNormals(); return G;
  }
  let T = null; // tudo é montado na primeira cena
  function montar() {
    const B = (w, h, d) => new THREE.BoxGeometry(w, h, d), inst = (G, m, n) => { const o = new THREE.InstancedMesh(G, m, n); o.frustumCulled = false; for (let i = 0; i < n; i++) o.setMatrixAt(i, zero); o.visible = false; g.add(o); return o; };
    const bico = new THREE.ConeGeometry(1.1, 9, 6); bico.rotateX(-Math.PI / 2); const asa = B(9, .3, 3.4), l = [[bico, 0xd6dce2, 0, 0, 0], [asa, 0x9aa5b0, 0, 0, 2], [B(.3, 2.2, 2.4), 0x9aa5b0, 0, 1.2, 3], [B(1.1, 1.1, .5), 0xffffff, 0, 0, 4.7]];
    const caca = inst(juntar(l), new THREE.MeshLambertMaterial({ vertexColors: true, emissive: 0x2a3038, fog: false }), NC);
    const cz = [[B(70, 46, 420), 0x6f7983, 0, 0, 0], [B(46, 30, 160), 0x5b656f, 0, -4, -270], [B(120, 16, 150), 0x66707a, 0, 4, 90], [B(30, 48, 60), 0x818b95, 0, 40, 110], [B(54, 12, 22), 0x8d97a1, 0, 66, 112], [B(16, 16, 200), 0x4d565f, 44, -14, -20], [B(16, 16, 200), 0x4d565f, -44, -14, -20]];
    for (const x of [-22, 0, 22]) cz.push([new THREE.CylinderGeometry(8, 8, 6, 8).rotateX(Math.PI / 2), 0xffffff, x, 0, 213]); for (let i = 0; i < 26; i++) cz.push([B(.8, 2, 5), 0xfff0c0, i & 1 ? 35.4 : -35.4, rr(-14, 16), rr(-190, 190)]);
    const nave = inst(juntar(cz), new THREE.MeshLambertMaterial({ vertexColors: true, emissive: 0x161a20, fog: false }), NG);
    const tiro = inst(new THREE.OctahedronGeometry(.5, 0), new THREE.MeshBasicMaterial({ color: 0xffffff, fog: false }), NL); for (let i = 0; i < NL; i++) tiro.setColorAt(i, cor.set(0xffffff)); for (let i = 0; i < NC; i++) caca.setColorAt(i, cor.set(0xffffff));
    const cv = document.createElement('canvas'); cv.width = cv.height = 64; const x = cv.getContext('2d'), gr = x.createRadialGradient(32, 32, 0, 32, 32, 32); gr.addColorStop(0, '#fff'); gr.addColorStop(.25, 'rgba(255,225,160,.9)'); gr.addColorStop(.6, 'rgba(255,120,40,.35)'); gr.addColorStop(1, 'rgba(255,60,10,0)'); x.fillStyle = gr; x.fillRect(0, 0, 64, 64);
    const tx = new THREE.CanvasTexture(cv), brilho = () => { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: tx, transparent: true, depthWrite: false, fog: false, blending: THREE.AdditiveBlending })); s.visible = false; s.renderOrder = 7; g.add(s); return s; };
    const lg = new THREE.IcosahedronGeometry(1, coarse ? 4 : 6), P = lg.attributes.position; for (let i = 0; i < P.count; i++) { a.fromBufferAttribute(P, i); const k = 1 + .05 * (Utils.vn(a.x * 4 + 9, a.y * 4 + a.z * 3) - .5) + .03 * (Utils.vn(a.x * 11, a.z * 11 + a.y * 9) - .5); a.multiplyScalar(k); P.setXYZ(i, a.x, a.y, a.z); } lg.computeVertexNormals();
    const lua = new THREE.Mesh(lg, new THREE.ShaderMaterial({ uniforms: { uS: { value: V() }, uK: { value: 0 } }, vertexShader: 'varying vec3 vN,vP;void main(){vN=normalize(mat3(modelMatrix)*normal);vP=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader: `uniform vec3 uS;uniform float uK;varying vec3 vN,vP;float h(vec3 p){return fract(sin(dot(p,vec3(127.1,311.7,74.7)))*43758.5453);}
float n(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(mix(h(i),h(i+vec3(1,0,0)),f.x),mix(h(i+vec3(0,1,0)),h(i+vec3(1,1,0)),f.x),f.y),mix(mix(h(i+vec3(0,0,1)),h(i+vec3(1,0,1)),f.x),mix(h(i+vec3(0,1,1)),h(i+vec3(1,1,1)),f.x),f.y),f.z);}
void main(){float a=n(vP*5.),b=n(vP*13.),d=max(dot(normalize(vN),uS),0.);vec3 c=mix(vec3(.34,.31,.29),vec3(.62,.58,.54),a*.7+b*.3)*(d*1.15+.03);
float f=abs(n(vP*3.2+4.)-.5)+abs(n(vP*8.)-.5)*.35,w=uK*.13;c+=vec3(1.,.42,.1)*(1.-smoothstep(w*.3,w+.001,f))*uK*2.2+vec3(1.,.25,.05)*uK*uK*.35;gl_FragColor=vec4(c,1.);}` })); lua.visible = false; g.add(lua);
    const po = inst(new THREE.IcosahedronGeometry(1, 0), new THREE.MeshLambertMaterial({ color: 0x8a7f76, emissive: 0xff5a18, emissiveIntensity: 1, fog: false, flatShading: true }), ND);
    const onda = new THREE.Mesh(new THREE.RingGeometry(.8, 1, 72), new THREE.MeshBasicMaterial({ color: 0xffb070, transparent: true, side: THREE.DoubleSide, depthWrite: false, fog: false, blending: THREE.AdditiveBlending })); onda.visible = false; onda.renderOrder = 7; g.add(onda);
    T = { caca, nave, tiro, lua, po, onda, clarao: brilho(), nucleo: brilho(), fogo: Array.from({ length: NE }, () => ({ s: brilho(), t: 9, d: 1, e: 1 })), C: Array.from({ length: NC }, () => ({ p: V(), v: V(), alvo: 0, tiro: 0, lado: 0, on: false })), G: Array.from({ length: NG }, () => ({ p: V(), v: V(), e: 1, q: new THREE.Quaternion(), w: V(), lado: 0, tiro: 0, on: false })), L: Array.from({ length: NL }, () => ({ p: V(), v: V(), t: 0, w: 1, c: 60, mira: null })), D: Array.from({ length: ND }, () => ({ p: V(), v: V(), e: 1, w: rr(-1.5, 1.5), ex: V().set(r() - .5, r() - .5, r() - .5).normalize() })) };
    if (Cena.ultra) g.traverse(o => o.layers.set(1));
  }
  const laserC = [0xff5a1e, 0x3dff86]; let tipo = '', S = null, t = 0, corpo = null, iL = 0, iE = 0, tSom = 0, tA = 0, luaT = -1, luaP = V(), luaR = 900, faixa = 0; const off = V(), f = V(), u = V(), l = V(), eu = V(), frente = V(), LADO = [0xff7a2a, 0x45ff8a], BR = new THREE.Color(1, 1, 1);
  // ---------- peças
  function tiro(p, v, w, comp, vida, k, estoura) { const L = T.L[iL = (iL + 1) % NL]; L.p.copy(p); L.v.copy(v); L.w = w; L.c = comp; L.t = vida; L.mira = estoura; T.tiro.setColorAt(iL, cor.set(k)); T.tiro.instanceColor.needsUpdate = true; }
  function fogo(p, e, dur) { const F = T.fogo[iE = (iE + 1) % NE]; F.s.position.copy(p); F.t = 0; F.d = dur; F.e = e; F.s.material.rotation = r() * 6; const d = p.distanceTo(eu); if (d < 900 && tSom <= 0) { tSom = .5; AudioFX.pancada && AudioFX.pancada(.7 * (1 - d / 900)); if (d < 260) Feedback.impacto(.35 * (1 - d / 260)); } }
  const zap = d => { if (d < 500 && tA <= 0) { tA = .09; AudioFX.laser && AudioFX.laser(.5 * (1 - d / 500)); } };
  // lugar à frente da nave: z para a frente, x para o lado, y para cima
  const lugar = (z, x, y, o) => o.copy(eu).addScaledVector(f, z).addScaledVector(l, x).addScaledVector(u, y);
  const virar = (d, up, o) => { m4.lookAt(O, d, up); return o.setFromRotationMatrix(m4); };
  function nascerCaca(k, longe) { k.on = true; lugar(longe ? rr(500, 1500) : rr(200, 1300), rr(-700, 700), rr(60, 420), k.p); k.v.set(r() - .5, (r() - .5) * .3, r() - .5).normalize().multiplyScalar(130); k.alvo = (r() * NC) | 0; k.tiro = rr(0, 1.5); }

  // ---------- começo de cada cena
  function comecar(tp, s, c0) {
    if (!T) montar(); limpar(); S = s; tipo = tp; t = 0; corpo = c0; off.copy(s.pos); if (corpo) off.sub(corpo.mesh.position); g.visible = true; base(0);
    if (tp === 'guerra') { T.caca.visible = T.nave.visible = T.tiro.visible = true; T.C.forEach((k, i) => { k.lado = i & 1; nascerCaca(k, true); T.caca.setColorAt(i, cor.set(LADO[k.lado]).lerp(BR, .45)); }); T.caca.instanceColor.needsUpdate = true; T.G.forEach((k, i) => { k.on = true; k.lado = i & 1; lugar(900 + i * 420, [-520, 560, -120][i], [260, 330, 480][i], k.p); a.copy(f).addScaledVector(l, i & 1 ? -.5 : .5); virar(a.normalize(), u, k.q); k.v.copy(a).multiplyScalar(18); k.e = [1.25, 1.35, 1][i]; k.w.set(0, 0, 0); k.tiro = 0; }); }
    else if (tp === 'esquadrilha') { T.caca.visible = true; const X = r() < .5 ? 1 : -1, dv = c.copy(l).multiplyScalar(X * .8).addScaledVector(f, -.6).normalize().clone(), dl = b.crossVectors(dv, u).normalize().clone(), m = lugar(s.speed * 9 + 30, 0, 62, V()).addScaledVector(dv, -VF * 9); /* patrulha com rumo próprio: vem de longe, na diagonal, e cruza por cima daqui a 9 s */ T.C.forEach((k, i) => { k.on = i < 7; const n = (i + 1) >> 1, d = i & 1 ? 1 : -1; k.p.copy(m).addScaledVector(dv, -n * 17).addScaledVector(dl, d * n * 18).addScaledVector(u, n * 2); k.v.copy(dv).multiplyScalar(VF); T.caca.setColorAt(i, cor.set(0xffffff)); }); T.caca.instanceColor.needsUpdate = true; }
    else if (tp === 'gigante') { T.nave.visible = true; const k = T.G[0]; k.on = true; k.e = 1.3; lugar(-1050, 70, 210, k.p); k.v.copy(f).multiplyScalar(s.speed + 105); virar(f, u, k.q); k.w.set(0, 0, 0); }
    else if (tp === 'meteoros' || tp === 'erupcao') { T.tiro.visible = true; }
    else if (tp === 'lua') { luaT = -1; luaR = 1500; lugar(7600, 1500, 2500, luaP); T.lua.visible = true; T.lua.scale.setScalar(luaR); T.lua.position.copy(luaP); T.lua.material.uniforms.uK.value = 0; }
    else if (tp === 'naufragio') { T.nave.visible = T.po.visible = true; T.po.material.emissiveIntensity = 0; T.G.forEach((k, i) => { k.on = true; k.e = [1.2, .9, 1.5][i]; lugar(700 + i * 900, [260, -420, 700][i], [60, 190, -240][i], k.p); k.v.copy(f).multiplyScalar(46 + i * 10); k.q.set(r() - .5, r() - .5, r() - .5, r()).normalize(); k.w.set(r() - .5, r() - .5, r() - .5).multiplyScalar(.12); }); T.D.forEach(k => { lugar(rr(-200, 2600), rr(-700, 700), rr(-400, 400), k.p); k.v.copy(f).multiplyScalar(rr(20, 60)); k.e = Math.pow(r(), 3) * 16 + 1; }); }
  }
  // a cena preparada dispara (a lua que estava no céu começa a rachar)
  function disparar() { if (tipo === 'lua' && luaT < 0) { luaT = 0; faixas(9); } }
  function faixas(s) { faixa = s; document.body.classList.add('filme'); }
  function limpar() { if (!T || !tipo) return; tipo = ''; g.visible = false; for (const o of [T.caca, T.nave, T.tiro, T.lua, T.po, T.onda, T.clarao, T.nucleo]) o.visible = false; for (const F of T.fogo) { F.t = 9; F.s.visible = false; } for (const L of T.L) L.t = 0; for (const k of T.C) k.on = false; for (const k of T.G) k.on = false; }
  function base(dt) { // posição da âncora e os eixos da nave, em coordenadas da cena
    g.position.copy(off); if (corpo) g.position.add(corpo.mesh.position); eu.copy(S.pos).sub(g.position); u.copy(S.radial); if (!corpo) u.set(0, 1, 0); a.copy(S.nose).addScaledVector(u, -S.nose.dot(u)); if (a.lengthSq() < .01) a.copy(f); a.normalize(); if (!dt || f.lengthSq() < .5) f.copy(a); else f.lerp(a, Math.min(1, dt)).normalize(); l.crossVectors(f, u).normalize();
  }

  // ---------- quadro
  const VF = 105; // velocidade da esquadrilha
  function guerra(dt) {
    for (let i = 0; i < NC; i++) { const k = T.C[i]; if (!k.on) continue; const al = T.C[k.alvo]; if (al.lado === k.lado || !al.on || r() < dt * .12) k.alvo = (r() * NC) | 0;
      a.copy(al.p).sub(k.p); const d = a.length() || 1; a.multiplyScalar(1 / d); if (d < 60) a.negate(); b.copy(k.p).sub(eu); const e = b.length(); if (e < 70) a.addScaledVector(b, 3 / e); if (b.dot(u) < 40) a.addScaledVector(u, 1.2); // não atravessa a nave nem desce até os anéis
      const v = 150 + 40 * Math.sin(t * .7 + i); c.copy(k.v).normalize(); const mira = c.dot(a); c.lerp(a, Math.min(1, 1.7 * dt)).normalize(); k.v.copy(c).multiplyScalar(v); k.p.addScaledVector(k.v, dt);
      if ((k.tiro -= dt) <= 0 && mira > .6 && d < 1100) { k.tiro = r() < .8 ? .1 : rr(.4, 1.1); tiro(k.p, b.copy(c).multiplyScalar(1100), 2.2, 46, .9, laserC[k.lado]); zap(e); }
      if (r() < dt * .022) { fogo(k.p, 46, .9); nascerCaca(k, true); } else if (e > 1900) nascerCaca(k, true); else if (e < 540) Passagem.ouvir(k, c.copy(k.p).add(g.position), 'caca'); }
    for (const k of T.G) { k.v.copy(f).multiplyScalar(S.speed * .9); k.tiro -= dt; const alvo = T.G[(T.G.indexOf(k) + 1) % NG]; b.copy(k.p).sub(eu); if (b.dot(f) < -900) { lugar(rr(1500, 2200), (k.lado ? 1 : -1) * rr(420, 760), rr(300, 560), k.p); }
      if (k.tiro <= 0) { k.tiro = coarse ? .13 : .045; a.copy(k.p); a.x += rr(-60, 60); a.y += rr(-10, 40); a.z += rr(-60, 60); b.copy(r() < .5 ? alvo.p : T.C[(r() * NC) | 0].p).sub(a); const d = b.length() || 1; b.multiplyScalar(1 / d); b.x += rr(-.06, .06); b.y += rr(-.06, .06); tiro(a, b.normalize().multiplyScalar(1300), 4.5, 120, Math.min(1.6, d / 1300), laserC[k.lado], r() < .35 ? 40 : 0); zap(a.distanceTo(eu)); }
      if (r() < dt * .25) { a.copy(k.p); a.x += rr(-70, 70); a.y += rr(-20, 30); a.z += rr(-70, 70); fogo(a, rr(60, 150), 1.4); } }
  }
  function lua(dt) {
    T.lua.material.uniforms.uS.value.copy(S.sol); if (luaT < 5) { luaP.lerp(lugar(7600, 1500, 2500, a), Math.min(1, dt * .5)); T.lua.position.copy(luaP); } if (luaT < 0) return; luaT += dt; const RACHA = 5.5;
    if (luaT < RACHA) { const k = luaT / RACHA; T.lua.material.uniforms.uK.value = k * k; T.lua.position.copy(luaP).add(a.set(r() - .5, r() - .5, r() - .5).multiplyScalar(14 * k)); if (r() < dt * 3) Feedback.impacto(.1 + .15 * k); return; }
    const e = luaT - RACHA; if (T.lua.visible) { T.lua.visible = false; T.po.visible = T.onda.visible = T.clarao.visible = T.nucleo.visible = true; T.onda.position.copy(luaP); T.clarao.position.copy(luaP); T.nucleo.position.copy(luaP); virar(a.copy(eu).sub(luaP).addScaledVector(u, 2500).normalize(), u, T.onda.quaternion);
      T.D.forEach(k => { a.set(r() - .5, r() - .5, r() - .5).normalize(); k.p.copy(luaP).addScaledVector(a, luaR * rr(.1, .8)); k.v.copy(a).multiplyScalar(rr(40, 420)); k.e = Math.pow(r(), 2.2) * 190 + 14; }); S.flash(.9); Feedback.impacto(1); S.vibra([200, 60, 300]); AudioFX.armaExplosao && AudioFX.armaExplosao(.9); }
    const ab = 1 - Math.exp(-e * 1.6); T.clarao.scale.setScalar(luaR * (3 + 9 * ab)); T.clarao.material.opacity = Math.exp(-e * .5); T.nucleo.scale.setScalar(luaR * (2.4 + Math.sin(e * 3) * .1)); T.nucleo.material.opacity = Math.exp(-e * .06); T.onda.scale.setScalar(luaR * (1 + e * 1.5)); T.onda.material.opacity = .7 * Math.exp(-e * .22); T.onda.visible = e < 16; T.po.material.emissiveIntensity = 1.6 * Math.exp(-e * .13);
    if (r() < dt * 1.2 * Math.exp(-e * .1)) { const k = T.D[(r() * ND) | 0]; fogo(k.p, 260, 1.2); }
  }
  function quadro(s, dt) {
    if (faixa > 0 && (faixa -= dt) <= 0) document.body.classList.remove('filme');
    if (!tipo) return; S = s; if (s.hiper || s.cena || s.uni || (corpo && (corpo.ativo === false || corpo.morre))) { limpar(); return; } if (!(dt > 0)) return; t += dt; tSom -= dt; tA -= dt; base(dt);
    if (tipo === 'guerra') guerra(dt); else if (tipo === 'lua') lua(dt);
    else if (tipo === 'esquadrilha') { for (const k of T.C) if (k.on) { a.copy(k.p).add(g.position); if (corpo) a.sub(corpo.mesh.position); const h = k.v.length(); a.normalize(); k.v.addScaledVector(a, -k.v.dot(a) + (t > 13 ? 14 : 0)).setLength(h); k.p.addScaledVector(k.v, dt); Passagem.ouvir(k, c.copy(k.p).add(g.position), 'caca'); } if (t > 28) limpar(); }
    else if (tipo === 'gigante') { const k = T.G[0]; const d = k.p.distanceTo(eu); if (d < 520 && r() < dt * 5) Feedback.impacto(.12 * (1 - d / 520)); if (t > 45) limpar(); }
    else if (tipo === 'meteoros') { if (r() < dt * (coarse ? 1.6 : 3.4)) { b.copy(u).multiplyScalar(-1).addScaledVector(f, rr(-.4, .3)).addScaledVector(l, rr(-.4, .4)).normalize().multiplyScalar(rr(420, 620)); const L = b.length(), c1 = -b.dot(u) / L; lugar(rr(200, 1500), rr(-800, 800), 1100, a); tiro(a, b, 3.4, 130, clamp((1100 + Math.min(s.alt, 500)) / (L * c1), 1, 4), 0xff8a3a, 170); } }
    else if (tipo === 'erupcao') { for (let i = 0; i < 2; i++) if (r() < dt * 14) { lugar(rr(-900, 1500), (r() < .5 ? -1 : 1) * rr(180, 900), -Math.min(s.alt, 500) - 100, a); b.copy(u).addScaledVector(l, rr(-.3, .3)).addScaledVector(f, rr(-.2, .4)).normalize().multiplyScalar(rr(380, 700)); tiro(a, b, rr(5, 13), rr(260, 620), 2.4, r() < .5 ? 0xff6a14 : 0xffc040); } }
    for (let i = 0; i < NG; i++) { const k = T.G[i]; if (T.nave.visible) { if (k.on) { k.p.addScaledVector(k.v, dt); if (k.w.lengthSq()) { q.set(k.w.x * dt, k.w.y * dt, k.w.z * dt, 1).normalize(); k.q.premultiply(q); if (b.copy(k.p).sub(eu).dot(f) < -900) lugar(rr(1500, 2400), rr(-700, 700), rr(-260, 300), k.p); } m4.compose(k.p, k.q, esc.setScalar(k.e)); T.nave.setMatrixAt(i, m4); } else T.nave.setMatrixAt(i, zero); } } T.nave.instanceMatrix.needsUpdate = T.nave.visible;
    if (T.caca.visible) { for (let i = 0; i < NC; i++) { const k = T.C[i]; if (!k.on) { T.caca.setMatrixAt(i, zero); continue; } virar(a.copy(k.v).normalize(), u, q); T.caca.setMatrixAt(i, m4.compose(k.p, q, um)); } T.caca.instanceMatrix.needsUpdate = true; }
    if (T.tiro.visible) { for (let i = 0; i < NL; i++) { const L = T.L[i]; if (L.t <= 0) { T.tiro.setMatrixAt(i, zero); continue; } L.t -= dt; L.p.addScaledVector(L.v, dt); if (L.t <= 0 && L.mira) fogo(L.p, L.mira, .8); virar(a.copy(L.v).normalize(), Math.abs(a.dot(u)) > .95 ? f : u, q); T.tiro.setMatrixAt(i, m4.compose(L.p, q, esc.set(L.w, L.w, L.c))); } T.tiro.instanceMatrix.needsUpdate = true; }
    if (T.po.visible) { for (let i = 0; i < ND; i++) { const k = T.D[i]; k.p.addScaledVector(k.v, dt); if (tipo === 'naufragio' && b.copy(k.p).sub(eu).dot(f) < -300) lugar(rr(1200, 2600), rr(-700, 700), rr(-400, 400), k.p); q.setFromAxisAngle(k.ex, k.w * t); T.po.setMatrixAt(i, m4.compose(k.p, q, esc.set(k.e, k.e * .7, k.e * .85))); } T.po.instanceMatrix.needsUpdate = true; }
    for (const F of T.fogo) { if (F.t >= F.d) { if (F.s.visible) F.s.visible = false; continue; } F.t += dt; const k = F.t / F.d; F.s.visible = k < 1; F.s.scale.setScalar(F.e * (.4 + 1.1 * Math.sqrt(Math.min(1, k)))); F.s.material.opacity = Math.max(0, 1 - k); }
  }
  return { comecar, disparar, quadro, limpar, faixas, get tipo() { return tipo; }, get luaT() { return luaT; } };
})();
