# Gravar trailers e cenas

**Primeira vez? Comece por [GRAVAR-FACIL.md](GRAVAR-FACIL.md)**, um passo a passo para copiar e colar. Aqui está a referência completa.

Guia para pessoas e agentes. O jogo tem um **modo diretor**: a nave segue um percurso escrito num roteiro, a câmera segue chaves, o relógio é simulado e cada quadro é salvo. O vídeo sai liso mesmo numa máquina sem placa de vídeo, e a mesma cena sai igual toda vez.

| Peça | O que faz |
|---|---|
| `js/diretor.js` | dentro do jogo; só carrega com `?diretor` no endereço (quem joga não baixa) |
| `ferramentas/gravar.js` | abre o jogo, grava as cenas, faz a música e monta o MP4 |
| `ferramentas/montagem.html` | desenha só a camada de letreiros e transições, com fundo transparente |
| `ferramentas/roteiros/*.js` | os roteiros. `trailer.js` é o exemplo completo (9:16, 30 s) |

## Passo a passo

Precisa de Node, `ffmpeg` e Playwright com Chromium (`npm install && npx playwright install chromium`, se ainda não houver).

```bash
node ferramentas/gravar.js --procurar cidade 5
```
Dá lugares da Terra prontos para colar (`cidade`, `noite`, `serra`, `costa`).

```bash
node ferramentas/gravar.js ferramentas/roteiros/trailer.js --previa --nivel medio --cenas serra,lua
```
Três fotos por cena (começo, meio e fim) em `gravacoes/<nome>/previa.jpg`. **Sempre olhe a prévia antes de gravar**: é rápida, e a gravação é demorada.

```bash
node ferramentas/gravar.js ferramentas/roteiros/trailer.js
```
Grava tudo e monta `gravacoes/<nome>/<nome>.mp4`. Se parar no meio, rode de novo: os quadros prontos ficam. **Mudou uma cena? Apague a pasta dela** em `gravacoes/<nome>/` antes. Mudou só letreiro, música ou transição? Use `--so-montar`.

Opções: `--cenas a,b` · `--paralelo 2` (no Ultra, cada cena usa uns 8 GB de memória) · `--nivel ultra|medio|desempenho` · `--idioma pt-BR|en|es` · `--saida pasta` · `--placa` comprime o MP4 na placa NVIDIA · `GPU=1` na frente usa a placa de vídeo (bem mais rápido onde houver).

Sem placa de vídeo (4 núcleos), um quadro 720×1280 leva de 1,3 a 2 s no Ultra e 0,5 s no Médio: um trailer de 30 s no Ultra sai em cerca de meia hora. Rode em segundo plano. Se interromper, confira se não sobrou navegador ligado (`pgrep -f chrome-headless`): um que sobra come a memória e deixa tudo lento.

## O roteiro

```js
module.exports = {
  nome: 'teste', dur: 5, fps: 30, tamanho: [720, 1280], saida: [1080, 1920], nivel: 'ultra',
  cenas: [{ nome: 'serra', dur: 5, preparo: 75, percurso: 'chao', onde: { u: [...], rumo: 3.14, vel: 230, alt: 70 },
            cam: [[0, [6, 4, 24]], [5, [-6, 7, 28]]], olha: [0, 2, -30], fov: 64, rola: [[0, -.5], [5, .3]], clima: 'chuva', eventos: [{ t: 2, faz: 'raio' }] }],
};
```

**Chaves**: quase todo valor aceita um número fixo ou `[[tempo, valor], …]`. Duas chaves: movimento reto. Três ou mais: curva suave por todas. Em `pessoa` e `clima` a troca é seca.

