# Revisão: chaves de recurso ligadas pelo admin

Revisão de `git diff origin/main...HEAD` (64 arquivos) em 2026-12-23, contra `docs/review-checklist.md`, a spec e
`docs/DESIGN.md`.

**Veredito: aprovado, sem bloqueante.** Dois defeitos de estado na tela do admin foram corrigidos aqui e ainda não
foram executados.

## Branch

`feat/runtime-feature-flags`, reutilizada. O board definiu o nome, e a base `origin/main` já estava integrada. O nome
segue o padrão `<type>/<title>`, sem `project` porque a tarefa toca vários apps.

## Achados

| Severidade | Onde | Problema | Ação |
|---|---|---|---|
| 🟡 | `apps/app/.../feature-flags/(components)/FeatureFlagAccountsField.tsx:78` | Depois de um envio recusado por falta de conta, adicionar uma pessoa não limpava "Adicione ao menos uma conta.". No `react-hook-form`, `setValue` sem `shouldValidate` não mexe no erro, e `addedUsers` é outro campo. A mensagem e o `aria-invalid` ficavam na tela com a conta já na lista | corrigido |
| 🟡 | `apps/app/.../feature-flags/(hooks)/useUpdateFeatureFlag.tsx:19` | A lista usa `staleTime: 0` e é relida ao abrir a tela. Se essa leitura terminasse depois do salvamento, trocaria o valor novo pelo antigo no cache, e o formulário, já limpo, voltaria ao modo anterior | corrigido |
| 🟡 | `FeatureFlagAccountsField.tsx:69`, `FeatureFlagForm.tsx:66` | Quem escolhe uma pessoa no seletor e clica em "Salvar" sem "Adicionar" não libera a pessoa. Se a chave já tem contas, o envio passa e o aviso diz "Chave salva." | não alterado; ver Decisões |
| 🟢 | `FeatureFlagsClient.tsx:81` | `flagCopy[flag.key].description` quebra a tela se a API publicar uma chave nova antes do app | não alterado; ver Decisões |
| 🟢 | `apps/api/(shared)/lib/feature-flag-accounts.ts:71` | `ownerLabel` é nulo também quando o dono não tem e-mail no Firebase Auth, e a tela mostra "Conta arquivada" | registrado |
| 🟢 | `translations/apps/app/pages/admin/featureFlags.ts:129` | Em es, "Revisar antes del {date}" exclui o dia. O selo de revisão vencida só aparece no dia seguinte, como dizem pt-br e en | registrado |
| 🟢 | `apps/app/__tests__/featureFlagsClient.test.tsx:119`, `useFeatureFlag.test.tsx:17` | `cleanup()` repetido; o `vitest.setup.ts` já faz isso | registrado |
| 🟢 | `develop/handoff.md`, seção `hallmark` | O handoff atribui os achados do `sloplint` a `FeatureFlagForm.tsx`. O arquivo é `FeatureFlagAccountsField.tsx`. A contagem (2 `FAIL`, 4 `REFLEX`) confere, e o motivo da dispensa vale: os controles são o `Button` e o `Select` do design system | registrado |

## Corte de MVP, conferido no código

| Item da spec | Situação |
|---|---|
| Chaves no código, com descrição, padrão e data de revisão | entregue: `registry.ts` e dicionário |
| Admin vê todas e escolhe entre três modos | entregue |
| Vale em até um minuto | 15 s na API mais 40 s no app somam 55 s, fora a latência. O React Query conta os 40 s a partir da última resposta. Falta cronometrar |
| API recusa com `error.code`; app esconde a entrada | entregue: `FEATURE_DISABLED` (403) e `useFeatureFlag` |
| App recebe só as decisões da conta | entregue: `featureDecisionsFor` monta só booleanos |
| Falha de leitura usa o padrão | entregue na API e no app. A listagem do admin deixa o erro aparecer |
| Toda mudança na auditoria | entregue: o evento é gravado quando `changedFields` não está vazio. Se essa escrita falhar, fica no log estruturado, como no resto do repositório |
| Exemplo no `playground` | entregue nas duas pontas |

