# Auditoria e expansão de Creta

30 de dezembro de 2026 · versão `creta-2026-12-30` · base `364848c`

As operações 10 e 11 ganharam uma rota opcional cada. Os percursos automatizados chegaram à tela de resultados nas duas missões. O risco de progressão mais grave estava em Cnossos, onde era possível concluir a missão sem provas e com o furgão intacto.

## Escopo e método

Abri o GitHub Pages em Chromium e entrei na operação 01 pelos botões Operações, dossiê e Iniciar missão. O personagem avançou de Z 41 para 38,075, disparou uma vez e abriu a pausa. O HTML recebido coincidiu byte a byte com o de `364848c`. O restante da auditoria foi local, em Chromium 133 com Playwright e WebGL via SwiftShader.

Antes de editar, executei a [matriz de campanha](operacoes.md) na cópia original. Repeti a matriz com as expansões. Em ambas, 27 de 27 operações passaram por início, simulação, movimento, checkpoint, recarga, morte, transição forçada e menu. A matriz inclui três secretas. Ela força o relatório de missão, o que explica por que passou mesmo com a fuga defeituosa. Após os ajustes de acabamento, repeti os percursos específicos da 10 e da 11.

## Falhas verificadas

| Onde | Antes | Depois |
|---|---|---|
| 10 · extração | Após armar a carga e adiantar a explosão, Manolis encerrava a missão com provas e furgão ainda ativos. | Exige três provas, sabotagem, carga e explosão. A interação informa a pendência. |
| 10 · checkpoint | Ao pegar a peça e recarregar, o jogo mantinha uma prova nas flags, mas exibia 0/3. | Mostra 1/3 e indica a próxima prova. As fotos obtidas ficam registradas. |
| 10 · colunas | A borda visível do capitel ficava fora do volume de colisão. | O capitel tem volume próprio, sem bloquear o vão inferior. |
| 11 · nascimento | Os três soldados a2, b2 e c2 intersectavam obstáculos no teste com raio de 0,32 m. | Nenhum dos 16 soldados iniciais intersectou sólidos no mesmo teste. |
| 11 · checkpoint | Uma peça destruída e outra armada voltavam com o texto 0/3 e a segunda carga perdida. | Voltam a contagem, o alvo, o pavio, o incêndio e o dano das pilhas. O save antigo sem os novos campos continua aceito. |
| 11 · embarque | A tecla de uso chamava a ação mesmo com o aviso de aliado caído. | A ação verifica novamente a situação de Manolis e dos três canhões. |
| 11 · cenário | A areia avançava sob a lancha e havia colisão residual após a explosão das pilhas. | O bote fica na linha da água e a pilha removida deixa de bloquear passagem e tiros. |
| Materiais | Seis avisos de propriedade bump inválida no perfil baixo ao montar 10 e 11. | Nenhum aviso na repetição das quatro vistas. |

## O que explorar

**10 · O Que Há em Cnossos.** A leste do furgão, as placas, a estrada e os cabos levam à central. O novo trecho avança 16 m além do limite antigo em uma faixa de 48 m. Há uma patrulha, coberturas, um kit médico e munição. Segure a tecla de ação no painel para apagar o holofote sem disparar. A abertura lateral leva de volta ao furgão. Os acessos do palácio também ganharam sinalização. O trabalho reaproveita as correções e testes de Cnossos da revisão `0473678` sem reverter a versão atual do pastor.

**11 · Labirinto.** Saia pela esquerda na estrada sul e suba a escadaria de serviço. A plataforma oeste ganhou uma faixa de 16 × 72 m, trincheiras, uma patrulha e um paiol com uma terceira carga. O desvio permite guardar granadas. Siga para o primeiro canhão pelo flanco e desça pela trilha leste até a luz do bote. A rota original pelo portão permanece aberta.

As dimensões representam faixas de terreno, incluindo paredes e construções. A contagem de operações permanece em 27.

## Percursos e limites

| Medição | Cnossos | Labirinto |
|---|---:|---:|
| Objetivos, incluindo opcionais | 6 → 7 | 4 → 5 |
| Inimigos iniciais | 17 → 18 | 15 → 16 |
| Pontos de navegação | 1.357 → 1.451 | 1.226 → 1.482 |
| Distância percorrida com desvios | 461 m | 370 m |
| Objetivos concluídos no roteiro automatizado | 7/7 | 5/5 |
| Extração pela interação do jogo | Manolis | Bote |

O roteiro dirige o personagem com entradas de movimento a 60 passos por segundo, mira e aciona interações. Usa a câmera para as duas fotos. Não reposiciona o jogador entre os trechos. Recarrega checkpoints, mantém a IA parada e avança os temporizadores separadamente. A distância é a soma do deslocamento nesse roteiro, não o aumento do tamanho da fase. O teste não mede o tempo de fuga sob fogo nem a dificuldade de vencer a patrulha. Um cenário separado testa falha do comboio, alarme, granada, pilha em chamas, recompensa única e bloqueio de saída.

## Custo gráfico

Medições de um quadro por câmera, 800 × 450, qualidade baixa, campo de visão de 75°, resolução adaptativa desligada e arma oculta. Blocos com o mesmo material nas seis faces passaram a usar uma única chamada de desenho. O ajuste mantém os volumes de colisão e a geometria.

| Vista | Chamadas antes → depois | Triângulos antes → depois |
|---|---:|---:|
| 10 · chegada | 726 → 541 | 288.941 → 277.317 |
| 10 · vista do furgão para o leste | 118 → 141 | 111.239 → 115.271 |
| 11 · portão sul | 872 → 339 | 222.024 → 223.014 |
| 11 · enseada | 59 → 75 | 6.840 → 8.508 |

Os novos detalhes aumentaram o custo das vistas laterais. As reduções na chegada não demonstram ganho equivalente de FPS. Faltam medição em GPU física, teste em Android e partida humana com IA ativa até as duas extrações.

## Como reproduzir

Na raiz do projeto com Node, Playwright e Chromium instalados, execute os comandos abaixo. A matriz completa grava os relatórios da campanha. Passar apenas alguns IDs ao teste da matriz substitui o relatório local pelo subconjunto.

```sh
node qa/test_operation_progress.cjs
node --test qa/test_knossos.cjs
node qa/test_cp03h_browser.cjs
node qa/test_crete_routes.cjs
node qa/measure_crete.cjs
node qa/test_frame_pacing.cjs
node qa/test_state_transitions.cjs
```

Para repetir as medições da base, defina QA_ROOT com o caminho da cópia de `364848c` ao chamar o medidor da nova versão.

Os 13 testes isolados de Cnossos passaram, assim como as verificações de escadas, provas, fotos, bloqueio de fuga, recarga e resultado no navegador. Duas verificações gerais falharam na primeira execução e passaram individualmente após ajuste dos testes. No Chromium 133, a leitura inicial do relógio global acompanhava o valor final mesmo com 300 passos e 5 s de missão. A verificação agora captura o valor inicial e confere os três relógios. A troca de telas espera o primeiro avanço de simulação por até 10 s em vez de presumir que ele ocorrerá em 600 ms.
