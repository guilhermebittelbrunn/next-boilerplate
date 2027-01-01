# QA: código e dependências sem uso reprovados no CI

**Veredito:** aprovado. Nenhum defeito da tarefa. Medições de 2026-12-30 e 31, Node 22.13.0 (e 22.12.0 onde indicado),
JDK 21, pnpm 10.19.0, branch `feat/unused-code-gate`.

## Testes

| comando | resultado |
|---------|-----------|
| `pnpm test:changed` (escolheu todas as suítes) | 5 min 41 s, tudo passou: 7.974 testes Vitest, 230 de `scripts/`, 167 dos pacotes de `scripts/`, 566 de emulador |
| `pnpm turbo run typecheck` | 16/16, sem cache |
| `pnpm test:scripts` (com os casos novos) | 235/235 |
| `pnpm --filter app exec vitest run __tests__/authProviderWithAlerts.test.tsx` | 1/1 |
| `pnpm unused` | exit 0; avisos: 4 arquivos, 163 exports, 86 tipos, 2 duplicados |
| `pnpm check` | 1.971 arquivos, sem erro |
| `pnpm crud:check` | `crud:check passed`, 36/36 tasks, `//#unused` executado na cópia; 3 min 59 s |
| `pnpm e2e` | 47/47 em 2,2 min (`chromium` e `mobile`) |
| `next build` em `web` e `app` | exit 0 nos dois |

Nada ficou para o CI além do tempo do próprio job. O `test:changed` rodou antes dos casos novos; eles rodaram depois,
pelos comandos da tabela.

## Testes criados

- `scripts/unused/__tests__/cli.test.mjs`: cinco casos novos (dependência de desenvolvimento usada em produção, binário
  que nenhum pacote traz, import que não resolve, Knip ausente, Knip morto por sinal).
- `apps/app/__tests__/authProviderWithAlerts.test.tsx`: monta o `AuthProviderWithAlerts` com o `AuthProvider` real e
  confere que um login recusado chega ao Sonner. Falhou quando troquei o `errorAlert` injetado por uma função vazia, e
  a troca foi revertida.

Nenhum teste da faixa cara. O fluxo de login já está no `pnpm e2e`, e os testes novos rodam sem emulador nem app de pé.

## Sinais de pronto da spec

| experimento | exit | o que apareceu |
|-------------|-----:|----------------|
| `pnpm --filter web add left-pad` e `turbo run lint` | 1 | `left-pad apps/web/package.json:27:6`, `Failed: //#unused` |
| import de `@repo/payments/keys` em `apps/web/shared/lib/seo.ts` | 1 | `Unlisted dependencies`, `seo.ts:139:18` |
| `@repo/seo` fora do manifesto da `web` | 1 | 4 arquivos |
| o mesmo import num arquivo que ninguém importa | 0 | só "arquivo sem uso" |
| export novo sem uso | 0 | `forgottenQaExport` no aviso |

Manifesto e lockfile voltaram ao hash anterior e o `pnpm install --frozen-lockfile` rodou depois.

A quarta linha é um limite que a documentação não cita: o Knip não lê os imports de um arquivo órfão. Como esse
arquivo não entra em nenhum bundle, o efeito prático só aparece quando alguém passa a importá-lo, e aí o gate reprova.

## Verificar no `/test`

