'use strict';
/* ============================================================
   MÓDULO: Utils — ruído procedural e relevo da base de lançamento
   ============================================================ */
// PARTÍCULA RENTE À CÂMERA (fumaça, faísca, borrifo): sem limite, uma só cobria meia tela por um quadro e parecia defeito. Nenhuma passa de
// 6% da altura da tela, e a que passaria vai ficando transparente. As caudas de cometa (size grande) ficam de fora
{ const L = THREE.ShaderLib.points, a = '#include <logdepthbuf_vertex>', b = '#include <map_particle_fragment>';
  if (L.vertexShader.includes(a) && L.fragmentShader.includes(b)) {
    L.vertexShader = L.vertexShader.replace('void main() {', 'varying float vPt;\nvoid main() {').replace(a, 'vPt=1.;\n#ifdef USE_SIZEATTENUATION\nif(size<12.){float pM=scale*.11;vPt=min(1.,pM/max(gl_PointSize,.001));vPt*=vPt;gl_PointSize=min(gl_PointSize,pM);}\n#elif !defined(USE_MAP)\ngl_PointSize+=1.3;\n#endif\n' + a);
    L.fragmentShader = L.fragmentShader.replace('void main() {', 'varying float vPt;\nvoid main() {').replace(b, 'diffuseColor.a*=vPt;\n#if !defined(USE_SIZEATTENUATION)&&!defined(USE_MAP)\ndiffuseColor.a*=smoothstep(1.,.3,length(gl_PointCoord-.5)*2.);\n#endif\n' + b); // estrelas: ponto macio. O quadrado duro pulava entre 2 e 3 pixels e o céu piscava miudinho
  } else console.warn('partículas: shader mudou'); }
const Utils = (() => {
  function hash(x, z) {
    let n = Math.imul(x, 374761393) + Math.imul(z, 668265263) | 0;
    n = Math.imul(n ^ (n >>> 13), 1274126177);
    return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
  }
  function vn(x, z) {
    const ix = Math.floor(x), iz = Math.floor(z), fx = x - ix, fz = z - iz,
      u = fx * fx * (3 - 2 * fx), v = fz * fz * (3 - 2 * fz);
    const a = hash(ix, iz), b = hash(ix + 1, iz), c = hash(ix, iz + 1), d = hash(ix + 1, iz + 1);
    return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
  }
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const lerp = (a, b, t) => a + (b - a) * t;
  const suave = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
  // camada de tela que só existe enquanto aparece: com opacidade 0 ela sai da página (senão o celular a mistura à toa em todo quadro)
  const soVisivel = el => { const f = () => { const d = +el.style.opacity > 0 ? '' : 'none'; if (el.style.display !== d) el.style.display = d; }; new MutationObserver(f).observe(el, { attributes: true, attributeFilter: ['style'] }); f(); };
  // roda do mouse em "dentes": um giro vale 1; o touchpad manda dezenas de eventos pequenos, que valem frações
  const dente = e => { const m = e.deltaMode; return clamp(e.deltaY / (m === 1 ? 3 : m === 2 ? 1 : 100), -1, 1); };
  return { hash, vn, dente, clamp, lerp, suave, soVisivel };
})();

const Paleta = {
  AREIA: [.85, .8, .5], FUNDO_MAR: [.55, .5, .35], GRAMA: [.36, .66, .24],
  TERRA: [.45, .31, .19], PEDRA: [.5, .5, .53], NEVE: [.95, .97, 1],
  DESERTO: [.9, .78, .45], SAVANA: [.65, .65, .28], FLORESTA: [.17, .45, .18],
  CIDADE: [[.36, .36, .4], [.62, .42, .28], [.55, .6, .68], [1, .35, .05], [.22, .18, .18], [.85, .2, .2]],
  PISTA: [.42, .44, .48],
};

const Mundo_Gen = (() => {
  const B = Config.bloco, SEA = Config.mar;
  let FC = 0;
  // Base de lançamento: ilha suave no meio do oceano, sem biomas nem cidades.
  // O jogo é sobre sair da Terra para o espaço, não sobre o chão.
  function base(x, z) {
    const d = Math.hypot(x, z);
    const relevo = Utils.vn(x * .01 + 7, z * .01 + 7) * 4 + Utils.vn(x * .03, z * .03) * 2;
    // Ilha circular (~260 blocos de raio) com pista plana no centro
    const ilha = Utils.suave(260, 120, d);
    let h = SEA - 6 + ilha * (10 + relevo);
    if (d < 60) h = SEA + 8; // pátio da base: plano para decolar
    else if (d < 90) h = Math.max(h, SEA + 6); // pista estendida
    return Math.floor(h);
  }
  const tcache = new Map();
  function H(x, z) {
    FC = 0;
    return base(x, z);
  }
  // Chão da base: concreto na pista, grama fora, areia na borda, fundo do mar.
  function cor(h, fc, wx, wz) {
    if (h < SEA) return Paleta.FUNDO_MAR;
    if (h <= SEA + 1) return Paleta.AREIA;
    const d = Math.hypot(wx, wz);
    if (d < 90) return Paleta.PISTA;
    if (d < 110) return Paleta.AREIA;
    return Paleta.GRAMA;
  }
  const alturaBloco = (x, z) => H(Math.floor(x / B), Math.floor(z / B));
  const flagCidade = () => FC;
  return { H, cor, alturaBloco, flagCidade, SEA, B };
})();

