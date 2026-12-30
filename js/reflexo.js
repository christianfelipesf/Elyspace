'use strict';
/* ============================================================
   MÓDULO: Reflexo — o que o metal reflete (nave, bots, estação, satélites, cabine)
   · normal: 4 ambientes prontos (céu da Terra, espaço, mundo quente, mundo gelado), trocados pelo lugar. Custo zero por quadro.
   · ULTRA: uma câmera cúbica de 256 px fotografa em volta da nave, UMA face a cada dois quadros (o cubo inteiro em 12, sem engasgo):
     o metal reflete o planeta de verdade, o Sol, as nuvens e o preto do espaço.
   · TIPOS: a tabela única de materiais. Nave, bots, alienígenas, estação e satélites pedem material(tipo, cor), para o mesmo metal parecer o mesmo em todo lugar.
   ============================================================ */
const Reflexo = (() => {
  const { ren, scene } = Cena;
  const pm = new THREE.PMREMGenerator(ren);
  // céu (topo → horizonte) e chão (horizonte → fundo) num equiretangular pequeno; Sol e alguns brilhos
  function pintar(ceuT, ceuH, chaoH, chaoB, solA, estrelas, faixas) {
    const c = document.createElement('canvas'); c.width = 512; c.height = 256; const x = c.getContext('2d');
    const g = x.createLinearGradient(0, 0, 0, 256); g.addColorStop(0, ceuT); g.addColorStop(.49, ceuH); g.addColorStop(.51, chaoH); g.addColorStop(1, chaoB);
    x.fillStyle = g; x.fillRect(0, 0, 512, 256);
    if (estrelas) { x.fillStyle = 'rgba(255,255,255,.8)'; for (let i = 0; i < 220; i++) x.fillRect((i * 197) % 512, (i * 83) % 256, 1, 1); }
    if (faixas) { x.fillStyle = '#e8eefc'; for (let i = 0; i < 4; i++) { x.fillRect(i * 128 + 10, 34, 74, 9); x.fillRect(i * 128 + 50, 92, 12, 26); } } // lâmpadas da oficina
    const s = x.createRadialGradient(150, 70, 0, 150, 70, 46); s.addColorStop(0, 'rgba(255,255,255,' + solA + ')'); s.addColorStop(.25, 'rgba(255,240,210,' + solA * .7 + ')'); s.addColorStop(1, 'rgba(255,220,170,0)');
    x.fillStyle = s; x.fillRect(0, 0, 512, 256);
    const t = new THREE.CanvasTexture(c); t.mapping = THREE.EquirectangularReflectionMapping;
    const r = pm.fromEquirectangular(t).texture; t.dispose(); return r;
  }
  const PRONTOS = {
    terra: pintar('#2f6cc4', '#cfe6ff', '#6f8a5a', '#2b3a24', 1, false),
    espaco: pintar('#03050c', '#0a1022', '#0a1022', '#020308', 1, true),
    quente: pintar('#7a3418', '#f0b070', '#8a4a26', '#2a120a', .9, false),
    frio: pintar('#3f7f9a', '#dff6ff', '#c6dbe6', '#5d7584', .8, false),
  };
  if (!Cena.cru) PRONTOS.oficina = pintar('#8d96a8', '#515868', '#1b1e26', '#0a0b0f', .6, false, true); // só para a tela de pintura
  pm.dispose();
  // ULTRA: cubo dinâmico
  let rtC = null, camC = null, face = 0, cheio = false, voltas = 0, par = false;
  if (Cena.ultra && Cena.op.reflexo) {
    rtC = new THREE.WebGLCubeRenderTarget(Cena.op.reflexo === 1 ? 128 : 256, { type: ren.extensions.has('EXT_color_buffer_float') ? THREE.HalfFloatType : THREE.UnsignedByteType, /* HDR: Sol, motor e lâmpada refletem mais fortes que o céu; em 8 bits tudo parava em 1 e o metal ficava chocho */ format: THREE.RGBAFormat, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter });
    camC = new THREE.CubeCamera(1, Config.camLonge, rtC); scene.add(camC);
    camC.coordinateSystem = ren.coordinateSystem; camC.updateCoordinateSystem(); camC.updateMatrixWorld(true); // quem vira cada face para o seu lado é o update() do three, que aqui não é chamado: sem isto as 6 faces olhavam para o mesmo lugar
  }
  // Ultra: o alfa diz a traco.js que aquilo é metal (.9 = tem o próprio reflexo de ambiente). Só pinta o alfa: sem a opção "Reflexo no metal", nada muda
  if (Cena.ultra) THREE.ShaderChunk.opaque_fragment += '\n#if defined(MARCA_METAL) && defined(OPAQUE)\ngl_FragColor.a=.9;\n#endif\n';
  const mats = []; let atual = null, ctxAtual = '';
  // DESEMPENHO: troca o PBR (MeshStandard + reflexo) por Lambert — luz simples por vértice, bem mais barato na placa
  const LAMB = ['color', 'map', 'emissive', 'emissiveIntensity', 'emissiveMap', 'transparent', 'opacity', 'side', 'fog', 'vertexColors', 'alphaTest', 'depthWrite'];
  function cru(mat) { const l = new THREE.MeshLambertMaterial(); for (const k of LAMB) if (mat[k] !== undefined) { if (mat[k] && mat[k].isColor) l[k].copy(mat[k]); else l[k] = mat[k]; } if (mat.userData.casco !== false) l.defines = { CASCO: 1 }; mat.dispose(); return l; }
  function usar(mat, k) { if (Cena.cru && mat.isMeshStandardMaterial) return cru(mat); if (Cena.ultra && mat.metalness >= .4) mat.defines = Object.assign(mat.defines || {}, { MARCA_METAL: 1 }); mat.envMap = atual || PRONTOS.terra; mat.envMapIntensity = k === undefined ? 1 : k; mat.needsUpdate = true; mats.push(mat); return mat; }
  // metalness: 0 = tinta, plástico, vidro · perto de 1 = metal nu (valores do meio só para tinta metálica) · roughness: 0 espelho, 1 fosco · env: força do reflexo
  const TIPOS = {
    metal: { metalness: .95, roughness: .34, env: 1.2 },      // alumínio, titânio
    queimado: { metalness: .9, roughness: .5, env: 1 },       // bocal de motor
    ouro: { metalness: 1, roughness: .3, env: 1.2 },          // manta térmica dourada
    pintura: { metalness: .4, roughness: .36, env: 1.1 },     // tinta metálica automotiva
    branco: { metalness: .05, roughness: .55, env: .5 },      // tinta branca térmica (módulos, radiadores)
    escuro: { metalness: .3, roughness: .42, env: 1.1 },      // compósito escuro
    solar: { metalness: .55, roughness: .16, env: 1.5 },      // célula solar: azul sob vidro liso
    vidro: { metalness: 0, roughness: .04, env: 2.4 },
  };
  function material(tipo, cor, extra) {
    const { env, ...t } = TIPOS[tipo], e = Object.assign({ color: cor, fog: false }, t, extra), k = e.envMapIntensity === undefined ? env : e.envMapIntensity;
    return usar(new THREE.MeshStandardMaterial(e), k);
  }
  // CHAPA PINTADA sem luz própria de reflexo (Lambert: navios, abrigo, navinhas): no Ultra o alfa .82 pede a traco.js o reflexo do ambiente e do que está na tela, como nos hangares
  function chapa(mat) { if (!Cena.ultra) return mat; const a = mat.onBeforeCompile, k = mat.customProgramCacheKey.call(mat); mat.onBeforeCompile = (s, r) => { a.call(mat, s, r); s.fragmentShader = s.fragmentShader.replace('#include <opaque_fragment>', '#include <opaque_fragment>\ngl_FragColor.a=.82;'); }; mat.customProgramCacheKey = () => k + 'chapa'; return mat; }
  function aplicar(tex) { if (tex === atual) return; atual = tex; for (const m of mats) m.envMap = tex; }
  // ctx: 'terra' | 'espaco' | 'quente' | 'frio' · p: onde fica o "olho" do reflexo · esconder: objetos que não podem aparecer no próprio reflexo
  let pressa = 0, urgente = false; const renovar = () => { if (rtC && cheio) { pressa = 6; urgente = true; face = 0; } }; // atravessou um portal: refaz as 6 faces em 3 quadros, senão a nave ficava quase um segundo refletindo o céu de onde veio e mudava de cor de repente
  // atravessou: o cubo guardado é do lugar de antes; virado junto com a nave, ela continua com a mesma cor até o novo ficar pronto
  const qGi = new THREE.Quaternion(), eGi = new THREE.Euler(), giro = new THREE.Matrix4();
  const virar = () => { giro.makeRotationFromQuaternion(qGi); eGi.setFromQuaternion(qGi); for (const m of mats) if (m.envMapRotation) m.envMapRotation.set(-eGi.x, -eGi.y, -eGi.z); };
  const girar = g => { if (rtC && cheio) { qGi.multiply(g.clone().invert()); virar(); } };
  function atualizar(ctx, p, esconder, congelar) {
    umaFace(ctx, p, esconder, congelar); if (pressa) umaFace(ctx, p, esconder, congelar);
  }
  // PONTOS DE LUZ em imagem pequena: o tamanho deles é contado em pixels da TELA. No cubo e no espelho (espelho.js) saíam várias vezes maiores, e em HDR a soma deles virava um clarão na nave e na água
  const ptL = [], ptM = new Set(); let ptN = 0;
  function pontos(alt, fn) {
    if (--ptN <= 0) { ptN = 40; ptL.length = 0; ptM.clear(); scene.traverse(o => { if (!o.isPoints) return; const m = o.material, u = m.uniforms && m.uniforms.uPx, x = m.isPointsMaterial ? m : u && typeof u.value === 'number' ? u : null; if (x && !ptM.has(x)) { ptM.add(x); ptL.push([x, x === m ? 'size' : 'value', 0]); } }); }
    const f = Math.min(1, alt / ren.domElement.height); for (const l of ptL) { l[2] = l[0][l[1]]; l[0][l[1]] *= f; } try { fn(); } finally { for (const l of ptL) l[0][l[1]] = l[2]; }
  }
  function umaFace(ctx, p, esconder, congelar) {
    if (!rtC) { if (ctx !== ctxAtual) { ctxAtual = ctx; aplicar(PRONTOS[ctx] || PRONTOS.terra); } return; }
    if (!cheio) aplicar(PRONTOS[ctx] || PRONTOS.terra); // até o cubo ter as 6 faces, usa o pronto
    if (congelar) return; // na dobra o céu se deforma: mantém o último cubo
    if (pressa) pressa--; else if (cheio && (par = !par)) return; // cubo já completo: uma face a cada dois quadros. Redesenhar o mundo custa processador e placa, e num metal curvo não se nota
    camC.position.copy(p); camC.updateMatrixWorld(true);
    const vis = esconder ? esconder.map(o => { const v = o.visible; o.visible = false; return v; }) : null;
    const rt0 = ren.getRenderTarget(); SombraU.u.uSmC.value = 0; // o mapa de sombra é relativo à câmera do jogo, não a esta
    Planetas.recortar(Espaco.terra, camC.children[face]);
    const au = scene.matrixWorldAutoUpdate; scene.matrixWorldAutoUpdate = false; // as posições do quadro anterior bastam para um reflexo borrado
    ren.setRenderTarget(rtC, face); pontos(rtC.height, () => ren.render(scene, camC.children[face])); ren.setRenderTarget(rt0); scene.matrixWorldAutoUpdate = au;
    if (esconder) esconder.forEach((o, i) => { o.visible = vis[i]; });
    const nova = face === 5 && urgente; if (nova) { urgente = false; qGi.identity(); virar(); } face = (face + 1) % 6; if (face === 0) { if (!cheio || nova || ++voltas % 2 === 0) rtC.texture.needsPMREMUpdate = true; /* sem isto o metal ficava refletindo para sempre o lugar da decolagem */ if (!cheio) { cheio = true; aplicar(rtC.texture); } }
  }
  return { get atual() { return atual || PRONTOS.terra; }, usar, material, chapa, pontos, TIPOS, atualizar, renovar, girar, giro, PRONTOS, get dinamico() { return !!rtC; }, get cubo() { return cheio ? rtC.texture : null; } };
})();
