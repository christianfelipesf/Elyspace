'use strict';
/* ============================================================
   MÓDULO: Cabine — cockpit 3D em primeira pessoa
   - a cabine é um lugar: painel, consoles, manche, manete, assento e arcos da canopy; lá fora aparece a própria nave do jogo, na mesma escala
   - o mouse/dedo mexe a CABEÇA do piloto; a cabine fica presa à nave (ver game.js: cabY/cabP e fpBase)
   - telas (NAV, VOO, SIS), luzes de alerta, holograma do mundo mais próximo, manche e manete animados pelos comandos
   - HUD holográfico preso ao rumo da nave (não à cabeça): escada de arfagem, horizonte, retículo, velocidade e altitude
   - VIDRO reativo em volta do piloto: gotas, neve, gelo, plasma da reentrada, reflexo do Sol, relâmpago e dobra
   Cena separada, por cima do mundo, com profundidade própria e o mesmo campo de visão da câmera do jogo.
   Medidas em metros; o olho do piloto é a origem; -z é o nariz.
   ============================================================ */
const Cabine = (() => {
  const { ren } = Cena, U = Utils, coarse = Cena.coarse, leve = coarse || Cena.nivel === 'desempenho';
  const CIANO = '#44ddff', AMBAR = '#ffb040', VERDE = '#7dffd2', VERM = '#ff5a4a';
  const fnt = (px, peso = 600, mono = false) => peso + ' ' + Math.round(px) + 'px ' + (mono ? 'ui-monospace,Menlo,Consolas,monospace' : 'system-ui,-apple-system,"Segoe UI",Roboto,sans-serif');
  const mk2d = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
  const rr = (c, x, y, w, h, r) => { c.beginPath(); c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r); c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath(); };
  const V3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);

  let hudCalma = 1; // contemplando, o HUD do vidro se apaga e deixa a vista livre
  // ---------- cena
  const cena = new THREE.Scene(), cam = new THREE.PerspectiveCamera(72, 1, .02, 30), raiz = new THREE.Group(); cena.add(raiz);
  const cAmbDia = new THREE.Color(0xfff4e6), cAmbNoite = new THREE.Color(0x5a78b8), cAmbPoente = new THREE.Color(0xffa860), cAmbAlA = new THREE.Color(0xffb040), cAmbAlV = new THREE.Color(0xff4a3a);
  const luzCeu = new THREE.HemisphereLight(0xffffff, 0x1a2238, .6), luzSol = new THREE.DirectionalLight(0xfff0dc, .9), luzFogo = new THREE.PointLight(0xff7a2a, 0, 3), luzTela = new THREE.PointLight(0x4fd0ff, 0, 1.6);
  luzFogo.position.set(0, .1, -1); luzTela.position.set(0, -.26, -.42); cena.add(luzCeu, luzSol, luzSol.target); if (!leve) raiz.add(luzFogo, luzTela);
  if (!leve) { // o Sol entra pela canopy e a sombra dos arcos passeia pela cabine quando a nave vira
    ren.shadowMap.enabled = true; ren.shadowMap.type = THREE.PCFSoftShadowMap; luzSol.castShadow = true; luzSol.shadow.mapSize.set(1024, 1024); luzSol.shadow.bias = -.0015; luzSol.shadow.normalBias = .006; luzSol.shadow.radius = 3;
    Object.assign(luzSol.shadow.camera, { left: -1.25, right: 1.25, top: 1.25, bottom: -1.25, near: .5, far: 7 });
  }

  // ---------- texturas do HUD e do vidro (canvas -> textura)
  const mkTex = cv => { const t = new THREE.CanvasTexture(cv); t.minFilter = THREE.LinearFilter; t.generateMipmaps = false; return t; };
  const HF = 60, HA = 1.6, TH_ = Math.tan(HF * Math.PI / 360); // campo de visão coberto pelo HUD (graus, na vertical) e proporção
  const cvVidro = mk2d(8, 8), cvHud = mk2d(coarse ? 720 : 1200, coarse ? 450 : 750), gv = cvVidro.getContext('2d'), gh = cvHud.getContext('2d');
  const GW = cvVidro.width = coarse ? 384 : 960, GH = cvVidro.height = Math.round(GW / 1.6);
  const texV = mkTex(cvVidro), texH = mkTex(cvHud); texV.wrapS = THREE.MirroredRepeatWrapping; texV.premultiplyAlpha = texH.premultiplyAlpha = true;
  const hdpr = cvHud.width / 1100, L = { dashTop: -.64, bulge: 0 };
  // nível de leveza: 0 = PC, 1 = celular, 2 = celular fraco (sobe sozinho se o jogo ficar lento com a cabine ligada)
  let nivel = coarse ? 1 : 0, perfDt = .016, perfT = 0, frameN = 0, accV = 0, ativo = false, boot = 0, tempo = 0;

  // ---------- oficina: junta tudo que é fixo em poucas malhas (uma por material)
  const PBR = (r, m, k, extra) => leve ? new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide, ...(extra && extra.map ? { map: extra.map } : {}) })
    : Reflexo.usar(new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide, roughness: r, metalness: m, ...extra }), k);
  const grao = (() => { // couro/plástico granulado: só relevo
    const n = 256, c = mk2d(n, n), g = c.getContext('2d'), d = g.createImageData(n, n), a = new Float32Array(n * n); for (let i = 0; i < n * n; i++) a[i] = Math.random();
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { let s = 0; for (let j = -1; j < 2; j++) for (let i = -1; i < 2; i++) s += a[((y + j + n) % n) * n + (x + i + n) % n]; const v = 90 + s / 9 * 150, o = (y * n + x) * 4; d.data[o] = d.data[o + 1] = d.data[o + 2] = v; d.data[o + 3] = 255; }
    g.putImageData(d, 0, 0); const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; return t; })();
  const mats = { metal: PBR(.34, .75, .7), fosco: PBR(.72, .15, .28), couro: PBR(.86, 0, .16, leve ? null : { bumpMap: grao, bumpScale: 1.2 }), luz: new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide }) };
  const montes = {}, M4 = new THREE.Matrix4(), E = new THREE.Euler(), Q = new THREE.Quaternion(), cT = new THREE.Color();
  function poe(b, g, cor, p, r, s, onde) { // b: material · g: geometria · onde: grupo (padrão: a cabine)
    g = g.index ? g.toNonIndexed() : g; M4.compose(p ? V3(...p) : V3(), Q.setFromEuler(E.set(...(r || [0, 0, 0]))), typeof s === 'object' ? V3(...s) : V3(s || 1, s || 1, s || 1)); g.applyMatrix4(M4);
    onde = onde || raiz; const ch = onde.uuid + b; (montes[ch] = montes[ch] || { b, onde, l: [] }).l.push([g, cT.set(cor).toArray()]);
  }
  const cascos = []; let tinta = -1;
  function pintar(hex) { if (hex === tinta) return; tinta = hex; const c = cT.set(hex === 0x2c4a86 ? CASCO : hex).toArray(); for (const [at, ix] of cascos) { for (const [a, b] of ix) for (let i = a; i < b; i++) at.array.set(c, i * 3); at.needsUpdate = true; } } // a pintura da nave vista de dentro
  function fechar() {
    for (const { b, onde, l } of Object.values(montes)) {
      let n = 0; for (const [g] of l) n += g.attributes.position.count; const P = new Float32Array(n * 3), N = new Float32Array(n * 3), C = new Float32Array(n * 3), T = new Float32Array(n * 2); let o = 0;
      for (const [g, c] of l) { const k = g.attributes.position.count; P.set(g.attributes.position.array, o * 3); N.set(g.attributes.normal.array, o * 3); if (g.attributes.uv) T.set(g.attributes.uv.array, o * 2); for (let i = 0; i < k; i++) C.set(c, (o + i) * 3); o += k; g.dispose(); }
      const G = new THREE.BufferGeometry(); for (const [k, a, d] of [['position', P, 3], ['normal', N, 3], ['color', C, 3], ['uv', T, 2]]) G.setAttribute(k, new THREE.BufferAttribute(a, d));
      const cx = cT.set(CASCO).toArray(), ix = []; let v0 = 0; for (const [ge, c] of l) { const k = ge.attributes.position.count; if (b === 'metal' && c.every((x, i) => x === cx[i])) ix.push([v0, v0 + k]); v0 += k; } if (ix.length) cascos.push([G.attributes.color, ix]); // peças da cor do casco
      const m = new THREE.Mesh(G, mats[b]); m.castShadow = m.receiveShadow = !leve && b !== 'luz'; m.receiveShadow = !leve && b !== 'luz'; onde.add(m);
    }
  }
  function loft(f, nu, nv) { // superfície a partir de uma função (u,v) -> [x,y,z]
    const p = [], t = [], ix = []; for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) { p.push(...f(i / nu, j / nv)); t.push(i / nu, 1 - j / nv); if (i < nu && j < nv) { const a = j * (nu + 1) + i; ix.push(a, a + nu + 1, a + 1, a + 1, a + nu + 1, a + nu + 2); } }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(t, 2)); g.setIndex(ix); g.computeVertexNormals(); return g;
  }
  const forma = (w, h, r, S = new THREE.Shape()) => { const x = -w / 2, y = -h / 2; S.moveTo(x + r, y); S.lineTo(x + w - r, y); S.quadraticCurveTo(x + w, y, x + w, y + r); S.lineTo(x + w, y + h - r); S.quadraticCurveTo(x + w, y + h, x + w - r, y + h); S.lineTo(x + r, y + h); S.quadraticCurveTo(x, y + h, x, y + h - r); S.lineTo(x, y + r); S.quadraticCurveTo(x, y, x + r, y); return S; };
  const bloco = (w, h, d, r = .006, bev = .003) => { const g = new THREE.ExtrudeGeometry(forma(w - bev * 2, h - bev * 2, Math.min(r, w / 2 - bev, h / 2 - bev)), { depth: Math.max(.0005, d - bev * 2), bevelEnabled: true, bevelSize: bev, bevelThickness: bev, bevelSegments: 2, curveSegments: 4 }); g.translate(0, 0, -d / 2 + bev); return g; };
  const moldura = (w, h, e, d) => { const S = forma(w + e * 2, h + e * 2, .012); S.holes.push(forma(w, h, .005, new THREE.Path())); const g = new THREE.ExtrudeGeometry(S, { depth: d, bevelEnabled: true, bevelSize: .003, bevelThickness: .003, bevelSegments: 2, curveSegments: 5 }); return g; };
  const cil = (r0, r1, h, n = 18) => new THREE.CylinderGeometry(r0, r1, h, n), esfera = (r, n = 14) => new THREE.SphereGeometry(r, n, n * .7 | 0);
  const cano = (pts, r, n = 36, m = 10) => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map(p => V3(...p))), n, r, m);
  const MARINHO = 0x1d3563, ESCURO = 0x0c1326, GRAFITE = 0x24303f, CASCO = 0x2a4a88, /* azul do casco: por dentro é a mesma nave da 3ª pessoa */ ACO = 0x8793ad, COURO = 0x1b1e28, LEDC = 0x35c8ee, LEDA = 0xf09a30;

  // ---------- painel e capa anti-reflexo
  const env = u => .17 * Math.pow(Math.abs(u), 2.2), topo = u => -.208 - .1 * Math.pow(Math.abs(u), 2.8), XP = .76;
  { const perfil = [[-.034, .012], [-.029, .032], [-.012, .042], [0, .034], [.01, .0], [.008, -.09], [-.06, -.26], [-.21, -.62]];
    poe('couro', loft((a, v) => { const u = a * 2 - 1, i = Math.min(perfil.length - 2, v * (perfil.length - 1) | 0), f = v * (perfil.length - 1) - i, y = perfil[i][0] + (perfil[i + 1][0] - perfil[i][0]) * f, z = perfil[i][1] + (perfil[i + 1][1] - perfil[i][1]) * f; return [u * XP * (1 - .12 * U.clamp(-z, 0, 1)), topo(u) + y, -.63 + env(u) * (1 - U.clamp(-z * 1.4, 0, 1)) + z]; }, 64, 28), COURO);
    for (const dz of [-.022, -.03]) { const pts = []; for (let i = 0; i <= 20; i++) { const u = i / 10 - 1; pts.push([u * XP * .985, topo(u) + .0115, -.63 + env(u) + dz]); } poe('luz', cano(pts, .0011, 80, 4), 0x6b4a1c); } // costura
    { const pts = []; for (let i = 0; i <= 20; i++) { const u = (i / 10 - 1) * .97; pts.push([u * XP, topo(u) - .032, -.626 + env(u)]); } poe('luz', cano(pts, .0017, 80, 5), LEDC); } } // filete de luz sob a capa
  const pyp = v => -.215 - v * .4, pzp = (u, v) => -.655 + env(u) + v * .085;
  const texP = (() => { // pintura do painel: chapas, parafusos e inscrições
    const w = coarse ? 1024 : 2048, k = w / 2048, c = mk2d(w, w * 540 / 2048), g = c.getContext('2d'); g.scale(k, k);
    const b = g.createLinearGradient(0, 0, 0, 540); b.addColorStop(0, '#39435e'); b.addColorStop(.25, '#4d5876'); b.addColorStop(1, '#2a3248'); g.fillStyle = b; g.fillRect(0, 0, 2048, 540);
    for (let i = 0; i < 2600; i++) { g.fillStyle = Math.random() < .5 ? 'rgba(255,255,255,.018)' : 'rgba(0,0,0,.05)'; g.fillRect(Math.random() * 2048, Math.random() * 540, 20 + Math.random() * 120, 1); }
    const chapa = (x, y, W, H2) => { rr(g, x, y, W, H2, 16); g.lineWidth = 5; g.strokeStyle = 'rgba(4,7,16,.85)'; g.stroke(); rr(g, x + 3, y + 4, W, H2, 16); g.lineWidth = 1.5; g.strokeStyle = 'rgba(170,195,240,.28)'; g.stroke();
      for (const [a, d] of [[18, 18], [W - 18, 18], [18, H2 - 18], [W - 18, H2 - 18]]) { g.fillStyle = '#10151f'; g.beginPath(); g.arc(x + a, y + d, 8, 0, 7); g.fill(); g.fillStyle = '#8b97b4'; g.beginPath(); g.arc(x + a, y + d, 6, 0, 7); g.fill(); g.strokeStyle = '#1a2030'; g.lineWidth = 2; g.beginPath(); g.moveTo(x + a - 4, y + d - 3); g.lineTo(x + a + 4, y + d + 3); g.stroke(); } };
    chapa(24, 24, 380, 490); chapa(424, 14, 420, 512); chapa(864, 14, 320, 512); chapa(1204, 14, 420, 512); chapa(1644, 24, 380, 490);
    g.textAlign = 'center'; g.fillStyle = '#cfdcf5'; g.font = fnt(21, 700); g.fillText('E L Y T R A   M K · I I', 1024, 496); g.font = fnt(17, 700); g.fillStyle = '#9fb2d8';
    const t = new THREE.CanvasTexture(c); t.anisotropy = 4; return t; })();
  { const m = PBR(.5, .45, .45, { map: texP }), g = loft((a, v) => { const u = a * 2 - 1; return [u * XP * .985, pyp(v) - (topo(0) - topo(u)) * (1 - v), pzp(u, v)]; }, 48, 6), n = g.attributes.position.count; g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(n * 3).fill(1), 3)); if (leve) m.color.setHex(0x8a94ac); const p = new THREE.Mesh(g, m); p.receiveShadow = !leve; raiz.add(p); }
  const noPainel = (x, y, ergue = .012) => { const u = x / (XP * .985), v = (-.215 - y) / .4; return V3(x, y, pzp(u, v) + ergue); };

  // ---------- telas: cada uma num grupo virado para os olhos do piloto
  const telas = [];
  function mkTela(tw, th, w, h, x, y, opt = {}) {
    const cv = mk2d(tw, th), tex = mkTex(cv); if (!leve) { tex.generateMipmaps = true; tex.minFilter = THREE.LinearMipmapLinearFilter; } const mat = new THREE.MeshBasicMaterial({ map: tex }), g = new THREE.Group(), tela = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat); if (!coarse) tex.anisotropy = 4;
    g.position.copy(noPainel(x, y, opt.ergue || .016)); g.lookAt(x * .35, y * .15, .1); raiz.add(g); g.add(tela); tela.position.z = .004;
    poe('metal', moldura(w, h, opt.e || .016, .012), GRAFITE, [0, 0, 0], null, 1, g); poe('fosco', bloco(w + .03, h + .03, .03, .01), ESCURO, [0, 0, -.017], null, 1, g);
    if (opt.teclas) for (const l of [-1, 1]) { for (let i = 0; i < 5; i++) { const yy = (i - 2) * h * .19; poe('fosco', bloco(.0095, .015, .007, .002, .0012), 0x303a52, [l * (w / 2 + .0085), yy, .018], null, 1, g); poe('luz', bloco(.0012, .006, .001, .0004, .0002), i === 2 ? LEDA : LEDC, [l * (w / 2 + .0085), yy, .0222], null, 1, g); }
      for (let i = 0; i < 6; i++) poe('fosco', bloco(.016, .0085, .007, .002, .0012), 0x303a52, [(i - 2.5) * w * .155, l * (h / 2 + .0085), .018], null, 1, g); }
    if (!leve) { // o vidro da tela pega um fio de reflexo
      const v = new THREE.Mesh(new THREE.PlaneGeometry(w, h), Reflexo.usar(new THREE.MeshStandardMaterial({ color: 0x000000, roughness: .42, metalness: 0, transparent: true, opacity: .07, blending: THREE.AdditiveBlending, depthWrite: false }), 1.2)); v.position.z = .0055; g.add(v); }
    const T = { cv, ctx: cv.getContext('2d'), tex, mat, mesh: g, w: tw, h: th, b: g.position.clone() }; telas.push(T); return T;
  }
  const TW = coarse ? 256 : 512, TH = Math.round(TW * .75), LH = Math.round(TW * 80 / 384);
  const telaNav = mkTela(TW, TH, .22, .165, -.25, -.406, { teclas: 1, ergue: .042 }), telaVoo = mkTela(TW, TH, .22, .165, .25, -.406, { teclas: 1, ergue: .042 });
  const lampE = mkTela(TW, LH, .182, .038, -.25, -.276, { e: .004, ergue: .03 }), lampD = mkTela(TW, LH, .182, .038, .25, -.276, { e: .004, ergue: .03 }) /* tudo abaixo da aba da capa (topo - .034): senão a moldura atravessa ela */;
  const telaSis = mkTela(TW, TW * .375 | 0, .19, .0713, 0, -.495, { ergue: .03 });

  // rádio da cabine: dois botões de verdade ao lado da tela (sintonia e volume); o da esquerda gira com a frequência
  const giros = [];
  for (const l of [-1, 1]) { const G = new THREE.Group(), g = new THREE.Group(); G.position.copy(noPainel(l * .138, -.557, .016)); G.lookAt(l * .04, -.07, .1); raiz.add(G); G.add(g); giros.push(g);
    poe('metal', cil(.0185, .0195, .004, 32), ACO, null, [Math.PI / 2, 0, 0], 1, G); poe('metal', cil(.0125, .0145, .018, 24), GRAFITE, [0, 0, .01], [Math.PI / 2, 0, 0], 1, g); poe('luz', new THREE.BoxGeometry(.0018, .009, .001), l < 0 ? LEDA : LEDC, [0, .0065, .0194], null, 1, g);
    for (let i = 0; i < 12; i++) { const a = i / 12 * Math.PI * 2; poe('metal', new THREE.BoxGeometry(.0018, .0018, .014), 0x39435a, [Math.cos(a) * .0138, Math.sin(a) * .0138, .01], null, 1, g); } }

  // ---------- holograma: o mundo mais próximo girando sobre o projetor, com a nave no lugar certo
  const holo = new THREE.Group(); holo.position.copy(noPainel(0, -.34, .055)); raiz.add(holo);
  const hU = { uT: { value: 0 }, uC: { value: new THREE.Color(CIANO) }, uA: { value: 1 } };
  const holoMat = frag => new THREE.ShaderMaterial({ uniforms: hU, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, vertexShader: 'varying vec3 vN,vP,vV;void main(){vP=position;vN=normalize(normalMatrix*normal);vec4 p=modelViewMatrix*vec4(position,1.);vV=normalize(-p.xyz);gl_Position=projectionMatrix*p;}', fragmentShader: 'uniform float uT,uA;uniform vec3 uC;varying vec3 vN,vP,vV;' + frag });
  const globo = new THREE.Mesh(new THREE.SphereGeometry(.056, 48, 32), holoMat(`float h(vec3 p){return fract(sin(dot(p,vec3(12.9,78.2,37.7)))*43758.5);}float n(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);return mix(mix(mix(h(i),h(i+vec3(1,0,0)),f.x),mix(h(i+vec3(0,1,0)),h(i+vec3(1,1,0)),f.x),f.y),mix(mix(h(i+vec3(0,0,1)),h(i+vec3(1,0,1)),f.x),mix(h(i+vec3(0,1,1)),h(i+vec3(1,1,1)),f.x),f.y),f.z);}
void main(){vec3 d=normalize(vP);float a=atan(d.z,d.x)*3.8197,b=asin(d.y)*3.8197,fr=pow(1.-abs(dot(vN,vV)),2.2);vec2 g=abs(fract(vec2(a,b)+.5)-.5)/fwidth(vec2(a,b));float l=1.-min(min(g.x,g.y),1.);
float t=smoothstep(.5,.56,n(d*2.6)*.65+n(d*6.)*.35),v=.82+.18*sin(gl_FragCoord.y*1.6+uT*9.);float k=gl_FrontFacing?1.:.28;gl_FragColor=vec4(uC*(l*.34+t*.3+fr*.95)*k*v*uA,1.);}`));
  const giraG = new THREE.Group(); giraG.add(globo); holo.add(giraG);
  const aroH = new THREE.Mesh(new THREE.TorusGeometry(.073, .0007, 6, 72), holoMat('void main(){gl_FragColor=vec4(uC*.8*uA,1.);}')); aroH.rotation.x = Math.PI / 2; holo.add(aroH);
  const feixeH = new THREE.Mesh(new THREE.CylinderGeometry(.064, .022, .062, 32, 1, true), holoMat('void main(){float y=(vP.y+.031)/.062;gl_FragColor=vec4(uC*.13*(1.-y)*(.85+.15*sin(uT*7.))*uA,1.);}')); feixeH.position.y = -.05; holo.add(feixeH);
  const naveH = new THREE.Group(); { const m = new THREE.MeshBasicMaterial({ color: 0xffd070 }), c = new THREE.Mesh(new THREE.ConeGeometry(.0036, .014, 3), m), a = new THREE.Mesh(new THREE.BoxGeometry(.013, .0008, .004), m); c.rotation.x = -Math.PI / 2; a.position.z = .003; naveH.add(c, a); } holo.add(naveH);
  poe('metal', cil(.034, .046, .016, 28), GRAFITE, [holo.position.x, holo.position.y - .088, holo.position.z - .004]); poe('luz', new THREE.TorusGeometry(.027, .0016, 6, 40), LEDC, [holo.position.x, holo.position.y - .08, holo.position.z - .004], [Math.PI / 2, 0, 0]);

  // ---------- mostradores laterais do painel: relógios com ponteiro, botões e chaves
  const ponteiros = [];
  for (const [x, y, r, id] of [[-.622, -.385, .035, 0], [-.522, -.375, .035, 1], [.522, -.375, .035, 2], [.622, -.385, .035, 3]]) {
    const c = mk2d(160, 160), g = c.getContext('2d'); g.fillStyle = '#060a14'; g.beginPath(); g.arc(80, 80, 80, 0, 7); g.fill();
    for (let i = 0; i <= 20; i++) { const a = Math.PI * (.75 + 1.5 * i / 20), l = i % 5 ? 8 : 16; g.strokeStyle = i > 16 ? VERM : '#dcebff'; g.lineWidth = i % 5 ? 2 : 4; g.beginPath(); g.moveTo(80 + Math.cos(a) * 70, 80 + Math.sin(a) * 70); g.lineTo(80 + Math.cos(a) * (70 - l), 80 + Math.sin(a) * (70 - l)); g.stroke(); }
    g.fillStyle = '#8fb6e6'; g.font = fnt(17, 700); g.textAlign = 'center'; g.fillText(['RPM', 'COMB', 'PRESSÃO', 'DOBRA'][id], 80, 122);
    const G = new THREE.Group(); G.position.copy(noPainel(x, y, .01)); G.lookAt(x * .5, y * .1, .1); raiz.add(G);
    const f = new THREE.Mesh(new THREE.CircleGeometry(r, 36), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(c) })); f.position.z = .004; G.add(f);
    poe('metal', new THREE.TorusGeometry(r + .002, .0042, 10, 44), ACO, [0, 0, .005], null, 1, G); const p = new THREE.Mesh(new THREE.PlaneGeometry(.0022, r * .8), new THREE.MeshBasicMaterial({ color: 0xff8a30 })); p.geometry.translate(0, r * .34, 0); const pv = new THREE.Group(); pv.position.z = .0065; pv.add(p); G.add(pv); poe('fosco', cil(.004, .004, .004), ESCURO, [0, 0, .007], [Math.PI / 2, 0, 0], 1, G); ponteiros.push({ pv, v: 0, f }); }
  const chave = (x, y, z, inc, on, onde) => { poe('metal', cil(.0055, .0065, .005, 6), ACO, [x, y, z], null, 1, onde); poe('metal', cil(.0024, .0017, .02, 8), 0xc9d2e4, [x, y + .009, z + (on ? -.005 : .005)], [on ? -.5 : .5, 0, 0], 1, onde); poe('luz', esfera(.0021, 8), on ? 0x51ff9a : LEDA, [x, y + .0015, z - .014], null, 1, onde); };
  const botao = (x, y, z, r, onde, cor = GRAFITE) => { poe('metal', cil(r * .86, r, .014, 20), cor, [x, y + .007, z], null, 1, onde); poe('luz', new THREE.BoxGeometry(.0014, .001, r * .8), 0xdfe9ff, [x, y + .0146, z - r * .45], null, 1, onde); };

  // ---------- consoles laterais: manete à esquerda, manche à direita
  const consoles = [];
  for (const l of [-1, 1]) {
    const G = new THREE.Group(); G.position.set(l * .47, -.5, -.18); G.rotation.set(.1, 0, l * .1); raiz.add(G); consoles.push(G);
    poe('fosco', bloco(.24, .72, .09, .03, .008), MARINHO, [0, -.05, 0], [Math.PI / 2, 0, 0], 1, G); poe('metal', bloco(.205, .66, .012, .02, .003), 0x2c3650, [0, -.004, 0], [Math.PI / 2, 0, 0], 1, G);
    for (const s of [-1, 1]) poe('luz', new THREE.BoxGeometry(.0016, .0016, .6), l < 0 ? LEDC : LEDA, [s * .1, .0035, 0], null, 1, G);
    for (let i = 0; i < 4; i++) for (let j = 0; j < 2; j++) chave((i - 1.5) * .042, .004, .1 + j * .055, 0, (i * 3 + j + l) % 3 > 0, G);
    for (let i = 0; i < 3; i++) botao((i - 1) * .055, .003, .235, .014 - i % 2 * .003, G);
    poe('couro', bloco(.2, .16, .045, .02, .01), COURO, [0, .012, .31], [Math.PI / 2, 0, 0], 1, G); // apoio do braço
    for (let i = 0; i < 6; i++) poe('fosco', bloco(.022, .022, .008, .003, .0015), i % 4 ? 0x39435e : l < 0 ? 0x8a2a22 : 0x7a5a20, [(i % 3 - 1) * .034, .006, .02 + (i / 3 | 0) * .034], [Math.PI / 2, 0, 0], 1, G);
  }
  const manche = new THREE.Group(), pivMan = new THREE.Group(); manche.add(pivMan); manche.position.set(0, .002, -.18); consoles[1].add(manche);
  poe('couro', new THREE.LatheGeometry([[.052, 0], [.05, .008], [.042, .014], [.044, .021], [.034, .028], [.036, .035], [.024, .043], [.02, .05]].map(p => new THREE.Vector2(...p)), 24), 0x10131b, null, null, 1, pivMan);
  poe('fosco', new THREE.LatheGeometry([[.013, .045], [.018, .055], [.0205, .075], [.0185, .09], [.0215, .108], [.0195, .124], [.023, .142], [.027, .158], [.024, .17], [0, .174]].map(p => new THREE.Vector2(...p)), 24), 0x161b28, [0, 0, 0], [-.14, 0, 0], [1, 1, 1.25], pivMan);
  poe('metal', bloco(.009, .03, .012, .004, .002), 0xb23428, [0, .128, -.05], [.2, 0, 0], 1, pivMan); poe('luz', esfera(.0046, 10), 0xff5a4a, [.011, .173, -.02], null, 1, pivMan); poe('metal', cil(.006, .007, .008, 12), ACO, [-.009, .176, -.026], null, 1, pivMan); poe('luz', esfera(.0032, 8), LEDC, [0, .166, .002], null, 1, pivMan);
  const manete = new THREE.Group(), pivMan2 = new THREE.Group(); manete.add(pivMan2); manete.position.set(0, -.03, -.17); consoles[0].add(manete);
  poe('fosco', bloco(.075, .2, .02, .02, .004), 0x0a0d16, [0, .003, -.17], [Math.PI / 2, 0, 0], 1, consoles[0]);
  for (const s of [-1, 1]) { poe('metal', bloco(.007, .13, .02, .003, .0015), ACO, [s * .02, .07, 0], null, 1, pivMan2); poe('fosco', bloco(.036, .04, .05, .012, .006), 0x1a2030, [s * .02, .145, -.004], null, 1, pivMan2); poe('luz', new THREE.BoxGeometry(.03, .0022, .0022), s < 0 ? LEDC : LEDA, [s * .02, .1665, -.004], null, 1, pivMan2); }

  // ---------- estrutura: paredes, chão, assento, arcos da canopy
  const XS = .74, YS = -.31; // borda da cabine
  // CÚPULA: colunas, arcos, espelho e pingente giram juntos na dobradiça atrás do banco, com o mesmo ângulo da nave vista de fora (Contempla.anguloCupula)
  const cupG = new THREE.Group(), cupI = new THREE.Group(), DOB = [0, YS + .03, .98]; cupG.position.set(...DOB); cupI.position.set(-DOB[0], -DOB[1], -DOB[2]); cupG.add(cupI); raiz.add(cupG);
  for (const l of [-1, 1]) poe('metal', cano([[l * XS * .5, YS + .012, -1.42], [l * XS * .9, YS + .018, -1.16], [l * (XS - .004), YS + .034, -.62], [l * (XS + .006), YS + .034, 0], [l * (XS - .004), YS + .034, .55], [l * XS * .9, YS + .034, .95]], .013, 48, 8), ACO, null, null, 1, cupI); // moldura: fecha em cima da borda
  const pistao = [-1, 1].map(l => { const b = V3(l * (XS - .06), YS - .4, .75), p = V3(l * (XS - .035), YS + .034, .5), T = b.distanceTo(p) * .86, tubo = new THREE.Group(), haste = new THREE.Group(); raiz.add(tubo, haste);
    poe('metal', cil(.017, .017, T, 12), GRAFITE, [0, 0, T / 2], [Math.PI / 2, 0, 0], 1, tubo); poe('metal', cil(.009, .009, T, 10), ACO, [0, 0, T / 2], [Math.PI / 2, 0, 0], 1, haste); return { b, p, T, tubo, haste }; });
  let angC = -1; const zMais = V3(0, 0, 1), pC = V3();
  function abrirCupula(a) { if (a === angC) return; angC = a; cupG.rotation.x = a; charm.rotation.x = -a; // o pingente continua a prumo
    for (const P of pistao) { pC.copy(P.p).sub(cupG.position).applyAxisAngle(EX, a).add(cupG.position).sub(P.b); const L = pC.length(); pC.divideScalar(L); P.tubo.position.copy(P.b); P.tubo.quaternion.setFromUnitVectors(zMais, pC); P.haste.quaternion.copy(P.tubo.quaternion); P.haste.position.copy(P.b).addScaledVector(pC, L - P.T); } }
  const EX = V3(1, 0, 0);
  for (const l of [-1, 1]) {
    poe('fosco', loft((a, v) => [l * (XS - .15 * v * v), YS - v * .95, -.62 + a * 1.55], 20, 10), MARINHO);
    poe('metal', cano([[l * XS * .9, YS - .02, -1.2], [l * XS, YS, -.62], [l * (XS + .012), YS, 0], [l * XS, YS, .55], [l * XS * .94, YS, .95]], .028, 48, 12), CASCO);
    poe('luz', cano([[l * (XS - .03), YS - .02, -.45], [l * (XS - .027), YS - .018, 0], [l * (XS - .03), YS - .02, .5]], .0018, 30, 5), LEDC);
    for (let i = 0; i < 4; i++) poe('fosco', bloco(.25, .2, .012, .02, .004), 0x222d4c, [l * (XS - .028), YS - .17, -.35 + i * .29], [0, l * Math.PI / 2, 0]);
    // coluna do para-brisa e arco principal (meio), arco de trás
    poe('metal', cano([[l * .62, YS - .02, -1.16], [l * .56, .06, -.96], [l * .43, .34, -.7], [l * .27, .53, -.46]], .021, 40, 12), CASCO, null, null, 1, cupI);
    poe('fosco', cano([[l * .6, YS - .02, -1.145], [l * .54, .06, -.945], [l * .415, .335, -.685], [l * .26, .52, -.45]], .0125, 40, 8), ESCURO, null, null, 1, cupI);
    poe('couro', loft((a, v) => [l * (.17 + .085 * Math.sin(a * Math.PI)), -.72 - v * .3 + .02 * Math.sin(a * 3), -.5 + a * .55], 8, 4), 0x14171f); // laterais do túnel das pernas
    poe('metal', bloco(.11, .15, .015, .01), 0x39435a, [l * .14, -.92, -.6], [-.9, 0, 0]); // pedais
  }
  const arco = (z0, zt, yt, larg, r) => { const p = []; for (let i = 0; i <= 18; i++) { const a = Math.PI * i / 18, s = Math.sin(a); p.push([Math.cos(a) * larg, YS + (yt - YS) * Math.pow(s, .82), z0 + (zt - z0) * s]); } return cano(p, r, 72, 12); };
  const naC = [null, null, 1, cupI]; poe('metal', arco(-.36, -.44, .56, XS, .026), CASCO, ...naC); poe('fosco', arco(-.345, -.425, .543, XS - .02, .016), ESCURO, ...naC); poe('luz', arco(-.328, -.408, .528, XS - .034, .0014), 0x2b7f9c, ...naC);
  poe('metal', arco(.62, .56, .5, XS, .032), CASCO, ...naC);
  poe('metal', cano([[0, .56, -.44], [0, .6, 0], [0, .5, .56]], .017, 30, 10), CASCO, ...naC);
  poe('fosco', loft((a, v) => [(a - .5) * 1.5, -1.16 + .02 * Math.cos(a * 60), -.75 + v * 1.7], 24, 2), ESCURO); // chão
  poe('fosco', loft((a, v) => [(a - .5) * 1.46, -1.16 + v * .56, -.62 - v * .02], 6, 2), ESCURO); // parede sob o painel
  poe('fosco', bloco(1.46, 1, .06, .1), MARINHO, [0, -.68, .78]); poe('fosco', bloco(1.4, .7, .05, .1), ESCURO, [0, -.2, 1.1], [Math.PI / 2, 0, 0]);
  for (const [w, h, d, p, r] of [[.44, .16, .5, [0, -.9, .02], [.06, 0, 0]], [.46, .86, .15, [0, -.52, .37], [-.12, 0, 0]], [.27, .2, .12, [0, .02, .37], [-.08, 0, 0]]]) poe('couro', bloco(w, h, d, .05, .025), COURO, p, r);
  for (const l of [-1, 1]) { poe('couro', bloco(.09, .8, .2, .04, .025), 0x232733, [l * .22, -.52, .31], [-.12, 0, 0]); poe('fosco', bloco(.045, .62, .006, .004, .002), 0x9a5f18, [l * .1, -.46, .282], [-.12, 0, l * .05]); poe('metal', bloco(.055, .045, .012, .006), ACO, [l * .1, -.5, .272], [-.12, 0, 0]); }
  // retrovisor e o pingente que balança
  const mE = [0, .325, -.6]; poe('metal', cano([[0, .55, -.45], [0, .43, -.53], [0, .345, -.592]], .005, 14, 8), ACO, ...naC); poe('fosco', bloco(.2, .052, .018, .02, .005), ESCURO, mE, [-.3, 0, 0], 1, cupI);
  { const m = new THREE.Mesh(new THREE.PlaneGeometry(.184, .038), leve ? new THREE.MeshBasicMaterial({ color: 0x27406b }) : Reflexo.usar(new THREE.MeshStandardMaterial({ color: 0xcfe0ff, metalness: 1, roughness: .06 }), 1)); m.position.set(0, .3225, -.5905); m.rotation.x = .3; m.rotation.order = 'YXZ'; cupI.add(m); }
  const charm = new THREE.Group(), pivCh = new THREE.Group(); charm.add(pivCh); charm.position.set(.07, .302, -.59); cupI.add(charm);
  poe('luz', cil(.0006, .0006, .034, 5), 0x9aa8c8, [0, -.017, 0], null, 1, pivCh); poe('metal', bloco(.013, .021, .002, .003, .0006), 0xaab6d0, [0, -.044, 0], null, 1, pivCh); poe('luz', esfera(.0024, 8), LEDA, [0, -.058, 0], null, 1, pivCh);
  // caneta que ninguém guardou: rola na capa do painel e, sem peso, flutua · poeira que só o Sol mostra · uma luzinha por mundo mapeado e uma dourada por relíquia
  const caneta = new THREE.Group(); caneta.scale.setScalar(1.15); raiz.add(caneta); poe('metal', cil(.0032, .0032, .085, 10), 0x2b4fa0, null, [0, 0, 1.571], 1, caneta); poe('metal', cil(.0033, .0006, .012, 10), 0xd8dce2, [.0485, 0, 0], [0, 0, 1.571], 1, caneta); poe('metal', cil(.0036, .0036, .014, 10), 0xd8dce2, [-.045, 0, 0], [0, 0, 1.571], 1, caneta);
  const canP = V3(.24, topo(.33) + .0165, -.66), canV = V3(), canD = V3(), CAN0 = canP.clone(); let canRola = 0; caneta.position.copy(canP);
  const poGeo = new THREE.BufferGeometry(); { const p = new Float32Array(120); for (let i = 0; i < 40; i++) { p[i * 3] = (Math.random() - .5) * .9; p[i * 3 + 1] = -.18 + Math.random() * .42; p[i * 3 + 2] = -.28 - Math.random() * .3; } poGeo.setAttribute('position', new THREE.BufferAttribute(p, 3)); }
  const poCab = new THREE.Points(poGeo, new THREE.PointsMaterial({ color: 0xffe9c4, size: .0021, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending })); poCab.frustumCulled = false; if (!leve) raiz.add(poCab);
  const mapL = new THREE.InstancedMesh(new THREE.CircleGeometry(.0024, 10), new THREE.MeshBasicMaterial({ color: 0xffffff }), 60), corL = new THREE.Color(); mapL.count = 0; mapL.frustumCulled = false; raiz.add(mapL); let mapN = -1, mapT = 0;
  function mapeados() { // os mundos que você descobriu ficam acesos numa fileira na borda da capa
    const F = Mapa.guardar().f, A = Miudezas.est.achados.length, n = Math.min(54, F.length) + A; if (n === mapN) return; mapN = n; const m = new THREE.Object3D();
    for (let i = 0; i < n; i++) { const re = i >= n - A, j = re ? i - (n - A) : i, col = j % 27, x = re ? -.012 * (A - 1) / 2 + j * .012 : (col - 13) * .0092, u = x / (XP * .985); m.position.set(x, topo(u) - (re ? .029 : .014 + (j / 27 | 0) * .0085), -.63 + env(u) + (re ? .04 : .0455)); m.lookAt(0, .02, .3); m.updateMatrix(); mapL.setMatrixAt(i, m.matrix); if (re) corL.set(0xffc23c); else { let h = 0; for (const c of F[i]) h = (h * 31 + c.charCodeAt(0)) >>> 0; corL.setHSL((h % 360) / 360, .75, .6); } mapL.setColorAt(i, corL); }
    mapL.count = n; mapL.instanceMatrix.needsUpdate = true; mapL.instanceColor.needsUpdate = true;
  }
  function miudos(dt, st, sol) {
    mapT -= dt; if (mapT <= 0) { mapT = 2; mapeados(); }
    const solto = Miudezas.est.vac && !st.hiper; if (solto) { canV.x += (-U.clamp(st.ctlYaw, -2, 2) * .02 - canV.x * .1) * dt; canD.set(.2, -.03, -.56).sub(canP); canV.addScaledVector(canD, dt * .05); if (st.boost) canV.z += .06 * dt; canV.multiplyScalar(1 - .12 * dt); canP.addScaledVector(canV, dt); canP.z = U.clamp(canP.z, -.68, -.4); caneta.rotation.x += dt * .22; caneta.rotation.y += dt * .13; caneta.rotation.z += dt * .31; }
    else { const no = canP.y <= CAN0.y + .0005; if (!no) { canV.y -= 1.6 * dt; canP.y += canV.y * dt; canP.x += (CAN0.x - canP.x) * Math.min(1, 3 * dt); canP.z += (CAN0.z - canP.z) * Math.min(1, 5 * dt); if (canP.y <= CAN0.y) { canP.y = CAN0.y; canV.set(0, 0, 0); canRola = 0; caneta.rotation.set(0, .15, 0); if (canP.distanceTo(CAN0) > .001) AudioFX.miudo('tique', .6); } } else { canRola += (U.clamp(st.ctlYaw, -2, 2) * .03 - canRola) * Math.min(1, 2 * dt); canP.x = CAN0.x + canRola; caneta.rotation.set(-canRola * 60, .15, 0); } }
    caneta.position.copy(canP); if (!leve) { poCab.material.opacity += (sol * .55 - poCab.material.opacity) * Math.min(1, 2 * dt); poCab.visible = poCab.material.opacity > .02; if (poCab.visible) { poCab.position.set(Math.sin(tempo * .07) * .05, Math.sin(tempo * .05) * .03, Math.cos(tempo * .06) * .03); poCab.rotation.z = Math.sin(tempo * .03) * .08; } }
  }
  // projetor do HUD em cima do painel
  poe('fosco', bloco(.12, .07, .012, .015, .004), ESCURO, [0, topo(0) + .008, -.7], [Math.PI / 2, 0, 0]); poe('luz', bloco(.08, .035, .002, .01, .0006), 0x0d5a4c, [0, topo(0) + .015, -.7], [Math.PI / 2, 0, 0]);

  // o dorso do nariz é uma peça da própria cabine (mesmo perfil do casco de heroi.js, escala 1:1): o plano próximo da câmera do mundo cortava o casco ali
  // e deixava um vão de céu debaixo do bico; a base desce por baixo da capa e fecha tudo
  { const PF = [[-3.05, .02], [-2.82, .105], [-2.22, .24], [-1.88, .33], [-1.55, .4], [-1.3, .425], [-1.12, .44]];
    const raio = z => { let i = 0; while (i < PF.length - 2 && z > PF[i + 1][0]) i++; const a = PF[i], b = PF[i + 1], r = a[1] + (b[1] - a[1]) * U.clamp((z - a[0]) / (b[0] - a[0]), 0, 1); return r - .26 * U.suave(-1.42, -1.12, z); };
    poe('metal', loft((u, v) => { const z = -1.12 - v * 1.93, a = (u - .5) * Math.PI * 1.25, r = raio(z); return [Math.sin(a) * r, -.7 + Math.cos(a) * r, z]; }, 36, 40), CASCO); }
  // o resto lá fora não tem cópia: asas, luzes e chamas são os da própria nave do jogo (heroi.js), em escala 1:1
  fechar();

  // ---------- vidro da canopy (volta inteira) e HUD
  const vU = { tV: { value: texV }, uK: { value: 0 }, uS: { value: V3(0, 1, 0) }, uSC: { value: new THREE.Color(1, 1, 1) }, uR: { value: .5 } };
  const vidro = new THREE.Mesh(new THREE.SphereGeometry(1.42, 48, 32), new THREE.ShaderMaterial({ uniforms: vU, transparent: true, depthWrite: false, side: THREE.BackSide, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
    vertexShader: 'varying vec3 vD;void main(){vD=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: `uniform sampler2D tV;uniform float uK,uR;uniform vec3 uS,uSC;varying vec3 vD;void main(){vec3 d=normalize(vD);float el=asin(clamp(d.y,-1.,1.)),az=atan(d.x,-d.z);
vec4 c=texture2D(tV,vec2(.5+az/2.7925,clamp(.54+el/1.7453,.002,.998)))*uK;
float ris=sin(az*2.6+el*5.2+.6),fx=smoothstep(.93,1.,ris)*.05+smoothstep(.975,1.,sin(az*2.6+el*5.2+1.2))*.035;c.rgb+=vec3(.75,.88,1.)*fx*uR*smoothstep(-.35,.3,el);gl_FragColor=c;}` })); vidro.renderOrder = 4; raiz.add(vidro);
  // HUD HOLOGRÁFICO: folha curva em volta do piloto (cada ponto anda sobre o próprio raio do olho: a mira e o horizonte continuam no lugar certo), com luz em volta dos traços.
  // Atrás dela, cópias mais fracas e mais longe: os traços ganham espessura, e virar a cabeça mostra a lateral deles
  const DH = 1.36, gHud = new THREE.PlaneGeometry(2 * DH * TH_ * HA, 2 * DH * TH_, 28, 12); { const p = gHud.attributes.position, X = DH * TH_ * HA; for (let i = 0; i < p.count; i++) { const f = 1 - .16 * (p.getX(i) / X) ** 2; p.setXYZ(i, p.getX(i) * f, p.getY(i) * f, DH * (1 - f)); } }
  const uHud = { tH: { value: texH }, uOp: { value: 1 }, uDia: { value: 0 }, uT: { value: 0 }, uPx: { value: new THREE.Vector2(2.2 / cvHud.width, 2.2 / cvHud.height) } };
  const folhaHud = (k, n) => { const m = new THREE.Mesh(gHud, new THREE.ShaderMaterial({ uniforms: { ...uHud, uK: { value: k } }, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
    vertexShader: 'varying vec2 vUv;void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: n ? 'uniform sampler2D tH;uniform float uOp,uK,uDia;varying vec2 vUv;void main(){vec4 c=texture2D(tH,vUv);float b=max(c.g,c.r);if(b<.03)discard;gl_FragColor=vec4(c.rgb*vec3(.3,.95,.85)*uK*uOp*(1.-.55*uDia),0.);}' // só soma luz
      : `uniform sampler2D tH;uniform vec2 uPx;uniform float uOp,uDia,uT;varying vec2 vUv;
void main(){vec4 c=texture2D(tH,vUv);vec4 g=texture2D(tH,vUv+uPx)+texture2D(tH,vUv-uPx)+texture2D(tH,vUv+uPx*vec2(-1.,1.))+texture2D(tH,vUv+uPx*vec2(1.,-1.));g+=(texture2D(tH,vUv+uPx*vec2(2.6,0.))+texture2D(tH,vUv-uPx*vec2(2.6,0.))+texture2D(tH,vUv+uPx*vec2(0.,2.6))+texture2D(tH,vUv-uPx*vec2(0.,2.6)))*.6;
float l=max(c.r,max(c.g,c.b)),v=.95+.05*sin(vUv.y*900.-uT*5.);vec3 o=c.rgb*mix(1.12,1.4,uDia)+vec3(.3)*smoothstep(.6,1.,l)*l+g.rgb*mix(.075,.034,uDia); // miolo quase branco, cor em volta
gl_FragColor=vec4(o*v*uOp,mix(c.a*.18,max(c.a*.95,min(g.a*.15,.5)),uDia)*uOp);}` })); m.renderOrder = 5 - n * .1; return m; }; // de dia, céu e neblina claros engolem luz somada: menos brilho e um contorno escuro fino em volta do traço
  const hud = folhaHud(1, 0), hudFundo = (nivel ? [.24, .11] : [.24, .15, .09, .05]).map((k, i) => { const m = folhaHud(k, i + 1); hud.add(m); return m; }); hud.renderOrder = 5; raiz.add(hud);

  function redimensionar() { cam.aspect = Math.max(.1, (window.visualViewport?.width || innerWidth) / (window.visualViewport?.height || innerHeight)); cam.updateProjectionMatrix(); }
  addEventListener('resize', redimensionar); if (window.visualViewport) visualViewport.addEventListener('resize', redimensionar); redimensionar();

  // ---------- estado interno
  const sunL = V3(), qInv = new THREE.Quaternion(), qInvN = new THREE.Quaternion(), vt = V3(), vt2 = V3(), vt3 = V3();
  let vidroK = 1, vidroLimpo = false, sx = 0, sy = 0, kick2 = 0, psx = 0, pvx = 0, chTh = 0, chW = 0, chTw = 0, chTwW = 0, stickX = 0, stickY = 0, thr = 0, glare = 0, glareX = 0, glareY = 0, gelo = 0, telaT = 0;
  const radar = { tx: 0, ty: 0, tf: 1, ta: false, n: 0, r: Array.from({ length: 4 }, () => ({ x: 0, y: 0, f: 1, d: 0, cor: '#fff' })) };

  // ---------- VIDRO: gotas, flocos, riscos de velocidade ----------
  const gota = mk2d(64, 64);
  { const c = gota.getContext('2d'); let g = c.createRadialGradient(32, 34, 6, 32, 32, 30); g.addColorStop(0, 'rgba(120,165,225,.10)'); g.addColorStop(.75, 'rgba(170,210,255,.22)'); g.addColorStop(1, 'rgba(225,242,255,.55)');
    c.fillStyle = g; c.beginPath(); c.arc(32, 32, 30, 0, 7); c.fill();
    c.strokeStyle = 'rgba(0,10,30,.45)'; c.lineWidth = 5; c.beginPath(); c.arc(32, 32, 24, .2, 1.55); c.stroke();
    g = c.createRadialGradient(22, 20, 0, 22, 20, 12); g.addColorStop(0, 'rgba(255,255,255,.95)'); g.addColorStop(1, 'rgba(255,255,255,0)'); c.fillStyle = g; c.fillRect(0, 0, 64, 64); }
  const floco = mk2d(32, 32);
  { const c = floco.getContext('2d'), g = c.createRadialGradient(16, 16, 0, 16, 16, 15); g.addColorStop(0, 'rgba(255,255,255,.95)'); g.addColorStop(.6, 'rgba(240,248,255,.6)'); g.addColorStop(1, 'rgba(240,248,255,0)'); c.fillStyle = g; c.fillRect(0, 0, 32, 32); }
  let geloCv = null, riscosCv = null;
  function criaGelo() { // cristais de gelo: ramos aleatórios, mais densos nas bordas
    const w = 512, h = 288, cv = mk2d(w, h), c = cv.getContext('2d'); c.lineCap = 'round';
    for (let i = 0; i < 520; i++) {
      let x = Math.random() * w, y = Math.random() * h; const dx = x - w / 2, dy = y - h / 2, edge = Math.min(1, Math.hypot(dx / (w / 2), dy / (h / 2)));
      if (Math.random() > edge * edge + .08) continue;
      let a = Math.atan2(dy, dx) + Math.PI + (Math.random() - .5) * 1.8; const len = 5 + Math.random() * 20 * edge;
      c.strokeStyle = 'rgba(225,240,255,' + (.25 + Math.random() * .45) + ')'; c.lineWidth = .6 + Math.random() * 1.1;
      for (let s = 0; s < 4; s++) { c.beginPath(); c.moveTo(x, y); x += Math.cos(a) * len / 3; y += Math.sin(a) * len / 3; c.lineTo(x, y); c.stroke();
        if (Math.random() < .5) { const b = a + (Math.random() < .5 ? 1 : -1) * (.6 + Math.random() * .6); c.beginPath(); c.moveTo(x, y); c.lineTo(x + Math.cos(b) * len * .4, y + Math.sin(b) * len * .4); c.stroke(); } a += (Math.random() - .5) * .5; }
    }
    c.globalCompositeOperation = 'source-over';
    for (let i = 0; i < 70; i++) { const x = Math.random() * w, y = Math.random() * h, dx = x / w - .5, dy = y / h - .5, e = Math.min(1, Math.hypot(dx * 2, dy * 2)); const g = c.createRadialGradient(x, y, 0, x, y, 6 + Math.random() * 16); g.addColorStop(0, 'rgba(235,246,255,' + (.08 + .2 * e * e) + ')'); g.addColorStop(1, 'rgba(235,246,255,0)'); c.fillStyle = g; c.fillRect(x - 24, y - 24, 48, 48); }
    c.globalCompositeOperation = 'destination-in'; const m = c.createRadialGradient(w / 2, h / 2, h * .26, w / 2, h / 2, h * .82); m.addColorStop(0, 'rgba(0,0,0,0)'); m.addColorStop(.6, 'rgba(0,0,0,.65)'); m.addColorStop(1, 'rgba(0,0,0,1)'); c.fillStyle = m; c.fillRect(0, 0, w, h);
    return cv;
  }
  function criaRiscos() { // arranhões e manchas que só aparecem contra o Sol
    const w = 512, h = 288, cv = mk2d(w, h), c = cv.getContext('2d'); c.lineCap = 'round';
    for (let i = 0; i < 46; i++) { const x = Math.random() * w, y = Math.random() * h, a = Math.random() * 3.14, l = 6 + Math.random() * 40; c.strokeStyle = 'rgba(255,255,255,' + (.05 + Math.random() * .22) + ')'; c.lineWidth = .5 + Math.random() * .8; c.beginPath(); c.moveTo(x, y); c.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l); c.stroke(); }
    for (let i = 0; i < 26; i++) { const x = Math.random() * w, y = Math.random() * h, r = 6 + Math.random() * 26, g = c.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, 'rgba(255,255,255,.12)'); g.addColorStop(1, 'rgba(255,255,255,0)'); c.fillStyle = g; c.fillRect(x - r, y - r, r * 2, r * 2); }
    return cv;
  }
  const NG = coarse ? 40 : 130, NF = coarse ? 24 : 50, NS = coarse ? 40 : 120;
  const gotas = Array.from({ length: NG }, () => ({ on: 0, x: 0, y: 0, r: 2, vx: 0, vy: 0, age: 0, life: 3, mov: 0 }));
  const flocos = Array.from({ length: NF }, () => ({ on: 0, x: 0, y: 0, r: 3, age: 0, life: 4 }));
  const riscos = Array.from({ length: NS }, () => ({ on: 0, x: 0, y: 0, vx: 0, vy: 0, len: 10, w: 1, age: 0, life: 1, r: 255, g: 255, b: 255, a: 1 }));
  let gi = 0, fi = 0, ri = 0, acG = 0, acF = 0, acS = 0;
  const livre = (arr, i0) => { for (let n = 0; n < arr.length; n++) { const o = arr[(i0 + n) % arr.length]; if (!o.on) return o; } return arr[i0 % arr.length]; };
  function novaGota(r, x, y, mov) { const o = livre(gotas, gi++); o.on = 1; o.x = x === undefined ? Math.random() * GW : x; o.y = y === undefined ? GH * (.05 + Math.random() * .8) : y; o.r = r; o.age = 0; o.life = 2.5 + Math.random() * 3.5; o.mov = mov ? 1 : 0; o.vx = o.vy = 0; return o; }
  function novoRisco(x, y, ang, v, len, w, life, r, g, b, a) { const o = livre(riscos, ri++); o.on = 1; o.x = x; o.y = y; o.vx = Math.cos(ang) * v; o.vy = Math.sin(ang) * v; o.len = len; o.w = w; o.age = 0; o.life = life; o.r = r; o.g = g; o.b = b; o.a = a; }


  function desenharVidro(dt, t, st) {
    const sp = st.hiper ? 1 : U.clamp(st.speed / 280, 0, 1), k = GH / 360, c = gv;
    const chuva = st.chuva, neve = st.neve, calor = Math.max(st.calor, st.sunHeat * .85), warp = st.hiper ? 1 : 0;
    // gelo: cresce com neve, derrete com calor
    gelo = U.clamp(gelo + (neve > .05 ? neve * .1 * dt : -.03 * dt) - calor * .5 * dt, 0, 1);
    const algo = chuva > .02 || neve > .02 || calor > .03 || glare > .02 || st.raio > .02 || warp || gelo > .01 || st.alNivel > 0 || Temporal.embaca > .02;
    let vivos = 0; for (const o of gotas) vivos += o.on; for (const o of flocos) vivos += o.on; for (const o of riscos) vivos += o.on;
    if (!algo && !vivos) { if (!vidroLimpo) { c.clearRect(0, 0, GW, GH); vidroLimpo = true; } return; }
    vidroLimpo = false;
    // --- geração
    if (chuva > .02) { acG += dt * (14 + 90 * chuva) * (1 - sp * .35); while (acG > 1) { acG--; novaGota(1.2 * k + Math.random() * Math.random() * 4.6 * k * (.6 + chuva), undefined, undefined, sp > .55 && Math.random() < .4); } }
    if (neve > .02) { acF += dt * (6 + 36 * neve); while (acF > 1) { acF--; const o = livre(flocos, fi++); o.on = 1; o.x = Math.random() * GW; o.y = GH * (.04 + Math.random() * .85); o.r = (1.6 + Math.random() * 3.6) * k; o.age = 0; o.life = 2.5 + Math.random() * 4; } }
    const cxs = GW / 2, cys = GH * .46;
    if ((chuva > .05 || neve > .05) && sp > .35) { acS += dt * (30 * sp) * Math.max(chuva, neve); while (acS > 1) { acS--; const a = Math.random() * 6.283, r0 = GH * (.05 + Math.random() * .1); const v = (500 + 900 * sp) * k * (.5 + Math.random()); novoRisco(cxs + Math.cos(a) * r0, cys + Math.sin(a) * r0, a, v, (14 + 50 * sp) * k, (.7 + Math.random()) * k, .55 + Math.random() * .4, 215, 232, 255, neve > chuva ? .7 : .38); } }
    if (calor > .05) { const n = Math.floor(calor * 3.5 + Math.random() * calor * 3.5); for (let i = 0; i < n; i++) { const a = Math.random() * 6.283, r0 = GH * (.03 + Math.random() * .15), v = (700 + 1400 * Math.random()) * k, sol = st.sunHeat > st.calor; novoRisco(cxs + Math.cos(a) * r0, cys + Math.sin(a) * r0, a, v, (30 + 90 * Math.random()) * k * calor, (1 + Math.random() * 2.2) * k, .35 + Math.random() * .35, 255, sol ? 235 : 150 + Math.random() * 90, sol ? 170 : 40 + Math.random() * 60, .35 + .55 * calor); } }
    if (warp) { acS += dt * 55; while (acS > 1) { acS--; const a = Math.random() * 6.283, r0 = GH * (.06 + Math.random() * .2), v = (900 + 1700 * Math.random()) * k; novoRisco(cxs + Math.cos(a) * r0, cys + Math.sin(a) * r0, a, v, (60 + 160 * Math.random()) * k, (.7 + Math.random() * 1.3) * k, .45, 150, 215, 255, .5); } }
    // --- movimento
    const subir = U.suave(.2, .7, sp);
    for (const o of gotas) {
      if (!o.on) continue; o.age += dt;
      if (o.age > o.life) { o.on = 0; continue; }
      if (!o.mov && o.r > (5.2 - 3.4 * sp) * k * (.7 + .6 * Math.random()) && Math.random() < dt * 2.5) o.mov = 1;
      if (o.mov) {
        const v = (30 + 700 * sp * sp + 90 * (1 - sp)) * k * (.45 + o.r / (5 * k)), dir = -Math.PI / 2 * subir + Math.PI / 2 * (1 - subir) + ((o.x - GW / 2) / (GW / 2)) * .6 * sp + (Math.sin(t * 1.3 + o.x) * .12) - Temporal.lado * Temporal.raj * .75 * (1 - sp); // parada, a rajada entorta os filetes
        o.vx += (Math.cos(dir) * v - o.vx) * Math.min(1, 6 * dt); o.vy += (Math.sin(dir) * v - o.vy) * Math.min(1, 6 * dt);
        o.x += o.vx * dt; o.y += o.vy * dt; o.r *= 1 - .22 * dt * (.4 + sp);
        if (o.y < -10 * k || o.y > GH + 10 * k || o.x < -10 || o.x > GW + 10 || o.r < .45 * k) o.on = 0;
      } else if (Math.random() < dt * .5 && o.r < 3.6 * k) o.r += .35 * k; // gotas paradas engordam devagar
    }
    for (const o of flocos) { if (!o.on) continue; o.age += dt; if (o.age > o.life) { o.on = 0; if (calor < .1 && Math.random() < .5) novaGota(o.r * .7, o.x, o.y, false); } }
    for (const o of riscos) { if (!o.on) continue; o.age += dt; if (o.age > o.life || o.x < -200 || o.x > GW + 200 || o.y < -200 || o.y > GH + 200) { o.on = 0; continue; } const ac = 1 + 2.2 * dt; o.vx *= ac; o.vy *= ac; o.x += o.vx * dt; o.y += o.vy * dt; }
    // --- desenho
    c.clearRect(0, 0, GW, GH);
    c.save();
    if (gelo > .01) { if (!geloCv) geloCv = criaGelo(); c.globalAlpha = Math.min(1, gelo * 1.1); c.drawImage(geloCv, 0, 0, GW, GH); c.globalAlpha = 1; }
    if (Temporal.embaca > .02) { const e = Temporal.embaca, g = c.createRadialGradient(GW / 2, GH * .42, GH * .34, GW / 2, GH * .46, GH * .95); g.addColorStop(0, 'rgba(190,205,220,0)'); g.addColorStop(1, 'rgba(190,205,220,' + (.17 * e).toFixed(3) + ')'); c.fillStyle = g; c.fillRect(0, 0, GW, GH); } // vidro embaçado nas bordas
    c.lineCap = 'round';
    for (const o of gotas) { // rastros d'água
      if (!o.on || !o.mov) continue; const m = Math.hypot(o.vx, o.vy) || 1, l = Math.min(m * .16, 60 * k), al = .16 * Math.min(1, (o.life - o.age) * 2);
      c.strokeStyle = 'rgba(205,228,255,' + al.toFixed(3) + ')'; c.lineWidth = Math.max(.8, o.r * .85); c.beginPath(); c.moveTo(o.x - o.vx / m * l, o.y - o.vy / m * l); c.lineTo(o.x, o.y); c.stroke();
    }
    for (const o of gotas) { if (!o.on) continue; const al = Math.min(1, (o.life - o.age) * 1.6), r = o.r; c.globalAlpha = al; c.drawImage(gota, o.x - r, o.y - r * (o.mov ? 1.35 : 1), r * 2, r * 2 * (o.mov ? 1.35 : 1)); }
    for (const o of flocos) { if (!o.on) continue; const f = 1 - o.age / o.life; c.globalAlpha = Math.min(1, f * 2.2) * .85; const r = o.r * (.55 + .45 * f); c.drawImage(floco, o.x - r * 1.4, o.y - r * 1.4, r * 2.8, r * 2.8); }
    c.globalAlpha = 1;
    for (const o of riscos) { // riscos de velocidade: chuva, neve, plasma e dobra
      if (!o.on) continue; const m = Math.hypot(o.vx, o.vy) || 1, f = Math.min(1, (o.life - o.age) * 3) * Math.min(1, o.age * 8), ux = o.vx / m, uy = o.vy / m;
      c.lineWidth = o.w; c.strokeStyle = 'rgba(' + o.r + ',' + o.g + ',' + o.b + ',' + (o.a * f * .45).toFixed(3) + ')'; c.beginPath(); c.moveTo(o.x - ux * o.len, o.y - uy * o.len); c.lineTo(o.x, o.y); c.stroke();
      c.lineWidth = o.w * .6; c.strokeStyle = 'rgba(' + Math.min(255, o.r + 40) + ',' + Math.min(255, o.g + 60) + ',' + Math.min(255, o.b + 90) + ',' + (o.a * f).toFixed(3) + ')'; c.beginPath(); c.moveTo(o.x - ux * o.len * .4, o.y - uy * o.len * .4); c.lineTo(o.x, o.y); c.stroke();
    }
    if (glare > .03) { if (!riscosCv) riscosCv = criaRiscos(); c.globalCompositeOperation = 'lighter'; c.globalAlpha = Math.min(.9, glare * .8); c.drawImage(riscosCv, 0, 0, GW, GH); c.globalAlpha = 1; c.globalCompositeOperation = 'source-over'; }
    c.restore();
    // --- luz que vaza para a cabine (sem recorte): calor, Sol, relâmpago, dobra
    c.globalCompositeOperation = 'lighter';
    if (calor > .03) {
      const sol = st.sunHeat > st.calor, fl = .8 + .2 * Math.sin(t * 47) * Math.sin(t * 13 + 1) + (Math.random() - .5) * .12 * calor;
      const cr = sol ? '255,225,140' : '255,105,25', cr2 = sol ? '255,245,200' : '255,60,10';
      let g = c.createRadialGradient(GW / 2, GH * .46, GH * .1, GW / 2, GH * .5, GH * .98);
      g.addColorStop(0, 'rgba(' + cr + ',' + (.06 * calor * fl).toFixed(3) + ')'); g.addColorStop(.5, 'rgba(' + cr + ',' + (.2 * calor * fl).toFixed(3) + ')'); g.addColorStop(1, 'rgba(' + cr2 + ',' + (.75 * calor * fl).toFixed(3) + ')');
      c.fillStyle = g; c.fillRect(0, 0, GW, GH);
      if (calor > .5) { c.fillStyle = 'rgba(255,230,190,' + (.09 * (calor - .5) * 2 * fl).toFixed(3) + ')'; c.fillRect(0, 0, GW, GH); }
    }
    if (st.alNivel > 0) { // reflexo da luz de alerta do painel no vidro (âmbar fixo · vermelho piscando)
      const pk = st.alNivel > 1, k = pk ? (Math.sin(t * 9) > -.2 ? .85 : .25) : .55, cor = pk ? '255,70,50' : '255,176,64';
      const g = c.createLinearGradient(0, GH, 0, GH * .4); g.addColorStop(0, 'rgba(' + cor + ',' + (.3 * k).toFixed(3) + ')'); g.addColorStop(1, 'rgba(' + cor + ',0)');
      c.fillStyle = g; c.fillRect(0, GH * .4, GW, GH * .6);
    }
    if (glare > .02) {
      const gx = (glareX + 1) / 2 * GW, gy = (1 - glareY) / 2 * GH, R = GH * (.35 + .55 * glare);
      let g = c.createRadialGradient(gx, gy, 0, gx, gy, R); g.addColorStop(0, 'rgba(255,250,235,' + (.95 * glare).toFixed(3) + ')'); g.addColorStop(.18, 'rgba(255,236,190,' + (.45 * glare).toFixed(3) + ')'); g.addColorStop(1, 'rgba(255,200,120,0)'); c.fillStyle = g; c.fillRect(0, 0, GW, GH);
      c.fillStyle = 'rgba(255,246,228,' + (.13 * glare * glare).toFixed(3) + ')'; c.fillRect(0, 0, GW, GH);
      const mx = GW / 2, my = GH / 2;
      for (const [f, rad, col] of [[-.35, .05, '120,200,255'], [.35, .035, '255,190,120'], [.7, .08, '150,255,200'], [1.25, .045, '255,150,150']]) {
        const px = gx + (mx - gx) * f * 1.6, py = gy + (my - gy) * f * 1.6, r = GH * rad * (.6 + glare);
        g = c.createRadialGradient(px, py, 0, px, py, r); g.addColorStop(0, 'rgba(' + col + ',' + (.18 * glare).toFixed(3) + ')'); g.addColorStop(.7, 'rgba(' + col + ',' + (.1 * glare).toFixed(3) + ')'); g.addColorStop(1, 'rgba(' + col + ',0)'); c.fillStyle = g; c.fillRect(px - r, py - r, r * 2, r * 2);
      }
    }
    if (st.raio > .02) { c.fillStyle = 'rgba(205,220,255,' + (st.raio * .5).toFixed(3) + ')'; c.fillRect(0, 0, GW, GH); }
    if (warp) { const g = c.createRadialGradient(GW / 2, GH / 2, GH * .3, GW / 2, GH / 2, GH * .9); g.addColorStop(0, 'rgba(90,190,255,0)'); g.addColorStop(1, 'rgba(90,190,255,.25)'); c.fillStyle = g; c.fillRect(0, 0, GW, GH); }
    c.globalCompositeOperation = 'source-over';
  }

  // ---------- HUD ----------
  // Indicador do próximo anel: colchetes sobre o anel quando ele está na janela; seta presa na borda da janela quando está fora.
  function desenharAnel(st, t, c, w, h, un, s, corHud) {
    if (!st.anelOk) return;
    const vb = L.dashTop + L.bulge + .07, vt0 = .62, vcen = (vt0 + vb) / 2, cxw = w / 2, cyw = (1 - vcen) / 2 * h, rxw = w / 2 * .8, ryw = (vt0 - vb) / 2 * (h / 2) * .92;
    let sx = st.anelSx, sy = st.anelSy; if (st.anelAtras) { sx = -sx; sy = -sy; }
    const px = (sx * .5 + .5) * w, py = (-sy * .5 + .5) * h, dx = (px - cxw) / rxw, dy = (py - cyw) / ryw, cr = st.anelCor || '#ffd740';
    const dist = Math.round(st.anelDist) + ' m'; c.strokeStyle = c.fillStyle = cr; c.shadowColor = nivel === 0 ? cr : 'transparent';
    if (!st.anelAtras && dx * dx + dy * dy < 1) { // visível: colchetes que pulsam
      const r = un * (3.4 + .35 * Math.sin(t * 7)), b = r * .45; c.lineWidth = Math.max(2 * s, un * .3);
      for (const [ax, ay] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) { c.beginPath(); c.moveTo(px + ax * r, py + ay * (r - b)); c.lineTo(px + ax * r, py + ay * r); c.lineTo(px + ax * (r - b), py + ay * r); c.stroke(); }
      c.font = fnt(un * 1.9, 800, true); c.textAlign = 'center'; c.fillText(dist, px, py + r + un * 2.3);
    } else { // fora da janela: seta na borda apontando para o anel
      let vx = px - cxw, vy = py - cyw; if (Math.abs(vx) + Math.abs(vy) < 1) vy = 1;
      const nx = vx / rxw, ny = vy / ryw, k = 1 / Math.hypot(nx, ny), ex = cxw + nx * k * rxw * .96, ey = cyw + ny * k * ryw * .96, ang = Math.atan2(vy, vx), m = un * 2.6;
      c.save(); c.translate(ex, ey); c.rotate(ang); c.globalAlpha = .75 + .25 * Math.sin(t * 9);
      c.beginPath(); c.moveTo(m, 0); c.lineTo(-m * .7, m * .9); c.lineTo(-m * .25, 0); c.lineTo(-m * .7, -m * .9); c.closePath(); c.fill(); c.restore(); c.globalAlpha = 1;
      c.font = fnt(un * 1.7, 800, true); c.textAlign = 'center'; c.fillText(dist, ex - Math.cos(ang) * m * 3.2, ey - Math.sin(ang) * m * 3.2);
    }
    c.shadowColor = corHud;
  }

  let velD = 0, altD = 0, hudT = 0, hudOp = '1';
  function desenharHud(st, t) {
    const c = gh, w = cvHud.width, h = cvHud.height, s = hdpr;
    c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, w, h);
    if (st.clean) return;
    // números que ROLAM até o valor (como um mostrador), em vez de trocar seco; o Sol de frente lava o HUD (fica difícil de ler)
    const dH = U.clamp(t - hudT, 0, .1); hudT = t;
    if (typeof st.vel === 'number') { velD += (st.vel - velD) * Math.min(1, 7 * dH); if (Math.abs(st.vel - velD) < .6) velD = st.vel; } else velD = 0;
    altD += (st.alt - altD) * Math.min(1, 7 * dH); if (Math.abs(st.alt - altD) < .6 || Math.abs(st.alt - altD) > 5e4) altD = st.alt;
    hudCalma += ((Contempla.hud ? .06 : 1) - hudCalma) * (Contempla.hud ? .03 : .2);
    const op = ((1 - .55 * U.clamp(glare * 1.3, 0, 1)) * hudCalma * (vidroK > .01 ? vidroK : st.radio && st.radio.mostrar ? 1 : 0)).toFixed(2); hud.visible = +op > 0; // cúpula aberta: sem vidro na frente não há onde projetar if (op !== hudOp) { hudOp = op; uHud.uOp.value = +op; } uHud.uDia.value = st.noEspaco ? 0 : U.clamp(st.dia * 2.2, 0, 1); uHud.uT.value = t % 100;
    // reflexo fraquinho das duas telas no vidro (só à noite e no espaço: de dia o céu claro apaga)
    const rf = .02 * (1 - U.clamp(st.dia * 1.6, 0, 1));
    if (rf > .005) { c.save(); c.globalAlpha = rf; c.fillStyle = '#5fe0ff'; const rw = w * .13, rh = h * .06, ry0 = h * .575;
      for (const lx of [-1, 1]) { const x0 = w / 2 + lx * w * .135 - rw / 2; c.beginPath(); c.rect(x0, ry0, rw, rh); c.fill(); c.globalAlpha = rf * .6; c.fillRect(x0 + rw * .1, ry0 + rh * 1.15, rw * .8, rh * .12); c.globalAlpha = rf; }
      c.restore(); }
    const cx = w / 2, cy = h / 2, un = Math.min(w, h * 1.35) / 76; // "unidade" proporcional ao tamanho da tela
    if (vidroK <= .01) { if (st.radio && st.radio.mostrar) desenharRadio(c, w, h, un, st.radio, t); return; } // só a régua do rádio, enquanto mexe no dial
    const cor = st.calor > .45 ? '#ffb060' : st.dia > .4 && !st.noEspaco ? '#3dffb8' : VERDE;
    if (nivel === 0) { c.shadowColor = st.dia > .4 ? 'rgba(0,22,38,1)' : cor; c.shadowBlur = (st.dia > .4 ? 6 : 6) * s; } else c.shadowBlur = 0; c.strokeStyle = cor; c.fillStyle = cor; c.lineWidth = Math.max(1.6 * s, un * .26); c.lineCap = 'round'; c.textBaseline = 'middle';
    const tanV = TH_;
    // escada de arfagem e horizonte (só perto de um mundo, onde "para cima" existe)
    if (st.perto && !st.hiper) {
      vt.set(1, 0, 0).applyQuaternion(st.cabQ); vt2.set(0, 1, 0).applyQuaternion(st.cabQ);
      const rxs = st.radial.dot(vt), rys = st.radial.dot(vt2), pit = Math.asin(U.clamp(st.nose.dot(st.radial), -1, 1)), ang = Math.atan2(-rxs, rys);
      const yDe = p => -(h / 2) * Math.tan(p - pit) / tanV;
      c.save(); c.translate(cx, cy); c.rotate(-ang);
      c.beginPath(); c.arc(0, 0, h * .36, 0, 7); c.clip();
      const larg = un * 11;
      for (let d = -50; d <= 50; d += 10) {
        const y = yDe(d * Math.PI / 180), al = U.clamp(1 - Math.abs(y) / (h * .34), 0, 1) * .9; if (al < .05 && d) continue;
        c.globalAlpha = Math.max(al, d === 0 ? .55 : 0);
        if (d === 0) { c.beginPath(); c.moveTo(-larg * 2.6, y); c.lineTo(-larg * .55, y); c.moveTo(larg * .55, y); c.lineTo(larg * 2.6, y); c.stroke(); continue; }
        const dn = d < 0; c.setLineDash(dn ? [un * .9, un * .6] : []);
        c.beginPath(); c.moveTo(-larg, y); c.lineTo(-larg * .34, y); c.moveTo(larg * .34, y); c.lineTo(larg, y); c.moveTo(-larg, y); c.lineTo(-larg, y + (dn ? -1 : 1) * un * .8); c.moveTo(larg, y); c.lineTo(larg, y + (dn ? -1 : 1) * un * .8); c.stroke(); c.setLineDash([]);
        c.font = fnt(un * 1.55, 600, true); c.textAlign = 'right'; c.fillText(String(Math.abs(d)), -larg - un * .7, y); c.textAlign = 'left'; c.fillText(String(Math.abs(d)), larg + un * .7, y);
      }
      c.restore(); c.globalAlpha = 1;
    }
    // retículo / vetor de voo (a nave voa para onde o nariz aponta)
    const rcx = cx + U.clamp(-Math.tan(st.lagYaw || 0) / tanV * (h / 2), -h * .25, h * .25), rcy = cy + U.clamp(-Math.tan(st.lagPitch || 0) / tanV * (h / 2), -h * .25, h * .25); // o nariz pode estar um pouco à frente da vista (curva)
    c.beginPath(); c.arc(rcx, rcy, un * 1.5, 0, 7); c.moveTo(rcx - un * 3.4, rcy); c.lineTo(rcx - un * 1.5, rcy); c.moveTo(rcx + un * 1.5, rcy); c.lineTo(rcx + un * 3.4, rcy); c.moveTo(rcx, rcy - un * 1.5); c.lineTo(rcx, rcy - un * 2.8); c.stroke();
    c.beginPath(); c.arc(rcx, rcy, un * .16, 0, 7); c.fill();
    // velocidade (esquerda) e altitude (direita)
    const bx = un * 13, by = un * 2.1;
    for (const [lado, rot, val] of [[-1, st.hiper ? (st.speed < Config.cLuz * .01 ? 'km/s' : st.speed < Config.cLuz ? 'c' : '× luz') : 'km/h', typeof st.vel === 'number' ? Math.round(velD) : st.vel], [1, 'ALT m', Math.round(altD)]]) {
      const x0 = cx + lado * bx; const e = x0 - un * 4.6, d = x0 + un * 4.6, a = cy - by, b = cy + by, q = un * 1.1; c.clearRect(e - un * .5, a - un * 2.1, un * 10.2, by * 2 + un * 2.4); /* o horizonte passa por trás da caixa, sem riscar o número */ c.beginPath(); c.moveTo(e + q, a); c.lineTo(d, a); c.lineTo(d, b - q); c.lineTo(d - q, b); c.lineTo(e, b); c.lineTo(e, a + q); c.closePath(); c.globalAlpha = .07; c.fill(); c.globalAlpha = 1; c.stroke();
      c.font = fnt(un * 2.5, 700, true); c.textAlign = 'center'; c.fillText(String(val), x0, cy + un * .1, un * 8.6);
      c.font = fnt(un * 1.3, 600); c.globalAlpha = .75; c.fillText(rot, x0, cy - by - un * 1.1); c.globalAlpha = 1;
    }
    // faixa superior: modo e avisos
    { const y0 = h * .15; c.textAlign = 'center'; c.font = fnt(un * 2.7, 800, true); if (st.timer < 8) c.fillStyle = Math.sin(t * 12) > -.3 ? VERM : cor; c.fillText(Missoes.fx.relogio ? '⏱ ' + Math.ceil(st.timer) + 's' : '⏱ —', cx, y0); c.fillStyle = cor; c.font = fnt(un * 1.7, 700, true); c.globalAlpha = .9; c.textAlign = 'right'; if (!Missoes.campanha) c.fillText('ANÉIS ' + st.pontos, cx - un * 7, y0); /* na campanha não há placar */ for (let i = 0; i < (Missoes.campanha ? 0 : st.seqN); i++) { c.beginPath(); c.arc(cx + (i - (st.seqN - 1) / 2) * un * 2, y0 + un * 2.7, un * .5, 0, 7); if (i < st.seq) c.fill(); else c.stroke(); } c.textAlign = 'left'; c.fillText(String(st.local || '').toUpperCase(), cx + un * 7, y0); const hr = Espaco.relogio.hora; if (hr) c.fillText(hr, cx + un * 7, y0 + un * 2.7); /* hora do lugar */ c.globalAlpha = 1; }
    let msg = '', aviso = false;
    if (st.calor > .45) { msg = 'REENTRADA · CASCO ' + Math.round(20 + st.calor * 2600) + '°C'; aviso = true; }
    else if (st.sunHeat > .3) { msg = 'CALOR SOLAR'; aviso = true; }
    else if (st.dobRot) { msg = st.dobRot; if (st.dobF < 1) { msg += ' · ' + Math.round(st.dobF * 100) + '%'; c.fillRect(cx - un * 9, h * .15 + un * 6.6, un * 18 * st.dobF, un * .45); c.globalAlpha = .4; c.strokeRect(cx - un * 9, h * .15 + un * 6.6, un * 18, un * .45); c.globalAlpha = 1; } }
    else if (st.autoPilot) msg = st.autoTravel ? 'PILOTO AUTO · ROTA ATÉ O ALVO' : 'PILOTO AUTO · SEGUINDO ANÉIS';
    if (msg) { c.font = fnt(un * 1.9, 700); c.textAlign = 'center'; if (!aviso || Math.sin(t * 9) > -.3) c.fillText(msg, cx, h * .15 + un * 5.4); }
    if (st.perto && st.alt < 140 && st.vs < -10 && !st.pousado) { c.fillStyle = c.strokeStyle = VERM; c.shadowColor = VERM; if (Math.sin(t * 14) > -.2) { c.font = fnt(un * 4.2, 800); c.textAlign = 'center'; c.fillText('PUXE ↑ PUXE ↑', cx, cy + un * 14); } }
    desenharAnel(st, t, c, w, h, un, s, cor);
    if (st.radio) desenharRadio(c, w, h, un, st.radio, t);
    c.shadowBlur = 0;
  }
  // Rádio da cabine: linha discreta com a frequência e a estação; ao mexer no dial aparece a régua com as estações (F, Q/E, Z)
  function desenharRadio(c, w, h, un, r, t) {
    if (!r.on && !r.mostrar) return;
    const cx = w / 2, y0 = (1 - (L.dashTop + L.bulge + .045)) / 2 * h, lock = r.trava > .6; c.save(); c.shadowBlur = 0; c.textAlign = 'center'; c.textBaseline = 'middle';
    c.globalAlpha = r.mostrar ? 1 : .6; c.fillStyle = c.strokeStyle = !r.on ? '#8aa0b8' : lock ? VERDE : AMBAR;
    c.font = fnt(un * 1.55, 700, true);
    const txt = !r.on ? 'RÁDIO DESLIGADO · F' : 'RÁDIO ' + r.txt + (lock ? ' · ' + r.nome.toUpperCase() : ' · SEM SINAL') + (r.auto ? ' · AUTO' : '');
    const tw = Math.min(c.measureText(txt).width, w * .9) + un * 2.4, ph = un * 2.9; c.save(); c.globalAlpha = r.mostrar ? .62 : .42; c.fillStyle = '#030a18'; rr(c, cx - tw / 2, y0 - ph / 2, tw, ph, ph / 2); c.fill(); c.restore();
    c.fillText(txt, cx, y0, w * .9);
    if (r.on && r.mostrar) {
      const bw = Math.min(w * .6, un * 44), bx = cx - bw / 2, by = y0 - un * 2.6, f = v => bx + (v - r.lfMin) / (r.lfMax - r.lfMin) * bw;
      c.lineWidth = Math.max(1, un * .14); c.globalAlpha = .55; c.beginPath(); c.moveTo(bx, by); c.lineTo(bx + bw, by); c.stroke();
      for (const e of r.estacoes) { const x = f(e.lf); c.beginPath(); c.moveTo(x, by - un * .55); c.lineTo(x, by + un * .55); c.stroke(); }
      c.globalAlpha = 1; const x = f(r.lf); c.beginPath(); c.moveTo(x, by + un * .2); c.lineTo(x - un * .55, by + un * 1.3); c.lineTo(x + un * .55, by + un * 1.3); c.closePath(); c.fill();
    }
    c.restore();
  }

  // ---------- telas ----------
  // Todas as telas são desenhadas num espaço fixo de 384x288 (lâmpadas 384x80); no celular a textura é menor e o contexto escala.
  const barra = (c, x, y, w, h, f, cor) => { c.fillStyle = 'rgba(255,255,255,.14)'; c.fillRect(x, y, w, h); c.fillStyle = cor; c.fillRect(x, y, w * U.clamp(f, 0, 1), h); };
  const fundos = {};
  function fundoTela(c, cor, T) { // fundo com grade: pintado uma vez por cor e reaproveitado
    const key = cor + T.w + 'x' + T.h; let f = fundos[key];
    if (!f) { f = fundos[key] = mk2d(T.w, T.h); const g2 = f.getContext('2d'); g2.scale(T.w / 384, T.h / 288);
      const g = g2.createLinearGradient(0, 0, 0, 288); g.addColorStop(0, '#071a2c'); g.addColorStop(1, '#030a14'); g2.fillStyle = g; g2.fillRect(0, 0, 384, 288);
      g2.strokeStyle = 'rgba(68,221,255,.06)'; g2.lineWidth = 1; g2.beginPath(); for (let x = 0; x < 384; x += 24) { g2.moveTo(x, 0); g2.lineTo(x, 288); } for (let y = 0; y < 288; y += 24) { g2.moveTo(0, y); g2.lineTo(384, y); } g2.stroke();
      g2.strokeStyle = cor; g2.globalAlpha = .55; g2.lineWidth = 3; g2.strokeRect(2, 2, 380, 284); }
    c.save(); c.setTransform(1, 0, 0, 1, 0, 0); c.drawImage(f, 0, 0); c.restore();
  }
  const seta = (v, pos, neg) => v > 0 ? pos : neg, SEM = () => {};
  function desenharNav(st, t) { // RADAR: nariz no centro, borda = atrás de você; mostra os próximos anéis e o alvo
    const T = telaNav, c = T.ctx, w = 384, h = 288, cor = st.cor || CIANO;
    c.setTransform(1, 0, 0, 1, 0, 0); fundoTela(c, cor, T); c.setTransform(T.w / w, 0, 0, T.h / h, 0, 0);
    if (Monitor.pagina('esq', c, st, t, SEM)) { efeitosTela(c, w, h, st, t); T.tex.needsUpdate = true; return; } // nave parada: js/monitor.js
    c.textBaseline = 'alphabetic'; c.textAlign = 'left'; c.font = fnt(20, 700); c.fillStyle = '#7fb4d6'; c.fillText('RADAR', 16, 30);
    c.textAlign = 'right'; c.fillStyle = cor; c.fillText(st.modo || 'VOO', w - 16, 30); barra(c, 16, 40, w - 32, 6, st.barra, cor);
    const rx2 = 108, ry2 = 170, R = 84;
    c.fillStyle = 'rgba(10,60,80,.35)'; c.beginPath(); c.arc(rx2, ry2, R, 0, 7); c.fill();
    c.strokeStyle = 'rgba(68,221,255,.45)'; c.lineWidth = 1.5; for (const f of [1, .66, .33]) { c.beginPath(); c.arc(rx2, ry2, R * f, 0, 7); c.stroke(); }
    c.beginPath(); c.moveTo(rx2 - R, ry2); c.lineTo(rx2 + R, ry2); c.moveTo(rx2, ry2 - R); c.lineTo(rx2, ry2 + R); c.stroke();
    c.fillStyle = '#eaf9ff'; c.beginPath(); c.moveTo(rx2, ry2 - 7); c.lineTo(rx2 + 5, ry2 + 5); c.lineTo(rx2 - 5, ry2 + 5); c.closePath(); c.fill(); // você (nariz)
    c.font = fnt(10, 700); c.fillStyle = 'rgba(160,210,235,.6)'; c.textAlign = 'center'; c.fillText('FRENTE', rx2, ry2 - R - 4); c.fillText('ATRÁS', rx2, ry2 + R + 12);
    const pos = (o) => { const ang = Math.acos(U.clamp(o.f, -1, 1)), m = Math.hypot(o.x, o.y) || 1, r = ang / Math.PI * R; return [rx2 + o.x / m * r, ry2 - o.y / m * r]; };
    if (st.semSinal) { // mundo não mapeado: só chiado no radar
      c.save(); c.beginPath(); c.arc(rx2, ry2, R - 1, 0, 7); c.clip(); for (let i = 0; i < 90; i++) { c.fillStyle = 'rgba(170,130,255,' + (.08 + Math.random() * .4).toFixed(2) + ')'; c.fillRect(rx2 - R + Math.random() * 2 * R, ry2 - R + Math.random() * 2 * R, 3 + Math.random() * 22, 2); } c.restore();
      c.font = fnt(15, 800); c.fillStyle = '#d9c8ff'; c.fillText('SEM SINAL', rx2, ry2 + 30); c.font = fnt(20, 800, true); if (st.mapaPct >= 0) c.fillText(st.mapaPct + '%', rx2, ry2 - 22); }
    else for (let i = radar.n - 1; i >= 0; i--) { // do último para o primeiro: o próximo anel fica por cima
      const o = radar.r[i], p = pos(o), cr = o.cor, prim = i === 0, rad = prim ? 8 : 5;
      c.strokeStyle = c.fillStyle = cr; c.lineWidth = prim ? 3 : 2;
      if (prim) { c.globalAlpha = .35 + .25 * Math.sin(t * 8); c.beginPath(); c.arc(p[0], p[1], rad + 6, 0, 7); c.stroke(); c.globalAlpha = 1; }
      c.globalAlpha = prim ? 1 : .65; c.beginPath(); c.arc(p[0], p[1], rad, 0, 7); if (o.f > 0) c.fill(); else c.stroke(); c.globalAlpha = 1;
      if (prim) { c.font = fnt(13, 800); c.textAlign = 'center'; c.fillStyle = '#04101c'; if (o.f > 0) c.fillText('1', p[0], p[1] + 4.5); }
    }
    if (radar.ta && !st.semSinal) { const p = pos({ x: radar.tx, y: radar.ty, f: radar.tf }); c.strokeStyle = c.fillStyle = AMBAR; c.lineWidth = 2.5; c.beginPath(); c.moveTo(p[0], p[1] - 8); c.lineTo(p[0] + 7, p[1]); c.lineTo(p[0], p[1] + 8); c.lineTo(p[0] - 7, p[1]); c.closePath(); if (radar.tf > 0) c.fill(); else c.stroke(); }
    c.textAlign = 'left'; const x0 = 214;
    if (radar.n) {
      const o = radar.r[0], gx = Math.atan2(o.x, o.f) * 180 / Math.PI, gy = Math.asin(U.clamp(o.y, -1, 1)) * 180 / Math.PI, alinhado = Math.abs(gx) < 5 && Math.abs(gy) < 5 && o.f > 0;
      c.font = fnt(12, 700); c.fillStyle = '#7fb4d6'; c.fillText('PRÓXIMO ANEL', x0, 76);
      c.font = fnt(34, 800, true); c.fillStyle = o.cor; c.fillText(Math.round(o.d) + ' m', x0, 112, w - x0 - 10);
      c.font = fnt(14, 700); c.fillStyle = '#9fc0d8'; c.fillText(String(st.anelNome || '').toUpperCase(), x0, 134, w - x0 - 10);
      c.font = fnt(22, 800, true);
      if (alinhado) { c.fillStyle = '#51ff9a'; c.fillText('● ALINHADO', x0, 170); }
      else { c.fillStyle = '#eaf9ff'; c.fillText(o.f < 0 && Math.abs(gx) > 100 ? '↺ VIRE' : (seta(gx, '► ', '◄ ') + Math.abs(Math.round(gx)) + '°'), x0, 164); c.fillText(seta(gy, '▲ ', '▼ ') + Math.abs(Math.round(gy)) + '°', x0, 192); }
    } else { c.font = fnt(16, 700); c.fillStyle = '#47607d'; c.fillText('SEM ANÉIS', x0, 112); c.font = fnt(12, 600); c.fillText(st.noChao ? 'só depois de decolar' : 'espaço aberto', x0, 134); }
    c.font = fnt(12, 700); c.fillStyle = '#7fb4d6'; c.fillText('ALVO', x0, 226); c.font = fnt(20, 800); c.fillStyle = st.alvoCinza ? '#8b9099' : AMBAR; c.fillText(st.alvoNome || '—', x0, 250, w - x0 - 10);
    c.font = fnt(15, 700, true); c.fillStyle = '#9fc0d8'; c.fillText(st.alvoNome && st.alvoDist >= 0 ? st.alvoDist.toFixed(1) + ' k  ·  ' + String(st.local || '').toUpperCase() : '', x0, 274, w - x0 - 6);
    efeitosTela(c, w, h, st, t); T.tex.needsUpdate = true;
  }
  function desenharVoo(st, t) {
    const T = telaVoo, c = T.ctx, w = 384, h = 288, cor = st.hiper ? AMBAR : st.calor > .45 ? VERM : CIANO;
    c.setTransform(1, 0, 0, 1, 0, 0); fundoTela(c, cor, T); c.setTransform(T.w / w, 0, 0, T.h / h, 0, 0);
    if (Monitor.pagina('dir', c, st, t, SEM)) { efeitosTela(c, w, h, st, t); T.tex.needsUpdate = true; return; }
    c.textBaseline = 'alphabetic'; c.textAlign = 'left'; c.font = fnt(20, 700); c.fillStyle = '#7fb4d6'; c.fillText('VOO', 16, 30); c.font = fnt(17, 700, true); c.fillStyle = '#eaf9ff'; c.textAlign = 'center'; c.fillText(Espaco.relogio.hora + '  ' + Espaco.relogio.dia, 170, 30); c.font = fnt(20, 700);
    c.textAlign = 'right'; c.fillStyle = st.autoPilot ? '#51ff9a' : '#47607d'; c.fillText(st.autoPilot ? 'PILOTO AUTO' : 'MANUAL', w - 16, 30);
    const gx2 = 104, gy2 = 170, R = 76, a0 = Math.PI * .75, a1 = Math.PI * 2.25, f = U.clamp(st.hiper ? st.speed / Config.warpVel : st.speed / Config.velMaxEspaco, 0, 1);
    c.lineWidth = 9; c.strokeStyle = 'rgba(255,255,255,.12)'; c.beginPath(); c.arc(gx2, gy2, R, a0, a1); c.stroke();
    c.strokeStyle = cor; c.beginPath(); c.arc(gx2, gy2, R, a0, a0 + (a1 - a0) * f); c.stroke();
    c.lineWidth = 2; c.strokeStyle = 'rgba(200,230,255,.6)'; c.beginPath(); for (let i = 0; i <= 10; i++) { const a = a0 + (a1 - a0) * i / 10, r2 = R - (i % 5 ? 20 : 26); c.moveTo(gx2 + Math.cos(a) * (R - 14), gy2 + Math.sin(a) * (R - 14)); c.lineTo(gx2 + Math.cos(a) * r2, gy2 + Math.sin(a) * r2); } c.stroke();
    const an = a0 + (a1 - a0) * f; c.strokeStyle = '#eaf9ff'; c.lineWidth = 3; c.beginPath(); c.moveTo(gx2, gy2); c.lineTo(gx2 + Math.cos(an) * (R - 16), gy2 + Math.sin(an) * (R - 16)); c.stroke(); c.fillStyle = '#eaf9ff'; c.beginPath(); c.arc(gx2, gy2, 5, 0, 7); c.fill();
    c.textAlign = 'center'; c.font = fnt(34, 700, true); c.fillText(String(st.vel), gx2, gy2 + 46, 120); c.font = fnt(14, 600); c.fillStyle = '#7fb4d6'; c.fillText(st.hiper ? (st.speed < Config.cLuz * .01 ? 'km/s · bolha' : st.speed < Config.cLuz ? 'c · bolha' : '× luz · dobra') : 'km/h', gx2, gy2 + 64);
    c.textAlign = 'left'; const x0 = 206;
    c.font = fnt(13, 600); c.fillStyle = '#7fb4d6'; c.fillText('ALTITUDE', x0, 78); c.font = fnt(28, 700, true); c.fillStyle = '#eaf9ff'; c.fillText(Math.round(st.alt) + ' m', x0, 108, w - x0 - 12);
    const vs = Math.round(st.vs); c.font = fnt(13, 600); c.fillStyle = '#7fb4d6'; c.fillText('RAZÃO', x0, 138); c.font = fnt(20, 700, true); c.fillStyle = vs < -25 && st.perto ? VERM : '#eaf9ff'; c.fillText((vs > 1 ? '▲ ' : vs < -1 ? '▼ ' : '– ') + Math.abs(vs) + ' m/s', x0, 162, w - x0 - 12);
    const temp = Math.round(20 + st.calor * 2600), q = st.calor, cc = q > .6 ? VERM : q > .25 ? AMBAR : '#51ff9a';
    c.font = fnt(13, 600); c.fillStyle = '#7fb4d6'; c.fillText('CASCO', x0, 192); c.font = fnt(20, 700, true); c.fillStyle = cc; c.fillText(temp + ' °C', x0, 216, w - x0 - 12);
    barra(c, x0, 224, w - x0 - 16, 8, q, cc);
    c.font = fnt(13, 600); c.fillStyle = '#7fb4d6'; c.fillText('FORÇA G', x0, 258); c.font = fnt(20, 700, true); c.fillStyle = '#eaf9ff'; c.fillText(st.g.toFixed(1) + ' g', x0, 280);
    efeitosTela(c, w, h, st, t); T.tex.needsUpdate = true;
  }
  function efeitosTela(c, w, h, st, t) { // interferência quando o calor sobe
    if (Temporal.choque > .05) { const k = Temporal.choque; for (let i = 0; i < 5; i++) { c.fillStyle = 'rgba(190,215,255,' + (.14 * k * Math.random()).toFixed(3) + ')'; c.fillRect(0, Math.random() * h, w, 2 + Math.random() * 14 * k); } c.fillStyle = 'rgba(0,0,0,' + (.45 * k * Math.random()).toFixed(3) + ')'; c.fillRect(0, 0, w, h); } // trovão perto: a imagem falha um instante
    const q = Math.max(st.calor, st.sunHeat * .6); if (q < .35) return;
    for (let i = 0; i < Math.floor(q * 6); i++) { const y = Math.random() * h; c.fillStyle = 'rgba(' + (Math.random() < .5 ? '255,120,60' : '200,230,255') + ',' + (.08 + Math.random() * .12) + ')'; c.fillRect(0, y, w, 1 + Math.random() * 5); }
    if (Math.random() < q * .12) { c.fillStyle = 'rgba(0,0,0,.5)'; c.fillRect(0, 0, w, h); }
    c.fillStyle = 'rgba(255,90,40,' + (.08 * q * (.5 + .5 * Math.sin(t * 20))) + ')'; c.fillRect(0, 0, w, h);
  }
  function lampada(c, x, y, w, h, txt, cor, on, flash, t) {
    const lig = on && (!flash || Math.sin(t * 10) > -.2);
    rr(c, x, y, w, h, 7); c.fillStyle = lig ? cor : '#070b17'; c.globalAlpha = lig ? .92 : 1; c.fill(); c.globalAlpha = 1; c.lineWidth = 2; c.strokeStyle = lig ? '#ffffff88' : '#26365e'; c.stroke();
    if (lig && nivel === 0) { c.shadowColor = cor; c.shadowBlur = 14; c.fillStyle = cor; rr(c, x + 3, y + 3, w - 6, h - 6, 5); c.fill(); c.shadowBlur = 0; }
    c.font = fnt(h * .46, 800); c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = lig ? '#06101c' : '#2c3f68'; c.fillText(txt, x + w / 2, y + h / 2 + 1, w - 6);
  }
  let lampSig = '';
  function desenharLampadas(st, t) {
    const solo = st.perto && st.alt < 140 && st.vs < -10 && !st.pousado;
    const warn = st.calor > .5 || solo || st.sunHeat > .5 || st.timer < 6;
    const nvA = warn ? 2 : (st.alNivel || 0), E = [nvA ? ['ALERTA', nvA > 1 ? VERM : AMBAR, true, nvA > 1] : ['NORMAL', '#51ff9a', true, false], ['CALOR', '#ff8a30', st.calor > .22 || st.sunHeat > .2, st.calor > .6], ['SOLO', '#ffd740', solo, true], ['GELO', '#8fe9ff', gelo > .25 || st.neve > .25, false], ['RAD', VERM, (st.alRad || 0) > .12, (st.alRad || 0) > .5]];
    const Dr = [['PILOTO', '#51ff9a', st.autoPilot, false], ['PROP', '#5aa8ff', st.boost && !st.hiper, false], ['DOBRA', '#ffb040', st.hiper || st.carga > 0, !st.hiper], ['CHUVA', '#8fe9ff', st.chuva > .1, false], ['TURB', '#ffd740', (st.alTurb || 0) > .3, (st.alTurb || 0) > .7]];
    // só redesenha quando alguma lâmpada muda (ou pisca): evita subir textura à toa
    const fase = Math.floor(t * 10) % 2; let sig = '', pisca2 = false;
    sig += nvA + (E[0][1] === VERM ? 'v' : 'a'); for (const it of E.concat(Dr)) { sig += it[2] ? 1 : 0; if (it[2] && it[3]) pisca2 = true; } if (pisca2) sig += fase;
    if (sig === lampSig) return; lampSig = sig;
    for (const [T, items] of [[lampE, E], [lampD, Dr]]) {
      const c = T.ctx, w = 384, h = 80; c.setTransform(T.w / w, 0, 0, T.h / h, 0, 0); c.clearRect(0, 0, w, h); const cw = w / items.length;
      items.forEach((it, i) => lampada(c, i * cw + 4, 6, cw - 8, h - 12, it[0], it[1], it[2], it[3], t)); T.tex.needsUpdate = true;
    }
  }

  function desenharSis(st, t) { // tela de baixo: pontos, relógio e rádio
    const T = telaSis, c = T.ctx, w = 384, h = 144; c.setTransform(1, 0, 0, 1, 0, 0); fundoTela(c, CIANO, T); c.setTransform(T.w / w, 0, 0, T.h / h, 0, 0); c.textBaseline = 'alphabetic';
    const b = st.timer < 8 ? VERM : '#eaf9ff'; const ca = Missoes.campanha; for (const [x, r, v, cor] of [...(ca ? [] : [[70, 'ANÉIS', st.pontos, '#ffd740']]), [ca ? 112 : 192, 'TEMPO', Missoes.fx.relogio ? Math.ceil(st.timer) + 's' : '—', b], [ca ? 272 : 314, 'GELO', Math.round(gelo * 100) + '%', '#8fe9ff']]) { c.textAlign = 'center'; c.font = fnt(14, 700); c.fillStyle = '#7fb4d6'; c.fillText(r, x, 30); c.font = fnt(34, 800, true); c.fillStyle = cor; c.fillText(String(v), x, 68, 116); }
    const r = st.radio; c.font = fnt(17, 700, true); c.fillStyle = r && r.on ? VERDE : '#5b7596'; c.fillText(r && r.on ? '♪ ' + r.txt + (r.trava > .6 ? ' · ' + r.nome.toUpperCase() : ' · SEM SINAL') : 'RÁDIO DESLIGADO · F', w / 2, 116, w - 30); T.tex.needsUpdate = true;
  }

  // ---------- quadro a quadro ----------
  const ldir = (alvo, pos, qN, o) => { vt.copy(alvo).sub(pos); const d = vt.length(); if (d < 1e-3) return false; vt.multiplyScalar(1 / d).applyQuaternion(qN); o.x = vt.x; o.y = vt.y; o.f = -vt.z; o.d = d; return true; };
  const tmpO = { x: 0, y: 0, f: 1 }, PESC = V3(0, -.11, .1); // o pescoço fica abaixo e atrás dos olhos: ao virar a cabeça, os olhos andam e a cabine ganha paralaxe
  // TREMOR: cabine e nave são uma peça só e nunca balançam entre si. Quem balança é a CABEÇA do piloto, um peso preso por mola (pescoço) que responde
  // às acelerações da nave: rajadas lentas, solavancos, arrancada e curva. As duas câmeras (mundo e cabine) usam este mesmo desvio.
  const cab = V3(), cabV = V3(), cabR = { x: 0, y: 0, z: 0 }, ult = { tb: 0, q: 0, boost: false, hiper: false, vel: 0 }; let velA = 0, arr = 0, tC = 0, zumb = 0;
  const olho = (q, out) => out.copy(PESC).negate().applyQuaternion(q).add(PESC).add(cab);
  function cabeca(dt) {
    const d = Math.min(dt, .05); if (d <= 0) return cabR; tC += d; const W = 13, Z = .42, tb = ult.tb, s = Math.sin;
    const dv = ult.hiper ? 0 : U.clamp((ult.vel - velA) / d, -70, 70); velA = ult.vel; arr += (dv - arr) * Math.min(1, 5 * d);
    const gy = (s(tC * 5.3) + .8 * s(tC * 9.7 + 1.3) + .45 * s(tC * 15.1 + 4)) * tb * 1.5, gx = (s(tC * 4.1 + 2) + .7 * s(tC * 8.3 + .4) + .35 * s(tC * 13.7 + 3)) * tb * .9; // rajadas: grandes e lentas, pequenas e rápidas
    cabV.x += (gx - (cab.x + sx) * W * W - 2 * Z * W * cabV.x) * d; cabV.y += (gy - (cab.y + sy) * W * W - 2 * Z * W * cabV.y) * d; cabV.z += (arr * .05 - cab.z * W * W - 2 * Z * W * cabV.z) * d;
    cab.addScaledVector(cabV, d); const l = cab.length(); if (l > .055) { cab.multiplyScalar(.055 / l); cabV.multiplyScalar(.6); } // o cinto segura
    zumb += (Math.min(.0016, ult.q * ult.q * .0016 + (ult.boost ? .00025 : 0) + (ult.hiper ? .0004 : 0)) - zumb) * Math.min(1, 4 * d); // vibração fina do motor e da reentrada: só um formigamento
    cabR.x = -(cab.y + sy) * .35 + s(tC * 33) * zumb; cabR.y = s(tC * 27 + 1) * zumb * .5; cabR.z = -(cab.x + sx) * .5; return cabR;
  }
  // st.cabQ: orientação da cabine no mundo · st.cabecaQ: cabeça em relação à cabine · st.fov: campo de visão do jogo
  function atualizar(dt, t, st) {
    if (!ativo) return;
    tempo += dt; boot = Math.min(1, boot + dt * 1.6);
    const aS = Math.min(1, 6 * dt); // inércia do corpo, tremor de reentrada e batidas
    sx += (-U.clamp(st.ctlYaw, -2, 2) * .006 - U.clamp(st.lagYaw || 0, -.3, .3) * .1 - sx) * aS; sy += (U.clamp(st.ctlPitch, -2, 2) * .005 + U.clamp(st.lagPitch || 0, -.3, .3) * .08 - sy) * aS;
    abrirCupula(Contempla.anguloCupula(Contempla.jeito.cupula)); vidroK = Math.max(0, 1 - Contempla.jeito.cupula * 2.5); vidro.visible = vidroK > 0; // vidro erguido sai da frente dos olhos: sem reflexo nem gotas
    const q = Math.max(st.calor, st.sunHeat * .5), tb = st.turb || 0; ult.tb = tb; ult.q = q; ult.boost = !!st.boost; ult.hiper = !!st.hiper; ult.vel = st.speed || 0;
    kick2 *= Math.exp(-4.5 * dt);
    cam.quaternion.copy(st.cabecaQ); olho(st.cabecaQ, cam.position);
    if (Math.abs(cam.fov - st.fov) > .01) { cam.fov = st.fov; cam.updateProjectionMatrix(); }
    hud.position.copy(cam.position).sub(raiz.position); hud.position.z -= DH; for (let i = 0; i < hudFundo.length; i++) { const k = i + 1, q = cam.quaternion; hudFundo[i].position.set(q.y * .03 * k, -.0011 * k - q.x * .03 * k, -.0045 * k); } // HUD "no infinito": segue o olho, não a cabeça
    mostrarManche(st.man, dt);
    // comandos animados
    stickX += (U.clamp(st.ctlYaw / 1.2, -1, 1) - stickX) * Math.min(1, 9 * dt); stickY += (U.clamp(st.ctlPitch / 1.0, -1, 1) - stickY) * Math.min(1, 9 * dt);
    const jf = tb * .012 + kick2 * .03, jx = Math.sin(tempo * 9.1) * jf + Math.sin(tempo * 14.3 + 1) * jf * .5, jy = Math.sin(tempo * 7.7 + 2) * jf + Math.sin(tempo * 12.9) * jf * .5; // a mão do piloto corrige as rajadas
    pivMan.rotation.z = stickX * .32 + jx; pivMan.rotation.x = stickY * .34 + jy;
    const thrA = st.hiper ? 1 : st.boost ? .8 : .22 + .3 * U.clamp(st.speed / 360, 0, 1); thr += (thrA - thr) * Math.min(1, 5 * dt);
    pivMan2.rotation.x = .55 - thr * 1.15;
    for (let i = 0; i < 4; i++) { const P = ponteiros[i], v = [thr, 1 - U.clamp(st.carga > 0 ? st.carga : st.hiper ? .7 : .15, 0, 1) * .6, U.clamp(1 - st.alt / 3000, .04, 1), st.hiper ? 1 : U.clamp(st.carga, 0, 1)][i]; P.v += (v - P.v) * Math.min(1, 4 * dt); P.pv.rotation.z = Math.PI * (.75 - 1.5 * P.v) + Math.sin(tempo * 43 + i) * (.006 + tb * .05); }
    { const r = st.radio, a = r && r.lfMax > r.lfMin ? (r.lf - r.lfMin) / (r.lfMax - r.lfMin) : 0; giros[0].rotation.z = 2.4 - a * 4.8; giros[1].rotation.z += ((r && r.on ? -.9 : 2.4) - giros[1].rotation.z) * Math.min(1, 6 * dt); }
    { // pingente: pêndulo amortecido, excitado pelo movimento lateral da cabine, solavancos e turbulência
      const vx = (sx - psx) / Math.max(dt, 1e-3), ax = U.clamp((vx - pvx) / Math.max(dt, 1e-3), -60, 60); psx = sx; pvx = vx;
      const gk = Miudezas.est.vac ? 1.2 : 26 + (st.perto ? 30 : 0); // sem peso, o pingente fica solto
      chW += (-gk * chTh - 1.5 * chW - ax * 2.2 - U.clamp(st.ctlYaw, -2, 2) * 3 + Math.sin(tempo * 7.3) * tb * 9 + (Math.random() - .5) * kick2 * 60) * dt; chTh = U.clamp(chTh + chW * dt, -.9, .9);
      chTwW += (-9 * chTw - .7 * chTwW + Math.sin(tempo * 5.1 + 2) * tb * 14 + (Math.random() - .5) * kick2 * 90) * dt; chTw = U.clamp(chTw + chTwW * dt, -1.4, 1.4);
      pivCh.rotation.z = chTh; pivCh.rotation.y = chTw;
    }
    // Sol: direção vista da cabine, oclusão por planetas, brilho no vidro quando a cabeça aponta para ele
    vt2.copy(Espaco.solPos).sub(st.camPos); const dSol = vt2.length(); vt2.multiplyScalar(1 / dSol);
    let oculto = false;
    for (const b of st.corpos) { vt.copy(b.mesh.position).sub(st.camPos); const tca = vt.dot(vt2); if (tca > 0 && vt.lengthSq() - tca * tca < b.R * b.R * .98) { oculto = true; break; } }
    qInv.copy(st.cabQ).conjugate(); sunL.copy(vt2).applyQuaternion(qInv);
    const az = Math.atan2(sunL.x, -sunL.z), el = Math.asin(U.clamp(sunL.y, -1, 1)), cosA = vt3.set(0, 0, -1).applyQuaternion(cam.quaternion).dot(sunL); miudos(dt, st, oculto ? 0 : U.clamp(el * 2, 0, 1) * (dSol > 0 ? 1 : 0));
    let alvoG = 0;
    if (!oculto && Math.abs(az) < 1.396) { alvoG = U.suave(.34, .985, cosA) * U.clamp(1.25 - dSol / (8.4e6 * Config.KD), .4, 1) * (st.dia > 0 || st.noEspaco ? 1 : .6); glareX = az / 1.396; glareY = el / .8727 + .08; } alvoG *= Espaco.luz.k;
    const kPt = st.portal || 0; alvoG *= 1 - kPt;
    glare += (alvoG - glare) * Math.min(1, 6 * dt);
    const dd = U.clamp(st.dia, 0, 1), poente = Math.max(0, 1 - Math.abs(dd - .3) / .22), ceu = st.noEspaco ? 0 : dd;
    luzSol.target.position.set(0, -.2, -.1); luzSol.position.copy(sunL).multiplyScalar(4).add(luzSol.target.position); luzSol.intensity = oculto ? .02 : (st.noEspaco ? 1.35 : .1 + 1.25 * dd) * (1 - .7 * U.clamp(st.chuva, 0, 1)); luzSol.intensity = luzSol.intensity * (.03 + .97 * Espaco.luz.k) + Math.min(2.2, Espaco.luz.cla * 1.4);
    luzSol.color.setHex(0xfff0dc).lerp(cAmbPoente, st.noEspaco ? 0 : poente * .6);
    vt3.set(0, 1, 0); if (st.perto) vt3.copy(st.radial).applyQuaternion(qInv); luzCeu.position.copy(vt3); // o céu ilumina por cima; o chão devolve um pouco por baixo
    luzCeu.color.copy(cAmbNoite).lerp(cAmbDia, U.suave(.05, .7, ceu)).lerp(cAmbPoente, st.noEspaco ? 0 : poente * .5);
    luzCeu.intensity = (.22 + .62 * ceu + st.raio * 1.6) * boot;
    if (kPt > 0) { // atravessando um portal: o Sol de fora se apaga e quem ilumina a cabine é o túnel, pela frente e pulsando com os aros de luz
      if (kPt < .5) luzSol.intensity *= 1 - 2 * kPt; else { luzSol.position.set(Math.sin(t * 1.9) * .8, 1.6, -3.4).add(luzSol.target.position); luzSol.color.copy(st.portalCor); luzSol.intensity = (2 * kPt - 1) * (.95 + .3 * Math.sin(t * 11)); }
      luzCeu.color.lerp(st.portalCor, kPt * .8); luzCeu.intensity += (.6 * boot - luzCeu.intensity) * kPt; }
    if (st.alNivel > 0) luzCeu.color.lerp(st.alNivel > 1 ? cAmbAlV : cAmbAlA, (st.alNivel > 1 ? (Math.sin(t * 9) > -.2 ? .5 : .1) : .25));
    luzTela.intensity = (.55 - .35 * ceu) * boot; luzTela.color.set(st.hiper ? AMBAR : '#4fd0ff'); luzFogo.intensity = q * (2.2 + 1.1 * Math.sin(t * 31)); luzFogo.color.setHex(st.sunHeat > st.calor ? 0xffe0a0 : 0xff6a20);
    mats.luz.color.setScalar((.75 + .45 * (1 - ceu)) * boot); vU.uR.value = (.25 + .75 * Math.max(ceu, glare)) * vidroK;
    for (const T of telas) T.mat.color.setScalar(boot * boot * (.86 + .14 * (1 - ceu))); // telas um pouco mais vivas à noite
    for (const P of ponteiros) P.f.material.color.setScalar(boot * .85);
    // holograma: gira o mundo para a nave ficar sempre em cima, com o nariz no rumo certo
    holo.visible = (!leve || nivel < 2) && vidroK > .01; holo.scale.setScalar(.6 + .4 * vidroK); // o globo desliga com a cúpula aberta e volta quando ela fecha
    if (holo.visible) {
      hU.uT.value = t % 1000; hU.uC.value.set(st.hiper ? AMBAR : CIANO); if (!st.hiper && st.mundoCor) hU.uC.value.lerp(cT.set(st.mundoCor), .55); hU.uA.value = vidroK * boot * (.85 + .15 * Math.sin(t * 13) * Math.sin(t * 3.1)) * (1 + .5 * (1 - ceu));
      if (st.mundoQ) { giraG.quaternion.copy(qInv).multiply(st.mundoQ); } vt3.copy(st.radial).applyQuaternion(qInv); const k = .056 * (1 + U.clamp(Math.log10(1 + st.alt / 300) * .16, .06, .5)); naveH.position.copy(vt3).multiplyScalar(k); aroH.rotation.z = t * .3;
    }
    // radar (alvo e próximos anéis no referencial da nave) e posição do próximo anel no HUD
    qInvN.copy(st.q).conjugate(); radar.ta = !!(st.alvoPos && ldir(st.alvoPos, st.pos, qInvN, tmpO)); if (radar.ta) { radar.tx = tmpO.x; radar.ty = tmpO.y; radar.tf = tmpO.f; }
    radar.n = 0; const an = st.aneis || []; for (let i = 0; i < an.length && radar.n < 4; i++) { if (!ldir(an[i].p, st.pos, qInvN, tmpO)) continue; const o = radar.r[radar.n++]; o.x = tmpO.x; o.y = tmpO.y; o.f = tmpO.f; o.d = tmpO.d; o.cor = i ? st.anelCSS[an[i].ci] || '#44ddff' : Aneis.ALVO; }
    if (st.anelOk && an[0]) { vt.copy(an[0].p).sub(st.camPos).applyQuaternion(qInv); const z = Math.max(.001, Math.abs(vt.z)), s = vt.z > 0 ? -1 : 1; st.anelAtras = vt.z > 0; st.anelSx = s * vt.x / z / (TH_ * HA); st.anelSy = s * vt.y / z / TH_; }
    // desempenho: se a cabine deixar o jogo lento, vai ficando mais leve
    perfDt += (Math.min(dt, .2) - perfDt) * .05; perfT += dt;
    if (perfT > 3) { perfT = 0; if (perfDt > .036 && nivel < 2) { nivel++; luzSol.castShadow = false; lampSig = ''; } }
    const cad = [1, 2, 3][nivel], telaCad = [.08, .14, .3][nivel]; frameN++; accV += dt;
    telaT -= dt; if (telaT <= 0) { telaT = telaCad; desenharNav(st, t); desenharVoo(st, t); desenharSis(st, t); desenharLampadas(st, t); }
    if (frameN % (nivel + 1) === 0) { desenharHud(st, t); texH.needsUpdate = true; }
    if (frameN % cad === 0) { const antes = vidroLimpo; desenharVidro(accV, t, st); accV = 0; vU.uK.value = vidroLimpo ? 0 : vidroK; if (!vidroLimpo || !antes) texV.needsUpdate = true; }
  }
  // manche do toque: desenhado aqui (e não em HTML) para não refazer a página por cima do jogo a cada quadro
  const mancheT = new THREE.Group(), mtAro = new THREE.MeshBasicMaterial({ color: CIANO, transparent: true, opacity: 0, depthTest: false, depthWrite: false, fog: false }), mtBola = mtAro.clone();
  const bolaT = new THREE.Mesh(new THREE.CircleGeometry(.4, 32), mtBola), aroT = new THREE.Mesh(new THREE.RingGeometry(.965, 1, 56), mtAro);
  { const l = [0, 1, 2, 3].map(i => { const g = new THREE.CircleGeometry(.07, 3); g.translate(.84, 0, 0); g.rotateZ(i * Math.PI / 2); return new THREE.Mesh(g, mtAro); }); mancheT.add(aroT, bolaT, ...l); mancheT.traverse(o => { o.renderOrder = 99; o.frustumCulled = false; }); mancheT.visible = false; cam.add(mancheT); cena.add(cam); }
  function mostrarManche(m, dt) {
    mancheT.visible = !!m; if (!m) return;
    const W = innerWidth, H = innerHeight, h = Math.tan(cam.fov * Math.PI / 360) * .5, u = 2 * h / H, X = m.on ? m.px : W * .5 - Math.min(W * .28, H * .62), Y = m.on ? m.py : H * (W < H ? .74 : .6);
    mancheT.position.set((X - W / 2) * u, (H / 2 - Y) * u, -.5); mancheT.scale.setScalar(m.R * u); bolaT.position.set(m.x, -m.y, 0);
    const k = Math.min(1, 10 * dt); mtAro.opacity += ((m.on ? .75 : m.toque ? .1 : .24) - mtAro.opacity) * k; mtBola.opacity += ((m.on ? .5 : m.toque ? .04 : .1) - mtBola.opacity) * k;
  }
  function desenhar() {
    if (!ativo) return;
    ren.autoClear = false; ren.clearDepth(); ren.render(cena, cam); ren.autoClear = true;
  }
  function ligar(on) {
    on = !!on; if (on === ativo) return; ativo = on;
    if (on) { boot = 0; telaT = 0; vidroLimpo = false; lampSig = ''; perfDt = .016; perfT = 0; redimensionar(); } else { gv.clearRect(0, 0, GW, GH); gh.setTransform(1, 0, 0, 1, 0, 0); gh.clearRect(0, 0, cvHud.width, cvHud.height); }
  }
  return { ligar, pintar, olho, atualizar, desenhar, redimensionar, cena, cam, cabeca, _ang: () => angC, tremer: a => { cabV.y -= Math.min(.5, a * a * .3); }, sacudir: a => { kick2 = Math.min(1.5, kick2 + a); cabV.y += (Math.random() < .6 ? 1 : -1) * a * .26; cabV.x += (Math.random() - .5) * a * .22; }, ativo: () => ativo };
})();
