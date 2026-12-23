---
slug: document-attachments
title: Anexos de documentos com envio direto ao bucket
task: -
spec: document-attachments
branch: feat/document-attachments
epic: -
updated: 2026-12-23 05:56
---

# Pipeline: Anexos de documentos com envio direto ao bucket

| etapa   | status  | quando           | artefato        | resumo (1 linha) |
|---------|---------|------------------|-----------------|------------------|
| analyze | done    | 2026-12-23 04:43 | analyze/plan.md | O navegador envia ao bucket com POST policy V4, a API confere os bytes e o registro guarda só o metadado do anexo. São 3 rotas novas, 6 códigos de erro, um campo no design system e nenhuma dependência nova. |
| develop | done    | 2026-12-23 05:22 | develop/handoff.md | Blueprint implementado sem commit: 3 rotas, campo de anexos, 6 códigos e docs. Gates e emulador verdes (418); nada visto em navegador. |
| review  | done    | 2026-12-23 05:29 | review/review.md | Sem bloqueante. 4 correções commitadas (cópia que some, campo ativo durante a criação, `$` no nome, ROPA); 14 itens para medir no `/test`. |
| test    | done    | 2026-12-23 05:53 | test/report.md  | Sem P0/P1. 17 critérios verificados, 8 não verificados (bucket real e expurgo), 0 reprovados. Gates verdes; `pnpm test` do root falha só pela 8080 ocupada. |
| observe | done    | 2026-12-23 05:56 | observacao.md    | Dois parágrafos de negócio sobre anexos de até 10 documentos e envio direto; aviso ao CTO para CORS, expurgo e variáveis de ambiente. |

## Notas

- Modo board dentro de um ciclo: 17 decisões tomadas sem perguntas, 6 delas de produto (§17 do plano).
- CORS e lifecycle do bucket são passos manuais. Assinatura, tamanho máximo e validade só se provam em bucket real.
