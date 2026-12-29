'use strict';
/* ============================================================
   MÓDULO: Esteira — as nuvens reagem a quem passa por elas (a nave do jogador, aviões, naves dos bots e a visitante)
   A nave abre um túnel estreito. Atrás dela o ar gira, desce e se mistura com ar seco: o sulco alarga, afunda, vai com o vento e se fecha em ~11 s.
   Quem passa devagar quase não abre nada. A trilha do jogador guarda a curva; a dos outros é um trecho reto (eles voam reto).
   Nuvens volumétricas: a densidade some dentro do sulco (nuvens.js). Bolotas (nuvperto.js): são empurradas para os lados.
   uEsA/uEsB: pontas do trecho a partir da câmera, nos eixos do mundo; w = idade (0 nova … 1 desfeita) · uEvA/uEvB: o mesmo, nos eixos da câmera
   ============================================================ */
const Esteira = (() => {
  const N = Cena.lite ? 6 : 10, PJ = Cena.lite ? 4 : 6, VIDA = 11, ALC = 5000, V4 = () => Array.from({ length: N }, () => new THREE.Vector4()), V = () => new THREE.Vector3(), { clamp } = Utils;
  const n = { value: 0 }, bola = { value: new THREE.Vector4() }, mundo = { uEsA: { value: V4() }, uEsB: { value: V4() }, uEsN: n }, vista = { uEvA: { value: V4() }, uEvB: { value: V4() }, uEvC: bola, uEsN: n };
  const pts = Array.from({ length: PJ }, () => ({ p: V(), t: -1e3, f: 0 })), eu = V(), a = V(), b = V(), up = V(), T = Array.from({ length: N }, () => ({ a: V(), b: V(), ia: 0, ib: 1 })); let t = 0, P0 = null, qtd = 0, forca = 0;
  const ante = V(); const idade = (t0, f) => 1 - f * (1 - clamp((t - t0) / VIDA, 0, 1));
  function por(x, y, ia, ib) { if (qtd >= N) return; const s = T[qtd++]; s.a.copy(x); s.b.copy(y); s.ia = ia; s.ib = ib; }
  // outros: função que chama cada(posição a partir do centro do mundo, direção unitária, velocidade) para cada aeronave
  function atualizar(dt, P, pos, speed, vale, outros) {
    qtd = 0; if (!vale || !P || P.vazio || !(P.rho0 > 0)) { P0 = null; n.value = 0; return; } if (dt > 0) t += dt; eu.copy(pos).sub(P.mesh.position); up.copy(eu).normalize();
    if (P !== P0 || eu.distanceTo(pts[0].p) > 4000 || eu.distanceTo(ante) > 400 + speed * dt * 4) /* salto: a trilha antiga furava a nuvem à frente */ { P0 = P; for (const p of pts) { p.p.copy(eu); p.t = -1e3; p.f = 0; } }
    ante.copy(eu); forca = clamp((speed - 15) / 60, 0, 1); if (dt > 0) { const W = Vento.u.uVD.value, w = Math.min(50, 1.3 * Vento.vel(Vento.u.uVF.value)); for (const p of pts) p.p.addScaledVector(W, w * dt).addScaledVector(up, -3.5 * dt); /* vai com a nuvem e afunda */ }
    if (dt > 0 && t - pts[0].t > VIDA / (PJ - 1)) { const u = pts.pop(); u.p.copy(eu); u.t = t; u.f = forca; pts.unshift(u); }
    let x = eu, ix = idade(t, forca); for (const p of pts) { const ip = idade(p.t, p.f); if (ix < 1 || ip < 1) por(x, p.p, ix, ip); x = p.p; ix = ip; }
    outros((p, d, v) => { if (v < 15 || p.distanceTo(eu) > ALC) return; b.copy(p).addScaledVector(d, -v * VIDA).addScaledVector(up, -3.5 * VIDA); por(p, b, 1 - clamp((v - 15) / 60, 0, 1), 1); }, P);
  }
  // chamada logo antes de desenhar, com a câmera já no lugar
  function camera(cam) {
    n.value = P0 ? qtd : 0; if (!n.value) return; const C = a.copy(P0.mesh.position).sub(cam.position), M = cam.matrixWorldInverse; let r = 0; const k = bola.value; k.set(0, 0, 0, 0);
    for (let i = 0; i < qtd; i++) { const s = T[i], A = mundo.uEsA.value[i], B = mundo.uEsB.value[i]; for (const [o, d, id, e] of [[A, s.a, s.ia, vista.uEvA.value[i]], [B, s.b, s.ib, vista.uEvB.value[i]]]) { b.copy(d).add(C); o.set(b.x, b.y, b.z, id); const q = M.elements; e.set(q[0] * b.x + q[4] * b.y + q[8] * b.z, q[1] * b.x + q[5] * b.y + q[9] * b.z, q[2] * b.x + q[6] * b.y + q[10] * b.z, id); k.x += e.x; k.y += e.y; k.z += e.z; } }
    const m = 1 / (qtd * 2); k.x *= m; k.y *= m; k.z *= m; for (let i = 0; i < qtd; i++) for (const e of [vista.uEvA.value[i], vista.uEvB.value[i]]) r = Math.max(r, Math.hypot(e.x - k.x, e.y - k.y, e.z - k.z)); k.w = r + 85; // esfera que contém tudo: fora dela a conta nem começa
  }
  // quanto da nuvem foi aberto no ponto p (0…1)
  const GLSL = `uniform vec4 uEvA[${N}],uEvB[${N}],uEvC;uniform float uEsN;
float sulco(vec3 p){if(uEsN<.5)return 0.;vec3 c=p-uEvC.xyz;if(dot(c,c)>uEvC.w*uEvC.w)return 0.;float m=0.;
for(int i=0;i<${N};i++){if(float(i)>=uEsN)break;vec4 A=uEvA[i],B=uEvB[i];vec3 e=B.xyz-A.xyz,q=p-A.xyz;float t=clamp(dot(q,e)/max(dot(e,e),1.),0.,1.),k=mix(A.w,B.w,t),r=mix(20.,80.,sqrt(k));q-=e*t;m=max(m,(1.-k)*(1.-smoothstep(r*.35,r,length(q))));}return m;}`;
  // empurra a bolota de centro c e raio R (a partir da câmera, eixos do mundo) para fora do caminho
  const EMPURRA = `uniform vec4 uEsA[${N}],uEsB[${N}];uniform float uEsN;
vec3 abre(vec3 c,float R){vec3 o=vec3(0.);for(int i=0;i<${N};i++){if(float(i)>=uEsN)break;vec4 A=uEsA[i],B=uEsB[i];vec3 e=B.xyz-A.xyz,q=c-A.xyz;float t=clamp(dot(q,e)/max(dot(e,e),1.),0.,1.),k=mix(A.w,B.w,t),l,r=R+mix(14.,50.,sqrt(k));q-=e*t;l=length(q);if(l<r)o+=q/max(l,1.)*(r-l)*.75*(1.-k);}return c+o;}`;
  return { atualizar, camera, mundo, vista, GLSL, EMPURRA, _: () => ({ qtd, forca, seg: T.slice(0, qtd).map(s => [+s.ia.toFixed(2), +s.ib.toFixed(2), +s.a.distanceTo(s.b).toFixed(0)]) }) };
})();
