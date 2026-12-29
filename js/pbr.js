'use strict';
/* ============================================================
   MÓDULO: Pbr — materiais fotográficos do chão, das pedras, das ruas e dos prédios (ULTRA)
   Fotos reais de Poly Haven (licença CC0), em img/pbr. Cada camada tem cor, altura, relevo, aspereza e oclusão. A cor é guardada DIVIDIDA pela
   média (0,5 = neutro): o shader multiplica a cor do bioma por ela, então de longe nada se repete e o mundo mantém as cores.
   Carregam em segundo plano depois que o jogo abre e entram aos poucos (uPbr 0→1); se falharem, fica o visual de antes.
   ============================================================ */
const Pbr = (() => {
  const u = { uPa: { value: null }, uPn: { value: null }, uPbr: { value: 0 } };
  if (!Cena.op.texturas || !Cena.ren.capabilities.isWebGL2) return { u, GLSL: '', passo() {}, falta: () => false, salvas: () => false, info: () => 'desligado', C: {} };
  const C = { GRAMA: 0, SECO: 1, ROCHA: 2, CASCALHO: 3, AREIA: 4, ONDAS: 5, NEVE: 6, ROCHA2: 7, MARTE: 8, QUEIMADO: 9, ASFALTO: 10, CALCADA: 11, CONCRETO: 12, CASCA: 13, BARRO: 14, SOLO: 15 }, NC = 16;
  // p: ponto (u) · w: peso de cada plano (triplanar) · dx,dy: derivadas de p. Acumula em gA (cor), gN (inclinação), gH (altura), gR (aspereza e oclusão), gW (peso)
  const GLSL = `
precision highp sampler2DArray;uniform sampler2DArray uPa,uPn;uniform float uPbr;
vec3 gA,gN,gVp=vec3(0.);vec2 gR=vec2(0.);float gH,gW,gPx=0.; // gVp: rumo de quem olha, nos eixos de p · gPx: relevo com profundidade (0 = liso)
vec2 rf(vec2 p,float l,vec2 dx,vec2 dy,vec2 v,float n){if(gPx<=0.)return p;return p+v/(abs(n)+.32)*gPx*(textureGrad(uPa,vec3(p,l),dx,dy).a-.5);}
void pz(){gA=vec3(0.);gN=vec3(0.);gH=0.;gW=0.;gR=vec2(0.);}
vec2 rao(){return gW>.01?gR/gW:vec2(1.);} // aspereza e oclusão da foto, em volta de 1 (1 = a média do material)
vec3 pw(vec3 n){vec3 w=pow(abs(n),vec3(7.));return w/(w.x+w.y+w.z);}
void pt(float l,vec3 p,vec3 w,vec3 dx,vec3 dy,float k){vec4 a,s;vec2 n;float m;
if(w.x>.04){vec2 q=rf(p.zy,l,dx.zy,dy.zy,gVp.zy,gVp.x);a=textureGrad(uPa,vec3(q,l),dx.zy,dy.zy);s=textureGrad(uPn,vec3(q,l),dx.zy,dy.zy);n=s.rg*2.-1.;m=w.x*k;gA+=a.rgb*2.*m;gH+=a.a*m;gN+=vec3(0.,-n.y,n.x)*m;gR+=s.ba*2.*m;gW+=m;}
if(w.y>.04){vec2 q=rf(p.xz,l,dx.xz,dy.xz,gVp.xz,gVp.y);a=textureGrad(uPa,vec3(q,l),dx.xz,dy.xz);s=textureGrad(uPn,vec3(q,l),dx.xz,dy.xz);n=s.rg*2.-1.;m=w.y*k;gA+=a.rgb*2.*m;gH+=a.a*m;gN+=vec3(n.x,0.,-n.y)*m;gR+=s.ba*2.*m;gW+=m;}
if(w.z>.04){vec2 q=rf(p.xy,l,dx.xy,dy.xy,gVp.xy,gVp.z);a=textureGrad(uPa,vec3(q,l),dx.xy,dy.xy);s=textureGrad(uPn,vec3(q,l),dx.xy,dy.xy);n=s.rg*2.-1.;m=w.z*k;gA+=a.rgb*2.*m;gH+=a.a*m;gN+=vec3(n.x,-n.y,0.)*m;gR+=s.ba*2.*m;gW+=m;}}
float brilhoPbr(vec3 N,vec3 V,vec3 L,float r){vec3 H=normalize(L+V);float a=r*r,a2=a*a,nh=max(dot(N,H),0.),d=nh*nh*(a2-1.)+1.;return min(a2/(3.14*d*d)*.25*(.04+.96*pow(1.-max(dot(H,V),0.),5.)),1.5);}
`;
  const { ren } = Cena, gl = ren.getContext(), L = Cena.coarse ? 512 : 1024, st = ren.state, chegou = []; let tA = null, tN = null, n = 0, fim = false, erro = '', comecou = false, desistiu = false, salvas = false;
  const cria = (fmt, tex) => { const t = gl.createTexture(), T = gl.TEXTURE_2D_ARRAY; st.activeTexture(gl.TEXTURE0); st.bindTexture(T, t); gl.texStorage3D(T, Math.log2(L) + 1, fmt, L, L, NC);
    gl.texParameteri(T, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(T, gl.TEXTURE_MAG_FILTER, gl.LINEAR); gl.texParameteri(T, gl.TEXTURE_WRAP_S, gl.REPEAT); gl.texParameteri(T, gl.TEXTURE_WRAP_T, gl.REPEAT);
    const an = gl.getExtension('EXT_texture_filter_anisotropic'); if (an) gl.texParameterf(T, an.TEXTURE_MAX_ANISOTROPY_EXT, Math.min(8, ren.capabilities.getMaxAnisotropy()));
    const p = ren.properties.get(tex); p.__webglTexture = t; p.__webglInit = true; return { t, tex }; };
  // aviso do download: só aparece se demorar mais de 0,8 s (na 2ª visita vem do que ficou guardado no navegador); muda no máximo 1 vez por textura
  let chip = null, veio = 0, t0 = 0;
  function aviso(txt, falhou) { if (!chip) { chip = document.createElement('button'); chip.id = 'pbrChip'; chip.onclick = () => { if (!erro) return; erro = ''; aviso('Texturas · ' + pct() + '%'); abrir(); }; document.body.appendChild(chip); }
    chip.textContent = txt; chip.classList.toggle('falha', !!falhou); chip.style.setProperty('--p', pct() + '%'); }
  const pct = () => Math.round(veio / NC * 100), falha = e => { erro = String(e); console.warn('texturas:', erro); aviso('Texturas não baixaram · tentar de novo', true); };
  function abrir() { comecou = true; t0 = performance.now(); try {
    if (typeof OffscreenCanvas === 'undefined') throw Error('sem OffscreenCanvas');
    const w = new Worker('js/pbr-worker.js?v=416'); w.onmessage = ({ data: d }) => { if (d.salvas) salvas = true; else if (d.erro) { w.terminate(); falha(d.erro); } else if (d.fim) { w.terminate(); if (chip) { aviso('Texturas prontas'); setTimeout(() => { if (chip) chip.remove(); chip = null; }, 1800); } } else { chegou.push(d); veio++; if (!salvas && (chip || performance.now() - t0 > 800)) aviso('Baixando texturas · ' + pct() + '%'); } }; w.onerror = e => falha('worker ' + (e.message || ''));
    w.postMessage({ n: NC, de: veio, lado: L, base: new URL('img/pbr/', location.href).href });
  } catch (e) { erro = String(e); } } // navegador sem suporte: fica o visual simples, sem aviso
  // uma camada por quadro para a placa; no fim, os níveis menores (mipmaps) e a entrada suave
  function passo(dt) {
    if (!comecou) abrir();
    if (fim) { if (u.uPbr.value < 1) u.uPbr.value = Math.min(1, u.uPbr.value + dt / 1.5); return; }
    if (!chegou.length && n < NC) return;
    if (!tA) { tA = cria(gl.RGBA8, new THREE.DataArrayTexture()); tN = cria(gl.RGBA8, new THREE.DataArrayTexture()); }
    const T = gl.TEXTURE_2D_ARRAY; st.activeTexture(gl.TEXTURE0);
    if (chegou.length) { const c = chegou.shift(); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
      for (const k of [gl.UNPACK_ROW_LENGTH, gl.UNPACK_IMAGE_HEIGHT, gl.UNPACK_SKIP_PIXELS, gl.UNPACK_SKIP_ROWS, gl.UNPACK_SKIP_IMAGES]) gl.pixelStorei(k, 0);
      st.bindTexture(T, tA.t); gl.texSubImage3D(T, 0, 0, 0, c.i, L, L, 1, gl.RGBA, gl.UNSIGNED_BYTE, c.A); st.bindTexture(T, tN.t); gl.texSubImage3D(T, 0, 0, 0, c.i, L, L, 1, gl.RGBA, gl.UNSIGNED_BYTE, c.N); n++; }
    else { for (const x of [tA, tN]) { st.bindTexture(T, x.t); gl.generateMipmap(T); } u.uPa.value = tA.tex; u.uPn.value = tN.tex; fim = true; }
    st.unbindTexture();
  }
  // teste do aparelho: compara com e sem
  function testar() { const v = u.uPbr.value; if (!v) return null; const a = fim; fim = false; n = NC - 1; u.uPbr.value = 0; return () => { fim = a; n = NC; u.uPbr.value = v; }; }
  // tela de carregamento: falta() enquanto não estiver tudo na placa; erro() quando não deu
  return { u, GLSL, C, passo, testar, falta: () => !fim && !desistiu, pct: () => fim ? 100 : Math.min(99, Math.round((veio + n) / NC / 2 * 100)), erro: () => erro, salvas: () => salvas, desistir() { desistiu = true; }, tentar() { erro = ''; if (comecou) abrir(); }, pronta() { u.uPbr.value = 1; if (chip) { chip.remove(); chip = null; } }, info: () => erro || (fim ? 'ok' : n + '/' + NC) };
})();
