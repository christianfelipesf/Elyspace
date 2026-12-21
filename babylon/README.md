# Elyspace · port para Babylon.js

Fatia vertical do jogo em **Babylon.js 7**: usa **WebGPU** quando o navegador entrega um dispositivo real e cai para **WebGL2** quando não.
Abra `babylon/index.html` por um servidor estático (ex.: `python3 -m http.server`) → `/babylon/index.html`.

Parâmetros: `?q=retro|desempenho|medio|ultra` · `?api=webgl` força o WebGL2.

## O que já está portado
- Motor com escolha automática WebGPU → WebGL2 (checa adaptador e dispositivo de verdade).
- Planeta procedural (shader GLSL), halo de atmosfera, céu estrelado com Via Láctea, Sol, céu que escurece com a altitude.
- Nave (PBR metálico), chama dos motores (partículas), voo arcade (mouse/toque, W/S/Shift, A/D), câmera de perseguição, colisão com a superfície.
- Níveis de gráfico: **retro** (224 linhas, pixelado, cor de 15 bits), desempenho, médio, ultra (bloom + tone mapping + FXAA).
- HUD mínimo (velocidade, altitude, API e nível).

## O que falta portar (ordem sugerida)
1. `config`, `utils`, `scene`, `space` — escala do mundo, origem flutuante, sistema solar real (hoje só a Terra e o Sol).
2. `cosmos`, `planetas`, `terrain`, `paisagem` — todos os planetas/luas e o terreno de voo baixo.
3. `heroi`, `cabine` — modelo detalhado da nave e a cabine em 1ª pessoa.
4. `rings`, `bots`, `boosts`, `game` — anéis, pilotos IA, regras, placar, controles completos.
5. `profundo`, `fenomenos`, `alienigenas` — espaço profundo, cometas, naves alienígenas.
6. `bolha`, `portal`, `Relat` — dobra e aberração relativística (o `Relat` injeta código nos shaders internos do Three.js; no Babylon vira um *material plugin*).
7. `audio`, `sensacoes`, `feedback`, HUD/menus — em grande parte independentes de engine; reaproveitar quase como estão.

## Limitações conhecidas
- O caminho **WebGPU não foi testado** (o ambiente de teste não tem GPU WebGPU). O WebGL2 foi testado em retro, médio e ultra.
- No WebGPU, shaders GLSL são convertidos para WGSL pelo `twgsl`, baixado de `cdn.babylonjs.com` na inicialização.
- `dist/game.js` tem ~5 MB porque importa o pacote inteiro; trocar por imports diretos reduz bastante.
- Sem origem flutuante ainda: o mundo usa só a escala da Terra (raio 2400), então a precisão de float32 basta.

## Build
```bash
cd babylon && npm i && npm run build
```
