'use strict';
/* ============================================================
   MÓDULO: Protege — nenhuma conta estragada vira mancha preta
   Raiz ou potência de número negativo, 0 elevado a 0, normalizar um vetor nulo: a placa responde "não é número", e isso pinta preto e passa de um quadro para o outro.
   1) Todo shader de cor do jogo passa por aqui antes de compilar e recebe versões dessas contas que sempre dão um número. Efeito novo já nasce protegido.
   2) Barreira: ruim(c) diz se a cor está estragada; limpa(t,u) lê a textura e, se o ponto estiver estragado, usa o vizinho bom mais próximo. Usadas onde a imagem
      é guardada para o quadro seguinte ou vai para a tela (traco.js, brilho.js, nuvens.js, feixes.js). Só custa algo nos pontos estragados.
   ============================================================ */
const Protege = (() => {
  const tipos = ['float', 'vec2', 'vec3', 'vec4'], um = (nome, conta) => tipos.map(T => `${T} ${nome}S(${T} x){return ${conta};}`).join('');
  const GLSL = '\n' + tipos.map(T => `${T} powS(${T} x,${T} y){return pow(max(abs(x),1e-20),y);}`).join('') + um('sqrt', 'sqrt(max(x,0.))') + um('inversesqrt', 'inversesqrt(max(x,1e-30))') + um('log', 'log(max(x,1e-30))') + um('log2', 'log2(max(x,1e-30))') + um('asin', 'asin(clamp(x,-1.,1.))') + um('acos', 'acos(clamp(x,-1.,1.))') + um('normalize', 'x*inversesqrt(max(dot(x,x),1e-30))') +
    `
bool ruim(vec4 c){return any(equal(floatBitsToUint(c)&uvec4(0x7f800000u),uvec4(0x7f800000u)));}
bool ruim(vec3 c){return ruim(vec4(c,0.));}
bool ruim(float c){return ruim(vec4(c,0.,0.,0.));}
vec4 limpa(sampler2D t,vec2 u){vec4 c=texture(t,u);if(!ruim(c))return c;vec2 s=1./vec2(textureSize(t,0));for(float r=2.;r<200.;r*=2.)for(int i=0;i<8;i++){float a=float(i)*.7854;c=texture(t,u+vec2(cos(a),sin(a))*r*s);if(!ruim(c))return c;}return vec4(0.,0.,0.,1.);}
` + ['pow', 'sqrt', 'inversesqrt', 'log', 'log2', 'asin', 'acos', 'normalize'].map(n => `#define ${n} ${n}S`).join('\n') + '\n';
  // logo depois das primeiras linhas "precision": antes delas só podem vir #version e #extension
  const texto = s => /^#version 300 es/.test(s) ? s.replace(/(?:precision\s+\w+\s+\w+;\s*)+/, m => m + GLSL) : s;
  // o tipo fica anotado ao criar: perguntá-lo à placa (getShaderParameter) esperava todos os shaders anteriores compilarem, um por um, com a página travada
  function ligar(gl) { const f = gl.shaderSource, c = gl.createShader, cor = new WeakSet(); gl.createShader = t => { const sh = c.call(gl, t); if (sh && t === gl.FRAGMENT_SHADER) cor.add(sh); return sh; }; gl.shaderSource = (sh, s) => f.call(gl, sh, cor.has(sh) ? texto(s) : s); }
  return { ligar, texto };
})();
