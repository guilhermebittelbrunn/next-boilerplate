---
slug: document-attachments
title: Anexos de documentos com envio direto ao bucket
task: -
spec: document-attachments
branch: feat/document-attachments
epic: -
updated: 2026-12-23 04:43
---

# Pipeline: Anexos de documentos com envio direto ao bucket

| etapa   | status  | quando           | artefato        | resumo (1 linha) |
|---------|---------|------------------|-----------------|------------------|
| analyze | done    | 2026-12-23 04:43 | analyze/plan.md | O navegador envia ao bucket com POST policy V4, a API confere os bytes e o registro guarda só o metadado do anexo. São 3 rotas novas, 6 códigos de erro, um campo no design system e nenhuma dependência nova. |
| develop | pending | -                | -               | -                |
| review  | pending | -                | -               | -                |
| test    | pending | -                | -               | -                |
| observe | pending | -                | -               | - (opcional)     |

## Notas

- Modo board dentro de um ciclo: 17 decisões tomadas sem perguntas, 6 delas de produto (§17 do plano).
- CORS e lifecycle do bucket são passos manuais. Assinatura, tamanho máximo e validade só se provam em bucket real.
