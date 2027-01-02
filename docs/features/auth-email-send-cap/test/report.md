# QA: teto de e-mails de acesso por conta

**Resultado: aprovado.** O fluxo HTTP, que nenhuma etapa anterior tinha exercitado, se comportou como o plano descreve.
Há um achado cosmético no `Retry-After` e três itens que só um projeto Firebase real responde. Os critérios item a item e
o roteiro manual estão em [`criterios-aceite.md`](criterios-aceite.md).

## Cobertura

| Comando | Resultado |
|---|---|
| `pnpm test --concurrency=1 --continue` | 20 de 20 tasks, 15 do cache |
| dentro dele, `api#test` | 249 arquivos, 3522 testes |
| `api#test:emulator` (suíte completa) | 30 arquivos, 587 testes |
| `app#test` | 264 arquivos, 2266 testes |
| `web#test` | 65 arquivos, 592 testes |
| `//#test:scripts` | 205 testes |
| `@repo/internationalization#test` | 13 arquivos, 108 testes (número medido no review, task em cache aqui) |
| `pnpm --filter api typecheck` | sem erro |
| `pnpm check` | 1971 arquivos, sem erro |

As duas primeiras execuções de `pnpm test` falharam na `apps/web`, que o diff não toca: `headerSession.test.tsx` (2
testes, botão não encontrado) na primeira e `docsUrlEnv.test.tsx` (timeout de 20 s) na segunda. A máquina estava com
load médio acima de 40. O `headerSession` passou isolado (11 de 11), e a terceira execução, com um task por vez, passou
inteira. Vale observar se o CI reclama desses dois.

### Testes criados

- `apps/api/__tests__/authEmailSendRepository.test.ts` (9 casos): 60 s, quinto e sexto envio na hora, vigésimo e
  vigésimo primeiro no dia, para os três tipos, com o banco mockado. Troquei `perDay: 20` por `200` no repositório e 3
  casos falharam; depois restaurei o arquivo.
- `apps/api/__tests__/authEmailLinkSignInRoute.test.ts` (2 casos): link de acesso acima do teto e endereço sem conta sem
  reserva.

Nenhum teste da faixa cara. O teste de emulador que já existe prova a transação concorrente, e o teto diário se prova com
o repositório mockado. Exclusão, reenvio e redefinição já tinham teste de rota.

## Verificar no `/test`

| # | Item | Veredito | O que foi medido |
|---|---|---|---|
| 1 | Rajada na redefinição | confirmado | 40 pedidos: 40 respostas iguais, 1 e-mail, 39 linhas `capped`, 0 `reset-request-delivery-failed`, `sendsInWindow` 1 |
| 2 | Rajada no reenvio | confirmado | 30 pedidos: 1 `200`, 29 `429`, nenhum `500` |
| 3 | Tempo da resposta pública | confirmado em `next dev` | 30 pedidos por grupo, intercalados: mediana de 18,5 ms (conta existente), 16,9 ms (inexistente) e 18,8 ms (acima do teto); mesmo status e corpo |
| 4 | Tipos independentes | confirmado | com a redefinição no teto, o link de acesso saiu e a conta não confirmada recebeu o reenvio |
| 5 | Tetos por hora e dia | confirmado | 4 passa e 5 corta; 19 no dia passa e 20 corta; janelas vencidas reiniciam. `Retry-After` 3480 (hora) e 79200 (dia) |
| 6 | Sem conta e não elegível | confirmado | mesma resposta, 0 documentos novos, 0 e-mails |
| 7 | Falha do provedor | confirmado | `lastSentAt` `null` após a falha, pedido seguinte passa, contagem 2; reenvio `503 EMAIL_SEND_FAILED` e depois `200` |
| 8 | Exclusão | confirmado | própria `200`, admin `204`, documentos das duas contas apagados, os de uma terceira mantidos |
| 9 | Código do cadastro | confirmado | `200`, depois `429 EMAIL_VERIFICATION_CODE_RECENTLY_SENT`, `Retry-After: 60` |

Os itens "a verificar" do handoff são os mesmos, com um detalhe: a espera "de até 60" do item 5 não se sustenta, como
mostra o achado abaixo.

Também observados: caixa alta e espaços no endereço não abrem contador novo; trocar o e-mail da conta não zera; o admin
com cabeçalho de personificação envia e conta na própria conta. Nos 62 documentos da rodada nenhum contém "@", e as 117
linhas `[auth-action-link]` não têm endereço.

Comportamentos aceitos no plano (D9) e reproduzidos: conta desativada recebe o link, e um pedido depois da exclusão pelo
admin envia e recria o contador.

## Achados

| Severidade | Onde | Achado |
|---|---|---|
| P3, código | `apps/api/(shared)/lib/auth-action-email.ts` | Na rajada do reenvio, `Retry-After` variou de 60 a 61. O pedido recusado lê o relógio antes da transação e pode ficar alguns milissegundos atrás do `lastSentAt` de quem venceu, e o arredondamento para cima soma um segundo. Não muda o teto e não pede correção agora |
| Ambiente | exclusão de conta | O passo `storage` registrou `status=failed reason=FetchError` porque o emulador de Storage não subiu na rodada HTTP. A exclusão respondeu `200` |

## Lacunas

| Lacuna | Veredito |
|---|---|
| Teto diário de 20 dos links sem teste | fechada |
| Link de acesso acima do teto | fechada |
| Link de acesso não reserva para endereço sem conta | fechada |
| Fluxo por HTTP | fechada |
| `pnpm test:emulator` completo | fechada |
| Validade real dos links, efeito de um pedido novo e cota do Firebase no Admin SDK | aberta; exige projeto real e já está no `PRE-PRODUCTION.md` §8 (validade) |

Não exercitado por HTTP, só por teste: `503 EMAIL_NOT_CONFIGURED`, recusa do link pelo Firebase e falha na remoção do
contador durante a exclusão.

## UI e Impeccable

Não rodaram `agent-browser` nem `/impeccable`. O diff não toca `apps/app`, `apps/web` nem o design system; o único texto
novo é uma entrada de `apiErrors`, e nenhuma tela chama o reenvio por link.

## Ambiente

- Subi: emuladores de Auth (9299) e Firestore (8180), hub 4491, logging 4591, API em 3102 e um servidor falso da Resend
  em 4610. Sem `ARCJET_KEY` e sem chave real; nenhum e-mail saiu.
- Para o `pnpm test`, troquei temporariamente as portas no `firebase.json` (Firestore 8180, Storage 9199) e restaurei o
  arquivo depois de cada execução. O próprio script sobe e derruba esses emuladores.
- Não reutilizei nada. As portas 3002 e 8080 eram de outro worktree e não foram tocadas.
- Derrubei os processos que subi e conferi as portas livres. Os arquivos temporários ficavam em `/tmp/qa-cap` e foram
  apagados.
- Os dados de teste (`qa-cap-*@example.com`) existiram só nos emuladores e sumiram com eles. Nenhuma conta em projeto real.
