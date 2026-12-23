---
id: runtime-feature-flags
title: Chaves de recurso ligadas pelo admin, sem deploy
status: done
value: médio
effort: M
audience: dx
area: [apps/api, apps/app, packages/sdk, packages/internationalization]
mode: ambos
depends_on: []
contends_on: [packages/sdk/src/client/index.ts, "apps/app/app/[locale]/(authenticated)/(admin)/admin/routes.tsx"]
feature: runtime-feature-flags
updated: 2026-12-23
---

# Chaves de recurso ligadas pelo admin, sem deploy

> **Resumo**
> - **O quê:** o admin liga ou desliga um recurso pelo painel, para todos ou para contas escolhidas.
> - **Por quê:** testar uma novidade com poucos clientes ou parar um recurso com defeito exige deploy hoje.
> - **Status:** `done` · valor médio · esforço M · dx
> - **Próximo passo:** abrir a PR

## Problema

Os recursos opcionais do core são ligados por variável de ambiente. Isso serve para o que é decidido uma vez, como
aceitar login pelo GitHub. Não serve para liberar uma tela nova a três clientes nem para desligar algo que quebrou à
noite. Quem mantém o fork sozinho precisa mudar a variável e esperar o deploy.

## O que já existe no repo

- `apps/api/env.ts:30-81`: oito variáveis terminadas em `_ENABLED`.
- `apps/api/env.ts:78` e `apps/app/env.ts:36`: a mesma chave (`NEXT_PUBLIC_ORGANIZATION_MEMBERS_ENABLED`) declarada nos
  dois apps, com um comentário pedindo que os valores coincidam.
- `apps/api/(shared)/lib/plan-access.ts:26` e `:40`: acesso por plano, que responde a outra pergunta (o que a conta
  pagou), e a recusa com `error.code` que o guard novo pode seguir como modelo.
- `apps/api/app/(guards)/organization.ts:44`: `requireOrganizationApi` entrega a organização da conta ao handler. Toda
  conta comum tem uma, mesmo no fork B2C (`docs/ARCHITECTURE.md`, "Escopo de dados: organização").
- `apps/api/(shared)/lib/audit-recorder.ts:124`: `recordAuditEvent`, o registro de ação do admin.
- `firestore.rules`: nega leitura e escrita direta em qualquer coleção, então a coleção nova já nasce fechada ao
  navegador.
- **Lacuna:** decisão em tempo de execução, por conta, com uma fonte só para a API e o app.

**Tema reaberto.** O [registro de auditoria](../../../specs/reference/AUDIT.md) descartou feature flags porque variável de ambiente
bastava num MVP. Desde então o número de chaves cresceu. As variáveis atuais ficam como estão: a proposta cobre o
recurso que muda depois do deploy.

## Evidência de mercado

- Benchmark do repositório: 2 de 10 starters ([nota](../../../specs/reference/research/saas-starter-feature-benchmark.md)). Nas três
  páginas lidas em 2026-12-23 (Supastarter, Makerkit e Open SaaS), nenhuma menciona. A prevalência é baixa, e por isso
  o valor é médio.
- Como prática de engenharia, a nota [`engineering-baseline`](../../../specs/reference/research/engineering-baseline.md) (prática
  16) a classifica como consolidada e recomenda decidir no servidor. Ela também avisa que chave sem data de remoção
  vira dívida permanente.
- O Flags SDK é gratuito e de código aberto. O Remote Config em servidor ainda está em Preview.
- Fontes, lidas em 2026-12-23: <https://supastarter.dev/> · <https://makerkit.dev/> · <https://docs.opensaas.sh/> ·
  <https://flags-sdk.dev/> · <https://firebase.google.com/docs/remote-config/server>

## Proposta — corte de MVP

- [x] As chaves são declaradas no código, com descrição, valor padrão e data de revisão.
- [x] O admin vê todas e escolhe: desligada, ligada para todos ou ligada para contas indicadas.
- [x] A mudança vale em até um minuto, sem deploy.
- [x] A API recusa o recurso desligado com `error.code`; o app esconde a entrada correspondente.
- [x] O app recebe só as decisões da conta atual, nunca a lista de contas liberadas.
- [x] Se a leitura falhar, vale o padrão declarado no código.
- [x] Toda mudança entra na trilha de auditoria.
- [x] Um exemplo no `playground` mostra o uso nas duas pontas.

### Fora do corte

- Liberação por porcentagem e teste A/B: pedem volume que um MVP não tem.
- Chaves na landing: ela é estática, e decidir por visita prejudicaria o cache.
- Migrar as variáveis de ambiente existentes.

## Impacto por camada

| Camada | Impacto |
|--------|---------|
| `packages/sdk` | leitura das decisões da conta e gestão pelo admin |
| `apps/api` | coleção nova, avaliação, guard e auditoria |
| `apps/app` | tela no admin e leitura no painel comum |
| `apps/web` | nenhum |
| `packages/*` | textos e `apiErrors` nos três idiomas |
| Infra/env | nenhuma variável nem serviço externo |

## Riscos e trade-offs

- Cada chave é um caminho a mais para testar. A data de revisão serve para lembrar de remover.
- Ler o banco a cada requisição custa. Um cache curto resolve, com atraso de até um minuto entre instâncias.
- Chave não substitui permissão nem plano: um recurso pago continua protegido pelo gate de plano.
- Sem chave declarada, a tela do admin mostra o estado vazio.

## Sinais de pronto

- O admin libera o exemplo para uma conta, e só ela passa a ver e usar.
- Desligar bloqueia também quem chama a API diretamente.
- Com a leitura das chaves indisponível, o painel abre com os valores padrão.

## Perguntas em aberto

Nenhuma. As duas da proposta ficaram com a recomendação que ela trazia, e podem ser revistas na triagem:

- **Onde guardar:** Firestore, sem conta nova em serviço externo.
- **A quem liberar:** à organização, que é a dona do dado de negócio. "Conta", nesta spec, quer dizer organização; num
  fork B2C cada pessoa tem a sua, então liberar para uma conta equivale a liberar para uma pessoa.

## Conferência da entrega

Feita em 2026-12-23, na branch `feat/runtime-feature-flags`. PR: pendente de merge.

| item do corte | onde está |
|---|---|
| chaves no código, com valor padrão e data de revisão | `packages/sdk/src/types/feature-flag/registry.ts:7` |
| admin escolhe desligada, todos ou contas indicadas | `apps/api/app/(routes)/feature-flags/[id]/route.ts` e a tela `/admin/feature-flags` |
| vale em até um minuto | `apps/api/(shared)/lib/feature-flags.ts:14` (cache de 15 s na API) |
| API recusa com `error.code` e app esconde a entrada | `apps/api/(shared)/lib/feature-flags.ts:81`, `playground/page.tsx:449` |
| app recebe só as decisões da conta | `apps/api/app/(routes)/feature-flags/decisions/route.ts:4` |
| padrão do código quando a leitura falha | `apps/api/(shared)/lib/feature-flags.ts:60`, `registry.ts:18` |
| mudança na trilha de auditoria | `apps/api/app/(routes)/feature-flags/[id]/route.ts:60` |
| exemplo no `playground` nas duas pontas | `apps/api/app/(routes)/feature-flags/example/route.ts:5`, `playground/page.tsx:449` |

`/test` (2ª rodada): 19 critérios passam e 1 não foi verificado, o prazo com várias instâncias.

Deriva em relação à spec: a recusa usa o wrapper `whenFeatureEnabled` em vez de um guard novo, e a descrição de cada
chave fica no dicionário, não no registro. Pendências de infraestrutura: nenhuma.
