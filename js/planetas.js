'use strict';
/* Planetas — superfície procedural em shader (sem textura/sem costura, detalhe cresce ao chegar perto)
   + atmosfera por fresnel + dados físicos (gravidade, densidade do ar). */
const Planetas = (() => {
  const uSol = { value: new THREE.Vector3(0, 1, 0) }, uT = { value: 0 }, uHaze = { value: new THREE.Color(.6, .8, 1) }, uHazeK = { value: 0 }, uBrL = { value: 1100 } /* a que distância a bruma rente ao horizonte fecha: longe.js a afasta onde há o que ver */, uNit = { value: .8 }; // uNit: força da textura nítida do chão (Ultra)
  // Precisão: longe da origem (Marte fica a ~2e7 u) a posição de MUNDO em float32 tem erro de 1–2 u e o planeta "treme".
  // Tudo é calculado RELATIVO À CÂMERA: uRel (centro do mundo - câmera) vem do JS em double e a projeção usa modelViewMatrix.
  // tempestades permanentes · dir: lugar no globo (de manhã quando o jogo começa; o dia deles dura ~24 min) · r: raio (em raios do planeta) · olho e vento em u e u/s · cor no globo, tom das nuvens da parede (furacao.js)
  const FURACOES = { 'Júpiter': { dir: [-.98, -.17, -.3], r: .22, olho: 950, vento: 58, cor: [.78, .34, .2], tom: [1, .72, .56] }, Saturno: { dir: [.5, -.87, -.35], r: .075, olho: 420, vento: 40, cor: [.93, .8, .56], tom: [1.02, .92, .74] }, Netuno: { dir: [-.26, -.97, .4], r: .15, olho: 420, vento: 46, cor: [.13, .24, .62], tom: [.62, .76, 1.05] } };
  const uFuT = { value: new THREE.Vector4() }, uFgT = { value: new THREE.Vector4() }; // furacões da Terra pintados nas nuvens: o de perto e o gigante, que se vê do espaço (meteo.js) · xyz direção, w raio em raios do planeta
  const uFo = { value: new THREE.Vector4() }; // forma dos mundos pela gravidade do universo (ver FORMA)
  const uLua = { value: new THREE.Vector3() }; // direção da Lua vista daqui; o tamanho é a fase (0 nova · 1 cheia)
  const uMt = { value: new THREE.Matrix3() }; // mistura de cores de TODOS os mundos: noutra realidade o chão, o mar e o ar têm outras cores (universos.js)
  // CHÃO MOLHADO (ultra): 0 seco · 1 encharcado. O alfa gravado marca a água, e traco.js põe o reflexo nas poças
  const uTem = { value: 0 }, uMol = { value: 0 }, uPi = { value: new THREE.Vector2() }, RUM = 'float hM(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}float nM(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hM(i),hM(i+vec2(1,0)),f.x),mix(hM(i+vec2(0,1)),hM(i+vec2(1,1)),f.x),f.y);}';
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
// uMo: de onde até onde (u) o bloco vai virando o do nível acima; zw: uDes dele e do pai
  const VS = FORMA + 'attribute float aH,aA;attribute vec2 aC;attribute vec3 aQ;attribute vec4 aB,aBn,aBio;attribute vec3 aBq;varying vec4 vBio;uniform vec4 uMo;uniform vec3 uRi;varying float vDes,vRi;uniform vec3 uRel,uSol,uOg,uOm;varying vec3 vP,vD,vW,vNm,vQ,vSl;varying float vH,vCid,vA,vHs;void main(){vBio=aBio;mat3 M=mat3(modelMatrix);vec3 p0=position;float mo=uMo.y>0.?max(uRi.z,smoothstep(uMo.x,uMo.y,length(M*position+uRel))):0.;vDes=mix(uMo.z,uMo.w,mo);vRi=mix(uRi.x,uRi.y,mo);if(mo>0.)p0+=normalize(uOg+position)*(aB.x-aA)*mo;vHs=mix(aC.y,aB.z,mo);vP=uOg+p0;vD=uOm+p0;vA=mix(aA,aB.x,mo);vH=mix(aH,aB.y,mo);vQ=mix(aQ,aBq,mo);vCid=mix(aC.x,aB.w,mo);vNm=mo>0.?normalize(mix(normal,aBn.xyz,mo)):normal;vW=(M*p0+uRel)*M;vSl=uSol*M;vec3 pD=uFo.x+uFo.y+uFo.z<.004?p0:p0+forma(vP,length(M*p0+uRel))-vP;\n#define position pD\nvW=(M*position+uRel)*M;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}'; // vW e vSl (rumo do Sol) nos eixos do próprio mundo: Urano gira deitado
  // RUÍDO EM TEXTURA (leve): o mesmo ruído de valor, periódico em 256, guardado em 256 × 256. A camada z+1 é a camada z deslocada (37, 17) e mora no canal G: uma leitura filtrada
  // faz o serviço de oito sorteios. O chão usa de 5 a 15 ruídos por ponto da tela, e era isso que segurava o celular (medido num Galaxy A17)
  let TAB = null; // a tabela do ruído, para o JS fazer a MESMA conta do chão (campina)
  const uNo = { value: null }; if (Cena.lite) { const n = 256, a = new Uint8Array(n * n), d = new Uint8Array(n * n * 2); let s = 7919; for (let i = 0; i < a.length; i++) { s = (Math.imul(s, 1664525) + 1013904223) >>> 0; a[i] = s >>> 24; } for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const i = (y * n + x) * 2; d[i] = a[y * n + x]; d[i + 1] = a[(y + 17 & 255) * n + (x + 37 & 255)]; }
    const t = uNo.value = new THREE.DataTexture(d, n, n, THREE.RGFormat); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.minFilter = t.magFilter = THREE.LinearFilter; t.unpackAlignment = 1; t.needsUpdate = true; }
  // No ULTRA a mesma ideia, sem perder nada: cada ponto da tabela já traz os quatro cantos da célula e a mistura é feita em conta exata (o filtro da placa daria degraus de perto).
  // Duas leituras no lugar de oito sorteios. Cada camada é deslocada por um passo que muda com ela: o desenho não se repete antes de 256 células
  else { const n = 256, a = new Uint8Array(n * n), d = new Uint8Array(n * n * 4); let s = 7919; for (let i = 0; i < a.length; i++) { s = (Math.imul(s, 1664525) + 1013904223) >>> 0; a[i] = s >>> 24; } TAB = a; for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const i = (y * n + x) * 4, X = x + 1 & 255, Y = (y + 1 & 255) * n; d[i] = a[y * n + x]; d[i + 1] = a[y * n + X]; d[i + 2] = a[Y + x]; d[i + 3] = a[Y + X]; }
    const t = uNo.value = new THREE.DataTexture(d, n, n, THREE.RGBAFormat); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.minFilter = t.magFilter = THREE.NearestFilter; t.unpackAlignment = 1; t.needsUpdate = true; }
  const NZ = `precision highp float;
#define OCT ${Cena.cru ? 4 : Cena.lite ? 5 : 8}
#define CRU ${Cena.cru ? 1 : 0}
#define ULT ${Cena.ultra ? 1 : 0}
#define DETF ${Cena.lite ? '.5' : 'vn(Pr*.85+1.)'}
uniform float uR,uSeed;uniform sampler2D uNo;
float hs(vec3 p){p=mod(p,256.);p=fract(p*.3183099+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
${Cena.lite ? `float vn(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);vec2 t=textureLod(uNo,(mod(i.xy+vec2(37.,17.)*i.z,256.)+f.xy+.5)*.00390625,0.).xy;return mix(t.x,t.y,f.z);}` : `ivec2 cam3(int z){return ivec2(z*(z*113+37),z*(z*71+17));}
float vn(vec3 x){vec3 i=floor(x),f=x-i;f=f*f*(3.-2.*f);ivec3 k=ivec3(i);vec4 m=mix(texelFetch(uNo,(k.xy+cam3(k.z))&255,0),texelFetch(uNo,(k.xy+cam3(k.z+1))&255,0),f.z);vec2 n=mix(m.xz,m.yw,f.x);return mix(n.x,n.y,f.y);}`}
float gPx2=1.;float vf(vec3 p,float f){float w=clamp(.42/(f*gPx2)-.6,0.,1.);return w<=0.?.5:mix(.5,vn(p),w);}
float fbm(vec3 p,float px){float a=.5,s=0.,f=1.;for(int i=0;i<OCT;i++){float w=clamp(6.2832*uR/(2.2*f)/px*.4-.5,0.,1.);if(w<=0.){s+=a;break;}s+=a*(w*vn(p*f+uSeed)+(1.-w)*.5);f*=2.03;a*=.5;}return s;}`;
  const MP = typeof PlacaGpu !== 'undefined' && PlacaGpu.placa ? 'mediump ' : ''; // cores em meia precisão, só no WebGPU (glwgsl.js)
  const fsDe = ALI => `#define ALI ${ALI}
` + NZ + (ALI ? CORES_A : CORES_T) + (Pbr.GLSL ? '\n#define PBR 1' + Pbr.GLSL + 'uniform vec3 uPl;' : '') + SombraU.GLSL + (ALI ? '' : Massa.GLSL) + (Ondas.pode ? '\n#define OND 1\n' + Ondas.GLSL(true) : '') + `uniform mat3 uMt;uniform vec4 uFo;varying vec4 vBio;varying vec4 vDf;varying vec3 vNd;uniform vec4 uFu,uFg;uniform vec3 uFc,uAnN,uAnR;uniform vec3 uRel;uniform float uTem,uK,uCap,uF,uMg,uVis,uT,uAtmI;uniform vec3 uA,uB,uC,uAtm,uSol,uHaze;uniform float uNit,uHazeK,uBrL,uLz,uBr,uMol;uniform vec2 uPi;uniform vec3 uXd,uXc;uniform vec4 uBa,uBb;varying vec3 vP,vD,vW,vNm,vQ,vSl;varying float vH,vCid,vA,vHs;uniform vec3 uOm,uOc,uNuC;uniform vec4 uNuv;varying float vDes,vRi;
#define uDes vDes

#ifdef PBR
// placas de gelo (Voronoi 2D): x = distância até a borda da placa, y = sorteio da placa
vec2 h22(vec2 p){vec3 q=fract(vec3(p.xyx)*vec3(.1031,.103,.0973));q+=dot(q,q.yzx+33.33);return fract((q.xx+q.yz)*q.zy);}
vec2 placas(vec2 x){vec2 n=floor(x),f=fract(x),mg=vec2(0.),mr=vec2(0.);float md=8.,id=0.;
 for(int j=-1;j<=1;j++)for(int i=-1;i<=1;i++){vec2 g=vec2(i,j),r=g+h22(n+g)*.9+.05-f;float d=dot(r,r);if(d<md){md=d;mr=r;mg=g;id=h22(n+g+7.).x;}}
 md=8.;for(int j=-2;j<=2;j++)for(int i=-2;i<=2;i++){vec2 g=mg+vec2(i,j),r=g+h22(n+g)*.9+.05-f,k=r-mr;if(dot(k,k)>1e-4)md=min(md,dot(.5*(mr+r),normalize(k)));}
 return vec2(md,id);}
#endif
// CRATERA pintada, uma por célula de lado S. Devolve xyz inclinação do chão · w claro (borda, raios) ou escuro (fundo). L: Sol · tE: tangente da altura dele · so: quanto de Sol sobra (a borda faz sombra dentro da bacia)
// a marca é o corte de uma bola com o chão: fica sempre inteira, redonda e dentro da célula
vec4 buraco(vec3 N,float S,float o,vec3 L,float tE,float px,inout float so){vec3 q=N*(uR/S)+S*.0137+o,i=floor(q),d=q-i-.5;vec4 hh=fract(mod(i,256.).xyzx*vec4(.1031,.103,.0973,.1099));hh+=dot(hh,hh.wzxy+33.33);hh=fract((hh.xxyz+hh.yzzw)*hh.zywx);/* um sorteio só, de quatro números: eram cinco contas por cratera */float ra=hh.w,r=.1+.1*ra*ra,m=1.7*r;d-=hh.xyz*.3-.15;float a=dot(d,N),b=m*m-a*a;if(b<=.0004)return vec4(0.);
 float R=sqrt(b)/1.7,w=smoothstep(.8,2.,R*S/px);if(w<=0.)return vec4(0.);d-=N*a;float l=length(d),x=l/R;if(x>1.7)return vec4(0.);vec3 u=d/(l+1e-6);x*=1.+.1*(vn(u*1.7+i)-.5)+.035*(vn(u*5.+i)-.5); // borda irregular
 float fr=fract(ra*57.31+hh.x*13.7);fr*=fr;float g=smoothstep(8000.,40000.,S*R*8.),dp=mix(.1,.4,fr)*mix(1.,.62,g),in_=1.-smoothstep(.93,1.03,x),fl=mix(1.,smoothstep(.3,.62,x)*1.35,g); // velha e rasa ou nova e funda · as grandes têm fundo plano e um pico no meio
 float te=mix(1.,.72+.56*smoothstep(.35,.65,fract(x*5.+vn(u*4.+i)*.8)),g*smoothstep(.55,.7,x)); // degraus na parede das grandes
 float t=-2.*dp*x*fl*te*in_+dp*.8*smoothstep(.98,1.06,x)*(1.-smoothstep(1.06,1.6,x)),pk=g*step(.4,fr)*smoothstep(.17,.09,x)*smoothstep(.0,.04,x);t+=pk*.55;
 if(x<1.03){vec3 e=d/R;float pl=dot(e,L),c=-pl+sqrt(max(0.,1.02-x*x+pl*pl)),hB=dp*mix(1.-x*x,min(1.,(1.-x*x)*1.5),g)+dp*.14;so*=1.-w*smoothstep(-.03,.09,hB-c*tE)*.93*(1.-pk);}
 float ray=smoothstep(.8,.95,fr)*smoothstep(1.,1.12,x)*(1.-smoothstep(1.15,1.65,x))*smoothstep(.4,.75,vn(u*6.+i*3.)),bo=exp(-pow((x-1.02)*8.,2.));
 return vec4(u*t,(bo*.16+ray*.3)*(.35+.65*fr)-.09*(1.-smoothstep(.5,.95,x))*fr)*w;}
float racha(vec3 q){vec3 w=CRU==1?q+(vn(q*.6)-.5)*vec3(1.4,-1.4,1.):q+(vec3(vn(q*.6),vn(q*.6+9.),vn(q*.6+21.))-.5)*1.4;float a=1.-abs(2.*vn(w*.5)-1.),b=1.-abs(2.*vn(w*1.3+5.)-1.);return max(smoothstep(.9,.97,a),smoothstep(.93,.985,b)*.6);}
vec2 banco(vec3 q,vec3 o){q+=(vn(q*.31+4.)-.5)*1.6;float a=vn(q*.37+9.)*.4+vn(q)*.38+vn(q*2.9+5.)*.22,b=vn((q+o)*.37+9.)*.4+vn(q+o)*.38+vn((q+o)*2.9+5.)*.22;return vec2(a,a-b);}
#if ALI==0
${Campos.GLSL}${Cidades.GLSL}uniform sampler2D uSbT;uniform vec4 uSbE,uSbF;uniform float uSbK;uniform vec3 uLua;
float avn(vec2 g,float e,float l,float aw){vec2 d=abs(fract(g/e+.5)-.5)*e;float m=min(d.x,d.y);return clamp((l*.5-m)/aw+.5,0.,1.)*min(1.,l/aw);} // avenida a cada e, com largura l
// cúmulos de lado S: x cobertura · y luz (borda cinza, miolo claro) · z sombra no chão
vec4 cumul(vec3 N,vec3 Nc,vec3 Ls,float S,float px){vec3 q=Nc*(uR/S),o=Ls*max(.17,420./S);float m=vn(q*.075+2.),f1=vn(q*3.1),b0=vn(q+7.),d=clamp(S/px*.03-.5,0.,1.),b=b0*.6+f1*.28+mix(.5,vn(q*9.3),d)*.12;
 float b2=vn(q+o+7.)*.6+vn(q*3.1+o*1.6)*.28+.06,li=.7-.3*smoothstep(.3,.8,m),x=smoothstep(li,li+.05+.04*(1.-d),b); // b2: a nuvem um passo na direção do Sol. Mais alta que aqui: sombra; mais baixa: encosta iluminada
 float bs=vn(N*(uR/S)+o*1.4+7.)*.6+vn(N*(uR/S)*3.1+o*3.)*.28+.06;
 return vec4(x,clamp(.8+.22*smoothstep(li,li+.17,b)+(b-b2)*1.9,.62,1.2),smoothstep(li-.02,li+.05,bs),0.);}
vec3 h32(vec3 p){p=fract(p*vec3(.1031,.103,.0973));p+=dot(p,p.yxz+33.33);return fract((p.xxy+p.yxx)*p.zyx);}
// povoados: um lugar por quadrado de lado S; uns são vilas, poucos são metrópoles; entre eles, estradas tortas e fracas
vec3 povo(vec2 g,float fa,float S,float po,float pm){vec2 q=g/S,i=floor(q);vec3 k=h32(vec3(i,fa*7.+S*.01));vec2 d=q-i-.5-(k.xy-.5)*.55;float z=fract(k.z*17.3),tam=.035+.11*z*z*z*z,r=length(d),ch=step(k.z,po*1.1),w=1.-smoothstep(.16,.26,r);
 float n=vn(vec3(q*7.,fa))*.5+vn(vec3(q*17.,fa+5.))*.5,l=exp(-r*r/(tam*tam))*(.55+.9*n)+.16*tam/(r+.03)*smoothstep(.35,.75,n)*3.;
 float es=1.-smoothstep(0.,.035+pm/S,abs(vn(vec3(q*.9,fa+S*.013))-.5));
 return mix(vec3(1.,.62,.28),vec3(1.,.87,.68),fract(k.x*9.1)*.8)*(ch*w*l*(.7+.8*z)+es*po*po*.1);}
#endif
float lodW(float tam,float px){return clamp(tam/px*.25-.5,0.,1.);}
void main(){
if(distance(vW,uBa.xyz)<uBa.w||distance(vW,uBb.xyz)<uBb.w)discard; // bocas do túnel (fundo.js)
vec3 N=normalize(vP),V=normalize(-vW),L=normalize(vSl),Nm=N; // vW: posição relativa à câmera
float brP=0.,rgP=.8;
#ifdef PBR
vec3 dX=dFdx(vD),dY=dFdy(vD);
#endif
#if ALI==1
// LUA DE VERDADE (img/lua.jpg, medida pela sonda LRO): r, g = inclinação do chão para leste e norte · b = claro/escuro. Fora da Lua uLuaK = 0
vec3 luA=vec3(0.),luT=vec3(.5);if(uLuaK>0.){vec3 Q=N;float pq=max(.03,length(vW)*.0025),zo=1.-smoothstep(900.,3200.,pq); // zo: 1 = perto, mapa ampliado
 if(zo>0.){vec3 w=vec3(0.);float S=7000.,k=1.;for(int i=0;i<4;i++,S*=.3,k*=.5){float e=smoothstep(1.5,4.,S/pq);if(e<=0.)break;vec3 y=N*(uR/S)+float(i)*9.1;w+=(vec3(vn(y),vn(y+17.3),vn(y+41.7))-.5)*k*e;}Q=normalize(N+w*zo*(9500./uR));}
 float a=atan(-Q.z,Q.x)*.15915494+.5,b=fract(a+.5)+.5;luT=texture2D(tLua,vec2(fwidth(a)<=fwidth(b)+1e-4?a:b,asin(clamp(Q.y,-1.,1.))*.31830989+.5)).rgb;vec2 g=luT.rg*2.-1.;g*=abs(g)*.7;vec3 E=normalize(vec3(N.z,0.,-N.x)+1e-6);luA=-(E*g.x+cross(N,E)*g.y);} // na emenda (180°), a volta com a menor diferença
#endif
#ifdef OND
vec3 oX=dFdx(vD),oY=dFdy(vD);float onF=uOn.w;
#else
float onF=0.;
#endif
#ifdef PBR
gVp=V;gPx=.05*uPbr*(1.-smoothstep(28.,95.,length(vW))); // perto: as saliências da foto escondem o que está atrás delas
#endif
float dist=length(vW),px=max(.03,dist*.0025);gPx2=px;
vec3 q=N*2.2,Lt=normalize(L-N*dot(L,N)+1e-4);${MP}vec3 col=vec3(.5);
float ond=.55,cobre=0.,gel=0.,mar=0.,lat=abs(N.y),sh=1.,spec=0.,em=0.,h=0.,roG=0.,alp=0.,lights=0.,fres=0.,acende=.5;vec3 carro=vec3(0.),bioV=vec3(0.);float noiteC=1.-smoothstep(-.12,.0,dot(N,normalize(vSl)));
if(uK<.5){
 {Nm=normalize(vNm);h=mix(vH,vHs,smoothstep(${(48 * NB * FAT).toFixed(1)},${(123 * NB * FAT).toFixed(1)},dist));
  if(uDes>0.){${ALI ? 'float h0=h;' : ''}vec3 q=vP*1.09e-4;h+=uDes*(h>0.?1.:.6)*((vf(q+3.7,2.2e-4)-.5)*.27+(vf(q*2.03+2.6,4.4e-4)-.5)*.16+(vf(q*4.1+4.8,9e-4)-.5)*.1)+.012*uDes*step(0.,h);${ALI ? 'if(h0>0.)h=max(h,min(h0,.05));' : ''}} // bloco largo: o relevo miúdo que não coube na malha volta como mancha de cor (sem degrau entre um bloco e outro)
  vec3 Pw=vD-N*vA;float perto=CRU==1?0.:1.-smoothstep(500.,5000.,dist);
  float bw=CRU==1||!(abs(h)<.015||vQ.z>-.026||abs(vQ.y)<.065)?0.:(vf(Pw*.021,.021)-.5)*.03+(vf(Pw*.09,.09)-.5)*.012*perto; // margem irregular (não segue as arestas da malha)
  float agua=max(max(1.-smoothstep(-.004,.006,h+bw*.4),smoothstep(-.004,.004,vQ.z+bw)),vRi*(1.-smoothstep(.037,.043,abs(vQ.y)/max(vRi,.02)+bw))*(1.-smoothstep(.42,.5,h)));
#if ALI==1
  if(uSec>.5){agua=0.;h=max(h,.093);} // mundo sem líquido: o relevo miúdo de longe não vira lago nem praia
#endif
  mar=agua;
  // a margem e a correnteza saem da inclinação dos campos do relevo: distância em u até a beira (sd dentro d'água, sl em terra) e o rumo do rio
  float sd=400.,sl=400.,rioA=0.;vec3 fluxo=vec3(0.);${MP}vec3 wR=AGR,wM=AGR,wF=AGF,wI=CRU==1?CAI:AGI;float wP=1.-smoothstep(1400.,3400.,dist);
  {vec3 d1=dFdx(vW),d2=dFdy(vW),c1=cross(d2,N),c2=cross(N,d1);float dt_=dot(N,cross(d1,d2));dt_=abs(dt_)<1e-7?1e-7:dt_;
   vec3 gH=(dFdx(vH)*c1+dFdy(vH)*c2)/dt_,gL=(dFdx(vQ.z)*c1+dFdy(vQ.z)*c2)/dt_,gR=(dFdx(vQ.y)*c1+dFdy(vQ.y)*c2)/dt_;float lH=max(length(gH),1e-6),lL=max(length(gL),1e-6),lR=max(length(gR),1e-6);
   if(wP>0.){float a=-vH/lH,b=lL>.02?-400.:vQ.z/lL,c=(.04-abs(vQ.y))/lR;sd=clamp(max(a,max(b,c)),0.,400.);sl=clamp(min(-a,min(-b,-c)),0.,400.);
    if(h>0.&&vQ.z<0.){rioA=1.;fluxo=cross(N,gR)/lR;if(ALI==1)fluxo*=sign(dot(fluxo,vec3(.57,.21,.79)));}}}
  float doce=h<=0.&&ALI==0?smoothstep(0.,.03,vQ.z)*(1.-smoothstep(.2,.5,-h)):0.; // mar raso de dentro do continente: a mesma cor do lago vizinho (mundos.js marca)
  if(agua>0.){ // COR DA ÁGUA conforme o lugar: trópico turquesa, temperado azul-esverdeado, polo cor de aço; por dentro, rio de mata, de deserto, barrento ou de degelo
   float rg=vn(N*47.+3.),rg2=vn(N*310.+8.);
#if ALI==0
   float tro=1.-smoothstep(.28,.5,lat),fri=smoothstep(.55,.78,lat),alg=smoothstep(.52,.72,rg)*(1.-tro)*.6;
   if(h<=0.){wR=mix(mix(vec3(.2,.7,.7),vec3(.28,.84,.79),tro),vec3(.46,.72,.8),fri);wM=mix(mix(vec3(.07,.46,.64),vec3(.05,.58,.76),tro),vec3(.2,.44,.58),fri);wF=mix(mix(vec3(.03,.2,.46),vec3(.02,.27,.68),tro),vec3(.08,.2,.36),fri);
    wR=mix(wR,vec3(.3,.7,.5),alg);wM=mix(wM,vec3(.1,.48,.44),alg);}
   if(h>0.||doce>0.){${MP}vec3 mR=wR,mM=wM,mF=wF;float sc=smoothstep(.42,.62,vQ.x),mt=1.-smoothstep(.22,.36,vQ.x),fr=max(fri,smoothstep(.3,.5,h)),bar=smoothstep(.56,.68,rg2*.6+rg*.4)*(1.-sc*.6);
    wR=mix(vec3(.2,.64,.78),vec3(.3,.56,.4),mt);wR=mix(wR,vec3(.16,.78,.72),sc);wR=mix(wR,vec3(.62,.5,.3),bar*.85);wR=mix(wR,vec3(.5,.86,.88),fr);wR=mix(wR,vec3(.3,.4,.24),vBio.x*.75);wR=mix(wR,vec3(.12,.86,.88),max(vBio.y,vBio.z));wR=mix(wR,vec3(.44,.35,.2),vBio.w*.75);wM=wR*vec3(.62,.76,.84);wF=wR*vec3(.36,.52,.66);if(h<=0.){wR=mix(mR,wR,doce);wM=mix(mM,wM,doce);wF=mix(mF,wF,doce);}}
#else
   wR=mix(AGB,AGR,.25)*(CRU==1?1.15:1.);wM=AGR*(CRU==1?1.25:1.);wF=AGF*(CRU==1?1.6:1.);{vec3 tn=mix(vec3(1.18,.96,.82),vec3(.82,1.02,1.2),smoothstep(.3,.7,rg*.6+rg2*.4));wR*=tn;wM*=tn;if(h>0.){wR=mix(wR,AGI,.6);wM=wR*.8;wF=wR*.6;}}
#endif
   if(CRU==0){wR=wR*wR*.9+.04*wR;wM=wM*wM*.9;wF=wF*wF*.8;}wI=wR;if(ALI==0&&CRU==0&&h>0.)wI=mix(wR,vec3(.17,.155,.085),.7*wP);}
  if(agua>.999){ // mar, lagos e rios
   float dep=clamp(-h*1.6,0.,1.),raso=1.-smoothstep(0.,.11,-h);
   float fd=h<=0.?mix(-h*1000.,440.,doce*(1.-wP)):mix(440.,clamp(max(vQ.z*900.,(.04-abs(vQ.y))*1900.),0.,440.),wP); /* direto dos campos do relevo: medida pela inclinação de cada triângulo (sd), a fundura saía em cacos escuros */ /* de longe o lago é escuro: chega lá aos poucos */col=mix(mix(wR,wM,smoothstep(8.,75.,fd)),wF,smoothstep(70.,430.,fd));
#if ALI==0
   if(CRU==0&&(h>0.||doce>.02)&&wP>0.){float ra=(h>0.?1.:doce)*(1.-smoothstep(0.,24.,fd+(vf(Pw*.09+3.,.09)-.5)*16.))*wP;col=mix(col,vec3(.2,.185,.1)*(.65+.7*vf(Pw*.55,.55)),ra*.72);} // na beira do rio e do lago a água é rasa: aparece o fundo de barro
#endif
   spec=1.;fres=pow(1.-max(dot(N,V),0.),5.);
#if ALI==1
   if(uMarT>.5){float k1=clamp(18./px*.25-.5,0.,1.),k2=clamp(60./px*.25-.5,0.,1.),g=vf(Pw*.002+5.,.002),a=mix(.5,vn(Pw*.014+vec3(uT*.00004,0.,uT*.00003)),k2),b=mix(.5,vn(Pw*.05-vec3(0.,uT*.00006,0.)),k1),cr=smoothstep(.36,.52,g*.25+a*.35+b*.4); // crosta escura com brasa por baixo
    float q=(1.-cr)*(.55+.45*b)+.1*(1.-smoothstep(0.,.05,-h));col=mix(LVC*.55,vec3(.075,.06,.06)+LVC*.05,cr);em=q*.85+.05;spec=0.;fres=0.;}else
#endif
   {
#if ALI==1
    if(uAgL>0.){float k1=clamp(20./px*.25-.5,0.,1.),b=vn(Pw*.016+vec3(uT*.00006));bioV=mix(AGB,vec3(1.),.1)*uAgL*(b*b*b*1.1+k1*pow(vn(Pw*.09-vec3(uT*.0002,0.,0.)),4.)*1.6)*(1.-smoothstep(.1,.6,-h)*.6);} // plâncton que brilha à noite
#endif
   if(CRU==1){float o=vn(Pw*.09+vec3(uT*.0006,uT*.00035,-uT*.0004))*.68+vn(Pw*.15-vec3(uT*.0007,uT*.0004,-uT*.0005))*.32,pe=1.-smoothstep(500.,1600.,dist),fz=fd; // cartoon: degraus de fundura e riscos de onda
    col=mix(wR,wM,smoothstep(30.,38.,fz+o*24.));col=mix(col,mix(wM,wF,.55),smoothstep(110.,130.,fz+o*60.));col=mix(col,wF,smoothstep(270.,300.,fz+o*110.));col=mix(col,wF*.78,smoothstep(520.,560.,fz+o*160.));
    col=mix(col,ALI==1?mix(CAB,vec3(1.),.45):mix(wR,vec3(1.),.5),smoothstep(.665,.69,o)*pe*(1.-rioA));spec=.5;ond=o;}
   if(wP>0.){ // ONDAS, ESPUMA, CORRENTEZA E CACHOEIRA
    float nn=vn(Pw*.035),af=1.-smoothstep(2.,9.,px),es=0.,bz=CRU==1?.04:.1;
    if(rioA<.5){float t=uT*.0011,ar=h<=0.?1.:.35; // ondas que chegam e quebram na praia; no lago, só a marola
     float o1=sin(sd*.1+t+nn*4.),q1=(1.-smoothstep(45.,130.,sd))*smoothstep(.3,.46,vn(Pw*.021+vec3(t*.05)));float sal=CRU==1?1.:h<=0.?1.-doce:0.;es=smoothstep(.8-bz,.86+bz*.3,o1)*q1*ar*sal;es=max(es,(1.-smoothstep(2.+5.*ar+3.*ar*sin(t+nn*4.),4.+8.*ar+3.*ar*sin(t+nn*4.),sd))*mix(.1,1.,sal));
     if(h<=0.&&onF<=0.){vec3 vt=normalize(cross(N,vec3(.31,.9,.29)));float o2=dot(Pw,vt)*.075-uT*.0012+nn*7.;col=mix(col,mix(wR,wM,.35),smoothstep(.55-bz,.62+bz,sin(o2))*.4*smoothstep(60.,140.,sd)*(1.-smoothstep(900.,2600.,dist)));es=max(es,smoothstep(.93,.97,sin(o2))*smoothstep(.6,.68,vn(Pw*.06-vt*uT*.0009))*smoothstep(80.,160.,sd)*(1.-smoothstep(700.,1700.,dist)));}} // mar aberto: vagas longas com crista branca aqui e ali
    else{float inc=1.-dot(normalize(vNm),N),que=smoothstep(.03,.13,inc),p1=fract(uT*.00042),p2=fract(uT*.00042+.5),w=abs(2.*p1-1.),am=38.+60.*que; // rio: o desenho anda com a corrente, em duas fases que se revezam
     vec3 f1=Pw-fluxo*(p1-.5)*am,f2=Pw-fluxo*(p2-.5)*am+17.;float r1=mix(vn(f1*.13)*.65+vn(f1*.31)*.35,vn(f2*.13)*.65+vn(f2*.31)*.35,w),ris=sin(vQ.y*620.+r1*7.);
     col=mix(col,mix(wR,vec3(1.),.4),smoothstep(.6-bz,.7+bz,ris*.5+r1*.6)*.55*(1.-smoothstep(700.,2000.,dist)));es=max(smoothstep(.6-bz*.5,.64+bz*.5,r1)*(CRU==1?.8:mix(.28,.8,que)),(1.-smoothstep(1.5,4.5,sd+r1*3.-1.5))*(CRU==1?1.:mix(.14,1.,que)));/* espuma branca só onde a água cai */es*=1.-smoothstep(900.,2400.,dist)*(1.-que);
     if(que>0.){float cy=vA*.045+uT*.0032,de=vn(Pw*.17+N*cy),d3=vn(Pw*.07+N*(cy*.6)+7.);es=max(es,que*(.55+.45*smoothstep(.36,.46,de*.6+d3*.4)));}} // queda: véus brancos descendo
    col=mix(col,vec3(.95,.99,1.)*(CRU==1?1.:.82),clamp(es,0.,1.)*(CRU==1?1.:mix(.3,.82,max(rioA,1.-smoothstep(12.,34.,sd))))*mix(af,1.,rioA*.6)*wP);spec*=1.-.8*es;}
   if(CRU==0&&(onF<=0.||rioA>.5)){vec3 wv=Pw*.025+uT*.0003;Nm=normalize(N+.07*(vec3(vn(wv),vn(wv+9.),vn(wv+19.))-.5)*(1.-smoothstep(300.,3000.,dist)));}
   if(ULT==1){float pe=1.-smoothstep(200.,1400.,dist),tw=uT*.001;vec3 a1=Pw*.11+vec3(tw*.5,tw*.3,-tw*.4),a2=Pw*.31+vec3(-tw*.7,tw*.6,tw*.5);
    if(pe>0.&&(onF<=0.||rioA>.5)){vec3 rp=(vec3(vn(a1),vn(a1+17.),vn(a1+31.))-.5)*.16+(vec3(vn(a2),vn(a2+13.),vn(a2+29.))-.5)*.1;Nm=normalize(Nm+rp*pe);}
    if(raso>.01&&h<0.&&dist<420.){vec3 cq=Pw*.8+(vn(Pw*.3+tw*.2)-.5)*1.6;float cw=pow(1.-abs(vn(cq+vec3(tw*.5,-tw*.3,tw*.4))-vn(cq+19.-vec3(tw*.4,tw*.35,-tw*.5))),11.);col+=vec3(.55,.75,.62)*cw*raso*(1.-raso*.35)*(1.-smoothstep(90.,300.,dist))*.26;} // cáusticas: a luz desenhada no fundo da água rasa
#ifdef OND
    if(onF>0.&&rioA<.5&&dist<30000.){ // MAR POR ESPECTRO (ondas.js): calmo na beira e no lago, cheio no mar aberto
     float ma=onF*(h<=0.?mix(.3,1.,smoothstep(.004,.09,-h)):.32),lo=1.-smoothstep(12000.,30000.,dist),ef;vec3 k=vec3(.12*ma*ma,.17*ma,.13)*lo;vec4 o=ondas(Pw,N,oX,oY,k,ef);
     Nm=normalize(N-o.xyz);float al=clamp(o.w*2.6,-.6,1.);col*=1.+al*.6;col+=wR*max(al,0.)*.16*(.4+.6*pow(max(dot(-V,L),0.),3.)); // vale escuro, crista fina que deixa passar a luz
     float q=clamp(ef*4.5*smoothstep(.5,1.15,ma),0.,1.),qb=mix(.62,smoothstep(.25,.75,vn(Pw*.45+vec3(tw*.3))*.5+vn(Pw*1.6-vec3(tw*.4))*.3+vn(Pw*4.7+vec3(tw*.6))*.2)*1.15,1.-smoothstep(150.,900.,dist));q=smoothstep(.2,.6,q*qb*1.4);col=mix(col,vec3(.8,.86,.88),q*.85);spec*=1.-.7*q;} // crista que quebrou
#endif
    float esp=(1.-smoothstep(5.,34.,sd))*(1.-rioA)*pe*wP*(h<=0.?1.-doce*.92:.08);if(esp>0.)col=mix(col,vec3(.93,.97,1.),esp*smoothstep(.42,.68,vn(Pw*.16+vec3(0.,tw*.25,0.))*.6+vn(Pw*.5-tw*.3)*.4));}}}
  else{
   float dv=CRU==1?vf(Pw*.011,.011)*.85+.075:vf(Pw*.011,.011)*.55+vf(Pw*.043,.043)*.3+(perto>0.?vf(Pw*.17,.17)*.15*perto:0.);
   float seco=smoothstep(.45,.72,vQ.x),slope=1.-dot(Nm,N);
   ${MP}vec3 trop=TROP,temp=TEMP,tai=TAI,tun=TUN,sav=SAV,des=DES;
   ${MP}vec3 verde=mix(trop,temp,smoothstep(.12,.42,lat));verde=mix(verde,tai,smoothstep(.5,.64,lat));verde=mix(verde,tun,smoothstep(.66,.78,lat));if(ULT==1&&ALI==0)verde=mix(verde,dot(verde,vec3(.4))*vec3(1.15,1.12,.62),.3);
   ${MP}vec3 arido=mix(des,sav,smoothstep(.32,.52,lat));arido=mix(arido,tun,smoothstep(.6,.74,lat));
   // DETALHE DE PERTO (textura procedural em 3D sobre a posição REAL do relevo, sem esticar nas encostas):
   // grama com manchas e grão, rocha com estratos, fendas, tons ocre e líquen; o relevo fino entra na luz.
   float ivK=0.;vec3 Pr=vD;float hr=vA,nearF=CRU==1?0.:1.-smoothstep(120.,1500.,dist); // desempenho: sem o detalhe fino de perto
   float g1=vf(Pr*.045+3.,.045),g2=0.,g3=0.,crW=0.;vec3 cra=vec3(0.);
#if ALI==1
   {float am=vf(Pw*.0031+8.,.0031);g1=mix(g1,am,.42);} // manchas em regiões, e não uma camuflagem igual em todo lugar
#endif
   
#ifdef PBR
   vec3 W=pw(normalize(vNm));float re=1.,fot=uPbr*(1.-smoothstep(900.,1800.,dist)),liso=1.-uPbr*.85;pz();
#else
   float liso=1.;
#endif
   if(nearF>0.){g2=vf(Pr*.21+7.,.21);g3=DETF;}
   float fine=mix(.5,g2*.6+g3*.4,nearF);
   col=mix(verde,arido,seco)*(.84+.32*dv);
   col*=mix(1.,.8+.4*g1,.6+.4*nearF); // manchas de pasto claro/escuro
   if(CRU==0&&ALI==0)col=mix(col,col*vec3(1.12,1.04,.7),smoothstep(.62,.8,vf(Pr*.012+9.,.012))*.55); // capim seco amarelado
   if(CRU==1){float m1=smoothstep(.5,.54,g1*.62+dv*.38),m2=smoothstep(.6,.63,g1);
#if ALI==1
    if(uSec>.5){m1=smoothstep(.36,.66,g1*.62+dv*.38);m2*=.4;} // rocha seca: passagem macia entre os tons
    float am=smoothstep(.8,5.,px)*min(uCra*1.4,.85);if(am>0.){m1=mix(m1,mix(smoothstep(.4,.62,vf(Pw*.0012+3.,.0012)),.5,smoothstep(7.,24.,px)),am);m2*=1.-am;} // de longe, poucas manchas largas: a miúda virava camuflagem
#else
    {float am=.75*smoothstep(1.5,7.,px);m1=mix(m1,.5,am);m2*=1.-am;}
#endif
    col=mix(verde*VCAR,arido*ACAR,seco); // cartoon: três tons chapados com borda nítida
    col*=mix(.84,1.1,m1);col=mix(col,col*MCAR,m2);
    float tf=1.-smoothstep(60.,420.,dist);if(tf>0.){float t=vn(Pr*vec3(.9,.9,.9));col*=1.-.2*tf*smoothstep(.68,.72,t);col*=1.+.16*tf*(1.-smoothstep(.25,.29,t));}} // tufos só de perto
   // paisagem viva: bosques de outono, campos floridos e terra em faixas de minério
   ${ALI ? '' : Campos.CONTA}
   float jv=${ALI ? '' : '(1.-cmpK)*'}(1.-seco)*(1.-smoothstep(.04,.14,slope))*(1.-smoothstep(.3,.42,h))*(1.-.86*smoothstep(1.2,7.,px)); // de longe as flores e o outono se misturam ao verde
#if ALI==0
   if(jv>.01&&lat>.34&&lat<.66)col=mix(col,mix(vec3(.66,.3,.09),vec3(.74,.55,.13),vf(Pr*.034+2.,.034))*(.8+.35*dv),jv*smoothstep(.34,.42,lat)*(1.-smoothstep(.58,.66,lat))*(CRU==1?smoothstep(.52,.55,vf(Pw*.003+17.,.003)):smoothstep(.46,.66,vf(Pw*.003+17.,.003)))*(CRU==1?.5:.7));
#endif
   if(jv>.01&&FLO>0.&&lat<.68){float fa=vf(Pr*.006+31.,.006),fp=CRU==1?smoothstep(.64,.66,fa):smoothstep(.6,.72,fa);if(fp>0.){float fb=vf(Pr*.003+8.,.003),pt1=CRU==1?0.:clamp(2.6/px*.25-.5,0.,1.),gr=mix(CRU==1?.62+.4*step(.45,g1):.66,.42+.58*smoothstep(.35,.7,vn(Pr*1.5+3.)*.6+vf(Pr*.3,.3)*.4),pt1);col=mix(col,mix(FL1,FL2,CRU==1?step(.5,fb):smoothstep(.44,.56,fb))*(.82+.36*dv),fp*jv*gr*FLO*(CRU==1&&ALI==0?.6:1.));}}
   {float mk=(1.-max(vBio.y,vBio.z))*seco*smoothstep(.015,.08,slope)*(1.-smoothstep(2.5,9.,px))*(1.-uDes);if(mk>.01){float bb=hr*.12+vf(Pr*.006+4.,.006)*7.,s1=sin(bb),s2=sin(bb*1.73+1.);if(CRU==1){s1=s1>0.?1.:-1.;s2=s2>.55?1.:0.;}${MP}vec3 mi=mix(mix(MIA,MIB,s1*.5+.5),MIC,smoothstep(.45,.9,s2)*.7);col=mix(col,mi*(.85+.3*dv),mk*.62*MIK);}}
   col*=1.+(fine-.5)*.35*nearF*liso; // grão
#if ALI==0
   if(vBio.x+vBio.y+vBio.z+vBio.w>.01){ // biomas (mundos.js): mata fechada, campo alagado, areia dourada das dunas e areia branca dos lençóis
    col=mix(col,mix(vec3(.05,.21,.08),vec3(.14,.36,.11),dv)*(.8+.4*g1),vBio.w*.82*(1.-seco));col=mix(col,mix(vec3(.3,.47,.17),vec3(.56,.6,.28),dv*.6+g1*.4),vBio.x*.75);
    float du=max(vBio.y,vBio.z);if(du>.01){float on=vf(vec3(dot(Pr,vec3(.78,.35,.52))*.62+vf(Pr*.02,.02)*7.,dot(Pr,vec3(-.52,.1,.78))*.05,1.),.62);${MP}vec3 sa=mix(mix(vec3(.9,.6,.32),vec3(.98,.76,.46),g1*.6+dv*.4),vec3(.96,.94,.88),vBio.z/du);col=mix(col,sa*(.9+.2*on),smoothstep(.25,.7,du+(dv-.5)*.3));}}
#endif
#if ALI==0
   if(CRU==0){float cv=(1.-cmpK)*(1.-seco)*(1.-smoothstep(.05,.15,slope))*(1.-smoothstep(.3,.42,h))*(1.-smoothstep(.6,.68,lat));if(cv>.01){ // CAMPINAS: manchas de capim dourado, viçoso e avermelhado, até o horizonte. Frequências em milésimos (o ruído se repete em PER); a mesma conta em campina(), que veste a grama e as touceiras
    float c3=vf(Pr*.027+71.,.027),qC=vf(Pr*.008+51.,.008)*.55+vf(Pr*.002+63.,.002)*.3+c3*.15,go=smoothstep(.58,.68,vf(Pr*.005+83.,.005)*.75+c3*.25);
    col=mix(col,col*vec3(.5,.78,.5),smoothstep(.46,.36,qC)*cv);col=mix(col,vec3(.64,.55,.25)*(.72+.45*dv),smoothstep(.53,.63,qC)*cv*.78);col=mix(col,vec3(.5,.34,.25)*(.72+.45*dv),go*cv*.62);
#ifndef PBR
    // SEM AS FOTOS DO CHÃO (Médio): o capim é feito aqui. Tufos em quatro tamanhos, falhas de terra e pé escuro; cada tamanho some quando fica menor que um ponto
    {float a1=vf(Pr*1.9+5.,1.9),a2=vf(Pr*.62+15.,.62),a3=vf(Pr*.19+25.,.19),a4=vf(Pr*.061+35.,.061),tu=(a1-.5)*.75+(a2-.5)*.85+(a3-.5)*.7+(a4-.5)*.55;col*=(1.+clamp(tu*.8,-.45,.45)*cv)*mix(vec3(1.),vec3(.84,.93,.76),cv);col=mix(col,col*vec3(1.2,1.1,.72),smoothstep(.58,.8,a2*.5+a3*.5)*.4*cv);
     float te=smoothstep(.66,.8,a4*.55+a3*.45);col=mix(col,vec3(.42,.33,.21)*(.75+.5*a2),te*.6*cv);}
#endif
    }}
#endif
#if ALI==1
   if(uCra>.05){vec4 k=vec4(0.);float sE=dot(N,L),tE=max(sE,.02)/sqrt(max(1.-sE*sE,1e-4)),so=1.,S=ULT==1?60.:200.,pl=1.-.7*(uLuaK>0.?smoothstep(.66,.5,luT.b):smoothstep(.62,1.,vQ.x));vec3 Lc=normalize(L-N*sE+1e-5); // pl: as planícies escuras são mais lisas
    for(int i=0;i<17;i++,S*=2.){if(S>uR*.6)break;if(S/px<4.)continue;float lk=1.-uLuaK*smoothstep(5e4,1.5e5,S);if(lk<=0.)break;/* as grandes já estão no mapa */k+=lk*buraco(N,S,float(i)*7.3,Lc,tE,px,so);if(ULT==1){k+=lk*buraco(N,S*1.5,float(i)*11.9+40.,Lc,tE,px,so);k+=lk*buraco(N,S*1.2,float(i)*5.1+90.,Lc,tE,px,so);}} // cada tamanho de cratera aparece quando cabe na tela e NÃO some mais: antes as grandes davam lugar às pequenas na aproximação
    k.xyz*=1.15;
    if(CRU==0){vec3 gr=vec3(0.);float al=0.;S=6.;for(int i=0;i<10;i++,S*=3.1){float e=S/px,z=smoothstep(1.2,3.,e)*(1.-smoothstep(14.,90.,e))*(1.-uLuaK*smoothstep(1e4,5e4,S));if(z<=0.)continue;vec3 y=N*(uR/S)+float(i)*13.7;float v0=vn(y);gr+=(vec3(vn(y+vec3(.3,0,0)),vn(y+vec3(0,.3,0)),vn(y+vec3(0,0,.3)))-v0)*z;al+=(v0-.5)*z;} // chão ondulado e áspero entre as crateras
     gr-=N*dot(gr,N);k.xyz-=gr*.42*pl;k.w+=al*.12;}
    k*=uCra*(1.-uFo.x);sh*=mix(1.,so,min(uCra*1.3,1.)*(1.-uFo.x));cra=k.xyz+luA*mix(.55,1.5,smoothstep(1500.,6000.,px))*uLuaK;crW=k.w;col*=1.+k.w*1.5+(CRU==1?clamp(dot(k.xyz,L),-.5,.5)*.75*smoothstep(-.05,.2,dot(N,L)):0.);}
#endif
   #if ALI==0
   if(uK<.5){float al=smoothstep(2.,12.,px);if(al>0.&&cmpK<.99){float re=vn(N*(uR/9000.))*.45+vn(N*(uR/52000.)+7.)*.55,m=CRU==1?smoothstep(.44,.47,re)*.5+smoothstep(.56,.59,re)*.5:smoothstep(.34,.66,re);col=mix(col,col*mix(vec3(.72,.8,.8),vec3(CRU==1?1.12:1.3,CRU==1?.96:1.1,.78),m),al*.75);}} // do alto: matas escuras e campos claros do tamanho de estados
   ${Campos.PINTA}
   float pa=1.-.72*smoothstep(4.,28.,px)*step(uK,.5); // do alto, a areia é só um fio na costa: senão toda baixada parecia praia
#else
   const float pa=1.;
#endif
   if(h<.1){${MP}vec3 arP=CRU==1?PRC:PRA; // só na praia
#if ALI==0
   {float ta=vn(N*83.+5.);arP=mix(arP,vec3(1.,.95,.84),(1.-smoothstep(.2,.4,lat))*.6);arP=mix(arP,arP*vec3(.93,.74,.62),smoothstep(.6,.72,ta));arP=mix(arP,vec3(.3,.29,.31),smoothstep(.36,.28,ta)*.85);arP=mix(arP,vec3(.36,.36,.37)*(.8+.4*dv),smoothstep(.56,.64,lat));} // areia branca no trópico, dourada, avermelhada ou vulcânica
#endif
   arP*=1.-.3*wP*(1.-smoothstep(3.+3.*sin(uT*.0011+vn(Pw*.035)*5.),13.,sl));
   col=CRU==1?mix(arP,col,smoothstep((.052-.03*uDes)*pa,(.058-.026*uDes)*pa,h+dv*.024*pa)):mix(arP,col,smoothstep((.028-.02*uDes)*pa,(.092-.045*uDes)*pa,h+dv*.024*pa)); // praia
   if(CRU==0){float mo=1.-smoothstep(.004,.018,h+dv*.008);col=mix(col,col*vec3(.66,.62,.56),mo*(1.-smoothstep(.02,.05,h)));} // areia molhada na beira
   }
   float lgR=0.,lgD=0.,lgK=0.;
#if ALI==0
   // MORRO DE LONGE: as fotos acabam a 1800 u e a malha ali é larga; sobrava cor lisa. Sulcos de erosão em tamanhos fixos (590 u a 9 u), esticados ladeira abaixo; cada um entra quando cabe na tela.
   // Duas leituras por tamanho: a altura do sulco (cor) e quanto ela muda na direção do Sol (luz e sombra)
   if(CRU==0){lgK=smoothstep(350.,1500.,dist)*smoothstep(.012,.06,slope)*(1.-max(vBio.y,vBio.z));
    if(lgK>.01){vec3 Pv=Pr-N*(hr*.72);float fr=.0017,am=1.;for(int i=0;i<${Cena.ultra ? 6 : 4};i++){float w=smoothstep(.9,2.6,1./(fr*px));if(w<=0.)break;vec3 y=Pv*fr+float(i)*17.3;float a=1.-abs(2.*vn(y)-1.),b=1.-abs(2.*vn(y+Lt*.2)-1.);lgR+=(a-.66)*am*w;lgD+=(b-a)*am*w;fr*=2.3;am*=.87;}}}
#endif
   float hA=${ALI ? 'h' : 'h*mix(.42,1.,smoothstep(170.,430.,hr))'},mata_=(1.-smoothstep(.32,.5,hA))*(1.-seco);float rocha=max(smoothstep(.07+.07*mata_,.17+.13*mata_,slope+dv*.03+(fine-.5)*.06+(g1-.5)*.04+lgR*.1*lgK),smoothstep(.36${ALI ? '-.1*uDes' : ''},.56${ALI ? '+.14*uDes' : ''},hA+(g1-.5)*.08)*ROA)*(1.-max(vBio.y,vBio.z));
   if(rocha>0.){ // ruído de rocha só onde há rocha
   float est=CRU==1?mix(.5,smoothstep(-.12,.12,sin(hr*.13+g1*4.)+.8*sin(hr*.047+g1*2.+2.)),clamp(10./px-.6,0.,1.)*(1.-uDes)*(.12+.36*smoothstep(.1,.34,slope))):mix(.5,sin(hr*.17+vf(Pr*.02,.02)*8.)*.3+sin(hr*.55+vf(Pr*.02,.02)*5.)*.13+.5,clamp(2.4/px-.6,0.,1.)*(1.-uDes)); // estratos: camadas que seguem a altura REAL (não as arestas da malha)
   float rid=CRU==1?.6:1.-abs(2.*vf(Pr*.09+5.,.09)-1.); // fendas
   ${MP}vec3 rc=mix(RO1,RO2,clamp(est*.45+dv*.3+fine*.22+.015,0.,1.));
   if(CRU==0)rc=mix(rc,RO3,smoothstep(.5,.72,vf(Pr*.03+11.,.03)*.4+vf(Pw*.0043+5.,.0043)*.6)*.5); // veios ocre
   if(CRU==1)rc=mix(RC1,RC2,est); // cartoon: rocha em camadas
   rc*=.86+.2*rid; // blocos de rocha (claro nas cristas, escuro nos sulcos), sem linhas desenhadas
   rc=mix(rc,LIQ,smoothstep(.6,.85,g2)*.2*nearF*(1.-smoothstep(.3,.6,h))); // líquen
   col=mix(col,mix(col*.75+TER,rc,CRU==1?smoothstep(.4,.46,rocha):smoothstep(.35,.7,rocha)),CRU==1?smoothstep(.25,.3,rocha):smoothstep(0.,.35,rocha));} // borda: cascalho/terra
   if(lgK>.01){float sb=sin(hr*.043+vn(Pw*.0011)*9.)*.6+sin(hr*.117+vn(Pw*.0031+4.)*7.)*.4*clamp(16./px-.4,0.,1.),oc=smoothstep(.42,.7,vn(Pw*.0016+21.)*.7+vn(Pw*.006)*.3);
    col=mix(col,col*mix(vec3(.86,.92,1.02),vec3(1.2,1.02,.78),oc),lgK*rocha*.7);col*=1.+lgK*(clamp(lgR*.6,-.42,.36)*(.45+.55*rocha)+sb*.13*rocha);Nm=normalize(Nm-Lt*lgD*lgK*(.6+1.*rocha));} // ocre e cinza em regiões, camadas de rocha, fundo do sulco escuro
   float neve=smoothstep(.6,.72,hA+max(0.,hA-.72)*1.6+NVD+dv*.1-slope*.9+(g1-.5)*.06);if(CRU==1)neve=smoothstep(.45,.52,neve);
#if ALI==0
   if(hA>.5){ // ALTA MONTANHA: a neve não segura na parede; sobra rocha escura em faixas, e o relevo miúdo dá luz e sombra
    float ka=smoothstep(.5,.7,hA),kd=clamp(14./px-.4,0.,1.),q1=vf(Pr*.016+3.,.016),q2=vf(Pr*.052+8.,.052),pe=smoothstep(.2,.36,slope+(q1-.5)*.42+(q2-.5)*.26+(dv-.5)*.1);if(CRU==1)pe=smoothstep(.4,.55,pe);
    neve*=1.-.94*pe*ka;alp=ka;col=mix(col,col*vec3(.5,.52,.57)*(.75+.5*q2),pe*ka);
    if(kd>0.){vec3 dm=Pr*.021;float m0=vn(dm);vec3 gm=vec3(vn(dm+vec3(.35,0,0)),vn(dm+vec3(0,.35,0)),vn(dm+vec3(0,0,.35)))-m0;gm-=N*dot(gm,N);Nm=normalize(Nm-gm*(.7+.9*pe)*ka*kd);}
   }
#endif
#if ALI==0
   {float iv=ivK=smoothstep(.66,.72,lat+.02*sin(N.x*23.)+.02*sin(N.z*31.+N.y*17.));if(iv>0.)neve=max(neve,iv*(CRU==1?smoothstep(.42,.5,iv*.62+g1*.3-slope*1.5):smoothstep(.3,.62,iv*.62+g1*.22+dv*.16-slope*1.5))*smoothstep(.02,.05,h));} // chão branco do inverno (Mundos.inverno); rua e cidade são pintadas por cima
#endif
   col=mix(col,NEV*(.92+.08*fine)*(1.-.14*alp),neve);roG=rocha*(1.-neve);Nm=normalize(Nm+cra);${ALI ? 'if(uLuaK>0.){float la=luT.b;la=la*la*mix(.72,.95,smoothstep(1500.,6000.,px));col=mix(col,vec3(1.02,1.,.965)*la*(1.+crW*1.2)*(.93+.14*mix(.5,g1,nearF)),uLuaK*(1.-.35*nearF));}' : ''}
   ${ALI ? '' : Campos.ASFALTO}
   if(perto>0.${ALI ? '' : '&&cmpK<.97'}){vec3 dp=Pr*.05;float d0=vn(dp);vec3 g=vec3(vn(dp+vec3(.3,0,0)),vn(dp+vec3(0,.3,0)),vn(dp+vec3(0,0,.3)))-d0;g-=N*dot(g,N);
    float kb=${ALI ? '' : '(1.-cmpK)*'}(.4+.35*rocha)*(1.-smoothstep(250.,1800.,dist));
    if(nearF>0.){vec3 dq=Pr*.23;float e0=vn(dq);vec3 g2v=vec3(vn(dq+vec3(.25,0,0)),vn(dq+vec3(0,.25,0)),vn(dq+vec3(0,0,.25)))-e0;g2v-=N*dot(g2v,N);g+=g2v*(.25+.55*rocha)*nearF*liso;}
    Nm=normalize(Nm-g*kb);} // relevo fino só bem de perto (de longe parecia papel amassado)
#ifdef PBR

   ${ALI ? '' : 'float cb=0.;' + Cidades.CHAO + 'if(ivK>0.)col=mix(col,NEV*(.86+.1*dv),ivK*smoothstep(.15,.25,abs(vCid))*(1.-agua)*mix(.78,.22,cAs));'}
   // FOTOS (pbr.js): cada material entra com seu peso; as falhas da rocha e da terra saem da altura da própria foto
   vec3 cap=col; // a cor do lugar, a mesma que a grama usa
   if(fot>0.){vec3 q1=Pr/8.,a1=dX/8.,b1=dY/8.;float am=vf(Pr*.031+21.,.031),av=vf(Pr*.09+5.,.09),k;
    float kn=neve,kr=smoothstep(.4,.75,rocha),kc=smoothstep(.12,.4,rocha)*.9+smoothstep(.66,.8,am)*smoothstep(.35,.6,av)*.8${ALI ? '' : '*(1.-cmpK)'},kp=1.-smoothstep(.02,.07,h+dv*.02),ks=seco,kb=smoothstep(.56,.72,av*.6+am*.4)*.85${ALI ? '' : '*(1.-cmpK)'};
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
    float cbM=${ALI ? 'smoothstep(.2,.27,vCid)' : 'cAs'};
    ${ALI ? '' : 'float ft0=fot;fot*=1.-.8*cmpK;'}col*=mix(vec3(1.),ra,fot*(1.-.15*re))*mix(1.,.55+.9*dot(mc.rgb,vec3(.3333)),fot*.75*(1.-cbM));${ALI ? '' : 'fot=ft0;'} // na lavoura a foto do solo quase some: manchava estufas e plantações
    // NITIDEZ EM QUALQUER DISTÂNCIA: a foto do chão de perto virava média cinza a poucos metros. São quatro tamanhos fixos da mesma foto,
    // girados para não repetir: sempre há grão do tamanho certo. É neutra: não muda a cor do lugar
    {float ld=kn>.5?6.:kr>.5?2.:kp>.5?4.:kc>.5?3.:ks>.5?LSE:LBA;if(ld<0.)ld=3.;float dl=1.,e=1./22.8;vec3 aw=abs(W);bool ty=aw.y>aw.x&&aw.y>aw.z,tx=aw.x>aw.z;vec2 p2=ty?Pr.xz:tx?Pr.zy:Pr.xy,x2=ty?dX.xz:tx?dX.zy:dX.xy,y2=ty?dY.xz:tx?dY.zy:dY.xy;
     for(int i=0;i<4;i++){float o=float(i)*2.4+1.,cr=cos(o),sr=sin(o);mat2 R=mat2(cr,sr,-sr,cr)*e;vec4 q=textureGrad(uPa,vec3(R*p2+o*.37,ld),R*x2,R*y2);dl*=mix(1.,dot(q.rgb,vec3(.6667))*(.62+.76*q.a),.62);e*=.25;} // 23, 91, 365 e 1459 u, sempre os quatro: o que é pequeno demais vira média sozinho, e nada troca de lugar ao chegar perto
     col*=mix(1.,clamp(dl,.35,1.75),fot*uNit*(1.-.35*kn)${ALI ? '' : '*(1.-.35*cmpK)*(1.-cbM)'});}
    // onde há capim, o chão entre as folhas é capim também: mesma cor, com a luz e sombra da foto (grama.js usa a mesma conta)
    {float gc=(1.-kn)*(1.-kr)*(1.-ks)*(1.-kp)*(1.-cbM)*(1.-smoothstep(90.,420.,dist))${ALI ? '' : '*(1.-.15*cmpK)'};if(gc>.01){float l0=dot(col,vec3(.3333))/max(dot(cap,vec3(.3333)),.03);col=mix(col,cap*vec3(.82,.92,.72)*clamp(l0,.45,1.1)*mix(.92,.7,smoothstep(130.,40.,dist)),gc*.92*fot*uNit);}}
    gn-=N*dot(gn,N);Nm=normalize(Nm+gn*(.8-.25*re)*fot);{vec2 ao=rao();col*=mix(1.,clamp(ao.y,.5,1.2),fot*.6);rgP=mix(1.,ao.x,fot)*mix(.8,.6,cbM);}brP=max(brP,max(cbM*.6,.18))*fot;}
   ${ALI ? '' : `if(lgK>.01&&fot<.99&&uPbr>0.){vec3 aw=abs(Nm);bool ty=aw.y>aw.x&&aw.y>aw.z,tx=aw.x>aw.z;vec2 p2=ty?Pr.xz:tx?Pr.zy:Pr.xy,x2=ty?dX.xz:tx?dX.zy:dX.xy,y2=ty?dY.xz:tx?dY.zy:dY.xy;float ld=rocha>.4?2.:3.;mat2 A=mat2(.8,.6,-.6,.8);
    vec4 a=textureGrad(uPa,vec3(p2/75.,ld),x2/75.,y2/75.),b=textureGrad(uPa,vec3(A*p2/310.+.4,ld),A*x2/310.,A*y2/310.);float d=dot(a.rgb,vec3(.6667))*(.55+.9*a.a)*dot(b.rgb,vec3(.6667))*(.55+.9*b.a);col*=mix(1.,clamp(d,.4,1.6),lgK*(1.-fot)*(.32+.4*rocha)*(1.-.6*neve));}`} // a foto da rocha, em tamanho grande, segue até o horizonte
#else
   ${ALI ? '' : 'float cb=0.;' + Cidades.CHAO + 'if(ivK>0.)col=mix(col,NEV*(.86+.1*dv),ivK*smoothstep(.15,.25,abs(vCid))*(1.-agua)*mix(.78,.22,cAs));'}
#endif
#if ALI==0
   if(CRU==0&&wP>0.&&sl<60.&&h>.028){ // MARGEM de rio e lago: barro molhado, seixos em trechos e uma faixa de capim viçoso, de largura irregular
    float rg=(vf(Pr*.11+41.,.11)-.5)*14.+(vf(Pr*.43+11.,.43)-.5)*7.,x=sl+rg,g=vf(Pr*1.3+3.,1.3),k=smoothstep(.028,.042,h)*wP*(1.-cmpK)*(1.-neve)*max(1.-smoothstep(.052,.085,abs(vQ.y)),smoothstep(-.1,-.05,vQ.z))/* só colado na água: junto do aeroporto o campo do rio dá um salto e enganava a distância */;
    col=mix(col,col*vec3(.5,.8,.46),(1.-smoothstep(16.,48.,x))*k*.7);
    col=mix(col,mix(vec3(.36,.31,.22),vec3(.56,.52,.44),smoothstep(.45,.6,g))*(.75+.4*dv),(1.-smoothstep(6.,13.,x))*smoothstep(.42,.6,vf(Pr*.021+9.,.021))*k*.8);
    col=mix(col,vec3(.17,.135,.085)*(.75+.5*g),(1.-smoothstep(1.5,7.,x))*k*.85);}
#endif
   col=mix(col,wI,agua);brP*=1.-agua;if(agua>.5){spec=agua;fres=pow(1.-max(dot(N,V),0.),5.)*agua;}
#if ALI==1
   if(uMarT>.5){spec=0.;fres=0.;col=mix(col,LVC,agua);em=max(agua,(1.-smoothstep(0.,.05,h))*.35*vf(Pr*.03,.03));} // a margem brilha com o calor
   else if(uBio>0.){float vg=(1.-seco)*(1.-rocha)*(1.-neve)*(1.-agua)*smoothstep(.05,.1,h),pf=clamp(16./px*.25-.5,0.,1.),b=vf(Pr*.03+4.,.03);b=b*b*.8+pf*pow(vf(Pr*.14,.14),5.)*5.;bioV=mix(temp,vec3(1.),.12)*b*vg*uBio*1.3;}
#endif
   }
 }
#ifdef PBR
 float lo=smoothstep(60.,1500.,px),ice=smoothstep(uCap-.03,uCap+.03,lat+max(h,0.)*.1+(lo>0.?lo*((vn(N*8.+3.)-.5)*.09+(vn(N*31.)-.5)*.04):0.)); // de longe a borda do gelo é recortada, não um círculo de compasso
 if(ice>.001){vec3 Pw=vD-N*vA,Pr=vD,Nt=normalize(vNm);float rz=1./max(abs(dot(N,V)),.08),pf=1.-smoothstep(500.,2600.,dist);
  // neve soprada pelo vento: dunas baixas (sastrugi) alongadas numa direção, com sombra azulada nos vales
  vec3 du=vec3(Pr.x*.03+Pr.z*.01,Pr.y*.05,Pr.z*.14-Pr.x*.04);float s0=mix(.5,vn(du),clamp(1.8/px-.5,0.,1.)),s1=mix(.5,vn(du*3.1+5.),clamp(.58/px-.5,0.,1.)),man=vf(Pw*.012+3.,.012)*.6+vf(Pw*.047,.047)*.4;
  vec3 gs=(vec3(vn(du+vec3(.25,0.,0.)),0.,vn(du+vec3(0.,0.,.25)))-s0)*vec3(1.,0.,1.8)+(vec3(vn(du*3.1+vec3(5.3,5.,5.)),0.,vn(du*3.1+vec3(5.,5.,5.3)))-s1)*vec3(.35,0.,.6);gs.y=0.;gs-=N*dot(gs,N);
  ${MP}vec3 neveC=mix(vec3(.74,.83,.93),vec3(.96,.98,1.),smoothstep(.25,.7,s0*.65+s1*.35))*NVT*(.93+.1*man),Ns=normalize(Nt-gs*.42*pf);
  if(uPbr>0.&&pf>0.){pz();vec3 W=pw(Nt),q1=Pr/13.,q2=vec3(Pr.x*.8-Pr.z*.6,Pr.y,Pr.x*.6+Pr.z*.8)/41.,d2x=vec3(dX.x*.8-dX.z*.6,dX.y,dX.x*.6+dX.z*.8)/41.,d2y=vec3(dY.x*.8-dY.z*.6,dY.y,dY.x*.6+dY.z*.8)/41.;pt(6.,q1,W,dX/13.,dY/13.,.55);pt(6.,q2,W,d2x,d2y,.45);
   vec3 gn=gN/gW;gn-=N*dot(gn,N);Ns=normalize(Ns+gn*.3*uPbr*pf);neveC*=mix(1.,.8+.2*dot(gA/gW,vec3(.3333)),uPbr*pf);}
  if(mar<.5){float pedra=smoothstep(.06,.13,1.-dot(Nt,N)+(s1-.5)*.05)*.85;float a=ice*(1.-pedra);col=mix(col,neveC,a);Nm=normalize(mix(Nm,Ns,a));brP=mix(brP,.3,a);rgP=mix(rgP,.45,a);lights*=1.-ice;bioV*=1.-ice;gel=a;}
  else{ // mar congelado: placas grandes separadas por canais de água, trincas finas, cristas de pressão e neve acumulada
   vec2 g=PLG*.016+(vec2(vf(Pw*.03,.03),vf(Pw*.03+9.,.03))-.5)*.7;vec2 v1=placas(g);float a1=px*rz/64.;v1=mix(v1,vec2(.3,.5),smoothstep(.2,.8,a1));/* placa menor que o pixel vira a média: de longe o gelo chuviscava */float larg=.012+.05*smoothstep(.55,.85,vf(Pw*.008+2.,.008));
   float placa=smoothstep(-.04-.4*lo,.04+.3*lo,ice-.12-v1.y*.8),canal=(1.-smoothstep(larg,larg+.012+a1,v1.x))*(1.-smoothstep(.15,.6,a1)*.85),cris=smoothstep(.13,.03,v1.x)*(1.-canal)*vf(Pw*.13+4.,.13);
   float fino=0.;if(dist<1200.){vec2 v2=placas(g*4.3+3.);float a2=px*rz/15.;fino=(1.-smoothstep(.012,.03+a2,v2.x))*step(.35,v2.y)*(1.-smoothstep(600.,1200.,dist))*(1.-smoothstep(.1,.5,a2));}
   float nv=smoothstep(.4,.62,man*.55+s0*.3+s1*.15+cris*.3);
   vec3 gelo=mix(GEA,GEB,smoothstep(.2,.8,vf(Pw*.06+7.,.06)*.6+vf(Pw*.21,.21)*.4)+(v1.y-.5)*.3); // gelo azul, liso
   gelo+=.1*smoothstep(.55,.8,vf(Pw*.5,.5)); // bolhas de ar presas
   vec3 c2=mix(gelo,neveC,nv);c2=mix(c2,vec3(.97,.99,1.),cris*.55);c2=mix(c2,vec3(.2,.45,.6),fino*(.7-.35*nv));
   float so=placa*(1.-canal);vec3 agF=vec3(.03,.13,.21);col=mix(mix(col,agF,smoothstep(.0,.25,ice)*(1.-lo)),c2,so);
   vec3 Ng=normalize(mix(N,Ns,.25+.75*nv)+(vec3(vf(Pw*.3,.3),vf(Pw*.3+5.,.3),vf(Pw*.3+11.,.3))-.5)*cris*.5*pf);Nm=normalize(mix(Nm,Ng,so));
   spec*=1.-so;fres=mix(fres,fres*.45*(1.-nv),so);brP=mix(brP,.9-.6*nv,so);rgP=mix(rgP,.22+.25*nv,so);lights=0.;gel=so;}}
#else
 float ice=smoothstep(uCap-.03,uCap+.03,lat+h*.1);
#if ALI==1
 if(ice>0.){vec3 Pw=vD-N*vA;float a=vf(Pw*.02+3.,.02),b=vf(Pw*.075,.075);
  if(mar<.5){vec3 nv=NEV*(.9+.12*(CRU==1?step(.5,a*.6+b*.4):a*.6+b*.4));col=mix(col,nv,ice*(1.-roG*.9));}
  else{float k1=clamp(13./px*.25-.5,0.,1.),k2=clamp(50./px*.25-.5,0.,1.),g=vf(Pw*.004+2.,.004),q=g*.45+mix(.5,a,k2)*.35+mix(.5,b,k1)*.2,nv=CRU==1?smoothstep(.47,.5,q):smoothstep(.36,.6,q); // neve soprada em cima do gelo liso
   vec3 c2=mix(mix(GEA,GEB,.45+.4*b),NEV*(.92+.08*a),.2+.75*nv);
   vec2 rp=PLG*.011+vec2(vf(Pw*.02,.02),vf(Pw*.02+7.,.02))*.35,r0=floor(rp),r1=fract(rp);float d1=9.,d2=9.;for(int j=-1;j<=1;j++)for(int i=-1;i<=1;i++){vec2 k=vec2(i,j),o=k+vec2(hs(vec3(r0+k,1.)),hs(vec3(r0+k,5.)))-r1;float d=dot(o,o);if(d<d1){d2=d1;d1=d;}else if(d<d2)d2=d;} // trincas: borda das placas
   float tr=sqrt(d2)-sqrt(d1),lg=.018+px*.012;c2=mix(mix(GEA*.6,c2,.25),c2,mix(1.,smoothstep(lg*.4,lg,tr),k2*(1.-.5*nv)));col=mix(col,c2,ice);spec*=1.-ice;fres*=1.-ice*.7;}
  em*=1.-ice;bioV*=1.-ice;lights=0.;}
#else
 col=mix(col,vec3(.93,.96,1.),ice);if(ice>.5){spec=0.;lights=0.;}
#endif
#endif
#if ALI==1
 float alt2=mix(.55,1.,smoothstep(.2,8.,px))*(1.-smoothstep(.004*uR,.02*uR,px));if(alt2>0.&&(mar<.5||ice>.5)){ // do alto, manchas de solo em regiões: sem elas o mundo ficava de uma cor só
  // tamanhos FIXOS, do maior para o menor: chegar perto só acrescenta mancha menor dentro da grande (antes o desenho trocava de tamanho e a forma mudava)
  float b=.5,am=.9,S=6000.*1024.,ra=0.;for(int i=0;i<7;i++,S*=.25){if(S>uR*.9)continue;float w=smoothstep(6.,24.,S/px);if(w<.01||am<${Cena.lite ? '.5' : '.2'})break;vec3 q=N.yzx*(uR/S)+float(i)*7.3+(b-.5)*1.6;b+=(vn(q)-.5)*am*w;if(uCap<0.)ra=max(ra,racha(N*(uR/S))*w*am);am*=.88;}
  if(CRU==1)b=.32+.18*smoothstep(.42,.45,b)+.18*smoothstep(.55,.58,b);
  col=mix(col,mix(uPal[7],uPal[8],smoothstep(.35,.65,b))*mix(1.,dot(col,vec3(.333))/max(dot(mix(uPal[7],uPal[8],.5),vec3(.333)),.05),.6),alt2*.38*(1.-.5*ice));col*=mix(1.,.8+.4*b,alt2);
  if(uCap<0.)col=mix(col,uPal[4]*.8,alt2*.75*min(1.,ra*1.1)); // lua de gelo: rachaduras escuras cruzando tudo
 }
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
 {float kb=0.; // bancos de nuvem em tamanhos fixos, do maior para o menor: de longe se veem os grandes, e de perto os pequenos nascem dentro deles, sem o desenho mudar
  vec3 Lt=(L-N*dot(L,N))*.34;vec2 b=vec2(.5,0.);float am=.62,S=2400.*1024.;for(int i=0;i<6;i++,S*=.25){if(S>uR*.12)continue;float w=smoothstep(14.,60.,S/px);if(w<.01||am<${Cena.lite ? '.3' : '.09'})break;vec3 q=N*vec3(1.,2.2,1.)*(uR/S)+float(i)*5.1;q+=(vn(q*.31+4.)-.5)*1.6+(b.x-.5);
   float v=vn(q)*.6+vn(q*2.6+5.)*.4,v2=vn(q+Lt)*.6+vn((q+Lt)*2.6+5.)*.4;b+=vec2(v-.5,v-v2)*am*w;kb=max(kb,w);am*=.7;}
  if(kb>0.){
  if(CRU==1)b.x=.3+.2*smoothstep(.4,.44,b.x)+.2*smoothstep(.55,.59,b.x);col*=mix(1.,(.62+.62*b.x)*(1.+clamp(b.y,-.16,.16)*1.7),kb);}}
 if(uMg>0.){float pe=1.-smoothstep(1200.,5000.,dist);if(pe>0.){ // gigantes de gelo: de perto é um mar com ondas
  vec3 Pw=vD-N*vA;float tw=uT*.001,s0=vn(Pw*.012+vec3(tw*.12,0.,-tw*.09)),o=vn(Pw*.09+vec3(tw*.6,tw*.35,-tw*.4))*.68+vn(Pw*.15-vec3(tw*.7,tw*.4,-tw*.5))*.32;vec3 ag=mix(uA*vec3(.3,.62,.78),uA*vec3(.62,.95,1.),s0);
  if(CRU==1){float p2=1.-smoothstep(500.,1600.,dist);ag=mix(uA*vec3(.42,.74,.84),uA*vec3(.6,.92,1.),smoothstep(.47,.5,s0*.7+o*.3));ag=mix(ag,vec3(.85,1.,1.),smoothstep(.665,.69,o)*p2);spec=.5*pe;}
  else{float p2=1.-smoothstep(300.,1800.,dist),b=vn(Pw*.31-vec3(tw*.7,0.,tw*.5));vec3 a1=Pw*.11+vec3(tw*.5,tw*.3,-tw*.4),a2=Pw*.03+vec3(-tw*.2,tw*.15,tw*.2);
   vec3 rp=(vec3(vn(a1),vn(a1+17.),vn(a1+31.))-.5)*.2+(vec3(vn(a2),vn(a2+13.),vn(a2+29.))-.5)*.22;Nm=normalize(Nm+rp*p2);ag+=vec3(.55,.65,.65)*smoothstep(.66,.84,o*.75+b*.25)*p2;spec=pe;fres=pow(1.-max(dot(N,V),0.),5.)*pe;}
  col=mix(col,ag,pe);}}
}
#if ULT==1
if(uMol>.01&&uK<.5&&dist<2600.){ // chuva: a terra escurece, brilha, e a água junta nas partes planas
 float ml=uMol*(1.-mar)*(1.-gel)*(1.-smoothstep(1100.,2600.,dist)),pl=smoothstep(.03,.006,1.-dot(normalize(vNm),N))*(1.-smoothstep(260.,900.,dist)),pc=smoothstep(.62,.7,vn(vD*.085)*.6+vn(vD*.33+3.)*.4+.09*uMol)*pl*ml${ALI ? '' : '*(1.-.9*cmpK)'}; // poça não se forma sobre lavoura, estufa e estrada

 col*=1.-ml*.34;rgP=mix(rgP,.34,ml*.8);brP=max(brP,ml*.55);col*=1.-.45*pc;Nm=normalize(mix(Nm,N,pc));if(uPi.x>.05&&dist<90.){vec3 gq=vD*.9,gi=floor(gq);float h0=hs(gi),gp=fract(uPi.y*1.3+h0);vec3 ge=fract(gq)-.5;float gd=length(ge),gr=gd-gp*.45;Nm=normalize(Nm+ge/max(gd,.05)*sin(gr*42.)*exp(-abs(gr)*16.)*(1.-gp)*step(1.-uPi.x,hs(gi+floor(uPi.y*1.3+h0)*3.1))*.9*pc*(1.-dist/90.));} // anéis das gotas nas poças
 spec=max(spec,pc*.85);fres=max(fres,pc*.8*pow(1.-max(dot(N,V),0.),5.));}
#endif
float nl=dot(Nm,L),dif=clamp((nl+.08)/1.08,0.,1.);dif=mix(dif,smoothstep(0.,1.,dif),.35)*sh; // luz suave (sem faixas)
if(CRU==1){float g=dif;dif=.14+.36*smoothstep(.16,.2,g)+.32*smoothstep(.42,.46,g)+.18*smoothstep(.7,.74,g);dif*=smoothstep(.0,.16,g);col=mix(vec3(dot(col,vec3(.3,.59,.11))),col,1.22);} // cartoon: luz em degraus e cor mais viva
if(uAnR.z>0.){float ln=dot(L,uAnN),t=-dot(vP,uAnN)/(abs(ln)<1e-3?1e-3:ln);if(t>0.){float x=(length(vP+L*t)-uAnR.x)/(uAnR.y-uAnR.x);dif*=1.-uAnR.z*(1.-min(uFo.x+uFo.y,1.))*smoothstep(0.,.05,x)*(1.-smoothstep(.95,1.,x))*(1.-.9*smoothstep(.63,.65,x)*(1.-smoothstep(.71,.73,x)))*(.65+.35*sin(x*38.)*sin(x*17.));}} // sombra do anel (discos.js)
#if ALI==0
if(uSbK>.01&&uK<.5){vec2 sb=vec2(dot(vW,uSbE.xyz)+uSbE.w,dot(vW,uSbF.xyz)+uSbF.w),bd=smoothstep(.5,.4,abs(sb-.5));if(bd.x*bd.y>0.)dif*=1.-.62*texture2D(uSbT,sb).r*bd.x*bd.y*uSbK;} // sombra das nuvens em volta da nave
#endif
vec4 soS=dist<${Cena.ultra ? '700.' : '3200.'}?sombraSol(vW,normalize(vNm)):vec4(0.,0.,0.,1.);vec3 soC=soS.rgb*dif;dif*=mix(.05,1.,soS.a); // árvores, prédios e nave (sombrau.js)
dif*=uLz; // uLz: quanto da luz da estrela ainda chega (0 = estrela destruída, ver armas.js)
float rim=pow(1.-max(dot(N,V),0.),3.)*smoothstep(.04*uR,.4*uR,dist); // brilho da borda: só visto de longe (rente ao chão lavava o terreno de azul)
float night=mix(1.,1.-smoothstep(-.12,.2,dot(N,L)),uLz); // 0 dia .. 1 noite (pela posição no globo: a encosta na sombra não vira "noite azul")
float eS=dot(N,L);${MP}vec3 ouro=mix(vec3(1.),vec3(1.24,.95,.66),min(uAtmI,1.)*(1.-smoothstep(.05,.45,eS))*smoothstep(-.12,.05,eS)); // Sol baixo: luz dourada
${MP}vec3 c=col*(dif*1.12*ouro+.035)+col*(vec3(.045,.055,.09)+uAtm*.2*uAtmI)*night+uAtm*rim*(dif+night*.35)*uAtmI*.7;
c+=col*(vec3(.1,.13,.18)+uHaze*.2)*(1.-night)*min(uAtmI,1.)*clamp(uHazeK*20000.,0.,1.)*(1.-.75*dif)*(.6+.4*max(dot(Nm,N),0.))*(CRU==1?1.3:ULT==1?1.9:1.)*(1.-.5*alp); // a sombra recebe a luz do céu
if(soS.a<1.&&ULT==1)c+=uLz*(mix(col,vec3(dot(col,vec3(.333))),.65)*soC*1.9+col*vec3(.1,.03,.13)*(1.-soS.a)*(1.-smoothstep(.05,.4,eS))*(1.-night)); // Ultra: luz que passou pela folha ou pelo cristal; com Sol baixo a sombra puxa para o violeta
c=mix(c,(uAtm*.55+vec3(.25,.3,.35))*(dif*.9+.05),fres*.55); // reflexo do céu na água
c+=spec*(pow(max(dot(reflect(-L,Nm),V),0.),60.)*.9+pow(max(dot(reflect(-L,Nm),V),0.),8.)*.08)*dif;c+=em*LVC*1.3+bioV*mix(.12,1.,night);
#ifdef PBR
if(brP>.01&&dif>.01)c+=brilhoPbr(Nm,V,L,rgP)*brP*dif;
if(uPbr>0.)c+=col*.05*(1.-night)*uPbr;
if(gel>0.)c+=col*vec3(.3,.37,.46)*gel*(1.-night)*(1.-.45*dif)+col*vec3(.03,.05,.08)*gel*night+uLz*gel*(1.-night)*(vec3(.16,.42,.55)*pow(max(dot(-V,L),0.),3.)*.5+col*vec3(.12,.34,.46)*smoothstep(-.7,.1,nl)*(1.-dif)*.5); // e deixa a luz do Sol atravessar: azul por dentro, contra a luz
// // o gelo espalha a luz do céu: claro mesmo com Sol baixo
#endif

#if ALI==0
// A NOITE VISTA DO ALTO. Perto, avenidas cada vez mais largas dentro das cidades; longe, povoados, metrópoles e estradas: pontos fixos no globo, em
// tamanhos que se revezam conforme o pixel cresce (há sempre o que ver, de 500 u até o espaço). É só luz: não custa nada de dia
vec3 cidL=vec3(0.);if(noiteC>.01&&uK<.5&&mar<.6){
 vec3 an=abs(N);vec3 Pg=vD-uOm+uOc-N*vA;vec2 g=an.x>=an.y&&an.x>=an.z?Pg.yz:(an.y>=an.z?Pg.zx:Pg.xy);float ra=px/max(abs(dot(N,V)),.12),pm=sqrt(px*ra),fa=an.x>=an.y&&an.x>=an.z?1.:an.y>=an.z?2.:3.;
 float cb2=smoothstep(.2,.3,vCid),perto=1.-smoothstep(120.,400.,pm);
 if(cb2*perto>0.){float a1=avn(g,276.,13.,ra)*smoothstep(1.5,5.,ra),a2=avn(g,1656.,26.,ra)*smoothstep(1.5,5.,ra),bai=.35+.65*vn(Pg*.0021+3.);cidL+=cb2*perto*bai*(vec3(1.,.66,.3)*a1*.9+vec3(1.,.84,.6)*a2*1.1+vec3(1.,.6,.27)*.1*smoothstep(4.,20.,ra));}
 float lg=smoothstep(120.,400.,pm);/* pontos sorteados, sem cidade embaixo: só de muito alto. Mais perto, só as cidades de verdade */if(lg>0.){float po=vn(N*9.+4.)*.6+vn(N*37.+6.)*.4;po=smoothstep(.36,.68,po+.1*(1.-smoothstep(.0,.16,h)))*(1.-smoothstep(.6,.76,lat))*(1.-.8*smoothstep(.6,.8,vQ.x))*(1.-smoothstep(.2,.45,h));
  if(po>.01){float n=log2(pm*11.)*.5,n0=floor(n),t=n-n0,S=exp2(n0*2.);cidL+=lg*(povo(g,fa,S,po,pm)*(1.-t)+povo(g,fa,S*4.,po,pm)+povo(g,fa,S*16.,po,pm)*t)*(2.1+.9*smoothstep(2e3,2e4,pm));}}
 lights*=1.-.75*smoothstep(12.,60.,pm);cidL*=(1.-mar)*(1.-smoothstep(uCap-.03,uCap+.03,lat))*smoothstep(.1,.9,noiteC)*uLz;}
#endif
float lim=-.1+acende*.26;
#if ALI==0
c+=cidL;
#endif
c+=lights*(1.-smoothstep(lim-.05,lim+.02,nl-(1.-uLz)*2.))*vec3(1.,.78,.4)*1.5+carro*noiteC;
float ter=exp(-pow((dot(N,L)-.03)/.075,2.))*uAtmI*uLz;c+=vec3(.5,.16,.05)*ter*(.25+.75*min(dot(col,vec3(.4)),1.))*.55; // linha do crepúsculo: faixa avermelhada fina nos mundos com ar
c+=col*uXc*max(dot(Nm,uXd),0.)+uAtm*uXc*rim*.4*uAtmI; // clarão de uma explosão por perto
if(uBr>0.){ // Errante: sem estrela, a vida brilha por conta própria (rios de luz no gelo e povoados)
 vec3 q=N*18.+(vec3(vn(N*31.),vn(N*31.+7.),vn(N*31.+19.))-.5)*1.1;float zo=smoothstep(.36,.62,vn(N*5.+11.)),k1=clamp(1.6-px/70.,0.,1.),k2=clamp(1.6-px/9.,0.,1.),a1=1.-abs(2.*vn(q)-1.),a2=1.-abs(2.*vn(q*4.3+3.)-1.),a3=1.-abs(2.*vn(q*17.)-1.);
 vec3 az=mix(vec3(.05,.75,.8),vec3(.35,.3,1.),vn(N*9.+3.));c+=az*uBr*zo*(pow(a1,16.)*1.3+pow(a2,14.)*.7*k1+pow(a3,12.)*.35*k2+.035)*(.75+.25*sin(uT*.6+vn(N*14.)*20.));
 vec3 ce=(vD-N*vA)/26.,ci=floor(ce),cf=fract(ce)-.5;float po=smoothstep(.66,.8,vn(N*13.+29.))*smoothstep(.2,.5,vn(N*44.)),hc=hs(ci);c+=vec3(1.,.66,.28)*uBr*po*mix(.13,step(.62,hc)*exp(-dot(cf,cf)*30.)*1.6,clamp(1.6-px/7.,0.,1.));}
float wNu=uNuv.w;
#if ALI==0
if(uK<.5)wNu=max(wNu,smoothstep(ULT==1?30000.:7000.,ULT==1?55000.:24000.,dist)*(1.-min(1.,(uFo.x+uFo.y)*4.))); // além das nuvens em volta da nave, a camada segue pintada até o horizonte
#endif
if(wNu>.002){ // visto do alto, as nuvens do mundo inteiro: frentes, espirais e bandos soltos, com a sombra delas no chão
 vec3 n0=N*2.3+uNuv.xyz,w0=vec3(vn(N*3.1+7.),vn(N*3.1+19.),vn(N*3.1+31.))-.5,n1=N+w0*.34;n1.y*=1.5;float s=0.,a=.5,f=5.5;for(int i=0;i<(CRU==1?7:OCT+3);i++){float w=clamp(.42*uR/(f*px)-.6,0.,1.);if(w<=0.){s+=a;break;}s+=a*mix(.5,vn(n1*f+uNuv.xyz*(1.+float(i)*.3)),w);f*=CRU==1?2.7:2.13;a*=.52;}
 float cb=smoothstep(.36,.64,vn(n0)*.75+vn(n0*2.7)*.25)*.17-.085+smoothstep(.29,.19,abs(lat-.55))*.03-smoothstep(.16,.08,abs(lat-.28))*.04/* sem degrau: cortava a nuvem em linha reta */,nu=smoothstep(.52,.68,s*.96+cb);if(CRU==1)nu=smoothstep(.22,.55,nu)*.94;float cl=.82+.3*s,lu0=clamp(dot(N,L)*3.,0.,1.);
#if ALI==0
 // campos de cúmulos em tamanho real (de 1 km para cima), com regiões cheias e vazias; longe, os grupos deles: há sempre nuvem do tamanho certo para o pixel
 float ks=1.-smoothstep(2500.,9000.,px);if(ks>0.&&uK<.5){float n=max(log2(px*30./3000.)*.5,0.),n0=floor(n),t=n-n0,S=3000.*exp2(n0*2.);vec3 Ls=L-N*dot(L,N);vec3 Nc=normalize(N+(V-N*dot(V,N))*(620./uR/max(dot(V,N),.07)));float tm=smoothstep(.38,.62,t);vec4 A=vec4(0.),B=A;if(tm<1.)A=cumul(N,Nc,Ls,S,px);if(tm>0.)B=cumul(N,Nc,Ls,S*4.,px); /* na maior parte da tela só um dos tamanhos é calculado */float cu=mix(A.x,B.x,tm),lz=mix(A.y,B.y,tm);
  c*=1.-.46*mix(A.z,B.z,tm)*ks*wNu*(1.-cu)*lu0;cl=mix(cl,lz,cu*(1.-nu*.6)*ks);nu=max(nu,cu*.96*ks);}
#endif

#if ALI==0
 if(uK<.5)for(int i=0;i<2;i++){vec4 F=i==0?uFu:uFg;if(F.w<=0.||dot(N,F.xyz)<.9)continue;vec3 e1=normalize(cross(abs(F.y)>.999?vec3(1.,0.,0.):vec3(0.,1.,0.),F.xyz)),e2=cross(F.xyz,e1);vec2 q=vec2(dot(N,e1),dot(N,e2))/F.w;float d=length(q);if(d>1.25)continue; // furacão: braços em espiral em volta do olho
  float g=1.9*log(d+.09)+uT*.00002,cs=cos(g),sn=sin(g);vec2 p=mat2(cs,sn,-sn,cs)*q;float pf=px/(uR*F.w),b1=.5+.5*sin(atan(p.y,p.x)*2.+vn(vec3(p*3.,4.))*2.4),tx=vn(vec3(p*vec2(7.),2.))*.6+mix(.5,vn(vec3(p*23.,7.)),clamp(.02/pf-.4,0.,1.))*.4;
  float o=clamp(9000./(uR*F.w),.03,.07),cx=smoothstep(.62,.25,d),f=max(cx,smoothstep(.35,.7,b1*.75+tx*.45)*smoothstep(1.2,.55,d+(tx-.5)*.35))*smoothstep(o*.55,o,d);
  float sm=.8+.34*tx+.14*b1*(1.-cx)-.25*smoothstep(o*2.2,o,d);if(CRU==1)sm=.86+.12*step(.5,tx)+.1*step(.5,b1);nu=mix(nu*smoothstep(.0,1.,max(d,.0)/1.25*step(o,d)),1.,f);cl=mix(cl,sm,f);}
#endif
 float lu=clamp((dot(N,L)+.08)/1.08,0.,1.);${MP}vec3 nc=uNuC*(pow(lu,.6)*1.12*mix(vec3(1.),vec3(1.2,.8,.6),1.-smoothstep(0.,.3,lu))+.02+vec3(.075,.095,.15)*night)*cl; /* de noite, o luar: sem ele as nuvens viravam buracos pretos */cobre=nu*.94*wNu;c=mix(c,nc,cobre);}
float hz=clamp(1.-exp(-dist*uHazeK*(CRU==1?.6:1.)),0.,1.);hz=max(hz,pow(1.-max(dot(N,V),0.),4.)*clamp(uHazeK*16000.,0.,1.)*.85*smoothstep(90.,uBrL,dist)); // névoa do ar; rente ao horizonte o chão se dissolve na bruma
hz*=1.-.58*smoothstep(140.,1000.,vA); // a bruma mora no vale: o pico sai limpo por cima dela, e é isso que mostra o tamanho da serra
hz*=1.-.5*smoothstep(1.3,2.2,length(uRel)/uR); // outro mundo visto no céu: entre os dois só há o ar daqui, não bruma por milhões de u; virava um disco de uma cor só
#if ALI==0
if(uK<.5&&uTem>.01)c=mix(c,(vec3(dot(c,vec3(.3,.55,.15)))*.45+c*.55)*vec3(.6,.63,.66),uTem*.85*(1.-smoothstep(9000.,30000.,dist))); // debaixo de nuvem carregada o mar e o campo perdem a cor de dia de sol
if(uK<.5){float g=1.-exp(-.1/max(dot(N,V),.012)-.6*smoothstep(.1,.0,dot(N,V))),e=smoothstep(-.12,.3,dot(N,L));c=mix(c,mix(vec3(.018,.035,.085),mix(vec3(.62,.42,.34),vec3(.6,.79,.98),smoothstep(0.,.35,e)),e),g*.96*smoothstep(2500.,30000.,dist)*(1.-hz)*uLz);} // o ar entre a câmera e o horizonte: o chão longe se desfaz em azul claro
else{if(ULT==0){float m=max(c.r,max(c.g,c.b));if(m>.7)c*=(.7+.3*(1.-exp((.7-m)/.3)))/m;} // cor clara não estoura em branco
 if(uAtmI>0.){float g=1.-exp(-.05/max(dot(N,V),.012)),e=smoothstep(-.12,.3,dot(N,L));c=mix(c,mix(uAtm,vec3(1.),.25)*.95*e,g*.8*min(uAtmI,1.)*smoothstep(2500.,30000.,dist)*(1.-smoothstep(.5*uR,2.*uR,dist))*(1.-hz)*uLz);}} // nos outros mundos, o ar tem a cor deles
#else
if(ULT==0){float m=max(c.r,max(c.g,c.b));if(m>.7)c*=(.7+.3*(1.-exp((.7-m)/.3)))/m;} // cor clara não estoura em branco
 if(uAtmI>0.){float g=1.-exp(-.05/max(dot(N,V),.012)),e=smoothstep(-.12,.3,dot(N,L));c=mix(c,mix(uAtm,vec3(1.),.25)*.95*e,g*.8*min(uAtmI,1.)*smoothstep(2500.,30000.,dist)*(1.-smoothstep(.5*uR,2.*uR,dist))*(1.-hz)*uLz);}
#endif
${MP}vec3 hzC=uHaze;hzC+=vec3(1.,.7,.38)*pow(max(dot(-V,L),0.),7.)*.32*smoothstep(-.15,.15,dot(N,L)); // a bruma acende na direção do Sol
c=mix(c,hzC,hz);
// DESEMPENHO: o rastro do Sol na água, até o horizonte. Conta a inclinação que a onda precisaria ter para espelhar o Sol em quem olha; os riscos usam o desenho de onda já calculado
if(CRU==1&&mar>.5&&spec>0.){float gz=min(spec*2.,1.)*(1.-gel)*(1.-cobre)*(1.-.45*hz);
#if ALI==0
 if(uK<.5)gz*=1.-.9*uTem;
 float fL=length(uLua);if(uK<.5&&night>.02&&fL>.04){vec3 Lu=uLua/fL;float hm=dot(normalize(Lu+V),N);if(hm>.3){float g=exp(-(1./(hm*hm)-1.)*30.);g*=(.12+.88*mix(smoothstep(.62-.2*g,.66-.2*g,ond),.7,smoothstep(3.,14.,px)))*smoothstep(-.02,.12,dot(N,Lu));c=mix(c,vec3(.72,.82,1.),min(g*gz*night*sqrt(fL),1.)*.7);}} // de noite, o rastro prateado da Lua
#endif
 float hn=dot(normalize(L+V),N);if(hn>.3){float t2=1./(hn*hn)-1.,g=exp(-t2*26.),fi=smoothstep(3.,14.,px),ri=mix(smoothstep(.62-.2*g,.66-.2*g,ond),.7,fi);
 g*=(.16+.84*ri)*gz*smoothstep(-.02,.1,dot(N,L))*uLz;
 c=mix(c,mix(vec3(1.,.72,.4),vec3(1.,.96,.82),smoothstep(.05,.4,dot(N,L))),min(g,1.)*.9);}}
if(uFo.x+uFo.y>.004){vec3 nF2=vNd;if(dot(nF2,nF2)<.2){nF2=cross(dFdx(vDf.xyz),dFdy(vDf.xyz));float ln=length(nF2);nF2=ln>1e-9?nF2/ln:N;if(dot(nF2,V)<0.)nF2=-nF2;}else nF2=normalize(nF2);
 float mF=smoothstep(.12,.8,dist/uR);c*=mix(1.,clamp((.12+max(dot(nF2,L),0.))/(.12+max(dot(N,L),0.)),.12,2.2),mF*min(uFo.x+uFo.y,1.)); // a luz bate na forma nova
 float fd=1.-vDf.w;if(fd>.01){float b=vn(vDf.xyz/uR*9.+uT*.05);c=mix(c,c*.35,smoothstep(0.,.35,fd))+vec3(1.,.34,.07)*smoothstep(.45,1.,fd)*(.5+1.1*b);}} // nas fendas aparece o miolo quente
#if ALI==0
if(uK<.5)c=msCor(c,vW); // a tempestade entre a câmera e este ponto (massa.js)
#endif
gl_FragColor=vec4(ruim(c)?(ULT==1?c:uHaze):max(uMt*c,0.),ULT==1?uVis*(1.-.02*clamp(spec,0.,1.)):uVis);}`; // ultra: o alfa marca a água (2% abaixo de 1) para os reflexos de traco.js
  // Atmosfera: o brilho depende da distância entre o raio visual e o centro do planeta (b): máximo rente ao horizonte do planeta
  // e zero no topo da atmosfera. Assim a borda externa nunca aparece, por menos faces que a casca tenha (sem contorno poligonal).
  // Dentro da atmosfera (olhando para fora) vale o brilho de horizonte de antes.
  const VSA = 'uniform vec3 uRel;varying vec3 vW,vC;void main(){vW=mat3(modelMatrix)*position+uRel;vC=uRel;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);gl_Position.z=gl_Position.w*.9999999;}'; // relativo à câmera (câmera = origem). Desenhada ANTES do chão, no fundo: de longe a profundidade não separa a casca do globo e eles brigavam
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
#define ROA 1.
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
uniform vec3 uPal[18];uniform float uFlo,uMin,uNeve,uMarT,uBio,uAgL,uCra,uSec,uLuaK;uniform sampler2D tLua;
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
#define ROA (uSec>.5?smoothstep(.012,.06,slope):1.) /* mundo seco: planalto não é pico, a rocha nua fica nas encostas */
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
  const FSA = `precision highp float;uniform mat3 uMt;uniform vec4 uFo;uniform vec3 uCor,uSol,uCima;uniform float uInt,uVis,uR,uAlt,uArT,uEspA;uniform vec2 uPx;uniform vec4 uPj;varying vec3 vW,vC;
void main(){vec3 d=uRelB>1e-4?normalize(vW):normalize(vec3((gl_FragCoord.xy/uPx*2.-1.+uPj.zw)/uPj.xy,-1.)*mat3(viewMatrix)); // direção calculada por ponto da tela: interpolada numa casca de 10 milhões de u ela saía em facetas
float mu=dot(d,uCima),r=uR+uAlt,s2=max(0.,1.-mu*mu),desce=step(mu,0.);
// altura em que o raio passa mais perto do mundo, sem subtrair dois números enormes (float32 perderia o ar inteiro)
float hb=mu<0.?uAlt-r*mu*mu/(1.+sqrt(s2)):uAlt;if(mu<0.&&hb>=uEspA)discard;
vec3 N=normalize(mu<0.?uCima-d*mu:uCima);
float k=max(hb,0.)/uEspA,t=clamp(hb/uEspA,0.,1.);
float fF=.4*pow(1.-t,1.6)+.7*exp(-k/.1),fD=pow(1.-sqrt(max(0.,1.-s2/1.3)),2.4);
float tC=clamp(uAlt/uArT,0.,1.),wd=mix(.05,.3,smoothstep(.02,.15,tC));wd*=mix(1.,.12,smoothstep(1.,30.,uAlt/uArT)); // subindo: o brilho de 'céu' some e a transição no horizonte se alarga (sem barra reta)
float f=mix(fD*(1.-smoothstep(.04,.3,tC)),fF*(1.-smoothstep(.8,1.4,k)),smoothstep(-wd,wd,-mu));
float nl=dot(N,normalize(uSol)),l=clamp(nl*1.2+.45,0.,1.),tw=exp(-pow(nl*3.5,2.));
float a=f*uInt*(.3+.7*l+.35*tw)*(1.-min(uFo.x+uFo.y*.8,1.)*smoothstep(.02,.3,uAlt/uR));vec3 c=mix(uCor*(.45+.75*l),vec3(1.,.5,.2),tw*.45);c=mix(c,vec3(1.,.96,.88),exp(-k/.04)*.35*l);
float vi=smoothstep(.0008,.006,uAlt/uR)*(1.-smoothstep(.25,1.2,uAlt/uR));a*=1.+vi*(.5*l+.9*tw);c=mix(c,mix(mix(vec3(1.,.42,.12),vec3(1.,.72,.45),exp(-k/.05)),mix(vec3(.75,.4,.6),uCor*vec3(.5,.7,1.1),smoothstep(.22,.5,k)),smoothstep(.08,.24,k)),vi*tw*.85);
float nt=vi*smoothstep(.05,-.25,nl)*step(mu,0.),al=nt*(.75*exp(-k/.09)+.8*exp(-pow((k-.4)/.045,2.)));c=(c*a+mix(vec3(.2,.42,.9),vec3(.5,.85,.42),smoothstep(.2,.34,k))*al)/max(a+al,1e-4);a+=al; // noite: a linha azul do ar e, acima dela, o fio esverdeado que se vê da estação espacial
// vista de cima: borda mais acesa; no crepúsculo, laranja embaixo, rosa no meio e azul no alto // halo largo + linha luminosa rente ao horizonte, mais branca no lado do sol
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
    const H = Math.max(8, R / Config.escMundo * .036) * (nome === 'Vênus' ? 1.5 : nome === 'Terra' ? 11.6 : 1);
    return { g, GM: g * R * R, H, rho0, soi: R * 7, atmoR: R + (rho0 > 0 ? 4.5 * H : 0) };
  }
  // ---------- CHÃO EM ESCALA REAL ----------
  // O globo tem milhares de km: não cabe numa malha só. Cada face do cubo inflado (Mundos.dirFace) é uma árvore de blocos: o que está perto da
  // câmera é dividido em quatro, e de novo, até o quadrado ter ~37 u; o que está longe fica largo. Os blocos são feitos em Workers (Mundos.bloco).
  // A colisão usa a MESMA grade do nível mais fino, calculada na hora: vale mesmo onde o bloco ainda não chegou.
  const AMP = Mundos.AMP, NB = [24, 32, 48][Cena.op.relevo], FAT = [1.7, 2, 2.2][Cena.op.relevo],
    // os três primeiros níveis (o globo inteiro) se dividem bem antes: quem chega em dobra já encontra a costa no desenho certo. Com poucos quadrados por bloco, os países mudavam de forma na chegada
    CEDO = [[40, 14, 3.2], [30, 9, 2.6], [30, 6, 2.2]][Cena.op.relevo], fat = l => l < 3 ? CEDO[l] : FAT, ESP = 37, PER = 256000, RUA = 253000;
  const campo = Mundos.terra, T_ = campo(0, 1, 0);
  const PISTAS = []; // os aeroportos perto da nave, o mais próximo primeiro (há milhares no globo)
  const uPis = new THREE.Vector3(9, 9, 9); function verPistas(x, y, z) { if ((uPis.x - x) ** 2 + (uPis.y - y) ** 2 + (uPis.z - z) ** 2 < (1500 / Config.terraR) ** 2) return; uPis.set(x, y, z); const l = Mundos.portosPerto(x, y, z, 2); PISTAS.length = 0; PISTAS.push(...l); }
  const portoPerto = (x, y, z) => { for (let n = 1; n < 40; n = n * 2 + 1) { const l = Mundos.portosPerto(x, y, z, n); if (l.length) return l[0]; } return Mundos.portosPerto(0, .3, .95, 60)[0]; };
  // aeroportos bons para começar: onde o Sol está alto sem ofuscar, em terra verde e com o mar por perto (é a vista da decolagem)
  function praias(sol) { return Mundos.semVias(0, () => praias0(sol)); }
  function praias0(sol) {
    const s = new THREE.Vector3().copy(sol).normalize(), a = new THREE.Vector3(.3, .9, -.2).cross(s).normalize(), b = new THREE.Vector3().crossVectors(s, a), d = new THREE.Vector3(), l = [];
    for (let i = 0; i < 90; i++) { const w = i * 2.39996, c = .66 + .12 * (i * .618 % 1), r = Math.sqrt(1 - c * c); d.copy(s).multiplyScalar(c).addScaledVector(a, Math.cos(w) * r).addScaledVector(b, Math.sin(w) * r); if (Math.abs(d.y) > .6) continue; campo(d.x, d.y, d.z); if (T_.v < .01 || T_.u > .5) continue;
      for (const p of Mundos.portosPerto(d.x, d.y, d.z, 2).slice(0, 4)) { campo(...p.d); let mar = 0, n = T_.u > .5 ? -3 : 0; for (let k = 0; k < 16; k++) { const q = k * .785, e = (k < 8 ? 1800 : 3600) / Config.terraR; campo(p.d[0] + (Math.cos(q) * p.h[0] + Math.sin(q) * p.s[0]) * e, p.d[1] + (Math.cos(q) * p.h[1] + Math.sin(q) * p.s[1]) * e, p.d[2] + (Math.cos(q) * p.h[2] + Math.sin(q) * p.s[2]) * e); if (T_.v < 0) mar++; else if (T_.h > 60) n += .3; } l.push([n + 2 - Math.abs(mar - 5) * .3, p]); } }
    if (!l.length) return [portoPerto(d.x, d.y, d.z)]; l.sort((x, y) => y[0] - x[0]); return l.slice(0, 6).map(x => x[1]);
  }
  const pavimento = Mundos.pavimento;
  // água de verdade (mar, lago ou rio) neste ponto; mar congelado conta como chão
  function agua(nx, ny, nz) { campo(nx, ny, nz); return (T_.v < .001 || T_.lago > 0 || T_.rio < .039) && Math.abs(ny) < .83; }
  // até onde sobem as construções daqui (vilarejo só tem casas e a torre da capela)
  const altoPredios = (nx, ny, nz) => { const c = campo(nx, ny, nz); return c.cid <= .1 ? 0 : c.vila ? 19 : c.por < .5 ? 24 : c.por < .8 ? 33 + 40 * c.cid : 54 + 93 * c.cid; };
  const cidade = (nx, ny, nz) => campo(nx, ny, nz).cid, alturaTerra = (nx, ny, nz) => campo(nx, ny, nz).h;
  function fundoMar(nx, ny, nz) { if (Math.abs(ny) > .82) return 0; campo(nx, ny, nz); return T_.v >= .001 && T_.lago > 0 && T_.h < 2 ? Math.min(.7, T_.lago * 5) : -T_.v; } // mar aberto: 0 na praia, até 1 no meio do oceano; negativo em terra. Lago: uma bacia, que começa rasa na margem
  let relT = null; const nivelDe = R => Math.max(0, Math.round(Math.log2(R * Math.PI / 2 / (NB * ESP))));
  // ---- altura do chão DESENHADO (nível mais fino): interpola nos mesmos triângulos da malha
  const FQ = new Float64Array(6), CHA = new Float64Array(16384).fill(-1), VAL = new Float32Array(16384), dF = [0, 0, 0], fF = [0, 0, 0];
  function ponto(rel, f, X, Y, M) { const k = ((rel.id * 6 + f) * 67108864 + Y) * 67108864 + X, i = (Math.imul(X, 73856093) ^ Math.imul(Y, 19349663) ^ Math.imul(rel.id * 6 + f, 83492791)) & 16383; if (CHA[i] === k) return VAL[i]; Mundos.dirFace(f, X / M * 2 - 1, Y / M * 2 - 1, dF); const h = rel.S ? Mundos.campo(rel.S, dF[0], dF[1], dF[2]).h : campo(dF[0], dF[1], dF[2]).h; CHA[i] = k; return VAL[i] = h; }
  function alturaDe(rel, nx, ny, nz) {
    Mundos.faceDe(nx, ny, nz, fF); const f = fF[0], M = NB * (1 << rel.L), fx = Math.max(0, Math.min(M - 1e-6, (fF[1] + 1) / 2 * M)), fy = Math.max(0, Math.min(M - 1e-6, (fF[2] + 1) / 2 * M)), X = Math.floor(fx), Y = Math.floor(fy), tx = fx - X, ty = fy - Y, a = ponto(rel, f, X, Y, M), d = ponto(rel, f, X + 1, Y + 1, M);
    if (tx >= ty) { const b = ponto(rel, f, X + 1, Y, M); return a + (b - a) * tx + (d - b) * ty; } const c = ponto(rel, f, X, Y + 1, M); return a + (c - a) * ty + (d - c) * tx;
  }
  const alturaMalha = (nx, ny, nz) => alturaDe(relT, nx, ny, nz);
  // ---- fábrica de blocos
  const IND = (() => { const n1 = NB + 1, ix = []; for (let j = 0; j < NB; j++) for (let i = 0; i < NB; i++) { const a = j * n1 + i; ix.push(a, a + 1, a + n1 + 1, a, a + n1 + 1, a + n1); } const nv = n1 * n1, ns = 4 * NB, bor = k => { k %= ns; const l = k / NB | 0, t = k % NB; return l === 0 ? t : l === 1 ? t * n1 + NB : l === 2 ? NB * n1 + NB - t : (NB - t) * n1; }; for (let k = 0; k < ns; k++) { const a = bor(k), b = bor(k + 1), c = nv + k, d = nv + (k + 1) % ns; ix.push(a, c, b, b, c, d); } return new THREE.BufferAttribute(new Uint16Array(ix), 1); })();
  let nRel = 0, nPed = 0, usina = null; const NW = Cena.coarse ? 2 : 3, pedidos = new Map(), fila = [];
  function abrir() { usina = []; try { for (let i = 0; i < NW; i++) { const w = new Worker('js/mundos.js?v=434'); w.sabe = new Set(); w.n = 0; w.onmessage = ({ data: m }) => { w.n--; const q = pedidos.get(m.id); pedidos.delete(m.id); if (q) { q.pede = 0; if (q.solo.vivo) erguer(q, m); } }; w.onerror = () => { usina = []; for (const q of pedidos.values()) q.pede = 0; pedidos.clear(); }; usina.push(w); } } catch (e) { usina = []; } }
  const encomenda = no => ({ R: no.solo.rel.R, f: no.f, l: no.l, x: no.x, y: no.y, N: NB, L: no.solo.rel.L }), semente = rel => rel.liso ? null : rel.S || 't';
  // MENOS ENVIOS: os blocos do chão usam o mesmo material, e o three reenviava os ~70 ajustes dele a cada bloco. Do segundo bloco em diante, no mesmo desenho, vão só os que mudam.
  // Só vale com o chão sólido: ali os blocos saem em sequência, sem outro material no meio
  const DO_BLOCO = new Set(['uRel', 'uOg', 'uOm', 'uOc', 'uMo', 'uRi']), envio = { mat: null, q: -1 };
  function enxuto(r, mat) {
    mat.uniformsNeedUpdate = true; const p = r.properties.get(mat), q = r.info.render.frame, L = p.uniformsList, e = p.envio || (p.envio = { cheia: null, curta: null }); if (L && L !== e.curta && L !== e.cheia) { e.cheia = L; e.curta = L.filter(u => DO_BLOCO.has(u.id)); }
    if (L && e.cheia) p.uniformsList = !mat.transparent && envio.mat === mat && envio.q === q ? e.curta : e.cheia; envio.mat = mat; envio.q = q;
  }
  function erguer(no, m) { // os números viram uma malha
    const S = no.solo, g = new THREE.BufferGeometry(), at = (k, v, n) => g.setAttribute(k, new THREE.BufferAttribute(v, n)); at('position', m.P, 3); at('normal', m.N, 3); at('aH', m.aH, 1); at('aQ', m.aQ, 3); at('aC', m.aC, 2); at('aA', m.aA, 1); g.setAttribute('aBio', new THREE.BufferAttribute(m.aBio, 4, true)); if (m.B) { at('aB', m.B, 4); at('aBq', m.Bq, 3); g.setAttribute('aBn', new THREE.BufferAttribute(m.Bn, 4, true)); } g.setIndex(IND); g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), m.raio);
    const o = new THREE.Mesh(g, S.mat); o.position.fromArray(m.O); o.updateMatrix(); o.matrixAutoUpdate = false; o.visible = false; o.renderOrder = S.mesh.renderOrder; o.layers.mask = S.mesh.layers.mask; o.castShadow = S.mesh.castShadow; o.receiveShadow = S.mesh.receiveShadow; o.userData.chao = true; o.userData.nasce = 0; o.userData.t0 = 0;
    const u = S.mat.uniforms, og = new THREE.Vector3().fromArray(m.O), mo = p => new THREE.Vector3(...m.O.map(v => Math.round((v - Math.round(v / p) * p) * 64) / 64)), om = mo(PER), oc = mo(RUA), cel = S.rel.R * Math.PI / 2 / (1 << no.l) / NB, desDe = (l, c) => S.rel.S && S.rel.S.pq || l >= S.rel.L ? 0 : 1 - Utils.clamp((9000 / c - 2) / 3, 0, 1), lar = c => S.rel === relT ? Utils.clamp((1200 / c - 1.8) / 3, 0, 1) : 1, rio = new THREE.Vector3(lar(cel), lar(cel * 2), 0) /* largura dos rios neste nível e no de cima */, mor = m.B ? new THREE.Vector4(no.tam * (FAT + 1) * fat(no.l - 1) / FAT, no.tam * fat(no.l - 1) * 2, desDe(no.l, cel), desDe(no.l - 1, cel * 2)) : new THREE.Vector4(0, 0, desDe(no.l, cel), 0), v = new THREE.Vector3();
    o.onBeforeRender = (r, sc, cam) => { u.uRel.value.setFromMatrixPosition(o.matrixWorld).sub(v.setFromMatrixPosition(cam.matrixWorld)); u.uOg.value.copy(og); u.uOm.value.copy(om); u.uOc.value.copy(oc); u.uMo.value.copy(mor); rio.z = o.userData.nasce; u.uRi.value.copy(rio); enxuto(r, S.mat); };
    if (no.malha) desfaz(no); S.mesh.add(o); o.updateMatrixWorld(true); no.malha = o; no.hx = m.hx; no.raio = m.raio;
  }
  function desfaz(no) { const o = no.malha; if (!o) return; no.malha = null; o.parent && o.parent.remove(o); o.geometry.setIndex(null); o.geometry.dispose(); } // o índice é de todos: não vai junto
  function no_(solo, f, l, x, y) { const t = 2 / (1 << l), d = Mundos.dirFace(f, -1 + (x + .5) * t, -1 + (y + .5) * t, []), R = solo.rel.R; let r = 0; for (const [a, b] of [[0, 0], [1, 0], [0, 1], [1, 1], [.5, 0], [0, .5]]) { const q = Mundos.dirFace(f, -1 + (x + a) * t, -1 + (y + b) * t, dF); r = Math.max(r, Math.hypot(q[0] - d[0], q[1] - d[1], q[2] - d[2])); } return { solo, f, l, x, y, c: new THREE.Vector3(...d), r: r * R, ang: 2 * Math.asin(Math.min(1, r / 2)), tam: R * t * Math.PI / 4, malha: null, filhos: null, pede: 0, uso: 0, nota: 0, hx: solo.rel.hmax }; }
  // Os blocos do chão são pintados do mais perto para o mais longe, e antes das outras transparências da mesma ordem. O morro da frente já marcou a profundidade:
  // o que está atrás dele nem é calculado. No padrão do three (do fundo para a frente) o mesmo ponto da tela pagava o shader do chão várias vezes
  Cena.ren.setTransparentSort((a, b) => {
    if (a.groupOrder !== b.groupOrder) return a.groupOrder - b.groupOrder; if (a.renderOrder !== b.renderOrder) return a.renderOrder - b.renderOrder;
    const p = a.object.userData.chao ? 1 : 0, q = b.object.userData.chao ? 1 : 0; if (p !== q) return q - p; if (a.z !== b.z) return p ? a.z - b.z : b.z - a.z; return a.id - b.id;
  });
  // ---- cada mundo tem o seu solo
  const solos = new Set(); let quadro = 0;
  function novoSolo(mesh, mat, rel) { const s = { mesh, mat, rel, vivo: false, raiz: null, ult: 0, cheio: false, geo: mesh.geometry, alt: 1e30 }; rel.id = ++nRel; rel.solo = s; rel.hmax = rel.liso ? 0 : rel.S ? rel.S.topo + 5 : AMP + 2100; mesh.userData.solo = s; return s; }
  const VAZIA = new THREE.BufferGeometry(); VAZIA.setAttribute('position', new THREE.BufferAttribute(new Float32Array(3), 3)); VAZIA.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1);
  function acordar(s) { if (s.vivo) return; s.vivo = true; s.raiz = [0, 1, 2, 3, 4, 5].map(f => no_(s, f, 0, 0, 0)); solos.add(s); }
  function apagar(no) { desfaz(no); if (no.filhos) { no.filhos.forEach(apagar); no.filhos = null; } }
  function dormir(s) { if (!s.vivo) return; s.vivo = false; s.raiz.forEach(apagar); s.raiz = null; s.cheio = false; s.mesh.geometry = s.geo; solos.delete(s); }
  const cL = new THREE.Vector3(), cM = new THREE.Vector3(), qI = new THREE.Quaternion(), eF = new THREE.Vector3(); let hor = 0, dC = 0, Rs = 1; const mostrar = [];
  const distNo = no => Math.max(0, eF.copy(no.c).multiplyScalar(Rs).distanceTo(cL) - no.r);
  function visita(no) { // desenha este nó ou os filhos; devolve nada
    no.uso = quadro; const s = no.solo, some = Math.acos(Math.max(-1, Math.min(1, cM.dot(no.c)))) - no.ang > hor + Math.acos(Math.min(1, Rs / (Rs + no.hx + 1))) + .02 / (1 + no.l); if (some && no.l) return; // atrás do horizonte
    const d = distNo(no); if (!some && no.l < s.rel.L && d * FK < no.tam * fat(no.l)) {
      if (!no.filhos) no.filhos = [0, 1, 2, 3].map(k => no_(s, no.f, no.l + 1, no.x * 2 + (k & 1), no.y * 2 + (k >> 1)));
      let ok = true; for (const c of no.filhos) { c.uso = quadro; if (!c.malha) { ok = false; if (!c.pede) { c.nota = d * FK / no.tam + no.l * .02 + (FK > 1 ? 1 : 0); fila.push(c); } } }
      if (ok) { for (const c of no.filhos) visita(c); return; }
    } else if (no.filhos && quadro - no.filhos[0].uso > 240) { no.filhos.forEach(apagar); no.filhos = null; }
    if (no.malha) mostrar.push(no.malha);
  }
  const jaVistos = new Set();
  // SEGUNDO FOCO: o chão em volta da outra boca de um portal (fenda.js). As duas vistas dividem a mesma árvore de blocos; trocar() mostra uma ou outra
  let F2 = null, FK = 1; const vista2 = [], est2 = { alt: 0, tr: true, nv: 0 }; let est1 = null;
  function foco(mesh, olho, longe) { const s = mesh && mesh.userData && mesh.userData.solo; F2 = s ? { s, olho, longe } : null; if (!s) vista2.length = 0; }
  function andar2() {
    vista2.length = 0; if (!F2) return; const s = F2.s, u = s.mat.uniforms.uNuv.value, a = [s.alt, s.mat.transparent, u.w, u.x], n = mostrar.length; acordar(s); s.ult = quadro; FK = F2.longe; andar(s, F2.olho); FK = 1;
    for (const o of mostrar.splice(n)) { vista2.push(o); if (!jaVistos.has(o)) { o.userData.t0 = 1; o.userData.nasce = 0; } } est2.alt = s.alt; est2.tr = s.mat.transparent; est2.nv = u.w; s.alt = a[0]; s.mat.transparent = a[1]; u.w = a[2]; u.x = a[3];
  }
  function trocar(on) {
    if (!F2) return; const s = F2.s, u = s.mat.uniforms.uNuv.value; if (on) { est1 = [s.alt, s.mat.transparent, u.w]; for (const o of jaVistos) if (o.parent === s.mesh) o.visible = false; for (const o of vista2) o.visible = true; s.alt = est2.alt; s.mat.transparent = est2.tr; u.w = est2.nv; }
    else if (est1) { for (const o of vista2) o.visible = false; for (const o of jaVistos) o.visible = true; [s.alt, s.mat.transparent, u.w] = est1; est1 = null; }
  }
  function andar(s, cam) { // uma vez por quadro, por mundo
    const { mesh, rel } = s; mesh.getWorldPosition(cM); cL.setFromMatrixPosition(cam.matrixWorld).sub(cM).applyQuaternion(qI.copy(mesh.quaternion).invert()).multiplyScalar(1 / (mesh.scale.x || 1)); Rs = rel.R; dC = cL.length(); cM.copy(cL).multiplyScalar(1 / dC); hor = Math.acos(Math.min(1, Rs / Math.max(dC, Rs))); s.alt = dC - Rs; if (s.nuvem) { const n = s.mat.uniforms.uNuv.value; const eN = mesh === Espaco.terra ? Nuvens.esc() : 1; n.w = s.nuvem * Utils.suave(eN > 1 ? 15000 : 3500, eN > 1 ? 40000 : 16000, s.alt); n.x = s.mat.uniforms.uT.value * 6e-8 + s.rel.id; }
    if (uFo.value.x + uFo.value.y > .01) hor = 4; // mundo partido pela gravidade: vê-se o outro lado pelas frestas
    if (!s.cheio) { let ok = true; for (const n of s.raiz) if (!n.malha) { ok = false; if (!n.pede) { n.nota = -1; fila.push(n); } } if (!ok) return; s.cheio = true; mesh.geometry = VAZIA; }
    // CHÃO SÓLIDO: perto do solo ele entra como opaco, antes do céu e do halo. A placa pula o céu atrás do chão e o morro atrás do morro (no celular isso vale muito); a imagem é a mesma.
    // Fica transparente onde a ordem antiga importa: no ultra (o alfa marca a água), de longe (esmaece no céu do dia), partido pela gravidade e debaixo d'água
    s.mat.transparent = Cena.ultra || s.alt > 4000 || s.mat.uniforms.uVis.value < 1 || uFo.value.x + uFo.value.y > .004 || !!(Fundo.em || Fundo.sub) || Planetas.semSolido === true;
    for (const n of s.raiz) visita(n);
  }
  let deve = 1; // blocos do chão que ainda faltam no lugar da câmera (a tela de carregamento espera zerar)
  function entregar() { // manda os pedidos mais urgentes
    deve = fila.length + pedidos.size; for (const o of mostrar) if (o.userData.t0 > 1) deve++;
    if (!fila.length) return; if (usina === null) abrir(); fila.sort((a, b) => a.nota - b.nota);
    if (usina.length) { for (const q of fila) { let w = usina[0]; for (const o of usina) if (o.n < w.n) w = o; if (w.n >= (Telas.preparando ? 4 : 2)) break; const id = ++nPed, rel = q.solo.rel, m = { ...encomenda(q), id, w: rel.id }; if (!w.sabe.has(rel.id)) { w.sabe.add(rel.id); m.S = semente(rel) || 'liso'; } q.pede = id; pedidos.set(id, q); w.n++; w.postMessage(m); } }
    else { const t0 = performance.now(); for (const q of fila) { erguer(q, Mundos.bloco({ ...encomenda(q), S: semente(q.solo.rel) })); if (performance.now() - t0 > 8) break; } } // sem Worker: um ou dois por quadro
    fila.length = 0;
  }
  // o chão em volta da câmera já, sem esperar (retomar uma partida pousada, chegar por um portal)
  function garantir(mesh, dir) {
    const s = mesh && mesh.userData && mesh.userData.solo; if (!s) return; acordar(s); const S = semente(s.rel), faz = n => { if (!n.malha) { if (n.pede) { pedidos.delete(n.pede); n.pede = 0; } erguer(n, Mundos.bloco({ ...encomenda(n), S })); } }; s.raiz.forEach(faz); if (!dir) return;
    const desce = n => { if (n.l >= s.rel.L) return; if (eF.copy(n.c).sub(dir).length() * s.rel.R - n.r > n.tam * .15) return; if (!n.filhos) n.filhos = [0, 1, 2, 3].map(k => no_(s, n.f, n.l + 1, n.x * 2 + (k & 1), n.y * 2 + (k >> 1))); for (const c of n.filhos) c.uso = quadro; n.filhos.forEach(faz); n.filhos.forEach(desce); }; s.raiz.forEach(desce);
  }
  const mundosV = [], pc = new THREE.Vector3(), ordem = [], CHEIAS = Cena.coarse ? 2 : 4;
  const cVelha = new THREE.Vector3(); let corteT = -1e9, passoV = 0;
  function cuidar(cam) { // uma vez por quadro, com a câmera do jogo já no lugar
    quadro++; ordem.length = 0; for (const o of jaVistos) o.visible = false; jaVistos.clear(); mostrar.length = 0;
    for (const m of mundosV) { const s = m.userData.solo; s.mat.transparent = true; if (!m.visible || (m.parent && !m.parent.visible)) { s.d = 1e30; if (s.vivo && quadro - s.ult > 600) dormir(s); continue; } m.getWorldPosition(pc); s.d = pc.distanceTo(cam.position) / (s.rel.R * m.scale.x); if (s.d < 260 && s.rel.R > 40) ordem.push(s); else if (s.vivo && s.d > 400 && !(F2 && F2.s === s)) dormir(s); }
    ordem.sort((a, b) => a.d - b.d); for (let i = CHEIAS; i < ordem.length; i++) if (ordem[i].vivo && i > CHEIAS + 1 && !(F2 && F2.s === ordem[i])) dormir(ordem[i]);
    for (let i = 0; i < Math.min(CHEIAS, ordem.length); i++) { const s = ordem[i]; acordar(s); s.ult = quadro; andar(s, cam); if (i === 0 && s.rel === relT && s.alt < 60000) verPistas(cM.x, cM.y, cM.z); }
    // BLOCO NOVO: entra com a forma do nível de cima e se ajusta em meio segundo. Os que chegavam atrasados (nave rápida, aparelho ocupado) trocavam o chão num quadro só.
    // Num corte de cena (renascer, portal) já nasce pronto
    const agr = performance.now(), passo = cam.position.distanceTo(cVelha), salto = passo > Math.max(400, passoV * 4); passoV = passo; /* em dobra anda-se muito por quadro, mas parecido com o anterior: não é corte, e o chão novo entra aos poucos */ cVelha.copy(cam.position);
    for (const o of mostrar) { const w = o.userData; if (!w.t0) w.t0 = salto || agr - corteT < 1500 ? 1 : agr; if (salto) corteT = agr; if (w.t0 > 1) { const q = Math.min(1, (agr - w.t0) / 550); w.nasce = 1 - q * q * (3 - 2 * q); if (q === 1) w.t0 = 1; } else w.nasce = 0; o.visible = true; jaVistos.add(o); } andar2(); entregar();
  }
  const recortar = () => {}, simples = () => {}; // o recorte agora é por bloco (o three descarta os que estão fora do quadro)
  const campoDe = (rel, x, y, z) => Mundos.campo(rel.S, x, y, z), liquido = rel => rel.S.molhado && !rel.S.marT;
  // água líquida neste ponto? (gelo e lava contam como chão)
  const aguaDe = (rel, x, y, z) => { if (!liquido(rel) || Math.abs(y) > rel.S.cap - .01) return false; const c = campoDe(rel, x, y, z); return c.v < .001 || c.lago > 0 || c.rio < .039; };
  const fundoDe = (rel, x, y, z) => { if (!rel.S.molhado || Math.abs(y) > rel.S.cap - .02) return 0; const c = campoDe(rel, x, y, z); return c.v >= .001 && c.lago > 0 && c.h < 2 ? Math.min(.7, c.lago * 5) : -c.v; }; // vale também para mar e lago de lava
  const campoTerra = (nx, ny, nz) => ({ ...campo(nx, ny, nz) });
  // Nuvens volumétricas: cada nuvem é um aglomerado de "puffs" (esferas macias desenhadas como billboards).
  // O shader reconstrói a normal de uma esfera em cada puff e ilumina pelo Sol real: topo claro, base azulada,
  // crepúsculo alaranjado e noite escura. Puffs somem suavemente perto da câmera (dá para atravessar a nuvem).
  // SOMBRA DAS NUVENS NO CHÃO: um mapa de 256×256 em volta da nave (±14 mil u), refeito só quando as nuvens mudam; o chão lê um ponto dele
  const SB = 256, SL = 28000, sbD = new Uint8Array(SB * SB), sbT = new THREE.DataTexture(sbD, SB, SB, THREE.RedFormat); sbT.magFilter = sbT.minFilter = THREE.LinearFilter; sbT.unpackAlignment = 1; sbT.needsUpdate = true;
  const uSb = { uLua, uSbT: { value: sbT }, uSbE: { value: new THREE.Vector4() }, uSbF: { value: new THREE.Vector4() }, uSbK: { value: 0 } };
  function nuvens3D(R, lite) {
    const MAXI = Cena.cru ? 260 : 520, NC = Cena.cru ? 100 : 150, VZ = Cena.cru ? 2 : 3; // cada cartão é uma nuvem inteira, já pronta (nuvsprite.js)
    const uLm = { value: 0 }, uMaxD = { value: 1e9 }, vestirN = (uEsc, uFx) => { const uni = THREE.UniformsUtils.merge([THREE.UniformsLib.fog]); uni.uSol = uSol; uni.uFo = uFo; uni.uMaxD = uMaxD; uni.uEsc = uEsc; uni.uFx = uFx; uni.uUpN = uUpN; uni.uLm = uLm; uni.uNvT = { value: NuvSprite.tex }; return Object.assign(uni, Massa.u); }, uUpN = { value: new THREE.Vector3(0, 1, 0) }; // uSol compartilhado: não clonar
    const molde = (uEsc, uFx) => new THREE.ShaderMaterial({ uniforms: vestirN(uEsc, uFx), transparent: true, depthWrite: false, fog: true, // desempenho: poucos cartões grandes com nuvem pronta (nuvsprite.js)
      vertexShader: `uniform float uMaxD,uEsc,uLm;uniform vec4 uFo;uniform vec4 uFx;attribute vec4 aS;varying vec2 vUv;varying vec3 vC;varying float vSeed,vH,vD,vSz,vBr,vCg;uniform vec3 uUpN;${NuvSprite.VAR + 'varying vec3 vV;'}
