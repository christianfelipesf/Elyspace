'use strict';
/* ============================================================
   MÓDULO: Grama — tufos em volta da nave, na Terra (Ultra e, mais perto, Médio)
   O chão é dividido em quadrados fixos (grade de faces de cubo, como a Paisagem). Cada quadrado perto da nave ocupa uma vaga
   fixa no buffer: ao voar, só os quadrados novos são calculados e enviados. O vento e o sopro da nave são da placa.
   ============================================================ */
const Grama = (() => {
  if (Cena.lite || Cena.cru || Cena.coarse || !Cena.op.grama) return { atualizar() {}, mover() {}, info: () => 0 };
  const { scene } = Cena, Q = 30, L = 28, POR = L * L, RAIO = Cena.op.grama === 1 ? 95 : 145, VAGAS = Cena.op.grama === 1 ? 56 : 106, N = VAGAS * POR, PLACA = 2.6; // Q: lado do quadrado; PLACA: ms por quadro para gerar
  // tufo: 3 folhas de papel cruzadas e abertas para fora (12 triângulos), com um maço de dezenas de folhas finas recortado em cada uma
  const geo = new THREE.InstancedBufferGeometry(); {
    const p = [], uv = [], ix = []; let k = 0;
    for (let i = 0; i < 3; i++) { const a = i * 2.094 + .3, dx = Math.cos(a), dz = Math.sin(a), W = .85, H = .82, ab = .16;
      for (const y of [0, .5, 1]) for (const s of [-1, 1]) { const f = .1 + ab * y + .22 * y * y; p.push(dx * W * s - dz * f, y * H, dz * W * s + dx * f); uv.push((s + 1) / 2, y); }
      ix.push(k, k + 1, k + 2, k + 1, k + 3, k + 2, k + 2, k + 3, k + 4, k + 3, k + 5, k + 4); k += 6; }
    geo.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); geo.setIndex(ix);
  }
  // o desenho dos maços, feito aqui mesmo (nada para baixar): 4 maços lado a lado. R: claro e escuro da folha · G: espiga ou flor · B: folha seca · A: recorte
  const tMaco = (() => {
    const TL = 256, NT = 4, w = TL * NT, h = TL, cv = [0, 1].map(() => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c.getContext('2d', { willReadFrequently: true }); }), [cor, alf] = cv; let sm = 7; const r = () => (sm = Math.imul(sm ^ sm >>> 15, 1 | sm) + 0x6D2B79F5 | 0, ((sm ^ sm >>> 14) >>> 0) / 4294967296);
    cor.fillStyle = 'rgb(120,0,0)'; cor.fillRect(0, 0, w, h); alf.fillStyle = '#000'; alf.fillRect(0, 0, w, h);
    for (let n = 0; n < NT; n++) for (let i = 0; i < 46; i++) { const f = i / 46, u = r() * 2 - 1, alto = (.38 + .6 * Math.pow(r(), 1.3) * (1 - u * u * .45)) * h * .96, x0 = (n + .5 + u * .36) * TL, x1 = Math.max((n + .03) * TL, Math.min((n + .97) * TL, x0 + (u * .16 + (r() - .5) * .3) * TL * alto / h)), lg = 2.1 + r() * 2.3, seca = r() < .16 ? 200 : r() * 45, luz = .55 + .45 * f, espiga = i > 40;
      const yp = h - alto, xm = x0 + (x1 - x0) * .25, ym = h - alto * .6, folha = (c, l) => { c.beginPath(); c.moveTo(x0 - l, h); c.quadraticCurveTo(xm - l, ym, x1, yp); c.quadraticCurveTo(xm + l, ym, x0 + l, h); c.fill(); };
      const g = cor.createLinearGradient(0, h, 0, yp), t = v => 'rgb(' + (v * luz | 0) + ',0,' + (seca | 0) + ')'; g.addColorStop(0, t(62)); g.addColorStop(.35, t(140)); g.addColorStop(1, t(238)); cor.fillStyle = g; folha(cor, espiga ? 1.2 : lg); alf.fillStyle = '#fff'; folha(alf, espiga ? 1.2 : lg);
      if (!espiga) { cor.strokeStyle = 'rgba(20,0,' + (seca | 0) + ',.35)'; cor.lineWidth = 1; cor.beginPath(); cor.moveTo(x0, h); cor.quadraticCurveTo(xm, ym, x1, yp); cor.stroke(); }
      else for (let q = 0; q < 6; q++) for (const c of cv) { c.fillStyle = c === cor ? 'rgb(' + (170 + q * 14) + ',255,150)' : '#fff'; c.beginPath(); c.ellipse(x1 - (x1 - xm) * q * .035 + (q % 2 ? 1.6 : -1.6), yp + 4 + q * 3.6, 2.3, 3.4, 0, 0, 7); c.fill(); } }
    const a = cor.getImageData(0, 0, w, h).data, b = alf.getImageData(0, 0, w, h).data, d = new Uint8Array(w * h * 4); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const o = ((h - 1 - y) * w + x) * 4, q = (y * w + x) * 4; d[o] = a[q]; d[o + 1] = a[q + 1]; d[o + 2] = a[q + 2]; d[o + 3] = b[q]; }
    const tx = new THREE.DataTexture(d, w, h); tx.magFilter = THREE.LinearFilter; tx.minFilter = THREE.LinearMipmapLinearFilter; tx.generateMipmaps = true; tx.anisotropy = 4; tx.needsUpdate = true; return tx;
  })();
  const aP = new THREE.InstancedBufferAttribute(new Float32Array(N * 4), 4), aC = new THREE.InstancedBufferAttribute(new Float32Array(N * 4), 4);
  for (const a of [aP, aC]) a.setUsage(THREE.DynamicDrawUsage); geo.setAttribute('aP', aP); geo.setAttribute('aC', aC); geo.instanceCount = N;
  const uRel = { value: new THREE.Vector3() };
  const mat = new THREE.ShaderMaterial({ side: THREE.DoubleSide, uniforms: { tMaco: { value: tMaco }, uFl: { value: [0, 0, 0, 0].map(() => new THREE.Vector3()) }, ...Vento.u, ...Ancora.u, ...Massa.u, uRel, uSol: Planetas.uSol, uHaze: Planetas.uHaze, uHazeK: Planetas.uHazeK, uBrL: Planetas.uBrL, uMol: Planetas.uMol, uPi: Planetas.uPi, ...SombraU.u },
    vertexShader: Vento.GLSL + `attribute vec4 aP,aC;uniform vec3 uRel,uAnc;uniform vec4 uVN;uniform float uMol;uniform vec2 uPi;varying vec3 vW,vC,vU;varying float vY,vB,vT,vF;varying vec2 vQ;
uniform vec3 uFl[4];varying vec3 vFc;
void main(){vT=fract(sin(aC.w*78.233)*43758.5453);{int fi=int(aC.w/10.);vF=fi>0?1.:0.;vFc=fi>0?uFl[min(fi-1,3)]:vec3(0.);}vQ=vec2((uv.x+floor(fract(vT*7.3+float(gl_VertexID/6)*.37)*4.))*.25,uv.y);vec3 up=normalize(aP.xyz+uAnc),W0=aP.xyz+uRel;float d=length(W0),k=aP.w*(1.-smoothstep(${(RAIO * .55).toFixed(1)},${(RAIO * .97).toFixed(1)},d));
if(k<.02){gl_Position=vec4(2.,2.,2.,1.);return;}
vec3 a=normalize(cross(up,abs(up.y)<.9?vec3(0.,1.,0.):vec3(1.,0.,0.))),b=cross(up,a);float c=cos(aC.w),s=sin(aC.w);vec2 q=mat2(c,s,-s,c)*position.xz;
float y=position.y*k,larg=1.+smoothstep(30.,130.,d)*.5;
vec3 v=vento(aP.xyz,up);vec3 dn=aP.xyz-uVN.xyz;float al=dot(uVN.xyz-aP.xyz,up);dn-=up*dot(dn,up);float r=length(dn)+.01;
v+=dn/r*uVN.w*exp(-r*.11)*smoothstep(26.,4.,al)*(1.2+.5*sin(uVT*19.-r*1.3)); // sopro da nave
v*=1.-.18*uMol;float m=length(v),t=position.y*position.y*k;v*=min(1.,1.15/max(m,.01)); // molhada pesa
if(uPi.x>.05){float hq=uPi.y*1.7+aC.w*7.,hk=floor(hq),hp=hq-hk;v+=(a*sin(aC.w*9.)+b*cos(aC.w*7.))*step(1.-.55*uPi.x,fract(sin(aC.w*91.7+hk*7.31)*4375.8))*exp(-hp*7.)*sin(hp*38.)*.3;y-=uMol*.05*t;} // cada gota que acerta a folha dá um tranco nela

vW=W0+(a*q.x+b*q.y)*mix(1.,larg,.5)*k+up*(y-.08-dot(v,v)*t*.38)+v*t;vU=up;vY=position.y;vB=min(m,1.2);vC=aC.rgb;gl_Position=projectionMatrix*vec4(mat3(viewMatrix)*vW,1.);}`,
    fragmentShader: `precision highp float;uniform sampler2D tMaco;${SombraU.GLSL}${Massa.GLSL}uniform vec3 uSol,uHaze;uniform float uHazeK,uBrL,uMol;varying vec3 vW,vC,vU;varying float vY,vB,vT,vF;varying vec2 vQ;
varying vec3 vFc;
void main(){vec4 q=texture2D(tMaco,vQ);vec2 mp=fwidth(vQ)*vec2(1024.,256.);float al=q.a*(1.+max(0.,.5*log2(max(dot(mp,mp),1e-4)))*.42);if(al<.45)discard; // ao longe o recorte afrouxa: sem isto as folhas finas sumiam
vec3 L=normalize(uSol),up=normalize(vU),V=normalize(-vW),N=up;float nlc=dot(up,L),night=1.-smoothstep(-.12,.2,nlc),dif=clamp((nlc+.08)/1.08,0.,1.);dif=mix(dif,smoothstep(0.,1.,dif),.35);dif*=mix(.36,1.,sombraSol(vW,up).a);
vec3 vd=vC*vec3(.98,1.12,1.12)*(.95+.25*vT),seca=mix(vec3(dot(vC,vec3(.45))),vC,.45)*vec3(1.35,1.24,.95),col=vd*(.3+1.15*q.r)*mix(.62,1.,smoothstep(0.,.35,vY));col=mix(col,seca*(.3+.9*q.r),q.b*.5);col=mix(col,mix(seca,vFc,vF)*(.4+.75*q.r),q.g); // pé na sombra, ponta clara, folhas secas no meio, espigas (ou flores)
col=mix(col,col*1.25+vec3(.05,.05,.01),vB*vY*.55);col*=1.-.3*uMol; // pé escuro, ponta clara; a rajada deixa um brilho que corre
vec3 ouro=mix(vec3(1.),vec3(1.24,.95,.66),(1.-smoothstep(.05,.45,nlc))*smoothstep(-.12,.05,nlc));
vec3 c=col*(dif*1.12*ouro+.035)+col*vec3(.1,.19,.29)*night+vec3(.5,.16,.05)*exp(-pow((nlc-.03)/.075,2.))*(.25+.75*min(dot(col,vec3(.4)),1.))*.55*mix(.75,1.1,vY);c+=vC*vec3(1.1,1.,.35)*pow(max(dot(-V,L),0.),4.)*.55*vY*smoothstep(-.05,.15,nlc); // luz atravessando a folha
c+=uHaze*uMol*(.1+.5*vB)*vY*vY*.22*pow(1.-abs(dot(up,V)),1.5); // a água na folha pega a luz do céu, mais quando o vento a vira
float hz=clamp(1.-exp(-length(vW)*uHazeK),0.,1.);hz=max(hz,pow(1.-max(dot(up,V),0.),4.)*clamp(uHazeK*16000.,0.,1.)*.85*smoothstep(90.,uBrL,length(vW)));c=mix(c,uHaze+vec3(1.,.7,.38)*pow(max(dot(-V,L),0.),7.)*.32*smoothstep(-.15,.15,nlc),hz);c=msCor(c,vW);gl_FragColor=vec4(c,${Cena.ultra ? '1.25' : '1.'});}` /* alfa 1.25: diz a traco.js que é folha fina, para a sombra usar o chão como referência */ });
  const malha = new THREE.Mesh(geo, mat); malha.frustumCulled = false; malha.visible = false; if (Cena.ultra) malha.layers.set(1); malha.userData.tufos = { de: 'aP', rel: uRel, anc: Ancora.u.uAnc, longe: RAIO }; /* WebGPU: a placa tira os que não aparecem (webgpu.js) */ scene.add(malha);
  Planetas.relCam(malha, uRel);
  const hsh = (a, b, c, s) => { let n = Math.imul(a | 0, 374761393) + Math.imul(b | 0, 668265263) + Math.imul(c | 0, 1274126177) + Math.imul(s, 362437) | 0; n = Math.imul(n ^ (n >>> 13), 1274126177); return ((n ^ (n >>> 16)) >>> 0) / 4294967296; };
  const vagas = new Map(), livres = [...Array(VAGAS).keys()], EIX = [[0, 1, 2], [1, 2, 0], [2, 0, 1]], p = [0, 0, 0], loc = new THREE.Vector3(); let fila = [], R = 1, ux = 1e9, uy = 0, uz = 0;
  const ponto = (f, b, c) => { const [ia, ib, ic] = EIX[f >> 1], r2 = R * R - b * b - c * c; if (r2 <= 0) return false; const a = Math.sqrt(r2); if (a < Math.abs(b) || a < Math.abs(c)) return false; p[ia] = f & 1 ? -a : a; p[ib] = b; p[ic] = c; return true; };
  // a cor do lugar, com os mesmos biomas que pintam o chão em planetas.js: mata fechada (Amazônia), campo alagado (Pantanal)
  const mis = (a, b, t) => t > 0 ? a.map((v, i) => v + (b[i] - v) * t) : a, MATA = [.09, .275, .095], ALAG = [.43, .53, .22];
  const corAqui = (c, lat) => { let k = M.cor(lat, c.u); if (M.terra) { k = mis(k, MATA, (c.ba || 0) * .82 * (1 - Paisagem.sst(.45, .72, c.u))); k = mis(k, ALAG, (c.bp || 0) * .75); } return k; };
  function encher(v, f, i, j) {
    const o = v * POR, KQ = Math.max(1, R / 14400); let k = 0, vivos = 0; const G = [], P = aP.array, C = aC.array;
    for (let a = 0; a < 4; a++) for (let b = 0; b < 4; b++) { // solo em 16 pontos; dentro, interpola
      if (!ponto(f, (i + a / 3) * Q, (j + b / 3) * Q)) { G.push([0, 1, 1, 0, 0, 0, 0, 0, 0]); continue; } const x = p[0] / R, y = p[1] / R, z = p[2] / R, c = M.campo(x, y, z);
      const inc = Paisagem.inclinacao(x, y, z, M), ro = M.terra && Campos.serve(c, Math.abs(y), inc) ? 1 : 0;
      const ok = c.v <= .03 || c.lago > -.02 || c.rio < .065 || c.cid > (c.vila ? .27 : .16) || c.v > .4 ? 0 : 1; const k = corAqui(c, Math.abs(y)); G.push([ok * (1 - Paisagem.sst(.07, .15, inc)) * (1 - Paisagem.sst(LC, LC + .08, Math.abs(y))) * (1 - Paisagem.sst(.1, .4, Math.max((c.bd || 0) * (1 - (c.oa || 0)), c.bl || 0))) /* duna é areia */, c.u, Math.abs(y), c.v, 0, ro, k[0], k[1], k[2]]); }
    for (let a = 0; a < L; a++) for (let b = 0; b < L; b++) {
      const h1 = hsh(i * L + a, j * L + b, f, 1), h2 = hsh(i * L + a, j * L + b, f, 2), h3 = hsh(i * L + a, j * L + b, f, 3), n = (o + k) * 4; k++; P[n + 3] = 0;
      const fa = (a + h1) / L, fb = (b + h2) / L; if (!ponto(f, (i + fa) * Q, (j + fb) * Q)) continue;
      const ga = fa * 3, gb = fb * 3, ia = Math.min(2, ga | 0), ib = Math.min(2, gb | 0), ta = ga - ia, tb = gb - ib, A = G[ia * 4 + ib], B = G[ia * 4 + 4 + ib], D = G[ia * 4 + 1 + ib], E = G[ia * 4 + 5 + ib];
      const g = q => (A[q] * (1 - ta) + B[q] * ta) * (1 - tb) + (D[q] * (1 - ta) + E[q] * ta) * tb, x = p[0] / R, y = p[1] / R, z = p[2] / R;
      const seco = g(1), mancha = Utils.vn((x * 260 + 11) * KQ, (z * 260 + y * 190) * KQ), dens = g(0) * (1 - Paisagem.sst(.55, .8, seco) * .8) * (.85 + mancha); if (h3 > dens || M.terra && Planetas.pavimento(x, y, z)) continue;
      let ca = g(5) > .02 ? Campos.em((i + fa) * Q, (j + fb) * Q) : null; if (ca && g(5) <= .5) { if (ca.on && ca.t >= Campos.ARROZ) continue; ca = null; } /* na borda da lavoura o chão já mostra estufa e tanque */ let alt = 1, tal = null; if (ca ? ca.rod < 12 : M.terra && Paisagem.naRua(x, y, z)) continue; if (ca && ca.on) { // talhão: o capim é o que foi plantado ali
        if (ca.t === Campos.ARADA || ca.t >= Campos.ARROZ || ca.estrada && ca.d < 6 || ca.sitio < 40) continue; if (ca.t === Campos.CANOLA) { tal = [.93, .79, .12]; alt = 1.25; } else if (ca.t === Campos.PALHA) { tal = [.8, .7, .46]; alt = .5; } else if (ca.t === Campos.LAVOURA || ca.t === Campos.PIVO) { tal = [.19, .46, .17]; alt = 1.15; } else if (ca.t === Campos.PASTO) { tal = [.48, .6, .24]; alt = .8; } } else ca = null;
      const h = R + M.alt(x, y, z), e = (.95 + h1 * .6) * (.8 + mancha * .8) * alt, cam = tal || !M.terra ? null : Planetas.campina(x * R, y * R, z * R), mC = cam ? (1 - Paisagem.sst(.45, .72, seco)) * (1 - Paisagem.sst(.3, .42, g(3))) : 0, ch = tal || (cam ? Planetas.tinge([g(6), g(7), g(8)], cam, mC) : [g(6), g(7), g(8)]), t = .9 + h2 * .2, campoF = Paisagem.sst(.56, .7, Utils.vn((x * 420 + 5) * KQ, (z * 420 + y * 310) * KQ)) * (M.S && !M.S.flo ? 0 : 1), flor = !tal && h3 < .02 + .26 * campoF && seco < .5, fc = !flor ? 0 : M.S && M.S.flo ? (h2 < .75 ? 1 : 2) : 1 + (Math.min(3, Utils.vn(x * 130 * KQ, (z * 130 + y * 90) * KQ) * 6 - 1 | 0) & 3);
      vivos++; P[n] = x * h - AN.x; P[n + 1] = y * h - AN.y; P[n + 2] = z * h - AN.z; P[n + 3] = cam ? e * (1 + mC * (.4 * cam.o + .25 * cam.g - .1 * cam.v)) : e; C[n] = ch[0] * t; C[n + 1] = ch[1] * t; C[n + 2] = ch[2] * t; C[n + 3] = h2 * 6.283 + fc * 10; // a folha tem sempre a cor do lugar; a dezena diz qual é a flor
    }
    if (vivos) for (const a of [aP, aC]) { a.addUpdateRange(o * 4, POR * 4); a.needsUpdate = true; } return vivos;
  }
  aP.onUpload(() => aP.clearUpdateRanges()); aC.onUpload(() => aC.clearUpdateRanges());
  const TF = [[.95, .82, .25], [.62, .42, .9], [.95, .3, .2], [.95, .72, .85]]; // campos amarelos, lilases, vermelhos e rosados
  const AN = Ancora.mundo.A; let M = Paisagem.chao(null), LC = .7, muda = false; // mundo da vez (a grama toma a cor do chão dele)
  const flores = () => mat.uniforms.uFl.value.forEach((v, i) => v.fromArray(M.S && M.S.flo ? M.S.pal[i ? 17 : 16] : TF[i])); flores();
  function atualizar(camPos, cen, raio, c) {
    const novo = Paisagem.chao(c) || Paisagem.chao(null); if (novo !== M) { M = novo; LC = M.S ? Math.min(.9, M.S.cap - .1) : .7; mat.uniforms.uSol = M.sol; flores(); vagas.clear(); livres.length = 0; for (let i = 0; i < VAGAS; i++) livres.push(i); for (let i = 3; i < aP.array.length; i += 4) aP.array[i] = 0; aP.clearUpdateRanges(); aP.needsUpdate = true; fila = []; ux = 1e9; }
    if (M.S && !(M.S.dens > .3 && M.S.tipo !== 'deserto')) { malha.visible = false; return; }
    R = raio; malha.position.copy(cen).add(AN); loc.copy(camPos).sub(cen); const d = loc.length(), perto = d - R < 260; malha.visible = perto; if (!perto) return;
    loc.multiplyScalar(R / d);
    if ((loc.x - ux) ** 2 + (loc.y - uy) ** 2 + (loc.z - uz) ** 2 > 64) { // andou 8 u: refaz a lista
      ux = loc.x; uy = loc.y; uz = loc.z; const quer = new Map(), c = [ux, uy, uz];
      for (let f = 0; f < 6; f++) { const [ia, ib, ic] = EIX[f >> 1], sg = f & 1 ? -1 : 1; if (sg * c[ia] < R / Math.sqrt(3) - RAIO) continue;
        for (let i = Math.floor((c[ib] - RAIO) / Q); i <= (c[ib] + RAIO) / Q; i++) for (let j = Math.floor((c[ic] - RAIO) / Q); j <= (c[ic] + RAIO) / Q; j++) {
          if (!ponto(f, (i + .5) * Q, (j + .5) * Q)) continue; const q = (p[0] - ux) ** 2 + (p[1] - uy) ** 2 + (p[2] - uz) ** 2; if (q < (RAIO + Q * .3) ** 2) quer.set(f + ',' + i + ',' + j, [q, f, i, j]); } }
      for (const [k, v] of vagas) if (!quer.has(k)) { vagas.delete(k); if (v >= 0) { livres.push(v); muda = true; } }
      fila = [...quer].filter(([k]) => !vagas.has(k)).sort((a, b) => b[1][0] - a[1][0]); // o mais perto sai primeiro (fim da lista)
    }
    const t0 = performance.now(); while (fila.length && livres.length && performance.now() - t0 < (Telas.preparando ? 16 : PLACA)) { const [k, [, f, i, j]] = fila.pop(), v = livres.pop(); muda = true; if (encher(v, f, i, j)) vagas.set(k, v); else { vagas.set(k, -1); livres.push(v); } }
    if (muda) { muda = false; livres.sort((a, b) => b - a); let m = -1; for (const v of vagas.values()) if (v > m) m = v; geo.instanceCount = (m + 1) * POR; } malha.visible = geo.instanceCount > 0; // quadrado sem grama (neve, areia, água) não ocupa vaga nem é desenhado
  }
  const mover = d => { Ancora.mover(aP.array, 4, d); aP.clearUpdateRanges(); aP.needsUpdate = true; };
  return { atualizar, mover, falta: () => livres.length ? fila.length : 0, info: () => vagas.size + '/' + fila.length };
})();
