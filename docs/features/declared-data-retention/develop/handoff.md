# Handoff: prazos de retenção que valem de verdade

Implementado em 2026-12-24, dentro de um ciclo do agent-board, a partir de [`analyze/plan.md`](../analyze/plan.md).
Nada foi publicado em projeto Firebase e nada foi commitado.

## Blueprint e arquivos

| Item do plano | Arquivos |
|---------------|----------|
| 1. Quatro políticas | `firestore.indexes.json` |
| 2. Plano gratuito | `scripts/firestore-free-plan.mjs` (novo), `package.json` (`firestore:indexes:free-plan`) |
| 3. Teste | `apps/api/__tests__/firestoreRetention.test.ts` (novo, 11 casos) |
| 4. Cache do turbo | `apps/api/turbo.json` (novo) |
| 5. Comentário | `apps/api/(shared)/repositories/payment-event.repository.ts` |
| 6. Documentação | `docs/PRE-PRODUCTION.md` (§1, §1.3, §1.9, §1.13 nova, itens 12 e 16), `docs/BACKUP.md`, `docs/ROPA.md`, `docs/SETUP.md`, `docs/FORKING.md`, `docs/SECURITY.md`, `docs/delivery/02-infra-hardening.md`, `docs/PAYMENTS.md`, `firestore.rules` (só o cabeçalho) |

Contrato do SDK, rotas, guards, UI, i18n e env não mudaram. Não há `error.code` novo, então `apiErrors` e a paridade de
idiomas não se aplicam. Sem UI, nenhuma skill de design nem o `hallmark` rodaram. `ponytail` (full) guiou a
implementação e `humanizer` a prosa.

## Desvios do plano

Nenhum no formato. O `biome check --write` reformatou o `it.each` do teste. O `CHANGELOG.md` fica para o fechamento da
spec, com o texto que está no plano (§6).

## Atalhos deliberados

- O teste descobre coleção que vence pelo nome do campo (`expir*At`) no repositório ou no mapper. Campo com outro nome
  (`purgeAt`) ou gravação fora de repositório passa sem aviso. Rever se uma coleção assim aparecer.
- A conferência dos prazos da ROPA procura o texto `const NOME = N;` no arquivo citado. Uma constante escrita como
  expressão (`60 * 24`) reprova o teste e pede ajuste nele.
- A cópia do plano gratuito não tem teste contra a CLI no repositório; o teste só confere o JSON gerado.

## Validação

| O que | Comando | Resultado |
|-------|---------|-----------|
| Lint e formatação | `pnpm check` | 1519 arquivos, sem erro |
| Tipos | `pnpm --filter api typecheck` | sem erro |
| Suíte da `api` | `pnpm turbo run test --filter=api` | 185 arquivos, 2847 testes aprovados |
| Retirar cada uma das 4 políticas, uma por vez | mesmo comando, depois de uma execução verde | `cache miss` e 6 falhas citando a coleção, nas 4 vezes |
| Trocar 90 por 60 dias só na ROPA | mesmo comando | `cache miss` e 1 falha, a dos prazos |
| Repositório temporário `coupon` com `expiresAt`, sem política | `vitest run __tests__/firestoreRetention.test.ts` | reprova citando `coupon`; arquivo removido depois |
| Plano gratuito sem `--project` | script e `./node_modules/.bin/firebase deploy --config .firebase/free-plan/firebase.json --only firestore:indexes`, com `HOME` temporário e proxy fechado | saída 1, pede `firebase use --add` |
| Repasse de argumentos pelo `pnpm` | `pnpm firestore:indexes:free-plan --help` | `--help` chega ao `firebase deploy` |
| Cópia gerada | `grep -c ttl .firebase/free-plan/firestore.indexes.json` | 0 |
| Roteiros | `git grep "firestore:rules,firestore:indexes" -- docs firestore.rules ':!docs/features'` e `git grep "fields ttls update" -- docs ':!docs/features'` | nenhum resultado |

## A verificar no `/test`

- Os cenários de CLI contra servidor HTTP falso (plano, §4.1 e §10) não foram repetidos nesta etapa: comando normal
  termina em 0 com 12 índices e 4 `PATCH` com `ttlConfig`; `--only firestore:rules` e depois
  `pnpm firestore:indexes:free-plan --project <id-inventado>` terminam em 0 sem `ttlConfig`; republicar, com e sem
  `--force`, não gera `PATCH` nem `DELETE`; a cópia sobre um projeto que já tem políticas não as remove.
- O plano gratuito sem `--project` falha com a mensagem acima numa máquina sem `firebase use` para a pasta
  `.firebase/free-plan`. Repro: a linha da tabela.
- A âncora `#prazos-de-retenção-declarados` da ROPA resolve na renderização do GitHub.

## Decisões em aberto e bloqueios

Nenhum bloqueio. Ficam sem resposta, porque exigem projeto real: se o plano gratuito recusa o `PATCH` com `ttlConfig`,
se ele aceita a isenção de índice simples da cópia e o que acontece com políticas ativas quando o faturamento cai.

## Infra pendente para a pessoa

1. Num projeto descartável sem faturamento, publicar o arquivo com `ttl: true` e anotar se há recusa e onde ela aparece.
2. No mesmo projeto, rodar `pnpm firestore:indexes:free-plan --project <id>` e confirmar que termina sem erro.
3. No projeto com faturamento, ler o aviso da `PRE-PRODUCTION.md` §1.13 antes de publicar: a primeira ativação apaga em
   massa o que já venceu.
4. Publicar os índices, conferir as quatro linhas `TTL(ACTIVE)` e publicar de novo para ver que a CLI não pergunta nada.

## Lacunas de teste conhecidas

- O emulador não aplica TTL: a remoção de documento vencido só se observa no projeto real.
- Nenhum teste cobre a ordem dos comandos nos roteiros; é leitura.
