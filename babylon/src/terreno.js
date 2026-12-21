// Terreno com relevo real (LOD simples) + vegetação 3D, perto do chão.
// A Terra usa um mapa de altura (textura) que o shader do planeta TAMBÉM lê, então cores e geometria concordam.
// Um "remendo" de malha (grade em volta da nave, relevo que some nas bordas) cobre a esfera lisa; colisão usa o mesmo relevo.
import { Mesh, MeshBuilder, VertexData, VertexBuffer, ShaderMaterial, StandardMaterial, RawTexture, Texture, Vector3, Color3, Quaternion, Matrix } from '@babylonjs/core';
import { Effect } from '@babylonjs/core';

const S = Effect.ShadersStore;
S['terrenoVertexShader'] = `
precision highp float;
attribute vec3 position; attribute vec3 normal; attribute vec3 dirP; uniform mat4 world; uniform mat4 worldViewProjection;
varying vec3 vP; varying vec3 vNw; varying vec3 vW;
void main(){ vP=dirP; vNw=normalize(mat3(world)*normal); vec4 w=world*vec4(position,1.); vW=w.xyz; gl_Position=worldViewProjection*vec4(position,1.); }`;
S['terrenoFragmentShader'] = S['planetaFragmentShader'];

// ruído de valor 3D em JS (para o mapa de altura e relevo dos outros corpos)
const h3 = (x, y, z) => { const s = Math.sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453; return s - Math.floor(s); };
const lerp = (a, b, t) => a + (b - a) * t;
function n3(x, y, z) {
  const ix = Math.floor(x), iy = Math.floor(y), iz = Math.floor(z); let fx = x - ix, fy = y - iy, fz = z - iz; fx = fx * fx * (3 - 2 * fx); fy = fy * fy * (3 - 2 * fy); fz = fz * fz * (3 - 2 * fz);
  return lerp(lerp(lerp(h3(ix, iy, iz), h3(ix + 1, iy, iz), fx), lerp(h3(ix, iy + 1, iz), h3(ix + 1, iy + 1, iz), fx), fy), lerp(lerp(h3(ix, iy, iz + 1), h3(ix + 1, iy, iz + 1), fx), lerp(h3(ix, iy + 1, iz + 1), h3(ix + 1, iy + 1, iz + 1), fx), fy), fz);
}
export const fbm = (x, y, z) => n3(x, y, z) * .5 + n3(x * 2.1, y * 2.1, z * 2.1) * .25 + n3(x * 4.3, y * 4.3, z * 4.3) * .125 + n3(x * 8.7, y * 8.7, z * 8.7) * .0625;

const HW = 1024, HH = 512, DADOS = new Uint8Array(HW * HH * 4);
export let texMapa = null;
export function mapaAltura(scene) {
  for (let j = 0; j < HH; j++) { const lat = (j / (HH - 1) - .5) * Math.PI, cl = Math.cos(lat), y = Math.sin(lat);
    for (let i = 0; i < HW; i++) { const lon = (i / (HW - 1) - .5) * 2 * Math.PI, x = cl * Math.sin(lon), z = cl * Math.cos(lon); const k = (j * HW + i) * 4; DADOS[k + 3] = 255; DADOS[k] = Math.max(0, Math.min(255, Math.round(fbm(x * 3.2, y * 3.2, z * 3.2) * 255))); DADOS[k + 1] = Math.max(0, Math.min(255, Math.round(fbm(x * 9, y * 9, z * 9) * 255))); } }
  const t = RawTexture.CreateRGBATexture(DADOS, HW, HH, scene, false, false, Texture.BILINEAR_SAMPLINGMODE); t.wrapU = t.wrapV = Texture.CLAMP_ADDRESSMODE; texMapa = t; return t;
}
function amostra(dx, dy, dz, c) { // canal c (0 altura, 1 cidades), 0..1, mesma amostragem bilinear da GPU
  const u = (Math.atan2(dx, dz) / (2 * Math.PI) + .5) * (HW - 1), v = (Math.asin(Math.max(-1, Math.min(1, dy))) / Math.PI + .5) * (HH - 1);
  const i0 = Math.floor(u), j0 = Math.floor(v), fu = u - i0, fv = v - j0, i1 = Math.min(HW - 1, i0 + 1), j1 = Math.min(HH - 1, j0 + 1);
  const g = (j, i) => DADOS[(j * HW + i) * 4 + c]; return lerp(lerp(g(j0, i0), g(j0, i1), fu), lerp(g(j1, i0), g(j1, i1), fu), fv) / 255;
}
const altura = (x, y, z) => amostra(x, y, z, 0), cidade = (x, y, z) => amostra(x, y, z, 1);
const suave = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
// relevo (u) acima da esfera lisa, na direção unitária (dx,dy,dz)
export function relevo(b, dx, dy, dz, fino) {
  const det = fino ? Math.max(0, fbm(dx * b.R * .12, dy * b.R * .12, dz * b.R * .12) - .4) * 6 : 0; // detalhe fino (só no remendo próximo; sempre ≥ 0 para não furar o remendo largo)
  if (b.nome === 'Terra') { const h = altura(dx, dy, dz), s = suave(.5, .62, h); return s * (h - .5) * 190 + det * s; }
  const K = Math.min(80, b.R * .05); return Math.max(0, fbm(dx * 5 + b.seed, dy * 5, dz * 5) - .36) * K * 2.2 + det * .5;
}

