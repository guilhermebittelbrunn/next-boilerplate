---
id: legal-acceptance-record
title: Registro do aceite dos termos, com nova confirmação quando o texto muda
status: proposed
value: alto
effort: M
audience: confianca
area: [packages/sdk, packages/next-config, apps/api, apps/app, apps/web, packages/internationalization]
mode: ambos
depends_on: []
contends_on: ["apps/api/app/(routes)/auth/sign-up/route.ts", "apps/api/(shared)/lib/user-merge.ts", "apps/api/app/(guards)/common-panel.ts", packages/sdk/src/types/user/user.ts, packages/next-config/app-layout.ts]
feature: "-"
updated: 2027-01-01
---

# Registro do aceite dos termos, com nova confirmação quando o texto muda

> **Resumo**
> - **O quê:** o produto guarda qual versão dos termos e da política cada pessoa aceitou e quando, e pede nova
>   confirmação quando o fork publica uma versão que exige isso.
> - **Por quê:** numa contestação, o fork não consegue mostrar que a pessoa aceitou as regras, nem quais regras eram.
> - **Status:** `proposed` · valor alto · esforço M · confianca
> - **Próximo passo:** aguardando triagem

## Problema

O fork vende assinatura, créditos e compra avulsa, com regra de desistência e reembolso escrita nos termos. Se um cliente
disser que nunca concordou com aquilo, não há registro para consultar. Quem se cadastra pela app nem vê a frase de
aceite, que só existe na landing. E quando o fork muda os termos, os usuários antigos não ficam sabendo.

## O que já existe no repo

Onde a pessoa lê sobre os termos:

- `apps/web/app/[locale]/sign-up/components/sign-up-form-client.tsx:206-222`: frase "Ao criar a conta, você concorda com
  os termos", com links. O cadastro da app (`SignUpFormClient.tsx`), o convite de usuário
  (`UserInvitationAcceptance.tsx`) e as telas de login com botão social não têm nada parecido.
- `apps/app/shared/lib/privacyPolicyUrl.ts:9`: a app já monta o link da política nos dois modos de domínio. Falta o
  equivalente para os termos.

Onde a conta nasce. São três caminhos, e só o primeiro é compartilhado:

- `apps/api/(shared)/lib/user-merge.ts:111-147` (`createDefaultUserProfile`): cadastro por senha
  (`auth/sign-up/route.ts:99`) e primeiro login social (`auth/sign-in/provider/route.ts:67`). `GET /auth/me` também cria
  o perfil que faltar, sem que a pessoa tenha passado por uma tela de cadastro.
- `apps/api/(shared)/lib/accept-user-invitation.ts:91`: quem aceita o convite do admin e define a própria senha.
- `apps/api/app/(routes)/users/route.ts:108`: conta criada pelo admin, com senha definida por ele.

Peças reaproveitáveis:

- `packages/next-config/legal-details.ts:83-84`: datas de atualização da política e dos termos, lidas de variável. Só a
  landing as declara (`apps/web/.env.example:88-89`), e o `env:doctor` as trata como exclusivas dela
  (`scripts/env-doctor/rules.mjs:213-220`).
- `apps/api/(shared)/lib/waitlist.ts:8`: a lista de espera já grava a versão do texto aceito.
- `apps/api/app/(guards)/common-panel.ts:93-109`: a API recusa com código próprio quem não confirmou o e-mail.
  `requireAccountDataRightsApi`, no mesmo arquivo, mantém a exportação e a exclusão abertas para essa pessoa.
- `apps/app/app/[locale]/(authenticated)/(common)/layout.tsx:66-77`: o painel já desvia para a confirmação de e-mail e
  depois para o onboarding. A tela de confirmação de e-mail já traz os botões de baixar os dados e excluir a conta
  (`ConfirmEmailDataRights.tsx`).
- `apps/api/(shared)/lib/impersonation-read-only.ts`: a API recusa qualquer escrita do admin que personifica alguém.
- `apps/api/(shared)/lib/account-export.ts`: o arquivo que a pessoa baixa com os próprios dados.
- `UserAccountSection.tsx`, em `admin/users/[id]`: a ficha do usuário no admin.

**Lacuna:** nenhum registro de aceite, nenhuma versão visível para a API e nenhum pedido de nova confirmação.

## Evidência de mercado

- Clerk: aceite obrigatório é uma opção, vale também para OAuth e SSO, e o usuário ganha `legalAcceptedAt`. A
  documentação não fala em versão do documento nem em novo aceite.
- Makerkit: caixa de termos no cadastro, ligada por variável.
- Stripe Checkout: com o aceite exigido, a sessão grava `consent.terms_of_service` como `accepted`.
- A nova confirmação por versão é proposta desta spec. Nenhuma das três fontes a documenta.
- O tema foi descartado em 2026-09-26 como "não medido" (`specs/reference/AUDIT.md:4430`). Reabre com esta medição, e
  porque o core passou a vender com prazo de desistência e a ter data de atualização dos documentos.
- Três produtos consultados não medem prevalência entre starters.
- Fontes, lidas em 2027-01-01: <https://clerk.com/docs/guides/secure/legal-compliance> ·
  <https://clerk.com/docs/reference/backend/types/backend-user> ·
  <https://makerkit.dev/docs/next-supabase-turbo/configuration/authentication-configuration> ·
  <https://docs.stripe.com/payments/checkout/custom-components.md?ui=full-page>. A leitura de Clerk e Makerkit é da
  descoberta que originou a spec; ao escrevê-la, só a página da Stripe foi reconferida.

## Proposta: corte de MVP

