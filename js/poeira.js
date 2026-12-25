'use strict';
/* ============================================================
   MÓDULO: Poeira — grãos de poeira espacial que passam pela nave
   No espaço, em velocidade de cruzeiro, não há nada perto para mostrar que a nave anda: estes riscos finos
   ficam parados no espaço e a nave passa por eles (o risco aponta para trás, mais longo quanto mais rápido).
   · uma caixa de grãos em volta da NAVE (coordenadas relativas a ela: sem tremida longe da origem);
   · quem sai da caixa reaparece do outro lado (sempre há grãos à frente);
   · some perto da câmera e na borda da caixa; desliga na atmosfera e na hipervelocidade (lá já há os riscos da dobra).
   ============================================================ */
const Poeira = (() => {
  const { scene } = Cena, N = Cena.lite ? 180 : 360, B = 70; // B: meia-aresta da caixa (u)
  const off = new Float32Array(N * 3); // posição de cada grão relativa à nave
  for (let i = 0; i < N * 3; i++) off[i] = (Math.random() * 2 - 1) * B;
  const pos = new Float32Array(N * 6), aT = new Float32Array(N * 2);
  for (let i = 0; i < N; i++) { aT[i * 2] = 0; aT[i * 2 + 1] = 1; } // 0: cabeça do risco · 1: cauda
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3).setUsage(THREE.DynamicDrawUsage));
  g.setAttribute('aT', new THREE.BufferAttribute(aT, 1));
  const mat = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false,
    uniforms: { uOp: { value: 0 }, uB: { value: B }, uSol: { value: new THREE.Vector3(0, 0, -1) } },
    vertexShader: `attribute float aT;varying float vA;uniform float uB;uniform vec3 uSol;
void main(){vec4 mv=modelViewMatrix*vec4(position,1.);float d=length(mv.xyz),r=max(max(abs(position.x),abs(position.y)),abs(position.z));
vA=(1.-aT)*smoothstep(3.,12.,d)*(1.-smoothstep(uB*.6,uB,r))*(1.+2.6*pow(max(dot(mv.xyz/d,uSol),0.),8.));gl_Position=projectionMatrix*mv;}`,
    fragmentShader: `uniform float uOp;varying float vA;void main(){gl_FragColor=vec4(vec3(.78,.86,1.)*vA*uOp,1.);}` });
  const linhas = new THREE.LineSegments(g, mat);
  linhas.frustumCulled = false; linhas.visible = false; scene.add(linhas);
  const ant = new THREE.Vector3(), mv = new THREE.Vector3(); let tem = false, op = 0;
  // naveP: posição da nave · ativo: no espaço e fora da dobra
  const sv = new THREE.Vector3(); // uSol: direção do Sol na câmera (contra o Sol a poeira espalha a luz para a frente e brilha)
  function atualizar(dt, naveP, ativo, solP) {
    op += ((ativo ? 1 : 0) - op) * Math.min(1, 3 * dt);
    if (!tem) { ant.copy(naveP); tem = true; }
    mv.copy(naveP).sub(ant); ant.copy(naveP);
    linhas.visible = op > .01;
    if (!linhas.visible || dt <= 0) return;
    const dist = mv.length();
    if (dist > B) { for (let i = 0; i < N * 3; i++) off[i] = (Math.random() * 2 - 1) * B; mv.set(0, 0, 0); } // salto (dobra, buraco de minhoca): espalha de novo
    const v = dist / dt, len = Utils.clamp(v * .045, .25, 9) / Math.max(1e-6, dist); // comprimento do risco por unidade de deslocamento
    const D = B * 2;
    for (let i = 0; i < N; i++) {
      const k = i * 3, j = i * 6;
      for (let a = 0; a < 3; a++) { let o = off[k + a] - mv.getComponent(a); if (o > B) o -= D; else if (o < -B) o += D; off[k + a] = o; }
      pos[j] = off[k]; pos[j + 1] = off[k + 1]; pos[j + 2] = off[k + 2];
      pos[j + 3] = off[k] + mv.x * len; pos[j + 4] = off[k + 1] + mv.y * len; pos[j + 5] = off[k + 2] + mv.z * len; // cauda: onde o grão estava (visto da nave)
    }
    linhas.position.copy(naveP);
    if (solP) mat.uniforms.uSol.value.copy(sv.copy(solP).sub(naveP).normalize()).transformDirection(Cena.cam.matrixWorldInverse);
    mat.uniforms.uOp.value = op * Utils.clamp(v / 40, .35, 1) * .55 * (1 - Utils.suave(B * .12, B * .36, dist)); // o grão precisa ficar à vista por vários quadros: rápido demais, cada risco durava um quadro só e o céu piscava
    g.attributes.position.needsUpdate = true;
  }
  return { atualizar };
})();
