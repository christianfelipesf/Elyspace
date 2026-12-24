'use strict';
/* ============================================================
   MÓDULO: Conquistas — o que o jogador já viveu. Guardadas em 'elyConquistas'; valem para todas as partidas.
   ver(st) olha o jogo a cada 2 s; marcar(id) é chamado por quem sabe que aconteceu. Secreta: só mostra o nome depois de conseguida.
   ============================================================ */
const Conquistas = (() => {
  const F = k => Oficina.tem(k);
  // id: [nome, como se consegue, teste(st) ou null (só por marcar), secreta]
  const LISTA = {
    anel1: ['Primeiro anel', 'atravesse um anel', s => s.best >= 1], anel25: ['Mão firme', 'recorde de 25 anéis', s => s.best >= 25], anel100: ['Cem anéis', 'recorde de 100 anéis', s => s.best >= 100], combo: ['Sem errar', 'combo de 10 anéis', s => s.combo >= 10],
    dobra: ['Mais rápido que a luz', 'entre na dobra', s => s.hiper], portal: ['Atalho', 'atravesse um portal'],
    mundo1: ['Primeiro nome', 'descubra um lugar', () => F('mundos') >= 1], mundo10: ['Dez nomes', 'descubra 10 lugares', () => F('mundos') >= 10], solar: ['Vizinhança', 'descubra os 8 planetas em volta do Sol', () => F('solar') >= 8], mapa: ['Mapa completo', 'descubra todos os lugares', s => s.completo],
    lua: ['Pequeno passo', 'pouse na Lua', () => F('lua')], pousos: ['Pé na estrada', 'pouse em 5 mundos diferentes', s => s.pousos >= 5], mar: ['Fundo do mar', 'mergulhe no mar', () => F('mar')], tunel: ['Por dentro do gelo', 'atravesse o túnel de Plutão', () => F('tunel')],
    vento: ['No olho do furacão', 'entre num furacão', () => Furacao.estado.k > .5], cabine: ['Piloto de verdade', 'voe 5 minutos na cabine', s => s.cabine >= 300], calma: ['Só olhando', 'pare e admire a paisagem', () => document.body.classList.contains('calmo')],
    doca: ['Porto seguro', 'encaixe na doca da ABSOCORP', () => Orbita.presa], cor: ['Cor própria', 'pinte a nave'], foto: ['Cartão-postal', 'tire uma foto'],
    semente: ['Criador', 'crie um mundo com a Semente', () => F('semente')], laser: ['Destruidor', 'exploda um mundo com o laser', () => F('laser')], buraco: ['Sem volta', 'abra um buraco negro', () => F('buraco')],
    uni: ['Outro lugar', 'atravesse um buraco de minhoca', s => s.uni], casa: ['De volta para casa', 'volte de outro universo'],
    cem: ['Batalha antiga', 'descubra o Cemitério de Naves', s => s.mapa.includes('Cemitério de Naves'), 1], rel1: ['Alguém passou aqui', 'encontre uma relíquia', () => Miudezas.est.achados.length >= 1, 1], rel3: ['Colecionador', 'encontre 3 relíquias', () => Miudezas.est.achados.length >= 3, 1],
    vigia: ['Eu também te vejo', 'encare quem te segue', () => { const o = Observador._.S; return o.fase === 3 && o.olhado > .5; }, 1], missao1: ['Primeira entrega', 'conclua uma missão'], missao7: ['Meio caminho', 'conclua sete missões'], campanha: ['Além do horizonte', 'conclua a última missão', null, 1], fim: ['Mapeador nº 4418', 'termine o mapa', null, 1],
  };
  let D = { ok: {}, pousos: [], cabine: 0 }; try { D = Object.assign(D, JSON.parse(localStorage.getItem('elyConquistas'))); } catch (_) {}
  const salvar = () => { try { localStorage.setItem('elyConquistas', JSON.stringify(D)); } catch (_) {} }; let fila = [], fora = false;
  function marcar(id) { if (D.ok[id] || !LISTA[id]) return; D.ok[id] = Date.now(); salvar(); fila.push(LISTA[id][0]); }
  function ver(st) { // st: { best, combo, hiper, mapa, completo, uni, fp, solo, corpo, dt }
    if (st.fp) { D.cabine += st.dt; if (D.cabine < 320 && D.cabine % 30 < st.dt) salvar(); } if (st.solo && st.corpo && !st.uni && D.pousos.length < 5 && !D.pousos.includes(st.corpo)) { D.pousos.push(st.corpo); salvar(); }
    if (fora && !st.uni) marcar('casa'); fora = !!st.uni; st.pousos = D.pousos.length; st.cabine = D.cabine;
    for (const id in LISTA) { const f = LISTA[id][2]; if (f && !D.ok[id]) { let v = false; try { v = f(st); } catch (_) {} if (v) marcar(id); } }
    if (fila.length) { Boosts.mostrar(fila.length > 2 ? fila.length + ' conquistas novas' : '★ ' + fila[0]); if (fila.length > 2) fila = []; else fila.shift(); AudioFX.nivel(); }
  }
  return { LISTA, marcar, ver, tem: id => D.ok[id] || 0, get feitas() { return Object.keys(LISTA).filter(i => D.ok[i]).length; }, get total() { return Object.keys(LISTA).length; } };
})();
