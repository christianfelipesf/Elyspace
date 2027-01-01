'use strict';
/* ============================================================
   MÓDULO: Inspetor — bancada de materiais (materiais.html). Não faz parte do jogo: abre sozinho, sem mundo.
   Mostra os materiais DE VERDADE (os mesmos objetos que o jogo usa) em esferas, com o mesmo reflexo, luz e pós-processamento.
   Começa só com metais e tintas; nave, fotos do chão e peças entram quando se clica no grupo.
   "Procurar defeitos" mede cada material sozinho, sem pós: ver verificar().
   ============================================================ */
const Inspetor = (() => {
  const { ren, scene, cam, solReal, amb } = Cena, V = (x, y, z) => new THREE.Vector3(x, y, z), $ = id => document.getElementById(id), U = Cena.ultra, RT = Config.terraR, corpo = Espaco.terra;
  for (const o of scene.children) if (!o.isLight && o.type !== 'CubeCamera' && o !== cam) o.visible = false; // o que os módulos deixaram pronto na cena
  scene.fog = null; Heroi.grupo.visible = false; Planetas.uHazeK.value = 0;
  // ---------- FUNDO: é o que os materiais refletem. Passa de 1 no Sol e nas lâmpadas (HDR)
  const uF = { uS: { value: V(0, 1, 0) }, uM: { value: 0 }, uD: { value: 1 } };
  const ceu = new THREE.Mesh(new THREE.SphereGeometry(4e4, 48, 32), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, uniforms: uF, vertexShader: 'varying vec3 v;void main(){v=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: `precision highp float;varying vec3 v;uniform vec3 uS;uniform float uM,uD;
void main(){vec3 d=normalize(v),c;float s=max(dot(d,uS),0.),el=uS.y;
if(uM<.5){float cr=smoothstep(-.18,0.,el)*(1.-smoothstep(.12,.45,el));c=mix(vec3(.75,.86,.95),vec3(.16,.36,.72),pow(max(d.y,0.),.5));c=mix(c,mix(vec3(1.,.55,.3),vec3(.25,.28,.5),pow(max(d.y,0.),.4)),cr*.8);c*=uD;c+=vec3(.012,.018,.035);c+=(vec3(1.,.8,.55)*pow(s,40.)*.5+vec3(1.,.95,.85)*smoothstep(.9994,.9998,s)*12.)*smoothstep(-.04,.02,el);}
else if(uM<1.5){c=mix(vec3(.05),vec3(.16),d.y*.5+.5);float a=atan(d.z,d.x);c+=vec3(3.2)*step(.35,d.y)*step(d.y,.62)*step(.72,abs(sin(a*1.5+.6)));c+=vec3(.5,.7,1.)*step(abs(d.y-.12),.03)*step(.8,sin(a*2.));} // estúdio: caixas de luz, para ler a forma do reflexo
else if(uM<2.5)c=vec3(.004,.005,.01)+vec3(1.,.97,.92)*smoothstep(.9994,.9998,s)*12.;
else c=vec3(1.);
gl_FragColor=vec4(c,1.);}` })); ceu.frustumCulled = false; ceu.renderOrder = -9; scene.add(ceu);
  const cq = document.createElement('canvas'); cq.width = cq.height = 128; { const x = cq.getContext('2d'); x.fillStyle = '#8b8f96'; x.fillRect(0, 0, 128, 128); x.fillStyle = '#5f636b'; x.fillRect(0, 0, 64, 64); x.fillRect(64, 64, 64, 64); }
  // CONTATO: quanto cada amostra tapa do céu no piso, por conta exata (esfera) ou aproximada (base retangular da peça). Sem traço de raios (Médio, Desempenho) também sai daqui a sombra do Sol.
  // uPh.x: altura da peça · uPe: esfera = (x, z, raio, -1) · peça = (x, z, meia largura, meia profundidade) · raio 0 = vazio
  const NP = 16, uPiso = { uPh: { value: Array.from({ length: NP }, () => new THREE.Vector4()) }, uPe: { value: Array.from({ length: NP }, () => new THREE.Vector4()) }, uPs: { value: V(0, 1, 0) }, uPk: { value: 0 } };
  const PISO = `uniform vec4 uPe[${NP}],uPh[${NP}];uniform vec3 uPs;uniform float uPk;
vec2 contato(vec3 p){float ao=1.,so=1.;for(int i=0;i<${NP};i++){vec4 e=uPe[i];if(e.z<=0.)continue;vec2 h=p.xz-e.xy;if(e.w<0.){float d2=dot(h,h)+e.z*e.z;ao*=(1.-.94*e.z*e.z*e.z/(d2*sqrt(d2)))*(1.-.6*exp(-dot(h,h)/(e.z*e.z)*2.2));vec3 c=vec3(-h.x,e.z,-h.y);float b=dot(c,uPs),d=sqrt(max(dot(c,c)-b*b,0.)),w=e.z*.04+b*.035;so*=mix(1.,smoothstep(e.z-w,e.z+w,d),step(0.,b));}
else{vec2 q=max(abs(h)-e.zw*.9,vec2(0.));ao*=(1.-.45*exp(-dot(q,q)*1.2))*(1.-.5*exp(-dot(q,q)*14.));vec3 l=uPs+vec3(1e-4),b=vec3(e.z,uPh[i].x*.5,e.w),o=vec3(h.x,-b.y,h.y),m=-o/l,w=abs(b/l),n=m-w,f=m+w;float t=min(f.x,min(f.y,f.z))-max(n.x,max(n.y,n.z));so*=1.-smoothstep(0.,.12+b.y*.08,t)*step(0.,uPs.y);}}return vec2(ao,mix(1.,so,uPk));}
`;
  function pisar(m) { m.onBeforeCompile = s => { Object.assign(s.uniforms, uPiso); s.vertexShader = 'varying vec3 vPw;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvPw=(modelMatrix*vec4(position,1.)).xyz;'); s.fragmentShader = 'varying vec3 vPw;\n' + PISO + s.fragmentShader.replace('#include <opaque_fragment>', '{vec2 k=contato(vPw);outgoingLight=(reflectedLight.directDiffuse*mix(1.,k.x,.85)*k.y+reflectedLight.indirectDiffuse*k.x);}\n#include <opaque_fragment>'); }; m.customProgramCacheKey = () => 'piso'; }
  const tq = new THREE.CanvasTexture(cq); tq.wrapS = tq.wrapT = THREE.RepeatWrapping; tq.repeat.set(20, 20); tq.anisotropy = Cena.aniso; const piso = new THREE.Mesh(new THREE.PlaneGeometry(120, 120), new THREE.MeshLambertMaterial({ map: tq, fog: false })); pisar(piso.material); piso.rotation.x = -Math.PI / 2; scene.add(piso);
  const mostra = new THREE.Group(); scene.add(mostra);
  // ---------- AMOSTRAS
  const esf = new THREE.SphereGeometry(2, 96, 64); let lista = [], sel = null, grupo = '';
  // painel solar: cubo de cantos redondos, porque célula é plana (numa esfera a grade belisca onde as faces se encontram). 4 células por lado
  function cubo() { const g = new THREE.BoxGeometry(3.4, 3.4, 3.4, 24, 24, 24), p = g.attributes.position, n = g.attributes.normal, a = V(), b = V(), m = 1.7 - .4; for (let i = 0; i < p.count; i++) { a.fromBufferAttribute(p, i); b.copy(a).clampScalar(-m, m); a.sub(b).normalize(); n.setXYZ(i, a.x, a.y, a.z); b.addScaledVector(a, .4); p.setXYZ(i, b.x, b.y, b.z); } return g; }
  const am = (nome, mat, x) => Object.assign({ nome, mat, geo: esf }, x);
  // VIDRO MACIÇO: a luz entra, dobra (1,5), atravessa a esfera, dobra de novo e sai: por isso o fundo aparece de cabeça para baixo. O piso é achado por conta; o céu vem do reflexo.
  // É só da bancada: a cúpula da nave (heroi.js) é vidro fino e transparente, que não dobra a luz
  const uV = { tPi: { value: tq }, uVc: { value: V() }, uVl: { value: 0 } };
  function vidro() {
    const m = Reflexo.material('vidro', 0xf4fbfa, { envMapIntensity: 1 }); if (!m.isMeshStandardMaterial) { m.transparent = true; m.opacity = .3; return m; }
    m.onBeforeCompile = s => { Object.assign(s.uniforms, uPiso, uV); s.vertexShader = 'varying vec3 vVw;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvVw=(modelMatrix*vec4(position,1.)).xyz;');
      s.fragmentShader = 'varying vec3 vVw;uniform sampler2D tPi;uniform vec3 uVc;uniform float uVl;\n' + PISO + s.fragmentShader.replace('#include <opaque_fragment>', `#ifdef ENVMAP_TYPE_CUBE_UV
{vec3 vd=normalize(vVw-cameraPosition),n1=normalize(vVw-uVc),di=refract(vd,n1,1./1.5);float R=length(vVw-uVc),co=-2.*dot(di,n1)*R;vec3 sa=vVw+di*co,n2=normalize(sa-uVc),dd=refract(di,-n2,1.5);if(dot(dd,dd)<.01)dd=reflect(di,-n2);
vec3 fu=textureCubeUV(envMap,envMapRotation*dd,roughnessFactor).rgb;if(dd.y<-.001&&uVl>0.){vec3 pp=sa-dd*(sa.y/dd.y);vec2 uu=vec2(pp.x+60.,60.-pp.z)/6.;float di2=length(pp-sa);if(max(abs(pp.x),abs(pp.z))<60.)fu=texture2D(tPi,uu).rgb*uVl*contato(pp).x;}
vec3 tr=exp(-vec3(.05,.018,.022)*co);float nv=max(-dot(vd,n1),0.),F=.04+.96*pow(1.-nv,5.);outgoingLight=reflectedLight.directSpecular+(textureCubeUV(envMap,envMapRotation*reflect(vd,n1),roughnessFactor).rgb*F+fu*tr*diffuse*(1.-F))*envMapIntensity;}
#endif
#include <opaque_fragment>`); }; m.customProgramCacheKey = () => 'vidroM'; return m;
  }
  const luzVidro = o => () => { uV.uVc.value.copy(o.position); uV.uVl.value = piso.visible ? amb.intensity + solReal.intensity * Math.max(0, solReal.position.y / 500) : 0; };
  function foto(l) { // a mesma conta do chão e das paredes: cor, relevo, aspereza e oclusão da foto
    return new THREE.ShaderMaterial({ uniforms: { ...Pbr.u, uSol: Planetas.uSol, uDia: uF.uD, uL: { value: l } }, vertexShader: 'varying vec3 p,n,w;void main(){p=position;n=normal;vec4 q=modelMatrix*vec4(position,1.);w=q.xyz-cameraPosition;gl_Position=projectionMatrix*viewMatrix*q;}',
      fragmentShader: `precision highp float;${Pbr.GLSL}uniform vec3 uSol;uniform float uL,uDia;varying vec3 p,n,w;void main(){vec3 q=p*.45,N=normalize(n),V=normalize(-w),dx=dFdx(q),dy=dFdy(q);pz();pt(uL,q,pw(N),dx,dy,1.);vec3 c=vec3(.42)*gA/max(gW,.01);N=normalize(N+gN/max(gW,.01)*.7);vec2 r=rao();c*=clamp(r.y,.5,1.2);float d=max(dot(N,uSol),0.)*uDia;gl_FragColor=vec4(c*(d*1.12+.25*uDia+.02)+brilhoPbr(N,V,uSol,clamp(.74*r.x,.08,1.))*d,1.);}` });
  }
  // a bancada fica de pé no eixo do mundo, onde o jogo põe a neve do polo: aqui ela sai. O resto do material é o mesmo, com os mesmos valores ao vivo
  const semNeve = new Map(), daqui = m => { if (!m.isShaderMaterial) return m; if (!semNeve.has(m)) semNeve.set(m, new THREE.ShaderMaterial({ uniforms: m.uniforms, vertexShader: m.vertexShader, fragmentShader: m.fragmentShader.replace('abs(un.y)+', '0.*un.y+'), side: m.side })); return semNeve.get(m); };
  function peca(nome, m0, o = {}) { // cópia de uma peça do jogo: a mesma malha e o mesmo material
    const G = m0.geometry, geo = new THREE.BufferGeometry(); for (const k in G.attributes) if (k !== 'aCor') geo.setAttribute(k, G.attributes[k]); geo.setIndex(G.index); geo.computeBoundingBox(); const b = geo.boundingBox, t = b.getSize(V()), e = o.alto ? o.alto / t.y : 1, lg = o.larg ? o.larg / t.x : 1, mt0 = daqui(m0.material), k = 4.4 / Math.max(t.x * lg, t.y * e, t.z * lg);
    const m = new THREE.InstancedMesh(geo, mt0, 1), c = b.getCenter(V()); if (G.attributes.aCor) geo.setAttribute('aCor', new THREE.InstancedBufferAttribute(new Float32Array(o.cor || [.7, .7, .72]), 3)); m.instanceMatrix.array.set([lg, 0, 0, 0, 0, e, 0, 0, 0, 0, lg, 0, 0, 0, 0, m0.material.isShaderMaterial ? 1e7 + 9e4 : 1]); m.frustumCulled = false; m.userData = { ...m0.userData };
    const base = V(-c.x * lg, -b.min.y * e, -c.z * lg).multiplyScalar(k), pt = V(); m.scale.setScalar(k); // todas do mesmo tamanho na bancada; o shader recebe as distâncias de verdade, então janela, foto e ferrugem ficam na escala do jogo
    if (m0.material.isShaderMaterial) m.onBeforeRender = (r, s, cm, g, mt) => { if (!mt.uniforms) return; const u = mt.uniforms; if (u.uPin) u.uPin.value = m.userData.pin || 0; pt.setFromMatrixPosition(cm.matrixWorld); u.uCen.value.set(0, -RT, 0).sub(pt).divideScalar(k); u.uBas.value.setFromMatrixPosition(m.matrixWorld).sub(pt).divideScalar(k); mt.uniformsNeedUpdate = true; };
    return { nome, mat: mt0, obj: m, base, tam: t.set(t.x * lg, t.y * e, t.z * lg).multiplyScalar(k), emite: o.emite };
  }
  const P = () => Paisagem.kit.PECAS, CL = { metal: 0xc8ced8, queimado: 0x5b5048, ouro: 0xf2b046, pintura: 0x48628a, branco: 0xe9ecf0, escuro: 0x1a2030, solar: 0x18243f };
  const GRUPOS = {
    metais: ['Metais e tintas', () => [...Object.keys(Reflexo.TIPOS).map(t => am(t, t === 'vidro' ? vidro() : Reflexo.material(t, CL[t] || 0xaaaaaa, t === 'solar' ? { celula: .85 } : undefined), t === 'solar' ? { geo: cubo(), tam: V(3.4, 3.4, 3.4) } : { vidro: t === 'vidro' })), am('chapa pintada', Reflexo.chapa(new THREE.MeshLambertMaterial({ color: 0xb9c0c8, fog: false }))), am('parede fosca', new THREE.MeshLambertMaterial({ color: 0xb0aca4, fog: false }))]],
    regua: ['Régua', () => { const l = []; for (const m of [0, 1]) for (let i = 0; i < 5; i++) l.push(am((m ? 'metal ' : 'tinta ') + (i * .25).toFixed(2), Reflexo.usar(new THREE.MeshStandardMaterial({ color: m ? 0xd8dce2 : 0xa03028, metalness: m, roughness: Math.max(.03, i * .25), fog: false }), 1))); return l; }],
    nave: ['Nave', () => ['casco', 'asa', 'deriva', 'motor'].map((n, i) => am(n, Heroi.pintadas[i], { nave: 1 }))],
    fotos: ['Fotos do chão', () => Object.entries(Pbr.C).map(([n, l]) => am(n.toLowerCase(), foto(l)))],
    pecas: ['Peças do jogo', () => { const p = P(), g = Veiculos.G; return [peca('carro', g.carro.m, { cor: [.75, .08, .06], emite: 1 }), peca('ônibus', g.onibus.m, { cor: [.9, .7, .1], emite: 1 }), peca('navio', Mar.amostra('cruzeiro'), { emite: 1 }), peca('silo', p.silos.m, { emite: 1 }), peca('prédio', p.predios.m, { alto: 34, larg: 16, emite: 1 }), peca('casa', p.casas.m, { emite: 1 }), peca('galpão', p.galpoes.m, { emite: 1 }), peca('farol', Mar.amostra('farol'), { emite: 1 })]; }],
  };
  function abrir(id) { 
    for (const a of lista) { mostra.remove(a.obj); if (a.obj.geometry !== esf) a.obj.geometry.dispose(); } grupo = id; const fora = id === 'fotos' && !Pbr.GLSL; lista = fora ? [] : GRUPOS[id][1](); sel = null; Object.assign(vista, { y: .5, x: .4 });
    const n = lista.length, col = n > 10 ? 6 : n > 5 ? Math.ceil(n / 2) : n, pecas = id === 'pecas', L = 5.4;
    for (const e of uPiso.uPe.value) e.set(0, 0, 0, 0);
    lista.forEach((a, i) => { const x = (i % col - (col - 1) / 2) * L, z = -Math.floor(i / col) * L; if (!a.obj) a.obj = new THREE.Mesh(a.geo, a.mat); if (pecas) { a.obj.position.set(x, 0, z).add(a.base); a.meio = V(x, a.tam.y / 2, z); } else { const y = a.tam ? a.tam.y / 2 : 2; a.obj.position.set(x, y, z); a.meio = V(x, y, z); } if (a.vidro) a.obj.onBeforeRender = luzVidro(a.obj); const e = uPiso.uPe.value[i]; if (e) if (a.tam) { e.set(x, z, a.tam.x / 2, a.tam.z / 2); uPiso.uPh.value[i].x = a.tam.y; } else e.set(x, z, 2, -1); a.z = z; a.raio = pecas ? a.tam.length() / 2 : 2; a.obj.layers.enable(5); mostra.add(a.obj); a.ini = guarda(a.mat); });
    cam.fov = 40; cam.updateProjectionMatrix(); limpa = 2; vista.lar = () => [V(0, 1.8, -(Math.ceil(n / col) - 1) * L / 2), (col * L / 2) / (.364 * (innerWidth > 700 ? (innerWidth - 300) / innerHeight : cam.aspect)) + L]; olhar(null); if (id === 'fotos' && !fora) quer = true;
    $('nm').replaceChildren(...lista.map(a => { const s = document.createElement('span'); s.textContent = a.nome; return a.et = s; })); $('res').replaceChildren(fora ? linha('aviso', 'As fotos só existem no nível Ultra.') : ''); renova(); pinta();
  }
  let quer = false, limpa = 0; const CAMPOS = [['roughness', 'Aspereza', 0, 1], ['metalness', 'Metal', 0, 1], ['clearcoat', 'Verniz', 0, 1], ['envMapIntensity', 'Reflexo', 0, 3], ['normalScale', 'Relevo', 0, 2]];
  const le = (m, k) => k === 'normalScale' ? m.normalMap ? m.normalScale.x : undefined : m[k], poe = (m, k, v) => { if (k === 'normalScale') m.normalScale.setScalar(v); else m[k] = v; }, guarda = m => Object.fromEntries(CAMPOS.map(c => [c[0], le(m, c[0])]).filter(x => x[1] !== undefined));
  // ---------- LUZ E CÂMERA
  const luz = { el: 35, az: 130, fundo: 0, modo: 'final', gira: false }, vista = { y: .5, x: .18, d: 20, alvo: V(0, 2, 0), lar: null }, sol = V();
  function olhar(a) { sel = a; for (const o of lista) o.obj.visible = !a || o === a || grupo !== 'pecas'; const l = vista.lar(); vista.alvo.copy(a ? a.meio : l[0]); vista.d = a ? a.raio * 5 : l[1]; }
  addEventListener('resize', () => { if (!sel && vista.lar) olhar(null); });
  let refaz = 0; const renova = () => { refaz = 14; Reflexo.renovar(); };
  function iluminar() {
    const e = luz.el * Math.PI / 180, a = luz.az * Math.PI / 180; sol.set(Math.cos(e) * Math.cos(a), Math.sin(e), Math.cos(e) * Math.sin(a)); const dia = luz.fundo === 0 ? Utils.suave(-.12, .2, sol.y) : 1; uF.uS.value.copy(sol); uF.uM.value = luz.fundo; uF.uD.value = dia; uPiso.uPs.value.copy(sol); uPiso.uPk.value = Traco.ativo && luz.modo !== 'cru' && Brilho.pode ? .6 : 1; Planetas.uSol.value.copy(sol); Astros.atual.pos.copy(sol).multiplyScalar(1.5e9); Espaco.solPos.copy(Astros.atual.pos);
    const soR = luz.modo === 'reflexo'; solReal.position.copy(sol).multiplyScalar(500); solReal.intensity = soR ? 0 : 1.15 * (luz.fundo === 0 ? Utils.suave(-.05, .08, sol.y) : luz.fundo === 1 ? .25 : 1); amb.intensity = soR ? 0 : luz.fundo === 2 ? .05 : .36 * (.35 + .65 * dia);
    Planetas.uHaze.value.setRGB(.75, .86, .95).multiplyScalar(dia); piso.visible = luz.fundo !== 2;
  }
  const alvoR = V(0, 3, 0); let t0 = performance.now();
  function quadro() {
    const t = performance.now(), dt = Math.min(.1, (t - t0) / 1000); t0 = t; if (luz.gira) { luz.az = (luz.az + dt * 25) % 360; if ((giraT -= dt) < 0) { giraT = .25; renova(); pinta(); } } iluminar(); if (quer) Pbr.passo(dt); Planetas.uT.value = t % 1e6;
    const c = Math.cos(vista.x); cam.position.set(Math.sin(vista.y) * c, Math.sin(vista.x), Math.cos(vista.y) * c).multiplyScalar(vista.d).add(vista.alvo); cam.position.y = Math.max(1.2, cam.position.y); cam.lookAt(vista.alvo); cam.updateMatrixWorld(); ceu.position.copy(cam.position);
    { const p = innerWidth > 700 ? 300 : 0; if (p) cam.setViewOffset(innerWidth, innerHeight, p / 2, 0, innerWidth, innerHeight); else cam.setViewOffset(innerWidth, innerHeight, 0, innerHeight * .22, innerWidth, innerHeight); }
    scene.updateMatrixWorld(); if (refaz > 0) refaz--; Reflexo.atualizar(['terra', 'oficina', 'espaco', 'terra'][luz.fundo], alvoR, [mostra]);
    if (U || Brilho.pode) Traco.onde && Traco.onde(limpa > 0 && limpa-- ? null : corpo, RT, 1, false); // sem mundo por um quadro: esquece a luz acumulada do grupo anterior
    const e0 = luz.modo === 'luz' ? lista.map(a => { const v = a.mat.envMapIntensity; if (v !== undefined) a.mat.envMapIntensity = 0; return v; }) : null;
    if (luz.modo === 'cru' || !Brilho.pode) { ren.setRenderTarget(null); ren.render(scene, cam); } else { Brilho.tom(dt, luz.fundo === 2 ? 'espaco' : 'terra', sol.y, 0); Brilho.render(scene, cam); }
    if (e0) lista.forEach((a, i) => { if (e0[i] !== undefined) a.mat.envMapIntensity = e0[i]; });
    nomes();
  }
  // NOMES: a fileira da frente em baixo, as de trás em cima, para ficarem alinhados; se ali tem outra amostra na frente, em cima dela; se os dois lados estão tapados, some (girar a câmera mostra)
  function nomes() {
    const naTela = (x, y, z) => { const p = alvoN.set(x, y, z).project(cam); return [(p.x * .5 + .5) * innerWidth, (.5 - p.y * .5) * innerHeight, p.z]; }, lado = Math.cos(vista.y) < 0 ? -1 : 1, frente = Math.max(...lista.map(a => a.z * lado)), f = innerHeight / 2 / Math.tan(cam.fov * Math.PI / 360);
    const l = lista.map(a => { const c = naTela(a.meio.x, a.meio.y, a.meio.z), d = cam.position.distanceTo(a.meio), alto = a.tam ? a.tam.y / 2 : 2, rx = f * (a.tam ? Math.max(a.tam.x, a.tam.z) / 2 : 2) / d, ry = f * (a.tam ? alto * Math.cos(vista.x) + Math.hypot(a.tam.x, a.tam.z) / 2 * Math.abs(Math.sin(vista.x)) : 2) / d; return { a, c, d, rx, ry, w: (a.larg = a.larg || a.et.offsetWidth || 60) / 2 }; });
    for (const o of l) { const { a, c } = o, livre = y => !l.some(b => b !== o && b.d < o.d && (!sel || b.a.obj.visible) && ((Math.max(0, Math.abs(c[0] - b.c[0]) - o.w)) / (b.rx + 2)) ** 2 + ((y + 9 - b.c[1]) / (b.ry + 8)) ** 2 < 1), baixo = c[1] + o.ry + 7, cima = c[1] - o.ry - 24, ordem = !sel && a.z * lado < frente - .1 ? [cima, baixo] : [baixo, cima], y = ordem.find(livre) ?? null;
      a.et.hidden = c[2] > 1 || !!sel && sel !== a || y === null; a.et.style.left = c[0] + 'px'; a.et.style.top = (y || 0) + 'px'; a.et.className = a === sel ? 'on' : ''; }
  }
  const alvoN = V(); let giraT = 0, erroQ = 0;
  function laco() { requestAnimationFrame(laco); if (window.__parado || erroQ > 3) return; try { quadro(); erroQ = 0; } catch (e) { erroQ++; $('res').replaceChildren(linha('erro', 'O desenho parou: ' + e.message)); console.error('GL ERROR inspetor', e.stack); } }
  // ---------- DEFEITOS: cada amostra sozinha, 96×96, em números sem corte, sem pós-processamento
  function verificar() {
    if (ren.getContext().webgpu) return { grupo, achados: [['aviso', 'WebGPU', 'este teste lê a placa na hora, e isso só existe no WebGL 2: abra sem gpu=1']], nums: [] };
    const T = 96, rt = new THREE.WebGLRenderTarget(T, T, { type: THREE.FloatType }), b = new Float32Array(T * T * 4), c = new THREE.PerspectiveCamera(36, 1, 1, 1e5), out = [], nums = [], vis = scene.children.filter(o => !o.isLight && o !== mostra && o.visible), bg = scene.background, L0 = [solReal.intensity, amb.intensity, sol.clone(), uF.uD.value, solReal.position.clone(), Planetas.uHaze.value.clone()], rt0 = ren.getRenderTarget(), ca = ren.getClearAlpha(), cc = ren.getClearColor(new THREE.Color());
    const pm = new THREE.PMREMGenerator(ren), sc = new THREE.Scene(); sc.background = new THREE.Color(1, 1, 1); const branco = pm.fromScene(sc).texture; sc.background = new THREE.Color(0, 0, 0); const preto = pm.fromScene(sc).texture; const smc = SombraU.u && SombraU.u.uSmC ? SombraU.u.uSmC.value : 0; if (SombraU.u && SombraU.u.uSmC) SombraU.u.uSmC.value = 0;
    for (const o of vis) o.visible = false; scene.background = null; ren.setClearColor(0, 0); const D = V();
    const cena = (s, d, am0, dir) => { solReal.intensity = s; amb.intensity = am0; uF.uD.value = d; D.copy(dir); solReal.position.copy(D).multiplyScalar(500); Planetas.uSol.value.copy(D); Planetas.uHaze.value.setRGB(.75, .86, .95).multiplyScalar(d); };
    const mede = a => { for (const o of lista) o.obj.visible = o === a; ren.setRenderTarget(rt); ren.clear(); scene.updateMatrixWorld(); ren.render(scene, c); ren.readRenderTargetPixels(rt, 0, 0, T, T, b); const r = { n: 0, med: 0, max: 0, ruim: 0, neg: 0, al: {}, cor: [0, 0, 0] }; for (let i = 0; i < b.length; i += 4) { const A = b[i + 3]; if (A === 0) continue; const x = b[i], y = b[i + 1], z = b[i + 2]; r.n++; if (!isFinite(x + y + z + A)) { r.ruim++; continue; } if (Math.min(x, y, z) < -.001) r.neg++; const l = (x + y + z) / 3; r.med += l; r.cor[0] += x; r.cor[1] += y; r.cor[2] += z; r.max = Math.max(r.max, x, y, z); const q = A.toFixed(2); r.al[q] = (r.al[q] || 0) + 1; } r.med /= r.n || 1; r.cor = r.cor.map(v => +(v / (r.n || 1)).toFixed(3)); return r; };
    const nota = (n, a, tx) => out.push([n, a.nome, tx]);
    try { for (const a of lista) {
      const m = a.mat, env = m.envMap, pbr = m.isMeshStandardMaterial, di = pbr ? m.envMapIntensity : 1, dir = V(.45, .6, .66).normalize(); c.position.copy(a.meio).add(V(.5, .35, 1).normalize().multiplyScalar(a.raio * 3.4)); c.lookAt(a.meio); c.updateMatrixWorld();
      cena(1.15, 1, .36, dir); const dia = mede(a), g = 'na luz do dia'; if (!dia.n) { nota('erro', a, 'não apareceu na tela'); continue; }
      cena(0, 1, .36, dir.clone().multiply(V(-1, 1, -1))); const costas = mede(a); if (pbr) m.envMap = preto; cena(0, 0, 0, V(.1, -.9, .1).normalize()); const noite = mede(a); let forno = null; if (pbr) { m.envMap = branco; const mp = m.map, co = m.color.clone(), em = m.emissiveIntensity; m.color.set(0xffffff); forno = mede(a); m.color.copy(co); m.map = mp; m.emissiveIntensity = em; m.envMap = env; }
      const r = [dia, costas, noite, forno].filter(Boolean), ruim = r.reduce((s, x) => s + x.ruim, 0), neg = r.reduce((s, x) => s + x.neg, 0);
      if (ruim) nota('erro', a, ruim + ' pontos com número inválido (vira mancha preta ou branca)'); if (neg) nota('erro', a, neg + ' pontos com luz negativa');
      if (dia.med < .012) nota('erro', a, 'quase preto ' + g); if (dia.med > 1.3 /* parede branca simples: 1,21 */) nota('erro', a, 'estourado ' + g + ' (' + dia.med.toFixed(2) + ')'); if (dia.max > 300) nota('aviso', a, 'brilho do Sol muito alto (' + dia.max.toFixed(0) + '): pode piscar'); if (Math.abs(dia.med - costas.med) < .004) nota('aviso', a, 'quase não muda com a direção do Sol');
      if (noite.med > .06 && !a.emite) nota('erro', a, 'brilha no escuro sem ser lâmpada (' + noite.med.toFixed(2) + ')'); if (forno && forno.med > di * 1.06) nota('erro', a, 'devolve mais luz do que recebe (' + (forno.med / di).toFixed(2) + ' vezes)'); if (forno && forno.med < di * .1 && m.metalness > .8 && m.color.getHSL({}).l > .5) nota('aviso', a, 'metal claro que quase não reflete');
      if (pbr && m.roughness < .025) nota('aviso', a, 'liso demais: o Sol vira um ponto que pisca'); if (pbr && di > 2) nota('aviso', a, 'reflexo ' + di.toFixed(1) + ' vezes mais forte que o ambiente');
      if (U) for (const [k, n] of Object.entries(dia.al)) { const v = +k; if (n > dia.n * .02 && v > .02 && !(v >= .99 && v <= 1 || [.7, .82, .9].some(q => Math.abs(v - q) < .011) || v < .6)) nota('aviso', a, 'marca de alfa ' + k + ' que o pós-processamento não conhece'); if (n > dia.n * .02 && v >= .02 && v < .6) nota('aviso', a, 'alfa ' + k + ': fica fora dos reflexos'); }
      nums.push({ nome: a.nome, dia: +dia.med.toFixed(3), max: +dia.max.toFixed(2), noite: +noite.med.toFixed(3), forno: forno && +(forno.med / di).toFixed(2), cor: dia.cor, alfa: Object.entries(dia.al).sort((x, y) => y[1] - x[1]).slice(0, 3).map(x => x[0]).join('/') });
    } } finally { for (const o of vis) o.visible = true; for (const a of lista) a.obj.visible = !sel || a === sel || grupo !== 'pecas'; scene.background = bg; ren.setClearColor(cc, ca); ren.setRenderTarget(rt0); [solReal.intensity, amb.intensity] = L0; sol.copy(L0[2]); uF.uD.value = L0[3]; solReal.position.copy(L0[4]); Planetas.uSol.value.copy(L0[2]); Planetas.uHaze.value.copy(L0[5]); if (SombraU.u && SombraU.u.uSmC) SombraU.u.uSmC.value = smc; rt.dispose(); branco.dispose(); preto.dispose(); pm.dispose(); }
    return { grupo, achados: out, nums };
  }
  // ---------- PAINEL
  const linha = (cls, tx) => { const p = document.createElement('p'); p.className = cls; p.textContent = tx; return p; }, bt = (tx, f, on) => { const b = document.createElement('button'); b.textContent = tx; b.onclick = f; b._on = on; return b; }, faixa = (...l) => { const d = document.createElement('div'); d.className = 'ln'; d.append(...l); return d; }, tit = t => { const h = document.createElement('h2'); h.textContent = t; return h; };
  const bs = [], cs = [], escolha = (o, k, ops, f) => faixa(...ops.map(([v, t]) => { const b = bt(t, () => { o[k] = v; if (f) f(); pinta(); }, () => o[k] === v); bs.push(b); return b; }));
  const reg = (nome, a, z, p, le1, poe1) => { const l = document.createElement('label'), i = document.createElement('input'), o = document.createElement('output'), s = document.createElement('span'); s.textContent = nome; i.type = 'range'; i.min = a; i.max = z; i.step = p; i.oninput = () => { poe1(+i.value); pinta(); }; l.append(s, i, o); cs.push([l, i, o, le1]); return l; };
  function pinta() { for (const b of bs) { const v = b._on(); b.classList.toggle('on', v); b.setAttribute('aria-pressed', v); } for (const [l, i, o, f] of cs) { const v = f(); l.classList.toggle('fora', v === undefined); i.disabled = v === undefined; if (v !== undefined) { i.value = v; o.textContent = Math.abs(v) >= 10 ? Math.round(v) : (+v).toFixed(2); } else o.textContent = '–'; } $('so').hidden = grupo !== 'nave'; }
  { const c = $('corpo'), gs = faixa(...Object.entries(GRUPOS).map(([id, g]) => { const b = bt(g[0], () => abrir(id), () => grupo === id); bs.push(b); return b; }));
    const nav = document.createElement('div'); nav.id = 'so'; const ac = { v: Heroi.acab }; nav.append(tit('Acabamento da nave'), escolha(ac, 'v', Heroi.ACABAMENTOS, () => { Heroi.acabar(ac.v); for (const a of lista) a.ini = guarda(a.mat); }), tit('Chuva e sujeira'), reg('Molhada', 0, 1, .05, () => Temporal.u.uCh.value, v => { Temporal.u.uCh.value = v; }), reg('Sujeira', 0, 1, .05, () => suj, v => { suj = v; Heroi.sujar(v, new THREE.Color(.42, .33, .24)); })); let suj = 0;
    const res = document.createElement('div'); res.id = 'res'; res.setAttribute('aria-live', 'polite');
    c.replaceChildren(gs, tit('Luz'), escolha(luz, 'fundo', [[0, 'Céu'], [1, 'Estúdio'], [2, 'Espaço'], [3, 'Tudo branco']], renova), reg('Altura do Sol', -20, 90, 1, () => luz.el, v => { luz.el = v; renova(); }), reg('Lado do Sol', 0, 360, 1, () => luz.az, v => { luz.az = v; renova(); }), escolha(luz, 'gira', [[false, 'Sol parado'], [true, 'Sol girando']]),
      tit('Ver'), escolha(luz, 'modo', [['final', 'Como no jogo'], ['cru', 'Sem efeitos'], ['reflexo', 'Só reflexo'], ['luz', 'Só luz']]), tit('Material escolhido (toque numa amostra)'), ...CAMPOS.map(([k, n, a, z]) => reg(n, a, z, .01, () => sel ? le(sel.mat, k) : undefined, v => poe(sel.mat, k, v))),
      faixa(bt('Ver todos', () => { olhar(null); pinta(); }), bt('Desfazer', () => { for (const a of lista) for (const k in a.ini) poe(a.mat, k, a.ini[k]); pinta(); })), nav, tit('Teste'), faixa(bt('Procurar defeitos', () => { const r = verificar(); res.replaceChildren(...(r.achados.length ? r.achados.map(([n, a, t]) => linha(n, a + ': ' + t)) : [linha('ok', 'Nenhum defeito neste grupo.')])); })), res,
      tit('Nível: ' + { ultra: 'Ultra', medio: 'Médio', desempenho: 'Desempenho' }[Cena.nivel]), faixa(...[['ultra', 'Ultra'], ['medio', 'Médio'], ['desempenho', 'Desempenho']].map(([q, t]) => { const a = document.createElement('a'); a.className = 'b'; a.href = '?q=' + q; a.textContent = t; return a; }))); }
  // arrastar gira, roda ou pinça aproxima, toque escolhe
  { const el = ren.domElement, pts = new Map(); let mexeu = 0, pin = 0; const ray = new THREE.Raycaster(), zoom = k => { vista.d = Utils.clamp(vista.d * k, 3, 900); };
    el.addEventListener('pointerdown', e => { el.setPointerCapture(e.pointerId); pts.set(e.pointerId, [e.clientX, e.clientY]); mexeu = 0; pin = 0; }); el.addEventListener('pointermove', e => { const p = pts.get(e.pointerId); if (!p) return; const dx = e.clientX - p[0], dy = e.clientY - p[1]; p[0] = e.clientX; p[1] = e.clientY; mexeu += Math.abs(dx) + Math.abs(dy); if (pts.size > 1) { const [a, b] = [...pts.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]); if (pin) zoom(pin / d); pin = d; return; } vista.y -= dx * .006; vista.x = Utils.clamp(vista.x + dy * .005, -.1, 1.45); });
    const fim = e => { if (e.type === 'pointerup' && pts.size === 1 && mexeu < 6) { ray.setFromCamera(new THREE.Vector2(e.clientX / innerWidth * 2 - 1, 1 - e.clientY / innerHeight * 2), cam); let q = null, m = 1e9; for (const a of lista) { const d = ray.ray.distanceToPoint(a.meio); if (d < a.raio * .9 && cam.position.distanceTo(a.meio) < m) { m = cam.position.distanceTo(a.meio); q = a; } } if (q) { olhar(q); pinta(); } } pts.delete(e.pointerId); }; el.addEventListener('pointerup', fim); el.addEventListener('pointercancel', fim); el.addEventListener('wheel', e => { e.preventDefault(); zoom(Math.exp(e.deltaY * .001)); }, { passive: false }); }
  iluminar(); abrir('metais'); window.__pronto = true; laco();
  return { abrir, verificar, luz, vista, quadro, renova, GRUPOS, iluminar, get lista() { return lista; }, escolher: n => { olhar(lista.find(a => a.nome === n) || null); pinta(); }, fotosProntas: () => Pbr.u.uPbr.value >= 1 || !Pbr.GLSL, carregarFotos() { quer = true; } };
})();
