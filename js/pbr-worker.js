'use strict';
/* Decodifica as texturas fora da linha do jogo (sem travar): cada camada vira cor+altura (RGBA) e relevo + aspereza + oclusão (RGBA). */
onmessage = async ({ data: { n, lado, base, de } }) => {
  // guardadas no navegador (Cache API): o GitHub Pages só deixa valer 10 minutos, e cada publicação fazia baixar tudo de novo. Trocou alguma imagem em img/pbr? Suba o número.
  const NOME = 'ely-pbr-2'; let g0 = null; try { g0 = await caches.open(NOME); for (const k of await caches.keys()) if (k.startsWith('ely-pbr-') && k !== NOME) await caches.delete(k); if ((await g0.keys()).length >= n * 3) postMessage({ salvas: true }); } catch (_) { g0 = null; }
  const pegar = async url => { let r = null; if (g0) try { r = await g0.match(url); } catch (_) {} if (r) return r; r = await fetch(url); if (!r.ok) throw Error(url + ' ' + r.status); if (g0) try { await g0.put(url, r.clone()); } catch (_) {} return r; };
  const ler = async (url, w, h) => { const r = await pegar(url), b = await createImageBitmap(await r.blob()), c = new OffscreenCanvas(w, h), g = c.getContext('2d', { willReadFrequently: true }); g.imageSmoothingQuality = 'high'; return { b, g }; };
  try {
    for (let i = de; i < n; i++) {
      const id = String(i).padStart(2, '0'), L = lado, S = b => b.width / 1024;
      const [c, r, x] = await Promise.all([ler(base + id + 'c.webp', L, L), ler(base + id + 'n.webp', L, L), ler(base + id + 'r.webp', L, L)]);
      c.g.drawImage(c.b, 0, 0, L, L); const A = new Uint8Array(c.g.getImageData(0, 0, L, L).data.buffer), N = new Uint8Array(L * L * 4), s = S(r.b);
      for (const k of [0, 1, 2]) { // relevo x, relevo y, altura (em 512, num canto)
        r.g.drawImage(r.b, 0, k * 1024 * s, k < 2 ? 1024 * s : 512 * s, k < 2 ? 1024 * s : 512 * s, 0, 0, L, L);
        const d = r.g.getImageData(0, 0, L, L).data; if (k < 2) for (let q = 0, e = L * L; q < e; q++) N[q * 4 + k] = d[q * 4]; else for (let q = 0, e = L * L; q < e; q++) A[q * 4 + 3] = d[q * 4];
      }
      for (const k of [0, 1]) { x.g.drawImage(x.b, 0, k * 512, 512, 512, 0, 0, L, L); const d = x.g.getImageData(0, 0, L, L).data; for (let q = 0, e = L * L; q < e; q++) N[q * 4 + 2 + k] = d[q * 4]; } // aspereza em cima, oclusão embaixo
      c.b.close(); r.b.close(); x.b.close(); postMessage({ i, A, N }, [A.buffer, N.buffer]);
    }
    postMessage({ fim: true });
  } catch (e) { postMessage({ erro: String(e) }); }
};
