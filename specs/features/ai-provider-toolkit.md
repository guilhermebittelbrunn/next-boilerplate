---
id: ai-provider-toolkit
title: Base opcional para recursos de IA generativa
status: in-progress
value: alto
effort: M
audience: produto
area: [apps/api, apps/app, packages/sdk, packages/internationalization]
mode: ambos
depends_on: []
contends_on: [packages/sdk/src/client/index.ts, apps/api/env.ts, apps/api/proxy.ts]
feature: ai-provider-toolkit
updated: 2026-12-23
---

# Base opcional para recursos de IA generativa

> **Resumo**
> - **O quê:** o fork chama um modelo de linguagem pela própria API, com streaming, limite de uso e cobrança em créditos.
> - **Por quê:** todo MVP com IA refaz a mesma parte arriscada: guardar a chave, limitar o gasto e tratar a falha.
> - **Status:** `in-progress` · valor alto · esforço M · produto
> - **Próximo passo:** `/develop`, com o [plano](../../docs/features/ai-provider-toolkit/analyze/plan.md) pronto

## Problema

Quem cria um produto com IA a partir deste repositório começa do zero. Precisa escolher biblioteca, proteger a
chave, transmitir a resposta aos poucos, impedir que um usuário gaste sem limite e devolver o crédito quando o
provedor falha. O erro nessa parte vira conta alta no fim do mês.

## O que já existe no repo

- `apps/api/(shared)/lib/credits.ts:35`: `chargeCredits` debita antes da ação e devolve se ela falhar. Só cobra com o
  billing ligado (`credits.ts:20`).
- `apps/api/app/(routes)/entities/route.ts:105`: único consumidor dos créditos hoje.
- `packages/security/index.ts:17`: limite de taxa estrito, de 20 chamadas por minuto. Ele conta por endereço de rede,
  não por pessoa (`:80`), e não conta nada sem a chave do Arcjet (`:102`).
- `apps/api/proxy.ts:88`: lista das rotas que usam o limite estrito.
- `apps/api/app/(guards)/`: guards de conta e de organização.
- `apps/app/app/[locale]/(authenticated)/(common)/(pages)/playground/`: vitrine de componentes, onde o exemplo entra.
- **Lacuna:** nenhuma ocorrência de AI SDK, OpenAI ou Anthropic em `apps/` e `packages/`.

**Tema reaberto.** O exemplo de IA foi descartado em 2026-10-16 porque arrastaria chave e custo para todo fork
([registro de auditoria](../reference/AUDIT.md)). Dois fatos mudaram: `usage-credits` foi entregue em 2026-12-17, e o
recurso agora é proposto como opcional, desligado sem a chave.

## Evidência de mercado

- Coletada em 2026-12-23, na descoberta que originou esta spec. Não há nota própria em `reference/research/`; o
  [benchmark de starters](../reference/research/saas-starter-feature-benchmark.md) já registrava o exemplo com LLM em 2
  de 4 páginas lidas.
- Prevalência: 2 de 3 kits lidos citam IA (Supastarter e Open SaaS). O Makerkit não lista chatbot na home. São páginas
  de venda, que costumam prometer mais do que o código entrega.
- O AI SDK oferece registro de provedores, com modelos acessados por identificadores de texto.
- Fontes: <https://supastarter.dev/nextjs-ai-boilerplate> · <https://docs.opensaas.sh/> · <https://makerkit.dev/> ·
  <https://ai-sdk.dev/docs/ai-sdk-core/provider-management>

## Proposta — corte de MVP

- [ ] O fork liga a IA com a chave e o nome do modelo em variável de ambiente.
- [ ] Um exemplo no `playground` recebe um texto e mostra a resposta aos poucos, com botão de parar.
- [ ] A API exige sessão, limita taxa e tamanho da entrada e fixa um teto de saída.
- [ ] Cada chamada pode custar créditos; falha antes da resposta devolve o valor.
- [ ] Sem a chave, o exemplo some e a API responde com `error.code`.
- [ ] O registro guarda modelo, tokens e duração, nunca o texto do usuário.

### Fora do corte

- Histórico de conversas: traz dado pessoal novo, que precisa entrar na exportação e na exclusão de conta.
- Busca em documentos (RAG), agentes e geração de imagem: dependem do produto.
- Cobrança proporcional aos tokens: o corte usa custo fixo por ação.

## Impacto por camada

| Camada | Impacto |
|--------|---------|
| `packages/sdk` | recurso novo, com suporte a resposta em streaming |
| `apps/api` | rota de geração, guard, limite e registro de consumo |
| `apps/app` | exemplo no `playground` |
| `apps/web` | N/A |
| `packages/*` | textos e `apiErrors` nos três idiomas |
| Infra/env | chave do provedor, modelo, custo em créditos; dependência nova |

## Riscos e trade-offs

- `chargeCredits` considera a ação concluída quando ela retorna. Com streaming, a rota retorna antes do fim, então o
  plano precisa definir quando o débito vale e o que acontece no cancelamento.
- Um fork com a chave de IA, mas sem billing e sem Arcjet, fica sem créditos e sem limite de taxa. Sobram o tamanho da
  entrada e o teto de saída, que limitam cada chamada e não o total. O plano precisa dizer o que protege esse caso ou
  avisar quem liga.
- O SDK usa axios. Transmitir a resposta no navegador pode exigir outro transporte dentro do SDK, sem abrir exceção à
  regra de que ele é a única porta para a API.
- O provedor vira suboperador de dados: o fork que ligar precisa atualizar `docs/SUBPROCESSORS.md` e a política.
- A biblioteca muda rápido; a versão precisa ficar fixada.

## Sinais de pronto

- Com a chave, a pessoa vê a resposta surgir aos poucos e consegue interromper.
- Sem saldo, recebe a recusa de créditos já existente e o provedor não é chamado.
- Sem a chave, build, testes e telas ficam como hoje.

## Perguntas em aberto

- Aceitar o AI SDK como dependência? **Recomendação:** sim, só na `api`, pelo registro de provedores. Afeta "Impacto
  por camada".
- Qual provedor vem no exemplo? **Recomendação:** um só, escolhido pelo dono do repositório, com a troca documentada.
  Afeta o primeiro item do corte e "Impacto por camada" (variáveis de ambiente).
- Quem interrompe a resposta paga? **Recomendação:** sim, se algum texto já foi entregue. Afeta o quarto item do corte.
