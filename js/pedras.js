'use strict';
/* ============================================================
   MÓDULO: Pedras — pedras soltas no chão da Terra e dos mundos rochosos, em volta da nave (ULTRA)
   Mesma ideia da Grama: quadrados fixos no planeta, sorteio por quadrado (voltar ao lugar mostra as mesmas pedras).
   ============================================================ */
const Pedras = (() => {
  if (!Cena.ultra || !Cena.op.grama) return { atualizar() {}, info: () => 0 };
  const { scene } = Cena, Q = 44, POR = Cena.coarse ? 10 : 6, RAIO = Cena.coarse ? 150 : 270, VAGAS = Cena.coarse ? 60 : 150, N = VAGAS * POR;
  const geo = new THREE.InstancedBufferGeometry(); { // esfera indexada (normais lisas; os cantos vêm do shader)
    const g = new THREE.IcosahedronGeometry(1, Cena.coarse ? 1 : 2), P = g.attributes.position, m = new Map(), p = [], ix = [];
    for (let i = 0; i < P.count; i++) { const k = [P.getX(i), P.getY(i), P.getZ(i)].map(v => v.toFixed(4)).join(); if (!m.has(k)) { m.set(k, p.length / 3); p.push(P.getX(i), P.getY(i), P.getZ(i)); } ix.push(m.get(k)); }
    geo.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); geo.setIndex(ix); }
  const aP = new THREE.InstancedBufferAttribute(new Float32Array(N * 4), 4), aC = new THREE.InstancedBufferAttribute(new Float32Array(N * 4), 4);
  for (const a of [aP, aC]) a.setUsage(THREE.DynamicDrawUsage); geo.setAttribute('aP', aP); geo.setAttribute('aC', aC); geo.instanceCount = N;
  const AP = Ancora.nova(), uRel = { value: new THREE.Vector3() }, c3 = () => ({ value: new THREE.Color() });
  const mat = new THREE.ShaderMaterial({ uniforms: { ...Pbr.u, ...Massa.u, uRel, uAnc: { value: AP.A }, uSol: { value: new THREE.Vector3(0, 1, 0) }, uHaze: Planetas.uHaze, uHazeK: Planetas.uHazeK, uBrL: Planetas.uBrL, uAtm: c3(), uAtmI: { value: 0 }, uLy: { value: Pbr.C.ROCHA || 0 }, uGeo: { value: 1 } },
    vertexShader: `attribute vec4 aP,aC;uniform vec3 uRel,uAnc;varying vec3 vW,vN,vC,vL,vU;varying float vY;
// pedra: esfera cortada por planos sorteados (faces chatas e quinas gastas), deformada e achatada
vec3 pl(float s,float i){vec3 v=fract(sin(vec3(s*12.9+i*78.2,s*39.3+i*11.1,s*73.1+i*37.7))*43758.5)*2.-1.;return normalize(v+.001);}
vec3 forma(vec3 p,float s){float r=1.;for(int i=0;i<9;i++){vec3 n=pl(s,float(i));float d=dot(p,n),h=.56+.24*fract(s*7.+float(i)*.37);if(d>.05)r=min(r,h/d);}
r+=.035*sin(p.x*7.+s*9.)*sin(p.y*6.+s*5.)*sin(p.z*8.);return p*r*vec3(1.,.72,.86);}
void main(){vec3 up=normalize(aP.xyz+uAnc),W0=mat3(modelMatrix)*aP.xyz+uRel;float d=length(W0),k=aP.w*(1.-smoothstep(${(RAIO * .6).toFixed(1)},${(RAIO * .97).toFixed(1)},d));
if(k<.004*d){gl_Position=vec4(2.,2.,2.,1.);return;}
float s=aC.w;vec3 q=normalize(position),t=normalize(cross(q,abs(q.y)<.9?vec3(0.,1.,0.):vec3(1.,0.,0.))),b=cross(q,t),f=forma(q,s),n=normalize(cross(forma(normalize(q+t*.07),s)-f,forma(normalize(q+b*.07),s)-f));
vec3 a=normalize(cross(up,abs(up.y)<.9?vec3(0.,1.,0.):vec3(1.,0.,0.))),c=cross(up,a);float g=s*6.283,cs=cos(g),sn=sin(g);mat3 M=mat3(a*cs+c*sn,up,a*sn-c*cs);
vL=f*k;vY=f.y;vC=aC.rgb;vU=mat3(modelMatrix)*up;vN=mat3(modelMatrix)*(M*n);vW=W0+mat3(modelMatrix)*(M*(f*k)+up*k*.22);gl_Position=projectionMatrix*vec4(mat3(viewMatrix)*vW,1.);}`,
    fragmentShader: `precision highp float;${Pbr.GLSL}${Massa.GLSL}uniform vec3 uSol,uHaze,uAtm;uniform float uHazeK,uBrL,uAtmI,uLy,uGeo;varying vec3 vW,vN,vC,vL,vU;varying float vY;
void main(){vec3 L=normalize(uSol),up=normalize(vU),V=normalize(-vW),N=normalize(vN),col=vC;float ru=.75;vec3 p=vL*.33,dx=dFdx(p),dy=dFdy(p);
if(uPbr>0.){pz();vec3 w=pw(normalize(cross(dFdx(vL),dFdy(vL))+1e-6));pt(uLy,p,w,dx,dy,1.);vec3 g=gA/gW;col*=mix(vec3(1.),g*g*mix(1.,.85,uGeo),uPbr);N=normalize(N+(gN/gW-N*dot(gN/gW,N))*.9*uPbr);}
col=mix(col,col*vec3(.78,.86,.55),uGeo*step(vC.b,.7)*smoothstep(.55,.95,dot(N,up))*.4);col=mix(col,vec3(.9,.94,1.),uGeo*step(.7,vC.b)*smoothstep(.1,.5,dot(N,up))); // musgo em cima, na Terra
col*=mix(.42,1.,smoothstep(-.25,.3,vY)); // pé da pedra: sujo e na sombra
float nlc=dot(up,L),night=1.-smoothstep(-.12,.2,nlc),dif=clamp((dot(N,L)+.08)/1.08,0.,1.)*smoothstep(-.15,.1,nlc);
vec3 c=col*(dif*1.12+.035)+col*(vec3(.045,.055,.09)+uAtm*.2*uAtmI)*night+col*(.05+.15*uAtmI)*(1.-night)*(.5+.5*dot(N,up));c+=brilhoS(N,V,L,ru)*dif;
float ter=exp(-pow((nlc-.03)/.075,2.))*uAtmI;c+=vec3(.5,.16,.05)*ter*(.25+.75*min(dot(col,vec3(.4)),1.))*.55;
float hz=clamp(1.-exp(-length(vW)*uHazeK),0.,1.);hz=max(hz,pow(1.-max(dot(up,V),0.),4.)*clamp(uHazeK*16000.,0.,1.)*.85*smoothstep(90.,uBrL,length(vW)));
c=mix(c,uHaze+vec3(1.,.7,.38)*pow(max(dot(-V,L),0.),7.)*.32*smoothstep(-.15,.15,nlc),hz);c=msCor(c,vW);gl_FragColor=vec4(c,1.);}`.replace('brilhoS(N,V,L,ru)', Pbr.GLSL ? 'brilhoPbr(N,V,L,ru)' : '0.') });
  if (!Pbr.GLSL) return { atualizar() {}, info: () => 0 };
  const malha = new THREE.Mesh(geo, mat); malha.frustumCulled = false; malha.visible = false; malha.layers.set(1); malha.layers.enable(4); malha.userData.tufos = { de: 'aP', rel: uRel, anc: mat.uniforms.uAnc, longe: RAIO }; scene.add(malha); Planetas.relCam(malha, uRel);
  const hsh = (a, b, c, s) => { let n = Math.imul(a | 0, 374761393) + Math.imul(b | 0, 668265263) + Math.imul(c | 0, 1274126177) + Math.imul(s, 362437) | 0; n = Math.imul(n ^ (n >>> 13), 1274126177); return ((n ^ (n >>> 16)) >>> 0) / 4294967296; };
  const vagas = new Map(), livres = [...Array(VAGAS).keys()], EIX = [[0, 1, 2], [1, 2, 0], [2, 0, 1]], p = [0, 0, 0], loc = new THREE.Vector3(), qi = new THREE.Quaternion(), tc = new THREE.Color(); let M = null, fila = [], R = 1, ux = 1e18, uy = 0, uz = 0, corpo = null, terra = false, cA = null, cB = null, ma = 1;
  const ponto = (f, b, c) => { const [ia, ib, ic] = EIX[f >> 1], r2 = R * R - b * b - c * c; if (r2 <= 0) return false; const a = Math.sqrt(r2); if (a < Math.abs(b) || a < Math.abs(c)) return false; p[ia] = f & 1 ? -a : a; p[ib] = b; p[ic] = c; return true; };
  function encher(v, f, i, j) {
    const o = v * POR, P = aP.array, C = aC.array, gx = hsh(i, j, f, 90), gy = hsh(i, j, f, 91);
    for (let k = 0; k < POR; k++) {
      const n = (o + k) * 4, h1 = hsh(i, j, f, k * 5 + 1), h2 = hsh(i, j, f, k * 5 + 2), h3 = hsh(i, j, f, k * 5 + 3), h4 = hsh(i, j, f, k * 5 + 4); P[n + 3] = 0;
      const junto = k > 0 && h4 < .5, fa = junto ? gx + (h1 - .5) * .28 : h1, fb = junto ? gy + (h2 - .5) * .28 : h2; // metade em montinhos em volta de uma maior
      if (!ponto(f, (i + fa) * Q, (j + fb) * Q)) continue; const x = p[0] / R, y = p[1] / R, z = p[2] / R; let e = .22 + Math.pow(h3, 5) * 2.3, h = R; if (k === 0 && h4 < .3) e = 1.2 + h3 * 2.2;
      if (M) { const c = M.campo(x, y, z); if (c.v <= .015 || c.lago > -.015 || c.rio < .058 || c.cid > .15 || c.pista > .4 || terra && c.lago > -2 && Paisagem.naPista(x, y, z)) continue;
        const ro = Math.max(Paisagem.sst(.05, .15, Paisagem.inclinacao(x, y, z, M)), Paisagem.sst(.3, .5, c.v)); if (h4 * .999 > .22 + ro * .8 + Paisagem.sst(.5, .75, c.u) * .3) continue; h += M.alt(x, y, z); e *= 1 + ro * .5;
        if (!terra) { const p = M.S.pal, a = p[6], b = p[7], q = .25 + h2 * .5, f = .8 + h1 * .3; for (let i = 0; i < 3; i++) C[n + i] = (a[i] + (b[i] - a[i]) * q) * f; P[n] = x * h - AP.A.x; P[n + 1] = y * h - AP.A.y; P[n + 2] = z * h - AP.A.z; P[n + 3] = e; C[n + 3] = h2 * .97 + .01; continue; }
        const t = .5 + h2 * .22, ch = Paisagem.corChao(Math.abs(y), c.u); C[n] = t * 1.04 * .8 + ch[0] * .12; C[n + 1] = t * .8 + ch[1] * .12; C[n + 2] = t * .92 * .8 + ch[2] * .12; if (Math.abs(y) + c.v * .1 > .83) { C[n] = .5; C[n + 1] = .6; C[n + 2] = .72; } } // na calota: bloco azulado com neve em cima
      else { tc.copy(cA).lerp(cB, .25 + h2 * .5).multiplyScalar(ma * (.8 + h1 * .3)); C[n] = tc.r; C[n + 1] = tc.g; C[n + 2] = tc.b; }
      P[n] = x * h - AP.A.x; P[n + 1] = y * h - AP.A.y; P[n + 2] = z * h - AP.A.z; P[n + 3] = e; C[n + 3] = h2 * .97 + .01;
    }
    for (const a of [aP, aC]) { a.addUpdateRange(o * 4, POR * 4); a.needsUpdate = true; }
  }
  aP.onUpload(() => aP.clearUpdateRanges()); aC.onUpload(() => aC.clearUpdateRanges());
  // c: corpo mais próximo ({mesh, R, nome}) ou null
  function atualizar(camPos, c) {
    const m = c && (Array.isArray(c.mesh.material) ? c.mesh.material[0] : c.mesh.material), um = m && m.uniforms; let perto = !!(um && um.uK && (um.uK.value === 1 || um.uK.value === 3 || um.uGeo.value > .5));
    if (perto) { loc.copy(camPos).sub(c.mesh.position); perto = loc.length() - c.R < 420; } malha.visible = perto; if (!perto) return;
    const novo = perto ? Paisagem.chao(c) : null; if (!novo) { malha.visible = false; return; }
    if (c !== corpo || novo !== M) { corpo = c; M = novo; R = c.R; terra = c.nome === 'Terra'; cA = um.uA.value; cB = um.uB.value; ma = um.uK.value === 3 ? .8 : 1; vagas.clear(); livres.length = 0; for (let i = 0; i < VAGAS; i++) livres.push(i); for (let i = 3; i < aP.array.length; i += 4) aP.array[i] = 0; aP.clearUpdateRanges(); aP.needsUpdate = true; fila = []; ux = 1e18; const U = mat.uniforms; U.uLy.value = um.uPl ? um.uPl.value.y : 2; U.uGeo.value = terra ? 1 : 0; }
    const U = mat.uniforms; U.uSol.value.copy(um.uSol.value); U.uAtm.value.copy(um.uAtm.value); U.uAtmI.value = um.uAtmI.value;
    malha.quaternion.copy(c.mesh.quaternion); loc.applyQuaternion(qi.copy(c.mesh.quaternion).invert()); loc.multiplyScalar(R / loc.length()); if (AP.em(loc)) { Ancora.mover(aP.array, 4, AP.d); aP.clearUpdateRanges(); aP.needsUpdate = true; } malha.position.copy(AP.A).applyQuaternion(malha.quaternion).add(c.mesh.position);
    if ((loc.x - ux) ** 2 + (loc.y - uy) ** 2 + (loc.z - uz) ** 2 > 150) {
      ux = loc.x; uy = loc.y; uz = loc.z; const quer = new Map(), cc = [ux, uy, uz];
      for (let f = 0; f < 6; f++) { const [ia, ib, ic] = EIX[f >> 1], sg = f & 1 ? -1 : 1; if (sg * cc[ia] < R / Math.sqrt(3) - RAIO) continue;
        for (let i = Math.floor((cc[ib] - RAIO) / Q); i <= (cc[ib] + RAIO) / Q; i++) for (let j = Math.floor((cc[ic] - RAIO) / Q); j <= (cc[ic] + RAIO) / Q; j++) {
          if (!ponto(f, (i + .5) * Q, (j + .5) * Q)) continue; const q = (p[0] - ux) ** 2 + (p[1] - uy) ** 2 + (p[2] - uz) ** 2; if (q < (RAIO + Q * .3) ** 2) quer.set(f + ',' + i + ',' + j, [q, f, i, j]); } }
      for (const [k, v] of vagas) if (!quer.has(k)) { vagas.delete(k); livres.push(v); }
      fila = [...quer].filter(([k]) => !vagas.has(k)).sort((a, b) => b[1][0] - a[1][0]);
    }
    const t0 = performance.now(); while (fila.length && livres.length && performance.now() - t0 < (Telas.preparando ? 10 : 1)) { const [k, [, f, i, j]] = fila.pop(), v = livres.pop(); vagas.set(k, v); encher(v, f, i, j); }
  }
  return { atualizar, falta: () => livres.length ? fila.length : 0, info: () => vagas.size + '/' + fila.length };
})();
