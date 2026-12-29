---
id: admin-user-overview
title: Ficha do usuário no painel do admin
status: in-progress
value: alto
effort: M
audience: produto
area: [apps/api, apps/app, packages/sdk, packages/internationalization]
mode: ambos
depends_on: []
contends_on: ["apps/app/app/[locale]/(authenticated)/(admin)/admin/(pages)/users/(pages)/(home)/UsersListClient.tsx", "apps/app/app/[locale]/(authenticated)/(admin)/admin/(pages)/audit/(pages)/(home)/AuditListClient.tsx", packages/sdk/src/actions/user/user/action.ts]
feature: admin-user-overview
updated: 2026-12-29
---

# Ficha do usuário no painel do admin

> **Resumo**
> - **O quê:** uma tela que reúne o que o suporte precisa saber sobre uma pessoa.
> - **Por quê:** hoje o admin junta listagem, trilha de auditoria e Dashboard da Stripe para responder um chamado.
> - **Status:** `in-progress` · valor alto · esforço M · produto
> - **Próximo passo:** `/develop`

## Problema

Alguém escreve "paguei e não liberou". Para responder, o admin procura a pessoa na lista, abre a Stripe para achar o
cliente, abre a trilha de auditoria e filtra por ela. A tela de edição só tem e-mail, nome e tipo. A API já tem quase
todos esses dados; falta um lugar que os mostre juntos.

"Ver conta" ajuda em parte, porque mostra o que a pessoa vê. Não mostra o cliente na Stripe nem os eventos recentes, e
cada uso fica registrado como acesso à conta de alguém.

## O que já existe no repo

- `apps/app/app/[locale]/(authenticated)/(admin)/admin/(pages)/users/(pages)/edit/[id]/EditUserClient.tsx:102-126`: a
  única tela por pessoa, um formulário.
- `apps/app/app/[locale]/(authenticated)/(admin)/admin/(pages)/users/(pages)/(home)/UsersListClient.tsx:86-231`: a
  listagem, sem plano nem créditos. "Ver conta" só aparece para usuário comum, e o admin não desativa nem arquiva a si
  mesmo.
- `apps/api/app/(routes)/users/[id]/route.ts:101-117` e `packages/sdk/src/types/user/user.ts:59-88`: o perfil já traz
  assinatura, recursos, acesso por compra, último acesso e cliente da Stripe. As formas de entrar vêm em
  `providerData`, em `user.ts:114-136`.
- Leituras por pessoa prontas nos repositórios, fora da resposta do perfil: saldo de créditos
  (`apps/api/(shared)/repositories/credit.repository.ts:63`), compras (`purchase.repository.ts:239`) e vínculo com a
  organização (`organization-member.repository.ts:58`).
- `apps/api/(shared)/repositories/audit-event.repository.ts:226-250`: consulta de eventos por pessoa, com índice
  declarado em `firestore.indexes.json:63-69`.
- `apps/app/app/[locale]/(authenticated)/(admin)/admin/(pages)/audit/(pages)/(home)/AuditListClient.tsx:28`: o filtro
  da trilha fica no estado da tela. Um link ainda não consegue abri-la já filtrada.
- **Lacuna:** nenhuma tela de leitura por usuário. A spec
  [`app-internal-ux-polish`](../../docs/features/app-internal-ux-polish/spec.md) adiou a página por ser "Feature, não
  polimento".

## Evidência de mercado

Consultada em 2026-12-23.

- [Makerkit, kit Prisma](https://makerkit.dev/docs/nextjs-prisma/admin/user-management): perfil, status, assinaturas e
  sessões.
- [Makerkit, kit Firebase](https://makerkit.dev/docs/next-fire/admin): status, assinatura, membros e cobrança.
- [`nextjs/saas-starter`](https://github.com/nextjs/saas-starter): não menciona painel de admin.
- Prevalência: 1 de 2 fornecedores lidos. A amostra é pequena; o argumento principal é o custo atual do suporte.

## Proposta: corte de MVP

- [ ] Clicar numa pessoa da lista abre a ficha com identidade, status, formas de entrar, cadastro e último acesso.
- [ ] A ficha mostra plano, situação da assinatura, saldo de créditos, compras e um atalho para o cliente na Stripe.
- [ ] Mostra a organização e o papel, quando os membros estão ligados no fork.
- [ ] Lista os 10 eventos mais recentes, com link para a trilha já filtrada por aquela pessoa.
- [ ] Editar, ver conta, desativar e arquivar partem da ficha, com as mesmas restrições da listagem. Sem cobrança
      configurada, os blocos de cobrança somem.

A ficha é de leitura e não substitui a tela de edição: editar é uma ação dentro dela.

### Fora do corte

- Conceder créditos, reembolsar ou mudar o plano pelo admin: são escritas com regra própria.
- Encerrar sessões da pessoa: decisão já estacionada no [registro de auditoria](../reference/AUDIT.md) (E20).
- Notas internas do suporte: dado novo sobre a pessoa, com impacto na exportação e na exclusão.
- Os outros filtros da trilha na URL: seguem na tarefa direta 7 do [`BACKLOG.md`](../BACKLOG.md). Aqui entra só o filtro
  por pessoa.

## Impacto por camada

| Camada | Impacto |
|--------|---------|
| `packages/sdk` | leitura da ficha para o admin |
| `apps/api` | leitura com `requireAdminApi` reunindo perfil, créditos, organização e compras |
| `apps/app` | tela nova no admin, link a partir da listagem e trilha que aceita a pessoa pela URL |
| `apps/web` | N/A |
| `packages/*` | textos nos 3 idiomas |
| Infra/env | nenhuma; os índices necessários já estão declarados |

## Riscos e trade-offs

- Mais dado pessoal numa tela só. O acesso continua restrito ao admin, e a ficha não deve mostrar IP nem dispositivo.
- Várias leituras no Firestore por abertura. A trilha pode carregar depois do resto.
- Se a trilha falhar por falta de índice publicado, o restante da ficha precisa aparecer.
- O endereço do cliente na Stripe muda entre modo de teste e produção. O atalho precisa abrir o ambiente certo.

## Sinais de pronto

- O admin responde "qual plano essa pessoa tem e quando entrou pela última vez" sem sair do painel.
- Uma pessoa sem assinatura, créditos ou organização tem ficha legível, sem bloco vazio.
- O link da ficha abre a trilha mostrando só os eventos daquela pessoa.
- Uma conta comum que chama a leitura direto recebe recusa.

## Perguntas em aberto

Nenhuma.
