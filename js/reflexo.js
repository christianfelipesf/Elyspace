'use strict';
/* ============================================================
   MÓDULO: Reflexo — o que o metal reflete (nave, bots, estação, satélites, cabine)
   · normal: 4 ambientes prontos (céu da Terra, espaço, mundo quente, mundo gelado), trocados pelo lugar. Custo zero por quadro.
   · ULTRA: uma câmera cúbica de 256 px fotografa em volta da nave, UMA face a cada dois quadros (o cubo inteiro em 12, sem engasgo):
     o metal reflete o planeta de verdade, o Sol, as nuvens e o preto do espaço.
   · TIPOS: a tabela única de materiais. Nave, bots, alienígenas, estação e satélites pedem material(tipo, cor), para o mesmo metal parecer o mesmo em todo lugar.
   ============================================================ */
const Reflexo = (() => {
  const { ren, scene } = Cena;
  const pm = new THREE.PMREMGenerator(ren);
  // céu (topo → horizonte) e chão (horizonte → fundo) num equiretangular pequeno; Sol e alguns brilhos
  function pintar(ceuT, ceuH, chaoH, chaoB, solA, estrelas, faixas) {
    const c = document.createElement('canvas'); c.width = 512; c.height = 256; const x = c.getContext('2d');
    const g = x.createLinearGradient(0, 0, 0, 256); g.addColorStop(0, ceuT); g.addColorStop(.49, ceuH); g.addColorStop(.51, chaoH); g.addColorStop(1, chaoB);
    x.fillStyle = g; x.fillRect(0, 0, 512, 256);
    if (estrelas) { x.fillStyle = 'rgba(255,255,255,.8)'; for (let i = 0; i < 220; i++) x.fillRect((i * 197) % 512, (i * 83) % 256, 1, 1); }
    if (faixas) { x.fillStyle = '#e8eefc'; for (let i = 0; i < 4; i++) { x.fillRect(i * 128 + 10, 34, 74, 9); x.fillRect(i * 128 + 50, 92, 12, 26); } } // lâmpadas da oficina
    const s = x.createRadialGradient(150, 70, 0, 150, 70, 46); s.addColorStop(0, 'rgba(255,255,255,' + solA + ')'); s.addColorStop(.25, 'rgba(255,240,210,' + solA * .7 + ')'); s.addColorStop(1, 'rgba(255,220,170,0)');
    x.fillStyle = s; x.fillRect(0, 0, 512, 256);
    const t = new THREE.CanvasTexture(c); t.mapping = THREE.EquirectangularReflectionMapping;
    const r = pm.fromEquirectangular(t).texture; t.dispose(); return r;
  }
  const PRONTOS = {
    terra: pintar('#2f6cc4', '#cfe6ff', '#6f8a5a', '#2b3a24', 1, false),
    espaco: pintar('#03050c', '#0a1022', '#0a1022', '#020308', 1, true),
    quente: pintar('#7a3418', '#f0b070', '#8a4a26', '#2a120a', .9, false),
    frio: pintar('#3f7f9a', '#dff6ff', '#c6dbe6', '#5d7584', .8, false),
  };
  if (!Cena.cru) PRONTOS.oficina = pintar('#8d96a8', '#515868', '#1b1e26', '#0a0b0f', .6, false, true); // só para a tela de pintura
  pm.dispose();
  // ULTRA: cubo dinâmico
  let rtC = null, camC = null, face = 0, cheio = false, voltas = 0, par = false;
  if (Cena.ultra && Cena.op.reflexo) {
    rtC = new THREE.WebGLCubeRenderTarget(Cena.op.reflexo === 1 ? 128 : 256, { type: ren.extensions.has('EXT_color_buffer_float') ? THREE.HalfFloatType : THREE.UnsignedByteType, /* HDR: Sol, motor e lâmpada refletem mais fortes que o céu; em 8 bits tudo parava em 1 e o metal ficava chocho */ format: THREE.RGBAFormat, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter });
    camC = new THREE.CubeCamera(1, Config.camLonge, rtC); scene.add(camC);
    camC.coordinateSystem = ren.coordinateSystem; camC.updateCoordinateSystem(); camC.updateMatrixWorld(true); // quem vira cada face para o seu lado é o update() do three, que aqui não é chamado: sem isto as 6 faces olhavam para o mesmo lugar
  }
  // Ultra: o alfa diz a traco.js que aquilo é metal (.9 = tem o próprio reflexo de ambiente). Só pinta o alfa: sem a opção "Reflexo no metal", nada muda
  if (Cena.ultra) THREE.ShaderChunk.opaque_fragment += '\n#if defined(MARCA_METAL) && defined(OPAQUE)\ngl_FragColor.a=.9;\n#endif\n';
  const mats = []; let atual = null, ctxAtual = '';
  // DESEMPENHO: troca o PBR (MeshStandard + reflexo) por Lambert — luz simples por vértice, bem mais barato na placa
  const LAMB = ['color', 'map', 'emissive', 'emissiveIntensity', 'emissiveMap', 'transparent', 'opacity', 'side', 'fog', 'vertexColors', 'alphaTest', 'depthWrite'];
  function cru(mat) { const l = new THREE.MeshLambertMaterial(); for (const k of LAMB) if (mat[k] !== undefined) { if (mat[k] && mat[k].isColor) l[k].copy(mat[k]); else l[k] = mat[k]; } if (mat.userData.casco !== false) l.defines = { CASCO: 1 }; mat.dispose(); return l; }
  function usar(mat, k) { if (Cena.cru && mat.isMeshStandardMaterial) return cru(mat); if (Cena.ultra && mat.metalness >= .4) mat.defines = Object.assign(mat.defines || {}, { MARCA_METAL: 1 }); mat.envMap = atual || PRONTOS.terra; mat.envMapIntensity = k === undefined ? 1 : k; mat.needsUpdate = true; mats.push(mat); return mat; }
  // metalness: 0 = tinta, plástico, vidro · perto de 1 = metal nu (valores do meio só para tinta metálica) · roughness: 0 espelho, 1 fosco · env: força do reflexo
  const TIPOS = {
    metal: { metalness: .95, roughness: .34, env: 1.2 },      // alumínio, titânio
    queimado: { metalness: .9, roughness: .5, env: 1 },       // bocal de motor
    ouro: { metalness: 1, roughness: .3, env: 1.2 },          // manta térmica dourada
    pintura: { metalness: .12, roughness: .5, env: .8, clearcoat: .45, clearcoatRoughness: .22 }, // tinta comum sob verniz: a cor vem da luz difusa, não do reflexo (o verniz só existe no Ultra)
    branco: { metalness: .05, roughness: .55, env: .5 },      // tinta branca térmica (módulos, radiadores)
    escuro: { metalness: .3, roughness: .42, env: 1.1 },      // compósito escuro
    solar: { metalness: .45, roughness: .16, env: 1.1 },      // célula solar: azul sob vidro liso, com a grade de celulas()
    vidro: { metalness: 0, roughness: .04, env: 2.4 },
  };
  function material(tipo, cor, extra) {
    const { env, ...t } = TIPOS[tipo], e = Object.assign({ color: cor, fog: false }, t, extra), k = e.envMapIntensity === undefined ? env : e.envMapIntensity, cel = e.celula || .8, fis = Cena.ultra && e.clearcoat > 0; delete e.celula;
    if (!fis) { delete e.clearcoat; delete e.clearcoatRoughness; }
    const m = usar(new THREE[fis ? 'MeshPhysicalMaterial' : 'MeshStandardMaterial'](e), k); return tipo === 'solar' ? celulas(m, cel) : tipo === 'ouro' ? dourar(m) : m;
  }
  // OURO: céu azul vezes amarelo dá verde-oliva. O reflexo do ambiente perde parte da cor antes de ser tingido pelo metal, e o ouro continua dourado debaixo do céu
  function dourar(mat) {
    if (!mat.isMeshStandardMaterial) return mat; const a = mat.onBeforeCompile, k = mat.customProgramCacheKey.call(mat);
    mat.onBeforeCompile = (s, r) => { a.call(mat, s, r); s.fragmentShader = s.fragmentShader.replace('#include <lights_fragment_maps>', `#include <lights_fragment_maps>
#if defined(USE_ENVMAP)&&defined(RE_IndirectSpecular)
radiance=mix(vec3(dot(radiance,vec3(.3,.5,.2))),radiance,.1);
#endif`); }; mat.customProgramCacheKey = () => k + 'ouro'; return mat;
  }
  // GRADE DO PAINEL SOLAR: células de cantos cortados, cada uma com o seu tom, filetes de prata e o vão claro entre elas. tam: lado da célula, na medida da peça. De longe vira a cor média, sem cintilar
  function celulas(mat, tam) {
    if (!mat.isMeshStandardMaterial) return mat; const a = mat.onBeforeCompile, k = mat.customProgramCacheKey.call(mat);
    mat.onBeforeCompile = (s, r) => { a.call(mat, s, r);
      s.vertexShader = 'varying vec3 vCp,vCn;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvCp=position;vCn=normal;');
      s.fragmentShader = 'varying vec3 vCp,vCn;\n' + s.fragmentShader.replace('#include <metalnessmap_fragment>', `#include <metalnessmap_fragment>
{vec3 cn=abs(vCn);vec2 cq=(cn.y>=cn.x&&cn.y>=cn.z?vCp.xz:cn.x>cn.z?vCp.zy:vCp.xy)/${tam.toFixed(4)};vec2 ci=floor(cq),cf=abs(fract(cq)-.5);vec3 cw=fwidth(vCp)/${tam.toFixed(4)};float cx=max(max(cw.x,max(cw.y,cw.z)),.0005),cl=1.-smoothstep(.12,.5,cx);
float vao=max(smoothstep(.475-cx,.475+cx,max(cf.x,cf.y)),smoothstep(.87-cx*1.4,.87+cx*1.4,cf.x+cf.y)),fio=(1.-smoothstep(.008,.008+cx,abs(cf.x-.17)))*.8,fin=(1.-smoothstep(.1,.3,cx*12.))*(.5+.5*cos(cq.y*150.8))*.12;
float tom=fract(sin(dot(ci,vec2(12.9898,78.233)))*43758.5453),pr=mix(.16,max(vao,max(fio,fin)),cl);
diffuseColor.rgb=mix(diffuseColor.rgb*mix(1.,.72+.56*tom,cl),vec3(.5,.54,.6),pr*.75);roughnessFactor=mix(roughnessFactor+.1*tom*cl,.5,pr);metalnessFactor=mix(metalnessFactor,.25,pr);}`); };
    mat.customProgramCacheKey = () => k + 'cel' + tam; return mat;
  }
  // CHAPA PINTADA sem luz própria de reflexo (Lambert: navios, abrigo, navinhas): no Ultra o alfa .82 pede a traco.js o reflexo do ambiente e do que está na tela, como nos hangares
  function chapa(mat) { if (!Cena.ultra) return mat; const a = mat.onBeforeCompile, k = mat.customProgramCacheKey.call(mat); mat.onBeforeCompile = (s, r) => { a.call(mat, s, r); s.fragmentShader = s.fragmentShader.replace('#include <opaque_fragment>', '#include <opaque_fragment>\ngl_FragColor.a=.82;'); }; mat.customProgramCacheKey = () => k + 'chapa'; return mat; }
  // ACABAMENTO (Ultra): peça simples com material caprichado, como nos desenhos feitos só com brinquedos. A forma continua com poucas faces; o que muda é a superfície:
  // junta de chapa, ferrugem escorrida, veio de madeira, trama de pano, verniz, sujeira, beira molhada, céu e Sol refletidos. Tudo sai de conta (sem baixar imagem).
  // O material de cada parte é adivinhado pela cor do vértice. tipo: 'aco' navio de chapa · 'fibra' barco pequeno envernizado · 'geral' o resto (madeira, folha, metal pintado, plástico)
  const uRico = { uUpR: { value: new THREE.Vector3(0, 1, 0) } };
  function rico(mat, tipo) {
    if (!Cena.ultra) return mat; const a = mat.onBeforeCompile, k = mat.customProgramCacheKey.call(mat), nav = tipo !== 'geral', aco = tipo === 'aco';
    mat.onBeforeCompile = (s, r) => { a.call(mat, s, r); s.uniforms.uUpR = uRico.uUpR; s.uniforms.uSolR = Planetas.uSol; s.uniforms.uHazR = Planetas.uHaze;
      s.vertexShader = 'varying vec3 vRo,vRn;varying float vRe;\n' + s.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
#ifdef USE_INSTANCING
vRe=length(instanceMatrix[1].xyz);
#else
vRe=length(modelMatrix[1].xyz);
#endif
vRo=position*vRe;vRn=normal;`);
      s.fragmentShader = `varying vec3 vRo,vRn;varying float vRe;uniform vec3 uUpR,uSolR,uHazR;
float rh(vec3 p){p=fract(p*.3183099+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
float rn(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);return mix(mix(mix(rh(i),rh(i+vec3(1,0,0)),f.x),mix(rh(i+vec3(0,1,0)),rh(i+vec3(1,1,0)),f.x),f.y),mix(mix(rh(i+vec3(0,0,1)),rh(i+vec3(1,0,1)),f.x),mix(rh(i+vec3(0,1,1)),rh(i+vec3(1,1,1)),f.x),f.y),f.z);}
float rr=.5,rVid=0.,rPan=0.,rFol=0.,rVer=0.,rFer=0.,rAo=1.;
` + s.fragmentShader.replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
{vec3 q=vRo,n=abs(normalize(vRn)),c=diffuseColor.rgb;float px=max(length(fwidth(q)),1e-4),mx=max(c.r,max(c.g,c.b)),mn=min(c.r,min(c.g,c.b)),sa=(mx-mn)/max(mx,.01),h=q.y,topo=step(.6,n.y),lado=n.x>n.z?q.z:q.x,al=0.;
bool luzP=c.r>1.5;
rVid=luzP?0.:step(c.r*1.5,c.b)*step(c.b,.33)*step(c.r,.2);
rPan=step(.995,c.r)*step(abs(c.b-.9647),.004);
float mad=(1.-rVid)*step(c.g,c.r)*step(c.b,c.g)*step(.24,sa)*step(sa,.62)*step(.35,mx)*step(mx,.78)*step(c.r-c.g,.21);
rFol=${nav ? '0.' : 'step(c.r,c.g*.95)*step(c.b,c.g*.9)*step(.28,sa)'};
float tin=luzP?0.:(1.-rVid)*(1.-rPan)*(1.-mad)*(1.-rFol);
float g1=rn(q*.31),g2=rn(q*1.4+7.),f3=1.-smoothstep(.1,.4,px*2.),g3=mix(.5,rn(q*5.),f3);
// TINTA: junta das chapas, tom de cada uma, sujeira que escorre
if(tin>0.){${aco ? `vec2 cl=topo>.5?vec2(11.,9.):vec2(12.,3.6),p=(topo>.5?q.xz:vec2(lado,h))/cl;vec2 ip=floor(p),f=abs(fract(p)-.5)*cl,d=cl*.5-f;float w=max(.05,px*.8),jt=(1.-smoothstep(w*.4,w,min(d.x,d.y)))*(1.-smoothstep(.12,.9,px));
 float yo=h/vRe,cor=step(4.05,yo)*(1.-topo)*step(mx,.86),on=lado*9.5,lp=(1.-smoothstep(.6,2.4,px*9.5))*cor; // contêiner: chapa ondulada em pé
 al-=jt*.02*(1.-cor);al+=sin(on)*.035*lp;c*=1.-.13*jt*(1.-cor);c*=1.-.3*lp*(.5-.5*sin(on));c*=.965+.07*rh(vec3(ip,3.))*(1.-cor)+.035*cor;
 float es=rn(vec3(lado*1.3,h*.1,n.x*9.)),cas=(1.-cor)*step(yo,5.5);rFer=smoothstep(.56,.8,es*.55+g1*.3+g2*.24)*(1.-topo)*mix(.45,1.,cas);rFer=max(rFer,smoothstep(.62,.8,g1*.5+g2*.3+g3*.2)*topo*.6)*mix(1.,.3,smoothstep(.75,.9,mn)); /* pintura branca é a mais cuidada */
 c=mix(c,vec3(.48,.21,.1)*(.6+.8*g3),rFer*.7);rr=mix(.36+.2*g2,.9,rFer);` : nav ? `float w=max(.012,px*.8),jt=1.-smoothstep(w*.4,w,abs(fract(h/.62)*.62-.31));jt*=(1.-topo)*(1.-smoothstep(.04,.3,px))*step(h,2.*vRe);c*=1.-.1*jt;al-=jt*.005;
 float es=rn(vec3(lado*3.,h*.5,n.x*9.));c*=1.-.2*smoothstep(.55,.85,es*.6+g2*.4);rr=.2+.18*g2;rVer=.8;` : `float es=rn(vec3(q.x*2.2,h*.25,q.z*2.2));c*=1.-.15*smoothstep(.4,.95,es*.55+g2*.45)*(1.-smoothstep(.2,1.4,px));rFer=smoothstep(.72,.88,es*.5+g1*.25+g3*.25)*step(.3,sa)*(1.-topo);c=mix(c,vec3(.34,.2,.12),rFer*.5);rr=.42+.25*g2;`}
 c*=.9+.2*g3;}
// MADEIRA: tábuas, veio e pontas gastas
if(mad>.5){float x=topo>.5?${nav ? 'q.x' : 'q.z'}:lado,y=topo>.5?${nav ? 'q.z' : 'q.x'}:h;float tb=floor(x/.36),fx=abs(fract(x/.36)-.5)*.36,w=max(.018,px*.7),jt=(1.-smoothstep(w*.4,w,.18-fx))*(1.-smoothstep(.06,.4,px)),ve=mix(.5,rn(vec3(x*16.,y*.9+rh(vec3(tb,1.,2.))*40.,tb)),1.-smoothstep(.03,.2,px));
 c*=(.72+.5*ve)*(.86+.28*rh(vec3(tb,5.,1.)))*(1.-.6*jt);c=mix(c,vec3(dot(c,vec3(.36)))*vec3(1.04,1.,.95),.35*smoothstep(.4,.8,g1));al-=jt*.03;al+=ve*.008;rr=.72-.12*ve;${nav ? 'rVer=.5;rr=.4;' : ''}}
if(rPan>.5){float tr=mix(.5,rn(q*vec3(26.)),1.-smoothstep(.02,.12,px)),w=max(.02,px*.7),co=1.-smoothstep(w*.4,w,abs(fract(h/1.7)*1.7-.85));c*=(.93+.1*tr)*(1.-.16*co)*(.92+.12*g1);rr=.95;}
if(rFol>.5){c*=.7+.6*g3;rr=.42;}
if(rVid>.5){rr=.06;c*=.7;}
${nav ? `// LINHA D'ÁGUA: molhado, limo e a marca branca do sal
{float y=h+(g2-.5)*.7*min(vRe,1.6);float mo=1.-smoothstep(.1,.75*vRe,y);c=mix(c,c*vec3(.5,.56,.55),mo*(1.-rVid));c=mix(c,vec3(.1,.15,.08),(1.-smoothstep(.0,.32*vRe,y))*.65);c+=vec3(.2)*smoothstep(.62*vRe,.8*vRe,y)*(1.-smoothstep(.8*vRe,1.15*vRe,y))*g3*.5;rr=mix(rr,.16,mo);rAo=mix(.62,1.,smoothstep(-.1,1.6*vRe,h));}` : `rAo=mix(.66,1.,smoothstep(-.1,1.1,h));`}
c*=1.-.16*smoothstep(.5,.8,g1*.6+g2*.4);if(!luzP)diffuseColor.rgb=c;
// relevo: só de perto
{vec3 ex=dFdx(-vViewPosition),ey=dFdy(-vViewPosition),r1=cross(ey,normal),r2=cross(normal,ex);float de=dot(ex,r1);al+=(g3-.5)*.02*f3*(1.-rVid);vec3 g=sign(de)*(dFdx(al)*r1+dFdy(al)*r2);float m=abs(de)/max(length(g),1e-9);normal=normalize(abs(de)*normal-g*min(1.,m*.8));}}`)
        .replace('#include <opaque_fragment>', `{vec3 V=normalize(vViewPosition),L=normalize((viewMatrix*vec4(uSolR,0.)).xyz),U=normalize((viewMatrix*vec4(uUpR,0.)).xyz);float es=dot(U,L),di=smoothstep(-.12,.2,es),nv=max(dot(normal,V),0.),nl=dot(normal,L),nu=dot(normal,U);
vec3 b=diffuseColor.rgb;bool luzP=b.r>1.5;if(!luzP){
outgoingLight+=reflectedLight.indirectDiffuse*(mix(vec3(1.25,1.15,.92),vec3(2.35,2.05,1.68),.5+.5*nu)-1.);outgoingLight+=b*mix(uHazR,vec3(dot(uHazR,vec3(.333))),.7)*di*.14*(.5+.5*nu); // céu claro em cima, chão ou água embaixo. A cor quase neutra: com o azul puro, todo vermelho na sombra virava roxo
outgoingLight*=mix(.78,1.,smoothstep(-.9,.2,nu))*rAo;
outgoingLight+=b*(rPan*.5*max(-nl,0.)+rFol*.6*pow(max(dot(-V,L),0.),2.)*max(-nl+.3,0.))*vec3(1.,.95,.78)*di; // vela e folha deixam a luz passar
vec3 R=reflect(-V,normal);float ry=dot(R,U);vec3 ceu=mix(uHazR*1.05,mix(vec3(.2,.42,.75),uHazR,.25),smoothstep(0.,.6,ry));ceu=mix(vec3(.05,.12,.15)+uHazR*.14,ceu,smoothstep(-.12-.5*rr,.04+.5*rr,ry))*(di*.92+.05);
float F=(.04+.96*pow(1.-nv,5.))*(1.-rr*.75);F=mix(F,.16+.84*pow(1.-nv,3.),rVid);F=max(F,rVer*(.06+.7*pow(1.-nv,4.)));F*=1.-.85*max(rPan,rFer);outgoingLight=mix(outgoingLight,ceu,clamp(F,0.,1.));
vec3 H=normalize(L+V);float a=max(rr*rr,.006),a2=a*a,nh=max(dot(normal,H),0.),D=nh*nh*(a2-1.)+1.;outgoingLight+=vec3(1.,.93,.8)*min(a2/(3.14*D*D)*.25*(.05+.95*pow(1.-max(dot(H,V),0.),5.)),3.)*max(nl,0.)*di*1.6*(1.-rPan);}}
#include <opaque_fragment>`); s.fragmentShader = s.fragmentShader.replace('gl_FragColor.a=.82;', 'gl_FragColor.a=1.;'); if (nav) s.fragmentShader = s.fragmentShader.replace('gl_FragColor.a=jv>.5?.7:.82;', 'gl_FragColor.a=jv>.5?.7:1.; /* o reflexo do céu já está aqui; o de traco.js por cima azulava tudo */'); };
    mat.customProgramCacheKey = () => k + 'rico' + tipo; return mat; }
  function aplicar(tex) { if (tex === atual) return; atual = tex; for (const m of mats) m.envMap = tex; }
  // ctx: 'terra' | 'espaco' | 'quente' | 'frio' · p: onde fica o "olho" do reflexo · esconder: objetos que não podem aparecer no próprio reflexo
  let pressa = 0, urgente = false; const renovar = () => { if (rtC && cheio) { pressa = 6; urgente = true; face = 0; } }; // atravessou um portal: refaz as 6 faces em 3 quadros, senão a nave ficava quase um segundo refletindo o céu de onde veio e mudava de cor de repente
  // atravessou: o cubo guardado é do lugar de antes; virado junto com a nave, ela continua com a mesma cor até o novo ficar pronto
  const qGi = new THREE.Quaternion(), eGi = new THREE.Euler(), giro = new THREE.Matrix4();
  const virar = () => { giro.makeRotationFromQuaternion(qGi); eGi.setFromQuaternion(qGi); for (const m of mats) if (m.envMapRotation) m.envMapRotation.set(-eGi.x, -eGi.y, -eGi.z); };
  const girar = g => { if (rtC && cheio) { qGi.multiply(g.clone().invert()); virar(); } };
  function atualizar(ctx, p, esconder, congelar) {
    umaFace(ctx, p, esconder, congelar); if (pressa) umaFace(ctx, p, esconder, congelar);
  }
  // PONTOS DE LUZ em imagem pequena: o tamanho deles é contado em pixels da TELA. No cubo e no espelho (espelho.js) saíam várias vezes maiores, e em HDR a soma deles virava um clarão na nave e na água
  const ptL = [], ptM = new Set(); let ptN = 0;
  function pontos(alt, fn) {
    if (--ptN <= 0) { ptN = 40; ptL.length = 0; ptM.clear(); scene.traverse(o => { if (!o.isPoints) return; const m = o.material, u = m.uniforms && m.uniforms.uPx, x = m.isPointsMaterial ? m : u && typeof u.value === 'number' ? u : null; if (x && !ptM.has(x)) { ptM.add(x); ptL.push([x, x === m ? 'size' : 'value', 0]); } }); }
    const f = Math.min(1, alt / ren.domElement.height); for (const l of ptL) { l[2] = l[0][l[1]]; l[0][l[1]] *= f; } try { fn(); } finally { for (const l of ptL) l[0][l[1]] = l[2]; }
  }
  function umaFace(ctx, p, esconder, congelar) {
    if (!rtC) { if (ctx !== ctxAtual) { ctxAtual = ctx; aplicar(PRONTOS[ctx] || PRONTOS.terra); } return; }
    if (!cheio) aplicar(PRONTOS[ctx] || PRONTOS.terra); // até o cubo ter as 6 faces, usa o pronto
    if (congelar) return; // na dobra o céu se deforma: mantém o último cubo
    if (pressa) pressa--; else if (cheio && (par = !par)) return; // cubo já completo: uma face a cada dois quadros. Redesenhar o mundo custa processador e placa, e num metal curvo não se nota
    camC.position.copy(p); camC.updateMatrixWorld(true);
    const vis = esconder ? esconder.map(o => { const v = o.visible; o.visible = false; return v; }) : null;
    const rt0 = ren.getRenderTarget(); SombraU.u.uSmC.value = 0; // o mapa de sombra é relativo à câmera do jogo, não a esta
    Planetas.recortar(Espaco.terra, camC.children[face]);
    const au = scene.matrixWorldAutoUpdate; scene.matrixWorldAutoUpdate = false; // as posições do quadro anterior bastam para um reflexo borrado
    ren.setRenderTarget(rtC, face); pontos(rtC.height, () => ren.render(scene, camC.children[face])); ren.setRenderTarget(rt0); scene.matrixWorldAutoUpdate = au;
    if (esconder) esconder.forEach((o, i) => { o.visible = vis[i]; });
    const nova = face === 5 && urgente; if (nova) { urgente = false; qGi.identity(); virar(); } face = (face + 1) % 6; if (face === 0) { if (!cheio || nova || ++voltas % 2 === 0) rtC.texture.needsPMREMUpdate = true; /* sem isto o metal ficava refletindo para sempre o lugar da decolagem */ if (!cheio) { cheio = true; aplicar(rtC.texture); } }
  }
  return { get atual() { return atual || PRONTOS.terra; }, usar, material, celulas, chapa, rico, uRico, pontos, TIPOS, atualizar, renovar, girar, giro, PRONTOS, get dinamico() { return !!rtC; }, get cubo() { return cheio ? rtC.texture : null; } };
})();
