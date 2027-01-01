---
id: auth-email-send-cap
title: Teto de e-mails de acesso por conta
status: done
value: alto
effort: M
audience: confianca
area: [apps/api, packages/internationalization]
mode: ambos
depends_on: []
contends_on: ["apps/api/(shared)/lib/auth-action-links.ts", "apps/api/(shared)/lib/account-erasure.ts"]
feature: auth-email-send-cap
updated: 2026-12-29
---

# Teto de e-mails de acesso por conta

> **Resumo**
> - **O quê:** redefinição de senha, login por link e confirmação de endereço por link ganham intervalo e teto de envios
>   por conta.
> - **Por quê:** hoje qualquer visitante pode encher a caixa de entrada de outra pessoa usando o produto.
> - **Status:** `done` · valor alto · esforço M · confianca
> - **Próximo passo:** entregue; ver "Conferência da entrega"

## Problema

O pedido de redefinição de senha é público e aceita qualquer endereço. Um script pode repeti-lo contra o e-mail de quem
tem conta, e o produto envia uma mensagem a cada chamada. A vítima recebe a inundação, o domínio do fork perde reputação
de envio e a conta da Resend paga por isso. Se esses pedidos também gastarem a cota diária do Firebase, o que falta
confirmar, um ataque a uma conta impediria todas as outras de redefinir a senha.

O limite de taxa atual não resolve: ele depende da chave do Arcjet e conta por IP, não por destinatário.

## O que já existe no repo

- `apps/api/app/(routes)/auth/password/reset-request/route.ts:52-77`: rota pública, sem intervalo nem teto. O envio
  acontece depois da resposta (`:22-50`), para o tempo não revelar quem tem conta.
- `apps/api/app/(routes)/auth/sign-in/email-link/request/route.ts:45-80`: o login por link, quando ligado, tem a mesma
  ausência e o mesmo envio posterior (`:21-43`).
- `apps/api/app/(routes)/auth/email-verification/send/route.ts:14-83`: reenvio da confirmação por link, autenticado,
  também sem teto. Nenhuma tela da app ou da landing chama essa rota desde que o cadastro passou a usar código. Ela
  segue exposta na API e no SDK (`packages/sdk/src/actions/auth/action.ts:231`).
- `apps/api/(shared)/lib/email-verification-code.ts:15-17` e `:139-207`: o código de confirmação do cadastro já tem
  intervalo de 60 segundos, 5 envios por hora e 20 em 24 horas, decididos em transação no Firestore
  (`apps/api/(shared)/repositories/email-verification-code.repository.ts:75-120`). É o padrão a repetir.
- `apps/api/app/(routes)/auth/email-verification/code/route.ts:86-96`: a resposta de limite com o tempo de espera, também
  reaproveitável.
- `packages/security/index.ts:101-104`: sem `ARCJET_KEY`, tudo é permitido. Com ela, `:17` limita a 20 por minuto por IP.
- `docs/PRE-PRODUCTION.md`, §8: já avisa que, sem a chave, a redefinição e o reenvio viram "gerador gratuito de e-mail em
  nome do fork".
- **Lacuna:** nenhum contador por conta nos três envios por link.

## Evidência de mercado

Consultada em 2026-12-23, na descoberta que originou esta spec. As páginas não foram reabertas em 2026-12-24, porque a
sessão não tinha acesso à web. Não há nota em `reference/research/`.

