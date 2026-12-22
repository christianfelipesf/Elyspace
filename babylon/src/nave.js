// Nave detalhada (porte de js/heroi.js) + cabine em 1ª pessoa (porte reduzido de js/cabine.js).
// Convenção do Babylon: proa para +Z (no Three.js era −Z, então todo z do original aparece negado aqui).
import {
  MeshBuilder, ShaderMaterial, PBRMaterial, StandardMaterial, TransformNode, Vector3, Color3, DynamicTexture, Mesh, VertexData, Curve3, Constants,
} from '@babylonjs/core';

import { THREE, converteGeometria, converteMaterial } from './tres.js';
import { criaFogo } from './orig.gen.js';
const ESC = 1.5; // tamanho da nave no mundo (igual ao original)

// textura de chapas pintada em canvas (costuras, rebites, faixa ciano/âmbar)
function pintar(scene, w, h, c0, c1, costuras, faixas) {
  const t = new DynamicTexture('chapa', { width: w, height: h }, scene, true), x = t.getContext();
  const g = x.createLinearGradient(0, 0, w, h); g.addColorStop(0, c0); g.addColorStop(1, c1); x.fillStyle = g; x.fillRect(0, 0, w, h);
  x.strokeStyle = 'rgba(5,10,28,.8)'; x.lineWidth = Math.max(2, w / 340);
  for (let i = 1; i < costuras[0]; i++) { x.beginPath(); x.moveTo(i * w / costuras[0], 0); x.lineTo(i * w / costuras[0], h); x.stroke(); }
  for (let i = 1; i < costuras[1]; i++) { x.beginPath(); x.moveTo(0, i * h / costuras[1]); x.lineTo(w, i * h / costuras[1]); x.stroke(); }
  x.fillStyle = 'rgba(120,170,230,.35)'; for (let i = 0; i < w / 6; i++) x.fillRect((i * 97) % w, 6 + (i * 53) % (h - 12), 3, 3);
  if (faixas) for (const u of faixas) { x.fillStyle = '#44ddff'; x.fillRect(u * w, 0, w * .012, h); x.fillStyle = '#ffb040'; x.fillRect(u * w, h * .42, w * .012, h * .06); }
  t.update(); return t;
}
// chapa extrudada a partir de um polígono convexo [x,z] (asa)
function chapa(scene, pts, esp, mat, nome) {
  const pos = [], nor = [], uv = [], ind = [], h = esp / 2, n = pts.length;
  const cx = pts.reduce((a, p) => a + p[0], 0) / n, cz = pts.reduce((a, p) => a + p[1], 0) / n;
  const face = (y, ny) => { const b = pos.length / 3; pts.forEach(p => { pos.push(p[0], y, p[1]); nor.push(0, ny, 0); uv.push(Math.abs(p[0]) / 3.5, (p[1] + 1.6) / 2.5); }); for (let i = 1; i < n - 1; i++) ind.push(b, b + i, b + i + 1); };
  face(h, 1); face(-h, -1);
  for (let i = 0; i < n; i++) {
    const a = pts[i], c = pts[(i + 1) % n]; let nx = c[1] - a[1], nz = -(c[0] - a[0]); const l = Math.hypot(nx, nz) || 1; nx /= l; nz /= l;
    if (nx * ((a[0] + c[0]) / 2 - cx) + nz * ((a[1] + c[1]) / 2 - cz) < 0) { nx = -nx; nz = -nz; }
    const b = pos.length / 3; pos.push(a[0], h, a[1], c[0], h, c[1], c[0], -h, c[1], a[0], -h, a[1]); for (let k = 0; k < 4; k++) { nor.push(nx, 0, nz); uv.push(0.9, 0.1); }
    ind.push(b, b + 1, b + 2, b, b + 2, b + 3);
  }
  const m = new Mesh(nome, scene), vd = new VertexData(); vd.positions = pos; vd.normals = nor; vd.uvs = uv; vd.indices = ind; vd.applyToMesh(m); m.material = mat; return m;
}

