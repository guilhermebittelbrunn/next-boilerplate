# Revisão: ficha do usuário no painel do admin

Revisão de `git diff origin/main...HEAD` (55 arquivos) em 2026-12-29, por leitura de código e gates estáticos. Nada foi
executado em browser e nenhuma suíte foi rodada além da paridade de i18n.

**Veredito: segue para o `/test`.** Nenhum achado bloqueante. Uma correção pequena aplicada e duas decisões, ambas resolvidas pela
opção (a).

Atalho de caminho: `ADM` = `apps/app/app/[locale]/(authenticated)/(admin)/admin`.

## Branch

`feat/admin-user-overview`, nomeada pelo board a partir de `main` e reutilizada. O nome passou no regex de validação.

## Achados

| Severidade | Onde | Problema | Ação |
|---|---|---|---|
| 🟡 | `ADM/(pages)/audit/(pages)/(home)/AuditListClient.tsx:27`, `page.tsx:49` | A URL e o filtro da trilha podem divergir. `syncUserParam` troca só o endereço; o Next guarda no histórico a árvore da navegação original (`app-router.js:324`, `restore-reducer.js`). Quem abre a trilha pelo menu, filtra por uma pessoa, sai e volta pelo navegador deve ver `?userId=` na URL e a lista sem filtro. O select e a lista continuam coerentes entre si, e recarregar aplica o filtro | Decisão 1 |
| 🟡 | `apps/api/app/(routes)/users/[id]/route.ts:151` (anterior a esta feature) | Limpar o nome de uma pessoa na edição não tem efeito: `null` vira `undefined`, que o Admin SDK ignora, e o toast diz que salvou. `account/route.ts:97` faz certo, com `\|\| null`. Fica mais visível agora que a edição volta para a ficha | Decisão 2 |
| 🟢 | `UserOverviewClient.tsx:48`, `UserOrganizationSection.tsx:30`, `:44`, `UserAccountSection.tsx:38` | Nome vazio (`""`) passava pelo `??`: o título virava "Ficha do usuário" e a equipe, "Equipe de ". A listagem já trata nome vazio como ausente. As rotas do produto não gravam `""`, então é caso raro | Corrigido |
| 🟢 | `UserRecentEventsSection.tsx:85`, `UserOrganizationSection.tsx:41` | Links sem estado de `hover`, ao contrário do link da listagem. `AnnouncementBanner.tsx:35` tem o mesmo padrão | Sem edição |
| 🟢 | `UserBillingSection.tsx`, tabela de compras | Até 100 linhas sem paginação nem virtualização, atalho registrado no handoff | Sem edição |
| 🟢 | `specs/BACKLOG.md` | A spec não aparece no índice. O fechamento (`/spec --close`) precisa incluir a linha dela em "Entregues" | Aviso para o fechamento |
| 🟢 | `develop/handoff.md` | `mobile-native` consta como pulada sem motivo, e a tela tem alvos de toque novos | Coberto pelo item 7 da lista do `/test` |

## Corte de MVP da spec

| Item | Situação no código |
|---|---|
| Clicar na pessoa abre a ficha com identidade, situação, formas de entrar, cadastro e último acesso | Atendido: link em `UsersListClient.tsx`, dados em `UserAccountSection.tsx` |
| Plano, situação, créditos, compras e atalho da Stripe | Atendido: `UserBillingSection.tsx`, `packages/payments/dashboard.ts` |
| Organização e papel com membros ligados | Atendido: `describeOrganization` devolve `null` com a opção desligada ou sem vínculo |
| 10 eventos e link para a trilha filtrada | Atendido: `USER_RECENT_EVENTS_LIMIT`, `routes.audit.byUser` |
| Ações com as restrições da listagem; cobrança some quando não configurada | Atendido: componentes compartilhados com a listagem e `isBillingEnabled()` |

Nada de "Fora do corte" entrou.

## Extrações

Comparadas com a versão em `origin/main`; o comportamento é o mesmo em todas.

