'use strict';
/* ============================================================
   MÓDULO: SombraU — a ponta da sombra que fica em quem RECEBE (chão, pista, grama). O mapa é desenhado por sombra.js.
   Vale em qualquer nível, sem path tracing. Com ele ligado, uSmC fica em 0 e quem desenha a sombra é traco.js (senão ela sairia duas vezes).
   sombraSol(w, n): w = posição relativa à câmera, n = para onde a superfície aponta → a: quanto do Sol chega (0..1) · rgb: luz colorida que
   atravessou folhas e cristais. A inclinação da superfície entra na conta de cada ponto do mapa: a pista não faz listras de sombra nela mesma.
   ============================================================ */
const SombraU = (() => {
  const on = !!Cena.op.sombra && Cena.ren.capabilities.isWebGL2, u = { tSMc: { value: null }, tSCc: { value: null }, uSMc: { value: new THREE.Matrix4() }, uSmC: { value: 0 }, uSmTc: { value: 1 / 1024 }, tSLc: { value: null }, uSLc: { value: new THREE.Matrix4() }, uSlC: { value: 0 }, uSlT: { value: 2048 } }, LG = on && !Cena.ultra; // LG: lê também o mapa longe (no Ultra quem lê é traco.js)
  const GLSL = !on ? 'vec4 sombraSol(vec3 w,vec3 n){return vec4(0.,0.,0.,1.);}\n' : `uniform highp sampler2D tSMc;uniform sampler2D tSCc;uniform highp mat4 uSMc;uniform float uSmC,uSmTc;
${LG ? `uniform highp sampler2D tSLc;uniform highp mat4 uSLc;uniform float uSlC,uSlT;
float sombraLg(vec3 w,vec3 n){if(uSlC<=0.)return 1.;highp vec3 s=(uSLc*vec4(w+n*(.8+length(w)*.0005),1.)).xyz;float e=max(abs(s.x),abs(s.y));if(e>=.98||abs(s.z)>=1.)return 1.;s=s*.5+.5;highp vec2 p=s.xy*uSlT-.5,i=floor(p);vec2 f=p-i;float l=0.;
for(int y=0;y<2;y++)for(int x=0;x<2;x++){highp float z=texelFetch(tSLc,ivec2(i)+ivec2(x,y),0).r;l+=(x<1?1.-f.x:f.x)*(y<1?1.-f.y:f.y)*step(s.z-.00018,z);}return 1.-(1.-l)*(1.-smoothstep(.85,.98,e))*uSlC;}
` : ''}vec4 sombraPt(vec3 w,vec3 n){if(uSmC<=0.)return vec4(0.,0.,0.,1.);
highp vec3 s=(uSMc*vec4(w+n*(.04+length(w)*.0008),1.)).xyz;float e=max(abs(s.x),abs(s.y));if(e>=.98||abs(s.z)>=1.)return vec4(0.,0.,0.,1.);
vec3 a=vec3(uSMc[0][0],uSMc[1][0],uSMc[2][0]),b=vec3(uSMc[0][1],uSMc[1][1],uSMc[2][1]),c=vec3(uSMc[0][2],uSMc[1][2],uSMc[2][2]);float q=dot(n,c)/dot(c,c),lim=.06/length(c);q=q<0.?min(q,-lim):max(q,lim);
vec2 g=-vec2(dot(n,a)/dot(a,a),dot(n,b)/dot(b,b))/q;s=s*.5+.5;highp vec2 p=s.xy/uSmTc-.5,i=floor(p);vec2 f=p-i;float luz=0.;
for(int y=-1;y<3;y++)for(int x=-1;x<3;x++){vec2 k=vec2(x,y);float pe=(x<0?1.-f.x:x>1?f.x:1.)*(y<0?1.-f.y:y>1?f.y:1.);highp float z=texelFetch(tSMc,ivec2(i+k),0).r;luz+=pe*step(s.z+dot(g,(k-f)*uSmTc)-.0001,z);}
float so=(1.-luz/9.)*(1.-smoothstep(.8,.98,e))*uSmC;${Cena.cru ? 'so=smoothstep(.35,.65,so);' : ''}return vec4(texture2D(tSCc,s.xy).rgb*so,1.-so);}
vec4 sombraSol(vec3 w,vec3 n){vec4 a=sombraPt(w,n);${LG ? 'float d=length(w);if(d>95.||uSmC<=0.)a.a=min(a.a,mix(1.,sombraLg(w,n),uSmC<=0.?1.:smoothstep(95.,135.,d)));' : ''}return a;}
`;
  return { on, u, GLSL };
})();
