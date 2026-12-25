# Revisão: projetos e variáveis da Vercel por comando

Diff revisado: `git diff origin/main...HEAD` em `30d9b2ca`, lido inteiro contra `docs/review-checklist.md` e o corte da
spec. A revisão de segurança cobriu só o diff. Nada foi executado contra a Vercel, e a suíte não rodou nesta etapa.

**Veredito: segue para o `/test`.** Nenhum achado bloqueante.

## Branch

`feat/vercel-fork-provisioning`, nomeada pelo board e reutilizada. Passa no regex de `git-commits.md`. `origin/main` já
está contida nela.

## Achados

| Severidade | Onde | Achado | Ação |
|------------|------|--------|------|
| 🟡 | `scripts/vercel-provision/plan.mjs:140` | Com `NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET` preenchida e `FIREBASE_STORAGE_BUCKET` vazia ou diferente, o arquivo passava. A `app` mostra o seletor de arquivo só pela variável pública (`apps/app/shared/lib/storageEnabled.ts:5`), e a `api` nunca recebe essa variável, então a queda de `apps/api/env.ts:91-94` não vale e o upload falha. O snippet do Firebase traz o bucket pronto, o que torna o caso provável. `rules.mjs` já descreve o par em `PAIRS`, e o comando não o lia | corrigido |
| 🟡 | `scripts/vercel-provision/cli.mjs:69` | `--team=` vazia (por exemplo, `--team=$TIME` sem a variável definida) era tratada como ausente. O `--apply` criaria os projetos e gravaria os segredos na conta padrão do token | corrigido |
| 🟡 | `pnpm-workspace.yaml`, `pnpm-lock.yaml`, `turbo.json`, `README.md`, `docs/ARCHITECTURE.md` | Conflito com a PR #115, medido com `git merge-tree`. `rules.mjs` não conflita | aberto; quem entrar por último resolve mantendo os dois lados |
| 🟢 | `docs/FORKING.md:490` | Dizia que o segredo aparece como Sensitive. A página da Vercel atualizada em 2026-10-08 mostra os rótulos Config e Secret | corrigido |
| 🟢 | `scripts/vercel-provision/cli.mjs:158` | A simulação e o `--apply` não dizem em qual conta vão escrever quando falta `--team`. Quem esquece a opção cria projetos novos na conta padrão, porque lá o `GET` responde 404. O guia avisa | aberto |
| 🟢 | `scripts/vercel-provision/vercel.mjs:239` | Falha ao ler os domínios (rede, 403) aparece como "A Vercel ainda não mostra a URL", com saída 0. A orientação de rodar de novo continua servindo | aberto |
| 🟢 | `scripts/vercel-provision/vercel.mjs:121` | Projeto existente sem repositório ligado gera aviso e recebe os segredos. É o que o plano decidiu; a pasta raiz ainda precisa conferir | aberto |
| 🟢 | `scripts/vercel-provision/plan.mjs:54` | `VERCEL_PROJECT_PRODUCTION_URL` com endereço local é recusada, embora nunca seja enviada. Atinge quem copia um `.env` de desenvolvimento | aberto |
| 🟢 | `scripts/vercel-provision/__tests__/variables.test.mjs:9` | `SENDABLE_COUNT = 55` repete o que a comparação com o modelo já prova. Um fork que acrescenta variável precisa mudar esse número também | aberto |

`scripts/env-doctor/rules.mjs` continua idêntico ao da branch `feat/environment-doctor` (blob `00ae249d` nos dois lados),
e nenhum defeito apareceu nele.

## Corte de MVP

