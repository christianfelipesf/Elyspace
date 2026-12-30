# Fotos e trailer: passo a passo simples

Para quem nunca mexeu nisto (pessoa ou agente). **Siga na ordem, copie os comandos como estão e não pule as conferências.** Todos os detalhes e opções: [GRAVAR.md](GRAVAR.md).

## Qual parte eu uso?

| Quero | Vá para |
|---|---|
| uma foto bonita, jogando | [A. Modo foto](#a-modo-foto-dentro-do-jogo) |
| uma foto para conferir um lugar, sem abrir janela | [B. Foto por comando](#b-foto-por-comando) |
| um vídeo ou trailer | [C. Trailer](#c-trailer) |
| trocar as fotos do menu e do README | [D. Fotos do menu](#d-fotos-do-menu) |

## Antes de tudo (uma vez só)

Rode dentro da pasta do projeto (a que tem `index.html`):

```bash
node --version && ffmpeg -version | head -1
npm install && npx playwright install chromium
```

As duas primeiras respostas têm de ser números de versão. Se faltar `node` ou `ffmpeg`, pare e peça para instalar. Se o Playwright já funciona na máquina, pule a segunda linha.

`GPU=1` na frente de um comando usa a placa de vídeo. Sem placa, tire o `GPU=1`: funciona, mas é muito mais lento. Nada disto abre janela.

## A. Modo foto (dentro do jogo)

1. Jogando, aperte **Esc** e escolha **Modo foto**.
2. Arraste o mouse para girar e use a roda para aproximar.
3. **Câmera livre** solta a câmera da nave: **W A S D** anda, **E** sobe, **Q** desce, **Shift** corre.
4. **Desfoque** borra o fundo. **Salvar foto** baixa a imagem. **Voltar** sai.

## B. Foto por comando

```bash
node ferramentas/foto.js abrir ultra
node ferramentas/foto.js foto cid:.5:30:-4 minhafoto
node ferramentas/foto.js fechar
```

- Cria `minhafoto.jpg` na pasta atual. Para guardar em outra, ponha `SAIDA=/caminho/da/pasta` na frente do `abrir`. Não envie essas fotos para o git.
- `cid:.5:30:-4` quer dizer lugar : altura do Sol : giro : inclinação. Lugares: `cid`, `serra`, `mata`, `mar`, `neve`, `capim`, `vale`, `ilha`. Sol: `1` a pino, `.15` fim de tarde, `-.3` noite.
- Várias fotos: um só `abrir`, vários `foto`, um só `fechar`. **Nunca esqueça o `fechar`.**
- Se a resposta disser `INCOMPLETO`, o mundo não acabou de carregar: repita o `foto`.

## C. Trailer

### 1. Copie o modelo

```bash
cp ferramentas/roteiros/simples.js ferramentas/roteiros/meu.js
```

Abra `meu.js`, troque `nome: 'simples'` por `nome: 'meu'` e mude só o que tem `TROQUE`. O `trailer.js` da mesma pasta é um exemplo completo de 30 s: dá para copiar cenas dele.

Três regras:
- `dur` do topo = **soma** dos `dur` das cenas.
- Mudou a duração de uma cena? Acerte também os segundos de `transicoes` (`em`) e `letreiros` (`de`, `ate`).
- O último tempo em `cam`, `olha` e `rola` deve ser igual ao `dur` da cena.

### 2. Precisa de outro lugar da Terra?

```bash
GPU=1 node ferramentas/gravar.js --procurar cidade 5
```

Vale `cidade`, `noite`, `serra` ou `costa`. Cada linha da resposta traz `u` e `rumo`: copie os dois para o `onde` da cena. **Não invente números para `u`**: o mapa muda entre versões e um ponto antigo pode ter virado campo ou lago. No espaço não precisa: basta `mundo: 'Lua'`, `'Marte'`, `'Júpiter'`, `'Saturno'`.

### 3. Prévia (obrigatória)

```bash
GPU=1 node ferramentas/gravar.js ferramentas/roteiros/meu.js --previa
```

Leva 1 a 3 minutos e faz `gravacoes/meu/previa.jpg`, com três fotos de cada cena. **Abra e olhe a imagem.** Só siga se:

- [ ] a nave aparece inteira em todas
- [ ] a cidade tem prédios, a serra tem montanha (o lugar é o que devia ser)
- [ ] a nave não está dentro de morro nem de prédio
- [ ] nenhuma foto está toda preta, branca ou cinza

Não passou? Veja a tabela de problemas, corrija e refaça a prévia. Para testar uma cena só: `--previa --cenas serra`.

### 4. Gravar

```bash
GPU=1 node ferramentas/gravar.js ferramentas/roteiros/meu.js
```

Demora: com placa de vídeo, uns 5 minutos para 15 s de vídeo; sem placa, 15 minutos ou mais. Rode em segundo plano e espere terminar. O vídeo sai em `gravacoes/meu/meu.mp4`. Se parar no meio, rode o mesmo comando: ele continua de onde parou.

### 5. Conferir o vídeo

```bash
ffprobe -v error -show_entries format=duration -of csv=p=0 gravacoes/meu/meu.mp4
ffmpeg -y -v error -i gravacoes/meu/meu.mp4 -vf "fps=2,scale=240:-1,tile=6x5" -frames:v 1 gravacoes/meu/folha.jpg
```

O número tem de ser igual ao `dur` do roteiro. Abra `folha.jpg` (duas fotos por segundo; o resto preto é normal) e confira a ordem das cenas e os letreiros. Só então entregue o vídeo.

### Mudei alguma coisa. O que refaço?

| Mudou | Faça |
|---|---|
| texto, música ou transição | `GPU=1 node ferramentas/gravar.js ferramentas/roteiros/meu.js --so-montar` |
| uma cena | apague **só a pasta dela** (`gravacoes/meu/serra`) e rode o passo 4 |
| a duração de uma cena | o mesmo, e acerte `dur`, `transicoes` e `letreiros` |
| os gráficos do jogo | apague as pastas das cenas em `gravacoes/meu/` e rode o passo 4 |

## D. Fotos do menu

```bash
GPU=1 node ferramentas/capas.js
```

Tira as oito fotos com os gráficos atuais e guarda em `gravacoes/capas/` (uns 5 minutos). **Olhe todas.** Ficou ruim? Refaça só ela: `GPU=1 node ferramentas/capas.js cidade`. As cenas vêm de `roteiros/trailer.js`; o instante e o lado da câmera estão em `FOTOS`, no começo de `capas.js`. A nave fica à direita, porque o texto do menu fica à esquerda.

Aprovadas:

```bash
node ferramentas/capas.js --usar
```

Isso troca `img/menu-*.webp` e `img/capa.jpg`. Não mexa em `img/splash.webp` nem em `img/absocorp.webp`: são o logotipo.

## Problemas comuns

| O que aconteceu | O que fazer |
|---|---|
| `Cannot find module 'playwright'` | `npm install`, dentro da pasta do projeto |
| `Executable doesn't exist` | `npx playwright install chromium` |
| a cidade ou a serra não aparece | o ponto mudou: use `--procurar` e troque `u` e `rumo` |
| prédios lisos, sem detalhe, ou chão borrado | carregou pouco: aumente o `preparo` da cena (75 → 110) |
| a nave atravessa prédio | aumente `alt` (130 ou mais em cidade) |
| a nave sai do quadro | diminua o primeiro número de `cam` (vídeo em pé: entre -6 e 6) |
| erro de `percurso` ou `evento` | o nome está errado; a mensagem lista os que valem |
| trava ou acaba a memória | não use `--paralelo`; feche outros programas pesados; teste com `--nivel medio` |
| mudei a cena e o vídeo saiu igual | faltou apagar a pasta da cena em `gravacoes/meu/` |

## O que não fazer

- Não grave sem olhar a prévia, nem entregue sem olhar `folha.jpg`.
- Não envie `gravacoes/` para o git (já está ignorada).
- Não mude o código do jogo (`js/`) para fazer um vídeo: tudo se resolve no roteiro.
- Não rode duas gravações ao mesmo tempo.
- Não diga que ficou pronto se algum comando deu erro: mostre o erro.
