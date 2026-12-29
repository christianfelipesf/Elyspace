'use strict';
/* ============================================================
   MÓDULO: NuvPerto — a nuvem leve vista de perto (médio e desempenho)
   De longe cada nuvem é uma foto num cartão (nuvsprite.js). De perto qualquer cartão se denuncia: ele tem de girar ou deitar para mostrar outro lado. Aqui ela vira as bolotas
   com que foi esculpida, cada uma no seu lugar do céu: passa-se por cima, pelo meio e pelo lado e nada se inclina. Só as poucas nuvens mais próximas entram; a troca é gradual.
   A distância da troca (uLm) é a mesma para nuvem grande e pequena — senão uma pequena em foto, à frente, seria coberta pelas bolotas de uma grande atrás — e encolhe quando há muitas por perto, para o custo ter teto.
   ============================================================ */
const NuvPerto = (() => {
  const V = () => new THREE.Vector3(), LONGE = Cena.coarse ? 1400 : 2000, NB = 38, PODA = Cena.coarse ? -.12 : .1;
  // as quase todas escondidas dentro de uma maior não mudam o contorno e só empilham camadas (o custo aqui é a área pintada)
  let limpas = null; const bolas = () => limpas || NuvSprite.bolas && (limpas = NuvSprite.bolas.map(B => { const F = []; for (const b of [...B].sort((a, b) => b[3] - a[3])) if (!F.some(o => Math.hypot(o[0] - b[0], o[1] - b[1], o[2] - b[2]) + b[3] * PODA < o[3])) F.push(b); return F; }));
  // un: uniforms da cor (uSol, uUp e os do final) · tail: GLSL que recebe cor c, opacidade a e cl
  function nova(pai, un, cab, fim, max) {
    const CAP = (max * 2 + 4) * NB, g = new THREE.InstancedBufferGeometry(), q = [0, 0, 0], ix = []; for (let i = 0; i < 8; i++) { const a = (i + .5) * Math.PI / 4, r = .92 / Math.cos(Math.PI / 8); q.push(Math.cos(a) * r, Math.sin(a) * r, 0); ix.push(0, i + 1, (i + 1) % 8 + 1); } g.setAttribute('position', new THREE.Float32BufferAttribute(q, 3)); g.setIndex(ix); g.instanceCount = 0;
    const A = ['aP', 'aC', 'aS'].map(n => { const b = new THREE.InstancedBufferAttribute(new Float32Array(CAP * 4), 4); b.setUsage(THREE.DynamicDrawUsage); g.setAttribute(n, b); return b; });
    const u = Object.assign(THREE.UniformsUtils.merge([THREE.UniformsLib.fog]), un, Esteira.mundo, { uFl: { value: NuvSprite.floco }, uLm: { value: 0 } });
    const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ uniforms: u, fog: true, transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.SrcAlphaFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor,
      // aP: bolota e raio · aC: centro da nuvem e tamanho · aS: achatamento, sorteio, altura (px da escultura), chuva + 2·presença
      vertexShader: `attribute vec4 aP,aC,aS;uniform vec3 uUp;uniform float uLm,uEsc;varying vec3 vUb,vUc,vUf,vV;varying vec2 vQ,vT;varying float vA,vEl,vY,vRp,vCg,vAl;
${Esteira.EMPURRA}
#include <fog_pars_vertex>
void main(){vec3 cc=(modelViewMatrix*vec4(aC.xyz,1.)).xyz*mat3(viewMatrix),c=(modelViewMatrix*vec4(aP.xyz,1.)).xyz*mat3(viewMatrix);c=cc+(c-cc)*uEsc;float R=aP.w*uEsc;if(uEsN>.5)c=abre(c,R);float pr=floor(aS.w*.5);vCg=aS.w-pr*2.;
vA=pr/100.*(1.-smoothstep(.87,1.,length(cc)/max(uLm,1.)))*smoothstep(1.15,2.5,length(c)/R);if(dot(c,vec3(viewMatrix[0][2],viewMatrix[1][2],viewMatrix[2][2]))>R)vA=0.;vUf=normalize(-c);vEl=dot(vUf,uUp);vec3 rf=normalize(cross(uUp,abs(uUp.y)<.9?vec3(0.,1.,0.):vec3(1.,0.,0.))),ub=cross(uUp,vUf)+rf*.35*smoothstep(.8,.98,abs(vEl));vUb=normalize(ub-vUf*dot(ub,vUf));vUc=cross(vUf,vUb);
vQ=position.xy;float ch=floor(aS.y*4.);vT=(clamp(position.xy,-.99,.99)*.5+.5+vec2(mod(ch,2.),floor(ch*.5)))*.5;vec3 w=c+(vUb*position.x+vUc*position.y*mix(aS.x,1.,abs(vEl)))*R*1.6;vV=-w;vY=aS.z;vRp=R/(aC.w*uEsc)*192.;vAl=vY+position.y*dot(vUc,uUp)*vRp*1.6;
vec4 mvPosition=vec4(mat3(viewMatrix)*w,1.);gl_Position=vA<.004?vec4(2.,2.,2.,1.):projectionMatrix*mvPosition;
#include <fog_vertex>
}`,
      fragmentShader: `precision highp float;uniform vec3 uSol,uUp;uniform sampler2D uFl;varying vec3 vUb,vUc,vUf,vV;varying vec2 vQ,vT;varying float vA,vEl,vY,vRp,vCg,vAl;
#include <fog_pars_fragment>
${NuvSprite.COR}
${cab}
void main(){vec4 t=texture2D(uFl,vT);float a=t.a*vA*smoothstep(20.,54.,vAl);if(a<.01)discard;vec2 n=t.xy*2.-1.;vec3 N=vUb*n.x+vUc*n.y+vUf*t.z;
float y=vY+vRp*dot(N,uUp),tp=smoothstep(.3,.72,vEl),b=mix(.08+.55*sqrt(clamp((y-34.)/110.,0.,1.))+.3*t.z+.22*n.y,.12+.72*clamp((y-30.)/105.,0.,1.)+.2*t.z,tp);b=mix(b,.2+.3*b,smoothstep(.25,.7,-vEl));
float cl;vec3 V=normalize(vV),c=nuvemC(clamp(b,0.,1.),a,normalize(N),uSol,uUp,V,tp,cl);${fim}
#include <fog_fragment>
}` }));
    m.frustumCulled = false; m.visible = false; m.renderOrder = 1.05; m.onBeforeRender = (r, s, cam) => { Esteira.camera(cam); m.material.uniformsNeedUpdate = true; }; if (Cena.ultra) m.layers.set(1); pai.add(m);
    const AL = Ancora.nova(), ant = V(), E = V(), N = V(), esc = [], reg = Array.from({ length: CAP }, () => ({ v: new Float64Array(12), d: 0 })), od = []; let lm = 0, nAnt = -1, lmA = 0, somaA = 0;
    // L: cartões à vista { x, y, z (do centro do mundo), T, s1 (sorteio), A, cg, pr (presença 0–1), eixos(E, N) } · p: câmera do centro do mundo · up: para cima. Devolve a distância da troca
    function atualizar(L, p, up, ue = 1, ql = 1) {
      const B = bolas(); if (!B || !L.length || ue < .05) { lm = u.uLm.value = 0; m.visible = false; nAnt = -1; return 0; }
      esc.length = 0; for (const o of L) { o.k = Math.sqrt((o.x - p.x) ** 2 + (o.y - p.y) ** 2 + (o.z - p.z) ** 2); if (o.k < LONGE * 1.6 && o.pr > .01) esc.push(o); } esc.sort((a, b) => a.k - b.k);
      const dobro = Cena.op.nuvPerto === 2 ? 2 : 1, ate = LONGE * (dobro > 1 ? 1.6 : 1), topo = max * dobro + 4, mx = Math.max(2, Math.round(max * dobro * ql)), teto = esc.length > topo ? esc[topo].k : ate, alvo = esc.length > mx ? esc[mx].k : ate; lm = Math.min(teto, alvo < lm ? Math.max(alvo, lm - 25) : Math.min(alvo, lm + 12)); u.uLm.value = lm; u.uEsc.value = ue; let n = 0, soma = 0; while (n < esc.length && n < topo && esc[n].k < lm) soma += esc[n++].s1;
      m.visible = n > 0; if (!n) { nAnt = 0; return lm; } const muda = AL.em(p); m.position.copy(AL.A); if (this.pos) m.position.add(this.pos); if (!muda && n === nAnt && soma === somaA && ant.distanceToSquared(p) < 500) return lm;
      nAnt = n; somaA = soma; ant.copy(p); let k = 0; od.length = 0;
      for (let i = 0; i < n; i++) { const o = esc[i], sd = o.s1 * 4, f = B[Math.min(1, Math.floor(sd * .5))], es = (sd * 2) % 1 < .5 ? 1 : -1, e = o.T / 192, w = o.cg + 2 * Math.floor(100 * o.pr); o.eixos(E, N);
        for (let j = 0; j < f.length; j++) { const [bx, by, bz, bR] = f[j], r = reg[k++], v = r.v, X = bx * es * e, Y = (by - 96) * e * o.A, Z = bz * e; v[0] = o.x + E.x * X + up.x * Y + N.x * Z; v[1] = o.y + E.y * X + up.y * Y + N.y * Z; v[2] = o.z + E.z * X + up.z * Y + N.z * Z; r.d = (v[0] - p.x) ** 2 + (v[1] - p.y) ** 2 + (v[2] - p.z) ** 2; v[3] = bR * e; v[4] = o.x; v[5] = o.y; v[6] = o.z; v[7] = o.T; v[8] = o.A; v[9] = (o.s1 * 97 + j * .618034) % 1; v[10] = by; v[11] = w; od.push(r); } }
      od.sort((a, b) => b.d - a.d); const [P, C, S] = A.map(a => a.array), { x, y, z } = AL.A; for (let i = 0; i < k; i++) { const v = od[i].v, j = i * 4; P[j] = v[0] - x; P[j + 1] = v[1] - y; P[j + 2] = v[2] - z; P[j + 3] = v[3]; C[j] = v[4] - x; C[j + 1] = v[5] - y; C[j + 2] = v[6] - z; C[j + 3] = v[7]; S[j] = v[8]; S[j + 1] = v[9]; S[j + 2] = v[10]; S[j + 3] = v[11]; }
      for (const a of A) { a.clearUpdateRanges(); a.addUpdateRange(0, k * 4); a.needsUpdate = true; } g.instanceCount = k; return lm;
    }
    return { m, u, atualizar, pos: null, _: () => [esc.length, lm, g.instanceCount] };
  }
  return { nova, MAX: Cena.coarse ? 3 : 6 };
})();
