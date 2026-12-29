---
id: organization-admin-role
title: Papel de administrador dentro da organização
status: in-progress
value: médio
effort: M
audience: produto
area: [apps/api, apps/app, packages/sdk, packages/internationalization]
mode: ambos
depends_on: []
contends_on: [apps/api/app/(guards)/organization.ts, apps/api/(shared)/repositories/organization-member.repository.ts, packages/sdk/src/types/organization/organization.ts]
feature: organization-admin-role
updated: 2026-12-29
---

# Papel de administrador dentro da organização

> **Resumo**
> - **O quê:** o dono promove um membro a administrador, que cuida da equipe sem virar dono.
> - **Por quê:** hoje a única forma de delegar convites e remoções é entregar a propriedade da organização.
> - **Status:** `in-progress` · valor médio · esforço M · produto
> - **Próximo passo:** `/develop`

## Problema

Numa equipe de dez pessoas, quem administra o dia a dia raramente é quem contratou o produto. Hoje só o dono convida,
cancela convite e remove membro. Se ele sai de férias, ninguém entra na equipe. A saída que existe é transferir a
propriedade: quem a entrega só a recupera se o novo dono devolver, e quem a recebe ganha mais poder do que precisava.

## O que já existe no repo

- `packages/sdk/src/types/organization/organization.ts:5`: os papéis são `owner` e `member`.
- `apps/api/app/(guards)/organization.ts:63`: o guard conhece uma exigência só, a de dono. Ele lê o vínculo a cada
  requisição (`:59`), então uma troca de papel já valeria na requisição seguinte.
- `apps/api/app/(routes)/organization/invitations/route.ts:46` e `:180`,
  `apps/api/app/(routes)/organization/invitations/[id]/route.ts:33` e
  `apps/api/app/(routes)/organization/members/[id]/route.ts:87`: listar convites, convidar (reenviar usa a mesma rota),
  cancelar convite e remover membro pedem o dono.
- `apps/api/(shared)/repositories/organization-member.repository.ts:142`: a remoção roda em transação e recusa só quando
  o alvo é o dono. Ela não relê o papel de quem remove.
- `apps/api/app/(routes)/organization/members/[id]/ownership/route.ts:96`: a transferência de propriedade, já entregue.
  O antigo dono vira membro (`organization-member.repository.ts:215`).
- `apps/api/(shared)/mappers/organization-member.mapper.ts:28`: um papel que o código não reconhece é lido como `member`.
- `packages/sdk/src/types/organization/members.ts:30`: o convite nasce sempre como `member`.
- `apps/app/app/[locale]/(authenticated)/(common)/(pages)/organization/OrganizationClient.tsx:32`: a tela decide o que
  mostrar por "é o dono ou não".
- `packages/internationalization/translations/packages/shared/utils.ts:100`: a recusa do guard diz "Só o dono da equipe
  pode fazer isso.". Em `translations/apps/app/shared/notifications.ts:46`, o aviso de remoção diz "O dono da organização
  removeu você da equipe.". As duas frases ficam erradas quando existir administrador.
- **Lacuna:** não há papel intermediário nem ação de trocar o papel de alguém.

## Evidência de mercado

- Nota: [`reference/research/saas-starter-feature-benchmark.md`](../reference/research/saas-starter-feature-benchmark.md),
  adendo de 2026-10-27, "Administração da organização depois do convite".
- Um papel de administrador da equipe aparece em 3 das 6 referências da nota: Better Auth e Supastarter (`owner`,
  `admin`, `member`) e Clerk (`org:admin` e `org:member`, sem papel de dono). O starter da Vercel tem só `owner` e
  `member`. Nos dois kits do Makerkit a leitura não confirmou a lista de papéis.
- Trocar o papel de alguém aparece no Makerkit, no Better Auth e no Clerk.
- No Better Auth, o `admin` gerencia tudo, menos excluir a organização e trocar o dono. É o modelo mais próximo desta
  proposta, que é mais restrita: aqui o administrador também não troca papéis.
