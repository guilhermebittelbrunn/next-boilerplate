# Relatório de QA: teto diário de envios do código de confirmação

Rodada autônoma do `/cycle`, 2026-11-30. Branch `guilhermebittelbrunn/claude-cycle-remaining-backlog-2` (não
protegida; o nome final `feat/email-code-daily-cap` é decidido pelo `/review` e ainda não foi criado). Nada foi
commitado. A mesma branch carrega `second-factor-test-timer`, testada no `/test` dela; aqui não se remede o que é
só daquela tarefa.

Resultado: 13 de 14 critérios aprovados, 1 não verificado (personificação, fora do diff). Nenhum defeito de
produção no escopo da feature. Um achado de UX anterior à feature vai como follow-up.

## Cobertura

| comando | resultado |
|---------|-----------|
| `pnpm --filter api test` | 167 arquivos, 2.585 testes, todos passando (2.581 do handoff mais os 4 novos) |
| `pnpm --filter app test` | 186 arquivos, 1.690 testes, todos passando |
| `pnpm --filter @repo/shared test` | 8 arquivos, 125 testes, todos passando |
| `pnpm --filter @repo/internationalization test` | 7 arquivos, 67 testes, `parity.test.ts` (2) passando |
| `pnpm turbo run test` (com cache, sem `--force`) | `Tasks: 14 successful, 14 total`, `Cached: 3 cached`, 5 min 49 s |
| `JAVA_HOME=/opt/homebrew/opt/openjdk@21 pnpm turbo run test:emulator` | `api:test:emulator` 16 arquivos, 348 testes; `emailVerificationCode.emulator.test.ts` 4 testes passando, com as duas asserções novas |
| `pnpm --filter api typecheck` | sem erro |
| `pnpm check` | `Checked 1337 files … No fixes applied.` |

O gate da tarefa anterior não foi remedido: o `/test` de `second-factor-test-timer` registrou a suíte da app em
186/186 sem `Errors`, e a rodada acima bate com esse número.

### Testes criados

Quatro casos em `apps/api/__tests__/emailVerificationCode.test.ts`, todos de função pura (`evaluateIssue`):

- "closes the daily window at the exact instant it ends": diária cheia aberta há exatamente 24 h dá `allowed` com
  `sendsInDailyWindow: 1`; aberta há 24 h menos 1 ms dá `limit-reached` com `retryAfterSeconds: 1`.
- "closes the hourly window at the exact instant it ends": janela por hora cheia aberta há exatamente 60 min abre
  uma janela nova com 1.
- "allows the next send once the whole Retry-After of a full day has passed": recusa com 72.000 s e, no instante
  `now + Retry-After`, aceita com `sendsInDailyWindow: 1`.
- "lets 39 sends through in about seven hours across the turn of the daily window, then waits for the new one to
  end": simula 1 envio, espera até 20 h 01 min depois e envia sempre que permitido, pulando o `Retry-After` quando
  recusado. Mede 39 envios em exatamente 7 h 03 min (19 no fim da primeira janela, 20 na seguinte) e a recusa
  seguinte até o fim da nova janela diária.

Contraprova: trocar `now.getTime() < endsAt` por `<=` em `windowIsOpen` derruba os quatro casos. O arquivo de
produção foi restaurado byte a byte (`cmp` idêntico) antes de seguir.

## Decisões de custo de teste

- `evaluateIssue` (borda exata, rajada, `Retry-After` inteiro): unitário basta. É função pura e o tempo é
  parâmetro. O emulador não provaria nada a mais e não acerta o milissegundo, porque a latência da chamada empurra
  o `now` para depois da borda.
- Mapper e rota: já cobertos por `emailVerificationCodeMapper.test.ts` e `authEmailVerificationCodeRoute.test.ts`
  (fixture com os campos novos, `limit-reached` vira 429 com `Retry-After`). Nenhum teste novo.
