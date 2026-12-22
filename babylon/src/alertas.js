// Painel de alertas único (porte de js/game.js): radiação, turbulência e perigo geral, com texto e nível (verde/âmbar/vermelho).
import { C } from './config.js';
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
const STORM = { 'Júpiter': 1, Netuno: 1, 'Vênus': .8, Urano: .6, Saturno: .5, Marte: .55, Sol: .7, Terra: .12 };
export function criarAlertas() {
  const el = document.getElementById('alerta'), borda = document.getElementById('borda');
  let sm = 0, smT = 0, nivelAnt = 0;
  return {
    estado: { bruto: 0, calor: 0, rad: 0, turb: 0, nivel: 0 },
    // alvos: lista de corpos · pos: nave (dupla) · vel · nearest/nearAlt: corpo mais próximo
    atualizar(dt, alvos, pos, vel, nearest, nearAlt, onNivel, x) { // x: { rho, mergulho, chuva, vento, boost, hiper, sunHeat }
      let rad = 0;
      for (const b of alvos) {
        if (b.nome === 'Sol' || b.estrela) { const d = Math.hypot(pos.x - b.p.x, pos.y - b.p.y, pos.z - b.p.z); rad = Math.max(rad, clamp(1 - (d - b.R) / (b.R * .1), 0, 1)); }
        else if (b.nome === 'Pulsar da Garra' || b.nome === 'Buraco Negro Ouroboros') { const d = Math.hypot(pos.x - b.p.x, pos.y - b.p.y, pos.z - b.p.z); const alc = b.nome[0] === 'P' ? 8e7 : 4e5; rad = Math.max(rad, clamp(1 - d / alc, 0, 1)); }
      }
      // turbulência e calor de reentrada: mesmas contas do original
      const ar = Math.min(1, x.rho * 1.3) * clamp(vel / 110, .15, 1.3), rho0 = nearest.fis ? nearest.fis.rho0 : 0, calor = x.hiper ? 0 : clamp(x.rho * 1.8 * clamp((vel - 70) / 70, 0, 1) * (x.mergulho ? 1.5 : .5), 0, 1);
      let turb = ar * ((STORM[nearest.nome] ?? (rho0 > 0 ? .3 : 0)) * .9 + .1) + x.chuva * .35 * ar + x.vento * .45 * ar; if (nearest.centro && nearAlt < 160) turb += clamp(1 - nearAlt / 160, 0, 1) * .22 * Math.min(1, vel / 60); turb += calor * .65 + x.sunHeat * .5 + (x.boost ? .08 : 0); turb = x.hiper ? .1 : clamp(turb, 0, 1); if (x.hiper) rad = 0; this.estado.calor = calor;
      this.estado.bruto = rad; rad *= 1 - .6 * (x.prot || 0); // o campo de proteção segura parte da radiação
      sm += (rad - sm) * Math.min(1, 3 * dt); smT += (turb - smT) * Math.min(1, 2.2 * dt);
      const nivel = sm > .5 || smT > .7 || calor > .6 ? 2 : sm > .12 || smT > .35 || calor > .25 ? 1 : 0;
      if (nivel !== nivelAnt) { if (nivel > nivelAnt && onNivel) onNivel(nivel); nivelAnt = nivel; }
      this.estado.rad = sm; this.estado.turb = smT; this.estado.nivel = nivel;
      const txt = nivel === 0 ? 'SISTEMAS NORMAIS' : (calor > smT && calor > sm ? 'CALOR ' + Math.round(calor * 100) + '%' : sm >= smT ? 'RADIAÇÃO ' + Math.round(sm * 100) + '%' : 'TURBULÊNCIA ' + Math.round(smT * 100) + '%');
      el.textContent = (nivel === 2 ? '⚠ PERIGO · ' : nivel === 1 ? '▲ ATENÇÃO · ' : '● ') + txt;
      el.className = 'n' + nivel; borda.style.opacity = nivel === 2 ? .35 + .25 * Math.sin(performance.now() / 120) : nivel === 1 ? .12 : 0;
    },
    // tremor da câmera (u): turbulência + radiação + empuxo forte
    tremor(emp) { return Math.min(1.6, Math.max(0, this.estado.turb - .3) * .5 + this.estado.rad * .8 + emp * .02); },
  };
}
