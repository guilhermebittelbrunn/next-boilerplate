# Revisão: código e dependências sem uso reprovados no CI

**Veredito:** segue para o `/test`. Nenhum achado bloqueante. Três correções pequenas, já commitadas.

**Branch:** `feat/unused-code-gate`, nomeada pelo board e reutilizada. Não é protegida, passa no regex de nome e já
contém a `origin/main`.

## Achados

| sev. | onde | problema | ação |
|------|------|----------|------|
| 🟡 | `scripts/unused/cli.mjs:12` (antes) | Sem `node_modules` ou com o Knip morto por sinal, o comando saía com 2 sem imprimir nada | corrigido |
| 🟡 | `scripts/unused/cli.mjs:10-13` | Pacote de `devDependencies` importado por código de produção reprova como "Unlisted". A instrução mandava `pnpm add <pacote>`, que mantém o pacote em `devDependencies`, e o gate continuava vermelho | corrigido |
| 🟡 | `docs/SETUP.md:288` | A seção citava um limite do gate. São três: também passam `server-only` em workspace com `next` e `tailwindcss` importado só por CSS | corrigido |
| 🟢 | `package.json:6` | A nota do override `domutils` ainda dizia que a `apps/email` chega ao `@react-email/components` | corrigido |
| 🟢 | `develop/handoff.md`, "Desvios do plano" | O handoff diz que um pacote mudou de resolução no lock. Mudaram três coisas; ver "Lockfile" | registrado |

## Correções aplicadas

- `scripts/unused/cli.mjs`: se o Knip não inicia ou é interrompido, o comando diz o motivo uma vez e sai com 2. A
  instrução ganhou o caso de `devDependencies` (`--save-prod`).
- `docs/SETUP.md`: a regra de `devDependencies` e os três limites.
- `package.json`: a nota do `domutils` cita só `packages/email`.

## O que conferi

**Dependências removidas.** Procurei cada uma por import, configuração, CSS, script e `vi.mock`, sem achar uso no
workspace que a perdeu. Não há Sentry nem OpenTelemetry no código, nem `transpilePackages` ou `serverExternalPackages`,
então `import-in-the-middle` e `require-in-the-middle` não tinham quem os carregasse. Na `apps/web`, `next-themes`
aparece só em `vi.mock`, e o CSS chega ao Tailwind pelo `globals.css` do design system.

**Dependências declaradas.** Seção e faixa batem com os outros workspaces. O grafo de `@repo/*` não tem ciclo.

**Alertas no `AuthProvider`.** O único chamador de produção é o `AuthProviderWithAlerts`, que passa `alerts`. As seis
chamadas de alerta e os textos são os mesmos. O `useAlert()` já devolvia funções novas a cada render, e o provider já
lidava com isso por ref (`packages/auth/provider.tsx:398-401`); os valores de contexto não dependem de `alerts`. O
`onError` removido não era lido.

**Cache do turbo.** O `//#unused` tem 2.080 arquivos de entrada, o mesmo número que o git lista fora de `docs/`,
`specs/`, `.claude/` e `.md`. Lockfile, manifestos, `knip.jsonc`, workflow, CSS e `.mdx` estão entre eles.

**Ignores do `knip.jsonc`.** Sem nenhum deles aparecem sete itens, todos cobertos por um ignore restrito ao workspace ou
ao arquivo. Nenhum esconde outro caso. Os dois limites novos da documentação são do Knip: a `tailwindcss` tirada da
`apps/app` passa com ou sem o ignore.

**Lockfile.** Comparei os pacotes e os importadores com a `main`. Entram o `knip` e as dependências dele. Três resoluções
de pacotes existentes mudam: `@emnapi/runtime` do `sharp-wasm32` (1.5.0 para 1.11.3), `jiti` como peer opcional de `vite`
e `vitest` (2.6.1 para 2.7.0) e o `webpack` da `apps/web`, que perde o peer opcional `esbuild`. Nenhuma versão declarada
subiu.

**Segurança.** Revisão focada no diff. Nenhum guard, rota ou cookie muda. O `cli.mjs` executa um binário de caminho fixo,
sem shell e sem entrada externa. O `knip` é dependência de desenvolvimento em versão exata. Sem achado.

## Provas do gate

Cada mutação foi revertida.

| mutação | exit |
|---------|-----:|
| `left-pad` declarado na `app` | 1 |
| `@repo/seo` declarado na `api` sem uso | 1 |
| `@repo/seo` fora da `web` | 1 (4 arquivos) |
| `@repo/internationalization` fora da `api` | 1 (34 arquivos) |
| `firebase` fora da `app` | 1 |
| `axios` da `web` em `devDependencies` | 1 |
| `server-only` fora de `packages/email` | 1 |
| `server-only` fora de `packages/auth` | 0 (limite documentado) |
| `tailwindcss` fora da `app` | 0 (limite documentado) |
| Knip ausente ou morto por `SIGKILL` | 2, com o motivo |
| `turbo run lint` com `@repo/seo` fora da `web` | 1, `Failed: //#unused` |

