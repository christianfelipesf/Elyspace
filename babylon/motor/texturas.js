// TEXTURAS e ALVOS de desenho: do Three para o Babylon (imagens, canvas, dados, 3D, camadas, cubos, alvos com vários canais e com profundidade).
import { ThinTexture } from '@babylonjs/core/Materials/Textures/thinTexture.js';
import * as T from 'three';
import { N } from './nucleo.js';
const FMT = { [T.RGBAFormat]: 5, [T.RGFormat]: 7, [T.RedFormat]: 6, [T.AlphaFormat]: 0 }, TIPO = { [T.UnsignedByteType]: 0, [T.FloatType]: 1, [T.HalfFloatType]: 2, [T.UnsignedShortType]: 5, [T.UnsignedIntType]: 7 }, REP = { [T.RepeatWrapping]: 1, [T.ClampToEdgeWrapping]: 0, [T.MirroredRepeatWrapping]: 2 };
const mips = t => t.minFilter !== T.LinearFilter && t.minFilter !== T.NearestFilter;
const filtro = t => mips(t) && t.generateMipmaps !== false ? (t.magFilter === T.NearestFilter ? 8 : 3) : t.magFilter === T.NearestFilter ? (t.minFilter === T.NearestFilter ? 1 : 12) : 2;
export function WebGLTextures(gl, extensions, state, properties, capabilities, utils, info) {
  const leve = new WeakMap();
  const veste = (t, it) => { const x = new ThinTexture(it); x.wrapU = REP[t.wrapS] ?? 0; x.wrapV = REP[t.wrapT] ?? 0; x.wrapR = REP[t.wrapR] ?? 0; x.anisotropicFilteringLevel = Math.max(1, Math.min(t.anisotropy || 1, capabilities.getMaxAnisotropy())); return x; };
  const some = ev => { const t = ev.target; t.removeEventListener('dispose', some); const p = properties.get(t); if (p.thin && !p.doAlvo) { p.thin._texture.dispose(); info.memory.textures--; } properties.remove(t); };
  // devolve a textura do Babylon pronta para usar (envia se for nova ou se mudou)
  function pronta(t) {
    if (!t) return null; const p = properties.get(t), e = N.eng;
    if (p.__webglTexture && !p.thin) { const it = e.wrapWebGLTexture(p.__webglTexture, true, 3, 1024, 1024); it.is2DArray = !!t.isDataArrayTexture; it._cachedWrapU = it._cachedWrapV = 1; p.thin = veste(t, it); p.thin.wrapU = p.thin.wrapV = 1; p.doAlvo = true; }
    if (p.doAlvo || t.isRenderTargetTexture || t.isDepthTexture) return p.thin || null;
    if (!(t.version > 0) || p.versao === t.version) return p.thin || null;
    let im = t.image; if (!im || (im.complete === false)) return p.thin || null;
    p.versao = t.version; const gm = mips(t) && t.generateMipmaps !== false, f = filtro(t); let it = p.thin && p.thin._texture; const nova = () => { if (it) { it.dispose(); info.memory.textures--; } info.memory.textures++; t.addEventListener('dispose', some); };
    if (t.isData3DTexture) { nova(); it = e.createRawTexture3D(im.data, im.width, im.height, im.depth, FMT[t.format], gm, t.flipY, f, null, TIPO[t.type]); }
    else if (t.isDataArrayTexture) { nova(); it = e.createRawTexture2DArray(im.data, im.width, im.height, im.depth, FMT[t.format], gm, t.flipY, f, null, TIPO[t.type]); }
    else if (t.isCubeTexture) return null;
    else if (t.isDataTexture || im.data && !im.getContext) { if (it && it.width === im.width && it.height === im.height) { e.updateRawTexture(it, im.data, FMT[t.format], t.flipY, null, TIPO[t.type]); if (t.onUpdate) t.onUpdate(t); return p.thin; } nova(); it = e.createRawTexture(im.data, im.width, im.height, FMT[t.format], gm, t.flipY, f, null, TIPO[t.type]); }
    else { const w = im.naturalWidth || im.videoWidth || im.width, h = im.naturalHeight || im.videoHeight || im.height; if (!w || !h) return p.thin || null;
      if (!it || it.width !== w || it.height !== h) { nova(); it = e.createDynamicTexture(w, h, gm, f); }
      e.updateDynamicTexture(it, im, t.flipY, t.premultiplyAlpha, 5); }
    p.thin = veste(t, it); if (t.onUpdate) t.onUpdate(t); return p.thin;
  }
  function montar(rt) { // cria o alvo no motor
    const e = N.eng, p = properties.get(rt), t = rt.texture, tam = { width: rt.width, height: rt.height }, dz = rt.depthTexture;
    let w; const op = { generateMipMaps: t.generateMipmaps && mips(t), samplingMode: filtro(t), type: TIPO[t.type] ?? 0, format: FMT[t.format] ?? 5, generateDepthBuffer: rt.depthBuffer !== false, generateStencilBuffer: false };
    if (rt.isWebGLCubeRenderTarget) w = e.createRenderTargetCubeTexture(rt.width, op);
    else if (rt.textures.length > 1) { const X = rt.textures; w = e.createMultipleRenderTarget(tam, { ...op, textureCount: X.length, types: X.map(x => TIPO[x.type]), samplingModes: X.map(filtro), formats: X.map(x => FMT[x.format]) }); }
    else { w = e.createRenderTargetTexture(tam, op); if (dz) { dz.image.width = rt.width; dz.image.height = rt.height; const it = w.createDepthStencilTexture(0, false, false, 1, 14, 'z') || w._depthStencilTexture; const pd = properties.get(dz); pd.thin = veste(dz, it); pd.doAlvo = true; w.resolveMSAADepth = true; }
      const s = Math.min(rt.samples || 0, capabilities.maxSamples); if (s > 1) { if (N.gpu) w.setSamples(s); else e.updateRenderTargetTextureSampleCount(w, s); } }
    rt.textures.forEach((x, i) => { const q = properties.get(x); q.thin = veste(x, rt.textures.length > 1 ? w.textures[i] : w.texture); q.doAlvo = true; });
    p.w = w; p.__webglFramebuffer = w._framebuffer; p.__webglMultisampledFramebuffer = w._MSAAFramebuffer || undefined; info.memory.textures++;
    if (!leve.has(rt)) { leve.set(rt, 1); rt.addEventListener('dispose', () => { const q = properties.get(rt); if (!q.w) return; if (N.eng._currentRenderTarget === q.w) N.eng.unBindFramebuffer(q.w, true); q.w.dispose(); for (const x of rt.textures) properties.remove(x); if (rt.depthTexture) properties.remove(rt.depthTexture); properties.remove(rt); info.memory.textures--; }); }
    return w;
  }
  return { pronta, resetTextureUnits() {}, allocateTextureUnit: () => 0, setTexture2D: pronta, setTexture2DArray: pronta, setTexture3D: pronta, setTextureCube: pronta, rebindTextures() {}, setupRenderTarget: montar, updateRenderTargetMipmap() {}, updateMultisampleRenderTarget() {}, useMultisampledRTT: () => false,
    ligar(rt, face, nivel) { const e = N.eng; if (!rt) { if (e._currentRenderTarget) e.unBindFramebuffer(e._currentRenderTarget); if (N.gpu) e.restoreDefaultFramebuffer(); return; }
      const p = properties.get(rt), w = p.w || montar(rt); if (e._currentRenderTarget !== w || rt.isWebGLCubeRenderTarget) e.bindFramebuffer(w, face || 0, undefined, undefined, true, nivel || 0); },
    ler(rt, x, y, w, h, buf) { if (N.gpu) return buf; const g = N.gl, p = properties.get(rt), f = p.w._framebuffer, t = rt.texture, ant = N.eng._currentFramebuffer; g.bindFramebuffer(g.FRAMEBUFFER, f); g.readPixels(x, y, w, h, g.RGBA, { [T.UnsignedByteType]: g.UNSIGNED_BYTE, [T.FloatType]: g.FLOAT, [T.HalfFloatType]: g.HALF_FLOAT }[t.type], buf); g.bindFramebuffer(g.FRAMEBUFFER, ant); return buf; } };
}
