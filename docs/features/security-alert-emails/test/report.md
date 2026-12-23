# Avisos de segurança da conta por e-mail: relatório de QA

Branch `feat/security-alert-emails`. Critérios em `criterios-aceite.md`.

**Resultado:** um defeito de layout no template. O corte de MVP da spec foi entregue por inteiro, e o resto passou em
execução. Placar dos critérios: 17 ✅, 1 ❌, 1 🔒.

## Defeito

**O título do aviso estoura a tela do celular quando a conta não tem nome de exibição.**

- Onde: `packages/email/templates/security-alert.tsx:84`, o título com `break-words`.
- Reprodução: cadastrar por `POST /auth/sign-up` (que não grava nome), confirmar o e-mail, trocar a senha e abrir o HTML
  capturado em 375 px. Com `maria.oliveira.qa@example.com`, `scrollWidth` mede 450. Com 26 caracteres, 417. Com um
  endereço de 137 caracteres, 1917, e o desktop também estoura.
- Causa: `overflow-wrap: break-word` não reduz a largura mínima do conteúdo, e o layout do e-mail é feito de tabelas,
  que crescem junto. Endereços com hífen quebram no hífen e escapam.
- Correção sugerida, medida sobre o HTML renderizado: trocar por `word-break: break-word`
  (`[word-break:break-word]`). Os endereços de 26 e 137 caracteres passaram a medir 375. Não foi testada em cliente de
  e-mail real.
- Alcance: o e-mail de código de confirmação, anterior a esta entrega, também mede 450 px com o mesmo endereço. Os
  títulos de `welcome` e `email-change-notice` não têm nenhuma classe de quebra (lido, não medido).

O handoff dizia que o endereço longo estava tratado pelo `overflow-wrap`. A medição derruba isso.

## Verificar no `/test`: vereditos

| # | Item | Veredito | Medido |
|---|---|---|---|
| 1 | `after()` de dentro de `trackSession` entrega num servidor real | confirmado | login em par novo gerou o e-mail capturado; o mesmo com login pelo navegador, via `apps/app` |
| 2a | Conta sem perfil não recebe | confirmado | dois logins, user agents diferentes, 200 em `/auth/session`, zero e-mails |
| 2b | Dois logins no mesmo par novo em paralelo geram pelo menos um | confirmado | 8 rodadas: 1 e-mail em 6, 2 em 2, nunca zero |
| 3 | Provedor em 401 ou lento não muda status, corpo nem tempo | confirmado | 200 e mesmo corpo; 38 a 53 ms com 401 e com resposta em 8 s; conexão recusada, 200 em 143 ms |
| 4 | Cadastro, primeiro login e mesmo par sem aviso; par novo com um | confirmado | |
| 5 | Segundo fator: nada antes do código, um depois | confirmado | o aviso sai na primeira requisição autenticada após o `verify`, não no `verify` |
| 6 | Um e-mail por evento de credencial, inclusive desvincular a senha | confirmado | oito eventos, destinatário e assunto conferidos, pt-br, en e es |
| 7 | Dez confirmações de vínculo, um e-mail | confirmado | dez em série: 1; sete rodadas de dez em paralelo: 1 em todas |
| 8 | Sem `RESEND_*`: nada muda | confirmado | zero envios, zero linhas de log de e-mail, sessão sem os dois campos |
| 9 | Personificação sem aviso ao titular | confirmado | leituras 200, escrita 403, zero e-mails ao titular |
| 10 | Links logado e deslogado, comum e admin | confirmado | `?tab=security` preservado pelo `redirect` do login nos dois painéis |
| 11 | Preview em três idiomas e duas larguras; o que mudou se destaca | parcialmente derrubado | preview abre nos três; o que mudou é texto de 14 px peso 400, abaixo da saudação (24 px, 600) e do conselho (14 px, 600) |
| 12 | `test:emulator` completo | confirmado | 20 arquivos, 414 testes, em portas próprias |

Dos itens do handoff, os dez têm correspondência na tabela. "Frase sem lacuna e `overflow-wrap` no HTML" foi derrubado
na parte do `overflow-wrap` (ver Defeito).

## Testes

| Comando | Resultado |
|---|---|
| `pnpm --filter api test` | 188 arquivos, 2886 testes |
| `pnpm --filter @repo/email test` | 8 arquivos, 311 testes |
| `pnpm --filter @repo/internationalization test` | 8 arquivos, 74 testes |
| `typecheck` de `api`, `@repo/email` e `@repo/internationalization` | exit 0 |
| `pnpm check` | exit 0, 1527 arquivos |
| `pnpm turbo run test` | 14 de 14 tarefas (13 do cache); `app` 222 arquivos, 2004 testes; `web` 55, 502 |
| `pnpm test` (root) | **exit 1**, só em `api#test:emulator` |
| suíte de emulador da `api`, config temporária nas portas 8291 e 9293 | 20 arquivos, 414 testes |

