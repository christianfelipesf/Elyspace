'use strict';
/* ============================================================
   MÓDULO: Protecao — o campo protetor da nave em zonas de perigo (superfície do Sol, buracos negros, pulsares, quasares)
   Não é dobra e não depende do propulsor: acende sozinho quando o perigo chega e fica enquanto durar. Visual próprio, bem
   diferente da bolha de dobra: uma casca de células hexagonais douradas que gira em volta da nave, dois anéis orbitando em
   sentidos contrários e um brilho mais forte no lado de onde vem o perigo.
   ============================================================ */
const Protecao = (() => {
  const { scene } = Cena;
  const VS = 'varying vec3 vP,vW,vV;void main(){vP=position;vW=normalize(mat3(modelMatrix)*normal);vec4 mv=modelViewMatrix*vec4(position,1.);vV=-mv.xyz;gl_Position=projectionMatrix*mv;}';
  const FS = `uniform float uK,uT;uniform mat3 uRot;uniform vec3 uDir;uniform float uHas;varying vec3 vP,vW,vV;
vec3 h3(vec3 p){p=vec3(dot(p,vec3(127.1,311.7,74.7)),dot(p,vec3(269.5,183.3,246.1)),dot(p,vec3(113.5,271.9,124.6)));return fract(sin(p)*43758.5453);}
void main(){vec3 n=normalize(vP);vec3 p=uRot*n*3.4;vec3 ip=floor(p),fp=fract(p);float d1=9.,d2=9.,id=0.;
for(int i=-1;i<=1;i++)for(int j=-1;j<=1;j++)for(int k=-1;k<=1;k++){vec3 g=vec3(float(i),float(j),float(k));vec3 o=h3(ip+g);vec3 r=g+o-fp;float d=dot(r,r);if(d<d1){d2=d1;d1=d;id=o.x;}else if(d<d2)d2=d;}
float e=1.-smoothstep(0.,.11,sqrt(d2)-sqrt(d1));
float onda=.5+.5*sin(uT*2.4-n.y*6.+id*6.28);
float rim=pow(1.-abs(dot(normalize(vW),normalize(vV))),2.2);
float f=uHas*pow(max(dot(normalize(vW),uDir),0.),2.5);
float a=uK*(e*(.35+.65*onda)*(.8+f*1.4)+rim*.5+id*.05*onda+f*.35);
vec3 c=mix(vec3(1.,.62,.16),vec3(1.,.93,.65),e*onda+f*.6);
gl_FragColor=vec4(c*a,1.);}`;
  const mat = new THREE.ShaderMaterial({ vertexShader: VS, fragmentShader: FS, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, fog: false,
    uniforms: { uK: { value: 0 }, uT: { value: 0 }, uRot: { value: new THREE.Matrix3() }, uDir: { value: new THREE.Vector3(0, 1, 0) }, uHas: { value: 0 } } });
  const casca = new THREE.Mesh(new THREE.SphereGeometry(1, Cena.lite ? 28 : 48, Cena.lite ? 18 : 30), mat); casca.scale.set(10.5, 7.5, 15.5); casca.frustumCulled = false; casca.renderOrder = 7; casca.visible = false; scene.add(casca);
  const mAn = new THREE.MeshBasicMaterial({ color: 0xffc860, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, fog: false });
  const mkAnel = (r, incl, v) => { const g = new THREE.Group(), m = new THREE.Mesh(new THREE.TorusGeometry(r, .09, 6, 90), mAn); m.rotation.x = incl; g.add(m); g.visible = false; scene.add(g); return { g, v }; };
  const aneis = [mkAnel(14.5, 1.15, 1.3), mkAnel(12.5, .45, -1.8)];
  const eixo = new THREE.Vector3(.3, 1, .15).normalize(), _d = new THREE.Vector3(), _m = new THREE.Matrix4(); let ang = 0;
  function atualizar(s) {
    const k = s.k; const on = k > .02; casca.visible = on; for (const a of aneis) a.g.visible = on;
    if (!on) return;
    ang += s.dt * .9; _m.makeRotationAxis(eixo, ang); mat.uniforms.uRot.value.setFromMatrix4(_m);
    mat.uniforms.uK.value = k; mat.uniforms.uT.value = s.t; mAn.opacity = .75 * k;
    casca.position.copy(s.pos); casca.quaternion.copy(s.q);
    if (s.dir) { _d.copy(s.dir).sub(s.pos).normalize(); mat.uniforms.uDir.value.copy(_d); mat.uniforms.uHas.value = 1; } else mat.uniforms.uHas.value = 0;
    for (const a of aneis) { a.g.position.copy(s.pos); a.g.rotation.y += s.dt * a.v; a.g.rotation.z += s.dt * a.v * .35; }
  }
  return { atualizar };
})();
