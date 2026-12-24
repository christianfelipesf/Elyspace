// PROGRAMA: o Three monta o texto do shader; aqui ele vira um Effect do Babylon, com os uniformes enviados pelo motor.
import { Effect } from '@babylonjs/core/Materials/effect.js';
import { ThinTexture } from '@babylonjs/core/Materials/Textures/thinTexture.js';
import { N } from './nucleo.js';
import { uniformes, atributos } from './glsl.js';
import { paraGPU } from './wgsl.js';
let ids = 0;
const vazio = {}; function semTextura(tipo) { const e = N.eng; return vazio[tipo] || (vazio[tipo] = new ThinTexture(/3D/.test(tipo) ? e.emptyTexture3D : /Cube/.test(tipo) ? e.emptyCubeTexture : /Array/.test(tipo) ? e.emptyTexture2DArray : e.emptyTexture)); }
const LAR = { float: 1, vec2: 2, vec3: 3, vec4: 4, mat3: 9, mat4: 16 };
function poe(b, o, v, l) { // qualquer forma que o Three aceita → números seguidos
  if (typeof v === 'number') b[o] = v; else if (typeof v === 'boolean') b[o] = v ? 1 : 0; else if (v.elements) b.set(v.elements, o); else if (v.isColor) { b[o] = v.r; b[o + 1] = v.g; b[o + 2] = v.b; } else if (v.x !== undefined) { b[o] = v.x; b[o + 1] = v.y; if (l > 2) b[o + 2] = v.z; if (l > 3) b[o + 3] = v.w; } else for (let i = 0; i < l; i++) b[o + i] = v[i];
}
class Uniforme {
  constructor(ef, d, id) { this.ef = ef; this.d = d; this.id = id; this.am = /sampler/.test(d.tipo); this.l = LAR[d.tipo] || 0; if (!this.am) this.b = new Float32Array(this.l * Math.max(1, d.n)); }
  preparar(v, tx) { if (!this.am) return; if (this.d.soltos) { this.t = []; for (let i = 0; i < this.d.n; i++) this.t[i] = v && v[i] ? tx.pronta(v[i].isTexture ? v[i] : v[i].texture) : null; } else this.t = v ? tx.pronta(v) : null; }
  setValue(_, v, tx) {
    const { ef, d, b, l } = this, n = d.nome;
    if (this.am) { this.preparar(v, tx); this.ligar(); return; }
    if (v === undefined || v === null) return;
    if (d.n || d.vetor) { if (v.isVector2 === undefined && v.length !== undefined && typeof v[0] === 'number') b.set(v.length > b.length ? v.subarray ? v.subarray(0, b.length) : v.slice(0, b.length) : v); else for (let i = 0; i < d.n && i < v.length; i++) poe(b, i * l, d.campo ? v[i][d.campo] : v[i], l); }
    else poe(b, 0, v, l);
    if (l === 16) ef.setMatrices(n, b); else if (l === 9) d.n ? ef.setMatrix3x3(n, b) : ef.setMatrix3x3(n, b);
    else if (d.n || d.vetor) l === 1 ? ef.setFloatArray(n, b) : l === 2 ? ef.setFloatArray2(n, b) : l === 3 ? ef.setFloatArray3(n, b) : ef.setFloatArray4(n, b);
    else l === 1 ? ef.setFloat(n, b[0]) : l === 2 ? ef.setFloat2(n, b[0], b[1]) : l === 3 ? ef.setFloat3(n, b[0], b[1], b[2]) : ef.setFloat4(n, b[0], b[1], b[2], b[3]);
  }
  ligar() { const { ef, d, t } = this; if (d.soltos) t.forEach((x, i) => ef.setTexture(d.nome + '_' + i, x || semTextura(d.tipo))); else ef.setTexture(d.nome, t || semTextura(d.tipo)); }
}
class Grupo { constructor(id) { this.id = id; this.c = []; } setValue(g, v) { if (v) for (const u of this.c) u.setValue(g, v); } }
export class WebGLUniforms {
  constructor(ef, U) { this.seq = []; this.map = {}; for (const k in U) { const d = U[k], u = new Uniforme(ef, d, d.grupo || k); if (d.grupo) { let g = this.map[d.grupo]; if (!g) { g = this.map[d.grupo] = new Grupo(d.grupo); this.seq.push(g); } g.c.push(u); } else { this.map[k] = u; this.seq.push(u); } } }
  setValue(g, n, v, tx) { const u = this.map[n]; if (u !== undefined) u.setValue(g, v, tx); }
  setOptional(g, o, n) { if (o[n] !== undefined) this.setValue(g, n, o[n]); }
  // primeiro envia todas as texturas, depois liga: enviar uma no meio soltaria a que já estava ligada
  static upload(g, seq, vals, tx) { for (const u of seq) if (u.am) u.preparar(vals[u.id].value, tx); for (const u of seq) { const v = vals[u.id]; if (u.am) u.ligar(); else if (v.needsUpdate !== false) u.setValue(g, v.value, tx); } }
  static seqWithValue(seq, vals) { return seq.filter(u => u.id in vals); }
}
export function montar(p, vs, fs, par, chave) {
  const U = {}; let a = atributos(uniformes(vs, U)), v = a.vs, f = uniformes(fs, U), A = a.A; p.pontos = N.gpu && /\bgl_PointSize\b/.test(v);
  if (N.gpu) { const g = paraGPU(v, f, A, U, p.pontos); v = g.vs; f = g.fs; A = g.A; }
  const nomes = [], sam = []; for (const k in U) { const d = U[k]; if (/sampler/.test(d.tipo)) { if (d.soltos) for (let i = 0; i < d.n; i++) sam.push(d.nome + '_' + i); else sam.push(d.nome); } else nomes.push(d.nome); }
  const nome = 'ely' + ids; Effect.ShadersStore; const ef = N.eng.createEffect({ vertexSource: v, fragmentSource: f, spectorName: (par.shaderName || nome) }, { attributes: A, uniformsNames: nomes, samplers: sam, uniformBuffersNames: [], defines: '#define ELY' + ids + '\n', onError: (e, m) => { console.error('SHADER ' + par.shaderName + ' ' + par.shaderType + '\n' + String(m).slice(0, 1500)); } }, N.eng);
  let us = null; Object.assign(p, { type: par.shaderType, name: par.shaderName, id: ids++, cacheKey: chave, usedTimes: 1, program: ef, atributos: A, getUniforms: () => us || (us = new WebGLUniforms(ef, U)), getAttributes: () => ({}), isReady: () => ef.isReady(), destroy() { ef.dispose(); } }); return p;
}