| Item da spec | Situação por leitura |
|--------------|----------------------|
| Arquivo local, cada valor uma vez | `.env.vercel` ignorado por `.gitignore:64`; o teste cobra cada nome uma vez no modelo |
| Sem opção, só mostra | `run()` retorna antes de ler o token e de criar o cliente |
| Cria com a pasta certa, reaproveita e atualiza | `POST` só depois de `GET` 404; envio pelo `id`, com `upsert=true` |
| Segredos sensíveis | nove nomes com `type: "sensitive"`; nome de servidor desconhecido também nasce segredo |
| Recusas antes da rede | `buildPlan` é pura, e o cliente só é criado com a lista de recusas vazia |
| Não envia desenvolvimento nem `VERCEL_*` | `isNeverSent` |
| Obrigatória vazia | apontada com o app e o efeito; opcional vazia aparece na lista |
| Falha parcial | nomes e `code` listados, segue para o próximo projeto, saída 1 |
| `split` e `single` | `APP_ZONE_URL` exigida no `single`, exceto com `--only=app` ou `--only=api` |

`--only`, a exigência da Resend e o Node fixado em 22 não estão na spec. Estão registrados na seção 18 do plano.

A chave privada sai sempre com `\n` escapado, formato que `packages/auth/server.ts:76-79` desfaz. Só o 429 tem nova
tentativa, uma vez, com espera de até 60 s. Falha 5xx ou de rede na leitura e na criação interrompe o comando; no envio,
lista as variáveis do projeto e segue.

## Mapa de variáveis

Cruzado com os três `.env.example`, os `env.ts`, os `keys.ts` e as leituras diretas de `process.env` em `apps` e
`packages`. Nenhuma variável de produção fica fora do projeto que a lê. `NEXT_PUBLIC_DOCS_URL` e
`NEXT_PUBLIC_GA_MEASUREMENT_ID` constam de exemplos de apps que não as usam, e o comando não as manda para lá.

## Segurança

- Nenhum valor do arquivo é impresso. No envio de variáveis, `message` e `value` da resposta são descartados, e o nome só
  aparece se for um dos enviados.
- O token vem só do ambiente. É removido das mensagens de projeto, e o objeto de erro do `fetch` nunca chega à saída.
- `redirect: "error"` impede que token e valores sigam para outro host.
- `--name` tem formato fechado, `--team` entra por `searchParams` e os ids passam por `encodeURIComponent`.
- Projeto de mesmo nome com outra pasta raiz ou outro repositório para o comando antes de qualquer escrita.
- `gitleaks` não achou nada em `docs/features/vercel-fork-provisioning`, com este arquivo incluído.

## Formato da API