## Raio de impacto

- `AuthProviderProps.alerts` é obrigatória: um fork que monte o `AuthProvider` direto recebe erro de tipo.
- O gate roda dentro do `lint` do turbo. Dependência sem uso num fork passa a reprovar no primeiro merge do core, e o
  `docs/FORKING.md` avisa.
- Quando o `//#unused` reprova, o turbo não executa o `//#lint`, e os erros do Biome só aparecem na execução seguinte.

## Gates estáticos

Rodados depois das correções, em Node 22.13.0.

| comando | resultado |
|---------|-----------|
| `pnpm unused` | exit 0; avisos: 4 arquivos, 163 exports, 86 tipos, 2 duplicados |
| `pnpm check` | 1.970 arquivos, sem erro |
| `pnpm turbo run lint typecheck` | 18/18 (16 do cache; antes das correções, 18/18 sem cache) |
| `node --test scripts/unused/__tests__/*.test.mjs` | 5/5 |
| `pnpm install --frozen-lockfile --offline` | concluído, lockfile sem mudança |

Paridade de i18n não rodou: o diff não toca tradução. O `pnpm unused` levou 5,0 s.

## Verificar no `/test`

1. **Alertas de login no navegador**, na `app` e na landing: senha errada mostra o toast de erro e senha certa o de
   sucesso, um toast por tentativa.
2. **`pnpm e2e`**: `signIn`, `signUp`, `crossAppSignOut` e `landing`.
3. **Testes alcançados pela branch**: `pnpm test:changed`. O lockfile faz ele escolher todas as suítes. O 37/37 do
   handoff não foi repetido aqui.
4. **`test:emulator`**, com JDK 21: `pnpm --filter api test:emulator`.
5. **`pnpm crud:check`**: o log deve mostrar o `//#unused` rodando na cópia e terminar em `crud:check passed`.
6. **E-mail sem `@react-email/components` na `apps/email`**: `pnpm --filter email dev` e abrir `welcome`; depois
   `pnpm --filter email export`, comparando com a `main` se falhar.
7. **CSS**: a landing e o painel em claro e escuro, sem perda de estilo. O handoff comparou só o tamanho do CSS da
   landing.
8. **Node 22.12.0**: `pnpm unused` na versão do `.nvmrc`.
9. **Tempo do `//#unused` no job `verify`**: só dá para medir na PR.

## Lacunas de teste

- **Aberta:** o `cli.test.mjs` não cobre binário não listado nem import que não resolve.
- **Aberta, nova:** nada cobre o Knip ausente ou interrompido, nem o pacote de `devDependencies` usado em produção.
- **Aberta, baixo risco:** nenhum teste monta o `AuthProviderWithAlerts` com o `AuthProvider` real e confere que o toast
  sai. O `typecheck` garante a prop.

## Decisões

- As correções ficaram em texto e tratamento de falha. A configuração e os três passes não mudaram.
- Os limites do Knip foram documentados. Cobri-los exigiria outra checagem, fora do corte.
- O diff atende aos cinco itens do corte da spec.

Decisões em aberto: nenhuma.

## Fora do escopo

- `packages/design-system/hooks/useMediaQuery.ts`: ninguém importa. Três testes da `web` ainda o mockam
  (`brandSurfaces.test.tsx:28`, `headerMenuButton.test.tsx:31`, `docsUrlEnv.test.tsx:27`).
- `apps/app/shared/hooks/useHealthCheck.ts`, `apps/web/shared/providers/query-provider.tsx` e
  `packages/sdk/src/actions/user/user/types.ts`: também sem importador.

## Plano de commits

1. `ci: explain why the unused code gate could not run`: `scripts/unused/cli.mjs`
2. `chore: update the domutils override note`: `package.json`
3. `docs: list what the unused code gate does not catch`: `docs/SETUP.md`
4. `docs(features): unused-code-gate`: `docs/features/unused-code-gate/review/review.md`,
   `docs/features/unused-code-gate/STATE.md`

**Commits realizados:**

- `d90e723e` ci: explain why the unused code gate could not run
- `39310a57` chore: update the domutils override note
- `8d0fd8b1` docs: list what the unused code gate does not catch

O commit `docs(features): unused-code-gate`, com este arquivo, fecha a lista. Todos seguem para o remoto na branch
`feat/unused-code-gate`.
