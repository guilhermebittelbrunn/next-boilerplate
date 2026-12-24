# QA: relatório de atualização do core para o fork

Veredito: aprovado. Nenhum teste falha. Fica aberto um defeito menor, que só aparece quando o script é rodado fora da
raiz do repositório. Um efeito de configuração do git no guia foi corrigido nesta etapa. O passo novo do CI continua
sem medição.

Branch `feat/core-update-report`, git 2.50.1, Node 22.13.0, pnpm 10.19.0.

## Cobertura

| Comando | Resultado |
|---------|-----------|
| `pnpm core:status:test` antes dos testes novos | 17 passam |
| `pnpm core:status:test` depois | 25 passam, 0 falham |
| `env -i PATH=… HOME=<vazio> CI=true pnpm core:status:test` | 25 passam |
| `pnpm test` (root, com `JAVA_HOME` no JDK 21) | 15 de 15 tasks, 7.112 testes passam; 13 das 15 vieram do cache |
| `pnpm check` | 1518 arquivos, nenhum erro |

A primeira tentativa de `pnpm test` falhou em `api#test:emulator` porque o Java do `PATH` é anterior ao 21. Com o JDK
21 exportado, passou. A paridade de i18n está dentro desses números (74 testes) e o diff não toca tradução. Não
rodei `typecheck`: nenhum workspace TypeScript mudou.

### Testes criados em `scripts/__tests__/core-status.test.mjs`

1. O número do produto não passa por versão do core (fork anterior à 1.0.0, com e sem changelog próprio).
2. A versão continua nova quando só o campo `version` chegou nela.
3. A partida vem do merge quando o `version` voltou para o número antigo.
4. As tags do fork sobrevivem com a poda ligada.
5. Versão com tag e sem seção no changelog imprime os dois textos de "não informado".
6. Fork clonado depois do corte e antes da tag está atualizado.
7. Conflito sem arquivo apontado.
8. `merge-tree` que falha sai com 1.

Os casos 7 e 8 usam um `git` falso no `PATH` que responde só ao `merge-tree`. Conferi que os testes pegam regressão:
com o script de antes da revisão (`8584b661`), os casos 1 e 2 falham; com a guarda do `merge-tree` e a mensagem sem
arquivo desligadas, falham o 7 e o 8. Os outros quatro são regressão de comportamento que já funcionava.

Todos ficam na faixa barata (`node --test` com repositórios de poucos arquivos). Não há emulador nem app no objeto do
teste.

## Verificar no `/test`

| # | Item do `review.md` | Veredito | O que medi |
|---|---------------------|----------|------------|
| 1 | Partida depois da correção | confirmado | Fork em `554d832` com `version` 1.0.0: "anterior à 1.0.0 (5.2.3)", "Versões novas: 1 (1.0.0)", sem aviso de squash, código 2. Igual com changelog próprio que tem `## [1.0.0]` |
| 2 | Número igual a versão futura | confirmado | Fork da 1.0.0 com `version` 1.1.0: partida 1.0.0, 1.1.0 como nova, "Volte o campo para 1.0.0", código 2 |
| 3 | Squash reconhecido | confirmado | Depois de `merge --squash`, aviso citando `cd94753`; depois de `merge -s ours`, `HEAD^{tree}` igual e sem aviso; o merge da 1.2.0 em seguida entrou sem conflito |
| 4 | Tags do produto com poda ligada | confirmado | `git show-ref --tags` igual, com e sem `--no-prune-tags`. O refspec explícito já protege, e a opção fica como precaução |
| 5 | Previsão contra o merge real | confirmado | Duas versões atrás: `README.md` e `docs/PAYMENTS.md` previstos e reais |
| 6 | Nada muda no fork | confirmado | Hash de status, `HEAD`, índice, refs fora de `refs/core`, branch atual e listagem da raiz igual antes e depois |
| 7 | Códigos pelo pnpm | confirmado | 2 com versão nova, 0 atualizado, 1 com remoto inacessível |
| 8 | Guia palavra por palavra | confirmado, com uma ressalva | Cópia em `/tmp/core-status.mjs`, `git tag -l` vazio antes e depois, merge a partir de `core/v1.2.0`, passos do fork anterior à 1.0.0. Não rodei o `pnpm install` e os gates do passo 2 num fork mesclado. A ressalva está em Defeitos |
| 9 | Credencial na mensagem de erro | confirmado que não vaza | URL com senha fictícia em HTTPS (host inexistente, porta fechada, resposta 403 local) e SSH: nenhuma ocorrência em stdout ou stderr |
| 10 | Passo no GitHub Actions | 🔒 | Só uma PR mede |

## O que observei no exercício

O core era um clone desta branch com `v1.0.0` em `cd94753` e `v1.1.0` e `v1.2.0` cortadas. A 1.2.0 mudou
`README.md` e `turbo.json`, apagou `docs/PAYMENTS.md` e renomeou `docs/GLOSSARY.md`.

