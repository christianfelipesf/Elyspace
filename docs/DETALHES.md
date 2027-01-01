# Elytra Infinito: detalhes técnicos e de jogo

https://christianfelipesf.github.io/Elyspace/

Jogo 3D de voo planador no navegador (Three.js). Voe baixo sobre a Terra, atravesse anéis para ganhar tempo, ligue a hipervelocidade, visite todos os planetas do Sistema Solar (e o **Sol**) e dispute o placar com **20 pilotos IA**.

Funciona em computador e celular. Não precisa instalar nada além de um servidor estático.

## História de fundo e mapeamento

O jogo é para relaxar e pegar anéis; a história fica só no fundo e está em [HISTORIA.md](../HISTORIA.md). Você é mapeador da **ABSOCORP** (`js/absocorp.js`):

- Terra, Lua e Sol já vêm mapeados. Os outros mundos, estrelas e objetos aparecem com o **nome em cinza**; a cor volta quando são mapeados.
- **Entrar na atmosfera descobre o mundo** (nos que não têm ar, um voo baixo): o nome ganha cor e o radar volta. Até lá, perto dele o **radar não funciona** e **nenhum portal chega nele**: a primeira viagem é pela dobra. Estrelas e objetos distantes são descobertos ficando por perto.
- O mapa fica guardado na partida salva; "Novo jogo" começa do zero.
- Os pilotos rivais são de outras corporações (Orvanta, Kheldra, Numir e Tessero): a cor da nave é a da empresa e as mais próximas aparecem no radar.
- O logo está, discreto, na lateral da nave, e a sede fica no céu da Terra: dá para ir pela dobra ou pelo portal.

## Como rodar

O jogo é só HTML + JS + CSS. O Three.js (r164) está em `vendor/`; nada é baixado de outros sites.

```bash
# dentro da pasta do projeto
python3 -m http.server 8000
# abra http://localhost:8000
```

Abrir o `index.html` direto (`file://`) também funciona, mas ícones e manifest só carregam via servidor. Para publicar, basta enviar a pasta inteira para qualquer hospedagem estática (GitHub Pages, Netlify, etc.).

## Controles

| Ação | Computador | Celular |
|---|---|---|
| Apontar a nave | Mouse (trava o cursor) ou WASD | Arrastar um dedo na tela |
| Foguete / hipervelocidade | `Espaço` (segure 1 s no espaço) | Segurar **▲** |
| Pousar em qualquer lugar; no chão, frear | `Ctrl` ou `G` | manche para baixo |
| Decolar | `Espaço` | **▲** |
| Com a nave parada: ver em volta (360°) | mouse | arrastar |
| Mirar alvo da dobra | `T` | **⌖** |
| Voltar para a pista | `R` | **↺** |
| Primeira pessoa (cabine) | `V` | **👁** |
| Na cabine: olhar em volta | mouse (`B` = para a frente) | arrastar no lado direito |
| Na cabine: pilotar | WASD/setas ou clique esquerdo segurado + mouse | manche no lado esquerdo |
| Som ligado/desligado | `M` | **🔊 / 🔇** |
| Rádio da cabine: liga/desliga | `F` | **📻** (em 1ª pessoa) |
| Rádio: estação anterior / seguinte (segure para varrer o dial) | `Q` / `E` | **◀ ▶** |
| Rádio: automático (estação do mundo mais próximo) | `Z` | **A** |
| Opções | `O` | **⚙** |
| Sair da hipervelocidade | `X` | — |
| Tela cheia | — | **⛶** |

**Controle (gamepad)**, por USB ou Bluetooth: analógico esquerdo guia, o direito olha em volta (cabine ou nave parada), `A`/`RT` foguete, `LT` freia no chão e sai da dobra, `B` pousa (e pinta a nave na sede da ABSOCORP), `X` portal, `Y` troca a vista, `LB` alvo, `RB` piloto automático, direcional rádio (↑ ← →) e foto (↓), `Back` tela limpa, `Start` pausa. Nos menus, `A` confirma e `B` volta. No PlayStation: ✕ ○ □ △ na mesma posição.

No celular um dedo mira e o outro segura o foguete (os toques são independentes). O celular vibra ao passar nos anéis (dá para desligar nas opções). As preferências ficam salvas no aparelho.

### Indicadores visuais (sempre ligados)
Os **indicadores visuais** aparecem sempre, com ou sem som: tremida de câmera em impactos e acertos, pulso colorido no anel ao passar (cor = dificuldade, texto só em PERFEITO raro ou marco de combo), flash vermelho nas bordas ao errar, bater ou quando o tempo está acabando (junto do "tic-tac"), bolinhas da sequência até o próximo boost com barra de combo, anel de carga da hipervelocidade e brilho na borda para o lado em que o vento empurra.

## Como jogar

- Atravesse os anéis em sequência. Cada um dá tempo; anéis seguidos formam **combo**; passar perto do centro dá o bônus **PERFEITO** (+1 ponto, +1,5 s).
- Bater no chão em velocidade custa 3 s. Quando o tempo acaba, você volta para a Terra e zera a contagem.
- Boosts aparecem a cada 5 anéis (ímã, ponto duplo, etc.).
- Com a nave livre no espaço, **segure o foguete por 1 s** para entrar em hipervelocidade. Ela só dura **enquanto você segura**: soltou, a nave freia suave até a velocidade normal (sem o foguete, no espaço a nave volta logo ao cruzeiro). Mire com `T` e chegue perto de um mundo: a nave freia sozinha. Visitar um mundo novo dá bônus (+5; o Sol dá +10).

## Manhas de pilotagem (o jogo não conta)

Ficam em `js/manhas.js`. Nada aparece escrito na tela: é para sentir voando.

**Voo**
1. Efeito solo: rente ao chão ou ao mar a nave ganha velocidade.
2. Um rasante longo guarda energia: subir logo depois dá um impulso.
3. Térmicas: de dia, sobre terra firme, há colunas de ar quente em que subir cansa menos.
4. Na Terra, o vento empurra quem vai com ele e segura quem vai contra.
5. Curva fechada gasta velocidade.
6. Endireitar logo depois de uma curva forte devolve parte dela.
7. Motor descansado: após uns segundos sem foguete, o primeiro empurrão é mais forte.
8. Atrás de um rival o ar já vem aberto (vácuo): dá para pegar embalo.
9. Passar raspando num rival rende +1,5 s (uma vez a cada 20 s).
10. Balançar as asas (esquerda, direita, esquerda, direita) perto de um rival: ele responde.
11. Escapar de um redemoinho ou tornado joga a nave para fora com velocidade.
12. No vácuo, o foguete rende mais perto de um mundo do que longe.
13. A chuva esfria o casco num mergulho rápido.
14. Bater de raspão custa menos tempo do que bater de frente.

**Anéis**

15. A borda perdoa: até 10% para fora do aro ainda vale.
16. Raspar no aro dá um tinido.
17. Anel que fechou no último instante (0,2 s) ainda vale.
18. Combo de 10 ou mais cai pela metade no primeiro erro sem custo, em vez de zerar (uma vez a cada 30 s).
19. Voando direto para o próximo anel, o combo demora mais para expirar.
20. Dois erros seguidos: os próximos anéis nascem maiores, e voltam ao normal conforme você acerta.
21. Três PERFEITOS seguidos: impulso e +2 s.

**Relógio**

22. Folga de 2,5 s ao decolar, sair da dobra ou do portal.
23. Os últimos 3 segundos correm mais devagar.
24. Anel pego com menos de 2 s no relógio dá +2 s.
25. Parada no chão, a nave recupera tempo devagar, até 30 s.

**Dobra e chão**

26. Soltou o foguete sem querer durante a carga? Apertar de novo em 0,7 s continua de onde estava.
27. Até 25 s depois de uma dobra a bolha ainda está quente e a próxima carrega mais rápido.
28. A nave corre mais no asfalto do que na terra.
29. No gelo ela freia mal e escorrega.

## Parar e admirar (o jogo não conta)

Fica em `js/contempla.js`. Começa sozinho com a nave pousada ou solta no espaço, sem foguete e sem piloto automático.

**A tela e a vista**
1. Depois de 7 s os números, nomes e botões somem. Tecla, clique ou toque traz tudo de volta; só olhar em volta, não.
2. Na cabine, o HUD do vidro também se apaga.
3. Sem mexer por 10 s, a vista gira sozinha bem devagar.
4. Encarar um mundo distante por uns segundos aproxima a imagem.

**A nave**

5. Ao parar, ela confere os comandos: ailerons para um lado e para o outro, depois os flaps.
6. O metal estala enquanto esfria, cada vez mais espaçado.
7. Um fio de vapor sobe dos motores.
8. O fundo dos motores continua em brasa e escurece aos poucos.
9. O vento da Terra balança de leve as superfícies soltas.
10. Parada há um tempo, o pisca branco apaga e o farol vermelho pulsa devagar.
11. Em dia bom na Terra a cúpula abre; com chuva ou na partida, fecha.
12. Há um piloto lá dentro: ele se levanta um pouco com a cúpula aberta.
13. Ele vira a cabeça para onde você olha, ou para o pássaro que pousou.
14. Solta no espaço, a nave corrige a posição com um sopro de gás de vez em quando.

**Um gesto**

15. Clique ou toque curto com a nave parada (L3 no controle): ela balança as asas e responde.
16. De novo logo em seguida: ela pisca num ritmo.
17. Insistindo: solta um sopro de vapor.

**Em volta**

18. Pássaros pousam na asa, ciscam, olham em volta e dão pulinhos.
19. Eles fogem se você mexer com a nave ou decolar.
20. De dia, cantos de pássaros; na água, gaivotas.
21. De noite, grilos.
22. De noite, vaga-lumes em volta da nave.
23. Na água, peixes saltam por perto.
24. Estrelas cadentes, mais frequentes para quem está parado olhando.
25. Um satélite cruza o céu e apaga ao entrar na sombra da Terra.
26. Rivais que passam perto balançam as asas para você.

## Miudezas (o jogo não conta)

Fica em `js/miudezas.js`; os itens da cabine, em `js/cabine.js`.

**Caramelo, o cachorro do aeroporto**
1. Mora perto da torre e vem ver quem parou na pista.
2. Senta ao lado da nave, abana o rabo e vira a cabeça.
3. Late quando você cumprimenta.
4. Corre junto na decolagem até não aguentar mais.
5. De noite, deita e dorme.
6. Se você passou quase um dia sem jogar, ele corre em volta da nave de alegria.

**Cinco relíquias escondidas** (só o ouvido acha: um bipe apressa quando você chega perto)

7. Um módulo de pouso na Lua, com bandeira e pegadas.
8. Um jipe-robô em Marte, com o rastro das rodas.
9. Uma sonda antiga em Mercúrio.
10. Um bule de chá em volta da Terra.
11. Uma sonda viajante perto de Netuno.

**A nave**

12. Os pneus deixam marcas; o pouso vertical deixa o chão queimado.
13. Onde há ar as marcas somem. Na Lua, elas ficam até você sair do jogo.
14. Depois da chuva ou da água, ela pinga.
15. Ao passar da velocidade do som (1.224 km/h), estrondo, cone de vapor e anéis de ar (`js/barreira.js`).
16. O escape estala ao soltar o foguete.
17. De noite, um farol acende com o trem baixado e ilumina a pista.
18. A ponta das asas verga nas curvas fortes.

**A cabine**

19. Uma caneta esquecida rola no painel quando a nave vira.
20. Sem peso, ela flutua; na volta, cai com um tique.
21. O pingente também fica solto no espaço.
22. Poeira aparece no facho de Sol.
23. Cada mundo descoberto acende uma luzinha; cada relíquia, uma dourada.

**O céu**

24. A chuva é uma tempestade num lugar só: voe para fora dela e o tempo abre. No deserto não chove.
25. Halo em volta do Sol, em alguns dias, lá no alto.
26. Relâmpagos no lado da noite, vistos de órbita.
27. Pedras batem no lado escuro da Lua e de outros mundos sem ar.
28. Um acorde suave quando o Sol nasce, e outro na primeira vez que você olha a Terra de longe.

**A noite e as datas** (relógio do aparelho; para ver outro dia, `?dia=12-31`)

29. Coruja e sapos.
30. Na hora cheia, o sino toca o número de horas.
31. Chuvas de meteoros nas datas de verdade (Perseidas, Gemínidas e outras).
32. Natal: um trenó cruza o céu e o Caramelo usa gorro.
33. Ano-Novo: fogos.
34. Fogos também quando você para na Terra depois de bater o recorde.

## Ambiente (o jogo não conta)

Fica em `js/ambiente.js`.

**Cenas que contam uma história, sem texto.** São fixas (voltar ao mesmo lugar mostra a mesma cena), raras e não têm colisão.
- Na Terra, siga o cachecol vermelho: avião caído com S.O.S. de pedra, acampamento com duas canecas, bote na praia, boneco de neve, balsa no mar. A última cena é uma casa com a luz acesa em Plutão.
- Também na Terra: cabana, piquenique com pipa, espantalho, telescópio, moinho, homenagem com velas, desenho no capim, varal, castelo de areia, ossada de baleia, iglu, poço, foguete antigo, fóssil e boia de sino.
- Nos outros mundos, o que sobrou das equipes que vieram antes: base, trilha de caixas, perfuratriz, pedras empilhadas, antena, monólitos, duas cadeiras viradas para o Sol e cápsula de fuga.

**O ar.** Pólen de dia, neve que brilha, poeira na cor do mundo; névoa baixa ao amanhecer, ao anoitecer e depois da chuva; balões de dia e lanternas de papel à noite; sons ao longe (trem, navio, cidade, vento, gelo).

**Reações.** O vento move panos, moinho, varal e pipa. Um rasante apaga as velas, atiça a fogueira e acende as luzes da cabana. O telescópio segue a nave, a antena aponta para a Terra e alguém solda no hangar de madrugada.

## Gestos (o jogo não conta)

Fica em `js/gestos.js`. Não acrescenta objetos: só muda como o que já existe se comporta.

**O piloto**
1. Olha para dentro da curva antes da nave.
2. A cabeça pesa quando a curva é forte.
3. Acompanha com o olhar o rival que passa perto.
4. Ao sair da atmosfera, dá uma última olhada para trás.
5. No piloto automático, passeia os olhos pela vista.
6. Responde ao aceno com a cabeça.
7. Parado na chuva, olha para cima.
8. De noite, depois de um tempo parado, cochila e acorda de susto.

**A nave**

9. As asas balançam ao tocar o chão e descansam um pouco caídas.
10. O casco estala ao entrar na sombra de um mundo, ou sair dela.
11. Depois de mais de um minuto parado, o motor tosse na primeira aceleração.
12. As últimas gotas pingam no casco depois da chuva.
13. A vista respira de leve com a nave parada, e se abre no mergulho.

**O mundo**

14. O ar fica limpo depois da chuva: dá para ver mais longe.
15. De manhã e no fim da tarde, a distância fica mais azulada.
16. Bichos se calam com barulho e quando a chuva está chegando.
17. Se houver morro por perto, ele devolve o eco do seu cumprimento.
18. O balão balança quando você passa perto, e o balonista aciona o fogo.

**O Caramelo**

19. Coça a orelha.
20. Espreguiça.
21. Persegue o rabo.
22. Inclina a cabeça, curioso.
23. Uiva de noite, com o vento ou com a sirene.
24. Se sacode depois da chuva.
25. O latido às vezes espanta os pássaros da asa.

**Mais comportamento**

26. Antes de sair do chão, o piloto confere os dois lados.
27. Na descida, ele procura o chão com os olhos.
28. Com o Sol na cara, baixa a cabeça e desvia.
29. O foguete cola o piloto no banco; ao soltar, o corpo vai para a frente.
30. Na curva, o jato do motor de fora fica maior.
31. Rente ao chão e muito rápido, os ailerons tremem.
32. As luzes das asas brilham mais na chuva e à noite.
33. Com menos de 5 s no relógio, o farol vermelho pulsa mais rápido.
34. Motor quente pousando na água chia e solta vapor.
35. Planando em descida sem foguete, a nave assobia.
36. Um respiro na cabine ao entrar no vácuo.
37. Parada no vento forte, a estrutura range; no gelo, o chão estala.
38. O vento acalma no pôr do sol e sopra mais forte logo antes da chuva.
39. As primeiras gotas chegam contadas, uma a uma.
40. A neve abafa os sons.
41. No escuro, os olhos se acostumam e aparecem mais estrelas; o foguete estraga.
42. Um rasante na cidade dispara alarmes de carro.
43. Um rasante no mar recebe uma buzina de navio como resposta.
44. Um rasante na mata provoca uma revoada.
45. Barulho apaga os vaga-lumes por uns segundos.
46. Um acorde que desce quando o Sol se põe.

## Nuances (o jogo não conta)

Fica em `js/nuances.js`. Também não acrescenta objetos: só cor, luz, gesto e som.

**O céu**
1. Hora azul: logo depois do poente, o alto do céu fica azul profundo.
2. Do lado oposto ao poente sobe a sombra da Terra, com uma faixa rosa em cima.
3. Cada dia tem a sua cor de crepúsculo.
4. Depois da chuva, o poente é mais vermelho.
5. Raio verde: com o horizonte limpo, o último ponto do Sol pisca em verde.
6. Em Marte, o poente é azul, como o de verdade.
7. Com a Lua alta e cheia, a noite fica mais clara e as estrelas mais fracas.
8. As cidades deixam o horizonte âmbar e escondem estrelas.
9. No deserto, o horizonte é cor de areia de dia, e de noite aparecem mais estrelas.
10. A tempestade forte deixa o horizonte esverdeado.

**A nave**

11. Os flaps abrem quando ela perde velocidade depressa.
12. Devagar demais no ar, as asas balançam procurando apoio.
13. Onde o ar é rarefeito, a chama falha.
14. Na volta do espaço, o gelo das asas vira vapor.
15. No frio, os motores soltam vapor depois de usados.
16. Ao sair da dobra, as luzes religam uma a uma.
17. A cada dez anéis seguidos, as luzes comemoram.

**O piloto**

18. Procura o próximo anel com os olhos.
19. Lá de cima, olha para o mundo de vez em quando.
20. Abaixa a cabeça num rasante bem rente.
21. Se assusta com o trovão.
22. Aprova com a cabeça a cada dez anéis seguidos.
23. Parado no frio, treme.

**O som**

24. Na cabine, o ouvido tapa quando a pressão muda, e destapa com um estalo.
25. O rival que passa perto deixa um sopro que desce de tom.
26. Cada mundo tem a sua nota ao chegar: quanto maior, mais grave.
27. As dunas cantam no começo da manhã e no fim da tarde.
28. Ondas, voando baixo e devagar sobre o mar ou boiando.
29. Quando a chuva acaba, a tempestade vai embora trovejando ao longe.

### Mais nuances

Ficam em `js/matizes.js`, também sem nenhum objeto.

**O céu**
30. Cada mundo com ar tem a sua cor de crepúsculo: Vênus âmbar, Júpiter pêssego, Saturno dourado, Urano verde-água, Netuno violeta.
31. De noite, uma linha verde fraca brilha acima do horizonte.
32. Relâmpago de calor: em noites secas, uma tempestade distante demais para se ouvir.
33. O Sol fica vermelho perto do horizonte.
34. E fosco no meio da poeira.
35. A manhã é mais pálida que a tarde.
36. No polo o ar é seco e se vê mais longe.
37. No deserto, ao meio-dia, a distância embaça.

**A nave**

38. Depois de uns segundos parada, a primeira chama sai azul.
39. Ao partir, os bicos dão uma volta de teste.
40. As asas pesam em mundos grandes e sobem nos pequenos.
41. Voando na chuva, a água escorre das asas.
42. Parada ao amanhecer, pinga orvalho.

**A vista de fora**

43. O foguete dá um tranco na lente.
44. De perto, no espaço, o mundo parece maior.
45. Voando baixo e devagar, a vista se fecha um pouco.

**O piloto**

46. Pousado em outro mundo, procura a Terra no céu.
47. De noite, olha para a Lua.
48. Confere o relógio quando faltam 6 s.
49. A cabeça pesa em mundos grandes.
50. Dá para ver que ele respira.
51. Pousado ao nascer do Sol, assiste.
52. Na dobra, encosta no banco.

**O som**

53. Cigarras com o Sol a pino.
54. Coro de pássaros no instante em que o Sol nasce.
55. Sapos depois da chuva, à noite.
56. Em Vênus, o casco geme com a pressão.
57. Em Marte, um vento fino e distante.
58. Parado no vazio por um tempo, ouve-se o próprio coração.
59. Debaixo do mar, um canto ao longe.

## Temporal (js/temporal.js)

O que a chuva, o vento e o raio fazem com o que já existe. Nenhum objeto novo.

1. A chuva cai deitada na direção do vento de verdade
2. A mesma rajada que deita a grama deita a chuva
3. A chuva vem em cortinas que andam com o vento
4. Aguaceiro: ela aperta e alivia sozinha
5. Um raio perto faz a chuva apertar por uns segundos
6. Gotas próximas mais fortes; as de longe somem no escuro
7. O raio acende as gotas em prata
8. Vermelho, verde e branco das luzes da nave pintam as gotas que passam perto
9. O horizonte some atrás da chuva
10. Sem estrelas atrás da nuvem de chuva
11. Noite de chuva com céu azul de chumbo
12. O céu clareia do lado em que o raio caiu
13. Raios por todo o horizonte (antes caíam sempre à frente da câmera)
14. O raio ilumina a nave pelo lado certo
15. O raio ilumina o gramado e o relevo pelo lado certo (também no celular)
16. Grama molhada: mais escura, mais pesada e baixa (Ultra)
17. Cada gota dá um tranco na folha que acerta (Ultra)
18. A água na folha brilha quando o vento a vira (Ultra)
19. Anéis de gota nas poças e no asfalto molhado (Ultra)
20. O casco molha aos poucos e seca devagar
21. Casco molhado fica mais escuro e reflete mais
22. Filetes de água escorrem pelos lados e pela deriva
23. Gotas paradas e gotas estourando em cima das asas
24. Névoa fina das gotas quebrando no casco (menos no Desempenho)
25. Bocal quente vira vapor e chia na chuva
26. Parada, a nave balança na suspensão com a rajada
27. As pontas das asas cedem e tremem no vento
28. Ailerons e leme tremem soltos na rajada
29. O piloto vira a cabeça para onde o raio caiu
30. Só o trovão de perto assusta o piloto
31. Trovão perto: rasga, estoura e bate no peito
32. Trovão longe: só um rolar grave e comprido
33. O trovão vem do lado certo, e o eco volta de outros lados
34. O rádio estala na hora do raio, antes do trovão chegar (cabine)
35. Raio no chão bem perto: a cabine range e as telas falham um instante
36. Parada, agora se ouve o vento, subindo com cada rajada
37. O mato chia quando a onda de vento passa
38. A chuva soa diferente na grama, no asfalto e no mar
39. Pingos avulsos no metal da nave
40. A rajada entorta os filetes no vidro da cabine
41. O vidro embaça nas bordas com a chuva e limpa depois

## Paisagens (planetas.js, mundos.js, paisagem.js, space.js, grama.js)

1. Campos floridos na Terra (lilás e amarelo) e em mundos vivos (duas cores sorteadas por mundo)
2. Bosques de outono nas latitudes frias; ipês e jacarandás nas quentes; no Ultra, flores na grama
3. Matas fechadas: onde a floresta é densa, cada árvore ganha companheiras; de vez em quando, uma gigante
4. Terra seca em faixas de minério nas encostas
5. Mundos gerados: montanhas mais altas, torres de pedra (`S.torre`) e vulcões com caldeira (`S.cone`). Lua, Marte e os outros conhecidos têm o MESMO relevo de antes
6. Céu em dois tons nos mundos gerados (`S.hor`), véu rosado acima do poente e luz dourada com Sol baixo
7. A sombra das encostas recebe a luz do céu; a névoa só fecha ao longe
8. Ar fino (Marte, desertos) tem céu de dia, e o alto da montanha não escurece como o espaço

Corrigido: árvores e prédios saíam cobertos de névoa fora do Ultra; em outros sistemas o céu seguia o nosso Sol, não a estrela de lá.

## Campanha: quinze mundos — `js/missoes.js`, `js/cenas.js`
Da pista da Terra ao Abismo, em linha reta: chegar ao mundo, seguir os anéis até a base (coluna de luz) e pousar. Cada mundo muda o jeito de voar: motor falhando (Vênus), contra o tempo (Mercúrio), fuga da erupção (Sol), rasante (Marte e Éris), chuva de asteroides (Ceres), sem instrumentos (Júpiter), planado (Saturno), comandos presos no gelo (Urano), carga frágil (Netuno), precisão (Plutão), sequência (Trappist). Errar tira metade dos anéis da missão, nunca o progresso.
- **Cenas** (`Cenas`): guerra, esquadrilha, nave gigante, meteoros, lua que explode, erupção, naufrágio. Uma por mundo e nem em todos.
- **Anéis até o destino**: a cadeia termina na base (`gerar` devolve false) e não nasce anel depois dela. Entre mundos, os anéis sobem na direção do próximo (`RV`) e viram o `trilho`: anéis parados no espaço, cada vez maiores e mais espaçados, que também servem em dobra. Sem campanha, os anéis são livres.
- **Pouso automático**: só depois do último anel, que fica quase em cima da base (nunca com anel ainda à frente), a 340–600 dela e abaixo de 1000 de altura, a missão assume (`fx.auto`): foguete e comandos ficam presos e a nave pousa. O controle volta quando ela para.
- **Primeira decolagem**: com o primeiro anel à vista, o jogo para e mostra o que seguir (`data-tela="guia"`): uma seta no anel amarelo e os comandos de quem joga por teclado, toque ou controle. Uma vez por partida (`st.guia`).
- **A galáxia muda** (`EVENTOS`; o mundo só acaba depois que o jogador sai dele): Ceres explode, um mundo novo nasce, Éris vira buraco negro, o Sol envelhece, Vega vira supernova. A tela da missão dá a notícia e o mapa muda de verdade.
- **Armas**: só depois do fim da campanha (`armasOk` em `js/game.js`). Quem já terminou uma vez continua com elas se desligar as missões.
- **Ultra**: o jogo abre depois de baixar as texturas; se falhar, dá para tentar de novo ou jogar sem elas.

## Quem vive por aí — `js/povo.js`
Ninguém existe por causa do jogador. Cada mundo tem portos, e cargueiros e ônibus vão de um a outro, descem, esperam e voltam: a posição é função do relógio, com ou sem alguém olhando.
- **Quem mora onde** (`GENTE`): na Terra só naves da Terra (visitante é raro); na Lua e em Marte passa um ou outro; longe do Sol há mais; em outra estrela quase todos são de lá.
- **Sol visto de longe**: o disco tem o tamanho real (2 pontos de tela na Terra), com um ofuscamento em volta que encolhe nos mundos distantes. Um planeta na frente esconde o Sol e deixa o brilho em volta.
- **Planetas vizinhos no céu**: vistos de dentro do ar, aparecem com as próprias faixas e fases, só um pouco lavados pela bruma. Nos desertos sorteados, rocha nua só em encosta e neve só em pico alto.
- **Titã**: única lua com ar; perto do chão o céu é laranja e esconde as estrelas, e some subindo (escala de 5 200 u). As luas são só para sobrevoar: pedir pouso nelas avisa isso.
- **Europa e Io vistas do alto**: regiões de solo em tamanho real e, nas luas de gelo, rachaduras escuras.
- **Tempestades de longe**: na noite, clarões piscam dentro do horizonte de quem olha.
- **Rivais**: ao chegar a um mundo onde o jogador voa baixo, saem da dobra a 900–2 800 u dele.
- **Rodovia**: anel de balizas com quatro faixas acima da Lua, de Júpiter, Urano, Netuno, Plutão e dos mundos de outras estrelas. Passa ao lado da base da missão (470 u para o lado, 340 u acima do morro mais alto do trecho), para quem pousa ver o trânsito inteiro.
- **Corridas e brigas** têm lugar fixo no mundo. A patrulha persegue o contrabandista e só vem até o jogador se ele bater ou destruir um mundo. Ninguém machuca a nave.
- **Quem passa a missão** chega voando e para ao lado da nave na base (`visitar`, `retrato`; nomes e falas em `DONOS`, `js/missoes.js`).
- **A nave de quem passa a missão** (`js/visita.js`): seis cascos próprios (`CASCOS`), com propulsores que giram (para trás em cruzeiro, para a frente ao frear, para baixo ao pairar), motores principais e luzes. O voo tem massa (`VOO`: aceleração, giro, inclinação, altura parada): surge a cerca de 1 km, freia, desce e paira em ~15 s; a tela da missão espera ela parar. Depois sobe na vertical, vira o nariz e parte. O jato levanta poeira, deita a grama e as árvores no Ultra (`Vento.u.uVJ`), ilumina o chão (`Visita.emissores`) e tem som próprio (`AudioFX.visitante`).
- **Conversa pelo rádio** (`js/conversa.js`): o mundo não para, mas a nave do jogador fica presa (`Missoes.fx.presa`) até a missão ser aceita: sem comandos, sem foguete e sem decolagem automática; no ar, ela para e paira. A nave de quem fala chega devagar, chama com bipes (faixa pequena) e a vista vai até ela. Depois abre o painel grande, com as falas aparecendo uma a uma, o mapa e o botão. Tocar no painel adianta a fala; o botão, Enter ou A aceitam. O relógio dos anéis não corre enquanto alguém fala.
- **Todas as outras naves** (`js/frota.js`): trânsito, rodovia, portos, corrida, patrulha, brigas e caças usam os mesmos cascos, com chama, bocais que giram e inclinação tirada do movimento. `Frota.AGIL` diz quanto cada tipo vira e acelera: cargueiro é lento, viatura é ágil, cargueiro não briga nem corre. As naves dos rivais e o cruzador das cenas também foram refeitos (`Visita.rival`, `Visita.cruzador`).
- **Telas da cabine com a nave parada** (`js/monitor.js`): globo, previsão do tempo, tráfego, sistema solar, relevo em 3D, revisão da nave e escuta do rádio, trocando a cada 9 s. Relevo, posições, tráfego e a chuva de agora são reais; a previsão das próximas horas é sorteada. O globo se vira até onde a nave está e para: nada gira sem parar.
- **Torre de controle** (`js/pista.js`): refeita. À noite o Sol, embaixo do chão, não ilumina mais as paredes do aeroporto (`uDia`).
- **A nave do jogador** (`js/heroi.js`): asas, deriva, dutos de ar, nacele, tubeira e dorso são feitos de cortes (`pele` e `corte`), com perfil de asa de verdade. Cada peça é uma malha própria com nome (`ag`, `gDuto`, `gNac`, `gBocal`, `lemeM`), o que facilita trocar uma delas no futuro. O leme se mexe nas curvas dentro do ar. As medidas gerais (envergadura, motores, trem, cabine) não mudaram.
- **Passagem** (`js/passagem.js`): as naves mais próximas têm motor contínuo com efeito Doppler; no ponto mais perto vêm vento, tremida e vibração (no celular e no controle). Viatura em ação tem sirene.
- **Seta**: aponta o próximo anel, só quando ele está fora da tela (sem anéis, a base pelo horizonte). A **mira** da base só aparece a menos de 1,2 km dela, e no espaço a seta segue os anéis do trilho. É posicionada depois da câmera do quadro (`Missoes.sinal`): antes disso tremia.
- **Ajuda da primeira missão**: `licao` em `js/missoes.js`; cada lição some quando a pessoa faz, e não volta depois da primeira entrega.

