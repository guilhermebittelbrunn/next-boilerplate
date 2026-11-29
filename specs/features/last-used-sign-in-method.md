---
id: last-used-sign-in-method
title: Indicação do último método de login usado
status: proposed
value: baixo
effort: P
audience: produto
area: [apps/app, packages/auth, packages/internationalization]
mode: ambos
depends_on: []
contends_on: ["apps/app/app/[locale]/(unauthenticated)/sign-in/components/SignInForm.tsx", packages/auth/provider.tsx]
feature: -
updated: 2026-11-29
---

# Indicação do último método de login usado

> **Resumo**
> - **O quê:** a tela de login marca com "Usado da última vez" o método com que a pessoa entrou antes (senha, Google,
>   GitHub, Microsoft ou link por e-mail).
> - **Por quê:** com cinco formas de entrar, quem volta depois de semanas não lembra qual usou, tenta outra e cai em
>   erro de conta existente ou cria uma conta duplicada.
> - **Status:** `proposed` · valor baixo · esforço P · produto
> - **Próximo passo:** aguardando triagem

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

- Nota: [`reference/research/end-user-experience-gaps.md`](../reference/research/end-user-experience-gaps.md)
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
