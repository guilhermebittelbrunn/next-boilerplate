---
id: signup-attribution
title: De onde vieram os cadastros
status: done
value: médio
effort: M
audience: produto
area: [apps/api, apps/app, apps/web, packages/sdk, packages/internationalization]
mode: ambos
depends_on: []
contends_on: ["apps/api/(shared)/lib/user-merge.ts", "apps/api/app/(routes)/auth/sign-up/route.ts", packages/sdk/src/types/waitlist/waitlist.ts, apps/web/shared/lib/pricingCta.ts]
feature: signup-attribution
updated: 2026-12-29
---

# De onde vieram os cadastros

> **Resumo**
> - **O quê:** cada cadastro e cada inscrição na lista de espera guarda a campanha ou o site de origem.
> - **Por quê:** quem valida uma ideia precisa saber qual canal trouxe gente que se cadastrou, não só visitas.
> - **Status:** `done` · valor médio · esforço M · produto
> - **Próximo passo:** nenhum; entregue, aguardando merge

## Problema

Um fork publica a landing em três lugares e recebe 40 cadastros. Hoje não há como dizer de onde eles vieram. O GA4 ajuda
em parte: ele só conta quem aceitou os cookies, e o consentimento nasce negado. A lista de espera guarda se a pessoa se
inscreveu pela home ou pelos preços, o que não responde qual canal funcionou.

A pergunta pesa mais no uso atual do core, que serve de base para validar vários produtos pequenos.

## O que já existe no repo

- `packages/sdk/src/types/waitlist/waitlist.ts:1` — a origem da lista de espera é `home` ou `pricing`.
- `apps/web/shared/lib/pricingCta.ts:22-43` — o link para o cadastro só leva `redirect`; as UTMs ficam na landing.
- `apps/api/app/(routes)/auth/sign-up/route.ts:89-94` e `apps/api/(shared)/lib/user-merge.ts:41-59` — os dois caminhos
  que criam o perfil, por senha e por login social, sem campo de origem.
- `packages/analytics/consent.ts:23` — a medição nasce negada até a pessoa aceitar.
- **Lacuna:** nenhuma leitura de `utm_*` ou de `document.referrer` em `apps/` e `packages/`.

`conversion-funnel-metrics` mede quantos viram pagantes, mas não separa por canal.

## Evidência de mercado

Consultada em 2026-12-23.

- [Parâmetros UTM no GA4](https://support.google.com/analytics/answer/11242870?hl=en): `utm_source`, `utm_medium` e
  `utm_campaign` são o vocabulário comum.
- [Open SaaS](https://docs.opensaas.sh/guides/analytics/): o painel do admin mostra fontes, mas de visitas, lidas do
  serviço de analytics.
- Prevalência de gravar a origem no próprio banco: não medida. O recurso é uma aposta apoiada no uso do core como base
  de validação, por isso o valor médio.

**Não confirmado:** se guardar a UTM no navegador antes do consentimento é permitido. O corte evita a dúvida.

## Proposta — corte de MVP

- [x] Quem chega com `utm_source`, `utm_medium` ou `utm_campaign` e se cadastra tem a origem gravada.
- [x] Sem UTM, grava só o domínio de onde a pessoa veio, nunca o endereço completo.
- [x] Vale para a lista de espera, o cadastro por senha e o login social, nos modos `split` e `single`.
- [x] A home do admin mostra cadastros e inscrições por origem no período escolhido.
- [x] A origem aparece na exportação dos dados da pessoa e some com a exclusão da conta.

### Fora do corte

- Atribuição com vários pontos de contato, identificador de clique de anúncio e custo de mídia.
- Receita por canal: vale depois que a contagem por origem mostrar uso.
- Reconstruir a origem de quem já se cadastrou.
- Guardar a origem no navegador entre visitas. Ela viaja só pela URL: quem fecha a página e volta depois perde a
  origem, e em troca o recurso dispensa consentimento.

## Impacto por camada

| Camada | Impacto |
|--------|---------|
| `packages/sdk` | origem opcional no cadastro e na lista de espera; resumo por origem |
| `apps/api` | validação e gravação nos dois caminhos de criação do perfil; contagem para o admin |
| `apps/app` | bloco na home do admin; cadastro repassa a origem recebida |
| `apps/web` | links e formulários carregam a origem |
| `packages/*` | textos nos 3 idiomas e linha no texto de privacidade |
| Infra/env | a contagem por origem pode pedir índice |

## Riscos e trade-offs

- A UTM é texto escrito por terceiros: precisa de limite de tamanho e não pode ser exibida como HTML.
- O login social cria o perfil por outro caminho, fácil de esquecer.
- Origens escritas de formas diferentes ("Google", "google") poluem a contagem; convém normalizar maiúsculas.
- Fork que não usa UTM vê "origem desconhecida" na maior parte dos casos.

## Sinais de pronto

- Um cadastro feito a partir de um link com `utm_source=newsletter` aparece como "newsletter" na home do admin.
- O mesmo acontece quando a pessoa entra com Google.
- Recusar os cookies não muda o resultado, porque nada é gravado no navegador.

## Perguntas em aberto

Nenhuma.

## Conferência da entrega

Branch `feat/signup-attribution`. PR: pendente de merge. Conferido no código em 2026-12-29.

| item do corte | onde está |
|---------------|-----------|
| UTM gravada no cadastro | `packages/shared/utils/helpers/signupOrigin.ts:2-5`, `apps/api/app/(routes)/auth/sign-up/route.ts:91-95` |
| Sem UTM, só o domínio | `packages/shared/utils/helpers/signupOrigin.ts:64-65`; redirects sem `Referrer-Policy` em `packages/security/middleware.ts` |
| Lista de espera, senha e login social | `apps/api/app/(routes)/waitlist/route.ts:44-59`, `apps/api/app/(routes)/auth/sign-up/route.ts:91-95`, `apps/api/app/(routes)/auth/sign-in/provider/route.ts:69`, `apps/api/(shared)/lib/user-merge.ts:55-101` |
| Contagem por origem na home do admin | `apps/api/app/(routes)/users/signup-origins/route.ts`, `apps/app/app/[locale]/(authenticated)/(admin)/admin/(pages)/(components)/AdminHomeClient.tsx:93` |
| Exportação e exclusão | `apps/api/__tests__/accountExportRoute.test.ts:264-269`; o campo fica no próprio perfil |

- **`/test`:** 21 critérios aprovados, 5 não verificados, nenhum reprovado ([relatório](test/report.md)). O modo
  `single` foi medido em `next dev`.
- **Deriva:** nenhuma. A contagem por origem não precisou de índice.
- **Infra:** nenhuma pendência.
