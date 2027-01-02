# QA: regras e índices do Firebase publicados pelo CI

Resultado: aprovado no que se prova sem infra externa. Nenhum critério falhou. Troca de token, papéis e comportamento do
GitHub seguem não verificados.

Branch `feat/firebase-rules-deploy-ci`, com `origin/main` (`48cfc7c1`) já integrada.

## Verificar no `/test`

| item | veredito | o que foi medido |
|------|----------|------------------|
| 1. gate nas sete combinações | confirmado | 8 de 8 testes originais; com `\|\|` no lugar de `&&`, 3 falham; sem a checagem de federação pela metade, 1 falha |
| 2. workflow válido | confirmado | `actionlint` 1.7.12 (com o shellcheck da imagem): só `label "ubuntu-26.04" is unknown`, 10 vezes, uma por job |
| 3. instalação sem cache | confirmado | cópia limpa via `git archive`, store vazio, `--frozen-lockfile --ignore-scripts`: 22 s, `firebase --version` = `15.30.1`. Medido em macOS; o runner é Linux |
| 4. re-run | confirmado | mesmo SHA exit 0; SHA diferente exit 1 com a mensagem; `gh` com erro 502 exit 1 |
| 5. deploy contra servidor local | confirmado | ver a tabela abaixo |
| 6. projeto vazio | confirmado | os quatro comandos: exit 1 e zero requisições |

### Itens do handoff

| item | veredito |
|------|----------|
| comandos de `deploy` nas condições do plano | confirmado |
| instalação limpa | confirmado |
| passo de re-run | confirmado |
| job pulado no core, PR sem aviso, fila na `main`, PR cancelando | 🔒 só no GitHub; a configuração que pede isso está no arquivo e tem teste |
| comandos `gcloud` do roteiro | 🔒 não executados; `bash -n` passa e as flags existem na ajuda local |
| 8 de 8, `actionlint` só com o aviso do runner | confirmado |
| SHA `9f73408…` é a tag `v3.1.0` | confirmado com `git ls-remote` |

Também conferi no código da action que ela exporta `GOOGLE_CLOUD_PROJECT` a partir da conta de serviço e exige
exatamente uma entre `workload_identity_provider` e `credentials_json`.

## Simulação do deploy

Os comandos foram extraídos do `ci.yml`, não redigitados. A CLI rodou na cópia limpa, com `HOME` isolado, credencial
`external_account` falsa e `sandbox-exec` bloqueando qualquer conexão fora de `localhost`. Nada foi publicado em projeto
real.

| cenário | exit | o que chegou ao servidor |
|---------|------|--------------------------|
| regras do Firestore | 0 | teste, ruleset criado, release `cloud.firestore` ativado |
| índices, com índice e isenção a mais | 0 | 15 `POST` de índice, 6 `PATCH` com `ttlConfig`, nenhum `DELETE`, aviso dos dois itens a mais |
| Storage | 0 | ruleset criado e release do bucket padrão ativado |
| Storage sem bucket | 1 | nenhuma gravação, `Firebase Storage has not been set up` |
| índices sem TTL (`free-plan`) | 0 | 15 `POST`, 6 `PATCH` sem `ttlConfig`, nenhum `DELETE` |
| índices com TTL recusada (403) | 1 | índices criados, falha na primeira política |
| `free-plan` com TTL recusada | 0 | publica os índices |

Duas ressalvas. O `pnpm` com `HOME` vazio era o global, 10.15.1, e não o 10.19.0 que o CI usa. O servidor aceita qualquer
chamada, então a simulação não diz nada sobre permissão.

## Critérios de aceite

Detalhe e roteiro manual em [`criterios-aceite.md`](criterios-aceite.md).

