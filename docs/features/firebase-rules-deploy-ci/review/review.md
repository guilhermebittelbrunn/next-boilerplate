# Revisão: publicar regras e índices do Firebase pelo CI

Veredito: nenhum bloqueante. Um ajuste no workflow e dois na documentação.

**Branch:** `feat/firebase-rules-deploy-ci`, reutilizada, criada pelo board a partir de `main`. O nome passa no regex do
padrão.

**Corte da spec:** o diff entrega os quatro itens do MVP e não entra no que ficou de fora.

## Achados

| severidade | onde | problema | ação |
|------------|------|----------|------|
| 🟡 | `.github/workflows/ci.yml:378` (antes da correção) | o job com a credencial restaurava o cache do pnpm. Quem salva esse cache na `main` são jobs que já rodaram scripts e código das dependências, o que enfraquece o `--ignore-scripts` do próprio job | corrigido: sem `cache: pnpm` |
| 🟡 | `docs/FORKING.md:553` | a condição do provedor confia na `main`, mas o roteiro não pedia a proteção dela antes de ligar o job | corrigido |
| 🟢 | `docs/SETUP.md:289` | "a nova espera" omitia que a fila só tem uma vaga: a execução que esperava é substituída | corrigido |
| 🟢 | `docs/FORKING.md:582` | a condição também aceitaria o token de um workflow `pull_request_target`, que roda com a ref `main`. O repositório não tem nenhum | não alterado, ver "Decisões" |
| 🟢 | `specs/BACKLOG.md:41` | a spec está `in-progress`, e o backlog ainda a lista em "Aguardando triagem" | fica para o fechamento da spec |

## Segurança

Leitura focada no diff, com a skill `security-audit` em modo de orientação. Nenhuma fronteira quebrada.

- `id-token: write` existe só no `firebase-deploy` (`ci.yml:354-356`). Os outros jobs continuam com `contents: read`.
- O workflow só dispara em `pull_request` e push na `main`. Em PR, inclusive de fork, `github.ref` é
  `refs/pull/<n>/merge`, então o passo do gate e o job não rodam. Não há `workflow_dispatch`.
- As variáveis entram no shell por `env`, entre aspas. `GOOGLE_CLOUD_PROJECT` usa `:?`, que aborta se vier vazia, em vez
  de cair no `.firebaserc`.
- O SHA de `google-github-actions/auth` é o da tag `v3.1.0`, conferido com `git ls-remote`. O `main.ts` desse commit
  exporta `GOOGLE_CLOUD_PROJECT` a partir da conta de serviço, exige exatamente uma forma de autenticação e apaga o
  arquivo de credencial num passo final. O job não envia artefato.
- O `needs` usa o `success()` implícito: se um dos quatro checks falha ou é pulado, o deploy é pulado. Em push na `main`
  o `e2e` sempre roda (`ci.yml:139-140`).
- Sem `--force`, a CLI 15.30.1 mantém o índice que saiu do arquivo (`firestore/api.js:87-101`). O efeito que apaga dado é
  a ativação da TTL, e o roteiro avisa antes de criar as variáveis.
- Os quatro papéis não leem nem gravam documento, mas permitem publicar uma regra que abre a base. O controle disso é a
  condição da federação com a proteção da `main`.

## Correções aplicadas

- `.github/workflows/ci.yml`: o `setup-node` do `firebase-deploy` perdeu `cache: pnpm` e ganhou um comentário com o
  motivo. O job `audit` já usa a action assim.
- `docs/FORKING.md`: a lista de pré-requisitos pede a proteção da `main`.
- `docs/SETUP.md`: as linhas "Concorrência" e "Cache" descrevem o comportamento atual.

## Raio de impacto

- Não há mudança em SDK, API, painel, landing ou tradução.
- `cancel-in-progress` vale para o workflow inteiro. Push em sequência na `main` passa a esperar a execução em curso, e um
  commit intermediário pode ficar sem execução própria.
- Quem atualizar um fork a partir do core recebe o job pulado, com um aviso no `changes`.

