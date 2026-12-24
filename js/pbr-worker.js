'use strict';
/* Decodifica as texturas fora da linha do jogo (sem travar): cada camada vira cor+altura (RGBA) e relevo (RG). */
onmessage = async ({ data: { n, lado, base, de } }) => {
  const ler = async (url, w, h) => { const r = await fetch(url); if (!r.ok) throw Error(url + ' ' + r.status); const b = await createImageBitmap(await r.blob()), c = new OffscreenCanvas(w, h), g = c.getContext('2d', { willReadFrequently: true }); g.imageSmoothingQuality = 'high'; return { b, g }; };
  try {
    for (let i = de; i < n; i++) {
      const id = String(i).padStart(2, '0'), L = lado, S = b => b.width / 1024;
      const [c, r] = await Promise.all([ler(base + id + 'c.webp', L, L), ler(base + id + 'n.webp', L, L)]);
      c.g.drawImage(c.b, 0, 0, L, L); const A = new Uint8Array(c.g.getImageData(0, 0, L, L).data.buffer), N = new Uint8Array(L * L * 2), s = S(r.b);
      for (const k of [0, 1, 2]) { // relevo x, relevo y, altura (em 512, num canto)
        r.g.drawImage(r.b, 0, k * 1024 * s, k < 2 ? 1024 * s : 512 * s, k < 2 ? 1024 * s : 512 * s, 0, 0, L, L);
        const d = r.g.getImageData(0, 0, L, L).data; if (k < 2) for (let q = 0, e = L * L; q < e; q++) N[q * 2 + k] = d[q * 4]; else for (let q = 0, e = L * L; q < e; q++) A[q * 4 + 3] = d[q * 4];
      }
      c.b.close(); r.b.close(); postMessage({ i, A, N }, [A.buffer, N.buffer]);
    }
    postMessage({ fim: true });
  } catch (e) { postMessage({ erro: String(e) }); }
};
