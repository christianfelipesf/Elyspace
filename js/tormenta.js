'use strict';
/* ============================================================
   MÓDULO: Tormenta — as tempestades de cada bioma da Terra
   areia: deserto · terra: savana e semiárido (poeira vermelha) · nevasca: gelo, tundra, taiga fria e montanhas de neve · soprada: vento que levanta a neve
   do chão com o céu aberto, perto dos polos · granizo: no meio dos temporais temperados · gelo: chuva congelada, na beira do frio.
   Como a chuva (meteo.js), cada uma tem um lugar no mapa e anda com o vento: vê-se a massa cinza de longe (massa.js), entra-se nela e sai-se do outro lado.
   clima: o que cai, para weather.js · k: 0..1, quanto a tempestade está em cima da câmera · frio: aqui a chuva vira neve
   ============================================================ */
const Tormenta = (() => {
  const S = Utils.suave, vn = Mundos.vn3, R = Config.terraR, F = R / 16000, V = () => new THREE.Vector3(), d = V(), a = V(), b = V(), e1 = V(), e2 = V(), cor = new THREE.Color();
  // vt: empurrão do vento · nev: névoa por u (1/nev = até onde se vê bem) · ar: cor do ar de dia · ceu: quanto do céu ela fecha · alto: até onde ela sobe
  const TIPOS = {
    areia: { txt: 'tempestade de areia', nome: 'areia', p: 0, cor: [.95, .76, .48], v: 4, vt: 62, tam: .1, op: .4, nev: .0017, ar: [.6, .45, .29], ceu: .95, vento: 1, alto: 1100 },
    terra: { txt: 'tempestade de terra', nome: 'areia', p: 0, cor: [.72, .42, .26], v: 4, vt: 52, tam: .1, op: .4, nev: .0014, ar: [.44, .275, .19], ceu: .92, vento: .9, alto: 950 },
    nevasca: { txt: 'nevasca', nome: 'nevasca', p: 0, cor: [1, 1, 1], v: 9, vt: 46, tam: .15, op: .5, som: 'neve', nev: .0019, ar: [.74, .79, .86], ceu: .95, vento: .9, alto: 1250 },
    soprada: { txt: 'neve soprada pelo vento', nome: 'soprada', p: 1, cor: [.95, .98, 1], v: 2, vt: 58, tam: .2, op: .7, som: 'neve', nev: .001, ar: [.76, .84, .93], ceu: .3, vento: .8, alto: 260 },
    granizo: { txt: 'chuva de granizo', nome: 'granizo', p: 1, cor: [.93, .97, 1], v: 58, vt: 14, tam: .5, op: .95, som: 'pedra', nev: .0004, ar: [.36, .42, .44], ceu: .35, vento: .5, alto: 2600 },
    gelo: { txt: 'chuva congelada', nome: 'gelo', p: 0, cor: [.86, .95, 1], v: 48, vt: 30, tam: 1.3, op: .42, som: 'chuva', nev: .0007, ar: [.5, .58, .66], ceu: .5, vento: .6, alto: 1200 },
  };
  let o = Math.random() * 500, pronto = false, espera = 0, tipo = null, alvo = 0, perto = 0, forcado = null, avisou = false, alt = 0, chuF = 0, dtU = 0; const ult = V(), r = { k: 0, frio: 0, vento: 0, clima: null, tipo: null, prox: 0 };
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
    r.chao = c.h > 0 ? c.h : 0; return [n, k];
  }
  // que tempestade há num ponto qualquer do planeta (para o mapa do tempo): [tipo ou null, força]
  const dG = V(), mtG = { chu: 0, nub: 0 }; function em(x, y, z) { const v = Meteo.em(x, y, z), f = r.frio, p = perto, hc = r.chao; mtG.chu = Meteo.chu(v); mtG.nub = Meteo.nub(v); dG.copy(d); d.set(x, y, z); const s = escolher(mtG); d.copy(dG); r.frio = f; perto = p; r.chaoG = r.chao; r.chao = hc; return [s[1] > .05 ? s[0] : null, s[1], mtG.nub, mtG.chu]; }
  // c: câmera relativa ao centro da Terra · mt: o tempo daqui (null fora do ar)
  function passo(dt, c, mt) {
    alt = c.length() - R; dtU = dt; lC.copy(c);
    o += dt * 26 / 16000; if (!mt) { r.k = r.vento = r.prox = 0; r.clima = r.tipo = tipo = null; veu.visible = false; Uv.uCor.value.w = 0; Massa.parar(); return r; }
    if ((espera -= dt) <= 0) {
      espera = .5; d.copy(c).normalize(); if (ult.distanceTo(d) * R > 2e5) pronto = false; ult.copy(d);
      if (!pronto) { pronto = true; for (let i = 0; i < 40 && campo(d.x, d.y, d.z) > .44; i++) o = Math.random() * 500; Massa.zerar(); } // a partida começa com tempo bom
      let [n, k] = escolher(mt); if (forcado !== null) { n = forcado || null; k = n ? 1 : 0; perto = 0; }
      if (n !== tipo) { if (r.k < .05 || !tipo) tipo = n; else k = 0; } alvo = tipo ? k : 0; // uma acaba antes de a outra começar
    }
    r.k += (alvo - r.k) * Math.min(1, dt * (forcado ? 8 : .35)); if (r.k < .004) r.k = 0; r.prox += (perto - r.prox) * Math.min(1, dt * .5);
    const T = tipo && TIPOS[tipo], hN = Nuvens.esc() > 1 ? 2.4 : 1, baixo = 1 - S(700 * hN, 1700 * hN, alt - (r.chao || 0)); /* do chão: no alto da serra a nevasca sumia */ r.tipo = r.k > .02 ? tipo : null; r.clima = r.k > .02 && T || null; r.nivel = r.k * baixo; r.vento = T ? r.k * T.vento : 0;
    if (r.k > .35 && baixo > .5) { if (!avisou && T) { avisou = true; Boosts.mostrar(T.txt); } } else if (r.k < .08) avisou = false;
    return r;
  }
  // tinge o céu e fecha o ar. u: uniforms do domo · dia: 0..1
  function ceu(u, dia, fundo) {
    Massa.atualizar(dtU, lC, dia, medir, forcado !== null ? fixar() : null); veu.visible = Massa.ativo; Uv.uVol.value = Nuvens.ativa ? 1 : 0; veu.renderOrder = Nuvens.ativa ? -41 : -38; /* atrás das nuvens de volume */ { const f = Raios.brilho, g = Raios.golpe; if (f > .02) { vR.copy(g.p).sub(Cena.cam.position).normalize(); const L = f * Raios.longe; Uv.uRc.value.set(vR.x, vR.y, vR.z, L); Massa.u.uMsR.value.set(vR.x, vR.y, vR.z, L); } else Uv.uRc.value.w = Massa.u.uMsR.value.w = 0; } Uv.uUp.value.copy(d); Uv.uT.value = (performance.now() * .001) % 4000;
    const T = tipo && TIPOS[tipo]; Uv.uCor.value.w = 0; if (!T) return 0; const l = .035 + .9 * dia, hN = Nuvens.esc() > 1 ? 3 : 1, k = r.k * (1 - S(550 * hN, 900 * hN, alt - (r.chao || 0))); cor.setRGB(T.ar[0] * l, T.ar[1] * l, T.ar[2] * l, THREE.LinearSRGBColorSpace);
    // bem lá dentro, onde já não se vê nada de fora, a luz do céu (reflexos, sombra) também é a da tempestade
    const q = T.ceu * S(.5, 1, k); if (q > .004) { u.uTop.value.lerp(cor, q * .9); u.uHor.value.lerp(cor, q); fundo.lerp(cor, q); Planetas.uHaze.value.lerp(cor, q); Uv.uCor.value.set(cor.r, cor.g, cor.b, q); }
    return k * T.ceu;
  }
  // o mau tempo de um lugar, para o mapa de massa.js: tempestade do bioma + cortina de chuva
  const vR = V(), lC = V(), CHU = [.3, .35, .4], somar = (s, tp, k, chu, chao) => { const T = tp && TIPOS[tp], a = T ? T.nev * k * k * (Math.abs(d.y) > .7 ? 1.3 : 1) : 0, b = tp === 'nevasca' || tp === 'soprada' ? 0 : .0007 * chu ** 1.4, w = a + b; const e = 1 - .42 * S(.45, 1, chu); /* nuvem de temporal é grossa: embaixo dela o dia escurece */ s.chu = tp === 'nevasca' || tp === 'soprada' ? 0 : chu; s.den = w; if (w <= 0) { s.topo = s.raso = s.r = s.g = s.b = 0; return; } const c = T ? T.ar : CHU; s.r = (c[0] * a + CHU[0] * b * e) / w; s.g = (c[1] * a + CHU[1] * b * e) / w; s.b = (c[2] * a + CHU[2] * b * e) / w; s.topo = ((T ? T.alto * a : 0) + (1200 + 1700 * chu) * b) / w + chao; if (Nuvens.ativa) s.topo = Math.max(s.topo, 300 * Nuvens.esc() + 100); s.raso = Math.min(s.topo, Nuvens.ativa ? Math.max(300 * Nuvens.esc() + 50, chao + 200) : Math.max(750, chao + 300)); /* com nuvens de volume: a chuva vai da base delas para baixo. Acima disso, era uma mancha cinza no céu */ /* até onde ela vai para quem a vê de cima das nuvens; no alto da serra, um pouco acima do chão */ };
  const medir = (p, s) => { const e = em(p.x, p.y, p.z); somar(s, e[0], e[1], e[3], r.chaoG); const t = s.den > 0 && e[0] !== 'soprada' ? Meteo.torre(p.x, p.y, p.z) : 0; if (t > 0) { s.topo += 2600 * t; const m = e[0] === 'nevasca' ? .75 * Math.min(1, t * 1.5) : 0; s.r += (CHU[0] * 1.15 - s.r) * m; s.g += (CHU[1] * 1.15 - s.g) * m; s.b += (CHU[2] * 1.15 - s.b) * m; } } /* por baixo de uma nuvem alta até a nevasca é cinza */, sF = {}, fixar = () => { somar(sF, tipo, r.k, chuF, r.chao || 0); return sF; };
  // ---------- VÉU: a massa contra o céu e as nuvens (o chão, na frente, já traz a sua parte). Topo macio e irregular, manchas que correm com o vento
  const Uv = { uCor: { value: new THREE.Vector4() }, uUp: { value: V(0, 1, 0) }, uT: { value: 0 }, uVol: { value: 0 }, uRc: { value: new THREE.Vector4(0, 1, 0, 0) }, ...Massa.u };
  const veu = new THREE.Mesh(new THREE.SphereGeometry(100, 24, 16), new THREE.ShaderMaterial({ side: THREE.BackSide, transparent: true, depthWrite: false, fog: false, uniforms: Uv,
    vertexShader: 'varying vec3 vD;void main(){vD=position;gl_Position=projectionMatrix*vec4(mat3(viewMatrix)*position,1.);gl_Position.z=gl_Position.w*.9999999;}',
    fragmentShader: `precision highp float;${Massa.GLSL}uniform vec4 uRc;uniform vec3 uUp;uniform float uT,uVol;varying vec3 vD;float h(vec3 p){p=fract(p*.3183099+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
float n(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);return mix(mix(mix(h(i),h(i+vec3(1,0,0)),f.x),mix(h(i+vec3(0,1,0)),h(i+vec3(1,1,0)),f.x),f.y),mix(mix(h(i+vec3(0,0,1)),h(i+vec3(1,0,1)),f.x),mix(h(i+vec3(0,1,1)),h(i+vec3(1,1,1)),f.x),f.y),f.z);}
void main(){vec3 v=normalize(vD);float y=dot(v,uUp),b=n(v*3.+uUp*uT*.12)*.6+n(v*8.-uUp*uT*.3)*.4;vec3 h=v-uUp*y;float s=max(length(h),1e-3),t=y/s,a=msA(h),e=n(h/s*7.+uUp*(t*5.-uT*.02))*.65+n(h/s*19.+uUp*(t*13.-uT*.05))*.35;
float bl=2.*n(h/s*9.+uUp*(t*8.-uT*.015))-1.,b2=2.*n(h/s*23.+uUp*(t*20.-uT*.03))-1.,b3=n(h/s*52.+uUp*(t*46.-uT*.05));bl=sqrt(bl*bl+.03);b2=sqrt(b2*b2+.03);float bo=(1.-uVol)*(bl*.55+b2*.35+b3*.2-.5)*1.25*smoothstep(-.02,.22,t); /* bolhas de couve-flor: a borda da nuvem incha e recorta, em vez de ser um borrão */a+=bo*.022;float tp=msTp(a)+(900.*(e-.5)+1100.*bo)*(1.-max(.96*uVol,.85*smoothstep(550.,900.,uMsA.w)));vec4 m=msT(a,14000.,t,tp),m2=msT(a,14000.,t,tp-380.*(1.-.85*uVol)),m3=msT(a,14000.,t,tp+480.*(1.-.85*uVol));float u=(m.a+m2.a+m3.a)/3.*(1.+1.4*smoothstep(0.,.3,y));vec3 c=(m.a>=m3.a?m:m3).rgb;u*=1.-smoothstep(-.02,.03,y)*smoothstep(550.,900.,uMsA.w)*(1.-smoothstep(-100.,100.,msTp(a))); /* de cima da massa, nada dela fica acima do horizonte */u*=mix(1.,1.-smoothstep(.25,.8,y),uVol); /* com nuvens de volume o alto do céu é delas: as bolhas do véu, espelhadas em volta do zênite, viravam nuvens falsas */ if(u<.004)discard;
u*=mix(1.,smoothstep(.15,1.1,u+bo*.9),(1.-uVol)*smoothstep(.1,.4,t)*(1.-smoothstep(1.,2.5,u)*.6));if(u<.004)discard;u*=mix(1.,.78+.44*n(h/s*26.+uUp*(y*9.+uT*.03)),smoothstep(.12,.0,y)); /* cortinas: mais grossas aqui, mais ralas ali */float g=smoothstep(-.02,.25,y),rd=max(dot(v,uRc.xyz),0.),ra=uRc.w*(.16+pow(rd,6.)*(.25+.9*b*b)+pow(rd,60.)*(.4+1.2*b*b)); /* o raio acende a massa por dentro */gl_FragColor=vec4(c*(1.+g*((b-.5)*.45+.12+bo*.26*exp(-4.*msL(a,900.).a)))+vec3(.55,.65,1.)*ra*.8,1.-exp(-u));}` }));
  veu.frustumCulled = false; veu.visible = false; veu.renderOrder = -38; if (Cena.ultra) veu.layers.set(1); Cena.scene.add(veu);
  return { passo, em, ceu, estado: r, TIPOS, uAr: Uv.uCor, forcar(t, chu = 0) { if (forcado !== null && t === null) Massa.zerar(); forcado = t; chuF = chu || 0; espera = 0; } }; // null: natural · '': nenhuma · 'areia', 'nevasca'...
})();
