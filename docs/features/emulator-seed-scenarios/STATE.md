---
slug: emulator-seed-scenarios
title: Contas de exemplo com assinatura, créditos e equipe
task: -
spec: emulator-seed-scenarios
branch: feat/emulator-seed-scenarios
epic: -
updated: 2026-12-29 01:27
---

# Pipeline — Contas de exemplo com assinatura, créditos e equipe

| etapa   | status  | quando           | artefato        | resumo (1 linha) |
|---------|---------|------------------|-----------------|------------------|
| analyze | done    | 2026-12-28 22:34 | analyze/plan.md | 7 contas novas no `pnpm seed`, dados num módulo puro testado contra o emulador, cobrança ligada na suíte E2E sem chamar a Stripe, chaves fictícias só no `SETUP.md`; 4 commits. |
| develop | done    | 2026-12-28 23:04 | develop/handoff.md | 10 contas no `pnpm seed`, cobrança ligada na suíte E2E sem Stripe, documentação atualizada; suíte do emulador e 2 specs E2E passaram em portas próprias. |
| review  | done    | 2026-12-28 23:15 | review/review.md | Aprovado; corrigido o texto que dava a chave fictícia do webhook como inofensiva; 4 commits e 11 itens para o `/test`. |
| test    | done    | 2026-12-29 00:40 | test/report.md | E2E 49/49, seed no emulador 7/7, typecheck 16/16, nenhum defeito; 3 critérios não verificados. |
| observe | done    | 2026-12-29 01:27 | observacao.md   | Observação de negócio salva: problema das contas de teste e as dez contas do `pnpm seed`, sem ação pendente. |

## Notas

- Rodada autônoma dentro de um ciclo: nada foi perguntado. As 12 decisões estão em "Decisões tomadas" no plano, cada uma
  com a alternativa descartada; cinco são de produto.
- A spec foi escrita antes do último merge da `main`. As referências desatualizadas estão corrigidas na seção 1.1 do
  plano.
