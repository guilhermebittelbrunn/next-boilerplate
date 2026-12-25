# Resumo semanal do produto por e-mail: revisão

Este arquivo tem duas rodadas. As seções até "Commits realizados" são da primeira. A segunda, feita depois do
retrabalho dos valores em tela estreita, está no fim e é a que vale.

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

## Segunda rodada

Escopo: `git diff origin/main...HEAD` em `5e19dc0a`, com foco em `b759051b` (testes da reserva), `35c3851c` (tabela do
e-mail) e no que a `main` trouxe. O resto da feature foi relido inteiro. Não subi app nem abri navegador.

**Veredito: aprovado, sem nada que exija reimplementar.** O retrabalho está certo na leitura. Três problemas
vieram do encontro com a `main` e estão corrigidos; o primeiro deixaria o CI vermelho. Um ponto menor do template fica
para medir no `/test`.

### Achados

| Sev. | Onde | Problema | Ação |
|---|---|---|---|
| 🔴 | `scripts/vercel-provision/.env.example:79`, `scripts/vercel-provision/__tests__/variables.test.mjs:9`, `:98` | O modelo do `vercel:provision` não listava `WEEKLY_DIGEST_RECIPIENTS`. Dois testes de `variables.test.mjs` falhavam, e a task `vercel-provision#test` faz parte do `turbo run test` do CI. Quem preenche o `.env.vercel` a partir do modelo também não veria a variável | Variável incluída no modelo, no total (61) e na lista de segredos do teste |
| 🟡 | `apps/api/.env.example:138` | `NEXT_PUBLIC_DEFAULT_LOCALE` aparecia duas vezes: uma da branch, outra da `main`. O `pnpm fork:setup` preenche só a primeira e o dotenv fica com a última, vazia. Num fork com `en`, a API recebia vazio, e o resumo e os e-mails sem idioma gravado sairiam em português | Ficou a entrada da `main`, com a nota sobre os e-mails |
| 🟡 | `docs/PRE-PRODUCTION.md:1283` | Dois itens com o número 28: o resumo semanal e a prova do `vercel:provision`, que veio da `main` | O resumo passou a ser o item 30, com as duas referências atualizadas |
| 🟢 | `packages/email/templates/weekly-digest.tsx:119` | Em `en`, moedas como `R$` e `MX$` saem sem espaço antes do número. Com sete dígitos em 320 px, a coluna tem cerca de 103 px úteis e o número pode partir no meio | Não corrigido: a tabela não estoura, e a largura depende da fonte. Vai para o `/test` |

### O que a leitura confirmou

- **Tabela:** o `thead` é a primeira linha e fixa as duas colunas em 50%, então o `colSpan` dos rótulos não muda a
  largura. O respiro de 8 px e a quebra valem só para as células de valor. O caminho de moeda inválida já usa espaço
  comum.
- **Espaço comum no valor:** as Web Interface Guidelines pedem espaço inseparável entre número e unidade. Aqui a troca é
  de propósito, porque a quebra precisa cair entre símbolo e número. O comentário no código explica isso.
- **Testes de `b759051b`:** cobrem a reserva ainda válida, a vencida e a falha de `release`.
- **Resto da feature:** rota, semana, reserva, chave de idempotência, contagens e env seguem como na primeira rodada.
- **Segurança (`security-audit`, modo de orientação):** nenhum achado. O segredo é conferido antes dos destinatários. Log,
  resposta e Firestore não recebem endereço, e o e-mail só leva totais. No `vercel:provision`, a lista de destinatários
  vai como Secret, porque traz e-mail de pessoa.
- **`fork:setup`:** não pergunta pelo resumo, que continua desligado até alguém preencher os destinatários.
- **`docs/SECURITY.md`:** remedido depois do merge, os totais continuam 101 rotas, 74 com guard e 27 sem.

### Correções aplicadas

- `apps/api/.env.example`: uma entrada só de `NEXT_PUBLIC_DEFAULT_LOCALE`. Com `defaultLocale: "en"`, o arquivo gerado
  pelo `buildEnvFile` do `fork:setup` dava vazio na `api`; agora dá `en` nos três apps.
