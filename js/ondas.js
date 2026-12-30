'use strict';
/* ============================================================
   MÓDULO: Ondas — o mar por espectro (ULTRA)
   Centenas de ondas de tamanhos e rumos sorteados pela lei do vento sobre a água são somadas de uma vez (transformada de Fourier) num quadrado que se emenda dos quatro lados.
   As cristas são apertadas e os vales abertos, como na água de verdade; onde a crista fica apertada demais, ela quebra em espuma.
   São 64 quadros de um ciclo, feitos UMA vez, um por quadro do jogo, ao abrir: depois disso custa só ler a textura.
   planetas.js (cor, luz e espuma) e traco.js (reflexo) leem o mesmo desenho em três tamanhos: 667 m, 133 m e 27 m (onda pequena anda mais depressa).
   ============================================================ */
const Ondas = (() => {
  const pode = !!Cena.ultra && !Cena.coarse, N = 128, Q = 64, LADO = [1000, 200, 40], CICLO = 41.3; // lados em u: todos cabem um número inteiro de vezes nos 2000 u em que as coordenadas se repetem
  const u = { tOn: { value: null }, uOn: { value: new THREE.Vector4() } }; // uOn: em que quadro do ciclo está cada tamanho (xyz) · força (w; 0 = ainda não está pronto)
  let q = 0, dado = null, tex = null, m = null, k = 0, rel = 0;
  function sorteia() { // o mar parado: uma onda por número (nx, ny), com altura, rumo e fase
    let s = 7919; const al = () => (s = (s * 16807) % 2147483647) / 2147483647, ga = () => Math.sqrt(-2 * Math.log(al() + 1e-9)) * Math.cos(6.28318 * al()); m = [];
    for (let y = -30; y <= 30; y++) for (let x = -30; x <= 30; x++) { const n = Math.hypot(x, y), a = ga(), b = ga(); if (n < 2.5 || n > 30) continue; const c = x / n * .8 + y / n * .6, r = c > 0 ? c * c : .06 * c * c; /* quase todas vão com o vento; poucas voltam */
      const e = Math.sqrt(r) / (n * n) * Utils.suave(2, 5, n) * (1 - Utils.suave(24, 30, n)); m.push({ x, y, n, w: Math.round(2 * Math.sqrt(n)), a: a * e, b: b * e }); }
  }
  const cs = new Float32Array(N / 2), sn = new Float32Array(N / 2); for (let i = 0; i < N / 2; i++) { cs[i] = Math.cos(2 * Math.PI * i / N); sn[i] = Math.sin(2 * Math.PI * i / N); }
  function linha(r, j, o, p) { // Fourier de uma linha (N números, de p em p)
    for (let i = 1, t = 0; i < N; i++) { let b = N >> 1; for (; t & b; b >>= 1) t ^= b; t ^= b; if (i < t) { const x = o + i * p, y = o + t * p; let v = r[x]; r[x] = r[y]; r[y] = v; v = j[x]; j[x] = j[y]; j[y] = v; } }
    for (let l = 2; l <= N; l <<= 1) { const h = l >> 1, d = N / l; for (let i = 0; i < N; i += l) for (let g = 0; g < h; g++) { const c = cs[g * d], s = sn[g * d], x = o + (i + g) * p, y = x + h * p, a = r[y] * c - j[y] * s, b = r[y] * s + j[y] * c; r[y] = r[x] - a; j[y] = j[x] - b; r[x] += a; j[x] += b; } }
  }
  const four = (r, j) => { for (let i = 0; i < N; i++) linha(r, j, i * N, 1); for (let i = 0; i < N; i++) linha(r, j, i, N); };
  const F = () => new Float32Array(N * N), A = [F(), F(), F(), F()], alt = F(), esp = F(); let sh = 0, sc = 0, si = 0;
  function quadro(i) {
    const [hr, hi, dr, di] = A; for (const v of A) v.fill(0); // hr altura · hi aperto da crista · dr/di quanto a água anda de lado
    for (const o of m) { const f = -o.w * 2 * Math.PI * i / Q, c = Math.cos(f), s = Math.sin(f), a = o.a * c - o.b * s, b = o.a * s + o.b * c;
      // cada onda real é a soma de um par (n, −n); os dois campos reais vão juntos num número complexo
      const z = ((o.y + N) % N) * N + (o.x + N) % N, z2 = ((N - o.y) % N) * N + (N - o.x) % N, n = o.n, ux = o.x / n, uy = o.y / n;
      hr[z] += a - b * n; hi[z] += b + a * n; hr[z2] += a + b * n; hi[z2] += -b + a * n;
      const px = -b * ux, py = a * ux, qx = -b * uy, qy = a * uy; dr[z] += px - qy; di[z] += py + qx; dr[z2] += px + qy; di[z2] += -py + qx; }
    four(hr, hi); four(dr, di);
    if (!i) { let a = 0, b = 0; for (let z = 0; z < N * N; z++) { a += hr[z] * hr[z]; b += hi[z] * hi[z]; } sh = 1 / Math.sqrt(a / N / N); sc = 1 / Math.sqrt(b / N / N); }
    const g = .34 * sc * N / (2 * Math.PI), le = (v, x, y) => { const a = Math.floor(x), b = Math.floor(y), e = x - a, f = y - b, X = a & N - 1, Y = (b & N - 1) * N, X1 = a + 1 & N - 1, Y1 = (b + 1 & N - 1) * N; return (v[Y + X] * (1 - e) + v[Y + X1] * e) * (1 - f) + (v[Y1 + X] * (1 - e) + v[Y1 + X1] * e) * f; };
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { let a = x, b = y; for (let t = 0; t < 3; t++) { const e = le(dr, a, b), f = le(di, a, b); a = x - e * g; b = y - f * g; } alt[y * N + x] = le(hr, a, b) * sh; esp[y * N + x] = le(hi, a, b) * sc; } // de onde veio a água que está aqui
    if (!i) { let a = 0; for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const d = alt[y * N + (x + 1 & N - 1)] - alt[y * N + (x - 1 & N - 1)]; a += d * d; const f = alt[(y + 1 & N - 1) * N + x] - alt[(y - 1 & N - 1) * N + x]; a += f * f; } si = 1 / Math.sqrt(a / N / N); }
    const b8 = v => Math.max(0, Math.min(255, Math.round(v * 255))), o0 = i * N * N * 4;
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const o = o0 + (y * N + x) * 4; dado[o] = b8(.5 + (alt[y * N + (x + 1 & N - 1)] - alt[y * N + (x - 1 & N - 1)]) * si / 8); dado[o + 1] = b8(.5 + (alt[(y + 1 & N - 1) * N + x] - alt[(y - 1 & N - 1) * N + x]) * si / 8); dado[o + 2] = b8(.5 + alt[y * N + x] / 8); dado[o + 3] = b8(Utils.suave(1.1, 2.7, esp[y * N + x])); }
  }
  // v: vento (Vento.u.uVF: .12 calmo · .5 brisa · 1.9 temporal)
  function atualizar(dt, v) {
    if (!pode) return; if (q < Q) { if (!m) { sorteia(); dado = new Uint8Array(N * N * 4 * Q); } quadro(q++); if (q < Q) return;
      tex = new THREE.DataArrayTexture(dado, N, N, Q); tex.wrapS = tex.wrapT = THREE.RepeatWrapping; tex.magFilter = THREE.LinearFilter; tex.minFilter = THREE.LinearMipmapLinearFilter; tex.generateMipmaps = true; tex.anisotropy = 8; tex.needsUpdate = true; u.tOn.value = tex; m = null; }
    rel += dt; k = Math.min(1, k + dt); const o = u.uOn.value; o.set(0, 0, 0, k * Utils.clamp(.45 + v * .6, .45, 1.5)); LADO.forEach((l, i) => o.setComponent(i, (rel / (CICLO * Math.sqrt(l / 1000)) % 1) * Q));
  }
  // P: ponto preso ao planeta · N: para cima · k: força de cada tamanho. Sai: xyz inclinação da água · w altura (−1 a 1, mais ou menos); oE = espuma
  // DERIV: planetas.js mede o tamanho do ponto na tela; o passo final (traco.js) recebe o nível pronto
  const GLSL = deriv => `uniform highp sampler2DArray tOn;uniform highp vec4 uOn;
${deriv ? `vec4 on1(vec2 q,float t,vec2 a,vec2 b){float i=floor(t),j=i>62.5?0.:i+1.;return mix(textureGrad(tOn,vec3(q,i),a,b),textureGrad(tOn,vec3(q,j),a,b),t-i);}` : `vec4 on1(vec2 q,float t,float l){float i=floor(t),j=i>62.5?0.:i+1.;return mix(textureLod(tOn,vec3(q,i),l),textureLod(tOn,vec3(q,j),l),t-i);}`}
vec2 onG(vec2 p){return vec2(.6*p.x+.8*p.y,.6*p.y-.8*p.x)*.005;}
vec4 on2(vec2 p,${deriv ? 'vec2 a,vec2 b' : 'float l'},vec3 k,inout float es){vec4 r=vec4(0.),s;
 if(k.x>.004){s=on1(p*.001,uOn.x,${deriv ? 'a*.001,b*.001' : 'l-9.97'});s.xyz=s.xyz*8.-4.;r+=vec4(s.xy,s.z,0.)*k.x;es+=s.w*k.x;}
 if(k.y>.004){s=on1(onG(p),uOn.y,${deriv ? 'onG(a),onG(b)' : 'l-7.64'});s.xyz=s.xyz*8.-4.;r+=vec4(.6*s.x-.8*s.y,.8*s.x+.6*s.y,s.z*.6,0.)*k.y;es+=s.w*k.y;}
 if(k.z>.004){s=on1(p.yx*.025,uOn.z,${deriv ? 'a.yx*.025,b.yx*.025' : 'l-5.32'});s.xyz=s.xyz*8.-4.;r+=vec4(s.yx,s.z*.2,0.)*k.z;es+=s.w*k.z*.5;}
 return r;}
vec4 ondas(vec3 P,vec3 N,${deriv ? 'vec3 a,vec3 b' : 'float l'},vec3 k,out float es){vec3 w=abs(N);w=max(w-max(w.x,max(w.y,w.z))*.8,0.);w/=w.x+w.y+w.z;vec4 r=vec4(0.),s;es=0.;float e;
 if(w.x>.01){e=0.;s=on2(P.yz,${deriv ? 'a.yz,b.yz' : 'l'},k,e);r+=vec4(0.,s.x,s.y,s.z)*w.x;es+=e*w.x;}
 if(w.y>.01){e=0.;s=on2(P.zx,${deriv ? 'a.zx,b.zx' : 'l'},k,e);r+=vec4(s.y,0.,s.x,s.z)*w.y;es+=e*w.y;}
 if(w.z>.01){e=0.;s=on2(P.xy,${deriv ? 'a.xy,b.xy' : 'l'},k,e);r+=vec4(s.x,s.y,0.,s.z)*w.z;es+=e*w.z;}
 r.xyz-=N*dot(r.xyz,N);return r;}
`;
  return { pode, u, GLSL, atualizar, _: () => ({ q, k: +k.toFixed(2), uOn: u.uOn.value.toArray().map(v => +v.toFixed(2)), dado }) };
})();
