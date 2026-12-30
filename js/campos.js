'use strict';
/* ============================================================
   MÓDULO: Campos — o chão cultivado da Terra, como se vê da janela de um avião
   Quadras de 1150 u (770 m) cercadas por estradas de terra; dentro, talhões de tamanhos sorteados: pasto, lavoura verde, canola, terra arada, palha com fardos, mata fechada,
   plantio redondo de irrigação, pomar, arrozal alagado, flores em faixas, usina solar, estufas, açude e pedreira. Rodovias com carros cruzam tudo; há turbinas eólicas e campos de futebol. Cercas vivas entre alguns, mata na beira dos rios e um sítio numa quadra ou outra. No seco sobram o pasto queimado e os círculos irrigados.
   A MESMA conta roda no shader do chão (GLSL, em planetas.js) e aqui (em), que põe árvores, casas, fardos e capim no lugar certo (paisagem.js e grama.js).
   Tudo se repete a cada 253 000 u (RUA, de planetas.js): a posição no chão chega ao shader com esse resto. Q tem de dividir esse número.
   ============================================================ */
const Campos = (() => {
  const PERTO = Cena.ultra ? 900 : Cena.lite ? 460 : Cena.cru ? 480 : 680 /* até aqui os carros têm volume (veiculos.js); além, são pintados */, Q = 1150, N = 220, RG = 5, PI2 = 6.283185307, W1 = PI2 / 11500, W2 = PI2 / 2300, CORTE = .4, mod = (a, n) => (a % n + n) % n;
  const PASTO = 0, LAVOURA = 1, CANOLA = 2, ARADA = 3, PALHA = 4, MATA = 5, PIVO = 6, POMAR = 7, ARROZ = 8, FLORES = 9, SOLAR = 10, ESTUFA = 11, ACUDE = 12, PEDREIRA = 13, ROD = Q * 10,
    TETO = [.23, .39, .49, .61, .69, .77, .81, .87, .905, .912, .935, .957, .982, 1.01]; // até onde vai cada tipo no sorteio · ROD: distância entre as rodovias
  const H = (a, b, s) => { let n = Math.imul(a, 374761393) + Math.imul(b, 668265263) + Math.imul(s, 362437) | 0; n = Math.imul(n ^ (n >>> 13), 1274126177); return (n ^ (n >>> 16)) >>> 0; }, by = (n, k) => (n >>> k & 255) / 255;
  const sst = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); }, liga = t => t * t * (3 - 2 * t);
  // há cultivo nesta quadra? Regiões de alguns quilômetros, com a borda recortada quadra a quadra
  function ativa(i, j) { const x = i / RG, y = j / RG, a = Math.floor(x), b = Math.floor(y), u = liga(x - a), v = liga(y - b), M = N / RG, r = (p, q) => by(H(mod(p, M), mod(q, M), 91), 0); return (r(a, b) * (1 - u) + r(a + 1, b) * u) * (1 - v) + (r(a, b + 1) * (1 - u) + r(a + 1, b + 1) * u) * v + (by(H(i, j, 5), 24) - .5) * .3 - CORTE; } // > 0: cultivo
  // FLORESTA: manchas de contorno solto, de um a vários quilômetros, onde não há cultivo (também nas encostas). > 0: mata fechada
  function vn2(x, y, n) { const a = Math.floor(x), b = Math.floor(y), u = liga(x - a), v = liga(y - b), r = (p, q) => by(H(mod(p, n), mod(q, n), 55), 0); return (r(a, b) * (1 - u) + r(a + 1, b) * u) * (1 - v) + (r(a, b + 1) * (1 - u) + r(a + 1, b + 1) * u) * v; }
  const floresta = (b, c) => { b = mod(b, 253000); c = mod(c, 253000); return vn2(b / 2875, c / 2875, 88) * .7 + vn2(b / 718.75, c / 718.75, 352) * .3 - .5; };
  const arboriza = (cp, lat, incl) => cp.v > .06 && cp.v < .34 && incl < .13 && lat < .63 && cp.u < .57 && cp.cid < .1 && cp.lago < -.03 && cp.rio > .05 && !(cp.pista > 0) && !(cp.bt > .4);
  const o = { on: false, t: 0, d: 0, db: 0, dc: 0, estrada: false, cerca: false, sitio: 1e9, cor: 0, x: 0, y: 0, tr: 0, rod: 1e9 };
  // pista de terra do avião agrícola: algumas quadras com sítio
  const pistaAgro = (i, j) => { const h = H(mod(i, N), mod(j, N), 5); return by(h, 0) < .4 && by(h, 8) < .16; };
  function em(b, c) { // (b, c): posição na face do cubo, em u. Devolve o talhão, a distância até a divisa e o passo até ela
    b = mod(b, 253000); c = mod(c, 253000); const gx = b + 70 * Math.sin(c * W1) + 20 * Math.sin(c * W2 + 1), gy = c + 70 * Math.sin(b * W1 + 2) + 20 * Math.sin(b * W2), ci = Math.floor(gx / Q), cj = Math.floor(gy / Q), i = mod(ci, N), j = mod(cj, N), rx = mod(gx + ROD / 2, ROD) - ROD / 2, ry = mod(gy, ROD) - ROD / 2, tw = (e, v) => Math.max(0, Mundos.LARG[Mundos.tipoRua(e, Math.round(v / ROD))] - 11); o.rod = Math.min(Math.abs(rx) < 60 ? Math.abs(rx) - tw(0, gx) : 60, Math.abs(ry) < 60 ? Math.abs(ry) - tw(1, gy - ROD / 2) : 60, rx * rx + ry * ry < 3600 ? Math.hypot(rx, ry) - 32 : 60, Math.abs(mod(gx, ROD) - ROD / 2) + 6);
    const at = ativa(i, j); o.on = at > 0; if (!o.on) return o; const qx = gx - ci * Q, qy = gy - cj * Q; o.sitio = 1e9; const n = H(i, j, 1), tr = n & 1, x = tr ? qy : qx, y = tr ? qx : qy; let x0 = 0, x1 = Q, y0 = 0, y1 = Q, id = 0;
    const sx = Q * (.34 + .32 * by(n, 1)); if (x > sx) { x0 = sx; id = 1; } else x1 = sx; const sy = Q * (.28 + .44 * by(n, id ? 9 : 17)); if (y > sy) { y0 = sy; id += 2; } else y1 = sy;
    let m = H(i, j, 10 + id); if (by(m, 0) < .5) { if (x1 - x0 > y1 - y0) { const s = (x0 + x1) / 2; if (x > s) { x0 = s; id += 4; } else x1 = s; } else { const s = (y0 + y1) / 2; if (y > s) { y0 = s; id += 4; } else y1 = s; } m = H(i, j, 10 + id); }
    const k = by(m, 8), lx = x1 - x0, ly = y1 - y0; o.t = TETO.findIndex(v => k < v); if (o.t === PIVO && Math.min(lx, ly) < 330) o.t = LAVOURA; if (i % 10 === 0 && j % 10 === 5 && qx < 400 && qy < 340 && by(H(i, j, 33), 0) <= .75) o.sitio = -1; o.x = x - x0; o.y = y - y0; o.tr = tr; o.cor = by(m, 16);
    const a = [x - x0, x1 - x, y - y0, y1 - y]; let q = 0; for (let e = 1; e < 4; e++) if (a[e] < a[q]) q = e; o.d = a[q]; const px = q === 0 ? -a[0] : q === 1 ? a[1] : 0, py = q === 2 ? -a[2] : q === 3 ? a[3] : 0; o.db = tr ? py : px; o.dc = tr ? px : py;
    o.estrada = [x0 <= 0, x1 >= Q, y0 <= 0, y1 >= Q][q]; o.cerca = by(m, 24) < .62; if (o.t === PIVO && Math.hypot(x - (x0 + x1) / 2, y - (y0 + y1) / 2) > Math.min(lx, ly) / 2 - 12) o.t = PASTO; o.sitio = o.sitio === -1 ? 0 : by(H(i, j, 5), 0) < .4 ? Math.hypot(qx - 68, qy - Q / 2) : 1e9; if (o.sitio < 1e9 && Math.abs(qx - 66) < 42 && Math.abs(qy - Q / 2 - 150) < 60) o.sitio = 0; /* campo de futebol */ if (Math.abs(qx - 134) < 28 && Math.abs(qy - 575) < 225 && pistaAgro(i, j)) o.sitio = 0; o.r = [x0, x1, y0, y1]; return o;
  }
  // centro do sítio da quadra (ci, cj); null se não tem. No fim, um número só dela
  function sitio(ci, cj) { const i = mod(ci, N), j = mod(cj, N); return by(H(i, j, 5), 0) >= .4 || ativa(i, j) <= 0 ? null : lugar(ci, cj, 68, Q / 2); }
  // parque eólico: grupos de 2 x 2 quadras. Devolve o lugar das turbinas da quadra
  function turbinas(ci, cj) { const i = mod(ci, N), j = mod(cj, N); return by(H(i >> 1, j >> 1, 77), 0) >= .13 ? [] : [[Q * .25, Q * .3], [Q * .75, Q * .3], [Q * .5, Q * .8]].map(p => lugar(ci, cj, p[0], p[1])); }
  // galpões e fábricas junto ao cruzamento de duas rodovias: [b, c, largura, comprimento, altura, sorteio]
  function galpoes(ci, cj) { const i = mod(ci, N), j = mod(cj, N); if (i % 10 > 0 || j % 10 !== 5 || by(H(i, j, 33), 0) > .75) return []; const l = []; for (let k = 0; k < 12; k++) { const m = H(i, j, 40 + k); if (by(m, 0) < .25) continue; l.push([...lugar(ci, cj, 75 + (k % 4) * 92, 62 + (k >> 2) * 104), 34 + by(m, 8) * 34, 44 + by(m, 16) * 40, 10 + by(m, 24) * 9, by(m, 12)]); } return l; }
  // a rodovia passa por este chão seco? (a mesma condição do shader, em CONTA)
  const passa = (cp, lat, incl) => cp.v > .038 && cp.v < .25 && incl < .1 && lat < .63 && cp.lago < -.012 && cp.lago > -2 && cp.rio > .041;
  // PONTES: segue as rodovias a menos de r de (b, c) e devolve os trechos de água. ver(b, c): 0 água · 1 passa · 2 não passa
  function pontes(b, c, r, ver) {
    const l = [], P = 14, MAX = 34, LIN = [[1, 2, 2]] /* eixo, quadra (de 10 em 10), tipo 2: barragem. As pontes das estradas saem de Mundos.via */, ci = Math.floor(b / Q), cj = Math.floor(c / Q), n = Math.ceil(r / Q) + 1;
    for (const [e, qk, tipo] of LIN) for (let k = (e ? cj : ci) - n; k <= (e ? cj : ci) + n; k++) { if (mod(k, 10) !== qk) continue; const o0 = e ? b : c, em = t => e ? lugar(0, k, t, 0) : lugar(k, 0, 0, t); let ini = null, ant = null, m = 0;
      for (let t = Math.floor((o0 - r) / P) * P; t <= o0 + r; t += P) { const p = em(t), q = ver(p[0], p[1]); if (q === 0) { if (!ini && ant && ant.q === 1) { ini = ant; m = 0; } if (ini && ++m > MAX) ini = null; } else { if (ini && q === 1) l.push({ a: ini.t, z: t, em, tipo, k }); ini = null; } ant = { t, q }; } }
    return l;
  }
  // o trem da ferrovia mais perto de (b, c): um a cada 7 667 u, sempre no mesmo horário. Devolve { k, t (frente), em } ou null
  function trem(b, c, ms, r) { const x = b + 70 * Math.sin(c * W1) + 20 * Math.sin(c * W2 + 1), y = c + 70 * Math.sin(b * W1 + 2) + 20 * Math.sin(b * W2), n = Math.round((x - ROD / 2) / ROD), X = n * ROD + ROD / 2; if (Math.abs(x - X) > r) return null; const E = 253000 / 33, s = n & 1 ? 1 : -1, fase = mod(s * ms * .045, E), t = Math.round((y - fase) / E) * E + fase; return Math.abs(t - y) > r + 300 ? null : { k: n * 10 + 5, t, s, em: q => lugar(n * 10 + 5, 0, 0, q) }; }
  // LINHA DE TRANSMISSÃO: uma torre a cada 287,5 u, em linha com as rodovias. Devolve as torres perto de (b, c), por linha
  function energia(b, c, r) { const l = [], n0 = Math.floor((b - r - 2645) / ROD), n1 = Math.ceil((b + r - 2645) / ROD); for (let n = n0; n <= n1; n++) { const v = []; for (let j = Math.floor((c - r) / 287.5); j <= (c + r) / 287.5; j++) v.push(lugar(0, 0, n * ROD + 2645, (j + .37) * 287.5)); l.push(v); } return l; }
  function lugar(ci, cj, x, y) { const X = ci * Q + x, Y = cj * Q + y; let b = X, c = Y; for (let k = 0; k < 4; k++) { const B = b, C = c; b = X - 70 * Math.sin(C * W1) - 20 * Math.sin(C * W2 + 1); c = Y - 70 * Math.sin(B * W1 + 2) - 20 * Math.sin(B * W2); } return [b, c]; }
  // o lugar serve para cultivo? cp: campo do relevo · lat: |y| · incl: inclinação (1 - cos). O rio fica de fora daqui: a beira dele é mata
  const serve = (cp, lat, incl) => cp.v > .085 && cp.v < .25 && incl < .035 && lat < .63 && cp.cid < .1 && cp.lago < -.035 && !(cp.pista > 0) && !(cp.bt > .4);
  const f = v => v.toFixed(6);
  // talhao(g, aw): cor em rgb e, em a, quanto cobre (0: não há cultivo na quadra). aw: tamanho do pixel no chão · rio: distância ao rio no campo do relevo · seco: 0 a 1
  const GLSL = `uint fH(ivec2 c,int s){uint n=uint(c.x)*374761393u+uint(c.y)*668265263u+uint(s)*362437u;n=(n^(n>>13u))*1274126177u;return n^(n>>16u);}
float fB(uint n,uint k){return float((n>>k)&255u)/255.;}
ivec2 fM(ivec2 a,int n){return ivec2(a.x-n*int(floor(float(a.x)/float(n))),a.y-n*int(floor(float(a.y)/float(n))));}
vec2 rdA=vec2(1.);float fPl=1.,fSp=0.,fMa=0.,cmpK=0.,rdP=0.;vec3 rdL=vec3(0.);
#define FA(x) clamp((x)/aw*.35-.35,0.,1.)
#define FL(x) (abs(fract(x)-.5)*2.)
// o que não é lavoura comum. z: posição no talhão · l: tamanho · s: através das fileiras · d: distância à divisa
vec3 especial(float k,vec2 z,vec2 l,float s,float d,float dv,float va,float aw){
 float t=l.x>l.y?z.x:z.y;vec3 gr=mix(vec3(.42,.58,.24),vec3(.52,.6,.28),dv);
 if(k<${TETO[POMAR]}){vec2 c=fract(z/14.)-.5;return mix(mix(vec3(.5,.52,.26),vec3(.56,.46,.3),va),va<.4?vec3(.14,.36,.13):vec3(.2,.42,.16),mix(.5,smoothstep(.4,.32,length(c)),FA(14.))*mix(.22,1.,smoothstep(.4,2.2,aw)));} // pomar: copas em grade
 if(k<${TETO[ARROZ]}){float q=t+18.*sin(s*.021+va*9.)+22.*dv,n=floor(q/46.),h=fB(fH(ivec2(int(n),int(l.x)),8),0u),m=abs(fract(q/46.)-.5)*46.;fSp=h<.6?.55:0.;return mix(h<.6?mix(vec3(.34,.45,.46),vec3(.46,.56,.53),dv):mix(vec3(.36,.56,.23),vec3(.5,.62,.28),h),vec3(.36,.42,.2),clamp((m-21.4)/aw+.5,0.,1.)*min(1.,3./aw));} // arrozal: tabuleiros com espelho d'água
 if(k<${TETO[FLORES]}){float n=floor(s/20.),h=fB(fH(ivec2(int(n),int(l.y)),9),0u);vec3 c=h<.2?vec3(.86,.16,.2):h<.4?vec3(.92,.45,.66):h<.6?vec3(.56,.32,.78):h<.8?vec3(.95,.8,.2):vec3(.94,.92,.88);return mix(mix(vec3(.76,.5,.5),c,FA(20.)*.8+.2),vec3(.26,.46,.18),smoothstep(.74,.86,FL(s/20.))*FA(20.));} // tulipas em faixas
 if(k<${TETO[SOLAR]}){float a=fract(s/11.),b=smoothstep(.62,.58,a)*step(.03,fract(t/62.));if(d<10.)return gr;fSp=.35*mix(.6,b,FA(11.));vec3 pa=mix(vec3(.07,.12,.27),vec3(.13,.21,.4),smoothstep(0.,.6,a));pa=mix(pa,vec3(.5,.56,.66),max(step(.94,fract(t/3.1)),step(.94,fract(a*3.23)))*FA(1.6)*.7);return mix(mix(gr*.85,vec3(.09,.15,.3),.62),mix(mix(gr,gr*.45,smoothstep(.95,.62,a)),pa,b),FA(11.));} // usina solar
 if(k<${TETO[ESTUFA]}){float a=fract(s/17.),b=step(.12,a)*step(.07,fract(t/118.));if(d<9.)return vec3(.6,.55,.44);float c=(a-.56)/.44;fSp=.12;return mix(vec3(.68,.72,.71),mix(vec3(.5,.47,.38),vec3(.8,.84,.84)*(.72+.28*sqrt(max(1.-c*c,0.)))*(1.-.12*step(.9,fract(t/6.))*FA(6.)),b),FA(17.));} // estufas
 if(k<${TETO[ACUDE]}){vec2 e=(z-l*.5)/(l*.5);float r=length(e*vec2(1.+.3*va,1.3-.3*va))+(dv-.5)*.42+.1*sin(atan(e.y,e.x+.001)*3.+va*20.),x=.7;float ag=smoothstep(x,x-.02,r);fSp=ag;return mix(mix(vec3(.66,.55,.38),gr,smoothstep(x+.03,x+.12,r)),mix(vec3(.2,.42,.42),vec3(.07,.23,.31),smoothstep(x,x-.3,r)),ag);} // açude
 vec2 e=(z-l*.5)/(l*.5);float r=max(length(e),max(abs(e.x),abs(e.y))*.93)+(dv-.5)*.3,b=clamp((.92-r)*7.,0.,5.),n=floor(b),fr=b-n;if(r>.95)return gr;if(n>4.5){fSp=.7;return vec3(.18,.58,.58);} // pedreira: degraus e água verde no fundo
 return mix(vec3(.8,.72,.6),vec3(.6,.5,.42),n*.2)*(.9+.2*dv)*mix(1.,.62,smoothstep(.72,.8,fr));}
// movimento de cada via e sentido: a mesma tabela de veiculos.js (NIVEL)
float nivelT(float v){return v<.16?.03:v<.4?.13:v<.68?.34:v<.87?.6:.9;}
// rodovia: asfalto, acostamento, faixa amarela e carros. Vai além da lavoura, até a margem do rio, onde começa a ponte (paisagem.js). a: quanto cobre
vec4 rodovia(vec2 g,float aw){vec2 w=g+70.*sin(g.yx*${f(W1)}+vec2(0.,2.))+20.*sin(g.yx*${f(W2)}+vec2(1.,0.)),cf=floor(w/${f(Q)});
 vec2 rr=mod(w+vec2(${f(ROD / 2)},0.),${f(ROD)})-${f(ROD / 2)};bool rv=abs(rr.x)<abs(rr.y);float rx=rv?rr.x:rr.y,ci=smoothstep(.02,.07,abs(vCid)),nl=floor((rv?w.x:w.y-${f(ROD / 2)})/${f(ROD)}+.5),tv=fB(fH(ivec2(fM(ivec2(int(nl)),22).x,rv?0:1),77),0u),hw=tv<.5?11.:tv<.8?mix(20.,11.,ci):mix(8.,11.,ci),ax0=rv?rdA.x:rdA.y,ro=clamp((hw-abs(rx))/ax0+.5,0.,1.)*min(1.,2.*hw/ax0);vec3 rc=vec3(0.);rdP=0.;
 {float ax=abs(rx),L=length(rr),a=rv?w.y:w.x;if(tv<.8&&ax<hw+18.+aw){float k=floor(a/50.+.5),d=a-k*50.,s=mod(k,2.)<.5?-1.:1.,I;
  if(tv<.5){vec2 p=vec2(rx-s*8.4,d),q=vec2(rx+s*8.4,50.-abs(d));I=1./pow(1.+dot(p,p)/190.,2.)+1./pow(1.+dot(q,q)/190.,2.);}else{vec2 p=vec2(ax-6.,d),q=vec2(ax-6.,50.-abs(d));I=1./pow(1.+dot(p,p)/230.,2.)+1./pow(1.+dot(q,q)/230.,2.);}
  rdP=mix(I,.3,smoothstep(5.,20.,aw))*(1.-smoothstep(hw+2.,hw+18.+aw,ax))*min(1.,30./aw)*(1.-ci)*smoothstep(62.,78.,abs(mod(a+2875.,5750.)-2875.));}
  if(L<70.&&ci<.5)rdP=max(rdP,.75*(1.-smoothstep(12.,66.,L)));} // POSTES da rodovia (paisagem.js, um a cada 50 u, a mesma conta): a luz que cai no asfalto e na beira; no meio da rotatória, um poste alto
 if(ro>0.){bool du=tv>=.5&&tv<.8&&ci<.5,te=tv>=.8&&ci<.5;float al=rv?w.y:w.x,ax=abs(rx),Lr=length(rr),md=rx>0.?1.:-1.;rx*=du?20./hw:1.;
  if(te){rc=mix(vec3(.6,.45,.31),vec3(.5,.37,.25),smoothstep(1.4,.5,abs(ax-2.6))*FA(3.));rc=mix(rc,vec3(.45,.47,.25),smoothstep(6.,8.,ax)*.5);} // de terra, com os dois rastros
  else if(du){float x=abs(rx);rc=mix(vec3(.27,.27,.29),vec3(.4,.39,.37),clamp((x-17.4)/aw+.5,0.,1.));float bl=min(1.,.8/aw);rc=mix(rc,vec3(.9,.9,.86),clamp((.22-abs(x-17.2))/aw+.5,0.,1.)*bl);rc=mix(rc,vec3(.95,.74,.15),clamp((.22-abs(x-3.7))/aw+.5,0.,1.)*bl);rc=mix(rc,vec3(.9,.9,.86),clamp((.2-abs(x-10.5))/aw+.5,0.,1.)*bl*step(fract(al/18.),.45));rc=mix(rc,vec3(.27,.44,.2),clamp((3.-x)/aw+.5,0.,1.));rc=mix(rc,vec3(.74,.73,.69),clamp((.5-x)/aw+.5,0.,1.)*min(1.,1./aw));} // duplicada: canteiro no meio, duas faixas para cada lado
  else{rc=mix(vec3(.3,.3,.32),vec3(.52,.46,.36),clamp((ax-8.)/aw+.5,0.,1.));rc=mix(rc,vec3(.9,.9,.86),clamp((.2-abs(ax-7.2))/aw+.5,0.,1.)*min(1.,.8/aw));rc=mix(rc,vec3(.95,.74,.15),clamp((.25-(tv<.2?abs(ax-.5):ax))/aw+.5,0.,1.)*min(1.,.8/aw)*(tv<.2?1.:step(fract(al/18.),.6)));}
  if(aw>5.&&!te){float nv=nivelT(fB(fH(ivec2(fM(ivec2(int(nl)),22).x,(rv?0:2)+(rx>0.?0:1)),85),0u)),pt=.55+.45*sin(al*.021-md*uT*.0011+float(int(nl)&7));rdL+=(md>0.?vec3(1.,.9,.7):vec3(1.,.12,.06))*nv*pt*.5*smoothstep(5.,12.,aw);}
  float ca=al-md*mod(uT*(du?.05:.036),15180.),cc=floor(ca/66.);uint ch=fH(ivec2(int(cc),rx>0.?3:4),int(rv?cf.x:cf.y)&3);if(length(vW)>${f(PERTO * .86)}&&fB(ch,0u)<(te?.06:nivelT(fB(fH(ivec2(fM(ivec2(int(nl)),22).x,(rv?0:2)+(rx>0.?0:1)),85),0u)))&&(Lr>60.||ci>.5)){vec2 cp=vec2(rx-md*(du?fB(ch,12u)<.5?7.1:13.9:3.6),ca-(cc+.3+.4*fB(ch,8u))*66.);{float q=cp.y*md,la=abs(abs(cp.x)-.8),sg=.3+aw*.55,am=.09/(sg*sg)*(1.+aw*1.6),z=fB(ch,16u)>.78?7.6:3.2;rdL+=(vec3(1.,.95,.85)*exp(-(la*la+(q-z)*(q-z))/(2.*sg*sg))*5.+vec3(1.,.06,.03)*exp(-(la*la+(q+z)*(q+z))/(2.*sg*sg))*4.)*am*smoothstep(12.,5.,aw)+vec3(1.,.9,.72)*exp(-(q-z-9.)*(q-z-9.)/50.-cp.x*cp.x/4.)*step(z,q)*.4;}cp=abs(cp);float gd=fB(ch,16u)>.78?2.4:1.;cp-=vec2(1.5+.25*gd,3.2*gd);float cr=clamp(-max(cp.x,cp.y)/aw+.5,0.,1.)*smoothstep(.2,.4,aw)*(1.-smoothstep(3.,7.,aw));float cz=fB(ch,24u);rc=mix(rc,cz<.35?vec3(.95):cz<.55?vec3(.75,.12,.1):cz<.75?vec3(.12,.14,.18):cz<.9?vec3(.15,.32,.62):vec3(.93,.72,.12),cr);}}
 {float L=length(rr);if(L<48.&&ci<.5){float an=clamp((47.-L)/aw+.5,0.,1.)*clamp((L-25.)/aw+.5,0.,1.);vec3 q=mix(vec3(.3,.3,.32),vec3(.9,.9,.86),clamp((.25-min(abs(L-44.5),abs(L-27.)))/aw+.5,0.,1.)*min(1.,.8/aw));q=mix(vec3(.28,.46,.2),q,step(25.,L));rc=mix(rc,q,L<25.?1.:an);ro=max(ro,L<25.?1.:an);rdL*=0.;}} // rotatória no cruzamento de duas rodovias
 float rl=mod(w.x,${f(ROD)})-${f(ROD / 2)},rt=clamp((5.2-abs(rl))/aw+.5,0.,1.)*min(1.,10./aw)*(1.-ro);if(rt>0.){float al=abs(rl);vec3 t=mix(vec3(.46,.42,.38),vec3(.3,.23,.18),step(fract(w.y/1.5),.42)*step(al,2.)*FA(1.5));t=mix(t,vec3(.62,.62,.66),clamp((.16-abs(al-1.1))/aw+.5,0.,1.)*min(1.,.5/aw));rc=ro>0.?mix(t,rc,ro):t;ro=max(ro,rt);} // ferrovia: brita, dormentes e trilhos
 return vec4(rc,ro);}
float fV(vec2 p,int n){vec2 i=floor(p),u=p-i;u*=u*(3.-2.*u);ivec2 a=fM(ivec2(i),n),b=fM(a+1,n);return mix(mix(fB(fH(a,55),0u),fB(fH(ivec2(b.x,a.y),55),0u),u.x),mix(fB(fH(ivec2(a.x,b.y),55),0u),fB(fH(b,55),0u),u.x),u.y);}
float floresta(vec2 g){float a=fV(g*${f(1 / 2875)},88)*.7;return a<.2?-1.:a+fV(g*${f(1 / 718.75)},352)*.3-.5;}
vec4 talhao(vec2 g,float aw,float rio,float seco,float dv){
 vec2 w=g+70.*sin(g.yx*${f(W1)}+vec2(0.,2.))+20.*sin(g.yx*${f(W2)}+vec2(1.,0.)),cf=floor(w/${f(Q)}),qq=w-cf*${f(Q)};ivec2 c=fM(ivec2(cf),${N});
 vec2 r=vec2(c)/${RG}.,ra=floor(r),u=r-ra;u*=u*(3.-2.*u);ivec2 a=ivec2(ra),b=fM(a+1,${N / RG});uint h5=fH(c,5);
 float at=mix(mix(fB(fH(a,91),0u),fB(fH(ivec2(b.x,a.y),91),0u),u.x),mix(fB(fH(ivec2(a.x,b.y),91),0u),fB(fH(b,91),0u),u.x),u.y)+(fB(h5,24u)-.5)*.3;
 fSp=0.;
 fMa=0.;if(at<=${f(CORTE)})return vec4(0.);
 uint n=fH(c,1);vec2 p=(n&1u)==1u?qq.yx:qq,p0=vec2(0.),p1=vec2(${f(Q)});int id=0;
 float sx=${f(Q)}*(.34+.32*fB(n,1u));if(p.x>sx){p0.x=sx;id=1;}else p1.x=sx;float sy=${f(Q)}*(.28+.44*fB(n,id==1?9u:17u));if(p.y>sy){p0.y=sy;id+=2;}else p1.y=sy;
 uint m=fH(c,10+id);if(fB(m,0u)<.5){vec2 md=(p0+p1)*.5,l=p1-p0;if(l.x>l.y){if(p.x>md.x){p0.x=md.x;id+=4;}else p1.x=md.x;}else{if(p.y>md.y){p0.y=md.y;id+=4;}else p1.y=md.y;}m=fH(c,10+id);}
 float k=fB(m,8u),va=fB(m,16u);vec2 l=p1-p0,e=min(p-p0,p1-p),er=min(p,${f(Q)}-p);float d=min(e.x,e.y),de=min(er.x,er.y),s=l.x>l.y?p.y:p.x;bool pv=k>=${TETO[MATA]}&&k<${TETO[PIVO]};if(pv&&min(l.x,l.y)<330.){pv=false;k=.3;}
 float dc=pv?min(l.x,l.y)*.5-12.-length(p-(p0+p1)*.5):0.;if(pv){if(dc<0.)k=.1;else{k=.3;s=dc;}}
 vec3 q;float ma=0.;
 if(k<${TETO[PASTO]})q=mix(vec3(.38,.53,.23),vec3(.58,.6,.31),va)*(.86+.28*dv);
 else if(k<${TETO[LAVOURA]})q=mix(vec3(.15,.36,.16),vec3(.3,.49,.2),va)*(1.+(FL(s/7.)-.5)*.3*FA(7.));
 else if(k<${TETO[CANOLA]})q=mix(vec3(.86,.75,.2),vec3(.78,.7,.26),va)*(1.+(FL(s/9.)-.5)*.12*FA(9.));
 else if(k<${TETO[ARADA]})q=mix(vec3(.46,.32,.25),vec3(.62,.47,.36),va)*(1.+(FL(s/5.)-.5)*.28*FA(5.));
 else if(k<${TETO[PALHA]})q=mix(vec3(.8,.7,.46),vec3(.74,.62,.4),va)*(1.+(FL(s/13.)-.5)*.2*FA(13.));
 else if(k<${TETO[MATA]})ma=1.;
 else{q=especial(k,p-p0,l,s,d,dv,va,aw);if(fPl<1.&&(k>=${TETO[POMAR]}&&k<${TETO[ARROZ]}||k>=${TETO[SOLAR]}&&k<${TETO[ACUDE]})){q=mix(mix(vec3(.38,.53,.23),vec3(.58,.6,.31),va)*(.86+.28*dv),q,fPl);fSp*=fPl;}} // arrozal, estufa e açude só em chão plano: na ladeira, pasto
 if(seco>.35&&k<${TETO[LAVOURA]}&&!(pv&&dc>=0.))q=mix(q,vec3(.7,.62,.36)*(.86+.28*dv),smoothstep(.35,.7,seco)*.8);
 if(k>=${TETO[LAVOURA]}&&k<${TETO[PALHA]}||k>=${TETO[PASTO]}&&k<${TETO[LAVOURA]}||pv&&dc>=0.){float tr=fract(s/36.)*36.;q*=1.-.22*(smoothstep(1.,.5,abs(tr-16.))+smoothstep(1.,.5,abs(tr-20.)))*FA(3.);} // rastro do trator
#if ULT==0
 if(k<${TETO[CANOLA]}||pv&&dc>=0.){float fv=FA(60.);if(fv>0.){float a=dot(g,vec2(.064570287,.052152924))-uT*.0013+dv*7.,b=dot(g,vec2(-.0074504177,.012417363))-uT*.0002;q*=1.+.32*fv*(smoothstep(.35,.95,sin(a))-.3)*smoothstep(-.5,.6,sin(b)+dv-.5);}} // vento: faixas claras que correm pelo pasto e pela plantação (frequências inteiras em 253000 u, para não dar salto)
#endif
 if(pv&&dc>=0.){vec2 z=p-(p0+p1)*.5;float an=va*6.283;q*=1.-.12*step(0.,z.x*cos(an)+z.y*sin(an));} // metade recém-molhada
 vec3 mt=mix(vec3(.08,.25,.1),vec3(.15,.34,.12),dv);
 float cv=fB(m,24u)<.62&&de>14.?clamp((6.5-d+(dv-.5)*5.)/max(aw,1.)+.5,0.,1.)*min(1.,13./aw):0.;ma=max(ma,cv);if(ma>.5)fSp=0.;
 ma=max(ma,1.-smoothstep(.08,.084,rio));q=mix(q,mt,ma);fMa=ma;
 q=mix(q,q*.72,(1.-ma)*clamp((1.6-d)/max(aw,.8)+.5,0.,1.)*min(1.,3./aw));
 q=mix(q,mix(vec3(.6,.47,.32),vec3(.72,.6,.43),dv),clamp((4.6-de)/max(aw,.6)+.5,0.,1.)*min(1.,9./aw)); // estrada de terra
 if(c.x%10==0&&c.y%10==5&&fB(fH(c,33),0u)<=.75&&qq.x<400.&&qq.y<340.)q=mix(vec3(.5,.49,.47),vec3(.58,.56,.53),dv);
 if(fB(h5,0u)<.4){float si=length(qq-vec2(68.,${f(Q / 2)}))+(dv-.5)*26.;q=mix(q,vec3(.62,.52,.36),smoothstep(46.,38.,si)*.85);
  vec2 bo=abs(qq-vec2(66.,${f(Q / 2 + 150)}));if(bo.x<40.&&bo.y<58.&&aw<14.&&fPl>0.){vec3 q0=q;float lb=min(min(abs(max(bo.x-30.,bo.y-47.)),max(bo.y,bo.x-30.)),abs(length(bo)-9.));lb=min(lb,abs(max(bo.x-15.,abs(bo.y-40.)-7.)));if(max(bo.x-30.6,bo.y-47.6)>0.)lb=9.;q=mix(vec3(.24,.55,.2)*(.92+.16*step(.5,fract(qq.y/12.))),vec3(.95),clamp((.45-lb)/aw+.5,0.,1.)*min(1.,.9/aw));q=mix(q0,q,fPl);}} // campo de futebol // terreiro do sítio
 if(fB(h5,0u)<.4&&fB(h5,8u)<.16){vec2 pg=vec2(abs(qq.x-150.),abs(qq.y-575.));float k=clamp((9.-pg.x+dv*2.)/max(aw,.6)+.5,0.,1.)*clamp((222.-pg.y)/max(aw,.6)+.5,0.,1.);k=max(k,clamp((14.-abs(qq.x-128.))/max(aw,.6),0.,1.)*clamp((12.-abs(qq.y-385.))/max(aw,.6),0.,1.))*fPl;vec3 tp=mix(vec3(.66,.52,.36),vec3(.74,.62,.45),dv);tp=mix(tp,vec3(.92),step(pg.x,.6)*step(fract(qq.y/30.),.5)*min(1.,1.2/aw));q=mix(q,tp,k);fMa*=1.-k;fSp*=1.-k;} // pista do avião agrícola
 return vec4(q,1.);}
`;
  // no chão (planetas.js, só na Terra). De muito longe os talhões cabem num pixel e a cor volta à da região
  // CONTA vem antes das flores e do outono, que assim nem são calculados debaixo da lavoura; PINTA vem depois
  // rdA: o tamanho do pixel no chão em cada eixo. A estrada que corre para longe só some quando a LARGURA dela some, não quando o pixel fica comprido
  // Longe demais para ver cada carro, à noite fica o fio de luz do trânsito: branco num sentido, vermelho no outro
  const AL = (Cena.op || 0).longe || 0 /* nos trabalhadores não há opções */, VR = AL > 2 ? 1600 : AL > 1 ? 1000 : 330;
  const CONTA = `vec4 tq=vec4(0.),rdv=vec4(0.);if(uK<.5&&h>.035&&h<.37&&lat<.64&&slope<.16&&vQ.z<-.01){float awF=max(px/max(abs(dot(N,V)),.1),.03),fz=smoothstep(.083,.087,h+dv*.004)*(1.-smoothstep(.245,.26,h+dv*.01))*(1.-smoothstep(.03,.045,slope))*(1.-smoothstep(.625,.635,lat+dv*.004))*smoothstep(-.033,-.037,vQ.z)*(1.-smoothstep(.09,.12,abs(vCid)))*(1.-smoothstep(90.,330.,awF)),bioK=1.-smoothstep(.36,.44,max(max(vBio.x,vBio.y),max(vBio.z,vBio.w)));fz*=bioK;
    vec3 an=abs(N),Pg=vD-uOm+uOc-N*vA;vec2 gF=an.x>=an.y&&an.x>=an.z?Pg.yz:(an.y>=an.z?Pg.zx:Pg.xy);if(awF<${f(VR)}){vec3 Th=V-N*dot(N,V);Th/=max(length(Th),1e-4);vec2 tH=an.x>=an.y&&an.x>=an.z?Th.yz:(an.y>=an.z?Th.zx:Th.xy);rdA=max(sqrt(px*px+tH*tH*max(awF*awF-px*px,0.)),vec2(.03));rdv=rodovia(gF,awF);float rdM=clamp((vQ.z+2.1)/max(fwidth(vQ.z),1e-4)+.5,0.,1.)*smoothstep(.035,.04,h)*(1.-smoothstep(.245,.26,h))*(1.-smoothstep(.09,.115,slope))*(1.-smoothstep(.625,.635,lat))*(1.-smoothstep(${f(VR * .4)},${f(VR)},awF));rdv.a*=rdM;rdP*=rdM*smoothstep(.04,.05,abs(vQ.y));}
    if(fz>.004){fPl=1.-smoothstep(.003,.009,slope);tq=talhao(gF,awF,abs(vQ.y),seco,dv);cmpK=fz*tq.a;fMa*=cmpK;spec=fSp*fz;fres=pow(1.-max(dot(N,V),0.),5.)*min(spec*1.4,1.);}
    float fm=(1.-cmpK)*smoothstep(.058,.066,h+dv*.006)*(1.-smoothstep(.31,.36,h+dv*.02))*(1.-smoothstep(.11,.15,slope+dv*.02))*(1.-smoothstep(.625,.635,lat))*(1.-smoothstep(.09,.12,abs(vCid)))*(1.-smoothstep(.3,.5,seco))*smoothstep(-.028,-.034,vQ.z)*smoothstep(.046,.052,abs(vQ.y))*(1.-smoothstep(200.,700.,awF))*bioK;
    if(fm>.004){fm*=smoothstep(-.012,.012,floresta(gF)+(dv-.5)*.05);if(fm>.004){vec3 mt=mix(mix(vec3(.08,.25,.1),vec3(.15,.34,.12),dv),vec3(.07,.22,.15),smoothstep(.45,.56,lat));float k=cmpK+fm;tq.rgb=mix(tq.rgb,mt,fm/k);cmpK=k;fMa+=fm;}}
    if(fMa>.01){float n=vf(Pr*.12+2.,.12),n2=vf(Pr*.29+9.,.29),r=mix(1.,CRU==1?.66+.3*step(.42,n*.6+n2*.4)+.26*step(.58,n*.6+n2*.4):.45+1.1*(n*.6+n2*.4),clamp(fMa,0.,1.));tq.rgb*=r;}}`, // copas: claro em cima, escuro entre elas
    PINTA = `if(cmpK>0.)col=mix(col,tq.rgb*(.94+.12*g1),cmpK);`,
    ASFALTO = `if(rdv.a>0.){col=mix(col,rdv.rgb,rdv.a);cmpK=max(cmpK,rdv.a);spec*=1.-rdv.a;fres*=1.-rdv.a;carro=rdL*rdv.a;}if(rdP>.003)carro+=(col+.03)*vec3(1.,.7,.38)*rdP*1.9;`; // por cima da areia e da pedra da margem
  return { PERTO, pistaAgro, Q, ROD, H, by, mod, lugar, o, em, floresta, arboriza, trem, energia, sitio, turbinas, galpoes, serve, POMAR, ARROZ, FLORES, SOLAR, ESTUFA, ACUDE, PEDREIRA, GLSL, CONTA, PINTA, ASFALTO, passa, pontes, PASTO, LAVOURA, CANOLA, ARADA, PALHA, MATA, PIVO };
})();
