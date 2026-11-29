---
slug: social-sign-in-providers
title: Login com GitHub e Microsoft, ligados por configuração
task: -
spec: social-sign-in-providers
branch: feat/cycle-remaining-specs
epic: -
updated: 2026-11-28 23:10
---

# Pipeline — Login com GitHub e Microsoft, ligados por configuração

| etapa   | status  | quando           | artefato        | resumo (1 linha) |
|---------|---------|------------------|-----------------|------------------|
| analyze | done    | 2026-11-28 22:05 | analyze/plan.md | GitHub e Microsoft por env da API; a API recebe o ID token do Firebase e lê `sign_in_provider`, e o Google passa pelo mesmo `signInWithProvider` |
| develop | done    | 2026-11-28 22:38 | develop/handoff.md | `POST/GET /auth/sign-in/provider` com ID token do Firebase; botões GitHub/Microsoft por env da API; senha definível por qualquer provedor vinculado |
| review  | done    | 2026-11-28 23:10 | review/review.md | Sem bloqueante; texto pt-br trocado para "com {provider}"; docs corrigidas: a variável esconde o botão e recusa esta rota, mas não impede sessão com o provedor ligado no console |
| test    | done    | 2026-11-28 23:10 | test/report.md  | 15 ✅ / 0 ❌ / 4 🔒 (account-exists só em projeto real, CSP e OAuth reais, flaky de `api#test` não reproduzido); claim `github.com`/`microsoft.com` medido no emulador com 200; `pnpm test` verde |
| observe | pending | -                | -               | - (opcional)     |

## Notas
- Rodada autônoma do `/cycle`: as decisões estão em "Perguntas em aberto" do plano, já adotadas.
