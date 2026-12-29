'use strict';
/* ============================================================
   MÓDULO: Ventania — o vento que se vê perto do chão, em todo mundo com ar e chão (todos os níveis de gráfico)
   LENÇÓIS: fios de areia que serpenteiam rente ao relevo · POEIRA: nuvens de terra que sobem, crescem e se desfazem
   FRENTES: de tempos em tempos uma rajada passa como uma parede baixa de poeira · REDEMOINHOS nos desertos · SOPRO da nave voando baixo
   A cor é a do chão daquele ponto (areia, terra, neve, cinza); mato segura a terra, chuva assenta tudo, no mar vira espuma fina.
   CLIMA: na chuva o pó assenta e o vento levanta respingo; nevasca varre a neve; tempestade de areia e cinza engrossam tudo;
   TORNADO: raro, só em temporal forte (na Terra e em mundos de chuva), em tempestade de areia e nos desertos mais ventosos. Desce da nuvem, anda, arrasta a nave que chega perto e some.
   CORTINAS: com vento forte em campo aberto, paredes de poeira de centenas de metros correm ao longe, no horizonte (areia, terra, neve; no mar, espuma).
   A placa move tudo: a CPU só escolhe onde cada peça nasce. Sem ar (Lua, Mercúrio...) não há vento. Só o tornado empurra a nave.
   ============================================================ */