O `pnpm test` do root falhou por ambiente: um emulador de outro processo ocupa a 8080 sem o de Storage na 9199, e o
script recusa meio conjunto. A mesma suíte passou nas portas próprias, e a config temporária foi apagada.

Testes criados, em `apps/api/__tests__/newDeviceAlert.test.ts` (3 casos):

- conta sem perfil não recebe aviso;
- sessão do mesmo par verificada depois desta não a torna conhecida;
- sessão do mesmo par verificada antes torna.

Contra o `new-device-alert.ts` anterior à correção da revisão, os dois primeiros falham. O arquivo foi restaurado.

**Custo:** os três são unitários, o que basta para a regra. Não criei teste de emulador: o claim já tinha o dele. As
rotas tocadas já tinham caso de sucesso e de recusa, e o template já tinha cobertura de variações e idiomas. Não criei
teste para o defeito de largura, porque largura só se mede em navegador.

### Lacunas herdadas

| Lacuna | Situação |
|---|---|
| Conta sem perfil | fechada (unitário) |
| Duas sessões do mesmo par verificadas juntas | fechada (unitário) |
| Rota, `after()` real e provedor juntos | fechada em execução; continua sem teste automatizado |
| `sign-in-method-link-alert` com a trilha real | fechada em execução; continua sem teste automatizado |
| Par paralelo de vínculo como duas requisições | fechada em execução |
| `test:emulator` completo | fechada |
| Achados fora do escopo (§22 do plano) | fora de escopo |

### Não medido

- Chamada sem autenticação às rotas tocadas. Os guards não mudaram neste diff.
- `NEXT_PUBLIC_PRODUCT_MODE=simple`. Rodei em `subscription`; o envio não lê o modo.
- Falha de revogação de sessões e conta desativada em execução: só por teste com mock.
- GitHub e Microsoft como métodos reais: só pelo render.
- Cliente de e-mail real (Gmail, Outlook) e caixa de entrada.

## Evidências e2e

- 48 e-mails capturados na rodada principal, contando os de confirmação e o link de redefinição. Nenhum aviso de
  segurança trazia token ou `oobCode`. Remetente fictício.
- Renderizei 11 variações nos 3 idiomas, mais os casos de endereço longo e sem links. Nenhuma tinha `{...}`,
  `undefined` ou `null`. Com nome curto, todas mediram 375 de `scrollWidth` em 375 de viewport.
- Cores medidas: texto `rgb(21,24,31)`, secundário `rgb(95,99,108)`, botão branco sobre `rgb(37,89,191)`, 234 x 41 px,
  fundo `rgb(249,250,251)`.
- Preview do `apps/email` abre `security-alert`, `.en` e `.es` com os dados fictícios.
- Log da API em todas as execuções: nenhum endereço. Com provedor em erro,
  `[email] failed template=security-alert reason=provider-error locale=pt-br`.
- Prints em `test/e2e/` (ignorados pelo git) e 11 enviados ao board.

## Design

`/impeccable audit` e o `sloplint` renderizado não se aplicam: o diff não tem tela de app, e o e-mail não é uma página
servida. A revisão já rodou o `sloplint` em modo componente. Não há animação.

Sugestões, sem bloquear:

- P2: o plano queria "o que mudou" como elemento principal. Hoje vence a saudação. Um título por evento ("Sua senha foi
  trocada") resolveria e também tiraria o endereço do título.
- P2, anterior a esta entrega: na conta do admin, a aba Segurança mostra só o cartão de senha. O e-mail de dispositivo
  novo manda o admin para lá, onde ele não vê nem encerra sessões.

## Ambiente

Subi, em portas próprias: emuladores de Auth (9291), Firestore (8291) e Storage (9293), com hub e auxiliares em 4491,
4492 e 9292; `apps/api` em 3392; `apps/app` em 3391; preview de e-mail em 3393; um servidor local no lugar da Resend em
3394; e sessões próprias do `agent-browser`. Nenhum `.env` foi criado no worktree; as variáveis foram só para o
ambiente dos processos.

Uma sessão do `agent-browser` travou no meio da medição; encerrei o meu processo e o daemon dela e continuei em outra.

Derrubei os processos pelos PIDs e apaguei o diretório temporário. As portas acima ficaram livres. O emulador alheio na
8080 e a sessão `default` do `agent-browser` não foram tocados.

## Estado de dev e infra

As contas de QA viveram só no emulador e sumiram com ele. Nada a acrescentar em `PRE-PRODUCTION.md`. Para os avisos
saírem em produção continuam valendo: Resend com domínio verificado, `NEXT_PUBLIC_APP_URL` na `api` e índice composto
de `auditEvent` publicado.
