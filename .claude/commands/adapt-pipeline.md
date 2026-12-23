---
description: Adapta o pipeline genérico à stack deste repositório. Lê o código e reescreve só os blocos marcados com stack:begin/stack:end e as skills de stack (write-tests, new-crud, new-api-route, i18n-sync). Não remove nem troca nenhuma skill que os agents citam. Termina com a checagem de referências.
argument-hint: '[--board <card-id> | --dry-run]'
allowed-tools: Read, Write, Edit, Grep, Glob, Bash, Skill
---

# /adapt-pipeline

Argumentos: **$ARGUMENTS**

O repositório recebeu o pipeline genérico (agents, comandos, regras, docs e skills). O texto genérico funciona
sozinho, mas manda descobrir a stack a cada execução. Este comando faz a descoberta uma vez e grava o
resultado nos lugares marcados, para os agents trabalharem com as regras concretas do repositório.

## Limites

- Só muda o conteúdo **entre** `<!-- stack:begin <id> -->` e `<!-- stack:end <id> -->`. Os marcadores ficam,
  com o mesmo id, para uma adaptação futura poder refazer o trabalho.
- Fora dos blocos, nenhuma linha muda. Processo, gates do pipeline, formatos de artefato e regras de branch e
  commit são os mesmos em qualquer repositório.
- Nenhuma skill citada sai de um agent ou comando, e nenhuma é trocada por outra. Pode acrescentar a menção a
  uma skill que o repositório já tinha em `.claude/skills/` quando ela cobre o assunto do bloco (ex.: uma skill
  própria de criar entidade no bloco `reference-slice` do `desenvolvedor`).
- Skills de terceiros (as do `skills-lock.json`) não são editadas.
- Nada de inventar padrão. Se o código não mostra como algo é feito (não há testes, não há i18n), o bloco diz
  isso e diz o que fazer nesse caso. Não crie infraestrutura nova.

## 1. Ler o repositório

Leia, nesta ordem, e anote o que encontrar:

1. `CLAUDE.md`, `AGENTS.md`, `CLAUDE.md` aninhados e `.claude/rules/*.md` que não vieram do pipeline.
2. Manifestos e lockfiles (`package.json` de cada workspace, `pnpm-lock.yaml`/`package-lock.json`/`yarn.lock`,
   `pyproject.toml`, `go.mod`, `Cargo.toml`, `Gemfile`, `composer.json`…), configs de lint/format/test/build e os
   workflows de CI em `.github/workflows/`.
3. A estrutura de pastas até dois níveis e, para cada camada (API, front, pacotes compartilhados), o recurso
   mais completo e recente: é o slice de referência se o `CLAUDE.md` não indicar outro.
4. Como o código faz: acesso a dados, validação de entrada, autorização, erros devolvidos pela API, chamadas do
   front para a API, formulários, textos de UI e tradução, testes (runner, onde ficam, mocks), e como o app sobe
   localmente.
5. As skills que o repositório já tinha em `.claude/skills/` (as que não estão no `skills-lock.json` nem vieram
   do pipeline).

## 2. Reescrever os blocos

Liste todos os blocos: `grep -rn "stack:begin" .claude docs`. Para cada um, troque o conteúdo pela versão
concreta: nomes de arquivo, comandos e padrões reais do repositório, com caminho. Mantenha o tamanho próximo do
genérico; o bloco orienta, não documenta o projeto inteiro. Use o mesmo id em todos os arquivos para o mesmo
assunto e escreva o mesmo fato do mesmo jeito em todos eles.

Os blocos que mais pesam:

- `quality-gates`: os comandos exatos de lint, format, typecheck, teste e build, e a linha que o CI roda.
- `golden-rules`: as regras do `CLAUDE.md` que um revisor cobraria num diff.
- `reference-slice`: o recurso que serve de modelo, com os arquivos por camada.
- `ui-stack`: framework de UI, design system, tokens e tema. Num repositório sem front, diga que não há UI e
  que as skills de design só se aplicam se a tarefa criar uma.
- `commit-scopes`: os escopos de commit a partir das pastas de apps e pacotes.

## 3. Reescrever as skills de stack

`write-tests`, `new-crud`, `new-api-route` e `i18n-sync` em `.claude/skills/`: mantenha `name` e o papel na
`description`, e reescreva os blocos com o procedimento do repositório (onde fica cada arquivo, o que copiar do
slice de referência, como rodar). Quando a skill não se aplica (ex.: repositório sem API HTTP), o bloco diz isso
e aponta o que fazer no lugar, sem apagar a skill: os agents continuam citando-a.

## 4. Atualizar o checklist de revisão

Em `docs/review-checklist.md`, os blocos de invariantes passam a listar as invariantes concretas que saem das
regras do passo 2. Mantenha a numeração das seções e os formatos fixos.

## 5. Conferir

```bash
python3 .claude/scripts/check-skill-refs.py .
```

A checagem reprova se algum agent ou comando citar uma skill que não existe em `.claude/skills/` e se algum
bloco `stack:begin` ficar sem o `stack:end` correspondente. Ela precisa passar antes de terminar.

Com `--dry-run`, não grave nada: mostre, por arquivo e por bloco, o que mudaria.

## 6. Encerrar

- Modo local: mostre o resumo (blocos reescritos por arquivo, skills de stack reescritas, skills próprias do
  repositório que passaram a ser citadas, o que ficou sem padrão no código) e pare. Não commite.
- Modo board (`--board <card-id>`, ver `.claude/rules/board-mode.md`): faça um commit
  `chore(claude): adapt the agent pipeline to this repository` na branch em que a sessão começou, dê push e
  termine com `complete_stage`. O `summary` traz o mesmo resumo do modo local.
