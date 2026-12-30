---
id: compromised-password-check
title: Recusar senha comum ou vazada
status: done
value: alto
effort: P
audience: confianca
area: [apps/api, apps/app, apps/web, packages/shared, packages/internationalization]
mode: ambos
depends_on: []
contends_on: ["apps/api/(shared)/validation/password.schema.ts", packages/shared/utils/helpers/passwordPolicy.ts]
feature: compromised-password-check
updated: 2026-12-30
---

# Recusar senha comum ou vazada

> **Resumo**
> - **O quê:** cadastro, redefinição e troca de senha recusam senhas comuns e senhas que já vazaram.
> - **Por quê:** quem tenta invadir contas começa por essas senhas, e hoje o core aceita "12345678".
> - **Status:** `done` · valor alto · esforço P · confianca
> - **Próximo passo:** abrir a PR; ver a [conferência da entrega](#conferência-da-entrega)

## Problema

A única regra de senha é o tamanho. "12345678" e "password" passam. Também passa a senha que a pessoa usa em outro site
e que já circula em listas de vazamento. O segundo fator é opcional, então para a maioria das contas a senha é a única
barreira. O prejuízo cai sobre a pessoa e sobre o fork, que responde pelo acesso indevido.

## O que já existe no repo

Conferido no código em 2026-12-24.

- `apps/api/(shared)/validation/password.schema.ts:10-13`: a senha nova só confere mínimo e máximo de caracteres.
- `apps/api/(shared)/validation/auth.schema.ts:31` e `:36`, `account.schema.ts:51` e `:59`, `user-admin.schema.ts:10`:
  os cinco pontos que definem senha (redefinição, cadastro, troca, definição e criação pelo admin) usam esse schema.
- `apps/api/(shared)/validation/password.schema.ts:20-33`: a senha curta já tem código próprio,
  `AUTH_PASSWORD_TOO_SHORT`, traduzido nos 3 idiomas. É o modelo para o código da senha recusada.
- `packages/shared/utils/helpers/passwordPolicy.ts:1-10`: a política é compartilhada entre a API e as telas, e separa
  a senha nova da antiga, que o login continua aceitando.
- `apps/api/app/(routes)/auth/password/reset/route.ts:23-33`: a validação da senha roda antes de o link ser consumido.
  Uma recusa nesse ponto preserva o link.
- `apps/app/app/[locale]/(unauthenticated)/reset-password/components/ResetPasswordForm.tsx:53-58`: o erro da API na
  redefinição aparece em toast, não no campo.
- `docs/PRE-PRODUCTION.md:1583-1611`: registra o limite conhecido: quem chama o Firebase direto, com a chave pública,
  não passa pela API.
- **Lacuna:** nenhuma lista de bloqueio nem consulta a vazamentos (`pwned` e `hibp`: 0 ocorrências em `apps/`,
  `packages/` e `scripts/`).

A spec de [`account-security-mfa`](../account-security-mfa/spec.md) deixou o tema fora por depender de
serviço externo. A lista das senhas mais comuns fica no próprio código e não depende de ninguém. A consulta a
vazamentos é gratuita e não pede chave.

## Evidência de mercado

Páginas lidas em 2026-12-23. Não foram relidas em 2026-12-24, porque a sessão que gravou esta spec não tinha acesso à
web. O item 6.2.4 do ASVS também está na nota
[`compliance-trust-baseline.md`](../../../specs/reference/research/compliance-trust-baseline.md), válida até 2027-08-21.

- [OWASP ASVS 5.0.0](https://raw.githubusercontent.com/OWASP/ASVS/v5.0.0/5.0/en/0x15-V6-Authentication.md): o item 6.2.4,
  de **nível 1**, pede comparação com ao menos as 3.000 senhas mais comuns. O 6.2.12, de nível 2, pede as vazadas.
- [NIST SP 800-63B-4](https://pages.nist.gov/800-63-4/sp800-63b.html), de 2025: a comparação com lista de bloqueio é
  obrigatória, e a recusa precisa dizer o motivo.
- [Pwned Passwords](https://haveibeenpwned.com/API/v3): recebe só os 5 primeiros caracteres do hash da senha.
- Provedores de autenticação: 3 de 3 lidos oferecem. [Clerk](https://clerk.com/docs/guides/secure/password-protection-and-rules)
  liga por padrão em apps novos, [Supabase](https://supabase.com/docs/guides/auth/password-security) só no plano Pro, e
  [Better Auth](https://better-auth.com/docs/plugins/have-i-been-pwned) por plugin.
- Prevalência em starters: não medida.

## Proposta — corte de MVP

- [x] Uma senha da lista das mais comuns é recusada nos cinco pontos que definem senha, sem chamada de rede.
- [x] Uma senha encontrada no Pwned Passwords é recusada. Se o serviço falhar ou demorar, o cadastro segue.
- [x] A consulta ao Pwned Passwords nasce ligada, e o fork pode desligá-la por variável. A lista local fica sempre ativa.
- [x] O campo mostra o motivo da recusa nos 3 idiomas, com código de erro próprio.
- [x] Na redefinição de senha, a recusa não invalida o link: a pessoa tenta outra senha na mesma tela.

### Fora do corte

- Conferir a senha no login ou forçar a troca das antigas: muda a experiência de quem já tem conta.
- Medidor de força e regras de composição: o ASVS desaconselha exigir tipos de caractere.
- Fechar o cadastro direto pelo Firebase: exige o Identity Platform e já está documentado.

## Impacto por camada

| Camada | Impacto |
|--------|---------|
| `packages/sdk` | nenhum |
| `apps/api` | checagem nas rotas que definem senha, com tempo máximo de espera |
| `apps/app` | erro no campo de senha |
| `apps/web` | erro no campo de senha do cadastro |
| `packages/*` | lista e política em `shared`, textos em `internationalization` |
| Infra/env | variável opcional para desligar a consulta externa |

## Riscos e trade-offs

- A consulta soma latência ao cadastro; precisa de um limite curto de espera.
- O serviço externo entra na lista de subprocessadores e nos documentos de privacidade, mesmo recebendo só parte do hash.
- Uma senha recusada sem explicação clara vira cadastro perdido.
- A lista tem milhares de entradas. Se as telas também a importarem, ela pesa no JavaScript da landing e do painel; a
  recusa que vale é a da API.
- O mínimo de 8 caracteres já barra as senhas comuns mais curtas. A lista precisa ser contada só entre as que passam
  por ele, senão cobre menos do que o número sugere.
- O teste E2E de cadastro (`apps/e2e/tests/signUp.spec.ts:30-31`) digita a senha das contas de exemplo no formulário e
  passa pela API. Se ela for recusada, o teste precisa de outra. O seed grava pelo Admin SDK e não é afetado. O teste
  também não pode depender do serviço externo.

## Sinais de pronto

- "12345678" é recusada no cadastro, na redefinição, na troca, na definição de senha e na criação pelo admin.
- Com o serviço externo fora do ar, uma senha fora da lista local ainda cria a conta.
- Com a consulta desligada pela variável, nenhuma chamada externa sai e a lista local continua recusando.
- Nenhum log contém a senha ou o hash completo.

## Perguntas em aberto

Nenhuma. A proposta perguntava se a consulta a vazamentos nasce ligada. O corte segue a recomendação dela: sim, com
variável para desligar. Se você preferir desligada por padrão, mude o terceiro item do corte na triagem.

## Conferência da entrega

Conferido em 2026-12-30, na branch `feat/compromised-password-check`. PR: pendente de merge.

| Item do corte | Evidência |
|---|---|
| Senha comum recusada nos cinco pontos, sem rede | `apps/api/(shared)/lib/compromised-password.ts:11-14`, chamada em `auth/sign-up/route.ts:67`, `auth/password/reset/route.ts:30`, `account/password/route.ts:44`, `account/password/set/route.ts:62` e `users/route.ts:66` |
| Senha vazada recusada; falha ou demora do serviço deixa passar | `apps/api/(shared)/lib/pwned-passwords.ts:31-77` |
| Consulta ligada por padrão, desligável por variável; lista sempre ativa | `apps/api/(shared)/lib/pwned-passwords.ts:11-13`, `apps/api/env.ts:40` |
| Motivo no campo, 3 idiomas, código próprio | `packages/shared/utils/helpers/passwordRefusal.ts:24-33`, `packages/internationalization/translations/packages/shared/utils.ts:146`, `:426` e `:708` |
| Recusa na redefinição preserva o link | `apps/api/app/(routes)/auth/password/reset/route.ts:30-41` |

- **`/test`:** 15 critérios aprovados, nenhum reprovado, 1 não verificado (primeira senha em conta só Google, no
  navegador). O `pnpm e2e` e o build de produção não rodaram. Detalhe no [relatório](test/report.md).
- **Deriva:** nenhuma.
- **Infra:** nenhuma variável obrigatória. Cada fork confirma os termos do Have I Been Pwned e preenche o item 14 de
  [`docs/SUBPROCESSORS.md`](../../SUBPROCESSORS.md).
