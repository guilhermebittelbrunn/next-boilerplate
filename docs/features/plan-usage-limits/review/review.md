# Revisão: limites numéricos por plano (`plan-usage-limits`)

Rodada autônoma (`/cycle`). Revisão por leitura de código e gates estáticos; nenhum app foi subido e a suíte
Vitest não rodou aqui (é do `/test`).

## Branch

- Atual: `guilhermebittelbrunn/spec-passive-income-systems`, sem upstream e sem commit à frente de `origin/main`.
- Regex do padrão `<project>/<type>/<title>`: **inválida** (`guilhermebittelbrunn` não é project, falta o `type`).
- Não renomeei nem criei branch: a instrução da rodada proíbe trocar de branch, e o working tree carrega
  outras quatro frentes (`kickoff-market-fields`, `kickoff-dossier-import`, `prelaunch-waitlist`, `specs/*`).
- Nome proposto para esta feature, a partir da branch atual: `feat/plan-usage-limits` (sem project, porque o
  diff cruza `sdk`, `api`, `app` e `internationalization`). Decisão em aberto 1.

## Achados

### 🔴 Bloqueante

Nenhum.

### 🟡 Atenção

- `docs/PAYMENTS.md:519-522` e `apps/api/(shared)/lib/plan-limits.ts:61-66`: o teto usa o plano de quem cria e
  conta a organização inteira. O documento só descrevia um lado (membro gratuito barrado na organização de um
  dono assinante). O outro lado não estava escrito: um membro assinante cria acima do teto numa organização
  cujo dono é gratuito, e o dono passa a ver "5 de 3". Acrescentei a frase. A regra em si é a pergunta 1 do
  plano e continua como decisão em aberto 2; no B2C padrão (membros desligados) as opções dão o mesmo
  resultado.

### 🟢 Sugestão / nit

- `EntitiesListClient.tsx:52-57`: os números do uso eram formatados com `String()`. Com teto de quatro dígitos
  a leitura muda por idioma ("1,000" em en, "1.000" em pt-br). Troquei por `Intl.NumberFormat(locale)`, como o
  `MetricStrip` já faz. Para os valores de um e dois dígitos da demonstração, o texto não muda e o teste de
  componente continua valendo.
- `EntitiesListClient.tsx:186`: no teto o `AddButton` fica desabilitado sem explicação no próprio botão. O
  convite renderizado acima da tabela (`:209-211`) cobre o motivo. Sem ação.
- `base.repository.ts:222` e `:255`: a garantia contra corrida depende de `tx.get(scope.count())` entrar no
  conjunto verificado da transação. O emulador prova isso (com mutação que derruba o teste, segundo o
  handoff), mas emulador não é o Firestore de produção. Se o comportamento divergir, o pior caso é um
  registro além do teto em dois cliques simultâneos. Fica registrado como risco residual, sem ação.

### ✅ OK

- `BaseRepository.create` (`base.repository.ts:182-206`): o resultado é o mesmo de antes. `stampNew` monta o
  mesmo objeto (`createdAt` e `updatedAt` no mesmo instante, `deletedAt: null`), a gravação continua por
  `add`, e `toCreatedDTO` faz o mesmo `{ ...stamped, id }` + mapper. Dos 16 repositórios que estendem a base,
  nenhum sobrescreve `create`; o `audit-event.repository.ts:101` chama `super.create` e não é afetado.
  `stampNew` e `toCreatedDTO` são `private`, então não viram superfície nova para as subclasses.
- Transação (`base.repository.ts:213-262`): `createWithinLimit` lê a contagem e grava com `tx.create` na mesma
  transação, com o carimbo calculado fora dela (repetição da transação reaproveita o mesmo instante).
  `restoreWithinLimit` lê o documento por `tx.get(ref)` antes da contagem, devolve `restored` sem contar quando
  outro pedido já restaurou, e só então grava. O escopo `activeInOrganization`
  (`entity.repository.ts:74-80`) filtra `organizationId` e `deletedAt == null`, que é o universo da lista.
- Autorização: as três rotas passam por `requireOrganizationApi`. O teto vem de `ctx.subjectProfile` e a
  contagem de `ctx.organization.organizationId`; nenhum id do cliente entra na rota de uso. O restore confere
  a posse com `findInOrganizationIncludingDeleted` antes de abrir a transação, e o `organizationId` de um
  registro não muda depois de criado (o schema de update não o aceita). Escrita personificada continua
  recusada pelo guard comum antes do teto.
- Ordem no `POST /entities` (`route.ts:96-111`): validação, foto, teto. O gate de recurso
  (`{ plan: entityPlanRequirement }`) roda antes, no guard, então quem não tem o recurso recebe
  `PLAN_FEATURE_REQUIRED`.
