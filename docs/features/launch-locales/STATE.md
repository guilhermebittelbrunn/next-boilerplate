---
slug: launch-locales
title: Escolher os idiomas que o produto publica
task: -
spec: launch-locales
branch: feat/launch-locales
epic: -
updated: 2026-12-24 17:53
---

# Pipeline — Escolher os idiomas que o produto publica

| etapa   | status  | quando           | artefato        | resumo (1 linha) |
|---------|---------|------------------|-----------------|------------------|
| analyze | done    | 2026-12-24 16:32 | analyze/plan.md | `NEXT_PUBLIC_LAUNCH_LOCALES` separa idioma publicado de suportado; proxies redirecionam com 307 e mantêm os parâmetros; seletor, preferências, onboarding, sitemap, `hreflang` e e-mails seguem a lista; valor inválido falha no `next.config.ts` dos três apps |
| develop | done    | 2026-12-24 16:48 | develop/handoff.md | Blueprint implementado; `turbo run test` 14/14 com as duas variáveis definidas; build falha com lista inválida nos três apps; smoke da landing com `pt-br` |
| review  | done    | 2026-12-24 16:54 | review/review.md | Sem bloqueante; quatro correções de documentação; 12 itens para medir no `/test`; gates estáticos verdes |
| test    | done    | 2026-12-24 17:38 | test/report.md  | 12 itens da revisão confirmados; `pnpm test` e 45 E2E passam; 6 testes novos; 3 critérios 🔒 (Vercel, Resend/Stripe, busca) |
| observe | done    | 2026-12-24 17:53 | observacao.md   | Idiomas publicados numa variável só; idioma desligado vai ao padrão com 307; seletor e passo de idioma somem com um idioma; aviso das variáveis na Vercel |

## Notas

- Plano feito sem perguntas. As 16 decisões estão no §11 do `analyze/plan.md`; as de número 1, 6, 8 e 9 são de
  produto.
- Definir `NEXT_PUBLIC_DEFAULT_LOCALE=en` já derruba testes de cinco workspaces hoje, e o `build` depende de `test`.
  O isolamento das variáveis de idioma nos testes entrou na entrega, também no `design-system`.
- Nenhuma pendência de infra bloqueia. As variáveis de produção são do fork (§13 do plano).
