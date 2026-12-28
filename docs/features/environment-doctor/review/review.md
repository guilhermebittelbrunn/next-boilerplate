# Revisão: `pnpm run env:doctor`

Diff revisado: `git diff origin/main...HEAD` (32 arquivos), em 2026-12-24. Leitura de código e gates estáticos. Antes
do commit, a suíte do comando e um teste rápido da correção também rodaram; as conexões com os provedores não.

**Veredito:** nenhum bloqueante. Segue para o `/test`.

## Branch

`feat/environment-doctor`, criada pelo board e mantida. Passou no regex de nome (`branch OK: feat/environment-doctor`).

## Achados

| Severidade | Onde | Problema | Ação |
|------------|------|----------|------|
| 🟡 | `scripts/env-doctor/diagnose.mjs`, `ignoredByRepo` | `NEXT_PUBLIC_APP_LOGO_URL`, `NEXT_PUBLIC_APP_SUPPORT_EMAIL` e `NEXT_PUBLIC_DEFAULT_LOCALE` são `z.string()` no schema, e quem valida é `packages/next-config/brand.ts:33-52` e `packages/internationalization/utils.ts:29`. Um e-mail de suporte como `contato` passava sem erro nem aviso, com o formulário de contato fora do ar em produção (`apps/web/app/[locale]/contact/page.tsx:29`). Com `NEXT_PUBLIC_DEFAULT_LOCALE="fr"`, a web reescreve para um idioma que não existe (`apps/web/proxy.ts:157-165`). O corte pede erro para valor com formato inválido | corrigido |
| 🟡 | `scripts/env-doctor/__tests__/rules.test.mjs:11-28` | Uma variável nova no schema e em `rules.mjs`, mas esquecida no `.env.example`, passa no CI: o conjunto `known` junta exemplos e schemas. O item "para eles não ficarem desatualizados" do corte fica coberto só no sentido contrário | lacuna de teste 1 |
| 🟢 | `REENGAGEMENT_INACTIVE_DAYS`, `SESSION_COOKIE_MAX_AGE_DAYS`, `SESSION_ABSOLUTE_MAX_AGE_DAYS` | Valor que não é número cai no padrão sem o comando acusar. `lifecycle-emails.ts` e `packages/auth/session.ts` só devolvem o número já resolvido, e `session.ts` importa `next/headers`. Acusar exigiria copiar a regra ou mexer em código de produção | aberto, decisão D1 |
| 🟢 | `scripts/env-doctor/envFiles.mjs:17` | `silentLog` engole a falha do `@next/env`. Um `.env` sem permissão de leitura aparece como "nenhum arquivo", e um arquivo que falha na expansão (`X="$X"`) aparece como lido, com tudo vazio | aberto, caso raro |
| 🟢 | `scripts/env-doctor/envFiles.mjs:27` | Arquivo indicado em `--api=` que existe mas não pode ser lido termina com stack trace e código 1. O stack traz o caminho, nunca o conteúdo | aberto |
| 🟢 | `scripts/env-doctor/connection.mjs:210-212` | `RESEND_TOKEN` com espaço na ponta é aceito pelo schema, que apara o valor, mas vai sem aparar no header. A chave pode sair como recusada mesmo funcionando na api | aberto; medir no `/test` |

## Correção aplicada

- `scripts/env-doctor/codebase.mjs`: carrega também `packages/next-config/brand.ts` e `packages/internationalization/utils.ts`.
- `scripts/env-doctor/diagnose.mjs`: as três variáveis entraram em `ignoredByRepo`, conferidas por `getBrand()` e
  `getLocales()`. A lista agora vale para os apps declarados em `VARIABLES[name].apps`; antes só rodava na api.
  `AUTH_SECOND_FACTOR_KEY` continua conferida só na api.

A mudança passou no Biome e no `node --check`. Antes do commit, ela também foi executada:

- `pnpm turbo run test --filter=./scripts/env-doctor`: 41 testes, 41 passaram.
- Cópias dos exemplos com as três variáveis malformadas: três erros com `(api, app, web)`, código 1 e nenhum dos valores na
  saída. Com valores válidos: 0 erros, 3 avisos e código 0.

