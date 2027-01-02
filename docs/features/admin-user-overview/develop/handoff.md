# Handoff: ficha do usuário no painel do admin

A ficha está em `/admin/users/[id]`, alimentada por `GET /users/:id/overview`. Nada foi executado em browser: o que
depende de tela renderizada está em "A verificar no `/test`".

Atalho de caminho: `ADM` = `apps/app/app/[locale]/(authenticated)/(admin)/admin`.

## Blueprint e arquivos

| Item do plano | Arquivos |
|---|---|
| 10.1 contrato | `packages/sdk/src/types/user/userOverview.ts` (novo), `types/user/index.ts`, `actions/user/user/action.ts` |
| 10.2 endereço da Stripe | `packages/payments/dashboard.ts` (novo), `packages/payments/index.ts` (`getStripeCustomerUrl`) |
| 10.3 API | `apps/api/app/(routes)/users/[id]/overview/route.ts`, `apps/api/(shared)/lib/user-overview.ts` (novos) |
| 10.4 chaves, rotas, auxiliares | `shared/lib/{queryKeys,pagination,panelTitles,signInMethods}.ts`, `shared/lib/billingStatus.ts` (novo), `ADM/paths.ts`, e os três componentes da conta que passaram a importar os auxiliares |
| 10.5 e 10.8 tela | `ADM/(pages)/users/(pages)/[id]/` (`page`, `loading`, `UserOverviewClient`, cinco componentes) |
| 10.6 hooks | `useFindUserOverviewById`, `useListUserRecentEvents` (novos), `useUserCrud` |
| 10.7 ações compartilhadas e link | `ADM/(pages)/users/(components)/{UserActionsMenu,UserStatusSwitch,UserLastAccess}.tsx`, `UsersListClient.tsx` |
| 10.9 edição | `edit/[id]/page.tsx`, `EditUserClient.tsx` (`returnToOverview`) |
| 10.10 auditoria | `(validations)/auditUserParam.ts`, `(components)/AuditLevelBadge.tsx`, `AuditFilters.tsx`, `AuditListClient.tsx`, `page.tsx` |
| 10.11 i18n | `admin/users.ts` (`overview`), `admin/routes/index.ts`, nos 3 idiomas |
| 10.12 docs | `docs/AUTH-PANEL.md` §5, `docs/PAYMENTS.md` |
| PageHeader | `overflow-wrap:anywhere` no `h1`, vale para todas as telas do painel |

## Contrato

Ação nova `apiClient.user.overview(id)` e tipos `UserOverviewDTO` e derivados. Nenhum tipo ou ação existente mudou.
Consumidores: a ficha (`page.tsx` no prefetch e `useFindUserOverviewById`). Nenhum código de erro novo;
`USERS_NOT_FOUND` e `ADMIN_FORBIDDEN` já existem em `apiErrors`.

## Desvios do plano

1. A ficha mostra o erro mesmo com cópia em cache quando a API responde `USERS_NOT_FOUND`. O plano mandava mostrar o erro
   só sem cache, e assim o botão voltar exibiria a ficha de quem acabou de ser arquivado. Outras falhas continuam
   preservando o que está em cache.
2. Os links de texto (nome na lista, dono da equipe, "Ver na auditoria") ganharam `pressable hit-area`, pela regra de
   ouro 12 e pelo alvo de toque.
3. O link "Abrir na Stripe" usa `buttonVariants` num `<a>`: o `Button` do design system não tem `asChild`.
4. `AccountSignInMethodsPanel` continua importando `isSocialProviderId` e `socialProviderLabel`, que usa em outro ponto.

## Decisões tomadas sem perguntar

| Decisão | Visível ao usuário | Regra |
|---|---|---|
| Erro de pessoa não encontrada vence a cópia em cache (desvio 1) | sim | recomendação da spec (critério da ficha de arquivado) |
| Links de texto com `pressable hit-area` (desvio 2) | sim | padrão do repo |
| `<a>` com `buttonVariants` no atalho da Stripe | não | padrão do repo |
| Filtro aplicado à mão na auditoria e depois "Auditoria" no menu lateral continua filtrado (ver abaixo) | sim | menor impacto |
| Falha do teste de arquivamento com resposta instantânea resolvida no teste, com 20 ms de atraso, sem mudar o código | não | menor impacto |

As 15 decisões do plano foram seguidas como estão.

## Atalhos deliberados

- A tabela de compras mostra até 100 linhas sem paginação. Se algum fork passar disso com frequência, paginar no servidor
  com índice composto.
- A trilha só sincroniza `userId` com a URL, e a tela não lê a URL de volta. Quem escolhe uma pessoa no filtro e clica em
  "Auditoria" no menu continua com o filtro no formulário e a URL limpa. Antes desta mudança o filtro também ficava.
  Para resolver, derivar o filtro de `useSearchParams`, o que pede ajuste em `auditListFiltersSurvive.test.tsx`.

## Design

Escolhas (`hallmark`, escopo de tela de app, `docs/DESIGN.md` travado):

- Tela: ficha de leitura de uma pessoa, `Container narrow`, pilha Conta, Cobrança, Equipe, Eventos recentes.
- Vence o nome, no `h1`. Acento só nos links.
- Sem sorteio de tema, scaffold, `tokens.css`, carimbo ou log. Sem animação nova.
- Estados: carregando (`loading.tsx`, `loading` do `Container`, esqueleto da `Table` nos eventos), vazio ("Sem
  assinatura", tabela de compras omitida, texto da trilha), erro (`Container` na ficha; `LoadErrorState` próprio nos
  eventos, com borda no lugar de sombra para não virar cartão dentro de cartão).

