'use strict';
/* ============================================================
   MÓDULO: Âncora — desenhar com precisão num planeta de milhares de km
   A placa de vídeo guarda posições com ~7 algarismos: a 9,5 milhões de u do centro do mundo sobra 1 u de erro, e tudo tremeria.
   Por isso nada vai para ela medido a partir do centro: vai medido a partir de uma ÂNCORA, um ponto do planeta perto da câmera
   (múltiplo de 4000 u, para os sorteios por posição não mudarem). As contas em JS (precisão dupla) seguem relativas ao centro.
   ============================================================ */
const Ancora = (() => {
  const V = () => new THREE.Vector3(), PASSO = 4000, LONGE = 7000, sn = v => Math.round(v / PASSO) * PASSO;
  // âncora própria: em(p) aproxima do ponto p (relativo ao centro do mundo); devolve true se mudou, e d = antiga − nova (o que somar ao que já foi gravado)
  function nova() { const A = V(), d = V(); return { A, d, em(p) { if ((p.x - A.x) ** 2 + (p.y - A.y) ** 2 + (p.z - A.z) ** 2 < LONGE * LONGE) return false; d.copy(A); A.set(sn(p.x), sn(p.y), sn(p.z)); d.sub(A); return true; } }; }
  const mundo = nova(), u = { uAnc: { value: mundo.A } }; // a do chão sob a câmera (grama, árvores, pássaros, vento)
  const mover = (arr, passo, d, o = 0) => { for (let i = o; i < arr.length; i += passo) { arr[i] += d.x; arr[i + 1] += d.y; arr[i + 2] += d.z; } };
  // InstancedMesh que recebe matrizes medidas do centro do mundo: a âncora entra e sai sozinha
  function malha(m) {
    const a = nova(), T = new THREE.Matrix4(), e = T.elements, p = V(), poe = m.setMatrixAt;
    m.setMatrixAt = (i, M) => { const q = M.elements; if (!q[0] && !q[5] && !q[10] && !q[1] && !q[2]) return poe.call(m, i, M); if (a.em(p.set(q[12], q[13], q[14]))) mover(m.instanceMatrix.array, 16, a.d, 12); T.copy(M); e[12] -= a.A.x; e[13] -= a.A.y; e[14] -= a.A.z; poe.call(m, i, T); };
    m.updateMatrix = () => { m.matrix.compose(m.position, m.quaternion, m.scale); const s = m.matrix.elements, { x, y, z } = a.A; s[12] += s[0] * x + s[4] * y + s[8] * z; s[13] += s[1] * x + s[5] * y + s[9] * z; s[14] += s[2] * x + s[6] * y + s[10] * z; m.matrixWorldNeedsUpdate = true; };
    m.ancora = a; return m;
  }
  return { nova, mundo, u, mover, malha };
})();
