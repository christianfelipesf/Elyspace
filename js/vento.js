'use strict';
/* ============================================================
   MÓDULO: Vento — um vento só para grama, árvores e nuvens (ULTRA)
   Rajadas = ondas de ruído que correm pelo chão na direção do vento; na tempestade ficam fortes. A nave empurra a grama por perto.
   ============================================================ */
const Vento = (() => {
  // VELOCIDADE DE VERDADE (1 m = 1,5 u; km/h = u/s × 2,4). Força → km/h: .12 = 4 (quase parado) · .5 = 24 (brisa) · 1 = 60 (vento forte) · 1.3 = 84 (ventania) · 1.9 = 138 (temporal violento). Tudo que o vento carrega usa vel()
  const vel = F => 25 * Math.pow(Math.max(0, F), 1.3), kmh = () => vel(u.uVF.value) * 2.4;
  const u = { ...Orografia.uV, uVA: { value: 0 }, uVT: { value: 0 }, uVF: { value: .5 }, uVD: { value: new THREE.Vector3(.8, .15, .58).normalize() }, uVN: { value: new THREE.Vector4(0, 0, 0, 0) }, uVJ: { value: new THREE.Vector4(0, 0, 0, 0) } }; // uVJ: o jato da nave visitante
  // // tempo, força, direção, nave (relativa ao centro da Terra) + força do sopro
  // Pv: ponto relativo ao centro da Terra · devolve o deslocamento tangente ao chão (0..~1,3)
  const GLSL = Orografia.CHAO + `
uniform float uVT,uVF,uVA;uniform vec3 uVD;uniform vec4 uVJ;
float hV(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
float nV(vec2 x){vec2 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);return mix(mix(hV(i),hV(i+vec2(1.,0.)),f.x),mix(hV(i+vec2(0.,1.)),hV(i+vec2(1.,1.)),f.x),f.y);}
float rajada(vec3 Pv){float a=dot(Pv,uVD),b=dot(Pv,cross(uVD,vec3(.3,.9,.2)))+Pv.y*.37;return nV(vec2((a-uVA)*.022,b*.03))*.75+nV(vec2((a-uVA*.8)*.07,b*.08+7.))*.25;}
float a0(vec3 p){return dot(p,uVD);}float b0(vec3 p){return dot(p,cross(uVD,vec3(.3,.9,.2)));}
vec3 jato(vec3 Pv,vec3 up){if(uVJ.w<.01)return vec3(0.);vec3 q=Pv-uVJ.xyz;q-=up*dot(q,up);float r=length(q)+.01;return q/r*uVJ.w*exp(-r*.035)*(.75+.45*sin(uVT*17.-r*.7)+.25*sin(uVT*31.+r*1.9));} // sopra para fora, em ondas
vec3 vento(vec3 Pv,vec3 up){vec3 d=normalize(uVD-up*dot(uVD,up));float g=rajada(Pv),o=sin(uVT*3.1+dot(Pv,vec3(.31,.27,.23)))*.5+sin(uVT*5.3+dot(Pv,vec3(-.6,.5,.7)))*.25;float reg=.45+1.1*nV(vec2(a0(Pv),b0(Pv))*.0045+uVT*.012);return reg*(d*(g*g*1.7+.08)+cross(up,d)*o*.16+d*o*.12)*uVF*oroV(Pv)+jato(Pv,up);}`;
  // FORÇA: brisa, vento e ventania se alternam em ~1 min (soma de ondas lentas); cada região também tem a sua (reg). A direção gira devagar.
  let rel = Math.random() * 500, giro = 0; const EIXO = new THREE.Vector3(.21, .93, -.3).normalize();
  function atualizar(dt, chuva, nave, sopro) { rel += dt; const o = .5 + .3 * Math.sin(rel * .11) + .24 * Math.sin(rel * .047 + 1.3) + .14 * Math.sin(rel * .31 + 4), alvo = Math.min(1.9, Math.max(.12, o) * 1.05 * Gestos.vento + chuva * .8 + Math.max(Meteo.aqui.ven * .75, Tormenta.estado.vento) + Furacao.estado.k * .6 + Alturas.estado.monte * (.35 + .45 * Alturas.estado.raj)) * Alturas.estado.exp; /* no abrigo do morro é fraco, na crista é forte (orografia.js) · a ventania também é de cada lugar (meteo.js) */
    u.uVT.value = (u.uVT.value + dt * (.7 + alvo * .7)) % 10000; u.uVA.value = (u.uVA.value + dt * vel(alvo)) % 200000; /* uVA: quanto o ar já andou; as ondas da grama correm junto com ele */ u.uVF.value += (alvo - u.uVF.value) * Math.min(1, dt * .7); const g = Math.sin(rel * .023) * .02 * dt; giro += g; u.uVD.value.applyAxisAngle(EIXO, g).normalize(); { const A = Ancora.mundo.A; u.uVN.value.set(nave.x - A.x, nave.y - A.y, nave.z - A.z, sopro); } }
  return { u, GLSL, atualizar, vel, kmh };
})();
