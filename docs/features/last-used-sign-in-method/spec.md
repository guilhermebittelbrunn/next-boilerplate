---
id: last-used-sign-in-method
title: Indicação do último método de login usado
status: done
value: baixo
effort: P
audience: produto
area: [apps/app, packages/auth, packages/internationalization]
mode: ambos
depends_on: []
contends_on: ["apps/app/app/[locale]/(unauthenticated)/sign-in/components/SignInForm.tsx", packages/auth/provider.tsx]
feature: last-used-sign-in-method
updated: 2026-12-02
---

# Indicação do último método de login usado

> **Resumo**
> - **O quê:** a tela de login marca com "Usado da última vez" o método com que a pessoa entrou antes (senha, Google,
>   GitHub, Microsoft ou link por e-mail).
> - **Por quê:** com cinco formas de entrar, quem volta depois de semanas não lembra qual usou, tenta outra e cai em
>   erro de conta existente ou cria uma conta duplicada.
> - **Status:** `done` · valor baixo · esforço P · produto. Entregue na branch `fix/cycle-backlog-2026-12-02`, em `main` pela PR #89 (`179a234`); a
>   triagem foi resolvida por pedido direto do usuário em 2026-12-02, sem passar por `approved`.
> - **Próximo passo:** nenhum. O `/spec --sync` de 2026-12-17 confirmou o merge e o CI verde nos seis jobs.

## Problema

Desde `social-sign-in-providers` e `magic-link-sign-in`, o login oferece até cinco caminhos. A pessoa que entrou com
GitHub no primeiro dia e volta um mês depois pode tentar a senha, que não existe para ela, ou o Google com outro
e-mail, e criar uma segunda conta. O vínculo de métodos existe, mas só depois de entrar. O ganho é pequeno por pessoa
e aparece mais em produto de uso esporádico.

## O que já existe no repo

- `apps/app/app/[locale]/(unauthenticated)/sign-in/components/SignInForm.tsx:170-187`: botões de Google, GitHub e
  Microsoft e o link por e-mail, além do formulário de senha.
- `packages/auth/providers.ts:5`: a lista de provedores sociais.
- `SignInForm.tsx:64`: o login já classifica o método para o evento de analytics (`analyticsMethodOf`), então o dado
  "qual método" já é calculado no cliente.
- **Lacuna:** nada guarda nem mostra o método da última entrada.

## Evidência de mercado

- Nota: [`reference/research/end-user-experience-gaps.md`](../../../specs/reference/research/end-user-experience-gaps.md)
- Prevalência: 0 de 4 starters lidos; 2 de 2 provedores de autenticação de referência. O Clerk põe o selo no
  componente de login, ligado por padrão em aplicação nova desde 2025-09-12, e o restringe ao login. O Better Auth tem
  o plugin `last-login-method`, que guarda o método em cookie por padrão.
- Fontes: <https://clerk.com/changelog/2025-09-12-last-used-sign-in> ·
  <https://www.better-auth.com/docs/plugins/last-login-method>

Recurso pequeno, que os provedores adotaram recentemente; o `value` fica baixo por isso.

## Proposta — corte de MVP

- [ ] Depois de entrar por qualquer método, o navegador guarda qual foi.
- [ ] Na volta à tela de login, o método guardado aparece com um selo "Usado da última vez", nos três idiomas e com
      texto acessível.
- [ ] O selo aparece só no login, não no cadastro.
- [ ] Sair da conta não apaga a indicação; limpar os dados do navegador apaga.

### Fora do corte

- Guardar o método no perfil, no servidor: o cookie basta e evita dado novo no banco.
- Reordenar os botões para pôr o último primeiro.

## Impacto por camada

| Camada | Impacto |
|--------|---------|
| `packages/sdk` | nenhum |
| `apps/api` | nenhum |
| `apps/app` | selo na tela de login |
| `apps/web` | o mesmo selo, se a landing tiver formulário de login próprio (o `/analyze` confere) |
| `packages/*` | `@repo/auth` grava o método ao concluir a entrada; i18n do selo |
| Infra/env | nenhum |

## Riscos e trade-offs

- Cookie ou armazenamento local é dado no navegador: entra no inventário de cookies da política (`cookie-consent`)
  como estritamente necessário ou funcional. O `/analyze` classifica.
- Em computador compartilhado, o selo revela o método de quem entrou antes. O Clerk aceita esse risco por padrão; o
  e-mail não aparece, só o método.

## Sinais de pronto

- Entrar com GitHub, sair e voltar ao login: o botão do GitHub tem o selo.
- Abrir o cadastro: nenhum selo.
- Leitor de tela lê o selo junto do nome do botão.

## Perguntas em aberto

