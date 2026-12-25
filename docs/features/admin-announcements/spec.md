---
id: admin-announcements
title: Avisos do admin para todos no painel
status: done
value: médio
effort: M
audience: produto
area: [apps/api, apps/app, packages/sdk, packages/internationalization]
mode: ambos
depends_on: []
contends_on: [packages/sdk/src/client/index.ts, "apps/app/app/[locale]/(authenticated)/(common)/layout.tsx", "apps/app/app/[locale]/(authenticated)/(admin)/admin/routes.tsx"]
feature: admin-announcements
updated: 2026-12-23
---

# Avisos do admin para todos no painel

> **Resumo**
> - **O quê:** o admin publica um aviso com prazo, e ele aparece no topo do painel de todas as pessoas.
> - **Por quê:** avisar de manutenção, novidade ou incidente hoje pede deploy ou e-mail em massa.
> - **Status:** `done` · valor médio · esforço M · produto
> - **Próximo passo:** entregue, aguardando merge

## Problema

Quando o produto vai parar para manutenção, muda uma regra ou enfrenta uma falha, quem opera o fork não tem como avisar
quem está usando. As saídas são alterar o código e publicar ou mandar e-mail para a base inteira. Sem aviso, cada pessoa
descobre sozinha e escreve para o suporte.

## O que já existe no repo

- `packages/sdk/src/types/notification/notification.ts:18-21`: a notificação carrega tipo e valores, "never ready-made
  text". O texto vem do dicionário, então ela não serve para algo escrito na hora.
- `apps/api/(shared)/repositories/notification.repository.ts:40-42`: cada notificação pertence a uma pessoa. Avisar todos
  por ela exigiria uma gravação por perfil.
- `apps/app/app/[locale]/(authenticated)/(common)/layout.tsx:82` e `:95`: o layout já mostra a faixa de e-mail não
  confirmado no topo do painel, nos dois modos de uso (`single` e `split`). O aviso segue o mesmo caminho.
- `apps/api/app/(guards)/admin.ts:30` (`requireAdminApi`) e `apps/api/(shared)/lib/audit-recorder.ts:124`
  (`recordAuditEvent`): a permissão e o registro de quem publicou já existem.
- `apps/app/app/[locale]/(authenticated)/(admin)/admin/routes.tsx:18-38`: menu do admin, onde entra o item novo.
- **Lacuna:** um aviso sem dono, com texto por idioma e janela de exibição.

## Evidência de mercado

- SaaSykit: o admin define "Start At" e "End At" e escolhe onde e para quem mostrar:
  <https://saasykit.com/docs/announcements>
- Achromatic: envia a "one active user or all active users", sem agendamento descrito na página:
  <https://www.achromatic.dev/docs/starter-kits/pro-nextjs-prisma/admin-panel/notifications>
- Makerkit e Supastarter não listam o recurso nas páginas iniciais. São 2 em 4 kits lidos em 2026-12-23. SaaSykit e
  Achromatic não faziam parte do painel de pesquisa anterior.

**Reabertura.** O tema foi descartado em 2026-10-16 com "0 de 4 páginas lidas mencionam"
([lacunas avaliadas e não especificadas](../../../specs/reference/AUDIT.md#lacunas-avaliadas-e-não-especificadas)). A medição de agora
encontrou dois kits que entregam, e a central de notificações pronta mostrou que o aviso não cabe nela.

## Proposta: corte de MVP

- [x] O admin cria, edita e encerra um aviso com texto curto, nível (informação ou atenção), início, fim e link opcional.
- [x] O texto é escrito por idioma. O idioma padrão é obrigatório e cobre os que ficarem vazios.
- [x] O aviso ativo aparece no topo do painel comum, no idioma da pessoa, nos modos `split` e `single`.
- [x] A pessoa pode fechar o aviso, e ele não volta naquele navegador. Se o admin mudar o texto, reaparece.
- [x] Publicar, editar e encerrar ficam na trilha de auditoria.
- [x] Só um aviso aparece por vez: o de atenção vence o de informação e, no empate, vale o mais recente.

### Fora do corte

- Mostrar o aviso no painel admin: o admin vê a situação na lista de avisos.
- Segmentar por plano ou organização: espera um caso real.
- Mandar o mesmo aviso por e-mail: envolve descadastro e cota do provedor.
- Bloquear o painel durante a manutenção: é outra decisão, ligada à
  [E25](../../../specs/reference/AUDIT.md#decisões-estacionadas-51) (API fora do ar).
- Mostrar o aviso na landing: ela é servida com cache e pede outra estratégia.

## Impacto por camada

| Camada | Impacto |
|--------|---------|
| `packages/sdk` | recurso novo de avisos e ações novas na trilha de auditoria |
| `apps/api` | gestão com guard de admin, leitura do aviso ativo para quem está logado, coleção nova |
| `apps/app` | página e item de menu no admin; faixa no painel comum |
| `apps/web` | N/A |
| `packages/*` | textos e códigos de erro nos três idiomas |
| Infra/env | nenhum serviço nem variável |

## Riscos e trade-offs

- Uma leitura a mais por abertura do painel. Um cache curto no servidor resolve, ao custo de alguns segundos de atraso
  para o aviso aparecer.
- Se a leitura falhar, o painel precisa abrir normalmente, sem o aviso.
- Link escrito à mão exige validação para aceitar só endereço `https` ou caminho interno.
- A faixa empurra o conteúdo. Precisa vir pronta do servidor para a tela não saltar.
- O dado não é pessoal: guarda só o id do admin que publicou.

## Sinais de pronto

- O admin publica um aviso e outra pessoa o vê sem que haja deploy.
- Passado o fim, o aviso some sozinho.
- Com três idiomas preenchidos, cada pessoa lê no seu.

## Perguntas em aberto

Nenhuma.

## Conferência da entrega

Conferido em 2026-12-23, na branch `feat/admin-announcements`. PR: pendente de merge.

| Item do corte | Evidência |
|---------------|-----------|
| Criar, editar e encerrar | `apps/api/app/(routes)/announcements/route.ts:49`, `[id]/route.ts:80`, `[id]/end/route.ts:15` |
| Texto por idioma, com o padrão obrigatório | `apps/api/(shared)/validation/announcement.schema.ts:57`, `apps/api/(shared)/lib/active-announcement.ts:45` |
| Faixa no painel comum, em `split` e `single` | `apps/api/app/(routes)/announcements/active/route.ts:9`, `apps/app/app/[locale]/(authenticated)/(common)/layout.tsx:80` |
| Fechar e reaparecer quando o texto muda | `apps/app/shared/lib/dismissedAnnouncements.ts:17`, `apps/api/(shared)/lib/active-announcement.ts:36` |
| Trilha de auditoria | `packages/sdk/src/types/audit/audit.ts:33-35` |
| Um aviso por vez | `apps/api/(shared)/lib/active-announcement.ts:26` |

**`/test`:** 19 critérios aprovados, 1 reprovado, 0 não verificados. O reprovado é o laço de redirecionamento com a API
inteira fora do ar, que também acontece na `main` e fica para um card próprio. Ficou ainda um `RangeError` intermitente no
SSR da lista de avisos, visto só em `next dev` com `single`.

**Deriva:** nenhuma. **Infra:** nenhuma pendência.