- Persistência do documento antigo pela transação: nenhum teste permanente novo da faixa cara. O teste de emulador
  que já existe prova que um documento novo grava `dailyWindowStartedAt` como `Timestamp` e `sendsInDailyWindow: 1`.
  O caso do documento antigo foi medido uma vez contra o emulador na passada e2e (abaixo). Um teste permanente
  exercitaria o mesmo `tx.set` do documento inteiro que o teste existente já cobre.
- Tela: `confirmEmailClient.test.tsx` já cobre "Reenviar em 20 h" e "Reenviar em 50 min". A transição com a página
  aberta foi vista no browser; não entrou teste novo, porque o `countdownLabel` é a mesma comparação nos dois lados
  da borda.

## Verificar no `/test` (lista do `review.md`)

| item | veredito | medição |
|------|----------|---------|
| 429 do teto diário com `Retry-After` perto de 72.000 | ✅ confirmado | `POST` com `sendsInDailyWindow: 20`, diária aberta há 4 h, por hora vencida: `429`, corpo `{"error":{"code":"EMAIL_VERIFICATION_CODE_SEND_LIMIT"}}`, `Retry-After: 71999`. Documento intacto depois (`sendsInDailyWindow` 20). O `GET` logo depois devolve `resendAvailableAt` 20 h à frente |
| Documento antigo sem os campos novos | ✅ confirmado | Antes: `dailyWindowStartedAt` e `sendsInDailyWindow` ausentes, `sendsInWindow: 2`. `POST` respondeu `200 {"data":{"sent":true,…}}`. Depois: `dailyWindowStartedAt` como `timestampValue` igual ao `lastSentAt`, `sendsInDailyWindow` `integerValue "1"`, `sendsInWindow` 3 na janela por hora em andamento |
| `test:emulator` com as asserções novas | ✅ confirmado | 16 arquivos, 348 testes; o arquivo do código de confirmação passa os 4 testes |
| Tela no teto diário | ✅ confirmado | "Reenviar em 20 h" / "Resend in 20 h" / "Reenviar en 20 h", `disabled`, com a mensagem neutra nos 3 idiomas, claro e escuro, 375 e 1280 px |
| Teto por hora mostra "Reenviar em 50 min" | ✅ confirmado | `POST` respondeu `429` com `Retry-After: 3000`. Tela: "Reenviar em 50 min" / "Resend in 50 min" / "Reenviar en 50 min", desabilitado, com a mensagem do limite |
| Borda exata da janela diária | ✅ confirmado | Unitário no milissegundo (acima). No emulador, diária gravada 24 h atrás com 20 envios: `POST` respondeu `200`, documento com `dailyWindowStartedAt` em `now` e `sendsInDailyWindow: 1`. Pela UI, o mesmo estado mostra "Enviar código" habilitado, e o clique gravou as duas janelas com 1 |

## Evidências e2e

A conta de QA `qa-email-code-daily-cap@example.com` foi criada no emulador de Auth, com perfil `common` e e-mail
não confirmado. Os estados do documento `emailVerificationCode/{uid}` foram gravados pela API REST do emulador. A
API rodou com `RESEND_FROM`/`RESEND_TOKEN` fictícios e `RESEND_BASE_URL` apontando para um servidor local que
responde `200` a `POST /emails`, então nenhum e-mail saiu da máquina (3 envios registrados no servidor local).

Varredura: 3 estados × 3 idiomas × claro/escuro × 375/1280 px, 36 cenários, medidos no DOM.

- Teto diário: botão "Reenviar em 20 h" (en "Resend in 20 h", es "Reenviar en 20 h"), `disabled`, 36 px de
  altura, 295 px de largura a 375 px e 376 px no desktop, `white-space: nowrap`, sem overflow do conteúdo
  (`scrollWidth <= clientWidth`) e sem rolagem horizontal da página. Mensagem abaixo: "Você pediu códigos demais.
  Espere para pedir outro." / "You asked for too many codes. Wait before asking for another." / "Pediste
  demasiados códigos. Espera para pedir otro."
- Teto por hora: "Reenviar em 50 min" (en "Resend in 50 min", es "Reenviar en 50 min"; um cenário leu 49 min
  porque o relógio virou durante a varredura), mesmas medidas, mesma mensagem.
