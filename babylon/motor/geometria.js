// GEOMETRIA: vértices, índices e instâncias em buffers do Babylon; desenho por tipo.
import { VertexBuffer } from '@babylonjs/core/Buffers/buffer.js';
import { N } from './nucleo.js';
export function WebGLAttributes() {
  const mapa = new WeakMap();
  return {
    get(a) { return mapa.get(a); }, remove(a) { const d = mapa.get(a); if (d) { N.eng._releaseBuffer(d.buffer); mapa.delete(a); } },
    update(a, tipo) {
      const e = N.eng, ix = tipo === 34963; let d = mapa.get(a); if (d && d.version === a.version && d.tam === a.array.byteLength) return;
      if (d && d.tam !== a.array.byteLength) { e._releaseBuffer(d.buffer); d = undefined; }
      if (!d) { const v = a.array, movel = a.usage !== 35044; if (a.onUploadCallback) a.onUploadCallback();
        const t = v instanceof Float32Array ? 5126 : v instanceof Uint16Array ? 5123 : v instanceof Uint32Array ? 5125 : v instanceof Int16Array ? 5122 : v instanceof Int32Array ? 5124 : v instanceof Int8Array ? 5120 : 5121;
        mapa.set(a, { buffer: ix ? e.createIndexBuffer(v, movel) : movel ? e.createDynamicVertexBuffer(v) : e.createVertexBuffer(v), type: t, bytesPerElement: v.BYTES_PER_ELEMENT, version: a.version, tam: v.byteLength }); return; }
      d.version = a.version; const v = a.array;
      if (ix) { e.updateDynamicIndexBuffer(d.buffer, v); return; }
      const R = a.updateRanges && a.updateRanges.length ? a.updateRanges : null;
      if (R) { for (const r of R) e.updateDynamicVertexBuffer(d.buffer, v.subarray(r.start, r.start + r.count), r.start * v.BYTES_PER_ELEMENT); a.clearUpdateRanges(); } else e.updateDynamicVertexBuffer(d.buffer, v);
    } };
}
export function WebGLBindingStates(gl, attributes) {
  const mapa = new WeakMap(); // geometria → programa → arranjo pronto
  const pega = a => attributes.get(a);
  function setup(o, material, prog, geo, index) {
    if (index) attributes.update(index, 34963); const e = N.eng, A = prog.atributos, G = geo.attributes; let g = mapa.get(geo); if (!g) mapa.set(geo, g = new Map());
    const chave = prog.id + (material.wireframe ? 'w' : '') + (o.isInstancedMesh ? 'i' + o.id : ''); let s = g.get(chave), ib = index ? pega(index).buffer : null, igual = !!s && s.ib === ib;
    if (igual) for (let i = 0; i < A.length; i++) { const at = fonte(A[i], o, G), d = at && pega(at); if ((d && d.buffer) !== s.bufs[i]) { igual = false; break; } }
    if (!igual) {
      if (s && s.vao) e.releaseVertexArrayObject(s.vao); const vb = {}, bufs = [];
      for (const n of A) { const at = fonte(n, o, G), d = at && pega(at); bufs.push(d && d.buffer); if (!d) continue; const m4 = /^iM(\d)$/.exec(n), inst = at.isInstancedBufferAttribute; let tam = at.itemSize, off = 0, passo = tam * d.bytesPerElement; if (m4) { tam = 4; off = m4[1] * 16; passo = 64; }
        if (inst && !o.isInstancedMesh && geo._maxInstanceCount === undefined) geo._maxInstanceCount = at.meshPerAttribute * at.count;
        vb[n] = new VertexBuffer(e, d.buffer, n, { updatable: true, stride: passo, instanced: !!inst || !!prog.pontos, offset: off, size: tam, type: d.type, normalized: !!at.normalized, useBytes: true, divisor: inst ? at.meshPerAttribute || 1 : 1 }); }
      s = { ib, bufs, vb, vao: null }; if (!N.gpu) s.vao = e.recordVertexArrayObject(vb, ib, prog.program); g.set(chave, s);
    }
    if (s.vao) e.bindVertexArrayObject(s.vao, ib); else e.bindBuffers(s.vb, ib, prog.program);
    N.pontos = prog.pontos;
  }
  const fonte = (n, o, G) => n.length === 3 && n.startsWith('iM') ? o.instanceMatrix : n === 'instanceColor' ? o.instanceColor || G.instanceColor : G[n];
  const solta = geo => { const g = mapa.get(geo); if (!g) return; for (const s of g.values()) if (s.vao) N.eng.releaseVertexArrayObject(s.vao); mapa.delete(geo); };
  return { setup, reset() {}, resetDefaultState() {}, dispose() {}, releaseStatesOfGeometry: solta, releaseStatesOfProgram() {}, initAttributes() {}, enableAttribute() {}, disableUnusedAttributes() {} };
}
const MODO = { 0: 3, 1: 4, 2: 5, 3: 6, 4: 0, 5: 7, 6: 8 }; // modo do WebGL → modo do Babylon
function Desenho(info, indexado) {
  let modo = 4;
  this.setMode = m => { modo = m; }; this.setIndex = () => {};
  const vai = (ini, n, inst) => { if (n <= 0) return; const e = N.eng;
    if (N.gpu && N.pontos) e.drawArraysType(0, 0, 6, n); // WebGPU não tem pontos com tamanho: cada ponto vira um quadradinho instanciado
    else if (indexado) e.drawElementsType(MODO[modo], ini, n, inst); else e.drawArraysType(MODO[modo], ini, n, inst); info.update(n, modo, inst || 1); };
  this.render = (ini, n) => vai(ini, n, 0); this.renderInstances = (ini, n, q) => { if (q > 0) vai(ini, n, q); }; this.renderMultiDraw = () => {}; this.renderMultiDrawInstances = () => {};
}
export function WebGLBufferRenderer(gl, ext, info) { Desenho.call(this, info, false); }
export function WebGLIndexedBufferRenderer(gl, ext, info) { Desenho.call(this, info, true); }