/* Relat — efeitos relativísticos vistos pelo piloto abaixo da luz (aberração, Doppler e brilho), num só lugar.
   uB = β (v/c, 0 = desligado) · uN = direção da velocidade (mundo). Aplicado em view-space no vertex shader
   (a direção de cada vértice a partir da câmera é aberrada; a distância fica) e na cor final no fragment shader.
   · aberração: cosθ' = (cosθ + β)/(1 + β·cosθ) — tudo se espreme para a frente;
   · Doppler: D = γ(1 + β·cosθ) — azul/violeta à frente, vermelho atrás;
   · brilho (beaming): ~D³ à frente, quase apaga atrás (sem estourar em branco: o tom do Doppler fica). */
const Relat = (() => {
  const uB = { value: 0 }, uN = { value: new THREE.Vector3(0, 0, -1) }, uV = { value: new THREE.Vector3(0, 0, -1) }; // uV: direção já no espaço da câmera
  const VS = `
uniform float uRelB;uniform vec3 uRelV;varying float vRelD;
vec3 relV(vec3 mv){vRelD=1.;float b=uRelB;if(b<1e-4)return mv;vec3 n=uRelV;float R=length(mv);if(R<1e-6)return mv;
vec3 d=mv/R;float c=dot(d,n);vec3 t=d-n*c;float lt=length(t);t=lt>1e-6?t/lt:vec3(0.);float c2=(c+b)/(1.+b*c);
vRelD=(1.+b*c)*inversesqrt(1.-b*b);return (n*c2+t*sqrt(max(0.,1.-c2*c2)))*R;}
`;
  const COR = `vec3 doppler(vec3 col,float D){float l=log2(max(D,1e-3));
vec3 az=vec3(.4,.62,1.),vi=vec3(.68,.42,1.),vm=vec3(1.,.36,.14);
vec3 k=l>0.?mix(mix(vec3(1.),az,clamp(l*1.3,0.,1.)),vi,clamp(l-1.,0.,1.)):mix(vec3(1.),vm,clamp(-l*1.3,0.,1.));
vec3 c=col*k;float m=max(c.r,max(c.g,c.b));return c*min(pow(D,3.),1./max(m,1e-3));}
`;
  const FS = `
uniform float uRelB;varying float vRelD;
${COR}
vec3 relCor(vec3 col){return uRelB<1e-4?col:doppler(col,vRelD);}
`;
  const troca = (src, a, b, nome) => { if (src.indexOf(a) < 0) { console.warn('Relat: trecho não achado em', nome, a); return src; } return src.replace(a, b); };
  const plana = v => v.replace(/}\s*$/, 'if(gl_Position.w>1e9)gl_Position=vec4(gl_Position.xy/gl_Position.w,min(gl_Position.z/gl_Position.w,.9999998),1.);}'); // imagem plana tem a mesma distância inteira: normalizada, o brilho do Sol visto de Plutão e as galáxias não se partem em dois triângulos
  THREE.ShaderLib.sprite.vertexShader = plana(THREE.ShaderLib.sprite.vertexShader);
  const noFundo = v => { const i = v.lastIndexOf('}'); return v.slice(0, i) + 'gl_Position.z=min(gl_Position.z,gl_Position.w*.9999998);' + v.slice(i); }; // a bilhões de unidades o arredondamento passava do plano do fundo e cortava pedaços do Sol e dos mundos
  // ShaderMaterial próprio: projeção "gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);" e main() como última função
  function shader(mat, nome) {
    mat.uniforms.uRelB = uB; mat.uniforms.uRelV = uV;
    let v = mat.vertexShader, f = mat.fragmentShader;
    v = VS + v;
    if (v.indexOf('vec4 mv=modelViewMatrix*vec4(0.,0.,0.,1.);') >= 0) v = v.replace('vec4 mv=modelViewMatrix*vec4(0.,0.,0.,1.);', 'vec4 mv=modelViewMatrix*vec4(0.,0.,0.,1.);mv.xyz=relV(mv.xyz);'); // sprite próprio (farol): só o CENTRO se desloca
    else v = troca(v, 'gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);', 'vec4 mvR=modelViewMatrix*vec4(position,1.);mvR.xyz=relV(mvR.xyz);gl_Position=projectionMatrix*mvR;', nome);
    f = f.indexOf('precision highp float;') >= 0 ? f.replace('precision highp float;', 'precision highp float;' + FS) : FS + f;
    const i = f.lastIndexOf('}'); f = f.slice(0, i) + 'gl_FragColor.rgb=relCor(gl_FragColor.rgb);' + f.slice(i);
    mat.vertexShader = noFundo(v); if (v.indexOf('vec4 mv=modelViewMatrix*vec4(0.,0.,0.,1.);') >= 0) mat.vertexShader = plana(mat.vertexShader); mat.fragmentShader = f; mat.needsUpdate = true; return mat;
  }
  // materiais prontos do three (Points, Sprite, Basic, Lambert): injeta no compilador
  function pronto(mat) {
    mat.onBeforeCompile = sh => {
      sh.uniforms.uRelB = uB; sh.uniforms.uRelV = uV; // (o three não manda viewMatrix para Points/Sprite)
      let v = VS + sh.vertexShader;
      if (v.indexOf('#include <project_vertex>') >= 0) v = v.replace('#include <project_vertex>', '#include <project_vertex>\nmvPosition.xyz=relV(mvPosition.xyz);gl_Position=projectionMatrix*mvPosition;');
      else v = v.replace('vec4 mvPosition = modelViewMatrix * vec4( 0.0, 0.0, 0.0, 1.0 );', 'vec4 mvPosition = modelViewMatrix * vec4( 0.0, 0.0, 0.0, 1.0 );\nmvPosition.xyz=relV(mvPosition.xyz);'); // sprite
      v = v.replace('gl_PointSize = size;', 'gl_PointSize = size*clamp(pow(vRelD,.4),.5,1.8);');
      sh.vertexShader = noFundo(v);
      sh.fragmentShader = FS + sh.fragmentShader.replace('#include <tonemapping_fragment>', 'gl_FragColor.rgb=relCor(gl_FragColor.rgb);\n#include <tonemapping_fragment>');
    };
    mat.customProgramCacheKey = () => 'relat'; mat.needsUpdate = true; return mat;
  }
  function definir(beta, dir) { uB.value = beta; if (dir) uN.value.copy(dir); }
  const beta = () => uB.value;
  function camara(cam) { uV.value.copy(uN.value).transformDirection(cam.matrixWorldInverse); } // chamar logo antes de desenhar
  // mesma aberração em JS (marcadores do HUD acompanham onde o objeto APARECE): p em mundo, muda no lugar
  const _d = new THREE.Vector3(), _t = new THREE.Vector3();
  function aberrar(p, camPos) {
    const b = uB.value; if (b < 1e-4) return p;
    _d.copy(p).sub(camPos); const R = _d.length(); if (R < 1e-6) return p; _d.multiplyScalar(1 / R);
    const n = uN.value, c = _d.dot(n); _t.copy(_d).addScaledVector(n, -c); const lt = _t.length(); if (lt > 1e-9) _t.multiplyScalar(1 / lt);
    const c2 = (c + b) / (1 + b * c), s2 = Math.sqrt(Math.max(0, 1 - c2 * c2));
    return p.copy(camPos).addScaledVector(n, c2 * R).addScaledVector(_t, s2 * R);
  }
  return { COR, beta, shader, pronto, definir, camara, aberrar, uB, uN };
})();

