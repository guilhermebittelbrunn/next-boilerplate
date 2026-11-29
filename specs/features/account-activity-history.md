---
id: account-activity-history
title: Atividade da conta visível para a própria pessoa
status: approved
value: médio
effort: P
audience: produto
area: [apps/api, apps/app, packages/sdk, packages/internationalization]
mode: ambos
depends_on: []
contends_on: ["apps/app/app/[locale]/(authenticated)/(common)/(pages)/account/(components)/accountTabRouting.ts", "apps/app/app/[locale]/(authenticated)/(common)/(pages)/account/(components)/AccountTabs.tsx"]
feature: -
updated: 2026-11-29
---

# Atividade da conta visível para a própria pessoa

> **Resumo**
> - **O quê:** uma seção na conta que lista, em linguagem simples, o que aconteceu na conta da pessoa: senha trocada,
>   segundo fator ligado, sessões encerradas, convite aceito, assinatura iniciada ou cancelada.
> - **Por quê:** hoje só o admin vê essa trilha; a pessoa não tem como conferir se foi ela quem trocou a senha ou
>   saiu da organização, e precisa abrir chamado ou baixar a exportação de dados para descobrir.
> - **Status:** `approved` · valor médio · esforço P · produto
> - **Próximo passo:** `/analyze account-activity-history`

## Problema

O core registra cerca de trinta tipos de evento de conta, organização e assinatura, mas só o painel admin os lê. A
pessoa que recebe o aviso de troca de e-mail, ou que nota uma sessão encerrada, não tem onde ver o que aconteceu e
quando. A única via é a exportação LGPD, um JSON pensado para portabilidade, não para leitura. Isso gera chamado de
suporte e desconfiança justamente nos momentos em que a pessoa mais quer entender a própria conta.

## O que já existe no repo

- `packages/sdk/src/types/audit/audit.ts:2-33`: as ações registradas (conta, segundo fator, métodos de login,
  organização, assinatura), e `:48-73` o evento com `involvedUserIds`, `level` e `onBehalfOfUserId`.
- `apps/api/(shared)/repositories/audit-event.repository.ts:137-145`: busca por `involvedUserIds` já existe (usada
  pela exportação).
- `firestore.indexes.json:55-61`: índice `involvedUserIds` + `createdAt` desc já declarado, então a listagem
  paginada da pessoa não pede índice novo.
- `apps/api/app/(routes)/audit-events/route.ts:10`: a única rota de leitura é `requireAdminApi`.
- `apps/api/(shared)/lib/account-export.ts:151-181`: a exportação inclui os eventos, prova de que eles já são dado da
  pessoa.
- `apps/app/app/[locale]/(authenticated)/(common)/(pages)/account/(components)/accountTabRouting.ts:3-9`: as abas
  da conta (perfil, segurança, preferências, cobrança, privacidade).
- **Lacuna:** nenhuma rota do painel comum lê a trilha, e nenhuma tela mostra os eventos à própria pessoa.

## Evidência de mercado

- Nota: [`reference/research/end-user-experience-gaps.md`](../reference/research/end-user-experience-gaps.md)
- Prevalência: 1 de 4 starters lidos. O `nextjs/saas-starter` da Vercel tem uma página "Activity" com entrar, sair,
  trocar senha, atualizar conta e eventos de equipe. Os outros três não mencionam.
- Fontes: <https://github.com/nextjs/saas-starter> ·
  <https://github.com/nextjs/saas-starter/blob/main/app/(dashboard)/dashboard/activity/page.tsx>

A descoberta de 2026-11-29 (manhã) descartou o tema por "prevalência não medida". Esta rodada mediu: é 1 de 4, baixo.
O argumento a favor é o custo: dado, índice e consulta já existem, e o trabalho é uma rota e uma lista.

## Proposta — corte de MVP

- [ ] Na área de conta, a pessoa vê a lista dos eventos em que ela aparece, do mais recente ao mais antigo, com data
      e uma frase traduzida por tipo de evento ("Você trocou sua senha", "Você aceitou o convite para a organização").
- [ ] A lista carrega mais itens sob demanda, no mesmo padrão de cursor das outras listagens.
- [ ] A pessoa vê só eventos em que ela está envolvida; a API garante isso, não a interface.
- [ ] Uma sessão de personificação feita por admin na conta aparece no histórico como acesso de administrador para
      suporte, sem identificar o admin.
- [ ] Estados vazio, carregando e erro, como pede o `docs/DESIGN.md`.

### Fora do corte

- IP, dispositivo e localização: decisão registrada em `user-activity-tracking` (o IP muda a natureza jurídica do
  dado).
- Filtro por tipo ou período, e exportar a lista: a exportação LGPD já cobre.
- Aviso por e-mail de evento sensível: segue descartado (ASVS nível 3).

## Impacto por camada

| Camada | Impacto |
|--------|---------|
| `packages/sdk` | ação de listagem da própria atividade, reaproveitando o DTO de evento |
| `apps/api` | rota do painel comum, com o guard da própria conta, lendo pelo índice existente |
| `apps/app` | seção ou aba nova na conta, lista com carregar mais |
| `apps/web` | N/A |
| `packages/*` | i18n de uma frase por ação, nos três idiomas |
| Infra/env | nenhum (índice já declarado) |

## Riscos e trade-offs

- Eventos de personificação: aparecem sem identificar o admin (decisão da triagem). O rótulo de quem agiu, que o
  evento guarda, não pode vazar na resposta da API para esse tipo.
- Eventos em que a pessoa é alvo de outra (ex.: removida da organização) mostram o rótulo de quem agiu, gravado no
  momento do evento. O `/analyze` decide se o rótulo aparece.
- Os eventos anteriores a `audit-log-levels` leem como `sensitive`; não afeta a lista, que não filtra por nível.

## Sinais de pronto

- Trocar a senha e abrir a seção mostra o evento no topo, com data, no idioma da pessoa.
- Uma pessoa não vê eventos de outra, mesmo chamando a API com outro id.
- Conta nova mostra o estado vazio, ou só o cadastro.

## Decisões da triagem (2026-11-29)

- A personificação por admin aparece no histórico da pessoa, sem identificar o admin. A personificação no core é só
  leitura, e esconder o acesso da pessoa contradiz o motivo da seção.

## Perguntas em aberto

- Aba própria ou bloco dentro da aba Segurança? — **recomendação:** bloco no fim da aba Segurança, para não somar
  uma sexta aba; o `/analyze` confirma no layout.