- Modo degradado: `ENTITY_FREE_LIMIT` passa por `|| undefined` no `runtimeEnv` (`env.ts`); vazia, ausente ou
  malformada vira `null` em `entityFreeLimit()`; `planLimits()` devolve `{}`; `planLimitFor` devolve `null`
  também com `enforced: false`. Com `null`, criar e restaurar seguem o caminho de hoje sem transação, e
  `GET /entities/usage` responde `{ limit: null, used: null }` sem tocar o Firestore. Nenhum caminho novo
  responde 500 por configuração.
- `GET /entities/usage` não conflita com `entities/[id]`: segmento estático tem precedência, como o
  `summary` ao lado.
- SDK: `usage()` segue o padrão da classe e o erro propaga cru; o `Client` não precisou mudar.
- App: `useEntityUsage` usa `useAuthorizedQuery` e exporta `fetchEntityUsage` no mesmo arquivo; o prefetch
  usa a mesma `queryKey`, fica dentro do `if (!(await isImpersonating()))` e usa `getServerApiClient`;
  criar, restaurar e excluir invalidam `entities.usage`; toggle e update não mexem na contagem e não
  invalidam.
- i18n: as quatro chaves existem nos três idiomas e `PLAN_LIMIT_REACHED` está em `apiErrors`.
- Corte da spec: os seis itens do corte de MVP têm código correspondente (tabela "Objetivos" do plano).
  Divergência: nenhuma.
- Comentários: nenhum cita o fluxo; os dois JSDoc novos do repositório base explicam a garantia, não a etapa.

## Correções aplicadas

| Arquivo | O que mudou |
|---------|-------------|
| `apps/app/app/[locale]/(authenticated)/(common)/(pages)/entities/(pages)/(home)/EntitiesListClient.tsx` | `used` e `limit` formatados com `Intl.NumberFormat(locale)` em vez de `String()` |
| `docs/PAYMENTS.md` | "Ordem e escopo" descreve também o membro assinante que leva a organização acima do teto |

## Raio de impacto

- `BaseRepository.create`: todos os 16 repositórios. Comportamento igual, conferido por leitura; o handoff
  registra a suíte de emulador inteira passando (17 arquivos, 368 testes) depois da mudança.
- `PlanHolder` exportado: tipo, nenhum consumidor muda.
- `PlanGateInvite` exportado e com variante nova: só o `PlanGate` e o `EntitiesListClient` usam.
- `@repo/sdk`: tipo e constante novos e a action `entity.usage()`. Só acréscimo; consumidores são as rotas
  de entity, o hook novo, a lista e o `PlanGate`.

## Verificar no `/test`

1. **Modo degradado com chamada real** (afirmação de maior risco, porque sustenta o "nada muda"):
   `curl -i localhost:3002/entities/usage` com cookie de sessão e `ENTITY_FREE_LIMIT` vazia deve voltar 200
   `{"data":{"limit":null,"used":null}}`; criar e restaurar devem funcionar como antes. O handoff só mediu com
   mock de rota.
2. **Recusa no teto** com cobrança ligada e `ENTITY_FREE_LIMIT="3"`: terceira entidade criada, lista em
   "3 de 3", botão "Adicionar" desabilitado e convite visível; abrir `/entities/create` pela URL e salvar deve
   mostrar o toast de `PLAN_LIMIT_REACHED` nos três idiomas.
3. **Excluir e desfazer no teto**: excluir uma, ver "2 de 3"; desfazer pelo toast, voltar a "3 de 3". A
   invalidação do `usage` só foi conferida lendo o código.
4. **Prefetch sem piscar**: o HTML do SSR da lista deve conter "x de y" (por exemplo
   `curl` da página com cookie e `grep "de 3"`).
5. **Texto em es a 390 px** ("3 de 3 entidades en tu plan") e o convite acima da tabela, em light e dark.
6. **Personificação**: admin personificando a conta do item 2 vê "3 de 3" e o convite; os botões de escrita
   continuam desabilitados.
7. **Depois de assinar** (cartão `4242…`): o indicador some e a criação passa.

Os itens 2, 3, 6 e 7 exigem chave de teste da Stripe e `NEXT_PUBLIC_APP_URL` na API; sem elas ficam 🔒.

## Lacunas de teste

| Lacuna (do handoff) | Veredito |
|---------------------|----------|
| `useEntityUsage` e a invalidação no `useEntityCrud` sem teste próprio | continua aberta |
| prefetch em `(home)/page.tsx` sem teste | continua aberta (já era assim antes da feature) |
| corrida restaurar × restaurar sem teste de emulador | continua aberta, prioridade baixa: mesmo `tx.get(scope.count())` dos dois casos provados |

Nenhuma lacuna nova da revisão. A troca para `Intl.NumberFormat` não pede teste novo: as asserções "2 de 3" e
"3 de 3" do `entitiesListReadOnly.test.tsx` cobrem o texto.

## Decisões em aberto

