'use strict';
/* ============================================================
   MÓDULO: Fenda — portal em forma de esfera (buraco de minhoca de casca fina) com o outro lado AO VIVO
   Duas bocas, em qualquer lugar: no mesmo mundo ou em mundos diferentes. Entra-se numa e sai-se na outra sem corte de imagem.
   · ÓTICA: o espaço é plano dos dois lados e as duas esferas são a mesma casca. O raio de visão que toca a esfera em n continua do outro lado, no ponto
     Q·n, com a direção R_n·w (R_n = Q·reflexão em n; Q acompanha o olho, ver anguloDe). De longe a esfera mostra o outro lado inteiro, dobrado na borda; encostada no olho, a imagem é igual à
     do lugar de verdade: por isso dá para atravessar sem truque. É a mesma conta que gira a nave na passagem (cruzar).
   · AO VIVO: cada boca tem um cubo de 6 fotos do seu lugar, refeito uma face por vez. O chão do outro lado é um segundo foco do terreno (Planetas.foco).
   · VOLTA: um pouco do que está em volta da esfera entorta (lente), e some quando se chega perto.
   Uma boca sozinha reflete o próprio lugar, como uma bola de espelho, até a segunda ser posta.
   ============================================================ */
const Fenda = (() => {
  const { scene, ren, coarse, ultra, cru } = Cena, V = () => new THREE.Vector3(), RAIO = 45;
  const LADO = ultra ? 640 : coarse || cru ? 256 : 448, CADA = ultra ? 1 : coarse || cru ? 4 : 2; // tamanho de cada face · uma face a cada tantos quadros
  const VS = `uniform vec4 uBox;uniform vec3 uX,uY,uZ;uniform float uDep;varying vec3 vW;void main(){vec2 n=uBox.xy+position.xy*uBox.zw;vW=uX*n.x+uY*n.y+uZ;gl_Position=vec4(n,uDep,1.);}`;
  const FS = `precision highp float;uniform vec3 uP,uU,uU2,uC,uX,uY,uZ;uniform float uR,uH,uH2,uL,uT,uA;uniform mat3 uQ;uniform samplerCube tL,tC;uniform sampler2D tS;uniform float uS;uniform vec4 uN;varying vec3 vW;
vec3 ver(samplerCube t,vec3 p,vec3 w,vec3 u,float h){float s=dot(w,u);if(h>0.&&s<-1e-4)w=p+w*min((h+dot(p,u))/-s,4e4);return textureCube(t,w).rgb;} // o cubo foi feito no centro da boca: acerta o chão para o ponto de onde o raio sai
void main(){vec3 w=normalize(vW);float t0=dot(uP,w);vec3 k=uP-w*t0;float b=length(k),r=b/uR,px=fwidth(r);if(t0<0.&&dot(uP,uP)>uR*uR*1.02||r>1.75)discard;
#ifdef ANEL
if(r<1.-px)discard;
#else
if(r>1.+px)discard;
#endif
vec3 c=vec3(0.);float a=0.;
#ifdef ANEL
{float x=(1.75-r)/.75,q=uL*x*x*x*.5*asin(min(uR/length(uP),1.));vec3 d=normalize(w*cos(q)+k/b*sin(q));if(uS>.5){vec3 g=d/max(dot(d,uZ),.05);vec2 nd=vec2(dot(g,uX)/dot(uX,uX),dot(g,uY)/dot(uY,uY)),e=abs(nd-uN.xy)/uN.zw;c=texture2D(tS,clamp(nd*.5+.5,.002,.998)).rgb;float nv=smoothstep(1.15,.95,max(e.x,e.y));if(nv>0.)c=mix(c,ver(tC,w*t0-uP,d,uU,uH),nv); /* a nave não se repete na lente */ a=1.;}else{c=ver(tC,w*t0-uP,d,uU,uH);a=smoothstep(.0,.45,x)*uL;}}
#else
{float s=min(b,uR*.99995);vec3 n=normalize(w*(t0-sqrt(uR*uR-s*s))-uP),d=uQ*(w-2.*dot(w,n)*n);vec3 g=ver(tL,uQ*n*uR,d,uU2,uH2);c=g;a=smoothstep(1.+px,1.-px,r);}
#endif
float an=exp(-abs(r-1.)*34.)*uL;c+=uC*an*(.22+.1*sin(uT*3.+dot(w,vec3(41.,57.,33.))));a=max(a,an*.35);

#ifdef PRONTA
if(a<.5)discard;gl_FragColor=vec4(c,2.);
#else
gl_FragColor=vec4(c,a*uA);
#endif
}`;
  const alvo = () => { const meia = ultra && Brilho.ligado; return new THREE.WebGLCubeRenderTarget(LADO, { format: THREE.RGBAFormat, type: meia ? THREE.HalfFloatType : THREE.UnsignedByteType, generateMipmaps: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter }); };
  // ULTRA: em volta da esfera entorta-se a própria tela, copiada na hora (com nuvens, sombras e tudo). Nos outros níveis, o cubo daqui
  let copia = null;
  function tela(r) {
    const rt = r.getRenderTarget(), gl = r.getContext(); if (!ultra || !rt || !gl.blitFramebuffer) return null; const p = r.properties.get(rt), de = p.__webglMultisampledFramebuffer || p.__webglFramebuffer; if (!de || Array.isArray(de)) return null;
    if (!copia || copia.width !== rt.width || copia.height !== rt.height) { if (copia) copia.dispose(); copia = new THREE.WebGLRenderTarget(rt.width, rt.height, { type: rt.texture.type, format: rt.texture.format, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, depthBuffer: false }); r.setRenderTarget(copia); r.setRenderTarget(rt); }
    const para = r.properties.get(copia).__webglFramebuffer; gl.bindFramebuffer(gl.READ_FRAMEBUFFER, de); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, para); gl.blitFramebuffer(0, 0, rt.width, rt.height, 0, 0, rt.width, rt.height, gl.COLOR_BUFFER_BIT, gl.NEAREST); gl.bindFramebuffer(gl.FRAMEBUFFER, de); return copia.texture;
  }
  const m4 = new THREE.Matrix4(), v = V(), e1 = V(), e2 = V(), e3 = V();
  const criar = i => {
    const b = { i, on: false, corpo: null, rel: V(), p: V(), d: V(), up: V(), h: 0, R: RAIO, k: 0, fim: false, arma: false, face: 0, cheio: false, rt: null, info: null };
    const u = b.u = { uBox: { value: new THREE.Vector4() }, uX: { value: V() }, uY: { value: V() }, uZ: { value: V() }, uDep: { value: 0 }, uP: { value: V() }, uR: { value: 1 }, uU: { value: V() }, uU2: { value: V() }, uH: { value: 0 }, uH2: { value: 0 }, uL: { value: 1 }, uT: { value: 0 }, uA: { value: 1 }, uC: { value: new THREE.Color(i ? 0xff8a2c : 0x3aa0ff) }, uQ: { value: new THREE.Matrix3() }, uS: { value: 0 }, uN: { value: new THREE.Vector4(0, 0, 0, 2) }, tS: { value: null }, tL: { value: null }, tC: { value: null } };
    // duas partes: o anel que entorta o que está em volta (não marca profundidade) e, por cima, a esfera
    const nova = anel => new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ vertexShader: VS, fragmentShader: FS, uniforms: u, transparent: true, depthWrite: !anel, defines: anel ? { ANEL: 1 } : ultra && Brilho.ligado ? { PRONTA: 1 } : {}, fog: false, blending: !anel && ultra && Brilho.ligado ? THREE.NoBlending : THREE.CustomBlending, /* PRONTA: alfa 2 avisa traco.js para não iluminar de novo */ blendSrc: THREE.SrcAlphaFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: anel && ultra ? THREE.ZeroFactor : THREE.OneFactor, blendDstAlpha: anel && ultra ? THREE.OneFactor : THREE.OneMinusSrcAlphaFactor /* no Ultra o alfa da tela marca a água: a lente não mexe nele */ })), anel = nova(true), m = nova(false), gr = b.malha = new THREE.Group(); gr.visible = false; gr.add(anel, m); scene.add(gr);
    for (const [o, k] of [[anel, 3], [m, 3.1]]) { o.frustumCulled = false; o.renderOrder = k; if (ultra) o.layers.set(1); }
    m.onBeforeRender = () => { m.material.uniformsNeedUpdate = true; };
    anel.onBeforeRender = (r, sc, c) => { // retângulo da tela onde a esfera cabe e os raios de cada ponto
      const e = c.projectionMatrix.elements, tx = 1 / e[0], ty = 1 / e[5], w = c.matrixWorld.elements; e1.set(w[0], w[1], w[2]); e2.set(w[4], w[5], w[6]); e3.set(-w[8], -w[9], -w[10]);
      v.setFromMatrixPosition(c.matrixWorld); const P = u.uP.value.copy(b.p).sub(v); let d = P.length(); const R = u.uR.value = Math.max(.01, b.R * abre(b.k)); if (d < R * 1.0005) { P.multiplyScalar(R * 1.0005 / Math.max(d, 1e-3)); d = R * 1.0005; } // o olho já passou da casca neste quadro: a passagem vem no próximo
      anguloDe(b); u.uX.value.copy(e1).multiplyScalar(tx); u.uY.value.copy(e2).multiplyScalar(ty); u.uZ.value.copy(e3); const z = P.dot(e3); let zf = z;
      if (d < R * 4) { u.uBox.value.set(0, 0, 1, 1); zf = d; } else if (z < R) u.uBox.value.set(9, 9, 0, 0); else { const s = R * 2.1 / z; u.uBox.value.set(P.dot(e1) / z / tx, P.dot(e2) / z / ty, s / tx, s / ty); }
      u.uDep.value = Math.min(.999999, (e[10] * -zf + e[14]) / zf); u.uL.value = Utils.suave(1.15, 2.4, d / R); { const s = u.uL.value > .01 && z > 0 ? tela(r) : null; u.uS.value = s ? 1 : 0; u.tS.value = s; { const n = v.copy(Terreno.eu.position).sub(c.getWorldPosition(e1)), l = n.dot(e3), X = u.uX.value, Y = u.uY.value; if (Terreno.eu.visible && l > 4) u.uN.value.set(n.dot(X) / X.lengthSq() / l, n.dot(Y) / Y.lengthSq() / l, 6.5 / l / tx, 3 / l / ty); else u.uN.value.set(9, 9, .01, .01); } } anel.material.uniformsNeedUpdate = true;
    };
    return b;
  };
  const bocas = [criar(0), criar(1)], abre = k => k >= 1 ? 1 : 1 - Math.pow(1 - k, 3) * Math.cos(k * 7); // nasce, passa um pouco do tamanho e assenta
  const Qa = new THREE.Matrix4(), Qb = new THREE.Matrix4(), Sn = new THREE.Matrix4(), eu = new THREE.Matrix4();
  const reflexo = (n, m) => m.set(1 - 2 * n.x * n.x, -2 * n.x * n.y, -2 * n.x * n.z, 0, -2 * n.x * n.y, 1 - 2 * n.y * n.y, -2 * n.y * n.z, 0, -2 * n.x * n.z, -2 * n.y * n.z, 1 - 2 * n.z * n.z, 0, 0, 0, 0, 1);
  const base = (b, m) => { e3.copy(b.d).negate(); e1.crossVectors(b.up, e3).normalize(); e2.crossVectors(e3, e1); return m.makeBasis(e1, e2, e3); };
  // JANELA: Q = giro · reflexão no eixo olho→centro. Com o eixo preso à boca, dar a volta na esfera girava a vista de dentro ao contrário; preso ao olho,
  // o centro mostra sempre a direção em que se olha (mudou de lado, vê o outro lado por outro ângulo) e a passagem é reta
  const nO = V(), mO = new THREE.Matrix4(), anguloDe = b => { if (ligadas) b.u.uQ.value.setFromMatrix4(mO.copy(b.i ? Qb : Qa).multiply(reflexo(nO.copy(b.u.uP.value).normalize(), Sn))); };
  let G = null, ligadas = false, pend = null, quadroN = 0, tipo = '', cubo = null; const olho = new THREE.Object3D(); olho.matrixAutoUpdate = false;
  function ligar() { // Qa gira uma direção da boca 0 para a da boca 1 (Qb: a volta). O reflexo de Q entra em anguloDe, a cada quadro
    const [a, b] = bocas; ligadas = a.on && b.on && !a.fim && !b.fim;
    if (ligadas) { base(a, m4); base(b, Qa).multiply(m4.transpose()); Qb.copy(Qa).transpose(); }
    for (const x of bocas) { const o = ligadas ? bocas[1 - x.i] : x; if (!ligadas) x.u.uQ.value.identity(); x.u.tC.value = x.rt && x.rt.texture; x.u.tL.value = o.rt && o.rt.texture; x.u.uU.value.copy(x.up); x.u.uH.value = x.h; x.u.uU2.value.copy(o.up); x.u.uH2.value = o.h; }
  }
  // l: { p, d (para onde se entra), up, corpo (o mundo que a leva consigo, ou null), h (altura sobre o chão; 0 = sem chão por perto) }
  function por(i, l, t) {
    const b = bocas[i]; tipo = t; b.corpo = l.corpo || null; b.p.copy(l.p); b.rel.copy(l.p); if (b.corpo) b.rel.sub(b.corpo.mesh.position); b.d.copy(l.d).normalize(); b.up.copy(l.up).addScaledVector(b.d, -l.up.dot(b.d)).normalize(); b.h = l.h > 0 && l.h < 3000 ? l.h : 0; b.R = l.R || RAIO;
    if (!b.rt) b.rt = alvo(); b.on = true; b.fim = false; b.k = 0; b.cheio = false; b.face = 0; b.arma = true; ligar();
  }
  function fechar(ja) { for (const b of bocas) if (b.on) { b.fim = true; if (ja) { b.on = false; b.malha.visible = false; } } if (ja) { ligadas = false; pend = null; Planetas.foco(null); } }
  // estrelas, Sol, estação e mundos de outros sistemas se escondem ou encolhem conforme a distância da câmera: aqui a câmera é a boca
  const astros = (p, ceu) => { const dia = ceu ? ceu.dia : 0; Profundo.deOlho(p, 1 - dia); Cosmos.deOlho(p, dia, ceu ? 1 - ceu.espacial : 0); Absocorp.atualizar(0, p || Cena.cam.position); };
  // ---------- a foto ao vivo: uma face do cubo da boca b
  function face(b, cam, longe) {
    if (!cubo) { cubo = new THREE.CubeCamera(1.5, Config.camLonge, b.rt); cubo.coordinateSystem = ren.coordinateSystem; cubo.updateCoordinateSystem(); }
    const c = cubo.children[b.face]; cubo.position.copy(b.p); c.layers.mask = cam.layers.mask; cubo.updateMatrixWorld(true);
    const vis = [], us = [], pos = [], guarda = (u, x) => { us.push([u, u.value]); u.value = x; }, some = o => { vis.push([o, o.visible]); o.visible = false; };
    for (const o of [bocas[0].malha, bocas[1].malha, Heroi.g, Terreno.eu, Portal.A.g, Portal.B.g, Nuvens.folha]) if (o) some(o); // Nuvens.folha: as nuvens de volume são feitas para a tela do jogo
    let est = null;
    const au = scene.matrixWorldAutoUpdate, rt0 = ren.getRenderTarget();
    const desenha = ceu => {
      if (longe) astros(b.p, ceu);
      for (const o of scene.children) if (o !== cam && o.position.distanceToSquared(cam.position) < 1e-2) { pos.push([o, o.position.clone()]); o.position.copy(b.p); }
      guarda(SombraU.u.uSmC, 0); // o mapa de sombra é da câmera do jogo
      if (longe) { guarda(Planetas.uSbK, 0); if (b.corpo) { const M = G.malha(b.corpo), C = M.position, pai = M.parent; for (const o of [M, pai]) if (o && o !== scene) { vis.push([o, o.visible]); o.visible = o.matrixWorldAutoUpdate = true; } /* abaixo do horizonte daqui o jogo esconde o mundo */ for (const o of pai && pai !== scene ? [...scene.children, ...pai.children] : scene.children) if (o.position.distanceToSquared(C) < 4) if (o.isSprite) { if (!b.corpo.sol) some(o); } /* o farol que marca o mundo de longe */ else o.traverse(x => { const u = x.material && x.material.uniforms; if (u && u.uVis) guarda(u.uVis, 1); }); } }
      if (longe) guarda({ get value() { return Massa.u.uMsB.value.w; }, set value(x) { Massa.u.uMsB.value.w = x; } }, 0); // a chuva é do lugar da nave: a cortina dela aparecia no outro mundo
      if (longe) { guarda(Cintila.u, ceu ? Utils.clamp((1 - ceu.espacial) * 1.6, 0, 1) : 0); est = Cosmos.estrelas(ceu ? Utils.clamp(1 - ceu.dia, 0, 1) : 1); { const i = G.info(b.corpo, b.p); if (i) Sensacoes.brumaDe(i.mundo, i.alt, (i.sol || Planetas.uSol.value).dot(i.up)); } Planetas.trocar(true); }
      if (longe) for (const o of scene.children) if (o.visible) o.matrixWorldAutoUpdate = true; // o jogo não recalcula o lugar do que está escondido daqui; o quadro refaz essa marca
      scene.updateMatrixWorld(); scene.matrixWorldAutoUpdate = false; ren.setRenderTarget(b.rt, b.face); ren.render(scene, c);
    };
    try { if (longe) Espaco.janela(G.info(b.corpo, b.p), b.p, desenha); else desenha(); }
    finally { ren.setRenderTarget(rt0); scene.matrixWorldAutoUpdate = au; if (longe) Planetas.trocar(false); if (est !== null) Cosmos.estrelas(est); for (const [u, x] of us.reverse()) u.value = x; for (const [o, p] of pos) o.position.copy(p); for (const [o, x] of vis.reverse()) o.visible = x; if (longe) astros(null); }
    b.face = (b.face + 1) % 6; if (!b.face) b.cheio = true;
  }
  // antes de Planetas.cuidar: põe as bocas no lugar e pede o chão do outro lado
  function lugar(dt, cam) {
    chegou = Math.min(1, chegou + dt / 1.4); let vivo = false; for (const b of bocas) { if (!b.on) continue; if (b.corpo) b.p.copy(b.corpo.mesh.position).add(b.rel); b.k = b.fim ? Math.max(0, b.k - dt * 2.5) : Math.min(1, b.cheio && (!ligadas || bocas[1 - b.i].cheio) ? b.k + dt * 1.1 : 0); if (b.fim && b.k <= 0) { b.on = false; b.malha.visible = false; ligar(); continue; } vivo = true; }
    if (!vivo) { Planetas.foco(null); return null; }
    const [a, b] = bocas, n = !b.on || a.on && a.p.distanceToSquared(cam.position) <= b.p.distanceToSquared(cam.position) ? a : b, o = bocas[1 - n.i], d = n.p.distanceTo(cam.position);
    if (ligadas && d < 9000) { olho.position.copy(o.p); olho.updateMatrix(); olho.matrixWorld.copy(olho.matrix); Planetas.foco(o.corpo ? G.malha(o.corpo) : null, olho, d < 900 ? 1 : 1.7); } else Planetas.foco(null);
    return n;
  }
  // depois de Planetas.cuidar e antes de desenhar o quadro
  function quadro(n, cam, t) {
    if (!n) return; const o = bocas[1 - n.i], d = n.p.distanceTo(cam.position), nova = !n.cheio || ligadas && !o.cheio; quadroN++;
    const cada = nova ? 1 : d > 9000 ? 0 : d > 2500 ? CADA * 5 : CADA;
    if (cada && quadroN % cada === 0) { const perto = !ligadas || !n.cheio && (o.cheio || quadroN & 1) || o.cheio && n.cheio && (quadroN / cada) % 4 === 0, b = perto ? n : o; face(b, cam, b.p.distanceTo(cam.position) > 12000 || b.corpo !== n.corpo); }
    for (const b of bocas) { b.malha.visible = b.on && b.k > 0 && b.cheio; b.u.uT.value = t % 1000; }
    if (ligadas) for (const b of bocas) { const x = b.p.distanceTo(cam.position); if (x > b.R * 1.15) b.arma = true; else if (b.arma && b.k >= 1 && x < b.R) { pend = b; b.arma = false; } }
  }
  // no começo do quadro seguinte, com nave e mundos ainda onde foram desenhados. Devolve { de, para, giro, leva(p) }
  const giro = new THREE.Quaternion(), nE = V(), cA = V(), cB = V(), qn = V();
  function cruzar(cam) {
    if (!pend) return null; const a = pend, b = bocas[1 - a.i], Q = a.i ? Qb : Qa; pend = null; if (!ligadas) return null; chegou = 0; nE.copy(cam.position).sub(a.p).normalize(); giro.setFromRotationMatrix(Q).normalize();
    cA.copy(a.p); cB.copy(b.p); qn.copy(nE).applyMatrix4(Q).multiplyScalar(-2 * a.R); b.arma = false;
    return { de: a, para: b, giro, leva: p => p.sub(cA).applyQuaternion(giro).add(qn).add(cB) };
  }
  // a boca logo à frente do nariz, para a nave ser puxada de leve (game.js); perto dela os anéis deixam de puxar
  const alvoA = V(); function mira(pos, nose) { if (!ligadas) return null; for (const b of bocas) { if (!b.arma || b.k < 1) continue; const d = alvoA.copy(b.p).sub(pos).length(); if (d > b.R * .6 && d < 3200 && alvoA.dot(nose) / d > .93) return alvoA.multiplyScalar(1 / d); } return null; }
  // quanto do que está longe, na direção s, passa por fora das esferas (1: tudo · 0: escondido atrás de uma)
  let chegou = 1; // 0 a 1 em 1,4 s depois de atravessar: o que a esfera não mostrava (nuvens, sombras, raios de luz) entra aos poucos
  const esfera = (u, cam) => { let m = null, dm = 9e3; if (ligadas) for (const b of bocas) { const d = b.p.distanceTo(cam.position); if (b.malha.visible && d < dm) { m = b; dm = d; } } if (m) { v.copy(m.p).applyMatrix4(cam.matrixWorldInverse); u.set(v.x, v.y, v.z, m.arma || pend === m || dm > m.R ? m.R * abre(m.k) : 0); } else u.w = 0; }; // a mais próxima, vista da câmera (brilho.js)
  const tP = V(); function tapa(p, s) { let k = 1; for (const b of bocas) { if (!b.on || !b.cheio || b.k <= 0) continue; const R = b.R * abre(b.k), l = tP.copy(b.p).sub(p).length(), t = tP.dot(s); if (l <= R * 1.001) { if ((b.arma || pend === b) && b.k >= 1) k = 0; continue; } if (t > 0) k = Math.min(k, Utils.suave(.97, 1.25, Math.sqrt(Math.max(0, l * l - t * t)) / R)); } return k; }
  return { RAIO, bocas, mira, tapa, ligar(g) { G = g; }, por, fechar, lugar, quadro, cruzar, get tipo() { return tipo; }, esfera, get chegou() { return chegou; }, get ligadas() { return ligadas; }, get ativa() { return bocas[0].on || bocas[1].on; } };
})();