// Cintilação: dentro de uma atmosfera, a turbulência do ar faz cada estrela piscar de leve (no vácuo ficam paradas).
// Embrulha o onBeforeCompile que já existir (Relat) e varia a cor de cada estrela por um "hash" da posição.
const Cintila = (() => {
  const uK = { value: 0 }, uT = { value: 0 };
  function em(mat, fundo) { // fundo: camada de estrelas do céu — profundidade no limite da cena, atrás de qualquer mundo ou estrela próxima
    const ant = mat.onBeforeCompile, chave = mat.customProgramCacheKey;
    mat.onBeforeCompile = (sh, r) => {
      if (ant) ant(sh, r);
      sh.uniforms.uCinK = uK; sh.uniforms.uCinT = uT;
      sh.vertexShader = 'uniform float uCinK,uCinT;varying float vCin;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nfloat cH=fract(sin(dot(position,vec3(12.9898,78.233,37.719)))*43758.5453);vCin=1.-uCinK*(.45+.45*sin(uCinT*(5.+cH*9.)+cH*40.))*(.35+.65*cH);');
      if (fundo) sh.vertexShader = sh.vertexShader.replace('#include <logdepthbuf_vertex>', 'gl_Position.z=gl_Position.w*.9999995;\n#include <logdepthbuf_vertex>');
      sh.fragmentShader = 'varying float vCin;\n' + sh.fragmentShader.replace('#include <premultiplied_alpha_fragment>', 'gl_FragColor.rgb*=vCin;\n#include <premultiplied_alpha_fragment>');
    };
    mat.customProgramCacheKey = () => (chave ? chave.call(mat) : '') + (fundo ? 'cinF' : 'cin'); mat.needsUpdate = true; return mat;
  }
  return { em, u: uK, definir(k, t) { uK.value = k; uT.value = t; } };
})();