const Ventania = (() => {
  const { scene } = Cena, lite = Cena.lite || Cena.coarse, V = () => new THREE.Vector3(), { clamp, suave } = Utils, sst = Paisagem.sst;
  const uT = { value: 0 }, uVel = { value: 20 }, uSol = { value: V() }, uRel = { value: V() }, AV = Ancora.nova(), comum = { uT, uSol, uRel, uAnc: { value: AV.A }, uHaze: Planetas.uHaze, uHazeK: Planetas.uHazeK };
  const RUIDO = `float hP(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
float nP(vec2 x){vec2 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);return mix(mix(hP(i),hP(i+vec2(1.,0.)),f.x),mix(hP(i+vec2(0.,1.)),hP(i+vec2(1.,1.)),f.x),f.y);}`;
  // luz do pó: sol de cima, brilho quando o Sol está atrás dele (o pó fino acende), névoa do ar por cima
  const LUZ = `uniform vec3 uSol,uHaze;uniform float uHazeK;
vec3 luzP(vec3 c,vec3 up,vec3 W){vec3 L=normalize(uSol),D=normalize(W);float n=dot(up,L),d=smoothstep(-.12,.35,n);vec3 r=c*(d*.95+.05)+c*vec3(1.,.42,.16)*exp(-pow((n-.03)/.09,2.))*.35+c*vec3(1.,.9,.7)*pow(max(dot(D,L),0.),6.)*.55*d;
return mix(r,uHaze,clamp(1.-exp(-length(W)*uHazeK),0.,1.));}`;
  const por = (geo, vs, fs, un, ord) => { const m = new THREE.Mesh(geo, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: Object.assign({}, comum, un), vertexShader: vs, fragmentShader: 'precision highp float;' + fs })); m.frustumCulled = false; m.visible = false; m.renderOrder = ord; if (Cena.ultra) m.layers.set(1); scene.add(m); return m; };

  // ---------- LENÇÓIS: fita de 8 trechos assentada no relevo
  const NL = lite ? 16 : 44, TR = 8, VL = (TR + 1) * 2, gL = new THREE.BufferGeometry(), lp = new Float32Array(NL * VL * 3), ls = new Float32Array(NL * VL * 4).fill(-1e3), lc = new Float32Array(NL * VL * 4);
  { const ix = []; for (let i = 0; i < NL; i++) for (let k = 0; k < TR; k++) { const a = i * VL + k * 2; ix.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); } gL.setIndex(ix); }
  const atL = [['position', lp, 3], ['aS', ls, 4], ['aQ', lc, 4]].map(([n, a, k]) => { const b = new THREE.BufferAttribute(a, k).setUsage(THREE.DynamicDrawUsage); gL.setAttribute(n, b); return b; });
  const lencol = por(gL, `attribute vec4 aS,aQ;uniform vec3 uRel,uAnc;uniform float uT;varying vec3 vW,vU,vC;varying vec2 vS;varying float vA,vQ;
void main(){float k=(uT-aS.z)/aS.w;vS=aS.xy;vC=aQ.rgb;vQ=aQ.a;vU=normalize(position+uAnc);vW=position+uRel;float d=length(vW);
vA=k<0.||k>1.?0.:smoothstep(0.,.25,k)*smoothstep(1.,.6,k)*smoothstep(10.,34.,d)*smoothstep(270.,110.,d);
if(vA<.004){gl_Position=vec4(2.,2.,2.,1.);return;}gl_Position=projectionMatrix*vec4(mat3(viewMatrix)*(vW+vU*(.3+d*.008)),1.);}`,
  RUIDO + LUZ + `uniform float uT,uVel;varying vec3 vW,vU,vC;varying vec2 vS;varying float vA,vQ;
void main(){float x=vS.x*96.,q=fract(vQ*7.31)*50.,f=x-uT*uVel;float w=vS.y+(nP(vec2(f*.022+q,uT*.25))-.5)*1.5+(nP(vec2(f*.07,q))-.5)*.5; // o fio inteiro serpenteia e corre
float a=smoothstep(.75,.0,abs(w))*smoothstep(.28,.8,nP(vec2(f*.05,w*2.2+q)))*(.35+.65*smoothstep(.25,.75,nP(vec2(f*.13,w*9.+q))));
a*=smoothstep(0.,.22,vS.x)*smoothstep(1.,.7,vS.x)*smoothstep(1.,.8,abs(vS.y))*vA*fract(vQ);if(a<.01)discard;gl_FragColor=vec4(luzP(vC*1.12,vU,vW),min(a,.8));}`, { uVel }, 3);

  // ---------- POEIRA: 4 desenhos de nuvem num quadro só; com a idade ela cresce e se rasga
  const tx = (() => { const S = 128, d = new Uint8Array(S * S * 4), vn = Utils.vn; for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) { const u = (x % 64) / 32 - 1 + 1 / 64, v = (y % 64) / 32 - 1 + 1 / 64, q = (x >> 6) + (y >> 6) * 2, n = vn(u * 2.2 + q * 17 + 9, v * 2.2 + 40) * .5 + vn(u * 4.7 + q * 31 + 5, v * 4.7 + 80) * .3 + vn(u * 10 + q * 7 + 3, v * 10 + 20) * .2, r = Math.hypot(u, v); d[(y * S + x) * 4] = 255 * clamp((n * 1.25 + .1) * suave(1, .25, r + (n - .5) * .35), 0, 1); d[(y * S + x) * 4 + 3] = 255; }
    const t = new THREE.DataTexture(d, S, S); t.magFilter = t.minFilter = THREE.LinearFilter; t.needsUpdate = true; return t; })();
  const NP = lite ? 66 : Cena.ultra ? 230 : 170, gP = new THREE.InstancedBufferGeometry(); gP.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, -1, 1, 0, 1, 1, 0], 3)); gP.setIndex([0, 1, 2, 1, 3, 2]); gP.instanceCount = NP;
  const [pP, pV, pC, pH] = ['aP', 'aV', 'aC', 'aH'].map(n => { const b = new THREE.InstancedBufferAttribute(new Float32Array(NP * 4), 4).setUsage(THREE.DynamicDrawUsage); gP.setAttribute(n, b); return b; }); for (let i = 0; i < NP; i++) pP.array[i * 4 + 3] = -1e3;
  // aP: nascimento · aV: até onde vai / vida · aC: cor, tamanho · aH: quanto sobe, semente, força, base
  const VSP = `attribute vec4 aP,aV,aC,aH;uniform vec3 uRel,uAnc;uniform float uT;varying vec2 vQ;varying vec3 vW,vU,vC;varying float vA,vK,vH;
void main(){float t=uT-aP.w,k=t/aV.w;if(k<0.||k>1.){gl_Position=vec4(2.,2.,2.,1.);return;}
vec3 b=aP.xyz+aV.xyz*(aH.w>0.?1.-exp(-k*aH.w):k);vU=normalize(b+uAnc);float s=aC.w*(.35+.65*sqrt(k)),al=s*.34+aH.x*(aH.w>0.?1.-exp(-k*4.):k*k);vec3 c=b+uRel+vU*al;float d=length(c);vec3 D=c/d,r=normalize(cross(vU,D)),u=normalize(cross(D,r));if(dot(u,vU)<0.)u=-u;
float cs=cos((k-.5)*(fract(aH.y*3.7)-.5)*1.6),sn=sin((k-.5)*(fract(aH.y*3.7)-.5)*1.6);vec2 q=mat2(cs,sn,-sn,cs)*position.xy;vW=c+r*q.x*s*2.1+u*q.y*s*.78;vH=dot(vW-(b+uRel),vU);
vQ=(position.xy*.49+.5)*.5+.5*vec2(mod(floor(aH.y*4.),2.),floor(aH.y*2.));vC=aC.rgb;vK=k;vA=aH.z*smoothstep(0.,aH.w>0.?.04:.14,k)*smoothstep(1.,.45,k)*(aH.w>0.?smoothstep(s*.4+3.,s*.8+11.,d):smoothstep(s*.5+3.,s*1.6+16.,d))*smoothstep(420.,230.,d);
if(vA<.004){gl_Position=vec4(2.,2.,2.,1.);return;}gl_Position=projectionMatrix*vec4(mat3(viewMatrix)*vW,1.);}`, FSP = LUZ + `uniform sampler2D tP;varying vec2 vQ;varying vec3 vW,vU,vC;varying float vA,vK,vH;
void main(){float n=texture2D(tP,vQ).r,e=vK*.34,a=smoothstep(.06+e,.62+e*.7,n)*vA*smoothstep(-.6,3.2,vH);if(a<.008)discard;gl_FragColor=vec4(luzP(vC*(.8+.28*n)*mix(.84,1.1,smoothstep(0.,9.,vH)),vU,vW),a);}`, poeira = por(gP, VSP, FSP, { tP: { value: tx } }, 5);
  // ---------- CORTINAS: as mesmas nuvens, dez vezes maiores e longe (some a menos de ~300 u: ali quem aparece é a poeira de perto)
  const NC = lite ? 36 : Cena.ultra ? 220 : 140, gC = new THREE.InstancedBufferGeometry(); gC.setAttribute('position', gP.attributes.position); gC.setIndex(gP.index); gC.instanceCount = NC;
  const [cP, cV, cC, cH] = ['aP', 'aV', 'aC', 'aH'].map(n => { const b = new THREE.InstancedBufferAttribute(new Float32Array(NC * 4), 4).setUsage(THREE.DynamicDrawUsage); gC.setAttribute(n, b); return b; }); for (let i = 0; i < NC; i++) cP.array[i * 4 + 3] = -1e3;
  const troca = (s, l) => l.reduce((a, [x, y]) => { if (!a.includes(x)) throw Error('cortina: ' + x); return a.replace(x, y); }, s);
  const longe = por(gC, troca(VSP, [['varying float vA,vK,vH;', 'varying float vA,vK,vH,vE;varying vec2 vP;'], ['void main(){', 'void main(){vP=position.xy;vE=aH.y;'], ['-.5)*1.6),sn', '-.5)*.16),sn'], ['-.5)*1.6);vec2', '-.5)*.16);vec2'], ['s*2.1+u*q.y*s*.78', 's*3.6+u*q.y*s*.45'], ['smoothstep(420.,230.,d)', 'smoothstep(3000.,2100.,d)*smoothstep(260.,620.,d)'], [':smoothstep(s*.5+3.,s*1.6+16.,d)', ':1.']]),
    RUIDO + LUZ + `uniform float uT;varying vec2 vP;varying vec3 vW,vU,vC;varying float vA,vK,vH,vE;
void main(){vec2 p=vP;float s=vE*40.,x=p.x*3.-uT*.22,n=nP(vec2(x*1.3+s,p.y*1.6+s))*.6+nP(vec2(x*3.1-uT*.3+s,p.y*4.+p.x*1.2))*.4,fio=nP(vec2(x*1.1-uT*.5+s,(p.y-p.x*.12)*13.+n*3.)); // fios compridos, quase deitados, correndo com o vento
float y=p.y*.5+.5,a=smoothstep(1.,.35,abs(p.x))*smoothstep(1.,.3,y+(n-.5)*.9)*smoothstep(.2,.6,n*.62+fio*.5)*smoothstep(-2.,20.,vH)*vA;if(a<.008)discard;
vec3 c=luzP(mix(vC,vec3(dot(vC,vec3(.333))),.25)*(.86+.4*fio),vU,vW*.3);gl_FragColor=vec4(c,min(a,.9)); /* a bruma conta só um terço: inteira, a cortina ficava da cor do horizonte e não se via */}`, {}, 4);

  // ---------- REDEMOINHOS: funil torto, duas cascas girando
  const ND = lite ? 2 : 3, gD = new THREE.CylinderGeometry(1, 1, 1, 28, 16, true).translate(0, .5, 0), funis = [];
  for (let i = 0; i < ND; i++) funis.push({ dir: V(), vida: 0, max: 1, cor: new THREE.Color(), r: 1, m: por(gD, `uniform vec3 uRel,uB;uniform float uT,uAlt,uRa,uSe,uEsc;uniform vec3 uE,uN,uU;varying vec3 vW,vU,vN;varying vec2 vS;
void main(){float h=position.y,w=uRa*(.42+1.35*pow(h,1.3)+.8*exp(-h*13.)+uEsc*4.*pow(h,9.));vec2 c=position.xz*w+vec2(sin(uT*.7+uSe+h*2.6),cos(uT*.53+uSe+h*2.1))*h*uRa*1.5;vU=uU;vW=uRel+uE*c.x+uN*c.y+uU*(h*uAlt-1.);vN=uE*position.x+uN*position.z;vS=vec2(0.,h);gl_Position=projectionMatrix*vec4(mat3(viewMatrix)*vW,1.);}`,
  RUIDO + LUZ + `uniform float uT,uSe,uA,uGi,uEsc;uniform vec3 uCor,uE,uN;varying vec3 vW,vU,vN;varying vec2 vS;
void main(){vec3 nn=normalize(vN);float vF=abs(dot(nn,normalize(vW)));float an=atan(dot(nn,uN),dot(nn,uE))+uT*uGi-vS.y*4.,h=vS.y;vec2 p=vec2(cos(an),sin(an));float n=nP(p*1.5+vec2(uSe+h*2.2,h*2.6-uT*1.1))*.55+nP(p*3.4+vec2(h*3.6-uT*1.9,uSe-h*3.))*.45;
float a=smoothstep(.12,.62,n)*smoothstep(.0,.6,vF)*(1.-smoothstep(mix(.35,.86,uEsc),1.,h))*uA*mix(1.,smoothstep(12.,75.,length(vW)),uEsc);a=mix(a,min(1.,a*1.5),uEsc);if(a<.01)discard;gl_FragColor=vec4(luzP(uCor*(.8+.4*n)*mix(1.,.55+.45*vF*n+.25*(1.-h),uEsc),vU,vW),a);}`, { uB: { value: V() }, uE: { value: V() }, uN: { value: V() }, uU: { value: V() }, uAlt: { value: 60 }, uRa: { value: 6 }, uSe: { value: i * 13.7 }, uA: { value: 0 }, uCor: { value: new THREE.Color() }, uGi: { value: 4.2 }, uEsc: { value: 0 } }, 4) });

  // TORNADO: o mesmo funil, enorme, em duas cascas; uEsc = 1 é a coluna cheia até a nuvem
  const tor = { vida: 0, max: 1, esp: 30 + Math.random() * 70 /* s dentro do temporal: a nave atravessa um em ~1 min */, dir: V(), cor: new THREE.Color(), r: 20, alt: 330, vira: 0, ac: 0, c: [1, 1, 1], m: [0, 1].map(i => { const m = funis[0].m.clone(); m.material = funis[0].m.material.clone(); Object.assign(m.material.uniforms, comum); m.material.uniforms.uEsc.value = 1; m.material.uniforms.uGi.value = i ? 1.5 : 2.3; m.material.uniforms.uSe.value = 5 + i * 9; m.renderOrder = 4; m.visible = false; scene.add(m); return m; }) };

  // ---------- CHÃO: cor e quanto pó solta (0 = nada) na direção d
  const chaoR = { k: 0, c: [1, 1, 1], neve: false, mar: false };
  // o clima decide o que o vento carrega
  let po = 0, molha = 0, neva = 0, tempest = 0;
  const RESP = [.8, .85, .9];
  function medir(d, seca) { const o = medir0(d, seca); if (molha > .12 && !o.neve) { o.mar = false; o.c = RESP; o.nev = true; o.k = Math.max(o.k * (1 - molha), .25 + .55 * molha * suave(.3, 1, forca)); } else if (neva > .1 && !o.neve && !o.mar) { o.k = Math.max(o.k, .35 + .6 * neva); o.c = [.92, .95, 1]; o.nev = true; } return o; }
  function medir0(d, seca) {
    const o = chaoR; o.neve = o.mar = o.nev = false; const m = mundo, c = m.campo(d.x, d.y, d.z), la = Math.abs(d.y);
    if (m.terra) {
      const cap = suave(.74, .82, la); if (c.pista > .01 || c.cid > .16) { o.k = .16; o.c = [.62, .58, .52]; return o; }
      if (cap < .5 && (c.v < .001 || c.lago > 0 || c.rio < .039)) { o.k = c.v < -.02 ? .3 * suave(.75, 1.2, forca) : 0; o.mar = true; o.c = [.9, .95, 1]; return o; }
      const alta = c.v * (.42 + .58 * suave(170, 430, c.h)); if (cap > .5 || c.v > .02 && (alta > .56 || Mundos.inverno(d.x, d.y, d.z) > .5)) { /* neve também no alto das serras e no inverno: ali voava areia e nascia redemoinho de deserto */ o.k = 1; o.neve = true; o.c = [.93, .96, 1]; return o; }
      const ar = Math.max(suave(.45, .72, c.u), 1 - suave(.004, .02, c.v)), g = m.cor(la, Math.max(c.u, ar * .72)); o.k = .3 + .8 * ar; o.k *= seca; const t = .35 * (1 - ar); o.c = [g[0] * (1 - t) + .66 * t + .04, g[1] * (1 - t) + .5 * t + .02, g[2] * (1 - t) + .36 * t + .02]; if (ar < .5) o.c = [.6 + g[0] * .1, .49 + g[1] * .1, .35 + g[2] * .1]; return o;
    }
    const S = m.S; if (S.molhado && !S.marT && la < S.cap - .01 && (c.v < .001 || c.lago > 0 || c.rio < .039)) { o.k = 0; return o; }
    if (S.tipo === 'gelo' || la > S.cap) { o.k = 1; o.neve = true; o.c = S.pal[10] || [.93, .96, 1]; return o; }
    const g = m.cor(la, c.u), ar = S.dens > .2 && S.tipo !== 'deserto' ? suave(.4, .7, c.u) : 1; o.k = (.35 + .75 * ar) * (S.tipo === 'lava' ? .8 : 1) * seca; const e = S.tipo === 'lava' ? 0 : .16; o.c = [g[0] * (1 - e) + e, g[1] * (1 - e) + e * .95, g[2] * (1 - e) + e * .85]; return o;
  }

  // pó no ar é mais claro e menos vivo que o chão de onde saiu
  function solo(d, seca) { const o = medir(d, seca); if (o.k > 0 && !o.neve && !o.nev && !o.mar) { const c = o.c, l = c[0] * .35 + c[1] * .5 + c[2] * .15; o.c = [0, 1, 2].map(i => clamp((c[i] * .62 + l * .38) * 1.02 + [.1, .085, .07][i], 0, .98)); } return o; }
  let mundo = null, P0 = null, forca = 0, raj = 0, proxF = 4, frente = null, iP = 0, iL = 0, acP = 0, acL = 0, acS = 0, ativo = false, sujo = false;
  const dir = V(), up = V(), lado = V(), f = V(), a = V(), b = V(), c3 = V(), d3 = V(), loc = V(), cen = V(), Y = new THREE.Vector3(0, 1, 0);
  const altura = d => superf0(P0, d); let superf0 = null;
  // assenta um ponto (relativo ao centro) no relevo
  const assentar = p => { const d = d3.copy(p).normalize(); return p.copy(d).multiplyScalar(altura(d)); };
  function limpar() { for (let i = 0; i < NP; i++) pP.array[i * 4 + 3] = -1e3; for (let i = 0; i < NL * VL; i++) ls[i * 4 + 2] = -1e3; for (let i = 0; i < NC; i++) cP.array[i * 4 + 3] = -1e3; for (const x of [pP, cP, ...atL]) { x.clearUpdateRanges(); x.needsUpdate = true; } for (const u of funis) { u.vida = 0; u.m.visible = false; } frente = null; }
  // MORRO NO CAMINHO: as peças andam em linha reta. Devolve quantos segundos dá para andar antes de o chão subir mais que lim (sem isto elas entravam no morro e saíam do outro lado)
  const v2 = V(); function ateMorro(p, vx, vida, lim) { const h = p.length(), N = 5; for (let i = 1; i <= N; i++) if (altura(v2.copy(p).addScaledVector(vx, vida * i / N).normalize()) - h > lim) return vida * (i - 1) / N; return vida; }
  // CABE? a peça da cortina é um plano que chega a 3,6 vezes o tamanho para cada lado. Com morro dentro dessa largura, aparecia um pedaço dele saindo da montanha; com vale, ficava solta no ar
  function cabe(p, tam) { const h = p.length(); for (let i = 0; i < 12; i++) { const a = i * .524, r = tam * (i & 1 ? 3.2 : 1.7), e = altura(v2.copy(p).addScaledVector(dir, Math.cos(a) * r).addScaledVector(lado, Math.sin(a) * r).normalize()) - h; if (e > tam * .22 + 12 || e < -tam * .5 - 40) return false; } return true; }
  // o caminho inteiro: a peça vai em linha reta do começo ao fim, já encostados no chão
  function caminho(p, vx, vida, tam) { v2b.copy(p).addScaledVector(vx, vida); assentar(v2b); for (const f of [.33, .66, 1]) if (!cabe(v4.copy(p).lerp(v2b, f), tam)) return false; return true; }
  // a poeira de perto é pequena: basta olhar os quatro lados no meio e no fim
  function livre(p, vx, vida, tam) { v2b.copy(p).addScaledVector(vx, vida); assentar(v2b); for (const f of [.4, .8]) { v4.copy(p).lerp(v2b, f); const h = v4.length(), r = tam * 1.8; for (let i = 0; i < 4; i++) if (altura(v2.copy(v4).addScaledVector(i & 1 ? dir : lado, i & 2 ? r : -r).normalize()) - h > tam * .5 + 3) return false; } return true; }
  const v4 = V(), OG = Orografia.novo(), v2b = V(), oro = p => { Orografia.em(altura, p, dir, OG); OG.k = clamp(OG.k / Alturas.estado.exp, .2, 1.6); /* a força já vem com o que o morro faz no lugar da nave */ return OG; }, v3 = V();
  // cortina: uma peça da parede de poeira que corre ao longe
  let iC = 0, proxC = 1; const paredes = [];
  function cortina(p, vx, tam, sobe, alfa, vida, c) { const O = oro(p); if (O.abrigo > .6) return; /* atrás do morro não venta para tanto */ vx = Orografia.desviar(v3.copy(vx), O); alfa *= Math.min(1.15, O.k); const T0 = tam; while (!cabe(p, tam)) if ((tam *= .6) < 22) return; /* em terreno apertado, peças menores */
    { const v0 = vida; vida = ateMorro(p, vx, vida, tam * .3 + 12); for (;;) { if (vida < v0 * .3) { if ((tam *= .6) < 22) return; vida = ateMorro(p, vx, v0, tam * .3 + 12); if (vida < v0 * .3) return; } if (caminho(p, vx, vida, tam)) break; vida *= .7; } } sobe *= tam / T0; const j = iC++ % NC * 4; b.copy(p).addScaledVector(vx, vida); assentar(b); cP.array.set([p.x - AV.A.x, p.y - AV.A.y, p.z - AV.A.z, uT.value], j); cV.array.set([b.x - p.x, b.y - p.y, b.z - p.z, vida], j); cC.array.set([c[0], c[1], c[2], tam], j); cH.array.set([sobe, Math.random(), alfa, 0], j); for (const x of [cP, cV, cC, cH]) { x.addUpdateRange(j, 4); x.needsUpdate = true; } }
  // campo aberto? o chão não pode subir nem descer muito em volta de p
  const v1 = V(); function aberto(p, L, dh) { const h = p.length(); for (const [x, y] of [[L, 0], [-L, 0], [0, L], [0, -L]]) if (Math.abs(altura(v1.copy(p).addScaledVector(dir, x).addScaledVector(lado, y).normalize()) - h) > dh) return false; return true; }
  // nuvem: p (relativo ao centro, já no chão) · vel: quanto anda por segundo · tam, sobe, alfa, vida
  function nuvem(p, vx, tam, sobe, alfa, vida, s, freia = 0) { // freia: sai depressa e para (o pó puxado pela nave)
    if (!freia) { const O = oro(p); if (Math.random() < O.abrigo * .8) return; vx = Orografia.desviar(v3.copy(vx), O).multiplyScalar(O.k); alfa *= Math.min(1.2, O.k); sobe *= 1 + 1.5 * O.crista + O.sobe; /* na crista o pó e a neve se soltam para cima */ const v0 = vida; vida = ateMorro(p, vx, vida, 9 + tam * .5); if (vida < v0 * .4) return; if (!livre(p, vx, vida, tam)) { tam *= .55; if (!livre(p, vx, vida, tam)) return; } } const i = iP++ % NP, j = i * 4; b.copy(p).addScaledVector(vx, freia ? vida / freia : vida); assentar(b); pP.array.set([p.x - AV.A.x, p.y - AV.A.y, p.z - AV.A.z, uT.value], j); pV.array.set([b.x - p.x, b.y - p.y, b.z - p.z, vida], j); pC.array.set([s.c[0], s.c[1], s.c[2], tam], j); pH.array.set([sobe, Math.random(), alfa, freia], j); for (const x of [pP, pV, pC, pH]) { x.addUpdateRange(j, 4); x.needsUpdate = true; }
  }
  function fita(p, L, W, s, k) { // p: começo da fita; segue o vento
    const i = iL++ % NL, vida = 2.6 + Math.random() * 2.2, q = Math.random(); let o = i * VL;
    for (let t = 0; t <= TR; t++) for (let w = -1; w <= 1; w += 2) { a.copy(p).addScaledVector(dir, L * t / TR).addScaledVector(lado, W * w); assentar(a); lp.set([a.x - AV.A.x, a.y - AV.A.y, a.z - AV.A.z], o * 3); ls.set([t / TR, w, uT.value, vida], o * 4); lc.set([s.c[0], s.c[1], s.c[2], Math.floor(q * 40) + Math.min(.95, k)], o * 4); o++; }
    for (const x of atL) { x.addUpdateRange(i * VL * x.itemSize, VL * x.itemSize); x.needsUpdate = true; }
  }
  for (const x of [pP, pV, pC, pH, cP, cV, cC, cH, ...atL]) x.onUpload(() => x.clearUpdateRanges());
  // ponto ao acaso em volta do foco; a maior parte na frente da câmera
  function sortear(out, r0, r1) { const g = Math.random() < .78 ? (Math.random() - .5) * 2.2 : Math.random() * 6.283, r = r0 + (r1 - r0) * Math.sqrt(Math.random()); out.copy(loc).addScaledVector(f, Math.cos(g) * r).addScaledVector(c3, Math.sin(g) * r); return assentar(out); }

  const entrar = (P, m) => { if (P !== P0 || m !== mundo) { P0 = P; mundo = m; limpar(); } };
  // s: { dt, P, pos, cam, vel, speed, alt, superf, ativo, chuva }
  function atualizar(s) {
    const dt = s.dt, P = s.P, rel = P && P.mesh.userData && P.mesh.userData.rel, S = rel && rel.S, terra = P && P.nome === 'Terra', m = s.ativo && P && !P.vazio && !P.sol && P.rho0 > 0 && P.tipo !== 'gas' && (terra || S) ? Paisagem.chao(P) : null;
    if (dt > 0 && (uT.value += dt) > 5000) { uT.value = 0; limpar(); } tornado(s, m, P);
    let perto = 0; if (m) { cen.copy(P.mesh.position); up.copy(s.cam.position).sub(cen); const r = up.length(); up.multiplyScalar(1 / r); superf0 = s.superf; const h = r - s.superf(P, up); perto = suave(420, 160, h); }
    if (!(perto > 0)) { if (ativo) { ativo = false; limpar(); lencol.visible = poeira.visible = longe.visible = false; paredes.length = 0; } raj = 0; res.k = res.po = 0; res.som = res.tor; return; }
    const cl = s.clima; molha = cl.chuva; neva = cl.neve; tempest = cl.tipo === 'areia' ? cl.v : cl.tipo === 'cinza' ? cl.v * .35 : 0;
    entrar(P, m); if (AV.em(loc.copy(s.cam.position).sub(cen))) { Ancora.mover(pP.array, 4, AV.d); Ancora.mover(lp, 3, AV.d); Ancora.mover(cP.array, 4, AV.d); for (const x of [pP, cP, atL[0]]) { x.clearUpdateRanges(); x.needsUpdate = true; } } ativo = true; if (!(dt > 0)) return;
    uSol.value = m.sol.value;
    // direção e força: o mesmo vento da grama e das nuvens; mundos com vento próprio sopram para leste, como o empurrão deles
    const pf = Sensacoes.perfil(P), W = Vento.u.uVD.value; if (pf.vento) { a.crossVectors(Y, up); if (a.lengthSq() > 1e-4) W.lerp(a.normalize(), Math.min(1, dt * .5)).normalize(); }
    dir.copy(W).addScaledVector(up, -W.dot(up)); if (dir.lengthSq() < 1e-4) dir.set(1, 0, 0).addScaledVector(up, -up.x); dir.normalize(); lado.crossVectors(up, dir).normalize();
    const mult = pf.vento ? clamp(pf.vento / 17, .8, 2) : terra ? 1 : clamp(.6 + P.rho0 * .3, .4, 1); forca = Math.min(1.9, Vento.u.uVF.value * mult + neva * .4 + tempest * .8); raj = Math.max(0, raj - dt * .45);
    const F = Math.min(2.2, forca * (1 + raj * .45)), /* rajada: até 1,6 vez o vento médio, como a de verdade; teto de 167 km/h */ k = suave(.18, .95, F) * perto, vel = Vento.vel(F), seca = 1 - clamp(molha * 1.6, 0, .92); uVel.value = 26; res.k = k; res.F = F; res.vel = vel;
    // foco: onde a nave estará daqui a pouco; f = para onde a câmera olha, rente ao chão
    loc.copy(s.pos).sub(cen); a.copy(s.vel).addScaledVector(up, -s.vel.dot(up)); if (a.length() > 220) a.setLength(220); loc.addScaledVector(a, .9); f.set(0, 0, -1).applyQuaternion(s.cam.quaternion); f.addScaledVector(up, -f.dot(up)); if (f.lengthSq() < 1e-3) f.copy(dir); f.normalize(); c3.crossVectors(f, up);
    const V0 = c1.copy(dir).multiplyScalar(vel);
    let n = 0; acL = Math.min(6, acL + dt * k * NL / 3.2); while (acL > 1 && n++ < 4) { acL--; sortear(p1, 8, 210); const g = solo(d3.copy(p1).normalize(), seca); if (g.k > .12 && !g.mar && aberto(p1, 45, 9)) fita(p1.addScaledVector(dir, -48), 80 + Math.random() * 40, 7 + Math.random() * 9, g, (.3 + .65 * k) * Math.min(1, g.k + .1)); res.cor = g.c; res.solo = g.k; po = g.neve || g.nev ? 0 : g.k; }
    n = 0; acP = Math.min(8, acP + dt * k * k * NP / 9); while (acP > 1 && n++ < 5) { acP--; sortear(p1, 14, 230); const g = solo(d3.copy(p1).normalize(), seca); if (g.k > .05 && Math.random() < g.k) nuvem(p1, V0, (8 + Math.random() * 11) * (.7 + .5 * k), 3 + 9 * k * Math.random(), (g.mar ? .2 : .16 + .28 * k) * Math.min(1, .45 + g.k * .6), 3.4 + Math.random() * 3, g); }
    // FRENTE de rajada: nasce contra o vento e atravessa a cena
    proxF -= dt * (.35 + k); if (!frente && proxF <= 0 && k > .16) { proxF = 9 + Math.random() * 13; frente = { p: V().copy(loc).addScaledVector(dir, -190).addScaledVector(lado, (Math.random() - .5) * 90), t: 0, T: 7, ac: 0, W: 90 + Math.random() * 70, g: .55 + Math.random() * .45 }; }
    if (frente) { const o = frente; o.t += dt; o.p.addScaledVector(dir, vel * 1.25 * dt); if (o.t > o.T) frente = null; else { const dist = a.copy(s.pos).sub(cen).sub(o.p).dot(dir); if (Math.abs(dist) < 55) raj = Math.min(1, raj + dt * 1.6 * o.g);
      o.ac += dt * (lite ? 6 : 17) * (.4 + k); n = 0; while (o.ac > 1 && n++ < 4) { o.ac--; const l = (Math.random() - .5) * 2; p1.copy(o.p).addScaledVector(lado, l * o.W).addScaledVector(dir, -Math.abs(l) * 34 + (Math.random() - .5) * 22); assentar(p1); const g = solo(d3.copy(p1).normalize(), seca); if (g.k > .1 && Math.random() < g.k + .15) nuvem(p1, V0, (11 + Math.random() * 13) * (.7 + .5 * k), 8 + 20 * k * Math.random(), (g.mar ? .25 : .34 + .3 * k) * Math.min(1, .4 + g.k * .65) * o.g, 3.6 + Math.random() * 2.4, g); } } }
    // CORTINAS ao longe: só com vento forte e em campo aberto. Cada uma é uma mancha baixa que solta peças espalhadas enquanto corre (em linha e altas, pareciam uma parede indo embora)
    { const fo = suave(.6, 1.15, F); proxC -= dt * fo; if (proxC <= 0 && paredes.length < (lite ? 2 : 5)) { proxC = .8 + Math.random() * 2.4;
        for (let q = 0; q < 10; q++) { sortear(p1, 520, 1700); const g = solo(d3.copy(p1).normalize(), seca); if (g.k < .15 || !aberto(p1, 220, 80)) continue; paredes.push({ p: V().copy(p1).addScaledVector(dir, -150), h0: p1.length(), t: 0, T: 12 + Math.random() * 9, W: 220 + Math.random() * 260, ac: 1, c: g.c.slice(), a: (g.mar ? .5 : .3 + .7 * Math.min(1, g.k)) * (.55 + .45 * fo), h: g.mar ? .3 : (.6 + .6 * Math.random()) * (.1 + .9 * Math.min(1, g.k)), b: .35 + .65 * Math.min(1, g.k) }); /* chão com mato solta pouco pó: cortina baixa, senão tingia o céu */ break; } }
      for (let q = paredes.length - 1; q >= 0; q--) { const o = paredes[q]; o.t += dt; if (o.t > o.T) { paredes.splice(q, 1); continue; } o.p.addScaledVector(dir, vel * 1.3 * dt); if (altura(v2.copy(o.p).normalize()) - o.h0 > 90) { paredes.splice(q, 1); continue; } /* chegou ao morro: a parede acaba ali */ o.ac += dt * (lite ? 1.6 : 4); while (o.ac > 1) { o.ac--; const l = (Math.random() - .5) * 2; p1.copy(o.p).addScaledVector(lado, l * o.W).addScaledVector(dir, (Math.random() - .5) * o.W * 1.7); assentar(p1); cortina(p1, c2.copy(dir).multiplyScalar(vel * 1.3), (90 + Math.random() * 120) * o.b, (12 + Math.random() * 34) * o.h, o.a * .6 * (1 - .5 * l * l) * suave(0, 3, o.t) * suave(o.T, o.T - 4, o.t), 9 + Math.random() * 5, o.c); } } }
    // SOPRO da nave: rasante, o ar empurrado levanta o chão numa cortina atrás dela. A nave não desce de ~26 u sobre a terra: o alcance tem de passar disso
    { a.copy(s.pos).sub(cen); const r = a.length(); d3.copy(a).multiplyScalar(1 / r); const h = r - altura(d3); if (h < 52 && s.speed > 24) { const q = Math.min(1, (1 - h / 52) * 1.7) * clamp(s.speed / 170, .3, 1.6); acS = Math.min(4, acS + dt * q * (lite ? 13 : 32));
      while (acS > 1) { acS--; const l = Math.random() < .5 ? -1 : 1; b.crossVectors(s.nose, up).normalize(); p1.copy(a).addScaledVector(s.vel, -Math.random() * dt).addScaledVector(s.nose, Math.random() * (12 + s.speed * .1)).addScaledVector(b, l * (1 + Math.random() * 4)); assentar(p1); const g = solo(d3.copy(p1).normalize(), seca); if (g.k > .1 && !g.mar) nuvem(p1, c2.copy(b).multiplyScalar(l * (14 + 16 * Math.random()) * (.6 + .5 * q)).addScaledVector(V0, .35).addScaledVector(s.vel, .74 + Math.random() * .28), (4 + Math.random() * 5) * (.7 + .5 * q), (g.neve ? 18 : 13) * (.5 + q * .7), Math.min(.8, .46 + .3 * q) * Math.min(1, .3 + g.k * .7), 2 + Math.random() * 1.8, g, 5); } } }
    // REDEMOINHOS: chão seco, de dia
    for (const u of funis) {
      if (u.vida <= 0) { u.m.visible = false; u.esp = (u.esp === undefined ? 2 + Math.random() * 9 : u.esp) - dt; if (u.esp > 0) continue; u.esp = 4 + Math.random() * 14; if (k < .1) continue; sortear(p1, 110, 330); d3.copy(p1).normalize(); const g = solo(d3, seca); if (g.k < .85 || g.neve || g.nev || !aberto(p1, 60, 14) || d3.dot(uSol.value) < .1) continue;
        u.dir.copy(d3); u.vida = u.max = 11 + Math.random() * 12; u.cor.setRGB(g.c[0], g.c[1], g.c[2]); u.r = 4.5 + Math.random() * 6; u.vira = Math.random() * 6; u.ac = 0; }
      u.vida -= dt; const U = u.m.material.uniforms, e = suave(0, 2.5, u.max - u.vida) * suave(0, 2.5, u.vida); u.vira += dt * .6; u.dir.addScaledVector(dir, vel * .42 * dt / P.R).addScaledVector(lado, Math.sin(u.vira) * 5 * dt / P.R).normalize();
      const h = altura(u.dir); U.uB.value.copy(u.dir).multiplyScalar(h); U.uU.value.copy(u.dir); U.uE.value.copy(dir).addScaledVector(u.dir, -dir.dot(u.dir)).normalize(); U.uN.value.crossVectors(U.uE.value, u.dir); U.uAlt.value = u.r * 12 * (.4 + .6 * e); U.uRa.value = u.r * (.5 + .5 * e); U.uA.value = .9 * e; U.uCor.value.copy(u.cor); u.m.visible = true; u.m.position.copy(cen).add(U.uB.value);
      u.ac += dt * (lite ? 1.2 : 3); if (u.ac > 1) { u.ac--; const an = Math.random() * 6.283; p1.copy(U.uB.value).addScaledVector(U.uE.value, Math.cos(an) * u.r * 1.4).addScaledVector(U.uN.value, Math.sin(an) * u.r * 1.4); assentar(p1); nuvem(p1, c2.copy(dir).multiplyScalar(vel * .42), 3 + u.r, 4, .42 * e, 2 + Math.random(), { c: [u.cor.r, u.cor.g, u.cor.b] }); }
    }
    lencol.visible = poeira.visible = longe.visible = !!Cena.op.vento; longe.position.copy(cen).add(AV.A); gP.instanceCount = Math.ceil(NP * Cena.op.vento); lencol.position.copy(cen).add(AV.A); poeira.position.copy(lencol.position); res.som = Math.max(res.tor, clamp(raj * .8 + k * .25, 0, 1) * perto); res.raj = raj;
    // quanto pó bate no casco agora (0..1 no vento comum, mais na rajada, no redemoinho e no tornado)
    { let fu = 0; for (const u of funis) if (u.vida > 0) { const d = a.copy(u.m.material.uniforms.uB.value).add(cen).distanceTo(s.pos); fu = Math.max(fu, suave(u.r * 7, u.r * 2, d)); } const h = s.pos.distanceTo(cen) - altura(d3.copy(s.pos).sub(cen).normalize()); res.po = po * k * suave(130, 15, h) * (.35 + 2.2 * raj) + fu * 5; }
  }
  // ---------- TORNADO: tem o próprio alcance (vê-se de longe e de cima)
  const tE = V(), tN = V(), tP = V();
  function tornado(s, m, P) {
    res.puxa.set(0, 0, 0); res.tor = res.puxou = 0; const dt = s.dt, cl = s.clima, o = tor; if (!(dt > 0)) return; const alto = m ? s.alt : 1e9, sumir = () => { o.vida = 0; o.esp = 150 + Math.random() * 200; for (const x of o.m) x.visible = false; };
    if (o.vida > 0 && (!m || P !== o.P)) { sumir(); return; } if (!m) return;
    if (o.vida <= 0) {
      const pf = Sensacoes.perfil(P), seco = cl.tipo === 'areia' ? cl.v : (pf.vento || 0) > 24 && P.tipo === 'deserto' || P.nome === 'Marte' ? .55 : 0, pot = o.forcar ? 1 : Math.max(suave(.45, .9, cl.chuva), seco); o.esp -= dt * pot; if (!o.forcar && (o.esp > 0 || pot < .2 || alto > 600)) return;
      cen.copy(P.mesh.position); superf0 = s.superf; entrar(P, m); loc.copy(s.pos).sub(cen); up.copy(loc).normalize(); f.set(0, 0, -1).applyQuaternion(s.cam.quaternion).addScaledVector(up, 0); f.addScaledVector(up, -f.dot(up)).normalize(); c3.crossVectors(f, up); sortear(p1, 420, 760); o.dir.copy(p1).normalize(); o.forcar = false;
      o.P = P; o.molhado = cl.chuva > .3; o.vida = o.max = 45 + Math.random() * 35; o.r = 15 + Math.random() * 13; o.alt = P.nome === 'Terra' ? 380 : 300; o.vira = Math.random() * 6; o.ac = 0; const g = medir0(o.dir, 1); o.c = g.k > .1 && !g.mar ? g.c.slice() : [.75, .8, .85]; if (o.molhado) o.cor.setRGB(.34, .37, .42); else o.cor.setRGB(o.c[0] * .8, o.c[1] * .78, o.c[2] * .78);
    }
    o.vida -= dt; if (o.vida <= 0) { sumir(); return; } const e = suave(0, 9, o.max - o.vida) * suave(0, 8, o.vida), W = Vento.u.uVD.value; cen.copy(P.mesh.position); superf0 = s.superf; entrar(P, m); tE.copy(W).addScaledVector(o.dir, -W.dot(o.dir)).normalize(); tN.crossVectors(tE, o.dir); o.vira += dt * .22;
    o.dir.addScaledVector(tE, 20 * dt / P.R).addScaledVector(tN, Math.sin(o.vira) * 9 * dt / P.R).normalize(); const h = altura(o.dir); tP.copy(o.dir).multiplyScalar(h); const vis = e * suave(1500, 800, alto);
    o.m.forEach((x, i) => { const U = x.material.uniforms, k = i ? 1.7 : 1; U.uB.value.copy(tP); U.uU.value.copy(o.dir); U.uE.value.copy(tE); U.uN.value.copy(tN); U.uAlt.value = o.alt; U.uRa.value = o.r * k * (.35 + .65 * e); U.uA.value = (i ? .42 : 1) * vis; U.uCor.value.copy(o.cor); x.position.copy(cen).add(tP); x.visible = vis > .01; });
    if (vis < .05) return; uSol.value = m.sol.value;
    o.ac += dt * (lite ? 5 : 13) * e; while (o.ac > 1) { o.ac--; const an = Math.random() * 6.283, q = o.r * (.9 + Math.random() * 1.4); c2.copy(tE).multiplyScalar(Math.cos(an)).addScaledVector(tN, Math.sin(an)); p1.copy(tP).addScaledVector(c2, q); assentar(p1); b.crossVectors(o.dir, c2); nuvem(p1, c4.copy(b).multiplyScalar(50).addScaledVector(c2, -3), 12 + Math.random() * 14, 14 + Math.random() * 26, .62 * e, 2.4 + Math.random() * 1.6, { c: o.molhado ? [o.c[0] * .5 + .22, o.c[1] * .5 + .24, o.c[2] * .5 + .27] : o.c }); }
    // quem chega perto é arrastado em volta e puxado para dentro
    a.copy(s.pos).sub(cen).sub(tP); const al = a.dot(o.dir); a.addScaledVector(o.dir, -al); const d = a.length(), pu = e * suave(170, 40, d) * suave(o.alt * 1.1, o.alt * .7, al); res.tor = e * suave(620, 90, Math.hypot(d, Math.max(0, al - o.alt))); if (pu > .01) { a.multiplyScalar(1 / Math.max(d, 1)); b.crossVectors(o.dir, a); res.puxa.copy(b).multiplyScalar(38 * pu).addScaledVector(a, -10 * pu * suave(6, 30, d)).addScaledVector(o.dir, 7 * pu); res.puxou = pu; } else res.puxou = 0;
  }
  const c4 = V(), p1 = V(), c1 = V(), c2 = V(), res = { po: 0, tor: 0, puxou: 0, puxa: V(), k: 0, F: 0, vel: 0, som: 0, raj: 0, cor: [1, 1, 1], solo: 0 };
  for (const m of [lencol, poeira, longe, ...funis.map(u => u.m), ...tor.m]) Planetas.relCam(m, uRel);
  return { atualizar, estado: res, dir, rajada() { proxF = 0; }, tornado() { tor.vida = 0; tor.forcar = true; }, get tor() { return tor; }, info: () => ({ k: +res.k.toFixed(2), F: +res.F.toFixed(2), raj: +res.raj.toFixed(2), solo: +res.solo.toFixed(2), cor: res.cor.map(v => +v.toFixed(2)), funis: funis.filter(u => u.vida > 0).length, frente: !!frente, cortinas: paredes.length, nuvens: [...Array(NP).keys()].filter(i => uT.value - pP.array[i * 4 + 3] < pV.array[i * 4 + 3]).length }) };
})();