`sloplint --scope app` sobre os `.tsx` tocados: 2 `FAIL`, 5 `REFLEX`, 1 `WARN`, todos dispensados:

- `FAIL 26a` (foco) em `AuditFilters.tsx` e `AccountBillingPanel.tsx`: os dois só mudaram props e imports; o foco vem dos
  componentes do design system.
- `REFLEX 26b` (`:active`, `:disabled`) nos mesmos dois arquivos e em `UserAccountSection.tsx`: mesmo motivo.
- `WARN F1` em `UserBillingSection.tsx`: são as aspas de atributo JSX.

Skills:

| Skill | O que aconteceu |
|---|---|
| `ponytail` (full) | Reaproveitou `Table`, `SettingsSection`, o menu de ações e os textos de conta e auditoria; sem dependência nova |
| `hallmark` | Escopo de tela de app; o lint acima |
| `emil-design-eng` | `pressable` nos links; nada mais a mudar |
| `break-ui` | Só leitura de código, sem o alternador de dados. `h1` quebra palavra longa; valores e células longas também |
| `web-design-guidelines` | Alvo de toque nos links; o resto já vinha dos componentes compartilhados |
| `anti-ui-slop` | Roteiro de produto/painel; nenhuma mudança além do plano |
| `thinkui-anti-slop` | Gate abaixo |
| `frontend-design`, `ui-ux-pro-max`, `design-taste-frontend-v1` | Puladas: a composição já veio fechada no plano e no `DESIGN.md` |
| `mobile-native` | Pulada; só o `hit-area` foi aplicado |
| Skills de movimento, `ask-sonner`, `pick-ui-library` | Puladas: sem animação, toast novo ou biblioteca nova |

Gate (§5 do `DESIGN.md`):

1. Específico: cobrança por assinatura, créditos, equipe identificada pelo dono e trilha do próprio produto.
2. Evidência: passo pulado, sem chave do ThinkUI nem do Uizze.
3. Estados: cobertos em código e em teste para blocos ausentes, "sem assinatura" e erro dos eventos. Não foram vistos na
   tela.
4. Conteúdo: nenhum nome ou número de exemplo no markup.
5. Hierarquia: o nome no `h1`. Não conferida em tela.
6. Limites: nada foi renderizado.

## Validação

| Gate | Resultado |
|---|---|
| `pnpm check` | 1989 arquivos, sem erro |
| `pnpm --filter {app,api,web,@repo/sdk,@repo/payments} typecheck` | sem erro |
| `pnpm --filter app test` | 269 arquivos, 2293 testes |
| `pnpm --filter api test` | 246 arquivos, 3509 testes |
| `pnpm --filter @repo/sdk test` | 16 arquivos, 67 testes |
| `pnpm --filter @repo/payments test` | 4 arquivos, 31 testes |
| `pnpm --filter @repo/internationalization test` | 13 arquivos, 108 testes |

Uma rodada anterior da suíte do app falhou em dois testes que não tocam esta feature
(`emailLinkRequestForm`, `entitiesListSelection`), com a máquina em carga média acima de 16 (`uptime`). Passaram
isolados e na rodada final. `test:emulator` não rodou: não há consulta, índice ou regra nova.

Os testes atuais da listagem, do `useUserCrud`, da edição e da auditoria passaram sem alteração.

Smoke em browser não foi feito. As portas 3000 e 3002 já estavam ocupadas (`lsof -ti`) por processos que não subi, e
nada foi iniciado nem derrubado.

## A verificar no `/test`

Partir da seção 8 do plano. Além dela:

1. Ficha em 390 px: as tabelas rolam dentro da seção e a página não rola na horizontal.
2. Claro e escuro: contraste dos `Badge`, do saldo negativo e do erro dos eventos.
3. Arquivar pela ficha com a API real: nenhum erro pisca antes da volta à lista. O teste só prova que não há segunda
   leitura quando a resposta do `DELETE` leva algum tempo.
4. Depois de arquivar, voltar pelo navegador: deve aparecer "Usuário não encontrado.".
5. Trilha: recarregar com `?userId=` mantém o filtro; chegar pela ficha, limpar e abrir pelo menu lateral; filtrar à mão,
   sair e voltar pelo botão do navegador.
6. Hidratação das datas com o prefetch no servidor (console sem aviso).
7. `href` de "Abrir na Stripe" com chave `sk_test_` fictícia. O formato do endereço não foi conferido numa conta real.
8. Foco e anel nos links com `pressable hit-area`, inclusive se a área de toque do link do nome encobre o `Switch` da
   linha no celular.
9. Listagem depois da extração: `Switch`, menu, "Ver conta" e último acesso como antes.

## Lacunas de teste

- `loading.tsx` e o prefetch da ficha e da trilha não têm teste; `page.tsx` da auditoria só é coberto pelo parser.
- Cobrança preenchida (assinatura, data por situação, compras, aviso de lista cortada, atalho) e o bloco de equipe não
  têm teste de componente. A API que os alimenta tem.

## Infra e bloqueios

Nenhum.