#include <fog_pars_vertex>
void main(){vec3 c=(modelViewMatrix*instanceMatrix*vec4(0.,0.,0.,1.)).xyz*mat3(viewMatrix);vC=mod(instanceMatrix[3].xyz,4000.); // c: a partir da câmera, nos eixos do mundo
vUv=position.xy;vSeed=aS.y;vH=aS.z;vCg=aS.w;float dH=length(c);vBr=smoothstep(uFx.x*.8,uFx.x,dH)*(1.-smoothstep(uFx.y*.65,uFx.y,dH)); // cada conjunto tem a sua faixa: perto (pequenas) e longe (grandes, até a bruma)
vSz=aS.x*uEsc;mat3 mI_=mat3(modelMatrix)*mat3(instanceMatrix);vec3 Ea=normalize(mI_[0]),Na=normalize(mI_[2]);${NuvSprite.CARTAO('c', 'vSz', 'aS.y', 'Ea', 'Na', 'uUpN', 'aS.z')}vec3 w=c+of_*vSz*step(.004,vPto);vV=-w;
vec4 mvPosition=vec4(mat3(viewMatrix)*w,1.);vD=length(mvPosition.xyz);gl_Position=uEsc<.02||vBr<.01||vD>uMaxD||uFo.x+uFo.y>.3?vec4(2.,2.,2.,1.):projectionMatrix*mvPosition; // além da névoa: nem rasteriza
#include <fog_vertex>
}`,
      fragmentShader: `precision highp float;
