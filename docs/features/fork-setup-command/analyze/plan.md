# Plano: preparar o fork com um comando

> Spec de origem: [`specs/features/fork-setup-command.md`](../../../../specs/features/fork-setup-command.md), que vai para
> `docs/features/fork-setup-command/spec.md` no `/spec --close`. O problema, a evidência e o corte de MVP vêm de lá.
>
> Rodada sem perguntas (modo board, dentro de um ciclo). As decisões estão em
> ["Decisões tomadas sem perguntar"](#decisões-tomadas-sem-perguntar). Linhas conferidas em `2f6e8885`.
> O que foi medido está marcado como medido; o que não foi está em ["Suposições"](#suposições-não-verificadas).

## 1. Contexto da tarefa

### 1.1 Resumo

`pnpm fork:setup` lê `docs/product/kickoff.json` e prepara o repositório do produto: nome do pacote raiz, projeto padrão do
`.firebaserc`, README no modelo da casa e os três `.env` de desenvolvimento. Mostra a lista de mudanças, pede
confirmação e só então grava. O que o kickoff não responde ou o que depende de console sai numa lista de pendências.

```bash
pnpm fork:setup                                  # mostra a lista e pergunta
pnpm fork:setup --firebase-project <id>          # também troca o .firebaserc
pnpm fork:setup --clear-core-specs               # também remove as specs herdadas do core
pnpm fork:setup --yes                            # grava sem perguntar (sem terminal interativo, é obrigatório)
```

O script usa só módulos nativos do Node, porque roda antes do `pnpm install`. Na mesma entrega, o core perde o
`tsup.config.ts`, o `tsup`, o `@clack/prompts` e o `commander`, e o `engines.node` passa a acompanhar o `.nvmrc`.

### 1.2 Corte de MVP, item a item

| # | Item da spec | Onde este plano resolve |
|---|--------------|-------------------------|
| 1 | Lista antes de gravar, com confirmação | §3.1, §10.5 |
| 2 | Nome do pacote e `.firebaserc`; `version` intocado | §3.4 |
| 3 | Id do Firebase informado por quem roda; sem ele, aplica o resto e avisa | §3.1, §3.4 |
| 4 | README pelo modelo, marcadores restantes listados, README trocado intocado | §3.5 |
| 5 | Três `.env` apontados para os emuladores, com os valores do arranjo | §3.3 |
| 6 | Recursos que ainda pedem credencial ou console | §3.6 |
| 7 | Nunca sobrescreve `.env` | §3.3, "`.env` existente" |
| 8 | Remoto do core conferido, com o comando para criar | §3.2 |
| 9 | Rodar de novo só aplica o que falta | §3.8 |
| 10 | Recusa no core | §3.2 |
| 11 | Opção que esvazia as specs herdadas | §3.7 |
| 12 | Core sem os resíduos genéricos | §3.9 |

### 1.3 Fora de escopo

Os cinco itens de "Fora do corte" da spec continuam fora. Também ficam de fora:

- diagnosticar ou completar um `.env` existente (é da proposta `environment-doctor`);
- propagar mudança posterior do `kickoff.json` para arquivos já gerados;
- remover `@auto-it/first-time-contributor` (`package.json:34`), que também parece resíduo: era do `.autorc`, já
  removido (`CHANGELOG.md:187`), e a busca não achou consumidor. A spec não o lista. Fica como achado para o backlog.

### 1.4 Apps e camadas impactados

| Camada | Impacto |
|--------|---------|
| `scripts/fork-setup/` | novo |
| Raiz | `package.json`, `pnpm-lock.yaml`, `turbo.json`; `tsup.config.ts` apagado |
| `apps/{api,app,web}/.env.example` | ganham `NEXT_PUBLIC_DEFAULT_LOCALE=""`; nenhum código muda |
| `docs/`, `README.md`, `CLAUDE.md`, `.claude/commands/kickoff.md` | roteiro do fork |
| `packages/*`, SDK, API, telas, i18n, Firestore | N/A |

Modo de produto: os dois. O comando escreve a escolha, não depende dela.

### 1.5 O que a spec diz e o código contradiz ou completa

| Ponto | O que o código mostra | O que o plano faz |
|-------|-----------------------|-------------------|
| README "com nome, frase e modo de uso preenchidos" | O modelo não tem marcador para o modo de uso. `docs/templates/README.template.md:173` ainda fixa o painel em `http://localhost:3000`, errado no `single` (`docs/FORKING.md:454-456`) | Acrescenta dois marcadores ao modelo (§3.5) |
| `NEXT_PUBLIC_DEFAULT_LOCALE` | `docs/FORKING.md:298` e `:640` dizem "app, web". A API também usa: `resolveLocale` cai em `getDefaultLocale()` (`packages/internationalization/utils.ts:21-38`), por exemplo em `apps/api/(shared)/lib/lifecycle-emails.ts:83` | Grava nos três e corrige as duas linhas |
| Valores locais do `single` em `docs/FORKING.md:446-452` | A lista omite `NEXT_PUBLIC_API_URL` na web. O exemplo a traz vazia (`apps/web/.env.example:49`), e sem ela a landing não fala com a API (`apps/web/shared/lib/client.ts:6-31`, `docs/SETUP.md:69`) | Grava `http://localhost:3002` na web, nos dois arranjos |
| O mesmo trecho manda usar `.env.local` | O seed só lê `.env` (`apps/api/package.json:17`), e `docs/FORKING.md:224-226` também usa `.env` | Usa `.env` nos três |
| "O campo `name` pode ser o sinal" do core | Core e clone novo têm o mesmo `name`; depois do comando o fork tem outro. O `name` não separa os dois casos em que a recusa importa | O sinal é a URL do `origin` (§3.2) |
| `kickoff.json` como segundo sinal | `pnpm kickoff` grava em `docs/product/` também no core (`scripts/kickoff/server.mjs:30-32`; `.claude/commands/kickoff.md:39-41` só recomenda desviar). Core com kickoff e clone com `origin` do core ficam idênticos | A presença do arquivo é requisito para rodar, não sinal de fork |

## 2. Dados

N/A para Firestore. A entrada é o `kickoff.json`.

- **Local:** `docs/product/kickoff.json` (`PRODUCT_DIR`, `scripts/kickoff/documents.mjs:93`). Não existe no core hoje e não
  é ignorado pelo Git.
- **Validação de hoje:** `normalizeKickoff` (`documents.mjs:899-937`) completa os padrões e migra as versões 1 e 2 em
  memória; `validateAgainstSchema` (`scripts/kickoff/validate.mjs:110`) devolve até 20 problemas com o caminho do campo.
  O servidor recusa gravar com problemas (`server.mjs:156-159`) e o `--render` sai com 1 (`server.mjs:327-343`).
- **Reuso:** as duas funções e o schema. O `loadKickoff` do servidor não serve, porque troca arquivo ausente por um
  kickoff vazio (`server.mjs:122-133`).

| Situação | Comportamento |
|----------|---------------|
| Arquivo ausente | Sai com 1: "Falta docs/product/kickoff.json. Rode pnpm kickoff e salve." Nada muda |
| JSON malformado, fora do schema, ou versão maior que 3 | Sai com 1, com os problemas no formato do `kickoff:render`. Nada muda |
| Versão 1 ou 2 | Aplica com a migração em memória; não regrava o `kickoff.json` |
| `product.name` vazio ou só com espaços | Sai com 1 e nomeia o campo. O nome vai para o pacote, o README e os três `.env`, e um `.env` criado sem ele não seria corrigido na execução seguinte |
| `product.name` sem nenhuma letra latina ou dígito (`slugify` devolve vazio) | Aplica o resto e avisa que o `name` do `package.json` fica para a pessoa |
| `product.tagline` ou `brand.logoUrl` vazio | Aplica e lista o campo em "Campos vazios no kickoff" |
| `appLayout.confirmed` igual a `false` | Aplica o valor e avisa que o modo ainda não foi validado no `/kickoff` |

## 3. Regras do comando

### 3.1 Linha de comando

`node:util.parseArgs` em modo estrito. Opção desconhecida ou argumento solto sai com 1 e mostra o uso. Um `--` inicial é
descartado: medido com pnpm 10, `pnpm fork:setup -- --yes` entrega `["--","--yes"]` ao script.

| Opção | Padrão | Regra |
|-------|--------|-------|
| `--firebase-project <id>` | ausente | `^[a-z][a-z0-9-]{4,28}[a-z0-9]$`; recusa o prefixo `demo-` e o id do core |
| `--clear-core-specs` | desligada | §3.7 |
| `--yes` | desligada | grava sem perguntar |

| Contexto | O que acontece | Saída |
|----------|----------------|-------|
| Nada a mudar | "Nada a mudar." e as pendências | 0 |
| Terminal interativo | Lista, pergunta `Aplicar? [s/N]`; aceita `s`, `sim`, `y`, `yes` | 0, também na recusa da pessoa |
| Sem TTY e sem `--yes` | Lista, avisa que nada foi gravado e mostra o comando com `--yes` | 1 |
| Com `--yes` | Lista e grava | 0 |
| Core, kickoff inválido, opção inválida | Mensagem de erro, antes de montar a lista | 1 |

Interativo quer dizer `process.stdin.isTTY && process.stdout.isTTY`.

### 3.2 Core, clone novo e fork

**Recusa: o `origin` aponta para o core.** Basta uma das URLs do `origin`, de fetch ou de push. É a primeira conferência,
antes de ler o kickoff. O `name` e o `kickoff.json` não entram na conta.

O endereço do core é uma constante, `guilhermebittelbrunn/next-boilerplate`. Nenhum doc o traz hoje:
`docs/FORKING.md:122` usa `<url-do-boilerplate>`. O `/spec --close` continua usando o `name`
(`.claude/skills/spec-audit/SKILL.md:220`), e o comando não muda essa regra: o core segue `next-forge`, e o fork
preparado passa a ter outro nome, como a regra espera.

A comparação extrai `dono/repositório` de URL (`https`, `ssh`, `git`) ou do formato `usuario@host:caminho`, tira `.git` e a
barra final e ignora maiúsculas. O host não conta, para cobrir alias de SSH (`git@github.com-work:...`). Caminho local e
`file://` nunca são o core: `/Users/guilhermebittelbrunn/next-boilerplate` termina com o mesmo par. O protótipo da
expressão acertou 13 de 13 URLs.

| Caso | `origin` | Resultado |
|------|----------|-----------|
| Core, sem `kickoff.json` | core | Recusa |
| Core, com `kickoff.json` | core | Recusa |
| Worktree do core | core, porque o worktree divide a configuração (medido neste) | Recusa |
| Clone novo, `origin` ainda no core, com ou sem kickoff | core | Recusa e mostra os dois comandos de `docs/FORKING.md:124-125`. Um `git push` ali iria para o core |
| Clone depois do `git remote rename origin upstream`, sem `origin` | nenhum | Roda |
| Fork com `origin` próprio, ainda com `name` do core | produto | Roda |
| Fork já preparado | produto | Roda; aplica só o que falta |
| Cópia sem `.git`, ou `git` ausente | nenhum | Roda; avisa que falta o remoto do core |
| Clone de um caminho local (o do `/test`) | caminho | Roda |
| Fork no GitHub feito para contribuir com o core | outro dono | Só roda se houver `kickoff.json` |

```
Este repositório é o core: o origin aponta para guilhermebittelbrunn/next-boilerplate. Nada foi alterado.
Se é um clone novo para um produto, aponte o origin para o repositório dele e rode de novo:
  git remote rename origin upstream
  git remote add origin <url-do-repositorio-do-produto>
```

**Remoto do core.** Se nenhum remoto, com qualquer nome, aponta para o core, a pendência mostra
`git remote add upstream https://github.com/guilhermebittelbrunn/next-boilerplate.git`. Com o nome `upstream` ocupado, o
comando sugerido usa `core`. O script não cria o remoto.

⚠️ As mensagens nunca imprimem a URL lida do Git. Ela pode trazer token (`https://<token>@github.com/...`).

### 3.3 `kickoff.json` para os três `.env`

Cada arquivo nasce do `.env.example` do app, com os comentários. O script troca o valor da linha `CHAVE=`; se a chave não
existe no exemplo, acrescenta no fim.

**Valores que vêm do kickoff**

| Campo | Variável | api | app | web | Transformação |
|-------|----------|:---:|:---:|:---:|---------------|
| `product.name` | `NEXT_PUBLIC_APP_NAME` | x | x | x | espaços colapsados |
| `brand.logoUrl` | `NEXT_PUBLIC_APP_LOGO_URL` | x | x | x | cópia; valor inválido já cai no ícone genérico (`packages/next-config/brand.ts:30-46`) |
| `product.mode` | `NEXT_PUBLIC_PRODUCT_MODE` | x | x | x | cópia |
| `appLayout.value` | `NEXT_PUBLIC_APP_LAYOUT` | x | x | x | cópia |
| `product.defaultLocale` | `NEXT_PUBLIC_DEFAULT_LOCALE` | x | x | x | cópia |
| `features.organizations` | `NEXT_PUBLIC_ORGANIZATION_MEMBERS_ENABLED` | x | x | | `true` vira `"true"`; senão fica vazio |
| `features.magicLink` | `EMAIL_LINK_SIGN_IN_ENABLED` | x | | | `true` vira `"true"`; senão fica vazio |
| `features.onboarding` | `ONBOARDING_ENABLED` | | x | | `false` vira `"false"`; senão fica vazio |

Leitura confirmada em `packages/next-config/keys.ts:22-54`, `apps/api/env.ts:30` e `:78`, `apps/app/env.ts:12` e `:36`.

**Valores do arranjo**

| App | Variável | `split` | `single` |
|-----|----------|---------|----------|
| api | `NEXT_PUBLIC_APP_URL` | `http://localhost:3000` (exemplo, `:128`) | `http://localhost:3001` |
| api | `NEXT_PUBLIC_WEB_URL`, `CORS_ORIGIN` | exemplo (`:129`, `:47`) | exemplo; o `3001` já está nas duas |
| app | `NEXT_PUBLIC_APP_URL` | `http://localhost:3000` (exemplo, `:71`) | `http://localhost:3001` |
| app | `NEXT_PUBLIC_WEB_URL`, `NEXT_PUBLIC_API_URL` | exemplo (`:72`, `:70`) | exemplo |
| web | `NEXT_PUBLIC_API_URL` | `http://localhost:3002` | `http://localhost:3002` |
| web | `APP_ZONE_URL` | vazio | `http://localhost:3000` |
| web | `NEXT_PUBLIC_APP_URL`, `NEXT_PUBLIC_WEB_URL` | vazios, como no exemplo | vazios |

No `split`, a `NEXT_PUBLIC_APP_URL` da web continua vazia porque, preenchida, os botões da landing saem para o painel em
vez de abrir o cadastro da própria landing (`apps/e2e/support/stackEnv.ts:85-87`).

**Emuladores: já certos no exemplo, o script não os toca**

| Variável | Valor | Confere com |
|----------|-------|-------------|
| `FIRESTORE_EMULATOR_HOST` (api) | `127.0.0.1:8080` | `firebase.json` |
| `FIREBASE_AUTH_EMULATOR_HOST` (três), `NEXT_PUBLIC_FIREBASE_AUTH_EMULATOR_HOST` (app, web) | `127.0.0.1:9099` | `firebase.json` |
| `FIREBASE_STORAGE_EMULATOR_HOST` (api), `NEXT_PUBLIC_FIREBASE_STORAGE_EMULATOR_HOST` (app) | `127.0.0.1:9199` | `firebase.json` |
| `NEXT_PUBLIC_FIREBASE_PROJECT_ID` (três) | `demo-next-boilerplate` | `package.json:16`; `apps/api/scripts/emulator-tests.mjs:18`; `apps/e2e/support/stackEnv.ts:18` |

O id real do Firebase nunca entra num `.env`: o seed recusa projeto sem o prefixo `demo-`
(`apps/api/scripts/emulatorTarget.mjs:37`), e `firebase.json` liga o `singleProjectMode`.

**Escrita do valor.** Entre aspas duplas; com aspas duplas no texto, aspas simples; com as duas, crase. `$` vira `\$`,
porque o Next expande variável: medido com `@next/env`, `"Cash$App"` chega como `Cash` e `"Cash\$App"` como `Cash$App`.
Quebra de linha vira espaço.

**`.env` existente.** Os `.env` são ignorados pelo Git (`.gitignore:146`, `:150`). O app é pulado e listado como mantido
se já tem `.env`, `.env.local`, `.env.development` ou `.env.development.local`, a mesma lista de
`apps/e2e/support/stackEnv.ts:20-25`. Um `.env` novo ao lado de um `.env.local` que aponta para projeto real misturaria os
hosts do emulador com ele. A gravação usa a flag `wx`, que falha se o arquivo aparecer depois da lista.

### 3.4 `package.json` e `.firebaserc`

- **`name`:** troca só quando é `next-forge`, por `slugify(product.name)` (`documents.mjs:283`). Substituição de texto na
  linha `"name": "next-forge"`, para não reformatar o arquivo. Nome já trocado pelo fork não é tocado. O
  `pnpm-lock.yaml` não guarda o nome da raiz.
- **`.firebaserc`:** com a opção, `projects.default` recebe o id, inclusive quando o fork já tinha outro, porque a pessoa
  acabou de informar o valor. As outras chaves ficam. Sem a opção, e com o id do core no arquivo, a pendência mostra o
  comando com `--firebase-project`.

Quem usa o id do core (`next-boilerplate-576d0`): `.firebaserc:3`, dois testes da API que o usam como exemplo de projeto
real (`emulatorTarget.test.ts:102`, `storageEmulatorIsolation.test.ts:78`) e o `docs/PRE-PRODUCTION.md` (`:21`, `:251`,
`:277`, `:1636`). Nenhum código lê o `.firebaserc`; só a CLI do Firebase. `emulators`, seed, `test:emulator` e E2E passam
`demo-next-boilerplate` de forma explícita, então a troca não os afeta.

### 3.5 README

**Detecção.** O README é o do core quando o primeiro título de nível 1 é `next-boilerplate`, com ou sem emoji na frente
(`README.md:3`). O título não mudou nas nove versões mais recentes do arquivo; antes foi "Boilerplate MVP" e "next-forge",
em versões que não têm este script. O core atualiza o resto do README sem quebrar a detecção, e um teste que só roda no
core falha se alguém trocar o título (§7). Um README com o título do core e mudança não commitada
(`git status --porcelain -- README.md`) é mantido e listado. O que já está commitado volta pelo Git.

**Marcadores com resposta**

| Marcador | Origem |
|----------|--------|
| `{{NOME_DO_PRODUTO}}` | `product.name` |
| `{{Uma frase: o que o produto faz e para quem.}}` | `product.tagline`; vazio, o marcador fica |
| `{{MODO_DE_USO}}` (novo) | `APP_LAYOUTS[valor].label` e a variável |
| `{{URL_LOCAL_DO_PAINEL}}` (novo) | `http://localhost:3000` ou `http://localhost:3001/<defaultLocale>/dashboard` |

**Marcadores que sobram** (o comando lista os únicos, sem contar comentários HTML): emoji, descrição longa, URLs do site,
do painel e do CI, texto do GIF, funcionalidades, rotas, papéis na estrutura, pacotes e camada do produto, ambientes com
`{{project-id}}`, entrega, exemplos de commit, documento próprio e licença. O `{{ASSIM}}` do comentário inicial não conta.
O comentário fica no arquivo, porque ele mesmo manda apagar só no fim (`README.template.md:16`).

**Links.** O modelo já é escrito para a raiz. Os 13 alvos relativos sem marcador existem hoje. Os quatro de
`docs/delivery/reports/{{AAAA-MM-DD}}/` só passam a existir no `/deliver`. O GIF e o vídeo ainda mostram o core até a parte
4 da entrega (`docs/FORKING.md:201-202`); isso entra nas pendências.

### 3.6 Recursos: variável ou pendência

| Recurso (`CORE_FEATURES`, `documents.mjs:95-144`) | Pela variável | Pendência quando ligado |
|---------------------------------------------------|---------------|-------------------------|
| `onboarding` | `ONBOARDING_ENABLED` | nenhuma |
| `organizations` | `NEXT_PUBLIC_ORGANIZATION_MEMBERS_ENABLED` | convites pedem Resend |
| `magicLink` | `EMAIL_LINK_SIGN_IN_ENABLED` | Resend e "Link de e-mail" no console; sem Resend a opção não aparece no login (`docs/SETUP.md:127-129`) |
| `payments` | não | `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET`, catálogo. Com `product.mode` igual a `simple`, avisa a contradição |
| `notifications` | não | índices de `notification` e TTL em `expiresAt` |
| `uploads` | não (funciona no emulador) | bucket do Firebase Storage |
| `emails` | não | `RESEND_TOKEN`, `RESEND_FROM` |
| `analytics` | não | `NEXT_PUBLIC_GA_MEASUREMENT_ID` |

Sempre listado: `NEXT_PUBLIC_APP_SUPPORT_EMAIL`, sem o qual o formulário de contato fica indisponível e que o kickoff não
pergunta. Cada pendência aponta a seção do `docs/FORKING.md`.

### 3.7 Specs herdadas

O `/kickoff` não marca as specs que cria: elas saem com o frontmatter de `specs/reference/TEMPLATE.md` e status `proposed`
(`.claude/commands/kickoff.md:216-242`), igual às do core. O frontmatter não separa as duas, e uma lista fixa de ids
envelheceria a cada spec nova.

**Regra:** uma spec é herdada quando o conteúdo atual (`git hash-object`) é idêntico a alguma versão do mesmo caminho no
histórico do remoto do core. Qualquer diferença preserva o arquivo.

```bash
git log --remotes=<remoto-do-core> -m --raw --no-abbrev --no-renames --format= -- specs/features
```

| Situação | Resultado |
|----------|-----------|
| Spec do core intocada, inclusive a que o core já arquivou | Listada para remover |
| Spec do core editada ou aprovada no fork | Preservada, listada como mantida |
| Spec do produto, commitada ou não | Preservada |
| Spec do produto com o mesmo id de uma do core | Preservada, porque o conteúdo difere |
| Fork criado por template, sem histórico comum | Funciona depois do `git fetch <remoto>`, porque compara com o remoto |
| Sem remoto do core, ou remoto nunca buscado | Remove nada; mostra o comando que falta |

Medido num clone temporário com o remoto do core: uma spec do core editada e uma nova ficaram fora da lista, as outras
cinco entraram, em 0,08 s. Sem referência nenhuma do remoto, o `git log --remotes=` devolve vazio, e não o histórico do
próprio fork, o que seria perigoso aqui.

O comando só remove `specs/features/*.md`. O `specs/BACKLOG.md` não é tocado, então os links das specs removidas quebram
até o `/kickoff` regravar o arquivo no Passo 4 (`kickoff.md:241-242`), que vem logo depois. A saída avisa isso e o
conflito possível na próxima atualização do core.

### 3.8 Atomicidade e repetição

1. Ler tudo, validar, calcular a lista completa com o conteúdo final de cada arquivo. Até aqui, só leitura.
2. Mostrar e confirmar.
3. Gravar: `.env`, `.firebaserc`, README, `package.json`, remoção de specs.

Falha de disco no meio do passo 3 não é desfeita. O erro nomeia o arquivo, e rodar de novo aplica o que ficou, porque cada
mudança é decidida pelo estado do arquivo. Na segunda execução: o `name` já não é `next-forge`, o título do README já não é
o do core, os `.env` existem, o id informado é igual ao atual.

Um segundo dev que clona o fork também usa o comando: `package.json` e README já estão prontos no Git, e ele só cria os
`.env`, já com o arranjo certo.

### 3.9 Resíduos do core

A busca em arquivos versionados, fora de `docs/features/` e do lockfile, achou só isto:

| Resíduo | Consumidores | Ação |
|---------|--------------|------|
| `tsup.config.ts` | nenhum; aponta para `scripts/index.ts`, que não existe | apagar |
| `tsup` (`package.json:41`) | só o `tsup.config.ts` | remover |
| `@clack/prompts` (`:52`), `commander` (`:53`) | nenhum import | remover o bloco `dependencies`, que fica vazio |
| `engines.node` (`:48`) | nenhum | `>=22.12.0` |

**Lockfile**, medido com `pnpm install --lockfile-only` numa cópia: 477 linhas saem e 8 entram. Saem `tsup`, `esbuild@0.25.2`
e dependências só dele. `@clack/prompts` e `commander` 14 continuam como transitivas do `ultracite`. O `.npmrc` iça tudo
(`public-hoist-pattern[]=*`), então um pacote usado sem ser declarado pode sumir da raiz: os gates e o `build` são a prova.

**`engines`:** medido com pnpm 10, versão de Node fora da faixa gera aviso, não erro. O CI lê o `.nvmrc`
(`ci.yml:34`).

**Menções a atualizar:** `docs/FORKING.md:179-180`, `:841`, `:844` e `docs/SETUP.md:565`. Nenhum teste cita os resíduos. O
`specs/reference/AUDIT.md` é registro histórico e fica como está.

## 4 e 5. API, SDK e front-end

N/A. Nenhuma rota, tipo, tela, texto de UI ou código de erro novo.

## 6. Segurança

- Nenhum segredo é pedido, gerado ou impresso. URL de remoto nunca é ecoada (§3.2).
- `git` é chamado por `execFile`, sem shell. O id do Firebase passa pela expressão antes de qualquer uso.
- Os caminhos gravados são fixos. As remoções saem da listagem de `specs/features/`, nunca de texto do kickoff.
- Texto do kickoff entra no README e no `.env` por função de substituição, para `$&` no nome não virar padrão.

## 7. Testes

`node --test`, como em `scripts/kickoff/__tests__/`. Um teste de rota ou de tela não se aplica.

| Arquivo | O que cobre |
|---------|-------------|
| `__tests__/plan.test.mjs` | funções puras: tabela de URLs do §3.2; `.env` por app em `split` e `single`, com os `.env.example` reais; toda chave escrita existe no exemplo; `$`, aspas e quebra de linha; README; `package.json`; `.firebaserc`; pendências |
| `__tests__/cli.test.mjs` | o comando inteiro num repositório Git temporário: recusas sem alterar arquivo, sem TTY, `--yes`, segunda execução, `.env` mantido byte a byte, specs herdadas com um remoto local |

O `cli.test.mjs` copia `scripts/`, os exemplos e o modelo para um diretório temporário. Precisa de `git`, que é o objeto do
teste; não sobe serviço. Os comandos `git` do teste usam `GIT_CONFIG_GLOBAL=/dev/null` e limpam `GIT_DIR`.

Um teste confere as constantes contra o repositório real (`name`, `.firebaserc`, título do README). Ele é pulado quando o
`origin` não é o core, senão quebraria o CI de todo fork.

**Gate, hoje:** `kickoff:test` não roda no CI nem no `pnpm test`. `ci.yml:53` roda só o turbo, `turbo.json` não cita o
kickoff e `package.json:21` roda `test` e `test:emulator` dos workspaces, de que `scripts/` não faz parte. É a tarefa 26 do
`specs/BACKLOG.md:128`. Rodando à mão, deu 68 de 68 em 0,27 s.

**Gate, depois:** script `test:scripts` na raiz, com os testes de `scripts/*/__tests__/`, e a task `//#test:scripts` como
dependência de `test:emulator` no `turbo.json`. Medido com `turbo --dry`: a linha do CI e o `pnpm test` passam a incluir a
task sem mudar de texto, e `turbo build --filter=api` continua sem ela, então o deploy na Vercel não depende de `git` nem
de `scripts/`. A tarefa 26 fica atendida; quem a tira do backlog é o `/spec --close`.

## 8. O que o `/test` vai percorrer

Nada roda neste repositório nem no worktree. Tudo acontece num clone temporário:

```bash
W="$(mktemp -d)"; git clone --branch feat/fork-setup-command <este-worktree> "$W/fork"; cd "$W/fork"
CORE=https://github.com/guilhermebittelbrunn/next-boilerplate.git
git remote set-url origin "$CORE"                       # cenário da recusa
git remote rename origin upstream                       # clone preparado para o fork
git remote add origin https://github.com/example/produto.git
```

As referências `upstream/*` vêm do clone local, então não é preciso `fetch`. O `kickoff.json` de teste sai do exemplo do
schema, com `product.name`, `tagline` e `features` preenchidos. A comparação "nada mudou" usa `git status --porcelain
--ignored` e o hash dos `.env`, antes e depois.

**Com o produto de pé** (JDK 21; portas 3000 a 3003, 8080, 9099, 9199 e 4001 livres): `pnpm fork:setup --yes
--firebase-project acme-teste-123`, `pnpm install`, `pnpm emulators`, `pnpm seed`, `pnpm dev`. Entrar com
`user@example.com` e conferir o nome do produto na barra lateral e no título. Repetir com `appLayout.value` igual a
`single` num segundo clone: landing e painel em `localhost:3001`, com o nome no cabeçalho. O diff não tem UI nova, então
uma tela por arranjo basta; tema, mobile e os três idiomas ficam de fora.

**Verificar também:** `pnpm install --frozen-lockfile`, `pnpm turbo run lint typecheck test test:emulator` e o `build` da
`app` e da `web`, por causa da saída do `tsup`. A pergunta interativa precisa de um pseudo-terminal, por exemplo com
`script` ou `expect`.

## 9. Critérios de aceite

- [ ] **Recusa no core**
  Com `origin` no core, em `https`, em `ssh` e num worktree, o comando sai com 1 e nenhum arquivo muda, com e sem
  `kickoff.json` e também com `--yes`. A mensagem traz os dois comandos de `git remote` e não imprime credencial de uma URL
  com token.

- [ ] **Clone novo preparado**
  Com `origin` próprio e `kickoff.json` válido, `--yes` troca o `name`, cria os três `.env` e substitui o README. O
  `version` continua igual. Sem `origin`, o resultado é o mesmo.

- [ ] **Confirmação**
  No terminal, a lista aparece antes da pergunta; Enter ou `n` não altera nada. Sem TTY e sem `--yes`, a lista aparece, o
  comando sai com 1 e nada é gravado.

- [ ] **Kickoff ausente, inválido ou incompleto**
  Arquivo ausente, JSON quebrado, moeda fora da lista, versão 4 e nome vazio saem com 1, nomeiam o problema e não alteram
  nada. Frase vazia deixa o marcador no README, entra na lista de campos vazios e não impede o resto. Um arquivo da versão
  2 é aceito como `split` não validado e não é regravado.

- [ ] **Projeto Firebase**
  Com `--firebase-project`, o `.firebaserc` recebe o id e o do core some; os `.env` continuam em `demo-next-boilerplate`.
  Sem a opção, o resto é aplicado e a saída avisa que o arquivo ainda aponta para o core. `demo-x`, o id do core e
  `Projeto_1` são recusados.

- [ ] **Valores dos `.env`**
  Os valores batem com o §3.3 em `split` e em `single`. Um nome como `Joe's "Cash$App"` chega inteiro à tela.
  `NEXT_PUBLIC_DEFAULT_LOCALE` aparece nos três arquivos.

- [ ] **`.env` existente**
  Com um `.env` ou `.env.local` num dos apps, o arquivo sai idêntico, a saída diz que o app foi mantido, e os outros dois
  recebem o seu.

- [ ] **README**
  Os marcadores restantes são listados sem repetição e sem o `{{ASSIM}}` do comentário. README com outro título não é
  tocado. README do core com edição não commitada é mantido, e a saída diz por quê.

- [ ] **Recursos e pendências**
  Organizações, link por e-mail e onboarding saem como variável. Pagamentos, e-mails, upload, analytics e notificações
  saem como pendência só quando ligados. Nenhuma variável de credencial recebe valor.

- [ ] **Remoto do core**
  Um remoto do core com qualquer nome, em `ssh` ou `https`, é reconhecido. Sem ele, a saída mostra o `git remote add` e o
  comando não cria o remoto.

- [ ] **Specs herdadas**
  Sem a opção, `specs/` não muda. Com ela, só saem as specs idênticas a uma versão do core; a editada e a do produto
  ficam. Sem remoto do core, nenhuma é removida. O `specs/BACKLOG.md` não muda.

- [ ] **Segunda execução**
  Repetir o comando com as mesmas opções informa "Nada a mudar." e sai com 0, com a árvore idêntica. Depois de apagar um
  `.env`, só ele é recriado.

- [ ] **Painel com o nome do produto**
  A sequência do §8 abre o painel com o nome do produto, nos dois arranjos.

- [ ] **Core sem resíduos**
  `tsup.config.ts` não existe, a raiz não declara `tsup`, `@clack/prompts` nem `commander`, e `engines.node` é `>=22.12.0`.
  A instalação com lockfile congelado, os gates e o `build` passam.

- [ ] **Testes no gate**
  `pnpm turbo run lint typecheck test test:emulator` executa `//#test:scripts`, e o `turbo build` não.

## 10. Blueprint técnico

### 10.1 Arquivos

```
scripts/fork-setup/
├── core.mjs       identidade do core e leitura de remotos (puro)
├── plan.mjs       cálculo das mudanças e das pendências (puro)
├── cli.mjs        opções, leitura, git, confirmação e gravação
└── __tests__/
    ├── plan.test.mjs
    └── cli.test.mjs
```

### 10.2 `core.mjs`

```js
export const CORE_PACKAGE_NAME = "next-forge";
export const CORE_FIREBASE_PROJECT = "next-boilerplate-576d0";
export const CORE_REPOSITORY = "guilhermebittelbrunn/next-boilerplate";
export const CORE_REPOSITORY_URL = `https://github.com/${CORE_REPOSITORY}.git`;

const URL_REMOTE = /^(?:https?|ssh|git):\/\/[^/\s]+\/(.+)$/i;
const SCP_REMOTE = /^(?:[^/@\s]+@)?[^:/\s]{2,}:(?!\/)(.+)$/;

export const isCoreRemoteUrl = (url) => { /* dono/repositório, sem .git, sem barra, minúsculas */ };
/** Saída de `git remote -v` → [{ name, url }] */
export const parseRemotes = (stdout) => { /* ... */ };
export const isCoreCheckout = (remotes) =>
    remotes.some(({ name, url }) => name === "origin" && isCoreRemoteUrl(url));
export const findCoreRemote = (remotes) =>
    remotes.find(({ url }) => isCoreRemoteUrl(url))?.name ?? null;
```

### 10.3 `plan.mjs`

```js
/**
 * @typedef {{ path: string, action: "create" | "update" | "delete", summary: string, content?: string }} Change
 * @typedef {{ changes: Change[], kept: string[], pending: string[] }} Plan
 */
export const quoteEnvValue = (value) => {};
export const setEnvValue = (source, key, value) => {};       // troca a linha ou acrescenta no fim
export const envValuesFor = (app, kickoff) => {};            // { CHAVE: valor }, tabela do §3.3
export const buildEnvFile = (example, app, kickoff) => {};   // texto final do .env

export const isCoreReadme = (source) => {};
export const fillReadme = (template, kickoff) => {};         // { content, leftovers }

export const renamePackage = (source, productName) => {};    // texto novo, ou null se nada muda
export const setFirebaseProject = (source, projectId) => {}; // idem
export const firebaseProjectIssue = (id) => {};              // mensagem, ou null

export const pendingFeatures = (kickoff) => {};              // string[]
/** @param {Snapshot} snapshot @param {{ firebaseProject?: string }} options @returns {Plan} */
export const buildPlan = (snapshot, options) => {};
```

`Snapshot` é o que o `cli.mjs` leu: `kickoff`, `packageJson`, `firebaserc`, `readme`, `readmeDirty`, `readmeTemplate`,
`apps: { [app]: { example, existingFile } }`, `remotes`, `inheritedSpecs` e `ownSpecs` (nulos sem a opção). `plan.mjs`
importa `slugify` e `APP_LAYOUTS` de `../kickoff/documents.mjs`.

### 10.4 Saída esperada

```
Preparar o fork: Agendaí

Mudanças
  alterar  package.json          name: next-forge → agendai
  alterar  .firebaserc           projeto padrão: next-boilerplate-576d0 → agendai-prod
  alterar  README.md             modelo da casa, com nome, frase e modo de uso
  criar    apps/api/.env
  criar    apps/web/.env

Mantidos
  apps/app/.env                  já existe

Falta fazer
  README.md                      32 marcadores: {{EMOJI}}, {{URL_DO_CI}}, ...
  Pagamentos                     STRIPE_SECRET_KEY, STRIPE_WEBHOOK_SECRET e catálogo (docs/FORKING.md §7.2)
  Remoto do core                 git remote add upstream https://github.com/guilhermebittelbrunn/next-boilerplate.git

Aplicar? [s/N]
```

### 10.5 `cli.mjs`

```js
const repoRoot = path.resolve(import.meta.dirname, "..", "..");

export const readRemotes = async (root) => {};                    // [] sem git ou sem repositório
export const listInheritedSpecs = async (root, coreRemote) => {}; // { inherited, own } | null
export const loadKickoff = async (root) => {};                    // lança SetupError com as linhas do problema
export const readSnapshot = async (root, options) => {};
export const applyPlan = async (root, changes) => {};             // "create" usa a flag wx

const main = async () => {
    // 1. opções  2. recusa no core  3. kickoff  4. plano  5. mostrar  6. confirmar  7. gravar
};
if (realpathSync(process.argv[1]) === import.meta.filename) {
    await main();
}
```

O `realpathSync` é necessário. Medido: `node /var/folders/.../a.mjs` no macOS deixa `process.argv[1]` com o caminho do symlink e
`import.meta.filename` com o real. A comparação direta, como a do `server.mjs:345`, dá falso, e o comando sairia com 0
sem fazer nada. O `cli.test.mjs` roda em diretório temporário e cairia nesse caso; inclua um teste que chama o script pelo
caminho absoluto.

`SetupError` é a única classe de erro esperado: imprime a mensagem sem stack e define `process.exitCode = 1`, como o
`renderFromDisk` do kickoff.

### 10.6 Raiz

```diff
 // package.json
+    "fork:setup": "node scripts/fork-setup/cli.mjs",
     "kickoff:test": "node --test scripts/kickoff/__tests__/*.test.mjs",
+    "test:scripts": "node --test scripts/*/__tests__/*.test.mjs",
-    "tsup": "^8.5.0",
-    "node": ">=18"
+    "node": ">=22.12.0"
-  "dependencies": { "@clack/prompts": "^0.11.0", "commander": "^14.0.2" },

 // turbo.json
+    "//#test:scripts": { "cache": false, "outputs": [], "env": [] },
     "test:emulator": {
-      "dependsOn": ["test"],
+      "dependsOn": ["test", "//#test:scripts"],
```

O nome evita `setup`, que é comando do próprio pnpm. O script fica sem cache porque um dos testes depende do `origin`.

### 10.7 Documentos a atualizar

| Arquivo | Linhas | Mudança |
|---------|--------|---------|
| `docs/FORKING.md` | 31-34 | Checklist: o passo 1 cita `pnpm fork:setup` |
| | 76-81 | Depois do `/kickoff` validar o modo, rodar o comando |
| | 116-127 | Subseção nova "Preparar o fork": uso, opções, o que muda, recusa e segunda execução |
| | 172-186 | Tabela de resíduos fica com `license.md` e `.firebaserc`; o resto saiu do core |
| | 188-199 | O comando troca o README; `cp` vira o caminho manual |
| | 204-209 | `--clear-core-specs`, a regra de comparação e o aviso de conflito |
| | 220-236 | O comando cria os `.env`; `cp` fica para quem não tem `kickoff.json` |
| | 295-298, 640 | `NEXT_PUBLIC_DEFAULT_LOCALE` nos três apps |
| | 353-366 | Passo 9: `--firebase-project` como caminho para o `default` |
| | 446-452 | O comando já grava o `single`; a lista manual usa `.env` e ganha a `NEXT_PUBLIC_API_URL` da web |
| | 841, 842, 844, 846 | Mapa: sem `tsup.config.ts`; nome, README e `.firebaserc` pelo comando |
| `docs/SETUP.md` | 30, 168-173 | O comando como caminho do fork; valores do `single` |
| | 104 | Idioma nos três apps |
| | 190, 211-216 | O `verify` também roda os testes de `scripts/` |
| | 565 | Retirar a menção aos resíduos |
| `docs/templates/README.template.md` | 162-164 | `pnpm fork:setup` no lugar dos três `cp`, com a alternativa manual em comentário |
| | 173, 203-208 | `{{URL_LOCAL_DO_PAINEL}}` e a linha `**Modo de uso:** {{MODO_DE_USO}}` |
| `README.md` | 206, 326-337, 355 | Pasta nova, passo do comando no kickoff e linha em "Comandos". As linhas 253-255 (`cp`) ficam: no core o comando recusa |
| `CLAUDE.md` | 49, 54-59, 139-141 | Comando na lista, `test:scripts` no gate, passo do kickoff |
| `.claude/commands/kickoff.md` | 199-208 | Passo 3 sugere `pnpm fork:setup` e deixa na lista só o que o comando não cobre; o `/kickoff` continua sem gravar `.env` |
| | 252-260 | Passo 5 lembra do comando se o `name` ainda for `next-forge` |
| `apps/{api,app,web}/.env.example` | junto do `NEXT_PUBLIC_PRODUCT_MODE` | `NEXT_PUBLIC_DEFAULT_LOCALE=""` com comentário curto. Vazio já conta como ausente (`utils.ts:22-24`) |

Não mudam aqui: `specs/BACKLOG.md` e `CHANGELOG.md` são do `/spec --close`. Sugestão para o "O que o fork precisa fazer" do
changelog: na atualização, aceitar a remoção de `tsup`, `@clack/prompts` e `commander`, manter o `name` do fork e rodar
`pnpm install`.

### 10.8 Ordem de implementação

1. Resíduos: apagar o `tsup.config.ts`, editar `package.json`, `pnpm install`, conferir o diff do lockfile e os gates.
2. `NEXT_PUBLIC_DEFAULT_LOCALE` nos três `.env.example` e os marcadores no modelo do README.
3. `core.mjs` e `plan.mjs`, com `plan.test.mjs`.
4. `cli.mjs`, com `cli.test.mjs`, e o script `fork:setup`.
5. `test:scripts` e a dependência no `turbo.json`.
6. Documentos do §10.7.
7. `pnpm check` e `pnpm turbo run lint typecheck test test:emulator`.

### 10.9 Plano de commits

A branch já existe (`feat/fork-setup-command`). `scripts/` não é app nem pacote, então o escopo é omitido onde nada se
encaixa. Cada commit passa nos gates sozinho.

1. `chore: drop unused root CLI leftovers and align engines with .nvmrc` (`package.json`, lockfile, `tsup.config.ts`)
2. `docs(api): list the default locale in the env example`
3. `docs(app): list the default locale in the env example`
4. `docs(web): list the default locale in the env example`
5. `docs: add layout markers to the product README template`
6. `feat: compute the fork setup plan from kickoff.json` (`core.mjs`, `plan.mjs`, `plan.test.mjs`)
7. `feat: add the fork:setup command` (`cli.mjs`, `cli.test.mjs`, script no `package.json`)
8. `ci: run the scripts tests in the verify gate` (`package.json`, `turbo.json`)
9. `docs: route the fork guide through fork:setup` (`docs/FORKING.md`, `docs/SETUP.md`, `README.md`, `CLAUDE.md`)
10. `docs(claude): suggest fork:setup in the kickoff command`
11. `docs(specs): archive fork-setup-command` (no fechamento)
12. `docs(features): fork-setup-command`

O `package.json` aparece em três commits; monte-os na ordem de implementação para não precisar de `git add -p`.

### 10.10 Env e infraestrutura

Nenhuma variável nova e nenhum pré-requisito manual para entregar. As pendências que o comando lista são do fork.

## Suposições não verificadas

- A Vercel lê `engines.node` do `package.json` do Root Directory de cada projeto. Os três apps não declaram `engines`, então
  a mudança na raiz não deve alterar a versão usada no deploy.
- O `build` sem o `tsup` instalado não foi rodado; só o lockfile foi recalculado.
- A sequência completa com emuladores e `pnpm dev` não foi executada. É do `/test`.

## Decisões tomadas sem perguntar

| # | Decisão | Regra | Produto? | Alternativa descartada |
|---|---------|-------|:--------:|------------------------|
| 1 | O comando se chama `pnpm fork:setup` | `repo_pattern` (`kickoff:render`) | sim | `kickoff:apply`; `setup`, que colide com o pnpm |
| 2 | Opções `--firebase-project`, `--clear-core-specs` e `--yes` | `spec` | sim | Perguntar o id e as specs de forma interativa |
| 3 | A recusa usa só a URL do `origin`; clone com `origin` no core também é recusado, com os comandos para corrigir | `spec` (segundo sinal a cargo do plano) | sim | Aceitar quando houver `kickoff.json`, o que deixaria um core com kickoff de teste ser alterado |
| 4 | Nome do produto vazio interrompe; os outros campos vazios só são listados | `least_impact` | sim | Aplicar tudo com o nome em branco e fixar isso nos `.env` |
| 5 | Sem terminal e sem `--yes`, mostra a lista e sai com 1 | `least_impact` | não | Gravar direto |
| 6 | O modelo do README ganha `{{MODO_DE_USO}}` e `{{URL_LOCAL_DO_PAINEL}}` | `spec` | sim | Omitir o modo de uso, que a spec pede |
| 7 | README do core reconhecido pelo título, com trava para edição não commitada | `least_impact` | não | Comparar com o histórico do remoto, que pode não existir |
| 8 | Problema e proposta de valor não entram no README | `spec` (nome, frase e modo) | sim | Preencher "Uma ou duas linhas" com texto longo do kickoff |
| 9 | Grava `brand.logoUrl` nos `.env`, embora o corte não o cite | `repo_pattern` (Passo 3 do `/kickoff`) | sim | Deixar a pessoa transcrever o que já respondeu |
| 10 | `NEXT_PUBLIC_API_URL` preenchida na web | `least_impact` | não | Manter vazia e entregar uma landing sem cadastro |
| 11 | `.env.local` existente também conta como app configurado | `repo_pattern` (`stackEnv.ts`) | não | Olhar só o `.env` |
| 12 | Id do Firebase informado substitui até um id que não é o do core | `least_impact` | não | Ignorar a opção e deixar um erro de digitação sem correção |
| 13 | Spec herdada definida por conteúdo idêntico ao histórico do core | `spec` (preservar as do produto) | não | Lista de ids no script; `merge-base`, que falha com PR de atualização em squash |
| 14 | `specs/BACKLOG.md` fica intocado | `spec` (só `specs/features/`) | sim | Gravar um backlog vazio |
| 15 | O `/kickoff` sugere o comando e não o executa | `spec` | sim | Rodar com `--yes` depois de um "sim" |
| 16 | `tsup` sai junto; `@auto-it` fica e vira achado | `policy` (mudanças mínimas) | não | Limpar tudo que parece resíduo |
| 17 | `engines.node` em `>=22.12.0` | `repo_pattern` (formato atual, valor do `.nvmrc`) | não | `22.x`, que avisaria quem usa Node mais novo |
| 18 | Testes de `scripts/` entram no gate pelo `test:emulator` | `least_impact` | não | Passo separado no `ci.yml`, que tornaria falsa a frase "o CI roda exatamente essa linha"; dependência de `test`, que entraria no build da Vercel |

## Perguntas em aberto

Nenhuma bloqueia o `/develop`. Para revisão depois do ciclo, as de maior efeito são a 1 (nome do comando), a 3 (recusa
também no clone que ainda aponta para o core) e a 14 (`BACKLOG.md` com links quebrados até o `/kickoff`).

## Referências não lidas

As páginas dos cinco starters citados na spec não foram relidas; a evidência de mercado é decisão tomada. Não há card no
ClickUp.
