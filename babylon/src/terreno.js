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

const HW = 1024, HH = 512, DADOS = new Uint8Array(HW * HH);
export let texMapa = null;
export function mapaAltura(scene) {
  for (let j = 0; j < HH; j++) { const lat = (j / (HH - 1) - .5) * Math.PI, cl = Math.cos(lat), y = Math.sin(lat);
    for (let i = 0; i < HW; i++) { const lon = (i / (HW - 1) - .5) * 2 * Math.PI, x = cl * Math.sin(lon), z = cl * Math.cos(lon); DADOS[j * HW + i] = Math.max(0, Math.min(255, Math.round(fbm(x * 3.2, y * 3.2, z * 3.2) * 255))); } }
  const t = RawTexture.CreateRTexture(DADOS, HW, HH, scene, false, false, Texture.BILINEAR_SAMPLINGMODE); t.wrapU = t.wrapV = Texture.CLAMP_ADDRESSMODE; texMapa = t; return t;
}
function altura(dx, dy, dz) { // 0..1, mesma amostragem bilinear da GPU
  const u = (Math.atan2(dx, dz) / (2 * Math.PI) + .5) * (HW - 1), v = (Math.asin(Math.max(-1, Math.min(1, dy))) / Math.PI + .5) * (HH - 1);
  const i0 = Math.floor(u), j0 = Math.floor(v), fu = u - i0, fv = v - j0, i1 = Math.min(HW - 1, i0 + 1), j1 = Math.min(HH - 1, j0 + 1);
  return lerp(lerp(DADOS[j0 * HW + i0], DADOS[j0 * HW + i1], fu), lerp(DADOS[j1 * HW + i0], DADOS[j1 * HW + i1], fu), fv) / 255;
}
const suave = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
// relevo (u) acima da esfera lisa, na direção unitária (dx,dy,dz)
export function relevo(b, dx, dy, dz) {
  if (b.nome === 'Terra') { const h = altura(dx, dy, dz); return suave(.5, .62, h) * (h - .5) * 190; }
  const K = Math.min(80, b.R * .05); return Math.max(0, fbm(dx * 5 + b.seed, dy * 5, dz * 5) - .36) * K * 2.2;
}

