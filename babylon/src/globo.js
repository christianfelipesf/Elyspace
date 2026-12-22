// Mundos com o MESMO código do original (js/planetas.js, js/paisagem.js, domo do céu e Sol de js/space.js), via orig.gen.js + tres.js:
// relevo e biomas da Terra, cidades, crateras, faixas dos gigantes, atmosfera, nuvens 3D, vegetação, prédios e céu.
import { MeshBuilder, Mesh, Vector3, Constants, ShaderMaterial, TransformNode } from '@babylonjs/core';
import { THREE, converteMaterial, converteGeometria, converteInstancias } from './tres.js';
import { Utils, criaPlanetas, criaPaisagem, partida, FS_DOMO, FS_SOL } from './orig.gen.js';
import { C } from './config.js';

// tipo e cor do ar do original por mundo; [índice em LOCAIS] define a mesma semente
const ORIG = { Terra: ['oceano', 3, 0x4aa8ff], Lua: ['lua', 0, 0x9aa0ad], 'Mercúrio': ['deserto', 1, 0xc9a06a], 'Vênus': ['gas', 2, 0xe8c25a], Marte: ['deserto', 3, 0xff7a3c], Ceres: ['lua', 4, 0x9a9a9a], 'Júpiter': ['gas', 5, 0xe09a4e], Saturno: ['gas', 6, 0xe8cf8a], Urano: ['gelo', 7, 0x7fd4ff], Netuno: ['gelo', 8, 0x4e7dff], 'Plutão': ['gelo', 9, 0xd9c3a5], 'Éris': ['gelo', 10, 0xe8e8f0], 'Titã': ['gas', 0, 0xd8a24a], Europa: ['lua', 0, 0xaab4c0] };
const POR_TIPO = ['oceano', 'deserto', 'gas', 'gelo'];
// anéis: raio interno e externo (em raios do planeta), cor, opacidade, estilo (1 = Saturno com a divisão de Cassini)
const ANEIS = { Saturno: [1.35, 2.3, [216, 196, 154], 1, 1], 'Júpiter': [1.4, 1.72, [170, 150, 130], .1, 0], Urano: [1.6, 2, [120, 150, 170], .2, 0], Netuno: [1.7, 2.1, [110, 130, 170], .12, 0] };
const lerp = Utils.lerp, clamp = Utils.clamp, suave = Utils.suave;

