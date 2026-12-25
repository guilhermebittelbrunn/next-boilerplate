# Handoff: gerador de CRUD (`pnpm crud`)

Passos 1 a 11 do plano escritos, na branch `feat/crud-code-generator`. No passo 12, falta só o `test:emulator`.

## Blueprint e arquivos

| Passos | Arquivos |
|---|---|
| 1 | `apps/api/(shared)/lib/organization-records.ts` (novo), `account-erasure.ts`, `account-export.ts` e testes em `apps/api/__tests__/` |
| 2 | `apps/app/__tests__/topNavigationCommon.test.tsx` |
| 3 a 9 | `turbo/generators/` (workspace `@repo/generators`), `package.json`, `pnpm-workspace.yaml`, lockfile |
| 10 | `scripts/crud-check.mjs`, script `crud:check`, job `generator` em `.github/workflows/ci.yml` |
| 11 | `.claude/skills/new-crud/SKILL.md`, `CLAUDE.md`, `AGENTS.md`, `README.md` e, em `docs/`, `AI-WORKFLOW`, `ARCHITECTURE`, `FORKING`, `PRE-PRODUCTION`, `SETUP`, `review-checklist` |

## Contrato

O SDK do core não muda. O gerador acrescenta, no fork, tipos, action e membro no `Client`. Quem consome o registro
novo da `api` é a exclusão e a exportação de conta.

## Códigos de erro

Nenhum no core. Cada recurso gerado acrescenta `X_NOT_FOUND` em `apiErrors` nos três idiomas.

## Desvios

- Testes da `api` gerados como `<camelPlural>Route.test.ts` e `<camel>Schema.test.ts`, porque o Biome recusa nome com
  hífen.
- `templates/appPages.ts` existe além dos arquivos previstos.
- O switch aparece também na tela de criar (`entity` só o tem na edição).
- Formulário sem títulos de seção; `aria-label` do switch no formato "Campo: nome".
- Texto opcional vazio vira `null` no schema.
- A checagem de índice ignora `organization-member` e `organization-invitation`.
- O teste "sem o slice `entity`" é uma aproximação: renomeia, não apaga.
- Passos 8 e 9 num commit só.
- `runCrud.test.ts` tem limite de 120 s no bloco. Na primeira execução do `crud:check`, três testes passaram dos 20 s:
  cada geração abre um processo do Biome por arquivo, em série, e o turbo roda as outras suítes ao mesmo tempo.

Decisões tomadas sem confirmação: os itens acima.

## Atalhos deliberados

- Uma chamada do Biome por arquivo (cerca de 3 s por geração, medido nos passos anteriores com a máquina livre).
  Agrupar as chamadas se o tempo incomodar ou se o limite do teste estourar.
- A falha de escrita só é testada com um arquivo somente leitura.
- Chaves de dicionário e `apiErrors` em uso são lidas só do `en`.
- `ErasureStepName` é lido por regex.
- O título de aba compara apenas com `routes.platform` e `account.title`.
- `turbo/generators/package.json` não declara dependências próprias.

## Telas e skills de design

Os templates copiam as telas de `entity`. `hallmark`, `sloplint` e as demais skills de design não rodaram, e não há
bloco de escolhas. Fica para o `/test` (`/impeccable audit`).

## Pendências

- Cada recurso gerado num fork exige publicar um índice do Firestore antes de subir a API.
- O plano registra o job `audit` vermelho em `main` por aviso em `domutils`; não conferi nesta etapa.

## Validação

- `pnpm crud:check`, execução completa: saiu 0 em 368 s. Na cópia com `product` e `category`,
  `turbo run lint typecheck test` terminou com 32 de 32 tarefas (190 arquivos de teste na `api`, 226 na `app`), e a
  segunda geração de `product` foi recusada sem mudar arquivo.
- `git status --porcelain` do worktree: mesmo hash antes e depois do `crud:check`.
- Duas execuções anteriores não chegaram ao fim: a primeira saiu 1 (três testes de `runCrud.test.ts` passaram de 20 s,
  o que levou ao limite de 120 s) e a segunda foi interrompida pelo limite de tempo do comando.
- `pnpm turbo run lint typecheck test` no worktree, sem recurso gerado: interrompido pelo prazo da execução, sem
  resultado.
- `test:emulator`: não rodado, por prazo (há JDK 21 em `/usr/libexec/java_home`; o `java` padrão é o 17).

Medido nos blocos anteriores desta etapa (não repeti):

- Numa cópia com `product`, `category` e `salesOrder` gerados, `pnpm check` saiu limpo (1630 arquivos) e
  `turbo run typecheck test` de `api`, `app`, i18n e SDK passou (192 arquivos de teste na `api`, 228 na `app`). Só
  `@repo/generators#test` falhava; corrigido depois (40/40).
- `pnpm crud` num pseudo-terminal, com um campo de texto, gerou `widget`. Ctrl+C saiu com 1 sem alterar arquivo.

## A verificar no `/test`

Seguir a seção 13 do plano. Sem medição até aqui:

- Telas geradas nunca abertas no navegador: lista, criar, editar, alternar, excluir e desfazer, em claro, escuro,
  celular e nos três idiomas.
- Perguntas interativas de seleção, opções e switch (`pnpm crud` sem `--args`).
- Saída pelas perguntas igual à do arquivo de respostas equivalente.
- Exportação e exclusão de conta contra o emulador, com um recurso gerado.
- `sloplint` nos `.tsx` gerados.
- O job `generator` no GitHub Actions (tempo dentro dos 15 minutos).

## Lacunas de teste

`pnpm build` não rodou. O recurso gerado não tem teste de emulador nem E2E.