## Verificar no `/test`

1. **O gate nas sete combinações.** `pnpm --filter e2e exec vitest run __tests__/firebaseDeployGate.test.ts`. O teste
   extrai o script do `ci.yml` real; confirme alterando o script numa cópia e vendo o teste falhar.
2. **O workflow continua válido depois da correção.** `actionlint` 1.7.12 no `ci.yml`. O único aviso esperado é
   `label "ubuntu-26.04" is unknown`.
3. **A instalação do job sem cache.** Numa cópia limpa, `pnpm install --frozen-lockfile --ignore-scripts` e
   `pnpm exec firebase --version` (esperado `15.30.1`). Anote o tempo: o teto do job é de 10 minutos.
4. **O re-run.** Rode o script de `ci.yml:362-367` em `bash -e` com um `gh` falso no `PATH`, em três casos: mesmo SHA
   (exit 0), SHA diferente (exit 1 com a mensagem) e `gh` falhando (exit diferente de 0).
5. **Os comandos de deploy contra um servidor local que imite as APIs**, sem projeto real: regras ativadas, índice a mais
   mantido sem `DELETE`, `storage` sem bucket com exit 1, e a variante sem TTL sem mandar `ttlConfig`.
6. **Projeto vazio.** Com `GOOGLE_CLOUD_PROJECT` vazia, o comando precisa abortar antes de chamar a CLI.

Só um projeto real ou o GitHub provam a troca de token, os quatro papéis, a recusa fora da `main` e o job pulado no core.
Esses itens estão em `docs/PRE-PRODUCTION.md` §1.17 e ficam como não verificados.

## Lacunas de teste

| lacuna | veredito |
|--------|----------|
| `if` e `needs` do job, listados no handoff | aberta. Dá para cobrir no mesmo teste, lendo o texto do `ci.yml`: se alguém tirar a condição da `main` ou um check do `needs`, nada acusa |
| expressão de `credentials_json`, listada no handoff | aberta, só o GitHub avalia |
| passos de deploy, listados no handoff | aberta, coberta à mão pelo item 5 |
| guarda do re-run | aberta, coberta à mão pelo item 4 |
| `id-token: write` só no `firebase-deploy` | nova e aberta |

## Decisões

Nenhuma é de produto.

| decisão | regra |
|---------|-------|
| tirar o cache do pnpm do job com credencial | padrão do repo (o job `audit` já roda sem cache) |
| não acrescentar `assertion.event_name == 'push'` à condição do provedor: nenhum workflow explora a diferença, e o comando não foi exercitado | menor impacto |
| manter a retenção junto com os índices e o Storage ligado por padrão, como o plano registrou | spec |
| deixar o `specs/BACKLOG.md` para o fechamento | padrão do repo |

## Gates

| comando | resultado |
|---------|-----------|
| `pnpm check` | exit 0, 2175 arquivos, sem correção (repetido depois das edições) |
| `pnpm --filter e2e typecheck` | exit 0 |
| paridade de i18n | não se aplica, o diff não toca tradução |

O `ci.yml` editado abre como YAML válido, com dez jobs. Nenhum segredo ou e-mail pessoal apareceu no diff.

## Plano de commits

1. `ci: install without the shared pnpm cache before deploying firebase`: `.github/workflows/ci.yml`
2. `docs: require main protection before enabling the firebase deploy`: `docs/FORKING.md`, `docs/SETUP.md`
3. `docs(features): firebase-rules-deploy-ci review`: `docs/features/firebase-rules-deploy-ci/review/review.md`,
   `docs/features/firebase-rules-deploy-ci/STATE.md`

Commits realizados:

- `730924f2` `ci: install without the shared pnpm cache before deploying firebase`
- `9e45a56e` `docs: require main protection before enabling the firebase deploy`
- este arquivo e o `STATE.md` entram no commit seguinte, `docs(features): firebase-rules-deploy-ci review`

Os três vão para `origin/feat/firebase-rules-deploy-ci` no fim desta etapa.
