---
slug: security-alert-emails
title: Avisos de segurança da conta por e-mail
task: "-"
spec: security-alert-emails
branch: feat/security-alert-emails
epic: "-"
updated: 2026-12-23 15:28
---

# Pipeline: Avisos de segurança da conta por e-mail

| etapa   | status  | quando           | artefato        | resumo (1 linha) |
|---------|---------|------------------|-----------------|------------------|
| analyze | done    | 2026-12-23 14:17 | analyze/plan.md | Um template com variações, envio em 8 rotas depois da resposta e verificação de dispositivo novo por sessão |
| develop | done    | 2026-12-23 15:09 | develop/handoff.md | Retrabalho: título do aviso quebra endereço longo com `word-break`; largura a medir no `/test` |
| review  | done    | 2026-12-23 15:15 | review/review.md | Segunda passagem: nada bloqueante, nenhuma correção de código; largura do título a medir no `/test` |
| test    | done    | 2026-12-23 15:23 | test/report.md | Título corrigido medido (375 de 375 px e 1280 de 1280 px nos 3 idiomas); 18 critérios ok e 1 sem infra externa |
| observe | done    | 2026-12-23 15:28 | observacao.md   | Observação de negócio pronta: avisos por e-mail para senha, métodos, segundo fator e acesso de navegador novo; falta a infra de produção |

## Notas

- Análise feita dentro de um ciclo do board, sem perguntas. As 14 decisões estão na §9 do plano, com a regra usada.
