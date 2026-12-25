'use strict';
/* ============================================================
   MÓDULO: NuvSprite — as nuvens prontas do Desempenho e do Médio (no Ultra, reserva das volumétricas)
   Duas nuvens (cúmulos) são "esculpidas" em 3D uma única vez, ao abrir o jogo, com centenas de bolas de vários tamanhos, e fotografadas de 16 lados em volta e de cima.
   RG = para onde a superfície aponta (a luz do Sol se move nela) · B = claro/sombra própria · A = opacidade, com borda macia.
   No jogo cada nuvem são poucos cartões grandes. O cartão em pé gira para a câmera, mas mostra o LADO da nuvem que se vê dali: dar a volta nela mostra os outros lados,
   como num objeto de verdade. Com uma foto só, a mesma face girava junto com a nave. Quem esculpe é um Worker: o jogo não espera.
   ============================================================ */
const NuvSprite = (() => {
  const LADOS = 16, COL = 4, LIN = 9, floco = new THREE.DataTexture(new Uint8Array(4), 1, 1, THREE.RGBAFormat); let tex = null, bolas = null; // 2 nuvens × 16 lados + 2 vistas de cima = 34 quadros
  function esculpir() { // roda no Worker: não usa nada de fora
    const LW = 384, LH = 192, LADOS = 16, COL = 4, W = LW * COL, H = LH * 9, o = new Uint8Array(W * H * 4), base = 34, n = LW * LH, clamp = (v, a, b) => Math.max(a, Math.min(b, v));
    let a = 7; const r = () => { a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
    const alz = new Float32Array(n), sw = new Float32Array(n), sx = new Float32Array(n), sy = new Float32Array(n), sz = new Float32Array(n), de = new Float32Array(n);
    // BOLOTAS (nuvperto.js): quatro flocos soltos, cada um uma bola com as bolinhas dela, para a nuvem vista de perto
    const FL = 128, fl = new Uint8Array(FL * FL * 16), bolas = [];
    for (let q = 0; q < 4; q++) { const e = FL / 2 / 1.6, B = [[0, 0, 0, 1, 1]], X0 = (q & 1) * FL, Y0 = (q >> 1) * FL; for (let g = 0, i0 = 0; g < 2; g++) { const i1 = B.length; for (let i = i0; i < i1; i++) for (let k = 0; k < (g ? 6 : 13); k++) { const [x, y, z, R] = B[i], t = r() * 6.283, u = r() * 1.6 - .8, s = Math.sqrt(1 - u * u), R2 = R * (.32 + .26 * r()); B.push([x + Math.cos(t) * s * R * .85, y + Math.sin(t) * s * R * .85, z + u * R * .85, R2, g ? .5 : .75]); } i0 = i1; }
      for (let j = 0; j < FL; j++) for (let i = 0; i < FL; i++) { const x = (i + .5 - FL / 2) / e, y = (j + .5 - FL / 2) / e; let w = 1e-6, nx = 0, ny = 0, nz = 0, d0 = 0; for (const [bx, by, bz, R, f] of B) { const u = (x - bx) / R, v = (y - by) / R, d = u * u + v * v; if (d >= 1) continue; const h = Math.sqrt(1 - d), m = 1 - d, k = Math.exp((bz + h * R) * 2.6) * m; w += k; nx += k * u; ny += k * v; nz += k * h; d0 += m * m * f; }
        const p = ((Y0 + j) * FL * 2 + X0 + i) * 4; fl[p] = 127.5 + 127 * nx / w; fl[p + 1] = 127.5 + 127 * ny / w; fl[p + 2] = 255 * nz / w; fl[p + 3] = 255 * (1 - Math.exp(-d0 * .8)) * clamp((1.6 - Math.hypot(x, y)) / .25, 0, 1); } }
    for (let q = 0; q < 2; q++) {
      const B = [], tx = [...Array(4 + q)].map((_, i, l) => [118 * (-.72 + 1.44 * (i + .5 * r() + .25) / l.length), 66 * (r() - .5) * 1.1, .55 + .45 * r()]); // torres
      for (let i = 0; i < 38; i++) { const t = i * 2.39996 + r() * .6, d = Math.sqrt((i + .5) / 38), x = 118 * d * Math.cos(t), z = 66 * d * Math.sin(t); let h = .28; for (const [cx, cz, f] of tx) h = Math.max(h, f * Math.exp(-(((x - cx) / 38) ** 2) - ((z - cz) / 38) ** 2)); const R = 15 + 17 * h * (.6 + .6 * r()); B.push([x, base + R * .45 + r() * Math.max(0, 118 * h - R), z, R, 1]); }
      bolas.push(B.map(b => b.slice(0, 4)));
      for (let g = 0, i0 = 0; g < 2; g++) { const i1 = B.length; for (let i = i0; i < i1; i++) for (let k = 0; k < (g ? 6 : 13); k++) { const [x, y, z, R] = B[i], t = r() * 6.283, u = r() * 1.5 - .5, s = Math.sqrt(1 - u * u), R2 = R * (.32 + .26 * r()); B.push([x + Math.cos(t) * s * R * .85, Math.max(base + R2 * .3, y + u * R * .85), z + Math.sin(t) * s * R * .85, R2, g ? .5 : .75]); } i0 = i1; }
      for (let v = 0; v <= LADOS; v++) { const cima = v === LADOS, c = Math.cos(v / LADOS * 2 * Math.PI), s = Math.sin(v / LADOS * 2 * Math.PI), cel = cima ? 2 * LADOS + q : q * LADOS + v, X0 = cel % COL * LW, Y0 = (cel / COL | 0) * LH;
        alz.fill(-99); for (const l of [sw, sx, sy, sz, de]) l.fill(0);
        for (const [bx, by, bz, R, f] of B) { const x = LW / 2 + (cima ? bx : bx * c - bz * s), y = cima ? LH / 2 - bz : by, z = cima ? by - 90 : bx * s + bz * c, x0 = Math.max(1, Math.ceil(x - R)), x1 = Math.min(LW - 2, x + R | 0), y0 = Math.max(1, Math.ceil(y - R)), y1 = Math.min(LH - 2, y + R | 0), iR = 1 / R;
          for (let j = y0; j <= y1; j++) { const b = (j - y) * iR, b2 = b * b; for (let i = x0, k = j * LW + x0; i <= x1; i++, k++) { const u = (i - x) * iR, d = u * u + b2; if (d >= 1) continue; const h = Math.sqrt(1 - d), pz = z + h * R, m = 1 - d; de[k] += m * m * f; if (pz < alz[k] - 40) continue; if (pz > alz[k]) alz[k] = pz; const w = Math.exp(pz * .11) * m; sw[k] += w; sx[k] += w * u; sy[k] += w * b; sz[k] += w * h; } } }
        for (let j = 0; j < LH; j++) for (let i = 0; i < LW; i++) { const k = j * LW + i, p = ((Y0 + j) * W + X0 + i) * 4, w = sw[k] || 1, nx = sx[k] / w, ny = sw[k] ? sy[k] / w : .3, nz = sz[k] / w, t = clamp((j - base + 14) / 34, 0, 1), bo = clamp(Math.min(i / 14, (LW - 1 - i) / 14, (LH - 1 - j) / 10, cima ? j / 10 : 1), 0, 1);
          o[p] = 127.5 + 127 * nx; o[p + 1] = 127.5 + 127 * ny; o[p + 2] = 255 * (cima ? clamp(.12 + .72 * clamp((alz[k] + 60) / 105, 0, 1) + .2 * nz, 0, 1) : clamp(.18 + .55 * Math.sqrt(clamp((j - base) / 110, 0, 1)) + .3 * nz + .22 * ny - .1, 0, 1)); o[p + 3] = 255 * (1 - Math.exp(-de[k] * .8)) * (cima ? 1 : t * t * (3 - 2 * t)) * bo; }
      } }
    return { o, W, H, fl, FL, bolas };
  }
  function assar() {
    tex = new THREE.DataTexture(new Uint8Array(4), 1, 1, THREE.RGBAFormat); tex.magFilter = THREE.LinearFilter; tex.minFilter = THREE.LinearMipmapLinearFilter; tex.generateMipmaps = true; tex.needsUpdate = true; // até ficar pronta, transparente
    const pronta = ({ o, W, H, fl, FL, bolas: b }) => { floco.image = { data: fl, width: FL * 2, height: FL * 2 }; floco.magFilter = THREE.LinearFilter; floco.minFilter = THREE.LinearMipmapLinearFilter; floco.generateMipmaps = true; floco.needsUpdate = true; bolas = b; tex.dispose(); tex.image = { data: o, width: W, height: H }; tex.needsUpdate = true; NuvSprite.pronta = true; };
    try { const url = URL.createObjectURL(new Blob(['const f=' + esculpir + ';const r=f();postMessage(r,[r.o.buffer])'], { type: 'text/javascript' })), w = new Worker(url); w.onmessage = e => { pronta(e.data); w.terminate(); URL.revokeObjectURL(url); }; w.onerror = () => { w.terminate(); pronta(esculpir()); }; } catch (_) { pronta(esculpir()); }
    return tex;
  }
  // Cada nuvem são duas peças (position.z). 0 = CORPO: visto de lado ou de baixo fica em pé (inclina 20° no máximo) e gira em volta do eixo vertical, mostrando o lado certo; visto do alto
  // ele se inclina e vira a vista de cima, que fica parada no mundo. 1 = BASE: deitada, imóvel, só para quem está embaixo. Inclinar o corpo também para quem está embaixo
  // fazia a nuvem se levantar quando a nave passava por baixo ou por dentro.
  const geo = g => { g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 1, 1, -1, 1, -1, 1, 1, 1, 1, 1, -1, -1, 0, 1, -1, 0, -1, 1, 0, 1, 1, 0], 3)); g.setIndex([0, 2, 1, 1, 2, 3, 4, 5, 6, 5, 7, 6]); return g; };
  const VAR = 'varying vec3 vUb,vUc,vUf;varying vec4 vTx,vTc;varying vec2 vLo,vGi;varying float vEsp,vPl,vMx,vLado,vTopo,vAci,vPto;', cel = c => `vec2(mod(${c},${COL}.),floor(${c}/${COL}.))`, QT = `vec2(${COL}.,${LIN}.)`;
  // c: centro a partir da câmera · T: tamanho · s: sorteio da nuvem (0–1) · E, N: eixos dela no mundo (X e Z), que não mudam · U: para cima · A: altura (0–1). Devolve of_, o deslocamento do vértice
  const CARTAO = (c, T, s, E, N, U, A) => `vec3 of_=vec3(0.);{float sd=${s}*4.,fo=min(1.,floor(sd*.5)),c2=${2 * LADOS}.+fo;vEsp=fract(sd*2.)<.5?1.:-1.;vPl=position.z;
vec3 ch=-(${c}-${U}*dot(${c},${U})),hd=normalize(ch+${E}*.001),pc=normalize(-${c});float el=dot(pc,${U});vLado=smoothstep(.12,.6,length(ch)/${T});vAci=smoothstep(0.,.2,el);vTopo=smoothstep(.3,.72,el);vPto=uLm>0.?smoothstep(.73,.87,length(${c})/uLm):1.;vMx=0.;vGi=vec2(1.,0.);vTc=vec4(0.);
if(vPl>.5){vUb=${E};vUc=-${N};vUf=-${U};vLo=vec2(0.);vec2 lo=vec2(position.x*vEsp,position.y)*.5+.5;vTx.xy=(lo+${cel('c2')})/${QT};vTx.zw=vTx.xy;if(vAci<1.)of_=vUb*position.x+vUc*position.y*.5-${U}*.18*${A};}
else{vUb=cross(${U},hd);float tl=max(el,-.35);vUf=normalize(hd*sqrt(max(.0001,1.-tl*tl))+${U}*tl);vUc=cross(vUf,vUb);float asp=mix(.5,.8,vTopo),fi=atan(-dot(vUb,${N}),dot(vUb,${E}))*vEsp,k=fract(fi/6.2831853)*${LADOS}.,k0=min(floor(k),${LADOS - 1}.);vMx=smoothstep(.1,.9,k-k0);vGi=vec2(cos(fi),sin(fi));
float c0=fo*${LADOS}.+k0,c1=fo*${LADOS}.+mod(k0+1.,${LADOS}.);vec2 p=vec2(position.x*vEsp,position.y*asp),lo=vec2(p.x*.5+.5,p.y+.5);vLo=p;vTx=vec4((lo+${cel('c0')})/${QT},(lo+${cel('c1')})/${QT});
vec2 g=vec2(p.x*vGi.x-p.y*vGi.y,p.x*vGi.y+p.y*vGi.x);vTc=vec4((vec2(g.x*.5+.5,g.y+.5)+${cel('c2')})/${QT},g);of_=vUb*position.x+vUc*position.y*asp*mix(${A},1.,vTopo);}}`;
  const COR = `vec3 nuvemC(float b,float a,vec3 N,vec3 L,vec3 U,vec3 V,float vTopo,out float cl){float l=dot(N,L)*.5+.5;cl=clamp(b*.62+l*.5-.06-vTopo*(.12-.5*(dot(N,L)-dot(U,L))*step(0.,dot(U,L))),0.,1.);float co=pow(max(0.,dot(-V,L)),12.)*(1.-a*.75);
vec3 c=mix(vec3(.55,.63,.76),vec3(.86,.9,.96),smoothstep(.12,.55,cl));c=mix(c,vec3(1.,.995,.97),smoothstep(.45,.9,cl))+vec3(1.,.93,.8)*co*.5;return c;}`;
  // luz: L = Sol, U = para cima, V = do ponto para a câmera, d = distância em tamanhos da nuvem · devolve cor (dia) e opacidade
  const LUZ = COR + `uniform sampler2D uNvT;
vec4 junta(vec4 a,vec4 b,float k){float x=a.a*(1.-k),y=b.a*k,s=x+y;return vec4((a.rgb*x+b.rgb*y)/max(s,.001),s);}
vec4 nuvemT(vec3 L,vec3 U,vec3 V,float d,out float cl){float ev=-dot(U,V),pz=vPl>.5?smoothstep(.36,.68,ev)*smoothstep(.03,.2,d)*(1.-vAci):mix(1.-smoothstep(.42,.74,ev),1.,vAci)*mix(vLado,1.,vTopo)*smoothstep(.12,.55,d);pz*=vPto;if(pz<.01)discard;
vec4 t=texture2D(uNvT,vTx.xy);if(vMx>.001)t=junta(t,texture2D(uNvT,vTx.zw),vMx);
if(vPl>.5)t.b=.2+.3*t.b; /* por baixo: a base, mais escura */else{t.a*=step(abs(vLo.y),.495);if(vTopo>.01){vec4 c=texture2D(uNvT,vTc.xy);c.a*=step(abs(vTc.z),.99)*step(abs(vTc.w),.495);vec2 m=c.xy*2.-1.;c.xy=vec2(vGi.x*m.x+vGi.y*m.y,vGi.x*m.y-vGi.y*m.x)*.5+.5;t=junta(t,c,vTopo);}}
t.a*=pz;vec2 n=t.xy*2.-1.;n.x*=vEsp;vec3 N=vUb*n.x+vUc*n.y+vUf*sqrt(max(0.,1.-dot(n,n)));
vec3 c=nuvemC(t.b,t.a,N,L,U,V,vTopo,cl);return vec4(c,t.a);}`;
  return { geo, floco, COR, get bolas() { return bolas; }, VAR, CARTAO, LUZ, get tex() { return tex || assar(); } };
})();