Não há teste automatizado para esse caso (lacuna 2).

## Corte de MVP contra o código

| Item | Situação por leitura |
|------|----------------------|
| Lê os três apps na precedência do Next | `envFiles.mjs:39` chama o `loadEnvConfig` do `@next/env` que o `next` da api usa |
| Obrigatória vazia, formato, grupo pela metade, valor diferente | `diagnose.mjs`: `checkRequired`, `checkSchemas` com `checkFormats`, `checkGroups` com `checkServiceAccount`, `checkAcrossApps`. Formato fica completo com a correção acima, menos os três números da D1 |
| Preenchida num app e vazia em outro é aviso com efeito | `checkAcrossApps` |
| Emulador ligado não cobra a conta de serviço | `checkRequired`, por `isEmulated()` importado de `packages/auth/emulator.ts` |
| Recurso ligado, desligado ou incompleto | `features.mjs`; as condições batem com `billing.ts`, `storage.ts`, `storageEnabled.ts` e os interruptores da api |
| Opção de produção, com arquivo por app | `cli.mjs:73-81`, `checkProductionValues` |
| Conexão só quando pedida e só de leitura | `cli.mjs:94`; três `GET` e o `POST` que troca o JWT por token |
| Nenhum valor na saída | ver "Segurança" |
| Código 1 com erro; aviso não muda | `cli.mjs:104` |
| CI confere os exemplos | `turbo.json`, `env-doctor#test`; falta o sentido da lacuna 1 |

## Segurança

Revisão focada com a skill `security-audit`, em modo de orientação. Nenhum achado confirmado.

- Saída: `describeIssue` lê só o tipo do problema, os valores do enum e o prefixo do schema. Não usa `issue.message` nem
  `issue.input`. Linha malformada do `.env` só viraria nome de chave desconhecida, e o relatório imprime apenas nomes de
  `rules.mjs`.
- Provedor: o corpo da resposta só é lido para o `name` da Resend, comparado com dois literais, e para o token do Google.
  A exceção do `fetch` para header inválido traz a chave na mensagem, e `reportingFailures` a troca por texto fixo.
- Loader e shims: registrados só por `codebase.mjs`, que nenhum arquivo de `apps/*` ou `packages/*` importa.
- Terminal: `withEnv` troca `process.env` por um objeto novo e restaura no `finally`. O `@next/env` guarda o ambiente na
  primeira chamada, que acontece dentro de `withEnv({})`.
- `.env.production-check` está coberto por `.gitignore:64`, conferido com `git check-ignore`.

## Raio de impacto

- Nenhum arquivo de `apps/*` ou `packages/*` mudou. O workspace novo não tem `build` nem dependências.
- `pnpm test` e o job `verify` passam a rodar `env-doctor#test`. Fork que criar variável precisa de uma entrada em
  `rules.mjs`, ou o CI falha com o nome dela.
- Módulo da api importado por `codebase.mjs` que ganhar outro import com `@/` derruba o comando, e o teste acusa.
- `turbo run test --filter=env-doctor --dry=json` lista os três `.env.example`, os três `env.ts` e todos os módulos
  importados, inclusive os dois novos. Trocar as versões de `next` e `zod` no lockfile também muda o hash (testado e
  desfeito).

## Verificar no `/test`

1. **A correção desta revisão**, já conferida uma vez em desenvolvimento; falta o teste automatizado e o `--production`. Com os exemplos copiados para um rascunho fora do repo, preencha
   `NEXT_PUBLIC_APP_SUPPORT_EMAIL="contato"`, `NEXT_PUBLIC_APP_LOGO_URL="/logo.png"` e `NEXT_PUBLIC_DEFAULT_LOCALE="fr"`
   nos três arquivos. Esperado: três erros com `(api, app, web)`, código 1 e nenhum dos valores na saída. Com valores
   válidos, os três erros somem.
