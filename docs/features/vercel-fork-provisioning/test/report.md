# Relatório de teste: projetos e variáveis da Vercel por comando

Testado em `feat/vercel-fork-provisioning`, em 2026-12-24. **Passou.** Nenhum defeito de código. Nada foi chamado na
Vercel e nenhum token real foi usado, então cinco critérios seguem sem verificação.

## Como o processo real foi exercitado

O comando lê o `.env.vercel` da raiz e não tem opção de caminho. Copiei `scripts/vercel-provision` e
`scripts/env-doctor` para um diretório temporário e rodei ali o `node cli.mjs` e o `pnpm vercel:provision`, com um
`fetch` falso carregado por `NODE_OPTIONS="--import <arquivo temporário>"`. Os valores e a chave RSA foram gerados na
hora. No worktree, só rodei o `pnpm vercel:provision` sem o arquivo (saída 2). O diretório temporário foi apagado.

## Cobertura

| Comando | Resultado |
|---------|-----------|
| `pnpm turbo run test --filter=vercel-provision` | 45 testes, 45 passando (eram 38) |
| `node --test __tests__/*.test.mjs` em Node 22.12.0 e 22.13.0 | 45 de 45 nas duas |
| `pnpm turbo run lint typecheck test` | 31 de 31 tarefas, 1 do cache |
| `pnpm check` | 1528 arquivos, sem erro |
| `pnpm test` (com JDK 21) | 16 de 16 tarefas, 15 do cache; `test:emulator` rodou: 19 arquivos, 413 testes |

No `pnpm test`: `api` 2836, `app` 2004, `web` 502, `design-system` 311, `auth` 282, `email` 260. A paridade de i18n
passou (74), embora o diff não toque traduções.

### Testes criados

| Arquivo | Cenários |
|---------|----------|
| `__tests__/plan.test.mjs` | par do bucket: recusa e aceite, com e sem `--only` |
| `__tests__/cli.test.mjs` | `--team` vazia; repositório tirado de um `origin` real e recusa de outro host |
| `__tests__/vercel.test.mjs` | 500 e rede na criação; 500 e rede no envio; 429 sem `Retry-After` e com data; abandono em 30 s |

Rodei `plan.test.mjs` e `cli.test.mjs` contra o `plan.mjs` e o `cli.mjs` de antes das correções da revisão: os testes
do bucket e da `--team` falham, os outros 21 passam.

Todos são da faixa barata: `fetch` falso, sem emulador nem rede. Nenhum teste da faixa cara, porque o diff não toca
Firestore, regras nem sessão.

## Itens de "Verificar no /test"

| # | Item | Veredito | O que foi medido |
|---|------|----------|------------------|
| 1 | Correção do bucket | confirmado | Só a pública e valores diferentes: saída 1 citando `FIREBASE_STORAGE_BUCKET`, 0 chamadas. Iguais e só a da `api`: saída 0. A primeira com `--only=web`: saída 0, 4 chamadas. Com `--only=app` e `--only=api`: saída 1 |
| 2 | `--team` vazia | confirmado | `--team=`, `--team= `, `--team ""` e `--team "   "` com `--apply` e token falso: saída 2, 0 chamadas |
| 3 | Ponto de entrada real | confirmado | Conta vazia: 3 leituras, 3 pares de criação e ajuste do Node, 3 envios, saída 0. Projetos existentes: 3 leituras e 3 envios. Com `--team`, `?slug=` nas 13 chamadas |
| 4 | Vazamento | confirmado, sem vazamento | Nenhum valor secreto nem o token em stdout ou stderr em sucesso, recusa, `failed` com o valor e o token na mensagem, 403 no envio, 403 na criação e na leitura. Chave PEM colada sem aspas em várias linhas e linha sem `=`: recusa sem repetir o conteúdo |
| 5 | 500 e rede | confirmado | Leitura: saída 1, 1 chamada, "Nada foi alterado". Criação do segundo: saída 1, "Já criados: loja-api", nenhum envio. Envio do primeiro: saída 1, todos os nomes da `api` listados com o código, `app` e `web` enviados |
| 6 | 429 | confirmado | `Retry-After: 1`: espera de 1003 ms. Sem cabeçalho: 60001 ms. Com data: 60003 ms. 429 permanente: uma nova tentativa por projeto, 6 envios, saída 1 |
| 7 | `single` em dois passos | confirmado com API simulada | Sem a URL: recusa. `--only=app` mostra a URL quando há domínio e o aviso quando não há, saída 0. Segunda rodada: saída 0 |
| 8 | Chave privada | confirmado | As cinco formas do plano, mais CRLF, última linha sem quebra e última linha com `=`: corpo idêntico nas duas versões do Node. Chave cortada: saída 1, 0 chamadas |
| 9 | Nome novo num `.env.example` | confirmado | `vercel-provision#test` falhou citando o nome, sem cache. Arquivo restaurado |
| 10 | Gates depois das correções | confirmado | 31 de 31 |

