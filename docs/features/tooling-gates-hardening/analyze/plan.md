# Plano: endurecimento de gates e tooling (cinco tarefas diretas)

Tarefa direta, sem spec. Junta cinco itens P da fila autônoma de `specs/reference/AUDIT.md` (linhas 411-420):
`shared-typecheck-gate` (1), `pin-radix-ui` (2), `ci-runner-pin` (3), `web-drop-email-env` (8) e
`founder-dir-gitignore` (10). Todas as âncoras foram reconferidas no working tree em `48c4995`, em 2026-11-28.

Não há SDK, API, Firestore, i18n nem tela nova. Seções do guia sem objeto aparecem como `N/A`.

## 1. Contexto, objetivo e corte

| # | item | problema medido | objetivo |
|---|------|-----------------|----------|
| 1 | `shared-typecheck-gate` | `packages/shared/package.json:9-11` só tem `test`; não há `packages/shared/tsconfig.json`. `turbo.json:11-14` declara `typecheck` com `dependsOn: []` | Erro de tipo em `@repo/shared` reprova no `pnpm turbo run typecheck` (o job `verify`), e mudar `@repo/shared` invalida o cache do typecheck de quem o importa |
| 2 | `pin-radix-ui` | `packages/design-system/package.json:24` com `"radix-ui": "latest"`; o lockfile resolve `1.8.1` (`pnpm-lock.yaml:529-531`, `:7920`) | Especificador semver na versão já resolvida, sem atualizar o pacote |
| 3 | `ci-runner-pin` | `.github/workflows/ci.yml:21`, `:57`, `:99`, `:120`, `:146`, `:204` com `runs-on: ubuntu-latest` | Os seis jobs numa imagem explícita, a mesma em que o CI roda hoje |
| 4 | `web-drop-email-env` | `apps/web/env.ts:1` e `:8` estendem `@repo/email/keys`; `apps/web/.env.example:2-3` publica `RESEND_*`; `apps/web/package.json:19` depende de `@repo/email` | A landing deixa de ler e validar `RESEND_*` e de depender de `@repo/email` |
| 5 | `founder-dir-gitignore` | `.gitignore` não cobre `founder/`; as skills `founder-*` gravam lá (`.claude/skills/founder-plan/SKILL.md:34`, `:37`; `founder-board/SKILL.md:52`, `:78`; `founder-cfo/SKILL.md:23`, `:28`) | Pasta ignorada por padrão; o fork que quiser versionar tira a linha |

**Corte de MVP:** os cinco itens exatamente como acima. **Fora de escopo**, registrado como achado (seção 11):
declarar as dependências que `@repo/shared` já usa sem declarar (`axios`, `@repo/internationalization`), trocar o
import relativo que atravessa pacote em `packages/shared/utils/helpers/formattedError.ts:3`, tirar `@repo/email/keys`
de `apps/app/env.ts:1` e atualizar `radix-ui` para além de `1.8.1`.

**Apps impactados:** `packages/shared`, `packages/design-system` (só `package.json`), `apps/web` (env e
`package.json`), raiz (`turbo.json`, `.gitignore`, `pnpm-lock.yaml`, `.github/workflows/ci.yml`) e dois documentos
(`docs/FORKING.md`, `docs/AI-WORKFLOW.md`). Área do painel, modo de produto e plano: `N/A`.

**Pré-requisitos manuais de infra:** nenhum. O item 3 muda o rótulo do runner, que não exige configuração no GitHub;
o item 4 não pede que ninguém apague `RESEND_*` do projeto da landing na Vercel (variáveis que sobrarem passam a ser
ignoradas, e `docs/delivery/cowork-infra-prompt.md:75` já orienta `RESEND_*` só no projeto da API). Nada entra em
`docs/PRE-PRODUCTION.md`.

## 2. Evidência por item

### 2.1 `shared-typecheck-gate`

Os outros dez pacotes com `typecheck` usam o mesmo script, `tsc --noEmit --emitDeclarationOnly false`, e um
`tsconfig.json` que estende `@repo/typescript-config`. O análogo mais próximo de `@repo/shared` é o `@repo/sdk`
(biblioteca sem JSX, imports relativos sem extensão): `packages/sdk/tsconfig.json` estende `base.json` e troca para
`module: ESNext` + `moduleResolution: Bundler`, com `paths` `@repo/*` → `../*`. O `base.json` puro usa `NodeNext`,
que recusaria os imports sem extensão de `packages/shared/utils/index.ts`.

