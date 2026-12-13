'use strict';
/* ============================================================
   MÓDULO: Paisagem — florestas, arbustos e rochas na Terra, só perto da nave
   · posições fixas no planeta (grade de "faces de cubo" com sorteio por célula): voltar ao mesmo lugar mostra as mesmas árvores;
   · bioma pelo relevo real (praia, rio e lago sem árvores, pinheiros no frio, copas largas no calor, só pedras no deserto/montanha);
   · 3 malhas instanciadas (3 chamadas de desenho) com shader próprio: luz do Sol real (escurece à noite) e a mesma bruma do chão.
   ============================================================ */
const Paisagem = (() => {
  const { scene } = Cena, lite = Cena.coarse;
  const RAIO = lite ? 950 : 1500, CEL = lite ? 44 : 34, MAXI = lite ? 1400 : 3800, MAXR = lite ? 260 : 700;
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

  const mat = new THREE.ShaderMaterial({
    uniforms: { uSol: Planetas.uSol, uHaze: Planetas.uHaze, uHazeK: Planetas.uHazeK, uCen: { value: V() }, uTr: { value: new THREE.Color(.33, .22, .14) } },
    vertexShader: `attribute float aParte;attribute vec3 aCor;varying vec3 vN,vW,vC;varying float vP;
void main(){vec4 w=modelMatrix*instanceMatrix*vec4(position,1.);vW=w.xyz;vN=normalize(mat3(modelMatrix*instanceMatrix)*normal);vC=aCor;vP=aParte;
gl_Position=projectionMatrix*viewMatrix*w;}`,
    fragmentShader: `precision highp float;uniform vec3 uSol,uHaze,uCen,uTr;uniform float uHazeK;varying vec3 vN,vW,vC;varying float vP;
void main(){vec3 L=normalize(uSol),N=normalize(vN),up=normalize(vW-uCen),V=normalize(cameraPosition-vW);
float dia=smoothstep(-.12,.22,dot(up,L));float dif=clamp(dot(N,L)*.5+.5,0.,1.); // luz envolvente: copa nunca fica preta
vec3 col=mix(uTr,vC,step(.5,vP));
vec3 c=col*(dif*dia*1.05+.05)+col*vec3(.13,.18,.3)*(1.-dia);
c+=col*.18*dia*max(dot(N,up),0.); // céu iluminando o topo
float dist=length(cameraPosition-vW),hz=clamp(1.-exp(-dist*uHazeK),0.,1.);
c=mix(c,uHaze,hz);gl_FragColor=vec4(c,1.);}`,
  });
  function malha(geo, n) {
    const m = new THREE.InstancedMesh(geo, mat, n);
    m.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    const cor = new THREE.InstancedBufferAttribute(new Float32Array(n * 3), 3); cor.setUsage(THREE.DynamicDrawUsage);
    geo.setAttribute('aCor', cor); m.count = 0; m.frustumCulled = false; scene.add(m); return { m, cor, n, k: 0 };
  }
  const pinhos = malha(gPinho, MAXI), copas = malha(gCopa, MAXI), pedras = malha(gPedra, MAXR);

  // sorteio determinístico por célula
  const hsh = (a, b, c, s) => { let n = Math.imul(a | 0, 374761393) + Math.imul(b | 0, 668265263) + Math.imul(c | 0, 1274126177) + Math.imul(s, 362437) | 0; n = Math.imul(n ^ (n >>> 13), 1274126177); return ((n ^ (n >>> 16)) >>> 0) / 4294967296; };
  const o3 = new THREE.Object3D(), up = V(), qa = new THREE.Quaternion(), qy = new THREE.Quaternion(), Y = V(0, 1, 0), tc = new THREE.Color();
  const centro = V(1e9, 0, 0), cLocal = V(), tmp = V();
  let R = 1, CEN = V();

  function poe(g, x, y, z, esc, yaw, r, gg, b) {
    if (g.k >= g.n) return;
    up.set(x, y, z); qa.setFromUnitVectors(Y, up); qy.setFromAxisAngle(Y, yaw); qa.multiply(qy);
    const h = R + Planetas.alturaMalha(x, y, z) - .6 * esc;
    o3.position.set(CEN.x + x * h, CEN.y + y * h, CEN.z + z * h); o3.quaternion.copy(qa); o3.scale.set(esc, esc * (.85 + .3 * ((yaw * 7) % 1)), esc); o3.updateMatrix();
    g.m.setMatrixAt(g.k, o3.matrix); g.cor.setXYZ(g.k, r, gg, b); g.k++;
  }
  function gerar(cx, cy, cz) { // (cx,cy,cz): ponto da superfície (relativo ao centro da Terra) sob a câmera
    pinhos.k = copas.k = pedras.k = 0;
    const eixos = [[0, 1, 2], [1, 2, 0], [2, 0, 1]], c = [cx, cy, cz], lim = R / Math.sqrt(3) - RAIO;
    for (const [ia, ib, ic] of eixos) for (const sg of [1, -1]) {
      if (sg * c[ia] < lim) continue; // esta face do cubo não encosta na região
      const b0 = Math.floor((c[ib] - RAIO) / CEL), b1 = Math.ceil((c[ib] + RAIO) / CEL), c0 = Math.floor((c[ic] - RAIO) / CEL), c1 = Math.ceil((c[ic] + RAIO) / CEL);
      for (let i = b0; i <= b1; i++) for (let j = c0; j <= c1; j++) {
        const s0 = (ia * 2 + (sg > 0 ? 0 : 1)) * 7919, h1 = hsh(i, j, s0, 1);
        const pb = (i + .1 + .8 * h1) * CEL, pc = (j + .1 + .8 * hsh(i, j, s0, 2)) * CEL, r2 = R * R - pb * pb - pc * pc;
        if (r2 <= 0) continue;
        const pa = sg * Math.sqrt(r2);
        if (Math.abs(pa) < Math.abs(pb) || Math.abs(pa) < Math.abs(pc)) continue; // o ponto pertence a outra face
        const p = [0, 0, 0]; p[ia] = pa; p[ib] = pb; p[ic] = pc;
        const dx = p[0] - cx, dy = p[1] - cy, dz = p[2] - cz; if (dx * dx + dy * dy + dz * dz > RAIO * RAIO) continue;
        const nx = p[0] / R, ny = p[1] / R, nz = p[2] / R, cp = Planetas.campoTerra(nx, ny, nz);
        if (cp.v <= .03 || cp.lago > 0 || Math.abs(cp.rio) < .035) continue; // mar, praia, lago, rio
        const hN = cp.h / Planetas.AMP, lat = Math.abs(ny), seco = cp.u, sorte = hsh(i, j, s0, 3), yaw = hsh(i, j, s0, 4) * 6.283;
        // densidade da floresta: manchas grandes + clareiras; menos no seco, nada no gelo e no alto da montanha
        const mancha = Utils.vn ? Utils.vn(nx * 61 + ny * 17 + 40, nz * 61 - ny * 23 + 9) : .5;
        let dens = (.25 + .85 * mancha) * (1 - Utils.clamp((seco - .45) / .25, 0, 1) * .9) * (1 - Utils.clamp((hN - .38) / .2, 0, 1)) * (1 - Utils.clamp((lat - .7) / .1, 0, 1));
        const rochoso = Utils.clamp((hN - .3) / .25, 0, 1) + Utils.clamp((seco - .55) / .2, 0, 1) * .5;
        if (sorte < rochoso * .22) { const v = .38 + hsh(i, j, s0, 5) * .2, e = .8 + hsh(i, j, s0, 6) * 2.6; poe(pedras, nx, ny, nz, e, yaw, v * 1.02, v, v * .95); continue; }
        if (sorte > dens) continue;
        const e = .9 + hsh(i, j, s0, 7) * 1.3, var1 = hsh(i, j, s0, 8);
        if (lat > .5 || hN > .28 || (lat > .35 && var1 < .5)) { tc.setHSL(.36 + var1 * .06, .45, .17 + var1 * .07); poe(pinhos, nx, ny, nz, e, yaw, tc.r, tc.g, tc.b); }
        else { tc.setHSL(.22 + var1 * .1 - seco * .08, .5, .22 + var1 * .1 + seco * .05); poe(copas, nx, ny, nz, e * (seco > .55 ? .6 : 1), yaw, tc.r, tc.g, tc.b); }
      }
    }
    for (const g of [pinhos, copas, pedras]) { g.m.count = g.k; g.m.instanceMatrix.needsUpdate = true; g.cor.needsUpdate = true; }
  }
  let ativo = false;
  // camPos: posição da câmera; cen: centro da Terra; raio: raio da Terra
  function atualizar(camPos, cen, raio) {
    R = raio; CEN = cen; mat.uniforms.uCen.value.copy(cen);
    cLocal.copy(camPos).sub(cen); const d = cLocal.length(), alt = d - R;
    const on = alt < 2600;
    if (on !== ativo) { ativo = on; pinhos.m.visible = copas.m.visible = pedras.m.visible = on; if (!on) centro.set(1e9, 0, 0); }
    if (!on) return;
    cLocal.multiplyScalar(R / d); // ponto da superfície sob a câmera
    if (tmp.copy(cLocal).sub(centro).lengthSq() > (RAIO * .22) ** 2) { centro.copy(cLocal); gerar(cLocal.x, cLocal.y, cLocal.z); }
  }
  return { atualizar, info: () => [pinhos.k, copas.k, pedras.k] };
})();
