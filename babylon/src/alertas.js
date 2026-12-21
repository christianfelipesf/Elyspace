// Painel de alertas único (porte de js/game.js): radiação, turbulência e perigo geral, com texto e nível (verde/âmbar/vermelho).
import { C } from './config.js';
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
export function criarAlertas() {
  const el = document.getElementById('alerta'), borda = document.getElementById('borda');
  let sm = 0, smT = 0, nivelAnt = 0;
  return {
    estado: { rad: 0, turb: 0, nivel: 0 },
    // alvos: lista de corpos · pos: nave (dupla) · vel · nearest/nearAlt: corpo mais próximo
    atualizar(dt, alvos, pos, vel, nearest, nearAlt, onNivel) {
      let rad = 0;
      for (const b of alvos) {
        if (b.nome === 'Sol' || b.estrela) { const d = Math.hypot(pos.x - b.p.x, pos.y - b.p.y, pos.z - b.p.z); rad = Math.max(rad, clamp(1 - (d - b.R) / (b.R * 5), 0, 1)); }
        else if (b.nome === 'Pulsar da Garra' || b.nome === 'Buraco Negro Ouroboros') { const d = Math.hypot(pos.x - b.p.x, pos.y - b.p.y, pos.z - b.p.z); const alc = b.nome[0] === 'P' ? 8e7 : 4e5; rad = Math.max(rad, clamp(1 - d / alc, 0, 1)); }
      }
      let turb = 0; if (nearest.atm) { const a = nearest.atm[0] * .6; if (nearAlt < a) turb = clamp((vel - 250) / 600, 0, 1) * (1 - Math.max(0, nearAlt) / a) * nearest.atm[1]; }
      if (nearest.tipo === 2 && !nearest.deep && !nearest.atm && nearAlt < nearest.R * .5) turb = Math.max(turb, clamp(1 - Math.max(0, nearAlt) / (nearest.R * .5), 0, 1) * .9); // tempestades dos gigantes gasosos
      sm += (rad - sm) * Math.min(1, 3 * dt); smT += (turb - smT) * Math.min(1, 3 * dt);
      const pior = Math.max(sm, smT), nivel = pior > .6 ? 2 : pior > .25 ? 1 : 0;
      if (nivel !== nivelAnt) { if (nivel > nivelAnt && onNivel) onNivel(nivel); nivelAnt = nivel; }
      this.estado.rad = sm; this.estado.turb = smT; this.estado.nivel = nivel;
      const txt = nivel === 0 ? 'NORMAL' : (sm >= smT ? 'RADIAÇÃO ' + Math.round(sm * 100) + '%' : 'TURBULÊNCIA ' + Math.round(smT * 100) + '%');
      el.textContent = (nivel === 2 ? '⚠ PERIGO · ' : nivel === 1 ? '▲ ATENÇÃO · ' : '● ') + txt;
      el.className = 'n' + nivel; borda.style.opacity = nivel === 2 ? .35 + .25 * Math.sin(performance.now() / 120) : nivel === 1 ? .12 : 0;
    },
    // tremor da câmera (u): turbulência + radiação + empuxo forte
    tremor(emp) { return Math.min(1.6, this.estado.turb * 1.4 + this.estado.rad * .8 + emp * .06); },
  };
}
