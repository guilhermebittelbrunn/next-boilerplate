# Relatório de QA: motivos de cancelamento na home do admin

Data: 2026-12-25. Branch `feat/cancellation-reasons-insight`. Nenhum critério falhou e não achei defeito que exija
voltar ao `/develop`. O que depende do portal real da Stripe continua sem verificação.

## Gates

| Comando | Resultado |
|---|---|
| `pnpm install --frozen-lockfile` | ok |
| `pnpm test` (root) | falhou na primeira vez: 6 testes de `apps/web/__tests__/headerSession.test.tsx`, com carga 41 na máquina |
| `pnpm --filter web exec vitest run __tests__/headerSession.test.tsx` | 11 de 11 |
| `pnpm exec turbo test test:emulator --continue` (JDK 21, sem `--force`) | 15 de 15 tarefas, 11 vindas do cache da primeira execução |
| `pnpm turbo run typecheck --filter=app --filter=api` | 2 de 2 |
| `pnpm check` | 1705 arquivos, sem achado |

| Workspace | Arquivos | Testes passando |
|---|---|---|
| `app` | 241 | 2139 |
| `api` | 216 | 3176 |
| `api` com emulador | 24 | 505 |
| `@repo/internationalization` | 8 | 74 |
| `@repo/sdk` | 12 | 59 |
| `web` | 61 | 544 |

A falha da `web` não vem deste diff, que não toca `apps/web`, e não se repetiu nas duas execuções seguintes. Trato
como instabilidade sob carga.

## Teste criado

`apps/api/__tests__/subscriptionCancellationRepository.test.ts` ganhou um caso: documento relido com
`canceledAt: null` seguido de novo cancelamento. Com o repositório anterior à correção do review ele falha
(`canceledAt` volta como `1970-01-01T00:00:00.000Z`); com o atual, passa.

Não criei teste caro. A transação e a consulta por faixa foram exercitadas à mão contra o emulador, e o plano decidiu
não manter teste de emulador para esta coleção. Os demais módulos tocados já têm cobertura unitária
(`subscriptionCancellation`, `billingState`, `billingSync`, `billingSummary`, `paymentsWebhookRoute`,
`billingInsightsSection`).

### Lacunas herdadas

| Lacuna | Veredito |
|---|---|
| Repositório relendo `canceledAt: null` | Fechada |
| Teste de emulador para `subscriptionCancellation` | Aberta por decisão do plano |
| Desistência processada antes do agendamento, sem perfil nem registro | Aberta e aceita; não reproduzi |

## Base mesclada depois da medição