- `UserActionsMenu`: mesmas condições para "Ver conta" (só usuário comum) e para esconder o arquivamento da própria conta.
- `UserStatusSwitch`: mesmo travamento por própria conta ou mutação daquela linha, mesmo `aria-label` e `title`.
- `UserLastAccess` e `AuditLevelBadge`: mesmo markup.
- `billingStatus.ts` e `signInMethods.ts`: mesmos valores e mesma ordem de teste dos painéis da conta.
- `PageHeader`: só ganhou quebra de palavra longa no `h1`. Vale para todas as telas do painel.

## Segurança

Skill `security-audit` em modo de orientação, só sobre o diff. Nenhum achado.

- A rota usa `requireAdminApi`: 401 sem credencial, 403 para conta comum. O layout do admin repete a proteção na página.
- `buildUserOverview` monta a resposta campo a campo. IP, sessões, claims, telefone e segundo fator não saem. As compras
  usam o `PurchaseDTO`, que inclui o id da sessão de checkout, visível só para o admin.
- A leitura não grava nada além do carimbo de último acesso do próprio admin. O vínculo com a organização é lido como está,
  sem o caminho que cria um.
- O endereço da Stripe tem origem fixa e id codificado; a chave secreta não sai do servidor. O link usa `noopener`.
- `userId` da URL da trilha é limitado na página e validado de novo em `audit.schema.ts:30`.
- Abrir a ficha não gera evento de auditoria. É a decisão 15 do plano, igual à listagem e à edição.

## Raio de impacto

- `@repo/sdk`: uma ação e tipos novos, nenhum alterado. Único consumidor: a ficha.
- `@repo/payments`: `getStripeCustomerUrl`, consumido só por `user-overview.ts`.
- `useUserCrud`: a troca de situação passou a atualizar também a ficha em cache. A listagem e a edição usam o mesmo hook.
- `PageHeader`, `AccountBillingPanel`, `AccountPurchasesSection` e `AccountSignInMethodsPanel`: telas existentes tocadas.
- `/admin/users/[id]` não captura `/admin/users/create` nem `/admin/users/edit/[id]`, que são segmentos estáticos.

## Correções aplicadas

- `ADM/(pages)/users/(pages)/[id]/UserOverviewClient.tsx`, `(components)/UserOrganizationSection.tsx` e
  `(components)/UserAccountSection.tsx`: nome vazio cai para o e-mail (`||` no lugar de `??`). Nenhum contrato mudou e nenhum
  teste existente depende do valor antigo.

## Verificar no `/test`

Em ordem de risco. O handoff não mediu nada em tela.

1. Cobrança preenchida, que não tem teste de componente. Semear `subscription`, `stripeCustomerId`, `creditBalance/{id}`,
   `planLabel/{priceId}` e compras no emulador. Conferir plano, preço, data de renovação, de término e de fim do teste, saldo
   negativo e `href` de "Abrir na Stripe" com chave `sk_test_` fictícia.
2. Arquivar pela ficha com a API real: nenhum erro pisca antes da volta à lista. Depois, botão voltar do navegador: deve
   terminar em "Usuário não encontrado.". Medir por quanto tempo a ficha antiga fica na tela, porque a consulta tenta de novo
   uma vez antes de assumir o 404.
3. Trilha: abrir pela ficha e recarregar; limpar e reabrir pelo menu; abrir pelo menu, filtrar por uma pessoa, sair e voltar
   pelo navegador, comparando URL, select e lista (primeiro achado 🟡).
4. "Ver conta" a partir da ficha: entra no painel comum sem erro piscando, já que a troca refaz a consulta da ficha.
5. Editar pela ficha, salvar e voltar: nome novo no título, sem mostrar o antigo. Repetir limpando o nome (segundo achado 🟡).
6. Celular em 390 px: tabelas rolam dentro da seção e a página não rola na horizontal.
7. Toque: a área ampliada do link do nome não cobre o `Switch` nem o menu da linha, inclusive com nome em várias linhas.
   Usar emulação com ponteiro grosso, porque `hit-area` só vale nela.