2. **Suíte e contagens do handoff.** 41 testes; exemplos com 0 erros e 3 avisos; em `--production`, 24 erros e 5 avisos. A
   correção não deveria mudar esses números, porque os exemplos publicam essas variáveis vazias ou não as declaram.
3. **Nenhum valor na saída.** Além dos campos certos, ponha um marcador falso em variável errada
   (`NEXT_PUBLIC_PRODUCT_MODE`, `NEXT_PUBLIC_APP_URL`), numa linha sem `=` e numa chave privada quebrada em várias linhas
   sem aspas. Procure o marcador em stdout e stderr, com e sem `--production`.
4. **`--connection` com chaves falsas.** Arquivo de rascunho com emuladores vazios, chave RSA gerada na hora, chaves falsas
   da Stripe e da Resend. Esperado: três recusas, código 1, nenhum valor na saída. Repita sem rede: "não foi possível
   conectar". Sem a opção, nenhuma chamada de rede.
5. **`RESEND_TOKEN` com espaço no início.** Só com credencial real dá para saber se a Resend recusa.
6. **Terminal contra arquivo.** Exporte uma chave falsa da Stripe e rode sem opções: o diagnóstico não muda e o aviso traz só
   o nome.
7. **Uso inválido pelo `pnpm run`.** `--nope`, `--api=/nao/existe` e `-- --production`: código 2, 2 e o normal.
8. **Linha completa do CI**, com `test:emulator` e JDK 21.
9. Sem credencial real, H1 a H3 do plano continuam hipóteses.

## Lacunas de teste

| # | Lacuna | Veredito |
|---|--------|----------|
| 1 | Toda variável de `VARIABLES` deveria existir no `.env.example` de cada app em `apps`. Hoje a única exceção é `NEXT_PUBLIC_DEFAULT_LOCALE` (comparei a tabela com os três arquivos) | nova, prioridade alta |
| 2 | Formato de logo, e-mail de suporte e idioma padrão, em api, app e web | nova, vem da correção |
| 3 | Conexão recusada muda o código de saída para 1 (`cli.mjs:98`), e o CLI sem `--connection` não chama a rede | nova |
| 4 | Conta de serviço recusada não repete e-mail nem chave: `connection.test.mjs:113` não procura os valores no texto | nova |
| 5 | `--` inicial aceito (`cli.mjs:23`) | nova |
| 6 | As três opções de arquivo suprimem o aviso do terminal | do handoff, aberta |
| 7 | Recursos só testados como desligados (2FA, link por e-mail, membros, retorno a inativos, domínio único, Analytics, Sentry, Arcjet) | do handoff, aberta |

## Decisões

| # | Decisão | Regra | Produto? |
|---|---------|-------|----------|
| D1 | Não acusar os três números malformados. Alternativa: extrair funções de estado em `packages/auth` e na api | least_impact | não |
| D2 | Logo, e-mail de suporte e idioma malformados são erro, como os demais formatos do corte, inclusive em desenvolvimento | spec | não |

## Gates

| Comando | Resultado |
|---------|-----------|
| `pnpm check`, depois da correção | `Checked 1534 files in 1899ms. No fixes applied.` |
| `pnpm turbo run lint typecheck`, depois da correção | `Tasks: 16 successful, 16 total` |
| Paridade de i18n | não se aplica, o diff não toca traduções |

O `typecheck` não cobre `scripts/env-doctor`, que é `.mjs`.

## Plano de commits

1. `fix(env-doctor): report brand and locale values the apps ignore`
   - `scripts/env-doctor/codebase.mjs`
   - `scripts/env-doctor/diagnose.mjs`
2. `docs(features): environment-doctor`
   - `docs/features/environment-doctor/review/review.md`
   - `docs/features/environment-doctor/STATE.md`

## Commits realizados

- `88c5d438` fix(env-doctor): report brand and locale values the apps ignore
- `docs(features): environment-doctor`: este arquivo e o `STATE.md`

Os dois vão para `origin/feat/environment-doctor` ao fim da etapa.
