# Revisão: prazos de retenção que valem de verdade

Feita em 2026-12-24, dentro de um ciclo do agent-board, sobre `git diff origin/main...HEAD` em `8dce4076`. A revisão leu o
diff e o fonte do `firebase-tools` 15.30.1 instalado e rodou os gates estáticos. Nenhuma suíte rodou e nada foi publicado
em projeto Firebase.

**Veredito: segue para o `/test`.** Nenhum bloqueante. As correções são só de documentação.

## Branch

`feat/declared-data-retention`, reutilizada (o board define o nome). `origin/main` está contida nela. Regex do padrão:
`branch OK: feat/declared-data-retention`.

## Achados

As linhas são as de `8dce4076`, antes das correções.

| Severidade | Onde | Problema | Ação |
|------------|------|----------|------|
| 🟡 | `docs/PRE-PRODUCTION.md:77`, `:176`, `:224`, `:288`, `:314`, `:353`, `:1080` | Sete passos mandam publicar índices sem avisar que o comando agora apaga em massa o que venceu. O §1.1 e o §1.10 falam justamente com fork em produção | corrigido |
| 🟡 | `docs/FORKING.md:359`, `docs/SETUP.md:443`, `docs/SECURITY.md:85`, `docs/delivery/02-infra-hardening.md:103` | O aviso vinha depois do bloco de comando, ou era só "ver §1.13", sem dizer que há exclusão sem volta | corrigido |
| 🟡 | `docs/PRE-PRODUCTION.md:419-420` | Dizia que, sem faturamento, o vencido fica "até a exclusão da conta". É falso para duas das quatro coleções: a exclusão só anonimiza `auditEvent` (`account-erasure.ts:235-237`) e não toca em `paymentEvent` | corrigido |
| 🟡 | `docs/delivery/02-infra-hardening.md:102` | `--only firestore:rules,storage` num comando só. Sem bucket criado, a CLI lança erro na fase `prepare` do Storage (`lib/gcp/storage.js:47-48`) e as rules do Firestore não são publicadas. Também contrariava o `SECURITY.md`, que manda as rules do Firestore sozinhas | corrigido: três comandos |
| 🟢 | `docs/ROPA.md:260-262` | Não dizia o que acontece com o prazo antes da publicação, nem que o número se repete nos registros acima da tabela, que o teste não lê | corrigido |
| 🟢 | `docs/PRE-PRODUCTION.md:934` | Faltava o efeito visível da política: o convite vencido some da lista do dono e o link troca `ORGANIZATION_INVITATION_EXPIRED` por `ORGANIZATION_INVITATION_INVALID` (`organization-invitation.repository.ts`, `acceptByTokenHash`) | corrigido |
| 🟢 | `apps/api/__tests__/firestoreRetention.test.ts:45-65` | Repositório sem mapper que grava `...record`, com o tipo vindo de outro arquivo, escapa da varredura. Nenhuma coleção atual cai nesse caso | registrado como lacuna |
| 🟢 | `scripts/firestore-free-plan.mjs:24-27` | O `firebase.json` da cópia é fixo. Um fork que declare `database` com nome próprio publicaria os índices no `(default)`. O core tem um banco só | registrado |
| 🟢 | `specs/features/firebase-rules-deploy-ci.md:37-41` | Descreve os comandos antigos, e o job que ela propõe passaria a ligar a retenção e a falhar em fork sem faturamento | fica para quem mantém o backlog |

## Afirmações do handoff conferidas por leitura

- **O teste não passa por vacuidade.** `staleExceptions` e `unexpected` exigem que a varredura encontre as sete coleções
  com campo de vencimento; uma regex que não casasse com nada reprovaria. A remoção de política e a coleção nova passam pela
  mesma função que o caso principal usa.
- **O cache do turbo enxerga os arquivos da raiz.** `turbo run test --filter=api --dry=json` lista
  `../../firestore.indexes.json`, `../../docs/ROPA.md` e `../../scripts/firestore-free-plan.mjs` entre as entradas de
  `api#test`, com os hashes dos blobs, junto dos arquivos do pacote. `dependsOn: ["^test"]` e `env: []` continuam herdados.
- **A cópia do plano gratuito preserva índices e políticas.** Sem a chave `ttl`, `patchField` usa
  `updateMask=indexConfig`, e `fieldMatchesSpec` só avisa que a política não será apagada. Como a remoção compara coleção e
  campo, nem `--force` tira uma política que tem entrada no arquivo.
- **A cópia não atrapalha o `pnpm check`.** Com `.firebase/free-plan/` gerado, o Biome checou os mesmos 1519 arquivos: ele
  respeita o `.gitignore`. A cópia foi apagada depois.
- **A saída de conferência existe.** `prettyFieldString` monta `[coleção.campo] -- (no indexes) TTL(estado)`.
- **As quatro coleções gravam `Date`**, que o Admin SDK persiste como Timestamp. Texto ISO seria ignorado pela política.
- **Os prazos batem:** 365, 90, 7 e 30 dias, nas constantes citadas pela ROPA.
- **A âncora `#prazos-de-retenção-declarados`** segue o mesmo formato acentuado que outros documentos já usam.

## Segurança

Revisão focada no diff. Nenhum achado com principal afetado.

- `expiresAt` é definido só no servidor, e as rules seguem negando tudo ao cliente. Ninguém de fora escolhe o que a TTL
  apaga.
