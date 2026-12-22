'use strict';
/* ============================================================
   MÓDULO: Reflexo — o que o metal reflete (nave, bots, estação, satélites, cabine)
   · normal: 4 ambientes prontos (céu da Terra, espaço, mundo quente, mundo gelado), trocados pelo lugar. Custo zero por quadro.
   · ULTRA: uma câmera cúbica de 64 px fotografa em volta da nave, UMA face por quadro (o cubo inteiro a cada 6 quadros, sem engasgo):
     o metal reflete o planeta de verdade, o Sol, as nuvens e o preto do espaço.
   ============================================================ */
const Reflexo = (() => {
  const { ren, scene } = Cena;
  const pm = new THREE.PMREMGenerator(ren);
  // céu (topo → horizonte) e chão (horizonte → fundo) num equiretangular pequeno; Sol e alguns brilhos
  function pintar(ceuT, ceuH, chaoH, chaoB, solA, estrelas) {
    const c = document.createElement('canvas'); c.width = 512; c.height = 256; const x = c.getContext('2d');
    const g = x.createLinearGradient(0, 0, 0, 256); g.addColorStop(0, ceuT); g.addColorStop(.49, ceuH); g.addColorStop(.51, chaoH); g.addColorStop(1, chaoB);
    x.fillStyle = g; x.fillRect(0, 0, 512, 256);
    if (estrelas) { x.fillStyle = 'rgba(255,255,255,.8)'; for (let i = 0; i < 220; i++) x.fillRect((i * 197) % 512, (i * 83) % 256, 1, 1); }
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
  pm.dispose();
  // ULTRA: cubo dinâmico
  let rtC = null, camC = null, face = 0, cheio = false;
  if (Cena.ultra) {
    rtC = new THREE.WebGLCubeRenderTarget(256, { format: THREE.RGBAFormat, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter });
    camC = new THREE.CubeCamera(1, Config.camLonge, rtC); scene.add(camC);
  }
  const mats = []; let atual = null, ctxAtual = '';
  // DESEMPENHO: troca o PBR (MeshStandard + reflexo) por Lambert — luz simples por vértice, bem mais barato na placa
  const LAMB = ['color', 'map', 'emissive', 'emissiveIntensity', 'emissiveMap', 'transparent', 'opacity', 'side', 'fog', 'vertexColors', 'alphaTest', 'depthWrite'];
  function cru(mat) { const l = new THREE.MeshLambertMaterial(); for (const k of LAMB) if (mat[k] !== undefined) { if (mat[k] && mat[k].isColor) l[k].copy(mat[k]); else l[k] = mat[k]; } mat.dispose(); return l; }
  function usar(mat, k) { if (Cena.cru && mat.isMeshStandardMaterial) return cru(mat); mat.envMap = atual || PRONTOS.terra; mat.envMapIntensity = k === undefined ? 1 : k; mat.needsUpdate = true; mats.push(mat); return mat; }
  function aplicar(tex) { if (tex === atual) return; atual = tex; for (const m of mats) m.envMap = tex; }
  // ctx: 'terra' | 'espaco' | 'quente' | 'frio' · p: onde fica o "olho" do reflexo · esconder: objetos que não podem aparecer no próprio reflexo
  function atualizar(ctx, p, esconder, congelar) {
    if (!rtC) { if (ctx !== ctxAtual) { ctxAtual = ctx; aplicar(PRONTOS[ctx] || PRONTOS.terra); } return; }
    if (!cheio) aplicar(PRONTOS[ctx] || PRONTOS.terra); // até o cubo ter as 6 faces, usa o pronto
    if (congelar) return; // na dobra o céu se deforma: mantém o último cubo
    camC.position.copy(p); camC.updateMatrixWorld(true);
    const vis = esconder ? esconder.map(o => { const v = o.visible; o.visible = false; return v; }) : null;
    const rt0 = ren.getRenderTarget();
    Planetas.recortar(Espaco.terra, camC.children[face]);
    const au = scene.matrixWorldAutoUpdate; scene.matrixWorldAutoUpdate = false; // as posições do quadro anterior bastam para um reflexo borrado
    ren.setRenderTarget(rtC, face); ren.render(scene, camC.children[face]); ren.setRenderTarget(rt0); scene.matrixWorldAutoUpdate = au;
    if (esconder) esconder.forEach((o, i) => { o.visible = vis[i]; });
    face = (face + 1) % 6; if (face === 0 && !cheio) { cheio = true; aplicar(rtC.texture); }
  }
  return { usar, atualizar, PRONTOS, get dinamico() { return !!rtC; } };
})();