**Medição 1, o pacote passa hoje.** Rodei `tsc` com uma cópia desse tsconfig no scratchpad (extends `base.json`,
`Bundler`, `paths` `@repo/*`, `include` de `packages/shared/**/*.ts`): **exit 0**, sem erro existente a corrigir. O
programa inclui `packages/internationalization/utils.ts` e as traduções, por causa de `formattedError.ts:1` e `:3`.

**Medição 2, controle negativo.** Com um arquivo temporário `packages/shared/utils/zzNegProbe.ts` contendo
`export const broken: number = "x";`, o mesmo comando saiu com **exit 2** (`TS2322`). Apaguei o arquivo logo depois.
Atenção: um nome começando com ponto (`.neg-probe.ts`) não entra no glob `**/*.ts` e dá falso verde; a sonda do
`/test` precisa de nome sem ponto.

**Medição 3, o cache de hoje está errado.** `pnpm turbo run typecheck --dry=json` (turbo `2.5.8`): nenhuma tarefa
`typecheck` tem dependência, e `app#typecheck` tem 409 entradas de hash sem nenhum arquivo de `packages/shared`.
Criei um arquivo temporário em `packages/shared/utils/` e comparei os hashes antes e depois:

| configuração de `typecheck.dependsOn` | `app#typecheck` muda? | `web#typecheck` | `@repo/sdk#typecheck` | `@repo/payments#typecheck` (não importa shared) |
|---|---|---|---|---|
| `[]` (hoje) | não | não | não | não |
| `["^typecheck"]` | sim | sim | sim | não |
| `["transit"]` + `transit: { dependsOn: ["^transit"] }` | sim | sim | sim | não |

As duas variantes foram medidas com `--root-turbo-json` apontando para cópias no scratchpad, sem tocar no
`turbo.json` do repo. O arquivo temporário foi removido; `git status --short packages/shared` voltou vazio.

**Decisão do `dependsOn`: transit node.** A documentação do Turborepo
(<https://turborepo.dev/docs/crafting-your-repository/configuring-tasks>, seção de tarefas dependentes que rodam em
paralelo) descreve exatamente este caso: `check-types: {}` paraleliza mas ignora mudança nas dependências;
`^check-types` corrige o cache e serializa; a tarefa `transit`, que não casa com nenhum script, dá as duas coisas.
O dry-run confirma a forma: com `^typecheck`, `app#typecheck` passa a esperar dez typechecks (de
`@repo/analytics#typecheck` a `@repo/typescript-config#typecheck`); com `transit`, só espera `app#transit`, um nó
sem comando.

Custo medido, rodada forçada (`--force`) com a configuração atual: **46,9 s** de parede, 14 tarefas, carga 5 a 7 em 8
núcleos. As durações por tarefa nessa rodada foram `app` 46,7 s, `web` 41,0 s, `api` 40,7 s, `design-system` 33,1 s,
`auth` 18,6 s, `analytics` 16,6 s e `internationalization` 12,8 s. Com `^typecheck`, a cadeia mais longa do grafo
declarado (`internationalization` → `auth` → `design-system` → `analytics` → `app`) soma ~128 s com esses números,
contra os 47 s de hoje. Tentei medir as duas variantes forçadas, mas outra sessão subiu a carga da máquina para 28-39
no meio (transit 2m55s, caret 2m08s): os números não são comparáveis e não sustento decisão neles. O argumento que
fica é estrutural e saiu do dry-run.

No CI isso não muda o tempo: `.github/workflows/ci.yml` não persiste `.turbo` nem usa cache remoto, então o `verify`
roda sempre a frio. O ganho do transit é a correção do cache local, que é o que a `cycle-policy` §4 manda usar entre
etapas ("Gate roda com cache"). Com `dependsOn: []`, um `typecheck` verde em cache depois de mexer em
`@repo/shared` não prova nada.

**Limite conhecido.** O transit só segue dependência **declarada** em `package.json`. `@repo/shared` importa
`@repo/internationalization/utils` e `axios` sem declarar, e resolve os dois pelo `public-hoist-pattern[]=*` do
`.npmrc`. Então mudar `@repo/internationalization` não invalida `@repo/shared#typecheck`. A direção que a auditoria
cobra (shared → consumidores) fica coberta; a outra vira achado (seção 11), porque corrigir é mexer nas dependências
de runtime do pacote, fora deste corte.

