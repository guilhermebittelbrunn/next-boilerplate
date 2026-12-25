# QA: seleção múltipla e ações em lote

Rodada de 2026-12-23 na branch `feat/list-bulk-actions`. Nenhum teste falhou e nenhum critério reprovou. Há um achado P2
de layout (o aviso cobre parte da barra no fim da página, no desktop) e alguns P3. Nenhum código de produção mudou. Os
critérios, um a um, estão em [`criterios-aceite.md`](criterios-aceite.md).

## Testes e gates

| Comando | Resultado |
|---------|-----------|
| `pnpm check` | 1528 arquivos, sem erro |
| `pnpm turbo run typecheck` (api, app, web, sdk, design-system, internationalization) | 6 de 6 |
| `pnpm --filter @repo/internationalization test` | 74 testes em 8 arquivos |
| `pnpm test` (sem `--force`, JDK 21) | 15 tarefas ok, 13 do cache na segunda execução |
| dentro dele: `app` | 224 arquivos, 2021 testes |
| dentro dele: `api` | 185 arquivos, 2877 testes |
| dentro dele: `api` `test:emulator` | 20 arquivos, 418 testes |

A primeira execução do `pnpm test` falhou em `api#test:emulator` porque a porta que escolhi para o Storage (9499) já era
de outro processo. Para rodar, troquei por um tempo as portas de Firestore e Storage no `firebase.json` (9791 e 9792) e
restaurei o arquivo; a 8080 estava ocupada por um processo que não é meu.

### Testes criados

| Arquivo | O que entrou |
|---------|--------------|
| `apps/app/__tests__/entitiesListSelection.test.tsx` (8 para 11) | falha ao ativar mantém seleção e foco; interruptor bloqueado, segundo clique ignorado e linha marcada durante a requisição preservada; barra escondida com erro de carga e marcas de volta depois |
| `apps/api/__tests__/entitiesRouteBulk.test.ts` | 401 sem sessão nas três rotas; `enabled` que não é booleano |

Todos na faixa barata. Não criei teste de emulador: `entityBulk.emulator.test.ts` já prova posse, limite do plano e a
disputa pela última vaga. Para SDK, schema, repositório, `Table`, `Checkbox` e hook, os testes da entrega bastam.

### Lacunas herdadas

| Lacuna | Veredito |
|--------|----------|
| Marcar mais linhas enquanto a requisição corre | fechada |
| Falha ao ativar ou desativar | fechada |
| Interruptor bloqueado durante o lote | fechada |
| Barra escondida com erro na lista | fechada |
| Sem spec nova no Playwright | fora de escopo (§10.1 do plano); a suíte `pnpm e2e` não rodou aqui |

## Lista "Verificar no `/test`"

| # | Item | Veredito | O que foi medido |
|---|------|----------|------------------|
| 1 | Suíte de `apps/app` | confirmado | 2021 testes passam |
| 2 | Estado desatualizado | confirmado | registro desativado por `PUT` em outra sessão apareceu desativado junto com o outro depois de "Desativar", com um `POST` e nenhum `GET` |
| 3 | Barra com erro de carga | confirmado | barra e tabela saem juntas; "Tentar de novo" traz as marcas. Enquanto o React Query ainda tenta, as duas ficam |
| 4 | 390 px e 320 px | confirmado em 390; em 320 passa de 80 px | 69 px nos três idiomas com 110 marcadas, ícones com desvio 0; em 320 px, inglês, 85 px |
| 5 | Rótulos em 768 e 1024 px | confirmado | só ícone em 768; rótulos em 1024 e 1280; uma linha de 69 px nos três |
| 6 | Foco, cinco linhas da §6.3 | confirmado | cabeçalho ao limpar e ao concluir; busca quando a lista esvazia; foco intocado depois de sair da barra; "Excluir" ao cancelar e na falha; botão acionado na falha de status |
| 7 | Clique duplo | confirmado | um `POST` em desativar, ativar e excluir |
| 8 | Desfazer depois de sair e parcial com limite | confirmado | 2 restauradas a partir do playground; "Entidades restauradas: 3 de 8. Não voltaram: 5." |
| 9 | Aviso x barra e caixa focada | derrubado em parte | ver o P2; a caixa focada nunca ficou atrás da barra |
| 10 | Contraste | confirmado | valores nos critérios; o menor é 4,51 ("Excluir" com mouse, escuro) |
| 11 | `curl` nas três rotas | confirmado | 400 `BULK_LIMIT_EXCEEDED` com 101; id alheio intacto; 403 personificando |
| 12 | `test:emulator` completo | confirmado | 418 testes, com Firestore e Storage |
| 13 | Tabela sem seleção | confirmado em usuários do admin e playground | 0 caixas. Membros e convites estão desligados neste ambiente; sessões e auditoria não abriram |
| 14 | 429 com `ARCJET_KEY` | 🔒 não verificável | sem a chave |

