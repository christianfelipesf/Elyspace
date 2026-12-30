/* ============================================================
   DIRETOR — grava cenas e trailers do jogo quadro a quadro. Só é carregado com ?diretor no endereço (index.html); quem joga não baixa nem paga nada.
   Quem usa é ferramentas/gravar.js (guia: docs/GRAVAR.md). Aqui dentro:
     · relógio simulado: o tempo só anda em passo(n, ms), então um quadro pode levar 10 s para desenhar e o vídeo sai liso;
     · sorteio com semente: a mesma cena sai igual toda vez;
     · cenas por chaves (rumo, câmera, giro, lente), sem mexer na física: a cada quadro a nave é posta no percurso.
   ============================================================ */
window.Diretor = (() => {
  // ---------- relógio e sorteio (antes de qualquer outro arquivo) ----------
  const real = performance.now.bind(performance); let T = 0, ini = 0, des = false, semente = +(/[?&]semente=(\d+)/.exec(location.search) || [0, 12345])[1]; const fila = [];
  performance.now = () => T + (real() - ini); window.requestAnimationFrame = f => { fila.push(f); return fila.length; };
  Math.random = () => { semente = semente + 0x6D2B79F5 | 0; let t = Math.imul(semente ^ semente >>> 15, 1 | semente); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  try { const q = (/[?&]q=(\w+)/.exec(location.search) || [])[1]; if (q) sessionStorage.elyManter = q; localStorage.elyRes = '1'; localStorage.elyAutoNivel = '0'; } catch (_) {} // sem isto, a máquina lenta que grava baixaria a qualidade sozinha
  function passo(n = 1, dt = 1000 / 30) { for (let i = 0; i < n; i++) { T += dt; ini = real(); for (const f of fila.splice(0)) f(T); } }
  // ---------- contas ----------
  const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
  // chaves: número, lista, ou [[t, valor], …]. Entre duas, anda reto; com três ou mais, faz curva suave passando por todas
  const ehChave = k => Array.isArray(k) && Array.isArray(k[0]);
  function valor(k, t) {
    if (!ehChave(k)) return k; if (k.length === 1) return k[0][1]; let i = 0; while (i < k.length - 2 && t > k[i + 1][0]) i++;
    const [t0, a] = k[i], [t1, b] = k[i + 1], d = t1 - t0, u = Math.min(1, Math.max(0, (t - t0) / d)), A = k[i - 1], B = k[i + 2];
    const um = (a, b, p, q) => { const m0 = A ? (b - p) / (t1 - A[0]) * d : B ? b - a : b - a, m1 = B ? (q - a) / (B[0] - t0) * d : b - a, u2 = u * u, u3 = u2 * u; return (2 * u3 - 3 * u2 + 1) * a + (u3 - 2 * u2 + u) * m0 + (3 * u2 - 2 * u3) * b + (u3 - u2) * m1; };
    return Array.isArray(a) ? a.map((_, j) => um(a[j], b[j], A && A[1][j], B && B[1][j])) : um(a, b, A && A[1], B && B[1]);
  }
  const degrau = (k, t) => { if (!ehChave(k)) return k; let v = k[0][1]; for (const [a, b] of k) if (t >= a - 1e-6) v = b; return v; }; // troca seca (pessoa, clima)
  // tempo na Terra: 'limpo' | 'chuva' | 'garoa' | 'tempestade' | 'neve' | 'natural' | as tempestades de tormenta.js: 'areia', 'terra', 'nevasca', 'soprada', 'granizo', 'gelo'
  const CLIMAS = { natural: [null, null], limpo: [0, false], garoa: [.35, false], chuva: [.75, false], tempestade: [1, false], neve: [1, true], ...Object.fromEntries(['areia', 'terra', 'nevasca', 'soprada', 'granizo', 'gelo'].map(t => [t, [{ nevasca: .5, granizo: .8, gelo: .7 }[t] || 0, null, t]])) };
  const EVENTOS = { raio: () => Raios.ja() };
  const corpo = n => { if (n === 'Terra') return { p: Espaco.terra.position, R: Config.terraR }; const bn = Profundo.buracos.find(b => b.nome === n); if (bn) return { p: bn.pos, R: bn.Rh }; const c = D.jogo.corpos.find(c => c.nome === n); if (!c) throw Error('mundo desconhecido: ' + n + '. Existem: ' + [...D.jogo.corpos, ...Profundo.buracos].map(c => c.nome).join(', ')); return { p: c.mesh.position, R: c.R }; };
  const perp = (d, a) => { const e = V(0, 1, 0).cross(d).normalize(), n = d.clone().cross(e); return e.multiplyScalar(Math.cos(a)).addScaledVector(n, Math.sin(a)); };
  // ---------- percursos: devolvem t => { p (posição), fw (nariz), up (cima), v } ----------
  const percursos = {
    // rente ao chão da Terra. u: ponto (direção a partir do centro), rumo (rad), vel (u/s), alt: altura acima do ponto mais alto por perto (aceita chaves)
    chao({ u, rumo = 0, vel = 170, alt = 120, avanco = 0, anda /* distância andada em cada instante (chaves), para acelerar e frear dentro da cena */ }, dur) {
      const R = Config.terraR, u0 = V(...u).normalize(), d = perp(u0, rumo), em = s => u0.clone().addScaledVector(d, s / R).normalize(), PA = 50, ANT = 40, H = [];
      for (let i = -ANT; i <= Math.ceil((vel * (dur + 1) + 2400) / PA); i++) { const w = em(i * PA + avanco); H.push(Math.max(0, Planetas.alturaTerra(w.x, w.y, w.z))); }
      const M = H.map((_, i) => Math.max(...H.slice(Math.max(0, i - 4), i + 9))), S = M.map((_, i) => { const w = M.slice(Math.max(0, i - 7), i + 8); return w.reduce((a, b) => a + b) / w.length; }); // teto do relevo, alisado: nunca bate no morro
      const y = s => { const x = Math.min(S.length - 1.01, Math.max(0, s / PA + ANT)), i = Math.floor(x); const f = x - i, g = k => S[Math.min(S.length - 1, Math.max(0, i + k))]; /* curva sem quina: em linha reta entre os pontos, o nariz dava um tranco a cada 50 u */ return ((1 - f) ** 3 * g(-1) + (3 * f ** 3 - 6 * f * f + 4) * g(0) + (-3 * f ** 3 + 3 * f * f + 3 * f + 1) * g(1) + f ** 3 * g(2)) / 6 + valor(alt, s / vel); }, P = s => em(s + avanco).multiplyScalar(R + y(s)).add(Espaco.terra.position);
      return t => { const s = anda ? valor(anda, t) : vel * t, p = P(s); return { p, fw: P(s + 6).sub(p).normalize(), up: em(s + avanco), v: vel }; };
    },
    // no espaço, perto de um mundo. dist: em raios, do centro (1.02 = órbita rasante, 3 = o mundo inteiro) · sol: ângulo até o Sol (0 = de frente para a luz, 1.6 = no anoitecer) · volta: de que lado · mira: 0 = nariz no horizonte, 2 = nariz no mundo · aproxima: raios por segundo
    mundo({ mundo = 'Terra', dist = 2, sol = .7, volta = .4, mira = 1.5, vel = 200, aproxima = 0 }) {
      const c = corpo(mundo), s = corpo('Sol').p.clone().sub(c.p).normalize(), d = s.clone().multiplyScalar(Math.cos(sol)).addScaledVector(perp(s, volta), Math.sin(sol)).normalize(), f = perp(d, volta + 1.2).addScaledVector(d, -mira).normalize();
      return t => ({ p: c.p.clone().addScaledVector(d, c.R * (dist - aproxima * t)).addScaledVector(f, vel * t), fw: f, up: d, v: vel });
    },
  };
  // ---------- cena ----------
  let passou = null, porta = 0; /* travessia da cena (porta) */ let C = null, B = null, ligado = false, tAnt = -1e9;
  function camera(c) {
    if (!C.aneis) { for (const a of Aneis.lista) a.m.visible = false; for (const o of Cena.scene.children) if (o.name === 'guia') o.visible = false; } if (degrau(C.pessoa || 3, B.t) === 1) return; // cabine: a câmera é a do jogo
    const { t, fw, up } = B, x = fw.clone().cross(up).normalize(), y = x.clone().cross(fw).normalize(), P = D.jogo.pos, em = a => P.clone().addScaledVector(x, a[0]).addScaledVector(y, a[1]).addScaledVector(fw, -a[2]);
    c.position.copy(em(valor(C.cam || [0, 7, 27], t))); c.up.copy(y).applyAxisAngle(fw, valor(C.giroCam || 0, t)); c.lookAt(em(valor(C.olha || [0, 0, -30], t))); c.up.set(0, 1, 0); c.fov = valor(C.fov || 62, t); c.near = C.perto || (C.percurso === 'mundo' ? 6 : 1); /* no espaço, o corte longe do olho dá precisão: sem isso o anel de Saturno serrilhava no disco */
    c.updateProjectionMatrix(); c.updateMatrixWorld(); c.matrixWorldInverse.copy(c.matrixWorld).invert(); 
    Terreno.eu.visible = Heroi.grupo.visible = !C.semNave;
  }
  const D = {
    jogo: null, // game.js entrega aqui { pos, q, corpos, vel(v), pessoa(n), cabeca(y, p) }
    passo, valor, percursos, CLIMAS, EVENTOS,
    pronto: () => typeof Menu !== 'undefined' && Menu.aberto,
    // liga o jogo e só desenha nos quadros gravados (nos outros a simulação anda sem pintar nada)
    async iniciar() {
      if (ligado) return; ligado = true; Vigia.quadro = () => {}; const r = Brilho.render, rr = Cena.ren.render.bind(Cena.ren); Cena.ren.compile = () => {};
      // porta: a câmera da cena vale já para a esfera (é ela que atravessa) e, depois da passagem, o percurso continua do outro lado
      const lug = Fenda.lugar, cruz = Fenda.cruzar; Fenda.lugar = (d, c) => { if (B && C && C.porta) camera(c); return lug(d, c); };
      Fenda.cruzar = c => { const x = cruz(c); if (x && C && C.porta && B) { passou = { de: x.de, para: x.para, g: x.giro.clone(), k: x.leva(x.de.p.clone()).sub(x.para.p) }; B.fw = B.fw.clone().applyQuaternion(passou.g); B.up = B.up.clone().applyQuaternion(passou.g); } return x; };
      const bar = Barreira.atualizar; Barreira.atualizar = m => { if (C && C.veloc) m.speed = valor(C.veloc, B ? B.t : 0); bar(m); }; // o som lê a velocidade da cena: a física mexia nela no meio do quadro e o cone de vapor piscava
      const hud = HudGL.desenhar; HudGL.desenhar = t => { if (C && C.hud) hud(t); }; // setas e avisos só com hud: true
      const bol = Bolha.atualizar; Bolha.atualizar = s => bol({ ...s, carga: -1, hiper: false }); // o piloto automático tentava entrar em dobra no meio da cena
      const cab = Cabine.atualizar; Cabine.atualizar = (dt, t, st) => { if (!(C && (C.hud || C.aneis))) st.anelOk = false; cab(dt, t, st); }; // sem a seta do próximo anel no visor da cabine
      Brilho.render = (s, c) => { if (!des) return; if (B) camera(c); r(s, c); }; Cena.ren.render = (...a) => { if (des || Cena.ren.getRenderTarget()) rr(...a); };
      document.getElementById('mComecar').click(); const sp = document.getElementById('splash'); if (sp) sp.remove(); for (let k = 0; k < 2500 && Intro.ativa(); k++) { passo(1); await new Promise(r => setTimeout(r, Telas.carregando ? 20 : 0)); } /* a tela de carregamento espera o terreno (telas.js) */ passo(180); if (Intro.ativa()) throw Error('o jogo não começou'); Debug.controle.comecar();
      { const e = document.createElement('style'); e.textContent = 'body *{visibility:hidden!important;animation:none!important;transition:none!important}canvas{display:none!important}'; document.head.append(e); } // a página não precisa aparecer: só o navegador mostrar a tela, com os painéis por cima, custava 5 vezes o desenho do quadro
    },
    // calma: true tira o balanço da turbulência
    // porta: 'Marte' abre a esfera de fenda.js 210 u à frente do ponto t = 0 e a cena atravessa; nasce: instante em que ela cresce (leva 0,9 s)
    // cena: { dur, percurso: 'chao' | 'mundo', onde: {…}, cam, olha, fov, rola, giroCam, aneis, semNave, perto, hud, pessoa, cabeca, clima, passaros (false: céu sem bandos), eventos }
    cena(o) { if (!percursos[o.percurso]) throw Error('percurso: ' + Object.keys(percursos).join(' | ')); for (const v of ehChave(o.eventos) ? [] : o.eventos || []) if (!v.js && !EVENTOS[v.faz]) throw Error('evento: ' + Object.keys(EVENTOS).join(' | ') + ' ou js'); if (typeof Bots !== 'undefined') Bots.ausentes(!o.aneis); /* sem rivais nem os anéis deles */ D.semProt = !o.protecao; C = { ...o, f: percursos[o.percurso](o.onde, o.dur) }; if (!o.aneis) { Aneis.limpar(); Aneis.recuperar = Aneis.reiniciar = () => {}; } /* só escondidos, a nave ainda os pegava: um tranco e uma faísca sem motivo (cada cena abre uma página nova) */ B = null; tAnt = -1e9; passou = null; porta = 0; Fenda.fechar(true); D.quadro(0); },
    // põe a nave no instante t da cena; foto = true desenha e devolve o JPEG
    quadro(t, foto, dt = 1000 / 30) {
      const o = C.f(t); if (passou) { const m = passou; o.p.sub(m.de.p).applyQuaternion(m.g).add(m.k).add(m.para.p); o.fw = o.fw.clone().applyQuaternion(m.g); o.up = o.up.clone().applyQuaternion(m.g); } if (C.porta && ++porta === 4 && !D.jogo.portal(C.porta)) throw Error('porta: mundo desconhecido'); if (C.nasce !== undefined && t >= C.nasce && tAnt < C.nasce && tAnt > -2) Fenda.bocas[0].k = 0; const v = C.veloc ? valor(C.veloc, t) : Math.min(o.v, 68), q = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().lookAt(V(), o.fw, o.up)); B = { t, ...o }; // acima de 68 u/s o jogo acende o fogo da reentrada
      D.jogo.q.copy(q.multiply(new THREE.Quaternion().setFromAxisAngle(V(0, 0, 1), valor(C.rola || 0, t)))); D.jogo.pos.copy(o.p).addScaledVector(o.fw, -v * dt / 1000); D.jogo.vel(C.veloc ? valor(C.veloc, t) : v); Pouso.e.trem = Pouso.e.boia = 0;
      D.jogo.pessoa(degrau(C.pessoa || 3, t)); if (C.cabeca) D.jogo.cabeca(...valor(C.cabeca, t)); { const k = CLIMAS[degrau(C.clima || 'natural', t)]; if (!k) throw Error('clima: ' + Object.keys(CLIMAS).join(' | ')); Espaco.forcarClima(...k); } if (C.passaros === false) for (const b of Vida.bandos || []) if (!b.vivo) b.espera = 1e9;
      for (const v of C.eventos || []) if (v.t > tAnt && v.t <= t) { if (v.js) (0, eval)(v.js); else EVENTOS[v.faz](); } tAnt = t;
      if (!C.aneis && Aneis.lista.length) Aneis.limpar(); /* trava: cena sem anéis nunca tem um para pegar */ if (C.calma) D.jogo.calma(); des = !!foto; passo(1, dt); des = false; return foto ? Cena.ren.domElement.toDataURL('image/jpeg', .95) : null;
    },
    // MÚSICA DOS ANÉIS (e outros sons do jogo) desenhada fora do tempo real. eventos: [{ t, som: 'anel' | 'warpIn' | …, args: [] }]. Devolve WAV em base64. Usar numa página só para isso, sem iniciar()
    async musica(dur, eventos, taxa = 48000) {
      const ctx = new OfflineAudioContext(2, Math.ceil(dur * taxa), taxa), por = new Map(); window.__criarAudioCtx = () => ctx;
      const toca = l => { for (const e of l) { if (!AudioFX[e.som]) throw Error('som desconhecido: ' + e.som); AudioFX[e.som](...(e.args || [])); } };
      for (const e of eventos) { const k = Math.floor(Math.max(0, e.t) * taxa / 128) * 128 / taxa; if (!por.has(k)) por.set(k, []); por.get(k).push(e); }
      for (const [k, l] of por) if (k > 0 && k < dur) ctx.suspend(k).then(() => { try { toca(l); } finally { ctx.resume(); } }); if (por.has(0)) toca(por.get(0));
      const b = await ctx.startRendering(), n = b.length, L = b.getChannelData(0), Rr = b.getChannelData(1), w = new DataView(new ArrayBuffer(44 + n * 4)), tx = (o, s) => { for (let i = 0; i < s.length; i++) w.setUint8(o + i, s.charCodeAt(i)); };
      tx(0, 'RIFF'); w.setUint32(4, 36 + n * 4, true); tx(8, 'WAVEfmt '); w.setUint32(16, 16, true); w.setUint16(20, 1, true); w.setUint16(22, 2, true); w.setUint32(24, taxa, true); w.setUint32(28, taxa * 4, true); w.setUint16(32, 4, true); w.setUint16(34, 16, true); tx(36, 'data'); w.setUint32(40, n * 4, true);
      let pico = 0; for (let i = 0; i < n; i++) for (const [c, k] of [[L, 0], [Rr, 2]]) { const s = Math.max(-1, Math.min(1, c[i])); pico = Math.max(pico, Math.abs(s)); w.setInt16(44 + i * 4 + k, s * 32767, true); }
      const u = new Uint8Array(w.buffer); let s = ''; for (let i = 0; i < u.length; i += 32768) s += String.fromCharCode(...u.subarray(i, i + 32768)); return { wav: btoa(s), pico };
    },
  };
  return D;
})();
