# Relatório de teste: prazos de retenção que valem de verdade

Rodado em 2026-12-24, dentro de um ciclo do agent-board, sobre `02f91f7e` na branch `feat/declared-data-retention`.
Nada foi publicado em projeto Firebase real e nenhuma credencial real foi usada.

**Veredito: aprovado.** Nenhum defeito de código. Quatro pontos dependem de projeto real e estão em
[`criterios-aceite.md`](criterios-aceite.md) com o roteiro.

## Cobertura

| Comando | Resultado |
|---------|-----------|
| `pnpm turbo run test --filter=api` | 185 arquivos, 2847 testes, `0 cached` |
| `pnpm --filter api typecheck` | sem erro |
| `pnpm check` | 1519 arquivos, sem erro, também com a pasta `.firebase/free-plan/` gerada |
| `pnpm test` (raiz, JDK 21) | 15 tasks com sucesso, 7123 testes, nenhuma falha |

Por suíte no `pnpm test`: `app` 2004, `api` 2847, `api` no emulador 413, `web` 502, `design-system` 311, `auth` 282,
`email` 260, `shared` 128, `next-config` 78, `internationalization` 74, `security` 65, `analytics` 58, `e2e`
(unitários) 41, `sdk` 41, `payments` 19. Dez tasks vieram do cache, entre elas a `api#test`, com o hash da execução
sem cache acima.

A paridade de i18n rodou junto e o diff não toca tradução nem `error.code`. A suíte Playwright não rodou: não há rota,
tela nem contrato alterado.

**Cache do turbo.** O `--dry=json` da `api#test` lista `../../docs/ROPA.md`, `../../firestore.indexes.json` e
`../../scripts/firestore-free-plan.mjs` entre as entradas. Sem o `apps/api/turbo.json`, o hash fica igual com o arquivo
de índices esvaziado (`10313985547f39c8` antes e depois); com ele, muda. `dependsOn: ["^test"]` e `env: []` continuam
herdados.

## O teste falha quando deve

Cada mutação foi desfeita em seguida, e o `git status` voltou limpo nos arquivos tocados.

| Mutação | Resultado |
|---------|-----------|
| Retirar a política de `auditEvent`, `notification`, `organizationInvitation` ou `paymentEvent`, uma por vez | `cache miss`, 6 falhas citando a coleção, nas quatro |
| Trocar 90 por 60 dias só na ROPA | `cache miss`, 1 falha, a dos prazos |
| `coupon.repository.ts` temporário com `expiresAt` | `cache miss`, 6 falhas, `missing: ["coupon"]` |
| `ttl: false` em `notification` | 7 falhas, inclusive a da forma da política |
| Política em `entity`, que não vence | 3 falhas |
| Script do plano gratuito gravando `ttl: false` em vez de remover a chave | `cache miss`, 1 falha |

## Verificar no `/test`

| Item (`review.md` e `handoff.md`) | Veredito | O que foi medido |
|-----------------------------------|----------|------------------|
| 1. Suíte da `api` depois da mudança na ROPA | confirmado | `cache miss`, 2847 aprovados |
| 2. Remover política depois de execução verde | confirmado | tabela acima |
| 3. Prazo divergente | confirmado | só o caso dos prazos falha |
| 4. Coleção nova real | confirmado | `missing: ["coupon"]` |
| 5. CLI contra servidor HTTP falso | confirmado no servidor falso | tabela abaixo |
| 6. Plano gratuito sem `--project` | confirmado | saída 1, `No currently active project`, `firebase use --add`, nenhuma requisição |
| Repasse de argumentos pelo `pnpm` | confirmado | `--help` chega ao `firebase deploy` |
| Âncora `#prazos-de-retenção-declarados` | confirmado por réplica da regra de slug do GitHub | a página não foi renderizada no GitHub |
| As quatro coleções gravam um tipo que a TTL lê | confirmado | `Timestamp` nas quatro, no emulador |
| Comportamento do plano gratuito real, políticas ao perder o faturamento, `firebase-tools@latest` | impossível sem infra externa | roteiros em `criterios-aceite.md` |

### CLI contra o servidor falso

`HOME` temporário, token fictício, projeto inventado e um gancho de `require` que recusa conexão para fora de
`127.0.0.1`. A única tentativa externa foi a `firebase-public.firebaseio.com` (aviso da própria CLI), e foi recusada.
O servidor imita a semântica de `updateMask` e de `ttlConfig`; ele não é o Google.

