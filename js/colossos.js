'use strict';
/* ============================================================
   MÓDULO: Colossos — as raridades da paisagem, só onde o lugar explica
   VULCÃO ATIVO: alguns dos cones que o relevo já tem (mundos.js) guardam um lago de lava, chafariz de brasas, rios de lava pela encosta e uma coluna de cinza que se vê de longe.
   GRADE rara (uma casa a cada 2,4 km de jogo, menos da metade tenta): arco de pedra no deserto · fonte termal colorida com gêiser nas terras altas e frias · jato de gelo nas luas geladas
     · árvore gigante na mata fechada · cristais nos mundos frios e sem ar · colunas de basalto na costa fria e nos mundos de lava.
   Sorteio pelo endereço: o mesmo lugar tem sempre a mesma coisa, para todos. Sem colisão, sem texto, sem aviso. Longe delas, custo quase zero.
   ============================================================ */
const Colossos = (() => {
  const { scene, cam, cru } = Cena, lite = Cena.lite || Cena.coarse, { junta, mat, macio, ci, es } = Miudezas.fab, V = (x, y, z) => new THREE.Vector3(x, y, z), { clamp } = Utils, rnd = (a, b) => a + Math.random() * (b - a), RT = Config.terraR;
  const CEL = 2400, RAIO = cru ? 1700 : lite ? 2300 : 3400, LONGE = cru ? 9000 : 15000, Yn = V(0, 1, 0), a = V(), b = V(), t1 = V(), t2 = V(), sol = V(), qa = new THREE.Quaternion(), uT = { value: 0 };
  const h1 = (n, k) => { let x = Math.imul(n ^ (k * 374761393), 668265263); x = Math.imul(x ^ (x >>> 13), 1274126177); return ((x ^ (x >>> 16)) >>> 0) / 4294967296; };
  const hex = p => new THREE.Color().setRGB(clamp(p[0], 0, 1), clamp(p[1], 0, 1), clamp(p[2], 0, 1), THREE.SRGBColorSpace).getHex(), esc = (h, k) => new THREE.Color(h).multiplyScalar(k).getHex();
  // ---------- MATERIAIS
  const RUI = 'float h2(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}float n2(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h2(i),h2(i+vec2(1,0)),f.x),mix(h2(i+vec2(0,1)),h2(i+vec2(1,1)),f.x),f.y);}';
  const VSU = 'varying vec2 vU;void main(){vU=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}';
  // lava: crosta escura que se parte e corre; uv em unidades de desenho, uv.y desce a encosta
  const fazLava = rio => new THREE.ShaderMaterial({ vertexShader: VSU, fragmentShader: 'precision highp float;uniform float uT;varying vec2 vU;' + RUI + `void main(){${rio ? 'float bd=1.-abs(vU.x),ds=vU.y-uT*.16;vec2 p=vec2(vU.x*1.3,ds);float fim=1.-smoothstep(7.,22.,vU.y);if(bd<.28*n2(vec2(vU.y*1.7,3.)))discard;' : 'float bd=1.,fim=1.;vec2 p=vU*9.+vec2(uT*.02,-uT*.015);'}
float n=n2(p*1.6)*.6+n2(p*4.1+7.)*.4,r=1.-smoothstep(.0,.16,abs(n-.5)),k=clamp(r+smoothstep(.55,.75,n)*.55*fim,0.,1.)*mix(.35,1.,fim)*smoothstep(0.,.5,bd);
${cru ? 'k=floor(k*4.+.5)/4.;' : ''}gl_FragColor=vec4(mix(vec3(.09,.045,.04),mix(vec3(1.,.22,.03),vec3(1.,.8,.3),smoothstep(.55,1.,k)),smoothstep(.08,.45,k))*${Cena.ultra ? '1.7' : '1.'},1.);}`, uniforms: { uT }, side: THREE.DoubleSide, fog: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 });
  const LAGO = fazLava(false), RIO = fazLava(true);
  // fonte termal: azul no fundo, verde, amarelo e laranja na beira (as bactérias de cada temperatura)
  const TERMAL = new THREE.ShaderMaterial({ vertexShader: VSU, fragmentShader: 'precision highp float;uniform float uT,uL;varying vec2 vU;' + RUI + 'void main(){vec2 p=vU*2.-1.;float an=atan(p.y,p.x),r=length(p)*(1.+.16*(n2(vec2(cos(an),sin(an))*2.3+4.)-.5))+.05*(n2(p*9.)-.5);if(r>1.)discard;vec3 c=mix(vec3(.02,.2,.5),vec3(.06,.55,.72),smoothstep(0.,.45,r));c=mix(c,vec3(.25,.72,.45),smoothstep(.45,.58,r));c=mix(c,vec3(.95,.82,.25),smoothstep(.58,.68,r));c=mix(c,vec3(.88,.42,.12),smoothstep(.7,.82,r));c=mix(c,vec3(.5,.24,.14),smoothstep(.86,1.,r));c+=.12*smoothstep(.62,.7,n2(p*7.+uT*.25))*step(r,.55);gl_FragColor=vec4(c*uL,1.);}', uniforms: { uT, uL: { value: 1 } }, fog: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
  const brilho = (cor, som) => new THREE.SpriteMaterial({ map: macio, color: cor, transparent: true, opacity: 0, depthWrite: false, fog: false, blending: som ? THREE.AdditiveBlending : THREE.NormalBlending });
  const puffs = (g, n, cor, som) => Array.from({ length: n }, () => { const q = new THREE.Sprite(brilho(cor, som)); q.renderOrder = 2; g.add(q); return q; });
  // ---------- MODELOS (pé em y = 0; k: sorteio do lugar; P: cores do mundo ou null na Terra)
  const FAZ = {
    arco: (k, P) => { const A = P ? hex(P[7]) : 0xb5633c, B = P ? hex(P[6]) : 0x8e4a30, l = [], n = 21, R = 56 + 24 * h1(k, 31), al = 1.15 + .35 * h1(k, 32); let y0;
      for (let i = 0; i <= n; i++) { const g = Math.PI * i / n, w = 8.5 + 6 * Math.abs(Math.cos(g)) ** 1.5 + 4 * h1(k + i, 33); l.push([new THREE.DodecahedronGeometry(w, 0).scale(1, 1.25, 1.1), i & 1 ? A : B, -Math.cos(g) * R, Math.sin(g) * R * al - 5, (h1(k + i, 34) - .5) * 8, h1(k + i, 35) * 3, h1(k + i, 36) * 3]); }
      for (let i = 0; i < 6; i++) l.push([new THREE.DodecahedronGeometry(4 + 7 * h1(k + i, 37), 0), i & 1 ? A : B, (h1(k + i, 38) - .5) * 170, 1, (h1(k + i, 39) - .5) * 90]); return { l }; },
    termal: () => ({ l: Array.from({ length: 16 }, (_, i) => [new THREE.DodecahedronGeometry(1.6 + (i * 7 % 5) * .5, 0), i % 3 ? 0xcfc4ae : 0xb79a78, Math.cos(i * .3927) * (33 + i % 4 * 2), .3, Math.sin(i * .3927) * (33 + i % 3 * 3)]), poca: 30, jato: { h: 75, cor: 0xffffff, x: 46, ciclo: 21, dura: 8 } }),
    jato: () => ({ l: Array.from({ length: 9 }, (_, i) => [new THREE.ConeGeometry(3 + i % 3 * 2, 5 + i % 4 * 3, 6), 0xdcecf6, Math.cos(i * .7) * 9, 1.5, Math.sin(i * .7) * 9]), jato: { h: 330, cor: 0xe6f4ff, x: 0, ciclo: 26, dura: 17 } }),
    arvore: (k, P) => { const T = P ? esc(hex(P[6]), .7) : 0x6a4a34, F1 = P ? hex(P[0]) : 0x2f7a35, F2 = P ? hex(P[16]) : 0x57a03e, l = [[ci(5, 9, 78, 9), T, 0, 38, 0]]; for (let i = 0; i < 7; i++) l.push([new THREE.ConeGeometry(5, 26, 5), T, Math.cos(i * .9) * 9, 8, Math.sin(i * .9) * 9, 0, -i * .9 + 1.57, 0]);
      for (let i = 0; i < 13; i++) { const g = i * 2.4, r = i ? 13 + 23 * Math.sqrt(i / 13) : 0, w = 21 - r * .2 + 5 * h1(k + i, 41); l.push([new THREE.IcosahedronGeometry(w, 1).scale(1, .62, 1), i & 1 ? F1 : F2, Math.cos(g) * r, 90 - r * .55 + 7 * h1(k + i, 42), Math.sin(g) * r]); if (i > 6) l.push([ci(.35, .35, 34, 4), F1, Math.cos(g) * r * 1.2, 62 - r * .3, Math.sin(g) * r * 1.2]); } return { l }; },
    cristais: (k, P) => { const c = P ? new THREE.Color(hex(P[10])).lerp(new THREE.Color().setHSL(h1(k, 51), .75, .6), .6).getHex() : 0x9fe0ff, l = []; for (let i = 0; i < 11; i++) { const g = i * 2.4, r = i ? 6 + 2.6 * i : 0, h = (i ? 62 - r : 88) * (.7 + .5 * h1(k + i, 52)), w = 3.4 + h * .075, tx = Math.sin(g) * r * .014, tz = -Math.cos(g) * r * .014; l.push([new THREE.CylinderGeometry(w * .82, w, h, 6), esc(c, .55 + .45 * h1(k + i, 53)), Math.cos(g) * r, h * .4, Math.sin(g) * r, 0, 0, 0]); l.push([new THREE.ConeGeometry(w * .82, w * 2.2, 6), c, Math.cos(g) * r, h * .9 + w * 1.1, Math.sin(g) * r]); } return { l, luz: c }; },
    basalto: (k, P) => { const A = P ? esc(hex(P[6]), .55) : 0x4a4d54, l = []; for (let i = -5; i <= 5; i++) for (let j = -5; j <= 5; j++) { const x = (i + (j & 1) * .5) * 8.4, z = j * 7.3, d = Math.hypot(x, z) / 44, h = (1 - d * d) * 46 * (.65 + .5 * h1(k + i * 13 + j, 61)); if (h > 4) l.push([ci(4.75, 4.75, h, 6), esc(A, .75 + .5 * h1(k + i * 7 + j, 62)), x, h / 2 - 2, z]); } return { l }; }
  };
  // ---------- ONDE: o lugar decide o que pode existir
  const cel = { k: 0, f: 0, i: 0, j: 0, n: 0 };
  function celula(R, x, y, z) { const ax = Math.abs(x), ay = Math.abs(y), az = Math.abs(z), n = Math.max(4, Math.round(R * 1.7 / CEL)); let f, u, v, m; if (ax >= ay && ax >= az) { f = x > 0 ? 0 : 1; m = ax; u = y; v = z; } else if (ay >= az) { f = y > 0 ? 2 : 3; m = ay; u = x; v = z; } else { f = z > 0 ? 4 : 5; m = az; u = x; v = y; } cel.f = f; cel.n = n; cel.i = Math.min(n - 1, (u / m + 1) * .5 * n | 0); cel.j = Math.min(n - 1, (v / m + 1) * .5 * n | 0); return cel.k = (f * n + cel.i) * n + cel.j; }
  const semente = nome => { let h = 91; for (const x of nome || 'x') h = Math.imul(h, 31) + x.charCodeAt(0) | 0; return h & 0xffff; };
  function sorteia(R, sem, S) { // S null: Terra. Devolve { d, tipo } ou null
    const { f, n, i, j, k } = cel; if (h1(k, sem) > .46) return null; const u = (i + .25 + h1(k, sem + 1) * .5) / n * 2 - 1, v = (j + .25 + h1(k, sem + 2) * .5) / n * 2 - 1, s = f & 1 ? -1 : 1, d = (f < 2 ? V(s, u, v) : f < 4 ? V(u, s, v) : V(u, v, s)).normalize(), r = h1(k, sem + 3); let tipo = null, m;
    if (!S) { m = Planetas.campoTerra(d.x, d.y, d.z); if (m.pista > .001 || m.cid > .05 || m.v < .004 || m.lago > -.06 || m.rio < .09) return null; const y = Math.abs(d.y); for (const p of Planetas.portosPerto(d.x, d.y, d.z)) if (((p.d[0] - d.x) ** 2 + (p.d[1] - d.y) ** 2 + (p.d[2] - d.z) ** 2) * RT * RT < 1.7e6) return null;
      tipo = m.u > .58 && y < .6 && m.v < .4 ? 'arco' : m.u < .36 && y < .5 && m.v > .02 && m.v < .32 ? 'arvore' : y > .5 && y < .8 && m.v < .04 ? 'basalto' : y > .38 && y < .8 && m.v > .14 && m.v < .5 ? 'termal' : null; }
    else { m = Planetas.campoDe(S.rel, d.x, d.y, d.z); if (S.S.molhado && (m.v < .01 || m.lago > -.06 || m.rio < .09)) return null; const q = S.gelo; tipo = q ? (r < .4 ? 'jato' : 'cristais') : S.S.cone > 0 ? (r < .6 ? 'basalto' : null) : S.S.flo ? (r < .7 ? 'arvore' : 'arco') : S.S.torre || S.ar ? (r < .6 ? 'arco' : null) : r < .25 ? 'cristais' : null; }
    return tipo && { d, tipo, k };
  }
  const infos = new WeakMap(); function info(c, terra) { let o = infos.get(c); if (!o) { const rel = !terra && c.mesh.userData && c.mesh.userData.rel; o = { m: new Map(), sem: semente(c.nome), S: rel ? { rel, S: rel.S, gelo: /^(Europa|Encélado|Tritão|Plutão|Caronte|Ganimedes|Tétis|Dione|Reia|Mimas|Ariel|Titânia|Oberon|Miranda|Éris)$/.test(c.nome) || c.tipo === 'gelo', ar: c.rho0 > 0 } : null }; infos.set(c, o); } return o; }
  // a floresta abre espaço (chamado por paisagem.js, só na Terra)
  let terraC = null; function clareira(x, y, z) { if (!terraC) return false; const I = info(terraC, true), k = celula(RT, x, y, z); let o = I.m.get(k); if (o === undefined) I.m.set(k, o = sorteia(RT, I.sem, null)); return !!o && ((o.d.x - x) ** 2 + (o.d.y - y) ** 2 + (o.d.z - z) ** 2) * RT * RT < 3600; }

  // ---------- NASCER E MORRER
  const vivos = []; let mundo = null, buscaT = 0; const teto = cru ? 4 : 8;
  function base(o, c, alt) { const g = new THREE.Group(); g.quaternion.setFromUnitVectors(Yn, o.d); scene.add(g); const v = { o, c, g, alt, t: h1(o.k, 9) * 60, k: 0, somT: 1 }; o.viva = v; vivos.push(v); return v; }
  function nasce(s, o, c, I) {
    const alt = s.superf(c, o.d); let mi = 0; t1.set(o.d.y, -o.d.x, 0); if (t1.lengthSq() < 1e-4) t1.set(0, o.d.z, -o.d.y); t1.normalize(); t2.crossVectors(o.d, t1); const L = o.tipo === 'termal' ? 30 : 38; for (let i = 0; i < 6; i++) mi = Math.max(mi, Math.abs(s.superf(c, a.copy(o.d).addScaledVector(t1, Math.cos(i * 1.047) * L / alt).addScaledVector(t2, Math.sin(i * 1.047) * L / alt).normalize()) - alt)); if (mi > (o.tipo === 'termal' ? 5 : 12)) { o.nao = 1; return; } // barranco: aqui não cabe
    const P = I.S ? I.S.S.pal : null, D = FAZ[o.tipo](o.k, P), v = base(o, c, alt - (o.tipo === 'termal' ? 0 : mi * .6)); v.g.rotateY(h1(o.k, 8) * 6.283); v.g.add(v.m = new THREE.Mesh(junta(D.l), mat())); v.geo = [v.m.geometry];
    if (D.poca) { const G = new THREE.CircleGeometry(D.poca, 40).rotateX(-1.5708), w = new THREE.Mesh(G, TERMAL); w.position.y = mi + .8; v.m.position.y = mi * .6; v.g.add(w); v.geo.push(G); v.vapor = puffs(v.g, cru ? 3 : 5, 0xffffff); }
    if (D.jato) { v.J = D.jato; v.jato = puffs(v.g, cru ? 14 : 22, D.jato.cor); } if (D.luz) { v.luz = puffs(v.g, 1, D.luz, true)[0]; v.luz.position.y = 34; v.luz.scale.setScalar(190); }
  }
  // VULCÃO: C = { d, r raio do cone em u }
  function vulcao(s, C, c) {
    const alt0 = s.superf(c, C.d), R = c === s.terraC ? RT : c.R; t1.set(C.d.y, -C.d.x, 0); if (t1.lengthSq() < 1e-4) t1.set(0, C.d.z, -C.d.y); t1.normalize(); t2.crossVectors(C.d, t1); const u1 = t1.clone(), u2 = t2.clone(), em = (x, y) => a.copy(C.d).addScaledVector(u1, x / R).addScaledVector(u2, y / R).normalize();
    let beira = 1e9; for (let i = 0; i < 12; i++) beira = Math.min(beira, s.superf(c, em(Math.cos(i * .5236) * C.r * .18, Math.sin(i * .5236) * C.r * .18))); const fundo = beira - alt0, solo = c === s.terraC ? RT : R; if (fundo < C.r * .012 || c === s.terraC && beira - solo < 260) { C.nao = 1; return; }
    const v = base(C, c, alt0); v.vul = C.r; v.g.quaternion.identity(); const cen = a.copy(C.d).multiplyScalar(alt0).clone(), up = C.d, geos = v.geo = []; // peças no referencial do mundo, com o centro no fundo da cratera
    { const G = new THREE.CircleGeometry(C.r * .17, 32), m = new THREE.Mesh(G, LAGO); m.quaternion.setFromUnitVectors(V(0, 0, 1), up); m.position.copy(up).multiplyScalar(fundo * .5); v.g.add(m); geos.push(G); }
    const n = cru ? 16 : 26; for (let q = 0; q < 3; q++) { const P = [], U = [], I = []; let g0 = h1(C.k + q, 71) * 2 + q * 2.1, x = Math.cos(g0) * C.r * .185, y = Math.sin(g0) * C.r * .185, sg = g0; const ps = C.r * (cru ? .042 : .026); // rio de lava: desce sempre pelo lado mais baixo
      for (let i = 0; i < n; i++) { let mel = 1e9, mg = sg; for (let j = -2; j <= 2; j++) { const g = sg + j * .28, h = s.superf(c, em(x + Math.cos(g) * ps, y + Math.sin(g) * ps)); if (h < mel) { mel = h; mg = g; } } const w = C.r * (.008 + .009 * i / n) * (.8 + .5 * h1(C.k + i * 7 + q, 72)); for (const l of [-1, 0, 1]) { em(x - Math.sin(mg) * w * l, y + Math.cos(mg) * w * l); const h = s.superf(c, a); b.copy(a).multiplyScalar(h + C.r * .0022).sub(cen); P.push(b.x, b.y, b.z); U.push(l, i * 22 / n); } if (i) { const e = i * 3 - 3; I.push(e, e + 3, e + 1, e + 1, e + 3, e + 4, e + 1, e + 4, e + 2, e + 2, e + 4, e + 5); } sg = mg; x += Math.cos(mg) * ps; y += Math.sin(mg) * ps; if (c === s.terraC && mel - RT < 12) break; }
      const G = new THREE.BufferGeometry(); G.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); G.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); G.setIndex(I); v.g.add(new THREE.Mesh(G, RIO)); geos.push(G); }
    v.cinza = puffs(v.g, cru ? 11 : lite ? 14 : 20, 0x6a6460); v.brasa = puffs(v.g, cru ? 10 : 22, 0xff7a2a, true); v.fulgor = puffs(v.g, 1, 0xff6a20, true)[0]; v.fulgor.position.copy(up).multiplyScalar(fundo); v.fundo = fundo; v.br = v.brasa.map((_, i) => ({ f: i / v.brasa.length, x: rnd(-1, 1), y: rnd(-1, 1), h: rnd(.5, 1) })); v.u1 = u1; v.u2 = u2;
  }
  function morre(v) { scene.remove(v.g); v.o.viva = null; v.geo.forEach(g => g.dispose()); v.g.traverse(m => { if (m.isSprite) m.material.dispose(); }); }
  function busca(s) {
    const c = s.P, terra = c === s.terraC, tem = terra || c.mesh.userData && c.mesh.userData.rel, ok = tem && s.hs < LONGE && !s.hiper && !s.mar && !c.sol && !c.morre; if (c !== mundo || !ok) { while (vivos.length) morre(vivos.pop()); mundo = c; if (!ok) return; }
    const R = terra ? RT : c.R, I = info(c, terra), dist = (d, h) => a.copy(d).multiplyScalar(h).add(c.mesh.position).distanceTo(s.pos);
    for (let i = vivos.length; i--;) { const v = vivos[i]; if (dist(v.o.d, v.alt) > (v.vul ? Math.min(LONGE, v.vul * (terra ? 4 : 22)) : RAIO) * 1.15) { morre(v); vivos.splice(i, 1); } }
    const vs = Mundos.vulcoes(I.S && I.S.S, s.radial.x, s.radial.y, s.radial.z); const ver = r => Math.min(LONGE, r * (terra ? 4 : 22)); vs.sort((p, q) => (q.d[0] - p.d[0]) * s.radial.x + (q.d[1] - p.d[1]) * s.radial.y + (q.d[2] - p.d[2]) * s.radial.z); for (const C of vs) { const id = C.id; let o = I.m.get(id); if (!o) I.m.set(id, o = { ...C, d: V(...C.d), k: Math.floor(C.s * 1e6) }); if (!o.nao && !o.viva && vivos.filter(v => v.vul).length < (cru ? 1 : 2) && dist(o.d, R) < ver(C.r)) { vulcao(s, o, c); return; } }
    if (s.hs > RAIO || vivos.length >= teto) return; t1.set(s.radial.y, -s.radial.x, 0); if (t1.lengthSq() < 1e-4) t1.set(0, s.radial.z, -s.radial.y); t1.normalize(); t2.crossVectors(s.radial, t1).normalize(); const u1 = t1.clone(), u2 = t2.clone(), n = Math.ceil(RAIO / 1200);
    for (let i = -n; i <= n; i++) for (let j = -n; j <= n; j++) { b.copy(s.radial).addScaledVector(u1, i * 1200 / R).addScaledVector(u2, j * 1200 / R).normalize(); const k = celula(R, b.x, b.y, b.z); let o = I.m.get(k); if (o === undefined) I.m.set(k, o = sorteia(R, I.sem, I.S)); if (o && !o.viva && !o.nao && dist(o.d, R) < RAIO) { nasce(s, o, c, I); return; } } // uma por vez: nunca engasga
  }
  // ---------- MOVER
  const vt = V(); function anda(dt, s) {
    uT.value = (uT.value + dt) % 9999; const luz = .22 + .78 * Math.min(1, s.dia * 1.3); TERMAL.uniforms.uL.value = luz; const ar = s.rho > .02 ? 1 : 0;
    for (const v of vivos) {
      v.t += dt; v.k = Math.min(1, v.k + dt * .8); v.g.position.copy(v.o.d).multiplyScalar(v.alt).add(v.c.mesh.position); const dN = v.g.position.distanceTo(s.pos), perto = clamp(1 - dN / (v.vul ? 3500 : 420), 0, 1);
      if (!v.vul) v.g.scale.setScalar(Math.max(.001, v.k * (2 - v.k)));
      vt.copy(Vento.u.uVD.value).multiplyScalar(ar); if (!v.vul) vt.applyQuaternion(qa.copy(v.g.quaternion).invert());
      if (v.vapor) v.vapor.forEach((q, i) => { const f = (v.t * .12 + i / v.vapor.length) % 1; q.position.set(Math.cos(i * 2.4) * 12 + vt.x * f * 16, 3 + f * 26, Math.sin(i * 2.4) * 12 + vt.z * f * 16); q.scale.setScalar(12 + f * 26); q.material.color.setScalar(luz); q.material.opacity = .3 * Math.sin(f * 3.14) * v.k; });
      if (v.jato) { const J = v.J, c0 = v.t % J.ciclo, F = Math.min(1, c0 * 1.4) * clamp((J.dura - c0) * .7, 0, 1); if (F > .05 && !(v.F > .05) && perto > 0) AudioFX.miudo('chia', perto); v.F = F; // sobe rápido, abre no alto e cai de lado
        v.jato.forEach((q, i) => { const f = (v.t * .55 + i / v.jato.length) % 1, h = 1 - (1 - f) * (1 - f); q.visible = F > .02; q.position.set(J.x + Math.cos(i * 2.4) * f * f * J.h * .12 + vt.x * f * f * J.h * .3, h * J.h * F, Math.sin(i * 2.4) * f * f * J.h * .12 + vt.z * f * f * J.h * .3); q.scale.setScalar(J.h * (.08 + f * .3)); q.material.color.set(J.cor).multiplyScalar(Math.max(luz, .62)); q.material.opacity = .9 * F * (1 - f) * Math.min(1, f * 12); }); }
      if (v.luz) v.luz.material.opacity = (.1 + .3 * (1 - Math.min(1, s.dia * 1.5))) * (.85 + .15 * Math.sin(v.t * .8)) * v.k;
      if (v.vul) { const r = v.vul, up = v.o.d, H = r * (.62 + .2 * h1(v.o.k, 5)), c0 = v.t % 34, E = Math.min(1, c0 * .8) * clamp((13 - c0) * .4, 0, 1); // 13 s de erupção a cada 34 s; entre elas, só fumega
        if (E > .1 && !(v.E > .1) && perto > .02) { AudioFX.miudo('estrondo', perto); AudioFX.miudo('rola', perto); } v.E = E; const no = 1 - Math.min(1, s.dia * 1.4);
        v.cinza.forEach((q, i) => { const n = v.cinza.length, f = (v.t * .022 + i / n) % 1, w = 1 - (1 - f) ** 1.7; q.position.copy(up).multiplyScalar(v.fundo * .8 + w * H * (.7 + .3 * E)).addScaledVector(vt, f * f * r * .55).addScaledVector(v.u1, Math.sin(i * 2.4) * r * .05 * (.4 + f * 2)).addScaledVector(v.u2, Math.cos(i * 3.7) * r * .05 * (.4 + f * 2)); q.scale.setScalar(r * (.2 + f * .5)); const l = luz * (.42 + .4 * f), fg = E * .7 * (1 - Math.min(1, f * 4)) + no * .25 * (1 - Math.min(1, f * 6)); q.material.color.setRGB(l * .95 + fg, l * .9 + fg * .35, l * .88 + fg * .08); q.material.opacity = (ar ? 1 : .5) * v.k * Math.min(1, f * 10) * (1 - f) ** .8; });
        v.brasa.forEach((q, i) => { const B = v.br[i]; B.f += dt * .3; if (B.f > 1) { B.f = 0; B.x = rnd(-1, 1); B.y = rnd(-1, 1); B.h = rnd(.5, 1); } const f = B.f; q.visible = E > .03; q.position.copy(up).multiplyScalar(v.fundo * .5 + 4 * f * (1 - f) * r * .2 * B.h).addScaledVector(v.u1, B.x * f * r * .14).addScaledVector(v.u2, B.y * f * r * .14); q.scale.setScalar(r * .026 * (1.3 - f)); q.material.opacity = E * (1 - f * f); });
        v.fulgor.scale.setScalar(r * (.55 + .25 * E)); v.fulgor.material.opacity = v.k * (.16 + .4 * no + .34 * E) * (.92 + .08 * Math.sin(v.t * 5)); }
    }
  }
  function atualizar(s) { if (s.dt <= 0) return; terraC = s.terraC; buscaT -= s.dt; if (buscaT <= 0) { buscaT = .45; busca(s); } if (vivos.length) anda(s.dt, s); }
  return { atualizar, clareira, sorteia, celula, _: () => vivos.map(v => (v.vul ? 'vulcao' : v.o.tipo) + ':' + v.g.position.distanceTo(cam.position).toFixed(0)), _inf: info, _viv: () => vivos };
})();
