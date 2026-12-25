# Revisão: relatório de atualização do core para o fork

Escopo: `git diff origin/main...HEAD` até `8584b661`, contra `docs/review-checklist.md`, o corte de MVP da spec e
as decisões do plano. O script foi revisado por leitura e pelos manuais do git instalado (2.50.1). Antes do commit,
os 17 testes existentes rodaram sobre o script corrigido e passaram. Nenhum deles cobre os cenários das correções,
que continuam sem medição.

Veredito: segue para o `/test`. Um defeito 🔴 foi corrigido aqui; nenhum bloqueante ficou aberto.

## Branch

`feat/core-update-report`, nomeada pelo board e reutilizada. A base é `origin/main`, já incorporada. O nome passou
no regex do padrão (`branch OK: feat/core-update-report`).

## Achados

| Severidade | Onde | Problema | Ação |
|------------|------|----------|------|
| 🔴 | `scripts/core-status.mjs:145-161` (antes da correção) | O `version` do `HEAD` valia como versão do core só por coincidir com uma tag ou seção do changelog. Um fork anterior à 1.0.0 em que o produto trocou o campo para `1.0.0` recebia "Sem versão nova: este fork já contém a 1.0.0", código 0 com `--exit-code` e o aviso de squash. A receita desse aviso (`git merge -s ours`) marcaria como incorporado um código que o fork não tem. O mesmo vale para um fork da 1.0.0 com `1.1.0` como número do produto | corrigido |
| 🟡 | `scripts/core-status.mjs:339-348` | O `fetch` usa `--prune`. O manual do git diz que `fetch.pruneTags=true` acrescenta `refs/tags/*:refs/tags/*` quando há prune, o que apagaria as tags do produto. É possível que o git ignore essa configuração quando o comando já traz um refspec, mas o manual não garante | corrigido por precaução; medir no `/test` |
| 🟢 | `scripts/core-status.mjs:317` | Opção desconhecida sai com 1 e mostra o stack trace do `parseArgs`. Já estava no handoff | sem edição |
| 🟢 | `scripts/core-status.mjs:59` | `package.json` sem `version` aparece como "diz undefined"; com JSON inválido no commit, sai com 1 e stack trace | sem edição |
| 🟢 | `scripts/core-status.mjs:80`, `:124` | Uma linha iniciada por `#` dentro de bloco de código sem recuo some dos passos, e entrega escrita com `*` não é listada. O `CHANGELOG.md` atual não tem nenhum dos dois casos | sem edição |

## Correções aplicadas

- `scripts/core-status.mjs`, versão de partida: o `version` do `HEAD` só conta quando o `CHANGELOG.md` do fork tem,
  na seção daquela versão, ao menos uma entrega igual à do core. Sem isso, a partida é a versão no ponto em comum.
  Um changelog próprio do produto com um título `## [1.0.0]` não basta. `findStart` saiu, e `cameFromCore` entrou.
- `scripts/core-status.mjs`, textos: o aviso do fork anterior à 1.0.0 não afirma mais que o número "não é uma versão
  do core", e o cabeçalho mostra a versão do ponto em comum. O aviso de `version` divergente diz de onde veio a
  conclusão.
- `scripts/core-status.mjs`, busca: `--no-prune-tags` no `git fetch`.
- `docs/FORKING.md`: a seção do fork anterior à 1.0.0 cobre o `version` trocado pelo produto, e a receita de squash
  diz para rodar só depois do aviso.

Efeito colateral aceito: um fork que atualizou por squash e descartou o `CHANGELOG.md` do core volta a ver aquela
versão como nova, com o aviso para voltar o campo. O guia manda manter esse arquivo.

## Corte de MVP contra o código

| Critério | Leitura |
|----------|---------|
| Partida, última e distância | atende, com a correção da partida |
| Entregas e passos por versão | atende; versão sem a seção, ou só com tag, imprime "Não informado no changelog." |
| Conflitos e mudanças dos dois lados | atende; `merge-tree` recebe `HEAD` e a mesma tag que o guia manda mergear, e o script exige o OID antes de aceitar o código 1 |
| Não altera arquivo, branch nem índice | atende; os comandos são leitura, `merge-tree` e um `fetch` que só grava em `refs/core/` e no banco de objetos |
| Sem remoto ou sem tag | atende; código 1 e o que fazer |
| Fork anterior à 1.0.0 | atendia só com `5.2.3` no campo; corrigido |
| Opção para automação | atende; 0, 1 para erro e 2 para versão nova |
| Guia começa pelo comando | atende |

Git antigo, clone raso e histórico sem ponto em comum têm mensagem própria e código 1. Uma falha no `fetch`
encerra o comando antes do relatório.

## Segurança

Revisão focada com `security-audit`, em modo de orientação. Sem achado confirmado.

- O git roda por `spawnSync` com lista de argumentos, sem shell. Do nome da tag só passam três números, filtrados
  por `TAG_REF`, então ela não vira opção nem caminho.
- O script não lê nem imprime a URL do remoto. O stderr do `fetch` é repassado como veio; o git costuma omitir a
  senha da URL nas mensagens, e isso está na lista do `/test`.
- O changelog e os nomes de arquivo do core são impressos sem filtro. Quem controla o core já controla o código que
  o fork vai mergear e executar, então isso não cruza uma fronteira nova.
- O passo novo do CI não usa segredo e herda `contents: read`.

## Raio de impacto

- Nenhum app, pacote, contrato do SDK, `error.code` ou chave de i18n mudou.
- O `verify` ganha um passo em todo fork que incorporar esta versão. O teste monta repositórios próprios e não lê
  arquivos do fork.
