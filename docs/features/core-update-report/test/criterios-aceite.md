# Critérios de Aceite (Checklist)

Status: ✅ passou, ❌ falhou, 🔒 não verificado. "unit" é `pnpm core:status:test`; "e2e" é o comando rodado em
clones descartáveis deste repositório.

- [x] **Partida, última versão e distância** ✅ (unit, e2e)
  Num fork na 1.0.0 com o core na 1.2.0, a saída mostra as duas versões e "Versões novas: 2 (1.1.0, 1.2.0)". A
  ordem é numérica (1.10.0 depois de 1.9.0) e tag de pré-release não conta.

- [x] **Número do produto não vira versão do core** ✅ (unit, e2e)
  O `version` do fork só vale como partida quando o `CHANGELOG.md` dele tem uma entrega daquela versão igual à do
  core. Um fork anterior à 1.0.0 com o campo em `1.0.0`, com ou sem changelog próprio, continua vendo a 1.0.0, e um
  fork da 1.0.0 com o campo em `1.1.0` continua vendo a 1.1.0 como nova, com o aviso para voltar o número.

- [x] **Entregas e passos manuais por versão** ✅ (unit, e2e)
  Cada versão do intervalo lista as entregas e, numa seção própria, os passos manuais com o texto inteiro. Versão
  sem passos aparece como "Não informado no changelog." e versão sem a seção também diz "Nenhuma entrega listada no
  changelog.". O texto vem do `CHANGELOG.md` da última tag.

- [x] **A previsão bate com o merge** ✅ (unit, e2e)
  A lista de conflitos é igual à de `git diff --name-only --diff-filter=U` depois do merge da mesma tag, com
  conflito de conteúdo, arquivo apagado de um lado e renome. Rodado fora da raiz do repositório, o comando erra a
  lista "sem conflito"; o guia manda rodar da raiz (ver o defeito no `report.md`).

- [x] **Nada muda no fork** ✅ (unit, e2e)
  `git status`, índice, `HEAD`, branches e tags são iguais antes e depois, inclusive com arquivo sujo, arquivo no
  índice e arquivo não rastreado. A única escrita visível são as refs em `refs/core/`.

- [x] **Tags do fork não interferem** ✅ (unit, e2e)
  Um fork com tags `v*` próprias, uma delas com o nome de uma versão do core, recebe o mesmo relatório, também com
  `fetch.prune` e `fetch.pruneTags` ligados. As tags dele ficam como estavam.

- [x] **Falta de remoto, de tag ou de acesso** ✅ (unit, e2e)
  Sem o remoto `upstream`, sem tag publicada ou sem acesso, o comando sai com 1 e diz no stderr o que falta. Ele
  não mostra relatório com dados de uma busca anterior, e a mensagem de erro do git não traz a senha da URL.

- [x] **Git antigo, clone raso e histórico separado** ✅ (unit, e2e)
  Cada caso tem mensagem própria e código 1. O clone raso manda usar `git fetch --unshallow`; o fork sem histórico
  em comum recebe a explicação e o `git diff` manual. O git antigo foi simulado com um executável falso.

- [x] **Erro na simulação do merge** ✅ (unit)
  Se o `git merge-tree` não devolve a árvore, o comando sai com 1 e não imprime relatório. Se o git prevê conflito
  sem apontar arquivo, a seção diz "O git prevê conflito, mas não aponta o arquivo.".

- [x] **Fork anterior à 1.0.0** ✅ (unit, e2e)
  Com `version` 5.2.3, o relatório informa o ponto em comum, lista desde a 1.0.0 e aponta para o guia. Os passos do
  guia funcionam com o `CHANGELOG.md` intacto, apagado ou reescrito.

- [x] **Fork entre duas versões e fork com squash** ✅ (unit, e2e)
  O fork que já tem parte da próxima versão vê esses itens como contagem. O fork que atualizou por squash recebe o
  aviso, e `git merge -s ours` faz o aviso sumir sem mudar a árvore. O botão "Squash and merge" do GitHub não foi
  exercitado; o teste usou `git merge --squash`.

- [x] **Opção para automação** ✅ (unit, e2e)
  `--exit-code` devolve 2 com versão nova, 0 sem versão nova e 1 em erro, por `node` e por `pnpm core:status`. Sem a
  opção, relatório pronto devolve 0. Opção desconhecida devolve 1.

- [x] **Fork atualizado** ✅ (unit, e2e)
  A saída diz "Sem versão nova" e nomeia a última versão. Vale também para o fork clonado da `main` depois do corte e
  antes da tag.

- [x] **Guia** ✅ (e2e)
  "Atualizar a partir do core" começa por `pnpm core:status`, manda fazer o merge a partir da tag e fechar a PR com
  merge commit. Os comandos do fork sem o script, do merge, do squash e da automação rodaram como escritos.

- [ ] **Passo no GitHub Actions** 🔒 (leitura)
  O job `verify` roda `pnpm core:status:test` depois da linha do turbo, e `docs/SETUP.md`, `README.md` e `CLAUDE.md`
  descrevem o passo. A execução no runner do GitHub só dá para medir numa PR.

## Roteiro de teste manual

Faça tudo em um diretório temporário. Nenhuma tag deve ser criada no repositório de trabalho.

1. Clone o repositório duas vezes: `core` e `fork`. No `core`, crie a tag `v1.0.0` em `cd94753`. Corte a `v1.1.0` e
   a `v1.2.0` pelo roteiro do `CHANGELOG.md`, mudando na 1.2.0 o `README.md` e apagando um documento.
2. No `fork`, volte a `cd94753`, apague as tags locais, renomeie `origin` para `upstream` apontando para o `core`,
   edite os mesmos dois arquivos e commite.
3. Rode os três comandos do guia para fork sem o script. Esperado: versão 1.0.0, duas versões novas, `README.md` e o
   documento apagado na lista de conflitos; `git tag -l` vazio.
4. Rode `git merge core/v1.2.0`. Esperado: os mesmos arquivos em `git diff --name-only --diff-filter=U`.
5. Desfaça o merge, rode `pnpm core:status --exit-code`. Esperado: código 2. Depois do merge concluído, código 0 e
   "Sem versão nova".
6. Aponte `upstream` para um caminho que não existe. Esperado: "O comando `git fetch` falhou" e código 1.
7. Remova o `upstream`. Esperado: a mensagem com `git remote add upstream <url-do-boilerplate>` e código 1.
