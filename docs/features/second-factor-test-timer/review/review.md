# Revisão: temporizador do input-otp nos testes da app

Rodada autônoma do `/cycle`, sem ninguém na tela. Escopo: o diff do working tree em 2026-11-30 15:25, com dois
assuntos. O código da tarefa são os três arquivos de teste da `apps/app` e os artefatos desta pasta. O segundo assunto é
a auditoria do backlog (`specs/BACKLOG.md`, `specs/reference/AUDIT.md`), deixada pelo `/spec --sync` anterior; dela
revisei só links e segredos, porque não é código.

## Branch

> Atualização: a feature `email-code-daily-cap` entrou na mesma branch antes dos commits. O nome decidido passou a ser
> `feat/email-code-daily-cap`, e o plano de commits válido é o da branch inteira, em
> `docs/features/email-code-daily-cap/review/review.md`. O nome e o plano abaixo ficam como registro desta revisão.

- Atual: `guilhermebittelbrunn/claude-cycle-remaining-backlog-2`. O regex do padrão
  `<project>/<type>/<title>` reprova: o prefixo `guilhermebittelbrunn` não é projeto. A branch não tem upstream e não
  tem commit à frente de `origin/main` (`git log origin/main..HEAD` vazio).
- Decidido: **`app/test/second-factor-test-timer`**, que passa no regex (`branch OK`). O código é só teste da `app`;
  a auditoria do backlog entra na mesma PR como commit separado, do mesmo jeito que as PRs #85 e #86 levaram a sua.
- A branch **não foi criada nem renomeada** nesta rodada: o `/cycle` não mexe em branch e o usuário não está presente.
  Na aprovação dos commits, a partir da branch atual:

  ```bash
  git switch -c app/test/second-factor-test-timer
  ```

  `git branch -m app/test/second-factor-test-timer` também serve, já que a branch atual não tem remoto nem commit
  próprio.

## Revisão: `apps/app` (testes) + `specs/` (sanidade)

### 🔴 Bloqueante

Nenhum.

### 🟡 Atenção

Nenhum.

### 🟢 Sugestão / nit

- `apps/app/vitest.setup.ts:7`: o comentário cita a versão `1.4.2` e os prazos `0/10/50 ms`. Se a dependência subir e
  mudar os prazos, o texto fica velho sem que nada reprove. O teste de guarda só cobre o id do `<style>`, não o maior
  prazo. Sem ação: o comentário explica o porquê da espera (exceção legítima de `.claude/rules/code-comments.md`), e o
  número da versão diz a quem atualizar a lib onde reconferir.
- `apps/app/__tests__/inputOtpTeardownMarker.test.tsx:9-20`: mais uma cópia do `NoopObserver`. O plano tirou essa
  duplicação de escopo de propósito. Sem ação.

### ✅ OK

- O hook roda antes do teardown do ambiente. Isso confere com a configuração lida: `vitest.config.mts` não define
  `pool`, `isolate` nem `sequence.hooks`, então vale o padrão do Vitest 4 (`forks`, ambiente isolado por arquivo). Hooks
  de `setupFiles` fazem parte da execução do arquivo, e o ambiente só é desmontado depois dela. A instrumentação do
  handoff (`window=object` dentro do `afterAll`) bate com isso.
- Ordem dos hooks: com `sequence.hooks: "stack"` (padrão), o `afterAll` do setup, registrado primeiro, roda por último,
  depois de qualquer `afterAll` do próprio arquivo. A espera acontece no ponto mais tardio possível.
- `typeof document !== "undefined"` (`vitest.setup.ts:16`) cobre o único arquivo com `@vitest-environment node`
  (`__tests__/nextConfigImages.test.ts`). Achei só esse com `grep -l vitest-environment apps/app/__tests__`.
- 100 ms contra o maior prazo de 50 ms: o bundle instalado tem `function ht(r){let s=setTimeout(r,0),e=setTimeout(r,10),u=setTimeout(r,50);return[s,e,u]}`,
  e o callback não agenda novos temporizadores. Os prazos do Node vencem em ordem, e o de 50 ms do último teste foi
  agendado antes do `setTimeout(…, 100)` do hook, então vence antes, com qualquer carga. A margem não depende de folga
  de relógio.
- Nenhum dos quatro arquivos que montam o campo usa `vi.useFakeTimers` (grep vazio). Se algum deixasse timer falso
  ligado no fim, o `setTimeout` do hook nunca resolveria e o arquivo cairia no `hookTimeout`.
- Remoção da espera por teste em `confirmEmailClient.test.tsx:210-216`: os temporizadores do teste N agora podem
  disparar durante o teste N+1. O callback (`dist/index.mjs`) lê `l.current` com guarda de `null`, chama os setters de
  um componente já desmontado, e o React 19 ignora isso sem aviso enquanto o `window` existe. Não há estado
  compartilhado que o callback toque: ele só dispara `input` no próprio `<input>`, que já saiu do DOM. O `mock` de
  `input-otp` no topo do arquivo continua forçando `pushPasswordManagerStrategy="none"`.