- [OWASP, Forgot Password](https://cheatsheetseries.owasp.org/cheatsheets/Forgot_Password_Cheat_Sheet.html): recomenda
  limite por conta contra a inundação da caixa, sem bloquear a conta.
- [Limites do Firebase Auth](https://firebase.google.com/docs/auth/limits): 1.500 links de redefinição por dia no plano
  Spark e 100.000 no Blaze.
- Prevalência em starters: não medida.

**Não confirmado:** se a cota do Firebase vale para links gerados pelo Admin SDK, como o core faz.

**Estimativa, não medição:** com o Arcjet ligado, um único IP a 20 pedidos por minuto chegaria a 28.800 e-mails por dia
para a mesma caixa.

## Proposta — corte de MVP

- [x] Cada tipo de envio (redefinição, login por link, confirmação por link) tem contador próprio por conta, com
      intervalo de 60 segundos, teto de 5 por hora e de 20 em 24 horas.
- [x] O teto funciona sem `ARCJET_KEY`, e pedidos simultâneos não passam dele.
- [x] Nas rotas públicas, a resposta é a mesma com ou sem envio, para não revelar quem tem conta.
- [x] No reenvio autenticado, a API recusa o pedido acima do limite com um código de erro traduzido nos três idiomas e o
      tempo de espera.
- [x] Todo corte gera uma linha de log com o tipo de envio, sem o endereço.
- [x] O contador não guarda o endereço em claro e é apagado com a conta, na exclusão pela própria pessoa e pelo admin.

### Fora do corte

- Tela nova para o reenvio por link: nenhuma tela usa essa rota hoje. O código de erro fica pronto para o fork que a usar.
- Remover a rota de reenvio sem chamador: decisão separada, já registrada no
  [`AUDIT.md`](../../../specs/reference/AUDIT.md).
- Troca de e-mail (`POST /account/email`): também envia sem teto por conta, mas exige sessão e a senha atual, então um
  visitante não consegue abusar dela.
- Limite por IP sem Arcjet, formulário de contato e cadastro: outra superfície, com outra chave de contagem.
- Rotas `/api/*` da landing: já há uma decisão pendente sobre elas no backlog.
- Captcha: tema removido do backlog por decisão do usuário.

## Impacto por camada

| Camada | Impacto |
|--------|---------|
| `packages/sdk` | nenhum |
| `apps/api` | contador por conta e tipo de envio; as três rotas passam por ele; a exclusão de conta apaga os contadores |
| `apps/app` | nenhum: a redefinição e o login por link mantêm a mesma tela, e o reenvio por link não tem tela |
| `apps/web` | N/A |
| `packages/*` | texto do erro do reenvio nos 3 idiomas |
| Infra/env | coleção nova no Firestore, já fechada pela negação padrão (`firestore.rules`); nenhuma variável nova |
| Documentação | `docs/ROPA.md`, `docs/SECURITY.md` e o §8 do `docs/PRE-PRODUCTION.md` passam a descrever o teto |

## Riscos e trade-offs

- Um terceiro pode gastar o teto da vítima e atrasar uma redefinição legítima. No teto por hora, a espera é de até uma
  hora. No diário, 20 pedidos em pouco mais de três horas bastam para deixar a pessoa sem link novo pelo resto das 24 horas.
  O código do cadastro não tem esse risco, porque exige sessão.
- O último link recebido ajuda a vítima só enquanto não expira. A validade dele e o efeito de um pedido novo sobre os
  links anteriores não foram medidos. O `/analyze` precisa conferir os dois antes de contar com essa saída.
- Se a resposta demorar mais quando há envio, ela revela quem tem conta. A contagem precisa ficar depois da resposta,
  como o envio de hoje.
- Contador criado para endereço sem conta deixaria um script encher a coleção. Só conta existente ganha contador.
- Cada pedido para uma conta existente passa a custar uma transação no Firestore, inclusive os recusados.

## Sinais de pronto

- Pedidos repetidos para a mesma conta param de gerar e-mail depois do teto, sem `ARCJET_KEY`.
- A resposta pública não muda entre conta existente, inexistente e acima do teto.
- Atingir o teto de redefinição não impede o login por link, e vice-versa.
- O reenvio autenticado acima do teto informa em quanto tempo a pessoa pode tentar de novo.
- Excluir a conta remove os contadores dela.

## Perguntas em aberto

Nenhuma. Os limites seguem a recomendação da proposta aceita: os mesmos do código de confirmação, com contador separado
por tipo de envio. Quem triar a spec pode trocar o teto diário da redefinição, pelo risco descrito acima.

## Conferência da entrega

Conferida em 2026-12-29 na branch `feat/auth-email-send-cap`. PR: pendente de merge.

| Item do corte | Evidência |
|---|---|
| Contador por conta e tipo, 60 s, 5 por hora, 20 em 24 horas | `apps/api/(shared)/repositories/auth-email-send.repository.ts:22-26` |
| Funciona sem `ARCJET_KEY` e aguenta pedidos simultâneos | reserva em transação, `auth-email-send.repository.ts:59-81`, chamada em `apps/api/(shared)/lib/auth-action-email.ts:62` |
| Resposta pública igual com ou sem envio | envio dentro do `after()`: `apps/api/app/(routes)/auth/password/reset-request/route.ts:26-36` e `apps/api/app/(routes)/auth/sign-in/email-link/request/route.ts:26-33` |
| Reenvio recusado com código traduzido e tempo de espera | `apps/api/app/(routes)/auth/email-verification/send/route.ts:65-66`; `packages/internationalization/translations/packages/shared/utils.ts:199`, `:474`, `:764` |
| Linha de log sem o endereço | `apps/api/(shared)/lib/auth-action-email.ts:67-73` |
| Contador sem endereço em claro, apagado com a conta | `auth-email-send.repository.ts:101-105`; `apps/api/(shared)/lib/account-erasure.ts:292`; `apps/api/app/(routes)/users/[id]/route.ts:263` |

**`/test`:** 16 critérios aprovados, nenhum reprovado, 1 não verificado (validade dos links, efeito de um pedido novo e
cota do Firebase para o Admin SDK). Detalhe em [`test/report.md`](test/report.md).

**Deriva:** nenhuma no corte. Em pedidos simultâneos, o `Retry-After` chega a 61 s.

**Infra:** nenhuma variável, índice ou regra nova. Falta medir num projeto Firebase real o que ficou sem verificar
([`PRE-PRODUCTION.md`](../../PRE-PRODUCTION.md), §8).
