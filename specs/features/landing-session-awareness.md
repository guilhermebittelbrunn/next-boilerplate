---
id: landing-session-awareness
title: Landing que reconhece a sessão e caminho de volta ao site
status: proposed
value: médio
effort: M
audience: produto
area: [apps/web, apps/app, packages/internationalization]
mode: ambos
depends_on: [app-layout-single-domain]
contends_on: ["apps/web/app/[locale]/components/header/index.tsx", apps/app/shared/components/ui/ProfileDropdown.tsx]
feature: -
updated: 2026-12-17
---

# Landing que reconhece a sessão e caminho de volta ao site

> **Resumo**
> - **O quê:** quem está logado pode voltar à landing a qualquer momento, nos dois modos, e a landing mostra que a
>   pessoa está logada (avatar, nome e um botão para a área dela). Em `split` o painel abre o site original numa nova
>   aba; em `single` a área logada tem um "Voltar ao site" que leva à landing no mesmo domínio.
> - **Por quê:** hoje a landing é estática e não sabe da sessão: quem volta a ela parece deslogado e precisa entrar de
>   novo para chegar ao painel. E o painel não tem nenhum link para o site.
> - **Status:** `proposed` · valor médio · esforço M · produto
> - **Próximo passo:** aguardando triagem; depois `/analyze landing-session-awareness`. A dependência
>   (`app-layout-single-domain`) está no código da branch `feat/app-layout-single-domain` e chega a `main` com o merge
>   dela. Melhor depois de [`single-layout-top-navigation`](../../docs/features/single-layout-top-navigation/spec.md): o "Voltar ao site" do
>   `single` entra direto no cabeçalho que aquela spec cria.

## Problema

A landing é a vitrine do produto, e o usuário logado volta a ela para ver preços, novidades ou o contato. Hoje ele não
tem como chegar lá a partir do painel, e quando chega o cabeçalho oferece "Entrar" e "Criar conta", como se ele fosse um
visitante. Os botões levam ao painel, mas a pessoa não tem sinal nenhum de que continua logada. No modo `single`, em que
landing e área logada dividem o domínio, essa quebra fica ainda mais visível.

## O que já existe no repo

- `apps/web/app/[locale]/components/header/index.tsx:69-77`: o cabeçalho monta os itens fixos (início, preços,
  contato, documentação); os CTAs de entrar e criar conta são calculados em `:62-64` e desenhados em `:221-242` (no
  painel móvel, `:295-308`). Não lê sessão. Os links para o painel já passam por `ZoneLink`
  (`apps/web/shared/components/ZoneLink.tsx`), que no `single` troca o `next/link` por `<a>` nos caminhos da zona do
  app; o avatar e o botão novos seguem o mesmo componente.
- `apps/web/app/[locale]/clientLayout.tsx:28-31`: a sessão do Firebase só existe nos segmentos `sign-in` e `sign-up`, e
  o resto da landing sai sem ela, de propósito, pela performance medida no `pnpm lighthouse` (`docs/SETUP.md`, seção
  "Lighthouse da landing"). O `docs/AUTH-SSO.md` deixou de repetir essa regra quando a seção "Arranjo dos apps"
  (`:97-136`) entrou.
- `apps/web/app/api/auth/session` e `apps/app/app/api/auth/session`: rotas de sessão de cada app, as duas só com `POST`
  e `DELETE`. No `single`, `/api/auth/*` é reescrito para a zona do app (`APP_ZONE_PATH_PREFIXES`,
  `packages/next-config/app-layout.ts:59-62`), então uma checagem feita pela landing na própria origem chega à rota do
  app, com o cookie do domínio público.
- `apps/web/shared/lib/pricingCta.ts:63-74`: `resolvePanelHomeHref`, que já calcula o destino "ir para o painel":
  `/{locale}/dashboard` no `single` e `NEXT_PUBLIC_APP_URL/{locale}` no `split`.
- `apps/app/shared/components/ui/ProfileDropdown.tsx` e `Navbar.tsx`: menu do avatar e barra do painel, onde entram os
  links de volta ao site.
