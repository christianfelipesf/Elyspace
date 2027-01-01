'use strict';
/* ============================================================
   MÓDULO: Traço — raios traçados na placa de vídeo (só no ULTRA)
   O navegador não dá acesso ao ray tracing por hardware (RTX); aqui os raios andam pela profundidade da própria imagem:
     1) SOMBRA: de cada ponto sai um raio até o Sol; se bate em algo no caminho, fica na sombra (árvores, prédios, relevo, nave);
     2) LUZ INDIRETA por PATH TRACING: caminhos sorteados com até 3 rebates; o ruído some acumulando os quadros anteriores;
     3) REFLEXO NA ÁGUA: o raio reflete na superfície com ondas e traz de volta a costa, as árvores, as nuvens e o céu.
   Limite do método: só existe o que está na tela (algo fora do quadro não faz sombra nem aparece no reflexo).
   1 e 2 são feitos em meia resolução e suavizados respeitando as bordas; 3 em resolução cheia, só onde há água
   (planetas.js marca a água no canal alfa do alvo HDR).
   ============================================================ */
const Traco = (() => {
  const { ren } = Cena, ls = k => { try { return localStorage.getItem(k); } catch (_) { return null; } };
  const pode = !!Cena.ultra && !Cena.coarse && ren.capabilities.isWebGL2 && (ren.extensions.has('EXT_color_buffer_float') || ren.extensions.has('EXT_color_buffer_half_float'));
  if (!pode) return { pode: false, ligado: false, ligar() {}, amostrar() {}, quadro() { return false; }, soltar() {}, raio: () => 0, ar: () => 0 };
  let escolha = Cena.modo === 'opcional' ? String(Cena.op.tracado) : ls('elyRaios'), ligado = escolha !== '0', lento = 0, caiu = false; // escolha: null automático · '1' o jogador ligou (não desliga sozinho) · '0' desligou
  const opt = { minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, format: THREE.RGBAFormat, type: THREE.HalfFloatType, depthBuffer: false };
  const alvo = () => new THREE.WebGLRenderTarget(1, 1, opt);
  const rtL = alvo(), rtL2 = alvo(), rtS = alvo(), rtS2 = alvo(), rtF = alvo(), hL = [alvo(), alvo()], hS = [alvo(), alvo()], w0 = { x: 0, y: 0 };
  const U = { tC: { value: null }, tD: { value: null }, tL: { value: null }, tS: { value: null }, t: { value: null }, uD: { value: new THREE.Vector2() },
    uP: { value: new THREE.Vector4() }, uSol: { value: new THREE.Vector3() }, uCen: { value: new THREE.Vector3() }, uCl: { value: new THREE.Vector3() }, uRaio: { value: 0 }, uAr: { value: 0 }, uPx: { value: new THREE.Vector2() }, uT: { value: 0 }, uInv: { value: new THREE.Matrix3() },
    uChe: { get value() { return typeof Fenda === 'undefined' ? 1 : Fenda.chegou * Fenda.chegou * (3 - 2 * Fenda.chegou); } }, uQ: { value: 0 }, uSo: { value: 0 }, uA: { value: 1 }, tH: { value: null }, tZ: { value: null }, uAnt: { value: new THREE.Matrix4() }, uPA: { value: new THREE.Vector4() }, tV: { value: null }, tCb: { value: null }, uCb: { value: 0 }, uLg: { value: 1400 }, uPs: { value: 9 }, uMet: { value: 0 }, uSl: { value: 0 }, uVM: { value: new THREE.Matrix3() }, uLuz: { value: 1 }, uBr: { value: new THREE.Vector3(.2, .4, .75) }, uHaze: Planetas.uHaze, uHazeK: Planetas.uHazeK, ...Sombra.u, ...Movimento.u, ...Sondas.u };
  const VS = 'varying vec2 vUv;void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}';
  // uP: (1/P00, 1/P11, near, far). Tudo no espaço da câmera (olhando para -z)
  const BASE = `precision highp float;precision highp sampler2D;varying vec2 vUv;
uniform float uLg,uPs,uMet,uSl; // opções avançadas: alcance, passos por raio, metal, sombra das luzes
uniform samplerCube tCb;uniform float uCb;uniform mat3 uVM; // o ambiente em volta da nave (reflexo.js): cor do céu e do que está fora da tela
uniform sampler2D tSM,tSC;uniform mat4 uSM;uniform float uSmK,uSmT;uniform sampler2D tSL;uniform mat4 uSL;uniform float uSlK;
uniform sampler2D tC,tD;uniform vec4 uP;uniform vec3 uSol,uCen;uniform vec2 uPx;uniform float uRaio,uAr,uT,uQ,uSo;uniform mat3 uInv;uniform vec3 uCl;
float zD(vec2 u){float d=texture2D(tD,u).r;return uP.z/max(1.-d*(1.-uP.z/uP.w),uP.z*1e-6);} // o céu (d = 1) vira 1 milhão, sem dividir por zero
vec3 pos(vec2 u,float z){return vec3((u*2.-1.)*uP.xy*z,-z);}
vec2 cx(vec2 u){vec2 s=vec2(textureSize(tD,0));return (floor(u*s)+.5)/s;} // centro do pixel: a profundidade vale ali; lida fora do centro, o chão visto de raspão virava degraus e fazia faixas de sombra
vec3 P(vec2 u){u=cx(u);return pos(u,zD(u));}
vec2 tela(vec3 p){return p.xy/(-p.z*uP.xy)*.5+.5;}
bool fora(vec2 u){return u.x<0.||u.y<0.||u.x>1.||u.y>1.;}
float ru(vec2 p){return fract(52.9829189*fract(dot(p,vec2(.06711056,.00583715))));}
vec3 normalE(vec2 u,vec3 p,float l){vec2 e=uPx*l;vec3 a=P(u+vec2(e.x,0.))-p,b=p-P(u-vec2(e.x,0.)),c=P(u+vec2(0.,e.y))-p,d=p-P(u-vec2(0.,e.y));
 vec3 h=abs(a.z)<abs(b.z)?a:b,v=abs(c.z)<abs(d.z)?c:d;return normalize(cross(h,v));}
vec3 normal(vec2 u,vec3 p){return normalE(u,p,1.);} // l: a quantos pontos medir. De longe a profundidade é grosseira, e com vizinhos colados a inclinação vira ruído
bool acima(vec2 u,vec3 p,vec3 n){vec3 h=P(u)-p;return dot(h,n)>.03-p.z*mix(.009,.004,uAr)+length(h)*mix(.07,.045,uAr);} // o que foi atingido fica acima do plano deste ponto? (chão plano não faz sombra em si mesmo)
bool marcador(vec2 u){return texture2D(tC,u).a<.6;} // anel (alfa negativo): é um sinal do jogo, não um objeto do mundo; a borda suavizada também conta
float capim(vec2 u){return uRaio>0.?smoothstep(1.05,1.2,texture2D(tC,u).a)*(1.-step(1.5,texture2D(tC,u).a)):0.;} // grama (alfa 1.25): folha de costas para o Sol também tem de receber a sombra da árvore e da nave
float dia(vec3 p){return uRaio>0.?mix(1.,smoothstep(-.02,.14,dot(normalize(p-uCen),uSol)),uAr):1.;}
`;
  const mGi = new THREE.Matrix4();
  const mk = fs => new THREE.ShaderMaterial({ vertexShader: VS, fragmentShader: BASE + fs, uniforms: U, depthTest: false, depthWrite: false });
  // MODO LEVE (path tracing desligado, opção "Sombra nos cantos"): tudo continua, menos a luz que rebate; no lugar dela, só quanto do céu cada ponto enxerga. Sem isto o Ultra ficava chapado: a sombra só caía no chão, nunca em parede, telhado ou nave
  const leve = () => !ligado && !caiu && !!Cena.op.cantos;
  const LONGE = 'uLg'; // 1400, ou 4000 com a opção "Alcance"
  const mSombra = mk(`uniform float uLuz;void main(){float z=zD(vUv),LM=uSlK>0.?max(uLg,4200.):uLg;if(z>LM){gl_FragColor=vec4(1.);return;}
vec3 p=P(vUv),n=normalE(vUv,p,1.+floor(clamp(-p.z/220.,0.,4.)));z=-p.z;float ca=capim(vUv);if(ca>0.)n=normalize(mix(n,normalize(p-uCen),ca));if(uRaio>0.)n=normalize(mix(n,normalize(p-uCen),smoothstep(500.,1100.,z)*.98));/* de longe a inclinação medida na tela é ruído */float nl=dot(n,uSol),k=smoothstep(.01,.085,nl)*dia(p)*(1.-smoothstep(LM*.8,LM,z));
if(k<=0.){gl_FragColor=vec4(1.);return;}
vec3 o=p+n*(.012+z*.0022);float alc=clamp(z*1.3,5.,uLg*.186),np=uPs*4.,j=fract(ru(gl_FragCoord.xy)+uQ*.618034),j2=fract(ru(gl_FragCoord.yx+71.)+uQ*.7548777)*6.28318,luz=1.,ant=0.;
vec3 sx=normalize(cross(uSol,vec3(.31,.9,.3))),S=normalize(uSol+(sx*cos(j2)+cross(uSol,sx)*sin(j2))*sqrt(fract(j*7.3))*.022); // o Sol tem tamanho: borda da sombra macia ao longe
for(int i=0;i<60;i++){if(float(i)>=np||z>uLg)break;float f=(float(i)+j)/np,t=alc*f*f+z*.0015;vec3 q=o+S*t;if(q.z>-.6)break;vec2 u=tela(q);if(fora(u))break;
 float dz=-q.z-zD(u),passo=t-ant;ant=t;
 if(dz>z*.0012&&dz<passo*1.6+z*.012+.25&&acima(u,p,n)&&!marcador(u)){luz=smoothstep(.3,1.,f);break;}} // sombra mais fraca quanto mais longe está quem a faz
luz=mix(luz,1.,smoothstep(uLg*.5,uLg,z));float per=0.;
if(uSmK>0.){vec3 s=(uSM*vec4(p+n*(.07+z*.0012),1.)).xyz;float e=max(abs(s.x),abs(s.y)); // mapa de sombra (sombra.js): vale também para o que está fora da tela
 if(e<1.&&abs(s.z)<1.){per=1.-smoothstep(.8,.98,e);s=s*.5+.5;float q=0.;for(int i=0;i<6;i++){float r=sqrt((float(i)+j)/6.)*2.1*uSmT,w=float(i)*2.39996+j2;float dz=s.z-.00016-textureLod(tSM,s.xy+vec2(cos(w),sin(w))*r,0.).r;q+=dz<0.?1.:mix(.5,.3,uLuz)*(1.-smoothstep(.0002,mix(.0042,.0016,uLuz),dz));} // a menos de ~1,5 u de quem faz a sombra ela é mais fraca: a luz entra pela folhagem
  luz=min(luz,mix(1.,q/6.,per));}}
if(uSlK>0.&&per<1.){vec3 s=(uSL*vec4(p+n*(.7+z*.0003)+uSol*z*.0008,1.)).xyz;float e=max(abs(s.x),abs(s.y)); // mais longe: o mapa grande (cidade vista do alto)
 if(e<1.&&abs(s.z)<1.){s=s*.5+.5;float q=0.;for(int i=0;i<5;i++){float r=sqrt((float(i)+j)/5.)*1.2/float(textureSize(tSL,0).x),w=float(i)*2.39996+j2;q+=step(s.z-.00014,textureLod(tSL,s.xy+vec2(cos(w),sin(w))*r,0.).r);}
  luz=min(luz,mix(1.,q/5.,(1.-per)*(1.-smoothstep(.85,.98,e))));}}
gl_FragColor=vec4(mix(1.,luz,k));}`);
  // PATH TRACING: 2 caminhos por ponto, cada um com até 3 rebates em direções sorteadas (lei do cosseno). A cor do que o raio
  // acerta é a luz que aquilo devolve; a cada rebate a luz perde o que a superfície absorve. a = quanto do céu o ponto enxerga.
  const LUZ = `uniform sampler2D tS;float sem;float al(){sem=fract(sem*1.618034+.7548777);return fract(sin(sem*913.7+dot(gl_FragCoord.xy,vec2(12.9898,78.233))*.017)*43758.5453);}
void main(){float z=zD(vUv);if(z>${LONGE}){gl_FragColor=vec4(0.,0.,0.,1.);return;}
sem=fract(ru(gl_FragCoord.xy)+uQ*.618034);vec3 p0=P(vUv),n0=normal(vUv,p0),g=vec3(0.);float ceu=0.;
for(int c=0;c<2;c++){vec3 p=p0,n=n0,tr=vec3(1.);
 for(int r=0;r<3;r++){float an=6.28318*al(),x=al(),s=sqrt(x),R=clamp(-p.z*.2,1.,uLg*.043),j=al();
  vec3 a=normalize(abs(n.y)<.9?cross(n,vec3(0.,1.,0.)):cross(n,vec3(1.,0.,0.))),d=a*cos(an)*s+cross(n,a)*sin(an)*s+n*sqrt(1.-x),o=p+n*(.01-p.z*.002);bool bateu=false;float ate=R;
  for(int i=0;i<15;i++){if(float(i)>=uPs)break;float f=(float(i)+.3+.7*j)/uPs,t=R*f*f;vec3 q=o+d*t;if(q.z>-.6){ate=t;break;}vec2 u=tela(q);if(fora(u)){ate=t;break;}float zq=zD(u),dz=-q.z-zq;
   if(dz>-q.z*.0012&&dz<R*.4&&acima(u,p,n)&&!marcador(u)){vec3 k=min(max(texture2D(tC,u).rgb,vec3(0.)),vec3(4.));g+=tr*k*mix(vec3(.35,.38,.45),vec3(1.),texture2D(tS,u).r);tr*=k/max(.3,max(k.r,max(k.g,k.b)))*.8;p=P(u);n=normal(u,p);bateu=true;break;}}
  bool son=false;if(!bateu&&uVk*uVf>0.&&r<2){vec4 h=sondas(o,d,n,al(),ate);if(h.a>.5){g+=tr*h.rgb;son=true;}} // fora da tela: a luz guardada nos cubinhos (sondas.js)
  if(!bateu){if(r==0)ceu+=son?.4:1.;if(son)break;if(uCb>0.){vec3 a=textureLod(tCb,uVM*d,4.).rgb;g+=tr*max(mix(vec3(dot(a,vec3(.333))),a,1.7),0.)*.2*uCb;}break;}}} // não bateu em nada: traz a cor do céu, da serra ou do chão daquele lado
float fd=1.-smoothstep(uLg*.43,${LONGE},z);gl_FragColor=vec4(g*.5*fd,mix(1.,ceu*.5,fd));}`, mLuz = mk(Sondas.LE + LUZ), mCeu = mk(Sondas.LE + LUZ.replace('uVk*uVf>0.', 'false').replace('r<3', 'r<1').replace('g*.5*fd', 'vec3(0.)').replace('if(uCb>0.)', 'if(false)').replace('i<15', 'i<8').replace('>=uPs', '>=8.').replace(')/uPs', ')/8.'));
  // ACÚMULO: acha onde este ponto estava no quadro anterior (o planeta gira e a câmera anda) e mistura; se era outra coisa, recomeça
  const mAcum = mk(Movimento.GLSL + `uniform sampler2D t,tH,tZ;uniform mat4 uAnt;uniform vec4 uPA;uniform float uA;
void main(){vec4 n=texture2D(t,vUv);if(ruim(n))n=vec4(0.,0.,0.,1.);float z=zD(vUv);if(uSo>.5)n.g=min(z,3e4);if(uA>=1.||z>(uSo>.5&&uSlK>0.?max(uLg,4200.):uLg)){gl_FragColor=n;return;}
vec3 q=(uAnt*vec4(pos(vUv,z),1.)).xyz;vec2 u=q.xy/(-q.z*uPA.xy)*.5+.5;float ok=(q.z<-.5&&!fora(u)&&abs(texture2D(tZ,u).g+q.z)<-q.z*.03+.05)?1.:0.;
vec4 ve=vel(vUv);if(ve.a>.1){u=vUv+ve.xy;ok=ve.a>.9&&!fora(u)&&abs(texture2D(tZ,u).g-ve.z)<ve.z*.03+.1?1.:0.;}else if(ok<.5){u=vUv;ok=abs(texture2D(tZ,u).g-z)<z*.02?1.:0.;} // a nave acompanha a câmera: mesmo lugar da tela
vec4 an=texture2D(tH,u);gl_FragColor=ok>.5&&!ruim(an)?mix(an,n,uA):n;if(uSo>.5)gl_FragColor.g=min(z,3e4);}`);
  // desfoque que não atravessa bordas (compara a profundidade)
  const mBorra = mk(`uniform sampler2D t;uniform vec2 uD;void main(){float z=zD(vUv),l=uSo>.5?mix(1.,.2,smoothstep(80.,350.,z)):1.;vec4 s=texture2D(t,vUv);float w=1.; // sombra ao longe: desfoque curto, senão a de um prédio inteiro se dissolvia
for(int i=1;i<4;i++){for(int k=-1;k<2;k+=2){vec2 u=vUv+uD*l*float(i*k);float q=exp(-float(i*i)*.12)*max(0.,1.-abs(zD(u)-z)/(z*.02+.05));s+=texture2D(t,u)*q;w+=q;}}gl_FragColor=s/w;}`);
  const mFimFS = `uniform sampler2D tL,tS,tNv,tNz;uniform float uNuv,uPot,uLuz,uHazeK,uChe;uniform vec3 uHaze,uBr;uniform mat3 uVw;__DENS__
${Massa.GLSL}
__VIS__
__EMITE__
__ESPELHO__
${Nevoa.GLSL}${Ondas.pode ? Ondas.GLSL(false) : ''}float hs(vec3 p){p=fract(p*.3183099+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
float vn(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);
return mix(mix(mix(hs(i),hs(i+vec3(1,0,0)),f.x),mix(hs(i+vec3(0,1,0)),hs(i+vec3(1,1,0)),f.x),f.y),mix(mix(hs(i+vec3(0,0,1)),hs(i+vec3(1,0,1)),f.x),mix(hs(i+vec3(0,1,1)),hs(i+vec3(1,1,1)),f.x),f.y),f.z);}
// AR ENTRE A CÂMERA E O QUE ESTÁ LONGE: o azul se espalha antes do vermelho, então a serra distante azula e clareia aos poucos, e do lado do Sol a bruma esquenta
vec3 ar(vec3 c,vec3 p,float z){if(uLuz<=0.||uHazeK<=0.||uRaio<=0.||z>2e5)return c;vec3 d=normalize(p),up=normalize(-uCen);float m=max(dot(d,uSol),0.),es=dot(up,uSol),dia=smoothstep(-.12,.2,es);
 vec3 T=exp(-max(length(p)-60.,0.)*uHazeK*uBr*uLuz),cor=uHaze*mix(vec3(.88,.96,1.02),vec3(1.08,.98,.84),pow(m,3.)*(1.-.6*smoothstep(.3,.8,es)));return mix(c,c*T+cor*(1.-T),.35+.65*dia);}
float chuv(vec3 p){vec3 w=uVw*p;float y=dot(w,uMsA.xyz);vec3 h=w-uMsA.xyz*y;float s=max(length(h),1.),a=msA(h);return 1.-exp(-msT(a,s,y/s,msTp(a)).a);} // quanto da tempestade cobre este ponto. A serra lá no fundo ganhava o azul do ar por cima da chuva e brilhava no escuro
void luzes(){vec4 c0=limpa(tC,vUv);vec3 c=max(c0.rgb,vec3(0.));if(c0.a>1.5){gl_FragColor=vec4(c,1.);return;} /* esfera do portal (fenda.js): já é uma imagem pronta */ float z=zD(vUv);if(z>9000.){if(z<2e5){vec3 l=pos(vUv,z);c=mix(ar(c,l,z),c,uNuv>.5?naFrente(texture2D(tNz,vUv).rgb*uNvZ,texture2D(tNv,vUv).a,length(l)):0.);if(uMsB.w>0.)c=mix(c,max(c0.rgb,vec3(0.)),chuv(l));}gl_FragColor=vec4(nevoa(c,z,0.,0.),1.);return;}
float cob=uNuv>.5?naFrente(texture2D(tNz,vUv).rgb*uNvZ,texture2D(tNv,vUv).a,z*length(vec3((vUv*2.-1.)*uP.xy,1.))):0.; // nuvem na frente deste ponto: o sombreamento do que está atrás não a escurece
vec3 p=pos(vUv,z),on0=vec3(0.,1.,0.);vec3 base=c;float agua=uRaio>0.&&c0.a>.97?clamp((1.-c0.a)*50.,0.,1.):0.,vid=(c0.a>.6&&c0.a<.78?1.:0.)*(1.-smoothstep(500.,900.,z)),met=uMet>.5&&c0.a>.79&&c0.a<.93?1.-smoothstep(400.,800.,z):0.;
if(agua>0.){float mi=1.,ma=0.;for(int i=0;i<4;i++){float a=texture2D(tC,vUv+(i<2?vec2(float(i)*2.-1.,0.):vec2(0.,float(i)*2.-5.))*uPx).a;mi=min(mi,a);ma=max(ma,a);}if(mi<.965&&ma>.9995)agua=0.;} // borda de metal ou vidro na frente do chão: a suavização mistura .9 com 1 e caía na faixa da água (contorno pontilhado, com reflexo de céu)
// alfa: 1 a .98 = água · .9 = metal com reflexo próprio (reflexo.js) · .82 = chapa (pista.js) · .7 = vidro (paisagem.js, pista.js)
if(agua<.98){ // meia resolução -> cheia: 4 vizinhos, pesando só os da mesma superfície
 vec4 L=vec4(0.);float S=0.,w=0.;for(int i=0;i<4;i++){vec2 u=vUv+(vec2(float(i&1),float(i>>1))*2.-1.)*uPx;float q=1e-4+max(0.,1.-abs(zD(u)-z)/(z*.02+.05));L+=texture2D(tL,u)*q;S+=texture2D(tS,u).r*q;w+=q;}
 L/=w;S/=w;
 if(z<90.&&uSo<2.){vec3 m=normal(vUv,p);float ca=capim(vUv);if(ca>0.)m=normalize(mix(m,normalize(p-uCen),ca));float q=smoothstep(.03,.2,dot(m,uSol))*dia(p)*(1.-smoothstep(45.,90.,z)); // SOMBRA DE CONTATO: raio curto em resolução cheia (rodas, pedras, pé da grama)
  if(q>0.){float cp=clamp(z*.045,.22,1.5),j=ru(gl_FragCoord.xy);vec3 o=p+m*(.008+z*.0011);for(int i=0;i<12;i++){float f=(float(i)+j)/12.;vec3 e=o+uSol*cp*f*f;vec2 u=tela(e);if(fora(u))break;float d=-e.z-zD(u);if(d>.004+z*.0009&&d<cp*.35&&!marcador(u)){S=min(S,mix(1.,.42+.58*f,q*smoothstep(.1,.4,dot(normalize(p-uCen),uSol)+1.-uAr)));break;}}}}
 float br=1.-smoothstep(.9,1.6,max(c.r,max(c.g,c.b))),k=(1.-agua)*br; // chamas e luzes não escurecem
 if(uNuv>.5){float r=altN(p/uNvE),m=dot(normalize(p-uCen),uSol);if(m>.05&&r<60.){float t=(100.-r)/max(m,.25);float s=dens(p/uNvE+uSol*t,false)*.8+dens(p/uNvE+uSol*(t+190./max(m,.25)),false)*.6;c*=mix(vec3(1.),vec3(.4,.435,.51),smoothstep(.04,.75,s)*smoothstep(.05,.2,m)*max(k,br*.6)*exp(-z*.00022)*(1.-cob));}} // sombra das nuvens no chão
 vec3 alb=c/max(.25,max(c.r,max(c.g,c.b)));
 vec3 esc=mix(vec3(.16,.17,.2),vec3(.35,.38,.45),uAr); // com ar, a sombra ainda recebe a luz azul do céu; no vácuo é quase preta
 vec3 tn=vec3(0.);if(uSmK>0.&&S<.99){vec3 s=(uSM*vec4(p,1.)).xyz;tn=texture2D(tSC,s.xy*.5+.5).rgb*(1.-smoothstep(.8,.98,max(abs(s.x),abs(s.y))))*(1.-S)*k*smoothstep(.02,.25,dot(normalize(p-uCen),uSol)+1.-uAr);} // luz que atravessou folha ou cristal pinta a sombra
 {float bx=1.-smoothstep(.08,.35,dot(normalize(p-uCen),uSol));esc=mix(esc,vec3(.58,.57,.61),uAr*bx);esc*=mix(1.,mix(.62,1.1,bx),uAr*smoothstep(120.,500.,z));} /* Sol baixo: o céu claro enche a sombra; sem isto ela virava mancha azul-escura ao longe */ // a bruma do dia já clareia o que está longe: sem isto a sombra da cidade sumia nela
 if(uRaio>0.)esc=mix(esc,esc*vec3(1.05,.985,1.03),uAr*(1.-smoothstep(.05,.4,dot(normalize(p-uCen),uSol)))); // Sol baixo: um toque frio na sombra. Era violeta de verdade (1.25,.92,1.15), e com o reforço de cor do final o asfalto ficava roxo
 tn*=mix(c,vec3(dot(c,vec3(.333))),.65);c*=mix(vec3(1.),esc,(1.-S)*k);c+=tn*1.5;c*=mix(1.,L.a,.75*k)*mix(1.,uPot,S*k)*(1.-.13*uCb*k);if(uLuz>0.&&z<260.){vec3 m=normal(vUv,p);float oc=0.,r0=clamp(z*.05,.35,5.),j=ru(gl_FragCoord.xy)*6.283; // CANTOS E ENCONTROS: 10 pontos em volta, bem perto. Debaixo da nave, pé de pedra, árvore e parede
  for(int i=0;i<10;i++){float f=(float(i)+.5)/10.,a=j+float(i)*2.39996;vec3 v=P(vUv+vec2(cos(a),sin(a))*r0*sqrt(f)/(z*uP.xy)*.5)-p;float d=length(v);oc+=max(dot(v,m)/max(d,1e-3)-.12,0.)*(1.-smoothstep(r0*.6,r0*1.5,d));}
  c*=mix(vec3(1.),vec3(.4,.43,.5),clamp(oc*.2,0.,1.)*k*uLuz*(1.-smoothstep(150.,260.,z)));}
 vec3 gi=max(mix(vec3(dot(L.rgb,vec3(.333))),L.rgb,1.15),0.)*alb*.62*k;c+=gi/(1.+.9*max(gi.r,max(gi.g,gi.b))); /* a cor do que está em volta tinge o vizinho, com teto: o chão ao lado de um carro vermelho acendia como néon */c=mix(c,base,smoothstep(4500.,8800.,z));} // some aos poucos: cortado de uma vez a 9000 u, deixava um risco reto no chão
if(agua>.02){vec3 V=normalize(p),up=normalize(p-uCen),M=uInv*p+uCl;float pe=1.-smoothstep(150.,1600.,z),tw=uT*.9;
 vec3 on;${Ondas.pode ? 'if(uOn.w>0.){float ef;on=-ondas(M,normalize(uInv*up),log2(max(z*uP.y*uPx.y*2.*128./sqrt(max(dot(-V,up),.04)),1e-4)),vec3(.05,.09,.08)*uOn.w,ef).xyz;pe=1.-smoothstep(3000.,9000.,z);}else' : ''} on=(vec3(vn(M*.13+tw*.5),vn(M*.13+17.-tw*.4),vn(M*.13+31.+tw*.3))-.5)*.05+(vec3(vn(M*.6+tw),vn(M*.6+13.-tw),vn(M*.6+29.+tw))-.5)*.035*(1.-smoothstep(40.,500.,z));
 vec3 n=normalize(up+on*pe*uInv);on0=n;float nv=max(dot(-V,n),0.);vec3 d=reflect(V,n);if(dot(d,up)<.015)d=normalize(d+up*(.015-dot(d,up)));
 vec3 o=p+up*(.05+z*.002),cor=vec3(0.);float ok=0.,t=z*.004+.3,ant=0.,j=ru(gl_FragCoord.xy);t*=1.+j*.3;
 for(int i=0;i<56;i++){vec3 q=o+d*t;if(q.z>-1.)break;vec2 u=tela(q);if(fora(u))break;float dz=-q.z-zD(u);
  if(dz>0.){if(dz<(t-ant)*1.8+z*.01){float x=ant,y=t;for(int k=0;k<5;k++){float m=(x+y)*.5;vec3 e=o+d*m;if(-e.z-zD(tela(e))>0.)y=m;else x=m;}
    vec3 e=o+d*y;u=tela(e);if(abs(-e.z-zD(u))<.35+y*.012&&!marcador(u)){vec2 b=smoothstep(vec2(0.),vec2(.08),min(u,1.-u));cor=min(texture2D(tC,u).rgb,vec3(4.));ok=b.x*b.y;break;}} // tem de encostar: passar atrás de algo fino (anel, nave) não é reflexo dele
   }
  ant=t;t*=1.13;}
 if(ok==0.&&d.z<-.05){vec2 u=tela(d*1e4);for(int k=1;k<9&&marcador(u);k++)u.x+=(k%2==0?1.:-1.)*float(k)*.014;if(!fora(u)&&zD(u)>9000.){vec2 b=smoothstep(vec2(0.),vec2(.1),min(u,1.-u));cor=min(texture2D(tC,u).rgb,vec3(4.));ok=b.x*b.y;b=smoothstep(vec2(0.),vec2(.05,.4),min(u,1.-u));ok=b.x*b.y;}} // nada no caminho: o céu daquela direção (perto do alto da tela passa aos poucos para o ambiente: cortava num risco no meio do mar)
 if(uEs>0.){vec4 e=espelho(p,d,z);float s=e.a+(1.-e.a)*ok;if(s>0.)cor=(e.rgb*e.a+cor*(1.-e.a)*ok)/s;ok=s;} // reflexo plano (espelho.js): também o que está fora da tela
 float fr=.06+.94*pow(1.-nv,3.5);if(uCb>0.&&ok<1.){cor=mix(min(textureLod(tCb,uVM*d,1.5).rgb,vec3(1.6)),cor,ok);ok=mix(.9,1.,ok);} // o reflexo que sai da tela continua, com o ambiente
 c=mix(c,cor,ok*fr*agua*.85*exp(-z*.00035));
 float es=dot(up,uSol);if(uAr>0.&&es>-.02){ // CAMINHO DO SOL: cada onda é um espelhinho torto; os que estão no ângulo certo acendem. Largo e contínuo ao longe, faíscas perto
  vec3 H=normalize(uSol-V);float hu=max(dot(H,up),.05),tg=(1.-hu*hu)/(hu*hu),br=exp(-tg*42.)*.5;
  vec3 r2=(vec3(vn(M*1.7+tw*1.9),vn(M*1.7+19.-tw*1.6),vn(M*1.7+37.+tw*2.2))-.5)*.42*uInv;float fa=pow(max(dot(normalize(up+r2),H),0.),420.)*(1.-smoothstep(120.,700.,z));br+=fa*1.6*exp(-tg*14.);
  if(br>.004){float so=texture2D(tS,vUv).r;if(uNuv>.5){float r=altN(p/uNvE),t=(100.-r)/max(es,.12);so*=1.-.85*smoothstep(.04,.7,dens(p/uNvE+uSol*t,false));}
   c+=mix(vec3(1.,.5,.2),vec3(1.,.94,.84),smoothstep(.03,.4,es))*br*so*smoothstep(-.02,.06,es)*(.35+.65*pow(1.-max(dot(H,-V),0.),2.))*agua*uPot*3.*exp(-z*.00012);}}}
if(vid+met>.02){vec3 q0=P(vUv),V=normalize(q0),n=normal(vUv,q0);if(met>0.){vec3 s=n;for(int i=0;i<4;i++){vec2 u=vUv+(vec2(float(i&1),float(i>>1))*2.-1.)*uPx*3.;vec3 e=P(u);if(abs(e.z-q0.z)<.03*z){vec3 m=normal(u,e);if(dot(m,n)>.6)s+=m;}}n=normalize(s);} // chapa curva: a média das faces vizinhas esconde as quinas
 bool me=met>0.;vec3 d=reflect(V,n),o=q0+n*(me?.006+z*.0012:.03+z*.002),cor=vec3(0.);float nv=max(dot(-V,n),0.),ok=0.,t=me?.02+z*.003:z*.004+.35,ant=0.;if(me){float a=ru(gl_FragCoord.xy+uQ*5.588)*6.283,q=sqrt(fract(ru(gl_FragCoord.yx+31.)+uQ*.618034))*(c0.a<.86?.13:.035); /* chapa pintada é mais áspera que metal polido */vec3 x=normalize(cross(d,abs(d.y)<.9?vec3(0.,1.,0.):vec3(1.,0.,0.)));d=normalize(d+(x*cos(a)+cross(d,x)*sin(a))*q);if(dot(d,n)<.01)d=normalize(d+n*(.01-dot(d,n)));t*=.8+.4*ru(gl_FragCoord.yx+uQ*3.1);} // metal: um raio sorteado por quadro dentro do lóbulo do brilho; os quadros se somam (mTempo) e o reflexo embaça com a distância
 // VIDRO: o raio procura na tela o que está em frente
 for(int i=0;i<56;i++){if(i>39&&!me)break;vec3 q=o+d*t;if(q.z>-1.)break;vec2 u=tela(q);if(fora(u))break;float dz=-q.z-zD(u);
  if(dz>0.){if(dz<(t-ant)*2.4+z*.02&&!marcador(u)){float x=ant,y=t;for(int k=0;k<4;k++){float m=(x+y)*.5;vec3 e=o+d*m;if(-e.z-zD(tela(e))>0.)y=m;else x=m;}vec3 e2=o+d*y;vec2 u2=tela(e2),b=smoothstep(vec2(0.),vec2(.08),min(u2,1.-u2));if(me&&(abs(-e2.z-zD(u2))>.012+y*.03+z*.002||dot(normal(u2,P(u2)),d)>.15)){ant=t;t*=1.16;continue;} /* tem de ENCOSTAR, e pelo lado que se vê: passar por trás do pássaro ou da cauda deixava cópias soltas e serrilhadas na asa */ if(!marcador(u2)){cor=min(texture2D(tC,u2).rgb,vec3(4.));ok=b.x*b.y;
   if(met>0.){vec2 r=(.05+.16*y)/(max(-(o+d*y).z,1.)*uP.xy)*.5;cor=min(cor,vec3(.7));float g=ru(gl_FragCoord.xy)*6.283;for(int k=0;k<10;k++){float a=g+float(k)*2.4;cor+=min(texture2D(tC,clamp(u2+vec2(cos(a),sin(a))*r*sqrt((float(k)+.5)/10.),0.,1.)).rgb,vec3(.7));}cor/=11.;} // metal pintado: reflexo embaçado, mais quanto mais longe
  }break;}}
  ant=t;t*=1.16;}
 if(met>0.){float mx=max(base.r,max(base.g,base.b)),am=uCb>0.&&c0.a<.86?.7:0.;vec3 tom=mix(vec3(1.),base/max(mx,.03),.6);if(am>0.)cor=mix(min(textureLod(tCb,uVM*d,4.5).rgb,vec3(1.6)),cor,ok);c=mix(c,cor*tom,max(ok,am)*met*(c0.a<.86?.09+.5*pow(1.-nv,4.):.2+.6*pow(1.-nv,3.))*(1.-smoothstep(.9,1.8,mx)));}
 else{float amb=uCb>0.?.75:0.;if(uCb>0.)cor=mix(textureLod(tCb,uVM*d,1.).rgb,cor,ok);c=mix(c,cor,max(ok,amb)*vid*(.24+.7*pow(1.-nv,3.5))*(1.-smoothstep(.9,1.8,max(base.r,max(base.g,base.b)))));}} // janela acesa continua acesa
if(uEn+uEm+uPq>0.&&z<1400.&&c0.a>-.1){float m=max(base.r,max(base.g,base.b));vec3 e=emite(p,agua>.5?normalize(p-uCen):normal(vUv,P(vUv)),agua,on0);
 c+=e*mix(mix(vec3(.3),base/max(m,.02),.65)*clamp(m*2.5+.25,.25,.9),vec3(1.),agua)*(1.-smoothstep(.9,1.6,m));}
if(uMsB.w>0.)cob=1.-(1.-cob)*(1.-chuv(p)); // a chuva na frente do ponto já veio pintada com ele: sombra, rebote e bruma são do chão, não dela. Por cima, o chão da tempestade ficava azul
gl_FragColor=vec4(nevoa(mix(ar(c,p,z),base,cob),z,cob,c0.a<.6?1.:0.),1.);}
void main(){luzes();if(uChe<1.){vec4 c=limpa(tC,vUv);if(c.a<=1.5)gl_FragColor.rgb=mix(gl_FragColor.rgb,max(c.rgb,vec3(0.)),(1.-uChe)*smoothstep(30.,60.,zD(vUv)));}} // acabou de sair de um portal: a vista era a da esfera, sem estas luzes; elas entram aos poucos (menos na nave)
`;
  // ESTABILIZAÇÃO NO TEMPO: junta o quadro com os anteriores, cada ponto procurado onde estava. A cor antiga só vale dentro do que os vizinhos
  // mostram agora, então nada deixa rastro; folhas, fios e bordas distantes param de cintilar. Sem sacudir a câmera (a imagem nunca treme).
  const mTempo = mk(Movimento.GLSL + `uniform sampler2D t,tV;uniform mat4 uAnt;uniform vec4 uPA;uniform float uA;
vec3 hist(vec2 u){vec2 s=vec2(textureSize(tV,0)),p=u*s-.5,f=fract(p),i=floor(p)+.5,w0=f*(-.5+f*(1.-.5*f)),w1=1.+f*f*(-2.5+1.5*f),w2=f*(.5+f*(2.-1.5*f)),w3=f*f*(-.5+.5*f),w=w1+w2,a=(i-1.)/s,b=(i+w2/w)/s,c=(i+2.)/s; // cúbica: não borra ao andar
return (texture2D(tV,vec2(b.x,a.y)).rgb*w.x*w0.y+texture2D(tV,vec2(a.x,b.y)).rgb*w0.x*w.y+texture2D(tV,b).rgb*w.x*w.y+texture2D(tV,vec2(c.x,b.y)).rgb*w3.x*w.y+texture2D(tV,vec2(b.x,c.y)).rgb*w.x*w3.y)/(w.x*w0.y+w0.x*w.y+w.x*w.y+w3.x*w.y+w.x*w3.y);}
void main(){vec3 n=limpa(t,vUv).rgb;float z=zD(vUv),zg=min(z,6e4);if(uA>=1.){gl_FragColor=vec4(n,zg);return;}
vec3 q=(uAnt*vec4(pos(vUv,z),1.)).xyz;vec2 u=q.xy/(-q.z*uPA.xy)*.5+.5;float a=uA,ok=0.;
if(q.z<-.5&&!fora(u)){float h=texture2D(tV,u).a;ok=z>5e4?step(5e4,h):step(abs(h+q.z),-q.z*.04+.06);}
vec4 ve=vel(vUv);if(ve.a>.1){u=vUv+ve.xy;ok=ve.a>.9&&!fora(u)?step(abs(texture2D(tV,u).a-ve.z),ve.z*.03+.1):0.;} /* o que se mexe: procura onde ELE estava (movimento.js) */ else if(ok<.5){u=vUv;ok=step(abs(texture2D(tV,u).a-zg),zg*.012+.01);a=max(a,.4);} // a nave acompanha a câmera
if(ok<.5){gl_FragColor=vec4(n,zg);return;}
vec3 m=vec3(0.),d=vec3(0.);for(int y=-1;y<2;y++)for(int x=-1;x<2;x++){vec3 c=min(texture2D(t,vUv+vec2(x,y)*uPx).rgb,vec3(8.));m+=c;d+=c*c;}m/=9.;d=sqrt(max(d/9.-m*m,0.));
float v=length((u-vUv)/uPx);a=mix(a,.45,smoothstep(6.,60.,v));vec3 h=clamp(max(hist(u),vec3(0.)),m-d*1.1,m+d*1.1);
float wn=a/(1.+max(n.r,max(n.g,n.b))),wh=(1.-a)/(1.+max(h.r,max(h.g,h.b)));gl_FragColor=vec4((n*wn+h*wh)/(wn+wh),zg);if(ruim(gl_FragColor))gl_FragColor=vec4(n,zg);}`), hT = [alvo(), alvo()]; let vT = 0, tVale = false;
  let mFim = null; // montado no primeiro uso: precisa do ruído das nuvens (nuvens.js vem depois)
  const qCl = new THREE.Quaternion();
  const montar = () => { Object.assign(U, Massa.u, Nevoa.u, Ondas.u, { uVw: { value: new THREE.Matrix3() } }, Emissao.u, Espelho.u, Orografia.u, Esteira.vista, { tN: Nuvens.u.tN, uCob: Nuvens.u.uCob, uSu: Nuvens.u.uSu, uNub: Nuvens.u.uNub, uVen: Nuvens.u.uVen, uGi: Nuvens.u.uGi, uCs: Nuvens.u.uCs, uPl: Nuvens.u.uPl, uHc: Nuvens.u.uHc, uNvE: Nuvens.u.uNvE, uNvZ: Nuvens.u.uNvE, tNv: Nuvens.imagem, tNz: Nuvens.fundo, uNuv: { value: 0 }, uPot: { value: 1 } }); mFim = mk(mFimFS.replace('__DENS__', Nuvens.DENS).replace('__VIS__', Nuvens.VIS).replace('__EMITE__', Emissao.GLSL).replace('__ESPELHO__', Espelho.GLSL)); };
  const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), mSombra); quad.frustumCulled = false;
  const cq = new THREE.Scene(); cq.add(quad); const camQ = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1), m4 = new THREE.Matrix4();
  const passo = (m, a) => { quad.material = m; ren.setRenderTarget(a); ren.render(cq, camQ); };
  // de (acúmulo) -> a, desfocado em duas voltas (a segunda mais larga); b é auxiliar
  const borrar = (de, a, b, w, h) => { for (let k = 1; k < 3; k++) { U.t.value = (k === 1 ? de : a).texture; U.uD.value.set(k / w, 0); passo(mBorra, b); U.t.value = b.texture; U.uD.value.set(0, k / h); passo(mBorra, a); } };
  const acum = (novo, h, alfa, so) => { U.t.value = novo.texture; U.tH.value = h[vez].texture; U.tZ.value = hS[vez].texture; U.uA.value = alfa; U.uSo.value = so; passo(mAcum, h[1 - vez]); };
  const mReproj = new THREE.Matrix4(), pReproj = new THREE.Vector4(), mAntes = new THREE.Matrix4(), mAgora = new THREE.Matrix4(); let vez = 0, valido = false, quemAntes = null, amostras = 1;
  const mundo = { mesh: null, R: 0, ar: 0 };
  // cor e profundidade da cena -> textura pronta (ou a própria cor, quando não se aplica: na dobra ou perto da luz a imagem é deformada)
  function passar(rt, cam) {
    const corpo = mundo.parado ? null : mundo.mesh; // na dobra a imagem do planeta é deformada: ficam só a nave, as sombras dela e as luzes
    const w = rt.width, h = rt.height, hw = Math.max(1, w >> 1), hh = Math.max(1, h >> 1), e = cam.projectionMatrix.elements;
    if (w !== w0.x || h !== w0.y) { w0.x = w; w0.y = h; valido = false; for (const r of [rtL, rtL2, rtS, rtS2, ...hL, ...hS]) r.setSize(hw, hh); rtF.setSize(w, h); if (amostras === 1) for (const r of hT) r.setSize(w, h); tVale = false; }
    U.tC.value = rt.texture; U.tD.value = rt.depthTexture; U.uP.value.set(1 / e[0], 1 / e[5], cam.near, cam.far); U.uPx.value.set(1 / w, 1 / h); U.uT.value = (performance.now() * .001) % 3600;
    Relat.aberrar(U.uSol.value.copy(Astros.atual.pos), cam.position).sub(cam.position).normalize(); Sombra.passar(cam, U.uSol.value, corpo && mundo.mesh.position, corpo && cam.position.distanceTo(mundo.mesh.position) - mundo.R < 420); if (corpo) Sombra.longe(cam, U.uSol.value, mundo.mesh.position, cam.position.distanceTo(mundo.mesh.position) - mundo.R); else Sombra.u.uSlK.value = 0; U.uSol.value.transformDirection(cam.matrixWorldInverse);
    if (corpo) { U.uCen.value.copy(mundo.mesh.position).applyMatrix4(cam.matrixWorldInverse); U.uInv.value.setFromMatrix4(m4.multiplyMatrices(cam.matrixWorldInverse, mundo.mesh.matrixWorld)).transpose(); U.uCl.value.copy(cam.position).sub(mundo.mesh.position).applyQuaternion(qCl.copy(mundo.mesh.quaternion).invert()); const l = U.uCl.value; for (const e of ['x', 'y', 'z']) l[e] %= 2000; }
    { const o = Cena.op; U.uLg.value = o.alcance && ligado ? 4000 : 1400; U.uPs.value = o.alcance && ligado ? 15 : 9; U.uMet.value = o.metal && ligado ? 1 : 0; U.uSl.value = o.sombraLuz && ligado ? 1 : 0; }
    { const cb = Reflexo.cubo; U.tCb.value = cb; U.uCb.value = cb && corpo ? 1 : 0; U.uVM.value.setFromMatrix4(mGi.multiplyMatrices(Reflexo.giro, cam.matrixWorld)); }
    U.uRaio.value = corpo ? mundo.R : 0; U.uAr.value = mundo.ar;
    // ponto na câmera de agora -> preso ao planeta -> câmera do quadro anterior
    mAgora.copy(cam.matrixWorldInverse); if (corpo) mAgora.multiply(corpo.matrixWorld);
    if (quemAntes !== corpo) valido = false; quemAntes = corpo;
    U.uAnt.value.copy(mAgora).invert().premultiply(mAntes); mAntes.copy(mAgora); mReproj.copy(U.uAnt.value); pReproj.copy(U.uPA.value); const segue = valido; if (amostras === 1 && corpo) Movimento.passar(cam, rt.depthTexture, w, h, mReproj, U.uP.value, pReproj, segue); else Movimento.u.uVe.value = 0;
    for (let k = 0; k < amostras; k++) { if (k) U.uAnt.value.identity();
      U.uQ.value = (U.uQ.value + 1) % 1024; passo(mSombra, rtS); U.tS.value = rtS.texture; if (ligado && !k) Sondas.gravar(cam, corpo, mk, passo); passo(ligado ? mLuz : mCeu, rtL);
      acum(rtL, hL, valido ? (k ? 1 / (k + 1) : .09) : 1, 0); acum(rtS, hS, valido ? (k ? 1 / (k + 1) : .16) : 1, 1); vez = 1 - vez; valido = true; U.uPA.value.copy(U.uP.value); }
    borrar(hS[vez], rtS, rtS2, hw, hh); U.uSo.value = 0; borrar(hL[vez], rtL, rtL2, hw, hh); U.uSo.value = 1;
    if (!mFim) montar(); U.uVw.value.setFromMatrix4(cam.matrixWorld); Nevoa.vista(cam, corpo && corpo === Espaco.terra ? corpo.position : null, amostras > 1 ? 48 : 20); U.uPot.value = Utils.clamp(Astros.atual.pot, .72, 1.6); Emissao.juntar(cam, corpo, mundo.ar); U.uNuv.value = Nuvens.ativa && corpo ? 1 : 0; U.tL.value = rtL.texture; U.tS.value = rtS.texture; passo(mFim, rtF);
    if (amostras > 1 || !corpo && mundo.parado) { tVale = false; return rtF.texture; } // foto: já tem muitas amostras · dobra: a imagem é deformada, não há o que procurar
    U.uAnt.value.copy(mReproj); U.uPA.value.copy(pReproj); U.t.value = rtF.texture; U.tV.value = hT[vT].texture; U.uA.value = tVale && segue ? .14 : 1; vT = 1 - vT; passo(mTempo, hT[vT]); tVale = true; U.uPA.value.copy(U.uP.value); return hT[vT].texture;
  }
  const soltar = () => { for (const r of [rtL, rtL2, rtS, rtS2, rtF, ...hL, ...hS, ...hT]) r.dispose(); w0.x = 0; Movimento.soltar(); Sombra.soltar(); Sondas.soltar(); };
  return {
    pode: true, u: U, mundoNormal: () => !mundo.parado, passar, amostrar(n) { amostras = n; if (n > 1) valido = false; }, // foto: várias amostras de uma vez, sem depender dos quadros anteriores
    soltar, get ligado() { return ligado; }, get ativo() { return ligado || leve(); }, corpo: () => mundo.parado ? undefined : mundo.mesh, raio: () => mundo.R, ar: () => mundo.ar,
    // mundo mais próximo (centro da água e direção do dia), ar 0..1, parado: dobra ou velocidade relativística
    onde(mesh, R, ar, parado) { mundo.mesh = mesh; mundo.R = R; mundo.ar = ar; mundo.parado = parado; },
    ligar(v) { ligado = v; lento = 0; caiu = false; escolha = v ? '1' : '0'; if (!v) soltar(); },
    testar(v) { const a = ligado; ligado = v; return () => { ligado = a; }; },
    // automático: mais de 21 ms por quadro durante 2,5 s → desliga nesta partida (true = acabou de desligar)
    quadro(dt, ms) { if (leve() && Cena.modo !== 'opcional' && !Debug.testando) { lento = ms > 34 ? lento + dt : Math.max(0, lento - dt * 2); if (lento > 5) { lento = 0; if (!Sombra.aliviar()) { caiu = true; soltar(); } } return false; } if (!ligado || escolha === '1' || Cena.modo === 'opcional' || Debug.testando) return false; lento = ms > 21 ? lento + dt : Math.max(0, lento - dt * 2); if (lento < 2.5) return false; lento = 0; if (Sombra.aliviar()) return false; /* primeiro sai o mapa de sombra; se ainda pesar, o resto */ ligado = false; soltar(); return true; },
  };
})();
