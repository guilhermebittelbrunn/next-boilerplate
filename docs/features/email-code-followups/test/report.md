# Relatório de QA: pendências do código de confirmação do e-mail

Branch `fix/cycle-backlog-2026-12-01` (não protegida). Escopo: o diff da feature (rota `DELETE /users/[id]`, cinco
testes da `api`, hook `useEmailVerificationCode` e o teste dele, registro 4 de `docs/ROPA.md`). As mudanças em
`specs/` e os planos de outras features ficaram fora.

Veredito: aprovado. 11 de 11 critérios ✅, nenhum defeito de produção encontrado.

## Cobertura

| comando | resultado |
|---------|-----------|
| `pnpm turbo run test typecheck --filter=api --filter=app` (antes do teste novo) | 14/14 tasks, todas do cache; `api` 167 arquivos / 2587 testes; `app` 187 / 1694; i18n 7 / 67 |
| `pnpm test` (raiz, com `JAVA_HOME=/opt/homebrew/opt/openjdk@21`) | 15/15 tasks, 14 do cache; `api:test:emulator` 16 arquivos / 348 testes rodou de verdade; `web` 355, `e2e` 41, pacotes todos verdes |
| `npx vitest run __tests__/confirmEmailClient.test.tsx __tests__/useEmailVerificationCode.test.tsx` (na `apps/app`) | 2 arquivos / 25 testes |
| mesmo filtro com a invalidação do hook trocada por um no-op, depois restaurada | os 2 casos novos falham, o que prova que eles dependem da mudança |
| `npx biome check apps/app/__tests__/confirmEmailClient.test.tsx` | sem erro |
| `pnpm turbo run test typecheck --filter=app` (depois do teste novo) | 10/10 tasks; `app` 187 arquivos / 1696 testes; typecheck ok |

Não usei `--force`: o cache não deu motivo de suspeita, e o `pnpm check` completo já tinha sido medido no `/review`
(1338 arquivos). Desta etapa só mudou um arquivo de teste, conferido com o Biome direto.

### Teste criado

`apps/app/__tests__/confirmEmailClient.test.tsx`, um `it.each` com dois casos: a tela parte do estado sem código e
com envio livre, o envio volta `429` (`EMAIL_VERIFICATION_CODE_RECENTLY_SENT` ou `EMAIL_VERIFICATION_CODE_SEND_LIMIT`)
e o `GET` de status devolve a espera. O teste confere o botão desabilitado com "Reenviar em N s" ou "Reenviar em 50
min", um único envio, uma única leitura do status e o toast traduzido. Fecha a lacuna "transição do botão depois do
`invalidateQueries` sem teste de componente", que antes só o browser cobria.

## Critérios de aceite

| # | critério | status | meio |
|---|----------|--------|------|
| 1 | Exclusão pelo admin apaga o documento do código | ✅ | rota com mock + e2e no emulador |
| 2 | Recusas não tocam no documento | ✅ | rota com mock |
| 3 | Falha do purge não muda a resposta | ✅ | rota com mock |
| 4 | Suítes que importam a rota seguem verdes | ✅ | suíte da `api` |
| 5 | ROPA declara a coleção do código | ✅ | leitura contra o mapper e o documento do emulador |
| 6 | ROPA descreve a retenção real | ✅ | leitura + e2e da exclusão pelo admin |
| 7 | ROPA cita o e-mail do código na Resend | ✅ | leitura |
| 8 | Limite atingido em outra aba atualiza o botão | ✅ | hook + componente (novo) + e2e |
| 9 | Outros erros do envio não refazem o status | ✅ | hook |
| 10 | Clique repetido no envio | ✅ | e2e + componente existente |
| 11 | Tela nos três idiomas, temas e larguras | ✅ | e2e |

O texto completo, no formato §9.1, está em `criterios-aceite.md`.

## Decisões de custo de teste

- `DELETE /users/[id]`: nenhum teste novo. A rota com mock em `usersAdminArchiveAccess.test.ts` já cobre a ordem, as
  seis recusas e a falha do purge. O `purge` do `BaseRepository` não mudou, então um teste com emulador não provaria
  nada além disso; medi o caminho real uma vez pelo e2e (item 6 abaixo).
- Hook `useEmailVerificationCode`: o teste do develop (4 casos) cobre a invalidação e os erros que não invalidam.
- `ConfirmEmailClient`: um teste de componente novo, na faixa barata (jsdom, mocks nas bordas), para a ligação entre
  a invalidação e o botão.
- ROPA: documento, sem teste.

Nenhum teste da faixa cara foi criado.

## Verificar no `/test`

1. **Botão vira "Reenviar em N" depois de `RECENTLY_SENT`, sem recarregar: confirmado.** Com a tela aberta no estado
   livre ("Enviar código" habilitado), gravei no emulador um documento com `lastSentAt` agora, que é o que o envio da
   outra aba deixa. Ao clicar, a tela mostrou o toast "Acabamos de enviar um código. Espere um minuto para pedir
   outro." e trocou para o campo do código com o botão "Reenviar em 58 s" desabilitado. Em en, "Resend in 57 s" e
   "We just sent a code. Wait a minute before asking for another.".
