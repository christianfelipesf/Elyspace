'use strict';
/* Planetas — superfície procedural em shader (sem textura/sem costura, detalhe cresce ao chegar perto)
   + atmosfera por fresnel + dados físicos (gravidade, densidade do ar). */
const Planetas = (() => {
  const uSol = { value: new THREE.Vector3(0, 1, 0) }, uT = { value: 0 }, uHaze = { value: new THREE.Color(.6, .8, 1) }, uHazeK = { value: 0 };
  const VS = 'attribute float aH;attribute vec3 aQ;varying vec3 vP,vW,vNm,vQ;varying float vH;void main(){vP=position;vH=aH;vQ=aQ;vNm=normal;vW=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*viewMatrix*vec4(vW,1.);}';
  const NZ = `precision highp float;uniform float uR,uSeed;
float hs(vec3 p){p=fract(p*.3183099+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
float vn(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);
return mix(mix(mix(hs(i),hs(i+vec3(1,0,0)),f.x),mix(hs(i+vec3(0,1,0)),hs(i+vec3(1,1,0)),f.x),f.y),mix(mix(hs(i+vec3(0,0,1)),hs(i+vec3(1,0,1)),f.x),mix(hs(i+vec3(0,1,1)),hs(i+vec3(1,1,1)),f.x),f.y),f.z);}
float fbm(vec3 p,float px){float a=.5,s=0.,f=1.;for(int i=0;i<4;i++){float w=clamp(6.2832*uR/(2.2*f)/px*.4-.5,0.,1.);if(w<=0.){s+=a;break;}s+=a*(w*vn(p*f+uSeed)+(1.-w)*.5);f*=2.03;a*=.5;}return s;}`;
  const FS = NZ + `uniform float uK,uCap,uSea,uF,uKb,uVis,uT,uAtmI,uGeo;uniform vec3 uA,uB,uC,uAtm,uSol,uHaze;uniform float uHazeK;varying vec3 vP,vW,vNm,vQ;varying float vH;
void main(){
vec3 N=normalize(vP),V=normalize(cameraPosition-vW),L=normalize(uSol),Nm=N;
float dist=length(cameraPosition-vW),px=max(.03,dist*.0025),ep=max(px/uR,.0003);
vec3 q=N*2.2,Lt=normalize(L-N*dot(L,N)+1e-4),col=vec3(.5);
float lat=abs(N.y),sh=1.,spec=0.,em=0.,h=0.,hL=0.,lights=0.;
if(uK<.5){
 if(uGeo>.5){Nm=normalize(vNm);h=vH;
  if(h<=0.||vQ.z>0.||abs(vQ.y)<.02){
   col=(h<=0.)?mix(vec3(.16,.62,.74),vec3(.03,.16,.42),clamp(-h*1.6,0.,1.)):vec3(.2,.66,.78);spec=1.;
   Nm=normalize(Nm+.05*(vec3(vn(N*300.+uT*.0004),vn(N*300.+9.),vn(N*300.+19.))-.5)*(1.-smoothstep(300.,2500.,dist)));}
  else{col=mix(vec3(.36,.68,.28),vec3(.78,.7,.38),smoothstep(.45,.7,vQ.x));col=mix(vec3(.9,.84,.6),col,smoothstep(.02,.09,h));
   col=mix(col,vec3(.5,.46,.42),smoothstep(.35,.6,h));col=mix(col,vec3(.97),smoothstep(.62,.8,h));
   float cm=smoothstep(.55,.75,vn(N*9.+3.))*smoothstep(0.,.06,h)*(1.-smoothstep(.2,.45,h))*(1.-smoothstep(.7,.85,lat));
   float wl=6.2832*uR/260.,w1=1.-smoothstep(wl*.15,wl*.45,px);
   float dots=step(.6,vn(N*260.))*.9+step(.68,vn(N*900.))*.6;
   lights=cm*mix(.3,dots,w1);col=mix(col,vec3(.55,.53,.58),cm*.55*(1.-w1*.4));}
 }else{float m=fbm(N*3.3+7.,px*1.5);h=fbm(q,px);hL=fbm(q+Lt*ep*2.2,px);sh=1.-clamp((hL-h)/ep*uKb*.6,-.5,.5);
  if(h<uSea){col=mix(vec3(.09,.5,.62),vec3(.02,.1,.32),clamp((uSea-h)*6.,0.,1.));spec=1.;}
  else{col=mix(uB,uC,smoothstep(.42,.62,m));col=mix(col,vec3(.4,.38,.36),smoothstep(.66,.8,h));}
 }
 float ice=smoothstep(uCap-.03,uCap+.03,lat+h*.1);col=mix(col,vec3(.93,.96,1.),ice);if(ice>.5){spec=0.;lights=0.;}
}else if(uK<1.5){
 h=fbm(q,px);hL=fbm(q+Lt*ep*2.2,px);sh=1.-clamp((hL-h)/ep*uKb*.6,-.5,.5);
 col=mix(uA,uB,smoothstep(.3,.72,h));
 float c=fbm(N*9.,px);col=mix(col,uC,smoothstep(.6,.72,c)*.6);col*=.85+.3*c;
 col=mix(col,vec3(.92,.95,1.),smoothstep(uCap,uCap+.04,lat+(h-.5)*.1));
}else if(uK<2.5){
 float t=fbm(vec3(N.x*2.,N.y*7.,N.z*2.),px);
 col=mix(uA,uB,sin((N.y+(t-.5)*.3)*uF)*.5+.5)*(.9+.2*t);
 float sp=smoothstep(.22,.05,length(N-normalize(vec3(.8,-.3,.55))));col=mix(col,uC,sp*step(uCap,0.)*.9);
}else{
 float c=1.-abs(2.*fbm(N*4.,px)-1.);float line=smoothstep(.9,.985,c);
 col=mix(uA*(.5+c*.4),vec3(1.,.45,.08),line);em=line;
}
float nl=dot(Nm,L),dif=clamp((nl+.06)/1.06,0.,1.);dif=mix(dif,floor(dif*3.+.5)/3.,.55)*sh; // iluminação em faixas (cartoon)
float rim=pow(1.-max(dot(N,V),0.),3.);
float night=1.-smoothstep(-.12,.2,nl); // 0 dia .. 1 noite
vec3 c=col*(dif*1.1+.04)+col*(vec3(.045,.055,.09)+uAtm*.2*uAtmI)*night+uAtm*rim*(dif+night*.35)*uAtmI*.7;
c+=spec*pow(max(dot(reflect(-L,Nm),V),0.),50.)*dif*.7;c+=em*vec3(1.,.4,.1)*1.3;
c+=lights*(1.-smoothstep(-.08,.14,nl))*vec3(1.,.78,.4)*1.5;
float hz=clamp(1.-exp(-dist*uHazeK),0.,1.);hz=max(hz,pow(1.-max(dot(N,V),0.),4.)*clamp(uHazeK*16000.,0.,1.)*.85); // névoa do ar; rente ao horizonte o chão se dissolve na bruma
c=mix(c,uHaze,hz);
gl_FragColor=vec4(c,uVis);}`;
  // Atmosfera: o brilho depende da distância entre o raio visual e o centro do planeta (b): máximo rente ao horizonte do planeta
  // e zero no topo da atmosfera. Assim a borda externa nunca aparece, por menos faces que a casca tenha (sem contorno poligonal).
  // Dentro da atmosfera (olhando para fora) vale o brilho de horizonte de antes.
  const VSA = 'varying vec3 vW,vC;void main(){vW=(modelMatrix*vec4(position,1.)).xyz;vC=(modelMatrix*vec4(0.,0.,0.,1.)).xyz;gl_Position=projectionMatrix*viewMatrix*vec4(vW,1.);}';
  const FSA = `precision highp float;uniform vec3 uCor,uSol;uniform float uInt,uVis,uR,uTop;varying vec3 vW,vC;
void main(){vec3 V=normalize(cameraPosition-vW),d=-V,oc=cameraPosition-vC;
float tca=-dot(oc,d),b=tca>0.?length(oc+d*tca):length(oc);
vec3 N=normalize(cameraPosition+d*max(tca,0.)-vC);
if(tca>0.&&b>=uTop)discard;
float t=clamp((b-uR)/(uTop-uR),0.,1.);
float k=max(b-uR,0.)/(uTop-uR),fF=.4*pow(1.-t,1.6)+.7*exp(-k/.1),fD=pow(1.-abs(dot(normalize(vW-vC),V)),2.4);
float f=mix(fD,fF,smoothstep(-.05*uR,.05*uR,tca));
float nl=dot(N,normalize(uSol)),l=clamp(nl*1.2+.45,0.,1.),tw=exp(-pow(nl*3.5,2.));
float a=f*uInt*(.3+.7*l+.35*tw);vec3 c=mix(uCor*(.45+.75*l),vec3(1.,.5,.2),tw*.45);c=mix(c,vec3(1.,.96,.88),exp(-k/.04)*.35*l); // halo largo + linha luminosa rente ao horizonte, mais branca no lado do sol
gl_FragColor=vec4(c,a*uVis);}`;

  const C = (r, g, b) => new THREE.Color(r, g, b);
  // k: 0 oceano · 1 rocha · 2 gás/gelo · 3 lava
  const NOMEADOS = {
    Terra: { k: 0, A: [0, 0, 0], B: [.2, .5, .17], C: [.72, .62, .38], sea: .5, cap: .84, kb: .035, atmI: 1 },
    Lua: { k: 1, A: [.38, .38, .4], B: [.72, .72, .74], C: [.25, .25, .28], cap: 9, kb: .07 },
    'Mercúrio': { k: 1, A: [.32, .3, .29], B: [.62, .58, .55], C: [.2, .19, .19], cap: 9, kb: .07 },
    'Vênus': { k: 2, A: [.8, .62, .32], B: [.95, .85, .58], C: [0, 0, 0], cap: 9, F: 6, atmI: 1 },
    Marte: { k: 1, A: [.5, .22, .1], B: [.82, .46, .26], C: [.3, .13, .07], cap: .9, kb: .06, atmI: .5 },
    'Júpiter': { k: 2, A: [.55, .38, .25], B: [.92, .8, .62], C: [.75, .3, .15], cap: -1, F: 20, atmI: .6 },
    Saturno: { k: 2, A: [.78, .66, .46], B: [.96, .89, .7], C: [0, 0, 0], cap: 9, F: 13, atmI: .6 },
    Urano: { k: 2, A: [.5, .78, .84], B: [.72, .92, .94], C: [0, 0, 0], cap: 9, F: 5, atmI: 1 },
    Netuno: { k: 2, A: [.12, .26, .72], B: [.3, .5, .96], C: [0, 0, 0], cap: 9, F: 9, atmI: 1 },
    // planetas-anões: rocha/gelo sem atmosfera (Plutão tem só uma névoa fina)
    Ceres: { k: 1, A: [.26, .26, .27], B: [.5, .49, .48], C: [.85, .86, .88], cap: 9, kb: .07 },
    'Plutão': { k: 1, A: [.45, .3, .2], B: [.86, .78, .66], C: [.96, .93, .88], cap: 9, kb: .05, atmI: .4 },
    'Éris': { k: 1, A: [.7, .7, .74], B: [.92, .92, .95], C: [.82, .83, .88], cap: 9, kb: .04 },
  };
  function params(nome, tipo, seed) {
    if (NOMEADOS[nome]) return NOMEADOS[nome];
    const r = i => Utils.hash(Math.floor(seed * 13) + i, 91), hc = (h, s, l) => new THREE.Color().setHSL(h, s, l);
    const a = hc(r(1), .4, .3), b = hc(r(1) + .06, .5, .6), c = hc(r(2), .4, .4);
    const o = { oceano: { k: 0, B: hc(.3 + r(3) * .2, .5, .35), C: hc(.1 + r(4) * .1, .4, .5), sea: .45 + r(5) * .15, cap: .8, kb: .035, atmI: 1 },
      deserto: { k: 1, A: a, B: b, C: c, cap: 9, kb: .06, atmI: .4 }, gelo: { k: 2, A: a, B: b, C: c, cap: 9, F: 6 + r(6) * 8, atmI: 1 },
      lava: { k: 3, A: hc(r(1), .3, .12), B: b, C: c, cap: 9, atmI: 1 }, gas: { k: 2, A: a, B: b, C: c, cap: 9, F: 10 + r(6) * 14, atmI: .6 } }[tipo] || { k: 1, A: a, B: b, C: c, cap: 9 };
    return o;
  }
  // Física: g em u/s² (proporcional às gravidades reais), densidade relativa ao nível do mar da Terra
  const G = { Terra: 22, Lua: 3.6, 'Mercúrio': 8.4, 'Vênus': 19.8, Marte: 8.4, 'Júpiter': 55, Saturno: 23.5, Urano: 19.6, Netuno: 25, Sol: 40, Ceres: 1.2, 'Plutão': 2.4, 'Éris': 3 };
  const GT = { oceano: 20, deserto: 9, gelo: 21, lava: 18, gas: 30 };
  const RHO = { Terra: 1, Lua: 0, 'Mercúrio': 0, 'Vênus': 2.2, Marte: .2, 'Júpiter': 1.5, Saturno: 1.5, Urano: 1.3, Netuno: 1.3, Sol: 0, Ceres: 0, 'Plutão': .04, 'Éris': 0 };
  const RHOT = { oceano: 1, deserto: .3, gelo: 1.3, lava: 1.6, gas: 1.5 };
  function fisica(nome, tipo, R) {
    const g = G[nome] || GT[tipo] || 15, rho0 = RHO[nome] !== undefined ? RHO[nome] : (RHOT[tipo] || 0);
    const H = Math.max(8, R * .036) * (nome === 'Vênus' ? 1.5 : nome === 'Terra' ? 2.2 : 1);
    return { g, GM: g * R * R, H, rho0, soi: R * 7, atmoR: R + (rho0 > 0 ? 4.5 * H : 0) };
  }
  // Relevo da Terra (CPU): a MESMA função gera a malha e a colisão. Cordilheiras largas, lagos e rios.
  const AMP = 110, MAR = .5;
  function h3(i, j, k) { let n = Math.imul(i, 374761393) + Math.imul(j, 668265263) + Math.imul(k, 1274126177) | 0; n = Math.imul(n ^ (n >>> 13), 1274126177); return ((n ^ (n >>> 16)) >>> 0) / 4294967296; }
  function vn3(x, y, z) {
    const ix = Math.floor(x), iy = Math.floor(y), iz = Math.floor(z);
    let fx = x - ix, fy = y - iy, fz = z - iz; fx *= fx * (3 - 2 * fx); fy *= fy * (3 - 2 * fy); fz *= fz * (3 - 2 * fz);
    const L = (a, b, t) => a + (b - a) * t;
    return L(L(L(h3(ix, iy, iz), h3(ix + 1, iy, iz), fx), L(h3(ix, iy + 1, iz), h3(ix + 1, iy + 1, iz), fx), fy),
      L(L(h3(ix, iy, iz + 1), h3(ix + 1, iy, iz + 1), fx), L(h3(ix, iy + 1, iz + 1), h3(ix + 1, iy + 1, iz + 1), fx), fy), fz);
  }
  function bruto(nx, ny, nz) { let a = .5, s = 0, f = 1.6; for (let i = 0; i < 7; i++) { s += a * vn3(nx * f + 3.7, ny * f + 2.6, nz * f + 4.8); f *= 2.03; a *= .5; } return s; }
  const sst = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
  let _hh = 0, _hv = 0, _hu = 0, _hr = 1, _hl = -1; // altura(u), sinal/forma, umidade, campo do rio, campo do lago
  function campo(nx, ny, nz) {
    const h = bruto(nx, ny, nz), v = (h - MAR) / .3;
    _hu = 0; _hr = 1; _hl = -1;
    if (v <= 0) { _hh = 0; _hv = Math.max(-1, (h - MAR) * 2.5); return; }
    const vv = Math.min(1, v);
    const r = vn3(nx * 7 + 11, ny * 7 + 5, nz * 7 + 2), ridge = 1 - Math.abs(2 * r - 1);
    const mont = ridge * ridge * sst(.2, .6, vv);                          // cordilheiras: cristas largas, ~1 a 2 mil u de base
    let k = Math.min(1, Math.pow(vv, 1.5) * .5 + mont * .7);
    if (v < .6) { _hr = vn3(nx * 4 + 40, ny * 4 + 7, nz * 4 + 1) - .5; k *= .45 + .55 * sst(.02, .2, Math.abs(_hr)); } // rio: vale estreito
    if (v < .45) { _hl = vn3(nx * 5 + 20, ny * 5 + 3, nz * 5 + 9) - .74; const t = Math.min(1, Math.max(0, -_hl / .1)); k *= 1 - (1 - sst(.35, .45, v)) * (1 - t); } // lago: bacia plana
    _hh = k * AMP; _hv = Math.max(.02, k); _hu = vn3(nx * 3 + 1, ny * 3 + 8, nz * 3 + 4);
  }
  const alturaTerra = (nx, ny, nz) => { campo(nx, ny, nz); return _hh; };
  function geoTerra(R) {
    let g = new THREE.SphereGeometry(R, 256, 128);
    const P = g.attributes.position, n = P.count, aH = new Float32Array(n), aQ = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) {
      const l = Math.hypot(P.getX(i), P.getY(i), P.getZ(i)), x = P.getX(i) / l, y = P.getY(i) / l, z = P.getZ(i) / l;
      campo(x, y, z); const r = R + _hh;
      aH[i] = _hv; aQ[i * 3] = _hu; aQ[i * 3 + 1] = _hr; aQ[i * 3 + 2] = _hl;
      P.setXYZ(i, x * r, y * r, z * r);
    }
    g.setAttribute('aH', new THREE.BufferAttribute(aH, 1)); g.setAttribute('aQ', new THREE.BufferAttribute(aQ, 3));
    g = g.toNonIndexed(); g.computeVertexNormals(); // faces planas = visual low poly
    return g;
  }
  // Nuvens volumétricas: cada nuvem é um aglomerado de "puffs" (esferas macias desenhadas como billboards).
  // O shader reconstrói a normal de uma esfera em cada puff e ilumina pelo Sol real: topo claro, base azulada,
  // crepúsculo alaranjado e noite escura. Puffs somem suavemente perto da câmera (dá para atravessar a nuvem).
  function nuvens3D(R, lite) {
    const MAXI = lite ? 1500 : 3200, NC = lite ? 90 : 170;
    const uni = THREE.UniformsUtils.merge([THREE.UniformsLib.fog]); uni.uSol = uSol; uni.uMaxD = { value: 1e9 }; // uSol compartilhado: não clonar
    const mat = new THREE.ShaderMaterial({ uniforms: uni, transparent: true, depthWrite: false, fog: true,
      vertexShader: `uniform float uMaxD;attribute vec4 aS;varying vec2 vUv;varying vec3 vC,vCen;varying float vSeed,vH,vD,vSz;
#include <fog_pars_vertex>
void main(){vec3 c=(modelMatrix*instanceMatrix*vec4(0.,0.,0.,1.)).xyz;vC=c;vCen=(modelMatrix*vec4(0.,0.,0.,1.)).xyz;
vec3 rt=vec3(viewMatrix[0][0],viewMatrix[1][0],viewMatrix[2][0]),up=vec3(viewMatrix[0][1],viewMatrix[1][1],viewMatrix[2][1]);
vUv=position.xy;vSeed=aS.y;vH=aS.z;vSz=aS.x;vec3 w=c+(rt*position.x+up*position.y)*aS.x;
vec4 mvPosition=viewMatrix*vec4(w,1.);vD=length(mvPosition.xyz);gl_Position=vD>uMaxD?vec4(2.,2.,2.,1.):projectionMatrix*mvPosition; // além da névoa: nem rasteriza
#include <fog_vertex>
}`,
      fragmentShader: `precision highp float;uniform vec3 uSol;varying vec2 vUv;varying vec3 vC,vCen;varying float vSeed,vH,vD,vSz;
#include <fog_pars_fragment>
float h3(vec3 p){p=fract(p*.3183099+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
float n3(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);
return mix(mix(mix(h3(i),h3(i+vec3(1.,0.,0.)),f.x),mix(h3(i+vec3(0.,1.,0.)),h3(i+vec3(1.,1.,0.)),f.x),f.y),mix(mix(h3(i+vec3(0.,0.,1.)),h3(i+vec3(1.,0.,1.)),f.x),mix(h3(i+vec3(0.,1.,1.)),h3(i+vec3(1.,1.,1.)),f.x),f.y),f.z);}
void main(){float r2=dot(vUv,vUv);if(r2>1.)discard;
// o puff é uma ESFERA de verdade: normal e ponto da superfície em coordenadas do MUNDO. Ruído e luz não dependem de como a câmera gira
vec3 rt=vec3(viewMatrix[0][0],viewMatrix[1][0],viewMatrix[2][0]),up=vec3(viewMatrix[0][1],viewMatrix[1][1],viewMatrix[2][1]),fw=vec3(viewMatrix[0][2],viewMatrix[1][2],viewMatrix[2][2]);
vec3 N=normalize(rt*vUv.x+up*vUv.y+fw*sqrt(1.-r2));
vec3 W=vC+N*vSz;
float n=n3(W*.028+vSeed*19.)*.6+n3(W*.07+3.)*.28+n3(W*.17)*.12;
float a=smoothstep(1.,.25,sqrt(r2)+(n-.5)*.62);if(a<.02)discard;
a*=smoothstep(40.,190.,vD);
vec3 Rr=normalize(vC-vCen);float nl=dot(Rr,uSol),day=smoothstep(-.1,.28,nl);
float lam=dot(N,uSol)*.5+.5;
float vol=.6+.4*clamp(.6*lam+.4*(.3+.7*vH),0.,1.)+(n-.5)*.1;
vec3 dayC=mix(vec3(.6,.68,.84),vec3(1.,.99,.96),vol);
vec3 nightC=mix(vec3(.05,.07,.14),vec3(.14,.17,.27),.5*vH+.25*lam);
vec3 c=mix(nightC,dayC,day);
c+=vec3(.9,.4,.14)*exp(-pow(nl*5.,2.))*lam*.5;
gl_FragColor=vec4(c,a*.92);
#include <fog_fragment>
}` });
    const geo = new THREE.PlaneGeometry(2, 2), aS = new THREE.InstancedBufferAttribute(new Float32Array(MAXI * 4), 4);
    geo.setAttribute('aS', aS);
    const im = new THREE.InstancedMesh(geo, mat, MAXI);
    const d = new THREE.Object3D(), up = new THREE.Vector3(0, 1, 0), dir = new THREE.Vector3(), qa = new THREE.Quaternion(), qy = new THREE.Quaternion(), off = new THREE.Vector3();
    const rr = R + AMP + 200; let n = 0;
    for (let c = 0; c < NC && n < MAXI - 24; c++) {
      const u = Math.random() * 2 - 1, a = Math.random() * 6.283, sn = Math.sqrt(1 - u * u);
      dir.set(sn * Math.cos(a), u, sn * Math.sin(a));
      qa.setFromUnitVectors(up, dir); qy.setFromAxisAngle(up, Math.random() * 6.283); qa.multiply(qy); // "chão" da nuvem paralelo à superfície
      const L = 160 + Math.random() * 330, W = L * (.45 + Math.random() * .4), alt = 60 + Math.random() * 90, np = 7 + ((Math.random() * (lite ? 6 : 10)) | 0);
      for (let k = 0; k < np && n < MAXI; k++) {
        const t = Math.random() * 6.283, rad = Math.sqrt(Math.random()), ox = Math.cos(t) * rad, oz = Math.sin(t) * rad;
        const h = Math.max(0, 1 - rad * rad); // aglomerado em domo: centro mais alto, borda baixa e achatada
        off.set(ox * L, h * alt * (.4 + Math.random() * .6), oz * W).applyQuaternion(qa);
        d.position.copy(dir).multiplyScalar(rr).add(off); d.updateMatrix(); im.setMatrixAt(n, d.matrix);
        aS.setXYZW(n, (70 + Math.random() * 90) * (.7 + .5 * h), Math.random(), h, 0); n++;
      }
    }
    im.count = n; im.frustumCulled = false;
    const g = new THREE.Group(); g.add(im); return g;
  }
  function criar(nome, tipo, seed, R, atmoCor) {
    const P = params(nome, tipo, seed), fis = fisica(nome, tipo, R), solU = nome === 'Terra' ? uSol : { value: new THREE.Vector3(0, 1, 0) };
    const col = (v, d) => v instanceof THREE.Color ? v : (v ? C(v[0], v[1], v[2]) : C(d, d, d));
    const mat = new THREE.ShaderMaterial({ vertexShader: VS, fragmentShader: FS, transparent: true, uniforms: {
      uR: { value: R }, uSeed: { value: seed * 1.37 }, uK: { value: P.k }, uCap: { value: P.cap }, uSea: { value: P.sea || .5 },
      uF: { value: P.F || 10 }, uKb: { value: P.kb || 0 }, uVis: { value: 1 }, uT, uAtmI: { value: fis.rho0 > 0 ? (P.atmI || 1) : 0 },
      uA: { value: col(P.A, 0) }, uB: { value: col(P.B, .5) }, uC: { value: col(P.C, .5) }, uAtm: { value: new THREE.Color(atmoCor || 0x4aa8ff) }, uSol: solU, uHaze, uHazeK, uGeo: { value: nome === 'Terra' ? 1 : 0 } } });
    const seg = Cena.coarse ? 72 : 96; // esfera lisa: o contorno do planeta não pode mostrar facetas
    const mesh = new THREE.Mesh(nome === 'Terra' ? geoTerra(R) : new THREE.SphereGeometry(R, seg, Math.round(seg * .67)), mat);
    const cm = new THREE.ShaderMaterial({ vertexShader: VSA, fragmentShader: FSA, transparent: true, side: THREE.BackSide, blending: THREE.AdditiveBlending, depthWrite: false,
      uniforms: { uR: { value: R }, uTop: { value: fis.atmoR }, uCor: { value: new THREE.Color(atmoCor || 0x4aa8ff) }, uSol: solU, uInt: { value: fis.rho0 > 0 ? Math.min(1.4, .6 + fis.rho0 * .5) : 0 }, uVis: { value: 1 } } });
    const casca = new THREE.Mesh(new THREE.SphereGeometry(fis.atmoR * 1.08, Cena.coarse ? 64 : 96, Cena.coarse ? 40 : 64), cm) // 8% maior que o topo visível: o contorno da malha cai onde o brilho já é zero;
    casca.renderOrder = 2; casca.visible = fis.rho0 > 0;
    const nuvens = nome === 'Terra' ? nuvens3D(R, typeof matchMedia !== 'undefined' && matchMedia('(pointer:coarse)').matches) : null;
    return { mesh, casca, fis, nuvens, solU };
  }
  return { uSol, uT, uHaze, uHazeK, params, fisica, criar, alturaTerra };
})();
