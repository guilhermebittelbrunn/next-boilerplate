# QA: convite de usuário pelo admin

Nenhum defeito encontrado no que foi medido. O painel do admin não foi percorrido no navegador, por prazo e carga da máquina (load acima de 30).

## Testes executados

| O quê | Resultado |
|---|---|
| `userInvitation.emulator.test.ts` (novo) | 10/10 |
| `organizationInvitation.emulator.test.ts` | 8/8 |
| `pnpm turbo run lint typecheck test --concurrency=2` (orquestrador) | verde; api 3519, sdk 66, i18n 108; `web` 592/592 sozinha, depois de 7 falhas sob carga |
| `pnpm check` (orquestrador) | limpo |
| Biome no teste novo | limpo |

A execução dos 18 testes de emulador foi anterior a três ajustes de estilo no arquivo novo (constantes e formatação). O `tsc` da `api` apontou um erro de tipo no arquivo novo (`"common"` no lugar de `UserType.COMMON`), já corrigido; o typecheck não rodou de novo depois da correção, e os testes de emulador também não. A suíte `test:emulator` inteira não rodou nesta etapa.

O teste novo é o único caro: transação, consumo concorrente, `Timestamp` para o TTL e devolução do convite só se provam contra o Firestore. As rotas e telas já tinham testes unitários e não ganharam outros.

## Verificar no `/test`

| # | Veredito |
|---|---|
| 1 | Confirmado: dois `accept` simultâneos, um 201 e um 400 |
| 2 | Confirmado pela API: após 61 s o link antigo responde 400 e o novo 200; cancelado responde 400 |
| 3 | Confirmado no convite: ao trocar para inglês a URL vira `/en/...` com o mesmo `token` e o formulário continua. `/reset-password`: 🔒 |
| 4 | 🔒 |
| 5 | Confirmado pela API: 400 `VALIDATION_FAILED` e o convite continua válido. Tela: 🔒 |
| 6 | 🔒. No navegador, após o envio a tela mostrou "Account created"; a chegada ao painel não foi observada |
| 7 | 🔒 |
| 8 | 🔒 |
| 9 | 🔒 (`web build` não rodou) |
| 10 | Confirmado: `preview` e `accept` respondem `USER_INVITATION_INVALID` |
| 11 | 🔒 |
| 12 | 🔒 |
| 13 | 🔒 |
| 14 | Parcial: aceite em 390 px, escuro, `scrollWidth` 390. Lista com 15 convites e nomes longos: 🔒 |

## Também medido pela API

Anônimo 401, comum 403, `POST /users` com e-mail configurado 409 `USER_INVITATION_REQUIRED`, reenvio antes de 60 s 429, e-mail com conta 409, login após o aceite bem-sucedido, cancelar id inexistente 404.

## Lacunas herdadas

| Lacuna | Veredito |
|---|---|
| Teste de emulador das transações | Fechada |
| `usersListInvitations.test.tsx` | Aberta |
| Troca de formulário após `USER_INVITATION_REQUIRED` | Aberta |
| Aceite com `VALIDATION_FAILED`, login ou sessão recusados (tela) | Aberta |
| `LanguageSwitcher` mantém `token` e `oobCode` | Aberta como teste; `token` conferido no navegador |
| Log `user-invitation-accept-failed` sem o endereço | Aberta |
| Passada das skills de design e `impeccable` | Aberta |

## Evidências do navegador

Só a tela de aceite. Em pt-br: título "Crie sua senha", e-mail `qa-resend@example.com`, validade, dois campos e um botão primário, "Criar senha e entrar", que é o que vence a tela. Vista em claro, escuro e 390 px no escuro. Em inglês, "Create your password". Três prints enviados ao board; os arquivos em `test/e2e/` são ignorados pelo git. Sem e-mail configurado, lista, cadastro, cancelar e reenviar pela interface: validação visual não executada, por prazo.

## Ambiente

Subidos por esta etapa, em portas próprias: emuladores (Firestore 18611, Auth 18612, Storage 18613), `api` 18621, `app` 18622 e um servidor local que capturou os e-mails em 18623 (`RESEND_BASE_URL`). Nenhum serviço de outra sessão foi usado, nem e-mail real enviado. Os dados criados viviam só no emulador. Processos encerrados por PID ao final. O arquivo temporário de configuração do Vitest foi removido.
