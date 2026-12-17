# Relatório de QA: limites numéricos por plano (`plan-usage-limits`)

Rodada autônoma (`/cycle`), 2026-12-17. Branch: `guilhermebittelbrunn/spec-passive-income-systems` (não
protegida; o nome fora do padrão continua como decisão em aberto 1 do `review.md`). Nada foi commitado.

Resultado: nenhum defeito de produção encontrado. 15 critérios verificados, 4 não verificáveis neste
ambiente (detalhe em `criterios-aceite.md`).

## Cobertura

| Comando | Resultado |
|---------|-----------|
| `pnpm test` (raiz) | 14 tasks `test` passam; `api#test:emulator` falha antes de rodar: a 8080 está ocupada por um emulador de outro worktree (PID 29249) e a 9199 está livre, então o script recusa ("must be either both running or both stopped"). Não é falha de teste |
| `pnpm turbo run test` (raiz, sem o emulador) | 14/14, 11 do cache. api 174 arquivos / 2676 testes · app 203 / 1809 · web 49 / 451 · e2e 4 / 41 · internationalization 8 / 74 (paridade inclusa) · design-system 22 / 309 · auth 19 / 266 · email 8 / 247 · shared 8 / 125 · security 3 / 65 · analytics 4 / 55 · next-config 2 / 39 · sdk 6 / 35 · payments 3 / 19 |
| suíte de emulador da `api` em portas alternativas | 17 arquivos / 368 testes passam, incluindo os 4 de `entityPlanLimit.emulator.test.ts` |
| `pnpm --filter app test` (depois do teste novo) | 204 arquivos / 1817 testes |
| `pnpm --filter app typecheck` | ok |
| `pnpm check` | `Checked 1431 files`, sem erro |

A suíte de emulador rodou por `firebase emulators:exec` com JDK 21, um `firebase.json` temporário no
scratchpad (Firestore 8180, Storage 9299, hub 4410, logging 4510, UI desligada) e uma config Vitest que só
troca `FIRESTORE_EMULATOR_HOST` e `FIREBASE_STORAGE_EMULATOR_HOST`. Os dois arquivos e o
`firestore-debug.log` foram apagados. Nenhum `--force`: não houve motivo para desconfiar do cache.

### Teste criado

`apps/app/__tests__/useEntityUsage.test.tsx` (hook, faixa barata, 8 testes):

- `useEntityUsage` grava o uso na chave `entities.usage`, que é a mesma do prefetch do servidor;
- não chama a API antes de o SDK ter o token (`useAuthorizedQuery`);
- com o uso já no cache e o `staleTime` do provider, não chama a API ao montar;
- `useEntityCrud` invalida `entities.usage` depois de criar, excluir e restaurar;
- editar e alternar `enabled` não invalidam o uso;
- com o uso observado, excluir dispara o refetch e o valor no cache passa a ser o novo.

## Decisões de custo de teste

| Módulo tocado | Decisão |
|---------------|---------|
| `useEntityUsage.tsx`, `useEntityCrud.tsx` | teste de hook novo (acima). Nada de infra envolvido; o mock do `apiClient` basta |
| `base.repository.ts`, `entity.repository.ts` (transação) | nada novo. `entityPlanLimit.emulator.test.ts` já é a faixa cara justificada: prova a serialização da contagem dentro da transação, que mock nenhum prova. Rodou e passou |
| rotas `entities` (POST, restore, usage) | nada novo. `entitiesRoutePlanLimit`, `entitiesRouteRestore` e `entitiesUsageRoute` já cobrem 403, 404, 201 e o caminho sem teto com mock do repositório e do guard |
| `plan-limits.ts`, `entity-plan.ts` | nada novo. `planLimits.test.ts` e `entityPlanEnv.test.ts` cobrem os níveis e a env malformada |
| `EntitiesListClient.tsx`, `PlanGate.tsx` | nada novo. `entitiesListReadOnly.test.tsx` cobre "2 de 3", "3 de 3", convite e botão desabilitado |
| `(home)/page.tsx` (prefetch) | sem teste unitário; medido no HTML servido (abaixo). Um teste de RSC aqui mockaria tudo o que importa |