**devDependencies.** Seis dos dez pacotes com typecheck declaram `@repo/typescript-config` e `typescript`
(`auth`, `design-system`, `email`, `internationalization`, `payments`, `security`); o `sdk` não declara nenhum e
funciona pelo hoist. Sigo a maioria: `@repo/typescript-config: workspace:*`, `@types/node: ^24.9.1` (o programa
inclui `internationalization/utils.ts`, que usa `process`) e `typescript: ^5.9.3`. As três versões já estão no
lockfile para outros importers, então `pnpm install` só acrescenta linhas no importer `packages/shared`.

### 2.2 `pin-radix-ui`

`node -e "require('./packages/design-system/node_modules/radix-ui/package.json').version"` → `1.8.1`. Nenhum outro
`package.json` do repo usa `latest`. Especificador adotado: `^1.8.1`, o padrão de todas as outras dependências de UI
do design system (`cmdk`, `sonner`, `vaul`, …). O lockfile já satisfaz o intervalo, então o `pnpm install` muda só a
linha `specifier:` do importer. A diferença prática para `latest`: o Dependabot passa a tratar o pacote como semver,
dentro do grupo `production` de `minor`/`patch` (`.github/dependabot.yml`), e um lockfile regenerado não pode saltar
para uma major nova. Exato (`1.8.1`) foi considerado; ver Perguntas em aberto.

### 2.3 `ci-runner-pin`

