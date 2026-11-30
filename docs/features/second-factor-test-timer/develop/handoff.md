# Handoff do develop: temporizador do input-otp nos testes da app

Tarefa só de teste, na `apps/app`. Nenhum código de produção, contrato, rota ou chave de i18n mudou.

## Blueprint → arquivos

| Item do plano | Arquivo | O que mudou |
|---------------|---------|-------------|
| §10.1 | `apps/app/vitest.setup.ts` | `afterAll` que espera 100 ms quando existe `<style id="input-otp-style">` no documento. Ver o desvio abaixo. |
| §10.2 | `apps/app/__tests__/inputOtpTeardownMarker.test.tsx` (novo) | Monta `InputOTP` do design system, chama `cleanup()` e confere que o `<style>` continua no `<head>`. |
| §10.3 | `apps/app/__tests__/confirmEmailClient.test.tsx` | Sai a constante `INPUT_OTP_SETTLE_MS = 80` e a espera do `afterEach`; o `cleanup()` explícito antes de restaurar `window.location` fica. |

Os outros três arquivos de §1.2 não mudaram.

## Desvios do plano

**1. O `afterAll` do blueprint quebrava a suíte (corrigido).** O §10.1 chamava `document.getElementById` sem checar se `document` existe. A `apps/app` tem um arquivo com `// @vitest-environment node` (`__tests__/nextConfigImages.test.ts`), e lá o hook lançava `ReferenceError: document is not defined` em `vitest.setup.ts:15`. Medição: `pnpm --filter app test` → `Test Files 1 failed | 185 passed (186)`, com `nextConfigImages.test.ts` como a suíte reprovada. A condição passou a ser `typeof document !== "undefined" && document.getElementById(...) !== null`. Depois da correção: `186 passed (186)`, `1688 passed`.

**2. O teste de guarda faz mais que o blueprint.** Ele chama `cleanup()` antes de conferir e verifica que o pai do `<style>` é `document.head`. Isso prova a premissa do §7.1 (a marca sobrevive ao desmonte), e não só que ela é injetada na montagem.

## Premissas do plano conferidas

- **(a) O `afterAll` do setup roda uma vez por arquivo.** `vitest.config.mts` usa `setupFiles: ["./vitest.setup.ts"]` com o pool padrão do Vitest 4 (`^4.0.3`). Instrumentei o hook com um `process.stdout.write` temporário (já removido; `grep -c DBG vitest.setup.ts` → `0`) e rodei 3 arquivos. Saíram três linhas, uma por arquivo: `inputOtpTeardownMarker` com `marker=true`, `panelTitles.test.ts` com `marker=false` e `secondFactorChallenge` com `marker=true`.
- **(b) O id bate com a 1.4.2 e a marca persiste após o `cleanup`.** O bundle instalado (`input-otp@1.4.2.../dist/index.mjs`) contém `document.getElementById("input-otp-style")` e `c.id="input-otp-style"`, e `function ht(r){let s=setTimeout(r,0),e=setTimeout(r,10),u=setTimeout(r,50);...}` está lá. A persistência depois do `cleanup` está provada pelo teste de guarda, que passa.
- **(c) O hook roda antes do teardown do ambiente.** Na mesma instrumentação, as três linhas mostraram `window=object` dentro do `afterAll`, ou seja, com o `jsdom` ainda de pé.
- **Prova negativa da guarda.** Troquei temporariamente o id no teste novo para `input-otp-style-renamed` e rodei: `Tests 1 failed`, `AssertionError: expected null not to be null`. Restaurei o arquivo (`grep -c renamed` → `0`).

## Validação

| Comando | Resultado |
|---------|-----------|
| `NODE_ENV=test npx vitest run` nos 4 arquivos de §1.2 + o novo + `nextConfigImages.test.ts` (em `apps/app`) | `Test Files 6 passed`, `Tests 47 passed` |
| Laço do §11 com `secondFactorChallenge.test.tsx`, 8 execuções | 8 de 8 com `Tests 7 passed`, `fails=0`. Load de 1 min entre 3,55 e 4,11, abaixo dos 10 que a auditoria pede. |
| `pnpm --filter app test` | `Test Files 186 passed (186)`, `Tests 1688 passed`, sem `Errors` |
| `pnpm --filter app typecheck` | exit 0 |
| `pnpm check` | exit 0, `Checked 1336 files ... No fixes applied.` |
| `pnpm biome check` nos 3 arquivos | `No fixes applied.` |

Paridade de i18n não se aplica: nenhuma chave mudou.

## A verificar no `/test`

- **O laço do §11 com 20 execuções e load acima de 10.** Medi só 8, com load abaixo de 4,2, condição em que nem a versão sem correção costuma falhar. Repro: o laço do §11, com `pnpm turbo run test --force` em outro terminal para subir o load, registrando o `uptime`.
- `pnpm turbo run test --filter=app --force` verde (rodei `pnpm --filter app test`, sem turbo).
- `git diff --stat` restrito a `apps/app/vitest.setup.ts` e `apps/app/__tests__/`. Na árvore de trabalho também aparecem `specs/BACKLOG.md` e `specs/reference/AUDIT.md`, que vieram do `/spec --sync` anterior e não desta etapa.

## Lacunas de teste conhecidas

- Nenhum teste prova diretamente que o `afterAll` impede o `ReferenceError`; a falha original é rara demais para um teste determinístico. A cobertura é a guarda da marca mais o laço sob carga.
- Os dois testes do `packages/design-system` continuam com a espera por teste, fora de escopo pelo plano.