- [ ] Toda tela em que a pessoa cria a própria conta mostra a frase da landing, com links para os dois documentos:
      cadastro da app, aceite do convite de usuário e telas de login com botão social, na app e na landing.
- [ ] A conta criada por uma dessas telas guarda a versão dos termos e da política em vigor e a data do aceite. Vale para
      senha, provedor social e convite.
- [ ] Conta criada sem passar por elas (pelo admin, por exemplo) fica "sem registro", sem aceite presumido.
- [ ] Quando o fork publica uma versão nova dos termos e marca que ela exige confirmação, a pessoa vê uma tela com os
      links e o botão de concordar na próxima entrada no painel, antes de continuar. Conta sem registro também passa por
      ela.
- [ ] Nessa tela a pessoa ainda consegue sair, baixar os dados e excluir a conta.
- [ ] Um aceite novo não apaga o anterior: dá para saber qual versão valia na data de uma compra.
- [ ] O aceite aparece na ficha do usuário no admin e no arquivo de dados que a pessoa baixa.
- [ ] Sem versão configurada, a frase aparece, mas nada é gravado e nenhuma confirmação é pedida.

### Fora do corte

- Guardar o texto integral de cada versão: o histórico do Git já tem isso.
- Avisar por e-mail que os termos mudaram: próxima iteração.
- Caixa de seleção no lugar da frase: fica com o fork cujo jurídico exigir.
- Pedir confirmação aos administradores: a tela vale para o painel comum, onde estão os clientes.
- Guardar o aceite depois que a pessoa exclui a conta. Hoje a exclusão apaga o perfil e as compras, e manter o aceite
  seria uma decisão de retenção do jurídico de cada fork.
- Consentimento para marketing e cookies, que tem outra regra e já tem fluxo próprio.

## Impacto por camada

| Camada | Impacto |
|--------|---------|
| `packages/sdk` | registro de aceite no perfil, situação do aceite na sessão e ação de confirmar a versão atual |
| `apps/api` | gravação nos dois caminhos em que a própria pessoa cria a conta, rota de confirmação e recusa com código próprio enquanto falta confirmar |
| `apps/app` | frase no cadastro, no convite e no login social; tela de nova confirmação; linha na ficha do usuário |
| `apps/web` | a frase do cadastro continua e chega ao login social; a versão passa a vir da mesma configuração que a API lê |
| `packages/*` | textos e código de erro nos três idiomas; leitura da versão em `next-config` |
| Infra/env | as duas datas passam a valer também na API, mais a marca de "exige confirmação"; `env:doctor`, `vercel:provision`, `docs/FORKING.md` e `docs/ROPA.md` acompanham |

## Riscos e trade-offs

- Aceite de termos é prova contratual. A política de privacidade é dever de informação, não consentimento. O texto da
  tela precisa separar os dois, e a redação final é do jurídico de cada fork. Por isso só a mudança dos termos dispara a
  nova confirmação; a versão da política é gravada como a que estava em vigor.
- Conta antiga não tem registro. Gravar um aceite retroativo seria inventar prova: ela aparece como "sem registro" até
  confirmar uma versão.
- A landing mostra a data e a API a grava. Se as duas variáveis divergirem, o registro aponta para uma versão que a
  pessoa não leu. O `env:doctor` deve conferir se batem. A app pode receber a situação pronta da API, como já faz com a
  confirmação de e-mail, e dispensar cópia própria das datas.
- Uma marca de liga e desliga perde informação: se o fork exige confirmação na versão 2 e a desliga ao corrigir um erro
  de digitação na versão 3, quem ainda não tinha confirmado a 2 nunca mais é cobrado. Recomendação para o `/analyze`: a
  marca guarda a data da última versão que exige confirmação, e a pessoa confirma quando o aceite dela é mais antigo.
- Data inválida hoje é ignorada em silêncio (`legal-details.ts:35-46`). Com o registro dependendo dela, a API precisa
  avisar na subida, como `apps/api/instrumentation.ts` já faz com outras configurações.
- A recusa na API vale para todo o painel comum, incluindo o portal de cobrança e a desistência de compra. Quem não
  concorda com os termos novos só encerraria a assinatura excluindo a conta. O `/analyze` deve avaliar manter essas duas
  ações abertas, como já acontece com a exportação.
- No login social, outra requisição pode criar o perfil antes da chamada que traz os dados do cadastro. A origem do
  cadastro já trata esse caso (`user-merge.ts:49-73`), e o aceite precisa do mesmo cuidado.
- O admin que personifica alguém não pode aceitar por essa pessoa. A trava de somente leitura já recusa a escrita; a
  tela também não pode prender o admin.
- A spec `signup-access-mode`, em outra branch, mexe em `auth/sign-up/route.ts` e em `user-merge.ts`. Evite rodar as duas
  juntas.

## Sinais de pronto

- Uma conta criada pela app, uma pela landing, uma pelo Google e uma por convite mostram a mesma versão aceita na ficha
  do admin.
- Uma conta criada pelo admin aparece como "sem registro".
- Ao trocar a data dos termos com a marca ligada, a pessoa confirma uma vez e não vê mais a tela. O aceite anterior
  continua no arquivo de dados dela.
- Ao trocar a data sem a marca, ninguém é interrompido, e quem se cadastra depois fica com a versão nova.
- Quem recusa consegue sair, baixar os dados e excluir a conta.
- Sem as variáveis, o painel abre sem pedir nada e nenhuma conta ganha registro.

## Perguntas em aberto

Nenhuma. As duas da proposta seguem a recomendação aceita junto com ela:

- Frase junto do botão, como a landing já faz, e não caixa de seleção.
- Mudança de data não pede nova confirmação por si só. Pede quando o fork marca, para uma correção de digitação não
  parar todos os usuários.