let G = null; // contexto compartilhado (sistemas distantes e mundos do buraco negro também usam)
export function criarGlobo(scene, NIVEL) {
  const coarse = matchMedia('(pointer:coarse)').matches, cru = NIVEL === 'desempenho' || NIVEL === 'retro', captura = [];
  const Cena = { lite: coarse || cru, cru, ultra: NIVEL === 'ultra', coarse, scene: { add: (...m) => captura.push(...m) } };
  const Relat = { shader: m => m, pronto: m => m };
  const Planetas = criaPlanetas(THREE, Cena, Utils, Relat);
  const camRel = { value: null }; void camRel;
  const emReal = (vs, fs) => [vs.replace('mat3(modelMatrix)*position', 'position').replace('mat3(modelMatrix)*normal', 'normal'), fs]; // impostor: a malha encolhe, mas o shader continua em unidades reais

  function corpo(b) {
    const [tipo, k, ar] = ORIG[b.nome] || [POR_TIPO[b.tipo] === 'deserto' && b.pai ? 'lua' : POR_TIPO[b.tipo], 20 + (b.seed || 0), parseInt((b.cor || '#88aadd').slice(1), 16)];
    const T = Planetas.criar(b.nome, tipo, b.nome === 'Terra' ? 3 : 1000 + k * 37, b.R, ar), U = T.mesh.material.uniforms;
    if (!ORIG[b.nome] && b.A) { U.uA.value = new THREE.Color(...b.A); U.uB.value = new THREE.Color(...b.B); if (b.C) U.uC.value = new THREE.Color(...b.C); }
    b.sunV = b.sunV || new Vector3(0, 0, 1); b.fis = T.fis; T.solU.value = b.sunV; if (b.nome === 'Terra') Planetas.uSol.value = b.sunV;
    b.arCor = new THREE.Color(ar); b.ceuCor = b.nome === 'Terra' ? new THREE.Color(0x9ad0f0) : b.arCor.clone().lerp(new THREE.Color(1, 1, 1), .25);
    const no = new TransformNode(b.nome, scene); // malha em unidades reais; o nó recebe a posição relativa e a escala do impostor
    T.mesh.material.userData.opaco = true;
    b.mesh = converteGeometria(scene, T.mesh.geometry, b.nome); b.mesh.material = converteMaterial(scene, T.mesh.material, { ajuste: emReal }); b.uRel = U.uRel.value; b.real = true;
    if (T.fis.rho0 > 0) { b.ma = converteGeometria(scene, T.casca.geometry, b.nome + '_ar'); b.ma.material = converteMaterial(scene, T.casca.material, { ajuste: emReal }); b.ma.alphaIndex = 20; b.uRelA = T.casca.material.uniforms.uRel.value; }
    const a = ANEIS[b.nome];
    if (a) { const [ri, ro, rgb, op, est] = a; b.mr = MeshBuilder.CreateDisc(b.nome + '_anel', { radius: ro * b.R, tessellation: 128 }, scene); const r = new ShaderMaterial(b.nome + '_anel', scene, 'anel', { attributes: ['position'], uniforms: ['worldViewProjection', 'uIn', 'uRo', 'uCor', 'uOp', 'uEst'], needAlphaBlending: true });
      r.setFloat('uIn', ri / ro); r.setFloat('uRo', ro * b.R); r.setVector3('uCor', new Vector3(rgb[0] / 255, rgb[1] / 255, rgb[2] / 255)); r.setFloat('uOp', op); r.setFloat('uEst', est); r.backFaceCulling = false; r.disableDepthWrite = true; b.mr.material = r; b.mr.renderingGroupId = 1; b.mr.isPickable = false; b.mr.alwaysSelectAsActiveMesh = true; b.mr.alphaIndex = 10;
      b.mr.rotation.x = est ? 1.2 : Math.PI / 2; if (b.nome === 'Urano') b.mr.rotation.y = 1.71; }
    no.dispose(); return T;
  }
  // coloca o corpo no quadro: P posição (impostor), kk escala, rel vetor real nave→corpo
  function colocar(b, P, kk) {
    const c = scene.activeCamera.position; b.mesh.scaling.setAll(kk);
    b.uRel.set(b.rel.x - c.x, b.rel.y - c.y, b.rel.z - c.z);
    if (b.ma) { b.ma.position.copyFrom(P); b.ma.scaling.setAll(kk); b.uRelA.copy(b.uRel); }
    if (b.mr) { b.mr.position.copyFrom(P); b.mr.scaling.setAll(kk); }
  }
  G = { Planetas, corpo, colocar };

  // ---------- Terra: nuvens, vegetação e prédios ----------
  let terra = null, nuvens = null, paisagem = [], Pais = null, uCen = { value: new THREE.Vector3() }, camAbs = new THREE.Vector3(), zero = new THREE.Vector3();
  const fogC = new THREE.Color(), uF = { fogColor: { value: fogC }, fogNear: { value: 400 }, fogFar: { value: 6000 }, uMaxD: { value: 6300 } };
  function iniciarTerra(b) {
    terra = b; const T = corpo(b), im = T.nuvens.children[0]; nuvens = converteInstancias(scene, im, 'nuvens', { extras: uF }); nuvens.alphaIndex = 5; nuvens.material.backFaceCulling = false;
    Pais = criaPaisagem(THREE, Cena, Utils, Planetas); paisagem = captura.map((m, i) => converteInstancias(scene, m, 'paisagem' + i, { extras: { uCen } }));
  }
  // ---------- domo do céu ----------
  const domo = MeshBuilder.CreateSphere('domo', { diameter: 6e4, segments: 20, sideOrientation: Mesh.BACKSIDE }, scene); domo.infiniteDistance = true; domo.isPickable = false; domo.renderingGroupId = 0; domo.alphaIndex = 1; domo.alwaysSelectAsActiveMesh = true;
  const cor = h => new THREE.Color(h), D = { uUp: { value: new THREE.Vector3(0, 1, 0) }, uSun: { value: new THREE.Vector3(0, 1, 0) }, uA: { value: 0 }, uDay: { value: 1 }, uDip: { value: 0 }, uTop: { value: cor(0) }, uHor: { value: cor(0) } };
  const md = new THREE.ShaderMaterial({ uniforms: D, transparent: true, depthWrite: false, side: THREE.DoubleSide, vertexShader: 'varying vec3 vD;void main(){vD=position;gl_Position=projectionMatrix*viewMatrix*vec4(position+cameraPosition,1.);}', fragmentShader: FS_DOMO });
  domo.material = converteMaterial(scene, md);
  const NOITE = cor(0x0a1330), CREP = cor(0xff8a50), VAZIO = cor(0x02030a), ZEN = cor(0x05123a), TOPD = cor(0x2c78d6), HORD = cor(0xbfe6ff), TOPN = cor(0x061029), HORN = cor(0x1a2a55), cT = cor(0), cH = cor(0), ceu = cor(0);
  const st = { atm: 0, dia: 0, espacial: 1, ceu };
  return {
    Planetas, corpo, colocar, iniciarTerra, st,
    // Sol com a mesma fotosfera (granulação, manchas, escurecimento da borda)
    materialSol: () => { const u = { uT: Planetas.uT, uRel: { value: new THREE.Vector3() } }; const m = converteMaterial(scene, new THREE.ShaderMaterial({ uniforms: u, vertexShader: 'uniform vec3 uRel;varying vec3 vP,vW;void main(){vP=position;vW=position*' + C.solR.toFixed(1) + '+uRel;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: FS_SOL })); m.rel = u.uRel.value; return m; },
    partida: sol => partida((x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), { solPos: new THREE.Vector3(sol.x, sol.y, sol.z) }, new THREE.Vector3(), Planetas, { terraR: C.terraR }),
    solo: (b, p) => { if (b !== terra) return 0; const x = p.x - b.p.x, y = p.y - b.p.y, z = p.z - b.p.z, l = Math.hypot(x, y, z) || 1; return Planetas.alturaMalha(x / l, y / l, z / l); },
    achaCidade() { for (let i = 0; i < 40000; i++) { const y = 1 - 2 * (i + .5) / 40000, r = Math.sqrt(1 - y * y), a = i * 2.399963, d = [r * Math.cos(a), y, r * Math.sin(a)]; if (d[0] * terra.sunV.x + d[2] * terra.sunV.z < .4) continue; const c = Planetas.campoTerra(...d); if (c.cid > .8 && c.v > .09) return d; } return null; },
    info: () => (Pais ? Pais.info() : []),
    atualizar(dt, t, pos, b, alt) {
      const c = scene.activeCamera.position; Planetas.uT.value = t * 1000;
      // ---- céu (mesma conta de Espaco.atualizar)
      const f = b.fis, rho = f ? f.rho0 * Math.exp(-alt / (f.H * 4)) : 0, atm = clamp(rho * 1.5, 0, 1), esp = 1 - atm, L = b.sunV;
      const ux = -b.rel.x / b.dist, uy = -b.rel.y / b.dist, uz = -b.rel.z / b.dist, ud = L ? ux * L.x + uy * L.y + uz * L.z : 0, dia = clamp(ud * 2.5 + .3, 0, 1) * atm, dip = Math.acos(clamp(b.R / (b.R + alt), 0, 1));
      ceu.copy(NOITE); if (f) ceu.lerp(b.ceuCor, dia); ceu.lerp(CREP, Math.max(0, 1 - Math.abs(ud) / .25) * .5 * atm).lerp(VAZIO, esp);
      if (f && atm > .001) { const T = b === terra, td = T ? TOPD : cT.copy(b.ceuCor).multiplyScalar(.75), hd = T ? HORD : cH.copy(b.ceuCor).lerp(HORD, .4), top = D.uTop.value, hor = D.uHor.value;
        top.copy(TOPN).lerp(td, dia).lerp(ZEN, clamp((1 - atm) * 1.4, 0, 1) * .85); hor.copy(HORN).lerp(hd, dia); D.uUp.value.set(ux, uy, uz); D.uSun.value.set(L.x, L.y, L.z);
        const df = 1 - suave(.1, .3, dip); D.uA.value = atm * df; D.uDay.value = dia; D.uDip.value = dip; Planetas.uHaze.value.copy(hor); Planetas.uHazeK.value = atm * .00005; domo.setEnabled(D.uA.value > .01);
      } else { domo.setEnabled(false); Planetas.uHazeK.value = 0; }
      st.atm = atm; st.dia = dia; st.espacial = esp; st.rho = rho; fogC.copy(ceu); uF.fogNear.value = lerp(400, 2000, esp); uF.fogFar.value = lerp(6000, 5e5, esp); uF.uMaxD.value = uF.fogFar.value * 1.05;
      // ---- Terra de perto
      const r = terra.rel; nuvens.setEnabled(terra.dist < C.terraR * 14); nuvens.position.copyFromFloats(r.x, r.y, r.z); nuvens.rotation.y += dt * .004;
      uCen.value.set(r.x, r.y, r.z); camAbs.set(pos.x - terra.p.x + c.x, pos.y - terra.p.y + c.y, pos.z - terra.p.z + c.z); Pais.atualizar(camAbs, zero, C.terraR);
      for (const m of paisagem) { m.sincronizar(); m.position.copyFromFloats(r.x, r.y, r.z); }
    },
  };
}
// mundo avulso (sistemas distantes): usa o mesmo gerador do original
export const mundoAvulso = b => G.corpo(b);
export const colocarMundo = (b, P, kk) => G.colocar(b, P, kk);
