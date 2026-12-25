# Resumo semanal do produto por e-mail: revisão

Escopo: `git diff origin/main...HEAD` em `5abd7b1a`. Leitura de código e gates estáticos; nada foi executado.

**Veredito: aprovado, sem bloqueante.** Cinco pontos corrigidos no working tree e um risco aceito.

## Branch

`feat/admin-weekly-digest`, definida pelo board e reutilizada. O nome passa no regex do padrão.

## Achados

| Sev. | Onde | Problema | Ação |
|---|---|---|---|
| 🟡 | `packages/internationalization/translations/packages/email/index.ts:185`, `:394`, `:607` | A nota dizia que a receita soma "faturas de assinatura". O webhook grava toda `invoice.paid` (`apps/api/app/(routes)/webhooks/payments/route.ts:195`) e `listPaidBetween` não olha `subscriptionId`: uma fatura avulsa criada no Dashboard da Stripe entra na soma. A nota também não avisava que reembolsos não são descontados, como a home do admin avisa | Nota corrigida nos 3 idiomas; limite descrito no `FORKING.md` |
| 🟡 | `docs/SECURITY.md:21`, `:39` | O merge da `main` trouxe três rotas em `entities/bulk/*`, e os totais ficaram em 98, 71 e `entities` ×8 | Remedido com os comandos do documento: 101 rotas, 74 com guard, 27 sem, `entities` ×11 |
| 🟡 | `apps/api/(shared)/lib/weekly-digest-delivery.ts:147` | Se a Resend aceita o e-mail e `markSent` falha, ou a resposta se perde, a execução do dia seguinte envia de novo. A chave de idempotência dura 24 horas e muda quando um número muda, então não cobre esse caso | Aceito: o plano prefere repetir a perder. Faltava na documentação; incluído no `FORKING.md` |
| 🟢 | `apps/api/env.ts:64` | O comentário de `CRON_SECRET` dizia que toda rota agendada responde 503 sem o segredo. O resumo sem destinatários responde 200 | Comentário corrigido |
| 🟢 | `docs/SUBPROCESSORS.md:33`, `docs/ROPA.md:92` | `weeklyDigest` não estava na linha do Firestore, e a ROPA omitia a reserva e a data de atualização | Incluídos |
| 🟢 | `scripts/env-doctor/features.mjs:190` | Com `WEEKLY_DIGEST_RECIPIENTS` preenchida só com endereços inválidos, o `env:doctor` diz "ligado", e a rota responde 503 | Não corrigido. O 503 e o log da rota já mostram o erro |
| 🟢 | `apps/api/(shared)/lib/weekly-digest-delivery.ts:97` | Barra no fim de `NEXT_PUBLIC_APP_URL` gera `//` no link | Não corrigido. `lifecycle-email-delivery.ts:22` e `security-alerts.ts:47` montam o link do mesmo jeito |

## O que a leitura confirmou

- **Reserva:** a transação lê e grava o mesmo documento, então duas execuções simultâneas têm um vencedor. A reserva
  vence em 5 minutos, e a rota para em 60 segundos na Vercel. `sentWeek` só muda depois do aceite do provedor. Uma
  recusa libera só aquele destinatário, e uma falha nas contagens acontece antes de qualquer reserva.
- **Chave de idempotência:** semana, hash do endereço e hash do conteúdo, com 154 caracteres e sem o endereço.
- **Semana:** intervalos `[início, fim)` em UTC nas quatro consultas, cada uma sobre um campo só. Não pede índice novo.
- **Fork que não usa:** sem destinatários, 200 sem ler o banco. Com destinatários e sem segredo, URL ou Resend, 503 com
  código. Cobrança ou lista de espera desligada não é consultada nem aparece no e-mail.
- **Dados:** a resposta e o log levam a semana e contadores. `sendEmail` descarta a mensagem do provedor. O e-mail só
  tem agregados, e o React escapa os textos do template.
- **Segurança (`security-audit`, modo de orientação):** nenhum achado. O segredo é comparado em tempo constante e
  conferido antes dos destinatários; as rules negam a coleção nova ao cliente.
- **Interface:** `sloplint` no template com 0 `FAIL`. O handoff diz que o gate de 6 perguntas não foi respondido; o
  template reaproveita o layout dos outros e-mails, e o que falta conferir é visual.

## Corte da spec

Os nove itens têm código correspondente. O job roda todo dia e só envia a semana pendente, para que uma segunda
perdida não custe a semana.

## Raio de impacto

- `countFunnelMonth` virou `countFunnelPeriod`; o único outro uso é `buildBillingSummary`, sem mudança de resultado.
- `@repo/email` passa a depender de `@repo/shared`, sem ciclo. Consumidores: `apps/api` e `apps/email`.
- Todo fork na Vercel ganha uma terceira entrada de cron.
- SDK, `apps/app` e `apps/web` não mudam.

