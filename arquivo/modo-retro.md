# Modo Retrô (arquivado)

Visual estilo Super Nintendo: 224 linhas de pixels reais, cor de 15 bits, sem suavização, HUD monoespaçado de cantos retos.
Saiu do jogo a pedido (visual não agradou). Fica aqui só como registro: nada desta pasta é carregado pelo jogo.
O último commit com o modo funcionando é `c77392f` (`git show c77392f:js/brilho.js`).

Para religar: devolver os trechos abaixo aos arquivos indicados.

## js/scene.js
```js
  const NIVEIS = ['retro', 'desempenho', 'medio', 'ultra']; // retro: PIXEL ART (resolução interna baixíssima + paleta reduzida), o mais leve de todos
  const ren = new THREE.WebGLRenderer({ antialias: !coarse && modo !== 'retro' && !(modo === 'desempenho' || (modo === 'auto' && ls('elyAutoNivel') === 'desempenho')), powerPreference: 'high-performance' });
  const ultra = nivel === 'ultra', retro = nivel === 'retro', cru = nivel === 'desempenho' || retro, lite = coarse || cru; // cru: DESEMPENHO — sombreamento simples, sem detalhe fino // lite: menos detalhe (planetas, partículas, paisagem)
  const RETRO_H = 224; // altura interna do modo retrô (linhas de pixels reais); a tela só amplia, sem suavizar
  const prRetro = () => Math.min(1, RETRO_H / Math.max(1, Math.round(window.visualViewport?.height || innerHeight)));
  const prMax = retro ? prRetro() : ultra ? Math.min(2, Math.max(dpr, 1.5)) : cru ? Math.min(dpr, .85) : Math.min(dpr, 1.5); // desempenho: abaixo de 1× (imagem um pouco mais macia, bem mais leve) // ultra: até 2× (supersampling numa tela comum)
  ren.setPixelRatio(retro ? prMax : Math.min(prMax, coarse ? 1 : 1.5));
  if (retro) ren.domElement.style.imageRendering = 'pixelated'; if (retro) document.body.classList.add('retro'); // HUD combina: fontes monoespaçadas, cantos retos, sombras duras // celular começa leve; a resolução adaptativa sobe se sobrar
  const ajustar = () => { const { w, h } = viewport(); if (retro) ren.setPixelRatio(prRetro()); ren.setSize(w, h); cam.aspect = w / h; cam.updateProjectionMatrix(); };
  return { gpu, ren, scene, cam, solReal, amb, retro, coarse, prMax, ajustar, ultra, aniso, lite, cru, modo, nivel, capaz, NIVEIS };
```

## js/brilho.js (primeiro bloco do módulo)
```js
  if (Cena.retro) { // RETRÔ: cena → alvo sem filtro → cor de 15 bits (32 níveis por canal, como o Super Nintendo), sem dithering, tudo na resolução baixa
    const rt = new THREE.WebGLRenderTarget(1, 1, { minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, format: THREE.RGBAFormat });
    const mat = new THREE.ShaderMaterial({ vertexShader: 'varying vec2 vUv;void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}', depthTest: false, depthWrite: false, uniforms: { t: { value: rt.texture } },
      fragmentShader: `uniform sampler2D t;varying vec2 vUv;
void main(){vec3 c=texture2D(t,vUv).rgb;float l=dot(c,vec3(.299,.587,.114));c=mix(vec3(l),c,1.18);const float L=31.;c=clamp(floor(c*L+.5)/L,0.,1.);gl_FragColor=vec4(c,1.);}` });
    const q = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), mat); q.frustumCulled = false; const cs = new THREE.Scene(); cs.add(q); const co = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1), s2 = new THREE.Vector2();
    return { render(scene, cam) { ren.getDrawingBufferSize(s2); if (s2.x !== rt.width || s2.y !== rt.height) rt.setSize(s2.x, s2.y); ren.setRenderTarget(rt); ren.render(scene, cam); ren.setRenderTarget(null); ren.render(cs, co); },
      set forca(v) {}, set onda(v) {}, get ligado() { return false; }, quadro() {}, lente() {} };
  }
```

## js/game.js
```js
  const NOME_G = { auto: 'Auto', ultra: 'Ultra', medio: 'Médio', desempenho: 'Desempenho', retro: 'Retrô' };
    if (started && !pausadoMenu && !Cena.retro && t - tAdj > 1500) {
```

## index.html (botão em #pGraf)
```html
<button class="tbtn" data-g="retro">Retrô</button>
```

## css/style.css
```css
body.retro,body.retro *{font-family:"Courier New",ui-monospace,Menlo,Consolas,monospace !important;-webkit-font-smoothing:none;font-smooth:never;text-rendering:optimizeSpeed;letter-spacing:0}
body.retro *{border-radius:0 !important;backdrop-filter:none !important;-webkit-backdrop-filter:none !important;text-shadow:1px 1px 0 #000 !important}
body.retro #hud>div,body.retro #rank,body.retro #boost,body.retro #alerta,body.retro #cfg,body.retro .fchip,body.retro .rmk b,body.retro #tempo,body.retro #pausa>*{background:#0a1024 !important;border:2px solid #cfe4ff !important;box-shadow:3px 3px 0 #000 !important}
body.retro .rmk i{background:#0a1024 !important;border:2px solid var(--c) !important;box-shadow:2px 2px 0 #000 !important}
body.retro .rmk b{border-color:var(--c) !important}
body.retro .tbtn,body.retro button{border:2px solid #cfe4ff !important;background:#16264d !important;box-shadow:2px 2px 0 #000 !important;font-weight:700}
body.retro .tbtn:active,body.retro button:active{box-shadow:none !important;transform:translate(2px,2px)}
body.retro #alerta.n0{border-color:#51ff9a !important}
body.retro #alerta.n1{border-color:#ffb040 !important}
body.retro #alerta.n2{border-color:#ff5a4a !important;animation:alPisca .5s steps(2) infinite}
body.retro #hud .n{font-weight:700}
body.retro #radar,body.retro #hud{image-rendering:pixelated}
```
