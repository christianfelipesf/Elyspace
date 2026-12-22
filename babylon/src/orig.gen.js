// GERADO por ferramentas/extrair.mjs — não editar à mão
export const Utils = (() => {
  function hash(x, z) {
    let n = Math.imul(x, 374761393) + Math.imul(z, 668265263) | 0;
    n = Math.imul(n ^ (n >>> 13), 1274126177);
    return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
  }
  function vn(x, z) {
    const ix = Math.floor(x), iz = Math.floor(z), fx = x - ix, fz = z - iz,
      u = fx * fx * (3 - 2 * fx), v = fz * fz * (3 - 2 * fz);
    const a = hash(ix, iz), b = hash(ix + 1, iz), c = hash(ix, iz + 1), d = hash(ix + 1, iz + 1);
    return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
  }
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const lerp = (a, b, t) => a + (b - a) * t;
  const suave = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
  return { hash, vn, clamp, lerp, suave };
})();
export function criaPlanetas(THREE, Cena, Utils, Relat) {

/* Planetas — superfície procedural em shader (sem textura/sem costura, detalhe cresce ao chegar perto)
   + atmosfera por fresnel + dados físicos (gravidade, densidade do ar). */
const Planetas = (() => {
  const uSol = { value: new THREE.Vector3(0, 1, 0) }, uT = { value: 0 }, uHaze = { value: new THREE.Color(.6, .8, 1) }, uHazeK = { value: 0 };
  // Precisão: longe da origem (Marte fica a ~2e7 u) a posição de MUNDO em float32 tem erro de 1–2 u e o planeta "treme".
  // Tudo é calculado RELATIVO À CÂMERA: uRel (centro do mundo - câmera) vem do JS em double e a projeção usa modelViewMatrix.
  const relCam = (mesh, u) => { const v = new THREE.Vector3(); mesh.onBeforeRender = (r, sc, cam) => { u.value.setFromMatrixPosition(mesh.matrixWorld).sub(v.setFromMatrixPosition(cam.matrixWorld)); }; };
  const VS = 'attribute float aH,aC;attribute vec3 aQ;uniform vec3 uRel;varying vec3 vP,vW,vNm,vQ;varying float vH,vCid;void main(){vP=position;vH=aH;vQ=aQ;vCid=aC;vNm=normal;vW=mat3(modelMatrix)*position+uRel;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}';
  const NZ = `precision highp float;
#define OCT ${Cena.cru ? 4 : Cena.lite ? 5 : 8}
#define CRU ${Cena.cru ? 1 : 0}
#define DETF ${Cena.lite ? '.5' : 'vn(Pr*.85+1.)'}
uniform float uR,uSeed;
float hs(vec3 p){p=fract(p*.3183099+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
float vn(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);
return mix(mix(mix(hs(i),hs(i+vec3(1,0,0)),f.x),mix(hs(i+vec3(0,1,0)),hs(i+vec3(1,1,0)),f.x),f.y),mix(mix(hs(i+vec3(0,0,1)),hs(i+vec3(1,0,1)),f.x),mix(hs(i+vec3(0,1,1)),hs(i+vec3(1,1,1)),f.x),f.y),f.z);}
float fbm(vec3 p,float px){float a=.5,s=0.,f=1.;for(int i=0;i<OCT;i++){float w=clamp(6.2832*uR/(2.2*f)/px*.4-.5,0.,1.);if(w<=0.){s+=a;break;}s+=a*(w*vn(p*f+uSeed)+(1.-w)*.5);f*=2.03;a*=.5;}return s;}`;
  const FS = NZ + `uniform float uK,uCap,uSea,uF,uKb,uVis,uT,uAtmI,uGeo,uCr,uMars;uniform vec3 uA,uB,uC,uAtm,uSol,uHaze;uniform float uHazeK;varying vec3 vP,vW,vNm,vQ;varying float vH,vCid;
float lodW(float tam,float px){return clamp(tam/px*.25-.5,0.,1.);}
// crateras: no máximo uma por célula (centro e raio sorteados, sempre dentro da célula): bacia funda + borda levantada
float crat(vec3 p){vec3 i=floor(p),f=fract(p);if(hs(i+17.)<.4)return 0.;
 vec3 c=vec3(hs(i+3.1),hs(i+7.3),hs(i+11.7))*.36+.32;float d=length(f-c)/(.1+.16*hs(i+23.));
 if(d>1.7)return 0.;return d<1.?(d*d-1.)*.8+.35*exp(-pow((d-1.)*4.,2.)):.35*exp(-pow((d-1.)*4.,2.))*(1.-smoothstep(1.2,1.7,d));}
float hRocha(vec3 N,float px){float h=fbm(N*2.2,px);
 if(uCr>0.){h+=uCr*(crat(N*3.)*.16+crat(N*7.+5.)*.09*lodW(uR/7.,px)+crat(N*19.+9.)*.05*lodW(uR/19.,px)+crat(N*55.+2.)*.03*lodW(uR/55.,px));}
 if(uMars>.5){float cy=1.-abs(2.*vn(N*vec3(2.6,11.,2.6)+4.)-1.);h-=smoothstep(.9,.985,cy)*(1.-smoothstep(.05,.4,abs(N.y)))*.12;} // vales de Marte
 return h;}
void main(){
vec3 N=normalize(vP),V=normalize(-vW),L=normalize(uSol),Nm=N; // vW: posição relativa à câmera
float dist=length(vW),px=max(.03,dist*.0025),ep=max(px/uR,.0003);
vec3 q=N*2.2,Lt=normalize(L-N*dot(L,N)+1e-4),col=vec3(.5);
float lat=abs(N.y),sh=1.,spec=0.,em=0.,h=0.,hL=0.,lights=0.,fres=0.,acende=.5;
if(uK<.5){
 if(uGeo>.5){Nm=normalize(vNm);h=vH;
  vec3 Pw=N*uR;float perto=CRU==1?0.:1.-smoothstep(500.,5000.,dist);
  float dv=CRU==1?vn(Pw*.011)*.85+.075:vn(Pw*.011)*.55+vn(Pw*.043)*.3+vn(Pw*.17)*.15*perto;
  float bw=CRU==1?0.:(vn(Pw*.021)-.5)*.03+(vn(Pw*.09)-.5)*.012*perto; // margem irregular (não segue as arestas da malha)
  float agua=max(max(1.-smoothstep(-.004,.006,h+bw*.4),smoothstep(-.004,.004,vQ.z+bw)),1.-smoothstep(.037,.043,abs(vQ.y)+bw));
  if(agua>.999){ // mar, lagos e rios
   float dep=clamp(-h*1.6,0.,1.),raso=1.-smoothstep(0.,.07,-h);
   col=(h<=0.)?mix(vec3(.1,.52,.62),vec3(.02,.13,.36),dep):vec3(.16,.55,.66);col=mix(col,vec3(.3,.78,.76),raso*.55*step(h,0.));
   spec=1.;fres=pow(1.-max(dot(N,V),0.),5.);
   if(CRU==0){vec3 wv=N*360.+uT*.0003;Nm=normalize(N+.07*(vec3(vn(wv),vn(wv+9.),vn(wv+19.))-.5)*(1.-smoothstep(300.,3000.,dist)));}}
  else{
   float seco=smoothstep(.45,.72,vQ.x),slope=1.-dot(Nm,N);
   vec3 trop=vec3(.12,.4,.14),temp=vec3(.3,.54,.2),tai=vec3(.15,.32,.2),tun=vec3(.5,.5,.4),sav=vec3(.64,.6,.3),des=vec3(.88,.73,.46);
   vec3 verde=mix(trop,temp,smoothstep(.12,.42,lat));verde=mix(verde,tai,smoothstep(.5,.64,lat));verde=mix(verde,tun,smoothstep(.66,.78,lat));
   vec3 arido=mix(des,sav,smoothstep(.32,.52,lat));arido=mix(arido,tun,smoothstep(.6,.74,lat));
   // DETALHE DE PERTO (textura procedural em 3D sobre a posição REAL do relevo, sem esticar nas encostas):
   // grama com manchas e grão, rocha com estratos, fendas, tons ocre e líquen; o relevo fino entra na luz.
   vec3 Pr=vP;float hr=length(vP)-uR,nearF=CRU==1?0.:1.-smoothstep(120.,1500.,dist); // desempenho: sem o detalhe fino de perto
   float g1=vn(Pr*.045+3.),g2=0.,g3=0.;
   if(nearF>0.){g2=vn(Pr*.21+7.);g3=DETF;}
   float fine=mix(.5,g2*.6+g3*.4,nearF);
   col=mix(verde,arido,seco)*(.84+.32*dv);
   col*=mix(1.,.8+.4*g1,.6+.4*nearF); // manchas de pasto claro/escuro
   if(CRU==0)col=mix(col,col*vec3(1.12,1.04,.7),smoothstep(.62,.8,vn(Pr*.012+9.))*.55); // capim seco amarelado
   col*=1.+(fine-.5)*.35*nearF; // grão
   col=mix(vec3(.9,.84,.6),col,smoothstep(.02,.08,h+dv*.02)); // praia
   float rocha=max(smoothstep(.07,.17,slope+dv*.03+(fine-.5)*.06+(g1-.5)*.04),smoothstep(.36,.56,h+(g1-.5)*.08));
   float est=CRU==1?.5:sin(hr*.55+vn(Pr*.02)*5.)*.5+.5; // estratos: camadas que seguem a altura REAL (não as arestas da malha)
   float rid=CRU==1?.6:1.-abs(2.*vn(Pr*.09+5.)-1.); // fendas
   vec3 rc=mix(vec3(.33,.31,.29),vec3(.6,.56,.5),clamp(est*.45+dv*.3+fine*.35-.05,0.,1.));
   if(CRU==0)rc=mix(rc,vec3(.52,.42,.32),smoothstep(.5,.78,vn(Pr*.03+11.))*.55); // veios ocre
   rc*=.86+.2*rid; // blocos de rocha (claro nas cristas, escuro nos sulcos), sem linhas desenhadas
   rc=mix(rc,vec3(.36,.42,.26),smoothstep(.62,.8,g2)*.35*nearF*(1.-smoothstep(.3,.6,h))); // líquen
   col=mix(col,mix(col*.75+vec3(.12,.1,.08),rc,smoothstep(.35,.7,rocha)),smoothstep(0.,.35,rocha)); // borda: cascalho/terra
   float neve=smoothstep(.6,.72,h+dv*.1-slope*.9+(g1-.5)*.06);col=mix(col,vec3(.95,.97,1.)*(.92+.08*fine),neve);
   if(perto>0.){vec3 dp=Pr*.05;float d0=vn(dp);vec3 g=vec3(vn(dp+vec3(.3,0,0)),vn(dp+vec3(0,.3,0)),vn(dp+vec3(0,0,.3)))-d0;g-=N*dot(g,N);
    float kb=(.4+.35*rocha)*(1.-smoothstep(250.,1800.,dist));
    if(nearF>0.){vec3 dq=Pr*.23;float e0=vn(dq);vec3 g2v=vec3(vn(dq+vec3(.25,0,0)),vn(dq+vec3(0,.25,0)),vn(dq+vec3(0,0,.25)))-e0;g2v-=N*dot(g2v,N);g+=g2v*(.25+.55*rocha)*nearF;}
    Nm=normalize(Nm-g*kb);} // relevo fino só bem de perto (de longe parecia papel amassado)
   // cidade: manchas cinza com quarteirões; de longe, um brilho difuso; de perto, ruas e bairros (os prédios são da Paisagem)
   // pxA: tamanho do pixel no chão, esticado quando se olha rasante (as ruas finas viravam listras/moiré)
   float pxA=px/max(abs(dot(normalize(vNm),V)),.06),cm=smoothstep(.05,.5,vCid),w1=1.-smoothstep(.35,1.4,pxA),w2=1.-smoothstep(1.5,5.,pxA);
   vec2 qd=abs(fract(vec2(dot(Pr,vec3(1.,0.,.6)),dot(Pr,vec3(-.6,.2,1.)))*.06)-.5);float rua=smoothstep(.43,.47,max(qd.x,qd.y))*w1;
   col=mix(col,mix(vec3(.5,.49,.5),vec3(.36,.35,.37),dv),cm*.75);col=mix(col,vec3(.22,.22,.24),rua*cm);
   float bai=CRU==1?.35:.2+.35*smoothstep(.3,.8,vn(Pr*.025)); // bairros: manchas largas que não serrilham
   float dots=CRU==1?.45:smoothstep(.5,.8,vn(Pr*.35))*.8*w1+mix(bai,smoothstep(.55,.85,vn(Pr*.08))*.5+bai*.4,w2)*(1.-w1*.5);
   lights=cm*(dots+rua*1.2)*(1.-agua);acende=CRU==1?.5:vn(Pr*.004+3.); // cada bairro acende num momento do crepúsculo
   col=mix(col,vec3(.16,.55,.66),agua);if(agua>.5){spec=agua;fres=pow(1.-max(dot(N,V),0.),5.)*agua;}}
 }else{float m=fbm(N*3.3+7.,px*1.5);h=fbm(q,px);hL=fbm(q+Lt*ep*2.2,px);sh=1.-clamp((hL-h)/ep*uKb*.6,-.5,.5);
  if(h<uSea){col=mix(vec3(.09,.5,.62),vec3(.02,.1,.32),clamp((uSea-h)*6.,0.,1.));spec=1.;}
  else{col=mix(uB,uC,smoothstep(.42,.62,m));col=mix(col,vec3(.4,.38,.36),smoothstep(.66,.8,h));}
 }
 float ice=smoothstep(uCap-.03,uCap+.03,lat+h*.1);col=mix(col,vec3(.93,.96,1.),ice);if(ice>.5){spec=0.;lights=0.;}
}else if(uK<1.5){ // rocha: relevo, manchas de albedo, crateras com sombra e (Marte) vales e calotas
 h=hRocha(N,px);hL=hRocha(normalize(N+Lt*ep),px);sh=1.-clamp((hL-h)/ep*uKb*.6,-.65,.65);
 float m=fbm(N*3.1+11.,px*1.4),c=fbm(N*9.,px);
 col=mix(uA,uB,smoothstep(.3,.74,h+(m-.5)*.5));
 col=mix(col,uC,smoothstep(.58,.7,c)*.55);col*=.84+.32*c;
 if(uCr>0.){float cr=crat(N*3.)+crat(N*7.+5.)*.7;col*=1.+uCr*(clamp(cr,-1.,.4)*.28);} // fundo da cratera escuro, borda clara
 if(uMars>.5){col=mix(col,vec3(.36,.17,.1),smoothstep(.55,.7,m)*.6);col=mix(col,vec3(.95,.72,.5),smoothstep(.62,.8,fbm(N*14.+2.,px))*.25);}
 col=mix(col,vec3(.92,.95,1.),smoothstep(uCap,uCap+.04,lat+(h-.5)*.1));
}else if(uK<2.5){ // gás: faixas com turbulência (domínio deformado), redemoinhos e tempestades
 vec3 wp=vec3(N.x*2.,N.y*7.,N.z*2.);float t=fbm(wp,px),t2=fbm(wp*2.4+vec3(t*3.,0.,t*2.)+uT*.000004,px);
 float la=N.y+(t-.5)*.26+(t2-.5)*.07;
 col=mix(uA,uB,sin(la*uF)*.5+.5);col=mix(col,mix(uA,uB,.65)*1.07,(sin(la*uF*2.7+1.3)*.5+.5)*.3);col*=.9+.2*t2;
 float sp=smoothstep(.22,.05,length(N-normalize(vec3(.8,-.3,.55))));col=mix(col,uC,sp*step(uCap,0.)*.9);
 float ov=smoothstep(.06,.0,length((N-normalize(vec3(-.5,.42,.76)))*vec3(1.,2.4,1.)));col=mix(col,uB*1.15,ov*.6*step(10.,uF)); // oval branco
}else{
 float c=1.-abs(2.*fbm(N*4.,px)-1.);float line=smoothstep(.9,.985,c);
 col=mix(uA*(.5+c*.4),vec3(1.,.45,.08),line);em=line;
}
float nl=dot(Nm,L),dif=clamp((nl+.08)/1.08,0.,1.);dif=mix(dif,smoothstep(0.,1.,dif),.35)*sh; // luz suave (sem faixas)
float rim=pow(1.-max(dot(N,V),0.),3.)*smoothstep(.04*uR,.4*uR,dist); // brilho da borda: só visto de longe (rente ao chão lavava o terreno de azul)
float night=1.-smoothstep(-.12,.2,dot(N,L)); // 0 dia .. 1 noite (pela posição no globo: a encosta na sombra não vira "noite azul")
vec3 c=col*(dif*1.12+.035)+col*(vec3(.045,.055,.09)+uAtm*.2*uAtmI)*night+uAtm*rim*(dif+night*.35)*uAtmI*.7;
c=mix(c,(uAtm*.55+vec3(.25,.3,.35))*(dif*.9+.05),fres*.55); // reflexo do céu na água
c+=spec*(pow(max(dot(reflect(-L,Nm),V),0.),60.)*.9+pow(max(dot(reflect(-L,Nm),V),0.),8.)*.08)*dif;c+=em*vec3(1.,.4,.1)*1.3;
float lim=-.1+acende*.26;c+=lights*(1.-smoothstep(lim-.05,lim+.02,nl))*vec3(1.,.78,.4)*1.5;
float ter=exp(-pow((dot(N,L)-.03)/.075,2.))*uAtmI;c+=vec3(.5,.16,.05)*ter*(.25+.75*min(dot(col,vec3(.4)),1.))*.55; // linha do crepúsculo: faixa avermelhada fina nos mundos com ar
float hz=clamp(1.-exp(-dist*uHazeK),0.,1.);hz=max(hz,pow(1.-max(dot(N,V),0.),4.)*clamp(uHazeK*16000.,0.,1.)*.85); // névoa do ar; rente ao horizonte o chão se dissolve na bruma
c=mix(c,uHaze,hz);
gl_FragColor=vec4(c,uVis);}`;
  // Atmosfera: o brilho depende da distância entre o raio visual e o centro do planeta (b): máximo rente ao horizonte do planeta
  // e zero no topo da atmosfera. Assim a borda externa nunca aparece, por menos faces que a casca tenha (sem contorno poligonal).
  // Dentro da atmosfera (olhando para fora) vale o brilho de horizonte de antes.
  const VSA = 'uniform vec3 uRel;varying vec3 vW,vC;void main(){vW=mat3(modelMatrix)*position+uRel;vC=uRel;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}'; // relativo à câmera (câmera = origem)
  const FSA = `precision highp float;uniform vec3 uCor,uSol;uniform float uInt,uVis,uR,uTop;varying vec3 vW,vC;
void main(){vec3 V=normalize(-vW),d=-V,oc=-vC;
float tca=-dot(oc,d),b=tca>0.?length(oc+d*tca):length(oc);
vec3 N=normalize(d*max(tca,0.)-vC);
if(tca>0.&&b>=uTop)discard;
float t=clamp((b-uR)/(uTop-uR),0.,1.);
float k=max(b-uR,0.)/(uTop-uR),fF=.4*pow(1.-t,1.6)+.7*exp(-k/.1),fD=pow(1.-abs(dot(normalize(vW-vC),V)),2.4);
float tC=clamp((length(oc)-uR)/(uTop-uR),0.,1.),wd=mix(.05*uR,.3*length(oc),smoothstep(.02,.15,tC)); // subindo: o brilho de 'céu' some e a transição no horizonte se alarga (sem barra reta)
float f=mix(fD*(1.-smoothstep(.04,.3,tC)),fF,smoothstep(-wd,wd,tca));
float nl=dot(N,normalize(uSol)),l=clamp(nl*1.2+.45,0.,1.),tw=exp(-pow(nl*3.5,2.));
float a=f*uInt*(.3+.7*l+.35*tw);vec3 c=mix(uCor*(.45+.75*l),vec3(1.,.5,.2),tw*.45);c=mix(c,vec3(1.,.96,.88),exp(-k/.04)*.35*l); // halo largo + linha luminosa rente ao horizonte, mais branca no lado do sol
gl_FragColor=vec4(c,a*uVis);}`;

  const C = (r, g, b) => new THREE.Color(r, g, b);
  // k: 0 oceano · 1 rocha · 2 gás/gelo · 3 lava
  const NOMEADOS = {
    Terra: { k: 0, A: [0, 0, 0], B: [.2, .5, .17], C: [.72, .62, .38], sea: .5, cap: .84, kb: .035, atmI: 1 },
    Lua: { k: 1, A: [.36, .36, .38], B: [.74, .74, .76], C: [.25, .25, .28], cap: 9, kb: .09, cr: 1 },
    'Mercúrio': { k: 1, A: [.32, .3, .29], B: [.62, .58, .55], C: [.2, .19, .19], cap: 9, kb: .09, cr: 1 },
    'Vênus': { k: 2, A: [.8, .62, .32], B: [.95, .85, .58], C: [0, 0, 0], cap: 9, F: 6, atmI: 1 },
    Marte: { k: 1, A: [.48, .2, .09], B: [.84, .47, .26], C: [.3, .13, .07], cap: .88, kb: .08, atmI: .5, cr: .45, mars: 1 },
    'Júpiter': { k: 2, A: [.55, .38, .25], B: [.92, .8, .62], C: [.75, .3, .15], cap: -1, F: 20, atmI: .6 },
    Saturno: { k: 2, A: [.78, .66, .46], B: [.96, .89, .7], C: [0, 0, 0], cap: 9, F: 13, atmI: .6 },
    Urano: { k: 2, A: [.5, .78, .84], B: [.72, .92, .94], C: [0, 0, 0], cap: 9, F: 5, atmI: 1 },
    Netuno: { k: 2, A: [.12, .26, .72], B: [.3, .5, .96], C: [0, 0, 0], cap: 9, F: 9, atmI: 1 },
    // planetas-anões: rocha/gelo sem atmosfera (Plutão tem só uma névoa fina)
    Ceres: { k: 1, A: [.26, .26, .27], B: [.5, .49, .48], C: [.85, .86, .88], cap: 9, kb: .08, cr: .9 },
    'Plutão': { k: 1, A: [.45, .3, .2], B: [.86, .78, .66], C: [.96, .93, .88], cap: 9, kb: .06, atmI: .4, cr: .35 },
    'Éris': { k: 1, A: [.7, .7, .74], B: [.92, .92, .95], C: [.82, .83, .88], cap: 9, kb: .05, cr: .3 },
  };
  function params(nome, tipo, seed) {
    if (NOMEADOS[nome]) return NOMEADOS[nome];
    const r = i => Utils.hash(Math.floor(seed * 13) + i, 91), hc = (h, s, l) => new THREE.Color().setHSL(h, s, l);
    const a = hc(r(1), .4, .3), b = hc(r(1) + .06, .5, .6), c = hc(r(2), .4, .4);
    const o = { oceano: { k: 0, B: hc(.3 + r(3) * .2, .5, .35), C: hc(.1 + r(4) * .1, .4, .5), sea: .45 + r(5) * .15, cap: .8, kb: .035, atmI: 1 },
      deserto: { k: 1, A: a, B: b, C: c, cap: 9, kb: .07, atmI: .4, cr: .5 }, gelo: { k: 2, A: a, B: b, C: c, cap: 9, F: 6 + r(6) * 8, atmI: 1 },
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
  const AMP = 150, MAR = .5;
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
  let _hh = 0, _hv = 0, _hu = 0, _hr = 1, _hl = -1, _hc = 0; // altura(u), sinal/forma, umidade, campo do rio, campo do lago, cidade
  // Todos os campos são CONTÍNUOS (sem saltos de valor): a placa de vídeo interpola entre vértices, e um salto (rio "liga"
  // de repente na borda da montanha) virava linhas retas e quadrados de água. O rio só some subindo o valor aos poucos.
  function campo(nx, ny, nz) {
    const h = bruto(nx, ny, nz), v = (h - MAR) / .3;
    const rio = Math.abs(vn3(nx * 4 + 40, ny * 4 + 7, nz * 4 + 1) - .5), l0 = vn3(nx * 5 + 20, ny * 5 + 3, nz * 5 + 9) - .74;
    _hu = vn3(nx * 3 + 1, ny * 3 + 8, nz * 3 + 4);
    _hr = rio + sst(.4, .6, v) * .6; // na montanha o rio se afasta do limiar devagar (sem degrau)
    _hl = l0 - .35 * sst(.3, .45, v);
    _hc = 0;
    if (v <= 0) { _hh = 0; _hv = Math.max(-1, (h - MAR) * 2.5); return; }
    const vv = Math.min(1, v);
    const r = vn3(nx * 7 + 11, ny * 7 + 5, nz * 7 + 2), ridge = 1 - Math.pow(Math.abs(2 * r - 1), 1.6); // crista arredondada (a malha não vira pirâmide)
    const r2 = vn3(nx * 15 + 2, ny * 15 + 9, nz * 15 + 6), ridge2 = 1 - Math.pow(Math.abs(2 * r2 - 1), 1.4);
    const mont = ridge * ridge * (.78 + .22 * ridge2 * ridge2) * sst(.2, .6, vv);  // cordilheiras: cristas largas com picos e vales secundários
    let k = Math.min(1, Math.pow(vv, 1.5) * .5 + mont * .7);
    if (v < .6) k *= 1 - (1 - sst(.02, .2, rio)) * .55 * (1 - sst(.4, .6, v)); // rio: vale estreito
    if (v < .45) { const t = Math.min(1, Math.max(0, -l0 / .1)); k *= 1 - (1 - sst(.35, .45, v)) * (1 - t); } // lago: bacia plana
    _hh = k * AMP; _hv = Math.max(.02, k);
    // cidades: manchas em terra baixa, longe do gelo, do deserto fundo, dos lagos e da beira dos rios
    const cz = vn3(nx * 9 + 3, ny * 9 + 3, nz * 9 + 3) * .7 + vn3(nx * 23 + 7, ny * 23 + 1, nz * 23 + 5) * .3;
    _hc = sst(.6, .74, cz) * sst(.02, .06, k) * (1 - sst(.18, .32, k)) * (1 - sst(.68, .8, Math.abs(ny))) * (1 - sst(.62, .8, _hu) * .8)
      * sst(-.05, -.15, _hl) * sst(.03, .07, _hr);
  }
  const alturaTerra = (nx, ny, nz) => { campo(nx, ny, nz); return _hh; };
  // Malha da Terra: esfera indexada com normais SUAVES (relevo liso, sem facetas), mais fina no PC que no celular.
  // A altura de cada vértice fica guardada numa grade: a colisão usa exatamente a superfície desenhada (alturaMalha).
  const GW = (typeof Cena !== 'undefined' && Cena.lite) ? 360 : 560, GH = GW / 2;
  let grade = null, Rg = 1;
  function geoTerra(R) {
    const g = new THREE.SphereGeometry(R, GW, GH);
    const P = g.attributes.position, n = P.count, aH = new Float32Array(n), aQ = new Float32Array(n * 3), aC = new Float32Array(n);
    grade = new Float32Array(n); Rg = R;
    for (let i = 0; i < n; i++) {
      const l = Math.hypot(P.getX(i), P.getY(i), P.getZ(i)), x = P.getX(i) / l, y = P.getY(i) / l, z = P.getZ(i) / l;
      campo(x, y, z); const r = R + _hh; grade[i] = _hh;
      aH[i] = _hv; aQ[i * 3] = _hu; aQ[i * 3 + 1] = _hr; aQ[i * 3 + 2] = _hl; aC[i] = _hc;
      P.setXYZ(i, x * r, y * r, z * r);
    }
    g.setAttribute('aH', new THREE.BufferAttribute(aH, 1)); g.setAttribute('aQ', new THREE.BufferAttribute(aQ, 3)); g.setAttribute('aC', new THREE.BufferAttribute(aC, 1));
    g.computeVertexNormals();
    // costura e polos: vértices repetidos na mesma posição recebem a mesma normal (sem linha visível)
    const N = g.attributes.normal, mapa = new Map();
    for (let i = 0; i < n; i++) { const k = Math.round(P.getX(i) * 10) + ',' + Math.round(P.getY(i) * 10) + ',' + Math.round(P.getZ(i) * 10); const v = mapa.get(k); if (v) v.push(i); else mapa.set(k, [i]); }
    for (const l of mapa.values()) { if (l.length < 2) continue; let x = 0, y = 0, z = 0; for (const i of l) { x += N.getX(i); y += N.getY(i); z += N.getZ(i); } const m = Math.hypot(x, y, z) || 1; for (const i of l) N.setXYZ(i, x / m, y / m, z / m); }
    return g;
  }
  // altura da superfície DESENHADA na direção (nx,ny,nz) (unitária): interpolação na grade da malha
  function alturaMalha(nx, ny, nz) {
    if (!grade) return alturaTerra(nx, ny, nz);
    let u = Math.atan2(nz, -nx) / 6.283185307179586; if (u < 0) u += 1;
    const v = Math.acos(Math.max(-1, Math.min(1, ny))) / Math.PI;
    const fx = u * GW, fy = v * GH, ix = Math.min(GW - 1, fx | 0), iy = Math.min(GH - 1, fy | 0), tx = fx - ix, ty = fy - iy, W1 = GW + 1;
    const a = grade[iy * W1 + ix], b = grade[iy * W1 + ix + 1], c = grade[(iy + 1) * W1 + ix], d = grade[(iy + 1) * W1 + ix + 1];
    // mesma divisão em triângulos da SphereGeometry: diagonal de a (ix,iy) a d (ix+1,iy+1)
    return tx >= ty ? a + (b - a) * tx + (d - b) * ty : a + (c - a) * ty + (d - c) * tx;
  }
  function campoTerra(nx, ny, nz) { campo(nx, ny, nz); return { h: _hh, v: _hv, u: _hu, rio: _hr, lago: _hl, cid: _hc }; }
  // Nuvens volumétricas: cada nuvem é um aglomerado de "puffs" (esferas macias desenhadas como billboards).
  // O shader reconstrói a normal de uma esfera em cada puff e ilumina pelo Sol real: topo claro, base azulada,
  // crepúsculo alaranjado e noite escura. Puffs somem suavemente perto da câmera (dá para atravessar a nuvem).
  function nuvens3D(R, lite) {
    const MAXI = Cena.cru ? 380 : lite ? 950 : 3200, NC = Cena.cru ? 30 : lite ? 64 : 170; // celular: menos puffs (cada um é transparente e sobrepõe muito)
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
      fragmentShader: `precision highp float;
#define NUV3 ${lite ? '.06' : 'n3(W*.17)*.12'}
uniform vec3 uSol;varying vec2 vUv;varying vec3 vC,vCen;varying float vSeed,vH,vD,vSz;
#include <fog_pars_fragment>
float h3(vec3 p){p=fract(p*.3183099+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
float n3(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);
return mix(mix(mix(h3(i),h3(i+vec3(1.,0.,0.)),f.x),mix(h3(i+vec3(0.,1.,0.)),h3(i+vec3(1.,1.,0.)),f.x),f.y),mix(mix(h3(i+vec3(0.,0.,1.)),h3(i+vec3(1.,0.,1.)),f.x),mix(h3(i+vec3(0.,1.,1.)),h3(i+vec3(1.,1.,1.)),f.x),f.y),f.z);}
void main(){float r2=dot(vUv,vUv);if(r2>1.)discard;
// o puff é uma ESFERA de verdade: normal e ponto da superfície em coordenadas do MUNDO. Ruído e luz não dependem de como a câmera gira
vec3 rt=vec3(viewMatrix[0][0],viewMatrix[1][0],viewMatrix[2][0]),up=vec3(viewMatrix[0][1],viewMatrix[1][1],viewMatrix[2][1]),fw=vec3(viewMatrix[0][2],viewMatrix[1][2],viewMatrix[2][2]);
vec3 N=normalize(rt*vUv.x+up*vUv.y+fw*sqrt(1.-r2));
vec3 W=vC+N*vSz;
float n=n3(W*.028+vSeed*19.)*.6+n3(W*.07+3.)*.28+NUV3;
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
    const mat = Relat.shader(new THREE.ShaderMaterial({ vertexShader: VS, fragmentShader: FS, transparent: true, uniforms: {
      uR: { value: R }, uSeed: { value: seed * 1.37 }, uK: { value: P.k }, uCap: { value: P.cap }, uSea: { value: P.sea || .5 },
      uF: { value: P.F || 10 }, uKb: { value: P.kb || 0 }, uVis: { value: 1 }, uT, uAtmI: { value: fis.rho0 > 0 ? (P.atmI || 1) : 0 },
      uA: { value: col(P.A, 0) }, uB: { value: col(P.B, .5) }, uC: { value: col(P.C, .5) }, uAtm: { value: new THREE.Color(atmoCor || 0x4aa8ff) }, uSol: solU, uHaze, uHazeK, uGeo: { value: nome === 'Terra' ? 1 : 0 }, uCr: { value: P.cr || (tipo === 'lua' ? .8 : 0) }, uMars: { value: P.mars || 0 }, uRel: { value: new THREE.Vector3() } } }), nome);
    const seg = Cena.lite ? 72 : 96; // esfera lisa: o contorno do planeta não pode mostrar facetas
    const mesh = new THREE.Mesh(nome === 'Terra' ? geoTerra(R) : new THREE.SphereGeometry(R, seg, Math.round(seg * .67)), mat);
    const cm = Relat.shader(new THREE.ShaderMaterial({ vertexShader: VSA, fragmentShader: FSA, transparent: true, side: THREE.BackSide, blending: THREE.AdditiveBlending, depthWrite: false,
      uniforms: { uR: { value: R }, uTop: { value: fis.atmoR }, uCor: { value: new THREE.Color(atmoCor || 0x4aa8ff) }, uSol: solU, uInt: { value: fis.rho0 > 0 ? Math.min(1.4, .6 + fis.rho0 * .5) : 0 }, uVis: { value: 1 }, uRel: { value: new THREE.Vector3() } } }), nome + ' atm');
    const casca = new THREE.Mesh(new THREE.SphereGeometry(fis.atmoR * 1.08, Cena.lite ? 64 : 96, Cena.lite ? 40 : 64), cm) // 8% maior que o topo visível: o contorno da malha cai onde o brilho já é zero;
    casca.renderOrder = 2; casca.visible = fis.rho0 > 0;
    relCam(mesh, mat.uniforms.uRel); relCam(casca, cm.uniforms.uRel);
    const nuvens = nome === 'Terra' ? nuvens3D(R, Cena.lite) : null;
    return { mesh, casca, fis, nuvens, solU };
  }
  return { relCam, uSol, uT, uHaze, uHazeK, params, fisica, criar, alturaTerra, alturaMalha, campoTerra, AMP };
})();

return Planetas;
}
export function criaPaisagem(THREE, Cena, Utils, Planetas) {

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
  const RAIO = lite ? 950 : U ? 2300 : 1500, CEL = lite ? 44 : 34, MAXI = lite ? 1400 : U ? 8000 : 3800, MAXR = lite ? 260 : U ? 1500 : 700, MAXB = lite ? 500 : U ? 3200 : 1500;
  const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);

  // geometria low-poly com "parte" por vértice (0 tronco, 1 copa) — tudo numa malha só por tipo
  function junta(partes) {
    const pos = [], nor = [], pt = [];
    for (const [geo, k] of partes) {
      const g = geo.index ? geo.toNonIndexed() : geo; g.computeVertexNormals();
      pos.push(...g.attributes.position.array); nor.push(...g.attributes.normal.array);
      for (let i = 0; i < g.attributes.position.count; i++) pt.push(k);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
    g.setAttribute('aParte', new THREE.Float32BufferAttribute(pt, 1));
    return g;
  }
  const tronco = (r, h) => { const g = new THREE.CylinderGeometry(r * .7, r, h, 5); g.translate(0, h / 2, 0); return g; };
  const cone = (r, h, y) => { const g = new THREE.ConeGeometry(r, h, 7); g.translate(0, y + h / 2, 0); return g; };
  const bola = (r, y, sx = 1, sy = 1) => { const g = new THREE.IcosahedronGeometry(r, 0); g.scale(sx, sy, sx); g.translate(0, y, 0); return g; };
  const gPinho = junta([[tronco(.35, 3), 0], [cone(2.6, 5.5, 2), 1], [cone(2, 4.5, 5), 1], [cone(1.3, 3.6, 8), 1]]);
  const gCopa = junta([[tronco(.45, 4.2), 0], [bola(3.1, 6.2, 1, .85), 1], [bola(2, 7.8, 1, .8), 1]]);
  const gPedra = (() => { const g = new THREE.DodecahedronGeometry(1.6, 0); const p = g.attributes.position;
    for (let i = 0; i < p.count; i++) p.setXYZ(i, p.getX(i) * (1 + .25 * Math.sin(i * 1.7)), p.getY(i) * .62, p.getZ(i) * (1 + .2 * Math.cos(i * 2.3)));
    g.translate(0, .45, 0); return junta([[g, 1]]); })();
  // prédio: caixa unitária com a base no chão (enterrada um pouco para não flutuar em terreno inclinado)
  const gPredio = (() => { const g = new THREE.BoxGeometry(1, 1, 1); g.translate(0, .5, 0); return junta([[g, 1]]); })();

  // Luz igual à do chão (Planetas): difusa suave pelo Sol real, ambiente azulado do céu à noite, mesma bruma e o mesmo
  // "sumir na bruma rente ao horizonte". A normal da árvore é puxada para o "para cima" do chão: a copa acende junto com o terreno.
  const LUZ = `vec3 L=normalize(uSol),up=normalize(vW-uCen),V=normalize(cameraPosition-vW);
float nlc=dot(up,L),dia=smoothstep(-.12,.2,nlc),night=1.-dia;
vec3 Nl=normalize(N*.55+up*.75);float nl=dot(Nl,L),dif=clamp((nl+.08)/1.08,0.,1.);dif=mix(dif,smoothstep(0.,1.,dif),.35)*smoothstep(-.15,.1,nlc);
vec3 c=col*(dif*1.12+.035)+col*vec3(.1,.19,.29)*night;`;
  const BRUMA = `float dist=length(cameraPosition-vW),hz=clamp(1.-exp(-dist*uHazeK),0.,1.);
hz=max(hz,pow(1.-max(dot(up,V),0.),4.)*clamp(uHazeK*16000.,0.,1.)*.85);c=mix(c,uHaze,hz);`;
  const uni = () => ({ uSol: Planetas.uSol, uHaze: Planetas.uHaze, uHazeK: Planetas.uHazeK, uCen: { value: V() } });
  const VS = `attribute float aParte;attribute vec3 aCor;varying vec3 vN,vW,vC,vL,vNo;varying float vP,vS;
void main(){vec4 w=modelMatrix*instanceMatrix*vec4(position,1.);vW=w.xyz;vN=normalize(mat3(modelMatrix*instanceMatrix)*normal);vC=aCor;vP=aParte;
vL=position*vec3(length(instanceMatrix[0].xyz),length(instanceMatrix[1].xyz),length(instanceMatrix[2].xyz));vNo=normal;vS=fract(instanceMatrix[3].x*.137+instanceMatrix[3].z*.071);
gl_Position=projectionMatrix*viewMatrix*w;}`;
  const mat = new THREE.ShaderMaterial({ uniforms: Object.assign(uni(), { uTr: { value: new THREE.Color(.24, .17, .11) } }), vertexShader: VS,
    fragmentShader: `precision highp float;uniform vec3 uSol,uHaze,uCen,uTr;uniform float uHazeK;varying vec3 vN,vW,vC,vL,vNo;varying float vP,vS;
void main(){vec3 N=normalize(vN),col=mix(uTr,vC,step(.5,vP));
${LUZ}
c+=col*.1*dia*max(dot(N,up),0.); // céu iluminando o topo da copa
${BRUMA}gl_FragColor=vec4(c,1.);}` });
  // Prédios: fachada com andares e janelas (coordenadas locais em u). De dia, vidro escuro que reflete o céu;
  // à noite, cerca de metade das janelas acende (amarelo quente / branco frio), sorteadas por janela e por prédio.
  const matP = new THREE.ShaderMaterial({ uniforms: uni(), vertexShader: VS,
    fragmentShader: `precision highp float;uniform vec3 uSol,uHaze,uCen;uniform float uHazeK;varying vec3 vN,vW,vC,vL,vNo;varying float vP,vS;
float hs(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);} // hash estável (o de seno chuviscava nas janelas)
void main(){vec3 N=normalize(vN),col=vC;vec3 nF=floor(vNo+.5);float sd=fract(vS*.6180339)*97.;
vec2 f=abs(vNo.x)>.5?vL.zy:vL.xy;float lado=1.-step(.5,abs(vNo.y));
vec2 cel=vec2(f.x/2.4,(f.y-1.2)/3.),id=floor(cel),fr=fract(cel);
float jan=lado*step(.18,fr.x)*step(fr.x,.82)*step(.25,fr.y)*step(fr.y,.8)*step(0.,cel.y);
${LUZ}
c=mix(c,mix(vec3(.12,.16,.22),vec3(.35,.45,.55)*(dif+.15),.5*dia),jan*.85); // vidro
float aceso=step(.5,hs(id+vec2(sd,abs(nF.z)*7.+nF.x*3.+sd*.37)))*jan;
c+=aceso*mix(vec3(1.,.78,.42),vec3(.8,.9,1.),step(.75,hs(id.yx+sd*1.3+5.)))*1.25*smoothstep(.15,.85,night);
${BRUMA}gl_FragColor=vec4(c,1.);}` });
  function malha(geo, n, m0) {
    const m = new THREE.InstancedMesh(geo, m0 || mat, n);
    m.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    const cor = new THREE.InstancedBufferAttribute(new Float32Array(n * 3), 3); cor.setUsage(THREE.DynamicDrawUsage);
    geo.setAttribute('aCor', cor); m.count = 0; m.frustumCulled = false; scene.add(m); return { m, cor, n, k: 0, sm: new Float32Array(n * 16), sc: new Float32Array(n * 3) };
  }
  const pinhos = malha(gPinho, MAXI), copas = malha(gCopa, MAXI), pedras = malha(gPedra, MAXR), predios = malha(gPredio, MAXB, matP);
  const todas = [pinhos, copas, pedras, predios];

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
    let verde = mixC(TROP, TEMP, sst(.12, .42, lat)); verde = mixC(verde, TAI, sst(.5, .64, lat)); verde = mixC(verde, TUN, sst(.66, .78, lat));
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
    up.set(x, y, z); qa.setFromUnitVectors(Y, up); qy.setFromAxisAngle(Y, yaw); qa.multiply(qy);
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
  function* gerar(cx, cy, cz) { // (cx,cy,cz): ponto da superfície (relativo ao centro da Terra) sob a câmera
    for (const g of todas) g.k = 0;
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
        const dx = p[0] - cx, dy = p[1] - cy, dz = p[2] - cz; if (dx * dx + dy * dy + dz * dz > RAIO * RAIO) continue;
        const nx = p[0] / R, ny = p[1] / R, nz = p[2] / R, cp = Planetas.campoTerra(nx, ny, nz);
        if (cp.v <= .09 || cp.lago > -.03 || cp.rio < .07) continue; // mar, praia, lago, rio (com margem)
        if (cp.cid > .3) { cidade(i, j, s0, nx, ny, nz, cp.cid); continue; } // cidade: prédios, nada de floresta
        const hN = cp.v, lat = Math.abs(ny), seco = cp.u, sorte = hsh(i, j, s0, 3), yaw = hsh(i, j, s0, 4) * 6.283;
        const incl = inclinacao(nx, ny, nz);
        const rocha = Math.max(sst(.07, .17, incl), sst(.36, .56, hN)), neve = sst(.6, .72, hN - incl * .9);
        if (neve > .3) continue;
        if (sorte < rocha * .3 + sst(.55, .8, seco) * .05) { const v = .38 + hsh(i, j, s0, 5) * .2, e = .8 + hsh(i, j, s0, 6) * 2.6; poe(pedras, nx, ny, nz, e, e, e, yaw, v * 1.02, v, v * .95, .6 * e); continue; }
        if (rocha > .35 || cp.cid > .08) continue; // encosta de pedra e subúrbio: sem árvore
        // densidade da floresta: manchas grandes + clareiras; menos no seco, nada no gelo e no alto da montanha
        const mancha = Utils.vn(nx * 61 + ny * 17 + 40, nz * 61 - ny * 23 + 9);
        const dens = (.25 + .85 * mancha) * (1 - sst(.45, .72, seco) * .9) * (1 - sst(.3, .42, hN)) * (1 - sst(.68, .78, lat));
        if (sorte > dens) continue;
        const e = .9 + hsh(i, j, s0, 7) * 1.3, var1 = hsh(i, j, s0, 8), alt = e * (.85 + .3 * hsh(i, j, s0, 9)), ch = corChao(lat, seco);
        if (lat > .5 || hN > .26 || (lat > .35 && var1 < .5)) { // conífera: verde-escuro azulado do mesmo bioma
          const k = .5 + var1 * .18; poe(pinhos, nx, ny, nz, e, alt, e, yaw, ch[0] * k * .8, ch[1] * k, ch[2] * k * 1.05, .6 * e);
        } else { // folhosa: o verde do chão, mais escuro e saturado (na savana, árvore baixa e esparsa)
          const k = .62 + var1 * .22, sv = seco > .55 ? .6 : 1; poe(copas, nx, ny, nz, e * sv, alt * sv, e * sv, yaw, ch[0] * k * .85, ch[1] * k, ch[2] * k * .8, .6 * e);
        }
      }
    }
    for (const g of todas) { g.m.instanceMatrix.array.set(g.sm.subarray(0, g.k * 16)); g.cor.array.set(g.sc.subarray(0, g.k * 3)); g.m.count = g.k; g.m.instanceMatrix.needsUpdate = true; g.cor.needsUpdate = true; }
  }
  const BUD = 1.5; let prazo = 0, tarefa = null;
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
  return { atualizar, info: () => todas.map(g => g.k) };
})();

return Paisagem;
}
export const FS_DOMO = "precision highp float;uniform vec3 uUp,uSun,uTop,uHor;uniform float uA,uDay,uDip;varying vec3 vD;\nvoid main(){vec3 d=normalize(vD);float h=dot(d,uUp),s=max(dot(d,uSun),0.);\nfloat x=asin(clamp(h,-1.,1.))+uDip; // altura angular acima do horizonte REAL: o planeta é curvo, então o horizonte fica abaixo de h=0\nvec3 c=mix(uHor,uTop,pow(clamp(h,0.,1.),.55));c=mix(c,uHor*.6,smoothstep(0.,-.35,h));\nfloat band=exp(-max(x,0.)/.1)*smoothstep(-.02,0.,x);\nc=mix(c,mix(uHor,vec3(1.,.96,.88),.4)*(1.+.35*uDay),band*.7); // bruma luminosa rente ao horizonte\nc+=vec3(1.,.5,.25)*band*pow(s,2.)*.5*uDay; // espalhamento: mais quente do lado do sol\nc+=vec3(1.,.97,.9)*exp(-pow(x/.012,2.))*.22*uDay; // fio de luz no limite do planeta\nfloat tw=(1.-smoothstep(0.,.4,abs(dot(uUp,uSun))))*uA;\nc+=vec3(1.,.5,.2)*tw*pow(s,3.)*.8*pow(1.-abs(h),2.);c+=vec3(1.,.85,.6)*pow(s,24.)*.6*uDay;\ngl_FragColor=vec4(c,uA*(1.-smoothstep(-.03,-.3,x)));}";
export const FS_SOL = "precision highp float;uniform float uT;varying vec3 vP,vW;\nfloat hs(vec3 p){p=fract(p*.3183099+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}\nfloat vn(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);return mix(mix(mix(hs(i),hs(i+vec3(1,0,0)),f.x),mix(hs(i+vec3(0,1,0)),hs(i+vec3(1,1,0)),f.x),f.y),mix(mix(hs(i+vec3(0,0,1)),hs(i+vec3(1,0,1)),f.x),mix(hs(i+vec3(0,1,1)),hs(i+vec3(1,1,1)),f.x),f.y),f.z);}\nvoid main(){vec3 N=normalize(vP),V=normalize(-vW);float t=uT*.00003;\nfloat n=vn(N*5.+t)*.5+vn(N*14.-t*1.3)*.3+vn(N*45.+t*2.)*.2+vn(N*220.+t*3.)*.15;float mu=max(dot(N,V),0.);\nvec3 c=mix(vec3(1.,.28,.02),vec3(1.,.82,.3),smoothstep(.25,.85,n));c=mix(c,vec3(1.,.97,.8),smoothstep(.85,1.1,n)*.7);\nc=mix(c,vec3(.45,.1,0.),(1.-smoothstep(.2,.34,vn(N*7.+3.+t*.4)))*.55);c*=.6+.55*pow(mu,.45);gl_FragColor=vec4(c,1.);}";
export function partida(V, Espaco, CE, Planetas, Config) {
const spawnDir = V(1, 0, 0), spawnRumo = V(0, 0, -1);
  function escolherSpawn() {
    const sol = V().copy(Espaco.solPos).sub(CE).normalize(), d = V(), t1 = V(), t2 = V(), h = V(), pnt = V();
    const ok = c => c.v > .07 && c.v < .24 && c.u < .45 && c.cid < .05 && c.lago < -.06 && c.rio > .08;
    let melhor = -1e9; const N = 2600;
    for (let i = 0; i < N; i++) { // pontos espalhados por igual (espiral de Fibonacci)
      const y = 1 - 2 * (i + .5) / N, r = Math.sqrt(1 - y * y), a = i * 2.399963;
      d.set(r * Math.cos(a), y, r * Math.sin(a));
      const sd = d.dot(sol); if (sd < .5 || sd > .88 || Math.abs(y) > .55) continue; // dia claro (Sol de lado, sem crepúsculo), fora dos polos
      const c = Planetas.campoTerra(d.x, d.y, d.z); if (!ok(c)) continue;
      t1.set(d.y, -d.x, 0); if (t1.lengthSq() < 1e-6) t1.set(0, d.z, -d.y); t1.normalize(); t2.crossVectors(d, t1);
      for (let k = 0; k < 8; k++) { // rumos possíveis
        const ang = k * Math.PI / 4; h.copy(t1).multiplyScalar(Math.cos(ang)).addScaledVector(t2, Math.sin(ang));
        let mar = 0, mont = 0, verde = 0, cid = 0;
        for (let j = 1; j <= 5; j++) {
          const dist = j * 170 / Config.terraR;
          for (const lado of [-.5, 0, .5]) {
            pnt.copy(d).addScaledVector(h, dist).addScaledVector(t1.clone().cross(h).normalize(), lado * dist).normalize();
            const cc = Planetas.campoTerra(pnt.x, pnt.y, pnt.z);
            if (cc.v <= 0) mar++; else if (cc.v > .42) mont++; else if (cc.u < .45) verde++;
            if (cc.cid > .4) cid++;
          }
        }
        const solFrente = h.dot(sol); // de frente para o Sol ofusca; de lado fica bonito
        const sc = Math.min(mar, 5) * 1.2 + Math.min(mont, 4) * 1.5 + verde * .5 + Math.min(cid, 2) * .8 - Math.max(0, solFrente - .2) * 6 - (mar > 11 ? 6 : 0);
        if (sc > melhor) { melhor = sc; spawnDir.copy(d); spawnRumo.copy(h); }
      }
    }
  }
escolherSpawn(); return { dir: spawnDir, rumo: spawnRumo };
}

/* ============================================================
   MÓDULO: Config — todos os ajustes do jogo num só lugar
   ============================================================ */
export const Config = {
  bloco: 2, chunk: 16, raio: 8, mar: 16, anelRaio: 30,
  velBase: 30, velMin: 9, velMax: 180, velMaxEspaco: 220,
  // clima (partículas finas e discretas)
  chuvaQtd: 650, chuvaOp: 0.26, chuvaTam: 0.9,
  neveQtd: 450, neveTam: 0.32, neveOp: 0.6,
  caixaClima: 120,
  // espaço (altitudes em metros)
  atmoFim: 450, orbita: 900, espaco: 1500,
  // fogo de reentrada: filme fino colado na superfície (m) — passar longe não queima
  atmoFogo: 120,
  aneisParaBoost: 5,
  // dobra espacial (velocidade da luz)
  warpVel: 6000000, warpCarga: 1, nSistemas: 5, errante: true, // 4: o Sistema Solar + Trappist, Cygnus e Lyra (binário); errante: planeta sem estrela; nSistemas 1 = só o Solar
  // ESCALA (modelo jogável, geocêntrico):
  // · tamanhos: diâmetros dos planetas, luas e planetas-anões em proporção REAL entre si (Terra R 2400 u = 6371 km);
  //   o Sol é o maior corpo de longe (R 60 000 u, 25 Terras; o real seria 109);
  // · o Sol fica a 215 raios dele da Terra, como na vida real: visto daqui ele tem 0,53° (o mesmo tamanho da Lua);
  // · planetas em órbita do SOL (heliocêntrico), na ordem real; as órbitas de fora são comprimidas para caber no jogo;
  // · naves e estações: escala humana (a nave tem ~3 u; a estação ~45 u, como a ISS frente a uma nave pequena).
  empuxo: 70, arrasto: .0018, sustent: 2.2,
  terraR: 2400, kmU: 2400 / 6371,
  solR: 60000, solDist: 60000 * 215, // raio do Sol e distância Terra–Sol (1 UA do jogo)
  cLuz: 299792.458 * (2400 / 6371), // velocidade da luz na escala do mapa (≈ 112 900 u/s): abaixo dela vale a relatividade; acima, só a dobra (ficção)
  camLonge: 200000000, // alcance da câmera: enxerga o sistema inteiro e as estrelas vizinhas
};

export function criaAneis(THREE, Cena, Utils, Config) {

/* Anéis — cada mundo tem seu PERFIL: dificuldade (cor do anel) e uma MECÂNICA própria para pegar o anel.
   Sistema Solar: todos os planetas ciano NORMAL (relaxado), só o Sol amarelo DIFÍCIL. Cada SISTEMA distante tem cor e jeito de pegar
   anéis EXCLUSIVOS (todos os planetas dele seguem o mesmo padrão).
   Mecânicas: pisca (só abre em intervalos), pulso (abre/fecha), mov (balança), orbita (anda em círculo),
   gira (inclina como pião), vento (rajadas laterais empurram a nave), vida (o anel se apaga se demorar). */
const Aneis = (() => {
  const { scene } = Cena, RR = Config.anelRaio;
  const geo = new THREE.TorusGeometry(RR - 2, 2.2, 8, 40);
  const CORES = [0x44ddff, 0xffd740, 0xff8a1f, 0xff3b3b, 0xc13bff];
  const CSS = CORES.map(c => '#' + c.toString(16).padStart(6, '0'));
  const NOMES = ['NORMAL', 'DIFÍCIL', 'MUITO DIFÍCIL', 'EXTREMO', 'IMPOSSÍVEL'], PTS = [1, 3, 3, 5, 8]; // em uso: NORMAL e DIFÍCIL (só o Sol)
  const matsDe = c => [new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: .5, fog: false }), new THREE.MeshBasicMaterial({ color: c, fog: false })];
  const mats = CORES.map(matsDe);
  const corNova = c => { CORES.push(c); CSS.push('#' + c.toString(16).padStart(6, '0')); mats.push(matsDe(c)); return CORES.length - 1; }; // cor de sistema distante (índice em CORES/CSS/mats)
  // FECHADO não escurece nem fica transparente (passava batido): fica igual ao anel-alvo, sólido. O HUD avisa ✖ FECHADO.
  const matFechado = mats.map(m => m[1]);
  // t: dificuldade · est: manobras · esc: tamanho · amp: abertura das curvas · arc: espaçamento
  // mov: balanço lateral (u) · pulso · pisca · orbita: raio do círculo (u) · gira · vento: força lateral (u/s) · vida: segundos até apagar
  const PERF = { // jogo para relaxar: todos os mundos são NORMAIS (anéis grandes, sem pegadinhas); só o Sol é DIFÍCIL
    Terra: { t: 0, est: ['reto', 'slalom', 'espiral', 'ondas'], esc: 1.1, amp: 1, arc: 140, desc: 'Terra · NORMAL — anéis fixos, sem pegadinhas' },
    Lua: { t: 0, est: ['ondas', 'espiral'], esc: 1.15, amp: .9, arc: 150, desc: 'Lua · NORMAL — pouca gravidade, anéis em ondas' },
    'Mercúrio': { t: 0, est: ['slalom', 'espiral'], esc: 1.1, amp: 1, arc: 150, desc: 'Mercúrio · NORMAL — rocha e calor, anéis fixos' },
    Marte: { t: 0, est: ['ondas', 'espiral', 'slalom'], esc: 1.1, amp: 1, arc: 150, mov: 6, desc: 'Marte · NORMAL — poeira balança os anéis bem de leve' },
    'Vênus': { t: 0, est: ['ondas', 'slalom'], esc: 1.1, amp: 1, arc: 150, desc: 'Vênus · NORMAL — nuvens douradas, anéis fixos' },
    Saturno: { t: 0, est: ['espiral', 'ondas'], esc: 1.15, amp: 1, arc: 155, orbita: 10, desc: 'Saturno · NORMAL — anéis giram devagar em círculos pequenos' },
    'Júpiter': { t: 0, est: ['slalom', 'ondas', 'espiral'], esc: 1.15, amp: 1, arc: 155, mov: 6, desc: 'Júpiter · NORMAL — anéis balançam suavemente' },
    Urano: { t: 0, est: ['slalom', 'ondas'], esc: 1.1, amp: 1, arc: 150, desc: 'Urano · NORMAL — mundo gelado, anéis fixos' },
    Netuno: { t: 0, est: ['slalom', 'espiral', 'ondas'], esc: 1.1, amp: 1, arc: 155, mov: 6, desc: 'Netuno · NORMAL — anéis balançam suavemente' },
    Sol: { t: 1, est: ['slalom', 'loop', 'espiral'], esc: .7, amp: 1.4, arc: 230, mov: 40, pisca: 1, vento: 14, vida: 22, desc: 'Sol · DIFÍCIL — calor extremo, vento solar, anéis que piscam e somem em 22 s (dá para pousar)' },
  };
  for (const k in PERF) PERF[k].ci = PERF[k].t; // Sistema Solar: ciano (t 0) ou amarelo (Sol, t 1)
  // Sistemas distantes: cada um com COR e MECÂNICA exclusivas, iguais para todos os seus planetas (todos NORMAIS, anéis grandes)
  const SIS = {
    Trappist: { cor: 0xb06bff, nome: 'violeta', mec: { pulso: 1 }, txt: 'abrem e fecham (pulsam)' },
    Cygnus: { cor: 0x4dff9a, nome: 'verde', mec: { orbita: 12, gira: 1 }, txt: 'circulam e inclinam' },
    Errante: { cor: 0x9fb4d9, nome: 'prata-azulado', mec: { mov: 5, gira: 1 }, txt: 'balançam e inclinam no vazio' },
    Kepler: { cor: 0xff4fd8, nome: 'magenta', mec: { pisca: 1 }, txt: 'piscam: passe quando abertos' },
    Lyra: { cor: 0xffb13b, nome: 'âmbar', mec: { vento: 8 }, txt: 'com vento lateral' },
    Vega: { cor: 0xf5f7ff, nome: 'branco', mec: { mov: 12, gira: 1 }, txt: 'balançam e inclinam' },
    'Órion': { cor: 0xff6b6b, nome: 'coral', mec: { orbita: 14 }, txt: 'em redemoinho' },
    'Hélios': { cor: 0xd8ff4d, nome: 'lima', mec: { mov: 16, pulso: 1 }, txt: 'balançam e pulsam' },
    'Éridanus': { cor: 0x3dffe8, nome: 'turquesa', mec: { vento: 6, mov: 8 }, txt: 'com vento e balanço' },
  };
  const cache = {};
  function perfilDe(c) {
    if (!c) return PERF.Terra;
    if (PERF[c.nome]) return PERF[c.nome];
    if (!c.sistema) return cache.padrao || (cache.padrao = { t: 0, ci: 0, est: ['slalom', 'espiral', 'ondas'], esc: 1.1, amp: 1, arc: 155, mov: 0, pulso: 0, pisca: 0, orbita: 0, gira: 0, vento: 0, vida: 0, desc: (c.nome || 'Mundo') + ' · NORMAL — anéis ciano, tranquilos' }); // Sistema Solar sem perfil próprio (Ceres, Plutão, Éris…): padrão ciano
    const sn = c.sistema; if (cache[sn]) return cache[sn];
    let h = 0; for (let i = 0; i < sn.length; i++) h = (h * 31 + sn.charCodeAt(i)) >>> 0;
    h ^= h >>> 15; h = Math.imul(h, 2246822507) >>> 0; h ^= h >>> 13; h = Math.imul(h, 3266489909) >>> 0; h ^= h >>> 16;
    const S = SIS[sn] || { cor: new THREE.Color().setHSL((h % 360) / 360, .85, .6).getHex(), nome: 'própria', mec: { mov: 8 }, txt: 'balançam' };
    return cache[sn] = Object.assign({ t: 0, cor: S.cor, ci: corNova(S.cor), est: ['slalom', 'espiral', 'ondas'], esc: 1.1, amp: 1, arc: 155, mov: 0, pulso: 0, pisca: 0, orbita: 0, gira: 0, vento: 0, vida: 0,
      desc: sn + ' · NORMAL — anéis ' + S.nome + 's que ' + S.txt }, S.mec);
  }
  const lista = [], ultimoP = new THREE.Vector3(), ultimoD = new THREE.Vector3(0, 0, -1);
  const rel = new THREE.Vector3(), eixo = new THREE.Vector3(), np = new THREE.Vector3(), nd = new THREE.Vector3(),
    u0 = new THREE.Vector3(), side = new THREE.Vector3(), up2 = new THREE.Vector3(), pf = new THREE.Vector3(), r2 = new THREE.Vector3(), tv = new THREE.Vector3(), tw = new THREE.Vector3(), dirN = new THREE.Vector3(), dn2 = new THREE.Vector3();
  const api = { corpos: [], nivel: 0, fac: 1, ventoF: 0 };
  let passo = 0, manobra = 'reto', restante = 4, agora = 0, recuperando = false;
  const saindo = []; // anéis em animação de saída
  const piso = (c, d) => api.solo ? api.solo(c, d) : c.R;
  function corpoPerto(p) {
    let b = null, bd = 1e18;
    for (const c of api.corpos) { const d = p.distanceTo(c.mesh.position) - c.R; if (d < bd) { bd = d; b = c; } }
    return b && bd < b.R * 3 ? b : null;
  }
  // cria o anel com os vetores de trabalho (pf, nd, side, up2). Nasce crescendo (atraso em ms permite aparecer em sequência).
  // facil: anel de recuperação, um pouco maior e sem as pegadinhas do mundo (só a cor da dificuldade)
  function emitir(c, pf0, atraso, facil) {
    const m = new THREE.Mesh(geo, mats[pf0.ci][0]), esc = pf0.esc * api.fac * (facil ? 1.25 : 1), f = facil ? 0 : 1;
    const uref = c ? pf.clone().sub(c.mesh.position).normalize() : new THREE.Vector3(0, 1, 0); // "para cima" local (radial do mundo)
    const sdv = new THREE.Vector3().crossVectors(dirN, uref); if (sdv.lengthSq() < 1e-4) sdv.copy(side); sdv.normalize();
    const upv = new THREE.Vector3().crossVectors(sdv, dirN).normalize();
    m.position.copy(pf); m.scale.setScalar(.001); m.visible = false; m.lookAt(tv.copy(pf).add(dirN)); scene.add(m);
    lista.push({ m, p: pf.clone(), base: pf.clone(), corpo: c, off: c ? pf.clone().sub(c.mesh.position) : null, dp: new THREE.Vector3(), side: sdv, up: upv, d: dirN.clone(), d0: dirN.clone(), dIn: dirN.clone(), uref,
      jy: facil ? 0 : (Math.random() - .5) * .4, jp: facil ? 0 : (Math.random() - .5) * .4, pd: null, tier: pf0.t, ci: pf0.ci, esc, escAtual: esc,
      mov: f * (pf0.mov || 0), pulso: f * (pf0.pulso || 0), pisca: f * (pf0.pisca || 0), orbita: f * (pf0.orbita || 0), gira: f * (pf0.gira || 0), vida: f * (pf0.vida || 0), facil: !!facil, ap0: null, atraso: atraso || 0,
      aberto: true, rest: null, nasc: null, freq: (1 + Math.random() * .6) * (pf0.t >= 2 ? 1.3 : 1), ph: Math.random() * 6.28 });
  }
  // O anel acompanha o caminho: a normal vira a média da direção de chegada e de saída (e ganha uma pequena variação), então
  // os anéis inclinam em curvas, descem/sobem em ondas e ficam virados para cima ou para o lado em loops, como túneis.
  function alinhar(prev, pnew) {
    tv.copy(pnew).sub(prev.base).normalize();
    dn2.copy(prev.dIn).add(tv); if (dn2.lengthSq() < 1e-4) dn2.copy(tv); dn2.normalize();
    dn2.applyAxisAngle(prev.up, prev.jy).applyAxisAngle(prev.side, prev.jp).normalize();
    if (dn2.dot(tv) < .9) dn2.lerp(tv, .75).normalize(); // no máx. ~25° fora do caminho: o anel nunca fica de lado para quem vem por ele
    prev.d0.copy(dn2); prev.d.copy(dn2);
    prev.side.crossVectors(dn2, prev.uref); if (prev.side.lengthSq() < 1e-4) prev.side.set(1, 0, 0); prev.side.normalize();
    prev.up.crossVectors(prev.side, dn2).normalize();
    prev.m.lookAt(tv.copy(prev.p).add(dn2));
  }
  function gerar(atraso) {
    const c = corpoPerto(ultimoP), pf0 = perfilDe(c);
    if (c) {
      rel.copy(ultimoP).sub(c.mesh.position);
      eixo.crossVectors(rel, ultimoD);
      if (eixo.lengthSq() < 1e-6) eixo.set(0, 1, 0); else eixo.normalize();
      const r0 = rel.length();
      np.copy(rel).normalize(); eixo.applyAxisAngle(np, (Math.random() - .5) * .6);
      rel.applyAxisAngle(eixo, (pf0.arc + Math.random() * 70 + api.nivel * 8) / r0);
      u0.copy(rel).normalize(); const pz = piso(c, u0);
      const folga = pf0.orbita ? 40 : 0; // anéis que circulam precisam de mais altura
      rel.setLength(Utils.clamp(r0 + (Math.random() - .5) * 60, pz + 75 + folga, Math.max(pz + 150 + folga, r0 - 250))); // alto demais? os anéis descem em espiral até a faixa de voo
      np.copy(c.mesh.position).add(rel);
      nd.crossVectors(eixo, rel).normalize(); u0.copy(rel).normalize();
    } else {
      nd.copy(ultimoD).add(eixo.set(Math.random() - .5, Math.random() - .5, Math.random() - .5).multiplyScalar(.35)).normalize();
      np.copy(ultimoP).addScaledVector(nd, 350 + Math.random() * 200); u0.set(0, 1, 0);
    }
    side.crossVectors(nd, u0).normalize(); up2.crossVectors(side, nd).normalize();
    const A = Math.min(170, (55 + api.nivel * 6) * pf0.amp); let a = 0, b = 0; passo++;
    if (manobra === 'slalom') a = (passo % 2 ? 1 : -1) * A;
    else if (manobra === 'espiral') { a = A * Math.cos(passo * 1.2); b = A * Math.sin(passo * 1.2); }
    else if (manobra === 'ondas') b = A * 1.3 * Math.sin(passo * .9);
    else if (manobra === 'loop') { a = A * 1.6 * Math.cos(passo * .8); b = A * 1.6 * Math.sin(passo * .8); }
    pf.copy(np).addScaledVector(side, a).addScaledVector(up2, b);
    for (const k of api.corpos) {
      r2.copy(pf).sub(k.mesh.position);
      { const l2 = r2.length(), mn = piso(k, u0.copy(r2).multiplyScalar(1 / l2)) + 75 + (pf0.orbita ? 40 : 0); if (l2 < mn) pf.copy(k.mesh.position).add(r2.setLength(mn)); }
    }
    const ult = lista.length ? lista[lista.length - 1] : null;
    if (ult) { dirN.copy(pf).sub(ult.base).normalize(); alinhar(ult, pf); } else dirN.copy(nd);
    emitir(c, pf0, atraso, false);
    ultimoP.copy(np); ultimoD.copy(nd);
    if (--restante <= 0) { manobra = pf0.est[(Math.random() * pf0.est.length) | 0]; restante = 5 + ((Math.random() * 4) | 0); passo = 0; }
  }
  function atualizar(t) { // cada anel segue a mecânica do seu mundo
    const s = t * .001; agora = t;
    for (let i = saindo.length - 1; i >= 0; i--) { // anéis apagados somem em sequência (encolhendo e girando)
      const o = saindo[i], q = (t - o.ini) / o.dur;
      if (q >= 1) { scene.remove(o.m); saindo.splice(i, 1); continue; }
      if (q > 0) { o.m.scale.setScalar(Math.max(.001, o.esc * (1 - q) * (1 - q))); o.m.rotation.z += .22; }
    }
    for (let i = 0; i < lista.length; i++) {
      const r = lista[i];
      if (r.corpo) r.base.copy(r.corpo.mesh.position).add(r.off);
      tw.copy(r.p); r.p.copy(r.base);
      if (r.mov) r.p.addScaledVector(r.side, r.mov * Math.sin(s * r.freq + r.ph));
      if (r.orbita) { const w = s * .7 * r.freq + r.ph; r.p.addScaledVector(r.side, r.orbita * Math.cos(w)).addScaledVector(r.up, r.orbita * .5 * Math.sin(w)); }
      r.dp.copy(r.p).sub(tw); r.m.position.copy(r.p);
      if (r.gira) { r.d.copy(r.d0).applyAxisAngle(r.up, Math.sin(s * .8 * r.freq + r.ph) * .5); r.m.lookAt(tv.copy(r.p).add(r.d)); }
      r.aberto = r.pisca ? (((s * .4 * r.freq + r.ph) % 1) + 1) % 1 < .55 : true;
      let k = r.pulso ? .6 + .4 * (.5 + .5 * Math.sin(s * 1.2 * r.freq + r.ph * 2)) : 1;
      if (!r.aberto) k *= .8;
      if (i === 0 && r.vida) { // contagem só começa quando ele vira o alvo
        if (r.nasc === null) r.nasc = t; r.rest = r.vida - (t - r.nasc) * .001;
        if (r.rest < 3) k *= 1 + .12 * Math.sin(t * .03);
      } else r.rest = null;
      if (r.ap0 === null) r.ap0 = t + r.atraso; // nascimento: cresce em ~0,28 s depois do atraso
      const ap = Math.min(1, Math.max(0, (t - r.ap0) / 280)); k *= ap * ap * (3 - 2 * ap); r.m.visible = ap > 0;
      r.escAtual = r.esc * k; r.m.scale.setScalar(Math.max(.001, r.escAtual));
    }
  }
  // raio de passagem: anel inclinado "fecha" a abertura vista pela nave
  const raioFator = (r, nose) => { const c = Math.abs(nose.dot(r.d)); return r.escAtual * (r.gira ? Math.max(.75, c) : .85 + .15 * c); };
  function vento(c, t, nose, radial, out) { // rajadas laterais (só mundos com vento)
    const p = perfilDe(c); out.set(0, 0, 0); api.ventoF = 0;
    if (!p.vento) return out;
    const g = .25 + .75 * Math.abs(Math.sin(t * .0006 + c.R) * Math.cos(t * .00037 + 1)), sg = Math.sin(t * .00031 + c.R * .01) > 0 ? 1 : -1;
    out.crossVectors(radial, nose); if (out.lengthSq() < 1e-6) return out.set(0, 0, 0);
    out.normalize().multiplyScalar(p.vento * g * sg); api.ventoF = g; return out;
  }
  function marcar() { lista.forEach((r, i) => { r.m.material = mats[r.ci][i ? 0 : 1]; }); } // aberto ou fechado: o alvo é sempre sólido
  function limpar() { for (const r of lista) scene.remove(r.m); for (const o of saindo) scene.remove(o.m); lista.length = 0; saindo.length = 0; recuperando = false; }
  // apaga TODOS os anéis em sequência (do mais próximo ao mais distante)
  function apagarTudo() {
    for (let i = 0; i < lista.length; i++) { const r = lista[i]; saindo.push({ m: r.m, esc: Math.max(r.escAtual, r.esc * .3), ini: agora + i * 90, dur: 320 }); }
    lista.length = 0; recuperando = false;
  }
  // errou/perdeu a cadeia: apaga tudo e põe UM anel novo bem à frente, na linha de voo. Ao passar nele, a cadeia é gerada em sequência.
  function recuperar(pos, nose, vel, speed) {
    apagarTudo();
    const dir = vel && vel.lengthSq() > 4 ? tv.copy(vel).normalize() : tv.copy(nose).normalize();
    nd.copy(dir); np.copy(pos).addScaledVector(dir, Utils.clamp((speed || 60) * 1.5, 170, 420));
    const c = corpoPerto(np), pf0 = perfilDe(c);
    if (c) { // nunca nasce dentro do chão: sobe até a faixa de voo
      rel.copy(np).sub(c.mesh.position); const l = rel.length() || 1; u0.copy(rel).multiplyScalar(1 / l);
      const minR = piso(c, u0) + 75 + (pf0.orbita ? 40 : 0); if (l < minR) np.copy(c.mesh.position).addScaledVector(u0, minR);
    } else u0.set(0, 1, 0);
    side.crossVectors(nd, u0); if (side.lengthSq() < 1e-6) side.set(1, 0, 0); side.normalize(); up2.crossVectors(side, nd).normalize();
    pf.copy(np); dirN.copy(nd); emitir(c, pf0, 0, true);
    ultimoP.copy(np); ultimoD.copy(nd); manobra = 'reto'; restante = 3; passo = 0; recuperando = true;
  }
  // anel acertado: sai da lista; se era o anel de recuperação, nasce a cadeia inteira à frente (em sequência), senão só repõe um
  function consumir(r) {
    scene.remove(r.m); lista.shift();
    if (recuperando) { recuperando = false; for (let i = 0; lista.length < 6; i++) gerar(i * 140); } else gerar(0);
  }
  function reiniciar(pos, vel) {
    limpar(); ultimoP.copy(pos); manobra = 'reto'; restante = 3; passo = 0;
    if (vel && vel.lengthSq() > 1) ultimoD.copy(vel).normalize();
    for (let i = 0; lista.length < 6; i++) gerar(i * 110);
  }
  return Object.assign(api, { lista, gerar, reiniciar, limpar, apagarTudo, recuperar, consumir, apagando: () => saindo.length > 0, atualizar, marcar, perfilDe, mats, matFechado, NOMES, PTS, CSS, RR, raioFator, vento });
})();

return Aneis;
}
export function criaBoosts(AudioFX, Config) {

/* ============================================================
   MÓDULO: Boosts — a cada 5 anéis, um poder aleatório
   ============================================================ */
const Boosts = (() => {
  const elBanner = document.getElementById('boost'), elFx = document.getElementById('fx'),
    elProg = document.getElementById('prog'), elLvl = document.getElementById('lvl');
  const PODERES = [
    { id: 'nitro', nome: 'NITRO DE VELOCIDADE', desc: '+velocidade por 8s', dur: 8 },
    { id: 'turbo', nome: 'TURBO INFINITO', desc: 'foguete solto por 6s', dur: 6 },
    { id: 'ima', nome: 'ÍMÃ DE ANÉIS', desc: 'anéis maiores por 12s', dur: 12 },
    { id: 'escudo', nome: 'ESCUDO', desc: 'protege de 1 batida', dur: 20 },
    { id: 'x2', nome: 'ANÉIS EM DOBRO', desc: 'próximos 5 valem 2', dur: 0 },
    { id: 'leve', nome: 'ASAS LEVES', desc: 'sobe fácil por 10s', dur: 10 },
  ];
  const ativos = []; // {id, nome, resto}
  let contaX2 = 0, escudo = false, bannerT = null;
  function tem(id) { return ativos.some(a => a.id === id); }
  function mostrar(texto) {
    elBanner.textContent = texto;
    elBanner.classList.add('show');
    clearTimeout(bannerT);
    bannerT = setTimeout(() => elBanner.classList.remove('show'), 2600);
  }
  function sortear() {
    const p = PODERES[Math.floor(Math.random() * PODERES.length)];
    if (p.id === 'x2') contaX2 += 5;
    else if (p.id === 'escudo') escudo = true;
    else if (!tem(p.id)) ativos.push({ id: p.id, nome: p.nome, resto: p.dur });
    else ativos.find(a => a.id === p.id).resto = p.dur; // renova
    AudioFX.boost();
    mostrar(p.nome.toLowerCase() + ' — ' + p.desc);
    return p;
  }
  function usarX2() { if (contaX2 > 0) { contaX2--; return 2; } return 1; }
  function consumirEscudo() {
    if (!escudo) return false;
    escudo = false;
    const i = ativos.findIndex(a => a.id === 'escudo');
    if (i >= 0) ativos.splice(i, 1);
    desenhar(0);
    return true;
  }
  function atualizar(dt, aneis) {
    for (let i = ativos.length - 1; i >= 0; i--) {
      ativos[i].resto -= dt;
      if (ativos[i].resto <= 0 && ativos[i].id !== 'escudo') ativos.splice(i, 1);
    }
    const ei = ativos.findIndex(a => a.id === 'escudo');
    if (ei >= 0 && !escudo) ativos.splice(ei, 1);
    desenhar(aneis);
  }
  function desenhar(aneis) {
    const faltam = aneis === 0 ? Config.aneisParaBoost : (Config.aneisParaBoost - aneis % Config.aneisParaBoost) % Config.aneisParaBoost;
    elProg.textContent = faltam === 0 ? 'boost...' : '+' + faltam + ' para boost';
    if (elLvl) elLvl.textContent = 1 + Math.floor(aneis / 10);
    elFx.textContent = ativos.map(a =>
      a.nome.toLowerCase() + (a.resto > 0 && a.id !== 'escudo' ? ' ' + Math.ceil(a.resto) + 's' : '')).join(' · ')
      + (contaX2 > 0 ? (ativos.length ? ' · ' : '') + 'x2 ×' + contaX2 : '');
  }
  return { sortear, tem, usarX2, consumirEscudo, atualizar, mostrar, temEscudo: () => escudo };
})();

return Boosts;
}
export function criaFeedback(THREE) {

/* ============================================================
   MÓDULO: Feedback visual — para jogar SEM SOM (ou só por preferência)
   - tremida de câmera (impactos, erros e, no modo visual, acertos)
   - pulso colorido + "+pontos" ao acertar um anel (cor = dificuldade)
   - flash vermelho nas bordas ao errar / bater / tempo baixo (no lugar do "tick")
   - sequência: bolinhas até o próximo boost + barra de combo
   - barra de carga da hipervelocidade e indicador lateral de vento
   Os efeitos ficam sempre ligados, com ou sem som.
   ============================================================ */
const Feedback = (() => {
  let on = true, vA = 0, vC = '#ff3b3b', amp = 0, tS = 0, ultSeq = ''; // efeitos sempre ligados, com ou sem som
  const raiz = document.createElement('div');
  raiz.style.cssText = 'position:fixed;inset:0;pointer-events:none;z-index:2;overflow:hidden';
  const mk = (css, pai, tag) => { const d = document.createElement(tag || 'div'); d.style.cssText = css; (pai || raiz).appendChild(d); return d; };
  const vig = mk('position:absolute;inset:0;opacity:0');
  const bordaL = mk('position:absolute;left:0;top:15%;bottom:15%;width:15%;opacity:0;background:linear-gradient(90deg,#8fe9ffcc,transparent)');
  const bordaR = mk('position:absolute;right:0;top:15%;bottom:15%;width:15%;opacity:0;background:linear-gradient(270deg,#8fe9ffcc,transparent)');
  const seq = mk('position:absolute;left:50%;top:calc(env(safe-area-inset-top,0px) + 44px);transform:translateX(-50%);display:none;flex-direction:column;align-items:center;gap:5px');
  const pips = mk('display:flex;gap:6px', seq), barra = mk('width:120px;height:5px;border-radius:3px;background:#ffffff26;overflow:hidden', seq),
    barraF = mk('height:100%;width:0;background:linear-gradient(90deg,#44ddff,#ffd740,#ff3b3b);transition:width .15s', barra),
    comboT = mk('font:700 11px sans-serif;color:#fff;text-shadow:0 0 4px #000;min-height:13px', seq);
  // INDICADOR DA DOBRA (visível sem som): círculo de carregamento embaixo do centro da tela + rótulo.
  // carga: o anel enche (peças saindo + carga) e o rótulo diz o que está acontecendo (ALINHANDO, FORMANDO BOLHA…);
  // em dobra: anel cheio girando e pulsando, velocidade no meio, e riscos de luz nas bordas da tela (mais fortes
  // quanto mais rápido). Se o poço gravitacional segura a nave, o rótulo avisa.
  const NS = 'http://www.w3.org/2000/svg', R0 = 24, CIRC = 2 * Math.PI * R0;
  const dob = mk('position:absolute;left:50%;bottom:15%;transform:translateX(-50%);display:flex;flex-direction:column;align-items:center;gap:4px;opacity:0;transition:opacity .25s');
  const svg = document.createElementNS(NS, 'svg'); svg.setAttribute('width', 62); svg.setAttribute('height', 62); svg.setAttribute('viewBox', '0 0 62 62'); svg.style.overflow = 'visible';
  const circ = (sw, cor, op) => { const c = document.createElementNS(NS, 'circle'); c.setAttribute('cx', 31); c.setAttribute('cy', 31); c.setAttribute('r', R0); c.setAttribute('fill', 'none'); c.setAttribute('stroke', cor); c.setAttribute('stroke-width', sw); c.setAttribute('stroke-opacity', op); svg.appendChild(c); return c; };
  circ(5, '#ffffff', .16);
  const arco = circ(5, '#5fd8ff', 1); arco.setAttribute('stroke-linecap', 'round'); arco.setAttribute('transform', 'rotate(-90 31 31)'); arco.setAttribute('stroke-dasharray', CIRC.toFixed(1)); arco.setAttribute('stroke-dashoffset', CIRC.toFixed(1));
  const giroA = circ(2, '#bfefff', .9); giroA.setAttribute('stroke-dasharray', '6 10'); giroA.setAttribute('r', R0 + 6);
  const meio = document.createElementNS(NS, 'text'); meio.setAttribute('x', 31); meio.setAttribute('y', 35); meio.setAttribute('text-anchor', 'middle'); meio.setAttribute('fill', '#fff'); meio.setAttribute('font-size', 12); meio.setAttribute('font-weight', 700); meio.setAttribute('font-family', 'system-ui,sans-serif'); svg.appendChild(meio);
  svg.style.filter = 'drop-shadow(0 0 4px #000)'; dob.appendChild(svg);
  const rot = mk('font:700 10px system-ui,sans-serif;letter-spacing:2px;color:#cfefff;text-shadow:0 0 4px #000,0 0 2px #000;white-space:nowrap', dob);
  // riscos de luz nas bordas (túnel de dobra) — só CSS, quase sem custo
  // listras de velocidade da dobra: desenhadas em canvas, cada raio vai do anel interno até além do canto da tela,
  // então a cobertura é igual dos dois lados (o gradiente cônico girando num retângulo deixava falhas num lado)
  const tunel = mk('position:absolute;inset:0;width:100%;height:100%;opacity:0', null, 'canvas'), tx = tunel.getContext('2d');
  const NR = 64, raios = Array.from({ length: NR }, (_, i) => ({ a: (i + Math.random() * .6) / NR * Math.PI * 2, w: Math.random(), l: Math.random(), f: Math.random() }));
  let corT = '214,240,255';
  function desenharTunel(rot, pulso) {
    const W = innerWidth, H = innerHeight, q = Math.min(1, devicePixelRatio || 1), cw = Math.round(W * q), ch = Math.round(H * q);
    if (tunel.width !== cw || tunel.height !== ch) { tunel.width = cw; tunel.height = ch; }
    tx.setTransform(q, 0, 0, q, 0, 0); tx.clearRect(0, 0, W, H);
    const cx = W / 2, cy = H / 2, R = Math.hypot(cx, cy) + 30, r0 = Math.min(cx, cy) * .62 * pulso;
    for (const s of raios) {
      const a = s.a + rot, i0 = r0 * (1 + .7 * s.l), hw = .0035 + .006 * s.w, c = Math.cos(a), si = Math.sin(a);
      const g = tx.createLinearGradient(cx + c * i0, cy + si * i0, cx + c * R, cy + si * R);
      g.addColorStop(0, 'rgba(' + corT + ',0)'); g.addColorStop(.45, 'rgba(' + corT + ',' + (.18 + .3 * s.f).toFixed(2) + ')'); g.addColorStop(1, 'rgba(' + corT + ',' + (.35 + .4 * s.f).toFixed(2) + ')');
      tx.fillStyle = g; tx.beginPath(); tx.moveTo(cx + c * i0, cy + si * i0);
      tx.lineTo(cx + Math.cos(a - hw) * R, cy + Math.sin(a - hw) * R); tx.lineTo(cx + Math.cos(a + hw) * R, cy + Math.sin(a + hw) * R); tx.fill();
    }
  }
  raiz.insertBefore(tunel, raiz.firstChild); // atrás de tudo
  let dobAng = 0, dobOn = false, ultTxt = '', ultMeio = '';
  function dobra(st) { // st: { modo: 'off'|'carga'|'dobra', f (0..1), meio (texto), rotulo, cor, k (0..1 intensidade do túnel), dt, t }
    if (!st || st.modo === 'off') { if (dobOn) { dobOn = false; dob.style.opacity = 0; tunel.style.opacity = 0; } return; }
    dobOn = true; dob.style.opacity = 1;
    const f = Math.max(0, Math.min(1, st.f));
    arco.setAttribute('stroke-dashoffset', (CIRC * (1 - f)).toFixed(1)); arco.setAttribute('stroke', st.cor || '#5fd8ff');
    dobAng = (dobAng + (st.dt || .016) * (st.modo === 'dobra' ? 160 + 400 * (st.k || 0) : 60)) % 360;
    giroA.setAttribute('transform', 'rotate(' + dobAng.toFixed(1) + ' 31 31)'); giroA.setAttribute('stroke-opacity', st.modo === 'dobra' ? .9 : .35 * f);
    const pul = st.modo === 'dobra' ? 1 + .06 * Math.sin((st.t || 0) * 7) : 1; svg.style.transform = 'scale(' + pul.toFixed(3) + ')';
    if (st.meio !== ultMeio) { ultMeio = st.meio; meio.textContent = st.meio; }
    if (st.rotulo !== ultTxt) { ultTxt = st.rotulo; rot.textContent = st.rotulo; }
    corT = st.escudo ? '255,150,60' : '214,240,255'; giroA.setAttribute('stroke', st.escudo ? '#ffc58a' : '#bfefff'); rot.style.color = st.escudo ? '#ffd2a0' : '#cfefff';
    const k = st.modo === 'dobra' ? Math.max(st.escudo ? .6 : 0, .25 + .75 * (st.k || 0)) : 0;
    tunel.style.opacity = k.toFixed(2); if (k > 0) desenharTunel(dobAng * .15 * Math.PI / 180, 1 + .04 * Math.sin((st.t || 0) * 11));
  }
  document.body.appendChild(raiz);

  function flash(cor, a) { vC = cor; vA = Math.max(vA, a); }
  let gancho = null;
  function tremer(a) { amp = Math.max(amp, a); if (gancho) gancho(a); }
  function pulso(cor, escala = 2.4, dur = 520, largura = 3) {
    const d = mk('position:absolute;left:50%;top:46%;width:130px;height:130px;margin:-65px 0 0 -65px;border-radius:50%;border:' + largura + 'px solid ' + cor + ';box-shadow:0 0 18px ' + cor + ',inset 0 0 18px ' + cor);
    const an = d.animate([{ transform: 'scale(.3)', opacity: .95 }, { transform: 'scale(' + escala + ')', opacity: 0 }], { duration: dur, easing: 'ease-out' });
    an.onfinish = () => d.remove();
  }
  function texto(txt, cor, y = 40) {
    const d = mk('position:absolute;left:50%;top:' + y + '%;transform:translateX(-50%);font:700 15px sans-serif;letter-spacing:1px;color:' + cor + ';text-shadow:0 0 8px ' + cor + ',0 0 3px #000;white-space:nowrap;opacity:.9');
    d.textContent = txt;
    const an = d.animate([{ transform: 'translate(-50%,0) scale(.7)', opacity: 0 }, { transform: 'translate(-50%,-10px) scale(1)', opacity: .9, offset: .25 }, { transform: 'translate(-50%,-40px) scale(1)', opacity: 0 }], { duration: 700, easing: 'ease-out' });
    an.onfinish = () => d.remove();
  }
  return {
    modo(v) { on = true; seq.style.display = 'flex'; }, // sem "modo sem som": efeitos sempre visíveis
    ativo: () => on,
    flash, tremer, aoTremer(f) { gancho = f; },
    acerto(cor, pts, perfeito, combo) {
      pulso(cor, perfeito ? 3.2 : 2.6, perfeito ? 640 : 520, perfeito ? 4 : 3); // o anel em destaque, sempre
      if (perfeito) { texto('PERFEITO +' + pts, '#ffe27a', 32); flash('#ffe27a', .22); }
      else if (combo % 10 === 0 || pts >= 5) texto('+' + pts, cor); // texto só em marco raro
      tremer(perfeito ? .3 : .18);
    },
    erro(custo) { flash('#ff3b3b', custo ? .6 : .45); tremer(custo ? .55 : .4); },
    impacto(f) { flash('#ff8a30', .55 * f); tremer(1.2 * f); },
    boost() { flash('#ffd740', .35); pulso('#ffd740', 3.4, 700, 4); texto('BOOST!', '#ffd740', 36); tremer(.25); },
    tique(urgente) { flash('#ff2a2a', urgente ? .4 : .28); if (urgente) tremer(.08); }, // vinheta junto do "tic-tac"
    carga() {}, // (antigo: barra fina) — o indicador agora é Feedback.dobra
    dobra,
    seq(n, total, combo) { // bolinhas: quantos anéis faltam para o próximo boost + barra de combo
      const k = n + '/' + total + '/' + combo; if (k === ultSeq) return; ultSeq = k;
      if (pips.children.length !== total) { pips.textContent = ''; for (let i = 0; i < total; i++) mk('width:10px;height:10px;border-radius:50%;border:2px solid #fff9;box-sizing:border-box', pips); }
      for (let i = 0; i < total; i++) { const p = pips.children[i]; p.style.background = i < n ? '#ffd740' : 'transparent'; p.style.borderColor = i < n ? '#ffd740' : '#fff9'; p.style.boxShadow = i < n ? '0 0 8px #ffd740' : 'none'; }
      barraF.style.width = Math.min(100, combo * 10) + '%'; comboT.textContent = combo > 1 ? 'combo ×' + combo : '';
    },
    vento(f, sinal) { // rajada: a borda do lado para onde o vento empurra acende
      if (f < .35) { bordaL.style.opacity = bordaR.style.opacity = 0; return; }
      const o = Math.min(1, (f - .35) * 1.6); bordaR.style.opacity = sinal > 0 ? o : 0; bordaL.style.opacity = sinal > 0 ? 0 : o;
    },
    aplicar(dt, cam) { // chamada todo quadro depois da câmera: tremida + vinheta
      vA *= Math.exp(-5.5 * dt);
      if (vA > .01) { vig.style.opacity = Math.min(1, vA); vig.style.background = 'radial-gradient(ellipse at center,transparent 50%,' + vC + ' 140%)'; } else if (vig.style.opacity !== '0') vig.style.opacity = 0;
      if (amp > .003) {
        tS += dt; const ox = (Math.sin(tS * 53) + .6 * Math.sin(tS * 31 + 1)) * amp, oy = (Math.sin(tS * 47 + 2) + .6 * Math.sin(tS * 29)) * amp;
        cam.position.add(new THREE.Vector3(ox, oy, 0).applyQuaternion(cam.quaternion)); cam.rotateZ(Math.sin(tS * 41) * amp * .012);
        amp *= Math.exp(-8 * dt);
      } else amp = 0;
    },
  };
})();

return Feedback;
}
export function criaPoeira(THREE, Cena, Utils) {

/* ============================================================
   MÓDULO: Poeira — grãos de poeira espacial que passam pela nave
   No espaço, em velocidade de cruzeiro, não há nada perto para mostrar que a nave anda: estes riscos finos
   ficam parados no espaço e a nave passa por eles (o risco aponta para trás, mais longo quanto mais rápido).
   · uma caixa de grãos em volta da NAVE (coordenadas relativas a ela: sem tremida longe da origem);
   · quem sai da caixa reaparece do outro lado (sempre há grãos à frente);
   · some perto da câmera e na borda da caixa; desliga na atmosfera e na hipervelocidade (lá já há os riscos da dobra).
   ============================================================ */
const Poeira = (() => {
  const { scene } = Cena, N = Cena.lite ? 180 : 360, B = 70; // B: meia-aresta da caixa (u)
  const off = new Float32Array(N * 3); // posição de cada grão relativa à nave
  for (let i = 0; i < N * 3; i++) off[i] = (Math.random() * 2 - 1) * B;
  const pos = new Float32Array(N * 6), aT = new Float32Array(N * 2);
  for (let i = 0; i < N; i++) { aT[i * 2] = 0; aT[i * 2 + 1] = 1; } // 0: cabeça do risco · 1: cauda
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3).setUsage(THREE.DynamicDrawUsage));
  g.setAttribute('aT', new THREE.BufferAttribute(aT, 1));
  const mat = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false,
    uniforms: { uOp: { value: 0 }, uB: { value: B }, uSol: { value: new THREE.Vector3(0, 0, -1) } },
    vertexShader: `attribute float aT;varying float vA;uniform float uB;uniform vec3 uSol;
void main(){vec4 mv=modelViewMatrix*vec4(position,1.);float d=length(mv.xyz),r=max(max(abs(position.x),abs(position.y)),abs(position.z));
vA=(1.-aT)*smoothstep(3.,12.,d)*(1.-smoothstep(uB*.6,uB,r))*(1.+2.6*pow(max(dot(mv.xyz/d,uSol),0.),8.));gl_Position=projectionMatrix*mv;}`,
    fragmentShader: `uniform float uOp;varying float vA;void main(){gl_FragColor=vec4(vec3(.78,.86,1.)*vA*uOp,1.);}` });
  const linhas = new THREE.LineSegments(g, mat);
  linhas.frustumCulled = false; linhas.visible = false; scene.add(linhas);
  const ant = new THREE.Vector3(), mv = new THREE.Vector3(); let tem = false, op = 0;
  // naveP: posição da nave · ativo: no espaço e fora da dobra
  const sv = new THREE.Vector3(); // uSol: direção do Sol na câmera (contra o Sol a poeira espalha a luz para a frente e brilha)
  function atualizar(dt, naveP, ativo, solP) {
    op += ((ativo ? 1 : 0) - op) * Math.min(1, 3 * dt);
    if (!tem) { ant.copy(naveP); tem = true; }
    mv.copy(naveP).sub(ant); ant.copy(naveP);
    linhas.visible = op > .01;
    if (!linhas.visible || dt <= 0) return;
    const dist = mv.length();
    if (dist > B) { for (let i = 0; i < N * 3; i++) off[i] = (Math.random() * 2 - 1) * B; mv.set(0, 0, 0); } // salto (dobra, buraco de minhoca): espalha de novo
    const v = dist / dt, len = Utils.clamp(v * .045, .25, 9) / Math.max(1e-6, dist); // comprimento do risco por unidade de deslocamento
    const D = B * 2;
    for (let i = 0; i < N; i++) {
      const k = i * 3, j = i * 6;
      for (let a = 0; a < 3; a++) { let o = off[k + a] - mv.getComponent(a); if (o > B) o -= D; else if (o < -B) o += D; off[k + a] = o; }
      pos[j] = off[k]; pos[j + 1] = off[k + 1]; pos[j + 2] = off[k + 2];
      pos[j + 3] = off[k] + mv.x * len; pos[j + 4] = off[k + 1] + mv.y * len; pos[j + 5] = off[k + 2] + mv.z * len; // cauda: onde o grão estava (visto da nave)
    }
    linhas.position.copy(naveP);
    if (solP) mat.uniforms.uSol.value.copy(sv.copy(solP).sub(naveP).normalize()).transformDirection(Cena.cam.matrixWorldInverse);
    mat.uniforms.uOp.value = op * Utils.clamp(v / 40, .35, 1) * .55;
    g.attributes.position.needsUpdate = true;
  }
  return { atualizar };
})();

return Poeira;
}
export function criaClima(THREE, Cena, Utils, Config) {

/* ============================================================
   MÓDULO: Clima — chuva e neve finas, discretas, com vento
   ============================================================ */
const Clima = (() => {
  const { scene } = Cena, WB = Config.caixaClima;
  // Chuva: poucas linhas, curtas, finas e translúcidas
  const NCH = Config.chuvaQtd, gota = new Float32Array(NCH * 3), seg = new Float32Array(NCH * 6);
  for (let i = 0; i < NCH * 3; i++) gota[i] = Math.random() * 1000;
  const gChuva = new THREE.BufferGeometry();
  gChuva.setAttribute('position', new THREE.BufferAttribute(seg, 3));
  const chuva = new THREE.LineSegments(gChuva, new THREE.LineBasicMaterial({
    color: 0xbdd2ff, transparent: true, opacity: Config.chuvaOp, fog: false }));
  // Neve: pontos pequenos com atenuação (redondinhos, não bloqueiam a visão)
  const NNV = Config.neveQtd, flo = new Float32Array(NNV * 3), fase = new Float32Array(NNV);
  for (let i = 0; i < NNV * 3; i++) flo[i] = Math.random() * 1000;
  for (let i = 0; i < NNV; i++) fase[i] = Math.random() * 6.283;
  const gNeve = new THREE.BufferGeometry();
  gNeve.setAttribute('position', new THREE.BufferAttribute(flo.slice(), 3));
  const neve = new THREE.Points(gNeve, new THREE.PointsMaterial({
    color: 0xffffff, size: Config.neveTam, sizeAttenuation: true,
    transparent: true, opacity: Config.neveOp, fog: false, depthWrite: false }));
  for (const o of [chuva, neve]) { o.frustumCulled = false; o.visible = false; scene.add(o); }
  const envolta = (v, c) => (((v - c) % WB + WB) % WB) - WB / 2 + c;
  let intensidade = 0, vento = 0, friaAtual = false;
  function atualizar(dt, alvo, fria, cp, t) {
    // Transição suave: sem aparecer/desaparecer de repente
    intensidade += (Utils.clamp(alvo * 1.6, 0, 1) - intensidade) * Math.min(1, .8 * dt);
    vento += ((Math.random() - .5) * 4 - vento) * Math.min(1, .3 * dt);
    friaAtual = fria;
    const n = Math.floor((fria ? NNV : NCH) * intensidade);
    chuva.visible = !fria && n > 4;
    neve.visible = fria && n > 4;
    if (!chuva.visible && !neve.visible) return;
    if (chuva.visible) {
      for (let i = 0; i < n; i++) {
        const k = i * 3;
        gota[k + 1] -= 55 * dt; // queda moderada
        gota[k] += vento * dt;
        const x = envolta(gota[k], cp.x), y = envolta(gota[k + 1], cp.y), z = envolta(gota[k + 2], cp.z);
        const j = i * 6;
        seg[j] = x; seg[j + 1] = y; seg[j + 2] = z;
        seg[j + 3] = x - vento * .04 - .12; seg[j + 4] = y + Config.chuvaTam; seg[j + 5] = z;
      }
      gChuva.attributes.position.needsUpdate = true;
      gChuva.setDrawRange(0, n * 2);
    }
    if (neve.visible) {
      const pos = gNeve.attributes.position.array;
      for (let i = 0; i < n; i++) {
        const k = i * 3;
        flo[k + 1] -= 7 * dt; // flocos descem devagar
        flo[k] += (Math.sin(t * .001 + fase[i]) * 2 + vento * .3) * dt;
        pos[k] = envolta(flo[k], cp.x); pos[k + 1] = envolta(flo[k + 1], cp.y); pos[k + 2] = envolta(flo[k + 2], cp.z);
      }
      gNeve.attributes.position.needsUpdate = true;
      gNeve.setDrawRange(0, n);
    }
  }
  // nível 0..1 de chuva e de neve (o vidro da cabine reage a isso)
  const nivel = () => { const v = intensidade > .1 ? Math.min(1, intensidade) : 0; return { chuva: friaAtual ? 0 : v, neve: friaAtual ? v : 0 }; };
  return { atualizar, nivel };
})();

return Clima;
}
export function criaFogo(THREE) {
const VSF = 'varying vec3 vN,vV;varying vec2 vUv;void main(){vUv=uv;vec4 mv=modelViewMatrix*vec4(position,1.);vN=normalMatrix*normal;vV=-mv.xyz;gl_Position=projectionMatrix*mv;}';
  const FSF = `precision highp float;uniform float uT,uI,uSeed,uEdge,uDia,uTipo;uniform vec3 uC1,uC2;varying vec3 vN,vV;varying vec2 vUv;
float h(vec3 p){p=fract(p*.3183099+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
float vn(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);return mix(mix(mix(h(i),h(i+vec3(1.,0.,0.)),f.x),mix(h(i+vec3(0.,1.,0.)),h(i+vec3(1.,1.,0.)),f.x),f.y),mix(mix(h(i+vec3(0.,0.,1.)),h(i+vec3(1.,0.,1.)),f.x),mix(h(i+vec3(0.,1.,1.)),h(i+vec3(1.,1.,1.)),f.x),f.y),f.z);}
void main(){
 vec3 N=normalize(vN),V=normalize(vV);float nv=abs(dot(N,V)),ang=vUv.x*6.2832,ca=cos(ang),sa=sin(ang),s=vUv.y,a=0.,mc=0.,dia=0.;
 if(uTipo<.5){ // chama: s=0 no bocal, 1 na ponta
  float n=vn(vec3(ca*1.6,sa*1.6,s*3.5-uT*7.+uSeed))*.65+vn(vec3(ca*4.,sa*4.,s*9.-uT*14.))*.35;
  a=pow(nv,uEdge)*pow(1.-s,1.25)*(.55+.9*n)*uI; mc=clamp(s*1.4+(n-.5)*.5,0.,1.);
  dia=uDia*pow(abs(sin(s*20.-uT*3.)),6.)*(1.-s)*nv*.6; // diamantes de choque no jato forte
 }else{ // bainha de plasma (elipsoide em volta do casco): s=1 na traseira, 0 no nariz
  float n=vn(vec3(ca*3.+s*6.,sa*3.,s*5.-uT*9.+uSeed));
  float front=pow(1.-s,3.),rim=pow(1.-nv,1.6);
  a=min(1.,(rim*.9+front*.55)*(.5+.9*n)*uI); mc=clamp(s*1.1+(n-.5)*.4,0.,1.);
 }
 gl_FragColor=vec4(mix(uC1,uC2,mc)+dia,a);
}`;
  const fogoMat = (tipo, c1, c2, edge, dia, seed) => new THREE.ShaderMaterial({ vertexShader: VSF, fragmentShader: FSF, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false,
    uniforms: { uT: { value: 0 }, uI: { value: 0 }, uSeed: { value: seed || 0 }, uEdge: { value: edge || 1.5 }, uDia: { value: dia || 0 }, uTipo: { value: tipo }, uC1: { value: new THREE.Color(c1) }, uC2: { value: new THREE.Color(c2) } } });
  const pfl = []; for (let i = 0; i <= 14; i++) { const q = i / 14; pfl.push(new THREE.Vector2(Math.pow(1 - q, .9) * (1 + 1.4 * q * (1 - q)), q)); } // gota: larga no bocal, afina até a ponta
  const gChama = new THREE.LatheGeometry(pfl, 16); gChama.rotateX(Math.PI / 2); // bocal em z=0, ponta em +z (para trás da nave)
return { fogoMat, gChama };
}
export function criaBolha(THREE, Cena, Utils, Brilho, AudioFX) {

/* ============================================================
   MÓDULO: Bolha — a bolha de dobra (estilo Alcubierre) e os EMISSORES que a formam
   A hipervelocidade é justificada por um motor de dobra: a nave fica PARADA dentro de uma bolha de espaço plano;
   o espaço encolhe na frente e estica atrás. Por isso não há força G, a chama apaga e o tempo não dilata.
   - 4 emissores saem do casco (2 em cima, 2 embaixo) com jatinhos e cada um se divide em 3: as 12 peças formam um
     anel girando em volta da nave e a casca NASCE desse anel (cresce para o nariz e a cauda). Só entra em dobra com todas no lugar.
   - ANIMAÇÃO PROCEDURAL: a cada uso sorteia ordem, atrasos, impulso inicial (caminho), mola (rigidez/amortecimento:
     uns chegam secos, outros balançam) e giro. As peças têm INÉRCIA: se a nave vira, elas ficam para trás e corrigem.
   - saída: a bolha estoura, solta à frente a luz acumulada (onda de choque) e as peças voltam em outra ordem,
     encaixando com faísca e "clunk".
   - no ULTRA a parede funciona como LENTE (só a bolha do jogador): entorta as estrelas atrás dela.
   Bolha.criar() faz outras instâncias (os bots usam para a cena de entrada/chegada na dobra).
   Bolha.onda(...) e Bolha.risco(...) são efeitos soltos no mundo (anel de choque, risco de luz de quem passou).
   ============================================================ */
const Bolha = (() => {
  const { scene } = Cena, V = () => new THREE.Vector3(), rnd = (a, b) => a + Math.random() * (b - a);
  const RX = 8, RY = 5.2, RZ = 13; // semieixos (unidades do mundo): cobre a nave com folga, alongada no sentido da viagem
  const VS = `varying vec3 vN,vV,vP;varying float vZ;uniform float uT,uTrem;
void main(){vZ=position.z;vP=position;vec3 p=position;p*=1.+uTrem*.06*sin(uT*37.+position.z*9.+position.x*7.);
vec4 mv=modelViewMatrix*vec4(p,1.);vN=normalize(normalMatrix*normal);vV=normalize(-mv.xyz);gl_Position=projectionMatrix*mv;}`;
  // A CASCA NASCE DAS PEÇAS: só existe numa cinta em volta do anel de emissores e cresce para o nariz e a cauda
  // (uForma 0→1), com uma frente de energia avançando, pontos quentes em cada peça (uNos) e filamentos de luz
  // correndo das peças para os polos.
  const FS = `varying vec3 vN,vV,vP;varying float vZ;uniform float uEs,uA,uT,uV,uForma,uNosA,uFase;uniform vec3 uNos[12];
void main(){float f=1.-abs(dot(vN,vV));f=pow(f,3.4);
float fr=smoothstep(.3,-.9,vZ); // z<0 é a frente (nariz): azulada; a traseira puxa para o violeta escuro
vec3 c=mix(vec3(.55,.3,.75),vec3(.6,.82,1.),fr);c=mix(c,mix(vec3(.85,.3,.08),vec3(1.,.72,.32),fr),uEs);
float onda=.5+.5*sin(vZ*9.-uT*(6.+uV*10.));
float lim=uForma*1.3,az=abs(vP.z);
float cinta=smoothstep(lim,lim-.25,az);
float frente=exp(-pow((az-lim+.12)/.07,2.))*smoothstep(.0,.05,uForma)*(1.-smoothstep(.9,1.,uForma));
float ang=atan(vP.y,vP.x);
float fil=pow(max(0.,cos(ang*12.-uFase)),30.)*cinta*(.35+.65*pow(.5+.5*sin(az*18.-uT*14.),3.));
float hot=0.;for(int i=0;i<12;i++){vec3 d=vP-uNos[i];hot+=exp(-dot(d,d)*90.);}
float a=uA*(f*(.55+.45*onda)*.42*cinta+fil*.22);
gl_FragColor=vec4(c*a+vec3(.72,.88,1.)*(hot*uNosA*.55+frente*uNosA*.35),1.);}`;
  const gEsf = new THREE.SphereGeometry(1, 48, 24);
  // textura de brilho redondo (jatos, faíscas) e de anel (onda de choque)
  const tx = (fn) => { const cv = document.createElement('canvas'); cv.width = cv.height = 64; fn(cv.getContext('2d')); return new THREE.CanvasTexture(cv); };
  const texBrilho = tx(c => { const g = c.createRadialGradient(32, 32, 0, 32, 32, 32); g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(.35, 'rgba(170,210,255,.55)'); g.addColorStop(1, 'rgba(120,170,255,0)'); c.fillStyle = g; c.fillRect(0, 0, 64, 64); });
  const texAnel = tx(c => { const g = c.createRadialGradient(32, 32, 10, 32, 32, 32); g.addColorStop(0, 'rgba(255,255,255,0)'); g.addColorStop(.6, 'rgba(160,200,255,.25)'); g.addColorStop(.82, 'rgba(235,245,255,1)'); g.addColorStop(1, 'rgba(255,255,255,0)'); c.fillStyle = g; c.fillRect(0, 0, 64, 64); });
  const sprite = (tex, cor) => { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, color: cor || 0xffffff, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false })); s.visible = false; s.frustumCulled = false; scene.add(s); return s; };
  // emissor: cápsula curta de metal com miolo que acende
  const gPeca = new THREE.CylinderGeometry(.16, .22, .85, 10); gPeca.rotateX(Math.PI / 2);
  const gMiolo = new THREE.SphereGeometry(.13, 10, 8);
  // chama do propulsor: cone com a base no bocal (z=0) e a ponta em +z (para trás da peça)
  const gChamaP = new THREE.ConeGeometry(.14, 1, 8, 1, true); gChamaP.translate(0, .5, 0); gChamaP.rotateX(Math.PI / 2);
  const matPeca = (typeof Reflexo !== 'undefined' ? Reflexo.usar : m => m)(new THREE.MeshStandardMaterial({ color: 0x8d97a8, metalness: .85, roughness: .3 }), .6);

  // ---------- efeitos soltos no mundo ----------
  const ondas = Array.from({ length: 4 }, () => ({ sp: sprite(texAnel), t: 0, p: V(), d: V(), tam: 1, dur: .9 }));
  function onda(p, dir, tam = 1, dur = .9) { const o = ondas.find(x => x.t <= 0) || ondas[0]; o.t = 1; o.p.copy(p); o.d.copy(dir); o.tam = tam; o.dur = dur; }
  // risco de luz: cilindro fino e aditivo que some do rabo para a ponta
  const gRisco = new THREE.CylinderGeometry(1, 1, 1, 6, 1, true); gRisco.translate(0, .5, 0);
  const riscos = Array.from({ length: 4 }, () => {
    const m = new THREE.Mesh(gRisco, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false, side: THREE.DoubleSide,
      uniforms: { uA: { value: 0 }, uC: { value: new THREE.Color() } },
      vertexShader: 'varying float vY;void main(){vY=position.y;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader: 'uniform float uA;uniform vec3 uC;varying float vY;void main(){float a=uA*smoothstep(0.,1.,vY)*smoothstep(1.,.92,vY);gl_FragColor=vec4(mix(uC,vec3(1.),.45)*a,1.);}' }));
    m.visible = false; m.frustumCulled = false; scene.add(m); return { m, t: 0, dur: 1 };
  });
  const Yup = new THREE.Vector3(0, 1, 0), tA = V();
  function risco(a, b, cor, dur = .9, larg = 2.5) {
    const r = riscos.find(x => x.t <= 0) || riscos[0]; tA.copy(b).sub(a); const L = tA.length(); if (L < 1) return;
    r.m.position.copy(a); r.m.quaternion.setFromUnitVectors(Yup, tA.multiplyScalar(1 / L)); r.m.scale.set(larg, L, larg);
    r.m.material.uniforms.uC.value.set(cor || 0xa9c8ff); r.t = 1; r.dur = dur;
  }
  function efeitos(dt, cam) {
    for (const o of ondas) {
      if (o.t <= 0) { o.sp.visible = false; continue; }
      o.t = Math.max(0, o.t - dt / o.dur); const k = 1 - o.t;
      o.sp.position.copy(o.p).addScaledVector(o.d, (40 + 260 * k) * o.tam); o.sp.scale.setScalar((20 + 520 * k) * o.tam);
      o.sp.material.opacity = o.t * o.t; o.sp.visible = true;
    }
    for (const r of riscos) {
      if (r.t <= 0) { r.m.visible = false; continue; }
      r.t = Math.max(0, r.t - dt / r.dur); r.m.material.uniforms.uA.value = r.t * r.t * .9; r.m.visible = true;
    }
  }

  // ---------- uma bolha com seus emissores ----------
  // 4 emissores saem do casco; no meio do caminho cada um SE DIVIDE em 3 (12 peças), que se espalham num anel em
  // volta da nave e ficam GIRANDO ao redor dela. A casca nasce desse anel. Na volta, as 3 partes se juntam de novo
  // e o emissor inteiro encaixa no casco.
  // o: { esc (tamanho), lente (só a do jogador), som(tipo, v) chamado ao encaixar }
  function criar(o = {}) {
    const esc = o.esc || 1, N = 12, RAD = Math.PI / 180;
    const mat = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, fog: false,
      uniforms: { uEs: { value: 0 }, uA: { value: 0 }, uT: { value: 0 }, uV: { value: 0 }, uTrem: { value: 0 }, uForma: { value: 0 }, uNosA: { value: 0 }, uFase: { value: 0 }, uNos: { value: Array.from({ length: N }, () => V().set(9, 9, 9)) } },
      vertexShader: VS, fragmentShader: FS });
    if (o.ambar) mat.uniforms.uEs.value = 1;
    const malha = new THREE.Mesh(gEsf, mat); malha.frustumCulled = false; malha.visible = false; malha.renderOrder = 5; scene.add(malha);
    // vagas no casco (locais, nariz em -z), ponto onde cada emissor se divide, e ângulo de cada peça no anel
    const SLOT = [V().set(-.5, .5, .9), V().set(.5, .5, .9), V().set(-.5, -.45, .9), V().set(.5, -.45, .9)];
    const SPLIT = [V().set(-3.2, 2.2, .4), V().set(3.2, 2.2, .4), V().set(-3.2, -2.2, .4), V().set(3.2, -2.2, .4)];
    const BASE = [135, 45, 225, 315];
    const pecas = [];
    for (let m = 0; m < 4; m++) for (let j = 0; j < 3; j++) {
      const g = new THREE.Group(), corpo = new THREE.Mesh(gPeca, matPeca), mio = new THREE.Mesh(gMiolo, new THREE.MeshBasicMaterial({ color: 0x9fd0ff, transparent: true, fog: false }));
      mio.position.z = -.42; g.add(corpo, mio); if (o.ambar) mio.material.color.set(0xffb455); g.visible = false; scene.add(g);
      // propulsor de verdade: chama saindo do bocal traseiro + brilho no bocal (filhos da peça: viram junto com ela)
      const chama = new THREE.Mesh(gChamaP, new THREE.MeshBasicMaterial({ color: 0x9cc8ff, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, fog: false, side: THREE.DoubleSide }));
      chama.position.z = .43; chama.visible = false; g.add(chama);
      const jato = new THREE.Sprite(new THREE.SpriteMaterial({ map: texBrilho, color: 0xbfe0ff, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false }));
      if (o.ambar) { chama.material.color.set(0xffa040); jato.material.color.set(0xffc070); }
      jato.position.z = .45; jato.visible = false; g.add(jato);
      pecas.push({ g, mio, jato, chama, ori: new THREE.Quaternion(), accL: V(), oriOk: false, m, j, ang0: (BASE[m] + (j - 1) * 30) * RAD, L: SLOT[m].clone(), VL: V(), fase: 'slot', tF: 0, tSep: 0, atraso: 0, k: 30, z: .6, k2: 30, z2: .6, ax: V(1, 0, 0), w: 0, rot: new THREE.Quaternion(), dentro: true, acc: 0 });
    }
    const ANEL = pecas.map((p, i) => i).sort((x, y) => ((pecas[x].ang0 + 6.2832) % 6.2832) - ((pecas[y].ang0 + 6.2832) % 6.2832));
    // anel de energia ligando as peças vizinhas, seguindo a curva da bolha (não mais um quadrado)
    const NS = 6;
    const arcGeo = new THREE.BufferGeometry(); arcGeo.setAttribute('position', new THREE.BufferAttribute(new Float64Array(N * NS * 2 * 3), 3));
    const arcMat = new THREE.LineBasicMaterial({ color: o.ambar ? 0xffb860 : 0xa9d4ff, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, fog: false });
    const arcos = new THREE.LineSegments(arcGeo, arcMat); arcos.frustumCulled = false; arcos.visible = false; scene.add(arcos);
    const faisca = sprite(texBrilho, 0xffffff); let faiscaT = 0;
    let a = 0, estouro = 0, modo = 'parado', tAbrir = 0, forma = 0, giro = 0, extra = 0, pronta = false, sumida = false;
    const qPrev = new THREE.Quaternion(), qInv = new THREE.Quaternion(), T = V(), d = V(), pv = V(), pr = V(), mid = V(), ultP = V();
    let iniQ = false; const posAnt = V(), velAnt = V(), velN = V(), aNave = V(); let iniP = false;
    const qT = new THREE.Quaternion(), Zm = new THREE.Vector3(0, 0, -1), dirA = V();
    const SG = o.giro || 1; // campo de proteção: gira ao contrário, num anel horizontal (em volta da nave, como um halo) e com as peças acesas
    const destDe = (p, t, out) => { const an = p.ang0 + giro, r = .97 + .02 * Math.sin(t * 3 + p.ang0 * 3); return o.plano ? out.set(RX * r * Math.cos(an), .5 * Math.sin(t * 2 + p.ang0 * 2), RZ * r * Math.sin(an)) : out.set(RX * r * Math.cos(an), RY * r * Math.sin(an), .25 * Math.sin(t * 2 + p.ang0 * 2)); };
    function abrir() {
      modo = 'abrir'; tAbrir = 0; sumida = false;
      const ordem = [0, 1, 2, 3].sort(() => Math.random() - .5);
      ordem.forEach((m, n) => {
        const atr = n * rnd(.04, .12) + rnd(0, .06), k = rnd(30, 55), z = rnd(.45, .8), tSep = rnd(.25, .45);
        d.copy(SLOT[m]).setZ(0).normalize().multiplyScalar(rnd(5, 9)).add(T.set(rnd(-2.5, 2.5), rnd(-2, 2), rnd(-4, 3))); // impulso: cada vez um caminho
        for (const p of pecas) if (p.m === m) {
          p.fase = 'junta'; p.tF = 0; p.tSep = tSep; p.atraso = atr; p.k = k; p.z = z;
          p.k2 = rnd(18, 42); p.z2 = rnd(.35, .8); // depois de dividir, cada parte tem sua própria mola: umas chegam secas, outras balançam
          if (p.dentro) p.VL.copy(d).add(T.set(rnd(-.3, .3), rnd(-.3, .3), rnd(-.3, .3)));
          p.ax.set(rnd(-1, 1), rnd(-1, 1), rnd(-1, 1)).normalize(); p.w = rnd(-7, 7);
        }
      });
    }
    function fechar(atrasoExtra) {
      modo = 'fechar';
      const ordem = [0, 1, 2, 3].sort(() => Math.random() - .5);
      ordem.forEach((m, n) => {
        const atr = atrasoExtra + n * rnd(.05, .16), k = rnd(16, 30), z = rnd(.8, 1), tSep = rnd(.4, .6);
        for (const p of pecas) if (p.m === m && !p.dentro) { p.fase = 'volta'; p.tF = 0; p.tSep = tSep + rnd(0, .08); p.atraso = atr; p.k = k; p.z = z; p.k2 = rnd(24, 40); p.z2 = rnd(.7, .95); }
      });
    }
    // s: { dt, t, pos, q, nose, carga (<0 sem carga), hiper, frac, fp, cam }
    function atualizar(s) {
      const dt = Math.min(.05, s.dt); if (dt <= 0) return;
      mat.uniforms.uT.value = s.t;
      const quer = s.hiper || s.carga > 0;
      if (quer && (modo === 'parado' || modo === 'fechar')) abrir();
      else if (!quer && (modo === 'abrir' || modo === 'aberto')) { fechar(extra); extra = 0; }
      if (!iniQ) { qPrev.copy(s.q); iniQ = true; }
      qInv.copy(s.q).invert();
      // aceleração da nave (no referencial dela): fora da dobra as peças SENTEM o empurrão e ficam para trás;
      // dentro da bolha não há força G (a bolha move o espaço), então nada empurra
      if (!iniP) { posAnt.copy(s.pos); iniP = true; }
      velN.copy(s.pos).sub(posAnt).multiplyScalar(1 / dt); posAnt.copy(s.pos);
      aNave.copy(velN).sub(velAnt).multiplyScalar(1 / dt); velAnt.copy(velN);
      if (s.hiper || aNave.lengthSq() > 1e8) aNave.set(0, 0, 0); else { aNave.applyQuaternion(qInv); if (aNave.length() > 30) aNave.setLength(30); }
      tAbrir += dt; giro += SG * dt * (modo === 'aberto' ? .55 + .5 * (s.frac || 0) : modo === 'abrir' ? .3 : .15); // o anel de peças gira em volta da nave
      let noLugar = 0, guardadas = 0; const nos = mat.uniforms.uNos.value;
      for (let i = 0; i < N; i++) {
        const p = pecas[i]; nos[i].set(9, 9, 9);
        if (sumida || (p.dentro && p.fase === 'slot')) { p.g.visible = false; p.oriOk = false; if (!sumida) guardadas++; continue; }
        p.atraso -= dt;
        if (p.dentro && p.atraso > 0) { p.g.visible = false; continue; } // ainda na vaga, esperando a vez
        p.dentro = false;
        // INÉRCIA de rotação: a peça mantém a direção no mundo quando a nave vira (a mola puxa de volta)
        p.L.applyQuaternion(qPrev).applyQuaternion(qInv); p.VL.applyQuaternion(qPrev).applyQuaternion(qInv);
        if (p.atraso <= 0) p.tF += dt;
        // alvo: saindo → ponto de divisão → seu lugar no anel · voltando → junta as 3 partes → vaga no casco
        let k = p.k, z = p.z;
        if (p.fase === 'junta' && p.tF >= p.tSep) p.fase = 'dest';
        if (p.fase === 'volta' && p.tF >= p.tSep) p.fase = 'slot';
        if (p.fase === 'junta' || p.fase === 'volta') T.copy(SPLIT[p.m]).add(d.set((p.j - 1) * .18, 0, 0));
        else if (p.fase === 'dest') { destDe(p, s.t, T); k = p.k2; z = p.z2; }
        else { T.copy(SLOT[p.m]); k = p.k2; z = p.z2; }
        p.acc = 0;
        p.VL.addScaledVector(aNave, -dt * .35); // inércia linear: a nave acelera, a peça fica para trás
        if (p.atraso > 0) { p.VL.multiplyScalar(Math.exp(-3 * dt)); p.L.addScaledVector(p.VL, dt); }
        else for (let n = 0; n < 2; n++) { // o PROPULSOR da peça faz a força da mola amortecida (2 subpassos)
          const h = dt / 2, c = 2 * z * Math.sqrt(k);
          d.copy(T).sub(p.L).multiplyScalar(k).addScaledVector(p.VL, -c); p.acc = Math.max(p.acc, d.length()); p.accL.copy(d);
          p.VL.addScaledVector(d, h); p.L.addScaledVector(p.VL, h);
        }
        const dist = p.L.distanceTo(T), vel = p.VL.length();
        if (p.fase === 'dest' && dist < 1.2) noLugar++;
        if (p.fase === 'slot' && dist < .14 && vel < 2.5) { // ENCAIXOU
          p.dentro = true; p.L.copy(SLOT[p.m]); p.VL.set(0, 0, 0); p.g.visible = false;
          if (p.j === 1) { faisca.position.copy(SLOT[p.m]).multiplyScalar(esc).applyQuaternion(s.q).add(s.pos); faiscaT = 1; if (o.som) o.som('encaixe', 1); }
          guardadas++; continue;
        }
        // mundo: posição, giro próprio (some ao chegar perto da vaga) e tamanho (sai/entra "de dentro" do casco)
        const sc = Utils.clamp(p.L.distanceTo(SLOT[p.m]) / 1.1, .3, 1) * .62;
        p.g.visible = true; p.g.position.copy(p.L).multiplyScalar(esc).applyQuaternion(s.q).add(s.pos); p.g.scale.setScalar(sc * esc);
        // orientação: com empuxo forte a peça APONTA o nariz para onde acelera (o bocal fica do lado oposto);
        // parada no anel, gira devagar sobre si mesma
        const jt = Utils.clamp(p.acc / 70, 0, 1);
        p.rot.setFromAxisAngle(p.ax, p.w * tAbrir * (p.fase === 'slot' ? Utils.clamp(dist / 2, 0, 1) : p.fase === 'dest' ? .35 : 1));
        let jt2 = jt;
        if (o.ativas && p.fase === 'dest') { // peça do campo de proteção: nariz na direção da órbita, propulsor aceso
          const an = p.ang0 + giro; dirA.set(-RX * Math.sin(an), 0, RZ * Math.cos(an)).multiplyScalar(SG).normalize(); qT.setFromUnitVectors(Zm, dirA); jt2 = .62;
        } else if (jt > .12) { dirA.copy(p.accL).normalize(); qT.setFromUnitVectors(Zm, dirA); } else qT.copy(p.rot);
        if (!p.oriOk) { p.ori.copy(qT); p.oriOk = true; } else p.ori.slerp(qT, Math.min(1, (jt2 > .12 ? 10 : 3) * dt));
        p.g.quaternion.copy(s.q).multiply(p.ori);
        p.mio.material.opacity = .35 + .65 * forma;
        // chama: comprimento e brilho seguem o empuxo, com tremulação
        const fl = jt2 * (.75 + .25 * Math.sin(s.t * 60 + i * 2.3));
        p.chama.visible = p.jato.visible = jt2 > .04;
        if (p.chama.visible) { p.chama.scale.set(1, 1, .3 + 2.6 * fl); p.chama.material.opacity = .85 * fl; p.jato.scale.setScalar(.5 + .9 * fl); p.jato.material.opacity = fl; }
        if (p.fase === 'dest') nos[i].set(p.L.x / RX, p.L.y / RY, p.L.z / RZ); // ponto quente na casca, onde a peça está
      }
      qPrev.copy(s.q);
      if (modo === 'abrir' && !sumida && (noLugar === N || tAbrir > 2.2)) modo = 'aberto';
      if (modo === 'fechar' && (guardadas === N || sumida)) modo = 'parado';
      pronta = modo === 'aberto' || (modo === 'abrir' && noLugar === N);
      // a casca cresce a partir das peças: avança conforme elas chegam ao anel
      forma += ((sumida ? 0 : (modo === 'aberto' ? 1 : modo === 'abrir' ? noLugar / N : 0)) - forma) * Math.min(1, (modo === 'fechar' ? 3 : 2.2) * dt);
      let alvo = 0, trem = 0;
      if (s.hiper) { alvo = .55 + .35 * s.frac; trem = Math.max(0, 1 - a * 2) * .5; }
      else if (s.carga > 0) { alvo = .6 * (.75 + .25 * Math.sin(s.t * 31) * Math.sin(s.t * 13)); trem = 1; } // formando: tremula
      if (estouro > 0) { // saída: a casca se expande e some
        estouro = Math.max(0, estouro - dt / .55); const k = 1 - estouro;
        malha.scale.set(RX * (1 + 2.5 * k), RY * (1 + 2.5 * k), RZ * (1 + 1.5 * k)).multiplyScalar(esc); a = .9 * estouro;
      } else {
        a += (alvo - a) * Math.min(1, (alvo > a ? 4 : 8) * dt);
        malha.scale.set(RX * esc, RY * esc, RZ * esc);
      }
      if (sumida) a = 0;
      const nosA = sumida ? 0 : Math.max(forma, modo === 'abrir' ? noLugar / N : 0) * (estouro > 0 ? estouro : 1);
      malha.visible = a > .01 || nosA > .02;
      if (malha.visible || estouro > 0) { malha.position.copy(s.pos); /* centrada na nave */ malha.quaternion.copy(s.q); }
      const un = mat.uniforms;
      un.uA.value = a * (s.fp ? .45 : 1); un.uV.value = s.frac || 0; un.uTrem.value = trem;
      un.uForma.value = estouro > 0 ? 1 : forma; un.uNosA.value = nosA * (s.fp ? .5 : 1); un.uFase.value = 12 * (giro + 15 * RAD);
      // anel de energia: liga peças vizinhas pela curva da bolha, com tremor elétrico
      const fa = (sumida ? 0 : forma) * (estouro > 0 ? estouro : 1);
      arcos.visible = fa > .03 && !s.fp;
      if (arcos.visible) {
        const P = arcGeo.attributes.position; let n = 0;
        for (let q = 0; q < N; q++) {
          const A = pecas[ANEL[q]].L, B = pecas[ANEL[(q + 1) % N]].L;
          for (let k = 0; k <= NS; k++) {
            mid.copy(A).lerp(B, k / NS); const e = Math.hypot(mid.x / RX, mid.y / RY);
            if (e > .2 && !o.plano) { mid.x *= .97 / e; mid.y *= .97 / e; } // puxa para a curva da bolha
            if (k > 0 && k < NS) mid.add(d.set(rnd(-.12, .12), rnd(-.12, .12), rnd(-.12, .12)));
            mid.multiplyScalar(esc).applyQuaternion(s.q).add(s.pos);
            if (k > 0) { P.setXYZ(n++, ultP.x, ultP.y, ultP.z); P.setXYZ(n++, mid.x, mid.y, mid.z); }
            ultP.copy(mid);
          }
        }
        P.needsUpdate = true; arcMat.opacity = .45 * fa * (.7 + .3 * Math.random());
      }
      if (faiscaT > 0) { faiscaT = Math.max(0, faiscaT - dt / .25); faisca.visible = true; faisca.scale.setScalar((.4 + 1.2 * (1 - faiscaT)) * esc); faisca.material.opacity = faiscaT; } else faisca.visible = false;
      // lente (só tem efeito com o Brilho ligado): centro e raio da bolha na tela
      if (o.lente && Brilho.ligado && s.cam) {
        const forca = s.hiper && !s.fp ? a : 0;
        if (forca > .02) {
          pv.copy(malha.position).project(s.cam);
          pr.set(RX * esc, 0, 0).applyQuaternion(s.cam.quaternion).add(malha.position).project(s.cam);
          const raio = Math.hypot((pr.x - pv.x) * s.cam.aspect, pr.y - pv.y) * .5;
          Brilho.lente(pv.x * .5 + .5, pv.y * .5 + .5, pv.z < 1 ? raio : 0, forca);
        } else Brilho.lente(0, 0, 0, 0);
      }
    }
    return {
      atualizar,
      // saída da dobra: estoura a bolha, solta a onda de choque à frente e as peças voltam (um pouco depois)
      estourar(nose, pos) { estouro = 1; extra = .3; if (pos) onda(pos, nose, esc); },
      // chegada vista de fora: aparece já aberta e estoura em seguida
      chegar(nose, pos) { sumida = false; for (const p of pecas) { destDe(p, 0, p.L); p.VL.set(0, 0, 0); p.fase = 'dest'; p.tF = 0; p.dentro = false; p.atraso = 0; p.k2 = 30; p.z2 = .6; p.ax.set(rnd(-1, 1), rnd(-1, 1), rnd(-1, 1)).normalize(); p.w = rnd(-4, 4); } modo = 'aberto'; forma = 1; a = .8; this.estourar(nose, pos); },
      // partida vista de fora: a nave (com as peças) sai de cena num risco
      sumir() { sumida = true; a = 0; for (const p of pecas) { p.dentro = true; p.fase = 'slot'; p.L.copy(SLOT[p.m]); p.VL.set(0, 0, 0); } modo = 'parado'; forma = 0; arcos.visible = false; malha.visible = false; },
      escudo(k) { mat.uniforms.uEs.value += (k - mat.uniforms.uEs.value) * .15; },
      get alfa() { return a; }, get pronta() { return pronta; }, get forma() { return forma; },
      get ocioso() { return modo === 'parado' && a < .01 && estouro <= 0 && faiscaT <= 0; },
      get modo() { return modo; },
      esconder() { malha.visible = arcos.visible = faisca.visible = false; for (const p of pecas) p.g.visible = false; },
    };
  }
  const Za = new THREE.Vector3(0, 0, 1);

  // a bolha do jogador
  const eu = criar({ lente: true, som: (tipo, v) => AudioFX.encaixe && AudioFX.encaixe(v, true) });
  return {
    criar, onda, risco,
    atualizar(s) { efeitos(s.dt, s.cam); eu.atualizar(s); },
    estourar(nose, pos) { eu.estourar(nose, pos); },
    escudo(k) { eu.escudo(k); },
    get alfa() { return eu.alfa; }, get pronta() { return eu.pronta; }, get forma() { return eu.forma; }, get modo() { return eu.modo; },
  };
})();

return Bolha;
}
export function criaFenomenos(THREE, Cena, Utils, Cosmos, Espaco, AudioFX, Boosts, Feedback, Faiscas) {

/* ============================================================
   MÓDULO: Fenômenos — buraco de minhoca, bolsões de universo, estilingue gravitacional,
   vento solar, cinturões de radiação, cometas, campo de asteroides, dilatação do tempo e
   eventos cósmicos curtos.
   Tudo é escalar/barato (sem n-corpos): distâncias aos centros, esferas de colisão e poucos
   objetos reaproveitados. Os eventos têm duração fixa + tempo de espera para poupar o celular.
   O jogo chama Fenomenos.atualizar() uma vez por quadro e lê o objeto de efeitos devolvido.
   ============================================================ */
const Fenomenos = (() => {
  const { scene, cam } = Cena, coarse = Cena.lite; // lite: celular ou gráfico Desempenho
  const V = () => new THREE.Vector3();
  const rnd = (a, b) => a + Math.random() * (b - a), pick = a => a[Math.floor(Math.random() * a.length)];
  const { clamp, suave } = Utils;
  const CE = Cosmos.CENTRO, solPos = Espaco.solPos, RSOL = Espaco.RSOL, D2R = Math.PI / 180;
  const grupo = new THREE.Group(); scene.add(grupo);
  const qInv = new THREE.Quaternion(), tA = V(), tB = V(), tC = V(), tD = V(), ax = V(), qT = new THREE.Quaternion(), qU = new THREE.Quaternion();

  // ---------------- efeitos devolvidos ao jogo ----------------
  // grav/arrasto/aneis/dil persistem (valem até mudarem); o resto é zerado todo quadro.
  const fx = {
    grav: 1, arrasto: 1, aneis: 1, dil: 1, esticar: 0,
    speedAdd: 0, speedMul: 1, push: V(), giro: null, salto: false, dano: 0, perdeCombo: false, drena: false, bonus: null,
    _giro: new THREE.Quaternion(),
  };
  const somaGiro = q => { if (fx.giro) fx.giro.premultiply(q); else fx.giro = fx._giro.copy(q); };

  // ---------------- HUD e sobreposições ----------------
  const hud = document.createElement('div'); hud.id = 'fen'; document.body.appendChild(hud);
  const chip = cls => { const d = document.createElement('div'); d.className = 'fchip ' + cls; hud.appendChild(d); return d; };
  const chUni = chip('uni'), chEvt = chip('evt'), chCin = chip('cin'), chDil = chip('dil');
  function setChip(el, txt, cor) {
    if (!txt) { if (el._t) { el._t = ''; el.style.display = 'none'; } return; }
    if (el._t !== txt) { el._t = txt; el.textContent = txt; el.style.display = 'block'; }
    if (cor && el._c !== cor) { el._c = cor; el.style.borderColor = cor; el.style.color = cor; }
  }
  const ov = (css, z) => { const d = document.createElement('div'); d.style.cssText = 'position:fixed;inset:0;pointer-events:none;opacity:0;z-index:' + z + ';' + css; document.body.appendChild(d); return d; };
  const ovFlash = ov('background:#fff', 7), ovTint = ov('mix-blend-mode:soft-light', 1), ovVento = ov('', 2);
  ovVento.innerHTML = '<div style="position:absolute;inset:0;background:radial-gradient(ellipse at center,transparent 48%,rgba(255,140,40,.65) 150%)"></div>' +
    '<div style="position:absolute;left:0;top:10%;bottom:10%;width:16%;background:linear-gradient(90deg,#ffb050cc,transparent);opacity:0"></div>' +
    '<div style="position:absolute;right:0;top:10%;bottom:10%;width:16%;background:linear-gradient(270deg,#ffb050cc,transparent);opacity:0"></div>';
  const ventoL = ovVento.children[1], ventoR = ovVento.children[2];
  const piscaTela = (dur, pico = .95) => { try { ovFlash.animate([{ opacity: 0 }, { opacity: pico, offset: .25 }, { opacity: 0 }], { duration: dur, easing: 'ease-out' }); } catch (_) {} };
  const sobeTela = dur => { try { ovFlash.getAnimations().forEach(a => a.cancel()); ovFlash.style.opacity = 0; ovFlash.animate([{ opacity: 0 }, { opacity: .95 }], { duration: dur, easing: 'ease-in', fill: 'forwards' }).onfinish = () => { }; } catch (_) { } };
  const desceTela = dur => { try { ovFlash.getAnimations().forEach(a => a.cancel()); ovFlash.animate([{ opacity: .95 }, { opacity: 0 }], { duration: dur, easing: 'ease-out' }); } catch (_) { } };

  function glowTex(cor) {
    const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d'), r = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(.25, cor); r.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = r; g.fillRect(0, 0, 64, 64);
    return new THREE.CanvasTexture(c);
  }
  const texPonto = glowTex('rgba(255,255,255,.55)');

  // ---------------- estado ----------------
  const S = {
    uni: null, uniT: 0,
    wh: null, whCd: rnd(12, 22), trans: 0, transTipo: '',
    storm: 0, evt: '', evtT: 0, evtCd: rnd(30, 55),
    sl: { on: false, ganho: 0, fora: 0, nome: '', ouviu: false },
    dil: 1, venA: 0, venSin: 0,
    cinHit: 0, cinRuido: 0, cinNome: '',
    colCd: 0, cometaCd: 0,
    tVivo: 0,
  };

  // ============ BURACO DE MINHOCA ============
  const whMat = new THREE.ShaderMaterial({
    uniforms: { uT: { value: 0 }, uA: { value: 1 } }, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, fog: false,
    vertexShader: 'varying vec2 vUv;void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);}',
    fragmentShader: 'varying vec2 vUv;uniform float uT,uA;void main(){vec2 p=vUv*2.0-1.0;float r=length(p);if(r>1.0)discard;float a=atan(p.y,p.x);' +
      'float tw=uT*1.6+(1.0-r)*7.0;vec2 q=vec2(cos(a+tw),sin(a+tw))*pow(r,.55);' + // distorção simples do "fundo": torção que cresce para o centro
      'float s=fract(sin(dot(floor(q*9.0),vec2(12.9898,78.233)))*43758.5453);float star=smoothstep(.92,1.0,s);' +
      'float band=.5+.5*sin(a*3.0+tw*1.7+r*14.0);float core=smoothstep(.0,.55,r);' +
      'float rim=smoothstep(.62,.9,r)*(1.0-smoothstep(.94,1.0,r));' +
      'vec3 c=mix(vec3(.45,.2,1.0),vec3(.2,.9,1.0),band)*(rim*1.6+(1.0-core)*.3+.12);c+=vec3(star)*(1.0-core)*.9;' +
      'float al=(rim*.85+(1.0-core)*.6+.15*band*core)*(1.0-smoothstep(.96,1.0,r))*uA;gl_FragColor=vec4(c,al);}',
  });
  const whDisco = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), whMat), whHalo = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex('rgba(140,90,255,.8)'), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false }));
  const whGrp = new THREE.Group(); whGrp.add(whHalo, whDisco); whGrp.visible = false; grupo.add(whGrp);
  const NWP = coarse ? 28 : 44, wpPos = new Float64Array(NWP * 3), wpCor = new Float64Array(NWP * 3), wpSeed = [];
  for (let i = 0; i < NWP; i++) wpSeed.push({ a: Math.random() * 6.283, f: Math.random(), v: rnd(.35, .8), o: rnd(-.12, .12) });
  const wpG = new THREE.BufferGeometry(); wpG.setAttribute('position', new THREE.BufferAttribute(wpPos, 3)); wpG.setAttribute('color', new THREE.BufferAttribute(wpCor, 3));
  const wpPts = new THREE.Points(wpG, new THREE.PointsMaterial({ size: coarse ? 3.4 : 3, map: texPonto, vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }));
  wpPts.frustumCulled = false; wpPts.visible = false; grupo.add(wpPts);
  const dirU = V(), dirV = V();

  function criaWormhole(centro, R, dirNormal, vida) {
    S.wh = { p: centro.clone(), R, n: dirNormal.clone().normalize(), vida, t: 0, abre: 0 };
    whGrp.position.copy(S.wh.p);
    whGrp.quaternion.setFromUnitVectors(tA.set(0, 0, 1), S.wh.n);
    whGrp.visible = wpPts.visible = true;
    AudioFX.wormhole && AudioFX.wormhole('surge');
    Boosts.mostrar('buraco de minhoca à frente');
  }
  function fechaWormhole() { S.wh = null; whGrp.visible = wpPts.visible = false; }

  function atualizaWormhole(dt, t, s) {
    const w = S.wh; if (!w) return;
    w.t += dt; w.abre = Math.min(1, w.abre + dt / .9);
    const resto = w.vida - w.t, fecha = clamp(resto / 1.6, 0, 1), esc = w.R * w.abre * fecha * (1 + .035 * Math.sin(t * .006));
    whGrp.scale.setScalar(Math.max(esc, 1e-3)); whHalo.scale.set(3.4, 3.4, 1); whMat.uniforms.uT.value = t * .001;
    // poucas partículas direcionais: espiralam para dentro do disco
    dirU.set(1, 0, 0).applyQuaternion(whGrp.quaternion); dirV.set(0, 1, 0).applyQuaternion(whGrp.quaternion);
    for (let i = 0; i < NWP; i++) {
      const o = wpSeed[i]; o.f -= dt * o.v; if (o.f <= 0) { o.f += 1; o.a = Math.random() * 6.283; }
      const rho = (.15 + o.f * 1.6) * esc, a = o.a + (1 - o.f) * 2.4, k = i * 3;
      wpPos[k] = w.p.x + (dirU.x * Math.cos(a) + dirV.x * Math.sin(a)) * rho + w.n.x * o.o * esc;
      wpPos[k + 1] = w.p.y + (dirU.y * Math.cos(a) + dirV.y * Math.sin(a)) * rho + w.n.y * o.o * esc;
      wpPos[k + 2] = w.p.z + (dirU.z * Math.cos(a) + dirV.z * Math.sin(a)) * rho + w.n.z * o.o * esc;
      const br = (1 - o.f) * .9 * fecha; wpCor[k] = .55 * br + .2; wpCor[k + 1] = .45 * br + .1; wpCor[k + 2] = br + .2;
    }
    wpG.attributes.position.needsUpdate = wpG.attributes.color.needsUpdate = true;
    whMat.uniforms.uA.value = (.2 + .8 * (1 - s.dia)) ;
    const d = s.pos.distanceTo(w.p);
    if (resto <= 0 || d > Math.max(60000, w.dist0 * 3 || 0)) fechaWormhole();
  }

  // distância do ponto c ao segmento a→b
  function distSeg(a, b, c) {
    tA.copy(b).sub(a); const L2 = tA.lengthSq(), u = L2 > 1e-6 ? clamp(tB.copy(c).sub(a).dot(tA) / L2, 0, 1) : 0;
    return tB.copy(a).addScaledVector(tA, u).distanceTo(c);
  }
  // há planeta/estrela ocupando o ponto p? (folga extra para não cair dentro de um mundo)
  function livreDeCorpos(p, corpos) {
    for (const c of corpos) if (p.distanceTo(c.mesh.position) < c.R * 1.9 + 700) return false;
    return true;
  }
  const BOLSOES = [
    { nome: 'ESPELHO', regra: 'gravidade invertida: mundos empurram', grav: -1, arrasto: 1, aneis: 1, cor: '#c13bff' },
    { nome: 'PLUMA', regra: 'gravidade ¼ e quase sem arrasto', grav: .25, arrasto: .35, aneis: 1, cor: '#44ddff' },
    { nome: 'OURO', regra: 'anéis ×3, gravidade ×1,6', grav: 1.6, arrasto: 1, aneis: 3, cor: '#ffd740' },
    { nome: 'MELAÇO', regra: 'arrasto ×2,6, anéis ×2', grav: 1, arrasto: 2.6, aneis: 2, cor: '#ff8a1f' },
  ];
  function entraUniverso(def) {
    S.uni = def; S.uniT = coarse ? 60 : 75;
    fx.grav = def.grav; fx.arrasto = def.arrasto; fx.aneis = def.aneis;
    ovTint.style.background = def.cor; ovTint.style.opacity = .6;
    Boosts.mostrar('UNIVERSO ' + def.nome + ' · ' + def.regra);
    try { if (AudioFX.radioInfo().on) AudioFX.radioProcurar(1); } catch (_) { } // outra sintonia do rádio neste bolsão
  }
  function saiUniverso(msg) {
    if (!S.uni) return;
    S.uni = null; S.uniT = 0; fx.grav = fx.arrasto = fx.aneis = 1; ovTint.style.opacity = 0;
    if (msg) Boosts.mostrar(msg);
    try { if (AudioFX.radioInfo().on) AudioFX.radioProcurar(-1); } catch (_) { }
  }

  // Resolve o que a travessia faz: saída com vetor alterado, bolsão de universo, outro sistema estelar ou dano leve.
  function executaSalto(s) {
    const r = Math.random(), remotos = Cosmos.sistemas.filter(x => x.estrela);
    const tipo = r < .46 ? 'vetor' : r < .70 ? 'universo' : r < .84 && remotos.length ? 'sistema' : 'dano';
    const mult = s.hiper ? 1.7 : 1, nose = s.nose;
    let dest = null, dir = null;
    if (tipo === 'sistema') {
      const sys = pick(remotos);
      for (let k = 0; k < 10 && !dest; k++) {
        const a = Math.random() * 6.283, p = tC.set(sys.pos.x + Math.cos(a) * (sys.rEst * 2.2 + 8000), sys.pos.y + rnd(-500, 500), sys.pos.z + Math.sin(a) * (sys.rEst * 2.2 + 8000));
        if (livreDeCorpos(p, s.corpos)) dest = p.clone();
      }
      if (dest) {
        dir = tD.copy(sys.pos).sub(dest).normalize().clone(); sys.descoberto = true;
        fx.bonus = { txt: 'SISTEMA ' + sys.nome + ' · +3', n: 3 };
      }
    }
    if (!dest) { // vetor alterado: gira a proa (±25..80° de rumo, ±20° de arfagem) e salta em linha reta
      const J = (tipo === 'universo' ? rnd(4000, 10000) : tipo === 'dano' ? rnd(2500, 6000) : rnd(6000, 26000)) * mult;
      for (let k = 0; k < 10 && !dest; k++) {
        const yaw = (Math.random() < .5 ? -1 : 1) * rnd(25, 80) * D2R, pit = rnd(-20, 20) * D2R;
        const d = tD.copy(nose).applyAxisAngle(tA.set(0, 1, 0), yaw);
        ax.crossVectors(d, tA.set(0, 1, 0)); if (ax.lengthSq() > 1e-6) { ax.normalize(); d.applyAxisAngle(ax, pit); }
        d.normalize();
        const p = tC.copy(s.pos).addScaledVector(d, J * (1 - k * .08));
        if (livreDeCorpos(p, s.corpos)) { dest = p.clone(); dir = d.clone(); }
      }
      if (!dest) { dest = s.pos.clone().addScaledVector(nose, 1800); dir = nose.clone(); }
    }
    s.pos.copy(dest); fx.salto = true;
    somaGiro(qT.setFromUnitVectors(nose, dir));
    if (tipo === 'universo') entraUniverso(pick(BOLSOES));
    else if (tipo === 'sistema') Boosts.mostrar('saída em outro sistema estelar');
    else if (tipo === 'dano') { fx.dano = 2; Boosts.mostrar('travessia turbulenta'); Feedback.flash('#ff3b3b', .5); }
    else Boosts.mostrar('saída com vetor alterado');
    Feedback.tremer(1.5); Faiscas.estouro(s.pos, 30, .75, 32);
    AudioFX.wormhole && AudioFX.wormhole('sai');
    descendo = true; desceTela(700);
  }
  let descendo = false;

  function spawnWormhole(s) {
    if (s.hiper && s.speed > 1500) { // na rota de hipervelocidade: perto da linha de voo, dá para desviar ou entrar
      const dist = clamp(s.speed * 2.6, 5000, 80000), R = clamp(dist * .025, 320, 2200);
      tA.set(Math.random() - .5, Math.random() - .5, Math.random() - .5).addScaledVector(s.nose, -tA.dot(s.nose)).normalize();
      tC.copy(s.pos).addScaledVector(s.nose, dist).addScaledVector(tA, rnd(0, R * 3));
      criaWormhole(tC, R, tD.copy(s.pos).sub(tC), 40); S.wh.dist0 = dist; return true;
    }
    if (!s.hiper && s.P && s.P.nome !== 'Terra' && s.alt > s.P.R * .6 && s.alt < s.P.R * 3) { // perto de um corpo massivo
      tA.set(Math.random() - .5, Math.random() - .5, Math.random() - .5).addScaledVector(s.nose, -tA.dot(s.nose)).normalize();
      const dist = rnd(2400, 4200); tC.copy(s.pos).addScaledVector(s.nose, dist).addScaledVector(tA, rnd(-1200, 1200));
      criaWormhole(tC, rnd(260, 420), tD.copy(s.pos).sub(tC), 50); S.wh.dist0 = dist; return true;
    }
    return false;
  }

  // ============ ESTILINGUE (assistência gravitacional) ============
  function estilingue(dt, s) {
    let melhor = null, mw = 0;
    if (!s.hiper && s.speed > 110) for (const c of s.corpos) {
      if (c.sol || c.nome === 'Terra' || !c.g) continue;
      const d = s.pos.distanceTo(c.mesh.position), x = (d - c.R) / c.R; // x: altura em raios do corpo
      if (x < .12 || x > 1.6) continue;
      tA.copy(s.pos).sub(c.mesh.position).multiplyScalar(1 / d);
      const tang = 1 - Math.abs(tA.dot(s.nose)); // 1 = voando rente, 0 = mergulhando/saindo
      if (tang < .55) continue;
      const w = suave(.12, .3, x) * (1 - suave(.9, 1.6, x)) * tang * tang;
      if (w > mw) { mw = w; melhor = c; }
    }
    const sl = S.sl;
    if (melhor && mw > .12) {
      if (!sl.on) { sl.on = true; sl.ganho = 0; sl.nome = melhor.nome; AudioFX.estilingue && AudioFX.estilingue(); Boosts.mostrar('estilingue gravitacional · ' + melhor.nome); }
      const a = (16 + melhor.g * 1.6) * mw * dt; // impulso tangencial (ao longo da proa) proporcional à gravidade e à proximidade
      fx.speedAdd += a; sl.ganho += a; sl.fora = 0;
    } else if (sl.on) {
      sl.fora += dt;
      if (sl.fora > .35) { sl.on = false; if (sl.ganho > 6) Boosts.mostrar('ESTILINGUE +' + Math.round(sl.ganho * 3.6 / 1.5) + ' km/h'); }
    }
    const alvoE = sl.on && sl.fora < .2 ? clamp(.25 + sl.ganho / 90, 0, 1) : 0; // rastro esticado e campo de visão abrindo
    fx.esticar += (alvoE - fx.esticar) * Math.min(1, 4 * dt);
  }

  // ============ VENTO SOLAR + pressão de radiação ============
  const NV = coarse ? 24 : 40, vpos = new Float64Array(NV * 3), vcor = new Float64Array(NV * 3), vG = new THREE.BufferGeometry();
  for (let i = 0; i < NV; i++) vpos[i * 3 + 1] = -1e7;
  vG.setAttribute('position', new THREE.BufferAttribute(vpos, 3)); vG.setAttribute('color', new THREE.BufferAttribute(vcor, 3));
  const vPts = new THREE.Points(vG, new THREE.PointsMaterial({ size: coarse ? 3.2 : 2.6, map: texPonto, vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }));
  vPts.frustumCulled = false; vPts.visible = false; grupo.add(vPts);
  let vSpawnado = false;
  const BOX = 900;
  function ventoSolar(dt, s) {
    // estrela mais forte: o Sol ou a estrela do sistema onde você está
    let I = 0, star = solPos, d0 = RSOL * 7; // forte só na vizinhança do Sol
    { const d = s.pos.distanceTo(solPos); I = Math.pow(d0 / Math.max(d, RSOL * 1.1), 2); }
    for (const sys of Cosmos.sistemas) if (sys.estrela) { const d = s.pos.distanceTo(sys.pos), i2 = Math.pow(sys.rEst * 3.5 / Math.max(d, sys.rEst * 1.1), 2); if (i2 > I) { I = i2; star = sys.pos; } }
    I = clamp(I, 0, 1.5);
    const esp = 1 - suave(.005, .06, s.rho), st = S.storm; // só no vácuo; tempestades multiplicam
    const forca = I * esp * (s.hiper ? .35 : 1) * (1 + 2.2 * st);
    tA.copy(s.pos).sub(star).normalize(); // direção "para longe da estrela" (o vento sopra por aqui)
    const cauda = clamp(tA.dot(s.nose), -1, 1); // proa de costas para a estrela: vento de cauda; de frente: quase não empurra
    const mag = 16 * forca * (.45 + .55 * cauda);
    fx.push.copy(tA).multiplyScalar(mag);
    // feedback: vinheta/borda quente + lado de onde o vento empurra, e partículas recicladas
    const alvo = clamp((forca - .1) * .85, 0, .85);
    S.venA += (alvo - S.venA) * Math.min(1, 3 * dt);
    tB.copy(tA).applyQuaternion(qInv.copy(cam.quaternion).invert()); // vento visto da câmera
    S.venSin += ((tB.x > 0 ? 1 : -1) - S.venSin) * Math.min(1, 3 * dt);
    const o = S.venA > .03 ? S.venA : 0;
    if (ovVento._o !== o) { ovVento._o = o; ovVento.style.opacity = o; }
    const lat = S.venA > .25 ? Math.min(1, (S.venA - .25) * 1.6) : 0;
    ventoR.style.opacity = S.venSin > 0 ? lat : 0; ventoL.style.opacity = S.venSin > 0 ? 0 : lat;
    const on = S.venA > .06;
    vPts.visible = on;
    if (on) {
      const sp = 380 + 520 * forca, cp = cam.position;
      for (let i = 0; i < NV; i++) {
        const k = i * 3; let dx = vpos[k] - cp.x, dy = vpos[k + 1] - cp.y, dz = vpos[k + 2] - cp.z;
        if (!vSpawnado || dx * dx + dy * dy + dz * dz > BOX * BOX * 1.2 || vpos[k + 1] < -1e6) { // reciclada: nasce no lado de onde o vento vem
          tB.set(rnd(-1, 1), rnd(-1, 1), rnd(-1, 1)).multiplyScalar(BOX).addScaledVector(tA, -BOX * .9);
          vpos[k] = cp.x + tB.x; vpos[k + 1] = cp.y + tB.y; vpos[k + 2] = cp.z + tB.z;
        } else { vpos[k] += tA.x * sp * dt; vpos[k + 1] += tA.y * sp * dt; vpos[k + 2] += tA.z * sp * dt; }
        const br = clamp(S.venA * 1.3, 0, 1); vcor[k] = br; vcor[k + 1] = br * .62; vcor[k + 2] = br * .25;
      }
      vSpawnado = true; vG.attributes.position.needsUpdate = vG.attributes.color.needsUpdate = true;
    }
  }

  // ============ CINTURÕES DE RADIAÇÃO ============
  const CINT_DEF = [
    { nome: 'Terra', rin: 1.9, rout: 3.0, f: 0, cor: 0x6fb0ff }, // só ruído no rádio (não pune a subida inicial)
    { nome: 'Júpiter', rin: 1.5, rout: 3.4, f: 1, cor: 0xff7a3a },
    { nome: 'Saturno', rin: 1.7, rout: 3.0, f: .8, cor: 0xffd070 },
    { nome: 'Urano', rin: 1.6, rout: 2.8, f: .6, cor: 0x7fe6ff },
  ];
  let cintos = null;
  function criaCintos(corpos) {
    cintos = [];
    const geo = new THREE.SphereGeometry(1, coarse ? 16 : 22, coarse ? 10 : 14);
    for (const d of CINT_DEF) {
      const c = corpos.find(x => x.nome === d.nome); if (!c) continue;
      const mat = new THREE.ShaderMaterial({
        uniforms: { uC: { value: new THREE.Color(d.cor) }, uA: { value: .12 } }, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, fog: false,
        vertexShader: 'varying vec3 vN,vV;void main(){vec4 mv=modelViewMatrix*vec4(position,1.0);vN=normalize(normalMatrix*normal);vV=-mv.xyz;gl_Position=projectionMatrix*mv;}',
        fragmentShader: 'uniform vec3 uC;uniform float uA;varying vec3 vN,vV;void main(){float f=abs(dot(normalize(vN),normalize(vV)));gl_FragColor=vec4(uC,uA*(.22+.78*pow(1.0-f,1.5)));}',
      });
      const m = new THREE.Mesh(geo, mat); m.scale.setScalar(c.R * d.rout); m.visible = false; grupo.add(m);
      cintos.push({ d, c, m, mat });
    }
  }
  function cinturoes(dt, s) {
    if (!cintos) criaCintos(s.corpos);
    let dentro = null, wMax = 0;
    for (const b of cintos) {
      const dist = s.pos.distanceTo(b.c.mesh.position), rel = dist / b.c.R;
      b.m.visible = false; // sem casca visível: a esfera gigante parecia um segundo planeta (o efeito continua no HUD e no rádio)
      if (s.hiper || rel < b.d.rin || rel > b.d.rout) continue;
      const w = 1 - Math.abs(2 * (rel - b.d.rin) / (b.d.rout - b.d.rin) - 1); // 1 no meio da faixa
      if (w > wMax) { wMax = w; dentro = b; }
    }
    if (dentro && wMax > .15) {
      S.cinNome = dentro.d.nome; S.cinRuido -= dt; S.cinHit -= dt;
      if (S.cinRuido <= 0) { S.cinRuido = rnd(.7, 1.3); AudioFX.radioRuido && AudioFX.radioRuido(.4 + wMax * .9); }
      if (dentro.d.f > 0 && S.cinHit <= 0) { S.cinHit = 3.2 / dentro.d.f; fx.drena = true; Feedback.flash('#ff8a30', .16 + .1 * wMax); Feedback.tremer(.12); }
      return dentro.d.f > 0 ? 'RADIAÇÃO · ' + dentro.d.nome : 'RUÍDO NO RÁDIO · ' + dentro.d.nome;
    }
    S.cinHit = Math.min(S.cinHit, 1.5);
    return '';
  }

  // ============ COMETAS DE GELO (núcleo de gelo sujo, coma e DUAS caudas: íons azul reta e poeira curva) ============
  // Cruzam o sistema interno em linha reta (devagar o bastante para serem vistos e encontrados). A cauda de íons aponta
  // SEMPRE para longe do Sol; a de poeira se curva para trás da trajetória. Quanto mais perto do Sol, mais longas.
  const NT = coarse ? 26 : 44, NCOM = coarse ? 3 : 4;
  const cometas = [];
  const geoNucleo = (() => { // batata de gelo irregular (mesma malha para todos, cada um com outra escala/rotação)
    const g = new THREE.IcosahedronGeometry(1, 2), pa = g.attributes.position, v = V();
    for (let i = 0; i < pa.count; i++) { v.fromBufferAttribute(pa, i); const k = .72 + .5 * Utils.vn(v.x * 2.1 + 5, v.y * 2.1 + v.z * 1.7); v.multiplyScalar(k); v.x *= 1.35; pa.setXYZ(i, v.x, v.y, v.z); }
    g.computeVertexNormals(); return g;
  })();
  const matNucleo = new THREE.MeshLambertMaterial({ color: 0xe4f3ff, emissive: 0x1a2a3a, fog: false, transparent: true });
  const texIon = glowTex('rgba(110,190,255,.7)'), texPoeira = glowTex('rgba(255,245,225,.6)');
  function caudaPts(tex, tam) {
    const pos = new Float64Array(NT * 3), cor = new Float64Array(NT * 3), g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.BufferAttribute(cor, 3));
    const p = new THREE.Points(g, new THREE.PointsMaterial({ size: tam, map: tex, vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false, sizeAttenuation: true }));
    p.frustumCulled = false; grupo.add(p); return { p, pos, cor, g };
  }
  function novoCometa() {
    const head = new THREE.Mesh(geoNucleo, matNucleo);
    const glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex('rgba(150,220,255,.75)'), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false }));
    const ion = caudaPts(texIon, coarse ? 260 : 220), poeira = caudaPts(texPoeira, coarse ? 340 : 300);
    grupo.add(head, glow);
    const seeds = []; for (let i = 0; i < NT; i++) seeds.push({ a: Math.random() * 6.283, r: Math.random(), f: i / NT });
    const c = { head, glow, ion, poeira, seeds, p: V(), v: V(), R: 60, L: 9000, lim: 1, avisou: false };
    reiniciaCometa(c, true); return c;
  }
  function reiniciaCometa(c, inicio) {
    tA.set(rnd(-1, 1), rnd(-.2, .2), rnd(-1, 1)).normalize();
    const r0 = rnd(50000, 330000);
    c.p.copy(CE).addScaledVector(tA, r0); c.p.y += rnd(-8000, 8000);
    tB.set(rnd(-1, 1), rnd(-.15, .15), rnd(-1, 1)).multiplyScalar(r0 * .45).add(CE).sub(c.p).normalize(); // passa pelo meio do sistema interno
    c.v.copy(tB).multiplyScalar(rnd(500, 1300)); c.R = rnd(45, 95); c.lim = r0 * 1.25; c.avisou = false;
    if (inicio) c.p.addScaledVector(c.v, rnd(0, r0 / c.v.length())); // no começo do jogo já estão no meio do caminho
    c.head.rotation.set(rnd(0, 6), rnd(0, 6), 0);
  }
  function cometasAtualiza(dt, s, vis) {
    for (const c of cometas) {
      c.p.addScaledVector(c.v, dt);
      if (c.p.distanceTo(CE) > c.lim) reiniciaCometa(c);
      c.head.position.copy(c.p); c.head.scale.setScalar(c.R); c.head.rotation.y += dt * .15;
      c.glow.position.copy(c.p); c.glow.scale.setScalar(c.R * 22);
      const vis2 = vis > .02; c.head.visible = c.glow.visible = c.ion.p.visible = c.poeira.p.visible = vis2;
      if (!vis2) continue;
      matNucleo.opacity = vis; c.glow.material.opacity = .85 * vis;
      if (s.pos && !c.avisou && s.started && s.pos.distanceTo(c.p) < 4000) { c.avisou = true; Boosts.mostrar('COMETA DE GELO · cuidado com o núcleo'); }
      const dSol = c.p.distanceTo(solPos);
      c.L = clamp(9000 * Espaco.DSOL / dSol, 5000, 26000);
      c.ion.p.material.size = c.L * .06; c.poeira.p.material.size = c.L * .085; // partículas crescem com a cauda: rastro contínuo de longe
      tA.copy(c.p).sub(solPos).normalize(); // a cauda de íons aponta SEMPRE para longe do Sol
      tB.set(0, 1, 0).cross(tA); if (tB.lengthSq() < 1e-4) tB.set(1, 0, 0); tB.normalize(); tC.crossVectors(tA, tB);
      tD.copy(c.v).normalize();
      const ion = c.ion, po = c.poeira;
      for (let i = 0; i < NT; i++) {
        const o = c.seeds[i]; o.f = (o.f + dt * .1) % 1; const u = o.f, k = i * 3;
        const jit = c.R * (1.5 + u * 8) * (o.r - .5) * 2, ca = Math.cos(o.a) * jit, sa = Math.sin(o.a) * jit;
        ion.pos[k] = c.p.x + tA.x * u * c.L + tB.x * ca + tC.x * sa; // reta e fina
        ion.pos[k + 1] = c.p.y + tA.y * u * c.L + tB.y * ca + tC.y * sa;
        ion.pos[k + 2] = c.p.z + tA.z * u * c.L + tB.z * ca + tC.z * sa;
        const Lp = c.L * .7, cv = u * u * Lp * .55, j2 = jit * 2.2; // poeira: mais larga, curva para trás do movimento
        po.pos[k] = c.p.x + tA.x * u * Lp - tD.x * cv + tB.x * ca * 2.2 + tC.x * sa * 2.2;
        po.pos[k + 1] = c.p.y + tA.y * u * Lp - tD.y * cv + tB.y * j2 * .3;
        po.pos[k + 2] = c.p.z + tA.z * u * Lp - tD.z * cv + tB.z * ca * 2.2 + tC.z * sa * 2.2;
        const br = (1 - u) * (1 - u) * vis;
        ion.cor[k] = .45 * br; ion.cor[k + 1] = .75 * br; ion.cor[k + 2] = 1 * br;
        po.cor[k] = .8 * br; po.cor[k + 1] = .76 * br; po.cor[k + 2] = .66 * br;
      }
      ion.g.attributes.position.needsUpdate = ion.g.attributes.color.needsUpdate = true;
      po.g.attributes.position.needsUpdate = po.g.attributes.color.needsUpdate = true;
    }
  }
  function desviar(s, dirFora, fracao) { // gira a proa para longe do obstáculo (dirFora = do obstáculo para a nave)
    const ang = Math.acos(clamp(s.nose.dot(dirFora), -1, 1));
    ax.crossVectors(s.nose, dirFora); if (ax.lengthSq() < 1e-6) ax.set(0, 1, 0).cross(s.nose); ax.normalize();
    somaGiro(qU.setFromAxisAngle(ax, Math.min(ang * fracao, .9)));
  }
  function bateu(s, centro, raio, tipo) {
    tD.copy(s.pos).sub(centro); const d = Math.max(tD.length(), 1e-3); tD.multiplyScalar(1 / d);
    s.pos.copy(centro).addScaledVector(tD, raio + 14); // empurra para fora da esfera
    desviar(s, tD, .55); fx.perdeCombo = true; fx.speedMul *= .72; S.colCd = 1.3;
    Feedback.impacto(.55); Faiscas.estouro(s.pos, 18, tipo === 'cometa' ? .55 : .08, 18); AudioFX.pancada && AudioFX.pancada(.9);
    Boosts.mostrar(tipo === 'cometa' ? 'COMETA · desvio, combo perdido' : 'ASTEROIDE · desvio, combo perdido');
  }
  function colisoes(dt, s) {
    S.colCd -= dt; if (S.colCd > 0 || s.hiper) return;
    for (const c of cometas) if (s.pos.distanceTo(c.p) < c.R * 2) { bateu(s, c.p, c.R * 2, 'cometa'); return; }
    for (const cb of Cosmos.campos || []) { // cinturões: rochas geradas em volta da nave (coordenadas do plano do Sol)
      if (!cb.n) continue;
      const l = cb.paraLocal(s.pos, tA);
      for (let k = 0; k < cb.n; k++) {
        const R = cb.r[k] * 1.05 + 6, dx = l.x - cb.x[k], dy = l.y - cb.y[k], dz = l.z - cb.z[k];
        if (dx * dx + dy * dy + dz * dz < R * R) { bateu(s, cb.paraMundo(tB.set(cb.x[k], cb.y[k], cb.z[k]), tC), R, 'asteroide'); return; }
      }
    }
  }

  // ============ EVENTOS CÓSMICOS CURTOS ============
  const NM = coarse ? 10 : 18, mpos = new Float64Array(NM * 6), mcor = new Float64Array(NM * 6), mG = new THREE.BufferGeometry(), met = [];
  mG.setAttribute('position', new THREE.BufferAttribute(mpos, 3)); mG.setAttribute('color', new THREE.BufferAttribute(mcor, 3));
  const mLin = new THREE.LineSegments(mG, new THREE.LineBasicMaterial({ vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }));
  mLin.frustumCulled = false; mLin.visible = false; grupo.add(mLin);
  for (let i = 0; i < NM; i++) { met.push({ p: V(), v: V(), life: 0, max: 1, len: 100 }); mpos[i * 6 + 1] = mpos[i * 6 + 4] = -1e7; }
  const radiante = V();
  const flashSp = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex('rgba(200,225,255,.9)'), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false, opacity: 0 }));
  flashSp.visible = false; grupo.add(flashSp); let flashT = 0;

  function iniciaEvento(s) {
    const r = Math.random();
    S.evt = r < .42 ? 'tempestade' : (r < .82 && !s.hiper) ? 'meteoros' : 'flash';
    S.evtT = S.evt === 'tempestade' ? 14 : S.evt === 'meteoros' ? 10 : 3.2;
    if (S.evt === 'tempestade') { Boosts.mostrar('TEMPESTADE SOLAR · vento forte e rádio chiando'); AudioFX.cosmico && AudioFX.cosmico('tempestade'); }
    else if (S.evt === 'meteoros') { radiante.set(rnd(-1, 1), rnd(-.5, .5), rnd(-1, 1)).normalize(); mLin.visible = true; Boosts.mostrar('CHUVA DE METEOROS'); }
    else {
      tA.set(rnd(-1, 1), rnd(-.3, .8), rnd(-1, 1)).normalize(); flashSp.position.copy(cam.position).addScaledVector(tA, 150000); flashSp.scale.set(36000, 36000, 1);
      flashSp.visible = true; flashT = 0; Boosts.mostrar('flash cósmico distante'); AudioFX.cosmico && AudioFX.cosmico('flash');
    }
  }
  function eventos(dt, t, s) {
    const ativo = S.evt !== '';
    if (ativo) {
      S.evtT -= dt;
      if (S.evt === 'tempestade') {
        S.storm = Math.min(1, S.storm + dt * .5);
        if ((S.cinRuido -= dt) <= 0) { S.cinRuido = rnd(.6, 1.2); AudioFX.radioRuido && AudioFX.radioRuido(.9); if (Math.random() < .5) Feedback.tremer(.14); }
      } else if (S.evt === 'meteoros') {
        const cp = cam.position;
        for (let i = 0; i < NM; i++) {
          const m = met[i], k = i * 6;
          if (m.life <= 0) {
            if (S.evtT > 1.2 && Math.random() < dt * 2.4) {
              tA.set(rnd(-1, 1), rnd(-1, 1), rnd(-1, 1)).normalize(); m.p.copy(cp).addScaledVector(tA, rnd(500, 2200));
              m.v.copy(radiante).multiplyScalar(rnd(1000, 2000)).addScaledVector(tA, rnd(-80, 80)); m.max = m.life = rnd(.7, 1.5); m.len = rnd(90, 240);
              if (Math.random() < .08) AudioFX.cosmico && AudioFX.cosmico('meteoro');
            } else { mpos[k + 1] = mpos[k + 4] = -1e7; continue; }
          }
          m.life -= dt; m.p.addScaledVector(m.v, dt);
          tB.copy(m.v).normalize();
          mpos[k] = m.p.x; mpos[k + 1] = m.p.y; mpos[k + 2] = m.p.z;
          mpos[k + 3] = m.p.x - tB.x * m.len; mpos[k + 4] = m.p.y - tB.y * m.len; mpos[k + 5] = m.p.z - tB.z * m.len;
          const br = clamp(Math.min(m.life, m.max - m.life) * 4, 0, 1) * (1 - s.dia);
          mcor[k] = .9 * br; mcor[k + 1] = .95 * br; mcor[k + 2] = br; mcor[k + 3] = mcor[k + 4] = mcor[k + 5] = 0;
        }
        mG.attributes.position.needsUpdate = mG.attributes.color.needsUpdate = true;
      } else if (S.evt === 'flash') {
        flashT += dt; const f = flashT < .25 ? flashT / .25 : Math.max(0, 1 - (flashT - .25) / 1.6);
        flashSp.material.opacity = f * (1 - s.dia * .6);
        if (flashT > .2 && flashT < .3) Feedback.flash('#dfeaff', .2);
      }
      if (S.evtT <= 0) { // fim do evento: espera (cooldown) antes do próximo, mais longa no celular
        if (S.evt === 'meteoros') { mLin.visible = false; for (let i = 0; i < NM; i++) { met[i].life = 0; mpos[i * 6 + 1] = mpos[i * 6 + 4] = -1e7; } }
        if (S.evt === 'flash') flashSp.visible = false;
        S.evt = ''; S.evtCd = coarse ? rnd(60, 115) : rnd(45, 90);
      }
    } else {
      S.storm = Math.max(0, S.storm - dt * .35);
      if (s.started && (s.alt > 600 || s.hiper)) { S.evtCd -= dt; if (S.evtCd <= 0) { if (s.ema > 24) S.evtCd = 8; else iniciaEvento(s); } }
    }
    if (S.evt === 'tempestade') return 'TEMPESTADE SOLAR · ' + Math.ceil(S.evtT) + 's';
    if (S.evt === 'meteoros') return 'CHUVA DE METEOROS · ' + Math.ceil(S.evtT) + 's';
    if (S.evt === 'flash') return 'FLASH CÓSMICO';
    return '';
  }

  // ============ DILATAÇÃO DO TEMPO (só no HUD / relógio, não mexe no cockpit) ============
  // Velocidade: a hipervelocidade é um MOTOR DE DOBRA — a nave fica parada numa bolha de espaço plano, então
  // não há dilatação por velocidade em nenhuma faixa (nem abaixo nem acima da luz): o relógio de bordo bate com o do Sistema Solar.
  // Gravidade (perto de mundos pesados) continua um efeito de jogo, exagerado de propósito.
  let lorentz = 1;
  function dilatacao(dt, s) {
    const b = 0; // dentro da bolha não há γ
    lorentz = Math.sqrt(Math.max(0, 1 - b * b));
    const P = s.P, prox = P && P.nome !== 'Terra' && s.alt >= 0 ? suave(.45, .04, s.alt / P.R) * (P.sol ? 1 : clamp((P.g || 1) / 10, .3, 1)) : 0;
    const alvo = Math.min(lorentz, 1 - .22 * prox);
    S.dil = s.hiper ? alvo : S.dil + (alvo - S.dil) * Math.min(1, 1.5 * dt); fx.dil = S.dil; // Lorentz é instantâneo
  }

  // ---------------- laço principal ----------------
  function atualizar(dt, t, s) {
    fx.speedAdd = 0; fx.speedMul = 1; fx.giro = null; fx.salto = false; fx.dano = 0; fx.perdeCombo = false; fx.drena = false; fx.bonus = null; fx.push.set(0, 0, 0);
    if (!cometas.length) { for (let i = 0; i < NCOM; i++) cometas.push(novoCometa()); }
    const vis = 1 - s.dia;
    cometasAtualiza(dt, s, vis);
    if (!s.started || dt <= 0) { return fx; }
    S.tVivo += dt;
    // universo alternativo: cronômetro e retorno
    if (S.uni) { S.uniT -= dt; if (S.uniT <= 0) { saiUniverso('de volta ao universo de origem'); piscaTela(500, .5); } }
    // buraco de minhoca: aparece em rota de hipervelocidade ou perto de mundos massivos, sempre com tempo de espera
    if (!S.wh && !S.trans) {
      S.whCd -= dt;
      if (S.whCd <= 0) S.whCd = spawnWormhole(s) ? (coarse ? rnd(45, 90) : rnd(35, 70)) : 3;
    }
    if (S.wh) {
      atualizaWormhole(dt, t, s);
      if (S.wh && !S.trans && distSeg(s.prev, s.pos, S.wh.p) < S.wh.R * .85 * S.wh.abre) { // cruzou
        S.trans = .5; S.transTipo = 'whi'; sobeTela(450); Feedback.tremer(1.2); AudioFX.wormhole && AudioFX.wormhole('entra');
      }
    }
    if (S.trans > 0) {
      S.trans -= dt;
      if (S.wh) { tA.copy(S.wh.p).sub(s.pos).normalize(); s.pos.addScaledVector(tA, 60 * dt * Math.min(1, s.speed / 100)); } // leve puxão para o centro
      if (S.trans <= 0) { S.trans = 0; fechaWormhole(); executaSalto(s); S.whCd = coarse ? rnd(45, 90) : rnd(35, 70); }
    }
    estilingue(dt, s);
    ventoSolar(dt, s);
    const cin = cinturoes(dt, s);
    colisoes(dt, s);
    const evt = eventos(dt, t, s);
    dilatacao(dt, s);
    // HUD
    setChip(chUni, S.uni ? 'UNIVERSO ' + S.uni.nome + ' · ' + S.uni.regra + ' · ' + Math.ceil(S.uniT) + 's' : '', S.uni ? S.uni.cor : '');
    setChip(chEvt, evt, '#ffb050');
    setChip(chCin, cin, '#ff7a3a');
    setChip(chDil, S.dil < .97 ? 'tempo ×' + S.dil.toFixed(S.dil < .1 ? 3 : 2).replace('.', ',') + (lorentz < .97 ? ' · Lorentz γ ' + (1 / Math.max(lorentz, 1e-3)).toFixed(1).replace('.', ',') : '') : '', '#9ad0ff');
    return fx;
  }

  function reiniciar() { // respawn / fim de corrida: encerra bolsão, buraco e eventos em curso
    saiUniverso(); fechaWormhole(); S.trans = 0; S.sl.on = false; fx.esticar = 0; S.storm = 0;
    if (S.evt === 'meteoros') { mLin.visible = false; } if (S.evt === 'flash') flashSp.visible = false;
    S.evt = ''; S.evtCd = Math.max(S.evtCd, 25); S.whCd = Math.max(S.whCd, 12);
  }
  return { atualizar, reiniciar, fx, estado: S, cometas };
})();

return Fenomenos;
}
export function criaFaiscas(THREE, Cena) {

/* ============================================================
   MÓDULO: Faíscas — partículas de anel/boost (não é clima)
   ============================================================ */
const Faiscas = (() => {
  const { scene } = Cena;
  const NP = 300, pp = new Float64Array(NP * 3), pc = new Float64Array(NP * 3),
    pb = new Float64Array(NP * 3), pv = new Float64Array(NP * 3), pl = new Float64Array(NP);
  for (let i = 0; i < NP; i++) pp[i * 3 + 1] = -1e4;
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pp, 3));
  g.setAttribute('color', new THREE.BufferAttribute(pc, 3));
  const cv = document.createElement('canvas'); cv.width = cv.height = 32;
  const cx = cv.getContext('2d'), gr = cx.createRadialGradient(16, 16, 0, 16, 16, 16);
  gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(.4, 'rgba(255,255,255,.55)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
  cx.fillStyle = gr; cx.fillRect(0, 0, 32, 32);
  const pts = new THREE.Points(g, new THREE.PointsMaterial({
    size: 2.4, map: new THREE.CanvasTexture(cv), vertexColors: true, transparent: true,
    blending: THREE.AdditiveBlending, depthWrite: false, fog: false }));
  pts.frustumCulled = false; scene.add(pts);
  let pi = 0, ate = 0;
  const tc = new THREE.Color();
  function faisca(x, y, z, vx, vy, vz, c, life) {
    const i = pi++ % NP, k = i * 3;
    pp[k] = x; pp[k + 1] = y; pp[k + 2] = z;
    pv[k] = vx; pv[k + 1] = vy; pv[k + 2] = vz;
    pb[k] = c.r; pb[k + 1] = c.g; pb[k + 2] = c.b; pl[i] = life; if (life > ate) ate = life;
  }
  function estouro(p, n, hue, sp0 = 15) {
    tc.setHSL(hue, 1, .6);
    for (let i = 0; i < n; i++) {
      const u = Math.random() * 2 - 1, a = Math.random() * 6.283, s = Math.sqrt(1 - u * u), sp = sp0 + Math.random() * sp0 * 1.6;
      faisca(p.x, p.y, p.z, s * Math.cos(a) * sp, u * sp, s * Math.sin(a) * sp, tc, 1.3 + Math.random());
    }
  }
  function atualizar(dt) {
    if (ate <= 0) return; ate -= dt;
    const cp = Cena.cam.position;
    for (let i = 0; i < NP; i++) {
      if (pl[i] <= 0) continue;
      const k = i * 3;
      pl[i] -= dt;
      if (pl[i] <= 0) { pp[k + 1] = -1e4; pc[k] = pc[k + 1] = pc[k + 2] = 0; continue; }
      pv[k + 1] -= 14 * dt;
      const d = 1 - 1.2 * dt;
      pv[k] *= d; pv[k + 1] *= d; pv[k + 2] *= d;
      pp[k] += pv[k] * dt; pp[k + 1] += pv[k + 1] * dt; pp[k + 2] += pv[k + 2] * dt;
      const dx = pp[k] - cp.x, dy = pp[k + 1] - cp.y, dz = pp[k + 2] - cp.z, d2 = dx * dx + dy * dy + dz * dz;
      const f = Math.min(1, pl[i]) * (d2 < 400 ? Math.sqrt(d2) / 20 : 1); // some perto da câmera
      pc[k] = pb[k] * f; pc[k + 1] = pb[k + 1] * f; pc[k + 2] = pb[k + 2] * f;
    }
    g.attributes.position.needsUpdate = g.attributes.color.needsUpdate = true;
  }
  return { faisca, estouro, atualizar, cor: tc };
})();

return Faiscas;
}
export function criaAudioFX() {

/* ============================================================
   MÓDULO: Áudio v2 — tudo sintetizado em tempo real (Web Audio), sem arquivos.
   Dois ambientes de escuta:
     · 3ª pessoa: o som "de fora" — vento que muda de direção quando a nave gira, motor, chuva, trovão,
       sopros de manobra (RCS) no vácuo e o som ambiente de cada mundo (emissões de rádio reais, transpostas para o audível).
     · 1ª pessoa: o som "de dentro" — o de fora abafado pelo casco + ventilação, zumbido elétrico, turbina, assobio da
       canopy, estrutura rangendo nas curvas, peças chacoalhando na turbulência, estalos de calor e gelo, alarmes.
       E um RÁDIO de cabine (F liga/desliga, Q/E sintoniza, Z volta ao automático) que capta emissões reais:
       coro do amanhecer e assobios da Terra, aurora (AKR), rajadas de Júpiter, SKR de Saturno, pulsar, linha do hidrogênio…
   Tudo é dirigido por AudioFX.atualizar(dt, estado) uma vez por quadro (sem setTimeout), o que também permite renderizar
   offline para testes. As emissões são RECRIAÇÕES procedurais inspiradas nas gravações reais (missões Voyager, Cassini,
   Juno, Van Allen Probes, Apollo, rádio-astronomia); não são os arquivos originais.
   ============================================================ */
const AudioFX = (() => {
  const clamp = (v, a, b) => v < a ? a : v > b ? b : v, rnd = (a, b) => a + Math.random() * (b - a), lerp = (a, b, t) => a + (b - a) * t;
  const sgn = v => v < 0 ? -1 : 1, suave = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
  const PEN = [0, 2, 4, 7, 9, 12, 14, 16, 19, 21, 24];
  let ctx = null, pausado = false, mudo = false, pronto = false, fp = false, acc = 0, tAnt = 0;
  let mg, comp, revIn, busExt, extLP, extG, busCab, cabG, busFx, busRadio, radioG;
  const B = {}; // buffers de ruído
  const N = {}; // nós das camadas contínuas

  // ---------- utilidades de grafo ----------
  const G = v => { const g = ctx.createGain(); g.gain.value = v; return g; };
  const bq = (tipo, f, Q = .7) => { const b = ctx.createBiquadFilter(); b.type = tipo; b.frequency.value = f; b.Q.value = Q; return b; };
  const ligar = (...nos) => { for (let i = 0; i < nos.length - 1; i++) nos[i].connect(nos[i + 1]); return nos[nos.length - 1]; };
  const laco = (buf, destino) => { const s = ctx.createBufferSource(); s.buffer = buf; s.loop = true; s.start(0, Math.random() * buf.duration); if (destino) s.connect(destino); return s; };
  const osc = (tipo, f, destino) => { const o = ctx.createOscillator(); o.type = tipo; o.frequency.value = f; o.start(); if (destino) o.connect(destino); return o; };
  const pan = v => { const p = ctx.createStereoPanner(); p.pan.value = v; return p; };

  // Ruído estéreo (canais independentes), com emenda cruzada para o laço não "estalar".
  function mkBuf(tipo, seg) {
    const sr = ctx.sampleRate, n = Math.floor(sr * seg), X = Math.floor(sr * .25), tot = n + X, b = ctx.createBuffer(2, n, sr);
    for (let c = 0; c < 2; c++) {
      const d = new Float32Array(tot); let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0, last = 0;
      if (tipo === 'chuva') { // gotas esparsas (baque seco) sobre um chiado fraco
        for (let i = 0; i < tot; i++) d[i] = (Math.random() * 2 - 1) * .05;
        const q = Math.floor(seg * 260);
        for (let k = 0; k < q; k++) { const p = Math.floor(Math.random() * (tot - 900)), a = .25 + Math.random() * Math.random() * .9, len = 80 + Math.floor(Math.random() * 500); for (let i = 0; i < len; i++) d[p + i] += (Math.random() * 2 - 1) * a * Math.exp(-i / (len * .22)); }
      } else if (tipo === 'estalo') { // estalos agudos e esparsos (crepitar)
        const q = Math.floor(seg * 55);
        for (let k = 0; k < q; k++) { const p = Math.floor(Math.random() * (tot - 400)), a = Math.pow(Math.random(), 2.2) * .95 + .05, len = 12 + Math.floor(Math.random() * 90); for (let i = 0; i < len; i++) d[p + i] += (Math.random() * 2 - 1) * a * Math.exp(-i / (len * .3)); }
      } else {
        for (let i = 0; i < tot; i++) {
          const w = Math.random() * 2 - 1;
          if (tipo === 'branco') d[i] = w;
          else if (tipo === 'rosa') { b0 = .99886 * b0 + w * .0555179; b1 = .99332 * b1 + w * .0750759; b2 = .969 * b2 + w * .153852; b3 = .8665 * b3 + w * .3104856; b4 = .55 * b4 + w * .5329522; b5 = -.7616 * b5 - w * .016898; d[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + w * .5362) * .11; b6 = w * .115926; }
          else { last = (last + .02 * w) / 1.02; d[i] = last * 3.5; } // marrom
        }
      }
      let pk = 0; for (let i = 0; i < tot; i++) pk = Math.max(pk, Math.abs(d[i]));
      const k = (tipo === 'chuva' || tipo === 'estalo') ? 1 / Math.max(1, pk) * .95 : .9 / (pk || 1), o = b.getChannelData(c);
      for (let i = 0; i < n; i++) {
        if (i < X) { const w = i / X, a = Math.sin(w * Math.PI / 2), z = Math.cos(w * Math.PI / 2); o[i] = (d[i] * a + d[n + i] * z) * k; } else o[i] = d[i] * k;
      }
    }
    return b;
  }
  function mkIR(seg) { // reverberação: ruído que decai e vai perdendo agudos (ar absorve)
    const sr = ctx.sampleRate, n = Math.floor(sr * seg), b = ctx.createBuffer(2, n, sr);
    for (let c = 0; c < 2; c++) { const d = b.getChannelData(c); let y = 0; for (let i = 0; i < n; i++) { const t = i / n, a = lerp(.7, .06, Math.pow(t, .5)); y += ((Math.random() * 2 - 1) - y) * a; d[i] = y * Math.pow(1 - t, 2.4) * (i < 600 ? i / 600 : 1); } }
    return b;
  }

  // ---------- primitivas de evento (agendadas no relógio do áudio) ----------
  function pip(dest, t, f0, f1, dur, vol, tipo = 'sine', att = .008) {
    const o = ctx.createOscillator(), g = ctx.createGain(); o.type = tipo;
    o.frequency.setValueAtTime(f0, t); if (f1 !== f0) o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur);
    g.gain.setValueAtTime(.0001, t); g.gain.linearRampToValueAtTime(vol, t + att); g.gain.exponentialRampToValueAtTime(.0001, t + dur);
    o.connect(g); g.connect(dest); o.start(t); o.stop(t + dur + .03);
  }
  function sopro(dest, t, buf, dur, f0, f1, Q, vol, tipo = 'bandpass', att = .01, pn = 0) {
    const s = ctx.createBufferSource(), f = bq(tipo, f0, Q), g = ctx.createGain(); s.buffer = buf;
    f.frequency.setValueAtTime(f0, t); if (f1 && f1 !== f0) f.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur);
    g.gain.setValueAtTime(.0001, t); g.gain.linearRampToValueAtTime(vol, t + att); g.gain.exponentialRampToValueAtTime(.0001, t + dur);
    let u = s; s.connect(f); u = f; u.connect(g); u = g;
    if (pn) { const p = pan(pn); u.connect(p); u = p; }
    u.connect(dest); s.start(t, Math.random() * Math.max(0, buf.duration - dur - .3)); s.stop(t + dur + .03);
  }
  const casco = (fn) => { fn(busExt); }; // sons físicos de fora (ganham filtro de casco na cabine)

  // ---------- perfis sonoros por mundo ----------
  // wf: timbre do vento · hiss: chiado · wg: volume do vento · howl: [fmin,fmax] e ganho do uivo · rum: rumor grave · pad: acordes graves · padG
  const PERFIL = {
    terra:    { wf: 1,   hiss: 1,   wg: 1,   howl: null,        howlG: 0,   rum: .35, pad: [55, 82.4, 123.5],   padG: .25, est: 'terra_vlf' },
    lua:      { wf: 1,   hiss: 0,   wg: 0,   howl: null,        howlG: 0,   rum: 0,   pad: [43.7, 65.4],        padG: .35, est: 'lua' },
    mercurio: { wf: 1,   hiss: 0,   wg: 0,   howl: null,        howlG: 0,   rum: 0,   pad: [98, 147, 196],      padG: .3,  est: 'mercurio' },
    venus:    { wf: .5,  hiss: .35, wg: 1.1, howl: [85, 140],   howlG: .30, rum: 2.2, pad: [41.2, 61.8],        padG: .5,  est: 'venus' },
    marte:    { wf: .8,  hiss: 1.15,wg: .85, howl: [330, 540],  howlG: .34, rum: .3,  pad: [73.4, 110],         padG: .3,  est: 'marte' },
    jupiter:  { wf: .42, hiss: .5,  wg: 1.2, howl: [60, 100],   howlG: .30, rum: 3,   pad: [36.7, 54.5, 73.4],  padG: .6,  est: 'jupiter' },
    saturno:  { wf: .6,  hiss: .6,  wg: 1,   howl: [140, 230],  howlG: .16, rum: 1.4, pad: [55, 82.5, 110.3, 165], padG: .6, est: 'saturno' },
    urano:    { wf: 1.5, hiss: 1.3, wg: 1,   howl: [900, 1500], howlG: .30, rum: .5,  pad: [82.4, 123.5],       padG: .35, est: 'urano' },
    netuno:   { wf: 1.7, hiss: 1.5, wg: 1.1, howl: [600, 1300], howlG: .42, rum: 1.5, pad: [61.7, 92.5],        padG: .4,  est: 'netuno' },
    sol:      { wf: .4,  hiss: .6,  wg: 1,   howl: null,        howlG: 0,   rum: 3.5, pad: [65.4, 98, 130.8, 196], padG: .7, est: 'sol' },
    vazio:    { wf: 1,   hiss: 0,   wg: 0,   howl: null,        howlG: 0,   rum: 0,   pad: [41.2, 61.8, 82.4],  padG: .35, est: 'hidrogenio' },
  };
  const POR_NOME = { Terra: 'terra', Lua: 'lua', 'Mercúrio': 'mercurio', 'Vênus': 'venus', Marte: 'marte', 'Júpiter': 'jupiter', Saturno: 'saturno', Urano: 'urano', Netuno: 'netuno', Sol: 'sol' };
  const POR_TIPO = { oceano: 'terra', lua: 'lua', deserto: 'marte', gas: 'jupiter', gelo: 'urano', lava: 'venus' };
  const perfilDe = c => !c ? 'vazio' : (POR_NOME[c.nome] || (c.sol ? 'sol' : POR_TIPO[c.tipo]) || 'vazio');

  // ---------- ESTAÇÕES DE RÁDIO (emissões reais recriadas) ----------
  // Cada gerador recebe o "S" da estação (S.out = saída, S.src/S.osc = fontes que se encerram junto, S.cada = eventos aleatórios).
  const apito = (dest, t, vol, D) => { // "whistler": relâmpago dispersado na magnetosfera → tom que despenca (f = (D/t)²)
    const t0 = .2, fim = D / Math.sqrt(260), o = ctx.createOscillator(), g = ctx.createGain(); o.type = 'sine';
    o.frequency.setValueAtTime(Math.min(9000, (D / t0) ** 2), t);
    for (let k = 1; k <= 14; k++) { const tt = lerp(t0, fim, k / 14); o.frequency.linearRampToValueAtTime(Math.max(240, (D / tt) ** 2), t + (tt - t0)); }
    g.gain.setValueAtTime(.0001, t); g.gain.linearRampToValueAtTime(vol, t + .05); g.gain.exponentialRampToValueAtTime(.0001, t + (fim - t0) + .1);
    o.connect(g); g.connect(dest); o.start(t); o.stop(t + (fim - t0) + .15);
    sopro(dest, t - .005, B.branco, .03, 4200, 4200, .5, vol * 1.4, 'highpass', .002); // estalo do raio que o originou
  };
  const coro = (dest, t, vol, rapido) => { // "dawn chorus": trilados ascendentes em grupos
    let tt = t; const n = rapido ? 10 + Math.floor(Math.random() * 14) : 5 + Math.floor(Math.random() * 9);
    for (let k = 0; k < n; k++) { const f0 = rnd(rapido ? 1800 : 900, rapido ? 3200 : 1900); pip(dest, tt, f0, f0 * rnd(1.3, 2.1), rapido ? rnd(.06, .16) : rnd(.14, .42), vol * rnd(.4, 1), 'sine', .02); tt += rapido ? rnd(.04, .12) : rnd(.08, .3); }
  };
  const estalos = (dest, t, vol, n) => { for (let k = 0; k < n; k++) sopro(dest, t + k * rnd(.004, .05), B.branco, rnd(.004, .02), rnd(2500, 7000), 0, .6, vol * rnd(.3, 1), 'highpass', .001); };
  function cantar(S, o) { // sons "cantados": tons que sobem e descem devagar (AKR da Terra, SKR de Saturno, Urano)
    const partes = [];
    for (let k = 0; k < o.n; k++) {
      const g = ctx.createGain(); g.gain.value = 0; const f = bq('lowpass', o.lp || 3200, .5), os = S.osc(o.tipo || 'triangle', rnd(o.fmin, o.fmax));
      const vib = S.osc('sine', rnd(3.5, 6.5)), vg = G(o.vib || 6); vib.connect(vg); vg.connect(os.frequency);
      ligar(os, g, f, S.out); partes.push({ os, g });
    }
    const mover = () => { const dur = rnd(o.seg[0], o.seg[1]), t = ctx.currentTime;
      partes.forEach((p, i) => { p.os.frequency.setTargetAtTime(rnd(o.fmin, o.fmax) * (1 + i * (o.harm || 0)), t, dur / 3.2); p.g.gain.setTargetAtTime(Math.random() < (o.vazio || .25) ? 0 : rnd(.18, .55) * (o.vol || 1) / (1 + i * .5), t, dur / 4); }); };
    mover(); S.cada(o.seg[0], o.seg[1], mover);
  }
  const GER = {
    voyager(S) { // Voyager 1: o "zumbido" do plasma interestelar — um tom fino que oscila e desliza
      const o = S.osc('sine', 420), v = S.osc('sine', .18), vg = G(14), g = G(.5); v.connect(vg); vg.connect(o.frequency);
      const o2 = S.osc('sine', 840), g2 = G(.05), r = S.src(B.rosa); const rf = bq('bandpass', 420, 8), rg = G(.25);
      ligar(o, g, S.out); ligar(o2, g2, S.out); ligar(r, rf, rg, S.out);
      S.cada(3, 7, () => { const t = ctx.currentTime, f = rnd(380, 520); o.frequency.setTargetAtTime(f, t, 2.5); o2.frequency.setTargetAtTime(f * 2.003, t, 2.5); rf.frequency.setTargetAtTime(f, t, 2.5); });
    },
    terra_vlf(S) { // Terra, VLF: whistlers, coro do amanhecer, chiado de tempestades e a ressonância Schumann (7,83 Hz) 3 oitavas acima
      const h = [62.6, 109.4, 156.6].map((f, i) => { const o = S.osc('sine', f), g = G(.045 / (1 + i)), lf = S.osc('sine', .08 + i * .05), lg = G(.018 / (1 + i)); lf.connect(lg); lg.connect(g.gain); ligar(o, g, S.out); return o; });
      const r = S.src(B.rosa), lp = bq('lowpass', 2600, .4); ligar(r, lp, G(.07), S.out);
      S.cada(170, 190, () => apito(S.out, ctx.currentTime + .02, rnd(.07, .15), rnd(10, 16)), 60);
      S.cada(80, 160, () => coro(S.out, ctx.currentTime + .05, .05, false), 25);
      S.cada(7, 25, () => estalos(S.out, ctx.currentTime, .05, 1 + Math.floor(Math.random() * 2)));
    },
    terra_akr(S) { cantar(S, { n: 3, fmin: 240, fmax: 1100, seg: [1.4, 3.2], tipo: 'triangle', vib: 7, harm: .5, vol: 1 }); const r = S.src(B.rosa); ligar(r, bq('bandpass', 1400, .5), G(.035), S.out); },
    lua(S) { // Apollo: tons Quindar (2525 Hz abre, 2475 Hz fecha) entre silêncio e estalos
      const r = S.src(B.rosa); ligar(r, bq('highpass', 600), bq('lowpass', 4000), G(.03), S.out);
      S.cada(11, 35, () => estalos(S.out, ctx.currentTime, .06, 1));
      S.cada(90, 170, () => { const t = ctx.currentTime + .05, f = 2525; pip(S.out, t, f, f, .25, .17, 'sine', .004); const m = rnd(1.4, 3.4); sopro(S.out, t + .4, B.rosa, m, 1400, 900, .7, .09, 'bandpass', .3); pip(S.out, t + .3 + m + .3, 2475, 2475, .25, .17, 'sine', .004); }, 40);
    },
    mercurio(S) { // magnetosfera: coro rápido de trilados + zumbido do vento solar
      const r = S.src(B.rosa), f = bq('bandpass', 1800, 1.6), am = S.osc('sine', 38), amg = G(.4), g = G(.5); am.connect(amg); amg.connect(g.gain); ligar(r, f, g, S.out); S.out.gain.value = 0;
      S.cada(6, 22, () => coro(S.out, ctx.currentTime, .05, true), 4); S.cada(2, 5, () => f.frequency.setTargetAtTime(rnd(900, 3200), ctx.currentTime, 1.2));
    },
    venus(S) { // Vênus: raios (cachos de estalos) e whistlers fracos sobre um chiado denso e grave
      const r = S.src(B.marrom); ligar(r, bq('lowpass', 420, .5), G(.35), S.out); const r2 = S.src(B.rosa); ligar(r2, bq('bandpass', 900, .6), G(.03), S.out);
      S.cada(5, 20, () => estalos(S.out, ctx.currentTime, .1, 4 + Math.floor(Math.random() * 12)));
      S.cada(170, 190, () => apito(S.out, ctx.currentTime, .05, rnd(10, 15)), 90);
    },
    marte(S) { // Marte: telemetria UHF — surtos de tons digitais (FSK) e portadora
      const c = S.osc('sine', 1100), cg = G(.002); ligar(c, cg, S.out); const r = S.src(B.rosa); ligar(r, bq('bandpass', 2200, .5), G(.025), S.out);
      S.cada(25, 60, () => { const n = Math.floor(rnd(20, 70)), o = ctx.createOscillator(), g = ctx.createGain(); o.type = 'sine'; let t = ctx.currentTime + .02; const t0 = t;
        g.gain.setValueAtTime(.0001, t); g.gain.linearRampToValueAtTime(.05, t + .03);
        for (let k = 0; k < n; k++) { o.frequency.setValueAtTime([1200, 1800, 2400, 3000][Math.floor(Math.random() * 4)], t); t += rnd(.018, .04); }
        g.gain.setValueAtTime(.05, t); g.gain.exponentialRampToValueAtTime(.0001, t + .08); o.connect(g); g.connect(S.out); o.start(t0); o.stop(t + .1); });
      S.cada(70, 140, () => pip(S.out, ctx.currentTime, 700, 2600, .35, .04, 'sine', .03));
    },
    jupiter(S) { // Júpiter, decamétrico (20,1 MHz): "ondas quebrando" + estouros S em chuva de pips
      const r = S.src(B.rosa), f = bq('bandpass', 620, .8), g = G(0); ligar(r, f, g, S.out);
      const m = S.src(B.marrom); ligar(m, bq('lowpass', 160), G(.3), S.out);
      const onda = () => { const t = ctx.currentTime, a = rnd(.9, 1.8), d = rnd(1.8, 3.6); g.gain.cancelScheduledValues(t); g.gain.setValueAtTime(g.gain.value, t); g.gain.linearRampToValueAtTime(rnd(.35, .7), t + a); g.gain.linearRampToValueAtTime(.03, t + a + d); f.frequency.setTargetAtTime(rnd(450, 1100), t, a); };
      onda(); S.cada(3, 6, onda);
      let ativo = 0; S.cada(40, 90, () => { ativo = rnd(1.2, 3.5); });
      S.cada(.045, .12, () => { if (ativo <= 0) return; ativo -= .08; const f0 = rnd(1500, 2600); pip(S.out, ctx.currentTime, f0, f0 * .35, rnd(.03, .07), rnd(.03, .07), 'sine', .003); });
    },
    saturno(S) { cantar(S, { n: 3, fmin: 300, fmax: 1500, seg: [3, 6.5], tipo: 'sine', vib: 3, harm: .25, vol: 1.1, lp: 2400, vazio: .15 }); const r = S.src(B.marrom); ligar(r, bq('lowpass', 200), G(.22), S.out); },
    urano(S) { // Urano (Voyager 2): "chiados" suaves e trilados curtos de plasma
      cantar(S, { n: 2, fmin: 700, fmax: 2200, seg: [.9, 2], tipo: 'sine', vib: 10, harm: .5, vol: .8, vazio: .4 });
      S.cada(2, 5, () => sopro(S.out, ctx.currentTime, B.rosa, rnd(.7, 1.4), 600, rnd(2500, 4200), 1.4, .16, 'bandpass', .35));
    },
    netuno(S) { // Netuno: o feixe gira com o planeta → pulsos lentos "wub" + varredura grave
      const r = S.src(B.rosa), f = bq('bandpass', 900, 1.1), g = G(0), lfo = S.osc('sine', .32), lg = G(.3); lfo.connect(lg); lg.connect(g.gain); g.gain.value = .3; ligar(r, f, g, S.out);
      const o = S.osc('sine', 62), og = G(.18), lo = S.osc('sine', .32), lgg = G(.12); lo.connect(lgg); lgg.connect(og.gain); ligar(o, og, S.out);
      S.cada(2, 5, () => { f.frequency.setTargetAtTime(rnd(500, 1800), ctx.currentTime, 1); o.frequency.setTargetAtTime(rnd(50, 80), ctx.currentTime, 1.4); });
    },
    sol(S) { // Sol: oscilações (modos-p ~3 mHz acelerados) em zumbido grave que "bate" + rajadas tipo III (varredura de cima para baixo)
      [66, 99.2, 132.1, 165.4, 198].forEach((fr, i) => { const o = S.osc('sine', fr), o2 = S.osc('sine', fr + .35 + i * .1), g = G(.16 / (1 + i * .5)); ligar(o, g, S.out); ligar(o2, g, S.out); });
      const r = S.src(B.estalo); ligar(r, bq('highpass', 2000), G(.1), S.out);
      S.cada(2.5, 8, () => sopro(S.out, ctx.currentTime, B.rosa, rnd(.5, 1.1), rnd(3500, 6000), rnd(250, 500), 1.6, .2, 'bandpass', .04));
    },
    pulsar(S) { // PSR B0329+54: pulso a cada 0,7145 s com cauda dispersada
      const per = .7145, r = S.src(B.rosa); ligar(r, bq('lowpass', 900), G(.02), S.out); let prox = ctx.currentTime + .1;
      S.pre = () => { const t = ctx.currentTime; while (prox < t + .25) { sopro(S.out, prox, B.branco, .07, 1900, 260, .8, .16, 'bandpass', .002); pip(S.out, prox, 900, 140, .09, .07, 'sine', .002); prox += per; } };
    },
    hidrogenio(S) { // linha de 21 cm: respiração lenta do gás da galáxia
      const r = S.src(B.rosa), f = bq('bandpass', 700, .5), g = G(.18), lfo = S.osc('sine', .07), lg = G(.1); lfo.connect(lg); lg.connect(g.gain); ligar(r, f, g, S.out);
      const m = S.src(B.marrom); ligar(m, bq('lowpass', 260), G(.12), S.out);
      S.cada(8, 16, () => { f.frequency.setTargetAtTime(rnd(450, 1100), ctx.currentTime, 4); });
    },
  };
  // freq em kHz (mostrada no mostrador), nome, mundo dono do sinal (força depende da distância a ele), nível de normalização
  const ESTACOES = [
    { id: 'voyager',    kHz: 2.6,       nome: 'Voyager 1 · plasma interestelar',        corpo: null,      niv: 0.12 },
    { id: 'terra_vlf',  kHz: 4.0,       nome: 'Terra · assobios e coro do amanhecer',   corpo: 'Terra',   niv: 0.9 },
    { id: 'mercurio',   kHz: 25,        nome: 'Mercúrio · coro da magnetosfera',        corpo: 'Mercúrio',niv: 0.8 },
    { id: 'urano',      kHz: 31,        nome: 'Urano · plasma (Voyager 2)',             corpo: 'Urano',   niv: 0.14 },
    { id: 'venus',      kHz: 128,       nome: 'Vênus · raios e assobios',               corpo: 'Vênus',   niv: 0.8 },
    { id: 'saturno',    kHz: 200,       nome: 'Saturno · rádio quilométrico (SKR)',     corpo: 'Saturno', niv: 0.13 },
    { id: 'terra_akr',  kHz: 300,       nome: 'Terra · aurora (AKR)',                   corpo: 'Terra',   niv: 0.17 },
    { id: 'netuno',     kHz: 800,       nome: 'Netuno · pulsos do feixe',               corpo: 'Netuno',  niv: 0.85 },
    { id: 'jupiter',    kHz: 20100,     nome: 'Júpiter · ondas decamétricas',           corpo: 'Júpiter', niv: 1.1 },
    { id: 'sol',        kHz: 80000,     nome: 'Sol · oscilações e rajadas tipo III',    corpo: 'Sol',     niv: 0.3 },
    { id: 'lua',        kHz: 296800,    nome: 'Lua · eco de Apollo (tons Quindar)',     corpo: 'Lua',     niv: 1.6 },
    { id: 'marte',      kHz: 401600,    nome: 'Marte · retransmissão UHF',              corpo: 'Marte',   niv: 0.42 },
    { id: 'pulsar',     kHz: 408000,    nome: 'Pulsar B0329+54',                        corpo: null,      niv: 1.1 },
    { id: 'hidrogenio', kHz: 1420400,   nome: 'Linha do hidrogênio · 21 cm',            corpo: null,      niv: 1 },
  ];
  const POR_ID = {}; ESTACOES.forEach(e => { e.lf = Math.log(e.kHz); POR_ID[e.id] = e; });
  const LF_MIN = Math.log(1), LF_MAX = Math.log(1.5e6), SIG = .013;
  const fmtF = k => k < 10 ? k.toFixed(2) + ' kHz' : k < 1000 ? k.toFixed(1) + ' kHz' : k < 1e5 ? (k / 1000).toFixed(2) + ' MHz' : k < 1e6 ? (k / 1000).toFixed(1) + ' MHz' : (k / 1e6).toFixed(4) + ' GHz';
  const idDoPerfil = p => PERFIL[p].est;
  const estacaoDoCorpo = c => { const p = perfilDe(c); return p === 'vazio' ? 'hidrogenio' : idDoPerfil(p); };

  function criaEstacao(id, destino) {
    const out = G(0), fontes = [], timers = []; out.connect(destino);
    const S = { out, src: (buf, d) => { const s = laco(buf, d); fontes.push(s); return s; }, osc: (t, f, d) => { const o = osc(t, f, d); fontes.push(o); return o; },
      cada: (a, b, fn, primeiro) => timers.push({ t: primeiro !== undefined ? primeiro : rnd(a, b), a, b, fn }) };
    GER[id](S);
    return { id, out, S, tick(dt) { for (const tm of timers) { tm.t -= dt; if (tm.t <= 0) { tm.fn(); tm.t = rnd(tm.a, tm.b); } } if (S.pre) S.pre(); },
      parar() { const t = ctx.currentTime; out.gain.cancelScheduledValues(t); out.gain.setTargetAtTime(0, t, .08); fontes.forEach(f => { try { f.stop(t + .5); } catch (_) {} }); setTimeout(() => { try { out.disconnect(); } catch (_) {} }, 900); } };
  }

  // ---------- RÁDIO ----------
  const R = { on: true, modo: 'auto', lf: Math.log(4), alvo: null, dir: 0, seg: 0, inst: {}, trava: 0, travaId: null, ultLock: null, sinal: 0, info: 0, volume: 1, tAnt: 0, aoTravar: null, mostrarT: 0 };
  try { const sv = JSON.parse(localStorage.getItem('elytraRadio') || '{}'); if (typeof sv.on === 'boolean') R.on = sv.on; } catch (_) {}
  const salvaRadio = () => { try { localStorage.setItem('elytraRadio', JSON.stringify({ on: R.on })); } catch (_) {} };
  const ordenadas = () => ESTACOES.slice().sort((a, b) => a.lf - b.lf);
  function vizinha(dir) { const o = ordenadas(); let a = null; if (dir > 0) { for (const e of o) if (e.lf > R.lf + SIG * .6) { a = e; break; } return a || o[0]; } for (let i = o.length - 1; i >= 0; i--) if (o[i].lf < R.lf - SIG * .6) { a = o[i]; break; } return a || o[o.length - 1]; }
  function pulsoEstatico(rapido) { if (!ctx || !pronto) return; const t = ctx.currentTime; sopro(busRadio, t, B.rosa, rapido ? .12 : .22, 2600, 1100, .5, .13, 'bandpass', .004); }
  const api = {};

  // ---------- grafo contínuo ----------
  function iniciar() {
    B.branco = mkBuf('branco', 3); B.rosa = mkBuf('rosa', 4); B.marrom = mkBuf('marrom', 4); B.chuva = mkBuf('chuva', 4); B.estalo = mkBuf('estalo', 4);
    mg = G(mudo ? 0 : .85); comp = ctx.createDynamicsCompressor(); comp.threshold.value = -16; comp.knee.value = 14; comp.ratio.value = 4; comp.attack.value = .004; comp.release.value = .22; ligar(mg, comp, ctx.destination);
    revIn = G(1); const conv = ctx.createConvolver(); conv.buffer = mkIR(2.4); ligar(revIn, conv, G(.5), mg);
    busExt = G(1); extLP = bq('lowpass', 20000, .6); extG = G(1); ligar(busExt, extLP, extG, mg);
    busCab = G(1); cabG = G(0); ligar(busCab, cabG, mg);
    busFx = G(1); ligar(busFx, mg); busFx.connect(revIn);
    busRadio = G(1);
    // ----- RÁDIO: caixa de som da cabine (voz estreita, leve saturação)
    radioG = G(0); const hp = bq('highpass', 170, .7), pk = bq('peaking', 1300, 1.0), lp = bq('lowpass', 5200, .7), sh = ctx.createWaveShaper(), cv = new Float32Array(257); for (let i = 0; i < 257; i++) { const x = i / 128 - 1; cv[i] = Math.tanh(1.8 * x) / Math.tanh(1.8); } sh.curve = cv; pk.gain.value = 3.5;
    ligar(busRadio, hp, pk, sh, lp, radioG, mg);
    N.estB = bq('bandpass', 1800, .35); N.estG = G(0); ligar(laco(B.rosa), N.estB, N.estG, busRadio);               // estática (leve, "ar" do rádio)
    N.hetO = osc('sine', 900); N.hetG = G(0); ligar(N.hetO, N.hetG, busRadio);                                   // apito de batimento ao sintonizar
    // ----- VENTO (fora)
    const vs = laco(B.rosa), hpV = bq('highpass', 50, .5); vs.connect(hpV);
    N.wB = bq('bandpass', 400, .6); N.wBg = G(0); N.wH = bq('highpass', 2600, .5); N.wH2 = bq('lowpass', 9000, .4); N.wHg = G(0);
    hpV.connect(N.wB); N.wB.connect(N.wBg); hpV.connect(N.wH); N.wH.connect(N.wH2); N.wH2.connect(N.wHg);
    N.gust = G(.8); N.panV = pan(0); N.wBg.connect(N.gust); N.wHg.connect(N.gust); ligar(N.gust, N.panV, busExt);
    for (const f of [.21, .37]) { const l = osc('sine', f), lg = G(0); l.connect(lg); lg.connect(N.gust.gain); (N.lfo = N.lfo || []).push(lg); }
    // ----- GIRO (fora): o vento muda de direção quando a nave vira
    N.whB = bq('bandpass', 500, 1.2); N.whG = G(0); N.panW = pan(0); ligar(laco(B.rosa), N.whB, N.whG, N.panW, busExt);
    // ----- MOTOR (fora; na cabine chega pelo casco)
    N.eLP = bq('lowpass', 300, .6); N.eG1 = G(0); ligar(laco(B.marrom), N.eLP, N.eG1, busExt);
    N.eG2 = G(0); ligar(laco(B.estalo), bq('bandpass', 1800, .7), N.eG2, busExt);
    N.eO1 = osc('sawtooth', 52); N.eO2 = osc('sawtooth', 55.2); N.eG3 = G(0); const eLP2 = bq('lowpass', 240, .7); ligar(N.eO1, eLP2, N.eG3, busExt); N.eO2.connect(eLP2);
    N.eG4 = G(0); ligar(laco(B.rosa), bq('bandpass', 900, .5), N.eG4, busExt);
    // ----- CHUVA / CALOR / URAIVO / PAD
    N.rG = G(0); ligar(laco(B.chuva), bq('bandpass', 4300, .5), N.rG, busExt);
    N.hG = G(0); N.hG2 = G(0); ligar(laco(B.rosa), bq('bandpass', 700, .6), N.hG, busExt); ligar(laco(B.estalo), bq('bandpass', 3200, .5), N.hG2, busExt);
    N.howB = bq('bandpass', 400, 13); N.howG = G(0); ligar(laco(B.rosa), N.howB, N.howG, busExt);
    const hl = osc('sine', .13), hlg = G(120); hl.connect(hlg); hlg.connect(N.howB.frequency); N.howLg = hlg;
    N.pad = [0, 1, 2, 3].map(i => { const o = osc(i % 2 ? 'triangle' : 'sine', 55 * (1 + i * .5)); const g = G(0); const f = bq('lowpass', 700, .4); const l = osc('sine', .05 + i * .037), lg = G(0); l.connect(lg); lg.connect(g.gain); ligar(o, g, f, busExt); return { o, g, lg }; });
    N.padG = G(0); // ganho geral do pad (aplicado nos g via valor base)
    // ----- CARGA DA DOBRA
    N.cO = osc('sawtooth', 80); N.cF = bq('lowpass', 300, .8); N.cG = G(0); N.cS = osc('sine', 50); N.cSg = G(0); ligar(N.cO, N.cF, N.cG, busExt); ligar(N.cS, N.cSg, busExt); N.cGc = G(0); N.cF.connect(N.cGc); N.cGc.connect(busCab);
    // ----- CABINE
    N.humG = G(.012); ligar(laco(B.marrom), bq('lowpass', 170, .5), N.humG, busCab);
    [[50, .5], [100.3, .38], [150.2, .1], [400, .018]].forEach(([f, v]) => { const g = G(v * .014); ligar(osc('sine', f), g, busCab); });
    ligar(laco(B.rosa), bq('bandpass', 650, .45), G(.006), busCab);                                            // ventilação
    N.whiB = bq('bandpass', 420, 8); N.whiG = G(0); ligar(laco(B.rosa), N.whiB, N.whiG, busCab);                  // turbina
    N.canB = bq('bandpass', 1500, 22); N.canG = G(0); ligar(laco(B.rosa), N.canB, N.canG, busCab);               // assobio da canopy
    N.rmG = G(0); ligar(laco(B.marrom), bq('lowpass', 105, .7), N.rmG, busCab);                                 // rumor da estrutura
    N.rcG = G(0); ligar(laco(B.chuva), bq('bandpass', 2600, .6), N.rcG, busCab);                                // chuva na canopy
    pronto = true;
  }
  function pronta() {
    if (!ctx) {
      try { ctx = window.__criarAudioCtx ? window.__criarAudioCtx() : new (window.AudioContext || window.webkitAudioContext)(); iniciar(); } catch (e) { ctx = null; pronto = false; try { console.warn('áudio indisponível', e); } catch (_) {} }
    }
    if (ctx && !pausado && ctx.state === 'suspended' && ctx.resume && !ctx.startRendering) { try { const p = ctx.resume(); if (p && p.catch) p.catch(() => {}); } catch (_) {} }
    return ctx;
  }

  // ---------- eventos "físicos" ----------
  function rangido(inten) { // estrutura rangendo: fricção "pega e solta" (stick-slip) com ressonâncias de metal
    if (!pronto) return; const t = ctx.currentTime + .005, dur = rnd(.22, .5) + .5 * inten * Math.random(), pico = (.05 + .09 * clamp(inten, 0, 1.4));
    const o = ctx.createOscillator(), f1 = bq('bandpass', rnd(380, 900), 7), f2 = bq('bandpass', rnd(1100, 2300), 9), g = ctx.createGain(), g2 = G(.45); o.type = 'sawtooth';
    let tt = 0, f = rnd(52, 150); o.frequency.setValueAtTime(f, t);
    g.gain.setValueAtTime(0, t);
    while (tt < dur) { const passo = rnd(.012, .042); tt += passo; f = clamp(f * (1 + (Math.random() - .5) * .3 + (Math.random() < .5 ? .07 : -.1)), 38, 440); o.frequency.linearRampToValueAtTime(f, t + tt);
      const env = Math.sin(Math.PI * clamp(tt / dur, 0, 1)); g.gain.linearRampToValueAtTime(pico * env * (Math.random() < .25 ? .15 : rnd(.45, 1)), t + tt); }
    g.gain.linearRampToValueAtTime(0, t + dur + .03);
    o.connect(f1); o.connect(f2); f1.connect(g); f2.connect(g2); g2.connect(g); g.connect(busCab); g.connect(revIn); o.start(t); o.stop(t + dur + .06);
  }
  function chacoalhar(inten) { // peças soltas batendo: salvas curtas de estalos de plástico/metal
    if (!pronto) return; const t = ctx.currentTime + .004, n = 2 + Math.floor(Math.random() * 3 + inten * 3);
    for (let k = 0; k < n; k++) { const tk = t + k * rnd(.025, .075); sopro(busCab, tk, B.branco, rnd(.02, .05), rnd(1100, 3400), 0, 2.4, .05 + .06 * clamp(inten, 0, 1.2), 'bandpass', .002); if (Math.random() < .45) pip(busCab, tk, rnd(160, 260), rnd(70, 110), .07, .05 * clamp(inten, 0, 1), 'sine', .002); }
  }
  function pancada(a = .5) { // solavanco (turbulência, bolsão de ar, batida)
    if (!pronto) return; const t = ctx.currentTime + .003, v = clamp(a, 0, 1.4);
    pip(busCab, t, 110, 38, .3, .2 * v, 'sine', .004); sopro(busExt, t, B.marrom, .35, 380, 90, .5, .28 * v, 'lowpass', .006);
    if (fp) { chacoalhar(v); if (Math.random() < .7) setTimeout(() => rangido(v), rnd(40, 160)); } else sopro(busExt, t, B.rosa, .3, 900, 300, .8, .08 * v, 'bandpass', .02);
  }
  function tink(q) { // metal se dilatando: tique seco com toque de ressonância
    if (!pronto) return; const t = ctx.currentTime + .002, f = rnd(1300, 3200);
    pip(busCab, t, f, f * .96, rnd(.05, .15), .03 + .05 * q, 'sine', .001); sopro(busCab, t, B.branco, .012, 4500, 0, .6, .04 + .05 * q, 'highpass', .001);
  }
  function gelo(q) { // cristais de gelo e geada nas bordas: estalinhos agudos e secos
    if (!pronto) return; const t = ctx.currentTime + .002, n = 1 + Math.floor(Math.random() * 3);
    for (let k = 0; k < n; k++) sopro(busCab, t + k * rnd(.01, .06), B.branco, rnd(.006, .02), rnd(5200, 9000), 0, .7, .035 + .04 * q, 'highpass', .001, rnd(-.6, .6));
  }
  function rcs(lado, v) { // sopro de manobra no vácuo: o gás sibila e o casco "bate"
    if (!pronto) return; const t = ctx.currentTime + .002, dur = rnd(.12, .3) * (.6 + v * .6), vol = .08 + .14 * clamp(v, 0, 1);
    sopro(busExt, t, B.branco, dur, rnd(3400, 4800), rnd(2000, 2800), 1.1, vol, 'bandpass', .004, clamp(lado * .7, -.85, .85)); pip(busCab, t, 82, 60, .12, .07 * v, 'sine', .003); pip(busExt, t, 120, 60, .1, .05 * v, 'sine', .003);
  }
  function bip(f, dur, vol, dest, quando = 0, tipo = 'sine') { if (!pronto) return; const t = ctx.currentTime + quando; pip(dest || busCab, t, f, f, dur, vol, tipo, .004); }
  function alarme(tipo) {
    if (!pronto) return;
    if (tipo === 'rad') { bip(1100, .1, .04, busCab, 0, 'square'); bip(780, .1, .04, busCab, .14, 'square'); } else if (tipo === 'solo') { bip(620, .2, .035, busCab, 0, 'sine'); } else { bip(900, .12, .03, busCab, 0, 'sine'); }
  }
  function trovao() {
    if (!pronto && !pronta()) return; const t = ctx.currentTime + .01, d = rnd(.8, 1.6);
    sopro(busExt, t, B.branco, .05, 2200, 600, .6, .5, 'highpass', .002);                                        // estalo
    sopro(busExt, t + .03, B.marrom, 2.6, 520, 70, .4, .9, 'lowpass', .05);                                      // rolagem grave
    sopro(busExt, t + d, B.marrom, 2.2, 360, 60, .4, .55, 'lowpass', .2); sopro(busExt, t + d * 1.7, B.marrom, 1.8, 280, 50, .4, .3, 'lowpass', .3);
    if (fp) pip(busCab, t + .02, 90, 36, .6, .18, 'sine', .01);
  }

  // ---------- ATUALIZAÇÃO POR QUADRO ----------
  let rateS = 0, rateP = 0, creakT = 0, rattleT = 0, tinkT = 0, geloT = 0, alarmeT = 0, geigerT = 0, respT = 0, pingT = 6, blipT = 14, rcsCool = 0, onsetCool = 0, wasB = 0, cargaV = -1, ambInst = null, ambId = null, perfAtual = '', trovT = 0;
  function atualizar(dt, s) {
    if (!ctx || !pronto) return;
    acc += dt; if (acc < .028) return; const d = acc; acc = 0;
    const t = ctx.currentTime, set = (p, v, tc = .12) => p.setTargetAtTime(v, t, tc);
    fp = !!s.fp;
    const rho = clamp(s.rho || 0, 0, 2), rhoE = Math.min(1, rho * 1.4), sp = clamp((s.speed || 0) / 180, 0, 1.35), hiper = !!s.hiper, Bo = s.boost ? 1 : 0, turb = s.turb || 0, calor = s.calor || 0, sunH = s.sunHeat || 0;
    const pn = perfilDe(s.corpo), pf = PERFIL[(s.altR !== undefined && s.altR > 14) ? 'vazio' : pn], near = 1 / (1 + (s.altR === undefined ? 0 : s.altR) / 2.5);
    // --- mistura 1ª / 3ª pessoa
    set(cabG.gain, fp ? 1 : 0, .15); set(extG.gain, (fp ? .62 : 1) * (.3 + .7 * rhoE), .15); // vácuo: o som de fora quase some (só sobra o que vibra pela estrutura) set(extLP.frequency, fp ? 520 + 1500 * rhoE * clamp(sp * 1.2, 0, 1) : 20000, .15);
    // --- vento
    const wL = hiper ? 0 : rhoE * Math.pow(sp, 1.3), wg = pf.wg === 0 ? 0 : (pf.wg || 1) * (pn === 'vazio' ? 0 : 1);
    set(N.wB.frequency, (170 + sp * 640) * (pf.wf || 1), .15); set(N.wBg.gain, .85 * wL * Math.max(wg, 0), .12); set(N.wHg.gain, .3 * Math.pow(wL, 1.7) * (pf.hiss || 0), .12);
    const gd = clamp(.1 + turb * .36 + (s.vento || 0) * .3, 0, .46); set(N.gust.gain, 1 - gd, .3); N.lfo.forEach((lg, i) => set(lg.gain, gd * (i ? .45 : .6), .3));
    set(N.panV.pan, clamp((s.ventoLado || 0) * .7, -.9, .9), .2);
    // --- giro: o fluxo de ar muda de lado / sopros de manobra no vácuo
    const cy = s.ctlYaw || 0, cp = s.ctlPitch || 0, rate = Math.hypot(cy, cp * .8); rateS += (rate - rateS) * (1 - Math.exp(-7 * d)); const dR = (rateS - rateP) / d; rateP = rateS;
    const wh = clamp(rateS / 2.2, 0, 1) * clamp(.15 + rhoE, 0, 1) * clamp(.35 + sp, 0, 1.2) * (hiper ? .4 : 1);
    set(N.whG.gain, .3 * wh, .07); set(N.whB.frequency, (300 + rateS * 330 + sp * 280 + clamp(dR, -8, 8) * 45) * (pf.wf > 1 ? 1.2 : 1), .08); set(N.panW.pan, clamp(cy * .4, -.85, .85), .1);
    rcsCool -= d; if (rhoE < .15 && !hiper && rcsCool <= 0 && Math.abs(dR) > 2.2) { rcs(sgn(cy), clamp(Math.abs(dR) / 7, .2, 1)); rcsCool = rnd(.07, .2); }
    // --- motor e carga
    const Bs = hiper ? .12 : Bo, ab = .3 + .7 * rhoE; // no vácuo o motor não tem ar para soar: chega abafado, pela estrutura (grave, sem o rugido)
    set(N.eLP.frequency, (190 + Bs * 520 + sp * 220) * (.45 + .55 * rhoE), .25); set(N.eG1.gain, .22 * Bs * (hiper ? .6 : 1) * (.6 + .4 * rhoE), .2); set(N.eG2.gain, .07 * Bs * ab, .2); set(N.eG3.gain, .06 * Bs * ab, .25);
    set(N.eO1.frequency, 50 + sp * 22, .2); set(N.eO2.frequency, 53 + sp * 22.5, .2); set(N.eG4.gain, .08 * Bs * (.35 + .65 * rhoE), .12);
    if (Bo && !wasB && fp) { chacoalhar(.5); pip(busCab, t, 70, 40, .35, .1, 'sine', .02); } wasB = Bo;
    if (cargaV >= 0) { set(N.cG.gain, .1, .05); set(N.cGc.gain, .5, .05); set(N.cO.frequency, 80 + cargaV * 640, .05); set(N.cF.frequency, 300 + cargaV * 3200, .05); set(N.cSg.gain, .05 + .08 * cargaV, .08); set(N.cS.frequency, 42 + cargaV * 90, .08); }
    else if (hiper) { const zz = .5 + .5 * Math.sin(t * 1.7); set(N.cG.gain, .035, .4); set(N.cGc.gain, .25, .4); set(N.cO.frequency, 55 + zz * 4, .3); set(N.cF.frequency, 380, .4); set(N.cSg.gain, .11, .4); set(N.cS.frequency, 33, .4); } // dobra: zumbido grave e estável da bolha
    else { set(N.cG.gain, 0, .08); set(N.cGc.gain, 0, .08); set(N.cSg.gain, 0, .1); }
    // --- cabine: turbina, canopy, rumor, chuva
    set(N.whiG.gain, (.008 + .03 * Bs) * (hiper ? 1.4 : 1) * (.5 + .5 * sp), .2); set(N.whiB.frequency, 330 + sp * 650 + Bs * 140, .2);
    set(N.canG.gain, .028 * Math.pow(wL, 1.4), .15); set(N.canB.frequency, 1100 + sp * 1800, .15);
    set(N.rmG.gain, .2 * (turb * 1.0 + .55 * Bs + sp * rhoE * .25 + (hiper ? .22 : 0) + calor * .4), .15);
    const chuva = s.chuva || 0; set(N.rG.gain, .24 * chuva * rhoE, .3); set(N.rcG.gain, .2 * chuva * rhoE, .3);
    // --- calor (reentrada, Sol) e "uivo" do mundo, pad, chuva
    const q = Math.max(calor, sunH * .9); set(N.hG.gain, .26 * q, .15); set(N.hG2.gain, .22 * q * q, .12);
    if (pf.howl) { set(N.howG.gain, pf.howlG * wL * (.6 + turb), .25); set(N.howB.frequency, (pf.howl[0] + pf.howl[1]) / 2, 1.5); set(N.howLg.gain, (pf.howl[1] - pf.howl[0]) / 2, 1.5); } else set(N.howG.gain, 0, .3);
    if (perfAtual !== (pn + (pf === PERFIL.vazio ? 'v' : ''))) { perfAtual = pn + (pf === PERFIL.vazio ? 'v' : ''); N.pad.forEach((p, i) => { const f = pf.pad[i % pf.pad.length] * (i >= pf.pad.length ? 2 : 1); p.o.frequency.setTargetAtTime(f, t, 1.8); }); }
    const vac = 1 - rhoE, padBase = fp ? (rhoE > .1 ? .05 * rhoE * (pf.padG || 0) : 0) : (pf.padG || .3) * (.04 + .035 * vac) * (.35 + .65 * near);
    N.pad.forEach((p, i) => { const pb = padBase / (1 + i * .35); set(p.g.gain, pb * .75, 1.2); set(p.lg.gain, pb * .25, 1.2); });
    // --- estresse estrutural: rangidos, chacoalhos, estalos térmicos
    const estr = clamp(Math.abs(cy) * .42 + Math.abs(cp) * .5 + ((s.g || 1) - 1) * .35 + turb * .75 + calor * .5 + (Bo && !hiper ? .1 : 0), 0, 1.6);
    creakT -= d; rattleT -= d; tinkT -= d; geloT -= d; alarmeT -= d; geigerT -= d; respT -= d; onsetCool -= d; pingT -= d; blipT -= d;
    if (fp) {
      if (estr > .28 && creakT <= 0) { rangido(estr); creakT = rnd(.45, 1.5) / (.4 + estr); }
      if (dR > 3.4 && onsetCool <= 0 && rateS > .35) { rangido(clamp(.6 + rateS * .3, 0, 1.4)); onsetCool = .7; }                     // início da curva: a estrutura "pega"
      else if (dR < -3.4 && onsetCool <= 0 && rateP > .2) { pip(busCab, t, 130, 70, .1, .06, 'sine', .003); sopro(busCab, t, B.branco, .03, 1600, 900, 2, .05, 'bandpass', .002); onsetCool = .5; } // fim: "clunk" leve
      if (turb > .14 && rattleT <= 0) { chacoalhar(turb * .6); rattleT = rnd(.8, 3.5) / (.3 + turb * 2.2); }
      if (q > .12 && tinkT <= 0) { tink(q * .6); tinkT = rnd(.3, 1.6) / (.3 + q * 3); }
      const fr = s.frio || 0; if (fr > .1 && geloT <= 0) { gelo(fr * .6); geloT = rnd(.8, 4) / (.3 + fr * 3); }
      if (rhoE < .05 && q < .1 && pingT <= 0) { tink(.12); pingT = rnd(70, 190); }                                   // contração térmica no vácuo (raro)
      if (blipT <= 0) { const f = rnd(1500, 2400); bip(f, .03, .004, busCab, 0, 'sine'); blipT = rnd(300, 900); } // avionics
      if ((s.alNivel || 0) > 0 && respT <= 0) { const tr = ctx.currentTime + .01, a = s.alNivel > 1 ? 1 : .6; sopro(busCab, tr, B.branco, .55, 700, 420, .9, .012 * a, 'bandpass', .22); respT = s.alNivel > 1 ? rnd(1.4, 1.9) : rnd(2.8, 3.8); } // respiração do piloto sob tensão
      if ((s.alRad || 0) > .1 && geigerT <= 0) { bip(rnd(2500, 4200), .012, .008 + .02 * s.alRad, busCab, 0, 'square'); geigerT = rnd(.03, .5) * (1.15 - s.alRad); } // contador Geiger: estala mais rápido com mais radiação
      if (s.alNivel === 2 && (s.alRad || 0) > .5 && alarmeT <= 0) { alarme('rad'); alarmeT = .9; }
      else if ((s.solo || q > .55) && alarmeT <= 0) { alarme(s.solo ? 'solo' : 'calor'); alarmeT = s.solo ? 1.8 : 2.4; }
    }
    // --- trovão eventual perto de tempestades (Júpiter/Vênus)
    trovT -= d; if ((pn === 'jupiter' || pn === 'venus') && rhoE > .3 && trovT <= 0) { trovao(); trovT = rnd(9, 24); } else if (trovT <= 0) trovT = 6;
    // --- ambiente do mundo na 3ª pessoa (emissão real transposta) e rádio na cabine
    atualizaAmbiente(d, s, pn, near, fp);
    atualizaRadio(d, s, fp);
  }

  function atualizaAmbiente(d, s, pn, near, fp3) {
    const querId = (fp3 || window.__semAmb) ? null : ((s.altR !== undefined && s.altR > 14) ? 'hidrogenio' : estacaoDoCorpo(s.corpo));
    if (querId !== ambId) { if (ambInst) ambInst.parar(); ambInst = querId ? criaEstacao(querId, busExt) : null; ambId = querId; }
    if (ambInst) { ambInst.tick(d); const alvo = (.55 + .45 * near) * .45 * (ESTACOES.find(e => e.id === ambId) || { niv: 1 }).niv; ambInst.out.gain.setTargetAtTime(alvo, ctx.currentTime, .6); }
  }

  function atualizaRadio(d, s, fp3) {
    const t = ctx.currentTime, tocando = R.on && fp3;
    set0(busRadio, 1); radioG.gain.setTargetAtTime(tocando ? .85 * R.volume : 0, t, .08);
    // --- movimento do dial
    const desejado = (s.altR !== undefined && s.altR > 14) ? POR_ID.hidrogenio : POR_ID[estacaoDoCorpo(s.corpo)];
    if (R.modo === 'auto' && desejado && Math.abs(R.lf - desejado.lf) > .002 && R.dir === 0 && R.alvo === null) R.alvo = desejado.lf;
    let mov = 0;
    if (R.dir !== 0) { // sintonia manual contínua com ímã nas estações
      let v = 1.1 * R.dir, near = 9; for (const e of ESTACOES) near = Math.min(near, Math.abs(R.lf - e.lf));
      const mag = near < SIG * 2.2 ? .25 + .75 * near / (SIG * 2.2) : 1; mov = v * mag * d; R.lf = clamp(R.lf + mov, LF_MIN, LF_MAX); R.seg += d;
    } else if (R.alvo !== null) {
      const dif = R.alvo - R.lf, passo = Math.min(Math.abs(dif), (.9 + Math.abs(dif) * 2.2) * d); mov = Math.sign(dif) * passo; R.lf += mov; if (Math.abs(R.alvo - R.lf) < .0015) { R.lf = R.alvo; R.alvo = null; }
    }
    const vel = Math.abs(mov) / Math.max(d, .001);
    // --- estações audíveis
    let lock = 0, lockE = null, nearAbs = 9, nearE = null;
    for (const e of ESTACOES) {
      const dl = R.lf - e.lf, a = Math.abs(dl); if (a < nearAbs) { nearAbs = a; nearE = e; }
      const g = Math.exp(-(dl / SIG) * (dl / SIG)); if (g > lock) { lock = g; lockE = e; }
      const ativa = R.inst[e.id];
      if (tocando && a < SIG * 5) {
        if (!ativa) R.inst[e.id] = criaEstacao(e.id, busRadio);
        const inst = R.inst[e.id], dist = e.corpo && s.altRDe ? s.altRDe(e.corpo) : null, forca = dist === null || dist === undefined ? .85 : .5 + .5 / (1 + dist / 2.5);
        inst.tick(d); inst.out.gain.setTargetAtTime(g * forca * e.niv * (1 + (s.fadeR || 0)), t, .04);
      } else if (ativa && (!tocando || a > SIG * 7)) { ativa.parar(); delete R.inst[e.id]; }
    }
    R.trava += (lock - R.trava) * (1 - Math.exp(-8 * d)); R.travaId = lock > .5 ? lockE.id : null; R.sinal = lock;
    if (R.travaId !== R.ultLock) { if (R.travaId && R.aoTravar) { try { R.aoTravar(lockE, fmtF(lockE.kHz)); } catch (_) {} } R.ultLock = R.travaId; R.mostrarT = 4; }
    R.mostrarT = Math.max(0, R.mostrarT - d);
    // --- estática, apito de batimento e "peneira" ao girar o dial
    const forcaTr = lock * (lockE && lockE.corpo && s.altRDe ? (.5 + .5 / (1 + (s.altRDe(lockE.corpo) || 0) / 2.5)) : .85);
    const est = tocando ? (.018 + .03 * (1 - forcaTr) + .05 * clamp(vel / 3, 0, 1)) : 0;
    N.estG.gain.setTargetAtTime(est, t, .06); N.estB.frequency.setTargetAtTime(900 + (R.lf / LF_MAX) * 2600 + clamp(vel, 0, 4) * 500, t, .06);
    const het = tocando && nearAbs < SIG * 4 && nearAbs > SIG * .35 && (vel > .05 || R.dir !== 0);
    N.hetG.gain.setTargetAtTime(het ? .003 * (1 - nearAbs / (SIG * 4)) : 0, t, .04); N.hetO.frequency.setTargetAtTime(120 + Math.min(nearAbs / SIG, 4) * 780, t, .03);
    if (tocando && Math.random() < d * .1) estalos(busRadio, t, .02, 1);                           // estalinhos de atmosfera, bem leves
  }
  const set0 = (p, v) => { p.gain.setTargetAtTime(v, ctx.currentTime, .05); };

  // ---------- API ----------
  Object.assign(api, {
    destravar() { pronta(); },
    pausar(v) { pausado = !!v; if (!ctx || ctx.startRendering) return; try { const p = v ? ctx.suspend() : ctx.resume(); if (p && p.catch) p.catch(() => {}); } catch (_) {} }, // aba em segundo plano: silêncio total
    mutar(v) { mudo = !!v; if (mg) mg.gain.setTargetAtTime(mudo ? 0 : .85, ctx.currentTime, .03); },
    get mudo() { return mudo; },
    atualizar, pancada,
    carga(f) { cargaV = f; },                              // f<0 desligado; 0..1 sobe até a dobra (aplicado em atualizar)
    // compatibilidade com chamadas antigas (o jogo agora usa atualizar)
    motor() {}, vento() {},
    // eventos de jogo
    anel(combo = 1) { if (!pronta()) return; const f = 523 * Math.pow(2, PEN[Math.min(Math.max(combo, 1) - 1, PEN.length - 1)] / 12), t = ctx.currentTime;
      [[1, .22, .9], [2.76, .09, .45], [5.4, .05, .25], [8.93, .03, .16]].forEach(([r, v, dur]) => pip(busFx, t, f * r, f * r * 1.002, dur, v, 'sine', .003));
      pip(busFx, t + .015, f * 2, f * 2, .22, .07, 'triangle', .004); if (combo >= 5) { pip(busFx, t + .05, f * 3, f * 3.01, .35, .05, 'sine', .004); pip(busFx, t + .09, f * 4, f * 4, .3, .03, 'sine', .004); } },
    boost() { if (!pronta()) return; const t = ctx.currentTime; [392, 523, 659, 784].forEach((f, i) => pip(busFx, t + i * .07, f, f, .16, .09, 'triangle', .005)); pip(busFx, t + .3, 784, 1568, .3, .06, 'triangle', .01); sopro(busFx, t, B.rosa, .5, 600, 3000, 1, .05, 'bandpass', .05); },
    nivel() { if (!pronta()) return; const t = ctx.currentTime; [523, 659, 784, 1046].forEach((f, i) => { pip(busFx, t + i * .09, f, f, .5, .12, 'sine', .004); pip(busFx, t + i * .09, f * 2.76, f * 2.76, .25, .035, 'sine', .004); }); },
    warpIn() { if (!pronta()) return; const t = ctx.currentTime; sopro(busExt, t, B.rosa, 1, 300, 5200, 1.2, .35, 'bandpass', .5); pip(busExt, t, 60, 220, .9, .22, 'sawtooth', .3); pip(busExt, t + .75, 70, 28, 1.2, .5, 'sine', .01); sopro(busExt, t + .75, B.marrom, 1, 600, 80, .5, .5, 'lowpass', .01); pip(busCab, t + .75, 60, 26, 1.3, .3, 'sine', .01); },
    // emissor da bolha encaixando no casco: "clunk" metálico curto (cab: ouvido de dentro da nave)
    encaixe(v = 1, cab) { if (!pronta()) return; const t = ctx.currentTime, bus = cab ? busCab : busExt; pip(bus, t, 190, 85, .09, .1 * v, 'square', .002); pip(bus, t, 1300, 900, .04, .035 * v, 'sine', .001); sopro(bus, t, B.branco, .05, 2600, 1800, 3, .04 * v, 'bandpass', .002); },
    // outra nave entrando/saindo da dobra ao longe: estrondo grave (o som chega depois da luz)
    dobraLonge(dist, chegada) { if (!pronta()) return; const t = ctx.currentTime, v = clamp(1 - dist / 7000, .06, 1); pip(busExt, t, chegada ? 90 : 70, 28, 1.3, .3 * v, 'sine', .01); sopro(busExt, t, B.marrom, 1.1, 600, 70, .6, .4 * v, 'lowpass', .01); sopro(busExt, t, B.rosa, .8, chegada ? 4000 : 700, chegada ? 300 : 3500, 1.4, .12 * v, 'bandpass', .03); },
    // nave em dobra passando perto: zumbido rápido que sobe e desce (efeito "carro passando")
    passagem(k) { if (!pronta()) return; const t = ctx.currentTime, v = clamp(k, .05, 1); sopro(busExt, t, B.rosa, .35, 500, 2600, 1.6, .18 * v, 'bandpass', .25); sopro(busExt, t + .3, B.rosa, .5, 2600, 300, 1.6, .18 * v, 'bandpass', .01); pip(busExt, t + .25, 120, 45, .5, .12 * v, 'sawtooth', .02); },
    warpOut() { if (!pronta()) return; const t = ctx.currentTime; sopro(busExt, t, B.rosa, 1.1, 5200, 260, 1.2, .3, 'bandpass', .02); pip(busExt, t, 220, 55, 1, .2, 'sawtooth', .02); pip(busExt, t + .05, 50, 26, 1.1, .35, 'sine', .01); pip(busCab, t + .05, 50, 24, 1.2, .26, 'sine', .01); },
    // ---- viagem de portal (cena cinematográfica): subida de energia na aproximação, abertura, travessia, saída e fecho
    portalSobe(dur) { if (!pronta()) return; const t = ctx.currentTime; sopro(busExt, t, B.rosa, dur, 160, 3400, 1.3, .22, 'bandpass', dur * .7); pip(busExt, t, 48, 170, dur, .16, 'sawtooth', dur * .8); pip(busCab, t, 60, 220, dur, .1, 'sine', dur * .8); },
    portalAbre(e = 0) { if (!pronta()) return; const t = ctx.currentTime, f = [392, 330, 440, 294][e % 4]; sopro(busExt, t, B.rosa, .9, 400, 5200, 1.6, .28, 'bandpass', .05); pip(busExt, t, f * .5, f * 2, .7, .2, 'sine', .02);
      for (let k = 0; k < 4; k++) pip(busExt, t + .08 * k + .05, f * Math.pow(2, k / 3), f * Math.pow(2, k / 3) * 1.01, .5, .1, 'triangle', .01); pip(busExt, t, 55, 30, .8, .3, 'sine', .01); },
    portalCruza() { if (!pronta()) return; const t = ctx.currentTime; sopro(busExt, t, B.rosa, 1.3, 7000, 140, 1.1, .38, 'bandpass', .02); pip(busExt, t, 180, 40, 1.2, .3, 'sawtooth', .01); pip(busExt, t + .02, 42, 24, 1.6, .5, 'sine', .005); pip(busCab, t, 60, 26, 1.4, .3, 'sine', .005);
      [523, 659, 784].forEach((f, k) => pip(busExt, t + .12 + k * .05, f, f * 1.5, .9, .07, 'sine', .02)); },
    portalSai(e = 0) { if (!pronta()) return; const t = ctx.currentTime; sopro(busExt, t, B.branco, .5, 6000, 900, 1.2, .32, 'bandpass', .003); sopro(busExt, t + .05, B.rosa, 1.2, 600, 4200, 1.3, .26, 'bandpass', .3);
      pip(busExt, t, 90, 30, .8, .4, 'sine', .004); pip(busExt, t + .1, 330 + e * 40, 1320 + e * 80, .9, .12, 'triangle', .02); for (let k = 0; k < 5; k++) pip(busExt, t + .15 + k * .06, rnd(1400, 3200), rnd(900, 2000), .25, .05, 'sine', .004); },
    portalFecha() { if (!pronta()) return; const t = ctx.currentTime; pip(busExt, t, 700, 80, .45, .16, 'sine', .005); sopro(busExt, t, B.rosa, .4, 3200, 300, 1.2, .14, 'bandpass', .01); },
    tick() { if (!pronta()) return; bip(700, .05, .03, busFx, 0, 'sine'); },
    pedra(v = .5) { if (!pronta()) return; const t = ctx.currentTime; tink(v * .8); pip(busExt, t, rnd(900, 1600), rnd(400, 700), .05, .05 * v, 'sine', .001); sopro(busExt, t, B.branco, .02, 3000, 0, 1.2, .06 * v, 'bandpass', .001); }, // pedrinha batendo no casco (cinturões)
    bate() { if (!pronta()) return; const t = ctx.currentTime; pip(busExt, t, 150, 34, .35, .3, 'sine', .003); pip(busCab, t, 120, 30, .4, .3, 'sine', .003); sopro(busExt, t, B.branco, .12, 2200, 700, 1.1, .22, 'bandpass', .002); sopro(busExt, t, B.marrom, .4, 500, 90, .5, .35, 'lowpass', .004);
      if (fp) { chacoalhar(1); setTimeout(() => rangido(1), 70); setTimeout(() => rangido(.7), 330); } },
    falha() { if (!pronta()) return; const t = ctx.currentTime; pip(busFx, t, 440, 55, 1, .14, 'sawtooth', .01); pip(busFx, t + .15, 330, 40, 1.1, .1, 'sawtooth', .01); pip(busExt, t, 80, 26, 1.4, .35, 'sine', .01); [0, .3, .6].forEach(k => bip(880, .14, .06, busFx, k, 'triangle')); },
    trovão: trovao,
    // ---- fenômenos espaciais (procedurais)
    wormhole(fase) { if (!pronta()) return; const t = ctx.currentTime;
      if (fase === 'surge') { sopro(busExt, t, B.rosa, 1.6, 260, 620, 6, .05, 'bandpass', .4); pip(busFx, t, 180, 360, 1.2, .05, 'triangle', .5); }
      else if (fase === 'entra') { // varredura de filtro subindo e estalo no corte
        sopro(busExt, t, B.rosa, .5, 180, 7200, 3.2, .34, 'bandpass', .3); pip(busExt, t, 55, 640, .5, .2, 'sawtooth', .3);
        sopro(busFx, t + .5, B.branco, .09, 5200, 900, 1.1, .3, 'bandpass', .001); pip(busExt, t + .5, 120, 30, .35, .3, 'sine', .002); }
      else { sopro(busExt, t, B.rosa, .9, 7000, 220, 2.4, .26, 'bandpass', .01); pip(busExt, t, 900, 70, .8, .14, 'sawtooth', .01); } },
    estilingue() { if (!pronta()) return; const t = ctx.currentTime; sopro(busExt, t, B.rosa, .9, 400, 3200, 1.6, .2, 'bandpass', .12); pip(busExt, t, 90, 240, .7, .1, 'sawtooth', .2); },
    radioRuido(f = 1) { if (!pronta() || !R.on) return; sopro(busRadio, ctx.currentTime, B.rosa, .3 + .25 * f, 3400, 700, .6, .1 * Math.min(1.4, f), 'bandpass', .004); },
    cosmico(tipo) { if (!pronta()) return; const t = ctx.currentTime;
      if (tipo === 'tempestade') { sopro(busExt, t, B.marrom, 2.2, 140, 50, .8, .3, 'lowpass', .6); pip(busExt, t, 70, 40, 2, .16, 'sine', .5); }
      else if (tipo === 'flash') { pip(busExt, t, 300, 38, .6, .22, 'sine', .005); sopro(busFx, t, B.branco, .15, 3000, 400, 1, .12, 'bandpass', .004); }
      else sopro(busFx, t, B.branco, .35, 6000, 1800, 2, .07, 'bandpass', .02, (Math.random() * 2 - 1) * .8); },
    // ---- rádio
    radioLigar(v) { R.on = v === undefined ? !R.on : !!v; salvaRadio(); R.mostrarT = 4; if (pronta()) { pulsoEstatico(true); } return R.on; },
    radioProcurar(dir) { const e = vizinha(dir); R.modo = 'manual'; R.alvo = e.lf; R.mostrarT = 4; if (pronta()) pulsoEstatico(false); return e; },
    radioSintonia(dir) { R.dir = dir; if (dir) { R.modo = 'manual'; R.alvo = null; R.seg = 0; R.mostrarT = 4; if (pronta()) pulsoEstatico(true); } else { let n = null, dm = 9; for (const e of ESTACOES) { const a = Math.abs(R.lf - e.lf); if (a < dm) { dm = a; n = e; } } if (n && dm < SIG * 3) R.alvo = n.lf; } },
    radioAuto() { R.modo = 'auto'; R.alvo = null; R.dir = 0; R.mostrarT = 4; if (pronta()) pulsoEstatico(false); },
    radioIr(id) { const e = POR_ID[id]; if (!e) return; R.modo = 'manual'; R.alvo = null; R.dir = 0; R.lf = e.lf; R.mostrarT = 4; },
    aoSintonizar(fn) { R.aoTravar = fn; },
    radioInfo() { const e = R.travaId ? POR_ID[R.travaId] : null; return { on: R.on, auto: R.modo === 'auto', kHz: Math.exp(R.lf), txt: fmtF(Math.exp(R.lf)), lf: R.lf, lfMin: LF_MIN, lfMax: LF_MAX, nome: e ? e.nome : '', trava: R.trava, estacoes: ESTACOES, mostrar: R.mostrarT > 0 }; },
    micro() { if (!pronto) return; const t = ctx.currentTime + .002; tink(1); pip(busCab, t, 150, 60, .14, .09, 'sine', .002); sopro(busCab, t, B.branco, .05, 3000, 0, .8, .06, 'highpass', .001); }, // micrometeoroide no casco
    sintonia() { return true; },
    perfilDe,
  });
  return api;
})();

return AudioFX;
}
export function criaRiscos(THREE, Cena, Utils, CENTRO) {
const scene = Cena.scene;
const NMET = Cena.lite ? 10 : 18, metPos = new Float64Array(NMET * 6), metCor = new Float64Array(NMET * 6), mets = [];
  const gMet = new THREE.BufferGeometry();
  gMet.setAttribute('position', new THREE.BufferAttribute(metPos, 3)); gMet.setAttribute('color', new THREE.BufferAttribute(metCor, 3));
  const meteoros = new THREE.LineSegments(gMet, new THREE.LineBasicMaterial({ vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }));
  meteoros.frustumCulled = false; scene.add(meteoros);
  for (let i = 0; i < NMET; i++) mets.push({ p: new THREE.Vector3(), v: new THREE.Vector3(), vida: 0, dur: 1, L: 1, r: 1, g: 1, b: 1 });
  const metSt = { prox: 2 };
  const _mUp = new THREE.Vector3(), _mA = new THREE.Vector3(), _mB = new THREE.Vector3();
  function lancarMeteoro(m, cp, naTerra) {
    if (naTerra) { // alto no céu, quase na horizontal, caindo de leve
      _mUp.copy(cp).sub(CENTRO).normalize();
      _mA.set(Math.random() - .5, Math.random() - .5, Math.random() - .5).addScaledVector(_mUp, -_mA.dot(_mUp)).normalize();
      _mB.crossVectors(_mUp, _mA);
      m.p.copy(cp).addScaledVector(_mUp, 1500 + Math.random() * 2500).addScaledVector(_mA, (Math.random() - .5) * 5000).addScaledVector(_mB, (Math.random() - .5) * 5000);
      m.v.copy(_mA).multiplyScalar(-1).addScaledVector(_mB, (Math.random() - .5) * .6).addScaledVector(_mUp, -.35).normalize().multiplyScalar(2500 + Math.random() * 2500);
      m.r = 1; m.g = .9; m.b = .75;
    } else { // no espaço: passa pela vizinhança da nave
      _mA.set(Math.random() - .5, Math.random() - .5, Math.random() - .5).normalize();
      m.p.copy(cp).addScaledVector(_mA, 700 + Math.random() * 2600);
      _mB.set(Math.random() - .5, Math.random() - .5, Math.random() - .5).multiplyScalar(1200).add(cp).sub(m.p).normalize();
      m.v.copy(_mB).multiplyScalar(900 + Math.random() * 1600);
      const quente = Math.random() < .4; m.r = 1; m.g = quente ? .7 : .92; m.b = quente ? .45 : 1;
    }
    m.dur = m.vida = .8 + Math.random() * 1.4; m.L = .07 + Math.random() * .05;
  }
  function atualizarMeteoros(dt, cp, vis) {
    const naTerra = cp.distanceTo(CENTRO) < Config.terraR * 2.2;
    metSt.prox -= dt;
    if (metSt.prox <= 0 && vis > .05) {
      const m = mets.find(x => x.vida <= 0); if (m) lancarMeteoro(m, cp, naTerra);
      metSt.prox = 1.2 + Math.random() * 2.8;
    }
    let algum = false;
    for (let i = 0; i < NMET; i++) {
      const m = mets[i], j = i * 6;
      if (m.vida > 0) {
        m.vida -= dt; m.p.addScaledVector(m.v, dt);
        const f = Math.sin(Math.PI * Utils.clamp(1 - m.vida / m.dur, 0, 1)) * vis; // acende, brilha e some
        metPos[j] = m.p.x; metPos[j + 1] = m.p.y; metPos[j + 2] = m.p.z;
        metPos[j + 3] = m.p.x - m.v.x * m.L; metPos[j + 4] = m.p.y - m.v.y * m.L; metPos[j + 5] = m.p.z - m.v.z * m.L;
        metCor[j] = m.r * f; metCor[j + 1] = m.g * f; metCor[j + 2] = m.b * f; metCor[j + 3] = metCor[j + 4] = metCor[j + 5] = 0;
        algum = true;
      } else { metCor[j] = metCor[j + 1] = metCor[j + 2] = 0; metPos[j] = metPos[j + 3] = cp.x; metPos[j + 1] = metPos[j + 4] = cp.y; metPos[j + 2] = metPos[j + 5] = cp.z; }
    }
    meteoros.visible = algum;
    if (algum) gMet.attributes.position.needsUpdate = gMet.attributes.color.needsUpdate = true;
  }
const NST = 260, sPos = new Float64Array(NST * 6), sOx = new Float64Array(NST), sOy = new Float64Array(NST), sD = new Float64Array(NST);
  for (let i = 0; i < NST; i++) {
    const a = Math.random() * 6.283, r = 120 + Math.random() * 260;
    sOx[i] = Math.cos(a) * r; sOy[i] = Math.sin(a) * r; sD[i] = 100 + Math.random() * 1400;
  }
  const gStreak = new THREE.BufferGeometry();
  gStreak.setAttribute('position', new THREE.BufferAttribute(sPos, 3));
  const streaks = new THREE.LineSegments(gStreak, new THREE.LineBasicMaterial({ color: 0xd6e9ff, transparent: true, opacity: .5, fog: false }));
  streaks.frustumCulled = false; streaks.visible = false; scene.add(streaks);
  const _u = new THREE.Vector3(), _v = new THREE.Vector3(), _up = new THREE.Vector3(0, 1, 0), _p = new THREE.Vector3();
  function atualizarStreaks(cp, dir, dt, frac) {
    _u.crossVectors(dir, _up);
    if (_u.lengthSq() < 1e-4) _u.set(1, 0, 0); else _u.normalize();
    _v.crossVectors(dir, _u);
    const len = 40 + 220 * frac; // quanto mais rápido, mais dilatado
    for (let i = 0; i < NST; i++) {
      sD[i] -= 48000 * dt * (.6 + .8 * frac); // riscos na velocidade visual (a dobra real é muito mais rápida)
      if (sD[i] < 60) { sD[i] = 1500; const a = Math.random() * 6.283, r = 120 + Math.random() * 260; sOx[i] = Math.cos(a) * r; sOy[i] = Math.sin(a) * r; }
      _p.copy(cp).addScaledVector(dir, sD[i]).addScaledVector(_u, sOx[i]).addScaledVector(_v, sOy[i]);
      const j = i * 6;
      sPos[j] = _p.x; sPos[j + 1] = _p.y; sPos[j + 2] = _p.z;
      sPos[j + 3] = _p.x - dir.x * len; sPos[j + 4] = _p.y - dir.y * len; sPos[j + 5] = _p.z - dir.z * len;
    }
    gStreak.attributes.position.needsUpdate = true;
  }

return { streaks, atualizarStreaks, atualizarMeteoros };
}
export const REL_VS = "\nuniform float uRelB;uniform vec3 uRelV;varying float vRelD;\nvec3 relV(vec3 mv){vRelD=1.;float b=uRelB;if(b<1e-4)return mv;vec3 n=uRelV;float R=length(mv);if(R<1e-6)return mv;\nvec3 d=mv/R;float c=dot(d,n);vec3 t=d-n*c;float lt=length(t);t=lt>1e-6?t/lt:vec3(0.);float c2=(c+b)/(1.+b*c);\nvRelD=(1.+b*c)*inversesqrt(1.-b*b);return (n*c2+t*sqrt(max(0.,1.-c2*c2)))*R;}\n", REL_FS = "\nuniform float uRelB;varying float vRelD;\nvec3 relCor(vec3 col){if(uRelB<1e-4)return col;float l=log2(max(vRelD,1e-3));\nvec3 az=vec3(.4,.62,1.),vi=vec3(.68,.42,1.),vm=vec3(1.,.36,.14);\nvec3 k=l>0.?mix(mix(vec3(1.),az,clamp(l*1.3,0.,1.)),vi,clamp(l-1.,0.,1.)):mix(vec3(1.),vm,clamp(-l*1.3,0.,1.));\nvec3 c=col*k;float m=max(c.r,max(c.g,c.b));return c*min(pow(vRelD,3.),1./max(m,1e-3));}\n";