- `scripts/vercel-provision/.env.example` e `__tests__/variables.test.mjs`: `WEEKLY_DIGEST_RECIPIENTS`.
- `docs/PRE-PRODUCTION.md` e `docs/FORKING.md`: item 30.

### Raio de impacto

As correções não mudam código de produção. O retrabalho altera só o template do resumo; `formatPlanPrice`, usado também
pelo painel e pela landing, continua igual.

### Decisões

| Decisão | Regra | Produto | Alternativa descartada |
|---|---|---|---|
| Enviar `WEEKLY_DIGEST_RECIPIENTS` à Vercel como Secret | `repo_pattern` | não | Deixar legível no painel, como `RESEND_FROM`: exporia e-mail de pessoa. O custo é redigitar a lista para mudá-la |
| Renumerar o item do resumo, e não o do `vercel:provision` | `least_impact` | não | Mudar o número que já está na `main` |
| Não tratar a chave repetida dentro do `fork:setup` | `least_impact` | não | Trocar todas as ocorrências no `setEnvValue`: muda uma ferramenta de outra feature, e o defeito era o arquivo |
| Manter a escolha do develop: valores em 14 px em qualquer largura | `least_impact` | sim | Media query com 18 px no desktop: o suporte varia entre clientes de e-mail |

### Verificar no `/test`

Os itens 1 a 6 da primeira rodada já foram confirmados, e a rota não mudou depois disso. Falta o visual:

1. **Tela estreita.** Em 320 e 375 px, nos 3 idiomas, com `R$ 1.234.567,89`, `US$ 1.234.567,89` e `CLP 123.456.789` nas
   duas colunas: `scrollWidth` igual à largura, colunas sem encostar e quebra só entre símbolo e número.
2. **Inglês sem espaço.** `R$1,234,567.89` e `MX$1,234,567.89` em 320 px: a tabela não pode estourar. Se o número partir
   no meio, registrar a partir de quantos dígitos.
3. **Tela larga.** Em 1280 px, conferir se rótulo e valor continuam distinguíveis, agora os dois em 14 px.
4. **Escuro.** Repetir uma passada com o tamanho novo.

O suporte a `overflow-wrap` e `table-layout` num cliente de e-mail real só se mede com uma caixa de entrada.

### Lacunas de teste

| Lacuna | Veredito |
|---|---|
| Reserva vencida permite nova tentativa | fechada em `b759051b` |
| `release` que falha | fechada em `b759051b` |
| `env-doctor` com destinatários inválidos | fora de escopo |
| Nenhum teste recusa chave repetida nos `.env.example`; os testes de `fork-setup` e `env-doctor` passavam com a duplicata | aberta, e não é desta feature |

### Pendências de infra

Sem mudança em relação à primeira rodada.

### Gates

| Comando | Resultado |
|---|---|
| `pnpm check`, depois das correções | 1933 arquivos, sem erro |
| `node --test` em todos os `scripts/**/*.test.mjs`, depois das correções | 318 de 318 |
| `variables.test.mjs`, antes das correções | 3 de 5 |
| `pnpm turbo run typecheck`, no merge | 16 de 16; as correções não tocam TypeScript |
| `sloplint` no template | 0 `FAIL`, 0 `REFLEX`, 0 `WARN` |

Paridade de i18n não repetida: nenhuma tradução mudou nesta rodada. O nome da branch continua válido no regex do padrão.

### Commits realizados

- `5e19dc0a` Merge remote-tracking branch 'origin/main' into feat/admin-weekly-digest
- `90784d1c` fix(api): declare the default locale once in the env example
- `8aa7f8fd` fix: list the weekly digest recipients in the vercel provision model
- `1f5141e2` docs: renumber the weekly digest pre-production item

O commit com este arquivo fecha a rodada, e o push para `origin/feat/admin-weekly-digest` vem logo em seguida.
