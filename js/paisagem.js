'use strict';
/* ============================================================
   MÓDULO: Paisagem — florestas, rochas e CIDADES na Terra, só perto da nave
   · posições fixas no planeta (grade de "faces de cubo" com sorteio por célula): voltar ao mesmo lugar mostra o mesmo lugar;
   · tudo segue o chão desenhado: a árvore pega a cor do bioma do chão embaixo dela (floresta tropical, temperada, taiga,
     savana) e não nasce onde o chão é praia, rio, lago, encosta de pedra, neve ou cidade;
   · cidades (o mesmo campo que pinta o chão de cinza) ganham prédios com janelas que acendem à noite;
   · 4 malhas instanciadas (4 chamadas de desenho) com a MESMA luz e a MESMA bruma do chão (não "descolam" do terreno).
   ============================================================ */
const Paisagem = (() => {
  const { scene } = Cena, lite = Cena.lite;
  const U = Cena.ultra; // ultra: árvores, rochas e prédios até mais longe (menos coisas "surgindo" no horizonte)
  const RAIO = lite ? 950 : U ? 2300 : 1500, CEL = lite ? 44 : 34, MAXI = lite ? 1400 : U ? 8000 : 3800, MAXR = lite ? 260 : U ? 1500 : 700, MAXB = lite ? 500 : U ? 3200 : 1500;
  const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);

  // geometria low-poly com "parte" por vértice (0 tronco, 1 copa) — tudo numa malha só por tipo
  function junta(partes) {
    const pos = [], nor = [], pt = [];
    for (const [geo, k] of partes) {
      const g = geo.index ? geo.toNonIndexed() : geo; g.computeVertexNormals();
      pos.push(...g.attributes.position.array); nor.push(...g.attributes.normal.array);
      for (let i = 0; i < g.attributes.position.count; i++) pt.push(k);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
    g.setAttribute('aParte', new THREE.Float32BufferAttribute(pt, 1));
    return g;
  }
  const tronco = (r, h) => { const g = new THREE.CylinderGeometry(r * .7, r, h, 5); g.translate(0, h / 2, 0); return g; };
  const cone = (r, h, y) => { const g = new THREE.ConeGeometry(r, h, 7); g.translate(0, y + h / 2, 0); return g; };
  const bola = (r, y, sx = 1, sy = 1) => { const g = new THREE.IcosahedronGeometry(r, 0); g.scale(sx, sy, sx); g.translate(0, y, 0); return g; };
  const gPinho = junta([[tronco(.35, 3), 0], [cone(2.6, 5.5, 2), 1], [cone(2, 4.5, 5), 1], [cone(1.3, 3.6, 8), 1]]);
  const gCopa = junta([[tronco(.45, 4.2), 0], [bola(3.1, 6.2, 1, .85), 1], [bola(2, 7.8, 1, .8), 1]]);
  const gPedra = (() => { const g = new THREE.DodecahedronGeometry(1.6, 0); const p = g.attributes.position;
    for (let i = 0; i < p.count; i++) p.setXYZ(i, p.getX(i) * (1 + .25 * Math.sin(i * 1.7)), p.getY(i) * .62, p.getZ(i) * (1 + .2 * Math.cos(i * 2.3)));
    g.translate(0, .45, 0); return junta([[g, 1]]); })();
  // prédio: caixa unitária com a base no chão (enterrada um pouco para não flutuar em terreno inclinado)
  const gPredio = (() => { const g = new THREE.BoxGeometry(1, 1, 1); g.translate(0, .5, 0); return junta([[g, 1]]); })();

  // Luz igual à do chão (Planetas): difusa suave pelo Sol real, ambiente azulado do céu à noite, mesma bruma e o mesmo
  // "sumir na bruma rente ao horizonte". A normal da árvore é puxada para o "para cima" do chão: a copa acende junto com o terreno.
  const LUZ = `vec3 L=normalize(uSol),up=normalize(vW-uCen),V=normalize(cameraPosition-vW);
float nlc=dot(up,L),dia=smoothstep(-.12,.2,nlc),night=1.-dia;
vec3 Nl=normalize(N*.55+up*.75);float nl=dot(Nl,L),dif=clamp((nl+.08)/1.08,0.,1.);dif=mix(dif,smoothstep(0.,1.,dif),.35)*smoothstep(-.15,.1,nlc);
vec3 c=col*(dif*1.12+.035)+col*vec3(.1,.19,.29)*night;`;
  const BRUMA = `float dist=length(cameraPosition-vW),hz=clamp(1.-exp(-dist*uHazeK),0.,1.);
hz=max(hz,pow(1.-max(dot(up,V),0.),4.)*clamp(uHazeK*16000.,0.,1.)*.85);c=mix(c,uHaze${U ? '+vec3(1.,.7,.38)*pow(max(dot(-V,L),0.),7.)*.32*smoothstep(-.15,.15,nlc)' : ''},hz);`;
  const uni = () => ({ uSol: Planetas.uSol, uHaze: Planetas.uHaze, uHazeK: Planetas.uHazeK, uCen: { value: V() } });
  const VS = `attribute float aParte;attribute vec3 aCor;varying vec3 vN,vW,vC,vL,vNo;varying float vP,vS;
void main(){vec4 w=modelMatrix*instanceMatrix*vec4(position,1.);vW=w.xyz;vN=normalize(mat3(modelMatrix*instanceMatrix)*normal);vC=aCor;vP=aParte;
vL=position*vec3(length(instanceMatrix[0].xyz),length(instanceMatrix[1].xyz),length(instanceMatrix[2].xyz));vNo=normal;vS=fract(instanceMatrix[3].x*.137+instanceMatrix[3].z*.071);
gl_Position=projectionMatrix*viewMatrix*w;}`;
  const mat = new THREE.ShaderMaterial({ uniforms: Object.assign(uni(), { uTr: { value: new THREE.Color(.24, .17, .11) } }), vertexShader: VS,
    fragmentShader: `precision highp float;uniform vec3 uSol,uHaze,uCen,uTr;uniform float uHazeK;varying vec3 vN,vW,vC,vL,vNo;varying float vP,vS;
void main(){vec3 N=normalize(vN),col=mix(uTr,vC,step(.5,vP));
${LUZ}
c+=col*.1*dia*max(dot(N,up),0.); // céu iluminando o topo da copa
${BRUMA}gl_FragColor=vec4(c,1.);}` });
  // Prédios: fachada com andares e janelas (coordenadas locais em u). De dia, vidro escuro que reflete o céu;
  // à noite, cerca de metade das janelas acende (amarelo quente / branco frio), sorteadas por janela e por prédio.
  const matP = new THREE.ShaderMaterial({ uniforms: uni(), vertexShader: VS,
    fragmentShader: `precision highp float;uniform vec3 uSol,uHaze,uCen;uniform float uHazeK;varying vec3 vN,vW,vC,vL,vNo;varying float vP,vS;
float hs(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);} // hash estável (o de seno chuviscava nas janelas)
void main(){vec3 N=normalize(vN),col=vC;vec3 nF=floor(vNo+.5);float sd=fract(vS*.6180339)*97.;
vec2 f=abs(vNo.x)>.5?vL.zy:vL.xy;float lado=1.-step(.5,abs(vNo.y));
vec2 cel=vec2(f.x/2.4,(f.y-1.2)/3.),id=floor(cel),fr=fract(cel);
float jan=lado*step(.18,fr.x)*step(fr.x,.82)*step(.25,fr.y)*step(fr.y,.8)*step(0.,cel.y);
${LUZ}
c=mix(c,mix(vec3(.12,.16,.22),vec3(.35,.45,.55)*(dif+.15),.5*dia),jan*.85); // vidro
float aceso=step(.5,hs(id+vec2(sd,abs(nF.z)*7.+nF.x*3.+sd*.37)))*jan;
c+=aceso*mix(vec3(1.,.78,.42),vec3(.8,.9,1.),step(.75,hs(id.yx+sd*1.3+5.)))*1.25*smoothstep(.15,.85,night);
${BRUMA}gl_FragColor=vec4(c,1.);}` });
  function malha(geo, n, m0) {
    const m = new THREE.InstancedMesh(geo, m0 || mat, n);
    m.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    const cor = new THREE.InstancedBufferAttribute(new Float32Array(n * 3), 3); cor.setUsage(THREE.DynamicDrawUsage);
    geo.setAttribute('aCor', cor); m.count = 0; m.frustumCulled = false; scene.add(m); return { m, cor, n, k: 0, sm: new Float32Array(n * 16), sc: new Float32Array(n * 3) };
  }
  const pinhos = malha(gPinho, MAXI), copas = malha(gCopa, MAXI), pedras = malha(gPedra, MAXR), predios = malha(gPredio, MAXB, matP);
  const todas = [pinhos, copas, pedras, predios];

  // sorteio determinístico por célula
  const hsh = (a, b, c, s) => { let n = Math.imul(a | 0, 374761393) + Math.imul(b | 0, 668265263) + Math.imul(c | 0, 1274126177) + Math.imul(s, 362437) | 0; n = Math.imul(n ^ (n >>> 13), 1274126177); return ((n ^ (n >>> 16)) >>> 0) / 4294967296; };
  const o3 = new THREE.Object3D(), up = V(), qa = new THREE.Quaternion(), qy = new THREE.Quaternion(), Y = V(0, 1, 0), tc = new THREE.Color();
  const centro = V(1e9, 0, 0), cLocal = V(), tmp = V(), ta = V(), tb = V();
  let R = 1, CEN = V();

  // cor do chão (a mesma conta do shader da Terra, sem o ruído fino): a copa é um tom mais escuro dela
  const sst = (a, b, x) => { const t = Utils.clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
  const mixC = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
  const TROP = [.12, .4, .14], TEMP = [.3, .54, .2], TAI = [.15, .32, .2], TUN = [.5, .5, .4], SAV = [.64, .6, .3], DES = [.88, .73, .46];
  function corChao(lat, u) {
    let verde = mixC(TROP, TEMP, sst(.12, .42, lat)); verde = mixC(verde, TAI, sst(.5, .64, lat)); verde = mixC(verde, TUN, sst(.66, .78, lat));
    let arido = mixC(DES, SAV, sst(.32, .52, lat)); arido = mixC(arido, TUN, sst(.6, .74, lat));
    return mixC(verde, arido, sst(.45, .72, u));
  }
  // inclinação do chão DESENHADO (mesma conta da rocha no shader): 1 - cos do ângulo entre a normal e o "para cima"
  function inclinacao(nx, ny, nz) {
    up.set(nx, ny, nz); ta.set(ny, -nx, 0); if (ta.lengthSq() < 1e-6) ta.set(0, nz, -ny); ta.normalize(); tb.crossVectors(up, ta);
    const e = 10 / R, h0 = Planetas.alturaMalha(nx, ny, nz);
    const ha = Planetas.alturaMalha(nx + ta.x * e, ny + ta.y * e, nz + ta.z * e) - h0, hb = Planetas.alturaMalha(nx + tb.x * e, ny + tb.y * e, nz + tb.z * e) - h0;
    return 1 - 1 / Math.sqrt(1 + (ha * ha + hb * hb) / 100);
  }

  function poe(g, x, y, z, sx, sy, sz, yaw, r, gg, b, afunda) {
    if (g.k >= g.n) return;
    up.set(x, y, z); qa.setFromUnitVectors(Y, up); qy.setFromAxisAngle(Y, yaw); qa.multiply(qy);
    const h = R + Planetas.alturaMalha(x, y, z) - afunda;
    o3.position.set(CEN.x + x * h, CEN.y + y * h, CEN.z + z * h); o3.quaternion.copy(qa); o3.scale.set(sx, sy, sz); o3.updateMatrix();
    o3.matrix.toArray(g.sm, g.k * 16); g.sc[g.k * 3] = r; g.sc[g.k * 3 + 1] = gg; g.sc[g.k * 3 + 2] = b; g.k++; // grava no rascunho: só vai para a malha visível no fim
  }
  const CORES_P = [[.62, .6, .57], [.72, .68, .6], [.48, .5, .53], [.55, .58, .62], [.78, .74, .66], [.4, .42, .46]];
  function cidade(i, j, s0, nx, ny, nz, cid) { // um quarteirão: até 4 prédios, mais altos no miolo da cidade
    const q = CEL / 2;
    for (let a = 0; a < 2; a++) for (let b = 0; b < 2; b++) {
      const k = a * 2 + b, hr = hsh(i, j, s0, 20 + k);
      if (hr > .35 + cid * .6) continue; // borda da cidade: mais espaçada
      // desloca dentro do quarteirão no plano tangente
      up.set(nx, ny, nz); ta.set(ny, -nx, 0); if (ta.lengthSq() < 1e-6) ta.set(0, nz, -ny); ta.normalize(); tb.crossVectors(up, ta);
      const ox = (a - .5) * q + (hsh(i, j, s0, 30 + k) - .5) * 3, oy = (b - .5) * q + (hsh(i, j, s0, 40 + k) - .5) * 3;
      tmp.set(nx, ny, nz).addScaledVector(ta, ox / R).addScaledVector(tb, oy / R).normalize();
      const w = 6 + hsh(i, j, s0, 50 + k) * 7, d = 6 + hsh(i, j, s0, 60 + k) * 7, alto = 5 + Math.pow(hsh(i, j, s0, 70 + k), 2.2) * (10 + cid * 70);
      const cc = CORES_P[(hsh(i, j, s0, 80 + k) * CORES_P.length) | 0];
      poe(predios, tmp.x, tmp.y, tmp.z, w, alto, d, ((hsh(i, j, s0, 90) * 4) | 0) * 1.5708 + .3, cc[0], cc[1], cc[2], 1.5);
    }
  }
  function* gerar(cx, cy, cz) { // (cx,cy,cz): ponto da superfície (relativo ao centro da Terra) sob a câmera
    for (const g of todas) g.k = 0;
    const eixos = [[0, 1, 2], [1, 2, 0], [2, 0, 1]], c = [cx, cy, cz], lim = R / Math.sqrt(3) - RAIO;
    for (const [ia, ib, ic] of eixos) for (const sg of [1, -1]) {
      if (sg * c[ia] < lim) continue; // esta face do cubo não encosta na região
      const b0 = Math.floor((c[ib] - RAIO) / CEL), b1 = Math.ceil((c[ib] + RAIO) / CEL), c0 = Math.floor((c[ic] - RAIO) / CEL), c1 = Math.ceil((c[ic] + RAIO) / CEL);
      for (let i = b0; i <= b1; i++) for (let j = c0; j <= c1; j++) {
        if (performance.now() > prazo) { yield; prazo = performance.now() + BUD; } // devolve o quadro: a geração é feita em fatias de ~1,5 ms
        const s0 = (ia * 2 + (sg > 0 ? 0 : 1)) * 7919, h1 = hsh(i, j, s0, 1);
        const pb = (i + .1 + .8 * h1) * CEL, pc = (j + .1 + .8 * hsh(i, j, s0, 2)) * CEL, r2 = R * R - pb * pb - pc * pc;
        if (r2 <= 0) continue;
        const pa = sg * Math.sqrt(r2);
        if (Math.abs(pa) < Math.abs(pb) || Math.abs(pa) < Math.abs(pc)) continue; // o ponto pertence a outra face
        const p = [0, 0, 0]; p[ia] = pa; p[ib] = pb; p[ic] = pc;
        const dx = p[0] - cx, dy = p[1] - cy, dz = p[2] - cz; if (dx * dx + dy * dy + dz * dz > RAIO * RAIO) continue;
        const nx = p[0] / R, ny = p[1] / R, nz = p[2] / R, cp = Planetas.campoTerra(nx, ny, nz);
        if (cp.v <= .09 || cp.lago > -.03 || cp.rio < .07) continue; // mar, praia, lago, rio (com margem)
        if (cp.cid > .3) { cidade(i, j, s0, nx, ny, nz, cp.cid); continue; } // cidade: prédios, nada de floresta
        const hN = cp.v, lat = Math.abs(ny), seco = cp.u, sorte = hsh(i, j, s0, 3), yaw = hsh(i, j, s0, 4) * 6.283;
        const incl = inclinacao(nx, ny, nz);
        const rocha = Math.max(sst(.07, .17, incl), sst(.36, .56, hN)), neve = sst(.6, .72, hN - incl * .9);
        if (neve > .3) continue;
        if (sorte < rocha * .3 + sst(.55, .8, seco) * .05) { const v = .38 + hsh(i, j, s0, 5) * .2, e = .8 + hsh(i, j, s0, 6) * 2.6; poe(pedras, nx, ny, nz, e, e, e, yaw, v * 1.02, v, v * .95, .6 * e); continue; }
        if (rocha > .35 || cp.cid > .08) continue; // encosta de pedra e subúrbio: sem árvore
        // densidade da floresta: manchas grandes + clareiras; menos no seco, nada no gelo e no alto da montanha
        const mancha = Utils.vn(nx * 61 + ny * 17 + 40, nz * 61 - ny * 23 + 9);
        const dens = (.25 + .85 * mancha) * (1 - sst(.45, .72, seco) * .9) * (1 - sst(.3, .42, hN)) * (1 - sst(.68, .78, lat));
        if (sorte > dens) continue;
        const e = .9 + hsh(i, j, s0, 7) * 1.3, var1 = hsh(i, j, s0, 8), alt = e * (.85 + .3 * hsh(i, j, s0, 9)), ch = corChao(lat, seco);
        if (lat > .5 || hN > .26 || (lat > .35 && var1 < .5)) { // conífera: verde-escuro azulado do mesmo bioma
          const k = .5 + var1 * .18; poe(pinhos, nx, ny, nz, e, alt, e, yaw, ch[0] * k * .8, ch[1] * k, ch[2] * k * 1.05, .6 * e);
        } else { // folhosa: o verde do chão, mais escuro e saturado (na savana, árvore baixa e esparsa)
          const k = .62 + var1 * .22, sv = seco > .55 ? .6 : 1; poe(copas, nx, ny, nz, e * sv, alt * sv, e * sv, yaw, ch[0] * k * .85, ch[1] * k, ch[2] * k * .8, .6 * e);
        }
      }
    }
    for (const g of todas) { g.m.instanceMatrix.array.set(g.sm.subarray(0, g.k * 16)); g.cor.array.set(g.sc.subarray(0, g.k * 3)); g.m.count = g.k; g.m.instanceMatrix.needsUpdate = true; g.cor.needsUpdate = true; }
  }
  const BUD = 1.5; let prazo = 0, tarefa = null;
  let ativo = false;
  // camPos: posição da câmera; cen: centro da Terra; raio: raio da Terra
  function atualizar(camPos, cen, raio) {
    R = raio; CEN = cen; mat.uniforms.uCen.value.copy(cen); matP.uniforms.uCen.value.copy(cen);
    cLocal.copy(camPos).sub(cen); const d = cLocal.length(), alt = d - R;
    const on = alt < 2600;
    if (on !== ativo) { ativo = on; for (const g of todas) g.m.visible = on; if (!on) { centro.set(1e9, 0, 0); tarefa = null; } }
    if (!on) return;
    cLocal.multiplyScalar(R / d); // ponto da superfície sob a câmera
    if (!tarefa && tmp.copy(cLocal).sub(centro).lengthSq() > (RAIO * .22) ** 2) { centro.copy(cLocal); for (const g of todas) g.k = 0; tarefa = gerar(cLocal.x, cLocal.y, cLocal.z); }
    if (tarefa) { prazo = performance.now() + BUD; if (tarefa.next().done) tarefa = null; }
  }
  return { atualizar, info: () => todas.map(g => g.k) };
})();