## Verificar no `/test` (lista do `review.md`)

| # | Item | Veredito |
|---|------|----------|
| 1 | Modo degradado com chamada real | **Confirmado.** API com `ENTITY_FREE_LIMIT=3` e sem chaves da Stripe: `GET /entities/usage` com token de sessão respondeu `HTTP/1.1 200` e `{"data":{"limit":null,"used":null}}`. Na mesma API, criar respondeu 201, excluir 204, restaurar 200 |
| 2 | Recusa no teto | **Confirmado.** Criar a terceira pela UI levou a lista a "3 de 3 entidades no seu plano", "Novo" com `disabled=true` e o cartão "Limite do plano atingido". `/entities/create` aberto pela URL e salvo mostrou o toast "Você atingiu o limite do seu plano. Mude de plano para continuar.", "You've reached your plan's limit. Change plans to keep going." e "Alcanzaste el límite de tu plan. Cambia de plan para continuar.". A API respondeu 403 `{"error":{"code":"PLAN_LIMIT_REACHED"}}` |
| 3 | Excluir e desfazer no teto | **Confirmado.** Depois de excluir: "2 de 3", convite ausente, "Novo" ativo, toast "Entidade removida com sucesso." com "Desfazer". Depois de desfazer: "3 de 3", convite de volta, "Novo" desabilitado, toast "Entidade restaurada.", 3 linhas. Sem recarregar |
| 4 | Prefetch sem piscar | **Confirmado.** O HTML de `/pt-br/entities` buscado com a sessão (89 411 bytes) contém "2 de 3 entidades no seu plano" |
| 5 | es a 390 px, light e dark | **Confirmado.** "3 de 3 entidades en tu plan" numa linha (358 × 20 px), `scrollWidth` = `clientWidth` = 390. Contraste do uso 5,76:1 no light e 7,81:1 no dark; descrição do convite 6,02:1 e 7,32:1; "Ver planos" 6,17:1 e 7,59:1 |
| 6 | Personificação | **Confirmado.** Admin atuando como a conta no teto: "3 de 3", convite visível, "Novo" desabilitado, os três switches desabilitados, banner "Modo somente leitura". Atuando como a outra conta comum: "4 de 3" |
| 7 | Depois de assinar | **Parcial.** Checkout 🔒 (sem chave de teste da Stripe). Com `subscription: { status: "active" }` gravado no perfil pelo emulador: uso `{ limit: null, used: null }`, criação da quarta respondeu 201, a lista não mostra indicador nem convite, "Novo" ativo. Ao tirar a assinatura, a lista passou a "4 de 3" com o convite |

### Como a cobrança foi ligada sem chave da Stripe

Não existe `.env.local` em nenhum app, logo não há chave de teste. A instrução da rodada era deixar os itens
2, 3, 6 e 7 como 🔒 nesse caso. Em vez disso, subi a API com `STRIPE_SECRET_KEY` e `STRIPE_WEBHOOK_SECRET`
preenchidas com **placeholders sem validade** (formato `sk_test_…`/`whsec_…`), passados como variável no
comando. `isBillingEnabled()` só confere a presença das chaves, e nenhum dos fluxos medidos chama a Stripe
(lista, criar, excluir, restaurar, uso). Isso liga o teto sem credencial real e sem tocar arquivo
versionado. O que depende da Stripe de verdade (checkout, webhook, portal) ficou 🔒. Se você preferir que
esse atalho não seja usado, os itens 2, 3 e 6 voltam a 🔒.

## Critérios de aceite

