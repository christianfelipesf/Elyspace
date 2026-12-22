'use strict';
/* ============================================================
   MÓDULO: Brilho — bloom leve (só no modo ULTRA)
   Cena → alvo HDR com MSAA (a luz passa de 1 sem estourar) → partes claras em 1/4 da resolução → desfoque H+V (2 voltas)
   → halo largo em 1/16 → raios do Sol → soma na tela com curva suave nos brancos, vinheta leve e pontilhado (sem faixas no céu). O Sol, motores, anéis e luzes ganham um halo real. Se o quadro ficar lento, desliga sozinho.
   ============================================================ */
const Brilho = (() => {
  const { ren } = Cena;
  let ligado = !!Cena.ultra && ren.capabilities.isWebGL2, forca = .5, lentoT = 0, pesou = 0, solK = 0, pronto = false;
  if (!ligado) return { desligar() {}, religar() {}, render: (s, c) => ren.render(s, c), set forca(v) {}, set onda(v) {}, get ligado() { return false; }, quadro() {}, lente() {}, sol() {} };
  const sz = new THREE.Vector2(), w0 = { x: 0, y: 0 };
  const opt = { minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, format: THREE.RGBAFormat };
  const hdr = ren.extensions.has('EXT_color_buffer_float') || ren.extensions.has('EXT_color_buffer_half_float'); if (hdr) opt.type = THREE.HalfFloatType;
  const rtA = new THREE.WebGLRenderTarget(1, 1, Object.assign({ samples: 4 }, opt)); rtA.samples = 4;
  if (Traco.pode) { rtA.depthTexture = new THREE.DepthTexture(1, 1, THREE.FloatType); rtA.depthTexture.minFilter = rtA.depthTexture.magFilter = THREE.NearestFilter; } // os raios (traco.js) andam por esta profundidade
  const rtB = new THREE.WebGLRenderTarget(1, 1, Object.assign({ depthBuffer: false }, opt)), rtC = rtB.clone(), rtE = rtB.clone(), rtF = rtB.clone(), rtR = rtB.clone(); // B/C: 1/4 · E/F: 1/16 (halo largo) · R: raios do Sol
  const VS = 'varying vec2 vUv;void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}';
  const mk = (fs, u) => new THREE.ShaderMaterial({ vertexShader: VS, fragmentShader: fs, uniforms: u, depthTest: false, depthWrite: false });
  const claro = mk('uniform sampler2D t;uniform float uLim;varying vec2 vUv;void main(){vec3 c=min(max(texture2D(t,vUv).rgb,vec3(0.)),vec3(8.));c*=1.3/max(1.3,max(c.r,max(c.g,c.b)));float l=dot(c,vec3(.2126,.7152,.0722));gl_FragColor=vec4(c*smoothstep(uLim,uLim+.18,l),1.);}', { t: { value: null }, uLim: { value: .82 } });
  const borra = mk(`uniform sampler2D t;uniform vec2 uD;varying vec2 vUv;void main(){
vec3 s=texture2D(t,vUv).rgb*.2270;
s+=(texture2D(t,vUv+uD*1.3846).rgb+texture2D(t,vUv-uD*1.3846).rgb)*.3162;
s+=(texture2D(t,vUv+uD*3.2308).rgb+texture2D(t,vUv-uD*3.2308).rgb)*.0703;gl_FragColor=vec4(s,1.);}`, { t: { value: null }, uD: { value: new THREE.Vector2() } });
  const copia = mk('uniform sampler2D t;varying vec2 vUv;void main(){gl_FragColor=texture2D(t,vUv);}', { t: { value: null } });
  // raios: cada ponto soma as partes claras no caminho até o Sol; o que passa na frente dele (planeta, nave, nuvem) corta o raio
  const raios = mk(`uniform sampler2D t;uniform vec2 uS;uniform float uAsp;varying vec2 vUv;
float ru(vec2 p){return fract(52.9829189*fract(dot(p,vec2(.06711056,.00583715))));}
void main(){vec2 d=(uS-vUv)*.92/20.,p=vUv+d*ru(gl_FragCoord.xy);vec3 s=vec3(0.);float w=1.;
for(int i=0;i<20;i++){vec2 e=p-uS;e.x*=uAsp;s+=texture2D(t,p).rgb*w*smoothstep(.3,.02,length(e));p+=d;w*=.96;}
gl_FragColor=vec4(s/20.,1.);}`, { t: { value: null }, uS: { value: new THREE.Vector2() }, uAsp: { value: 1 } });
  const soma = mk('uniform sampler2D tC,tB,tE,tR;uniform vec2 uS;uniform float uR,uG,uK,uOnda,uT,uLr,uLk,uAsp;uniform vec2 uLc;varying vec2 vUv;void main(){vec2 uv=vUv+uOnda*.0035*vec2(sin(vUv.y*70.+uT*9.)+.5*sin(vUv.y*23.-uT*5.),cos(vUv.x*60.+uT*7.));'+
    'if(uLk>0.){vec2 d=uv-uLc;d.x*=uAsp;float r=length(d)+1e-5,w=uLr*.22,g=exp(-(r-uLr)*(r-uLr)/(w*w));uv-=d/r*vec2(1./uAsp,1.)*g*w*.55*uLk;}'+
    'vec3 c=texture2D(tC,uv).rgb,b=texture2D(tB,uv).rgb+texture2D(tE,uv).rgb*.22;c=max(c,vec3(0.));c=min(c,vec3(8.));c*=1.6/max(1.6,max(c.r,max(c.g,c.b)));float cl=clamp(dot(c,vec3(.2126,.7152,.0722)),0.,1.);c+=b*uK*(1.-cl*.7);if(uR>0.)c+=min(texture2D(tR,uv).rgb,vec3(.5))*vec3(1.,.9,.74)*uR*(1.-cl);'+
    'if(uG>0.){vec2 e=vUv-uS;e.x*=uAsp;float r=length(e),an=atan(e.y,e.x);' + // Sol visível: clarão, estrela de 6 pontas e dois reflexos de lente
    'float g=exp(-r*46.)*1.5+exp(-r*9.)*.26+pow(abs(cos(an*3.)),90.)*exp(-r*11.)*.42+exp(-abs(e.y)*210.)*exp(-abs(e.x)*3.6)*.3;' +
    'vec2 m=.5-uS,g1=vUv-(uS+m*1.45),g2=vUv-(uS+m*2.1);g1.x*=uAsp;g2.x*=uAsp;' +
    'vec3 lz=vec3(1.,.9,.72)*g+vec3(.25,.6,1.)*(1.-smoothstep(0.,.035,abs(length(g1)-.05)))*.035+vec3(1.,.55,.3)*(1.-smoothstep(0.,.09,length(g2)))*.05;c+=lz*uG*(1.-cl*.75);}' +
    'vec3 x=max(c-.84,vec3(0.));c=min(c,vec3(.84))+.16*(1.-exp(-x*13.));c=mix(c,c*c*(3.-2.*c),.16);' + // brancos: chegam a 1 devagar, sem mancha chapada
    'float l=dot(c,vec3(.2126,.7152,.0722));c=mix(vec3(l),c,1.12);vec2 q=vUv-.5;c*=1.-.16*smoothstep(.35,.85,length(q)*1.15);' +
    'c+=(fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))))-.5)/255.;gl_FragColor=vec4(c,1.);}', { tC: { value: null }, tB: { value: null }, tE: { value: null }, tR: { value: null }, uR: { value: 0 }, uG: { value: 0 }, uS: { value: new THREE.Vector2() }, uK: { value: .5 }, uOnda: { value: 0 }, uT: { value: 0 }, uLc: { value: new THREE.Vector2() }, uLr: { value: 0 }, uLk: { value: 0 }, uAsp: { value: 1 } }); // uL*: lente da bolha de dobra · uOnda: ar tremendo de calor perto do Sol
  const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), claro); quad.frustumCulled = false;
  const cq = new THREE.Scene(); cq.add(quad); const camQ = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  const passo = (m, alvo) => { quad.material = m; ren.setRenderTarget(alvo); ren.render(cq, camQ); };
  function render(scene, cam) {
    Nuvens.preparar(cam);
    if (!ligado) { ren.render(scene, cam); return; }
    ren.getDrawingBufferSize(sz);
    if (sz.x !== w0.x || sz.y !== w0.y) { w0.x = sz.x; w0.y = sz.y; rtA.setSize(sz.x, sz.y); const bw = Math.max(1, sz.x >> 2), bh = Math.max(1, sz.y >> 2); rtB.setSize(bw, bh); rtC.setSize(bw, bh); rtR.setSize(bw, bh); const ew = Math.max(1, sz.x >> 4), eh = Math.max(1, sz.y >> 4); rtE.setSize(ew, eh); rtF.setSize(ew, eh); }
    ren.setRenderTarget(rtA); ren.render(scene, cam); const ar = ren.info.autoReset; ren.info.autoReset = false; // as etapas seguintes somam na contagem da cena, em vez de apagá-la (o diagnóstico mostrava só 1 objeto)
    const cor = Traco.ligado ? Traco.passar(rtA, cam) : rtA.texture;
    claro.uniforms.t.value = cor; passo(claro, rtB);
    const bw = rtB.width, bh = rtB.height;
    for (let k = 0; k < 2; k++) { // duas voltas: halo largo e macio
      borra.uniforms.t.value = rtB.texture; borra.uniforms.uD.value.set((1 + k) / bw, 0); passo(borra, rtC);
      borra.uniforms.t.value = rtC.texture; borra.uniforms.uD.value.set(0, (1 + k) / bh); passo(borra, rtB);
    }
    copia.uniforms.t.value = rtB.texture; passo(copia, rtE); // halo largo: quase de graça em 1/16
    for (let k = 0; k < 2; k++) {
      borra.uniforms.t.value = rtE.texture; borra.uniforms.uD.value.set((1 + k) / rtE.width, 0); passo(borra, rtF);
      borra.uniforms.t.value = rtF.texture; borra.uniforms.uD.value.set(0, (1 + k) / rtE.height); passo(borra, rtE);
    }
    if (solK > .01 || !pronto) { pronto = true; /* 1º quadro: compila já, para não engasgar quando o Sol aparecer */ raios.uniforms.t.value = rtB.texture; raios.uniforms.uAsp.value = sz.x / sz.y; passo(raios, rtC); // desfoca um pouco: some o pontilhado das amostras
      borra.uniforms.t.value = rtC.texture; borra.uniforms.uD.value.set(1.5 / bw, 0); passo(borra, rtR); borra.uniforms.t.value = rtR.texture; borra.uniforms.uD.value.set(0, 1.5 / bh); passo(borra, rtC); }
    soma.uniforms.tE.value = rtE.texture; soma.uniforms.tR.value = rtC.texture; soma.uniforms.uR.value = solK > .01 ? solK * (.35 + forca * 1.1) : 0;
    soma.uniforms.tC.value = cor; soma.uniforms.tB.value = rtB.texture; soma.uniforms.uK.value = forca; soma.uniforms.uT.value = performance.now() * .001; soma.uniforms.uAsp.value = sz.x / sz.y; passo(soma, null); ren.info.autoReset = ar;
  }
  const desligar = () => { if (!ligado) return; ligado = false; for (const r of [rtA, rtB, rtC, rtE, rtF, rtR]) r.dispose(); Traco.soltar(); Nuvens.desligar(); };
  return {
    render, desligar, religar() { Nuvens.religar(); if (!ligado) { ligado = true; lentoT = 0; w0.x = 0; } },
    set forca(v) { forca = v; },
    set onda(v) { soma.uniforms.uOnda.value = v; },
    // lente da bolha de dobra: centro (0..1 na tela), raio (fração da altura) e força; a parede entorta o que está atrás
    lente(x, y, r, k) { soma.uniforms.uLc.value.set(x, y); soma.uniforms.uLr.value = r; soma.uniforms.uLk.value = r > 0 ? k : 0; },
    sol(x, y, k) { solK = k; soma.uniforms.uS.value.set(x, y); soma.uniforms.uG.value = k * (.25 + 1.5 * Math.max(0, forca - .2)); raios.uniforms.uS.value.set(x, y); }, // Sol na tela (0..1) e força dos raios
    get ligado() { return ligado; },
    // ms: tempo médio do quadro. Lento por 4 s seguidos (já na resolução mínima do ultra) → desliga o brilho de vez
    quadro(dt, ms) { if (!ligado) return; if (Traco.quadro(dt, ms)) { pesou = 6; lentoT = 0; Boosts.mostrar('path tracing desligado: estava pesando'); } if (Debug.testando) return; if ((pesou -= dt) > 0) return; lentoT = ms > 22 ? lentoT + dt : Math.max(0, lentoT - dt * 2); if (lentoT > 4) { lentoT = 0; pesou = 6; if (!Nuvens.desligar()) desligar(); } },
  };
})();