Os três desvios da spec (wrapper no lugar de guard, descrição no dicionário, linha em `packages/shared`) estão na §1.2
do plano.

## Segurança

Passada da `security-audit` em modo de orientação, só por leitura. Nenhum achado confirmado.

- `GET /feature-flags` e `PUT /feature-flags/[id]` usam `requireAdminApi`. O `PUT` sob personificação é recusado.
- A conta avaliada vem de `ctx.organization`. Nenhuma rota comum aceita id de organização.
- `isFeatureFlagKey` usa `Object.hasOwn`, então `__proto__` responde 404. Ids com `/` são barrados pelo
  `isUsableDocumentId` do repositório base.
- O corpo é `strict`, com teto de 100 contas. E-mail de dono só sai nas rotas do admin.
- Log de falha e evento de auditoria não levam lista de contas. `firestore.rules` nega o acesso direto.

## Correções aplicadas

- `FeatureFlagAccountsField.tsx`: `add` chama `clearErrors("organizations")`.
- `useUpdateFeatureFlag.tsx`: `onMutate` cancela a leitura da lista em andamento, como `useUserCrud.tsx` já faz.

Nenhum teste existente precisou mudar.

## Raio de impacto

- `packages/sdk`: só acréscimos. Os consumidores de produção de `apiClient.featureFlag` são a tela do admin,
  `useFeatureFlag` e a seção do playground. A `apps/web` não usa nada disso.
- `AuditAction` e `AuditTargetType` ganharam um valor cada. As listas exaustivas (`audit-level.ts`, `auditTrail.ts`,
  `account.ts`) foram atualizadas, e o typecheck confirma.
- `PlaygroundSection` saiu de `playground/page.tsx` sem mudança de markup.
- `docs/SECURITY.md`: a contagem de 82 rotas, 57 com guard e 25 sem, foi refeita e confere.

## Verificar no `/test`

1. **Prazo de um minuto (maior risco).** Com `/pt-br/playground` aberto e visível em `user@example.com`, salvar "Ligada
   para todos" como admin e cronometrar até a seção aparecer; repetir desligando. Teto: 60 s. Medir à parte a chamada
   direta a `GET /feature-flags/example`, com teto de 15 s.
2. **Liberação por organização.** Liberar só `user@example.com`. `user2@example.com` não vê a seção nem o item do
   índice e recebe 403 `FEATURE_DISABLED` na chamada direta.
3. **Transação do `save` no Firestore.** Salvar os três modos, recarregar e conferir o documento `featureFlag`. Salvar
   sem mudar nada não pode alterar `updatedAt` nem criar evento em `/admin/audit`.
4. **Seletor real.** Os testes trocam o `Select` por um nativo. Buscar pelo e-mail, escolher com clique e com Enter,
   ver "Adicionar" habilitar e conferir o foco depois de adicionar e de remover.
5. **Correção do erro.** Escolher "Ligada para contas escolhidas" sem contas, salvar, ver a mensagem, adicionar uma
   pessoa: a mensagem some na hora.
6. **Correção do cache.** Atrasar a resposta de `GET /feature-flags`, abrir a tela e salvar antes de ela chegar. O modo
   salvo continua na tela.
7. **Pessoa escolhida e não adicionada.** Com uma conta já salva, escolher outra e clicar em "Salvar" sem "Adicionar".
   Registrar o que a tela diz.
8. **API fora do ar.** Derrubar só a `api` que o teste subiu: o painel comum continua de pé e a seção some; a tela do
   admin mostra o erro e "Tentar de novo", sem formulário.
9. **Personificação.** Trocar de uma conta liberada para uma não liberada faz a seção sumir sem recarregar.
10. **Tela.** Claro e escuro, 390 px e 1440 px, três idiomas, e-mail longo no seletor e na lista, 100 contas com
    rolagem, área de toque de "Remover", `loading.tsx` com rede lenta e `/impeccable audit`.

## Lacunas de teste

