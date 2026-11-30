---
slug: undo-delete
title: Desfazer exclusão no recurso de referência
task: -
spec: undo-delete
branch: -
epic: -
updated: 2026-11-30 01:47
---

# Pipeline: Desfazer exclusão no recurso de referência

| etapa   | status  | quando           | artefato        | resumo (1 linha) |
|---------|---------|------------------|-----------------|------------------|
| analyze | done    | 2026-11-30 00:49 | analyze/plan.md | `POST /entities/{id}/restore` com o guard e o escopo do `DELETE`; `findByIdIncludingDeleted` e `restore` no `BaseRepository` (grava `deletedAt: null`); `useAlert` aceita ação opcional, 8 s quando há ação; aviso de exclusão da `entity` com "Desfazer"; reaproveita `ENTITY_NOT_FOUND`; nenhuma env, índice ou regra nova |
| develop | done    | 2026-11-30 00:57 | develop/handoff.md | `EntityActions.restore`, `POST /entities/{id}/restore`, `findByIdIncludingDeleted`/`restore` no `BaseRepository`, `useAlert` com ação (8 s), "Desfazer" no aviso de exclusão; sem desvio de decisão; gates verdes, inclusive emulador |
| review  | done    | 2026-11-30 09:10 | review/review.md | Rodada 2: foco visível no botão de ação do `Toaster` (anel `--ring` cheio com `!`, que vence o CSS fora de camada do Sonner); `restore` segue público por decisão do orquestrador; `restore` da base recusa id inválido; branch proposta `feat/undo-delete`; gates estáticos verdes; commits feitos na branch `feat/cycle-backlog-2026-11-30` |
| test    | done    | 2026-11-30 01:47 | test/report.md | 18 ✅ / 0 ❌ / 4 🔒 após a rodada 2; 8 s medidos, foco pausa (WCAG 2.2.1 ok); anel de foco do "Desfazer" 6,88:1 no escuro e 6,44:1 no claro; suítes verdes (raiz 15/15, `api` 2530, `design-system` 252, `app` 1645) |
| observe | pending | -                | -               | - (opcional)     |

## Notas

- Plano feito em rodada autônoma do `/cycle`. As sete decisões tomadas sem confirmação (D1 a D7) estão no
  fim do `analyze/plan.md`, cada uma com a opção adotada, a descartada e o motivo.
- Nenhum pré-requisito manual de infra.
- Construído sobre o working tree com `organization-event-notifications` implementada e não commitada; os
  arquivos das duas features não se cruzam. O formulário da `entity` ficou intocado de propósito, porque a
  próxima spec da rodada (`unsaved-changes-guard`) mexe nele.
- O `/test` encontrou `review` ainda `in-progress` no gate. Não há commits da feature; registrado no retorno.