As afirmações marcadas no handoff como "a verificar" são as mesmas desta lista.

## Ambiente do e2e

| Serviço | Porta | Origem |
|---------|-------|--------|
| Emulador Auth | 9793 | subido por mim |
| Emulador Firestore | 9791 (hub 9794, logging 9795) | subido por mim |
| `apps/api` (`next dev`) | 3302 | subido por mim, reiniciado para os cenários de falha e de limite |
| `apps/app` (`next dev`) | 3300 | subido por mim |

Projeto `demo-next-boilerplate`, sem projeto real. Nenhum `.env` foi criado: as variáveis foram exportadas no shell. A
config temporária do Firebase ficou em `/tmp` e foi apagada. Para o limite do plano, usei `ENTITY_FREE_LIMIT=8` com
chaves da Stripe inventadas, sem abrir nenhuma tela de cobrança.

Teardown: 3300, 3302, 9791, 9792, 9793, 9794 e 9795 ficaram livres. Seguem ocupadas por processos que já existiam e não
toquei: 8080 (PID 29249), 9399 e 9499 (PID 94265) e 3102 (PID 2008). Apaguei os dois `firestore-debug.log` gerados.

Dados de QA, todos no emulador e perdidos com ele: `qa-bulk-user@example.com`, `qa-bulk-other@example.com` e
`qa-bulk-admin@example.com`, além dos registros "QA ...". Nada entra no `PRE-PRODUCTION.md`.

### Como a aba oculta afetou as medições

O Chrome sem janela reporta `visibilityState: "hidden"`, e isso distorceu três coisas:

- animações e transições paravam, então medi contraste com `transition: none` e forcei quadros com screenshot;
- o React Query não reexecutava o pedido com falha; para ver o erro de carga, sobrescrevi `visibilityState`;
- a cópia oculta do HTML de streaming (`div#S:1`) ficava no DOM, com uma segunda caixa de cabeçalho, e o foco caía no
  `body` depois de excluir tudo. Entrando na lista por navegação no cliente, sem essa cópia, o foco vai para a busca.

## Evidências

- Exclusão de cinco: diálogo "Excluir 5 entidades?", aviso "5 entidades excluídas. / Desfazer", depois "5 entidades
  restauradas." e painel com 8 registros e 7 ativas.
- Acima do teto: "110 selecionadas / Máximo de 100 por vez", três botões com `aria-disabled="true"`, nenhum pedido.
- Com exatamente 100: um `POST`, "100 entidades desativadas.".
- Personificação: 0 caixas, sem barra, sem `output`, interruptores desabilitados, "Modo somente leitura".
- Árvore de acessibilidade: `checkbox "Selecionar todas as linhas visíveis" [checked=mixed]`, `checkbox "Selecionar QA
  Novo 5" [checked=true]`, `region "Ações em lote"` com "Ativar", "Desativar", "Excluir" e "Limpar seleção".
- Distância no teclado: 15 Tabs da primeira caixa até "Excluir" com 4 linhas; 61 paradas até a barra com 20.

