'use strict';
/* ============================================================
   MÓDULO: Barreira — o ar contra a nave quando ela anda depressa, como na vida real
   M = velocidade / velocidade do som (1.224 km/h embaixo; cai uns 13% lá em cima, onde o ar é mais frio)
   ASAS: névoa branca no dorso das asas em curva apertada e perto da velocidade do som (a pressão cai ali e a umidade condensa)
   CHOQUE: fina capa de ar no nariz e no bordo de ataque; depois de M 1 vira os cones de Mach, mais fechados quanto mais rápido
   CONE DE VAPOR: aparece a partir de M 0,9, treme, e estoura quando a barreira cai, com dois anéis de ar que ficam para trás e o estrondo
   RISCOS: o ar passando pela nave, mais compridos com a velocidade
   OUTRAS NAVES: rivais e trânsito ganham os mesmos efeitos quando passam por perto.
   Só onde há ar. Tudo nasce na primeira vez que é preciso; parado não custa nada.
   ============================================================ */
const Barreira = (() => {
  const { scene } = Cena, pouco = Cena.lite || Cena.coarse || Cena.cru, V = () => new THREE.Vector3(), { clamp, suave } = Utils, R = Math.random, SOM = 510;
  const e = { m: 0, k: 0, treme: 0, fov: 0, som: 0, super: false }, a = V(), v = V(), uT = { value: 0 };
  let espera = 0, estouro = 9, pecas = null, umido = 0; const aneis = [];
  const RU = 'float h(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}float n2(vec2 x){vec2 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1.,0.)),f.x),mix(h(i+vec2(0.,1.)),h(i+vec2(1.,1.)),f.x),f.y);}';
  const VS = 'varying vec2 u;varying vec3 vN,vP;void main(){u=uv;vN=normalMatrix*normal;vec4 p=modelViewMatrix*vec4(position,1.);vP=p.xyz;gl_Position=projectionMatrix*p;}';
  // luz: de noite a névoa é escura, só um pouco acesa pela própria nave
  const mat = (fs, un = {}) => new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, fog: false, uniforms: { uT, uL, k: { value: 0 }, ...un }, vertexShader: VS, fragmentShader: 'precision highp float;uniform float uT,uL,k;varying vec2 u;varying vec3 vN,vP;' + RU + fs }), uL = { value: 1 };
  const COR = 'vec3(.93,.96,1.)*mix(.16,1.,uL)', ordem = (m, o = 5) => { m.renderOrder = o; m.visible = false; m.frustumCulled = false; return m; };

  // peças de uma nave (a do jogador ou outra)
  let geoAsa = null; function kit(pai) {
    const g = new THREE.Group(); pai.add(g);
    // névoa das asas: uma folha curva rente ao dorso, da raiz à ponta e um pouco além do bordo de fuga (medidas da asa: heroi.js)
    if (!geoAsa) { const P = [], U = [], I = [], NX = 10, NZ = 8; for (const l of [-1, 1]) for (let i = 0; i <= NX; i++) for (let j = 0; j <= NZ; j++) { const s = i / NX, t = j / NZ, x = .62 + 2.75 * s, z0 = -.35 + 1.3 * s, z1 = 2.15 + .2 * s; P.push(x * l, .1 + .2 * Math.sin(t * Math.PI * .8) * (1 - .55 * s), z0 + (z1 - z0) * t); U.push(s, t); }
    for (let l = 0; l < 2; l++) for (let i = 0; i < NX; i++) for (let j = 0; j < NZ; j++) { const q = l * (NX + 1) * (NZ + 1) + i * (NZ + 1) + j; I.push(q, q + 1, q + NZ + 1, q + 1, q + NZ + 2, q + NZ + 1); }
    const ga = new THREE.BufferGeometry(); ga.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); ga.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); ga.setIndex(I); ga.computeVertexNormals(); geoAsa = ga; }
    const asa = ordem(new THREE.Mesh(geoAsa, mat(`void main(){float f=uT*7.,n=n2(vec2(u.x*7.,u.y*3.-f))*.6+n2(vec2(u.x*19.,u.y*6.-f*1.7))*.4;float a=smoothstep(.02,.2,u.y)*smoothstep(1.,.5,u.y+n*.25)*smoothstep(0.,.08,u.x)*smoothstep(1.,.82,u.x);
a*=smoothstep(1.-k,1.25-k*.6,n+.35*(1.-u.y))*k;if(a<.01)discard;gl_FragColor=vec4(${COR},a*.9);}`)));
    // cone de vapor: saia de névoa que nasce no meio da nave; de lado a parede é mais densa
    const cone = ordem(new THREE.Mesh(new THREE.CylinderGeometry(.45, 2.7, 3.3, 56, 8, true).rotateX(-Math.PI / 2), mat(`void main(){float an=u.x*6.2832;vec2 c=vec2(cos(an),sin(an));float n=n2(c*4.+vec2(uT*6.,u.y*5.+uT*9.))*.6+n2(c*11.+vec2(u.y*9.+uT*17.,0.))*.4,f=1.-abs(dot(normalize(vN),normalize(vP)));
float y=1.-u.y,a=smoothstep(0.,.55,1.-y+n*.2-.1)*smoothstep(0.,.25,y)*(.16+.84*f*f)*smoothstep(1.-k,1.5-k*.8,n+.3)*k;if(a<.01)discard;gl_FragColor=vec4(${COR},min(a,.8));} /* a névoa se forma e se desfaz em farrapos, conforme k */`)), 6);
    // cones de Mach (nariz e cauda): só a borda aparece, como nas fotos de ar comprimido
    const FM = `void main(){float f=1.-abs(dot(normalize(vN),normalize(vP))),a=pow(f,5.)*smoothstep(0.,.05,1.-u.y)*pow(u.y,1.6)*k;if(a<.004)discard;gl_FragColor=vec4(${COR},a*.42);}`;
    const mach = [-2.75, 1.5].map(z => { const m = ordem(new THREE.Mesh(new THREE.CylinderGeometry(.001, 1, 1, 56, 5, true).translate(0, -.5, 0).rotateX(Math.PI / 2), mat(FM)), 6); m.position.z = z; return m; });
    // ar batendo no nariz
    const nariz = ordem(new THREE.Mesh(new THREE.SphereGeometry(1, 28, 12, 0, 6.2832, 0, 1.25).rotateX(-Math.PI / 2), mat(`void main(){float f=1.-abs(dot(normalize(vN),normalize(vP))),n=n2(vec2(u.x*26.,u.y*3.+uT*8.));float a=(pow(f,2.5)*.8+.12)*smoothstep(.55,1.,u.y+.12)*(.4+.8*n)*k;if(a<.004)discard;gl_FragColor=vec4(${COR},a*.35);}`)), 6); nariz.scale.set(.5, .38, 1.1); nariz.position.z = -1.95;
    g.add(asa, cone, ...mach, nariz); return { g, asa, cone, mach, nariz };
  }
  const por = (m, k) => { m.visible = k > .015; m.material.uniforms.k.value = Math.min(1, k); };
  // M: velocidade em relação ao som · u: névoa das asas · x: segundos desde o estouro
  function mostra(p, M, trans, dens, u, x) {
    const bum = 1 - suave(0, .9, x), tr = M >= 1 ? 0 : trans * (.88 + .12 * Math.sin(uT.value * 23) * Math.sin(uT.value * 9.1)), c = suave(.86, 1, M), y = x < .9 ? 1 - (1 - x / .9) ** 2 : 0; /* antes de M 1 o cone cresce com a velocidade; no estouro se abre, fica para trás e se desfaz */
    por(p.asa, u); por(p.cone, Math.max(tr, bum)); p.cone.scale.set(.5 + .5 * c + y * .9, .42 + .42 * c + y * .8, .8 + .3 * c + y * .3); p.cone.position.z = -.5 + 1.1 * c + y * 2.6;
    const k = suave(1, 1.08, M) * dens, L = 9, r = L * Math.tan(Math.asin(1 / Math.max(1.12, M * 1.25))) * .55; for (const m of p.mach) { por(m, k); m.scale.set(r, r * .92, L); } por(p.nariz, suave(.55, 1, M) * dens);
  }
  function criar() {
    // riscos de ar: caixa que dá a volta em torno da câmera
    const N = pouco ? 26 : 70, gr = new THREE.InstancedBufferGeometry(), s = new Float32Array(N * 4); for (let i = 0; i < s.length; i++) s[i] = R(); gr.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, -1, 1, 0, 1, 1, 0], 3)); gr.setIndex([0, 1, 2, 1, 3, 2]); gr.setAttribute('aS', new THREE.InstancedBufferAttribute(s, 4)); gr.instanceCount = N;
    const ur = { uD: { value: V() }, uO: { value: V() }, uC: { value: 6 }, k: { value: 0 }, uL }, riscos = ordem(new THREE.Mesh(gr, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, fog: false, uniforms: ur,
      vertexShader: 'attribute vec4 aS;uniform vec3 uD,uO;uniform float uC,k;varying vec2 q;varying float A;void main(){vec3 c=(fract(aS.xyz+uO)-.5)*150.;q=position.xy;float al=dot(c,uD);vec3 l=c-uD*al;float r=length(l),d=length(c);A=k*smoothstep(8.,17.,r)*smoothstep(75.,45.,d)*(.4+.6*aS.w);if(A<.01){gl_Position=vec4(2.,2.,2.,1.);return;}vec3 p=c+uD*position.x*uC*(.6+.8*aS.w),w=normalize(cross(uD,p));gl_Position=projectionMatrix*vec4(mat3(viewMatrix)*(p+w*position.y*(.045+d*.0018)),1.);}',
      fragmentShader: `precision highp float;uniform float uL;varying vec2 q;varying float A;void main(){float a=(1.-q.y*q.y)*smoothstep(1.,.2,abs(q.x))*A;gl_FragColor=vec4(${COR},a*.6);}` })), 4); scene.add(riscos);
    riscos.onBeforeRender = (r, sc, cam) => { const c = riscos.position.setFromMatrixPosition(cam.matrixWorld), f = x => ((-x / 150) % 1 + 1) % 1; ur.uO.value.set(f(c.x), f(c.y), f(c.z)); riscos.material.uniformsNeedUpdate = true; };
    for (let i = 0; i < 6; i++) { const m = ordem(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), mat(`void main(){vec2 p=u*2.-1.;float r=length(p),n=n2(normalize(p)*6.+vec2(r*3.,uT))*.6+n2(p*13.)*.4,a=smoothstep(.62,.93,r)*smoothstep(1.,.95,r)*(.45+.8*n)*k;if(a<.005)discard;gl_FragColor=vec4(${COR},a);}`)), 6); scene.add(m); aneis.push({ m, t: 9, dur: 1, r: 1, v: V() }); }
    pecas = { ...kit(Heroi.grupo), riscos, ur };
  }
  let nAn = 0; function anel(p, d, r, dur, z, vel) { /* o ar é arrastado pela nave e vai ficando para trás; parado, sumia da vista em um quadro */ const o = aneis[nAn++ % aneis.length]; o.t = 0; o.dur = dur; o.r = r; o.v.copy(d).multiplyScalar(vel * .86); o.m.position.copy(p).addScaledVector(d, z); o.m.lookAt(a.copy(o.m.position).add(d)); }

  // OUTRAS NAVES (rivais e trânsito): chamado a cada quadro por quem as move. As 3 mais perto que precisam ganham peças; o ar é o mesmo da nave do jogador
  let densJ = 0; const outros = [], w = V(), NK = pouco ? 2 : 3;
  function outra(id, pos, q, vel, rolo, esc, dt) {
    if (!pecas || densJ < .02 || !(dt > 0)) return; const d2 = pos.distanceToSquared(Cena.cam.position), M = vel / SOM; let o = outros.find(o => o.id === id); if (d2 > 1.4e6) { if (o) o.id = null; return; }
    const curva = suave(.3, .85, Math.abs(rolo)) * suave(40, 95, vel), quer = Math.max(curva, suave(.55, .9, M)) > .02; if (!o) { if (!quer) return; o = outros.find(o => !o.id); if (!o) { if (outros.length < NK) outros.push(o = { ...kit(scene) }); else return; } o.id = id; o.u = 0; o.x = 9; o.M = M; }
    o.vivo = 2; o.x += dt; if (o.M < 1 && M >= 1 && o.x > 6) { o.x = 0; w.set(0, 0, -1).applyQuaternion(q); anel(pos, w, 10, .8, .5, vel); anel(pos, w, 6, .6, -2, vel); const dd = Math.sqrt(d2); setTimeout(() => AudioFX.miudo('barreira', clamp(1 - dd / 1300, .08, .8)), dd / SOM * 1000); } o.M = M; // o estrondo chega depois da imagem
    const trans = suave(.86, .99, M) * suave(1.16, 1.01, M) * densJ; o.u += (Math.max(curva * .85 * densJ, trans * .9) - o.u) * Math.min(1, dt * 4); o.g.position.copy(pos); o.g.quaternion.copy(q); o.g.scale.setScalar(esc); mostra(o, M, trans, densJ, o.u, o.x); if (!quer && o.u < .01 && o.x > 2) o.vivo = 0;
  }

  // s: o objeto de miudezas.js (dt, speed, alt, rho, hs, g, ctlYaw, dia, chuva, fp, hiper, mar, solo, q, pos, P, vibra)
  function atualizar(s) {
    const { dt } = s, ar = !s.P.sol && !s.hiper && !s.mar && s.rho > .05, M = ar ? s.speed / (SOM * (1 - .13 * clamp(s.alt / 16500, 0, 1))) : 0; e.m = M; if (!(dt > 0)) return;
    if (!pecas) { if (M < .3 || s.solo) return; criar(); }
    uT.value = (uT.value + dt) % 600; espera -= dt; estouro += dt; const dens = densJ = suave(.05, .4, s.rho); uL.value = s.P.nome === 'Terra' ? clamp(s.dia, 0, 1) : .8; v.set(0, 0, -1).applyQuaternion(s.q);
    // a barreira: passou de M 1 subindo; só vale de novo depois de cair abaixo de 0,93
    if (!e.super && M >= 1) { e.super = true; if (espera <= 0) { espera = 9; estouro = 0; anel(s.pos, v, 10, .8, .5, s.speed); anel(s.pos, v, 6, .6, -2, s.speed); AudioFX.miudo('barreira', dens); Gestos.silencio = 25; Feedback.impacto(.42 * dens); s.vibra([30, 20, 70]); } } else if (e.super && M < .93) { e.super = false; if (ar && espera < 6) AudioFX.miudo('estrondo'); }
    const trans = suave(.86, .99, M) * suave(1.16, 1.01, M) * dens, G = suave(1.6, 4.2, s.g || 0) * suave(.22, .5, M) * dens; umido += (Math.max(G, trans * .95, suave(.6, .9, M) * .28 * dens) * (1 + .4 * clamp(s.chuva || 0, 0, 1)) - umido) * Math.min(1, dt * 5);
    const p = pecas; mostra(p, M, trans, dens, umido, estouro);
    for (const o of outros) { if (o.id && o.vivo > 0) o.vivo--; else o.id = null; o.g.visible = !!o.id; }
    { const k = suave(.32, .85, M) * dens; p.riscos.visible = k > .02; p.ur.k.value = k; p.ur.uC.value = 2.5 + 10 * clamp(M, 0, 1.4); p.ur.uD.value.copy(v); }
    for (const o of aneis) { const novo = !o.t; o.t += dt; const x = o.t / o.dur; o.m.visible = x < 1; if (x < 1) { if (!novo) o.m.position.addScaledVector(o.v, dt); o.v.multiplyScalar(Math.exp(-dt * .9)); o.m.scale.setScalar(3 + o.r * (1 - (1 - x) ** 2)); o.m.material.uniforms.k.value = .85 * (1 - x) ** 1.4 * dens; } }
    e.k = trans; e.som = Math.max(trans, suave(.4, 1, M) * .6 * dens) * (e.super ? .55 : 1); e.treme = trans * .55 + (estouro < .5 ? (1 - estouro * 2) * .8 * dens : 0); e.fov = 4 * suave(.7, 1, M) * dens + (estouro < 1.2 ? 7 * Math.sin(estouro / 1.2 * Math.PI) * dens : 0); // depois da barreira o ar acalma: o ronco fica para trás
  }
  return { atualizar, outra, estado: e, SOM };
})();
