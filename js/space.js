'use strict';
/* ============================================================
   MÓDULO: Espaço — sol, lua, estrelas, Terra e céu
   (os planetas visitáveis moram no Cosmos; aqui não há planeta falso)
   ============================================================ */
const Espaco = (() => {
  const { scene, cam } = Cena;
  const DIA = new THREE.Color(0x9ad0f0), NOITE = new THREE.Color(0x0a1330),
    CREP = new THREE.Color(0xff8a50), TEMPESTADE = new THREE.Color(0x4a5260),
    VAZIO = new THREE.Color(0x02030a), ceu = new THREE.Color();
  let hora = .3, nubA = 0, climaA = 0, clarão = 0, proxRaio = 4;

  function discoSol(stops) {
    const cv = document.createElement('canvas'); cv.width = cv.height = 128;
    const g = cv.getContext('2d'), gr = g.createRadialGradient(64, 64, 0, 64, 64, 64);
    for (const [o, c] of stops) gr.addColorStop(o, c);
    g.fillStyle = gr; g.fillRect(0, 0, 128, 128); return new THREE.CanvasTexture(cv);
  }
  // Sol de verdade: esfera de plasma a 1 UA (215 raios solares: 0,53° no céu, como na vida real). Dá para voar até ele.
  // Os planetas orbitam o Sol (ver Cosmos). O dia/noite é a ROTAÇÃO DA TERRA: perto dela, o sistema solar inteiro gira em
  // volta do eixo da Terra (é o que se vê daqui). Longe da Terra o giro para e tudo fica parado nas suas órbitas.
  const RSOL = Config.solR, DSOL = Config.solDist, CEN = new THREE.Vector3(0, Mundo_Gen.SEA * Mundo_Gen.B - Config.terraR, 0);
  const EIXO = new THREE.Vector3(0, 0, 1), DECL = .29; // eixo da Terra e declinação do Sol (~17°)
  const S0 = new THREE.Vector3(Math.cos(DECL), 0, Math.sin(DECL)); // direção Terra→Sol sem a rotação do dia
  const qDia = new THREE.Quaternion().setFromAxisAngle(EIXO, .3);
  const solPos = CEN.clone().addScaledVector(S0.clone().applyQuaternion(qDia), DSOL), solPrev = solPos.clone(), solV = new THREE.Vector3();
  const solMesh = new THREE.Mesh(new THREE.SphereGeometry(RSOL, 64, 40), new THREE.ShaderMaterial({ uniforms: { uT: Planetas.uT, uFo: Planetas.uFo, uRel: { value: new THREE.Vector3() } }, fog: false,
    vertexShader: Sol.FORMA_V + 'uniform vec3 uRel;varying vec3 vP,vW;void main(){vec3 pD=formaSol(position);vP=position;\n#define position pD\nvW=mat3(modelMatrix)*position+uRel;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: `precision highp float;uniform float uT;uniform vec4 uFo;varying float vEs;varying vec3 vP,vW;${Sol.FORMA_F}
float hs(vec3 p){p=fract(p*.3183099+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
float vn(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);return mix(mix(mix(hs(i),hs(i+vec3(1,0,0)),f.x),mix(hs(i+vec3(0,1,0)),hs(i+vec3(1,1,0)),f.x),f.y),mix(mix(hs(i+vec3(0,0,1)),hs(i+vec3(1,0,1)),f.x),mix(hs(i+vec3(0,1,1)),hs(i+vec3(1,1,1)),f.x),f.y),f.z);}
void main(){vec3 N=normalize(vP),V=normalize(-vW);float t=uT*.00003;
float n=vn(N*5.+t)*.5+vn(N*14.-t*1.3)*.3+vn(N*45.+t*2.)*.2+vn(N*220.+t*3.)*.15;float mu=max(dot(N,V),0.);
vec3 c=mix(vec3(1.,.28,.02),vec3(1.,.82,.3),smoothstep(.25,.85,n));c=mix(c,vec3(1.,.97,.8),smoothstep(.85,1.1,n)*.7);
c=mix(c,vec3(.45,.1,0.),(1.-smoothstep(.2,.34,vn(N*7.+3.+t*.4)))*.55);c*=.6+.55*pow(mu,.45);${Sol.ERUPCAO.replace('normalize(uAtiv)', 'V')}c=mix(c,vec3(1.25,1.2,1.08),smoothstep(${(RSOL * 14).toFixed(1)},${(RSOL * 45).toFixed(1)},length(vW))*.94); // de longe o disco é só luz: as manchas e a borda o deixavam mais escuro que o céu em volta
if(uFo.x+uFo.y+uFo.z>.004){c=corSol(c);if(vEs>.25&&vn(N*24.+t*6.)+.25<vEs)discard;} // as pontas das línguas se rasgam em fios
gl_FragColor=vec4(c,1.);}` }));
  Relat.shader(solMesh.material, 'sol');
  solMesh.frustumCulled = false; solMesh.position.copy(solPos); Planetas.relCam(solMesh, solMesh.material.uniforms.uRel); // sem tremida longe da origem
  const solGlow = new THREE.Sprite(Relat.pronto(new THREE.SpriteMaterial({ map: discoSol([[0, 'rgba(255,250,238,1)'], [.05, 'rgba(255,238,200,.95)'], [.16, 'rgba(255,205,120,.38)'], [.5, 'rgba(255,170,80,.08)'], [1, 'rgba(255,150,60,0)']]), fog: false, depthWrite: false, blending: THREE.AdditiveBlending })));
  

  const solCoroa = Sol.criar(RSOL); if (solCoroa) scene.add(solCoroa);

  // Estrelas: camada densa que aparece à noite e domina no espaço
  const NE = Cena.ultra ? 2600 : 1200, posE = new Float32Array(NE * 3);
  for (let i = 0; i < NE; i++) {
    const u = Math.random() * 2 - 1, a = Math.random() * 6.283, s = Math.sqrt(1 - u * u), r = 5000 + Math.random() * 3500;
    posE[i * 3] = s * Math.cos(a) * r; posE[i * 3 + 1] = Math.abs(u) * r * .9 + 200; posE[i * 3 + 2] = s * Math.sin(a) * r;
  }
  const gEst = new THREE.BufferGeometry();
  gEst.setAttribute('position', new THREE.BufferAttribute(posE, 3));
  const ZEN_ALTO = new THREE.Color(0x05123a), cZa = new THREE.Color(), cNo = new THREE.Color(), cNh2 = new THREE.Color();
  const estrelas = new THREE.Points(gEst, new THREE.PointsMaterial({
    size: 2.2, sizeAttenuation: false, transparent: true, fog: false, depthWrite: false, blending: THREE.AdditiveBlending /* só somam luz: de dia viravam pontinhos escuros no céu */ }));
  estrelas.frustumCulled = false; estrelas.renderOrder = -90; Cintila.em(estrelas.material, true); // antes dos mundos: a esfera de estrelas tem ~8 mil u e aparecia NA FRENTE da Terra e do Sol vistos de longe

  // Domo do céu: gradiente zênite→horizonte, brilho do sol, crepúsculo; só aparece dentro de uma atmosfera
  const FISICO = !Cena.cru && !Cena.coarse, CEU_F = `uniform float uFis;
// CÉU FÍSICO (Terra, Médio e Ultra): a luz do Sol atravessa o ar e se espalha: moléculas (o azul sai mais, o vermelho passa), poeira fina (clarão em volta do Sol) e ozônio (o azul do crepúsculo). 10 paradas no
// caminho de quem olha; o trecho até o Sol sai numa conta só (Chapman), que já inclui a sombra da Terra. Em km. A MESMA conta existe em JS (ceuF), para a bruma do chão ter a cor do horizonte: mudar uma exige mudar a outra
float chp(float mu,float r,float H){float x=r/H,c=sqrt(1.5708*x);if(mu>=0.)return c/((c-1.)*mu+1.);float s=sqrt(max(1.-mu*mu,0.));return 2.*sqrt(1.5708*x*s)*exp(min(x*(1.-s),50.))-c/(1.-(c-1.)*mu);}
vec3 fisico(float mu,float mS,float cs){mu=max(mu,.004);float r=6371.5,T=-r*mu+sqrt(r*r*mu*mu+1270455.),oR=0.,oM=0.,a=0.,pR=.0597*(1.+cs*cs),pM=.0336/pow(max(1.5776-1.52*cs,.01),1.5);vec3 bR=vec3(5.8,13.5,33.1)*1e-3,L=vec3(0.);
for(int i=0;i<10;i++){float f=float(i+1)*.1,b=T*f*f,t=(a+b)*.5,dt=b-a;a=b;float q=sqrt(r*r+t*t+2.*r*t*mu),h=max(q-6371.,0.),m=clamp((r*mS+t*cs)/q,-1.,1.),dR=exp(-h/8.),dM=exp(-h/1.2);oR+=dR*dt*.5;oM+=dM*dt*.5;
float s=clamp((m+.12)*2.,0.,1.);s*=s*.0358;vec3 ts=exp(-min(bR*8.*dR*chp(m,q,8.)+.0033*1.2*dM*chp(m,q,1.2)+vec3(.65,1.88,.085)*.015*(m>0.?1./max(m,.09):14.),80.)),tv=exp(-bR*oR-.0033*oM);
L+=tv*dt*(bR*dR*(pR*ts+s)+.003*dM*(pM*ts+s));oR+=dR*dt*.5;oM+=dM*dt*.5;}
float e=1.-clamp((mS+.1)*2.,0.,1.);return pow(1.-exp(-L*31.*(1.+1.3*e*e)),vec3(1.08));}
`;
  // cor média do horizonte nas quatro direções (mesma conta do shader)
  const hF = new THREE.Color(); let mF = 9; function ceuF(mS) {
    if (Math.abs(mS - mF) < .002) return hF; mF = mS; const bR = [.0058, .0135, .0331], O = [.65, 1.88, .085], r = 6371.5, mu = .05, T = -r * mu + Math.sqrt(r * r * mu * mu + 1270455), S = [0, 0, 0], ch = (mu, r, H) => { const x = r / H, c = Math.sqrt(1.5708 * x); if (mu >= 0) return c / ((c - 1) * mu + 1); const s = Math.sqrt(1 - mu * mu); return 2 * Math.sqrt(1.5708 * x * s) * Math.exp(Math.min(x * (1 - s), 50)) - c / (1 - (c - 1) * mu); };
    const e = 1 - Utils.clamp((mS + .1) * 2, 0, 1), E = 31 * (1 + 1.3 * e * e), sS = Math.sqrt(Math.max(0, 1 - mS * mS));
    for (const az of [1, 0, 0, -1]) { const cs = mu * mS + az * sS * .9987, pR = .0597 * (1 + cs * cs), pM = .0336 / Math.pow(Math.max(1.5776 - 1.52 * cs, .01), 1.5), L = [0, 0, 0]; let oR = 0, oM = 0, a = 0;
      for (let i = 0; i < 10; i++) { const f = (i + 1) * .1, b = T * f * f, t = (a + b) / 2, dt = b - a; a = b; const q = Math.sqrt(r * r + t * t + 2 * r * t * mu), h = q - 6371, m = Utils.clamp((r * mS + t * cs) / q, -1, 1), dR = Math.exp(-h / 8), dM = Math.exp(-h / 1.2); oR += dR * dt / 2; oM += dM * dt / 2; const s = Utils.clamp((m + .12) * 2, 0, 1) ** 2 * .0358, cR = ch(m, q, 8), cM = ch(m, q, 1.2);
        for (let k = 0; k < 3; k++) { const ts = Math.exp(-Math.min(80, bR[k] * 8 * dR * cR + .00396 * dM * cM + O[k] * .015 * (m > 0 ? 1 / Math.max(m, .09) : 14))); L[k] += Math.exp(-bR[k] * oR - .0033 * oM) * dt * (bR[k] * dR * (pR * ts + s) + .003 * dM * (pM * ts + s)); } oR += dR * dt / 2; oM += dM * dt / 2; }
      for (let k = 0; k < 3; k++) S[k] += Math.pow(1 - Math.exp(-L[k] * E), 1.08) / 4; }
    return hF.setRGB(...S, THREE.LinearSRGBColorSpace); }
  const domo = new THREE.Mesh(new THREE.SphereGeometry(100, 24, 16), new THREE.ShaderMaterial({ side: THREE.BackSide, transparent: true, depthWrite: false, fog: false,
    uniforms: { uUp: { value: new THREE.Vector3(0, 1, 0) }, uSun: { value: new THREE.Vector3(0, 1, 0) }, uA: { value: 0 }, uDay: { value: 1 }, uDip: { value: 0 }, uLi: { value: 0 }, uBn: { value: 0 }, uLc: { value: new THREE.Vector4(0, 0, 0, 0) }, uTop: { value: new THREE.Color() }, uHor: { value: new THREE.Color() }, uCrep: { value: new THREE.Color(1, .5, .2) }, uCV: { value: 0 }, uMa: { value: 0 }, uAg: { value: 0 }, uRl: { value: new THREE.Vector4() }, uRc: { value: new THREE.Vector4() }, uFis: { value: 0 } },
    vertexShader: 'varying vec3 vD;void main(){vD=position;gl_Position=projectionMatrix*vec4(mat3(viewMatrix)*position,1.);gl_Position.z=gl_Position.w*.9999999;}',
    fragmentShader: `precision highp float;uniform vec3 uUp,uSun,uTop,uHor,uCrep;uniform float uA,uDay,uDip,uLi,uBn,uCV,uMa,uAg;uniform vec4 uRl,uRc,uLc;varying vec3 vD;
${FISICO ? CEU_F : ''}float hB(vec3 p){p=fract(p*.3183099+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
float nB(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);return mix(mix(mix(hB(i),hB(i+vec3(1.,0.,0.)),f.x),mix(hB(i+vec3(0.,1.,0.)),hB(i+vec3(1.,1.,0.)),f.x),f.y),mix(mix(hB(i+vec3(0.,0.,1.)),hB(i+vec3(1.,0.,1.)),f.x),mix(hB(i+vec3(0.,1.,1.)),hB(i+vec3(1.,1.,1.)),f.x),f.y),f.z);}
void main(){vec3 d=normalize(vD);float h=dot(d,uUp),s=max(dot(d,uSun),0.);
float x=asin(clamp(h,-1.,1.))+uDip; // altura angular acima do horizonte REAL: o planeta é curvo, então o horizonte fica abaixo de h=0
vec3 c=mix(uHor,uTop,pow(clamp(h,0.,1.),.55));c=mix(c,uHor*.6,smoothstep(0.,-.35,h));
float band=exp(-max(x,0.)/.1)*smoothstep(-.02,0.,x);
float tw=(1.-smoothstep(0.,.4,abs(dot(uUp,uSun))))*uA,tn=min(1.,tw*1.3/max(uA,.05)),qs=tn*uDay/max(uA,.05)*exp(-max(x,0.)/.22)*(.3+.7*s); // tn: quanto é hora do poente
c*=mix(vec3(1.),uCrep*.62+.4,qs);
c=mix(c,mix(uHor,vec3(1.,.96,.88),${Cena.cru ? '.15' : '.4'})*(1.+${Cena.ultra ? '.05' : Cena.cru ? '.0' : '.35'}*uDay),band*${Cena.ultra || Cena.cru ? '.5' : '.7'}); // bruma luminosa rente ao horizonte
c+=vec3(1.,.5,.25)*band*pow(s,2.)*.5*uDay; // espalhamento: mais quente do lado do sol
c+=vec3(1.,.97,.9)*exp(-pow(x/.012,2.))*${Cena.ultra ? '.1' : Cena.cru ? '.06' : '.22'}*uDay*(1.-.85*uLi)*(1.-.85*tn); // fio de luz no limite do planeta
if(uCV>.01){float an=clamp(-dot(normalize(d-uUp*h+1e-4),normalize(uSun-uUp*dot(uUp,uSun)+1e-4)),0.,1.),y0=max(-asin(clamp(dot(uUp,uSun),-1.,1.)),0.);an*=an*uCV;c*=1.-.3*an*smoothstep(y0+.05,y0-.03,x);c+=vec3(.34,.13,.2)*an*exp(-pow((x-y0-.13)/.09,2.));} // do lado oposto ao Sol: a sombra da Terra subindo, com a faixa rosa em cima
c+=uCrep*tw*pow(s,3.)*.8*pow(1.-abs(h),2.);c+=vec3(1.,.85,.6)*${Cena.ultra ? 'pow(s,24.)*.6' : '(pow(s,220.)*.6+pow(s,24.)*.08)'}*uDay;c+=(uCrep*.5+vec3(.28,.06,.24))*tw*(1.-uDay*.6)*exp(-pow((x-.26)/.17,2.))*(.12+.6*s*s); // véu rosado acima do poente
${Cena.cru ? 'c=mix(c,vec3(1.,.97,.8),uDay*(.3*pow(max(s,0.),260.)+.7*smoothstep(.9993,.9997,s)));' : ''} // cartoon: um disco pequeno e um clarão macio (os anéis chapados pareciam uma bola enorme no céu)
${FISICO ? 'if(uFis>.004){vec3 cf=fisico(sin(max(x,0.)),dot(uUp,uSun),dot(d,uSun))+vec3(1.,.85,.6)*pow(s,24.)*.25*uDay;c=mix(c,cf,uFis*(1.-.35*exp(-max(x,0.)/.05)));}' : ''}
c+=vec3(.05,.16,.08)*${Cena.ultra ? '.4' : '.8'}*uAg*exp(-pow((x-.14)/.05,2.))+vec3(.55,.6,.9)*uRl.w*pow(max(dot(d,uRl.xyz),0.),18.)*exp(-abs(x)/.16); // brilho verde da noite · relâmpago de calor
if(uRc.w>.01)c+=vec3(.5,.6,1.)*uRc.w*(1.-.75*uDay)*(.1+.75*pow(max(dot(d,uRc.xyz),0.),5.))*exp(-max(x,0.)/.55); // o céu acende do lado em que o raio caiu
float al=uA;if(uMa>.01){float m=uMa*exp(-pow(dot(uUp,uSun)/.2,2.))*(.6*pow(s,3.5)+.4*pow(s,30.))*exp(-max(x,0.)/.45);c=mix(c,mix(vec3(.3,.55,1.),vec3(.85,.94,1.),pow(s,40.)),min(1.,m*2.5));al=max(al,min(.95,m*1.5));} // Marte: a poeira fina deixa o poente azul
if(uLi>.01){float w=.05+.13*uA,b=uLi*exp(-max(x,0.)/w);if(uLc.w>.5){c=mix(c,uLc.rgb*(.55+.45*exp(-max(x,0.)/(w*.5))),b);al=max(al,b);}else c=mix(c,mix(vec3(.22,.48,.95),vec3(.64,.82,.99),exp(-max(x,0.)/(w*.5)))*mix(vec3(1.),vec3(1.02,.68,.62),tn),b*(1.-.35*uA)*(1.-.4*tn));al=max(al,b*.95);} // subindo: o ar vira uma faixa azul luminosa colada no horizonte, com o preto por cima
float mx=max(c.r,max(c.g,c.b));if(mx>1.)c=mix(c,c/mx,.8*tn); // o clarão do poente satura em laranja, não em branco
if(uBn>.01&&x>-.012&&x<.1){vec3 q=normalize(d-uUp*h);float e1=nB(q*7.),e2=nB(q*23.),e3=nB(q*62.+uUp*x*55.),e4=nB(q*150.+uUp*x*140.),H=.006+.062*smoothstep(.3,.8,e1)*(.35+.65*e2)+.012*e2,y=x/H; // torres de nuvem de verdade ao longe, recortadas acima da linha do horizonte
float k=smoothstep(.0,.0045,H*(.62+.5*e3+.2*e4)-x)*smoothstep(-.012,.004,x);if(k>.01){float li=clamp(.18+.6*y+.55*(e3-.5)+.3*(e4-.5)+.2*dot(q,uSun),0.,1.);vec3 n=mix(vec3(.6,.72,.87),vec3(1.,.99,.96),li);
n=mix(n,mix(uHor,vec3(.64,.82,.99)*uDay/max(uA,.05),uLi),.48-.38*smoothstep(0.,.8,y));k*=uBn*.93;n=mix(min(c,1.)*mix(.86,1.05,li)+uCrep*.1*tn*li,n,uDay/max(uA,.05)*(1.-tn)); /* no poente e à noite a nuvem é o próprio céu, um pouco mais escuro ou aceso */ c=mix(c,n,k);al=max(al,k);}}
gl_FragColor=vec4(c,al*(1.-smoothstep(-.03,-.3,x)));}` }));
  domo.renderOrder = -100; domo.frustumCulled = false;
  const HORQ = new THREE.Color(0xffe6c4), cTop = new THREE.Color(), cHor = new THREE.Color(), TOPD = new THREE.Color(Cena.cru ? 0x1f6fe8 : 0x2c78d6), HORD = new THREE.Color(Cena.cru ? 0x8fdcff : 0xbfe6ff), TOPN = new THREE.Color(0x061029), HORN = new THREE.Color(0x1a2a55), cGr = new THREE.Color(0x707884), cBr2 = new THREE.Color(), cPo = new THREE.Color().setRGB(.72, .52, .5, THREE.LinearSRGBColorSpace), cBr = new THREE.Color().setRGB(.58, .77, .97, THREE.LinearSRGBColorSpace), cNt = new THREE.Color(0x080b13), cNh = new THREE.Color(0x1a2130) /* noite de chuva: azul de chumbo */;
  const R = Config.terraR;
  const T = Planetas.criar('Terra', 'oceano', 3, R, 0x4aa8ff);
  const terra = T.mesh, brilho = T.casca, nuvens = T.nuvens;
  function verNuvens(cp) { // também chamada com o jogo pausado, quando o tipo de nuvem muda no menu (gráficos avançados)
    nuvens.visible = luz.terra && !(luz.k < .05 && cp.distanceTo(CEN) > R * 1.25) && !Nuvens.on && Cena.op.nuvens !== 'nao' && cam.position.distanceTo(terra.position) < Config.terraR * 14; // longe da Terra as nuvens nem entram no desenho
    nuvens.userData.uMaxD.value = scene.fog.far * 1.05; if (nuvens.visible) nuvens.userData.seguir(cam.position); else if (Cena.op.nuvens === 'nao') nuvens.userData.apagar();
  }
  const nuvensQ = q => { nuvens.userData.q = q * Cena.op.nuvQtd; }; // menos nuvens quando o FPS cai
  // Sem planetas falsos no céu: todos os planetas do jogo são reais,
  // orbitam de verdade e podem ser visitados com a dobra espacial.
  if (Cena.ultra) { terra.renderOrder = -50; brilho.renderOrder = -55; /* o halo vem antes do chão (de longe a profundidade não separa os dois e o branco dele furava o globo em chuvisco) e das nuvens: por cima, ele as cortava num arco na linha do horizonte */ solGlow.renderOrder = -80; } // ordem: céu, clarão do Sol, Terra, nuvens volumétricas (-40), o resto
  scene.add(domo, solGlow, solMesh, estrelas, terra, brilho, nuvens);

  const solCor0 = solGlow.material.color.clone(), solVerde = new THREE.Color(.25, 1, .45);
  const olhaV = new THREE.Vector3(), vT = new THREE.Vector3(); let climaF = null, friaF = null, nubF = null; const forcarClima = (v, neva = null, tormenta = null, nublado = null) => { climaF = v; friaF = neva; nubF = v === null ? null : nublado; Tormenta.forcar(v === null ? null : tormenta || '', neva ? 0 : v); };
  const sdT2 = new THREE.Vector3(), cExp = new THREE.Color(1, .82, .6), sdT = new THREE.Vector3(), sdcT = new THREE.Vector3();
  // luz do Sol depois das armas: k = quanto ainda chega à câmera, vis/esc = o Sol ainda existe e o tamanho dele, cla = clarão de explosão no céu, terra = false quando ela já não existe
  const luz = { k: 1, vis: true, esc: 1, cla: 0, terra: true };
  // O céu visto de outro lugar (fenda.js): pinta tudo como se a câmera estivesse em p, chama f e devolve cada valor ao que era
  const cJ = new THREE.Vector3(); let soCeu = false;
  function janela(corpo, p, f) {
    const us = [...Object.values(domo.material.uniforms), Planetas.uHaze, Planetas.uHazeK, Planetas.uTem, Planetas.uSol].map(u => [u, u.value && u.value.clone && !u.value.isTexture ? u.value.clone() : u.value]), cores = [scene.background, scene.fog && scene.fog.color, solGlow.material.color].filter(Boolean).map(c => [c, c.clone()]);
    const ob = [domo, estrelas, solGlow, solMesh, solCoroa, Cena.solReal, Cena.solReal.target].filter(Boolean).map(o => [o, o.position.clone(), o.scale.clone(), o.visible, o.material && o.material.opacity]), fg = scene.fog && [scene.fog.near, scene.fog.far];
    cJ.copy(cam.position); cam.position.copy(p); soCeu = true; let r; try { r = atualizar(0, 0, 0, 1e5, 0, uTJ, corpo); } finally { soCeu = false; cam.position.copy(cJ); }
    try { f(r); } finally { for (const [u, x] of us) if (x && x.clone && !x.isTexture) u.value.copy(x); else u.value = x; for (const [c, x] of cores) c.copy(x); for (const [o, a, b, c, d] of ob) { o.position.copy(a); o.scale.copy(b); o.visible = c; if (d !== undefined) o.material.opacity = d; } if (fg) [scene.fog.near, scene.fog.far] = fg; }
  }
  let uTJ = 0;
  function atualizar(dt, px, pz, pyM, yaw, t, corpo) {
    // a Terra só "gira" (dia/noite) para quem está DENTRO do ar; saindo da atmosfera o céu para (antes ia até ~12 000 m de
    // altitude e todos os planetas escorregavam juntos no HUD, mesmo estando a milhões de km)
    const fDia = luz.terra ? 1 - Utils.suave(Config.terraR + 2600, Config.terraR + 4200, cam.position.distanceTo(CEN)) : 0; /* as serras vão a 2400 u: com o limite antigo (1300), lá em cima o tempo e a hora paravam */ // sem a Terra não há dia: o céu fica parado
    hora += dt * 6.283 / 1500 * fDia; qDia.setFromAxisAngle(EIXO, hora);
    if (climaF !== null) climaA = climaF; // clima forçado pelo teste do aparelho
    // o tempo é de cada LUGAR (meteo.js): dá para entrar na chuva e sair dela
    vT.copy(cam.position).sub(CEN); const mt = !soCeu && luz.terra && fDia > .01 ? Meteo.passo(dt, vT) : null, to = soCeu ? null : Tormenta.passo(dt, vT, corpo && corpo.terra ? mt : null);
    const hN = Nuvens.esc() > 1 ? 3 : 1, alvoT = climaF !== null ? climaF : mt ? Math.max(mt.chu, .9 * Furacao.estado.k) * (1 - Furacao.estado.olho) * (1 - Utils.suave(1800 * hN, 3600 * hN, vT.length() - Config.terraR)) : 0; nubA += ((climaF !== null ? nubF === null ? climaF : nubF : mt ? mt.nub * .5 * (1 - Furacao.estado.olho) : 0) - nubA) * Math.min(1, (nubF === null ? .4 : 1.6) * dt);
    climaA += (alvoT - climaA) * Math.min(1, (nubF === null ? .4 : 1.6) * dt);
    const sobre = Utils.suave(550, 900, vT.length() - Config.terraR), cC = climaA * (1 - sobre), nC = nubA * (1 - sobre), cV = Nuvens.ativa ? 0 : 1, cinza = Math.max(cC, nC * .8) * cV, cD = cC * cV; /* com nuvens de volume quem fecha o céu são elas: pintar o céu inteiro de cinza o deixava branco só de chegar perto de uma */ // o CÉU de quem está acima das nuvens é limpo: a tempestade fica lá embaixo. A chuva, os raios e a nuvem carregada continuam com climaA
    const sa = Math.sin(hora), cp = cam.position, sd = sdT.copy(S0).applyQuaternion(qDia);
    solPrev.copy(solPos); solPos.copy(CEN).addScaledVector(sd, DSOL); if (dt > 0) solV.copy(solPos).sub(solPrev).multiplyScalar(1 / dt); solMesh.position.copy(solPos); if (solCoroa) { solCoroa.position.copy(solPos); if (!Cena.ultra) solCoroa.visible = cam.position.distanceTo(solPos) < RSOL * 45; } // fora do ultra: de longe o Sol é um pontinho, a coroa nem é desenhada
    const sdc = sdcT.copy(solPos).sub(cp).normalize(), dSol = cp.distanceTo(solPos); // direção do Sol vista de onde você está
    // Céu depende do corpo mais próximo: densidade do ar (rho) e posição do sol no local
    const atm = corpo ? Utils.clamp(corpo.rho * 1.5 * (corpo.veu || 1), 0, 1) : 0, espacial = 1 - atm, noTerra = corpo && corpo.terra ? 1 : 0;
    const sdL = corpo && corpo.sol || sdc; // o céu segue a estrela DESTE mundo, não o nosso Sol
    const udn = corpo ? corpo.up.dot(sdL) : 0, dia = corpo ? Utils.clamp(udn * 2.5 + .3, 0, 1) * atm * luz.k : 0;
    ceu.copy(NOITE).lerp(corpo ? corpo.cor : DIA, dia)
      .lerp(CREP, Math.max(0, 1 - Math.abs(udn) / .25) * .5 * atm * luz.k)
      .lerp(TEMPESTADE, Math.max(cC * .75, nC * .5) * atm * noTerra)
      .lerp(VAZIO, espacial);
    if (!soCeu) clarão = Raios.atualizar(dt, atm > .5 && noTerra ? climaA : 0, cp, olhaV.set(0, 0, -1).applyQuaternion(cam.quaternion), AudioFX.trovão);
    ceu.multiplyScalar(1 + clarão * 1.2); if (luz.cla > .01 && atm > .02) ceu.lerp(cExp, Math.min(.75, luz.cla * .5) * atm);
    scene.background.copy(ceu); if (!noTerra && atm < .999) scene.background.lerp(VAZIO, 1 - atm * atm); // no ar rarefeito quem pinta o céu é a cúpula: o fundo chapado aparecia marrom ou roxo atrás dela
    if (corpo) { // céu do corpo atual: azul na Terra, tingido nos outros mundos
      const diaC = noTerra ? dia : Utils.clamp(udn * 2.5 + .3, 0, 1) * luz.k; /* nos outros mundos quem apaga o céu com a altura é a transparência; escurecer para o azul da noite da Terra deixava o céu de Marte roxo */
      const quente = !noTerra && corpo.cor.r > corpo.cor.b; /* céu amarelado puxa para o âmbar; misturado com o azul da Terra ficava esverdeado */ cTop.copy(corpo.cor).multiplyScalar(.75); if (quente) { cTop.g *= .82; cTop.b *= .62; } const tdia = noTerra ? TOPD : cTop, hdia = noTerra ? HORD : corpo.hor ? cHor.setRGB(...corpo.hor) : cHor.copy(corpo.cor).lerp(quente ? HORQ : HORD, .4);
      domo.material.uniforms.uTop.value.copy(noTerra ? TOPN : cNo.copy(corpo.cor).multiplyScalar(.045)).lerp(tdia, diaC); domo.material.uniforms.uHor.value.copy(noTerra ? HORN : cNh2.copy(corpo.cor).multiplyScalar(.13)).lerp(hdia, diaC);
      domo.material.uniforms.uTop.value.lerp(noTerra ? ZEN_ALTO : cZa.copy(cTop).multiplyScalar(.06), Utils.clamp((1 - atm) * 1.4, 0, 1) * .85); // subindo: o zênite vira azul-escuro antes do preto (o horizonte ainda brilha)
      if (noTerra) { domo.material.uniforms.uTop.value.lerp(cGr, cinza * (nubF > 0 ? .95 : .6) * dia); domo.material.uniforms.uHor.value.lerp(cGr, cinza * (nubF > 0 ? .95 : .6) * dia); const nt = cD * .7 * (1 - dia); domo.material.uniforms.uTop.value.lerp(cNt, nt); domo.material.uniforms.uHor.value.lerp(cNh, nt); domo.material.uniforms.uRc.value.copy(Temporal.u.uRc.value); }
      domo.material.uniforms.uUp.value.copy(corpo.up); domo.material.uniforms.uSun.value.copy(sdL);
      Nuances.ceu(domo.material.uniforms, corpo, sdL, cD * noTerra, scene.background);
      if (FISICO) { const w = noTerra * atm * luz.k * (1 - Utils.clamp(cinza * 1.25, 0, 1)) * Utils.suave(-.14, -.05, udn), U = domo.material.uniforms; U.uFis.value = w; if (w > .004) U.uHor.value.lerp(ceuF(udn), w * .6); } // a bruma do chão sai de uHor
      const dipF = 1 - Utils.suave(.1, .3, corpo.dip || 0); // acima da atmosfera real (~300 km) o domo some: do espaço só se vê o planeta e o fino halo dele
      domo.material.uniforms.uA.value = atm * dipF; domo.material.uniforms.uDay.value = dia; domo.material.uniforms.uDip.value = corpo.dip || 0; { const hC = cam.position.distanceTo(CEN) - Config.terraR; domo.material.uniforms.uLi.value = noTerra * luz.k * Utils.suave(-.12, .2, udn) * Utils.suave(700, 2600, hC) * (1 - Utils.suave(60000, 250000, hC)); if (!noTerra && corpo.ar) { domo.material.uniforms.uLi.value = corpo.ar * (1 - atm) * (1 - Utils.suave(60000, 250000, corpo.alt)); const h = domo.material.uniforms.uHor.value; domo.material.uniforms.uLc.value.set(h.r, h.g, h.b, 1); } else domo.material.uniforms.uLc.value.w = 0; /* outros mundos: a mesma faixa de ar colada no horizonte, na cor do céu deles; sem ela o planeta acabava num corte seco contra o fundo */ domo.material.uniforms.uBn.value = Cena.op.nuvens === 'nao' || Nuvens.ativa /* com nuvens de volume, as pintadas no horizonte sobravam */ ? 0 : noTerra * atm * (1 - .75 * Math.max(cC, nC * .6)) * (1 - Utils.suave(6000, 24000, hC)); } domo.visible = atm * dipF > .01 || domo.material.uniforms.uLi.value > .01 || domo.material.uniforms.uMa.value > .01;
      Planetas.uHaze.value.copy(domo.material.uniforms.uHor.value).lerp(cBr2.copy(cBr).lerp(cPo, (1 - Utils.suave(.05, .4, Math.abs(udn))) * .75), noTerra * domo.material.uniforms.uLi.value * .9); if (!cV) Planetas.uHaze.value.lerp(cGr, Math.max(cC, nC * .5) * .9 * dia * noTerra); /* a bruma do chão, sim, fica cinza na chuva */ /* no alto, a bruma do chão tem a cor da faixa do horizonte: chão e céu se encontram sem risco */ Planetas.uHazeK.value = atm * (noTerra ? .00005 : .00012); /* sem as torres de nuvem da Terra no horizonte, é a bruma que junta chão e céu */
    } else { domo.visible = false; Planetas.uHazeK.value = 0; }
    scene.fog.color.copy(ceu); Planetas.uTem.value = noTerra * atm * Math.min(1, Math.max(climaA, nubA * .8));
    scene.fog.near = Utils.lerp(400, 2000, espacial);
    scene.fog.far = Utils.lerp(6000, 500000, espacial);
    estrelas.material.opacity = Math.max(1 - dia, 0) * (1 - cC * noTerra) * .9 * (.1 + .9 * espacial) * Gestos.est * Nuances.est * (1 - .55 * Altura.k * (corpo && corpo.up ? Utils.clamp(sdL.dot(corpo.up) * 3 + .3, 0, 1) : 0)); /* a Terra acesa ofusca as estrelas */ Espaco.crep = FISICO && corpo ? 1 - noTerra * atm * Utils.suave(-.2, -.06, udn) : 1; estrelas.material.opacity *= Espaco.crep; /* só aparecem no fim do crepúsculo */
    solGlow.position.copy(solPos); { const g = Math.max(RSOL * 7, dSol * (Cena.ultra ? .12 : Utils.lerp(.26, .12, noTerra * atm)) * (1 - .6 * atm) * Utils.clamp(Math.pow(DSOL / dSol, .35), .4, 1.3)); solGlow.scale.set(g, g, 1); } /* no tamanho real o disco tem 2 pontos de tela e sumia entre as estrelas: o ofuscamento mostra que é o Sol, e encolhe nos mundos distantes */ solGlow.scale.multiplyScalar(luz.esc); solGlow.visible = luz.vis; solMesh.visible = luz.vis; solMesh.scale.setScalar(luz.esc); if (solCoroa) { solCoroa.material.uniforms.uEsc.value = luz.esc * (1 - .3 * Planetas.uFo.value.z * Utils.suave(1.3, 3, dSol / RSOL)); if (Cena.ultra) solCoroa.visible = luz.vis; else if (!luz.vis) solCoroa.visible = false; } solGlow.material.opacity = luz.esc * (1 - .45 * dia) * Utils.clamp((dSol - RSOL) / (RSOL * 4), .08, 1);
    Matizes.corSol(solGlow.material.color.copy(solCor0)).lerp(solVerde, Nuances.verde * .85);
    estrelas.position.copy(cp);
    Cena.solReal.position.copy(cp).addScaledVector(sdc, 10000);
    Cena.solReal.target.position.copy(cp);
    Planetas.uSol.value.copy(sd); if (luz.k < 1) { sdT2.copy(cp).sub(CEN).normalize(); Planetas.uSol.value.multiplyScalar(luz.k).addScaledVector(sdT2, luz.k - 1).normalize(); } // sem Sol é noite onde quer que se esteja: a "luz" passa para baixo do chão
    if (soCeu) return { espacial, dia, clarão: 0 }; Planetas.uT.value = uTJ = t;
    terra.visible = brilho.visible = luz.terra; terra.position.set(0, Mundo_Gen.SEA * Mundo_Gen.B - R, 0);
    brilho.position.copy(terra.position); nuvens.position.copy(terra.position); nuvens.rotation.y += dt * 14 / R;
    verNuvens(cp);
    { const fe = corpo && noTerra ? Tormenta.ceu(domo.material.uniforms, dia, scene.background) : 0; if (fe > 0) { solGlow.material.opacity *= 1 - .85 * fe; estrelas.material.opacity *= 1 - fe; domo.material.uniforms.uBn.value *= 1 - fe; } Aurora.atualizar(dt, vT, dia, Math.max(cC, nC * 1.4, fe), luz.terra); }
    const alvoClima = climaA * noTerra * (1 - Utils.suave(250, 700, pyM - (to.chao || 0) / Config.bloco)); /* do chão, não do mar: na serra não chovia */
    const fria = to.frio > .5; // neva onde é frio: perto dos polos e no alto das montanhas
    const cm = to.clima || climaF === null && corpo && corpo.clima; Clima.atualizar(dt, to.clima ? to.nivel : cm ? corpo.climaK : alvoClima, (friaF === null ? fria : friaF) && alvoClima > .02, cp, t, corpo && corpo.up, cm);
    return { espacial, dia, clarão };
  }
  const ceuNaCamara = p => estrelas.position.copy(p);
  // RELÓGIO: hora solar do lugar (12h = Sol no ponto mais alto). O dia dura 25 min; a data é a do navegador
  const hA = new THREE.Vector3(), hB = new THREE.Vector3(), hC = new THREE.Vector3(), relogio = { h: 12, hora: '12:00', data: '', dia: '' };
  function horaEm(d, sol) { hA.copy(d).addScaledVector(EIXO, -d.dot(EIXO)); if (sol) hB.copy(sol); else hB.copy(S0).applyAxisAngle(EIXO, hora); hB.addScaledVector(EIXO, -hB.dot(EIXO)); return ((12 + Math.atan2(hC.crossVectors(hA, hB).dot(EIXO), hA.dot(hB)) * 3.8197186) % 24 + 24) % 24; }
  let minA = -1; function marcarHora(h) { if (h === null) { if (minA === -1) marcarHora(12); if (minA !== -2) { minA = -2; relogio.hora = ''; } return; } const m = Math.floor(h * 60) % 1440; if (m === minA) return; if (minA < 0 || m % 60 === 0) { const d = new Date(), l = Idioma.lang === 'pt' ? 'pt-BR' : Idioma.lang; relogio.data = d.toLocaleDateString(l, { day: '2-digit', month: '2-digit', year: 'numeric' }); relogio.dia = d.toLocaleDateString(l, { day: '2-digit', month: '2-digit' }); } minA = m; relogio.h = h; relogio.hora = String(m / 60 | 0).padStart(2, '0') + ':' + String(m % 60).padStart(2, '0'); }
  function acertarHora(d, h) { hora += (h - horaEm(d)) / 3.8197186; qDia.setFromAxisAngle(EIXO, hora); solPos.copy(CEN).addScaledVector(hB.copy(S0).applyQuaternion(qDia), DSOL); solMesh.position.copy(solPos); marcarHora(horaEm(d)); }
  return { relogio, horaEm, marcarHora, acertarHora, get chuva() { return climaA; }, get forcado() { return climaF; }, luz, brilhoTerra: brilho, nuvensTerra: nuvens, terra, forcarClima, ceuNaCamara, janela, atualizar, nuvensQ, verNuvens, solPos, solV, solMesh, RSOL, DSOL,
    qDia, S0, EIXO, CEN };
})();