| Lacuna | Situação |
|---|---|
| `useListFeatureFlags` e `useUpdateFeatureFlag` sem teste (handoff) | aberta; o segundo agora cancela a leitura em andamento e precisa de um caso |
| `FeatureFlagSection` sem teste (handoff) | aberta: sucesso e `FEATURE_DISABLED` |
| `page.tsx` do admin sem teste (handoff) | aberta, prioridade baixa: segue o padrão das outras páginas |
| Repositório sem teste com emulador (handoff) | fora de escopo como teste automatizado; o item 3 acima cobre |
| A mensagem de erro some ao adicionar uma conta | nova; cabe em `featureFlagsClient.test.tsx` |

## Decisões tomadas

| Decisão | Regra | Produto |
|---|---|---|
| Manter "Adicionar" como passo separado, com o risco do achado 3. Recomendação para depois: adicionar a pessoa já na escolha | `least_impact` | sim |
| Não tratar chave desconhecida pelo app. A falha só existe entre a publicação da API e a do app | `least_impact` | não |
| Aceitar os 2 `FAIL` do `sloplint`, que não enxerga os estados herdados do design system | `repo_pattern` | não |

## Gates

| Comando | Resultado |
|---|---|
| `pnpm check` | 1554 arquivos, sem erro |
| `pnpm turbo run typecheck` em `app`, `api`, `@repo/sdk`, `@repo/shared`, `@repo/internationalization` | 5 de 5, sem erro |
| `pnpm --filter @repo/internationalization test` | 8 arquivos, 74 testes, paridade incluída |

A suíte de `app` e `api` não rodou nesta etapa. O último resultado é o do handoff, anterior às duas correções.

Pendências de infraestrutura: nenhuma.

## Plano de commits

1. `fix(app): keep the feature flag form in step with what was saved`: `FeatureFlagAccountsField.tsx` e
   `useUpdateFeatureFlag.tsx`.
2. `docs(features): runtime-feature-flags`: `review/review.md` e `STATE.md`.

Commits realizados:

- `b21e8a20` fix(app): keep the feature flag form in step with what was saved
- `docs(features): runtime-feature-flags`, o commit que traz este arquivo

Os dois vão para `origin/feat/runtime-feature-flags` no push que encerra a etapa.

---

# Segunda revisão, depois do retrabalho

Feita em 2026-12-23 sobre `git diff c05d3eee..HEAD` (o retrabalho) e o teste `1b6eaa51`, com nova leitura das
fronteiras de confiança no diff inteiro.

**Veredito: aprovado, sem bloqueante. Segue para o `/test`.** O critério reprovado está resolvido na leitura do código e
no teste de componente. Falta medir no navegador com o `Select` real.

Branch: `feat/runtime-feature-flags`, a que o board definiu, sem renomear. O nome passa no regex do padrão.

## O critério reprovado

A escolha agora é o valor `pickedUserId` do formulário. No modo de contas escolhidas, o schema recusa o envio enquanto
ela existir. Sem essa checagem, o teste "refuses to save while a chosen person has not been added" falharia: o envio
passaria e a mensagem esperada não existiria.

| Caso | O que o código faz |
|---|---|
| Escolha pendente, trocar para "Desligada" ou "Ligada para todos" e salvar | O envio passa e o corpo é só `{ mode }`. A escolha é descartada no `reset` depois do salvamento |
| Trocar de modo e voltar sem salvar | A escolha continua no seletor, porque o valor mora no formulário e não no campo desmontado |
| Limpar a escolha | Volta a `""`, tira a mensagem e devolve o foco ao seletor. Se nada mais mudou, o formulário deixa de estar alterado |
| Depois de salvar | `toFeatureFlagFormValues` devolve `pickedUserId: ""` |
| Sair e reabrir a tela | O formulário nasce de novo com a escolha vazia; antes de sair, o aviso de alterações não salvas aparece |
| Vazamento para a API | Não há. `toFeatureFlagRequest` monta o corpo campo a campo, e o schema da API é `strict`, então um campo a mais daria 400 |
| Pessoa escolhida some da listagem | O seletor volta ao marcador, "Adicionar" desabilita, "Limpar escolha" continua disponível |