| Cenário | Saída | Efeito |
|---------|-------|--------|
| Comando normal, base nova, com faturamento | 0 | 12 índices, 4 `PATCH` com `ttlConfig` |
| Republicar, com e sem `--force` | 0 | nenhum `PATCH`, nenhum `DELETE` |
| `firestore:indexes --pretty` | 0 | `[auditEvent.expiresAt] -- (no indexes) TTL(ACTIVE)` e as outras três |
| Regras, depois plano gratuito, com recusa de TTL | 0 e 0 | regras ativas, 12 índices, 4 `PATCH` com `updateMask=indexConfig` |
| Plano gratuito de novo, com e sem `--force` | 0 | nenhuma mudança |
| Projeto passa a pago e usa o comando normal | 0 | 4 `PATCH`, 4 políticas |
| Plano gratuito sobre políticas ativas, com e sem `--force` | 0 | 4 políticas preservadas, aviso `won't be deleted` |
| Volta ao gratuito e usa o comando normal | 0 | nenhum `PATCH` |
| Gratuito usa o comando normal (regras antes) | 0 e 1 | regras ativas, 12 índices, nenhuma política; repetir dá o mesmo |
| Regras e índices juntos, com recusa | 1 | 12 índices, regras não ativadas |
| `--dry-run` com recusa | 0 | não detecta nada |
| TTL ligada à mão, primeira publicação com `--force` | 0 | 4 políticas mantidas |
| Arquivo da `main` (`fieldOverrides: []`) com `--force` sobre TTL à mão | 0 | **remove as 4**, o defeito que a mudança corrige |
| Arquivo sem a entrada de `notification`, sem `--force` | 0 | 4 políticas mantidas, CLI cita 1 override fora do arquivo |
| O mesmo com `--force` | 0 | sobram 3 políticas |

A cópia gerada não contém `ttl`, o `firebase.json` dela aponta só os índices, e o `.gitignore:326` cobre a pasta.

## Critérios de aceite

| Critério | Status | Meio |
|----------|--------|------|
| Quatro políticas declaradas | PASS | unit, leitura, emulador (tipo do campo) |
| Comando normal publica índices e retenção | PASS | CLI contra servidor falso |
| Sem faturamento, sem erro | PASS | CLI contra servidor falso |
| Republicar não remove | PASS | CLI contra servidor falso |
| Remover política derruba o teste | PASS | unit, mutação |
| Coleção nova descoberta | PASS | unit, mutação |
| ROPA igual ao código | PASS | unit, mutação |
| Passo de retenção no roteiro | PASS | leitura, `git grep` |
| Restauração manda republicar | PASS | leitura |
| Nenhum roteiro junta regras e índices | PASS | leitura, `git grep`, servidor falso |
| Políticas ativas em projeto real | não coberto | manual |
| Plano gratuito real | não coberto | manual |
| Documento vencido apagado | não coberto | manual |
| `firebase-tools@latest` | não coberto | manual |

## Decisões de custo de teste

Nenhum teste permanente novo. O `firestoreRetention.test.ts` (11 casos, sem processo externo) cobre a política, a
coleção nova, a ROPA e a cópia do plano gratuito, e as mutações mostram que ele reprova.

| Módulo tocado | Por que sem teste novo |
|---------------|------------------------|
| `payment-event.repository.ts` | só o comentário mudou; `paymentEventRepository.test.ts` já confere o prazo de 30 dias |
| `firestore.indexes.json` | `firestoreRetention.test.ts` e `firestoreIndexes.test.ts` |
| `firestore-free-plan.mjs` | caso próprio no teste novo; o comportamento da CLI é de terceiro e foi medido uma vez |

O tipo `Timestamp` foi medido com um teste temporário no emulador, apagado depois. Não virou teste permanente porque os
registros já são tipados como `Date` e a conversão é do Admin SDK.

## Lacunas

| Lacuna | Veredito |
|--------|----------|
| O emulador não aplica TTL | continua aberta; só o projeto real prova |
| Cópia do plano gratuito sem teste contra a CLI | fechada por medição nesta etapa; teste automatizado fora de escopo |
| Ordem dos comandos nos roteiros sem teste | conferida de novo por `git grep`; teste fora de escopo |
| Campo com outro nome (`purgeAt`) ou gravação fora de repositório | continua aberta; limite aceito no plano |
| Repositório sem mapper que grava `...record` | continua aberta; nenhum caso hoje |

## Para o fechamento da spec

- O `CHANGELOG.md` ainda não tem o aviso de exclusão em massa. O texto está no plano (§6).
- Na mesma seção "Não lançado", a nota do `usage-credits` manda publicar os índices para o `creditEntry`. Quem seguir
  essa nota liga a TTL junto, então o aviso precisa ficar visível para ela também.
- A spec `firebase-rules-deploy-ci` ainda descreve os comandos antigos (achado do `review.md`, continua aberto).

## Sem app nem browser

O diff não tem superfície de UI: índices, um script, um teste, configuração do turbo, um comentário e documentação. Não
subi `app`, `web` nem `api`, não usei `agent-browser`, e não há print, nota do Impeccable nem conferência de tema,
responsivo ou idioma.

## Ambiente

Subi apenas os emuladores de Firestore e Storage (projeto `demo-next-boilerplate`), pelo próprio `pnpm test` e por um
`emulators:exec`, e o servidor falso numa porta aleatória de `127.0.0.1`. As portas estavam livres antes, nada foi
reutilizado, e todas voltaram a ficar livres. Os arquivos temporários foram apagados. Nenhum dado de dev foi criado fora
do emulador e nenhuma conta foi criada.
