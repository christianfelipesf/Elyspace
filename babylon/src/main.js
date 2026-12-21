// Elyspace — port para Babylon.js (fatia vertical): WebGPU quando existe, senão WebGL2.
// Reaproveita as ideias do jogo em Three.js: planeta procedural, halo de atmosfera, céu estrelado, Sol, nave com voo arcade,
// e os níveis de gráfico (?q=retro | desempenho | medio | ultra).
import '@babylonjs/core/Engines/WebGPU/Extensions';
import {
  Engine, WebGPUEngine, Scene, Vector3, Color3, Color4, Quaternion, Matrix, MeshBuilder, ShaderMaterial, Effect, PostProcess,
  StandardMaterial, PBRMaterial, TransformNode, UniversalCamera, DirectionalLight, HemisphericLight, GlowLayer, DefaultRenderingPipeline,
  DynamicTexture, ParticleSystem, Constants, Texture,
} from '@babylonjs/core';

const Q = new URLSearchParams(location.search).get('q') || 'medio';
const API = new URLSearchParams(location.search).get('api'); // ?api=webgl força o WebGL2
const NIVEL = ['retro', 'desempenho', 'medio', 'ultra'].includes(Q) ? Q : 'medio';
const R = 2400;                       // raio da Terra (mesma escala do jogo original)
const SUN_DIR = new Vector3(0.55, 0.25, 0.8).normalize();

