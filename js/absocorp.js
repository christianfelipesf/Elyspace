'use strict';
/* ============================================================
   MÓDULO: Absocorp — a empresa por trás do jogo (a história está em HISTORIA.md; aqui dentro quase nada é dito)
   Mapa: mundo que ainda não foi mapeado tem o nome embaralhado em TODA a interface e derruba o radar de quem chega perto.
         Entrar na atmosfera descobre o mundo: o nome aparece, o radar volta e o portal passa a chegar lá. Antes disso, só pela dobra.
         nome(n)  nome para mostrar (estável)      txt(s)  troca os nomes não mapeados dentro de uma frase
   Sede: uma estação espacial grande, longe acima da Terra. A cúpula de observação acompanha a nave.
   ============================================================ */
const Mapa = (() => {
  const SEMPRE = ['Terra', 'Lua', 'Sol']; // já entregues por quem veio antes
  const POR_S_ESTRELA = 4; // % de dados por segundo perto de uma estrela
  const RUIDO = '░▒#/?¿∴', ECOS = ['VOLTE', 'DE NOVO?', 'VOCÊ JÁ VEIO', 'NÃO POUSE', 'Nº 4417'];
  let feitos = new Set(SEMPRE), prog = {}, todos = [], re = null, cache = new Map(), trocas = new Map(), aqui = null, coleta = false;
  const conhecido = n => !n || feitos.has(n) || !todos.includes(n);
  function embaralhar(n, semente) {
    const h = j => Utils.hash(semente * 131 + j * 17 + 3, n.length * 977 + n.charCodeAt(0)), l = [...n.replace(/\s/g, '')];
    for (let i = l.length - 1; i > 0; i--) { const j = Math.floor(h(i) * (i + 1)) % (i + 1); [l[i], l[j]] = [l[j], l[i]]; }
    l[Math.floor(h(50) * l.length) % l.length] = RUIDO[Math.floor(h(51) * RUIDO.length) % RUIDO.length]; // sempre um buraco: anagrama de nome curto se adivinha
    return l.join('').toLowerCase().replace(/^./u, c => c.toUpperCase());
  }
  function nome(n) { if (conhecido(n)) return n; let v = trocas.get(n); if (!v) trocas.set(n, v = embaralhar(n, 1)); return v; }
  // todos entram na busca, também os conhecidos: sem isso "Lyra b" descoberto perderia o "Lyra", que é outro lugar
  function refazer() { cache.clear(); const f = (todos.every(n => feitos.has(n)) ? [] : [...todos]).sort((a, b) => b.length - a.length).map(n => n.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')); re = f.length ? new RegExp('(?<![\\p{L}])(' + f.join('|') + ')(?![\\p{L}])', 'giu') : null; }
  function txt(s) {
    if (!re || !s) return s; let v = cache.get(s); if (v !== undefined) return v;
    v = s.replace(re, m => { const n = todos.find(x => x.toLowerCase() === m.toLowerCase()), e = nome(n); return m === m.toUpperCase() && m.length > 1 ? e.toUpperCase() : e; });
    if (cache.size > 300) cache.clear(); cache.set(s, v); return v;
  }
  return { conhecido, nome, txt,
    registrar(l) { todos = [...new Set(l.filter(Boolean))]; refazer(); },
    // no radar o nome não para quieto: outro embaralhamento a cada ~1,5 s. De vez em quando, por um instante, não é um embaralhamento
    inquieto(n, t) { const k = Math.floor(t / 1.5 + n.length * .37); if (Utils.hash(k * 7 + n.charCodeAt(0), n.length * 53) < .012) return ECOS[k % ECOS.length]; return embaralhar(n, 1 + k % 40); },
    // n: lugar não mapeado onde a nave está (ou null). dentro: já entrou na atmosfera — o mundo é descoberto na hora.
    // Estrela e objeto distante não têm onde entrar: coletam dados só por estar perto. Devolve o nome quando acaba de ser descoberto
    passo(dt, n, estrela, dentro) {
      aqui = n && !conhecido(n) ? n : null; if (!aqui) return null; coleta = !!estrela;
      if (estrela) prog[n] = (prog[n] || 0) + dt * POR_S_ESTRELA; if (!dentro && !(estrela && prog[n] >= 100)) return null;
      feitos.add(n); delete prog[n]; aqui = null; refazer(); return n;
    },
    get semSinal() { return !!aqui; }, get pct() { return aqui && coleta ? Math.floor((prog[aqui] || 0) / 5) * 5 : -1; }, // -1: não é por coleta. De 5 em 5: o HTML não muda a todo quadro
    guardar() { return { f: [...feitos], p: prog }; },
    carregar(m, vis) { feitos = new Set(SEMPRE.concat(m && m.f || vis || [])); prog = Object.assign({}, m && m.p); aqui = null; refazer(); } }; // partida antiga: o que já tinha sido visitado conta como mapeado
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
  const casco = mt(Reflexo.material('branco', 0xb9bec9, { transparent: true })), escuro = mt(Reflexo.material('metal', 0x3a3f4c, { transparent: true })), solar = mt(Reflexo.material('solar', 0x2f3563, { transparent: true })), luz = mt(new THREE.MeshBasicMaterial({ color: 0xffe2b0, transparent: true, fog: false }));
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
  Cosmos.estacao.parent.add(g);
  const DIST = 26000; let ang = .55;
  const q = new THREE.Quaternion(), qi = new THREE.Quaternion(), w = new THREE.Vector3(), oP = new THREE.Vector3(), Z = new THREE.Vector3(0, 0, 1);
  function atualizar(dt, camPos) {
    ang += dt * .0004; g.position.set(Math.cos(ang) * .82, .57, Math.sin(ang) * .82).multiplyScalar(DIST).add(Cosmos.CENTRO); // ~35° acima do horizonte de quem sai da pista, sempre em pé
    const vis = Cosmos.estacao.visible ? Cosmos.estacao.children[0].material.opacity : 0; g.visible = vis > .02; if (!g.visible) return;
    for (const m of mats) m.opacity = vis;
    g.lookAt(Cosmos.CENTRO); g.updateMatrixWorld(); roda.rotation.y += dt * .05; // de frente para a Terra
    w.copy(camPos).sub(olho.getWorldPosition(oP)).normalize().applyQuaternion(qi.copy(g.quaternion).conjugate()); q.setFromUnitVectors(Z, w); olho.quaternion.slerp(q, Math.min(1, dt * 1.2)); // atrasado de propósito: dá para ver que ele se vira
  }
  atualizar(0, new THREE.Vector3());
  return { atualizar, marca, sede: { nome: 'ABSOCORP', mesh: { position: g.position }, R: RAIO, sol: true, estrela: true, saidaD: 1200 } };
})();
