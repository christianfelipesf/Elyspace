'use strict';
/* ============================================================
   MÓDULO: Aurora — cortinas de luz em volta dos polos frios da Terra
   São cortinas de verdade, de 95 a 320 km de altura, num oval em volta de cada polo: as mesmas que se veem por baixo, à noite, na tundra e no gelo,
   aparecem do espaço como um anel verde. Uma malha só; dobras, raios e ondulação são contas da placa.
   ============================================================ */
const Aurora = (() => {
  const R = Config.terraR, KM = R / 6371, SEG = Cena.lite || Cena.coarse ? 700 : 1600, CAM = Cena.lite || Cena.coarse ? 2 : 3, p = [], ix = [];
  for (const s of [-1, 1]) for (let c = 0; c < CAM; c++) { const q = p.length / 3; for (let i = 0; i <= SEG; i++) p.push(i / SEG, 0, s * (c + 1), i / SEG, 1, s * (c + 1)); for (let i = 0; i < SEG; i++) { const k = q + i * 2; ix.push(k, k + 2, k + 1, k + 1, k + 2, k + 3); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setIndex(ix);
  const U = { uC: { value: new THREE.Vector3() }, uSol: Planetas.uSol, uT: { value: 0 }, uK: { value: 0 }, uZ: { value: 0 }, uW: { value: 0 }, uH: { value: 0 } };
  const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, fog: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: U,
    vertexShader: `precision highp float;uniform vec3 uC,uSol;uniform float uT,uZ,uW;varying vec3 vW;varying vec3 vQ;varying float vN;
void main(){float a=position.x*6.2831853,c=abs(position.z),s=sign(position.z),t=uT*.02,q=c*2.1+s;
float l=1.085+.05*(c-1.)+.045*sin(a*2.+q+t)+.028*sin(a*5.-q*2.-t*1.6)+.012*sin(a*17.+q*3.+t*3.)+.0042*sin(a*61.+t*7.+q)+.0016*sin(a*173.-t*13.); l-=uW*position.y*.09; // latitude: oval com dobras grandes e pequenas; vista do espaço, a cortina se abre para o lado e vira uma faixa macia
vec3 n=vec3(cos(l)*cos(a),s*sin(l),cos(l)*sin(a));float h=mix(${(95 * KM).toFixed(1)},${(320 * KM).toFixed(1)},position.y);vW=(n*${R.toFixed(1)}-uC)+n*h;vQ=vec3(position.xy,c);
vN=smoothstep(.06,-.14,dot(n,normalize(uSol)));gl_Position=projectionMatrix*vec4(mat3(viewMatrix)*vW,1.);gl_Position.z=gl_Position.w*uZ;}`,
    fragmentShader: `precision highp float;uniform vec3 uC;uniform float uT,uK,uH;varying vec3 vW,vQ;varying float vN;
float h1(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
float nA(float x,float y,float N){x*=N;float i=floor(x),f=fract(x),j=floor(y),g=fract(y);f=f*f*(3.-2.*f);g=g*g*(3.-2.*g);float a=mod(i,N),b=mod(i+1.,N);return mix(mix(h1(vec2(a,j)),h1(vec2(b,j)),f),mix(h1(vec2(a,j+1.)),h1(vec2(b,j+1.)),f),g);} // dá a volta sem emenda
void main(){float D=length(vW);if(uH>0.){vec3 d=vW/D;float b=dot(uC,d),q=b*b-uH;if(q>0.){float t=-b-sqrt(q);if(t>0.&&t<D)discard;}} // atrás do planeta
float x=vQ.x,y=vQ.y,t=uT,w=fwidth(x),r=mix(nA(x,t*.5+vQ.z*9.,2600.),.5,clamp(w*2600.,0.,1.)),r2=mix(nA(x,t*.9+vQ.z*5.,700.),.5,clamp(w*700.,0.,1.)),e=smoothstep(.3,.75,nA(x,t*.06+vQ.z*13.,38.)); // raios finos, raios largos, trechos acesos
float topo=.35+.65*r2,a=smoothstep(0.,.05,y)*exp(-y*4.2/topo)*smoothstep(1.,.75,y)*(.35+.65*r*r2*2.)*(.12+.88*e);
vec3 c=mix(vec3(.12,1.,.42),vec3(.5,.16,.85),smoothstep(.12,.55,y));c=mix(c,vec3(.95,.12,.3),smoothstep(.45,.9,y)*.7);c+=vec3(.9,.15,.5)*exp(-pow((y-.03)/.025,2.))*e*.5; // barra rosada embaixo, verde, violeta e vermelho no alto
gl_FragColor=vec4(c*a*vN*uK,1.);}` }));
  m.frustumCulled = false; m.renderOrder = -45; m.visible = false; Cena.scene.add(m); // depois do céu e do chão, antes das nuvens
  // c: câmera relativa ao centro da Terra · dia: 0..1 no lugar · fecha: 0..1, quanto do céu está coberto
  function atualizar(dt, c, dia, fecha, tem) {
    const l = c.length(), alt = l - R, baixo = 1 - Utils.suave(2500, 40000, alt); U.uT.value = (U.uT.value + dt) % 6000;
    U.uK.value = (1.5 + .9 * Utils.suave(2e5, 5e6, alt) - .1 * baixo) * (1 - baixo * Math.min(1, dia * 1.6)) * (1 - baixo * Math.min(1, fecha)); m.visible = tem && U.uK.value > .01 && l < R * 40 && (alt > 6e5 || Math.abs(c.y) / l > .55); if (!m.visible) return;
    const longe = alt > 1e5; U.uW.value = Utils.suave(2e5, 5e6, alt); U.uC.value.copy(c); U.uH.value = longe ? (l - R) * (l + R) : 0; U.uZ.value = longe ? .9999 : .9999999; // de longe a profundidade não separa a cortina do planeta: quem recorta é a conta do shader
  }
  return { atualizar, malha: m };
})();
