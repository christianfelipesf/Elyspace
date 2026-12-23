'use strict';
/* ============================================================
   MÓDULO: Boosts — a cada 5 anéis, um poder aleatório
   ============================================================ */
const Boosts = (() => {
  const elBanner = document.getElementById('boost'), elFx = document.getElementById('fx'),
    elProg = document.getElementById('prog'), elLvl = document.getElementById('lvl'); let ultP = '', ultL = -1;
  const PODERES = [
    { id: 'nitro', nome: 'NITRO DE VELOCIDADE', desc: '+velocidade por 8s', dur: 8 },
    { id: 'turbo', nome: 'TURBO INFINITO', desc: 'foguete solto por 6s', dur: 6 },
    { id: 'ima', nome: 'ÍMÃ DE ANÉIS', desc: 'anéis maiores por 12s', dur: 12 },
    { id: 'escudo', nome: 'ESCUDO', desc: 'protege de 1 batida', dur: 20 },
    { id: 'x2', nome: 'ANÉIS EM DOBRO', desc: 'próximos 5 valem 2', dur: 0 },
    { id: 'leve', nome: 'ASAS LEVES', desc: 'sobe fácil por 10s', dur: 10 },
  ];
  const ativos = []; // {id, nome, resto}
  let contaX2 = 0, escudo = false, bannerT = null;
  function tem(id) { return ativos.some(a => a.id === id); }
  function mostrar(texto) {
    elBanner.textContent = Mapa.txt(texto); // mundo não mapeado: nome embaralhado
    elBanner.classList.add('show');
    clearTimeout(bannerT);
    bannerT = setTimeout(() => elBanner.classList.remove('show'), 2600);
  }
  function sortear() {
    const p = PODERES[Math.floor(Math.random() * PODERES.length)];
    if (p.id === 'x2') contaX2 += 5;
    else if (p.id === 'escudo') escudo = true;
    else if (!tem(p.id)) ativos.push({ id: p.id, nome: p.nome, resto: p.dur });
    else ativos.find(a => a.id === p.id).resto = p.dur; // renova
    AudioFX.boost();
    mostrar(p.nome.toLowerCase() + ' — ' + p.desc);
    return p;
  }
  function usarX2() { if (contaX2 > 0) { contaX2--; return 2; } return 1; }
  function consumirEscudo() {
    if (!escudo) return false;
    escudo = false;
    const i = ativos.findIndex(a => a.id === 'escudo');
    if (i >= 0) ativos.splice(i, 1);
    desenhar(0);
    return true;
  }
  function atualizar(dt, aneis) {
    for (let i = ativos.length - 1; i >= 0; i--) {
      ativos[i].resto -= dt;
      if (ativos[i].resto <= 0 && ativos[i].id !== 'escudo') ativos.splice(i, 1);
    }
    const ei = ativos.findIndex(a => a.id === 'escudo');
    if (ei >= 0 && !escudo) ativos.splice(ei, 1);
    desenhar(aneis);
  }
  function desenhar(aneis) {
    const faltam = aneis === 0 ? Config.aneisParaBoost : (Config.aneisParaBoost - aneis % Config.aneisParaBoost) % Config.aneisParaBoost;
    const tp = faltam === 0 ? 'boost...' : '+' + faltam + ' para boost', lv = 1 + Math.floor(aneis / 10); if (tp === ultP && lv === ultL) return; ultP = tp; ultL = lv; // só mexe no HTML quando muda
    elProg.textContent = tp;
    if (elLvl) elLvl.textContent = lv;
    elFx.textContent = ativos.map(a =>
      a.nome.toLowerCase() + (a.resto > 0 && a.id !== 'escudo' ? ' ' + Math.ceil(a.resto) + 's' : '')).join(' · ')
      + (contaX2 > 0 ? (ativos.length ? ' · ' : '') + 'x2 ×' + contaX2 : '');
  }
  return { sortear, tem, usarX2, consumirEscudo, atualizar, mostrar, temEscudo: () => escudo };
})();
