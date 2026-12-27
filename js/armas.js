'use strict';
/* ============================================================
   MÓDULO: Armas — destruir corpos celestes (tecla 3)
   NOVA: dois lasers saem das asas, racham a crosta e o corpo explode (bola de fogo, onda de choque, pedaços quentes que esfriam e ficam flutuando).
   COLAPSO: uma esfera pequena voa piscando e afunda no corpo, que cai para dentro de si mesmo (queda livre real), engolido por um ponto no próprio centro, até sumir.
   Com massa de sobra (estrelas e gigantes) fica um BURACO NEGRO (sombra de ~1 raio do corpo de largura; o mesmo modelo do Abismo, discos.js), com disco e luz curvada, que puxa e engole a nave.
   Mundos rochosos e luas viram só um PONTO INSTÁVEL: treme, evapora cada vez mais rápido (radiação Hawking: quanto menor, mais quente) e se desintegra num estouro.
   SEMENTE: o contrário das outras duas. Junta os destroços que houver por perto (ou a poeira do espaço) e faz nascer um mundo novo.
   Consequências: sem a estrela, a luz acaba (à velocidade da luz: longe dela a notícia demora), os planetas saem em linha reta
   e a Terra congela; sem o planeta, as luas se soltam. Fica tudo no save.
   Quem muda os corpos do JOGO (listas, radar, gravidade) é game.js, pelos avisos de ligar(). Sem corpos atingidos, custo zero.
   ============================================================ */
