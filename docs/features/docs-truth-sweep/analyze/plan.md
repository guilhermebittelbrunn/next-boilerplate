# Plano: varredura de verdade nos documentos

- **Origem:** tarefa direta, sem spec. Item 4 da fila autônoma de `specs/reference/AUDIT.md` (tabela "A fila para uma
  rodada autônoma") e as linhas correspondentes da seção "Contradições doc × código".
- **Modo:** rodada autônoma do `/cycle`. Nenhuma pergunta feita; as decisões estão em "Perguntas em aberto".
- **Superfície:** só documentos (`docs/`, `README.md`, duas skills em `.claude/skills/`, artefatos de `docs/features/`).
  Nenhum arquivo de código, teste, tradução ou configuração muda. O `/test` não abre navegador.
- **Base medida:** working tree de `guilhermebittelbrunn/claude-feat-cycle-backlog` sobre `48c4995`, em 2026-11-28.

## 1. Contexto

### Problema

Os documentos de segurança, de conformidade e de operação afirmam coisas que o código deixou de fazer, ou omitem o que
ele passou a fazer. Nenhum gate lê prosa, então a deriva só aparece quando a auditoria passa por ela. Quem mais sofre é
o fork: o `docs/ROPA.md` e o `docs/SUBPROCESSORS.md` viram registro de tratamento e lista de subprocessadores do produto
entregue, e um inventário que omite um campo do perfil ou um e-mail enviado chega errado ao encarregado.

O mesmo vale para os artefatos de `docs/features/`: 19 planos e revisões apontam para specs que o `/spec --close` já
moveu para `docs/features/<slug>/spec.md`. A causa é de processo: o passo 8 do `spec-audit` manda consertar os links que
o movimento quebra, mas só dá o alvo novo para quem cita a spec de dentro de `specs/`, nunca de dentro de
`docs/features/<slug>/<etapa>/`.

### O que foi medido (cada linha da fila, conferida no código)

| afirmação da fila | medição | veredito |
|-------------------|---------|----------|
| `docs/SECURITY.md:7` lista "e-mail/senha ou Google" | o login por link existe: `apps/api/app/(routes)/auth/sign-in/email-link/route.ts`, `.../email-link/request/route.ts`, tela em `apps/app/app/[locale]/(unauthenticated)/sign-in/email-link/page.tsx`; a regra de quem recebe o link é `canSignInByLink` (`apps/api/(shared)/lib/auth-action-links.ts:47-50`: senha **e** e-mail confirmado); a landing não oferece (`git grep -l "email-link" -- apps/web/app` vazio) | confirma |
| `docs/SUBPROCESSORS.md:33` cita `user.repository.ts:42` | `super(db, "user", userMapper)` em `apps/api/(shared)/repositories/user.repository.ts:48` | confirma, e há mais 4 âncoras deslocadas na mesma célula (abaixo) |
| `SUBPROCESSORS.md:33` e `ROPA.md` omitem `entitlements` | `packages/sdk/src/types/user/user.ts:67-68`, gravado só pelo webhook; a exportação leva o campo (`docs/PAYMENTS.md:273`) | confirma |
| `docs/ROPA.md:69` cita `user.ts:54-59`, `:83` cita `user.ts:62-65` | `lastAccessAt` em `user.ts:55-60`; `stripeCustomerId`/`subscription`/`entitlements` em `:63-68` | confirma |
| `docs/PRE-PRODUCTION.md:661` cita `requirePlanApi` com `{}` | `git grep -n "requirePlanApi(" -- "apps/api/app/(routes)"` vazio; a única rota com gate de plano é `POST /entities`, por `requireOrganizationApi(..., { plan: entityPlanRequirement })` (`entities/route.ts:56`, `:100`), e `entityPlanRequirement` só devolve `{ feature }` ou `null` (`apps/api/(shared)/lib/entity-plan.ts:4-7`); o requisito `{}` existe em `plan.ts` e só é exercido por teste (`apps/api/__tests__/planGuard.test.ts:116`) | confirma: o comportamento descrito vale, o nome e a ideia de que há rota usando, não |
| `.claude/skills/write-tests/SKILL.md:3`, `:8` dizem `jsdom` em todo config | 14 `vitest.config.mts` de workspace: `jsdom` só em `apps/app` e `packages/design-system`; os outros 12 em `node`. Os testes de componente da `apps/web` usam `// @vitest-environment jsdom` no arquivo (7 arquivos, regra em `apps/web/CLAUDE.md:36`) | confirma; e os aliases `@` e `@repo` só existem em `apps/api`, `apps/app` e `apps/web` (`design-system` e `sdk` têm só `@repo`; os outros, nenhum), e o script é `NODE_ENV=test vitest run` |
| 28 links mortos em `docs/features/` | o script da §8 dá **28** contando dentro de bloco de código e **20** fora dele, mais **1 âncora morta**; 15 alvos em `e2e/` e `screenshots/` ficam de fora de propósito | confirma o número; a composição está na §2.2 |

### Achados novos da mesma natureza (medidos ao passar)

A fila pediu para conferir o resto do `SECURITY.md` onde fosse barato. O que saiu disso e de reler as linhas vizinhas
das âncoras pedidas:

| documento | afirma | realidade | entra? |
|-----------|--------|-----------|--------|
| `docs/SECURITY.md:16-20` | 38 rotas com guard, 18 sem, medido com `grep -LE "require(CommonPanel\|Admin\|Plan\|Organization)Api"`; "passam por um dos quatro guards" | o comando, rodado hoje, dá **21** sem guard, porque não conhece o `requireOwnAccountApi` (`apps/api/app/(guards)/common-panel.ts:156`), usado por `account/route.ts:111`, `:121`, `account/password/route.ts:22`, `account/password/set/route.ts:20` e pelo upload pessoal de `files/route.ts:57`. Com `OwnAccount` no padrão, dá 18. Os números do texto estão certos; o comando e a lista de guards, não | sim |
| `README.md:149-150` | as rotas de negócio passam por `requireCommonPanelApi`, `requireOrganizationApi`, `requirePlanApi`, `requireAdminApi` | nenhuma rota passa pelo `requirePlanApi`; o `requireOwnAccountApi` falta | sim |
| `docs/SUBPROCESSORS.md:33` (mesma célula) | `audit-event.repository.ts:76`, `organization-member.repository.ts:19`, `organization-invitation.repository.ts:106`, `notification.repository.ts:34` | o `super(db, ...)` está em `:92`, `:49`, `:97` e `:37`; as outras 8 âncoras de repositório da célula batem | sim |
| `docs/SUBPROCESSORS.md:36` (Resend) | e-mails de verificação, redefinição e troca; chamadas sem o link de acesso; convite em `organization-invitation.ts:131` | `sendEmail` em `auth/sign-in/email-link/request/route.ts:33`; o convite está em `organization-invitation.ts:136` | sim |
| `docs/SUBPROCESSORS.md:32` (Firebase Auth), coluna "Finalidade" | criar conta, autenticar, sessão, redefinir senha, trocar e-mail | o Firebase também gera o link de acesso (`generateFirebaseLink`, `auth-action-links.ts`) e o navegador conclui o login com ele | sim |
| `docs/ROPA.md:92-97` (registro 4, e-mail transacional) | links de verificação, redefinição e troca; limite de requisições no pedido de redefinição e no reenvio de verificação | o link de acesso também sai por ali, e `/auth/sign-in/email-link/request` está na lista estrita (`apps/api/proxy.ts:74`, conferida em `docs/SECURITY.md:210`) | sim |
| `docs/SECURITY.md:210` | 21 caminhos na lista estrita, em `proxy.ts:74`, e os métodos em `:99` | 21 entradas em `STRICT_RATE_LIMITED_PATHS` (`apps/api/proxy.ts:74`), métodos em `:99` | não muda (bate) |
| `docs/SECURITY.md:37` | `requirePlanApi`: "Nenhuma rota usa hoje" | bate | não muda |
| `docs/ROPA.md:69`, demais âncoras da célula | `server.ts:315-328`, `proxy.ts:122-134` | `getSessionFromCookie` e `logBlocked` estão nesses intervalos | não muda |

### Objetivo e corte

Fazer cada documento acima dizer o que o código faz hoje, com a menor edição que fecha a contradição, e consertar o
processo que gera os links mortos para que a próxima spec arquivada não deixe outro.

**No corte:**

1. `docs/SECURITY.md`: o login por link na lista de métodos e num item próprio; o comando de medição e a lista de guards
   com o `requireOwnAccountApi`.
2. `docs/SUBPROCESSORS.md`: `entitlements` no inventário do perfil; as 6 âncoras deslocadas; o link de acesso nas linhas
   do Firebase Auth e da Resend.
3. `docs/ROPA.md`: as duas âncoras de `user.ts` trocadas por nome de campo; `entitlements` no registro de cobrança; o link
   de acesso no registro de e-mail transacional.
4. `docs/PRE-PRODUCTION.md:661`: a frase do gate por status sem afirmar que há rota usando o `requirePlanApi`.
5. `README.md:149-150`: a lista de guards.
6. `.claude/skills/write-tests/SKILL.md:3`, `:8`: o ambiente e os aliases reais.
7. `.claude/skills/spec-audit/SKILL.md`, passo 8: o alvo do link a partir de `docs/features/<slug>/<etapa>/`.
8. Os 21 links mortos renderizados em `docs/features/` (20 de arquivo e 1 de âncora), trocando só o alvo.

**Fora do corte:**

- Editar `specs/reference/AUDIT.md`. O arquivo tem mudança não commitada de outra tarefa desta rodada, e as linhas da
  seção "Contradições" são reescritas pelo `/spec --sync` depois do merge. Ver pergunta 5.
- As outras linhas da seção "Contradições" que a fila não pediu: `docs/AUTH-SSO.md:105` e `:66-71` (E10),
  `docs/RESEARCH-tanstack-vs-next.md:40`, `:85` (nota de pesquisa congelada), `docs/PRE-PRODUCTION.md:220`, `:241`
  (histórico de propósito), `i18n-hydration-admin-delete-billing/test/report.md:67`, `pricing-page-catalog`,
  `date-input-navigation`, as specs arquivadas com texto histórico e os `STATE.md` de `review: in-progress` (E11).
- Os 8 "links" dentro de bloco de código (§2.2): não são renderizados, e o texto ali é um trecho a colar noutro arquivo,
  onde o caminho está certo.
- Links mortos fora de `docs/features/`: `docs/templates/README.template.md` e `docs/delivery/report-template.md` são
  modelos cujo caminho vale no destino (`{{...}}`, `docs/delivery/reports/<data>/`); os 4 de `.claude/skills/ai-seo` e
  `.claude/skills/vercel-react-best-practices` são de skills de terceiros; `specs/reference/TEMPLATE.md:42` é modelo.
- Reler linha a linha as âncoras de `docs/SUBPROCESSORS.md` fora das duas células tocadas e as do restante do
  `SECURITY.md`. A fila pediu o barato; o resto fica para a auditoria.
- Script versionado de checagem de links ou gate de CI. Ver pergunta 4.

### Apps impactados, modo, plano

N/A. Nenhum app, nenhum pacote, nenhuma variável de ambiente, nenhum modo de produto.

## 2. Dados

N/A para Firestore. A §2.2 abaixo é o inventário dos links, que é o "dado" desta tarefa.

### 2.1 Política para link morto em artefato histórico

Segue o que o `spec-audit` já pratica (`.claude/skills/spec-audit/SKILL.md:183`, "trocar o alvo dos links que o
movimento quebrou, em qualquer arquivo"):

1. **O alvo mudou de lugar:** troca **só o alvo** (o que está entre parênteses). O rótulo fica, porque registra o caminho
   que a spec tinha quando o artefato foi escrito, e quem clica chega ao mesmo documento.
2. **Âncora com slug errado:** troca o fragmento pelo slug que o título publica hoje.
3. **Alvo que deixou de existir sem sucessor:** nenhum caso nesta varredura. Se aparecer, o link vira texto em código
   (sem link) com o caminho e o SHA em que o arquivo existia.
4. **Link dentro de bloco de código cercado:** não é link, fica como está.
5. Nenhuma outra palavra do artefato muda.

### 2.2 Inventário (saída do script da §8, sem bloco de código)

**Alvo movido para `../spec.md`** (19 linhas, todas de `analyze/plan.md:3`, salvo uma):

| arquivo:linha | alvo hoje | alvo novo |
|---------------|-----------|-----------|
| `docs/features/admin-own-account/analyze/plan.md:3` | `../../../../specs/features/admin-own-account.md` | `../spec.md` |
| `docs/features/app-form-layout-centered/analyze/plan.md:3` | `../../../../specs/features/app-form-layout-centered.md` | `../spec.md` |
| `docs/features/app-internal-ux-polish/analyze/plan.md:3` | `../../../../specs/app-internal-ux-polish.md` | `../spec.md` |
| `docs/features/contact-support-channel/analyze/plan.md:3` | `../../../../specs/contact-support-channel.md` | `../spec.md` |
| `docs/features/delivery-infra-hardening/analyze/plan.md:3` | `../../../../specs/delivery-infra-hardening.md` | `../spec.md` |
| `docs/features/delivery-product-quality/analyze/plan.md:3` | `../../../../specs/delivery-product-quality.md` | `../spec.md` |
| `docs/features/delivery-product-quality-slice-2/analyze/plan.md:3` | `../../../../specs/delivery-product-quality.md` | `../../delivery-product-quality/spec.md` |
| `docs/features/delivery-product-quality-slice-3/analyze/plan.md:3` | `../../../../specs/delivery-product-quality.md` | `../../delivery-product-quality/spec.md` |
| `docs/features/delivery-security-review/analyze/plan.md:3` | `../../../../specs/delivery-security-review.md` | `../spec.md` |
| `docs/features/delivery-security-review-slice-2/analyze/plan.md:3` | `../../../../specs/delivery-security-review.md` | `../../delivery-security-review/spec.md` |
| `docs/features/delivery-security-review-slice-3/analyze/plan.md:3` | `../../../../specs/delivery-security-review.md` | `../../delivery-security-review/spec.md` |
| `docs/features/in-app-notifications/analyze/plan.md:3` | `../../../../specs/in-app-notifications.md` | `../spec.md` |
| `docs/features/in-app-notifications/review/review.md:6` | `../../../../specs/in-app-notifications.md` | `../spec.md` |
| `docs/features/linked-sign-in-methods/analyze/plan.md:3` | `../../../../specs/linked-sign-in-methods.md` | `../spec.md` |
| `docs/features/magic-link-sign-in/analyze/plan.md:3` | `../../../../specs/magic-link-sign-in.md` | `../spec.md` |
| `docs/features/organization-ownership-transfer/analyze/plan.md:3` | `../../../../specs/organization-ownership-transfer.md` | `../spec.md` |
| `docs/features/plan-entitlements/analyze/plan.md:3` | `../../../../specs/plan-entitlements.md` | `../spec.md` |
| `docs/features/pricing-page-catalog/analyze/plan.md:3` | `../../../../specs/pricing-page-catalog.md` | `../spec.md` |
| `docs/features/teams-organizations/analyze/plan.md:3` | `../../../../specs/teams-organizations.md` | `../spec.md` |

As fatias 2 e 3 das duas specs de entrega não têm `spec.md` próprio: a spec arquivada mora na pasta da fatia 1
(`docs/features/delivery-product-quality/spec.md` e `docs/features/delivery-security-review/spec.md`, ambos existem).
As outras 14 pastas têm `spec.md` (conferido com `ls docs/features/<slug>/spec.md`).

**Caminho relativo errado fora de bloco de código** (1):

| arquivo:linha | alvo hoje | alvo novo | por quê |
|---------------|-----------|-----------|---------|
| `docs/features/compliance-docs-kit/analyze/plan.md:660` | `BACKUP.md` | `../../../BACKUP.md` | a frase cita o texto a pôr em `docs/PRE-PRODUCTION.md`, mas está fora do bloco `diff`, então é renderizada a partir de `analyze/` |

**Âncora morta** (1):

| arquivo:linha | fragmento hoje | fragmento novo |
|---------------|----------------|----------------|
| `docs/features/session-refresh/spec.md:20` | `#entrega-—-o-que-foi-conferido` | `#entrega--o-que-foi-conferido` |

O título é `## Entrega — o que foi conferido` (`:170`); o GitHub tira o travessão e deixa os dois espaços virarem dois
hífens.

**Dentro de bloco de código, ficam** (8): `compliance-docs-kit/analyze/plan.md:397` (bloco `markdown` de `:389`, que é o
cabeçalho a colar em `docs/*.md`, onde `../specs/...` está certo, como mostra `docs/ROPA.md:8`), `:638`, `:648`, `:649`,
`:650`, `:651`, `:668` (blocos `diff` de `docs/delivery/` e `docs/SETUP.md`), e
`delivery-product-quality-slice-3/analyze/plan.md:654` (`PANEL_PAGE_TITLES[route](dictionary)`, código TypeScript).

A conta fecha: 19 + 1 + 8 = 28, o número do `AUDIT.md`; com a âncora, 21 consertos.

## 3. Contrato `@repo/sdk`

N/A.

## 4. API

N/A. Nenhuma rota, guard, schema ou `error.code` muda. Os códigos citados no texto novo já existem:
`AUTH_EMAIL_LINK_DISABLED` e `EMAIL_NOT_CONFIGURED` (`apps/api/app/(routes)/auth/sign-in/email-link/request/route.ts:48-59`).

## 5. Front-end

N/A.

## 6. Autorização e segurança

Nenhuma regra muda. A tarefa corrige a descrição de duas regras que existem:

- quem recebe o link de acesso (`canSignInByLink`) e por que o pedido nunca diz se a conta existe (resposta igual para
  qualquer endereço válido e entrega no `after`, `request/route.ts:16-42`);
- o quinto guard, `requireOwnAccountApi`, que aceita o admin sem personificação nas rotas da própria conta.

Nenhum texto novo cita credencial, e-mail real ou segredo.

## 7. Testes

Nenhum teste Vitest: não há código. A verificação é por comando, no nível mais barato que prova a afirmação (§8).
`pnpm check` não lê Markdown (o Biome deste repo não formata `.md`), então não serve de gate aqui; o `/review` roda
mesmo assim, para provar que o diff não tocou em código.

## 8. O que o `/test` vai percorrer

Sem superfície de runtime: **não sobe app nem abre navegador**. O `/test` roda os comandos abaixo no working tree e
registra a saída em `test/report.md`.

### 8.1 Contador de links mortos

Copie para o scratchpad (não versionar) e rode da raiz do repo. Lê todo `.md` rastreado ou novo sob o escopo, resolve
cada link relativo `[texto](alvo)` a partir da pasta do arquivo, confere arquivo e, para alvo `.md` com fragmento, a
âncora pelo slug do GitHub. Ignora `http:`, `mailto:` e afins, e não conta alvo dentro de `e2e/` ou `screenshots/`
(pastas no `.gitignore` de propósito). Sem `--fences`, pula blocos de código cercados.

```js
// deadlinks.mjs, uso: node deadlinks.mjs <escopo> [--fences]
import { readFileSync, existsSync, statSync } from "node:fs";
import { execSync } from "node:child_process";
import { dirname, resolve, relative } from "node:path";
const scope = process.argv[2] ?? "docs/features";
const withFences = process.argv.includes("--fences");
const files = execSync(`git ls-files -co --exclude-standard -- '${scope}/**/*.md'`, { encoding: "utf8" })
  .split("\n").filter(Boolean);
const linkRe = /\[[^\]]*\]\(([^)\s]+)(?:\s+"[^"]*")?\)/g;
const slug = (h) => h.trim().toLowerCase().replace(/[^\p{L}\p{N}\s_-]/gu, "").replace(/\s/g, "-");
const cache = new Map();
function anchorsOf(p) {
  if (cache.has(p)) return cache.get(p);
  const set = new Set(); const seen = new Map(); let fence = false;
  for (const l of readFileSync(p, "utf8").split("\n")) {
    if (/^\s*```/.test(l)) { fence = !fence; continue; }
    const m = !fence && l.match(/^#{1,6}\s+(.*?)\s*#*\s*$/);
    if (!m) continue;
    let s = slug(m[1].replace(/`/g, "").replace(/\[([^\]]*)\]\([^)]*\)/g, "$1").replace(/<[^>]+>/g, ""));
    const n = seen.get(s) ?? 0; seen.set(s, n + 1); if (n) s = `${s}-${n}`; set.add(s);
  }
  cache.set(p, set); return set;
}
let dead = 0, deadAnchor = 0, ignored = 0;
for (const f of files) {
  let fence = false;
  readFileSync(f, "utf8").split("\n").forEach((line, i) => {
    if (/^\s*```/.test(line)) { fence = !fence; return; }
    if (fence && !withFences) return;
    for (const [, raw] of line.replace(/`[^`]*`/g, "x").matchAll(linkRe)) {
      if (/^[a-z]+:/i.test(raw)) continue;
      const [pathPart, anchor] = raw.split("#");
      const target = pathPart ? resolve(dirname(f), decodeURIComponent(pathPart)) : resolve(f);
      if (!existsSync(target)) {
        if (/(^|\/)(e2e|screenshots)(\/|$)/.test(relative(process.cwd(), target))) { ignored++; continue; }
        dead++; console.log(`FILE\t${f}:${i + 1}\t${raw}`); continue;
      }
      if (anchor && target.endsWith(".md") && statSync(target).isFile()
          && !anchorsOf(target).has(decodeURIComponent(anchor).toLowerCase())) {
        deadAnchor++; console.log(`ANCHOR\t${f}:${i + 1}\t${raw}`);
      }
    }
  });
}
console.error(`dead_files=${dead} dead_anchors=${deadAnchor} ignored(e2e/screenshots)=${ignored} md_files=${files.length}`);
```

| comando | antes (medido em 2026-11-28) | depois (esperado) |
|---------|------------------------------|-------------------|
| `node deadlinks.mjs docs/features` | `dead_files=20 dead_anchors=1 ignored=15` | `dead_files=0 dead_anchors=0 ignored=15` |
| `node deadlinks.mjs docs/features --fences` | `dead_files=28 dead_anchors=1 ignored=15` | `dead_files=10 dead_anchors=0`: as 8 linhas da §2.2 "Dentro de bloco de código" mais as 2 do exemplo de diff da §10.8 deste plano |

`md_files` não serve de comparação: outras tarefas da rodada criam arquivos em `docs/features/`. Fora de bloco de
código, este plano não tem link relativo; o script ignora trecho entre crases, então `[texto](alvo)` citado em código
não conta.

### 8.2 Afirmações por `git grep`

Cada linha tem de sair como descrito na coluna "esperado".

| # | comando | esperado |
|---|---------|----------|
| G1 | `git grep -n "e-mail/senha ou Google" -- docs/SECURITY.md` | vazio |
| G2 | `git grep -n "link de acesso" -- docs/SECURITY.md docs/ROPA.md docs/SUBPROCESSORS.md` | ao menos uma linha em cada um dos três |
| G3 | `git grep -n "canSignInByLink" -- docs/SECURITY.md "apps/api/(shared)/lib/auth-action-links.ts"` | uma linha em cada |
| G4 | `find "apps/api/app/(routes)" -name route.ts -print0 \| xargs -0 grep -LE "require(CommonPanel\|OwnAccount\|Admin\|Plan\|Organization)Api" \| wc -l` | `18`, o número ("dezoito") do parágrafo de abertura da seção "Autorização (guards da API)" do `docs/SECURITY.md`, e o mesmo padrão aparece no texto desse parágrafo |
| G5 | `git grep -n "requireOwnAccountApi" -- docs/SECURITY.md README.md` | ao menos uma linha em cada |
| G6 | `git grep -n "requirePlanApi" -- README.md docs/PRE-PRODUCTION.md` | nenhuma frase afirma que uma rota usa o guard; `git grep -n "requirePlanApi(" -- "apps/api/app/(routes)"` segue vazio |
| G7 | `git grep -n "user.repository.ts:42\|user.ts:54-59\|user.ts:62-65\|organization-invitation.ts:131" -- docs` | só linhas de `docs/features/` (histórico), nenhuma em `docs/*.md` |
| G8 | `git grep -n "entitlements" -- docs/ROPA.md docs/SUBPROCESSORS.md` | ao menos uma linha em cada |
| G9 | conferência das âncoras de repositório da célula de `SUBPROCESSORS.md` (abaixo) | toda linha `OK` |
| G10 | `for f in apps/*/vitest.config.mts packages/*/vitest.config.mts; do echo "$f $(grep -oE 'environment: *"[a-z]+"' $f)"; done` | `jsdom` só em `apps/app` e `packages/design-system`, e o texto de `write-tests/SKILL.md:8` diz isso |
| G11 | `git grep -n "jsdom" -- .claude/skills/write-tests/SKILL.md` | nenhuma frase diz que todo config usa `jsdom` |
| G12 | `git grep -n "docs/features/<slug>" -- .claude/skills/spec-audit/SKILL.md` | o passo 8 traz o alvo `../spec.md` |
| G13 | `git diff --stat` restrito a esta tarefa | só `.md`; nenhum `.ts`, `.tsx`, `.json`, `.mts` |

Script do G9, da raiz:

```bash
grep -oE 'apps/api/\(shared\)/repositories/[a-z-]+\.repository\.ts:[0-9]+' docs/SUBPROCESSORS.md | sort -u |
  while IFS=: read -r file line; do
    if sed -n "${line}p" "$file" | grep -q 'super(db'; then echo "OK $file:$line"; else echo "FAIL $file:$line"; fi
  done
```

Antes da tarefa ele dá `FAIL` em 5 linhas (user, audit-event, organization-member, organization-invitation,
notification); depois, nenhuma.

### 8.3 Leitura

O `/test` lê o texto novo de `docs/SECURITY.md` (item do login por link) contra
`apps/api/app/(routes)/auth/sign-in/email-link/request/route.ts` e `auth-action-links.ts:47-50`, `:102-105`, e confere
que cada afirmação do parágrafo tem lastro no código (variável, resposta, log, regra de elegibilidade).

## 9. Critérios de aceite

1. Nenhum link relativo renderizado de `docs/features/` aponta para arquivo ou âncora inexistente (`deadlinks.mjs` sem
   `--fences`: `0` e `0`).
2. Os 8 casos dentro de bloco de código seguem como estavam.
3. Nos 21 artefatos tocados, a única diferença é o alvo do link (`git diff --word-diff` mostra só o que está entre
   parênteses).
4. `docs/SECURITY.md` cita o login por link e a regra de quem o recebe, e lista o `requireOwnAccountApi`; o comando de
   medição citado reproduz o 18.
5. `docs/SUBPROCESSORS.md` e `docs/ROPA.md` citam `entitlements` e o link de acesso; toda âncora de repositório da
   célula do Firestore aponta para o `super(db, ...)`.
6. Nenhuma frase de `README.md` ou `docs/PRE-PRODUCTION.md` diz que uma rota usa o `requirePlanApi`.
7. `write-tests/SKILL.md` descreve o ambiente e os aliases que os 14 configs têm.
8. O passo 8 do `spec-audit` dá o alvo a partir de `docs/features/<slug>/<etapa>/`.
9. O diff não toca código, teste, tradução nem configuração.
10. `docs/PRE-PRODUCTION.md` mantém o número de linhas (a frase de `:661` cabe no mesmo parágrafo de cinco linhas), para
    não deslocar as âncoras citadas depois dela.

## 10. Blueprint (Etapa 2)

As edições abaixo são o texto exato. Onde a linha é longa, só o trecho que muda aparece. O `/develop` aplica com `Edit`
(nunca `sed` em massa nos artefatos, para não tocar rótulo).

### 10.1 `docs/SECURITY.md`

Os números de linha abaixo são os de antes da tarefa. O D2 acrescenta uma linha depois da `:11`, então aplique de baixo
para cima (D5, D4, D3, D2, D1) ou some 1 às âncoras de D3 a D5.

**D1, linha 7** (trecho):

```diff
-o usuário faz sign-in (e-mail/senha ou Google) e obtém um **ID token**,
+o usuário faz sign-in (e-mail/senha, Google ou link de acesso por e-mail) e obtém um **ID token**,
```

**D2, item novo depois da linha 11** (o do `POST /auth/sign-in`), antes de "Métodos de login":

```markdown
- **Login por link de acesso**: opcional. Liga com `EMAIL_LINK_SIGN_IN_ENABLED="true"` (só `"true"`, sem diferenciar maiúsculas), Resend configurada e `NEXT_PUBLIC_APP_URL` definida (`apps/api/(shared)/lib/email-link-sign-in.ts`, `canSendAuthActionLink`). Só a `apps/app` oferece a opção; a landing não. `GET /auth/sign-in/email-link` diz à tela se a opção aparece. `POST /auth/sign-in/email-link/request` responde `{ requested: true }` para qualquer endereço válido e só depois da resposta (`after`) procura a conta, gera o link no Firebase e manda o e-mail, para que nem o corpo nem o tempo da resposta digam se a conta existe. O link só sai para conta com senha e e-mail confirmado (`canSignInByLink`, `apps/api/(shared)/lib/auth-action-links.ts`): concluir o login por link apaga a senha de uma conta cujo e-mail nunca foi confirmado e acrescenta um provedor de senha sem senha a uma conta só Google. A recusa vai ao log como `[auth-action-link] refused` com `kind=sign-in` e `code=not-eligible`, sem o endereço. Com a variável desligada o pedido responde `404 AUTH_EMAIL_LINK_DISABLED`; sem Resend ou sem `NEXT_PUBLIC_APP_URL`, `503 EMAIL_NOT_CONFIGURED`. O navegador conclui o login (`signInWithEmailLinkCode`, `packages/auth/client.ts`), e o pedido está na lista estrita de rate limit. Operação em `docs/PRE-PRODUCTION.md`, item 15.
```

**D3, linhas 18-19** (parágrafo de abertura da seção de guards, `:16-19`):

```diff
-(medido em 2026-10-28 com `find "apps/api/app/(routes)" -name route.ts` e
-`grep -LE "require(CommonPanel|Admin|Plan|Organization)Api"`):
+(medido em <data do /develop> com `find "apps/api/app/(routes)" -name route.ts` e
+`grep -LE "require(CommonPanel|OwnAccount|Admin|Plan|Organization)Api"`):
```

**D4, linha 33** ("passam por um dos quatro guards"):

```diff
-por um dos quatro guards:
+por um dos cinco guards:
```

**D5, bullet novo** logo depois do bullet do `requireCommonPanelApi` (linha 35):

```markdown
- `requireOwnAccountApi` — para a conta da própria pessoa (`apps/api/app/(guards)/common-panel.ts`): aceita o sujeito comum, como o `requireCommonPanelApi`, ou o próprio admin sem personificação. Usado por `GET`/`PUT /account`, `POST /account/password`, `POST /account/password/set` e pelo upload pessoal de `POST /files`. Detalhe em `docs/AUTH-PANEL.md`, "Conta da própria pessoa".
```

O bullet do `requirePlanApi` (linha 37) já diz "Nenhuma rota usa hoje" e fica.

### 10.2 `docs/SUBPROCESSORS.md`

O documento ancora tudo por `arquivo:linha`; a tarefa segue esse padrão e só corrige os números.

**D6, linha 33 (Cloud Firestore)**, coluna "Dado de usuário que sai":

```diff
-perfil (`user`: telefone, avatar, preferências, onboarding, `lastAccessAt`, `stripeCustomerId`, assinatura)
+perfil (`user`: telefone, avatar, preferências, onboarding, `lastAccessAt`, `stripeCustomerId`, assinatura, recursos liberados pelo plano em `entitlements`)
```

**D7, mesma linha**, coluna "Onde no código" (5 números):

```diff
-user.repository.ts:42
+user.repository.ts:48
-audit-event.repository.ts:76
+audit-event.repository.ts:92
-organization-member.repository.ts:19
+organization-member.repository.ts:49
-organization-invitation.repository.ts:106
+organization-invitation.repository.ts:97
-notification.repository.ts:34
+notification.repository.ts:37
```

**D8, linha 32 (Firebase Authentication)**, coluna "Finalidade":

```diff
-criar conta, autenticar, emitir o cookie de sessão, redefinir senha, trocar e-mail
+criar conta, autenticar, emitir o cookie de sessão, gerar o link de acesso por e-mail, redefinir senha, trocar e-mail
```

**D9, linha 36 (Resend)**, coluna "Dado de usuário que sai" e "Onde no código":

```diff
-corpo dos e-mails de verificação, redefinição de senha e troca de e-mail;
+corpo dos e-mails de verificação, redefinição de senha, troca de e-mail e link de acesso;
...
-`apps/api/app/(routes)/auth/email-verification/send/route.ts:62`,
+`apps/api/app/(routes)/auth/email-verification/send/route.ts:62`, `apps/api/app/(routes)/auth/sign-in/email-link/request/route.ts:33`,
...
-`apps/api/(shared)/lib/organization-invitation.ts:131`
+`apps/api/(shared)/lib/organization-invitation.ts:136`
```

### 10.3 `docs/ROPA.md`

O documento mistura caminho puro e `arquivo:linha` na linha "Observações" (`:57` e `:69` têm os dois). Para os campos do
perfil a tarefa usa o nome do campo, que não se desloca quando o tipo ganha comentário.

**D10, linha 69:**

```diff
-`packages/sdk/src/types/user/user.ts:54-59`,
+`packages/sdk/src/types/user/user.ts` (`lastAccessAt`),
```

**D11, linha 83:**

```diff
-`packages/sdk/src/types/user/user.ts:62-65`.
+`packages/sdk/src/types/user/user.ts` (`stripeCustomerId`, `subscription`, `entitlements`).
```

**D12, linha 78 (registro 3, "Dados pessoais"):**

```diff
-Outros: id de cliente na Stripe, estado da assinatura, faturas pagas
+Outros: id de cliente na Stripe, estado da assinatura, recursos liberados pelo plano (`entitlements`), faturas pagas
```

**D13, linha 79 (registro 3, "Compartilhamento"):**

```diff
-Google (Cloud Firestore) para `stripeCustomerId`, assinatura, `paidInvoice`,
+Google (Cloud Firestore) para `stripeCustomerId`, assinatura, `entitlements`, `paidInvoice`,
```

**D14, registro 4 (e-mail transacional), linhas 92, 94, 96 e 97:**

```diff
-| Dados pessoais | E-mail. Outros: idioma do e-mail e link de ação (verificação, redefinição de senha, troca de e-mail). |
+| Dados pessoais | E-mail. Outros: idioma do e-mail e link de ação (verificação, redefinição de senha, troca de e-mail, link de acesso). |
-Com `ARCJET_KEY`, o pedido de redefinição e o reenvio de verificação têm limite de requisições
+Com `ARCJET_KEY`, o pedido de redefinição, o reenvio de verificação e o pedido de link de acesso têm limite de requisições
-Finalidade: verificar endereço, recuperar acesso, confirmar troca de e-mail.
+Finalidade: verificar endereço, recuperar acesso, confirmar troca de e-mail, entrar sem senha.
-`apps/api/app/(routes)/account/email/route.ts`. Transferência:
+`apps/api/app/(routes)/account/email/route.ts`, `apps/api/app/(routes)/auth/sign-in/email-link/request/route.ts`. Transferência:
```

Cada linha de tabela continua uma linha só; o número de linhas do arquivo não muda.

### 10.4 `docs/PRE-PRODUCTION.md`

**D15, linha 661**, mantendo o parágrafo `:660-664` em cinco linhas (a última, `:664`, tem 30 caracteres e absorve o
acréscimo depois do reflow):

```diff
-nenhum perfil recebe a lista de recursos. O gate por status (`requirePlanApi` com `{}`) funciona; o gate por
+nenhum perfil recebe a lista de recursos. O gate por status (requisito `{}` no `requirePlanApi` ou no `plan` do
+`requireOrganizationApi`, que nenhuma rota do core usa) funciona; o gate por
```

(reflua as linhas seguintes do parágrafo até `:664` para voltar a cinco linhas; `wc -l docs/PRE-PRODUCTION.md` igual
antes e depois.)

### 10.5 `README.md`

**D16, linhas 149-150:**

```diff
-As rotas de negócio passam por guard de autorização (`requireCommonPanelApi`, `requireOrganizationApi`,
-`requirePlanApi`, `requireAdminApi`); as públicas, cada uma com o motivo, estão em
+As rotas de negócio passam por guard de autorização (`requireCommonPanelApi`, `requireOwnAccountApi`,
+`requireOrganizationApi`, `requireAdminApi`; o `requirePlanApi` fica pronto para o fork); as públicas, cada uma com o motivo, estão em
```

### 10.6 `.claude/skills/write-tests/SKILL.md`

**D17, linha 3** (fim do `description`):

```diff
-Roda com Vitest (jsdom) + @testing-library/react.
+Roda com Vitest (`node` na maioria dos workspaces, `jsdom` nos de componente) + @testing-library/react.
```

**D18, linha 8:**

```diff
-Cada app/pacote testável tem `vitest.config.mts` (environment `jsdom`, aliases `@` e `@repo`) e script `test: vitest run`.
+Cada app/pacote testável tem `vitest.config.mts` e script `test` (`NODE_ENV=test vitest run`). O environment padrão é `node`; só `apps/app` e `packages/design-system` usam `jsdom`. Teste de componente num workspace `node` declara `// @vitest-environment jsdom` na primeira linha, como os de `apps/web/__tests__/`. Os aliases `@` e `@repo` existem em `apps/api`, `apps/app` e `apps/web`; `packages/design-system` e `packages/sdk` têm só `@repo`.
```

### 10.7 `.claude/skills/spec-audit/SKILL.md`

**D19, passo 8, depois da frase "O alvo novo é ... a partir do `specs/BACKLOG.md`"** (linha 156-157), uma frase:

```markdown
   De dentro de `docs/features/<slug>/<etapa>/` (o `analyze/plan.md` e o `review/review.md` citam a spec no cabeçalho), o alvo novo é `](../spec.md)`; de uma fatia sem `spec.md` próprio, `](../../<slug-da-fatia-1>/spec.md)`. Os artefatos antigos citam a spec como `specs/<id>.md`, sem `features/`: inclua `specs/<id>.md` no `grep`.
```

E o `grep` do bloco de `:152-154`:

```diff
-   grep -rn "](<id>.md)\|features/<id>.md" specs/ docs/
+   grep -rn "](<id>.md)\|features/<id>.md\|specs/<id>.md" specs/ docs/
```

### 10.8 Artefatos de `docs/features/`

**D20 a D40:** as 21 trocas da §2.2, uma por linha, só o alvo. Exemplo:

```diff
-- **Spec:** [`specs/features/admin-own-account.md`](../../../../specs/features/admin-own-account.md) (`approved`, ...
+- **Spec:** [`specs/features/admin-own-account.md`](../spec.md) (`approved`, ...
```

### 10.9 Ordem de implementação e commits sugeridos

Sem SDK, API, app ou i18n. Ordem por assunto, um commit por bloco (o `revisor-codigo` decide branch e escopo):

1. `docs: describe email link sign-in and the own-account guard`: `docs/SECURITY.md`, `README.md`,
   `docs/PRE-PRODUCTION.md` (D1-D5, D15, D16).
2. `docs: refresh compliance inventory and anchors`: `docs/SUBPROCESSORS.md`, `docs/ROPA.md` (D6-D14).
3. `docs(claude): match write-tests and spec-audit to the repository`: as duas skills (D17-D19).
4. `docs(features): fix dead links in feature artifacts`: os 20 arquivos da §2.2 (D20-D40).
5. `docs(features): docs-truth-sweep`: esta pasta, por último.

Varra o diff por segredo antes do commit 5 (regra de `.claude/rules/git-commits.md`): nada aqui deve ter credencial nem
e-mail real.

### 10.10 Env

Nenhuma variável nova.

## Perguntas em aberto (decididas por padrão)

1. **No link de artefato histórico, trocar só o alvo ou também o rótulo?**
   Opções: (a) só o alvo; (b) alvo e rótulo (`specs/<id>.md` vira `spec.md`).
   Adotada: **(a)**. É o que o `spec-audit` já faz ("trocar o alvo dos links", `SKILL.md:183`) e o pedido diz para não
   reescrever artefato além do link. O rótulo registra onde a spec morava na época.

2. **Os 8 "links" dentro de bloco de código contam?**
   Opções: (a) não contam e ficam; (b) reescrever para o caminho relativo a `analyze/`.
   Adotada: **(a)**. Não são renderizados, e o texto é um trecho a colar noutro arquivo, onde o caminho está certo
   (`docs/ROPA.md:8` usa o mesmo `../specs/...`). Reescrever deixaria o trecho errado no destino. O número do `AUDIT.md`
   (28) passa a ser lido como "20 renderizados + 8 em bloco de código".

3. **Âncora por número de linha ou por nome de símbolo?**
   Opções: (a) seguir o padrão de cada documento; (b) trocar tudo por símbolo.
   Adotada: **(a)**. O `SUBPROCESSORS.md` ancora tudo por `arquivo:linha` e continua assim, com os números corrigidos. O
   `ROPA.md` já mistura caminho puro e linha na mesma célula, então as duas âncoras de `user.ts` viram nome de campo,
   que não se desloca quando o tipo ganha comentário (foi o que deslocou as duas).

4. **Versionar o contador de links (`scripts/check-doc-links.mjs`) e pôr no CI?**
   Opções: (a) não, o script vive no plano e o `/test` o copia para o scratchpad; (b) versionar sem CI; (c) versionar e
   rodar no job `verify`.
   Adotada: **(a)**, pelo menor raio de impacto e porque ferramenta nova pede decisão sua. Recomendo (b) ou (c) como
   tarefa direta à parte: os links mortos reaparecem a cada spec arquivada, e a correção do passo 8 do `spec-audit`
   (D19) só reduz a chance.

5. **Atualizar as linhas da seção "Contradições" do `specs/reference/AUDIT.md`?**
   Opções: (a) não, o `/spec --sync` remede depois do merge; (b) marcar as linhas como ✅ nesta tarefa.
   Adotada: **(a)**. O arquivo tem mudança não commitada de outra tarefa desta rodada, e reescrever a seção é papel da
   auditoria. Até o próximo `--sync`, o `AUDIT.md` segue dizendo ❌ para o que esta tarefa fechou.

6. **Corte maior que a fila?** A fila listou 6 alvos; o plano soma o resto do login por link no `ROPA.md` e no
   `SUBPROCESSORS.md`, 5 âncoras vizinhas na mesma célula, o `requireOwnAccountApi` no `SECURITY.md` e no `README.md`,
   e a causa dos links mortos no `spec-audit`.
   Opções: (a) incluir; (b) ficar só na lista da fila.
   Adotada: **(a)**. São a mesma omissão (o login por link entrou sem atualizar os documentos de conformidade) ou a
   mesma linha que a tarefa já edita, todas medidas acima, e a `cycle-policy` §3 manda corrigir na raiz em vez de
   consertar o sintoma pela vigésima vez.
