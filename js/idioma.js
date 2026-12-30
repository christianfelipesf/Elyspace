'use strict';
/* ============================================================
   MÓDULO: Idioma — português (original), inglês e espanhol
   O jogo inteiro é escrito em português. Nos outros idiomas, este módulo traduz o texto NA HORA em que ele vai para a tela
   (textContent, innerHTML, aria-label, title e texto desenhado em canvas), então os outros módulos não precisam saber de nada.
   Em português nada é trocado: custo zero.
   Cada linha da tabela é  português|inglês|espanhol. Frases montadas em pedaços ("nasceu " + nome + " · mundo vivo") são
   traduzidas pedaço a pedaço, sempre pelo trecho mais longo. TEXTO NOVO NO JOGO: ponha a linha aqui.
   Escolha: menu principal, ou ?lang=en na URL; sem escolha, vale o idioma do aparelho (nem português nem espanhol: inglês).
   ============================================================ */
// navegador com armazenamento bloqueado (privado restrito, cookies proibidos): guarda só na memória, em vez de o jogo não abrir
for (const n of ['localStorage', 'sessionStorage']) try { window[n].getItem('x'); } catch (_) {
  const m = {}, api = { getItem: k => k in m ? m[k] : null, setItem: (k, v) => { m[k] = String(v); }, removeItem: k => { delete m[k]; }, clear: () => { for (const k in m) delete m[k]; } };
  try { Object.defineProperty(window, n, { value: new Proxy(m, { get: (o, k) => k in api ? api[k] : o[k], set: (o, k, v) => { o[k] = String(v); return true; } }), configurable: true }); } catch (_) {}
}
const Idioma = (() => {
  const LS = 'elyLang', TODOS = ['pt', 'en', 'es'];
  const ler = () => { try { return localStorage.getItem(LS); } catch (_) { return null; } };
  const doAparelho = () => { for (const l of navigator.languages || [navigator.language || 'pt']) { const c = String(l).slice(0, 2).toLowerCase(); if (TODOS.includes(c)) return c; } return 'en'; };
  const url = new URLSearchParams(location.search).get('lang'), lang = TODOS.includes(url) ? url : TODOS.includes(ler()) ? ler() : doAparelho();
  const TABELA = `
Pare e admire: pouse em qualquer lugar, solte o foguete e só olhe em volta|Stop and admire: land anywhere, release the rocket and just look around|Para y admira: aterriza donde quieras, suelta el cohete y solo mira alrededor
Pilotagem mais fina: o ar, o chão, os rivais e o jeito de fazer curva agora contam. Descubra voando|Finer flying: air, ground, rivals and how you turn now matter. Find out by flying|Pilotaje más fino: el aire, el suelo, los rivales y tu forma de girar ahora cuentan. Descúbrelo volando
Terra|Earth|Tierra
terra|earth|tierra
Lua|Moon|Luna
Sol|Sun|Sol
Mercúrio|Mercury|Mercurio
Vênus|Venus|Venus
Marte|Mars|Marte
Fobos|Phobos|Fobos
Júpiter|Jupiter|Júpiter
Ganimedes|Ganymede|Ganimedes
Calisto|Callisto|Calisto
Saturno|Saturn|Saturno
Reia|Rhea|Rea
Titã|Titan|Titán
Urano|Uranus|Urano
Titânia|Titania|Titania
Oberon|Oberon|Oberón
Netuno|Neptune|Neptuno
Tritão|Triton|Tritón
Plutão|Pluto|Plutón
Caronte|Charon|Caronte
Éris|Eris|Eris
Disnomia|Dysnomia|Disnomia
Órion|Orion|Orión
Hélios|Helios|Helios
Éridanus|Eridanus|Erídano
Errante|Wanderer|Errante
Cemitério de Naves|Ship Graveyard|Cementerio de Naves
Casulo|Cocoon|Capullo
Voraz|Devourer|Voraz
Berçário Aurora|Aurora Nursery|Vivero Aurora
Saco de Carvão|Coalsack|Saco de Carbón
Pulsar da Garra|Claw Pulsar|Pulsar de la Garra
Anel Cinzento|Grey Ring|Anillo Gris
Aglomerado Velho|Old Cluster|Cúmulo Viejo
Abismo|Abyss|Abismo
Farol Distante|Distant Beacon|Faro Lejano
Anel de Cygnus|Cygnus Ring|Anillo de Cygnus
Estação espacial|Space station|Estación espacial
Telescópio espacial|Space telescope|Telescopio espacial
Satélite|Satellite|Satélite
Cinturão de Kuiper|Kuiper Belt|Cinturón de Kuiper
Cinturão de asteroides|Asteroid belt|Cinturón de asteroides
Túnel de gelo|Ice tunnel|Túnel de hielo
Cometa de gelo|Ice comet|Cometa de hielo
Buraco negro|Black hole|Agujero negro
Mundo|World|Mundo
sistema distante|distant system|sistema lejano
nebulosa de emissão · berçário de estrelas|emission nebula · star nursery|nebulosa de emisión · vivero de estrellas
nebulosa escura · poeira que esconde as estrelas|dark nebula · dust that hides the stars|nebulosa oscura · polvo que oculta las estrellas
pulsar em remanescente de supernova · feixes varrem o espaço|pulsar in a supernova remnant · beams sweep space|púlsar en un remanente de supernova · sus haces barren el espacio
nebulosa planetária · anã branca no centro|planetary nebula · white dwarf at the center|nebulosa planetaria · enana blanca en el centro
aglomerado globular · milhares de estrelas antigas|globular cluster · thousands of ancient stars|cúmulo globular · miles de estrellas antiguas
buraco negro · horizonte de eventos, disco de acreção|black hole · event horizon, accretion disk|agujero negro · horizonte de sucesos, disco de acreción
mundo oceânico rente ao horizonte · o tempo passa devagar|ocean world skimming the horizon · time runs slowly|mundo oceánico al borde del horizonte · el tiempo pasa despacio
mundo de gelo em órbita do buraco negro|ice world orbiting the black hole|mundo de hielo en órbita del agujero negro
quasar · núcleo ativo com jatos|quasar · active core with jets|cuásar · núcleo activo con chorros
megaestrutura · anel artificial em volta da estrela|megastructure · artificial ring around the star|megaestructura · anillo artificial alrededor de la estrella
mundo sem estrela · a vida brilha no escuro|starless world · life glows in the dark|mundo sin estrella · la vida brilla en la oscuridad
destroços de uma batalha antiga · dá para voar por dentro dos cascos|wreckage of an ancient battle · fly inside the hulls|restos de una batalla antigua · puedes volar dentro de los cascos
campo de destroços|debris field|campo de restos
esfera alienígena inacabada · as placas têm passagens|unfinished alien sphere · there are gaps between the plates|esfera alienígena inacabada · hay pasos entre las placas
buraco negro devorando uma estrela · o rio de fogo dá para atravessar com a proteção|black hole devouring a star · the shield lets you cross the river of fire|agujero negro devorando una estrella · con la protección puedes cruzar el río de fuego
mundo vivo|living world|mundo vivo
mundo oceânico|ocean world|mundo oceánico
mundo desértico|desert world|mundo desértico
mundo de lava colorida|world of colored lava|mundo de lava de colores
mundo de lava|lava world|mundo de lava
mundo de gelo com um mar no equador|ice world with an equatorial sea|mundo de hielo con un mar en el ecuador
mundo de gelo com montanhas|ice world with mountains|mundo de hielo con montañas
mundo de gelo|ice world|mundo de hielo
mundo de geleiras e fendas|world of glaciers and crevasses|mundo de glaciares y grietas
gigante de gás|gas giant|gigante gaseoso
mundo de água|water world|mundo de agua
mundo de arquipélagos|archipelago world|mundo de archipiélagos
mundo de plantas luminosas|world of glowing plants|mundo de plantas luminosas
mundo de cogumelos|mushroom world|mundo de setas
jardim de cristais|crystal garden|jardín de cristales
mundo de florestas|forest world|mundo de bosques
mundo de dunas|dune world|mundo de dunas
mundo de cânions|canyon world|mundo de cañones
mundo de chapadas|mesa world|mundo de mesetas
mundo de crateras|crater world|mundo de cráteres
deserto de cristais|crystal desert|desierto de cristales
casa|home|casa
difícil|hard|difícil
planeta anão|dwarf planet|planeta enano
sistema binário|binary system|sistema binario
planeta sem estrela|starless planet|planeta sin estrella
sistema sem estrela|starless system|sistema sin estrella
lua de|moon of|luna de
o ponto instável|the unstable point|el punto inestable
o buraco negro|the black hole|el agujero negro
buraco negro|black hole|agujero negro
Começar|Start|Empezar
Continuar|Continue|Continuar
Novo jogo|New game|Nueva partida
Opções|Options|Opciones
OPÇÕES|OPTIONS|OPCIONES
Controles|Controls|Controles
Tela cheia|Full screen|Pantalla completa
tela cheia|full screen|pantalla completa
Recorde:|Record:|Récord:
Versão|Version|Versión
novo|new|nuevo
Notas de atualização|Update notes|Notas de la versión
menu principal|main menu|menú principal
Menu principal|Main menu|Menú principal
Fotos do jogo|Game photos|Fotos del juego
foto anterior|previous photo|foto anterior
próxima foto|next photo|foto siguiente
foto|photo|foto
Foto|Photo|Foto
Costa com farol e píer|Coast with lighthouse and pier|Costa con faro y muelle
Decolagem|Takeoff|Despegue
Navios em alto-mar|Ships on the high seas|Barcos en alta mar
Pouso na Lua|Moon landing|Aterrizaje en la Luna
Dentro da cabine|Inside the cockpit|Dentro de la cabina
Praia perto da cidade|Beach near the city|Playa cerca de la ciudad
Vento e anéis|Wind and rings|Viento y anillos
Fogo de reentrada: quem chega do espaço vira uma bola de fogo em todo mundo com ar|Reentry fire: arriving from space turns you into a fireball on every world with air|Fuego de reentrada: al llegar del espacio te vuelves una bola de fuego en todo mundo con aire
Jogo em português, inglês e espanhol|Game in Portuguese, English and Spanish|Juego en portugués, inglés y español
Vento que se vê: areia, poeira, rajadas, redemoinhos e tornados, conforme o clima|Wind you can see: sand, dust, gusts, dust devils and tornadoes, depending on the weather|Viento que se ve: arena, polvo, ráfagas, remolinos y tornados, según el clima
A nave se suja voando e se limpa na chuva; na doca da ABSOCORP os lasers consertam|The ship gets dirty in flight and the rain washes it; at the ABSOCORP dock lasers repair it|La nave se ensucia al volar y la lluvia la limpia; en el muelle de ABSOCORP los láseres la reparan
Cada mundo criado com a Semente tem a própria dificuldade de anéis: Normal, Difícil, Muito difícil ou Extremo|Each world created with the Seed has its own ring difficulty: Normal, Hard, Very hard or Extreme|Cada mundo creado con la Semilla tiene su propia dificultad de anillos: Normal, Difícil, Muy difícil o Extremo
Nenhum anel se mexe mais|Rings no longer move|Los anillos ya no se mueven
Maravilhas do espaço|Wonders of space|Maravillas del espacio
Cemitério de Naves: voe por dentro dos cascos de uma batalha antiga|Ship Graveyard: fly inside the hulls of an ancient battle|Cementerio de Naves: vuela dentro de los cascos de una batalla antigua
Casulo: esfera alienígena inacabada em volta de uma estrela|Cocoon: an unfinished alien sphere around a star|Capullo: esfera alienígena inacabada alrededor de una estrella
Voraz: um buraco negro devorando uma estrela|Devourer: a black hole eating a star|Voraz: un agujero negro devorando una estrella
Algo enorme e gentil vive perto das nebulosas|Something huge and gentle lives near the nebulae|Algo enorme y amable vive cerca de las nebulosas
Encontros raros durante a dobra|Rare encounters during warp|Encuentros raros durante el salto warp
O planeta Errante agora brilha no escuro|The planet Wanderer now glows in the dark|El planeta Errante ahora brilla en la oscuridad
Mundos de verdade|Real worlds|Mundos de verdad
Todo mundo rochoso e toda lua agora têm montanhas, vales e crateras de verdade|Every rocky world and moon now has real mountains, valleys and craters|Todos los mundos rocosos y lunas tienen montañas, valles y cráteres de verdad
Lua, Marte e os outros conhecidos têm relevo fixo|The Moon, Mars and the other known worlds have fixed terrain|La Luna, Marte y los demás conocidos tienen relieve fijo
Cada mundo novo é sorteado: água, gelo, lava, florestas de outras cores, cogumelos, cristais|Every new world is random: water, ice, lava, forests of other colors, mushrooms, crystals|Cada mundo nuevo es aleatorio: agua, hielo, lava, bosques de otros colores, setas, cristales
Céu, nuvens, anéis, vento e gravidade também são sorteados|Sky, clouds, rings, wind and gravity are random too|El cielo, las nubes, los anillos, el viento y la gravedad también son aleatorios
Pode chover granizo, brasas, diamantes, esporos ou água colorida|It can rain hail, embers, diamonds, spores or colored water|Puede llover granizo, brasas, diamantes, esporas o agua de colores
Sistema Solar duas vezes maior, com os tamanhos reais entre os mundos|Solar System twice as large, with true relative sizes|Sistema Solar el doble de grande, con los tamaños relativos reales
Partida salva em outro mundo agora volta no mesmo lugar|A game saved on another world now resumes in the same place|La partida guardada en otro mundo ahora vuelve al mismo lugar
Voo rente mais firme: a nave segue reta em relação ao chão de cada mundo e guarda a inclinação que você escolher|Steadier low flight: the ship stays level with each world's ground and keeps the pitch you choose|Vuelo rasante más firme: la nave sigue recta respecto al suelo de cada mundo y mantiene la inclinación que elijas
Esfera: só estrelas e gigantes viram buraco negro; mundos menores viram um ponto instável que se desintegra|Sphere: only stars and giants become black holes; smaller worlds become an unstable point that disintegrates|Esfera: solo estrellas y gigantes se vuelven agujeros negros; los mundos menores se vuelven un punto inestable que se desintegra
Mergulho e criação|Diving and creation|Buceo y creación
Mergulhe no mar da Terra e dos mundos oceânicos: aponte para a água funda|Dive into the seas of Earth and ocean worlds: aim at deep water|Sumérgete en el mar de la Tierra y de los mundos oceánicos: apunta al agua profunda
Túnel de gelo que atravessa Plutão|An ice tunnel that runs through Pluto|Túnel de hielo que atraviesa Plutón
Semente (tecla 3): cria mundos novos ou junta os destroços|Seed (key 3): creates new worlds or gathers the debris|Semilla (tecla 3): crea mundos nuevos o reúne los restos
A esfera deixa um buraco negro no lugar|The sphere leaves a black hole behind|La esfera deja un agujero negro en su lugar
Oficina na sede da ABSOCORP: 12 cores e 10 materiais, que você libera jogando|Workshop at ABSOCORP headquarters: 12 colors and 10 materials, unlocked by playing|Taller en la sede de ABSOCORP: 12 colores y 10 materiales que desbloqueas jugando
Modo foto no menu de pausa|Photo mode in the pause menu|Modo foto en el menú de pausa
Pista de pouso|Runway|Pista de aterrizaje
Armas (tecla 3): laser que explode mundos e esfera que os engole; fica no save|Weapons (key 3): a laser that blows up worlds and a sphere that swallows them; kept in your save|Armas (tecla 3): láser que explota mundos y esfera que los devora; queda en la partida
Estrela explodida vira supernova: a onda de choque varre o sistema|An exploded star goes supernova: the shock wave sweeps the system|Una estrella explotada se vuelve supernova: la onda de choque barre el sistema
Mundos não descobertos: nome em cinza, sem radar e sem portal até entrar na atmosfera|Undiscovered worlds: grey name, no radar and no portal until you enter the atmosphere|Mundos no descubiertos: nombre en gris, sin radar ni portal hasta entrar en la atmósfera
Sede da ABSOCORP acima da Terra|ABSOCORP headquarters above Earth|Sede de ABSOCORP sobre la Tierra
Pilotos rivais de quatro corporações, no radar|Rival pilots from four corporations, on the radar|Pilotos rivales de cuatro corporaciones, en el radar
Suporte a controle (gamepad)|Gamepad support|Compatible con mando (gamepad)
12 aeroportos na Terra: a nave começa na pista, acelera e decola|12 airports on Earth: the ship starts on the runway, speeds up and takes off|12 aeropuertos en la Tierra: la nave empieza en la pista, acelera y despega
Ctrl (ou G) pousa em qualquer lugar|Ctrl (or G) lands anywhere|Ctrl (o G) aterriza en cualquier lugar
Modo Desempenho com visual cartoon|Performance mode with a cartoon look|Modo Rendimiento con aspecto cartoon
Portal na cabine: atravessa sem cortes|Portal from the cockpit: seamless crossing|Portal en la cabina: se cruza sin cortes
Portais com janela para o destino e túnel de buraco de minhoca|Portals with a window to the destination and a wormhole tunnel|Portales con ventana al destino y túnel de agujero de gusano
Trem anfíbio: rodas em terra, flutuadores na água|Amphibious landing gear: wheels on land, floats on water|Tren anfibio: ruedas en tierra, flotadores en el agua
Parada, dá para ver a nave em 360°|When stopped, you can see the ship in 360°|Parada, puedes ver la nave en 360°
Praias, navios, veleiros, faróis, golfinhos e baleias|Beaches, ships, sailboats, lighthouses, dolphins and whales|Playas, barcos, veleros, faros, delfines y ballenas
Menu principal novo, com partida salva|New main menu, with saved game|Menú principal nuevo, con partida guardada
Dobra e nuvens|Warp and clouds|Warp y nubes
Portal no meio da dobra (tecla 1)|Portal in the middle of warp (key 1)|Portal en pleno warp (tecla 1)
Nuvens volumétricas estáveis e tempestades|Stable volumetric clouds and storms|Nubes volumétricas estables y tormentas
Materiais mais realistas|More realistic materials|Materiales más realistas
Cabine 3D|3D cockpit|Cabina 3D
Primeira pessoa com cabine completa|First person with a full cockpit|Primera persona con cabina completa
Controles da cabine no celular|Cockpit controls on mobile|Controles de la cabina en el móvil
guiar a nave; parada, ver em volta|steer the ship; when stopped, look around|guiar la nave; parada, mirar alrededor
guiar a nave|steer the ship|guiar la nave
Espaço|Space|Espacio
ESPAÇO|SPACE|ESPACIO
foguete; decolar; segure no espaço para a dobra|rocket; take off; hold in space to warp|cohete; despegar; mantén en el espacio para el warp
foguete e decolar|rocket and take off|cohete y despegar
foguete, decolar e dobra|rocket, take off and warp|cohete, despegar y warp
foguete|rocket|cohete
Ctrl ou G|Ctrl or G|Ctrl o G
A ou RT|A or RT|A o RT
pousar; no chão, frear|land; on the ground, brake|aterrizar; en el suelo, frenar
frear no chão; sair da dobra|brake on the ground; leave warp|frenar en el suelo; salir del warp
segurado: parar no ar, frear, sair da dobra|held: stop in the air, brake, leave warp|mantenido: parar en el aire, frenar, salir del warp
pousar|land|aterrizar
portal e outras viagens|portal and other trips|portal y otros viajes
armas (perto de um corpo)|weapons (near a body)|armas (cerca de un cuerpo)
primeira ou terceira pessoa|first or third person|primera o tercera persona
mirar alvo / piloto automático|lock target / autopilot|fijar objetivo / piloto automático
mirar alvo|lock target|fijar objetivo
piloto automático desligado|autopilot off|piloto automático apagado
piloto automático ligado · P desliga|autopilot on · P turns it off|piloto automático encendido · P lo apaga
piloto automático ligado|autopilot on|piloto automático encendido
piloto automático|autopilot|piloto automático
Piloto automático|Autopilot|Piloto automático
Piloto auto|Autopilot|Piloto auto
voltar para a pista|back to the runway|volver a la pista
pausa e opções|pause and options|pausa y opciones
menu e opções|menu and options|menú y opciones
pausa|pause|pausa
Controle (gamepad)|Gamepad|Mando (gamepad)
Analógico esq.|Left stick|Stick izquierdo
Analógico dir.|Right stick|Stick derecho
olhar em volta (cabine ou parada)|look around (cockpit or stopped)|mirar alrededor (cabina o parada)
Direcional|D-pad|Cruceta
rádio e foto|radio and photo|radio y foto
Arrastar|Drag|Arrastrar
ações: portal|actions: portal|acciones: portal
armas|weapons|armas
reiniciar|restart|reiniciar
Reiniciar|Restart|Reiniciar
primeira pessoa|first person|primera persona
Primeira pessoa|First person|Primera persona
1ª pessoa|1st person|1ª persona
terceira pessoa|third person|tercera persona
rádio liga/desliga|radio on/off|radio sí/no
estação anterior|previous station|emisora anterior
próxima estação|next station|emisora siguiente
rádio automático|automatic radio|radio automática
alternar layout clean|toggle clean layout|alternar vista limpia
Layout clean|Clean layout|Vista limpia
Foto em alta resolução, sem HUD|High-resolution photo, no HUD|Foto en alta resolución, sin HUD
Foto em alta resolução|High-resolution photo|Foto en alta resolución
tirar foto|take photo|tomar foto
som ligado|sound on|sonido activado
sem som|muted|sin sonido
Som ligado|Sound on|Sonido activado
Som|Sound|Sonido
Indicadores visuais|Visual indicators|Indicadores visuales
(sempre ligados)|(always on)|(siempre activos)
Vibração|Vibration|Vibración
Depuração|Debug|Depuración
céu limpo|clear sky|cielo despejado
granizo|hail|granizo
temporal|thunderstorm|temporal
nuvens|clouds|nubes
tempestade|storm|tormenta
areia|sand|arena
noite|night|noche
neve|snow|nieve
chuva|rain|lluvia
Hora do dia|Time of day|Hora del día
Local|Location|Lugar
Copiar local|Copy location|Copiar lugar
Ir para o local|Go to location|Ir al lugar
copiado ✓|copied ✓|copiado ✓
copie do campo abaixo|copy from the field below|copia del campo de abajo
sem local aqui|no location here|sin lugar aquí
abra uma partida|start a game first|abre una partida
espere a viagem acabar|wait for the trip to end|espera a que termine el viaje
local inválido|invalid location|lugar inválido
mundo desconhecido|unknown world|mundo desconocido
esse mundo foi destruído|that world was destroyed|ese mundo fue destruido
só na Terra|only on Earth|solo en la Tierra
Ir para um bioma|Go to a biome|Ir a un bioma
não encontrado|not found|no encontrado
Amazônia|Amazon|Amazonia
Pantanal|Wetlands|Pantanal
Mar de dunas|Sea of dunes|Mar de dunas
Oásis|Oasis|Oasis
Lençóis|White dunes|Dunas blancas
Fiordes|Fjords|Fiordos
Atol|Atoll|Atolón
Bancos de areia|Sandbanks|Bancos de arena
Ilha|Island|Isla
Ilha de mata|Jungle island|Isla de selva
Ilha vulcânica|Volcanic island|Isla volcánica
Vila branca|White village|Pueblo blanco
Falésias|Sea cliffs|Acantilados
Cidade na neve|Snow city|Ciudad en la nieve
Icebergs|Icebergs|Icebergs
Clima|Weather|Clima
nuvem carregada|storm clouds|nube cargada
trazer furacão|bring hurricane|traer huracán
furacão perto ✓|hurricane nearby ✓|huracán cerca ✓
sem mar perto|no sea nearby|sin mar cerca
(painel de diagnóstico: faça um print e envie)|(diagnostic panel: take a screenshot and send it)|(panel de diagnóstico: haz una captura y envíala)
Testar aparelho|Test this device|Probar el dispositivo
(~1 min e meio, baixa um JSON)|(~1.5 min, downloads a JSON)|(~1 min y medio, descarga un JSON)
fechar|close|cerrar
PAUSADO|PAUSED|EN PAUSA
Gráficos|Graphics|Gráficos
Médio|Medium|Medio
Desempenho|Performance|Rendimiento
Atalhos|Shortcuts|Atajos
Modo foto|Photo mode|Modo foto
Câmera livre|Free camera|Cámara libre
Câmera na nave|Ship camera|Cámara en la nave
WASD anda · Q e E desce e sobe · Shift corre · arraste para olhar · roda dá zoom|WASD moves · Q and E go down and up · Shift runs · drag to look · wheel zooms|WASD mueve · Q y E baja y sube · Shift corre · arrastra para mirar · la rueda hace zoom
dedo na esquerda anda · dedo na direita olha|left finger moves · right finger looks|dedo izquierdo mueve · dedo derecho mira
analógico esquerdo anda · direito olha|left stick moves · right stick looks|stick izquierdo mueve · derecho mira
Mais opções|More options|Más opciones
Esc ou Enter continua|Esc or Enter to continue|Esc o Enter para continuar
Voltar|Back|Volver
Idioma|Language|Idioma
Auto: usando|Auto: using|Auto: usando
— verifica o FPS e escolhe o melhor para este aparelho.|— checks the FPS and picks the best for this device.|— mide los FPS y elige lo mejor para este dispositivo.
Fixo em|Fixed at|Fijo en
Agora:|Now:|Ahora:
Aplicando|Applying|Aplicando
… o jogo vai recarregar.|… the game will reload.|… el juego se recargará.
Câmera realista:|Realistic camera:|Cámara realista:
Resolução dinâmica:|Dynamic resolution:|Resolución dinámica:
Path tracing: ligado|Path tracing: on|Path tracing: activado
Path tracing: desligado|Path tracing: off|Path tracing: desactivado
desligada|off|desactivada
ligada|on|activada
Fixa em|Fixed at|Fija al
% da tela|% of the screen|% de la pantalla
O jogo ajusta sozinho para segurar o FPS|The game adjusts itself to hold the FPS|El juego se ajusta solo para mantener los FPS
agora|now|ahora
acima do recomendado, pode pesar|above recommended, may be slow|por encima de lo recomendado, puede ir lento
O jogo está lento neste aparelho|The game is slow on this device|El juego va lento en este dispositivo
Ligar resolução dinâmica|Turn on dynamic resolution|Activar resolución dinámica
O Ultra está rodando a|Ultra is running at|Ultra va a
O Médio está rodando a|Medium is running at|Medio va a
O Desempenho está rodando a|Performance is running at|Rendimiento va a
FPS neste aparelho. Seus anéis e o tempo ficam guardados.|FPS on this device. Your rings and time are kept.|FPS en este dispositivo. Tus anillos y tu tiempo se conservan.
Mudar para|Switch to|Cambiar a
Manter|Keep|Mantener
Este aparelho pode travar no|This device may freeze on|Este dispositivo puede bloquearse en
gráfico em|graphics set to|gráficos en
para o jogo não travar|to keep the game from freezing|para que el juego no se bloquee
a placa de vídeo não aguentou: gráfico reduzido|the graphics card could not cope: graphics lowered|la tarjeta gráfica no pudo: gráficos reducidos
o jogo travou ao abrir: gráfico reduzido|the game froze on startup: graphics lowered|el juego se bloqueó al abrir: gráficos reducidos
gráfico automático →|automatic graphics →|gráficos automáticos →
(FPS baixo) · completo ao recomeçar|(low FPS) · complete after restart|(FPS bajos) · completo al reiniciar
no próximo início (sobra FPS)|on next start (FPS to spare)|en el próximo inicio (sobran FPS)
path tracing desligado: estava pesando|path tracing off: it was too heavy|path tracing desactivado: iba lento
Baixando texturas|Downloading textures|Descargando texturas
Texturas não baixaram · tentar de novo|Textures failed to download · try again|No se descargaron las texturas · reintentar
Texturas prontas|Textures ready|Texturas listas
Texturas|Textures|Texturas
não deu para salvar a foto|could not save the photo|no se pudo guardar la foto
foto salva|photo saved|foto guardada
Salvar foto|Save photo|Guardar foto
Salva ✓|Saved ✓|Guardada ✓
Pintar a nave|Paint the ship|Pintar la nave
Pintar|Paint|Pintar
Bloqueado|Locked|Bloqueado
bloqueado|locked|bloqueado
nave presa na doca · foguete para soltar|ship docked · rocket to release|nave en el muelle · cohete para soltarla
Azul original|Original blue|Azul original
Branco|White|Blanco
Preto|Black|Negro
Vermelho|Red|Rojo
Laranja|Orange|Naranja
Verde|Green|Verde
Ferrugem de Marte|Mars rust|Óxido de Marte
Turquesa|Turquoise|Turquesa
Azul Netuno|Neptune blue|Azul Neptuno
Rosa|Pink|Rosa
Dourado|Gold|Dorado
Roxo ABSOCORP|ABSOCORP purple|Morado ABSOCORP
Plástico|Plastic|Plástico
Fosco|Matte|Mate
Metálico|Metallic|Metálico
Perolado|Pearl|Perlado
Metal escovado|Brushed metal|Metal cepillado
Fibra de carbono|Carbon fiber|Fibra de carbono
Camuflado|Camouflage|Camuflaje
Cromado|Chrome|Cromado
recorde de|record of|récord de
descubra 3 lugares|discover 3 places|descubre 3 lugares
descubra 6 lugares|discover 6 places|descubre 6 lugares
descubra os 8 planetas em volta do Sol|discover the 8 planets around the Sun|descubre los 8 planetas alrededor del Sol
descubra|discover|descubre
mergulhe no mar|dive into the sea|sumérgete en el mar
pouse na Lua|land on the Moon|aterriza en la Luna
atravesse o túnel de Plutão|cross Pluto's tunnel|cruza el túnel de Plutón
crie um mundo com a Semente|create a world with the Seed|crea un mundo con la Semilla
exploda um mundo com o laser|blow up a world with the laser|explota un mundo con el láser
abra um buraco negro: esfera numa estrela ou num gigante|open a black hole: sphere on a star or a giant|abre un agujero negro: esfera en una estrella o un gigante
pinturas liberadas na ABSOCORP|paints unlocked at ABSOCORP|pinturas desbloqueadas en ABSOCORP
pintura liberada na ABSOCORP|paint unlocked at ABSOCORP|pintura desbloqueada en ABSOCORP
casco muito sujo · pouse em uma base para limpar|hull very dirty · land at a base to clean it|casco muy sucio · aterriza en una base para limpiarlo
nave limpa e reparada|ship cleaned and repaired|nave limpia y reparada
decolagem vertical|vertical takeoff|despegue vertical
controle conectado|gamepad connected|mando conectado
anéis|rings|anillos
anel|ring|anillo
rec|best|réc
tempo esgotado|time's up|se acabó el tiempo
nível|level|nivel
PERFEITO|PERFECT|PERFECTO
para boost|to boost|para boost
NITRO DE VELOCIDADE|SPEED NITRO|NITRO DE VELOCIDAD
+velocidade por 8s|+speed for 8s|+velocidad por 8s
TURBO INFINITO|INFINITE TURBO|TURBO INFINITO
foguete solto por 6s|free rocket for 6s|cohete libre por 6s
ÍMÃ DE ANÉIS|RING MAGNET|IMÁN DE ANILLOS
anéis maiores por 12s|bigger rings for 12s|anillos más grandes por 12s
ESCUDO ABSORVEU O IMPACTO|SHIELD ABSORBED THE IMPACT|EL ESCUDO ABSORBIÓ EL IMPACTO
ESCUDO|SHIELD|ESCUDO
protege de 1 batida|protects from 1 crash|protege de 1 choque
ANÉIS EM DOBRO|DOUBLE RINGS|ANILLOS DOBLES
próximos 5 valem 2|next 5 count double|los próximos 5 valen 2
ASAS LEVES|LIGHT WINGS|ALAS LIGERAS
sobe fácil por 10s|easy climb for 10s|sube fácil por 10s
MUITO DIFÍCIL|VERY HARD|MUY DIFÍCIL
DIFÍCIL|HARD|DIFÍCIL
EXTREMO|EXTREME|EXTREMO
anéis fixos, sem pegadinhas|fixed rings, no tricks|anillos fijos, sin trampas
pouca gravidade, anéis em ondas|low gravity, rings in waves|poca gravedad, anillos en ondas
rocha e calor, anéis fixos|rock and heat, fixed rings|roca y calor, anillos fijos
mundo de poeira, anéis fixos|dust world, fixed rings|mundo de polvo, anillos fijos
nuvens douradas, anéis fixos|golden clouds, fixed rings|nubes doradas, anillos fijos
anéis fixos em espiral|fixed rings in a spiral|anillos fijos en espiral
gigante de gás, anéis fixos|gas giant, fixed rings|gigante gaseoso, anillos fijos
mundo gelado, anéis fixos|frozen world, fixed rings|mundo helado, anillos fijos
mundo azul, anéis fixos|blue world, fixed rings|mundo azul, anillos fijos
calor extremo, vento solar, anéis que piscam e somem em 22 s (dá para pousar)|extreme heat, solar wind, rings that blink and vanish in 22 s (you can land)|calor extremo, viento solar, anillos que parpadean y desaparecen en 22 s (se puede aterrizar)
anéis ciano, tranquilos|cyan rings, easygoing|anillos cian, tranquilos
anéis violetas que|violet rings that|anillos violetas que
anéis verdes que|green rings that|anillos verdes que
anéis prateados que|silver rings that|anillos plateados que
anéis magenta que|magenta rings that|anillos magenta que
anéis âmbar que|amber rings that|anillos ámbar que
anéis brancos que|white rings that|anillos blancos que
anéis coral que|coral rings that|anillos coral que
anéis lima que|lime rings that|anillos lima que
anéis turquesa que|turquoise rings that|anillos turquesa que
anéis coloridos que|colored rings that|anillos de colores que
alternam grande e pequeno|alternate big and small|alternan grande y pequeño
vêm inclinados no vazio|come tilted in the void|vienen inclinados en el vacío
vêm inclinados e com vento|come tilted and with wind|vienen inclinados y con viento
vêm inclinados|come tilted|vienen inclinados
piscam: passe quando abertos|blink: pass when open|parpadean: pasa cuando estén abiertos
têm vento lateral|have crosswind|tienen viento lateral
desenham um oito|trace a figure eight|dibujan un ocho
formam redemoinhos|form whirls|forman remolinos
mudam de tamanho em curvas|change size through the curves|cambian de tamaño en las curvas
anéis grandes, sem pegadinhas|big rings, no tricks|anillos grandes, sin trampas
— anéis|— rings:|— anillos:
inclinados|tilted|inclinados
grande e pequeno|big and small|grande y pequeño
apagam se demorar|fade if you take too long|se apagan si tardas
passe quando abertos|pass when open|pasa cuando estén abiertos
O ANEL SE APAGOU|THE RING FADED OUT|EL ANILLO SE APAGÓ
ANEL FECHADO|RING CLOSED|ANILLO CERRADO
PASSOU BATIDO · anéis renovados|MISSED IT · rings renewed|TE LO PASASTE · anillos renovados
ANEL PERDIDO · anéis renovados|RING LOST · rings renewed|ANILLO PERDIDO · anillos renovados
✔ ABERTO|✔ OPEN|✔ ABIERTO
✖ FECHADO|✖ CLOSED|✖ CERRADO
vento|wind|viento
mouse guia · ESPAÇO foguete · CTRL pousa|mouse steers · SPACE rocket · CTRL lands|ratón guía · ESPACIO cohete · CTRL aterriza
atravesse os anéis para ganhar tempo|fly through the rings to gain time|atraviesa los anillos para ganar tiempo
foi dar uma olhada em|went to take a look at|fue a echar un vistazo a
(curiosidade)|(curiosity)|(curiosidad)
chegou em|arrived at|llegó a
pegou anel|got a ring|tomó un anillo
falhou em|missed at|falló en
em|at|en
entrou em dobra|entered warp|entró en warp
saiu da dobra|left warp|salió del warp
VOCÊ|YOU|TÚ
nave desconhecida à vista|unknown ship in sight|nave desconocida a la vista
orbe de energia desconhecido|unknown energy orb|orbe de energía desconocido
nave anelar rara! quase ninguém vê uma|rare ring ship! almost nobody sees one|¡nave anular rara! casi nadie ve una
centelhas colhidas|sparks collected|chispas recogidas
centelhas de|sparks of|chispas de
voe devagar para atraí-las|fly slowly to attract them|vuela despacio para atraerlas
sobrevoando|flying over|sobrevolando
em órbita|in orbit|en órbita
segure o foguete para sair|hold the rocket to leave|mantén el cohete para salir
segure o foguete para ir|hold the rocket to go|mantén el cohete para ir
1: ações|1: actions|1: acciones
AÇÕES|ACTIONS|ACCIONES
Esc fecha|Esc closes|Esc cierra
toque fora fecha|tap outside closes|toca fuera para cerrar
B fecha|B closes|B cierra
clique ou 1|click or 1|clic o 1
não descoberto|undiscovered|no descubierto
vá pela dobra|go by warp|ve por warp
portal cancelado|portal cancelled|portal cancelado
alvo da dobra:|warp target:|objetivo del warp:
sem alvo|no target|sin objetivo
mirado:|locked:|fijado:
MIRADO|LOCKED|FIJADO
mi km|M km|M km
mil km|k km|mil km
luz/rádio|light/radio|luz/radio
descoberto|discovered|descubierto
sem sinal · fique por perto para descobrir|no signal · stay close to discover it|sin señal · quédate cerca para descubrirlo
sem sinal · entre na atmosfera para descobrir|no signal · enter the atmosphere to discover it|sin señal · entra en la atmósfera para descubrirlo
toque para ir|tap to go|toca para ir
clique para ir|click to go|clic para ir
A para ir|A to go|A para ir
para a dobra →|stops warp →|detiene el warp →
para a dobra e salta|stops warp and jumps|detiene el warp y salta
mire num mundo e aperte 1 para abrir um portal|aim at a world and press 1 to open a portal|apunta a un mundo y pulsa 1 para abrir un portal
mire num mundo|aim at a world|apunta a un mundo
RETORNO|RETURN|REGRESO
você já está aqui|you are already here|ya estás aquí
você já está em|you are already at|ya estás en
ALEATÓRIO|RANDOM|ALEATORIO
salto às cegas|blind jump|salto a ciegas
ESTAÇÃO|STATION|ESTACIÓN
destruída|destroyed|destruida
ARMAS|WEAPONS|ARMAS
destruir|destroy|destruir
tecla 3|key 3|tecla 3
PINTURA|PAINT|PINTURA
cor e material|color and material|color y material
saia da dobra para pousar|leave warp to land|sal del warp para aterrizar
saia da dobra|leave warp|sal del warp
só no seu universo|only in your universe|solo en tu universo
saia daqui primeiro|leave here first|sal de aquí primero
decole primeiro|take off first|despega primero
chegue perto de um corpo|get close to a body|acércate a un cuerpo
LASER|LASER|LÁSER
supernova: leva os mundos em volta|supernova: takes the nearby worlds with it|supernova: arrasa los mundos cercanos
destrói o mundo|destroys the world|destruye el mundo
SEMENTE|SEED|SEMILLA
mundo novo|new world|mundo nuevo
junta os destroços|gathers the debris|reúne los restos
cria um mundo|creates a world|crea un mundo
ESFERA|SPHERE|ESFERA
implode e desintegra|implodes and disintegrates|implosiona y se desintegra
vira buraco negro|becomes a black hole|se vuelve agujero negro
já criou mundos demais|too many worlds created|ya creaste demasiados mundos
buraco negro por perto|black hole nearby|agujero negro cerca
muito perto de|too close to|demasiado cerca de
outro mundo está nascendo|another world is being born|otro mundo está naciendo
rota da Lua|Moon's path|ruta de la Luna
rota da ABSOCORP|ABSOCORP's path|ruta de ABSOCORP
rota da estação|station's path|ruta de la estación
rota de uma lua|a moon's path|ruta de una luna
nasceu|born:|nació
anéis:|rings:|anillos:
núcleo instável|unstable core|núcleo inestable
virou buraco negro|became a black hole|se volvió agujero negro
destruído|destroyed|destruido
supernova · a onda de choque chega à Terra em|supernova · the shock wave reaches Earth in|supernova · la onda de choque llega a la Tierra en
a última luz do Sol ainda viaja até a Terra|the Sun's last light is still travelling to Earth|la última luz del Sol aún viaja hacia la Tierra
a proteção segurou a onda de choque|the shield held the shock wave|la protección detuvo la onda de choque
PERIGO · onda de choque chegando · proteção ativada|DANGER · shock wave incoming · shield activated|PELIGRO · llega una onda de choque · protección activada
tempestade de areia|sandstorm|tormenta de arena
tempestade de terra|dust storm|tormenta de polvo
nevasca|blizzard|ventisca
neve soprada pelo vento|wind-blown snow|nieve arrastrada por el viento
chuva de granizo|hailstorm|granizada
chuva congelada|freezing rain|lluvia helada
tempestade solar · proteção ativada|solar storm · shield activated|tormenta solar · protección activada
onda de choque|shock wave|onda de choque
fechando a dobra → portal para|closing warp → portal to|cerrando el warp → portal a
X cancela|X cancels|X cancela
manche para baixo cancela|lever down cancels|palanca abajo cancela
B cancela|B cancels|B cancela
A cancela|A cancels|A cancela
não foi descoberto|is undiscovered|no fue descubierto
está deixando de existir|is ceasing to exist|está dejando de existir
saia do túnel para abrir o portal|leave the tunnel to open the portal|sal del túnel para abrir el portal
suba à tona para abrir o portal|surface to open the portal|sube a la superficie para abrir el portal
Partida|Departure|Salida
Chegada|Arrival|Llegada
toque para pular|tap to skip|toca para saltar
Espaço pula|Space skips|Espacio salta
A pula|A skips|A salta
portal para|portal to|portal a
destino|destination|destino
meta batida · enchendo o relógio antes de partir|goal reached · filling the clock before leaving|meta alcanzada · llenando el reloj antes de partir
anéis aqui · rumo a|rings here · heading to|anillos aquí · rumbo a
pouco tempo · pegando anéis antes de seguir|low time · getting rings before moving on|poco tiempo · tomando anillos antes de seguir
coletando anéis aqui (meta|collecting rings here (goal|recogiendo anillos aquí (meta
olhar livre · relógio parado · segure o foguete para ir aonde olha|free look · clock stopped · hold the rocket to go where you look|vista libre · reloj detenido · mantén el cohete para ir adonde miras
micrometeoroide no casco|micrometeoroid hit the hull|micrometeoroide en el casco
bolha de dobra formada|warp bubble formed|burbuja de warp formada
gravidade|gravity|gravedad
gravidade de|gravity of|gravedad de
bolha desfeita|bubble collapsed|burbuja deshecha
a proteção absorveu o feixe do pulsar|the shield absorbed the pulsar beam|la protección absorbió el haz del púlsar
FEIXE DO PULSAR · radiação|PULSAR BEAM · radiation|HAZ DEL PÚLSAR · radiación
engolido por|swallowed by|devorado por
cruzou o horizonte de eventos|crossed the event horizon|cruzó el horizonte de sucesos
FECHANDO A DOBRA|CLOSING WARP|CERRANDO EL WARP
SAINDO DA DOBRA|LEAVING WARP|SALIENDO DEL WARP
POÇO GRAVITACIONAL · APONTE PARA FORA|GRAVITY WELL · POINT OUTWARD|POZO GRAVITATORIO · APUNTA HACIA FUERA
DOBRA ESPACIAL|SPACE WARP|WARP ESPACIAL
EM DOBRA|IN WARP|EN WARP
ALINHANDO A NAVE|ALIGNING THE SHIP|ALINEANDO LA NAVE
FORMANDO A BOLHA|FORMING THE BUBBLE|FORMANDO LA BURBUJA
ENTRANDO EM DOBRA|ENTERING WARP|ENTRANDO EN WARP
acima da luz · a bolha segura a nave|faster than light · the bubble holds the ship|más rápido que la luz · la burbuja sostiene la nave
poço gravitacional de|gravity well of|pozo gravitatorio de
túnel de gelo · atravessa Plutão|ice tunnel · runs through Pluto|túnel de hielo · atraviesa Plutón
RADIAÇÃO DRENOU O ESCUDO|RADIATION DRAINED THE SHIELD|LA RADIACIÓN AGOTÓ EL ESCUDO
radiação · -1 ponto|radiation · -1 point|radiación · -1 punto
radiação|radiation|radiación
RADIAÇÃO|RADIATION|RADIACIÓN
CALOR SOLAR|SOLAR HEAT|CALOR SOLAR
CALOR|HEAT|CALOR
TURBULÊNCIA|TURBULENCE|TURBULENCIA
⚠ PERIGO|⚠ DANGER|⚠ PELIGRO
Pausado|Paused|En pausa
Salvar e carregar|Save and load|Guardar y cargar
Configurações|Settings|Ajustes
Conquistas|Achievements|Logros
Voltar para a pista|Return to runway|Volver a la pista
Novidades|What's new|Novedades
Créditos|Credits|Créditos
Partidas salvas|Saved games|Partidas guardadas
Carregar jogo|Load game|Cargar partida
Vídeo|Video|Vídeo
Áudio|Audio|Audio
Jogo|Game|Juego
Resolução|Resolution|Resolución
Volume geral|Master volume|Volumen general
Música|Music|Música
Rádio da cabine|Cockpit radio|Radio de la cabina
Sensibilidade|Sensitivity|Sensibilidad
Inverter eixo vertical|Invert vertical axis|Invertir eje vertical
Teclado e mouse|Keyboard and mouse|Teclado y ratón
Esconder o painel|Hide the HUD|Ocultar el panel
Painel de diagnóstico|Diagnostics panel|Panel de diagnóstico
Leva cerca de um minuto e meio e baixa um arquivo.|Takes about a minute and a half and downloads a file.|Tarda cerca de un minuto y medio y descarga un archivo.
Apagar todo o progresso|Erase all progress|Borrar todo el progreso
Apaga tudo, sem volta. Tocar de novo|Erases everything for good. Tap again|Borra todo, sin vuelta atrás. Toca de nuevo
Criado por|Created by|Creado por
Motor 3D: Three.js (MIT)|3D engine: Three.js (MIT)|Motor 3D: Three.js (MIT)
Texturas do Ultra: Poly Haven (CC0)|Ultra textures: Poly Haven (CC0)|Texturas del Ultra: Poly Haven (CC0)
Mundos, sons e música gerados por código|Worlds, sounds and music generated by code|Mundos, sonidos y música generados por código
© Christian Felipe. Todos os direitos reservados.|© Christian Felipe. All rights reserved.|© Christian Felipe. Todos los derechos reservados.
Obrigado por voar.|Thank you for flying.|Gracias por volar.
Continuar voando|Keep flying|Seguir volando
Começar um novo mapa|Start a new map|Empezar un mapa nuevo
Substituir a partida atual?|Replace the current game?|¿Reemplazar la partida actual?
Automática|Autosave|Automática
Espaço 1|Slot 1|Espacio 1
Espaço 2|Slot 2|Espacio 2
Espaço 3|Slot 3|Espacio 3
vazio|empty|vacío
Carregar|Load|Cargar
Sair desta partida?|Leave this game?|¿Salir de esta partida?
Salvar aqui|Save here|Guardar aquí
Substituir?|Replace?|¿Reemplazar?
Apagar|Delete|Borrar
Apagar mesmo?|Really delete?|¿Borrar de verdad?
Partida salva.|Game saved.|Partida guardada.
Não deu para salvar agora.|Could not save right now.|No se pudo guardar ahora.
Mapa: |Map: |Mapa: 
 lugares descobertos| places discovered| lugares descubiertos
Mapa completo · volte à sede da ABSOCORP|Map complete · return to ABSOCORP headquarters|Mapa completo · vuelve a la sede de ABSOCORP
mapa completo · volte à sede da ABSOCORP|map complete · return to ABSOCORP headquarters|mapa completo · vuelve a la sede de ABSOCORP
O mapa está completo.|The map is complete.|El mapa está completo.
 lugares. Todos têm nome.| places. All of them have names.| lugares. Todos tienen nombre.
Os anéis nunca foram um jogo.|The rings were never a game.|Los anillos nunca fueron un juego.
Eles mediam você.|They were measuring you.|Te medían a ti.
Cada curva. Cada dúvida. Cada desvio só para olhar.|Every turn. Every doubt. Every detour just to look.|Cada curva. Cada duda. Cada desvío solo para mirar.
A coleta terminou.|The collection is over.|La recolección terminó.
Obrigado, mapeador nº |Thank you, mapper no. |Gracias, cartógrafo n.º 
As cores serão apagadas para o próximo.|The colors will be erased for the next one.|Los colores se borrarán para el siguiente.
conquistas novas|new achievements|logros nuevos
Segredo|Secret|Secreto
continue voando|keep flying|sigue volando
O mapa completo|The complete map|El mapa completo
Trilha sonora própria, dramática e espacial|Original soundtrack, dramatic and spacey|Banda sonora propia, dramática y espacial
Um objetivo com final: descubra todos os lugares e volte à ABSOCORP|A goal with an ending: discover every place and return to ABSOCORP|Un objetivo con final: descubre todos los lugares y vuelve a ABSOCORP
30 conquistas, algumas secretas|30 achievements, some of them secret|30 logros, algunos secretos
Três espaços para salvar, além da partida automática|Three save slots, besides the autosave|Tres espacios para guardar, además de la partida automática
Pausa e configurações novas: volumes, sensibilidade e eixo invertido|New pause and settings: volumes, sensitivity and inverted axis|Pausa y ajustes nuevos: volúmenes, sensibilidad y eje invertido
Painel do celular reorganizado|Reorganized mobile HUD|Panel del móvil reorganizado
Primeiro anel|First ring|Primer anillo
atravesse um anel|fly through a ring|atraviesa un anillo
Mão firme|Steady hand|Mano firme
Cem anéis|A hundred rings|Cien anillos
Sem errar|No mistakes|Sin fallar
combo de 10 anéis|10-ring combo|combo de 10 anillos
Mais rápido que a luz|Faster than light|Más rápido que la luz
entre na dobra|enter warp|entra en la curvatura
Atalho|Shortcut|Atajo
atravesse um portal|go through a portal|atraviesa un portal
Primeiro nome|First name|Primer nombre
descubra um lugar|discover a place|descubre un lugar
Dez nomes|Ten names|Diez nombres
descubra 10 lugares|discover 10 places|descubre 10 lugares
Vizinhança|Neighborhood|Vecindario
Mapa completo|Map complete|Mapa completo
descubra todos os lugares|discover every place|descubre todos los lugares
Pequeno passo|Small step|Pequeño paso
Pé na estrada|On the road|En camino
pouse em 5 mundos diferentes|land on 5 different worlds|aterriza en 5 mundos distintos
Fundo do mar|Under the sea|Fondo del mar
Por dentro do gelo|Inside the ice|Dentro del hielo
No olho do furacão|Eye of the hurricane|En el ojo del huracán
entre num furacão|enter a hurricane|entra en un huracán
Piloto de verdade|A real pilot|Piloto de verdad
voe 5 minutos na cabine|fly 5 minutes in the cockpit|vuela 5 minutos en la cabina
Só olhando|Just looking|Solo mirando
pare e admire a paisagem|stop and enjoy the view|para y admira el paisaje
Porto seguro|Safe harbor|Puerto seguro
encaixe na doca da ABSOCORP|dock at ABSOCORP|acopla en el muelle de ABSOCORP
Cor própria|Own color|Color propio
pinte a nave|paint the ship|pinta la nave
Cartão-postal|Postcard|Postal
tire uma foto|take a photo|haz una foto
Criador|Creator|Creador
Destruidor|Destroyer|Destructor
Sem volta|No way back|Sin retorno
abra um buraco negro|open a black hole|abre un agujero negro
Outro lugar|Somewhere else|Otro lugar
atravesse um buraco de minhoca|go through a wormhole|atraviesa un agujero de gusano
De volta para casa|Back home|De vuelta a casa
volte de outro universo|return from another universe|vuelve de otro universo
Batalha antiga|Old battle|Batalla antigua
descubra o Cemitério de Naves|discover the Ship Graveyard|descubre el Cementerio de Naves
Alguém passou aqui|Someone was here|Alguien pasó por aquí
encontre uma relíquia|find a relic|encuentra una reliquia
Colecionador|Collector|Coleccionista
encontre 3 relíquias|find 3 relics|encuentra 3 reliquias
Mapeador nº 4418|Mapper no. 4418|Cartógrafo n.º 4418
termine o mapa|finish the map|termina el mapa
Missão|Mission|Misión
Missões|Missions|Misiones
MISSÃO|MISSION|MISIÓN
Aceitar missão|Accept mission|Aceptar misión
Agora não|Not now|Ahora no
Você se afastou|You flew away|Te alejaste
Os anéis da missão ficaram para trás.|You left the mission rings behind.|Dejaste atrás los anillos de la misión.
Reiniciar missão|Restart mission|Reiniciar misión
Abandonar missão|Abandon mission|Abandonar misión
Abandonar mesmo?|Really abandon?|¿Abandonar de verdad?
Reiniciar: os anéis recomeçam à sua frente. Abandonar: você voa livre e a missão continua fixada.|Restart: the rings begin again ahead of you. Abandon: you fly free and the mission stays pinned.|Reiniciar: los anillos empiezan de nuevo delante de ti. Abandonar: vuelas libre y la misión sigue fijada.
voo livre · a missão continua fixada|free flight · the mission stays pinned|vuelo libre · la misión sigue fijada
Longe dos anéis ou da área por alguns segundos, o jogo pergunta se você quer reiniciar ou abandonar.|Away from the rings or the area for a few seconds, the game asks if you want to restart or abandon.|Lejos de los anillos o del área durante unos segundos, el juego pregunta si quieres reiniciar o abandonar.
Pintura|Paint|Pintura
Placar|Scoreboard|Marcador
Destino|Destination|Destino
Ativo|Active|Activo
Hora|Time|Hora
Lugar|Place|Lugar
Recorde|Record|Récord
Saldo|Balance|Saldo
Loja de pinturas|Paint shop|Tienda de pinturas
Comprar por|Buy for|Comprar por
Faltam|Missing|Faltan
só na loja|shop only|solo en la tienda
Bordô|Burgundy|Burdeos
Duna|Dune|Duna
Ciano|Cyan|Cian
Verde neon|Neon green|Verde neón
saldo|balance|saldo
Saldo:|Balance:|Saldo:
Cargas|Cargo|Cargas
Campanha|Campaign|Campaña
Aceitar|Accept|Aceptar
Sortear outras|Show others|Ver otras
Cancelar carga|Cancel cargo|Cancelar carga
Carga a bordo. Batidas baixam o pagamento.|Cargo on board. Crashes lower the payment.|Carga a bordo. Los choques bajan el pago.
Pouse no lugar de partida para pegar a carga.|Land at the pickup place to get the cargo.|Aterriza en el lugar de salida para recoger la carga.
Termine ou cancele a missão para pegar cargas.|Finish or cancel the mission to take cargo.|Termina o cancela la misión para tomar cargas.
entregue ou cancele a carga primeiro|deliver or cancel the cargo first|entrega o cancela la carga primero
Nenhuma carga por aqui agora.|No cargo around here right now.|No hay cargas por aquí ahora.
peças de motor|engine parts|piezas de motor
remédios|medicine|medicinas
sementes|seeds|semillas
água potável|drinking water|agua potable
baterias|batteries|baterías
ferramentas|tools|herramientas
correio|mail|correo
combustível|fuel|combustible
instrumentos|instruments|instrumentos
comida fresca|fresh food|comida fresca
carga cancelada · o destino não existe mais|cargo cancelled · the destination no longer exists|carga cancelada · el destino ya no existe
carga cancelada|cargo cancelled|carga cancelada
carga a bordo · leve até|cargo on board · take it to|carga a bordo · llévala a
carga entregue|cargo delivered|carga entregada
carga danificada|cargo damaged|carga dañada
Entregar:|Deliver:|Entregar:
Buscar:|Pick up:|Recoger:
passe rente para soltar|fly close to drop it|pasa cerca para soltarla
pare a nave|stop the ship|detén la nave
pouse em qualquer lugar|land anywhere|aterriza en cualquier lugar
pouse aqui|land here|aterriza aquí
Plataforma|Platform|Plataforma
milhões de km|million km|millones de km
paga|pays|paga
vale|worth|vale
em andamento|in progress|en curso
disponível|available|disponible
Cancelar mesmo?|Really cancel?|¿Cancelar de verdad?
Fixada|Pinned|Fijada
Fixar|Pin|Fijar
Volte para os anéis|Return to the rings|Vuelve a los anillos
Minimapa|Minimap|Minimapa
Ajustar a distância da câmera|Adjust camera distance|Ajustar la distancia de la cámara
Distância da câmera|Camera distance|Distancia de la cámara
Na 3ª pessoa, a roda do mouse aproxima e afasta. No simulador ela é a potência: use esta barra.|In 3rd person, the mouse wheel moves the camera closer or farther. In the simulator it is the throttle: use this bar.|En 3ª persona, la rueda del ratón acerca y aleja la cámara. En el simulador es la potencia: usa esta barra.
Um toque nele abre o mapa. A tecla J aumenta e diminui.|A tap on it opens the map. The J key makes it bigger or smaller.|Un toque abre el mapa. La tecla J lo agranda y reduce.
minimapa: abrir o mapa|minimap: open the map|minimapa: abrir el mapa
Mapa|Map|Mapa
Fechar|Close|Cerrar
você está aqui|you are here|estás aquí
Sistema Solar|Solar System|Sistema Solar
estrela|star|estrella
estação|station|estación
Galáxia|Galaxy|Galaxia
Escolha um lugar|Choose a place|Elige un lugar
Escolha um sistema|Choose a system|Elige un sistema
Fixar destino|Set destination|Fijar destino
Soltar destino|Clear destination|Soltar destino
não descoberto: só a dobra chega lá|undiscovered: only warp gets there|sin descubrir: solo llega el warp
destino solto|destination cleared|destino liberado
destino:|destination:|destino:
não descoberto, vá pela dobra|not discovered, go by warp|sin descubrir, ve por warp
abrir o mapa|open the map|abrir el mapa
abrir o mapa / piloto automático|open the map / autopilot|abrir el mapa / piloto automático
mapa: fixar um destino|map: set a destination|mapa: fijar un destino
Toque no minimapa|Tap the minimap|Toca el minimapa
som|sound|sonido
medindo o terreno|scanning terrain|midiendo el terreno
sem sinal|no signal|sin señal
Órbita|Orbit|Órbita
Dobra|Warp|Curvatura
Espaço|Space|Espacio
Base|Base|Base
A missão fica sempre no mesmo lugar. Fixada, a seta e o portal levam até ela, e o planeta marcado é solto.|The mission always stays in the same place. When pinned, the arrow and the portal lead to it, and the marked planet is released.|La misión está siempre en el mismo lugar. Fijada, la flecha y el portal llevan hasta ella, y el planeta marcado se suelta.
abra um portal ou siga a seta|open a portal or follow the arrow|abre un portal o sigue la flecha
destino: Missão|destination: Mission|destino: Misión
portal para Missão|portal to Mission|portal hacia Misión
◇ Missão|◇ Mission|◇ Misión
Campanha completa. As armas são suas.|Campaign complete. The weapons are yours.|Campaña completa. Las armas son tuyas.
cumprida|done|cumplida
trancada|locked|bloqueada
missão cancelada|mission cancelled|misión cancelada
voo livre · as missões ficam no menu de pausa|free flight · missions are in the pause menu|vuelo libre · las misiones están en el menú de pausa
voo livre|free flight|vuelo libre
aceite no menu de pausa|accept it in the pause menu|acéptala en el menú de pausa
siga a coluna de luz|follow the column of light|sigue la columna de luz
desça até a área da missão|descend to the mission area|baja hasta el área de la misión
a seta aponta para lá|the arrow points there|la flecha apunta hacia allí
Volte para a área da missão|Return to the mission area|Vuelve al área de la misión
perde a missão em|mission lost in|pierdes la misión en
Voo livre · próxima missão:|Free flight · next mission:|Vuelo libre · próxima misión:
Liberar tudo, teste de desempenho e painel de diagnóstico.|Unlock everything, performance test and diagnostics panel.|Desbloquear todo, prueba de rendimiento y panel de diagnóstico.
Chamar algo estranho|Call something strange|Llamar algo extraño
Liberar tudo|Unlock everything|Desbloquear todo
Armas e campanha completa, sem relógio. A partida para de ser salva a partir daqui; o que já foi salvo fica como está.|Weapons and full campaign, no clock. The game stops saving from here on; what was already saved stays as it is.|Armas y campaña completa, sin reloj. La partida deja de guardarse desde aquí; lo ya guardado queda como está.
A partida vai parar de salvar. Tocar de novo|The game will stop saving. Tap again|La partida dejará de guardarse. Toca de nuevo
O jogo vai recarregar e voltar ao menu.|The game will reload and return to the menu.|El juego se recargará y volverá al menú.
O jogo vai recarregar. A partida fica guardada: depois é só tocar em Continuar.|The game will reload. Your run is saved: just tap Continue afterwards.|El juego se recargará. La partida queda guardada: después solo toca Continuar.
Mudar o gráfico para|Change graphics to|Cambiar los gráficos a
Mudar agora|Change now|Cambiar ahora
Cancelar|Cancel|Cancelar
Manter como está|Keep as is|Dejar como está
A resolução dinâmica baixa a nitidez sozinha quando pesar.|Dynamic resolution lowers sharpness by itself under load.|La resolución dinámica baja la nitidez sola cuando hay carga.
no espaço|in space|en el espacio
tudo liberado · nada mais é salvo|everything unlocked · nothing is saved anymore|todo desbloqueado · ya no se guarda nada
Tudo liberado · nada é salvo|Everything unlocked · nothing is saved|Todo desbloqueado · no se guarda nada
Área da missão|Mission area|Área de la misión
você|you|tú
faltam|left:|faltan
Siga os anéis até o outro lado do planeta e pouse na base.|Follow the rings to the other side of the planet and land at the base.|Sigue los anillos hasta el otro lado del planeta y aterriza en la base.
Os anéis fazem o caminho. Uma coluna de luz marca a base.|The rings are the path. A column of light marks the base.|Los anillos marcan el camino. Una columna de luz señala la base.
Primeira viagem: chegue à Lua, siga os anéis e pouse na base.|First trip: reach the Moon, follow the rings and land at the base.|Primer viaje: llega a la Luna, sigue los anillos y aterriza en la base.
Os anéis sobem até o espaço e seguem até a Lua. Segure o foguete.|The rings climb to space and lead to the Moon. Hold the rocket.|Los anillos suben al espacio y siguen hasta la Luna. Mantén el cohete.
Colete os anéis nas nuvens de ácido e leve a nave até a base.|Collect the rings in the acid clouds and bring the ship to the base.|Recoge los anillos en las nubes de ácido y lleva la nave a la base.
O ácido ataca o motor. Se ele falhar, siga assim mesmo: a base conserta.|Acid eats the engine. If it fails, keep going: the base repairs it.|El ácido ataca el motor. Si falla, sigue igual: la base lo repara.
Corrida: complete os anéis antes que o tempo da missão acabe.|Race: finish the rings before the mission clock runs out.|Carrera: completa los anillos antes de que acabe el tiempo de la misión.
Na base, a nave recebe a blindagem para o Sol.|At the base, the ship gets its shielding for the Sun.|En la base, la nave recibe el blindaje para el Sol.
Colete os anéis rente ao Sol e saia de lá.|Collect the rings close to the Sun and get out.|Recoge los anillos a ras del Sol y sal de allí.
Não há base. Quando os anéis acabarem, suba sem olhar para trás.|There is no base. When the rings run out, climb and don't look back.|No hay base. Cuando se acaben los anillos, sube sin mirar atrás.
Voo rasante: os anéis estão rente ao chão.|Low flight: the rings are close to the ground.|Vuelo rasante: los anillos están a ras del suelo.
Perto do chão o ar segura a nave. Mantenha o nariz firme.|Near the ground the air holds the ship. Keep the nose steady.|Cerca del suelo el aire sostiene la nave. Mantén el morro firme.
Atravesse a tempestade e pouse na plataforma.|Cross the storm and land on the platform.|Atraviesa la tormenta y aterriza en la plataforma.
Os instrumentos vão falhar: sem seta e sem radar. Siga a luz dos anéis.|Instruments will fail: no arrow, no radar. Follow the light of the rings.|Los instrumentos fallarán: sin flecha ni radar. Sigue la luz de los anillos.
Voo planado: o motor fica desligado até o último anel.|Gliding: the engine stays off until the last ring.|Planeo: el motor queda apagado hasta el último anillo.
Descer dá velocidade, subir gasta. Cada anel empurra a nave.|Diving gains speed, climbing spends it. Each ring pushes the ship.|Bajar da velocidad, subir la gasta. Cada anillo empuja la nave.
O gelo vai prender os comandos. Colete os anéis e pouse.|Ice will lock the controls. Collect the rings and land.|El hielo trabará los mandos. Recoge los anillos y aterriza.
Cada anel derrete o gelo. Não demore entre um e outro.|Each ring melts the ice. Don't take long between them.|Cada anillo derrite el hielo. No tardes entre uno y otro.
Leve a carga até a base sem quebrar.|Bring the cargo to the base unbroken.|Lleva la carga a la base sin romperla.
A nave está pesada e o vento é forte. Três erros e a carga se perde.|The ship is heavy and the wind is strong. Three mistakes and the cargo is lost.|La nave pesa y el viento es fuerte. Tres errores y la carga se pierde.
Precisão: só conta o anel atravessado perto do centro.|Precision: only rings crossed near the center count.|Precisión: solo cuenta el anillo cruzado cerca del centro.
Vá devagar. Aqui ninguém tem pressa.|Go slow. Nobody is in a hurry here.|Ve despacio. Aquí nadie tiene prisa.
Outra estrela. Pegue os anéis em sequência.|Another star. Take the rings in sequence.|Otra estrella. Toma los anillos en secuencia.
Cada erro desconta quatro anéis.|Each mistake costs four rings.|Cada error descuenta cuatro anillos.
O último lugar do mapa. Colete os anéis na borda do buraco negro.|The last place on the map. Collect the rings at the edge of the black hole.|El último lugar del mapa. Recoge los anillos al borde del agujero negro.
Não há base. Não há volta.|There is no base. There is no way back.|No hay base. No hay vuelta.
motor falhando · siga até a base|engine failing · keep going to the base|motor fallando · sigue hasta la base
anéis rente ao chão|rings close to the ground|anillos a ras del suelo
sem instrumentos · siga a luz|no instruments · follow the light|sin instrumentos · sigue la luz
motor desligado · desça para acelerar|engine off · dive to speed up|motor apagado · baja para acelerar
cada anel derrete o gelo|each ring melts the ice|cada anillo derrite el hielo
passe perto do centro|pass near the center|pasa cerca del centro
não erre a sequência|don't break the sequence|no rompas la secuencia
siga os anéis|follow the rings|sigue los anillos
missão concluída|mission complete|misión cumplida
ERUPÇÃO SOLAR · SUBA AGORA|SOLAR ERUPTION · CLIMB NOW|ERUPCIÓN SOLAR · SUBE YA
coleta completa|collection complete|recolección completa
anéis completos · pouse na base|rings complete · land at the base|anillos completos · aterriza en la base
a onda vem aí · pouse antes dela|the wave is coming · land before it|viene la onda · aterriza antes
a onda passou · metade dos anéis|the wave hit · half the rings|pasó la onda · la mitad de los anillos
mais perto do centro|closer to the center|más cerca del centro
PANE NO MOTOR|ENGINE FAILURE|FALLO DE MOTOR
sequência quebrada · -4 anéis|sequence broken · -4 rings|secuencia rota · -4 anillos
a carga quebrou · metade dos anéis|the cargo broke · half the rings|la carga se rompió · la mitad de los anillos
a carga não aguenta outra|the cargo can't take another one|la carga no aguanta otra
cuidado com a carga|careful with the cargo|cuidado con la carga
motor danificado · pouse na base para consertar|engine damaged · land at the base to repair|motor dañado · aterriza en la base para repararlo
não existe mais · missão cancelada|is gone · mission canceled|ya no existe · misión cancelada
tempo da missão esgotado · metade dos anéis|mission time ran out · half the rings|tiempo de la misión agotado · la mitad de los anillos
a erupção alcançou a nave · metade dos anéis|the eruption caught the ship · half the rings|la erupción alcanzó la nave · la mitad de los anillos
segure firme: a nave decola sozinha|hold on: the ship takes off by itself|sujétate: la nave despega sola
segure o foguete para decolar|hold the rocket to take off|mantén el cohete para despegar
passe por dentro dos anéis|fly through the rings|pasa por dentro de los anillos
a seta mostra o próximo anel|the arrow shows the next ring|la flecha muestra el próximo anillo
os anéis levam até a base|the rings lead to the base|los anillos llevan a la base
Pouse na base|Land at the base|Aterriza en la base
freando|braking|frenando
a base fica a|the base is|la base está a
aperte B para pousar|press B to land|pulsa B para aterrizar
alto demais para pousar|too high to land|demasiado alto para aterrizar
alto demais para pousar · parada no ar|too high to land · hovering|demasiado alto para aterrizar · parada en el aire
puxe o manche para baixo para pousar|pull the lever down to land|baja la palanca para aterrizar
aperte G para pousar|press G to land|pulsa G para aterrizar
Suba!|Climb!|¡Sube!
fuja da erupção|escape the eruption|huye de la erupción
só falta entrar|all that's left is to go in|solo falta entrar
Rumo a|Heading to|Rumbo a
segure o foguete até chegar|hold the rocket until you arrive|mantén el cohete hasta llegar
desça até a zona dos anéis|descend to the ring zone|baja hasta la zona de los anillos
siga os anéis até o espaço|follow the rings to space|sigue los anillos hasta el espacio
siga os anéis e segure o foguete|follow the rings and hold the rocket|sigue los anillos y mantén el cohete
Baixando as texturas do Ultra|Downloading Ultra textures|Descargando las texturas de Ultra
As texturas não baixaram|The textures didn't download|Las texturas no se descargaron
Tentar de novo|Try again|Intentar de nuevo
Jogar sem elas|Play without them|Jugar sin ellas
O Abismo não apaga nada.|The Abyss erases nothing.|El Abismo no borra nada.
Ele guarda.|It keeps.|Lo guarda.
Quinze mundos. Uma linha reta.|Fifteen worlds. One straight line.|Quince mundos. Una línea recta.
Faltava uma medida:|One measurement was missing:|Faltaba una medida:
quem entra sabendo que não há volta.|who goes in knowing there is no way back.|quién entra sabiendo que no hay vuelta.
Acorde na pista.|Wake up on the runway.|Despierta en la pista.
Primeira entrega|First delivery|Primera entrega
conclua uma missão|complete a mission|completa una misión
Meio caminho|Halfway|A mitad de camino
conclua sete missões|complete seven missions|completa siete misiones
Além do horizonte|Beyond the horizon|Más allá del horizonte
conclua a última missão|complete the last mission|completa la última misión
Quinze mundos|Fifteen worlds|Quince mundos
Campanha: da pista da Terra ao Abismo, de base em base|Campaign: from Earth's runway to the Abyss, base by base|Campaña: de la pista de la Tierra al Abismo, de base en base
Cada mundo muda o jeito de voar|Each world changes the way you fly|Cada mundo cambia la forma de volar
Coisas acontecem em volta enquanto você coleta os anéis|Things happen around you while you collect the rings|Pasan cosas a tu alrededor mientras recoges los anillos
O mapa da missão mostra a área de agora|The mission map shows the current area|El mapa de la misión muestra el área actual
O Sol ficou mais fácil|The Sun got easier|El Sol es más fácil
No Ultra, o jogo abre com as texturas prontas|In Ultra, the game opens with textures ready|En Ultra, el juego abre con las texturas listas
Música melancólica nas viagens e trilha de batalha|Melancholic music on trips and a battle theme|Música melancólica en los viajes y tema de batalla
Sol · DIFÍCIL — calor e vento solar, anéis grandes|Sun · HARD — heat and solar wind, big rings|Sol · DIFÍCIL — calor y viento solar, anillos grandes
As corporações pararam de responder ao rádio.|The corporations stopped answering the radio.|Las corporaciones dejaron de responder a la radio.
O chão de Ceres está rachando. Saia logo daqui.|The ground on Ceres is cracking. Leave now.|El suelo de Ceres se está agrietando. Sal de aquí.
O Sol mudou de cor desde a erupção.|The Sun has changed color since the eruption.|El Sol cambió de color desde la erupción.
Um mundo novo está nascendo perto daqui.|A new world is being born nearby.|Un mundo nuevo está naciendo cerca de aquí.
A lua sem nome virou poeira.|The nameless moon turned to dust.|La luna sin nombre se volvió polvo.
Éris está afundando em si mesma. Saia logo daqui.|Eris is sinking into itself. Leave now.|Eris se está hundiendo en sí misma. Sal de aquí.
A frota de Netuno não voltou.|The Neptune fleet did not return.|La flota de Neptuno no volvió.
O Sol está mais fraco.|The Sun is weaker.|El Sol está más débil.
Vega virou supernova. Resta um lugar.|Vega went supernova. One place remains.|Vega se volvió supernova. Queda un lugar.
As armas são suas agora.|The weapons are yours now.|Las armas son tuyas ahora.
termine a campanha|finish the campaign|termina la campaña
A galáxia muda conforme você avança|The galaxy changes as you advance|La galaxia cambia a medida que avanzas
As armas viraram o prêmio do fim da campanha|Weapons are now the reward for finishing the campaign|Las armas son ahora el premio por terminar la campaña
PATRULHA · voe com calma|PATROL · fly calmly|PATRULLA · vuela con calma
patrulha · pode seguir|patrol · you may go|patrulla · puedes seguir
Patrulha, contrabandistas, naves de outros povos, brigas e corridas|Patrols, smugglers, alien ships, fights and races|Patrullas, contrabandistas, naves de otros pueblos, peleas y carreras
CORRIDA · termine na frente|RACE · finish in front|CARRERA · termina delante
VOCÊ VENCEU A CORRIDA|YOU WON THE RACE|GANASTE LA CARRERA
fim da corrida|race over|fin de la carrera
Iara, pilota de carga|Iara, cargo pilot|Iara, piloto de carga
Oum, do povo dos discos|Oum, of the disc people|Oum, del pueblo de los discos
Ssil, do povo das foices|Ssil, of the scythe people|Ssil, del pueblo de las guadañas
Vey, do povo das agulhas|Vey, of the needle people|Vey, del pueblo de las agujas
Minha carga está parada na Lua. Siga os anéis e abra o caminho até a base.|My cargo is stuck on the Moon. Follow the rings and open the way to the base.|Mi carga está parada en la Luna. Sigue los anillos y abre el camino hasta la base.
Perdemos uma plataforma nesta tempestade. Siga os anéis e pouse nela.|We lost a platform in this storm. Follow the rings and land on it.|Perdimos una plataforma en esta tormenta. Sigue los anillos y aterriza en ella.
Aqui o gelo agarra tudo. Pegue os anéis antes que ele segure você.|Ice grabs everything here. Take the rings before it holds you.|Aquí el hielo lo atrapa todo. Toma los anillos antes de que te sujete.
Só confio em você. Leve a carga até a base sem quebrar.|I only trust you. Bring the cargo to the base unbroken.|Solo confío en ti. Lleva la carga a la base sin romperla.
Meu povo mede duas vezes. Passe pelo centro de cada anel.|My people measure twice. Fly through the center of each ring.|Mi pueblo mide dos veces. Pasa por el centro de cada anillo.
Esta é a nossa estrela. Pegue os anéis em sequência.|This is our star. Take the rings in sequence.|Esta es nuestra estrella. Toma los anillos en secuencia.
Use o analógico esquerdo para virar|Use the left stick to turn|Usa el stick izquierdo para girar
Arraste o dedo na tela para virar|Drag your finger on the screen to turn|Arrastra el dedo en la pantalla para girar
Mova o mouse ou use WASD para virar|Move the mouse or use WASD to turn|Mueve el ratón o usa WASD para girar
Segure A para acelerar|Hold A to speed up|Mantén A para acelerar
Segure ▲ para acelerar|Hold ▲ to speed up|Mantén ▲ para acelerar
Segure ESPAÇO para acelerar|Hold SPACE to speed up|Mantén ESPACIO para acelerar
Passe por dentro dos anéis|Fly through the rings|Pasa por dentro de los anillos
Siga a seta: ela aponta o próximo anel|Follow the arrow: it points to the next ring|Sigue la flecha: señala el próximo anillo
Aperte B para pousar|Press B to land|Pulsa B para aterrizar
Puxe o manche para baixo para pousar|Pull the lever down to land|Baja la palanca para aterrizar
Aperte G para pousar|Press G to land|Pulsa G para aterrizar
a nave desce sozinha até a base|the ship lands itself at the base|la nave baja sola hasta la base
Quem mora perto passa as missões: gente da Terra e outros povos|Locals hand out the missions: people from Earth and other worlds|Los del lugar dan las misiones: gente de la Tierra y otros pueblos
Rodovias espaciais acima da Lua e dos mundos distantes; na Terra, só naves da Terra|Space highways above the Moon and distant worlds; on Earth, only Earth ships|Autopistas espaciales sobre la Luna y los mundos lejanos; en la Tierra, solo naves terrestres
Uma ajuda curta na primeira missão|A short tutorial in the first mission|Una breve ayuda en la primera misión
Nara, controle da ABSOCORP|Nara, ABSOCORP control|Nara, control de ABSOCORP
Dario, piloto da ABSOCORP|Dario, ABSOCORP pilot|Dario, piloto de ABSOCORP
Renato, engenheiro da ABSOCORP|Renato, ABSOCORP engineer|Renato, ingeniero de ABSOCORP
Três pilotos já tentaram. Complete os anéis antes que o tempo acabe.|Three pilots have tried already. Finish the rings before time runs out.|Tres pilotos ya lo intentaron. Completa los anillos antes de que acabe el tiempo.
Naves que passam perto têm som, sirene e vibração|Ships passing nearby have sound, sirens and vibration|Las naves que pasan cerca tienen sonido, sirena y vibración
Começar apaga a partida automática atual. Os três espaços salvos ficam.|Starting erases the current automatic save. The three save slots stay.|Empezar borra la partida automática actual. Los tres espacios guardados se quedan.
Jeito de voar|Flight style|Forma de volar
Simulador|Simulator|Simulador
Câmera|Camera|Cámara
Atrás da nave|Behind the ship|Detrás de la nave
Na cabine|In the cockpit|En la cabina
Ajustes|Options|Opciones
Tudo isto pode ser mudado depois, na pausa, em Configurações.|You can change all of this later: pause, then Settings.|Todo esto se puede cambiar después, en la pausa, en Ajustes.
Começar o voo|Start flying|Empezar el vuelo
Anéis grandes e curvas calmas.|Large rings and gentle curves.|Anillos grandes y curvas suaves.
Anéis menores, inclinados e com mais curvas.|Smaller, tilted rings with more curves.|Anillos más pequeños, inclinados y con más curvas.
Anéis pequenos, bem inclinados e com curvas fortes.|Small, steeply tilted rings with sharp curves.|Anillos pequeños, muy inclinados y con curvas fuertes.
Como um jato: tem potência, perde velocidade nas curvas, pode cair e explodir.|Like a jet: it has a throttle, loses speed in turns, and can fall and explode.|Como un jet: tiene potencia, pierde velocidad en las curvas, puede caer y explotar.
Leve e fácil: a nave vai para onde você aponta.|Light and easy: the ship goes where you point.|Ligero y fácil: la nave va hacia donde apuntas.
Preparando o voo|Preparing the flight|Preparando el vuelo
Abrindo as texturas do Ultra|Opening Ultra textures|Abriendo las texturas de Ultra
As texturas do Ultra baixam uma vez só|Ultra textures download only once|Las texturas de Ultra se descargan una sola vez
A resolução não cai mais durante o voo|Resolution no longer drops in flight|La resolución ya no baja en vuelo
Ceres fica no cinturão de asteroides. Siga os anéis e pouse na base.|Ceres is in the asteroid belt. Follow the rings and land at the base.|Ceres está en el cinturón de asteroides. Sigue los anillos y aterriza en la base.
O mundo é pequeno: a base chega rápido. Voe devagar.|It is a small world: the base comes up fast. Fly slowly.|El mundo es pequeño: la base llega rápido. Vuela despacio.
O último mundo do Sistema Solar. Anéis rente ao chão até a base.|The last world of the Solar System. Rings close to the ground all the way to the base.|El último mundo del Sistema Solar. Anillos a ras del suelo hasta la base.
Daqui o Sol é só mais uma estrela.|From here the Sun is just another star.|Desde aquí el Sol es solo una estrella más.
Continue até a base|Keep going to the base|Sigue hasta la base
a nave pousa sozinha|the ship lands by itself|la nave aterriza sola
Campanha: o Sistema Solar inteiro, outra estrela e o Abismo|Campaign: the whole Solar System, another star and the Abyss|Campaña: todo el Sistema Solar, otra estrella y el Abismo
Anéis mostram o caminho até no espaço e em dobra|Rings show the way even in space and at warp|Los anillos muestran el camino incluso en el espacio y en curvatura
Perto da base da missão a nave pousa sozinha|Near the mission base the ship lands by itself|Cerca de la base de la misión la nave aterriza sola
pouso automático|automatic landing|aterrizaje automático
Quinze mundos, um caminho de anéis e um lugar de onde ninguém volta.|Fifteen worlds, a trail of rings and a place no one returns from.|Quince mundos, un camino de anillos y un lugar del que nadie vuelve.
Siga os anéis|Follow the rings|Sigue los anillos
O anel mais forte é o próximo. Passe por dentro dele e siga até a base.|The solid ring is next. Fly through it and keep going to the base.|El anillo más fuerte es el próximo. Pasa por dentro y sigue hasta la base.
Chamada de rádio|Incoming call|Llamada de radio
GLOBO|GLOBE|GLOBO
LATITUDE|LATITUDE|LATITUD
LONGITUDE|LONGITUDE|LONGITUD
DIA|DAY|DÍA
NOITE|NIGHT|NOCHE
PREVISÃO DO TEMPO|WEATHER FORECAST|PRONÓSTICO DEL TIEMPO
VENTO|WIND|VIENTO
SEM AR|NO AIR|SIN AIRE
TRÁFEGO|TRAFFIC|TRÁFICO
CÉU LIVRE|CLEAR SKY|CIELO LIBRE
CARGUEIRO|FREIGHTER|CARGUERO
TRANSPORTE|TRANSPORT|TRANSPORTE
CORREDOR|RACER|CORREDOR
PATRULHA|PATROL|PATRULLA
DESCONHECIDA|UNKNOWN|DESCONOCIDA
SISTEMA SOLAR|SOLAR SYSTEM|SISTEMA SOLAR
DISTÂNCIA|DISTANCE|DISTANCIA
RAIO|RADIUS|RADIO
RELEVO|TERRAIN|RELIEVE
REVISÃO|SHIP CHECK|REVISIÓN
MOTOR|ENGINE|MOTOR
ASAS|WINGS|ALAS
OXIGÊNIO|OXYGEN|OXÍGENO
ESCUTA|LISTENING|ESCUCHA
RUÍDO|NOISE|RUIDO
VARRENDO|SCANNING|ESCANEANDO
supercruzeiro · relógio parado|supercruise · clock stopped|supercrucero · reloj detenido
esta lua é só para sobrevoar|this moon is for flyovers only|esta luna es solo para sobrevolar
passou do anel · siga o próximo|ring missed · follow the next one|pasaste el anillo · sigue el próximo
Siga os anéis e pouse na base.|Follow the rings and land at the base.|Sigue los anillos y aterriza en la base.
km/s · bolha|km/s · bubble|km/s · burbuja
EM DOBRA · KM/S|IN WARP · KM/S|EN WARP · KM/S
Próximo destino: a Lua|Next destination: the Moon|Próximo destino: la Luna
É para lá que você vai agora.|That is where you are going now.|Hacia allá vas ahora.
A Lua está atrás do horizonte, nesta direção.|The Moon is beyond the horizon, in this direction.|La Luna está tras el horizonte, en esta dirección.
Os anéis sobem até o espaço e seguem até ela.|The rings climb to space and lead to it.|Los anillos suben al espacio y siguen hasta ella.
Manche|Lever|Palanca
embaixo: pousar e, no chão, frear; no meio: voo normal; em cima: foguete e dobra|down: land and, on the ground, brake; middle: normal flight; up: rocket and warp|abajo: aterrizar y, en el suelo, frenar; en medio: vuelo normal; arriba: cohete y warp
manche|lever|palanca
Suba o manche para decolar|Push the lever up to take off|Sube la palanca para despegar
Aperte A para decolar|Press A to take off|Pulsa A para despegar
Aperte ESPAÇO para decolar|Press SPACE to take off|Pulsa ESPACIO para despegar
Suba o manche até o topo para acelerar|Push the lever all the way up to speed up|Sube la palanca hasta el tope para acelerar
a nave decola sozinha|the ship takes off by itself|la nave despega sola
suba o manche para decolar|push the lever up to take off|sube la palanca para despegar
deixe o manche em cima até chegar|keep the lever up until you arrive|deja la palanca arriba hasta llegar
siga os anéis e suba o manche|follow the rings and push the lever up|sigue los anillos y sube la palanca
suba o manche para sair|push the lever up to leave|sube la palanca para salir
suba o manche para ir|push the lever up to go|sube la palanca para ir
suba o manche para a dobra|push the lever up to warp|sube la palanca para el warp
suba o manche 1 s: hipervelocidade · M abre o mapa|push the lever up for 1 s: hyperspeed · M opens the map|sube la palanca 1 s: hipervelocidad · M abre el mapa
dobra · baixe o manche para frear|warp · pull the lever down to brake|warp · baja la palanca para frenar
olhar livre · relógio parado · suba o manche para ir aonde olha|free look · clock stopped · push the lever up to go where you look|vista libre · reloj detenido · sube la palanca para ir adonde miras
Os anéis sobem até o espaço e seguem até a Lua. Suba o manche.|The rings climb to space and lead to the Moon. Push the lever up.|Los anillos suben al espacio y siguen hasta la Luna. Sube la palanca.
arraste para guiar · manche para cima: foguete · para baixo: pousa|drag to steer · lever up: rocket · down: land|arrastra para guiar · palanca arriba: cohete · abajo: aterriza
parada · arraste para ver em volta · manche para cima decola|stopped · drag to look around · lever up takes off|parada · arrastra para mirar alrededor · palanca arriba despega
manche para cima cancela|lever up cancels|palanca arriba cancela
Testes|Tests|Pruebas
Testes e diagnóstico|Tests and diagnostics|Pruebas y diagnóstico
Abrir o menu completo|Open the full menu|Abrir el menú completo
Voo livre com tudo liberado, teste de desempenho e painel de diagnóstico.|Free flight with everything unlocked, performance test and diagnostics panel.|Vuelo libre con todo desbloqueado, prueba de rendimiento y panel de diagnóstico.
Voo livre com tudo liberado|Free flight with everything unlocked|Vuelo libre con todo desbloqueado
Sem missões, sem relógio e com as armas. Nada é gravado: sua partida fica como está.|No missions, no clock, weapons on. Nothing is saved: your game stays as it is.|Sin misiones, sin reloj y con las armas. No se guarda nada: tu partida queda como está.
Testar desempenho|Test performance|Probar rendimiento
voo livre de teste · nada é gravado|test free flight · nothing is saved|vuelo libre de prueba · no se guarda nada
Dificuldade dos anéis|Ring difficulty|Dificultad de los anillos
Fácil|Easy|Fácil
Difícil|Hard|Difícil
Muda a cor e o tamanho dos anéis e as curvas entre eles.|Changes the ring color and size and the curves between them.|Cambia el color y el tamaño de los anillos y las curvas entre ellos.
Assistente de anéis|Ring assist|Asistente de anillos
Vira a nave de leve para o próximo anel.|Gently turns the ship toward the next ring.|Gira la nave suavemente hacia el próximo anillo.
Modo simulador|Simulator mode|Modo simulador
leme: arraste para os lados|rudder: drag sideways|timón: arrastra a los lados
Arraste o dedo: a mira anda e a nave segue. Um segundo dedo olha em volta. O manche é a potência: embaixo desliga, em cima é turbo. A barra ◀ ▶ é o leme: arraste para virar, solte e ela volta ao centro; dois toques em um lado: giro de 360°. Curva fechada e subida tiram velocidade. Devagar demais, a nave cai; bater em alta velocidade a explode.|Drag your finger: the aim moves and the ship follows. A second finger looks around. The lever is thrust: bottom is off, top is turbo. The ◀ ▶ bar is the rudder: drag to turn, let go and it centers; double tap one side for a 360° roll. Tight turns and climbs cost speed. Too slow and the ship falls; hitting something at high speed blows it up.|Arrastra el dedo: la mira se mueve y la nave la sigue. Un segundo dedo mira alrededor. La palanca es la potencia: abajo apaga, arriba es turbo. La barra ◀ ▶ es el timón: arrastra para girar, suelta y vuelve al centro; dos toques en un lado: giro de 360°. Los giros cerrados y las subidas quitan velocidad. Demasiado lento, la nave cae; chocar a gran velocidad la hace explotar.
Botões TREM e FLAP; manche embaixo freia. Para pousar: devagar, flaps baixados, descida suave. Desligado, manche embaixo perto do chão pousa sozinha.|GEAR and FLAP buttons; lever down brakes. To land: slow, flaps down, gentle descent. When off, lever down near the ground lands by itself.|Botones TREN y FLAP; palanca abajo frena. Para aterrizar: despacio, flaps bajados, descenso suave. Desactivado, palanca abajo cerca del suelo aterriza sola.
TREM|GEAR|TREN
recolha|raise it|recógelo
baixe as rodas|lower the wheels|baja las ruedas
Shift e Ctrl sobem e descem a potência (ou a roda do mouse). W S movem o nariz, A D inclinam, Q E leme. Curva fechada e subida tiram velocidade. Devagar demais, a nave cai; bater em alta velocidade a explode.|Shift and Ctrl raise and lower thrust (or the mouse wheel). W S move the nose, A D roll, Q E rudder. Tight turns and climbs cost speed. Too slow and the ship falls; hitting something at high speed blows it up.|Shift y Ctrl suben y bajan la potencia (o la rueda del ratón). W S mueven el morro, A D inclinan, Q E timón. Los giros cerrados y las subidas quitan velocidad. Demasiado lento, la nave cae; chocar a gran velocidad la hace explotar.
Pilotar com o mouse|Fly with the mouse|Pilotar con el ratón
A nave segue a mira. Botão direito segurado olha em volta. Y liga e desliga.|The ship follows the aim. Hold the right button to look around. Y turns it on and off.|La nave sigue la mira. Mantén el botón derecho para mirar alrededor. Y lo activa y desactiva.
Pouso manual|Manual landing|Aterrizaje manual
G trem, L flaps, X freio. G segurado pousa sozinha. Para pousar: devagar, flaps baixados, descida suave.|G gear, L flaps, X brake. Hold G to land automatically. To land: slow, flaps down, gentle descent.|G tren, L flaps, X freno. Mantén G para aterrizar sola. Para aterrizar: despacio, flaps abajo, descenso suave.
Joystick de voo|Flight stick|Joystick de vuelo
Toque numa função e mexa o comando. Vale para manche, alavanca de potência e pedais.|Click a function and move the control. Works for stick, throttle and pedals.|Elige una función y mueve el mando. Sirve para palanca, acelerador y pedales.
No controle comum, com o simulador: LB e RB leme, B trem, direcional para baixo flaps, View mapa, L3 piloto automático.|On a gamepad, with the simulator: LB and RB rudder, B gear, D-pad down flaps, View map, L3 autopilot.|En un mando, con el simulador: LB y RB timón, B tren, cruceta abajo flaps, View mapa, L3 piloto automático.
Inclinar|Roll|Inclinar
Nariz|Pitch|Morro
Leme|Rudder|Timón
Potência|Throttle|Potencia
Trem|Gear|Tren
Freio aerodinâmico|Air brake|Aerofreno
Foguete|Rocket|Cohete
Apagar tudo|Clear all|Borrar todo
leve o manche todo para a direita|push the stick fully right|lleva la palanca toda a la derecha
puxe o manche todo para trás|pull the stick fully back|tira de la palanca hacia atrás
pise ou gire tudo para a direita|push or twist fully right|pisa o gira todo a la derecha
deixe no zero e leve ao máximo|start at zero, move to maximum|empieza en cero y llévalo al máximo
aperte o botão|press the button|pulsa el botón
aperte um botão do joystick|press a button on the stick|pulsa un botón del joystick
nada se mexeu|nothing moved|nada se movió
a nave explodiu|the ship exploded|la nave explotó
trem baixado|gear down|tren abajo
trem recolhido|gear up|tren arriba
trem baixado freia|gear down slows you|el tren abajo frena
G recolhe|G raises it|G lo recoge
sem trem|no gear|sin tren
G baixa as rodas|G lowers the wheels|G baja las ruedas
flaps recolhidos|flaps up|flaps arriba
rápido demais|too fast|demasiado rápido
mouse pilota|mouse flies|el ratón pilota
mouse só olha|mouse only looks|el ratón solo mira
pouso suave|smooth landing|aterrizaje suave
pouso firme|firm landing|aterrizaje firme
pouso duro|hard landing|aterrizaje duro
FREIO|BRAKE|FRENO
ESTOL|STALL|PÉRDIDA
TURBO|TURBO|TURBO
estol · baixe o nariz e dê potência|stall · nose down and add thrust|pérdida · baja el morro y da potencia
▲ ATENÇÃO|▲ WARNING|▲ ATENCIÓN
● SISTEMAS NORMAIS|● SYSTEMS NORMAL|● SISTEMAS NORMALES
× luz|× light|× luz
luz · bolha|light · bubble|luz · burbuja
luz · dobra|light · warp|luz · warp
c · bolha|c · bubble|c · burbuja
dobra · solte o foguete para frear|warp · release the rocket to brake|warp · suelta el cohete para frenar
freando…|braking…|frenando…
formando a bolha de dobra…|forming the warp bubble…|formando la burbuja de warp…
segure o foguete 1 s: hipervelocidade · M abre o mapa|hold the rocket 1 s: hyperspeed · M opens the map|mantén el cohete 1 s: hipervelocidad · M abre el mapa
segure o foguete 1 s: hipervelocidade · LB abre o mapa|hold the rocket 1 s: hyperspeed · LB opens the map|mantén el cohete 1 s: hipervelocidad · LB abre el mapa
suba o manche 1 s: hipervelocidade · ⌖ abre o mapa|push the lever up for 1 s: hyperspeed · ⌖ opens the map|sube la palanca 1 s: hipervelocidad · ⌖ abre el mapa
hipervelocidade|hyperspeed|hipervelocidad
CARGA DOBRA|WARP CHARGE|CARGA WARP
CARGA DA DOBRA|WARP CHARGE|CARGA DEL WARP
VELOCIDADE DA DOBRA|WARP SPEED|VELOCIDAD DEL WARP
VELOCIDADE|SPEED|VELOCIDAD
PROPULSOR|THRUSTER|PROPULSOR
DOBRA|WARP|WARP
dobra|warp|warp
SOLO|GROUND|SUELO
solo|ground|suelo
VOO|FLIGHT|VUELO
SEM SINAL|NO SIGNAL|SIN SEÑAL
dados|data|datos
REENTRADA · CASCO|REENTRY · HULL|REENTRADA · CASCO
REENTRADA|REENTRY|REENTRADA
atmosfera|atmosphere|atmósfera
espaço aberto|open space|espacio abierto
espaço|space|espacio
órbita|orbit|órbita
carregando dobra →|charging warp →|cargando warp →
X para parar|X to stop|X para detener
baixe o manche para parar|pull the lever down to stop|baja la palanca para parar
LT para parar|LT to stop|LT para detener
segure o foguete para a dobra|hold the rocket to warp|mantén el cohete para el warp
segure de novo|hold again|mantén de nuevo
rádio ligado · Q/E sintoniza · Z automático|radio on · Q/E tunes · Z automatic|radio encendida · Q/E sintoniza · Z automática
rádio ligado · ouça na cabine (V)|radio on · listen in the cockpit (V)|radio encendida · escúchala en la cabina (V)
rádio ligado · ouça na cabine (Y)|radio on · listen in the cockpit (Y)|radio encendida · escúchala en la cabina (Y)
rádio ligado · ouça na cabine|radio on · listen in the cockpit|radio encendida · escúchala en la cabina
rádio ligado · direcional sintoniza|radio on · D-pad tunes|radio encendida · la cruceta sintoniza
rádio ligado|radio on|radio encendida
rádio desligado|radio off|radio apagada
rádio automático · estação do mundo mais próximo|automatic radio · station of the nearest world|radio automática · emisora del mundo más cercano
cabine · manche à esquerda · à direita, olhe em volta|cockpit · stick on the left · look around on the right|cabina · palanca a la izquierda · a la derecha, mira alrededor
cabine · mouse vira a cabeça · WASD ou clique segurado pilota · B olha para a frente|cockpit · mouse turns your head · WASD or held click to fly · B looks ahead|cabina · el ratón gira la cabeza · WASD o clic mantenido pilota · B mira al frente
MOTORES|ENGINES|MOTORES
SISTEMAS|SYSTEMS|SISTEMAS
COMBUSTÍVEL|FUEL|COMBUSTIBLE
COMB|FUEL|COMB
PRESSÃO|PRESSURE|PRESIÓN
PILOTO AUTO · ROTA ATÉ O ALVO|AUTOPILOT · ROUTE TO TARGET|PILOTO AUTO · RUTA AL OBJETIVO
PILOTO AUTO · SEGUINDO ANÉIS|AUTOPILOT · FOLLOWING RINGS|PILOTO AUTO · SIGUIENDO ANILLOS
PILOTO AUTO|AUTOPILOT|PILOTO AUTO
PILOTO|PILOT|PILOTO
PUXE ↑ PUXE ↑|PULL UP ↑ PULL UP ↑|SUBE ↑ SUBE ↑
RÁDIO DESLIGADO|RADIO OFF|RADIO APAGADA
RÁDIO|RADIO|RADIO
FRENTE|FRONT|FRENTE
ATRÁS|BACK|ATRÁS
PRÓXIMO ANEL|NEXT RING|PRÓXIMO ANILLO
● ALINHADO|● ALIGNED|● ALINEADO
↺ VIRE|↺ TURN|↺ GIRA
SEM ANÉIS|NO RINGS|SIN ANILLOS
ANÉIS|RINGS|ANILLOS
só depois de decolar|only after takeoff|solo después de despegar
explode|explodes|explota
PDF de debug salvo · cena + caixas + relatório|debug PDF saved · scene + boxes + report|PDF de depuración guardado · escena + cajas + informe
comece a voar antes de testar|start flying before testing|empieza a volar antes de probar
Usar WebGPU (em teste)|Use WebGPU (testing)|Usar WebGPU (en prueba)
o WebGPU parou: o jogo voltou para o WebGL 2|WebGPU stopped: the game went back to WebGL 2|WebGPU se detuvo: el juego volvió a WebGL 2
Motor de desenho|Drawing engine|Motor de dibujo
Automático|Automatic|Automático
Usando WebGL 2. |Using WebGL 2. |Usando WebGL 2. 
Usando WebGPU. |Using WebGPU. |Usando WebGPU. 
Este aparelho não tem suporte a WebGPU.|This device does not support WebGPU.|Este dispositivo no es compatible con WebGPU.
O WebGPU não abriu da última vez.|WebGPU failed to open last time.|WebGPU no abrió la última vez.
Este navegador não tem WebGPU: use o Chrome ou o Edge atualizado.|This browser has no WebGPU: use an up-to-date Chrome or Edge.|Este navegador no tiene WebGPU: usa Chrome o Edge actualizado.
WebGPU só funciona em endereço https ou localhost.|WebGPU only works on https or localhost.|WebGPU solo funciona en https o localhost.
No automático, o Ultra usa WebGL 2 e os outros usam WebGPU.|On automatic, Ultra uses WebGL 2 and the others use WebGPU.|En automático, Ultra usa WebGL 2 y los demás usan WebGPU.
Voltar para WebGL 2|Back to WebGL 2|Volver a WebGL 2
Desenhando por WebGPU.|Drawing with WebGPU.|Dibujando con WebGPU.
Jeito novo de falar com a placa de vídeo. A imagem é a mesma; se não abrir, o jogo volta sozinho.|A new way to talk to the graphics card. The picture is the same; if it fails to open, the game goes back by itself.|Una forma nueva de hablar con la tarjeta gráfica. La imagen es la misma; si no abre, el juego vuelve solo.
O WebGPU não abriu da última vez: o jogo voltou para o WebGL 2.|WebGPU failed to open last time: the game went back to WebGL 2.|WebGPU no abrió la última vez: el juego volvió a WebGL 2.
Medindo o voo normal…|Measuring normal flight…|Midiendo el vuelo normal…
Medindo o tempo de cada módulo…|Measuring each module's time…|Midiendo el tiempo de cada módulo…
Testando|Testing|Probando
ALVO|TARGET|OBJETIVO
RAZÃO|V. SPEED|V. VERTICAL
CASCO|HULL|CASCO
FORÇA G|G-FORCE|FUERZA G
ALERTA|ALERT|ALERTA
GELO|ICE|HIELO
CHUVA|RAIN|LLUVIA
TEMPO|TIME|TIEMPO
plasma interestelar|interstellar plasma|plasma interestelar
assobios e coro do amanhecer|whistlers and dawn chorus|silbidos y coro del amanecer
coro da magnetosfera|magnetosphere chorus|coro de la magnetosfera
raios e assobios|lightning and whistlers|rayos y silbidos
rádio quilométrico (SKR)|kilometric radio (SKR)|radio kilométrica (SKR)
pulsos do feixe|beam pulses|pulsos del haz
ondas decamétricas|decametric waves|ondas decamétricas
oscilações e rajadas tipo III|oscillations and type III bursts|oscilaciones y ráfagas tipo III
eco de Apollo (tons Quindar)|Apollo echo (Quindar tones)|eco de Apollo (tonos Quindar)
retransmissão UHF|UHF relay|retransmisión UHF
Linha do hidrogênio|Hydrogen line|Línea del hidrógeno
buraco de minhoca à frente|wormhole ahead|agujero de gusano al frente
buraco de minhoca|wormhole|agujero de gusano
UNIVERSO|UNIVERSE|UNIVERSO
buraco de minhoca por perto|wormhole nearby|agujero de gusano cercano
voltar para casa|return home|volver a casa
CASA|HOME|CASA
Buraco de minhoca|Wormhole|Agujero de gusano
só há portal para casa|the only portal leads home|solo hay portal a casa
atravesse a esfera|fly through the sphere|atraviesa la esfera
decole e atravesse a esfera|take off and fly through the sphere|despega y atraviesa la esfera
saia da dobra para pôr um portal|leave warp to place a portal|sal del warp para poner un portal
perto demais do outro portal|too close to the other portal|demasiado cerca del otro portal
portais ligados|portals linked|portales conectados
entre em um e saia no outro|enter one, exit the other|entra en uno y sal por el otro
primeiro portal|first portal|primer portal
ponha o segundo onde quiser|place the second anywhere|pon el segundo donde quieras
DOIS PORTAIS|TWO PORTALS|DOS PORTALES
dois portais|two portals|dos portales
tecla 2|key 2|tecla 2
pôr aqui|place here|poner aquí
A põe aqui|A places here|A pone aquí
pôr o segundo|place the second|poner el segundo
entre e saia|go in, come out|entra y sal
NEGATIVO|NEGATIVE|NEGATIVO
gravidade invertida|inverted gravity|gravedad invertida
quase sem gravidade|almost no gravity|casi sin gravedad
gravidade pesada|heavy gravity|gravedad pesada
o tempo parou|time has stopped|el tiempo se detuvo
o tempo é lento|time is slow|el tiempo es lento
o tempo corre|time rushes|el tiempo corre
ar sem atrito|frictionless air|aire sin fricción
ar grosso|thick air|aire espeso
anéis ×2|rings ×2|anillos ×2
anéis ×3|rings ×3|anillos ×3
anéis ×5|rings ×5|anillos ×5
o tempo anda para trás|time runs backwards|el tiempo corre hacia atrás
ESPELHO|MIRROR|ESPEJO
gravidade invertida: mundos empurram|inverted gravity: worlds push|gravedad invertida: los mundos empujan
PLUMA|FEATHER|PLUMA
gravidade ¼ e quase sem arrasto|¼ gravity and almost no drag|gravedad ¼ y casi sin arrastre
OURO|GOLD|ORO
anéis ×3, gravidade ×1,6|rings ×3, gravity ×1.6|anillos ×3, gravedad ×1,6
MELAÇO|MOLASSES|MELAZA
arrasto ×2,6, anéis ×2|drag ×2.6, rings ×2|arrastre ×2,6, anillos ×2
SISTEMA|SYSTEM|SISTEMA
saída em outro sistema estelar|exit in another star system|salida en otro sistema estelar
travessia turbulenta|turbulent crossing|travesía turbulenta
saída com vetor alterado|exit with altered vector|salida con vector alterado
estilingue gravitacional|gravity slingshot|honda gravitatoria
ESTILINGUE|SLINGSHOT|HONDA
RUÍDO NO RÁDIO|RADIO NOISE|RUIDO EN LA RADIO
COMETA DE GELO · cuidado com o núcleo|ICE COMET · mind the core|COMETA DE HIELO · cuidado con el núcleo
COMETA · desvio, combo perdido|COMET · knocked off course, combo lost|COMETA · desvío, combo perdido
ASTEROIDE · desvio, combo perdido|ASTEROID · knocked off course, combo lost|ASTEROIDE · desvío, combo perdido
TEMPESTADE SOLAR · vento forte e rádio chiando|SOLAR STORM · strong wind and radio static|TORMENTA SOLAR · viento fuerte y radio con ruido
TEMPESTADE SOLAR|SOLAR STORM|TORMENTA SOLAR
CHUVA DE METEOROS|METEOR SHOWER|LLUVIA DE METEOROS
flash cósmico distante|distant cosmic flash|destello cósmico lejano
FLASH CÓSMICO|COSMIC FLASH|DESTELLO CÓSMICO
de volta ao universo de origem|back to the home universe|de vuelta al universo de origen
tempo ×|time ×|tiempo ×
sinal de socorro · saia da dobra para atender|distress signal · leave warp to respond|señal de socorro · sal del warp para responder
nave à deriva · recolha a cápsula|drifting ship · pick up the capsule|nave a la deriva · recoge la cápsula
anomalia · a bolha se rompeu|anomaly · the bubble burst|anomalía · la burbuja se rompió
tripulação resgatada|crew rescued|tripulación rescatada
atravessou a anomalia|crossed the anomaly|atravesó la anomalía
caixa-preta recuperada|black box recovered|caja negra recuperada
terra → água · flutuadores|land → water · floats|tierra → agua · flotadores
água → terra · rodas|water → land · wheels|agua → tierra · ruedas
parada · foguete decola|stopped · rocket to take off|parada · el cohete despega
parada · A decola|stopped · A takes off|parada · A despega
cabine · analógico esquerdo pilota · direito olha em volta|cockpit · left stick flies · right stick looks around|cabina · el stick izquierdo pilota · el derecho mira alrededor
analógico guia · A foguete · B pousa|stick steers · A rocket · B lands|el stick guía · A cohete · B aterriza
parada · arraste para ver em volta · ▲ decola|stopped · drag to look around · ▲ takes off|parada · arrastra para mirar alrededor · ▲ despega
parada · mouse gira a câmera · ESPAÇO decola|stopped · mouse turns the camera · SPACE takes off|parada · el ratón gira la cámara · ESPACIO despega
pouso cancelado|landing cancelled|aterrizaje cancelado
procurando um lugar livre|looking for a clear spot|buscando un lugar libre
flutuando nas nuvens|floating on the clouds|flotando en las nubes
pousou na água|landed on water|amerizó
a nave se adaptou · hidrojato|the ship adapted · hydrojet|la nave se adaptó · hidrojet
a nave pegou o seu jeito de voar|the ship picked up your way of flying|la nave aprendió tu forma de volar
a nave aprendeu|the ship learned|la nave aprendió
água|water|agua
raios|lightning|rayos
poeira|dust|polvo
calor|heat|calor
frio|cold|frío
subindo à tona|rising to the surface|subiendo a la superficie
subida cancelada|ascent cancelled|subida cancelada
pousou|landed|aterrizó
não dá para pousar no Sol|you can't land on the Sun|no se puede aterrizar en el Sol
chegue mais perto de um mundo para pousar|get closer to a world to land|acércate más a un mundo para aterrizar
pousando|landing|aterrizando
▲ cancela|▲ cancels|▲ cancela
ESPAÇO cancela|SPACE cancels|ESPACIO cancela
decolou|took off|despegó
combo perdido|combo lost|combo perdido
Este navegador não conseguiu abrir o 3D|This browser could not open 3D|Este navegador no pudo abrir el 3D
O jogo precisa de WebGL. Ligue a aceleração de hardware nas configurações do navegador, atualize-o ou tente outro (Chrome, Firefox, Edge ou Safari).|The game needs WebGL. Turn on hardware acceleration in your browser settings, update it or try another one (Chrome, Firefox, Edge or Safari).|El juego necesita WebGL. Activa la aceleración por hardware en los ajustes del navegador, actualízalo o prueba otro (Chrome, Firefox, Edge o Safari).
Gráficos avançados|Advanced graphics|Gráficos avanzados
Opcional|Custom|Personalizado
Mude algo para criar o seu|Change something to create your own|Cambia algo para crear el tuyo
O gráfico fica do seu jeito: nada muda sozinho.|Graphics stay your way: nothing changes on its own.|Los gráficos quedan a tu manera: nada cambia solo.
O jogo passa para o modo Opcional e para de se ajustar sozinho.|The game switches to Custom mode and stops adjusting itself.|El juego pasa al modo Personalizado y deja de ajustarse solo.
Peso|Load|Carga
Leve|Light|Ligera
Pesado|Heavy|Pesada
Muito pesado|Very heavy|Muy pesada
Renderização|Rendering|Renderizado
Suavizar bordas|Smooth edges|Suavizar bordes
Tira os degraus das linhas inclinadas.|Removes the jagged steps from slanted lines.|Quita los escalones de las líneas inclinadas.
Desligado|Off|Apagado
Ligado|On|Encendido
Detalhe do relevo|Terrain detail|Detalle del relieve
Quantos pedaços formam montanhas e vales.|How many pieces make up mountains and valleys.|Cuántas piezas forman montañas y valles.
Baixo|Low|Bajo
Alto|High|Alto
Nitidez das texturas|Texture sharpness|Nitidez de las texturas
Chão, pista e casco vistos de lado.|Ground, runway and hull seen at an angle.|Suelo, pista y casco vistos de lado.
Baixa|Low|Baja
Média|Medium|Media
Alta|High|Alta
Texturas de foto|Photo textures|Texturas de foto
Terra, pedra e rua feitas com fotos. Baixa os arquivos uma vez.|Soil, rock and streets made from photos. Downloads the files once.|Tierra, piedra y calles hechas con fotos. Descarga los archivos una vez.
Limite de FPS|FPS limit|Límite de FPS
Limitar esquenta menos o aparelho e gasta menos bateria.|A limit keeps the device cooler and saves battery.|Limitar calienta menos el aparato y gasta menos batería.
Livre|Unlimited|Libre
Luz|Light|Luz
Halo em volta do Sol, dos motores e das luzes.|Glow around the Sun, the engines and the lights.|Halo alrededor del Sol, los motores y las luces.
Câmera realista|Realistic camera|Cámara realista
Cores de filme, exposição que se adapta e bordas mais escuras.|Film colors, adaptive exposure and darker edges.|Colores de película, exposición que se adapta y bordes más oscuros.
Raios do Sol|Sun rays|Rayos del Sol
Feixes de luz e reflexos de lente.|Light shafts and lens flares.|Haces de luz y reflejos de lente.
Luz que rebate no chão, reflexos e sombras suaves. É o que mais pesa.|Light bouncing off the ground, reflections and soft shadows. The heaviest one.|Luz que rebota en el suelo, reflejos y sombras suaves. Es lo que más pesa.
Sombras|Shadows|Sombras
Sombra nos cantos|Corner shadows|Sombra en las esquinas
Escurece onde as coisas se encontram. Na renderização avançada sem path tracing, também mantém a sombra em prédios, árvores e nave.|Darkens where things meet. In advanced rendering without path tracing, it also keeps shadows on buildings, trees and ships.|Oscurece donde las cosas se encuentran. En el renderizado avanzado sin path tracing, también mantiene la sombra en edificios, árboles y naves.
Desfoque: não|Blur: off|Desenfoque: no
Desfoque: leve|Blur: light|Desenfoque: leve
Desfoque: médio|Blur: medium|Desenfoque: medio
Desfoque: forte|Blur: strong|Desenfoque: fuerte
Toque na imagem para escolher onde focar|Tap the image to choose the focus|Toca la imagen para elegir dónde enfocar
Reflexo no metal|Metal reflections|Reflejo en el metal
Inspetor de materiais|Material inspector|Inspector de materiales
Abre noutra aba, sem mundo: só os materiais, a luz e os reflexos.|Opens in another tab, with no world: just materials, light and reflections.|Se abre en otra pestaña, sin mundo: solo los materiales, la luz y los reflejos.
Metais e tintas|Metals and paints|Metales y pinturas
Régua|Scale|Escala
Fotos do chão|Ground photos|Fotos del suelo
Peças do jogo|Game pieces|Piezas del juego
Altura do Sol|Sun height|Altura del Sol
Lado do Sol|Sun side|Lado del Sol
Sol parado|Sun still|Sol quieto
Sol girando|Sun turning|Sol girando
Estúdio|Studio|Estudio
Tudo branco|All white|Todo blanco
Como no jogo|As in the game|Como en el juego
Sem efeitos|No effects|Sin efectos
Só reflexo|Reflection only|Solo reflejo
Só luz|Light only|Solo luz
Material escolhido (toque numa amostra)|Chosen material (tap a sample)|Material elegido (toca una muestra)
Aspereza|Roughness|Rugosidad
Verniz|Clear coat|Barniz
Relevo|Bumps|Relieve
Ver todos|See all|Ver todos
Desfazer|Undo|Deshacer
Acabamento da nave|Ship finish|Acabado de la nave
Chuva e sujeira|Rain and dirt|Lluvia y suciedad
Molhada|Wet|Mojada
Sujeira|Dirt|Suciedad
Procurar defeitos|Look for defects|Buscar defectos
Nenhum defeito neste grupo.|No defects in this group.|Ningún defecto en este grupo.
Reflexo plano na água|Planar water reflections|Reflejo plano en el agua
Mar, lago e pista molhada espelham também o que está fora da tela. Só em voo baixo. É pesado perto da água.|Sea, lakes and wet runways also mirror what is off screen. Low flight only. Heavy near water.|El mar, los lagos y la pista mojada también reflejan lo que está fuera de la pantalla. Solo en vuelo bajo. Pesa cerca del agua.
Luz no ar|Light in the air|Luz en el aire
Faróis, holofotes e carros acendem o ar à noite, mais ainda com chuva.|Lighthouses, searchlights and cars light up the air at night, even more in the rain.|Faros, reflectores y coches iluminan el aire de noche, más aún con lluvia.
reflexo plano da água desligado: estava pesando|planar water reflection turned off: it was too heavy|reflejo plano del agua desactivado: pesaba demasiado
Nave e hangares espelham o que está na tela. Precisa do path tracing.|The ship and hangars mirror what is on screen. Needs path tracing.|La nave y los hangares reflejan lo que está en pantalla. Necesita path tracing.
Alcance do path tracing|Path tracing range|Alcance del path tracing
Até onde vão a luz que rebate e as sombras do relevo.|How far bounced light and terrain shadows reach.|Hasta dónde llegan la luz rebotada y las sombras del relieve.
Sombra das luzes|Shadows from lights|Sombra de las luces
Postes e motores também fazem sombra. Precisa do path tracing.|Street lamps and engines cast shadows too. Needs path tracing.|Las farolas y los motores también hacen sombra. Necesita path tracing.
Sombra da nave, das árvores e dos prédios no chão. No alto, mais nítida.|Shadows of the ship, trees and buildings on the ground. Sharper on High.|Sombra de la nave, los árboles y los edificios en el suelo. En Alto, más nítida.
Reflexo na nave|Ship reflections|Reflejos en la nave
O casco espelha o lugar onde você está.|The hull mirrors the place you are in.|El casco refleja el lugar donde estás.
Céu|Sky|Cielo
Tipo de nuvem|Cloud type|Tipo de nube
Sem nuvens|No clouds|Sin nubes
Leves|Light|Ligeras
Volumétricas|Volumetric|Volumétricas
Qualidade das volumétricas|Volumetric quality|Calidad de las volumétricas
Só vale com nuvens volumétricas.|Only applies to volumetric clouds.|Solo vale con nubes volumétricas.
Mínima|Minimum|Mínima
Quantidade de nuvens leves|Amount of light clouds|Cantidad de nubes ligeras
Poucas|Few|Pocas
Muitas|Many|Muchas
Volume das nuvens leves|Light cloud volume|Volumen de las nubes ligeras
De perto a nuvem ganha volume de verdade.|Up close, clouds gain real volume.|De cerca la nube gana volumen de verdad.
Chuva e neve|Rain and snow|Lluvia y nieve
Pouca|Little|Poca
Muita|A lot|Mucha
Bastante|Plenty|Bastante
Cenário|Scenery|Escenario
Árvores e prédios|Trees and buildings|Árboles y edificios
Quantidade e distância em que aparecem.|How many, and how far away they appear.|Cantidad y distancia a la que aparecen.
Poucos|Few|Pocos
Muitos|Many|Muchos
Grama e pedras soltas|Grass and loose rocks|Hierba y piedras sueltas
Alcance do cenário|Scenery range|Alcance del paisaje
Até onde existem matas e prédios de verdade, antes de o chão ser só pintura.|How far real forests and buildings go before the ground is just painted.|Hasta dónde hay bosques y edificios de verdad antes de que el suelo sea solo pintura.
Muito longe|Very far|Muy lejos
Pássaros e folhas|Birds and leaves|Pájaros y hojas
Poeira no vento|Windblown dust|Polvo en el viento
Areia e terra levantadas pelo vento. O vento continua empurrando a nave.|Sand and soil lifted by the wind. The wind still pushes the ship.|Arena y tierra levantadas por el viento. El viento sigue empujando la nave.
Recarregar para aplicar|Reload to apply|Recargar para aplicar
Algumas mudanças entram quando o jogo recarrega.|Some changes take effect when the game reloads.|Algunos cambios entran cuando el juego se recarga.
Aplicando…|Applying…|Aplicando…
o gráfico novo travou: voltou o anterior|the new graphics crashed: the previous ones are back|los gráficos nuevos se colgaron: volvieron los anteriores
Aplicar assim mesmo|Apply anyway|Aplicar de todos modos
Isto é pesado demais para este aparelho e pode travar o navegador. Se travar, abra o jogo de novo: o gráfico anterior volta sozinho.|This is too heavy for this device and may freeze the browser. If it does, open the game again: the previous graphics come back on their own.|Esto es demasiado pesado para este aparato y puede colgar el navegador. Si pasa, abre el juego de nuevo: los gráficos anteriores vuelven solos.
gráfico novo pesado demais: voltou o anterior|new graphics too heavy: the previous ones are back|gráficos nuevos demasiado pesados: volvieron los anteriores
Fraco|Weak|Débil
Forte|Strong|Fuerte
Normal|Normal|Normal
Perto|Near|Cerca
Longe|Far|Lejos
Até onde a grama aparece em volta da nave.|How far around the ship grass appears.|Hasta dónde aparece la hierba alrededor de la nave.
Cartoon: cores chapadas e contorno na nave. Normal: luz e materiais de verdade.|Cartoon: flat colors and an outlined ship. Normal: real light and materials.|Cartoon: colores planos y contorno en la nave. Normal: luz y materiales de verdad.
Simples|Simple|Simple
Avançada|Advanced|Avanzado
A avançada libera path tracing, nuvens volumétricas, sombras e grama. Mudar aqui troca o padrão do resto.|Advanced unlocks path tracing, volumetric clouds, shadows and grass. Changing this resets the defaults of the rest.|El avanzado libera path tracing, nubes volumétricas, sombras y hierba. Cambiarlo cambia los valores del resto.
Volumétricas: só na renderização avançada, em computador.|Volumetric: advanced rendering only, on a computer.|Volumétricas: solo con renderizado avanzado, en computadora.
Só na renderização avançada, em computador.|Advanced rendering only, on a computer.|Solo con renderizado avanzado, en computadora.
Só na renderização avançada.|Advanced rendering only.|Solo con renderizado avanzado.
Medir neste aparelho|Measure on this device|Medir en este aparato
Medir de novo|Measure again|Medir de nuevo
Medindo…|Measuring…|Midiendo…
Comece a voar e abra este menu pela pausa para medir.|Start flying and open this menu from pause to measure.|Empieza a volar y abre este menú desde la pausa para medir.
Imagem inteira:|Whole image:|Imagen completa:
ms por quadro, neste lugar. Menos é melhor: 16,7 ms dão 60 FPS.|ms per frame, in this place. Less is better: 16.7 ms gives 60 FPS.|ms por cuadro, en este lugar. Menos es mejor: 16,7 ms dan 60 FPS.
Voltar o resto ao padrão|Reset the rest to default|Volver el resto a los valores iniciales
`;
  let T = s => s, AP = null, apRe = null, posto = false; const ap = s => AP && typeof s === 'string' ? s.replace(apRe, m => AP.get(m)) : s; // AP: em outro universo os mundos têm outros nomes (só na tela; por dentro continuam os mesmos)
  if (lang !== 'pt') {
    const k = lang === 'en' ? 1 : 2, D = new Map(); const L = TABELA.trim().split('\n').map(l => l.split('|'));
    for (const l of L) { D.set(l[0], l[k]); if (l[0].startsWith('anéis ')) D.set('— ' + l[0], '— ' + l[k]); } // senão o trecho '— anéis' ganharia, por começar antes
    for (const l of L) { const a = l[0].toUpperCase(); if (a.length < 34 && !D.has(a)) D.set(a, l[k].toUpperCase()); } // o mesmo texto em maiúsculas (telas da cabine)
    const fuga = s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), letra = /[\p{L}\d]/u;
    // trecho mais longo primeiro; só palavras inteiras
    let re = null; try { re = new RegExp([...D.keys()].sort((a, b) => b.length - a.length).map(s => (letra.test(s[0]) ? '(?<![\\p{L}\\d])' : '') + fuga(s) + (letra.test(s[s.length - 1]) ? '(?!\\p{L})' : '')).join('|'), 'gu'); } catch (_) {} // navegador antigo sem lookbehind: só frases inteiras
    let memo = new Map(); const temLetra = /\p{L}{2}/u;
    T = s => {
      if (typeof s !== 'string' || !temLetra.test(s)) return s;
      let r = memo.get(s); if (r !== undefined) return r;
      r = D.get(s); if (r === undefined) r = !re ? s : s.replace(re, m => D.get(m));
      if (memo.size > 1500) memo = new Map(); memo.set(s, r); return r;
    };
  }
  // liga a troca em tudo que escreve na tela. Em português só é posta na primeira ida a outro universo
  function por() { if (posto) return; posto = true; const X = s => T(ap(s)), html = s => typeof s !== 'string' ? s : s.replace(/(^|>)([^<]+)/g, (_, a, t) => a + X(t)).replace(/((?:aria-label|title|alt)=")([^"]+)/g, (_, a, t) => a + X(t));
    const troca = (proto, nome, f) => { const d = Object.getOwnPropertyDescriptor(proto, nome); Object.defineProperty(proto, nome, { ...d, set(v) { d.set.call(this, f(v, this)); } }); };
    const semCss = f => (v, el) => el.nodeName === 'STYLE' || el.nodeName === 'SCRIPT' ? v : f(v);
    troca(Node.prototype, 'textContent', semCss(X)); troca(Element.prototype, 'innerHTML', semCss(html)); troca(HTMLElement.prototype, 'title', X); troca(HTMLImageElement.prototype, 'alt', X);
    const sa = Element.prototype.setAttribute; Element.prototype.setAttribute = function (n, v) { return sa.call(this, n, n === 'aria-label' || n === 'title' ? X(v) : v); };
    const C = CanvasRenderingContext2D.prototype; for (const n of ['fillText', 'strokeText', 'measureText']) { const o = C[n]; C[n] = function (s, ...a) { return o.call(this, X(s), ...a); }; }
  }
  const apelidar = l => { if (!l) { AP = null; return; } const m = new Map(); for (const [a, b] of l) { m.set(a, b); m.set(a.toUpperCase(), b.toUpperCase()); } try { apRe = new RegExp('(?<![\\p{L}\\d])(?:' + [...m.keys()].sort((a, b) => b.length - a.length).map(s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|') + ')(?![\\p{L}])', 'gu'); AP = m; por(); } catch (_) {} };
  if (lang !== 'pt') { por(); const sa = Element.prototype.setAttribute;
    // o que já está no HTML
    const w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT), l = []; while (w.nextNode()) if (!/SCRIPT|STYLE/.test(w.currentNode.parentNode.nodeName)) l.push(w.currentNode);
    for (const n of l) { const t = T(n.data); if (t !== n.data) n.data = t; }
    for (const e of document.querySelectorAll('[aria-label],[title],[alt]')) for (const a of ['aria-label', 'title', 'alt']) if (e.hasAttribute(a)) sa.call(e, a, T(e.getAttribute(a)));
  }
  document.documentElement.lang = lang === 'pt' ? 'pt-BR' : lang;
  function mudar(l) { if (!TODOS.includes(l) || l === lang) return; try { localStorage.setItem(LS, l); } catch (_) {} const u = new URL(location.href); if (url || !ler()) u.searchParams.set('lang', l); if (u.href !== location.href) location.replace(u.href); else location.reload(); }
  for (const b of document.querySelectorAll('[data-l]')) { const v = b.dataset.l === lang; b.classList.toggle('on', v); b.setAttribute('aria-pressed', v); b.onclick = () => mudar(b.dataset.l); }
  return { lang, T: s => T(s), apelidar, mudar };
})();
