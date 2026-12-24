// ESTADO: mistura, profundidade, faces, recorte e janela, na forma que o renderizador pede, aplicados pelo motor do Babylon.
import { NoBlending, NormalBlending, AdditiveBlending, SubtractiveBlending, MultiplyBlending, CustomBlending, DoubleSide, BackSide } from 'three';
import { N } from './nucleo.js';
const EQ = { 100: 32774, 101: 32778, 102: 32779, 103: 32775, 104: 32776 };
const FA = { 200: 0, 201: 1, 202: 768, 203: 769, 204: 770, 205: 771, 206: 772, 207: 773, 208: 774, 209: 775, 210: 776, 211: 32769, 212: 32770, 213: 32771, 214: 32772 };
const FU = [512, 519, 513, 515, 514, 518, 516, 517]; // Never Always Less LessEqual Equal GreaterEqual Greater NotEqual
export function WebGLState(gl) {
  const e = N.eng, limpa = { r: 0, g: 0, b: 0, a: 0 }; let atual = null, sujo = false, tesoura = false, tR = [0, 0, 1, 1], jR = '';
  const mistura = (on, a, b, c, d, q1 = 32774, q2 = q1) => { const s = e.alphaState; s.alphaBlend = on; if (on) { s.setAlphaBlendFunctionParameters(a, b, c, d); s.setAlphaEquationParameters(q1, q2); }
    if (N.gpu) { e._cacheRenderPipeline.setAlphaBlendEnabled(on); if (on) e._cacheRenderPipeline.setAlphaBlendFactors([a, b, c, d], [q1, q2]); } };
  function setBlending(t, q, s, d, qa, sa, da, cor, alfa, pre) {
    if (t === NoBlending) return mistura(false);
    if (t === CustomBlending) return mistura(true, FA[s], FA[d], FA[sa ?? s], FA[da ?? d], EQ[q], EQ[qa ?? q]);
    if (t === AdditiveBlending) return pre ? mistura(true, 1, 1, 1, 1) : mistura(true, 770, 1, 770, 1);
    if (t === SubtractiveBlending) return pre ? mistura(true, 0, 769, 0, 1) : mistura(true, 0, 769, 0, 769);
    if (t === MultiplyBlending) return mistura(true, 0, 768, 0, pre ? 770 : 768);
    return mistura(true, pre ? 1 : 770, 771, 1, 771);
  }
  const prof = { setTest(v) { e.depthCullingState.depthTest = v; }, setMask(v) { e.depthCullingState.depthMask = v; }, setFunc(f) { e.depthCullingState.depthFunc = FU[f]; }, setLocked() {}, setClear() {}, reset() {} };
  const cor = { setMask(v) { e.setColorWrite(!!v); }, setLocked() {}, setClear(r, g, b, a, pre) { if (pre) { r *= a; g *= a; b *= a; } limpa.r = r; limpa.g = g; limpa.b = b; limpa.a = a; }, reset() {} };
  const est = { setTest() {}, setMask() {}, setFunc() {}, setOp() {}, setLocked() {}, setClear() {}, reset() {} };
  const abre = () => { if (N.gpu) tesoura ? e.enableScissor(...tR) : e.disableScissor(); else if (tesoura) { gl.enable(3089); gl.scissor(...tR); } else gl.disable(3089); };
  return {
    buffers: { color: cor, depth: prof, stencil: est }, setBlending,
    enable() {}, disable() {}, bindFramebuffer() { return false; }, drawBuffers() {}, unbindTexture() {}, setLineWidth() {}, setFlipSided() {}, setCullFace() {}, reset() { atual = null; },
    useProgram(p) { if (sujo) { sujo = false; e.wipeCaches(true); } e.enableEffect(p); const novo = p !== atual; atual = p; return novo; },
    limparPrograma() { atual = null; },
    setMaterial(m, invertido) {
      const vira = (m.side === BackSide) !== !!invertido, po = m.polygonOffset; e.setState(m.side !== DoubleSide, po ? m.polygonOffsetFactor : 0, false, vira, true, undefined, po ? m.polygonOffsetUnits : 0);
      if (m.blending === NormalBlending && m.transparent === false) setBlending(NoBlending); else setBlending(m.blending, m.blendEquation, m.blendSrc, m.blendDst, m.blendEquationAlpha, m.blendSrcAlpha, m.blendDstAlpha, m.blendColor, m.blendAlpha, m.premultipliedAlpha);
      prof.setFunc(m.depthFunc); prof.setTest(m.depthTest); prof.setMask(m.depthWrite); cor.setMask(m.colorWrite);
    },
    setPolygonOffset(on, f, u) { e.setZOffset(on ? f : 0); e.setZOffsetUnits(on ? u : 0); },
    setScissorTest(v) { if (v !== tesoura) { tesoura = v; abre(); } }, scissor(v) { tR = [v.x, v.y, v.z, v.w]; if (tesoura) abre(); },
    viewport(v) { e._viewport(v.x, v.y, v.z, v.w); },
    limpar(c, d) { e.depthCullingState.depthMask = true; e.setColorWrite(true); e.clear(limpa, c, d, false); },
    // o jogo mexe direto em texturas do WebGL num ponto (pbr.js): depois disso o motor esquece o que achava estar ligado
    activeTexture(u) { gl.activeTexture(u); sujo = true; }, bindTexture(t, x) { gl.bindTexture(t, x); sujo = true; },
  };
}
