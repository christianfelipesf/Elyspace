'use strict';
/* ============================================================
   MÓDULO: Raios — relâmpagos que nascem DENTRO da nuvem carregada
   Como na natureza: a descarga desce em degraus, com galhos (líder); quando toca o chão o canal inteiro acende de uma vez e repica
   2 a 4 vezes pelo mesmo caminho. Parte deles nem chega ao chão: corre dentro da nuvem e só a ilumina por dentro.
   O raio clareia a nuvem (nuvens.js), o chão e a nave (emissao.js) e o céu (space.js); o trovão chega depois, conforme a distância.
   ============================================================ */
const Raios = (() => {
  const { scene } = Cena, MAXS = 760, V = () => new THREE.Vector3(), rd = (a = 1, b = 0) => b + Math.random() * (a - b);
  const u = { uRa: { value: new THREE.Vector4() }, uTemp: { value: 0 } }; // uRa: centro do clarão preso à Terra + força · uTemp: quanto a nuvem está carregada
  // fita sempre virada para a câmera: 4 vértices por trecho (A, B, lado); aK = (posição no caminho 0..1, espessura)
  const geo = new THREE.BufferGeometry(), A = new Float32Array(MAXS * 12), B = new Float32Array(MAXS * 12), K = new Float32Array(MAXS * 12), idx = [];
  for (let i = 0; i < MAXS; i++) idx.push(i * 4, i * 4 + 1, i * 4 + 2, i * 4 + 2, i * 4 + 1, i * 4 + 3);
  geo.setIndex(idx); geo.setAttribute('position', new THREE.BufferAttribute(A, 3)); geo.setAttribute('aB', new THREE.BufferAttribute(B, 3)); geo.setAttribute('aK', new THREE.BufferAttribute(K, 3));
  const U = { uF: { value: 0 }, uP: { value: 0 }, uPx: { value: .001 } };
  const m = new THREE.Mesh(geo, new THREE.ShaderMaterial({ uniforms: U, transparent: true, depthWrite: false, fog: false, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor,
    vertexShader: `attribute vec3 aB,aK;uniform float uPx;varying vec3 vK;varying float vW;void main(){vec3 a=(modelViewMatrix*vec4(position,1.)).xyz,b=(modelViewMatrix*vec4(aB,1.)).xyz;float l=fract(aK.x*.5)*4.-1.;
vec3 p=aK.x>1.5?b:a,n=normalize(cross(b-a,p)+1e-6);float w=max(aK.z*2.8,-p.z*uPx*(aK.z>.5?6.:3.6));vW=max(aK.z/max(-p.z*uPx,1e-4),.55);p+=n*w*l;vK=vec3(l,aK.yz);gl_Position=projectionMatrix*vec4(p,1.);}`,
    fragmentShader: `precision highp float;uniform float uF,uP;varying vec3 vK;varying float vW;void main(){if(vK.y>uP)discard;float d=abs(vK.x),g=vK.z>.5?1.:.45,c=vK.z>.5?.26:.3;float n=smoothstep(c,c*.35,d)*9.*min(vW,1.),h=exp(-d*d*6.)*.8*(1.-d);gl_FragColor=vec4((vec3(1.,.98,1.)*n+vec3(.5,.62,1.)*h)*uF*g,0.);}` }));
  m.frustumCulled = false; m.visible = false; m.renderOrder = 7; scene.add(m);
  let gruda = null, bate = null, n = 0, t = -1, dur = 0, toca = false, golpes = [], brilho = 0, espera = 3;
  const up = V(), cen = V(), ini = V(), fim = V(), fim2 = V(), meio = V(), a1 = V(), a2 = V(), q = new THREE.Quaternion(), COR = new THREE.Color(.72, .82, 1);
  const bs = V(); // os pontos vão para a placa medidos do começo do raio (ancora.js explica por quê)
  const trecho = (a, b, k, w) => { if (n >= MAXS) return; for (let i = 0; i < 4; i++) { const o = (n * 4 + i) * 3; A[o] = a.x - bs.x; A[o + 1] = a.y - bs.y; A[o + 2] = a.z - bs.z; B[o] = b.x - bs.x; B[o + 1] = b.y - bs.y; B[o + 2] = b.z - bs.z; K[o] = (i > 1 ? 2 : 0) + (i & 1); K[o + 1] = k; K[o + 2] = w; } n++; };
  // caminho quebrado de a até b: cada divisão desloca o meio (fractal); alguns pontos soltam galhos
  function caminho(a, b, niv, k0, k1, w) {
    let p = [a.clone(), b.clone()], amp = a.distanceTo(b) * .17;
    for (let i = 0; i < niv; i++) { const r = [p[0]]; for (let j = 1; j < p.length; j++) { r.push(p[j].clone().add(p[j - 1]).multiplyScalar(.5).add(a1.set(rd(1, -1), rd(1, -1), rd(1, -1)).multiplyScalar(amp)), p[j]); } p = r; amp *= .56; }
    for (let j = 1; j < p.length; j++) trecho(p[j - 1], p[j], k0 + (k1 - k0) * j / p.length, w * (1 - .4 * j / p.length)); return p;
  }
  // cp: câmera · c: centro da Terra · frente: direção em que se olha · alt: altura da nuvem
  const alvo = { p: V(), d: 1e4, toca: false }; let naNave = null; // nave no caminho: { pos, f } quando o próximo raio é nela (adapta.js decide)
  // NASCE: com nuvem de volume, o raio só sai de onde há nuvem de verdade. Antes o lugar era sorteado em volta da câmera, e ele descia do céu aberto. Procura em volta de 'v' (direção) até 'raio' e devolve a altura, já para dentro da barriga da nuvem; 0: não há nuvem por perto, não há raio
  const nv = V(), nx = V(), ny = V(), nw = V();
  function nasce(v, raio, R, acima) {
    const [b, t] = Nuvens.faixa(); nw.copy(v); (Math.abs(v.y) > .99 ? nx.set(1, 0, 0) : nx.set(0, 1, 0)).cross(v).normalize(); ny.crossVectors(v, nx);
    for (let i = 0; i < 28; i++) { const g = Math.random() * 6.283, l = i ? raio * Math.sqrt(Math.random()) / R : 0; nv.copy(nw).addScaledVector(nx, Math.cos(g) * l).addScaledVector(ny, Math.sin(g) * l).normalize(); const chao = Math.max(0, onde.altura(nv));
      for (let h = .06; h < .5; h += .04) { const y = b + (t - b) * h; if (y < Math.max(chao + 200, acima) || Nuvens.cheia(nv, h) < .1) continue; if (Nuvens.cheia(nv, h + .05) < .1) break; v.copy(nv); return y + (t - b) * .05; } }
    return 0;
  }
  const dentro = p => { const [b, t] = Nuvens.faixa(), h = (p.length() - onde.R) / (t - b) - b / (t - b); return h > 0 && h < 1 && Nuvens.cheia(p, h) > .05; };
  function cair(cp, c, R, frente, trovao, onde1) { // onde1: direção do lugar carregado (massa.js); sem ela, perto da câmera
    bate = gruda = null;
    cen.copy(c); up.copy(cp).sub(c).normalize(); a1.copy(frente).addScaledVector(up, -frente.dot(up)); if (a1.lengthSq() < .01) a1.set(up.y, -up.x, .01); a1.normalize(); // três em cada quatro à frente de quem olha
    const ang = Math.random() < .75 ? rd(.6, -.6) : rd(3.14, -3.14), alt = Math.max(0, cp.distanceTo(c) - R), d = rd(1500, 260) * (1 + alt / 1400); /* de cima, eles aparecem espalhados pelo horizonte */ a1.applyAxisAngle(up, ang);
    a2.copy(up).multiplyScalar(R).addScaledVector(a1, d).normalize(); // vertical do lugar do raio
    if (onde1) { a2.copy(onde1); a1.copy(a2).multiplyScalar(R).sub(cp).add(c); a1.addScaledVector(a2, -a1.dot(a2)); if (a1.lengthSq() < 1) a1.copy(frente); a1.normalize(); }
    const eN = onde.nome === 'Terra' ? Nuvens.esc() : 1, vol = Nuvens.ativa && Nuvens.faixa(); let nuvem = onde.b * eN + (onde1 && eN < 2 ? Math.max(0, onde.altura(a2)) * .7 : 0) + rd(100, 45); toca = Math.random() < .62;
    if (vol) { const nn = naNave && fim.copy(naNave.pos).sub(c); if (nn) a2.copy(nn).normalize(); nuvem = nasce(a2, nn ? 900 : onde1 ? 3500 : 700 * eN, R, nn ? nn.length() - R + 170 : 0); if (!nuvem) { naNave = null; espera = Math.max(espera, 1); return; } }
    ini.copy(a2).multiplyScalar(R + nuvem);
    if (toca) { fim.copy(a2).addScaledVector(a1, rd(70, -70) / R).normalize(); /* em ângulo fixo, com o planeta deste tamanho, o raio caía a centenas de km */ const h = Math.max(0, onde.altura(fim)); fim.multiplyScalar(R + h); }
    else fim.copy(ini).addScaledVector(up.crossVectors(a2, a1), rd(420, -420)).addScaledVector(a1, rd(180, -180));
    if (vol && !toca && !naNave) { let k = 0; while (k++ < 8 && !(dentro(fim) && dentro(meio.copy(ini).lerp(fim, .5)))) fim.copy(ini).addScaledVector(up, rd(420, -420)).addScaledVector(a1, rd(420, -420)); if (k > 8) fim.copy(ini).lerp(meio.copy(a2).multiplyScalar(R + nuvem + 120), .8); } // de nuvem para nuvem: por dentro dela
    if (naNave) { fim.copy(naNave.pos).sub(c); if (!vol) { a2.copy(fim).normalize(); ini.copy(a2).multiplyScalar(Math.max(R + nuvem, fim.length() + 170)).addScaledVector(a1, rd(90, -90)); } toca = true; bate = naNave.f; gruda = naNave.pos; naNave = null; }
    n = 0; bs.copy(ini); const p = caminho(ini, fim, 7, 0, 1, bate ? .3 : toca ? 1.5 : .9);
    for (let i = 0, g = toca ? 11 : 7; i < g; i++) { const j = 6 + (Math.random() * (p.length - 26) | 0), f = j / p.length; meio.copy(fim).sub(ini).normalize().multiplyScalar(ini.distanceTo(fim) * rd(.3, .08) * (1.2 - f)); a1.set(rd(1, -1), rd(1, -1), rd(1, -1)).multiplyScalar(meio.length() * .9); meio.add(a1).add(p[j]); const g1 = caminho(p[j], meio, 5, f, Math.min(1, f + .25), bate ? .12 : .42); if (i & 1) { const o = g1[8 + (Math.random() * 14 | 0)]; caminho(o, fim2.copy(meio).sub(o).multiplyScalar(.6).add(a1.set(rd(1, -1), rd(1, -1), rd(1, -1)).multiplyScalar(meio.distanceTo(o) * .5)).add(o), 4, f + .1, Math.min(1, f + .3), bate ? .08 : .25); } }
    caminho(ini, meio.copy(ini).add(a1.set(rd(160, -160), rd(160, -160), rd(160, -160))), 4, 0, .2, .5); // raiz espalhada dentro da nuvem
    for (const k of ['position', 'aB', 'aK']) geo.attributes[k].needsUpdate = true; geo.setDrawRange(0, n * 6);
    m.position.copy(c).add(bs); t = 0; const r = 2 + (Math.random() * 3 | 0); golpes = []; let x = toca ? .11 : .05; for (let i = 0; i < r; i++) { golpes.push([x, i ? rd(.9, .45) : 1]); x += rd(.13, .05); } dur = x + .6;
    meio.copy(ini).lerp(fim, toca ? .06 : .4); a1.copy(meio); u.uRa.value.set(...lugar(a1), 0); const D = toca ? fim : ini, dist = Math.hypot(D.x + c.x - cp.x, D.y + c.y - cp.y, D.z + c.z - cp.z), tq = toca, lado = a1.copy(D).add(c).sub(cp).normalize().dot(a2.set(1, 0, 0).applyQuaternion(Cena.cam.quaternion)); alvo.p.copy(D).add(c); alvo.d = dist; alvo.toca = toca; longe = onde1 ? Utils.clamp(1.15 - dist / 5000, .07, 1) : 1; pal = onde1 ? Math.max(.3, Math.sqrt(Massa.passa(a1.copy(D).add(c).sub(cp)))) : 1;
    if (dist < 11000) setTimeout(() => trovao(dist, lado, tq), dist / .51); // o som chega na velocidade dele (340 m/s = 510 u/s); muito longe, só se vê
  }
  // onde caem agora: { mesh, R, b (base da nuvem), carga, raio (frequência), altura(x,y,z) }
  let onde = null, longe = 1, pal = 1; /* quanto o clarão chega até aqui · quanto do raio atravessa a chuva */ const pR = V(), TERRA = { b: 300 }, MUNDOS = { Terra: TERRA, 'Vênus': { b: 380, carga: .75, raio: 1 }, 'Júpiter': { b: 260, carga: .5, raio: 1.7 }, 'Saturno': { b: 260, carga: .47, raio: .5 }, 'Netuno': { b: 260, carga: .47, raio: .45 } };
  const lugar = p => { const v = p.clone().applyQuaternion(q.copy(onde.mesh.quaternion).invert()); return [v.x, v.y, v.z]; };
  return {
    u, malha: m, golpe: alvo, get longe() { return longe; }, get brilho() { return brilho; },
    // carga: 0..1 (chuva forte) · devolve o clarão do momento (0..1) para o céu
    // c: { nome, tipo, mesh, R } do mundo com ar mais próximo · altura: relevo naquela direção
    mundo(c, altura) { if (!c) { onde = null; return; } if (onde && onde.mesh === c.mesh) return; const rS = c.mesh.userData && c.mesh.userData.rel && c.mesh.userData.rel.S, k = MUNDOS[c.nome] || (rS && rS.perfil ? { b: 320, carga: rS.raio ? .7 : 0, raio: rS.raio || (rS.clima && rS.clima.nome === 'chuva' ? .8 : 0), chove: rS.clima && rS.clima.nome === 'chuva' } : c.tipo === 'gas' ? { b: 260, carga: .5, raio: .8 } : c.tipo === 'lava' ? { b: 320, carga: .8, raio: 1.4 } : { b: 300, carga: 0, raio: 0 }); onde = { nome: c.nome, mesh: c.mesh, R: c.R, altura, ...k }; t = -1; },
    atualizar(dt, chuva, cp, frente, trovao) {
      const carga = !onde ? 0 : onde.nome === 'Terra' ? chuva : onde.chove ? Math.max(onde.carga, Clima.nivel().chuva * .9) : onde.carga, FU = Furacao.estado;
      u.uTemp.value += (Utils.clamp(carga * 1.5, 0, 1) - u.uTemp.value) * Math.min(1, dt * .5);
      if (t < 0) { m.visible = false; brilho = 0; u.uRa.value.w = 0; const lg = onde && onde.nome === 'Terra' && Espaco.forcado === null ? Massa.carregado() : 0; if (carga > .45 && !lg || lg > .02) espera -= dt * (lg && carga < .45 ? Utils.clamp(.45 + lg * .2, .45, 1.3) : 1); if ((carga > .45 || lg > .02) && espera < 0) { espera = rd(Cena.ultra ? 6 : 10, 1.6) / ((onde.raio || 1) * (1 + 2 * FU.k)); if (FU.olho < .5) cair(cp, onde.mesh.position, onde.R, frente, trovao, lg > .02 && !naNave && Massa.carregado(pR) ? pR : null); } return 0; }
      if (!onde) { t = -1; m.visible = false; return brilho = 0; } t += dt; let f = 0; const t0 = golpes[0][0]; for (const [x, k] of golpes) if (t >= x) f = Math.max(f, k * (.72 * Math.exp(-(t - x) * 15) + .28 * Math.exp(-(t - x) * 4.5))); /* o golpe apaga depressa, mas a corrente que segue mantém a nuvem acesa mais um instante */
      const desce = t < t0; if (gruda) m.position.copy(gruda).sub(fim).add(bs); /* o canal acompanha a nave */ if (!desce && bate) { bate(); bate = null; } U.uP.value = desce ? t / t0 : 2; U.uF.value = desce ? .22 : f; brilho = desce ? .06 : f; U.uF.value *= pal; m.visible = U.uF.value > .02; u.uRa.value.w = brilho;
      const e = Cena.cam.projectionMatrix.elements; U.uPx.value = 1.1 / (e[5] * Math.max(300, Cena.ren.domElement.height)) * 2;
      if (t > dur) t = -1; return brilho * longe;
    },
    cair, // testes
    naNave(a) { naNave = a; }, ja() { espera = -1; }, // ja: o próximo raio cai agora (gravação)
    emissores(por) { if (brilho < .05) return; ini.add(cen); fim.add(cen); por(ini, fim, COR, (toca ? 3.2e6 : 1.4e6) * brilho, true); ini.sub(cen); fim.sub(cen); },
  };
})();
