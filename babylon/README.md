# Elyspace no Babylon.js · ARQUIVADO (24/12/2026)

**Situação:** parado a pedido do dono do jogo. O jogo oficial é o da `main` (Three.js).

## O caminho novo (pasta `motor/`)
Em vez de reescrever o jogo peça por peça, o código da `main` (`../js`) roda **sem mudança** e o motor do Babylon faz o desenho:
do Three fica só a parte de CPU (cena, matemática, montagem dos shaders); as peças que falavam com o WebGL foram trocadas pelas de `motor/`.
- `three.html` = página da `main`, sem mexer. `index.html` (raiz) = gerada por `npm run build`, carrega o jogo pelo Babylon.
- **Conferido** só em WebGL2 por software: Médio, Desempenho (toque) e Ultra, decolagem e voo baixo na Terra, cabine no Médio. Mesma quantidade de desenhos do original e nenhum erro.
- **Diferença vista:** o halo branco nas pontas das asas não aparece (uso de sprite ou ponto a investigar).
- **Falta:** WebGPU (`motor/gpu.js` e `motor/wgsl.js` são só o lugar reservado; `?api=webgpu` cai no WebGL2), espaço, outros mundos, portais e armas não foram conferidos, nem FPS real.

## Retomar
```bash
git checkout babylon-port && git merge main      # se index.html conflitar: git show main:index.html > three.html
cd babylon && npm i && npm run build             # refaz a index.html da raiz
```
A cada merge, atualize `three.html` com o `index.html` da `main` antes do build.

---
# Port antigo (peça por peça, `src/`), `npm run build:antigo`
Atenção: ele também regrava o `index.html` da raiz. O texto abaixo é daquela fase.

# Elyspace · port para Babylon.js

Fatia vertical do jogo em **Babylon.js 7**: usa **WebGPU** quando o navegador entrega um dispositivo real e cai para **WebGL2** quando não.
**Nesta branch o Babylon é a página principal** (`/index.html`, gerada pelo build a partir de `babylon/index.html`; edite sempre a de `babylon/`). A versão Three.js fica em `/three.html`.

**Vercel**: importe o repositório, use a branch `babylon-port` (em Settings → Environments → Production, *Branch Tracking*) e a raiz como *Root Directory*. O `vercel.json` já desliga instalação e build: o `dist/` vai pronto no git.

**Motor**: WebGPU por padrão; sem suporte ou se quebrar, volta sozinho ao WebGL2. `?api=webgl` força o WebGL2. Os conversores de shader ficam em `dist/gpu/`, sem CDN.

**Ao trazer a `main`**: se o merge conflitar em `index.html`, a versão da `main` vai para `three.html` e a da raiz é refeita com `npm run build`.

Local: `python3 -m http.server` na raiz.

Parâmetros: `?q=retro|desempenho|medio|ultra` · `?api=webgl` força o WebGL2.

## O que já está portado
- Motor com escolha automática WebGPU → WebGL2 (checa adaptador e dispositivo de verdade).
- Planeta procedural (shader GLSL), halo de atmosfera, céu estrelado com Via Láctea, Sol, céu que escurece com a altitude.
- Nave (PBR metálico), chama dos motores (partículas), voo arcade (mouse/toque, W/S/Shift, A/D), câmera de perseguição, colisão com a superfície.
- Níveis de gráfico: **retro** (224 linhas, pixelado, cor de 15 bits), desempenho, médio, ultra (bloom + tone mapping + FXAA).
- **Item 1 (feito):** escala real do mundo, **origem flutuante** (posições em dupla precisão no JS; nave e câmera sempre na origem; corpos distantes viram impostores com o mesmo tamanho angular), **Sistema Solar completo** (Sol com corona, Terra, Lua, 9 planetas anões/planetas, anel de Saturno, atmosferas de Terra/Vênus/Marte com céu que muda), radar com distância e tempo de luz, **Tab** troca o alvo, **H** dobra (até ~53 c, freia perto da superfície), **G** piloto automático, colisão com qualquer corpo.
- HUD (velocidade, corpo mais próximo, alvo, API e nível).

