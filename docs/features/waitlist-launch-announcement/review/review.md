# Revisão: aviso de lançamento para a lista de espera

Veredito: segue para o `/test`. Nenhum bloqueante. Cinco correções foram aplicadas e commitadas.

Diff revisado: `git diff origin/main...HEAD`, 67 arquivos. A revisão leu código e rodou gates estáticos. Depois
das correções rodaram os testes unitários da área na API; os de emulador e os do app não rodaram, e a tela não foi vista.

## Branch

`feat/waitlist-launch-announcement`, reutilizada. O nome veio do board e passa no regex do padrão. `origin/main` já
estava mesclada.

## Garantias do envio e da remoção, lidas no código

Caminhos relativos a `apps/api/(shared)`, salvo indicação.

| Cenário | O que o código faz | Teste que existe |
|---|---|---|
| Cron e clique ao mesmo tempo | `start()` e `acquire()` disputam a mesma reserva em transação; a reserva dura 5 min e a função, 60 s (`repositories/waitlist-launch-notice.repository.ts:53-111`). Cada pessoa tem ainda uma reserva própria | Emulador: dois `start`, dois `acquire`, dois `claim` |
| Queda entre o envio e a gravação | a pessoa fica em `sending`; a execução seguinte grava `unconfirmed` e não manda de novo (`lib/launch-notice-delivery.ts:164`) | Unitário com repositório simulado. Nenhum teste roda duas execuções seguidas sobre dado real |
| Saída no meio | a reserva responde `gone`; se a saída vem depois da reserva, o contador sobe e nada é recriado | Nenhum para `gone` nem para o fechamento sem documento |
| Inscrição durante o envio | a ordem é `createdAt` crescente, com 60 s de releitura a partir do cursor | Ordem no emulador. Cursor e segunda página sem teste |
| Inscrição depois de concluído | volta a `sending` e recebe no cron seguinte | DTO coberto |
| Apagar com envio em curso | recusa na leitura e de novo na transação, se há reserva viva; depois de `deleting`, nenhum envio começa | Rota com repositório simulado. `startDeletion` negando não roda no emulador |
| `429` | desfaz a reserva da pessoa e para | Coberto |
| `5xx` ou sem resposta | repete uma vez com a mesma chave; sem aceite, `unconfirmed` e para | Coberto |
| `401` e `403` | desfaz a reserva e para | `403` no veredito |
| Cota diária | 50 por janela de 16 h, metade da cota citada pela spec | Lote de 50 coberto. Recusa de `acquire()` com a janela gasta, sem teste |
| Link antigo e link novo | a reserva acrescenta o hash; `tokenHash` antigo não é tocado | A busca por hash tem teste (`jobQueue.emulator`); o link criado pela reserva do aviso, não |
| Contadores | situação da pessoa e total mudam na mesma transação, uma vez | Emulador |

## Achados

Nenhum 🔴.

| | Onde | Problema | Ação |
|---|---|---|---|
| 🟡 | `repositories/waitlist-entry.repository.ts:232` | O SDK do Firestore repete a transação quando a resposta do commit se perde (`UNAVAILABLE`, `DEADLINE_EXCEEDED`). Na repetição, `claimLaunchNotice` via a própria marca e respondia `handled`. A pessoa ficava em `sending` sem receber, o cursor passava dela, o envio nunca terminava e o painel nunca deixava apagar a lista | Corrigido |
| 🟡 | `repositories/waitlist-launch-notice.repository.ts:53` | O mesmo em `start()`: o admin via "já começou", a auditoria não registrava o envio e o primeiro lote esperava o cron | Corrigido |
| 🟡 | `docs/FORKING.md`, "Ligar a lista de espera" | A saída manual mandava apagar só `waitlistEntry`. Com `waitlistLaunchNotice` em `sending`, quem se inscrevesse depois receberia o aviso sem confirmação do admin | Corrigido |
| 🟢 | `packages/internationalization/translations/apps/app/pages/admin/home.ts:292`, `:545` | A descrição em inglês e espanhol passou a começar com "Who asked" e "Quién pidió", que soam como pergunta | Corrigido |
| 🟢 | `apps/api/__tests__/auditLevel.test.ts:20` | Comentário sem vírgula juntava dois itens | Corrigido |
| 🟡 | `lib/launch-notice.ts:92` | Todo `400` e `422` conta como recusa do endereço. Se o provedor responder assim por causa do remetente ou da conta, cada execução grava até 3 pessoas como falhas definitivas. O teste pelo painel revela o problema antes | Não corrigido: depende de ler a documentação da Resend |
| 🟢 | `lib/launch-notice.ts:21` | Uma inscrição gravada com mais de 60 s de diferença de relógio pode ficar atrás do cursor. O envio não termina e a remoção só sai pelo console | Não corrigido |
| 🟢 | `repositories/waitlist-launch-notice.repository.ts:62` | Apagar e iniciar outro envio no mesmo dia zera a janela: cabem mais 50 e-mails | Não corrigido |
| 🟢 | `lib/launch-notice-delivery.ts:138` | Um `429` por excesso de requisições por segundo também para até o dia seguinte. Atrasa, não perde ninguém | Não corrigido |
| 🟢 | `repositories/waitlist-launch-notice.repository.ts:84` | `acquire()` tem a mesma repetição: se a resposta do commit se perde, a execução vê a própria reserva e desiste. O lote espera o cron do dia seguinte; ninguém é pulado | Não corrigido |

