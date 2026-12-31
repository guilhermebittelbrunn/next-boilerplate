# Plano: código e dependências sem uso reprovados no CI

Spec de origem: `specs/features/unused-code-gate.md`. Problema, evidência e corte de MVP vêm dela.

Os números foram medidos em 2026-12-30 com `knip@6.59.0`, Node 22.13.0 e pnpm 10.19.0, em cópias descartáveis do
repositório fora do worktree. A cópia principal recebeu todas as mudanças da seção 3 e a configuração da seção 9.1.
Nada disso está aplicado aqui: o `/develop` implementa.

## Etapa 1: análise

### 1. Contexto

O core é copiado para cada fork, e toda sobra vai junto: é instalada, auditada e atualizada em todos. Hoje quem acha
sobra é a auditoria do backlog, lendo código. O inverso também passa despercebido, porque o `.npmrc:5` iça tudo para a
raiz: um app importa um pacote que não declarou, funciona, e o turbo não invalida o cache dele quando o pacote muda.

**Corte de MVP:** os cinco itens da spec. **Fora:** apagar os exports e arquivos apontados, reprovar por export,
chaves de tradução sem uso e correção automática no CI.

Tarefa de tooling: não há coleção, contrato de SDK, rota, tela nem tradução nova. As seções 2 a 6 do guia não se
aplicam. O `entity` só importa como ponto de entrada que o fork pode apagar (seção 6).

A spec envelheceu em quatro pontos, sem efeito no corte:

| spec | hoje |
|------|------|
| Knip 6.58.0 | 6.59.0, mesmo `engines` (`^20.19.0 \|\| >=22.12.0`) |
| `verify` com teto de 15 min | 25 min (`.github/workflows/ci.yml:22`) |
| `@repo/internationalization` em 27 arquivos da API | 34 arquivos |
| `README.md:150` cita o `requirePlanApi` | `README.md:157` |

### 2. O que a medição mostrou

#### 2.1 O Knip sozinho não cumpre um dos sinais de pronto

Fora do modo estrito, o Knip aceita qualquer pacote do workspace importado por um workspace `private: true`, declarado
ou não (`DependencyDeputy.js`, em `maybeAddReferencedExternalDependency`: `if (!this.isStrict &&
this.workspacePkgNames.has(packageName) && ... isPrivate) return true`). Todos os workspaces daqui são privados. Os três
casos que a spec cita (`apps/api`, `apps/web` e `packages/auth`) **não aparecem** numa execução normal. Ele também
aceita o que a raiz declara (`ancestors`) e o que é peer de outra dependência declarada.

Com `--strict --include unlisted` os três aparecem, e mais um que o passe normal também esconde: `next` em
`packages/design-system/components/ui/responsive-image.tsx:4`. O modo estrito, porém, só olha código de produção, sem
testes nem `devDependencies`. Por isso o comando faz mais de um passe.

| alternativa medida | resultado | decisão |
|--------------------|-----------|---------|
| `knip --strict --include unlisted` como passe extra | acha os 3 da spec e o `next` do design system; lê CSS e os componentes shadcn | **adotada** |
| `noUndeclaredDependencies` do Biome 2.3.1 | 148 diagnósticos; cobre testes, mas não lê CSS nem `components/ui` (excluído no `biome.jsonc`), e exigiria declarar `vitest` em 8 workspaces | descartada: segunda ferramenta para a mesma promessa, fora do comando único |
| `turbo boundaries` | 2.702 problemas, 2.653 deles "leaves the package", por causa dos `paths` do tsconfig | descartada |

**Limite conhecido:** um `@repo/*` importado sem declaração **só num arquivo de teste** não reprova (provado: exit 0).
Hoje não existe nenhum caso assim; os dois arquivos de teste que o Biome apontou são da API e usam o mesmo
`@repo/internationalization` que o código de produção.

#### 2.2 Declarar `@repo/design-system` no `packages/auth` quebra o turbo inteiro

`packages/design-system/providers/auth.tsx:3` importa `@repo/auth/provider`, com a dependência declarada. O
`packages/auth/provider.tsx:12` importa o `useAlert` do design system, sem declarar. Com a linha acrescentada,
`turbo run lint`, `typecheck`, `test` e `build` param antes de começar:

```
x Invalid package dependency graph:
`-> Cyclic dependency detected:
      @repo/design-system, @repo/auth
