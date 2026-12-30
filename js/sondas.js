'use strict';
/* ============================================================
   MÓDULO: Sondas — a luz guardada no mundo (ULTRA, com path tracing)
   O path tracing de traco.js só via o que está na tela: uma parede clara que saía do quadro deixava de iluminar a rua.
   Aqui o espaço em volta da câmera é dividido em cubinhos presos ao planeta: 64×64×64 de 4 u (até 128 u para cada lado) e outros 64×64×64 de 16 u (até 512 u).
   Cada um guarda a cor da superfície que passou por ele na tela e se há algo ali. O raio que sai da tela, ou que passa do alcance dela, continua por dentro dos cubinhos.
   O que nunca apareceu na tela continua vindo só do ambiente (reflexo.js).
   Os cubinhos dão a volta: quando a câmera anda, só os da beira são apagados e reaproveitados. Tudo mora numa textura de 1024×512 (fatias de 64×64).
   ============================================================ */
const Sondas = (() => {
  const N = 64, TAM = [4, 16], opt = { minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, format: THREE.RGBAFormat, type: THREE.HalfFloatType, depthBuffer: false };
  // uV0/uV1: a câmera, medida em cubinhos (resto de 64) · uD0/uD1: quantos cubinhos ela andou desde o último quadro · uVk: 1 = há o que ler · uVf: força (os testes põem 0 para comparar)
  const V = () => new THREE.Vector3(), u = { tVo: { value: null }, uV0: { value: V() }, uV1: { value: V() }, uD0: { value: V() }, uD1: { value: V() }, uVk: { value: 0 }, uVf: { value: 1 } };
  let alvo = null, vez = 0, mat = null, dono = null; const antes = [V(), V()], c = V(), q = new THREE.Quaternion();
  const DEC = 'uniform highp sampler2D tVo;uniform highp vec3 uV0,uV1,uD0,uD1;uniform float uVk,uVf;\n';
  const GRAVA = DEC + `uniform sampler2D tS;void main(){vec2 t=floor(vUv*vec2(1024.,512.));float k=step(512.,t.x);t.x-=k*512.;vec2 s=floor(t/64.);vec3 id=vec3(t-s*64.,s.x+s.y*8.),ca=k<.5?uV0:uV1,d=mod(id-floor(ca)+32.,64.)-32.,dp=d+(k<.5?uD0:uD1);float S=k<.5?4.:16.;
vec4 v=textureLod(tVo,vUv,0.);if(uVk<.5||any(lessThan(dp,vec3(-32.)))||any(greaterThan(dp,vec3(31.5))))v=vec4(0.); // cubinho reaproveitado: era de outro lugar
vec3 jt=fract(vec3(ru(t+id.z*7.),ru(t.yx+id.z*3.+19.),ru(t+id.z*11.+47.))+uQ*vec3(.618034,.7548777,.5698403)),p=((d+jt-fract(ca))*S)*uInv;float z=-p.z; // um ponto sorteado dentro dele
if(z>22.){vec2 u=tela(p);if(!fora(u)&&!marcador(u)){float dz=zD(u)-z; // perto demais é a própria nave
 if(abs(dz)<S*.45){vec3 c=min(max(texture2D(tC,u).rgb,vec3(0.)),vec3(4.))*mix(vec3(.35,.38,.45),vec3(1.),texture2D(tS,u).r);v.rgb=mix(v.rgb,c,v.a<.05?1.:.15);v.a=min(1.,v.a+.34);}
 else if(dz>S*.6)v.a*=.94;}} // dá para ver através dele: está vazio
if(!(v.r+v.g+v.b+v.a<99.))v=vec4(0.);gl_FragColor=v;}`;
  // o: saída do raio e d: rumo (espaço da câmera) · n: a superfície de onde ele sai · j: sorteio · de: até onde a tela já respondeu. Devolve a cor e se bateu
  const LE = DEC + `vec4 cubinho(vec3 r,float k){float S=k<.5?4.:16.;if(max(abs(r.x),max(abs(r.y),abs(r.z)))>S*31.)return vec4(0.);vec3 id=mod(floor(r/S+(k<.5?uV0:uV1)),64.);return textureLod(tVo,(vec2(mod(id.z,8.),floor(id.z/8.))*64.+id.xy+.5+vec2(k*512.,0.))/vec2(1024.,512.),0.);}
vec4 sondas(vec3 o,vec3 d,vec3 n,float j,float de){vec3 a=uInv*o,b=uInv*d;float e=dot(d,n),t=max(6.5,de)*(1.+.5*j);for(int i=0;i<9;i++){float k=step(70.,t),S=k>.5?16.:4.;if(e*t>S*1.2){vec4 h=cubinho(a+b*t,k);if(h.a>.3+.4*j)return vec4(mix(vec3(dot(h.rgb,vec3(.333))),h.rgb,.85),1.);}t*=1.5;}return vec4(0.);} // só conta o que está bem acima do plano de onde o raio saiu: senão o chão acharia a si mesmo
`;
  function soltar() { if (alvo) for (const r of alvo) r.dispose(); alvo = null; dono = null; u.uVk.value = 0; }
  // antes do path tracing: anota o que a tela mostra agora
  function gravar(cam, corpo, mk, passo) {
    if (!corpo) { u.uVk.value = 0; dono = null; return; } if (!alvo) { alvo = [0, 1].map(() => new THREE.WebGLRenderTarget(1024, 512, opt)); mat = mat || mk(GRAVA); }
    const novo = dono !== corpo; dono = corpo; c.copy(cam.position).sub(corpo.position).applyQuaternion(q.copy(corpo.quaternion).invert());
    [u.uV0, u.uV1].forEach((v, i) => { const s = TAM[i], a = antes[i], x = Math.floor(c.x / s), y = Math.floor(c.y / s), z = Math.floor(c.z / s), m = k => ((k % N) + N) % N; (i ? u.uD1 : u.uD0).value.set(x - a.x, y - a.y, z - a.z).clampScalar(-99, 99); a.set(x, y, z); v.value.set(m(x) + c.x / s - x, m(y) + c.y / s - y, m(z) + c.z / s - z); });
    u.uVk.value = novo ? 0 : 1; u.tVo.value = alvo[vez].texture; passo(mat, alvo[1 - vez]); vez = 1 - vez; u.tVo.value = alvo[vez].texture; u.uVk.value = 1;
  }
  return { u, LE, gravar, soltar, _: () => alvo && alvo[vez] };
})();
