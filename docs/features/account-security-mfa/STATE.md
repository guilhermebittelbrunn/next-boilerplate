---
slug: account-security-mfa
title: Segundo fator (TOTP) com códigos de recuperação (fatia 3 de MFA, sessões e política de senha)
task: -
spec: account-security-mfa
branch: feat/cycle-remaining-specs
epic: -
updated: 2026-11-29 00:56
---

# Pipeline: segundo fator com códigos de recuperação (fatia 3 de `account-security-mfa`)

| etapa   | status  | quando           | artefato        | resumo (1 linha) |
|---------|---------|------------------|-----------------|------------------|
| analyze | done    | 2026-11-28 23:14 | analyze/plan.md | TOTP próprio na API (`node:crypto`, sem dependência nova), ligado por `AUTH_SECOND_FACTOR_KEY`; a sessão fica pendente no registro da fatia 2 até o desafio, então a API recusa tudo e `sessionPOST` não grava o cookie; tela de desafio na app cobre senha, social e link por e-mail; 10 códigos de recuperação com HMAC e uso único; painel na aba Segurança; Identity Platform descartado (provisionamento, sem TOTP no emulador, sem códigos de recuperação) |
| develop | done    | 2026-11-28 23:55 | develop/handoff.md | TOTP RFC 6238 na API com segredo em AES-256-GCM e 10 códigos de recuperação em HMAC, sessão pendente recusada por todo guard, desafio na app, painel na aba Segurança; desvios: chave trocada também tranca os códigos de recuperação, falha fechada na leitura da sessão, "Cancelar" avisa a API pelo bearer; teste de emulador escrito e não rodado (JDK 17) |
| review  | done    | 2026-11-29 02:10 | review/review.md | Sem bypass achado; corrigidos limite por conta, login recente, entrega dos códigos no `enable`, aviso de chave malformada, corrida do verify e contagens do `SECURITY.md`. Retorno do `/test` (rodada 1): A1 corrigido (código de recuperação isento da espera da conta, que também zera na troca e na redefinição de senha) e D1 corrigido (foco no título do diálogo de ativação) |
| test    | done    | 2026-11-29 00:56 | test/report.md  | Reteste aprovou as correções de A1 (recuperação passa durante a espera e zera o contador; trocar e redefinir a senha zeram a espera) e D1 (foco no título do diálogo, Tab preso dentro); corrigido `accountAuditTrail.test.ts`, que quebrou com o A1; `pnpm test` da raiz 15/15; 26 critérios: 24 ✅, 2 🔒 (download fora do Chrome, Arcjet real) |
| observe | pending | -                | -               | - (opcional)     |

## Notas

- Plano feito em rodada autônoma do `/cycle`, que levou todas as specs restantes pelo pipeline e com isso resolveu a decisão estacionada E12 a favor de implementar a fatia 3 aqui.
- O histórico da fatia 1 (política de senha), que ocupava esta pasta, foi movido para `password-policy/` com `mv`. O `STATE.md` de lá segue com `review: in-progress`, defasagem já registrada pela auditoria; a fatia 2 está em `docs/features/account-active-sessions/`.
- As oito perguntas em aberto já vêm com a opção adotada. A principal é a P1: a abordagem escolhida deixa um risco residual (a REST do Identity Toolkit aceita o ID token do primeiro fator para trocar a senha ou apagar a conta), registrado na seção 6.3 do plano.
- Pré-requisitos manuais de infra estão na seção 12 do plano; nenhum bloqueia a entrega.
- Um teste exige o emulador (transação do desafio sob concorrência); os demais são Vitest com mock.
