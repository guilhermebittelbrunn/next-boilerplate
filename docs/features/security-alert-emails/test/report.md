# Avisos de segurança da conta por e-mail: relatório de QA

Branch `feat/security-alert-emails`. Critérios em `criterios-aceite.md`.

**Resultado (segunda passagem):** passou. O defeito de layout da primeira passagem está corrigido e medido em navegador.
Placar dos critérios: 18 ✅, 0 ❌, 1 🔒.

## Defeito corrigido

Na primeira passagem o título estourava a tela quando a conta não tinha nome de exibição. A causa era
`overflow-wrap: break-word`, que não reduz a largura mínima em um layout de tabelas. O template passou a usar
`[word-break:break-word]`.

`scrollWidth` medido, igual em pt-br, en e es. "Antes" é o template de `c226654a`, renderizado agora com os mesmos dados.

| Nome no título | Antes, 375 px | Depois, 375 px | Antes, 1280 px | Depois, 1280 px |
|---|---|---|---|---|
| endereço de 26 caracteres | 417 | 375 | 1280 | 1280 |
| endereço de 29 caracteres | 450 | 375 | 1280 | 1280 |
| endereço de 137 caracteres | 1664 | 375 | 1664 | 1280 |

O número de 137 caracteres difere dos 1917 da primeira passagem porque a largura depende das letras do endereço, e
desta vez usei outro.

## Verificar no `/test`: vereditos desta passagem

| # | Item | Veredito | Medido |
|---|---|---|---|
| 1 | `scrollWidth` igual à janela com endereços longos | confirmado | tabela acima; o cartão fica em 359 px na janela de 375 e em 600 px na de 1280 |
| 2a | Nome longo com palavra de 20 letras quebra entre palavras | confirmado | 74 caracteres, nenhuma palavra partida nas duas larguras; título com 160 px em 375 e 96 px em 1280, iguais ao template anterior |
| 2b | Nome curto em 1280 px mantém o cartão | confirmado | 600 px antes e depois (tabela interna de 568 px), título em uma linha |
| 3 | Suíte de `@repo/email` com o teste novo | confirmado | 312 testes; com o template anterior o teste novo falha e os outros 311 passam |
| 4 | Gmail e Outlook reais | 🔒 não verificável | sem caixa real |

Em 375 px o endereço que não cabe na linha quebra no meio (`...qa@exam` / `ple.com`) e "Olá," fica sozinho na primeira
linha. É o comportamento esperado da regra e não conta como defeito. Com 137 caracteres o título ocupa 256 px de altura.

Para o caso real, chamei o `sendEmail` do pacote com um servidor local no lugar da Resend e medi o HTML recebido:
375 de 375 e 1280 de 1280, com o endereço de 29 caracteres. Não repeti a troca de senha pela API, porque o caminho da
rota até o `sendEmail` não mudou e a primeira passagem já o mediu.

## Testes desta passagem

| Comando | Resultado |
|---|---|
| `pnpm --filter @repo/email test` | 8 arquivos, 312 testes |
| `pnpm --filter api test` | 188 arquivos, 2886 testes |
| `pnpm --filter @repo/internationalization test` | 8 arquivos, 74 testes, paridade incluída |
| `typecheck` de `@repo/email` e `api` | exit 0 |
| `pnpm check` | exit 0, 1527 arquivos |
| `pnpm test` (root, sem `--force`) | **exit 1**, só em `api#test:emulator` (13 de 15 tarefas concluídas) |
| `pnpm turbo run test` | 14 de 14 tarefas (13 do cache); `app` 222 arquivos, 2004 testes; `web` 55, 502 |
| suíte de emulador da `api`, config temporária nas portas 8291 e 9293 | 20 arquivos, 414 testes |

O `pnpm test` do root falha por ambiente: o emulador de outro processo segue na 8080 sem o de Storage na 9199. A mesma
suíte passou em portas próprias, e apaguei a config temporária.

Não criei teste nesta passagem. O do retrabalho cobre o estilo no título, e largura só se mede em navegador.

## Testes criados na primeira passagem

Três casos em `apps/api/__tests__/newDeviceAlert.test.ts`:

- conta sem perfil não recebe aviso;
- sessão do mesmo par verificada depois desta não a torna conhecida;
- sessão do mesmo par verificada antes torna.

Contra o `new-device-alert.ts` anterior à correção da revisão, os dois primeiros falham. O arquivo foi restaurado.

**Custo:** os três são unitários, o que basta para a regra. Não criei teste de emulador: o claim já tinha o dele. As
rotas tocadas já tinham caso de sucesso e de recusa, e o template já tinha cobertura de variações e idiomas. Não criei
teste para o defeito de largura, porque largura só se mede em navegador.

## Primeira passagem: vereditos preservados

Medidos na primeira passagem. De lá para cá o diff de código (`git diff c226654a..HEAD`) muda uma classe em
`security-alert.tsx` e acrescenta um teste em `templates.test.tsx`; nada em `apps/api` mudou, então não os repeti.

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
na parte do `overflow-wrap`, corrigida depois (ver Defeito corrigido).

## Lacunas

| Lacuna | Situação |
|---|---|
| Conta sem perfil | fechada (unitário) |
| Duas sessões do mesmo par verificadas juntas | fechada (unitário) |
| Rota, `after()` real e provedor juntos | fechada em execução; continua sem teste automatizado |
| `sign-in-method-link-alert` com a trilha real | fechada em execução; continua sem teste automatizado |
| Par paralelo de vínculo como duas requisições | fechada em execução |
| `test:emulator` completo | fechada |
| Achados fora do escopo (§22 do plano) | fora de escopo |
| Largura do título | fechada em navegador; o unitário só prova que o estilo está no parágrafo |

## Não medido

- Chamada sem autenticação às rotas tocadas. Os guards não mudaram neste diff.
- `NEXT_PUBLIC_PRODUCT_MODE=simple`. Rodei em `subscription`; o envio não lê o modo.
- Falha de revogação de sessões e conta desativada em execução: só por teste com mock.
- GitHub e Microsoft como métodos reais: só pelo render.
- 🔒 Cliente de e-mail real (Gmail, Outlook) e caixa de entrada. `word-break: break-word` é um valor obsoleto, e o
  suporte nesses clientes continua sem medição.

## Primeira passagem: evidências e2e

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

### Segunda passagem

Não subi app nem emulador para a medição: o HTML renderizado foi aberto por `file://` em uma sessão própria do
`agent-browser`, fechada no fim. O servidor de captura na 3394 e os emuladores da suíte (8291, 9292, 9293, 4491, 4492)
encerraram sozinhos, e as portas estão livres. O emulador alheio na 8080 não foi tocado. Nenhum `.env` no worktree. O
template anterior foi renderizado a partir de um arquivo temporário, já apagado.

Prints em `test/e2e/` (ignorados pelo git) e 6 enviados ao board: 375 px com 29 e 137 caracteres e 1280 px com 29, em
tema claro e escuro. Os pares saíram idênticos byte a byte, porque o template tem tema claro fixo.

### Primeira passagem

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