- **Lacuna:** a landing não sabe se há sessão, e o painel e o admin não têm link para o site.

## Evidência de mercado

- Aposta de produto, sem pesquisa de prevalência. O fluxo foi validado pelo usuário num protótipo em 2026-12-17.
- A restrição técnica vem do próprio repositório: a landing tem uma meta de performance medida e não pode passar a
  carregar o SDK do Firebase em toda página para descobrir a sessão.

## Proposta — corte de MVP

- [ ] Logado, o cabeçalho da landing mostra o avatar com o nome no lugar de "Entrar" e "Criar conta", e um botão para
      a área da pessoa: "Ir para o painel" em `split`, "Minha área" em `single`, e "Área admin" para o admin nos dois.
- [ ] O menu do avatar na landing oferece a área da pessoa, as configurações da conta e sair. Qualquer opção da área
      logada leva de volta à home logada.
- [ ] A landing descobre a sessão sem carregar o Firebase e sem deixar de ser estática: a checagem roda no navegador,
      depois da página pronta, e o cabeçalho de visitante aparece enquanto ela não responde.
- [ ] Em `split`, o painel comum e o admin têm "Ver o site" no fim do menu lateral e no menu do avatar, e o link abre
      a landing numa nova aba. Na landing, "Ir para o painel" volta para a aba do painel em vez de abrir outra.
- [ ] Em `single`, a área logada e o admin têm "Voltar ao site", que leva à landing na mesma aba.
- [ ] Sair a partir da landing encerra a sessão nos dois apps, como sair pelo painel já faz.
- [ ] Os textos novos estão no dicionário nos três idiomas.

### Fora do corte

- Conteúdo personalizado na landing (saudação, números da conta). A landing continua igual para todo mundo; só o
  cabeçalho muda.
- Mostrar a sessão em `split` quando a pessoa entrou só pelo painel e o host da landing ainda não tem cookie. Fica
  como pergunta em aberto, porque depende de como a SSO de hoje se comporta sem o Firebase carregado.

## Impacto por camada

| Camada | Impacto |
|--------|---------|
| `packages/sdk` | nenhum, se a checagem usar a rota de sessão do próprio app; se usar a API, um método novo |
| `apps/api` | nenhum ou uma leitura leve de sessão, conforme a decisão do `/analyze` |
| `apps/app` | "Ver o site" ou "Voltar ao site" no menu lateral, no admin e no menu do avatar |
| `apps/web` | cabeçalho com estado logado, carregado no cliente sem o Firebase |
| `packages/*` | `@repo/internationalization` com os textos novos |
| Infra/env | nenhuma |

## Riscos e trade-offs

- A checagem de sessão no navegador pode piorar o Lighthouse se carregar código demais ou mexer no layout quando
  responde. O cabeçalho precisa reservar o espaço do avatar para não deslocar a página.
- Em `split`, cada host tem o próprio cookie. A landing pode não saber da sessão de quem entrou só pelo painel.
- O cabeçalho deixa de ser idêntico para todos, então qualquer cache de CDN da página não pode incluir o estado logado.

## Sinais de pronto

- Logado, o usuário clica em "Ver o site" no painel (`split`), vê a landing numa nova aba com o avatar dele, e "Ir para
  o painel" volta para a aba anterior.
- Logado em `single`, o usuário clica em "Voltar ao site", vê a landing com os menus originais e o avatar, e "Minha
  área" o leva de volta à home logada.
- O `pnpm lighthouse` da landing não piora em relação à medição anterior.

## Perguntas em aberto

- Em `split`, de onde a landing tira a sessão de quem entrou só pelo painel? — **recomendação:** de uma leitura leve na
  API com o cookie do painel; o `/analyze` mede se a SSO atual já cobre o caso.
- O admin, ao voltar ao site enquanto atua como outro usuário, continua atuando? — **recomendação:** não. Sair da área
  logada encerra a impersonação, para o acesso não ficar aberto sem ninguém olhando.
