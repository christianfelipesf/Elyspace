'use strict';
/* ============================================================
   MÓDULO: Tormenta — as tempestades de cada bioma da Terra
   areia: deserto · terra: savana e semiárido (poeira vermelha) · nevasca: gelo, tundra, taiga fria e montanhas de neve · soprada: vento que levanta a neve
   do chão com o céu aberto, perto dos polos · granizo: no meio dos temporais temperados · gelo: chuva congelada, na beira do frio.
   Como a chuva (meteo.js), cada uma tem um lugar no mapa e anda com o vento: vê-se a parede chegando de longe, entra-se nela e sai-se do outro lado.
   clima: o que cai, para weather.js · k: 0..1, quanto a tempestade está em cima da câmera · frio: aqui a chuva vira neve
   ============================================================ */
const Tormenta = (() => {
  const S = Utils.suave, vn = Mundos.vn3, R = Config.terraR, F = R / 16000, V = () => new THREE.Vector3(), d = V(), a = V(), b = V(), e1 = V(), e2 = V(), cor = new THREE.Color();
  // vt: empurrão do vento · nev: névoa por u (1/nev = até onde se vê bem) · ar: cor do ar de dia · ceu: quanto do céu ela fecha · alto: altura da parede
  const TIPOS = {
    areia: { txt: 'tempestade de areia', nome: 'areia', p: 0, cor: [.95, .76, .48], v: 4, vt: 62, tam: .1, op: .4, nev: .0017, ar: [.6, .45, .29], ceu: .95, vento: 1, alto: 900 },
    terra: { txt: 'tempestade de terra', nome: 'areia', p: 0, cor: [.72, .42, .26], v: 4, vt: 52, tam: .1, op: .4, nev: .0014, ar: [.44, .275, .19], ceu: .92, vento: .9, alto: 700 },
    nevasca: { txt: 'nevasca', nome: 'nevasca', p: 0, cor: [1, 1, 1], v: 9, vt: 46, tam: .15, op: .5, som: 'neve', nev: .0019, ar: [.74, .79, .86], ceu: .95, vento: .9, alto: 650 },
    soprada: { txt: 'neve soprada pelo vento', nome: 'soprada', p: 1, cor: [.95, .98, 1], v: 2, vt: 58, tam: .2, op: .7, som: 'neve', nev: .001, ar: [.76, .84, .93], ceu: .3, vento: .8, alto: 0 },
    granizo: { txt: 'chuva de granizo', nome: 'granizo', p: 1, cor: [.93, .97, 1], v: 58, vt: 14, tam: .5, op: .95, som: 'pedra', nev: .0004, ar: [.36, .42, .44], ceu: .35, vento: .5, alto: 0 },
    gelo: { txt: 'chuva congelada', nome: 'gelo', p: 0, cor: [.86, .95, 1], v: 48, vt: 30, tam: 1.3, op: .42, som: 'chuva', nev: .0007, ar: [.5, .58, .66], ceu: .5, vento: .6, alto: 0 },
  };
  let o = Math.random() * 500, pronto = false, espera = 0, tipo = null, alvo = 0, perto = 0, forcado = null, avisou = false, alt = 0; const ult = V(), rumo = V(1, 0, 0), r = { k: 0, frio: 0, vento: 0, clima: null, tipo: null, prox: 0 };
  const campo = (x, y, z) => .75 * vn(x * F + 70, y * F + o, z * F + 13) + .25 * vn(x * F * 2.7, y * F * 2.7 + o * 1.6, z * F * 2.7 + 31);
  // que tempestade este lugar pode ter, e com que força
  function escolher(mt) {
    const { x, y, z } = d, c = Planetas.campoTerra(x, y, z), lat = Math.abs(y), mar = c.v < .001, u = c.u, f = campo(x, y, z), chu = mt.chu; const ilha = c.il; let alto = mar || ilha ? 0 : c.h; /* morro de ilha não é serra nevada */
    if (!mar && !ilha) { e1.set(0, 1, 0).cross(d).normalize(); e2.crossVectors(d, e1); for (let i = 0; i < 4; i++) { a.copy(d).addScaledVector(i & 1 ? e1 : e2, (i & 2 ? -700 : 700) / R).normalize(); const q = Planetas.campoTerra(a.x, a.y, a.z); if (!q.il) alto = Math.max(alto, q.h); } } // o pico mais alto em volta: a serra nevada inteira tem o mesmo tempo, não só o cume
    const serra = S(125, 175, alto), g = Math.max(S(.55, .67, f), serra * S(.46, .58, f)); // na montanha de neve a nevasca é mais comum
    r.frio = Math.max(S(.6, .7, lat), serra); const arido = mar ? 0 : S(.45, .56, u) * (1 - S(.5, .62, lat)); let n = null, k = 0; perto = 0;
    if (r.frio > .5) { k = Math.max(g, S(.6, 1, chu)); n = lat > .8 && chu < .15 && mt.nub < .3 ? 'soprada' : 'nevasca'; perto = S(.42, .56, f); }
    else if (arido > .3 && chu < .4) { k = g * arido; n = u > .62 && lat < .45 ? 'areia' : 'terra'; perto = S(.42, .56, f) * arido; }
    else if (chu > .35) { if (lat > .5) { n = 'gelo'; k = S(.35, .6, chu); } else if (lat > .2) { n = 'granizo'; k = S(.6, .85, chu) * S(.48, .56, f); } }
    return [n, k];
  }
  // que tempestade há num ponto qualquer do planeta (para o mapa do tempo): [tipo ou null, força]
  const dG = V(), mtG = { chu: 0, nub: 0 }; function em(x, y, z) { const v = Meteo.em(x, y, z), f = r.frio, p = perto; mtG.chu = Meteo.chu(v); mtG.nub = Meteo.nub(v); dG.copy(d); d.set(x, y, z); const s = escolher(mtG); d.copy(dG); r.frio = f; perto = p; return [s[1] > .05 ? s[0] : null, s[1], mtG.nub, mtG.chu]; }
  // c: câmera relativa ao centro da Terra · mt: o tempo daqui (null fora do ar)
  function passo(dt, c, mt) {
    alt = c.length() - R;
    o += dt * 26 / 16000; if (!mt) { r.k = r.vento = r.prox = 0; r.clima = r.tipo = tipo = null; parede.visible = veu.visible = false; Uv.uCor.value.w = 0; return r; }
    if ((espera -= dt) <= 0) {
      espera = .5; d.copy(c).normalize(); if (ult.distanceTo(d) * R > 2e5) pronto = false; ult.copy(d);
      if (!pronto) { pronto = true; for (let i = 0; i < 40 && campo(d.x, d.y, d.z) > .44; i++) o = Math.random() * 500; } // a partida começa com tempo bom
      let [n, k] = escolher(mt); if (forcado !== null) { n = forcado || null; k = n ? 1 : 0; perto = 0; }
      if (n !== tipo) { if (r.k < .05 || !tipo) tipo = n; else k = 0; } alvo = tipo ? k : 0; // uma acaba antes de a outra começar
      { const h = 900 / R, f0 = campo(d.x, d.y, d.z); e1.set(0, 1, 0).cross(d).normalize(); e2.crossVectors(d, e1); a.copy(d).addScaledVector(e1, h); b.copy(d).addScaledVector(e2, h); a.set(campo(a.x, a.y, a.z) - f0, campo(b.x, b.y, b.z) - f0, 0); if (a.lengthSq() > 1e-12) { a.normalize(); b.copy(e1).multiplyScalar(a.x).addScaledVector(e2, a.y); rumo.lerp(b, .15).normalize(); } }
    }
    r.k += (alvo - r.k) * Math.min(1, dt * (forcado ? 8 : .35)); if (r.k < .004) r.k = 0; r.prox += (perto - r.prox) * Math.min(1, dt * .5);
    const T = tipo && TIPOS[tipo], baixo = 1 - S(700, 1700, alt); r.tipo = r.k > .02 ? tipo : null; r.clima = r.k > .02 && T || null; r.nivel = r.k * baixo; r.vento = T ? r.k * T.vento : 0;
    if (r.k > .35 && baixo > .5) { if (!avisou && T) { avisou = true; Boosts.mostrar(T.txt); } } else if (r.k < .08) avisou = false;
    return r;
  }
  // tinge o céu e fecha o ar. u: uniforms do domo · dia: 0..1
  function ceu(u, dia, fundo) {
    const T = tipo && TIPOS[tipo]; Uv.uCor.value.w = 0; if (!T) { parede.visible = veu.visible = false; return 0; } const l = .035 + .9 * dia, k = r.k * (1 - S(700, 2000, alt)); cor.setRGB(T.ar[0] * l, T.ar[1] * l, T.ar[2] * l, THREE.LinearSRGBColorSpace);
    if (k > .004) { const q = k * T.ceu; u.uTop.value.lerp(cor, q * .9); u.uHor.value.lerp(cor, q); fundo.lerp(cor, q); Planetas.uHaze.value.lerp(cor, q); /* a mesma medida do horizonte: o morro ao longe some no céu, em vez de virar um recorte cinza */ Planetas.uHazeK.value += T.nev * k * k * (Math.abs(d.y) > .7 ? 1.3 : 1); Uv.uCor.value.set(cor.r, cor.g, cor.b, q); Uv.uUp.value.copy(d); Uv.uT.value = (performance.now() * .001) % 4000; Uv.uZ.value = 1 - 2 * Cena.cam.near * Planetas.uHazeK.value * (Cena.cru ? .6 : 1) / 4.6; /* só cobre além de onde a névoa de agora já fechou 99%. Com uma distância fixa, na tempestade fraca ele cortava o chão: uma parede cinza que recuava conforme a nave andava */ }
    veu.visible = k > .004;
    muro(T, dia); return k * T.ceu;
  }
  // ---------- VÉU: na distância em que a névoa já fechou, cobre nuvens e céu com o mesmo ar; tem manchas que correm com o vento
  const Uv = { uCor: { value: new THREE.Vector4() }, uUp: { value: V(0, 1, 0) }, uT: { value: 0 }, uZ: { value: 1 } };
  const veu = new THREE.Mesh(new THREE.SphereGeometry(100, 24, 16), new THREE.ShaderMaterial({ side: THREE.BackSide, transparent: true, depthWrite: false, fog: false, uniforms: Uv,
    vertexShader: 'uniform float uZ;varying vec3 vD;void main(){vD=position;gl_Position=projectionMatrix*vec4(mat3(viewMatrix)*position,1.);gl_Position.z=gl_Position.w*uZ;}',
    fragmentShader: `precision highp float;uniform vec4 uCor;uniform vec3 uUp;uniform float uT;varying vec3 vD;float h(vec3 p){p=fract(p*.3183099+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
float n(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);return mix(mix(mix(h(i),h(i+vec3(1,0,0)),f.x),mix(h(i+vec3(0,1,0)),h(i+vec3(1,1,0)),f.x),f.y),mix(mix(h(i+vec3(0,0,1)),h(i+vec3(1,0,1)),f.x),mix(h(i+vec3(0,1,1)),h(i+vec3(1,1,1)),f.x),f.y),f.z);}
void main(){vec3 v=normalize(vD);float y=dot(v,uUp),b=n(v*3.+uUp*uT*.12)*.6+n(v*8.-uUp*uT*.3)*.4,a=smoothstep(-.02,.25,y);gl_FragColor=vec4(uCor.rgb*(1.+a*((b-.5)*.45+.12)),uCor.a*(1.-.25*smoothstep(.3,1.,y)));}` }));
  veu.frustumCulled = false; veu.visible = false; veu.renderOrder = -38; if (Cena.ultra) veu.layers.set(1); Cena.scene.add(veu);
  // ---------- PAREDE: a frente que se vê chegando, com o topo em couve-flor
  const N = 48, g = new THREE.BufferGeometry(); { const p = [], ix = []; for (let i = 0; i <= N; i++) for (let j = 0; j < 2; j++) p.push(i / N * 2 - 1, j, 0); for (let i = 0; i < N; i++) { const q = i * 2; ix.push(q, q + 2, q + 1, q + 1, q + 2, q + 3); } g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setIndex(ix); }
  const U = { uD: { value: V() }, uL: { value: V() }, uC: { value: V() }, uQ: { value: new THREE.Vector4() }, uT: { value: 0 }, uCor: { value: new THREE.Color() }, uHaze: Planetas.uHaze, uHazeK: Planetas.uHazeK };
  const parede = new THREE.Mesh(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, fog: false, side: THREE.DoubleSide, uniforms: U,
    vertexShader: `uniform vec3 uD,uL,uC;uniform vec4 uQ;varying vec3 vP;varying float vR;void main(){float a=position.x*1.25;vec3 w=(uD*cos(a)+uL*sin(a))*uQ.x+uC*(position.y*uQ.y*1.25-uQ.z-60.);vP=vec3(position.x,position.y*1.25,uQ.x*a);vR=length(w);gl_Position=projectionMatrix*vec4(mat3(viewMatrix)*w,1.);}`,
    fragmentShader: `precision highp float;uniform vec4 uQ;uniform vec3 uCor,uHaze;uniform float uT,uHazeK;varying vec3 vP;varying float vR;
float h(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
float n(vec2 x){vec2 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1.,0.)),f.x),mix(h(i+vec2(0.,1.)),h(i+vec2(1.,1.)),f.x),f.y);}
void main(){vec2 p=vec2(vP.z,vP.y*uQ.y)*.004;float t=uT*.05,b=n(p+vec2(t,-t))*.55+n(p*2.7+vec2(-t,-t*2.))*.28+n(p*7.+vec2(t,-t*3.))*.17,y=vP.y;
float al=smoothstep(.0,.16,.72+.42*(b-.5)+.2*(n(vec2(p.x*.5,3.))-.5)-y)*smoothstep(1.,.6,abs(vP.x))*uQ.w;if(al<.01)discard;
vec3 c=uCor*(.55+.75*b)*(.72+.45*y);gl_FragColor=vec4(mix(c,uHaze,clamp(1.-exp(-vR*uHazeK),0.,1.)),al);}` }));
  parede.frustumCulled = false; parede.visible = false; parede.renderOrder = 2; if (Cena.ultra) parede.layers.set(1); Cena.scene.add(parede);
  function muro(T, dia) {
    const f = T.alto ? S(.02, .4, r.prox) * (1 - S(.25, .7, r.k)) * (1 - S(2500, 5000, alt)) * .94 : 0; parede.visible = f > .01; if (!parede.visible) return;
    U.uC.value.copy(d); U.uD.value.copy(rumo).addScaledVector(d, -rumo.dot(d)).normalize(); U.uL.value.crossVectors(d, U.uD.value); U.uQ.value.set(Utils.lerp(4200, 420, r.prox), T.alto, alt, f); U.uT.value = (performance.now() * .001) % 4000; const l = .03 + .8 * dia; U.uCor.value.setRGB(T.ar[0] * l, T.ar[1] * l, T.ar[2] * l, THREE.LinearSRGBColorSpace);
  }
  return { passo, em, ceu, estado: r, TIPOS, uAr: Uv.uCor, forcar(t) { forcado = t; espera = 0; } }; // null: natural · '': nenhuma · 'areia', 'nevasca'...
})();
