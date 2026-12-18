---
id: admin-user-view-shortcut
title: Atalho "Ver conta" na lista de usuários do admin
status: done
value: médio
effort: P
audience: produto
area: [apps/app, packages/internationalization]
mode: ambos
depends_on: []
contends_on: []
feature: admin-user-view-shortcut
updated: 2026-12-17
---

# Atalho "Ver conta" na lista de usuários do admin

> **Resumo**
> - **O quê:** cada linha de usuário comum na lista do admin ganha a ação "Ver conta", que entra na área do usuário já
>   atuando como aquela pessoa, no mesmo estado que o seletor "Atuando como" produz hoje.
> - **Por quê:** no suporte, o admin chega à pessoa pela lista de usuários, mas hoje precisa trocar o Ambiente e
>   procurar o nome no seletor do topo. O atalho leva direto, sem regra nova.
> - **Status:** `done` · valor médio · esforço P · produto. Triagem por pedido direto no `/cycle` de 2026-12-17; entregue
>   e fechada em 2026-12-17 na branch `feat/app-layout-single-domain`, aguardando merge.
> - **Próximo passo:** nenhum nesta spec. O que a entrega encontrou fora do corte (voltar do navegador, alvo inválido sem
>   fallback, gatilho do `split` sobre o sino a 390 px) está na "Conferência da entrega", no fim do arquivo.

## Problema

O admin atende um usuário que diz "meu cadastro sumiu" ou "não acho a configuração". Ele abre a lista de usuários,
encontra a pessoa, e daí precisa ir ao topo, trocar o Ambiente para o painel do usuário e escolher de novo a mesma
pessoa num seletor com todos os usuários. Com muitos usuários isso vira busca dupla, e a chance de abrir a conta errada
cresce.

## O que já existe no repo

- `apps/app/app/[locale]/(authenticated)/(admin)/admin/(pages)/users/(pages)/(home)/UsersListClient.tsx:177-204`: a
  coluna de ações usa `ActionsMenu` (`:187-202`) com editar e arquivar.
- `packages/design-system/components/ui/action-menu.tsx:89-95`: `ActionsMenu` já aceita `items` extras.
- `apps/app/shared/components/ui/PanelNavbarControls.tsx` e `apps/app/shared/stores/panelStore.ts`:
  `setImpersonatedUser` grava o alvo e entra no painel comum.
- `apps/api/(shared)/lib/auth-request-context.ts:72`: a API só aceita alvo do tipo comum
  (`AUTH_REQUEST_IMPERSONATION_TARGET_INVALID`).
- `apps/app/shared/lib/localePath.ts:22-24`: `commonHomePath` dá a home comum dos dois modos, e o layout do admin já
  manda o admin que atua como outra pessoa para ela (`(admin)/admin/layout.tsx:47-49`). Os dois vieram com
  [`app-layout-single-domain`](../../features/app-layout-single-domain/spec.md), na branch
  `feat/app-layout-single-domain`; enquanto a PR dela não entra em `main`, uma branch nova a partir de `main` só tem o
  `/{locale}` do `split`.
- No `single`, a home onde o atalho chega desenha o cabeçalho de site da área comum
  (`apps/app/shared/components/ui/TopNavbar.tsx`), e o seletor aparece compacto, só o gatilho do popover
  (`PanelNavbarControls compact`, `TopNavbar.tsx:282`), com a área chamada "Área do usuário" em vez de "Painel do
  usuário" (`apps/app/shared/lib/commonAreaLabel.ts:8-11`). Os dois vieram com
  [`single-layout-top-navigation`](../../features/single-layout-top-navigation/spec.md), na mesma branch. O
  `setImpersonatedUser` que o atalho chama não mudou (`PanelNavbarControls.tsx:140`), e a lista de usuários fica no
  `/admin`, que tem barra lateral nos dois modos.
