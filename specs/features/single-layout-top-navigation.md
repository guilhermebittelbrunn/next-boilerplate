---
id: single-layout-top-navigation
title: Área logada com cabeçalho de site no modo single
status: proposed
value: médio
effort: M
audience: produto
area: [apps/app, packages/internationalization]
mode: ambos
depends_on: [app-layout-single-domain]
contends_on: ["apps/app/app/[locale]/(authenticated)/(common)/layout.tsx", apps/app/shared/components/ui/Navbar.tsx]
feature: -
updated: 2026-12-17
---

# Área logada com cabeçalho de site no modo single

> **Resumo**
> - **O quê:** no modo `single`, a área logada do usuário comum troca a barra lateral por um cabeçalho no estilo da
>   landing, com Início, os CRUDs e Configurações. O admin continua com o menu lateral no `/admin` e ganha no cabeçalho
>   os mesmos seletores de Ambiente e "Atuando como" que já usa no painel.
> - **Por quê:** num produto pequeno, a área logada precisa parecer continuação do site, não um painel administrativo
>   separado. Os itens de navegação e os seletores já existem; falta outra forma de apresentá-los.
> - **Status:** `proposed` · valor médio · esforço M · produto
> - **Próximo passo:** aguardando triagem; depois `/analyze single-layout-top-navigation`

## Problema

Com um domínio só, quem sai da landing e entra na área logada cai num painel com barra lateral, ícones e cara de
back-office, para usar duas telas. A troca visual é maior do que o produto pede. O usuário comum precisa ver os
cadastros dele e, principalmente, as configurações da conta, com a mesma moldura do site.

## O que já existe no repo

- `apps/app/app/[locale]/(authenticated)/(common)/layout.tsx:72-78`: o layout comum monta `SidebarProvider`,
  `SidebarCommon` e `Navbar`.
- `apps/app/app/[locale]/(authenticated)/(common)/routes.tsx`: `useCommonNavRoutes()` já lista Entidades,
  Playground, Organização (atrás de `isOrganizationMembersEnabled()`) e Configurações, com as abas de conta e a de assinatura atrás
  de `isSubscriptionMode()`. O cabeçalho usa a mesma lista.
- `apps/app/shared/components/ui/Navbar.tsx:28` e `PanelNavbarControls.tsx:42-62`: os seletores de Ambiente
  (Administração / Painel do usuário) e "Atuando como" da impersonação.
- `apps/app/shared/components/ui/ProfileDropdown.tsx`, `NotificationsBell`, `LanguageSwitcher.tsx`: peças do topo que
  o cabeçalho reaproveita.
- `docs/AUTH-PANEL.md` §5: regras da impersonação (alvo obrigatório, somente leitura, voltar ao admin limpa o alvo).
  Nada muda nelas.
- **Lacuna:** não há variante de layout sem barra lateral para a área comum.

## Evidência de mercado

- Aposta de produto, sem pesquisa de prevalência. O formato foi validado pelo usuário num protótipo em 2026-12-17,
  com o pedido explícito de que a troca de pessoa no suporte siga o seletor de contexto que já existe no painel.

## Proposta — corte de MVP

- [ ] Em `single`, a área comum mostra um cabeçalho com logo, Início, os itens de `useCommonNavRoutes()` e
      Configurações, além de notificações, idioma e o menu do avatar. Não há barra lateral.
- [ ] As abas de Configurações (perfil, segurança, preferências, privacidade e, com cobrança ligada, assinatura)
      continuam as mesmas telas de hoje.
- [ ] Organização aparece no cabeçalho só quando o recurso está ligado, como acontece na barra lateral hoje.
- [ ] Em `single`, o admin vê no cabeçalho da área do usuário o seletor de Ambiente (Administração / Área do usuário)
      e, ao entrar na área do usuário, o "Atuando como" para trocar de pessoa. O comportamento é o de
      `PanelNavbarControls` hoje, inclusive o somente leitura e o aviso nas telas com ação.
- [ ] O `/admin` mantém o menu lateral nos dois modos.
- [ ] Em `split`, nada muda.
- [ ] A navegação do cabeçalho funciona no celular (menu recolhido), em tema claro e escuro e nos três idiomas.

### Fora do corte

- Trocar a barra lateral também em `split`. Se um fork quiser, vira outra flag.
- O link "Voltar ao site": é [`landing-session-awareness`](landing-session-awareness.md).

## Impacto por camada

| Camada | Impacto |
|--------|---------|
| `packages/sdk` | nenhum |
| `apps/api` | nenhum |
| `apps/app` | variante de layout da área comum em `single`, reaproveitando rotas, menu do avatar e seletores |
| `apps/web` | nenhum |
| `packages/*` | `@repo/internationalization` só se surgir rótulo novo (por exemplo "Área do usuário" no seletor) |
| Infra/env | nenhuma |

## Riscos e trade-offs

- Um fork com muitos CRUDs estoura o cabeçalho. O menu precisa recolher itens excedentes, ou o fork deve preferir
  `split`. A spec do kickoff ([`kickoff-app-layout-decision`](kickoff-app-layout-decision.md)) recomenda o modo a partir
  do número de telas.
- Duas formas de layout para a mesma área dobram o que o QA percorre em toda tela nova da área comum.

## Sinais de pronto

- Em `single`, o usuário comum navega entre Início, Entidades e Configurações pelo cabeçalho, sem barra lateral, no
  desktop e no celular.
- Em `single`, o admin troca o Ambiente para Área do usuário, escolhe outra pessoa em "Atuando como", vê os dados dela
  em somente leitura e volta para Administração pelo mesmo seletor.
- Em `split`, as telas do painel continuam iguais.

## Perguntas em aberto

- O rótulo do seletor em `single` é "Área do usuário" ou mantém "Painel do usuário"? — **recomendação:** "Área do
  usuário", porque em `single` não existe painel visível para o usuário comum.