## Achados

| Severidade | Onde | Problema | Ação |
|---|---|---|---|
| 🟢 | `translations/apps/app/pages/admin/featureFlags.ts:136` | Em es, "Revisar antes del {date}" excluía o dia, e a revisão só vence no dia seguinte. Já estava na primeira revisão e no relatório de QA | corrigido |
| 🟢 | `featureFlagsClient.test.tsx`, `useFeatureFlag.test.tsx` | `cleanup()` repetido; o `vitest.setup.ts` já faz isso | corrigido |
| 🟢 | `featureFlagFormSchema.ts:34` | Com 100 contas e alguém escolhido, a mensagem manda clicar em "Adicionar", que está desabilitado. A segunda metade ("ou limpe a escolha") resolve | registrado |
| 🟢 | `feature-flag.repository.ts:27` | O salvamento troca a lista inteira. Se dois admins editam a mesma chave, vale o último, e o que o outro adicionou sai sem aviso. A auditoria mostra os dois eventos | registrado |
| 🟢 | `PanelNavbarControls.tsx:263` e `:294` | O seletor de personificação passa `undefined` quando não há escolha, então pode dar o mesmo aviso do Radix. É anterior a esta tarefa; `null` resolveria | fora de escopo |

Dos achados da primeira revisão, o da pessoa não adicionada e o do texto em es estão fechados. Continuam registrados,
sem mudança: chave publicada pela API antes do app e dono sem e-mail exibido como "Conta arquivada".

## `Select` do design-system: raio de impacto

Só `value={null}` mudou de comportamento. `undefined`, `""` e valor fora das opções seguem virando `undefined`.

| Consumidor | O que passa em `value` | Afetado |
|---|---|---|
| `HookFormSelect` (usuários, `entity`, preferências da conta, onboarding, filtros da auditoria) | a string do campo ou `undefined`; `null` do formulário vira `undefined` antes de chegar | não |
| `PanelNavbarControls`, quatro usos | o papel do painel, ou `impersonatedFirebaseUid ?? undefined` | não |
| `FeatureFlagAccountsField` | id ou `null` | sim, é o objetivo |
| `Table` e `apps/web` | não usam este `Select` | não |

O componente não tem `defaultValue`, então não há uso não controlado por essa via. No Radix instalado
(`react-select` 2.4.1), `""` e `undefined` mostram o marcador de posição; só `""` mantém o controle com quem chama. Ao
limpar, o `select` nativo oculto emite `""`, que `pick` ignora por não ser uma opção.

## Segurança

Segunda passada da `security-audit` em modo de orientação, só leitura. Nenhum achado confirmado.

- Leitura e escrita de chaves passam por `requireAdminApi`. O guard recusa escrita sob personificação antes do handler.
- `decisions` e `example` usam a organização que o guard resolveu. A resposta de `decisions` tem um booleano por chave,
  sem modo e sem ids.
- O cache da API guarda os documentos por processo e decide por organização a cada pedido, então uma conta não recebe a
  decisão de outra. No app, sair da conta limpa o cache de consultas, e trocar de conta personificada o reinicia.
- A leitura iniciada antes de um salvamento não volta ao cache depois dele, porque a promessa antiga já foi descartada.
  Outra instância pode responder com o valor velho por até 15 s, dentro do prazo de um minuto.
- A auditoria grava os nomes dos campos, sem os valores. Se a escrita do evento falhar, sobra o log estruturado.
- `docs/SECURITY.md`: 82 rotas e 25 sem guard, contadas de novo.

`web-design-guidelines` nos três arquivos de tela: sem achado novo. `sloplint` em `FeatureFlagAccountsField.tsx` e
`FeatureFlagForm.tsx`: 1 `FAIL` e 2 `REFLEX`, os mesmos do handoff e com a mesma dispensa.

## Verificar no `/test`

1. **Critério reprovado, com o `Select` real (maior risco).** Chave com uma conta salva: escolher outra pessoa e clicar
   em "Salvar". Esperado: a mensagem de escolha pendente, foco no seletor, nenhum `PUT` na rede. Depois "Adicionar" e
   "Salvar": o documento ganha a organização, e a pessoa vê a seção.