// ---------- shaders (GLSL; no WebGPU o Babylon converte para WGSL sozinho) ----------
Effect.ShadersStore['planetaVertexShader'] = `
precision highp float;
attribute vec3 position; attribute vec3 normal;
uniform mat4 world; uniform mat4 worldViewProjection;
varying vec3 vP; varying vec3 vNw; varying vec3 vW;
void main(){ vP=normalize(position); vNw=normalize(mat3(world)*normal); vec4 w=world*vec4(position,1.); vW=w.xyz; gl_Position=worldViewProjection*vec4(position,1.); }`;
Effect.ShadersStore['planetaFragmentShader'] = `
precision highp float;
varying vec3 vP; varying vec3 vNw; varying vec3 vW;
uniform vec3 uSun; uniform vec3 cameraPosition; uniform float uT; uniform float uAlt;
float h3(vec3 p){ return fract(sin(dot(p,vec3(127.1,311.7,74.7)))*43758.5453); }
float n3(vec3 p){ vec3 i=floor(p),f=fract(p); f=f*f*(3.-2.*f);
  return mix(mix(mix(h3(i),h3(i+vec3(1,0,0)),f.x),mix(h3(i+vec3(0,1,0)),h3(i+vec3(1,1,0)),f.x),f.y),
             mix(mix(h3(i+vec3(0,0,1)),h3(i+vec3(1,0,1)),f.x),mix(h3(i+vec3(0,1,1)),h3(i+vec3(1,1,1)),f.x),f.y),f.z); }
float fbm(vec3 p){ return n3(p)*.5+n3(p*2.1)*.25+n3(p*4.3)*.125+n3(p*8.7)*.0625; }
void main(){
  vec3 n=normalize(vP); float h=fbm(n*3.2);
  float land=smoothstep(.5,.54,h);
  vec3 sea=mix(vec3(.01,.06,.25),vec3(.04,.22,.5),smoothstep(.2,.5,h));
  vec3 grass=mix(vec3(.08,.36,.1),vec3(.42,.36,.25),smoothstep(.58,.78,h));
  vec3 col=mix(sea,grass,land);
  col=mix(col,vec3(.92,.95,1.),smoothstep(.82,.95,abs(n.y)));                 // gelo nos polos
  float nuv=fbm(n*5.+uT*.004); col=mix(col,vec3(1.),smoothstep(.52,.72,nuv)*.85*clamp(uAlt/700.,0.,1.));   // nuvens
  float perto=1.-clamp(uAlt/900.,0.,1.); // voo baixo: relevo fino no chão (a malha do planeta é lisa)
  float det=n3(n*2400.*1.2)*.5+n3(n*2400.*4.)*.3+n3(n*2400.*14.)*.2; col*=mix(1.,.65+.7*det,perto);
  vec3 N=normalize(vNw), L=normalize(uSun), V=normalize(cameraPosition-vW);
  float nl=dot(N,L), l=clamp(nl*1.25+.08,0.,1.);
  float spec=pow(max(dot(reflect(-L,N),V),0.),120.)*(1.-land)*.45*clamp(uAlt/900.,0.,1.);
  vec3 night=vec3(.01,.012,.03)+vec3(1.,.8,.4)*land*step(.62,h3(floor(n*260.)))*.35*smoothstep(.1,-.2,nl); // luzes de cidade
  gl_FragColor=vec4(col*l+night+spec*vec3(1.,.95,.85),1.);
}`;
Effect.ShadersStore['atmoVertexShader'] = `
precision highp float;
attribute vec3 position; attribute vec3 normal; uniform mat4 world; uniform mat4 worldViewProjection;
varying vec3 vNw; varying vec3 vW;
void main(){ vNw=normalize(mat3(world)*normal); vec4 w=world*vec4(position,1.); vW=w.xyz; gl_Position=worldViewProjection*vec4(position,1.); }`;
Effect.ShadersStore['atmoFragmentShader'] = `
precision highp float;
varying vec3 vNw; varying vec3 vW; uniform vec3 uSun; uniform vec3 cameraPosition; uniform float uVis;
void main(){
  vec3 N=normalize(vNw), V=normalize(cameraPosition-vW);
  float rim=1.-abs(dot(N,V)); float l=clamp(dot(N,normalize(uSun))*1.2+.45,0.,1.);
  float a=pow(rim,3.2)*uVis*(.25+.9*l);
  vec3 c=mix(vec3(.25,.55,1.),vec3(1.,.55,.3),exp(-pow(dot(N,normalize(uSun))*3.5,2.))*.5);
  gl_FragColor=vec4(c*a,a);
}`;
Effect.ShadersStore['estrelasVertexShader'] = `
precision highp float;
attribute vec3 position; uniform mat4 worldViewProjection; varying vec3 vP;
void main(){ vP=position; gl_Position=worldViewProjection*vec4(position,1.); }`;
Effect.ShadersStore['estrelasFragmentShader'] = `
precision highp float;
varying vec3 vP; uniform float uVis; uniform vec3 uBg;
float h1(vec3 p){ return fract(sin(dot(p,vec3(12.9898,78.233,37.719)))*43758.5453); }
float n3(vec3 p){ vec3 i=floor(p),f=fract(p); f=f*f*(3.-2.*f);
  return mix(mix(mix(h1(i),h1(i+vec3(1,0,0)),f.x),mix(h1(i+vec3(0,1,0)),h1(i+vec3(1,1,0)),f.x),f.y),
             mix(mix(h1(i+vec3(0,0,1)),h1(i+vec3(1,0,1)),f.x),mix(h1(i+vec3(0,1,1)),h1(i+vec3(1,1,1)),f.x),f.y),f.z); }
vec3 camada(vec3 d,float esc,float lim){
  vec3 p=d*esc, id=floor(p), f=fract(p)-.5; float r=h1(id);
  vec3 off=(vec3(h1(id+1.7),h1(id+2.9),h1(id+4.1))-.5)*.7;
  float s=step(lim,r)*smoothstep(.16,.0,length(f-off));
  float t=h1(id+9.3); vec3 tint=mix(vec3(.7,.8,1.),vec3(1.,.85,.65),t);
  return tint*s*(.5+1.2*h1(id+5.5)); }
void main(){
  vec3 d=normalize(vP);
  vec3 c=camada(d,90.,.93)+camada(d,170.,.955)+camada(d,320.,.97);
  float band=exp(-pow(d.y*2.4+.25*sin(d.x*3.+d.z*2.),2.)); float nb=n3(d*6.)*.6+n3(d*14.)*.4; // Via Láctea
  c+=vec3(.55,.5,.7)*band*nb*.16;
  gl_FragColor=vec4(uBg+c*uVis,1.); // a esfera pinta o céu inteiro: cor do ar + estrelas (sem depender de mistura)
}`;
Effect.ShadersStore['retroFragmentShader'] = `
precision highp float;
varying vec2 vUV; uniform sampler2D textureSampler;
void main(){ vec3 c=texture2D(textureSampler,vUV).rgb; float l=dot(c,vec3(.299,.587,.114)); c=mix(vec3(l),c,1.18);
  c=clamp(floor(c*31.+.5)/31.,0.,1.); gl_FragColor=vec4(c,1.); }`; // cor de 15 bits (estilo Super Nintendo)