Os prints ficam em `test/e2e/`, que o `.gitignore` descarta. O texto acima é o registro.

## Impeccable (`audit`, lista de entidades)

Só leitura. O detector rodou em modo estático sobre quatro arquivos, sem apontar item; ele mesmo avisa que esse modo
não avalia contraste nem tamanho, que medi no navegador. Não há tela nova, então não rodei `critique`. Não salvei o
relatório no armazenamento da skill.

| Dimensão | Nota (0 a 4) | Motivo |
|----------|--------------|--------|
| Acessibilidade | 3 | nomes, estado parcial, foco e anúncio corretos; leitor de tela não ouvido |
| Performance | 3 | sem animação nova; a seleção refaz a tabela inteira a cada marca, sem efeito visível com 110 linhas |
| Tema | 4 | só tokens; claro e escuro medidos |
| Responsivo | 3 | alvos de 36 px; 85 px em 320; aviso sobre a barra no fim da página |
| Integridade | 4 | reaproveita `Container`, `AlertDialog`, `Button` e `Checkbox` |
| Total | 17/20 | bom |

Em cada tela, o título "Entidades" e o botão "Novo" continuam vencendo; na barra, a contagem.

`sloplint` em `EntitySelectionBar.tsx`: 1 `FAIL` (26a) e 2 `REFLEX`, os mesmos já dispensados (foco, press e
desabilitado moram no `Button`, e o anel apareceu no navegador). O modo renderizado não rodou por falta de
`puppeteer-core`. Não há animação nova, então `review-animations` não se aplica.

## Achados e sugestões

Nenhum P0 ou P1.

### P2: o aviso cobre parte da barra com a página no fim (desktop)

- Repro: 1440 por 900, mais de uma tela de registros, role até o fim, dispare um aviso e marque uma linha.
- Medido: aviso de 751 a 804 px; barra de 775 a 844 px; botões de 792 a 828 px. Os 12 px de cima de "Desativar",
  "Excluir" e "Limpar seleção" ficam cobertos. O centro dos botões continua clicável, e o aviso some sozinho ou no X.
- Com a barra grudada na borda (página no meio, ou 390 px) não há sobreposição.
- Onde: `packages/design-system/styles/globals.css:279-288`, que fixa 96 px de recuo. O diff não toca esse arquivo.
  Pela regra, outras telas com barra fixa devem ter o mesmo, mas não medi.
- Sugestão: somar ao recuo a margem de baixo do layout, ou calcular o recuo pela posição da barra.

### P3

- O interruptor de um registro com `$&` no nome é anunciado como "Entidade ativa: QA {name} preco". A linha é anterior ao
  diff (`EntitiesListClient.tsx:132-135`, igual em `main`). Use função no `replace`, como a caixa de seleção já faz.
- A trilha "Início" recarrega a página inteira (`Header.tsx:34` usa `BreadcrumbLink` com `href`), e o aviso com
  "Desfazer" se perde. Vale também para a exclusão individual e é anterior a esta entrega.
- Em 320 px a barra passa de 80 px com o texto do limite.
- Do teclado, chegar à barra numa lista longa exige muitos Tabs. O plano já registrava o risco.

## Cross-check

| Eixo | Resultado |
|------|-----------|
| `app` x `web` | a `web` não mudou e não subiu |
| Comum, admin, personificação | comum opera; o admin não ganha seleção em usuários; personificando não há seleção e a API recusa |
| `subscription` x `simple` | rodei `subscription`, com cobrança desligada e ligada; `simple` não rodou e depende só do limite do plano |
| Mobile x desktop | 320, 390, 768, 1024, 1280 e 1440 px |
| Claro x escuro | os dois medidos |
| Idiomas | pt-br, en e es na barra; diálogo conferido em pt-br e es |

## O que falta testar

Leitor de tela real, toque em aparelho, 429 com `ARCJET_KEY`, modo `simple`, e as telas de membros, convites, sessões e
auditoria no navegador.
