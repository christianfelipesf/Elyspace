// NÚCLEO: cria o motor do Babylon (WebGPU ou WebGL2) e o guarda para as outras peças.
// O código do jogo (../js) não muda: ele pede um THREE.WebGLRenderer, e quem desenha é o motor daqui.
import { ThinEngine } from '@babylonjs/core/Engines/thinEngine.js';
import '@babylonjs/core/Engines/Extensions/engine.alpha.js';
import '@babylonjs/core/Engines/Extensions/engine.cubeTexture.js';
import '@babylonjs/core/Engines/Extensions/engine.dynamicBuffer.js';
import '@babylonjs/core/Engines/Extensions/engine.dynamicTexture.js';
import '@babylonjs/core/Engines/Extensions/engine.multiRender.js';
import '@babylonjs/core/Engines/Extensions/engine.rawTexture.js';
import '@babylonjs/core/Engines/Extensions/engine.renderTarget.js';
import '@babylonjs/core/Engines/Extensions/engine.renderTargetCube.js';
import '@babylonjs/core/Engines/Extensions/engine.renderTargetTexture.js';
import '@babylonjs/core/Engines/Extensions/engine.uniformBuffer.js';
import '@babylonjs/core/Engines/AbstractEngine/abstractEngine.texture.js';

export const N = { eng: null, gl: null, gpu: false, canvas: null };

// WebGPU não tem contexto GL: as poucas consultas que o jogo faz a ele recebem respostas neutras
function glFalso(canvas) {
  const P = WebGL2RenderingContext.prototype, L = { 3379: 8192, 34024: 8192, 34076: 8192, 32883: 2048, 35071: 256, 34930: 16, 35660: 16, 35661: 32, 34921: 16, 36347: 1024, 36348: 30, 36349: 1024, 36183: 4, 7938: 'WebGPU (Babylon.js)' };
  return new Proxy({}, { get(_, k) {
    if (typeof P[k] === 'undefined' && k !== 'canvas') { if (k in P) { const v = WebGL2RenderingContext[k]; if (v !== undefined) return v; } else return undefined; }
    if (k === 'canvas') return canvas; const c = WebGL2RenderingContext[k]; if (typeof c === 'number') return c;
    if (k === 'getParameter') return p => p === 3386 ? [8192, 8192] : p === 2978 || p === 3088 ? [0, 0, canvas.width, canvas.height] : L[p] ?? 0;
    if (k === 'getShaderPrecisionFormat') return () => ({ precision: 23, rangeMin: 127, rangeMax: 127 });
    if (k === 'getExtension') return n => /color_buffer|texture_float|texture_half/.test(n) ? {} : null;
    if (k === 'getSupportedExtensions') return () => []; if (k === 'getContextAttributes') return () => ({ alpha: true, antialias: true });
    return () => null;
  } });
}
export function iniciar(canvas, contexto, attrs) { // chamado pelo WebGLRenderer
  if (N.eng) return N.gl; // WebGPU: já foi criado pela página (criar é demorado e assíncrono)
  const gl = contexto || canvas.getContext('webgl2', attrs); if (!gl) return null;
  const e = new ThinEngine(gl, attrs.antialias, { ...attrs, doNotHandleContextLost: true, audioEngine: false, useHighPrecisionMatrix: true }, false);
  e._caps.parallelShaderCompile = undefined; // compila na hora, como o original: nenhum desenho é pulado (reflexos prontos e fotos dependem disso)
  N.eng = e; N.gl = gl; N.canvas = canvas; return gl;
}
export function adotarGPU(eng, canvas) { N.eng = eng; N.gpu = true; N.canvas = canvas; N.gl = glFalso(canvas); }
