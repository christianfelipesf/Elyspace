'use strict';
/* ============================================================
   MÓDULO: HudGL — no CELULAR, os efeitos de tela e a seta do anel são desenhados dentro do 3D, não em HTML
   Por quê: medido num Galaxy A17, mexer em HTML a cada quadro (calor nas bordas, clarão, seta, pulso do anel) obriga o navegador
   a refazer a página inteira por cima do jogo e corta o FPS pela metade. Aqui tudo vira um retângulo e um sombreador simples.
   No PC nada muda: camada() devolve o próprio elemento HTML.
   ============================================================ */
const HudGL = (() => {
  const on = Cena.coarse, ren = Cena.ren, L = {};
  // camada(nome, el): quem usa continua escrevendo .style.opacity / .style.background; no celular isso é só um valor guardado
  const falso = () => ({ style: { opacity: 0, background: '', display: '' } });
  function camada(nome, el) { if (!on) return el; if (!L[nome]) L[nome] = falso(); if (el) el.style.display = 'none'; return L[nome]; }
  if (!on) return { on, camada, seta() {}, pulso: () => false, desenhar() {} };

  const cena = new THREE.Scene(), cam = new THREE.OrthographicCamera(0, 1, 0, 1, -1, 1); cena.matrixWorldAutoUpdate = true;
  const mat = (uniforms, fs, vs) => new THREE.ShaderMaterial({ uniforms, transparent: true, depthTest: false, depthWrite: false, side: THREE.DoubleSide, fog: false, toneMapped: false, premultipliedAlpha: true, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
    vertexShader: 'varying vec2 vU;void main(){vU=uv;' + (vs || 'gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);') + '}', fragmentShader: 'varying vec2 vU;' + fs });
  const quad = new THREE.PlaneGeometry(1, 1), add = (m, o) => { const q = new THREE.Mesh(quad, m); q.frustumCulled = false; q.renderOrder = o; q.visible = false; cena.add(q); return q; };
  const v4 = () => ({ value: new THREE.Vector4() });

  // ---------- efeitos de tela cheia, todos num desenho só, na mesma ordem das camadas antigas ----------
  const U = { uTela: v4(), uTinta: v4(), uVig: v4(), uVento: v4(), uFogo: { value: 0 }, uFlash: { value: 0 } }; // uVento: vinheta, esquerda, direita, (azul: +esq/-dir)
  const tela = add(mat(U, `uniform vec4 uTela,uTinta,uVig,uVento;uniform float uFogo,uFlash;
    void main(){ vec2 q=(vU-.5)*2.; float r=length(q)*.7071; vec4 c=vec4(0.);
    #define S(cor,a) { float k=clamp(a,0.,1.); c=vec4((cor)*k,k)+c*(1.-k); }
    S(uTela.rgb,uTela.a) S(uTinta.rgb,uTinta.a) S(uVig.rgb,uVig.a*clamp((r-.5)/.9,0.,1.))
    float faixa=.6, vy=(vU.y-.5)*1.7, e=max(0.,1.-length(vec2(vU.x/.2,vy))), d=max(0.,1.-length(vec2((1.-vU.x)/.2,vy))); /* luz macia, sem ponta cortada */
    S(vec3(1.,.55,.16),uVento.x*.65*clamp((r-.48)/1.02,0.,1.))
    S(vec3(1.,.69,.31),(uVento.y*e+uVento.z*d)*.8*faixa) S(vec3(.56,.91,1.),(max(uVento.w,0.)*e+max(-uVento.w,0.)*d)*.8*faixa)
    S(vec3(1.,.35,.08),uFogo*.6*clamp((r-.45)/.75,0.,1.)) S(vec3(1.),uFlash)
    gl_FragColor=c; }`, 'gl_Position=vec4(position.xy*2.,0.,1.);'), 0);
  const corT = new THREE.Color(), cores = {};
  const cor = s => cores[s] || (cores[s] = (() => { const c = document.createElement('canvas').getContext('2d', { willReadFrequently: true }); c.canvas.width = c.canvas.height = 1; c.fillStyle = s; c.fillRect(0, 0, 1, 1); const d = c.getImageData(0, 0, 1, 1).data; return [d[0] / 255, d[1] / 255, d[2] / 255]; })());
  const op = n => L[n] ? +L[n].style.opacity || 0 : 0;
  function por(u, n) { const a = op(n); if (a > .004) { const s = L[n].style.background; let c; if (s.startsWith('rgb(')) { const m = s.slice(4, -1).split(','); c = [m[0] / 255, m[1] / 255, m[2] / 255]; } else c = cor(s || '#fff'); u.value.set(c[0], c[1], c[2], a); return true; } u.value.w = 0; return false; }

  // ---------- seta / marca do próximo anel ----------
  const texSeta = (() => { const c = document.createElement('canvas'); c.width = 128; c.height = 64; const g = c.getContext('2d'); g.strokeStyle = '#fff'; g.lineCap = g.lineJoin = 'round'; g.shadowColor = '#000'; g.shadowBlur = 5;
    g.lineWidth = 6; g.beginPath(); g.arc(32, 32, 17, 0, 7); g.stroke(); g.lineWidth = 9; g.beginPath(); g.moveTo(86, 12); g.lineTo(108, 32); g.lineTo(86, 52); g.stroke(); const t = new THREE.CanvasTexture(c); t.premultiplyAlpha = true; return t; })();
  const uS = { uT: { value: texSeta }, uC: { value: new THREE.Color() }, uM: { value: 0 } };
  const mSeta = add(mat(uS, 'uniform sampler2D uT;uniform vec3 uC;uniform float uM;void main(){vec4 t=texture2D(uT,vec2(vU.x*.5+uM*.5,vU.y));gl_FragColor=vec4(t.rgb*uC,t.a)*.85;}'), 1);
  let setaOn = false;
  function seta(vis, x, y, dentro, ang, c) { setaOn = vis; if (!vis) return; mSeta.position.set(x, y, 0); mSeta.rotation.z = dentro ? 0 : ang; mSeta.scale.set(dentro ? 26 : 34, dentro ? -26 : -34, 1); uS.uM.value = dentro ? 0 : 1; const k = cor(c || '#fff'); uS.uC.value.setRGB(k[0], k[1], k[2], THREE.LinearSRGBColorSpace); }

  // ---------- pulso colorido ao pegar um anel ----------
  const pulsos = Array.from({ length: 3 }, () => { const u = { uC: { value: new THREE.Color() }, uA: { value: 0 }, uW: { value: .04 } };
    return { u, q: add(mat(u, 'uniform vec3 uC;uniform float uA,uW;void main(){float r=length(vU-.5)*2.,d=abs(r-.86);float a=(smoothstep(uW,uW*.4,d)+.35*smoothstep(.13,0.,d))*uA;a=min(a,1.);gl_FragColor=vec4(uC*a,a);}'), 2), t0: 0, dur: 0, esc: 1 }; });
  let ip = 0;
  function pulso(c, escala, dur, largura) { const p = pulsos[ip = (ip + 1) % 3], k = cor(c); p.u.uC.value.setRGB(k[0], k[1], k[2], THREE.LinearSRGBColorSpace); p.u.uW.value = largura / 65; p.t0 = performance.now(); p.dur = dur; p.esc = escala; return true; }

  function desenhar(t) { // depois da cena, no mesmo quadro
    const cl = document.body.classList, W = innerWidth, H = innerHeight, livre = !cl.contains('titulo'), filme = cl.contains('cena');
    let algo = false;
    U.uFlash.value = livre ? op('flash') : 0; algo = U.uFlash.value > .004;
    if (livre && !filme) {
      algo = por(U.uTela, 'tela') | por(U.uTinta, 'tinta') | por(U.uVig, 'vig') | algo; const vt = op('vento'); U.uFogo.value = op('fogo');
      U.uVento.value.set(vt, vt * op('ventoL'), vt * op('ventoR'), op('bordaL') - op('bordaR')); algo = algo || U.uFogo.value > .004 || vt > .004 || U.uVento.value.w !== 0;
    } else { U.uTela.value.w = U.uTinta.value.w = U.uVig.value.w = U.uFogo.value = 0; U.uVento.value.set(0, 0, 0, 0); }
    tela.visible = !!algo; mSeta.visible = setaOn && livre && !filme && !cl.contains('clean');
    const agora = performance.now(); let pv = false;
    for (const p of pulsos) { const f = p.dur ? (agora - p.t0) / p.dur : 1; if (f >= 1 || !livre) { p.dur = 0; p.q.visible = false; continue; } const e = 1 - (1 - f) * (1 - f), s = 150 * (.3 + (p.esc - .3) * e); p.q.visible = pv = true; p.q.position.set(W / 2, H * .46, 0); p.q.scale.set(s, s, 1); p.u.uA.value = .95 * (1 - e); }
    if (!tela.visible && !mSeta.visible && !pv) return;
    cam.right = W; cam.bottom = H; cam.updateProjectionMatrix();
    const ac = ren.autoClear, ar = ren.info.autoReset; ren.autoClear = false; ren.info.autoReset = false; ren.setRenderTarget(null); ren.render(cena, cam); ren.autoClear = ac; ren.info.autoReset = ar;
  }
  return { on, camada, seta, pulso, desenhar, cena };
})();