- Eventos sensíveis da auditoria não recebem o campo, então continuam guardados.
- A deduplicação do webhook perde o registro depois de 30 dias. A constante já previa isso, e as reentregas automáticas da
  Stripe vão até três dias, segundo o comentário do repositório.
- O script lê um arquivo versionado, grava em pasta ignorada pelo git e não monta comando com entrada externa. A mudança em
  `firestore.rules` é só no cabeçalho.

## Raio de impacto

Nenhum contrato de SDK, rota, guard, `error.code` ou tradução mudou. O efeito está na próxima publicação de índices de
cada fork, feita por qualquer motivo: ela liga as quatro políticas. O aviso no `CHANGELOG.md` ainda não existe. O texto está
no plano (§6) e entra no fechamento da spec.

Corte da spec: seis de seis itens no código e nos documentos. Há um desvio já registrado no plano: o comando próprio é o do
projeto sem faturamento, e não o da retenção.

## Correções aplicadas

- `docs/PRE-PRODUCTION.md`: aviso de exclusão em massa no começo da §1, lembrete em cada comando de índices, texto certo
  sobre o que a exclusão da conta alcança e efeito da política sobre o convite.
- `docs/FORKING.md` e `docs/SETUP.md`: aviso antes do bloco de comando.
- `docs/SECURITY.md`: o comentário do comando diz que ele apaga o que já venceu.
- `docs/delivery/02-infra-hardening.md`: aviso antes do bloco e três comandos separados.
- `docs/ROPA.md`: o que acontece sem a política e onde mais corrigir o número. A tabela não mudou.

## Verificar no `/test`

1. **Suíte da `api`.** O teste lê a `docs/ROPA.md`, que mudou aqui, então o resultado do handoff não vale mais. Repro:
   `pnpm turbo run test --filter=api`; esperado `cache miss` e os 11 casos de `firestoreRetention.test.ts` verdes.
2. **Remover uma política depois de uma execução verde.** Repro: apagar a entrada de `notification` em
   `firestore.indexes.json`, repetir o comando do item 1 e desfazer. Esperado: `cache miss` e falha citando `notification`.
3. **Prazo divergente.** Repro: trocar 90 por 60 na tabela da ROPA. Esperado: falha só no caso dos prazos.
4. **Coleção nova real.** Repro: criar `coupon.repository.ts` temporário com `super(db, "coupon")` e `expiresAt`. Esperado:
   falha com `missing: ["coupon"]`.
5. **CLI contra servidor HTTP falso** (plano, §4.1 e §10), sem nenhuma conexão externa. Esperado: `--only firestore:indexes`
   termina em 0 com 12 índices e quatro `PATCH` com `ttlConfig`; republicar, com e sem `--force`, não gera `PATCH` nem
   `DELETE`; a cópia do plano gratuito não envia `ttlConfig` e não remove política existente.
6. **Plano gratuito sem `--project`.** Repro: `HOME` temporário, proxy fechado e `pnpm firestore:indexes:free-plan`.
   Esperado: saída 1 antes de qualquer publicação.

## Lacunas de teste

| Lacuna | Situação |
|--------|----------|
| O emulador não aplica TTL | continua aberta; só o projeto real prova |
| Ordem dos comandos nos roteiros | conferida por leitura; segue sem teste |
| Cópia do plano gratuito sem teste contra a CLI | aberta; item 5 da lista acima |
| Campo com outro nome (`purgeAt`) ou gravação fora de repositório | aberta; limite aceito no plano |
| Repositório sem mapper que grava `...record` | nova, aberta; nenhum caso hoje |

## Decisões tomadas sem perguntar

| Decisão | Regra |
|---------|-------|
| Avisar da exclusão em massa em todo comando de índices, e não só na §1.13 | `spec` (o roteiro precisa avisar antes da publicação) |
| Corrigir a frase sobre a exclusão da conta | `policy` (§4: medir e corrigir afirmação de documento) |
| Separar `storage` das rules do Firestore no roteiro de entrega | `repo_pattern` (`SECURITY.md` e `PRE-PRODUCTION.md` já separam) |
| Não tratar `database` com nome próprio no script | `least_impact` |
| Não editar a spec `firebase-rules-deploy-ci` | `least_impact` |

## Não verificado

Se o plano gratuito recusa `ttlConfig` ou a isenção de índice simples, se o `firebase-tools@latest` age como a 15.30.1 e o
que a documentação atual do Firebase diz sobre cobrança e prazo da remoção. Os dois primeiros exigem projeto real ou outra
versão da CLI; o último exige acesso às páginas.

## Gates

| Comando | Resultado |
|---------|-----------|
| `pnpm check` | `Checked 1519 files in 740ms. No fixes applied.` |
| `pnpm --filter api typecheck` | `tsc --noEmit --emitDeclarationOnly false`, sem erro |
| Paridade de i18n | não se aplica |

## Plano de commits

1. `docs: warn about the bulk deletion before every index publish`: `docs/PRE-PRODUCTION.md`, `docs/FORKING.md`,
   `docs/SETUP.md`, `docs/SECURITY.md`, `docs/ROPA.md`, `docs/delivery/02-infra-hardening.md`.
2. `docs(features): declared-data-retention`: `docs/features/declared-data-retention/review/review.md`,
   `docs/features/declared-data-retention/STATE.md`.

## Commits realizados

- `85cf1342` `docs: warn about the bulk deletion before every index publish`
- `docs(features): declared-data-retention`: o commit que contém este arquivo.

Os dois vão para `origin/feat/declared-data-retention` no fim desta etapa. A PR quem abre é o board.
