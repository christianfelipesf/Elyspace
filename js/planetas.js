'use strict';
/* Planetas — superfície procedural em shader (sem textura/sem costura, detalhe cresce ao chegar perto)
   + atmosfera por fresnel + dados físicos (gravidade, densidade do ar). */
const Planetas = (() => {
  const uSol = { value: new THREE.Vector3(0, 1, 0) }, uT = { value: 0 }, uHaze = { value: new THREE.Color(.6, .8, 1) }, uHazeK = { value: 0 };
  // Precisão: longe da origem (Marte fica a ~2e7 u) a posição de MUNDO em float32 tem erro de 1–2 u e o planeta "treme".
  // Tudo é calculado RELATIVO À CÂMERA: uRel (centro do mundo - câmera) vem do JS em double e a projeção usa modelViewMatrix.
  // tempestades permanentes · dir: lugar no globo (de manhã quando o jogo começa; o dia deles dura ~24 min) · r: raio (em raios do planeta) · olho e vento em u e u/s · cor no globo, tom das nuvens da parede (furacao.js)
  const FURACOES = { 'Júpiter': { dir: [-.98, -.17, -.3], r: .22, olho: 950, vento: 58, cor: [.78, .34, .2], tom: [1, .72, .56] }, Saturno: { dir: [.5, -.87, -.35], r: .075, olho: 420, vento: 40, cor: [.93, .8, .56], tom: [1.02, .92, .74] }, Netuno: { dir: [-.26, -.97, .4], r: .15, olho: 420, vento: 46, cor: [.13, .24, .62], tom: [.62, .76, 1.05] } };
  const uFo = { value: new THREE.Vector4() }; // forma dos mundos pela gravidade do universo (ver FORMA)
  const uMt = { value: new THREE.Matrix3() }; // mistura de cores de TODOS os mundos: noutra realidade o chão, o mar e o ar têm outras cores (universos.js)
  // CHÃO MOLHADO (ultra): 0 seco · 1 encharcado. O alfa gravado marca a água, e traco.js põe o reflexo nas poças
  const uMol = { value: 0 }, uPi = { value: new THREE.Vector2() }, RUM = 'float hM(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}float nM(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hM(i),hM(i+vec2(1,0)),f.x),mix(hM(i+vec2(0,1)),hM(i+vec2(1,1)),f.x),f.y);}';
  const molhar = mat => { mat.onBeforeCompile = sh => { sh.uniforms.uMol = uMol; sh.uniforms.uPi = uPi; sh.vertexShader = 'varying vec3 vMo;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvMo=vec3(position.xz,normal.y);');
    sh.fragmentShader = 'uniform float uMol;uniform vec2 uPi;varying vec3 vMo;' + RUM + '\n' + sh.fragmentShader.replace('#include <color_fragment>', '#include <color_fragment>\nfloat mw=uMol*smoothstep(.9,.98,vMo.z),pc=smoothstep(.62,.5,nM(vMo.xy*.09)*.65+nM(vMo.xy*.31+7.)*.35+.12*(1.-uMol));diffuseColor.rgb*=1.-mw*(.34+.2*pc);if(uPi.x>.05&&mw>.05){vec2 gq=vMo.xy*2.1;vec2 gi=floor(gq),gf=fract(gq)-.5;float h0=hM(gi),gp=fract(uPi.y*1.3+h0),gd=length(gf-.25*(vec2(h0,hM(gi+9.))-.5));diffuseColor.rgb+=mw*(.35+.65*pc)*step(1.-uPi.x,hM(gi+floor(uPi.y*1.3+h0)*3.1))*(1.-gp)*smoothstep(.05,.0,abs(gd-gp*.42))*.12*(1.-smoothstep(.25,.8,fwidth(gq.x)+fwidth(gq.y)));}').replace('#include <opaque_fragment>', '#include <opaque_fragment>\ngl_FragColor.a=1.-.02*mw*mix(.3,.9,pc);'); }; mat.customProgramCacheKey = () => 'molhado'; };
  const relCam = (mesh, u) => { const v = new THREE.Vector3(); mesh.onBeforeRender = (r, sc, cam) => { u.value.setFromMatrixPosition(mesh.matrixWorld).sub(v.setFromMatrixPosition(cam.matrixWorld)); }; };
  const FORMA = `uniform vec4 uFo;uniform float uR,uSeed,uGz;varying vec4 vDf;varying vec3 vNd;
float hF(vec3 p){p=fract(p*.3183099+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
float nF(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);return mix(mix(mix(hF(i),hF(i+vec3(1,0,0)),f.x),mix(hF(i+vec3(0,1,0)),hF(i+vec3(1,1,0)),f.x),f.y),mix(mix(hF(i+vec3(0,0,1)),hF(i+vec3(1,0,1)),f.x),mix(hF(i+vec3(0,1,1)),hF(i+vec3(1,1,1)),f.x),f.y),f.z);}
float batata(vec3 n){return 1.+uFo.y*((nF(n*1.25+uSeed)-.5)*.95+(nF(n*2.9+uSeed*2.)-.5)*.3+(nF(n*7.+uSeed)-.5)*.07);}
// uFo: x quebrado (a gravidade empurra: a crosta se abre em blocos), y irregular (sem peso para arredondar), z alisado (peso demais achata as montanhas)
vec3 forma(vec3 p,float d){vDf=vec4(p,1.);vNd=vec3(0.);float f=smoothstep(.12,.8,d/uR);if(f<=0.||uFo.x+uFo.y+uFo.z<.004)return p;float l=length(p);vec3 n=p/l,q=p; // rente à nave o chão é o de sempre: bate com a colisão
 if(uFo.x>0.&&uGz<.5){vec3 g=n*2.7+uSeed,b=floor(g-.5),m=vec3(0.);float a=9.,c=9.,h=0.;for(int i=0;i<8;i++){float k=float(i);vec3 e=b+vec3(mod(k,2.),mod(floor(k*.5),2.),floor(k*.25)),o=e+.5+(vec3(hF(e),hF(e+31.),hF(e+57.))-.5)*.75;float t=distance(g,o);if(t<a){c=a;a=t;m=o-uSeed;h=hF(e+11.);}else c=min(c,t);}
  float k=smoothstep(.02,.24,c-a),x=uFo.x*f;q=mix(p,n*l*mix(.42,1.+.02*nF(n*9.),k)+normalize(m)*uR*(.03+h*h*.42),x);vDf.w=1.-(1.-k)*x;}
 float y=uGz>.5?max(uFo.y,uFo.x*1.3):uFo.y;if(y>0.){float s=y/max(uFo.y,1e-3),r=1.+(batata(n)-1.)*(uFo.y>0.?s:0.);if(uFo.y<=0.)r=1.+y*((nF(n*1.6+uSeed)-.5)*.8+(nF(n*4.+uSeed)-.5)*.4);q*=mix(1.,r,f);
  if(uFo.y>0.){vec3 t1=normalize(cross(n,vec3(.31,.9,.29))),t2=cross(n,t1),a=normalize(n+t1*.06),b2=normalize(n+t2*.06);vNd=normalize(mix(n,normalize(cross(a*batata(a)-n*r,b2*batata(b2)-n*r)),f));}}
 if(uFo.z>0.)q=mix(q,n*(uR+(l-uR)*.12),uFo.z*f);vDf.xyz=q;return q;}
`;
  const VS = FORMA + 'attribute float aH,aC;attribute vec3 aQ;uniform vec3 uRel,uSol;varying vec3 vP,vW,vNm,vQ,vSl;varying float vH,vCid;void main(){vP=position;vH=aH;vQ=aQ;vCid=aC;vNm=normal;mat3 M=mat3(modelMatrix);vW=(M*position+uRel)*M;vSl=uSol*M;vec3 pD=forma(position,length(M*position+uRel));\n#define position pD\nvW=(M*position+uRel)*M;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}'; // vW e vSl (rumo do Sol) nos eixos do próprio mundo: Urano gira deitado
  const NZ = `precision highp float;
#define OCT ${Cena.cru ? 4 : Cena.lite ? 5 : 8}
#define CRU ${Cena.cru ? 1 : 0}
#define ULT ${Cena.ultra ? 1 : 0}
#define DETF ${Cena.lite ? '.5' : 'vn(Pr*.85+1.)'}
uniform float uR,uSeed;
float hs(vec3 p){p=fract(p*.3183099+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
float vn(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);
return mix(mix(mix(hs(i),hs(i+vec3(1,0,0)),f.x),mix(hs(i+vec3(0,1,0)),hs(i+vec3(1,1,0)),f.x),f.y),mix(mix(hs(i+vec3(0,0,1)),hs(i+vec3(1,0,1)),f.x),mix(hs(i+vec3(0,1,1)),hs(i+vec3(1,1,1)),f.x),f.y),f.z);}
float fbm(vec3 p,float px){float a=.5,s=0.,f=1.;for(int i=0;i<OCT;i++){float w=clamp(6.2832*uR/(2.2*f)/px*.4-.5,0.,1.);if(w<=0.){s+=a;break;}s+=a*(w*vn(p*f+uSeed)+(1.-w)*.5);f*=2.03;a*=.5;}return s;}`;
  const fsDe = ALI => `#define ALI ${ALI}
` + NZ + (ALI ? CORES_A : CORES_T) + (Pbr.GLSL ? '\n#define PBR 1' + Pbr.GLSL + 'uniform vec3 uPl;' : '') + `uniform mat3 uMt;uniform vec4 uFo;varying vec4 vDf;varying vec3 vNd;uniform vec4 uFu;uniform vec3 uFc,uAnN,uAnR;uniform float uK,uCap,uF,uMg,uVis,uT,uAtmI;uniform vec3 uA,uB,uC,uAtm,uSol,uHaze;uniform float uHazeK,uLz,uBr,uMol;uniform vec2 uPi;uniform vec3 uXd,uXc;uniform vec4 uBa,uBb;varying vec3 vP,vW,vNm,vQ,vSl;varying float vH,vCid;
#ifdef PBR
// placas de gelo (Voronoi 2D): x = distância até a borda da placa, y = sorteio da placa
vec2 h22(vec2 p){vec3 q=fract(vec3(p.xyx)*vec3(.1031,.103,.0973));q+=dot(q,q.yzx+33.33);return fract((q.xx+q.yz)*q.zy);}
vec2 placas(vec2 x){vec2 n=floor(x),f=fract(x),mg=vec2(0.),mr=vec2(0.);float md=8.,id=0.;
 for(int j=-1;j<=1;j++)for(int i=-1;i<=1;i++){vec2 g=vec2(i,j),r=g+h22(n+g)*.9+.05-f;float d=dot(r,r);if(d<md){md=d;mr=r;mg=g;id=h22(n+g+7.).x;}}
 md=8.;for(int j=-2;j<=2;j++)for(int i=-2;i<=2;i++){vec2 g=mg+vec2(i,j),r=g+h22(n+g)*.9+.05-f,k=r-mr;if(dot(k,k)>1e-4)md=min(md,dot(.5*(mr+r),normalize(k)));}
 return vec2(md,id);}
#endif
float lodW(float tam,float px){return clamp(tam/px*.25-.5,0.,1.);}
void main(){
{vec3 b=normalize(vP);if(dot(b,uBa.xyz)>uBa.w||dot(b,uBb.xyz)>uBb.w)discard;} // bocas do túnel (fundo.js)
vec3 N=normalize(vP),V=normalize(-vW),L=normalize(vSl),Nm=N; // vW: posição relativa à câmera
float brP=0.,rgP=.8;
#ifdef PBR
vec3 dX=dFdx(vP),dY=dFdy(vP);
#endif
#ifdef PBR
gVp=V;gPx=.05*uPbr*(1.-smoothstep(28.,95.,length(vW))); // perto: as saliências da foto escondem o que está atrás delas
#endif
float dist=length(vW),px=max(.03,dist*.0025),ep=max(px/uR,.0003);
vec3 q=N*2.2,Lt=normalize(L-N*dot(L,N)+1e-4),col=vec3(.5);
float gel=0.,mar=0.,lat=abs(N.y),sh=1.,spec=0.,em=0.,h=0.,roG=0.,lights=0.,fres=0.,acende=.5;vec3 carro=vec3(0.),bioV=vec3(0.);float noiteC=1.-smoothstep(-.12,.0,dot(N,normalize(vSl)));
if(uK<.5){
 {Nm=normalize(vNm);h=vH;
  vec3 Pw=N*uR;float perto=CRU==1?0.:1.-smoothstep(500.,5000.,dist);
  float bw=CRU==1||!(abs(h)<.015||vQ.z>-.026||abs(vQ.y)<.065)?0.:(vn(Pw*.021)-.5)*.03+(vn(Pw*.09)-.5)*.012*perto; // margem irregular (não segue as arestas da malha)
  float agua=max(max(1.-smoothstep(-.004,.006,h+bw*.4),smoothstep(-.004,.004,vQ.z+bw)),1.-smoothstep(.037,.043,abs(vQ.y)+bw));
  mar=agua;
  if(agua>.999){ // mar, lagos e rios
   float dep=clamp(-h*1.6,0.,1.),raso=1.-smoothstep(0.,.11,-h);
   col=(h<=0.)?mix(AGR,AGF,dep):AGI;col=mix(col,AGB,raso*.55*step(h,0.));
   spec=1.;fres=pow(1.-max(dot(N,V),0.),5.);
#if ALI==1
   if(uMarT>.5){float k1=clamp(18./px*.25-.5,0.,1.),k2=clamp(60./px*.25-.5,0.,1.),g=vn(Pw*.0022+5.),a=mix(.5,vn(Pw*.014+vec3(uT*.00004,0.,uT*.00003)),k2),b=mix(.5,vn(Pw*.05-vec3(0.,uT*.00006,0.)),k1),cr=smoothstep(.36,.52,g*.25+a*.35+b*.4); // crosta escura com brasa por baixo
    float q=(1.-cr)*(.55+.45*b)+.1*(1.-smoothstep(0.,.05,-h));col=mix(LVC*.55,vec3(.075,.06,.06)+LVC*.05,cr);em=q*.85+.05;spec=0.;fres=0.;}else
#endif
   {
#if ALI==1
    if(uAgL>0.){float k1=clamp(20./px*.25-.5,0.,1.),b=vn(Pw*.016+vec3(uT*.00006));bioV=mix(AGB,vec3(1.),.1)*uAgL*(b*b*b*1.1+k1*pow(vn(Pw*.09-vec3(uT*.0002,0.,0.)),4.)*1.6)*(1.-smoothstep(.1,.6,-h)*.6);} // plâncton que brilha à noite
#endif
   if(CRU==1){float o=vn(Pw*.09+vec3(uT*.0006,uT*.00035,-uT*.0004))*.68+vn(Pw*.15-vec3(uT*.0007,uT*.0004,-uT*.0005))*.32,pe=1.-smoothstep(500.,1600.,dist),fz=-h*1000.; // cartoon: azul em degraus, espuma na beira e riscos de onda
    col=mix(CAF,CAR,1.-smoothstep(90.,110.,fz+o*60.));col=mix(col,CAB,1.-smoothstep(26.,34.,fz+o*22.));if(h>0.)col=CAI;
    col=mix(col,ALI==1?mix(CAB,vec3(1.),.45):vec3(.62,.93,1.),smoothstep(.665,.69,o)*pe);if(h<=0.)col=mix(col,vec3(.96,1.,1.),(1.-smoothstep(3.,5.,fz+3.*sin(uT*.0015+o*9.)))*(1.-smoothstep(900.,3000.,dist)));spec=.5;}
   if(CRU==0){vec3 wv=N*360.+uT*.0003;Nm=normalize(N+.07*(vec3(vn(wv),vn(wv+9.),vn(wv+19.))-.5)*(1.-smoothstep(300.,3000.,dist)));}
   if(ULT==1){float pe=1.-smoothstep(200.,1400.,dist),tw=uT*.001;vec3 a1=Pw*.11+vec3(tw*.5,tw*.3,-tw*.4),a2=Pw*.31+vec3(-tw*.7,tw*.6,tw*.5);
    if(pe>0.){vec3 rp=(vec3(vn(a1),vn(a1+17.),vn(a1+31.))-.5)*.16+(vec3(vn(a2),vn(a2+13.),vn(a2+29.))-.5)*.1;Nm=normalize(Nm+rp*pe);}
    if(raso>.01&&h<0.&&dist<420.){vec3 cq=Pw*.8+(vn(Pw*.3+tw*.2)-.5)*1.6;float cw=pow(1.-abs(vn(cq+vec3(tw*.5,-tw*.3,tw*.4))-vn(cq+19.-vec3(tw*.4,tw*.35,-tw*.5))),11.);col+=vec3(.55,.75,.62)*cw*raso*(1.-raso*.35)*(1.-smoothstep(90.,300.,dist))*.26;} // cáusticas: a luz desenhada no fundo da água rasa
    float esp=smoothstep(-.03,-.002,h)*(1.-smoothstep(-.002,.004,h))*pe;if(esp>0.)col=mix(col,vec3(.93,.97,1.),esp*smoothstep(.42,.68,vn(Pw*.16+vec3(0.,tw*.25,0.))*.6+vn(Pw*.5-tw*.3)*.4));}}}
  else{
   float dv=CRU==1?vn(Pw*.011)*.85+.075:vn(Pw*.011)*.55+vn(Pw*.043)*.3+(perto>0.?vn(Pw*.17)*.15*perto:0.);
   float seco=smoothstep(.45,.72,vQ.x),slope=1.-dot(Nm,N);
   vec3 trop=TROP,temp=TEMP,tai=TAI,tun=TUN,sav=SAV,des=DES;
   vec3 verde=mix(trop,temp,smoothstep(.12,.42,lat));verde=mix(verde,tai,smoothstep(.5,.64,lat));verde=mix(verde,tun,smoothstep(.66,.78,lat));if(ULT==1&&ALI==0)verde=mix(verde,dot(verde,vec3(.4))*vec3(1.15,1.12,.62),.3);
   vec3 arido=mix(des,sav,smoothstep(.32,.52,lat));arido=mix(arido,tun,smoothstep(.6,.74,lat));
   // DETALHE DE PERTO (textura procedural em 3D sobre a posição REAL do relevo, sem esticar nas encostas):
   // grama com manchas e grão, rocha com estratos, fendas, tons ocre e líquen; o relevo fino entra na luz.
   vec3 Pr=vP;float hr=length(vP)-uR,nearF=CRU==1?0.:1.-smoothstep(120.,1500.,dist); // desempenho: sem o detalhe fino de perto
   float g1=vn(Pr*.045+3.),g2=0.,g3=0.;
   
#ifdef PBR
   vec3 W=pw(normalize(vNm));float re=1.,fot=uPbr*(1.-smoothstep(900.,1800.,dist)),liso=1.-uPbr*.85;pz();
#else
   float liso=1.;
#endif
   if(nearF>0.){g2=vn(Pr*.21+7.);g3=DETF;}
   float fine=mix(.5,g2*.6+g3*.4,nearF);
   col=mix(verde,arido,seco)*(.84+.32*dv);
   col*=mix(1.,.8+.4*g1,.6+.4*nearF); // manchas de pasto claro/escuro
   if(CRU==0&&ALI==0)col=mix(col,col*vec3(1.12,1.04,.7),smoothstep(.62,.8,vn(Pr*.012+9.))*.55); // capim seco amarelado
   if(CRU==1){float m1=smoothstep(.5,.54,g1*.62+dv*.38),m2=smoothstep(.6,.63,g1);col=mix(verde*VCAR,arido*ACAR,seco); // cartoon: três tons chapados com borda nítida
    col*=mix(.84,1.1,m1);col=mix(col,col*MCAR,m2);
    float tf=1.-smoothstep(60.,420.,dist);if(tf>0.){float t=vn(Pr*vec3(.9,.9,.9));col*=1.-.2*tf*smoothstep(.68,.72,t);col*=1.+.16*tf*(1.-smoothstep(.25,.29,t));}} // tufos só de perto
   // paisagem viva: bosques de outono, campos floridos e terra em faixas de minério
   float jv=(1.-seco)*(1.-smoothstep(.04,.14,slope))*(1.-smoothstep(.3,.42,h));
#if ALI==0
   if(jv>.01&&lat>.34&&lat<.66)col=mix(col,mix(vec3(.66,.3,.09),vec3(.74,.55,.13),vn(Pr*.034+2.))*(.8+.35*dv),jv*smoothstep(.34,.42,lat)*(1.-smoothstep(.58,.66,lat))*(CRU==1?smoothstep(.52,.55,vn(N*uR*.0034+17.)):smoothstep(.46,.66,vn(N*uR*.0034+17.)))*.7);
#endif
   if(jv>.01&&FLO>0.&&lat<.68){float fa=vn(Pr*.0062+31.),fp=CRU==1?smoothstep(.64,.66,fa):smoothstep(.6,.72,fa);if(fp>0.){float fb=vn(Pr*.0029+8.),pt1=CRU==1?0.:clamp(2.6/px*.25-.5,0.,1.),gr=mix(CRU==1?.62+.4*step(.45,g1):.66,.42+.58*smoothstep(.35,.7,vn(Pr*1.5+3.)*.6+vn(Pr*.3)*.4),pt1);col=mix(col,mix(FL1,FL2,CRU==1?step(.5,fb):smoothstep(.44,.56,fb))*(.82+.36*dv),fp*jv*gr*FLO);}}
   {float mk=seco*smoothstep(.015,.08,slope);if(mk>.01){float bb=hr*.12+vn(Pr*.006+4.)*7.,s1=sin(bb),s2=sin(bb*1.73+1.);if(CRU==1){s1=s1>0.?1.:-1.;s2=s2>.55?1.:0.;}vec3 mi=mix(mix(MIA,MIB,s1*.5+.5),MIC,smoothstep(.45,.9,s2)*.7);col=mix(col,mi*(.85+.3*dv),mk*.62*MIK);}}
   col*=1.+(fine-.5)*.35*nearF*liso; // grão
   col=CRU==1?mix(PRC,col,smoothstep(.052,.058,h+dv*.024)):mix(PRA,col,smoothstep(.028,.092,h+dv*.024)); // praia
   if(CRU==0){float mo=1.-smoothstep(.004,.018,h+dv*.008);col=mix(col,col*vec3(.66,.62,.56),mo*(1.-smoothstep(.02,.05,h)));} // areia molhada na beira
   float rocha=max(smoothstep(.07,.17,slope+dv*.03+(fine-.5)*.06+(g1-.5)*.04),smoothstep(.36,.56,h+(g1-.5)*.08));
   if(rocha>0.){ // ruído de rocha só onde há rocha
   float est=CRU==1?mix(.5,smoothstep(-.1,.1,sin(hr*.16+g1*4.)),clamp(10./px-.6,0.,1.)):sin(hr*.55+vn(Pr*.02)*5.)*.5+.5; // estratos: camadas que seguem a altura REAL (não as arestas da malha)
   float rid=CRU==1?.6:1.-abs(2.*vn(Pr*.09+5.)-1.); // fendas
   vec3 rc=mix(RO1,RO2,clamp(est*.45+dv*.3+fine*.22+.015,0.,1.));
   if(CRU==0)rc=mix(rc,RO3,smoothstep(.5,.78,vn(Pr*.03+11.))*.55); // veios ocre
   if(CRU==1)rc=mix(RC1,RC2,est); // cartoon: rocha em camadas
   rc*=.86+.2*rid; // blocos de rocha (claro nas cristas, escuro nos sulcos), sem linhas desenhadas
   rc=mix(rc,LIQ,smoothstep(.6,.85,g2)*.2*nearF*(1.-smoothstep(.3,.6,h))); // líquen
   col=mix(col,mix(col*.75+TER,rc,CRU==1?smoothstep(.4,.46,rocha):smoothstep(.35,.7,rocha)),CRU==1?smoothstep(.25,.3,rocha):smoothstep(0.,.35,rocha));} // borda: cascalho/terra
   float neve=smoothstep(.6,.72,h+NVD+dv*.1-slope*.9+(g1-.5)*.06);if(CRU==1)neve=smoothstep(.45,.52,neve);col=mix(col,NEV*(.92+.08*fine),neve);roG=rocha*(1.-neve);
   if(perto>0.){vec3 dp=Pr*.05;float d0=vn(dp);vec3 g=vec3(vn(dp+vec3(.3,0,0)),vn(dp+vec3(0,.3,0)),vn(dp+vec3(0,0,.3)))-d0;g-=N*dot(g,N);
    float kb=(.4+.35*rocha)*(1.-smoothstep(250.,1800.,dist));
    if(nearF>0.){vec3 dq=Pr*.23;float e0=vn(dq);vec3 g2v=vec3(vn(dq+vec3(.25,0,0)),vn(dq+vec3(0,.25,0)),vn(dq+vec3(0,0,.25)))-e0;g2v-=N*dot(g2v,N);g+=g2v*(.25+.55*rocha)*nearF*liso;}
    Nm=normalize(Nm-g*kb);} // relevo fino só bem de perto (de longe parecia papel amassado)
#ifdef PBR

   if(ULT==1){float cb=smoothstep(.2,.27,vCid+(g1-.5)*.05);if(cb>0.){
    // cidade: a MESMA grade dos prédios (paisagem.js): quarteirões de 46 u com rua de 8 u, meio-fio e calçada de 3 u
    vec3 Pg=N*uR,an=abs(N);vec2 g=an.x>=an.y&&an.x>=an.z?Pg.yz:(an.y>=an.z?Pg.zx:Pg.xy),ci=floor(g/46.),f=g-(ci+.5)*46.,e=23.-abs(f);
    float aw=max(px/max(abs(dot(normalize(vNm),V)),.12),.03),dd=min(e.x,e.y),oo=max(e.x,e.y),s=e.x<e.y?g.y:g.x;
#define LI(x) clamp((x)/aw+.5,0.,1.)
#define FX(x,w) (LI((w)-abs(x))*min(1.,2.*(w)/aw))
    float rua2=LI(4.-dd),calc=LI(7.-dd)-rua2,parque=step(mod(ci.x*3.+ci.y*5.,11.),.5)*(1.-LI(7.-dd));
    float pm=vn(Pr*.11),pd=1.-smoothstep(1.,6.,aw);
    vec3 as=vec3(.27,.272,.28)*(.86+.3*pm),ca=vec3(.62,.6,.565)*(.9+.2*pm),lo=mix(vec3(.52,.5,.47),vec3(.42,.4,.36),step(.5,fract(ci.x*.37+ci.y*.61)))*(.8+.4*pm);
    as*=1.-.22*smoothstep(1.1,.2,abs(abs(dd-2.1)-.75))*pd; // trilho dos pneus
    float longe2=step(7.6,oo),cen=FX(dd,.11)*step(fract(s/7.),.55)*longe2,bor=FX(dd-3.5,.07)*longe2,fxp=step(4.7,oo)*step(oo,6.9)*step(dd,3.4)*smoothstep(.0,.1,.25-abs(fract(dd/1.15)-.5))*pd;
    float gasto=.55+.45*smoothstep(.3,.6,vn(Pr*1.7));
    as=mix(as,vec3(.86,.68,.2),cen*.85*gasto);as=mix(as,vec3(.82),max(bor*.75,fxp*.85)*gasto);
    vec3 cc=as*rua2+ca*calc+lo*(1.-rua2-calc);cc=mix(cc,col,parque);
    cc*=1.-.45*FX(dd-3.95,.12)*pd;cc=mix(cc,vec3(.66,.65,.62),FX(dd-4.2,.16)*.8); // sarjeta e meio-fio
    float m1=cb*(1.-parque);col=mix(col,cc,m1);
    if(uPbr>0.&&nearF>0.){vec3 q1=Pr/7.;pt(10.,q1,W,dX/7.,dY/7.,rua2*m1*re);pt(11.,Pr/5.2,W,dX/5.2,dY/5.2,(1.-rua2)*m1*re);re*=1.-m1;}
    // luz: postes a cada ~15 u nas calçadas (poças de luz quente); de longe, a malha das ruas acesa
    vec2 pq=vec2(dd-4.9,(fract(s/15.33)-.5)*15.33);float poca=exp(-dot(pq,pq)*.05);poca=mix(exp(-(pow(dd-4.9,2.)+pow(oo-4.9,2.))*.045),poca,smoothstep(3.6,5.6,oo)); // no cruzamento, a luz vem dos postes das esquinas
    
    lights=cb*(1.-agua)*mix(poca*.75+rua2*.05,rua2*.55+.12,smoothstep(1.,5.,aw))*(1.-smoothstep(5.,30.,aw)*.45);acende=vn(Pr*.004+3.);
    // carros: faróis brancos num sentido, lanternas vermelhas no outro, cada um na sua faixa
    if(rua2>0.&&aw<4.){float ladoR=e.x<e.y?sign(f.x):sign(f.y),rn=e.x<e.y?floor(g.x/46.+.5):floor(g.y/46.+.5),hr=fract(sin(rn*17.3+ladoR*5.1)*917.3),sv=ladoR*s-uT*.001*(9.+7.*hr)+hr*400.,cn=floor(sv/27.),q=(fract(sv/27.)-.5)*27.,ex=fract(sin(cn*12.9898+rn*78.2+ladoR)*43758.5);
     if(ex>.4){q+=(ex-.7)*16.;float la=abs(abs(dd-2.1)-.62),sg2=.18+aw*.6,am2=.0324/(sg2*sg2)*(1.+aw*2.),fa=exp(-(la*la+(q-2.)*(q-2.))/(2.*sg2*sg2)),lt=exp(-(la*la+(q+2.)*(q+2.))/(2.*sg2*sg2)),pf=exp(-(q-8.)*(q-8.)/22.-(dd-2.1)*(dd-2.1)/1.6)*step(2.,q);
      carro=(vec3(1.,.95,.85)*fa*5.+vec3(1.,.06,.03)*lt*4.)*am2+vec3(1.,.9,.72)*pf*.4;carro*=cb*(1.-agua)*smoothstep(4.,2.5,aw);
      float cx=LI(2.1-abs(q))*LI(.85-abs(dd-2.1))*(1.-smoothstep(.3,1.5,aw));col=mix(col,vec3(.05)+.12*ex,cx*noiteC);}}
   }}
   // FOTOS (pbr.js): cada material entra com seu peso; as falhas da rocha e da terra saem da altura da própria foto
   if(fot>0.){vec3 q1=Pr/8.,a1=dX/8.,b1=dY/8.;float am=vn(Pr*.031+21.),av=vn(Pr*.09+5.),k;
    float kn=neve,kr=smoothstep(.4,.75,rocha),kc=smoothstep(.12,.4,rocha)*.9+smoothstep(.66,.8,am)*smoothstep(.35,.6,av)*.8,kp=1.-smoothstep(.02,.07,h+dv*.02),ks=seco,kb=smoothstep(.56,.72,av*.6+am*.4)*.85;
    vec3 ch=CHA,br=BAR;
    k=kn*re;if(k>.03)pt(6.,q1,W,a1,b1,k);re-=k;brP=k*.35;
    k=kr*re;if(k>.03)pt(2.,q1*.7,W,a1*.7,b1*.7,k);re-=k;brP+=k*.5;
    k=clamp(kc,0.,1.)*re;if(k>.03){pt(3.,q1*1.2,W,a1*1.2,b1*1.2,k);col=mix(col,ch*(.8+.4*dv),k*.6*fot);}re-=k;brP+=k*.3;
    k=kp*re;if(k>.03)pt(4.,q1*1.3,W,a1*1.3,b1*1.3,k);re-=k;
    k=ks*re;if(k>.03){float du=smoothstep(.45,.6,am);if(du<.98)pt(LSE,q1,W,a1,b1,k*(1.-du));if(du>.02)pt(5.,q1*.6,W,a1*.6,b1*.6,k*du);}re-=k;
    k=kb*re;if(k>.03){pt(14.,q1,W,a1,b1,k);col=mix(col,br*(.8+.4*dv),k*.55*fot);}re-=k;
    if(re>.03)pt(LBA,q1*1.4,W,a1*1.4,b1*1.4,re);
    vec3 ra=gA/max(gW,.01);vec3 gn=gN/max(gW,.01);
    // segunda escala (52 u): quebra a repetição e dá textura à meia distância
    vec4 mc=vec4(0.);vec3 qg=Pr/52.+.37,ag=dX/52.,bg=dY/52.;float lg=kr>.5?2.:3.;
    if(W.x>.04)mc+=W.x*textureGrad(uPa,vec3(qg.yz,lg),ag.yz,bg.yz);if(W.y>.04)mc+=W.y*textureGrad(uPa,vec3(qg.zx,lg),ag.zx,bg.zx);if(W.z>.04)mc+=W.z*textureGrad(uPa,vec3(qg.yx,lg),ag.yx,bg.yx);
    float cbM=smoothstep(.2,.27,vCid);
    col*=mix(vec3(1.),ra,fot*(1.-.15*re))*mix(1.,.55+.9*dot(mc.rgb,vec3(.3333)),fot*.75*(1.-cbM));
    gn-=N*dot(gn,N);Nm=normalize(Nm+gn*(.8-.25*re)*fot);rgP=mix(.8,.6,cbM);brP=max(brP,cbM*.6)*fot;}
#else
   // cidade: manchas cinza com quarteirões; de longe, um brilho difuso; de perto, ruas e bairros (os prédios são da Paisagem)
   // pxA: tamanho do pixel no chão, esticado quando se olha rasante (as ruas finas viravam listras/moiré)
   float pxA=px/max(abs(dot(normalize(vNm),V)),.06),cm=smoothstep(.05,.5,vCid);if(cm>0.){float w1=1.-smoothstep(.35,1.4,pxA),w2=1.-smoothstep(1.5,5.,pxA);
   vec2 qd=abs(fract(vec2(dot(Pr,vec3(1.,0.,.6)),dot(Pr,vec3(-.6,.2,1.)))*.06)-.5);float rua=smoothstep(.43,.47,max(qd.x,qd.y))*w1;
   col=mix(col,mix(vec3(.5,.49,.5),vec3(.36,.35,.37),dv),cm*.75);col=mix(col,vec3(.22,.22,.24),rua*cm);
   float bai=CRU==1?.35:.2+.35*smoothstep(.3,.8,vn(Pr*.025)); // bairros: manchas largas que não serrilham
   float dots=CRU==1?.45:smoothstep(.5,.8,vn(Pr*.35))*.8*w1+mix(bai,smoothstep(.55,.85,vn(Pr*.08))*.5+bai*.4,w2)*(1.-w1*.5);
   lights=cm*(dots+rua*1.2)*(1.-agua);acende=CRU==1?.5:vn(Pr*.004+3.);} // cada bairro acende num momento do crepúsculo
#endif
   col=mix(col,CRU==1?CAI:AGI,agua);brP*=1.-agua;if(agua>.5){spec=agua;fres=pow(1.-max(dot(N,V),0.),5.)*agua;}
#if ALI==1
   if(uMarT>.5){spec=0.;fres=0.;col=mix(col,LVC,agua);em=max(agua,(1.-smoothstep(0.,.05,h))*.35*vn(Pr*.03));} // a margem brilha com o calor
   else if(uBio>0.){float vg=(1.-seco)*(1.-rocha)*(1.-neve)*(1.-agua)*smoothstep(.05,.1,h),pf=clamp(16./px*.25-.5,0.,1.),b=vn(Pr*.03+4.);b=b*b*.8+pf*pow(vn(Pr*.14),5.)*5.;bioV=mix(temp,vec3(1.),.12)*b*vg*uBio*1.3;}
#endif
   }
 }
#ifdef PBR
 float ice=smoothstep(uCap-.03,uCap+.03,lat+max(h,0.)*.1);
 if(ice>.001){vec3 Pw=N*uR,Pr=vP,Nt=normalize(vNm);float rz=1./max(abs(dot(N,V)),.08),pf=1.-smoothstep(500.,2600.,dist);
  // neve soprada pelo vento: dunas baixas (sastrugi) alongadas numa direção, com sombra azulada nos vales
  vec3 du=vec3(Pr.x*.03+Pr.z*.01,Pr.y*.05,Pr.z*.14-Pr.x*.04);float s0=vn(du),s1=vn(du*3.1+5.),man=vn(Pw*.012+3.)*.6+vn(Pw*.047)*.4;
  vec3 gs=(vec3(vn(du+vec3(.25,0.,0.)),0.,vn(du+vec3(0.,0.,.25)))-s0)*vec3(1.,0.,1.8)+(vec3(vn(du*3.1+vec3(5.3,5.,5.)),0.,vn(du*3.1+vec3(5.,5.,5.3)))-s1)*vec3(.35,0.,.6);gs.y=0.;gs-=N*dot(gs,N);
  vec3 neveC=mix(vec3(.74,.83,.93),vec3(.96,.98,1.),smoothstep(.25,.7,s0*.65+s1*.35))*NVT*(.93+.1*man),Ns=normalize(Nt-gs*.42*pf);
  if(uPbr>0.&&pf>0.){pz();vec3 W=pw(Nt),q1=Pr/13.,q2=vec3(Pr.x*.8-Pr.z*.6,Pr.y,Pr.x*.6+Pr.z*.8)/41.,d2x=vec3(dX.x*.8-dX.z*.6,dX.y,dX.x*.6+dX.z*.8)/41.,d2y=vec3(dY.x*.8-dY.z*.6,dY.y,dY.x*.6+dY.z*.8)/41.;pt(6.,q1,W,dX/13.,dY/13.,.55);pt(6.,q2,W,d2x,d2y,.45);
   vec3 gn=gN/gW;gn-=N*dot(gn,N);Ns=normalize(Ns+gn*.3*uPbr*pf);neveC*=mix(1.,.8+.2*dot(gA/gW,vec3(.3333)),uPbr*pf);}
  if(mar<.5){float pedra=smoothstep(.06,.13,1.-dot(Nt,N)+(s1-.5)*.05)*.85;float a=ice*(1.-pedra);col=mix(col,neveC,a);Nm=normalize(mix(Nm,Ns,a));brP=mix(brP,.3,a);rgP=mix(rgP,.45,a);lights*=1.-ice;bioV*=1.-ice;gel=a;}
  else{ // mar congelado: placas grandes separadas por canais de água, trincas finas, cristas de pressão e neve acumulada
   vec2 g=PLG/64.+(vec2(vn(Pw*.03),vn(Pw*.03+9.))-.5)*.7;vec2 v1=placas(g);float a1=px*rz/64.,larg=.012+.05*smoothstep(.55,.85,vn(Pw*.008+2.));
   float placa=smoothstep(-.04,.04,ice-.12-v1.y*.8),canal=(1.-smoothstep(larg,larg+.012+a1,v1.x))*(1.-smoothstep(.15,.6,a1)*.6),cris=smoothstep(.13,.03,v1.x)*(1.-canal)*vn(Pw*.13+4.);
   float fino=0.;if(dist<1200.){vec2 v2=placas(g*4.3+3.);float a2=px*rz/15.;fino=(1.-smoothstep(.012,.03+a2,v2.x))*step(.35,v2.y)*(1.-smoothstep(600.,1200.,dist))*(1.-smoothstep(.1,.5,a2));}
   float nv=smoothstep(.4,.62,man*.55+s0*.3+s1*.15+cris*.3);
   vec3 gelo=mix(GEA,GEB,smoothstep(.2,.8,vn(Pw*.06+7.)*.6+vn(Pw*.21)*.4)+(v1.y-.5)*.3); // gelo azul, liso
   gelo+=.1*smoothstep(.55,.8,vn(Pw*.5)); // bolhas de ar presas
   vec3 c2=mix(gelo,neveC,nv);c2=mix(c2,vec3(.97,.99,1.),cris*.55);c2=mix(c2,vec3(.2,.45,.6),fino*(.7-.35*nv));
   float so=placa*(1.-canal);vec3 agF=vec3(.03,.13,.21);col=mix(mix(col,agF,smoothstep(.0,.25,ice)),c2,so);
   vec3 Ng=normalize(mix(N,Ns,.25+.75*nv)+(vec3(vn(Pw*.3),vn(Pw*.3+5.),vn(Pw*.3+11.))-.5)*cris*.5*pf);Nm=normalize(mix(Nm,Ng,so));
   spec*=1.-so;fres=mix(fres,fres*.45*(1.-nv),so);brP=mix(brP,.9-.6*nv,so);rgP=mix(rgP,.22+.25*nv,so);lights=0.;gel=so;}}
#else
 float ice=smoothstep(uCap-.03,uCap+.03,lat+h*.1);
#if ALI==1
 if(ice>0.){vec3 Pw=N*uR;float a=vn(Pw*.02+3.),b=vn(Pw*.075);
  if(mar<.5){vec3 nv=NEV*(.9+.12*(CRU==1?step(.5,a*.6+b*.4):a*.6+b*.4));col=mix(col,nv,ice*(1.-roG*.9));}
  else{float k1=clamp(13./px*.25-.5,0.,1.),k2=clamp(50./px*.25-.5,0.,1.),g=vn(Pw*.0035+2.),q=g*.45+mix(.5,a,k2)*.35+mix(.5,b,k1)*.2,nv=CRU==1?smoothstep(.47,.5,q):smoothstep(.36,.6,q); // neve soprada em cima do gelo liso
   vec3 c2=mix(mix(GEA,GEB,.45+.4*b),NEV*(.92+.08*a),.2+.75*nv);
   vec2 rp=PLG*.011+vec2(vn(Pw*.02),vn(Pw*.02+7.))*.35,r0=floor(rp),r1=fract(rp);float d1=9.,d2=9.;for(int j=-1;j<=1;j++)for(int i=-1;i<=1;i++){vec2 k=vec2(i,j),o=k+vec2(hs(vec3(r0+k,1.)),hs(vec3(r0+k,5.)))-r1;float d=dot(o,o);if(d<d1){d2=d1;d1=d;}else if(d<d2)d2=d;} // trincas: borda das placas
   float tr=sqrt(d2)-sqrt(d1),lg=.018+px*.012;c2=mix(mix(GEA*.6,c2,.25),c2,mix(1.,smoothstep(lg*.4,lg,tr),k2*(1.-.5*nv)));col=mix(col,c2,ice);spec*=1.-ice;fres*=1.-ice*.7;}
  em*=1.-ice;bioV*=1.-ice;lights=0.;}
#else
 col=mix(col,vec3(.93,.96,1.),ice);if(ice>.5){spec=0.;lights=0.;}
#endif
#endif
}else{ // gás: faixas com turbulência (domínio deformado), redemoinhos e tempestades
 vec3 wp=vec3(N.x*2.,N.y*7.,N.z*2.);float t=fbm(wp,px),t2=fbm(wp*2.4+vec3(t*3.,0.,t*2.)+uT*.000004,px);
 float la=N.y+(t-.5)*.26+(t2-.5)*.07;
 col=mix(uA,uB,sin(la*uF)*.5+.5);col=mix(col,mix(uA,uB,.65)*1.07,(sin(la*uF*2.7+1.3)*.5+.5)*.3);col*=.9+.2*t2;
 float sp=smoothstep(.22,.05,length(N-normalize(vec3(.8,-.3,.55))));if(uFu.w<=0.)col=mix(col,uC,sp*step(uCap,0.)*.9);
 if(uFu.w>0.){vec3 e1=normalize(cross(vec3(0.,1.,0.),uFu.xyz)),e2=cross(uFu.xyz,e1);vec2 q=vec2(dot(N,e1),dot(N,e2))/uFu.w;float d=length(q);if(d<1.3&&dot(N,uFu.xyz)>0.){ // furacão que nunca para: braços em espiral girando em volta do olho
  float g=2.4/(d+.2)-mod(uT*.00002,6.2831853),cs=cos(g),sn=sin(g);vec2 p=mat2(cs,sn,-sn,cs)*q;float a=vn(vec3(p*3.2,4.))*.55+vn(vec3(p*8.,9.))*.3+vn(vec3(p*21.,2.))*.15;a=smoothstep(.25,.75,a);
  vec3 f=mix(uFc*.62,uFc*1.3+.07,a)*mix(.55,1.,smoothstep(.02,.13,d));col=mix(col,f,smoothstep(1.08,.8,d+(a-.5)*.22)*.94);col=mix(col,uB*1.12,.5*smoothstep(.14,.0,abs(d-1.05)));}}
 float ov=smoothstep(.06,.0,length((N-normalize(vec3(-.5,.42,.76)))*vec3(1.,2.4,1.)));col=mix(col,uB*1.15,ov*.6*step(10.,uF)); // oval branco
 if(uMg>0.){float pe=1.-smoothstep(1200.,5000.,dist);if(pe>0.){ // gigantes de gelo: de perto é um mar com ondas
  vec3 Pw=N*uR;float tw=uT*.001,s0=vn(Pw*.012+vec3(tw*.12,0.,-tw*.09)),o=vn(Pw*.09+vec3(tw*.6,tw*.35,-tw*.4))*.68+vn(Pw*.15-vec3(tw*.7,tw*.4,-tw*.5))*.32;vec3 ag=mix(uA*vec3(.3,.62,.78),uA*vec3(.62,.95,1.),s0);
  if(CRU==1){float p2=1.-smoothstep(500.,1600.,dist);ag=mix(uA*vec3(.42,.74,.84),uA*vec3(.6,.92,1.),smoothstep(.47,.5,s0*.7+o*.3));ag=mix(ag,vec3(.85,1.,1.),smoothstep(.665,.69,o)*p2);spec=.5*pe;}
  else{float p2=1.-smoothstep(300.,1800.,dist),b=vn(Pw*.31-vec3(tw*.7,0.,tw*.5));vec3 a1=Pw*.11+vec3(tw*.5,tw*.3,-tw*.4),a2=Pw*.03+vec3(-tw*.2,tw*.15,tw*.2);
   vec3 rp=(vec3(vn(a1),vn(a1+17.),vn(a1+31.))-.5)*.2+(vec3(vn(a2),vn(a2+13.),vn(a2+29.))-.5)*.22;Nm=normalize(Nm+rp*p2);ag+=vec3(.55,.65,.65)*smoothstep(.66,.84,o*.75+b*.25)*p2;spec=pe;fres=pow(1.-max(dot(N,V),0.),5.)*pe;}
  col=mix(col,ag,pe);}}
}
#if ULT==1
if(uMol>.01&&uK<.5&&dist<2600.){ // chuva: a terra escurece, brilha, e a água junta nas partes planas
 float ml=uMol*(1.-mar)*(1.-gel)*(1.-smoothstep(1100.,2600.,dist)),pl=smoothstep(.03,.006,1.-dot(normalize(vNm),N))*(1.-smoothstep(260.,900.,dist)),pc=smoothstep(.62,.7,vn(vP*.085)*.6+vn(vP*.33+3.)*.4+.09*uMol)*pl*ml;
 col*=1.-ml*.34;rgP=mix(rgP,.34,ml*.8);brP=max(brP,ml*.55);col*=1.-.45*pc;Nm=normalize(mix(Nm,N,pc));if(uPi.x>.05&&dist<90.){vec3 gq=vP*.9,gi=floor(gq);float h0=hs(gi),gp=fract(uPi.y*1.3+h0);vec3 ge=fract(gq)-.5;float gd=length(ge),gr=gd-gp*.45;Nm=normalize(Nm+ge/max(gd,.05)*sin(gr*42.)*exp(-abs(gr)*16.)*(1.-gp)*step(1.-uPi.x,hs(gi+floor(uPi.y*1.3+h0)*3.1))*.9*pc*(1.-dist/90.));} // anéis das gotas nas poças
 spec=max(spec,pc*.85);fres=max(fres,pc*.8*pow(1.-max(dot(N,V),0.),5.));}
#endif
float nl=dot(Nm,L),dif=clamp((nl+.08)/1.08,0.,1.);dif=mix(dif,smoothstep(0.,1.,dif),.35)*sh; // luz suave (sem faixas)
if(CRU==1){float g=dif;dif=.14+.36*smoothstep(.16,.2,g)+.32*smoothstep(.42,.46,g)+.18*smoothstep(.7,.74,g);dif*=smoothstep(.0,.16,g);col=mix(vec3(dot(col,vec3(.3,.59,.11))),col,1.22);} // cartoon: luz em degraus e cor mais viva
if(uAnR.z>0.){float ln=dot(L,uAnN),t=-dot(vP,uAnN)/(abs(ln)<1e-3?1e-3:ln);if(t>0.){float x=(length(vP+L*t)-uAnR.x)/(uAnR.y-uAnR.x);dif*=1.-uAnR.z*(1.-min(uFo.x+uFo.y,1.))*smoothstep(0.,.05,x)*(1.-smoothstep(.95,1.,x))*(1.-.9*smoothstep(.63,.65,x)*(1.-smoothstep(.71,.73,x)))*(.65+.35*sin(x*38.)*sin(x*17.));}} // sombra do anel (discos.js)
dif*=uLz; // uLz: quanto da luz da estrela ainda chega (0 = estrela destruída, ver armas.js)
float rim=pow(1.-max(dot(N,V),0.),3.)*smoothstep(.04*uR,.4*uR,dist); // brilho da borda: só visto de longe (rente ao chão lavava o terreno de azul)
float night=mix(1.,1.-smoothstep(-.12,.2,dot(N,L)),uLz); // 0 dia .. 1 noite (pela posição no globo: a encosta na sombra não vira "noite azul")
float eS=dot(N,L);vec3 ouro=mix(vec3(1.),vec3(1.24,.95,.66),min(uAtmI,1.)*(1.-smoothstep(.05,.45,eS))*smoothstep(-.12,.05,eS)); // Sol baixo: luz dourada
vec3 c=col*(dif*1.12*ouro+.035)+col*(vec3(.045,.055,.09)+uAtm*.2*uAtmI)*night+uAtm*rim*(dif+night*.35)*uAtmI*.7;
c+=col*(vec3(.1,.13,.18)+uHaze*.2)*(1.-night)*min(uAtmI,1.)*clamp(uHazeK*20000.,0.,1.)*(1.-.75*dif)*(.6+.4*max(dot(Nm,N),0.))*(CRU==1?1.3:ULT==1?1.9:1.); // a sombra recebe a luz do céu
c=mix(c,(uAtm*.55+vec3(.25,.3,.35))*(dif*.9+.05),fres*.55); // reflexo do céu na água
c+=spec*(pow(max(dot(reflect(-L,Nm),V),0.),60.)*.9+pow(max(dot(reflect(-L,Nm),V),0.),8.)*.08)*dif;c+=em*LVC*1.3+bioV*mix(.12,1.,night);
#ifdef PBR
if(brP>.01&&dif>.01)c+=brilhoPbr(Nm,V,L,rgP)*brP*dif;
if(uPbr>0.)c+=col*.05*(1.-night)*uPbr;
if(gel>0.)c+=col*vec3(.3,.37,.46)*gel*(1.-night)*(1.-.45*dif)+col*vec3(.03,.05,.08)*gel*night+uLz*gel*(1.-night)*(vec3(.16,.42,.55)*pow(max(dot(-V,L),0.),3.)*.5+col*vec3(.12,.34,.46)*smoothstep(-.7,.1,nl)*(1.-dif)*.5); // e deixa a luz do Sol atravessar: azul por dentro, contra a luz
// // o gelo espalha a luz do céu: claro mesmo com Sol baixo
#endif

float lim=-.1+acende*.26;c+=lights*(1.-smoothstep(lim-.05,lim+.02,nl-(1.-uLz)*2.))*vec3(1.,.78,.4)*1.5+carro*noiteC;
float ter=exp(-pow((dot(N,L)-.03)/.075,2.))*uAtmI*uLz;c+=vec3(.5,.16,.05)*ter*(.25+.75*min(dot(col,vec3(.4)),1.))*.55; // linha do crepúsculo: faixa avermelhada fina nos mundos com ar
c+=col*uXc*max(dot(Nm,uXd),0.)+uAtm*uXc*rim*.4*uAtmI; // clarão de uma explosão por perto
if(uBr>0.){ // Errante: sem estrela, a vida brilha por conta própria (rios de luz no gelo e povoados)
 vec3 q=N*18.+(vec3(vn(N*31.),vn(N*31.+7.),vn(N*31.+19.))-.5)*1.1;float zo=smoothstep(.36,.62,vn(N*5.+11.)),k1=clamp(1.6-px/70.,0.,1.),k2=clamp(1.6-px/9.,0.,1.),a1=1.-abs(2.*vn(q)-1.),a2=1.-abs(2.*vn(q*4.3+3.)-1.),a3=1.-abs(2.*vn(q*17.)-1.);
 vec3 az=mix(vec3(.05,.75,.8),vec3(.35,.3,1.),vn(N*9.+3.));c+=az*uBr*zo*(pow(a1,16.)*1.3+pow(a2,14.)*.7*k1+pow(a3,12.)*.35*k2+.035)*(.75+.25*sin(uT*.6+vn(N*14.)*20.));
 vec3 ce=N*uR/26.,ci=floor(ce),cf=fract(ce)-.5;float po=smoothstep(.66,.8,vn(N*13.+29.))*smoothstep(.2,.5,vn(N*44.)),hc=hs(ci);c+=vec3(1.,.66,.28)*uBr*po*mix(.13,step(.62,hc)*exp(-dot(cf,cf)*30.)*1.6,clamp(1.6-px/7.,0.,1.));}
float hz=clamp(1.-exp(-dist*uHazeK*(CRU==1?.6:1.)),0.,1.);hz=max(hz,pow(1.-max(dot(N,V),0.),4.)*clamp(uHazeK*16000.,0.,1.)*.85*smoothstep(90.,ULT==1?1000.:1200.,dist)); // névoa do ar; rente ao horizonte o chão se dissolve na bruma
vec3 hzC=uHaze;if(ULT==1)hzC+=vec3(1.,.7,.38)*pow(max(dot(-V,L),0.),7.)*.32*smoothstep(-.15,.15,dot(N,L)); // ultra: a bruma acende na direção do Sol
c=mix(c,hzC,hz);
if(uFo.x+uFo.y>.004){vec3 nF2=vNd;if(dot(nF2,nF2)<.2){nF2=cross(dFdx(vDf.xyz),dFdy(vDf.xyz));float ln=length(nF2);nF2=ln>1e-9?nF2/ln:N;if(dot(nF2,V)<0.)nF2=-nF2;}else nF2=normalize(nF2);
 float mF=smoothstep(.12,.8,dist/uR);c*=mix(1.,clamp((.12+max(dot(nF2,L),0.))/(.12+max(dot(N,L),0.)),.12,2.2),mF*min(uFo.x+uFo.y,1.)); // a luz bate na forma nova
 float fd=1.-vDf.w;if(fd>.01){float b=vn(vDf.xyz/uR*9.+uT*.05);c=mix(c,c*.35,smoothstep(0.,.35,fd))+vec3(1.,.34,.07)*smoothstep(.45,1.,fd)*(.5+1.1*b);}} // nas fendas aparece o miolo quente
gl_FragColor=vec4(max(uMt*c,0.),ULT==1?uVis*(1.-.02*clamp(spec,0.,1.)):uVis);}`; // ultra: o alfa marca a água (2% abaixo de 1) para os reflexos de traco.js
  // Atmosfera: o brilho depende da distância entre o raio visual e o centro do planeta (b): máximo rente ao horizonte do planeta
  // e zero no topo da atmosfera. Assim a borda externa nunca aparece, por menos faces que a casca tenha (sem contorno poligonal).
  // Dentro da atmosfera (olhando para fora) vale o brilho de horizonte de antes.
  const VSA = 'uniform vec3 uRel;varying vec3 vW,vC;void main(){vW=mat3(modelMatrix)*position+uRel;vC=uRel;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}'; // relativo à câmera (câmera = origem)
  const CORES_T = `
#define TROP vec3(.12,.4,.14)
#define TEMP vec3(.3,.54,.2)
#define TAI vec3(.15,.32,.2)
#define TUN vec3(.5,.5,.4)
#define SAV vec3(.64,.6,.3)
#define DES vec3(.88,.73,.46)
#define RO1 vec3(.33,.31,.29)
#define RO2 vec3(.6,.56,.5)
#define RO3 vec3(.52,.42,.32)
#define RC1 vec3(.5,.4,.42)
#define RC2 vec3(.72,.58,.52)
#define PRA vec3(.9,.84,.6)
#define PRC vec3(1.,.88,.56)
#define NEV vec3(.95,.97,1.)
#define NVT 1.
#define NVD 0.
#define AGR vec3(.1,.52,.62)
#define AGF vec3(.02,.13,.36)
#define AGB vec3(.3,.78,.76)
#define AGI vec3(.16,.55,.66)
#define CAF vec3(.05,.33,.72)
#define CAR vec3(.08,.5,.84)
#define CAB vec3(.2,.76,.9)
#define CAI vec3(.14,.62,.88)
#define VCAR vec3(.86,1.12,.62)
#define ACAR vec3(1.08,1.,.82)
#define MCAR vec3(1.2,1.12,.8)
#define LIQ vec3(.36,.42,.26)
#define TER vec3(.12,.1,.08)
#define CHA vec3(.42,.39,.35)
#define BAR vec3(.36,.27,.18)
#define GEA vec3(.36,.6,.74)
#define GEB vec3(.62,.8,.89)
#define PLG Pw.xz
#define LBA 0.
#define LSE 1.
#define LVC vec3(1.,.4,.1)
#define FLO .75
#define FL1 vec3(.6,.36,.86)
#define FL2 vec3(.92,.74,.2)
#define MIA vec3(.7,.32,.2)
#define MIB vec3(.93,.72,.47)
#define MIC vec3(.82,.55,.5)
#define MIK 1.
`;
  const CORES_A = ` // outros mundos: as mesmas contas da Terra, com a paleta sorteada (mundos.js)
#define FLO uFlo
#define FL1 uPal[16]
#define FL2 uPal[17]
#define MIA uPal[16]
#define MIB uPal[17]
#define MIC uPal[8]
#define MIK uMin
uniform vec3 uPal[18];uniform float uFlo,uMin,uNeve,uMarT,uBio,uAgL;
#define TROP uPal[0]
#define TEMP uPal[1]
#define TAI uPal[2]
#define TUN uPal[3]
#define SAV uPal[4]
#define DES uPal[5]
#define RO1 uPal[6]
#define RO2 uPal[7]
#define RO3 uPal[8]
#define RC1 uPal[6]*1.25
#define RC2 uPal[7]*1.15
#define PRA uPal[9]
#define PRC uPal[9]
#define NEV uPal[10]
#define NVT uPal[10]
#define NVD uNeve
#define AGR uPal[11]
#define AGF uPal[12]
#define AGB uPal[13]
#define AGI uPal[14]
#define CAF uPal[12]*1.7
#define CAR uPal[11]*1.25
#define CAB uPal[13]*1.15
#define CAI uPal[14]*1.15
#define VCAR vec3(1.)
#define ACAR vec3(1.)
#define MCAR vec3(1.12)
#define LIQ mix(uPal[2],uPal[7],.4)
#define TER uPal[6]*.35
#define CHA uPal[7]*.75
#define BAR uPal[8]*.75
#define GEA mix(uPal[12]*1.5,uPal[11],.5)
#define GEB mix(uPal[11],vec3(1.),.55)
#define PLG (abs(N.y)>=max(abs(N.x),abs(N.z))?Pw.xz:abs(N.x)>=abs(N.z)?Pw.yz:Pw.xy)
#define LBA uPl.x
#define LSE (uPl.x>0.?uPl.x:1.)
#define LVC uPal[15]
`;
  const FSA = `precision highp float;uniform mat3 uMt;uniform vec4 uFo;uniform vec3 uCor,uSol;uniform float uInt,uVis,uR,uTop;varying vec3 vW,vC;
void main(){vec3 V=normalize(-vW),d=-V,oc=-vC;
float tca=-dot(oc,d),b=tca>0.?length(oc+d*tca):length(oc);
vec3 N=normalize(d*max(tca,0.)-vC);
if(tca>0.&&b>=uTop)discard;
float t=clamp((b-uR)/(uTop-uR),0.,1.);
float k=max(b-uR,0.)/(uTop-uR),fF=.4*pow(1.-t,1.6)+.7*exp(-k/.1),fD=pow(1.-abs(dot(normalize(vW-vC),V)),2.4);
float tC=clamp((length(oc)-uR)/(uTop-uR),0.,1.),wd=mix(.05*uR,.3*length(oc),smoothstep(.02,.15,tC)); // subindo: o brilho de 'céu' some e a transição no horizonte se alarga (sem barra reta)
float f=mix(fD*(1.-smoothstep(.04,.3,tC)),fF,smoothstep(-wd,wd,tca));
float nl=dot(N,normalize(uSol)),l=clamp(nl*1.2+.45,0.,1.),tw=exp(-pow(nl*3.5,2.));
float a=f*uInt*(.3+.7*l+.35*tw)*(1.-min(uFo.x+uFo.y*.8,1.)*smoothstep(.02,.3,(length(oc)-uR)/uR));vec3 c=mix(uCor*(.45+.75*l),vec3(1.,.5,.2),tw*.45);c=mix(c,vec3(1.,.96,.88),exp(-k/.04)*.35*l); // halo largo + linha luminosa rente ao horizonte, mais branca no lado do sol
gl_FragColor=vec4(max(uMt*c,0.),a*uVis${Cena.cru ? '*mix(.45,1.,smoothstep(.5,1.5,tC))' : ''});}`; // cartoon: dentro do ar o brilho é fraco (lavava o horizonte de branco)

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
    const o = { oceano: { k: 0, B: hc(.3 + r(3) * .2, .5, .35), C: hc(.1 + r(4) * .1, .4, .5), sea: .97, cap: .8, kb: .035, atmI: 1 },
      deserto: { k: 1, A: a, B: b, C: c, cap: 9, kb: .07, atmI: .4, cr: .5 }, gelo: { k: 2, A: a, B: b, C: c, cap: 9, F: 6 + r(6) * 8, atmI: 1 },
      lava: { k: 3, A: hc(r(1), .3, .12), B: b, C: c, cap: 9, atmI: 1 }, gas: { k: 2, A: a, B: b, C: c, cap: 9, F: 10 + r(6) * 14, atmI: .6 } }[tipo] || { k: 1, A: a, B: b, C: c, cap: 9 };
    return o;
  }
  // Física: g em u/s² (proporcional às gravidades reais), densidade relativa ao nível do mar da Terra
  const G = { Terra: 22, Lua: 3.6, 'Mercúrio': 8.4, 'Vênus': 19.8, Marte: 8.4, 'Júpiter': 55, Saturno: 23.5, Urano: 19.6, Netuno: 25, Sol: 40, Ceres: 1.2, 'Plutão': 2.4, 'Éris': 3 };
  const GT = { vivo: 20, oceano: 20, deserto: 9, gelo: 17, lava: 18, gas: 30 };
  const RHO = { Terra: 1, Lua: 0, 'Mercúrio': 0, 'Vênus': 2.2, Marte: .2, 'Júpiter': 1.5, Saturno: 1.5, Urano: 1.3, Netuno: 1.3, Sol: 0, Ceres: 0, 'Plutão': .04, 'Éris': 0 };
  const RHOT = { vivo: 1, oceano: 1, deserto: .3, gelo: .8, lava: 1.6, gas: 1.5 };
  function fisica(nome, tipo, R) {
    const g = G[nome] || GT[tipo] || 15, rho0 = RHO[nome] !== undefined ? RHO[nome] : (RHOT[tipo] || 0);
    const H = Math.max(8, R / Config.escMundo * .036) * (nome === 'Vênus' ? 1.5 : nome === 'Terra' ? 2.2 : 1);
    return { g, GM: g * R * R, H, rho0, soi: R * 7, atmoR: R + (rho0 > 0 ? 4.5 * H : 0) };
  }
  // Relevo da Terra (CPU): a MESMA função gera a malha e a colisão. Cordilheiras largas, lagos e rios.
  const AMP = 260, MAR = .5;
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
  function campoNat(nx, ny, nz) {
    const h = bruto(nx, ny, nz), v = (h - MAR) / .3;
    const rio = Math.abs(vn3(nx * 12 + 40, ny * 12 + 7, nz * 12 + 1) - .5), l0 = vn3(nx * 15 + 20, ny * 15 + 3, nz * 15 + 9) - .74;
    _hu = vn3(nx * 6 + 1, ny * 6 + 8, nz * 6 + 4);
    _hr = rio + sst(.4, .6, v) * .6; // na montanha o rio se afasta do limiar devagar (sem degrau)
    _hl = l0 - .35 * sst(.3, .45, v);
    _hc = 0;
    if (v <= 0) { _hh = 0; _hv = Math.max(-1, (h - MAR) * 2.5); return; }
    const vv = Math.min(1, v);
    const r = vn3(nx * 21 + 11, ny * 21 + 5, nz * 21 + 2), ridge = 1 - Math.pow(Math.abs(2 * r - 1), 1.6); // crista arredondada (a malha não vira pirâmide)
    const r2 = vn3(nx * 45 + 2, ny * 45 + 9, nz * 45 + 6), ridge2 = 1 - Math.pow(Math.abs(2 * r2 - 1), 1.4);
    const mont = ridge * ridge * (.78 + .22 * ridge2 * ridge2) * sst(.2, .6, vv);  // cordilheiras: cristas largas com picos e vales secundários
    let k = Math.min(1, Math.pow(vv, 1.5) * .5 + mont * .7);
    if (v < .6) k *= 1 - (1 - sst(.02, .2, rio)) * .55 * (1 - sst(.4, .6, v)); // rio: vale estreito
    if (v < .45) { const t = Math.min(1, Math.max(0, -l0 / .1)); k *= 1 - (1 - sst(.35, .45, v)) * (1 - t); } // lago: bacia plana
    _hh = k * AMP; _hv = Math.max(.02, k);
    // cidades: manchas em terra baixa, longe do gelo, do deserto fundo, dos lagos e da beira dos rios
    const cz = vn3(nx * 27 + 3, ny * 27 + 3, nz * 27 + 3) * .7 + vn3(nx * 69 + 7, ny * 69 + 1, nz * 69 + 5) * .3;
    _hc = sst(.6, .74, cz) * sst(.02, .06, k) * (1 - sst(.18, .32, k)) * (1 - sst(.68, .8, Math.abs(ny))) * (1 - sst(.62, .8, _hu) * .8)
      * sst(-.05, -.15, _hl) * sst(.03, .07, _hr);
  }
  // AEROPORTOS: 24 lugares [direção, rumo da pista] escolhidos uma vez no relevo (terra baixa, perto da costa; sempre há um de dia).
  // O terreno é aplainado ali na MESMA função que gera a malha, a cor, a floresta e a colisão. Quem desenha a pista é pista.js.
  const P_L = 290, P_W = 105, P_B = 130, R_P = Config.terraR, P_COS = Math.cos((P_L + P_B + 60) / R_P);
  const PISTAS = [[-0.74973, 0.65999, 0.04805, -0.06395, 0, -0.99795], [0.01133, 0.6508, 0.75916, -0.99989, 0, 0.01493], [-0.00741, 0.57967, -0.81482, 0.86335, -0.40743, -0.2977], [0.72577, 0.43682, -0.53145, -0.33543, -0.44977, -0.82776], [0.87798, 0.11214, 0.46537, 0.45512, -0.49685, -0.73892], [-0.79979, 0.01785, 0.60002, 0.51257, -0.49992, 0.6981], [-0.66965, -0.19955, -0.71536, 0.70043, -0.48994, -0.519], [-0.20123, -0.41806, 0.88585, -0.40738, -0.78672, -0.46381], [0.69883, -0.65996, 0.27585, 0.01104, -0.37565, -0.9267], [0.96351, -0.19695, -0.18128, 0.06335, -0.49021, 0.8693], [-0.07983, -0.57242, -0.81606, 0.99525, 0, -0.09736], [-0.67616, -0.61344, 0.40804, 0.71006, -0.39487, 0.583], [-0.62841, 0.58097, -0.51728, -0.07069, -0.70488, -0.7058], [0.4607, 0.34687, 0.81697, 0.83954, -0.46896, -0.27432], [-0.79943, -0.57633, -0.1696, 0.10217, -0.40861, 0.90697], [-0.57529, 0.62209, 0.53108, -0.67831, 0, -0.73478], [0.87395, 0.48213, -0.06136, 0.30112, -0.43805, 0.84702], [0.92689, -0.27616, 0.25418, -0.09841, -0.83235, -0.54545], [0.26768, 0.24085, -0.93292, -0.79922, -0.48528, -0.35461], [-0.21082, 0.09573, 0.97283, 0.4711, -0.86205, 0.18692], [-0.42928, 0.4302, -0.79413, -0.86413, -0.45137, 0.2226], [0.51419, 0.64111, 0.56973, -0.42813, -0.38373, 0.8182], [-0.8409, -0.33877, -0.42205, 0.48649, -0.81482, -0.31527], [0.8574, 0.44018, 0.26665, -0.04702, -0.44896, 0.89232]].map(a => { const n = Math.hypot(a[0], a[1], a[2]); for (let i = 0; i < 3; i++) a[i] /= n; const e = a[0] * a[3] + a[1] * a[4] + a[2] * a[5]; for (let i = 0; i < 3; i++) a[i + 3] -= a[i] * e; const m = Math.hypot(a[3], a[4], a[5]); for (let i = 3; i < 6; i++) a[i] /= m; campoNat(a[0], a[1], a[2]); return { d: a.slice(0, 3), h: a.slice(3), s: [a[4] * a[2] - a[5] * a[1], a[5] * a[0] - a[3] * a[2], a[3] * a[1] - a[4] * a[0]], alt: Math.max(3, _hh), v: Math.max(.05, Math.min(.2, _hv)), u: Math.min(.42, _hu) }; });
  let _hp = 0; const naPista = (p, x, y, z) => [(x * p.h[0] + y * p.h[1] + z * p.h[2]) * R_P, (x * p.s[0] + y * p.s[1] + z * p.s[2]) * R_P]; // u ao longo do rumo e u para a direita
  function campo(nx, ny, nz) {
    campoNat(nx, ny, nz); _hp = 0;
    for (const p of PISTAS) {
      if (nx * p.d[0] + ny * p.d[1] + nz * p.d[2] < P_COS) continue;
      const [a, b] = naPista(p, nx, ny, nz), k = 1 - sst(0, P_B, Math.hypot(Math.max(0, Math.abs(a) - P_L), Math.max(0, Math.abs(b) - P_W))); if (k <= 0) continue;
      _hh += (p.alt - _hh) * k; _hv += (p.v - _hv) * k; _hu += (p.u - _hu) * k; _hr += .2 * k; _hl += (Math.min(_hl, -.2) - _hl) * k; _hc *= 1 - k; _hp = k;
    }
  }
  // chão pavimentado (pista, táxi e pátio): sem grama
  function pavimento(nx, ny, nz) { for (const p of PISTAS) { if (nx * p.d[0] + ny * p.d[1] + nz * p.d[2] < P_COS) continue; const [a, b] = naPista(p, nx, ny, nz); if (Math.abs(a) < 214 && Math.abs(b) < 15 || b > 12 && b < 48 && Math.abs(a) < 192 && (b > 32 || Math.abs(a) > 170) || b >= 44 && b < 99 && Math.abs(a) < 73) return true; } return false; }
  // água de verdade (mar, lago ou rio) neste ponto; mar congelado conta como chão
  function agua(nx, ny, nz) { campo(nx, ny, nz); return (_hv < .001 || _hl > 0 || _hr < .039) && Math.abs(ny) < .83; }
  const cidade = (nx, ny, nz) => { campo(nx, ny, nz); return _hc; };
  const alturaTerra = (nx, ny, nz) => { campo(nx, ny, nz); return _hh; };
  // Malha da Terra: esfera indexada com normais SUAVES (relevo liso, sem facetas), mais fina no PC que no celular.
  function fundoMar(nx, ny, nz) { if (Math.abs(ny) > .82) return 0; campo(nx, ny, nz); return _hv >= .001 && _hl > 0 && _hh < 2 ? Math.min(.7, _hl * 5) : -_hv; } // mar aberto: 0 na praia, até 1 no meio do oceano; negativo em terra. Lago: uma bacia, que começa rasa na margem
  // A altura de cada vértice fica guardada numa grade: a colisão usa exatamente a superfície desenhada (alturaMalha).
  const GW = (typeof Cena !== 'undefined' && Cena.lite) ? 520 : 800, GH = GW / 2;
  let relT = null; // relevo da Terra
  // A malha é cortada em blocos de 20×20 quadrados: só vão para a placa os que estão na frente da câmera e acima do horizonte
  // (rente ao chão, ~95% do globo está escondido atrás dele mesmo). De longe entra uma versão com 1/16 dos triângulos.
  // Os índices e a posição dos blocos são os mesmos para todos os mundos com a mesma grade (topo): só muda a altura de cada bloco.
  const BL = 20, PASSO = 4, topos = {}, SUB = 3, VAGF = Cena.coarse ? 9 : Cena.lite ? 14 : 26; // SUB, VAGF: malha fina perto da nave (ver FINO)
  function topologia(W, H) {
    if (topos[W]) return topos[W]; const W1 = W + 1, idx = [], bs = [], v = new THREE.Vector3(), pt = (i, j) => { const t = j / H * Math.PI, u = i / W * 6.283185307179586; return v.set(-Math.cos(u) * Math.sin(t), Math.cos(t), Math.sin(u) * Math.sin(t)); };
    const quads = (x0, y0, p) => { for (let y = y0; y < y0 + BL; y += p) for (let x = x0; x < x0 + BL; x += p) {
      const a = y * W1 + x + p, b = y * W1 + x, c = (y + p) * W1 + x, d = (y + p) * W1 + x + p; if (y > 0) idx.push(a, b, d); if (y + p < H) idx.push(b, c, d); } };
    for (let y = 0; y < H; y += BL) for (let x = 0; x < W; x += BL) {
      const b = { ini: idx.length, n: 0, c: new THREE.Vector3(), raio: 0, dir: new THREE.Vector3(), ang: 0, x, y }; quads(x, y, 1); b.n = idx.length - b.ini;
      const cada = f => { for (let j = y; j <= y + BL; j++) for (let i = x; i <= x + BL; i++) f(pt(i, j)); };
      cada(p => { b.c.add(p); }); b.c.multiplyScalar(1 / ((BL + 1) * (BL + 1))); b.dir.copy(b.c).normalize();
      cada(p => { b.raio = Math.max(b.raio, p.distanceTo(b.c)); b.ang = Math.max(b.ang, p.angleTo(b.dir)); }); bs.push(b);
    }
    const longe = { start: idx.length, count: 0, materialIndex: 0 }; for (let y = 0; y < H; y += BL) for (let x = 0; x < W; x += BL) quads(x, y, PASSO); longe.count = idx.length - longe.start;
    const fino = idx.length, n0 = W1 * (H + 1), q = BL * SUB, NF = q + 1; for (let s = 0; s < VAGF; s++) for (let y = 0; y < q; y++) for (let x = 0; x < q; x++) { const b = n0 + s * NF * NF + y * NF + x, a = b + 1, c = b + NF; idx.push(a, b, c + 1, b, c, c + 1); }
    return topos[W] = { bs, longe, fino, index: new THREE.BufferAttribute(new Uint32Array(idx), 1), W1 };
  }
  // rel: relevo de um mundo { R, grade, W, H, blocos }
  function fatiar(g, rel) {
    const T = topologia(rel.W, rel.H), R = rel.R; g.setIndex(T.index); g.groups = [T.longe];
    rel.blocos = { longe: T.longe, pool: [], bs: T.bs.map(b => { let m = 0; for (let j = b.y; j <= b.y + BL; j++) for (let i = b.x, k = j * T.W1 + b.x; i <= b.x + BL; i++, k++) if (rel.grade[k] > m) m = rel.grade[k]; return { ini: b.ini, n: b.n, dir: b.dir, ang: b.ang, topo: R + m + 40, c: b.c.clone().multiplyScalar(R + m / 2), raio: b.raio * (R + m) + m / 2 + 40 }; }) };
  }
  const fr = new THREE.Frustum(), mPV = new THREE.Matrix4(), cL = new THREE.Vector3(), cM = new THREE.Vector3(), esf = new THREE.Sphere(), qI = new THREE.Quaternion();
  const cheios = new Set(); // outros mundos com a malha inteira na memória
  // escolhe o que desenhar da Terra e dos outros mundos para ESTA câmera (chamar antes de cada desenho da cena)
  function recortar(terra, cam) { recorta(terra, cam); for (const m of cheios) if (m.visible) recorta(m, cam); }
  function recorta(mesh, cam) {
    const rel = mesh.userData.rel, blocos = rel.blocos, Rg = rel.R, gr = mesh.geometry.groups; mesh.getWorldPosition(cM); const d = cL.setFromMatrixPosition(cam.matrixWorld).sub(cM).length(); gr.length = 0;
    const solto = uFo.value.x + uFo.value.y > .01; if (d > Rg * (solto && Cena.lite ? 3 : 12)) { gr.push(blocos.longe); return; }
    cL.applyQuaternion(qI.copy(mesh.quaternion).invert()).normalize();
    const aberra = mesh.material[0].uniforms.uRelB.value > 1e-4; // perto da luz a imagem se comprime: o que está fora do quadro entra nele
    if (!aberra) fr.setFromProjectionMatrix(mPV.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse));
    const hor = Math.acos(Math.min(1, Rg / d)) + (solto ? .6 : 0); let u = null, k = 0;
    const F = rel.fino; for (let i = 0; i < blocos.bs.length; i++) { const b = blocos.bs[i];
      if (cL.angleTo(b.dir) - b.ang > hor + Math.acos(Math.min(1, Rg / b.topo)) + .01) continue;
      if (!aberra) { esf.center.copy(b.c).applyQuaternion(mesh.quaternion).add(cM); esf.radius = b.raio + (solto ? Rg * .5 : 0); if (!fr.intersectsSphere(esf)) continue; }
      const s = F && F.vaga.get(i); if (s != null) { u = blocos.pool[k] || (blocos.pool[k] = { start: 0, count: 0, materialIndex: 0 }); k++; u.start = F.ini + s * F.nI; u.count = F.nI; gr.push(u); continue; }
      if (u && u.start + u.count === b.ini) u.count += b.n; // blocos vizinhos viram uma chamada só
      else { u = blocos.pool[k] || (blocos.pool[k] = { start: 0, count: 0, materialIndex: 0 }); k++; u.start = b.ini; u.count = b.n; gr.push(u); }
    }
  }
  function geoTerra(R) {
    const g = new THREE.SphereGeometry(R, GW, GH);
    const P = g.attributes.position, n = P.count, aH = new Float32Array(n), aQ = new Float32Array(n * 3), aC = new Float32Array(n);
    const grade = new Float32Array(n);
    for (let i = 0; i < n; i++) {
      const l = Math.hypot(P.getX(i), P.getY(i), P.getZ(i)), x = P.getX(i) / l, y = P.getY(i) / l, z = P.getZ(i) / l;
      campo(x, y, z); const r = R + _hh; grade[i] = _hh;
      aH[i] = _hv; aQ[i * 3] = _hu; aQ[i * 3 + 1] = _hr; aQ[i * 3 + 2] = _hl; aC[i] = _hc;
      P.setXYZ(i, x * r, y * r, z * r);
    }
    g.setAttribute('aH', new THREE.BufferAttribute(aH, 1)); g.setAttribute('aQ', new THREE.BufferAttribute(aQ, 3)); g.setAttribute('aC', new THREE.BufferAttribute(aC, 1));
    g.computeVertexNormals();
    // costura e polos: vértices repetidos na mesma posição recebem a mesma normal (sem linha visível)
    const N = g.attributes.normal, mapa = new Map(), W1 = GW + 1;
    for (let i = 0; i < n; i++) { if (i >= W1 && i < n - W1 && i % W1 && i % W1 !== GW) continue; // só a emenda e os polos têm vértices repetidos
      const k = Math.round(P.getX(i) * 10) + ',' + Math.round(P.getY(i) * 10) + ',' + Math.round(P.getZ(i) * 10); const v = mapa.get(k); if (v) v.push(i); else mapa.set(k, [i]); }
    for (const l of mapa.values()) { if (l.length < 2) continue; let x = 0, y = 0, z = 0; for (const i of l) { x += N.getX(i); y += N.getY(i); z += N.getZ(i); } const m = Math.hypot(x, y, z) || 1; for (const i of l) N.setXYZ(i, x / m, y / m, z / m); }
    relT = { R, grade, W: GW, H: GH, blocos: null, campo: (x, y, z) => { campo(x, y, z); FQ[0] = _hh; FQ[1] = _hv; FQ[2] = _hu; FQ[3] = _hr; FQ[4] = _hl; FQ[5] = _hc; } }; fatiar(g, relT); afinar(g, relT); return g;
  }
  // altura da superfície DESENHADA na direção (nx,ny,nz) (unitária): interpolação na grade da malha
  const alturaMalha = (nx, ny, nz) => relT ? alturaDe(relT, nx, ny, nz) : alturaTerra(nx, ny, nz);
  function alturaDe(rel, nx, ny, nz) {
    const { grade, W, H } = rel; if (!grade) return rel.S ? Mundos.campo(rel.S, nx, ny, nz).h : 0;
    let u = Math.atan2(nz, -nx) / 6.283185307179586; if (u < 0) u += 1;
    const v = Math.acos(Math.max(-1, Math.min(1, ny))) / Math.PI;
    const fx = u * W, fy = v * H, ix = Math.min(W - 1, fx | 0), iy = Math.min(H - 1, fy | 0), tx = fx - ix, ty = fy - iy, W1 = W + 1;
    if (rel.fino && iy >= BL && iy < H - BL) return alturaFina(rel, fx * SUB, fy * SUB);
    const a = grade[iy * W1 + ix], b = grade[iy * W1 + ix + 1], c = grade[(iy + 1) * W1 + ix], d = grade[(iy + 1) * W1 + ix + 1];
    // mesma divisão em triângulos da SphereGeometry: diagonal de a (ix,iy) a d (ix+1,iy+1)
    return tx >= ty ? a + (b - a) * tx + (d - b) * ty : a + (c - a) * ty + (d - c) * tx;
  }
  // ---------- FINO: o globo inteiro tem quadrados largos; os blocos perto da câmera são trocados por outros com 3×3 vezes mais detalhe.
  // Eles moram no fim da mesma malha (mesmo material, sombra e recorte). Na borda de cada bloco os pontos ficam em cima da reta do bloco largo:
  // nunca abre fresta, seja o vizinho largo ou fino. A colisão usa sempre a altura fina, com ou sem o bloco pronto.
  const NF = BL * SUB + 1, VF = NF * NF, FQ = new Float64Array(6); let obraF = null; const cF = new THREE.Vector3(), nF = new THREE.Vector3(), eF = new THREE.Vector3();
  function afinar(g, rel) {
    rel.fino = null; if (rel.R * 6.2832 / rel.W < 45) return; const n0 = (rel.W + 1) * (rel.H + 1), n = n0 + VAGF * VF;
    for (const k of Object.keys(g.attributes)) { const a = g.attributes[k], v = new Float32Array(n * a.itemSize); v.set(a.array); const b = new THREE.BufferAttribute(v, a.itemSize); b.setUsage(THREE.DynamicDrawUsage); g.setAttribute(k, b); }
    rel.fino = { g, n0, ini: topos[rel.W].fino, nI: BL * SUB * BL * SUB * 6, vaga: new Map(), livres: [...Array(VAGF).keys()], alt: [], chave: new Float64Array(4096).fill(-1), val: new Float32Array(4096), u: new THREE.Vector3(9, 9, 9), quer: [] };
  }
  const dirF = (rel, X, Y) => { const u = X / (rel.W * SUB) * 6.283185307179586, t = Y / (rel.H * SUB) * Math.PI, s = Math.sin(t); return nF.set(-Math.cos(u) * s, Math.cos(t), Math.sin(u) * s); };
  function bordaF(rel, X, Y) { // ponto na borda de um bloco: os dois vértices largos e quanto de cada um
    const W1 = rel.W + 1; if (X % (BL * SUB) === 0) { const j = Math.min(rel.H - 1, Y / SUB | 0); return [j * W1 + X / SUB, (j + 1) * W1 + X / SUB, Y / SUB - j]; }
    const i = Math.min(rel.W - 1, X / SUB | 0), k = Y / SUB * W1 + i; return [k, k + 1, X / SUB - i];
  }
  function pontoF(rel, X, Y) { // altura de um ponto da grade fina
    if (X % (BL * SUB) === 0 || Y % (BL * SUB) === 0) { const [a, b, t] = bordaF(rel, X, Y); return rel.grade[a] + (rel.grade[b] - rel.grade[a]) * t; }
    const F = rel.fino, k = Y * (rel.W * SUB + 1) + X, i = (Math.imul(X, 73856093) ^ Math.imul(Y, 19349663)) & 4095; if (F.chave[i] === k) return F.val[i];
    const d = dirF(rel, X, Y); rel.campo(d.x, d.y, d.z); F.chave[i] = k; return F.val[i] = FQ[0];
  }
  function alturaFina(rel, fx, fy) {
    const X = Math.min(rel.W * SUB - 1, fx | 0), Y = Math.min(rel.H * SUB - 1, fy | 0), tx = fx - X, ty = fy - Y, bx = X / (BL * SUB) | 0, by = Y / (BL * SUB) | 0, F = rel.fino, s = F.vaga.get(by * (rel.W / BL) + bx); let a, b, c, d;
    if (s !== undefined) { const G = F.alt[s], o = (Y - by * BL * SUB) * NF + X - bx * BL * SUB; a = G[o]; b = G[o + 1]; c = G[o + NF]; d = G[o + NF + 1]; } else { a = pontoF(rel, X, Y); d = pontoF(rel, X + 1, Y + 1); if (tx >= ty) b = pontoF(rel, X + 1, Y); else c = pontoF(rel, X, Y + 1); }
    return tx >= ty ? a + (b - a) * tx + (d - b) * ty : a + (c - a) * ty + (d - c) * tx;
  }
  function erguer(ob, ms) { // faz um bloco fino, algumas linhas por quadro
    const { rel, bl, T } = ob, F = rel.fino, A = F.g.attributes, t0 = performance.now();
    while (ob.y < NF) { const Y = bl.y * SUB + ob.y;
      for (let x = 0, o = ob.y * NF; x < NF; x++, o++) { const X = bl.x * SUB + x;
        if (x === 0 || x === NF - 1 || ob.y === 0 || ob.y === NF - 1) { const [a, b, t] = bordaF(rel, X, Y); T.h[o] = rel.grade[a] + (rel.grade[b] - rel.grade[a]) * t;
          for (const k in T.a) { const z = A[k].itemSize, v = A[k].array; for (let q = 0; q < z; q++) T.a[k][o * z + q] = v[a * z + q] + (v[b * z + q] - v[a * z + q]) * t; } continue; }
        const d = dirF(rel, X, Y); rel.campo(d.x, d.y, d.z); const r = rel.R + FQ[0]; T.h[o] = FQ[0]; T.a.position[o * 3] = d.x * r; T.a.position[o * 3 + 1] = d.y * r; T.a.position[o * 3 + 2] = d.z * r;
        T.a.aH[o] = FQ[1]; T.a.aQ[o * 3] = FQ[2]; T.a.aQ[o * 3 + 1] = FQ[3]; T.a.aQ[o * 3 + 2] = FQ[4]; if (T.a.aC) T.a.aC[o] = FQ[5]; }
      ob.y++; if (performance.now() - t0 > ms) return false; }
    const p = T.a.position, N = T.a.normal; for (let y = 1; y < NF - 1; y++) for (let x = 1; x < NF - 1; x++) { const o = (y * NF + x) * 3, e = o + 3, w = o - 3, s = o + NF * 3, n = o - NF * 3;
      cF.set(p[s] - p[n], p[s + 1] - p[n + 1], p[s + 2] - p[n + 2]); eF.set(p[e] - p[w], p[e + 1] - p[w + 1], p[e + 2] - p[w + 2]); cF.cross(eF).normalize(); if (cF.x * p[o] + cF.y * p[o + 1] + cF.z * p[o + 2] < 0) cF.negate(); N[o] = cF.x; N[o + 1] = cF.y; N[o + 2] = cF.z; }
    const s = F.livres.pop(), v0 = F.n0 + s * VF; for (const k in T.a) { const z = A[k].itemSize; A[k].array.set(T.a[k], v0 * z); A[k].addUpdateRange(v0 * z, VF * z); A[k].needsUpdate = true; }
    F.alt[s] = T.h; F.vaga.set(ob.i, s); return true;
  }
  function detalhar(mesh, cam) { // uma vez por quadro, no mundo em que a câmera está
    const rel = mesh.userData.rel, F = rel.fino; if (!F) return; mesh.getWorldPosition(cM); cF.copy(cam.position).sub(cM); const d = cF.length(), alt = d - rel.R; if (alt > 4200) return;
    cF.applyQuaternion(qI.copy(mesh.quaternion).invert()).multiplyScalar(1 / d);
    if (F.u.distanceToSquared(cF) > (90 / rel.R) ** 2) { F.u.copy(cF); const L = [], lim = (Cena.coarse ? 1500 : Cena.lite ? 2200 : 3000) / rel.R, bs = rel.blocos.bs; for (let i = 0; i < bs.length; i++) { const b = bs[i], a = cF.angleTo(b.dir) - b.ang; const by = i / (rel.W / BL) | 0; if (a < lim && by > 0 && by < rel.H / BL - 1) L.push([a, i]); } L.sort((x, y) => x[0] - y[0]); F.quer = L.slice(0, VAGF).map(x => x[1]);
      for (const [i, s] of F.vaga) if (!F.quer.includes(i) && F.quer.length + F.vaga.size > VAGF) { F.vaga.delete(i); F.livres.push(s); } }
    if (obraF && (obraF.rel !== rel || !F.quer.includes(obraF.i))) obraF = null;
    if (!obraF) { const i = F.quer.find(i => !F.vaga.has(i)); if (i === undefined) return; if (!F.livres.length) { for (const [k, s] of F.vaga) if (!F.quer.includes(k)) { F.vaga.delete(k); F.livres.push(s); break; } if (!F.livres.length) return; }
      const a = {}; for (const k in F.g.attributes) a[k] = new Float32Array(VF * F.g.attributes[k].itemSize); const T0 = topos[rel.W].bs[i]; obraF = { rel, i, bl: { x: T0.x, y: T0.y }, y: 0, T: { h: new Float32Array(VF), a } }; }
    if (erguer(obraF, F.vaga.size < 2 && alt < 700 ? 40 : Cena.coarse ? 2 : 2.5)) obraF = null;
  }
  // ---------- OUTROS MUNDOS (mundos.js): malha simples ao aparecer; a inteira é feita num Worker ao chegar perto, e só as 3 mais próximas ficam na memória
  const mundosV = [], NW = 96, NH = 48, CHEIAS = Cena.coarse ? 2 : 3, LG = Cena.cru ? 400 : GW; let obreiro = null, pedido = null, nPed = 0;
  function vestir(mesh, m) { // troca a malha do mundo
    const rel = mesh.userData.rel, g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(m.P, 3)); g.setAttribute('normal', new THREE.BufferAttribute(m.N, 3)); g.setAttribute('aH', new THREE.BufferAttribute(m.aH, 1)); g.setAttribute('aQ', new THREE.BufferAttribute(m.aQ, 3));
    g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), rel.R + 460); rel.grade = m.G; rel.W = m.W; rel.H = m.H;
    if (m.W === NW) { if (!simplesI) { const ix = []; for (let y = 0; y < NH; y++) for (let x = 0; x < NW; x++) { const a = y * (NW + 1) + x + 1, b = a - 1, c = b + NW + 1, d = c + 1; if (y > 0) ix.push(a, b, d); if (y < NH - 1) ix.push(b, c, d); } simplesI = new THREE.BufferAttribute(new Uint16Array(ix), 1); } g.setIndex(simplesI); g.groups = [{ start: 0, count: simplesI.count, materialIndex: 0 }]; rel.simples = { g, G: m.G }; rel.nivel = 1; }
    else { fatiar(g, rel); rel.campo = rel.campo || ((x, y, z) => { const q = Mundos.campo(rel.S, x, y, z); FQ[0] = q.h; FQ[1] = q.v; FQ[2] = q.u; FQ[3] = q.rio; FQ[4] = q.lago; }); afinar(g, rel); rel.nivel = 2; cheios.add(mesh); } mesh.geometry = g;
  }
  let simplesI = null;
  const simples = mesh => { if (!mesh.userData.rel.nivel) vestir(mesh, Mundos.malha(mesh.userData.rel.S, NW, NH)); };
  function soltar(mesh) { const rel = mesh.userData.rel, g = mesh.geometry; if (rel.nivel !== 2) return; cheios.delete(mesh); rel.fino = null; if (obraF && obraF.rel === rel) obraF = null; mesh.geometry = rel.simples.g; rel.grade = rel.simples.G; rel.W = NW; rel.H = NH; rel.blocos = null; rel.nivel = 1; g.setIndex(null); g.dispose(); } // o índice é de todos: não vai junto
  // a malha inteira já (retomar uma partida pousada, chegar por um portal)
  function garantir(mesh) { const rel = mesh && mesh.userData && mesh.userData.rel; if (!rel || !rel.S || rel.nivel === 2) return; simples(mesh); vestir(mesh, Mundos.malha(rel.S, LG, LG / 2)); }
  function pedir(mesh) {
    const S = mesh.userData.rel.S; if (obreiro === null) { try { obreiro = new Worker('js/mundos.js?v=247'); obreiro.onmessage = ({ data: m }) => { const q = pedido; pedido = null; if (q && m.id === q.id && q.mesh.userData.rel.nivel < 2) { simples(q.mesh); vestir(q.mesh, m); } }; obreiro.onerror = () => { obreiro = false; pedido = null; }; } catch (e) { obreiro = false; } }
    if (!obreiro) return garantir(mesh); pedido = { id: ++nPed, mesh }; obreiro.postMessage({ id: nPed, S, W: LG, H: LG / 2 });
  }
  const pc = new THREE.Vector3(), ordem = [];
  function cuidar(cam) { // uma vez por quadro
    { let m = null, k = 1e9; const ver = q => { if (!q || !q.visible || !q.userData.rel.fino) return; q.getWorldPosition(pc); const a = pc.distanceTo(cam.position) - q.userData.rel.R; if (a < k) { k = a; m = q; } }; ver(Espaco.terra); for (const q of cheios) ver(q); if (m) detalhar(m, cam); }
    ordem.length = 0; let feito = false;
    for (const m of mundosV) { const rel = m.userData.rel; if (!m.visible || (m.parent && !m.parent.visible)) { rel.d = 1e9; continue; } m.getWorldPosition(pc); rel.d = pc.distanceTo(cam.position) / (rel.R * m.scale.x); if (!rel.nivel && !feito) { simples(m); feito = true; } if (rel.d < 400 && rel.R > 40) ordem.push(m); }
    ordem.sort((a, b) => a.userData.rel.d - b.userData.rel.d); for (const m of cheios) { const i = ordem.indexOf(m); if (i < 0 ? m.userData.rel.d > 700 || cheios.size > CHEIAS : i >= CHEIAS + 1) soltar(m); }
    if (!pedido) for (let i = 0; i < Math.min(CHEIAS, ordem.length); i++) if (ordem[i].userData.rel.nivel === 1) { pedir(ordem[i]); break; }
  }
  const campoDe = (rel, x, y, z) => Mundos.campo(rel.S, x, y, z), liquido = rel => rel.S.molhado && !rel.S.marT;
  // água líquida neste ponto? (gelo e lava contam como chão)
  const aguaDe = (rel, x, y, z) => { if (!liquido(rel) || Math.abs(y) > rel.S.cap - .01) return false; const c = campoDe(rel, x, y, z); return c.v < .001 || c.lago > 0 || c.rio < .039; };
  const fundoDe = (rel, x, y, z) => { if (!rel.S.molhado || Math.abs(y) > rel.S.cap - .02) return 0; const c = campoDe(rel, x, y, z); return c.v >= .001 && c.lago > 0 && c.h < 2 ? Math.min(.7, c.lago * 5) : -c.v; }; // vale também para mar e lago de lava
  function campoTerra(nx, ny, nz) { campo(nx, ny, nz); return { h: _hh, v: _hv, u: _hu, rio: _hr, lago: _hl, cid: _hc, pista: _hp }; }
  // Nuvens volumétricas: cada nuvem é um aglomerado de "puffs" (esferas macias desenhadas como billboards).
  // O shader reconstrói a normal de uma esfera em cada puff e ilumina pelo Sol real: topo claro, base azulada,
  // crepúsculo alaranjado e noite escura. Puffs somem suavemente perto da câmera (dá para atravessar a nuvem).
  function nuvens3D(R, lite) {
    const MAXI = Cena.cru ? 760 : lite ? 1800 : 6400, NC = Cena.cru ? 60 : lite ? 120 : 380; // celular: menos puffs (cada um é transparente e sobrepõe muito)
    const uMaxD = { value: 1e9 }, vestirN = uEsc => { const uni = THREE.UniformsUtils.merge([THREE.UniformsLib.fog]); uni.uSol = uSol; uni.uFo = uFo; uni.uMaxD = uMaxD; uni.uEsc = uEsc; return uni; }; // uSol compartilhado: não clonar
    const molde = uEsc => new THREE.ShaderMaterial({ uniforms: vestirN(uEsc), transparent: !Cena.cru, depthWrite: Cena.cru, fog: true, // desempenho: nuvem cartoon OPACA, sem misturar camadas (bem mais barata)
      vertexShader: `uniform float uMaxD,uEsc;uniform vec4 uFo;attribute vec4 aS;varying vec2 vUv;varying vec3 vC,vCen;varying float vSeed,vH,vD,vSz,vBr;
#include <fog_pars_vertex>
void main(){vec3 c=(modelMatrix*instanceMatrix*vec4(0.,0.,0.,1.)).xyz;vC=c;vCen=(modelMatrix*vec4(0.,0.,0.,1.)).xyz;
vec3 rt=vec3(viewMatrix[0][0],viewMatrix[1][0],viewMatrix[2][0]),up=vec3(viewMatrix[0][1],viewMatrix[1][1],viewMatrix[2][1]);
vUv=position.xy;vSeed=aS.y;vH=aS.z;float hB=length(cameraPosition-vCen)-${R.toFixed(1)},lB=${(Math.sqrt(R) * 26).toFixed(1)}+max(0.,hB-300.)*9.;vBr=1.-smoothstep(lB*.55,lB,length(c-cameraPosition)); // some na bruma antes de mergulhar no horizonte (a curva do mundo pequeno não aparece); do alto se vê cada vez mais longe
vSz=aS.x*uEsc${Cena.cru ? '*vBr' : ''};vec3 w=c+(rt*position.x+up*position.y)*vSz;
vec4 mvPosition=viewMatrix*vec4(w,1.);vD=length(mvPosition.xyz);gl_Position=uEsc<.02||vBr<.01||vD>uMaxD||uFo.x+uFo.y>.3?vec4(2.,2.,2.,1.):projectionMatrix*mvPosition; // além da névoa: nem rasteriza
#include <fog_vertex>
}`,
      fragmentShader: `precision highp float;
#define NUV3 ${lite ? '.06' : 'n3(W*.17)*.12'}
uniform vec3 uSol;varying vec2 vUv;varying vec3 vC,vCen;varying float vSeed,vH,vD,vSz,vBr;
#include <fog_pars_fragment>
#define TOON ${Cena.cru ? 1 : 0}
float h3(vec3 p){p=fract(p*.3183099+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
float n3(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);
return mix(mix(mix(h3(i),h3(i+vec3(1.,0.,0.)),f.x),mix(h3(i+vec3(0.,1.,0.)),h3(i+vec3(1.,1.,0.)),f.x),f.y),mix(mix(h3(i+vec3(0.,0.,1.)),h3(i+vec3(1.,0.,1.)),f.x),mix(h3(i+vec3(0.,1.,1.)),h3(i+vec3(1.,1.,1.)),f.x),f.y),f.z);}
void main(){float r2=dot(vUv,vUv);if(r2>1.)discard;
// o puff é uma ESFERA de verdade: normal e ponto da superfície em coordenadas do MUNDO. Ruído e luz não dependem de como a câmera gira
vec3 rt=vec3(viewMatrix[0][0],viewMatrix[1][0],viewMatrix[2][0]),up=vec3(viewMatrix[0][1],viewMatrix[1][1],viewMatrix[2][1]),fw=vec3(viewMatrix[0][2],viewMatrix[1][2],viewMatrix[2][2]);
vec3 N=normalize(rt*vUv.x+up*vUv.y+fw*sqrt(1.-r2));
vec3 W=vC+N*vSz;
if(TOON==1){float r=sqrt(r2),q=atan(vUv.y,vUv.x),bo=.9+.07*sin(q*5.+vSeed*40.);if(r>bo*smoothstep(40.,190.,vD))discard; // de perto a bolota encolhe até sumir
 vec3 Ru=normalize(vC-vCen);float nz=dot(Ru,uSol),dy=smoothstep(-.1,.28,nz),l=dot(N,uSol)*.45+dot(N,Ru)*.4+vH*.25;
 vec3 k=mix(vec3(.66,.78,.95),vec3(.86,.93,1.),smoothstep(-.02,.02,l));k=mix(k,vec3(1.),smoothstep(.28,.32,l));k=mix(k*vec3(.13,.17,.32),k,dy)+vec3(.8,.3,.1)*exp(-pow(nz*5.,2.))*.4;
 gl_FragColor=vec4(k,1.);
#include <fog_fragment>
 return;}
float n=n3(W*.028+vSeed*19.)*.6+n3(W*.07+3.)*.28+NUV3;
float a=smoothstep(1.,.25,sqrt(r2)+(n-.5)*.62);if(a<.02)discard;
a*=smoothstep(40.,190.,vD)*vBr;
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
    // Dois conjuntos: PERTO, só as nuvens em volta da câmera (o globo tem 9× mais nuvens do que cabem na placa), refeito conforme ela anda;
    // e LONGE, poucas nuvens grandes no globo inteiro, para quem vê do espaço. Um some enquanto o outro aparece.
    const d = new THREE.Object3D(), up = new THREE.Vector3(0, 1, 0), dir = new THREE.Vector3(), qa = new THREE.Quaternion(), qy = new THREE.Quaternion(), off = new THREE.Vector3(), rr = R + AMP + 200;
    const conjunto = () => { const geo = new THREE.PlaneGeometry(2, 2), aS = new THREE.InstancedBufferAttribute(new Float32Array(MAXI * 4), 4), uEsc = { value: 1 }; geo.setAttribute('aS', aS); const im = new THREE.InstancedMesh(geo, molde(uEsc), MAXI); im.frustumCulled = false; im.renderOrder = 1; /* sempre depois do chão: antes, o chão cobria a nuvem e as árvores não */ im.count = 0; return { im, aS, uEsc }; };
    function nuvem(C, n, sem, k) { // k: 1 perto · 3 longe
      let a = sem * 7919 + 13 | 0; const r = () => { a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
      qa.setFromUnitVectors(up, dir); qy.setFromAxisAngle(up, r() * 6.283); qa.multiply(qy); // "chão" da nuvem paralelo à superfície
      const L = (160 + r() * 330) * k, W = L * (.45 + r() * .4), alt = 60 + r() * 90, np = 7 + ((r() * (lite ? 6 : 10)) | 0);
      for (let q = 0; q < np && n < MAXI; q++) {
        const t = r() * 6.283, rad = Math.sqrt(r()), ox = Math.cos(t) * rad, oz = Math.sin(t) * rad, h = Math.max(0, 1 - rad * rad); // aglomerado em domo: centro mais alto, borda baixa e achatada
        off.set(ox * L, h * alt * (.4 + r() * .6), oz * W).applyQuaternion(qa);
        d.position.copy(dir).multiplyScalar(rr).add(off); d.updateMatrix(); C.im.setMatrixAt(n, d.matrix);
        C.aS.setXYZW(n, (70 + r() * 90) * (.7 + .5 * h) * (k > 1 ? 2.4 : 1), r(), h, 0); n++;
      } return n;
    }
    const perto = conjunto(), longe = conjunto(), NT = NC * 9, dirs = new Float32Array(NT * 3), quais = [], ult = new THREE.Vector3(9, 9, 9), cl = new THREE.Vector3();
    for (let c = 0; c < NT; c++) { const u = Math.random() * 2 - 1, a = Math.random() * 6.283, sn = Math.sqrt(1 - u * u); dirs[c * 3] = sn * Math.cos(a); dirs[c * 3 + 1] = u; dirs[c * 3 + 2] = sn * Math.sin(a); }
    { let n = 0; for (let c = 0; c < NC && n < MAXI; c++) { dir.fromArray(dirs, c * 27); n = nuvem(longe, n, c, 3); } longe.im.count = longe.n = n; }
    const g = new THREE.Group(); g.add(perto.im, longe.im); g.userData = { uMaxD, q: 1, seguir(camPos) {
      cl.copy(camPos).sub(g.position).applyQuaternion(qa.copy(g.quaternion).invert()); const h = cl.length() - R, k = Utils.suave(1900, 3300, h); perto.uEsc.value = 1 - k; longe.uEsc.value = k; perto.im.visible = k < .99; longe.im.visible = k > .01; longe.im.count = Math.floor(longe.n * this.q); cl.normalize();
      if (perto.im.visible && ult.distanceToSquared(cl) > (420 / R) ** 2) { ult.copy(cl); quais.length = 0; for (let c = 0; c < NT; c++) { const co = dirs[c * 3] * cl.x + dirs[c * 3 + 1] * cl.y + dirs[c * 3 + 2] * cl.z; if (co > .82) quais.push([co, c]); } quais.sort((a, b) => b[0] - a[0]);
        let n = 0; for (const [, c] of quais) { if (n >= MAXI) break; dir.fromArray(dirs, c * 3); n = nuvem(perto, n, c, 1); } perto.n = n; perto.im.instanceMatrix.needsUpdate = perto.aS.needsUpdate = true; }
      perto.im.count = Math.floor((perto.n || 0) * this.q);
    } }; return g;
  }
  // fotos de cada mundo (pbr.js): solo, rocha e quanto da cor da foto entra (0 = só o claro/escuro); x<0: sem chão sólido
  function camadas(nome, tipo, S) {
    const C = Pbr.C, v = (a, b) => new THREE.Vector3(a, b, .5); if (!Pbr.GLSL || !S) return v(-1, C.ROCHA || 0);
    if (S.marT) return v(C.QUEIMADO, C.ROCHA2); if (S.dens && tipo !== 'deserto') return v(C.GRAMA, C.ROCHA);
    if (nome === 'Marte') return v(C.MARTE, C.ROCHA2); if (S.cap < 0 || nome === 'Plutão' || nome === 'Éris') return v(C.NEVE, C.ROCHA);
    return v(S.duna ? C.ONDAS : S.can || S.mesa ? C.BARRO : C.SOLO, C.CASCALHO);
  }
  // Mundos sem relevo (gigantes e Vênus) são bolas de poucos lados: rente ao chão a face desenhada ficava dezenas de unidades abaixo do raio de verdade.
  // Perto deles entra uma calota lisa em volta da câmera, com anéis cada vez mais largos até o horizonte.
  function calota(mesh, mat, R) {
    const NA = 48, NR = 26, g = new THREE.BufferGeometry(), p = new Float32Array((NA + 1) * NR * 3), idx = [], n = new THREE.Vector3(), e = new THREE.Vector3(), f = new THREE.Vector3(), v = new THREE.Vector3(), ult = new THREE.Vector3(), inv = new THREE.Matrix4(); let hU = 0;
    for (let i = 0; i < NR - 1; i++) for (let j = 0; j < NA; j++) { const a = i * (NA + 1) + j, b = a + NA + 1; idx.push(a, b, a + 1, b, b + 1, a + 1); }
    const at = new THREE.BufferAttribute(p, 3); g.setAttribute('position', at); g.setAttribute('normal', at); g.setIndex(idx);
    const m = new THREE.Mesh(g, mat); m.frustumCulled = false; m.visible = false; mesh.add(m); relCam(mesh, mat.uniforms.uRel); const base = mesh.onBeforeRender; m.onBeforeRender = base;
    mesh.onBeforeRender = (r, sc, cam) => {
      base(r, sc, cam); v.setFromMatrixPosition(cam.matrixWorld).applyMatrix4(inv.copy(mesh.matrixWorld).invert()); const d = v.length(), h = Math.max(8, d - R); m.visible = h < R * .06; if (!m.visible) { hU = 0; return; }
      if (hU && ult.distanceToSquared(v) < h * h * .01 && Math.abs(h - hU) < hU * .1) return; ult.copy(v); hU = h; n.copy(v).multiplyScalar(1 / d);
      e.crossVectors(n, Math.abs(n.y) < .9 ? f.set(0, 1, 0) : f.set(1, 0, 0)).normalize(); f.crossVectors(n, e); const lim = Math.min(.6, Math.acos(R / (R + h)) * 1.25 + .02), a0 = h * .4 / R, q = Math.pow(lim / a0, 1 / (NR - 2));
      for (let i = 0, k = 0; i < NR; i++) { const t = i ? a0 * Math.pow(q, i - 1) : 0, st = Math.sin(t) * R, ct = Math.cos(t) * R; for (let j = 0; j <= NA; j++) { const w = j / NA * 6.283185307, x = Math.cos(w) * st, y = Math.sin(w) * st; p[k++] = n.x * ct + e.x * x + f.x * y; p[k++] = n.y * ct + e.y * x + f.y * y; p[k++] = n.z * ct + e.z * x + f.z * y; } }
      at.needsUpdate = true;
    };
  }
  function criar(nome, tipo, seed, R, atmoCor, semAr) {
    const S = nome === 'Terra' ? null : Mundos.sortear(nome, tipo, seed, R), P = S ? { k: 0, cap: S.cap, A: S.pal[7], B: S.pal[S.dens ? 1 : 4], atmI: NOMEADOS[nome] ? NOMEADOS[nome].atmI : 1 } : params(nome, tipo, seed), fis = fisica(nome, tipo, R), _g = S && S.g ? (fis.g *= S.g, fis.GM *= S.g) : 0, solU = nome === 'Terra' ? uSol : { value: new THREE.Vector3(0, 1, 0) };
    const col = (v, d) => v instanceof THREE.Color ? v : (v ? C(v[0], v[1], v[2]) : C(d, d, d));
    const mat = Relat.shader(new THREE.ShaderMaterial({ vertexShader: VS, fragmentShader: fsDe(S ? 1 : 0), transparent: true, uniforms: {
      uMol, uPi, uR: { value: R }, uSeed: { value: seed * 1.37 }, uK: { value: P.k }, uCap: { value: P.cap }, uLz: { value: 1 }, uBr: { value: 0 }, uBa: { value: new THREE.Vector4(0, 0, 0, 2) }, uBb: { value: new THREE.Vector4(0, 0, 0, 2) }, uXd: { value: new THREE.Vector3(0, 1, 0) }, uXc: { value: new THREE.Vector3() }, 
      uF: { value: P.F || 10 }, uMt, uFo, uGz: { value: tipo === 'gas' ? 1 : 0 }, uFu: { value: FURACOES[nome] ? new THREE.Vector4(...new THREE.Vector3(...FURACOES[nome].dir).normalize().toArray(), FURACOES[nome].r) : new THREE.Vector4() }, uFc: { value: new THREE.Vector3(...(FURACOES[nome] ? FURACOES[nome].cor : [0, 0, 0])) }, uAnN: { value: new THREE.Vector3(0, 0, 1) }, uAnR: { value: new THREE.Vector3() }, uMg: { value: nome === 'Urano' || nome === 'Netuno' ? 1 : 0 }, uVis: { value: 1 }, uT, uAtmI: { value: fis.rho0 > 0 ? (P.atmI || 1) : 0 },
      uA: { value: col(P.A, 0) }, uB: { value: col(P.B, .5) }, uC: { value: col(P.C, .5) }, uAtm: { value: new THREE.Color(atmoCor || 0x4aa8ff) }, uSol: solU, uHaze, uHazeK, uGeo: { value: nome === 'Terra' || S ? 1 : 0 }, ...Pbr.u, uPl: { value: camadas(nome, tipo, S) }, ...(S ? { uPal: { value: S.pal.map(v => new THREE.Vector3(...v)) }, uFlo: { value: S.flo }, uMin: { value: S.min }, uNeve: { value: S.neve }, uMarT: { value: S.marT }, uBio: { value: S.bio }, uAgL: { value: S.aguaLuz || 0 } } : {}), uRel: { value: new THREE.Vector3() } } }), nome);
    const ehTerra = nome === 'Terra', seg = Cena.lite ? 72 : 96; // esfera lisa: o contorno do planeta não pode mostrar facetas
    if (Cena.ultra) { mat.blending = THREE.CustomBlending; mat.blendSrcAlpha = THREE.OneFactor; mat.blendDstAlpha = THREE.ZeroFactor; } // o alfa gravado é o da superfície (marca da água para traco.js)
    const ms = [mat]; ms.uniforms = mat.uniforms; // lista: a malha é desenhada em pedaços (recortar)
    const mesh = new THREE.Mesh(ehTerra ? geoTerra(R) : S ? new THREE.BufferGeometry() : new THREE.SphereGeometry(R, seg, Math.round(seg * .67)), ehTerra || S ? ms : mat);
    if (ehTerra) mesh.userData.rel = relT; else if (S) { mesh.userData.rel = { S, R, grade: null, W: 0, H: 0, blocos: null, nivel: 0, d: 1e9 }; mesh.geometry.boundingSphere = new THREE.Sphere(new THREE.Vector3(), R); mundosV.push(mesh); }
    const cm = Relat.shader(new THREE.ShaderMaterial({ vertexShader: VSA, fragmentShader: FSA, transparent: true, side: THREE.BackSide, blending: THREE.AdditiveBlending, depthWrite: false,
      uniforms: { uR: { value: R }, uTop: { value: fis.atmoR }, uCor: { value: new THREE.Color(atmoCor || 0x4aa8ff) }, uSol: solU, uMt, uFo, uInt: { value: fis.rho0 > 0 ? Math.min(1.4, .6 + fis.rho0 * .5) : 0 }, uVis: { value: 1 }, uRel: { value: new THREE.Vector3() } } }), nome + ' atm');
    if (semAr) { relCam(mesh, mat.uniforms.uRel); return { mesh, solU, S }; }
    if (!S && !ehTerra) calota(mesh, mat, R);
    const casca = new THREE.Mesh(new THREE.SphereGeometry(fis.atmoR * 1.08, Cena.lite ? 64 : 96, Cena.lite ? 40 : 64), cm) // 8% maior que o topo visível: o contorno da malha cai onde o brilho já é zero;
    casca.renderOrder = 2; casca.visible = fis.rho0 > 0;
    if (S || ehTerra) relCam(mesh, mat.uniforms.uRel); relCam(casca, cm.uniforms.uRel);
    const nuvens = nome === 'Terra' ? nuvens3D(R, Cena.lite) : null;
    return { mesh, casca, fis, nuvens, solU, S };
  }
  return { relCam, uMol, uPi, molhar, uMt, uFo, FURACOES, uSol, uT, uHaze, uHazeK, params, fisica, criar, alturaTerra, alturaMalha, campoTerra, recortar, cuidar, garantir, simples, alturaDe, campoDe, aguaDe, fundoDe, AMP, PISTAS, pavimento, agua, fundoMar, cidade };
})();