## Correções aplicadas

- `claimLaunchNotice` confere se o hash gravado é o desta chamada. Se for, responde `claimed`. O token é aleatório por
  chamada, então outra execução continua recebendo `handled`.
- `start()` faz o mesmo com o `leaseId`.
- `docs/FORKING.md` manda apagar as duas coleções e diz o que acontece se uma ficar.
- Descrições em inglês e espanhol e o comentário do teste.

## Raio de impacto

- `SendResult.status` é opcional. Os outros consumidores de `@repo/email`, todos na `apps/api`, leem só `sent` e
  `reason`. `renderEmail` é novo, e o `render` que `index.ts` passa a importar vem de um pacote que os templates já
  carregavam.
- `WaitlistSummaryDTO.launchNotice` e `WaitlistEntryDTO.launchNotice` são obrigatórios. Quem lê é a seção da home do
  admin e a exportação. A coluna nova do CSV entra no fim.
- `AuditAction` e `AuditTargetType` ganharam valores, com nível e texto nos três idiomas.
- `waitlist/route.ts` agora tem `maxDuration = 60`, que vale também para o `POST` público.
- Corte da spec: os seis itens têm código correspondente. Nada de "Fora do corte" entrou.

## Segurança

`security-audit` em modo de orientação, só no diff. Nenhum achado com principal e efeito concretos.

- As quatro rotas novas e o `DELETE` passam por `requireAdminApi`, que recusa escrita em personificação.
- O cron compara o segredo em tempo constante antes de ler o banco.
- O teste só vai para o e-mail da conta de quem chama e está no limite estrito.
- Token de saída não sai da API: o DTO não leva hash, e log, auditoria e documento do envio não têm e-mail.
- O HTML da pré-visualização não recebe dado de inscrito e fica num `iframe` com `sandbox` vazio.

## Interface

`web-design-guidelines` nos cinco `.tsx`: nenhum achado. `sloplint` repetido: 1 `FAIL` (26a), 2 `REFLEX`, 0 `WARN`.
A dispensa do handoff procede, porque os controles são do design system. Não há movimento novo no diff.

`/code-review`, `/security-review` e `vercel-react-best-practices` não foram executadas.

## Verificar no `/test`

1. Resposta de commit perdida. Repro: no emulador, chamar `claimLaunchNotice` duas vezes com o mesmo hash e esperar
   `claimed` nas duas; com outro hash, `handled`.
2. Interromper e retomar. Repro: provedor falso por `RESEND_BASE_URL` que aceita e segura a resposta; matar a API; vencer
   `leaseUntil` e chamar o cron. Esperado: um pedido por endereço e um `unconfirmed`.
3. Lote e retomada. Repro: 60 inscritos; confirmar; 50 enviados e 10 restantes; recuar `windowStartedAt` 16 h e chamar o
   cron. Os 10 recebem, sem repetição.
