'use strict';
/* ============================================================
   MÓDULO: Nuvens — nuvens volumétricas de todos os mundos com ar (ULTRA)
   Caminho de um quadro:
     1) preparar(): numa imagem menor, o raio de cada pixel atravessa a camada somando densidade (ruído 3D) e, em cada ponto, outro raio
        curto vai até o Sol. Guarda a cor e TRÊS distâncias: média, onde a nuvem começa e onde termina. Acumula entre quadros.
     2) a "folha" desenha essa imagem dentro da cena, depois do chão e antes de anéis e chamas. Ela lê a profundidade do que já foi
        desenhado e mostra só o pedaço da nuvem que está NA FRENTE (antes, uma montanha no meio da nuvem apagava a nuvem inteira).
     3) traco.js usa o mesmo cálculo (VIS) para não escurecer duas vezes, e a mesma densidade (DENS) para a sombra no chão.
   Perto da luz a imagem se comprime para a frente (Relat): o raio é "desentortado" antes de andar, então a nuvem gruda no planeta.
   Pesou: voltam as nuvens leves (planetas.js). Enquanto este módulo está ligado, elas nunca aparecem.
   ============================================================ */
const Nuvens = (() => {
  const { ren, scene, cam } = Cena;
  // cada mundo com ar tem a sua camada: b/t = base e topo (u acima do chão) · cob = cobertura · tom = cor · carga = quão escura e elétrica
  const TERRA = { b: 300, t: 1050, cob: .5, tom: [1, 1, 1] }, MUNDOS = { Terra: TERRA,
    'Vênus': { b: 380, t: 860, cob: 1, tom: [1.05, .84, .5] }, 'Júpiter': { b: 260, t: 1100, cob: .62, tom: [1.02, .84, .66] }, 'Saturno': { b: 260, t: 900, cob: .5, tom: [1.04, .92, .7] },
    'Urano': { b: 260, t: 640, cob: .3, tom: [.74, 1, 1.02] }, 'Netuno': { b: 260, t: 760, cob: .45, tom: [.56, .74, 1.1] }, 'Marte': { b: 420, t: 540, cob: .08, tom: [1.05, .82, .66] } };
  // TAMANHO REAL (Terra, volumétricas): a conta inteira é feita numa escala menor e esticada ESC vezes (uNvE). Base a 1500 u (1 km), topo até 5250 u (3,5 km), cada nuvem 5 vezes mais larga, pelo mesmo custo.
  // Tudo que entra na conta (câmera, raio do mundo, vento, raio elétrico) é dividido por uNvE; o que sai em distância (tZ) é multiplicado por quem lê (uNvZ, o mesmo valor). Relevo e rastro da nave vivem no tamanho do jogo: p*uNvE
  const ESC = 5;
  // camada de um mundo: vale para as volumétricas e para as leves (nuvleve.js)
  function camada(c) {
    let k = MUNDOS[c.nome]; const rN = c.mesh.userData && c.mesh.userData.rel; if (!k && rN && rN.S && rN.S.nuv) k = rN.S.nuv; // nuvens sorteadas: altura, quantidade e cor
    if (!k) { const a = new THREE.Color(c.atmoCor || 0xffffff), t = [a.r, a.g, a.b].map(v => .55 + .55 * v); k = c.tipo === 'gas' ? { b: 260, t: 950, cob: .55, tom: t } : c.tipo === 'lava' ? { b: 320, t: 760, cob: .6, tom: [.5, .4, .36] } : c.tipo === 'oceano' ? TERRA : { b: 380, t: 580, cob: .22, tom: t }; }
    return k;
  }
  if (!Traco.pode) return { camada, cheia: () => 0, faixa: () => null, esc: () => 1, on: false, ativa: false, preparar() {}, religar() {}, aliviar: () => false, testar: () => null, desligar() { return false; }, u: null };
  let on = Cena.op.nuvens === 'volume', ativa = false, grau = 0, pesa = 0, folga = 0, esp = 0, desceu = 99, firme = 0;
  const por = g => { grau = g; fq = [1, .75, .56, .42][g]; U.uPas.value = [84, 70, 56, 44][g]; esp = 1; pesa = folga = 0; };
  const T = 64;
  let mundo = null, piscou = 0; const nubG = new THREE.Vector3();
  // ruído 3D que se repete sem emenda: r = manchas (3 oitavas), g = bolhas (células), feito uma vez
  const tex = (() => {
    const d = new Uint8Array(T * T * T * 2); let s = 9301; const rnd = () => ((s = Math.imul(s, 1103515245) + 12345 & 0x7fffffff) / 0x7fffffff);
    const oit = [4, 8, 16].map(n => ({ n, v: Float32Array.from({ length: n ** 3 }, rnd) })), cel = [5, 10].map(n => ({ n, v: Float32Array.from({ length: n ** 3 * 3 }, rnd) }));
    const f3 = t => t * t * (3 - 2 * t); let o = 0;
    for (let z = 0; z < T; z++) for (let y = 0; y < T; y++) for (let x = 0; x < T; x++) {
      let a = 0, w = .57; for (const { n, v } of oit) { const X = x / T * n, Y = y / T * n, Z = z / T * n, i = X | 0, j = Y | 0, k = Z | 0, u = f3(X - i), t = f3(Y - j), q = f3(Z - k), i1 = (i + 1) % n, j1 = (j + 1) % n * n, k1 = (k + 1) % n * n * n, J = j * n, K = k * n * n;
        a += w * ((((v[i + J + K] * (1 - u) + v[i1 + J + K] * u) * (1 - t) + (v[i + j1 + K] * (1 - u) + v[i1 + j1 + K] * u) * t)) * (1 - q) + ((v[i + J + k1] * (1 - u) + v[i1 + J + k1] * u) * (1 - t) + (v[i + j1 + k1] * (1 - u) + v[i1 + j1 + k1] * u) * t) * q); w *= .5; }
      let b = 0, wb = .65; for (const { n, v } of cel) { const X = x / T * n, Y = y / T * n, Z = z / T * n, i = X | 0, j = Y | 0, k = Z | 0; let m = 9;
        for (let e = -1; e < 2; e++) for (let f = -1; f < 2; f++) for (let g = -1; g < 2; g++) { const c = ((i + e + n) % n + (j + f + n) % n * n + (k + g + n) % n * n * n) * 3, p = i + e + v[c] - X, q = j + f + v[c + 1] - Y, r = k + g + v[c + 2] - Z, l = p * p + q * q + r * r; if (l < m) m = l; }
        b += wb * Math.max(0, 1 - Math.sqrt(m)); wb = .35; }
      d[o++] = Math.min(255, a * 255); d[o++] = Math.min(255, b * 255);
    }
    const t = new THREE.Data3DTexture(d, T, T, T); t.format = THREE.RGFormat; t.type = THREE.UnsignedByteType; t.minFilter = t.magFilter = THREE.LinearFilter; t.wrapS = t.wrapT = t.wrapR = THREE.RepeatWrapping; t.unpackAlignment = 1; t.needsUpdate = true; return t;
  })();
  // u: usado também por traco.js (sombra das nuvens no chão)
  const u = { tN: { value: tex }, uCob: { value: .5 }, uNub: { value: new THREE.Vector4() }, uVen: { value: new THREE.Vector3() }, uCen: { value: new THREE.Vector3() }, uGi: { value: new THREE.Matrix3() }, uSolC: { value: new THREE.Vector3() }, uCs: { value: new THREE.Vector4(1, 1, 2, 1) }, uPl: { value: new THREE.Vector3() }, uHc: { value: new THREE.Vector4(0, 0, 0, 1) }, uRaR: { value: new THREE.Vector3() }, uTom: { value: new THREE.Vector3(1, 1, 1) }, uSu: { value: 0 }, uNvE: { value: 1 }, ...Orografia.u, ...Esteira.vista, uVal: { value: new THREE.Vector4(0, 200, 220, 0) }, ...Raios.u };
  u.uNvZ = u.uNvE;
  // Tudo é medido DA CÂMERA: na escala real o centro do mundo está a milhões de unidades e o float32 da placa não daria conta.
  // uPl: câmera presa ao mundo, em resto de 6400 (todas as escalas do ruído cabem nele) · uHc: câmera acima do chão, da base e do topo da camada; distância ao centro
  // densidade no ponto p (da câmera, no referencial dela) · fino: 0..1, quanto do detalhe pequeno entra (longe entra só a média dele: a forma não muda ao chegar perto)
  const DENS = `precision highp sampler3D;uniform sampler3D tN;uniform float uCob,uSu,uNvE;uniform vec4 uNub;uniform vec3 uVen,uPl;uniform vec4 uCs,uHc,uVal;uniform mat3 uGi;float gCob,gRel;vec3 gLu;
${Orografia.GLSL}
${Esteira.GLSL}
float umid(vec3 p,vec3 l){return uLuK*uLuU>.5?l.b:uNub.w+dot(uNub.xyz,p)*uNvE;} // umidade daquele lugar
float altN(vec3 p){float s=2.*uHc.w*dot(p,-normalize(uCen))+dot(p,p);return uHc.y+s/(uHc.w+sqrt(max(uHc.w*uHc.w+s,0.)));}
float cumu(vec3 p,float fino){gCob=0.;gRel=.5;float h=altN(p)/(uCs.z-uCs.y);if(h<0.||h>1.)return 0.;vec3 s=uPl+uGi*p+uVen;
 // CÚMULO: base reta; a "massa" do lugar (manchas de ~1600 u) diz a que altura o topo chega: no meio uma torre, na borda quase nada. As bolhas (couve-flor) empurram e cavam a superfície
 // uNub: umidade do lugar (meteo.js) e para que lado ela cresce: a nuvem engrossa onde o tempo é ruim, não em volta da nave

 // oro: a montanha manda. Do lado do vento o ar sobe e a nuvem engrossa; atrás do morro ele desce e ela se desfaz (orografia.js)
 float oro=oroN(p*uNvE),cobL=uCob-.34*gLu.r,um=smoothstep(.5,.72,umid(p,gLu)+max(oro,0.)*.05),m=texture(tN,s/6400.).r*.72+texture(tN,s/1600.+.3).r*.28,M=smoothstep(.5,.72,m+cobL*.3-.105+um*.13+smoothstep(.58,.72,umid(p,gLu))*.17/* onde chove o céu fecha */+oro*(oro>0.?.1:.16));gCob=M*(.45+.55*max(um,cobL-.4));if(M<=.01)return 0.;
 vec2 b=texture(tN,s/1280.).rg,c2=texture(tN,s/426.67+.17).rg;if(uSu>.0){float l=length(p);c2=mix(c2,vec2(.45,.42),uSu*smoothstep(900.,2600.,l));b=mix(b,vec2(.5,.45),uSu*.75*smoothstep(3000.,9000.,l));} /* outros mundos (Vênus): visto de cima, o detalhe miúdo virava um granulado sujo */ float bo=(b.g-.42)*.42+(c2.g-.42)*.2,d=M*(.8+.45*b.r)-pow(h,.85)*(.95-.25*um)-.1-(1.-b.g)*um*.12*(1.-smoothstep(0.,.3,h))+(bo>0.?bo*smoothstep(.02,.42,M-h*.3):bo);/* a bolha só cresce onde há massa: sozinha, virava um ovo liso solto no céu */{float lg=length(p);d=min(d,(h-um*.16*b.g-.085*smoothstep(.35,.7,c2.g)*(1.-smoothstep(2500.,9000.,lg)))*mix(9.,1.5,smoothstep(2500.,14000.,lg))-.22*b.r*smoothstep(4000.,16000.,lg));} /* de perto a barriga da nuvem tem gomos; ao longe a base plana de todas as nuvens caía na mesma altura da tela e virava uma linha reta: lá ela é macia e irregular */ if(d<=0.)return 0.;
 {float te=.5+.34*smoothstep(.3,.68,b.r),k=clamp((h-te)/(1.-te),0.,1.);d-=k*k*(.35+.85*k);if(d<=0.)return 0.;} // cada lugar tem o seu teto, e a nuvem afina até ele: cheia até o limite da camada, ela era cortada numa linha reta
 float e=.5;if(fino>.01){vec2 f=texture(tN,s/128.).rg;e=1.-(f.g*.7+f.r*.3);if(fino>.75){vec2 f2=texture(tN,s/45.7142857+.4).rg;e=mix(e,1.-(f2.g*.6+f2.r*.4),.32*smoothstep(.75,1.,fino));}if(uNvE>1.5&&fino>.75){float l=length(p),k3=1.-smoothstep(220.,800.,l);if(k3>.01){vec2 f3=texture(tN,s/14.2857143+.2).rg;e=mix(e,1.-(f3.g*.6+f3.r*.4),.3*k3);float k4=1.-smoothstep(50.,220.,l);if(k4>.01){vec2 f4=texture(tN,s/4.57142857+.7).rg;e=mix(e,1.-(f4.g*.6+f4.r*.4),.22*k4);}}}e=mix(.5,e,fino);} // nuvem esticada: de perto faltava o miúdo
 d-=(e*.46-.115)*(1.-smoothstep(.05,.5,d));
 gRel=smoothstep(.36,.66,mix((1.-e)*.6+c2.g*.4,c2.g*.6+b.g*.4,1.-fino)); // gomo (1) ou vão (0): dá relevo à luz mesmo onde o Sol não chega
 return smoothstep(0.,.13,d)*mix(1.,mix(.06,1.7,smoothstep(.3,.62,1.-e)),fino*.9)*uCs.w;} // por dentro também há fiapos e vãos: cheia por igual, a nave voava num branco chapado
// NUVEM DE VALE: bancos soltos e macios entre as montanhas, a meia encosta; uVal: força, altura do meio (acima da base), meia espessura
float dens0(vec3 p,float fino){gLu=lugar(p*uNvE);float d=cumu(p,fino),sr=uVal.x*gLu.r;if(sr<.01)return d;float l=length(p);if(l>6500.)return d;float al=altN(p),mi=uNvE>1.5?45.:150.,a=(al-clamp(gLu.g/uNvE-(uCs.y-uCs.x),mi,max(mi,uCs.z-uCs.y-190.)))/uVal.z,bo=smoothstep(0.,mi*.8,al)*smoothstep(0.,120.,uCs.z-uCs.y-al);if(abs(a)>1.||bo<=0.)return d; // bo: o banco some antes da base e do topo da camada, onde o raio começa e para. Cortado ali, deixava um risco reto na encosta
vec3 s=uPl+uGi*p+uVen*2.;
 float m=texture(tN,s/1600.+.61).r*.62+texture(tN,s/640.+.23).r*.38,k=smoothstep(.46,.56,m-.24*a*a);if(k<=0.)return d;gCob=max(gCob,.02);vec2 f=texture(tN,s/256.+.4).rg;
 return max(d,k*smoothstep(.12,.7,k*.75+f.r*.45+f.g*.3-.3)*(1.-a*a)*sr*bo*(1.-smoothstep(4200.,6500.,l))*.36);}
float dens(vec3 p,float fino){float d=dens0(p,fino);if(d>0.){float m=sulco(p*uNvE);if(m>0.){vec2 b=texture(tN,(uPl+uGi*p+uVen)/90.).rg;d*=1.-smoothstep(.1,.6,m+(b.r-.5)*.5*(1.-m));}}return d;} // o caminho aberto por quem passou, de borda rasgada
float dens(vec3 p,bool f){return dens(p,f?1.:0.);}`;
  // quanto da nuvem (alfa a) está na frente de algo à distância r: o = (média, começo, fim) ao longo do raio
  // A média diz ONDE está o grosso da nuvem. Supor que ela é igual do começo ao fim pintava sobre o morro um terço da nuvem que está atrás dele, bastando um fiapo de neblina na frente
  const VIS = `uniform float uNvZ;float naFrente(vec3 o,float a,float r){float l=max(o.z-o.y,25.),k=clamp((o.x-o.y)/l,.03,.97);return a*pow(clamp((r-o.y)/l,0.,1.)+1e-6,k/(1.-k));}`;
  const U = { ...u, uP: { value: new THREE.Vector4() }, uPA: { value: new THREE.Vector4() }, uAnt: { value: new THREE.Matrix4() }, tH: { value: null }, tHd: { value: null }, uQ: { value: 0 }, uPas: { value: 84 }, uMis: { value: 1 }, uHaze: Planetas.uHaze, uHazeK: Planetas.uHazeK, uAlt: { value: 0 }, uEsp: { value: 0 }, uRel: { value: new THREE.Vector4() }, uRelA: { value: new THREE.Vector4() } };
  const mat = new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, depthTest: false, depthWrite: false, uniforms: U, vertexShader: 'out vec2 vUv;void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}',
    fragmentShader: `precision highp float;layout(location=0) out vec4 oC;layout(location=1) out vec4 oD;in vec2 vUv;uniform vec3 uCen;${DENS}
uniform vec4 uP,uPA,uRel,uRelA;uniform mat4 uAnt;uniform vec3 uSolC,uHaze,uRaR;uniform sampler2D tH,tHd;uniform float uPas,uQ,uMis,uHazeK,uAlt,uTemp,uEsp;uniform vec4 uRa;uniform vec3 uTom;
vec2 esf(float b,float a){float c=a*(2.*uHc.w-a),h=b*b-c;if(h<0.)return vec2(1e9,-1e9);float q=b>0.?-b-sqrt(h):-b+sqrt(h),z=abs(q)>1e-3?c/q:0.;return vec2(min(q,z),max(q,z));} // a: câmera acima da esfera
vec3 aber(vec3 d,vec3 n,float b){if(abs(b)<1e-4)return d;float c=dot(d,n);vec3 t=d-n*c;float l=length(t);t=l>1e-6?t/l:vec3(0.);c=(c+b)/(1.+b*c);return n*c+t*sqrt(max(0.,1.-c*c));} // aberração (a mesma de Relat); b negativo desfaz
vec2 tela(vec3 p){vec3 q=(uAnt*vec4(p*uNvE,1.)).xyz;return q.xy/(max(-q.z,1e-2)*uPA.xy)*.5+.5;}
void main(){vec3 dA=normalize(vec3((vUv*2.-1.)*uP.xy,-1.)),d=aber(dA,uRel.xyz,-uRel.w);float b=dot(d,-normalize(uCen))*uHc.w;vec2 e=esf(b,uHc.z),i=esf(b,uHc.y),g=esf(b,uHc.x);
float t0=max(e.x,0.),t1=e.y; // trecho do raio dentro da camada
if(uHc.y<0.)t0=max(i.y,0.);else if(i.x>0.&&i.x<1e8)t1=min(t1,i.x);
if(g.x>0.&&g.x<1e8)t1=min(t1,g.x);t1=min(t1,6e4);
if(t1<=t0||t0>=5.6e4){oC=vec4(0.);oD=vec4(6e4,6e4,6e4,1.);return;} // este raio nem passa pela camada: é céu limpo. Buscar o quadro anterior aqui (sem distância certa) copiava nuvem para o espaço ao girar a câmera
vec4 cor=vec4(0.);float dm=0.,w=0.,ini=0.,fim=0.;
{vec3 dl=uGi*d,ol=-(uGi*normalize(uCen));float len=t1-t0,j=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715)))+uQ*.618034),tr=1.;
 // passo: curto perto, cresce com a distância; K garante que o raio chega sempre ao fim da camada (nada "nasce" quando a nave avança)
 const float B=.02;float A=uNvE>1.5?5.:11.;float q0=max(t0,A/B),q1=max(t1,A/B),N=(min(t1,A/B)-min(t0,A/B))/A+log(q1/q0)/B,K=max(1.,N/uPas),t=t0,vaz=0.,ant=t0;
 #define PASSO(x) min(max(A,(x)*B)*K,max(len/20.,A))
 t+=PASSO(t0)*j;
 float mu=dot(d,uSolC),fase=.55+.45*mu*mu+1.5*pow(max(mu,0.),14.);vec3 up0=normalize(ol+dl*(t0/uHc.w));float el=dot(up0,uGi*uSolC),dia=smoothstep(-.1,.18,el);
 vec3 solC=mix(vec3(1.1,.5,.24),vec3(1.1,1.06,1.02),smoothstep(-.02,.3,el))*dia,amb=mix(max(vec3(.025,.035,.07),uHaze*.6),vec3(.46,.58,.78),dia);
 for(int k=0;k<110;k++){if(t>t1||tr<.03)break;float dt=PASSO(t);vec3 L=d*t;float fi=1.-smoothstep(1200.,4200.,t),x=dens(L,fi);
  if(x>.002&&vaz>0.&&t<9000.){float a=ant,b=t;for(int m=0;m<3;m++){float c=(a+b)*.5;if(dens(d*c,fi)>.002)b=c;else a=c;}t=b+dt*.22*j;L=d*t;x=max(dens(L,fi),.0021);} // entrou na nuvem: acha a superfície. Sem isto, os passos compridos deixavam riscos em camadas nela
  if(t<9000.)dt*=mix(.5,1.,smoothstep(.9,.35,tr)); // a casca, que é o que se vê, em passos curtos
  if(x>.002){vaz=0.;float cb=gCob,re=gRel,s=0.,q=9.*(.7+.7*fract(j*7.13+float(k)*.618034));vec3 gLv=gLu;int nl=tr>.35&&t<2600.?5:t<7000.?3:2;for(int m=0;m<nl;m++){s+=dens(L+uSolC*q,0.)*q*.75;q*=nl==5?1.75:nl==3?2.6:5.;} // raio até o Sol
   float cima=0.;if(tr>.3&&t<6000.&&uSu<.5){vec3 u0=-normalize(uCen);cima=dens(L+u0*(70.+50.*j),0.)*110.+dens(L+u0*(230.+130.*j),0.)*220.;} // quanta nuvem há EM CIMA deste ponto: é o que dá forma à barriga dela, onde o Sol não chega
   float h=clamp(altN(L)/(uCs.z-uCs.y),0.,1.),som=mix(1.,mix(mix(.5,.8,smoothstep(.58,.73,umid(L,gLu))),1.32,exp(-cima*.0085)),1.-smoothstep(3500.,6000.,t)),bs=exp(-s*.02)*.85+exp(-s*.0035)*.5,po=1.-exp(-x*4.-.35); // luz direta + a que se espalha lá dentro
   float ch=max(uTemp*(1.-smoothstep(3000.,9000.,t)),smoothstep(.58,.73,umid(L,gLv))); /* quanto chove NAQUELE lugar: a nuvem escura fica onde está a tempestade */
   float cg=ch*smoothstep(.5,.95,cb)*smoothstep(.4,.56,texture(tN,(uPl+uGi*L+uVen)/6400.+.37).r+uTemp*.06); // carga: só nas células grandes e cheias; em volta, a nuvem segue clara
   bs=mix(bs,uSu>0.?bs*.42+.34:bs*bs*bs*.52+.13,uEsp); // vista de cima, do espaço: a luz cheia do Sol estourava tudo num branco só; aqui o topo clareia e os vales escurecem
   vec3 li=(solC*bs*fase*po*1.15+vec3(.075,.095,.15)*(1.-dia)*h*h*(.35+.65*exp(-s*.012))/* noite: a luz do céu nos topos dá volume */+amb*som*(.62+.46*h)*mix(1.,.5+.3*h*h,uEsp))*mix(1.,mix(.58,1.18,re),1.-smoothstep(3000.,9000.,t))*uTom*mix(1.,.27+.6*h*h,cg*smoothstep(0.,.4,x+.2))*mix(vec3(1.),vec3(.4,.43,.48)*mix(.55,1.45,smoothstep(.3,.75,re))+.5*h*h,ch*mix(.92,.5,smoothstep(-300.,150.,uHc.z))); // na tempestade a camada inteira é cinza, mais clara só no topo, que pega sol; vista de cima, no sol, guarda a cor · carregada: base cor de chumbo, topo ainda claro
   li=mix(li,vec3(.94,.99,1.07)*dot(li,vec3(.2126,.7152,.0722)),ch*.8)+vec3(.02,.023,.032)*(1.-dia)*ch*(.6+.8*re); /* à noite, um resto de luz: era preto total */ // na tempestade: chumbo, não azul-marinho
   {float l=dot(li,vec3(.2126,.7152,.0722)),te=.66+.45*pow(max(mu,0.),10.);if(l>.5)li*=(.5+te*(1.-exp((.5-l)/(te*1.35))))/l;} // topo no sol: encosta no branco sem estourar, e o relevo continua aparecendo
   if(uRa.w>.01){vec3 dr=dl*t-uRaR;float r2=dot(dr,dr);float rl=mix(.5,1.35,smoothstep(.3,.8,re))*(.45+.55*po);li+=vec3(.66,.78,1.)*uRa.w*(5.*exp(-r2/5000.)+1.7*exp(-r2/60000.)+.55*exp(-r2/9e5))*rl;} // o raio acende a nuvem por dentro
   float a=1.-exp(-x*dt*mix(.06,.08,cg));if(w<=0.)ini=max(t-dt*.5,0.);fim=t+dt*.5;cor.rgb+=tr*a*li;dm+=t*tr*a;w+=tr*a;tr*=1.-a;ant=t;t+=dt;}
  else{vaz+=1.;ant=t;t+=gCob<=0.&&vaz>1.?max(dt*1.7,min(dt*3.,240.)):vaz>2.?dt*1.7:dt;}} // céu vazio: anda mais depressa
 cor.a=1.-tr;cor/=mix(1.,1.-tr,smoothstep(.12,.03,tr)); /* o raio para com 3% por somar: num disco de Sol isso ainda brilhava através da nuvem fechada */ if(w>0.){dm/=w;float hz=1.-exp(-dm*uHazeK*.55*mix(1.,uNvE,.35));cor.rgb=mix(cor.rgb,uHaze*cor.a,clamp(hz,0.,1.)*uAlt);float lB=min(sqrt(uCs.x)*26.+max(0.,uHc.x-300.)*9.,5e4);cor*=1.-smoothstep(lB*.6,lB*1.15,dm);}} // some na bruma antes de mergulhar no horizonte
if(ruim(cor)||ruim(vec3(dm,ini,fim))){cor=vec4(0.);w=0.;}bool nada=w<=0.;if(nada){dm=max((t0+min(t1,t0+500.))*.5,1.);ini=dm;fim=dm+25.;}
vec4 h=vec4(0.),z=vec4(0.);float gu=nada?5e4:dm;bool tem=false;
if(uMis<1.)for(int k=0;k<(nada?3:1);k++){vec3 q=(uAnt*vec4(d*gu*uNvE,1.)).xyz;q=aber(normalize(q),uRelA.xyz,uRelA.w);vec2 v=q.xy/(-q.z*uPA.xy)*.5+.5;tem=q.z<0.&&v.x>0.&&v.y>0.&&v.x<1.&&v.y<1.;if(!tem)break;h=texture(tH,v);z=texture(tHd,v);if(ruim(h)||ruim(z)){h=vec4(0.);z=vec4(0.);tem=false;break;} // conta estragada não passa para o quadro seguinte
 if(nada){if(h.a<.01)break;if(abs(z.r-gu)<gu*.15)break;if(k==2){h=vec4(0.);break;}gu=clamp(z.r,1.,5.9e4);}} // céu vazio não tem distância própria: procura a da nuvem que estava ali. Com um palpite perto da nave, a nuvem distante deixava rastro
if(tem){vec2 va=tela(d*max(ini,1.)),vb=tela(d*max(max(fim,dm*2.-ini),2.));float bor=nada?0.:length((va-vb)*vec2(textureSize(tH,0))); // começo e fim da nuvem andam diferente na tela: um só ponto antigo borrava tudo em riscos
 float m=mix(uMis,max(uMis,.3),smoothstep(.3,.75,abs(h.a-cor.a)));m=max(m,.65*smoothstep(1.,7.,bor));if(!nada&&h.a>.01)m=max(m,.4*smoothstep(.25,.7,abs(z.r-dm)/dm)); // mudou muito, ou era outra nuvem: responde mais rápido, sem rastro
 cor=mix(h,cor,m);if(z.r>0.&&h.a>.01){if(nada){dm=z.r;ini=z.g;fim=z.b;}else{dm=mix(z.r,dm,m);ini=mix(z.g,ini,m);fim=mix(z.b,fim,m);}}}
oC=cor;oD=min(vec4(dm,ini,fim,1.),vec4(6e4));}` });
  const alvo = () => { const r = new THREE.WebGLRenderTarget(1, 1, { count: 2, type: THREE.HalfFloatType, format: THREE.RGBAFormat, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, depthBuffer: false }); return r; };
  const rt = [alvo(), alvo()], quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), mat); quad.frustumCulled = false; const cq = new THREE.Scene(); cq.add(quad); const camQ = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  // cópia da profundidade do que já foi desenhado (chão, árvores, nave), tirada no instante em que a folha entra
  const rtP = new THREE.WebGLRenderTarget(1, 1, { minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter }); rtP.depthTexture = new THREE.DepthTexture(1, 1, THREE.FloatType); rtP.depthTexture.minFilter = rtP.depthTexture.magFilter = THREE.NearestFilter;
  const gl = ren.getContext(), fbo = r => { const p = ren.properties.get(r); return p.__webglMultisampledFramebuffer || p.__webglFramebuffer; };
  const Uf = { uNvZ: u.uNvE, tC: { value: null }, tZ: { value: null }, tP: { value: rtP.depthTexture }, uPz: { value: 0 }, uPx: { value: new THREE.Vector2() }, uP: { value: new THREE.Vector4() }, uRel: U.uRel, uAr: Tormenta.uAr, uVw: { value: new THREE.Matrix3() }, ...Massa.u };
  const folha = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ uniforms: Uf, transparent: true, depthWrite: false, fog: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
    vertexShader: 'varying vec2 vUv;void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}',
    fragmentShader: `precision highp float;precision highp sampler2D;varying vec2 vUv;uniform sampler2D tC,tZ,tP;uniform vec2 uPx;uniform vec4 uP,uRel,uAr;uniform float uPz;uniform mat3 uVw;${VIS}
${Massa.GLSL}
${Relat.COR}
float dist(ivec2 p){float d=texelFetch(tP,p,0).r;return d>=1.?1e6:uP.z/max(1.-d*(1.-uP.z/uP.w),uP.z*1e-6);}
void main(){vec4 c=texture2D(tC,vUv)*.6;for(int i=0;i<4;i++){vec2 o=vec2(i<2?float(i)*2.-1.:0.,i<2?0.:float(i)*2.-5.);c+=texture2D(tC,vUv+o*uPx)*.1;}if(c.a<.004)discard;
vec3 o=texture2D(tZ,vUv).rgb*uNvZ;float cs=1./length(vec3((vUv*2.-1.)*uP.xy,1.)),z=1e6;
if(uPz>.5){ivec2 p=ivec2(gl_FragCoord.xy),m=textureSize(tP,0)-1;float d0=dist(p),d1=dist(min(p+ivec2(1,0),m)),d2=dist(max(p-ivec2(1,0),ivec2(0))),d3=dist(min(p+ivec2(0,1),m)),d4=dist(max(p-ivec2(0,1),ivec2(0)));float zm=min(min(d0,d1),min(d2,min(d3,d4)));z=o.y*cs<zm?d0:max(max(d0,d1),max(d2,max(d3,d4)));/* a nuvem começa antes do morro: vale a distância do próprio ponto. Com a do vizinho, o contorno ganhava um risco branco */} // o mais distante dos vizinhos: na borda, quem recorta é o teste de profundidade (com antisserrilhado)
if(z<9e5){float a=naFrente(o,c.a,z/cs);c*=a/max(c.a,1e-4);if(c.a<.004)discard;}
{vec3 w=uVw*vec3((vUv*2.-1.)*uP.xy,-1.)*cs,k=c.rgb/c.a;c.rgb=mix(msCor(k,w*o.x),k,.5*smoothstep(.06,.55,dot(w,uMsA.xyz)))*c.a;} /* olhando para cima a cortina é mais fina: a barriga da nuvem aparece */ // só a chuva que está ENTRE a câmera e a nuvem, igual com céu ou montanha atrás. O véu (tormenta.js) é pintado antes, atrás dela: por cima, ele só escurecia onde havia céu, e a serra aparecia recortada na nuvem
c.rgb=mix(c.rgb,uAr.rgb*c.a,uAr.a); // dentro da tempestade a nuvem tem a cor do ar
gl_FragDepth=clamp(uP.w/(uP.w-uP.z)*(1.-uP.z/max(o.y*cs,uP.z)),0.,1.);
if(uRel.w>1e-4){float k=dot(vec3((vUv*2.-1.)*uP.xy,-1.)*cs,uRel.xyz);k=(k-uRel.w)/(1.-uRel.w*k);c.rgb=doppler(c.rgb/c.a,(1.+uRel.w*k)*inversesqrt(1.-uRel.w*uRel.w))*c.a;}gl_FragColor=c;}` }));
  folha.frustumCulled = false; folha.renderOrder = -40; folha.layers.set(1); cam.layers.enable(1); folha.visible = false; scene.add(folha); // camada 1: só a câmera do jogo vê (o reflexo da nave não)
  folha.onBeforeRender = () => { const r = ren.getRenderTarget(), f = r && r.depthTexture && fbo(r), d = f && fbo(rtP); Uf.uPz.value = d && r.width === rtP.width && r.height === rtP.height ? 1 : 0; if (!Uf.uPz.value) return;
    gl.bindFramebuffer(gl.READ_FRAMEBUFFER, f); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, d); gl.blitFramebuffer(0, 0, r.width, r.height, 0, 0, r.width, r.height, gl.DEPTH_BUFFER_BIT, gl.NEAREST); gl.bindFramebuffer(gl.FRAMEBUFFER, f); };
  const sz = new THREE.Vector2(), mA = new THREE.Matrix4(), mN = new THREE.Matrix4(), rel = new THREE.Vector3(), qi = new THREE.Quaternion(), lA = new THREE.Vector3(), solL = new THREE.Vector3(), solA = new THREE.Vector3(); let fq = 1, vez = 0, ok = false, w0 = 0, h0 = 0, tA = 0, cob = .5;
  function preparar(c) { // antes de desenhar a cena
    if (!mundo) { ativa = folha.visible = false; ok = false; return; } const terra = mundo.mesh, mT = mundo.mesh === Espaco.terra, E = u.uNvE.value = mT ? ESC : 1, R = mundo.R / E, dm = cam.position.distanceTo(terra.position) / E, some = Utils.clamp((E > 1 ? 8000 - (dm - R) : (16000 - (dm - R)) / 2) / 4000, 0, 1) * (1 - Utils.suave(.02, .3, Planetas.uFo.value.x + Planetas.uFo.value.y)) * (typeof Fenda === 'undefined' ? 1 : Fenda.chegou) /* atravessou um portal: as nuvens de lá surgem aos poucos, em vez de aparecerem num quadro */; ativa = on && some > 0; /* mundo despedaçado ou torto não segura nuvens: a camada é redonda e o chão a atravessaria */ folha.visible = ativa; if (!ativa || c !== cam) { ok = false; return; }
    ren.getDrawingBufferSize(sz); const k = Math.min(.5, 1100 / sz.x) * fq, w = Math.max(1, sz.x * k | 0), h = Math.max(1, sz.y * k | 0); if (!w0) ok = false; w0 = w; h0 = h; { const r = rt[1 - vez]; if (r.width !== w || r.height !== h) r.setSize(w, h); } /* mudou de tamanho: só a imagem que vai ser desenhada agora; a anterior continua servindo de história. Refazer as duas dava um quadro de chuvisco */
    if (rtP.width !== sz.x || rtP.height !== sz.y) { rtP.setSize(sz.x, sz.y); const a = ren.getRenderTarget(); ren.setRenderTarget(rtP); ren.clear(); ren.setRenderTarget(a); }
    const e = c.projectionMatrix.elements, dt = Math.min(.1, (performance.now() - tA) / 1000 || 0); tA = performance.now();
    U.uP.value.set(1 / e[0], 1 / e[5], c.near, c.far); mN.multiplyMatrices(c.matrixWorldInverse, terra.matrixWorld); { const b = Relat.beta(), v = rel.copy(Relat.uN.value).transformDirection(c.matrixWorldInverse); U.uRelA.value.copy(U.uRel.value); U.uRel.value.set(v.x, v.y, v.z, b); if (!ok) U.uRelA.value.copy(U.uRel.value); }
    U.uAnt.value.copy(mN).invert().premultiply(mA); mA.copy(mN); if (!ok) U.uPA.value.copy(U.uP.value);
    u.uCen.value.copy(terra.position).applyMatrix4(c.matrixWorldInverse); u.uGi.value.setFromMatrix4(mN).transpose(); u.uSolC.value.copy(Astros.atual.pos).sub(c.position).normalize().transformDirection(c.matrixWorldInverse);
    { const l = rel.copy(c.position).sub(terra.position).applyQuaternion(qi.copy(terra.quaternion).invert()), P = 6400, PE = P * E; solL.copy(Astros.atual.pos).sub(terra.position).applyQuaternion(qi).normalize(); if (l.distanceToSquared(lA) > 2.25e6 * E * E || solL.dot(solA) < .9998) ok = false; lA.copy(l); solA.copy(solL); /* portal, salto ou hora trocada: a imagem guardada é de outro céu */ u.uRaR.value.set(u.uRa.value.x - l.x, u.uRa.value.y - l.y, u.uRa.value.z - l.z).divideScalar(E); u.uPl.value.set(l.x % PE / E, l.y % PE / E, l.z % PE / E); u.uHc.value.set(dm - R, dm - R - mundo.k.b, dm - R - mundo.k.t, dm); }
    Esteira.camera(c); if (!mT) Orografia.u.uOrK.value = 0;
    u.uCs.value.set(R, R + mundo.k.b, R + mundo.k.t, some); u.uTom.value.set(...mundo.k.tom); u.uSu.value = mT ? 0 : 1;
    { u.uVal.value.set(mT ? 1 : 0, 0, E > 1 ? 60 : 200, 0); if (mT) Orografia.lugar(rel.copy(c.position).sub(terra.position)); else Orografia.u.uLuK.value = 0; Orografia.u.uLuU.value = Espaco.forcado === null ? 1 : 0; Orografia.vista(c); } cob += (mundo.k.cob + .3 * Furacao.estado.k - (mundo.k.cob + .2) * Furacao.estado.olho - cob) * Math.min(1, dt * .5); u.uCob.value = cob; { const f = Espaco.forcado, A = Meteo.aqui; if (!mT) u.uNub.value.set(0, 0, 0, 0); else if (f !== null) u.uNub.value.set(0, 0, 0, Meteo.fixa === null ? f * .8 : Meteo.fixa); else { rel.copy(A.grad).transformDirection(c.matrixWorldInverse).multiplyScalar(A.grad.length()); const n = u.uNub.value; nubG.lerp(rel, Math.min(1, dt)); n.set(nubG.x, nubG.y, nubG.z, n.w + (A.v - n.w) * Math.min(1, dt)); } } u.uVen.value.addScaledVector(Vento.u.uVD.value, -dt * Math.min(50, 1.3 * Vento.vel(Vento.u.uVF.value)) / E); for (const x of ['x', 'y', 'z']) u.uVen.value[x] %= 6400;
    U.uEsp.value = Utils.suave(500, 1500, dm - R); U.uAlt.value = Utils.clamp(1.3 - (dm - R) / 2500, 0, 1); U.uQ.value = (U.uQ.value + 1) % 1024; if (u.uRa.value.w > .03) piscou = 14; U.uMis.value = !ok ? 1 : piscou-- > 0 ? .5 : .1; /* durante o raio a nuvem responde na hora, sem rastro */ U.tH.value = rt[vez].textures[0]; U.tHd.value = rt[vez].textures[1];
    const a = ren.info.autoReset, t0 = ren.getRenderTarget(); ren.info.autoReset = false; ren.setRenderTarget(rt[1 - vez]); ren.render(cq, camQ); ren.setRenderTarget(t0); ren.info.autoReset = a; vez = 1 - vez; ok = true; U.uPA.value.copy(U.uP.value);
    Uf.tC.value = rt[vez].textures[0]; Uf.tZ.value = rt[vez].textures[1]; Uf.uPx.value.set(1 / w, 1 / h); Uf.uP.value.copy(U.uP.value); Uf.uVw.value.setFromMatrix4(c.matrixWorld);
  }
  // CHEIA: a mesma conta de cumu(), sem o miúdo, feita aqui para um ponto só: o raio pergunta se ali há nuvem (raios.js). p: a partir do centro do mundo · h: altura dentro da camada, 0..1 · devolve > 0 dentro da nuvem
  const le3 = (x, y, z, k) => { const D = tex.image.data, w = v => ((v * T - .5) % T + T) % T, X = w(x), Y = w(y), Z = w(z), i = X | 0, j = Y | 0, l = Z | 0, a = X - i, b = Y - j, c = Z - l; let r = 0; for (let n = 0; n < 8; n++) r += D[(((l + (n >> 2)) % T * T + (j + (n >> 1 & 1)) % T) * T + (i + (n & 1)) % T) * 2 + k] * (n & 1 ? a : 1 - a) * (n >> 1 & 1 ? b : 1 - b) * (n >> 2 ? c : 1 - c); return r / 255; };
  const pC = new THREE.Vector3(), pD = new THREE.Vector3();
  function cheia(p, h) {
    if (!mundo) return 0; const S = Utils.suave, E = u.uNvE.value, v = u.uVen.value, mT = mundo.mesh === Espaco.terra; pD.copy(p).normalize(); pC.copy(pD).multiplyScalar(mundo.R / E + mundo.k.b + h * (mundo.k.t - mundo.k.b)).applyQuaternion(qi.copy(mundo.mesh.quaternion).invert()).add(v);
    const N = (e, o, k) => le3(pC.x / e + o, pC.y / e + o, pC.z / e + o, k); let um = u.uNub.value.w, serra = 0; if (mT && Espaco.forcado === null) { um = Meteo.nuv(pD.x, pD.y, pD.z); } if (mT) { const c = Planetas.campoTerra(pD.x, pD.y, pD.z); serra = S(.4, .8, c.v * (.42 + .58 * S(170, 430, c.h))); }
    const cob = u.uCob.value - .34 * serra, q = S(.5, .72, um), M = S(.5, .72, N(6400, 0, 0) * .72 + N(1600, .3, 0) * .28 + cob * .3 - .105 + q * .13 + S(.58, .72, um) * .17); if (M <= .01) return 0;
    const br = N(1280, 0, 0), bg = N(1280, 0, 1), cg = N(426.67, .17, 1), bo = (bg - .42) * .42 + (cg - .42) * .2; let d = M * (.8 + .45 * br) - h ** .85 * (.95 - .25 * q) - .1 - (1 - bg) * q * .12 * (1 - S(0, .3, h)) + (bo > 0 ? bo * S(.02, .42, M - h * .3) : bo);
    d = Math.min(d, (h - q * .16 * bg - .085 * S(.35, .7, cg)) * 9); const te = .5 + .34 * S(.3, .68, br), k = Utils.clamp((h - te) / (1 - te), 0, 1); return d - k * k * (.35 + .85 * k);
  }
  // mundo mais próximo com ar (game.js): { nome, tipo, mesh, R, atmoCor }
  // o mundo da vez é desenhado cedo (chão, ar, nuvens): assim o ar não pinta por cima da nuvem, nem a nuvem por cima das chamas da nave
  const ordem = (c, a, b) => { if (c && c.casca) { c.mesh.renderOrder = a; c.casca.renderOrder = b; for (const o of c.mesh.children) if (o.userData.chao) o.renderOrder = a; /* blocos de chão feitos antes de este ser o mundo da vez: eram pintados por cima da nuvem */ } };
  function onde(c) {
    if (mundo && c && mundo.mesh === c.mesh) return; if (mundo) ordem(mundo.c, 0, -1); if (!c) { mundo = null; return; } if (c.mesh !== Espaco.terra) ordem(c, -45, -46); const k = camada(c);
    mundo = { c, mesh: c.mesh, R: c.R, k }; cob = k.cob; ok = false;
  }
  return { folha, mat, camada, cheia, faixa: () => mundo ? [mundo.k.b * u.uNvE.value, mundo.k.t * u.uNvE.value] : null, esc: () => on ? ESC : 1, /* quantas vezes as nuvens da Terra estão mais altas que a tabela (chuva, raios, céu) */ u, DENS, VIS, imagem: Uf.tC, fundo: Uf.tZ, preparar, onde, religar() { on = Cena.op.nuvens === 'volume'; }, grauFixo(g) { por(g); }, aliviar() { if (!on || grau > 2) return false; por(grau + 1); return true; },
    // o cálculo das nuvens acompanha o aparelho: dentro da camada ele custa até 15 vezes mais que rente ao chão. Só age em queda forte (32, 40 e 50 ms por quadro, por 1 s; muito lento pula um grau); passou, volta sozinho. A nuvem é a mesma, com menos pontos
    ritmo(dt, ms) { if (!ativa) return; esp -= dt; pesa = ms > [32, 40, 50, 1e9][grau] ? pesa + dt : Math.max(0, pesa - dt * 2); folga = ms < 29 ? folga + dt : 0; if (esp > 0) return; if (pesa > 1) { if (desceu < 25) firme = 60; por(Math.min(3, grau + (ms > 60 ? 2 : 1))); } else if (folga > 6 && grau > 0 && firme <= 0) { por(grau - 1); desceu = 0; } desceu += dt; firme -= dt; },
    get grau() { return grau; }, get on() { return on; }, get ativa() { return ativa; }, testar(v) { const a = on; on = v; return () => { on = a; }; }, desligar() { if (!on) return false; on = false; ativa = folha.visible = false; for (const r of [...rt, rtP]) r.dispose(); w0 = 0; rtP.width = 0; return true; } };
})();