- O painel é pequeno e mistura bibliotecas com starters. Ele mostra que o papel é comum, sem medir prevalência.
- O tema ficou fora do corte de
  [`organization-ownership-transfer`](../../docs/features/organization-ownership-transfer/spec.md), para voltar se um
  fork pedisse delegação sem trocar o dono. Nenhum fork pediu. A proposta volta porque a transferência foi entregue e
  não resolve a delegação. Por isso o valor é médio.
- Fontes: <https://www.better-auth.com/docs/plugins/organization> ·
  <https://clerk.com/docs/guides/organizations/control-access/roles-and-permissions> (consultadas na descoberta, em
  2026-12-23, e não relidas na escrita desta spec). As demais estão na nota.

## Proposta: corte de MVP

- [ ] O dono promove um membro a administrador e desfaz a promoção, pela tabela da equipe. Uma organização pode ter
      vários administradores.
- [ ] O administrador vê os convites pendentes, convida, reenvia e cancela convites, inclusive os enviados pelo dono, e
      remove membros comuns.
- [ ] O administrador não remove o dono nem outro administrador, não troca papéis e não transfere a propriedade. Ele
      pode sair da organização, como qualquer membro.
- [ ] A API recusa cada ação proibida, mesmo que a tela seja contornada, e a mensagem explica o motivo certo para cada
      papel.
- [ ] A troca de papel aparece na trilha de auditoria e avisa a pessoa no sino. O aviso de remoção deixa de afirmar que
      foi o dono quem removeu.
- [ ] A troca vale na requisição seguinte, sem pedir novo login.

### Fora do corte

- Convidar alguém já como administrador: o dono promove depois do aceite.
- Papéis criados pelo fork e permissões por recurso: pede um modelo próprio, e nenhum fork pediu.
- Limitar o que o membro comum faz nos registros: é regra de cada produto.
- Avisar os administradores quando alguém sai da organização: o aviso continua indo só para o dono.
- Cobrança por organização e várias organizações por pessoa: retiradas do backlog por decisão do usuário em 2026-11-29.

## Impacto por camada

| Camada | Impacto |
|--------|---------|
| `packages/sdk` | papel novo, ação de trocar papel, ação nova da trilha e tipo novo de notificação |
| `apps/api` | guard com papel mínimo, rota de troca de papel, regras nas rotas de convite e remoção, leitura do papel novo no vínculo |
| `apps/app` | tela da organização decide pelo papel; menu da tabela com promover e rebaixar |
| `apps/web` | N/A |
| `packages/*` | textos nos 3 idiomas: papel, ações, avisos, rótulo da trilha e mensagens de recusa |
| Infra/env | nenhuma; o papel já é um campo do vínculo |

## Riscos e trade-offs

- O nome confunde com o admin da plataforma. O texto da tela precisa dizer "administrador da organização", e o papel não
  pode dar acesso ao painel `/admin`.
- Um guard que vira comparação de níveis pode abrir uma rota por engano. Cada rota da organização precisa de teste com
  os três papéis.
- Duas ações podem acontecer ao mesmo tempo: o dono rebaixa alguém enquanto essa pessoa remove um membro, ou promove um
  membro enquanto um administrador o remove. Elas precisam valer na ordem em que foram gravadas, e a remoção de hoje só
  confere o papel do alvo dentro da transação.
- Se o fork voltar para uma versão anterior, quem era administrador passa a ser lido como membro. Perde a delegação, sem
  ganhar acesso a nada.
- Forks com a equipe desligada não veem nada disso.

## Sinais de pronto

- Um administrador convida e remove um membro comum; ao tentar remover o dono ou outro administrador, recebe uma recusa
  explicada.
- Rebaixado, ele perde o acesso às ações na requisição seguinte.
- Um membro comum não vê nem consegue chamar nenhuma dessas ações.
- Um administrador da organização não entra no painel `/admin`.
- A transferência de propriedade continua funcionando, inclusive quando quem recebe é administrador, e a organização
  termina com um dono só.
- A pessoa promovida ou rebaixada recebe o aviso no sino, e a trilha mostra quem trocou o papel de quem.

## Decisões tomadas

- Depois de transferir a propriedade, o antigo dono vira membro, como hoje. O novo dono o promove se quiser. É a
  recomendação da proposta aceita e pode ser revista na triagem.

## Perguntas em aberto

Nenhuma.