export function criarNave(scene, { nivel, pai }) {
  const ultra = nivel === 'ultra';
  const raiz = new TransformNode('nave', scene); raiz.scaling.setAll(ESC);
  const ext = new TransformNode('ext', scene); ext.parent = raiz;          // exterior (some em parte na cabine)
  const cab = new TransformNode('cab', scene); cab.parent = raiz; cab.setEnabled(false);
  const pbr = (nome, cor, m, r, extra) => { const x = new PBRMaterial(nome, scene); x.albedoColor = Color3.FromHexString(cor); x.metallic = m; x.roughness = r; x.environmentIntensity = ultra ? 1.7 : 1.1; return Object.assign(x, extra || {}); };
  const casco = pbr('casco', '#ffffff', ultra ? 0.85 : 0.55, ultra ? 0.5 : 0.62); casco.albedoTexture = pintar(scene, 1024, 512, '#2c4a86', '#15264a', [12, 6], [0.237, 0.745]);
  const matAsa = pbr('asa', '#ffffff', ultra ? 0.8 : 0.6, ultra ? 0.35 : 0.55); matAsa.albedoTexture = pintar(scene, 512, 366, '#24407a', '#18305d', [1, 1], null); matAsa.backFaceCulling = false;
  const matDer = pbr('der', '#ffffff', 0.65, 0.4); matDer.albedoTexture = pintar(scene, 256, 256, '#24407a', '#18305d', [2, 2], null);
  const matNac = pbr('nac', '#ffffff', 0.6, 0.45); matNac.albedoTexture = pintar(scene, 512, 256, '#141c33', '#0b1226', [8, 4], null);
  const painel = pbr('painel', '#2a4378', 0.7, ultra ? 0.18 : 0.35), metal = pbr('metal', '#9aa3b2', 0.85, 0.32), bocalM = pbr('bocal', '#3a3d44', 0.9, 0.45); bocalM.backFaceCulling = false;
  const vidro = pbr('vidro', '#7fdcff', 0.1, 0.04, { alpha: 0.55, backFaceCulling: false }); vidro.emissiveColor = new Color3(0.02, 0.14, 0.2); vidro.environmentIntensity = 2.2;
  const emi = (nome, hex) => { const m = new StandardMaterial(nome, scene); m.emissiveColor = Color3.FromHexString(hex); m.disableLighting = true; return m; };
  const nex = (m, p) => { m.parent = p || ext; return m; };

  // fuselagem lisa (torno): perfil do original, nariz em +Z
  const perfil = [[0, 2.6], [.07, 2.45], [.16, 2.05], [.28, 1.55], [.39, .95], [.45, .3], [.47, -.3], [.44, -.9], [.36, -1.4], [.27, -1.75], [.23, -1.82], [0, -1.84]].map(p => new Vector3(p[0], p[1], 0));
  const curva = Curve3.CreateCatmullRomSpline(perfil, 8, false).getPoints();
  const fus = nex(MeshBuilder.CreateLathe('fus', { shape: curva, tessellation: 48, sideOrientation: Mesh.DOUBLESIDE }, scene)); fus.rotation.x = Math.PI / 2; fus.position.z = -.15; fus.material = casco;
  const cup = nex(MeshBuilder.CreateSphere('cup', { diameter: .68, segments: 24 }, scene)); cup.scaling.set(.88, .55, 1.5); cup.position.set(0, .3, .6); cup.material = vidro;
  const aro = nex(MeshBuilder.CreateTorus('aro', { diameter: .6, thickness: .032, tessellation: 40 }, scene)); aro.scaling.set(.9, 1, 1.6); aro.position.set(0, .22, .6); aro.material = metal;

  // asas varridas + bordo de ataque metálico + ailerons + luzes de navegação
  const ptsAsa = [[.3, -.7], [3.4, .3], [3.05, 1.0], [2.35, 1.6], [.3, 1.3]];
  const luzes = [], asas = [];
  for (const s of [1, -1]) {
    const pts = ptsAsa.map(p => [p[0] * s, -p[1]]); if (s < 0) pts.reverse();
    const asa = nex(chapa(scene, pts, .08, matAsa, 'asa' + s)); asa.position.y = 0; asa.rotation.z = -s * .035; asa.setPivotPoint(new Vector3(s * .3, 0, -1.3)); asas.push({ asa, s });
    const fil = nex(MeshBuilder.CreateBox('fil', { width: 3.26, height: .03, depth: .05 }, scene), asa); fil.rotation.y = s * .312; fil.position.set(s * 1.85, -.02, .2); fil.material = metal;
    for (const [x0, x1] of [[1.35, 2.25], [.55, 1.3]]) { const L = x1 - x0, ail = nex(MeshBuilder.CreateBox('ail', { width: L * .96, height: .035, depth: .2 }, scene), asa); ail.position.set(s * (x0 + x1) / 2, .005, -(1.3 + (x0 + x1) / 2 * .146) + .02 - .1 + .35); ail.rotation.y = s * .146; ail.material = painel; }
    const lente = nex(MeshBuilder.CreateSphere('nav', { diameter: .1, segments: 8 }, scene), asa); lente.scaling.set(1, .7, 1.4); lente.position.set(s * 3.4, -.08, -.32); lente.material = emi('nav', s > 0 ? '#3dff7a' : '#ff2a2a'); luzes.push({ m: lente, tipo: 'nav' });
    const st = nex(MeshBuilder.CreateSphere('strobe', { diameter: .07, segments: 6 }, scene), asa); st.position.set(s * 3.3, -.08, -.55); st.material = emi('strobe', '#ffffff'); luzes.push({ m: st, tipo: 'strobe' });
  }
  // naceles + tubeiras + bocais (emissores da chama)
  const bocais = [], chamas = [], Fogo = criaFogo(THREE);
  let vac = 0; const cAr = [[0xe8f6ff, 0x7fc8ff], [0xfff0b0, 0xff5a12], [0xff8a30, 0x7a1405]].map(p => p.map(h => new THREE.Color(h))), cVac = [[0xeef4ff, 0x9fc0ff], [0xb9d4ff, 0x5b62ff], [0x7c8cff, 0x2c1770]].map(p => p.map(h => new THREE.Color(h)));
  for (const s of [1, -1]) {
    const nac = nex(MeshBuilder.CreateCylinder('nac', { diameterTop: .38, diameterBottom: .5, height: .95, tessellation: 24 }, scene)); nac.rotation.x = Math.PI / 2; nac.position.set(.42 * s, -.04, -1.5); nac.material = matNac;
    const sino = nex(MeshBuilder.CreateCylinder('sino', { diameterTop: .4, diameterBottom: .48, height: .22, tessellation: 24, cap: Mesh.NO_CAP }, scene)); sino.rotation.x = Math.PI / 2; sino.position.set(.42 * s, -.04, -2.06); sino.material = bocalM;
    const miolo = nex(MeshBuilder.CreateDisc('miolo', { radius: .19, tessellation: 24 }, scene)); miolo.position.set(.42 * s, -.04, -1.98); miolo.rotation.y = Math.PI; miolo.material = emi('miolo', '#1a0800');
    const entrada = nex(MeshBuilder.CreateBox('ent', { width: .16, height: .22, depth: .5 }, scene)); entrada.position.set(.5 * s, -.02, .3); entrada.material = painel;
    const b = new TransformNode('bocal', scene); b.parent = ext; b.position.set(.42 * s, -.04, -2.1); b.rotation.x = Math.PI / 2; bocais.push(b);
    chamas.push([[0xe8f6ff, 0x7fc8ff, 1.1, 1, 3.1, 1.7], [0xfff0b0, 0xff5a12, 1.5, 0, 7.7, 1.3], [0xff8a30, 0x7a1405, 3.4, 0, 1.3, .5]].map(([a, c, e, d, sd, I]) => { // núcleo, chama e halo: mesma malha e shader do original
      const mt = Fogo.fogoMat(0, a, c, e, d, s * sd), m = converteGeometria(scene, Fogo.gChama, 'chama'); m.material = converteMaterial(scene, mt); m.parent = ext; m.position.set(.42 * s, -.04, -1.98); m.rotation.y = Math.PI; m.alphaIndex = 40; return { m, u: mt.uniforms, I }; }));
  }
  // deriva, farol anticolisão e luz de cauda
  const leme = nex(MeshBuilder.CreateBox('leme', { width: .06, height: .78, depth: .6 }, scene)); leme.position.set(0, .48, -1.35); leme.rotation.x = .2; leme.material = matDer;
  const ponta = nex(MeshBuilder.CreateBox('ponta', { width: .075, height: .1, depth: .22 }, scene)); ponta.position.set(0, .86, -1.27); ponta.material = metal;
  const beacon = nex(MeshBuilder.CreateSphere('beacon', { diameter: .09, segments: 6 }, scene)); beacon.position.set(0, .48, -.5); beacon.material = emi('beacon', '#ff3020'); luzes.push({ m: beacon, tipo: 'beacon' });
  const cauda = nex(MeshBuilder.CreateSphere('cauda', { diameter: .07, segments: 6 }, scene)); cauda.position.set(0, .82, -1.42); cauda.material = emi('cauda', '#fff4e0');
  // bicos RCS
  for (const p of [[0, 0, 1.55], [0, .12, -1.75], [.5, .05, -.25], [-.5, .05, -.25]]) { const c = nex(MeshBuilder.CreateCylinder('rcs', { diameterTop: .05, diameterBottom: .07, height: .06, tessellation: 8 }, scene)); c.position.set(...p); c.material = metal; }

  // plasma de reentrada: bainha incandescente em volta do casco, só no ar em alta velocidade
  const plasma = nex(MeshBuilder.CreateSphere('plasma', { diameter: 1, segments: 20 }, scene)); plasma.scaling.set(2.1, 1.5, 6.4); plasma.position.z = .1; plasma.setEnabled(false);
  const plasmaM = new ShaderMaterial('plasma', scene, 'feixe', { attributes: ['position', 'normal', 'uv'], uniforms: ['world', 'worldViewProjection', 'uCor', 'uK', 'uT'], needAlphaBlending: true });
  plasmaM.setVector3('uCor', new Vector3(1, .5, .15)); plasmaM.setFloat('uK', 0); plasmaM.setFloat('uT', 0); plasmaM.alphaMode = Constants.ALPHA_ADD; plasmaM.backFaceCulling = false; plasmaM.disableDepthWrite = true; plasma.material = plasmaM; plasma.renderingGroupId = 1;
  // ---------- cabine (1ª pessoa) ----------
  const OLHO = new Vector3(0, .42, .25);                           // olho do piloto (coordenadas locais, antes da escala)
  const escuro = pbr('dash', '#0b1226', 0.5, 0.5);
  const dash = MeshBuilder.CreateBox('dash', { width: .95, height: .1, depth: .34 }, scene); dash.parent = cab; dash.position.set(0, .12, .66); dash.rotation.x = -.28; dash.material = escuro;
  const visor = MeshBuilder.CreateBox('visor', { width: 1.0, height: .05, depth: .1 }, scene); visor.parent = cab; visor.position.set(0, .22, .8); visor.rotation.x = -.5; visor.material = escuro;
  const telas = [];
  for (const [x, nome] of [[-.24, 'NAV'], [.24, 'VOO']]) {
    const dt = new DynamicTexture('tela' + nome, { width: 384, height: 288 }, scene, false); const m = new StandardMaterial('tela' + nome, scene); m.emissiveTexture = dt; m.disableLighting = true; m.diffuseColor = Color3.Black(); m.specularColor = Color3.Black();
    const p = MeshBuilder.CreatePlane('tela' + nome, { width: .34, height: .25 }, scene); p.parent = cab; p.position.set(x, .182, .6); p.rotation.x = Math.PI / 2 - .28 + 0.0; p.rotation.x = 1.29; p.material = m; telas.push({ dt, nome });
  }
  const lamp = (x, hex) => { const l = MeshBuilder.CreateSphere('lamp', { diameter: .03, segments: 6 }, scene); l.parent = cab; l.position.set(x, .165, .52); l.material = emi('lamp', hex); return l; };
  const lamps = [lamp(-.06, '#3dff7a'), lamp(0, '#ffb040'), lamp(.06, '#ff3020')];
  const manche = MeshBuilder.CreateCylinder('manche', { diameter: .03, height: .2, tessellation: 10 }, scene); manche.parent = cab; manche.position.set(0, .06, .38); manche.rotation.x = -.35; manche.material = metal;
  // quadro da canopy: arco central, montantes laterais e arco frontal
  const arco = MeshBuilder.CreateTorus('arcoC', { diameter: .76, thickness: .022, tessellation: 40 }, scene); arco.parent = cab; arco.scaling.set(.9, 1, 1.7); arco.position.set(0, .22, .6); arco.material = metal;
  for (const s of [1, -1]) { const m = MeshBuilder.CreateCylinder('mont', { diameter: .03, height: .5, tessellation: 8 }, scene); m.parent = cab; m.position.set(s * .27, .34, .62); m.rotation.set(1.2, 0, s * .18); m.material = escuro; }
  function pintarTela(t, nome, st, tempo) {
    const c = t.dt.getContext(), w = 384, h = 288; c.fillStyle = '#031018'; c.fillRect(0, 0, w, h); c.strokeStyle = '#44ddff'; c.lineWidth = 3; c.strokeRect(6, 6, w - 12, h - 12);
    c.fillStyle = '#44ddff'; c.font = 'bold 26px monospace'; c.fillText(nome === 'NAV' ? 'NAV · RADAR' : 'VOO', 20, 40);
    c.font = '22px monospace';
    if (nome === 'VOO') { c.fillText('VEL  ' + st.vel, 20, 100); c.fillText('ALT  ' + st.alt, 20, 140); c.fillStyle = st.dobra ? '#ffb040' : '#44ddff'; c.fillText(st.dobra ? '≫ DOBRA' : st.piloto ? '⟳ PILOTO' : 'MANUAL', 20, 190);
      const hz = 192 + st.rol * 90; c.strokeStyle = '#44ddff'; c.beginPath(); c.moveTo(70, hz); c.lineTo(w - 70, hz); c.stroke(); }
    else { c.fillText(st.alvo, 20, 90); c.fillText(st.dist, 20, 130); c.fillText('luz ' + st.luz, 20, 170);
      const cx = w / 2, cy = 215; c.strokeStyle = '#1b6a80'; for (const r of [30, 55, 80]) { c.beginPath(); c.arc(cx, cy, r, 0, 7); c.stroke(); } c.fillStyle = '#ffb040'; c.beginPath(); c.arc(cx + st.ax * 80, cy + st.ay * 80, 6, 0, 7); c.fill(); }
    t.dt.update();
  }
  let tTela = 0;
  const alvoCab = [dash, visor, ...telas.map((_, i) => scene.getMeshByName('tela' + telas[i].nome)), manche, arco];
  void alvoCab;
  const ocultarNaCabine = [fus, cup, aro, leme, ponta, beacon, cauda];

  return {
    varrer(v) { for (const a of asas) a.asa.rotation.y += (a.s * .5 * v - a.asa.rotation.y) * .08; }, plasma(k) { plasmaM.setFloat('uK', k); plasma.setEnabled(k > .02); },
    raiz, bocais, OLHO, ESC, ext, cab, vidro, escuro,
    cabine: false,
    modo(cabine) { this.cabine = cabine; cab.setEnabled(cabine); ocultarNaCabine.forEach(m => m.setEnabled(!cabine)); },
    atualizar(t, dt, st) { plasmaM.setFloat('uT', t);
      { const emp = st.emp || 0, ik = Math.min(1.4, emp * 1.5); vac += Math.max(-dt / 1.5, Math.min(dt / 1.5, (st.vacuo ? 1 : 0) - vac)); const v = vac * vac * (3 - 2 * vac), lx = 1 + .7 * v, lz = 1 - .3 * v;
        chamas.forEach((f, i) => { const jj = 1 + .1 * Math.sin(t * 38 + i * 2) + .05 * Math.sin(t * 71), L = [[.1 * lx, .35 + 1.5 * emp], [.17 * lx, .7 + 2.4 * emp], [.324 * lx, .9 + 3.2 * emp]];
          f.forEach((c, k) => { c.m.setEnabled(emp > .04); c.m.scaling.set(L[k][0], L[k][0], L[k][1] * jj * lz); c.u.uT.value = t; c.u.uI.value = c.I * ik; c.u.uC1.value.copy(cAr[k][0]).lerp(cVac[k][0], v); c.u.uC2.value.copy(cAr[k][1]).lerp(cVac[k][1], v); }); f[0].u.uDia.value = emp > .8 ? 1 : 0; }); }
      cab.position.set((Math.random() - .5) * st.tremor * .01, (Math.random() - .5) * st.tremor * .01, 0); // cabine vibra
      vidro.emissiveColor.set(.02 + (st.perigo ? .35 : 0), .14 - (st.perigo ? .1 : 0), .2 - (st.perigo ? .15 : 0));
      for (const l of luzes) { const v = l.tipo === 'nav' ? 1 : l.tipo === 'beacon' ? (Math.sin(t * 5) > .6 ? 1 : .05) : (((t * 1.3) % 1) < .08 || ((t * 1.3) % 1 > .16 && (t * 1.3) % 1 < .24) ? 1 : 0); l.m.setEnabled(v > .5 || l.tipo === 'nav' && true); }
      if (!this.cabine) return;
      tTela -= dt; if (tTela <= 0) { tTela = .12; for (const T of telas) pintarTela(T, T.nome, st, t); }
      const sg = Math.sin(t * 3) > 0; lamps[0].setEnabled(!st.dobra); lamps[1].setEnabled(!!st.piloto || !!st.dobra); lamps[2].setEnabled(!!st.perigo && sg);
    },
  };
}