- `package.json` recebe duas linhas em `scripts`, ponto provável de conflito com outras branches do ciclo.
- `git log --all` no fork passa a mostrar as refs de `refs/core/`.

## Verificar no `/test`

1. **Partida depois da correção (maior risco).** Os 17 casos de `pnpm core:status:test` passam, mas nenhum
   reproduz o defeito corrigido. Em clone descartável com o core em `v1.0.0`: fork a partir de um commit anterior à 1.0.0, com
   `"version": "1.0.0"` commitado, e `node scripts/core-status.mjs --exit-code`. Esperado: "anterior à 1.0.0
   (5.2.3)", a 1.0.0 na lista, sem aviso de squash, código 2. Repita com um `CHANGELOG.md` próprio que tenha
   `## [1.0.0]` e outro texto.
2. **Número do produto igual a uma versão futura.** Fork da 1.0.0 com `version` 1.1.0 e o changelog antigo, core na
   1.1.0. Esperado: partida 1.0.0, a 1.1.0 como nova e o aviso para voltar o campo.
3. **Squash continua reconhecido.** `git merge --squash core/v1.1.0` e commit; esperado: aviso de squash. Depois de
   `git merge -s ours core/v1.1.0`, `HEAD^{tree}` igual e nenhum aviso.
4. **Tags do produto com poda ligada.** No fork, `git config fetch.pruneTags true` e
   `git config remote.upstream.pruneTags true`, uma tag `v9.0.0` só do fork; compare `git show-ref --tags` antes e
   depois.
5. **A previsão bate com o merge no histórico real.** Fork duas versões atrás, com `v1.1.0` e `v1.2.0` cortadas num
   clone do core; compare a lista com `git diff --name-only --diff-filter=U` depois de `git merge core/v1.2.0`. O
   handoff só mediu uma versão nova.
6. **Nada muda no fork.** `git status --porcelain=v2`, hash de `.git/index`, `HEAD`, branches e `refs/tags` antes e
   depois, com um arquivo sujo e outro no índice.
7. **Códigos por meio do pnpm.** `pnpm core:status --exit-code` num fork que já tem o script: 2 com versão nova, 0
   atualizado, 1 com o remoto inacessível.
8. **Guia palavra por palavra.** Inclui `/tmp/core-status.mjs`, `git tag -l` igual depois de
   `git fetch --no-tags upstream` e os passos de "Fork anterior à 1.0.0" com o `CHANGELOG.md` real.
9. **Credencial na mensagem de erro.** Com `upstream` em `https://usuario:FICTICIO@host.invalid/x.git`, o stderr não
   pode conter `FICTICIO`.
10. **Passo no GitHub Actions.** Só a PR mede.

## Lacunas de teste

| Lacuna | Situação |
|--------|----------|
| `version` do produto igual a uma versão do core, com e sem changelog próprio | nova, sem teste; é a regressão da correção principal |
| Tags do produto com `fetch.pruneTags=true` | nova, sem teste |
| Versão com tag e sem seção no changelog: conferir o texto "Não informado" | nova; o teste de ordenação passa por esse caminho sem conferir o texto |
| `package.json` resolvido com o número antigo depois do merge (`HEAD` 1.0.0, ponto em comum 1.1.0) | nova, sem teste |
| Mais de um merge-base | continua aberta; os conflitos vêm do git, mas a lista "sem conflito" usa só o primeiro |
| Conflito sem arquivo apontado | continua aberta; confirmado só por leitura |
| "Squash and merge" pelo GitHub e busca por HTTPS em core privado | continuam abertas; exigem serviço externo |
| Git anterior à 2.38 de verdade | continua aberta; o teste usa um executável falso |
| Windows | fora de escopo; o CI é Linux |

## Decisões

| # | Decisão | Regra | Produto |
|---|---------|-------|---------|
| R1 | A versão de partida exige o changelog do core no fork, além do número. Substitui a D9 do plano | spec | não |
| R2 | Na dúvida, mostrar a versão como nova em vez de dizer "Sem versão nova" | spec | não |
| R3 | `--no-prune-tags` explícito em vez de confiar em comportamento não documentado | spec | não |
| R4 | Os três itens 🟢 ficam sem edição | least_impact | não |

## Decisões em aberto

Nenhuma.

## Gates

| Gate | Resultado |
|------|-----------|
| `pnpm check` | `Checked 1518 files in 769ms. No fixes applied.` |
| `node --check scripts/core-status.mjs` | sem erro |
| `pnpm core:status:test` | 17 passaram, 0 falharam, depois das correções |
| `typecheck` | não se aplica: nenhum workspace TypeScript mudou |
| Paridade de i18n | não se aplica: nenhuma tradução mudou |

## Pendência de infra

Publicar a tag `v1.0.0` em `cd94753` (decisão E23 do `specs/reference/AUDIT.md`). Sem ela o comando responde "não
tem nenhuma versão publicada" em todo fork.

## Plano de commits

1. `fix: keep product versions and tags apart from core releases`: `scripts/core-status.mjs`
2. `docs: clarify when to record a squashed core update`: `docs/FORKING.md`
3. `docs(features): core-update-report`: `docs/features/core-update-report/review/review.md`,
   `docs/features/core-update-report/STATE.md`

Título de PR sugerido: `feat: add core update report for forks`.

## Commits realizados

- `50d16e09` fix: keep product versions and tags apart from core releases
- `ab89938b` docs: clarify when to record a squashed core update
- `docs(features): core-update-report`, o commit que traz este arquivo

Os três vão para `origin/feat/core-update-report` no fim desta etapa.