| Campo da cena | Valor |
|---|---|
| `dur`, `preparo` | duração e espera para o mundo carregar, em segundos (chão no Ultra: 75; espaço: 30; Lua de perto: 45) |
| `percurso: 'chao'` | `onde`: `u` (ponto da Terra), `rumo` (rad), `vel` (u/s; 170 a 230 fica bom), `alt` (altura acima do relevo; aceita chaves), `avanco` (começa mais à frente), `anda` (distância em cada instante, em chaves: acelera e freia dentro da cena). Desvia dos morros sozinho; não desvia de prédio: em cidade, 105 ou mais |
| `percurso: 'mundo'` | `onde`: `mundo` ('Terra', 'Lua', 'Marte', 'Júpiter', 'Saturno'…), `dist` (em raios: 1.02 rasante, 2 grande, 3.4 inteiro com anéis), `sol` (0 de frente para a luz, 1.6 anoitecer), `volta` (lado), `mira` (0 nariz no horizonte, 2 nariz no mundo), `aproxima` (raios/s) |
| `cam`, `olha` | `[direita, cima, atrás]` a partir da nave, em u (a nave tem uns 24 de asa a asa). Em 9:16, até ±6 de lado, senão ela sai do quadro |
| `fov`, `giroCam`, `perto` | lente em graus, inclinação da câmera, corte próximo |
| `rola` | inclinação da nave (rad) |
| `pessoa` | `3` (padrão) ou `1`: cabine, com a câmera do próprio jogo. `cabeca: [giro, altura]` mexe a cabeça |
| `clima` | `natural`, `limpo`, `garoa`, `chuva`, `tempestade`, `neve` (só na Terra) |
| `eventos` | `[{ t, faz: 'raio' }]` ou `[{ t, js: '…' }]`: qualquer código com os módulos do jogo (`Temporal`, `Portal`, `Ares`…) |
| `aneis`, `hud`, `semNave` | `true` mostra os anéis e a base; mostra setas e avisos; esconde a nave |
| `fundo` | cena sem `percurso`: só a cor de fundo, para letreiros |

No roteiro: `letreiros` (`{ de, ate, entra, sai, html }`; no CSS, `--t` são os segundos desde que entrou e `--k` vai de 0 a 1), `estilo` (CSS), `transicoes` (`{ em, dur, tipo: 'clarao' | 'preto', cor }`).

**Música**: `musica: { eventos: [{ t, som, args }] }` chama as funções de `AudioFX` no instante certo e grava o resultado. `anel` toca a próxima nota da música dos anéis: um anel a cada 0,25 s dá a melodia inteira e a banda entra sozinha; `melodia` com `[0..3]` escolhe qual das quatro. Um acorde dura 1 s: corte as cenas na batida. `warpIn`, `warpOut` e outros servem de efeito.

## Para acrescentar recursos

- Evento novo: uma linha em `EVENTOS`, em `js/diretor.js`. Tempo novo: `CLIMAS`. Percurso novo: uma função em `percursos` que devolve `t => ({ p, fw, up, v })`.
- O que o diretor usa de dentro do jogo vem de `Diretor.jogo`, preenchido em `js/game.js`.
- A nave anda por posição, não pela física. O jogo recebe no máximo 68 u/s de velocidade, porque acima disso acende o fogo da reentrada.
- O Sol é fixo: para noite ou entardecer, escolha outro lugar (`--procurar noite`, ou `sol` no percurso `mundo`).

**Tamanho:** `tamanho` é o do quadro do jogo, `saida` o do MP4 (sem ele, igual a `tamanho`) e `tela` a medida em que os letreiros foram desenhados: com `tela: [1080, 1920]`, os mesmos letreiros servem para 720p, 1080p ou 4K.

**Com placa de vídeo:** use `GPU=1` antes do comando. Numa RTX 3050 (CachyOS, 720×1280, Ultra) o trailer de 30 s saiu em cerca de 8 minutos e meio, com mais de uma cena ao mesmo tempo. Se o Playwright foi instalado dentro do projeto: `PLAYWRIGHT_BROWSERS_PATH=0 GPU=1 node ferramentas/gravar.js ferramentas/roteiros/trailer.js`.

**Como a montagem funciona:** os JPEGs das cenas vão como estão para o `ffmpeg`, e por cima entra a camada dos letreiros, desenhada só nos quadros em que muda alguma coisa. Nada passa pelo disco. Trailer de 15 s (450 quadros, 197 imagens de letreiro) na RTX 3050: 14 s, ou 9 s com `--placa`; antes, 33 s. Por serem desenhados sem ver a cena, os letreiros não aceitam `mix-blend-mode` nem `backdrop-filter`. `tela` e `saida` precisam da mesma proporção. Se o vídeo sair com quadros a menos, a montagem para com erro e o MP4 anterior fica como estava.