- `docs/AUTH-PANEL.md` §5: escolher um alvo é a intenção de entrar no painel comum, trocar de sujeito limpa o cache, e
  a impersonação é somente leitura. O atalho segue as mesmas regras. Desde
  [`landing-session-awareness`](../../features/landing-session-awareness/spec.md), na mesma branch, a regra 10 diz
  que ir ao site encerra a impersonação: o "Ver o site"/"Voltar ao site" (`apps/app/shared/hooks/useSiteLink.ts`)
  devolve o admin ao painel admin. Quem entra pelo atalho e depois vai à landing deixa de atuar como a pessoa que estava
  atendendo; para voltar a ela, usa o atalho de novo.
- **Lacuna:** a lista de usuários não leva à impersonação.

## Evidência de mercado

- Aposta de produto, sem pesquisa de prevalência. O atalho foi validado pelo usuário num protótipo em 2026-12-17, junto
  com o seletor de contexto que já existe.

## Proposta — corte de MVP

- [ ] O menu de ações de cada usuário comum tem "Ver conta". Linhas de admin não têm a ação.
- [ ] A ação grava o alvo pelo mesmo caminho do seletor (`setImpersonatedUser`) e abre a home do usuário: `/{locale}`
      em `split`, `/{locale}/dashboard` em `single`.
- [ ] Ao chegar, o seletor "Atuando como" mostra a pessoa escolhida, e o aviso de somente leitura aparece nas telas com
      ação, como hoje.
- [ ] O acesso entra na auditoria como qualquer impersonação (o evento `impersonation.session` que já existe).
- [ ] O texto da ação está no dicionário nos três idiomas.

### Fora do corte

- "Ver conta" na tela de edição do usuário. Pode vir depois se o uso pedir.
- Qualquer escrita em nome do usuário. Continua proibida; ação de suporte que escreve é endpoint admin.

## Impacto por camada

| Camada | Impacto |
|--------|---------|
| `packages/sdk` | nenhum |
| `apps/api` | nenhum |
| `apps/app` | item novo no menu de ações da lista de usuários |
| `apps/web` | nenhum |
| `packages/*` | `@repo/internationalization` com o rótulo |
| Infra/env | nenhuma |

## Riscos e trade-offs

- Um usuário desabilitado pode não ser um alvo válido. A ação precisa seguir o que a API aceita, ou ficar escondida.

## Sinais de pronto

- O admin abre a lista, escolhe "Ver conta" na linha de um usuário comum e vê a área daquela pessoa, com o nome dela no
  seletor "Atuando como" e as ações de escrita desligadas.
- A tela de auditoria mostra o acesso.

## Perguntas em aberto

- Usuário desabilitado mostra "Ver conta"? — **recomendação:** mostrar, se a API aceitar o alvo, porque o suporte a
  contas bloqueadas é um caso comum. O `/analyze` confere o comportamento da API.

## Conferência da entrega

Conferido em 2026-12-17 pelo `/spec --close`, no working tree da branch `feat/app-layout-single-domain`, a mesma das
specs do modo de uso. Os commits esperam a aprovação do usuário. PR: pendente de merge.

O caminho da lista de usuários abaixo é
`apps/app/app/[locale]/(authenticated)/(admin)/admin/(pages)/users/(pages)/(home)/UsersListClient.tsx`, citado só pelo
nome do arquivo.

### Corte de MVP, item a item