uniform vec3 uSol,uUpN;varying vec2 vUv;varying vec3 vC;varying float vSeed,vH,vD,vSz,vBr,vCg;
#include <fog_pars_fragment>
${NuvSprite.VAR + 'varying vec3 vV;' + NuvSprite.LUZ + Massa.GLSL}
void main(){float cl;vec4 t=nuvemT(uSol,uUpN,normalize(vV),vD/vSz,cl);float a=t.a*vBr;if(a<.01)discard;
float nz=dot(uUpN,uSol),dy=smoothstep(-.1,.28,nz);t.rgb*=mix(vec3(1.),vec3(.42,.46,.54)+.25*cl*cl,vCg*(1.-.88*smoothstep(-.05,.45,dot(uUpN,normalize(vV))))); /* chuva: escura só vista de baixo; o topo pega sol */vec3 k=mix(t.rgb*vec3(.13,.17,.32),t.rgb,dy)+vec3(.8,.34,.12)*exp(-pow(nz*5.,2.))*cl*.5;gl_FragColor=vec4(k,a);
#include <fog_fragment>
gl_FragColor.rgb=msCor(gl_FragColor.rgb,-vV);
}` });
    // Dois conjuntos em volta da câmera, refeitos conforme ela anda: PERTO, as nuvens pequenas; LONGE, um anel de nuvens grandes até a bruma.
    // O lugar de cada uma sai do endereço do quadrado (volta sempre igual). Do espaço quem aparece são as nuvens pintadas no globo (uNuv).
    const d = new THREE.Object3D(), up = new THREE.Vector3(0, 1, 0), dir = new THREE.Vector3(), qa = new THREE.Quaternion(), qy = new THREE.Quaternion(), off = new THREE.Vector3(), rr = R + AMP + 200, h3 = Mundos.h3;
    const conjunto = (cel, k, r0, r1, anda) => { const geo = NuvSprite.geo(new THREE.BufferGeometry()), aS = new THREE.InstancedBufferAttribute(new Float32Array(MAXI * 4), 4), uEsc = { value: 1 }, uFx = { value: new THREE.Vector4(r0, r1, 0, 0) }; geo.setAttribute('aS', aS); const im = Ancora.malha(new THREE.InstancedMesh(geo, molde(uEsc, uFx), MAXI)); im.frustumCulled = false; im.renderOrder = k > 1 ? .9 : 1; /* o anel de longe vem antes: fica atrás. Sempre depois do chão: antes, o chão cobria a nuvem e as árvores não */ im.count = 0; return { im, aS, uEsc, uFx, cel, k, r0, r1, anda, NG: 2 * Math.round(R * Math.PI / 4 / cel), n: 0, fim: r1, ult: new THREE.Vector3(9, 9, 9), L: [], q: -1, od: new THREE.Vector3(9, 9, 9), vis: [] }; };
    // desenha da mais distante para a mais próxima: na ordem inversa, a nuvem de trás era pintada por cima da de frente
    const od = []; function ordenar(C, p, q) { C.od.copy(p); C.q = q; od.length = 0; for (let i = 0; i < C.n; i++) { const o = C.L[i], e = o.m.elements; o.d = (e[12] - p.x) ** 2 + (e[13] - p.y) ** 2 + (e[14] - p.z) ** 2; od.push(o); } od.sort((a, b) => a.d - b.d); const n = C.im.count = Math.floor(C.n * q); C.vis.length = 0; /* quando não cabem todas, a faixa encolhe até a primeira que ficou de fora: elas somem aos poucos na borda, nunca de repente */ const y = C.uFx.value.y = Math.max(C.r0 * 1.05, Math.min(C.r1, C.fim, n < C.n ? Math.sqrt(od[n].d) : 1e9)); for (let i = 0; i < n; i++) { const o = od[n - 1 - i], e = o.m.elements; o.x = e[12]; o.y = e[13]; o.z = e[14]; [o.T, o.s1, o.A, o.cg] = o.s; o.pr = (C === longe ? Utils.suave(C.r0 * .8, C.r0, Math.sqrt(o.d)) : 1) * (1 - Utils.suave(y * .65, y, Math.sqrt(o.d))); C.vis.push(o); C.im.setMatrixAt(i, o.m); C.aS.setXYZW(i, o.s[0], o.s[1], o.s[2], o.s[3]); } C.im.instanceMatrix.needsUpdate = C.aS.needsUpdate = true; }
    // lugar livre de morro (orografia.js); a resposta vale para sempre, então cada nuvem só é medida uma vez. Fora da primeira vez elas entram numa fila, umas poucas por quadro: chegam ainda invisíveis, na borda
    // As nuvens andam com o vento (o grupo gira em volta da Terra): o morro embaixo delas é o do lugar onde estão AGORA (noChao), e a medida é refeita a cada 400 u de caminho
    const vN = new THREE.Vector3(), noChao = v => vN.copy(v).applyQuaternion(g.quaternion), vistos = new Map(), fila = [], hT = v => { noChao(v); return alturaTerra(vN.x, vN.y, vN.z); }, medir = (ch, p, T, u = vez) => { const v = [0, p.x, p.y, p.z, p.x, p.y, p.z, T, u]; v[0] = Orografia.cabe(hT, p, T * .9 + 200, rr - R - T * .06 - 20); v[1] = p.x; v[2] = p.y; v[3] = p.z; vistos.set(ch, v); return v; }; let calmo = false, vez = 0, giro = 0;
    function andou() { const a = g.rotation.y * R; if (Math.abs(a - giro) < 400 || fila.length) return; giro = a; for (const [ch, v] of vistos) if (v[8] < vez - 3) vistos.delete(ch); else fila.push([ch, new THREE.Vector3(v[4], v[5], v[6]), v[7], v[8], 1]); perto.falta = longe.falta = true; }
    function lugar(ch, p, T) { let v = vistos.get(ch); if (!v) { if (calmo) { fila.push([ch, p.clone(), T]); return 0; } v = medir(ch, p, T); } v[8] = vez; p.set(v[1], v[2], v[3]); return v[0]; }
    function nuvem(C, n, sem, cg, cr) { const k = C.k;
      let a = sem | 0; const r = () => { a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
      qa.setFromUnitVectors(up, dir); qy.setFromAxisAngle(up, r() * 6.283); qa.multiply(qy); // "chão" da nuvem paralelo à superfície
      d.quaternion.copy(qa); const T0 = (240 + 1000 * r() ** 2.2) * (k > 1 ? 2.2 : 1), Tc = 1 + .9 * cg, Tm = cg > .05 ? 1.9 : 1, T = T0 * Tc, np = 2 + (r() * VZ | 0), alt1 = r() < .3 ? .4 : .7 + .6 * r(); for (let q = 0; q < np && n < MAXI; q++) { let e = q ? .45 + r() * .3 : 1; const t = r() * 6.283; off.set(Math.cos(t) * (q ? T * .75 : 0), 0, Math.sin(t) * (q ? T * .6 : 0)).applyQuaternion(qa); d.position.copy(dir).multiplyScalar(rr).add(off); const kc = lugar(sem + ':' + q + ':' + (T0 * Tm | 0), d.position, T0 * Tm * e), sx = r(), sy = r(); /* os sorteios saem antes: a nuvem que não cabe não muda as outras */ if (!kc) continue; e *= kc * cr; d.position.setLength(d.position.length() + T * e * .36); d.updateMatrix(); const o = C.L[n] || (C.L[n] = { m: new THREE.Matrix4(), s: [0, 0, 0, 0], d: 0, eixos(E, N) { const e = this.m.elements; E.set(e[0], e[1], e[2]); N.set(e[8], e[9], e[10]); } }); o.m.copy(d.matrix); o.id = sem + ':' + q; o.s = [T * e, sx, alt1 * (.85 + .3 * sy) * (1 + .55 * cg), cg]; n++; } /* um corpo grande e um a três menores ao lado */ return n;
    }
    const dens = Cena.cru ? 2200 : 1900, vaoP = dens * Math.sqrt((Cena.cru ? 70 : 105) / Math.PI) * 1.05, perto = conjunto(dens, 1, .001, vaoP, 420), longe = conjunto(dens * 3.6, 3, vaoP * .72, vaoP * 3.4, 2400), cl = new THREE.Vector3(), fc = [0, 0, 0], dv = [0, 0, 0], quais = [];
    function crescer(C, k) { let m = false; for (let i = 0; i < C.n; i++) { const o = C.L[i], e = o.m.elements, t = C.tam.get(o.id), df = Math.abs(o.alvo - o.s[0]) + Math.abs(e[12] - o.px) + Math.abs(e[13] - o.py) + Math.abs(e[14] - o.pz); if (!df) continue; const j = df < 3 ? 1 : k; if (j < 1) m = true; t[0] = o.s[0] += (o.alvo - o.s[0]) * j; t[1] = e[12] += (o.px - e[12]) * j; t[2] = e[13] += (o.py - e[13]) * j; t[3] = e[14] += (o.pz - e[14]) * j; } C.muda = m; const n = C.vis.length; for (let i = 0; i < n; i++) { const o = C.vis[i], e = o.m.elements; o.T = o.s[0]; o.x = e[12]; o.y = e[13]; o.z = e[14]; C.aS.setX(i, o.T); C.im.setMatrixAt(i, o.m); } C.aS.needsUpdate = C.im.instanceMatrix.needsUpdate = true; }
    function encher(C) {
      vez++; C.vez = Meteo.vez; C.ult.copy(cl); Mundos.faceDe(cl.x, cl.y, cl.z, fc); const f = fc[0], I = Math.floor((fc[1] + 1) / 2 * C.NG), J = Math.floor((fc[2] + 1) / 2 * C.NG), m = Math.ceil(C.r1 / C.cel * 1.3); quais.length = 0;
      for (let i = I - m; i <= I + m; i++) for (let j = J - m; j <= J + m; j++) { if (i < 0 || j < 0 || i >= C.NG || j >= C.NG) continue; const sm = f * 7 + C.k; Mundos.dirFace(f, ((i + .15 + .7 * h3(i, j, sm)) / C.NG) * 2 - 1, ((j + .15 + .7 * h3(i, j, sm + 50)) / C.NG) * 2 - 1, dv); const q = ((dv[0] - cl.x) ** 2 + (dv[1] - cl.y) ** 2 + (dv[2] - cl.z) ** 2) * R * R; if (q > (C.r1 + C.anda) ** 2 || q < Math.max(0, C.r0 * .8 - C.anda) ** 2) continue; /* com a folga do que a nave anda até refazer: toda nuvem entra ainda invisível */
        vN.set(dv[0], dv[1], dv[2]); noChao(vN); const uv = Meteo.nuv(vN.x, vN.y, vN.z); const fo = .2 + .5 * Mundos.vn3(dv[0] * 420 + 3, dv[1] * 420, dv[2] * 420) + .6 * Meteo.nub(uv) - h3(i, j, sm + 90); if (fo <= 0) continue; /* perto do limite ela é pequena: nasce crescendo e morre encolhendo */ quais.push([q, dv[0], dv[1], dv[2], Math.imul(i, 73856093) ^ Math.imul(j, 19349663) ^ sm, Meteo.chu(uv), .12 + .88 * Utils.suave(0, .14, fo)]); } // há regiões limpas, nubladas e de chuva (nuvem escura): meteo.js
      quais.sort((a, b) => a[0] - b[0]); C.sb = []; C.fim = C.r1; let n = 0; for (const c of quais) { if (n > MAXI - VZ - 1) { C.fim = Math.min(C.r1, Math.sqrt(c[0]) - C.anda); break; } dir.set(c[1], c[2], c[3]); const n0 = n; n = nuvem(C, n, c[4], c[5], c[6]); if (n > n0) { const e = C.L[n0].m.elements; dir.set(e[12], e[13], e[14]).normalize(); C.sb.push(dir.x, dir.y, dir.z, C.L[n0].s[0] * .62, c[5]); } } C.n = n; C.q = -1;
      // o tamanho mostrado anda devagar até o novo (crescer, abaixo): a nuvem incha e murcha, não salta
      const t = new Map(); C.muda = false; for (let i = 0; i < n; i++) { const o = C.L[i], v = C.tam && calmo ? C.tam.get(o.id) : null, e = o.m.elements; o.alvo = o.s[0]; o.px = e[12]; o.py = e[13]; o.pz = e[14]; if (v) { o.s[0] = v[0]; e[12] = v[1]; e[13] = v[2]; e[14] = v[3]; } else if (C.tam && calmo) o.s[0] *= .3; if (Math.abs(o.s[0] - o.alvo) + Math.abs(e[12] - o.px) + Math.abs(e[13] - o.py) + Math.abs(e[14] - o.pz) > 3) C.muda = true; else { o.s[0] = o.alvo; e[12] = o.px; e[13] = o.py; e[14] = o.pz; } t.set(o.id, [o.s[0], e[12], e[13], e[14]]); } C.tam = t;
    }
    // desenha as sombras: manchas macias, empurradas para o lado oposto ao Sol
    const sO = new THREE.Vector3(), sE = new THREE.Vector3(), sF = new THREE.Vector3(), sT = new THREE.Vector3(), sS = new THREE.Vector3(), sSol = new THREE.Vector3(9, 9, 9), tE = new THREE.Vector3(), tF = new THREE.Vector3(), pN = new THREE.Vector3();
    function sombrear() {
      sO.copy(cl); sE.set(0, 1, 0).cross(sO).normalize(); sF.crossVectors(sO, sE); sSol.copy(sS); const h = 430 / Math.max(.22, sS.dot(sO)), ox = -sS.dot(sE) * h, oy = -sS.dot(sF) * h, e = SB / SL; sbD.fill(0);
      for (const C of [perto, longe]) if (C.sb) for (let i = 0; i < C.sb.length; i += 5) { sT.set(C.sb[i], C.sb[i + 1], C.sb[i + 2]).sub(sO).multiplyScalar(R); const x = (sT.dot(sE) + ox) * e + SB / 2, y = (sT.dot(sF) + oy) * e + SB / 2, r = Math.max(1.6, C.sb[i + 3] * e), q = r * 1.35, ds = sT.length(), yf = C.uFx.value.y, w = (175 + 70 * C.sb[i + 4]) * (C === longe ? Utils.suave(C.r0 * .8, C.r0, ds) : 1) * (1 - Utils.suave(yf * .65, yf, ds)); if (w < 1) continue; /* a sombra aparece e some junto com a nuvem dela */
        const x0 = Math.max(1, Math.ceil(x - q)), x1 = Math.min(SB - 2, Math.floor(x + q)), y0 = Math.max(1, Math.ceil(y - q)), y1 = Math.min(SB - 2, Math.floor(y + q)); for (let b = y0; b <= y1; b++) for (let a = x0; a <= x1; a++) { const d = Math.hypot(a - x, (b - y) * 1.2) / r, v = w * (1 - Utils.suave(.45, 1.3, d + .1 * Math.sin(3 * Math.atan2(b - y, a - x) + C.sb[i + 3])) /* o contorno é da nuvem, não do lugar no mapa: senão mudava a cada vez que o mapa é refeito */), k = b * SB + a; if (v > sbD[k]) sbD[k] = v; } }
      sbT.needsUpdate = true;
    }
    const g = new THREE.Group(), juntas = []; let qS = -1, qT = 0; g.add(perto.im, longe.im);
    const bolotas = NuvPerto.nova(g, { uSol, uUp: uUpN, uEsc: { value: 1 } }, '', `float nz=dot(uUp,uSol),dy=smoothstep(-.1,.28,nz);c*=mix(vec3(1.),vec3(.42,.46,.54)+.25*cl*cl,vCg*(1.-.88*smoothstep(-.05,.45,dot(uUp,V))));vec3 k=mix(c*vec3(.13,.17,.32),c,dy)+vec3(.8,.34,.12)*exp(-pow(nz*5.,2.))*cl*.5;gl_FragColor=vec4(k,a);`, NuvPerto.MAX); /* de perto: as bolotas (nuvperto.js) */ g.userData = { uMaxD, q: 1, seguir(camPos) {
      cl.copy(camPos).sub(g.position); const h = cl.length() - R; uUpN.value.copy(cl).normalize(); cl.applyQuaternion(qa.copy(g.quaternion).invert()); pN.copy(cl); cl.normalize(); const k = Utils.suave(5000, 12000, h); let fez = false; sS.copy(uSol.value).applyQuaternion(qa); /* antes de encher(), que usa o qa para outra coisa: depois, a sombra pulava de lugar por um quadro */
      { const t = performance.now(), dq = Math.min(.1, (t - qT) / 1000) * .4; qT = t; const v = this.q; qS = qS < 0 ? v : Math.abs(v - qS) <= dq ? v : qS + Math.sign(v - qS) * dq; } // a quantidade muda aos poucos quando a resolução dinâmica age
      for (const C of [perto, longe]) { C.uEsc.value = 1 - k; C.im.visible = k < .99; if (C.im.visible && !fez && (C.vez !== Meteo.vez || C.falta && !fila.length || C.ult.distanceToSquared(cl) > (C.anda / R) ** 2)) { calmo = C.n > 0 && C.ult.distanceToSquared(cl) < (C.anda * 3 / R) ** 2; if (vistos.size > 6000 && !fila.length) vistos.clear(), calmo = false; const f0 = fila.length; encher(C); C.falta = fila.length > f0; fez = C.n > 0; } if (C.im.visible && (C.q !== qS || C.od.distanceToSquared(pN) > (C === perto ? 3600 : 90000))) ordenar(C, pN, qS); if (C.muda && C.im.visible) crescer(C, .02); }
      andou(); const tF0 = performance.now(); for (let i = 0; i < 6 && fila.length && (!i || performance.now() - tF0 < 1.2); i++) { const f = fila.pop(); if (f[4] || !vistos.has(f[0])) medir(f[0], f[1], f[2], f[3]); }
      juntas.length = 0; for (const C of [perto, longe]) if (C.im.visible) for (const o of C.vis) juntas.push(o); uLm.value = bolotas.atualizar(Cena.op.nuvPerto ? juntas : [], pN, cl, 1 - k, qS); g.userData.bolotas = bolotas; g.userData.conjuntos = [perto, longe];
      if (fez || k < .99 && sS.distanceToSquared(sSol) > .0004) sombrear(); uSb.uSbK.value = Utils.suave(.02, .25, uSol.value.dot(uUpN.value)) * (1 - k);
      tE.copy(sE).applyQuaternion(g.quaternion); tF.copy(sF).applyQuaternion(g.quaternion); sT.copy(cl).multiplyScalar(R + h).addScaledVector(sO, -R); uSb.uSbE.value.set(tE.x / SL, tE.y / SL, tE.z / SL, sT.dot(sE) / SL + .5); uSb.uSbF.value.set(tF.x / SL, tF.y / SL, tF.z / SL, sT.dot(sF) / SL + .5);
    }, apagar() { uSb.uSbK.value = 0; } }; return g; // apagar: sem nuvens, sem a sombra delas no chão
  }
  // fotos de cada mundo (pbr.js): solo, rocha e quanto da cor da foto entra (0 = só o claro/escuro); x<0: sem chão sólido
  function camadas(nome, tipo, S) {
    const C = Pbr.C, v = (a, b) => new THREE.Vector3(a, b, .5); if (!Pbr.GLSL || !S) return v(-1, C.ROCHA || 0);
    if (S.marT) return v(C.QUEIMADO, C.ROCHA2); if (S.dens && tipo !== 'deserto') return v(C.GRAMA, C.ROCHA);
    if (nome === 'Marte') return v(C.MARTE, C.ROCHA2); if (S.cap < 0 || nome === 'Plutão' || nome === 'Éris') return v(C.NEVE, C.ROCHA);
    return v(S.duna ? C.ONDAS : S.can || S.mesa ? C.BARRO : C.SOLO, C.CASCALHO);
  }
  // O ar tem a espessura de verdade perto do chão (~850 u). Visto do espaço ele seria um fio invisível: o halo engrossa conforme a câmera sobe, até ~1,8% do raio
  const vA_ = new THREE.Vector3(), vB_ = new THREE.Vector3();
  function vestirAr(casca, cm, R, fis, cam, ren) { const u = cm.uniforms, rt = ren.getRenderTarget(), pj = cam.projectionMatrix.elements; if (rt) u.uPx.value.set(rt.width, rt.height); else ren.getDrawingBufferSize(u.uPx.value); u.uPj.value.set(pj[0], pj[5], pj[8], pj[9]); const e = casca.matrixWorld.getMaxScaleOnAxis(); vA_.setFromMatrixPosition(cam.matrixWorld).sub(vB_.setFromMatrixPosition(casca.matrixWorld)).multiplyScalar(1 / e); const d = vA_.length(), h = d - R, ar = fis.atmoR - R; u.uAlt.value = h; u.uArT.value = ar; u.uEspA.value = Math.max(ar, Math.min(R * .018, h * .4)); u.uCima.value.copy(vA_).multiplyScalar(1 / d); u.uRel.value.setFromMatrixPosition(casca.matrixWorld).sub(vB_.setFromMatrixPosition(cam.matrixWorld)); cm.uniformsNeedUpdate = true; }
  // mapa real da Lua: chega depois do jogo aberto; até lá (ou sem rede) vale o relevo calculado
  const vazia = new THREE.DataTexture(new Uint8Array([128, 128, 128, 255]), 1, 1); vazia.needsUpdate = true;
  function mapaLua(u) { setTimeout(() => new THREE.TextureLoader().load(Cena.ultra ? 'img/lua.jpg' : 'img/lua-2k.jpg', t => { t.wrapS = THREE.RepeatWrapping; t.anisotropy = Cena.lite ? 2 : 8; u.tLua.value = t; u.uLuaK.value = 1; }), 2500); }
  function criar(nome, tipo, seed, R, atmoCor, semAr) {
    const S = nome === 'Terra' ? null : Mundos.sortear(nome, tipo, seed, R), P = S ? { k: 0, cap: S.cap, A: S.pal[7], B: S.pal[S.dens ? 1 : 4], atmI: NOMEADOS[nome] ? NOMEADOS[nome].atmI : 1 } : params(nome, tipo, seed), fis = fisica(nome, tipo, R), _g = S && S.g ? (fis.g *= S.g, fis.GM *= S.g) : 0, solU = nome === 'Terra' ? uSol : { value: new THREE.Vector3(0, 1, 0) };
    const col = (v, d) => v instanceof THREE.Color ? v : (v ? C(v[0], v[1], v[2]) : C(d, d, d));
    const mat = Relat.shader(new THREE.ShaderMaterial({ vertexShader: VS, fragmentShader: fsDe(S ? 1 : 0), transparent: true, uniforms: {
      uNo, uTem, uMol, uPi, uR: { value: R }, uSeed: { value: seed * 1.37 }, uK: { value: P.k }, uCap: { value: P.cap }, uLz: { value: 1 }, uBr: { value: 0 }, uBa: { value: new THREE.Vector4(0, 0, 0, 0) }, uBb: { value: new THREE.Vector4(0, 0, 0, 0) }, uXd: { value: new THREE.Vector3(0, 1, 0) }, uXc: { value: new THREE.Vector3() }, 
      uF: { value: P.F || 10 }, uMt, uFo, uGz: { value: tipo === 'gas' ? 1 : 0 }, uFg: uFgT, uFu: nome === 'Terra' ? uFuT : { value: FURACOES[nome] ? new THREE.Vector4(...new THREE.Vector3(...FURACOES[nome].dir).normalize().toArray(), FURACOES[nome].r) : new THREE.Vector4() }, uFc: { value: new THREE.Vector3(...(FURACOES[nome] ? FURACOES[nome].cor : [0, 0, 0])) }, uAnN: { value: new THREE.Vector3(0, 0, 1) }, uAnR: { value: new THREE.Vector3() }, uMg: { value: nome === 'Urano' || nome === 'Netuno' ? 1 : 0 }, uVis: { value: 1 }, uT, uAtmI: { value: fis.rho0 > 0 ? (P.atmI || 1) : 0 },
      uA: { value: col(P.A, 0) }, uB: { value: col(P.B, .5) }, uC: { value: col(P.C, .5) }, uAtm: { value: new THREE.Color(atmoCor || 0x4aa8ff) }, uSol: solU, ...uSb, ...SombraU.u, ...(S ? {} : Massa.u), ...Ondas.u, uHaze, uHazeK, uBrL, uNit, uGeo: { value: nome === 'Terra' || S ? 1 : 0 }, ...Pbr.u, uPl: { value: camadas(nome, tipo, S) }, ...(S ? { uPal: { value: S.pal.map(v => new THREE.Vector3(...v)) }, uFlo: { value: S.flo }, uMin: { value: S.min }, uNeve: { value: S.neve - (S.tipo === 'deserto' && !S.molhado ? .32 : 0) }, uCra: { value: S.cr || 0 }, uLuaK: { value: 0 }, tLua: { value: vazia }, uSec: { value: S.molhado ? 0 : S.perfil ? 1 : .8 }, uMarT: { value: S.marT }, uBio: { value: S.bio }, uAgL: { value: S.aguaLuz || 0 } } : {}), uRel: { value: new THREE.Vector3() }, uOg: { value: new THREE.Vector3() }, uOm: { value: new THREE.Vector3() }, uOc: { value: new THREE.Vector3() }, uNuv: { value: new THREE.Vector4(seed % 7, seed % 11, seed % 5, 0) }, uNuC: { value: new THREE.Vector3(1, 1, 1) }, uMo: { value: new THREE.Vector4() }, uRi: { value: new THREE.Vector3(1, 1, 0) } } }), nome);
    if (nome === 'Lua') mapaLua(mat.uniforms);
    const ehTerra = nome === 'Terra', seg = Cena.lite ? 72 : 96; // esfera lisa: o contorno do planeta não pode mostrar facetas
    if (Cena.ultra) { mat.blending = THREE.CustomBlending; mat.blendSrcAlpha = THREE.OneFactor; mat.blendDstAlpha = THREE.ZeroFactor; } // o alfa gravado é o da superfície (marca da água para traco.js)
    const mesh = new THREE.Mesh(new THREE.SphereGeometry(R, seg, Math.round(seg * .67)), mat); // a bola simples vale enquanto o chão não chega e quando o mundo é um ponto
    { const g = mesh.geometry, n = g.attributes.position.count; g.setAttribute('aA', new THREE.BufferAttribute(new Float32Array(n), 1)); const h = new Float32Array(n), q = new Float32Array(n * 3), P = g.attributes.position, terraG = (x, y, z) => Mundos.semVias(1000 / R, () => campo(x, y, z)); /* o globo tem um ponto a cada ~600 km: rua e aeroporto não entram na conta (levavam mais de 1 s para abrir o jogo) */ const c2 = new Float32Array(n * 2); g.setAttribute('aC', new THREE.BufferAttribute(c2, 2)); g.setAttribute('aBio', new THREE.BufferAttribute(new Uint8Array(n * 4), 4, true));
      for (let i = 0; i < n; i++) { q[i * 3 + 1] = 1; q[i * 3 + 2] = -1; if (S || ehTerra) { const x = P.getX(i) / R, y = P.getY(i) / R, z = P.getZ(i) / R, k = 1 / Math.hypot(x, y, z), c = S ? Mundos.campo(S, x * k, y * k, z * k) : terraG(x * k, y * k, z * k); h[i] = c.v; q[i * 3] = c.u; } }
      g.setAttribute('aH', new THREE.BufferAttribute(h, 1)); g.setAttribute('aQ', new THREE.BufferAttribute(q, 3)); }
    const rel = { S, R, L: nivelDe(R), liso: !S && !ehTerra, nivel: 2, d: 1e9 }; if (ehTerra) relT = rel; if (!rel.liso) mesh.userData.rel = rel; const solo = novoSolo(mesh, mat, rel); mundosV.push(mesh); if (!semAr && !rel.liso) { solo.nuvem = ehTerra ? 1 : (S.marcos ? .3 : .8) * Math.min(1, (fis.rho0 || 0) * 1.6); if (!ehTerra) { const c = new THREE.Color(atmoCor).lerp(new THREE.Color(1, 1, 1), .65); mat.uniforms.uNuC.value.set(c.r, c.g, c.b); } }
    const cm = Relat.shader(new THREE.ShaderMaterial({ vertexShader: VSA, fragmentShader: FSA, transparent: true, side: THREE.BackSide, blending: THREE.AdditiveBlending, depthWrite: false,
      uniforms: { uR: { value: R }, uAlt: { value: 0 }, uArT: { value: 1 }, uEspA: { value: 1 }, uCima: { value: new THREE.Vector3(0, 1, 0) }, uPx: { value: new THREE.Vector2(1, 1) }, uPj: { value: new THREE.Vector4(1, 1, 0, 0) }, uCor: { value: new THREE.Color(atmoCor || 0x4aa8ff) }, uSol: solU, uMt, uFo, uInt: { value: fis.rho0 > 0 ? Math.min(1.4, .6 + fis.rho0 * .5) : 0 }, uVis: { value: 1 }, uRel: { value: new THREE.Vector3() } } }), nome + ' atm');
    relCam(mesh, mat.uniforms.uRel); { const f = mesh.onBeforeRender; mesh.onBeforeRender = (a, b, c) => { f(a, b, c); mat.uniforms.uOg.value.set(0, 0, 0); mat.uniforms.uOm.value.set(0, 0, 0); mat.uniforms.uOc.value.set(0, 0, 0); mat.uniforms.uMo.value.set(0, 0, 1, 1); mat.uniforms.uRi.value.set(1, 1, 0); enxuto(a, mat); }; }
    if (semAr) { return { mesh, solU, S }; }
    const casca = new THREE.Mesh(new THREE.SphereGeometry(Math.max(R * 1.04, fis.atmoR * 1.08), Cena.lite ? 64 : 96, Cena.lite ? 40 : 64), cm) ; // bem maior que o topo visível: o contorno da malha cai onde o brilho já é zero
    casca.renderOrder = -1; casca.visible = fis.rho0 > 0;
    casca.onBeforeRender = (a, b, c) => vestirAr(casca, cm, R, fis, c, a);
    const nuvens = nome === 'Terra' ? nuvens3D(R, Cena.lite) : null;
    return { mesh, casca, fis, nuvens, solU, S };
  }
  // que capim cresce aqui (x, y, z medidos do centro da Terra): o dourado · v viçoso · g avermelhado. A mesma conta do chão, acima
  const ruido = (x, y, z) => { const i = Math.floor(x), j = Math.floor(y), k = Math.floor(z), s = t => t * t * (3 - 2 * t), f = s(x - i), g = s(y - j), h = s(z - k), c = q => { q = (q % 256 + 256) % 256; const X = i + q * (q * 113 + 37), Y = j + q * (q * 71 + 17), a = (u, v) => TAB[(Y + v & 255) * 256 + (X + u & 255)] / 255; return (a(0, 0) * (1 - f) + a(1, 0) * f) * (1 - g) + (a(0, 1) * (1 - f) + a(1, 1) * f) * g; }; return c(k) * (1 - h) + c(k + 1) * h; };
  const campina = (x, y, z) => { if (!TAB) return { o: 0, v: 0, g: 0 }; const n = (f, d) => ruido(x * f + d, y * f + d, z * f + d), s = Utils.suave, c3 = n(.027, 71), q = n(.008, 51) * .55 + n(.002, 63) * .3 + c3 * .15; return { o: s(.53, .63, q), v: s(-.46, -.36, -q), g: s(.58, .68, n(.005, 83) * .75 + c3 * .25) }; };
  const tinge = (c, k, m = 1) => { const mi = (a, b, t) => a + (b - a) * t, V = [.5, .78, .5], O = [.61, .52, .24], G = [.47, .32, .24]; return c.map((a, i) => mi(mi(mi(a, a * V[i], k.v * m), O[i], k.o * .78 * m), G[i], k.g * .62 * m)); };
  return { campina, tinge, relCam, uLua, uTem, uMol, uPi, molhar, uMt, uFo, uFuT, uFgT, FURACOES, uSol, uT, uHaze, uHazeK, uBrL, uNit, falta: () => deve, params, fisica, criar, alturaTerra, alturaMalha, campoTerra, recortar, cuidar, foco, trocar, uSbK: uSb.uSbK, garantir, simples, alturaDe, campoDe, aguaDe, fundoDe, solos, portoPerto, praias, portosPerto: Mundos.portosPerto, AMP, PISTAS, pavimento, agua, fundoMar, cidade, altoPredios };
})();
