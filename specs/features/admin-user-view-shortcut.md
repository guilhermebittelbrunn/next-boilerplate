---
id: admin-user-view-shortcut
title: Atalho "Ver conta" na lista de usuários do admin
status: proposed
value: médio
effort: P
audience: produto
area: [apps/app, packages/internationalization]
mode: ambos
depends_on: []
contends_on: []
feature: -
updated: 2026-12-17
---

# Atalho "Ver conta" na lista de usuários do admin

> **Resumo**
> - **O quê:** cada linha de usuário comum na lista do admin ganha a ação "Ver conta", que entra na área do usuário já
>   atuando como aquela pessoa, no mesmo estado que o seletor "Atuando como" produz hoje.
> - **Por quê:** no suporte, o admin chega à pessoa pela lista de usuários, mas hoje precisa trocar o Ambiente e
>   procurar o nome no seletor do topo. O atalho leva direto, sem regra nova.
> - **Status:** `proposed` · valor médio · esforço P · produto
> - **Próximo passo:** aguardando triagem; depois `/analyze admin-user-view-shortcut`, numa branch a partir de `main`:
>   não depende de `app-layout-single-domain` e não precisa engordar a PR dela.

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
  [`app-layout-single-domain`](../../docs/features/app-layout-single-domain/spec.md), na branch
  `feat/app-layout-single-domain`; enquanto a PR dela não entra em `main`, uma branch nova a partir de `main` só tem o
  `/{locale}` do `split`.
- No `single`, a home onde o atalho chega desenha o cabeçalho de site da área comum
  (`apps/app/shared/components/ui/TopNavbar.tsx`), e o seletor aparece compacto, só o gatilho do popover
  (`PanelNavbarControls compact`, `TopNavbar.tsx:282`), com a área chamada "Área do usuário" em vez de "Painel do
  usuário" (`apps/app/shared/lib/commonAreaLabel.ts:8-11`). Os dois vieram com
  [`single-layout-top-navigation`](../../docs/features/single-layout-top-navigation/spec.md), na mesma branch. O
  `setImpersonatedUser` que o atalho chama não mudou (`PanelNavbarControls.tsx:140`), e a lista de usuários fica no
  `/admin`, que tem barra lateral nos dois modos.
- `docs/AUTH-PANEL.md` §5: escolher um alvo é a intenção de entrar no painel comum, trocar de sujeito limpa o cache, e
  a impersonação é somente leitura. O atalho segue as mesmas regras. Desde
  [`landing-session-awareness`](../../docs/features/landing-session-awareness/spec.md), na mesma branch, a regra 10 diz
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
