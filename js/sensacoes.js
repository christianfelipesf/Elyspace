'use strict';
/* ============================================================
   MÓDULO: Sensações — cada mundo com a sua "assinatura" (barato: números + poucas partículas)
   Sol: ar tremendo (ultra), tela alaranjada, HUD falhando, chiado no rádio · Mercúrio: casco quente no dia, gelo à noite
   Vênus: névoa amarela grossa, nave pesada, chuva ácida, relâmpagos · Lua/Ceres/Plutão/Éris (sem ar): poeira levantada voando baixo
   Marte: tempestade de poeira, redemoinhos, controle solto · Júpiter: gravidade pesada, relâmpagos enormes, chiado de radiação
   Saturno: vento lateral fortíssimo com cristais de gelo, sombra dos anéis · Urano: névoa azul-esverdeada, calma, gelo devagar
   Netuno: os ventos mais rápidos, rajadas · Plutão/Éris: neve de nitrogênio, gelo trincando · cinturões: pedrinhas batendo
   ============================================================ */
const Sensacoes = (() => {
  const { scene } = Cena, lite = Cena.lite, V = () => new THREE.Vector3();
  // perfis: vento (u/s, lateral), peso (afunda u/s), ctl (resposta do comando), turb (multiplica), part (partículas), névoa
  const PERFIS = {
    'Vênus': { ctl: .62, turb: 1.1, part: 'acida', nevoa: [.86, .7, .32, .42], hazeK: 8e-4, chuva: .55, raio: 1 },
    'Marte': { vento: 26, ctl: 1.18, part: 'poeira', nevoa: [.85, .45, .22, .22], hazeK: 3e-4, redemoinho: 1, vidro: 'poeira' },
    'Júpiter': { peso: 9, turb: 1.25, raio: 1.6, radio: 1 },
    'Saturno': { vento: 62, part: 'cristal', anel: 1 },
    'Urano': { turb: .4, nevoa: [.45, .85, .8, .2], hazeK: 2.5e-4, gelo: .35 },
    'Netuno': { vento: 74, rajada: 1, part: 'cristal', turb: 1.2 },
    'Plutão': { part: 'neve', gelo: .6, frio: 1, semAr: 1 },
    'Éris': { part: 'neve', gelo: .65, frio: 1, semAr: 1 },
    'Lua': { semAr: 1 }, 'Ceres': { semAr: 1 }, 'Mercúrio': { semAr: 1, mercurio: 1 },
  };
  const COR_P = { poeira: [1, .62, .32], cristal: [.85, .93, 1], neve: [.95, .97, 1], acida: [.9, .82, .4], pedra: [.6, .56, .5] };
  // ---------- partículas de clima (riscos numa caixa em volta da câmera, como a poeira espacial) ----------
  const N = lite ? 130 : 280, B = 45, off = new Float32Array(N * 3), posP = new Float32Array(N * 6), aT = new Float32Array(N * 2);
  for (let i = 0; i < N * 3; i++) off[i] = (Math.random() * 2 - 1) * B; for (let i = 0; i < N; i++) { aT[i * 2] = 0; aT[i * 2 + 1] = 1; }
  const gP = new THREE.BufferGeometry(); gP.setAttribute('position', new THREE.BufferAttribute(posP, 3).setUsage(THREE.DynamicDrawUsage)); gP.setAttribute('aT', new THREE.BufferAttribute(aT, 1));
  const matP = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, fog: false, uniforms: { uOp: { value: 0 }, uB: { value: B }, uC: { value: new THREE.Color(1, 1, 1) } },
    vertexShader: 'attribute float aT;varying float vA;uniform float uB;void main(){vec4 mv=modelViewMatrix*vec4(position,1.);float d=length(mv.xyz),r=max(max(abs(position.x),abs(position.y)),abs(position.z));vA=(1.-aT*.85)*smoothstep(2.,8.,d)*(1.-smoothstep(uB*.55,uB,r));gl_Position=projectionMatrix*mv;}',
    fragmentShader: 'uniform float uOp;uniform vec3 uC;varying float vA;void main(){gl_FragColor=vec4(uC,vA*uOp);}' });
  const riscos = new THREE.LineSegments(gP, matP); riscos.frustumCulled = false; riscos.visible = false; scene.add(riscos);
  let opP = 0; const ant = V(), mvR = V(), rel = V(); let temAnt = false;
  function particulas(dt, camPos, ventoV, alvoOp, cor) {
    opP += (alvoOp - opP) * Math.min(1, 2 * dt); riscos.visible = opP > .01; if (cor) matP.uniforms.uC.value.setRGB(cor[0], cor[1], cor[2]);
    if (!temAnt) { ant.copy(camPos); temAnt = true; }
    mvR.copy(camPos).sub(ant).addScaledVector(ventoV, -dt); ant.copy(camPos); // deslocamento do ar visto da câmera
    if (!riscos.visible || dt <= 0) return;
    if (mvR.length() > B) { for (let i = 0; i < N * 3; i++) off[i] = (Math.random() * 2 - 1) * B; mvR.set(0, 0, 0); }
    const v = mvR.length() / dt, len = Utils.clamp(v * .03, .15, 6) / Math.max(1e-6, mvR.length()), D = B * 2;
    for (let i = 0; i < N; i++) {
      const k = i * 3, j = i * 6;
      for (let a = 0; a < 3; a++) { let o = off[k + a] - mvR.getComponent(a); if (o > B) o -= D; else if (o < -B) o += D; off[k + a] = o; }
      posP[j] = off[k]; posP[j + 1] = off[k + 1]; posP[j + 2] = off[k + 2];
      posP[j + 3] = off[k] + mvR.x * len; posP[j + 4] = off[k + 1] + mvR.y * len; posP[j + 5] = off[k + 2] + mvR.z * len;
    }
    riscos.position.copy(camPos); gP.attributes.position.needsUpdate = true; matP.uniforms.uOp.value = opP;
  }
  // ---------- poeira levantada (mundos sem ar, voando baixo): nuvenzinhas que sobem devagar e caem ----------
  const tp = document.createElement('canvas'); tp.width = tp.height = 32; { const x = tp.getContext('2d'), g = x.createRadialGradient(16, 16, 0, 16, 16, 16); g.addColorStop(0, 'rgba(255,255,255,.8)'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(0, 0, 32, 32); }
  const texP = new THREE.CanvasTexture(tp);
  const nuvens = Array.from({ length: lite ? 14 : 26 }, () => { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: texP, color: 0xb8b4ac, transparent: true, depthWrite: false, opacity: 0 })); s.visible = false; scene.add(s); return { s, v: V(), vida: 0, max: 1 }; });
  let ni = 0, acNuv = 0;
  // ---------- redemoinhos de poeira (Marte) ----------
  const tr = document.createElement('canvas'); tr.width = 64; tr.height = 128; { const x = tr.getContext('2d'); for (let i = 0; i < 90; i++) { x.fillStyle = 'rgba(255,190,140,' + (Math.random() * .25).toFixed(2) + ')'; x.fillRect(Math.random() * 64, Math.random() * 128, 3 + Math.random() * 10, 2); } const g = x.createLinearGradient(0, 0, 0, 128); g.addColorStop(0, 'rgba(0,0,0,1)'); g.addColorStop(.25, 'rgba(0,0,0,0)'); x.globalCompositeOperation = 'destination-out'; x.fillStyle = g; x.fillRect(0, 0, 64, 128); }
  const texR = new THREE.CanvasTexture(tr); texR.wrapS = THREE.RepeatWrapping;
  const gR = new THREE.CylinderGeometry(9, 2.5, 70, 16, 1, true); gR.translate(0, 35, 0);
  const redem = Array.from({ length: 3 }, () => { const m = new THREE.Mesh(gR, new THREE.MeshBasicMaterial({ map: texR.clone(), color: 0xd27a48, transparent: true, depthWrite: false, side: THREE.DoubleSide, opacity: 0 })); m.material.map.wrapS = THREE.RepeatWrapping; m.visible = false; scene.add(m); return { m, dir: V(), vida: 0 }; });
  // ---------- camada de tela (névoa colorida, sombra dos anéis, calor do Sol) e HUD ----------
  let tela = document.createElement('div'); tela.style.cssText = 'position:fixed;inset:0;pointer-events:none;z-index:1;opacity:0;transition:none'; if (HudGL.on) tela = HudGL.camada('tela'); else { Utils.soVisivel(tela); document.body.appendChild(tela); }
  const hud = document.getElementById('hud'), flash = HudGL.camada('flash', document.getElementById('flash'));
  let telaSig = '', hudOp = '1', radioT = 2, pedraT = 1, rajT = 5, raj = 0, rajDir = 1, sombraA = 0;
  const fx = { empurra: V(), ctl: 1, turb: 1, turbAdd: 0, chuva: 0, gelo: 0, frio: 0, calorCasco: 0 };
  const vento = V(), leste = V(), tmp = V(), sd = V(), Y = new THREE.Vector3(0, 1, 0), n = V(), wq = new THREE.Quaternion();
  let anelSat = null, granT = 0;
  // s: { dt, t, P, pos, camPos, radial, alt, rho, speed, vel, hiper, started, sunHeat, solPos, superf, fp }
  function atualizar(s) {
    const dt = s.dt, P = s.P, rS = P && P.mesh.userData && P.mesh.userData.rel && P.mesh.userData.rel.S, pf = (P && PERFIS[P.nome]) || (rS && rS.perfil) || {}, ativo = s.started && !s.hiper && P && !P.sol;
    const ar = ativo && P.rho0 > 0 ? Utils.clamp(Math.exp(-s.alt / ((P.H || 300) * 4)) * 1.3, 0, 1) : 0, // ar RELATIVO à superfície do mundo (Marte tem ar fino, mas a tempestade é dele)
      perto = ativo ? Utils.clamp(1 - s.alt / (P.R * .35 + 600), 0, 1) : 0;
    fx.empurra.set(0, 0, 0); fx.ctl = 1; fx.turb = 1; fx.turbAdd = 0; fx.chuva = 0; fx.gelo = 0; fx.frio = 0; fx.calorCasco = 0;
    leste.crossVectors(Y, s.radial); if (leste.lengthSq() < 1e-4) leste.set(1, 0, 0); leste.normalize();
    // vento lateral (Marte, Saturno, Netuno) + rajadas (Netuno)
    vento.set(0, 0, 0);
    if (pf.vento && ar > 0) {
      if (pf.rajada) { rajT -= dt; if (rajT <= 0) { raj = .8 + Math.random() * 1.2; rajDir = Math.random() < .3 ? -1 : 1; rajT = 3 + Math.random() * 6; } raj = Math.max(0, raj - dt * 1.3); }
      vento.copy(leste).multiplyScalar(pf.vento * ar * (1 + raj * 1.6 * rajDir));
      fx.empurra.addScaledVector(vento, .55); fx.turbAdd += raj * .5 * ar;
    }
    if (pf.peso && ar > 0) fx.empurra.addScaledVector(s.radial, -pf.peso * ar); // Júpiter: a nave "afunda"
    if (pf.ctl && ar > 0) fx.ctl = 1 + (pf.ctl - 1) * ar;
    if (pf.turb && ar > 0) fx.turb = 1 + (pf.turb - 1) * ar;
    if (pf.chuva) fx.chuva = pf.chuva * ar * Utils.clamp(1 - s.alt / 900, 0, 1);
    if (pf.gelo) fx.gelo = pf.gelo * Math.max(ar, perto);
    if (pf.frio) fx.frio = pf.frio * perto;
    // Mercúrio: lado do Sol frita o casco, lado da noite congela o vidro (sem ar, a virada é brusca)
    sd.copy(s.solPos).sub(s.pos).normalize();
    if (pf.mercurio && perto > 0) { const dia = s.radial.dot(sd); fx.calorCasco = Utils.clamp(dia * 3, 0, 1) * .45 * perto; fx.gelo = Math.max(fx.gelo, Utils.clamp(-dia * 3, 0, 1) * .55 * perto); }
    // partículas
    const tipo = (ar > .05 && pf.part) ? pf.part : (s.campo && !s.hiper ? 'pedra' : (pf.part === 'neve' && perto > .2 ? 'neve' : null));
    if (tipo === 'neve') vento.copy(s.radial).multiplyScalar(-3).addScaledVector(leste, 1.5); // neve lenta caindo
    if (tipo === 'acida') vento.copy(s.radial).multiplyScalar(-28).addScaledVector(leste, 4);
    if (tipo === 'pedra') vento.set(0, 0, 0);
    particulas(dt, s.camPos, vento, tipo ? (tipo === 'pedra' ? .35 : tipo === 'neve' ? .55 : .45 + .3 * ar) : 0, tipo && (tipo === 'poeira' && pf.cor || COR_P[tipo]));
    { const gz = Clima.nivel().pedra; if (gz > .1 && s.started && !s.hiper) { granT -= dt * gz; if (granT <= 0) { granT = .06 + Math.random() * .22; AudioFX.pedra && AudioFX.pedra(.12 + Math.random() * .22); fx.turbAdd += .05; } } } // granizo, diamantes e vidro batendo no casco
    // cinturões: pedrinhas batendo no casco
    if (s.campo && !s.hiper && s.started) { pedraT -= dt; if (pedraT <= 0) { pedraT = .25 + Math.random() * 1.4; AudioFX.pedra && AudioFX.pedra(.3 + Math.random() * .5); fx.turbAdd += .15; } }
    // poeira levantada nos mundos sem ar
    if (pf.semAr && ativo) {
      const h = s.alt - (s.superf(P, s.radial) - P.R);
      acNuv += dt * (h < 28 && s.speed > 20 ? (1 - h / 28) * 14 : 0);
      while (acNuv > 1) { acNuv--; const u = nuvens[ni = (ni + 1) % nuvens.length]; tmp.copy(s.pos).addScaledVector(s.radial, -h + 1).add(n.set(Math.random() - .5, 0, Math.random() - .5).multiplyScalar(8));
        u.s.position.copy(tmp); u.v.copy(s.radial).multiplyScalar(2 + Math.random() * 3).addScaledVector(n, 6); u.vida = u.max = 2.5 + Math.random() * 2; u.s.visible = true; }
    }
    for (const u of nuvens) if (u.vida > 0) { u.vida -= dt; const k = 1 - u.vida / u.max; u.v.addScaledVector(s.radial, -1.2 * dt); u.s.position.addScaledVector(u.v, dt); u.s.scale.setScalar(4 + k * 16); u.s.material.opacity = .45 * Math.sin(Math.PI * Math.min(1, k * 1.2)); if (u.vida <= 0) u.s.visible = false; }
    // redemoinhos de poeira em Marte (no chão, à frente)
    for (const r of redem) {
      if (pf.redemoinho && ar > .05 && s.alt < 400) {
        if (r.vida <= 0) { r.vida = 8 + Math.random() * 10; tmp.copy(s.vel).addScaledVector(s.radial, -s.vel.dot(s.radial)); if (tmp.lengthSq() < 1) tmp.copy(leste); tmp.normalize().multiplyScalar(250 + Math.random() * 350).addScaledVector(leste, (Math.random() - .5) * 500);
          r.dir.copy(s.pos).sub(P.mesh.position).add(tmp).normalize(); }
        r.vida -= dt; r.m.visible = true; r.m.position.copy(P.mesh.position).addScaledVector(r.dir, s.superf(P, r.dir) - 2); r.m.quaternion.setFromUnitVectors(Y, r.dir);
        r.m.rotateY(s.t * 2.4); r.m.material.map.offset.x = s.t * .6; r.m.material.opacity = .32 * Math.min(1, r.vida / 2, (18 - r.vida) / 2 + .2);
        r.dir.addScaledVector(leste, dt * 8 / P.R).normalize(); // anda com o vento
      } else { r.m.visible = false; r.vida = 0; }
    }
    // (os relâmpagos agora são os de raios.js: saem da nuvem) · chiado de rádio (Júpiter, perto do Sol)
    radioT -= dt; if (radioT <= 0) { radioT = 1.5 + Math.random() * 3; if ((pf.radio && perto > .2) || s.sunHeat > .3) AudioFX.radioRuido(.6 + s.sunHeat); }
    // Saturno: a nave passa na sombra dos anéis (raio até o Sol cruza o disco)
    let sombra = 0;
    if (pf.anel) {
      if (!anelSat || anelSat.parent !== P.mesh) { anelSat = null; for (const c of P.mesh.children) if (c.geometry && c.geometry.type === 'RingGeometry') anelSat = c; }
      if (anelSat) { anelSat.getWorldQuaternion(wq); n.set(0, 0, 1).applyQuaternion(wq); const pr = anelSat.geometry.parameters;
        const den = sd.dot(n); if (Math.abs(den) > 1e-3) { const tt = n.dot(tmp.copy(P.mesh.position).sub(s.pos)) / den; if (tt > 0) { tmp.copy(s.pos).addScaledVector(sd, tt).sub(P.mesh.position); const r = tmp.length(); if (r > pr.innerRadius && r < pr.outerRadius) sombra = .5; } } }
    }
    sombraA += (sombra - sombraA) * Math.min(1, 1.5 * dt);
    // camada de tela: névoa do mundo, sombra dos anéis, calor do Sol
    let cr = 0, cg = 0, cb = 0, a = 0;
    if (pf.nevoa && ar > 0) { const k = pf.nevoa[3] * ar * Utils.clamp(1 - s.alt / (P.R * .25 + 400), .25, 1); cr = pf.nevoa[0]; cg = pf.nevoa[1]; cb = pf.nevoa[2]; a = k; }
    if (s.sunHeat > .05) { const k = s.sunHeat * .3; cr = cr * a + 1 * k; cg = cg * a + .45 * k; cb = cb * a + .1 * k; a = a + k; cr /= a; cg /= a; cb /= a; }
    if (sombraA > .02) { cr *= 1 - sombraA; cg *= 1 - sombraA; cb *= 1 - sombraA; a = Math.max(a, sombraA * .7); }
    const sig = a < .01 ? '0' : Math.round(cr * 255) + ',' + Math.round(cg * 255) + ',' + Math.round(cb * 255) + ',' + a.toFixed(2);
    if (sig !== telaSig) { telaSig = sig; if (sig === '0') tela.style.opacity = 0; else { tela.style.background = 'rgb(' + sig.split(',').slice(0, 3).join(',') + ')'; tela.style.opacity = a.toFixed(2); } }
    if (pf.hazeK && ar > 0) { Planetas.uHazeK.value = Math.max(Planetas.uHazeK.value, pf.hazeK * ar); Planetas.uHaze.value.setRGB(pf.nevoa[0] * .9, pf.nevoa[1] * .9, pf.nevoa[2] * .9); }
    // Sol: HUD falhando e (ultra) ar tremendo
    const op = s.sunHeat > .4 ? (Math.random() < .12 * s.sunHeat ? (.35 + Math.random() * .4).toFixed(2) : '1') : '1'; if (op !== hudOp) { hudOp = op; hud.style.opacity = op; }
    Brilho.onda = Math.max(s.sunHeat, 0);
    return fx;
  }
  return { atualizar, fx };
})();