- Normal (código vivo): "Reenviar em N s" contando até "Reenviar código" / "Resend code", botão fantasma de 32 px,
  texto "O código vale por 10 minutos." / "The code is valid for 10 minutes." / "El código es válido por 10
  minutos."
- Transição de horas para minutos com a página aberta, espera inicial de 3.605 s: de 17:03:09 a 17:03:12
  "Reenviar em 2 h", a partir de 17:03:13 "Reenviar em 60 min", sem recarregar.
- Envio pela UI depois da diária vencida: "Enviar código" leva à tela do código, com "Reenviar em 57 s" 4 s
  depois e o documento com as duas janelas em 1.
- O que vence a tela (pergunta 5 do gate): no estado de limite, o botão primário de largura total; a mensagem
  neutra fica logo abaixo em texto pequeno e o prazo está no próprio botão.
- Tema: no claro, botão primário azul com texto claro; no escuro, azul mais claro com texto escuro. Desabilitado,
  o botão fica com `opacity: 0.5`, estilo do design system que este diff não mudou.

Prints em `test/e2e/01-…png` a `14-…png`, descartados pelo `.gitignore`. Nenhum mostra dado de pessoa real; o
endereço aparece mascarado (`q•••p@example.com`).

## Ambiente do e2e

Todas as portas estavam livres no início (3000, 3002, 4001, 4400, 4500, 8080, 9099, 9150, 9199, 4599). Subi,
cada um no próprio grupo de processos:

- `pnpm emulators` (auth, firestore, storage) com JDK 21;
- `next dev -p 3002` da API e `next dev -p 3000` da app, com o ambiente de emulador que
  `apps/e2e/support/stackEnv.ts` monta (mais as três variáveis da Resend na API);
- o servidor local que imita a Resend, na porta 4599.

Derrubei os quatro grupos pelo PID guardado e conferi com `lsof`: todas as portas acima voltaram vazias. A sessão
do `agent-browser` foi fechada. O `test:emulator` sobe e derruba os próprios emuladores e também deixou as portas
livres. Os scripts de apoio ficaram fora do repositório; o `git status` final é o do início, mais
`test/criterios-aceite.md`, `test/report.md` e o arquivo de teste alterado.

## Lacunas

| lacuna | origem | veredito |
|--------|--------|----------|
| Transição de horas para minutos com a página aberta | handoff, review | fechada no browser (2 h para 60 min em tempo real) |
| Rajada na virada da janela diária | handoff, review | fechada por teste unitário: 39 envios em 7 h 03 min, depois espera |
| Borda exata da janela | review | fechada por teste unitário (diária e por hora) e confirmada no emulador |
| Personificação nas rotas do código | critério de autorização | continua aberta: sem teste de rota e fora do diff; o código resolve o ator real (`resolveVerificationCodeActor`) |

## Follow-up (fora do escopo, comportamento anterior à feature)

Aba desatualizada: com a tela carregada num estado livre e o teto atingido por fora (outra aba), o clique em
"Send code" recebe `429 EMAIL_VERIFICATION_CODE_SEND_LIMIT`, o toast mostra a mensagem neutra e o botão continua
"Send code" habilitado. O `onError` do `sendCodeMutation` em `useEmailVerificationCode.ts` não invalida o status em
`429`, e o arquivo não está no diff. Antes, a mensagem dizia "na última hora"; agora não traz prazo nenhum, então a
pessoa só vê quanto esperar depois de recarregar. Sugestão: invalidar `codeStatus` quando o erro for
`EMAIL_VERIFICATION_CODE_SEND_LIMIT` ou `EMAIL_VERIFICATION_CODE_RECENTLY_SENT`.

## Estado de dev alterado

Nenhum. A conta e os documentos de QA existiram só no emulador e sumiram com o processo. Nada foi criado em
projeto Firebase real, então nenhuma conta entra no `docs/PRE-PRODUCTION.md`. A senha da conta de emulador foi
gerada na hora e não foi gravada no repositório.
