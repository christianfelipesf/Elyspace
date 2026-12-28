'use strict';
/* ============================================================
   MÓDULO: Mergulho — o que a nave sente e levanta ao tocar um líquido
   · FÍSICA: cada líquido tem densidade. Quanto mais denso, menor a velocidade final (cai com a raiz), mais forte a freada na
     entrada, mais pesado o leme e mais força para cima (empuxo). Dentro dele a nave tem inércia: vira o nariz e ainda escorrega.
   · VISUAL: coroa de água, gotas, névoa e ondas em anel na batida; rasante: lençóis de água e esteira na superfície (em mundo sem ar, grãos do chão em arco); bolhas nos motores e nas asas;
     lodo perto do fundo; água escorrendo ao sair.
   Peso: as partículas andam na placa de vídeo (o processador só escreve as que nascem); parado, nada é desenhado.
   ============================================================ */
const Mergulho = (() => {
  const { scene, lite, cru, ultra } = Cena, V = (x, y, z) => new THREE.Vector3(x, y, z), R = Math.random, clamp = Utils.clamp, suave = Utils.suave;
  const a = V(), b = V(), d = V(), up = V(0, 1, 0), lado = V(), fr = V(), vN = V(), Y = V(0, 1, 0), O = V();
  const S = { dens: 1, visc: 0, leme: 1, extra: V() }; let T = 0, corpo = null, ant = 0, pinga = 0, borbulha = 0, dentro = false, somT = 0, lava = false;
  // o líquido de cada lugar: dens relativa à água doce, visc: o quanto gruda (respinga menos, bolha sobe devagar)
  function liquido(c, n) {
    if (Fundo.lava(c)) return [2.7, 1]; if (c.nome === 'Urano') return [1.3, .15]; if (c.nome === 'Netuno') return [1.5, .2]; // água, amônia e metano sob pressão
    if (c.nome === 'Terra') return n && Planetas.campoTerra(n.x, n.y, n.z).lago > 0 ? [1, 0] : [1.03, 0]; // lago doce, mar salgado
    const r = c.mesh.userData && c.mesh.userData.rel, s = r && r.S; if (!s) return [1, 0]; const k = Math.abs(s.o[0] * 7.3) % 1;
    return s.dens ? [.72 + k * .6, k * .3] : [1.15 + k * .25, .1]; // mundos vivos: de hidrocarboneto leve a água pesada; mundos gelados: salmoura
  }
  // ---------- física: devolve a nova velocidade; em S.extra fica o que somar à posição (deriva + empuxo)
  const vel = V();
  function fisica(dt, nose, cima, speed, boost) {
    if (!(dt > 0)) return speed; const p = S.dens, q = Math.sqrt(p), vm = (boost ? 78 : 42) / q * Adapta.ganho('agua', .2);
    if (speed > ant) speed = ant + (speed - ant) / (1 + p); // para acelerar, empurra também a água da frente
    if (speed > vm) speed += (vm - speed) * (1 - Math.exp(-dt * p * (.55 + speed * .016))); // arrasto: cresce com a velocidade
    ant = speed; b.copy(nose).multiplyScalar(speed); vel.lerp(b, 1 - Math.exp(-dt * 2.1 * q)); S.extra.copy(vel).sub(b); if (S.extra.lengthSq() > 900) S.extra.setLength(30);
    S.extra.addScaledVector(cima, clamp((p - .78) * 6, .2, 6) * (boost ? .4 : 1)); return speed;
  }
  // ---------- partículas
  const NP = cru ? 260 : lite ? 340 : ultra ? 1300 : 700, G = new THREE.BufferGeometry(), at = (n, k) => { const x = new THREE.BufferAttribute(new Float32Array(NP * k), k); x.setUsage(THREE.DynamicDrawUsage); G.setAttribute(n, x); return x; }, aP = at('position', 3), aV = at('aV', 3), aD = at('aD', 4);
  for (let i = 0; i < NP; i++) aD.array[i * 4] = -99; const U = { uT: { value: 0 }, uUp: { value: up }, uNiv: { value: 0 }, uPx: { value: 500 }, uCor: { value: new THREE.Color() }, uLodo: { value: new THREE.Color(.5, .46, .34) }, uG: { value: 13 }, uVi: { value: 1 } };
  const MIST = m => { m.blending = THREE.CustomBlending; m.blendSrc = THREE.SrcAlphaFactor; m.blendDst = THREE.OneMinusSrcAlphaFactor; m.blendSrcAlpha = THREE.ZeroFactor; m.blendDstAlpha = THREE.OneFactor; return m; }; // o alfa da tela guarda a marca da água (traco.js)
  const pts = new THREE.Points(G, MIST(new THREE.ShaderMaterial({ transparent: true, depthWrite: false, fog: false, uniforms: U,
    vertexShader: `attribute vec3 aV;attribute vec4 aD;uniform float uT,uNiv,uPx,uG,uVi;uniform vec3 uUp;varying float vA,vK,vH;varying vec2 vS;
void main(){float t=uT-aD.x,k=t/aD.y,s=aD.z,h;vK=aD.w;vS=vec2(fract(aD.z*7.3)*6.28,k);if(t<0.||k>1.){gl_Position=vec4(2.,2.,2.,1.);gl_PointSize=0.;vA=0.;return;}
vec3 p=position;if(vK<.5){p+=aV*t-uUp*.5*uG*t*t;h=dot(p,uUp)-uNiv;vA=smoothstep(-.2,.3,h)*(1.-k*k);s*=.75;}
else if(vK<1.5){p+=aV*(1.-exp(-t*1.7))/1.7-uUp*t*t*.6;h=dot(p,uUp)-uNiv;s*=(1.+2.4*k)*${cru ? '.5' : '1.'};vA=${cru ? '.42' : '.5'}*(1.-k)*smoothstep(0.,.03,k)*smoothstep(-s*.5,s*.3,h);}
else if(vK<2.5){p+=aV*(1.-exp(-t*2.6))/2.6+uUp*t*(1.6+s*3.)*uVi+vec3(sin(t*5.+aD.z*90.),0.,cos(t*4.3+aD.z*70.))*.22*min(t,1.);h=dot(p,uUp)-uNiv;s*=1.+.5*k;vA=(1.-k*k)*smoothstep(0.,-.4,h);}
else{p+=aV*(1.-exp(-t*1.2))/1.2;s*=1.+3.*k;vA=.3*(1.-k)*smoothstep(0.,.15,k);}
vH=vK>1.5?9.:h/max(s*.5,.01);vec4 m=modelViewMatrix*vec4(p,1.);gl_Position=projectionMatrix*m;float l=max(-m.z,.1);vA*=smoothstep(.6,vK>.5&&vK<1.5?8.:3.5,l);gl_PointSize=clamp(s*uPx/l,1.,${lite ? '80.' : '190.'});}`,
    fragmentShader: `precision highp float;uniform vec3 uCor,uLodo;varying float vA,vK,vH;varying vec2 vS;void main(){vec2 q=gl_PointCoord*2.-1.;float r=length(q);if(r>1.)discard;vec3 c=uCor;float a=vA*smoothstep(-.05,.45,vH-q.y);
if(vK<.5)a*=smoothstep(1.,.55,r);else if(vK<1.5||vK>2.5){float w=atan(q.y,q.x)+vS.x,f=.78+.12*sin(w*3.)+.08*sin(w*5.+vS.x*3.);a*=${cru ? 'smoothstep(f,f-.12,r)' : 'smoothstep(f+.2,.05,r)'};if(vK>2.5)c=uLodo;}
else{float b=smoothstep(.55,.92,r)*smoothstep(1.,.93,r);a*=.14+.8*b+smoothstep(.28,.1,length(q-vec2(-.35,-.35)));}
gl_FragColor=vec4(c,a);}` })));
  pts.frustumCulled = false; pts.visible = false; pts.renderOrder = 5; scene.add(pts);
  const A = V(); let iP = 0, fim = -1, sujo = false; // A: âncora das partículas, medida do centro do mundo
  function solta(p, v, tipo, vida, tam) { const i = iP = (iP + 1) % NP; aP.array[i * 3] = p.x - A.x; aP.array[i * 3 + 1] = p.y - A.y; aP.array[i * 3 + 2] = p.z - A.z; aV.array[i * 3] = v.x; aV.array[i * 3 + 1] = v.y; aV.array[i * 3 + 2] = v.z; const j = i * 4, D = aD.array; D[j] = T; D[j + 1] = vida; D[j + 2] = tam; D[j + 3] = tipo; fim = Math.max(fim, T + vida); sujo = true; }
  function ancorar(p) { if (T > fim && T > fimE) { A.copy(p); return; } if (A.distanceToSquared(p) < 160000) return; a.copy(A).sub(p); A.copy(p); for (let i = 0; i < NP; i++) { aP.array[i * 3] += a.x; aP.array[i * 3 + 1] += a.y; aP.array[i * 3 + 2] += a.z; } for (let i = 0; i < NE * 2; i++) { eP.array[i * 3] += a.x; eP.array[i * 3 + 1] += a.y; eP.array[i * 3 + 2] += a.z; } eP.needsUpdate = true; sujo = true; }
  // ---------- coroa e ondas (duas de cada: entrar e sair logo em seguida)
  const RUI = 'float hx(vec2 p){return fract(sin(dot(p,vec2(41.3,289.1)))*43758.5453);}float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hx(i),hx(i+vec2(1,0)),f.x),mix(hx(i+vec2(0,1)),hx(i+vec2(1,1)),f.x),f.y);}';
  const gC = new THREE.CylinderGeometry(1, 1, 1, lite ? 24 : 40, 5, true).translate(0, .5, 0), gO = new THREE.CircleGeometry(1, 40).rotateX(-Math.PI / 2), RAIO = 85;
  const lances = [0, 1].map(() => {
    const u = { uA: { value: 9 }, uK: { value: 1 }, uCor: U.uCor }, base = o => MIST(new THREE.ShaderMaterial(Object.assign({ transparent: true, depthWrite: false, fog: false, side: THREE.DoubleSide, uniforms: u }, o)));
    const coroa = new THREE.Mesh(gC, base({ vertexShader: RUI + 'uniform float uA,uK;varying vec2 vU;varying float vH;void main(){vU=uv;float k=clamp(uA/1.25,0.,1.),w=uv.x*6.28318,j=vn(vec2(cos(w),sin(w))*9.+uK*9.)*.6+vn(vec2(cos(w),sin(w))*2.5-uK*5.)*.4,r=(1.6+5.5*pow(k,.6)*uK)*(1.+uv.y*(.25+.55*k)),h=(2.2+4.6*uK)*(4.*k*(1.-k))*(.35+1.*j);vH=j;vec3 p=vec3(cos(w)*r,uv.y*h,sin(w)*r);gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);}',
      fragmentShader: 'precision highp float;' + RUI + `uniform float uA,uK;uniform vec3 uCor;varying vec2 vU;varying float vH;void main(){float k=clamp(uA/1.25,0.,1.),w=vU.x*6.28318,n=vn(vec2(vU.x*46.,vU.y*4.-uA*5.))*.6+vn(vec2(cos(w),sin(w))*9.+uA*2.)*.4,f=vU.y*.75+k*.55;float a=${cru ? 'smoothstep(f-.04,f+.04,n+.2)*.7' : 'smoothstep(f-.25,f+.3,n+.2)*.75'}*(1.-k*k)*smoothstep(0.,.16,vU.y);gl_FragColor=vec4(uCor*(.82+.25*n),a);}` }));
    const onda = new THREE.Mesh(gO, base({ polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -8, vertexShader: 'varying vec2 vQ;void main(){vQ=position.xz;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader: 'precision highp float;' + RUI + `uniform float uA,uK;uniform vec3 uCor;varying vec2 vQ;void main(){vec2 p=vQ*${RAIO}.;float r=length(p)+(vn(p*.22+uA*.3)-.5)*2.6,fr=3.+uA*10.,x=fr-r,w=sin(x*.85),an=smoothstep(0.,1.5,x)*exp(-max(x,0.)*.085)*exp(-uA*.42);
float n=vn(p*.5+uA*.25)*.6+vn(p*1.3-uA*.4)*.4,rf=3.+6.*sqrt(uA)*uK,es=(1.-smoothstep(rf*.25,rf,r))*exp(-uA*.36);float a=${cru ? 'max(smoothstep(.45,.6,w)*step(.12,an)*.7,smoothstep(.02,.08,es-(1.-n)*.62)*.85*(1.-smoothstep(4.5,6.5,uA)))' : 'max(max(w,0.)*an*.6,smoothstep(0.,.35,es-(1.-n)*.6)*.8)'};
gl_FragColor=vec4(uCor,a*min(1.,uK+.35)*(1.-smoothstep(5.5,7.,uA)));}` }));
    const g = new THREE.Group(); onda.scale.setScalar(RAIO); onda.renderOrder = 3; coroa.renderOrder = 4; coroa.frustumCulled = onda.frustumCulled = false; g.add(onda, coroa); g.visible = false; scene.add(g); return { g, u, coroa, onda, c: null, off: V() };
  }); let iL = 0;
  // batida na superfície: k = força (0..1,5)
  function bater(c, pos, cima, nose, speed, k, sai) {
    const cen = c.mesh.position; corpo = c; lava = Fundo.lava(c); cor(c, cima); ancorar(d.copy(pos).sub(cen)); d.normalize().multiplyScalar(c.R); up.copy(cima); U.uNiv.value = c.R - A.dot(up);
    const l = lances[iL ^= 1]; l.c = c; l.off.copy(d).addScaledVector(cima, .3).addScaledVector(nose, speed * .12); l.u.uA.value = 0; l.u.uK.value = k; l.g.quaternion.setFromUnitVectors(Y, cima);
    fr.copy(nose).addScaledVector(cima, -nose.dot(cima)); if (fr.lengthSq() < .01) fr.set(cima.y, cima.z, -cima.x).cross(cima); fr.normalize(); lado.crossVectors(fr, cima); const f = lite ? .55 : ultra ? 1.7 : 1, peso = (1 - S.visc * .45) / Math.sqrt(Math.max(.7, S.dens));
    const n1 = (90 * f * (.4 + k)) | 0, n2 = (26 * f * (.4 + k)) | 0;
    for (let i = 0; i < n1 + n2; i++) { const w = R() * 6.283, mi = i >= n1, vh = (mi ? 3 + R() * 7 : 4 + R() * 11) * (.45 + k * .75) * peso, vv = (mi ? 2 + R() * 7 : 7 + R() * 15) * (.45 + k * .65) * peso; a.copy(fr).multiplyScalar(Math.cos(w) * vh + speed * (sai ? .4 : .22)).addScaledVector(lado, Math.sin(w) * vh).addScaledVector(cima, vv); b.copy(d).addScaledVector(fr, Math.cos(w) * 1.6).addScaledVector(lado, Math.sin(w) * 1.6); solta(b, a, mi ? 1 : 0, mi ? .9 + R() * 1.1 : 1 + R() * 1.7, mi ? 1.8 + R() * 2.6 * (.5 + k) : .16 + R() * R() * .5); }
  }
  function cor(c, cima) { const el = clamp(vN.copy(Espaco.solPos).sub(c.mesh.position).normalize().dot(cima) * 2.5 + .35, .1, 1); if (Fundo.lava(c)) U.uCor.value.setRGB(1, .5, .14); else U.uCor.value.setRGB(.9 * el, .97 * el, el); U.uLodo.value.setRGB(...(Fundo.gelado(c) ? [.55, .68, .72] : [.42, .38, .27])).multiplyScalar(.25 + .6 * el); }
  function entrar(c, pos, cima, nose, speed) { const k = clamp(.25 + Math.abs(nose.dot(cima)) * speed / 38, .3, 1.5); [S.dens, S.visc] = liquido(c, vN.copy(cima)); U.uVi.value = 1 - S.visc * .75; S.leme = 1 / (1 + .28 * S.dens); vel.copy(nose).multiplyScalar(speed); ant = speed; dentro = true; borbulha = 1.6; bater(c, pos, cima, nose, speed, k, false); return k; }
  function sair(c, pos, cima, nose, speed) { const k = clamp(.2 + Math.abs(nose.dot(cima)) * speed / 45, .25, 1.2); if (dentro) pinga = 2.4; dentro = false; S.extra.set(0, 0, 0); bater(c, pos, cima, nose, speed, k, true); return k; }
  // ---------- ESTEIRA: a marca que o rasante deixa na superfície. Uma fita só: abre em V, espuma nas bordas e no meio, e some em segundos
  const RAS = 32, NE = lite ? 30 : 56, VIDA_E = lite ? 4 : 6, gE = new THREE.BufferGeometry(), atE = (n, k) => { const x = new THREE.BufferAttribute(new Float32Array(NE * 2 * k), k); x.setUsage(THREE.DynamicDrawUsage); gE.setAttribute(n, x); return x; }, eP = atE('position', 3), eL = atE('aL', 4), eT = atE('aT', 3);
  { const ix = []; for (let i = 0; i < NE - 1; i++) ix.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2); gE.setIndex(ix); }
  const est = new THREE.Mesh(gE, MIST(new THREE.ShaderMaterial({ transparent: true, depthWrite: false, fog: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -8, uniforms: { uT: U.uT, uCor: U.uCor },
    vertexShader: `attribute vec4 aL;attribute vec3 aT;uniform float uT;varying vec4 vE;varying float vI;void main(){float t=max(uT-aT.x,0.);vI=t;vE=vec4(aL.w,aT.y,aT.z,4.6+6.*sqrt(t)*(.6+.5*aT.y)+t*1.4);gl_Position=projectionMatrix*modelViewMatrix*vec4(position+aL.xyz*vE.w,1.);}`,
    fragmentShader: 'precision highp float;' + RUI + `uniform vec3 uCor;varying vec4 vE;varying float vI;void main(){float x=abs(vE.x),k=clamp(vI/${VIDA_E}.,0.,1.),q=vE.x*vE.w;
float n=vn(vec2(q*.5,vE.z*.13))*.55+vn(vec2(q*1.4+9.,vE.z*.42))*.45,o=vn(vec2(vE.z*.045+step(0.,q)*31.,3.));x=x*(.82+.36*o)+(n-.5)*.42;float b=smoothstep(.3,.72,x)*smoothstep(1.,.74,x)*(.45+.75*o),m=smoothstep(.6,0.,x)*(1.-smoothstep(0.,.4,k))*.8;
float a=${cru ? 'smoothstep(.36,.44,(b+m)*(.15+1.5*n)-k*.35)*.7' : 'smoothstep(.2,.8,(b+m)*(.15+1.5*n)-k*.3)*.7*smoothstep(1.,.8,abs(vE.x))'}*(1.-k)*clamp(vE.y*1.5,0.,1.)*smoothstep(0.,.05,vI);if(a<.01)discard;gl_FragColor=vec4(uCor*(.86+.2*n),a);}` })));
  est.frustumCulled = false; est.visible = false; est.renderOrder = 3; scene.add(est); let fimE = -1, andou = 1e9, cam0 = 0, fr0 = 0; const ultE = V();
  // a fita é uma fila: a linha 0 anda com a nave; a cada trecho percorrido as outras descem um lugar
  function esteira(dt, forca, vel) {
    if (forca <= 0 && T > fimE) return; const P = eP.array, L = eL.array, Q = eT.array, passo = Math.max(5, vel * VIDA_E / (NE + 6)); b.copy(d).normalize().multiplyScalar(corpo.R + .3).addScaledVector(fr, 3); const nova = T > fimE || ultE.distanceToSquared(b) > 160000;
    if (nova) { Q.fill(0); for (let i = 0; i < NE * 2; i++) { P[i * 3] = b.x - A.x; P[i * 3 + 1] = b.y - A.y; P[i * 3 + 2] = b.z - A.z; Q[i * 3] = T - 99; } andou = 0; } else { const w = ultE.distanceTo(b); andou += w; cam0 += w; }
    ultE.copy(b); if (andou > passo) { andou = 0; P.copyWithin(6, 0, (NE - 1) * 6); L.copyWithin(8, 0, (NE - 1) * 8); Q.copyWithin(6, 0, (NE - 1) * 6); }
    for (let w = 0; w < 2; w++) { const m = w ? 1 : -1; P[w * 3] = b.x - A.x; P[w * 3 + 1] = b.y - A.y; P[w * 3 + 2] = b.z - A.z; L[w * 4] = lado.x * m; L[w * 4 + 1] = lado.y * m; L[w * 4 + 2] = lado.z * m; L[w * 4 + 3] = m; Q[w * 3] = T; Q[w * 3 + 1] = Math.min(1.2, forca); Q[w * 3 + 2] = cam0; }
    if (cam0 > 4000) { cam0 -= 4000; for (let i = 2; i < Q.length; i += 3) Q[i] -= 4000; } if (forca > 0) fimE = T + VIDA_E; eP.needsUpdate = eL.needsUpdate = eT.needsUpdate = true;
  }
  let sobraJ = 0, sobraB = 0, sobraP = 0, sobraL = 0;
  // por quadro, com a câmera pronta. s: { dt, c (mundo), pos, q, nose, cima, speed, boost, livre }
  function atualizar(s, cam) {
    const dt = s.dt, c = s.c; T += dt; U.uT.value = T; if (T > 900 && T > fim && T > fimE) { T = 0; fim = fimE = -1; aD.array.fill(-99); for (let i = 1; i < aD.array.length; i += 4) aD.array[i] = .01; sujo = true; }
    if (!Fundo.em) dentro = false; const molha = dt > 0 && c && c.mesh && !s.fora && Fundo.temMar(c);
    if (molha) {
      d.copy(s.pos).sub(c.mesh.position); const h = d.length() - c.R; if (corpo !== c) { corpo = c; fim = fimE = -1; aD.array.fill(-99); if (!Fundo.em) [S.dens, S.visc] = liquido(c, vN.copy(s.cima)); } fr0 = 0;
      if (h < 40) {
        lava = Fundo.lava(c); ancorar(d); up.copy(s.cima); U.uNiv.value = c.R - A.dot(up); cor(c, up); const f = lite ? .5 : ultra ? 1.6 : 1; fr.copy(s.nose).addScaledVector(up, -s.nose.dot(up)).normalize(); lado.crossVectors(fr, up);
        if (Fundo.em === c && !Fundo.tunel) {
          if (h > -3.5) { sobraJ += dt * f * 150; for (; sobraJ >= 1; sobraJ--) { const m = R() < .5 ? -1 : 1, mi = R() < .4; b.copy(d).normalize().multiplyScalar(c.R).addScaledVector(lado, m * R() * 4.5).addScaledVector(fr, 3 - R() * 5); a.copy(fr).multiplyScalar(s.speed * (.5 + R() * .4)).addScaledVector(lado, m * (2 + R() * 7)).addScaledVector(up, (mi ? 2 + R() * 4 : 4 + R() * 9) * (1 - S.visc * .5)); solta(b, a, mi ? 1 : 0, .6 + R() * .8, mi ? 1.4 + R() * 2 : .14 + R() * .3); } } // cruzando a tona: a água abre em volta do casco
          // bolhas: motores e pontas das asas; na entrada a nave leva uma nuvem de ar junto
          borbulha = Math.max(0, borbulha - dt); sobraB += dt * f * (9 + s.speed * .55 + (s.boost ? 48 : 0) + borbulha * 95);
          for (; sobraB >= 1; sobraB--) { const asa = R() < .3 && !borbulha, m = R() < .5 ? -1 : 1; a.set(asa ? m * 4.6 : borbulha ? (R() - .5) * 8 : m * .55 + (R() - .5) * .5, (R() - .5) * .5, asa ? .8 : borbulha ? (R() - .5) * 5 : 2.6).applyQuaternion(s.q); b.copy(d).add(a); a.copy(s.nose).multiplyScalar(s.speed * (borbulha ? .5 : .12)).add(vN.set(R() - .5, R() - .5, R() - .5).multiplyScalar(borbulha ? 7 : 2.4)); solta(b, a, 2, 1.2 + R() * 2.2, .1 + R() * R() * (borbulha ? .55 : .34)); }
          const chao = d.length() - Fundo.leito(c, vN.copy(d).normalize()); if (chao < 17 && s.speed > 14 && !lava) { sobraL += dt * f * 16 * (1 - chao / 17 + .2); for (; sobraL >= 1; sobraL--) { b.copy(d).addScaledVector(up, -chao + 1).addScaledVector(lado, (R() - .5) * 9).addScaledVector(fr, -2 - R() * 5); a.copy(up).multiplyScalar(1.5 + R() * 3).addScaledVector(fr, s.speed * .2).addScaledVector(lado, (R() - .5) * 5); solta(b, a, 3, 1.6 + R() * 1.6, 1.6 + R() * 2); } }
          if ((somT -= dt) < 0) { somT = .35 + R() * (s.boost ? .5 : 1.6); AudioFX.bolha && AudioFX.bolha(lava); }
        } else if (h > 0 && h < RAS && s.speed > 20 && !s.chao && Fundo.prof(c, vN.copy(d).normalize()) > 0) {
          // RASANTE: o ar empurrado pela nave abre a água embaixo dela. Dos dois lados sai um lençol de névoa e gotas; atrás, mais longe, os dois se juntam numa cauda alta
          const k = Math.pow(1 - h / RAS, 1.4) * clamp(s.speed / 130, .3, 1.7) * (s.boost ? 1.2 : 1), gr = (1 - S.visc * .55) / Math.sqrt(Math.max(.7, S.dens)); fr0 = k; sobraJ = Math.min(14, sobraJ + dt * f * (110 + 130 * k) * Math.min(1, k * 2.4));
          for (; sobraJ >= 1; sobraJ--) { const m = R() < .5 ? -1 : 1, mi = R() < (lava ? .12 : .6), longe = mi && R() < .3, tr = R() * s.speed * dt; // tr: nasce espalhado pelo caminho do quadro, sem formar grumos
            b.copy(d).normalize().multiplyScalar(c.R).addScaledVector(lado, m * (longe ? R() * 3 : 2 + R() * 4 + h * .16)).addScaledVector(fr, (longe ? -26 - R() * 14 : 2 + R() * (8 + s.speed * .06)) - tr); // a pressão chega à água um pouco antes da nave
            a.copy(fr).multiplyScalar(s.speed * (longe ? .2 + R() * .3 : .78 + R() * .26)).addScaledVector(lado, m * (longe ? R() * 3 : (6 + R() * 15) * (.5 + .6 * k))).addScaledVector(up, (longe ? 7 + R() * 9 : mi ? 5 + R() * 11 : 7 + R() * 12) * (.5 + .7 * k) * gr);
            solta(b, a, mi ? 1 : 0, mi ? 1 + R() * 1.2 : .6 + R() * .9, mi ? (longe ? 3.4 + R() * 3.4 : 1.6 + R() * 2.2) * (.6 + .5 * k) : .12 + R() * R() * .34); }
        }
        if (pinga > 0 && !Fundo.em) { pinga -= dt; sobraP += dt * f * 60 * Math.min(1, pinga); for (; sobraP >= 1; sobraP--) { a.set((R() - .5) * 9, -.25, R() * 1.8 - .4).applyQuaternion(s.q); b.copy(d).add(a); a.copy(s.nose).multiplyScalar(s.speed * .86).addScaledVector(up, -1); solta(b, a, 0, .5 + R() * .8, .1 + R() * .17); } }
        if (Fundo.em === c && !Fundo.tunel && h > -5) fr0 = .5 * (1 + h / 5) * clamp(s.speed / 40, 0, 1); // logo abaixo da tona também risca a superfície
        esteira(dt, fr0, s.speed);
      } else pinga = 0;
    } else if (dt > 0 && c && c.mesh && !s.fora && !s.chao && !Fundo.em && !(c.rho0 > 0) && !c.sol && s.superf && s.speed > 20) { // MUNDO SEM AR: o jato arranca grãos do chão. Sem ar não há nuvem: cada grão faz o seu arco e cai
      d.copy(s.pos).sub(c.mesh.position); const r = d.length(), sf = s.superf(c, vN.copy(d).multiplyScalar(1 / r)), h = r - sf; if (corpo !== c) { corpo = c; fim = fimE = -1; aD.array.fill(-99); }
      if (h > 0 && h < 48) {
        ancorar(d); up.copy(s.cima); U.uNiv.value = -1e7; const el = clamp(vN.copy(Espaco.solPos).sub(c.mesh.position).normalize().dot(up) * 2.5 + .1, .03, 1), k = Math.min(1, (1 - h / 48) * 1.6) * clamp(s.speed / 150, .3, 1.7); U.uCor.value.setRGB(.98 * el, .95 * el, .89 * el); /* grão solto pega o Sol de lado: mais claro que o chão */
        fr.copy(s.nose).addScaledVector(up, -s.nose.dot(up)).normalize(); lado.crossVectors(fr, up); sobraJ = Math.min(14, sobraJ + dt * (lite ? 80 : 190) * k);
        for (; sobraJ >= 1; sobraJ--) { const m = R() < .5 ? -1 : 1; b.copy(d).addScaledVector(up, .2 - h).addScaledVector(lado, m * (.5 + R() * 4)).addScaledVector(fr, R() * (14 + s.speed * .1) - R() * s.speed * dt); a.copy(fr).multiplyScalar(s.speed * (.66 + R() * .36)).addScaledVector(lado, m * (4 + R() * 18)).addScaledVector(up, 5 + R() * R() * 17); solta(b, a, 0, 1.6 + R() * 2.2, .16 + R() * R() * .5); }
      }
    }
    U.uG.value = c && c.g ? clamp(13 * c.g / 22, 1.6, 30) : 13;
    if (sujo) { aP.needsUpdate = aV.needsUpdate = aD.needsUpdate = true; sujo = false; }
    est.visible = T < fimE && !!corpo && !corpo.morre && !Fundo.sub; if (est.visible) est.position.copy(corpo.mesh.position).add(A);
    pts.visible = T < fim && !!corpo && !corpo.morre; if (pts.visible) { pts.position.copy(corpo.mesh.position).add(A); U.uPx.value = Cena.ren.domElement.height / (2 * Math.tan(cam.fov * Math.PI / 360)); }
    for (const l of lances) { if (l.u.uA.value > 7 || !l.c) { l.g.visible = false; continue; } l.u.uA.value += dt; l.g.position.copy(l.c.mesh.position).add(l.off); l.g.visible = !l.c.morre; l.coroa.visible = l.u.uA.value < 1.25; l.onda.visible = !Fundo.sub; }
  }
  // o corpo d'água balança a câmera devagar (nada de tremida)
  function balanco(cam, t, fp) { if (!Fundo.em || Fundo.tunel) return; const k = fp ? .5 : 1; cam.rotateZ((Math.sin(t * .75) * .6 + Math.sin(t * 1.27 + 1) * .4) * .017 * k); if (!fp) cam.position.addScaledVector(a.set(0, 1, 0).applyQuaternion(cam.quaternion), Math.sin(t * .9) * .22); }
  return Object.assign(S, { liquido, fisica, entrar, sair, atualizar, balanco, _: () => ({ vivas: Array.from({ length: NP }, (_, i) => T - aD.array[i * 4] < aD.array[i * 4 + 1] ? 1 : 0).reduce((x, y) => x + y, 0), dens: S.dens }) });
})();
