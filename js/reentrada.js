'use strict';
/* ============================================================
   MÓDULO: Reentrada — o fogo clássico de quem chega do espaço
   Quem desce do espaço para QUALQUER mundo com ar vira uma bola de fogo por alguns segundos: onda de choque branca no nariz,
   línguas de plasma escorrendo para trás (a câmera fica dentro delas) e fagulhas. Depois o ar freia e o fogo apaga.
   - "calor" carrega no espaço (acima do ar ou em dobra) e se gasta queimando: ~11 s no máximo por chegada; raspar o ar não queima para sempre.
   - vale para a velocidade normal do jogo; com o foguete ligado queima mais forte. Subindo ou voando baixo não acende.
   - só efeito: não freia, não gasta tempo e quase não treme. Quem descobre a intensidade (k, 0..1) é o game.js; a cabine, o som e o casco usam o mesmo k.
   Desenho: uma casca (1 textura de ruído, 1 camada no celular) e riscos movidos pela placa; nada custa quando está apagado.
   ============================================================ */
const Reentrada = (() => {
  const lite = Cena.lite || Cena.coarse, U01 = v => Math.max(0, Math.min(1, v)), suave = (a, b, x) => { const t = U01((x - a) / (b - a)); return t * t * (3 - 2 * t); };
  const uT = { value: 0 }, uK = { value: 0 }, uTom = { value: new THREE.Color(1, 1, 1) }, uH = { value: Cena.ultra ? 1.7 : 1 };
  const uD = { value: 0 };
  let g = null, clarao = null, carga = 0, k = 0;
  // ruído que se repete sem emenda
  function textura() {
    const n = 64, d = new Uint8Array(n * n * 4), v = {}, h = (a, b, s) => v[a + ',' + b + s] ?? (v[a + ',' + b + s] = Math.random()), f = t => t * t * (3 - 2 * t);
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { let s = 0, w = .6; for (const o of [8, 16, 32]) { const X = x / n * o, Y = y / n * o, i = X | 0, j = Y | 0, a = f(X - i), b = f(Y - j), I = (i + 1) % o, J = (j + 1) % o; s += w * ((h(i, j, o) * (1 - a) + h(I, j, o) * a) * (1 - b) + (h(i, J, o) * (1 - a) + h(I, J, o) * a) * b); w *= .45; } d.fill(Math.min(255, s / .99 * 255), (y * n + x) * 4, (y * n + x) * 4 + 4); }
    const t = new THREE.DataTexture(d, n, n); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.needsUpdate = true; return t;
  }
  function criar() {
    g = new THREE.Group(); g.visible = false; Heroi.grupo.add(g); const uN = { value: textura() };
    const mat = (vs, fs, side) => new THREE.ShaderMaterial({ uniforms: { uD, uT, uK, uTom, uH, uN }, vertexShader: vs, fragmentShader: fs, transparent: true, depthWrite: false, fog: false, side, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor });
    // casca: paraboloide com a ponta logo à frente do nariz (s = 0) e a boca aberta atrás da câmera (s = 1)
    const pt = []; for (let i = 0; i <= 26; i++) { const s = i / 26; pt.push(new THREE.Vector2(6.2 * s, 16 * s * s)); }
    const casca = new THREE.LatheGeometry(pt, lite ? 28 : 44); casca.rotateX(Math.PI / 2); casca.scale(1.35, .82, 1); casca.translate(0, 0, -2.75);
    const m = new THREE.Mesh(casca, mat('varying vec2 vS;varying vec3 vN,vV;void main(){vS=uv;vec4 p=modelViewMatrix*vec4(position,1.);vN=normalMatrix*normal;vV=-p.xyz;gl_Position=projectionMatrix*p;}', `precision highp float;
uniform float uT,uK,uH,uD;uniform vec3 uTom;uniform sampler2D uN;varying vec2 vS;varying vec3 vN,vV;
void main(){float s=vS.y,a=vS.x;
 float n1=texture2D(uN,vec2(a*3.,s*.55-uT*1.15)).r,n2=texture2D(uN,vec2(a*7.+.3,s*.8-uT*2.1)).r; // línguas compridas, correndo para trás
 float n=n1*.6+n2*.4,ln=smoothstep(.4,.66,n+(uK-1.)*.1);
 float rim=1.-abs(dot(normalize(vN),normalize(vV))),capa=exp(-s*s*9.);
 float f=capa*(1.-uD*.72)*(.5+.9*n)+ln*exp(-s*.9)*(.75+.7*rim)+rim*rim*exp(-s*2.)*.4;
 f*=(1.-smoothstep(.6,1.,s))*mix(smoothstep(1.,5.,length(vV)),.25+.75*smoothstep(.12,.42,s),uD)*uK;
 float q=clamp(capa*.75+ln*(.62-s*.55)+f*.12,0.,1.);if(uD>.5){q=clamp(ln*.5+f*.25-.05,0.,1.);f*=ln*1.9+.25;}
 vec3 c=mix(vec3(.85,.13,.1),vec3(1.,.42,.1),smoothstep(0.,.4,q));c=mix(c,vec3(1.,.9,.66),smoothstep(.45,1.,q));
 f=min(f,1.);gl_FragColor=vec4(c*uTom*f*uH,f*.62);}`, lite ? THREE.BackSide : THREE.DoubleSide));
    // clarão em volta da nave: bola de fogo com pontas de chama, vista por trás do casco
    const q = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), mat('varying vec2 vQ;void main(){vQ=position.xy;gl_Position=projectionMatrix*modelViewMatrix*vec4(position.x*12.5,position.y*8.2,-1.9,1.);}', `precision highp float;
uniform float uT,uK,uH;uniform vec3 uTom;uniform sampler2D uN;varying vec2 vQ;
void main(){float r=length(vQ),a=atan(vQ.y,vQ.x)/6.28318;float n=texture2D(uN,vec2(a*2.,r*.5-uT*.9)).r*.6+texture2D(uN,vec2(a*5.,r*.9-uT*1.7)).r*.4;
 float R=r/(.5+.95*n),f=exp(-R*R*5.5)*(.75+.5*n)*uK;f*=1.-smoothstep(.8,1.,r);
 vec3 c=mix(vec3(.9,.16,.08),vec3(1.,.46,.12),smoothstep(.05,.4,f));c=mix(c,vec3(1.,.92,.72),smoothstep(.5,1.,f));f=min(f*1.15,1.);gl_FragColor=vec4(c*uTom*f*uH,f*.7);}`, THREE.DoubleSide));
    // fagulhas: riscos que nascem no nariz e passam pela câmera
    const N = lite ? 36 : 110, P = new Float32Array(N * 6), A = new Float32Array(N * 8); for (let i = 0; i < N; i++) { const r = [Math.random() * 6.283, .5 + Math.random(), Math.random(), .7 + Math.random() * .8]; A.set([...r, ...r], i * 8); P[i * 6 + 3] = 1; }
    const gf = new THREE.BufferGeometry(); gf.setAttribute('position', new THREE.BufferAttribute(P, 3)); gf.setAttribute('aR', new THREE.BufferAttribute(A, 4));
    const l = new THREE.LineSegments(gf, mat('attribute vec4 aR;uniform float uT,uK;varying float vA;void main(){float c=fract(aR.z+uT*aR.w*1.5),z=c*17.+position.x*(.3+1.1*c),r=sqrt(z/16.)*6.*aR.y;vA=(1.-position.x*.8)*smoothstep(0.,.08,c)*(1.-c)*uK;gl_Position=projectionMatrix*modelViewMatrix*vec4(cos(aR.x)*r*1.3,sin(aR.x)*r*.8,z-2.6,1.);}',
      'uniform vec3 uTom;uniform float uH;varying float vA;void main(){gl_FragColor=vec4(vec3(1.,.74,.38)*uTom*vA*uH*1.8,vA*.5);}', THREE.FrontSide));
    clarao = q; for (const o of [q, m, l]) { o.frustumCulled = false; o.renderOrder = 7; g.add(o); }
  }
  // s: { dt, P, alt, speed, desce (0..1: quanto o nariz aponta para baixo), boost, hiper, ativo }. Devolve k (0..1)
  function atualizar(s) {
    const P = s.P, dt = s.dt, ar = P.rho0 > .02 && !P.sol; if (!s.ativo) { k = 0; return 0; }
    const H = Math.max(P.H || 0, 110), topo = H * 4.5, fora = s.hiper || !ar || s.alt > topo * 1.05; let alvo = 0;
    if (fora) carga = Math.min(1, carga + dt / 4); // esfriou no espaço: pronta para outra
    else if (s.desce > 0 && carga > 0) {
      alvo = suave(topo, topo - Math.min(topo * .22, 240), s.alt) * suave(Math.min(H * .7, 220), Math.min(H * 1.25, 420), s.alt) * suave(60, 130, s.speed) * suave(.03, .16, s.desce) * suave(0, .22, carga) * (s.boost ? 1 : .86) * U01(.74 + P.rho0 * .5);
      carga = Math.max(0, carga - dt * alvo / 11);
    }
    if (s.alt < 60) carga = 0;
    k += (alvo - k) * Math.min(1, dt * (alvo > k ? 1.6 : 1.1)); if (k < .004) k = 0; return k;
  }
  // desenha; dentro = câmera na cabine: o plasma passa por fora do vidro (sem o clarão, que taparia a vista)
  function desenhar(dt, P, dentro) {
    const on = k > .01; if (!on) { if (g) g.visible = false; return; }
    if (!g) criar(); g.visible = true; uT.value = (uT.value + dt) % 1000; uK.value = k; clarao.visible = !dentro; uD.value = dentro ? 1 : 0; if (P && P.sky) uTom.value.setRGB(1, 1, 1).lerp(P.sky, .16);
  }
  return { atualizar, desenhar, zerar() { carga = k = 0; if (g) g.visible = false; }, get k() { return k; }, get carga() { return carga; } };
})();
