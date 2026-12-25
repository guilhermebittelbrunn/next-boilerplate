# Relatório de teste: `pnpm run env:doctor`

Data: 2026-12-24. Branch `feat/environment-doctor`. Critérios item a item em
[`criterios-aceite.md`](criterios-aceite.md).

**Veredito:** passou. Os cinco sinais de pronto da spec se confirmaram pelo comando real. Há uma limitação já aceita na
revisão (três números de dias malformados não são acusados) e nenhum defeito novo que peça reimplementação.

## Gates

| Comando | Resultado |
|---------|-----------|
| `pnpm turbo run lint typecheck test test:emulator` | 32 de 32 tarefas (29 do cache) |
| `pnpm test` (raiz) | 16 de 16 tarefas (15 do cache) |
| `pnpm check` | 1534 arquivos, sem correção pendente |
| Suítes | `env-doctor` 48, `api` 2836, `app` 2004, `web` 502, `api` com emulador 413 |
| `env-doctor` por versão do Node | 48 de 48 em 22.12.0, 22.13.0 e 24.21.0 |

Duas ocorrências na primeira rodada:

- `test:emulator` recusou iniciar. A porta 8080 estava ocupada por um emulador do Firestore sem processo pai (PID 29249),
  aberto a partir do worktree `CxmrtsMTOb48JcEqoVof`, sem o emulador de Storage ao lado. Não derrubei, porque não é meu. Para
  rodar, troquei as portas em `firebase.json` para 8181 e 9298 e restaurei o arquivo em seguida.
- `web` falhou em 1 de 502 testes, com todas as suítes do monorepo rodando juntas. Passou 502 de 502 logo depois, sozinha, e
  de novo na linha completa. Não guardei o nome do teste. O diff não toca `apps/web`.

## Verificar no `/test`

| # | Item da revisão | Veredito | O que foi medido |
|---|-----------------|----------|------------------|
| 1 | Logo, e-mail de suporte e idioma malformados | confirmado | três erros com `(api, app, web)`, código 1, nenhum valor na saída; o mesmo em `--production`; com valores válidos os três somem |
| 2 | Contagens do handoff | confirmado | 41 testes antes dos novos; exemplos com 0 erros e 3 avisos; produção com 24 erros e 5 avisos |
| 3 | Nenhum valor na saída | confirmado | marcadores em `NEXT_PUBLIC_PRODUCT_MODE`, `NEXT_PUBLIC_APP_URL`, linha sem `=` e PEM sem aspas: zero ocorrências em stdout e stderr, nos dois modos |
| 4 | `--connection` com chaves falsas | confirmado | contra os provedores de verdade: 400 nas três contas de serviço, "chave recusada" na Stripe e na Resend, código 1. Com a rede bloqueada por `sandbox-exec`, "não foi possível conectar" nas cinco. Sem a opção, zero chamadas a `fetch`, `net`, `tls` e `dns` |
| 5 | `RESEND_TOKEN` com espaço no início | impossível sem infra externa | um servidor local recebeu `Bearer  re_fake`, com dois espaços. A api usa o token aparado (`packages/email/index.ts:97` lê de `keys()`). Falta saber se a Resend recusa o cabeçalho com dois espaços |
| 6 | Terminal contra arquivo | confirmado | o diagnóstico não muda; um aviso a mais, só com o nome |
| 7 | Uso inválido pelo `pnpm run` | confirmado | `--nope` 2, `--api=/nao/existe` 2, `-- --production` roda em produção e sai 1 pelos 24 erros |
| 8 | Linha completa do CI com JDK 21 | confirmado localmente | ver "Gates"; o job do GitHub Actions não rodou |
| 9 | H1 a H3 (respostas de sucesso e chave restrita) | impossível sem infra externa | sem credencial real |

Do handoff, os sinais de pronto da spec rodaram com os exemplos copiados para `.env` no worktree (apagados depois) e para um
diretório temporário. Todos confirmados.

## Testes criados

Sete casos novos em `scripts/env-doctor/__tests__`, todos com `node --test` e sem rede. O CLI roda em processo filho com um
`fetch` falso carregado por `--import`. Nenhum teste da faixa cara: o comando não usa emulador nem app de pé.

