'use strict';
/* ============================================================
   MÓDULO: Oficina — o que cada pintura da nave pede para ser liberada (a tela é do Estudio; a tinta, do Heroi).
   Cada feito guarda o maior número já alcançado em 'elyFeitos': fica para sempre, mesmo começando um jogo novo.
   Item sem regra e sem preço é livre desde o começo. O que está preso também pode ser comprado com o saldo de anéis (carteira.js).
   ============================================================ */
const Oficina = (() => {
  const SOLAR = ['Mercúrio', 'Vênus', 'Marte', 'Júpiter', 'Saturno', 'Urano', 'Netuno', 'Plutão'], DADOS = ['Terra', 'Lua', 'Sol'];
  // id da cor ou do acabamento: [feito, quanto, o que o jogador precisa fazer]
  const REGRAS = {
    laranja: ['aneis', 25, 'recorde de 25 anéis'], rosa: ['aneis', 50, 'recorde de 50 anéis'], ouro: ['aneis', 100, 'recorde de 100 anéis'], metalica: ['aneis', 15, 'recorde de 15 anéis'],
    verde: ['mundos', 3, 'descubra 3 lugares'], perolada: ['mundos', 6, 'descubra 6 lugares'],
    ferrugem: ['marte', 1, 'descubra Marte'], netuno: ['netuno', 1, 'descubra Netuno'], roxo: ['solar', SOLAR.length, 'descubra os 8 planetas em volta do Sol'],
    turquesa: ['mar', 1, 'mergulhe no mar'], escovada: ['lua', 1, 'pouse na Lua'], carbono: ['tunel', 1, 'atravesse o túnel de Plutão'],
    camuflada: ['semente', 1, 'crie um mundo com a Semente'], magma: ['laser', 1, 'exploda um mundo com o laser'], cromada: ['buraco', 1, 'abra um buraco negro: esfera numa estrela ou num gigante'],
  };
  // em anéis; sem regra acima, só comprando
  const PRECO = { laranja: 120, metalica: 150, verde: 150, bordo: 180, duna: 180, rosa: 200, turquesa: 200, escovada: 250, ferrugem: 250, ciano: 250, perolada: 300, netuno: 300, neon: 350, carbono: 400, roxo: 450, ouro: 500, camuflada: 500, magma: 900, cromada: 1200 };
  let F = {}; try { F = JSON.parse(localStorage.getItem('elyFeitos')) || {}; } catch (_) {}
  const tem = k => +F[k] || 0, livre = id => { const r = REGRAS[id]; return Carteira.tem(id) || (r ? tem(r[0]) >= r[1] : !PRECO[id]); };
  // texto do que falta; com contagem quando o feito tem mais de um passo
  const falta = id => { if (livre(id)) return ''; if (!REGRAS[id]) return 'só na loja'; const [k, n, t] = REGRAS[id]; return t + (n > 1 ? ' (' + Math.min(n, tem(k)) + '/' + n + ')' : ''); };
  const nomes = {}; for (const [id, n] of Heroi.CORES.concat(Heroi.ACABAMENTOS)) nomes[id] = n;
  let novos = [], tAviso = 0;
  function marcar(k, n = 1) {
    if (!(n > tem(k))) return; const antes = Object.keys(REGRAS).filter(id => REGRAS[id][0] === k && !livre(id)); F[k] = n; try { localStorage.setItem('elyFeitos', JSON.stringify(F)); } catch (_) {}
    for (const id of antes) if (livre(id)) { novos.push(nomes[id]); tAviso = 4; } // espera o aviso do próprio feito sair da tela
  }
  // de tempos em tempos: o que já é contado pelo jogo (recorde e mapa)
  function ver(dt, st) {
    marcar('aneis', st.best); const f = st.mapa; marcar('mundos', f.filter(n => !DADOS.includes(n)).length); marcar('solar', SOLAR.filter(n => f.includes(n)).length); if (f.includes('Marte')) marcar('marte'); if (f.includes('Netuno')) marcar('netuno');
    if (novos.length && (tAviso -= dt) <= 0) { Boosts.mostrar(novos.length > 1 ? novos.length + ' pinturas liberadas na ABSOCORP' : 'pintura liberada na ABSOCORP · ' + novos[0]); novos = []; }
  }
  return { REGRAS, preco: id => livre(id) ? 0 : PRECO[id] || 0, comprar: id => Carteira.comprar(id, PRECO[id] || 0), tem, livre, falta, marcar, ver };
})();
