'use strict';
/* ============================================================
   MÓDULO: NuvSprite — as nuvens prontas do Desempenho e do Médio (no Ultra, reserva das volumétricas)
   Quatro nuvens (cúmulos), de lado e vistas de cima, são "esculpidas" uma única vez, ao abrir o jogo, com centenas de bolas de vários tamanhos, e guardadas numa imagem:
   RG = para onde a superfície aponta (a luz do Sol se move nela) · B = claro/sombra própria · A = opacidade, com borda macia.
   No jogo cada nuvem são poucos cartões grandes com essa imagem: uma leitura de textura por ponto, sem calcular ruído.
   ============================================================ */
const NuvSprite = (() => {
  const LW = 384, LH = 192; let tex = null;
  function assar() {
    const W = LW * 2, H = LH * 4, o = new Uint8Array(W * H * 4); let a = 7; const r = () => { a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
    for (let q = 0; q < 8; q++) { const cima = q > 3; // 0–3: de lado · 4–7: vista de cima
      const n = LW * LH, alz = new Float32Array(n).fill(-99), sw = new Float32Array(n), sx = new Float32Array(n), sy = new Float32Array(n), sz = new Float32Array(n), de = new Float32Array(n), B = [], base = 34;
      const torres = 3 + (q & 1), tx = [...Array(torres)].map((_, i) => [LW * (.24 + .52 * (i + .2 + .6 * r()) / torres), .55 + .45 * r()]);
      if (cima) for (let i = 0; i < 30; i++) { const t = r() * 6.283, d = Math.sqrt(r()), lob = .8 + .2 * Math.sin(t * 3 + q * 2), R = (30 - 13 * d) * (.7 + .5 * r()); B.push([LW * (.5 + .34 * d * lob * Math.cos(t)), LH * (.5 + .3 * d * lob * Math.sin(t)), 62 * (1 - d * d) * (.5 + .5 * r()), R, 1]); }
      else for (let i = 0; i < 26; i++) { const x = LW * (.17 + .66 * r()); let h = .28; for (const [c, f] of tx) h = Math.max(h, f * Math.exp(-(((x - c) / (LW * .1)) ** 2))); const R = 15 + 17 * h * (.6 + .6 * r()); B.push([x, base + R * .45 + r() * Math.max(0, 118 * h - R), (r() - .5) * 40, R, 1]); }
      for (let g = 0, i0 = 0; g < 2; g++) { const i1 = B.length; for (let i = i0; i < i1; i++) for (let k = 0; k < (g ? 5 : 8); k++) { const [x, y, z, R] = B[i], t = r() * 6.283, u = r() * 1.3 - .3, s = Math.sqrt(1 - Math.min(1, u * u)), R2 = R * (.32 + .26 * r()); B.push([x + Math.cos(t) * s * R * .85, Math.max(cima ? 0 : base + R2 * .3, y + Math.sin(t) * s * R * .85), z + u * R * .85, R2, g ? .5 : .75]); } i0 = i1; }
      for (const [x, y, z, R, f] of B) { const x0 = Math.max(0, x - R | 0), x1 = Math.min(LW - 1, x + R | 0), y0 = Math.max(0, y - R | 0), y1 = Math.min(LH - 1, y + R | 0);
        for (let j = y0; j <= y1; j++) for (let i = x0; i <= x1; i++) { const u = (i - x) / R, v = (j - y) / R, d = u * u + v * v; if (d >= 1) continue; const h = Math.sqrt(1 - d), w = Math.exp((z + h * R) * .11) * (1 - d), k = j * LW + i; if (z + h * R > alz[k]) alz[k] = z + h * R; sw[k] += w; sx[k] += w * u; sy[k] += w * v; sz[k] += w * h; de[k] += (1 - d) * (1 - d) * f; } }
      for (let j = 0; j < LH; j++) for (let i = 0; i < LW; i++) { const k = j * LW + i, p = ((q >> 1) * LH + j) * W * 4 + ((q & 1) * LW + i) * 4, w = sw[k] || 1, nx = sx[k] / w, ny = sw[k] ? sy[k] / w : .3, nz = sz[k] / w;
        const bo = Math.min(1, i / 14, (LW - 1 - i) / 14, (LH - 1 - j) / 10, cima ? j / 10 : 1), ch = cima ? 1 : Utils.suave(base - 14, base + 20, j), al = (1 - Math.exp(-de[k] * 1.5)) * ch * Math.max(0, bo), alt = Utils.clamp((j - base) / 110, 0, 1);
        o[p] = 127.5 + 127 * nx; o[p + 1] = 127.5 + 127 * ny; o[p + 2] = cima ? 255 * Utils.clamp(.12 + .72 * Utils.clamp(alz[k] / 85, 0, 1) + .2 * nz, 0, 1) : 255 * Utils.clamp(.18 + .55 * Math.sqrt(alt) + .3 * nz + .22 * ny - .1, 0, 1); o[p + 3] = 255 * al; }
    }
    tex = new THREE.DataTexture(o, W, H, THREE.RGBAFormat); tex.magFilter = THREE.LinearFilter; tex.minFilter = THREE.LinearMipmapLinearFilter; tex.generateMipmaps = true; tex.needsUpdate = true; return tex;
  }
  // eixos do cartão: a base fica para baixo mesmo com a nave inclinada. Ele se vira para o LUGAR da câmera, nunca para onde ela olha: girar a câmera não mexe na nuvem. A pino, vale um lado fixo do mundo. Ub = lado, Uc = alto, Uf = para a câmera
  const EIXOS = `vec3 Uf=normalize(-CEN_),rt_=normalize(cross(UPN,abs(UPN.y)<.9?vec3(0.,1.,0.):vec3(1.,0.,0.)));
vec3 ub_=cross(UPN,Uf)+rt_*.35*smoothstep(.78,.97,abs(dot(Uf,UPN))),Ub=normalize(ub_-Uf*dot(ub_,Uf)),Uc=normalize(cross(Uf,Ub));vTopo=smoothstep(.3,.72,dot(Uf,UPN));float asp_=mix(.5,.74,vTopo);`;
  const VAR = 'varying vec3 vUb,vUc,vUf;varying vec2 vTx;varying float vEsp,vTopo;';
  const CARTAO = s => `vUb=Ub;vUc=Uc;vUf=Uf;{float sd=${s}*4.,ti=floor(sd);vEsp=fract(sd*2.)<.5?1.:-1.;vTx=(vec2(position.x*vEsp,position.y)*.5+.5+vec2(mod(ti,2.),floor(ti*.5)))*vec2(.5,.25);}`;
  // luz: L = Sol, U = para cima, V = do ponto para a câmera · devolve cor (dia) e opacidade
  const LUZ = `uniform sampler2D uNvT;
vec4 nuvemT(vec3 L,vec3 U,vec3 V,out float cl){vec4 t=texture2D(uNvT,vTx);if(vTopo>.01)t=mix(t,texture2D(uNvT,vTx+vec2(0.,.5)),vTopo);vec2 n=t.xy*2.-1.;n.x*=vEsp;vec3 N=vUb*n.x+vUc*n.y+vUf*sqrt(max(0.,1.-dot(n,n)));
float l=dot(N,L)*.5+.5;cl=clamp(t.b*.62+l*.5-.06-vTopo*(.12-.5*(dot(N,L)-dot(U,L))*step(0.,dot(U,L))),0.,1.);float co=pow(max(0.,dot(-V,L)),12.)*(1.-t.a*.75);
vec3 c=mix(vec3(.55,.63,.76),vec3(.86,.9,.96),smoothstep(.12,.55,cl));c=mix(c,vec3(1.,.995,.97),smoothstep(.45,.9,cl))+vec3(1.,.93,.8)*co*.5;return vec4(c,t.a);}`;
  return { EIXOS, VAR, CARTAO, LUZ, get tex() { return tex || assar(); } };
})();
