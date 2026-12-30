'use strict';
/* ============================================================
   MÓDULO: Missoes — a campanha: quinze mundos em linha (o Sistema Solar inteiro, outra estrela e o Abismo), da pista da Terra ao Abismo.
   A nave voa livre até a missão ser aceita (st.ac): na área dela, na conversa ou no painel de missões. Fora da área por PRAZO segundos (longe dos anéis, PRAZO_A), o jogo pergunta se quer reiniciar ou abandonar.
   Cada missão: viajar → pegar N anéis (eles formam o caminho até a base) → pousar na base → a próxima missão.
   Cada mundo muda UMA coisa no voo (tipo). Nada de anel se mexendo e nada de voltar ao começo: falhar custa metade dos anéis.
   O jogo só pergunta: fx (o que muda na nave agora), piso() (a base é chão de verdade), destino() (para onde a dobra aponta).
   cena: [o que acontece em volta (cenas.js), em que fração dos anéis] · t: segundos para os anéis · volta: segundos para pousar
   Para criar uma missão: uma linha em LISTA. Tudo o que aparece no mundo é desenhado em 3D; o texto do painel só muda quando muda.
   ============================================================ */
const Missoes = (() => {
  const { scene } = Cena, V = () => new THREE.Vector3(), { clamp } = Utils, $ = id => document.getElementById(id);
  // m: mundo · n: anéis · tipo: o que muda · ordem / nota: o que a sede diz antes da partida
  const LISTA = [
    { m: 'Terra', n: 20, tipo: 'rota', cena: ['esquadrilha', .5], ordem: 'Siga os anéis e pouse na base.', nota: 'Os anéis fazem o caminho. Uma coluna de luz marca a base.' },
    { m: 'Lua', n: 14, tipo: 'rota', ordem: 'Primeira viagem: chegue à Lua, siga os anéis e pouse na base.', nota: Cena.cmd('Os anéis sobem até o espaço e seguem até a Lua. Segure o foguete.') },
    { m: 'Vênus', n: 18, tipo: 'pane', ordem: 'Colete os anéis nas nuvens de ácido e leve a nave até a base.', nota: 'O ácido ataca o motor. Se ele falhar, siga assim mesmo: a base conserta.' },
    { m: 'Mercúrio', n: 18, tipo: 'corrida', t: 120, cena: ['meteoros', 0], ordem: 'Corrida: complete os anéis antes que o tempo da missão acabe.', nota: 'Na base, a nave recebe a blindagem para o Sol.' },
    { m: 'Sol', n: 14, tipo: 'sol', ordem: 'Colete os anéis rente ao Sol e saia de lá.', nota: 'Não há base. Quando os anéis acabarem, suba sem olhar para trás.' },
    { m: 'Marte', n: 20, tipo: 'rasante', cena: ['gigante', .4], ordem: 'Voo rasante: os anéis estão rente ao chão.', nota: 'Perto do chão o ar segura a nave. Mantenha o nariz firme.' },
    { m: 'Ceres', n: 10, tipo: 'rota', cena: ['meteoros', 0], ordem: 'Ceres fica no cinturão de asteroides. Siga os anéis e pouse na base.', nota: 'O mundo é pequeno: a base chega rápido. Voe devagar.' },
    { m: 'Júpiter', n: 20, tipo: 'cego', ordem: 'Atravesse a tempestade e pouse na plataforma.', nota: 'Os instrumentos vão falhar: sem seta e sem radar. Siga a luz dos anéis.' },
    { m: 'Saturno', n: 15, tipo: 'planar', cena: ['lua', .5], ordem: 'Voo planado: o motor fica desligado até o último anel.', nota: 'Descer dá velocidade, subir gasta. Cada anel empurra a nave.' },
    { m: 'Urano', n: 20, tipo: 'gelo', ordem: 'O gelo vai prender os comandos. Colete os anéis e pouse.', nota: 'Cada anel derrete o gelo. Não demore entre um e outro.' },
    { m: 'Netuno', n: 18, tipo: 'carga', cena: ['guerra', .2], ordem: 'Leve a carga até a base sem quebrar.', nota: 'A nave está pesada e o vento é forte. Três erros e a carga se perde.' },
    { m: 'Plutão', n: 14, tipo: 'precisao', ordem: 'Precisão: só conta o anel atravessado perto do centro.', nota: 'Vá devagar. Aqui ninguém tem pressa.' },
    { m: 'Éris', n: 12, tipo: 'rasante', ordem: 'O último mundo do Sistema Solar. Anéis rente ao chão até a base.', nota: 'Daqui o Sol é só mais uma estrela.' },
    { m: 'Trappist', n: 16, tipo: 'sequencia', cena: ['lua', .95], volta: 100, ordem: 'Outra estrela. Pegue os anéis em sequência.', nota: 'Cada erro desconta quatro anéis.' },
    { m: 'Abismo', n: 18, tipo: 'abismo', cena: ['naufragio', 0], ordem: 'O último lugar do mapa. Colete os anéis na borda do buraco negro.', nota: 'Não há base. Não há volta.' },
  ], N = LISTA.length, PRECISO = .5;
  // quem passa a missão: gente e outros povos. Sem dono, a ordem vem da base
  const DONOS = { iara: { nome: 'Iara, pilota de carga', povo: 'humano', forma: 'cargueiro', cor: 0xb8682f, pele: '#9a6544', cabelo: '#1f1512', longo: 1, idade: .7, cicatriz: 1 }, dario: { nome: 'Dario, piloto da ABSOCORP', povo: 'humano', forma: 'corredor', cor: 0x8b98a6, pele: '#c99b7c', cabelo: '#4a3a2c', barba: .55, idade: .5, olho: '#4d5f6b', absocorp: 1 },
    nara: { nome: 'Nara, controle da ABSOCORP', povo: 'humano', forma: '', cor: 0x3f7fc4, pele: '#8a5a3e', cabelo: '#1c1412', fino: 5, idade: 0, leve: 1, longo: 1, olho: '#4a2f1c', fone: 1, absocorp: 1 }, renato: { nome: 'Renato, engenheiro da ABSOCORP', povo: 'humano', forma: 'onibus', cor: 0x9aa6b2, pele: '#b98a6c', cabelo: '#6a6a6c', grisalho: 1, barba: .35, idade: .95, olho: '#46515a', absocorp: 1 },
    oum: { nome: 'Oum, do povo dos discos', povo: 'disco', forma: 'disco', cor: 0xb8e0d8 }, ssil: { nome: 'Ssil, do povo das foices', povo: 'foice', forma: 'foice', cor: 0x9a7ad0 }, vey: { nome: 'Vey, do povo das agulhas', povo: 'agulha', forma: 'agulha', cor: 0xd8e2ec } };
  for (const [i, d, fala] of [[0, 'nara'], [1, 'iara', 'Minha carga está parada na Lua. Siga os anéis e abra o caminho até a base.'], [2, 'renato'], [3, 'dario', 'Três pilotos já tentaram. Complete os anéis antes que o tempo acabe.'], [5, 'renato'], [6, 'dario'], [7, 'oum', 'Perdemos uma plataforma nesta tempestade. Siga os anéis e pouse nela.'], [9, 'ssil', 'Aqui o gelo agarra tudo. Pegue os anéis antes que ele segure você.'], [10, 'iara', 'Só confio em você. Leve a carga até a base sem quebrar.'], [11, 'vey', 'Meu povo mede duas vezes. Passe pelo centro de cada anel.'], [12, 'renato'], [13, 'oum', 'Esta é a nossa estrela. Pegue os anéis em sequência.']]) { LISTA[i].de = DONOS[d]; if (fala) LISTA[i].ordem = fala; }
  // rosto em cada fala: [ordem, nota, notícia]. O que falta é neutro
  const HUM = { 0: ['leve', 'leve'], 1: ['atento', 'neutro'], 2: ['preocupado', 'neutro', 'duvida'], 3: ['serio', 'neutro'], 5: ['neutro', 'neutro', 'cansado'], 6: ['neutro', 'duvida', 'surpreso'], 7: ['triste', 'neutro', 'serio'], 9: ['neutro', 'neutro', 'preocupado'], 10: ['neutro', 'serio'], 11: ['neutro', 'neutro', 'duvida'], 12: ['cansado', 'neutro', 'triste'], 13: ['neutro', 'neutro', 'preocupado'] }; for (const i in HUM) LISTA[i].hum = HUM[i];
  // a galáxia muda enquanto a campanha anda. ao chegar na missão i: noticia (na tela da missão) e o que acontece de verdade no mapa
  // fim: mundo destruído (modo 0 explode, 1 engolido) · nasce: um mundo novo perto da nave. O Sol também envelhece a partir de Marte (fx.velho)
  const EVENTOS = [
    { i: 2, noticia: 'As corporações pararam de responder ao rádio.' }, { i: 5, noticia: 'O Sol mudou de cor desde a erupção.' }, { i: 6, noticia: 'Um mundo novo está nascendo perto daqui.', nasce: true },
    { i: 7, noticia: 'O chão de Ceres está rachando. Saia logo daqui.', fim: 'Ceres', modo: 0 }, { i: 9, noticia: 'A lua sem nome virou poeira.' }, { i: 11, noticia: 'A frota de Netuno não voltou.' }, { i: 12, noticia: 'O Sol está mais fraco.' },
    { i: 13, noticia: 'Éris está afundando em si mesma. Saia logo daqui.', fim: 'Éris', modo: 1 }, { i: 14, noticia: 'Vega virou supernova. Resta um lugar.', fim: 'Vega', modo: 0 },
  ];
  const REGRA = { pane: 'motor falhando · siga até a base', rasante: 'anéis rente ao chão', cego: 'sem instrumentos · siga a luz', planar: 'motor desligado · desça para acelerar', gelo: 'cada anel derrete o gelo', precisao: 'passe perto do centro', sequencia: 'não erre a sequência', abismo: 'siga os anéis' };
  // o que muda na nave neste instante (lido pelo jogo a cada quadro)
  const fx = { semTurbo: false, solta: false, leme: 1, cego: false, zona: false, relogio: 1, base: 100, vento: 0, calor: 1, motor: 1, ima: 1, giro: 0, velho: 0, auto: false, presa: false };
  const novo = () => ({ ac: false, fix: true, lug: null, i: 0, f: 'viajar', n: 0, base: null, lida: -1, zerou: false, guia: false, t: 0, vida: 3, pane: false, dano: 0, ev: 0 });
  let cenaOk = false, st = novo(), ac = null, ligado = true, vivo = false, pode = false, rec = false, marco = null, dMin = 1e9, dAnt = 0, corpos = [], corpo = null, foraT = 0, frio = 0, tos = 0, abrirT = 0, guiaT = 0, dica = '', painelT = 0, dBase = 0, S = null;
  const M = () => LISTA[Math.min(st.i, N - 1)], on = () => ligado && !st.zerou, abismo = () => Profundo.porNome.Abismo;
  const nomeDe = m => m === 'Trappist' ? (achar(m) || { nome: 'Trappist' }).nome : m, achar = m => corpos.find(c => m === 'Trappist' ? c.sistema === m : c.nome === m) || null;
  const zonaDe = c => c.sol ? 3000 : clamp(RJ(c.R) * .4, 1800, 6000), raio = () => base.c ? base.c === ac.terra ? 480 : Math.min(420, base.c.R * .35) : 0;
  const a = V(), b = V(), c0 = V(), d0 = V(), e0 = V();

  // ---------- A BASE: plataforma, coluna de luz e o contorno da área. Uma só, que muda de lugar
  const base = { c: null, d: V(), p: V(), topo: 0, pista: false }, grupo = new THREE.Group(), marcas = new THREE.Group(); grupo.visible = marcas.visible = false; grupo.name = marcas.name = 'guia'; scene.add(grupo, marcas); let area = null, facho = null;
  // SETE MODELOS, um por missão: posto, colônia, mina, observatório, abrigo polar, depósito e plataforma flutuante (água e gigantes gasosos). Todos com pista, pátio e hangar.
  // no lugar: x ao longo da pista, z para o lado do pátio. A origem é o meio da pista, onde a nave pousa
  const PX = 280, PZ = 24 /* meia pista: 373 x 32 m */, QX0 = -215, QX1 = 112, QZ = 174 /* pátio */, BEIRA = 6, INCL = .42, FLUTUA = 6, EX = V(1, 0, 0), EZ = V(0, 0, 1);
  const fora = (x, z) => { const a = Math.hypot(Math.max(0, Math.abs(x) - PX), Math.max(0, Math.abs(z) - PZ)), b = Math.hypot(Math.max(0, QX0 - x, x - QX1), Math.max(0, z - QZ, -z)); return a < b ? a : b; }; // distância até a beira da base (0 = dentro)
  const forada = d => { const x = d.x - base.d.x, y = d.y - base.d.y, z = d.z - base.d.z, R = base.c.R; return (x * x + y * y + z * z) * R * R > 25e4 ? 1e9 : fora((x * EX.x + y * EX.y + z * EX.z) * R, (x * EZ.x + y * EZ.y + z * EZ.z) * R); };
  const luzesB = new THREE.Group(); let malhaB = null, aterro = null, modeloB = -1, acB = 0;
  const CORES_B = [0xffc53d, 0x3fa7d6, 0xff7a2f, 0x58c48a, 0xe0483c, 0xb78cff], SOLO_B = { Terra: 0x746a52, Lua: 0x85827e, 'Vênus': 0x9a6b3e, 'Mercúrio': 0x7a7068, Marte: 0x9a5836, Ceres: 0x6a6763, 'Plutão': 0xae9984, 'Éris': 0xc2c4c8 };
  function moldar(k, ac0, R) { // malha única do modelo k com a cor de destaque ac0, curvada com o mundo de raio R
    const l = [], neon = [], T = (g, cor, x, y, z, onde = l) => onde.push([g.index ? g.toNonIndexed() : g, new THREE.Color(cor), x, y, z]), N = (g, cor, x, y, z) => T(g, cor, x, y, z, neon) /* aceso: não depende do Sol */, P = (g, cor, x, y, z) => { g = g.index ? g.toNonIndexed() : g; g.translate(x, y, z).scale(2.3, 2.3, 2.3); T(g, cor, 0, 0, 100); } /* construções do pátio: em escala 2,3 em volta do meio dele */, Ci = (r1, r2, h, n) => new THREE.CylinderGeometry(r1, r2, h, n), B = (w, h, d) => new THREE.BoxGeometry(w, h, d), Cu = r => new THREE.SphereGeometry(r, 18, 9, 0, 6.2832, 0, 1.5708), gira = (g, x, y, z) => { if (x) g.rotateX(x); if (z) g.rotateZ(z); if (y) g.rotateY(y); return g; };
    const arco = (r, c) => gira(new THREE.CylinderGeometry(r, r, c, 16, 1, false, 0, Math.PI), 0, 0, Math.PI / 2) /* galpão em arco, deitado em x */, BR = 0xe9edf0, CZ = 0x8b9299, ESC = 0x3f464d, LUZ = 0xffe0a0;
    const piso = [0x6c747c, 0x8d8a86, 0x4d5054, 0x8f979d, 0x566470, 0x5f6459, 0x4b565e][k], BRA = 0xe8f6ff, LZ = new THREE.Color(ac0).lerp(new THREE.Color(0xffffff), .25).getHex(), AZ = 0x7fe3ff, META = 0x262b32, chapa = (w, h, cor, x, z, y = .2, f = T) => { const g = new THREE.PlaneGeometry(w, h); g.rotateX(-Math.PI / 2); f(g, cor, x, y, z); };
    // seta acesa no chão, apontando para +x
    const seta = (x, z, w, cor) => { for (const q of [-1, 1]) { const g = new THREE.PlaneGeometry(w * 1.25, w * .22); g.rotateX(-Math.PI / 2); g.rotateY(q * .7); N(g, cor, x, .22, z + q * w * .4); } };
    T(new THREE.BoxGeometry(PX * 2, 3, PZ * 2, 28, 1, 4), META, 0, -1.5, 0); T(new THREE.BoxGeometry(QX1 - QX0, 3, QZ - PZ, 16, 1, 8), piso, (QX0 + QX1) / 2, -1.5, (QZ + PZ) / 2);
    // pista espacial: placas de metal, trilhos de luz nas beiras, setas acesas no eixo e portais nas cabeceiras
    for (let x = -PX + 10, i = 0; x < PX; x += 20, i++) { for (const z of [-13, 13]) chapa(18.6, 15, (i + (z > 0 ? 1 : 0)) % 3 ? 0x363d46 : 0x434c57, x, z, .12); for (const q of [-1, 1]) { const aberto = q > 0 && x > QX0 && x < QX1; if (!aberto) T(B(20, 1.6, 1.6), 0x59636e, x, .8, q * (PZ - 1)); chapa(20, .8, LZ, x, q * (PZ - 2.8), .22, N); if (!aberto) N(B(12, .35, .5), AZ, x, 1.8, q * (PZ - 1)); } if (Math.abs(x) < 225) seta(x, 0, 6, i % 2 ? LZ : AZ); }
    for (const q of [-1, 1]) { for (let i = 0; i < 6; i++) chapa(12, 4.4, q < 0 ? 0x4dffa0 : 0xff5a4a, q * (PX - 12), -17.5 + i * 7, .24, N); for (const z of [-1, 1]) for (const d of [0, 46]) { const h = d ? 17 : 26; T(gira(B(3, h, 2), z * .22, 0, q * .2), 0x4c5661, q * (PX - 6 - d), h / 2 - 1, z * (PZ + 1)); N(gira(B(.5, h * .8, .5), z * .22, 0, q * .2), LZ, q * (PX - 7.8 - d), h / 2, z * (PZ - .4)); } }
    // pátio: chapas, plataforma redonda acesa e linhas de luz
    for (let x = QX0 + 14; x < QX1 - 8; x += 26) for (let z = PZ + 16; z < QZ - 8; z += 26) if ((x * 7 + z * 13 | 0) % 5 < 2) chapa(24.6, 24.6, new THREE.Color(piso).multiplyScalar((x * 3 + z | 0) % 2 ? .82 : 1.14).getHex(), x, z, .1);
    { const n = k === 1 || k === 5 ? 6 : k === 2 ? 8 : 40, anel = (a, b, c, y, f) => { const g = new THREE.RingGeometry(a, b, n); g.rotateX(-Math.PI / 2); f(g, c, 0, y, 100); }; anel(0, 32, META, .17, T); anel(28.4, 30.4, LZ, .24, N); anel(13, 14, AZ, .24, N); for (let i = 0; i < 4; i++) { const g = new THREE.PlaneGeometry(9, 1.2); g.rotateX(-Math.PI / 2); g.translate(21, 0, 0); g.rotateY(i * 1.5708 + .7854); N(g, BRA, 0, .24, 100); } }
    for (const [x0, w, z] of [[(QX0 + QX1) / 2, QX1 - QX0 - 8, QZ - 3]]) for (let i = 0; i < 12; i++) chapa(w / 12, .7, LZ, x0 - w / 2 + (i + .5) * w / 12, z, .22, N); for (const x of [QX0 + 3, QX1 - 3]) for (let z = PZ + 14; z < QZ - 6; z += 24) chapa(.7, 22, LZ, x, z, .22, N);
    // hangar espacial: casco facetado com nervuras, bordas acesas e campo de energia na boca, virada para a pista
    { const HX = -160, HZ = 118, F = 58, pinta = k === 4 ? 0x7d3a34 : k === 2 ? 0x76664a : 0x79848e, nf = [8, 6, 5][k % 3], tubo = (r, c = F) => new THREE.CylinderGeometry(r, r, c, nf, 1, true, -Math.PI / 2, Math.PI).rotateX(-Math.PI / 2), fundo = r => new THREE.CircleGeometry(r, nf, 0, Math.PI), costela = (r, e) => new THREE.TorusGeometry(r, e, 4, nf, Math.PI);
      for (const [x, r] of k % 3 === 1 ? [[HX - 23, 21], [HX + 23, 21]] : [[HX, 40]]) { const zb = HZ - F / 2;
        T(tubo(r), pinta, x, 0, HZ); T(fundo(r), 0x4a535c, x, 0, HZ + F / 2); T(costela(r + .6, 2.4), META, x, 0, zb); T(costela(r + .6, 1.8), META, x, 0, HZ + F / 2); for (const z of [-F / 4, 0, F / 4]) { T(costela(r + .4, 1.1), 0x56616b, x, 0, HZ + z); N(costela(r - .8, .35), AZ, x, 0, HZ + z + 2); }
        N(costela(r - 1.6, .7), LZ, x, 0, zb - 1.8); N(costela(r + 2.6, .35), AZ, x, 0, zb - 1.2); chapa(r * 1.8, F, 0x2c3239, x, HZ, .16); for (const q of [-1, 1]) chapa(.8, F - 4, LZ, x + q * r * .6, HZ, .24, N); T(B(r * .5, 3, F * .8), 0x515b65, x, r * Math.cos(Math.PI / nf / 2 * (nf & 1 ? 0 : 0)) * .98 + 1, HZ); N(B(r * .3, .4, F * .7), BRA, x, r * .84, HZ);
        for (let z = PZ + 8; z < zb - 4; z += 9) { const g = new THREE.PlaneGeometry(7, 1.4); for (const q of [-1, 1]) { const h = g.clone(); h.rotateX(-Math.PI / 2); h.rotateY(Math.PI / 2 + q * .7); N(h, AZ, x + q * 2.2, .24, z); } } } }
    for (const x of [QX0 + 5, -92, 20, QX1 - 5]) { T(new THREE.CylinderGeometry(.6, 1.6, 30, 5), 0x4c5661, x, 15, QZ - 5); N(new THREE.OctahedronGeometry(2.2), LZ, x, 32.4, QZ - 5); T(new THREE.TorusGeometry(3.4, .35, 4, 12).rotateX(Math.PI / 2), 0x59636e, x, 32.4, QZ - 5); }
    if (k === 6) for (let x = -240; x <= 240; x += 80) T(new THREE.SphereGeometry(20, 14, 9), x / 80 & 1 ? 0xe9edf0 : ac0, x, -20, 0);
    if (k === 0) { P(B(11, 5, 8), 0xb9c0c6, 29, 2.5, -13); P(B(11.6, .5, 8.6), 0x2d6f8a, 29, 5.2, -13); P(B(.2, 1.6, 6), LUZ, 23.4, 3, -13); P(Ci(.18, .3, 14, 6), 0xd5dade, 33, 12, -13); P(new THREE.SphereGeometry(.8, 8, 6), 0xff5a3c, 33, 19, -13); P(Cu(4), 0x9fb0bb, 28, 0, 12); P(B(5, 2.6, 2.6), ac0, -30, 1.3, 8); P(B(5, 2.6, 2.6), 0x4c7a92, -30, 1.3, 11.4); }
    else if (k === 1) { // colônia: três cúpulas ligadas por túneis e placas solares
      for (const [x, z, r] of [[27, -12, 8], [31, 6, 5.5], [18, -27, 6]]) { P(Cu(r), BR, x, 0, z); P(Ci(r + .5, r + .5, 1.2, 18), ac0, x, .6, z); P(new THREE.TorusGeometry(r * .72, .22, 5, 20).rotateX(Math.PI / 2), 0x7d8890, x, r * .7, z); }
      P(gira(Ci(1.6, 1.6, 14, 10), Math.PI / 2, .2, 0), 0xc4cbd0, 29, 1.7, -2); P(gira(Ci(1.6, 1.6, 12, 10), Math.PI / 2, .54, 0), 0xc4cbd0, 22.5, 1.7, -20);
      for (let i = 0; i < 4; i++) { P(gira(B(6, .25, 4), .5, 0, 0), 0x1f3f78, -29, 2.4, -11 + i * 6.4); P(Ci(.2, .2, 2.4, 6), ESC, -29, 1.2, -11 + i * 6.4); } }
    else if (k === 2) { // mina: torre de perfuração, esteira, silos
      for (const [x, z] of [[-3.4, -3.4], [3.4, -3.4], [-3.4, 3.4], [3.4, 3.4]]) P(B(.7, 24, .7), ac0, 28 + x * .9, 12, -12 + z * .9); for (const y of [5, 11, 17]) P(B(6.6, .5, 6.6), ESC, 28, y, -12); P(Ci(.6, .6, 24, 8), 0xc9ced2, 28, 12, -12); P(B(4, 2.4, 4), 0xd8b23a, 28, 24.5, -12); P(new THREE.SphereGeometry(.7, 8, 6), 0xff5a3c, 28, 26.6, -12);
      P(gira(B(17, .8, 2.4), 0, 1.35, .32), ESC, 30, 4.6, 2); for (const [x, z, r, h] of [[27, 17, 4, 9], [17, 26, 4, 11], [-29, 10, 3, 6]]) { P(Ci(r, r, h, 16), 0xaeb4b8, x, h / 2, z); P(Ci(.6, r, 2, 16), ac0, x, h + 1, z); } P(new THREE.ConeGeometry(5, 4, 9), 0x6a5646, -27, 2, -13); }
    else if (k === 3) { // observatório: parabólica, cúpula do telescópio, laboratório
      P(Ci(1.2, 2, 8, 10), 0xaab2b8, 28, 4, -13); P(gira(new THREE.SphereGeometry(9, 22, 7, 0, 6.2832, 0, .95), Math.PI - .7, .6, 0), BR, 29.4, 18, -14.2); P(gira(Ci(.2, .2, 9, 6), -.7, .6, 0), ESC, 26.6, 14, -9.6);
      P(Ci(6, 6, 4, 20), 0xb7bfc5, 27, 2, 14); P(Cu(6), BR, 27, 4, 14); P(gira(B(1.8, .5, 7), -.9, -1.2, 0), 0x20262c, 23.6, 8, 13); P(B(5, 3.6, 13), 0xd4dadf, -31, 1.8, 0); P(B(.2, 1.2, 11), 0x79c7e8, -28.4, 2.2, 0); for (const z of [-5, 0, 5]) P(Ci(.12, .16, 7, 5), 0xd5dade, -31, 7, z); }
    else if (k === 4) { // abrigo polar: galpões em arco vermelhos, tanques de aquecimento
      for (const [x, z, c] of [[28, -11, ac0], [28, 3, 0xd8dde0]]) { P(arco(5.4, 13), c, x, 0, z); P(B(.3, 3.4, 3), ESC, x - 6.6, 1.7, z); P(B(.3, .8, 5), LUZ, x - 6.6, 4.1, z); } for (const x of [-31, -27]) { P(gira(Ci(1.7, 1.7, 9, 12), Math.PI / 2, 0, 0), 0xdde2e4, x, 2.2, 4); P(B(1, 1, 7), ESC, x, .5, 4); } P(Ci(.9, 1.1, 11, 10), 0x8d959b, 20, 5.5, 24); P(Ci(1.5, 1.5, .8, 10), ac0, 20, 11, 24); P(Ci(.14, .2, 16, 6), 0xd5dade, -22, 8, -24); P(B(4, 2.4, .15), ac0, -20, 14.6, -24); }
    else if (k === 5) { // depósito: hangar aberto e contêineres
      P(B(14, .8, 20), ESC, 29, 9.4, -4); for (const z of [-13.6, 5.6]) P(B(14, 9, .8), 0xaab1a4, 29, 4.5, z); P(B(.8, 9, 19), 0x939b8d, 35.6, 4.5, -4); P(B(.4, 1.2, 19), ac0, 21.9, 9.2, -4); P(B(4, 3, 7), 0xc98a2b, 31, 1.5, -5);
      const CC = [ac0, 0x35708f, 0x9a4a35, 0x5f7a4a, 0xc7ccd0]; for (let i = 0; i < 9; i++) P(B(3, 2.9, 7.4), CC[(i * 3 + 1) % 5], -32 + (i % 3) * 3.4, 1.45 + (i > 6 ? 2.95 : 0), i > 6 ? -6 : -6 + (i / 3 | 0) * 8.2); P(Ci(.5, .7, 18, 8), 0xe0b83a, 14, 9, 28); P(B(17, .8, .8), 0xe0b83a, 10, 18, 28); P(Ci(.08, .08, 9, 4), ESC, 3, 13.5, 28); }
    else { // flutuante: seis boias por baixo, torre de controle
      for (let i = 0; i < 6; i++) { const w = i * 1.0472 + .5236, x = Math.cos(w) * 33, z = Math.sin(w) * 33; P(new THREE.SphereGeometry(8, 14, 9), i % 2 ? BR : ac0, x, -8.6, z); } P(Ci(20, 9, 9, 12), ESC, 0, -7, 0); P(Ci(3, 4, 10, 10), 0xb7bfc5, 29, 5, -8); P(Ci(5.4, 4, 3.4, 10), 0x86c5dc, 29, 11.6, -8); P(Ci(5.8, 5.8, .6, 10), ac0, 29, 13.6, -8); P(Ci(.16, .2, 9, 6), 0xd5dade, 29, 18, -8); P(new THREE.SphereGeometry(.7, 8, 6), 0xff5a3c, 29, 22.6, -8); P(B(8, 4, 6), BR, 27, 2, 9); P(B(.2, 1.2, 4.6), LUZ, 22.9, 2.4, 9); }
    const junta = l => { const nv = l.reduce((s, x) => s + x[0].attributes.position.count, 0), p = new Float32Array(nv * 3), no = new Float32Array(nv * 3), co = new Float32Array(nv * 3); let o = 0;
      for (const [g, c, x, y, z] of l) { g.translate(x, y, z); { const q = g.attributes.position; for (let i = 0; i < q.count; i++) q.setY(i, q.getY(i) - (q.getX(i) ** 2 + q.getZ(i) ** 2) / (2 * R)); } p.set(g.attributes.position.array, o); no.set(g.attributes.normal.array, o); for (let i = 0; i < g.attributes.position.count; i++) c.toArray(co, o + i * 3); o += g.attributes.position.count * 3; g.dispose(); }
      const G = new THREE.BufferGeometry(); G.setAttribute('position', new THREE.BufferAttribute(p, 3)); G.setAttribute('normal', new THREE.BufferAttribute(no, 3)); G.setAttribute('color', new THREE.BufferAttribute(co, 3)); return G; };
    return [junta(l), junta(neon)];
  }
  const campoE = k => { const r = k % 3 === 1 ? 21 : 40, nf = [8, 6, 5][k % 3], G = [new THREE.CircleGeometry(r - 2, nf, 0, Math.PI), new THREE.CircleGeometry(r - 2, nf, 0, Math.PI)], p = []; G.forEach((g, i) => { g = g.toNonIndexed(); g.translate(-160 + (k % 3 === 1 ? i * 46 - 23 : 0), .3, 89); if (!i || k % 3 === 1) p.push(...g.attributes.position.array); }); const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(p), 3)); g.computeVertexNormals(); return g; }; // campo de energia na boca do hangar
  let neonB = null, campoB = null; const trocar = (k, co, R) => { const [g, n] = moldar(modeloB = k, acB = co, R); malhaB.geometry.dispose(); neonB.geometry.dispose(); campoB.geometry.dispose(); malhaB.geometry = g; neonB.geometry = n; campoB.geometry = campoE(k); };
  // aterro: do pátio até encontrar o terreno, em toda a volta. É ele que assenta a base no chão, em qualquer inclinação
  const NC = 5, BORDA = []; { const v = [[-PX, -PZ], [PX, -PZ], [PX, PZ], [QX1, PZ], [QX1, QZ], [QX0, QZ], [QX0, PZ], [-PX, PZ]]; // contorno da base, com a direção para fora em cada ponto
    for (let i = 0; i < 8; i++) { const [x0, z0] = v[i], [x1, z1] = v[(i + 1) % 8], [xa, za] = v[(i + 7) % 8], L = Math.hypot(x1 - x0, z1 - z0), La = Math.hypot(x0 - xa, z0 - za), nx = (z1 - z0) / L, nz = -(x1 - x0) / L, ma = (z0 - za) / La, mz = -(x0 - xa) / La, n = Math.max(1, Math.round(L / 18)); BORDA.push([x0, z0, nx + ma, nz + mz]); for (let q = 1; q < n; q++) BORDA.push([x0 + (x1 - x0) * q / n, z0 + (z1 - z0) * q / n, nx, nz]); } }
  const NT = BORDA.length;
  function aterrar(c) {
    const A = aterro.geometry.attributes, P = A.position, K = A.color, cor = new THREE.Color(SOLO_B[c.nome] || 0x77706a), v = V(), curva = (x, z) => (x * x + z * z) / (2 * c.R);
    for (let i = 0; i <= NT; i++) { const [x0, z0, nx, nz] = BORDA[i % NT], chao = r => { v.copy(base.d).multiplyScalar(c.R).addScaledVector(EX, x0 + nx * r).addScaledVector(EZ, z0 + nz * r).normalize(); return ac.superf(c, v) - base.topo; };
      let re = BEIRA + 3; while (re < BEIRA + 160 && chao(re) < -.35 - (re - BEIRA) * INCL) re += 3;
      for (let j = 0; j < NC; j++) { const f = Math.max(0, (j - 1) / (NC - 2)), r = j ? BEIRA + (re - BEIRA) * f : -3, x = x0 + nx * r, z = z0 + nz * r, y = (j === NC - 1 ? chao(re) - 1.2 : -.35 - Math.max(0, r - BEIRA) * INCL) - curva(x, z), q = i * NC + j, t = .86 + .24 * (Math.sin(i % NT * 12.9898 + j * 78.233) * 43758.5453 % 1); P.setXYZ(q, x, y, z); K.setXYZ(q, cor.r * t, cor.g * t, cor.b * t); } }
    P.needsUpdate = K.needsUpdate = true; aterro.geometry.computeVertexNormals(); aterro.geometry.computeBoundingSphere();
  }
  { const mt = () => new THREE.MeshLambertMaterial({ vertexColors: true }); const vazia = () => new THREE.BufferGeometry(); malhaB = new THREE.Mesh(vazia(), mt()); neonB = new THREE.Mesh(vazia(), new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide })); campoB = new THREE.Mesh(vazia(), new THREE.MeshBasicMaterial({ color: 0x58c8ff, transparent: true, opacity: .22, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending })); campoB.renderOrder = 5; trocar(0, CORES_B[0], 1e7); luzesB.add(neonB, campoB); const G = new THREE.BufferGeometry(), nq = (NT + 1) * NC, ix = []; for (const k of ['position', 'normal', 'color']) G.setAttribute(k, new THREE.BufferAttribute(new Float32Array(nq * 3), 3)); for (let i = 0; i < NT; i++) for (let j = 0; j < NC - 1; j++) { const q = i * NC + j; ix.push(q, q + NC, q + 1, q + 1, q + NC, q + NC + 1); } G.setIndex(ix); aterro = new THREE.Mesh(G, mt()); aterro.material.side = malhaB.material.side = THREE.DoubleSide; grupo.add(malhaB, aterro);
    const g = new THREE.CylinderGeometry(5, 3, 1500, 12, 1, true); g.translate(0, 750, 0); const y = g.attributes.position, k = new Float32Array(y.count * 4); for (let i = 0; i < y.count; i++) { k[i * 4] = 1; k[i * 4 + 1] = .78; k[i * 4 + 2] = .3; k[i * 4 + 3] = y.getY(i) > 700 ? 0 : 1; }
    g.setAttribute('color', new THREE.BufferAttribute(k, 4)); facho = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: .55, side: THREE.DoubleSide, depthWrite: false, fog: false, blending: THREE.AdditiveBlending })); facho.renderOrder = 6; marcas.add(facho);
    const NA = 40, ga = new THREE.BufferGeometry(); ga.setAttribute('position', new THREE.BufferAttribute(new Float32Array(NA * 3), 3)); area = new THREE.Points(ga, new THREE.PointsMaterial({ size: 9, color: 0xffc64a, transparent: true, opacity: .9, depthWrite: false, fog: false })); area.frustumCulled = false; area.renderOrder = 6; marcas.add(area);
    if (SombraU.on && !Cena.ultra) grupo.traverse(o => o.layers.enable(4));
    if (!Cena.ultra) grupo.add(luzesB);
    if (Cena.ultra) { for (const g of [grupo, marcas]) g.traverse(o => o.layers.set(1)); grupo.traverse(o => o.layers.enable(4)); luzesB.traverse(o => o.layers.set(1)); grupo.add(luzesB); for (const o of [malhaB, aterro]) { Planetas.molhar(o.material); Reflexo.rico(o.material, 'geral'); } } }
  const eixoY = new THREE.Vector3(0, 1, 0), agua = (c, d) => c.nome === 'Terra' ? Planetas.agua(d.x, d.y, d.z) : !!(c.mesh.userData && c.mesh.userData.rel && Planetas.aguaDe(c.mesh.userData.rel, d.x, d.y, d.z));
  const lados = d => { a.set(Math.abs(d.y) < .9 ? 0 : 1, Math.abs(d.y) < .9 ? 1 : 0, 0).cross(d).normalize(); b.crossVectors(d, a); }, volta = (d, r, w, out) => out.copy(d).addScaledVector(a, Math.cos(w) * r).addScaledVector(b, Math.sin(w) * r).normalize();
  function por(c, d) { // monta a base neste ponto do mundo
    base.c = null; base.d.copy(d).normalize(); base.pista = c === ac.terra && Planetas.portosPerto(base.d.x, base.d.y, base.d.z, 1).some(p => e0.fromArray(p.d).distanceTo(base.d) * c.R < 60); lados(base.d); let m = ac.superf(c, base.d);
    if (!base.pista) { // rumo da pista: o que pega o terreno mais plano. A altura é a do ponto mais alto embaixo dela, para nada furar o piso
      const pts = []; for (let x = -PX; x <= PX; x += 40) for (const z of [-PZ, 0, PZ]) pts.push([x, z]); for (let x = QX0; x <= QX1; x += 40) for (let z = 60; z <= QZ; z += 38) pts.push([x, z]);
      const A = V().copy(a), B = V().copy(b); let mel = 1e9, wm = 0; for (let i = 0; i < 12; i++) { const w = i * .5236; EX.copy(A).multiplyScalar(Math.cos(w)).addScaledVector(B, Math.sin(w)); EZ.crossVectors(EX, base.d); let lo = 1e9, hi = -1e9; for (let q = 0; q < pts.length; q += 2) { d0.copy(base.d).multiplyScalar(c.R).addScaledVector(EX, pts[q][0]).addScaledVector(EZ, pts[q][1]).normalize(); const h = ac.superf(c, d0); lo = Math.min(lo, h); hi = Math.max(hi, h); } if (hi - lo < mel) { mel = hi - lo; wm = w; } }
      EX.copy(A).multiplyScalar(Math.cos(wm)).addScaledVector(B, Math.sin(wm)); EZ.crossVectors(EX, base.d); for (const [x, z] of pts) { d0.copy(base.d).multiplyScalar(c.R).addScaledVector(EX, x).addScaledVector(EZ, z).normalize(); m = Math.max(m, ac.superf(c, d0)); }
    }
    base.boia = !base.pista && (agua(c, base.d) || c.tipo === 'gas' && c.nome !== 'Vênus'); base.topo = base.pista ? m : base.boia ? Math.max(m, c.R) + 3 : m + .6;
    if (!base.pista) { const k = base.boia ? FLUTUA : [0, 1, 2, 4, 5, 3][st.i % 6], co = CORES_B[(st.i * 5 + (st.i / 6 | 0)) % 6]; if (k !== modeloB || co !== acB || c.R < 2e6) { trocar(k, co, c.R); } }
    const P = area.geometry.attributes.position, r = c === ac.terra ? 480 : Math.min(420, c.R * .35); e0.copy(base.d).multiplyScalar(base.topo);
    for (let i = 0; i < P.count; i++) { volta(base.d, r / c.R, i / P.count * 6.2832, d0); const h = ac.superf(c, d0) + 5; P.setXYZ(i, d0.x * h - e0.x, d0.y * h - e0.y, d0.z * h - e0.z); } P.needsUpdate = true;
    facho.quaternion.setFromUnitVectors(eixoY, base.d); if (!base.pista) grupo.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(EX, base.d, EZ)); aterro.visible = !base.boia; if (!base.pista && !base.boia) aterrar(c); base.c = c; base.p.copy(c.mesh.position).addScaledVector(base.d, base.topo); if (S) dBase = Math.acos(clamp(S.radial.dot(base.d), -1, 1)) * c.R;
  }
  // MARCO: o lugar da missão, para quem voa livre: coluna de luz e contorno, sem plataforma. Escolhido uma vez por missão (st.lug, guardado na partida) e nunca mais muda
  const PRAZO = 10, PRAZO_A = 4 /* s: fora da área · longe dos anéis */, FOLGA = 380 /* u além do mais perto que chegou do anel */, RM = 480; let anP = null, anMin = 1e9, anD = 0; const marcoP = V();
  function marcar(c) {
    const l = st.lug; let d; if (l && l.i === st.i && l.m === c.nome) d = V().fromArray(l.d); else { d = lugarNovo(c); st.lug = { i: st.i, m: c.nome, d: d.toArray() }; ac.guardar(); }
    const h = ac.superf(c, d), r = Math.min(RM, c.R * .35); contorno(c, d, h, r); marco = { c, d, h, r };
  }
  // partida nova: à frente da pista. Senão, seco, plano, longe dos prédios e de dia: a uns 10 km da nave se ela já está nesse mundo
  function lugarNovo(c) {
    const aqui = S.P === c && !S.hiper && S.alt < c.R * .5; if (aqui && !st.i && S.noChao && !st.guia) { const f = d0.copy(S.nose).addScaledVector(S.radial, -S.nose.dot(S.radial)).normalize(); return V().copy(S.radial).multiplyScalar(c.R).addScaledVector(f, 2600).normalize(); }
    const sol = V().copy(Espaco.solPos).sub(c.mesh.position).normalize(), eixo = V().copy(aqui ? S.radial : sol), g = aqui ? Math.min(.6, 24000 / c.R) : .7; let mel = null, mk = 1e9; lados(eixo); const A = V().copy(a), B = V().copy(b);
    for (let i = 0; i < 40; i++) { const w = i * 2.39996 + st.i, r = g * (.6 + .8 * (i * .618 % 1)), d = V().copy(eixo).multiplyScalar(Math.cos(r)).addScaledVector(A, Math.cos(w) * Math.sin(r)).addScaledVector(B, Math.sin(w) * Math.sin(r)).normalize(); lados(d); const h0 = ac.superf(c, d); let k = (agua(c, d) ? 4000 : 0) + (c === ac.terra && Planetas.cidade(d.x, d.y, d.z) > .05 ? 2000 : 0) + (Math.abs(d.y) > .85 ? 1000 : 0) - d.dot(sol) * 60; for (let j = 0; j < 6; j++) k += Math.abs(ac.superf(c, volta(d, RM / c.R, j * 1.047, e0)) - h0); if (k < mk) { mk = k; mel = d; } }
    return mel;
  }
  function contorno(c, d, h, r) { // coluna de luz e círculo em volta de um ponto do mundo
    const P = area.geometry.attributes.position; lados(d); e0.copy(d).multiplyScalar(h); for (let i = 0; i < P.count; i++) { volta(d, r / c.R, i / P.count * 6.2832, d0); const y = ac.superf(c, d0) + 5; P.setXYZ(i, d0.x * y - e0.x, d0.y * y - e0.y, d0.z * y - e0.z); } P.needsUpdate = true;
    facho.quaternion.setFromUnitVectors(eixoY, d);
  }
  // onde a base fica: na Terra, um aeroporto (na primeira missão, uma plataforma perto: o aeroporto vizinho fica a quase 8 mil u); nos outros mundos, à frente da nave, na distância que os anéis pedem, em terreno plano
  function escolher(c) {
    const h = d0.copy(S.nose).addScaledVector(S.radial, -S.nose.dot(S.radial)); if (h.lengthSq() < 1e-3) h.set(S.radial.y, -S.radial.x, .1); h.normalize(); const u = c0.copy(S.radial), f = V().copy(h);
    if (c === ac.terra && st.i) { let mel = null, mk = -9; for (const p of Planetas.portosPerto(u.x, u.y, u.z, 3)) { a.fromArray(p.d); const g = a.distanceTo(u) * Config.K; /* mesma distância em u de antes: ~12 mil */  b.copy(a).addScaledVector(u, -a.dot(u)).normalize(); const k = -Math.abs(g - .85) * 1.6 + b.dot(f) * .5 + clamp(a.dot(S.sol) * 3, -.3, .5); if (k > mk) { mk = k; mel = p; } } por(c, V().fromArray(mel.d)); return; }
    const ei = V().crossVectors(u, f).normalize(), g0 = clamp((c === ac.terra ? Math.max(3, M().n - st.n) * 205 : M().n * 205) / c.R, Math.min(.06, 900 / c.R), 2.7) /* o mínimo é em u: em ângulo, num mundo de tamanho real, a base caía a 150 mil u */; let mel = null, mk = 1e9;
    for (let i = 0; i < 36; i++) { const d = V().copy(u).applyAxisAngle(ei, g0 + (i % 6 - 2) * Math.min(.06, g0 * .1)).applyAxisAngle(u, ((i / 6 + 1 >> 1) * ((i / 6 | 0) % 2 ? 1 : -1)) * .14); lados(d); const h0 = ac.superf(c, d); let k = (agua(c, d) ? 60 : 0) + (c === ac.terra && Planetas.cidade(d.x, d.y, d.z) > .05 ? 60 : 0); /* nem na água, nem no meio dos prédios */ for (let j = 0; j < 12; j++) k += Math.abs(ac.superf(c, volta(d, (j & 1 ? 250 : 120) / c.R, j * .5236, e0)) - h0); if (k < mk) { mk = k; mel = d; } }
    por(c, mel);
  }
  // chão da plataforma: chamado a toda hora pela física; sai na primeira conta quando não é o mundo da base
  function piso(c, d, h) { if (c !== base.c || base.pista) return h; const r = forada(d); return r > BEIRA + 160 ? h : r === 0 ? Math.max(h, base.topo) : base.boia ? h : Math.max(h, base.topo - .35 - Math.max(0, r - BEIRA) * INCL); }
  const naBase = (c, d) => c === base.c && !base.pista && forada(d) === 0;
  base.eixo = EX; base.limpo = (x, y, z) => { d0.set(x, y, z); return !!base.c && !base.pista && forada(d0) < 16; }; // árvore, pedra e casa não nascem aqui

  // ---------- GUIA: um sinal na tela que aponta a base ou o próximo mundo (sprite, nada de HTML por quadro)
  const guia = (() => {
    const tx = f => { const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d'); x.lineWidth = 5; x.lineJoin = 'round'; x.strokeStyle = '#ffc64a'; x.fillStyle = '#ffc64a'; x.shadowColor = '#000'; x.shadowBlur = 5; f(x); return new THREE.CanvasTexture(c); };
    const alvo = tx(x => { for (const k of [0, 1, 2, 3]) { x.beginPath(); x.arc(32, 32, 21, k * 1.571 + .3, k * 1.571 + 1.27); x.stroke(); } x.beginPath(); x.arc(32, 32, 5, 0, 7); x.fill(); }), seta = tx(x => { x.beginPath(); x.moveTo(20, 12); x.lineTo(48, 32); x.lineTo(20, 52); x.lineTo(28, 32); x.closePath(); x.fill(); });
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: alvo, transparent: true, depthTest: false, depthWrite: false, fog: false })); s.name = 'guia'; s.renderOrder = 30; s.visible = false; s.frustumCulled = false; if (Cena.ultra) s.layers.set(1); scene.add(s); let lado = 1, lx = 0, ly = 0;
    return { s, mira: alvo, por(cam, p, soFora, soDentro) {
      a.copy(p).sub(cam.position).normalize().applyQuaternion(q0.copy(cam.quaternion).conjugate()); const ty = Math.tan(cam.fov * Math.PI / 360) * 10, txx = ty * cam.aspect; let x, y, fora = a.z > -.05;
      if (Math.abs(a.x) > .12) lado = a.x < 0 ? -1 : 1; if (fora) { const w = Utils.clamp((a.z + .05) / .5, 0, 1); a.y *= 1 - .8 * w; if (Math.abs(a.x) < .25 * w) a.x = lado * .25 * w; /* atrás da nave: mostra para que lado virar, nunca o chão, e sem trocar de lado a cada quadro */ const l = Math.hypot(a.x, a.y) || 1; x = a.x / l * 1e3; y = a.y / l * 1e3; } else { x = a.x / -a.z * 10; y = a.y / -a.z * 10; }
      const mx = txx * .84, my = ty * (soFora ? .5 : .72), k = Math.max(Math.abs(x) / mx, Math.abs(y) / my); if (k > 1) { fora = true; x /= k; y /= k; if (s.visible && s.material.map === seta) { x = lx + (x - lx) * .2; y = ly + (y - ly) * .2; } lx = x; ly = y; } else fora = false;
      const m = fora ? seta : alvo; if (s.material.map !== m) s.material.map = m; s.material.rotation = fora ? Math.atan2(y, x) : 0;
      s.position.set(x, y, -10).applyQuaternion(cam.quaternion).add(cam.position); s.scale.setScalar(ty * (fora ? .1 : .14)); s.visible = fora ? !soDentro : !soFora; } };
  })(), q0 = new THREE.Quaternion();

  // o alvo está do outro lado do mundo: em vez de apontar para dentro do chão, o sinal fica no horizonte, na direção de quem vai por cima
  const h1 = V(), h2 = V(), pG = V(); let alvoG = null, soFora = true, pertoB = false;
  // primeira decolagem, com o jogo parado: uma seta grande embaixo do anel amarelo (em cima dele, se não couber: lá fica o painel)
  let guiaOn = false; const setaG = (() => { const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d'); x.beginPath(); for (const [i, j] of [[48, 10], [80, 10], [80, 62], [108, 62], [64, 116], [20, 62], [48, 62]]) x.lineTo(i, j); x.closePath(); x.lineJoin = 'round'; x.lineWidth = 9; x.strokeStyle = '#1a1305'; x.stroke(); x.fillStyle = '#ffd740'; x.fill();
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(c), transparent: true, depthTest: false, depthWrite: false, fog: false })); s.name = 'guia'; s.renderOrder = 31; s.visible = false; s.frustumCulled = false; if (Cena.ultra) s.layers.set(1); scene.add(s); return s; })();
  // MOSTRAR O DESTINO: só na ida da Terra para a Lua, onde ficam as explicações. A câmera vira para a Lua e aproxima, o jogo para, e uma seta mostra aonde ir
  // de dia o azul do céu apaga a Lua de verdade: nesta cena ela é desenhada por cima, no lugar e no tamanho certos
  const luaV = (() => { const c = document.createElement('canvas'); c.width = c.height = 256; const x = c.getContext('2d'); let g = x.createRadialGradient(128, 128, 96, 128, 128, 128); g.addColorStop(0, 'rgba(235,240,255,.55)'); g.addColorStop(1, 'rgba(235,240,255,0)'); x.fillStyle = g; x.fillRect(0, 0, 256, 256); x.beginPath(); x.arc(128, 128, 100, 0, 7); x.clip(); g = x.createRadialGradient(100, 96, 10, 128, 128, 112); g.addColorStop(0, '#f4f3ee'); g.addColorStop(.75, '#cfcdc8'); g.addColorStop(1, '#9d9ca0'); x.fillStyle = g; x.fillRect(0, 0, 256, 256);
    x.fillStyle = 'rgba(112,112,122,.42)'; for (const [i, j, r, s] of [[92, 88, 30, 1], [136, 84, 18, 1], [158, 104, 20, 1], [178, 128, 15, .9], [82, 128, 34, 1.2], [104, 160, 20, .8], [190, 92, 9, .8], [64, 100, 16, 1.3]]) { x.beginPath(); x.ellipse(i, j, r, r * s, .4, 0, 7); x.fill(); }
    for (const [i, j, r] of [[118, 206, 8], [96, 126, 5], [70, 146, 4], [160, 176, 6], [146, 196, 4], [186, 160, 5], [132, 56, 4], [110, 178, 3]]) { x.fillStyle = 'rgba(250,250,245,.8)'; x.beginPath(); x.arc(i, j, r, 0, 7); x.fill(); x.fillStyle = 'rgba(120,120,128,.6)'; x.beginPath(); x.arc(i + r * .15, j + r * .15, r * .6, 0, 7); x.fill(); }
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(c), transparent: true, depthTest: false, depthWrite: false, fog: false })); s.renderOrder = 29; s.visible = false; s.frustumCulled = false; if (Cena.ultra) s.layers.set(1); scene.add(s); return s; })();
  const vl = { on: false, t: 0, k: 0, p: V(), alem: false, abriu: false }, vq = new THREE.Quaternion(), vm = new THREE.Matrix4(), vo = V(); let olhando = false;
  function olhar(cam, dt, cima) {
    if (!vl.on && vl.k <= 0) { olhando = luaV.visible = false; return; } olhando = true; const pausa = !!Telas.atual(), L = corpo && corpo.mesh; if (vl.on && L && !pausa) { vl.t += dt; vl.k = Math.min(1, vl.k + dt / 2); } else if (!vl.on) vl.k = Math.max(0, vl.k - dt / .9);
    if (pausa && vl.on) return; // parado: a câmera fica onde está
    if (L && vl.on) { vl.p.copy(L.position); vl.alem = false; pG.copy(vl.p); horizonte(pG, S); if (pG.distanceToSquared(vl.p) > 1) { vl.alem = true; vl.p.copy(pG); } }
    const e = Utils.suave(0, 1, vl.k); cam.position.addScaledVector(cima, 14 * e); vm.lookAt(cam.position, vl.p, cima); vq.setFromRotationMatrix(vm); cam.quaternion.slerp(vq, e); cam.fov += ((vl.alem ? 50 : 3.4) - cam.fov) * e; if (cam.aspect > 1) cam.rotateY(Math.atan(Math.tan(cam.fov * Math.PI / 360) * cam.aspect * .55) * e); /* tela deitada: o painel fica à esquerda e a Lua à direita */ cam.updateProjectionMatrix();
    if (luaV.visible = !!L && !vl.alem) { vo.copy(L.position).sub(cam.position); const d = vo.length(); luaV.position.copy(cam.position).addScaledVector(vo, 10 / d); luaV.scale.setScalar(20 * corpo.R / d * 1.28); luaV.material.opacity = e; }
    if (vl.on && vl.k >= 1 && vl.t > 2.6) { guiaOn = true; vl.abriu = true; ac.abrir('guia'); }
  }
  const naTela = (cam, p) => { a.copy(p).sub(cam.position); const d = a.length(); a.applyQuaternion(q0.copy(cam.quaternion).conjugate()); const ty = Math.tan(cam.fov * Math.PI / 360); return a.z < -1 ? { x: a.x / -a.z, y: a.y / -a.z, ty, tx: ty * cam.aspect, d } : null; };
  function setaNoAnel(cam) { const lua = vl.on && vl.abriu, n = guiaOn && (lua ? vl.p : ac.anel()), t = n && naTela(cam, n); if (setaG.visible = !!t) { const k = t.ty * .26, r = (lua ? vl.alem || !corpo ? 0 : corpo.R * 1.15 : Config.anelRaio * 1.25) / t.d + k * .55, cima = t.y - r - k * .5 < -t.ty * .96; setaG.material.rotation = cima ? 0 : Math.PI; setaG.position.set(t.x * 10, (t.y + (cima ? r : -r)) * 10, -10).applyQuaternion(cam.quaternion).add(cam.position); setaG.scale.setScalar(k * 10); } }
  // LUGARES sem destaque: a missão que não foi fixada e o aeroporto de entregas mais perto. Uma etiqueta apagada, só com o lugar dentro da tela
  const etiq = [0, 1].map(() => { const e = document.createElement('div'); e.className = 'lugarq'; e.hidden = true; document.body.appendChild(e); return e; }), entP = V(), entD = V(); let entT = 0, entN = '';
  const entrega = () => { const T = ac.terra; if (!pode || st.ac || Cargas.ativa || S.P !== T || S.hiper || S.alt > 6000) { entN = ''; entT = 0; return null; }
    if (performance.now() > entT) { entT = performance.now() + 2000; a.copy(S.pos).sub(T.mesh.position).normalize(); entD.fromArray(Planetas.portoPerto(a.x, a.y, a.z).d); entN = Cargas.porto(entD.toArray()).n; entD.multiplyScalar(ac.superf(T, entD) + 60); } return entP.copy(T.mesh.position).add(entD); };
  function etiquetas(cam) {
    const livreH = S && pode && !st.ac && !S.cena && !S.hiper && !Conversa.fase && !olhando && !Telas.atual() && !document.body.classList.contains('clean'), l = [livreH && marco && !st.fix && !Cargas.ativa && S.P === marco.c && [e0.copy(marcoP).addScaledVector(marco.d, 60), '◇ Missão', 60000], livreH && (p => p && [p, '▫ ' + entN, 20000])(entrega())];
    l.forEach((q, k) => { const e = etiq[k], t = q && q[0].distanceTo(S.pos) < q[2] && q[0].distanceTo(S.pos) > 500 && naTela(cam, q[0]), ok = !!t && Math.abs(t.x) < t.tx * .9 && Math.abs(t.y) < t.ty * .8; if (e.hidden === ok) e.hidden = !ok; if (!ok) return; if (e.dataset.n !== q[1]) e.dataset.n = e.textContent = q[1]; e.style.transform = 'translate(' + ((t.x / t.tx * .5 + .5) * innerWidth).toFixed(1) + 'px,' + ((.5 - t.y / t.ty * .5) * innerHeight).toFixed(1) + 'px) translate(-50%,-50%)'; });
  }
  const sinal = cam => { setaNoAnel(cam); etiquetas(cam); if (alvoG && !olhando) guia.por(cam, alvoG, soFora, pertoB); else guia.s.visible = false; }; // depois que a câmera do quadro está pronta: antes disso o sinal tremia

  function horizonte(al, s) { const P = s.P; if (!P || !P.mesh) return; h1.copy(al).sub(s.pos); const d = h1.length(); h1.multiplyScalar(1 / d); h2.copy(P.mesh.position).sub(s.pos); const k = h2.dot(h1), R = P.R * .985; if (k <= 0 || k >= d || h2.lengthSq() - k * k > R * R) return; h1.addScaledVector(s.radial, -h1.dot(s.radial)); if (h1.lengthSq() < 1e-3) h1.copy(s.nose).addScaledVector(s.radial, -s.nose.dot(s.radial)); const D = h2.length(), q = Math.sqrt(Math.max(0, 1 - (P.R / D) * (P.R / D))); al.copy(s.pos).addScaledVector(h1.normalize(), 3000 * P.R / D).addScaledVector(s.radial, -3000 * q + 260); }

  // ---------- TRILHO: anéis de viagem, do lugar da nave até o mundo da missão, no espaço e em dobra. Ficam parados: a distância entre eles (e o tamanho)
  // cresce ao sair e diminui ao chegar, como a velocidade da dobra. Não contam ponto nem erro; quem sai do caminho ganha outro, a partir de onde está.
  const trilho = (() => {
    const K = Cena.coarse ? 6 : 8, geo = new THREE.TorusGeometry(1, .05, 8, 44), mt = [[.95, 0xffd740], [.5, 0x44ddff]].map(([o, c]) => new THREE.MeshBasicMaterial({ color: Cena.ultra ? new THREE.Color(c).multiplyScalar(1.3) : c, transparent: true, opacity: o, fog: false, depthWrite: false }));
    const ms = Array.from({ length: K }, () => { const m = new THREE.Mesh(geo, mt[1]); m.name = 'guia'; m.visible = false; m.frustumCulled = false; if (Cena.ultra) m.layers.set(1); scene.add(m); return m; });
    const A = V(), D = V(), T = V(), c = V(), z = new THREE.Vector3(0, 0, 1), Q = new THREE.Quaternion(), api = { quadro, sumir, ponto: null, eixo: D, get faltam() { return ds.length - i; } }, pt = V(), pAnt = V(), q0p = V(), d0p = V(), sh = V(), h3r = V(); let qA = null, ds = [], vAnt = 0, i = 0, tras = 0, alvo = null, fim = 0, espera = 0, somT = 0, curva = false, on = false;
    const parada = d => d.nome === 'Abismo' ? abismo().Rh * 2 : d.pl ? d.pl.R + zonaDe(d.pl) * 1.08 : /* antes da zona: dentro dela estes anéis somem, e o último sumia na cara */ d.chegada;
    const s0h = u => { T.copy(S.nose).addScaledVector(u, -S.nose.dot(u)); if (T.lengthSq() < 1e-4) T.set(u.y, -u.x, .1); return T; };
    const raioDe = a => Math.max(46, .075 * Math.min(a, curva ? a : L - a + 900)); let L = 0;
    // os mundos andam na órbita: os anéis do começo acompanham o mundo de onde a nave sai; os do fim, o de destino
    const anda = a => !curva && a > L / 2 ? sh.copy(alvo.pos).sub(d0p) : qA ? sh.copy(qA.mesh.position).sub(q0p) : sh.set(0, 0, 0), lugar = (k, out) => out.copy(A).addScaledVector(D, ds[k]).add(anda(ds[k]));
    function sumir() { if (!on) return; on = false; alvo = null; api.ponto = null; for (const m of ms) m.visible = false; }
    function montar(s, d) {
      alvo = d; fim = parada(d); d0p.copy(d.pos); A.copy(s.pos); qA = null; { let m = 1e18; for (const k of corpos) { if (k.ativo === false || k.morre) continue; const r = A.distanceTo(k.mesh.position); if (r < k.R * 2 + 14000 && r - k.R < m) { m = r - k.R; qA = k; } } if (qA) q0p.copy(qA.mesh.position); } T.copy(d.pos); D.copy(T).sub(A); let len = D.length(); D.multiplyScalar(1 / len); curva = false; L = len - fim;
      let pior = null, pk = 1e18; for (const k of corpos) { if (k === d.pl || k.ativo === false || k.morre) continue; c.copy(k.mesh.position).sub(A); const h = c.dot(D); if (h <= 0 || h >= len || h > pk) continue; if (c.lengthSq() - h * h < k.R * k.R * 1.32) { pior = k; pk = h; } }
      if (pior) { // um mundo no caminho: contorna por fora antes de seguir
        c.copy(D).multiplyScalar(pk).add(A).sub(pior.mesh.position); if (c.lengthSq() < pior.R * pior.R * .01) c.copy(s.nose).addScaledVector(D, -s.nose.dot(D)); if (c.lengthSq() < 1e-6) c.set(-D.y, D.x, .1);
        T.copy(pior.mesh.position).addScaledVector(c.normalize(), pior.R * 1.7 + 1500); D.copy(T).sub(A); len = D.length(); D.multiplyScalar(1 / len); curva = true; L = len; }
      { // junto de um mundo o caminho pode mergulhar nele (destino do outro lado): primeiro sobe de lado, até o globo sair da frente; daí o caminho é refeito
        let q = null, qd = 1e18; for (const k of corpos) { if (k === d.pl || k.ativo === false || k.morre) continue; const r = A.distanceTo(k.mesh.position); if (r < k.R * 3 && r - k.R < qd) { q = k; qd = r - k.R; } }
        if (q) { c.copy(A).sub(q.mesh.position); const r = c.length(); c.multiplyScalar(1 / r); const s = D.dot(c); if (s < (r < q.R * 1.1 ? .3 : 0) && r * Math.sqrt(1 - s * s) < q.R * 1.12) { D.addScaledVector(c, -s); if (D.lengthSq() < 1e-4) D.copy(s0h(c)); D.normalize().multiplyScalar(.82).addScaledVector(c, .57).normalize(); L = q.R * 1.3; curva = true; } }
      }
      if (qA && qA.nome === 'Terra' && !curva) { // saindo da Terra a rota começa inclinada, nunca a pino: assim o próximo anel e o horizonte cabem juntos na tela (altura.js). Lá em cima ela é refeita, reta
        c.copy(A).sub(qA.mesh.position); const r = c.length(), k = D.dot(c.multiplyScalar(1 / r)); if (r - qA.R < 450000 && k > .72) { D.addScaledVector(c, -k); if (D.lengthSq() < .06) { h3r.copy(s0h(c)).normalize(); D.addScaledVector(h3r, .3); } D.normalize().multiplyScalar(.74).addScaledVector(c, .67).normalize(); L = 900000; curva = true; } }
      ds = []; i = 0; if (L < 1200) return; for (let a = 700; a < (curva ? L : L / 2); a *= 1.8) ds.push(a); if (!curva) { const t = []; for (let b = 900; b < L / 2; b *= 1.8) t.push(L - b); ds.push(...t.reverse()); } ds.push(L); Q.setFromUnitVectors(z, D);
    }
    function quadro(s, d) {
      if (!d) { sumir(); return; } const dt = s.dt; espera -= dt; somT -= dt; on = true;
      if (alvo === d && dt > 0 && pAnt.distanceTo(s.pos) > 5000 + (vAnt + s.speed) * dt * 4) alvo = null; pAnt.copy(s.pos); vAnt = s.speed; // saltou de lugar (portal, recomeço): o caminho antigo não vale mais
      if (alvo !== d) { montar(s, d); espera = .6; }
      let h = 0, lat = 0; const mede = () => { c.copy(s.pos).sub(A).sub(anda(i < ds.length ? ds[i] : L)); h = c.dot(D); lat = Math.sqrt(Math.max(0, c.lengthSq() - h * h)); }; mede();
      // um anel à frente nunca é remarcado: só sai quando a nave passa por ele ou o deixa para trás. O caminho é refeito se ela der as costas por 2 s
      const rumoA = () => { lugar(i, T).sub(s.pos); return T.dot(s.nose) / (T.length() || 1); };
      while (i < ds.length && h >= ds[i]) { const dentro = lat < raioDe(ds[i]) * 1.3; if (!dentro && rumoA() > 0) break; if (dentro && somT <= 0) { somT = .12; ac.coletar(lugar(i, T), s.hiper); } i++; mede(); espera = Math.min(espera, 0); }
      tras = i < ds.length && rumoA() < .1 ? tras + dt : 0;
      if (espera <= 0 && (i < ds.length ? tras > 2 : s.pos.distanceTo(d.pos) - fim > 1500)) { montar(s, d); espera = .6; tras = 0; }
      for (let k = 0; k < K; k++) { const m = ms[k], a = ds[i + k]; m.visible = a !== undefined; if (!m.visible) continue; lugar(i + k, m.position); m.quaternion.copy(Q); m.scale.setScalar(raioDe(a)); m.material = mt[k ? 1 : 0]; }
      api.ponto = i < ds.length ? lugar(i, pt) : null;
    }
    return api;
  })();

  // ---------- FUMAÇA: motor em pane ou casco batido. Só existe enquanto sai
  const NF = Cena.coarse ? 34 : 80, fp = new Float32Array(NF * 3).fill(-1e5), fc = new Float32Array(NF * 4), fv = Array.from({ length: NF }, V), fl = new Float32Array(NF), fum = (() => {
    const c = document.createElement('canvas'); c.width = c.height = 32; const x = c.getContext('2d'), g = x.createRadialGradient(16, 16, 0, 16, 16, 16); g.addColorStop(0, 'rgba(255,255,255,.8)'); g.addColorStop(.5, 'rgba(255,255,255,.35)'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(0, 0, 32, 32);
    const G = new THREE.BufferGeometry(); G.setAttribute('position', new THREE.BufferAttribute(fp, 3)); G.setAttribute('color', new THREE.BufferAttribute(fc, 4));
    const m = new THREE.Points(G, new THREE.PointsMaterial({ size: 4.2, map: new THREE.CanvasTexture(c), vertexColors: true, transparent: true, depthWrite: false, fog: true })); m.frustumCulled = false; m.visible = false; scene.add(m); return m; })(); let iF = 0, saiF = 0, vivas = 0;
  function fumaca(dt, forca) {
    if (!(forca > 0) && !vivas) { fum.visible = false; return; } if (!vivas || S.pos.distanceToSquared(fum.position) > 9e6) { fum.position.copy(S.pos); fp.fill(-1e5); fl.fill(0); }
    saiF += dt * forca * (Cena.coarse ? 20 : 44); vivas = 0;
    for (; saiF >= 1; saiF--) { const i = iF = (iF + 1) % NF; a.copy(S.pos).addScaledVector(S.nose, -3.2).sub(fum.position); fp[i * 3] = a.x + (Math.random() - .5); fp[i * 3 + 1] = a.y + (Math.random() - .5); fp[i * 3 + 2] = a.z + (Math.random() - .5); fv[i].copy(S.nose).multiplyScalar(S.speed * .55).addScaledVector(S.radial, 3).add(a.set(Math.random() - .5, Math.random() - .5, Math.random() - .5).multiplyScalar(5)); fl[i] = 1.5; const k = .1 + Math.random() * .16; fc[i * 4] = fc[i * 4 + 1] = fc[i * 4 + 2] = k; }
    for (let i = 0; i < NF; i++) { if (fl[i] <= 0) continue; fl[i] -= dt; if (fl[i] <= 0) { fp[i * 3] = -1e5; fc[i * 4 + 3] = 0; continue; } vivas++; const k = fv[i]; k.multiplyScalar(Math.exp(-1.4 * dt)); fp[i * 3] += k.x * dt; fp[i * 3 + 1] += k.y * dt; fp[i * 3 + 2] += k.z * dt; fc[i * 4 + 3] = .75 * Math.min(1, fl[i]); }
    fum.visible = vivas > 0 || forca > 0; if (vivas === 0 && forca > 0) vivas = 1; fum.geometry.attributes.position.needsUpdate = fum.geometry.attributes.color.needsUpdate = true;
  }

  // ---------- ANDAMENTO
  const diz = t => Boosts.mostrar(t), metade = () => { st.n = Math.floor(st.n / 2); st.t = 0; st.vida = 3; };
  function comecarAneis() {
    const m = M(); st.f = 'aneis'; st.t = 0; foraT = 0; dMin = 1e9; marco = null; frio = 0; if (!st.n) st.pane = false; if (!base.c || base.c !== corpo || st.base !== st.i) if (corpo && !corpo.sol) { escolher(corpo); st.base = st.i; }
    cenaOk = false; Cenas.limpar(); /* a fila que já está à frente continua e vale para a missão */ if (S.started && !S.solo) diz(REGRA[m.tipo] || m.ordem);
  }
  const pagaDe = i => 40 + 15 * i; // anéis que a missão paga ao ser cumprida
  function concluir() {
    const m = M(), nm = nomeDe(m.m); st.i++; st.ac = false; st.fix = false; rec = false; st.f = 'viajar'; st.n = 0; st.t = 0; st.vida = 3; st.pane = false; st.dano = 0; AudioFX.nivel(); AudioFX.encaixe && AudioFX.encaixe(1, true); { const v = pagaDe(st.i - 1); Carteira.ganhar(v); diz('missão concluída · +' + v + ' anéis'); } ac.vibra([40, 60, 120]); if (S.parada) Povo.visitar(M().de); aprendeu(); Conquistas.marcar('missao1'); if (st.i >= 7) Conquistas.marcar('missao7'); abrirT = S.parada ? 6 : 3; if (S.parada) Cenas.faixas(abrirT); ac.guardar();
  }
  function passarAneis() { const m = M(); AudioFX.nivel();
    if (m.tipo === 'sol') { ac.manual(); st.f = 'fuga'; st.t = 0; Cenas.comecar('erupcao', S, corpo); diz('ERUPÇÃO SOLAR · SUBA AGORA'); Feedback.impacto(1); ac.vibra([80, 40, 160]); }
    else if (m.tipo === 'abismo') { ac.manual(); st.f = 'mergulho'; diz('coleta completa'); } else { st.f = 'pousar'; st.t = 0; diz(m.volta ? 'a onda vem aí · pouse antes dela' : 'anéis completos · pouse na base'); } ac.guardar(); }
  // um anel atravessado (frac: 0 no centro, 1 na borda)
  function anel(frac) {
    if (!vivo || st.f !== 'aneis') return; const m = M(); frio = 0; if (m.tipo === 'precisao' && frac > PRECISO) { diz('mais perto do centro'); return; }
    st.n++; if (m.tipo === 'pane' && !st.pane && st.n >= m.n >> 1) { st.pane = true; diz('PANE NO MOTOR'); AudioFX.pancada && AudioFX.pancada(.8); Feedback.impacto(.8); ac.vibra([60, 40, 60, 40, 200]); }
    if (st.n >= m.n) passarAneis(); painelT = 0;
  }
  function errou() { if (!vivo || st.f !== 'aneis') return; const m = M(); if (m.tipo === 'sequencia' && st.n) { st.n = Math.max(0, st.n - 4); diz('sequência quebrada · -4 anéis'); } else if (m.tipo === 'carga') perderCarga(); painelT = 0; }
  function perderCarga() { if (--st.vida <= 0) { metade(); diz('a carga quebrou · metade dos anéis'); } else diz(st.vida === 1 ? 'a carga não aguenta outra' : 'cuidado com a carga'); }
  function bateu() { Cargas.bateu(); if (!vivo) return; st.dano = Math.min(.9, st.dano + .3); if (st.dano >= .6) diz('motor danificado · pouse na base para consertar'); if (M().tipo === 'carga' && (st.f === 'aneis' || st.f === 'pousar')) { if (st.vida <= 1) { st.f = 'aneis'; } perderCarga(); } painelT = 0; }
  // o relógio zerou ou a nave foi engolida. 0: o jogo decide (volta para a pista) · 1: continua aqui · 2: volta para fora do buraco negro
  function falhou(engolida) { if (!vivo) return 0; if (engolida) { if (M().tipo !== 'abismo') return 0; metade(); if (st.f === 'mergulho') st.f = 'aneis'; return 2; } if (st.f !== 'aneis' && st.f !== 'fuga') return st.i ? 1 : 0; metade(); painelT = 0; return 1; }

  // ---------- ACEITAR, CANCELAR, FIXAR (conversa ou painel de missões)
  function aceitar() { if (!on() || st.ac || Cargas.ativa) return false; if (Conversa.fase) Conversa.parar(); st.ac = true; st.fix = true; marco = null; ac.fixouMissao(null); st.lida = st.i; st.f = 'viajar'; rec = false; foraT = 0; painelT = 0; ac.aceita(); ac.guardar(); return true; }
  function cancelar(txt) { if (!st.ac) return; st.ac = false; Object.assign(st, { f: 'viajar', n: 0, t: 0, vida: 3, pane: false, base: null }); rec = true; vl.on = false; foraT = 0; painelT = 0; Cenas.limpar(); Aneis.rumo = null; Aneis.baixo = false; ac.renova(); /* os anéis da missão somem na hora e nasce uma fila livre à frente */ marco = null; /* a coluna de luz volta para o lugar dela */ diz(txt || 'missão cancelada'); AudioFX.falha(); ac.guardar(); }
  // depois da pergunta (tela 'perdida') ou pelo painel: do primeiro anel, a partir de onde a nave está
  function reiniciar() { if (!st.ac) return; Object.assign(st, { f: 'viajar', n: 0, t: 0, vida: 3, pane: false, base: null }); foraT = 0; dMin = 1e9; anP = null; painelT = 0; Cenas.limpar(); Aneis.limpar(); ac.aceita(); ac.guardar(); }
  function recusar() { rec = true; painelT = 0; ac.volta(); ac.guardar(); diz('voo livre · as missões ficam no menu de pausa'); }
  // voo livre: a missão fixada só aponta o caminho; quem chega na área recebe a chamada
  const naArea = m => marco ? S.P === marco.c && !S.hiper && marcoP.distanceTo(S.pos) < marco.r * 1.6 : m.tipo === 'abismo' ? !S.hiper && S.pos.distanceTo(abismo().pos) < abismo().chegada * 1.15 : !!corpo && perto();
  function livre(s) {
    const m = M(); vl.on = false; if (!corpo || corpo.nomeM !== m.m) { corpo = achar(m.m); if (corpo) corpo.nomeM = m.m; }
    if (corpo && corpo.morre) { diz(nomeDe(m.m) + ' não existe mais · missão cancelada'); st.i++; st.base = null; corpo = null; abrirT = 2.5; return; }
    if (!corpo || corpo.sol || corpo.ativo === false || m.tipo === 'abismo') marco = null; else { if ((!marco || marco.c !== corpo || st.lug.i !== st.i) && !s.cena) marcar(corpo); if (marco) marcoP.copy(corpo.mesh.position).addScaledVector(marco.d, marco.h); }
    const aqui = naArea(m), voando = !s.noChao; if (!aqui) rec = false; const guiaM = st.fix && !Conversa.on;
    marcas.visible = !Conversa.on && !!marco && s.P === marco.c && !s.hiper && marcoP.distanceTo(s.pos) < 60000; if (marcas.visible) { marcas.position.copy(marcoP); area.visible = marcoP.distanceTo(s.pos) < 6000; facho.material.opacity = guiaM ? .4 + .12 * Math.sin(s.t * 2) : .14; } // sem fixar, a coluna é só um fio de luz
    if (guiaM && !aqui && voando && !s.hiper && !s.cena) { const d = marco ? marcoP : (destino() || {}).pos; if (d) { alvoG = pG.copy(d); if (marco) alvoG.addScaledVector(marco.d, 30); horizonte(alvoG, s); soFora = false; pertoB = false; fx.setaAnel = true; } }
    // a conversa: na base, logo depois de cumprir a anterior; ou ao chegar na área da missão fixada
    if (!s.cena && !s.hiper) {
      if (st.i && st.lida < st.i) { if (s.parada && !Povo.vis) fx.giro = .3; abrirT -= s.dt; if (abrirT <= 0 && (!(s.parada && Visita.espera) || Conversa.pulou)) { /* espera quem vem falar chegar e parar */ st.lida = st.i; ac.guardar(); ac.soltar(); Conversa.comecar(API.ordem()); } else if (s.parada && Visita.perto) Conversa.chamar(API.ordem()); }
      else if (aqui && (st.fix || marco) && !rec && voando && !Conversa.fase && s.dt > 0) { ac.soltar(); Conversa.comecar(API.ordem()); }
    }
    Conversa.quadro(s.dt); if ((painelT -= s.dt) <= 0) { painelT = .5; escrever(textoLivre(aqui)); }
  }
  // carga em andamento: a mesma seta, a mesma coluna de luz e o mesmo painel das missões
  let marcaK = null;
  function entregando(s) {
    if (on() && st.lida < st.i) st.lida = st.i; marco = null; if (Conversa.fase) Conversa.parar(); vl.on = false; const q = cgQ = Cargas.quadro(s); if (!q) { marcaK = null; marcas.visible = false; painelT = 0; return; }
    if (q.d !== marcaK) { marcaK = q.d; if (q.d) { d0.fromArray(q.d); contorno(q.c, V().copy(d0), ac.superf(q.c, d0), q.raio); } }
    marcas.visible = !!q.d && s.P === q.c && !s.hiper; if (marcas.visible) { marcas.position.copy(q.p); area.visible = q.p.distanceTo(s.pos) < 6000; facho.material.opacity = .4 + .12 * Math.sin(s.t * 2); }
    if (!s.noChao && !s.hiper && !s.cena && !(s.P === q.c && !q.d)) { alvoG = pG.copy(q.p); if (q.d) alvoG.addScaledVector(s.radial, 20); horizonte(alvoG, s); soFora = pertoB = false; fx.setaAnel = true; }
    if (s.P !== q.c && (destT -= s.dt) <= 0) { destT = 1; const d = Cosmos.destinos.find(d => d.pl === q.c); if (d && !Cosmos.fixoAtual()) Cosmos.fixar(d); }
    if ((painelT -= s.dt) <= 0) { painelT = .5; const l = licao(); escrever(l ? [l, q.linha[0], 1] : q.linha); }
  }
  function textoLivre(aqui) {
    if (!st.fix || Conversa.on) return ''; const l = licao(); if (l) return [l, 'voo livre', 1]; const nm = nomeDe(M().m); if (S.hiper) return '';
    return ['Missão ' + (st.i + 1) + ' · ' + nm, aqui ? 'aceite no menu de pausa' : marco && S.P === marco.c ? marcoP.distanceTo(S.pos) > 30000 ? 'abra um portal ou siga a seta' : 'siga a coluna de luz' : S.P === corpo ? 'desça até a área da missão' : 'a seta aponta para lá', 0];
  }
  const preso = () => vivo && st.f === 'aneis' && !!base.c && base.c === corpo && S.P === corpo && !S.hiper; // anéis da missão: parados no lugar, não nascem de novo à frente da nave
  // longe da área com a missão valendo: a contagem corre e, se ninguém voltar, a missão é cancelada
  const prazo = () => preso() ? PRAZO_A : PRAZO;
  // afastando-se do próximo anel: conta do ponto mais perto a que a nave já chegou dele, então vale para qualquer distância inicial
  function largou(s) { if (!preso() || s.noChao) return false; const n = ac.anel(); if (!n) return false; const d = n.distanceTo(s.pos); if (n !== anP) { anP = n; anMin = anD = d; } anMin = Math.min(anMin, d); vindo = d < anD - .01; anD = d; return d > Math.max(450, anMin + (foraT ? FOLGA * .6 : FOLGA)); }
  let vindo = false;
  function vigiar(s, dt, m, noAb) {
    const la = largou(s);
    if (dBase > dAnt + 2500 || dBase < dAnt - 2500) dMin = dBase; dAnt = dBase; const temB = base.c === corpo && !m.sol && m.tipo !== 'abismo' && m.tipo !== 'sol'; if (temB && s.P === corpo) dMin = Math.min(dMin, dBase);
    const fora = m.tipo === 'abismo' ? !noAb : s.P !== corpo || s.hiper || s.alt > zonaDe(corpo) * 1.7 || temB && dBase > dMin + 4000 || la; if (!fora) { if (foraT) painelT = 0; foraT = 0; return; }
    if (s.cena || !(dt > 0) || la && vindo && foraT) return; /* já está voltando: a contagem espera */ const pz = prazo(), a0 = Math.ceil(pz - foraT); foraT += dt; const r = Math.ceil(pz - foraT); if (r !== a0 || foraT === dt) { painelT = 0; AudioFX.tick(); } if (foraT >= pz) { foraT = 0; painelT = 0; ac.soltar(); ac.abrir('perdida'); }
  }

  const perto = () => S.P === corpo && !S.hiper && S.alt < zonaDe(corpo);
  const pega = v => clamp(340 + v * 1.9 + v * v / 300, 400, 3000); // a que distância o pouso automático assume: quanto mais rápida a nave, mais longe
  let campA = null;
  function quadro(s) { // s: dt, t, pos, nose, radial, P, alt, hiper, livre, speed, boost, parada, solo, noChao, cam, started, uni, cena, fp
    S = s; const { dt } = s; if (campA !== (on() && st.ac)) document.body.classList.toggle('campanha', campA = on() && st.ac); /* na campanha não há placar: rank, recorde e combo voltam quando ela termina */ pode = on() && s.started && !s.uni; vivo = pode && st.ac; fx.semTurbo = fx.solta = false; fx.fila = false; fx.auto = false; fx.leme = 1; fx.cego = false; fx.zona = false; fx.relogio = vivo ? .75 : 0; /* em voo livre o tempo não corre; na campanha o relógio é mais manso: sem o foguete, um piloto calmo não perde a missão */ fx.base = Config.velCruz; fx.vento = 0; fx.calor = st.i > 3 || st.zerou ? .4 : .8; fx.giro = 0; fx.velho = on() ? clamp((st.i - 4) / 10, 0, 1) : 0; fx.motor = st.i > 2 || st.zerou ? 1.12 : 1; fx.ima = st.i > 7 || st.zerou ? 1.15 : 1;
    if (base.c) { base.p.copy(base.c.mesh.position).addScaledVector(base.d, base.topo); const d = base.p.distanceTo(s.cam.position); grupo.visible = !s.uni && !base.pista && d < 16000 && base.c.ativo !== false && !base.c.morre; grupo.position.copy(base.p); if (grupo.visible) { // de longe o relevo é desenhado com blocos maiores, que passavam por cima do piso: a base ganha a disputa de profundidade por uma folga que cresce com a distância
        d0.copy(s.cam.position).sub(base.p); const hz = d0.dot(base.d), D = Math.hypot(fora(d0.dot(EX), d0.dot(EZ)), hz), u0 = .14 * Utils.suave(12, 160, D) * s.cam.near / Math.max(d, 60) * 16777216, un = u0 < 60 ? 0 : -Math.pow(3, Math.floor(Math.log(u0) / Math.log(3))); /* em degraus: no WebGPU cada valor é um pipeline */ for (const o of [malhaB, aterro, neonB, campoB]) { o.material.polygonOffset = true; o.material.polygonOffsetUnits = un; } } marcas.visible = vivo && !s.hiper && st.base === st.i && (st.f === 'aneis' || st.f === 'pousar') && d < 40000 && base.c.ativo !== false; marcas.position.copy(base.p); if (marcas.visible) { facho.material.opacity = .4 + .12 * Math.sin(s.t * 2); area.visible = d < 6000; } dBase = Math.acos(clamp(s.radial.dot(base.d), -1, 1)) * base.c.R; } else grupo.visible = marcas.visible = false;
    if (!vivo) { trilho.sumir(); Aneis.rumo = null; Aneis.baixo = false; alvoG = null; fx.setaAnel = false; fumaca(dt, 0); Cargas.ver(s); if (Cargas.ativa && s.started && !s.uni) entregando(s); else if (pode) livre(s); else if ((painelT -= dt) <= 0) { painelT = 1; escrever(''); } return; }
    const m = M(); if (!corpo || corpo.nomeM !== m.m) { corpo = achar(m.m); if (corpo) corpo.nomeM = m.m; }
    if (corpo && corpo.morre) { diz(nomeDe(m.m) + ' não existe mais · missão cancelada'); Cenas.limpar(); st.i++; st.n = 0; st.f = 'viajar'; st.base = null; corpo = null; abrirT = 2.5; return; } // o piloto destruiu o mundo da missão
    const noAb = m.tipo === 'abismo' && !s.hiper && s.pos.distanceTo(abismo().pos) < abismo().chegada * 1.15, aqui = m.tipo === 'abismo' ? noAb : corpo && perto(), voando = !s.noChao;
    // ---- fases
    if (st.f === 'viajar') { if (aqui && !s.cena) comecarAneis(); }
    else if (st.f === 'aneis' || st.f === 'pousar') { vigiar(s, dt, m, noAb); if (!st.ac) { fx.relogio = 0; return; } }
    fx.fila = !s.hiper && s.P === corpo && (st.f === 'aneis' || st.f === 'pousar'); // anéis da missão valendo: sem supercruzeiro, que desligava a fila no meio do caminho (game.js)
    if (st.f === 'aneis') {
      Aneis.rumo = m.tipo === 'abismo' ? RA : base.c === corpo && corpo && !corpo.sol ? (RB.c = corpo, RB.falta = m.n - st.n, RB.quieto = false, RB.manso = !st.i, RB) : null; Aneis.baixo = m.tipo === 'rasante';
      if (m.tipo === 'abismo') { RA.p = abismo().pos; fx.zona = true; } else if (corpo && corpo.sol) fx.zona = true;
      if (m.t && voando && dt > 0) { st.t += dt; if (st.t > m.t) { metade(); diz('tempo da missão esgotado · metade dos anéis'); AudioFX.falha(); painelT = 0; } }
      if (m.tipo === 'cego') { fx.cego = true; fx.vento = 7; } else if (m.tipo === 'carga') { fx.vento = 9; fx.leme = .8; fx.base = 90; /* carregada, um pouco mais lenta que o cruzeiro */ } else if (m.tipo === 'planar') { fx.semTurbo = voando; fx.base = 105; }
      else if (m.tipo === 'gelo' && voando) { frio = Math.min(1, frio + dt / 7); fx.leme = 1 - .5 * frio; }
    } else { Aneis.baixo = false; const dv = st.f === 'viajar' && s.P !== corpo && destino(); Aneis.rumo = st.f === 'pousar' && base.c === corpo ? (RB.c = corpo, RB.falta = 0, RB.quieto = dBase < 1100, RB) : dv ? (RV.alvo.copy(dv.pos), RV) : null; if (st.f !== 'fuga') fx.relogio = 0; if (m.tipo === 'carga' && st.f === 'pousar') fx.leme = .8; }
    if (st.f === 'fuga') { fx.relogio = 0; st.t += dt; if (Math.random() < dt * 2) Feedback.impacto(.25 + st.t * .012); if (s.P !== corpo || s.hiper || s.alt > 5000) { concluir(); return; } if (st.t > 40) { metade(); st.f = 'aneis'; diz('a erupção alcançou a nave · metade dos anéis'); Feedback.impacto(1); AudioFX.falha(); } }
    // ---- o que acontece em volta: a lua já está no céu quando os anéis começam; o resto entra na hora marcada
    if (m.cena && st.f === 'aneis' && !cenaOk && voando) { const [tp, k] = m.cena, vai = st.n >= Math.floor(m.n * k); if (tp === 'lua' && Cenas.tipo !== 'lua' && !st.lua) Cenas.comecar('lua', s, corpo); if (vai) { cenaOk = true; if (tp === 'lua') { Cenas.disparar(); st.lua = true; } else Cenas.comecar(tp, s, tp === 'naufragio' ? null : corpo); } }
    if (m.volta && st.f === 'pousar' && voando && dt > 0) { st.t += dt; if (st.t > m.volta) { metade(); st.f = 'aneis'; diz('a onda passou · metade dos anéis'); Feedback.impacto(1); s.flash(.6); AudioFX.falha(); } }
    // ---- a galáxia muda: depois que a tela da missão fecha, uma vez só
    if (st.ev < st.i && st.lida >= st.i && !s.cena && !s.hiper && dt > 0) { const e = EVENTOS.find(e => e.i === st.i); if (!e || acontece(e)) st.ev = st.i; }
    // ---- motor doente: tosse e solta fumaça
    const ruim = st.pane ? 1 : st.dano >= .6 ? .8 : st.dano >= .25 ? .35 : 0; if (ruim >= .8 && voando && !s.hiper && !s.livre) { tos = (tos + dt) % 2.8; if (s.boost && !st.pane && (avisoM -= dt) <= 0) { avisoM = 25; diz('motor danificado · pouse na base para consertar'); } if (tos > 1.7) fx.semTurbo = true; }
    fumaca(dt, s.hiper || s.cena || s.parada ? 0 : ruim);
    // ---- perto da base a missão assume: o foguete desliga, os comandos ficam presos e a nave pousa sozinha. O controle volta quando ela para
    if (st.f === 'pousar' && s.P === base.c && !s.hiper && !s.cena) {
      // nunca com anel ainda à frente: primeiro ele passa pelo último, que fica quase em cima da base
      if (!pediu && !s.noChao && (!Aneis.lista.length || s.speed > 150 && dBase < pega(s.speed) * .8) && dBase < pega(s.speed) && s.alt < 1000 + s.speed * 3) { pediu = true; ac.pousar(); diz('pouso automático'); }
      else if (pediu && !s.solo && !Pouso.descendo && dt > 0) pediu = false; // algo tirou a nave do pouso: tenta de novo
      if (pediu && s.parada && dBase > raio()) pediu = false; // parou fora da área: devolve o controle
    } else pediu = false;
    fx.auto = pediu; if (pediu || st.f === 'pousar' && dBase < Math.max(700, pega(s.speed) * 1.3) && Aneis.lista.length < 2 && s.P === base.c && a.copy(base.p).sub(s.pos).dot(s.nose) > 0) fx.semTurbo = fx.solta = true; // no último anel o foguete já solta: ela não passa da base. De costas para ela, o piloto quer ir embora: foguete livre · solta: baixa também o manche do celular (a tosse do motor não baixa)
    if (dt > 0) { if (vl.abriu) { vl.on = vl.abriu = false; st.guiaL = true; ac.guardar(); } guiaOn = false; }
    // ---- segunda missão, da Terra para a Lua: antes de sair, a câmera mostra o destino
    if (st.i === 1 && !st.zerou && !st.guiaL && !vl.on && dt > 0 && st.lida === 1 && !Conversa.fase && st.f === 'viajar' && corpo && s.P === ac.terra && !s.cena && !s.hiper && s.alt < 3000 && (s.noChao ? s.parada : Pouso.e.modo === 'voo')) { vl.on = true; vl.t = 0; vl.k = 0; vl.abriu = false; ac.soltar(); }
    // ---- primeira decolagem: assim que o primeiro anel está à vista, o jogo para e mostra o que seguir
    if (st.i === 0 && !st.zerou && !st.guia && st.n < 3 && st.lida === 0 && !Conversa.fase && st.f === 'aneis' && voando && !s.cena && !s.hiper && Pouso.e.modo === 'voo' && dt > 0 && s.alt > 30) { const n = ac.anel(); if (n) { guiaT += dt; if (guiaT > .8 && !Aneis.apagando() && Aneis.lista[0].escAtual > Aneis.lista[0].esc * .75 && (t => t && t.d > 90 && Math.abs(t.x) < t.tx * .7 && Math.abs(t.y) < t.ty * .6)(naTela(s.cam, n))) { st.guia = guiaOn = true; ac.abrir('guia'); return; } } } else guiaT = 0;
    // ---- pouso
    if (st.f === 'pousar' && s.parada && s.P === base.c && dBase <= raio()) { concluir(); return; }
    // ---- a dobra já aponta para o destino da missão
    if (st.f === 'viajar' || st.f === 'mergulho') { if ((destT -= dt) <= 0) { destT = 1; const d = destino(); if (d && !Cosmos.fixoAtual() && s.pos.distanceTo(d.pos) > d.chegada + 900) Cosmos.fixar(d); } }
    // ---- sinal: a mesma seta em todas as missões
    const ve = !s.hiper && !s.cena && !s.parada && !fx.cego && voando && st.f !== 'fuga', n = ve && ac.anel(); alvoG = null; fx.setaAnel = false; soFora = true; pertoB = st.f === 'pousar' && dBase < (pertoB ? 1500 : 1200);
    if (ve) { // com anéis na frente, a seta é deles; a mira da base só perto dela
      if (pertoB && base.c) { alvoG = pG.copy(base.p).addScaledVector(base.d, 30); soFora = false; fx.setaAnel = true; }
      else if (st.f !== 'fuga' && n) { alvoG = pG.copy(n); fx.setaAnel = true; }
      else if (st.f === 'pousar' && base.c) { alvoG = pG.copy(base.p); horizonte(alvoG, s); }
      else if (trilho.ponto) { alvoG = pG.copy(trilho.ponto); fx.setaAnel = true; }
      if (foraT > 0 && corpo) { alvoG = pG.copy(m.tipo === 'abismo' ? abismo().pos : n && preso() ? n : base.c === corpo ? base.p : corpo.mesh.position); horizonte(alvoG, s); soFora = false; fx.setaAnel = true; } }
    trilho.quadro(s, (st.f === 'viajar' || st.f === 'mergulho') && voando && !s.zona && !s.cena && !Aneis.lista.length ? destino() : null);
    estudar(s); if ((painelT -= dt) <= 0) { painelT = .5; { const l = texto(); if (l) { l[2] = l[2] || 0; l[3] = avanco(); } escrever(l); } }
  }
  let tentou = 0;
  function acontece(e) {
    if (e.fim) { if (S.noChao || S.P && S.P.nome === e.fim) return false; /* espera o jogador sair de lá */ const r = Armas.alvos.find(r => r.nome === e.fim); if (r && !r.morre) Armas.disparar(r, e.modo, a.copy(r.pos).addScaledVector(eixoY, r.R * 4), true) && r.corpo && (r.corpo.morre = true); }
    if (e.nasce) { if (S.noChao) return false; if (++tentou > 400) { tentou = 0; return true; } a.copy(S.nose).addScaledVector(S.radial, .5 + r3() * .6).add(b.set(r3(), r3(), r3()).multiplyScalar(.8)).normalize(); const t = Armas.terreno(S.pos, a, (26000 + Math.random() * 90000) * Config.K); if (t.nao || t.de || !Armas.plantar(t, S.pos)) return false; tentou = 0; Cenas.faixas(5); }
    ac.guardar(); return true;
  }
  const r3 = () => Math.random() - .5;
  const RB = { c: null, d: base.d, falta: 0, quieto: false }, RV = { alvo: V() }, RA = { p: null, perf: { t: 3, ci: 3, est: ['loop', 'espiral', 'ondas'], esc: 1.05, amp: 1.1, arc: 200, incl: .2, varia: 0, pisca: 0, vento: 0, vida: 0 } }; let destT = 0, pediu = false;

  function destino() { // o destino da dobra; o planeta de outra estrela só existe quando se chega ao sistema dele
    if (!on()) return null; const m = M(), D = Cosmos.destinos; if (m.m === 'Terra') return D.find(d => d.nome === 'Terra') || { nome: 'Terra', pl: ac.terra, pos: ac.terra.mesh.position, chegada: ac.terra.R * 1.5 + 800, sys: Cosmos.sistemas[0] };
    if (m.tipo === 'abismo') return D.find(d => d.nome === 'Abismo'); const c = corpo || achar(m.m); return c && c.ativo !== false && D.find(d => d.pl === c) || D.find(d => d.nome === m.m) || null;
  }

  // ---------- TEXTO do painel: muda poucas vezes por minuto
  let avisoM = 8;
  const elM = $('missao'), t1 = elM.children[0], t2 = elM.children[1], tb = elM.children[2], tp = tb.firstChild; let antes = null, dIni = 0, faseB = '';
  // barra: quanto da etapa já foi: anéis passados, depois a distância até a base; em viagem, o caminho até o mundo. Anda em degraus de 5%: nada muda a cada quadro
  function avanco() {
    if (faseB !== st.i + st.f) { faseB = st.i + st.f; dIni = 0; } const m = M(), F = v => Math.round(clamp(v, 0, 1) * 20) * 5;
    if (st.f === 'aneis') return F(st.n / m.n); if (st.f === 'pousar') { dIni = Math.max(dIni, dBase, 1); return S.solo && dBase < raio() ? 100 : F(1 - dBase / dIni); }
    if (st.f === 'viajar') { const d = destino(); if (!d || !S) return 0; const k = Math.max(0, d.pos.distanceTo(S.pos) - (d.pl ? d.pl.R : 0)); dIni = Math.max(dIni, k, 1); return F(1 - k / dIni); } return 90;
  }
  function escrever(l) { const k = l ? l.join('|') : ''; if (k === antes) return; antes = k; elM.hidden = !l; if (l) { tb.hidden = l[3] === undefined; tp.style.transform = 'scaleX(' + (l[3] || 0) / 100 + ')'; elM.classList.toggle('aula', !!l[2]); elM.classList.toggle('temAnel', st.f === 'aneis'); t1.textContent = l[0]; t2.textContent = l[1]; } }
  const km = u => { const k = u / Config.kmU / 1; return k >= 1000 ? (k / 1000).toFixed(1).replace('.', ',') + ' mil km' : Math.max(10, Math.round(k / 50) * 50) + ' km'; };
  // primeira missão: uma lição por vez, no mesmo painel, maior. Some quando a pessoa faz (ou depois de 16 s) e não volta mais
  const aula = { ok: false, virou: 0, foguete: 0, t: 0, ant: new THREE.Vector3(), eixo: new THREE.Vector3() }; try { aula.ok = !!localStorage.getItem('elyAula'); } catch (_) {}
  function aprendeu() { if (aula.ok) return; aula.ok = true; try { localStorage.setItem('elyAula', '1'); } catch (_) {} }
  function estudar(s) { if (aula.ok || st.i || st.f !== 'aneis' || s.noChao || !(s.dt > 0)) return; aula.t += s.dt; if (aula.virou < .5) { if (aula.ant.lengthSq() && s.livreMao) aula.virou += aula.ant.angleTo(s.nose); if (aula.t > 16) aula.virou = 1; if (aula.virou >= .5) { aula.t = 0; painelT = 0; } } else if (aula.foguete < 1.2) { if (s.boost && s.livreMao) aula.foguete += s.dt; if (aula.t > 16) aula.foguete = 2; if (aula.foguete >= 1.2) { aula.t = 0; painelT = 0; } } aula.ant.copy(s.nose); }
  function licao() { if (!st.i && S.solo && S.parada && !fx.presa && !st.n) return Controle.diz('Aperte ESPAÇO para decolar', 'Suba o manche para decolar', 'Aperte A para decolar'); if (aula.ok || st.i || S.noChao) return null;
    if (st.f === 'aneis') { if (aula.virou < .5) return comandos()[0]; if (aula.foguete < 1.2) return comandos()[1]; if (st.n < 2) return 'Passe por dentro dos anéis'; if (aula.t < 8) return 'Siga a seta: ela aponta o próximo anel'; }
    else if (st.f === 'pousar' && dBase < 2400) return 'Continue até a base'; return null; }
  const comandos = () => { const T = Controle.meio === 'toque', G = typeof Controle !== 'undefined' && Controle.ativo; return G ? ['Use o analógico esquerdo para virar', 'Segure A para acelerar'] : T ? ['Arraste o dedo na tela para virar', 'Suba o manche até o topo para acelerar'] : ['Mova o mouse ou use WASD para virar', 'Segure ESPAÇO para acelerar']; };
  function texto() {
    if (foraT > 0) return [preso() ? 'Volte para os anéis' : 'Volte para a área da missão', 'perde a missão em ' + Math.max(0, Math.ceil(prazo() - foraT)) + ' s'];
    const li = licao(); if (li) return [li, st.f === 'aneis' ? 'anéis ' + st.n + '/' + M().n : 'a nave pousa sozinha', 1];
    const m = M(), nm = nomeDe(m.m), T = Controle.meio === 'toque', G = typeof Controle !== 'undefined' && Controle.ativo, guiar = st.i < 3; let q = '', d = '';
    if (st.f === 'aneis') { q = nm + ' · ' + st.n + '/' + m.n + (m.t ? ' · ' + Math.max(0, Math.ceil((m.t - st.t) / 5) * 5) + ' s' : m.tipo === 'carga' ? ' · ' + '◆'.repeat(st.vida) : '');
      d = S.solo && !S.parada && (S.boost || Pouso.e.auto) ? (T && !G ? 'a nave decola sozinha' : 'segure firme: a nave decola sozinha') : S.solo ? Cena.cmd('segure o foguete para decolar') : st.pane ? REGRA.pane : guiar ? st.n < 2 ? 'passe por dentro dos anéis' : st.n < 6 ? 'a seta mostra o próximo anel' : 'os anéis levam até a base' : m.tipo === 'corrida' || m.tipo === 'carga' || m.tipo === 'sol' ? '' : REGRA[m.tipo] || ''; }
    else if (st.f === 'pousar') { q = 'Pouse na base' + (m.volta ? ' · ' + Math.max(0, Math.ceil((m.volta - st.t) / 5) * 5) + ' s' : ''); d = S.noChao && !S.solo ? 'pousando' : dBase < 2400 ? S.solo ? S.parada ? 'a base fica a ' + km(dBase) : 'freando' : 'a nave pousa sozinha' : 'siga a coluna de luz · ' + km(dBase); }
    else if (st.f === 'fuga') { q = 'Suba!'; d = 'fuja da erupção'; }
    else if (st.f === 'mergulho') { q = 'Abismo'; d = 'só falta entrar'; }
    else { q = 'Rumo a ' + nm; const perto = corpo && S.P === corpo; d = S.solo ? Cena.cmd('segure o foguete para decolar') : S.hiper ? Cena.cmd('segure o foguete até chegar') : perto ? 'desça até a zona dos anéis' : !S.livre ? 'siga os anéis até o espaço' : Cena.cmd('siga os anéis e segure o foguete'); }
    return [q, d];
  }

  // ---------- MAPA DA MISSÃO: a linha dos mundos e a área de agora. Desenhado só quando a tela abre
  const CORES = { Terra: '#5fb4ff', Lua: '#cfd6de', 'Vênus': '#f0cf8a', 'Mercúrio': '#b7a597', Sol: '#ffc24a', Marte: '#e0764a', Ceres: '#a9a59c', 'Éris': '#e6e4ee', 'Júpiter': '#e2b98e', Saturno: '#ecd9a0', Urano: '#9fe6ea', Netuno: '#5a86ff', 'Plutão': '#d9c3ad', Trappist: '#b98cff', Abismo: '#ff9a5a' };
  function mapa(cv) {
    const w = cv.width = 640, h = cv.height = 270, x = cv.getContext('2d'), G = '#ffc64a', C = x.canvas; x.clearRect(0, 0, C.width, h); const fo = Math.round(clamp(17 * 440 / (cv.clientWidth || 440), 17, 26)), en = fo > 20 ? 6 : 0; x.textAlign = 'center'; x.textBaseline = 'middle'; x.font = '600 ' + fo + 'px system-ui,sans-serif'; const m = M(), ti = (w - 60) / (N - 1);
    x.lineWidth = 3; for (let i = 0; i < N - 1; i++) { x.strokeStyle = i < st.i ? G : '#ffffff30'; x.beginPath(); x.moveTo(30 + i * ti + 9, 24); x.lineTo(30 + (i + 1) * ti - 9, 24); x.stroke(); }
    LISTA.forEach((l, i) => { const X = 30 + i * ti, at = i === st.i && !st.zerou; x.beginPath(); x.arc(X, 24, at ? 9 : 6, 0, 7); x.fillStyle = i < st.i || at || st.zerou ? CORES[l.m] : '#3a4660'; x.fill(); if (at) { x.strokeStyle = G; x.lineWidth = 2.5; x.beginPath(); x.arc(X, 24, 14, 0, 7); x.stroke(); } });
    const globo = (X, Y, R, cor) => { const g = x.createRadialGradient(X - R * .4, Y - R * .4, R * .1, X, Y, R); g.addColorStop(0, cor); g.addColorStop(1, '#0a1226'); x.fillStyle = g; x.beginPath(); x.arc(X, Y, R, 0, 7); x.fill(); }, area = (X, Y, r) => { x.fillStyle = '#ffc64a33'; x.strokeStyle = G; x.lineWidth = 2.5; x.beginPath(); x.arc(X, Y, r, 0, 7); x.fill(); x.stroke(); }, nave = (X, Y) => { x.fillStyle = '#fff'; x.beginPath(); x.moveTo(X + 9, Y); x.lineTo(X - 7, Y - 6); x.lineTo(X - 4, Y); x.lineTo(X - 7, Y + 6); x.fill(); }, nome = (t, X, Y, c) => { x.fillStyle = c || '#dbe6f2'; x.fillText(t, X, Y); };
    const Y = 158;
    if (base.c && base.c === corpo && st.base === st.i && S && S.P === corpo && (st.f === 'aneis' || st.f === 'pousar')) { // no mundo da missão: a nave, o caminho e a base, vistos de lado
      const R = 260, X = w / 2, cy = 412, g = clamp(Math.acos(clamp(S.radial.dot(base.d), -1, 1)), .9, 1.5) /* de perto os dois caíam no mesmo ponto, um texto por cima do outro */, a0 = -Math.PI / 2 - g / 2, a1 = a0 + g; globo(X, cy, R, CORES[m.m]);
      { const f = x.createLinearGradient(0, h - 70, 0, h); f.addColorStop(0, '#0000'); f.addColorStop(1, '#000'); x.globalCompositeOperation = 'destination-out'; x.fillStyle = f; x.fillRect(0, h - 70, w, 70); x.globalCompositeOperation = 'source-over'; } // o planeta some para baixo, sem corte reto
      const P = (an, r) => [X + Math.cos(an) * r, cy + Math.sin(an) * r], [bx, by] = P(a1, R + 4), [nx, ny] = P(a0, R + 16);
      x.setLineDash([3, 11]); x.lineCap = 'round'; x.lineWidth = 5; x.strokeStyle = '#8fe6ff'; x.beginPath(); x.arc(X, cy, R + 16, a0 + .1, a1 - .16); x.stroke(); x.setLineDash([]); area(bx, by, 36); x.fillStyle = G; x.beginPath(); x.arc(bx, by, 7, 0, 7); x.fill();
      x.save(); x.translate(nx, ny); x.rotate(a0 + Math.PI / 2); x.scale(2, 2); nave(0, 0); x.restore(); nome('Área da missão', bx, by - 74 - en, G); nome('faltam ' + km(dBase), bx, by - 51); nome('você', nx, ny - 32);
    } else { const an = S && S.P && S.P.nome && S.alt < RJ(S.P.R) * 3 ? S.P.nome : '', de = LISTA.find(l => nomeDe(l.m) === an), r1 = 44, r2 = m.m === 'Sol' || m.m === 'Júpiter' ? 64 : 52, X1 = 130, X2 = w - 150;
      if (an !== nomeDe(m.m)) { globo(X1, Y, r1, de ? CORES[de.m] : '#8294ad'); nome(an || 'Espaço', X1, Y + r1 + 20); x.setLineDash([3, 10]); x.lineCap = 'round'; x.lineWidth = 4; x.strokeStyle = '#8fe6ff'; x.beginPath(); x.moveTo(X1 + r1 + 14, Y - 8); x.quadraticCurveTo(w / 2, Y - 62, X2 - r2 - 22, Y - 8); x.stroke(); x.setLineDash([]); nave(X1 + r1 + 18, Y - 14); }
      if (m.m === 'Abismo') { x.fillStyle = '#000'; x.strokeStyle = CORES.Abismo; x.lineWidth = 6; x.beginPath(); x.arc(X2, Y, r2 - 14, 0, 7); x.fill(); x.stroke(); } else globo(X2, Y, r2, CORES[m.m]); area(X2, Y, r2 + 10); nome('Área da missão', X2, Y - r2 - 26, G); nome(nomeDe(m.m), X2, Y + r2 + 26); }
  }
  // até a missão ser aceita a nave não sai do lugar: sem comandos, sem foguete, sem decolagem automática. Só a vista se mexe
  // tocou no chão da base com a missão cumprida: até parar e a missão fechar ninguém decola, por nenhum controle
  const fechando = s => st.f === 'pousar' && s.solo && base.c && s.P === base.c && dBase <= raio();
  const passo = s => { quadro(s); if (!pode && Conversa.fase) Conversa.parar(); if (!vivo || s.cena || s.hiper || st.i !== 1) vl.on = false; fx.presa = pode && !s.cena && !s.hiper && (Conversa.on || vl.on || st.i > 0 && st.lida < st.i && s.noChao || fechando(s)); if (fx.presa) fx.auto = fx.semTurbo = true;
    else if (pode && st.i > 0 && st.lida < st.i && !s.hiper) fx.semTurbo = true; }; // no ar, com a próxima missão por contar: sem foguete, para não entrar na dobra antes da comunicação
  let cgQ = null; const aM = { p: V(), n: '', d: 0 }; // para o minimapa: onde fica a missão ou a carga de agora
  const API = { get prende() { return preso(); }, get alvoMapa() { if (Cargas.ativa) { if (!cgQ || !cgQ.c) return null; aM.p.copy(cgQ.p); aM.n = cgQ.nome; aM.d = 0; return aM; } if (!pode || !st.ac && !st.fix) return null; const b = vivo && st.base === st.i && base.c && (st.f === 'aneis' || st.f === 'pousar'), d = b || marco ? null : destino(); if (!b && !marco && !d) return null; aM.p.copy(b ? base.p : marco && !st.ac ? marcoP : d ? d.pos : base.p); aM.n = b ? 'Base' : marco ? 'Missão' : nomeDe(M().m); aM.d = d && d.pl ? Math.max(0, aM.p.distanceTo(S.pos) - d.pl.R) : 0; return aM; }, get campanha() { return on() && st.ac; }, olhar, get olhando() { return olhando; }, get guiaLua() { return vl.on ? vl.alem ? 2 : 1 : 0; }, quadro: passo, aceitar, recusar, cancelar, reiniciar, fixar(v, quieto) { if (st.fix !== v) { st.fix = v; painelT = 0; ac.guardar(); } if (!quieto) ac.fixouMissao(v ? API.destino() : null); },
    // o lugar da missão para o portal e o mapa: null quando ela não tem um ponto no chão (Sol, Abismo, mundo de outra estrela)
    get lugar() { return pode && !st.ac && !Cargas.ativa && marco ? { c: marco.c, d: marco.d, p: marcoP, r: marco.r } : null; }, get marcoFraco() { return pode && !st.ac && !st.fix && !Cargas.ativa && marco && S.P === marco.c ? marcoP : null; }, get livreJa() { return pode && !st.ac && !Cargas.ativa; }, get aceitaJa() { return st.ac; }, get fixada() { return st.fix; }, get fora() { return foraT; }, get marco() { return marco && marcoP; },
    voltou() { foraT = 0; dMin = 1e9; marco = null; if (st.ac && st.i && (st.f === 'aneis' || st.f === 'pousar' || st.f === 'mergulho')) st.f = 'viajar'; }, // levada de volta à pista: a missão continua aceita
    guia, sinal, trilho,
    fx, LISTA, N, piso, naBase, temBase: c => base.c === c, base, anel, errou, bateu, falhou, destino, mapa, texto,
    ligar(o) { ac = o; corpos = o.corpos; Cargas.ligar(o); }, ligada(v) { ligado = v; }, get on() { return on(); }, get vivo() { return vivo; }, get i() { return st.i; }, get fase() { return st.f; }, get st() { return st; }, get viajando() { return vivo && st.f === 'viajar'; },
    // para o radar e o controle da dobra
    get corpo() { return vivo && st.f !== 'pousar' ? corpo : null; }, get ponto() { return vivo && M().tipo === 'abismo' ? abismo().pos : null; }, get baseVista() { return vivo && st.base === st.i && (st.f === 'aneis' || st.f === 'pousar') && !!base.c; },
    // pouso assistido: perto da base, com os anéis prontos, a nave desce até a plataforma
    alvoPouso: p => vivo && st.f === 'pousar' && base.c && dBase < 6000 ? base.p.copy(base.c.mesh.position).addScaledVector(base.d, base.topo) : null,
    get trilha() { if (!vivo || st.f === 'viajar') return null; if (st.f === 'fuga') return 'perigo'; const k = Cenas.tipo; return k === 'guerra' || k === 'meteoros' ? 'guerra' : k === 'lua' && Cenas.luaT > 5 ? 'melancolia' : M().tipo === 'abismo' || M().tipo === 'precisao' ? 'melancolia' : null; },
    beira: p => { if (!pode || !st.fix || M().tipo !== 'abismo' || st.f === 'mergulho') return null; const o = abismo(); return p.distanceTo(o.pos) < o.chegada ? o : null; }, // a dobra acaba na borda, onde estão os anéis: com o manche em cima a nave entrava direto no buraco negro
    engolida: o => vivo && M().tipo === 'abismo' && st.f === 'mergulho' && o.nome === 'Abismo', fim() { Cenas.limpar(); st.zerou = true; st.i = N - 1; st.f = 'viajar'; st.n = 0; Conquistas.marcar('campanha'); },
    dificuldade: () => vivo || on() ? { nivel: Math.min(6, st.i * .5), fac: Math.max(.74, 1 - st.i * .02) } : null,
    ordem: () => { const m = M(); return { num: st.i + 1, nome: nomeDe(m.m), ordem: m.ordem, nota: m.nota, n: m.n, de: m.de || null, hum: m.hum, noticia: (EVENTOS.find(e => e.i === st.i) || {}).noticia || '' }; },
    // para o painel de missões
    resumo: () => ({ paga: pagaDe(st.i), atual: on() ? API.ordem() : null, aceita: st.ac, fixada: st.fix, lista: LISTA.map((l, i) => ({ nome: nomeDe(l.m), feita: st.zerou || i < st.i, agora: on() && i === st.i })) }),
    comandos, consertada() { st.dano = 0; }, recomecar() { Conversa.parar(); st = novo(); corpo = null; base.c = null; marco = null; rec = false; foraT = 0; abrirT = .6; Cenas.limpar(); }, atrasar(s) { abrirT = s; },
    guardar: () => ({ v: 2, a: st.ac, x: st.fix, i: st.i, f: st.f === 'fuga' ? 'aneis' : st.f, n: st.n, vida: st.vida, pane: st.pane, dano: st.dano, zerou: st.zerou, guia: st.guia, guiaL: st.guiaL, ev: st.ev, g: st.lug, l: Conversa.on || Conversa.fase ? st.i - 1 : st.lida /* saiu no meio da conversa: ela volta do começo */, b: base.c ? [base.c.nome, base.d.x, base.d.y, base.d.z, st.base === st.i ? 1 : 0] : null }),
    carregar(p) { Conversa.parar(); st = novo(); corpo = null; base.c = null; marco = null; rec = false; foraT = 0; dMin = 1e9; abrirT = 1; if (!p) return; if (!(p.v >= 2)) { const k = i => i < 6 ? i : i < 11 ? i + 1 : i + 2; p = { ...p, i: k(p.i | 0), ev: k(p.ev | 0) }; } /* partida de quando eram treze mundos: Ceres e Éris entraram no meio */ Object.assign(st, { i: clamp(p.i | 0, 0, N - 1), f: ['aneis', 'pousar', 'mergulho'].includes(p.f) ? p.f : 'viajar', n: Math.max(0, p.n | 0), vida: p.vida || 3, pane: !!p.pane, dano: +p.dano || 0, zerou: !!p.zerou, guia: !!p.guia, guiaL: !!p.guiaL, ev: p.ev | 0 }); st.lida = p.zerou || !Number.isFinite(p.l) ? st.i : clamp(p.l, -1, st.i); /* a missão já lida não abre de novo ao carregar */ { const g = p.g; st.lug = g && typeof g.m === 'string' && Array.isArray(g.d) && g.d.length === 3 && g.d.every(Number.isFinite) ? { i: g.i | 0, m: g.m, d: g.d } : null; } st.fix = p.x !== false && (!!st.lug || !!p.a); /* partida de antes do lugar fixo: começa sem fixar */ st.ac = !st.zerou && (typeof p.a === 'boolean' ? p.a : st.lida >= st.i); // partida de antes do voo livre: a missão de quem estava no meio continua aceita
     
      const c = p.b && corpos.find(c => c.nome === p.b[0]); if (c) { por(c, V().set(p.b[1], p.b[2], p.b[3])); st.base = p.b[4] ? st.i : null; if (!st.i && st.f === 'aneis') { base.c = null; st.base = null; } } // primeira missão: a base é marcada de novo à frente, na distância dos anéis que faltam
      if ((st.f === 'aneis' || st.f === 'pousar') && !['Sol', 'Abismo'].includes(M().m) && st.base === null) st.f = 'viajar'; },
  };
  return API;
})();