- O `cleanup()` explícito antes de restaurar `window.location` ficou (`confirmEmailClient.test.tsx:211`), e a ordem
  importa ali: o componente desmonta antes de o `location` trocar.
- Teste de guarda (`inputOtpTeardownMarker.test.tsx`): monta o `InputOTP` real do design system, desmonta e confere que
  o `<style id="input-otp-style">` segue no `<head>`. Se a lib trocar o id ou parar de deixar a marca, o setup deixaria
  de esperar em silêncio, e esse teste reprova antes.
- Nenhum código de produção, contrato do SDK, rota, `error.code`, chave de i18n ou prop de componente mudou. Raio de
  impacto: os cerca de 186 arquivos de teste da `apps/app` passam pelo setup; só os que montam o campo pagam os 100 ms.
- `specs/BACKLOG.md` e `specs/reference/AUDIT.md`: todos os links relativos e âncoras resolvem (script que confere
  arquivo e slug de cabeçalho, sem saída de erro). Varredura por senha, token, chave e e-mail real: nada.
- Artefatos de `docs/features/second-factor-test-timer/`: sem segredo. As ocorrências de "senha" no `plan.md` são o
  nome da opção `pushPasswordManagerStrategy`.

### 👁 Verificar no `/test`

- **A afirmação que sustenta a tarefa: o `ReferenceError: window is not defined` não volta sob carga.** O handoff mediu
  8 execuções com load abaixo de 4,2, condição em que nem a versão sem correção falhava; a auditoria reproduziu a falha
  com load entre 17 e 21. Repro: o laço do §11 do plano, 20 execuções de
  `apps/app/__tests__/secondFactorChallenge.test.tsx`, com `pnpm turbo run test --force` em outro terminal para subir o
  load, registrando `uptime` e procurando `Errors` na saída de cada execução.
- **`confirmEmailClient.test.tsx` segue verde sem a espera por teste**, incluindo rodar em ordem aleatória
  (`npx vitest run __tests__/confirmEmailClient.test.tsx --sequence.shuffle`), para confirmar que temporizador de um
  teste não interfere no seguinte.
- **`pnpm turbo run test --filter=app --force` verde**, sem `Errors` (o handoff rodou `pnpm --filter app test`, fora do
  turbo).
- **Prova negativa da guarda**, que o handoff fez e reverteu: trocar o id esperado no teste novo e ver a reprovação.
  Basta reconferir que o arquivo atual tem `input-otp-style` (sem `renamed`).

## Correções aplicadas

Nenhuma. Não encontrei problema no código que pedisse edição.

## Lacunas de teste

- Nenhum teste prova direto que o `afterAll` impede o `ReferenceError`. **Continua aberta**, e fica assim: a falha é
  rara e depende de carga, e a cobertura possível é a guarda da marca mais o laço sob carga do `/test`.
- Os dois testes do `packages/design-system` com espera por teste. **Fora de escopo**, como o plano decidiu.

## Decisões em aberto

1. Nome da branch: `app/test/second-factor-test-timer`, a criar com `git switch -c` na aprovação dos commits.
   Recomendação: aceitar. A alternativa sem projeto (`test/second-factor-test-timer`) só se justifica com dois apps no
   diff, e aqui o segundo assunto é `specs/`, não app.

## Gates

| Comando | Resultado |
|---------|-----------|
| `pnpm check` | exit 0, `Checked 1336 files in 1736ms. No fixes applied.` |
| `pnpm --filter app typecheck` | exit 0 |
| Paridade de i18n | não se aplica, nenhuma chave mudou |
| Suíte de testes | não rodada aqui (é do `/test`); o handoff registra `186 passed (186)`, `1688 passed` |

## Plano de commits

Ordem: código, auditoria, artefatos. Sem spec, então não há `docs(specs): close`.

1. `test(app): wait for input-otp timers before jsdom teardown`
   - `apps/app/vitest.setup.ts`
   - `apps/app/__tests__/inputOtpTeardownMarker.test.tsx`
   - `apps/app/__tests__/confirmEmailClient.test.tsx`
2. `docs(specs): sync backlog after PR #86`
   - `specs/BACKLOG.md`
   - `specs/reference/AUDIT.md`
3. `docs(features): second-factor-test-timer`
   - `docs/features/second-factor-test-timer/STATE.md`
   - `docs/features/second-factor-test-timer/analyze/plan.md`
   - `docs/features/second-factor-test-timer/develop/handoff.md`
   - `docs/features/second-factor-test-timer/review/review.md`

Título de PR sugerido: `test(app): wait for input-otp timers before jsdom teardown`.

Commits realizados: _(preenchido pelo orquestrador)_
