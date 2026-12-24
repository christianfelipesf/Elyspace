// GLSL: resolve #if/#ifdef, achata as luzes (estruturas não passam para o WebGPU) e lista atributos e uniformes.
const semComentario = s => s.replace(/\/\*[\s\S]*?\*\//g, ' ').replace(/\/\/[^\n]*/g, '');
export function condicionais(src) {
  const M = new Map([['GL_ES', '1'], ['__VERSION__', '300'], ['GL_FRAGMENT_PRECISION_HIGH', '1']]), out = [], P = []; let on = true;
  const val = x => { x = x.replace(/defined\s*\(\s*(\w+)\s*\)|defined\s+(\w+)/g, (_, a, b) => M.has(a || b) ? '1' : '0'); for (let k = 0; k < 6; k++) x = x.replace(/\b[A-Za-z_]\w*\b/g, w => M.has(w) ? '(' + (M.get(w) || '1') + ')' : '0'); return !!Function('return (' + x + ')')(); };
  for (const l of semComentario(src).replace(/\\\n/g, ' ').split('\n')) {
    const m = /^\s*#\s*(\w+)\s*(.*)$/.exec(l); if (!m) { if (on && l.trim()) out.push(l); continue; } const [, d, r] = m;
    if (d === 'ifdef' || d === 'ifndef' || d === 'if') { const v = on && (d === 'if' ? val(r) : M.has(r.trim().split(/\s/)[0]) === (d === 'ifdef')); P.push({ pai: on, foi: v }); on = v; }
    else if (d === 'elif') { const t = P[P.length - 1]; on = t.pai && !t.foi && val(r); if (on) t.foi = true; }
    else if (d === 'else') { const t = P[P.length - 1]; on = t.pai && !t.foi; t.foi = true; }
    else if (d === 'endif') on = P.pop().pai;
    else if (on) { if (d === 'define') { const q = /^(\w+)(\([^)]*\))?\s*(.*)$/.exec(r); if (!q[2]) M.set(q[1], q[3].trim()); } else if (d === 'undef') M.delete(r.trim()); if (!/^\s*#\s*define\s+SHADER_(NAME|TYPE)/.test(l)) out.push(l.trim()); }
  }
  return { s: out.join('\n'), M };
}
const tam = (x, M, s) => { let v = x.trim(); for (let i = 0; i < 4 && M.has(v); i++) v = M.get(v); if (/^\d+$/.test(v)) return +v; const c = new RegExp('const\\s+int\\s+' + v + '\\s*=\\s*(\\d+)').exec(s); if (c) return +c[1]; throw Error('GLSL: tamanho de vetor desconhecido: ' + x); };
// devolve o texto pronto e enche U (nome → { nome, tipo, n, grupo, campo })
export function uniformes(src, U) {
  let { s, M } = condicionais(src); const E = {}; s.replace(/struct\s+(\w+)\s*\{([^}]*)\}\s*;/g, (_, n, c) => { E[n] = c.split(';').map(x => x.trim()).filter(Boolean).flatMap(x => { const m = /^(?:highp |mediump |lowp )?(\w+)\s+(.+)$/.exec(x); return m[2].split(',').map(k => ({ tipo: m[1], campo: k.trim() })); }); });
  const trocas = [];
  s = s.replace(/\buniform\s+((?:lowp|mediump|highp)\s+)?(\w+)\s+([^;{]+);/g, (_, pr, tipo, nomes) => nomes.split(',').map(k => {
    const m = /^(\w+)\s*(?:\[\s*([^\]]+)\s*\])?$/.exec(k.trim()), nome = m[1], n = m[2] ? tam(m[2], M, s) : 0;
    if (E[tipo]) { trocas.push([nome, tipo]); return E[tipo].map(c => { const u = nome + '_' + c.campo; const b = c.tipo === 'bool' ? 'float' : c.tipo; U[u] = { nome: u, tipo: b, n: n || 1, vetor: true, grupo: nome, campo: c.campo }; return `uniform ${b} ${u}[${n || 1}];`; }).join('\n'); }
    if (n && /sampler/.test(tipo)) { U[nome] = { nome, tipo, n, soltos: true }; trocas.push([nome, null]); return Array.from({ length: n }, (_, i) => `uniform ${pr || ''}${tipo} ${nome}_${i};`).join('\n'); }
    if (tipo === 'bool' || tipo === 'int') { U[nome] = { nome: 'b_' + nome, tipo: 'float', n, origem: nome }; return `uniform float b_${nome};\n#define ${nome} (${tipo === 'bool' ? `b_${nome}>.5` : `int(b_${nome}+.5)`})`; }
    U[nome] = { nome, tipo, n }; return `uniform ${pr || ''}${tipo} ${nome}${n ? `[${n}]` : ''};`;
  }).join('\n'));
  for (const [nome, tipo] of trocas) s = s.replace(new RegExp('\\b' + nome + '\\s*\\[\\s*([^\\]]+?)\\s*\\]\\s*(\\.\\s*(\\w+))?', 'g'), (_, i, p, campo) => !tipo ? `${nome}_${i}${p || ''}` : campo ? `${nome}_${campo}[${i}]` : `${tipo}(${E[tipo].map(c => `${nome}_${c.campo}[${i}]`).join(',')})`);
  return s;
}
export function atributos(vs) {
  const A = []; vs = vs.replace(/\battribute\s+mat4\s+instanceMatrix\s*;/, 'attribute vec4 iM0;\nattribute vec4 iM1;\nattribute vec4 iM2;\nattribute vec4 iM3;\n#define instanceMatrix mat4(iM0,iM1,iM2,iM3)');
  vs = vs.replace(/\b(attribute|in)\s+((?:highp|mediump|lowp)\s+)?((?:vec|float|int|ivec|uvec)\w*)\s+([\w\s,]+);/g, (_, q, p, t, n) => n.split(',').map(x => { A.push(x.trim()); return `${q} ${t} ${x.trim()};`; }).join('\n'));
  return { vs, A };
}
