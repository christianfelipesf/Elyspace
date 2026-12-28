'use strict';
/* ============================================================
   MÓDULO: Cargas — entregas sorteadas: buscar num lugar e levar a outro. Quanto mais longe, mais anéis paga.
   Lugares: 'porto' (aeroporto da Terra: parar perto dele), 'mundo' (pousar em qualquer ponto) e 'plat' (plataforma de petróleo: passar rente, a carga é solta no ar).
   Uma por vez, e nunca junto com uma missão da campanha. Batida estraga a carga e baixa o pagamento, até a metade. Sem relógio e sem limite de área.
   Quem desenha a seta, a coluna de luz e o painel é missoes.js (entregando); aqui só há regra e sorteio.
   ============================================================ */
const Cargas = (() => {
  const V = () => new THREE.Vector3(), RP = 900, SOLIDOS = ['Lua', 'Mercúrio', 'Vênus', 'Marte', 'Ceres', 'Plutão', 'Éris'], COISAS = ['peças de motor', 'remédios', 'sementes', 'água potável', 'baterias', 'ferramentas', 'correio', 'combustível', 'instrumentos', 'comida fresca'];
  const NOMES = ['Vale Claro', 'Serra Fria', 'Campo Largo', 'Porto Alva', 'Pedra Branca', 'Rio Manso', 'Monte Azul', 'Lagoa Funda', 'Terra Nova', 'Boa Vista', 'Ponta Grossa', 'Barra Velha', 'Alto Verde', 'Três Pontes', 'Mirante', 'Santa Aurora', 'Várzea', 'Cabo Norte', 'Ilha Longa', 'Poço Seco', 'Nova Esperança', 'Cruzeiro', 'Ribeira', 'Farol'];
  let ac = null, lista = [], at = null, S = null, aviso = 0; const p = V(), a = V(), b = V(), alvoV = V();
  const corpo = m => ac.corpos.find(c => c.nome === m && !c.morre) || null, h = d => Math.abs(Math.round(d[0] * 7919e2) * 31 + Math.round(d[2] * 6151e2) * 17);
  const porto = d => ({ t: 'porto', m: 'Terra', d: [d[0], d[1], d[2]], n: NOMES[h(d) % NOMES.length] }), mundo = m => ({ t: 'mundo', m, n: m });
  const R = () => ac.terra.R, arco = (x, y) => a.fromArray(x).angleTo(b.fromArray(y)) * R();
  const pos = (l, o) => { const c = corpo(l.m); if (!c) return null; o.copy(c.mesh.position); return l.d ? o.addScaledVector(a.fromArray(l.d), c.R + (l.h || 0)) : o; };
  function portoLonge(d, dist) { // um aeroporto a mais ou menos esta distância, em qualquer direção
    for (let k = 0; k < 6; k++) { a.fromArray(d); b.set(Math.random() - .5, Math.random() - .5, Math.random() - .5).cross(a).normalize(); const an = dist * (.8 + Math.random() * .4) / R(); a.multiplyScalar(Math.cos(an)).addScaledVector(b, Math.sin(an)).normalize(); if (Math.abs(a.y) > .85) continue; const q = Planetas.portoPerto(a.x, a.y, a.z); if (q && arco(q.d, d) > 3000) return porto(q.d); } return null; }
  function plataforma(d) { // a mesma grade que veiculos.js desenha
    const [x, y, z] = d, A = Math.abs(x), B = Math.abs(y), C = Math.abs(z), q = A >= B && A >= C ? 0 : B >= C ? 1 : 2, f = q * 2 + ((q === 0 ? x : q === 1 ? y : z) > 0 ? 0 : 1), L = 7000, i0 = Math.floor((q === 0 ? y : q === 1 ? z : x) * R() / L), j0 = Math.floor((q === 0 ? z : q === 1 ? x : y) * R() / L), l = [];
    Veiculos.cota(160); for (let r = 1; r < 11 && l.length < 3; r++) for (let i = -r; i <= r; i++) for (let j = -r; j <= r; j++) { if (Math.max(Math.abs(i), Math.abs(j)) !== r) continue; const o = Veiculos.altoMar(f, L, i0 + i, j0 + j, 0, .34); if (o) l.push(o); }
    if (!l.length) return null; const o = l[Math.random() * l.length | 0]; return { t: 'plat', m: 'Terra', d: [o.u.x, o.u.y, o.u.z], h: 40, n: 'Plataforma P-' + (10 + o.h % 90) }; }
  function nova(A, B) {
    if (!A || !B) return null; const pa = pos(A, V()), pb = pos(B, V()); if (!pa || !pb) return null; const longe = A.m !== B.m, dist = longe ? pa.distanceTo(pb) : arco(A.d, B.d), lua = ac.terra.R * 60;
    const paga = longe ? 100 + 22 * Math.log2(1 + dist / lua) : Math.min(160, 12 + 6 * Math.sqrt(dist / Config.kmU)); return { c: COISAS[Math.random() * COISAS.length | 0], A, B, dist, paga: Math.round(paga / 5) * 5 };
  }
  function sortear() { // perto, média, longe (ou plataforma) e outro mundo, a partir de onde a nave está
    lista = []; if (!S) return; const P = S.P, vivos = SOLIDOS.filter(corpo), aqui = P && SOLIDOS.includes(P.nome) && !P.morre && S.alt < P.R ? P.nome : '', T = corpo('Terra'), junta = o => { if (o) lista.push(o); }, sorte = l => l[Math.random() * l.length | 0];
    if (T) { p.copy(S.pos).sub(T.mesh.position).normalize(); const q = Planetas.portoPerto(p.x, p.y, p.z).d, O = porto(q); if (aqui) junta(nova(mundo(aqui), O)); for (const d of aqui ? [45000] : [9000, 45000, 260000]) junta(nova(O, portoLonge(q, d))); const pl = !aqui && plataforma(q); if (pl) junta(nova(O, pl)); if (!aqui) { junta(nova(O, corpo('Lua') && Math.random() < .5 ? mundo('Lua') : mundo(sorte(vivos)))); } }
    const o = vivos.filter(m => m !== aqui); if (o.length) junta(nova(aqui ? mundo(aqui) : null, mundo(sorte(o)))); lista.sort((x, y) => x.paga - y.paga);
  }
  let ondeS = null; function ofertas() { if (S && S.P && (!lista.length || !ondeS || ondeS.P !== S.P || a.copy(S.pos).sub(S.P.mesh.position).distanceTo(ondeS.p) > 6000)) { sortear(); ondeS = { P: S.P, p: V().copy(S.pos).sub(S.P.mesh.position) }; } return lista; }
  const fim = () => { at = null; lista = []; ac.guardar(); };
  const alvo = () => at && (at.tem ? at.B : at.A), paga = () => Math.max(1, Math.round(at.paga * at.est));
  const dist = u => { const k = u / Config.kmU; return k < 10 ? k.toFixed(1).replace('.', ',') + ' km' : k < 1000 ? Math.round(k) + ' km' : k < 1e6 ? Math.round(k / 1000) + ' mil km' : Math.round(k / 1e6) + ' milhões de km'; };
  // devolve o que mostrar: { c, d (direção no mundo ou null), p (onde fica), linha }
  const saida = { c: null, d: null, p: alvoV, linha: null, raio: RP };
  function quadro(s) {
    const l = alvo(), c = corpo(l.m); if (!c || !corpo(at.B.m)) { Boosts.mostrar('carga cancelada · o destino não existe mais'); fim(); return null; }
    pos(l, alvoV); const la = s.P === c && !s.hiper && !s.cena, perto = l.t === 'mundo' ? la : la && alvoV.distanceTo(s.pos) < (l.t === 'plat' ? 260 : RP + 200), chegou = perto && (l.t === 'plat' ? !s.noChao : s.solo && s.parada);
    if (chegou && s.dt > 0) { if (!at.tem) { at.tem = true; AudioFX.encaixe && AudioFX.encaixe(1, true); Boosts.mostrar('carga a bordo · leve até ' + at.B.n); ac.guardar(); } else { const v = paga(); Carteira.ganhar(v); AudioFX.nivel(); Boosts.mostrar('carga entregue · +' + v + ' anéis'); ac.vibra([40, 60, 120]); fim(); return null; } }
    const q = alvo(); saida.nome = q.n; saida.c = c; saida.d = q === l && l.d ? l.d : null; const d = s.pos.distanceTo(alvoV) - (l.d ? 0 : c.R);
    saida.linha = [(at.tem ? 'Entregar: ' : 'Buscar: ') + at.c, q !== l ? q.n : l.n + ' · ' + (perto ? l.t === 'plat' ? 'passe rente para soltar' : s.noChao ? 'pare a nave' : l.t === 'mundo' ? 'pouse em qualquer lugar' : 'pouse aqui' : dist(Math.max(0, d)))]; return saida;
  }
  return { ligar(o) { ac = o; }, ver(s) { S = s; }, quadro, ofertas, dist, porto, get ativa() { return at; }, get paga() { return at ? paga() : 0; }, outras() { lista = []; return ofertas(); },
    aceitar(o) { if (at) return; at = { c: o.c, A: o.A, B: o.B, paga: o.paga, dist: o.dist, tem: false, est: 1 }; lista = []; ac.guardar(); },
    cancelar() { if (!at) return; Boosts.mostrar('carga cancelada'); fim(); },
    bateu() { if (!at || !at.tem || at.est <= .5) return; at.est = Math.max(.5, at.est - .1); Boosts.mostrar('carga danificada · vale ' + paga() + ' anéis'); },
    guardar: () => at, carregar(o) { at = null; lista = []; const ok = l => l && typeof l.n === 'string' && typeof l.m === 'string' && ['porto', 'mundo', 'plat'].includes(l.t) && (l.t === 'mundo' || Array.isArray(l.d) && l.d.length === 3 && l.d.every(Number.isFinite)); if (o && ok(o.A) && ok(o.B) && o.paga > 0 && typeof o.c === 'string') at = { c: o.c, A: o.A, B: o.B, paga: Math.min(600, +o.paga), dist: +o.dist || 0, tem: !!o.tem, est: Utils.clamp(+o.est || 1, .5, 1) }; } };
})();
