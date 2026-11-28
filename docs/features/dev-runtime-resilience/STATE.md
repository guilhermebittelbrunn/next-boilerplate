---
slug: dev-runtime-resilience
title: Landing e app de pé sem as variáveis do Firebase, e /verify-email fora do "Confirmando…" no next dev
task: -
spec: none (tarefa direta)
branch: fix/dev-runtime-resilience (proposta, não criada)
epic: -
updated: 2026-11-28 11:43
---

# Pipeline: resiliência de runtime em dev e sem Firebase

| etapa   | status  | quando           | artefato        | resumo (1 linha) |
|---------|---------|------------------|-----------------|------------------|
| analyze | done    | 2026-11-28 10:54 | analyze/plan.md | A: `subscribeToIdTokenState` deixa de lançar sem `NEXT_PUBLIC_FIREBASE_*` fora de dev (notifica `null`, `warn` único) e as ações lançam `AuthClientNotConfiguredError` com `code` `auth/client-not-configured`, traduzido nos 3 idiomas; só `packages/auth/client.ts` muda, `provider.tsx` intocado. B: `/verify-email` lê o resultado da promessa de `mutateAsync` num hook colocado em `verify-email/(hooks)/`, porque o StrictMode solta o observador da mutation; 2 ocorrências, `EmailLinkCompletion` não é afetado. Testes Vitest de unidade e de componente em StrictMode; o `/test` mede o estado final pelo DOM em N cargas, com controle negativo em `48c4995` |
| develop | done    | 2026-11-28 11:12 | develop/handoff.md | A: `client.ts` decide por `resolveClientConfig`; sem configuração fora de dev as assinaturas avisam uma vez e notificam `null`, as ações lançam `AuthClientNotConfiguredError` traduzido nos 3 idiomas. B: `useActionCodeOutcome` lê a promessa de `mutateAsync`. Vermelho registrado (boundary em jsdom, 6/20 presos em StrictMode); gates verdes; smoke do build da landing sem variáveis em 5 cargas e toast nos 3 idiomas. Desvio: teste da mensagem foi para `apps/app` |
| review  | done    | 2026-11-28 11:15 | review/review.md | Nada bloqueante. Corrigido: configuração parcial do cliente em produção sai em `console.error` (todas vazias seguem em `warn`). Provider, `useActionCodeOutcome` e o teste reescrito de `/verify-email` conferidos por leitura. Gates estáticos verdes. Branch atual inválida; proposta `fix/dev-runtime-resilience`. Commits pendentes de aprovação |
| test    | done    | 2026-11-28 11:43 | test/report.md | 14 de 14 critérios passaram. Controle negativo em `48c4995`: tela de erro em 22 de 22 cargas; branch: hero em 22 de 22, um `warn` por carga. Parcial: um `console.error` com os 3 nomes. Toast traduzido nos 3 idiomas, 0 requisição ao Firebase. `/verify-email` em `next dev` e `next start`: cartão em até 3,4 s, 1 `POST` por link, reabrir dá erro. 2 testes reforçados |
| observe | pending | -                | -               | - (opcional)     |

## Notas

- Tarefa direta, sem spec. Fecha o item 3 da segunda leva de `specs/BACKLOG.md` e o candidato
  `verify-email-strict-mode-pending` de `specs/reference/AUDIT.md`.
- Pré-requisito de infra: nenhum. O `/test` usa o emulador e um `git worktree` de `48c4995` como controle negativo,
  removido no fim.
- Nenhum arquivo deste plano está alterado no working tree por outra tarefa.