| # | Item do corte | Evidência no código |
|---|---------------|---------------------|
| 1 | "Ver conta" no menu de cada usuário comum, ausente nas linhas de admin | `items` do `ActionsMenu` em `UsersListClient.tsx:199-219`: o item `view-account`, com `EyeIcon`, só entra quando `record.type === UserType.COMMON` (`:200`); nas outras linhas é `undefined` (`:218`). Teste em `apps/app/__tests__/usersListViewAccount.test.tsx` |
| 2 | Grava o alvo pelo caminho do seletor e abre a home do usuário (`/{locale}` no `split`, `/{locale}/dashboard` no `single`) | `onClick` chama `setPanelEnvironment(UserRoleLevel.COMMON, impersonationTargetOf(record))` (`UsersListClient.tsx:211-215`), a mesma função que o seletor de Ambiente chama (`PanelNavbarControls.tsx:144-149`). Ela grava o alvo pelo `setImpersonatedUser` do store (`apps/app/shared/providers/AuthRequestPanelContext.tsx:222`) e faz um `push` para `withLocalePath(locale, "/")` (`:230-235`), que no `single` vira `/{locale}/dashboard` por `commonHomeSuffix()` (`apps/app/shared/lib/localePath.ts:16-17`). O rótulo do alvo sai de `impersonationTargetOf` (`apps/app/shared/lib/impersonationTarget.ts:7-16`), agora compartilhado com o seletor (`PanelNavbarControls.tsx:90-93`) |
| 3 | Na chegada, o seletor mostra a pessoa e o aviso de somente leitura aparece nas telas com ação | o seletor exibe o alvo salvo antes de a lista carregar (`PanelNavbarControls.tsx:96-112`); o aviso é o `ImpersonationReadOnlyNotice` que já existia (em Entidades, `EntitiesListClient.tsx:208`) |
| 4 | O acesso entra na auditoria como `impersonation.session` | sem código novo: o guard grava a sessão em toda request personificada (`apps/api/app/(guards)/common-panel.ts:175-182`, chamando `recordImpersonationSession` de `apps/api/(shared)/lib/audit-recorder.ts:190-230`) |
| 5 | Texto da ação no dicionário nos três idiomas | `viewAccount` em `packages/internationalization/translations/apps/app/pages/admin/users.ts:9`, `:72` e `:134` ("Ver conta", "View account", "Ver cuenta") |

Corte completo. A regra 3 da §5 do `docs/AUTH-PANEL.md` ganhou uma frase sobre a segunda entrada para a troca. Nada mudou
no SDK, na API, em variável de ambiente, regra ou índice, e nada entra no `docs/PRE-PRODUCTION.md`.

**Deriva leve, de texto:** o item 2 cita `setImpersonatedUser`, e a implementação chama `setPanelEnvironment`, que grava
o alvo pelo mesmo método do store e navega direto, sem depender do redirect do layout do admin. O resultado é o mesmo
estado do seletor de Ambiente, e o `/test` comparou os dois lado a lado (critério 6). A decisão está registrada no
`STATE.md` da feature (pergunta 1 do plano). A spec não precisa de correção.

### Resultado do `/test`

Uma rodada, em build de produção, nos modos `split` e `single`: 15 critérios, 12 ✅ e 3 ❌. A suíte da app passou
(2004 testes), assim como a paridade de i18n (74) e o `pnpm turbo run test` (14 de 14). O `pnpm e2e` não rodou porque a
porta 8080 estava ocupada pelo emulador de outra sessão. O `impeccable audit` deu 17 de 20, sem P0 nem P1 no diff.
Detalhe em [`test/report.md`](test/report.md).

Os três ❌ (critérios 10, 11 e 15) se reproduzem pelo seletor de Ambiente, sem o atalho, e a causa de cada um está em
código que este diff não toca. Nenhum deles contradiz um item do corte: o atalho grava o alvo, abre a home certa, mostra
a pessoa no seletor e entra na auditoria nos dois modos. O D3 é o que chega mais perto, porque atinge o seletor na
chegada; mas o seletor mostra a pessoa, e o defeito é a sobreposição do gatilho com os botões vizinhos no `split` a
390 px, que já existe em `main`. Por isso a spec fecha e os três ficam registrados abaixo como achados pré-existentes.

### Achados pré-existentes vindos do `/test`

Repro de cada um no `test/report.md`, §6. Ficam para o próximo `--sync` transformar em tarefa direta.

