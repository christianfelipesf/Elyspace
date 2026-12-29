# vendor/three.global.min.js

Three.js **r164** empacotado como script global (`window.THREE`), em vez do r128 via CDN.

Gerado com:

```bash
npm i three@0.164.1 esbuild
npx esbuild vendor/three-entry.js --bundle --minify --format=iife --outfile=vendor/three.global.min.js
```

Notas de compatibilidade (mantêm o visual do r128):
- `ColorManagement.enabled = false` e `renderer.outputColorSpace = LinearSRGBColorSpace` (sem conversão sRGB automática).
- `renderer.useLegacyLights = true` (removido no r165; por isso a versão fica no r164 até as luzes serem migradas).
- `WebGLMultisampleRenderTarget` virou `WebGLRenderTarget({ samples: 4 })`.
- O WebGPURenderer do three NÃO roda `ShaderMaterial` em GLSL: exigiria reescrever os shaders em TSL. Por isso o jogo não o usa: `js/webgpu.js` entrega ao WebGLRenderer um contexto que desenha por WebGPU, e `js/glwgsl.js` traduz os shaders na hora.
