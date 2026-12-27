'use strict';
/* ============================================================
   MÓDULO: Carteira — os anéis que o jogador tem para gastar. Fica em 'elyCarteira', fora da partida: começar de novo ou perder o tempo não tira nada.
   Entra: anel atravessado pelo jogador (o piloto automático não ganha), carga entregue e missão cumprida. Sai: pintura comprada (oficina.js).
   ============================================================ */
const Carteira = (() => {
  const LS = 'elyCarteira', el = document.getElementById('saldo'); let d = null, tudo = false;
  try { d = JSON.parse(localStorage.getItem(LS)); } catch (_) {}
  if (!d || !Number.isFinite(d.s) || !Array.isArray(d.c)) { let r = 0; try { r = +localStorage.getItem('elytraBest') || 0; } catch (_) {} d = { s: Math.max(0, Math.floor(r)), c: [] }; } // quem já jogava começa com o recorde no bolso
  const mostrar = () => { if (el) el.textContent = d.s; }, gravar = () => { mostrar(); if (!tudo) try { localStorage.setItem(LS, JSON.stringify(d)); } catch (_) {} };
  mostrar();
  return { get saldo() { return d.s; }, get tudo() { return tudo; }, liberar() { tudo = true; }, // com tudo liberado nada é gravado
    ganhar(n) { if (n > 0) { d.s += Math.round(n); gravar(); } }, tem: id => tudo || d.c.includes(id),
    comprar(id, preco) { if (d.c.includes(id)) return true; if (d.s < preco) return false; d.s -= preco; d.c.push(id); gravar(); return true; } };
})();