## Radar do espaço e mira assistida
No espaço tudo é longe e pequeno, então o HUD marca **todos os lugares exploráveis**: Sol ☀, Mercúrio, Vênus, Terra, Lua ☾, Marte, Júpiter, Saturno, Urano, Netuno, os planetas anões Ceres, Plutão e Éris ◌, o cinturão de asteroides e o de Kuiper ⁂, a estação espacial ✚ e os cometas de gelo ☄ (estes dois só perto da Terra).
- Cada marcador mostra **ícone, nome e distância** (em km). Fora da tela vira uma **seta na borda** apontando para onde virar (só os mais próximos, para não poluir).
- Rótulos que se sobrepõem ficam só com o ícone; o mais perto ganha o nome.
- **Mira assistida**: quando o nariz passa perto de um planeta, a nave dá uma **travadinha** (≈1 s, a mira fica mais mansa e puxa para o centro do planeta) e o marcador vira **MIRADO**. Depois segue um ímã leve, para o foguete não passar batido; virar com vontade solta a trava. Segure o foguete e a hipervelocidade leva você direto até ele, freando sozinha na chegada.
- O modo **Clean** esconde o radar.

## Anéis alinhados ao caminho
Cada anel vira a normal para acompanhar o caminho da cadeia (média da direção de chegada e de saída, com uma pequena variação). Em curvas, ondas e loops os anéis ficam inclinados, virados para o lado ou para cima, como túneis. Entrar muito torto fecha um pouco a abertura efetiva.

## Errou o anel? Não precisa voltar

- Se você **passa do anel fora do raio**, cruza um anel **fechado**, o anel **se apaga** ou ele fica para trás (curva larga, meia-volta), todos os anéis são apagados **em sequência** e **um anel novo** nasce logo à frente, na sua linha de voo (um pouco maior e sem as pegadinhas do mundo, só com a cor da dificuldade).
- Anel **fechado** (os que piscam, no Sol) continua sólido na cor do anel, fácil de ver; o HUD avisa ✖ FECHADO.
- Ao passar por esse anel, a **cadeia inteira é gerada em sequência** à frente. Errar só custa o combo (e 2 s nos casos de anel fechado ou apagado).
- Os anéis só existem na **zona de anéis** de cada mundo. No espaço aberto e na hiperviagem eles somem (em sequência) e nada é gerado, então explorar não cria anéis soltos. Ao entrar na zona de um mundo, um anel novo aparece à frente.

## Escala do espaço

- **Escala real**: 1 m = 1,5 u. A Terra tem 6371 km de raio (9 556 500 u) e o Sol, 109 Terras. São reais as distâncias do Sol, de Mercúrio, de Vênus e da Lua; de Marte para fora as órbitas seguem encurtadas. Números das seções abaixo que falem de Terra com 4800 ou 14 400 u são da escala antiga.
- **Chão em blocos** (`js/mundos.js`, `js/planetas.js`): cada mundo é um cubo dividido em quadrados (quadtree). Os blocos nascem num processo à parte, mais finos quanto mais perto da câmera; a colisão usa a malha mais fina. De longe a cor sai da altura sem as cristas (`aC.y`), para um bloco fino e um grosso terem a mesma cor.
- **Âncora** (`js/ancora.js`): a placa de vídeo só tem 7 algarismos. Tudo o que é desenhado perto do chão é medido de um ponto vizinho da câmera, nunca do centro do mundo.
- **Raio de jogo** (`RJ`, em `js/config.js`): os limites de altitude (sair do ar, dobra, órbita) continuam os de quando a Terra tinha 14 400 u; assim, subir ao espaço leva os mesmos segundos.
- **Sair e voltar da Terra**: a velocidade cresce com a altura (`longe` em `js/game.js`), então o chão se afasta sempre no mesmo ritmo: ~30 s no ar e mais ~17 s até ver o globo inteiro. Na volta é o contrário. O ar da Terra ficou mais alto (`H` em `planetas.js`).
- **Cidades** (`js/mundos.js`, `js/paisagem.js`): manchas de alguns km, com quarteirões de 46 u, casas de telhado e prédios de até ~110 u em todos os níveis; fora dos aeroportos e das bases. À noite as janelas e os postes acendem.
- **Prédios são sólidos** (`Paisagem.bater`): a nave bate, perde velocidade e 3 s, e desliza pela parede; no telhado, passa por cima. Só com o jogador no comando. Os anéis nascem sempre acima do prédio mais alto do lugar (`predioMax`, em `game.js`).
- **Noite vista do alto** (`povo` e `avn` em `planetas.js`): de perto, ruas e avenidas; de longe, vilas, metrópoles e estradas. São pontos fixos no globo, em tamanhos que se revezam conforme o pixel cresce.
- **Horizonte**: além das nuvens em volta da nave, a camada segue pintada no chão até o fim (`cumul`), com sombra. O ar clareia o chão distante e uma faixa azul cobre a linha do horizonte (`uLi`, em `space.js`). Torres de nuvem recortam a linha ao longe (`uBn`), e a bruma do chão usa a mesma cor dessa faixa.
- **Nuvens do Médio e do Desempenho**: cartões com a nuvem pronta (`nuvsprite.js`), com um desenho de lado e outro visto de cima. Todas fazem sombra no chão: um mapa de 256×256 em volta da nave (`sombrear`, em `planetas.js`), refeito só quando elas mudam.
- **Tempo de cada lugar** (`js/meteo.js`): regiões limpas, nubladas, de chuva e de ventania, com ~18 mil u, que andam devagar e não seguem a nave. A nuvem já nasce escura onde chove. No deserto quase não chove. Um furacão por vez fica sobre o mar, a 35–70 mil u de onde se voa (`js/furacao.js`).
- **Nuvens**: no desempenho são cartões grandes com cúmulos esculpidos ao abrir o jogo (`js/nuvsprite.js`); no ultra, volumétricas com base reta, torres e bolhas, de 300 a 1050 u (`js/nuvens.js`).
- **Outros mundos do alto** (`planetas.js`): as nuvens, a faixa azul do horizonte e as luzes de cidade são só da Terra (`uK<.5`). Gigantes gasosos têm `banco()` e mundos rochosos têm `buraco()` (crateras, `uCra`): os dois trocam de tamanho conforme o pixel cresce, então há detalhe de 200 u até o globo inteiro sem objeto novo na cena. `uSec`: mundo sem líquido nunca pinta água nem praia.
- **Céu dos outros mundos**: a altura do céu é em u (`hC` em `game.js`, até 4200), a bruma não escurece com a altura e apaga à noite (`claro` em `sensacoes.js`).
- **Distâncias em u, não em % do raio**: com mundos de milhões de u, "2% do raio" são dezenas de km. Base da missão, órbita automática (`orbita.js`), rodovia, relíquias (`miudezas.js`) e túnel usam medidas em u ou o raio de jogo.
- **Perto da partida**: estação, satélites, sede, bases de missão e trânsito de naves ficam na região do jogador; espalhados pelo globo inteiro, ninguém os encontraria.
- Partidas antigas são convertidas ao abrir: mesma altitude; quem estava parado na Terra volta no aeroporto mais próximo.

O espaço é um modelo jogável **heliocêntrico**, com proporções coerentes:

- **Os planetas orbitam o Sol.** A Terra fica parada no centro do jogo (a órbita dela levaria um ano para se notar) e a Lua gira em volta dela na distância real (60 raios terrestres).
- **O Sol do tamanho real no céu**: ele fica a 215 raios solares da Terra, então visto daqui tem 0,53°, o mesmo tamanho da Lua.
- **Tamanhos reais entre si**: diâmetros de planetas, luas e planetas-anões na proporção real (Terra = 6371 km). O Sol tem 109 raios terrestres, como o de verdade.
- **Distâncias**: Mercúrio, Vênus e Terra nas UA reais; de Marte para fora as órbitas são comprimidas (na ordem real) para dar para viajar. A hipervelocidade chega a ~100 bilhões de u/s longe de tudo e freia sozinha perto dos mundos: a viagem até qualquer planeta leva poucos segundos.
- **Dia e noite** são a rotação da Terra: perto dela, o céu inteiro (Sol, planetas) gira em volta do eixo da Terra. Ao sair da atmosfera (acima de ~1 300 m) o giro para e tudo fica parado nas suas órbitas: os ícones dos planetas não escorregam mais no HUD.
- **Supercruzeiro**: propulsor preso e nariz firme, longe do chão, levam a nave a ~660–700 u/s. Subindo entra em 1 s; no plano, em 2,5 s e só sem anel recente. Os anéis somem e o relógio para enquanto dura.
- **Nuvens e horizonte**: as nuvens somem na bruma antes de mergulhar na linha do horizonte; quanto mais alto, mais longe se vê. No médio e no desempenho há um conjunto perto da câmera e outro, de nuvens grandes, para ver do espaço.
- **Cinturões** de asteroides e de Kuiper são enormes e quase vazios, como os reais: de longe aparecem como uma faixa de poeira; ao entrar neles, as rochas próximas aparecem em volta da nave (com colisão).
- **Escala humana** para naves e estações: a estação espacial tem ~46 u (como a ISS frente a uma nave pequena) e os satélites ~8 u.

O que há no espaço:

| Grupo | Elementos |
|---|---|
| Planetas | Mercúrio, Vênus, Terra, Marte, Júpiter, Saturno, Urano (deitado, com anéis verticais), Netuno |
| Planetas-anões | Ceres (no cinturão), Plutão e Éris (no cinturão de Kuiper) — todos visitáveis |
| Luas | Lua, Fobos, Deimos, Io, Europa, Ganimedes, Calisto, Reia, Titã, Titânia, Oberon, Tritão, Caronte, Disnomia |
| Anéis | Saturno (com a divisão de Cassini) e anéis tênues de Júpiter, Urano e Netuno |
| Pequenos corpos | Cinturão de asteroides entre Marte e Júpiter e cinturão de Kuiper de blocos de gelo (ambos com colisão), **cometas de gelo** (núcleo gelado, cauda azul de íons e cauda curva de poeira, mais longas perto do Sol) e **meteoros** (estrelas cadentes na Terra à noite, pedrinhas riscando o espaço) |
| Em órbita da Terra | Estação espacial, telescópio espacial e 22 satélites em órbitas inclinadas (baixas e altas) |
| Longe | Outros sistemas estelares visitáveis, nebulosas, pulsar, buracos negros e galáxias ao fundo |

## Dificuldades e mecânicas por planeta

A cor do anel indica a dificuldade. Cada mundo tem seu próprio jeito de pegar o anel.

O Elytra é um jogo para relaxar: os mundos conhecidos são **normais**, e só o Sol é difícil. **Nenhum anel se mexe.** O **próximo anel é sempre amarelo**, em qualquer mundo; as cores abaixo valem para os que vêm depois dele.

| Cor | Dificuldade | Mundo | Anéis |
|---|---|---|---|
| ciano | Normal | Sistema Solar | Grandes e fixos, sem pegadinhas. A Lua tem baixa gravidade e anéis em ondas. |
| laranja | Difícil | **Sol** | Calor extremo (o relógio corre mais rápido), vento solar, anéis menores que piscam e somem em 22 s. 3 pontos por anel. |

**Mundos invocados** (Semente): cada um sorteia a própria dificuldade, que não muda mais. Quanto mais difícil, menores e mais espaçados os anéis e mais fechadas as curvas.

| Cor | Dificuldade | Pontos | Pegadinhas (sorteadas entre: inclinados, grande e pequeno, apagam se demorar, abrem e fecham) |
|---|---|---|---|
| ciano | Normal | 1 | nenhuma |
| laranja | Difícil | 3 | uma (nunca abre e fecha) |
| vermelho | Muito difícil | 4 | duas |
| roxo | Extremo | 6 | três |

## Pilotos IA

Até 20 bots (menos no celular), com habilidade e ousadia diferentes:

- Escolhem o próximo mundo pelo retorno esperado (pontos x chance, menos concorrência e distância).
- **Aprendem**: começam com um palpite otimista ou pessimista sobre cada mundo e corrigem a cada anel que acertam ou erram.
- Viajam em hipervelocidade com rastro de luz, desviando de planetas, e coletam anéis com a dificuldade e a mecânica do mundo.
- De vez em quando fazem uma **viagem por curiosidade**: vão olhar um mundo (às vezes o Sol, sempre em altitude segura), sem coletar nada, e depois seguem viagem.
- O canto inferior esquerdo mostra um feed de eventos e o placar mostra onde cada um está.

## Visual

- Dia/noite com o Sol de verdade em órbita; o lado escuro tem luz de céu, atmosfera e luzes de cidade.
- Nuvens volumétricas: aglomerados de puffs que são esferas de verdade (ruído e luz em coordenadas do mundo), então não piscam ao girar a câmera; com crepúsculo e noite.
- Rastros: uma fita em cada ponta de asa, amostrada em passos de tempo fixos (com interpolação entre quadros), plana no plano das asas e desenhada em coordenadas locais: não treme, não torce e some ao passar rente à câmera.
- Terra: malha suave (sem facetas) mais fina no PC, cordilheiras com picos secundários, biomas por latitude e umidade (floresta tropical, temperada, taiga, tundra, savana, deserto), rocha nas encostas íngremes, neve nos picos, água rasa turquesa, reflexo do céu no mar e relevo fino de perto. A colisão usa exatamente a superfície desenhada.
- Paisagem (`js/paisagem.js`): pinheiros, árvores de copa larga, rochas e **prédios** instanciados só perto da nave (4 chamadas de desenho), em posições fixas no planeta. A árvore pega a cor do bioma do chão e usa a mesma luz e a mesma bruma do terreno; não nasce em mar, praia, rio, lago, encosta de pedra, neve nem cidade.
- Cidades: manchas em terra baixa (um campo calculado junto com o relevo) com ruas desenhadas no chão e prédios com janelas; à noite metade das janelas acende e as ruas brilham. De longe viram as luzes de cidade do lado escuro.
- Rios, lagos e costas sem "quadrados de água": todos os campos do relevo são contínuos (antes o rio e o lago ligavam de repente e a interpolação da malha desenhava linhas retas), e a margem ganha um contorno irregular no shader.
- Planetas e o Sol sem tremida: longe da origem (Marte fica a ~20 milhões de u) a posição em float32 errava 1–2 u por quadro; agora o shader calcula tudo relativo à câmera (o deslocamento vem do JS em precisão dupla).
- Planetas rochosos (Lua, Mercúrio, Marte, Ceres, Plutão, Éris): crateras em várias escalas com sombra, manchas de albedo; Marte tem vales, regiões escuras e calotas. Gigantes gasosos: faixas com turbulência, redemoinhos e tempestades. Luz suave (sem faixas de desenho animado) e mais oitavas de detalhe conforme você chega perto.
- Escala: Sol, planetas, luas e planetas-anões estão no tamanho **real** também em relação à nave (ver "Escala do espaço").
- Primeira pessoa opcional (`V` / 👁).
- Clima (chuva, relâmpagos), atmosferas, estrelas e nebulosas.

## Desempenho

A resolução é fixa: 100% no PC, o máximo do nível no celular. Quem quiser liga a **resolução dinâmica** nas configurações (0,5 a 1,75 do pixel do aparelho). O jogo reduz as nuvens quando está pesado. Dicas:

- No celular o antialiasing fica desligado e as nuvens usam menos puffs.
- Em máquinas fracas, reduza `NC` e `MAXI` em `nuvens3D` (`js/planetas.js`), `GW` (malha da Terra) e `RAIO`/`MAXI` em `js/paisagem.js`.
- No celular a malha da Terra, o detalhe dos shaders (oitavas) e a área com árvores são menores.
- As nuvens somem do desenho longe da Terra, e puffs além da névoa nem são rasterizados.

## Estrutura

```
index.html            página, HUD e menu
manifest.webmanifest  nome e ícones (instalar na tela inicial)
icons/                favicon, ícone do app (PNG/SVG) e ícone maskable
css/style.css
js/config.js          constantes (raio da Terra, tamanho dos anéis...)
js/utils.js           utilidades e geração do mundo
js/scene.js           renderer, câmera, luzes, resize
js/planetas.js        shaders de planetas, atmosfera, nuvens, física por mundo
js/terrain.js         avatar do jogador
js/space.js           Sol, Lua, estrelas, céu e ciclo dia/noite
js/paisagem.js        árvores e rochas perto da nave (instanciadas)
js/cosmos.js          planetas, sistemas, destinos da dobra
js/rings.js           anéis: perfis de dificuldade e mecânicas por mundo
js/bots.js            pilotos IA
js/feedback.js       indicadores visuais (sempre ligados)
js/boosts.js, weather.js, particles.js, audio.js
js/game.js            laço principal, física, HUD, controles
```

## Ajustes rápidos

- Dificuldade e mecânica de cada mundo: objeto `PERF` em `js/rings.js` (`esc` tamanho, `incl`, `varia`, `pisca`, `vida`, `vento`); mundos invocados: `NIVEIS`, no mesmo arquivo.
- Habilidade e ousadia dos bots: lista `DEF` em `js/bots.js`.
- Tamanho e distância do Sol: `RSOL` e `DSOL` em `js/space.js`.
- Brilho da noite: o termo `night` no shader de planetas em `js/planetas.js`.

## Créditos