```

A saída é desfazer o ciclo. O `AuthProvider` só é montado por `AuthProviderWithAlerts`, que já mora no design system e
já chama `useAlert()`. Ele passa a receber os alertas por prop. A prop `onError`, que `AuthProviderWithAlerts` passa
hoje, é código morto: está no tipo (`provider.tsx:196-197`) e o componente não a lê (`:228-235`). Sai no mesmo diff.

As outras declarações novas de `@repo/*` (api → internationalization, web → seo) não criam ciclo:
`turbo run lint typecheck` completou 18 de 18 tarefas na cópia.

#### 2.3 Números antes e depois

| tipo | sem config | com config, código de hoje | com config e correções |
|------|-----------:|---------------------------:|-----------------------:|
| arquivos sem uso | 85 | 4 | 4 |
| `dependencies` sem uso | 16 | 14 | 0 |
| `devDependencies` sem uso | 5 | 5 | 0 |
| usos não declarados | 16 | 15 | 0 |
| binários não listados | 1 | 0 | 0 |
| imports não resolvidos | 0 | 0 | 0 |
| exports sem uso | 173 | 163 | 163 |
| tipos sem uso | 86 | 86 | 86 |
| exports duplicados | 2 | 2 | 2 |
| passe estrito, ocorrências | 45 | 42 | 0 |

75 dos 85 arquivos eram de `.claude/skills`. Os 4 que sobram são sobra de verdade:
`apps/app/shared/hooks/useHealthCheck.ts`, `apps/web/shared/providers/query-provider.tsx`,
`packages/design-system/hooks/useMediaQuery.ts` e `packages/sdk/src/actions/user/user/types.ts`. Ficam no aviso.

O `isRateLimitEnforced` e o `requirePlanApi` **não** aparecem no aviso: os testes os importam, e o Knip conta teste
como uso.

### 3. Dependências, item a item

Linhas referentes aos `package.json` atuais. "Cópia" é a verificação da seção 3.4.

#### 3.1 Sem uso: remover

| workspace | pacote | evidência | veredito |
|-----------|--------|-----------|----------|
| raiz | `commander` (`package.json:68`) | nenhum import em `scripts/`, `turbo/`, `apps/`, `packages/` | remover |
| raiz | `@auto-it/first-time-contributor` (`:48`) | só citado em `docs/NEXT-FORGE-CHANGELOG.md:3` | remover |
| raiz | `tsup` (`:56`) | grep vazio fora do manifesto | remover; o `postcss-load-config` 6.x sai junto, o 4.0.2 continua no lock por outra dependência (ver 3.3) |
| `apps/app` | `fuse.js` (`:27`) | grep por `Fuse` e `fuse.js` vazio no código | remover |
| `apps/app` | `import-in-the-middle` (`:28`), `require-in-the-middle` (`:36`) | nenhum import; não há `@sentry/*` nem `serverExternalPackages`; o envio ao Sentry é HTTP próprio em `packages/shared/utils/helpers/errorCollector.ts` | remover |
| `apps/app` | `baseline-browser-mapping` (`:48`) | nenhum import; `next` e `browserslist` trazem o próprio | remover; o build não emitiu aviso de dado desatualizado |
| `apps/web` | `@radix-ui/react-icons` (`:15`) | único import em `packages/design-system/components/ui/mode-toggle.tsx:3`, que declara | remover |
| `apps/web` | `date-fns` (`:27`) | imports só no design system, que declara | remover |
| `apps/web` | `next-themes` (`:31`) | só `vi.mock("next-themes")` em `apps/web/__tests__/blogNavigation.test.tsx:14`; quem importa é o design system | remover; o teste passa sem a declaração |
| `apps/web` | `tailwindcss` (`:49`) | `app/[locale]/styles.css:1` importa só o `globals.css` do design system, que faz o `@import "tailwindcss"` e resolve a partir da pasta dele | remover; o CSS do build saiu idêntico |
| `apps/email` | `@react-email/components` (`:12`) | os templates são de `packages/email`, que declara | remover; o preview renderizou `welcome` e `welcome.en` |
| `packages/analytics` | `@repo/internationalization` (`:13`) | grep vazio no pacote | remover |
| `packages/design-system` | `@hookform/resolvers` (`:12`), `react-moveable` (`:28`), `server-only` (`:31`), `zod` (`:36`) | grep vazio no pacote | remover |
| `packages/design-system` | `@repo/shared` (`:38`) | único import em `providers/auth.tsx:5`, para montar o `onError` morto; sai junto com ele | remover, depois da 2.2 |
| `packages/email` | `@types/react-dom` (`:25`) | nenhum uso de `react-dom` no pacote | remover |
| `packages/next-config` | `@t3-oss/env-core` (`:17`) | `keys.ts` usa `@t3-oss/env-nextjs`, que traz o core | remover |

#### 3.2 Usado sem declarar: declarar

| workspace | pacote | evidência | onde e versão |
|-----------|--------|-----------|---------------|
| `apps/api` | `@repo/internationalization` | 34 arquivos, ex.: `(shared)/lib/auth-action-links.ts:3` | `dependencies`, `workspace:*` |
| `apps/web` | `@repo/seo` | `shared/lib/seo.ts:10`, `(home)/page.tsx:3`, `(home)/components/faq.tsx:11`, `blog/[slug]/page.tsx:5` | `dependencies`, `workspace:*` |
| `apps/app` | `firebase` | `shared/lib/socialSignInApi.ts:12` e 9 testes | `dependencies`, `^11.1.0` (igual a `packages/auth` e `apps/api`) |
| `apps/app` | `input-otp` | 4 testes, ex.: `__tests__/confirmEmailClient.test.tsx:37` | `devDependencies`, `^1.4.2` (igual ao design system) |
| `packages/design-system` | `next` | `components/ui/responsive-image.tsx:4` | `dependencies`, `16.4.6` |
| `packages/email` | `server-only` | `index.ts:1` | `dependencies`, `^0.0.1` |
| `packages/auth` | `server-only` | `keys.ts:1`, `server.ts:1`, `session.ts:1`, `session-routes.ts:1` | `dependencies`, `^0.0.1` |
| `apps/web` | `server-only` | `shared/lib/blog/source.ts:1` | `dependencies`, `^0.0.1` |
| `packages/auth` | `@repo/design-system` | `provider.tsx:12` | **não declarar**: o import sai (2.2) |

As duas últimas linhas de `server-only` não vêm do Knip: o plugin do Next as dá como fornecidas pelo bundler. O Biome
as apontou, e o Vitest, que não passa pelo bundler, resolve o pacote por hoisting.

#### 3.3 Falso positivo ou resíduo: configurar

| item | por que aparece | tratamento |
|------|-----------------|------------|
| `@repo/email` em `apps/email:13` | os templates entram por `--dir`, sem import. A declaração é o que invalida o cache do turbo quando um template muda | `ignoreDependencies` |
| `react-dom` em `packages/email:17` | peer do `@react-email/render@1.4.0`, que chega pelo `@react-email/components` (`pnpm-lock.yaml:3943-3948`) | `ignoreDependencies` |
| `next` em `packages/typescript-config/nextjs.json` | é o plugin do TypeScript, resolvido em quem estende | `ignoreIssues` só para esse arquivo. O `ignoreDependencies` do workspace não funciona: o Knip atribui o item a quem estende |
| `stripe` (binário) em `apps/api` | CLI instalada fora do npm | `ignoreBinaries` |
| `tailwindcss` e `@tailwindcss/typography` no passe estrito | CSS de produção que compila no build, declarados em `devDependencies` | `ignoreDependencies` com sufixo `!`, que só vale no passe estrito |
| `postcss-load-config` em `packages/design-system/postcss.config.mjs:1` | comentário `@type` para um pacote que o workspace não declara; só resolve porque o pnpm iça tudo | apagar a linha |
| `"."` em `packages/internationalization/package.json:6` | aponta para `index.ts`, que não existe; ninguém importa o pacote sem subcaminho | apagar a entrada (o Knip a mostra como dica a cada execução) |

A `react` da `apps/email`, que a spec cita, não aparece na versão 6. O `remark-gfm` da `apps/web`, carregado por nome no
`next.config.ts`, também não: o plugin do Next o reconhece. O `@clack/prompts` é usado por
`turbo/generators/crud/prompts.ts:1` e fica na raiz.

#### 3.4 O que foi verificado na cópia com todas as mudanças

| verificação | resultado |
|-------------|-----------|
| `pnpm install` | lock vai de 1.987 para 1.828 pacotes, sem trocar a versão de nenhum que já existia; o diff do lock tem 2.7 mil linhas |
| `turbo run lint typecheck` | 18/18 |
| `next build` de `web`, `app` e `api` | os três saem com 0 (`api` com credencial fictícia) |
| CSS da landing, antes e depois | dois arquivos com o mesmo hash (166.524 e 882 bytes) |
| `next` depois de declarado no design system | todos os workspaces resolvem a mesma cópia em `.pnpm` |
| `email dev` | `welcome` e `previews/welcome.en` respondem 200 e renderizam |
| `turbo run test //#test:scripts` | 17 de 19 tarefas. `web` e `app` tiveram 5 falhas cada, com a máquina em carga 38 a 45 (outros cards rodando): elemento que não apareceu a tempo na `web`; na `app`, 4 estouros dos 20 s e uma contagem de chamadas. Os 5 arquivos que falharam e os 9 de `AuthProvider` passaram ao rodar de novo, isolados (100 testes) |

**Não medido:** `test:emulator`, `pnpm e2e` e a suíte inteira verde numa execução só. O `pnpm --filter email build`
falha com `'activeAnimations' is not exported from 'motion-dom'`, o mesmo erro já registrado em
`specs/reference/AUDIT.md` antes desta tarefa.

### 4. Dois níveis

O Knip 6 tem os tipos `files`, `dependencies`, `devDependencies`, `optionalPeerDependencies`, `unlisted`, `binaries`,
`unresolved`, `exports`, `types`, `nsExports`, `nsTypes`, `duplicates`, `enumMembers`, `namespaceMembers`, `subpaths`,
`catalog`, `catalogReferences` e `cycles`. O campo `rules` aceita `error`, `warn` e `off`, e o exit code soma só os
`error`: 0 sem erro, 1 com erro, 2 quando a configuração não carrega.

| tipo | nível | motivo |
|------|-------|--------|
| `dependencies`, `devDependencies`, `unlisted` | reprova | o corte da spec |
| `binaries` | reprova | comando de um `package.json` cujo pacote ninguém declarou é uso não declarado. Lista zerada hoje |
| `unresolved` | reprova | o Knip não segue o import que não resolve, e o que estiver atrás dele viraria falso "sem uso". Lista zerada hoje |
| `catalog`, `catalogReferences` | reprova (padrão) | o repositório não usa catálogo do pnpm; nada a decidir |
| `files`, `exports`, `types`, `duplicates` e os demais | avisa | o corte da spec |

Provas com a configuração e o comando da seção 9:

| problema semeado | exit | saída |
|------------------|-----:|-------|
| `left-pad` acrescentado à `web` sem uso | 1 | `left-pad  apps/web/package.json:35:6` |
| `@repo/seo` tirado do manifesto da `web` | 1 | os 4 arquivos, com linha |
| `@repo/email` tirado do manifesto da `api` | 1 | 27 arquivos, com linha |
| `import ms from "ms"` sem declarar | 1 | aparece nos dois passes |
| import relativo inexistente | 1 | `./nope  apps/web/shared/lib/seo.ts:139:22` |
| script chamando `rimraf` sem declarar | 1 | `rimraf  apps/web/package.json` |
| export novo sem uso | 0 | aparece no aviso, com linha |
| arquivo novo sem uso | 0 | aparece no aviso |
| `@repo/payments` importado só num teste | 0 | não aparece (limite da 2.1) |
| `knip.jsonc` com JSON inválido | 2 | erro de leitura, sem o texto de "o que fazer" |
| `NEXT_PUBLIC_LAUNCH_LOCALES=xx` no ambiente | 0 | variável do terminal não muda o veredito |

### 5. Encaixe na linha de gates

`//#unused` vira task da raiz e **dependência de `//#lint`**. A linha `pnpm turbo run lint typecheck test test:emulator`
não muda. É o recurso que o repositório já usa para os testes de `scripts/`: `test:emulator` depende de
`//#test:scripts` (`turbo.json`).

Cache: a task da raiz calcula o hash com o repositório inteiro (4.094 arquivos no `//#lint`). Para `//#unused`,
`inputs` tira `docs/`, `specs/`, `.claude/` e `.md`, e sobram 2.079. Conferido: mudar um `.md` refaz só o `lint`; mudar
um arquivo de código refaz o `unused`. O lockfile e os manifestos estão nos inputs.

Tempo: 3,4 a 3,6 s para os três passes num Mac de 8 núcleos, e de 27 a 44 s com as suítes rodando ao mesmo tempo. No
CI não foi medido; o `verify` tem 25 min de teto.

Lugares que repetem a linha. **Nenhum precisa trocar o comando**; os marcados descrevem o que ela cobre e ganham uma
frase:

| arquivo | muda? |
|---------|-------|
| `.github/workflows/ci.yml:53` | não |
| `CLAUDE.md:61` (e o parágrafo `:64-72`) | sim |
| `README.md:387`, `:406` | sim, a lista de comandos |
| `docs/SETUP.md:261`, `:288` (e a lista `:285`) | sim |
| `docs/review-checklist.md:15` (tabela `:19-26`) | sim |
| `docs/FORKING.md:193` (e a seção CI, `:272-279`) | sim |
| `docs/TESTING.md:13`, `docs/TASK-PIPELINE.md:142`, `docs/AI-WORKFLOW.md:268` e `:323` | não |
| `.claude/skills/payments-flow/SKILL.md:104` | não |
| `turbo/generators/crud/runCrud.ts:33` | não |
| `packages/internationalization/translations/apps/web/pages/home/home.ts:113`, `:252`, `:391` (landing) | não |
| `scripts/crud-check.mjs`, `run(copy, "pnpm", ["turbo", "run", "lint", "typecheck", "test"])` | não; passa a rodar o gate sozinho, pelo `lint` |
| `docs/PRE-PRODUCTION.md:1427`, `specs/reference/AUDIT.md` | não, são registro histórico |

`AGENTS.md` não repete a linha.

### 6. Interações

- **`pnpm crud` e `crud:check`:** gerei `product` e `category` a partir das fixtures: exit 0. Entram 4 exports e 2 tipos
  no aviso (`findProductById`, `fetchProductsList`, `ProductFirestoreRow` e os pares de `category`).
- **`fork:setup`:** troca só o `name` do `package.json` da raiz. Não toca em `knip.jsonc` nem `turbo.json`.
- **`core:status`:** nada a fazer. O fork que atualizar recebe o gate no merge, e dependência própria sem uso passa a
  reprovar. Precisa constar em `docs/FORKING.md` e na linha do `CHANGELOG.md` que o `/spec --close` escreve.
- **`test:changed`:** não roda o gate, só testes. Mudança em `scripts/unused/` aciona `pnpm test:scripts`, pela regra de
  `scripts/`. Nesta branch, lockfile e `package.json` da raiz mudam juntos, então ele escolhe **todas** as suítes.
- **`turbo/generators`:** o plugin do Knip reconhece `config.ts`; nenhum item aparece. A suíte passou na cópia.
- **Fork que apaga o `entity`:** sem as pastas de tela e de rota do `entity`, nenhuma dependência fica sem uso. Três
  arquivos novos entram no aviso (`entity-record.ts`, `FilePicker.tsx`, `formatFileSize.ts`), e 50 imports não
  resolvidos reprovam enquanto os testes e o resto das camadas ainda apontam para as pastas apagadas. O `typecheck`
  reprova os mesmos.
- **Fork que apaga um app inteiro** (`apps/email` e `apps/e2e`): exit 0, com a dica "Remove from knip.jsonc →
  workspaces".
- **`pnpm bump-ui`:** o `shadcn add --all` pode recolocar no design system dependências dos componentes que o repositório
  adaptou (`zod`, `@hookform/resolvers`). Não medido. Se acontecer, o gate aponta e basta remover de novo.

### 7. Compatibilidade

`knip@6.59.0` pede Node `^20.19.0 || >=22.12.0`. Rodei o gate com o Node 22.12.0 do `.nvmrc`: exit 0. A versão entra
exata no `package.json` (`"knip": "6.59.0"`, como `@biomejs/biome` e `ultracite`), porque versão nova pode apontar item
novo e avermelhar a `main` sem mudança de código. O Dependabot propõe a subida. O pacote usa o binário nativo
`@oxc-parser/binding-*`; o de `linux-x64-gnu` está no lock. Não há serviço externo, variável de ambiente nem segredo.

### 8. Segurança e testes

Nenhum guard, rota ou dado muda. O ponto sensível é o `AuthProvider`: a injeção mantém as mesmas cinco chamadas de
alerta, e muda só de onde vêm as duas funções.

| teste | nível | prova |
|-------|-------|-------|
| `scripts/unused/__tests__/cli.test.mjs` (novo, `node --test`) | processo, com um monorepo mínimo em pasta temporária e o `knip.jsonc` real | limpo sai 0; dependência sem uso sai 1 com o nome e a instrução; `@repo/*` sem declarar sai 1 com o arquivo; export sem uso sai 0 e aparece; config ilegível sai 2. Protótipo com 5 casos passou |
| 9 testes da `apps/app` que montam o `AuthProvider` | os que existem | trocam o `vi.mock` de `useAlert` pela prop `alerts` |
| `packages/design-system/__tests__/authProviderHomePath.test.tsx` | existente | segue passando |

Nenhum teste novo com emulador ou navegador.

## Etapa 2: blueprint

### 9.1 `knip.jsonc` (testado)

```jsonc
{
    "$schema": "./node_modules/knip/schema-jsonc.json",
    // Arquivo e export sem uso só avisam: vários são superfície para os forks.
    "rules": {
        "files": "warn",
        "exports": "warn",
        "types": "warn",
        "nsExports": "warn",
        "nsTypes": "warn",
        "enumMembers": "warn",
        "namespaceMembers": "warn",
        "duplicates": "warn"
    },
    // "next" ali é o plugin do TypeScript, resolvido no workspace que estende o tsconfig.
    "ignoreIssues": {
        "packages/typescript-config/nextjs.json": ["unlisted"]
    },
    "workspaces": {
        ".": {
            // Só o que é da raiz. As skills vendorizadas e o material de docs/ não são código do produto.
            "project": ["*.{js,mjs,mts,ts}", "scripts/**/*.{js,mjs}"],
            "entry": [
                // Servido pelo formulário do kickoff num <script src>.
                "scripts/kickoff/public/app.js",
                // Carregado por --import num processo filho do teste.
                "scripts/kickoff/__tests__/stripe-redirect.mjs"
            ],
            // O servidor do kickoff publica os módulos na raiz da URL.
            "paths": {
                "/*": ["./scripts/kickoff/*"]
            }
        },
        "apps/api": {
            "vitest": {
                "config": ["vitest.config.mts", "vitest.emulator.config.mts"]
            },
            // CLI da Stripe, instalada fora do npm.
            "ignoreBinaries": ["stripe"]
        },
        "apps/app": {
            // CSS compilado no build: fica em devDependencies, e só o passe estrito reclama.
            "ignoreDependencies": ["tailwindcss!"]
        },
        "apps/e2e": {
            // O projeto "setup" do Playwright o acha por testMatch.
            "entry": ["tests/global.setup.ts"]
        },
        "apps/email": {
            // `email dev|build --dir ../../packages/email/templates` compila os templates do
            // pacote. A dependência declarada é o que invalida o cache quando um deles muda.
            "ignoreDependencies": ["@repo/email"]
        },
        "packages/design-system": {
            // Mesmo caso do tailwindcss da apps/app.
            "ignoreDependencies": ["tailwindcss!", "@tailwindcss/typography!"]
        },
        "packages/email": {
            // Peer do @react-email/render, que chega pelo @react-email/components.
            "ignoreDependencies": ["react-dom"]
        }
    }
}
```

O que não precisou de regra: componentes shadcn (as dependências deles são importadas; exports sem uso ficam no aviso),
entradas do Next, templates e prévias de e-mail, `scripts/*` com `package.json` próprio, `turbo/generators` e os
arquivos chamados pelos `scripts` da raiz e pelo workflow do CI. Os plugins do Knip resolvem.

O `biome.jsonc` lê `.jsonc` como JSON puro e reprova os comentários: acrescentar `"knip.jsonc"` ao `includes` do override
que já libera `.claude/**/*.jsonc` e ajustar o comentário dele, que hoje fala só do ferramental de IA.

### 9.2 `scripts/unused/cli.mjs`

```js
import { spawnSync } from "node:child_process";
import path from "node:path";