Ainda no item 8: o handoff diz que o `parseEnv` inventa uma entrada na última linha sem quebra só no Node 22.13.0. Com
`A=1\nB=x=y`, a entrada fantasma apareceu **também em 22.12.0**. A quebra que o `plan.mjs` acrescenta resolve nas
duas.

## "A verificar" do handoff

| Item | Veredito |
|------|----------|
| Ponto de entrada real com `--apply` | confirmado |
| Simulação em `split` e `single` sem valores | confirmado |
| `single` em dois passos | confirmado com API simulada |
| Trecho novo do `FORKING.md` contra o comando | confirmado por leitura e pelas rodadas acima. "Sem o aplicativo no GitHub a criação falha" só se prova com conta real |

## Lacunas da revisão

| Lacuna | Situação |
|--------|----------|
| Par do bucket | fechada |
| `--team` vazia | fechada |
| Falha 5xx ou de rede na criação e no envio | fechada |
| 429 sem `Retry-After` ou com data | fechada |
| Tempo esgotado de 30 s | fechada: teste unitário e uma rodada real (30078 ms, "a Vercel não respondeu") |
| `originRepo` com `origin` real | fechada: SSH, HTTPS com credencial (não impressa) e GitLab |

## Observações, sem bloquear

- Valor com `#` sem aspas é cortado no `#` pelo `parseEnv`, sem aviso. O modelo já traz aspas em todas as linhas, e o
  cabeçalho dele só menciona o caso das aspas duplas.
- A tabela da seção 8 do `FORKING.md` diverge do comando em quatro linhas que já existiam antes desta branch:
  `NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET` (o guia diz `app`; vai também para a `web`), `SESSION_ABSOLUTE_MAX_AGE_DAYS` e
  `NEXT_PUBLIC_DEFAULT_LOCALE` (`app` e `web`; vão também para a `api`) e `NEXT_PUBLIC_APP_SUPPORT_EMAIL` (cita a
  `app` só entre parênteses). São variáveis legíveis, e nenhum segredo vai a mais.
- 403 na leitura dos domínios aparece como "A Vercel ainda não mostra a URL", com saída 0. A revisão já tinha
  registrado.
- O `pnpm` imprime a linha do script com os argumentos. O comando nunca repete argumento, mas um token passado por
  engano na linha apareceria no eco do `pnpm`. O guia manda usar a variável de ambiente.

## Superfície de interface e ambiente

O diff não tem tela, rota, tradução nem estilo. Não subi app, API nem emulador à mão, e não rodei `agent-browser`,
Impeccable, `sloplint` nem SEO. Os emuladores do `pnpm test` subiram e caíram com a própria tarefa: as portas 9099,
8080, 9199, 4000 e 4400 estavam livres antes e depois.

Nenhum dado de desenvolvimento foi criado ou apagado. O `apps/web/.env.example` recebeu uma linha para o item 9 e
voltou ao original.

## O que falta testar

Só com conta real, e coberto pelo item 26 de `docs/PRE-PRODUCTION.md`, que continua aberto por inteiro:

- criação dos três projetos, com o aplicativo da Vercel no GitHub;
- segunda rodada com valor trocado, inclusive variável de Production e Preview;
- rótulo Secret no painel;
- primeiro deploy da `api` com a chave enviada;
- URL do `--only=app` antes do primeiro deploy.

O roteiro está em `test/criterios-aceite.md`.
