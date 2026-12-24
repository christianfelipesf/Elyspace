'use strict';
/* ============================================================
   MÓDULO: Universos — a cara dos buracos de minhoca e dos universos alternativos (as regras e a hora de aparecer ficam em fenomenos.js)
   CÉU: cada universo tem o seu, desenhado por função (sem imagem). A MESMA função pinta a abóbada e o que se vê por dentro do buraco:
        olhando para ele já dá para saber aonde leva.
   BURACO: uma esfera, não um disco. Dentro, o outro céu entortado (na borda cabe quase o céu inteiro); em volta, luz arrastada em arcos.
   FILTRO: um retângulo por cima da cena tinge tudo; no NEGATIVO ele inverte as cores (no ultra, que tem cor além do branco, quem inverte é o CSS da tela).
   ============================================================ */
const Universos = (() => {
  const { scene, cam, ren, cru, ultra } = Cena, V = () => new THREE.Vector3(), uT = { value: 0 };
  // n: desenho do céu · c: cores do túnel e da borda · tinta: multiplica a cena
  const T = {
    casa: { n: 0, c: [0x2a8cff, 0x8fe6ff] }, sistema: { n: 0, c: [0x12c98a, 0xb0ffe0] }, dano: { n: 6, c: [0xff3a1c, 0xffb08a] },
    ESPELHO: { n: 1, c: [0x7a3cff, 0xe0b0ff], tinta: [.92, .8, 1.08] }, PLUMA: { n: 2, c: [0x3cc8ff, 0xe8fbff], tinta: [.88, 1.04, 1.08] }, OURO: { n: 3, c: [0xffa81c, 0xfff0b0], tinta: [1.1, .98, .72] },
    'MELAÇO': { n: 4, c: [0xc8480c, 0xffb060], tinta: [1.06, .84, .66] }, NEGATIVO: { n: 5, c: [0xdfe6ee, 0x20242a] },
  };
  const CEU = `
float hU(vec3 p){p=fract(p*.3183099+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
float nU(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);return mix(mix(mix(hU(i),hU(i+vec3(1.,0.,0.)),f.x),mix(hU(i+vec3(0.,1.,0.)),hU(i+vec3(1.,1.,0.)),f.x),f.y),mix(mix(hU(i+vec3(0.,0.,1.)),hU(i+vec3(1.,0.,1.)),f.x),mix(hU(i+vec3(0.,1.,1.)),hU(i+vec3(1.,1.,1.)),f.x),f.y),f.z);}
float est(vec3 d,float s,float c){vec3 p=d*s,i=floor(p),f=fract(p)-.5;float h=hU(i+7.);return step(c,h)*smoothstep(.34,.04,length(f+(vec3(hU(i+1.),hU(i+2.),hU(i+3.))-.5)*.4))*(.4+.6*fract(h*91.));}
${cru ? 'float dg(float x){return floor(x*5.+.5)/5.;}' : 'float dg(float x){return x;}'}
vec3 ceuU(vec3 d,float u,float t){
 if(u<.5){float n=nU(d*2.3+4.),m=nU(d*6.-2.);return mix(vec3(.01,.02,.06),vec3(.1,.2,.5),dg(smoothstep(.45,.95,n*.7+m*.4)))+est(d,34.,.86)+est(d,70.,.93)*.6;}
 if(u<1.5){vec3 q=d;for(int i=0;i<3;i++){q=abs(q)-vec3(.28,.2,.34);q.xy=mat2(.8,-.6,.6,.8)*q.xy;q.yz=mat2(.92,-.39,.39,.92)*q.yz;} // dobras: o céu é um caleidoscópio
  float n=nU(q*5.+vec3(0.,t*.12,0.)),e=1.-smoothstep(.0,.035,min(min(abs(q.x),abs(q.y)),abs(q.z)));vec3 c=mix(vec3(.05,.0,.14),vec3(.5,.14,.85),dg(smoothstep(.2,.9,n)));return c+vec3(.75,.5,1.)*e*.6+est(q,16.,.9);}
 if(u<2.5){float a=nU(d*2.6+t*.03),b=${cru ? 'nU(d*6.+a*2.)' : 'nU(d*7.+a*2.)*.55+nU(d*17.+a*3.)*.3+nU(d*39.)*.15'},r=pow(1.-abs(2.*(a*.65+b*.35)-1.),7.);vec3 c=mix(vec3(.16,.42,.66),vec3(.5,.82,.95),dg(clamp(d.y*.5+.5+.3*(b-.5),0.,1.)));return c+vec3(.6,.75,.8)*dg(r);} // fiapos de luz num mar claro
 if(u<3.5){float n=nU(d*3.+t*.04),a=acos(clamp(d.y,-1.,1.)),w=abs(fract(a*4.5+n*.5-t*.05)-.5)*2.,g=pow(1.-w,5.);vec3 c=mix(vec3(.2,.08,.01),vec3(.85,.5,.1),dg(smoothstep(.15,.95,n*.7+.3*(1.-w))));return c+vec3(1.,.82,.4)*dg(g)*.8+vec3(1.,.95,.7)*est(d,48.,.9);} // cascas de ouro
 if(u<4.5){vec3 q=d*2.2+vec3(0.,-t*.05,0.);float a=nU(q),b=${cru ? 'nU(q+a*2.6+t*.03)' : 'nU(q+a*2.6+t*.03)*.72+nU(q*4.+a*5.)*.2+nU(q*11.+a*9.)*.08'};vec3 c=mix(vec3(.1,.025,.01),vec3(.75,.27,.05),dg(smoothstep(.3,.7,b)));return c+vec3(1.,.6,.2)*dg(smoothstep(.72,.9,b))*.7;} // xarope que escorre
 if(u<5.5){float n=nU(d*2.),m=nU(d*5.+3.);return vec3(.05,.045,.04)+vec3(.28,.2,.14)*dg(smoothstep(.5,.95,n*.7+m*.4))+est(d,30.,.8)+est(d,64.,.9)*.8;}
 float n=nU(d*3.+t*.5),m=nU(d*9.-t);return mix(vec3(.08,.0,.0),vec3(1.,.3,.06),pow(n*.6+m*.4,3.)*2.);}`;
  const MIST = { blending: THREE.CustomBlending, blendSrc: THREE.SrcAlphaFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor };
  // ---------- abóbada: cobre estrelas e clarão do Sol, fica atrás de todo o resto
  const uC = { uU: { value: 1 }, uK: { value: 0 }, uT }, domo = new THREE.Mesh(new THREE.SphereGeometry(cam.far * .5, 20, 14), new THREE.ShaderMaterial({ side: THREE.BackSide, transparent: true, depthWrite: false, fog: false, uniforms: uC, ...MIST,
    vertexShader: 'varying vec3 vD;void main(){vD=position;vec4 p=projectionMatrix*vec4(mat3(viewMatrix)*position,1.);gl_Position=vec4(p.xy,p.w*.999999,p.w);}' /* no fundo de tudo: o que já foi desenhado (nave, chão) fica na frente */,
    fragmentShader: `precision highp float;uniform float uU,uK,uT;varying vec3 vD;${CEU}void main(){gl_FragColor=vec4(ceuU(normalize(vD),uU,uT),uK);}` }));
  domo.frustumCulled = false; domo.visible = false; domo.renderOrder = -60; scene.add(domo);
  // ---------- filtro
  const mat = (o, cor) => new THREE.ShaderMaterial(Object.assign({ transparent: true, depthTest: false, depthWrite: false, fog: false, blending: THREE.CustomBlending, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor, uniforms: { uC: { value: V().set(1, 1, 1) } }, vertexShader: 'void main(){gl_Position=vec4(position.xy,0.,1.);}', fragmentShader: `uniform vec3 uC;void main(){gl_FragColor=vec4(uC,${cor});}` }, o));
  const mMul = mat({ blendSrc: THREE.DstColorFactor, blendDst: THREE.ZeroFactor }, '1.'), mInv = mat({ blendSrc: THREE.OneMinusDstColorFactor, blendDst: THREE.OneMinusSrcColorFactor }, '1.'); // branco: 1 - cena; preto: não mexe
  const filtro = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), mMul); filtro.frustumCulled = false; filtro.visible = false; filtro.renderOrder = 90; if (ultra) filtro.layers.set(1); scene.add(filtro);
  let U = null, k = 0, inv = false;
  const cssInv = v => { if (inv === v) return; inv = v; ren.domElement.style.filter = v ? 'invert(1)' : ''; };
  // nome do universo (ou '') · resto: segundos que faltam · dia: quanto o céu do mundo está claro
  function atualizar(dt, nome, resto, dia, tapa) {
    uT.value = (uT.value + dt) % 2000; if (nome) U = T[nome]; k += ((nome ? 1 : 0) - k) * Math.min(1, dt * (nome ? 5 : 1.6)); if (k < .01 && !nome) { k = 0; U = null; }
    let v = k; if (nome && resto < 4) v *= .72 + .28 * Math.sin(uT.value * 9) * Math.sin(uT.value * 23); // a passagem vai se desfazendo: o céu falha
    domo.visible = !!U && !tapa; if (!U) { filtro.visible = false; cssInv(false); return; } uC.uU.value = U.n; uC.uK.value = v * (1 - .45 * dia); domo.position.copy(cam.position);
    if (U.n === 5) { if (ultra) { filtro.visible = false; cssInv(v > .5); } else { filtro.visible = v > .02; filtro.material = mInv; mInv.uniforms.uC.value.setScalar(v); } } else { cssInv(false); filtro.visible = true; filtro.material = mMul; mMul.uniforms.uC.value.set(...U.tinta.map(x => 1 + (x - 1) * v)); }
  }
  // ---------- buraco de minhoca
  const uB = { uU: { value: 0 }, uT, uA: { value: 0 }, uP: { value: V() }, uR: { value: 1 }, uC: { value: new THREE.Color() }, uC2: { value: new THREE.Color() } };
  const bur = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, fog: false, uniforms: uB, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor,
    vertexShader: `uniform vec3 uP;uniform float uR;varying vec2 vQ;varying vec3 vF,vX,vY;
void main(){vQ=position.xy*2.3;float d=max(length(uP),uR*1.02);vF=uP/max(length(uP),1e-3);vec3 u=vec3(viewMatrix[0][1],viewMatrix[1][1],viewMatrix[2][1]);vX=normalize(cross(vF,u));vY=cross(vX,vF);float e=uR*d/sqrt(d*d-uR*uR); // a esfera vista de perto ocupa mais que o raio
gl_Position=projectionMatrix*vec4(mat3(viewMatrix)*(uP+(vX*vQ.x+vY*vQ.y)*min(e,uR*4.)),1.);}`,
    fragmentShader: `precision highp float;uniform float uU,uT,uA;uniform vec3 uC,uC2;varying vec2 vQ;varying vec3 vF,vX,vY;${CEU}
void main(){float r=length(vQ);if(r>2.3)discard;vec2 q=vQ/max(r,1e-3);vec3 c;float al;
if(r<1.){float a=r*.55+pow(r,5.)*2.3,s=uT*.12;vec2 g=mat2(cos(s),-sin(s),sin(s),cos(s))*q;vec3 D=normalize(vF*cos(a)+(vX*g.x+vY*g.y)*sin(a));c=ceuU(D,uU,uT)*(uU>4.5&&uU<5.5?vec3(-1.):vec3(1.))+(uU>4.5&&uU<5.5?vec3(1.):vec3(0.));c*=1.-.35*smoothstep(.55,.93,r);c+=mix(uC,uC2,.5)*pow(r,9.)*1.1;al=1.;}
else{float x=r-1.;float an=atan(q.y,q.x),f=nU(vec3(q*(3.+4./(x+.35)),uT*.35))*.6+nU(vec3(q*9.+uT*.2,x*7.-uT*.8))*.4;c=uC2*exp(-x*26.)*1.5+uC*exp(-x*3.4)*(.35+1.1*smoothstep(.45,.85,f));c*=smoothstep(1.3,.75,x);al=0.;} // fora: anel de luz e arcos arrastados
gl_FragColor=vec4(c*uA,al*uA);}` }));
  bur.frustumCulled = false; bur.visible = false; bur.renderOrder = 2; if (ultra) bur.layers.set(1); Planetas.relCam(bur, uB.uP); scene.add(bur);
  const buraco = { abrir(p, tipo) { const t = T[tipo]; bur.position.copy(p); uB.uU.value = t.n; uB.uC.value.set(t.c[0]); uB.uC2.value.set(t.c[1]); uB.uA.value = 0; bur.visible = true; }, passo(R, a) { uB.uR.value = Math.max(R, .01); uB.uA.value = a; }, fechar() { bur.visible = false; }, get malha() { return bur; } };
  return { T, atualizar, buraco, get k() { return k; }, domo, filtro };
})();
