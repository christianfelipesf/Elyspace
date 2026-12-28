'use strict';
/* ============================================================
   MÓDULO: Profundo — o espaço profundo, muito além dos sistemas
   Nebulosas (de emissão e escura), remanescente de supernova com PULSAR (feixes que varrem o espaço), nebulosa planetária
   com anã branca, aglomerado globular, BURACO NEGRO (disco de acreção, anel de fótons, horizonte de eventos, gravidade),
   quasar com jatos, o Anel de Cygnus (megaestrutura) e galáxias distantes no céu.
   Tudo é barato: sprites, pontos e 1 malha por objeto. Objetos além do alcance da câmera são desenhados num "impostor"
   (mesma direção, mais perto, escala reduzida), então se veem de qualquer distância. Cada objeto vira destino da dobra,
   alvo do portal e marcador no radar. API: atualizar, objetos, forca, poco, engolido, tempoK, feixe.
   ============================================================ */
const Profundo = (() => {
  const { scene } = Cena;
  const V = () => new THREE.Vector3();
  const LD = 4.8e8, L = Config.camLonge * .8; // além disso, o objeto vira impostor
  const grupo = new THREE.Group(); scene.add(grupo);
  const objs = [], _a = V(), _b = V(), _c = V();
  const rng = s => { let a = s >>> 0; return () => ((a = (Math.imul(a, 1664525) + 1013904223) >>> 0) / 4294967296); };
  const tex = (w, h, fn) => { const c = document.createElement('canvas'); c.width = w; c.height = h; fn(c.getContext('2d'), w, h); return new THREE.CanvasTexture(c); };
  const rgba = (c, a) => 'rgba(' + c[0] + ',' + c[1] + ',' + c[2] + ',' + a + ')';
  const pronto = m => Relat.pronto(m);
  const HDR = Cena.ultra && !Cena.coarse ? 2.1 : 1; // ultra: o gás quente do disco passa do branco comum e ofusca
  const fraco = Cena.cru ? .35 : Cena.lite ? .6 : 1; // desempenho: menos sprites

  // ---------- texturas ----------
  function texNuvem(cor, sem) {
    const r = rng(sem);
    return tex(128, 128, (x, w, h) => {
      let g = x.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2);
      g.addColorStop(0, rgba(cor, .5)); g.addColorStop(.5, rgba(cor, .2)); g.addColorStop(1, rgba(cor, 0)); x.fillStyle = g; x.fillRect(0, 0, w, h);
      for (let i = 0; i < 30; i++) { // grumos: a nuvem não fica lisa
        const px = w / 2 + (r() - .5) * w * .62, py = h / 2 + (r() - .5) * h * .62, rr = 8 + r() * 24;
        g = x.createRadialGradient(px, py, 0, px, py, rr); g.addColorStop(0, rgba(cor, .1 + r() * .16)); g.addColorStop(1, rgba(cor, 0)); x.fillStyle = g; x.fillRect(px - rr, py - rr, rr * 2, rr * 2);
      }
    });
  }
  const texBrilho = (cor) => tex(128, 128, (x, w, h) => { const g = x.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2); g.addColorStop(0, rgba(cor, 1)); g.addColorStop(.12, rgba(cor, .55)); g.addColorStop(.4, rgba(cor, .14)); g.addColorStop(1, rgba(cor, 0)); x.fillStyle = g; x.fillRect(0, 0, w, h); });
  function texGalaxia(cor, sem) {
    const r = rng(sem);
    return tex(256, 256, (x, w, h) => {
      let g = x.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w * .5); g.addColorStop(0, rgba([255, 240, 210], .95)); g.addColorStop(.1, rgba([255, 225, 180], .5)); g.addColorStop(.35, rgba(cor, .12)); g.addColorStop(1, rgba(cor, 0));
      x.fillStyle = g; x.fillRect(0, 0, w, h);
      for (let b = 0; b < 2; b++) for (let i = 0; i < 700; i++) { // dois braços em espiral logarítmica
        const th = i / 700 * 9 + b * Math.PI, rr = 9 * Math.exp(.26 * th) * (.85 + r() * .3) / 2.4, px = w / 2 + Math.cos(th) * rr + (r() - .5) * 7, py = h / 2 + Math.sin(th) * rr + (r() - .5) * 7, s = 1 + r() * 3;
        if (rr > w * .47) continue;
        g = x.createRadialGradient(px, py, 0, px, py, s * 2.4); g.addColorStop(0, rgba(r() < .2 ? [255, 190, 210] : cor, .2 * (1 - rr / (w * .5)))); g.addColorStop(1, rgba(cor, 0)); x.fillStyle = g; x.fillRect(px - s * 3, py - s * 3, s * 6, s * 6);
      }
    });
  }

  // ---------- fábrica de objeto ----------
  function novo(o) { // o: { nome, pos, R, chegada, cor, icone, desc, poco?, g(grupo), upd? }
    o.pos = o.pos.clone(); o.g.frustumCulled = false; grupo.add(o.g); o.d = 1e18; o.sis = { rEst: o.chegada / 3, nome: o.nome, descoberto: false, ativo: true };
    // ponto de luz: de longe o objeto nunca some (tamanho angular mínimo); some ao chegar perto, quando o objeto de verdade já aparece
    o.ponto = sprite(texBrilho([255, 255, 255]), new THREE.Color(o.cor), 1, .9); o.ponto.renderOrder = 4; grupo.add(o.ponto);
    o.ver = VER[o.tipo] ? VER[o.tipo] * (o.Rh || o.R) : o.R * 4; // até onde se vê a forma dele
    const meus = [...(o.mats || []), ...[o.nucleo, o.halo, o.fx, o.fy].filter(Boolean).map(x => x.material)], ja = new Set(); o.soltos = []; // partes sem ajuste próprio por quadro: apagam junto
    o.g.traverse(x => { const m = x.material; if (!m || ja.has(m) || meus.includes(m)) return; ja.add(m); if (m.isShaderMaterial) { if (o.tipo === 'pulsar' && m.uniforms.uC1 && m.uniforms.uA && m !== o.mb && !(o.shell && o.shell.material === m)) o.soltos.push({ u: m.uniforms.uA, b: m.uniforms.uA.value }); } else if (m.transparent) o.soltos.push({ m, b: m.opacity }); });
    objs.push(o); return o;
  }
  const VER = { mega: 14, buraco: 170, quasar: 420, pulsar: 3.2, globular: 5 }; // em raios do objeto
  const polar = (grau, raioM, yM) => new THREE.Vector3(Math.cos(grau * Math.PI / 180) * raioM * 3e6 * Config.KD, yM * 3e6 * Config.KD, Math.sin(grau * Math.PI / 180) * raioM * 3e6 * Config.KD);
  const sprite = (mapa, cor, esc, op, aditivo) => { const s = new THREE.Sprite(pronto(new THREE.SpriteMaterial({ map: mapa, color: cor, transparent: true, depthWrite: false, fog: false, opacity: op, blending: aditivo === false ? THREE.NormalBlending : THREE.AdditiveBlending }))); s.scale.set(esc, esc, 1); return s; };

  // ---------- nebulosas ----------
  function nebulosa(nome, pos, R, c1, c2, escura, desc) {
    const g = new THREE.Group(), r = rng(nome.length * 977 + R % 997), n = Math.max(6, Math.round((escura ? 18 : 26) * fraco));
    const t1 = texNuvem(c1, 11), t2 = texNuvem(c2, 23), mats = [];
    for (let i = 0; i < n; i++) {
      const u = r() * 2 - 1, a = r() * 6.283, s = Math.sqrt(1 - u * u), q = Math.cbrt(r()) * R * .7;
      const sp = sprite(i % 2 ? t1 : t2, escura ? 0x16100c : 0xffffff, R * (.55 + r() * .8), escura ? .5 : .17 + r() * .12, !escura);
      sp.position.set(s * Math.cos(a) * q, u * q * .6, s * Math.sin(a) * q); sp.material.rotation = r() * 6.28; g.add(sp); mats.push(sp.material);
    }
    return novo({ nome, pos, R, chegada: R * .55, cor: escura ? '#9a8a7a' : rgba(c1, 1), icone: '☁', desc, g, mats, tipo: escura ? 'escura' : 'emissao' });
  }
  // casca com filamentos (remanescente de supernova / nebulosa planetária)
  const FS_CASCA = `uniform vec3 uC1,uC2;uniform float uT,uA;varying vec3 vN,vV,vP;
float h3(vec3 p){return fract(sin(dot(p,vec3(127.1,311.7,74.7)))*43758.5453);}
float n3(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(mix(h3(i),h3(i+vec3(1,0,0)),f.x),mix(h3(i+vec3(0,1,0)),h3(i+vec3(1,1,0)),f.x),f.y),mix(mix(h3(i+vec3(0,0,1)),h3(i+vec3(1,0,1)),f.x),mix(h3(i+vec3(0,1,1)),h3(i+vec3(1,1,1)),f.x),f.y),f.z);}
void main(){float rim=1.-abs(dot(normalize(vN),normalize(vV)));float f=n3(normalize(vP)*7.+uT*.03)*.65+n3(normalize(vP)*16.-uT*.02)*.35;
float fil=smoothstep(.5,.85,f);float gap=smoothstep(.35,.7,n3(normalize(vP)*3.+7.)); // filamentos esparsos e rasgados, sem contorno liso de esfera
vec3 c=mix(uC1,uC2,f);float al=fil*fil*gap*(.08+.3*rim)*uA;gl_FragColor=vec4(c*al,1.);}`;
  const VS_CASCA = 'varying vec3 vN,vV,vP;void main(){vN=normalize(normalMatrix*normal);vec4 mv=modelViewMatrix*vec4(position,1.);vV=-mv.xyz;vP=position;gl_Position=projectionMatrix*mv;}';
  function casca(R, c1, c2, esc) {
    const m = new THREE.ShaderMaterial({ vertexShader: VS_CASCA, fragmentShader: FS_CASCA, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, fog: false,
      uniforms: { uC1: { value: new THREE.Color(c1) }, uC2: { value: new THREE.Color(c2) }, uT: { value: 0 }, uA: { value: 1 } } });
    const mesh = new THREE.Mesh(new THREE.SphereGeometry(R, Cena.lite ? 24 : 40, Cena.lite ? 16 : 28), m); if (esc) mesh.scale.set(esc[0], esc[1], esc[2]); return mesh;
  }

  // feixe/jato: afina na origem, abre e some com a distância; mais forte no eixo (por causa da vista de lado)
  const VS_FX = 'varying vec3 vN,vV;varying float vL;void main(){vN=normalize(normalMatrix*normal);vec4 mv=modelViewMatrix*vec4(position,1.);vV=-mv.xyz;vL=uv.y;gl_Position=projectionMatrix*mv;}';
  const FS_FX = 'uniform vec3 uC;uniform float uA,uP;varying vec3 vN,vV;varying float vL;void main(){float e=abs(dot(normalize(vN),normalize(vV)));float a=pow(1.-vL,1.25)*(.15+pow(e,1.6)*.85)*uA;gl_FragColor=vec4(mix(uC,vec3(1.),pow(1.-vL,5.)*.7)*a*(1.+uP),1.);}';
  function feixeMat(cor) { return new THREE.ShaderMaterial({ vertexShader: VS_FX, fragmentShader: FS_FX, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, fog: false, uniforms: { uC: { value: new THREE.Color(cor) }, uA: { value: 1 }, uP: { value: 0 } } }); }
  function feixeGeo(L, r0, r1) { const g = new THREE.CylinderGeometry(r1, r0, L, 20, 1, true); g.translate(0, L / 2, 0); return g; }
  // ---------- pulsar + remanescente ----------
  const feixes = [];
  function pulsar(nome, pos, R, desc) {
    const g = new THREE.Group(), shell = casca(R, 0x4aa8e8, 0xd06a48), nucleo = sprite(texBrilho([200, 230, 255]), 0xffffff, R * .12, 1);
    const halo = sprite(texBrilho([120, 190, 255]), 0xffffff, R * .7, .5), fx = sprite(texBrilho([220, 240, 255]), 0xffffff, R, .8), fy = sprite(texBrilho([220, 240, 255]), 0xffffff, R, .8);
    fx.scale.set(R * 1.1, R * .035, 1); fy.scale.set(R * .035, R * 1.1, 1);
    g.add(shell, halo, fx, fy, nucleo);
    const spin = new THREE.Group(), tilt = new THREE.Group(); spin.add(tilt); tilt.rotation.z = .95; g.add(spin);
    const LB = Math.min(R * .5, 2.7e7 * Config.KD), geo = feixeGeo(LB, LB * .004, LB * .05), mb = feixeMat(0x8fd0ff);
    const b1 = new THREE.Mesh(geo, mb), b2 = new THREE.Mesh(geo, mb); b2.rotation.z = Math.PI; tilt.add(b1, b2);
    const anel = Discos.espiral(R * .05, R * .16, 0xcfeaff, 0x4a9cff);
    anel.rotation.x = Math.PI / 2; tilt.add(anel); // vento do pulsar: disco equatorial, ortogonal aos feixes
    const o = novo({ nome, pos, R, chegada: Math.max(LB * 1.3, R * .25), cor: '#8fd6ff', icone: '✦', desc, g, LB, spin, tilt, nucleo, halo, fx, fy, shell, shellK: .5, mb, tipo: 'pulsar' });
    feixes.push(o); return o;
  }
  // ---------- nebulosa planetária + anã branca ----------
  function planetaria(nome, pos, R, desc) {
    const g = new THREE.Group(), c1 = casca(R, 0x34e0c8, 0xff6fb0, [1, .85, .85]), c2 = casca(R * .62, 0x7fb0ff, 0x4affd8, [.8, 1, .8]);
    g.add(c1, c2, sprite(texBrilho([200, 225, 255]), 0xffffff, R * .12, .95));
    return novo({ nome, pos, R, chegada: R * .9, cor: '#6fe6d4', icone: '◌', desc, g, shell: c1, shell2: c2, tipo: 'planetaria' });
  }
  // ---------- aglomerado globular ----------
  function globular(nome, pos, R, desc) {
    const n = Math.round(2600 * fraco), r = rng(5151), P = new Float32Array(n * 3), C = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) {
      const u = r() * 2 - 1, a = r() * 6.283, s = Math.sqrt(1 - u * u), q = R * Math.pow(r(), 1.7) * .55 + R * .01, t = r(), br = .55 + r() * .45;
      P[i * 3] = s * Math.cos(a) * q; P[i * 3 + 1] = u * q; P[i * 3 + 2] = s * Math.sin(a) * q;
      C[i * 3] = br * (t < .25 ? 1 : .9); C[i * 3 + 1] = br * (t < .25 ? .72 : .86); C[i * 3 + 2] = br * (t < .25 ? .5 : 1);
    }
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(P, 3)); geo.setAttribute('color', new THREE.BufferAttribute(C, 3));
    const pts = new THREE.Points(geo, pronto(new THREE.PointsMaterial({ size: R * .012, sizeAttenuation: true, vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false, opacity: .95 })));
    const g = new THREE.Group(); g.add(pts, sprite(texBrilho([255, 235, 200]), 0xffffff, R * 1.1, .35));
    return novo({ nome, pos, R, chegada: R * .9, cor: '#ffe2b0', icone: '✺', desc, g, tipo: 'globular' });
  }

  // ---------- buraco negro ----------
  function buracoNegro(nome, pos, Rh, desc) {
    const g = new THREE.Group(), esfera = new THREE.Mesh(new THREE.SphereGeometry(Rh, 40, 28), new THREE.MeshBasicMaterial({ color: 0x000000, fog: false, transparent: true, depthWrite: false })); // transparente só para ser pintado DEPOIS do halo: de longe a profundidade não separa os dois e o preto ficava pontilhado
    const disco = Discos.buraco(Rh, Math.PI / 2 - .3); disco.material.uniforms.uGW.value = 6200 * Config.K * 1.5 / Rh; // sombra, disco e luz curvada de uma vez; vão aberto pela órbita de Miller
    const halo = sprite(texBrilho([255, 150, 70]), 0xffffff, Rh * 26, .55);
    g.add(halo, esfera, disco);
    const o = novo({ nome, pos, R: Rh, Rh, chegada: Rh * 22, cor: '#ffb070', icone: '◍', desc, g, disco, halo, tipo: 'buraco' });
    halo.renderOrder = -3; esfera.renderOrder = -2; disco.renderOrder = -1; return o;
  }

  // ---------- quasar ----------
  function quasar(nome, pos, R, desc) {
    const g = new THREE.Group(), nucleo = sprite(texBrilho([235, 245, 255]), 0xffffff, R * 7, 1), host = sprite(texBrilho([150, 175, 255]), 0xffffff, R * 60, .4), mid = sprite(texBrilho([255, 220, 170]), 0xffffff, R * 18, .8);
    g.add(host, mid, nucleo);
    const eixo = new THREE.Group(); eixo.rotation.set(.5, 0, .35); g.add(eixo);
    const disco = Discos.espiral(R * .3, R * 12, 0xdfeaff, 0x5a6cff);
    disco.rotation.x = Math.PI / 2; eixo.add(disco);
    const LJ = R * 170, geo = feixeGeo(LJ, R * .5, R * 14), mj = feixeMat(0x7fa8ff);
    const j1 = new THREE.Mesh(geo, mj), j2 = new THREE.Mesh(geo, mj); j2.rotation.z = Math.PI; eixo.add(j1, j2);
    const l1 = sprite(texBrilho([140, 180, 255]), 0xffffff, R * 45, .45); l1.position.y = LJ * .93; const l2 = sprite(texBrilho([140, 180, 255]), 0xffffff, R * 45, .45); l2.position.y = -LJ * .93; eixo.add(l1, l2);
    return novo({ nome, pos, R, chegada: R * 22, cor: '#cfe2ff', icone: '✹', desc, g, nucleo, mj, disco, tipo: 'quasar' });
  }

  // ---------- megaestrutura: anel em volta de uma estrela ----------
  const VS_MEGA = 'varying vec2 vU;varying vec3 vN;void main(){vU=uv;vN=normalize(normalMatrix*normal);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}';
  const FS_MEGA = `uniform float uT;varying vec2 vU;varying vec3 vN;float h(vec2 p){return fract(sin(dot(p,vec2(41.3,289.1)))*43758.5453);}
void main(){vec2 g=vec2(vU.x*260.,vU.y*7.);vec2 f=fract(g),i=floor(g);float pn=step(.06,f.x)*step(.08,f.y);vec3 m=vec3(.2,.23,.3)*(.7+.5*h(i*.37))*pn+vec3(.05)*(1.-pn);
float jan=step(.72,h(i))*pn*step(.55,f.y)*(.6+.4*sin(uT*.7+h(i)*30.));vec3 c=m+vec3(1.,.86,.55)*jan*.9;float faixa=smoothstep(.45,.5,abs(vU.y-.5));c=mix(c,vec3(.8,.9,1.)*.35,faixa*.7);gl_FragColor=vec4(c,1.);}`;
  function megaestrutura(nome, centro, Rr, desc) {
    const H = Rr * .06, malha = new THREE.Mesh(new THREE.CylinderGeometry(Rr, Rr, H, 160, 1, true), new THREE.ShaderMaterial({ vertexShader: VS_MEGA, fragmentShader: FS_MEGA, side: THREE.DoubleSide, uniforms: { uT: { value: 0 } } }));
    const g = new THREE.Group(); const incl = new THREE.Group(); incl.rotation.set(.45, 0, .3); incl.add(malha); g.add(incl);
    return novo({ nome, pos: centro, R: Rr, chegada: Rr * 2.2, cor: '#ffd9a0', icone: '⌬', desc, g, malha, tipo: 'mega' });
  }

  // ---------- galáxias distantes no céu (impostores em volta da câmera) ----------
  const ceu = new THREE.Group(); scene.add(ceu); const galaxias = [];
  [[.3, .5, 1.2, [150, 180, 255], 4.4e6, .45], [-.7, .15, 2.4, [255, 200, 160], 2.6e6, .5], [.8, -.35, 4.1, [190, 160, 255], 3.2e6, .4], [-.2, -.55, 5.2, [255, 230, 200], 1.9e6, .5], [.1, .85, 3.3, [160, 220, 255], 2.2e6, .45]].forEach(([x, y, rot, cor, esc, aplan], i) => {
    const d = _a.set(x, y, -.6 + (i % 2 ? .8 : 0)).normalize(), s = sprite(texGalaxia(cor, 700 + i * 13), 0xffffff, esc, .8); s.material.rotation = rot; s.scale.set(esc, esc * aplan, 1);
    s.position.copy(d).multiplyScalar(7.6e7); s.renderOrder = -5; ceu.add(s); galaxias.push(s);
  });

  // ---------- o catálogo ----------
  const sCyg = Cosmos.sistemas.find(s => s.nome === 'Cygnus');
  // ---------- mundos em volta do buraco negro (como Miller e Mann, em "Interestelar") ----------
  // São planetas completos (ar, gravidade, chão, pouso), do mesmo molde dos criados pela Semente. Ficam parados no lugar deles da órbita, no plano do disco:
  // na escala real a órbita andava 9 mil u/s, e a nave não ia junto. Quem voa perto está em queda livre com eles: ali o buraco negro não puxa nem aciona o escudo.
  const mundos = [], TH = Math.PI / 2 - .3;
  function mundoBN(bn, nome, rRh, R, seed, grau, desc) {
    const a = grau * Math.PI / 180, c = Math.cos(a) * bn.R * rRh, s = Math.sin(a) * bn.R * rRh, off = new THREE.Vector3(bn.pos.x + c, bn.pos.y + s * Math.cos(TH), bn.pos.z + s * Math.sin(TH));
    const { sys, pl } = Cosmos.nascer({ nome, tipo: nome === 'Mann' ? 'gelo' : 'oceano', tam: R, seed, off, segue: null, solar: false, hospede: null }); sys.bn = bn; pl.especie = desc;
    Cosmos.destinos.push({ nome, sys, pl, pos: pl.mesh.position, chegada: R * 1.5 + 800 }); mundos.push({ nome, R, pos: pl.mesh.position });
  }
  const abrigo = p => { let k = 1; for (const m of mundos) k = Math.min(k, Utils.suave(m.R * 3.5, m.R * 6, p.distanceTo(m.pos))); return k; }; // 0: junto de um mundo · 1: longe de todos
  const nome2 = {}; // por nome
  const reg = o => (nome2[o.nome] = o);
  reg(nebulosa('Berçário Aurora', polar(20, 600, 20), 180e6 * Config.KD, [255, 90, 150], [90, 150, 255], false, 'nebulosa de emissão · berçário de estrelas'));
  reg(nebulosa('Saco de Carvão', polar(325, 700, -15), 135e6 * Config.KD, [60, 44, 34], [80, 60, 48], true, 'nebulosa escura · poeira que esconde as estrelas'));
  reg(pulsar('Pulsar da Garra', polar(60, 800, 10), 90e6 * Config.KD, 'pulsar em remanescente de supernova · feixes varrem o espaço'));
  reg(planetaria('Anel Cinzento', polar(150, 650, -25), 42e6 * Config.KD, 'nebulosa planetária · anã branca no centro'));
  reg(globular('Aglomerado Velho', polar(215, 1100, 60), 54e6 * Config.KD, 'aglomerado globular · milhares de estrelas antigas'));
  reg(buracoNegro('Abismo', polar(100, 1800, 40), 120000 * Config.K, 'buraco negro · horizonte de eventos, disco de acreção'));
  mundoBN(nome2.Abismo, 'Miller', 3.1, 6200 * Config.K, 6203, 20, 'mundo oceânico rente ao horizonte · o tempo passa devagar');
  mundoBN(nome2.Abismo, 'Mann', 11, 5000 * Config.K, 4417, 200, 'mundo de gelo em órbita do buraco negro');
  reg(quasar('Farol Distante', polar(300, 2600, -120), 2100000 * Config.KD, 'quasar · núcleo ativo com jatos'));
  if (sCyg) reg(megaestrutura('Anel de Cygnus', sCyg.pos, 16.5e6 * Config.KD, 'megaestrutura · anel artificial em volta da estrela'));

  // destinos (dobra, T), radar e portal ficam a cargo do jogo: ele lê Profundo.objetos
  const estado = { feixe: false, feixeT: 0, perto: null };

  function colocar(o, cam) { // impostor para o que está além do alcance da câmera
    _a.copy(o.pos).sub(cam); const d = _a.length(); o.d = d;
    const e = Math.min(1, (o.Rh ? L * .1 : LD) / (d + o.R)); /* o buraco negro fica no lugar de verdade até bem longe: encolhido, ele era pintado na frente dos mundos que o cercam */ // encolhe tudo em direção à câmera: a imagem é a mesma, e a placa não precisa lidar com números de 1e12 (os triângulos perdiam a textura)
    if (e < 1) { o.g.position.copy(cam).addScaledVector(_a, e); o.g.scale.setScalar(e); } else { o.g.position.copy(o.pos); o.g.scale.setScalar(1); }
    return d;
  }
  let ult = null; const deOlho = (p, vis) => { if (ult) { const [t, c, v] = ult; atualizar(0, t, p || c, p ? vis : v); ult = [t, c, v]; } }; // ver Cosmos.deOlho
  function atualizar(dt, t, cam, vis) {
    ult = [t, cam, vis];
    ceu.position.copy(cam); ceu.visible = vis > .05; for (const s of galaxias) s.material.opacity = .8 * vis;
    estado.feixe = false; estado.perto = null; const ts = t * .001; Discos.uT.value = ts % 7200;
    for (const o of objs) {
      const d = colocar(o, cam), pe = 1 - Utils.suave(o.ver * .6, o.ver, d), v = vis * pe; o.g.visible = v > .01; // de longe só um ponto de luz, como qualquer astro: a forma, os feixes e o giro aparecem na chegada
      o.ponto.visible = vis > .03; o.ponto.position.copy(o.g.position); o.ponto.scale.setScalar(o.ponto.position.distanceTo(cam) * .016); o.ponto.material.opacity = .9 * vis * (1 - .999 * Utils.suave(.2, 1, pe));
      if (!o.g.visible) continue;
      for (const m of o.soltos) { if (m.u) m.u.value = m.b * pe; else m.m.opacity = m.b * pe; }
      if (o.mats) for (const m of o.mats) m.opacity = (o.tipo === 'escura' ? .5 * (1 - Utils.suave(5, 11, d / o.R)) : .24) * v * Math.min(1, d / (o.R * .2) + .35); // a escura só aparece de perto: de longe virava uma bola preta por cima das estrelas e do clarão do Sol
      if (o.shell) { o.shell.material.uniforms.uT.value = ts; o.shell.material.uniforms.uA.value = v * (o.shellK || 1); o.shell.rotation.y += dt * .01; if (o.shell2) { o.shell2.material.uniforms.uT.value = ts + 5; o.shell2.material.uniforms.uA.value = v; } }
      if (o.tipo === 'pulsar') {
        o.spin.rotation.y += dt * 3.4; // um giro a cada ~1,8 s
        _b.set(0, 1, 0).applyQuaternion(o.tilt.getWorldQuaternion(_c4)); // eixo do feixe, no mundo
        const e = _a.copy(cam).sub(o.pos); const dd = e.length() || 1; const al = Math.abs(_b.dot(e) / dd);
        const pul = Math.pow(al, 18); o.nucleo.material.opacity = Math.min(1, (.55 + 1.6 * pul)) * v; o.nucleo.scale.setScalar(o.R * (.1 + .35 * pul)); o.halo.material.opacity = (.35 + .5 * pul) * v; o.fx.material.opacity = o.fy.material.opacity = (.35 + .65 * pul) * v; o.mb.uniforms.uA.value = v * (Cena.ultra ? 1.5 : 1); o.mb.uniforms.uP.value = pul * 1.5;
        const along = Math.abs(_b.dot(e)), perp = Math.sqrt(Math.max(0, dd * dd - along * along));
        if (dd < o.LB && perp < along * .05 + 3000) { estado.feixe = true; }
      }
      if (o.tipo === 'buraco') {
        o.disco.material.uniforms.uT.value = ts; o.disco.material.uniforms.uA.value = v; o.disco.material.uniforms.uB.value = HDR; o.halo.material.opacity = .55 * v;
      }
      if (o.tipo === 'mega') { o.malha.rotation.y += dt * .015; o.malha.material.uniforms.uT.value = ts; }
      if (o.tipo === 'quasar') { o.nucleo.material.opacity = (.85 + .15 * Math.sin(ts * 3)) * v; o.mj.uniforms.uA.value = v * (Cena.ultra ? 1.5 : 1) * (.9 + .1 * Math.sin(ts * 2)); o.disco.material.uniforms.uA.value = v * HDR; }
      if (d < o.R * 3 && (!estado.perto || d / o.R < estado.perto.d / estado.perto.R)) estado.perto = o;
    }
  }
  const _c4 = new THREE.Quaternion();

  // gravidade do buraco negro: a = 900·(Rh/d)² u/s² (a 3 Rh: 100, mais forte que o propulsor); out em u/s²
  function forca(p, out) {
    out.set(0, 0, 0);
    for (const o of buracos) {
      _a.copy(o.pos).sub(p); const d = _a.length(); if (d > o.Rh * 40) continue;
      out.addScaledVector(_a, 900 * (o.Rh / d) * (o.Rh / d) / d);
    }
    if (out.x || out.y || out.z) out.multiplyScalar(abrigo(p)); return out;
  }
  // buracos negros deixados pela esfera (armas.js): só puxam, engolem e acionam a proteção; quem desenha é armas.js
  const buracos = objs.filter(o => o.Rh);
  const abrir = o => { buracos.push(o); return o; }, fechar = o => { const i = buracos.indexOf(o); if (i >= 0) buracos.splice(i, 1); };
  const poco = p => { for (const o of objs) if (o.poco && o.pos.distanceToSquared(p) < o.poco * o.poco) return o; return null; };
  const engolido = p => { for (const o of buracos) if (o.pos.distanceTo(p) < o.Rh * 1.1) return o; return null; };
  function tempoK(p) { // dilatação: perto do buraco negro o relógio do jogo corre mais devagar (você ganha tempo)
    for (const o of objs) if (o.Rh) { const d = o.pos.distanceTo(p); if (d < o.Rh * 9) return Math.max(.2, Math.sqrt(Math.max(0, 1 - o.Rh / d)) * .8 + .2 * (d / (o.Rh * 9))); }
    return 1;
  }
  // dobra em direção a um buraco negro: a velocidade máxima cai com a distância ao horizonte (como o freio dos planetas), então a bolha
  // mergulha em segundos, mas nunca o atravessa num quadro só; saindo dele, a bolha acelera livre
  function limite(p, nose) {
    let m = Infinity;
    for (const o of buracos) { _a.copy(o.pos).sub(p); const d = _a.length(); const k = _a.dot(nose) / d; if (d > o.Rh * 60 && !(k > .5 && d * Math.sqrt(Math.max(0, 1 - k * k)) < Math.max(o.Rh * 40, d * .05))) continue; /* quem vai para ele freia de longe: em dobra cheia a nave anda mais que isso num quadro só, e passava por cima do buraco negro */ if (k > .05) m = Math.min(m, Math.max(240, (d - o.Rh * 1.05) * 2.5 / k)); }
    for (const o of objs) if (o.freia) { _a.copy(o.pos).sub(p); const d = _a.length(), k = _a.dot(nose) / d; if (k > .5 && d > o.freia && d * Math.sqrt(Math.max(0, 1 - k * k)) < Math.max(o.chegada * 1.5, d * .012)) m = Math.min(m, Math.max(240, (d - o.freia) * 2.5)); } // lugar pequeno: só freia quem vai para ele (quem passa ao lado segue)
    return m;
  }
  // zonas de perigo (para o escudo de dobra): buraco negro, feixe do pulsar e jatos do quasar; k de 0 (longe) a 1 (no centro)
  const _per = { k: 0, nome: '' };
  function perigo(p) {
    _per.k = 0; _per.nome = ''; _per.bn = 0;
    for (const o of buracos) { const k = 1 - (o.pos.distanceTo(p) - o.Rh) / (o.Rh * 13); if (k > _per.k) { _per.k = _per.bn = Math.min(1, k); _per.nome = o.nome; _per.pos = o.pos; } }
    if (_per.k > 0) _per.k = _per.bn = _per.k * abrigo(p);
    for (const o of objs) {
      const d = o.pos.distanceTo(p); let k = 0;
      if (o.tipo === 'pulsar') k = 1 - d / (o.LB * 1.2); else if (o.tipo === 'quasar') k = 1 - d / (o.R * 40); else if (o.quente) k = o.quente(p);
      if (k > _per.k) { _per.k = Math.min(1, k); _per.nome = o.nome; _per.pos = o.pos; }
    }
    return _per;
  }
  return { deOlho, fab: { novo, sprite, texBrilho, polar, reg, buracoNegro, rng }, mundos, abrir, fechar, buracos, perigo, limite, objetos: objs, porNome: nome2, atualizar, forca, poco, engolido, tempoK, estado, L };
})();
