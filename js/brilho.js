'use strict';
/* ============================================================
   MÓDULO: Brilho — bloom leve (só no modo ULTRA)
   Cena → alvo com MSAA (mantém o antisserrilhado) → partes claras em 1/4 da resolução → desfoque H+V (2 voltas)
   → soma na tela. O Sol, motores, anéis e luzes ganham um halo real. Se o quadro ficar lento, desliga sozinho.
   ============================================================ */
const Brilho = (() => {
  const { ren } = Cena;
  let ligado = !!Cena.ultra && ren.capabilities.isWebGL2, forca = .5, lentoT = 0;
  if (!ligado) return { render: (s, c) => ren.render(s, c), set forca(v) {}, get ligado() { return false; }, quadro() {} };
  const sz = new THREE.Vector2(), w0 = { x: 0, y: 0 };
  const opt = { minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, format: THREE.RGBAFormat };
  const rtA = new THREE.WebGLMultisampleRenderTarget(1, 1, opt); rtA.samples = 4;
  const rtB = new THREE.WebGLRenderTarget(1, 1, Object.assign({ depthBuffer: false }, opt)), rtC = rtB.clone();
  const VS = 'varying vec2 vUv;void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}';
  const mk = (fs, u) => new THREE.ShaderMaterial({ vertexShader: VS, fragmentShader: fs, uniforms: u, depthTest: false, depthWrite: false });
  const claro = mk('uniform sampler2D t;uniform float uLim;varying vec2 vUv;void main(){vec3 c=texture2D(t,vUv).rgb;float l=dot(c,vec3(.2126,.7152,.0722));gl_FragColor=vec4(c*smoothstep(uLim,uLim+.18,l),1.);}', { t: { value: null }, uLim: { value: .82 } });
  const borra = mk(`uniform sampler2D t;uniform vec2 uD;varying vec2 vUv;void main(){
vec3 s=texture2D(t,vUv).rgb*.2270;
s+=(texture2D(t,vUv+uD*1.3846).rgb+texture2D(t,vUv-uD*1.3846).rgb)*.3162;
s+=(texture2D(t,vUv+uD*3.2308).rgb+texture2D(t,vUv-uD*3.2308).rgb)*.0703;gl_FragColor=vec4(s,1.);}`, { t: { value: null }, uD: { value: new THREE.Vector2() } });
  const soma = mk('uniform sampler2D tC,tB;uniform float uK;varying vec2 vUv;void main(){vec3 c=texture2D(tC,vUv).rgb,b=texture2D(tB,vUv).rgb;gl_FragColor=vec4(c+b*uK*(1.-c*.5),1.);}', { tC: { value: null }, tB: { value: null }, uK: { value: .5 } });
  const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), claro); quad.frustumCulled = false;
  const cq = new THREE.Scene(); cq.add(quad); const camQ = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  const passo = (m, alvo) => { quad.material = m; ren.setRenderTarget(alvo); ren.render(cq, camQ); };
  function render(scene, cam) {
    if (!ligado) { ren.render(scene, cam); return; }
    ren.getDrawingBufferSize(sz);
    if (sz.x !== w0.x || sz.y !== w0.y) { w0.x = sz.x; w0.y = sz.y; rtA.setSize(sz.x, sz.y); const bw = Math.max(1, sz.x >> 2), bh = Math.max(1, sz.y >> 2); rtB.setSize(bw, bh); rtC.setSize(bw, bh); }
    ren.setRenderTarget(rtA); ren.render(scene, cam);
    claro.uniforms.t.value = rtA.texture; passo(claro, rtB);
    const bw = rtB.width, bh = rtB.height;
    for (let k = 0; k < 2; k++) { // duas voltas: halo largo e macio
      borra.uniforms.t.value = rtB.texture; borra.uniforms.uD.value.set((1 + k) / bw, 0); passo(borra, rtC);
      borra.uniforms.t.value = rtC.texture; borra.uniforms.uD.value.set(0, (1 + k) / bh); passo(borra, rtB);
    }
    soma.uniforms.tC.value = rtA.texture; soma.uniforms.tB.value = rtB.texture; soma.uniforms.uK.value = forca; passo(soma, null);
  }
  return {
    render,
    set forca(v) { forca = v; },
    get ligado() { return ligado; },
    // ms: tempo médio do quadro. Lento por 4 s seguidos (já na resolução mínima do ultra) → desliga o brilho de vez
    quadro(dt, ms) { if (!ligado) return; lentoT = ms > 22 ? lentoT + dt : Math.max(0, lentoT - dt * 2); if (lentoT > 4) { ligado = false; rtA.dispose(); rtB.dispose(); rtC.dispose(); } },
  };
})();