2. **O mesmo para `SEND_LIMIT`: confirmado.** Com `sendsInWindow` em 5 e a janela aberta há 10 minutos, o clique deu o
   toast "Você pediu códigos demais. Espere para pedir outro.", o botão "Reenviar em 50 min" desabilitado e a mesma
   frase como aviso abaixo dele. Em es: "Reenviar en 50 min" e "Pediste demasiados códigos. Espera para pedir otro.".
3. **Sem laço de requisições: confirmado.** Em cada recusa a aba de rede registrou um `POST /auth/email-verification/code`
   `429` e um `GET` `200`, e nada mais nos segundos seguintes. No caso de 60 s esperei a contagem zerar: o botão
   voltou a "Reenviar código" habilitado e a lista de requisições continuou com as mesmas duas.
4. **Três idiomas, light e dark, 390 px e desktop: confirmado.** pt-br em dark (cerca de 500 px) e em light a 390 px,
   en em light a 1280 px, es em dark a 390 px. Em todas, `scrollWidth` igual à largura da janela, o e-mail mascarado
   quebra dentro do cartão e o rótulo do botão cabe numa linha. O botão desabilitado fica em cinza de baixo contraste
   nos dois temas, o mesmo tratamento de antes; o elemento que vence a tela é o botão "Confirmar", em `--primary`.
5. **Dois cliques rápidos geram uma requisição: confirmado.** O `dblclick` do `agent-browser` no "Enviar código"
   (es, com o teto atingido) gerou um único `POST`.
6. **`DELETE /users/[id]` do admin com documento no emulador: confirmado.** Com o token do `admin@example.com` do seed,
   o `DELETE` do perfil da conta de QA respondeu `204` com corpo vazio. O documento `emailVerificationCode/{uid}`
   passou de 200 para 404, o perfil ganhou `deletedAt`, a conta no Auth ficou `disabled: true` e a trilha recebeu um
   `user.delete` para o perfil. O log da API não teve `admin-user-delete-code-purge-failed`.

## Evidências e2e

A prova é o texto acima. Os prints em `test/e2e/` são descartados pelo `.gitignore`:
`01-livre-ptbr.png`, `02-recently-sent-ptbr.png`, `03-send-limit-ptbr.png`, `04-recently-sent-en-light-desktop.png`,
`05-send-limit-es-dark-390.png`, `06-recently-sent-ptbr-light-390.png`.

Como reproduzi os estados: a API rodou com `RESEND_TOKEN` e `RESEND_FROM` de mentira, só para ligar a exigência do
código. As duas recusas acontecem antes de qualquer envio, então nenhum e-mail saiu. O envio automático do cadastro
tentou a Resend com o token falso, falhou e liberou o documento, que é o estado livre de onde parti. Os estados de
"outra aba enviou" e "teto atingido" foram gravados direto no documento do emulador, com o mesmo formato que o
repositório escreve.

Observação fora do diff: os toasts de erro terminam com "(Código do erro: <requestId>)". É o comportamento do
`handleClientError` em toda a app, não desta mudança. Também não percorri foco por Tab nem `prefers-reduced-motion`,
porque nenhum componente mudou.

## Ambiente do e2e

Todas as portas estavam livres no início (3000, 3001, 3002, 3003, 9099, 8080, 4001, 9199), então nada do usuário foi
reutilizado. Subi `pnpm emulators` (JDK 21), rodei o seed da `api`, e subi `api` (3002) e `app` (3000) com o
ambiente que `apps/e2e/support/stackEnv.ts` monta para o emulador. No fim matei os três pelos PIDs guardados e
conferi 3000, 3002, 9099, 8080, 4001, 9199, 4400, 4500 e 9150 vazias. O `pnpm test` da raiz subiu e derrubou o
próprio emulador depois disso, e as portas seguiram livres.

Nenhuma rota ou página de debug foi criada. Os scripts de apoio ficaram fora do repositório.

## Lacunas

- Transição do botão depois do `invalidateQueries` sem teste de componente: fechada, com o teste novo e o e2e.
- Purge contra o Firestore real sem teste com emulador: continua sem teste automatizado, fora de escopo pelo mesmo
  motivo do review (o `purge` do `BaseRepository` não mudou). O caminho foi medido uma vez no e2e.
- Herdadas do handoff como achados de backlog, fora de escopo aqui: o `DELETE` do admin não apaga `userSecondFactor`,
  a confirmação pelo link não apaga o documento do código e a ROPA não cita `userSecondFactor`.

## Estado de dev alterado

Nada em projeto Firebase real. A conta `qa-email-code-followups@example.com` existiu só no emulador e morreu com o
processo; a senha não foi gravada em nenhum arquivo. Nenhuma conta nova vai para `docs/PRE-PRODUCTION.md`.