8. Claro e escuro: contraste dos `Badge`, do saldo negativo, do último acesso aproximado e do erro dos eventos.
9. Console sem aviso de hidratação nas datas da ficha.
10. Foco visível e ordem de Tab nos links novos; a ficha abre com Enter pela listagem.
11. Listagem, painel de cobrança e métodos de login da conta como antes, e `h1` das outras telas sem quebra estranha.
12. Falha isolada dos eventos: interceptar `GET /audit-events` com 503 `PAGINATION_INDEX_MISSING`; o resto da ficha fica.
13. Os 3 idiomas, com atenção a "Equipe de {name}" em nome longo.

## Lacunas de teste

| Lacuna | Situação |
|---|---|
| Bloco de cobrança preenchido na tela (do handoff) | Aberta. É a mais importante: `periodOf` decide qual data aparece e não tem teste |
| Bloco de equipe: dono, membro com link, dono indisponível (do handoff) | Aberta |
| `loading.tsx` e prefetch da ficha e da trilha (do handoff) | Aberta, prioridade baixa. O `typecheck` cobre a chave; o resto se vê na tela |
| Nome vazio cai para o e-mail | Nova, aberta pela correção desta etapa |
| Ficha em cache substituída pelo erro `USERS_NOT_FOUND` numa nova leitura | Nova. O teste atual só cobre o erro sem cache, e o desvio 1 do handoff trata do caso com cache |
| `signInMethodLabel` com provedor desconhecido e a cor devolvida por `subscriptionBadgeVariant` | Nova, prioridade baixa. Os testes da conta conferem o texto do selo, não a cor, e só usam provedores conhecidos |

## Decisões

1. **URL da trilha depois de voltar pelo navegador.** (a) Manter como está. (b) Ler o filtro inicial de `useSearchParams`,
   o que pede ajuste no mock de `auditListFiltersSurvive.test.tsx` e de `auditUserParam.test.tsx`. Recomendação: (a). O corte
   pede o link da ficha e a recarga, que não passam por aqui, e a tarefa direta 7 do `BACKLOG.md` já vai levar todos os filtros
   para a URL. Regra: menor impacto.
2. **Limpar o nome na edição.** (a) Registrar no backlog. (b) Corrigir nesta branch, trocando `|| undefined` por `|| null` em
   `users/[id]/route.ts:151`, com teste. Recomendação: (a), porque o defeito é anterior e a rota não foi tocada pela feature.
   Regra: mudança mínima.

## Gates

| Gate | Resultado |
|---|---|
| `pnpm check` | `Checked 1989 files`, `No fixes applied`, antes e depois da correção |
| `typecheck` de `app`, `api`, `@repo/sdk`, `@repo/payments`, `@repo/internationalization` | sem erro; `app` repetido depois da correção |
| `pnpm --filter @repo/internationalization test` | 13 arquivos, 108 testes, todos passaram |
| `sloplint --scope app` nos `.tsx` do diff | 2 `FAIL`, 5 `REFLEX`, 1 `WARN`, os mesmos do handoff. São falsos positivos: o foco vem dos componentes do design system |

`web-design-guidelines` foi aplicada aos arquivos de UI do diff; os dois pontos encontrados estão nos achados 🟢.
A pasta da feature foi varrida por segredo, senha, token e e-mail: só há exemplos (`ana@example.com`, `cus_123`) e prefixos
de chave.

## Plano de commits

1. `fix(app): fall back to the email when the display name is empty`, com os três arquivos de "Correções aplicadas".
2. `docs(features): admin-user-overview`, com `review/review.md` e `STATE.md`.

Commits realizados, enviados para `origin/feat/admin-user-overview`:

- `c8adfc35` fix(app): fall back to the email when the display name is empty
- `docs(features): admin-user-overview`, o commit que contém este arquivo

As duas decisões ficaram com a opção (a), a recomendada: nada muda nesta branch.