## O que falta portar (ordem sugerida)
2. *(parcial, feito)* luas (Fobos, Deimos, Io, Europa, Ganimedes, Calisto, Titã com atmosfera) e relevo de voo baixo por *bump* no shader (crateras/montanhas iluminadas de lado). **Falta:** malha de terreno real (LOD/quadtree com altura), vegetação/`paisagem`, cidades, `cosmos` (anéis de poeira, cinturão).
3. *(parcial, feito)* `heroi`: nave detalhada (fuselagem de revolução, asas varridas com chapas pintadas, naceles, tubeiras, deriva, luzes de navegação/estroboscópio, RCS) com reflexo do espaço no metal (ReflectionProbe em médio/ultra); `cabine`: tecla **V** alterna 1ª pessoa com painel, 2 telas (NAV/VOO), lâmpadas, manche e quadro da canopy. **Falta:** asas que varrem no vácuo, chama volumétrica por shader, plasma de reentrada, telas/lâmpadas de alerta, vidro com reflexo, vibração e ajuste de luz dia/noite na cabine.
4. *(parcial, feito)* percurso de 10 anéis em arco em volta do mundo mais próximo (ciano; amarelo, menores e que piscam/somem no Sol), pontos com combo, poderes a cada 5 anéis (nitro, ímã, anéis em dobro), +10 por mundo novo, marcador do próximo anel, 6 pilotos IA que viajam entre mundos (dobra) e orbitam pontuando, placar e feed de eventos. **Falta:** mecânicas por mundo (vento, órbita, pulso, gira), sistemas distantes, memória/aprendizado dos bots, escudo/turbo/asas leves, menus, tempo/fim de partida, colisão com bots, alertas de radiação/turbulência.
5. *(parcial, feito)* espaço profundo: 3 nebulosas de emissão, nebulosa planetária com anã branca, aglomerado globular, Pulsar da Garra (feixes que giram), 3 galáxias, **buraco negro** (horizonte, disco de acreção, anel de fótons, gravidade e engolimento → volta à Terra) e um cometa em órbita elíptica com cauda oposta ao Sol (visual do cometa **não verificado** em tela); todos viram alvo do radar/Tab/dobra/piloto. Evento aleatório de naves alienígenas (discos e esferas, 1–3 por vez). **Falta:** remanescente de supernova, quasar, Anel de Cygnus, mundos do buraco negro, nebulosa escura, `fenomenos` (buracos de minhoca/portais, vento solar, estilingue, tempestades), sistemas distantes.
6. *(parcial, feito)* **`Relat` como pós-processamento** (em vez de material plugin): tecla **K** liga o modo relativístico (W acelera até 0,995 c) com aberração da luz (estrelas se concentram à frente), efeito Doppler (azul à frente, vermelho atrás), brilho direcional e γ no HUD; **bolha de dobra** (borrão radial + casca azul) na dobra, no piloto automático rápido e ao atravessar portais; **portais** em pares (Terra↔Júpiter, Marte↔Netuno), alvos do radar. O pós-processo só é ligado à câmera quando há efeito. **Falta:** deformação por aberração só do céu (hoje é a imagem inteira, inclusive a nave/HUD 3D), dilatação do tempo no jogo, buracos de minhoca com estilingue gravitacional, portais dos sistemas distantes.
7. *(parcial, feito)* **áudio procedural** (Web Audio, sem arquivos: motor, vento, geiger, alarme, respiração, dobra, anel/poder/mundo/portal; som externo some no vácuo; **M** muda); **painel de alertas** único (radiação perto do Sol/pulsar/buraco negro e turbulência na atmosfera, com nível verde/âmbar/vermelho, borda piscando e lâmpada na cabine); **tremor** da câmera e vibração no celular; **menu inicial** (escolha de gráficos, JOGAR, melhor pontuação) e **pausa** (P/Esc); `?menu=0` pula o menu. **Falta:** sons ainda não ouvidos/ajustados por um humano (testado só sem erros), menus de configuração/ranking, controles de toque dedicados, dano por radiação, HUD completo do original, tutorial.

## Controles (iguais ao jogo original)
- Mouse (o clique prende o ponteiro; Esc solta e pausa) ou arrasto do dedo guiam a proa; **A/D** guinam, **W** mergulha, **S** sobe.
- **ESPAÇO / Shift / botão direito / 🚀** = foguete (física arcade: mergulho acelera, subir cansa, o ar puxa para o cruzeiro). No vácuo, **segurar 1 s** fecha a bolha de dobra; solte para frear; **X** sai.
- No vácuo, sem o foguete: **olhar livre** (a câmera gira em volta da nave); com o foguete a nave faz a curva suave até onde você olha.
- Perto de um mundo a gravidade alinha a nave com a curvatura e endireita as asas; o controle não passa da vertical.
- **G** piloto automático (qualquer tecla/mouse cancela), **Tab** alvo, **V** cabine, **K** modo relativístico, **M** som, **P** pausa.

