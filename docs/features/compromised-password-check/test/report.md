# Recusar senha comum ou vazada: relatório de QA

Veredito: aprovada. Não achei defeito no produto. Ficaram sem verificação a primeira senha no navegador, o `pnpm e2e` e o build de produção.

## Cobertura

| Comando | Resultado |
|---|---|
| `pnpm turbo run lint typecheck test --continue` (sem `--force`) | 34 de 35 na primeira passada, com `lint` reprovando arquivos temporários da sessão; repetido sem eles (com `//#test:scripts`), 36 de 36 |
| `pnpm check`, depois de apagar os temporários | 1.974 arquivos, sem erro |
| `api` | 250 arquivos, 3.520 testes |
| `app` | 265 arquivos, 2.275 testes |
| `web` | 66 arquivos, 594 testes |
| `shared` / `internationalization` | 161 e 108 testes |
| `test:emulator` (JDK 21, emuladores em portas alternativas, config temporária já apagada) | 565 de 566; `creditTransactions.emulator.test.ts` falhou em "dois débitos simultâneos" (rodada 2) e passou 5 de 5 rodando sozinho. O diff não toca em créditos |

A primeira rodada do turbo teve `@repo/shared#test` falhando por `Timeout starting forks runner` com a máquina carregada; na segunda passou.

Testes criados:

- `apps/api/__tests__/compromisedPassword.test.ts` (2): senha comum recusada sem chamar o serviço; lista ativa com a consulta desligada.
- `apps/api/__tests__/pwnedPasswordsTimeout.test.ts` (1): `fetch` real contra um servidor local que manda o cabeçalho e não termina o corpo. Desiste em cerca de 2 s com `TimeoutError`.

Nenhum dos dois precisa de emulador ou app de pé. As cinco rotas e as seis telas já tinham testes do diff.

Lacunas herdadas do review:

| Lacuna | Veredito |
|---|---|
| `signal` e corpo que trava | fechada |
| Senha comum recusada sem chamar a consulta | fechada |
| Variável em `false` junto com a recusa pela lista | fechada, na função que as cinco rotas usam |

## Verificar no `/test`

| # | Item | Veredito |
|---|---|---|
| 1 | Corpo que trava | confirmado por teste com `fetch` real; o cadastro em si com 2 s a mais não foi cronometrado no app rodando |
| 2 | Redefinição no emulador | confirmado: 8 recusas com o mesmo link, depois senha aceita, tela "Senha alterada" e login pela API do emulador |
| 3 | Seis telas, temas, 390 px, idiomas | confirmado em cinco (cadastro web e app, redefinição, troca, admin). Primeira senha: não verificada no navegador |
| 4 | Primeira senha em conta só Google | impossível neste ambiente: a janela do emulador não concluiu o login sob o `agent-browser`. O código chama `reauthenticateWithProvider` dentro da `mutationFn`, então cada tentativa reabre a janela (leitura) |
| 5 | Troca recusada mantém a sessão | confirmado: recarreguei e a aba Segurança continuou aberta |
| 6 | "Voltar" durante o envio | confirmado (R1): com o envio atrasado em 3 s, a tela foi para a lista, a resposta foi 400 e nenhum toast apareceu |
| 7 | Login de conta antiga com senha comum | confirmado: conta criada no emulador com "12345678" entrou e caiu no onboarding |
| 8 | Log da API | confirmado nos fluxos feitos: senhas digitadas e o hash de "12345678" sem ocorrência nos logs de `api`, `app` e `web`. A consulta não roda contra o emulador, então o log de falha foi conferido só em teste |
| 9 | Lista fora do navegador | confirmado nos bundles de desenvolvimento (83 arquivos de `app`, 36 de `web`, nenhum com a entrada procurada) e sem import fora de `apps/api`. `pnpm build` não rodou |
| 10 | `PWNED_PASSWORDS_ENABLED="false"` | confirmado por teste; não subi a API sem emulador |
| 11 | Consulta real | confirmado: uma senha vazada fora da lista voltou `true` e um UUID voltou `false` (teste temporário, apagado) |
| 12 | `pnpm e2e` e `test:emulator` | `test:emulator` rodou (acima). `pnpm e2e` não rodou: usa o Firestore na 8080, ocupada por outro processo |

## Critérios de aceite

Texto completo em [`criterios-aceite.md`](criterios-aceite.md).

| Critério | Status | Meio |
|---|---|---|
| Recusa nos cinco pontos | PASS | rota; e2e em quatro |
| Maiúsculas ignoradas, espaço conta | PASS | unit |
| Lista sem rede e sem variável | PASS | unit |
| Vazada fora da lista | PASS | unit e serviço real |
| Serviço fora do ar ou lento | PASS | rota e unit |
| Consulta desligável | PASS | unit |
| Motivo no campo, 3 idiomas | PASS | e2e em cinco telas; primeira senha só em jsdom |
| Link de redefinição preservado | PASS | e2e |
| Troca mantém sessão | PASS | e2e |
| Primeira senha em conta Google | não coberto no navegador | jsdom e rota |
| Autorização e posse | PASS | testes de rota existentes |
| Senha antiga continua entrando | PASS | e2e |
| Nada sensível no log | PASS | e2e e unit |
| Lista fora do navegador | PASS | bundles de desenvolvimento |
| Tema e tela pequena | PASS | e2e |
| Saída durante o envio | PASS (limite confirmado) | e2e na criação pelo admin |

## O que foi observado

- Em todas as telas percorridas: `aria-invalid` só no campo da senha nova, foco nele com os 8 caracteres selecionados, `aria-describedby` com a mensagem, nenhum toast, rolagem horizontal 0 px.
- Textos: "Essa senha é muito comum ou já apareceu em vazamentos de dados. Escolha outra. (Código do erro: …)" e os equivalentes em en e es.
- Contraste da mensagem: 6,38:1 no claro e 6,28:1 no escuro. Anel vermelho de foco visível.
- Linhas da mensagem: 3 nos cartões de cadastro e redefinição em desktop, 4 em 390 px, 5 na troca de senha em 1280 px (coluna de 266 px).
- Dez prints enviados ao board (cinco telas, claro e escuro). As cópias em `test/e2e/` são ignoradas pelo git.

## Impeccable

Fiz o roteiro de `audit` à mão, com as medições acima e sem o lançador da skill, e só para o estado de recusa.

| Dimensão | Nota (0 a 4) |
|---|---|
| Acessibilidade | 4 |
| Performance (sem animação nova) | 4 |
| Tema | 4 |
| Responsivo | 3 |
| Anti-padrões | 3 |

Nenhum P0 ou P1. O elemento que vence cada tela continua sendo o botão principal; o erro fica junto do campo.

### Sugestões de design

- P3: o identificador da requisição ocupa até duas das cinco linhas e quebra no meio em telas estreitas. É a decisão R2 da revisão.

## Ambiente

Subi `api` (3102), `app` (3100), `web` (3101) e emuladores de Auth (9299), Firestore (8280) e Storage (9399), com variáveis de emulador e sem `.env`. Encerrei por PID e as portas ficaram livres. Os processos em 3002 e 8080 não foram tocados. No fim rodei `agent-browser close --all`, que travou; matei só esse comando, e os daemons de outras sessões continuavam de pé. Os dados de QA existiam só no emulador.

## O que falta testar

- Primeira senha em conta Google, num navegador comum (passo 6 do roteiro).
- `pnpm e2e` (roda no CI) e `pnpm build`.
- Teclado virtual e toque em aparelho real.