| # | item | veredito |
|---|------|----------|
| 1 | Alertas de login na `app` e na landing | **Confirmado**, um toast por tentativa. No painel o de sucesso não chega a ser lido (ver abaixo) |
| 2 | `pnpm e2e` | **Confirmado**, 47/47 |
| 3 | `pnpm test:changed` | **Confirmado** |
| 4 | `test:emulator` | **Confirmado**, 29 arquivos e 566 testes |
| 5 | `pnpm crud:check` | **Confirmado** |
| 6 | E-mail sem `@react-email/components` na `apps/email` | **Confirmado** contra a `main`: `export` com exit 0 e os 9 HTML iguais, fora os caminhos do stack trace. Preview de `welcome` com HTTP 200, sem inspeção visual |
| 7 | CSS da landing e do painel | **Confirmado**: hashes iguais aos da `main` (`web` 166.524 e 882 bytes; `app` 156.315 e 882) |
| 8 | Node 22.12.0 | **Confirmado**: `pnpm unused` com exit 0 em 3,8 s e `cli.test.mjs` 5/5 |
| 9 | Tempo do `//#unused` no job `verify` | **Impossível de medir** aqui; depende da PR |

## O que observei no navegador

Pilha própria: emuladores em 9299, 8181 e 9399, `app` 3100, `web` 3101, `api` 3102, sessão `ucg` do `agent-browser`.

- **Senha errada**, 2 apps × 3 idiomas no claro, mais dark e 390 px: um toast `error` com "Senha incorreta.", "Wrong
  password." ou "Contraseña incorrecta.", URL em `sign-in`.
- **Senha certa na landing:** "Login realizado com sucesso!", "Login successful!", "Inicio de sesión exitoso!".
- **Senha certa no painel:** o toast entra no DOM por volta de 3 s e o `beforeunload` vem 15 a 27 ms depois. Repeti com
  o `apps/app` da `origin/main` na mesma porta e o resultado foi igual, então o comportamento é anterior à tarefa.
- **Sessão recusada** (o `fetch` de `/api/auth/session` trocado por uma resposta 500): "Não foi possível iniciar sua
  sessão. Tente entrar novamente." e os equivalentes em en e es, nos dois apps.
- **Logout** pela landing e pelo painel: `localhost:3100/pt-br` redireciona para `sign-in?redirect=%2Fpt-br`.
- **Tema e largura:** fundo da página igual em `app` e `web` (claro `lab(98.25 …)`, escuro `lab(4.03 …)`), sem
  rolagem horizontal em 390 e 1280 px.

Não dirigi Google, link por e-mail, segundo fator nem o toast de sessão encerrada. Eles usam as mesmas duas funções
injetadas e têm teste unitário.

Os prints ficaram em `test/e2e/` (ignorados pelo git) e 12 deles subiram para o board.

`/impeccable audit` não rodou: o diff não muda marcação, estilo, texto nem movimento de nenhuma tela.

## Ambiente

- Havia emuladores e apps de outras sessões em 8080, 9099, 9199, 4001 e nas portas 31xx. Não reutilizei nem derrubei.
- Para isso alterei por um tempo `firebase.json`, `apps/e2e/support/urls.ts` e `apps/e2e/support/stackEnv.ts`, e
  revertei os três com `git checkout`.
- Subi emuladores, `api`, `app` (branch e, para a comparação, `main`) e `web`, derrubei por PID e conferi as portas
  3100 a 3103, 8181, 9299, 9399, 4101, 4480, 4580 e 9250 livres.
- A cópia da `main` em `/tmp` e o `apps/email/out` foram apagados. Contas só no emulador, do seed.

## Lacunas

| lacuna | veredito |
|--------|----------|
| `cli.test.mjs` sem binário não listado nem import que não resolve | **Fechada** |
| Knip ausente ou interrompido, e pacote de `devDependencies` em produção | **Fechada** |
| Nenhum teste do `AuthProviderWithAlerts` com o `AuthProvider` real | **Fechada** |
| `pnpm --filter email build` | **Fora de escopo**: não rodei; o plano registra que já falhava antes |
| `@repo/*` sem declarar só em arquivo de teste | **Aberta**, limite documentado |

## Fora do escopo, já existente

- O toast de sucesso do login no painel some antes de ser visto.
- `pnpm --filter email export` termina com exit 0, mas os 9 templates saem com
  `TypeError: Cannot read properties of undefined (reading 'packages')` no HTML, na branch e na `main`.