// ---------- motor: WebGPU se existir, senão WebGL2 ----------
async function criarMotor(canvas) {
  let motor = null, api = 'WebGL2';
  try {
    // WebGPU só se o navegador entregar um adaptador de verdade (navigator.gpu existir não basta)
    const adaptador = navigator.gpu && API !== 'webgl' ? await navigator.gpu.requestAdapter().catch(() => null) : null;
    const dispositivo = adaptador ? await adaptador.requestDevice().catch(() => null) : null; if (dispositivo) dispositivo.destroy();
    if (dispositivo && await WebGPUEngine.IsSupportedAsync) {
      motor = new WebGPUEngine(canvas, { antialias: NIVEL === 'ultra' || NIVEL === 'medio' }); await motor.initAsync(); if (!motor._device) throw new Error('dispositivo WebGPU não criado'); api = 'WebGPU';
    }
  } catch (e) { console.warn('WebGPU indisponível, usando WebGL2:', e); motor = null; }
  if (!motor) motor = new Engine(canvas, NIVEL !== 'retro' && NIVEL !== 'desempenho', { powerPreference: 'high-performance' });
  return { motor, api };
}

async function main() {
  const canvas = document.getElementById('c');
  const { motor, api } = await criarMotor(canvas);
  // resolução interna por nível (retro: 224 linhas, como o Super Nintendo)
  const alturaCss = () => canvas.clientHeight || innerHeight;
  const aplicarEscala = () => {
    const dpr = devicePixelRatio || 1;
    const lvl = NIVEL === 'retro' ? Math.max(1, alturaCss() / 224) : NIVEL === 'desempenho' ? 1.4 : NIVEL === 'ultra' ? 1 / Math.min(2, dpr) : 1 / Math.min(1.5, dpr);
    motor.setHardwareScalingLevel(lvl);
  };
  aplicarEscala(); addEventListener('resize', () => { motor.resize(); aplicarEscala(); });
  if (NIVEL === 'retro') canvas.style.imageRendering = 'pixelated';
  document.body.dataset.q = NIVEL;

  const scene = new Scene(motor); scene.clearColor = new Color4(0.01, 0.01, 0.03, 1);
  scene.skipPointerMovePicking = true; scene.autoClear = true;

  // luz: Sol direcional + fraca ambiente azulada (lado escuro legível)
  const sol = new DirectionalLight('sol', SUN_DIR.scale(-1), scene); sol.intensity = 2.2;
  const amb = new HemisphericLight('amb', new Vector3(0, 1, 0), scene); amb.intensity = 0.25; amb.groundColor = new Color3(0.05, 0.06, 0.12);

  // céu estrelado
  const ceu = MeshBuilder.CreateSphere('ceu', { diameter: 9e4, segments: 24, sideOrientation: 1 }, scene);
  const mCeu = new ShaderMaterial('ceu', scene, 'estrelas', { attributes: ['position'], uniforms: ['worldViewProjection', 'uVis', 'uBg'] });
  mCeu.backFaceCulling = false; mCeu.setFloat('uVis', 1); mCeu.disableDepthWrite = true;
  ceu.material = mCeu; ceu.infiniteDistance = true; ceu.isPickable = false; ceu.renderingGroupId = 0; ceu.alphaIndex = -1;

  // planeta + atmosfera
  const terra = MeshBuilder.CreateSphere('terra', { diameter: R * 2, segments: NIVEL === 'desempenho' || NIVEL === 'retro' ? 48 : 96 }, scene);
  const mT = new ShaderMaterial('terra', scene, 'planeta', { attributes: ['position', 'normal'], uniforms: ['world', 'worldViewProjection', 'uSun', 'cameraPosition', 'uT', 'uAlt'] });
  mT.setVector3('uSun', SUN_DIR); terra.material = mT;
  const atmo = MeshBuilder.CreateSphere('atmo', { diameter: R * 2.16, segments: 64 }, scene);
  const mA = new ShaderMaterial('atmo', scene, 'atmo', { attributes: ['position', 'normal'], uniforms: ['world', 'worldViewProjection', 'uSun', 'cameraPosition', 'uVis'],
    needAlphaBlending: true });
  mA.setVector3('uSun', SUN_DIR); mA.setFloat('uVis', 1); mA.alphaMode = Constants.ALPHA_ADD; mA.backFaceCulling = false; mA.disableDepthWrite = true;
  atmo.material = mA; atmo.isPickable = false; atmo.renderingGroupId = 0;

  // Sol visível
  const solMesh = MeshBuilder.CreateSphere('solMesh', { diameter: 1400, segments: 24 }, scene);
  const mS = new StandardMaterial('solMat', scene); mS.emissiveColor = new Color3(1, 0.92, 0.7); mS.disableLighting = true; solMesh.material = mS;
  solMesh.position = SUN_DIR.scale(60000); solMesh.isPickable = false;

  // ---------- nave ----------
  const nave = new TransformNode('nave', scene);
  const casco = new PBRMaterial('casco', scene); casco.albedoColor = new Color3(0.18, 0.32, 0.65); casco.metallic = 0.85; casco.roughness = 0.28;
  const painel = new PBRMaterial('painel', scene); painel.albedoColor = new Color3(0.08, 0.14, 0.32); painel.metallic = 0.7; painel.roughness = 0.2;
  const vidro = new PBRMaterial('vidro', scene); vidro.albedoColor = new Color3(0.5, 0.85, 1); vidro.metallic = 0.1; vidro.roughness = 0.04; vidro.alpha = 0.7;
  const fus = MeshBuilder.CreateCylinder('fus', { diameterTop: 0.1, diameterBottom: 1.8, height: 8, tessellation: 28 }, scene);
  fus.rotation.x = Math.PI / 2; fus.parent = nave; fus.material = casco;      // nariz para +Z
  const asaE = MeshBuilder.CreateBox('asaE', { width: 7, height: 0.14, depth: 3.2 }, scene); asaE.position.set(-4.1, 0, -1.6); asaE.rotation.z = 0.05; asaE.parent = nave; asaE.material = painel;
  const asaD = asaE.clone('asaD'); asaD.position.x = 4.1; asaD.rotation.z = -0.05; asaD.parent = nave;
  const deriva = MeshBuilder.CreateBox('deriva', { width: 0.14, height: 1.8, depth: 1.8 }, scene); deriva.position.set(0, 1.1, -3.2); deriva.parent = nave; deriva.material = painel;
  const cup = MeshBuilder.CreateSphere('cup', { diameter: 1.1, segments: 16 }, scene); cup.scaling.set(0.9, 0.6, 1.7); cup.position.set(0, 0.55, 0.6); cup.parent = nave; cup.material = vidro;
  const motores = [];
  for (const x of [-0.9, 0.9]) {
    const m = MeshBuilder.CreateCylinder('mot', { diameter: 0.8, height: 1.6, tessellation: 16 }, scene); m.rotation.x = Math.PI / 2; m.position.set(x, -0.1, -3.4); m.parent = nave; m.material = painel; motores.push(m);
  }
  // chama dos motores (partículas)
  const tx = new DynamicTexture('brilho', 64, scene, false); { const c = tx.getContext(); const g = c.createRadialGradient(32, 32, 0, 32, 32, 32); g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.4, 'rgba(255,200,120,.5)'); g.addColorStop(1, 'rgba(255,120,40,0)'); c.fillStyle = g; c.fillRect(0, 0, 64, 64); tx.update(); }
  const chamas = motores.map((m, i) => {
    const ps = new ParticleSystem('chama' + i, NIVEL === 'desempenho' || NIVEL === 'retro' ? 80 : 240, scene); ps.particleTexture = tx; ps.emitter = m;
    ps.minEmitBox = new Vector3(0, -0.8, 0); ps.maxEmitBox = new Vector3(0, -0.8, 0);
    ps.color1 = new Color4(1, 0.9, 0.6, 1); ps.color2 = new Color4(1, 0.45, 0.15, 1); ps.colorDead = new Color4(0.3, 0.1, 0.05, 0);
    ps.minSize = 0.5; ps.maxSize = 1.1; ps.minLifeTime = 0.12; ps.maxLifeTime = 0.3; ps.emitRate = 160; ps.blendMode = ParticleSystem.BLENDMODE_ADD;
    ps.direction1 = new Vector3(-0.1, -1, -0.1); ps.direction2 = new Vector3(0.1, -1, 0.1); ps.minEmitPower = 6; ps.maxEmitPower = 12; ps.updateSpeed = 0.02;
    ps.isLocal = false; ps.start(); return ps;
  });

  // ---------- câmera e voo arcade ----------
  const cam = new UniversalCamera('cam', new Vector3(0, R + 700, -30), scene); cam.fov = 1.1; cam.minZ = 0.3; cam.maxZ = 2e5; cam.inputs.clear();
  const pos = new Vector3(0, R + 500, 0), q = Quaternion.RotationAxis(new Vector3(1, 0, 0), 0.42); // começa a 500 m, proa levemente para baixo
  let vel = 120, yawIn = 0, pitchIn = 0, rollIn = 0, acel = 0;
  const teclas = new Set(); addEventListener('keydown', e => teclas.add(e.code)); addEventListener('keyup', e => teclas.delete(e.code));
  let ptr = { x: 0, y: 0, on: false };
  canvas.addEventListener('pointerdown', e => { ptr.on = true; canvas.setPointerCapture(e.pointerId); });
  canvas.addEventListener('pointerup', () => { ptr.on = false; ptr.x = ptr.y = 0; });
  canvas.addEventListener('pointermove', e => { if (!ptr.on && e.pointerType === 'mouse') { ptr.x = (e.clientX / innerWidth - 0.5) * 2; ptr.y = (e.clientY / innerHeight - 0.5) * 2; return; } if (ptr.on) { ptr.x = (e.clientX / innerWidth - 0.5) * 2; ptr.y = (e.clientY / innerHeight - 0.5) * 2; } });
  const elV = document.getElementById('v'), elA = document.getElementById('a'), elQ = document.getElementById('q');
  elQ.textContent = `${api} · ${NIVEL}`;

  // pós-processamento por nível
  if (NIVEL === 'retro') { new PostProcess('retro', 'retro', [], null, 1, cam, Texture.NEAREST_SAMPLINGMODE, motor); }
  else if (NIVEL === 'ultra') {
    const pipe = new DefaultRenderingPipeline('pipe', true, scene, [cam]); pipe.bloomEnabled = true; pipe.bloomThreshold = 0.8; pipe.bloomWeight = 0.5; pipe.bloomKernel = 48; pipe.fxaaEnabled = true;
    pipe.imageProcessingEnabled = true; pipe.imageProcessing.toneMappingEnabled = true; pipe.imageProcessing.exposure = 0.8; pipe.imageProcessing.contrast = 1.15;
  }

  const fwd = new Vector3(), up = new Vector3(), tmpQ = new Quaternion(), m = new Matrix();
  let t0 = performance.now(), tt = 0;
  scene.onBeforeRenderObservable.add(() => {
    const dt = Math.min(0.05, motor.getDeltaTime() / 1000); tt += dt;
    // entrada: mouse/toque governam proa; A/D rolam; W/S aceleram
    const k = (a, b) => (teclas.has(a) ? 1 : 0) - (teclas.has(b) ? 1 : 0);
    yawIn += ((ptr.x * 1.2 + 0) - yawIn) * Math.min(1, 4 * dt); pitchIn += ((ptr.y * 1.0) - pitchIn) * Math.min(1, 4 * dt); rollIn += (k('KeyD', 'KeyA') - rollIn) * Math.min(1, 5 * dt);
    acel = k('KeyW', 'KeyS') + (teclas.has('ShiftLeft') ? 2 : 0);
    vel = Math.max(40, Math.min(900, vel + acel * 160 * dt)); if (!acel) vel += (120 - vel) * Math.min(1, 0.4 * dt);
    // gira em torno dos eixos locais da nave
    Quaternion.RotationAxisToRef(new Vector3(0, 1, 0), yawIn * 1.1 * dt, tmpQ); q.multiplyInPlace(tmpQ);
    Quaternion.RotationAxisToRef(new Vector3(1, 0, 0), pitchIn * 0.9 * dt, tmpQ); q.multiplyInPlace(tmpQ);
    Quaternion.RotationAxisToRef(new Vector3(0, 0, 1), -rollIn * 1.4 * dt, tmpQ); q.multiplyInPlace(tmpQ); q.normalize();
    q.toRotationMatrix(m); Vector3.TransformNormalToRef(new Vector3(0, 0, 1), m, fwd); Vector3.TransformNormalToRef(new Vector3(0, 1, 0), m, up);
    pos.addInPlace(fwd.scale(vel * dt));
    // superfície: não atravessa o planeta
    const d = pos.length(), alt = d - R;
    if (alt < 6) { pos.scaleInPlace((R + 6) / d); vel *= 0.98; }
    nave.position.copyFrom(pos); nave.rotationQuaternion = q;
    // câmera atrás e acima
    const alvoCam = pos.subtract(fwd.scale(16)).addInPlace(up.scale(4.5)); cam.position.copyFromFloats(alvoCam.x, alvoCam.y, alvoCam.z); cam.upVector = up; cam.setTarget(pos.add(fwd.scale(20)));
    // céu muda com a altitude (azul do ar → preto do espaço)
    const ar = Math.max(0, Math.min(1, 1 - alt / 1400)), l = Math.max(0, Math.min(1, pos.normalizeToNew().dot(SUN_DIR) * 2 + 0.3));
    const cr = 0.03 + 0.5 * ar * l, cg = 0.05 + 0.7 * ar * l, cb = 0.1 + 1.0 * ar * l; scene.clearColor = new Color4(cr, cg, cb, 1); mCeu.setVector3('uBg', new Vector3(cr, cg, cb));
    mCeu.setFloat('uVis', 1 - ar * l * 0.95); mT.setVector3('cameraPosition', cam.position); mT.setFloat('uT', tt); mT.setFloat('uAlt', alt); mA.setVector3('cameraPosition', cam.position);
    mA.setFloat('uVis', 1);
    chamas.forEach(ps => { ps.emitRate = 80 + Math.min(1, vel / 400) * 200; });
    elV.textContent = Math.round(vel); elA.textContent = Math.max(0, Math.round(alt));
  });
  motor.runRenderLoop(() => scene.render());
  window.ELY = { motor, scene, pos, q, cam, NIVEL, api };
}
main();