A `main` recebeu o gerador de CRUD (#110) e os avisos do admin (#111) depois desta rodada. Mesclei as duas na branch
(`471dd201`) e resolvi três conflitos de documentação, em `CHANGELOG.md`, `docs/SUBPROCESSORS.md` e
`specs/BACKLOG.md`, mantendo os dois lados. Os dois arquivos do cartão não mudaram na base.

No código mesclado, `pnpm turbo run lint typecheck test test:emulator --continue` passou com JDK 21: 33 de 33
tarefas, nenhuma do cache. A `api` ficou com 3245 testes (523 com emulador), a `app` com 2185 e a `web` com 544.

Não repeti o navegador. As medições da seção "Navegador" são anteriores ao merge.

## Itens de "Verificar no /test"

| # | Item | Veredito | O que medi |
|---|---|---|---|
| 1 | Desistir e cancelar de novo | Confirmado | `canceledAt` foi a `null`, resumo vazio; no terceiro evento, data nova e `unused: 1`. Igual sem perfil |
| 2 | Desistir e depois `deleted` com a marca | Confirmado | `cause: "account_closed"`, `account_closed: 1` |
| 3 | Mesmo `event.id` e conteúdo repetido | Confirmado | Segunda entrega respondeu `duplicate: true`; um documento, contagem 1. Seis eventos em paralelo: um documento |
| 4 | `updated` antigo depois de `deleted` | Confirmado | `ended: true` mantido |
| 5 | `deleted` depois do expurgo | Confirmado | `POST /account/deletion` 200; um documento, sem id da Stripe, perfil ou uid; perfil não recriado |
| 6 | Motivo que chega depois | Confirmado | `not_informed: 1` virou `too_expensive: 1`, um documento |
| 7 | `feedback` inventado | Confirmado | `other: 1`; o valor cru fica no documento e não sai na resposta |
| 8 | "Termina em" com `cancel_at` | Confirmado | "Termina em 24 de janeiro de 2027"; com data sete meses à frente, "Renova em" |
| 9 | Usuário comum | Confirmado | 403 `ADMIN_FORBIDDEN`; sem token, 401 |
| 10 | Cartão nos 3 idiomas, temas e larguras | Confirmado | Detalhe abaixo |
| 10b | Altura do esqueleto | Derrubado como equivalente | `h-72` mede 288 px; o cartão mede 500 (1440, duas listas), 702 (390), 241 (uma lista curta) e 176 (vazio) |
| | Itens que pedem conta da Stripe | Impossível sem infra externa | Formato do portal, momento do motivo, retorno do comentário, status da `incomplete` |

Do handoff: a lista única em tela larga ocupa mesmo a metade esquerda (520 px de 1111). Não atrapalha a leitura.

## Navegador

Perfis medidos: pt-br, en e es, claro e escuro, 1440×900 e 390×844, com nove motivos e três outras causas.

- Cartão de 1111×500 px em 1440 (listas lado a lado, 520 px cada) e de 358×682 a 702 px em 390 (empilhadas).
- Contraste: 17,76 (título e linhas) e 6,02 (descrição, subtítulos, nota) no claro; 16,31 e 7,32 no escuro.
- Sem rolagem horizontal, sem texto cortado, sem sinal de porcentagem, sem elemento focável e sem animação. Com
  `prefers-reduced-motion` não há o que reduzir. Sem erro de página no console.
- Fonte a 200% em 390 px: nada transborda.
- Números grandes: `1.234` e `12.345` em pt-br, `1,234` em en, `1234` em es, que é a regra do espanhol para quatro
  dígitos.
- Estados: só motivos, só outras causas, vazio do cartão (3 idiomas), vazio da seção (3 idiomas), cancelamentos sem
  venda, só registros com 91 dias (cai no vazio da seção), carregando, erro e "Tentar de novo".
- Modo `simple`: a seção some e o browser não chama `/payments/summary`.

A home é pré-carregada no servidor, então esqueleto e erro só aparecem quando essa pré-carga falha. Para vê-los usei
um proxy de teste entre o app e a API. A mensagem de erro exibida ("500 - Internal Server Error") veio do código
inventado pelo proxy; não verifiquei o texto de uma falha real da API.

Hierarquia (pergunta 5 do gate): dentro do cartão vencem o título e a coluna de motivos com as contagens. Na tela
inteira, o gráfico de planos pesa mais que o cartão, que é o último bloco da página.

Prints em `test/e2e/` (ignorados pelo git). Enviei seis ao board: home do admin em claro e escuro, home em 390 px
(claro e escuro) e aba de cobrança em claro e escuro. As primeiras capturas por elemento saíram em branco e foram
substituídas por capturas da janela.

## Impeccable e outras lentes

`audit` do cartão, só leitura, sem salvar relatório. O projeto não tem `PRODUCT.md`; usei `docs/DESIGN.md`.

| Dimensão | Nota |
|---|---|
| Acessibilidade | 3 |
| Performance | 4 |
| Tema | 4 |
| Responsivo | 4 |
| Integridade | 4 |
| Total | 19/20 |

`impeccable detect` nos dois arquivos da tela: nenhum achado. `sloplint`: 0 FAIL, 0 REFLEX, 0 WARN; a camada
renderizada não rodou por falta de `puppeteer-core`. Nenhum P0 ou P1. Não rodei `critique`: é um cartão novo numa
tela existente. `mobile-native` e as skills de movimento não têm o que medir, porque o cartão não tem toque, campo nem
animação. O cartão não exibe texto digitado por usuário, então o pior caso do `break-ui` se resume a números grandes,
fonte ampliada e listas vazias. O diff não toca a `apps/web`.

### Sugestões de design (não bloqueiam)

- P3: o `CardTitle` é um `div`. Leitor de tela navegando por títulos passa de "Cobrança" (h2) para "Pediram para sair"
  (h3) sem ouvir o nome do cartão. Os outros cartões da seção têm o mesmo desenho.
- P3: o esqueleto de 288 px não corresponde à altura do cartão. Como o cartão é o último bloco, a troca não desloca
  conteúdo acima.

## Observação de comportamento

Quem tinha cancelamento agendado e passa a ter `cancel_at` depois do período corrente recebe o aviso
`subscriptionReactivated` (visto no teste do item 8). Faz sentido, porque a assinatura volta a renovar, mas o aviso
sai mesmo quando quem mudou a data foi o dono no Dashboard. A regra vem de `isCancellationScheduled`, em
`apps/api/(shared)/lib/billing-state.ts`.

## Ambiente

Subi uma pilha própria em portas alternativas: emuladores Auth 9195, Firestore 8185 e Storage 9295 (hub 4495,
logging 4595, websocket 9155), API 3112, app 3110, stub da Stripe 12111 e o proxy 3113. As chaves da Stripe eram de
mentira e as chamadas do SDK foram redirecionadas para o stub. Os arquivos de apoio ficaram em `/tmp/qa-cancel-VA4w/h`,
fora do repositório.

Não reutilizei nenhum serviço. A suíte com emulador usou 8080 e 9199, que estavam livres, e os liberou ao terminar.
No fim encerrei os processos que subi, pelos PIDs, e fechei as sessões `qa-cancel` e `qa-cancel-user` do
`agent-browser`. Todas as portas da pilha ficaram livres.

Contas criadas, só no emulador e descartadas com ele: `qa-cancel-admin@example.com`, `qa-cancel-user@example.com`,
`qa-cancel-gone@example.com` (excluída no teste) e `qa-cancel-bill@example.com`. Nada foi criado em projeto Firebase
ou na Stripe.

## Pendências

- Ligar a pergunta de motivo no Customer Portal, em sandbox e em live.
- Rodar o roteiro de sandbox de `docs/PRE-PRODUCTION.md`, item 12, passo 2.
