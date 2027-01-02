# Handoff: código e dependências sem uso reprovados no CI

Implementado o blueprint inteiro do `analyze/plan.md`. Medições de 2026-12-30, Node 22.13.0 e pnpm 10.19.0, neste
worktree.

## Blueprint para arquivos

| item | arquivos |
|------|----------|
| 9.1 configuração do Knip | `knip.jsonc` (novo); `biome.jsonc` (o override que aceita comentário passou a incluir o `knip.jsonc`) |
| 9.2 comando com três passes | `scripts/unused/cli.mjs` (novo) |
| 9.3 raiz e turbo | `package.json` (`unused`, `test:scripts`, `knip` 6.59.0 exato; saem `commander`, `tsup`, `@auto-it/first-time-contributor`), `turbo.json` (`//#unused` como dependência do `//#lint`), `pnpm-lock.yaml` |
| 9.4 fim do ciclo | `packages/auth/provider.tsx`, `packages/design-system/providers/auth.tsx`, 9 testes em `apps/app/__tests__/` |
| 3.1 e 3.2 dependências | `package.json` de `apps/{api,app,web,email}` e `packages/{analytics,auth,design-system,email,next-config}` |
| 3.3 resíduos | `packages/internationalization/package.json` (sai a entrada `"."`), `packages/design-system/postcss.config.mjs` (sai o `@type`) |
| 9.5 documentação | `CLAUDE.md`, `README.md`, `docs/SETUP.md`, `docs/review-checklist.md`, `docs/FORKING.md` |
| teste novo | `scripts/unused/__tests__/cli.test.mjs` (5 casos) |

O `.github/workflows/ci.yml` não mudou.

## Contrato

Nenhum DTO, action, rota ou chave de tradução. Nenhum `error.code` novo.

Muda um contrato interno: `AuthProviderProps` perde `onError` (ninguém lia) e ganha `alerts: { errorAlert,
successAlert }`, obrigatória. O único consumidor de produção é o `AuthProviderWithAlerts`
(`packages/design-system/providers/auth.tsx`). Um fork que monte o `AuthProvider` direto passa a ter erro de tipo.

## Desvios do plano

- **Lockfile.** O plano previa que nenhum pacote existente mudaria de versão. Um mudou: `@img/sharp-wasm32@0.34.4`, que
  é opcional e só instala em wasm32, agora usa o `@emnapi/runtime` 1.11.3 (já presente no lock) no lugar do 1.5.0. Foi
  dedupe do próprio pnpm; a faixa `^1.5.0` aceita.
- **Teste do export órfão.** O export precisa estar num módulo que não é entrada do workspace, porque o Knip não aponta
  export de arquivo de entrada. A fixture ficou com um `greeting.ts` reexportado pelo `index.ts`.
- **Teste `authProviderStableValue`.** O `alerts` é um objeto novo a cada render, como o mock antigo do `useAlert` fazia.
  Nos outros 8 é uma constante do arquivo.
- O comentário sobre referências instáveis em `provider.tsx` passou a citar `alerts` no lugar de `useAlert()`.

## Atalhos deliberados

Nenhum no código. Limite herdado do desenho: `@repo/*` importado sem declaração só num arquivo de teste não reprova (o
passe estrito do Knip ignora testes). Está escrito no `docs/SETUP.md` e no `docs/review-checklist.md`. Não reprovei esse
caso de novo aqui; a medição é a do plano (seção 4).

## Skills de design

Nenhuma rodou. O diff toca um provider do design system sem mudar marcação, estilo, texto ou movimento. `ponytail` rodou
no nível full.

## Validação

