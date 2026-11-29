---
id: organization-event-notifications
title: Notificações dos eventos da organização
status: approved
value: médio
effort: P
audience: produto
area: [apps/api, apps/app, packages/sdk, packages/internationalization]
mode: ambos
depends_on: []
contends_on: [packages/sdk/src/types/notification/notification.ts, apps/app/shared/lib/notifications.ts]
feature: -
updated: 2026-11-29
---

# Notificações dos eventos da organização

> **Resumo**
> - **O quê:** o sino passa a avisar o que acontece na organização da pessoa: o convite que ela mandou foi aceito,
>   ela foi removida, ela virou dona, alguém saiu.
> - **Por quê:** hoje o sino só fala de cobrança e boas-vindas; num fork sem assinatura ele quase nunca acende, e
>   quem convida alguém não fica sabendo quando a pessoa entrou.
> - **Status:** `approved` · valor médio · esforço P · produto
> - **Próximo passo:** `/analyze organization-event-notifications`

## Problema

O dono de uma organização convida um colega e não tem retorno: precisa voltar à tela de membros para ver se o convite
virou membro. Quem recebe a propriedade da organização ou é removido dela descobre pelo efeito, não por aviso. A
central de notificações existe e funciona, mas só seis tipos a alimentam, todos de cobrança ou boas-vindas. Num fork
em modo simples, sem assinatura, ela mostra uma única notificação na vida da conta.

## O que já existe no repo

- `packages/sdk/src/types/notification/notification.ts:1-8`: os seis tipos atuais.
- `apps/api/(shared)/lib/notifications.ts:20`, `:39`: `emitNotification` e a variante que não derruba a rota se a
  gravação falhar.
- `apps/app/shared/lib/notifications.ts:18-31`: o mapa tipo → nível e link, que a interface usa para montar o texto.
- Os quatro eventos já são registrados na trilha, no ponto exato em que a notificação seria emitida:
  `apps/api/app/(routes)/invitations/accept/route.ts:72`, `organization/members/[id]/route.ts:67`,
  `organization/members/[id]/ownership/route.ts:76`, `organization/leave/route.ts:38`.
- **Lacuna:** nenhum tipo de notificação para eventos de organização, e nenhuma dessas rotas emite notificação.

## Evidência de mercado

- Nota: [`reference/research/end-user-experience-gaps.md`](../reference/research/end-user-experience-gaps.md)
- Prevalência: não confirmada. A Makerkit diz que as notificações in-app funcionam para conta pessoal e de equipe,
  mas não lista quais eventos as geram. O `nextjs/saas-starter` registra convite e remoção de membro na página de
  atividade, sem notificação.
- Fontes: <https://makerkit.dev/docs/tanstack-supabase/notifications> · <https://github.com/nextjs/saas-starter>

O argumento é de completude, não de prevalência: o core tem central de notificações e organizações, e hoje uma não
fala da outra. O `in-app-notifications` deixou fora do corte só preferências, e-mail, broadcast e resumo, não novos
produtores.

## Proposta — corte de MVP

- [ ] Quem mandou um convite recebe "Fulano entrou na organização" quando o convite é aceito.
- [ ] Quem é removido recebe aviso de que deixou de fazer parte da organização.
- [ ] Quem recebe a propriedade recebe aviso de que agora é dono, com link para a tela da organização.
- [ ] O dono recebe aviso quando um membro sai por conta própria.
- [ ] A notificação não grava o nome de quem agiu: a interface busca o nome pelo id na hora de exibir e mostra
      "Um membro" quando não acha (conta excluída, por exemplo).
- [ ] Falha ao gravar a notificação não falha a ação da organização (mesmo comportamento dos produtores de cobrança).

### Fora do corte

- Notificação por e-mail desses eventos: o convite já vai por e-mail, e preferências por canal seguem descartadas.
- Avisar todos os membros de cada entrada: com organização grande, vira ruído; só quem convidou e o dono.
- Convite revogado ou expirado.

## Impacto por camada

| Camada | Impacto |
|--------|---------|
| `packages/sdk` | quatro tipos novos de notificação e seus parâmetros |
| `apps/api` | emissão nas quatro rotas, depois da escrita bem-sucedida |
| `apps/app` | apresentação dos tipos novos (nível, link para a organização) |
| `apps/web` | N/A |
| `packages/*` | i18n dos quatro textos, com nome da pessoa como parâmetro |
| Infra/env | nenhum |

## Riscos e trade-offs

- Buscar o nome na leitura custa uma consulta a mais por notificação de organização exibida. O `/analyze` decide se
  a API devolve o nome junto da lista ou se a interface busca à parte.
- Com `NEXT_PUBLIC_ORGANIZATION_MEMBERS_ENABLED` desligada, as rotas respondem 404 e nada é emitido; nenhum custo
  para o fork sem membros.

## Sinais de pronto

- Convidar, aceitar em outra conta e voltar: o sino de quem convidou mostra a entrada.
- Transferir a propriedade: o novo dono vê o aviso com link para a organização.
- Derrubar a gravação de notificação num teste não impede a transferência.

## Decisões da triagem (2026-11-29)

- O nome de quem agiu é buscado pelo id na hora de exibir, com "Um membro" quando não for encontrado. A notificação
  grava só o id, para não reter por 90 dias o nome de quem excluiu a conta.

## Perguntas em aberto

Nenhuma.
