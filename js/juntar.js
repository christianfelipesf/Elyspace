'use strict';
/* ============================================================
   MÓDULO: Juntar — menos trabalho para o processador (medido num Galaxy A17, onde ele segurava o quadro)
   1) ESCONDIDO NÃO RECALCULA: o three refaz a matriz de todo objeto da cena a cada quadro, visível ou não. Aqui um galho escondido espera; ao reaparecer, é refeito antes de ser desenhado.
   2) PEÇAS JUNTAS: a nave tem ~70 peças, e cada uma é um pedido à placa. As que estão paradas em relação à dona (casco ou asa) e usam o mesmo material viram uma malha só.
      As peças originais continuam lá, só não são desenhadas. A cada quadro confere-se se alguma mudou (posição, visível, material): a que mudou sai do grupo na hora e nunca mais volta.
   ============================================================ */
const Juntar = (() => {
  const O = THREE.Object3D.prototype;
  O.updateMatrixWorld = function (f) {
    if (this.matrixAutoUpdate) this.updateMatrix();
    if (this.matrixWorldNeedsUpdate || f) { if (this.parent === null) this.matrixWorld.copy(this.matrix); else this.matrixWorld.multiplyMatrices(this.parent.matrixWorld, this.matrix); this.matrixWorldNeedsUpdate = false; f = true; }
    const L = this.children; for (let i = 0, n = L.length; i < n; i++) { const c = L[i]; if (!c.visible) { if (f) c.matrixWorldNeedsUpdate = true; } else if (c.matrixWorldAutoUpdate === true || f === true) c.updateMatrixWorld(f); }
  };
  const ESPERA = 40; // quadros sem mudança antes de juntar
  function nova(raiz, donos) {
    const D = new Set([raiz, ...donos]), fora = new Set(), M = new THREE.Matrix4(), N3 = new THREE.Matrix3(), v = new THREE.Vector3(); let vig = [], juntas = [], calma = 0, pronto = false;
    const foto = o => { const p = o.position, q = o.quaternion, s = o.scale; return [p.x, p.y, p.z, q.x, q.y, q.z, q.w, s.x, s.y, s.z, o.visible, o.material, o.geometry]; };
    const igual = (o, f) => { const p = o.position, q = o.quaternion, s = o.scale; return p.x === f[0] && p.y === f[1] && p.z === f[2] && q.x === f[3] && q.y === f[4] && q.z === f[5] && q.w === f[6] && s.x === f[7] && s.y === f[8] && s.z === f[9] && o.visible === f[10] && o.material === f[11] && o.geometry === f[12]; };
    const serve = o => o.isMesh && !o.isInstancedMesh && !o.userData.junta && !Array.isArray(o.material) && !o.material.transparent && (o.material.isMeshLambertMaterial || o.material.isMeshBasicMaterial) && o.frustumCulled && o.geometry.attributes.uv && o.geometry.attributes.normal && !o.geometry.morphAttributes.position;
    function candidatas() { // [peça, dona, caminho até a dona]
      const L = [], anda = (o, dona, via) => { if (!o.visible || fora.has(o)) return; const c = D.has(o) ? [] : [...via, o]; if (D.has(o)) dona = o; if (c.length && serve(o)) L.push([o, dona, c]); for (const f of o.children) anda(f, dona, c); }; for (const f of raiz.children) anda(f, raiz, []); return L;
    }
    function soltar() { for (const j of juntas) { for (const [o, k] of j.pecas) o.layers.mask = k; j.m.parent.remove(j.m); j.m.geometry.dispose(); } juntas = []; pronto = false; calma = 0; }
    function montar() {
      const G = new Map(); for (const c of candidatas()) { const [o, d] = c; if (!o.layers.mask) continue; const k = d.id + '|' + o.material.id + '|' + o.renderOrder + '|' + o.layers.mask + '|' + (Object.prototype.hasOwnProperty.call(o, 'onBeforeRender') ? 1 : 0); if (!G.has(k)) G.set(k, []); G.get(k).push(c); }
      vig = []; const vistos = new Set();
      for (const L of G.values()) {
        if (L.length < 2) continue; const P = [], N = [], T = [], I = []; let base = 0;
        for (const [o, , via] of L) {
          M.identity(); for (const n of via) { n.updateMatrix(); M.multiply(n.matrix); if (!vistos.has(n)) { vistos.add(n); vig.push([n, foto(n)]); } } N3.getNormalMatrix(M); const vira = M.determinant() < 0, g = o.geometry, p = g.attributes.position, nn = g.attributes.normal, uv = g.attributes.uv, n = p.count, ix = g.index, m = ix ? ix.count : n;
          for (let i = 0; i < n; i++) { v.fromBufferAttribute(p, i).applyMatrix4(M); P.push(v.x, v.y, v.z); v.fromBufferAttribute(nn, i).applyMatrix3(N3).normalize(); N.push(v.x, v.y, v.z); T.push(uv.getX(i), uv.getY(i)); }
          for (let i = 0; i < m; i += 3) { const a = ix ? ix.getX(i) : i, b = ix ? ix.getX(i + 1) : i + 1, c = ix ? ix.getX(i + 2) : i + 2; I.push(base + a, base + (vira ? c : b), base + (vira ? b : c)); } base += n; // peça espelhada: a ordem dos cantos se inverte
        }
        const o0 = L[0][0], g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(T, 2)); g.setIndex(I);
        const m = new THREE.Mesh(g, o0.material); m.userData.junta = true; m.renderOrder = o0.renderOrder; m.layers.mask = o0.layers.mask; m.matrixAutoUpdate = false; if (Object.prototype.hasOwnProperty.call(o0, 'onBeforeRender')) m.onBeforeRender = o0.onBeforeRender;
        juntas.push({ m, pecas: L.map(([o]) => [o, o.layers.mask]) }); L[0][1].add(m); m.matrixWorldNeedsUpdate = true; for (const [o] of L) o.layers.mask = 0;
      }
      pronto = true;
    }
    return {
      passo() { // uma vez por quadro, com as peças já no lugar
        if (pronto) { let mudou = false; for (const [o, f] of vig) if (!igual(o, f)) { fora.add(o); mudou = true; } if (mudou) soltar(); return; }
        if (!calma) { vig = []; const s = new Set(); for (const [, , via] of candidatas()) for (const n of via) if (!s.has(n)) { s.add(n); vig.push([n, foto(n)]); } }
        else for (const [o, f] of vig) if (!igual(o, f)) fora.add(o);
        if (++calma > ESPERA) montar();
      },
      soltar, _: () => ({ juntas: juntas.length, pecas: juntas.reduce((a, j) => a + j.pecas.length, 0), fora: fora.size, vig: vig.length }),
    };
  }
  return { nova };
})();
