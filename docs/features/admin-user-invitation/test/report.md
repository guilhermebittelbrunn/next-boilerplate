# QA: convite de usuário pelo admin

Nenhum defeito encontrado. A segunda rodada percorreu o painel do admin no navegador, a chegada ao painel depois do aceite e o cadastro sem e-mail configurado.

## Testes executados

| O quê | Resultado |
|---|---|
| `userInvitation.emulator.test.ts` (novo) | 10/10 |
| `organizationInvitation.emulator.test.ts` | 8/8 |
| `pnpm turbo run lint typecheck test --concurrency=2` (orquestrador) | verde; api 3519, sdk 66, i18n 108; `web` 592/592 sozinha, depois de 7 falhas sob carga |
| `pnpm check` (orquestrador) | limpo |
| Biome no teste novo | limpo |

Fecho da segunda rodada, com a carga da máquina entre 300 e 500: `api` 3519/3519; `app` 2280/2281 e `web` 587/592 na suíte inteira. As 6 falhas foram em `entitiesListSelection.test.tsx` e `headerSession.test.tsx`, arquivos que esta feature não toca, e os dois passaram 11/11 rodando sozinhos com tempo limite maior. Os demais pacotes passaram e `pnpm check` saiu limpo. `pnpm test` da raiz não terminou verde nesta máquina.

Na segunda rodada, `pnpm --filter api typecheck` saiu com 0 e `userInvitation.emulator.test.ts` passou 10/10 sobre a versão final do arquivo, contra emuladores em portas próprias. A suíte `test:emulator` inteira não rodou.

O teste novo é o único caro: transação, consumo concorrente, `Timestamp` para o TTL e devolução do convite só se provam contra o Firestore. As rotas e telas já tinham testes unitários e não ganharam outros.

## Verificar no `/test`

| # | Veredito |
|---|---|
| 1 | Confirmado: dois `accept` simultâneos, um 201 e um 400 |
| 2 | Confirmado pela API: após 61 s o link antigo responde 400 e o novo 200; cancelado responde 400 |
| 3 | Confirmado no convite: ao trocar para inglês a URL vira `/en/...` com o mesmo `token` e o formulário continua. `/reset-password`: 🔒 |
| 4 | 🔒 |
| 5 | Confirmado pela API: 400 `VALIDATION_FAILED` e o convite continua válido. Tela: 🔒 |
| 6 | Confirmado: comum chega em `/pt-br` e admin em `/pt-br/admin`. Cartão intermediário piscando: 🔒, o observador se perdeu na navegação |
| 7 | 🔒 |
| 8 | 🔒 |
| 9 | 🔒 (`web build` não rodou) |
| 10 | Confirmado: `preview` e `accept` respondem `USER_INVITATION_INVALID` |
| 11 | Confirmado: cancelado só pelo teclado, o foco fica no botão "Mais ações" da linha seguinte |
| 12 | 🔒 |
| 13 | 🔒 |
| 14 | Confirmado em 390 px escuro (pt-br, en, es): página sem rolagem lateral (`scrollWidth` 390), tabela rola dentro da própria caixa. Medido com 4 convites, não 15. Lista em 390 px claro: 🔒 |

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

Primeira rodada, tela de aceite: em pt-br, título "Crie sua senha", e-mail, validade, dois campos e o botão "Criar senha e entrar", que vence a tela. Vista em claro, escuro e 390 px no escuro; em inglês, "Create your password".

Segunda rodada, painel do admin:

- Lista (1280 px, claro e escuro): linhas de convite com o selo "Convite pendente", "Vale até ..." na coluna de último acesso, sem chave de ativo. O botão "Novo" vence a tela.
- Menu do convite: "Reenviar convite" e "Cancelar convite". Reenvio antes de 60 s mostra "Este convite acabou de ser enviado. Espere um minuto para reenviar." seguido do código do erro.
- Cancelar: confirmação "Cancelar este convite?" com o e-mail, `DELETE` 204 e a linha some.
- Cadastro por convite: texto "O link vale 7 dias", e-mail, nome e tipo, nenhum campo de senha, botão "Enviar convite", que vence a tela. O envio voltou para a lista com `POST` 201 e um e-mail capturado.
- O nome longo parou no limite do campo e quebrou em várias linhas, assim como o e-mail longo.
- 390 px, escuro, pt-br, en e es: lista e cadastro traduzidos, página com 390 px de largura, itens do menu com 32 px de altura.
- Sem `RESEND_FROM` e `RESEND_TOKEN`: o cadastro mostra "Senha" e "Confirmar senha" com o botão "Salvar", `POST /users` responde 201, a conta aparece na lista e o menu do convite pendente só oferece "Cancelar convite".

Quatro prints enviados ao board (lista e cadastro, claro e escuro). Os arquivos em `test/e2e/` são ignorados pelo git.

## Sugestões de design

- Em 1280 px a tabela com convites mede 1056 px numa caixa de 951 px, e a coluna "Ações" só aparece rolando para o lado. O texto "Vale até ..." com data e hora alarga a coluna de último acesso. Não bloqueia, porque a coluna é alcançável. A largura sem convites não foi medida para comparar.
- O `impeccable`, o `sloplint` renderizado e a conferência de `prefers-reduced-motion` não rodaram.

## Ambiente

Cada rodada subiu o próprio ambiente em portas próprias, sem usar serviço de outra sessão. Na segunda: emuladores (Firestore 27611, Auth 27612, Storage 27613), `api` 27621, `app` 27622 e captura de e-mail em 27623, com `admin@example.com` semeado e contas `qa-*@example.com` só no emulador. Nenhum e-mail real saiu. Os processos foram encerrados por PID, as portas conferidas livres, as sessões `agent-browser` próprias fechadas e os temporários removidos. A carga da máquina passou de 200 durante a medição, então os tempos de resposta observados não dizem nada sobre o produto.
