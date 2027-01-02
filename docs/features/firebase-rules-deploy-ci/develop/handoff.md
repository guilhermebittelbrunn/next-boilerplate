# Handoff: publicar regras e índices do Firebase pelo CI

## Blueprint → arquivos

| item do plano | arquivo |
|---------------|---------|
| §8, topo, `concurrency`, saída e passo `firebase` no `changes`, job `firebase-deploy` | `.github/workflows/ci.yml` |
| §7, teste do gate | `apps/e2e/__tests__/firebaseDeployGate.test.ts` (novo) |
| §9, seção nova, item 9, "CI" e "Consulta nova" | `docs/FORKING.md` |
| §10 e §12, §1, §1.10, §1.15, §1.17 nova e §6 | `docs/PRE-PRODUCTION.md` |
| §10 | `docs/SECURITY.md`, `docs/SETUP.md`, `docs/delivery/02-infra-hardening.md` |

Não há SDK, API, painel, landing, tradução nem código de erro novo. Nenhum contrato mudou.

## Desvios do plano

- O `gcloud services enable` do roteiro também liga `firestore.googleapis.com`, `firebaserules.googleapis.com` e
  `firebasestorage.googleapis.com`. A conta de serviço não pode ligar API, e um projeto que nunca publicou à mão
  poderia não ter alguma delas.
- Os `gh variable set` de Storage e TTL levam `--repo "$REPO"`, como os outros.
- "Cinco políticas" virou "seis" em `PRE-PRODUCTION.md` §1.15 e em `02-infra-hardening.md`, como o plano pedia.

## Atalhos deliberados

Nenhum.

## Skills de design

Nenhuma rodou: o diff não toca UI.

## Validação

| o que | instrumento | resultado |
|-------|-------------|-----------|
| gate, sete combinações, e ausência de `--force` | `pnpm --filter e2e exec vitest run __tests__/firebaseDeployGate.test.ts` | 8 de 8 |
| suíte do `apps/e2e` | `pnpm --filter e2e test` | 10 arquivos, 76 testes |
| tipos | `pnpm --filter e2e typecheck` | sem erro |
| lint e formato | `pnpm check` | 2175 arquivos, sem correção |
| testes afetados | `pnpm test:changed` | `e2e` e pacotes de `scripts/` passaram |
| workflow | `actionlint` 1.7.12 (imagem `rhysd/actionlint`, sem rede) | só `label "ubuntu-26.04" is unknown`, uma vez por job |
| SHA da action | `git ls-remote` na tag `v3.1.0` | `9f7340860df7cdfaba9f643d21e26ff0024a5e77` |
| argumentos chegam à CLI no caminho sem faturamento | `pnpm firestore:indexes:free-plan --project demo-x --non-interactive --help` | o pnpm acrescenta os argumentos ao `firebase deploy` |

Nada foi publicado em projeto Firebase ou Google Cloud, e nenhuma variável ou segredo do GitHub mudou.
`scripts/` não foi alterado.

## A verificar no `/test`

- Os três comandos de `deploy` contra um servidor local que imite as APIs, nas condições do plano (§11): regras
  primeiro, índice a mais mantido sem `DELETE`, Storage sem bucket saindo com erro. O plano mediu isso antes da
  implementação; não repeti.
- `pnpm install --frozen-lockfile --ignore-scripts` numa cópia limpa seguido de `pnpm exec firebase --version`
  (medido no plano, não repetido).
- O passo de re-run (`run_attempt > 1`) só foi lido. Dá para rodar o script num `bash` com um `gh` falso no `PATH`.
- Comportamento do GitHub, que só aparece depois do merge: job pulado no core com o aviso no `changes`, PR sem
  aviso, `main` em fila e PR ainda cancelando.
- Os comandos `gcloud` do roteiro não foram executados.

## Lacunas de teste

O teste cobre o script do gate. Não cobre o `if` do job, o `needs`, a expressão de `credentials_json` nem os passos
de `deploy`.

## Pendências

Trabalho de infraestrutura, listado em `PRE-PRODUCTION.md` §1.17: criar a identidade num projeto real, provar os
quatro papéis e a troca de token, e conferir no core que o job aparece pulado.