Feito com [Three.js](https://threejs.org/) r164 (licença MIT). Texturas do Ultra: [Poly Haven](https://polyhaven.com) (CC0). O resto é gerado por código.

## Idiomas

Português, inglês e espanhol (`js/idioma.js`). O jogo começa no idioma do aparelho e a escolha fica no menu principal (`?lang=en` na URL também vale). O código é escrito em português; o módulo traduz o texto na hora em que ele vai para a tela. Texto novo: acrescente uma linha `português|inglês|espanhol` na tabela.

## Cockpit de jato (1ª pessoa) — `js/cabine.js`
Tecla **V** alterna a visão. A cabine é desenhada numa cena própria por cima do mundo:
- **Mesma nave nas duas vistas**: o olho fica no lugar da canopy e o nariz, as asas, as luzes e as chamas que se veem lá fora são os do próprio modelo (`js/heroi.js`), em escala 1:1. Apertar V faz a câmera voar para dentro da cabine (e de volta), sem perder o rumo.
- **3ª pessoa = arcade** (placar, ranking, setas na tela) · **1ª pessoa = simulação** (tudo vem do painel, do HUD e do rádio; o relógio só aparece solto quando a cabeça está virada).
- **A câmera é a cabeça do piloto**, não a nave. No PC: mouse olha em volta; WASD/setas ou **clique esquerdo segurado + mouse** pilotam; `B` ou botão do meio olha para a frente. No celular: o lado esquerdo é um **manche** que nasce onde o dedo encosta (quanto mais longe do centro, mais rápido vira); o lado direito olha em volta e, ao soltar, a cabeça volta sozinha.
- **Tremor realista**: cabine e bico são uma peça só; turbulência, solavancos, arrancada e curva balançam a **cabeça do piloto** (um peso preso por mola, `Cabine.cabeca`), e as duas câmeras usam o mesmo desvio.
- **Painel 3D**: capa, telas, mostradores, globo holográfico, rádio com botões que giram, consoles laterais, assento, arcos e retrovisor, com sombra do Sol fora do modo leve.
- **Telas**: NAV (radar relativo ao nariz com alvo e próximos anéis), VOO (velocidade, altitude, razão de subida, temperatura do casco, força G) e SIS (anéis, relógio, rádio), mais luzes de alerta.
- **Manche e manete** se mexem com os comandos (inclusive os do piloto automático) e o propulsor.
- **Celular em pé**: o campo de visão abre para caber o HUD e as telas.
- **HUD**: horizonte e escada de arfagem (perto de um mundo), retículo, velocidade, altitude e avisos (PUXE ↑, reentrada).
- **Vidro reativo**: gotas que escorrem (para baixo devagar, para cima e para os lados em velocidade), flocos de neve que derretem, gelo nas bordas, plasma e brilho laranja na reentrada (com tremor, luz laranja na cabine e interferência nas telas), calor do Sol, reflexo do Sol com arranhões, relâmpago e riscos de luz na dobra.

## Sensação de cada mundo — `js/sensacoes.js`
Cada mundo tem a sua "assinatura", feita com números e poucas partículas (riscos numa caixa em volta da câmera; metade no celular):
- **Sol**: tela alaranjada, HUD falhando, chiado no rádio. No ULTRA, o ar treme de calor (distorção na passada do brilho).
- **Mercúrio**: sem ar e com virada brusca. No lado do Sol o casco esquenta; no lado da noite o vidro congela.
- **Vênus**: névoa amarela grossa, nave pesada (o comando responde menos), chuva ácida amarelada e relâmpagos que saem das nuvens.
- **Lua, Ceres, Mercúrio, Plutão e Éris** (sem ar): voando rente, a nave levanta poeira que sobe devagar e cai.
- **Marte**: tempestade de poeira laranja de lado, redemoinhos de poeira andando no chão, névoa avermelhada, controle mais solto.
- **Júpiter**: a nave "afunda" na gravidade pesada, turbulência maior, relâmpagos enormes e chiado de radiação no rádio.
- **Saturno**: vento lateral fortíssimo empurrando a nave, cristais de gelo e a sombra dos anéis escurecendo a tela quando o disco tapa o Sol.
- **Urano**: névoa azul-esverdeada, quase sem turbulência, gelo se formando devagar no vidro.
- **Netuno**: o vento mais forte, com rajadas repentinas que sacodem e empurram.
- **Plutão e Éris**: neve de nitrogênio caindo lenta, gelo no vidro e gelo trincando no som.
- **Cinturões (asteroides e Kuiper)**: pedrinhas batendo no casco ("tic") com pequenos solavancos.
A intensidade segue o ar RELATIVO de cada mundo (some ao subir) e tudo desliga na dobra.

## Reflexos e materiais PBR — `js/reflexo.js`
- **Reflexo de acordo com o lugar**: no modo normal, o metal troca entre 4 ambientes prontos (céu da Terra, espaço, mundo quente, mundo gelado), sem custo por quadro. No ULTRA, uma câmera cúbica de 256 px fotografa em volta da nave, uma face por quadro (o cubo completo a cada 6 quadros, sem engasgo), e o metal reflete o planeta, o Sol, as nuvens e o preto do espaço. Na dobra o último reflexo fica congelado.
- **Casco com detalhe**: do mesmo desenho dos painéis saem um mapa de rugosidade (chapas lisas, juntas e rebites foscos, marcas de uso) e um relevo leve (juntas afundadas, rebites saltados), e o reflexo "quebra" nos painéis.
- **Asa, deriva e naceles com chapa**: cada uma tem a própria textura desenhada em código, em cor, rugosidade e relevo. A asa é LISA, sem grade: só o bordo de ataque gasto, a linha fina da dobradiça do aileron/flap e uma fileira discreta de rebites na raiz. A deriva tem juntas, rebites e a dobradiça do leme. As naceles têm anéis de junção com rebites e juntas longitudinais. A borda da asa é fosca, para não virar espelho.
- **Bots**: material com luz do Sol e reflexo (antes era cor chapada), com um leve brilho próprio para a cor continuar legível à noite.
- **Estação e satélites**: treliça de metal, painéis solares com reflexo forte e folha dourada nos satélites.
- **Cabine (PC)**: manche, manete e molduras em PBR; quanto mais "brilhante" a peça, mais lisa e metálica. No celular continua leve.

### Inspetor de materiais (`materiais.html`, `js/inspetor.js`)
- Bancada sem mundo: os materiais de verdade do jogo em esferas, com o mesmo reflexo, luz e pós-processamento. Abre pelo menu Testes (Configurações → Testes) ou direto no navegador (`?q=ultra|medio|desempenho`). Começa só com metais e tintas; nave, fotos do chão e peças (carro, prédio, navio…) entram ao clicar no grupo.
- Dá para mover o Sol, trocar o fundo (céu, estúdio, espaço, branco), ver só o reflexo ou só a luz, e mexer na aspereza, metal, verniz, reflexo e relevo de cada amostra.
- **Procurar defeitos** mede cada material sozinho: número inválido, luz negativa, preto ou estourado de dia, brilho no escuro sem ser lâmpada, mais luz devolvida do que recebida, marca de alfa que `traco.js` não conhece.
- Na linha de comando: `node ferramentas/foto.js materiais [ultra] [metais,regua,nave,fotos,pecas:carro]`. Uns 20 s, sem abrir o jogo.
- Achados da primeira passada: a borda suavizada de metal e vidro caía na faixa de alfa da água e ganhava um contorno pontilhado (`traco.js`); a tinta branca passava do ponto ao Sol (`TIPOS.branco`); a luz rebatida por coisa colorida acendia o chão como néon (`traco.js`, `gi`); no Desempenho, carro e ônibus tinham cor negativa (`paisagem.js`, `LUZ`).

## WebGPU (em teste) — `js/webgpu.js`, `js/glwgsl.js`

- **Desenho gravado (chão na v401, paisagem na v402):** o comando de desenhar cada pedaço é gravado uma vez na placa (*render bundle*) e repetido em todo quadro; só posição e luz vão de novo (`gravado` e `acelera` em `js/webgpu.js`). Vale para objetos com `userData.chao` ou `userData.muda`. O primeiro de cada material no quadro passa pelo caminho comum; transparentes também. `PlacaGpu.acelera.nao=true` desliga. Com a camada mais leve, o processador gasta 4,0 ms por quadro em vez de 4,3 (v401) e 4,7 (v400) — cidade, celular simulado, medido aos pares. A nave ficou de fora: cada peça tem material próprio e não há o que repetir.
- **A placa escolhe o que desenhar (v402):** um cálculo tira as peças fora da tela, longe demais ou escondidas (compara com a profundidade do quadro anterior, reduzida) e o desenho sai com a quantidade que sobrou (`corta`, `escolhe`, `tufos`). Prédios e árvores: de 60 mil triângulos para 7 a 11 mil. Grama e pedras usam `userData.tufos`. Para comparar: `gl.semCorte=true`, `gl.semOculto=true`; `await gl.passaram(o.userData.corte)` conta as que ficaram.
- **Preparo em segundo plano (v402):** peças repetidas, partículas e sprites vistos pela primeira vez esperam o desenho ficar pronto, em vez de travar o quadro. Céu, chão e nave nunca esperam. `gl.semEspera=true` desliga (as fotos usam).
- **Meia precisão (v402):** variável local `mediump` no GLSL vira `f16` onde a placa aceita `shader-f16`; hoje são as cores do chão (`MP` em `planetas.js`). `?f16=0` desliga; `?f16=2` arredonda igual sem precisar da placa, para ver a imagem. O teste de FPS grava `meiaPrecisao`.
- **Desfoque por conta direta (v402):** brilho e sombra de contato são borrados por compute (`borrar`): 2 passadas em vez de 4 no brilho. Igual ao comum, com no máximo 4 níveis de 255 de diferença. `gl.semConta=true` desliga.
- Chuva, neve e o vento da grama já eram calculados inteiros na placa, nos dois motores.
- Liga em Configurações → Gráficos → **Usar WebGPU** (só aparece em navegador que tem) ou com `?gpu=1`; `?gpu=0` força o WebGL 2, que continua sendo o padrão.
- Um código só: o three.js recebe um contexto com as mesmas funções do WebGL 2, mas que desenha por WebGPU (`webgpu.js`). Os shaders continuam em GLSL e são traduzidos para WGSL ao abrir (`glwgsl.js`; cerca de 150 programas em meio segundo).
- Se a página não chegar a 3 s de desenho (`elyGpuBoot`) ou se a placa cair no meio do voo, o jogo volta sozinho para o WebGL 2; no segundo caso guarda o voo antes.
- A placa aceita 8 listas de vértices por objeto; quando passa disso, um cálculo na própria placa (compute) junta as listas numa só.
- `gl.info()` conta passes e falhas; `gl.cronometro(true)` + `await gl.tempos()` dão o tempo da placa por passe, e `cronometro(2)` por desenho. `PlacaGpu.falhas` guarda os erros.
- Fotos por linha de comando: `GPU=1` antes de `node ferramentas/foto.js abrir`. Sem placa de vídeo, o Ultra em WebGPU fica várias vezes mais lento que o WebGL: o processador percorre também os trechos de shader que seriam pulados. Isso não diz nada sobre o FPS numa placa de verdade.
- "Procurar defeitos" do inspetor lê a placa na hora, então só funciona no WebGL 2.

## Gráficos ULTRA (PC forte) — `js/scene.js`, `js/brilho.js`
Liga sozinho em PC com 8+ núcleos, WebGL2 e placa de vídeo que não seja de software ou integrada básica. Para forçar, use `?q=ultra` no endereço; para desligar, `?q=normal`.
- **Resolução**: até 2× (supersampling mesmo numa tela comum). A resolução adaptativa continua descendo se o quadro passar de 24 ms. No PC ela sobe em passos de 0,25 enquanto o jogo estiver na taxa da tela (60 Hz incluído) e volta atrás se o passo custar FPS.
- **Path tracing** (`js/traco.js`): raios que andam pela profundidade da imagem. Sombra do Sol, luz indireta com até 3 rebates (acumulada entre quadros) e reflexo na água. Só enxerga o que está na tela; o navegador não dá acesso ao RTX. Botão na pausa; em automático, desliga se o quadro passar de 21 ms por 2,5 s.
- **Mapa de sombra** (`js/sombra.js`): árvores, prédios, pedras, bases e naves perto da câmera são desenhados do ponto de vista do Sol, só a profundidade. A sombra continua quando eles saem da tela. Para um objeto fazer sombra: `o.layers.enable(4)`. Se o quadro pesar, é o primeiro a desligar.
- **Sombra de contato** (`js/traco.js`): raio curto em resolução cheia até 90 de distância; rodas e pedras encostam no chão.
- **Estabilização no tempo** (`js/traco.js`, `mTempo`): mistura o quadro com os anteriores e tira o cintilar de folhas, fios e bordas. A câmera não é sacudida, e a cor antiga nunca sai do que os vizinhos mostram agora. Fica de fora na dobra e na foto.
- **Chão molhado** (`Planetas.uMol`, `Planetas.molhar(material)`): na chuva o chão, a pista e as bases escurecem, juntam poças e refletem; secam em ~30 s.
- **Cáusticas** na água rasa, **gelo com luz por dentro** contra o Sol e **relevo com profundidade** nas fotos do chão até ~95 de distância (`gPx` em `js/pbr.js`).
- **Câmera realista** (`js/brilho.js`): exposição que se adapta à luz, curva e cores de filme, rastro de movimento (a nave fica nítida), grão, cantos levemente escuros e lente mais fechada. Botão na pausa.
- **Astros** (`js/astros.js`): Sol, estrelas de outros sistemas, buraco negro, quasar, pulsar e anã branca iluminam a nave e ofuscam a câmera, cada um com sua cor e força.
- **Emissão de luz** (`js/emissao.js`): jato, plasma, luzes de navegação, pilotos e anéis iluminam chão, prédios, árvores e a própria nave; o Sol ilumina conforme a distância e o clarão some atrás de prédio, morro ou nave.
- **Guardadas no navegador** (Cache API, `ely-pbr-1` em `js/pbr-worker.js`): baixam uma vez só; ao trocar uma imagem, suba o número. Vigia e brilho só medem o FPS depois de 4 s de voo: o menu desenha a 4 FPS de propósito e desligava os efeitos.
- **Materiais fotográficos** (`js/pbr.js`, `img/pbr`): 16 materiais PBR feitos de fotos reais (cor, altura e relevo) no chão da Terra e dos mundos rochosos, nas pedras, ruas, prédios e troncos. Fotos de [Poly Haven](https://polyhaven.com), licença CC0. São 11 MB, baixados só no ultra, com o progresso na tela.
- **Aspereza e oclusão por foto** (`img/pbr/NNr.webp`): cada um dos 16 materiais tem também uma foto de quanto a superfície espalha a luz e outra de quanto as frestas ficam escuras, no mesmo arquivo (em cima e embaixo, 0,5 = neutro). Só no ultra.
- **Desgaste** (`paisagem.js`, bloco MATERIAL): chapa ondulada com ferrugem e escorridos em galpões, hangares, silos e caixas-d'água; manchas nas paredes. É conta no shader, sem imagem.
- **Verniz** (`heroi.js`, `verniz`): a nave ganhou uma camada lisa por cima da tinta e um mapa de normais feito do próprio desenho do casco. Força por acabamento na tabela `VERNIZ`; fosco, camuflado e magma não têm. Sujeira tampa o verniz, chuva cria um. Nos carros é a mesma ideia, no shader deles.
- **Reflexo do ambiente em HDR** (`reflexo.js`): o cubo guarda valores acima de 1, então Sol e lâmpadas refletem mais fortes que o céu. `pontos()` corrige o tamanho dos pontos de luz nas imagens pequenas (cubo e espelho).
- **Reflexo plano** (`js/espelho.js`): uma segunda câmera, espelhada embaixo da água ou da pista molhada, mostra o que está fora da tela. Some entre 120 e 260 u de altura, tem opção no menu e sai sozinho se o quadro pesar 2 s.
- **Luz no ar** (`js/luzar.js`): faróis da costa, holofotes, faróis de carro e de pouso viram cones de luz com volume, à noite, em 1/4 da tela; postes perto ganham halo. Com chuva ou neve o ar segura até 2,6 vezes mais luz. Quem entrega as luzes: `fachosPerto` em paisagem, mar e veiculos.
- **Cor por mundo e hora** (`brilho.js`, `TONS`): um tom para as sombras e outro para as luzes. Aurora mais quente, noite mais fria, chuva menos saturada, mundos quentes e frios com o seu. Nada muda mais de 7%.
- **O que brilha**: o halo pega o que passa de 1 ou é colorido e forte (lâmpada, motor, néon), não mais parede branca ao Sol.
- **Cidades** (`js/planetas.js` + `js/paisagem.js`): quarteirões com asfalto, faixas, meio-fio, calçada, praças e postes, na mesma grade dos prédios; vidros refletem o céu.
- **Mundos com relevo** (`js/mundos.js`): planetas rochosos, anões, luas, Miller e Mann têm montanhas, vales, rios e crateras na malha (a colisão usa o mesmo relevo). Os conhecidos são fixos, com os seus marcos (Monte Olimpo, mares da Lua...). Os outros são sorteados pela semente: tipo, cores, vegetação, céu, nuvens, anéis, vento, gravidade e clima (chuva, chuva colorida, granizo, neve, cinzas, brasas, diamantes, vidro, areia, esporos, pétalas). A mesma semente dá sempre o mesmo mundo. A malha completa é feita em segundo plano (Worker), só perto do mundo.
- **Pedras 3D** (`js/pedras.js`) em volta da nave, na Terra e nos mundos rochosos.
- **Tempestade** (`js/raios.js`): o raio nasce dentro da nuvem, desce em degraus com galhos, acende o canal inteiro e repica; ilumina a nuvem por dentro, o chão e a nave, e o trovão chega depois. Nuvem carregada tem base cor de chumbo. Vale em todos os níveis (o volume da nuvem só no ultra) e também em Vênus, Júpiter, Saturno, Netuno, mundos de gás e de lava.
- **Noite acesa** (`js/paisagem.js`, `js/planetas.js`): postes, carros, néon e painéis nas torres, antenas e torres de TV com luz vermelha piscando, holofotes e faróis girando na costa.
- **Nuvens volumétricas** (`js/nuvens.js`): ruído 3D atravessado por raios, com luz própria, sombra no chão e mais cobertura na chuva. O passo cresce com a distância e sempre chega ao fim da camada (nada nasce no caminho); cada pixel guarda onde a nuvem começa e termina, para montanhas e nave a cortarem no lugar certo; só as células grandes escurecem na tempestade; e continuam no lugar durante a dobra. Se pesar, voltam as nuvens simples.
- **Materiais padronizados** (`Reflexo.TIPOS` em `js/reflexo.js`): metal, queimado, ouro, pintura, branco, escuro, solar e vidro. Peça nova usa `Reflexo.material(tipo, cor)`.
- **Anéis são sinalização**: clareiam só o que está a poucos metros e não entram nas sombras nem nos reflexos da água.
- **Terra viva**: grama em volta da nave (`js/grama.js`), floresta bem mais densa (`js/paisagem.js`), pássaros e folhas caindo (`js/vida.js`), tudo com o mesmo vento (`js/vento.js`), que varia de brisa a ventania.
- **Sol** (`js/sol.js`): coroa, arcos de plasma, explosões na borda e erupções na superfície. Vale em todos os gráficos: o Médio, o celular e o Desempenho usam menos arcos e um desenho mais curto, e só perto do Sol.
- **Calotas polares**: mar congelado em placas com trincas e canais de água, gelo solto na borda e neve soprada pelo vento em terra.
- **Filtro de textura** no máximo da placa (casco, anéis de Saturno, luas).
- **Céu**: ~10 mil estrelas (antes ~3 mil) e Via Láctea mais densa.
- **Paisagem**: árvores, rochas e prédios até 2.300 de distância (antes 1.500), com o dobro da quantidade.
- **Brilho (bloom)**: Sol, motores, anéis e luzes ganham halo. A cena é desenhada num alvo com antisserrilhado; as partes claras são borradas em 1/4 da resolução e somadas. De dia o brilho é mais fraco. Se o quadro ficar acima de 22 ms por 4 s, o brilho desliga sozinho.

## Foto em alta resolução
- Botão 📷 (ou tecla **C**): no fim do quadro a cena 3D é desenhada de novo numa resolução bem maior que a da tela, sem HUD e sem cabine, e salva em PNG (`elyspace-data-hora.png`).
- No PC, o lado maior fica com ~5120 px; no celular, ~2560 px (pela memória). Nunca passa do limite da placa de vídeo.

## Detalhes leves (revisão) — `js/detalhes.js` e outros
Coisas baratas que quase ninguém nota de propósito, mas que fazem falta:
- **Nave**: condensação mais forte nas pontas da asa em curva fechada no ar; o casco fica vermelho-escuro depois da reentrada e esfria em ~10 s; o motor dá um pequeno engasgo ao ligar o propulsor; o planeta abaixo reflete a cor dele na nave (azul na Terra, laranja em Marte).
- **Sombra no chão**: voando baixo, de dia, uma sombra suave cai no chão na direção oposta ao Sol, gira com o rumo e clareia com a altura.
- **1ª pessoa**: reflexo fraquinho das telas no vidro (à noite e no espaço); velocidade e altitude rolam até o valor; o Sol de frente "lava" o HUD.
- **Céu e mundos**: as estrelas cintilam só dentro de uma atmosfera; subindo, o zênite vira azul-escuro antes do preto; faixa avermelhada fina na linha do crepúsculo dos mundos com ar; os bairros das cidades acendem em momentos diferentes; a poeira espacial brilha mais contra o Sol.
- **Som e vibração**: no vácuo o motor chega abafado, pela estrutura, sem o rugido; o celular vibra ao entrar na dobra. (O tom do anel já subia com o combo e o RCS já fazia o "tic".)
- **Fantasma do recorde**: o caminho da sua melhor partida aparece bem fraco perto do mundo onde você está. Ao bater o recorde, a partida nova vira o fantasma quando termina (salvo no navegador).

## Nave adaptável: ar e vácuo (revisão)
- **Asas de geometria variável**: no ar a asa é a de sempre. No vácuo (pouco ar e acima de uma altitude que depende do tamanho do mundo, ou em dobra) ela varre ~29° para trás, girando no próprio plano em torno da raiz traseira, e assim se afasta do casco em vez de entrar nele. Uma "luva" fixa da mesma chapa cobre o vão da raiz, como nos caças de asa variável. Há histerese, e as luzes de navegação vão na ponta.
- **Ailerons e flaps** se mexem nas curvas e ao subir ou descer, só no ar. Em voo lento e baixo os flaps descem para pousar.
- **Bocais com vetorização**: os motores inclinam com o comando de arfagem e guinada.
- **Motor no ar e no vácuo**: no ar a chama é laranja; no vácuo a pluma fica mais larga e curta, azulada, sem fogo laranja.
- **RCS**: no vácuo, jatinhos de gás saem do nariz, da cauda e das laterais quando a NAVE gira. Girar só a câmera (olhar livre) não dispara nada.
- **HUD em 1ª pessoa**: no olhar livre a cabeça gira dentro da cabine; o painel e o HUD não escorregam mais para fora da tela.
- **Estrelas na dobra**: o céu de fundo agora acompanha a câmera no mesmo quadro em que se desenha. Antes, em dobra, a nave andava mais que o raio do céu por quadro e saía de dentro dele, e as estrelas sumiam.

## Nave mais realista (revisão)

- **Motores sem anéis luminosos**: tubeiras de metal, com o fundo da câmara que esquenta (laranja) conforme o empuxo. Os dois motores são iguais (antes um ciano e outro âmbar).
- **Luzes de navegação reais**: vermelha fixa na ponta da asa esquerda, verde fixa na direita, branca fixa na cauda, estroboscópio branco com dois clarões curtos e farol anticolisão vermelho no dorso (antes duas bolinhas coloridas se alternavam).
- Moldura do canopy, bordo de ataque das asas e ponta da deriva em metal, em vez de filetes luminosos.
- Carga da dobra virou uma barra fina no HUD (antes um anel ciano em volta da nave).
- Rastros das pontas das asas: brancos (condensação) e só no ar; no vácuo não há rastro.

## Chegada sem piscar e celular mais leve (revisão)

- **O planeta não some mais ao chegar**: o céu de dia escondia todos os astros, inclusive o mundo em que você estava entrando. Agora só esconde os distantes.
- **Sem salto ao sair da dobra**: o efeito relativístico entra suave quando a nave volta para baixo da luz.
- **Celular**:
  - começa com resolução mais leve;
  - a resolução adaptativa não fica mais subindo e descendo (cada troca dava um tranco);
  - nuvens com menos puffs e menos ruído;
  - relevo dos planetas com uma oitava a menos.

## Relatividade e dobra espacial (revisão)

- **Abaixo da luz vale a relatividade**: na hipervelocidade o motor empurra a *rapidez*, e a velocidade é c·tanh(φ). Ela chega cada vez mais devagar perto de *c* e nunca passa. O HUD mostra a fração de *c* e o fator de Lorentz γ.
- **Dilatação de Lorentz**: o relógio da nave anda √(1 − v²/c²) do tempo do Sistema Solar (o aviso mostra "tempo ×… · Lorentz γ …").
- **Dobra espacial (ficção)**: em 0,995c a dobra liga e a nave passa da luz (até ~53×). Lá a fórmula relativística não se aplica: a bolha leva o espaço junto, sem dilatação e sem limite de *c*. Os riscos de túnel só aparecem na dobra.
- **Efeitos visuais reais abaixo da luz**, aplicados às estrelas, ao Sol (disco e brilho), aos planetas e atmosferas, às luas, aos anéis de Saturno e aos faróis dos mundos distantes. Os marcadores do HUD também seguem a posição aparente:
  - **aberração**: o céu se espreme para a frente;
  - **Doppler**: azul e violeta à frente, vermelho atrás;
  - **brilho relativístico**: a frente acende e a traseira apaga.
- Escala: *c* ≈ 450 milhões de u/s (a mesma escala do mapa, 1 m = 1,5 u).
- A dilatação perto de mundos pesados continua sendo um efeito de jogo, exagerado de propósito.

## Piloto automático mais esperto, anéis fechados visíveis (revisão)

- **Meta 4× maior**: o piloto fica um bom tempo em cada mundo (60 anéis; 48 no Sol) antes de partir.
- **Só parte com o relógio cheio** (32 s ou mais): batida a meta, continua pegando anéis até encher. Se o tempo cair muito ainda perto dos anéis, volta a pegá-los antes de seguir.
- **Escolhe o próximo mundo**: prefere os mais perto e os que ainda não visitou (dão +8 s e pontos); o Sol só de vez em quando.
- **Sem andar em círculos**: se o anel está ao lado e perto demais para a curva, a nave freia para fechar a curva; se ficar rodando atrás do mesmo anel, ele é renovado à frente. Em ar denso (Vênus) ele não deixa a nave ficar lenta.
- **Pilotos do outro lado do planeta** não aparecem mais no HUD (nem o brilho atravessa o mundo).
- **Anéis fechados** não ficam mais cinza-escuros nem transparentes: continuam no amarelo sólido do anel-alvo; o HUD avisa ✖ FECHADO.

## Início, montanhas e pilotos (revisão)
- **Ponto de partida**: o jogo procura no globo um vale verde perto da costa, com montanhas e cidade à vista e luz de dia com o Sol de lado, e aponta a nave para lá (a cada recomeço, com o Sol daquela hora).
- **Montanhas de perto**: textura procedural sobre o relevo real: estratos, blocos e veios ocre na rocha, líquen, cascalho na borda, grama com manchas e grão, e relevo fino iluminado. Cristas arredondadas (a malha não vira pirâmide). Margens de lagos e rios nítidas.
- **Mais pilotos IA** (20 no PC, 14 no celular), espalhados pelo sistema inteiro: só 2 começam na Terra, e do outro lado do globo. O placar mostra só os primeiros e você.
- **Anéis dos bots** são aros finos e translúcidos na cor de cada bot: não se confundem com os seus (grossos, ciano/amarelo).
- **Piloto automático no espaço**: ligado longe dos mundos, parte direto em hipervelocidade para o destino; perto, desce até a zona dos anéis (antes seguia reto sem rumo).

## Olhar livre e curva espacial
- No espaço, **sem o propulsor**, o relógio dos anéis para e o mouse/dedo/WASD giram só a **câmera** em volta da nave (o bico fica onde está).
- **Poeira espacial** (`js/poeira.js`): grãos finos parados no espaço passam pela nave como riscos (mais longos quanto mais rápido), então dá para ver que ela segue em cruzeiro mesmo longe de tudo. Some na atmosfera e na hipervelocidade.
- Ao **segurar o propulsor**, a nave faz uma curva suave até onde você estava olhando: o giro começa manso, ganha ritmo, inclina as asas e assenta no fim. Mexer o mouse durante a curva muda o destino dela. A hipervelocidade só carrega quando a nave já está quase alinhada.

## Piloto automático: meta de anéis e desvio do Sol
- Em cada mundo ele pega uma **meta de anéis** antes de partir (60; no Sol, que é difícil, 48). O relógio de desistência só corre enquanto há anéis na zona; se chegar alto demais (Sol, gigantes), desce em espiral até a faixa dos anéis.
- **Rota com desvio**: se a linha reta até o próximo alvo passa perto de outro corpo (um planeta "atrás do Sol"), ele mira um ponto ao lado com folga e contorna, em vez de atravessar o Sol e ficar preso entrando e saindo da hipervelocidade.
- Anéis que piscam contam como abertos no piloto automático (ele não consegue esperar a janela).

## Piloto automático ao sair da Terra
Em vez de apontar reto para cima, a subida agora é um arco: começa rasa (~17°) mantendo o rumo, vai ficando mais íngreme com a altitude e só perto do espaço curva para o alvo. A velocidade de giro é limitada, a nave inclina nas curvas e o "para cima" atual evita o giro de rolagem perto da vertical.

## Radar de anéis e modo leve (revisão)
- **Radar de anéis (1ª pessoa)**: a tela esquerda virou um radar com o nariz no centro (borda = atrás de você). Mostra o próximo anel (marcado com "1", pulsando, na cor do tipo) e mais três anéis, o alvo em âmbar, distância em metros e quanto girar (◄ ► graus e ▲ ▼ graus; "● ALINHADO" quando está na mira). No HUD, colchetes pulsam sobre o anel quando ele está na janela e uma seta presa na borda da janela aponta o caminho quando está fora. A seta HTML antiga some nesse modo.
- **Painel mais leve no celular**: o painel é só visual (nenhum elemento recebe toque). No celular, telas com textura menor, fundos pintados uma vez, lâmpadas só redesenhadas quando mudam, HUD sem brilho, vidro em resolução menor com menos partículas e luz mais simples. O redimensionamento é adiado e ignorado se o tamanho não mudou (a barra de endereço do Android disparava repintura o tempo todo). Se o jogo ainda ficar lento, a cabine reduz sozinha a cadência do HUD, do vidro e das telas.
- **Giroscópio**: removido (não funcionava bem em todos os aparelhos); no celular a mira é pelo dedo.

## Som (áudio v2) e rádio da cabine — `js/audio.js`
Tudo continua sintetizado em tempo real (sem arquivos). As emissões espaciais são **recriações procedurais inspiradas em gravações reais** (Voyager, Cassini, Juno, Van Allen Probes, Apollo, rádio-astronomia), não os arquivos originais.
- **3ª pessoa (som de fora)**: vento que muda de lado e de tom quando a nave vira, motor, chuva, trovão, sopros de manobra (RCS) no vácuo e o som ambiente do mundo mais próximo.
- **1ª pessoa (som de dentro)**: o som de fora abafado pelo casco, ventilação e zumbido elétrico, turbina, assobio da canopy, a estrutura **rangendo** ao curvar e sob força G, peças chacoalhando na turbulência, estalos de calor (reentrada/Sol) e de gelo, alarmes (SOLO, CALOR) e contração térmica no vácuo.
- **Cada mundo tem seu som**: vento e rumor próprios (Vênus denso e grave, Marte fino e gemente, Júpiter e Netuno em tempestade, Saturno com o zumbido do hexágono, Sol em crepitar de fogo) e uma emissão de rádio característica.
- **Rádio** (dial de 1 kHz a 1,5 GHz, com ímã nas estações): Voyager 1 (plasma interestelar, 2,6 kHz), Terra VLF (assobios, coro do amanhecer e ressonância Schumann, 4 kHz), Mercúrio (25 kHz), Urano (31 kHz), Vênus (128 kHz), Saturno SKR (200 kHz), Terra aurora AKR (300 kHz), Netuno (800 kHz), Júpiter decamétrico (20,1 MHz), Sol (80 MHz), Lua / tons Quindar de Apollo (296,8 MHz), Marte UHF (401,6 MHz), Pulsar B0329+54 (408 MHz) e linha do hidrogênio (1,4204 GHz). No modo **automático** o rádio sintoniza sozinho a estação do mundo onde você está; a força do sinal depende da distância a ele. O ruído contínuo antigo foi removido: entre estações há só uma estática bem leve.

## Câmera em 1ª pessoa: inércia e turbulência — `js/game.js`, `js/cabine.js`
- A vista segue o nariz por uma **mola angular** (atraso e leve overshoot), com rolagem para dentro da curva, em vez de girar de uma vez; o retículo mostra para onde o nariz aponta.
- **Turbulência** (ar denso e rápido, tempestades dos mundos, chuva/neve, rajadas, térmicas perto do chão, calor, motor) balança a câmera e gera solavancos aleatórios, sincronizados com som e com a cabine.
- Peças da cabine se mexem: manche e manete chacoalham, telas e lâmpadas vibram soltas, um pingente pendurado no espelho balança, o HUD vibra junto da canopy. Em 3ª pessoa a nave também treme.


## Fenômenos espaciais — `js/fenomenos.js`
Tudo escalar e barato (sem n-corpos). O jogo chama `Fenomenos.atualizar()` uma vez por quadro; eventos têm duração fixa e tempo de espera (maior no celular), e não disparam se o quadro estiver lento.

- **Buraco de minhoca**: disco com torção de UV + poucas partículas em espiral. Surge na rota de hipervelocidade ou perto de mundos massivos. Ao cruzar: flash, tremida, varredura de filtro e estalo. Resultado sorteado: saída com vetor alterado, **bolsão de universo** ou dano leve (o escudo absorve).
- **Viagem entre universos**: 4 bolsões de 75 s (60 s no celular) com regra no HUD e tinta de paleta: ESPELHO (gravidade invertida), PLUMA (gravidade ¼, pouco arrasto), OURO (anéis ×3, gravidade ×1,6), MELAÇO (arrasto ×2,6, anéis ×2). O rádio troca de sintonia. Editar em `BOLSOES`.
- **Estilingue gravitacional**: raspando a borda externa de um mundo (rente, não mergulhando) soma impulso tangencial proporcional à gravidade, estica o rastro e abre o campo de visão; ao sair mostra o bônus em km/h.
- **Vento solar / pressão de radiação**: vetor calculado pelo ângulo entre a proa e a estrela (vento de cauda empurra mais), com picos nas tempestades; vinheta quente, borda do lado do empurrão e partículas recicladas.
- **Cinturões de radiação** (Júpiter, Saturno, Urano; Terra só com ruído no rádio): névoa translúcida; dentro, drenam o escudo ou 1 ponto a cada poucos segundos e injetam chiado no rádio.
- **Cometas e asteroides**: 4 cometas de gelo (3 no celular) com cauda de íons apontando para longe do Sol e cauda de poeira curva, e o cinturão de asteroides com colisão por esfera: desvio de rota e perda de combo (sem física de fragmentos). Desligado em hipervelocidade.
- **Dilatação do tempo**: em hipervelocidade ou colado a um mundo massivo/ao Sol o relógio e o combo correm até 22% mais devagar (aviso no HUD; o cockpit não muda).
- **Eventos cósmicos**: tempestade solar (14 s), chuva de meteoros (10 s) e flash distante (3 s), com intervalo de 45–90 s (60–115 s no celular).

## Motor de dobra — js/bolha.js

A hipervelocidade agora é justificada por um **motor de dobra** (bolha de Alcubierre): a nave fica parada dentro de uma bolha de espaço plano; o espaço encolhe à frente e estica atrás.

- **Carga:** segurar o foguete forma a bolha, que tremula até fechar ("bolha de dobra formada").
- **Bolha visível:** casca transparente em volta da nave, com borda azulada na frente, violeta atrás e ondas correndo para trás. No Ultra a parede funciona como lente e entorta as estrelas atrás dela.
- **Sem força G nem dilatação:** os motores descansam (chama quase apagada), não há mais γ/Lorentz nem barreira da luz; a bolha acelera suave e passa de c direto.
- **Controle:** acima da luz só curvas suaves (a nave mal "conversa" com a parede da bolha).
- **Poço gravitacional:** perto de um mundo a bolha se desfaz sozinha.
- **Saída:** a bolha estoura e solta à frente um anel de luz (a radiação acumulada).
- **Som:** o ronco do motor dá lugar a um zumbido grave e estável.

### Emissores da bolha e cena de dobra dos bots

- **Emissores:** 4 peças saem do casco (2 em cima, 2 embaixo) com jatinhos e cada uma se divide em 3. As 12 partes formam um anel girando em volta da nave, ligadas por energia, e a casca nasce desse anel: cresce para o nariz e a cauda com uma frente de luz, com pontos quentes onde estão as peças e filamentos correndo delas para os polos. A dobra só começa com as 4 no lugar; ao sair, voltam em outra ordem e encaixam com faísca e "clunk".
- **Propulsores reais:** cada peça aponta o nariz para onde acelera e solta chama pelo bocal traseiro (comprimento e brilho seguem o empuxo). Fora da dobra elas sentem a aceleração da nave, ficam um pouco para trás e compensam; dentro da bolha não há força G.
- **Animação procedural:** a cada uso sorteia ordem, atrasos, impulso inicial (caminho), rigidez/amortecimento da mola e giro. As peças têm inércia: se a nave vira, ficam para trás e corrigem.
- **Bots (só perto de você):** carregam a bolha com as mesmas peças, disparam num risco de luz com anel de choque e o estrondo chega depois (atraso pela distância). Na chegada: risco, clarão, a bolha estoura e as peças voltam. Se um bot em dobra passa perto, aparece um risco cruzando o céu com um zumbido rápido. O feed avisa "entrou/saiu da dobra".

## Menu de pausa e gráficos (Esc)

- **Esc** pausa o jogo (tudo congela) e abre o menu: Continuar, Gráficos e Mais opções. No celular, o botão ⚙ abre o mesmo menu. Com o mouse preso, o navegador usa o Esc para soltá-lo; perder a trava no meio do jogo também pausa.
- **Gráficos:**
  - **Auto** (padrão): começa pelo que o aparelho aguenta (PC forte → Ultra, demais → Médio) e confere o FPS real. Se ficar pesado mesmo com a resolução já baixa, desce um nível (alivia na hora e completa ao recomeçar); se sobrar muito FPS, sobe no próximo início. O nível aprendido fica guardado no aparelho.
  - **Ultra:** resolução até 2×, bloom, reflexo ao vivo, mais estrelas e paisagem maior.
  - **Médio:** o visual padrão.
  - **Desempenho:** modo "cru" para PCs modestos: resolução 0,85× (a adaptativa pode descer até 0,4×), sem antisserrilhado, naves e estação com luz simples (Lambert em vez de PBR/reflexo), Terra sem o detalhe fino de perto (grão, estratos, veios, ondas, ruas), menos nuvens e planetas, partículas e paisagem leves. No teste, o quadro ficou ~2,7× mais leve que antes.
- **Resolução dinâmica: ligada/desligada** (logo abaixo dos gráficos): ligada, o jogo ajusta sozinho; desligada, fica fixa na porcentagem escolhida da resolução real da tela (celular: 35, 50, 75 ou 100%; PC comum: 50, 75, 100 ou 150%). Vale na hora e fica guardada (`elyRes`). Com ela fixa, o alívio de FPS muito baixo mexe só em brilho e nuvens.
- Trocar o nível recarrega o jogo (estrelas, planetas e efeitos são montados no início). Pela URL: `?q=ultra`, `?q=medio`, `?q=desempenho`.

### Som mais leve — `js/audio.js`
- Camadas em volume zero são desligadas do grafo (chuva, dobra, cabine e rádio na 3ª pessoa…) e religadas quando voltam a soar; filtros recalculados por bloco; no celular, som em 32 kHz. Cerca de 1/3 do processamento anterior, com o mesmo volume.

### Indicador visual da dobra (sem som)

- Círculo de carregamento embaixo do centro da tela: enche com as peças saindo e a carga, com o porcentual no meio e o que está acontecendo (FORMANDO A BOLHA, ALINHANDO A NAVE, ENTRANDO EM DOBRA).
- Em dobra: anel cheio girando e pulsando, velocidade no meio (fração de c ou ×luz), rótulo EM DOBRA / SAINDO DA DOBRA, e riscos de luz nas bordas da tela que ficam mais fortes quanto mais rápido. Se o poço gravitacional de um mundo segura a nave, o anel fica âmbar e avisa: APONTE PARA FORA.
- Correção: perto de planetas a curva até onde você olha brigava com a gravidade (que endireita as asas) e nunca terminava, então a carga da dobra ficava travada até soltar e apertar de novo. Agora a curva mira só a direção e conta como pronta quando o nariz aponta para lá.

## Armas (tecla 3)

Perto de um planeta, lua ou estrela, **3** abre a roda de armas (no celular, o botão ✺; no controle, ARMAS na roda de ações). Código em `js/armas.js`.

- **Laser**: dois feixes saem dos canhões embaixo das asas e se juntam no corpo, que racha e explode: clarão, bola de fogo volumétrica, onda de choque (empurra a nave) e pedaços quentes que esfriam e ficam flutuando.
- **Esfera**: voa piscando cada vez mais rápido e afunda no corpo, que cai para dentro de si em ~15 s (a curva é a da queda livre) até sumir. Estrelas e gigantes (Júpiter, Saturno, Urano, Netuno) deixam um **buraco negro** permanente com 1/10 do raio; mundos rochosos e luas viram um **ponto instável**, que treme, evapora e se desintegra ~15 s depois numa explosão com onda de choque (é o que a radiação Hawking prevê: quanto menor o buraco negro, mais rápido evapora). O buraco negro: disco girando, estrelas curvadas em volta, puxa a nave e aciona a proteção; quem cruza a sombra é engolido.
- **Semente**: cria um mundo (oceano, deserto, gelo, lava ou gás; no máximo 6 vivos). Com destroços por perto, junta os pedaços deles; sem, usa a poeira do espaço à frente da nave. O mundo novo entra no radar, no portal, na gravidade e no save (`mundos`). Ele nunca nasce dentro, colado ou na rota de outro corpo (luas, estação, sede, buracos negros) e acompanha o planeta vizinho na órbita, para nenhum atravessar o outro.
- Os canhões ficam **escondidos nas asas**: as escotilhas abrem só para o tiro.
- **Supernova**: estrela explodida com o laser solta uma onda de choque que varre o sistema a 70% da velocidade da luz (Terra em ~3 min, Netuno em ~8). Mundos rochosos e luas são destruídos, os cinturões somem e os gigantes sobrevivem queimados e sem anéis: é o que a conta da energia dá na vida real. (O Sol de verdade não tem massa para virar supernova.) Quando uma onda está a ~7 s da nave, a **proteção** (a bolha âmbar) fecha sozinha em volta dela, voando ou pousada em qualquer mundo, segura o tranco e abre uns 10 s depois; bipes aceleram até o impacto. Tempestade solar também a aciona. Com a esfera não há onda: os mundos ficam, no escuro.
- **Consequências**: sem a estrela, a luz acaba à velocidade da luz (na escala do jogo a Terra ainda vê o Sol por ~8 min), os planetas dela saem em linha reta e a Terra congela em ~5 min. Sem o planeta, as luas se soltam. Explodir a Terra leva junto a estação e os satélites.
- Fica tudo na partida salva (`armas`); *Novo jogo* traz tudo de volta. Sem a Terra, o recomeço é perto de outro mundo; sem mundo nenhum, ao lado da ABSOCORP.
- Buracos negros, pulsar, quasar, nebulosas e cinturões não são alvos.

## Mar e túnel (`js/fundo.js`)

- **Mar**: aponte o nariz para água funda (Terra, Kepler b, Trappist d e mundos oceânicos criados) e a nave mergulha; para sair, suba. O leito, as plantas e os cardumes existem só em volta da câmera e o relógio dos anéis para. Lagos, rios e praias rasas não contam. Miller continua só para voo rente.
- **Túnel de gelo**: ~6 mil u por baixo do gelo de Plutão, com a saída 4200 u adiante da entrada (com o mundo em tamanho real, de lado a lado levaria horas); de perto, o radar mostra a boca.

## Modo foto e pintura (`js/estudio.js`)

- **Modo foto** (menu de pausa): câmera livre em volta da nave com o jogo parado; arraste gira, roda do mouse ou pinça aproxima, *Salvar foto* baixa um PNG. Sem filtros.
- **Órbita em corpos pequenos** (`js/orbita.js`): perto da sede da ABSOCORP, da estação, do telescópio, de um satélite ou de uma lua minúscula, largou o comando a nave orbita sozinha e o corpo fica no mesmo lugar da tela. O relógio para. O foguete tira da órbita.
- **Doca**: na sede, **E** (ou o botão, ou PINTURA na roda) (no controle, `B`/○) corta direto para a nave presa no encaixe, com seis refletores apontados para ela enquanto a pintura está aberta. Ao voltar, ela continua presa; o foguete solta.
- **Fogo de reentrada** (`js/reentrada.js`): quem desce do espaço para qualquer mundo com ar vira uma bola de fogo por até ~11 s, com plasma, fagulhas, casco quente e som. Só acende na descida e depois de alguns segundos no espaço; não freia a nave nem gasta tempo.
- **Vento que se vê** (`js/ventania.js`): em todo mundo com ar e chão, fios de areia serpenteiam rente ao relevo, a poeira sobe na cor do chão e, de tempos em tempos, passa uma parede de rajada. É o mesmo vento da grama e das nuvens. O clima manda: chuva assenta o pó e levanta respingo, nevasca varre a neve, deserto seco faz redemoinhos, e temporal forte ou deserto ventoso pode formar um **tornado** (raro), que arrasta a nave de quem chega perto. A poeira suja o casco.
- **Sujeira e conserto** (`js/casco.js`): voar baixo junta poeira da cor do mundo (deserto suja mais) e a reentrada deixa fuligem; quanto mais sujo, mais rápido suja. Chuva e mergulho tiram só uma parte. Na doca, lasers soldam o casco e a nave sai limpa. É só visual e fica na partida salva.
- **Pintura**: só ao lado da sede da ABSOCORP. Tecla **E**, o botão que aparece na tela ou PINTURA na roda de ações. São 12 cores e 10 acabamentos (original, plástico, fosco, metálico, perolado, metal escovado, fibra de carbono, camuflado, magma, cromado), combinados à vontade e vistos na própria nave.
- **Desbloqueio** (`js/oficina.js`): item com cadeado pode ser visto na nave, e a tela diz o que falta para liberar (recorde de anéis, lugares descobertos, mergulhar, pousar na Lua, atravessar o túnel, usar cada arma). O que foi liberado fica guardado mesmo num jogo novo (`elyFeitos`); a pintura escolhida fica em `elyPintura` (`cor|acabamento`).

## Roda de ações e portal cinematográfico (tecla 1)

**1** abre a **roda de ações** no centro da tela (o voo continua). Por enquanto ela tem uma ação só, o **Portal**; a viagem
normal continua sendo a dobra, no propulsor. Mova o mouse na direção da fatia e clique, ou aperte 1/Enter de novo para
confirmar; Esc, Q ou o botão direito fecham. Sem um mundo no centro da tela, a fatia aparece apagada com o motivo.

**Em dobra** a roda também funciona (sem nada na mira, vale o destino da dobra): ao confirmar, a nave solta o propulsor, freia, a bolha
estoura e a cena do portal começa sozinha. **X** desiste durante a freada.

Portal: entram faixas de cinema, a interface some e aparece o título do destino. A nave sai na direção em que já ia e faz uma
**curva suave** (inclinando) até ficar de frente para o portal. O portal é uma **janela**: dentro dele aparece o mundo de destino
de verdade (uma foto tirada uma vez, na abertura: `Portal.foto`), e a luz dele pinta a nave. Ao cruzar, a nave atravessa um
**túnel de buraco de minhoca** (`Portal.tunel`, ~2,6 s) que liga os dois pontos, com o destino crescendo na boca do outro lado.
Ela irrompe do portal de saída, do lado iluminado do mundo e de frente para ele; por esse portal ainda se vê o lugar de onde
saiu (menos no desempenho, que mostra uma nuvem de energia). Os mundos andam rápido na órbita: portal, túnel e nave vão junto.
O trajeto é um trilho exato; **Espaço, clique ou toque pulam** a cena; Esc pausa; R recomeça.
**Em primeira pessoa (simulação) não há cena**: sem faixas, clarão, troca de câmera nem pulo. O piloto automático alinha a nave, o portal é um furo
por onde já se vê o túnel, e ela o atravessa voando a 380 u/s até sair pela outra ponta, aberta para o mundo de destino ao vivo. Para não haver corte, a boca de entrada
traça no shader (`tunCor`) a mesma parede que o tubo desenha; quando ela cobre a vista toda, a nave passa para dentro do tubo na mesma posição relativa (`entrarFp`).
Chegar a um mundo novo pelo portal conta como visita (bônus e tempo).

## Celular: botões enxutos

Na tela ficam só os essenciais: ⌖ travar alvo, ◎ **portal** (abre a roda de ações; acende quando há um mundo na mira),
✦ piloto automático, 📷 foto e ⚙ menu. Reiniciar, primeira pessoa, som, tela cheia e clean foram para o menu (⚙), em **Atalhos**.
Na roda, toque na fatia para ir; toque fora para fechar.

## Sistemas distantes (Trappist, Cygnus) e escala

`Config.nSistemas` = 3: o Sistema Solar + 2 sistemas gerados (estrela, 2–4 planetas, anéis, luas). **Só se vê o sistema em que
se está**: de fora os planetas somem (ficam as estrelas e os marcadores ✦ no radar); planetas de outro sistema não entram na
mira, no portal, no piloto automático nem no radar, e os bots ficam no Sistema Solar.

- **Escala**: o 1º planeta fica a 130–230 raios da estrela (Mercúrio ≈ 83, Terra ≈ 215) → a estrela ocupa ~0,5° no céu, como o
  Sol, e as órbitas crescem em progressão geométrica (×1,4–1,65) como no Sistema Solar.
- **Distância entre sistemas**: 1050–1500 milhões de u (≈ 8–11× a largura do Sistema Solar). A escala real (4 anos-luz ≈ 3,5·10¹² u)
  é inviável (a dobra levaria dias; a precisão numérica não aguenta), então a bolha chega a **5× a velocidade de dobra** no espaço
  entre sistemas (≈ 270 c) e a viagem leva ~30 s. Nos textos, 100 M u ≈ 3 anos-luz; dentro do sistema, distância em min-luz.
- **Chegada**: a dobra e o portal para a estrela de outro sistema terminam na *entrada* do sistema (70 % da órbita do 1º planeta).
- **Portal entre sistemas**: a roda (1) aceita a estrela de outro sistema como destino (✦ no centro da tela).

## Anéis por sistema

No **Sistema Solar** todos os planetas têm o padrão **ciano** (NORMAL, relaxado); só o **Sol** é laranja e difícil. Cada **sistema
distante** tem cor e jeito de pegar anéis **exclusivos**, iguais para todos os seus planetas: Trappist violeta (abrem e fecham) ·
Cygnus verde (circulam e inclinam). Já definidos para futuros sistemas: Kepler magenta/pisca · Lyra âmbar/vento · Vega
branco/balança e inclina · Órion coral/redemoinho · Hélios lima/balança e pulsa · Éridanus turquesa/vento e balanço.

## Aeroportos, pouso e decolagem (js/pista.js, js/pouso.js)

- **Oficina nas bases** (js/casco.js, `Casco.base`): ao parar numa plataforma ou aeroporto, quatro navinhas operárias chegam voando e, com lasers, limpam a sujeira e consertam o dano em cerca de 5 s; depois vão embora. Têm som próprio: motores, chiado da solda e estalos (`AudioFX.operarias`). Só acontece de novo depois de voar.
- **Decolagem vertical** (js/pouso.js, `e.vert`): na plataforma das missões, que é curta, a nave sobe reto até passar das construções e só então inclina e acelera. Em pista e terreno aberto ela continua correndo.
A nave começa na cabeceira de um dos 12 aeroportos da Terra (sempre um que esteja de dia), acelera sozinha, sai do chão a 62 m/s e
recolhe o trem. Os lugares ficam em `PISTAS` (js/planetas.js): o terreno é aplainado ali na mesma função que gera a malha e a colisão.
`Ctrl`/`G` pousa em qualquer mundo sólido, na água ou nas nuvens dos gigantes gasosos (no Sol, não); perto de árvores e cidades ela segue até achar espaço.
O trem é anfíbio: rodas em terra, flutuadores na água, e troca sozinho ao passar de um para o outro. No chão o relógio não corre.

## Mar e praia (js/mar.js)
Navios, veleiros, pesqueiros e lanchas que desviam da terra; praias com palmeiras, guarda-sóis, píeres e faróis (acesos à noite); golfinhos e baleias.

## Menu principal (js/menu.js)
Versão nova: acrescente uma entrada no começo de `NOTAS`. Fotos do slider: `FOTOS`. A partida fica salva em `localStorage` (`elyPartida`) para o **Continuar**.

## Maravilhas do espaço (js/maravilhas.js)

- **Cemitério de Naves**: cascos ocos feitos de uma grade de chapas; a mesma grade serve para o desenho e para a colisão, então dá para voar por dentro e sair pelos rasgos. Caixa-preta no meio da nave maior (+20).
- **Casulo**: esfera alienígena inacabada (raio 150 mil u) em volta de uma estrela; só os vãos entre as placas dão passagem.
- **Voraz**: buraco negro que puxa o gás de uma estrela vizinha; a proteção fecha sozinha dentro do rio de fogo.
- **Baleias do vazio**: bando translúcido perto das nebulosas (primeira visita: ~25 s; depois, a cada 3 a 6 min) e, muito raramente, no espaço vazio. Sem aviso na tela.
- **Nave adaptativa** (`js/heroi.js`, história em `HISTORIA.md`): debaixo d'água a chama vira hidrojato (anel azul e turbina na tubeira, âmbar na lava) e as asas recolhem; os filetes das asas pulsam em ciano enquanto ela muda. `js/adapta.js`: âmbar no calor, azul no frio, vermelho em perigo e branco quando a observadora está à vista; aprende água, vento, calor, poeira e frio (salvo em `elyAdapta`) e fica um pouco melhor em cada um. Também aprende o piloto (`elyJeito`): leme até 8% mais macio ou mais vivo, dobra até 35% mais rápida em 12 usos, e apaga as luzes depois da 3ª vez que é observada. Parada, tem gestos próprios; no portal recolhe as asas; no buraco negro as luzes avermelham e o pulso fica lento. Cinco batidas ensinam a levantar o nariz antes sobre o relevo; mundos visitados ficam na memória (forma pronta e luzes que piscam ao reconhecer); gravidade forte cai até 35% menos; no escuro as luzes crescem; na tempestade um raio pode acertar a nave (no máximo um a cada 50 s) e depois de quatro ela não se abala. O botão de pousar, submerso, sobe à tona e deixa a nave boiando.
- **A observadora** (`js/observador.js`): uma nave escura da Absocorp segue o jogador o jogo inteiro. Visível por poucos segundos a cada 5 a 10 min; se for encarada (1,4 s) foge voando de verdade: inclina, procura morro, chão ou distância que a esconda e só some depois de 3 s sem ser vista; chega atrasada depois da dobra e dos portais. Sem nome, radar, texto nem recompensa, de propósito.
- **Encontros na dobra**: nave gigante que cruza, pedido de socorro (sair da dobra e recolher a cápsula, +25) e anomalia que rompe a bolha e deixa uma fenda para atravessar (+15). Só fora do Sistema Solar, um a cada 3 a 7 min de dobra (somados entre viagens). Os alienígenas (js/alienigenas.js) também: só fora dele, um a cada 6 a 14 min.
- **Errante**: rios de luz e povoados na superfície (`uBr` no shader dos mundos).

## Menus, partidas, conquistas, final e trilha

- **Telas** (`js/telas.js`): pausa, configurações (Vídeo, Áudio, Controles, Jogo), partidas salvas, conquistas, novidades e créditos. O menu principal e a pausa usam as mesmas. Com um menu aberto, o painel do jogo sai da tela.
- **Partidas**: a automática (`elyPartida`) e três espaços (`elySlot1` a `3`). Carregar no meio do voo recarrega a página, porque os mundos são montados no início.
- **Apagar progresso** remove tudo que começa com `ely`, menos as preferências (lista `FICA`).
- **Conquistas** (`js/conquistas.js`): 30, verificadas a cada 2 s. Para criar outra: uma linha em `LISTA` e a tradução em `js/idioma.js`.
- **Objetivo**: descobrir todos os lugares (o que foi destruído não conta) e voltar à sede. Depois do final dá para seguir voando ou recomeçar o mapa; quem terminou aparece entre os rivais como Nº 4418.
- **Trilha** (`js/musica.js`): composta na hora, em ré menor, com uma cena para menu, espaço, mundo, dobra, perigo, outro universo e final. Baixa quando o rádio da cabine está ligado.

## Espaço profundo (js/profundo.js)

- **De longe, só um ponto**: nebulosas, pulsar, quasar e buraco negro só mostram forma, feixes e giro perto da chegada (`VER`, em raios do objeto).
- Em mundos deformados pela gravidade não há nuvens: a camada é redonda e o chão a atravessaria.

Objetos muito além dos sistemas (a 600 M – 2,6 G u), todos destinos da dobra (T cicla), alvos do portal e marcadores no radar:
**Berçário Aurora** (nebulosa de emissão) · **Saco de Carvão** (nebulosa escura) · **Pulsar da Garra** (remanescente de supernova
com pulsar: dois feixes varrem o espaço; atravessar um dá clarão e −0,6 s) · **Anel Cinzento** (nebulosa planetária + anã branca) ·
**Aglomerado Velho** (globular, ~2600 estrelas) · **Abismo** (buraco negro: disco de acreção, anel de fótons, horizonte de
eventos; gravidade a = 900·(Rh/d)², relógio mais lento perto dele, a dobra mergulha nele e **cruzar o horizonte recomeça a partida**)
· **Farol Distante** (quasar com jatos) · **Anel de Cygnus** (megaestrutura em volta da estrela). Mais: galáxias distantes no céu,
**Lyra** (sistema binário: duas estrelas) e o **Errante** (planeta sem estrela). Objetos além do alcance da câmera (200 M) são
desenhados como impostores (mesma direção, escala reduzida), por isso também as estrelas dos sistemas distantes se veem de longe.
Sem lente gravitacional em tela (o espaço de efeito é da bolha de dobra): o anel de fótons é desenhado, não calculado.

## Nave do jogador: toque espacial (js/heroi.js)
- A asa começa atrás do funil do duto de ar: nada cruza a boca do respirador. No vácuo, a luva fixa cobre o vão da raiz.
- Barriga lisa e escura (v395; antes, placas térmicas ladrilhadas), que não muda com a pintura.
- Nariz com ponta de sensores e anel de luz, no lugar da sonda de avião; sem antenas-lâmina.
- Blocos de manobra com três bicos de cada lado do nariz.
- Tubeiras de foguete em sino, com anel de íons na garganta.
- Deriva mais baixa e enflechada e duas aletas inclinadas sobre os motores, com fio de luz.
- Filete de luz no ombro de cada duto e grelhas de radiador nas naceles.
- Mesma escala e mesma cabine em primeira pessoa.

## Gráficos e desempenho

**Desempenho = cartoon.** Em vez de uma versão pobre do realista, esse nível tem estilo próprio (só ele: tudo atrás de `Cena.cru` / `CRU==1`):
luz em degraus (`scene.js` troca a conta do Lambert), chão em tons chapados, mar com faixas de azul e espuma, nuvens **opacas**
(sem misturar camadas: mais baratas que as antigas), céu mais vivo e contorno de tinta na nave (`heroi.js`, três desenhos a mais: corpo e cada asa).

- **Níveis:** Auto, Ultra, Médio e Desempenho. O modo Retrô saiu do jogo e está registrado em `arquivo/modo-retro.md`.
- **Terra em blocos** (`Planetas.recortar`): só vai para a placa o que está à frente da câmera e acima do horizonte; de longe entra uma malha com 1/16 dos triângulos. Chame antes de cada desenho da cena.
- **Ultra** (`js/brilho.js`): luz HDR, halo em duas escalas, raios e clarão do Sol, curva suave nos brancos; mar com ondas e espuma, bruma que acende na direção do Sol.
- **Vigia** (`js/vigia.js`): com FPS muito baixo, alivia o gráfico na hora; se não bastar, pausa e troca para um nível mais leve em 8 s (dá para manter), guardando anéis e tempo. Também cobre travamento ao abrir e queda da placa de vídeo.
- **Celular** (`html.leve`): HUD sem brilhos borrados nem misturas; camadas de tela invisíveis saem da página (`Utils.soVisivel`). Se baixar a resolução não melhora o FPS, o jogo devolve a nitidez e para de baixar por um tempo.
- **Testar aparelho** (`js/teste.js`, Pausa → Mais opções): voa ~1 min desligando uma parte de cada vez e baixa um JSON com o peso de cada uma no aparelho.
- **Regra do HUD no celular:** nada de HTML pode mudar a cada quadro (medido num Galaxy A17: isso corta o FPS pela metade). Efeitos de tela, seta e pulso do anel são desenhados em `js/hudgl.js`; números mudam ~4 vezes por segundo.
- **Chuva e neve** (`js/weather.js`): calculadas inteiras na placa, sem reenviar gotas a cada quadro, e caem para o chão em qualquer lugar do planeta. `Espaco.forcarClima(1, false)` força chuva, `(1, true)` neve e `(null)` devolve ao normal.
- **Furacões que nunca param**: a Grande Mancha de Júpiter e as menores de Saturno e Netuno giram de verdade. O vento arrasta a nave em círculo, uma parede de nuvens cerca o olho, e no olho o ar é parado e o céu abre. Os raios caem mais lá dentro.
- **Nuvens em todo mundo com ar**: no Médio e no Desempenho, um punhado de nuvens acompanha a nave, com a cor de cada mundo. Onde chove forte também cai raio.
- **Buracos de minhoca**: são esferas. Dentro delas aparece o céu do lugar aonde levam (azul: outro ponto do espaço; verde: outro sistema; vermelho: travessia turbulenta; as outras cores: um universo). Perto deles a nave é puxada e a vista estica; atravessar é uma viagem por um túnel, com o cronômetro parado.
- **Universos alternativos**: cada um tem céu, cor e regra próprios: Espelho (gravidade invertida), Pluma (quase sem peso), Ouro (anéis ×3), Melaço (ar grosso) e Negativo (cores invertidas e o tempo anda para trás). Os mundos trocam de lugar e de nome, e a nave chega perto de um deles. A porta de casa (⌂ CASA no radar) fica aberta logo atrás e nunca some; também se volta pela tecla N, pelo aviso no alto da tela ou pela roda de ações. A nave sai no mesmo ponto por onde entrou, e nada fica para trás: não há limite de tempo.
- **Realidades sorteadas**: quase sempre o buraco leva a uma realidade que nunca existiu e não se repete. Nome, desenho e cores do céu, astros que pairam nele (luas, mundos com anel, sóis negros), as cores de todos os planetas, do mar e do ar, a gravidade, o atrito, o relógio e o valor dos anéis saem de uma semente. Os cinco universos fixos são raros.
- **A forma segue a gravidade**: onde ela empurra, os mundos se despedaçam (dá para ver o miolo quente nas fendas), perdem o ar, as nuvens e os anéis; onde quase não existe, ficam tortos como asteroides; onde é pesada, ficam redondos e lisos. Vale para os planetas de verdade e para os astros do céu. As estrelas seguem a mesma conta: invertida, o plasma se rasga em línguas; quase sem peso, incham, entortam e ficam vermelhas; pesada, encolhem e ficam branco-azuladas. No universo do jogador nada disso muda, e as armas e a semente só funcionam nele: o que se faz fora não estraga a casa. Rente à nave o chão volta ao normal, para bater com a colisão.
- **Onde aparecem**: longe e fora do rumo, com a seta no radar, e nunca durante a dobra: só entra quem quer.

## Anéis que não somem de perto, primeira missão curta e barra de progresso
- **Anel de perto**: cruzar o *plano* do anel ao lado dele, numa curva, já contava como erro e apagava a fila inteira, com o anel ainda na frente da nave. Agora ele só é perdido quando fica para trás (`r.fora`, em `game.js`), e um erro tira só aquele anel: a fila continua (`Aneis.pular`). Só nasce uma fila nova se o anel seguinte também não estiver à frente.
- **Rumo da fila**: em mundos de tamanho real a base fica a milésimos de radiano, e um limite antigo impedia a fila de virar para ela.
- **Primeira missão**: 20 anéis e uma plataforma a uns 4,1 mil u (a distância de 20 anéis), no lugar de um aeroporto a 8,3 mil u. Ao continuar uma partida, a base é marcada de novo na distância dos anéis que faltam.
- **Barra de progresso** (`avanco()`, em `missoes.js`): anéis, depois a distância até a base; em viagem, o caminho até o mundo. Anda em degraus de 5%, então o HTML não muda a cada quadro.

## Dobra que não prende perto do mundo
- **Caminho**: com o destino do outro lado do mundo, os anéis de viagem apontavam para dentro dele, e a nave caía de volta. Agora sobem de lado até o globo sair da frente (`montar`, em `missoes.js`).
- **Velocidade**: saindo de lado, o limite usa também o caminho já feito (`saiD`), não só a altura. A arrancada é a mesma em qualquer lugar: passa da luz em uns 6 s, também saindo de perto da Terra ou ao abrir uma partida salva. Abaixo de 1% da luz o mostrador fala em km/s, no lugar de "0,00c".

## Um anel à frente nunca se desfaz
- **Saindo da zona do planeta** a fila não é mais apagada: só deixa de crescer (`Aneis.seca`), e cada anel some depois que a nave passa ou o deixa para trás, sem custo. Só então aparecem os anéis de viagem. A dobra e o mergulho ainda apagam tudo.
- **Anéis de viagem** não são remarcados quando a nave sai da linha: só se ela der as costas ao próximo por 2 s. O último fica antes da zona do mundo, onde antes sumia na hora de passar.
- **Começo da missão**: a fila que já está à frente continua e vale para ela. **Anel com tempo** (mundos invocados) espera quando a nave está quase chegando.

## Meio da tela livre
- **Missão e progresso**: um cartão no estilo dos outros quadros, com a barra como uma linha de 3 px na borda de baixo. No celular ele fica na coluna da esquerda; só a lição da primeira missão é grande e central.
- **Marcas de planetas**: com o foguete ligado só aparecem o destino e o que está na mira. As outras voltam ao soltar (no celular, as 4 mais próximas).
- **"Sistemas normais"** não aparece mais: o aviso só vem quando há problema. No celular as mensagens ficam numa faixa fina no alto, o mostrador da dobra só aparece ao carregar ou quando algo a segura, e as falas dos rivais saíram.
- **Campanha sem placar**: rank, recorde, contador de boost, combo, nível e falas dos rivais só aparecem depois que a campanha termina ou no voo sem missões (`body.campanha`). Na cabine, o contador de anéis do vidro e do console segue a mesma regra.

## Manche do foguete (celular)
- No lugar do botão ▲, um manche com três posições: embaixo a nave para (no ar, paira, e o relógio espera), no meio é o voo normal, em cima é o foguete (e a dobra, no espaço). Ele fica onde o dedo deixou. Um toque simples tira a nave da parada e, daí em diante, alterna entre foguete e voo normal; para parar é preciso puxar até embaixo. Um puxão curto muda uma posição.
- A partida começa com a nave parada na pista. Ela só corre e decola quando o manche sobe; no PC, um toque no ESPAÇO basta e ela completa a decolagem sozinha (`e.espera`, em `pouso.js`).
- Na dobra ele fica roxo. Na primeira missão, uma seta amarela ao lado dele mostra o movimento até a primeira subida.
- A pausa não mexe nele. Ele desce sozinho no pouso, na doca, no recomeço, na chegada a outra estrela e enquanto a missão é explicada (`mchQuadro`, em `game.js`).
- Os avisos trocam "segure o foguete" por "suba o manche" (`Cena.cmd`).

## Som da interface — `js/som.js`
- Botões, abrir e voltar menus, chaves, controles deslizantes, roda de ações, navegação por teclado/controle e o manche (sobe e trava, desce e trava). O mouse passando por cima de um botão faz um estalo bem baixo.
- Tem contexto de áudio próprio, porque o do jogo fica suspenso na pausa. Dorme 2 s depois do último som. Segue o volume geral e "Som ligado". Para tocar: `Som.toca('toque')`.

## Da Terra até a Lua
- **Mostrar o destino** (`olhar`, em `missoes.js`): no começo da segunda missão a câmera vira para a Lua e aproxima, o jogo para e uma seta mostra aonde ir. Só acontece uma vez, nessa viagem (`st.guiaL`). Se a Lua estiver do outro lado da Terra, a seta mostra a direção no horizonte.
- **Marca do destino** (`#marcaMissao` e `.rmk.missao`): em todas as viagens da campanha, um anel dourado em volta do mundo, nome em cima e distância embaixo. Fora da tela, uma seta na borda.
- **Curva até o destino** (`curvaMissao`): enquanto o nariz não aponta para o mundo da missão, a dobra não passa de uma fração da distância até ele, para dar tempo de virar.
- **Anéis de viagem contam**: tocam, brilham, vibram e somam como os outros (`coletar`). Fora da zona do planeta, a fila só solta um anel depois de decidir se a nave passou por ele.

## Campanha de ponta a ponta: o que foi corrigido
- **Anéis em mundos de órbita rápida** (`prender`, em `rings.js`): o fim da fila anda junto com o mundo. Antes ficava parado no espaço, e o anel seguinte podia nascer a milhares de u dali. Os anéis de viagem também acompanham o mundo de saída e o de chegada.
- **Pouso** (`Pouso.passo`): a nave anda com o mundo antes de medir a altura. Em Trappist o erro era de 200 u, e a descida levava minutos.
- **Proteção e dobra** (`fechar`, em `bolha.js`): uma peça da proteção que ainda esperava a vez saía e não voltava. A proteção ficava "fechando" para sempre e a dobra não se formava, por exemplo saindo do Sol.
- **Chegada ao Abismo**: a dobra freia de longe quando o nariz aponta para ele (`Profundo.limite`) e acaba na borda, onde estão os anéis (`Missoes.beira`). No mergulho final ela entra normalmente.
- **Olhar livre**: com anéis à frente a mão guia a nave, mesmo sem o foguete e já no vácuo.
- **Netuno**: 18 anéis e nave carregada um pouco mais rápida. O relógio da campanha corre a 75%.

## Partida salva
- Sair no meio da conversa da missão: ela volta do começo (`l`, em `Missoes.guardar`).
- Sair em outra estrela: volta para o mesmo lugar. Ao abrir, esses mundos ainda estão desligados pela distância, então `ativo` não serve para saber se existem.
- Lugar estragado ou mundo que sumiu: recomeça na pista, sem perder a missão em que estava. O arquivo ruim fica em `elyPartidaRuim`.

## Fazenda, vilarejo, cidade pequena, cidade e metrópole
O campo da Terra (`terra` em `js/mundos.js`) devolve `por`, o porte do lugar, e `vila`. Vale para todos os níveis.

| Porte | `por` | O que tem |
|---|---|---|
| Fazenda | fora das manchas | casa, celeiro vermelho e silo sozinhos no campo, uma a cada ~500 u |
| Vilarejo | até .18 | **nenhum prédio**: casas viradas para qualquer lado, quintais, capela, moinho, caminhos de terra, roças em faixas e poucas luzes |
| Cidade pequena | até .5 | ruas, casas, um ou outro prédio de até ~18 u, igreja na praça e caixa d'água |
| Cidade | até .8 | prédios médios; a beira desce de porte e vira subúrbio |
| Metrópole | acima | torres e arranha-céus em degraus |

- **Chão**: em vilarejo, `aC.x` (`vCid`) vai negativo. O desenho das ruas exige valor positivo, então elas somem sem atributo novo; `js/planetas.js` pinta os caminhos e as roças. O sorteio das roças (`mod(x+2y,5)`) tem de ser igual ao de `js/paisagem.js`.
- **Malhas** (`js/paisagem.js`): `igrejas`, `moinhos` (a parte 7 são as pás, giradas na placa de vídeo), `caixas`, `silos` e `escadas`. Cada tipo é uma única chamada de desenho. `g.cx` é a caixa de batida.
- **Altura**: `Planetas.altoPredios` diz até onde as construções sobem; anéis e pouso usam. Mudou uma altura em `quarteirao`, mude lá. Em vilarejo dá para pousar entre as casas.
- **Som**: em vilarejo não há trânsito, sirene nem alarme.
- **Terreno que chega depois**: `alturas()` confere o chão perto da nave a cada 0,9 s; se ele ganhou detalhe, casas e árvores são assentadas de novo.

## Subida sem saltos, furacões na escala real e pouso no vilarejo
- **Troca de blocos do chão** (`js/mundos.js`, `js/planetas.js`): cada bloco leva também os números do nível acima (`B`, `Bq`, `Bn`). O vertex shader passa de um para o outro conforme a distância (`uMo`), e a troca acontece quando os dois já são iguais.
- **Rios e lagos de longe**: a malha guarda de que lado da margem está cada ponto (`T.rs`), então o rio continua inteiro na malha grossa; `uRi` só o afina. Rio e lago usam `vn3` direto: `vl` leva a .5, que é o meio do rio.
- **Cidades de longe**: povoados somem com a distância e ficam as cidades grandes, com a mesma forma. A média por região, que pintava países de cinza, saiu.
- **Furacões** (`js/meteo.js`): `PERTO` (raio 9 mil u, a 35–70 mil u) e `GIG` (raio 450 mil u = 300 km, a 1,2–3 milhões de u, no mar), visto do espaço. A espiral é pintada nas nuvens do globo (`uFu`, `uFg`).
- **Tornado**: a espera dentro do temporal caiu de 80–240 s para 30–100 s, porque a nave atravessa um temporal em cerca de 1 min.
- **Decolagem com casa no caminho** (`Paisagem.noCaminho`): sobe na vertical, como na base. No chão, as paredes param a nave.
- **Halo da Terra no Ultra** (`js/space.js`): é pintado antes do chão (`renderOrder` -55, chão -50). Depois dele, a milhões de u, a profundidade não separava os dois e o globo ficava com chuvisco branco.
- **Polo da Terra**: com a câmera no eixo y, a base do furacão virava zero e ele nascia no polo exato, onde o shader dava NaN (disco preto). `meteo.js` e o shader usam o eixo x nesse caso. As placas de gelo menores que o pixel viram a média.

## Relevo grande, água viva e raridades da paisagem

- **Formas grandes** (`formas` em `js/mundos.js`): serras de até 620 u, cânions com o rio no fundo, mesas e torres no deserto, picos na mata e no mar tropical, vulcões de 950 u. Ficam longe de aeroportos. Nos outros mundos, `S.alp` dá a altura das serras. O piloto (`nivelar`) olha 6 s à frente e nenhum anel nasce com uma serra entre ele e o próximo.
- **T compartilhado**: sortear um aeroporto novo reescrevia o ponto que estava sendo calculado. `portosDe` agora vem antes.
- **Saia dos blocos** abre um pouco para fora: some o pontinho preto no polo.
- **Cor da água** (`js/planetas.js`): três cores por lugar (rasa, média, funda). Trópico turquesa, temperado azul-esverdeado, polo cor de aço; rio de mata, de deserto, barrento ou de degelo. Nos outros mundos a cor do mundo varia por região.
- **Movimento**: a distância até a margem e o rumo da corrente saem da inclinação dos campos do relevo, sem malha nova. Ondas quebram na praia, o rio corre, a queda desce em véus brancos.
- **Cachoeiras**: nos rios de serra o vale desce em degraus de 62 u.
- **Mergulho**: na escala real a água rasa ia longe demais e a nave não entrava; a fundura agora cresce logo depois da praia e o mínimo caiu de 12 para 8 u. Rios continuam sem mergulho.
- **Raridades** (`js/colossos.js`): vulcão ativo, arco de pedra, fonte termal com gêiser, jato de gelo, árvore gigante, cristais e basalto. Cada uma só onde o lugar explica, sorteada pelo endereço, sem colisão nem texto. Nascem uma por vez, só perto da nave.
- **Anéis da missão**: subir 1 s com o propulsor preso ligava o supercruzeiro, que desliga a geração de anéis até a nave frear perto da base. Com a fila da missão valendo (`fx.fila`) não há supercruzeiro abaixo do teto da zona.

## A Terra vista de cima (`js/altura.js`)
- **Subida**: na Terra, com o foguete preso, a dobra só começa a se formar perto de 450 km. Acima do ar a velocidade é uma fração da altura (38% por segundo), então o planeta encolhe num ritmo constante, por uns 13 s. Os 30 s dentro do ar não mudaram. Soltar o foguete e apertar de novo pula a espera.
- **Câmera de fora**: conforme sobe, ela olha mais para baixo (até 66°) para o horizonte ficar 17° abaixo do centro, e o campo de visão abre 14°. Soltou o foguete: a vista fica. Mexeu nela: segue de onde está. A cabine não muda. Na prática é da Terra: em mundos de ar fino a dobra abre antes de a curva aparecer.
- **Som**: o lado de fora some com a altura, o piloto respira fundo aos 40 km e toca a música `altura` (fá maior, abre a cada acorde, um único tambor).
- **Tela**: placar, radar e botões se apagam na subida (classe `altura` no body, trocada uma vez) e voltam na dobra ou ao mexer na vista.
- **Terra**: borda do ar mais acesa; no crepúsculo, laranja, rosa e azul; à noite, linha azul e fio esverdeado; nuvens com luar (eram buracos pretos). De dia a Terra ofusca as estrelas.
- **Rota**: quando o destino está a pino, os anéis de viagem saem da Terra inclinados (42°), para o próximo anel e o horizonte caberem na mesma tela. Lá em cima a rota é refeita, reta.
- **Piloto automático**: com o destino a pino, ele tomava o próprio mundo de onde saía por obstáculo e dava voltas (`rotaAuto`).

## Serras com tamanho e Ultra mais leve
- **Serras da Terra** (`formas` em `js/mundos.js`): crista afiada, esporões e ravinas em cinco tamanhos, até ~2000 u (1,3 km). Eram curvas redondas de 400 m. Sobem ao longo de uns 2 km usando `T.vs` (o relevo sem o recorte miúdo da costa), senão viravam paredão. O miolo da serra não tem rio: um a cada 1200 u a fatiava em blocos.
- **Picos de mata** do litoral: em grupos e rasgados, não mais uma cúpula lisa por quadrado.
- **Neve e rocha** descem pelas cristas; a mata sobe pelas ravinas. A bruma fica no vale e o pico sai limpo.
- **Ultra, medido no teste de um PC com GTX 980** (limitado pela pintura do chão): blocos do chão do mais perto para o mais longe (`setTransparentSort`); pedras de 14 para 6 por quadrado e 180 triângulos em vez de 320; grama não ocupa vaga onde não nasce (era 1 milhão de triângulos até na neve); malha do chão um pouco menos densa (FAT 2,2). Nuvens e vento não mudaram.
- **Som**: contextos de áudio com folga maior (`latencyHint`): naquele teste o FPS subia com o som desligado.

## Simulador, testes, anéis em música e céu dos outros mundos
- **Modo simulador** (`js/simula.js`, ligado em Configurações → Controles, só com teclado/mouse/controle): a potência fica onde foi deixada (Shift, X, roda do mouse; no topo, turbo). W/S nariz, A/D inclinam as asas (inclinada, ela curva), Q/E leme. O mouse só gira a câmera. Abaixo de 38 u/s no ar ela estola: o nariz cai e a nave afunda até ganhar velocidade. Sem ajuda de altura sobre o chão. Com o piloto automático ou no pouso automático, vale a pilotagem de sempre.
- **Menu Testes** (Configurações → Jogo → Testes e diagnóstico, desde a v290): "Voo livre com tudo liberado" (`areia` em game.js: campanha dada como terminada, armas, sem relógio, nada é gravado) e "Testar desempenho", que agora leva a nave para um lugar pesado (`lugarPesado`: de dia, mata com cidade perto), voa sozinha e depois devolve a partida como estava.
- **Anéis em música** (`AudioFX.anel`): quatro melodias no tom da trilha. Cada anel toca o próximo pedaço; com 4, 8, 16 e 28 seguidos entram grave, acorde, segunda voz e brilho. 6 s sem anel recomeça.
- **Nuvens do Ultra não somem mais**: com o quadro acima de 22 ms por alguns segundos elas eram trocadas pelas leves, sem volta. Agora só ficam mais simples.
- **Céu de Marte e Vênus**: o alto do céu usa a cor do próprio mundo (o azul da Terra deixava Marte roxo) e há uma faixa de ar no horizonte visto de cima. Nuvens dos outros mundos vistas de cima perdem o detalhe miúdo (`uSu`), que virava granulado. Na Terra não muda nada.

## Estrada de anéis com assistente, nuvens que acompanham o aparelho e Ctrl no simulador (v289)

- **Nuvens (nuvens.js, `ritmo`)**: dentro da camada (250 a 900 u) o passe custava até 15 vezes mais que rente ao chão. A luz distante usa menos amostras e o vazio é pulado mais rápido. Em queda forte (acima de 32, 40 e 50 ms por quadro) o cálculo desce de grau, até 3, e volta sozinho. As nuvens nunca são trocadas pelas do modo leve por causa disso.
- **Estrada (game.js, "ESTRADA DE ANÉIS")**: a caminho do próximo mundo, o nariz é puxado para o anel seguinte (fila do planeta na subida, `Missoes.trilho` no espaço). Na dobra ele acompanha até as viradas grandes. Virar para longe por mais de um segundo larga a rota; apontar para um anel a retoma.
- **Simulador**: Shift sobe e Ctrl (ou X) desce a potência; no zero e devagar, continuar no Ctrl pousa. Na dobra, qualquer redução sai dela, e a potência cai a 60% ao sair, para não religar.

## Subida sem piscadas, música que se compõe, rostos e buraco negro com volume (v290)

- **Fogo na saída da atmosfera** (game.js, `fogoS`): cresce e some aos poucos, também na subida. Antes triplicava quando o nariz cruzava o horizonte. As nuvens do Ultra guardam a imagem anterior ao mudar de tamanho (nuvens.js, `preparar`): não há mais quadro granulado.
- **Música dos anéis**: a versão composta na hora foi retirada na v291 a pedido do jogador; valem as quatro melodias (seção acima).
- **Rostos** (povo.js, `EXPR`; missoes.js, `HUM`): dez expressões, a maioria das falas em neutro.
- **Destino da missão** (game.js, `mundoFoco`, `tampa`, `atrasDe`): em viagem de missão, a mira assistida e o radar só consideram o mundo da missão, e nada escondido atrás de um globo é marcado. Sem missão, as marcas ficam sempre, até na dobra.
- **Desempenho**: as nuvens se viram para o lugar da câmera, não para onde ela olha; o Sol é um disco pequeno com clarão macio, sem o halo grande.
- **Buraco negro** (discos.js): o disco tem espessura (`H`), somada com a conta exata em cada passo. O gás usa duas voltas que se revezam em todos os níveis: a versão antiga do Desempenho enrolava sem fim e virava chiado.

## Piscadas de um quadro (v291)

- **Partículas** (utils.js, `ShaderLib.points`): nenhuma passa de 6% da altura da tela; a que passaria fica transparente. Uma fumaça ou faísca rente à câmera cobria meia tela por um quadro.
- **Estrelas**: ponto redondo e macio em vez de quadrado duro, que mudava de brilho ao se mover.
- **Anel pego** (rings.js, `passados`): continua à vista até a câmera atravessá-lo.
- **Câmera nas montanhas** (game.js): a trava que a mantém fora do chão vale até o topo das serras (`rel.hmax`), não só até 460 u.
- **Bloco de terreno atrasado** (planetas.js, `nasce`): entra com a forma do nível de cima e se ajusta em 0,55 s.
- **Poeira espacial** (poeira.js): some aos poucos quando a nave anda mais de 8 u por quadro. Acima de 70 u por quadro os grãos eram sorteados de novo a cada imagem.

## Comando igual em celular, teclado e controle (v292)

- **Trava da missão** (`Missoes.fx.presa` / `fx.auto`): vale do toque na base até a missão ser aceita, por qualquer controle. `fechando()` cobre a freada depois do pouso, quando o manche soltava os freios (`Pouso.e.auto`) e a nave decolava antes da comunicação. No ar, com a próxima missão por contar, o foguete espera. Durante a trava também não abrem portal, piloto automático, casa nem pintura, e a roda aberta fecha.
- **Quem mexeu por último manda** (`Controle.ativo`, `Controle.meio`, `Controle.diz(pc, toque, pad)`): encostar na tela ou no teclado devolve o comando depois de usar o gamepad, e as dicas acompanham.
- **Parar no ar**: manche embaixo, X segurado ou LT segurado (`pairar`). X também freia no chão.
- **Desistir do portal**: o botão de pousar de cada aparelho (manche para baixo, Ctrl/G, B), além do X.
- **Janela sem foco**: as teclas são soltas; o foguete ficava preso ligado.

## Compatibilidade entre aparelhos (v293)

- **Toque**: com um menu, a roda ou o estúdio na frente o dedo é do menu (`menuNaFrente`); antes ele pilotava por trás e travava a rolagem. `perdidos()` solta dedos cujo fim não chegou; `lostpointercapture` faz o mesmo no manche.
- **Gesto de voltar** (Android, iOS): pausa ou fecha o menu aberto (`guardarVolta`/`popstate`). No menu principal, sai.
- **Gamepad**: sem o mapeamento "standard", `ler()` converte a ordem crua do Linux (gatilhos e direcional como eixos). Vários ligados: vale o último usado. Desligou em uso: pausa. Analógico gasto não desliga o piloto automático. Também pula a abertura, adianta o final e responde ao aviso de gráfico pesado.
- **PC**: botão clicado não guarda o foco (Enter/Espaço o apertavam de novo); botão direito solto fora da janela desliga o foguete; `Utils.dente` iguala roda do mouse e touchpad; setas e Enter usam a roda de ações; em notebook com tela de toque, o dedo não prende o mouse.
- **Teclado ligado a tablet** (`Controle.tec`): vale como PC até tocar na tela.

## Nuvens leves com lados (v294)

Cada nuvem do Desempenho e do Médio era uma foto só num cartão virado para a câmera: ao passar perto, a mesma face girava junto com a nave. Agora `nuvsprite.js` esculpe duas nuvens em 3D (Worker, uma vez, fora do caminho do jogo) e as fotografa de 16 lados e de cima. O cartão continua de frente para a câmera, mas o shader escolhe o lado pelo ângulo entre a câmera e os eixos fixos da nuvem e mistura os dois lados vizinhos; a vista de cima gira ao contrário do cartão e fica parada no mundo. Metade das nuvens é espelhada. Textura: 1536×1728 (era 768×768).

## Nuvens leves por baixo e por dentro (v295)

- **Duas peças por nuvem** (`NuvSprite.geo`, `CARTAO`): o corpo fica em pé para quem está de lado ou embaixo (inclina 20° no máximo) e só vira a vista de cima para quem está acima; a base é uma peça deitada, imóvel, que só aparece de baixo. Antes o cartão único se levantava quando a nave passava por baixo.
- **Ordem**: `ordenar()` (planetas.js e nuvleve.js) desenha da mais distante para a mais próxima, refeita a cada 60 u andados. Antes as próximas vinham primeiro e as de trás eram pintadas por cima.
- A rotação de cada nuvem passou a ser gravada na matriz da instância: sem ela os eixos eram os do planeta e a base saía torta.

## Nuvens leves de perto (v296)

- **`js/nuvperto.js` (`NuvPerto`)**: de longe a nuvem continua uma foto num cartão; de perto (até ~1 400 u no celular, 2 000 u no PC) ela vira as próprias bolotas com que foi esculpida (`NuvSprite.bolas`, desenhadas com `NuvSprite.floco`), cada uma parada no seu ponto do céu. Qualquer cartão tem de girar ou deitar para mostrar outro lado; as bolotas não. Usada na Terra e nos outros mundos com nuvens (Médio e Desempenho).
- A troca é gradual e a distância é a mesma para nuvem grande e pequena: assim toda bolota está à frente de toda foto e a ordem não se quebra. As bolotas são ordenadas da mais longe para a mais perto.
- **Custo** = área pintada. Limites: 3 nuvens no celular e 6 no PC (menos quando a qualidade automática baixa), poda das bolotas quase escondidas em outras (`PODA`) e sumiço das que estão coladas na câmera.

## Gráficos avançados: o nível "Opcional" (v297)

- **`js/grafico.js`**: lista de opções (`GRUPOS`), valores em uso em `Cena.op`, tela em Configurações → Vídeo → Gráficos avançados. Mexer em qualquer opção troca `Cena.modo` para `'opcional'`: aí nível, resolução, nuvens, bloom e path tracing **não se ajustam sozinhos** (vigia.js, brilho.js, traco.js e game.js conferem o modo).
- **Visual** (Cartoon/Normal → `Cena.cru`) e **Renderização** (Simples/Avançada → `Cena.ultra`) são independentes. Desempenho = Cartoon + Simples, Médio = Normal + Simples, Ultra = Normal + Avançada; Cartoon + Avançada só existe aqui. Bloom e câmera realista também funcionam na Simples.
- Só o que foi tocado é guardado (`elyOpc`). Opções com `vivo` mudam na hora; as outras mostram "Recarregar para aplicar" (a partida continua).
- **Prova** (`elyProva`): todo gráfico novo, inclusive um nível pronto, fica em prova até somar 10 s de jogo. A marca já nasce como "travou", porque navegador morto ou PC reiniciado não gravam nada; se ela sobrar, a abertura seguinte volta ao gráfico anterior. Não contam como travamento: o nosso recarregar (passe de 20 s no `sessionStorage`), F5, fechar, trocar de aba ou de app (`pagehide`/`visibilitychange`), a não ser que a imagem já estivesse parada. Oito quadros seguidos acima de 0,5 s em prova também desfazem a troca.
- **Peso**: barrinhas = estimativa (`peso` de cada opção). "Medir neste aparelho" desenha a imagem parada com e sem cada parte e mostra os ms de verdade.

## Jogabilidade: assistente de anéis e piloto automático (v298)

- **Assistente de anéis** (`cfg.anel`, ligado de fábrica): puxa o nariz para o próximo anel na viagem e na dobra ("estrada de anéis", game.js) e alarga os anéis depois de erros seguidos (`Aneis.assiste`). Desligado, a mão faz tudo.
- **Piloto automático** no menu é o mesmo da tecla P. Marcado antes de voar ou com a nave presa, espera (`pilPede`) e liga assim que ela fica solta. Não é gravado entre partidas.
- A chave "Missões" saiu das configurações: voo sem missões é o "Voo livre com tudo liberado". Quem estava com ela desligada volta a ter missões.

## Chão mais leve no celular (v299, medido num Galaxy A17)

- O teste do aparelho mostrou limite de placa de vídeo: ~15 FPS com tudo, 75 a 85 sem o 3D, e ~58 sem os materiais transparentes, que incluíam o chão.
- **Chão sólido** (`cuidar`/`andar` em planetas.js): abaixo de 4 000 u, fora do Ultra, o material do chão vira opaco (`mat.transparent = false`). Ele é desenhado do perto para o longe e antes do céu, e o que fica atrás dele não é calculado. A imagem é a mesma, ponto por ponto.
- **Ruído em textura** (`uNo`): no Desempenho e no celular, `vn()` lê uma textura de 256 × 256 em vez de sortear oito cantos. O relevo não muda; as manchas de flores e capim ficaram em outros lugares.
- **Teste do aparelho**: "sem o chão" agora tira os blocos do relevo (antes tirava só a bola, que nem é desenhada de perto), "sem nuvens" inclui as nuvens de perto e "sem nada transparente" não leva mais o chão junto.

## Processador mais leve (v300)

Com o chão leve (v299), o A17 passou a ser segurado pelo processador (~14 de 20 ms por quadro). Nada aqui muda a imagem (comparado ponto por ponto).

- **`js/juntar.js`**: objeto escondido não recalcula a posição (o galho é refeito quando reaparece); as peças da nave paradas em relação ao casco ou à asa, com o mesmo material, viram uma malha só (fora do Ultra). Se uma peça muda de posição, material ou visibilidade, sai do grupo no mesmo quadro (`Heroi.junta._()` mostra a contagem).
- **`enxuto`** (planetas.js): do segundo bloco de chão em diante, só os ajustes daquele bloco vão para a placa.
- **Nome do alvo** (`#target-marker`): na borda direita o texto vai para dentro da tela.

## Água fora do lugar (v301)

- **Picos de pedra** (mundos.js, `formas`): o pico afasta o rio e o lago que estavam embaixo dele; antes a correnteza subia pintada pela encosta.
- **Mar raso dentro do continente** (`terraNat`, M > 0): já nasce fundo e marcado como água de dentro (`lago > 0`), e `doce` (planetas.js) dá a ele a cor do lago vizinho. Era o borrão ciano ao lado da água escura. O mar aberto e a costa não mudam.
- Lagos escurecem com a distância aos poucos (era uma troca brusca a ~3400 u).

## Abrigo das operárias, manche e desenho do anel (v302)

- **Abrigo** (casco.js): ao parar numa base, uma caixa com quatro vagas sobe do piso ao lado da nave, a porta enrola e as navinhas saem uma de cada vez; no fim cada uma volta para a sua vaga, a porta fecha e a caixa desce. `sv.sobe` → `sv.abre` → `sv.k`, na volta ao contrário. O lugar é escolhido onde o piso é plano (`porAbrigo`).
- **Manche do celular**: só `Missoes.fx.solta` (chegando na base, com ela à frente) baixa o manche. Antes era `semTurbo` na fase "Pouse na base", e a tosse do motor danificado também liga `semTurbo`: o manche caía a cada tosse. O aviso de motor danificado se repete a cada 25 s de foguete.
- **Desenho do anel**: `.anelI` no quadro de anéis e `#missao.temAnel` no cartão da missão, só CSS.

## A Terra vista do avião (v303)

- `js/campos.js` cobre as planícies da Terra com quadras de 770 m cercadas por estradas de terra. Cada quadra vira talhões sorteados: pasto, lavoura, canola, terra arada, palha com fardos, mata, plantio redondo irrigado, pomar, arrozal, flores, usina solar, estufas, açude e pedreira. Há cercas vivas, mata na beira dos rios, sítios com campo de futebol, rodovias com carros, galpões nos cruzamentos e turbinas eólicas girando.
- A mesma conta roda na placa (cor do chão) e no processador (árvores, casas, fardos, capim). `CONTA` vem antes das flores e do outono, que não são calculados debaixo da lavoura; `PINTA` vem depois. De muito longe os talhões cabem num pixel e a cor volta à da região.
- **Países que mudavam de forma na chegada em dobra**: os blocos do globo só se dividiam bem perto, e no Desempenho cada bloco tem poucos quadrados. Os três primeiros níveis agora se dividem bem antes (`CEDO`, em planetas.js), quando a Terra ainda é pequena na tela.

## Pontes (v304)

As rodovias agora vão até a margem dos rios (`rodovia` e `ASFALTO`, em campos.js) e uma ponte liga os dois lados (`pontes` em campos.js acha o trecho de água; `ponte` em paisagem.js monta). O tabuleiro tem um leve arco, guarda-corpo e pilares; vão acima de 130 u ganha torre com cabos. Margens com desnível grande ficam sem ponte. A ponte não tem batida: dá para passar por baixo e por cima.

## Florestas densas, ferrovia, energia, barcos e barragens (v304)

- **Floresta**: `floresta` (campos.js) desenha manchas de contorno solto fora das lavouras, também nas encostas. De longe ela é só cor no chão (copas claras e escuras); perto da nave entram grupos de copas (`matas`, 105 triângulos por grupo no Desempenho) e, em volta dela, árvores inteiras. O teto de grupos muda com o nível gráfico.
- **Ferrovia**: uma a cada 7,7 km, com brita e trilhos pintados, ponte de treliça nos rios e um trem no próprio horário (`trem`). Ele segue a tabela de horários, não a nave. Onde o trilho some na serra, os vagões estão no túnel.
- **Linhas de energia** (`energia`): torres a cada 287 u com seis fios; nada perto de aeroporto ou cidade. **Barcos** ancorados no meio dos rios, com a proa na correnteza. **Barragens** de comportas em rios de até 320 u.
- O chão parou de calcular a areia da praia longe da praia, e o relevo miúdo debaixo de lavoura e mata.

## Nada aparece de estalo (v305)

Árvores, casas, prédios, pontes e o resto de `js/paisagem.js` são postos em lotes em volta da nave. Antes, cada lote novo surgia pronto. Agora:

- Cada peça leva, no canto livre da matriz (`instanceMatrix[3].w`), a distância até onde ela existe: `máx + 4096·mín`. Negativo = peça esticada (ponte, fio, trem, barco), que engorda sem encolher no comprimento.
- O shader (`CRESCE`) aumenta a peça do nada até o tamanho dela nos últimos ~16% dessa distância, com um pequeno sorteio por peça.
- `uOff` = quanto a câmera se afastou do meio do lote à mostra. O que ainda não foi gerado nunca chega à parte visível: na troca do lote, a imagem não muda. Voando muito rápido, o alcance encolhe aos poucos em vez de piscar.
- O lote é refeito a cada 12–13% do alcance e mira onde a nave estará quando ele ficar pronto.
- No Ultra, árvore detalhada e simples existem juntas na faixa de troca, e os grupos de copas encolhem onde as árvores inteiras crescem.
- Quem puser peça nova: ajuste `LI` (alcance) antes de `poe`/`vao` se ela só existir perto.
- **Rastro do Sol na água (Desempenho)**: faixa de luz do Sol até o horizonte, dourada quando ele está baixo. É uma conta só para a água, no shader do chão (`planetas.js`), que reaproveita o desenho de onda já calculado; some com tempestade, gelo e nuvem na frente.

## Efeitos leves (v306)

Só mudam cor ou posição do que já é desenhado (nenhum objeto a mais, nenhuma passada extra):

- **Todos os níveis**: bruma que acende na direção do Sol (antes só no Ultra); lâmpada vermelha que pisca no alto das torres de energia à noite (parte `4.25` da malha; cresce com a distância para não sumir).
- **Desempenho e Médio**: árvores balançando com o vento (`VS` em `paisagem.js`, onda sem ruído); faixas de vento em pasto e plantação (`talhao` em `campos.js`, frequências inteiras em 253000 u); folhas acesas contra o Sol; Sol piscando nas janelas (conta só o rumo, não a altura).
- **Desempenho**: rastro da Lua na água, à noite. `Planetas.uLua` = direção da Lua com tamanho igual à fase: lua nova não deixa rastro.

## Cidades com planta (v306)

`js/cidades.js` guarda a planta em JS (prédios, `cidade` em `paisagem.js`) e em GLSL (`CHAO`, ruas pintadas em `planetas.js`): a mesma conta dos dois lados. Mudou um, mude o outro.

- **Ruas**: grade reta, toda rua vai de avenida a avenida. O Christian recusou ruas em curva ("formato de onda") e ruas que não levam a lugar nenhum: não voltar a isso. As avenidas seguem as linhas dos campos, então rodovia, ferrovia e estrada de terra entram na cidade como avenidas. Na beira o asfalto vira terra e some.
- **Zonas** (`bairro`): indústria junto da rodovia e da ferrovia; ricos e pobres em regiões; o resto é centro e classe média. A altura dos prédios vem de `cid` (centralidade) e `por` (porte). Cidade pequena não tem arranha-céu; vilarejo só tem casas na beira da estrada de terra, roças atrás e capela.
- **Relevo** (`mundos.js`): `T.pl` alisa o terreno de cidade (as cristas somem, as margens ficam suaves), a cidade para no pé da serra e longe de cachoeira. Encosta acima de ~28% fica sem quadra. Ladeira nos piores 10%: de 22% para 11%.
- **Retalhos** (`inteira`, em `mundos.js`, v307): serra, rio e aeroporto cortam a cidade e sobrava rua com trânsito no meio do nada. Uma grade de 180 u confere o que sobrou: pedaço estreito, pequeno ou solto some inteiro. Só vale para malha com menos de 700 u entre pontos.
- **Trânsito**: pintado (carros de dia, farol e lanterna à noite; de longe, faixas de luz branca e vermelha). Também na rodovia (`rdL`, em `campos.js`).
- **Longe**: telhados pintados onde não há mais casas de verdade.

## Tráfego aéreo (v306)

`js/ares.js`: jumbo, jato, turboélice, jatinho, monomotor, balões e dirigíveis, uma malha instanciada por tipo, 1 u = 1 m. As rotas são retas e próprias (não seguem a nave). No aeroporto mais perto há aviões parados e dois que pousam, taxiam, esperam e decolam (`opera`); com a nave na pista, eles esperam. Balões só de dia; balões e dirigíveis ficam em lugares fixos. Metade dos aeroportos tenta ter cidade ao lado (`cidadeDoPorto`), se o terreno deixar. Os aeroportos não mudaram de lugar.

O trem (`trem`, em `paisagem.js`) dava erro a cada quadro onde o número da linha era negativo: corrigido com `mod`.

**Grupos de copas (v307)**: `gMataG` tem base fina, barriga, ombro e topo; metade da normal vem do meio da copa (redonda com poucos triângulos); a fração de `aParte` dá o tom de cada árvore.

## Gravação de cenas (v308)

`js/diretor.js` (só com `?diretor`) + `ferramentas/gravar.js`: trailers e cenas quadro a quadro, com roteiro, câmera por chaves, 1ª pessoa, clima, eventos e a música dos anéis. Guia: `docs/GRAVAR.md`. O que é guia de missão na cena 3D (base, seta) tem `name = 'guia'` para o diretor poder esconder.

## Tempestades e aurora (v310)

**Tempestades** (`js/tormenta.js`): cada bioma tem as suas. Deserto: areia · savana e semiárido: terra vermelha · gelo, tundra e alta montanha: nevasca · perto dos polos com céu aberto: neve soprada · temporal temperado: granizo · beira do frio: chuva congelada. Têm lugar no mapa, andam com o vento e chegam com uma parede visível de longe (areia, terra e nevasca). O que cai vai para `weather.js` (`vt` = empurrão do vento), a força para `vento.js`, a cor e a névoa para `space.js`. A chuva comum só vira neve onde é frio. `Espaco.forcarClima(1, null, 'areia')` força uma.

**Aurora** (`js/aurora.js`): cortinas de 95 a 320 km de altura num oval em volta de cada polo frio (eixo y, o mesmo dos biomas). A mesma malha serve do chão, à noite, e do espaço; só acende no lado escuro. De longe o planeta a recorta por conta no shader, porque a profundidade não tem precisão para isso.

## Proteção contra manchas pretas (v313)

`js/protege.js`: todo shader de cor passa por ele antes de compilar. `pow`, `sqrt`, `log`, `asin`, `acos`, `normalize` e parecidas viram versões que sempre dão um número. `ruim(c)` diz se a cor está estragada e `limpa(textura, uv)` usa o vizinho bom mais próximo; estão onde a imagem é guardada para o quadro seguinte ou vai para a tela. Etapa nova que leia ou guarde quadros deve usar as duas. No Médio e no Desempenho o chão estragado recebe a cor do ar.

## Sons dos lugares (v316)

`js/sons.js` olha onde a nave está e a hora, e pede a `audio.js` duas coisas: **camadas** contínuas (`AudioFX.lugar`: cidade, mar, rio, insetos, vento fraco e vento forte, árvores balançando, furacão/tornado, areia, neve, granizo) e **vozes** soltas (`AudioFX.voz`: pássaros, gaivota, galo, cachorro, sino, buzina, obra, metrô, águia, cascavel, duna, coruja, lobo, geleira, trovoada, destroços...). As taxas em `sortes` são vezes por minuto; os volumes das camadas ficam em `VOLL`. Tudo sintetizado. Na nave: vidro da cabine (`vidroAbre`/`vidroFecha`, no tempo da animação de `contempla.js`), trem de pouso e motor parando e partindo. Na cabine, com o vidro fechado, o som de fora chega abafado.

## Vento nas alturas e nas montanhas (v316)

Regra: **montanha tem vento forte, e o vento cresce com a altura**. `js/alturas.js` calcula `Alturas.estado.k` (0 a 1: altura da nave + relevo alto embaixo, sumindo onde o ar acaba) e `monte` (só o relevo). Som, empurrão de lado, tremor da nave, árvores da montanha e os fiapos de ar na tela saem todos daí. Vale em todo mundo com ar; o relevo conta só na Terra.

## Montanha, nuvem de vale e pássaros (v317)

**Alta montanha** (`planetas.js`, `alp`): a neve não segura em parede íngreme; sobra rocha escura, a sombra recebe menos luz do céu e o relevo miúdo ganha volume. **Nuvem de vale** (`nuvens.js`, `uVal`, só no Ultra): bancos macios a meia encosta (`Alturas.estado.vale`), levados pelo vento; perto da serra há menos nuvem comum, para o vale não virar branco total. **Pássaros** (`vida.js`, todos os níveis): bandos em V baixos e altos, revoadas de centenas que ondulam e águias girando na serra; a maioria nasce à frente da nave. Sentem o vento: derivam, voam contra ele, baixam e sacodem; em vendaval e furacão a maioria desce e se abriga (`F`, `abrigo`).

## Morros perto dos aeroportos (v318)

**Forma** (`mundos.js`, `morro`): três tamanhos de crista dão cumes desiguais e ravinas aos morros baixos, sem mexer em pista, rio, lago ou cidade. O eixo da pista vira um vale aberto, para não haver paredão na cabeceira. **Cor** (`planetas.js`, `hA`): rocha e neve dependem também da altura real; morro baixo fica verde, com rocha só onde é íngreme. `alturas.js` usa a mesma conta para o vento de montanha.

## Sombras sem path tracing (v319)

O mapa de sombra (`sombra.js`) agora é lido direto pelo chão, pela pista e pela grama (`sombrau.js`, `sombraSol`); com path tracing ligado, quem o usa continua sendo `traco.js` (nunca os dois). Padrão: Desempenho e celular sem sombra, Médio 1024, Ultra 2048; a opção **Sombras** vale em todos os níveis, e no cartoon a borda é dura. **Cor** (Ultra): o mapa guarda a cor de folhas e cristais (`userData.furo.cor`), e a luz que os atravessa pinta o chão; com Sol baixo a sombra puxa para o violeta. Se o Ultra pesar, o mapa cai para 1024 em vez de sumir. Custo medido na RTX 3050 a 720p: Médio +0,7 ms, Ultra +1 a 1,8 ms por quadro. Para um objeto fazer sombra: `if (SombraU.on) o.layers.enable(4)`.

## Path tracing: ambiente e vidro (v320)

O cubo de ambiente do reflexo da nave (`Reflexo.cubo`) entra em `traco.js` (`tCb`, `uVM` = câmera → mundo). O raio que não bate em nada, ou sai da tela, traz dali a cor do céu, da serra ou do chão (nível de mipmap 4), e o reflexo da água continua fora da tela em vez de sumir. O cubo não tem árvores, prédios nem pista (camada 1) e precisa de "Reflexo na nave" ligado; sem ele, tudo funciona como antes. **Vidro**: janelas de prédios e do aeroporto gravam alfa .7 e recebem um raio de reflexo; alfa no Ultra: menos de .6 = anel (sinal), .6 a .97 = vidro, .98 a 1 = água e poça.

## Postes que iluminam (v321)

**Luz** (`emissao.js`, `uPo`; Ultra com path tracing): à noite, os 12 postes mais próximos (`Paisagem.postesPerto`) iluminam parede, telhado, árvore e nave, só para baixo; o chão já tem o círculo pintado. O último da fila entra apagado, para nenhum acender de estalo. **Vilas**: cada círculo de luz tem o seu poste (`postear`, em `paisagem.js`, com o mesmo sorteio do chão em `cidades.js`). **Emenda**: o círculo some antes da esquina, onde a divisa entre duas ruas o cortava em linha reta (todos os níveis). **Vidro**: o alfa da janela é só .7 ou 1; valores do meio viravam água no contorno. Em foto de teste com o tempo parado, os postes demoram a aparecer: o lote cresce com o relógio do jogo.

## Path tracing: metal, alcance e sombra das luzes (v322)

Três opções do grupo Luz, **ligadas de fábrica no Ultra** e com chave nos gráficos avançados (mudam na hora; precisam do path tracing). **Reflexo no metal** (`metal`): a nave (alfa .9, `MARCA_METAL` em `reflexo.js`, metal ≥ .4) e as chapas cinza-azuladas do aeroporto (alfa .82, `pista.js`) recebem o mesmo raio de reflexo do vidro, tingido pela cor da peça. **Alcance** (`alcance`): luz rebatida e sombra do relevo vão até 4000 em vez de 1400, com 15 e 60 passos em vez de 9 e 36. **Sombra das luzes** (`sombraLuz`): `chega`, em `emissao.js`, anda pela tela até o poste ou motor; só o que está na tela faz sombra, e o círculo pintado no chão não muda. Custo medido no Ultra a 720p (RTX 3050), aeroporto de dia e vila à noite: até +0,2 ms com as três.

## Faróis só na costa e menos pássaros (v323)

**Faróis** (`beiraMar`, em `paisagem.js`, Ultra): antes bastava o chão ser baixo, e planícies longe do mar ganhavam dezenas deles. Agora só onde há mar a uns 130 do ponto, em metade dos trechos de 1600 e com um quarto da chance. As listras (parte 6) caíam na regra do clarão da torre de TV (parte 5) e piscavam em branco; agora são vermelhas e fixas. **Pássaros** (`vida.js`): de 16 para 9 bandos no máximo (Ultra e Médio) e de 8 para 6 no Desempenho e no celular; o que fica para trás espera de 8 a 30 s antes de voltar, nasce a 850–1100 de distância (v324; ali é um pontinho), fora do caminho da nave, e cresce em 3 s em vez de surgir pronto.

**Mapa da missão** (pausa e tela de aceitar, `mapa` em `missoes.js`, v323): no mundo da missão, o planeta virou um horizonte grande e a área da missão tem o dobro do tamanho. O ângulo entre a nave e a base é só ilustrativo (.9 a 1.5), para os dois textos nunca se encostarem; a distância certa é a escrita.

## Anéis sem gomos piscando (v324)

De longe a profundidade guardada pela placa não separa o anel do planeta: cada triângulo do anel ganhava ou perdia por arredondamento, e gomos inteiros piscavam na borda de Saturno. Em `discos.js`, o anel vem um fio para a frente (1.5e-6) e o trecho atrás do planeta é cortado por conta exata (raio da câmera × esfera). Vale para todos os anéis. No Diretor, `passaros: false` numa cena deixa o céu sem bandos.

## Sombra da cidade vista do alto e prédios novos (v325)

**Sombra ao longe** (Ultra, path tracing): três coisas a apagavam. (1) O mapa do Sol só ia até ~285 da câmera: `Sombra.longe` desenha um segundo, de 2800 de lado, só com o que não anda (camada 5), a cada 40 quadros ou 260 de caminho; `Sombra.aliviar` o tira primeiro se pesar. (2) O desfoque tinha tamanho fixo na tela e dissolvia a sombra de um prédio distante: agora encurta com a distância (`mBorra`, só na sombra). (3) De longe a profundidade é grosseira e a inclinação calculada com pontos vizinhos virava ruído: `normalE` mede com pontos mais afastados. A sombra distante também é mais escura, porque a bruma a clareia. **Prédios** (`paisagem.js`): as janelas acendem por andar, poucas no fim da tarde e com brilho variado (de longe, a média, sem chuvisco); o vidro reflete o laranja do pôr do sol e tem três tons; cada prédio tem a sua pintura e os telhados têm máquinas.

## Rodovias que ligam as cidades (v326)

**Leito** (`rua`, `perfilRua`, `leitoRua`, em `mundos.js`): as linhas de rodovia e ferrovia dos campos ganharam um perfil próprio, tirado do chão natural a cada 200 u, com rampa de projeto de 5,5% (ferrovia 3%). O chão embaixo é cortado ou aterrado até ele na mesma função que gera o relevo, como nos aeroportos. Perto dos cruzamentos a rampa pode subir um pouco (até uns 9%; o pior ponto medido foi 11%), porque a estrada se acerta com a altura da que cruza. Aterro acima de ~25 u vira viaduto, corte acima de ~52 u vira túnel, água vira ponte. Só existe o pedaço que liga dois lugares (`trechoRua`: cruzamento ou cidade); o resto some inteiro.

**Aviso ao shader**: `T.lago = -4` quer dizer "aqui não se pinta estrada" (debaixo de viaduto, em cima de túnel, trecho que não existe, aeroporto). Quem lê `lago` só pode testar "menor que".

**Tipos** (`tipoRua`, a mesma conta em `rodovia`, em `campos.js`): estadual simples, duplicada com canteiro e duas faixas por lado, e estrada de terra. Na cidade todas viram avenida. Rotatória onde duas se cruzam fora da cidade.

**Na beira** (`estradas`, em `paisagem.js`, a partir de `Mundos.via`): placas, pórticos, radares, canteiros de obra com máquinas, postos, pedágio (só na duplicada), adutora com reservatórios na entrada da cidade e linha de alta tensão ao lado da rodovia, que termina em subestação. `LIMPO` guarda os lugares sem árvore. Prédios em obra com guindaste ficam em `cidade`. Rio largo ganha hidrelétrica (`gUsina`) nas linhas de barragem; o nível da água é o mesmo dos dois lados.

**Correção antiga**: `Campos.em` media a distância às rodovias de linha c no lugar errado, e nasciam árvores e capim em cima delas.

## Emendas das rodovias e pinheiros da neve (v327)

**Largura do leito** (`rua`, em `mundos.js`): o nivelamento usava `LX`, que vale 0 no nível mais fino, mas a malha desenhada tem quadrados de 37 u. A faixa plana saía mais estreita que um quadrado: o chão cedia antes da ponte, o morro entrava na boca do túnel e a rotatória saía cortada. Agora conta no mínimo 37. Ponte, viaduto e túnel são decididos no eixo da via (`via`), igual para o chão e para as peças. A ponte avança 2 trechos sobre a estrada e o túnel tem uma galeria de 56 u antes do morro. Onde falta um braço na rotatória, `lago` cresce em linha reta a partir de -2.1 (o corte no shader), e a borda sai reta.

**Adutora**: mede o chão da linha inteira antes de montar. O cano nunca encosta nele, passa reto por cima da água, com pilares, e entra na terra onde acaba.

**Pinheiros da neve** (`gNevado`, `nevados`, em `paisagem.js`): antes nenhuma árvore nascia acima de .42 de altura nem na neve. Agora há pinheiros ralos e tortos a partir de .5, ou além de .66 de latitude, em manchas, até o limite da serra; de longe viram o pinheiro simples.

## v328: veículos com volume, fazendas, helicópteros e mar

- **Veículos** (`js/veiculos.js`): carros, picapes, motos, ônibus, carretas, caçambas e tanques em 3D até `Campos.PERTO` (900 u no Ultra, 680 no Médio, 480 no Desempenho, 380 no celular). Seguem o leito de `Mundos.via`, por isso passam por pontes e viadutos e contornam as rotatórias. Mais longe, e nas ruas residenciais, continuam pintados no chão. Não há memória: a posição é função do relógio.
- **Trânsito**: cada via e sentido é livre, normal ou congestionado (`transito`). A posição passa por uma curva (`fila`) que aperta os carros no ponto de lentidão. Piora com o Sol baixo e alivia à noite.
- **Luzes**: farol e lanterna com brilho visível de longe e facho no asfalto, só à noite.
- **Fazendas**: parte dos sítios tem colheitadeira, trator com roçadeira ou com grade; poucos têm pista de terra, hangar e avião agrícola (`Campos.pistaAgro`). Todos saem, trabalham, voltam e ficam parados a maior parte do tempo; à noite não saem.
- **Helicópteros**: helipontos em aeroportos, no alto de alguns prédios e nas plataformas. Sobem, dão uma volta e pousam no mesmo lugar.
- **Mar**: porta-contêineres gigante, petroleiro, plataformas de petróleo e, raramente, um petroleiro adernado com mancha de óleo.
- **Sons** (`Sons.passantes`): carro, caminhão, moto, trator, avião, helicóptero e trem soam quando passam perto, do lado em que estão; o trem apita; fila buzina.
- **Distância direta**: na matriz da peça, canto [15] acima de 9e6 quer dizer `1e7 + distância`, sem o desconto do lote (`cresce` em `js/paisagem.js`).
- **Correção**: o capim nascia na rodovia fora da terra de cultivo (`Paisagem.naRua`).

## v329: hora sorteada e relógio

- **Hora da partida** (`sortearHora` em `js/game.js`): cada partida nova começa numa hora diferente, cerca de 80% de dia e 20% de noite. `?hora=21` escolhe a hora; com `?diretor` a luz fica a de sempre.
- **Relógio** (`Espaco.relogio`): hora solar do lugar embaixo da nave (12h = Sol no ponto mais alto) e a data do navegador, no painel da direita e na tela VOO da cabine. O dia do jogo dura 25 minutos. No espaço, o relógio guarda a última hora.

## v330: hora, clima e mapa do tempo no menu Testes

- **Onde**: Configurações → Testes (`js/tempoteste.js`). Controle deslizante da hora do dia, atalhos de horário, clima e mapa do tempo.
- **Clima**: "natural" deixa cada lugar com o seu tempo; os outros valem no planeta inteiro até voltar ao natural. `Espaco.forcarClima` ganhou o nublado separado da chuva, e `Meteo.forcar` faz as nuvens obedecerem.
- **Mapa do tempo**: as tempestades locais que já existem (`meteo.js`, `tormenta.js`) em volta da nave, com norte em cima, em 40, 160 ou 800 km. `Tormenta.em(x, y, z)` diz o que há num ponto qualquer.
- **Trazer furacão**: `Meteo.trazer` procura mar a até 40 km da nave.

## v331: voo livre, painel de missões e "Liberar tudo"

- **Começo livre**: a partida nova começa sem missão e sem relógio (`st.ac` em `js/missoes.js`: missão aceita ou não). `Missoes.on` diz se a campanha existe; `Missoes.vivo`, se há missão valendo.
- **Aceitar**: ao chegar na área da missão fixada a conversa abre sozinha, com "Aceitar missão" e "Agora não"; ou pela pausa → Missões. Na primeira, a área é uma coluna de luz à frente da pista (`marcar`); nas outras, o mundo de destino. Depois de cumprir uma missão, a próxima é oferecida na base, e dá para recusar.
- **Fixar** (`st.fix`): a seta aponta para a missão fixada. Solta, nada aparece na tela e nenhuma chamada abre.
- **Limite da área** (`vigiar`): só vale nos anéis e no pouso, nunca em viagem. Sair do mundo, subir demais ou se afastar 4 mil u além do ponto mais perto da base abre uma contagem de 15 s (`PRAZO`); no fim, a missão é cancelada e pode ser aceita de novo. Voltar para a pista não cancela.
- **Relógio**: só corre com missão valendo, durante os anéis. Em voo livre ele some e a batida não acaba com a partida.
- **Partidas antigas**: quem estava no meio da campanha continua na mesma missão, já aceita.
- **Liberar tudo** (menu Testes) entrou no lugar do "Voo livre com tudo liberado": pede um segundo toque, continua de onde a nave está e a partida para de ser salva, inclusive nos espaços.

## v332: cargas e saldo de anéis

- **Cargas** (`js/cargas.js`): entregas sorteadas no painel de missões, a partir de onde a nave está: aeroporto perto, médio e longe, plataforma de petróleo (quando há mar por perto) e outro mundo. Pegar e entregar em aeroporto ou em outro mundo pede pouso; na plataforma a carga é solta no ar, passando rente.
- **Pagamento**: cresce com a distância (`nova`). Cada batida com a carga a bordo tira 10%, até a metade. Uma carga por vez, nunca junto com missão da campanha. Fica salva na partida (`cargas`).
- **Saldo** (`js/carteira.js`): anéis para gastar, em `elyCarteira`, fora da partida. Começa com o recorde do jogador. Entra a cada anel atravessado, carga entregue e missão cumprida (`pagaDe`); o piloto automático não ganha. Perder o tempo ou recomeçar não tira nada.
- **Missões trancadas**: em cinza, com o nome embaralhado mudando enquanto o painel está aberto (parado para quem pede menos movimento no sistema).

## v333: loja de pinturas

- **Loja** (pausa → Loja de pinturas): a tela de pintura abre em qualquer lugar (`Estudio` no modo `loja`); a doca da ABSOCORP continua igual. Dá para ver a tinta na nave antes de comprar.
- **Preço** (`PRECO` em `js/oficina.js`): cada cor e acabamento preso pode ser liberado pelo feito de sempre ou comprado com o saldo. O que já estava liberado continua. Quatro cores são só da loja: Bordô, Duna, Ciano e Verde neon.
- **Comprado** fica em `elyCarteira` (lista `c`). Com "Liberar tudo", todas as tintas ficam abertas e nada é gravado.

## v334: minimapa e anéis presos

- **Minimapa** (`js/minimapa.js`, embaixo à esquerda): maquete quadrada em 2.5D, com borda, desenhada em canvas 2D. A frente da nave é sempre para cima; o N marca o norte. Clique ou tecla J aumenta; dá para desligar nas opções.
- **O que mostra**: no chão, o relevo com as cores reais do mundo (`Paisagem.corChao` e a paleta de cada planeta), água, neve, casas, árvores, estradas e pistas; nos gigantes de gás, nuvens; em órbita, o globo; no espaço, os mundos em volta, com distância em escala logarítmica. Alfinete amarelo = missão; seta na borda = missão fora do mapa.
- **Custo**: o relevo é medido aos poucos (`ORC` ms por quadro) e só de novo quando a nave anda; o desenho é refeito cerca de 20 vezes por segundo (11 no Desempenho e no celular). As facetas da borda são aparadas no quadrado (`apara`).
- **Anéis da missão presos**: não renascem mais na frente da nave. Longe do próximo anel (`LONGE`), corre um prazo de 10 s (`PRAZO`, no lugar dos 15 s da v331).
- **Ao se afastar**, a tela `perdida` pergunta: reiniciar ou abandonar a missão. Abandonada, ela continua fixada, a coluna de luz volta ao lugar e o voo fica livre.

## v335: minimapa no estilo do HUD

- **Painel** (`js/minimapa.js`): a maquete 2.5D da v334 deu lugar a um painel irmão do HUD: mesma largura, fundo, borda e letras. O lugar vem em ciano, com a largura do mapa à direita; embaixo, a missão e a distância.
- **Mapa plano**: zonas de cor chapada e borda nítida (6 tons tirados do próprio lugar), puxadas para o azul do painel, curvas de nível, estradas e pistas claras. Missão = argola amarela, ou seta na borda quando está fora; nave = seta branca.
- **Custo**: o chão é pintado uma vez por medição (`pinta`, aos poucos, no mesmo tempo por quadro da medição) numa imagem, que só gira e desliza depois.

## v336: um visual só

- **Padrão**: a tela inicial e as Configurações. Azul-marinho, cantos de 4 px, borda fina e um traço de cor na lateral: ciano para navegação e lugar, amarelo para missão. As regras ficam juntas no fim de `css/style.css` ("UM VISUAL SÓ"), com as cores em variáveis (`--pn`, `--bd`, `--ci`, `--cit`, `--am`).
- **O que mudou**: painel do voo, placar, minimapa, avisos, botões do canto, cartões das telas (fundo firme), "Siga os anéis" e a loja de pinturas, que virou coluna à esquerda com título (no celular, continua embaixo). A pausa já seguia o padrão.

## v337: botões do voo no visual do menu

- **Ícones de linha** (`<symbol id="ic-…">` no topo do `index.html`, classe `.ic`) no lugar dos emojis e símbolos soltos: canto, toque, pausa, rádio e roda de ações (`DES` em `js/roda.js`).
- **Canto** (`#quick`): uma barra só, em caixa alta, com o realce do menu; o que está ligado fica azul com traço ciano. Botões de toque e alavanca com cantos de 4 px.
- **Celular**: o topo é dividido entre a faixa (anéis, velocidade, altitude), a ordem da missão e a pausa; embaixo, minimapa sem texto e o tempo da missão (v338). Saldo, recorde, lugar, hora, boosts e placar foram para a pausa (`resumo` em `js/telas.js`).

## v339: torre de energia fora da pista

- A paisagem usava a lista de aeroportos que segue a nave (`PISTAS`); ao nascer numa pista, a lista ainda era a do lugar anterior e uma torre podia ficar no meio dela até a decolagem. Agora cada lote busca os aeroportos dele (`PIS`, em `gerar`).
- Torres e fios também não entram no corredor de pouso e decolagem (`corredor`: 2400 para cada lado, 260 de meia largura), nem as da hidrelétrica.

## v340: afastar-se da missão e fila de anéis

- **Aviso mais cedo**: conta a partir do ponto mais perto a que a nave chegou do próximo anel (`largou` em `js/missoes.js`): 380 u além dele aparece "Volte para os anéis" e, em 4 s, a pergunta (antes, 1300 u e 10 s). Enquanto a nave volta, a contagem espera. Fora da área continua em 10 s.
- **Abandonar**: os anéis da missão somem na hora e nasce uma fila livre à frente (`ac.renova`).
- **Fila inteira**: `Aneis.recuperar` punha um anel só e os outros dependiam de passar nele; quem errava ganhava outro solitário. Agora nascem os seis.
- **Estradas sem ponta solta** (`trechoPoda`, `segue` em `js/mundos.js`): um cruzamento só conta como destino se outra via sai dele. A ponta que morre ali recua até a última cidade; sem cidade, o pedaço some. A conta se repete `PODA` (4) vezes, porque tirar uma ponta pode soltar a seguinte. Cidade apagada (`inteira`) deixou de valer como destino. Para não faltar estrada, ponte vai até 3000 u e túnel até 8000 u. Medido por amostra: de 33% para cerca de 2% de pontas soltas por trecho.
- **Luzes da noite**: os pontos sorteados de `povo` (planetas.js), sem nada embaixo, só aparecem de muito alto. Mais perto, só cidades e vilas de verdade.
- **Casas na montanha** (`js/cabanas.js`): lugarejos de 2 a 8 casas nas encostas mansas, também na neve, com janela acesa. De longe cada casa é um ponto de luz no mesmo lugar dela.

## v341: biomas, ilhas e cidades na neve
- **Biomas** (`js/mundos.js`, `biomas`): Amazônia (`T.ba`), pantanal (`T.bp`), mar de dunas (`T.bd`) com oásis (`T.oa`), lençóis (`T.bl`) e fiordes (`T.fi`), máscaras de 0 a 1; `T.bt` é a maior delas. O bloco leva `aBio` (pantanal, dunas, lençóis, mata) para o shader do chão.
- **Ilhas** (`ilha`, `T.il`): 1 atol, 2 bancos de areia, 3 mata, 4 vulcânica, 5 vila branca, 6 falésias (mares frios, sem lavoura). Só em mar aberto.
- **Inverno** (`inverno`): a mesma conta no relevo e nos shaders põe neve no chão, nos telhados e nas copas. Cidades vão até latitude mais alta, com casas coloridas e igrejas de cúpula (`cebolas`). As ruas ficam menos cobertas que os quarteirões.
- **Icebergs** (`gelos`) e **palmeiras** (`palmas`) em `js/paisagem.js`.
- **Nevasca**: morro de ilha não conta mais como serra nevada (`js/tormenta.js`).
- **Testes**: "Ir para um bioma" (`js/tempoteste.js`, `Mundos.achar`) leva ao lugar mais próximo de cada tipo. O minimapa mostra o nome do bioma.

## v357: barreira do som e vento na nave
- **`js/barreira.js`**: efeitos pela velocidade em relação ao som (510 u/s = 1.224 km/h, menos no alto). Névoa no dorso das asas em curva apertada e perto de M 1, cone de vapor que treme a partir de M 0,9, estouro com dois anéis de ar e estrondo ao passar, cones de Mach depois, ar no nariz e riscos de vento. A câmera treme e abre. Só onde há ar.
- **Outras naves** (`Barreira.outra`, chamado por `js/bots.js` e `js/frota.js`): os mesmos efeitos nas 3 mais próximas; o estrondo chega depois da imagem, conforme a distância.
- **Rastro das asas**: só fica laranja com calor de reentrada de verdade (`calor > .4`); em voo reto é branco.
- **Gravador**: sem bolha de dobra nem anéis nas cenas; `Diretor.iniciar()` agora é assíncrono e espera o terreno carregar; o percurso `chao` é uma curva sem quinas; cenas aceitam `veloc` (velocidade mostrada, em chaves) e buracos negros em `mundo`.

## v359: buracos negros
- **Rio de fogo** (`devora` em `js/maravilhas.js`): antes passava reto por cima da sombra e parecia um segundo anel. Agora acaba na beira do disco e continua dentro do shader do disco (`uBr` em `js/discos.js`), curvado pela gravidade; some quando está atrás do buraco negro.
- **Abismo** também engole um sol. O rio desvia do ângulo de Mann (200°). O vão da órbita de Miller ficou mais fino.

## v360: portais em esfera, com o outro lado ao vivo
- **`js/fenda.js`**: buraco de minhoca de casca fina. O raio que toca a esfera em n continua do outro lado em Q·n, com direção R_n·w; a mesma conta gira a nave quando a câmera cruza a casca, por isso não há corte nem tela de carregamento.
- **Uso**: tecla 1 (ou a roda) com um mundo do sistema na mira abre a esfera até ele. Tecla 2, ou DOIS PORTAIS na roda, põe um par onde o jogador quiser; a terceira vez muda o mais antigo. Sol, estrelas, estação e outros sistemas seguem no túnel antigo.
- **Ao vivo**: cada boca tem um cubo de 6 faces (640 Ultra, 448 Médio, 256 Desempenho e celular), refeito uma face a cada 1, 2 ou 4 quadros. O chão do outro lado é um segundo foco do terreno (`Planetas.foco`/`trocar`) e o céu de lá vem de `Espaco.janela`.
- **Limites**: prédios e árvores do destino, e as nuvens de volume do Ultra, só aparecem depois de atravessar. Os portais não são salvos.
- **v361**: o chão do destino aparece mesmo com o mundo abaixo do horizonte; a água não perde mais o reflexo em volta da esfera; o reflexo da nave se renova na travessia (`Reflexo.renovar`). Gravador: cena com `porta: 'Marte'` atravessa a esfera.

## v362: barreira do som
- **Cone de vapor** (`js/barreira.js`): mais comprido e em farrapos; cresce com a velocidade até M 1, abre no estouro e se desfaz em 0,9 s (antes ligava de repente e ficava aceso como um disco).
- **Anéis de choque**: são arrastados pela nave e ficam para trás aos poucos; antes sumiam em um quadro.
- **Nave**: perto do som vibra curto e rápido, sem gingar. Gravador: `calma: true` tira a turbulência da cena.

## v363: borda do portal
- **Esfera** (`js/fenda.js`): fios de energia correm pela borda e somem quando se chega perto, para a travessia seguir limpa.

## v364: rastro das asas
- Sai da ponta real de cada asa (`Heroi.pontas`), com a nave já na pose do quadro; antes a posição era fixa e o rastro começava atrás da asa.

## v365: motor sem piscar
- O fundo da tubeira muda de cor aos poucos (`js/heroi.js`); antes pulava entre laranja e creme quando a chama oscilava. Gravador: cena sem `aneis` não tem anéis de verdade (escondidos, a nave ainda os pegava e dava um tranco).

## v366: a esfera como janela
- **Ângulo** (`anguloDe` em `js/fenda.js`): a identificação das duas bocas acompanha o olho. Dar a volta na esfera mostra o outro lado por outro ângulo, no sentido de uma janela; antes a vista girava ao contrário. A travessia virou reta: entra-se por um lado e sai-se pelo oposto.
- Saíram os fios de energia da borda (v363). Gravador: trava que apaga qualquer anel em cena sem `aneis`.

## v367 e v368: portal em esfera para tudo
- **Tecla 1, roda e RETORNO** abrem sempre a esfera à frente da nave (`portal` → `fendaPara` em `js/game.js`), para qualquer destino: mundos, Sol, estrelas, estação, ABSOCORP e espaço profundo. A dobra continua igual.
- **Onde se sai** (`saidaPara`): de quem está no espaço, no espaço, de frente para o destino; de quem está dentro de um mundo (no ar dele), dentro do outro: perto do chão ou, nos gigantes gasosos, rente às nuvens. No Sol, nas estrelas e no espaço profundo, em volta deles. A estação e a ABSOCORP ficam no céu da Terra (`naTerra`): sai-se no nível delas, com o céu da Terra.
- **Viagem antiga arquivada**: o túnel e a câmera de cinema estão em `viagemAntiga`, que ninguém chama. Tudo que lê `cena` é dela.
- **Astros vistos pela esfera**: `Cosmos.deOlho` e `Profundo.deOlho` arrumam estrelas, sistemas, estação e objetos como se a câmera estivesse na outra boca e depois devolvem.
- **RETORNO** acompanha o mundo de partida na órbita dele e só passa a valer depois da travessia. De dia, a estação e a ABSOCORP não somem mais para quem está perto.

## v369: abre mais rápido, tela de abertura e aviso de lentidão
- **Abertura**: o perfil das rodovias era calculado para o globo inteiro (`Planetas.criar`) e na escolha do aeroporto (`praias`), sem servir para nada ali. `Mundos.semVias(lx, f)` faz essas contas sem as vias; `Pista.escolher` guarda o resultado para a mesma luz. Num PC, o carregamento caiu de ~3,9 s para ~1,8 s.
- **Tela branca de abertura** (`#abre`, dentro de `#splash`, no topo do `index.html`): barra que anda conforme os arquivos rodam, antes do logo. O estilo dela vai na própria página e o `style.css` vem depois, para ela não esperar por nada.
- **Aviso de lentidão** (`sugerirRes` em `js/vigia.js`): no Desempenho com resolução fixa, abaixo de 18 FPS por ~5 s de voo, sugere ligar a resolução dinâmica. Uma única vez por aparelho (`elyDicaRes`).

## v370: itens leves que desceram de nível
- **Médio no PC**: filtro de textura 16× (casco e pista), chuva 2× (nova opção "Bastante" em `js/grafico.js`) e as revoadas do Ultra (170 pássaros).
- **Desempenho**: no PC, os pássaros do antigo Médio (110); em todos, o vapor que sai das asas na chuva forte, em metade do ritmo. No celular nada mais muda.

## v371: rasante sobre água e chão
- **Líquidos** (`js/mergulho.js`): abaixo de 32 u, lençóis de névoa e gotas dos dois lados, uma cauda atrás e a esteira na superfície (`esteira`: uma fita só, em fila, que abre em V e some em 4 a 6 s). Mais denso ou viscoso, respinga menos; lava solta brasas em vez de névoa. A gravidade do mundo manda na queda das gotas.
- **Chão com ar** (`js/ventania.js`, SOPRO): abaixo de 52 u. Antes era 26, a altura mínima da própria nave sobre a terra, e por isso quase nunca aparecia. A cor e a quantidade vêm do chão (areia, neve, mato, asfalto).
- **Mundo sem ar** (`js/mergulho.js`): grãos em arco, sem nuvem.
- O spray nasce um pouco à frente e é puxado pela nave: parado no lugar, a câmera passava por ele em um décimo de segundo e nada se via.

## v372: PC de escritório (Intel HD) abre sem travar
- **Shaders em segundo plano** (`preparando` em `js/game.js`): todos são pedidos de uma vez e nada é desenhado até a placa terminar (`KHR_parallel_shader_compile`). O menu responde enquanto isso, e a tela "Preparando o voo" espera por eles (até 90 s). O primeiro uso de cada um vai em fatias, um punhado por quadro. Num PC com HD 4400 havia uma tarefa única de 33 s.
- **`js/protege.js`** não pergunta mais à placa o tipo do shader: cada pergunta esperava todos os anteriores compilarem.
- **`aquecer`** nunca tinha desenhado nada: a câmera fica dentro da cena e perdia as camadas junto com os objetos. Se mexer ali, confira `ren.info.render.calls` > 0.
- **Shader do chão**: era compilado duas vezes (o segundo preparo refazia tudo). Agora só entra o que é novo ou depende das luzes.
- **Menu**: a foto cobre a tela, então o 3D por trás não é mais desenhado.
- **Resolução**: Intel HD no Desempenho começa em 75% (`js/scene.js`). Quem já escolheu uma resolução fica com a dele.

## v373: aeroporto sem rodovia no meio
- **Rodovias e ferrovia** (`noRua` em `js/mundos.js`): o terreno do aeroporto (`T.pista > 0`) conta como lugar onde a via não passa. Antes só a pintura era apagada ali dentro, e sobravam tocos, pontes e túneis dos dois lados. Agora a via acaba na última cidade ou cruzamento; a conta das pontas soltas faz o resto. Atravessavam 25 de 400 aeroportos.
- **Fio de água** (`T.rs`): onde o rio é apagado pelo aeroporto e pela montanha, as duas margens agora vão para longe de zero, como já era nas serras e dunas. Antes a malha passava por zero entre uma e outra e riscava uma linha branca no chão, até encostar na pista.

## v374: luz do Ultra (feixes, sombras e lâmpadas)
Tudo só no Ultra com path tracing. Médio e Desempenho não mudam.
- **Feixes perto do chão** (`js/feixes.js`): o raio que já somava a luz entre as nuvens agora consulta também os dois mapas de sombra de `sombra.js` (perto e longe), em 24 passos. O ar na sombra de prédio, árvore ou asa não brilha; o que passa entre eles vira feixe. Vale com céu limpo. Nenhum mapa novo é desenhado. Força: `FORCA`; opção "Raios do Sol". O terreno não está nos mapas: um morro sozinho não recorta feixe.
- **Prédios e árvores com lado claro e lado escuro** (`LUZ` em `js/paisagem.js`): a normal era entortada para o céu e a parede de costas para o Sol recebia quase a mesma luz da de frente. A luz do céu agora depende de para onde a face aponta e cai com o Sol baixo.
- **Sombra comprida** (`mSombra` em `js/traco.js`): perdia força justamente com o Sol baixo. Agora vale inteira, e o céu claro enche a sombra ao longe.
- **Lâmpadas da nave** (`js/heroi.js`, `js/emissao.js`, `js/brilho.js`): saiu a figura 2D. A lente é um ponto de brilho alto, o halo vem do bloom (que agora aceita qualquer cor: o vermelho não passava no corte) e a luz cai no casco. Força negativa em `por()` = luz por fora do casco, sem o desconto da própria nave. O brilho 2D da boca do motor também sai. Sem path tracing, tudo volta ao halo desenhado.

## v375: morros nos feixes e reflexo do mar
Tudo no Ultra com path tracing.
- **Mapa da serra** (`Sombra.serra`): os blocos do chão até ~6700 da câmera são desenhados do ponto de vista do Sol num mapa de 1024, refeito a cada 90 quadros, 400 de caminho ou quando o Sol anda. As peças emprestam a malha dos blocos numa cena à parte; o material do chão não é tocado. Só `feixes.js` lê esse mapa, em 12 passos, com o Sol abaixo de ~35° e a câmera abaixo de 2200.
- **Reflexo do céu no mar** (`mFim` em `js/traco.js`): perto do alto da tela passa aos poucos para o ambiente. Antes acabava num risco no meio da água.
- **Caminho do Sol na água**: brilho largo ao longe e faíscas nas ondas perto; some na sombra e debaixo de nuvem.
- **Medir o custo**: o teste de desempenho tem a linha "sem feixes perto do chão" (inclui os morros).
- **Simulação para testes** (`ferramentas/foto.js`): o jogo fica aberto numa aba sem janela e recebe comandos: `abrir ultra`, `foto cid:.15:30:-4`, `ceu limpo` (ou outro clima do painel de testes, ou um número = nuvens), `hora .3`, `js "código"`, `recarregar`, `fechar`. Só fotografa com o mapa completo (~115 passos; antes a foto saía com até 380 blocos de chão faltando). Trocar céu ou hora leva segundos; o Ultra, sem placa de vídeo, ~40 s por foto. O chão usa malha mais simples nas fotos (`RELEVO=cheio` traz a do jogo, mas passa de 11 GB).

## v376: a nave não pisca mais em azul
- No Ultra, o estroboscópio branco (força 22, sem nada que o tampasse) clareava o casco inteiro a cada clarão, e o casco azul piscava. As lâmpadas que piscam (estroboscópio e farol do dorso) agora têm força ~.8 e ficam mais perto da lente (`emissores` em `js/heroi.js`): só a volta delas clareia. Medido no casco: de ~+40 para ~+5 (de 255) por clarão. As verdes, vermelhas e de cauda, fixas, não mudaram.

## v377: a luz da ponta da asa sai da própria lâmpada
- O estroboscópio branco foi para junto da lente verde/vermelha, na ponta (estava 0,2 atrás, solto na borda). A luz que cai na asa (`emissores` em `js/heroi.js`) nasce a 0,35 da lente, e não mais a 0,8–2,6, e ficou mais fraca nas fixas.
- `ferramentas/foto.js`: `foto - nome 5.6,1.9,3/3.2,0,.4/40` põe a câmera em volta da nave (posição/alvo/abertura).

## v378: bugs gráficos do Ultra, vento no horizonte e vento com velocidade real

- **Reflexo** (`reflexo.js`): as 6 faces do cubo de ambiente apontavam para o mesmo lado (faltava `updateCoordinateSystem`). Era a origem do risco no mar e da nave esverdeada.
- **Metal da nave** (`traco.js`): o reflexo de perto continua sendo achado na tela (o navegador não oferece ray tracing por hardware), mas agora um raio sorteado por quadro tem de encostar na superfície pelo lado visível; os quadros se somam e o reflexo embaça com a distância. O que a tela não mostra vem do cubo.
- **Grama** (`grama.js`, `traco.js`): folha marcada com alfa 1.25 recebe sombra pela vertical do chão.
- **Montanhas** (`nuvens.js`, `mundos.js`): banco de nuvem do vale some antes da base e do topo da camada; sem paredões em volta de ilhas e fiordes; serra não pinta mar no alto.
- **Vento no horizonte** (`ventania.js`, CORTINAS): com vento forte, paredes de poeira, neve ou espuma correm entre 520 e 1700 u. A força e a altura dependem de quanto pó o chão solta. Neve, e não areia, no alto das serras.
- **Velocidade do vento** (`vento.js`, `Vento.vel(F)`, em u/s; km/h = × 2,4): .12 = 4 km/h, .5 = 24, 1 = 60, 1.3 = 84, 1.9 = 138; rajada com teto de 167. Ondas da grama (`uVA`), poeira, cortinas e nuvens usam essa conta. Furacão: 130 km/h o comum, 180 o gigante. Tornado: pó a 120 km/h, anda a 48. O painel do tempo mostra o vento da Terra naquele momento. Saturno e Netuno seguem abaixo do real, para dar para pilotar.

## v379: simulação completa e uma trava corrigida

- **Trava** (`veiculos.js`): `Campos.by` vai de 0 a 1 **inclusive**; `CAM[by * 5 | 0]` caía fora da lista para 1 caminhão ou ônibus em 256, e todo quadro com ele por perto parava no meio. Índice tirado de `by` precisa de `Math.min`.
- **Simulação** (`ferramentas/foto.js` e `foto-extras.js`), agora na placa de vídeo e com o relevo do jogo (`PLACA=nao` volta ao processador):
  - `situacao vento 1.3 | pista | passaros | furacao | tornado | normal`: monta a cena; depois `foto - nome`.
  - `ronda antes` fotografa 12 lugares (~2 min) numa folha. Mexeu no código: `recarregar` e `ronda depois antes` = lado a lado, com o quanto cada lugar mudou. Sem mudar nada já dá uns 3 a 5% (nuvem, onda, inclinação da nave): só olhe com atenção o que passar disso. Alguns lugares só: `ronda nome - mar,neve`.
  - `movimento [parado|voando] [quadros]`: aponta o que piscou ou surgiu de um quadro para o outro. Suspeita de 0,1% da tela voando costuma ser só árvore passando.
  - `fps [quadros]`: tempo do quadro inteiro na placa, com aviso se outro programa a estiver usando.
  - Fotos em `gravacoes/ronda` (fora do git). O registro da abertura anterior fica em `elytra-foto.log.anterior`.

## v380: postes na rodovia e pontes que não afundam

- **Altura da via sobre a água** (`aguaRua`, `meioRua` em `mundos.js`): o perfil ignorava rio e lago, e ~7% dos pontos medidos tinham a ponte abaixo da água ou do chão (até 165 u). Agora a via passa pelo menos `FOLGA` (9 u, antes da suavização) acima da água e sobe e desce com a mesma rampa. O rio estreito entre dois nós aparece pela troca de sinal de `rs`; o lago pequeno, por duas amostras a mais. Água de serra mais de `SOBE` acima da via: ela passa em túnel. O acerto com a via que cruza (`leitoRua`) também respeita a água. Medido depois: ~0,04%.
- **Beira do mar**: a areia baixa contava como água e a ponte ficava deitada nela; agora é aterro.
- **Postes** (`estradas` em `paisagem.js`): um a cada 50 u nas rodovias de asfalto fora da cidade, alternando o lado; na duplicada, no canteiro, com dois braços; na rotatória, um alto no meio. A luz no chão é pintada por `rodovia()` em `campos.js` (`rdP`) com a MESMA conta de lugar e lado (50 cabe em 11500 e em 253000): mudar um exige mudar o outro. Em ponte e viaduto a mancha é a peça `clarP`. Vale nos três níveis.
- Torre de TV, farol e turbina não nascem mais em cima da rodovia (`naRua` com folga).
- `ferramentas/foto.js`: `situacao estrada ponte|viaduto|reta|dupla [Sol] [qual]`; a hora agora vai até a meia-noite.

## v381: uma regra só para pôr coisas no mapa

- **Lugar das construções** (`cabe` em `paisagem.js`, chamada dentro de `poe`): antes cada peça tinha os seus filtros, todos incompletos. Agora toda construção confere o mesmo: água (centro e, perto dela, os cantos), estrada, pista do aeroporto, ladeira e vizinhos (`OCUP`, retângulos girados numa grade de 32 u), e assenta pelo canto mais baixo. `poe` devolve `false` se não coube: quem põe uma peça em cima de outra (antena, facho do farol) tem de olhar isso. Peça nova: entrar na lista de `regra` 2 (confere) ou 1 (só reserva o chão, o lugar já foi escolhido).
- `URB`: 2 na cidade (só vizinhos; o quarteirão já conferiu o resto), 1 no vilarejo (vizinhos e ladeira), 0 fora (tudo). É pelo custo: `campoTerra` é cara.
- `limpaMato`: passe final que tira árvore e pedra de dentro de construção, sem depender de quem foi posto primeiro. `OCUP` é medido no nível do mar: projetar o ponto antes de consultar.
- **Rodovias** (`leitoRua` em `mundos.js`): a via de linha c também se acerta com a que ACABA no cruzamento (havia degrau de até 158 u), e a janela que segura a pista acima do rio foi de 4 para 11 nós (rampa de 45° num ponto).
- **Pintura dos campos** (`fPl` em `campos.js`): arrozal, estufa, açude, futebol e pista agrícola só em chão plano; na ladeira viram pasto. Limite: o shader só vê o próprio ponto, então um campo de futebol na beira de um morro ainda pode aparecer pela metade.
- `ferramentas/foto.js auditar [tipos] [quantos de cada]`: vai a cidade, beira, vilarejo, campo, rio, ilha, oasis, serra, costa e neve, e conta peça na água, na estrada, na pista, flutuando, enterrada, sobreposta, e árvore dentro de casa, com o lugar de um exemplo. Rodar depois de mexer na geração. A usina na beira do rio e a mata embaixo de viaduto aparecem e estão certas.

## v382: nuvens volumétricas sem riscos, sem ovos e com volume por dentro

- **Riscos em camadas** (`nuvens.js`): o raio entrava na nuvem em pontos grosseiros. Agora, ao achar nuvem, volta e procura a superfície (3 divisões) e atravessa a casca com meio passo. O raio até o Sol também começa em distância sorteada.
- **"Ovos" lisos soltos no céu**: a bolha só cresce onde há massa (`bo`), e a erosão da borda ficou mais funda e com mais uma escala perto da câmera (45,7 u; 6400 tem de ser múltiplo de toda escala nova).
- **Dentro da nuvem**: a densidade varia com o ruído fino, então há fiapos e vãos em vez de um branco chapado.
- **Luz**: o topo no sol tem teto suave (`te`), senão o ajuste de cor do final estourava tudo; sombra mais azulada; à noite a luz do céu marca os topos.
- **Salto** (portal, troca de hora): a imagem acumulada é descartada; antes a cor antiga ficava ~0,5 s num pedaço da tela.
- `Nuvens.mat` exposto para trocar o shader ao vivo na simulação.
- Custo no Ultra 720p (RTX 3050): 0,3 a 1,6 ms por quadro, mais caro dentro da camada.

## v383: roda em cima da pista e avisos na tela

- **Roda na pista** (`piso` em `pouso.js`): o asfalto do aeroporto é desenhado .1 acima do chão da física; agora o pouso soma isso onde há pavimento. Mudou a altura do asfalto em `pista.js`: mudar `ASF`.
- **Jogo lento** (`vigia.js`, `perguntar`): em qualquer aparelho e nível, abaixo de 25 FPS por 7,5 s (18 FPS: 5 s), o jogo pausa e recomenda: ligar a resolução dinâmica, baixar um nível ou manter. Só aparece o que faz sentido (já dinâmica: não oferece; já no Desempenho: só a dinâmica; nada a oferecer: não pergunta). "Manter" vale até fechar a aba e também segura o ajuste do Automático. Só abaixo de 6 FPS troca sozinho, em 12 s. Limite de FPS escolhido pelo jogador não conta como lentidão.
- **Trocar o gráfico**: um toque abre o aviso "Mudar o gráfico para …?" com Mudar agora / Cancelar; acabou o segundo toque no mesmo botão.
- `caixa` em `vigia.js` serve para qualquer aviso: setas, Tab, Enter e Esc funcionam, e o controle agora também alcança o aviso durante o voo.

## v384: menu Testes enxuto e "Copiar local"

- **Menu Testes**: a hora do dia ficou só com o slider; saiu o mapa do tempo; clima e biomas abrem com um toque.
- **Copiar local** (`TempoTeste.local`, `game.js`): um texto que recria a cena, para mostrar um defeito. Ex.: `Marte @ 20, -45, 4500, 200, -5, 10 | hora 18:05 | clima natural | 700 km/h | 3ª pessoa | gráfico ultra | resolução 100% | 1920x1080 | v384`. Os números são latitude, longitude, altura em metros, rumo, inclinação e giro.
- Perto de um mundo o ponto gira com ele; a mais de 5 raios os eixos são fixos; no vazio (mais de 50 raios) conta a partir da estrela mais perto. Noutro universo não há local.
- **Ir para o local** (`TempoTeste.irLocal`): recria lugar, hora, clima, velocidade, câmera e nave pousada. Gráfico, resolução, tela, versão e o clima natural do momento são só informação. Só o nome do mundo também serve.
- **Corrigido**: acertar a hora em outro mundo virava a nave (`rolP` não girava junto).

## v385: sombra das nuvens piscando ao voar rápido

- **Sombra** (`nuvens3D` em `planetas.js`): `encher()` usa o `qa` para outra coisa, e a direção do Sol era calculada depois com ele estragado: por um quadro a sombra ia para o lugar errado, a cada 420 u andadas. Agora `sS` sai antes. O contorno da mancha é da nuvem, não do lugar no mapa, e a sombra aparece e some junto com a nuvem dela.
- **Nuvens**: entram na lista ainda invisíveis (folga do que a nave anda até refazer); quando não cabem todas ou a resolução dinâmica corta a quantidade, a faixa encolhe aos poucos (`uFx.y`, `qS`) em vez de sumirem de repente.
- **Alívio da vigia**: trocar a resolução depois de o quadro estar desenhado deixava a tela vazia por um quadro; agora redesenha.
- Simulação: `movimento 485` aceita a velocidade em u/s (km/h ÷ 2,4).

## v386: portal abre mais longe

- `bocaAqui` (`game.js`), usada pela tecla 1 e pela 2: voando, a 6 s da velocidade atual (de 1200 a 3000 u; era 2,6 s, de 210 a 1100). No chão, a 1700 u e na altura da subida: a corrida de decolagem gasta ~500 u e 9 s.
- O portal sobe até a reta da nave a ele passar 60 u acima de morro e prédio.
- A ajuda de mira vale desde 3200 u (era 700). Com o portal na mira (`bocaD`), a proteção contra morros só olha o relevo até ele: antes levantava o bico pelo que vinha depois e a nave passava por cima.

## v387: simulador de jato no PC

Só no PC e com o modo simulador ligado (`Simula.PC`, `simPC` em `game.js`). O voo normal e o simulador do celular não mudaram.
- **Comando gradual** (`Simula.comandar`): teclado, controle e joystick viram giro aos poucos (constantes ~0,13 a 0,28 s); devagar demais, as asas respondem pouco.
- **Energia** (`Simula.arrasto`): a curva custa .38·(G−1)² u/s², mais trem, flaps e freio; o peso conta em dobro na subida e no mergulho; no ar o foguete empurra 55%.
- **Força G**: `v·w/GU` (GU = 20) + peso. Teto de 9 G, menor quando devagar (`(v/estol)²`). (A visão fechando saiu na v388.) Acima de ~1.200 m já é "espaço" (`livre`) e não há força G.
- **Pouso manual** (`cfg.man`): G trem (segurado: pouso automático), L flaps, X freio. `Pouso.e.mao` = trem pedido pelo piloto; `Pouso.tocar` quando as rodas encostam. Descida abaixo de 17 u/s, asas retas e menos de 150 u/s: pousa; senão, bate.
- **Mira do mouse** (`cfg.mir`, `Simula.pilotar`): `mQ` é a direção pedida; a nave inclina, puxa e nivela. Tecla ou manche levam a mira junto. Salto ou portal (nariz vira mais de .6 rad num quadro) recomeça a mira. Botão direito olha em volta; Y liga e desliga.
- **Joystick** (`hotas.js`): o jogador ensina cada eixo e botão mexendo nele; o aparelho ensinado deixa de ser lido como controle comum. Controle comum no simulador: LB/RB leme, B trem, direcional para baixo flaps, View mapa, L3 piloto.

## v388: simulador igual no celular, explosão e anéis para jato

- **Um simulador só**: o ramo antigo do celular (analógico, `cAnl`, `cNiv`) saiu de `game.js`. No toque, o primeiro dedo leva a mira (`Simula.mirar`) e a nave segue; o segundo olha em volta; o manche é a potência; ◀ ▶ são o leme (dois toques: giro). `Simula.PC` agora só serve ao joystick e às teclas.
- **Pouso no celular**: potência embaixo e devagar pousa sozinha. "Pouso manual" (`cfg.manC`, desligado de fábrica) mostra os botões TREM e FLAP, e o manche embaixo freia.
- **Força G** não escurece mais a visão nem tira o comando; o limite de 9 G e a perda de velocidade ficam.
- **Explosão** (`explodir`, `renascer`): só no simulador. `forte(vn, v)`: mais de 60 u/s com 18 u/s contra a superfície, ou 35 u/s em qualquer caso. `contraChao` conta a encosta à frente. A nave some por 1,7 s na bola de fogo (`Faiscas.bola`) e volta 420 u acima do mesmo ponto, com os anéis zerados (na campanha perde metade). Entrar no mar de bico continua sendo mergulho; pouso automático e piloto automático não explodem.
- **Anéis** (`Aneis.sim`): 1,7× maiores e sem encolher com o nível, 3,2× mais longe um do outro (2,2× nas missões rente ao chão), curvas mais abertas, sem inclinação nem tamanhos alternados; cada anel dá 1,6× o tempo. O modo normal não mudou.

## v389: montanhas altas são sólidas

- A colisão com o chão (`game.js`) só valia até 460 u (~300 m) de altitude; acima disso a nave atravessava a serra, em qualquer modo. Agora vai até o topo do relevo (2400 u na Terra, `hmax` nos outros mundos).

## v390: leme de arrastar no celular

- Os dois botões ◀ ▶ do simulador viraram uma barra só (`#leme`): arrastar vira a nave na medida do dedo (32 px = tudo), soltar volta ao centro. Dois toques em um lado: giro de 360°.

## v391: tempestade sem parede cinza, árvores no vento forte

- **Névoa** (`tormenta.js`): areia, terra, nevasca e neve soprada com cerca de metade da densidade (`nev`), e 1,3× no polo (era 1,7×). A bruma do chão muda de cor na mesma medida do horizonte: antes ficava cinza antes do céu, e a serra virava um recorte liso. O véu (`uZ`) só cobre além de onde a névoa do momento já fechou; a distância era fixa.
- **Árvores** (`paisagem.js`): acima de ~60 km/h de vento balançam mais. Fora do Ultra, a direção do vento é normalizada (em parte do globo elas quase não se mexiam). No Ultra a inclinação tem teto (`vL.y*.1`): árvore alta deitava.

## v392: missão em lugar fixo, dificuldade dos anéis

- **Lugar da missão** (`missoes.js`, `lugarNovo`/`marcar`): escolhido uma vez por missão e guardado na partida (`st.lug`, chave `g`). Antes renascia 2600 u à frente da nave sempre que ela se afastava 25 mil u. Vale em todo mundo sólido ou gasoso; Sol, Abismo e mundos de outra estrela ainda não visitada não têm ponto no chão.
- **Fixar** (mapa ou painel de missões): um destino de cada vez. `Missoes.fixar` solta o planeta (`fixouMissao` em `game.js`) e fixar um planeta solta a missão. Com ela fixada, o portal sai a uns 2 km da coluna de luz (`bocaNaMissao`). Sem fixar: coluna fraca, losango no minimapa e etiqueta apagada, sem seta. Concluir uma missão não fixa mais a seguinte.
- **Entregas**: quadradinho no minimapa em cada aeroporto e etiqueta apagada no mais perto (`.lugarq`), sem seta.
- **Dificuldade dos anéis** (Configurações › Jogo, `cfg.dif`, `Aneis.dif`): Fácil é a de antes. Médio e Difícil encolhem o anel (0,8 / 0,64), abrem as curvas, inclinam e alternam o tamanho. Nenhum anel se mexe. Cor do próximo: amarelo, laranja, vermelho.

## v393: escolhas antes de começar

- **Novo jogo** (`telas.js`, tela `novo`): Começar/Novo jogo abre as escolhas antes de carregar o mundo: dificuldade dos anéis, jeito de voar, câmera, assistente, eixo, sensibilidade, volume e atalho para Configurações. Cada linha mexe no controle de Configurações; a dificuldade começa em Fácil e só vale ao tocar em Começar o voo. O aviso de que a partida automática será apagada fica nessa tela (antes era um segundo toque no botão). Com `?diretor` a tela é pulada.

## v394: tela de Novo jogo mais curta

- Saíram sensibilidade, volume e o atalho para gráficos, sons e idioma: ficam só em Configurações, no menu inicial e na pausa.

## v395: nave observadora voa como caça e pousa, câmera livre na foto

- **Ronda** (`observador.js`, `entrar`/`rondar`): com o jogador parado ou devagar (< 130 u/s) ela voa com massa: curva só pela inclinação (até 65°), 140 a 215 u/s, num oito atrás dele, sem passar da linha das asas. Acelerando, passa para a esteira de antes sem tranco (`R.off`/`R.offV`); na esteira, sobe antes da serra (`S.le`).
- **Pouso** (`procurar`/`serve`/`pousar`): 4 s parado e ela testa lugares de 260 a 650 u, da cauda até um pouco atrás das asas: seco, plano, sem árvore, prédio, pista, hangar, usina solar, estufa ou tanque. Recua, alinha, freia e desce na vertical (cerca de 1 min até tocar). Jogador acima de 14 u/s: decola e volta a seguir. Nada em 60 tentativas: segue a ronda e procura de novo 25 s depois. No chão ela é desenhada menor (escala 5; voando, 11).
- No gráfico Desempenho o modelo dela saía vazio (só juntava material Standard): agora aparece. Vale também para a nave à deriva de `estranho.js`.
- **Barriga da nave** lisa, sem os ladrilhos.
- **Câmera livre** no Modo foto (`estudio.js`, `voar`): WASD, Q/E, Shift, arrastar e roda (zoom); no celular, dedo na metade esquerda anda e na direita olha; no controle, os dois analógicos. Até 1500 u da nave, sem entrar no chão.

## v396: sombra da cidade sem roxo e carros com vidros

- **Sombra no Ultra** (`brilho.js`, `traco.js`): no escuro a cor não é mais reforçada; a sombra cinza do asfalto virava roxa ou azul forte.
- **Carros pintados na rua** (`cidades.js`): lateral mais escura, para-brisa e vidro de trás; antes eram um retângulo chapado.

## v397: Médio com luz de filme, Ultra sem path tracing com sombra, reconstrução, vetores de movimento e céu físico

- **Médio** (PC): brilho fraco, câmera realista e **Sombra nos cantos** ligados de fábrica (`grafico.js`: `bloom`, `camera`, `cantos`). A sombra dos cantos é de `pos.js` (`cantos`), em meia resolução, só com a profundidade. Se pesar, ela sai primeiro. O campo de visão do Médio continua 70.
- **Ultra sem path tracing** (`traco.js`, `leve`): antes tudo de `traco.js` parava e a imagem ficava chapada, com sombra só no chão. Agora só a luz que rebate sai: sombra em prédio, árvore e nave, contato, cantos, bruma, sombra das nuvens, água e estabilização ficam. `Traco.ligado` = path tracing; `Traco.ativo` = path tracing ou modo leve. Desliga com a opção "Sombra nos cantos".
- **Reconstrução** (`pos.js`, `Cena.reconstruir`): com a resolução abaixo de 100% a cena é desenhada menor e reconstruída no tamanho da tela pelo método do FSR 1 (EASU + RCAS). Só espacial: não usa quadros anteriores. `getDrawingBufferSize` e `getPixelRatio` continuam dizendo o tamanho da CENA; o canvas é maior. O Ultra passa a abrir em 75% para quem nunca escolheu a resolução.
- **Vetores de movimento** (`movimento.js`, Ultra): veículos, aviões, barcos, naves e a do jogador dizem onde estavam no quadro anterior. Peça nova que se mexe: `o.userData.move = true`.
- **Céu físico** (`space.js`, `fisico` e `ceuF`; Terra, Médio e Ultra no PC): espalhamento de Rayleigh e Mie, ozônio e sombra da Terra. Nublado, noite, outros mundos, celular e Desempenho seguem com o céu de antes. A conta existe no shader e em JS (cor da bruma): mudar uma exige mudar a outra.
- **Desfoque de fundo** no Modo foto: botão, desligado de fábrica; o foco é a nave (`Pos.foco`).
- **Corrigido**: ligar brilho ou câmera fora do Ultra parava o jogo (`Nuvens.ritmo` não existe ali).
- **Montanha, vento e nuvem** (`orografia.js`): na encosta de frente para o vento o ar sobe, na crista corre mais e atrás do morro fica fraco; barrado, ele contorna pelo lado mais baixo. Vale para poeira, árvores, grama, som e o empurrão na nave. Um mapa de 32×32 (440 u cada quadrado, preso ao chão) leva o mesmo às nuvens volumétricas: engrossam de um lado da serra e se desfazem do outro. Só na Terra; poeira em todo mundo com chão. Fora do Desempenho no celular fraco.
- **Poeira e montanha** (`ventania.js`): antes de nascer, cada peça confere o caminho inteiro na largura que ela tem de verdade (`cabe`, `caminho`, `livre`); sem espaço, diminui ou não nasce. Os fiapos de `alturas.js` somem perto da encosta.
- **Esteira** (`esteira.js`): nave do jogador, aviões de rota, naves dos bots e a visitante abrem um sulco nas nuvens, que alarga, afunda, vai com o vento e fecha em ~11 s. Volumétricas: some a densidade (`sulco`). Bolotas de `nuvperto.js`: são empurradas (`abre`). Nuvem de cartão, longe, não reage.
- **Árvores** (`paisagem.js`): a rasante sacode as copas (Ultra); a força do vento muda com o relevo também no Médio (`oroV`).
- **Motor de desenho**: no automático, Ultra usa WebGL 2 e os outros níveis WebGPU. **`naFrente`** (`nuvens.js`) usa a média da distância da nuvem: a de trás não vaza sobre o morro. A tela de espera só sai com tudo aquecido.

## v407 — cabine por fora, holograma e nuvens inteiras
- **Cúpula** (`js/heroi.js`): bolha em gota apoiada na fuselagem (`altF`, `bolha`), vidro com fresnel e dois lados, forro, banco, painel aceso e piloto. `capota(a)` abre: gira na dobradiça da borda de trás, acima do casco, empurrada por dois pistões (tubo + haste que desliza). A dobradiça não pode descer para dentro da fuselagem: a traseira do vidro afundaria.
- **HUD** (`js/cabine.js`): folha curva em volta do olho (os pontos andam no próprio raio, a mira não sai do lugar) e cópias fracas atrás, que dão espessura. De noite soma luz; de dia usa contorno escuro, porque luz somada some em céu claro.
- **Hora do lugar** (`Espaco.relogio.hora`): no vidro, embaixo do nome do mundo, e no alto da tela VOO. Longe de um mundo não aparece.
- **Nuvens de cartão** (`Orografia.cabe`): antes de aparecer, a nuvem mede o morro em volta, afasta ou encolhe; se não couber, não nasce. No máximo 6 medições por quadro.
- **WebGPU no PC**: `glwgsl.js` aceita lista de UMA textura (`directionalShadowMap[1]`, a sombra dentro da cabine). Antes, as peças da cabine que recebem sombra não compilavam em WebGPU.

## v408 — a cúpula é uma só nas duas vistas
- `Contempla.jeito.cupula` (0 a 1) manda e `Contempla.anguloCupula` dá o giro: `heroi.js` (fora) e `cabine.js` (dentro) leem os mesmos valores. Trocar de vista não abre nem fecha nada.
- Por dentro, colunas, arcos, espelho, pingente, moldura e pistões ficam em `cupG`/`cupI`; o reflexo e as gotas do vidro somem quando ele sai da frente dos olhos. O holograma do vidro e o globo do painel apagam junto e voltam ao fechar; as telas continuam (só a régua do rádio aparece, se mexer no dial).

## v409 — trânsito de verdade
- **Estrada sem nenhum carro em lugar alto**: `veiculos.js` media a distância a partir do nível do mar. No celular (alcance 380) toda estrada acima de ~380 u de altitude ficava vazia. Agora `atualizar(..., olho)` recebe a câmera na altura dela (`c0`); `cS` é o ponto ao nível do mar, usado só por fazendas e helipontos. Alcance no celular: 460.
- **Carros chapados na cidade**: as ruas de bairro só tinham carros pintados no chão, mesmo de perto. `ruas()`/`quarteirao()` põem carros 3D dando a volta em cada quarteirão, pela faixa da direita (as voltas não se cruzam). O pintado só aparece além de `PERTO * .6`. Limites de cidade e inclinação iguais aos que apagam a rua no chão.
- **Movimento variado**: `NIVEL` (cinco patamares, por via e por sentido; `nivelT` em `campos.js` é a mesma tabela), vezes a hora (`horaT`: madrugada vazia, cedo e fim da tarde cheios), em grupos com buracos. `decidido` guarda a escolha de cada vaga enquanto ela está à vista: a mudança de hora não faz carro sumir na frente do jogador. Os pintados, de longe, não seguem a hora.
- Medido em 110 pontos de estrada (Médio): de 1 a 32 veículos à vista fora da cidade. Na cidade (celular): 39 às 2 h, 70 às 8 h, 50 às 12 h, 73 às 17 h; `atualizar` 0,1 ms mediana, 0,4 ms pior (PC de teste).

## v410 — tempestade como massa no mundo, raio ao longe, restos do planeta pequeno
- **`js/massa.js`**: o mau tempo era um filtro na câmera (dentro tudo cinza, fora tudo azul) e a "parede" era um painel que acompanhava a nave. Agora há um mapa de quadrados de 1400 u presos ao chão (densidade, cor, topo, chuva), lido de `Tormenta.em`, que vira por quadro uma tabela direção × distância. Chão, prédios, grama, pedras, nuvens de cartão e o véu do céu usam a mesma conta (`msCor`, `msT`). Vale para chuva, granizo, chuva congelada, nevasca, neve soprada, areia e terra. Clima escolhido no menu de testes: igual no planeta inteiro.
- **Raio** (`raios.js`): cai onde a chuva é forte, perto ou longe (`Massa.carregado`); o clarão perde força com a distância, a chuva na frente o apaga em parte e o trovão chega na velocidade do som. O raio que ia ao chão usava um ângulo fixo e caía a ~400 km.
- **Cortinas de vento** (`ventania.js`): baixas e espalhadas, entram e saem aos poucos; em linha e altas pareciam uma parede indo embora.
- **Nuvem cortada por morro**: `Orografia.cabe` mede 90% da largura (era 60%) e com mais pontos nas nuvens grandes (até 56, eram 16).
- **Nuvens do Ultra**: a camada inteira fica cinza onde chove, não só as células grandes.
- **Restos da Terra pequena**: hora e tempo paravam a 1300 u (agora 2600–4200); chuva, nevasca, raio na nave e vento de morro contavam a altitude do mar, e sumiam na serra (agora do chão); estação, telescópio e satélites a ~1100 u passavam por dentro das serras (agora 5000 u ou mais); veículos até 2800 u.
- **Ciclo das tempestades** (`meteo.js`, células; só na Terra): nascem onde há umidade, calor da hora (pico às 15h30) e serra empurrando o ar; engrossam, ganham até 2600 u de altura, chovem com raio, sopram vento frio em volta e se desfazem em 5 a 9 min. Metade delas levanta outra na frente. Até 5–6 vivas num raio de 90 km de jogo, andando com o vento a ~40 km/h. Núcleo de 3800 a 8000 u (2,5 a 5 km): menor que o real (10+ km) e bem mais rápido, para caber num voo.
- **Contorno da massa** (`tormenta.js`): topo por rumo (última linha da tabela) e borda em bolhas; por dentro os vincos somem. Nevasca sob torre fica cinza: um pico nevado dentro da célula virava uma coluna branca.
- **Nuvens de cartão**: incham e murcham devagar conforme a umidade. O morro embaixo é medido no lugar aonde o vento já levou a nuvem (antes, no lugar de origem: depois de algum tempo elas entravam nas serras), e a medida é refeita a cada 400 u.

## v413: coordenadas abrem direto no simulador, sem recarregar

- **Colar o local** (Ctrl+V) funciona a qualquer hora: no menu, em voo, na pausa. O campo do menu Testes continua igual. No meio de uma viagem o salto espera ela acabar.
- **`?local=<texto>`** (com `encodeURIComponent`) abre o jogo já no lugar, sem menu nem decolagem. Junta com `?q=` e `?gpu=`.
- **Sempre no simulador**: o salto liga o modo e `Simula.chegar` acerta a potência para a velocidade pedida (pousada: motor em zero). Limpa estol, flaps, explosão e teclas presas do voo anterior.
- Aberto pelo menu ou pelo link, é voo livre: nada é gravado por cima da partida salva.
- O texto copiado diz `simulador` ou `voo normal`, só como informação.

## v414: nuvens com corpo (Ultra)

- **Param de se desmanchar no caminho**: a cobertura e a umidade do céu inteiro vinham do lugar embaixo da nave. Agora cada ponto lê o seu, num mapa de 48×48 quadrados de 1400 u preso ao chão (`Orografia.lugar`: serra, meia encosta, umidade).
- **De perto há casca, gomos e vãos**: borda firme, barriga com relevo e pedaços densos e ralos que passam pela nave por dentro. A luz também segue os gomos (`gRel`).
- **Sem riscos**: perto, onde o começo e o fim da nuvem andam diferente na tela, o quadro anterior pesa menos.
- **Risco branco no contorno dos morros** dentro da nuvem: a folha usava a distância do ponto vizinho.
- **Nuvens de vale** viram bancos deitados; as pequenas pareciam colunas.
- **Vênus**: os blocos de chão feitos antes de ele ser o mundo da vez eram pintados por cima da nuvem.

## v415: tempestade no lugar certo (Ultra)

- **O véu da tempestade fica atrás das nuvens de volume.** Pintado por cima, ele só escurecia a nuvem onde havia céu, e a serra aparecia recortada nela. A nuvem agora recebe só a chuva que está entre ela e a câmera (`msCor`), igual em toda parte.
- **Sem coluna de fumaça no céu azul**: com nuvens de volume, a massa vai só até a altura delas (`raso`).
- **O escuro é da própria nuvem**: onde chove ela fecha o céu e a base fica cor de chumbo; o topo segue claro.

## v416: o céu do gráfico antigo sai do caminho (Ultra)

Com nuvens de volume (`Nuvens.ativa`), quem fecha o céu são elas. O que era das nuvens antigas e ainda agia:

- **Domo cinza** (`space.js`): o céu inteiro clareava só de haver nuvem no lugar. Só a bruma do chão fica cinza na chuva.
- **Bolhas do véu** (`tormenta.js`): espelhadas em volta do zênite, pareciam nuvens falsas. A chuva agora vai da base das nuvens para baixo.
- **Torres pintadas no horizonte** (`uBn`): desligadas.
- **Passo final** (`traco.js`): sombra, rebote e bruma do chão eram pintados por cima da chuva, e ele ficava azul.
- **Brilho e anel do Sol** (`brilho.js`, `miudezas.js`): não sabiam que a nuvem tampa.

E nas nuvens: a barriga ganha forma pela quantidade de nuvem que há em cima de cada ponto (`cima`); céu vazio procura a distância da nuvem que estava ali antes de usar o quadro anterior (era o rastro em alta velocidade, também em `feixes.js`); num salto, a trilha da nave não fura mais a nuvem à frente (`esteira.js`).

## Limpeza do gráfico antigo (v417)

Código de desenho que ninguém mais usava, apagado: os cones de fogo e a bolha de reentrada antigos (`game.js`; eram criados, ligados à nave e ficavam sempre invisíveis, o fogo é do `heroi.js`), a pintura e o relevo antigos dos planetas (`texPlaneta`, `relevoGeo`, `geoPlaneta`, `COR_ESTRELA` em `cosmos.js`; quem desenha é `planetas.js`), a barra fina de carga (`Feedback.carga`), variáveis e parâmetros de shader sem leitor e estilos sem dono. A página `materiais.html` voltou a abrir: faltavam `massa`, `tormenta`, `esteira` e `orografia` na lista.

**Parece velho, mas fica**: nuvens leves e céu cinza são do Médio e do Desempenho; `viagemAntiga` (`game.js`) está guardada de propósito desde a v367. **Cuidado ao procurar sobras**: parâmetro de shader pode ser lido em outro arquivo (`uSl` é do `traco.js` e lido em `emissao.js`).

## Névoa baixa em volume (v418)

**`js/nevoa.js`** (Ultra, Terra): a névoa do amanhecer, do anoitecer e de depois da chuva deixou de ser 14 figuras planas viradas para a câmera. Um mapa de 64×64 quadrados de 120 u, preso ao chão, guarda a altura do fundo do vale em volta e onde cabe névoa (baixada, ou vale fechado até uns 270 u de altitude). O passo final (`traco.js`, `nevoa()`) anda 20 passos pela camada em cada ponto da tela, 48 na foto. Na encosta o fundo do vale fica debaixo da terra, então o morro sai limpo. Tem até 62 u de espessura, anda com o vento, acende do lado do Sol e cobre menos os anéis. Custo medido a 1500×800 (RTX 3050): +0,4 ms por quadro.

Médio, Desempenho e Ultra sem o passo final (`Traco.ativo` falso) continuam com os cartões de `ambiente.js`.

## Montanhas com erosão e foco da foto (v419)

**Erosão** (`js/mundos.js`, `sulcos`): as serras da Terra e as encostas altas tinham ravinas sorteadas em qualquer direção. Agora mede-se a inclinação da forma grande e os sulcos correm morro abaixo, em quatro tamanhos (de ~800 a ~100 u); cada volta muda a inclinação, então os menores descem pelos lados dos maiores e ramificam. Trocou só o termo `ero` de `formas()`: aeroporto, cidade, estrada, rio e lago ficam onde estavam, e malha, colisão, árvores, neve e minimapa usam a mesma conta. O ponto de relevo ficou ~17% mais caro. A altura exata das montanhas mudou: coordenada antiga rente a uma encosta pode cair um pouco acima ou abaixo do chão.

**Foto** (`estudio.js`, `pos.js`): o desfoque tem três forças, e um toque na imagem escolhe onde focar (o shader lê a distância daquele ponto). Sem toque, foca na nave.

## Mar por espectro (v420)

**`js/ondas.js`** (Ultra, todos os mundos com água): ~2.700 ondas sorteadas pela lei do vento sobre a água são somadas por transformada de Fourier num quadrado de 128×128 que se emenda. São 64 quadros de um ciclo, com inclinação, altura e espuma (onde a crista aperta demais), feitos uma vez ao abrir, um por quadro do jogo; depois só se lê a textura. `planetas.js` e `traco.js` leem o mesmo desenho em três tamanhos (667, 133 e 27 m, o do meio girado, cada um no seu ritmo): cor, luz, espuma e reflexo concordam. A força segue o vento (`Vento.u.uVF`); lago e beira são calmos; rio continua com a correnteza de antes. A superfície continua plana: as ondas são luz e cor, não relevo. RTX 3050, 1500×800: 11,9 ms com e 12,0 ms sem.

## Prédios com fundura (v421)

**Fachada** (`js/paisagem.js`, `FUNDURA`; Ultra, até ~460 u): o raio do olho entra no vão da parede em vez de ler uma pintura. Janela recuada, com lateral, sombra do Sol e caixilho; parte dos prédios tem colunas de sacadas de 1 m de fundo com guarda-corpo (vidro, alvenaria ou grade); aparelho de ar-condicionado que salta da parede; atrás do vidro há um quarto (parede, piso, teto com luminária, quadro, móvel, cortina), que aparece aceso à noite. Sujeira: escorrido embaixo da janela e umidade no alto. O contorno do prédio continua reto: nada disso é malha. **Mureta** no telhado: esta é malha (`gPredio`, parte 1.02; o shader dá a medida em u). Último andar que não cabe inteiro fica sem janela. RTX 3050, 1500×800, centro de metrópole: +0,1 a +0,4 ms.

## Luz guardada no mundo (v422)

**`js/sondas.js`** (Ultra com path tracing): o espaço em volta da câmera vira cubinhos presos ao planeta (64³ de 4 u e 64³ de 16 u, numa textura de 1024×512). A cada quadro, cada cubinho que aparece na tela anota a cor da superfície que passa por ele, ou que está vazio. O raio de `traco.js` que sai da tela ou passa do alcance dela continua por dentro dos cubinhos; o que nunca apareceu na tela segue vindo só do cubo de ambiente. Rua ao lado de prédio, com ele fora da tela: +4,5% de luz, igual em WebGL e WebGPU; tempo por quadro sem diferença medida. `Sondas.u.uVf` = 0 desliga a leitura (para comparar).

**Sombra devolve menos luz**: o que o raio acerta agora conta se está na sombra. Antes a árvore na sombra iluminava o chão como se estivesse ao Sol (halo verde).

## Nuvens em tamanho real (v423)

**Terra, nuvens volumétricas** (`js/nuvens.js`, `ESC` = 5): base a 1.500 u (1 km), topo até 5.250 u (3,5 km), cada nuvem 5 vezes mais larga; antes eram 300 e 1.050 u. A conta é a mesma de antes numa escala menor, esticada por `uNvE`: câmera, raio do mundo, vento e raio elétrico entram divididos, as distâncias gravadas saem multiplicadas por quem lê (`uNvZ`), e relevo e rastro da nave usam `p*uNvE`. Duas camadas de ruído miúdo só de perto, para a nuvem esticada não ficar lisa. Nuvem de vale virou nuvem presa na encosta alta (a névoa do vale é de `nevoa.js`).

`Nuvens.esc()` diz a quem depende da altura (chuva, véu, raios, céu, globo) quantas vezes ela subiu. As nuvens do espaço entram entre 15 e 40 mil u. Médio, Desempenho e os outros mundos ficam como eram. RTX 3050, 1500×800: 13,9 ms no chão (era 13,6) e 11,5 ms dentro da nuvem (era 10,5).

## Tempestade com as nuvens novas (v424)

- **Feixe de luz**: os feixes de Sol somem quando a tempestade carrega (`js/feixes.js`, `seco`). Antes sobrava uma faixa fraca no céu fechado.
- **Raio fora da nuvem**: o lugar do raio era sorteado em volta da câmera, sem olhar se havia nuvem. Agora `Nuvens.cheia(p, h)` refaz, para um ponto só, a conta da forma da nuvem (sem o detalhe miúdo e sem o efeito da encosta), e `nasce()` em `js/raios.js` procura uma nuvem por perto e começa o raio dentro dela. Sem nuvem, não há raio. O raio de nuvem para nuvem também fica por dentro. Com nuvens simples (sem volume), continua como era.
- **Tempestade natural**: uma célula de `Meteo.nascer` fecha o céu, chove e solta raios com as nuvens em tamanho real. Quem muda de lugar de uma vez (nova partida) sempre começa com tempo bom: é regra de `js/meteo.js`.

## Lua de verdade (v425)

- **Mapa real** (`img/lua.jpg`, 4096×2048, no Ultra; `img/lua-2k.jpg` nos outros): vermelho e verde guardam a inclinação do chão para leste e norte (raiz, até 0,7), azul guarda o claro/escuro. Fonte: NASA, CGI Moon Kit (LRO: câmera LROC e altímetro LOLA), uso livre com crédito a "NASA's Scientific Visualization Studio". Chega 2,5 s depois de o jogo abrir; até lá, ou sem rede, vale o relevo calculado.
- **De perto** cada ponto do mapa cobre 2,7 km e ficava embaçado: a leitura treme em pedaços miúdos (borda recortada em vez de borrão) e entram crateras calculadas de todos os tamanhos abaixo disso, mais o chão granulado.
- **Crateras** (`buraco` em `js/planetas.js`), em todos os mundos rochosos: sempre inteiras, novas e fundas ou velhas e rasas, borda irregular, fundo plano, degraus e pico nas grandes, e a sombra da borda caindo dentro conforme a altura do Sol.
- Custo no Ultra (RTX 3050, 1300×700): a 3 km de altura, de 8,6 para 14 ms por quadro; rente ao chão, de 7,8 para 8,7 ms.
- **Gravador**: o portal volta a abrir perto da nave nas cenas gravadas (desde a v386 a nave não chegava a atravessar). Cena da tempestade guardada em `ferramentas/roteiros/tempestade.js`.

## Tempestade de verdade: raio, clarão e trovão (v426)

- **Raio** (`js/raios.js`): miolo fino e muito forte com halo, mais dobras e galhos que se dividem de novo. O clarão bate no chão, na chuva (`uMsR`, em `js/massa.js`), por dentro da nuvem e no céu, e apaga em duas etapas.
- **Trovão** (`ondaTrovao` em `js/audio.js`): calculado pelo formato do raio. Cada trecho do canal manda um estalo, que chega na hora da sua distância; ecos, e o agudo se perde com a distância. Som a 510 u/s. A conta roda fora da linha principal.
- **Chuva**: a serra distante não brilha mais em azul através da tempestade, e a névoa baixa diminui na chuva.

## Cenário muito distante (v426)

- **Matas e prédios** (`js/longe.js`, `js/longe-worker.js`): além do raio dos objetos de perto, as mesmas árvores e prédios (mesmas regras e sorteios) viram peças simples, montadas em ladrilhos fora da linha principal. Uma chamada de desenho por ladrilho, e só dos que estão na tela.
- **Alcance** (opção "Alcance do cenário"): Ultra, matas até 20.000 u (13 km) e cidades até 16.000 u; Médio no PC, 9.500 e 9.000 u; Desempenho, 3,6 e 3 vezes o raio de perto. A bruma rasante recuou junto (`uBrL`).
- **Rodovias** (`js/campos.js`): cada eixo do chão tem o seu tamanho de pixel (`rdA`), e a estrada só some quando a largura dela some. Longe demais para ver cada carro, à noite fica o fio de luz do trânsito.
- **Pássaros** (`js/vida.js`): com o alcance em Longe ou Muito longe, 6 bandos e uma revoada a mais, entre 1.500 e 2.900 u.
- Custo (RTX 3050, 1500×800), sem e com as matas e os prédios distantes: Ultra cerca de 12 ms nos dois casos, Médio (WebGPU) 8,5 nos dois, Desempenho cerca de 8 nos dois. Não testado em celular.

## Travessia do portal sem emenda (v427)

- **Esfera só mostra o outro lado**: o clarão do Sol (`Fenda.tapa`), os raios de luz (`uEf` em `js/brilho.js`) e a cortina de chuva do lugar da nave apareciam por cima do outro mundo e sumiam de uma vez na passagem.
- **Depois de atravessar** (`Fenda.chegou`, 0 a 1 em 1,4 s): nuvens, sombras e raios de luz de lá entram aos poucos; a luz do Sol na nave gira da direção antiga para a nova; o reflexo guardado vira junto com a nave (`Reflexo.girar`) até o novo ficar pronto.
- **Gravador**: `onde.anda` no percurso `chao` dá a distância andada em cada instante (chaves). Perto da esfera o que se vê cresce depressa e do outro lado parecia parar: a cena freia ao entrar e acelera ao sair.

## v428 — mata que sumia em voo rápido, tempestade no horizonte, feixes e névoa

- **Mata (`paisagem.js`)**: acima de uns 1000 km/h a nave se afastava tanto do meio do lote que o limite entre grupos e árvores (`S = mn - uOff`) ficava negativo, e todos os grupos sumiam de uma vez. Agora ele nunca passa de 1 para baixo. O lote novo mira onde a nave estará na metade da vida dele, então `uOff` quase não oscila (era 440 a 800, ficou perto de 350 a 500 na mesma rota). Na mata, as árvores nascem onde havia grupo, mesmo em lugar seco ou alto.
- **Tempestade ao longe (`massa.js`)**: a massa vai aparecendo entre 50% e 97% do alcance do mapa, em vez de surgir de estalo, e a borda entre as fatias é misturada pela luz que passa. Antes acabava numa parede reta, de pé no horizonte.
- **Feixes de luz (`feixes.js`)**: a soma saturava e virava uma placa bege de borda dura que pulava em voo rápido. Agora é comprimida, o mapa é lido mais macio e o feixe em volta da própria nave não conta.
- **Névoa baixa (`nevoa.js`)**: chega em cerca de meio segundo (some devagar, como antes) e o mapa é refeito mais depressa depois de um salto grande.

## v429 — peças simples com material caprichado

- **Ideia**: a forma continua com poucas faces; quem dá realismo é a superfície, a luz e a sombra (como num filme de brinquedos). Tudo por conta, sem imagem nova para baixar.
- **`Reflexo.rico(mat, tipo)` (`reflexo.js`, só Ultra)**: veste um material Lambert com cor por vértice. A classe (tinta, madeira, pano, folha, vidro) é adivinhada pela cor. Junta de chapa, ferrugem, veio, verniz, sujeira, linha d'água, relevo, céu e Sol refletidos. `aco`: navio; `fibra`: barco pequeno; `geral`: o resto (píer, praia, aeroporto, base das missões, naves dos habitantes, relíquias, cachorro). `uRico.uUpR` é o "para cima", posto em `game.js`.
- **Navios (`mar.js`)**: fazem e recebem sombra; mancha escura e anel de espuma em volta do casco (`contato`).
- **Construções e veículos (`matP`, `paisagem.js`, Ultra)**: telha, tijolo, tábua, reboco, concreto, borracha e poeira na lataria, até uns 300 u. Partes novas: 3.8 vidro que acende à noite, 5.3 metal claro, 5.7 madeira pintada. `uPin` 4 = casa.
- **Torres, postes e faróis (`matL`)**: sujeira, ferrugem e brilho do Sol.
- **Modelos (Médio e Ultra; no Desempenho ficam os simples)**: casa com oitão, beiral, chaminé, porta e janelas; carro, picape, moto, caminhões e ônibus com caixa de roda, aro, colunas, espelho e para-choque; silo, vagão, galpão, posto e barco de rio; aeroporto com nervuras nos hangares, aparelhos no teto e carros de verdade no estacionamento.
- **Custo**: na cidade, no Ultra, o tempo por quadro ficou igual ao da v428 (cerca de 12 ms na RTX 3050).

## v430 — morros distantes com relevo e pedras na encosta

- **Morro de longe (`planetas.js`, Médio e Ultra)**: as fotos do chão acabavam a 1800 u e dali em diante sobrava cor lisa. Agora há sulcos de erosão em tamanhos fixos (590 u a 9 u), esticados ladeira abaixo (`lgR` altura, `lgD` luz na direção do Sol, `lgK` quanto entra), camadas de rocha, regiões ocre e cinza e divisa recortada entre pasto e pedra. Onde há fotos (Ultra), a da rocha segue em tamanho grande (75 e 310 u) até o horizonte.
- **Blocos de rocha (Ultra)**: em grupos nas encostas, fora das paredes a pique. Perto: `pedras` de `paisagem.js`, com lascas em volta. Longe: `longe-worker.js`, tipo 3, com a MESMA conta (mudou uma, mude a outra), e maiores no anel de fora. Material com pé escuro e musgo em cima.
- **Custo**: no Ultra, de 0,3 a 0,7 ms a mais por quadro na RTX 3050 (perto de 13 ms ao todo).

## v431 — sombra e luz no que está longe

- **Mapa de sombra longe (`sombra.js`)**: cobre todo o lote de `paisagem.js` (Ultra: 4600 de lado, 3072 pontos; Médio: 3000 de lado, 2048 pontos) e vale até 4000 u de altura. Antes ia a 1400 u, só no Ultra, e `traco.js` já o apagava a partir de 700 u. No Médio quem lê é o próprio chão (`sombraLg`, em `sombrau.js`). Se o jogo pesar, o mapa encolhe, mas não some mais.
- **Depois do mapa (`longe.js`, `chaoS`)**: cada árvore, mata, pedra e prédio distante tem um retângulo no chão, deitado na encosta (a inclinação vem de `longe-worker.js`, `G`) e esticado para longe do Sol. Cada ponto dele confere se a peça (um ovo, ou a caixa do prédio) está na frente do Sol. Só escurece o que já está desenhado, some na bruma, à noite e em encosta de costas para o Sol.
- **Luz nas copas (`VOLF`, `paisagem.js`)**: a partir de uns 150 a 500 u, o lado do Sol acende e o outro e a barriga escurecem. Antes a copa distante ficava de uma cor só.
- **Custo**: cerca de 1 ms por quadro na RTX 3050 (Ultra de 9,5 para 10 a 11 ms; Médio de 6 para 7 ms).

## v432 — variedade de árvores e capins, grama no Médio, margem de rio

- **Feitios de árvore (`MOLDE`, `especie()`, `paisagem.js`)**: a mesma malha, deformada na placa, vira oito formas (guarda-chuva, álamo, ovo, arbusto, inclinada, pinheiro fino, largo e araucária). O número vai somado ×4 ao azul da cor (perto) e no 4º byte da cor (longe). O sorteio é o MESMO em `longe-worker.js`: mudou um, mude o outro. Na mata em grupo, cada copa tem tom e altura próprios. Ipês também ao longe. Outono menos berrante no Médio e no Ultra.
- **Campinas (`planetas.js`)**: manchas de capim dourado, viçoso e avermelhado até o horizonte. `Planetas.campina()` faz a mesma conta em JS e dá a cor à grama (`grama.js`) e às touceiras. As frequências são em milésimos: o ruído do chão se repete a cada 256000 u.
- **Touceiras (`capins`, `paisagem.js`)**: capim alto de verdade até 640 u (Ultra) e 560 u (Médio); na beira da água, taboas.
- **Médio**: ganhou a grama do Ultra em volta da nave (opção "Perto", `so: 'medio'`) e textura de capim feita por conta no chão.
- **Margem de rio e lago**: barro molhado, seixos em trechos, faixa de capim viçoso e fundo de barro aparecendo no raso. Espuma branca só no mar e onde o rio cai. A fundura vem direto dos campos do relevo: pela inclinação de cada triângulo, saía em cacos escuros.
- **Custo**: na RTX 3050, Médio igual (cerca de 6 ms); Ultra perto de 1 ms a mais (cerca de 10 ms).

## v433 — a mata não some mais embaixo da nave; fotos novas; guia simples de gravação

- **O círculo ralo sob a nave** tinha quatro causas. (1) As malhas de `paisagem.js` tinham lugar para menos peças do que o lote pede (Médio: 3000 grupos de copas, para uns 4700): o que não cabia faltava num pedaço do chão. `MAXI` e `matas` agora cabem o lote inteiro; `g.sobra` conta as recusadas e deve ficar em 0. (2) Fora do Ultra, 60% dos grupos eram sorteados fora na metade de fora do lote (regra de quando não havia `longe.js`). Agora são todos, até `RMATA` (860 e 1150 u), e dali em diante os de `longe.js` nascem nos mesmos lugares (`MATA`). (3) No Ultra, os grupos davam lugar às árvores soltas num raio de 345 u mesmo do alto: agora só com a câmera a menos de 70 a 190 u das copas (`cresce()`). (4) O miolo de `longe.js` não ficava carregado, e ao disparar abria um buraco: agora fica pronto e escondido.
- Só sobe para a placa a parte usada de cada malha (`addUpdateRange`). Custo na mata fechada, RTX 3050: Ultra de 18,2 para 18,9 ms; Médio igual (8 ms).
- **Fotos do menu e capa**: refeitas com `ferramentas/capas.js`. O ponto da cidade do `trailer.js` tinha virado pantanal e foi trocado.
- **[GRAVAR-FACIL.md](GRAVAR-FACIL.md)**: passo a passo de foto e trailer para quem nunca fez, com o modelo `roteiros/simples.js`.

## v434 — barcos, boias e faróis não surgem mais do nada

- **Barcos (`mar.js`)**: nasciam prontos a menos de 1900 u. Agora nascem a até `ALC_N` (6500 u no Ultra, 4500 no Médio, 2400 no Desempenho), abaixo da linha do mar, e vão subindo conforme a nave chega perto, de preferência à frente dela. Ao chegar num lugar (`chega`, 1,5 s), podem nascer perto, crescendo do zero em 1 s. Frota maior, porque a área cresceu.
- **Boias, faróis, píeres e palmeiras**: crescem com a distância (`uLimM`) e a lista é montada meio segundo à frente da nave.

## v435 — câmera perto, sombra da nave nela mesma, distância ajustável

- **Câmera da 3ª pessoa (`game.js`)**: 8,6 a 10,6 u atrás (era 13 a 21,5) e a lente abre menos com a velocidade.
- **Configurações → Jogo → Ajustar a distância da câmera** (`cfg.cam`, `cfg.camD`, 60% a 300%): barra e, fora do simulador, roda do mouse.
- **Sombra própria (`heroi.js`, `propria`)**: mapa só da nave visto do Sol (1024 pontos no Ultra, 768 no Médio), camada 6, lido pelos materiais dela. Segue a opção Sombras.

## v436 — bases espaciais com pista e hangar, pouso rápido, câmera e motor no espaço

- **Bases das missões (`missoes.js`, `moldar`)**: pista de 373 m com setas e bordas acesas, pátio e hangar com campo de energia na boca. Sete modelos, um por missão: posto, colônia, mina, observatório, abrigo polar, depósito e plataforma flutuante (água e gigantes gasosos). A cor de destaque também muda.
- **Rente ao chão**: o rumo da pista é o do terreno mais plano, o piso fica 0,6 u acima do ponto mais alto embaixo dela e um aterro (`aterrar`) desce até o terreno em toda a volta. Nada nasce dentro da base (`base.limpo`).
- **Pouso em alta velocidade**: `pega(v)` diz a que distância o pouso automático assume, conforme a velocidade; `pouso.js` freia em proporção a ela, faz a volta se passar do ponto e alinha com a pista.
- **Câmera (`game.js`, `af*`)**: recuo suave ao decolar, ao deixar o ar e ao entrar na dobra; depois volta.
- **Motor espacial (`Config.velVacuo`)**: longe do chão e sem ar, o teto do foguete sobe aos poucos de 1050 para 2160 km/h, com mais aceleração.

## v437 — inspetor: vidro, tinta, chapa, painel solar, nomes e contato

- **Vidro (`inspetor.js`, `vidro`)**: esfera maciça que refrata de verdade (índice 1,5, entrada e saída), com o piso achado por conta e o céu vindo do reflexo. É só da bancada: a cúpula da nave continua sendo vidro fino transparente. As outras amostras não aparecem através dele.
- **Pintura (`Reflexo.TIPOS`)**: menos metal e mais áspera; no Ultra ganha um verniz leve (`MeshPhysicalMaterial`).
- **Solar (`Reflexo.celulas`)**: grade de células com filetes, na medida da peça (`celula`: lado da célula). De longe vira a cor média.
- **Chapa (alfa .82, `traco.js`)**: reflexo mais fraco e borrado. Vale para navios, hangares e abrigos.
- **Bancada**: os nomes desviam das amostras (embaixo, em cima ou somem) e o piso escurece no contato; sem traço de raios, a sombra do Sol também sai do piso.

## v438 — ouro sem verde, painel solar em cubo, nomes alinhados e contato mais firme

- **Ouro (`Reflexo.dourar`)**: o reflexo do ambiente perde quase toda a cor antes de ser tingido, senão céu azul vezes amarelo dava verde-oliva. Vale para a manta dos satélites.
- **Solar na bancada**: cubo de cantos redondos, com 4 células por lado.
- **Nomes**: fileira da frente embaixo, as de trás em cima.
- **Contato**: mais escuro junto da base, e as peças retangulares também têm sombra do Sol no piso.