2. **Limpar.** Escolher, "Limpar escolha": o marcador "Busque pelo e-mail" volta e a mensagem some. Escolher a mesma
   pessoa de novo tem de funcionar. Repetir escolhendo com busca e Enter.
3. **Troca de modo.** Escolher, ir para "Desligada" e voltar: o nome continua. Ir para "Desligada" e salvar: "Chave
   salva.", corpo `{ "mode": "off" }`, e o seletor vazio ao voltar.
4. **Sair com escolha pendente.** Clicar em outro item do menu: aparece a confirmação. Limpar e clicar de novo: não
   aparece.
5. **Console.** Nenhum aviso de controlado e não controlado em `/admin/feature-flags` ao escolher, limpar e adicionar.
6. **Regressão do `Select`.** Escolher e salvar o tipo em `/entities/create`, usar "Limpar" nos filtros de
   `/admin/audit` e trocar a conta no seletor de personificação.
7. **Layout.** Seletor, "Adicionar" e "Limpar escolha" em 390 px e 1440 px, claro e escuro, em es, com e-mail longo.
8. **100 contas.** Escolher alguém: "Adicionar" desabilitado, "Limpar escolha" libera o envio.
9. **es.** O texto é "Revisar a más tardar el {data}".
10. `/impeccable audit` e `critique` em `/admin/feature-flags` e no playground, que não rodaram na primeira passada.

## Lacunas de teste

| Lacuna | Situação |
|---|---|
| Hook `useUpdateFeatureFlag` | fechada em `1b6eaa51` |
| A mensagem de erro some ao adicionar ou limpar | fechada no retrabalho |
| `FeatureFlagSection`: sucesso e `FEATURE_DISABLED` | aberta |
| `useListFeatureFlags` e `page.tsx` do admin | abertas, prioridade baixa |
| Campo de contas com o `Select` real: o valor `""` que o Radix emite ao limpar | nova; os testes trocam o `Select` por um nativo, e os itens 1 e 2 acima cobrem à mão |
| Escolha pendente mantida ao trocar de modo e voltar | nova; cabe em `featureFlagsClient.test.tsx` |
| Repositório com emulador | fora de escopo como teste automatizado |

## Decisões tomadas

| Decisão | Regra | Produto |
|---|---|---|
| Manter a recusa do envio com escolha pendente, em vez de incluir a pessoa sozinho. Substitui a decisão da primeira revisão de aceitar o risco | `least_impact` | sim |
| Não acrescentar controle de edição simultânea entre admins | `least_impact` | não |
| Não mexer no seletor de personificação | `policy` (dívida vizinha vira achado) | não |

## Gates

| Comando | Resultado |
|---|---|
| `pnpm check` | 1556 arquivos, sem erro |
| `pnpm turbo run typecheck` em `app`, `api`, `@repo/sdk`, `@repo/shared`, `@repo/internationalization`, `@repo/design-system` | 6 de 6, sem erro |
| `pnpm --filter @repo/internationalization test` | 8 arquivos, 74 testes, paridade incluída |
| `vitest run` nos dois arquivos de teste editados | 2 arquivos, 12 testes |

A suíte completa não rodou nesta etapa. Pendências de infraestrutura: nenhuma.

## Plano de commits

1. `test(app): drop redundant cleanup from feature flag tests`: `featureFlagsClient.test.tsx` e
   `useFeatureFlag.test.tsx`.
2. `fix(internationalization): include the review day in the Spanish feature flag date`: `featureFlags.ts`.
3. `docs(features): runtime-feature-flags`: `review/review.md` e `STATE.md`.

Commits realizados:

- `849925b1` test(app): drop redundant cleanup from feature flag tests
- `e909d8c3` fix(internationalization): include the review day in the Spanish feature flag date
- `docs(features): runtime-feature-flags`, o commit que traz este arquivo

Os três vão para `origin/feat/runtime-feature-flags` no push que encerra a etapa.