| critério | status | meio |
|----------|--------|------|
| gate pula e explica | ✅ | teste |
| job pulado no GitHub, execução verde | 🔒 | primeiro push na `main` |
| PR não publica nem ganha `id-token` | ✅ | teste, leitura |
| espera os quatro checks | ✅ | teste, leitura |
| três alvos, regras primeiro | ✅ | teste, simulação |
| aborta sem id de projeto | ✅ | simulação |
| não apaga índice | ✅ | teste, simulação |
| sem faturamento | ✅ | simulação |
| sem Storage | ✅ | simulação |
| só PR cancela execução | ✅ | teste |
| re-run antigo não publica | ✅ | teste |
| identidade real e quatro papéis | 🔒 | projeto real |
| chave JSON | 🔒 | GitHub e projeto real |
| roteiro do fork | ✅ | leitura, `bash -n`, ajuda das CLIs |
| documentos | ✅ | leitura do diff |

As condições `if: vars.FIREBASE_DEPLOY_TTL` e `vars.FIREBASE_DEPLOY_STORAGE` só o GitHub avalia; o que foi medido é o
comportamento de cada comando.

## Testes e gates

| comando | resultado |
|---------|-----------|
| `pnpm test:changed --dry-run` | 12 arquivos desde `origin/main`: `e2e` (o arquivo alterado) e os pacotes de `scripts/` |
| `pnpm test:changed` | exit 0. `e2e`: 16 de 16. `vercel-provision` 48, `production-smoke` 72 e `env-doctor` 49, sem falha |
| `pnpm --filter e2e exec vitest run __tests__/visualCiFilter.test.ts` | 10 de 10, rodado à parte porque lê o `ci.yml` |
| `pnpm --filter e2e typecheck` | exit 0 |
| `pnpm check` | 2175 arquivos, sem correção |

Acrescentei 8 testes em `apps/e2e/__tests__/firebaseDeployGate.test.ts`: condição do job, `needs`, `id-token`, ordem e
destino dos deploys, `cancel-in-progress` e três casos do re-run. Nove alterações propositais numa cópia do `ci.yml` foram
todas detectadas. Não há teste da faixa cara: nada aqui usa Firestore, regra ou sessão que o emulador provaria, e o que
falta depende do GitHub e do Google.

### O que fica para o CI

A suíte completa, a cobertura e o `e2e` de navegador. Como a branch mudou o `ci.yml`, a PR roda `e2e`, `coverage` e
`generator` (o `changes` liga os três) e também `visual`, porque o filtro de aparência inclui o próprio workflow. A branch
não muda nada visual, então uma diferença ali não vem dela. `firebase-deploy` deve aparecer pulado na PR.

## Lacunas

| lacuna | veredito |
|--------|----------|
| `if` e `needs` do job (handoff, review) | fechada por teste |
| passos de `deploy` (handoff, review) | fechada no texto por teste e no comportamento pela simulação |
| guarda do re-run (review) | fechada por teste |
| `id-token: write` só no deploy (review) | fechada por teste, para os jobs que o deploy espera |
| expressão de `credentials_json` (handoff, review) | aberta, só o GitHub avalia; um teste de texto só repetiria a linha |
| pendências de projeto real (`PRE-PRODUCTION.md` §1.17) | abertas, fora do alcance desta etapa |

## E2E no navegador e Impeccable

Não se aplicam: o diff não tem superfície de runtime. Nenhum app foi subido e não há print. O único processo foi o
servidor falso na porta 8765, que estava livre e foi encerrado. Nenhum dado de dev ou de projeto real mudou.

## Sugestões

**`pnpm test:changed` não roda os testes que leem o `ci.yml`.** Em `scripts/test-changed/plan.mjs`, `GRAPH_FILE` não
inclui `.yml` e o arquivo não pertence a um workspace, então uma branch que mude só o workflow não seleciona o
`firebaseDeployGate.test.ts` nem o `visualCiFilter.test.ts`. O `turbo.json` já declara o `ci.yml` como entrada do
`e2e#test`. Quem segue o fluxo das etapas só descobre a quebra no CI.
