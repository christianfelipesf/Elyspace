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