1. **Branch.** A atual não passa no regex e acumula cinco frentes. Recomendação: commitar esta feature numa
   branch própria `feat/plan-usage-limits`, criada a partir da atual, e deixar as outras frentes nas suas.
   Se a rodada inteira for numa PR só, renomear a atual (sem upstream, sem commit) para um nome válido.
2. **Plano de quem cria × organização** (pergunta 1 do plano). Recomendação: manter para o MVP; o efeito nos
   dois sentidos agora está escrito no `PAYMENTS.md`. Cobrança por organização segue fora do corte.

## Gates estáticos

| Comando | Resultado |
|---------|-----------|
| `pnpm check` | `Checked 1430 files`, sem erro |
| `pnpm turbo run typecheck --filter=api --filter=app --filter=@repo/sdk` | 3/3 ok |
| `pnpm --filter @repo/internationalization test` | 8 arquivos, 74 testes (paridade inclusa) |

## Plano de commits

Arquivos marcados com `-p` têm hunks de outra feature da rodada e pedem `git add -p`.

1. `feat(sdk): add plan usage type and entity usage action`
   `packages/sdk/src/types/payments/plan-limit.ts`, `packages/sdk/src/types/payments/index.ts`,
   `packages/sdk/src/actions/entity/action.ts`
2. `feat(api): add plan limit map and resolver`
   `apps/api/(shared)/lib/plan-limits.ts`, `apps/api/(shared)/lib/plan-access.ts`,
   `apps/api/(shared)/lib/entity-plan.ts`, `apps/api/env.ts` (-p, só `ENTITY_FREE_LIMIT`),
   `apps/api/.env.example` (-p, só o bloco `ENTITY_FREE_LIMIT`), `apps/api/__tests__/planLimits.test.ts`,
   `apps/api/__tests__/entityPlanEnv.test.ts`
3. `feat(api): count and write within a plan limit in one transaction`
   `apps/api/(shared)/repositories/base.repository.ts`, `apps/api/(shared)/repositories/entity.repository.ts`,
   `apps/api/__tests__/entityPlanLimit.emulator.test.ts`
4. `feat(api): enforce the entity plan limit on create and restore`
   `apps/api/app/(routes)/entities/route.ts`, `apps/api/app/(routes)/entities/[id]/restore/route.ts`,
   `apps/api/__tests__/entitiesRoutePlanLimit.test.ts`, `apps/api/__tests__/entitiesRouteRestore.test.ts`
5. `feat(api): expose entity usage against the plan limit`
   `apps/api/app/(routes)/entities/usage/route.ts`, `apps/api/__tests__/entitiesUsageRoute.test.ts`
6. `feat(app): fetch entity usage and refresh it after writes`
   `apps/app/shared/lib/queryKeys.ts` (-p, só `entities.usage`),
   `apps/app/app/[locale]/(authenticated)/(common)/(pages)/entities/(hooks)/useEntityUsage.tsx`,
   `apps/app/app/[locale]/(authenticated)/(common)/(pages)/entities/(hooks)/useEntityCrud.tsx`,
   `apps/app/app/[locale]/(authenticated)/(common)/(pages)/entities/(pages)/(home)/page.tsx`
7. `feat(app): show entity usage and the plan limit invite on the list`
   `apps/app/shared/components/ui/PlanGate.tsx`,
   `apps/app/app/[locale]/(authenticated)/(common)/(pages)/entities/(pages)/(home)/EntitiesListClient.tsx`,
   `apps/app/__tests__/entitiesListReadOnly.test.tsx`
8. `feat(internationalization): add plan limit copy and PLAN_LIMIT_REACHED`
   `packages/internationalization/translations/apps/app/shared/index.ts`,
   `packages/internationalization/translations/apps/app/pages/common/entities.ts`,
   `packages/internationalization/translations/packages/shared/utils.ts` (-p, só as três linhas
   `PLAN_LIMIT_REACHED`; `WAITLIST_UNAVAILABLE` é da `prelaunch-waitlist`)
9. `docs: explain plan limits in PAYMENTS and PRE-PRODUCTION`
   `docs/PAYMENTS.md`, `docs/PRE-PRODUCTION.md` (-p, só o item `ENTITY_FREE_LIMIT`; o item 22 é da
   `prelaunch-waitlist`)
10. `docs(features): plan-usage-limits`
    `docs/features/plan-usage-limits/` (varrido: sem senha, token ou e-mail real)

Ajuste na hora de commitar: `apps/api/app/(routes)/entities/route.ts` e
`apps/api/__tests__/entitiesRoutePlanLimit.test.ts` saíram do commit 4. Quando os commits foram montados, os dois
já importavam a cobrança de créditos da `usage-credits` e foram inteiros para o commit daquela feature. O commit 4
ficou `feat(api): enforce the entity plan limit on restore`, só com o restore e o teste dele. O teste
`apps/app/__tests__/useEntityUsage.test.tsx`, criado no `/test`, entrou no commit 6.

Título de PR sugerido: `feat: plan usage limits`.

Commits realizados: (preenchido pelo orquestrador)
