---
slug: admin-user-view-shortcut
title: Atalho "Ver conta" na lista de usuários do admin
task: -
spec: admin-user-view-shortcut
branch: feat/app-layout-single-domain
epic: -
updated: 2026-12-17 22:55
---

# Pipeline: atalho "Ver conta" na lista de usuários do admin

| etapa   | status  | quando           | artefato        | resumo (1 linha) |
|---------|---------|------------------|-----------------|------------------|
| analyze | done    | 2026-12-17 22:10 | analyze/plan.md | Item "Ver conta" (`EyeIcon`, entre Editar e Arquivar) só em linha `COMMON`, desativado incluso; chama `setPanelEnvironment(COMMON, alvo)`, a mesma troca do seletor de Ambiente, com um `push` para `commonHomePath` (`/{locale}` no `split`, `/{locale}/dashboard` no `single`); helper `impersonationTargetOf` compartilhado com o seletor; auditoria `impersonation.session` gravada pelo guard sem mudança; chave `viewAccount` nos 3 idiomas; zero API, SDK, env ou infra; 6 decisões tomadas sem perguntar |
| develop | done    | 2026-12-17 22:18 | develop/handoff.md | Item "Ver conta" só em linha `COMMON` chamando `setPanelEnvironment(COMMON, impersonationTargetOf(record))`; helper compartilhado com o seletor; chave `viewAccount` nos 3 idiomas; frase na regra 3 da `AUTH-PANEL.md`; 2 testes novos (11 casos) e mock do hook em 3 existentes; app 2004 testes, typecheck, paridade e `pnpm check` verdes; sem desvio |
| review  | done    | 2026-12-17 22:30 | review/review.md | Sem bloqueante; a API recusa alvo admin, o próprio admin e escrita sob impersonação, e o guard grava a auditoria; 1 nit corrigido (`cleanup` repetido no teste novo); `pnpm check` e typecheck verdes; 10 itens para o `/test`, a auditoria ponta a ponta primeiro; plano com 7 commits |
| test    | done    | 2026-12-17 22:55 | test/report.md  | 12 de 15 critérios ✅ nos dois modos em build de produção: menu real, destino, cookies, seletor no primeiro paint, somente leitura (POST/DELETE 403 `AUTH_REQUEST_IMPERSONATION_READ_ONLY`), auditoria com 1 linha por janela; 3 ❌ fora do diff, reproduzidos pelo seletor sem o atalho (voltar não redireciona, alvo inválido sem fallback, gatilho do `split` sobre o sino a 390 px); app 2004 testes, paridade 74, `turbo run test` 14/14; `pnpm e2e` não rodou (8080 de outra sessão) |
| observe | pending | -                | -               | - (opcional)     |

## Notas

- Triagem por pedido direto: o usuário pediu esta spec ao rodar o `/cycle` nesta branch em 2026-12-17, e ela foi para
  `in-progress` sem passar por `approved`.
- A branch é a mesma de `app-layout-single-domain`, `single-layout-top-navigation`, `landing-session-awareness` e
  `kickoff-app-layout-decision`. O destino no `single` (`commonHomePath`) só existe aqui.
- Plano feito em rodada autônoma do `/cycle`. As perguntas em aberto trazem a opção adotada, a descartada e o motivo,
  no fim do `analyze/plan.md`.
- Divergência do texto da spec (pergunta 1): a spec cita `setImpersonatedUser`; o plano usa `setPanelEnvironment`, que
  chama o mesmo método do store e navega direto, sem depender do redirect do layout do admin.
- O `/develop` precisa ajustar os 3 testes existentes da lista de usuários com um `vi.mock` do `useAuthRequestPanel`.
- Nenhum pré-requisito manual de infra. Nada vai para `docs/PRE-PRODUCTION.md`.
- `/test` não alterou código nem testes. Os três ❌ do relatório (§6) não vêm desta feature e ficam como follow-up para quem
  for dono do painel; o D3 (`max-w-[55vw]` do gatilho móvel) já está em `origin/main`.