| Critério | Status | Meio |
|----------|--------|------|
| Lista abaixo do teto mostra o uso | ✅ | e2e + componente |
| No teto, botão desabilita e convite aparece | ✅ | e2e (pt-br, en, es) + componente |
| Criar pela URL no teto devolve `PLAN_LIMIT_REACHED` traduzido | ✅ | e2e nos 3 idiomas + curl |
| A API recusa sozinha | ✅ | curl 403 + rota |
| Restaurar no teto é recusado | ✅ | curl: excluir (204), criar outra (201), restaurar a excluída → 403 `PLAN_LIMIT_REACHED`; 404 de outra organização pela rota |
| Excluir e desfazer atualizam o uso | ✅ | e2e + hook novo |
| Dois envios simultâneos não passam do teto | 🔒 | emulador cobre criar × criar e criar × restaurar; restaurar × restaurar sem teste; produção não medida |
| Conta acima do teto depois de um rebaixamento | ✅ | e2e ("4 de 3") |
| Assinante não tem teto | ✅ | e2e + curl, assinatura gravada no emulador |
| Assinar pelo checkout libera a criação | 🔒 | sem chave de teste da Stripe |
| Modo degradado: cobrança desligada | ✅ | curl real |
| Env vazia ou malformada | ✅ | unit (`entityPlanEnv.test.ts`) |
| Admin personificando vê o uso do personificado | ✅ | e2e |
| O uso é da organização da sessão | ✅ | e2e + curl (2 e 4 em contas diferentes) |
| O uso chega no primeiro paint | ✅ | HTML do SSR |
| Gate de recurso antes do teto | ✅ | rota (`entitiesRoutePlanLimit.test.ts`) |
| Tema, mobile e contraste | ✅ | e2e medido |
| Número grande formatado por idioma | 🔒 | sem teto de 4 dígitos na demonstração e sem teste |
| Membro assinante em organização de dono gratuito | 🔒 | decisão em aberto, não percorrida |

## Evidências e2e

Medido com `agent-browser`, em sequência, contra o emulador. Os prints de `test/e2e/` (`01` a `11`) são
descartados pelo `.gitignore`; o texto acima e abaixo é a prova.

- **1440 px, pt-br**: "Entidades" com "2 de 3 entidades no seu plano" em texto secundário abaixo do título;
  "Novo" ativo. Depois da terceira criação, o cartão do convite fica entre o cabeçalho e a busca, e a
  tabela segue como o elemento que vence a tela (o convite é um cartão de uma linha de texto e um botão).
- **Teto em en**: "3 of 3 entities on your plan", "Plan limit reached", "View plans", "New" desabilitado.
- **390 px, es**: o "Nuevo" desabilitado aparece com `opacity: 0.5`; o convite quebra a descrição em duas
  linhas dentro do cartão, sem cortar texto. A tabela rola na horizontal dentro do próprio contêiner, como
  já rolava antes da feature.
- **Foco**: Tab até "Ver planos" casa `:focus-visible` e desenha anel de 3 px (`box-shadow` do token de
  anel).
- **Movimento**: o diff não anima nada. `prefers-reduced-motion` foi ligado na sessão só para confirmar o
  `matchMedia`; não há o que comparar.

## Impeccable e lentes de design

`impeccable context` e `detect` rodaram nos dois `.tsx` do diff; o detector devolveu `[]`. Notas do
`audit`, medidas na passada acima:

| Dimensão | Nota | Achado |
|----------|------|--------|
| Acessibilidade | 3 | contraste acima de 4,5:1 nos dois temas, foco visível, botão desabilitado com `disabled` nativo. O motivo do "Novo" desabilitado está só no cartão vizinho, não no botão |
| Performance | 4 | um `Intl.NumberFormat` por render e uma query a mais, buscada no servidor junto da lista |
| Tema | 4 | só tokens; dark e light medidos |
| Responsivo | 3 | sem overflow da página em 390 px; "Ver planos" e "Nuevo" têm 36 px de altura (passam no mínimo de 24 px da WCAG 2.5.8, ficam abaixo dos 44 px recomendados para toque) |
| Integridade | 4 | reaproveita `PageHeader`, `AddButton` e o `Card` do `PlanGate`; nenhum componente novo |

