'use strict';
/* ============================================================
   MÓDULO: Clima — chuva e neve finas, discretas, com vento
   Tudo é calculado na placa: cada gota tem uma posição fixa sorteada uma vez, e o sombreador a desloca (queda, vento e
   movimento da câmera) dentro de uma caixa que acompanha quem olha. Por quadro só mudam alguns números. Antes as 650 gotas
   eram refeitas no processador e reenviadas inteiras a cada quadro, o que faz a placa do celular esperar.
   ============================================================ */
const Clima = (() => {
  const { scene } = Cena, WB = Config.caixaClima, NCH = Config.chuvaQtd * (Cena.ultra ? 3 : 1), NNV = Config.neveQtd, Y = new THREE.Vector3(0, 1, 0);
  // uDes: quanto a caixa andou (já dentro de 0..WB, para não perder precisão) · uBx/uBy/uBz: eixos locais, com uBy = "para cima" do planeta
  const comum = { uDes: { value: new THREE.Vector3() }, uBx: { value: new THREE.Vector3(1, 0, 0) }, uBy: { value: new THREE.Vector3(0, 1, 0) }, uBz: { value: new THREE.Vector3(0, 0, 1) } };
  const cab = 'uniform vec3 uDes,uBx,uBy,uBz;const float WB=' + WB.toFixed(1) + ';vec3 caixa(vec3 p){return mod(p-uDes,WB)-WB*.5;}vec4 olho(vec3 r){return vec4(mat3(viewMatrix)*(uBx*r.x+uBy*r.y+uBz*r.z),1.);}';
  const mat = (uniforms, vertexShader, fragmentShader) => new THREE.ShaderMaterial({ uniforms: { ...comum, ...uniforms }, transparent: true, depthWrite: false, fog: false, vertexShader: cab + vertexShader, fragmentShader });
  const sorteia = n => { const a = new Float32Array(n * 3); for (let i = 0; i < a.length; i++) a[i] = Math.random() * WB; return a; };

  const AZUL = new THREE.Color(0xbdd2ff), BRANCO = new THREE.Color(1, 1, 1);
  // Chuva: poucas linhas, curtas, finas e translúcidas (aP = 0 embaixo, 1 em cima)
  const gChuva = new THREE.BufferGeometry(); { const s = sorteia(NCH), p = new Float32Array(NCH * 6), e = new Float32Array(NCH * 2); for (let i = 0; i < NCH; i++) { for (let k = 0; k < 3; k++) p[i * 6 + k] = p[i * 6 + 3 + k] = s[i * 3 + k]; e[i * 2 + 1] = 1; }
    gChuva.setAttribute('position', new THREE.BufferAttribute(p, 3)); gChuva.setAttribute('aP', new THREE.BufferAttribute(e, 1)); }
  const uRisco = { value: new THREE.Vector3(-.12, Config.chuvaTam, 0) };
  const chuva = new THREE.LineSegments(gChuva, mat({ uRisco, uCor: { value: AZUL.clone() }, uOp: { value: Config.chuvaOp } },
    'attribute float aP;uniform vec3 uRisco;void main(){gl_Position=projectionMatrix*olho(caixa(position)+uRisco*aP);}',
    'uniform vec3 uCor;uniform float uOp;void main(){gl_FragColor=vec4(uCor,uOp);\n#include <colorspace_fragment>\n}'));

  // Neve: pontos pequenos e redondos, com balanço próprio
  const gNeve = new THREE.BufferGeometry(); { const f = new Float32Array(NNV); for (let i = 0; i < NNV; i++) f[i] = Math.random() * 6.283; gNeve.setAttribute('position', new THREE.BufferAttribute(sorteia(NNV), 3)); gNeve.setAttribute('aF', new THREE.BufferAttribute(f, 1)); }
  const uT = { value: 0 }, uEsc = { value: 300 };
  const neve = new THREE.Points(gNeve, mat({ uT, uEsc, uTam: { value: Config.neveTam }, uOp: { value: Config.neveOp }, uCor: { value: BRANCO.clone() }, uBri: { value: 0 } },
    'attribute float aF;uniform float uT,uEsc,uTam,uBri;varying float vB;void main(){vB=mix(1.,.35+1.5*pow(.5+.5*sin(uT*7.+aF*9.),4.),uBri);vec4 m=olho(caixa(position-vec3(2.*cos(uT+aF),0.,0.)));gl_Position=projectionMatrix*m;gl_PointSize=max(1.,uTam*uEsc/max(.1,-m.z));}',
    'uniform float uOp;uniform vec3 uCor;varying float vB;void main(){vec2 d=gl_PointCoord-.5;float r=dot(d,d);if(r>.25)discard;gl_FragColor=vec4(uCor*vB*(1.-r*.9),uOp);\n#include <colorspace_fragment>\n}'));
  const esconder = () => { chuva.visible = neve.visible = false; }; // debaixo d'água não chove
  for (const o of [chuva, neve]) { o.frustumCulled = false; o.visible = false; scene.add(o); }

  const mod = v => ((v % WB) + WB) % WB, des = comum.uDes.value, cpA = new THREE.Vector3(), d = new THREE.Vector3(), q = new THREE.Quaternion(), tam = new THREE.Vector2(); let tem = false;
  let intensidade = 0, vento = 0, friaAtual = false, ce = null, som = '';
  // cm: clima próprio de outro mundo (mundos.js) — granizo, brasas, chuva colorida...; sem ele, chuva e neve da Terra
  function trocar(cm) {
    ce = cm; som = cm ? cm.som || '' : ''; const c = chuva.material.uniforms, n = neve.material.uniforms; c.uCor.value.copy(AZUL); n.uCor.value.copy(BRANCO); c.uOp.value = Config.chuvaOp; n.uOp.value = Config.neveOp; n.uTam.value = Config.neveTam; n.uBri.value = 0;
    if (cm) { const m = cm.p ? n : c; m.uCor.value.setRGB(...cm.cor); m.uOp.value = cm.op; if (cm.p) { m.uTam.value = cm.tam; m.uBri.value = cm.bri || 0; } }
  }
  function atualizar(dt, alvo, fria, cp, t, cima, cm) {
    cm = cm || null; if (cm !== ce) { if (intensidade > .04 && (cm || ce)) alvo = 0; if (intensidade <= .04 || !dt) { trocar(cm); } else { cm = ce; if (ce) fria = !!ce.p; } }
    if (cm) fria = !!cm.p;
    // Transição suave: sem aparecer/desaparecer de repente
    intensidade += (Utils.clamp(alvo * 1.6, 0, 1) - intensidade) * Math.min(1, .8 * dt);
    vento += ((Math.random() - .5) * 4 - vento) * Math.min(1, .3 * dt);
    friaAtual = fria;
    const n = Math.floor((fria ? NNV : NCH) * intensidade);
    chuva.visible = !fria && n > 4; neve.visible = fria && n > 4;
    if (!chuva.visible && !neve.visible) { tem = false; return; }
    // eixos locais: a chuva cai para o chão em qualquer lugar do planeta (antes caía sempre no mesmo eixo do mundo, de lado em boa parte dele)
    q.setFromUnitVectors(Y, cima || Y); comum.uBx.value.set(1, 0, 0).applyQuaternion(q); comum.uBy.value.set(0, 1, 0).applyQuaternion(q); comum.uBz.value.set(0, 0, 1).applyQuaternion(q);
    if (!tem) { cpA.copy(cp); tem = true; }
    d.copy(cp).sub(cpA); cpA.copy(cp); // a câmera anda e as gotas ficam: a caixa só desliza
    des.set(mod(des.x + d.dot(comum.uBx.value) - vento * (cm && cm.nome === 'areia' ? 9 : fria ? .3 : 1) * dt), mod(des.y + d.dot(comum.uBy.value) + (cm ? cm.v : fria ? 7 : 55) * dt), mod(des.z + d.dot(comum.uBz.value)));
    if (chuva.visible) { uRisco.value.set(-vento * (cm && cm.nome === 'areia' ? .5 : .04) - .12, cm ? cm.nome === 'areia' ? .1 : cm.tam : Config.chuvaTam, 0); gChuva.setDrawRange(0, n * 2); }
    else { uT.value = (t * .001) % 6283.185; uEsc.value = Cena.ren.getDrawingBufferSize(tam).y * .5; gNeve.setDrawRange(0, n); }
  }
  // nível 0..1 de chuva e de neve (o vidro da cabine reage a isso)
  const nivel = () => { const v = intensidade > .1 ? Math.min(1, intensidade) : 0; const o = ce ? { chuva: som === 'chuva' ? v : 0, neve: som === 'neve' ? v : 0, pedra: som === 'pedra' ? v : 0 } : { chuva: friaAtual ? 0 : v, neve: friaAtual ? v : 0, pedra: 0 }; o.tipo = ce ? ce.nome : ''; o.v = v; return o; };
  return { atualizar, nivel, chuva, neve, esconder };
})();