4. Cron com a janela gasta. Repro: chamar logo depois do lote de 50. Esperado: `active: false`.
5. Clique e cron juntos, e dois `POST` juntos, por `curl`. Esperado: um `200` e um `409`, e um e-mail por pessoa.
6. `DELETE` com reserva viva e com gente faltando responde 409. Depois de concluído, 204 e zero documentos em
   `waitlistEntry`.
7. Sair pelo link da confirmação e, com outra pessoa, pelo link do aviso. Os dois documentos somem.
8. Sair e se inscrever durante o envio. Quem saiu não recebe; quem entrou recebe no fim.
9. `429`, `403`, `422` e `500` no provedor falso, com os contadores e a frase do painel de cada caso.
10. Lote dentro de 60 s com `after()` no build de produção.
11. Pré-visualização na aplicação com os headers reais, sem erro de CSP. O handoff mediu num arquivo local.
12. Personificação: 403 `AUTH_REQUEST_IMPERSONATION_READ_ONLY` nas três escritas.
13. Cada variável ausente, uma de cada vez, com o motivo na tela.
14. Seção e diálogos em três idiomas, claro e escuro, 390 e 1440 px. Foco ao fechar cada diálogo: o botão de envio some
    quando o envio começa. Altura de toque do seletor de idioma.
15. `/impeccable audit` em `/admin`.

## Lacunas de teste

| Lacuna | Situação |
|---|---|
| Personificação nas rotas novas (handoff) | aberta |
| Layout, tema e foco (handoff) | aberta, é do `/test` no navegador |
| Resend real (handoff) | fora de escopo, depende de conta |
| Repetição de `claimLaunchNotice` e de `start` com a própria marca | aberta, criada por esta revisão |
| `acquire()` com janela gasta e com janela nova | aberta |
| `startDeletion()` negando com reserva viva, no emulador | aberta |
| `settle()` de quem já saiu | aberta |
| `leaveByTokenHash` com o hash gravado pela reserva do aviso | aberta |
| Segunda página e cursor em `runLaunchNotice` | aberta |
| 401 e 403 na pré-visualização | aberta |

## Decisões tomadas

| Decisão | Regra | Produto |
|---|---|---|
| Corrigir `claimLaunchNotice` e `start` comparando a marca própria | policy | não |
| Manter `400` e `422` como falha definitiva e sugerir a distinção à parte | least_impact | sim |
| Manter os 60 s de sobreposição do cursor | least_impact | não |
| Manter a janela zerada num envio novo depois de apagar | least_impact | não |
| Restaurar "People who asked" e "Quienes pidieron" | repo_pattern | sim |

Nenhuma decisão ficou em aberto.

## Gates

| Comando | Resultado |
|---|---|
| `pnpm check` | 2197 arquivos, sem correções |
| `typecheck` de `api`, `app`, `web`, `sdk`, `email`, `internationalization` | 6 de 6 |
| `pnpm --filter @repo/internationalization test` | 13 arquivos, 108 testes |
| `vitest run launchNotice auditLevel waitlist cronLaunch` em `apps/api`, sem emulador | 11 arquivos, 129 testes |

Os testes unitários simulam os repositórios, então não provam a correção das transações. As suítes com emulador do
handoff rodaram antes dela e precisam rodar de novo no `/test`.

Busca por segredo e e-mail nos artefatos e no diff: só endereços `example.com`.

## Plano de commits

1. `fix(api): recognize own launch notice mark when a commit is retried`: os dois repositórios.
2. `test(api): fix the sensitive audit actions comment`: `apps/api/__tests__/auditLevel.test.ts`.
3. `fix(internationalization): restore the waitlist description wording`: `home.ts`.
4. `docs: clear both waitlist collections in the manual fallback`: `docs/FORKING.md`.
5. `docs(features): waitlist-launch-announcement`: `review/review.md` e `STATE.md`.

## Commits realizados

- `4ebde881` fix(api): recognize own launch notice mark when a commit is retried
- `72e81b99` test(api): fix the sensitive audit actions comment
- `6b680ea9` fix(internationalization): restore the waitlist description wording
- `0157d34a` docs: clear both waitlist collections in the manual fallback

O quinto commit leva este arquivo e o `STATE.md`. Todos vão para `origin/feat/waitlist-launch-announcement`.