Conferi que os testes novos quebram quando o comportamento quebra: tirar `SENTRY_DSN` do exemplo da `web`, desligar a
conferência do e-mail de suporte e deixar a falha de conexão fora do código de saída derrubam, cada um, o caso
correspondente. Uma variável inventada no exemplo derruba o teste da tabela com o nome dela.

| # | Lacuna | Veredito | Onde |
|---|--------|----------|------|
| 1 | Variável em `VARIABLES` ausente do exemplo de um app | fechada | `rules.test.mjs`; `NEXT_PUBLIC_DEFAULT_LOCALE` fica como exceção declarada, porque nenhum exemplo a traz |
| 2 | Formato de logo, e-mail de suporte e idioma | fechada | `diagnose.test.mjs` |
| 3 | Conexão recusada muda o código para 1; sem a opção não há rede | fechada | `cli.test.mjs` (cobre também o 403, que é aviso e mantém 0) |
| 4 | Conta de serviço recusada não repete e-mail nem chave | fechada | `connection.test.mjs` |
| 5 | `--` inicial aceito | fechada | `cli.test.mjs` |
| 6 | Três opções de arquivo suprimem o aviso do terminal | fechada | `cli.test.mjs` |
| 7 | Recursos só testados desligados | fechada | `features.test.mjs`, os oito ligados e incompletos |

## Limitações que continuam

Nenhuma é nova. A primeira contraria a leitura literal de um item do corte.

- **Três números malformados passam.** Repro: `SESSION_ABSOLUTE_MAX_AGE_DAYS="trinta"` nos três arquivos,
  `REENGAGEMENT_INACTIVE_DAYS="trinta"` na `api`, `SESSION_COOKIE_MAX_AGE_DAYS="cinco"` em `app` e `web`. Saída: 0 erros,
  3 avisos, código 0. O corte pede erro para formato inválido. Os apps caem no padrão, e acusar exigiria copiar a regra ou
  mexer em código de produção, o que a revisão decidiu não fazer.
- **Arquivo sem permissão de leitura.** Indicado em `--api=`, sai com stack trace e código 1; o stack traz o caminho, sem
  conteúdo. Na ordem do Next, o app aparece como "nenhum arquivo".
- **Expansão circular (`X="$X"`).** O comando termina, mas trata a `api` como vazia e lista obrigatórias que o arquivo tem.
- **Token da Resend com espaço no início.** Item 5 acima.

## Decisões tomadas sem perguntar

| # | Decisão | Regra |
|---|---------|-------|
| 1 | Rodar os testes com emulador em portas alternativas em vez de derrubar o processo de outra sessão | least_impact |
| 2 | Manter os três números de dias como limitação, sem voltar a etapa | least_impact, seguindo a revisão |
| 3 | Não corrigir o exemplo que omite `NEXT_PUBLIC_DEFAULT_LOCALE`; o teste declara a exceção | least_impact |
| 4 | Não tratar o espaço no token da Resend como defeito enquanto a recusa não for demonstrada | least_impact |

## Ambiente e segurança

- Sem UI no diff: não subi app, não usei `agent-browser` e não rodei `/impeccable`.
- O único processo que subi foi o emulador do `test:emulator` (8181 e 9298), que encerrou sozinho. Portas 8181, 9298, 4400,
  4500 e 4001 livres no fim. A 8080 continua com o processo que já estava lá.
- Nenhum `.env` real: o worktree só tinha os exemplos. As cópias temporárias foram apagadas.
- O passo online de `--connection` enviou chaves inventadas e uma chave RSA descartável a Google, Stripe e Resend.
- Nenhum arquivo de produção mudou. Nenhum dado de dev foi criado.
- Os testes do CLI que rodam sem opções de arquivo leem os `.env` que houver em `apps/*`. Não chamam rede e só imprimem
  nomes.

## Pendências fora do repositório

- Encerrar o emulador do Firestore que ficou órfão na porta 8080, se nenhuma sessão estiver usando.
- Conferir o job `verify` no GitHub Actions.
- Rodar `pnpm run env:doctor --connection` uma vez com credencial real, para fechar H1 a H3.