const N = 151;
export function criarTerreno(scene, mundo, hTex) {
  const mesh = new Mesh('terreno', scene); mesh.renderingGroupId = 1; mesh.isPickable = false; mesh.alwaysSelectAsActiveMesh = true; mesh.setEnabled(false);
  const pos = new Float32Array(N * N * 3), nor = new Float32Array(N * N * 3), dirs = new Float32Array(N * N * 3), uvs = new Float32Array(N * N * 2), ind = [];
  for (let j = 0; j < N - 1; j++) for (let i = 0; i < N - 1; i++) { const a = j * N + i; ind.push(a, a + N, a + 1, a + 1, a + N, a + N + 1); }
  const vd = new VertexData(); vd.positions = pos; vd.normals = nor; vd.indices = ind; vd.uvs = uvs; vd.applyToMesh(mesh, true); mesh.setVerticesData('dirP', dirs, true, 3);
  const mats = new Map();
  const matDe = b => { if (!mats.has(b)) { const m = new ShaderMaterial('t' + b.nome, scene, 'terreno', { attributes: ['position', 'normal', 'dirP'], uniforms: ['world', 'worldViewProjection', 'uSun', 'uA', 'uB', 'uC', 'uTipo', 'uSeed', 'uAlt', 'uT', 'uR'], samplers: ['uHeight'] });
      m.setVector3('uA', Vector3.FromArray(b.A || [0, 0, 0])); m.setVector3('uB', Vector3.FromArray(b.B || [1, 1, 1])); m.setVector3('uC', Vector3.FromArray(b.C || [1, 1, 1])); m.setFloat('uTipo', b.tipo); m.setFloat('uSeed', b.seed); m.setFloat('uR', b.R); m.setFloat('uT', 0); m.setFloat('uAlt', 0);
      m.setVector3('uSun', new Vector3(0, 0, 1)); m.setTexture('uHeight', hTex); m.zOffset = -2; m.backFaceCulling = false; mats.set(b, m); } return mats.get(b); };
  // árvores: instâncias finas de um cone, posições determinísticas numa grade lon/lat
  const arv = MeshBuilder.CreateCylinder('arvore', { diameterTop: 0, diameterBottom: 1, height: 1, tessellation: 6 }, scene); arv.renderingGroupId = 1; arv.isPickable = false; arv.alwaysSelectAsActiveMesh = true; arv.setEnabled(false);
  const mt = new StandardMaterial('arvore', scene); mt.diffuseColor = new Color3(.1, .32, .12); mt.specularColor = Color3.Black(); arv.material = mt;
  const MAXA = 1600, mbuf = new Float32Array(MAXA * 16); let nArv = 0, ancora = null;
  arv.thinInstanceSetBuffer('matrix', mbuf, 16, false);
  const Y = new Vector3(0, 1, 0), qt = new Quaternion(), tv = new Vector3(), sv = new Vector3(), M = new Matrix();
  const st = { corpo: null, d0: null, ativo: false, half: 0 };
  function reconstruir(b, d0) {
    const R = b.R, half = Math.min(3000, R * .8); st.half = half; st.d0 = d0;
    const ref = Math.abs(d0.y) > .95 ? { x: 1, y: 0, z: 0 } : { x: 0, y: 1, z: 0 };
    let ux = ref.y * d0.z - ref.z * d0.y, uy = ref.z * d0.x - ref.x * d0.z, uz = ref.x * d0.y - ref.y * d0.x; const ul = Math.hypot(ux, uy, uz); ux /= ul; uy /= ul; uz /= ul;
    const vx = d0.y * uz - d0.z * uy, vy = d0.z * ux - d0.x * uz, vz = d0.x * uy - d0.y * ux;
    let k = 0, kd = 0, ku = 0;
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
      const a = (i / (N - 1) * 2 - 1), c = (j / (N - 1) * 2 - 1), ta = a * half / R, tb = c * half / R;
      let dx = d0.x + ta * ux + tb * vx, dy = d0.y + ta * uy + tb * vy, dz = d0.z + ta * uz + tb * vz; const l = Math.hypot(dx, dy, dz); dx /= l; dy /= l; dz /= l;
      const w = 1 - suave(.78, 1, Math.max(Math.abs(a), Math.abs(c))), r = R + w * relevo(b, dx, dy, dz) + .08;
      pos[k] = dx * r - d0.x * R; pos[k + 1] = dy * r - d0.y * R; pos[k + 2] = dz * r - d0.z * R; dirs[kd] = dx; dirs[kd + 1] = dy; dirs[kd + 2] = dz; k += 3; kd += 3; uvs[ku++] = a * .5 + .5; uvs[ku++] = c * .5 + .5;
    }
    VertexData.ComputeNormals(pos, ind, nor); mesh.updateVerticesData(VertexBuffer.PositionKind, pos); mesh.updateVerticesData(VertexBuffer.NormalKind, nor); mesh.updateVerticesData('dirP', dirs);
    mesh.material = matDe(b); mesh.refreshBoundingInfo();
  }
  function plantar(b, nave) { // árvores em volta da nave (só na Terra, em terra firme com floresta)
    ancora = { x: nave.x, y: nave.y, z: nave.z }; nArv = 0; const R = b.R, rx = nave.x - b.p.x, ry = nave.y - b.p.y, rz = nave.z - b.p.z, rl = Math.hypot(rx, ry, rz);
    const lat0 = Math.asin(ry / rl), lon0 = Math.atan2(rx, rz), cs = 11 / R, nj = Math.ceil(380 / R / cs), cl = Math.max(.05, Math.cos(lat0)), ni = Math.ceil(380 / (R * cl) / cs);
    const i0 = Math.round(lon0 / cs), j0 = Math.round(lat0 / cs);
    for (let j = j0 - nj; j <= j0 + nj && nArv < MAXA; j++) for (let i = i0 - ni; i <= i0 + ni && nArv < MAXA; i++) {
      const hh = h3(i * 1.31, j * 2.17, 5.5); if (hh < .55) continue;
      const lat = (j + h3(i, j, 1.1) - .5) * cs, lon = (i + h3(i, j, 2.3) - .5) * cs * 1.0, cla = Math.cos(lat);
      const dx = cla * Math.sin(lon), dy = Math.sin(lat), dz = cla * Math.cos(lon), h = altura(dx, dy, dz); if (h < .57 || h > .8) continue;
      const rr = R + relevo(b, dx, dy, dz), px = b.p.x + dx * rr - ancora.x, py = b.p.y + dy * rr - ancora.y, pz = b.p.z + dz * rr - ancora.z; if (Math.hypot(px, py, pz) > 400) continue;
      const alt = 5 + h3(i, j, 7.7) * 6; tv.copyFromFloats(dx, dy, dz); Quaternion.FromUnitVectorsToRef(Y, tv, qt); sv.copyFromFloats(alt * .5, alt, alt * .5);
      Matrix.ComposeToRef(sv, qt, tv.copyFromFloats(px + dx * alt * .5, py + dy * alt * .5, pz + dz * alt * .5), M); M.copyToArray(mbuf, nArv * 16); nArv++;
    }
    arv.thinInstanceCount = nArv; arv.thinInstanceBufferUpdated('matrix');
  }
  return {
    st,
    // nave: posição em dupla precisão; sun/alt/t: valores do material do planeta
    atualizar(b, nave, alt, sunV, t) {
      const ok = b && !b.deep && (b.tipo === 0 || b.tipo === 1 || b.tipo === 3) && b.mat && alt < Math.min(1800, b.R * 1.2);
      if (!ok) { mesh.setEnabled(false); arv.setEnabled(false); st.ativo = false; st.corpo = null; return; }
      const rx = nave.x - b.p.x, ry = nave.y - b.p.y, rz = nave.z - b.p.z, rl = Math.hypot(rx, ry, rz), d = { x: rx / rl, y: ry / rl, z: rz / rl };
      const longe = st.d0 && st.corpo === b ? Math.hypot((d.x - st.d0.x) * b.R, (d.y - st.d0.y) * b.R, (d.z - st.d0.z) * b.R) : 1e9;
      if (st.corpo !== b || longe > st.half * .3) { st.corpo = b; reconstruir(b, d); }
      st.ativo = true; mesh.setEnabled(true);
      mesh.position.copyFromFloats(b.p.x + st.d0.x * b.R - nave.x, b.p.y + st.d0.y * b.R - nave.y, b.p.z + st.d0.z * b.R - nave.z);
      const m = mesh.material; m.setVector3('uSun', sunV); m.setFloat('uAlt', alt); m.setFloat('uT', t);
      if (b.nome === 'Terra' && alt < 600) { if (!ancora || Math.hypot(nave.x - ancora.x, nave.y - ancora.y, nave.z - ancora.z) > 120 || !arv.isEnabled()) { plantar(b, nave); } arv.setEnabled(true); arv.position.copyFromFloats(ancora.x - nave.x, ancora.y - nave.y, ancora.z - nave.z); } else arv.setEnabled(false);
    },
    // relevo sob a nave (para colisão): u acima da esfera lisa
    solo(b, nave) { if (!st.ativo || st.corpo !== b) return 0; const rx = nave.x - b.p.x, ry = nave.y - b.p.y, rz = nave.z - b.p.z, rl = Math.hypot(rx, ry, rz); return relevo(b, rx / rl, ry / rl, rz / rl); },
  };
}