| # | Achado | Onde | Dono sugerido |
|---|--------|------|---------------|
| D1 | Depois de entrar na área do usuário (pelo atalho ou pelo seletor), o botão voltar do navegador leva a `/admin/users` com o layout do admin e os controles em modo comum. Só um reload redireciona (307). Causa provável: o redirect está no layout de servidor do admin (`apps/app/app/[locale]/(authenticated)/(admin)/admin/layout.tsx:47-48`) e o voltar serve a rota do cache do roteador no cliente, sem renderizar o layout de novo. Severidade baixa | `(admin)/admin/layout.tsx:47-48`; a navegação de entrada é um `push` em `AuthRequestPanelContext.tsx:230` | quem cuida do `AuthRequestPanelContext` e do layout do admin. Sugestões do `/test`: checar `isImpersonatingSnapshot` também no cliente do layout admin, ou entrar no painel comum com `replace` |
| D2 | Com o alvo arquivado em outra aba, todas as requests da home voltam 403 `AUTH_REQUEST_IMPERSONATION_TARGET_INVALID`, inclusive `/users?type=common`, e o seletor continua na pessoa arquivada, como única opção. Ele não passa ao primeiro usuário comum, ao contrário do que o plano supunha (pergunta 4). O admin sai pelo Ambiente → Administração. Severidade baixa | `PanelNavbarControls.tsx:120-130` (`resolveImpersonationTarget`) e o efeito de `:154-174`: os dois só caem no primeiro usuário quando a lista de opções chega, e a lista falha porque sai com o alvo inválido no header | quem cuida do `PanelNavbarControls` e do `AuthRequestPanelContext` |
| D3 | No `split`, a 390 px, o gatilho do seletor do painel fica por baixo do sino e do botão de idioma (gatilho de 64 a 279 px, sino de 195 a 231 px), com qualquer tamanho de nome. P1 de layout para o admin no celular. No `single`, o gatilho compacto (`max-w-[min(40vw,16rem)]`) não sobrepõe | `max-w-[55vw]` no bloco que não é `compact`, `PanelNavbarControls.tsx:213`; a classe veio do commit `5413b270`, que já está em `origin/main` | quem cuida do `PanelNavbarControls`. Sugestão do `/test`: limitar pela largura livre (`min-w-0`/`shrink` no botão) em vez de `55vw` |

**D2 contra o `docs/AUTH-PANEL.md`:** a regra 2 da §5 diz "Sem alvo salvo, usa o primeiro da lista. O seletor nunca
fica vazio". Ela não promete o fallback para um alvo salvo que deixou de ser válido, e o seletor de fato não fica vazio
no D2 (mostra a pessoa arquivada). Não há contradição entre o doc e o código. A contradição está nos comentários do
próprio código: o JSDoc de `resolveImpersonationTarget` (`PanelNavbarControls.tsx:120-123`) diz "the saved choice when
it is still a valid option, otherwise the first common user", e o comentário do efeito (`:154-156`) diz que ele cai no
primeiro usuário assim que a lista é conhecida. No D2 a lista nunca chega, e o fallback não acontece. O doc não foi
editado.

### Outros pontos do `/test`, sem bloqueio

- A janela de dedupe da auditoria de impersonação segue o relógio (:00, :15, :30, :45 UTC), e não 15 minutos a partir
  do primeiro acesso: o início é `Math.floor(atMs / IMPERSONATION_WINDOW_MS) * IMPERSONATION_WINDOW_MS`
  (`apps/api/(shared)/lib/audit-recorder.ts:63`). Vale igual para o seletor. Um acesso às 10:14 e outro às 10:16 geram
  duas linhas.
- P2 do `impeccable`: os itens do `DropdownMenuItem` têm 32 px de altura no toque, acima dos 24 px do WCAG 2.5.8 e
  abaixo dos 44 px recomendados. Vale para todo `ActionsMenu`, não só para este item.
- P2 do `impeccable`: a 390 px, o gatilho "Mais ações" da lista de usuários fica fora da área visível até rolar a tabela
  na horizontal.

### Branch

`feat/app-layout-single-domain`, a mesma de `app-layout-single-domain`, `single-layout-top-navigation`,
`landing-session-awareness` e `kickoff-app-layout-decision`. O destino no `single` (`commonHomePath`) só existe nesta
branch.