## Correções aplicadas

- `packages/internationalization/translations/packages/email/index.ts`: `revenueNote` nos 3 idiomas.
- `apps/api/env.ts`: comentário de `CRON_SECRET`.
- `docs/SECURITY.md`: totais de rotas.
- `docs/FORKING.md`: o que entra na receita e o caso de envio repetido.
- `docs/ROPA.md` e `docs/SUBPROCESSORS.md`: coleção `weeklyDigest`.

## Decisões

| Decisão | Regra | Produto | Alternativa descartada |
|---|---|---|---|
| Corrigir a nota da receita e manter o rótulo "Receita de assinaturas", que é o da spec | `least_impact` | sim | Filtrar por `subscriptionId`: o e-mail passaria a divergir da receita na home do admin |
| Aceitar o envio repetido quando a marca não é gravada, e documentar | `spec` | não | Guardar o conteúdo da primeira tentativa: mais estado para um caso raro |
| Não mexer na barra final da URL nem na validação de endereços do `env:doctor` | `repo_pattern` | não | Tratar só aqui, diferente dos outros e-mails |

## Verificar no `/test`

1. **Totais e limites da semana.** Emuladores no ar e `RESEND_BASE_URL` num servidor local que grava os pedidos. Grave
   documentos na segunda 00:00:00.000, no domingo 23:59:59.999 e fora da semana, chame a rota e compare os números.
2. **Repetição e concorrência.** Chame duas vezes seguidas (a segunda deve responder `sent: 0`) e depois, com a coleção
   limpa, duas vezes ao mesmo tempo: um pedido por destinatário no total.
3. **Falha parcial.** O servidor falso recusa um de dois endereços: `sent: 1, failed: 1`. A chamada seguinte só envia
   ao que faltou.
4. **Endereço fora do log e do banco.** Procure `@example.com` na saída da API e nos documentos de `weeklyDigest`.
5. **Idioma.** Com `NEXT_PUBLIC_DEFAULT_LOCALE=en`, confira assunto, corpo e link `/en/admin`.
6. **Build.** `pnpm --filter api build` com credenciais fictícias: o `next dev` foi o único a compilar o import novo de
   `@repo/shared`, e o CI não faz build.
7. **Visual.** Os 3 idiomas em 1280, 375 e 320 px, com marca longa e `R$ 1.234.567,89` nas duas colunas, em claro e
   escuro (`prefers-color-scheme` e inversão do Chrome).

## Lacunas de teste

O handoff não listava lacunas. Encontradas aqui, todas abertas:

- Reserva vencida (`claimedUntil` no passado) permite nova tentativa: nenhum teste cobre a expiração.
- `release` que falha: só a falha de `markSent` é testada.
- `env-doctor` com destinatários inválidos, se um dia o caso for tratado.

## Pendências de infra

Só para o fork que liga: `WEEKLY_DIGEST_RECIPIENTS`, `CRON_SECRET`, Resend com domínio verificado,
`NEXT_PUBLIC_APP_URL` e, fora do português, `NEXT_PUBLIC_DEFAULT_LOCALE` na `apps/api`. A hipótese legal do registro 4
da `ROPA.md` também é do fork.

## Gates

| Comando | Resultado |
|---|---|
| `pnpm check` | 1875 arquivos, sem erro |
| `pnpm --filter api typecheck` | sem erro |
| `pnpm --filter @repo/internationalization typecheck` | sem erro |
| `pnpm --filter @repo/internationalization test` | 8 arquivos, 74 testes |
| `pnpm turbo run typecheck test --filter=@repo/email --filter=@repo/internationalization`, depois da correção da nota | 330 testes em `@repo/email`, 74 em `@repo/internationalization` |

Antes das correções, na árvore com a `main` integrada, `lint`, `typecheck`, `test` e `test:emulator` (JDK 21) passaram em
todos os workspaces. Na primeira rodada, dois testes de `apps/web/__tests__/headerSession.test.tsx` falharam por não
achar o botão da conta, com a máquina em carga 30 a 45. O arquivo passou isolado (11 de 11), e a suíte de `apps/web`
passou inteira logo depois.

## Integração da `main`

`origin/main` entrou pelo merge `5abd7b1a`. O conflito foi uma linha da tabela de variáveis do `FORKING.md`; ficou a
versão da branch, que acrescenta os e-mails sem idioma gravado. O `env-doctor`, novo na `main`, exige uma regra por
variável do schema, então o merge também declara `WEEKLY_DIGEST_RECIPIENTS` e a feature "Resumo semanal por e-mail".

## Commits realizados

- `e3628566` fix(internationalization): describe digest revenue as paid invoices
- `f4e0d99e` chore(api): correct the cron secret comment
- `a1a6c511` docs: update route counts and weekly digest limits

O commit com este arquivo fecha a revisão. O push para `origin/feat/admin-weekly-digest` vem logo em seguida.
