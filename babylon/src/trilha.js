// Vórtice das pontas de asa (mesma fita do original, js/game.js): 40 amostras a cada 1/60 s, só condensa no ar.
import { Mesh, VertexData } from '@babylonjs/core';
import { THREE, converteMaterial } from './tres.js';
const NT = 40, PASSO = 1 / 60, clamp = (x, a, b) => Math.max(a, Math.min(b, x));
export function criarTrilha(scene) {
  const mat = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: {}, vertexShader: 'attribute vec4 aCor;varying vec4 vC;varying float vU;attribute float aU;void main(){vC=aCor;vU=aU;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'varying vec4 vC;varying float vU;void main(){gl_FragColor=vec4(vC.rgb,vC.a*(1.-abs(vU*2.-1.)));}' });
  const fita = () => { const P = new Float32Array(NT * 6), K = new Float32Array(NT * 8), U = Float32Array.from({ length: NT * 2 }, (_, i) => i & 1), ix = []; for (let i = 0; i < NT - 1; i++) { const a = i * 2; ix.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
    const m = new Mesh('fita', scene), vd = new VertexData(); vd.positions = P; vd.indices = ix; vd.applyToMesh(m, true); m.setVerticesData('aCor', K, true, 4); m.setVerticesData('aU', U, false, 1); m.material = converteMaterial(scene, mat); m.renderingGroupId = 1; m.isPickable = false; m.alwaysSelectAsActiveMesh = true; m.alphaIndex = 35; m.setEnabled(false);
    return { P, K, m, n: 0, acc: 0, a: null, h: Array.from({ length: NT }, () => ({ x: 0, y: 0, z: 0, rx: 0, ry: 0, rz: 0 })) }; };
  const F = [fita(), fita()], poe = (o, p, r) => { o.x = p.x; o.y = p.y; o.z = p.z; o.rx = r.x; o.ry = r.y; o.rz = r.z; return o; }, mix = (o, a, p, r, t) => poe(o, { x: a.x + (p.x - a.x) * t, y: a.y + (p.y - a.y) * t, z: a.z + (p.z - a.z) * t }, { x: a.rx + (r.x - a.rx) * t, y: a.ry + (r.y - a.ry) * t, z: a.rz + (r.z - a.rz) * t });
  // pos: nave (dupla) · e: matriz de rotação → direções R (direita), U (cima), D (proa) · forca: 0..1 · larg: meia largura
  return function (dt, pos, cam, R, U, D, forca, larg) {
    F.forEach((f, l) => {
      if (forca < .01) { f.n = 0; f.a = null; f.m.setEnabled(false); return; } if (dt <= 0) return;
      const s = l ? 4.8 : -4.8, p = { x: pos.x + R.x * s - U.x * .15 - D.x * 2.1, y: pos.y + R.y * s - U.y * .15 - D.y * 2.1, z: pos.z + R.z * s - U.z * .15 - D.z * 2.1 };
      if (f.a && Math.hypot(p.x - f.a.x, p.y - f.a.y, p.z - f.a.z) > 500) { f.n = 0; f.a = null; }
      if (!f.a) { f.a = poe({}, p, R); poe(f.h[0], p, R); f.n = 1; f.acc = 0; return; }
      f.acc += dt; let k = 0; while (f.acc >= PASSO && k++ < NT) { f.acc -= PASSO; const o = f.h.pop(); mix(o, f.a, p, R, 1 - f.acc / dt); f.h.splice(1, 0, o); f.n = Math.min(NT, f.n + 1); } poe(f.h[0], p, R); poe(f.a, p, R);
      const n = f.n; f.m.setEnabled(n > 2); if (n < 3) return; const o0 = f.h[0]; f.m.position.copyFromFloats(p.x - pos.x, p.y - pos.y, p.z - pos.z);
      for (let i = 0; i < NT; i++) { const j = Math.min(i, n - 1), a = f.h[j], u = j / (n - 1), fade = i < n ? 1 - u : 0, w = larg * Math.pow(fade, .7) * (.35 + .65 * Math.min(1, u * 6)), dc = Math.hypot(a.x - pos.x - cam.x, a.y - pos.y - cam.y, a.z - pos.z - cam.z), c = fade * fade * forca * clamp((dc - 3) / 18, 0, 1), o = i * 6, x = a.x - o0.x, y = a.y - o0.y, z = a.z - o0.z;
        f.P[o] = x + a.rx * w; f.P[o + 1] = y + a.ry * w; f.P[o + 2] = z + a.rz * w; f.P[o + 3] = x - a.rx * w; f.P[o + 4] = y - a.ry * w; f.P[o + 5] = z - a.rz * w; f.K.set([.9, .94, .98, c, .9, .94, .98, c], i * 8); }
      f.m.updateVerticesData('position', f.P); f.m.updateVerticesData('aCor', f.K);
    });
  };
}
