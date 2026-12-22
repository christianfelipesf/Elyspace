// Elyspace — port para Babylon.js: WebGPU quando existe, senão WebGL2.
// Item 1 do roteiro: escala de mundo, origem flutuante e Sistema Solar real (Sol, 11 corpos, anel de Saturno, radar, dobra, piloto automático).
// Origem flutuante: posições do mundo são números JS (dupla precisão); a nave e a câmera ficam SEMPRE na origem e cada corpo é
// colocado em (posição do corpo − posição da nave). Corpos além de LIM viram "impostores" (mesma direção e tamanho angular, mais perto).
import '@babylonjs/core/Engines/WebGPU/Extensions';
import {
  Engine, WebGPUEngine, Scene, Vector3, Color3, Color4, Quaternion, Matrix, MeshBuilder, ShaderMaterial, PostProcess,
  PBRMaterial, TransformNode, UniversalCamera, DirectionalLight, HemisphericLight, DefaultRenderingPipeline,
  DynamicTexture, ParticleSystem, Constants, Texture, Mesh, ReflectionProbe,
} from '@babylonjs/core';
import './shaders.js';
import { criarNave } from './nave.js';
import { criarJogo } from './jogo.js';
import { criarProfundo } from './profundo.js';
import { criarAlien } from './alien.js';
import { criarSistemas } from './sistemas.js';
import { criarGlobo } from './globo.js';
import { criarEntorno } from './entorno.js';
import { THREE } from './tres.js';
import { criarTrilha } from './trilha.js';
import { criarFenomenos } from './fenomenos.js';
import { criarRadar } from './radar.js';
import { criarPortais } from './portal.js';
import { criarAudio } from './audio.js';
import { criarAlertas } from './alertas.js';
import { C, fmtKm, fmtLuz } from './config.js';
import { criarPosicoes } from './corpos.js';

const QS = new URLSearchParams(location.search);
const Q = QS.get('q') || (matchMedia('(pointer:coarse)').matches ? 'desempenho' : 'medio'); // celular começa leve; o menu troca
const API = QS.get('api'); // WebGPU quando o aparelho tem; ?api=webgl força o WebGL2
const NIVEL = ['retro', 'desempenho', 'medio', 'ultra'].includes(Q) ? Q : 'medio';

const BASE = document.currentScript ? new URL('gpu/', document.currentScript.src).href : 'dist/gpu/'; // conversores de shader hospedados junto com o jogo
async function criarMotor(canvas) {
  let motor = null, api = 'WebGL2';
  try {
    const adaptador = navigator.gpu && API !== 'webgl' && !sessionStorage.getItem('elySemGPU') ? await navigator.gpu.requestAdapter({ powerPreference: 'high-performance' }).catch(() => null) : null;
    const dispositivo = adaptador ? await adaptador.requestDevice().catch(() => null) : null; if (dispositivo) dispositivo.destroy();
    if (dispositivo && await WebGPUEngine.IsSupportedAsync) {
      motor = new WebGPUEngine(canvas, { antialias: NIVEL === 'ultra' || NIVEL === 'medio', powerPreference: 'high-performance' });
      await motor.initAsync({ jsPath: BASE + 'glslang.js', wasmPath: BASE + 'glslang.wasm' }, { jsPath: BASE + 'twgsl.js', wasmPath: BASE + 'twgsl.wasm' }); if (!motor._device) throw new Error('dispositivo WebGPU não criado'); api = 'WebGPU';
    }
  } catch (e) { console.warn('WebGPU indisponível, usando WebGL2:', e); motor = null; const novo = canvas.cloneNode(); canvas.replaceWith(novo); canvas = novo; } // um canvas que já foi WebGPU não vira WebGL2: troca por outro
  if (!motor) motor = new Engine(canvas, NIVEL !== 'retro' && NIVEL !== 'desempenho', { powerPreference: 'high-performance' });
  return { motor, api, canvas };
}

const sub = (a, b) => ({ x: a.x - b.x, y: a.y - b.y, z: a.z - b.z });
const len = v => Math.hypot(v.x, v.y, v.z);
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));

