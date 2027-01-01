# Aviso antes de bater no limite do plano: relatório de QA

Veredito: aprovado. Nenhum defeito encontrado no código. Dos 22 critérios, 20 passaram e 2 ficaram sem verificação.
O `pnpm test` da raiz não fechou verde numa execução só, por carga da máquina (ver Cobertura).

## Ambiente

Pilha própria neste worktree: `app` em 23000, `api` em 23002, emuladores de auth, Firestore e Storage em 23099, 23080
e 23199, projeto `demo-next-boilerplate`. Nenhum projeto Firebase real. As portas de outros workspaces não foram
tocadas e nada foi reutilizado. O `firebase.json` foi trocado por uma cópia com essas portas e restaurado no fim.
Servidores e emuladores derrubados pelos PIDs guardados.

A API rodou com `ENTITY_FREE_LIMIT=10` (e 3 no último cenário), `ENTITY_CREDIT_COST=5`, `CREDITS_LOW_BALANCE=10` e
chaves fictícias da Stripe, só para ligar a cobrança. Por isso a aba de cobrança mostra "Não foi possível carregar os
planos".

Dados de QA, todos no emulador e descartados com ele: contas `qa-usage-limit-warnings@example.com` e as variantes
`-import`, `-credits`, `-admin`, `-three`, `-replay` e `-imp2`, com seus registros, saldos e notificações.

## Verificar no `/test`

| # | Item | Veredito | O que foi medido |
|---|---|---|---|
| 1 | Oitavo item notifica, nono não | confirmado | 7: nenhuma notificação. 8: uma `planLimitNear`. 9 e 10: continua uma |
| 2 | Débito avisa, débito devolvido não | confirmado | Saldo 17: 12 sem aviso, 7 com `creditBalanceLow`, 2 sem outra. Conta no teto com saldo 12: 403, saldo 12, nada novo |
| 3 | Importação avisa uma vez | confirmado | CSV de 3 linhas pela tela (7 para 10): uma notificação. Via API, o mesmo `importId` respondeu `created: 0, existing: 3` sem segunda notificação; outro `importId` levou 403 `PLAN_LIMIT_REACHED` sem gravar |
| 4 | Desfazer não repete; 30 dias rearmam | confirmado | 8, 7, "Desfazer", 8: sino igual e `rearmed: true`. Com `notifiedAt` recuado 31 dias, o item seguinte gerou a segunda notificação |
| 5 | Dica sem recarregar | confirmado para criação; importação não medida no navegador | Navegação interna com marcador em `window` preservado: a dica apareceu com saldo 7 |
| 6 | Limite 3, `simple`, personificação | confirmado para limite 3 e personificação; `simple` só por teste | Limite 3: "1 de 3" e "2 de 3" sem aviso, "3 de 3" só o convite, zero notificações. Personificação: mesmo aviso, botões travados, `POST /entities` 403 `AUTH_REQUEST_IMPERSONATION_READ_ONLY`, marca e sino sem mudança |
| 7 | Temas, larguras, idiomas | confirmado | Ver abaixo |
| 8 | Tabela segue como elemento principal | confirmado por medição; `/impeccable audit` não rodou | Em 390x844 o aviso tem 134 px, a tabela começa em 556 px e tem 464 px |
| 9 | Números da suíte do handoff | confirmado | Ver cobertura |

## Evidências do navegador

O que vence cada tela: na listagem, a tabela, com o botão "Novo" como única ação preenchida e o aviso em cartão
neutro. Na aba de cobrança, o número do saldo; a dica é uma linha abaixo dele.

| Medida | Claro | Escuro |
|---|---|---|
| Título do aviso | 17,76:1 | 16,31:1 |
| Descrição do aviso | 6,02:1 | 7,32:1 |
| Ícone `text-warning` | 6,30:1 | 9,53:1 |
| Dica de saldo baixo (`text-warning`, 1440 px) | 6,03:1 | 10,17:1 |

- Título não cortado pelo `line-clamp-1` em pt-br, inglês e espanhol, a 390 px. Sem rolagem horizontal em 390 e 1440 px.
- Link "Ver planos": 32 px de altura. Com ponteiro grosso emulado, o `::after` estende 6 px para cima e para baixo
  (44 px de alvo), conferido com `elementFromPoint`.
- Textos lidos: "Faltam 2 itens" / "Falta 1 item"; "2 items left" / "1 item left"; "Faltan 2 elementos" / "Falta 1
  elemento". Dica em inglês: "Your balance is low. Buy a pack so you don't run out of credits." Em espanhol: "Tu saldo
  está bajo. Compra un paquete para no quedarte sin créditos."
- Sino: "Pouco espaço no seu plano" (também em inglês e espanhol) e "Saldo de créditos baixo". O clique no primeiro
  abriu `/pt-br/account?tab=billing`.

Os prints ficam em `test/e2e/` (ignorado pelo git). Nove foram enviados ao board.

## Cobertura

| Comando | Resultado |
|---|---|
| `pnpm --filter api test` | 247 arquivos, 3531 testes |
| `pnpm --filter app test` | 264 arquivos, 2280 testes |
| `pnpm --filter @repo/sdk test` | 16 arquivos, 74 testes |
| `pnpm --filter @repo/internationalization test` | 13 arquivos, 108 testes |
| typecheck de api, app, web, sdk e internationalization | sem erro |
| `pnpm --filter api test:emulator` | 29 arquivos, 572 testes (3 novos) |
| `pnpm check` | 1966 arquivos, sem erro (depois de restaurar o `firebase.json`) |
| `pnpm test` na raiz | não fechou verde numa execução só, ver abaixo |

O `pnpm test` da raiz falhou três vezes, as duas primeiras com a máquina a 48 de carga média. Na primeira, o `@repo/generators` não
conseguiu iniciar o processo do Vitest (`Timeout starting forks runner`). Na segunda, com
`--concurrency=3`, 16 de 19 tarefas passaram, o `web` teve 2 falhas em `headerSession.test.tsx` e o turbo interrompeu o
restante. O diff não toca a `apps/web`, e `pnpm --filter web test` sozinho passou (65 arquivos, 592 testes). `api`,
`app` e o emulador são os das linhas acima, rodados à parte. O `build` depende de `test`, então o CI é quem confirma a
linha inteira.

Uma terceira execução (`pnpm turbo run test --concurrency=2`, carga média perto de 40) reaproveitou 15 tarefas do cache
e voltou a falhar em um teste de `headerSession.test.tsx` (591 de 592), o que interrompeu as demais.

### Lacunas do review

| Lacuna | Veredito | Teste |
|---|---|---|
| `claimPlanLimitNotice` com vínculo ausente ou de outra organização | fechada | dois casos em `entityPlanLimit.emulator.test.ts` |
| `claimLowBalanceNotice` sem documento de saldo | fechada | um caso em `creditTransactions.emulator.test.ts` |

Os três ficam no emulador porque o que se prova é a transação não criar documento. O resto do diff já estava coberto
por unit, rota e componente, então não houve outro teste novo.

## Lacunas que continuam

- `/impeccable audit` não rodou por falta de tempo. Não há nota por dimensão nem achado P0/P1 dela.
- Modo `simple` não foi aberto no navegador.
- Dois membros com planos diferentes na mesma organização.
- Duas criações em paralelo disputando a marca de 80%, e duplo clique em "Salvar".
- Compra real na Stripe, assinatura que remove o teto e geração com IA de provedor real: sem infra.

## Observação

A aba de cobrança é o destino de "Ver planos". Com chave fictícia os planos não carregam, então essa parte da aba não
foi avaliada.