| o quê | comando | resultado |
|-------|---------|-----------|
| gate na árvore limpa | `pnpm unused` | exit 0; 4 arquivos, 163 exports, 86 tipos e 2 duplicados no aviso (259 linhas) |
| gate depois dos builds | `pnpm unused` com os `.next/` presentes | exit 0, sem dependência, não declarado ou dica de configuração |
| lint | `pnpm check` | 1.970 arquivos, sem erro |
| gates | `pnpm exec turbo run lint typecheck test //#test:scripts --continue` | 37/37 (18 do cache), 1 min 53 s; `app` 264 arquivos de teste, `api` 245, `web` 65, `test:scripts` 230 testes |
| teste do CLI | `node --test scripts/unused/__tests__/*.test.mjs` | 5/5 |
| testes do provider | `vitest run authProvider postLogin sessionExpired` (app) e `authProvider` (design system) | 74/74 e 2/2 |
| lockfile | `pnpm install --frozen-lockfile` | "Already up to date" |
| builds | `next build` em `web`, `app`, `api` | exit 0 nos três; a `api` com credencial fictícia no ambiente |
| CSS da landing | `find apps/web/.next/static -name '*.css'` | 166.524 e 882 bytes, os tamanhos que o plano mediu antes da mudança (comparei tamanho, não hash) |
| preview de e-mail | `email dev` na 3003 e `curl` | `welcome` e `previews/welcome.en` com 200; processo derrubado, porta livre |

Paridade de i18n: o diff não toca tradução; a suíte do pacote (13 arquivos) passou na linha dos gates.

### Sinais de pronto

Cada experimento foi revertido; no fim, `git status --porcelain` igual ao de antes e `shasum` do lockfile OK.

| experimento | exit | saída |
|-------------|-----:|-------|
| `left-pad` em `dependencies` da `web` | 1 | `left-pad  apps/web/package.json:14:6` e a instrução |
| `left-pad` em `devDependencies` da raiz | 1 | `left-pad  package.json:49:6` |
| `@repo/seo` fora do manifesto da `web` | 1 | os 4 arquivos, com linha |
| `@repo/email` fora do manifesto da `api` | 1 | 27 ocorrências, com linha |
| export novo sem uso em `apps/web/shared/lib/seo.ts` | 0 | aparece no aviso |
| arquivo órfão novo | 0 | aparece no aviso |
| `NEXT_PUBLIC_LAUNCH_LOCALES=xx` | 0 | variável do terminal não muda o veredito |

Na linha do turbo (`turbo run lint typecheck`): `//#unused` executa antes do `//#lint`; mudar só o `README.md` dá cache
hit no `unused` e miss no `lint`; com o `left-pad` semeado a execução termina em `Failed: //#unused`, exit 1.

### Tempo do gate

`pnpm unused` direto levou 3,41, 3,49 e 3,86 s com a máquina em carga 52. A primeira execução, a frio e sob carga maior,
levou 19 s. Com cache do turbo não roda. No CI não foi medido.

## Decisões em aberto, pendências e bloqueios

Nenhuma decisão de produto e nenhuma pendência de infraestrutura.

## A verificar no `/test`

- **Alertas de login no navegador** (não subi `app` nem `web`): senha errada mostra o toast de erro, senha certa o de
  sucesso, na `app` e na landing. Instrumento que falta: `agent-browser` ou o job `e2e`.
- **`pnpm e2e`** (`signIn`, `signUp`, `crossAppSignOut`, `landing`).
- **`test:emulator`** (JDK 21).
- **`pnpm crud:check`**: o `turbo run lint` dentro dele deve executar o `//#unused` na cópia gerada.
- **Node 22.12.0** do `.nvmrc`: rodei tudo em 22.13.0.
- **Tempo do `//#unused` no job `verify`** da PR.
- **`pnpm test:changed`**: não rodei; a linha completa acima passou. Ele vai escolher todas as suítes, por causa do
  lockfile.
- **`pnpm --filter email build`** não foi rodado. O plano registra que ele já falhava antes (`motion-dom`).

## Lacunas de teste conhecidas

- O `cli.test.mjs` não cobre binário não listado nem import que não resolve (provados só na análise).
- Nenhum teste novo para a injeção de `alerts` no `AuthProviderWithAlerts`: o `authProviderHomePath` monta o wrapper com
  o `AuthProvider` mockado, e a passagem da prop é coberta pelo `typecheck`.
