'use strict';
/* ============================================================
   MÓDULO: Paisagem — florestas, rochas e CIDADES na Terra, só perto da nave
   · posições fixas no planeta (grade de "faces de cubo" com sorteio por célula): voltar ao mesmo lugar mostra o mesmo lugar;
   · tudo segue o chão desenhado: a árvore pega a cor do bioma do chão embaixo dela (floresta tropical, temperada, taiga,
     savana) e não nasce onde o chão é praia, rio, lago, encosta de pedra, neve ou cidade;
   · cidades (o mesmo campo que pinta o chão de cinza) ganham prédios com janelas que acendem à noite;
   · 4 malhas instanciadas (4 chamadas de desenho) com a MESMA luz e a MESMA bruma do chão (não "descolam" do terreno).
   ============================================================ */
const Paisagem = (() => {
  const { scene } = Cena, lite = Cena.lite;
  const U = Cena.ultra; // ultra: árvores, rochas e prédios até mais longe (menos coisas "surgindo" no horizonte)
  const RAIO = lite ? 950 : U ? 2300 : 1500, CEL = lite ? 44 : U ? 23 : 34, MAXI = lite ? 1400 : U ? 15000 : 3800, DET = 750, MAXR = lite ? 260 : U ? 1500 : 700, MAXB = lite ? 500 : U ? 5000 : 1500;
  const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);

  // geometria low-poly com "parte" por vértice (0 tronco, 1 copa) — tudo numa malha só por tipo
  function junta(partes) {
    const pos = [], nor = [], pt = [], uvs = [];
    for (const [geo, k] of partes) {
      const g = geo.index ? geo.toNonIndexed() : geo; if (k !== 3) g.computeVertexNormals();
      pos.push(...g.attributes.position.array); nor.push(...g.attributes.normal.array);
      for (let i = 0; i < g.attributes.position.count; i++) { pt.push(k); if (U) uvs.push(k === 3 ? g.attributes.uv.getX(i) : 0, k === 3 ? g.attributes.uv.getY(i) : 0); }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
    g.setAttribute('aParte', new THREE.Float32BufferAttribute(pt, 1)); if (U) g.setAttribute('aUv', new THREE.Float32BufferAttribute(uvs, 2));
    return g;
  }
  const tronco = (r, h) => { const g = new THREE.CylinderGeometry(r * .7, r, h, 5); g.translate(0, h / 2, 0); return g; };
  const cone = (r, h, y) => { const g = new THREE.ConeGeometry(r, h, 7); g.translate(0, y + h / 2, 0); return g; };
  const bola = (r, y, sx = 1, sy = 1) => { const g = new THREE.IcosahedronGeometry(r, 0); g.scale(sx, sy, sx); g.translate(0, y, 0); return g; };
  const gPinho = !U ? junta([[tronco(.35, 3), 0], [cone(2.6, 5.5, 2), 1], [cone(2, 4.5, 5), 1], [cone(1.3, 3.6, 8), 1]])
    : junta([[tronco(.32, 3), 0], ...[[2.9, 2.6, 1.7], [2.5, 2.5, 3.3], [2.05, 2.4, 4.9], [1.55, 2.3, 6.5], [1.05, 2.2, 8.1], [.55, 1.9, 9.8]].map(([r, h, y], i) => { const g = new THREE.ConeGeometry(r, h, 10, 1, true), p = g.attributes.position; for (let k = 0; k < p.count; k++) if (p.getY(k) < 0) { const f = k % 2 ? 1.1 : .74; p.setXYZ(k, p.getX(k) * f, p.getY(k) - (k % 2 ? .35 : 0), p.getZ(k) * f); } g.rotateY(i * 1.1); g.translate(0, y + h / 2, 0); return [g, 1]; })]); // ultra: galhos em pontas
  const irreg = (g, f) => { const p = g.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), k = 1 + f * (Math.sin(x * 2.3 + y * 1.7) * Math.cos(z * 2.9 - y * 1.1) + .5 * Math.sin(x * 5.1 + z * 4.3)); p.setXYZ(i, x * k, y, z * k); } return g; };
  // ramos de folhas (parte 3): cartões recortados em volta de cada bola da copa, com a normal da bola (luz macia)
  const BOLAS = [[2.5, 0, 6.3, 0], [1.9, 1.9, 5.5, .6], [1.8, -1.5, 5.7, 1.2], [1.7, .1, 8.1, -.5]];
  const ramos = () => { const p = [], n = [], uv = [], d = V(), a = V(), b = V(), c = V(); let s = 5; const rd = () => (s = s * 16807 % 2147483647) / 2147483647;
    for (const [r, x, y, z] of BOLAS) { const q = Math.round(r * r * 6.5); for (let i = 0; i < q; i++) { const h = 1 - 2 * (i + .5) / q, w = Math.sqrt(1 - h * h), t = i * 2.39996; d.set(Math.cos(t) * w, h, Math.sin(t) * w);
      c.set(rd() - .5, rd() - .5, rd() - .5).multiplyScalar(1.5).add(d).normalize(); a.set(rd() - .5, rd() - .5, rd() - .5).cross(c).normalize(); b.crossVectors(c, a); const l = .95 + rd() * .45, k = r * (.86 + rd() * .2), u0 = rd() < .5 ? 0 : .5, v0 = rd() < .5 ? 0 : .5;
      for (const [e, f] of [[-1, -1], [1, -1], [1, 1], [-1, -1], [1, 1], [-1, 1]]) { p.push(x + d.x * k + (a.x * e + b.x * f) * l, y + d.y * k * .85 + (a.y * e + b.y * f) * l, z + d.z * k + (a.z * e + b.z * f) * l); n.push(d.x, d.y, d.z); uv.push(u0 + (e + 1) * .25, v0 + (f + 1) * .25); } } }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); return g; };
  const texFol = !U ? null : (() => { const c = document.createElement('canvas'), T = 512; c.width = c.height = T; const g = c.getContext('2d'); let s = 11; const rd = () => (s = s * 16807 % 2147483647) / 2147483647;
    g.fillStyle = 'rgba(110,110,110,.004)'; g.fillRect(0, 0, T, T);
    for (let q = 0; q < 4; q++) { g.save(); g.beginPath(); g.rect(q % 2 * 256, (q >> 1) * 256, 256, 256); g.clip(); g.translate(q % 2 * 256 + 128, (q >> 1) * 256 + 128); // 4 desenhos de ramo
      for (let i = 0; i < 120; i++) { const a = rd() * 6.283, r = Math.sqrt(rd()) * 98, k = 13 + rd() * 9, v = 95 + (i / 120) * 75 + rd() * 40 | 0; g.save(); g.translate(Math.cos(a) * r, Math.sin(a) * r); g.rotate(a + (rd() - .5) * 2.4);
        g.fillStyle = `rgb(${v},${v},${v})`; g.beginPath(); g.moveTo(-k, 0); g.quadraticCurveTo(-k * .1, -k * .62, k, 0); g.quadraticCurveTo(-k * .1, k * .62, -k, 0); g.fill(); g.strokeStyle = `rgb(${v * .72 | 0},${v * .72 | 0},${v * .72 | 0})`; g.lineWidth = 1.2; g.beginPath(); g.moveTo(-k, 0); g.lineTo(k * .9, 0); g.stroke(); g.restore(); }
      g.restore(); }
    const t = new THREE.CanvasTexture(c); t.anisotropy = 4; return t; })();
  const gCopa = !U ? null : junta([[ramos(), 3], [tronco(.42, 4.6), 0], ...BOLAS.map(([r, x, y, z]) => { const g = new THREE.IcosahedronGeometry(r * .84, 1); g.scale(1, .85, 1); irreg(g, .13); g.translate(x, y, z); return [g, 1]; })]);
  const gCopa0 = U ? gCopa : junta([[tronco(.45, 4.2), 0], [bola(3.1, 6.2, 1, .85), 1], [bola(2, 7.8, 1, .8), 1]]);
  const gPedra = (() => { const g = new THREE.DodecahedronGeometry(1.6, 0); const p = g.attributes.position;
    for (let i = 0; i < p.count; i++) p.setXYZ(i, p.getX(i) * (1 + .25 * Math.sin(i * 1.7)), p.getY(i) * .62, p.getZ(i) * (1 + .2 * Math.cos(i * 2.3)));
    g.translate(0, .45, 0); return junta([[g, U ? 2 : 1]]); })(); // parte 2: pedra (não balança, foto de rocha)
  // prédio: caixa unitária com a base no chão (enterrada um pouco para não flutuar em terreno inclinado)
  const gPredio = (() => { const g = new THREE.BoxGeometry(1, 1, 1); g.translate(0, .5, 0); return junta([[g, 1]]); })();

  // Luz igual à do chão (Planetas): difusa suave pelo Sol real, ambiente azulado do céu à noite, mesma bruma e o mesmo
  // "sumir na bruma rente ao horizonte". A normal da árvore é puxada para o "para cima" do chão: a copa acende junto com o terreno.
  const LUZ = `vec3 L=normalize(uSol),up=normalize(vW-uCen),V=normalize(cameraPosition-vW);
float nlc=dot(up,L),dia=smoothstep(-.12,.2,nlc),night=1.-dia;
vec3 Nl=normalize(N*.55+up*.75);float nl=dot(Nl,L),dif=clamp((nl+.08)/1.08,0.,1.);dif=mix(dif,smoothstep(0.,1.,dif),.35)*smoothstep(-.15,.1,nlc);
vec3 c=col*(dif*1.12+.035)+col*vec3(.1,.19,.29)*night;${U ? 'c+=col*.07*dia*(.5+.5*dot(N,up))+vec3(.5,.16,.05)*exp(-pow((nlc-.03)/.075,2.))*(.25+.75*min(dot(col,vec3(.4)),1.))*.4;' : ''}`;
  const BRUMA = `float dist=length(cameraPosition-vW),hz=clamp(1.-exp(-dist*uHazeK),0.,1.);
hz=max(hz,pow(1.-max(dot(up,V),0.),4.)*clamp(uHazeK*16000.,0.,1.)*.85${U ? '*smoothstep(60.,700.,dist)' : ''});c=mix(c,uHaze${U ? '+vec3(1.,.7,.38)*pow(max(dot(-V,L),0.),7.)*.32*smoothstep(-.15,.15,nlc)' : ''},hz);`;
  const uni = () => ({ uSol: Planetas.uSol, uHaze: Planetas.uHaze, uHazeK: Planetas.uHazeK, uCen: { value: V() } });
  const VS = `${U ? Vento.GLSL + 'uniform vec3 uCen;uniform float uArv;attribute vec2 aUv;varying vec2 vF;' : ''}attribute float aParte;attribute vec3 aCor;varying vec3 vN,vW,vC,vL,vNo;varying float vP,vS;
void main(){vec4 w=modelMatrix*instanceMatrix*vec4(position,1.);vW=w.xyz;vN=normalize(mat3(modelMatrix*instanceMatrix)*normal);vC=aCor;vP=aParte;
vL=position*vec3(length(instanceMatrix[0].xyz),length(instanceMatrix[1].xyz),length(instanceMatrix[2].xyz));vNo=normal;${U ? 'vF=aUv;if(uArv>.5&&(aParte<1.5||aParte>2.5)&&vL.y>1.){vec3 o=(modelMatrix*vec4(instanceMatrix[3].xyz,1.)).xyz-uCen,up=normalize(o);float k=vL.y*vL.y*.0105;vec3 v=vento(o,up);vW+=v*k+min(aParte,1.6)*k*.35*uVF*vec3(sin(uVT*7.+vL.x*2.+o.x),sin(uVT*6.3+vL.z*2.+o.y),sin(uVT*7.7+vL.y+o.z))*.5;w.xyz=vW;}' : ''}vS=fract(instanceMatrix[3].x*.137+instanceMatrix[3].z*.071);
gl_Position=projectionMatrix*viewMatrix*w;}`;
  const mat = new THREE.ShaderMaterial({ uniforms: Object.assign(uni(), { ...Pbr.u, uFol: { value: texFol }, uTr: { value: new THREE.Color(.24, .17, .11) }, uArv: { value: 1 }, ...(U ? Vento.u : {}) }), vertexShader: VS,
    fragmentShader: `precision highp float;${Pbr.GLSL}${U ? 'uniform sampler2D uFol;varying vec2 vF;' : ''}uniform vec3 uSol,uHaze,uCen,uTr;uniform float uHazeK;varying vec3 vN,vW,vC,vL,vNo;varying float vP,vS;
${U ? 'float hf(vec3 p){p=fract(p*.3183099+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}float nf(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);return mix(mix(mix(hf(i),hf(i+vec3(1,0,0)),f.x),mix(hf(i+vec3(0,1,0)),hf(i+vec3(1,1,0)),f.x),f.y),mix(mix(hf(i+vec3(0,0,1)),hf(i+vec3(1,0,1)),f.x),mix(hf(i+vec3(0,1,1)),hf(i+vec3(1,1,1)),f.x),f.y),f.z);}' : ''}
void main(){vec3 N=normalize(vN),col=mix(uTr,vC,step(.5,vP));${U ? `float pd=1.-smoothstep(120.,420.,length(cameraPosition-vW));if(vP>2.5){vec4 t=texture2D(uFol,vF);if(t.a<.42)discard;col*=(.75+2.1*t.r)*(.8+.4*nf(vL*.9+vS*9.))*vec3(1.08,1.,.85);pd=0.;}else if(vP>.5&&vP<1.5)col*=mix(1.,.72,pd);if(pd>0.){float a=nf(vL*2.6),b=nf(vL*6.5+3.);col*=mix(1.25,.85+a*.75+b*.55,pd);N=normalize(N+(vec3(a,b,nf(vL*4.+9.))-.5)*.9*pd);
if(vP>.5&&vP<1.5){float bo=abs(dot(normalize(vN),normalize(cameraPosition-vW)));if(nf(vL*4.3+vS*7.)*.6+nf(vL*9.+3.)*.4<mix(.6,.12,smoothstep(.0,.62,bo))*pd)discard;}}` : ''}
${Pbr.GLSL ? `if(uPbr>0.&&pd>0.){vec3 q=vL*(vP>.5?.3:.55),dx=dFdx(q),dy=dFdy(q),gg=normalize(vNo+1e-5);pz();if(vP>1.5&&vP<2.5)pt(2.,vL*.3,pw(gg),dx,dy,1.);else if(vP>.5)pt(0.,q,pw(gg),dx,dy,1.);else pt(13.,q,normalize(vec3(abs(gg.x),0.,abs(gg.z))+1e-4),dx,dy,1.);vec3 ra=gA/max(gW,.01);col*=mix(vec3(1.),vP>.5&&vP<1.5?ra*ra*1.2+.25:ra*1.15,uPbr*pd);N=normalize(N+gN/max(gW,.01)*.7*uPbr*pd);}` : ''}
${LUZ}
${U ? 'if(vP>.5&&vP<1.5||vP>2.5)c+=vC*vec3(1.,1.05,.3)*(pow(max(dot(-V,L),0.),3.)*.6+.12)*dia;' : ''} // luz atravessando a folha
c+=col*.1*dia*max(dot(N,up),0.); // céu iluminando o topo da copa
${BRUMA}gl_FragColor=vec4(c,1.);}` });
  if (U) mat.side = THREE.DoubleSide; // folhas vistas dos dois lados
  // Prédios: fachada com andares e janelas (coordenadas locais em u). De dia, vidro escuro que reflete o céu;
  // à noite, cerca de metade das janelas acende (amarelo quente / branco frio), sorteadas por janela e por prédio.
  const matP = new THREE.ShaderMaterial({ uniforms: Object.assign(uni(), { uArv: { value: 0 } }, U ? { ...Vento.u, ...Pbr.u } : {}), vertexShader: VS,
    fragmentShader: `precision highp float;${Pbr.GLSL}uniform vec3 uSol,uHaze,uCen;uniform float uHazeK;varying vec3 vN,vW,vC,vL,vNo;varying float vP,vS;
float hs(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);} // hash estável (o de seno chuviscava nas janelas)
void main(){vec3 N=normalize(vN),col=vC;vec3 nF=floor(vNo+.5);float sd=fract(vS*.6180339)*97.;
vec2 f=abs(vNo.x)>.5?vL.zy:vL.xy;float lado=1.-step(.5,abs(vNo.y));
vec2 cel=vec2(f.x/2.4,(f.y-1.2)/3.),id=floor(cel),fr=fract(cel);
float jan=lado*step(.18,fr.x)*step(fr.x,.82)*step(.25,fr.y)*step(fr.y,.8)*step(0.,cel.y),vid=0.,loja=0.;
${Pbr.GLSL ? `float est=fract(vS*7.31),dV=length(cameraPosition-vW),fN=1.-smoothstep(250.,700.,dV),yt=f.y-3.;bool torre=est>.62;
cel=vec2(f.x/(torre?1.7:2.4)+.5,(yt-4.)/(torre?3.4:3.2));id=floor(cel);fr=fract(cel);
{vec2 mr=torre?vec2(.05,.07):est>.3?vec2(.2,.24):vec2(.12,.3);vec2 aa=fwidth(cel)+1e-3,j=smoothstep(mr-aa,mr+aa,fr)*smoothstep(mr-aa,mr+aa,1.-fr);jan=lado*step(0.,cel.y)*j.x*j.y;
float cx=1.-smoothstep(.02,.02+aa.x,abs(fr.x-.5));if(!torre)jan*=1.-cx*fN*.8; // caixilho
loja=lado*step(yt,3.4)*step(.35,yt);float lx=fract(f.x/3.4);jan=max(jan,loja*smoothstep(.04,.07,lx)*smoothstep(.04,.07,1.-lx)*step(yt,2.7));}
if(uPbr>0.&&fN>0.){vec3 q=vL/6.,dx=dFdx(q),dy=dFdy(q);pz();pt(lado>.5?12.:3.,q,abs(nF),dx,dy,1.);vec3 ra=gA/max(gW,.01);col*=mix(vec3(1.),ra,fN*uPbr);N=normalize(N+gN/max(gW,.01)*.5*fN*uPbr*(1.-jan));}
if(lado>.5){float an=smoothstep(.0,.05,abs(fr.y-.02)-.03);if(!torre)col*=mix(1.,.72+.28*an,fN*step(0.,cel.y)); // laje de cada andar
col*=1.-.28*smoothstep(7.,0.,yt)*(.5+.5*hs(floor(f*1.5)))*.7;col*=mix(1.,.7+.3*smoothstep(0.,1.,fr.y),jan*0.);col=mix(col,vec3(.13,.13,.14),loja*(1.-jan)*.6);if(torre)col=mix(col,vec3(.2,.22,.25),.6);}
else col=mix(vec3(.34,.33,.32),col,.35);` : ''}
${LUZ}
${Pbr.GLSL ? 'c+=col*(.14+.1*dot(N,up))*dia;' : ''}
${Pbr.GLSL ? `{vec3 Ng=normalize(vN+(hs(id+sd)-.5)*.025),rf=reflect(-V,Ng);float ry=dot(rf,up),fr2=.1+.9*pow(1.-max(dot(V,Ng),0.),4.);
vec3 ceu=mix(uHaze*1.05,vec3(.2,.42,.75),smoothstep(0.,.6,ry));ceu=mix(uHaze*.45+vec3(.05),ceu,smoothstep(-.06,.03,ry))*(dia*.9+.06); // o vidro reflete céu em cima e cidade embaixo
vec3 den=mix(vec3(.05,.06,.075),vec3(.2,.18,.15),hs(id*1.7+sd)*.6)*(dia*.8+.1);vec3 vd=mix(den,ceu,clamp(fr2+(torre?.32:.12),0.,1.));vd+=vec3(1.,.93,.8)*pow(max(dot(rf,L),0.),220.)*2.*dia;c=mix(c,vd,jan);}` : `c=mix(c,mix(vec3(.12,.16,.22),vec3(.35,.45,.55)*(dif+.15),.5*dia),jan*.85); // vidro`}
float aceso=step(.5,hs(id+vec2(sd,abs(nF.z)*7.+nF.x*3.+sd*.37)))*jan;
c+=aceso*mix(vec3(1.,.78,.42),vec3(.8,.9,1.),step(.75,hs(id.yx+sd*1.3+5.)))*1.25*smoothstep(.15,.85,night);
${BRUMA}gl_FragColor=vec4(c,1.);}` });
  function malha(geo, n, m0) {
    const m = new THREE.InstancedMesh(geo, m0 || mat, n);
    m.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    const cor = new THREE.InstancedBufferAttribute(new Float32Array(n * 3), 3); cor.setUsage(THREE.DynamicDrawUsage);
    geo.setAttribute('aCor', cor); m.count = 0; m.frustumCulled = false; scene.add(m); return { m, cor, n, k: 0, sm: new Float32Array(n * 16), sc: new Float32Array(n * 3) };
  }
  const pinhos = malha(gPinho, MAXI), copas = malha(gCopa0, MAXI), pedras = malha(gPedra, MAXR), predios = malha(gPredio, MAXB, matP);
  // ultra: árvores detalhadas até ~1150 u; além disso, a versão simples (mesma cor e tamanho, ~1/8 dos triângulos)
  const simples = (r, h, y, c) => junta(c ? [[tronco(.42, 4.6), 0], [bola(3.3, 6.5, 1, .95), 1]] : [[tronco(.32, 3), 0], [(() => { const g = new THREE.ConeGeometry(r, h, 6, 1, true); g.translate(0, y + h / 2, 0); return g; })(), 1]]);
  const pinhosL = U ? malha(simples(2.5, 10, 1.7, false), MAXI) : pinhos, copasL = U ? malha(simples(0, 0, 0, true), MAXI) : copas;
  const todas = U ? [pinhos, copas, pedras, predios, pinhosL, copasL] : [pinhos, copas, pedras, predios];
  if (U) for (const g of todas) g.m.layers.set(1); // o reflexo da nave (câmera cúbica) não precisa redesenhar a floresta

  // sorteio determinístico por célula
  const hsh = (a, b, c, s) => { let n = Math.imul(a | 0, 374761393) + Math.imul(b | 0, 668265263) + Math.imul(c | 0, 1274126177) + Math.imul(s, 362437) | 0; n = Math.imul(n ^ (n >>> 13), 1274126177); return ((n ^ (n >>> 16)) >>> 0) / 4294967296; };
  const o3 = new THREE.Object3D(), up = V(), qa = new THREE.Quaternion(), qy = new THREE.Quaternion(), Y = V(0, 1, 0), tc = new THREE.Color();
  const centro = V(1e9, 0, 0), cLocal = V(), tmp = V(), ta = V(), tb = V();
  let R = 1, CEN = V();

  // cor do chão (a mesma conta do shader da Terra, sem o ruído fino): a copa é um tom mais escuro dela
  const sst = (a, b, x) => { const t = Utils.clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
  const mixC = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
  const TROP = [.12, .4, .14], TEMP = [.3, .54, .2], TAI = [.15, .32, .2], TUN = [.5, .5, .4], SAV = [.64, .6, .3], DES = [.88, .73, .46];
  function corChao(lat, u) {
    let verde = mixC(TROP, TEMP, sst(.12, .42, lat)); verde = mixC(verde, TAI, sst(.5, .64, lat)); verde = mixC(verde, TUN, sst(.66, .78, lat)); if (U) { const m = (verde[0] + verde[1] + verde[2]) * .4; verde = mixC(verde, [m * 1.15, m * 1.12, m * .62], .3); } // ultra: verde menos puro (igual ao chão em planetas.js)
    let arido = mixC(DES, SAV, sst(.32, .52, lat)); arido = mixC(arido, TUN, sst(.6, .74, lat));
    return mixC(verde, arido, sst(.45, .72, u));
  }
  // inclinação do chão DESENHADO (mesma conta da rocha no shader): 1 - cos do ângulo entre a normal e o "para cima"
  function inclinacao(nx, ny, nz) {
    up.set(nx, ny, nz); ta.set(ny, -nx, 0); if (ta.lengthSq() < 1e-6) ta.set(0, nz, -ny); ta.normalize(); tb.crossVectors(up, ta);
    const e = 10 / R, h0 = Planetas.alturaMalha(nx, ny, nz);
    const ha = Planetas.alturaMalha(nx + ta.x * e, ny + ta.y * e, nz + ta.z * e) - h0, hb = Planetas.alturaMalha(nx + tb.x * e, ny + tb.y * e, nz + tb.z * e) - h0;
    return 1 - 1 / Math.sqrt(1 + (ha * ha + hb * hb) / 100);
  }

  function poe(g, x, y, z, sx, sy, sz, yaw, r, gg, b, afunda) {
    if (g.k >= g.n) return;
    up.set(x, y, z); if (yaw === null) qa.setFromRotationMatrix(mB.makeBasis(b1x, up, b1z)); else { qa.setFromUnitVectors(Y, up); qy.setFromAxisAngle(Y, yaw); qa.multiply(qy); }
    const h = R + Planetas.alturaMalha(x, y, z) - afunda;
    o3.position.set(CEN.x + x * h, CEN.y + y * h, CEN.z + z * h); o3.quaternion.copy(qa); o3.scale.set(sx, sy, sz); o3.updateMatrix();
    o3.matrix.toArray(g.sm, g.k * 16); g.sc[g.k * 3] = r; g.sc[g.k * 3 + 1] = gg; g.sc[g.k * 3 + 2] = b; g.k++; // grava no rascunho: só vai para a malha visível no fim
  }
  const CORES_P = [[.62, .6, .57], [.72, .68, .6], [.48, .5, .53], [.55, .58, .62], [.78, .74, .66], [.4, .42, .46]];
  function cidade(i, j, s0, nx, ny, nz, cid) { // um quarteirão: até 4 prédios, mais altos no miolo da cidade
    const q = CEL / 2;
    for (let a = 0; a < 2; a++) for (let b = 0; b < 2; b++) {
      const k = a * 2 + b, hr = hsh(i, j, s0, 20 + k);
      if (hr > .35 + cid * .6) continue; // borda da cidade: mais espaçada
      // desloca dentro do quarteirão no plano tangente
      up.set(nx, ny, nz); ta.set(ny, -nx, 0); if (ta.lengthSq() < 1e-6) ta.set(0, nz, -ny); ta.normalize(); tb.crossVectors(up, ta);
      const ox = (a - .5) * q + (hsh(i, j, s0, 30 + k) - .5) * 3, oy = (b - .5) * q + (hsh(i, j, s0, 40 + k) - .5) * 3;
      tmp.set(nx, ny, nz).addScaledVector(ta, ox / R).addScaledVector(tb, oy / R).normalize();
      const w = 6 + hsh(i, j, s0, 50 + k) * 7, d = 6 + hsh(i, j, s0, 60 + k) * 7, alto = 5 + Math.pow(hsh(i, j, s0, 70 + k), 2.2) * (10 + cid * 70);
      const cc = CORES_P[(hsh(i, j, s0, 80 + k) * CORES_P.length) | 0];
      poe(predios, tmp.x, tmp.y, tmp.z, w, alto, d, ((hsh(i, j, s0, 90) * 4) | 0) * 1.5708 + .3, cc[0], cc[1], cc[2], 1.5);
    }
  }
  // ultra: quarteirão de 46 u alinhado às ruas pintadas no chão (planetas.js): torre única, 2×2 ou 3×3 prédios, ou praça
  const feitos = new Set(), QD = 46, b1x = V(), b1z = V(), mB = new THREE.Matrix4();
  function noPlano(ia, ib, ic, sg, b, c) { const r2 = R * R - b * b - c * c; if (r2 <= 0) return false; const a = Math.sqrt(r2); if (a < Math.abs(b) || a < Math.abs(c)) return false; tmp.setComponent(ia, sg * a); tmp.setComponent(ib, b); tmp.setComponent(ic, c); tmp.multiplyScalar(1 / R); return true; }
  function quarteirao(ia, ib, ic, sg, bi, bj, s0) {
    const cb = (bi + .5) * QD, cc = (bj + .5) * QD, h = k => hsh(bi, bj, s0, 100 + k); if (!noPlano(ia, ib, ic, sg, cb, cc)) return;
    const c0 = Planetas.campoTerra(tmp.x, tmp.y, tmp.z), cid = c0.cid; if (cid < .27) return;
    const arv = (ox, oz, k, e) => { if (!noPlano(ia, ib, ic, sg, cb + ox, cc + oz)) return; const ch = corChao(Math.abs(tmp.y), c0.u), t = .6 + h(k) * .2; poe(copas, tmp.x, tmp.y, tmp.z, e, e * (.9 + h(k + 1) * .3), e, h(k + 2) * 6.28, ch[0] * t * .85, ch[1] * t, ch[2] * t * .8, .4); };
    for (let k = 0; k < 8; k++) if (h(10 + k) < .6) { const l = (k & 1 ? 7.7 : -7.7), s = 17.2 * (k & 2 ? 1 : -1); arv(k & 4 ? s : l, k & 4 ? l : s, 200 + k * 3, .5 + h(30 + k) * .18); } // calçada
    if (((bi * 3 + bj * 5) % 11 + 11) % 11 === 0) { for (let k = 0; k < 11; k++) arv((h(40 + k) - .5) * 27, (h(60 + k) - .5) * 27, 240 + k * 3, .75 + h(80 + k) * .5); return; } // praça
    const tp = h(1), n = tp < .22 + cid * .15 ? 1 : tp < .68 ? 2 : 3, passo = n === 2 ? 15.6 : 10.6;
    for (let a = 0; a < n; a++) for (let b = 0; b < n; b++) {
      if (n === 3 && a === 1 && b === 1) continue; const k = 300 + (a * 3 + b) * 6; if (n > 1 && h(k) > .55 + cid * .5) continue;
      const w = n === 1 ? 17 + h(k + 1) * 8 : n === 2 ? 11 + h(k + 1) * 3.6 : 8 + h(k + 1) * 2.2, d = n === 1 ? 17 + h(k + 2) * 8 : n === 2 ? 11 + h(k + 2) * 3.6 : 8 + h(k + 2) * 2.2, o = (n - 1) / 2;
      if (!noPlano(ia, ib, ic, sg, cb + (a - o) * passo, cc + (b - o) * passo)) continue;
      const alto = (n === 1 ? 26 + h(k + 3) * (20 + cid * 85) : 6 + Math.pow(h(k + 3), 1.8) * (8 + cid * (n === 2 ? 50 : 22))) + 3, cp = CORES_P[(h(k + 4) * CORES_P.length) | 0];
      b1x.set(0, 0, 0).setComponent(ib, 1).addScaledVector(tmp, -tmp.getComponent(ib)).normalize(); b1z.crossVectors(b1x, tmp); // eixos das ruas no plano do chão
      poe(predios, tmp.x, tmp.y, tmp.z, w, alto, d, null, cp[0] * 1.15, cp[1] * 1.15, cp[2] * 1.15, 3);
    }
  }
  function* gerar(cx, cy, cz) { // (cx,cy,cz): ponto da superfície (relativo ao centro da Terra) sob a câmera
    for (const g of todas) g.k = 0; feitos.clear();
    const eixos = [[0, 1, 2], [1, 2, 0], [2, 0, 1]], c = [cx, cy, cz], lim = R / Math.sqrt(3) - RAIO;
    for (const [ia, ib, ic] of eixos) for (const sg of [1, -1]) {
      if (sg * c[ia] < lim) continue; // esta face do cubo não encosta na região
      const b0 = Math.floor((c[ib] - RAIO) / CEL), b1 = Math.ceil((c[ib] + RAIO) / CEL), c0 = Math.floor((c[ic] - RAIO) / CEL), c1 = Math.ceil((c[ic] + RAIO) / CEL);
      for (let i = b0; i <= b1; i++) for (let j = c0; j <= c1; j++) {
        if (performance.now() > prazo) { yield; prazo = performance.now() + BUD; } // devolve o quadro: a geração é feita em fatias de ~1,5 ms
        const s0 = (ia * 2 + (sg > 0 ? 0 : 1)) * 7919, h1 = hsh(i, j, s0, 1);
        const pb = (i + .1 + .8 * h1) * CEL, pc = (j + .1 + .8 * hsh(i, j, s0, 2)) * CEL, r2 = R * R - pb * pb - pc * pc;
        if (r2 <= 0) continue;
        const pa = sg * Math.sqrt(r2);
        if (Math.abs(pa) < Math.abs(pb) || Math.abs(pa) < Math.abs(pc)) continue; // o ponto pertence a outra face
        const p = [0, 0, 0]; p[ia] = pa; p[ib] = pb; p[ic] = pc;
        const dx = p[0] - cx, dy = p[1] - cy, dz = p[2] - cz; if (dx * dx + dy * dy + dz * dz > RAIO * RAIO) continue; const pertoD = dx * dx + dy * dy + dz * dz < DET * DET;
        const nx = p[0] / R, ny = p[1] / R, nz = p[2] / R, cp = Planetas.campoTerra(nx, ny, nz);
        if (U && cp.cid > .12) { const bi = i >> 1, bj = j >> 1, kq = s0 + ',' + bi + ',' + bj; if (!feitos.has(kq)) { feitos.add(kq); quarteirao(ia, ib, ic, sg, bi, bj, s0); } if (cp.cid > .16) continue; }
        if (cp.v <= .09 || cp.lago > -.03 || cp.rio < .07) continue; // mar, praia, lago, rio (com margem)
        if (!U && cp.cid > .3) { cidade(i, j, s0, nx, ny, nz, cp.cid); continue; } // cidade: prédios, nada de floresta
        const hN = cp.v, lat = Math.abs(ny), seco = cp.u, sorte = hsh(i, j, s0, 3), yaw = hsh(i, j, s0, 4) * 6.283;
        const incl = inclinacao(nx, ny, nz);
        const rocha = Math.max(sst(.07, .17, incl), sst(.36, .56, hN)), neve = sst(.6, .72, hN - incl * .9);
        if (neve > .3) continue;
        if (!Pbr.GLSL && sorte < rocha * .3 + sst(.55, .8, seco) * .05) { const v = .38 + hsh(i, j, s0, 5) * .2, e = .8 + hsh(i, j, s0, 6) * 2.6; poe(pedras, nx, ny, nz, e, e, e, yaw, v * 1.02, v, v * .95, .6 * e); continue; }
        if (rocha > .35 || cp.cid > .08) continue; // encosta de pedra e subúrbio: sem árvore
        // densidade da floresta: manchas grandes + clareiras; menos no seco, nada no gelo e no alto da montanha
        const mancha = Utils.vn(nx * 61 + ny * 17 + 40, nz * 61 - ny * 23 + 9);
        const dens = (U ? .38 + 1.1 * mancha * mancha : .25 + .85 * mancha) * (1 - sst(.45, .72, seco) * .9) * (1 - sst(.3, .42, hN)) * (1 - sst(.68, .78, lat));
        if (sorte > dens) continue;
        const e = .9 + hsh(i, j, s0, 7) * 1.3, var1 = hsh(i, j, s0, 8), alt = e * (.85 + .3 * hsh(i, j, s0, 9)), ch = corChao(lat, seco);
        if (lat > .5 || hN > .26 || (lat > .35 && var1 < .5)) { // conífera: verde-escuro azulado do mesmo bioma
          const k = .5 + var1 * .18; poe(pertoD ? pinhos : pinhosL, nx, ny, nz, e, alt, e, yaw, ch[0] * k * .8, ch[1] * k, ch[2] * k * 1.05, .6 * e);
        } else { // folhosa: o verde do chão, mais escuro e saturado (na savana, árvore baixa e esparsa)
          const k = .62 + var1 * .22, sv = seco > .55 ? .6 : 1; poe(pertoD ? copas : copasL, nx, ny, nz, e * sv, alt * sv, e * sv, yaw, ch[0] * k * .85, ch[1] * k, ch[2] * k * .8, .6 * e);
        }
      }
    }
    for (const g of todas) { g.m.instanceMatrix.array.set(g.sm.subarray(0, g.k * 16)); g.cor.array.set(g.sc.subarray(0, g.k * 3)); g.m.count = g.k; g.m.instanceMatrix.needsUpdate = true; g.cor.needsUpdate = true; }
  }
  const BUD = U ? 2.6 : 1.5; let prazo = 0, tarefa = null;
  let ativo = false;
  // camPos: posição da câmera; cen: centro da Terra; raio: raio da Terra
  function atualizar(camPos, cen, raio) {
    R = raio; CEN = cen; mat.uniforms.uCen.value.copy(cen); matP.uniforms.uCen.value.copy(cen);
    cLocal.copy(camPos).sub(cen); const d = cLocal.length(), alt = d - R;
    const on = alt < 2600;
    if (on !== ativo) { ativo = on; for (const g of todas) g.m.visible = on; if (!on) { centro.set(1e9, 0, 0); tarefa = null; } }
    if (!on) return;
    cLocal.multiplyScalar(R / d); // ponto da superfície sob a câmera
    if (!tarefa && tmp.copy(cLocal).sub(centro).lengthSq() > (RAIO * .22) ** 2) { centro.copy(cLocal); for (const g of todas) g.k = 0; tarefa = gerar(cLocal.x, cLocal.y, cLocal.z); }
    if (tarefa) { prazo = performance.now() + BUD; if (tarefa.next().done) tarefa = null; }
  }
  // folhosas a menos de r da câmera (o: relativo ao centro da Terra), para as folhas soltas (vida.js)
  function copasPerto(o, r) { const A = copas.m.instanceMatrix.array, C = copas.cor.array, l = []; for (let i = 0; i < copas.m.count && l.length < 160; i++) { const j = i * 16, x = A[j + 12] - CEN.x, y = A[j + 13] - CEN.y, z = A[j + 14] - CEN.z; if ((x - o.x) ** 2 + (y - o.y) ** 2 + (z - o.z) ** 2 < r * r) l.push({ x, y, z, e: Math.hypot(A[j], A[j + 1], A[j + 2]), r: C[i * 3], g: C[i * 3 + 1], b: C[i * 3 + 2] }); } return l; }
  return { atualizar, copasPerto, sst, corChao, inclinacao, info: () => todas.map(g => g.k) };
})();
