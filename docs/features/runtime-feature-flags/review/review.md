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