## Sexta rodada: fidelidade ao original (comparação lado a lado)
Vale sobre o que as seções antigas abaixo disserem em contrário.
- **Código do original em vez de imitação:** `ferramentas/extrair.mjs` lê `../js/*.js` no build e gera `src/orig.gen.js` (planetas, paisagem, anéis, boosts, feedback, poeira, clima, fogo, céu, Sol, ponto de partida); `src/tres.js` adapta geometrias, shaders e instâncias do Three para o Babylon. O CSS vem de `../css/style.css`. **Depois de `git merge main`, basta `npm run build`** para trazer mudanças desses módulos (o que está em `js/game.js` continua manual).
- **Mundo** (`globo.js`): Terra, planetas, atmosferas, nuvens, anéis, vegetação, prédios, cúpula do céu e Sol do original. `terreno.js` saiu: no original os outros mundos são esferas lisas.
- **Entorno** (`entorno.js`): estrelas, poeira, chuva/neve/raios, cinturões de asteroides e Kuiper com colisão, estação e satélites.
- **Jogo** (`jogo.js`): relógio de 30 s, combo, níveis, boosts e placar do original (o "casco", invenção do porte, saiu). HUD, radar, câmera, campo de visão, chamas, rastro das asas, alertas e bloom sem tone mapping também seguem o original.
- **Ainda difere ou falta:** rotação do dia da Terra, sopros de RCS e detalhes finos da cabine, IA original dos bots, visual da bolha de dobra, eventos de `fenomenos.js` (chuva de meteoros, tempestade solar etc.), sistema de debug.
- **Não testado:** WebGPU, FPS real, toque, captura do ponteiro e som.

## Quinta rodada de complementos
- **Terreno com relevo real** (`src/terreno.js`): um remendo de malha 151×151 em volta da nave, com relevo que some nas bordas, cobre a esfera lisa perto do chão (Terra, Lua, Marte, Mercúrio, luas, Plutão/Éris...). A Terra usa um **mapa de altura** (textura) lido tanto pelo shader do planeta quanto pela CPU, então cores e geometria concordam; os outros corpos usam ruído. **Colisão** com o relevo.
- **Vegetação 3D:** até 1600 árvores (instâncias finas) em volta da nave, só na Terra, em terra com floresta (posições determinísticas).
- **Tempestades dos gigantes gasosos** como perigo: turbulência/alerta ao voar baixo sobre eles.
- **Limitações:** só **um** remendo (sem anéis de LOD, então o relevo some ao longe e há leve "pop" nas bordas); relevo dos outros corpos não coincide com as crateras do shader; cidades continuam só no shader (sem prédios 3D).

## Quarta rodada de complementos
- **Sistemas distantes** Trappist (anã vermelha), Cygnus (estrela azul) e Lyra (amarela): estrela com cor/corona própria, 2–3 planetas em órbita iluminados pela sua estrela, radiação das estrelas, tudo alvo do radar/dobra/piloto.
- **Paisagem de voo baixo** na Terra (shader): copas de floresta, campos e cidades em quadras (com luzes à noite). Não é geometria de terreno.
- **Tempestades visuais** nos gigantes gasosos (vórtice tipo Grande Mancha, posição por mundo).
- **Tutorial interativo** na primeira vez (5 passos que esperam a ação; **K** pula).
- **Ainda fora:** malha de terreno com LOD/altura real (e colisão com relevo), vegetação em 3D, tempestades como perigo de jogo.

## Terceira rodada de complementos
- Chama volumétrica nos motores (shader, cresce com o empuxo); vidro da cabine avisa o perigo em vermelho; cabine vibra com a turbulência/radiação.
- Vento solar (empurra a nave perto do Sol) e estilingue gravitacional (raspar um gigante gasoso em velocidade dá +60 u/s).
- Buracos de minhoca espontâneos no espaço (45 s, levam a um objeto do espaço profundo).
- Nebulosa escura (Saco de Carvão — **visual não confirmado em tela**) e dois mundos em órbita do buraco negro.
- Bots aprendem: memória por mundo (retorno real vs. esperado) pesa a próxima escolha.
- Ranking local (top 5, salvo ao pausar/sair) no menu.
- **Ainda fora:** terreno com LOD, vegetação/cidades, tempestades visuais, sistemas distantes, tutorial interativo completo.

