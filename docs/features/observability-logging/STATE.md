---
slug: observability-logging
title: "Observabilidade, fatia 2: coletor de erro opt-in e ruído de desconexão"
task: -
spec: observability-logging
branch: feat/cycle-remaining-specs
epic: -
updated: 2026-11-28 21:59
---

# Pipeline — Observabilidade, fatia 2: coletor de erro opt-in e ruído de desconexão

| etapa   | status  | quando           | artefato        | resumo (1 linha) |
|---------|---------|------------------|-----------------|------------------|
| analyze | done    | 2026-11-28 21:05 | analyze/plan.md | `SENTRY_DSN` opcional nos 3 apps, envio por `fetch` no protocolo de envelope (sem SDK, sem dependência), sem a mensagem do erro; `webhook-handler-failed` vira alerta; cliente desconectado vira `[request] aborted` sem stack nem envio |
| develop | done    | 2026-11-28 21:25 | develop/handoff.md | coletor por envelope conferido na doc do Sentry (4 correções ao plano: id de projeto string, `sentry_secret`, `logentry`, sem `stacktrace` vazio); `[request] aborted`; alerta no webhook; build da `api` não medido por falta de service account |
| review  | done    | 2026-11-28 21:30 | review/review.md | sem bloqueante; DSN com `%` inválido derrubava boot e webhook (corrigido), doc dizia que nenhum id de usuário sai (o caminho leva), coletor entrou no `ROPA.md` (registro 12); branch `feat/cycle-remaining-specs` criada do HEAD |
| test    | done    | 2026-11-28 21:59 | test/report.md  | 12 ✅, 0 ❌, 1 🔒 (coletor real); envelope, timeout de 2 s, coletor fora do ar e edge medidos contra servidor de captura local; a resposta de erro espera o coletor até 2 s (aceito na D7); 9 testes novos para DSN com `%` inválido e frames; sem defeito de produção |
| observe | pending | -                | -               | - (opcional)     |

## Notas

- **Segunda passada pela mesma pasta.** Os artefatos da fatia 1 (PR #15: log estruturado, request id,
  readiness) estão em `fatia-1/`, com o `STATE.md` antigo. Foram movidos com `mv`, não `git mv`, para não
  deixar nada no índice antes do plano de commits. As etapas seguintes escrevem nos caminhos padrão
  (`develop/handoff.md`, `review/review.md`, `test/`).
- Plano feito em rodada autônoma do `/cycle`. O pedido de levar todas as specs restantes pelo pipeline
  resolve a E1 a favor de implementar o coletor aqui. O item 13 da fila antiga
  (`request-aborted-log-noise`) entra junto, como a auditoria registrou.
- Sete perguntas em aberto, todas com a opção adotada (§14 do plano), e dez decisões tomadas sem
  perguntar, cada uma com a alternativa descartada (§13). Nenhuma bloqueia o `/develop`.
- **Pré-requisitos manuais de infra** (§11 do plano): conta num coletor compatível com Sentry,
  `SENTRY_DSN` nos três projetos de produção, regra de alerta no coletor e DPA/região em
  `SUBPROCESSORS.md`. O `/develop` não consegue cumpri-los e o `/test` marca 🔒, sem reprovar.
- Diff sem superfície visual: o `/test` não abre browser. A prova de envio é contra um servidor HTTP local
  de captura, com rota-sonda temporária que precisa ser apagada no fim (§8 do plano).
- O formato de envelope do Sentry foi descrito sem ler a página do protocolo nesta rodada (referência não
  lida na §1.6). O `/develop` confere antes de fechar o builder.
- Branch `feat/cycle-remaining-specs` criada pelo `/review` a partir do HEAD; a anterior estava fora do padrão. Nada commitado.
