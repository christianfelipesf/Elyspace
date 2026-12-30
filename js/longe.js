'use strict';
/* ============================================================
   MÓDULO: Longe — árvores, matas e prédios da Terra depois de onde paisagem.js para (1 a 2,3 mil u), até o fundo do vale (Ultra: 20 mil u, 13 km)
   · O chão em volta é cortado em ladrilhos. Cada um é calculado UMA vez, fora da linha principal (longe-worker.js), e fica parado na placa: voar não refaz nada, só pede os ladrilhos novos à frente.
   · Dois anéis de verde: no de dentro, árvore por árvore e mata em grupos; no de fora, um grupo grande vale por muitos. Prédios até onde ainda têm alguns pontos na tela: os altos vão mais longe.
   · A placa joga fora o ladrilho inteiro que não está na imagem. Cada peça cresce aos poucos onde a de perto some, então nada aparece de estalo.
   Quanto longe: opção "Alcance do cenário" (grafico.js).
   ============================================================ */
const Longe = (() => {
  const G = Cena.op.longe | 0; if (!G || typeof Worker === 'undefined') return { atualizar() {}, info: () => null };
  const U = Cena.ultra, { kit } = Paisagem, RAIO = kit.RAIO, V = () => new THREE.Vector3(), R = Config.terraR, CEL = kit.CEL, PASSO = U ? 2 : 1;
  const F1 = [0, RAIO * 1.9, U ? 5200 : 4200, 7000][G], F2 = [0, RAIO * 3.6, U ? 12000 : 9500, 20000][G], FC = [0, RAIO * 3, 9000, 16000][G], CEL2 = [0, 170, 140, 115][G];
  const L1 = Math.round(2400 / (CEL * PASSO)) * CEL * PASSO, P2 = Math.round(CEL2 / CEL), L2 = Math.round(5600 / (P2 * CEL)) * P2 * CEL, QC = Cidades.Q;
  // ---------- formas
  let idC = 0; // que copa do grupo (cada uma ganha o seu tom); -1: tronco
  function copa(l, x, z, r, h, y0, n, bico, tom, D) { idC++; // base, barriga e topo; bico: pinheiro
    const g0 = x * 1.7 + z, an = bico ? [[r, y0], [r * .62, y0 + (h - y0) * .42]] : [[r * .72, y0], [r, y0 + (h - y0) * .45]], pt = (k, q) => { const a = (q + k * .5) / n * 6.28319 + g0; return [x + Math.cos(a) * an[k][0], an[k][1], z + Math.sin(a) * an[k][0]]; }, top = [x + r * .12, h, z], m = y0 + (h - y0) * .3;
    const v = p => { const e = [p[0] - x, (p[1] - m) * (bico ? .5 : 1.1), p[2] - z], q = Math.hypot(...e) || 1; l.push(...p, e[0] / q, e[1] / q, e[2] / q, tom * (.62 + .5 * (p[1] - y0) / (h - y0)), idC); }, tri = (a, b, c) => { v(a); v(b); v(c); };
    for (let q = 0; q < n; q++) { const a = pt(0, q), b = pt(0, q + 1), c = pt(1, q), d = pt(1, q + 1); if (D) { tri(a, c, b); tri(b, c, d); } tri(c, top, d); }
  }
  const forma = l => { const n = l.length / 8, p = new Float32Array(n * 3), q = new Float32Array(n * 4), t = new Float32Array(n); for (let i = 0; i < n; i++) { p.set(l.slice(i * 8, i * 8 + 3), i * 3); q.set(l.slice(i * 8 + 3, i * 8 + 7), i * 4); t[i] = l[i * 8 + 7]; } return { p: new THREE.BufferAttribute(p, 3), q: new THREE.BufferAttribute(q, 4), t: new THREE.BufferAttribute(t, 1) }; };
  const tronco = (l, r, h) => { for (let i = 0; i < 3; i++) { const a = i * 2.0944, b = a + 2.0944, A = [Math.cos(a), Math.sin(a)], B = [Math.cos(b), Math.sin(b)]; for (const [c, y] of [[A, 0], [A, h], [B, 0], [B, 0], [A, h], [B, h]]) l.push(c[0] * r, y, c[1] * r, c[0], 0, c[1], .42, -1); } };
  const uma = b => { const l = []; tronco(l, b ? .4 : .5, b ? 3 : 4.6); if (b) copa(l, 0, 0, 2.7, 11.5, 1.6, 5, true, .95, true); else copa(l, 0, 0, 3.7, 9.6, 2.2, 5, false, 1, true); return forma(l); };
  const grupo = (n, lados) => { const l = []; let s = 91; const rd = () => (s = s * 16807 % 2147483647) / 2147483647; for (let i = 0; i < n; i++) { const a = i * 2.39996, d = 20 * Math.sqrt((i + .3) / n); copa(l, Math.cos(a) * d, Math.sin(a) * d, 23 / Math.sqrt(n) + rd() * 2.4, 7.5 + rd() * 5.5, -2, lados, false, .8 + (i * 5 % n) / n * .4, true); } return forma(l); };
  const FOR = [uma(false), uma(true), grupo(8, 4), grupo(5, 4)];
  const caixa = (() => { const g = new THREE.BoxGeometry(1, 1, 1).toNonIndexed(); g.translate(0, .5, 0); const p = [], n = [], a = g.attributes; for (let i = 0; i < a.position.count; i += 6) { if (a.normal.getY(i) < -.5) continue; for (let k = i; k < i + 6; k++) { p.push(a.position.getX(k), a.position.getY(k), a.position.getZ(k)); n.push(a.normal.getX(k), a.normal.getY(k), a.normal.getZ(k), 1); } } return { p: new THREE.Float32BufferAttribute(p, 3), q: new THREE.Float32BufferAttribute(n, 4) }; })();
  // ---------- material
  const uRel = { value: V() }, uCen = { value: V() }, uAn = { value: new THREE.Vector4() }; // uAn: onde nasce (de, até) e onde some (de, até)
  const base = { ...Massa.u, uSol: Planetas.uSol, uHaze: Planetas.uHaze, uHazeK: Planetas.uHazeK, uBrL: Planetas.uBrL, uCen, uRel, uAn };
  // a profundidade é puxada .3% para a câmera: a esta distância o número dela tem passos de vários metros e a copa brigava com o próprio chão
  const FIM = 'vC=aC.rgb;gl_Position=projectionMatrix*vec4(mat3(viewMatrix)*vW*.997,1.);', CAB = 'uniform vec3 uRel,uCen;uniform vec4 uAn;attribute vec4 aQ;attribute vec4 aC;varying vec3 vN,vW,vC,vL;varying float vT;\n', SOME = 'float rente(vec3 o,vec3 n){return length(o-n*dot(o,n));}\n';
  const FRAG = kit.LUZ + '\n', cabF = `precision highp float;${Massa.GLSL}uniform vec3 uSol,uHaze,uCen;uniform float uHazeK,uBrL;varying vec3 vN,vW,vC,vL;varying float vT;\n`;
  const mV = new THREE.ShaderMaterial({ uniforms: base, vertexShader: CAB + SOME + kit.MOLDE + `attribute vec3 aP,aE;attribute float aT;void main(){vec3 o=aP+uRel,n=normalize(o-uCen);float d=rente(o,n),h=fract(dot(aP,vec3(.137,.071,.093))),j=.93+.07*h,k=smoothstep(uAn.x*j,uAn.y*j,d)*(1.-smoothstep(uAn.z*j,uAn.w*j,d));if(k<.02){gl_Position=vec4(2.,2.,2.,1.);return;}
vec3 t=normalize(cross(n,abs(n.y)<.9?vec3(0.,1.,0.):vec3(1.,0.,0.))),b=cross(n,t);float a=h*6.283;vec3 X=t*cos(a)+b*sin(a),Z=cross(X,n),p=molde(position,floor(aC.w*255.+.5),aT<0.)*vec3(aE.x,aE.y,aE.x)*k;float qC=fract(sin(aT*12.9+h*61.)*4375.5);if(aE.z>1.5&&aE.z<2.5&&p.y>0.)p.y*=.78+.55*fract(qC*7.3);vW=o+X*p.x+n*p.y+Z*p.z;vN=X*aQ.x+n*aQ.y+Z*aQ.z;vL=position;vT=aQ.w*(.88+.24*fract(h*7.3));${FIM}if(aE.z>1.5&&aE.z<2.5)vC=tomCopa(vC,qC);}`,
    fragmentShader: cabF + kit.VOLF + `void main(){vec3 N=normalize(vN),col=vC*vT;${FRAG}c+=vC*vec3(1.,1.05,.3)*(pow(max(dot(-V,L),0.),3.)*.6+${U ? '.12' : '.0'})*dia;c+=col*.1*dia*max(dot(N,up),0.);c*=mix(1.,volume(N,L,up),dia);${kit.BRUMA}gl_FragColor=vec4(c,1.);}` });
  // pedra: 20 faces tortas, cada uma com a sua luz; em cima, clara; o pé some no escuro
  const PEDRA = (() => { const g = new THREE.IcosahedronGeometry(1.75, 0), P = g.attributes.position; for (let i = 0; i < P.count; i++) { const x = P.getX(i), y = P.getY(i), z = P.getZ(i), k = 1 + .2 * Math.sin(x * 2.3 + z * 1.1) + .16 * Math.sin(y * 3.1 + x); P.setXYZ(i, x * k * 1.1, y * k * .8 + .45, z * k * .92); } g.computeVertexNormals(); const N = g.attributes.normal, l = []; for (let i = 0; i < P.count; i++) l.push(P.getX(i), P.getY(i), P.getZ(i), N.getX(i), N.getY(i), N.getZ(i), Math.min(1.1, .62 + .28 * (P.getY(i) + .9)), 0); return forma(l); })();
  const mR = new THREE.ShaderMaterial({ uniforms: base, vertexShader: mV.vertexShader, fragmentShader: cabF + `void main(){vec3 N=normalize(vN),col=vC*vT;${FRAG}c+=col*.12*dia*max(dot(N,up),0.);${kit.BRUMA}gl_FragColor=vec4(c,1.);}` });
  // prédio: de longe a janela é menor que um ponto; as faixas de andar aparecem só enquanto cabem na tela e depois viram a média delas
  const mP = new THREE.ShaderMaterial({ uniforms: base, vertexShader: CAB + SOME + `attribute vec3 aP,aE,aX;void main(){vec3 o=aP+uRel,n=normalize(o-uCen);float d=rente(o,n),h=fract(dot(aP,vec3(.137,.071,.093))),lim=min(uAn.w,aE.y*420.),k=smoothstep(uAn.x,uAn.y,d)*(1.-smoothstep(lim*.8,lim,d));if(k<.02){gl_Position=vec4(2.,2.,2.,1.);return;}
vec3 X=aX,Z=cross(X,n),p=position*aE*k;vW=o+X*p.x+n*p.y+Z*p.z;vN=X*aQ.x+n*aQ.y+Z*aQ.z;vL=vec3(aQ.x*aQ.x>.5?p.z:p.x,p.y-3.,aQ.y);vT=h;${FIM}}`,
    fragmentShader: cabF + `float hs(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
void main(){vec3 N=normalize(vN),col=vC;float px=length(vW)*.0011,lado=1.-step(.5,vL.z),alto=lado*step(7.,vL.y);vec2 g=vec2(vL.x/2.4,vL.y/3.2),w=vec2(px/2.4,px/3.2);vec2 f=abs(fract(g)-.5),j=1.-smoothstep(.3-w,.3+w,f);float jan=mix(.36,j.x*j.y,1.-smoothstep(.35,.9,max(w.x,w.y)))*(vL.y>4.?lado:0.);if(lado<.5)col=mix(vec3(.34,.33,.32),col,.35);
${FRAG}vec3 rf=reflect(-V,N);vec3 vd=mix(vec3(.05,.06,.075),uHaze*.75,.15+.6*pow(1.-max(dot(V,N),0.),3.))*(dia*.9+.06);vd+=vec3(1.,.93,.8)*pow(max(dot(rf,L),0.),90.)*1.5*dia;c=mix(c,vd,jan*.8);
// NOITE: janelas acesas em blocos que crescem com a distância, para nunca cintilar
float e=max(1.,exp2(ceil(log2(max(w.x,w.y)*2.+.001))));vec2 q=floor(g/e);float s=hs(q+vT*91.),ac=smoothstep(.52-.1*min(e,3.),.9,s);c+=mix(vec3(1.,.72,.38),vec3(.8,.9,1.),step(.8,hs(q+vT*37.+5.)))*ac*jan*night*.95;
${kit.BRUMA}gl_FragColor=vec4(c,1.);}` });
  // SOMBRA NO CHÃO do que está depois do mapa de sombra: um retângulo por peça, deitado na encosta e esticado para longe do Sol. Cada ponto dele olha para o Sol e pergunta se a peça
  // (um ovo, ou a caixa do prédio) está no caminho. Só escurece o que já está desenhado; dois triângulos por peça
  const COM = !!Cena.op.sombra, QUAD = new THREE.Float32BufferAttribute([-1, 0, -1, 1, 0, -1, 1, 0, 1, -1, 0, -1, 1, 0, 1, -1, 0, 1], 3);
  const chaoS = (forma, sink) => { const cx = !forma; return new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendSrc: THREE.ZeroFactor, blendDst: THREE.SrcColorFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor, uniforms: { ...base, uF: { value: new THREE.Vector3(...(forma || [0, 0, 0])) }, uS: { value: new THREE.Vector2(...sink) } },
    vertexShader: 'uniform vec3 uRel,uCen,uSol,uF;uniform vec2 uS;uniform vec4 uAn;attribute vec3 aP,aE;attribute vec3 aG;' + (cx ? 'attribute vec3 aX;' : '') + 'varying vec3 vW,vG;flat varying vec3 vD,vR;flat varying vec4 vX;flat varying float vK;\n' + SOME + `void main(){gl_Position=vec4(2.,2.,2.,1.);vec3 o=aP+uRel,n=normalize(o-uCen),L=normalize(uSol);float ln=dot(n,L);if(ln<.02)return;float d=rente(o,n),h=fract(dot(aP,vec3(.137,.071,.093)));
${cx ? 'float lim=min(uAn.w,aE.y*420.),k=smoothstep(uAn.x,uAn.y,d)*(1.-smoothstep(lim*.8,lim,d));' : 'float j=.93+.07*h,k=smoothstep(uAn.x*j,uAn.y*j,d)*(1.-smoothstep(uAn.z*j,uAn.w*j,d));'}if(k<.02)return;
vec3 t=abs(n.x)+abs(n.y)<1e-3?vec3(1.,0.,0.):normalize(vec3(n.y,-n.x,0.)),b=cross(n,t),gr=t*aG.x+b*aG.y,H=L-n*ln;float lh=length(H);vec3 U=lh>.01?H/lh:t,W=cross(n,U);float su=dot(gr,U),sw=dot(gr,W),tg=max(ln/max(lh,.01),su+.22),q=1./(tg-su),s=uS.x+uS.y*aE.x*k,a,c,r;vK=smoothstep(.04,.34,(ln-lh*su)/sqrt(1.+su*su+sw*sw));if(vK<.02)return; // encosta de costas para o Sol: já está escura, quase não há sombra a desenhar
${cx ? 'vR=aE*k*vec3(.5,1.,.5);r=length(vR.xz);float D=max(vR.y-s,0.)*q;a=-D*.5;c=D*.5+r;vec3 Z=cross(aX,n);vX=vec4(dot(U,aX),dot(U,Z),dot(W,aX),dot(W,Z));' : 'vec3 fo=uF;float e=aG.z;if(e>.5){if(e<1.5)fo=vec3(5.,6.9,1.9);else if(e<2.5)fo=vec3(2.1,7.4,5.8);else if(e<4.5&&e>3.5)fo=vec3(3.4,2.7,3.2);else if(e>7.5)fo=vec3(2.2,8.8,2.);else if(e>5.5)fo*=e<6.5?vec3(.6,1.25,1.25):vec3(1.4,.84,.84);}vR=fo*vec3(aE.x,aE.y,aE.y)*k;r=vR.x;a=-(vR.y-s)*q;c=sqrt(r*r+vR.z*vR.z*q*q);vX=vec4(0.);'}
float u=a+position.x*c*1.12,w=position.z*r*1.12;vG=vec3(u,s+su*u+sw*w,w);vD=normalize(vec3(1.,tg,0.));vW=o+U*u+W*w+n*(vG.y+.3);gl_Position=projectionMatrix*vec4(mat3(viewMatrix)*vW*.9972,1.);}`,
    fragmentShader: `precision highp float;${Massa.GLSL}uniform vec3 uSol,uCen;uniform float uHazeK,uBrL;varying vec3 vW,vG;flat varying vec3 vD,vR;flat varying vec4 vX;flat varying float vK;
void main(){${cx ? 'vec3 p=vec3(vG.x*vX.x+vG.z*vX.z,vG.y,vG.x*vX.y+vG.z*vX.w),D=vec3(vD.x*vX.x,vD.y,vD.x*vX.y);D+=vec3(lessThan(abs(D),vec3(1e-4)))*2e-4;vec3 A=(vec3(-vR.x,0.,-vR.z)-p)/D,B=(vR-p)/D,mi=min(A,B),ma=max(A,B);float t0=max(max(mi.x,max(mi.y,mi.z)),0.),t1=min(ma.x,min(ma.y,ma.z)),f=smoothstep(0.,1.5+length(vW)*.0012,t1-t0);' : 'vec3 e=vec3(vR.x,vR.z,vR.x),p=(vG-vec3(0.,vR.y,0.))/e,D=vD/e;float t=max(-dot(p,D)/dot(D,D),0.),m=length(p+D*t),f=1.-smoothstep(.72,1.08,m);'}
if(f<.01)discard;vec3 L=normalize(uSol),up=normalize(vW-uCen),V=normalize(-vW);float nlc=dot(up,L),dist=length(vW),hz=clamp(1.-exp(-dist*uHazeK),0.,1.);hz=max(hz,pow(1.-max(dot(up,V),0.),4.)*clamp(uHazeK*16000.,0.,1.)*.85*smoothstep(90.,uBrL,dist));
f*=vK*(1.-hz)*smoothstep(.02,.12,nlc)*clamp(msCor(vec3(1.),vW).g-msCor(vec3(0.),vW).g,0.,1.);gl_FragColor=vec4(mix(vec3(1.),mix(vec3(.6,.6,.64),vec3(.38,.42,.5),smoothstep(.08,.35,nlc)),f),1.);}` }); };
  // raio, meio e meia altura de cada forma · quanto a peça foi enterrada (fixo, por tamanho)
  const mS = COM ? { 0: chaoS([3.6, 5.9, 3.9], [0, .6]), 1: chaoS([2.3, 5.6, 5.2], [0, .6]), 2: chaoS([23, 3, 7.5], [1, 0]), 3: chaoS([1.95, .45, 1.6], [0, .5]), moita: chaoS([23, 3, 7.5], [2, 0]), caixa: chaoS(null, [3, 0]) } : null;
  // ---------- ladrilhos
  const CEN = V(), l = V(), o = V(), tem = new Map(), FACES = []; for (let ia = 0; ia < 3; ia++) for (const sg of [1, -1]) FACES.push([ia, (ia + 1) % 3, (ia + 2) % 3, sg]);
  // de, até (nascer) e de, até (sumir) de cada anel; o começo do primeiro acompanha o lote de paisagem.js
  const ANEIS = [{ lado: L1, fim: F1, an: [0, 0, F1 * .84, F1], mat: mV }, { lado: L2, fim: F2, an: [F1 * .84, F1, F2 * .82, F2], mat: mV }, { lado: QC, fim: FC, an: [0, 0, FC * .82, FC], mat: mP, cidade: true }];
  const MATA = [0, 0, F1 * .84, F1]; // os grupos de copas nascem antes: onde acabam os de paisagem.js (RMATA)
  let ofic = [], id = 0, on = false, esperaT = 0; const pedidos = new Map();
  function abrir() { for (let i = 0, n = G > 2 && (navigator.hardwareConcurrency || 4) > 6 ? 2 : 1; i < n; i++) try { const w = new Worker('js/longe-worker.js?v=436'); w.n = 0; w.onmessage = e => { w.n--; const t = pedidos.get(e.data.id); pedidos.delete(e.data.id); if (t && t.vivo) erguer(t, e.data); }; w.onerror = e => { console.warn('longe', e.message); ofic = ofic.filter(x => x !== w); }; w.postMessage({ abrir: 1, ultra: U, lite: Cena.lite, cru: Cena.cru, cel: CEL }); ofic.push(w); } catch (_) {} }
  const inst = (g, nome, a, n, norm) => g.setAttribute(nome, new THREE.InstancedBufferAttribute(a, n, norm));
  function malha(t, F, P, C, k, raio, mat, G, som, an) {
    const g = new THREE.InstancedBufferGeometry(), n = P.length / k; g.setAttribute('position', F.p); g.setAttribute('aQ', F.q); if (F.t) g.setAttribute('aT', F.t); const a = new Float32Array(n * 3), b = new Float32Array(n * 3), x = k > 6 && new Float32Array(n * 3); for (let i = 0; i < n; i++) for (let q = 0; q < 3; q++) { a[i * 3 + q] = P[i * k + q]; b[i * 3 + q] = P[i * k + 3 + q]; if (x) x[i * 3 + q] = P[i * k + 6 + q]; }
    inst(g, 'aP', a, 3); inst(g, 'aE', b, 3); if (x) inst(g, 'aX', x, 3); { const c4 = new Uint8Array(n * 4); /* WebGPU não aceita cor de 3 bytes */ for (let i = 0; i < n; i++) { for (let q = 0; q < 3; q++) c4[i * 4 + q] = C[i * 3 + q]; c4[i * 4 + 3] = G[i * 3 + 2]; /* feitio (molde) */ } inst(g, 'aC', c4, 4, true); } g.instanceCount = n; g.boundingSphere = new THREE.Sphere(V(), raio);
    por(t, g, mat, an); t.n += n; if (!COM) return;
    const s = new THREE.InstancedBufferGeometry(); s.setAttribute('position', QUAD); for (const a of ['aP', 'aE', 'aX']) if (g.attributes[a]) s.setAttribute(a, g.attributes[a]); inst(s, 'aG', G, 3); s.instanceCount = n; s.boundingSphere = new THREE.Sphere(V(), raio + 120); por(t, s, som, an).renderOrder = -50; // antes de qualquer coisa transparente
  }
  function por(t, g, mat, an = t.A.an) {
    const m = new THREE.Mesh(g, mat); m.matrixAutoUpdate = true; m.onBeforeRender = (r, s, cam) => { uRel.value.copy(m.position).sub(cam.position); uCen.value.copy(CEN).sub(cam.position); uAn.value.fromArray(an); mat.uniformsNeedUpdate = true; }; if (U) m.layers.set(1); m.visible = false; Cena.scene.add(m); t.m.push(m); return m;
  }
  function erguer(t, d) {
    t.pronto = true; if (!d.P.length) return; const C = d.C, P = d.P, Gr = d.G, k = t.A.cidade ? 9 : 6; let r = 0; for (let i = 0; i < P.length; i += k) r = Math.max(r, Math.hypot(P[i], P[i + 1], P[i + 2])); r += 140;
    if (t.A.cidade) return malha(t, caixa, P, C, 9, r, mP, Gr, COM && mS.caixa);
    const cx = [[], [], [], []]; for (let i = 0; i < P.length / 6; i++) cx[P[i * 6 + 5]].push(i); cx.forEach((q, e) => { if (!q.length) return; const p = new Float32Array(q.length * 6), c = new Uint8Array(q.length * 3), gr = new Float32Array(q.length * 3); q.forEach((i, z) => { gr.set(Gr.subarray(i * 3, i * 3 + 3), z * 3); p.set(P.subarray(i * 6, i * 6 + 6), z * 6); c.set(C.subarray(i * 3, i * 3 + 3), z * 3); }); if (e === 3) return malha(t, PEDRA, p, c, 6, r, mR, gr, COM && mS[3]); const mo = e === 2 && t.A === ANEIS[1]; malha(t, mo ? FOR[3] : FOR[e], p, c, 6, r, mV, gr, COM && mS[mo ? 'moita' : e], e === 2 && !mo ? MATA : undefined); });
  }
  function tirar(k, t) { t.vivo = false; for (const m of t.m) { Cena.scene.remove(m); m.geometry.deleteAttribute('position'); m.geometry.deleteAttribute('aQ'); m.geometry.deleteAttribute('aT'); /* a forma é de todos: descartada junto, sumia da placa para os outros */ m.geometry.dispose(); } tem.delete(k); }
  function escolher() { // que ladrilhos faltam, do mais perto para o mais longe (os da frente antes)
    const falta = []; for (const t of tem.values()) t.quer = false; o.set(0, 0, -1).applyQuaternion(Cena.cam.quaternion);
    for (let a = 0; a < 3; a++) { const A = ANEIS[a], L = A.lado; for (let f = 0; f < 6; f++) { const [ia, ib, ic, sg] = FACES[f], c = [l.x, l.y, l.z]; if (sg * c[ia] < R * .55) continue;
      for (let i = Math.floor((c[ib] - A.fim) / L); i * L < c[ib] + A.fim; i++) for (let j = Math.floor((c[ic] - A.fim) / L); j * L < c[ic] + A.fim; j++) { const b = (i + .5) * L, e = (j + .5) * L, q = R * R - b * b - e * e; if (q <= 0) continue; const p = [0, 0, 0]; p[ia] = sg * Math.sqrt(q); p[ib] = b; p[ic] = e; const dx = p[0] - l.x, dy = p[1] - l.y, dz = p[2] - l.z, d = Math.hypot(dx, dy, dz), meia = L * .9; if (d > A.fim + meia || a === 1 && d + meia < A.an[0]) continue; /* o miolo fica pronto e escondido: quando a nave dispara e o lote de perto encolhe, não há buraco */
        const k = a + ':' + f + ':' + i + ':' + j; let t = tem.get(k); if (t) { t.quer = true; if (!t.pronto && !t.pedido) falta.push(t); t.d = d * (1.5 - .5 * (dx * o.x + dy * o.y + dz * o.z) / d); } else { t = { A, f, i, j, p, m: [], n: 0, vivo: true, quer: true, d: d * (1.5 - .5 * (dx * o.x + dy * o.y + dz * o.z) / d) }; tem.set(k, t); falta.push(t); } } } }
    for (const [k, t] of tem) if (!t.quer) tirar(k, t); // saiu do alcance (com meio ladrilho de folga)
    return falta.sort((a, b) => a.d - b.d);
  }
  let fila = [];
  function pedir() { for (const w of ofic) while (w.n < 2 && fila.length) { const t = fila.shift(); if (!t.vivo) continue; t.pedido = true; pedidos.set(++id, t); w.n++; const L = t.A.lado; w.postMessage(t.A.cidade ? { id, cidade: 1, f: t.f, i: t.i, j: t.j, O: t.p } : { id, f: t.f, b: t.i * L, c: t.j * L, lado: L, passo: t.A === ANEIS[1] ? P2 : PASSO, moita: t.A === ANEIS[1], O: t.p }); } }
  function sumir() { if (!on) return; on = false; for (const [k, t] of tem) tirar(k, t); fila = []; }
  return {
    // cen: centro da Terra · terra: a nave está nela
    atualizar(cam, cen, terra) {
      l.copy(cam).sub(cen); const alt = l.length() - R; const bl = terra ? [0, 3500, 8000, 14000][G] : 1100, br = Planetas.uBrL; br.value += (bl - br.value) * .05; if (!terra || alt > F2 * .8) { sumir(); return; } if (!ofic.length && !id) { abrir(); id = 1; } if (!ofic.length) return; on = true; CEN.copy(cen); l.multiplyScalar(R / l.length());
      const L = kit.ativo ? Math.max(RAIO - kit.uOff.value, 1) : 0; ANEIS[0].an[0] = L * .8; ANEIS[0].an[1] = L * .98; { const m = kit.ativo ? Math.max(kit.RMATA - kit.uOff.value, 1) : 0; MATA[0] = m * .8; MATA[1] = m * .98; } ANEIS[2].an[0] = Math.max(0, L - 45) * .8; ANEIS[2].an[1] = Math.max(0, L - 45) * .98;
      if (performance.now() > esperaT) { esperaT = performance.now() + 400; fila = escolher(); } pedir();
      for (const t of tem.values()) { const v = t.A === ANEIS[1] || Math.hypot(t.p[0] - l.x, t.p[1] - l.y, t.p[2] - l.z) + t.A.lado * .9 > (t.A === ANEIS[0] ? MATA : t.A.an)[0]; for (const m of t.m) { m.visible = v; m.position.set(cen.x + t.p[0], cen.y + t.p[1], cen.z + t.p[2]); } }
    },
    testar(v) { const a = ANEIS.map(x => x.mat.visible); for (const x of ANEIS) x.mat.visible = v; return () => ANEIS.forEach((x, i) => { x.mat.visible = a[i]; }); },
    info: () => { let n = 0, p = 0, q = 0; for (const t of tem.values()) { q++; if (t.pronto) p++; n += t.n; } return { ladrilhos: q, prontos: p, pecas: n, malhas: [...tem.values()].reduce((a, t) => a + t.m.length, 0), F1, F2, FC }; }
  };
})();
