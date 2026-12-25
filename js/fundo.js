'use strict';
/* ============================================================
   MÓDULO: Fundo — voar por DENTRO dos mundos
   · MAR: em todo mundo com líquido a nave mergulha (nariz para baixo) e sai ao subir: mares e lagos da Terra e dos outros mundos,
     o oceano de Urano e Netuno (gelado) e a lava. Rios e beira rasa não têm fundura: dá para voar rente ou pousar.
     O leito, as plantas e os peixes existem só em volta da câmera; tudo sai de contas sobre a posição, então volta sempre igual.
   · TÚNEL: uma galeria de gelo que atravessa Plutão de um lado a outro.
   Peso: fora d'água e longe de Plutão nada disto existe (malhas criadas na primeira vez e escondidas depois). Debaixo d'água a superfície
   tampa o resto do mundo, e o leito é refeito aos poucos, alguns pontos por quadro.
   ============================================================ */
const Fundo = (() => {
  const { scene, lite, cru, ultra } = Cena, V = (x, y, z) => new THREE.Vector3(x, y, z), clamp = Utils.clamp, suave = Utils.suave;
  const a = V(), b = V(), d = V(), up = V(), qi = new THREE.Quaternion();
  const S = { em: null, tunel: false, sub: 0, luz: 1, get tun() { return tun; }, get boca() { return tun && tun.boca; } }; // em: corpo em que a nave está por dentro · sub: 0..1 câmera submersa · luz: quanto do Sol chega
  // ---------- profundidade
  const relDe = c => { const r = c.mesh.userData && c.mesh.userData.rel; return r && r.S ? r : null; }, gelado = c => c.nome === 'Urano' || c.nome === 'Netuno', temMar = c => { if (c.nome === 'Terra' || gelado(c)) return true; const r = relDe(c); return !!r && !!r.S.molhado; }, lava = c => { const r = relDe(c); return !!r && !!r.S.marT; };
  const onda = (x, y, z) => Math.sin(x * .031 + Math.sin(z * .017) * 2) * Math.cos(z * .027 + y * .021) * 9 + Math.sin(y * .083 + x * .06) * Math.sin(z * .071) * 3.5;
  function prof(c, n) { // u de água sobre o leito naquela direção (0 ou menos: terra firme, rio, lago ou gelo)
    if (!temMar(c)) return 0; const x = n.x * c.R, y = n.y * c.R, z = n.z * c.R; let k = 1;
    if (gelado(c)) return 330 + (Math.sin(x * .0071 + 1) * Math.sin(y * .0083) * Math.cos(z * .0064 + 2)) * 70 + onda(x, y, z) * 1.6; // gigantes de gelo: oceano no mundo inteiro, com o gelo lá embaixo
    k = c.nome === 'Terra' ? Planetas.fundoMar(n.x, n.y, n.z) : Planetas.fundoDe(relDe(c), n.x, n.y, n.z); if (k <= 0) return k * 60; k = Math.min(1, 1.05 * (1 - Math.exp(-k * 9))); /* na escala real a água rasa ia longe demais: aprofunda logo depois da praia */
    const f = Math.sin(x * .0071 + 1) * Math.sin(y * .0083) * Math.cos(z * .0064 + 2); // vales e montes largos
    return k * 125 + (f * 45 + onda(x, y, z)) * Math.min(1, k * 2);
  }
  const leito = (c, n) => S.tunel ? 0 : c.R - Math.max(0, prof(c, n)); // raio do fundo
  // ---------- materiais do mar
  const MAR = { uCam: { value: V() }, uUp: { value: V(0, 1, 0) }, uT: { value: 0 }, uAgua: { value: new THREE.Color() }, uDia: { value: 1 }, uSol: { value: V(0, 1, 0) }, uProf: { value: 50 }, uNave: { value: V() }, uAnc: { value: V() }, uGelo: { value: 0 } };
  const VEU = `uniform vec3 uCam,uUp,uAgua,uSol,uNave,uAnc;uniform float uT,uDia,uProf;
float hx(vec2 p){return fract(sin(dot(p,vec2(41.3,289.1)))*43758.5453);}float vn2(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hx(i),hx(i+vec2(1,0)),f.x),mix(hx(i+vec2(0,1)),hx(i+vec2(1,1)),f.x),f.y);}
vec3 agua(vec3 r){float e=dot(r,uUp);vec3 c=uAgua*(.4+.6*smoothstep(-.7,.85,e));c+=uAgua*pow(max(dot(r,uSol),0.),6.)*.6*uDia;return 1.45*c*(.12+.88*exp(-uProf*.011))*(.1+.9*uDia);}
float caus(vec2 p){float t=uT*.7;vec2 q=p*.13;float x=0.;for(int i=0;i<2;i++){q+=vec2(sin(q.y*1.7+t),cos(q.x*1.5-t*.8));x+=1./(.35+6.*abs(sin(q.x)*cos(q.y)));}return clamp(x*.22,0.,1.3);}
vec3 veu(vec3 c,vec3 w){float l=length(w),k=exp(-l*l*.000055-l*.0032);return mix(agua(w/max(l,1e-3)),c,k);}
float farol(vec3 w){vec3 p=w-uNave;return exp(-dot(p,p)*.0011);}`; // w: posição relativa à câmera
  let mar = null;
  const N = lite ? 37 : 53, PASSO = lite ? 11.5 : 10, NN = N * N, CEL = 15, NPL = lite ? 190 : ultra ? 620 : 420, NPX = lite ? 26 : 44, CARD = lite ? 3 : 5;
  function criarMar() {
    const sm = o => new THREE.ShaderMaterial(Object.assign({ fog: false, uniforms: MAR }, o)), P = 'precision highp float;';
    const g = new THREE.Group(); g.visible = false; scene.add(g);
    // fundo de água, em volta da câmera
    const domo = new THREE.Mesh(new THREE.SphereGeometry(700, 24, 16), sm({ side: THREE.BackSide, vertexShader: 'varying vec3 vW;void main(){vW=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: P + VEU + `varying vec3 vW;void main(){vec3 r=normalize(vW),s=normalize(mix(uUp,uSol,.55)),e=normalize(cross(s,abs(s.y)<.9?vec3(0.,1.,0.):vec3(1.,0.,0.))),f=cross(s,e);vec2 g=vec2(dot(r,e),dot(r,f));g/=max(length(g),1e-3); // feixes de luz que dançam, abrindo a partir do Sol
float ra=vn2(g*5.+uT*.13)*vn2(g*11.-uT*.21);vec3 c=agua(r);c+=mix(uAgua,vec3(.7,.95,1.),.35)*smoothstep(.22,.6,ra)*smoothstep(-.75,-.12,dot(r,uUp))*(1.-smoothstep(-.34,-.06,dot(r,uUp)))*exp(-uProf*.013)*uDia*.42;gl_FragColor=vec4(c,1.);}` }));
    // a superfície vista de baixo: janela clara para o céu em cima, espelho escuro de lado, e a luz dançando
    const teto = new THREE.Mesh(new THREE.RingGeometry(0, 1, 40, 7), sm({ side: THREE.DoubleSide, vertexShader: 'uniform vec3 uCam;varying vec3 vW;varying vec2 vQ;uniform float uCurva;void main(){vQ=position.xy;vec3 q=vec3(position.xy,-dot(position.xy,position.xy)*uCurva);vec4 m=modelViewMatrix*vec4(q,1.);vW=(vec4(m.xyz,0.)*viewMatrix).xyz;gl_Position=projectionMatrix*m;}',
      fragmentShader: P + VEU + `uniform vec2 uDes;varying vec3 vW;varying vec2 vQ;void main(){vec3 r=normalize(vW);float e=dot(r,uUp);vec2 p=vQ*TETO+uDes;
float o=vn2(p*.16+uT*.35)+vn2(p*.37-uT*.5)*.55;float lj=exp(-length(vW)*.007),jan=smoothstep(.5,.84,e+(o-.75)*.42*lj);vec3 c=mix(uAgua*.42,vec3(.62,.9,1.)*(.35+.95*uDia),jan)*(.1+.9*uDia);
c+=vec3(.8,.97,1.)*(pow(o*.62,6.)*1.4+caus(p*.75)*.22)*(.5+jan)*uDia*lj;c+=vec3(1.,.96,.85)*pow(max(dot(r,uSol)+(o-.77)*.05,0.),90.)*3.*uDia;gl_FragColor=vec4(veu(c,vW),1.);}`.replace('TETO', '760.') }));
    teto.material.uniforms = Object.assign({ uDes: { value: new THREE.Vector2() }, uCurva: { value: 0 } }, MAR);
    // leito
    const G = new THREE.BufferGeometry(), idx = []; for (let j = 0; j < N - 1; j++) for (let i = 0; i < N - 1; i++) { const k = j * N + i; idx.push(k, k + 1, k + N, k + 1, k + N + 1, k + N); }
    G.setIndex(idx); G.setAttribute('position', new THREE.BufferAttribute(new Float32Array(NN * 3), 3)); G.setAttribute('aW', new THREE.BufferAttribute(new Float32Array(NN * 3), 3));
    const VW = 'vec4 m=modelViewMatrix*vec4(p,1.);vW=(vec4(m.xyz,0.)*viewMatrix).xyz;gl_Position=projectionMatrix*m;'; // vW: relativo à câmera, nos eixos do mundo
    const chao = new THREE.Mesh(G, sm({ side: THREE.DoubleSide, extensions: { derivatives: true }, vertexShader: 'attribute vec3 aW;varying vec3 vW,vL;void main(){vL=aW;vec3 p=position;' + VW + '}', fragmentShader: P + VEU + `uniform float uGelo;varying vec3 vW,vL;void main(){vec3 n=normalize(cross(dFdx(vW),dFdy(vW)));if(dot(n,uUp)<0.)n=-n;float e=dot(n,uUp);
vec2 p=abs(uUp.y)>.6?vL.xz:abs(uUp.x)>.6?vL.yz:vL.xy;float m=vn2(p*.07),f=vn2(p*.9)*.6+vn2(p*2.3)*.4,on=sin(p.x*.9+p.y*.35+vn2(p*.12)*9.);
vec3 areia=mix(vec3(.62,.57,.42),vec3(.42,.42,.36),m)*(.8+.22*f+.07*on),pedra=vec3(.2,.24,.22)*(.5+.9*f);vec3 c=mix(pedra,areia,smoothstep(.72,.93,e+(m-.5)*.12));
if(uGelo>.5)c=mix(vec3(.3,.5,.6),vec3(.75,.9,.95),f*.6+m*.4)*(.6+.4*e);float prof=max(uProf-dot(vW,uUp),0.),sol=exp(-prof*.012)*uDia;c*=vec3(.75,.95,1.)*(.1+.95*sol*(.35+.65*max(dot(n,uSol),0.)))+vec3(1.1,1.,.85)*farol(vW)*.8;c+=c*caus(p)*sol*${cru ? '.7' : '1.6'};gl_FragColor=vec4(veu(c,vW),1.);}` }));
    // plantas, corais e pedras: uma forma só por tipo, plantadas em casas fixas do mapa
    const forma = (tris) => { const g0 = new THREE.InstancedBufferGeometry(); g0.setAttribute('position', new THREE.Float32BufferAttribute(tris, 3)); g0.setAttribute('aP', new THREE.InstancedBufferAttribute(new Float32Array(NPL * 3), 3)); g0.setAttribute('aE', new THREE.InstancedBufferAttribute(new Float32Array(NPL * 4), 4)); g0.instanceCount = 0; return g0; };
    const folha = []; for (let l = 0; l < 3; l++) { const an = l * 1.05, c = Math.cos(an), s = Math.sin(an), n = lite ? 5 : 8, lg = y => .055 * (1 - y * .75) * (1 + .5 * Math.sin(y * 19 + l * 2)); for (let i = 0; i < n; i++) { const y0 = i / n, y1 = (i + 1) / n, w0 = lg(y0), w1 = lg(y1), q = (w, y) => [c * w + s * .05 * l, y * (1 - l * .17), s * w + c * .05 * l]; folha.push(...q(-w0, y0), ...q(w0, y0), ...q(w1, y1), ...q(-w0, y0), ...q(w1, y1), ...q(-w1, y1)); } }
    const ramos = []; { let sem = 5; const r = () => (sem = sem * 16807 % 2147483647) / 2147483647; for (let i = 0; i < (lite ? 9 : 16); i++) { const an = r() * 6.28, in1 = .15 + r() * .75, L = .55 + r() * .5, c = [Math.cos(an) * in1 * L, L, Math.sin(an) * in1 * L], w = .06 + r() * .05; for (let k = 0; k < 3; k++) { const a0 = k * 2.094, a1 = a0 + 2.094; ramos.push(Math.cos(a0) * w * .6, 0, Math.sin(a0) * w * .6, Math.cos(a1) * w * .6, 0, Math.sin(a1) * w * .6, c[0] + Math.cos(a1) * w, c[1], c[2] + Math.sin(a1) * w, Math.cos(a0) * w * .6, 0, Math.sin(a0) * w * .6, c[0] + Math.cos(a1) * w, c[1], c[2] + Math.sin(a1) * w, c[0] + Math.cos(a0) * w, c[1], c[2] + Math.sin(a0) * w, c[0] + Math.cos(a0) * w, c[1], c[2] + Math.sin(a0) * w, c[0] + Math.cos(a1) * w, c[1], c[2] + Math.sin(a1) * w, c[0], c[1] + w * 1.2, c[2]); } } }
    const pedra = []; { const ico = new THREE.IcosahedronGeometry(1, lite ? 0 : 1), p = ico.attributes.position, h = (x, y, z) => { const s = Math.sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453; return s - Math.floor(s); }; for (let i = 0; i < p.count; i++) { const k = .65 + .55 * h(+p.getX(i).toFixed(3), +p.getY(i).toFixed(3), +p.getZ(i).toFixed(3)); pedra.push(p.getX(i) * k, p.getY(i) * k * .7, p.getZ(i) * k); } }
    const planta = (tris, balanca, cor) => { const m = new THREE.Mesh(forma(tris), sm({ side: THREE.DoubleSide, vertexShader: `attribute vec3 aP;attribute vec4 aE;uniform vec3 uUp;uniform float uT;varying vec3 vW,vC;varying float vY;void main(){vec3 e=normalize(cross(uUp,abs(uUp.y)<.9?vec3(0.,1.,0.):vec3(1.,0.,0.))),n=cross(uUp,e),q=position;float c=cos(aE.y),s=sin(aE.y);q.xz=vec2(q.x*c-q.z*s,q.x*s+q.z*c);
float y=q.y;q.xz*=aE.x*${balanca ? '.9' : '1.'};${balanca ? 'q.xz+=vec2(sin(uT*.9+aE.y*5.+y*3.5),cos(uT*.7+aE.w*9.+y*3.))*y*y*aE.x*.16;' : ''}q.y*=aE.x${balanca ? '*(1.+aE.z*.4)' : ''};vY=y;vC=vec3(aE.z,aE.w,y);vec3 p=aP+e*q.x+uUp*q.y+n*q.z;` + VW + '}',
      fragmentShader: P + VEU + `varying vec3 vW,vC;varying float vY;void main(){vec3 n=normalize(cross(dFdx(vW),dFdy(vW)));float l=.55+.45*abs(dot(n,uSol)),sol=exp(-max(uProf-dot(vW,uUp),0.)*.012)*uDia;vec3 c;${cor}
c*=vec3(.8,.97,1.)*(.12+1.1*sol*l)+vec3(1.1,1.,.85)*farol(vW)*.9;gl_FragColor=vec4(veu(c,vW),1.);}` })); m.frustumCulled = false; g.add(m); return m; };
    const plantas = [planta(folha, 1, 'c=mix(vec3(.1,.17,.05),vec3(.42,.46,.12),vY)*(.7+.6*vC.y);'), planta(ramos, 0, 'c=vC.x<.33?vec3(.86,.3,.26):vC.x<.6?vec3(.85,.56,.2):vC.x<.8?vec3(.62,.3,.68):vec3(.85,.8,.68);c*=.45+.75*vY;'), planta(pedra, 0, 'c=vec3(.25,.28,.25)*(.5+.7*vC.y);')];
    // cardumes: o corpo ondula na placa; o processador só leva o cardume de um lado para o outro
    const px = [], T = (...t) => px.push(...t), anel = (z, w, h) => [[0, h, z], [w, 0, z], [0, -h, z], [-w, 0, z]], sec = [anel(-1, .01, .01), anel(-.45, .16, .27), anel(.2, .14, .25), anel(.75, .03, .06)]; for (let i = 0; i < 3; i++) for (let k = 0; k < 4; k++) { const A = sec[i][k], B = sec[i][(k + 1) % 4], C = sec[i + 1][k], D = sec[i + 1][(k + 1) % 4]; T(...A, ...B, ...C, ...B, ...D, ...C); } T(0, 0, .7, 0, .3, 1.15, 0, -.3, 1.15);
    const gx = new THREE.InstancedBufferGeometry(); gx.setAttribute('position', new THREE.Float32BufferAttribute(px, 3)); { const q = new Float32Array(NPX * 4); for (let i = 0; i < NPX * 4; i++) q[i] = Math.random(); gx.setAttribute('aQ', new THREE.InstancedBufferAttribute(q, 4)); } gx.instanceCount = NPX;
    const cardumes = Array.from({ length: CARD }, (_, i) => { const m = new THREE.Mesh(gx, sm({ side: THREE.DoubleSide, vertexShader: `attribute vec4 aQ;uniform float uT,uTam;varying vec3 vW;varying float vY;void main(){vec3 q=position*uTam*(.7+.6*aQ.w);float t=uT*(.5+aQ.x*.25)+aQ.y*6.28;q.x+=sin(uT*9.+aQ.x*20.+position.z*2.6)*.16*uTam*smoothstep(-.6,1.,position.z);vY=position.y;
vec3 p=q+vec3(sin(t*.7+aQ.z*6.)*(4.+aQ.x*9.),(aQ.z-.5)*9.+sin(t)*1.5,(aQ.y-.5)*26.+cos(t*.6)*4.);` + VW + '}', fragmentShader: P + VEU + 'uniform vec3 uCor;varying vec3 vW;varying float vY;void main(){float sol=exp(-max(uProf-dot(vW,uUp),0.)*.012)*uDia;vec3 c=mix(vec3(.85,.9,.9),uCor,smoothstep(-.12,.1,vY))*(.16+.95*sol)+uCor*farol(vW)*.7;gl_FragColor=vec4(veu(c,vW),1.);}' }));
      m.material.uniforms = Object.assign({ uCor: { value: new THREE.Color([0x3a6fa8, 0xe8a030, 0x5a7c8c, 0xc8503a, 0x3fa88c][i]) }, uTam: { value: [1.1, .8, 1.6, .7, 1][i] } }, MAR); m.frustumCulled = false; g.add(m); return { m, dir: V(1, 0, 0), t: 0, vivo: false, vira: Math.random() * 6 }; });
    // neve marinha: partículas soltas que dão a noção de velocidade
    const gn = new THREE.BufferGeometry(), nn = lite ? 160 : 420, pn = new Float32Array(nn * 3); for (let i = 0; i < pn.length; i++) pn[i] = Math.random() * 90; gn.setAttribute('position', new THREE.BufferAttribute(pn, 3));
    const uAnda = { value: V() }, neve = new THREE.Points(gn, sm({ transparent: true, depthWrite: false, vertexShader: 'uniform vec3 uAnda;uniform float uT;varying float vA;void main(){vec3 w=mod(position-uAnda+vec3(sin(uT*.3+position.y),cos(uT*.2+position.x),0.),90.)-45.;vec4 m=vec4(mat3(viewMatrix)*w,1.);gl_Position=projectionMatrix*m;float l=length(w);vA=smoothstep(45.,20.,l)*smoothstep(1.5,5.,l);gl_PointSize=clamp(90./l,1.,5.);}', fragmentShader: P + VEU + 'varying float vA;void main(){float r=length(gl_PointCoord-.5)*2.;if(r>1.)discard;gl_FragColor=vec4(uAgua*1.6+.25,(1.-r)*vA*.5*(.25+.75*uDia));}' }));
    neve.material.uniforms = Object.assign({ uAnda }, MAR); neve.material.blending = THREE.CustomBlending; neve.material.blendSrc = THREE.SrcAlphaFactor; neve.material.blendDst = THREE.OneMinusSrcAlphaFactor; neve.material.blendSrcAlpha = THREE.ZeroFactor; neve.material.blendDstAlpha = THREE.OneFactor;
    for (const o of [domo, teto, chao, neve]) o.frustumCulled = false; domo.renderOrder = -9; teto.scale.setScalar(760); g.add(domo, teto, chao, neve);
    mar = { g, domo, teto, chao, G, plantas, cardumes, neve, uAnda, anc: V(), ancN: V(), pronto: false, obra: null, corpo: null };
  }
  // ---------- leito refeito aos poucos em torno de um novo ponto
  function comecarObra(c, n) {
    const e = V().crossVectors(n, Math.abs(n.y) < .9 ? V(0, 1, 0) : V(1, 0, 0)).normalize(), f = V().crossVectors(n, e), cel = [];
    const alc = PASSO * (N - 1) / 2 - 8, la0 = Math.asin(clamp(n.y, -1, 1)), lo0 = Math.atan2(n.z, n.x), dl = CEL / c.R; // casas de latitude/longitude: o endereço não depende da câmera
    for (let i = Math.floor((la0 - alc / c.R) / dl); i <= (la0 + alc / c.R) / dl; i++) { const la = (i + .5) * dl, nl = Math.max(1, Math.round(6.283185 * Math.cos(la) / dl)), pl = 6.283185 / nl, m = Math.ceil(alc / (c.R * Math.max(.05, Math.cos(la))) / pl), j0 = Math.floor(lo0 / pl); for (let j = j0 - m; j <= j0 + m; j++) cel.push(i, ((j % nl) + nl) % nl, nl); }
    mar.obra = { c, n: n.clone(), e, f, i: 0, cel, k: 0, pos: new Float32Array(NN * 3), loc: new Float32Array(NN * 3), pl: [[], [], []], alc };
  }
  function obrar(qt) { // qt: pontos por quadro
    const o = mar.obra; if (!o) return; const R = o.c.R;
    while (qt-- > 0 && o.i < NN) {
      const x = (o.i % N - (N - 1) / 2) * PASSO, y = (Math.floor(o.i / N) - (N - 1) / 2) * PASSO; d.copy(o.n).multiplyScalar(R).addScaledVector(o.e, x).addScaledVector(o.f, y).normalize();
      const p = prof(o.c, d), r = R - (p > 0 ? p : p - 14), j = o.i * 3; o.pos[j] = d.x * r - o.n.x * R; o.pos[j + 1] = d.y * r - o.n.y * R; o.pos[j + 2] = d.z * r - o.n.z * R; o.loc[j] = d.x * r % 2000; o.loc[j + 1] = d.y * r % 2000; o.loc[j + 2] = d.z * r % 2000; o.i++;
    }
    if (gelado(o.c) || lava(o.c)) o.k = o.cel.length; // sem vida: só água e gelo
    while (qt-- > 0 && o.k < o.cel.length) {
      const i = o.cel[o.k], j = o.cel[o.k + 1], nl = o.cel[o.k + 2]; o.k += 3; const h = k => Utils.hash(i * 131 + k * 17, j * 7 + 3), dl = CEL / R, la = (i + h(1)) * dl, lo = (j + h(2)) * 6.283185 / nl; d.set(Math.cos(la) * Math.cos(lo), Math.sin(la), Math.cos(la) * Math.sin(lo)); if (d.dot(o.n) < Math.cos(o.alc / R)) continue;
      const p = prof(o.c, d); if (p < 9) continue; const s = h(3), mata = Math.sin(d.x * R * .021) * Math.sin(d.y * R * .019 + 1) * Math.cos(d.z * R * .023), tp = s < .1 ? 2 : mata > .08 && p > 24 ? 0 : s < .42 && p < 130 ? 1 : -1; if (tp < 0 || o.pl[tp].length >= NPL * 7) continue;
      const r = R - p - .4, tam = tp === 0 ? Math.min(p * .8, 14 + h(4) * 34) : tp === 1 ? 2 + h(4) * 4.5 : 2 + h(4) * h(5) * 13; o.pl[tp].push(d.x * r - o.n.x * R, d.y * r - o.n.y * R, d.z * r - o.n.z * R, tam, h(6) * 6.283, h(7), h(8));
    }
    if (o.i < NN || o.k < o.cel.length) return;
    mar.G.attributes.position.array.set(o.pos); mar.G.attributes.aW.array.set(o.loc); mar.G.attributes.position.needsUpdate = mar.G.attributes.aW.needsUpdate = true;
    o.pl.forEach((l, t) => { const g = mar.plantas[t].geometry, n = l.length / 7, P = g.attributes.aP, E = g.attributes.aE; for (let k = 0; k < n; k++) { P.array.set(l.slice(k * 7, k * 7 + 3), k * 3); E.array.set(l.slice(k * 7 + 3, k * 7 + 7), k * 4); } P.needsUpdate = E.needsUpdate = true; g.instanceCount = n; });
    mar.ancN.copy(o.n); mar.corpo = o.c; mar.pronto = true; mar.obra = null;
  }
  const COR = { Terra: 0x1f86a8, Urano: 0x48c4c8, Netuno: 0x2a62d8 };
  function desenharMar(c, dt, t, cam, nave, solP) {
    if (!mar) criarMar(); a.copy(cam.position).sub(c.mesh.position); const r = a.length(); up.copy(a).multiplyScalar(1 / r); mar.g.visible = true;
    if (mar.corpo !== c) mar.pronto = false; const longe = up.dot(mar.ancN) < Math.cos((mar.pronto ? 55 : 1) / c.R);
    if (!mar.obra && (longe || !mar.pronto)) comecarObra(c, up); obrar(mar.pronto ? (lite ? 130 : 420) : 1e5); // a primeira vez é de uma vez, escondida pela espuma da entrada
    MAR.uUp.value.copy(up); MAR.uT.value = t; MAR.uProf.value = c.R - r; MAR.uSol.value.copy(solP).sub(cam.position).normalize(); MAR.uDia.value = clamp(MAR.uSol.value.dot(up) * 2.2 + .35, .04, 1) * Espaco.luz.k; MAR.uNave.value.copy(nave).sub(cam.position);
    { const r = relDe(c); if (r) { const p = r.S.marT ? r.S.pal[15] : r.S.pal[11]; MAR.uAgua.value.setRGB(p[0], p[1], p[2]); } else MAR.uAgua.value.set(COR[c.nome] || COR.Terra); } MAR.uGelo.value = gelado(c) ? 1 : 0; if (lava(c)) { MAR.uDia.value = .8; MAR.uProf.value *= .3; } // a lava tem luz própria // a cor da água de cada mundo
    mar.domo.position.copy(cam.position); mar.teto.position.copy(c.mesh.position).addScaledVector(up, c.R); mar.teto.quaternion.setFromUnitVectors(ZZ, up); mar.teto.material.uniforms.uCurva.value = 380 / c.R; // a tona acompanha a curva do mundo
    { const u = mar.teto.material.uniforms.uDes.value, e = V(1, 0, 0).applyQuaternion(mar.teto.quaternion), f = V(0, 1, 0).applyQuaternion(mar.teto.quaternion); mar.desl = mar.desl || V(); if (mar.antA) { b.copy(a).sub(mar.antA); u.x = (u.x + b.dot(e)) % 5000; u.y = (u.y + b.dot(f)) % 5000; } (mar.antA || (mar.antA = V())).copy(a); }
    b.copy(mar.ancN).multiplyScalar(c.R).add(c.mesh.position); mar.chao.position.copy(b); for (const p of mar.plantas) p.position.copy(b);
    mar.uAnda.value.set(((a.x % 90) + 90) % 90, ((a.y % 90) + 90) % 90, ((a.z % 90) + 90) % 90);
    for (const k of mar.cardumes) { // cada cardume segue reto, vira de vez em quando e desvia do fundo e da tona; ficou longe, reaparece adiante, no véu
      const m = k.m; if (gelado(c) || lava(c)) { m.visible = k.vivo = false; continue; } if (k.vivo) { k.t += dt; a.copy(m.position).sub(cam.position); }
      if (!k.vivo || a.lengthSq() > 230 * 230) { b.set(Math.random() - .5, Math.random() - .5, Math.random() - .5).addScaledVector(up, 0); if (k.vivo) b.addScaledVector(d.copy(nave).sub(cam.position).normalize(), .6); b.addScaledVector(up, -b.dot(up)).normalize(); const R0 = k.vivo ? 200 : 60 + Math.random() * 120; m.position.copy(cam.position).addScaledVector(b, R0); d.copy(m.position).sub(c.mesh.position).normalize(); const p = prof(c, d); if (p < 22) { m.visible = false; k.vivo = false; continue; } m.position.copy(c.mesh.position).addScaledVector(d, c.R - p + 9 + Math.random() * (p - 18)); k.vivo = m.visible = true; k.dir.set(Math.random() - .5, Math.random() - .5, Math.random() - .5); }
      if ((k.vira -= dt) < 0) { k.vira = 3 + Math.random() * 7; k.dir.x += (Math.random() - .5) * 1.5; k.dir.z += (Math.random() - .5) * 1.5; }
      d.copy(m.position).sub(c.mesh.position); const h = d.length(); d.multiplyScalar(1 / h); const foge = a.lengthSq() < 900 ? 2.2 : 1; k.dir.addScaledVector(d, -k.dir.dot(d)).normalize(); const fundo = c.R - prof(c, d) + 9; if (h < fundo) m.position.addScaledVector(d, Math.min(fundo - h, 6 * dt)); else if (h > c.R - 7) m.position.addScaledVector(d, -6 * dt);
      m.position.addScaledVector(k.dir, 5 * foge * dt).addScaledVector(c.v, dt); mx.lookAt(k.dir, O0, d); qa.setFromRotationMatrix(mx); m.quaternion.slerp(qa.setFromRotationMatrix(mx.lookAt(O0, k.dir, d)), Math.min(1, 2 * dt));
    }
  }
  const b1 = new THREE.Color(), ZZ = V(0, 0, 1), O0 = V(), mx = new THREE.Matrix4(), qa = new THREE.Quaternion();

  // ---------- túnel de gelo de Plutão
  let tun = null; const RT = 30, NC = 220;
  function prepararTunel(c) { // só a conta do caminho e os dois buracos na casca; a malha nasce ao chegar perto
    // tudo medido a partir da boca A (O): do centro do mundo, a placa de vídeo não teria precisão. O túnel serpenteia por baixo do gelo e sai 4200 u adiante
    const R = c.R, A = V(.35123147, .28098518, .89313145).normalize(), X = V().crossVectors(V(0, 1, 0), A).normalize(), Z = V().crossVectors(X, A), O = A.clone().multiplyScalar(R), B = A.clone().addScaledVector(X, 4200 / R).normalize(), Bl = B.clone().multiplyScalar(R).sub(O), P = (x, y, z) => V().addScaledVector(X, x).addScaledVector(A, y).addScaledVector(Z, z);
    const cur = new THREE.CatmullRomCurve3([A.clone().multiplyScalar(7), P(0, -240, 0), P(420, -620, 420), P(1250, -880, -120), P(1950, -600, -720), P(2650, -960, -240), P(3350, -680, 460), Bl.clone().addScaledVector(B, -260), Bl.clone().addScaledVector(B, 7)], false, 'centripetal');
    const pts = cur.getSpacedPoints(NC), raio = i => { const s = i / NC, f = Math.max(0, 1 - Math.min(s, 1 - s) / .05); return RT * (1 + .28 * Math.sin(s * 23) * (1 - f)) + f * f * 22; }, tg = pts.map((p, i) => V().subVectors(pts[Math.min(NC, i + 1)], pts[Math.max(0, i - 1)]).normalize());
    const rb = raio(2) - 1;
    tun = { c, cur, pts, tg, raio, A, B, O, Bl, rb, i: 0, g: null, boca: V(), uni: { uT: { value: 0 }, uBo: { value: [V(), Bl] }, uNv: { value: V() } } };
  }
  function criarTunel() {
    const g = tun.g = new THREE.Group(), NR = lite ? 14 : 24, P = [], I = [], nn = V(), e = V(0, 1, 0), f = V(); const h = (i, j) => Utils.hash(i * 57 + 5, j * 13 + 1); let sai = null; const crist = [];
    for (let i = 0; i <= NC; i++) { const t = tun.tg[i]; e.addScaledVector(t, -e.dot(t)).normalize(); f.crossVectors(t, e); for (let j = 0; j < NR; j++) { const an = j / NR * 6.283185, k = tun.raio(i) * (1 + (i > 3 && i < NC - 3 ? (h(i >> 1, j) - .5) * .3 : 0)); nn.copy(e).multiplyScalar(Math.cos(an)).addScaledVector(f, Math.sin(an)); P.push(tun.pts[i].x + nn.x * k, tun.pts[i].y + nn.y * k, tun.pts[i].z + nn.z * k); if (i > 8 && i < NC - 8 && h(i + 900, j) > (lite ? .985 : .965)) crist.push([V(P.at(-3), P.at(-2), P.at(-1)), nn.clone().negate().addScaledVector(t, h(i, j + 40) - .5).normalize(), 3 + h(i, j + 77) * 8]); if (i < NC) { const p = i * NR + j, q = i * NR + (j + 1) % NR; I.push(p, p + NR, q, q, p + NR, q + NR); } } }
    const G = new THREE.BufferGeometry(); G.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); G.setIndex(I);
    const NZ = 'float hs(vec3 p){p=fract(p*.3183099+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}float vn(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);return mix(mix(mix(hs(i),hs(i+vec3(1,0,0)),f.x),mix(hs(i+vec3(0,1,0)),hs(i+vec3(1,1,0)),f.x),f.y),mix(mix(hs(i+vec3(0,0,1)),hs(i+vec3(1,0,1)),f.x),mix(hs(i+vec3(0,1,1)),hs(i+vec3(1,1,1)),f.x),f.y),f.z);}';
    const VS = 'varying vec3 vP,vE;void main(){vP=position;vec4 m=modelViewMatrix*vec4(position,1.);vE=m.xyz;gl_Position=projectionMatrix*m;}';
    const par = new THREE.Mesh(G, new THREE.ShaderMaterial({ side: THREE.DoubleSide, fog: false, uniforms: tun.uni, vertexShader: VS, fragmentShader: 'precision highp float;uniform float uT;uniform vec3 uBo[2],uNv;varying vec3 vP,vE;' + NZ + `void main(){vec3 n=normalize(cross(dFdx(vE),dFdy(vE))),v=normalize(-vE);if(dot(n,v)<0.)n=-n;float m=vn(vP*.045),f=vn(vP*.35)*.6+vn(vP*1.1)*.4,r=1.-abs(2.*vn(vP*.06+9.)-1.),d=dot(n,v);
vec3 q=vP-uNv;float nave=exp(-dot(q,q)*.00055),boca=max(exp(-distance(vP,uBo[0])*.017),exp(-distance(vP,uBo[1])*.017));
vec3 c=mix(vec3(.1,.27,.42),vec3(.55,.8,.92),f*.6+m*.4)*(.2+.8*d*d);c*=.16+1.15*nave+boca*1.7;c+=vec3(.12,.75,1.)*smoothstep(.93,1.,r)*(.55+.45*sin(uT*.8+m*30.))*.9;c+=vec3(.75,.95,1.)*pow(f,7.)*nave*${cru ? '0.' : '3.'};c+=vec3(.02,.09,.16)*pow(1.-d,2.);gl_FragColor=vec4(c,1.);}` }));
    const gc = new THREE.ConeGeometry(.24, 1, 5, 1).translate(0, .42, 0), mc = new THREE.ShaderMaterial({ fog: false, uniforms: tun.uni, vertexShader: 'varying vec3 vE;varying float vY,vS;void main(){vY=position.y;vS=instanceMatrix[3].x+instanceMatrix[3].z;vec4 m=modelViewMatrix*instanceMatrix*vec4(position,1.);vE=m.xyz;gl_Position=projectionMatrix*m;}', fragmentShader: 'precision highp float;uniform float uT;varying vec3 vE;varying float vY,vS;void main(){vec3 n=normalize(cross(dFdx(vE),dFdy(vE)));float d=max(dot(n,normalize(-vE)),0.);gl_FragColor=vec4(mix(vec3(.1,.55,.95),vec3(.6,.35,1.),fract(vS*.013))*(.35+.5*pow(1.-d,2.)+.35*d+.2*sin(uT+vS))*(.6+.8*vY)*1.2,1.);}' });
    const im = new THREE.InstancedMesh(gc, mc, crist.length), Y = V(0, 1, 0); crist.forEach(([p, n, s], i) => im.setMatrixAt(i, mx.compose(p, qa.setFromUnitVectors(Y, n), a.set(s, s * 1.6, s)))); par.frustumCulled = im.frustumCulled = false; g.add(par, im); g.position.copy(tun.O); if (Cena.ultra) g.traverse(o => o.layers.set(1)); tun.c.mesh.add(g); g.visible = false;
  }
  const local = p => a.copy(p).sub(tun.c.mesh.position).applyQuaternion(qi.copy(tun.c.mesh.quaternion).invert()).sub(tun.O); // relativo à boca A
  function maisPerto(p, i0) { let m = 1e18, k = i0; const de = i0 < 0 ? 0 : Math.max(0, i0 - 14), ate = i0 < 0 ? NC : Math.min(NC, i0 + 14); for (let i = de; i <= ate; i++) { const q = tun.pts[i].distanceToSquared(p); if (q < m) { m = q; k = i; } } return k; }
  // mantém p dentro da galeria; devolve quanto passou da parede (0: estava dentro). Em b fica o rumo do túnel ali (referencial do mundo)
  function conter(p, folga, i0) {
    const l = local(p), i = maisPerto(l, i0), t = tun.tg[i]; d.copy(l).sub(tun.pts[i]); d.addScaledVector(t, -d.dot(t)); const r = d.length(), lim = tun.raio(i) * .86 - folga, ex = r - lim; tun.k = i;
    if (ex > 0) { l.addScaledVector(d, -ex / r); p.copy(l).add(tun.O).applyQuaternion(tun.c.mesh.quaternion).add(tun.c.mesh.position); } b.copy(t).applyQuaternion(tun.c.mesh.quaternion); return Math.max(0, ex);
  }
  // ---------- o que o jogo chama
  // chegando à superfície: pode entrar? (nariz para baixo sobre água funda, ou na boca do túnel)
  function entrada(c, n, nose) {
    if (tun && tun.c === c && !c.morre) { const l = d.copy(n).applyQuaternion(qi.copy(c.mesh.quaternion).invert()).multiplyScalar(c.R).sub(tun.O), f = tun.rb * .94; if (l.length() < f || l.distanceTo(tun.Bl) < f) return 'tunel'; }
    return temMar(c) && !c.morre && nose.dot(n) < -.08 && prof(c, n) > 8 ? 'mar' : '';
  }
  function entrar(c, tipo, pos) { S.em = c; S.tunel = tipo === 'tunel'; if (S.tunel) { tun.i = tun.i0 = maisPerto(local(pos), -1); } }
  function sair() { const foi = S.tunel && Math.abs(tun.i - tun.i0) > NC * .7; S.em = null; S.tunel = false; return foi; } // true: atravessou o túnel de ponta a ponta
  function atualizar(dt, t, cam, pos, solP, corpos) {
    const c = S.em; let alvo = 1;
    if (!tun) { const p = corpos.find(k => k.nome === 'Plutão'); if (p) prepararTunel(p); }
    if (tun) { // boca mais próxima (radar) e malha só perto do planeta
      const m = tun.c.mesh, l = local(pos), dA = l.length(), dB = l.distanceTo(tun.Bl), perto = Math.min(dA, dB) < 12000; if (perto && !tun.g) criarTunel(); if (tun.g) { tun.g.visible = m.visible && perto; tun.uni.uT.value = t; if (perto) tun.uni.uNv.value.copy(l); }
      const U = m.material.uniforms, k = local(cam.position); U.uBa.value.set(-k.x, -k.y, -k.z, perto ? tun.rb : 0); U.uBb.value.set(tun.Bl.x - k.x, tun.Bl.y - k.y, tun.Bl.z - k.z, perto ? tun.rb : 0); // os dois buracos na casca, a partir da câmera
      tun.boca.copy(dA < dB ? tun.A : tun.B).multiplyScalar(tun.c.R + 4).applyQuaternion(m.quaternion).add(m.position); if (c && S.tunel) alvo = .1;
    }
    for (const k of corpos) if (gelado(k)) k.mesh.material.visible = !(c === k && cam.position.distanceTo(k.mesh.position) < k.R - .3); // por dentro, a bola do planeta não é desenhada
    // perto de um líquido o fundo já vai sendo preparado, para o mergulho não engasgar
    if (!c) for (const k of corpos) { const h = pos.distanceTo(k.mesh.position) - k.R; if (h > 1500 || k.morre || !temMar(k)) continue; if (!mar) { criarMar(); mar.g.visible = false; try { Cena.ren.compile(mar.g, cam, scene); } catch (_) {} } else if (h < 170) { a.copy(pos).sub(k.mesh.position).normalize(); if (mar.corpo !== k) mar.pronto = false; if (mar.obra && mar.obra.c !== k) mar.obra = null; if (!mar.obra && (!mar.pronto || a.dot(mar.ancN) < Math.cos(70 / k.R))) comecarObra(k, a); obrar(lite ? 130 : 420); } break; }
    const w = c && !S.tunel && !c.morre && cam.position.distanceTo(c.mesh.position) < c.R - .3; S.sub = w ? 1 : 0;
    if (w) { desenharMar(c, dt, t, cam, pos, solP); alvo = .15 + .75 * Math.exp(-Math.max(0, c.R - pos.distanceTo(c.mesh.position)) * .012); } else if (mar) { mar.g.visible = false; if (!c) for (const k of mar.cardumes) k.vivo = false; mar.antA = null; }
    S.luz += (alvo - S.luz) * Math.min(1, 4 * dt);
  }
  return Object.assign(S, { temMar, gelado, lava, prof, leito, entrada, entrar, sair, conter, atualizar, rumo: b });
})();