Conferido no OpenAPI público (<https://openapi.vercel.sh/>) em 2026-12-24: os cinco caminhos, os parâmetros `slug` e
`upsert`, o corpo de criação, o array de variáveis com `type` e `target`, `nodeVersion: "22.x"`, e `failed` com `code` e
`message` obrigatórios. No `link` de GitHub, `repo` é opcional. Se vier ausente, o comando recusa o projeto e não envia
nada.

## Raio de impacto

`apps/*` e `packages/*` não mudam em execução. `scripts/vercel-provision` vira workspace e seus testes entram em
`turbo run test`. Toda PR que acrescentar variável a um `.env.example`, `env.ts` ou `keys.ts` passa a precisar de entrada
em `rules.mjs` e, se ela for para a Vercel, no modelo.

## Correções aplicadas

- `scripts/vercel-provision/plan.mjs`: recusa quando a variável pública do bucket está preenchida e a da `api` não tem o
  mesmo valor. Bucket só na `api` continua aceito, porque a `app` mantém o campo de URL.
- `scripts/vercel-provision/cli.mjs`: `--team` vazia sai com 2.
- `docs/FORKING.md`: rótulo Secret e a recusa por par incompleto.

## Verificar no `/test`

Use um arquivo de valores inventados e, com `--apply`, um `fetch` falso carregado por
`NODE_OPTIONS="--import <arquivo fora do repositório>"`.

1. Correção do bucket: só `NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET` preenchida; as duas com valores diferentes; as duas iguais;
   só `FIREBASE_STORAGE_BUCKET`. As duas primeiras saem com 1 citando `FIREBASE_STORAGE_BUCKET`; as outras, com 0.
   Repetir a primeira com `--only=web`, que deve passar.
2. Correção do time: `--team=` e `--team=" "`, com `--apply` e token falso. Saída 2 e zero chamadas.
3. Ponto de entrada real com `--apply` em conta vazia e com projetos existentes: ordem das chamadas, `?slug=` em todas
   quando há `--team`, código de saída do processo.
4. Procurar cada valor do arquivo e o token em stdout e stderr, em sucesso, recusa, `failed` com o segredo na mensagem e
   403 na criação com o token na mensagem.
5. Falha 500 e `fetch` rejeitado, um de cada vez: na leitura, na criação do segundo projeto e no envio do primeiro.
   Conferir a saída 1, o que é listado e se os outros projetos seguem.
6. Um 429 com e sem `Retry-After`, com o processo real. Usar `Retry-After: 1` para medir a espera.
7. O `single` em dois passos, com e sem domínio `.vercel.app` na resposta.
8. A chave privada nas cinco formas do plano, comparando o corpo enviado, em Node 22.12.0 e 22.13.0. O handoff atribui à
   22.13.0 um defeito de `parseEnv` na última linha sem quebra.
9. Nome novo num `.env.example`: `pnpm turbo run test --filter=vercel-provision` falha citando o nome. Desfazer depois.
10. `pnpm turbo run lint typecheck test`: o resultado do handoff é anterior às correções desta etapa.

## Lacunas de teste

| Lacuna | Situação |
|--------|----------|
| Par do bucket (`pairIssues`) | nova, aberta |
| `--team` vazia | nova, aberta |
| Falha 5xx ou de rede na criação e no envio; hoje só há teste na leitura | nova, aberta |
| 429 sem `Retry-After` ou com data em vez de segundos | nova, aberta |
| Tempo esgotado de 30 s | herdada, fora de escopo: usa o mesmo caminho da falha de rede |
| `originRepo` com um `origin` real | herdada, aberta; prioridade baixa |

## Decisões

| Decisão | Regra | Produto |
|---------|-------|---------|
| Recusar o bucket público sem o mesmo valor na `api`, em vez de avisar | `spec` (valor diferente entre apps é o problema que ela descreve) | não |
| Recusar `--team` vazia | `least_impact` | não |
| Manter `rules.mjs` intocado e deixar os conflitos com a #115 para o merge | `spec` | não |
| Deixar os itens 🟢 abertos | `least_impact` | não |

Nenhuma decisão em aberto.

## Pendências de infraestrutura

As oito do item 26 de `docs/PRE-PRODUCTION.md` continuam abertas e dependem de uma conta real. Nenhuma nova.

## Gates

| Gate | Resultado |
|------|-----------|
| `pnpm check` | 1528 arquivos, sem erro, com as correções |
| `typecheck` | não se aplica: o workspace é `.mjs` sem script de tipos, e nenhum `.ts` mudou |
| Paridade de i18n | não se aplica |

## Plano de commits

1. `fix(vercel-provision): refuse a one-sided upload bucket and an empty team`:
   `scripts/vercel-provision/plan.mjs`, `scripts/vercel-provision/cli.mjs`
2. `docs: list the paired variables vercel:provision refuses`: `docs/FORKING.md`
3. `docs(features): vercel-fork-provisioning`: `docs/features/vercel-fork-provisioning/STATE.md`,
   `docs/features/vercel-fork-provisioning/review/review.md`

## Commits realizados

- `4595a528` `fix(vercel-provision): refuse a one-sided upload bucket and an empty team`
- `11843a0a` `docs: list the paired variables vercel:provision refuses`
- `docs(features): vercel-fork-provisioning`, com este arquivo e o `STATE.md`

Os três vão para `origin/feat/vercel-fork-provisioning` no push que encerra a etapa.