const knip = path.resolve(import.meta.dirname, "../../node_modules/.bin/knip");

const HOW_TO_FIX = `
Problema de dependência reprova. Para cada linha acima:
  Unused dependencies / devDependencies   tire do package.json indicado
                                          (pnpm --filter <workspace> remove <pacote>).
  Unlisted dependencies                   declare no workspace do arquivo que importa
                                          (pnpm --filter <workspace> add <pacote>; "workspace:*" para @repo/*).
  Unlisted binaries, Unresolved imports   declare o pacote que traz o comando, ou corrija o caminho.
O pacote é carregado pelo nome, sem import? Ensine o knip.jsonc, com o motivo num comentário.
Arquivos e exports sem uso são só aviso.`;

const run = (...args) =>
    spawnSync(knip, ["--no-progress", ...args], { stdio: "inherit" }).status ?? 2;

const status = Math.max(
    run("--files", "--exports", "--no-config-hints"),
    run("--dependencies"),
    // Fora do modo estrito o Knip aceita qualquer pacote do monorepo importado por um
    // workspace privado, declarado ou não.
    run("--strict", "--include", "unlisted", "--no-config-hints")
);
if (status === 1) {
    console.error(HOW_TO_FIX);
}
process.exitCode = status;
```

O aviso (259 linhas hoje) sai primeiro, e o que reprova fica no fim do log, seguido da instrução. O comando usa o
diretório atual, que é a raiz tanto no `pnpm unused` quanto no turbo, e isso deixa o teste apontar para a fixture.
O Biome reformata este bloco e o `knip.jsonc` ao copiar: rode `pnpm fix` depois de criar os dois.

### 9.3 Raiz e turbo

```diff
 // package.json
   "lint": "pnpm run check",