A sugestão de partida (`ubuntu-24.04`) não bate com o que o CI usa. O log de "Set up job" das execuções do workflow
`CI` traz `Image: ubuntu-26.04`, `Version: 20261122.9.1`, Ubuntu `26.04.1 LTS`. Conferi as 38 execuções mais recentes
(de 2026-11-10 a 2026-11-28, incluindo o push de `main` em `48c4995`, run `46131866694`): **todos os jobs** rodaram em
`ubuntu-26.04`. O README de <https://github.com/actions/runner-images> lista hoje `ubuntu-latest` ao lado de
`ubuntu-26.04` na linha do Ubuntu 26.04 x64, e diz que a migração do `-latest` é gradual, "over 1-2 months". O achado
original no `AUDIT.md:1447` registrava o início dessa migração em 2026-10-19
(<https://github.com/actions/runner-images/issues/14748>).

Decisão: `runs-on: ubuntu-26.04` nos seis jobs. Fixar `ubuntu-24.04` seria trocar de imagem, para uma em que este
CI não roda há pelo menos três semanas; os passos sensíveis à imagem (JDK 21 no `verify` e no `e2e`, bibliotecas do
Playwright no `e2e`) estão verdes na 26.04. O `gitleaks` baixa o binário `linux_x64`, compatível com o runner x64. A
chave de cache do Playwright (`playwright-${{ runner.os }}-…`, `ci.yml:177`) usa `runner.os`, que continua `Linux`.

O ecossistema `github-actions` do Dependabot atualiza `uses:`, não `runs-on:`. A troca de imagem passa a ser
manual, quando o GitHub anunciar a próxima; fica escrito na Pergunta 3.

### 2.4 `web-drop-email-env`

`git grep -n "@repo/email\|RESEND\|resend" -- apps/web` devolve quatro linhas em três arquivos:
`apps/web/.env.example:2`, `:3`, `apps/web/env.ts:1` e `apps/web/package.json:19`. Nenhum `transpilePackages`,
alias de Vitest ou config referencia o pacote (`git grep "transpilePackages" -- apps/web packages/next-config`
vazio). O formulário de contato da landing chama `POST /contact` na API (`docs/FORKING.md:348-349`); quem envia é a
API (`apps/api/app/(routes)/contact/route.ts:31`, citado em `docs/SUBPROCESSORS.md:36`).

**Modo degradado e "string vazia é ausência".** O `keys()` de `packages/email/keys.ts:10-16` converte string vazia em
`undefined`, mas recusa valor presente e malformado (`RESEND_TOKEN` sem `re_`, `RESEND_FROM` que não é endereço).
Hoje, um `RESEND_TOKEN` malformado no projeto da landing derruba o boot e o build dela, mesmo ela não enviando nada.
Depois da mudança a landing ignora as duas variáveis: vazias, ausentes ou malformadas, ela sobe igual. Não há modo
degradado novo a testar; o teste da seção 7 trava justamente o "ignora".

Efeito no grafo do turbo: `web#test` e `web#build` deixam de esperar `@repo/email#test`/`#build` (`^test`,
`^build`). O `apps/email` (preview) não é dependência da web, e o build quebrado dele (E21) não muda.

Documentos que hoje dizem que a web valida `RESEND_*`: `docs/FORKING.md:350` ("`app` e `web` validam as duas…") e
`docs/FORKING.md:487` ("api (app e web só validam)"). Os dois mudam para citar só a `app`. A afirmação de
`FORKING.md:349` de que o contato entrega no `RESEND_FROM`, enquanto `docs/SETUP.md:96` diz
`NEXT_PUBLIC_APP_SUPPORT_EMAIL`, não é deste item e entra como achado.

### 2.5 `founder-dir-gitignore`

`git ls-files | grep -E '(^|/)founder/'` vazio: nada versionado com esse nome. A recomendação inicial
(`docs/features/design-system-refresh/review/review.md:188`) era não ignorar; a auditoria a converteu em tarefa com o
padrão de ignorar, na segunda aparição (`AUDIT.md:2245`, `cycle-policy` §5.1). Padrão adotado: `/founder/`, ancorado
na raiz, que é onde as skills gravam. Sem âncora, a regra pegaria qualquer pasta chamada `founder` em `apps/` ou
`packages/`.

`docs/AI-WORKFLOW.md:150-151` diz que o material "pode ser versionado junto de `docs/product/`". Com a regra nova,
o texto passa a dizer que o `.gitignore` ignora a pasta por padrão e que o fork que quiser versionar remove a linha.

## 3. Dados (Firestore) · 4. Contrato `@repo/sdk` · 5. API · i18n

`N/A`. Nenhum documento, DTO, rota, `error.code` ou chave de tradução muda.

## 6. Front-end

`N/A` como superfície. `apps/web/env.ts` muda, mas nenhum valor lido pela UI: o objeto `env` perde `RESEND_FROM` e
`RESEND_TOKEN`, que `git grep` mostra que ninguém na web lê.

## 7. Autorização e segurança

- Item 3 não mexe em `permissions: contents: read` (`ci.yml:11-12`) nem nos SHAs das Actions.
- Item 4 reduz a superfície: a landing deixa de carregar no ambiente uma chave de envio que não usa. Nenhum segredo
  novo.
- Item 5 evita que plano de negócio (preço, custos, `founder/numbers.json`) seja commitado sem querer num fork.
- Impersonação: `N/A`.

## 8. Testes

| nível | arquivo | o que prova |
|-------|---------|-------------|
| unit (node) | `apps/web/__tests__/webEnvEmail.test.ts` (novo, no molde de `webEnvArcjet.test.ts:5-11`) | Com `RESEND_TOKEN="not-a-resend-token"` e `RESEND_FROM="not an address"`, `import("@/env")` resolve; e `"RESEND_TOKEN" in env` e `"RESEND_FROM" in env` são `false`. Antes da mudança o mesmo teste rejeita com `Invalid environment variables`, então ele separa o antes do depois |
| gate estático | `pnpm turbo run typecheck` | `@repo/shared#typecheck` aparece e passa; o controle negativo da seção 2.1 reprova |
| gate estático | `pnpm turbo run typecheck --dry=json` | Forma do grafo: `app#typecheck` depende de `app#transit`; nenhum typecheck depende de outro typecheck |

Itens 2, 3 e 5 não têm comportamento de runtime para teste Vitest; a verificação deles está na seção 9. Nenhum teste
exige emulador nem app de pé.

O `@repo/shared` ganha um `tsconfig.json`, que o Vitest do pacote passa a encontrar antes do `tsconfig.json` da raiz.
As opções relevantes para transformação são as mesmas (`target` `ES2022`, `module` `ESNext`, sem
`experimentalDecorators`, então o decorator Stage 3 de `utils/decorators/formatError.ts` continua igual), mas a suíte
de `@repo/shared` (6 arquivos em `__tests__/`) roda no `/develop` para confirmar.

## 9. O que o `/test` vai verificar

**Sem browser.** Nenhum item tem superfície visível; o item 4 só tira variáveis que a UI não lê. O `analista-qa` não
sobe app nem abre `agent-browser` (`cycle-policy` §3.1: diff só de config não sobe nada).

| item | instrumento | resultado esperado |
|------|-------------|--------------------|
| 1 | `pnpm turbo run typecheck` | 15 tarefas com script (14 de hoje + `@repo/shared`), todas verdes |
| 1 | sonda `packages/shared/utils/zzNegProbe.ts` com erro de tipo + `pnpm turbo run typecheck --filter=@repo/shared` | reprova com `TS2322`; apagar a sonda e confirmar `git status --short packages/shared` vazio |
| 1 | sonda inofensiva em `packages/shared/utils/` + `--dry=json` antes e depois | hash de `app#typecheck`, `web#typecheck`, `api#typecheck` e `@repo/sdk#typecheck` muda; `@repo/payments#typecheck` não |
| 1 | `pnpm --filter @repo/shared test` | 6 arquivos verdes, mesmo número de testes de antes |
| 2 | `git diff pnpm-lock.yaml` + `node -e` da versão instalada | só a linha `specifier:` do `radix-ui` muda no importer `packages/design-system`; versão segue `1.8.1` |
| 2 | `pnpm --filter @repo/design-system test` | verde (sem mudança de código; confirma que a instalação não mexeu na árvore) |
| 3 | `grep -n "runs-on" .github/workflows/ci.yml` | seis linhas `ubuntu-26.04`, nenhum `ubuntu-latest`. A prova em runner real é o primeiro CI da PR: o log de "Set up job" tem de mostrar `Image: ubuntu-26.04` nos seis jobs. Antes do push, fica 🔒 não verificado |
| 4 | `git grep -n "@repo/email\|RESEND" -- apps/web` | vazio |
| 4 | `pnpm --filter web test` e `pnpm --filter web typecheck` | verdes, com o `webEnvEmail.test.ts` novo |
| 4 | `pnpm --filter web build` com `RESEND_TOKEN="not-a-resend-token"` no ambiente | build passa (hoje reprova na validação do env) |
| 5 | `mkdir -p founder && touch founder/idea.md && git status --short founder; git check-ignore -v founder/idea.md` | `git status` vazio; `check-ignore` aponta a linha `/founder/` do `.gitignore`. Remover a pasta depois |
| 5 | `mkdir -p packages/x/founder && touch packages/x/founder/a && git check-ignore -v packages/x/founder/a` | não ignorado (âncora na raiz). Remover depois |
| lockfile | `git diff --stat pnpm-lock.yaml` e `pnpm install --frozen-lockfile` | só três hunks de importer (`apps/web`, `packages/design-system`, `packages/shared`), nenhuma mudança em `packages:` ou `snapshots:`; o install congelado passa |
| todos | `pnpm turbo run lint typecheck test` | verde. `test:emulator` não muda com este diff; o `/test` cita o número da etapa anterior em vez de remedir (`cycle-policy` §4) |

## 10. Critérios de aceite (formato §9.1)

# Critérios de Aceite (Checklist)

- [ ] **`@repo/shared` tem typecheck próprio que reprova erro de tipo**
  `packages/shared/package.json` ganha o script `typecheck` igual ao dos outros pacotes e um `tsconfig.json` no molde
  do `@repo/sdk`. `pnpm turbo run typecheck` lista `@repo/shared#typecheck` e passa no código de hoje, sem correção
  de tipo. Um arquivo com `const broken: number = "x"` dentro de `packages/shared/utils/` faz o comando reprovar com
  `TS2322`; a sonda precisa ter nome sem ponto inicial, senão o glob a ignora e o teste dá falso verde.

- [ ] **Mudar `@repo/shared` invalida o cache do typecheck de quem depende dele, sem serializar o grafo**
  `turbo.json` ganha `transit: { dependsOn: ["^transit"] }` e `typecheck.dependsOn: ["transit"]`. Um arquivo novo em
  `packages/shared/utils/` muda o hash de `app#typecheck`, `web#typecheck`, `api#typecheck` e `@repo/sdk#typecheck`
  no `--dry=json`, e não muda o de `@repo/payments#typecheck`, que não importa shared. No mesmo dry-run, nenhuma tarefa
  `typecheck` tem outra `typecheck` em `dependencies`. Limite aceito: mudança em `@repo/internationalization` ainda não
  invalida `@repo/shared#typecheck`, porque a dependência não está declarada (achado separado).

- [ ] **`radix-ui` deixa de usar `latest` e continua em `1.8.1`**
  `packages/design-system/package.json` declara `"radix-ui": "^1.8.1"`. O `pnpm-lock.yaml` muda só o `specifier` desse
  importer e a versão instalada segue `1.8.1`. Se o diff do lockfile mostrar qualquer mudança em `packages:` ou
  `snapshots:` relacionada a `@radix-ui/*`, o item reprova, porque significaria atualização de dependência.

- [ ] **Os seis jobs do CI rodam numa imagem fixa, a mesma de hoje**
  Os seis `runs-on` de `.github/workflows/ci.yml` dizem `ubuntu-26.04` e nenhum diz `ubuntu-latest`. A prova final é o
  primeiro CI da PR: "Set up job" mostra `Image: ubuntu-26.04` em `verify`, `secrets`, `audit`, `changes`, `e2e` e
  `coverage`, e os seis ficam verdes. Sem push, o critério fica 🔒 não verificado em vez de aprovado.

- [ ] **A landing não lê nem valida mais `RESEND_*`**
  `apps/web/env.ts` não importa `@repo/email/keys`, `apps/web/package.json` não depende de `@repo/email` e
  `apps/web/.env.example` não publica `RESEND_FROM`/`RESEND_TOKEN`. Com `RESEND_TOKEN="not-a-resend-token"` e
  `RESEND_FROM="not an address"`, o env da web carrega e o build passa; hoje os dois reprovam. Ausente, vazio ou
  malformado dá o mesmo resultado. `apps/app` e `apps/api` continuam validando como antes.

- [ ] **Documentação de env reflete que só a `app` valida `RESEND_*` além da API**
  `docs/FORKING.md:350` e a tabela de `docs/FORKING.md:487` deixam de citar a `web`. Nenhum outro documento passa a
  afirmar que a landing lê essas variáveis (`git grep -n "RESEND" -- docs` conferido).

- [ ] **`founder/` na raiz é ignorado, e só na raiz**
  `.gitignore` tem `/founder/`. Um `founder/idea.md` criado na raiz não aparece no `git status`, e `git check-ignore -v`
  aponta essa linha. Uma pasta `founder/` dentro de `packages/` continua rastreável. `docs/AI-WORKFLOW.md` diz que a
  pasta é ignorada por padrão e que o fork remove a linha para versionar o material.

- [ ] **O lockfile muda só nos três importers esperados e o install congelado passa**
  `git diff pnpm-lock.yaml` tem hunks apenas em `importers` de `apps/web` (sai `@repo/email`), `packages/design-system`
  (`specifier` do `radix-ui`) e `packages/shared` (entram as três devDependencies). `pnpm install --frozen-lockfile`
  passa na árvore final, que é o que o `verify` roda (`ci.yml:44`).

## 11. Achados fora do corte

| achado | evidência | destino sugerido |
|--------|-----------|------------------|
| `@repo/shared` usa dependências que não declara | `packages/shared/utils/helpers/formattedError.ts:1` (`@repo/internationalization/utils`), `:2` (`axios`); `packages/shared/package.json` sem `dependencies` | Tarefa direta P: declarar as duas; fecha o limite do transit (seção 2.1) |
| Import relativo atravessando pacote | `formattedError.ts:3` (`../../../internationalization/translations/global`), embora `packages/internationalization/package.json` exporte `./translations/global` | Mesma tarefa acima |
| `apps/app` valida `RESEND_*` sem enviar e-mail | `apps/app/env.ts:1`; `git grep "@repo/email" -- apps/app` só acha o env | Tarefa direta P, espelho do item 4; não entra aqui porque a fila só listou a web |
| Destino do formulário de contato descrito de dois jeitos | `docs/FORKING.md:349` (`RESEND_FROM`) contra `docs/SETUP.md:96` (`NEXT_PUBLIC_APP_SUPPORT_EMAIL`) | `docs-truth-sweep` ou a próxima varredura de documentos |
| Recomendação antiga de fixar `ubuntu-24.04` | `specs/reference/AUDIT.md:1447` | O `/spec --close`/`--sync` atualiza a linha com a decisão `ubuntu-26.04` |

## 12. Blueprint técnico (Etapa 2)

### 12.1 Pseudo-diffs

`packages/shared/tsconfig.json` (novo):

```json
{
  "extends": "@repo/typescript-config/base.json",
  "compilerOptions": {
    "baseUrl": ".",
    "module": "ESNext",
    "moduleResolution": "Bundler",
    "paths": {
      "@repo/*": ["../*"]
    }
  },
  "include": ["**/*.ts"],
  "exclude": ["node_modules"]
}
```

`packages/shared/package.json`:

```diff
   "scripts": {
-    "test": "NODE_ENV=test vitest run"
+    "test": "NODE_ENV=test vitest run",
+    "typecheck": "tsc --noEmit --emitDeclarationOnly false"
   },
   "devDependencies": {
-    "@types/react": "^19.2.2"
+    "@repo/typescript-config": "workspace:*",
+    "@types/node": "^24.9.1",
+    "@types/react": "^19.2.2",
+    "typescript": "^5.9.3"
   },
```

`turbo.json`:

```diff
+    "transit": {
+      "dependsOn": ["^transit"]
+    },
     "typecheck": {
-      "dependsOn": [],
+      "dependsOn": ["transit"],
       "outputs": [],
       "env": []
     },
```

O nome `transit` não pode coincidir com script de nenhum `package.json` (`git grep '"transit"' -- '*package.json'`
vazio hoje). Não declarar `outputs` nem `env` nele: a tarefa não roda comando.

`packages/design-system/package.json:24`:

```diff
-    "radix-ui": "latest",
+    "radix-ui": "^1.8.1",
```

`.github/workflows/ci.yml`, linhas 21, 57, 99, 120, 146 e 204:

```diff
-    runs-on: ubuntu-latest
+    runs-on: ubuntu-26.04
```

`apps/web/env.ts`:

```diff
-import { keys as email } from "@repo/email/keys";
 import { keys as core } from "@repo/next-config/keys";
 ...
-    extends: [core(), email(), security()],
+    extends: [core(), security()],
```

`apps/web/.env.example`, linhas 1-4 (o cabeçalho `# Server` fica, agora sobre o `ARCJET_KEY`):

```diff
 # Server
-RESEND_FROM=""
-RESEND_TOKEN=""
-
 # Optional. Without it, @repo/security degrades to a no-op.
 ARCJET_KEY=""
```

`apps/web/package.json:19`:

```diff
-    "@repo/email": "workspace:*",
```

`.gitignore`, no bloco "Claude Code / skills" (perto de `brag-output*/`, linha 307):

```diff
+# Saída das skills founder-* (plano de negócio, números, painel). Ignorada por padrão;
+# o fork que quiser versionar o material remove esta linha.
+/founder/
```

`docs/FORKING.md:350`: "`app` e `web` validam as duas se estiverem preenchidas, mas não enviam nada." vira
"A `app` valida as duas se estiverem preenchidas, mas não envia nada; a `web` não as lê." `docs/FORKING.md:487`:
coluna Apps "api (app e web só validam)" vira "api (app só valida)".

`docs/AI-WORKFLOW.md:150-151`: manter a primeira frase e trocar a segunda por algo como "O `.gitignore` ignora
`/founder/` por padrão; num fork em que esse material é decisão de produto, remova a linha para versioná-lo junto de
`docs/product/`."

`apps/web/__tests__/webEnvEmail.test.ts` (novo): mesmo `loadEnv` de `webEnvArcjet.test.ts:5-11` (`vi.stubEnv` +
`vi.resetModules` + `import("@/env")`), um `it` que carrega com os dois valores malformados e confere que as chaves
não existem no objeto. Sem comentário no arquivo.

### 12.2 Ordem de implementação

1. `packages/shared` (tsconfig, `package.json`) e `turbo.json`; `pnpm install`; `pnpm turbo run typecheck`; a sonda
   negativa e o dry-run de hash.
2. `packages/design-system/package.json`; `pnpm install`; conferir o hunk do lockfile.
3. `apps/web` (env, `.env.example`, `package.json`, teste novo); `pnpm install`; `pnpm --filter web test typecheck`.
4. `.github/workflows/ci.yml`.
5. `.gitignore`, `docs/AI-WORKFLOW.md`, `docs/FORKING.md`.
6. `pnpm install --frozen-lockfile`, `pnpm check`, `pnpm turbo run lint typecheck test`.

Rodar `pnpm install` depois de cada `package.json` (e não um só no fim) deixa cada hunk do lockfile associado ao seu
item, o que facilita o `/review` separar os commits.

### 12.3 O `pnpm-lock.yaml` nos commits

Três itens mudam o lockfile, cada um num importer diferente. Um commit por pacote exige separar o arquivo com
`git add -p pnpm-lock.yaml`, hunk a hunk, junto do `package.json` correspondente. Antes do primeiro commit,
`git diff --cached --stat` vazio; depois de cada um, `git show --stat HEAD` conferido contra a lista abaixo
(`.claude/rules/git-commits.md`). Se os hunks vierem colados (importers vizinhos), um commit misto do lockfile é
aceitável pela `cycle-policy` §6, com o porquê na mensagem. O working tree tem outras tarefas da rodada sem commit;
nenhuma delas toca o lockfile hoje (`git status --short` sem `pnpm-lock.yaml`), mas isso precisa ser reconferido na
hora de commitar.

Plano de commits sugerido (o nome da branch é do `revisor-codigo`):

| # | mensagem | arquivos |
|---|----------|----------|
| 1 | `chore(shared): add a typecheck task` | `packages/shared/package.json`, `packages/shared/tsconfig.json`, hunk `packages/shared` do lockfile |
| 2 | `chore: invalidate typecheck cache when an internal dependency changes` | `turbo.json` |
| 3 | `chore(design-system): pin radix-ui to the resolved version` | `packages/design-system/package.json`, hunk `packages/design-system` do lockfile |
| 4 | `chore(web): stop reading the email provider keys` | `apps/web/env.ts`, `apps/web/.env.example`, `apps/web/package.json`, `apps/web/__tests__/webEnvEmail.test.ts`, hunk `apps/web` do lockfile |
| 5 | `ci: pin the runner image to ubuntu-26.04` | `.github/workflows/ci.yml` |
| 6 | `chore: ignore the founder skills output` | `.gitignore` |
| 7 | `docs: match env and founder notes to the repository` | `docs/FORKING.md`, `docs/AI-WORKFLOW.md` |
| 8 | `docs(features): tooling-gates-hardening` | `docs/features/tooling-gates-hardening/` |

### 12.4 Env e config

Nenhuma env nova. Para forks: `RESEND_*` no projeto da landing passa a ser ignorada e pode ser apagada quando quiser;
quem já seguia `docs/delivery/cowork-infra-prompt.md:75` não tem nada a fazer.

## Perguntas em aberto

1. **`dependsOn` do `typecheck`: transit node, `^typecheck` ou manter `[]`?**
   Opções: (a) transit, que corrige o cache e mantém o paralelismo; (b) `^typecheck`, que corrige o cache e
   serializa a cadeia `internationalization → auth → design-system → analytics → app`; (c) manter `[]`, que deixa o
   verde em cache sem valor depois de mudar um pacote interno. **Adotada: (a)**, pela documentação do Turborepo e pelo
   dry-run da seção 2.1. No CI não há diferença de tempo, porque ele roda sem cache.

2. **`radix-ui`: `^1.8.1` ou exato `1.8.1`?**
   **Adotada: `^1.8.1`**, padrão vigente das dependências de UI do design system e compatível com os grupos
   `minor`/`patch` do Dependabot. O lockfile continua travando `1.8.1` e o CI instala com `--frozen-lockfile`. Exato
   faz sentido se você quiser que nem o Dependabot proponha minor do pacote que sustenta menu, diálogo e alerta desde a
   PR #79.

3. **Imagem do CI: `ubuntu-26.04` ou `ubuntu-24.04`?**
   **Adotada: `ubuntu-26.04`**, porque é onde as 38 últimas execuções rodaram, todas verdes. A recomendação antiga
   (`AUDIT.md:1447`) pedia `ubuntu-24.04` quando a migração estava começando; hoje fixar 24.04 trocaria a imagem. A
   próxima troca passa a ser manual, já que o Dependabot não atualiza `runs-on`.

4. **Declarar agora `axios` e `@repo/internationalization` em `@repo/shared`?**
   **Adotada: não, vira achado** (seção 11), pela regra de mudança mínima. Sem isso, mudar
   `@repo/internationalization` não invalida o cache de `@repo/shared#typecheck` localmente; o CI, sempre a frio,
   pega o erro de qualquer forma.

5. **Tirar `@repo/email/keys` também da `apps/app`?**
   **Adotada: não.** A fila listou só a web, e a `app` tem precedente diferente na documentação ("app só valida").
   Fica como achado, para uma tarefa espelho.