async function main() {
  const { motor, api, canvas } = await criarMotor(document.getElementById('c'));
  if (api === 'WebGPU') addEventListener('error', e => { // quebrou no meio do jogo: volta uma vez em WebGL2 em vez de deixar a tela preta
    if (!e.error || sessionStorage.getItem('elySemGPU')) return; sessionStorage.setItem('elySemGPU', '1'); location.reload(); });
  const alturaCss = () => canvas.clientHeight || innerHeight;
  const aplicarEscala = () => {
    const dpr = devicePixelRatio || 1;
    motor.setHardwareScalingLevel(NIVEL === 'retro' ? Math.max(1, alturaCss() / 224) : NIVEL === 'desempenho' ? 1.4 : NIVEL === 'ultra' ? 1 / Math.min(2, dpr) : 1 / Math.min(1.5, dpr));
  };
  aplicarEscala(); addEventListener('resize', () => { motor.resize(); aplicarEscala(); });
  if (NIVEL === 'retro') canvas.style.imageRendering = 'pixelated';
  document.body.classList.toggle('retro', NIVEL === 'retro');

  const scene = new Scene(motor); scene.clearColor = new Color4(0.01, 0.01, 0.03, 1); scene.skipPointerMovePicking = true;
  const mundo = criarPosicoes();                       // Terra na origem, em dupla precisão
  const alvos = mundo.corpos.slice();
  const SOL = { nome: 'Sol', R: C.solR, p: mundo.sol, cor: '#ffd27a', tipo: -1 }; alvos.push(SOL);

  const sol = new DirectionalLight('sol', new Vector3(0, 0, -1), scene); sol.intensity = 2.2;
  const amb = new HemisphericLight('amb', new Vector3(0, 1, 0), scene); amb.intensity = 0.25; amb.groundColor = new Color3(0.05, 0.06, 0.12);

  // céu estrelado (grupo 0: desenhado antes; os demais vêm no grupo 1, depois de limpar a profundidade)
  const ceu = MeshBuilder.CreateSphere('ceu', { diameter: 9e4, segments: 24, sideOrientation: Mesh.BACKSIDE }, scene);
  const mCeu = new ShaderMaterial('ceu', scene, 'estrelas', { attributes: ['position'], uniforms: ['worldViewProjection', 'uVis', 'uBg'] });
  const skyV = new Vector3(0.01, 0.012, 0.03); mCeu.setVector3('uBg', skyV); mCeu.backFaceCulling = false; mCeu.setFloat('uVis', 1); mCeu.disableDepthWrite = true;
  ceu.material = mCeu; ceu.infiniteDistance = true; ceu.isPickable = false; ceu.renderingGroupId = 0;

  // ---------- corpos (shaders, relevo, nuvens e vegetação do original) ----------
  const novo = (m, g = 1) => { m.renderingGroupId = g; m.isPickable = false; m.alwaysSelectAsActiveMesh = true; return m; };
  const GL = criarGlobo(scene, NIVEL);
  for (const b of mundo.corpos) { b.seed = mundo.corpos.indexOf(b) * 1.7; const s = sub(mundo.sol, b.p), d = len(s); b.sunV = new Vector3(s.x / d, s.y / d, s.z / d); if (b.centro) GL.iniciarTerra(b); else GL.corpo(b); }
  // Sol
  SOL.mesh = novo(MeshBuilder.CreateSphere('Sol', { diameter: 2, segments: 48 }, scene));
  const mSol = GL.materialSol(); SOL.mesh.material = mSol;
  SOL.corona = novo(MeshBuilder.CreatePlane('corona', { size: 2 }, scene)); SOL.corona.billboardMode = Mesh.BILLBOARDMODE_ALL;
  const mCor = new ShaderMaterial('corona', scene, 'corona', { attributes: ['position', 'uv'], uniforms: ['worldViewProjection', 'uCor', 'uK'], needAlphaBlending: true });
  mCor.setVector3('uCor', new Vector3(1, 0.85, 0.52)); mCor.setFloat('uK', 1); mCor.alphaMode = Constants.ALPHA_ADD; mCor.backFaceCulling = false; mCor.disableDepthWrite = true; SOL.corona.material = mCor;

  // ---------- nave detalhada (sempre na origem) ----------
  const N = criarNave(scene, { nivel: NIVEL }); const nave = N.raiz; const motores = N.bocais;
  let cabine = false;
  if (NIVEL === 'medio' || NIVEL === 'ultra') {   // reflexo do espaço no metal (cubo fotografado em volta da nave)
    const sonda = new ReflectionProbe('sonda', NIVEL === 'ultra' ? 256 : 64, scene, true); sonda.renderList.push(ceu); alvos.forEach(b => { if (b.mesh) sonda.renderList.push(b.mesh); });
    sonda.refreshRate = NIVEL === 'ultra' ? 4 : 12; scene.environmentTexture = sonda.cubeTexture; scene.environmentIntensity = 1;
  }
  N.raiz.getChildMeshes().forEach(m => { m.renderingGroupId = 1; });

  const AU = criarAudio(), AA = criarAlertas();
  const J = criarJogo(scene, mundo, alvos, SOL, n => AU.ev(n));
  const EN = criarEntorno(scene, NIVEL, alvos, SOL, mundo.corpos.find(b => b.centro)), TE = GL, PF = criarProfundo(scene, alvos, SOL), SI = criarSistemas(scene, alvos), AL = criarAlien(scene, J.aviso), PT = criarPortais(scene, mundo, alvos, J.aviso);
  const FE = criarFenomenos(scene, NIVEL, { alvos, SOL, J, campos: EN.campos }), REL = EN.REL;
  { const mudar = AU.alternarMudo; AU.alternarMudo = () => { const m = mudar(); FE.AX.mutar(m); return m; }; }
  // ---------- câmera e voo ----------
  const cam = new UniversalCamera('cam', new Vector3(0, 4, -16), scene); cam.fov = 1.2217; cam.minZ = 0.4; cam.maxZ = 4.5e5; cam.inputs.clear();
  // ponto de partida do original: terra verde perto da costa, montanhas à vista, Sol de lado, 110 u acima do chão
  const pos = { x: 0, y: 0, z: 0 }, q = new Quaternion(); // posição da nave em dupla precisão
  function nascer() { const { dir: d, rumo: r } = GL.partida(mundo.sol), h = C.terraR + GL.Planetas.alturaMalha(d.x, d.y, d.z) + 110, u = new Vector3(d.x, d.y, d.z), f = new Vector3(r.x, r.y, r.z).normalize(); pos.x = d.x * h; pos.y = d.y * h; pos.z = d.z * h; Quaternion.RotationQuaternionFromAxisToRef(Vector3.Cross(u, f), u, f, q); }
  nascer(); J.iniciar(GL.Planetas.alturaMalha); J.recomecar(pos, Vector3.TransformNormal(new Vector3(0, 0, 1), q.toRotationMatrix(new Matrix())), 40);
  const renascer = () => { nascer(); FE.reiniciar(); vel = 40; piloto = dobra = olharLivre = curvaOn = false; Pprev = null; camQ.copyFrom(q); lookQ.copyFrom(q); J.recomecar(pos, Vector3.TransformNormal(new Vector3(0, 0, 1), q.toRotationMatrix(new Matrix())), 40); };
  let vel = 40, rollIn = 0, dobra = false, piloto = false, iAlvo = alvos.indexOf(SOL);
  let pausa = QS.get('menu') !== '0';
  const elMenu = document.getElementById('menu');
  // tutorial interativo (só na primeira vez): cada passo espera você fazer a ação
  const tutOn = !localStorage.getItem('elyBabylonTut'); let tutI = 0, tutT = 0, moveu = false;
  const elTut = document.createElement('div'); elTut.id = 'tut'; document.body.appendChild(elTut);
  const TUT = [['Mova o mouse (ou A/D/W/S) para guiar a nave', () => moveu], ['Segure ESPAÇO para acelerar com o foguete', () => vel > 110], ['Atravesse um anel para pontuar', () => J.S.pontos > 0], ['Vá ao espaço e segure o foguete 1 s: bolha de dobra', () => dobra], ['Tab escolhe um destino; G pilota sozinho', () => piloto || iAlvo !== alvos.indexOf(SOL)]];
  const TUTQ = ['Arraste o dedo para guiar a nave', 'Segure ▲ para acelerar com o foguete', 'Atravesse um anel para pontuar', 'Vá ao espaço e segure ▲ por 1 s: bolha de dobra', '⌖ escolhe um destino; ✦ pilota sozinho'];
  const tutAtualizar = dt => { if (!tutOn || tutI >= TUT.length || pausa) { if (tutI >= TUT.length) elTut.style.display = 'none'; return; } elTut.style.display = 'block'; elTut.textContent = '▶ ' + (tutI + 1) + '/' + TUT.length + ' · ' + (toque ? TUTQ[tutI] : TUT[tutI][0] + ' · (K pula)'); if (TUT[tutI][1]()) { tutI++; if (tutI >= TUT.length) { localStorage.setItem('elyBabylonTut', '1'); J.aviso('✔ tutorial concluído'); } } };
  const iniciar = () => {
    pausa = false; elMenu.style.display = 'none'; AU.iniciar(); if (!toque) try { canvas.requestPointerLock && canvas.requestPointerLock(); } catch (_) {} };
  elMenu.style.display = pausa ? 'flex' : 'none';
  document.getElementById('jogar').onclick = iniciar;
  document.querySelectorAll('#menu [data-q]').forEach(a => { a.onclick = () => { QS.set('q', a.dataset.q); QS.set('menu', '0'); location.search = QS.toString(); }; if (a.dataset.q === NIVEL) a.classList.add('on'); });
  document.querySelectorAll('#menu [data-api]').forEach(a => { a.classList.toggle('on', (a.dataset.api === 'webgl') === (api === 'WebGL2')); a.onclick = () => { sessionStorage.removeItem('elySemGPU'); if (a.dataset.api) QS.set('api', a.dataset.api); else QS.delete('api'); QS.set('menu', '0'); location.search = QS.toString(); }; });
  const lerRank = () => { try { return JSON.parse(localStorage.getItem('elyBabylonRank') || '[]'); } catch (_) { return []; } };
  const melhor = Math.max(0, ...lerRank());
  const mostrarRank = () => { const r = lerRank(); document.getElementById('melhor').innerHTML = r.length ? 'Ranking: ' + r.map((v, i) => (i + 1) + '. ' + v).join(' · ') + ' pts' : ''; }; mostrarRank();
  const salvarRank = () => { const p = J.S.pontos; if (p > 0) { const r = lerRank(); r.push(p); r.sort((a, b) => b - a); localStorage.setItem('elyBabylonRank', JSON.stringify([...new Set(r)].slice(0, 5))); J.S.pontos = 0; J.S.combo = 0; mostrarRank(); } };
  addEventListener('pagehide', () => { const p = J.S.pontos; if (p > 0) { const r = lerRank(); r.push(p); r.sort((a, b) => b - a); localStorage.setItem('elyBabylonRank', JSON.stringify([...new Set(r)].slice(0, 5))); } });
  let ptrOn = false;
  const teclas = new Set();
  // toque: mesmos botões do original (▲ foguete; ⌖ alvo; ✦ piloto; foto; ⚙ pausa) e atalhos no menu
  const toque = matchMedia('(pointer:coarse)').matches, EL = id => document.getElementById(id), tecla = c => { dispatchEvent(new KeyboardEvent('keydown', { code: c })); dispatchEvent(new KeyboardEvent('keyup', { code: c })); };
  EL('b').onpointerdown = e => { tb = true; piloto = false; AU.iniciar(); try { EL('b').setPointerCapture(e.pointerId); } catch (_) {} }; EL('b').onpointerup = EL('b').onpointercancel = EL('b').onlostpointercapture = () => { tb = false; };
  for (const [id, c] of [['bt', 'Tab'], ['bp', 'KeyG'], ['bfoto', 'KeyC'], ['bo', 'KeyP'], ['bv', 'KeyV'], ['bs', 'KeyM'], ['bc', 'KeyH']]) EL(id).onclick = e => { e.currentTarget.blur(); tecla(c); EL('bv').classList.toggle('on', cabine); };
  EL('bf').onclick = () => { const d = document, r = d.documentElement; if (d.fullscreenElement) d.exitFullscreen(); else if (r.requestFullscreen) r.requestFullscreen().then(() => screen.orientation && screen.orientation.lock && screen.orientation.lock('landscape').catch(() => {})).catch(() => {}); };
  addEventListener('keydown', e => {
    teclas.add(e.code); AU.iniciar(); if (['KeyA', 'KeyD', 'KeyW', 'KeyS'].includes(e.code)) moveu = true;
    if (e.code === 'Escape' || e.code === 'KeyP') { pausa = !pausa; if (pausa) { const p = J.S.pontos; if (p > 0) { const r = lerRank(); r.push(p); r.sort((a, b) => b - a); localStorage.setItem('elyBabylonRank', JSON.stringify([...new Set(r)].slice(0, 5))); mostrarRank(); } } elMenu.style.display = pausa ? 'flex' : 'none'; }
    if (e.code === 'KeyM') J.aviso(AU.alternarMudo() ? '🔇 Som desligado' : '🔊 Som ligado');
    if (e.code === 'KeyV') { cabine = !cabine; N.modo(cabine);  cam.minZ = cabine ? 0.05 : 0.4; }
    if (e.code === 'KeyK' && tutOn && tutI < TUT.length) { tutI++; if (tutI >= TUT.length) localStorage.setItem('elyBabylonTut', '1'); } else if (e.code === 'KeyK') { relat = !relat; J.aviso(relat ? '⚛ Modo relativístico ligado (segure o foguete: acelera até 0,995 c)' : 'Modo relativístico desligado'); if (!relat) vel = 60; }
    if (e.code === 'Space') e.preventDefault();
    if (['KeyA', 'KeyD', 'KeyW', 'KeyS', 'ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].includes(e.code)) piloto = false;
    if (e.code === 'Tab') { e.preventDefault(); iAlvo = (iAlvo + 1) % alvos.length; }
    if (e.code === 'KeyG') ligarPiloto();
  });
  addEventListener('keyup', e => teclas.delete(e.code));
  // controles iguais aos do jogo original: o mouse (preso ao clicar) ou o arrasto do dedo guiam a proa; A/D guinam, W/S mergulham/sobem;
  // ESPAÇO / Shift / botão direito / botão 🚀 = foguete (segurar no espaço carrega a dobra); X sai da dobra; no vácuo sem o foguete: olhar livre.
  let mouseR = false, tb = false, olharLivre = false, curvaOn = false, curvaT = 0, curvaAng = 0, boostSeg = 0, yawAcc = 0, infl = 0;
  const lookQ = q.clone(), camQ = q.clone(), radial = new Vector3(0, 1, 0), rPrev = new Vector3(0, 1, 0); let Pprev = null;
  const rotL = (Q, ax, a) => { Quaternion.RotationAxisToRef(ax, a, tmpQ); Q.multiplyInPlace(tmpQ); Q.normalize(); };
  const girarVista = (ay, ap) => { rotL(lookQ, YY, ay); rotL(lookQ, XX, ap); };
  function yawNave(a) { rotL(q, YY, a); yawAcc += a; }
  function pitchNave(a) { // não passa da vertical perto de um mundo (o controle nunca inverte)
    const s0 = Math.abs(Vector3.Dot(fwd, radial)); qBack.copyFrom(q); rotL(q, XX, a); q.toRotationMatrix(mat); Vector3.TransformNormalToRef(ZZ, mat, tmpF);
    const s1 = Math.abs(Vector3.Dot(tmpF, radial)); if (infl > .3 && s1 > .985 && s1 > s0) q.copyFrom(qBack);
  }
  const guiar = (dx, dy, s) => { piloto = false; moveu = true; if (olharLivre || curvaOn) girarVista(dx * s, dy * s); else { yawNave(dx * s); pitchNave(dy * s); } };
  const ult = { x: 0, y: 0 }; let dedo = null;
  canvas.addEventListener('contextmenu', e => e.preventDefault());
  canvas.addEventListener('pointerdown', e => {
    if (pausa) return; if (e.pointerType === 'mouse') { if (e.button === 2) mouseR = true; else { ptrOn = true; try { canvas.requestPointerLock && canvas.requestPointerLock(); } catch (_) {} } } else { if (dedo !== null) return; dedo = e.pointerId; ptrOn = true; ult.x = e.clientX; ult.y = e.clientY; }
    try { canvas.setPointerCapture(e.pointerId); } catch (_) {}
  });
  const soltou = e => { if (e.pointerType === 'mouse' || e.pointerId === dedo) { ptrOn = false; dedo = null; } if (e.button === 2) mouseR = false; }; addEventListener('pointerup', soltou); addEventListener('pointercancel', soltou);
  addEventListener('pointermove', e => {
    if (pausa) return;
    if (e.pointerType === 'mouse') { if (document.pointerLockElement || ptrOn) guiar(e.movementX, e.movementY, .0022); }
    else if (e.pointerId === dedo) { guiar(e.clientX - ult.x, e.clientY - ult.y, .0045); ult.x = e.clientX; ult.y = e.clientY; }
  });
  document.addEventListener('pointerlockchange', () => { if (!document.pointerLockElement && !pausa) { pausa = true; elMenu.style.display = 'flex'; } }); // Esc solta o mouse: pausa, como no original
  const elV = document.getElementById('v'), elUn = document.getElementById('un'), elA = document.getElementById('a'), elAu = document.getElementById('au'), elDest = document.getElementById('dest'), elFogo = document.getElementById('fogo'), elFlash = document.getElementById('flash'), setT = (e, t) => { if (e.textContent !== t) e.textContent = t; };
  document.getElementById('q').textContent = `Babylon.js · ${api} · ${NIVEL}`;
  // projeta um ponto relativo à nave na tela; com `sempre`, devolve também o que está atrás (o radar põe na borda)
  const projetar = (v, sempre) => { const m = scene.getTransformMatrix().m, w = v.x * m[3] + v.y * m[7] + v.z * m[11] + m[15], atras = w <= 0; if (atras && !sempre) return null; const x = (v.x * m[0] + v.y * m[4] + v.z * m[8] + m[12]) / (w || 1e-6), y = (v.x * m[1] + v.y * m[5] + v.z * m[9] + m[13]) / (w || 1e-6); return { x: (x * .5 + .5) * innerWidth, y: (.5 - y * .5) * innerHeight, atras }; };
  const RD = criarRadar(alvos, projetar);
  const limpar = () => document.body.classList.toggle('clean'), ligarPiloto = () => { piloto = !piloto; dobra = false; if (!piloto) vel = 60; for (const i of ['bpDesk', 'bp']) document.getElementById(i).classList.toggle('on', piloto); };
  let querFoto = false; const foto = () => { querFoto = true; }; document.getElementById('bcDesk').onclick = e => { e.currentTarget.blur(); limpar(); }; document.getElementById('bpDesk').onclick = e => { e.currentTarget.blur(); ligarPiloto(); }; document.getElementById('bfotoDesk').onclick = e => { e.currentTarget.blur(); foto(); };
  addEventListener('keydown', e => { if (e.repeat) return; if (e.code === 'KeyH') limpar(); if (e.code === 'KeyC') foto(); });

  let pipeBrilho = null;
  if (NIVEL === 'retro') { new PostProcess('retro', 'retro', [], null, 1, cam, Texture.NEAREST_SAMPLINGMODE, motor); }
  else if (NIVEL === 'ultra') {
    const pipe = new DefaultRenderingPipeline('pipe', true, scene, [cam]); pipe.bloomEnabled = true; pipe.bloomThreshold = 0.82; pipe.bloomWeight = 0.5; pipe.bloomKernel = 48; pipe.fxaaEnabled = true;
    pipe.imageProcessingEnabled = false; pipeBrilho = pipe; // sem tone mapping, como o original
  }

  // pós-processo relativístico/bolha de dobra: só é ligado à câmera quando há efeito
  let relat = false, beta = 0, wv = 0, flash = 0, tunel = 0, betaV = 0, hiperAnt = false, hiperV = false, ema = 16, dopK = 0, gama = 1, ppOn = false;
  const ppR = new PostProcess('relat', 'relat', ['uBeta', 'uW', 'uAsp', 'uTH', 'uT'], null, 1, null, Texture.BILINEAR_SAMPLINGMODE, motor);
  ppR.onApply = ef => { ef.setFloat('uBeta', beta); ef.setFloat('uW', wv); ef.setFloat('uAsp', motor.getRenderWidth() / motor.getRenderHeight()); ef.setFloat('uTH', Math.tan(cam.fov / 2)); ef.setFloat('uT', tt); };
  // ultra: a parede da bolha entorta o que está atrás e o ar treme de calor perto do Sol (mesma conta de js/brilho.js)
  let lenteOn = false; const L = { x: .5, y: .5, r: 0, k: 0, onda: 0 }, ppL = NIVEL === 'ultra' ? new PostProcess('lente', 'lente', ['uLc', 'uLr', 'uLk', 'uAsp', 'uOnda', 'uT'], null, 1, null, Texture.BILINEAR_SAMPLINGMODE, motor) : null;
  if (ppL) ppL.onApply = ef => { ef.setFloat2('uLc', L.x, L.y); ef.setFloat('uLr', L.r); ef.setFloat('uLk', L.k); ef.setFloat('uAsp', motor.getRenderWidth() / motor.getRenderHeight()); ef.setFloat('uOnda', L.onda); ef.setFloat('uT', tt); };
  const lente = calor => { if (!ppL) return; const d = cam.position.length(); L.k = hiperV && !cabine ? FE.Bolha.alfa : 0; L.onda = calor; if (L.k > .02) { const p = projetar(tmpV.setAll(0), true); L.x = p.x / innerWidth; L.y = 1 - p.y / innerHeight; L.r = 8 / (d * Math.tan(cam.fov / 2)) * .5; } const on = L.k > .02 || L.onda > .01; if (on !== lenteOn) { lenteOn = on; if (on) cam.attachPostProcess(ppL); else cam.detachPostProcess(ppL); } };
  const qBack = new Quaternion(), tmpF = new Vector3(), qs = new Quaternion(), qt = new Quaternion(), qd = new Quaternion(), matC = new Matrix(), fwdC = new Vector3(), upC = new Vector3(), QI = Quaternion.Identity();
  const fwd = new Vector3(), up = new Vector3(), tmpQ = new Quaternion(), mat = new Matrix(), ZZ = new Vector3(0, 0, 1), YY = new Vector3(0, 1, 0), XX = new Vector3(1, 0, 0);
  const trilha = criarTrilha(scene); let vacNave = 0, visCeu = 1;
  const tremeCam = { d: new THREE.Vector3(), quaternion: new THREE.Quaternion(), rotateZ() {} }; tremeCam.position = tremeCam.d;
  const P = new Vector3(), tmpV = new Vector3(), dir = new Vector3(), proj = Matrix.Identity();
  const elDopp = document.createElement('div'); elDopp.id = 'dopp'; document.body.appendChild(elDopp);
  // mesma aberração das estrelas para mundos e marcadores (conta do original, Relat.aberrar)
  function aberrar(P) { const R = P.length(); if (R < 1e-6) return; const c = Vector3.Dot(P, fwd) / R, tx = P.x / R - fwd.x * c, ty = P.y / R - fwd.y * c, tz = P.z / R - fwd.z * c, l = Math.hypot(tx, ty, tz) || 1, c2 = (c + betaV) / (1 + betaV * c), s2 = Math.sqrt(Math.max(0, 1 - c2 * c2)) / l; P.copyFromFloats((fwd.x * c2 + tx * s2) * R, (fwd.y * c2 + ty * s2) * R, (fwd.z * c2 + tz * s2) * R); }
  let tt = 0, nearest = null, nearAlt = 1e9, avisoLivre = -99, avisoVento = -99, tEstil = -99;
  scene.onBeforeRenderObservable.add(() => {
    const dt = pausa ? 0 : Math.min(0.05, motor.getDeltaTime() / 1000); tt += dt;
    const k = (a, b) => (teclas.has(a) ? 1 : 0) - (teclas.has(b) ? 1 : 0);
    q.toRotationMatrix(mat); Vector3.TransformNormalToRef(ZZ, mat, fwd); Vector3.TransformNormalToRef(YY, mat, up);
    // corpo mais próximo (por altitude de superfície)
    nearest = null; nearAlt = 1e18;
    for (const b of alvos) { if (b.deep && !b.solido) continue; const d = len(sub(pos, b.p)), a = d - b.R; if (a < nearAlt) { nearAlt = a; nearest = b; } }
    if (J.S.colisao) { J.S.colisao = null; vel = Math.min(vel, 45); if (!J.Boosts.consumirEscudo()) J.S.tempo -= 3; J.Feedback.impacto(.8); flash = .35; }
    const alvo = alvos[iAlvo], rAl = sub(alvo.p, pos), dAl = len(rAl), altAl = dAl - alvo.R;
    // mundo mais próximo: atmosfera, gravidade, "livre" (vácuo)
    const Rp = nearest.R, alt = Math.max(0, nearAlt), pd = Math.max(1, nearAlt + Rp);
    radial.copyFromFloats((pos.x - nearest.p.x) / pd, (pos.y - nearest.p.y) / pd, (pos.z - nearest.p.z) / pd);
    const rho = nearest.fis ? nearest.fis.rho0 * Math.exp(-alt / nearest.fis.H) : 0, thr = Math.max(700, Math.min(Rp * .25, 1800)), livre = rho < .01 && alt > thr && !nearest.deep;
    const suave = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
    infl = nearest.deep ? 0 : 1 - suave(Rp * .8, Rp * 2.5, alt);
    boostFlag = false; const boostManual = teclas.has('Space') || teclas.has('ShiftLeft') || teclas.has('ShiftRight') || mouseR || tb || J.S.turbo; let boost = boostManual; boostFlag = boost;
    const kL = teclas.has('KeyA') || teclas.has('ArrowLeft'), kR = teclas.has('KeyD') || teclas.has('ArrowRight'), kU = teclas.has('KeyW') || teclas.has('ArrowUp'), kD = teclas.has('KeyS') || teclas.has('ArrowDown');
    if (piloto) {
      // gira a proa até o alvo (mais de 1,6 rad/s não) e acelera conforme a distância; para perto da superfície
      dir.set(rAl.x / dAl, rAl.y / dAl, rAl.z / dAl);
      const alinh = Vector3.Dot(fwd, dir);
      if (alinh < 0.99999) { Vector3.CrossToRef(fwd, dir, tmpV); const s = tmpV.length(); if (s > 1e-6) { tmpV.scaleInPlace(1 / s); const ang = Math.min(Math.atan2(s, alinh), 1.6 * dt); Quaternion.RotationAxisToRef(tmpV, ang, tmpQ); tmpQ.multiplyToRef(q, q); q.normalize(); } else if (alinh < 0) { Quaternion.RotationAxisToRef(up, 1.6 * dt, tmpQ); tmpQ.multiplyToRef(q, q); } }
      vel = alinh > 0.97 ? clamp(altAl * 0.8, 120, C.warpVel) : 120;
      if (altAl < alvo.R * 0.6 + 300) { piloto = false; vel = 120; }
      boost = false;
    } else {
      // olhar livre: no vácuo, sem o foguete, mouse/WASD giram só a câmera; com o foguete a nave faz uma curva suave até onde você olha
      const solto = !boost && livre && !piloto && !dobra && !relat;
      if (solto && !olharLivre) { olharLivre = true; curvaOn = false; lookQ.copyFrom(camQ); if (tt - avisoLivre > 25) { avisoLivre = tt; J.aviso('olhar livre · segure o foguete para ir aonde olha · segure por 1 s para a dobra'); } }
      else if (!solto && olharLivre) { olharLivre = false; lookQ.toRotationMatrix(matC); Vector3.TransformNormalToRef(ZZ, matC, tmpV); curvaOn = boost && !piloto && Vector3.Dot(fwd, tmpV) < .9995; curvaT = 0; }
      if (olharLivre || curvaOn) girarVista(((kR ? 1 : 0) - (kL ? 1 : 0)) * 1.6 * dt, ((kU ? 1 : 0) - (kD ? 1 : 0)) * 1.2 * dt);
      else { if (kL) yawNave(-1.6 * dt); if (kR) yawNave(1.6 * dt); if (kU) pitchNave(1.2 * dt); if (kD) pitchNave(-1.2 * dt); }
      if (curvaOn) { // curva espacial: começa mansa, ganha ritmo e assenta no fim
        if (dobra && !boost) curvaOn = false;
        const ang = 2 * Math.acos(Math.min(1, Math.abs(Quaternion.Dot(q, lookQ)))); curvaAng = ang;
        if (ang < .01 || curvaT > 3) curvaOn = false; else { curvaT += dt; const w = Math.min(1.7, .45 + ang * 1.5) * suave(0, .45, curvaT); Quaternion.SlerpToRef(q, lookQ, Math.min(1, w * dt / ang), q); q.normalize(); }
      }
      // gravidade como alinhamento: gira a nave junto com a curvatura do mundo e endireita as asas ("para cima" = longe do planeta)
      if (dt > 0 && infl > 0) {
        if (Pprev === nearest) { Quaternion.FromUnitVectorsToRef(rPrev, radial, qt); Quaternion.SlerpToRef(QI, qt, infl, qs); qs.multiplyToRef(q, q); }
        q.toRotationMatrix(mat); Vector3.TransformNormalToRef(ZZ, mat, fwd); Vector3.TransformNormalToRef(YY, mat, up);
        tmpV.copyFrom(radial).subtractInPlace(fwd.scale(Vector3.Dot(radial, fwd)));
        if (tmpV.lengthSquared() > .02) { tmpV.normalize(); Quaternion.FromUnitVectorsToRef(up, tmpV, qt); Quaternion.SlerpToRef(QI, qt, Math.min(1, 3 * dt) * infl, qs); qs.multiplyToRef(q, q); }
      }
      rPrev.copyFrom(radial); Pprev = nearest; q.normalize();
      q.toRotationMatrix(mat); Vector3.TransformNormalToRef(ZZ, mat, fwd); Vector3.TransformNormalToRef(YY, mat, up);
      // dobra: segurar o foguete no vácuo por 1 s fecha a bolha; ela só acelera enquanto o foguete está apertado
      boostSeg = boost && livre && !dobra && !relat && !(curvaOn && curvaAng > .2) ? boostSeg + dt : 0;
      if (!dobra && !relat && boost && livre && boostSeg >= 1 && FE.Bolha.pronta) { dobra = true; vel = Math.max(vel, 400); flash = .6; FE.AX.warpIn(); // só fecha com os emissores no lugar
        J.aviso('bolha de dobra formada'); }
      if (dobra) {
        const aprox = -Vector3.Dot(radial, fwd), vLim = aprox > .02 ? clamp(alt * 3 / aprox, 240, C.warpVel) : C.warpVel;
        if (boost && vel < C.cLuz && vel * Math.exp(2.4 * dt) >= C.cLuz && vLim >= C.cLuz) { flash = .45; J.aviso('acima da luz · a bolha segura a nave'); }
        vel = boost ? Math.min(vel * Math.exp((vel < C.cLuz ? 2.4 : 3) * dt), vLim) : Math.min(vel * Math.exp(-5 * dt), vLim);
        if (alt < Math.max(500, Math.min(Rp * .2, 1500)) || teclas.has('KeyX') || (!boost && vel < 400)) { dobra = false; vel = Math.min(vel, 220); flash = boost ? .6 : .35; J.aviso('bolha desfeita' + (alt < 1500 ? ' · gravidade de ' + nearest.nome : '')); }
      } else if (relat) {
        if (boost) vel = Math.min(C.cLuz * .995, vel + C.cLuz * .25 * dt); else vel += (60 - vel) * Math.min(1, .15 * dt); vel = Math.max(C.velMin, vel);
      } else {
        // física arcade leve: mergulhar acelera, subir cansa, o ar puxa para o cruzeiro, o foguete é forte
        const gP = clamp(9.8 * Math.sqrt(Rp / 2400), 1, 25), grav = (J.S.leve ? .5 : 1) * (6 + gP * .6) * (Rp / pd) * (Rp / pd) * (1 - suave(Rp * 2, Rp * 5, alt)) * FE.fx.grav, nitro = J.S.mult > 1 ? 1.5 : 1;
        vel += -Vector3.Dot(radial, fwd) * grav * dt;
        vel += (40 - vel) * (.12 + 1.1 * Math.min(1, rho)) * FE.fx.arrasto * (boost ? .25 : 1) * dt;
        if (boost) vel += (45 + 60 * (1 - Math.min(1, rho))) * nitro * dt; else if (livre && vel > 60) vel += (60 - vel) * Math.min(1, 1.6 * dt);
        const vmax = rho > .05 ? C.velMax : C.velMaxEspaco; vel = clamp(vel, C.velMin, boost ? vmax * nitro : Math.max(100, vel));
      }
    }
    if (piloto) { q.toRotationMatrix(mat); Vector3.TransformNormalToRef(ZZ, mat, fwd); Vector3.TransformNormalToRef(YY, mat, up); vel = Math.min(vel, Math.max(200, nearAlt * 0.8 + 200)); }
    rollIn += (clamp(yawAcc / Math.max(dt, .001) * .5, -1, 1) - rollIn) * Math.min(1, 5 * dt); yawAcc = 0;
    pos.x += fwd.x * vel * dt; pos.y += fwd.y * vel * dt; pos.z += fwd.z * vel * dt;
    // colisão com a superfície de qualquer corpo (inclui o Sol)
    // eventos do espaço (código do original): podem empurrar, girar, bater ou transportar a nave
    { const f = FE.fisica(pos, { dt, t: tt, fwd, camQ, vel, hiper: hiperV, corpo: J.deB(nearest) || null, alt, rho, dia: GL.st.dia, ema: ELY.ema || ema, boost: boostFlag, on: !pausa }); ema += (motor.getDeltaTime() - ema) * .05;
      if (f.speedAdd) vel = Math.min(vel + f.speedAdd, C.velMaxEspaco * 1.35); if (f.speedMul !== 1) vel *= f.speedMul;
      if (f.giro) { tmpQ.copyFromFloats(f.giro.x, f.giro.y, f.giro.z, f.giro.w); tmpQ.multiplyToRef(q, q); q.normalize(); q.toRotationMatrix(mat); Vector3.TransformNormalToRef(ZZ, mat, fwd); Vector3.TransformNormalToRef(YY, mat, up); }
      if (f.salto) { Pprev = null; camQ.copyFrom(q); lookQ.copyFrom(q); if (!dobra) J.recomecar(pos, fwd, vel); }
      if (f.perdeCombo) J.perdeCombo(); if (f.dano) { if (J.Boosts.consumirEscudo()) J.aviso('ESCUDO ABSORVEU O IMPACTO'); else J.S.tempo -= f.dano; }
      if (f.drena) { if (J.Boosts.consumirEscudo()) J.aviso('RADIAÇÃO DRENOU O ESCUDO'); else if (J.S.pontos > 0) { J.S.pontos--; J.aviso('radiação · -1 ponto'); } }
      if (f.bonus) J.bonus(f.bonus.txt, f.bonus.n); J.S.fAneis = f.aneis; J.S.dil = f.dil; }
    { const vw = J.S.vento; pos.x += vw.x * dt; pos.y += vw.y * dt; pos.z += vw.z * dt; }
    const fg = PF.forca(pos); if (fg) { pos.x += fg.x * dt; pos.y += fg.y * dt; pos.z += fg.z * dt; }
    for (const b of alvos) { if (b.deep && !b.solido) continue; const r = sub(pos, b.p), d = len(r); if (b.solido && d < b.R + 6) { renascer(); AU.ev('engolido'); J.aviso('☄ Engolido pelo buraco negro! Reaparecendo na Terra'); continue; } const g = TE.solo(b, pos); if (d < b.R + g + 6) { const s = (b.R + g + 6) / d; pos.x = b.p.x + r.x * s; pos.y = b.p.y + r.y * s; pos.z = b.p.z + r.z * s; if (vel > 45) vel = 45; else if (!boost) vel += (13 - vel) * Math.min(1, 2 * dt); } }
    nave.rotationQuaternion = q;
    // câmera: segue a nave, ou o olhar livre / a mira durante a curva
    { const alvoQ = olharLivre || curvaOn ? lookQ : q; if (olharLivre) camQ.copyFrom(lookQ); else Quaternion.SlerpToRef(camQ, alvoQ, Math.min(1, 10 * dt), camQ); camQ.normalize();
      camQ.toRotationMatrix(matC); Vector3.TransformNormalToRef(ZZ, matC, fwdC); Vector3.TransformNormalToRef(YY, matC, upC); }
    if (cabine) { const o = N.OLHO, S = N.ESC, rx = Vector3.TransformNormal(new Vector3(o.x * S, o.y * S, o.z * S), mat); cam.position.copyFrom(rx); cam.upVector = upC; cam.setTarget(rx.add(fwdC.scale(20))); }
    else { const z = 13 + Math.min(vel * .05, 8); cam.position.copyFromFloats(-fwdC.x * z + upC.x * 3.5, -fwdC.y * z + upC.y * 3.5, -fwdC.z * z + upC.z * 3.5);
      const b = nearest, gx = pos.x + cam.position.x - b.p.x, gy = pos.y + cam.position.y - b.p.y, gz = pos.z + cam.position.z - b.p.z, gd = Math.hypot(gx, gy, gz); if (!b.deep && gd < b.R + 200) { const rs = b.R + TE.solo(b, { x: pos.x + cam.position.x, y: pos.y + cam.position.y, z: pos.z + cam.position.z }) + 4; if (gd < rs) { const s = (rs - gd) / gd; cam.position.addInPlaceFromFloats(gx * s, gy * s, gz * s); } } // a câmera nunca entra no terreno
      cam.upVector = upC; cam.setTarget(cam.position.add(fwdC)); }
    cam.fov += (((dobra ? (vel < C.cLuz ? 78 : 100) : 70 + (Math.min(vel, 300) - 24) * .22 + (cabine ? 12 : 0) + FE.fx.esticar * 14) * Math.PI / 180) - cam.fov) * Math.min(1, 3 * dt);
    const vr = Vector3.TransformNormal(fwd, mat); void vr;
    N.atualizar(tt, dt, { emp: pausa ? .3 : dobra ? .12 : boostFlag ? 1.3 : .3 + clamp(vel / 160, 0, .45), tremor: AA.tremor(0), vacuo: vacNave, vel: vel > C.cLuz * 0.05 ? (vel / C.cLuz).toFixed(2) + ' c' : Math.round(vel) + ' u/s', alt: fmtKm(Math.max(0, nearAlt)), dobra, piloto, perigo: AA.estado.nivel === 2, rol: rollIn, alvo: alvo.nome, dist: fmtKm(Math.max(0, altAl)), luz: fmtLuz(Math.max(0, altAl)), ax: 0, ay: 0 });
    if (dobra || (rho < .004 && alt > thr * 1.15)) vacNave = 1; else if (rho > .012 || alt < thr * .85) vacNave = 0;
    { tmpV.copyFromFloats(mat.m[0], mat.m[1], mat.m[2]); const bo = boostFlag || FE.fx.esticar > .3 ? 1 : 0, cv = clamp((Math.abs(rollIn) * 2 * vel / 70 - .4) / 2.2, 0, 1) * clamp(rho * 2, 0, 1); trilha(dt, pos, cam.position, tmpV, up, fwd, cabine || dobra ? 0 : clamp(vel / 90, .3, 1) * (bo ? .7 : .55) * clamp(rho * 4, 0, 1) * (.8 + .9 * cv), (bo ? .5 : .4) * (1 + .6 * cv)); }
    EN.orbitas(dt, pos);
    // luz do Sol visto da nave
    const rs = sub(mundo.sol, pos), ds = len(rs); sol.direction.copyFromFloats(-rs.x / ds, -rs.y / ds, -rs.z / ds);
    if (PT.atualizar(dt, tt, pos, fwd, livre)) { flash = .85; tunel = 1.2; AU.ev('portal'); }
    flash = Math.max(0, flash - dt * 1.1); tunel = Math.max(0, tunel - dt); const wAlvo = Math.min(1, tunel); // o rastro radial é só da travessia do portal
    // dobra: abaixo da luz o céu se comprime à frente (a parede da bolha age como lente); acima, riscos
    hiperV = dobra || (piloto && vel > 400); { const bA = hiperV && vel < C.cLuz ? Math.min(vel / C.cLuz, .995) : 0; betaV = bA > betaV ? betaV + (bA - betaV) * Math.min(1, 3.5 * dt) : bA; Vector3.CrossToRef(upC, fwdC, tmpV); REL.b.value = betaV; REL.v.value.set(Vector3.Dot(fwd, tmpV), Vector3.Dot(fwd, upC), Vector3.Dot(fwd, fwdC)); }
    { const d = hiperV ? clamp(vel / (C.cLuz * 2), .25, 1) : 0; dopK += (d - dopK) * Math.min(1, 2 * dt); elDopp.style.opacity = dopK.toFixed(2); } wv += (wAlvo - wv) * Math.min(1, 4 * dt);
    beta = relat && !dobra ? Math.min(.995, vel / C.cLuz) : 0; gama = 1 / Math.sqrt(1 - beta * beta);
    const quer = beta > .01 || wv > .01; if (quer !== ppOn) { ppOn = quer; if (quer) cam.attachPostProcess(ppR); else cam.detachPostProcess(ppR); }
    PF.atualizar(tt); SI.atualizar(tt); tutAtualizar(dt); AL.atualizar(dt, tt, pos, nearAlt);
    // coloca cada corpo relativo à nave; além de LIM vira impostor (preserva a ordem e o tamanho angular)
    alvos.forEach((b, i) => {
      const r = sub(b.p, pos), d = len(r); const dr = d > C.LIM ? C.LIM * (2 - C.LIM / d) : d, kk = dr / d;
      P.copyFromFloats(r.x * kk, r.y * kk, r.z * kk); if (betaV > 1e-4) aberrar(P); b.mesh.position.copyFrom(P); b.rel = r; b.dist = d; (b.mp || (b.mp = new Vector3())).copyFrom(P);
      if (b.real) { const on = b === nearest || visCeu > .3 || d < b.R * 3; if (b.on !== on) { b.on = on; b.mesh.setEnabled(on); b.ma && b.ma.setEnabled(on); b.mr && b.mr.setEnabled(on); } if (on) GL.colocar(b, P, kk); return; } b.mesh.scaling.setAll((b.Rv || b.R) * kk);
      if (b.mat) {
        const sb = sub(mundo.sol, b.p), db = len(sb); if (!b.luzPropria) b.sunV.copyFromFloats(sb.x / db, sb.y / db, sb.z / db); b.mat.setFloat('uAlt', d - b.R); b.mat.setFloat('uT', tt);
      }
    });
    mSol.rel.set(SOL.rel.x - cam.position.x, SOL.rel.y - cam.position.y, SOL.rel.z - cam.position.z); SOL.corona.position.copyFrom(SOL.mesh.position); SOL.corona.scaling.setAll(C.solR * 3.5 * (SOL.dist > C.LIM ? (C.LIM * (2 - C.LIM / SOL.dist)) / SOL.dist : 1));
    const calorSol = nearest === SOL ? clamp(1 - nearAlt / 6000, 0, 1) : 0;
    J.atualizar(dt, tt, pos, fwd, vel, nearest, nearAlt, projetar, { hiper: dobra || relat || (piloto && vel > 400), livre, olharLivre, rho, calor: calorSol * (1 - FE.protK), piloto, cabine, semRelogio: livre && !boost });
    if (J.S.impulso) vel = Math.min(vel + J.S.impulso, J.S.mult > 1 ? C.velMaxEspaco : C.velMax);
    if (J.S.morreu) { J.S.morreu = false; const p = J.S.final; if (p > 0) { const r = lerRank(); r.push(p); r.sort((a, b) => b - a); localStorage.setItem('elyBabylonRank', JSON.stringify([...new Set(r)].slice(0, 5))); } renascer(); }
    GL.atualizar(dt, tt, pos, nearest, Math.max(0, nearAlt));
    { const e = GL.st, k = e.ceu; scene.clearColor.set(k.r, k.g, k.b, 1); skyV.copyFromFloats(k.r, k.g, k.b); mCeu.setFloat('uVis', Math.max(1 - e.dia, 0) * (.1 + .9 * e.espacial));
      { const v = Math.max(1 - e.dia, e.espacial); PF.visao(v < .3 ? 0 : (v - .3) / .7); visCeu = v; if (pipeBrilho) pipeBrilho.bloomWeight = .5 * (.4 + .6 * Math.min(1, v)); }
      EN.atualizar(dt, tt, pos, e, nearest.centro, Math.max(0, nearAlt), hiperV, radial);
      amb.intensity = .36 * (1 - .72 * e.espacial) + .1; }
    if (AA.estado.calor > .45 && vel > 45 && !dobra && !relat && !piloto) vel = Math.max(45, vel - AA.estado.calor * 30 * dt); // o ar freia na reentrada
    AA.atualizar(dt, alvos, pos, vel, nearest, nearAlt, n => { AU.ev('alerta'); if (navigator.vibrate) navigator.vibrate(n === 2 ? [120, 60, 120] : 60); }, { rho, mergulho: Vector3.Dot(radial, fwd) < 0, chuva: EN.st.chuva + EN.st.neve, vento: J.Aneis.ventoF, boost: boostFlag, hiper: dobra || relat || vel > 5000, sunHeat: calorSol, prot: FE.protK });
    { const atm0 = nearest.atm ? clamp(1 - Math.max(0, nearAlt) / nearest.atm[0], 0, 1) * nearest.atm[1] : 0; N.plasma(cabine ? 0 : AA.estado.calor); N.varrer(vacNave); }
    const tr = AA.tremor(teclas.has('ShiftLeft') || J.S.mult > 1 ? 1 : 0); if (tr > .01) cam.position.addInPlace(new Vector3((Math.random() - .5) * tr, (Math.random() - .5) * tr, (Math.random() - .5) * tr).scale(cabine ? .15 : .5));
    const atmE = nearest.atm ? clamp(1 - Math.max(0, nearAlt) / nearest.atm[0], 0, 1) * nearest.atm[1] : 0;
    AU.atualizar(dt, { vel, atm: atmE, empuxo: clamp(vel / 400, 0, 2) * (pausa ? 0 : 1), turb: AA.estado.turb, rad: AA.estado.rad, nivel: AA.estado.nivel, cabine, dobra: hiperV ? 1 : wv, relat: beta });
    // HUD (mesmas unidades do original) + radar
    const c = vel / C.cLuz, emDobra = dobra || c > .05;
    if (relat && beta > .01) { setT(elV, beta.toFixed(3).replace('.', ',') + 'c'); setT(elUn, 'γ ' + gama.toFixed(2)); } else if (emDobra) { setT(elV, c < 1 ? c.toFixed(c > .9 ? 3 : 2).replace('.', ',') + 'c' : (c >= 10 ? Math.round(c) : c.toFixed(1).replace('.', ',')) + '×'); setT(elUn, c < 1 ? 'luz · bolha' : 'luz · dobra'); } else { setT(elV, '' + Math.round(vel * 3.6 / 1.5)); setT(elUn, 'km/h'); }
    const am = Math.max(0, nearAlt - TE.solo(nearest, pos)); if (am < 1e5) { setT(elA, '' + Math.round(am)); setT(elAu, ' m'); } else { setT(elA, fmtKm(am)); setT(elAu, ''); }
    setT(elDest, piloto ? 'piloto → ' + alvo.nome + ' · ' + fmtKm(Math.max(0, altAl)) : dobra ? (boost ? 'dobra · solte o foguete para frear' : 'freando…') : livre ? (boost ? 'formando a bolha de dobra…' : 'segure o foguete 1 s: hipervelocidade · Tab troca o alvo') : '');
    RD.quadro(!pausa && (livre || dobra || piloto || nearAlt > nearest.R * .6), iAlvo, nearest, Math.max(0, nearAlt));
    Vector3.CrossToRef(upC, fwdC, tmpV); { const w = J.S.vento; J.Feedback.vento(J.Aneis.ventoF, w.x * tmpV.x + w.y * tmpV.y + w.z * tmpV.z); } { const kD = clamp(Math.log(Math.max(1, vel / 400)) / Math.log(C.warpVel / 400), 0, 1), fc = clamp(boostSeg, 0, 1), carr = !hiperV && boostFlag && livre && !piloto && !relat, alin = curvaOn && curvaAng > .2, f = .5 * FE.Bolha.forma + .5 * fc;
      J.Feedback.dobra(hiperV ? { modo: 'dobra', f: 1, k: kD, meio: c < 1 ? c.toFixed(2).replace('.', ',') + 'c' : (c >= 10 ? Math.round(c) : c.toFixed(1).replace('.', ',')) + '×', rotulo: dobra && !boostFlag ? 'SAINDO DA DOBRA' : 'EM DOBRA', cor: '#5fd8ff', dt, t: tt } : carr ? { modo: 'carga', f, meio: Math.round(f * 100) + '%', cor: alin ? '#ffd27a' : '#5fd8ff', rotulo: alin ? 'ALINHANDO A NAVE' : FE.Bolha.forma < .95 ? 'FORMANDO A BOLHA' : 'ENTRANDO EM DOBRA', dt, t: tt } : null);
      if (hiperAnt && !hiperV) { FE.AX.warpOut(); FE.estourar(); } hiperAnt = hiperV; }
    J.Feedback.aplicar(dt, tremeCam); if (tremeCam.d.lengthSq() > 0) { cam.position.addInPlaceFromFloats(tremeCam.d.x, tremeCam.d.y, tremeCam.d.z); tremeCam.d.set(0, 0, 0); }
    FE.desenhar({ dt, t: tt, pos, q, fwd, camRel: cam.position, carga: !hiperV && boostFlag && livre && !piloto && !relat ? Math.max(.02, clamp(boostSeg, 0, 1)) : -1, hiper: hiperV, vel, cabine, perigo: AA.estado.bruto, dia: GL.st.dia });
    lente(calorSol);
    elFogo.style.opacity = cabine ? 0 : (Math.max(AA.estado.calor, calorSol * .75) * (1 - .7 * FE.protK)).toFixed(2); elFlash.style.opacity = Math.max(flash, EN.st.clarao * .25).toFixed(2);
  });
  scene.onAfterRenderObservable.add(() => { if (!querFoto) return; querFoto = false; canvas.toBlob(b => { if (!b) return; const a = document.createElement('a'); a.href = URL.createObjectURL(b); a.download = 'elyspace-babylon.png'; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 4000); J.aviso('foto salva'); }); });
  motor.runRenderLoop(() => scene.render());
  window.ELY = { FE, get betaV() { return betaV; }, get dobra() { return dobra; }, get calor() { return AA.estado.calor; }, tele(p, Q) { pos.x = p[0]; pos.y = p[1]; pos.z = p[2]; q.copyFrom(Q); lookQ.copyFrom(Q); camQ.copyFrom(Q); Pprev = null; vel = 20; }, EN, GL, RD, renascer, TE, lookQ, AU, AA, PT, J, AL, PF, motor, scene, pos, q, cam, NIVEL, api, mundo, alvos, set alvo(i) { iAlvo = i; }, set vel(v) { vel = v; }, get nearest() { return nearest; }, get piloto() { return piloto; }, set piloto(v) { piloto = v; } };
}
main().catch(e => { // se o WebGPU quebrar ao montar o jogo, recarrega uma vez em WebGL2
  console.error(e); if (navigator.gpu && API !== 'webgl' && !sessionStorage.getItem('elySemGPU')) { sessionStorage.setItem('elySemGPU', '1'); location.reload(); } });