+  "unused": "node scripts/unused/cli.mjs",
-  "test:scripts": "node --test ... scripts/delivery-specs/__tests__/*.test.mjs",
+  "test:scripts": "node --test ... scripts/delivery-specs/__tests__/*.test.mjs scripts/unused/__tests__/*.test.mjs",
   "devDependencies":
-    "@auto-it/first-time-contributor", "tsup"
+    "knip": "6.59.0"
   "dependencies":
-    "commander"
```

```diff
 // turbo.json
     "//#lint": {
+      "dependsOn": ["//#unused"],
       "outputs": [],
       "env": []
     },
+    "//#unused": {
+      "outputs": [],
+      "env": [],
+      "inputs": ["$TURBO_DEFAULT$", "!.claude/**", "!docs/**", "!specs/**", "!**/*.md"]
+    },
```

### 9.4 Fim do ciclo entre `auth` e `design-system`

```diff
 // packages/auth/provider.tsx
-import useAlert from "@repo/design-system/hooks/useAlert";
 export type AuthProviderProps = {
     children: ReactNode;
-    /** Called on sign in/up/sign out errors. If not provided, errors are logged to console. */
-    onError?: (error: unknown) => void;
+    /** How the front-end shows the outcome to the person. Injected so this package needs no UI. */
+    alerts: {
+        errorAlert: (message: string) => void;
+        successAlert: (message: string) => void;
+    };
...
-    const { errorAlert, successAlert } = useAlert();
+    const { errorAlert, successAlert } = alerts;

 // packages/design-system/providers/auth.tsx
-import { handleClientError } from "@repo/shared/utils";
-    const { errorAlert } = useAlert();
+    const alerts = useAlert();
-            onError={(error) => errorAlert(handleClientError(error))}
+            alerts={alerts}
```

O comentário de `provider.tsx:389` cita `useAlert()` e precisa citar `alerts`. Nos testes, o `vi.mock` de `useAlert` sai,
`<AuthProvider>` recebe `alerts={{ errorAlert, successAlert }}` com os mesmos mocks, e o tipo auxiliar vira
`Omit<AuthProviderProps, "alerts" | "children">`. Arquivos em `apps/app/__tests__/`: `authProviderLanguageSwitch`,
`authProviderLastSignInMethod`, `authProviderSecondFactor`, `authProviderSessionNotEstablished`,
`authProviderSessionWriteOnce`, `authProviderStableValue`, `authProviderWithoutFirebaseConfig`,
`postLoginFullPageNavigation` e `sessionExpiredSignOut`.

### 9.5 Documentação

| arquivo | o que entra |
|---------|-------------|
| `CLAUDE.md` | `pnpm unused` na lista de comandos e uma frase no parágrafo das tasks: o `lint` do turbo roda antes o `//#unused` |
| `README.md:380-406` | `pnpm unused` na lista |
| `docs/SETUP.md`, seção CI | item novo em "Consequências": o que reprova, o que avisa, como ensinar o `knip.jsonc`, o limite dos testes |
| `docs/review-checklist.md`, "O que a máquina já cobre" | linha `pnpm unused`, com o limite da 2.1 |
| `docs/FORKING.md`, seção CI | o fork recebe o gate, e dependência sem uso dele reprova |
| `docs/FORKING.md:1005`, "O `entity` de exemplo" | depois de apagar, rodar `pnpm unused` e limpar o que aparecer; app apagado sai do `knip.jsonc` |

### 9.6 Ordem de implementação e commits

Editar os manifestos na mão, na posição dos vizinhos, e rodar `pnpm install` ao fim de cada grupo, para o lock
acompanhar o commit. Cada passo deixa `turbo run typecheck` verde.

1. `refactor(auth): receive the alerts from the design system` (`packages/auth/provider.tsx`,
   `packages/design-system/providers/auth.tsx` e os 9 testes da `app`; não compilam separados)
2. `fix(packages): declare what is imported and drop unused dependencies` (`analytics`, `auth`, `design-system`, `email`,
   `internationalization`, `next-config` e lock)
3. `fix(api): declare the internationalization package`
4. `fix(app): declare firebase and input-otp and drop unused dependencies`
5. `fix(web): declare seo and server-only and drop unused dependencies`
6. `chore(email): drop the unused react-email components dependency`
7. `ci: fail on unused or undeclared dependencies` (raiz, `knip.jsonc`, `scripts/unused/`, `turbo.json`, `biome.jsonc`,
   lock, com a saída de `commander`, `tsup` e `@auto-it/first-time-contributor`)
8. `docs: explain the unused code gate`
9. `docs(features): unused-code-gate`

### 10. O que o `/test` percorre

1. `pnpm install --frozen-lockfile` e `pnpm turbo run lint typecheck`, com o `//#unused` no log.
2. Os cenários da tabela da seção 4, revertidos um a um.
3. `pnpm test:changed`. Vai escolher todas as suítes por causa do lock; rodar com a máquina livre e, se um teste estourar
   o tempo, repetir o arquivo isolado antes de tratar como defeito.
4. `test:emulator` (JDK 21).
5. `next build` de `web`, `app` e `api`. O build não está no CI, e esta tarefa tira dependências.
6. `pnpm e2e`, ou o job `e2e` da PR: `signIn`, `signUp`, `crossAppSignOut` e `landing` passam pelo `AuthProvider`.
7. `pnpm crud:check`.
8. Tempo do `//#unused` no job `verify` da PR.

Não há tela nova. A passada de navegador se resume ao login: errar a senha mostra o toast de erro, acertar mostra o de
sucesso, na `app` e na landing. Sem matriz de tema, idioma e viewport, porque nenhum estilo ou texto muda.

### 11. Critérios de aceite

# Critérios de Aceite (Checklist)

- [ ] **`pnpm unused` lista tudo com um comando só**
  Na raiz, mostra arquivos, exports, dependências sem uso e usos não declarados, cada um com o caminho. Os itens que
  reprovam saem por último. Funciona sem `.env` e sem argumento.

- [ ] **Passa na branch limpa**
  `pnpm unused` sai com 0 e nenhuma linha em "Unused dependencies", "Unused devDependencies", "Unlisted" ou "Unresolved",
  e nenhuma dica de configuração. O mesmo vale depois de um build, com as pastas `.next/` presentes.

- [ ] **Skills, shadcn, scripts, templates e entradas do Next não aparecem como arquivo sem uso**
  A lista de arquivos tem só os quatro da seção 2.3. Nenhum caminho começa com `.claude/`, `docs/`,
  `packages/email/templates/` ou `packages/design-system/components/ui/`.

- [ ] **Dependência acrescentada sem uso reprova com o nome**
  Pôr um pacote qualquer num `package.json` faz o comando sair com 1, citar pacote, arquivo e linha, e mostrar a
  instrução de remoção. Vale para `dependencies` e `devDependencies`, em app, pacote e raiz.

- [ ] **`@repo/*` importado sem declarar reprova**
  Tirar `@repo/seo` da `apps/web` faz o comando sair com 1 e listar os arquivos que o importam, com a instrução de
  declarar. O mesmo para um pacote externo não declarado. Import só em teste não é coberto, e a documentação diz isso.

- [ ] **Export e arquivo sem uso só avisam**
  Um export novo sem consumidor aparece com arquivo e linha, e o comando sai com 0. Um arquivo órfão também.

- [ ] **Configuração quebrada não passa por limpa**
  Com `knip.jsonc` ilegível o comando sai com 2 e mostra o erro de leitura, sem a instrução sobre dependência.

- [ ] **O gate roda na linha única**
  `pnpm turbo run lint typecheck test test:emulator` executa `//#unused` antes do `//#lint` e reprova quando ele reprova.
  O `ci.yml` não muda. Mudar só `.md` reaproveita o cache do `//#unused`; mudar código, manifesto ou lock não.

- [ ] **As dependências da seção 3 saíram ou foram declaradas**
  Os manifestos batem com as tabelas 3.1 e 3.2, com as versões que os outros workspaces usam. O
  `pnpm install --frozen-lockfile` passa, e nenhum pacote que já existia muda de versão no lock.

- [ ] **`packages/auth` não importa mais o design system**
  `git grep "design-system" -- packages/auth` vem vazio e o turbo monta o grafo sem ciclo. Login por senha, por Google e
  por link, segundo fator, sessão expirada e saída mostram os mesmos alertas de antes, nos mesmos momentos.

- [ ] **Build, testes e E2E seguem verdes**
  Os três `next build`, as suítes, o `test:emulator` e o job `e2e` passam depois das remoções. O CSS da landing continua
  com as classes do Tailwind.

- [ ] **O CRUD gerado passa no gate**
  `pnpm crud:check` termina com sucesso, e o `turbo run lint` dele inclui o `//#unused`.

- [ ] **A documentação do fork cita o gate**
  `docs/FORKING.md` diz que dependência sem uso reprova no CI, manda rodar `pnpm unused` depois de apagar o `entity` e
  explica como tirar um app apagado do `knip.jsonc`.

### 12. Riscos

- **Remoção de pacote carregado por nome.** Mitigado pelos três builds, pelo CSS idêntico e pelo preview de e-mail. Falta
  o E2E.
- **Diff grande do lockfile (2.7 mil linhas).** Quase tudo é remoção da árvore do `@auto-it` e do `tsup`. O conflito com
  outra branch se resolve refazendo com `pnpm install`.
- **Fork reprovado ao atualizar o core.** É o efeito pretendido, e precisa estar no changelog.
- **Aviso de 259 linhas em todo log sem cache.** A ordem dos passes deixa o que importa no fim. O número só cai quando
  alguém limpar os exports.
- **Falha do `unused` esconde o resultado do `lint`,** porque o turbo para na primeira falha. Já é assim com as outras
  tasks.

### 13. Decisões tomadas sem você

| decisão | alternativa descartada |
|---------|------------------------|
| Três passes do Knip, um deles estrito, atrás de `scripts/unused/cli.mjs` | Knip puro: não vê `@repo/*` sem declarar. Biome: segunda ferramenta, cega para CSS e shadcn |
| Desfazer o ciclo injetando os alertas no `AuthProvider` (poucas linhas em dois arquivos de produção, mais 9 testes) | exceção no `knip.jsonc`: uma linha, mas o gate nasceria aceitando um dos três casos que a spec cita. Se o `/develop` achar efeito colateral no login, esta é a saída, com o motivo registrado |
| `//#unused` como dependência de `//#lint` | nome novo na linha: 20 lugares a editar, inclusive a landing em três idiomas, e conflito em todo fork |
| `binaries` e `unresolved` reprovam | só avisar: import que não resolve gera falso "sem uso" |
| `tailwindcss` continua em `devDependencies`, com exceção no passe estrito | mover para `dependencies`: contraria o uso em build |
| Knip em versão exata | faixa `^`: a `main` poderia avermelhar sozinha |
| Declarar também o `server-only` em `auth` e `web`, que o gate não cobra | deixar como está: o Vitest depende do hoisting |
| `vitest`, `typescript` e `@types/node` herdados da raiz continuam aceitos | declarar em 8 pacotes: não muda resultado de build nem de cache que a spec cite |
| Comando `pnpm unused` | `pnpm knip`: amarra o nome à ferramenta |
| Apagar a entrada `"."` do `packages/internationalization` e o `@type` do `postcss.config.mjs` | silenciar: a primeira aponta para um arquivo que não existe, o segundo para um pacote que o workspace não declara |

### 14. Referências não lidas

Nenhuma. As páginas do knip.dev citadas na spec não foram relidas; o comportamento descrito aqui vem do código e da
execução da versão 6.59.0.

### 15. Perguntas em aberto

Nenhuma.
