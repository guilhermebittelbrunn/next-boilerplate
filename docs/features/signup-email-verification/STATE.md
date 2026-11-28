---
slug: signup-email-verification
title: Confirmação do e-mail por código no cadastro
task: -
spec: signup-email-verification
branch: feat/signup-email-verification (proposta, não criada)
epic: -
updated: 2026-11-28 10:39
---

# Pipeline: confirmação do e-mail por código no cadastro

| etapa   | status  | quando           | artefato        | resumo (1 linha) |
|---------|---------|------------------|-----------------|------------------|
| analyze | done    | 2026-11-28 07:56 | analyze/plan.md | Variante (a), código só no cadastro: coleção `emailVerificationCode` (id = UID, hash com salt, 10 min, 5 tentativas, 60 s e 5 envios por hora em transação, valendo sem Arcjet); 3 rotas sob `/auth/email-verification/code` com o ator real; recusa `AUTH_EMAIL_VERIFICATION_REQUIRED` no guard comum lendo o `UserRecord` fresco; tela `/confirm-email` sob `(authenticated)` com desvio no layout comum, no onboarding e no convite; cadastro emite o primeiro código; landing leva à app; modo degradado sem Resend igual a hoje e testado; 6 perguntas com a opção adotada |
| develop | done    | 2026-11-28 09:46 | develop/handoff.md | Slice completo (SDK, API, design system, e-mail, app, landing, i18n): coleção `emailVerificationCode` com hash e limites em transação, 3 rotas, recusa no guard comum, tela `/confirm-email` com desvio no layout, onboarding e convite; modo degradado testado; `isEmailEnabled` movido para `packages/email/enabled.ts` (desvio); gates verdes, emulador 304/304 |
| review  | done    | 2026-11-28 10:40 | review/review.md | Volta 2: endereço longo com `[overflow-wrap:anywhere]` e teto por hora em minutos com o texto do limite. Volta 1: desvios 1-3 confirmados como correção; segurança e modo degradado conferidos por leitura; `EMAIL_VERIFICATION_CODE_CONFIRM_FAILED` no lugar do texto de link (V7) e parágrafo sobre contas antigas no `PRE-PRODUCTION.md`; ROPA §4 em aberto; plano de 18 commits com `git add -p` em `utils.ts`, `SECURITY.md` e `PRE-PRODUCTION.md` |
| test    | done    | 2026-11-28 10:39 | test/report.md  | Volta 2: endereço longo cabe a 390 px (`scrollWidth` 390) e o teto mostra "Reenviar em 50 min" com a mensagem nos 3 idiomas, claro e escuro; suíte verde (`pnpm test` 15/15, `app` 1486); fluxo 12 mostra "E-mail alterado" em `next start` e fica preso só em `next dev`, também em `main`, registrado como `verify-email-strict-mode-pending` |
| observe | pending | -                | -               | - (opcional)     |

## Notas

- Plano feito em rodada autônoma do `/cycle`, sem perguntar. As seis perguntas em aberto do plano já trazem a
  opção adotada e o porquê. O `status` da spec em `specs/` não foi alterado.
- Pré-requisitos manuais de infra, que não reprovam a entrega: domínio verificado na Resend antes de preencher
  `RESEND_*` em produção (com o recurso, isso passa a travar o cadastro) e a publicação das regras do Firestore
  que o `docs/PRE-PRODUCTION.md` §1 já cobra. Nenhuma regra nova.
- O `/test` lê o código no emulador gravando o desafio direto no Firestore com um código conhecido (receita na
  seção 9 do plano). O código não sai em log em nenhum ambiente. A entrega real do e-mail fica como não
  verificada.
- `/develop`: arquivos compartilhados com outras tarefas da rodada (precisam de `git add -p`):
  `translations/packages/shared/utils.ts`, `docs/SECURITY.md` (a contagem de rotas cai no mesmo hunk de
  `docs-truth-sweep`) e `docs/PRE-PRODUCTION.md`. Detalhe no `develop/handoff.md`.
- Arquivos em contenção com `auth-session-hygiene`, ainda sem commit nesta rodada:
  `apps/web/__tests__/signUpAnalytics.test.tsx` (será editado aqui) e `packages/auth/provider.tsx` (só lido).
- `/review`: branch atual `guilhermebittelbrunn/claude-feat-cycle-backlog` recusada pelo regex; proposta
  `feat/signup-email-verification`, a criar quando os commits forem aprovados. O teste de rota alterado na
  revisão (`authEmailVerificationCodeRoute.test.ts`) não foi rodado aqui: é o primeiro item do `/test`.
- `/test`: teste de componente novo para `EMAIL_VERIFICATION_CODE_CONFIRM_FAILED` em
  `apps/app/__tests__/confirmEmailClient.test.tsx`. Entrega real pela Resend e a sugestão do código no teclado do
  celular ficam como não verificadas. Repro e correção sugerida dos três defeitos no `test/report.md`.
- `/review` volta 2: corrigidos os defeitos 1 (endereço longo vazando a 390 px) e 2 (teto por hora como
  "Reenviar em 2997 s") do `test/report.md`, com 5 testes de componente que falham sem a correção. O defeito 3
  (troca de e-mail) está com outro revisor. Detalhe em `review/review.md`, seção "Volta 2".
- `/test` volta 2: medido sobre `next build && next start` da app. A troca de e-mail presa em `next dev` existe em
  `48c4995` (worktree à parte, removido) e virou tarefa direta candidata em `specs/reference/AUDIT.md`, num hunk
  próprio. Entrega real pela Resend e sugestão do código no teclado do celular seguem não verificadas.
- `/review` volta 3: `confirmEmailClient.test.tsx` deixou de depender da consulta no cliente para o primeiro
  render (status no cache, como a hidratação faz); 10/10 em sequência e 24/24 em paralelo. Seção "Volta 3" do
  `review/review.md`.