const Armas = (() => {
  const { scene, ultra, cru, lite } = Cena, L = Config.camLonge * .8, V = (x, y, z) => new THREE.Vector3(x, y, z);
  // Na escala real a luz leva 8 min do Sol à Terra e a frente levaria 12: quem estourava o Sol não via nada acontecer. Aqui, e só aqui, o tempo da catástrofe corre
  // mais rápido: as proporções são as mesmas (a frente a 70% da luz), mas a notícia chega à Terra em 45 s e a frente em ~1 min.
  const C = Espaco.DSOL / 45, VF = C * .7;
  const GIGANTE = 48000 * Config.K; // raio (3,3 Terras) a partir do qual o mundo é gigante: aguenta a frente e tem massa para virar buraco negro. Era 8000 quando a Terra tinha 2400
  const BOOM = 2.6, QUEDA = 15, RH = .3; // RH: raio do buraco negro que fica, em raios do corpo · s: rachar até explodir · queda para dentro
  const VIDA = 15, RI = .17; // ponto instável: s até se desintegrar e raio, em raios do corpo
  const instavel = r => !r.astro && r.R0 < GIGANTE && !(r.tipo === 'planeta' && r.pl.tipo === 'gas' && r.sis !== Cosmos.sistemas[0]); // sem massa para segurar o buraco negro aberto (Vênus só é 'gas' por causa das nuvens)
  const estouro = r => !r.modo ? BOOM : r.inst ? QUEDA + VIDA : Infinity; // quando (desde o impacto) sai a onda de choque
  const vivo = x => Math.cbrt(clamp(1 - x / VIDA, 0, 1)); // tamanho do ponto que evapora
  const NP = ultra ? 900 : lite ? 200 : 420, NC = 70, NG = ultra ? 4200 : lite ? 600 : 1600;
  const clamp = Utils.clamp, suave = Utils.suave, alvos = [], porNome = {}, regs = [];
  let rel = 0, av = {}, tempoSemSol = 0;
  const luz = Espaco.luz; // o que o céu, o Sol e a cabine leem

  // ---------- quem pode ser atingido ----------
  const novo = o => { o.R0 = o.R; alvos.push(o); porNome[o.id] = o; return o; };
  novo({ id: 'Terra', nome: 'Terra', tipo: 'terra', R: Config.terraR, pos: Cosmos.CENTRO, mesh: Espaco.terra, cor: 0x7a6a55 });
  novo({ id: 'Sol', nome: 'Sol', tipo: 'sol', astro: true, R: Espaco.RSOL, pos: Espaco.solPos, corpo: Cosmos.sol, cor: 0xffc070 });
  for (const s of Cosmos.sistemas) {
    if (s.estrela) {
      s.reg = novo({ id: s.nome + '*', nome: s.nome, tipo: 'estrela', astro: true, sis: s, R: s.rEst, pos: s.pos, mesh: s.estrela, glow: s.glow, cor: 0xffd0a0 });
      if (s.bin) s.regB = novo({ id: s.nome + ' B*', nome: s.nome + ' B', tipo: 'estrela', astro: true, sis: s, segunda: true, R: s.bin.r2, pos: s.bin.pos, mesh: s.bin.mesh, glow: s.bin.glow, cor: 0xffb070 });
    }
    for (const pl of s.planetas) {
      const m = pl.mesh.material.uniforms;
      novo({ id: pl.nome, nome: pl.nome, tipo: 'planeta', sis: s, pl, corpo: pl, R: pl.R, pos: pl.mesh.position, mesh: pl.mesh, cor: m ? m.uB.value.clone().lerp(m.uA.value, .5) : 0x887766 });
      pl.luas.forEach((lu, k) => novo({ id: pl.nome + '/' + k, nome: lu.nome || 'lua de ' + pl.nome, de: pl.nome, tipo: 'lua', sis: s, pl, lu, R: lu.r, pos: lu.mesh.position, mesh: lu.mesh, cor: 0x8c8880 }));
    }
  }
  const rSol = porNome.Sol, rTerra = porNome.Terra;

  // ---------- desenho ----------
  const RUIDO = `float h3(vec3 p){p=fract(p*.3183099+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
float vn(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);return mix(mix(mix(h3(i),h3(i+vec3(1,0,0)),f.x),mix(h3(i+vec3(0,1,0)),h3(i+vec3(1,1,0)),f.x),f.y),mix(mix(h3(i+vec3(0,0,1)),h3(i+vec3(1,0,1)),f.x),mix(h3(i+vec3(0,1,1)),h3(i+vec3(1,1,1)),f.x),f.y),f.z);}
vec3 fogo(float t){return vec3(1.,.2,.03)*smoothstep(.02,.45,t)+vec3(.55,.38,.09)*smoothstep(.35,.85,t)+vec3(.35,.6,1.)*smoothstep(.8,1.5,t);}
`; // fogo: cor de um corpo quente (vermelho escuro → laranja → branco azulado)
  const HDR = ultra ? '2.6' : '1.25', P = 'precision highp float;';
  const mistura = { blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor }; // cor já multiplicada; não toca no alfa da tela (marca da água no ultra)
  const base = o => new THREE.ShaderMaterial(Object.assign({ transparent: true, depthWrite: false, fog: false }, mistura, o));
  const VS = 'varying vec3 vO,vN,vE;void main(){vO=position;vN=normalMatrix*normal;vec4 mv=modelViewMatrix*vec4(position,1.);vE=-mv.xyz;gl_Position=projectionMatrix*mv;}';
  // quadrado sempre de frente para a câmera
  const VQ = 'uniform float uTam;varying vec2 vQ;void main(){vQ=position.xy*2.;vec4 mv=modelViewMatrix*vec4(0.,0.,0.,1.);mv.xy+=vQ*uTam*length(modelMatrix[0].xyz);gl_Position=projectionMatrix*mv;}';
  const u = v => ({ value: v });
  const M = {
    rachas: () => base({ polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -24, /* na escala real a profundidade não separa a rachadura do chão */ vertexShader: VS, uniforms: { uF: u(0), uDir: u(V(0, 1, 0)), uSe: u(0), uT: u(0) }, fragmentShader: P + 'uniform float uF,uSe,uT;uniform vec3 uDir;varying vec3 vO,vN,vE;' + RUIDO + `
void main(){vec3 N=normalize(vO);float q=vn(N*6.+uSe),a=acos(clamp(dot(N,uDir),-1.,1.))+(q-.5)*.9,al=uF*3.9;
vec3 w=N+(vec3(vn(N*5.+uSe),vn(N*5.+9.+uSe),vn(N*5.+21.+uSe))-.5)*.35;
float r1=1.-abs(2.*vn(w*4.+uSe)-1.),r2=1.-abs(2.*vn(w*11.+uSe)-1.),r3=${lite ? '0.' : '1.-abs(2.*vn(w*31.+uSe)-1.)'};
float g=.035+.13*uF*uF,l=smoothstep(1.-g,1.,r1)+.7*smoothstep(1.-g*.9,1.,r2)*step(.1,uF)+.45*smoothstep(1.-g*.8,1.,r3);
l*=smoothstep(al,al-.45,a);float br=exp(-a*a*18.)*uF*1.6*(1.-uF*.5)+uF*uF*uF*.35*(.5+q);
vec3 c=(fogo(.45+l*.6+uF*.35)*min(l,1.3)*(.8+.4*sin(uT*7.+q*20.))+fogo(.55)*br)*${HDR};gl_FragColor=vec4(c,clamp(l*.6,0.,.8));}` }),
    bola: () => base({ side: THREE.BackSide, vertexShader: VS, uniforms: { uCam: u(V()), uT: u(0), uH: u(1), uO: u(0), uA: u(1), uSe: u(0), uAz: u(0) }, fragmentShader: P + 'uniform vec3 uCam;uniform float uT,uH,uO,uA,uSe,uAz;varying vec3 vO,vN,vE;' + RUIDO + `
#define PASSOS ${ultra ? 30 : lite ? 9 : 16}
float nuv(vec3 p){float t=uT*.05;vec3 q=p*2.3+uSe-p*t;${lite ? 'return vn(q)*.62+vn(q*2.6+3.)*.38;' : 'vec3 w=vec3(vn(q+5.),vn(q+17.),vn(q+31.))-.5;q+=w*1.1;return vn(q)*.5+vn(q*2.3+3.)*.28+vn(q*5.1+7.)*.15' + (ultra ? '+vn(q*11.+13.)*.09' : '') + ';'}}
void main(){vec3 rd=normalize(vO-uCam);float b=dot(uCam,rd),h=b*b-dot(uCam,uCam)+1.;if(h<=0.)discard;h=sqrt(h);float t0=max(-b-h,0.),t1=-b+h,dt=(t1-t0)/float(PASSOS);
float t=t0+dt*fract(sin(dot(gl_FragCoord.xy,vec2(12.9898,78.233)))*43758.5453);vec3 col=vec3(0.);float tr=1.;
for(int i=0;i<PASSOS;i++){vec3 p=uCam+rd*t;float r=length(p);if(r<1.){float n=nuv(p),d=clamp((1.-r)*1.5+(n-.53)*3.2,0.,1.)*smoothstep(1.,.78,r)*smoothstep(uO-.25,uO+.2,r+(n-.5)*.4);
 if(d>.01){float T=uH*(1.12-r*.85+(n-.5)*2.9),a=1.-exp(-d*dt*6.5);
  vec3 e=fogo(T)*(.3+T*T*1.5)*${ultra ? '1.5' : '1.2'}*mix(vec3(1.),vec3(.7,.9,1.5),uAz)+(vec3(.03,.026,.026)+vec3(.16,.05,.015)*uH)*(1.-smoothstep(.1,.5,T));col+=tr*a*e;tr*=1.-a;if(tr<.02)break;}}t+=dt;}
gl_FragColor=vec4(col*uA,(1.-tr)*uA);}` }),
    casca: () => base({ side: THREE.DoubleSide, vertexShader: VS, uniforms: { uA: u(1), uSe: u(0), uCor: u(new THREE.Color(.5, .8, 1.2)) }, fragmentShader: P + 'uniform float uA,uSe;uniform vec3 uCor;varying vec3 vO,vN,vE;' + RUIDO + 'void main(){float f=1.-abs(dot(normalize(vN),normalize(vE)));float n=.55+.9*vn(vO*7.+uSe);gl_FragColor=vec4(uCor*(pow(f,7.)*n*1.3+pow(f,2.)*.05)*uA,0.);}' }),
    onda: () => base({ side: THREE.DoubleSide, vertexShader: VS, uniforms: { uA: u(1), uSe: u(0), uCor: u(new THREE.Color(.7, .85, 1.2)) }, fragmentShader: P + 'uniform float uA,uSe;uniform vec3 uCor;varying vec3 vO,vN,vE;' + RUIDO + `void main(){vec2 q=vO.xy*2.;float r=length(q);if(r>1.)discard;vec3 d=vec3(q/max(r,1e-3),uSe);float n=vn(d*9.)*.6+vn(d*31.)*.4,x=(r-.93-.03*n)/.022;
float a=exp(-x*x)*1.5+smoothstep(.35,.93,r)*step(r,.95)*(.12+.55*n*n)*r;gl_FragColor=vec4((uCor*a+vec3(1.,.45,.12)*a*smoothstep(.95,.6,r))*uA*${ultra ? '1.5' : '.9'},0.);}` }),
    clarao: () => base({ vertexShader: VQ, uniforms: { uTam: u(1), uA: u(1), uCor: u(new THREE.Color(1, .85, .65)) }, fragmentShader: P + `uniform float uA;uniform vec3 uCor;varying vec2 vQ;void main(){float r=length(vQ);if(r>1.)discard;float b=1.-r,k=b*b*(.018/(r*r+.012))+exp(-r*r*30.)*1.6,s=exp(-abs(vQ.y)*70.)*b*b*.8+exp(-abs(vQ.x)*110.)*b*b*b*.35;gl_FragColor=vec4((uCor*(k+s)+vec3(.9,.95,1.)*exp(-r*r*160.)*2.)*uA*${HDR},0.);}` }),
    nucleo: () => base({ vertexShader: VQ, uniforms: { uTam: u(1), uT: u(0), uA: u(1) }, fragmentShader: P + 'uniform float uT,uA;varying vec2 vQ;' + RUIDO + `void main(){float r=length(vQ);if(r>1.)discard;float g=atan(vQ.y,vQ.x)-uT*3.-2.2/(r+.12);
float n=vn(vec3(cos(g)*2.5,sin(g)*2.5,r*7.-uT*.6))*.6+vn(vec3(cos(g)*6.,sin(g)*6.,r*17.))*.4,x=(r-.27)/.018,b=smoothstep(.25,.29,r);
vec3 c=vec3(1.,.93,.82)*exp(-x*x)*1.7+fogo(1.25-r*1.15)*n*n*pow(1.-r,1.7)*2.3*b*(1.+.5*vQ.x/max(r,.1));gl_FragColor=vec4(c*uA*${ultra ? '1.7' : '1.1'},(1.-b)*uA+b*.35*(1.-r)*uA);}` }), // o vazio preto, o anel de luz e a matéria girando
    // BURACO NEGRO: a sombra, o anel de fótons e o disco inclinado. As estrelas em volta são desenhadas aqui mesmo, com o raio de luz já desviado
    // (β = θ − θE²/θ): aparecem esticadas em arcos e andam como numa lente, sem precisar copiar a tela.
    buraco: () => base({ vertexShader: 'uniform float uTam;varying vec2 vQ;varying vec3 vP,vC;varying float vA;void main(){vQ=position.xy*2.;vec4 mv=modelViewMatrix*vec4(0.,0.,0.,1.);vC=mv.xyz;vA=uTam*length(modelMatrix[0].xyz)/max(length(vC),1e-3);mv.xy+=vQ*uTam*length(modelMatrix[0].xyz);vP=mv.xyz;gl_Position=projectionMatrix*mv;}',
      uniforms: { uTam: u(1), uT: u(0), uA: u(1), uSe: u(0), uI: u(0) }, fragmentShader: P + 'uniform float uT,uA,uSe,uI;varying vec2 vQ;varying vec3 vP,vC;varying float vA;' + RUIDO + `
vec3 ceu(vec3 d){vec3 c=vec3(.012,.014,.024)*(.4+vn(d*3.)*1.2);for(int k=0;k<${lite ? 1 : 2};k++){vec3 p=d*(k==0?70.:150.),i=floor(p),f=fract(p)-.5;float h=h3(i);if(h>.93){float g=h3(i+7.)-.5;c+=mix(vec3(1.,.85,.7),vec3(.75,.88,1.),h3(i+3.))*smoothstep(.3,.02,length(f-g*.4))*(k==0?1.:.6);}}return c;}
void main(){float r=length(vQ);if(r>1.)discard;const float rc=.16;vec2 nq=vQ/max(r,1e-3);float rO=r;if(uI>0.)r+=uI*exp(-r*2.5)*((vn(vec3(nq*2.2,uT*3.+uSe))-.5)*.11+(vn(vec3(nq*6.,uT*8.))-.5)*.05); // instável: a borda ferve
vec3 c=normalize(vC),d=normalize(vP),e=normalize(d-c*dot(c,d)+1e-6);
float b=(r-.075/max(r,.05))*atan(vA),w=1.-smoothstep(.4,.95,r);vec3 col=ceu((c*cos(b)+e*sin(b))*mat3(viewMatrix))*w;
float fora=smoothstep(rc*.97,rc*1.03,r);col*=fora;float al=max(w,1.-fora);
float x=(r-rc*1.07)/(.007+.006*uI);col+=mix(vec3(1.,.93,.8),vec3(.75,.7,1.35),min(uI,1.))*exp(-x*x)*(1.5+uI*1.2); // anel de fótons
vec3 A=normalize((viewMatrix*vec4(.25,.93,.27,0.)).xyz);float nx=max(length(A.xy),1e-3);vec2 U=A.xy/nx;float yy=dot(vQ,U),xx=dot(vQ,vec2(U.y,-U.x)),q=max(abs(A.z),.07),rr=length(vec2(xx,yy/q)),frente=smoothstep(-.02,.02,-yy*sign(A.z));
float dop=1.+.65*xx/max(rr,.05);
for(int k=0;k<2;k++){float R=k==0?rr:rc*1.5+(r-rc*1.12)*1.5,g=k==0?atan(yy/q,xx):atan(yy,xx),v=g+uT*.35*pow(rc/max(R,rc),1.5)*6.;float n=.35+.9*vn(vec3(cos(v)*3.,sin(v)*3.,R*26.+uSe));
 float I=smoothstep(rc*1.45,rc*1.75,R)*pow(max(1.-R/.95,0.),1.6)*n*dop*dop;if(k==0)I*=mix(fora*.8,1.,frente);else I*=fora*.75*(1.-q)*exp(-(r-rc)*9.); // k=1: a parte de trás do disco, vista por cima e por baixo da sombra
 I*=1.-min(uI*1.4,1.);col+=fogo(1.35-R*1.25)*I*1.5;al=max(al,min(I,.85));}
if(uI>0.){float s=pow(1.-abs(2.*vn(vec3(nq*3.5,uT*2.3-rO*5.+uSe))-1.),9.)+.6*pow(1.-abs(2.*vn(vec3(nq*8.,uT*4.-rO*8.))-1.),12.);col+=vec3(.55,.45,1.3)*uI*fora*(s*exp(-(r-rc)*6.)*1.6+exp(-(r-rc)*11.)*.45)*(1.-rO);} // jatos da evaporação
gl_FragColor=vec4(col*uA*${ultra ? '1.5' : '1.1'},al*uA);}` }),
    // laser: fita de frente para a câmera entre a asa e o alvo; de longe nunca fica mais fina que alguns pixels
    laser: () => base({ side: THREE.DoubleSide, vertexShader: `uniform vec3 uP0,uP1;uniform float uPx;varying float vS,vD,vL;void main(){float k=pow(position.x+.5,3.);vec3 a=(modelViewMatrix*vec4(uP0,1.)).xyz,b=(modelViewMatrix*vec4(uP1,1.)).xyz,p=mix(a,b,k),d=normalize(b-a),n=cross(d,normalize(p+vec3(1e-4)));
n/=max(length(n),1e-3);vS=position.y*2.;vD=length(p-a);vL=k;p+=n*vS*max(.16+.9*smoothstep(0.,26.,vD)+.4*smoothstep(26.,90.,vD),length(p)*uPx*smoothstep(0.,40.,vD));gl_Position=projectionMatrix*vec4(p,1.);}`,
      uniforms: { uP0: u(V()), uP1: u(V()), uPx: u(.006), uT: u(0), uA: u(1) }, fragmentShader: P + `uniform float uT,uA;varying float vS,vD,vL;void main(){float s=abs(vS),q=log(1.+vD),w=sin(q*9.-uT*34.),x=vS-sin(q*16.-uT*21.)*.34,y=vS+sin(q*16.-uT*21.)*.34;
float n=exp(-s*s*60.)*(1.5+.35*w),h=exp(-s*s*7.)*(1.-s)*(.6+.25*sin(q*5.-uT*13.)),f=exp(-x*x*220.)+exp(-y*y*220.);gl_FragColor=vec4((vec3(1.,.95,.85)*n*(1.+2.*exp(-vD*.7))+vec3(1.,.16,.05)*h*1.5+vec3(1.,.5,.15)*f*.7)*uA*${HDR},0.);}` }),
    // SUPERNOVA: a bolha de gás que cresce pelo sistema inteiro (fina na frente, com filamentos)
    frente: () => base({ side: THREE.DoubleSide, vertexShader: VS, uniforms: { uA: u(1), uSe: u(0), uF: u(1) }, fragmentShader: P + 'uniform float uA,uSe,uF;varying vec3 vO,vN,vE;' + RUIDO + `void main(){vec3 N=normalize(vO);float f=1.-abs(dot(normalize(vN),normalize(vE))),m=vn(N*2.3+uSe);
vec3 w=N+(vec3(vn(N*4.+uSe),vn(N*4.+9.+uSe),vn(N*4.+21.+uSe))-.5)*.4;float a=1.-abs(2.*vn(w*4.+uSe)-1.),b=1.-abs(2.*vn(w*10.+uSe)-1.)${lite ? '' : ',c=1.-abs(2.*vn(w*27.+uSe)-1.)'};
float t=pow(a,7.)*.7+pow(b,6.)*.55${lite ? '' : '+pow(c,5.)*.4'};t*=.25+1.1*m;
vec3 k=mix(vec3(1.,.3,.1),vec3(.25,.75,1.),smoothstep(.35,.7,m))*t*(.35+1.6*f*f)+vec3(.65,.82,1.2)*(pow(f,9.)*1.1+pow(f,3.)*.12)+vec3(.5,.2,.5)*.03;
gl_FragColor=vec4(k*uA*${ultra ? '1.5' : '1.'},0.);}` }),
    esfera: () => new THREE.ShaderMaterial({ fog: false, vertexShader: VS, uniforms: { uB: u(0), uT: u(0) }, fragmentShader: P + `uniform float uB,uT;varying vec3 vO,vN,vE;void main(){vec3 N=normalize(vN),E=normalize(vE);float m=max(dot(N,E),0.),a=abs(vO.y),l=smoothstep(.1,.05,a)+smoothstep(.06,.02,abs(abs(vO.x)-.55));
vec3 c=vec3(.05,.05,.07)+vec3(.5,.55,.7)*pow(max(dot(reflect(-E,N),normalize(vec3(.3,.8,.5))),0.),24.)+vec3(.35,.2,.6)*pow(1.-m,3.);c+=vec3(.7,.35,1.)*l*(.35+uB*2.6)*${HDR};gl_FragColor=vec4(c,1.);}` }), // casca escura com cintas de luz
    pedras: () => new THREE.ShaderMaterial({ fog: false, uniforms: { uE: u(0), uSol: u(V(0, 1, 0)), uLz: u(1), uCor: u(new THREE.Color(.5, .45, .4)), uXc: u(V()), uTam: u(1) },
      vertexShader: `attribute vec4 aD,aS;uniform float uE,uTam;varying vec3 vV,vP;varying float vH,vG;
vec3 gira(vec3 p,vec3 k,float a){float c=cos(a),s=sin(a);return p*c+cross(k,p)*s+k*dot(k,p)*(1.-c);}
void main(){vec3 k=normalize(vec3(aD.y,-aD.z,aD.x)+.013);float g=1.-exp(-uE*.075),d=.15+.8*aS.w+aD.w*(g*9.+.9*(1.-exp(-uE/500.)));
vec3 p=gira(position*aS.x*uTam*vec3(1.,.62+.38*aS.w,.8),k,aS.z*(uE+18.*g))+gira(aD.xyz,vec3(.17,.98,.09),.05*g+uE*.00025)*d;
vP=position*(1.+aS.w)+aS.w*37.;vH=exp(-uE/aS.y);vG=smoothstep(.018,.09,aS.x);vec4 mv=modelViewMatrix*vec4(p,1.);vV=mv.xyz;gl_Position=projectionMatrix*mv;}`,
      fragmentShader: P + 'uniform float uE,uLz;uniform vec3 uSol,uCor,uXc;varying vec3 vV,vP;varying float vH,vG;' + RUIDO + `void main(){vec3 N=normalize(cross(dFdx(vV),dFdy(vV)));float n=vn(vP*2.7),m=vn(vP*7.+3.);${lite ? '' : 'N=normalize(N+(vec3(m,n,vn(vP*6.+11.))-.5)*.5);'}
float l=max(dot(N,uSol),0.)*uLz;vec3 c=uCor*(.45+.7*m)*(l*1.15+.03)+uCor*uXc*(.35+.4*max(dot(N,normalize(-vV)),0.));
float r=1.-abs(2.*n-1.),veia=smoothstep(.8,.98,r),q=pow(vH,1.3)*(1.35-1.1*m)+veia*vG*(.2+.55*sqrt(vH)+.06*sin(uE*.4+vP.x)); // a lava nas fendas dos pedaços grandes demora a apagar
c+=fogo(q)*(.25+q)*step(.03,q)*${ultra ? '1.7' : '1.'};gl_FragColor=vec4(c,1.);}` }),
    brasas: () => base({ uniforms: { uE: u(0), uModo: u(0), uK: u(1), uPx: u(900), uA: u(1) }, vertexShader: `attribute vec4 aD,aS;uniform float uE,uModo,uK,uPx;varying vec3 vC;${RUIDO}
void main(){vec3 p;float q,s;if(uModo<.5){float g=1.-exp(-uE*(.1+.12*aS.y));p=aD.xyz*(.3+.7*aS.w+aD.w*g*13.);q=exp(-uE/(5.+26.*aS.y*aS.y))*1.35;s=.006+.012*aS.z;vC=fogo(q)*(.25+q)+vec3(.5,.45,.42)*.05*exp(-uE/90.);}
else{float f=fract(uE*(.16+.1*aS.y)+aS.w),o=uE-f/(.16+.1*aS.y);float r=mix(uK*1.02+(.25+1.1*aS.z)*sqrt(max(uK,.02)),0.,f*f*(.4+.6*f)),a=f*f*9./(.35+r)*.35+uE*.15;
 float c=cos(a),n=sin(a);p=normalize(vec3(aD.x,aD.y*.55,aD.z))*r;p=vec3(p.x*c-p.z*n,p.y,p.x*n+p.z*c);q=.25+f*f*1.3;s=.005+.007*aS.z;vC=fogo(q)*q*smoothstep(0.,.15,f)*step(0.,o);}
vec4 mv=modelViewMatrix*vec4(p,1.);gl_Position=projectionMatrix*mv;float z=s*length(modelMatrix[0].xyz)*uPx/max(-mv.z,1.);vC*=min(1.,z*z*.6+.12);gl_PointSize=clamp(z,1.3,42.);}`,
      fragmentShader: P + `uniform float uA;varying vec3 vC;void main(){float r=length(gl_PointCoord-.5)*2.;if(r>1.)discard;gl_FragColor=vec4(vC*(1.-r)*(1.-r)*uA*${ultra ? '2.4' : '1.5'},0.);}` }),
  };
  const esfera = new THREE.SphereGeometry(1, lite ? 48 : 80, lite ? 32 : 54), quadro = new THREE.PlaneGeometry(1, 1), plano = new THREE.PlaneGeometry(2, 2); plano.scale(.5, .5, 1);
  let gP = null, gC = null, gB = null;
  function geometrias() {
    if (gP) return; let sem = 7; const rnd = () => { sem = (sem * 16807) % 2147483647; return sem / 2147483647; }, dir = () => { const z = rnd() * 2 - 1, a = rnd() * 6.2832, s = Math.sqrt(1 - z * z); return [s * Math.cos(a), z, s * Math.sin(a)]; };
    const pedra = new THREE.IcosahedronGeometry(1, lite ? 0 : 1), a = pedra.attributes.position, h = (x, y, z) => { const s = Math.sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453; return s - Math.floor(s); };
    for (let i = 0; i < a.count; i++) { const k = .68 + .5 * h(+a.getX(i).toFixed(3), +a.getY(i).toFixed(3), +a.getZ(i).toFixed(3)); a.setXYZ(i, a.getX(i) * k, a.getY(i) * k, a.getZ(i) * k); } // vértices iguais recebem o mesmo sorteio: pedra irregular sem fresta
    const lote = (n, grande) => { const D = new Float32Array(n * 4), S = new Float32Array(n * 4);
      for (let i = 0; i < n; i++) { const d = dir(), r = rnd(), t = grande * (.05 + .95 * Math.pow(r, 7)); D.set([d[0], d[1], d[2], (.05 + .4 * Math.pow(rnd(), 1.6)) * (1.25 - Math.min(1, t / grande) * .9)], i * 4); S.set([t, 6 + t * 190, (rnd() - .5) * .9 / (1 + t * 25), rnd()], i * 4); }
      const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', pedra.attributes.position); g.setAttribute('aD', new THREE.InstancedBufferAttribute(D, 4)); g.setAttribute('aS', new THREE.InstancedBufferAttribute(S, 4)); g.instanceCount = n; return g; };
    gP = lote(NP, .2); gC = lote(NC, .05);
    const D = new Float32Array(NG * 4), S = new Float32Array(NG * 4); for (let i = 0; i < NG; i++) { const d = dir(); D.set([d[0], d[1], d[2], .06 + .5 * Math.pow(rnd(), 2)], i * 4); S.set([rnd(), rnd(), rnd(), rnd()], i * 4); }
    gB = new THREE.BufferGeometry(); gB.setAttribute('position', new THREE.BufferAttribute(new Float32Array(NG * 3), 3)); gB.setAttribute('aD', new THREE.BufferAttribute(D, 4)); gB.setAttribute('aS', new THREE.BufferAttribute(S, 4));
  }
  const fita = new THREE.PlaneGeometry(1, 1, 48, 1);
  const ORDEM = { laser: 9, laser2: 9, boca: 9, boca2: 9, esfera: 1, rachas: 1, pedras: 1, bola: 4, casca: 5, onda: 5, brasas: 6, nucleo: 7, buraco: 7, bn: 7, clarao: 8 };
  function peca(r, k, geo) {
    const f = r.fx; if (f[k]) return f[k]; geometrias();
    if (k === 'bn') { const b = Discos.buraco(1, Math.PI / 2 - .3 - (r.sem % 1) * .25), B = b.material.uniforms; B.uGR.value = B.uGW.value = .1; B.uA.value = 0; b.frustumCulled = false; b.renderOrder = ORDEM.bn; f.g.add(b); return f.bn = b; }
    const m = M[k === 'laser2' ? 'laser' : k.startsWith('boca') ? 'clarao' : k](), o = k === 'brasas' ? new THREE.Points(gB, m) : new THREE.Mesh(geo || esfera, m); if (m.uniforms.uSe) m.uniforms.uSe.value = r.sem;
    o.frustumCulled = false; o.renderOrder = ORDEM[k]; f.g.add(o); return f[k] = o;
  }
  const tira = (r, k) => { const o = r.fx && r.fx[k]; if (o) { r.fx.g.remove(o); o.material.dispose(); r.fx[k] = null; } };
  function limpar(r) { if (!r.fx) return; for (const k in ORDEM) tira(r, k); scene.remove(r.fx.g); r.fx = null; }
  let aquecido = false; // compila tudo quando a roda de armas abre: o tiro não pode dar tranco
  function aquecer(ren, cam) {
    if (aquecido) return; aquecido = true; geometrias(); const g = new THREE.Group(), ms = [];
    for (const k in M) { const m = M[k](); ms.push(m); g.add(k === 'brasas' ? new THREE.Points(gB, m) : new THREE.Mesh(k === 'pedras' ? gP : esfera, m)); }
    scene.add(g); try { ren.compile(scene, cam); } catch (_) {} scene.remove(g); aquecido = ms; // guardados: os programas compilados continuam vivos
  }

  // ---------- física do efeito (tudo em função do tempo desde o impacto, e) ----------
  // queda livre para o centro: começa devagar e acelera até sumir
  const raio = e => e <= 0 ? 1 : e >= QUEDA ? 0 : Math.pow(1 - (e / QUEDA) * (e / QUEDA), 2 / 3);
  const lentidao = r => r.astro ? 1.5 : r.tipo === 'lua' ? .75 : 1; // corpos grandes: tudo parece mais lento
  const eDe = (r, d) => (rel - r.t0 - (r.astro ? Math.max(0, d - r.d0) / C : 0)) / r.lento; // a notícia viaja à velocidade da luz
  const clar = (r, e) => { if (r.modo) { const y = e - QUEDA, z = y - VIDA; return y <= 0 ? 0 : 1.3 * Math.exp(-y * 3.5) + (!r.inst ? 0 : z < 0 ? .5 * Math.pow(y / VIDA, 4) : (1 - Math.exp(-z * 16)) * 2.4 * Math.exp(-z * .9)); } const x = e - BOOM; return x < 0 ? 0 : (1 - Math.exp(-x * 14)) * (3.4 * Math.exp(-x * .6) + .8 * Math.exp(-x * .1) + (r.astro ? .4 * Math.exp(-x * .02) : 0)); };
  const brilhoAstro = (r, e) => e <= 0 ? 1 : r.modo ? Math.pow(raio(e), 2) : e < BOOM ? 1 : Math.exp(-(e - BOOM) * 1.4); // luz própria que ainda resta
  const _a = V(), _b = V(), _d = V(), qz = new THREE.Quaternion(), Z = V(0, 0, 1), corX = new THREE.Color();
  const luzDe = (r, p) => r && r.morre ? brilhoAstro(r, eDe(r, p.distanceTo(r.pos))) : 1;

  // ---------- disparo ----------
  function disparar(r, modo, de, longe) { // longe: aconteceu lá, não foi a nave (sem o som do tiro)
    if (!r || r.morre) return false; limpar(r);
    _a.copy(de).sub(r.pos); const d = _a.length(), tv = modo ? clamp(1.8 + (d - r.R) / Math.max(r.R, 800) * .4, 2, 3.4) : .8; // a esfera leva o tempo da viagem; o laser, só o de carregar
    Object.assign(r, { morre: true, modo, t0: rel + tv, tv, d0: d, dir: _a.clone().normalize(), de: r.de, ini: _a.clone(), lento: lentidao(r), inst: !!modo && instavel(r), sem: Math.random() * 40, fim: false, fx: null, onda: 0, frente: !modo && !!r.astro });
    regs.push(r); if (!longe) AudioFX.armaTiro && AudioFX.armaTiro(modo, tv); return true;
  }
  // ---------- supernova: a frente chega a cada mundo do sistema ----------
  // Conta real: a energia que bate num mundo rochoso é muito maior que a que o mantém inteiro (ele se desfaz); os gigantes aguentam, queimados e sem anéis.
  const casa = b => b.sis && (b.sis.hospede || b.sis); // mundo criado conta como do sistema onde nasceu
  const doSistema = r => alvos.filter(b => !b.astro && (r.tipo === 'sol' ? b.tipo === 'terra' || casa(b) === Cosmos.sistemas[0] : casa(b) === r.sis));
  const distF = b => b.tipo === 'terra' ? Espaco.DSOL : b.sis.criado ? b.sis.dEst : (b.pl.emTerra ? Espaco.DSOL + b.pl.orbR * .6 : b.pl.orbR) + (b.lu ? b.lu.dist : 0);
  function varrer(r, T, cam, nave) { // T: segundos desde o estouro
    const Rf = r.R + VF * T; let falta = false;
    for (const b of r.mundos || (r.mundos = doSistema(r))) {
      const q = (Rf - distF(b)) / VF; if (q < 0) { falta = true; continue; }
      if (b.R >= GIGANTE) { queimar(b, r, q, cam); if (q < 300) falta = true; continue; }
      if (b.morre) continue;
      Object.assign(b, { morre: true, rastro: true, modo: 0, t0: rel, tv: 0, d0: b.R * 2, dir: V().copy(r.pos).sub(b.pos).normalize(), ini: V(), lento: lentidao(b), sem: Math.random() * 40, fim: false, fx: null, onda: 0 });
      regs.push(b); if (av.atingido) av.atingido(b);
    }
    if (r.tipo === 'sol') for (const c of Cosmos.campos) if (!c.morto) { if (Rf > c.r2) c.morto = true; else falta = true; }
    const dn = nave.distanceTo(r.pos); if (!r.passou && Rf > dn) { r.passou = true; if (av.onda) av.onda(r, .4 + .6 * Math.exp(-dn / (r.R * 40)), true); }
    // a bolha como se vê daqui: a luz da parte de cá chega antes, então ela parece crescer cada vez mais rápido até engolir a câmera
    const d = cam.position.distanceTo(r.pos), ap = d > Rf ? (VF * (T - d / C) + r.R) / (1 - VF / C) : Rf, a = suave(2, 14, T) * Math.exp(-T / 420) * (1 - suave(1300, 1500, T));
    if (ap <= r.R || a < .003) { if (r.bolha) r.bolha.visible = false; if (T > 1500) { if (r.bolha) { scene.remove(r.bolha); r.bolha.material.dispose(); r.bolha = null; } if (!falta) r.varrido = true; } return; }
    if (!r.bolha) { geometrias(); const o = r.bolha = new THREE.Mesh(esfera, M.frente()); o.frustumCulled = false; o.renderOrder = 3; o.material.uniforms.uSe.value = r.sem; scene.add(o); }
    const s = d > L ? L / d : 1; r.bolha.visible = true; r.bolha.position.copy(cam.position).addScaledVector(_a.copy(r.pos).sub(cam.position), s); r.bolha.scale.setScalar(ap * s); r.bolha.material.uniforms.uA.value = a;
  }
  function queimar(b, r, q, cam) { // gigante atingido: sem anéis, com a atmosfera em brasa, que esfria em ~5 min
    if (b.morre) return;
    if (!b.queimado) { b.queimado = true; { const pa = b.mesh.material.uniforms.uPal; if (pa) for (const v of pa.value) v.multiplyScalar(.35).lerp(new THREE.Vector3(.12, .05, .03), .4); } for (const o of b.mesh.children) if (o.geometry && o.geometry.type === 'RingGeometry') o.visible = false; const U = b.mesh.material.uniforms; for (const k of ['uA', 'uB']) if (U[k] && U[k].value.isColor) U[k].value.multiplyScalar(.35).lerp(new THREE.Color(.12, .05, .03), .4); }
    const d = cam.position.distanceTo(b.pos); if (q > 300 || d > b.R * 700) { if (b.fx) limpar(b); return; }
    if (!b.fx) { b.sem = b.R % 37; b.fx = { g: new THREE.Group() }; scene.add(b.fx.g); }
    const g = b.fx.g; g.position.copy(b.pos); g.scale.setScalar(b.R);
    let o = peca(b, 'rachas'), U = o.material.uniforms; o.scale.setScalar(1.006); U.uDir.value.copy(r.pos).sub(b.pos).normalize(); U.uT.value = q * .3; U.uF.value = .95 * Math.min(1, q / 3) * (1 - q / 300);
    if (q < 12) { o = peca(b, 'casca'); o.scale.setScalar(1 + .35 * q); o.material.uniforms.uA.value = 1.2 * Math.pow(1 - q / 12, 1.6); } else tira(b, 'casca');
  }
  function soltarOrbitas(r) { // sem o centro de gravidade, quem girava segue reto (e devagar, na velocidade que tinha)
    const t = r.tSolto || 0;
    if (r.tipo === 'sol') { for (const pl of Cosmos.sistemas[0].planetas) if (!pl.emTerra && pl.solta === undefined) pl.solta = pl.ang - pl.vel * t; }
    else if (r.tipo === 'terra') { for (const pl of Cosmos.sistemas[0].planetas) if (pl.emTerra) pl.solta = pl.ang - pl.vel * t; Cosmos.semTerra(r.modo ? 1 : 2, t); }
    else if (r.tipo === 'estrela') { const s = r.sis; if (!s.bin || (s.reg.fim && s.regB.fim)) for (const pl of s.planetas) pl.solta = pl.ang - pl.vel * t; }
    else if (r.tipo === 'planeta') for (const lu of r.pl.luas) lu.solta = lu.ang - lu.vel * t;
  }
  function morrer(r, quieto) { if (r.fim) return; r.fim = true; soltarOrbitas(r); if (r.modo && !(r.inst && r.velho)) { r.poco = Profundo.abrir({ nome: r.inst ? 'o ponto instável' : 'o buraco negro', pos: r.pos, Rh: r.R0 * (r.inst ? RI : RH) }); if (!r.inst && av.buraco) av.buraco(r); } if (av.sumiu) av.sumiu(r, quieto || (r.rastro && r.tipo !== 'terra')); }

  // ---------- por quadro ----------
  const astroFx = { };
  function luzFx(r) { // entra na lista de quem ilumina a nave (Astros) enquanto brilha
    if (r.luzA) return; const a = { nome: 'fx ' + r.id, fx: r, pos: r.pos, ref: r.R * (r.astro ? 430 : 9), raio: r.R, cor: r.modo ? new THREE.Color(.75, .7, 1) : r.astro ? new THREE.Color(.85, .93, 1) : new THREE.Color(1, .72, .42), veu: .3, f: () => r.brilho, pot: 0, d: 0 };
    r.luzA = a; Astros.lista.push(a);
  }
  const semLuzFx = r => { if (!r.luzA) return; const i = Astros.lista.indexOf(r.luzA); if (i > 0) Astros.lista.splice(i, 1); r.luzA = null; };
  function esconder(r) {
    if (r.tipo === 'terra') { r.mesh.visible = Espaco.brilhoTerra.visible = Espaco.nuvensTerra.visible = false; return; }
    if (r.tipo === 'sol') return; // space.js, por luz.vis
    r.mesh.visible = false; if (r.glow) r.glow.visible = false; if (r.tipo === 'planeta') { r.pl.farol.visible = false; if (r.pl.casca) r.pl.casca.visible = false; }
  }
  function encolher(r, K) {
    const k = Math.max(K, 1e-4), w = K < 1 ? .035 * Math.sin(rel * 5) * (1 - K) : 0;
    if (r.tipo === 'sol') luz.esc = k;
    else if (r.tipo === 'estrela') { r.mesh.scale.multiplyScalar(k); r.glow.scale.multiplyScalar(k); r.glow.material.opacity *= k; }
    else if (r.tipo === 'lua') r.mesh.scale.setScalar(k);
    else r.mesh.scale.set(k * (1 + w), k * (1 - w), k * (1 + w));
    const cs = r.tipo === 'terra' ? Espaco.brilhoTerra : r.tipo === 'planeta' && r.pl.casca;
    if (cs) { const U = cs.material.uniforms; if (!r.topo) r.topo = U.uR.value; cs.scale.setScalar(k); U.uR.value = r.topo * k; }
    if (r.tipo === 'terra') { const n = Espaco.nuvensTerra; n.scale.setScalar(k); n.userData.q = Math.pow(k, 5); } // as nuvens são sugadas primeiro
    if (r.tipo === 'planeta') r.pl.farol.visible = false;
    if (r.corpo) r.corpo.R = r.R * k; if (av.raio) av.raio(r, k);
  }
  const uniDe = r => r.tipo === 'terra' ? r.mesh.material.uniforms : r.tipo === 'planeta' || r.tipo === 'lua' ? r.mesh.material.uniforms : null;
  const nav = { pos: V(), q: new THREE.Quaternion(), on: true };
  const asa = (x, y, z, o) => o.set(x, y, z).applyQuaternion(nav.q).add(nav.pos);
  function passo(dt, cam, nave, qn, on) {
    rel += dt; nav.pos.copy(nave); nav.q.copy(qn); nav.on = on; Heroi.armar(on && regs.some(r => !r.modo && !r.rastro && (rel - r.t0) / r.lento < BOOM + .3)); if (brotos.length) for (const n of [...brotos]) brotar(n, dt, cam); if (!regs.length && !brotos.length) return;
    let cla = 0; for (const n of brotos) cla += n.brilho * Math.min(1, n.R * 6 / Math.max(cam.position.distanceTo(n.pos), n.R)) * .3;
    for (const r of regs) {
      const d = cam.position.distanceTo(r.pos), real = (rel - r.t0) / r.lento, e = eDe(r, d); r.e = e;
      if (!r.fim && real >= (r.modo ? QUEDA : BOOM)) { r.tSolto = 0; morrer(r); }
      const corte = r.modo ? e >= QUEDA : e >= BOOM, K = r.modo ? raio(e) : 1;
      if (corte) esconder(r); else if (e > 0 && r.modo) encolher(r, K);
      if (r.tipo === 'sol') { luz.vis = !corte; if (!r.modo) luz.esc = 1; }
      r.brilho = clar(r, e); if (r.brilho > .02) luzFx(r); else semLuzFx(r);
      cla += r.brilho * Math.min(1, Math.pow(r.R * (r.astro ? 215 : 30) / Math.max(d, r.R), 1.5)) * .5;
      if (r.frente && !r.varrido && real >= BOOM) varrer(r, (real - BOOM) * r.lento, cam, nave);
      if (r.rastro && d > r.R * 40) r.som = true; // longe: no vácuo ninguém ouve o sistema inteiro explodindo
      if (!r.som && e >= (r.modo ? 0 : BOOM)) { r.som = true; if (e < 4 + BOOM) { const perto = clamp(1.25 - d / (r.R * 14 + 6000), .25, 1); r.modo ? AudioFX.armaColapso(QUEDA * r.lento, perto) : AudioFX.armaExplosao(perto); if (!r.modo && av.boom) av.boom(r, d); } }
      if (r.modo && !r.somF && e >= QUEDA) { r.somF = true; if (e < QUEDA + 2 && av.boom) av.boom(r, d); }
      if (r.inst && r.poco) { const k = vivo(e - QUEDA); if (e >= QUEDA + VIDA) { Profundo.fechar(r.poco); r.poco = null; if (e < QUEDA + VIDA + 2) { AudioFX.armaExplosao(clamp(1.1 - d / (r.R * 14 + 6000), .2, .8)); if (av.boom) av.boom(r, d); } } else r.poco.Rh = r.R0 * RI * k; }
      const eB = estouro(r);
      if (!r.frente && e > eB && !r.passou && e < eB + 38) { const R = r.R * (1 + 1.15 * (e - eB)), dn = nave.distanceTo(r.pos); if (R > dn) { r.passou = true; if (av.onda && !r.velho) av.onda(r, clamp((r.modo ? 1 : 1.4) - (e - eB) / 12, 0, 1)); } }
      desenhar(r, e, K, cam, d);
    }
    luz.cla = Math.min(2.2, cla);
    luz.k = luzDe(rSol, cam.position); // quanto do Sol ainda chega à câmera
    iluminar(dt);
  }
  function bocas(r, cam, a) { // brilho na ponta de cada canhão
    const g = r.fx.g; for (const [k, x] of [['boca', 0], ['boca2', 1]]) { const o = peca(r, k, quadro), U = o.material.uniforms; Heroi.boca(x, _b); U.uTam.value = Math.max(1.6, _b.distanceTo(cam.position) * .07) * (.4 + .6 * a) / g.scale.x; o.position.copy(_b).sub(g.position).multiplyScalar(1 / g.scale.x); U.uA.value = a * .8; U.uCor.value.set(0xff4a22); }
  }
  function desenhar(r, e, K, cam, d) {
    if (r.usado) { if (r.fx) limpar(r); return; } // destroços que viraram um mundo novo
    const some = d > r.R * 700 && e > 60; if (some || e < -r.tv) { if (r.fx) r.fx.g.visible = false; return; }
    if (!r.fx) { r.fx = { g: new THREE.Group() }; scene.add(r.fx.g); }
    const f = r.fx, g = f.g, s = d > L ? L / d : 1; g.visible = true;
    g.position.copy(cam.position).addScaledVector(_a.copy(r.pos).sub(cam.position), s); g.scale.setScalar(r.R * s);
    let o, U;
    if (e < 0) { // carregando o laser, ou a esfera a caminho
      const k = clamp(1 + (rel - r.t0) / r.tv, 0, 1), kk = Math.pow(k, 4.5), fase = 5 * k + 34 * k * k * k, pisca = Math.pow(.5 + .5 * Math.sin(fase * 2), 3); // pisca cada vez mais rápido
      if (r.modo) { _b.copy(r.dir).multiplyScalar(r.R * .995).add(r.pos); asa(0, -.8, -.6, _d); _b.sub(_d).multiplyScalar(kk).add(_d); _d.set(0, -4.5, -24).applyQuaternion(nav.q).multiplyScalar(Math.sin(Math.min(1, k * 1.4) * Math.PI) * .8); _b.add(_d); } // sai devagar da barriga da nave, desce um pouco e dispara
      else { bocas(r, cam, k * k * (1 + .25 * Math.sin(rel * 50))); return; }
      const dn = _b.distanceTo(cam.position), px = _b.sub(r.pos).multiplyScalar(1 / r.R); // em raios do corpo
      if (r.modo) { o = peca(r, 'esfera'); o.position.copy(px); o.scale.setScalar(Math.max(dn * .009, .35 + .75 * Math.min(1, k * 5)) / r.R); o.rotation.set(rel * 2, rel * 3, 0); o.material.uniforms.uB.value = pisca; if (r.bip !== Math.floor((fase * 2 - 1.57) / 6.283)) { r.bip = Math.floor((fase * 2 - 1.57) / 6.283); AudioFX.armaBip && AudioFX.armaBip(k); } }
      o = peca(r, 'clarao', quadro); U = o.material.uniforms; o.position.copy(px); U.uTam.value = Math.max(dn * .085, 7) / r.R * (.55 + .6 * pisca); U.uA.value = .12 + 1.1 * pisca; U.uCor.value.set(0x9a6bff); return;
    }
    tira(r, 'esfera');
    // LASER: da boca dos canhões, embaixo das asas, até o ponto que está rachando
    const eL = (rel - r.t0) / r.lento;
    if (!r.modo && !r.rastro && eL < BOOM + .25 && nav.on) {
      const a = Math.min(1, eL * 8) * clamp((BOOM + .25 - eL) * 5, 0, 1) * (.9 + .1 * Math.sin(rel * 60));
      for (const [k, x] of [['laser', 0], ['laser2', 1]]) {
        o = peca(r, k, fita); U = o.material.uniforms; o.position.copy(cam.position).sub(g.position).multiplyScalar(1 / g.scale.x); o.scale.setScalar(1 / g.scale.x); // origem na câmera: sem tremida
        Heroi.boca(x, U.uP0.value).sub(cam.position); U.uP1.value.copy(r.dir).multiplyScalar(r.R).add(r.pos).sub(cam.position); U.uT.value = rel; U.uA.value = a;
      }
      bocas(r, cam, a * (.85 + .15 * Math.sin(rel * 70)));
    } else for (const k of ['laser', 'laser2', 'boca', 'boca2']) tira(r, k);
    const x = r.modo ? e - QUEDA : e - BOOM, rl = r.mesh && r.mesh.userData && r.mesh.userData.rel, topo = r.tipo === 'terra' ? 1 + Planetas.AMP / r.R * 1.05 : rl && rl.S ? 1.004 + rl.S.A * .8 / r.R : 1.004;
    if (!r.luzS) r.luzS = V(0, 1, 0);
    // crosta rachando
    if (x < 0) { o = peca(r, 'rachas'); U = o.material.uniforms; o.scale.setScalar(topo * K * (1 + .036 * (1 - K))); U.uDir.value.copy(r.dir); U.uT.value = e; U.uF.value = r.modo ? clamp(e / QUEDA * 1.1, 0, 1) : clamp(e / BOOM, 0, 1); } else tira(r, 'rachas');
    if (!r.modo) {
      if (x < 0) { o = peca(r, 'clarao', quadro); o.position.copy(r.dir).multiplyScalar(topo); U = o.material.uniforms; U.uTam.value = Math.min(.35 + .5 * e / BOOM, (.25 + .3 * e / BOOM) * Math.max(60, _d.copy(r.dir).multiplyScalar(r.R * topo).add(r.pos).distanceTo(cam.position)) / r.R) * (1 + .12 * Math.sin(rel * 47)); /* visto de perto do chão ele não pode ser maior que a vista */ U.uA.value = .8 + .7 * e / BOOM; U.uCor.value.set(0xff7a30); } // onde o laser entra
      if (x >= 0 && x < 34) { o = peca(r, 'bola'); U = o.material.uniforms; const rb = 1.02 + 3.1 * (1 - Math.exp(-x * .17)) + .25 * (1 - Math.exp(-x * 3)); o.scale.setScalar(rb); U.uCam.value.copy(cam.position).sub(r.pos).multiplyScalar(1 / (r.R * rb)); U.uT.value = x; U.uH.value = .16 + 1.25 * Math.exp(-x * .13); U.uO.value = clamp(x / 26, 0, .8); U.uA.value = 1 - suave(16, 34, x); U.uAz.value = r.astro ? 1 : 0; } else tira(r, 'bola');
      if (x >= 0 && x < 11) { o = peca(r, 'casca'); o.scale.setScalar(1 + 1.15 * x); o.material.uniforms.uA.value = 1.3 * Math.pow(1 - x / 11, 1.6);
        o = peca(r, 'onda', quadro); o.quaternion.copy(qz.setFromUnitVectors(Z, _d.copy(r.dir).addScaledVector(_b.set(.3, .9, -.2), 1.3).normalize())); o.scale.setScalar(2 * (1 + 1.9 * x)); o.material.uniforms.uA.value = Math.pow(1 - x / 11, 1.3); } else { tira(r, 'casca'); tira(r, 'onda'); }
      if (x >= 0 && x < 9) { o = peca(r, 'clarao', quadro); o.position.set(0, 0, 0); U = o.material.uniforms; U.uTam.value = 7 + 9 * (1 - Math.exp(-x * 5)); U.uA.value = (ultra ? 1.05 : 1.5) * Math.exp(-x * 1.15); U.uCor.value.set(r.astro ? 0xcfe2ff : 0xffcf94); } else if (x >= 9) tira(r, 'clarao');
    } else {
      const c = .6 * suave(.35, .92, e / QUEDA); // o vazio cresce no centro; aparece quando a crosta encolhe até ele
      const z = r.inst ? x - VIDA : -1;
      if (!r.inst && x > -.8) { o = peca(r, 'bn'); U = o.material.uniforms; o.scale.setScalar(RH * (.35 + .65 * suave(-.8, 5, x))); U.uT.value = rel; U.uA.value = suave(-.8, .4, x); U.uB.value = ultra ? 1.6 : 1.15; }
      if (r.inst && x > -.8 && z < 0) { o = peca(r, 'buraco', quadro); U = o.material.uniforms; const q = clamp(x / VIDA, 0, 1), treme = r.inst ? 1 + (.03 + .13 * q * q) * (Math.sin(rel * (9 + 14 * q)) * .6 + Math.sin(rel * 23.7 + 1.3) * .4) : 1; U.uT.value = rel; U.uTam.value = (r.inst ? RI * vivo(x) : RH) / .16 * treme * (1 + .6 * Math.exp(-Math.max(x, 0) * 1.6)); U.uA.value = suave(-.8, .2, x); U.uI.value = r.inst ? .35 + .9 * q : 0; } else tira(r, 'buraco');
      if (e > QUEDA * .35 && x < .4) { o = peca(r, 'nucleo', quadro); U = o.material.uniforms; U.uT.value = e; U.uTam.value = c; U.uA.value = suave(.35, .6, e / QUEDA); } else tira(r, 'nucleo');
      if (r.inst && z >= 0 && z < 20) { // desintegrou: clarão, casca, uma bola de gás azulada e a onda
        if (z < 20) { o = peca(r, 'bola'); U = o.material.uniforms; const rb = .3 + 1.5 * (1 - Math.exp(-z * .3)); o.scale.setScalar(rb); U.uCam.value.copy(cam.position).sub(r.pos).multiplyScalar(1 / (r.R * rb)); U.uT.value = z; U.uH.value = .16 + 1.3 * Math.exp(-z * .28); U.uO.value = clamp(z / 14, 0, .8); U.uA.value = 1 - suave(8, 20, z); U.uAz.value = 1; }
        if (z < 11) { o = peca(r, 'casca'); o.scale.setScalar(.2 + 1.15 * z); o.material.uniforms.uA.value = 1.2 * Math.pow(1 - z / 11, 1.6);
          o = peca(r, 'onda', quadro); o.quaternion.copy(qz.setFromUnitVectors(Z, _d.copy(r.dir).addScaledVector(_b.set(.3, .9, -.2), 1.3).normalize())); o.scale.setScalar(2 * (.2 + 1.9 * z)); o.material.uniforms.uA.value = Math.pow(1 - z / 11, 1.3); } else { tira(r, 'casca'); tira(r, 'onda'); }
        if (z < 7) { o = peca(r, 'clarao', quadro); o.position.set(0, 0, 0); U = o.material.uniforms; U.uTam.value = 4 + 7 * (1 - Math.exp(-z * 5)); U.uA.value = 1.3 * Math.exp(-z * 1.3); U.uCor.value.set(0xc9c4ff); } else tira(r, 'clarao');
      } else if (r.inst && z >= 20) { for (const k of ['bola', 'casca', 'onda', 'clarao']) tira(r, k); }
      else if (x >= 0 && x < 2.5) { o = peca(r, 'clarao', quadro); o.position.set(0, 0, 0); U = o.material.uniforms; U.uTam.value = 2.5 + 3 * x; U.uA.value = .9 * Math.exp(-x * 2.4); U.uCor.value.set(0xc9b8ff); o = peca(r, 'casca'); o.scale.setScalar(.2 + 2.4 * x); o.material.uniforms.uA.value = .7 * (1 - x / 2.5); } else { tira(r, 'clarao'); tira(r, 'casca'); }
    }
    // pedaços: na explosão a partir do estouro; no colapso, os poucos que escapam no meio da queda. Ficam para sempre.
    const eP = r.modo ? e - QUEDA * .55 : x;
    if (eP > 0) {
      if (!f.pedras) { geometrias(); o = peca(r, 'pedras', r.modo ? gC : gP); o.material.uniforms.uCor.value.set(r.cor); if (r.astro) o.material.uniforms.uCor.value.set(0x4a3a34); o.renderOrder = 0; }
      U = f.pedras.material.uniforms; U.uE.value = eP; U.uXc.value.setScalar(r.brilho * .5); U.uTam.value = (r.astro ? .45 : 1) * suave(0, 2.2, eP); // saem de dentro do clarão
      U.uSol.value.copy(r.luzS).transformDirection(cam.matrixWorldInverse); U.uLz.value = r.luzK === undefined ? 1 : r.luzK;
    }
    const zB = r.inst ? x - VIDA : -1;
    if (zB >= 0 && zB < 200) { o = peca(r, 'brasas'); U = o.material.uniforms; o.scale.setScalar(.6); U.uE.value = zB; U.uModo.value = 0; U.uK.value = 1; U.uPx.value = Cena.ren.domElement.height / (2 * Math.tan(cam.fov * Math.PI / 360)); U.uA.value = 1; }
    else if (r.modo ? e > .3 && x < 0 : x >= 0 && x < 260) { o = peca(r, 'brasas'); U = o.material.uniforms; U.uE.value = r.modo ? e : x; U.uModo.value = r.modo ? 1 : 0; U.uK.value = K; U.uPx.value = Cena.ren.domElement.height / (2 * Math.tan(cam.fov * Math.PI / 360)); U.uA.value = r.modo ? suave(0, 2, e) : 1; } else tira(r, 'brasas');
  }
  // luz dos mundos: a estrela que ainda chega a cada um, mais o clarão das explosões perto dele
  function iluminar(dt) {
    let algum = false; for (const r of regs) if (r.brilho > .02) algum = true;
    const astroMorreu = regs.some(r => r.astro);
    for (const b of alvos) {
      const U = uniDe(b); if (!U && !b.morre) continue;
      const s0 = casa(b), s = s0 && s0.estrela ? s0 : null; let k = 1, fonte = Espaco.solPos;
      if (b.sis && b.sis.bn) fonte = b.sis.bn.pos; // iluminados pelo disco do buraco negro
      else if (s) { k = luzDe(s.reg, b.pos); fonte = s.pos; if (s.bin && k < .7) { const kb = .7 * luzDe(s.regB, b.pos); if (kb > k) { k = kb; fonte = s.bin.pos; } } }
      else k = luzDe(rSol, b.pos);
      if (b.morre) { b.luzK = k; (b.luzS || (b.luzS = V())).copy(fonte).sub(b.pos).normalize(); }
      if (!U) continue;
      if (s && s.bin && fonte === s.bin.pos && b.pl) b.pl.solU.value.copy(fonte).sub(b.pos).normalize();
      U.uLz.value = (b.pl && b.pl.escuro || 1) * k * (b.morre && b.modo ? .25 + .75 * raio(b.e) : 1);
      const cs = b.tipo === 'terra' ? Espaco.brilhoTerra : b.pl.casca; if (cs) { const I = cs.material.uniforms.uInt; if (b.uInt0 === undefined) b.uInt0 = I.value; I.value = b.uInt0 * (.06 + .94 * k); }
      if (algum || b.xOn) { let m = 0, mr = null; for (const r of regs) if (r !== b && r.brilho > .02) { const dd = b.pos.distanceTo(r.pos), I = clar(r, eDe(r, r.astro ? dd : 0)) * Math.min(1.6, Math.pow(r.R * (r.astro ? 430 : 14) / dd, 1.4)); if (I > m) { m = I; mr = r; } }
        b.xOn = m > .003; if (b.xOn) { U.uXd.value.copy(mr.pos).sub(b.pos).normalize(); corX.copy(mr.luzA ? mr.luzA.cor : Astros.lista[0].cor); U.uXc.value.set(corX.r, corX.g, corX.b).multiplyScalar(m); } else U.uXc.value.set(0, 0, 0); }
    }
    if (astroMorreu && rSol.morre && !rTerra.fim) { // sem Sol a Terra congela: o gelo desce dos polos até o equador em ~5 min
      if (luzDe(rSol, rTerra.pos) < .05) tempoSemSol += dt; const U = uniDe(rTerra); if (rTerra.cap0 === undefined) rTerra.cap0 = U.uCap.value; U.uCap.value = Utils.lerp(rTerra.cap0, -.15, suave(0, 300, tempoSemSol));
    }
  }

  // ---------- SEMENTE: um mundo novo ----------
  const TIPOS = ['vivo', 'oceano', 'deserto', 'gelo', 'lava', 'vivo', 'gelo', 'deserto', 'oceano', 'vivo', 'gas'], TAMN = Object.fromEntries(Object.entries({ vivo: [10800, 21000], oceano: [10800, 21000], deserto: [6600, 18000], lava: [7200, 18000], gelo: [10800, 21000], gas: [13500, 24000] }).map(([n, l]) => [n, l.map(v => v * Config.K)])), MAXN = 6, FORMA = 13;
  const CLIMA = { vivo: 'mundo vivo', oceano: 'mundo oceânico', deserto: 'mundo desértico', lava: 'mundo de lava', gelo: 'mundo de gelo', gas: 'gigante de gás' };
  const brotos = [], criados = []; // brotos: nascendo agora · criados: prontos (vão para o save)
  function nomear(h) { const A1 = ['Ve', 'Ka', 'No', 'Ze', 'Ari', 'Lu', 'Tor', 'Ela', 'Mi', 'Osi', 'Ny', 'Qua'], B1 = ['lo', 'ri', 'the', 'na', 'dor', 'xi', 'ma', 'ru'], C1 = ['ra', 'n', 'ria', 's', 'th', 'lia', 'x', 'mos']; for (let k = 0; k < 40; k++) { const n = A1[Math.floor(h(k * 3) * 12)] + B1[Math.floor(h(k * 3 + 1) * 8)] + C1[Math.floor(h(k * 3 + 2) * 8)]; if (!porNome[n]) return n; } return 'Mundo ' + (criados.length + 1); }
  // onde o mundo nasceria: nos destroços mais próximos ou, sem eles, no vazio à frente da nave. Devolve { pos, de } ou { nao: motivo }
  function terreno(pos, nose, dist = 78000 * Config.K) {
    if (criados.filter(c => !c.alvo.morre).length + brotos.length >= MAXN || criados.length >= 14) return { nao: 'já criou mundos demais' };
    let de = null, m = 1e300; for (const r of regs) { if (r.modo && !(r.inst && !r.poco) || !r.fim || r.astro || r.usado || rel - r.t0 < 12) continue; const d = pos.distanceTo(r.pos); if (d < Math.max(r.R * 9, 9000) && d < m && !conflito(r.pos, clamp(r.R, 4200 * Config.K, 48000 * Config.K), r)) { m = d; de = r; } }
    if (de) return { pos: de.pos.clone(), de };
    const p = V().copy(pos).addScaledVector(nose, dist), nao = conflito(p, 24000 * Config.K, null); return nao ? { nao } : { pos: p }; // 24000 × K: o maior que pode nascer no vazio
  }
  // Um mundo não pode nascer dentro de outro, nem colado, nem no caminho de ninguém: corpos (com folga para os anéis), rotas das luas, estação, sede e buracos negros
  const vizinho = p => { // o planeta que o mundo novo acompanha: o mais próximo no mesmo sistema (se for outro mundo criado, o mesmo que ele segue)
    let v = null, m = 9e6 * Config.KD; for (const b of [...alvos, ...brotos.filter(n => !n.nasceu).map(n => ({ pl: n.pl, sis: n.sys, pos: n.pos, tipo: 'planeta', R: n.R }))]) { if (b.tipo !== 'planeta' && b.tipo !== 'terra' || (b.sis && b.sis.estrela && b.sis.ativo === false)) continue; const d = b.pos.distanceTo(p); if (d < m) { m = d; v = b; } }
    return v && v.sis && v.sis.criado ? v.sis.segue ? { pl: v.sis.segue, sis: v.sis.hospede } : v.sis.solar && p.distanceTo(Cosmos.CENTRO) < 9e6 * Config.KD ? { tipo: 'terra' } : null : v && (v.tipo === 'terra' || v.pl.emTerra) ? { tipo: 'terra' } : v;
  };
  function conflito(p, tam, de) {
    const folga = tam * 2.6 + 400;
    for (const b of Profundo.buracos) if (b.pos.distanceTo(p) < b.Rh * 45 + folga) return 'buraco negro por perto';
    for (const b of alvos) { if (b === de || (b.morre && b.fim) || (b.sis && b.sis.estrela && !b.astro && b.sis.ativo === false)) continue; if (b.pos.distanceTo(p) < b.R0 * (b.astro ? 4 : 2.6) + folga) return 'muito perto de ' + b.nome; }
    for (const n of brotos) if (n.pos.distanceTo(p) < n.R * 2.6 + folga) return 'outro mundo está nascendo';
    // rotas: quem gira em volta do mesmo centro passa por toda a circunferência, então o que conta é a distância até ela
    const v = vizinho(p), rT = p.distanceTo(Cosmos.CENTRO), rota = (raio, r) => Math.abs(rT - raio) < r + folga;
    if (v && v.tipo === 'terra') { for (const b of alvos) if (b.tipo === 'planeta' && b.pl.emTerra && !(b.morre && b.fim) && b !== de && rota(b.pos.distanceTo(Cosmos.CENTRO), b.R0 * 2.6)) return 'rota da Lua'; if (rota(Absocorp.sede.mesh.position.distanceTo(Cosmos.CENTRO), 3000)) return 'rota da ABSOCORP'; if (Cosmos.estacaoViva && rota(Cosmos.raioEstacao(), 1500)) return 'rota da estação'; }
    else if (v && v.pl) { const d = p.distanceTo(v.pl.mesh.position); for (const lu of v.pl.luas) if (!(de && de.lu === lu) && Math.abs(d - lu.dist) < lu.r * 2 + folga) return 'rota de uma lua'; }
    return '';
  }
  function plantar(t, nave) {
    if (!t || t.nao) return null; const seed = 5000 + Math.floor(Math.random() * 90000), h = k => Utils.hash(seed + k, 311), tipo = TIPOS[Math.floor(h(1) * TIPOS.length)], fx = TAMN[tipo], tam = t.de ? clamp(t.de.R * (.75 + h(2) * .25), 4200 * Config.K, 48000 * Config.K) : fx[0] + h(2) * (Math.min(fx[1], (20400 + (tipo === 'gas' ? 3600 : 0)) * Config.K) - fx[0]);
    let hosp = null; for (const s of Cosmos.sistemas) if (s.estrela && s.ativo && s.pos.distanceTo(t.pos) < 1.2e8 * Config.KD) hosp = s; if (!hosp && t.pos.distanceTo(Espaco.solPos) < 48e7 * Config.KD) hosp = Cosmos.sistemas[0];
    const o = { nome: nomear(k => h(20 + k)), tipo, tam: Math.round(tam), seed }, solar = !!hosp && !hosp.estrela, v = hosp ? t.de && t.de.tipo === 'planeta' && !t.de.pl.emTerra && !t.de.pl.criado ? t.de : vizinho(t.pos) : null, segue = v && v.pl && v.tipo !== 'terra' ? v.pl : null, off = V().copy(t.pos).sub(segue ? segue.mesh.position : solar ? Cosmos.CENTRO : V());
    if (solar) off.applyQuaternion(Espaco.qDia.clone().invert()); const n = materializar(o, off, segue, hosp); if (t.de) t.de.usado = true;
    Object.assign(n, { t0: rel, ini: V().copy(nave), sem: h(9) * 40, brilho: 0, nasceu: false }); n.alvoCor = n.cor; brotos.push(n); AudioFX.armaTiro && AudioFX.armaTiro(1, 1.6); return n;
  }
  function materializar(o, off, segue, hosp) {
    const { sys, pl } = Cosmos.nascer({ ...o, off, segue, solar: !!hosp && !hosp.estrela, hospede: hosp }), m = pl.mesh.material.uniforms;
    return { o, id: o.nome, nome: o.nome, sys, pl, R: pl.R, pos: pl.mesh.position, mesh: pl.mesh, hosp, cor: m.uB.value.clone().lerp(m.uA.value, .5) };
  }
  function registrar(n) { // passa a ser um corpo como os outros (também pode ser destruído)
    n.alvo = novo({ id: n.nome, nome: n.nome, tipo: 'planeta', sis: n.sys, pl: n.pl, corpo: n.pl, R: n.pl.R, pos: n.pos, mesh: n.mesh, cor: n.cor }); criados.push(n); for (const r of regs) if (r.mundos && casa(n.alvo) === (r.tipo === 'sol' ? Cosmos.sistemas[0] : r.sis)) r.mundos.push(n.alvo);
  }
  // a explosão ao contrário: os pedaços voltam, a bola derretida cresce, a crosta esfria e o ar aparece
  function brotar(n, dt, cam) {
    const e = rel - n.t0, IDA = 1.6, k = suave(0, 1, (e - IDA - 1.5) / 8), d = cam.position.distanceTo(n.pos); let o, U;
    if (!n.fx) { n.fx = { g: new THREE.Group() }; scene.add(n.fx.g); }
    const g = n.fx.g; g.position.copy(n.pos); g.scale.setScalar(n.R); g.visible = true; const pl = n.pl, f = Math.max(0, 1 - (e - FORMA) / 14);
    n.mesh.scale.setScalar(Math.max(k, 1e-4)); if (k <= .001) n.mesh.visible = false; pl.farol.visible = false;
    if (pl.casca) { const I = pl.casca.material.uniforms.uInt; if (n.int0 === undefined) n.int0 = I.value; I.value = n.int0 * suave(0, 1, (e - 9) / 9); if (e < 9) pl.casca.visible = false; } for (const x of n.mesh.children) x.visible = e > FORMA; // anéis por último
    n.brilho = suave(0, 1, (e - IDA) / 2) * f * (.5 + .7 * Math.exp(-Math.pow((e - 10.5) / 1.1, 2)));
    if (e < IDA) { const q = Math.pow(e / IDA, 2.2); _b.copy(n.pos).sub(n.ini).multiplyScalar(q).add(n.ini); const dn = _b.distanceTo(cam.position); _b.sub(n.pos).multiplyScalar(1 / n.R);
      o = peca(n, 'esfera'); o.position.copy(_b); o.scale.setScalar(Math.max(dn * .009, 1) / n.R); o.material.uniforms.uB.value = 1; o = peca(n, 'clarao', quadro); o.position.copy(_b); U = o.material.uniforms; U.uTam.value = Math.max(dn * .08, 7) / n.R; U.uA.value = .9; U.uCor.value.set(0x7dffc8); return; }
    tira(n, 'esfera'); const x = e - IDA;
    if (!n.som) { n.som = true; AudioFX.armaColapso && AudioFX.armaColapso(9, .8); }
    if (e < FORMA) { o = peca(n, 'pedras', gP); o.renderOrder = 0; U = o.material.uniforms; U.uCor.value.copy(n.cor); U.uE.value = Math.max(0, 30 * Math.pow(1 - clamp(x / 10.5, 0, 1), 1.7)); U.uTam.value = suave(0, 1.2, x) * (1 - suave(.75, 1, x / 10.5)); U.uXc.value.setScalar(n.brilho * .6); U.uSol.value.copy(pl.solU.value).transformDirection(cam.matrixWorldInverse);
      o = peca(n, 'brasas'); U = o.material.uniforms; U.uE.value = x; U.uModo.value = 1; U.uK.value = Math.max(k, .25); U.uPx.value = Cena.ren.domElement.height / (2 * Math.tan(cam.fov * Math.PI / 360)); U.uA.value = suave(0, 1.5, x) * (1 - suave(9, 11.4, x)); } else { tira(n, 'pedras'); tira(n, 'brasas'); }
    o = peca(n, 'clarao', quadro); o.position.set(0, 0, 0); U = o.material.uniforms; if (e < FORMA + 2) { U.uTam.value = .4 + 2.6 * k; U.uA.value = .9 * suave(0, 1.5, x) * (1 - suave(FORMA - 2, FORMA + 2, e)) * (1 - .5 * k); U.uCor.value.set(0xffa860); } else tira(n, 'clarao');
    if (k > .001) { o = peca(n, 'rachas'); o.scale.setScalar(Math.max(k, 1e-4) * 1.006); U = o.material.uniforms; U.uDir.value.copy(pl.solU.value); U.uT.value = e * .4; U.uF.value = .97 * f; }
    if (e >= FORMA && !n.nasceu) { n.nasceu = true; registrar(n); if (av.nasceu) av.nasceu(n, false); o = peca(n, 'casca'); }
    if (n.fx.casca) { const y = e - FORMA; if (y < 5) { n.fx.casca.scale.setScalar(1.05 + .5 * y); n.fx.casca.material.uniforms.uA.value = .6 * Math.pow(1 - y / 5, 1.6); } else tira(n, 'casca'); }
    if (f <= 0 && e > FORMA + 6) { limpar(n); if (pl.casca) pl.casca.material.uniforms.uInt.value = n.int0; n.mesh.scale.setScalar(1); brotos.splice(brotos.indexOf(n), 1); }
  }
  const criou = n => [n.o.nome, n.o.tipo, n.o.tam, n.o.seed, n.sys.off.toArray().map(Math.round), n.hosp ? n.hosp.nome : '', n.sys.segue ? n.sys.segue.nome : ''];
  const guardarNovos = () => [...criados, ...brotos.filter(n => !n.nasceu)].map(criou);
  function carregarNovos(l, k = 1) { /* k: partida da escala antiga (mundo e distância crescem juntos) */ for (const [nome, tipo, tam0, seed, p0, h, seg] of Array.isArray(l) ? l.slice(0, 14) : []) { const tam = tam0 * k, kp = seg || h === 'Solar' ? k : k > 7 ? Config.KD : k > 1 ? 3 : 1, p = Array.isArray(p0) ? p0.map(v => v * kp) : p0; if (porNome[nome] || !TAMN[tipo] || !(tam > 0) || !Array.isArray(p)) continue; const hosp = Cosmos.sistemas.find(s => s.nome === h) || null, n = materializar({ nome, tipo, tam, seed }, V().fromArray(p), hosp && seg ? hosp.planetas.find(x => x.nome === seg) || null : null, hosp); registrar(n); if (av.nasceu) av.nasceu(n, true); } }

  // ---------- alvo e save ----------
  function mirar(pos, nose) { // o corpo perto da nave que está mais na frente dela
    let m = null, mk = 1e9;
    for (const r of alvos) {
      if (r.morre || (r.sis && r.sis.estrela && !r.astro && r.sis.ativo === false)) continue;
      const d = _a.copy(r.pos).sub(pos).length(), al = d - r.R; if (al > Math.max(r.R * (r.astro ? 7 : 6), 3500)) continue;
      const ang = Math.max(0, Math.acos(clamp(_a.dot(nose) / Math.max(d, 1), -1, 1)) - Math.asin(Math.min(1, r.R / Math.max(d, r.R)))), k = ang * 2 + Math.max(0, al) / Math.max(r.R * 6, 3500) + .6 * (1 - Math.min(1, r.R / d * 5)); /* o que aparece grande ganha da luazinha ao lado */ if (k < mk) { mk = k; m = r; }
    }
    return m;
  }
  function chegada(p) { // segundos até a próxima onda de choque alcançar este ponto (Infinity: nenhuma a caminho)
    let m = Infinity; for (const r of regs) { if (r.passou || r.modo && !r.inst) continue; const T = rel - r.t0 - estouro(r) * r.lento, d = p.distanceTo(r.pos), v = r.frente ? VF : r.R * 1.15 / r.lento; if (!r.frente && (T > 36 || d > r.R * 40)) continue; m = Math.min(m, Math.max(0, d - r.R) / v - T); }
    return m;
  }
  const guardar = () => regs.map(r => [r.id, r.modo ? 1 : 0, Math.round(Math.max(0, rel - r.t0)), +r.sem.toFixed(1), r.dir.toArray().map(n => +n.toFixed(2)), Math.round(r.d0), r.frente ? 1 : 0, r.usado ? 1 : 0]);
  function carregar(lista) { // já aconteceu: sem som, sem clarão; restam os pedaços e as consequências
    for (const [id, modo, t, sem, dir, d0, frente, usado] of Array.isArray(lista) ? lista : []) {
      const r = porNome[id]; if (!r || r.morre) continue; const lento = lentidao(r), t1 = Math.max(+t || 0, (modo ? QUEDA + 3 + (instavel(r) ? VIDA : 0) : BOOM + 14) * lento); // quem fechou o jogo no meio volta com o fato consumado
      consumar(r, modo, t1, lento, d0, dir, sem); r.frente = !!frente; r.usado = !!usado;
    }
    for (const r of [...regs]) if (r.frente) { const T = (rel - r.t0) - BOOM * r.lento; for (const b of doSistema(r)) { const q = (r.R + VF * T - distF(b)) / VF; if (q > 0 && b.R < GIGANTE && !b.morre) { consumar(b, 0, Math.max(q, (BOOM + 14) * lentidao(b)), lentidao(b), 0, null, b.R % 40); b.rastro = true; } } } // o que a frente já alcançou
  }
  function consumar(r, modo, t1, lento, d0, dir, sem) {
      Object.assign(r, { morre: true, velho: true, passou: true, som: true, somF: true, modo: modo ? 1 : 0, inst: !!modo && instavel(r), t0: rel - t1, tv: 1, d0: +d0 || r.R * 2, dir: V().fromArray(dir || [0, 1, 0]), ini: V(), lento, sem: +sem || 0, fim: false, fx: null, tSolto: t1 });
      regs.push(r); if (r.modo && r.corpo) r.corpo.R = r.R; morrer(r, true); if (r === rSol) tempoSemSol = Math.max(0, t1 - (Espaco.DSOL - r.d0) / C);
  }
  // luz que chega à nave: normal enquanto nenhuma estrela morreu; depois, conforme quem sobrou no céu
  const fatorLuz = A => A.fx ? clamp(A.pot, .15, ultra ? 4.5 : 3) : regs.some(r => r.astro) ? A.d < 1e8 * Config.KD ? clamp(A.pot * 25, .04, 1) : clamp(A.pot, .04, .12) : 1; // sem estrela por perto resta a luz das outras
  for (const a of Astros.lista) { const r = a.nome === 'Sol' ? rSol : porNome[a.nome + '*']; if (r) a.f = () => r.morre ? brilhoAstro(r, eDe(r, a.d)) : 1; }
  return { instavel, terreno, plantar, criados, brotos, CLIMA, guardarNovos, carregarNovos, alvos, regs, chegada, mirar, disparar, passo, aquecer, guardar, carregar, fatorLuz, luzDe, ligar: a => { av = a; }, de: id => porNome[id], get relogio() { return rel; }, BOOM, QUEDA, C, VF };
})();
