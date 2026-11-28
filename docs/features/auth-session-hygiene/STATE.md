---
slug: auth-session-hygiene
title: Higiene da sessão no login (header depois da recusa, POST duplicado, função sem chamador)
task: -
spec: none (tarefa direta)
branch: fix/auth-session-hygiene (proposta, a criar na aprovação dos commits)
epic: -
updated: 2026-11-28 09:40
---

# Pipeline: higiene da sessão no login

| etapa   | status  | quando           | artefato        | resumo (1 linha) |
|---------|---------|------------------|-----------------|------------------|
| analyze | done    | 2026-11-28 07:15 | analyze/plan.md | Três itens sem API nova nem i18n: os formulários de login deixam de gravar o `Authorization` e o `ClientLayout` da landing segue o `accessToken` (some na recusa); o provider grava o cookie uma vez por ID token (1 `POST` por login, exceto o Google da app, que fica em 2); `getMergedUserFromIdToken` sai com o teste; 4 testes novos de componente; sem infra |
| develop | done    | 2026-11-28 07:42 | develop/handoff.md | Formulários de login sem escrita de `Authorization`, `ClientLayout` da landing seguindo o `accessToken`, provider com uma gravação por ID token e `getMergedUserFromIdToken` removida; 4 arquivos de teste novos que falham contra `HEAD`; `signUpAnalytics.test.tsx` teve a asserção do header invertida (desvio); gates de app/web/api/auth verdes |
| review  | done    | 2026-11-28 09:40 | review/review.md | Volta 3: a tela de troca de e-mail presa em "Confirmando" não é do provider (StrictMode do `next dev` + `mutate` em `useEffect`, igual com o provider de `main`; backlog `verify-email-strict-mode-pending`), sem mudança de código. Volta 2: o defeito do `/test` (SSO tardio da carga zerando o `accessToken` da landing logada) corrigido no provider com um contador por evento do observador, que também fecha a gravação depois de deslogar; 3 casos novos em `authProviderSessionWriteOnce` (2 falham sem a correção); app 1438, web 346, auth 219 verdes, as 6 suítes do provider sem diff; typecheck e `pnpm check` limpos; volta 1 sem bloqueante, mas a leitura do `ClientLayout` errou a janela; 6 commits propostos, nenhum feito |
| test    | done    | 2026-11-28 09:01 | test/report.md  | Volta 2 depois da correção do provider (`idTokenEventRef`): landing logada manda `Authorization` (2/2 com `custom-token` atrasado, 3/3 no login frio); recusa faz 1 `POST` em qualquer tempo e não deixa cookie (F9); F8 sem header; F1, F2, F3, F5, F6 = 1 e F4 = 2; SSO app para landing com header; E2E 16/16; `pnpm test` 15/15. Volta 1 tinha ficado `blocked` |
| observe | pending | -                | -               | - (opcional)     |

## Notas

- Tarefa direta, sem spec. Junta os itens 5, 6 e 7 da fila autônoma de `specs/reference/AUDIT.md` (`:415-417`):
  `auth-header-after-refused-session`, `session-post-dedupe` e `remove-unused-merged-user-from-id-token`.
- A contagem do backlog ("três `POST` por login na app") está desatualizada desde a PR #74: o `/test` de
  `app-auth-refused-session-reload-loop` mediu dois. É essa a linha de base.
- Nenhum arquivo previsto tem mudança não commitada de outra tarefa desta rodada (conferido em 2026-11-28 07:15).
- Pré-requisito de infra: nenhum externo. O `/test` usa o emulador do Firebase e o JDK 21 locais.
- O `review = done` foi marcado na rodada autônoma do `/cycle`, sem commit: os seis commits do plano em
  `review/review.md` esperam a aprovação do usuário, e a branch `fix/auth-session-hygiene` só é criada nessa hora.