- Fork sem o comando, duas versões atrás: entregas das duas, passos das duas, 2 conflitos, 3 arquivos sem conflito
  (`docs/GLOSSARY.md`, `package.json`, `turbo.json`), código 0; com `--exit-code`, 2.
- Fork com o comando, clonado entre versões: "Já no `CHANGELOG.md` deste fork: 14." e, nos passos, 13. Previsão de 0
  conflitos, e o merge entrou limpo.
- Fork anterior à 1.0.0: com o changelog intacto, conflito só em `package.json`; apagado, `CHANGELOG.md` e
  `package.json`; reescrito junto com o `.autorc`, os três. A previsão bateu com o merge nos três casos, e
  `git checkout core/v1.2.0 -- CHANGELOG.md` e `git rm .autorc` funcionaram.
- Sem tag: "não tem nenhuma versão publicada", código 1, nada em `refs/core`. Sem histórico em comum e clone raso:
  mensagem própria e código 1.
- Fora de um repositório git, o comando responde que falta o remoto `upstream`. A mensagem não é exata, mas o caso é
  improvável.
- Dois merge-bases (o core mesclou um commit do fork): o relatório previu 0 conflitos, igual ao merge. A lista "sem
  conflito" trouxe um arquivo que, contra o outro merge-base, só o core tinha mudado.

## Defeitos

### 1. Rodado numa subpasta, a lista "sem conflito" repete os arquivos em conflito (baixa)

`git merge-tree --name-only` devolve caminhos relativos à pasta atual, e `git diff --name-only` devolve a partir da
raiz. Os dois conjuntos deixam de casar em `scripts/core-status.mjs`.

Reprodução, num fork com dois conflitos previstos:

```bash
cd apps/api && node ../../scripts/core-status.mjs
```

Saída: os conflitos aparecem como `../../README.md` e `../../docs/PAYMENTS.md`, e "Mudaram nos dois lados, sem
conflito" lista 5 arquivos, entre eles `README.md` e `docs/PAYMENTS.md`. Da raiz são 3.

`pnpm core:status` roda sempre na raiz e o guia manda rodar de lá, então o caminho documentado não é afetado. Correção
sugerida: executar o git no diretório devolvido por `git rev-parse --show-toplevel`. Não escrevi teste para isso, para
a suíte não ficar vermelha por um uso não documentado.

### 2. `git fetch --no-tags upstream` apaga tags do produto com `fetch.pruneTags` ligado (baixa)

Com `fetch.prune` e `fetch.pruneTags` em `true`, o comando do guia para o fork sem o script removeu a tag própria do
fork e criou `v1.0.0` a `v1.2.0` em `refs/tags/`. É o comportamento do git com essa configuração, e um
`git fetch upstream` comum faz o mesmo. Com `git fetch --no-tags --no-prune-tags upstream`, a tag ficou e nenhuma do
core entrou. O `pnpm core:status` não tem o problema.

Corrigido nesta etapa: o comando em `docs/FORKING.md` agora leva `--no-prune-tags`.

Os três itens 🟢 do `review.md` seguem como estavam: opção desconhecida mostra o stack trace do `parseArgs`
(reproduzido), e os outros dois não foram exercitados.

## Lacunas herdadas

| Lacuna | Situação |
|--------|----------|
| `version` igual a uma versão do core, com e sem changelog próprio | fechada (teste 1) |
| Tags do produto com `fetch.pruneTags=true` | fechada (teste 4) |
| Texto "Não informado" em versão sem seção | fechada (teste 5) |
| `package.json` com número antigo depois do merge | fechada (teste 3) |
| Mais de um merge-base | aberta: medi uma vez à mão, sem teste; a lista informativa pode ter um arquivo a mais |
| Conflito sem arquivo apontado | fechada com `git` falso (teste 7); não reproduzi com o git real |
| "Squash and merge" pelo GitHub | aberta, exige serviço externo |
| Busca por HTTPS em core privado | aberta, exige serviço externo; só medi falhas |
| Git anterior à 2.38 de verdade | aberta; o teste usa um executável falso |
| Windows | fora de escopo, o CI é Linux |

## Ambiente

A tarefa não tem tela: não subi app, emulador para e2e nem browser, e `/impeccable` não se aplica. O `pnpm test`
subiu e encerrou os emuladores da suíte da `apps/api`; as portas 3000, 3001, 3002, 9099, 8080, 9199 e 4001
terminaram livres.

Os clones ficaram num diretório temporário fora do repositório e foram apagados, junto com `/tmp/core-status.mjs`. O
repositório continua sem tags e sem `refs/core/`. Nenhuma conta nem dado de desenvolvimento foi criado.

## Pendência de infra

Publicar a tag `v1.0.0` em `cd94753`. Sem ela, o comando responde "não tem nenhuma versão publicada" em todo fork.