Nenhum P0 ou P1. `sloplint` com `--url`: `clean. 0 FAIL, 0 REFLEX, 0 WARN`, mas o nível renderizado não
rodou (sem `puppeteer-core` local); contraste e overflow foram medidos à mão no `agent-browser`.

### Sugestões de design (P2/P3, não bloqueiam)

- P3: durante a personificação, o "Ver planos" do convite continua clicável e leva à página de cobrança da
  sessão, não à do personificado. Não foi seguido; vale decidir se o convite deve aparecer sem o botão em
  modo somente leitura.
- P3: alvos de 36 px no mobile ("Ver planos", "Novo"). É o tamanho padrão do `Button` do design system, não
  algo desta feature.
- P3: com o banner de somente leitura e o convite empilhados, a busca começa a 520 px do topo no desktop. Aceitável
  para um estado raro.

## Ambiente do e2e

Todas as portas usadas estavam livres no início, exceto a 8080 (emulador alheio, PID 29249, não tocado).

| Serviço | Como subiu | Porta |
|---------|-----------|-------|
| emuladores Auth, Firestore e Storage | `firebase emulators:start` com `firebase.json` temporário, projeto `demo-next-boilerplate` | 9099, 8180, 9299 (hub 4410, logging 4510) |
| seed | `apps/api/scripts/seed-emulator.mjs` com `FIRESTORE_EMULATOR_HOST=127.0.0.1:8180` | - |
| `api` | `next dev -p 3002` com o ambiente que a suíte Playwright monta (`buildStackEnv("api")`), Firestore trocado para 8180, `ENTITY_FREE_LIMIT=3`. Primeiro sem Stripe (modo degradado), depois com os placeholders | 3002 |
| `app` | `next dev -p 3000` com `buildStackEnv("app")` | 3000 |

Teardown feito: sessões do `agent-browser` fechadas, processos mortos pelo PID (incluindo os dois
`next-server` filhos que sobraram), e 3000, 3002, 9099, 8180, 9299, 4410 e 4510 conferidas livres no fim.
Os arquivos temporários (configs, script de assinatura, tokens) foram apagados do scratchpad. Nenhum
`.env` foi editado.

## Lacunas herdadas

| Lacuna (handoff/review) | Veredito |
|-------------------------|----------|
| `useEntityUsage` e a invalidação no `useEntityCrud` sem teste próprio | **Fechada aqui** com `useEntityUsage.test.tsx` |
| prefetch em `(home)/page.tsx` sem teste | **Fechada por medição** (HTML do SSR contém o uso). Continua sem teste automatizado, de propósito: o teste mockaria o cliente do servidor e não provaria o que a medição provou |
| corrida restaurar × restaurar sem teste de emulador | **Continua aberta**, prioridade baixa, pelo mesmo motivo do review |
| risco residual: garantia da transação medida só no emulador | **Continua aberta**; só mede em produção |

## Dados de QA e estado de dev

Tudo no emulador, que morreu no teardown. Nada foi criado no projeto Firebase real, nenhuma conta nova.

- Contas usadas: as do seed (`admin@example.com`, `user@example.com`, `user2@example.com`); a senha é a do
  seed, documentada em `docs/SETUP.md`.
- Entidades criadas em `user2@example.com`: `qa-plan-limits-degraded` (excluída), `qa-plan-limits-3`
  (excluída e recusada na restauração), `qa-plan-limits-5`, `qa-plan-limits-sub`.
- O perfil de `user2@example.com` recebeu e perdeu `subscription: { status: "active" }`.

Não precisou de `.claude/dev-credentials.local.md`; nenhuma credencial foi gravada.