const N = 151;
function remendo(scene, ordem) {
  const mesh = new Mesh('terreno' + ordem, scene); mesh.renderingGroupId = 1; mesh.isPickable = false; mesh.alwaysSelectAsActiveMesh = true; mesh.setEnabled(false);
  const pos = new Float32Array(N * N * 3), nor = new Float32Array(N * N * 3), dirs = new Float32Array(N * N * 3), uvs = new Float32Array(N * N * 2), ind = [];
  for (let j = 0; j < N - 1; j++) for (let i = 0; i < N - 1; i++) { const a = j * N + i; ind.push(a, a + N, a + 1, a + 1, a + N, a + N + 1); }
  const vd = new VertexData(); vd.positions = pos; vd.normals = nor; vd.indices = ind; vd.uvs = uvs; vd.applyToMesh(mesh, true); mesh.setVerticesData('dirP', dirs, true, 3);
  return { mesh, pos, nor, dirs, uvs, ind, d0: null, half: 0, corpo: null, fino: ordem === 1 };
}
export function criarTerreno(scene, mundo, hTex) {
  const P = [remendo(scene, 0), remendo(scene, 1)]; // 0: largo (até 3000 u) · 1: fino (450 u, detalhe extra)
  const mats = new Map();
  const matDe = (b, ordem) => { const ch = b.nome + ordem; if (!mats.has(ch)) { const m = new ShaderMaterial('t' + ch, scene, 'terreno', { attributes: ['position', 'normal', 'dirP'], uniforms: ['world', 'worldViewProjection', 'uSun', 'uA', 'uB', 'uC', 'uTipo', 'uSeed', 'uAlt', 'uT', 'uR'], samplers: ['uHeight'] });
      m.setVector3('uA', Vector3.FromArray(b.A || [0, 0, 0])); m.setVector3('uB', Vector3.FromArray(b.B || [1, 1, 1])); m.setVector3('uC', Vector3.FromArray(b.C || [1, 1, 1])); m.setFloat('uTipo', b.tipo); m.setFloat('uSeed', b.seed); m.setFloat('uR', b.R); m.setFloat('uT', 0); m.setFloat('uAlt', 0);
      m.setVector3('uSun', new Vector3(0, 0, 1)); m.setTexture('uHeight', hTex); m.zOffset = -2 - ordem * 3; m.backFaceCulling = false; mats.set(ch, m); } return mats.get(ch); };
  // instâncias finas ancoradas: árvores (cones) e prédios (caixas), em posições determinísticas numa grade lon/lat
  const mk = (nome, cor, geo, max) => { const m = geo; m.renderingGroupId = 1; m.isPickable = false; m.alwaysSelectAsActiveMesh = true; m.setEnabled(false); const mt = new StandardMaterial(nome, scene); mt.diffuseColor = cor; mt.specularColor = Color3.Black(); m.material = mt;
    const buf = new Float32Array(max * 16); m.thinInstanceSetBuffer('matrix', buf, 16, false); return { m, buf, max, n: 0, anc: null }; };
  const ARV = mk('arvore', new Color3(.1, .32, .12), MeshBuilder.CreateCylinder('arvore', { diameterTop: 0, diameterBottom: 1, height: 1, tessellation: 6 }, scene), 1600);
  const PRE = mk('predio', new Color3(.46, .47, .52), MeshBuilder.CreateBox('predio', { size: 1 }, scene), 1400);
  const Y = new Vector3(0, 1, 0), qt = new Quaternion(), tv = new Vector3(), sv = new Vector3(), M = new Matrix();
  const st = { corpo: null, ativo: false, fino: false };
  function reconstruir(p, b, d0, half) {
    const R = b.R; p.half = half; p.d0 = d0; p.corpo = b; const { pos, nor, dirs, uvs, ind, mesh } = p;
    const ref = Math.abs(d0.y) > .95 ? { x: 1, y: 0, z: 0 } : { x: 0, y: 1, z: 0 };
    let ux = ref.y * d0.z - ref.z * d0.y, uy = ref.z * d0.x - ref.x * d0.z, uz = ref.x * d0.y - ref.y * d0.x; const ul = Math.hypot(ux, uy, uz); ux /= ul; uy /= ul; uz /= ul;
    const vx = d0.y * uz - d0.z * uy, vy = d0.z * ux - d0.x * uz, vz = d0.x * uy - d0.y * ux;
    let k = 0, ku = 0;
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
      const a = (i / (N - 1) * 2 - 1), c = (j / (N - 1) * 2 - 1), ta = a * half / R, tb = c * half / R;
      let dx = d0.x + ta * ux + tb * vx, dy = d0.y + ta * uy + tb * vy, dz = d0.z + ta * uz + tb * vz; const l = Math.hypot(dx, dy, dz); dx /= l; dy /= l; dz /= l;
      const w = 1 - suave(.78, 1, Math.max(Math.abs(a), Math.abs(c))), r = R + w * relevo(b, dx, dy, dz, p.fino) + .08;
      pos[k] = dx * r - d0.x * R; pos[k + 1] = dy * r - d0.y * R; pos[k + 2] = dz * r - d0.z * R; dirs[k] = dx; dirs[k + 1] = dy; dirs[k + 2] = dz; k += 3; uvs[ku++] = a * .5 + .5; uvs[ku++] = c * .5 + .5;
    }
    VertexData.ComputeNormals(pos, ind, nor); mesh.updateVerticesData(VertexBuffer.PositionKind, pos); mesh.updateVerticesData(VertexBuffer.NormalKind, nor); mesh.updateVerticesData('dirP', dirs);
    mesh.material = matDe(b, p.fino ? 1 : 0); mesh.refreshBoundingInfo();
  }
  function ancorar(I, b, nave, raio, cs0, filtro, escala) { // preenche I com instâncias ao redor da nave
    I.anc = { x: nave.x, y: nave.y, z: nave.z }; I.n = 0; const R = b.R, rx = nave.x - b.p.x, ry = nave.y - b.p.y, rz = nave.z - b.p.z, rl = Math.hypot(rx, ry, rz);
    const lat0 = Math.asin(ry / rl), lon0 = Math.atan2(rx, rz), cs = cs0 / R, nj = Math.ceil(raio / R / cs), cl = Math.max(.05, Math.cos(lat0)), ni = Math.ceil(raio / (R * cl) / cs), i0 = Math.round(lon0 / cs), j0 = Math.round(lat0 / cs);
    for (let j = j0 - nj; j <= j0 + nj && I.n < I.max; j++) for (let i = i0 - ni; i <= i0 + ni && I.n < I.max; i++) {
      const lat = (j + h3(i, j, 1.1) - .5) * cs, lon = (i + h3(i, j, 2.3) - .5) * cs, cla = Math.cos(lat), dx = cla * Math.sin(lon), dy = Math.sin(lat), dz = cla * Math.cos(lon);
      const f = filtro(i, j, dx, dy, dz); if (!f) continue;
      const rr = R + relevo(b, dx, dy, dz, true), px = b.p.x + dx * rr - I.anc.x, py = b.p.y + dy * rr - I.anc.y, pz = b.p.z + dz * rr - I.anc.z; if (Math.hypot(px, py, pz) > raio) continue;
      const s = escala(i, j); tv.copyFromFloats(dx, dy, dz); Quaternion.FromUnitVectorsToRef(Y, tv, qt); sv.copyFromFloats(s[0], s[1], s[2]);
      Matrix.ComposeToRef(sv, qt, tv.copyFromFloats(px + dx * s[1] * .5, py + dy * s[1] * .5, pz + dz * s[1] * .5), M); M.copyToArray(I.buf, I.n * 16); I.n++;
    }
    I.m.thinInstanceCount = I.n; I.m.thinInstanceBufferUpdated('matrix');
  }
  const ehCidade = (dx, dy, dz) => { const h = altura(dx, dy, dz); return cidade(dx, dy, dz) > .64 && h > .54 && h < .62; };
  return {
    st,
    achaCidade() { for (let j = 0; j < 400; j++) for (let i = 0; i < 800; i++) { const lat = (j / 400 - .5) * Math.PI * .8, lon = (i / 800 - .5) * 2 * Math.PI, c = Math.cos(lat), x = c * Math.sin(lon), y = Math.sin(lat), z = c * Math.cos(lon); if (ehCidade(x, y, z)) return [x, y, z]; } return null; },
    atualizar(b, nave, alt, sunV, t) {
      const ok = b && !b.deep && (b.tipo === 0 || b.tipo === 1 || b.tipo === 3) && b.mat && alt < Math.min(1800, b.R * 1.2);
      if (!ok) { P.forEach(p => p.mesh.setEnabled(false)); ARV.m.setEnabled(false); PRE.m.setEnabled(false); st.ativo = false; st.corpo = null; return; }
      const rx = nave.x - b.p.x, ry = nave.y - b.p.y, rz = nave.z - b.p.z, rl = Math.hypot(rx, ry, rz), d = { x: rx / rl, y: ry / rl, z: rz / rl };
      st.corpo = b; st.ativo = true;
      P.forEach((p, k) => {
        const half = k === 0 ? Math.min(3000, b.R * .8) : Math.min(450, b.R * .25), longe = p.d0 && p.corpo === b ? Math.hypot((d.x - p.d0.x) * b.R, (d.y - p.d0.y) * b.R, (d.z - p.d0.z) * b.R) : 1e9;
        if (p.corpo !== b || longe > half * .3) reconstruir(p, b, d, half);
        p.mesh.setEnabled(k === 0 || alt < 350); p.mesh.position.copyFromFloats(b.p.x + p.d0.x * b.R - nave.x, b.p.y + p.d0.y * b.R - nave.y, b.p.z + p.d0.z * b.R - nave.z);
        const m = p.mesh.material; m.setVector3('uSun', sunV); m.setFloat('uAlt', alt); m.setFloat('uT', t);
      });
      st.fino = alt < 350;
      if (b.nome === 'Terra' && alt < 600) {
        for (const [I, raio, cs, filtro, esc] of [
          [ARV, 400, 11, (i, j, x, y, z) => { if (h3(i * 1.31, j * 2.17, 5.5) < .55) return false; const h = altura(x, y, z); return h > .57 && h < .8 && cidade(x, y, z) < .62; }, (i, j) => { const a = 5 + h3(i, j, 7.7) * 6; return [a * .5, a, a * .5]; }],
          [PRE, 380, 9, (i, j, x, y, z) => h3(i * 1.7, j * 1.3, 8.8) > .35 && ehCidade(x, y, z), (i, j) => { const w = 4 + h3(i, j, 3.3) * 3, a = 6 + Math.pow(h3(i, j, 4.4), 2) * 34; return [w, a, w]; }]]) {
          if (!I.anc || Math.hypot(nave.x - I.anc.x, nave.y - I.anc.y, nave.z - I.anc.z) > 120 || !I.m.isEnabled()) ancorar(I, b, nave, raio, cs, filtro, esc);
          I.m.setEnabled(true); I.m.position.copyFromFloats(I.anc.x - nave.x, I.anc.y - nave.y, I.anc.z - nave.z);
        }
      } else { ARV.m.setEnabled(false); PRE.m.setEnabled(false); }
    },
    solo(b, nave) { if (!st.ativo || st.corpo !== b) return 0; const rx = nave.x - b.p.x, ry = nave.y - b.p.y, rz = nave.z - b.p.z, rl = Math.hypot(rx, ry, rz); return relevo(b, rx / rl, ry / rl, rz / rl, st.fino); },
  };
}
