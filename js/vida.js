'use strict';
/* ============================================================
   MÓDULO: Vida — pássaros (todos os níveis) e folhas soltas (ultra) na Terra
   · bandos em V, baixos e altos, revoadas de centenas que ondulam juntas e águias que giram em círculo sobre a serra; voam de dia, seguem o relevo e se espalham quando a nave passa perto;
   · folhas que se soltam das copas próximas e caem rodopiando: quanto mais vento, mais folhas e mais longe elas vão.
   ============================================================ */
const Vida = (() => {
  const cheio = Cena.ultra && !Cena.coarse && Cena.op.vida; if (Cena.op.vida === 0) return { atualizar() {}, mover() {}, info: () => '' };
  const { scene } = Cena, V = () => new THREE.Vector3(), rnd = (a, b) => a + Math.random() * (b - a);
  const LUZ = `uniform vec3 uSol,uHaze;uniform float uHazeK;vec3 luz(vec3 col,vec3 W,vec3 up,vec3 N){vec3 L=normalize(uSol);float e=dot(up,L),night=1.-smoothstep(-.12,.2,e);vec3 c=col*((abs(dot(N,L))*.55+.55)*smoothstep(-.1,.2,e)+.035)+col*vec3(.1,.19,.29)*night;return mix(c,uHaze,clamp(1.-exp(-length(W)*uHazeK),0.,1.));}`;
  const uni = () => ({ uRel: { value: V() }, uSol: Planetas.uSol, uHaze: Planetas.uHaze, uHazeK: Planetas.uHazeK, ...Vento.u, ...Ancora.u });
  const inst = (geo, nomes, n) => nomes.map(([k, t]) => { const a = new THREE.InstancedBufferAttribute(new Float32Array(n * t), t); a.setUsage(THREE.DynamicDrawUsage); geo.setAttribute(k, a); return a; });
  const malha = (geo, mat) => { const m = new THREE.Mesh(geo, mat); m.frustumCulled = false; m.visible = false; if (Cena.ultra) m.layers.set(1); scene.add(m); Planetas.relCam(m, mat.uniforms.uRel); return m; };

  // ---------- pássaros: corpo + 2 asas de 2 partes; a batida é feita na placa ----------
  const LG = (Cena.op.longe || 0) > 1 ? 1 : 0, N0 = Cena.coarse ? 5 : 8, NB = N0 + LG * 6 /* LG: bandos que vivem longe, só para compor a paisagem */, POR = cheio || !Cena.coarse && !Cena.cru ? 17 : 11, NR = 1 + LG, POR_R = Cena.coarse ? 50 : cheio || !Cena.cru ? 170 : 110, /* revoadas: centenas de pássaros miúdos que ondulam juntos */ NP = NB * POR + NR * POR_R, gP = new THREE.InstancedBufferGeometry();
  gP.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, .62, -.09, 0, 0, .09, 0, 0, 0, .02, -.6, -.16, 0, -.78, .16, 0, -.78, /* asa: raiz f/t, meio f/t, ponta */ .06, 0, .26, .06, 0, -.16, .62, 0, .3, .62, 0, -.1, 1.35, 0, -.16, -.06, 0, .26, -.06, 0, -.16, -.62, 0, .3, -.62, 0, -.1, -1.35, 0, -.16], 3));
  gP.setIndex([0, 2, 1, 1, 2, 3, 3, 5, 4, 6, 8, 7, 7, 8, 9, 8, 10, 9, 11, 12, 13, 12, 14, 13, 13, 14, 15]); gP.instanceCount = NP;
  const [bP, bD, bC] = inst(gP, [['aP', 4], ['aD', 4], ['aC', 3]], NP); // posição+tamanho · direção+fase da asa · cor
  const passaros = malha(gP, new THREE.ShaderMaterial({ side: THREE.DoubleSide, uniforms: uni(),
    vertexShader: `attribute vec4 aP,aD;attribute vec3 aC;uniform vec3 uRel,uAnc;varying vec3 vW,vC,vU,vN;void main(){vec3 up=normalize(aP.xyz+uAnc),f=normalize(aD.xyz),r=normalize(cross(up,f)),u=cross(f,r);vec3 p=position;
float x=abs(p.x),lj=min(2.2,max(1.,length(aP.xyz+uRel)/1300.)),fl=sin(aD.w),b=fl*.75+.12,b2=sin(aD.w-.9)*.8;float y=min(x,.62)*b+max(x-.62,0.)*(b+b2*.7);p.y+=y;p.x*=1.-.16*abs(b);
vW=aP.xyz+uRel+(r*p.x+u*p.y+f*p.z)*aP.w*lj;vU=up;vN=normalize(u-r*sign(p.x)*b*step(.07,x));vC=aC*(x>1.?.55:1.);gl_Position=projectionMatrix*vec4(mat3(viewMatrix)*vW,1.);}`,
    fragmentShader: `precision highp float;varying vec3 vW,vC,vU,vN;${LUZ}void main(){gl_FragColor=vec4(luz(vC,vW,normalize(vU),normalize(vN)),1.);}` }));
  const CORES = [[.93, .93, .95], [.16, .15, .17], [.42, .3, .2], [.36, .42, .5]], bandos = [];
  for (let i = 0; i < NB + NR; i++) { const b = { rev: i >= NB, longe: i >= N0 && i < NB || i > NB, i0: i < NB ? i * POR : NB * POR + (i - NB) * POR_R, por: i < NB ? POR : POR_R, p: V(), d: V(), alt: 40, vel: 12, t: 0, gira: 0, medo: 0, vivo: false, espera: rnd(0, 16), idade: 0, off: [], fase: [] }; for (let k = 0; k < b.por; k++) { b.off.push(V()); b.fase.push(rnd(0, 6.28)); } bandos.push(b); }
  const up = V(), lado = V(), a = V(), alvo = V(), nv = V(), pq = V();
  const chao = u => Planetas.alturaMalha(u.x, u.y, u.z);
  const rumo = V(), antes = V();
  function nasce(b, i, o) { // sempre longe e fora do caminho da nave: ninguém surge de repente na cara do jogador
    up.copy(o).normalize(); if (Math.random() < .75) { if (rumo.lengthSq() > .5) a.copy(rumo); else a.set(0, 0, -1).applyQuaternion(Cena.cam.quaternion); a.addScaledVector(up, -a.dot(up)).normalize().applyAxisAngle(up, rnd(.16, .95) * (Math.random() < .5 ? -1 : 1)); } else { a.set(rnd(-1, 1), rnd(-1, 1), rnd(-1, 1)); a.addScaledVector(up, -a.dot(up)).normalize(); } /* a maioria nasce à frente: a nave é mais rápida e deixaria todos para trás */ b.p.copy(o).addScaledVector(a, b.longe ? rnd(1500, 2700) : rnd(850, 1100)); b.idade = 0;
    b.aguia = !b.rev && Math.random() < .08 + .6 * Alturas.estado.serra; b.alto = b.rev || !b.aguia && (b.longe || i % 3 === 0); b.alt = b.aguia ? rnd(90, 260) : b.alto ? rnd(80, 230) : rnd(14, 60); b.roda = rnd(.2, .34) * (Math.random() < .5 ? -1 : 1); up.copy(b.p).normalize(); if (b.aguia || b.alto) b.alt = Math.max(b.alt, Math.min(900, o.length() - R - Math.max(0, chao(up)) + rnd(-35, 75))); /* bando alto: na altura de quem olha, senão some contra o chão */ b.p.copy(up).multiplyScalar(R + Math.max(0, chao(up)) + b.alt); b.d.copy(a).multiplyScalar(Math.random() < .5 ? 1 : -1).applyAxisAngle(up, rnd(-1.2, 1.2)); b.vel = rnd(9, 15); b.medo = 0; b.vivo = true;
    let c = CORES[Math.random() * CORES.length | 0], n = 5 + (Math.random() * (POR - 4) | 0); b.n = b.rev ? b.por - (Math.random() * b.por * .3 | 0) : b.aguia ? 1 + (Math.random() * 2.4 | 0) : b.alto ? POR - (Math.random() * 4 | 0) : n; b.tam = b.rev ? rnd(1.1, 1.5) : b.aguia ? rnd(3.2, 4.6) : b.alto ? rnd(2.4, 3.4) : rnd(1, 1.7); if (b.aguia) c = CORES[2]; else if (b.alto) c = CORES[1]; // contra o céu, silhueta escura
    for (let k = 0; k < b.por; k++) { if (b.rev) { const g = rnd(0, 6.283), r = Math.sqrt(Math.random()), h = rnd(-1, 1) * Math.sqrt(1 - r * r * .9); b.off[k].set(Math.cos(g) * r * 34, h * 11, Math.sin(g) * r * 20); bC.setXYZ(b.i0 + k, ...CORES[1]); continue; } const l = Math.ceil(k / 2) * (k % 2 ? 1 : -1); b.off[k].set(l * 2.3 * Math.max(1, b.tam * .8) + rnd(-.5, .5), rnd(-.6, .6), -Math.abs(l) * 1.9 + rnd(-.5, .5)); bC.setXYZ(b.i0 + k, ...c); } bC.needsUpdate = true;
  }
  // VENTO: F junta brisa, rajada, altura, tempestade e furacão. Leve: deriva · forte: batem mais asa, apontam contra ele, voam de lado, baixam e sacodem · vendaval e furacão: a maioria desce e se abriga; quem fica é arrastado
  let F = 0, abrigo = 0; const vd = V(), ar = V(); const sv = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
  function voar(dt, o, nave) {
    { const V0 = Ventania.estado, H = Furacao.estado, alvoF = Math.min(2.4, Vento.u.uVF.value + (V0.raj || 0) * .5 + (V0.tor || 0) * .8 + H.k * 1.1 + Alturas.estado.k * .5) * (1 - .8 * H.olho); F += (alvoF - F) * Math.min(1, dt * .8); abrigo = sv(1.25, 2.1, F) * .8; vd.copy(Vento.u.uVD.value); if (H.k > .02) vd.addScaledVector(H.puxa, .06).normalize(); /* no furacão o vento dá a volta no olho */ }
    for (let i = 0; i < bandos.length; i++) { const b = bandos[i]; 
      if (b.vivo && b.p.distanceToSquared(o) > (b.longe ? 8.7e6 : 1.5625e6)) { b.vivo = false; b.espera = rnd(8, 30); for (let k = 0; k < b.por; k++) bP.setXYZW(b.i0 + k, 0, 1, 0, 0); } // ficou para trás: o céu descansa um pouco antes do próximo
      if (!b.vivo) { if ((b.espera -= dt) > 0) continue; nasce(b, i, o); } b.idade = Math.min(1, b.idade + dt * .35);
      up.copy(b.p).normalize(); const dn = nv.copy(b.p).sub(nave).length(); if (dn < 42) b.medo = Math.min(1, b.medo + dt * 5); else b.medo = Math.max(0, b.medo - dt * .22);
      b.t += dt; if ((b.vira = (b.vira || 0) - dt) < 0) { b.vira = rnd(2, 7); b.gira = b.aguia ? b.roda : b.alto ? rnd(-.09, .09) : rnd(-.28, .28); } b.d.applyAxisAngle(up, b.gira * dt); if (b.medo > 0 && dn > .1) b.d.addScaledVector(nv, b.medo * dt * 2.2 / dn);
      if (F > .7) b.d.addScaledVector(vd, -dt * .5 * sv(.7, 1.8, F) * (b.d.dot(vd) > -.5 ? 1 : 0)); b.pouso = Math.max(0, Math.min(1, (b.pouso || 0) + (i * .618 % 1 < abrigo ? dt / 7 : -dt / 5))); b.d.addScaledVector(up, -b.d.dot(up)).normalize(); b.p.addScaledVector(b.d, b.vel * (1 + b.medo * 1.6) * dt).addScaledVector(ar.copy(vd).addScaledVector(up, -vd.dot(up)), dt * (F * 1.6 + 9 * sv(.8, 2.2, F))); up.copy(b.p).normalize();
      const h = b.p.length(), q = R + Math.max(0, chao(up)) + b.alt * (1 - .45 * sv(.9, 1.8, F)) * (1 - b.pouso) + Math.sin(b.t * .4 + i) * 5 * (1 - b.pouso) + Math.sin(b.t * 2.3 + i * 2) * 3 * F * F * (1 - b.pouso); b.p.addScaledVector(up, Math.max(-6, Math.min(9, (q - h) * .8)) * dt); lado.crossVectors(up, b.d);
      const ab = (1 + b.medo * 2.4) * (1 - .3 * sv(.8, 1.6, F)), sac = F * F * .7 * (1 - b.pouso), tam = b.tam * b.idade * (1 - sv(.75, 1, b.pouso)); // sac: cada um sacode por conta própria
      const oR = b.rev ? 1 : 0; for (let k = 0; k < b.por; k++) { const n = b.i0 + k, f = b.off[k], w = b.t * .8 + f.x * .07 + f.z * .05; // w: a onda que percorre a revoada e a torce como fumaça
        if (k >= b.n) { bP.setXYZW(n, 0, 1, 0, 0); continue; }
        const plana = (b.aguia ? Math.sin(b.t * .3 + k * 2 + i) > -.85 : Math.sin(b.t * .55 + k * .35 + i * 2) > .35 + (F > 1 ? .5 : 0)) && b.medo < .1; b.fase[k] += dt * (plana ? (b.aguia ? .25 : 1.2) : (b.aguia ? 5 : 9) * (1 + .5 * F) + b.medo * 9 + (k % 3)); // de vez em quando planam
        pq.copy(b.p).addScaledVector(lado, f.x * ab + Math.sin(b.t * .9 + k * 1.7) * .7 + Math.sin(b.t * 3.1 + k * 2.7) * sac).addScaledVector(b.d, f.z * ab + Math.sin(b.t * .7 + k) * .6).addScaledVector(up, f.y * ab + Math.sin(b.t * 1.1 + k * 2.1) * .5 + Math.sin(b.t * 3.7 + k * 1.3) * sac + b.medo * ((k * 7) % 5 - 1) + oR * (Math.sin(w) * 9 + f.y * .5 * Math.sin(b.t * .37))); if (oR) pq.addScaledVector(lado, Math.sin(w * .7 + 2) * 12 - f.x * .4 * Math.sin(b.t * .29)).addScaledVector(b.d, Math.cos(w * .6) * 8);
        bP.setXYZW(n, pq.x - AN.x, pq.y - AN.y, pq.z - AN.z, tam); alvo.copy(b.d).addScaledVector(lado, b.medo * (((k * 5) % 7) / 3.5 - 1) * .7); bD.setXYZW(n, alvo.x, alvo.y, alvo.z, b.fase[k] % 6.28318); } }
    bP.needsUpdate = bD.needsUpdate = true;
  }

  // ---------- folhas: cada uma guarda de onde se soltou e quando; a queda é toda da placa ----------
  const NF = 700, gF = new THREE.InstancedBufferGeometry(); gF.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, -.5, .3, 0, 0, -.3, 0, 0, 0, .06, .5], 3)); gF.setIndex([0, 1, 2, 2, 1, 3]); gF.instanceCount = NF;
  const [fP, fI, fC] = inst(gF, [['aP', 4], ['aI', 4], ['aC', 3]], NF); // origem+instante · altura até o chão, tamanho, sorteio, vento na hora
  const uAg = { value: 0 }, folhas = malha(gF, new THREE.ShaderMaterial({ side: THREE.DoubleSide, uniforms: { ...uni(), uAg },
    vertexShader: `uniform vec3 uRel,uVD,uAnc;uniform float uAg;attribute vec4 aP,aI;attribute vec3 aC;varying vec3 vW,vC,vU,vN;
void main(){float t=uAg-aP.w,s=aI.z*6.2832;vec3 up=normalize(aP.xyz+uAnc),d=normalize(uVD-up*dot(uVD,up)),l=cross(up,d);float cai=min(t*(1.25+.5*aI.z),aI.x),no=step(aI.x,t*(1.25+.5*aI.z)),tv=min(t,aI.x/(1.25+.5*aI.z));
float viv=smoothstep(0.,.4,t)*(1.-smoothstep(2.,4.,t-tv));if(viv<=0.||aI.y<=0.){gl_Position=vec4(2.,2.,2.,1.);return;}
vec3 W=aP.xyz+uRel-up*cai+d*(tv*aI.w*6.5+sin(tv*2.1+s)*.9)+l*(cos(tv*1.7+s*2.)*1.1);
float a=tv*(2.4+aI.z*3.)+s,b=mix(sin(tv*3.1+s)*1.2,.1,no);vec3 x=normalize(d*cos(a)+l*sin(a)),z=cross(x,up),n=normalize(up*cos(b)+z*sin(b)),y=cross(n,x);
vW=W+(x*position.x+y*position.z+n*(position.y+.05))*aI.y*viv;vN=n;vU=up;vC=aC;gl_Position=projectionMatrix*vec4(mat3(viewMatrix)*vW,1.);}`,
    fragmentShader: `precision highp float;varying vec3 vW,vC,vU,vN;${LUZ}void main(){gl_FragColor=vec4(luz(vC,vW,normalize(vU),normalize(vN)),1.);}` }));
  let prox = 0, cota = 0, perto = [], tPerto = 0; const ate = new Float32Array(NF);
  function soltar(dt, o) {
    uAg.value += dt; if ((tPerto -= dt) < 0) { tPerto = .6; perto = Paisagem.copasPerto(o, 150); } if (!perto.length) return;
    const F = Vento.u.uVF.value; cota = Math.min(20, cota + dt * (8 + 75 * F * F)); let mudou = false;
    for (; cota >= 1; cota--) { let i = -1; for (let k = 0; k < 6 && i < 0; k++) { if (ate[prox] <= uAg.value) i = prox; prox = (prox + 1) % NF; } if (i < 0) break;
      const c = perto[Math.random() * perto.length | 0], e = c.e; up.set(c.x, c.y, c.z).normalize(); a.set(rnd(-1, 1), rnd(-1, 1), rnd(-1, 1)).normalize().multiplyScalar(3 * e); const h = 6 * e + a.dot(up) * .6, k = Math.random(), T = h / 1.25 + 4.2; if (h < 1) continue;
      fP.setXYZW(i, c.x + a.x + up.x * 6 * e - AN.x, c.y + a.y + up.y * 6 * e - AN.y, c.z + a.z + up.z * 6 * e - AN.z, uAg.value); fI.setXYZW(i, h, rnd(.32, .6), Math.random(), F); ate[i] = uAg.value + T;
      if (k < .45) fC.setXYZ(i, c.r * 1.3, c.g * 1.25, c.b); else if (k < .75) fC.setXYZ(i, .82, .6, .16); else fC.setXYZ(i, .74, .32, .1); mudou = true; }
    if (mudou) fP.needsUpdate = fI.needsUpdate = fC.needsUpdate = true;
  }
  const AN = Ancora.mundo.A, mover = d => { Ancora.mover(fP.array, 4, d); fP.needsUpdate = true; }; let R = 2400; const o = V(), n = V();
  function atualizar(dt, camPos, cen, raio, nave, sol) {
    R = raio; o.copy(camPos).sub(cen); let alt = o.length() - R; if (alt < 3000) alt -= Math.max(0, chao(up.copy(o).normalize())); /* do chão, não do mar: na serra eles sumiam */ const on = alt < (LG ? 1000 : 620); passaros.position.copy(cen).add(AN); folhas.position.copy(passaros.position); folhas.visible = cheio && on && alt < 260;
    passaros.visible = on && o.dot(sol) / o.length() > -.05; if (!on || dt <= 0) return; // de noite os pássaros dormem
    n.copy(nave).sub(cen); a.copy(n).sub(antes); antes.copy(n); if (a.lengthSq() < 1e6 && a.lengthSq() > .01) rumo.copy(a.normalize()); // para onde a nave vai
    if (passaros.visible) voar(dt, o, n); if (folhas.visible) soltar(dt, o);
  }
  return { atualizar, mover, bandos, get vento() { return [F, abrigo]; }, info: () => bandos.filter(b => b.vivo).length + ' bandos, ' + ate.filter(t => t > uAg.value).length + ' folhas, ' + perto.length + ' copas' };
})();