## Complementos dos itens parciais (rodada final)
- Poderes turbo infinito e asas leves; colisão com bots (−12% de casco); dicas iniciais (tutorial curto).
- Item 3: asas varrem para trás no vácuo; plasma de reentrada (bainha em shader; visual não confirmado em tela).
- Item 4: mecânicas por mundo (anéis balançam em Marte/Júpiter/Netuno, giram em Saturno, vento lateral e balanço no Sol), poder ESCUDO, casco com % no HUD.
- Item 5: quasar com jatos, remanescente de supernova, Anel de Cygnus.
- Item 6: tempo a bordo (×1/γ) no HUD no modo relativístico.
- Item 7: dano por radiação (casco, reaparece na Terra com −30% dos pontos; escudo protege), botões de toque (celular).
- **Ainda fora:** malha de terreno com LOD, vegetação/cidades, chama volumétrica por shader, reflexo/vibração do vidro na cabine, mundos do buraco negro, nebulosa escura, buracos de minhoca/estilingue/vento solar/tempestades, sistemas distantes, turbo/asas leves, colisão com bots, ranking/tutorial, aprendizado dos bots.

## Limitações conhecidas
- O caminho **WebGPU não foi testado** (o ambiente de teste não tem GPU WebGPU). O WebGL2 foi testado em retro, médio e ultra.
- No WebGPU, shaders GLSL são convertidos para WGSL pelo `twgsl`, baixado de `cdn.babylonjs.com` na inicialização.
- `dist/game.js` tem ~5 MB porque importa o pacote inteiro; trocar por imports diretos reduz bastante.
- Piloto automático/dobra testados só no WebGL2 (swiftshader); FPS não medido.

## Build
```bash
cd babylon && npm i && npm run build
```

### Sexta rodada de complementos
- Terreno com dois remendos LOD (grosso + fino perto do solo) e prédios 3D instanciados nas células de cidade; mapa de altura RGBA (R = relevo, G = máscara de cidade) compartilhado entre shader e colisão na CPU.
- Verificado só em WebGL2 headless (sem erros de console, terreno renderiza). Prédios de perto, WebGPU e FPS real não foram verificados.
- Correção: limiar da máscara de cidade era .82 (praticamente inalcançável com o ruído) → .64; agora prédios 3D e quarteirões do shader aparecem (verificado em screenshot, lado noturno, WebGL2).

## Como retomar o porte (branch `babylon-port`)
O porte foi pausado aqui. A `main` voltou a ser só a versão Three.js (commit `bf4b03c` removeu `babylon/`).
Para trazer novidades da `main` sem perder o porte:
```
git checkout babylon-port
git merge main            # vai tentar apagar babylon/
git checkout b9bd55c -- babylon   # restaura o porte
git commit -m "merge main + restaura babylon"
```
Para rodar: `cd babylon && npm install && npm run build`, depois servir a raiz e abrir `/babylon/index.html`.
Pendências conhecidas: nebulosa escura não confirmada visualmente; WebGPU, FPS, toque, pointer lock e som nunca testados; pacote de 5,3 MB (importações pontuais reduziriam).

## Sétima rodada: bolha de dobra, eventos do espaço, WebGPU e celular

- **Bolha e eventos** usam o código original (`src/fenomenos.js`): bolha com emissores e anel de energia, compressão das estrelas, buraco de minhoca, estilingue, vento solar, cinturões, cometas, tempestade solar, chuva de meteoros e flash. `src/espelho.js` copia a cena Three (só CPU) para malhas Babylon a cada quadro.
- **WebGPU** testado com adaptador por software nos quatro níveis (Terra, espaço, dobra). `uOff` era `vec2` enviado como array: o WebGL aceitava, o WebGPU quebrava.
- **Celular**: botões de toque do original (▲ ⌖ ✦ 📷 ⚙), um dedo guia enquanto outro acelera, níveis em `desempenho` por padrão.
- Falta: rotação diária da Terra, IA original dos bots, detalhes de cabine/RCS, sistema de debug e cinemática original do portal. A lista "Ainda difere ou falta" acima é da rodada anterior.