- Cookie ou `localStorage`? — **recomendação:** cookie de primeira parte sem dado pessoal, para a landing e a app
  lerem o mesmo valor; o `/analyze` confirma o domínio.

## Conferência da entrega

Conferida em 2026-12-02 no working tree da branch `fix/cycle-backlog-2026-12-02`, depois do `/test` com `test = done`.
A triagem foi resolvida por pedido direto do usuário nesta data, sem passar por `approved` (mesmo caminho de
`international-billing`). PR: #89, mergeada em 2026-12-02 como `179a234`, CI verde nos seis jobs no SHA de merge
(`gh run 46949431468`).

| item do corte | situação | evidência |
|---------------|----------|-----------|
| Depois de entrar por qualquer método, o navegador guarda qual foi | implementado | cookie `bp:last-sign-in-method` em `packages/auth/last-sign-in-method.ts:7`, gravado por `rememberLastSignInMethod` (`:28-34`, validade de preferência, 180 dias); senha, Google e link por e-mail gravam no `AuthProvider` ao aceitar o primeiro fator (`packages/auth/provider.tsx:512-516`, `:533`, `:540`, `:545`); GitHub e Microsoft da app gravam em `apps/app/shared/lib/socialSignInApi.ts:46` |
| Na volta ao login, o método guardado tem o selo "Usado da última vez", nos três idiomas e com texto acessível | implementado | a página lê e valida o cookie no servidor (`apps/app/app/[locale]/(unauthenticated)/sign-in/page.tsx:29-35`, `apps/web/app/[locale]/sign-in/page.tsx:23-27`, `parseLastSignInMethod` em `last-sign-in-method.ts:23-26`); selo na app em `SignInForm.tsx:170-171` (senha), `:187` com `SocialSignInButtons.tsx:56` (sociais) e `SignInForm.tsx:202-203` (link); na landing em `sign-in-form-client.tsx:129-130` (senha) e `:167-168` (Google); o selo fica dentro do botão, então entra no nome acessível; texto em `packages/internationalization/translations/packages/auth/index.ts:3`, `:51` e `:99` |
| O selo aparece só no login, não no cadastro | implementado | o cadastro da app usa `SocialSignInButtons` sem `lastUsed` (`apps/app/app/[locale]/(unauthenticated)/sign-up/components/SignUpFormClient.tsx:186-192`); o cadastro da landing não lê o cookie |
| Sair não apaga a indicação; limpar os dados do navegador apaga | implementado | o `signOut` do provider só limpa a sessão e o cache (`packages/auth/provider.tsx:547-557`) e não toca no cookie; sem o cookie, `parseLastSignInMethod` devolve `null` e nenhum selo aparece |

**Placar do `/test`:** 15 de 15 critérios aprovados no build de produção (3 idiomas, claro e escuro, 320 a 1280 px;
senha, link por e-mail, GitHub e Google pelo emulador). Não verificado: login social com provedor real (sem credencial)
e segundo fator só em teste unitário. `pnpm test` 15 de 15 e, na segunda rodada, `pnpm e2e` 45 de 45. Detalhe em
[`test/report.md`](test/report.md).

**Deriva:** nenhuma que mude o corte. Duas notas, ambas da spec, não da implementação:

- a spec previa a gravação só no `@repo/auth`; o login social de GitHub e Microsoft da app não passa pelo provider, então
  grava em `apps/app/shared/lib/socialSignInApi.ts:46`, pelo mesmo helper do pacote;
- a landing só oferece senha e Google, e o selo dela cobre esses dois. O cookie é de primeira parte e vale nas duas
  apps, como a pergunta em aberto recomendava.

**Inventário de cookies:** o cookie entrou como preferência, sem dado pessoal, em `docs/PRE-PRODUCTION.md:604` e no
texto da política de cookies da landing nos três idiomas
(`packages/internationalization/translations/apps/web/pages/legal/index.ts:53`, `:113`, `:173`).

**Pendências de infra:** nenhuma. Sem variável, índice, regra nem backfill.

**Achados fora do corte** (anteriores à feature, viraram tarefas diretas no `BACKLOG.md`):

- em 320 px, espanhol, o rótulo "Recibir un enlace de acceso por correo" sai do botão e do cartão na app, e "Continuar
  con Microsoft" encosta na borda do botão; o botão é `whitespace-nowrap`
  (`packages/design-system/components/ui/button.tsx:8`);
- em 320 px, espanhol, o botão "Registrarse" do cabeçalho da landing encosta no ícone do menu
  (`apps/web/app/[locale]/components/header/index.tsx:249-256` e `:263-283`).

**Branch:** `fix/cycle-backlog-2026-12-02`.
