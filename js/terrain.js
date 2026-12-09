'use strict';
/* ============================================================
   MÓDULO: Terreno — só o avatar do foguete em 3ª pessoa
   (o jogo é 100% 3D agora: sem voxel, os mundos são as esferas)
   ============================================================ */
const Terreno = (() => {
  const { scene } = Cena;
  // nave em 3ª pessoa — mesma identidade do cockpit: casco azul-marinho, canopy de vidro ciano, detalhes âmbar
  const eu = new THREE.Group(), mb = c => new THREE.MeshBasicMaterial({ color: c, side: THREE.DoubleSide });
  eu.rotation.order = 'YXZ'; eu.scale.setScalar(1.5);
  const casco = mb(0x18284a), escuro = mb(0x0a1228), painelM = mb(0x22345e), cianoM = mb(0x44ddff), ambarM = mb(0xffb040);
  const vidroM = new THREE.MeshBasicMaterial({ color: 0x8fe9ff, transparent: true, opacity: .55, depthWrite: false, side: THREE.DoubleSide, fog: false });
  const fusGeo = new THREE.CylinderGeometry(.46, .24, 2.9, 10); fusGeo.rotateX(Math.PI / 2);
  const fuselagem = new THREE.Mesh(fusGeo, casco); fuselagem.position.z = .15; eu.add(fuselagem);
  const narizGeo = new THREE.ConeGeometry(.24, 1.15, 10); narizGeo.rotateX(-Math.PI / 2);
  const nariz = new THREE.Mesh(narizGeo, painelM); nariz.position.z = -1.85; eu.add(nariz);
  const canopy = new THREE.Mesh(new THREE.SphereGeometry(.34, 14, 10), vidroM);
  canopy.scale.set(.88, .52, 1.45); canopy.position.set(0, .28, -.55); eu.add(canopy);
  const faixaCasco = new THREE.Mesh(new THREE.BoxGeometry(.06, .03, 2.2), cianoM); faixaCasco.position.set(0, .43, .35); eu.add(faixaCasco);
  const luzesNave = [], brilhosMotor = [];
  for (const s of [1, -1]) {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(
      [.35 * s, .05, -.7, 3.35 * s, -.12, .3, 2.9 * s, -.12, 1.5, .35 * s, .05, -.7, 2.9 * s, -.12, 1.5, .35 * s, .02, 1.05]), 3));
    eu.add(new THREE.Mesh(g, escuro)); // asa principal varrida
    const borda = new THREE.Mesh(new THREE.BoxGeometry(2.5, .045, .14), painelM);
    borda.position.set(1.85 * s, -.1, .78); borda.rotation.y = -s * .42; eu.add(borda);
    const cauda = new THREE.Mesh(new THREE.BoxGeometry(1.15, .05, .5), escuro);
    cauda.position.set(.75 * s, .02, 1.55); cauda.rotation.y = -s * .3; eu.add(cauda);
    const motor = new THREE.Mesh(new THREE.CylinderGeometry(.17, .21, .55, 10), escuro);
    motor.geometry.rotateX(Math.PI / 2); motor.position.set(.42 * s, -.04, 1.62); eu.add(motor);
    const brilho = new THREE.Mesh(new THREE.CircleGeometry(.1, 12),
      new THREE.MeshBasicMaterial({ color: s > 0 ? 0x44ddff : 0xffb040, transparent: true, opacity: .5, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false }));
    brilho.position.set(.42 * s, -.04, 1.92); eu.add(brilho); brilhosMotor.push(brilho);
    const luz = new THREE.Mesh(new THREE.SphereGeometry(.07, 8, 8),
      new THREE.MeshBasicMaterial({ color: s > 0 ? 0x44ddff : 0xffb040, fog: false }));
    luz.position.set(3.32 * s, -.1, .32); eu.add(luz); luzesNave.push(luz);
  }
  const leme = new THREE.Mesh(new THREE.BoxGeometry(.06, .72, .55), escuro); leme.position.set(0, .45, 1.35); leme.rotation.x = -.18; eu.add(leme);
  const pontaLeme = new THREE.Mesh(new THREE.BoxGeometry(.07, .1, .2), ambarM); pontaLeme.position.set(0, .82, 1.28); eu.add(pontaLeme);
  scene.add(eu);
  // cockpit da primeira pessoa: canopy + console + manche presos à câmera (só visíveis em V/👁).
  // As peças são reposicionadas todo quadro nas bordas da tela (ajustarCockpit),
  // então nunca ficam flutuando no meio da visão, em qualquer FOV ou proporção de tela.
  const cock = new THREE.Group(), esc = c => new THREE.MeshBasicMaterial({ color: c, fog: false, side: THREE.DoubleSide });
  const mold = esc(0x0a1228), mold2 = esc(0x141c33), linha = esc(0x44ddff), ambar = esc(0xffb040);
  const barra = (w, h, d, m) => new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m);
  const console_ = barra(1, .34, .12, mold); // console principal
  const pala = barra(1, .07, .3, mold2); // quebra-sol sobre o console
  const faixa = barra(1, .03, .02, linha); // filete luminoso do console
  const consE = barra(1, .22, .5, mold2), consD = barra(1, .22, .5, mold2); // consoles laterais
  const montE = barra(.07, 1, .07, mold), montD = barra(.07, 1, .07, mold); // colunas do canopy
  const arcoE = barra(.07, 1, .07, mold), arcoD = barra(.07, 1, .07, mold), arcoC = barra(1, .07, .07, mold); // arco do teto
  const manche = new THREE.Group(); // manche central
  const haste = new THREE.Mesh(new THREE.CylinderGeometry(.022, .035, .46, 8), mold); haste.position.y = .23;
  const punho = barra(.07, .13, .1, mold2); punho.position.y = .5;
  const gatilho = new THREE.Mesh(new THREE.SphereGeometry(.022, 6, 6), linha); gatilho.position.set(0, .58, -.06);
  manche.add(haste, punho, gatilho);
  // vidro do canopy: película quase invisível + reflexo diagonal (não tapa a visão)
  const vidroMat = new THREE.MeshBasicMaterial({ color: 0x9adfff, transparent: true, opacity: .055, depthWrite: false, fog: false, side: THREE.DoubleSide });
  const vidro = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), vidroMat);
  const reflexMat = new THREE.MeshBasicMaterial({ color: 0xbff3ff, transparent: true, opacity: .028, blending: THREE.AdditiveBlending, depthWrite: false, fog: false, side: THREE.DoubleSide });
  const reflexo = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), reflexMat); reflexo.rotation.z = -.5;
  const vidroE = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), vidroMat), vidroD = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), vidroMat);
  // botões do console: cada um com material próprio para poder piscar
  const CORES_BOTAO = [0x44ddff, 0xffb040, 0x51ff9a, 0x44ddff, 0xff5a5a, 0xffb040, 0x44ddff, 0x51ff9a, 0xffb040, 0x44ddff, 0x51ff9a, 0xffb040];
  const botoes = CORES_BOTAO.map((c, i) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(.055, .038, .02),
      new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: .95, fog: false }));
    m.userData = { fase: i * 1.37, pisca: i % 3 === 0, vel: 1.5 + (i % 4) * .7 };
    cock.add(m); return m;
  });
  const chaves = []; // interruptores ao lado do manche
  for (let i = 0; i < 3; i++) {
    const ch = new THREE.Mesh(new THREE.CylinderGeometry(.014, .014, .06, 6), i === 1 ? ambar : linha);
    ch.geometry.rotateX(Math.PI / 2); ch.userData = { fase: i * 2.1 }; cock.add(ch); chaves.push(ch);
  }
  const luzes = []; // luzinhas do console (material próprio: piscam em ritmos diferentes)
  for (let i = 0; i < 6; i++) {
    const l = barra(.04, .04, .02, new THREE.MeshBasicMaterial({ color: i % 2 ? 0xffb040 : 0x44ddff, transparent: true, opacity: .9, fog: false }));
    l.userData = { fase: i * 1.1, vel: 2 + (i % 3) }; luzes.push(l); cock.add(l);
  }
  const miraMat = new THREE.MeshBasicMaterial({ color: 0x44ddff, fog: false, side: THREE.DoubleSide });
  const mira = new THREE.Mesh(new THREE.TorusGeometry(.09, .01, 6, 24), miraMat);
  const pto = new THREE.Mesh(new THREE.SphereGeometry(.018, 6, 6), miraMat);
  cock.add(console_, pala, faixa, consE, consD, montE, montD, arcoE, arcoD, arcoC, manche, mira, pto, vidro, reflexo, vidroE, vidroD);
  // molduras das telas do console
  const moldTela = esc(0x050a18);
  const telaNavMold = barra(1, .62, .03, moldTela), telaVelMold = barra(1, .44, .03, moldTela);
  cock.add(telaNavMold, telaVelMold);
  // velocímetro: número + barra de velocidade desenhados no próprio console
  const velCanvas = document.createElement('canvas'); velCanvas.width = 256; velCanvas.height = 128;
  const velCtx = velCanvas.getContext('2d');
  const velTex = new THREE.CanvasTexture(velCanvas); velTex.minFilter = THREE.LinearFilter; velTex.generateMipmaps = false;
  const velor = new THREE.Mesh(new THREE.PlaneGeometry(1, .5),
    new THREE.MeshBasicMaterial({ map: velTex, transparent: true, depthWrite: false, fog: false, side: THREE.DoubleSide }));
  cock.add(velor);
  let velTxt = '';
  function velocimetro(valor, unidade, frac, cor) { // redesenha só quando algo muda
    const txt = valor + '|' + unidade + '|' + Math.round((frac || 0) * 40) + '|' + (cor || '');
    if (txt === velTxt) return; velTxt = txt;
    const W = 256, H = 128, c = cor || '#44ddff';
    velCtx.clearRect(0, 0, W, H);
    velCtx.fillStyle = 'rgba(4,12,26,.92)'; velCtx.fillRect(0, 0, W, H);
    velCtx.strokeStyle = c; velCtx.globalAlpha = .5; velCtx.strokeRect(3, 3, W - 6, H - 6); velCtx.globalAlpha = 1;
    velCtx.font = '600 17px sans-serif'; velCtx.textAlign = 'center'; velCtx.fillStyle = '#8fb8d8';
    velCtx.fillText('VELOCIDADE', W / 2, 24);
    velCtx.font = '700 54px sans-serif'; velCtx.shadowColor = c; velCtx.shadowBlur = 12; velCtx.fillStyle = '#eaf9ff';
    velCtx.fillText(String(valor), W / 2, 76); velCtx.shadowBlur = 0;
    velCtx.font = '600 16px sans-serif'; velCtx.fillStyle = '#8fb8d8'; velCtx.fillText(unidade || '', W / 2, 96);
    velCtx.fillStyle = 'rgba(255,255,255,.16)'; velCtx.fillRect(18, 106, W - 36, 10);
    velCtx.fillStyle = c; velCtx.fillRect(18, 106, (W - 36) * Math.max(0, Math.min(1, frac || 0)), 10);
    velTex.needsUpdate = true;
  }
  // tela de navegação: local, modo (voo/carga/dobra), altitude e alvo
  const navCanvas = document.createElement('canvas'); navCanvas.width = 512; navCanvas.height = 288;
  const navCtx = navCanvas.getContext('2d');
  const navTex = new THREE.CanvasTexture(navCanvas); navTex.minFilter = THREE.LinearFilter; navTex.generateMipmaps = false;
  const telaNav = new THREE.Mesh(new THREE.PlaneGeometry(1, .5625),
    new THREE.MeshBasicMaterial({ map: navTex, transparent: true, depthWrite: false, fog: false, side: THREE.DoubleSide }));
  cock.add(telaNav);
  let navTxt = '';
  function painel(info) { // info: {local, modo, cor, alt, alvo, barra, rotulo}
    const altQ = Math.round((info.alt || 0) / 25) * 25, barQ = Math.round((info.barra || 0) * 20) / 20;
    const txt = [info.local, info.modo, altQ, info.alvo, barQ, info.rotulo].join('|');
    if (txt === navTxt) return; navTxt = txt;
    const W = 512, H = 288, c = info.cor || '#44ddff', x = navCtx;
    x.clearRect(0, 0, W, H); x.fillStyle = 'rgba(4,12,26,.94)'; x.fillRect(0, 0, W, H);
    x.strokeStyle = c; x.globalAlpha = .55; x.lineWidth = 3; x.strokeRect(5, 5, W - 10, H - 10); x.globalAlpha = 1;
    x.font = '600 22px sans-serif'; x.fillStyle = '#8fb8d8'; x.fillText('NAVEGAÇÃO', 26, 42);
    x.font = '700 44px sans-serif'; x.shadowColor = c; x.shadowBlur = 10; x.fillStyle = '#eaf9ff';
    x.fillText(String(info.local || '—').toUpperCase(), 26, 96); x.shadowBlur = 0;
    x.font = '700 30px sans-serif'; x.fillStyle = c; x.fillText(String(info.modo || 'VOO'), 26, 142);
    x.font = '600 24px sans-serif'; x.fillStyle = '#cfe8ff';
    x.fillText('ALT  ' + altQ + ' m', 26, 182);
    x.fillText('ALVO  ' + (info.alvo || '—'), 26, 218);
    x.font = '600 18px sans-serif'; x.fillStyle = '#8fb8d8'; x.fillText(info.rotulo || '', 26, 248);
    x.fillStyle = 'rgba(255,255,255,.16)'; x.fillRect(150, 234, W - 176, 14);
    x.fillStyle = c; x.fillRect(150, 234, (W - 176) * Math.max(0, Math.min(1, info.barra || 0)), 14);
    navTex.needsUpdate = true;
  }
  // animação viva: luzes piscando, brilho do motor, mira da dobra e vidro
  function atualizar(t, st) { // st: {boost, hiper, carga, calor, frac}
    const warp = !!st.hiper, ritmo = warp ? 9 : st.boost ? 5 : 2.2;
    for (const b of botoes) {
      if (!b.userData.pisca) { b.material.opacity = .95; b.visible = true; continue; }
      const on = Math.sin(t * ritmo * b.userData.vel + b.userData.fase) > -.3;
      b.visible = on; b.material.opacity = on ? 1 : .25;
    }
    for (const l of luzes) l.material.opacity = .35 + .6 * (0.5 + 0.5 * Math.sin(t * (ritmo + l.userData.vel) + l.userData.fase));
    for (const ch of chaves) ch.rotation.z = .35 * Math.sin(t * 1.4 + ch.userData.fase);
    if (luzesNave.length) { // luzes de navegação da nave (vistas em 3ª pessoa)
      const strobe = warp ? Math.sin(t * 14) > 0 : Math.sin(t * 2.6) > 0;
      luzesNave[0].visible = strobe; luzesNave[1].visible = !strobe;
    }
    for (const g of brilhosMotor) {
      g.material.opacity = .3 + .45 * (st.frac || 0) + (st.boost ? .2 : 0) + (warp ? .25 : 0);
      const s = 1 + (st.boost || warp ? .18 * Math.sin(t * 13) : .05 * Math.sin(t * 5));
      g.scale.setScalar(Math.max(.6, s));
    }
    miraMat.color.setHex(warp ? 0xffb040 : st.carga > 0 ? 0xffd740 : 0x44ddff);
    const pulso = st.carga > 0 ? 1 + st.carga * .35 + .06 * Math.sin(t * 10) : 1;
    mira.scale.setScalar(pulso);
    vidroMat.opacity = .045 + .05 * (st.frac || 0) + (st.calor > .2 ? .03 : 0);
    canopy.material.opacity = .45 + .2 * (st.frac || 0);
  }
  cock.traverse(o => { if (o.isMesh) o.frustumCulled = false; });
  cock.visible = false;
  Cena.cam.add(cock); scene.add(Cena.cam);
  const CD = 2.4; // profundidade do cockpit à frente da câmera (near = 1)
  function ajustarCockpit(fov, aspect) { // cola as peças nas bordas da visão atual
    const t = Math.tan(fov * Math.PI / 360), vh = CD * t, vw = vh * Math.max(.5, aspect);
    const yC = -vh * .86; // altura do console
    console_.scale.set(vw * 2.4, 1, 1); console_.position.set(0, yC, -CD);
    pala.scale.set(vw * 2.4, 1, 1); pala.position.set(0, yC + .2, -CD + .08); pala.rotation.x = -.25;
    faixa.scale.set(vw * 2.4, 1, 1); faixa.position.set(0, yC + .185, -CD + .065);
    consE.scale.set(vw * .4, 1, 1); consE.position.set(-vw * .78, -vh * 1.0, -CD + .2); consE.rotation.y = .45;
    consD.scale.set(vw * .4, 1, 1); consD.position.set(vw * .78, -vh * 1.0, -CD + .2); consD.rotation.y = -.45;
    montE.scale.set(1, vh * 2.4, 1); montE.position.set(-vw * .99, vh * .1, -CD); montE.rotation.z = .22;
    montD.scale.set(1, vh * 2.4, 1); montD.position.set(vw * .99, vh * .1, -CD); montD.rotation.z = -.22;
    arcoE.scale.set(1, vh * .55, 1); arcoE.position.set(-vw * 1.0, vh * .8, -CD); arcoE.rotation.z = .5;
    arcoD.scale.set(1, vh * .55, 1); arcoD.position.set(vw * 1.0, vh * .8, -CD); arcoD.rotation.z = -.5;
    arcoC.scale.set(vw * 2.2, 1, 1); arcoC.position.set(0, vh * 1.03, -CD);
    manche.position.set(0, -vh * .62, -1.55); manche.scale.setScalar(Math.max(.6, vh * .4)); manche.rotation.x = .18; // fino, levemente inclinado, acima do console
    for (let i = 0; i < luzes.length; i++) luzes[i].position.set(-vw * .52 + i * vw * .075, yC + .13, -CD + .07);
    for (let i = 0; i < botoes.length; i++) botoes[i].position.set(-vw * .3 + (i % 6) * vw * .085, yC + (i < 6 ? .02 : -.09), -CD + .075);
    for (let i = 0; i < chaves.length; i++) chaves[i].position.set(vw * .1 + i * vw * .055, yC - .02, -CD + .075);
    telaNavMold.scale.set(vw * .62, .78, 1); telaNavMold.position.set(-vw * .52, yC + .15, -CD + .08);
    telaNav.scale.set(vw * .58, .72, 1); telaNav.position.set(-vw * .52, yC + .15, -CD + .24); // longe da moldura: sem briga de profundidade
    telaVelMold.scale.set(vw * .52, .82, 1); telaVelMold.position.set(vw * .52, yC + .15, -CD + .08);
    velor.scale.set(vw * .48, .75, 1); velor.position.set(vw * .52, yC + .15, -CD + .24);
    vidro.scale.set(vw * 1.9, vh * 1.45, 1); vidro.position.set(0, vh * .12, -CD - .1);
    reflexo.scale.set(vw * .8, vh * .07, 1); reflexo.position.set(-vw * .4, vh * .62, -CD - .09);
    vidroE.scale.set(vw * .55, vh * 1.15, 1); vidroE.position.set(-vw * 1.03, vh * .08, -CD - .02); vidroE.rotation.y = .5;
    vidroD.scale.set(vw * .55, vh * 1.15, 1); vidroD.position.set(vw * 1.03, vh * .08, -CD - .02); vidroD.rotation.y = -.5;
    mira.position.set(0, -.05, -CD); pto.position.set(0, -.05, -CD);
    return { vh, vw };
  }
  return { eu, cock, ajustarCockpit, velocimetro, painel, atualizar };
})();
