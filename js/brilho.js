'use strict';
/* ============================================================
   MÓDULO: Brilho — bloom leve (só no modo ULTRA)
   Cena → alvo HDR com MSAA (a luz passa de 1 sem estourar) → partes claras em 1/4 da resolução → desfoque H+V (2 voltas)
   → halo largo em 1/16 → raios do Sol → soma na tela com curva suave nos brancos, vinheta leve e pontilhado (sem faixas no céu). O Sol, motores, anéis e luzes ganham um halo real. Se o quadro ficar lento, desliga sozinho.
   ============================================================ */
const Brilho = (() => {
  const { ren } = Cena;
  const op = Cena.op; let ligado = (Cena.ultra || !!op.bloom || !!op.camera || !!op.cantos) && ren.capabilities.isWebGL2, forca = .5, lentoT = 0, pesou = 0, solK = 0, pronto = false, semCanto = false;
  if (!ligado) return { pode: false, desligar() {}, religar() {}, render(s, c) { Sombra.direto(s, c); ren.render(s, c); }, set forca(v) {}, set onda(v) {}, get ligado() { return false; }, quadro() {}, lente() {}, sol() {}, tom() {} };
  const sz = new THREE.Vector2(), w0 = { x: 0, y: 0 };
  const opt = { minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, format: THREE.RGBAFormat };
  const hdr = ren.extensions.has('EXT_color_buffer_float') || ren.extensions.has('EXT_color_buffer_half_float'); if (hdr) opt.type = THREE.HalfFloatType;
  const rtA = new THREE.WebGLRenderTarget(1, 1, Object.assign({ samples: op.serrilhado }, opt)); rtA.samples = op.serrilhado;
  if (hdr) { rtA.depthTexture = new THREE.DepthTexture(1, 1, THREE.FloatType); rtA.depthTexture.minFilter = rtA.depthTexture.magFilter = THREE.NearestFilter; } // os raios (traco.js) andam por esta profundidade
  const rtB = new THREE.WebGLRenderTarget(1, 1, Object.assign({ depthBuffer: false }, opt)), rtC = rtB.clone(), rtE = rtB.clone(), rtF = rtB.clone(), rtR = rtB.clone(); // B/C: 1/4 · E/F: 1/16 (halo largo) · R: raios do Sol
  const VS = 'varying vec2 vUv;void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}';
  const mk = (fs, u) => new THREE.ShaderMaterial({ vertexShader: VS, fragmentShader: fs, uniforms: u, depthTest: false, depthWrite: false });
  const claro = mk('uniform sampler2D t;uniform float uLim;varying vec2 vUv;void main(){vec3 c=max(limpa(t,vUv).rgb,vec3(0.));float mx=max(c.r,max(c.g,c.b)),q=smoothstep(9.,16.,mx),cor=smoothstep(1.,1.25,mx)*smoothstep(.3,.6,(mx-min(c.r,min(c.g,c.b)))/max(mx,1e-4));/* só brilha o que emite: luz colorida passa de 1 num canal; neve, nuvem e parede branca ao sol ficam em 1 */ /* lâmpada acesa, de qualquer cor (o vermelho não passava no corte) */c*=min(mx,mix(1.3,18.,q))/max(mx,1e-4);float l=dot(c,vec3(.2126,.7152,.0722));gl_FragColor=vec4(c*max(max(q,cor),smoothstep(uLim,uLim+.25,l)),1.);}', { t: { value: null }, uLim: { value: 1.04 } });
  const borra = mk(`uniform sampler2D t;uniform vec2 uD;varying vec2 vUv;void main(){
vec3 s=texture2D(t,vUv).rgb*.2270;
s+=(texture2D(t,vUv+uD*1.3846).rgb+texture2D(t,vUv-uD*1.3846).rgb)*.3162;
s+=(texture2D(t,vUv+uD*3.2308).rgb+texture2D(t,vUv-uD*3.2308).rgb)*.0703;gl_FragColor=vec4(s,1.);}`, { t: { value: null }, uD: { value: new THREE.Vector2() } });
  const copia = mk('uniform sampler2D t;varying vec2 vUv;void main(){gl_FragColor=texture2D(t,vUv);}', { t: { value: null } });
  // raios: cada ponto soma as partes claras no caminho até o Sol; o que passa na frente dele (planeta, nave, nuvem) corta o raio
  const raios = mk(`uniform sampler2D t;uniform vec2 uS;uniform float uAsp;varying vec2 vUv;
float ru(vec2 p){return fract(52.9829189*fract(dot(p,vec2(.06711056,.00583715))));}
void main(){vec2 d=(uS-vUv)*.92/20.,p=vUv+d*ru(gl_FragCoord.xy);vec3 s=vec3(0.);float w=1.;
for(int i=0;i<20;i++){vec2 e=p-uS;e.x*=uAsp;s+=texture2D(t,p).rgb*w*smoothstep(.3,.02,length(e));p+=d;w*=.96;}
gl_FragColor=vec4(s/20.,1.);}`, { t: { value: null }, uS: { value: new THREE.Vector2() }, uAsp: { value: 1 } });
  // CÂMERA REALISTA (botão na pausa): exposição que se adapta à luz, curva e cores de filme, rastro de movimento, grão e lente.
  let camera = !!op.camera, solF = 0, solZ = 0;
  const rtX = [0, 1].map(() => new THREE.WebGLRenderTarget(1, 1, Object.assign({ depthBuffer: false }, opt))); let vx = 0, tAnt = 0, corpoAnt = null;
  const mVA = new THREE.Matrix4(), mVN = new THREE.Matrix4();
  // luz média da imagem (96 pontos, o centro pesa mais) num pixel só, que segue devagar a do quadro anterior
  const medir = mk(`precision highp float;uniform sampler2D t,tX,tD,tNv;uniform float uA,uZs,uAsp,uNv;uniform vec2 uS;uniform vec4 uP;void main(){float s=0.,w=0.,cl=0.;for(int y=0;y<8;y++)for(int x=0;x<12;x++){vec2 u=(vec2(float(x),float(y))+.5)/vec2(12.,8.),q=u-.5;float k=1.2-dot(q,q)*1.6;
float l=clamp(dot(texture2D(t,u).rgb,vec3(.2126,.7152,.0722)),.001,1.3);s+=log(l+.02)*k;w+=k;cl+=smoothstep(.5,.85,l)*k;}vec4 h=texture2D(tX,vec2(.5));float n=exp(s/w),a=h.r;n=mix(n,max(n,.75),smoothstep(.02,.16,cl/w)); // área clara grande (nuvens, gelo) manda na exposição: com céu preto em volta ela estourava, e mudava quando o campo de visão abria

float v=0.,m=0.;if(uZs>0.)for(int i=0;i<13;i++){float f=float(i),an=f*2.4;vec2 u=uS+vec2(cos(an)/uAsp,sin(an))*.012*sqrt(f/12.);if(u.x<0.||u.y<0.||u.x>1.||u.y>1.)continue;m+=1.;
if(uP.z/max(1.-texture2D(tD,u).r*(1.-uP.z/uP.w),uP.z*1e-6)>uZs)v+=smoothstep(.4,.75,dot(texture2D(t,u).rgb,vec3(.2126,.7152,.0722)))*(uNv>.5?1.-smoothstep(.7,.99,texture2D(tNv,u).a):1.);} /* nuvem de volume fechada também tampa, mesmo clara */ // quanto do disco do Sol aparece: prédio, morro, nave e nuvem tampam
v=uZs>0.?(m>0.?v/m:1.):1.;gl_FragColor=vec4(a>0.&&a<9.?mix(a,n,uA):n,a>0.&&a<9.?mix(h.g,v,min(1.,uA*6.)):v,0.,1.);}`, { tNv: Nuvens.imagem || { value: null }, uNv: { value: 0 }, tD: { value: null }, uZs: { value: 0 }, uAsp: { value: 1 }, uS: { value: new THREE.Vector2() }, uP: { value: new THREE.Vector4() }, t: { value: null }, tX: { value: null }, uA: { value: 1 } });
  // LUZ NATURAL (Ultra): a cena é pintada em cores de tela, e a curva de filme sozinha deixava tudo saturado e duro. Aqui a cor passa pela curva AgX
  // (cor forte perde saturação quando clareia, sombra guarda detalhe) e o exagero de cor é contido. Branco e cinza claros (nuvens, neve) ficam como eram.
  const uLuz = { value: 1 };
  const NATURAL = `vec3 natural(vec3 x){float mx=max(x.r,max(x.g,x.b)),mn=min(x.r,min(x.g,x.b)),s=(mx-mn)/max(mx,1e-4),y=dot(x,vec3(.2126,.7152,.0722));
x=mix(vec3(y),x,1.-uAj.w*smoothstep(.3,.95,s)*smoothstep(0.,.35,(min(x.r,x.g)-x.b)/max(mx,1e-4)));
x=mat3(.842479,.0423282,.0423757,.0784336,.8784686,.0784336,.0792237,.0791661,.879143)*x;x=clamp((log2(max(x,1e-10))+12.47393)/16.5,0.,1.);
vec3 a=x*x,b=a*a;x=15.5*b*a-40.14*b*x+31.96*b-6.868*a*x+.4298*a+.1191*x-.00232;
x=mat3(1.196879,-.0528969,-.0529716,-.0980209,1.151903,-.0980435,-.0990297,-.0989612,1.1510737)*x;x=pow(max(x,vec3(0.)),vec3(uAj.y));y=dot(x,vec3(.2126,.7152,.0722));return clamp(mix(vec3(y),x,mix(.95,uAj.z,smoothstep(.02,.3,y))),0.,1.);} // no escuro a cor não é reforçada: sombra cinza virava roxa
`;
  // NITIDEZ: realça o chão, a nave e os prédios (a estabilização no tempo amacia tudo). Céu e nuvens ficam de fora: ceu = 1
  // A nuvem só conta quando está NA FRENTE do ponto: a que fica atrás do morro clareava o morro como se ele fosse céu, e como abaixo do horizonte não há nuvem, aparecia uma linha reta atravessando a paisagem
  const NITIDO = `if(uLuz>0.&&uP.w>0.){float zn=uP.z/max(1.-texture2D(tD,uv).r*(1.-uP.z/uP.w),uP.z*1e-6);float cl0=uNv>.5?smoothstep(.05,.4,naFrente(uNvZ*texture2D(tNz,uv).rgb,texture2D(tNv,uv).a,zn*length(vec3((uv*2.-1.)*uP.xy,1.)))):0.,rs=length((uv-uS)*vec2(uAsp,1.));ceu=max(smoothstep(2e4,6e4,zn)*(1.-min(uSf*2.,1.)*smoothstep(.55,.2,rs)),cl0*(1.-min(uSf*2.,1.)*smoothstep(.16,.04,rs)));float g=(1.-max(cl0,smoothstep(2e4,6e4,zn)))*(1.-smoothstep(1500.,6000.,zn))*uLuz;
if(g>.01){vec2 px=1./vec2(textureSize(tC,0));vec3 a=min(texture2D(tC,uv+vec2(px.x,0.)).rgb,vec3(4.)),b=min(texture2D(tC,uv-vec2(px.x,0.)).rgb,vec3(4.)),d=min(texture2D(tC,uv+vec2(0.,px.y)).rgb,vec3(4.)),e=min(texture2D(tC,uv-vec2(0.,px.y)).rgb,vec3(4.)),mi=min(min(a,b),min(d,e)),ma=max(max(a,b),max(d,e));
if(max(ma.r,max(ma.g,ma.b))<1.6){vec3 f=ma-mi;c=clamp(c+(c-(a+b+d+e)*.25)*uNi*g,min(mi,c)-f*.15,max(ma,c)+f*.15);}}}`;
  const FILME = `if(uCam>.5){float lm=texture2D(tX,vec2(.5)).r,ex=mix(1.,clamp(pow(.4/max(lm,.02),.36),.82,1.3),smoothstep(.04,.12,lm))*(1.-.1*min(1.,uSf*sv)); // o Sol no quadro fecha o diafragma: o resto escurece

float gv=max(0.,c.g-max(c.r,c.b));c+=vec3(.34,-.16,.1)*gv; // verdes de folha de verdade: menos néon, puxando para o oliva
c=pow(max(c,vec3(0.)),vec3(2.2))*ex*ex*1.45;vec3 cn=uLuz>0.?natural(c*uAj.x):c;c=c*(2.51*c+.03)/(c*(2.43*c+.59)+.14)*1.075;c=pow(clamp(c,0.,1.),vec3(1./2.2));if(uLuz>0.){float mx=max(c.r,max(c.g,c.b)),mn=min(c.r,min(c.g,c.b));c=mix(c,cn,uLuz*(1.-ceu*smoothstep(.55,.82,mn)*(1.-smoothstep(.12,.3,(mx-mn)/max(mx,.01)))));} // curva de filme: sombra com detalhe, branco que não estoura
float l=dot(c,vec3(.2126,.7152,.0722));c=mix(vec3(l),c,uGs.w-.22*smoothstep(.75,1.,l));c*=mix(uGs.rgb,uGl.rgb,smoothstep(.1,.75,l)*(1.-smoothstep(.86,1.,l)))*mix(1.,1.03,smoothstep(.86,1.,l)); // COR POR MUNDO E HORA (tom, abaixo): um tom para as sombras, outro para as luzes. O cinza do meio e o branco quase não mudam
vec2 q=vUv-.5;q.x*=min(uAsp,1.8)*.75;float r2=dot(q,q);c*=1./(1.+r2*r2*.9+r2*.15);
vec3 gp=fract(vec3(gl_FragCoord.xyx)*.1031+fract(uT*7.13));gp+=dot(gp,gp.yzx+33.33);c+=(fract((gp.x+gp.y)*gp.z)-.5)*.022*(1.-.6*l);}else${Cena.ultra ? '' : ' if(false)'}{`; // fora do Ultra, só com o bloom, as cores do estilo ficam como são
  const RASTRO = `if(uMv>0.){float d0=texture2D(tD,uv).r,z=min(uP.z/max(1.-d0*(1.-uP.z/uP.w),uP.z*1e-6),3e4);if(uNv>.5&&z>32.){vec4 nc=texture2D(tNv,uv);vec3 no=uNvZ*texture2D(tNz,uv).rgb/length(vec3((uv*2.-1.)*uP.xy,1.));if(nc.a>.02&&no.y<z)z=mix(z,clamp(no.x,33.,z),smoothstep(.1,.6,nc.a));}if(z>32.){vec3 pv=vec3((uv*2.-1.)*uP.xy*z,-z),pa=(uAnt*vec4(pv,1.)).xyz;if(pa.z<-1.){vec2 v=(pa.xy/(-pa.z*uP.xy)*.5+.5-uv)*uMv;float m=length(v);v*=min(1.,.022/max(m,1e-5));
if(m>.0006){float ji=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))))-.5,w=1.;for(int i=0;i<8;i++){vec2 u=uv+v*((float(i)+.5+ji)/8.-.5);float du=texture2D(tD,u).r;if(uP.z/max(1.-du*(1.-uP.z/uP.w),uP.z*1e-6)<32.)continue;c+=texture2D(tC,u).rgb;w+=1.;}c/=w;}}}}
if(uCam>.5){vec2 q=uv-.5,k=q*dot(q,q)*.006;c.r+=texture2D(tC,uv+k).r-texture2D(tC,uv).r;c.b+=texture2D(tC,uv-k).b-texture2D(tC,uv).b;}`; // a nave (perto) fica nítida; as cores se separam um nada nos cantos
  // feixes entre as nuvens (feixes.js), em 1/4 da tela: dos 4 vizinhos valem os que estão na mesma distância, para a luz do fundo não vazar por cima da nave. Somem na luz já forte
  const FEIXE = `if(uFx>0.){float z0=min(uP.z/max(1.-texture2D(tD,uv).r*(1.-uP.z/uP.w),uP.z*1e-6),3e4);vec2 s=vec2(textureSize(tFx,0)),g=uv*s-.5,i=floor(g),f=g-i;float v=0.,w=0.;
for(int k=0;k<4;k++){vec2 o=vec2(float(k&1),float(k>>1)),b=mix(1.-f,f,o);vec2 r=texture2D(tFx,(i+o+.5)/s).rg;float q=(b.x*b.y+.002)/(.02+abs(r.g-z0)/(z0*.1+1.));v+=r.r*q;w+=q;}v/=w;
vec3 d=normalize(vec3((uv*2.-1.)*uP.xy,-1.));float m=dot(d,uFs),fa=.45+.35*m*m+1.6*pow(max(m,0.),5.);v*=uFx;if(uEf.w>0.){float te=dot(uEf.xyz,d);if(te>0.||dot(uEf.xyz,uEf.xyz)<uEf.w*uEf.w)v*=smoothstep(.985,1.015,length(uEf.xyz-d*te)/uEf.w);} /* dentro da esfera do portal é outro mundo: os raios do Sol daqui não caem nele */ float cl2=clamp(dot(c,vec3(.2126,.7152,.0722)),0.,1.);if(v>0.)c+=uFc*.5*(1.-exp(-v*fa*2.))*(1.-cl2)*(1.-.5*cl2);else c*=mix(vec3(1.),vec3(.87,.865,.86),1.-exp(v*.45*(.5+.5*fa)));}`;
  // sombra nos cantos (pos.js), em meia resolução: dos 4 vizinhos valem os da mesma distância. O que brilha não escurece
  const CANTO = `if(uAo>.5){float z1=min(uP.z/max(1.-texture2D(tD,uv).r*(1.-uP.z/uP.w),uP.z*1e-6),3e4);if(z1<700.){vec2 px=.5/vec2(textureSize(tAo,0));float s=0.,w=0.;for(int i=0;i<4;i++){vec2 r=texture2D(tAo,uv+(vec2(float(i&1),float(i>>1))*2.-1.)*px).rg;float q=1e-4+max(0.,1.-abs(r.g-z1)/(z1*.02+.05));s+=r.r*q;w+=q;}c*=mix(vec3(1.),vec3(.4,.43,.5),s/w*(1.-smoothstep(.85,1.3,max(c.r,max(c.g,c.b)))));}}`;
  // feixes das luzes da noite (luzar.js), em 1/4 da tela, com a mesma conta de vizinhos
  const NOAR = `if(uLa>0.){float z0=min(uP.z/max(1.-texture2D(tD,uv).r*(1.-uP.z/uP.w),uP.z*1e-6),3e4);vec2 s=vec2(textureSize(tLa,0)),g=uv*s-.5,i=floor(g),f=g-i;vec3 v=vec3(0.);float w=0.;
for(int k=0;k<4;k++){vec2 o=vec2(float(k&1),float(k>>1)),b=mix(1.-f,f,o);vec4 r=texture2D(tLa,(i+o+.5)/s);float q=(b.x*b.y+.002)/(.02+abs(r.a-z0)/(z0*.1+1.));v+=r.rgb*q;w+=q;}
c+=(1.-exp(-v/w))*(1.-.6*clamp(dot(c,vec3(.2126,.7152,.0722)),0.,1.));}`;
  const VEU = 'float sv=uCam>.5?texture2D(tX,vec2(.5)).g:1.;if(uCam>.5&&uSf*sv>.003){vec2 e=vUv-uS;e.x*=uAsp;float r=length(e);c+=(uSc*uSc*(exp(-r*uVe.x)*uVe.y+exp(-r*uVe.z)*uVe.w)+mix(uSc,vec3(1.),.5)*exp(-r*r*700.)*5.)*uSf*sv;}'; // luz demais para a lente: véu largo e miolo estourado
  const soma = mk('precision highp float;uniform vec4 uEf;uniform float uSf,uFx;uniform vec3 uSc,uFc,uFs;uniform sampler2D tD,tX,tFx;uniform sampler2D tNv,tNz;uniform float uNv;uniform float uCam,uMv;uniform vec4 uP;uniform mat4 uAnt;uniform sampler2D tC,tB,tE,tR;uniform vec2 uS;uniform float uR,uG,uK,uOnda,uT,uLr,uLk,uAsp;uniform vec2 uLc;uniform float uLuz;uniform vec4 uAj,uVe;uniform sampler2D tAo,tLa;uniform float uAo,uNi,uLa;uniform vec4 uGs,uGl;varying vec2 vUv;'+(Nuvens.VIS||'uniform float uNvZ;float naFrente(vec3 o,float a,float r){return a;}')+NATURAL+'void main(){vec2 uv=vUv+uOnda*.0035*vec2(sin(vUv.y*70.+uT*9.)+.5*sin(vUv.y*23.-uT*5.),cos(vUv.x*60.+uT*7.));'+
    'if(uLk>0.){vec2 d=uv-uLc;d.x*=uAsp;float r=length(d)+1e-5,w=uLr*.22,g=exp(-(r-uLr)*(r-uLr)/(w*w));uv-=d/r*vec2(1./uAsp,1.)*g*w*.55*uLk;}'+
    'vec3 c=limpa(tC,uv).rgb;float ceu=0.;' + NITIDO + RASTRO + CANTO + FEIXE + NOAR + VEU + 'vec3 b=texture2D(tB,uv).rgb+texture2D(tE,uv).rgb*.22;if(ruim(c))c=limpa(tC,uv).rgb;c=max(c,vec3(0.));c=min(c,vec3(8.));c*=1.6/max(1.6,max(c.r,max(c.g,c.b)));float cl=clamp(dot(c,vec3(.2126,.7152,.0722)),0.,1.);c+=b*uK*(1.-cl*.7);if(uR>0.)c+=min(texture2D(tR,uv).rgb,vec3(.5))*uSc*uSc*uR*(1.-cl);'+
    'if(uG>0.){vec2 e=vUv-uS;e.x*=uAsp;float r=length(e),an=atan(e.y,e.x);' + // Sol visível: clarão, estrela de 6 pontas e dois reflexos de lente
    'float g=exp(-r*46.)*1.5+exp(-r*9.)*.26+pow(abs(cos(an*3.)),90.)*exp(-r*11.)*.42+exp(-abs(e.y)*210.)*exp(-abs(e.x)*3.6)*.3;' +
    'vec2 m=.5-uS,g1=vUv-(uS+m*1.45),g2=vUv-(uS+m*2.1);g1.x*=uAsp;g2.x*=uAsp;' +
    'vec3 lz=uSc*uSc*g+vec3(.25,.6,1.)*(1.-smoothstep(0.,.035,abs(length(g1)-.05)))*.035+vec3(1.,.55,.3)*(1.-smoothstep(0.,.09,length(g2)))*.05;c+=lz*uG*sv*(1.-cl*.75);}' +
    FILME + 'vec3 x=max(c-.84,vec3(0.));c=min(c,vec3(.84))+.16*(1.-exp(-x*13.));c=mix(c,c*c*(3.-2.*c),.16);' + // brancos: chegam a 1 devagar, sem mancha chapada
    'float l=dot(c,vec3(.2126,.7152,.0722));c=mix(vec3(l),c,1.12);vec2 q=vUv-.5;c*=1.-.16*smoothstep(.35,.85,length(q)*1.15);}' +
    'c+=(fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))))-.5)/255.;gl_FragColor=vec4(c,1.);}', { uLuz, tLa: { value: null }, uLa: { value: 0 }, uGs: { value: new THREE.Vector4(.965, 1, 1.035, 1.06) }, uGl: { value: new THREE.Vector4(1.025, 1, .965, 0) }, tAo: { value: null }, uAo: { value: 0 }, uNi: { value: .6 }, uVe: { value: new THREE.Vector4(30, 1.1, 6, .1) }, uAj: { value: new THREE.Vector4(1.75, 1.3, 1.52, .33) }, tFx: { value: null }, uFx: { value: 0 }, uEf: { value: new THREE.Vector4() }, uFc: { value: new THREE.Color() }, uFs: { value: new THREE.Vector3() }, tD: { value: null }, tX: { value: null }, tNv: Nuvens.imagem || { value: null }, tNz: Nuvens.fundo || { value: null }, uNvZ: Nuvens.u ? Nuvens.u.uNvE : { value: 1 }, uNv: { value: 0 }, uCam: { value: 0 }, uSf: { value: 0 }, uSc: { value: new THREE.Color(1, .957, .878) }, uMv: { value: 0 }, uP: { value: new THREE.Vector4() }, uAnt: { value: new THREE.Matrix4() }, tC: { value: null }, tB: { value: null }, tE: { value: null }, tR: { value: null }, uR: { value: 0 }, uG: { value: 0 }, uS: { value: new THREE.Vector2() }, uK: { value: .5 }, uOnda: { value: 0 }, uT: { value: 0 }, uLc: { value: new THREE.Vector2() }, uLr: { value: 0 }, uLk: { value: 0 }, uAsp: { value: 1 } }); // uL*: lente da bolha de dobra · uOnda: ar tremendo de calor perto do Sol
  const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), claro); quad.frustumCulled = false;
  const cq = new THREE.Scene(); cq.add(quad); const camQ = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  const direto = (a, b) => typeof PlacaGpu !== 'undefined' && PlacaGpu.borrar(ren, 'brilho', a, b); // WebGPU: as duas voltas numa conta só
  const passo = (m, alvo) => { quad.material = m; ren.setRenderTarget(alvo); ren.render(cq, camQ); };
  function render(scene, cam) {
    Nuvens.preparar(cam); Sombra.direto(scene, cam);
    if (!ligado) { ren.render(scene, cam); return; }
    ren.getDrawingBufferSize(sz);
    if (sz.x !== w0.x || sz.y !== w0.y) { w0.x = sz.x; w0.y = sz.y; rtA.setSize(sz.x, sz.y); const bw = Math.max(1, sz.x >> 2), bh = Math.max(1, sz.y >> 2); rtB.setSize(bw, bh); rtC.setSize(bw, bh); rtR.setSize(bw, bh); const ew = Math.max(1, sz.x >> 4), eh = Math.max(1, sz.y >> 4); rtE.setSize(ew, eh); rtF.setSize(ew, eh); }
    ren.setRenderTarget(rtA); ren.render(scene, cam); const ar = ren.info.autoReset; ren.info.autoReset = false; // as etapas seguintes somam na contagem da cena, em vez de apagá-la (o diagnóstico mostrava só 1 objeto)
    Espelho.passar(cam, sz.x, sz.y); const cor = Traco.ativo ? Traco.passar(rtA, cam) : rtA.texture; const prof = rtA.depthTexture;
    { const S = soma.uniforms, e = cam.projectionMatrix.elements, ao = !!op.cantos && !semCanto && !Traco.ativo && !!prof; S.uAo.value = ao ? 1 : 0; if (ao) S.tAo.value = Pos.cantos(passo, cam, prof, sz.x, sz.y); S.uNi.value = (Traco.ativo ? .6 : .25) * (ren.domElement.width > sz.x ? .4 : 1); /* reconstruída: a nitidez vem do fim (pos.js) */ if (prof) { S.tD.value = prof; S.uP.value.set(1 / e[0], 1 / e[5], cam.near, cam.far); } }
    const temB = !!op.bloom, temR = !!op.raios, borrar = temB || temR && solK > .01 || !pronto;
    if (borrar) { claro.uniforms.t.value = cor; passo(claro, rtB); }
    const bw = rtB.width, bh = rtB.height;
    if (borrar && !direto(rtB, rtC)) for (let k = 0; k < 2; k++) { // duas voltas: halo largo e macio
      borra.uniforms.t.value = rtB.texture; borra.uniforms.uD.value.set((1 + k) / bw, 0); passo(borra, rtC);
      borra.uniforms.t.value = rtC.texture; borra.uniforms.uD.value.set(0, (1 + k) / bh); passo(borra, rtB);
    }
    if (temB || !pronto) copia.uniforms.t.value = rtB.texture, passo(copia, rtE); // halo largo: quase de graça em 1/16
    if ((temB || !pronto) && !direto(rtE, rtF)) for (let k = 0; k < 2; k++) {
      borra.uniforms.t.value = rtE.texture; borra.uniforms.uD.value.set((1 + k) / rtE.width, 0); passo(borra, rtF);
      borra.uniforms.t.value = rtF.texture; borra.uniforms.uD.value.set(0, (1 + k) / rtE.height); passo(borra, rtE);
    }
    if (temR && solK > .01 || !pronto) { pronto = true; /* 1º quadro: compila já, para não engasgar quando o Sol aparecer */ raios.uniforms.t.value = rtB.texture; raios.uniforms.uAsp.value = sz.x / sz.y; passo(raios, rtC); // desfoca um pouco: some o pontilhado das amostras
      borra.uniforms.t.value = rtC.texture; borra.uniforms.uD.value.set(1.5 / bw, 0); passo(borra, rtR); borra.uniforms.t.value = rtR.texture; borra.uniforms.uD.value.set(0, 1.5 / bh); passo(borra, rtC); }
    const S = soma.uniforms, ag = performance.now(), dq = Math.max(0, ag - tAnt); tAnt = ag; S.uCam.value = camera ? 1 : 0; S.uMv.value = 0; S.uNv.value = Nuvens.ativa ? 1 : 0; S.uSf.value = solF; const uG0 = S.uG.value; S.uG.value *= op.raios;
    if (camera) {
      medir.uniforms.t.value = cor; medir.uniforms.tX.value = rtX[vx].texture; medir.uniforms.uA.value = 1 - Math.exp(-Math.min(dq, 200) * .0016); const M = medir.uniforms; M.uNv.value = Nuvens.ativa ? 1 : 0; M.uZs.value = prof && solF > .001 ? solZ : 0; M.uAsp.value = sz.x / sz.y; M.uS.value.copy(S.uS.value); M.tD.value = rtA.depthTexture; { const e = cam.projectionMatrix.elements; M.uP.value.set(1 / e[0], 1 / e[5], cam.near, cam.far); }
      passo(medir, rtX[1 - vx]); vx = 1 - vx; S.tX.value = rtX[vx].texture;
      if (Traco.pode) { // rastro: onde cada ponto estava no quadro anterior (preso ao planeta mais próximo); obturador de 1/120 s
        const m = Traco.corpo(), e = cam.projectionMatrix.elements; mVN.copy(cam.matrixWorldInverse); if (m) mVN.multiply(m.matrixWorld);
        S.uAnt.value.copy(mVN).invert().premultiply(mVA); mVA.copy(mVN); const eA = S.uAnt.value.elements, anda = Math.hypot(eA[12], eA[13], eA[14]); /* quanto a câmera andou neste quadro */ if (m !== undefined && m === corpoAnt && dq < 120) S.uMv.value = Math.min(.8, 8.3 / Math.max(dq, 1)) * (uLuz.value ? .4 : 1) * (1 - Utils.suave(60, 240, anda)) /* em dobra não há rastro: a conta para em 3e4 u e o planeta inteiro virava um borrão até a bolha estourar */ /* menos rastro: no voo baixo o chão ficava embaçado */; corpoAnt = m;
        S.tD.value = rtA.depthTexture; S.uP.value.set(1 / e[0], 1 / e[5], cam.near, cam.far); }
    }
    const F = Feixes.passar(rtA.depthTexture, cam, sz.x, sz.y); S.uFx.value = F ? F.k * (typeof Fenda === 'undefined' ? 1 : Fenda.chegou) : 0; if (typeof Fenda !== 'undefined') Fenda.esfera(S.uEf.value, cam); if (F) { S.tFx.value = F.tex; S.uFc.value.copy(F.cor); S.uFs.value.copy(F.sol); const e = cam.projectionMatrix.elements; S.tD.value = rtA.depthTexture; S.uP.value.set(1 / e[0], 1 / e[5], cam.near, cam.far); }
    { const l = LuzAr.passar(rtA.depthTexture, cam, sz.x, sz.y); S.uLa.value = l ? 1 : 0; if (l) { S.tLa.value = l; const e = cam.projectionMatrix.elements; S.tD.value = rtA.depthTexture; S.uP.value.set(1 / e[0], 1 / e[5], cam.near, cam.far); } }
    soma.uniforms.tE.value = rtE.texture; soma.uniforms.tR.value = rtC.texture; soma.uniforms.uR.value = temR && solK > .01 ? op.raios * solK * (.35 + forca * 1.1) : 0;
    soma.uniforms.tC.value = cor; soma.uniforms.tB.value = rtB.texture; soma.uniforms.uK.value = forca * op.bloom; soma.uniforms.uT.value = performance.now() * .001; soma.uniforms.uAsp.value = sz.x / sz.y; const tl = ren.domElement, me = Pos.entrada(sz.x, sz.y, tl.width, tl.height); if (Pos.foco > 0 && prof) { passo(soma, Pos.pronta(sz.x, sz.y)); Pos.desfocar(passo, cam, prof, me, sz.x, sz.y); } /* por último: a luz somada pela profundidade também borra */ else passo(soma, me); if (me) Pos.reconstruir(passo); S.uG.value = uG0; ren.info.autoReset = ar;
  }
  // COR (color grade): [sombras r g b, saturação, luzes r g b]. De leve: a maior mudança é de 5%
  const TONS = { terra: [.965, 1, 1.035, 1.06, 1.025, 1, .965], aurora: [.955, .985, 1.05, 1.1, 1.05, 1, .93], noite: [.94, .99, 1.055, 1, 1.03, 1, .955], chuva: [.96, 1, 1.03, .96, 1, 1.005, 1], quente: [1.005, .985, .975, 1.08, 1.035, 1, .945], frio: [.945, 1, 1.05, 1.02, .99, 1, 1.02], espaco: [.975, 1, 1.025, 1.04, 1.01, 1, .985] }, tomA = [...TONS.terra], tomB = [];
  // lugar: 'terra' | 'quente' | 'frio' | 'espaco' (o mesmo do reflexo) · el: altura do Sol (seno) · chuva 0..1. Passa de um para o outro em uns 2 s
  function tom(dt, lugar, el, chuva) {
    const b = TONS[lugar] || TONS.terra; for (let i = 0; i < 7; i++) tomB[i] = b[i];
    if (lugar !== 'espaco') { const m = (t, k) => { for (let i = 0; i < 7; i++) tomB[i] += (t[i] - tomB[i]) * k; }, f = lugar === 'terra' ? 1 : .4; m(TONS.aurora, f * Utils.suave(-.16, -.02, el) * (1 - Utils.suave(.12, .38, el))); m(TONS.noite, f * (1 - Utils.suave(-.2, -.06, el))); m(TONS.chuva, f * .8 * chuva); }
    const k = 1 - Math.exp(-dt * 1.4); for (let i = 0; i < 7; i++) tomA[i] += (tomB[i] - tomA[i]) * k; soma.uniforms.uGs.value.set(tomA[0], tomA[1], tomA[2], tomA[3]); soma.uniforms.uGl.value.set(tomA[4], tomA[5], tomA[6], 0);
  }
  Cena.reconstruir(true);
  const desligar = () => { if (!ligado) return; ligado = false; Cena.reconstruir(false); Pos.soltar(); for (const r of [rtA, rtB, rtC, rtE, rtF, rtR]) r.dispose(); Traco.soltar(); Espelho.soltar(); LuzAr.soltar(); Feixes.soltar && Feixes.soltar(); Nuvens.desligar(); };
  return {
    pode: true, foca: !!rtA.depthTexture, render, desligar, tom, religar() { Nuvens.religar(); semCanto = false; if (!ligado) { ligado = true; Cena.reconstruir(true); lentoT = 0; w0.x = 0; } },
    set forca(v) { forca = v; },
    set onda(v) { soma.uniforms.uOnda.value = v; },
    // lente da bolha de dobra: centro (0..1 na tela), raio (fração da altura) e força; a parede entorta o que está atrás
    lente(x, y, r, k) { soma.uniforms.uLc.value.set(x, y); soma.uniforms.uLr.value = r; soma.uniforms.uLk.value = r > 0 ? k : 0; },
    // pot: luz do Sol neste ponto (1 = na Terra) · z: profundidade a partir da qual nada o tampa
    sol(x, y, k, pot, z, cor) { if (cor) soma.uniforms.uSc.value.copy(cor); solF = k * Math.min(1.7, .55 * (pot || 0)); solZ = z || 0; solK = k; soma.uniforms.uS.value.set(x, y); soma.uniforms.uG.value = k * (.25 + 1.5 * Math.max(0, forca - .2)); raios.uniforms.uS.value.set(x, y); }, // Sol na tela (0..1) e força dos raios
    get veu() { return soma.uniforms.uVe.value; }, natural(v, a, b) { if (a) soma.uniforms.uAj.value.set(...a); if (b) Traco.u.uBr.value.set(...b); uLuz.value = v; Planetas.uNit.value = v * .8; Traco.u && (Traco.u.uLuz.value = v); }, // só para comparar antes e depois
    luz() { const o = new Uint16Array(4); try { ren.readRenderTargetPixels(rtX[vx], 0, 0, 1, 1, o); } catch (_) {} const h = THREE.DataUtils.fromHalfFloat; return { media: h(o[0]), sol: h(o[1]), forca: solF, z: solZ, uS: soma.uniforms.uS.value.toArray(), uCam: soma.uniforms.uCam.value }; }, // diagnóstico
    get ligado() { return ligado; }, get camera() { return camera && ligado; },
    cam(v) { const a = camera; if (v === undefined) return camera; camera = v; return () => { camera = a; }; },
    // ms: tempo médio do quadro. Lento por 4 s seguidos (já na resolução mínima do ultra) → desliga o brilho de vez
    quadro(dt, ms) { if (!ligado || Cena.modo === 'opcional') return; if (Espelho.quadro(dt, ms)) { pesou = 6; lentoT = 0; Boosts.mostrar('reflexo plano da água desligado: estava pesando'); return; } if (Traco.quadro(dt, ms)) { pesou = 6; lentoT = 0; Boosts.mostrar('path tracing desligado: estava pesando'); } if (Debug.testando) return; if (Nuvens.ritmo) Nuvens.ritmo(dt, ms); if ((pesou -= dt) > 0) return; lentoT = ms > 22 ? lentoT + dt : Math.max(0, lentoT - dt * 2); if (lentoT > 4) { lentoT = 0; pesou = 6; if (!Cena.ultra && op.cantos && !semCanto) { semCanto = true; return; } /* Médio pesado: primeiro sai a sombra dos cantos */ if (ms > (Cena.modo === 'ultra' ? 70 : 40) && !Nuvens.desligar()) desligar(); /* só um pouco lento: as nuvens ficam mais simples, mas nunca somem. Trocavam pelas do modo leve no meio da subida */ } },
  };
})();
