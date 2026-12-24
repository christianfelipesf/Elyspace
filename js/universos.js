'use strict';
/* ============================================================
   MÓDULO: Universos — a cara dos buracos de minhoca e dos universos alternativos (as regras e a hora de aparecer ficam em fenomenos.js)
   CÉU: cada universo tem o seu, desenhado por função (sem imagem). A MESMA função pinta a abóbada e o que se vê por dentro do buraco:
        olhando para ele já dá para saber aonde leva.
   BURACO: uma esfera, não um disco. Dentro, o outro céu entortado (na borda cabe quase o céu inteiro); em volta, luz arrastada em arcos.
   REALIDADES: quase sempre o buraco leva a um lugar que nunca existiu e não volta a existir. gerar(semente) sorteia tudo: desenho e cores do céu,
        astros que pairam nele, as cores de todos os mundos, a luz e as leis (gravidade, ar, tempo, valor dos anéis). Os 5 fixos são raros.
   FILTRO: um retângulo por cima da cena tinge tudo; no NEGATIVO ele inverte as cores (no ultra, que tem cor além do branco, quem inverte é o CSS da tela).
   ============================================================ */
const Universos = (() => {
  const { scene, cam, ren, cru, ultra } = Cena, V = () => new THREE.Vector3(), uT = { value: 0 };
  // n: desenho do céu · c: cores do túnel e da borda · tinta: multiplica a cena
  const T = {
    casa: { n: 0, c: [0x2a8cff, 0x8fe6ff] }, sistema: { n: 0, c: [0x12c98a, 0xb0ffe0] }, dano: { n: 6, c: [0xff3a1c, 0xffb08a] },
    ESPELHO: { n: 1, grav: -1, c: [0x7a3cff, 0xe0b0ff], tinta: [.92, .8, 1.08] }, PLUMA: { n: 2, grav: .25, c: [0x3cc8ff, 0xe8fbff], tinta: [.88, 1.04, 1.08] }, OURO: { n: 3, grav: 1.6, c: [0xffa81c, 0xfff0b0], tinta: [1.1, .98, .72] },
    'MELAÇO': { n: 4, c: [0xc8480c, 0xffb060], tinta: [1.06, .84, .66] }, NEGATIVO: { n: 5, inv: 1, c: [0xdfe6ee, 0x20242a] },
  };
  const CEU = `
float hU(vec3 p){p=fract(p*.3183099+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
float nU(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);return mix(mix(mix(hU(i),hU(i+vec3(1.,0.,0.)),f.x),mix(hU(i+vec3(0.,1.,0.)),hU(i+vec3(1.,1.,0.)),f.x),f.y),mix(mix(hU(i+vec3(0.,0.,1.)),hU(i+vec3(1.,0.,1.)),f.x),mix(hU(i+vec3(0.,1.,1.)),hU(i+vec3(1.,1.,1.)),f.x),f.y),f.z);}
float est(vec3 d,float s,float c){vec3 p=d*s,i=floor(p),f=fract(p)-.5;float h=hU(i+7.);return step(c,h)*smoothstep(.34,.04,length(f+(vec3(hU(i+1.),hU(i+2.),hU(i+3.))-.5)*.4))*(.4+.6*fract(h*91.));}
uniform vec4 gA,gB,gL[3];uniform vec3 pA,pB,pC,pD,gM[3];uniform float uIv,uLei;
vec3 pal(float x){return max(pA+pB*cos(6.2832*(pC*x+pD)),0.);}
${cru ? 'float dg(float x){return floor(x*5.+.5)/5.;}' : 'float dg(float x){return x;}'}
vec3 ceuU(vec3 d,float u,float t){
 if(u<.5){float n=nU(d*2.3+4.),m=nU(d*6.-2.);return mix(vec3(.01,.02,.06),vec3(.1,.2,.5),dg(smoothstep(.45,.95,n*.7+m*.4)))+est(d,34.,.86)+est(d,70.,.93)*.6;}
 if(u<1.5){vec3 q=d;for(int i=0;i<3;i++){q=abs(q)-vec3(.28,.2,.34);q.xy=mat2(.8,-.6,.6,.8)*q.xy;q.yz=mat2(.92,-.39,.39,.92)*q.yz;} // dobras: o céu é um caleidoscópio
  float n=nU(q*5.+vec3(0.,t*.12,0.)),e=1.-smoothstep(.0,.035,min(min(abs(q.x),abs(q.y)),abs(q.z)));vec3 c=mix(vec3(.05,.0,.14),vec3(.5,.14,.85),dg(smoothstep(.2,.9,n)));return c+vec3(.75,.5,1.)*e*.6+est(q,16.,.9);}
 if(u<2.5){float a=nU(d*2.6+t*.03),b=${cru ? 'nU(d*6.+a*2.)' : 'nU(d*7.+a*2.)*.55+nU(d*17.+a*3.)*.3+nU(d*39.)*.15'},r=pow(1.-abs(2.*(a*.65+b*.35)-1.),7.);vec3 c=mix(vec3(.16,.42,.66),vec3(.5,.82,.95),dg(clamp(d.y*.5+.5+.3*(b-.5),0.,1.)));return c+vec3(.6,.75,.8)*dg(r);} // fiapos de luz num mar claro
 if(u<3.5){float n=nU(d*3.+t*.04),a=acos(clamp(d.y,-1.,1.)),w=abs(fract(a*4.5+n*.5-t*.05)-.5)*2.,g=pow(1.-w,5.);vec3 c=mix(vec3(.2,.08,.01),vec3(.85,.5,.1),dg(smoothstep(.15,.95,n*.7+.3*(1.-w))));return c+vec3(1.,.82,.4)*dg(g)*.8+vec3(1.,.95,.7)*est(d,48.,.9);} // cascas de ouro
 if(u<4.5){vec3 q=d*2.2+vec3(0.,-t*.05,0.);float a=nU(q),b=${cru ? 'nU(q+a*2.6+t*.03)' : 'nU(q+a*2.6+t*.03)*.72+nU(q*4.+a*5.)*.2+nU(q*11.+a*9.)*.08'};vec3 c=mix(vec3(.1,.025,.01),vec3(.75,.27,.05),dg(smoothstep(.3,.7,b)));return c+vec3(1.,.6,.2)*dg(smoothstep(.72,.9,b))*.7;} // xarope que escorre
 if(u<5.5){float n=nU(d*2.),m=nU(d*5.+3.);return vec3(.05,.045,.04)+vec3(.28,.2,.14)*dg(smoothstep(.5,.95,n*.7+m*.4))+est(d,30.,.8)+est(d,64.,.9)*.8;}
 if(u>6.5){ // realidade sorteada. gA: escala, torção, dobras, desenho · gB: faixas, estrelas, velocidade, giro
  vec3 q=d;float tw=gB.w*q.y;q.xz=mat2(cos(tw),-sin(tw),sin(tw),cos(tw))*q.xz;for(int i=0;i<3;i++){if(float(i)>=gA.z)break;q=abs(q)-vec3(.26,.19,.31);q.xy=mat2(.8,-.6,.6,.8)*q.xy;q.yz=mat2(.87,-.5,.5,.87)*q.yz;}
  float s=t*gB.z,a=nU(q*gA.x+vec3(s,0.,-s)),b=nU(q*gA.x*2.3+a*gA.y+s),f=a*.55+b*.45,g=0.;
  if(gA.w<1.){f=smoothstep(.2,.85,f);} // nuvem
  else if(gA.w<2.){g=pow(1.-abs(2.*f-1.),8.);f=f*.7;} // veios de luz
  else if(gA.w<3.){float w=acos(clamp(q.y/max(length(q),1e-3),-1.,1.))*gB.x+f*2.5-s;f=.5+.5*sin(w);g=pow(f,14.);} // cascas
  else if(gA.w<4.){vec3 k=abs(fract(q*gB.x+f*.12)-.5);float e=min(min(max(k.x,k.y),max(k.y,k.z)),max(k.x,k.z));g=smoothstep(.09,.0,.5-max(max(k.x,k.y),k.z))*.6*smoothstep(.2,.7,f)+smoothstep(.06,.0,e)*.3;f=floor(f*4.)/4.;} // malha
  else if(gA.w<5.){float h=atan(q.z,q.x),w=nU(vec3(cos(h)*gB.x,sin(h)*gB.x,s*2.));f=smoothstep(.25,.9,w)*smoothstep(-.5,.5,q.y+.5*b);g=pow(w,5.)*.7;} // cortinas
  else {vec3 i=floor(q*gB.x+a*.8);f=f*.55+hU(i+3.)*.22;g=step(.93,hU(i+9.))*(.5+.5*sin(t+f*40.));} // blocos
  vec3 c=pal(dg(f))+pal(.85)*dg(clamp(g,0.,1.))*.9;c+=est(d,40.,1.-gB.y*.2)*(1.-min(dot(c,vec3(.33)),1.));
  for(int i=0;i<3;i++){float r=gL[i].w;if(r<=0.)continue;vec3 o=gL[i].xyz;float z=dot(d,o);if(z<.2)continue;vec3 x=normalize(cross(o,vec3(.21,.97,.13))),y=cross(x,o);vec2 p=vec2(dot(d,x),dot(d,y))/z/r;float l=length(p),ab=0.;
   if(uLei<-.5){vec2 e=p*1.5+gM[i].x*9.,b0=floor(e),mm=b0;float a=9.,cc=9.;for(int k=0;k<9;k++){vec2 w=b0+vec2(mod(float(k),3.)-1.,floor(float(k)/3.)-1.),oo=w+.5+(vec2(hU(vec3(w,1.)),hU(vec3(w,5.)))-.5)*.7;float t2=distance(e,oo);if(t2<a){cc=a;a=t2;mm=oo;}else cc=min(cc,t2);}vec2 ce=(mm-gM[i].x*9.)/1.5;ab=1.-smoothstep(.2,.32,cc-a+.25*(hU(vec3(mm,3.))-.5));l=length(ce)*.9+length(p-ce)*.25;if(ab>.5||l>1.)l=9.;} // empurra: só pedaços se afastando
   else if(uLei>.5&&uLei<1.5)l*=1.+.75*(nU(vec3(p/max(l,1e-3)*1.1,gM[i].x*40.))-.5)+.2*(nU(vec3(p/max(l,1e-3)*3.,gM[i].x*17.))-.5); // sem peso: torto
   float an=gM[i].y>0.?length(vec2(p.x*.93+p.y*.36,(p.y*.93-p.x*.36)/gM[i].y)):9.,fr=step(p.y*.93-p.x*.36,0.),ra=smoothstep(1.35,1.42,an)*smoothstep(2.3,2.2,an)*(.45+.55*sin(an*26.)*sin(an*9.)); // anel: metade passa na frente
   vec3 cl=pal(gM[i].x);if(gM[i].z>.5){c=mix(c,vec3(0.),smoothstep(1.02,.97,l));c+=pal(.9)*(exp(-abs(l-1.02)*22.)*1.3+exp(-max(l-1.,0.)*3.)*.35*step(1.,l));} // sol negro
   else{float k=smoothstep(1.02,.98,l);if(k>0.){vec3 n=vec3(p,sqrt(max(1.-l*l,0.)));float li=dg(clamp(dot(n,vec3(-.62,.5,.6)),0.,1.)),m=nU(vec3(p*vec2(1.6,gM[i].y>0.?5.:2.4)+gM[i].x*30.,1.));c=mix(c,(cl*.6+.25)*(.55+.75*dg(m))*(.08+1.05*li),k);}c+=cl*exp(-max(l-1.,0.)*7.)*.22*step(1.,l)*step(abs(uLei),.5);}
   c=mix(c,cl*.8+.3,ra*max(fr,step(1.,l))*.85);}
  return min(c,vec3(1.3));}
 float n=nU(d*3.+t*.5),m=nU(d*9.-t);return mix(vec3(.08,.0,.0),vec3(1.,.3,.06),pow(n*.6+m*.4,3.)*2.);}`;
  const gen = () => ({ gA: { value: new THREE.Vector4() }, gB: { value: new THREE.Vector4() }, gL: { value: [0, 1, 2].map(() => new THREE.Vector4()) }, gM: { value: [0, 1, 2].map(V) }, pA: { value: V() }, pB: { value: V() }, pC: { value: V() }, pD: { value: V() }, uIv: { value: 0 }, uLei: { value: 0 } });
  // passa uma realidade para um dos dois desenhos (abóbada ou buraco)
  function vestir(u, t) { u.uU.value = t.n; u.uIv.value = t.inv ? 1 : 0; u.uLei.value = t.lei || 0; if (!t.g) return; const g = t.g; u.gA.value.fromArray(g.A); u.gB.value.fromArray(g.B); g.L.forEach((l, i) => { u.gL.value[i].fromArray(l); u.gM.value[i].fromArray(g.M[i]); }); u.pA.value.fromArray(g.pA); u.pB.value.fromArray(g.pB); u.pC.value.fromArray(g.pC); u.pD.value.fromArray(g.pD); }
  // ---------- gerador: a mesma semente dá sempre a mesma realidade
  const SA = ['VO', 'KE', 'ZAR', 'NU', 'THA', 'ORI', 'XE', 'MUL', 'QUA', 'ILU', 'DRE', 'SYN', 'OBE', 'RHO', 'UM', 'EKH'], SB = ['RA', 'LIS', 'NOTH', 'VEN', 'DAK', 'MIR', 'OS', 'UNA', 'GOR', 'TEX', 'LUM', 'ABRA', 'IX', 'EON'];
  const vistos = [];
  function gerar(sem) {
    let h = sem >>> 0 || 1; const r = () => { h = h + 0x6D2B79F5 >>> 0; let x = Math.imul(h ^ h >>> 15, 1 | h); x = x + Math.imul(x ^ x >>> 7, 61 | x) ^ x; return ((x ^ x >>> 14) >>> 0) / 4294967296; }, e = (a, b) => a + r() * (b - a), um = l => l[Math.floor(r() * l.length)];
    const luz = um([.1, .16, .24, .34, .48]), mat = r(), pA = [0, 1, 2].map(() => luz * e(.7, 1.3)), pB = pA.map(v => v * e(.75, 1.05)), pC = [0, 1, 2].map(() => e(.5, 1.1)), d0 = r(), pD = [d0, d0 + e(.08, .4), d0 + e(.2, .75)];
    const pal = x => pA.map((a, i) => Math.max(0, a + pB[i] * Math.cos(6.2832 * (pC[i] * x + pD[i])))), forte = (x, lum) => { const c = pal(x), m = Math.max(...c, .02), c2 = c.map(v => Math.pow(v / m, .8) * lum); return new THREE.Color(...c2).getHex(THREE.LinearSRGBColorSpace); };
    const des = um([0, 0, 1, 1, 2, 2, 3, 4, 4, 5]), g = { A: [e(1.4, 3.6), e(.5, 4), r() < .45 ? Math.ceil(r() * 3) : 0, des + .5], B: [des === 5 ? e(4, 11) : des === 3 ? e(3, 7) : e(3, 9), luz > .3 ? 0 : r(), e(.01, .07), r() < .35 ? e(-3, 3) : 0], L: [], M: [], pA, pB, pC, pD };
    const na = um([1, 1, 2, 2, 3]); for (let i = 0; i < 3; i++) { const u = e(-.35, .85), a = r() * 6.283, s = Math.sqrt(1 - u * u); g.L.push([s * Math.cos(a), u, s * Math.sin(a), i < na ? (i ? e(.03, .13) : e(.12, .42)) : 0]); g.M.push([r(), r() < .4 ? e(.12, .4) : 0, r() < .22 ? 1 : 0]); }
    // cores dos mundos: gira o matiz, muda a saturação ou troca os canais
    const m = new THREE.Matrix3(), an = e(.7, 5.6), c = Math.cos(an), s = Math.sin(an), k = (1 - c) / 3, q = Math.sqrt(1 / 3) * s; if (mat < .72) m.set(c + k, k - q, k + q, k + q, c + k, k - q, k - q, k + q, c + k); else if (mat < .84) { const t = pal(.8), y = Math.max(...t, .05), l = [.3, .59, .11]; m.set(...[0, 1, 2].flatMap(i => l.map(v => v * (.35 + .9 * t[i] / y)))); } else m.set(...um([[0, 1, 0, 0, 0, 1, 1, 0, 0], [0, 0, 1, 1, 0, 0, 0, 1, 0], [0, 0, 1, 0, 1, 0, 1, 0, 0]]));
    // leis: sempre pelo menos uma diferente; quanto mais estranho, mais valem os anéis
    let grav = r() < .7 ? um([-1, -.5, .1, .25, 1.8, 2.4]) : 1; const arrasto = r() < .45 ? um([.25, .35, 2.2, 2.8]) : 1, tempo = r() < .5 ? um([-.5, 0, .5, 1.5]) : 1; if (grav === 1 && arrasto === 1 && tempo === 1) grav = um([-.5, .1]);
    const dif = (grav < 0 || grav > 2 ? 1 : 0) + (arrasto > 2 ? 1 : 0) + (tempo > 1 ? 2 : 0), aneis = dif > 2 ? 5 : dif > 1 ? 3 : dif || r() < .3 ? 2 : 1, tx = [];
    if (grav !== 1) tx.push(grav < 0 ? 'gravidade invertida' : grav < .5 ? 'quase sem gravidade' : 'gravidade pesada'); if (tempo !== 1) tx.push(tempo < 0 ? 'o tempo anda para trás' : !tempo ? 'o tempo parou' : tempo < 1 ? 'o tempo é lento' : 'o tempo corre'); if (arrasto !== 1 && tx.length < 2) tx.push(arrasto < 1 ? 'ar sem atrito' : 'ar grosso'); if (aneis > 1) tx.push('anéis ×' + aneis);
    const lei = grav < 0 ? -1 : grav < .5 ? 1 : 0; if (lei) for (const v of g.M) v[1] = v[2] = 0; // sem gravidade puxando não há bola, anel nem buraco negro
    let nome = um(SA) + um(SB); if (r() < .4) nome += '-' + (2 + Math.floor(r() * 97)); while (T[nome]) nome += 'A'; const t1 = pal(.7), y = Math.max(...t1, .05);
    const o = { nome, real: sem >>> 0, n: 7, lei, g, inv: r() < .1, c: [forte(.3, .85), forte(.75, 1)], tinta: t1.map(v => .8 + .3 * v / y), mt: m, regra: tx.join(' · '), grav, arrasto, aneis, tempo }; o.cor = '#' + new THREE.Color(o.c[1]).lerp(new THREE.Color(1, 1, 1), .25).getHexString();
    T[nome] = o; vistos.push(nome); if (vistos.length > 6) delete T[vistos.shift()]; return o;
  }
  // nomes de outro lugar para os mundos desta realidade: [nome de casa, nome aqui]
  function nomes(lista, sem) { let h = sem >>> 0 || 1; const r = () => { h = Math.imul(h ^ h >>> 13, 1597334677) + 0x9E3779B9 >>> 0; return h / 4294967296; }, um = l => l[Math.floor(r() * l.length)], ja = new Set(); return lista.map(n => { let x; do { x = um(SA) + um(SB); x = x[0] + x.slice(1).toLowerCase(); if (r() < .25) x += ' ' + 'IVXLCDM'[Math.floor(r() * 7)]; } while (ja.has(x)); ja.add(x); return [n, x]; }); }
  // o astro principal fica à frente de quem chega (e já aparece dentro do buraco)
  const vA = V(), vB = V();
  function apontar(nome, dir) { const t = T[nome]; if (!t || !t.g) return; vB.set(0, 1, 0).cross(dir); if (vB.lengthSq() < .01) vB.set(1, 0, 0); vB.normalize(); vA.crossVectors(dir, vB); vA.multiplyScalar(.42).addScaledVector(vB, (t.g.M[0][0] - .5) * .5).add(dir).normalize(); for (let i = 0; i < 3; i++) t.g.L[0][i] = vA.getComponent(i); }
  const mI = new THREE.Matrix3(); let mtOn = false;
  const cores = v => { const m = U && U.mt; { const g = U && v > 0 ? U.grav : 1, f = Planetas.uFo.value; f.set(g < 0 ? v * Math.min(1, .55 - g * .45) : 0, g >= 0 && g < .5 ? v * (1.2 - g) : 0, g > 1.4 ? v : 0, 0); } if (!m || v <= 0) { if (mtOn) { Planetas.uMt.value.identity(); mtOn = false; } return; } mtOn = true; for (let i = 0; i < 9; i++) Planetas.uMt.value.elements[i] = mI.elements[i] + (m.elements[i] - mI.elements[i]) * v; };
  const MIST = { blending: THREE.CustomBlending, blendSrc: THREE.SrcAlphaFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor };
  // ---------- abóbada: cobre estrelas e clarão do Sol, fica atrás de todo o resto
  const uC = { uU: { value: 1 }, uK: { value: 0 }, uT, ...gen() }, domo = new THREE.Mesh(new THREE.SphereGeometry(cam.far * .5, 20, 14), new THREE.ShaderMaterial({ side: THREE.BackSide, transparent: true, depthWrite: false, fog: false, uniforms: uC, ...MIST,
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
    uT.value = (uT.value + dt) % 2000; if (nome && U !== T[nome]) { U = T[nome]; vestir(uC, U); } k += ((nome ? 1 : 0) - k) * Math.min(1, dt * (nome ? 5 : 1.6)); if (k < .01 && !nome) { k = 0; U = null; }
    let v = k; if (nome && resto < 4) v *= .72 + .28 * Math.sin(uT.value * 9) * Math.sin(uT.value * 23); // a passagem vai se desfazendo: o céu falha
    domo.visible = !!U && !tapa; if (!U) { filtro.visible = false; cssInv(false); cores(0); return; } cores(k); uC.uK.value = v * (1 - .45 * dia); domo.position.copy(cam.position);
    if (U.inv) { if (ultra) { filtro.visible = false; cssInv(v > .5); } else { filtro.visible = v > .02; filtro.material = mInv; mInv.uniforms.uC.value.setScalar(v); } } else { cssInv(false); filtro.visible = true; filtro.material = mMul; mMul.uniforms.uC.value.set(...U.tinta.map(x => 1 + (x - 1) * v)); }
  }
  // ---------- buraco de minhoca
  const uB = { ...gen(), uU: { value: 0 }, uT, uA: { value: 0 }, uP: { value: V() }, uR: { value: 1 }, uC: { value: new THREE.Color() }, uC2: { value: new THREE.Color() } };
  const bur = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, fog: false, uniforms: uB, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor,
    vertexShader: `uniform vec3 uP;uniform float uR;varying vec2 vQ;varying vec3 vF,vX,vY;
void main(){vQ=position.xy*2.3;float d=max(length(uP),uR*1.02);vF=uP/max(length(uP),1e-3);vec3 u=vec3(viewMatrix[0][1],viewMatrix[1][1],viewMatrix[2][1]);vX=normalize(cross(vF,u));vY=cross(vX,vF);float e=uR*d/sqrt(d*d-uR*uR); // a esfera vista de perto ocupa mais que o raio
gl_Position=projectionMatrix*vec4(mat3(viewMatrix)*(uP+(vX*vQ.x+vY*vQ.y)*min(e,uR*4.)),1.);}`,
    fragmentShader: `precision highp float;uniform float uU,uT,uA;uniform vec3 uC,uC2;varying vec2 vQ;varying vec3 vF,vX,vY;${CEU}
void main(){float r=length(vQ);if(r>2.3)discard;vec2 q=vQ/max(r,1e-3);vec3 c;float al;
if(r<1.){float a=r*.55+pow(r,5.)*2.3,s=uT*.12;vec2 g=mat2(cos(s),-sin(s),sin(s),cos(s))*q;vec3 D=normalize(vF*cos(a)+(vX*g.x+vY*g.y)*sin(a));c=ceuU(D,uU,uT);c=mix(c,1.-min(c,1.),uIv);c*=1.-.35*smoothstep(.55,.93,r);c+=mix(uC,uC2,.5)*pow(r,9.)*1.1;al=1.;}
else{float x=r-1.;float an=atan(q.y,q.x),f=nU(vec3(q*(3.+4./(x+.35)),uT*.35))*.6+nU(vec3(q*9.+uT*.2,x*7.-uT*.8))*.4;c=uC2*exp(-x*26.)*1.5+uC*exp(-x*3.4)*(.35+1.1*smoothstep(.45,.85,f));c*=smoothstep(1.3,.75,x);al=0.;} // fora: anel de luz e arcos arrastados
gl_FragColor=vec4(c*uA,al*uA);}` }));
  bur.frustumCulled = false; bur.visible = false; bur.renderOrder = 2; if (ultra) bur.layers.set(1); Planetas.relCam(bur, uB.uP); scene.add(bur);
  const buraco = { abrir(p, tipo) { const t = T[tipo]; bur.position.copy(p); vestir(uB, t); uB.uC.value.set(t.c[0]); uB.uC2.value.set(t.c[1]); uB.uA.value = 0; bur.visible = true; }, passo(R, a) { uB.uR.value = Math.max(R, .01); uB.uA.value = a; }, fechar() { bur.visible = false; }, get malha() { return bur; } };
  return { T, nomes, gerar, apontar, atualizar, buraco, get k() { return k; }, domo, filtro };
})();
