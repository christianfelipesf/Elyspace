'use strict';
/* ============================================================
   MÓDULO: Maravilhas — lugares e encontros do espaço
   CEMITÉRIO DE NAVES: cascos partidos de uma batalha antiga, girando devagar; voa-se por dentro deles (colisão pela mesma grade que desenha as chapas).
   CASULO: esfera alienígena inacabada em volta de uma estrela; os vãos entre as placas são de verdade e dão passagem.
   VORAZ: buraco negro puxando o gás de uma estrela vizinha, num rio de fogo em espiral.
   BALEIAS DO VAZIO: bando translúcido que às vezes passa perto das nebulosas. Sem aviso na tela.
   ENCONTROS NA DOBRA: nave gigante que cruza, pedido de socorro e anomalia que rompe a bolha.
   Os três lugares entram no catálogo do Profundo (radar, dobra, portal). Longe deles, custo quase zero. API: atualizar, forcar.
   ============================================================ */
const Maravilhas = (() => {
  const { scene, cam, ultra, lite, cru } = Cena, { clamp, suave } = Utils, { novo, sprite, texBrilho, polar, reg, buracoNegro, rng } = Profundo.fab;
  const V = (x, y, z) => new THREE.Vector3(x, y, z), u = v => ({ value: v }), rnd = (a, b) => a + Math.random() * (b - a), HDR = ultra ? '2.2' : '1.2', P = 'precision highp float;';
  const a1 = V(), a2 = V(), a3 = V(), a4 = V(), qi = new THREE.Quaternion(), qa = new THREE.Quaternion(), qb = new THREE.Quaternion(), M4 = new THREE.Matrix4(), uT = u(0), uFa = u(V()), uFk = u(0), NAVE = 6.5; // NAVE: meia largura usada na colisão
  const RUIDO = `float h3(vec3 p){p=fract(p*.3183099+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
float vn(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);return mix(mix(mix(h3(i),h3(i+vec3(1,0,0)),f.x),mix(h3(i+vec3(0,1,0)),h3(i+vec3(1,1,0)),f.x),f.y),mix(mix(h3(i+vec3(0,0,1)),h3(i+vec3(1,0,1)),f.x),mix(h3(i+vec3(0,1,1)),h3(i+vec3(1,1,1)),f.x),f.y),f.z);}
`;
  const soma = { blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, fog: false };

  // ---------- CASCOS: tubo de chapas (grade nz × na), vazado onde a chapa foi arrancada ----------
  const VSC = `attribute vec3 aI;varying vec3 vO,vN,vE,vI;varying vec2 vU;
#ifdef GIRA
attribute vec4 aG;uniform float uT;vec3 gira(vec3 p){float a=uT*aG.w;return p*cos(a)+cross(aG.xyz,p)*sin(a)+aG.xyz*dot(aG.xyz,p)*(1.-cos(a));}
#endif
void main(){vec3 p=position,n=normal;
#ifdef GIRA
p=(instanceMatrix*vec4(p,0.)).xyz;p=gira(p)+instanceMatrix[3].xyz;n=gira(normalize(mat3(instanceMatrix)*n));
#endif
vO=position;vU=uv;vI=aI;vN=mat3(modelMatrix)*n;vec4 w=modelMatrix*vec4(p,1.);vec4 m=modelViewMatrix*vec4(p,1.);vE=-(transpose(mat3(viewMatrix))*m.xyz);gl_Position=projectionMatrix*m;}`;
  // aI: x = beira rasgada (0..1), y = lado de dentro, z = número da chapa
  const FSC = P + `uniform float uT,uViva,uFk;uniform vec3 uCor,uFa;varying vec3 vO,vN,vE,vI;varying vec2 vU;` + RUIDO + `
void main(){float d=length(vE),be=vI.x+(vn(vO*.13)-.5)*1.15+(vn(vO*.47)-.5)*.45;if(uViva<.5&&vI.x>.02&&be>1.)discard; // rasgo irregular
vec3 N=normalize(vN),E=vE/max(d,1e-3);if(dot(N,E)<0.)N=-N;float px=d*.0016,fl=floor(vU.y/23.),lg=26.+52.*h3(vec3(fl,3.,1.));vec2 g=vec2(vU.x/lg+h3(vec3(fl,9.,2.)),vU.y/23.),f=fract(g),i=floor(g);float q=h3(vec3(i,1.)); // chapas de comprimentos diferentes
float jn=min(min(f.x,1.-f.x)*lg,min(f.y,1.-f.y)*23.),lin=mix(1.,smoothstep(.08,.08+max(px,.06)*2.,jn),clamp(1.3-px*.4,0.,1.))*(1.-.35*smoothstep(1.7,1.6,jn)*smoothstep(1.35,1.45,jn)*clamp(1.4-px*3.,0.,1.)),suj=vn(vO*.045+7.),ri=vn(vec3(vU.x*.9,vU.y*.05,3.)),fin=.35+.3*vn(vO*.4)+.35*mix(.5,ri,clamp(1.4-px,0.,1.));
vec3 b=mix(vec3(.25,.275,.33),vec3(.37,.395,.45),q)*(.5+.7*suj)*(.72+.5*fin);b=mix(b,uCor*.36+.05,step(.9,h3(vec3(floor(vO.z/38.),4.,1.)))*.7*(1.-vI.y)*step(.3,suj+q*.3));b=mix(b*.4,b,lin);b=mix(b,vec3(.045,.04,.04),smoothstep(.15,.95,be)*.9*(1.-uViva)); // chapas, sujeira, faixas de cor, queimado perto do rasgo
vec3 L=normalize(vec3(.45,.6,-.4)),R=normalize(vec3(-.6,-.25,.5));float di=max(dot(N,L),0.)*(1.-.75*vI.y);
vec3 c=b*(vec3(1.,.93,.82)*di*1.75+vec3(.25,.38,.7)*max(dot(N,R),0.)*.9+.1)+b*vec3(1.,.97,.9)*max(dot(N,E),0.)*(1.1*exp(-d/170.)+.25*exp(-d/700.));c+=vec3(1.,.95,.85)*pow(max(dot(reflect(-L,N),E),0.),28.)*.25*lin*(1.-vI.y); // sol distante, luz da nebulosa, farol da nave
vec2 jg=vU/vec2(7.,4.),jf=fract(jg);float jw=h3(vec3(floor(jg),vI.z+5.)),jm=step(.25,jf.x)*step(jf.x,.8)*step(.3,jf.y)*step(jf.y,.7)*step(uViva>.5?.35:.95,jw)*step(uViva>.5?.6:.45,h3(vec3(floor(jg.y),2.,8.)))*step(vI.x,.3); // janelas: quase todas mortas
float pis=uViva>.5?1.:step(.25,fract(uT*(.13+jw*.5)+jw*40.))*(.6+.4*step(.3,h3(vec3(floor(uT*9.),jw*99.,1.))));c+=mix(vec3(1.,.72,.38),vec3(.5,.85,1.),step(.985,jw))*jm*pis*${HDR}*clamp(2.-px*.35,uViva>.5?.5:.12,1.);
c+=vec3(1.,.3,.07)*smoothstep(.9,1.,be)*step(.02,vI.x)*(.5+.4*sin(uT*1.3+vO.z*.02))*smoothstep(.45,.7,vn(vO*.012+3.))*(1.-uViva)*${HDR}; // beiras ainda em brasa
c+=vec3(.55,.75,1.)*(.25+max(dot(N,E),0.)*.4)*uFk*exp(-length(vO-uFa)/70.)*${HDR};gl_FragColor=vec4(c,1.);}`;
  const matCasco = (cor, viva, gira) => new THREE.ShaderMaterial({ vertexShader: VSC, fragmentShader: FSC, side: THREE.DoubleSide, fog: false, defines: gira ? { GIRA: 1 } : {}, uniforms: { uT, uFa, uFk: viva ? u(0) : uFk, uViva: u(viva ? 1 : 0), uCor: u(new THREE.Color(cor)) } });
  function casco(o) { // o: { L, R, sem, furos, partido } → { geo, luzes, grade... }
    const h = rng(o.sem * 7919 + 13), nz = Math.max(8, Math.round(o.L / (cru ? 34 : 22))), na = cru ? 14 : 20, D = o.L / nz, th = o.R * .07, tem = new Uint8Array(nz * na), furos = [];
    for (let k = 0; k < o.furos; k++) furos.push([h() * nz, h() * na, 1.1 + h() * 1.7]);
    const dA = (a, b) => { const d = Math.abs(a - b) % na; return Math.min(d, na - d); };
    for (let z = 0; z < nz; z++) for (let a = 0; a < na; a++) { let ok = !o.partido || z > h() * 2.4 + 1.1 * Math.sin(a * 12 / na * 1.7 + o.sem) + .6; if (o.partido && z >= nz - 1 && h() < .4) ok = false; for (const f of furos) if (Math.hypot((z - f[0]) * D / (o.R * .52), dA(a, f[1]) * 6.28318 / na / .52) < f[2] * (.8 + h() * .25)) ok = false; if (ok && o.furos && h() < .035) ok = false; tem[z * na + a] = ok ? 1 : 0; }
    const perfil = z => { const k = z / o.L + .5; return o.R * (o.partido ? .8 + .2 * Math.sin(Math.min(1, k * 1.25) * 1.57) : .3 + .7 * Math.sqrt(clamp(k * 2.6, 0, 1))) * (k > .86 ? 1.08 : 1); }; // popa mais larga; a proa inteira afina
    const ps = [], ns = [], us = [], is = [], q = (A, B, C, E, uv, inf) => { a1.copy(B).sub(A); a2.copy(E).sub(A); a3.crossVectors(a1, a2).normalize(); for (const [p, t] of [[A, 0], [B, 1], [C, 2], [A, 0], [C, 2], [E, 3]]) { ps.push(p.x, p.y, p.z); ns.push(a3.x, a3.y, a3.z); us.push(uv[t][0], uv[t][1]); const f = Array.isArray(inf[0]) ? inf[0][t] : inf[0]; is.push(f, inf[1], inf[2]); } };
    const pt = (z, a, dr) => { const zz = -o.L / 2 + z * D, r = perfil(zz) + dr, g = a / na * 6.28318; return V(Math.cos(g) * r, Math.sin(g) * r, zz); }, em = (z, a) => z >= 0 && z < nz && tem[z * na + ((a % na) + na) % na];
    const W = 6.28318 * o.R / na;
    for (let z = 0; z < nz; z++) for (let a = 0; a < na; a++) {
      if (!em(z, a)) continue; const n = z * na + a, b = (i, j) => em(z + i, a) && em(z, a + j) && em(z + i, a + j) ? 0 : 1, bs = [b(-1, -1), b(-1, 1), b(1, 1), b(1, -1)], uv = [[a * W, z * D], [a * W + W, z * D], [a * W + W, z * D + D], [a * W, z * D + D]];
      q(pt(z, a, th / 2), pt(z, a + 1, th / 2), pt(z + 1, a + 1, th / 2), pt(z + 1, a, th / 2), uv, [bs, 0, n % 97]); q(pt(z, a, -th / 2), pt(z, a + 1, -th / 2), pt(z + 1, a + 1, -th / 2), pt(z + 1, a, -th / 2), uv, [bs, 1, n % 89 + 100]);
      for (const [i, j, A, B] of [[-1, 0, [z, a], [z, a + 1]], [1, 0, [z + 1, a], [z + 1, a + 1]], [0, -1, [z, a], [z + 1, a]], [0, 1, [z, a + 1], [z + 1, a + 1]]]) if (!em(z + i, a + j)) q(pt(...A, th / 2), pt(...B, th / 2), pt(...B, -th / 2), pt(...A, -th / 2), [[0, 0], [W, 0], [W, th], [0, th]], [1, 0, 3]);
    }
    const caixa = (x, y, z, lx, ly, lz, col, n) => { const c = [-1, 1], p = (i, j, k) => V(x + i * lx, y + j * ly, z + k * lz); for (const s of c) { q(p(s, -1, -1), p(s, 1, -1), p(s, 1, 1), p(s, -1, 1), [[0, 0], [2 * ly, 0], [2 * ly, 2 * lz], [0, 2 * lz]], [0, 0, n]); q(p(-1, s, -1), p(1, s, -1), p(1, s, 1), p(-1, s, 1), [[0, 0], [2 * lx, 0], [2 * lx, 2 * lz], [0, 2 * lz]], [0, 0, n + 1]); q(p(-1, -1, s), p(1, -1, s), p(1, 1, s), p(-1, 1, s), [[0, 0], [2 * lx, 0], [2 * lx, 2 * ly], [0, 2 * ly]], [0, 0, n + 2]); } if (col) blocos.push([x, y, z, lx, ly, lz]); }, blocos = [], R = o.R;
    // costelas: aparecem inteiras onde a chapa foi arrancada
    const nc = Math.round(o.L / 125), cost = []; for (let k = 1; k < nc; k++) { const z = k / nc * nz; if (o.partido && z < 2) continue; cost.push(-o.L / 2 + z * D); for (let a = 0; a < na; a++) { const e = 1.6 / D, r0 = -th / 2 - R * .055, r1 = -th / 2 + .5; q(pt(z - e, a, r0), pt(z - e, a + 1, r0), pt(z - e, a + 1, r1), pt(z - e, a, r1), [[0, 0], [9, 0], [9, 5], [0, 5]], [0, 1, 7]); q(pt(z + e, a, r0), pt(z + e, a + 1, r0), pt(z + e, a + 1, r1), pt(z + e, a, r1), [[0, 0], [9, 0], [9, 5], [0, 5]], [0, 1, 8]); q(pt(z - e, a, r0), pt(z - e, a + 1, r0), pt(z + e, a + 1, r0), pt(z + e, a, r0), [[0, 0], [9, 0], [9, 5], [0, 5]], [0, 1, 9]); } }
    // torre, motores em volta da popa (o meio fica livre) e asas
    const zP = o.L * .5, rP = perfil(zP * .9); caixa(0, rP + R * .16, zP * .45, R * .24, R * .2, R * .5, 1, 20); caixa(0, rP + R * .5, zP * .55, R * .14, R * .16, R * .22, 1, 24);
    for (const [x, y] of [[1, 0], [-1, 0], [0, -1]]) caixa(x * (rP + R * .24), y * (rP + R * .24), zP - R * .5, R * .24, R * .24, R * .75, 1, 30 + x * 4);
    caixa(rP + R * .75, 0, zP - R * .5, R * .5, R * .05, R * .4, 1, 44); if (!o.partido) caixa(-rP - R * .75, 0, zP - R * .5, R * .5, R * .05, R * .4, 1, 48);
    const geo = new THREE.BufferGeometry(), f = (n, a, k) => geo.setAttribute(n, new THREE.Float32BufferAttribute(a, k)); f('position', ps, 3); f('normal', ns, 3); f('uv', us, 2); f('aI', is, 3); geo.computeBoundingSphere();
    const lz = [V(0, rP + R * .7, zP * .55), V(rP + R * 1.27, 0, zP - R * .5), V(-rP - R * .5, 0, zP - R * .5), V(0, -rP - R * .5, zP), pt(3, na * .17, th), pt(nz * .5, na * .66, th), pt(nz * .55, na * .42, -th * 1.5), pt(nz * .8, na * .9, -th * 1.5)];
    return { geo, lz, tem, nz, na, D, th, L: o.L, R, perfil, blocos, cost };
  }
  const VSL = 'attribute vec2 aP;uniform float uT,uPx,uE;varying float vA;varying float vK;void main(){vec4 m=modelViewMatrix*vec4(position,1.);gl_Position=projectionMatrix*m;float f=fract(uT*(.35+aP.x*.4)+aP.x*7.);vA=(aP.y>1.5?1.:smoothstep(0.,.06,f)*smoothstep(.45,.1,f));vK=aP.y;gl_PointSize=clamp(uPx*uE/max(-m.z,1.),2.,90.);}';
  const FSL = P + 'varying float vA,vK;void main(){vec2 p=gl_PointCoord*2.-1.;float r=dot(p,p);if(r>1.)discard;vec3 c=vK<.5?vec3(1.,.16,.08):vK<1.5?vec3(.75,.88,1.):vec3(1.,.6,.25);float g=exp(-r*5.)*.8+exp(-r*60.)*1.6;gl_FragColor=vec4(c*g*vA*' + HDR + ',1.);}';
  function luzes(pts, tam, cor) { const g = new THREE.BufferGeometry().setFromPoints(pts); g.setAttribute('aP', new THREE.Float32BufferAttribute(pts.flatMap((_, i) => [Math.abs(Math.sin(i * 12.9 + pts[0].z)) % 1, cor === undefined ? (i % 3 === 0 ? 0 : 1) : cor]), 2)); return new THREE.Points(g, new THREE.ShaderMaterial({ vertexShader: VSL, fragmentShader: FSL, uniforms: { uT, uPx: u(700), uE: u(tam) }, ...soma })); }
  const CORES = [0xff9a3c, 0x5dff8f, 0xff5fa8, 0x5ad7ff, 0x3f7cff]; // as quatro rivais e a ABSOCORP
  function naufragio(o) { const c = casco(o), m = new THREE.Mesh(c.geo, matCasco(CORES[o.sem % 5], o.viva)); c.luz = luzes(c.lz, o.R * .22); m.add(c.luz); c.m = m; return c; }

  // empurra a nave para fora das chapas; devolve a normal (no mundo) em nOut quando encostou
  const nOut = V(), lp = V();
  function baterCasco(c, base, pos) {
    qi.copy(c.m.quaternion); if (c.pai) qi.premultiply(c.pai.quaternion); a4.copy(c.m.position).add(base); lp.copy(pos).sub(a4); if (lp.lengthSq() > Math.pow(c.L * .5 + c.R * 2, 2)) return 0;
    qa.copy(qi).invert(); lp.applyQuaternion(qa); const R0 = c.perfil(lp.z), r = Math.hypot(lp.x, lp.y); let hit = 0; nOut.set(0, 0, 0);
    if (Math.abs(lp.z) < c.L / 2 + 4 && r > 1) {
      const iz = clamp(Math.floor((lp.z + c.L / 2) / c.D), 0, c.nz - 1), ang = (Math.atan2(lp.y, lp.x) / 6.28318 + 1) % 1, ia = Math.floor(ang * c.na) % c.na, fa = (ang * c.na % 1) - .5, Rf = R0 * Math.cos(Math.PI / c.na) / Math.cos(fa * 6.28318 / c.na), B = c.th / 2 + NAVE; // faceta plana, não círculo
      let bater = c.tem[iz * c.na + ia] && Math.abs(r - Rf) < B; if (!bater && r < Rf && r > Rf - R0 * .07 - NAVE) for (const z of c.cost) if (Math.abs(lp.z - z) < 5) bater = true;
      if (bater) { const s = r < Rf ? -1 : 1, r1 = Rf + s * (B + .2 + (s < 0 && !c.tem[iz * c.na + ia] ? R0 * .07 : 0)); nOut.set(lp.x / r * s, lp.y / r * s, 0); lp.x *= r1 / r; lp.y *= r1 / r; hit = 1; }
    }
    if (!hit) for (const b of c.blocos) { const x = lp.x - b[0], y = lp.y - b[1], z = lp.z - b[2], ex = b[3] + NAVE - Math.abs(x), ey = b[4] + NAVE - Math.abs(y), ez = b[5] + NAVE - Math.abs(z); if (ex > 0 && ey > 0 && ez > 0) { if (ex < ey && ex < ez) { nOut.set(Math.sign(x) || 1, 0, 0); lp.x += nOut.x * ex; } else if (ey < ez) { nOut.set(0, Math.sign(y) || 1, 0); lp.y += nOut.y * ey; } else { nOut.set(0, 0, Math.sign(z) || 1); lp.z += nOut.z * ez; } hit = 1; break; } }
    if (hit) { pos.copy(lp.applyQuaternion(qi)).add(a4); nOut.applyQuaternion(qi); } return hit;
  }

  // ---------- 1) CEMITÉRIO DE NAVES ----------
  const cem = (() => {
    const g = new THREE.Group(), R = 4200, cs = [], D = [[1150, 118, 1, 5, 0, 0, 0, .4, .2], [760, 82, 2, 4, 1500, 260, -700, 1.2, 1.9], [620, 74, 3, 4, -1250, -330, 620, 2.3, .6], [980, 104, 4, 6, -500, 720, -1900, .3, 2.6], [540, 66, 7, 3, 900, -560, 1700, 1.8, 1.1], [700, 84, 5, 5, 2500, 80, 1300, 2.9, .3]].slice(0, cru ? 4 : lite ? 5 : 6);
    for (const [L, r, sem, furos, x, y, z, rx, ry] of D) { const c = naufragio({ L, R: r, sem, furos, partido: true }); c.m.position.set(x, y, z); c.m.rotation.set(rx, ry, 0); c.eixo = V(Math.sin(sem), Math.cos(sem * 2), Math.sin(sem * 3)).normalize(); c.w = .008 + .006 * (sem % 3); g.add(c.m); cs.push(c); }
    const n = cru ? 90 : lite ? 150 : 320, h = rng(4177), gb = new THREE.BoxGeometry(2, 2, 2), im = new THREE.InstancedMesh(gb, matCasco(0x8a8f98, 0, true), n), gi = new Float32Array(n * 4), det = [];
    gb.setAttribute('aI', new THREE.Float32BufferAttribute(new Float32Array(24 * 3).map((_, i) => i % 3 === 0 ? .55 : 0), 3)); { const uv = gb.attributes.uv; for (let i = 0; i < uv.count * 2; i++) uv.array[i] *= 30; }
    for (let i = 0; i < n; i++) { // pedaços: a maioria perto dos cascos
      const c = cs[Math.floor(h() * cs.length)], q = Math.pow(h(), 1.6), a = V(h() - .5, h() - .5, h() - .5).normalize().multiplyScalar(c.L * (.42 + q * 2.4)).add(c.m.position), s = 1.2 + Math.pow(h(), 3) * 13;
      M4.compose(a, qa.setFromAxisAngle(a1.set(h() - .5, h() - .5, h() - .5).normalize(), h() * 6), a2.set(s, s * (.08 + h() * .3), s * (.5 + h() * .9))); im.setMatrixAt(i, M4); a1.set(h() - .5, h() - .5, h() - .5).normalize(); gi.set([a1.x, a1.y, a1.z, (h() - .5) * .5], i * 4); det.push([a.x, a.y, a.z, s]);
    }
    gb.setAttribute('aG', new THREE.InstancedBufferAttribute(gi, 4)); im.frustumCulled = false; g.add(im);
    if (!cru) for (const [x, y, z, s, c] of [[600, 300, -900, 5200, 0x35507a], [-1300, -500, 900, 4300, 0x5a3b34], [1500, -200, 1300, 3800, 0x2f4a55]]) { const p = sprite(texBrilho([255, 255, 255]), c, s, .11); p.position.set(x, y, z); g.add(p); } // névoa de poeira gelada
    const caixa = new THREE.Mesh(new THREE.OctahedronGeometry(6), new THREE.MeshBasicMaterial({ color: ultra ? new THREE.Color(1.2, 2.2, 2.6) : 0x9ff0ff, fog: false })), br = sprite(texBrilho([120, 225, 255]), 0xffffff, 60, .8); caixa.add(br); cs[0].m.add(caixa); caixa.position.z = cs[0].L * .2; // caixa-preta no meio da nave maior
    const o = novo({ nome: 'Cemitério de Naves', pos: polar(250, 480, -12), R, chegada: 4300, cor: '#a9b8cc', icone: '✕', desc: 'destroços de uma batalha antiga · dá para voar por dentro dos cascos', g, tipo: 'cemiterio' }); o.poco = R; o.freia = R * .95; o.campo = 'campo de destroços'; o.longe = 260; return Object.assign(o, { cs, det, caixa });
  })();

  // ---------- 2) CASULO: esfera inacabada ----------
  const VS = 'varying vec3 vO,vN,vE;void main(){vO=position;vN=normalMatrix*normal;vec4 m=modelViewMatrix*vec4(position,1.);vE=-m.xyz;gl_Position=projectionMatrix*m;}';
  const FS_SOL = P + 'uniform float uT,uRo;uniform vec3 uA,uB;varying vec3 vO,vN,vE;' + RUIDO + `void main(){vec3 N=normalize(vO);float m=max(dot(normalize(vN),normalize(vE)),0.),a=vn(N*9.+uT*.05),b=1.-abs(2.*vn(N*26.+a*2.-uT*.08)-1.),d=vn(N*70.+uT*.2);
vec3 c=mix(uA,uB,smoothstep(.15,1.,a*.5+b*.3+d*.25))*(.55+.75*m);c+=uB*pow(1.-m,4.)*.5;gl_FragColor=vec4(c*${ultra ? '1.9' : '1.05'},1.);}`;
  const cas = (() => {
    const R = 150000, RS = 40000, g = new THREE.Group(), det = cru ? 7 : lite ? 9 : 12, ico = new THREE.IcosahedronGeometry(1, det - 1).attributes.position, tri = [], ps = [], ce = [], h = rng(9091), ruido = (x, y, z) => Math.sin(x * 3.1 + 1.7 * y) + Math.sin(y * 4.3 + z * 2.2 + 1) + Math.sin(z * 3.7 - x * 2.6 + 2);
    for (let i = 0; i < ico.count; i += 3) {
      const A = V().fromBufferAttribute(ico, i), B = V().fromBufferAttribute(ico, i + 1), C = V().fromBufferAttribute(ico, i + 2), m = V().add(A).add(B).add(C).normalize(), v = ruido(m.x, m.y, m.z) - m.y * .9 + (h() - .5) * .9; if (v < -.05) continue; // vãos: a obra parou no meio
      const t = [A, B, C].map(p => V().copy(p).sub(m).multiplyScalar(.955).add(m).normalize()), id = h(); if (V().crossVectors(V().copy(t[1]).sub(t[0]), V().copy(t[2]).sub(t[0])).dot(m) < 0) t.reverse();
      for (let k = 0; k < 3; k++) { ps.push(t[k].x * R, t[k].y * R, t[k].z * R); ce.push(k === 0 ? 1 : 0, k === 1 ? 1 : 0, k === 2 ? 1 : 0, id); } tri.push([m, ...[0, 1, 2].map(k => V().crossVectors(t[k], t[(k + 1) % 3]))]);
    }
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(ps, 3)); geo.setAttribute('aC', new THREE.Float32BufferAttribute(ce, 4));
    const casca = new THREE.Mesh(geo, new THREE.ShaderMaterial({ side: THREE.DoubleSide, fog: false, uniforms: { uT }, vertexShader: 'attribute vec4 aC;varying vec4 vC;varying vec3 vO,vE;void main(){vC=aC;vO=position;vec4 m=modelViewMatrix*vec4(position,1.);vE=-(transpose(mat3(modelViewMatrix))*m.xyz);gl_Position=projectionMatrix*m;}',
      fragmentShader: P + 'uniform float uT;varying vec4 vC;varying vec3 vO,vE;' + RUIDO + `float gr(vec2 p,float s,float px){vec2 f=abs(fract(p/s)-.5)*s;float e=s*.5-max(f.x,f.y);return 1.-smoothstep(s*.012,s*.012+px*1.5,e)*1.;}
void main(){vec3 N=normalize(vO),E=normalize(vE);float d=length(vE),px=d*.0015/max(abs(dot(N,E)),.15),de=step(dot(N,E),0.),b=min(vC.x,min(vC.y,vC.z)),H=${(137000 / det).toFixed(1)},bm=b*H; // bm: metros até a beira da placa · de: vendo o lado de dentro
vec3 T=normalize(cross(N,vec3(.31,.93,.17))),B=cross(N,T);vec2 p=vec2(dot(vO,T),dot(vO,B));p=vC.w*900.+vec2(vC.x-vC.y,vC.z*1.732)*H*.58;
float l1=gr(p,2400.,px)*clamp(1.4-px/500.,0.,1.),l2=gr(p+300.,310.,px)*clamp(1.4-px/60.,0.,1.),l3=gr(p,38.,px)*clamp(1.4-px/8.,0.,1.),q=mix(.5,h3(vec3(floor(p/2400.),vC.w*50.)),clamp(1.4-px/900.,0.,1.)),q2=mix(.5,h3(vec3(floor((p+300.)/310.),vC.w*50.)),clamp(1.4-px/110.,0.,1.)),qp=vC.w;
vec3 m=mix(vec3(.075,.09,.12),vec3(.16,.17,.2),q)*(.75+.5*q2)*(.7+.6*qp);m*=1.-.55*max(l1,max(l2*.7,l3*.5));
float bor=1.-smoothstep(500.,500.+max(px*2.,200.),bm),pul=.55+.45*sin(uT*.8+vC.w*30.),cir=step(.8,q)*l2+l1*.35+(1.-smoothstep(120.,120.+max(px*2.,80.),abs(bm-1500.)));
float jan=step(.93,h3(vec3(floor(p/62.),vC.w*9.)))*step(.3,fract(p.x/62.))*step(.4,fract(p.y/62.))*clamp(2.-px/16.,0.,1.);
vec3 fora=m*.5+vec3(.1,.85,.8)*cir*pul*.55+vec3(.55,1.,.92)*jan*.9+vec3(1.,.55,.18)*bor*.55+m*vec3(1.,.97,.9)*exp(-d/900.)*1.6;
vec3 den=m*vec3(1.9,1.35,.85)*(1.+.5*q2)*1.7+vec3(1.,.62,.25)*(l1*.18+bor*.5)+vec3(1.,.8,.5)*pow(max(dot(reflect(E,N),N),0.),3.)*.1;
gl_FragColor=vec4(mix(fora,den,de)*${ultra ? '1.35' : '1.1'},1.);}` }));
    const sol = new THREE.Mesh(new THREE.SphereGeometry(RS, 48, 32), new THREE.ShaderMaterial({ vertexShader: VS, fragmentShader: FS_SOL, fog: false, uniforms: { uT, uRo: u(0), uA: u(new THREE.Color(1, .5, .14)), uB: u(new THREE.Color(1, .86, .55)) } })), gl = sprite(texBrilho([255, 205, 130]), 0xffffff, RS * 7, .75); g.add(gl, sol, casca); casca.frustumCulled = false;
    const o = novo({ nome: 'Casulo', pos: polar(182, 900, 40), R, chegada: R * 1.9, cor: '#7fe8d8', icone: '⬡', desc: 'esfera alienígena inacabada · as placas têm passagens', g, tipo: 'casulo' }); o.longe = 900; o.freia = R * 1.01; o.quente = p => 1 - (p.distanceTo(o.pos) - RS) / (RS * 1.1);
    return Object.assign(o, { tri, casca, RS, corLuz: [1, .82, .55], luzRef: RS * 60, luzRaio: RS });
  })();
  function baterCasulo(o, pos, ant) { // só passa pelos vãos
    lp.copy(pos).sub(o.pos); const d = lp.length(); if (d < o.RS + 60) { nOut.copy(lp).divideScalar(d || 1); pos.copy(o.pos).addScaledVector(nOut, o.RS + 62); return 1; }
    const d0 = ant.distanceTo(o.pos), B = 16; if (Math.abs(d - o.R) > B && (d - o.R) * (d0 - o.R) > 0) return 0; lp.divideScalar(d); a1.copy(lp).applyQuaternion(qa.copy(o.casca.quaternion).invert());
    for (const t of o.tri) if (t[0].dot(a1) > .9 && t[1].dot(a1) > 0 && t[2].dot(a1) > 0 && t[3].dot(a1) > 0) { const s = d0 < o.R ? -1 : 1; nOut.copy(lp).multiplyScalar(s); pos.copy(o.pos).addScaledVector(lp, o.R + s * (B + 1)); return 1; } return 0;
  }

  // ---------- 3) ESTRELA DEVORADA por um buraco negro (Voraz e Abismo) ----------
  // RS: raio da estrela · DS: distância · livre: ângulo de um mundo em órbita, por onde o rio não passa · frio, quente: cores
  function devora(o, RS, DS, frio, quente, livre) {
    const Rh = o.Rh, g = o.g, TH = Math.PI / 2 - .3;
    const fora = V().copy(o.pos).normalize(), pl = (a, r) => V(Math.cos(a) * r, Math.sin(a) * Math.cos(TH), 0).setY(Math.sin(a) * r * Math.cos(TH)).setZ(Math.sin(a) * r * Math.sin(TH)); let A0 = 0, mel = 9; for (let a = 0; a < 6.28; a += .05) { const k = Math.abs(pl(a, 1).dot(fora)); if (k < mel) { mel = k; A0 = a; } } if (livre !== undefined) { const dl = Math.atan2(Math.sin(livre - A0 - .5), Math.cos(livre - A0 - .5)); if (Math.abs(dl) < 1.3) A0 += Math.PI; } // de quem chega, a estrela fica ao lado
    o.disco.material.uniforms.uBr.value = A0 + 1.5; const cE = pl(A0, DS), sol = new THREE.Mesh(new THREE.SphereGeometry(RS, cru ? 40 : 64, cru ? 28 : 44), new THREE.ShaderMaterial({ fog: false, uniforms: { uT, uRo: u(0), uA: u(frio), uB: u(quente) },
      vertexShader: `varying vec3 vO,vN,vE;void main(){vec3 p=position;float k=max(p.x/${RS.toFixed(1)},0.);p.x+=k*k*k*${(RS * .9).toFixed(1)};p.yz*=1.-.5*k*k*k;vO=position;vN=normalMatrix*normalize(normal-vec3(.3*k*k,0.,0.));vec4 m=modelViewMatrix*vec4(p,1.);vE=-m.xyz;gl_Position=projectionMatrix*m;}`, fragmentShader: FS_SOL })); // gota esticada para o buraco negro
    sol.position.copy(cE); sol.quaternion.setFromUnitVectors(V(1, 0, 0), a1.copy(cE).negate().normalize()); const gl = sprite(texBrilho([255, 160, 70]), 0xffffff, RS * 7, .8); gl.position.copy(cE); g.add(gl, sol);
    // o rio: sai da ponta da gota, atrasa na órbita e enrola até a beira do disco
    const N = cru ? 44 : 90, S = 10, curva = [], raios = []; for (let i = 0; i <= N; i++) { const k = i / N, r = (DS - RS * 1.6) * (1 - k) + Rh * 7 * k; curva.push(pl(A0 + 1.5 * Math.pow(k, 1.4), r)); raios.push(Rh * (.4 * (1 - k) + .62)); }
    const ps = [], cs2 = [], ix = [], nP = pl(0, 1).cross(pl(1.57, 1)).normalize(); for (let i = 0; i <= N; i++) { const tg = V().copy(curva[Math.min(N, i + 1)]).sub(curva[Math.max(0, i - 1)]).normalize(), la = V().crossVectors(tg, nP).normalize(); for (let j = 0; j <= S; j++) { const a = j / S * 6.28318, x = Math.cos(a) * raios[i], y = Math.sin(a) * raios[i] * .5, n = V().addScaledVector(la, Math.cos(a)).addScaledVector(nP, Math.sin(a)); ps.push(curva[i].x + la.x * x + nP.x * y, curva[i].y + la.y * x + nP.y * y, curva[i].z + la.z * x + nP.z * y); cs2.push(n.x, n.y, n.z); if (i < N && j < S) { const p = i * (S + 1) + j; ix.push(p, p + 1, p + S + 1, p + 1, p + S + 2, p + S + 1); } } }
    const geo = new THREE.BufferGeometry(), uv = []; for (let i = 0; i <= N; i++) for (let j = 0; j <= S; j++) uv.push(i / N, j / S); geo.setAttribute('position', new THREE.Float32BufferAttribute(ps, 3)); geo.setAttribute('normal', new THREE.Float32BufferAttribute(cs2, 3)); geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); geo.setIndex(ix);
    const rio = new THREE.Mesh(geo, new THREE.ShaderMaterial({ ...soma, side: THREE.DoubleSide, uniforms: { uT, uA: u(1) }, vertexShader: 'varying vec2 vU;varying vec3 vN,vE,vH;void main(){vU=uv;vN=normalMatrix*normal;vec4 m=modelViewMatrix*vec4(position,1.);vE=-m.xyz;vH=(modelViewMatrix*vec4(0.,0.,0.,1.)).xyz;gl_Position=projectionMatrix*m;}',
      fragmentShader: P + 'uniform float uT,uA;varying vec2 vU;varying vec3 vN,vE,vH;' + RUIDO + `void main(){float k=vU.x,a=vU.y*6.28318,f=abs(dot(normalize(vN),normalize(vE)));vec3 q=vec3(cos(a)*1.6,sin(a)*1.6,k*22.-uT*.55);float n=vn(q),b=1.-abs(2.*vn(q*vec3(2.2,2.2,.8)+n*1.5)-1.),d=1.-abs(2.*vn(q*vec3(5.,5.,1.6)-uT*.2)-1.);
float x=(pow(b,3.)*.8+pow(d,5.)*.6+.22)*pow(f,1.3)*smoothstep(0.,.03,k)*smoothstep(1.,.72,k);vec3 D=normalize(-vE);float t=dot(vH,D);if(length(vE)>t)x*=smoothstep(3.2,6.,length(vH-D*t)/${Rh.toFixed(1)}); /* atrás do buraco negro: quem mostra é a luz curvada do disco */ vec3 c=mix(vec3(1.,.28,.05),vec3(1.,.82,.5),clamp(x*.9+k*.35,0.,1.));gl_FragColor=vec4(c*x*uA*${ultra ? '1.7' : '1.05'},1.);}` })); rio.renderOrder = 3; g.add(rio);
    o.quente = p => { a1.copy(p).sub(o.pos); const d = a1.length(); if (d > DS * 1.6) return 0; let k = 1 - (a2.copy(a1).sub(cE).length() - RS * 1.15) / (RS * .5); for (let i = 0; i <= N; i += 2) k = Math.max(k, 1.5 - a2.copy(a1).sub(curva[i]).length() / raios[i]); return clamp(k, 0, 1); };
    return Object.assign(o, { cE, RSol: RS, rio });
  }
  const vor = (() => {
    const Rh = 60000 * Config.K, o = reg(buracoNegro('Voraz', polar(40, 1350, -70), Rh, 'buraco negro devorando uma estrela · o rio de fogo dá para atravessar com a proteção')); Profundo.abrir(o);
    o.disco.material.uniforms.uGR.value = Rh * .1; o.disco.material.uniforms.uGW.value = .1; // sem a órbita aberta de Miller
    o.chegada = Rh * 27; o.sis.rEst = o.chegada / 3; return devora(o, 230000 * Config.K, Rh * 17, new THREE.Color(1, .38, .06), new THREE.Color(1, .8, .4));
  })();
  const abi = Profundo.porNome.Abismo; devora(abi, abi.Rh * 3.5, abi.Rh * 18, new THREE.Color(.95, .4, .06), new THREE.Color(1, .74, .3), 200 * Math.PI / 180); // um sol amarelo; Mann orbita a 200°
  reg(cem); reg(cas);

  // ---------- 4) BALEIAS DO VAZIO ----------
  let geoB = null;
  function geoBaleia() { // unitária: comprimento 2 em z, cabeça em -z · aF: 1 nas nadadeiras
    if (geoB) return geoB; const nz = cru ? 20 : 34, na = cru ? 10 : 16, ps = [], ns = [], fs = [], ix = [], raio = k => Math.pow(Math.sin(Math.min(1, k * 1.9) * 1.57), .62) * (k < .38 ? 1 : Math.pow(1 - (k - .38) / .62, 1.25) * .94 + .06) * .27;
    for (let i = 0; i <= nz; i++) for (let j = 0; j <= na; j++) { const k = i / nz, a = j / na * 6.28318, r = raio(k), c = Math.cos(a), s = Math.sin(a), y = s * r * (s < 0 ? 1.12 - .2 * k : .86); ps.push(c * r, y, k * 2 - 1); ns.push(c, s, (raio(Math.max(0, k - .02)) - raio(Math.min(1, k + .02))) * 12); fs.push(0); if (i < nz && j < na) { const p = i * (na + 1) + j; ix.push(p, p + 1, p + na + 1, p + 1, p + na + 2, p + na + 1); } }
    const asa = (pts, n, f) => { const b = ps.length / 3; for (const p of pts) { ps.push(...p); ns.push(...n); fs.push(f); } for (let i = 1; i < pts.length - 1; i++) ix.push(b, b + i, b + i + 1); };
    for (const s of [1, -1]) { asa([[.2 * s, -.08, -.48], [.42 * s, -.13, -.4], [.66 * s, -.17, -.2], [.78 * s, -.18, -.02], [.6 * s, -.16, -.08], [.36 * s, -.12, -.16], [.2 * s, -.08, -.2]], [.2 * s, 1, 0], s); asa([[0, 0, .9], [.2 * s, .01, .96], [.42 * s, .02, 1.12], [.5 * s, .02, 1.27], [.28 * s, .01, 1.17], [0, 0, 1.08]], [0, 1, .2], 0); }
    asa([[0, .2, .1], [0, .34, .3], [0, .2, .34], [0, .13, .36]], [1, .2, 0], 0);
    geoB = new THREE.BufferGeometry(); geoB.setAttribute('position', new THREE.Float32BufferAttribute(ps, 3)); geoB.setAttribute('normal', new THREE.Float32BufferAttribute(ns, 3)); geoB.setAttribute('aF', new THREE.Float32BufferAttribute(fs, 1)); geoB.setIndex(ix); return geoB;
  }
  const matBaleia = () => new THREE.ShaderMaterial({ transparent: true, depthWrite: false, fog: false, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor, uniforms: { uT, uF: u(0), uA: u(0), uToq: u(0) },
    vertexShader: `attribute float aF;uniform float uT,uF;varying vec3 vO,vN,vE;void main(){vec3 p=position;float t=uT*.75+uF,k=smoothstep(-.7,1.2,p.z);p.y+=sin(t-p.z*1.7)*.17*k*k*2.-sin(t)*.02;p.x+=sin(t*.31-p.z)*.05*k;if(aF!=0.)p.y+=sin(t*.8+1.)*.45*max(abs(p.x)-.2,0.);vO=position;vN=normalMatrix*normal;vec4 m=modelViewMatrix*vec4(p,1.);vE=-m.xyz;gl_Position=projectionMatrix*m;}`,
    fragmentShader: P + 'uniform float uT,uF,uA,uToq;varying vec3 vO,vN,vE;' + RUIDO + `void main(){vec3 N=normalize(vN);float f=1.-abs(dot(N,normalize(vE))),v=1.-abs(2.*vn(vO*vec3(9.,9.,4.)+uF)-1.),n=vn(vO*5.+uF-uT*.06);
vec3 g=vO*vec3(34.,34.,26.),i=floor(g),q=fract(g)-.5;float h=h3(i+uF),e=step(.86,h)*exp(-dot(q,q)*26.)*(.5+.5*sin(uT*(1.+h*2.)+h*60.)),on=pow(.5+.5*sin(vO.z*5.-uT*1.4+uF),6.);
vec3 az=mix(vec3(.1,.35,.95),vec3(.55,.25,1.),n);vec3 c=az*(pow(f,2.2)*1.15+.1+.2*n)+vec3(.35,.9,1.)*pow(v,9.)*(.25+.9*on)*(1.+uToq*2.)+vec3(.8,1.,1.)*e*1.3*(1.+uToq)+vec3(1.,.5,.75)*exp(-dot(vO-vec3(0.,-.03,-.42),vO-vec3(0.,-.03,-.42))*60.)*(.35+.35*pow(.5+.5*sin(uT*1.1+uF),8.)); // borda, veias, estrelas por dentro e o coração
gl_FragColor=vec4(c*uA*${ultra ? '1.45' : '1.05'},uA*(.28+.3*f));}` });
  const bal = { l: [], t: 22, vida: 0, canto: 0, g: new THREE.Group(), c: V(), rumo: V(), tocou: false }; bal.g.visible = false; scene.add(bal.g);
  function chamarBaleias(s) {
    const n = cru ? 3 : 5; if (!bal.l.length) for (let i = 0; i < n; i++) { const m = new THREE.Mesh(geoBaleia(), matBaleia()); m.frustumCulled = false; m.renderOrder = 5; m.material.uniforms.uF.value = i * 2.1; bal.g.add(m); bal.l.push({ m, k: i === 1 ? .34 : .75 + (i * .37 % .5), o: V() }); }
    a1.set(rnd(-1, 1), rnd(-.5, .5), rnd(-1, 1)); a1.addScaledVector(s.nose, -a1.dot(s.nose)).normalize(); bal.c.copy(s.pos).addScaledVector(s.nose, 1900).addScaledVector(a1, 750); bal.rumo.copy(a1).multiplyScalar(-.75).addScaledVector(s.nose, .55).normalize(); // vêm de lado e passam na frente
    bal.l.forEach((b, i) => b.o.set(rnd(-1, 1), rnd(-.6, .6), rnd(-1, 1)).normalize().multiplyScalar(i ? i === 1 ? 210 : 420 + i * 130 : 0)); bal.vida = 150; bal.canto = 2; bal.tocou = false; bal.g.visible = true;
  }
  function baleias(dt, s) {
    if (!bal.vida) {
      if (s.hiper || !s.livre || s.cena) return; const p = Profundo.estado.perto, neb = p && p.mats && p.d < p.R || p && p.shell && p.d < p.R * 1.2; if ((bal.t -= dt * (neb ? 1 : Cosmos.noSolar() ? 0 : .08)) <= 0) { bal.t = rnd(200, 380); chamarBaleias(s); } return; // no vazio também acontece, mas é bem raro
    }
    bal.vida = Math.max(0, bal.vida - dt); const d = bal.c.distanceTo(s.pos); if (d > 26000 || !bal.vida || s.cena) { bal.vida = 0; bal.g.visible = false; return; }
    a1.set(Math.sin(s.ts * .05), Math.sin(s.ts * .083) * .5, Math.cos(s.ts * .05)); bal.rumo.addScaledVector(a1, dt * .012).normalize(); bal.c.addScaledVector(bal.rumo, 34 * dt); const A = suave(0, 6, bal.vida) * suave(150, 143, bal.vida);
    let perto = 1e9; for (const b of bal.l) { const m = b.m, L = 300 * b.k; m.position.copy(bal.c).add(b.o); m.position.y += Math.sin(s.ts * .13 + b.k * 9) * 40; m.scale.setScalar(L); a2.set(0, 0, 0); M4.lookAt(a2, a3.copy(bal.rumo), a1.set(0, 1, 0)); m.quaternion.setFromRotationMatrix(M4); const U = m.material.uniforms; U.uA.value = A; const dd = m.position.distanceTo(s.pos) - L * .5; U.uToq.value += ((dd < 60 ? 1 : 0) - U.uToq.value) * Math.min(1, dt * 2); perto = Math.min(perto, dd); }
    if (perto < 60 && !bal.tocou) { bal.tocou = true; s.vibra([30, 60, 90]); bal.canto = 0; }
    if ((bal.canto -= dt) <= 0) { bal.canto = rnd(5, 11); AudioFX.baleiaEspaco && AudioFX.baleiaEspaco(clamp(1.1 - perto / 5000, .12, 1)); }
  }

  // ---------- 5) ENCONTROS NA DOBRA ----------
  const enc = { t: 60 + Math.random() * 60, saco: [], a: null }, S = { rompe: false, trava: 0, mul: 1 };
  const forma = { cruz: null, soco: null, fenda: null };
  function criarCruzador() { const c = naufragio({ L: 9000, R: 620, sem: 4, furos: 0, viva: true }); c.luz.material.uniforms.uE.value = 420; const mot = luzes([V(620 * 1.3, 0, 4620), V(-620 * 1.3, 0, 4620), V(0, -620 * 1.3, 4620)], 1500, 2); c.m.add(mot); c.m.visible = false; c.m.frustumCulled = false; scene.add(c.m); return c; }
  function criarSocorro() { const c = naufragio({ L: 230, R: 30, sem: 9, furos: 2, partido: true }); c.eixo = V(.3, 1, .2).normalize(); c.w = .05; c.m.visible = false; scene.add(c.m); const caps = new THREE.Mesh(new THREE.SphereGeometry(4, 16, 12), new THREE.MeshBasicMaterial({ color: 0xffa040, fog: false })), sinal = luzes([V(0, 0, 0)], 26, 0); caps.add(sinal, sprite(texBrilho([255, 150, 60]), 0xffffff, 46, .7)); caps.visible = false; scene.add(caps); c.caps = caps; return c; }
  function criarFenda() { const m = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ ...soma, side: THREE.DoubleSide, uniforms: { uT, uA: u(0) }, vertexShader: 'varying vec2 vU;void main(){vU=position.xy;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: P + 'uniform float uT,uA;varying vec2 vU;' + RUIDO + `void main(){vec2 p=vU;p.x+=(vn(vec3(p.y*2.5,uT*.4,1.))-.5)*.35+(vn(vec3(p.y*9.,uT*.9,4.))-.5)*.1;float a=max(1.-vU.y*vU.y,0.),w=.17*a*a+.001,x=abs(p.x)/w,r=length(vU);if(r>1.)discard;float de=smoothstep(1.,.75,x);vec3 d=vec3(vU*4.,uT*.25);float n=vn(d+vn(d*2.)*1.5),s=step(.985,h3(floor(vec3(vU*46.,3.))))*1.5;
vec3 c=(mix(vec3(.05,.5,.75),vec3(.9,.25,.8),n)*pow(n,1.6)*1.6+s)*de+vec3(.7,.95,1.)*(exp(-abs(x-1.)*5.)*1.4*a+exp(-abs(p.x)*9.)*.4*a*a);c+=vec3(.5,.7,1.)*pow(1.-abs(2.*vn(vec3(vU*5.,uT*2.))-1.),14.)*exp(-r*2.2)*.8;gl_FragColor=vec4(c*uA*(1.-smoothstep(.7,1.,r))*${ultra ? '1.8' : '1.1'},1.);}` })); m.scale.set(170, 230, 1); m.visible = false; m.renderOrder = 6; scene.add(m); return m; }
  let pronto = false; const vivas = { c: null, f: null }; // o que ficou no espaço depois da dobra
  function montar() { if (pronto) return; pronto = true; forma.cruz = criarCruzador(); forma.soco = criarSocorro(); forma.fenda = criarFenda(); forma.cruz.m.visible = forma.soco.m.visible = forma.soco.caps.visible = forma.fenda.visible = true; try { Cena.ren.compile(scene, cam); } catch (_) {} forma.cruz.m.visible = forma.soco.m.visible = forma.soco.caps.visible = forma.fenda.visible = false; } // compila na entrada da dobra: o encontro não dá tranco
  function comecar(tipo, s) { montar(); const a = enc.a = { tipo, t: 0, d: V().copy(s.nose), l: V() }; a.l.crossVectors(s.nose, a1.set(0, 1, 0)).normalize(); if (a.l.lengthSq() < .5) a.l.set(1, 0, 0); if (Math.random() < .5) a.l.negate(); a.c = V().crossVectors(a.l, a.d).normalize(); if (a.c.y < 0) a.c.negate();
    if (tipo === 'socorro') { Boosts.mostrar('sinal de socorro · saia da dobra para atender'); AudioFX.armaBip && AudioFX.armaBip(.3); } if (tipo === 'cruzador') { AudioFX.passagemGigante && AudioFX.passagemGigante(); s.vibra([40, 60, 90, 60, 200, 60, 90]); } }
  function encontros(dt, s) {
    S.rompe = false; S.trava = Math.max(0, S.trava - dt); const a = enc.a;
    if (s.hiper && !pronto) montar();
    if (s.hiper && s.speed > Config.cLuz && !a && !s.cena && !Cosmos.noSolar()) { if ((enc.t -= dt) <= 0) { enc.t = rnd(200, 420); if (!enc.saco.length) enc.saco = ['cruzador', 'socorro', 'anomalia'].sort(() => Math.random() - .5); comecar(enc.saco.pop(), s); } }
    if (a) { a.t += dt; const m = forma.cruz.m;
      if (a.tipo === 'cruzador') { const k = a.t / 7; if (k > 1 || s.cena) { m.visible = false; enc.a = null; } else { m.visible = true; a.o = (a.o || V()).set(0, 0, 0).addScaledVector(a.d, 11000 - 13000 * k * k - 1500 * k).addScaledVector(a.l, -8200 + 15000 * k).addScaledVector(a.c, 1500); m.position.copy(s.pos).add(a.o); a1.copy(a.l).addScaledVector(a.d, -.55).normalize(); m.quaternion.setFromUnitVectors(a2.set(0, 0, -1), a1); } }
      else if (a.tipo === 'socorro') { const c = forma.soco; if (!s.hiper && !s.cena) { c.m.visible = c.caps.visible = true; c.m.position.copy(s.pos).addScaledVector(s.nose, 950).addScaledVector(a.c, 40); a1.copy(a.l).multiplyScalar(95).addScaledVector(a.c, -30); c.caps.position.copy(c.m.position).add(a1); vivas.c = c; enc.a = null; Boosts.mostrar('nave à deriva · recolha a cápsula'); } else if (a.t > 12 || s.cena) enc.a = null; else if (Math.floor(a.t * 1.4) !== a.b) { a.b = Math.floor(a.t * 1.4); AudioFX.armaBip && AudioFX.armaBip(a.b % 3 ? .1 : .5); } }
      else { if (!s.hiper || s.cena) enc.a = null; else if (a.t > 1.6) { S.rompe = true; S.trava = 7; enc.a = null; forma.fenda.material.uniforms.uA.value = 0; vivas.f = { m: forma.fenda, t: 0, ant: 1e9, n: null, fim: 0 }; s.flash(.9); s.vibra([90, 40, 200]); AudioFX.cosmico('tempestade'); Boosts.mostrar('anomalia · a bolha se rompeu'); } else if (Math.random() < dt * 9) { s.tremer(.25 + a.t * .25); AudioFX.cosmico('flash'); } }
    }
    const c = vivas.c; if (c) { const d = c.caps.position.distanceTo(s.pos); c.caps.rotation.y += dt; if (c.caps.visible && d < 42) { c.caps.visible = false; Faiscas.estouro(c.caps.position, 40, .1, 26); s.bonus('tripulação resgatada · +25', 25); s.vibra([30, 30, 60]); } if (d > 15000 || s.cena) { vivas.c = null; c.m.visible = c.caps.visible = false; } }
    const f = vivas.f; if (f && !f.n) { if (!s.hiper) { f.n = V().copy(s.nose); f.m.visible = true; f.m.position.copy(s.pos).addScaledVector(s.nose, 1100); f.m.quaternion.copy(s.q); } } // só depois de a bolha parar: em dobra a nave anda milhões por quadro
    else if (f) { f.t += dt; const U = f.m.material.uniforms, d = f.m.position.distanceTo(s.pos), lado = a1.copy(s.pos).sub(f.m.position).dot(f.n); if (!f.fim && f.ant < 0 && lado >= 0 && f.ant > -400 && d < 190) { f.fim = f.t; s.flash(.8); s.bonus('atravessou a anomalia · +15', 15); AudioFX.wormhole && AudioFX.wormhole('sai'); s.vibra([60, 30, 120]); } f.ant = lado; U.uA.value = suave(0, 1.5, f.t) * (f.fim ? 1 - suave(0, 1.6, f.t - f.fim) : 1); if (f.fim && f.t - f.fim > 1.7 || d > 9000 || s.cena) { f.m.visible = false; vivas.f = null; } }
  }

  // ---------- por quadro ----------
  let cd = 0, raioT = 4, raioV = 0;
  function reagir(s, f = 1) { // encostou: a proa escorrega pela chapa, perde velocidade e solta faíscas
    const k = -s.nose.dot(nOut); if (k > 0) { a1.copy(s.nose).addScaledVector(nOut, k * 1.12).normalize(); qa.setFromUnitVectors(s.nose, a1); qb.identity().slerp(qa, Math.min(1, s.dt * 9 + (k > .5 ? .25 : 0))); s.q.premultiply(qb).normalize(); s.nose.set(0, 0, -1).applyQuaternion(s.q); }
    if (cd <= 0 && k > .06) { cd = .35; const v = clamp(s.speed / 320, .15, 1) * (.35 + k); S.mul = 1 - .35 * Math.min(1, k * 1.6); s.tremer(v * .7 * f); s.vibra(20 + 40 * v); Faiscas.estouro(a2.copy(s.pos).addScaledVector(nOut, -5), Math.round(8 + 22 * v), .08, 16); AudioFX.pancada && AudioFX.pancada(v); }
  }
  function atualizar(s) {
    uT.value = s.ts % 5000; S.mul = 1; cd -= s.dt; const vis = s.vis > .03;
    for (const o of [cem, cas]) if (o.d > o.R * o.longe) o.g.visible = false;
    if (cas.g.visible) cas.casca.rotation.y += s.dt * .0004; vor.rio.material.uniforms.uA.value = abi.rio.material.uniforms.uA.value = s.vis;
    if (cem.g.visible && vis && cem.d < cem.R * 6) {
      for (const c of cem.cs) c.m.rotateOnWorldAxis(c.eixo, c.w * s.dt); cem.caixa.rotation.y += s.dt; { const px = Cena.ren.domElement.height / (2 * Math.tan(cam.fov * Math.PI / 360)); for (const c of cem.cs) c.luz.material.uniforms.uPx.value = px; }
      if ((raioT -= s.dt) <= 0) { raioT = rnd(1.5, 6); raioV = .5; const c = cem.cs[0], a = rnd(0, 6.28); uFa.value.set(Math.cos(a) * c.R * .8, Math.sin(a) * c.R * .8, rnd(-.4, .4) * c.L); if (s.pos.distanceTo(a1.copy(cem.pos).add(c.m.position)) < 700) AudioFX.cosmico && AudioFX.cosmico('meteoro'); } // curto-circuito num casco
      raioV = Math.max(0, raioV - s.dt); uFk.value = raioV > 0 && Math.sin(s.ts * 90) > -.2 ? raioV * 3 : 0;
      if (!s.hiper && !s.cena) { let h = 0; for (const c of cem.cs) if (baterCasco(c, cem.pos, s.pos)) { reagir(s); h = 1; }
        if (!h && cd <= 0) { lp.copy(s.pos).sub(cem.pos); for (const d of cem.det) { const r = d[3] * .9 + 5, x = lp.x - d[0], y = lp.y - d[1], z = lp.z - d[2]; if (x * x + y * y + z * z < r * r) { nOut.set(x, y, z).normalize(); reagir(s, .6); break; } } }
        if (cem.caixa.visible && cem.caixa.getWorldPosition(a1).distanceTo(s.pos) < 26) { cem.caixa.visible = false; Faiscas.estouro(a1, 50, .5, 26); s.bonus('caixa-preta recuperada · +20', 20); s.vibra([30, 30, 60]); } }
    }
    if (!s.hiper && !s.cena) {
      if (cas.d < cas.R * 1.2 && baterCasulo(cas, s.pos, s.prev)) reagir(s);
      for (const vor of [Maravilhas.vor, abi]) if (vor.d < vor.R * 30) { a1.copy(vor.pos).add(vor.cE); const d = a1.distanceTo(s.pos), m = vor.RSol * 1.06; if (d < m) { nOut.copy(s.pos).sub(a1).divideScalar(d); s.pos.copy(a1).addScaledVector(nOut, m); reagir(s); } }
      if (vivas.c) { const c = vivas.c; c.m.rotateOnWorldAxis(c.eixo, c.w * s.dt); if (baterCasco(c, a3.set(0, 0, 0), s.pos)) reagir(s); }
    }
    if (s.started) { baleias(s.dt, s); encontros(s.dt, s); }
    if (s.hiper && !s.cena && cas.d < cas.R * 1.3 && s.started && baterCasulo(cas, s.pos, s.prev)) { S.rompe = true; reagir(s); } // bolha contra uma placa
    S.seg = S.trava > 0 || cem.d < cem.poco * 1.03; return S; // seg: segura a dobra (entre destroços ou logo depois da anomalia)
  }
  const ancorar = pos => { const a = enc.a; if (a && a.o) forma.cruz.m.position.copy(pos).add(a.o); }; // depois que a nave andou no quadro
  return { atualizar, ancorar, cem, cas, vor, bal, enc, vivas, forcar: (t, s) => t === 'baleias' ? chamarBaleias(s) : (enc.a = null, enc.saco.push(t), enc.t = 0) };
})();
