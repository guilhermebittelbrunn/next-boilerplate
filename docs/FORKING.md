# Criar e lançar um projeto a partir do boilerplate

Roteiro para transformar este repositório num produto e publicá-lo em produção. Segue a ordem em que as
coisas precisam acontecer: repositório, identidade, Firebase, domínios, Vercel, serviços opcionais,
primeiro admin e conferência final. No fim há uma [referência de todas as variáveis de
ambiente](#8-referência-das-variáveis-de-ambiente) e um [mapa dos arquivos que o fork
altera](#12-mapa-dos-arquivos-que-o-fork-altera).

Sem mexer em nada, o repositório sobe localmente e mostra o nome `next-boilerplate` em todas as telas e
e-mails. Isso é o padrão neutro, não um erro, mas nenhum cliente deveria vê-lo.

## O que você vai montar

| Peça | Quantidade | Obrigatória |
|------|-----------|-------------|
| Repositório Git do produto | 1 | sim |
| Projeto Firebase (Auth + Firestore) | 1 | sim |
| Projetos na Vercel (`app`, `web`, `api`) | 3 | sim |
| Domínio próprio com três hosts (landing, painel, API) | 1 | sim, para a sessão compartilhada funcionar |
| Conta Resend com domínio verificado | 1 | sim, sem ela não existe recuperação de senha |
| Conta Stripe | 1 | só se o produto cobra assinatura |
| Conta Arcjet | 1 | recomendada |
| Propriedade do Google Analytics | 1 | opcional |
| Bucket do Cloud Storage | 1 | só se o produto usa upload de arquivo |

O `apps/email` não é publicado: ele só serve para visualizar os templates durante o desenvolvimento. Os
e-mails de verdade são renderizados e enviados pela `api`, inclusive o do formulário de contato da landing.

## Checklist resumido

0. [Definir o produto](#0-kickoff-da-ideia-ao-backlog) com o `pnpm kickoff` e o `/kickoff`: da ideia ao
   modo de uso, às telas e às specs do MVP.
1. [Criar o repositório](#1-criar-o-repositório-do-produto) e [prepará-lo](#preparar-o-fork) com `pnpm fork:setup`.
2. [Rodar localmente](#2-rodar-localmente) com os emuladores.
3. [Definir a identidade](#3-identidade-do-produto): marca, ícones, cores, textos e idioma padrão.
4. [Criar o projeto Firebase](#4-projeto-firebase) e publicar rules e índices.
5. [Escolher os domínios](#5-domínios-e-topologia).
6. [Criar os três projetos na Vercel](#6-vercel) e preencher as variáveis.
7. [Configurar os serviços](#7-serviços-externos): Resend, Stripe, Arcjet, Analytics, Storage.
8. [Criar o primeiro admin](#9-primeiro-admin-em-produção).
9. [Conferir tudo](#11-conferência-antes-de-abrir-para-usuários) e percorrer o
   [`PRE-PRODUCTION.md`](PRE-PRODUCTION.md).
10. Passar pela [etapa de entrega](delivery/README.md) antes da entrega final. Ela é obrigatória para todo
    produto e já nasce no backlog: são as cinco specs `launch-*` que o `/kickoff` cria.

## 0. Kickoff: da ideia ao backlog

Antes de configurar serviços, descreva o produto. O kickoff tem uma parte visual e uma parte no Claude Code:

```bash
pnpm kickoff          # abre http://localhost:3010
```

O formulário tem sete etapas: Produto, Mercado e preço, Recursos e regras, Domínio, Telas, Marca e Revisar. No Domínio, cada
entidade pede só o nome e o papel no sistema; campos, tipos e relações são opcionais, e o `/kickoff` os propõe. Ao lado de cada
uma há uma pré-visualização que muda enquanto você digita: o diagrama das entidades e relações, a galeria de
telas e a paleta aplicada nos temas claro e escuro. O Salvar (ou `⌘S`) grava em `docs/product/`:

| Arquivo | Conteúdo |
|---------|----------|
| `kickoff.json` | A fonte de tudo. Os `.md` abaixo são regenerados a partir dele a cada salvamento |
| `PRODUCT.md` | Como o produto roda (modo de uso, cobrança, endereços, deploys, variáveis e validação), ideia, público, mercado e monetização (países, idiomas, planos, palavras-chave, veredito), recursos do core ligados, papéis e regras de negócio |
| `DOMAIN.md` | Entidades, campos, relações (com diagrama mermaid) e fluxos |
| `SCREENS.md` | Cada tela com rota, área (Painel do usuário no `split`, Área do usuário no `single`), objetivo, estados e o design anexado |
| `DESIGN-PROMPT.md` | O prompt de estilização para o Claude Design, com as restrições do design system do repo |
| `screens/` | O design de cada tela, arrastado para o quadro dela no formulário (PNG, JPG, WebP ou HTML) |

O formato do `kickoff.json` é um contrato publicado em
[`scripts/kickoff/kickoff.schema.json`](../scripts/kickoff/kickoff.schema.json) (JSON Schema, versão atual 4).
Arquivos das versões 1, 2 e 3 são migrados ao abrir e gravados na versão atual sem perder campo; os das versões 1
e 2 entram como `split` não confirmado. O formulário e o
`pnpm kickoff:render` recusam arquivo fora do schema e dizem qual campo está errado
(`monetization.plans.0.currency: valor fora da lista`). Quem gera o arquivo fora deste repositório valida
contra o mesmo schema.

Na etapa Revisar, "Copiar prompt de design" leva o prompt para o Claude Design. Quando as telas voltarem,
arraste cada uma para o quadro dela na etapa Telas. Depois rode **`/kickoff`** (com ou sem dossiê) no Claude
Code: ele pergunta o que ficou faltando e gera as specs do MVP em `specs/features/`, já na ordem de
dependência. A partir daí o fluxo é o de sempre (`/analyze`, ou `/cycle`).

`pnpm kickoff:render` regenera os `.md` sem abrir o navegador. O formulário escuta só em `127.0.0.1`.
Com a marca preenchida, `pnpm kickoff:brand` leva cor, raio e logo para o produto ([§3.2](#32-ícones-imagens-e-cores)).

**Modo de uso.** A etapa Recursos e regras pergunta como o produto roda: landing e painel separados (`split`) ou
tudo num endereço só (`single`, ver [§5](#5-domínios-e-topologia), "Um domínio só"). O `/kickoff` recomenda um
modo com o motivo (até três módulos na área do usuário e sem organizações, `single`; acima disso, `split`), pede a
sua validação e só depois gera as specs. A validação fica no `kickoff.json` e não é perguntada de novo; trocar o
modo no formulário a desfaz. Com o modo validado, rode [`pnpm fork:setup`](#preparar-o-fork), que grava a escolha
nos `.env`. Com specs já escritas, trocar o modo não as reescreve: revise à mão a área de cada
tela nas specs, os segmentos de rota e a lista de variáveis do Passo 3 do `/kickoff`.

### Duas entradas: do zero ou com dossiê

- **Do zero.** `pnpm kickoff`, preencher, salvar, `/kickoff`.
- **Com dossiê.** A ideia foi validada antes do fork e chega com os arquivos abaixo. Copie para o fork e rode
  `/kickoff`: ele reconhece o dossiê, não pergunta o que já está respondido, não sugere de novo as skills
  `founder-*` que já rodaram e oferece versionar `founder/`.

```
<raiz do fork>/
  docs/product/
    kickoff.json         ← obrigatório; contrato em scripts/kickoff/kickoff.schema.json (v4)
    PRODUCT.md, DOMAIN.md, SCREENS.md, DESIGN-PROMPT.md   ← gerados (pnpm kickoff:render)
    screens/             ← design por tela (PNG, JPG, WebP, HTML)
    research/            ← opcional; pesquisa do produto em .md, nome livre
  founder/               ← opcional; saída das skills founder-*
```

Há dossiê quando o `kickoff.json` existe e há pelo menos um arquivo em `docs/product/research/` ou em `founder/`.
Sem o `kickoff.json`, o `/kickoff` oferece o formulário primeiro. Em `research/`, cada afirmação com URL e um
`collected: AAAA-MM-DD` no frontmatter vira evidência citável; sem fonte, a spec marca a afirmação como "não
confirmado".

Os nomes `docs/product/research/` e `founder/` são contrato com quem gera o dossiê fora deste repositório: mudar
um deles aqui quebra a importação lá. `founder/numbers.json` e `founder/cfo.md` têm custo e margem do negócio;
versione `founder/` só em repositório privado.

## 1. Criar o repositório do produto

Clone este repositório com o nome do produto e aponte o `origin` para o repositório novo. Manter o
boilerplate como `upstream` permite trazer correções do core depois:

```bash
git clone <url-do-boilerplate> meu-produto
cd meu-produto
git remote rename origin upstream
git remote add origin <url-do-repositorio-do-produto>
git push -u origin main
git push origin main:production     # a branch que a Vercel publica
```

A `main` acumula o trabalho e não publica nada. Quem vai ao ar é a `production`, sempre por PR vinda da
`main` ([seção 6](#publicar)). Crie as duas agora, porque a Vercel só aceita como branch de produção uma que
já existe.

### Preparar o fork

Depois do `pnpm kickoff` (e, de preferência, do `/kickoff`), um comando leva as respostas para o repositório:

```bash
pnpm fork:setup                                  # mostra a lista de mudanças e pergunta
pnpm fork:setup --firebase-project <id>          # também troca o projeto padrão do .firebaserc
pnpm fork:setup --clear-core-specs               # também remove as specs herdadas do core
pnpm fork:setup --yes                            # grava sem perguntar (obrigatório sem terminal interativo)
```

Ele usa só módulos do Node, então roda antes do `pnpm install`, e lê `docs/product/kickoff.json`. O que muda:

- o `name` do `package.json` da raiz, se ainda for `next-forge`;
- o projeto padrão do `.firebaserc`, quando você passa `--firebase-project` (o kickoff não pergunta o id);
- o `README.md`, se ainda for o do boilerplate e não tiver mudança sem commit;
- `apps/api/.env`, `apps/app/.env` e `apps/web/.env`, criados a partir dos exemplos e apontados para os
  emuladores. Um app que já tem `.env`, `.env.local`, `.env.development` ou `.env.development.local` é pulado.

No fim ele lista o que ainda depende de você: marcadores do README, recursos que pedem credencial ou passo em
console e, se faltar, o remoto do core. Ele nunca pede nem grava segredo.

No repositório do core o comando recusa rodar. O sinal é o `origin`: num clone que ainda aponta para o
boilerplate, ajuste os remotos (acima) antes. Rodar de novo aplica só o que falta, e serve também para outra
pessoa que clonou o fork e precisa dos `.env`.

### Atualizar a partir do core

O `version` do `package.json` da raiz é a versão do core que o fork incorporou por último. Não edite esse
campo: cada merge do core atualiza o número sozinho. Se o produto precisa de versão própria, use o
`package.json` de uma app.

1. Veja o que mudou e quanto custa:

   ```bash
   pnpm core:status
   ```

   O comando busca as versões do core e mostra as entregas desde a sua, os passos manuais de cada versão e os
   arquivos que vão conflitar. Ele não muda arquivo, branch nem índice; só guarda as tags do core em
   `refs/core/`, separadas das tags do produto. Precisa do git 2.38 ou mais novo.

   Se o fork ainda não tem o comando, rode a cópia do core a partir da raiz do fork:

   ```bash
   git fetch --no-tags --no-prune-tags upstream
   git show upstream/main:scripts/core-status.mjs > /tmp/core-status.mjs
   node /tmp/core-status.mjs
   ```

2. Faça o merge numa branch, a partir da tag e não da `main` do core, que pode ter trabalho em
   "Não lançado":

   ```bash
   git switch -c chore/core-update-<nova-com-hifens>   # ex.: chore/core-update-1-1-0
   git merge core/v<nova>
   pnpm install
   pnpm turbo run lint typecheck test test:emulator
   ```

3. Faça cada item de "Passos manuais" do relatório e abra a PR. Onde o changelog citar a tag `v1.0.0`, use
   `core/v1.0.0`.

4. Feche a PR com **merge commit**, sem squash nem rebase. É o merge commit que registra no histórico qual
   versão do core entrou; sem ele, a próxima atualização conflita de novo no que você já resolveu.

5. Depois de publicar a API e o app, rode as migrações de dados pendentes. Simule, confira o projeto e as
   contagens, e só então aplique:

   ```bash
   pnpm --filter api migrate
   pnpm --filter api migrate --apply --project=<id-do-projeto>
   ```

   O fork põe as próprias migrações na mesma pasta, `apps/api/migrations`. Alvo, cota e o que fazer quando
   uma falha estão em [`PRE-PRODUCTION.md`](PRE-PRODUCTION.md) §1.4.

Atualize com frequência: cada versão pulada acumula conflito nos arquivos que o fork personalizou.

#### Fork anterior à 1.0.0

O `version` do fork diz `5.2.3` ou o número que o produto pôs no lugar. O relatório usa o ponto em comum com o
core como partida. Nesse primeiro merge o `package.json` da raiz pode conflitar no topo: fique com o `name` do
fork e com o `"private": true` e o `version` do core. Se o fork apagou ou reescreveu o `CHANGELOG.md` seguindo a
tabela de resíduos antiga, fique com o do core (`git checkout core/v<nova> -- CHANGELOG.md`); se reescreveu o
`.autorc`, apague (`git rm .autorc`).

#### Se a atualização entrou por squash

O relatório avisa quando o `version` e o `CHANGELOG.md` já são da versão nova mas o histórico não tem o merge.
Numa branch, registre a versão que o fork já contém, sem mudar nenhum arquivo:

```bash
git merge -s ours core/v<version-do-package.json>
```

Rode só depois desse aviso, com a versão que o `version` do fork já mostra. Com uma versão mais nova, o git
marcaria como incorporado um código que o fork não tem. Essa PR também precisa de merge commit.

#### Avisar quando sair versão nova

`node scripts/core-status.mjs --exit-code` sai com 2 quando há versão nova, 0 quando não há e 1 quando não
conseguiu verificar. No GitHub Actions, use `fetch-depth: 0` no checkout e adicione o remoto `upstream` antes,
com uma credencial que leia o core.

### Resíduos do projeto de origem

O boilerplate nasceu de outro starter e alguns arquivos da raiz ainda descrevem aquele projeto. Nenhum
deles afeta build ou teste, mas todos confundem quem abre o fork:

| Arquivo | O que tem hoje | O que fazer |
|---------|----------------|-------------|
| `package.json` (raiz) | `"name": "next-forge"` | O `pnpm fork:setup` troca pelo nome do produto. Não mude o `version`: é a versão do core (veja [Atualizar a partir do core](#atualizar-a-partir-do-core)) |
| `license.md` | MIT com o copyright original | A MIT exige manter o aviso original nas cópias; acrescente a sua linha de copyright ou troque a licença do seu código, se for o caso |
| `.firebaserc` | `default` apontando para o projeto Firebase do boilerplate | `pnpm fork:setup --firebase-project <id>`, ou veja a [seção 4](#4-projeto-firebase) |

O `CHANGELOG.md` da raiz não é resíduo: é o changelog do core. Mantenha sem editar, porque é nele que o
fork lê o que chegou em cada versão. O histórico do starter de origem está em
[`NEXT-FORGE-CHANGELOG.md`](NEXT-FORGE-CHANGELOG.md).

### README do produto

O `README.md` do boilerplate descreve o boilerplate. No fork, ele é substituído pelo
[modelo da casa](templates/README.template.md). O `pnpm fork:setup` faz a troca, preenche nome, frase e modo de
uso e lista os marcadores que sobraram. Sem o `kickoff.json`, copie à mão:

```bash
cp docs/templates/README.template.md README.md
```

O modelo vale para sempre, não só no primeiro dia: toda atualização do README mantém a ordem das seções,
os títulos e os emojis. As instruções de preenchimento estão no comentário do topo do próprio modelo, e a
parte 4 da [etapa de entrega](delivery/04-documentation.md) confere se o README seguiu o padrão.

O vídeo e o GIF do boilerplate em `apps/web/public/showcase/` também são substituídos pelos do produto,
na mesma parte 4.

### Backlog e histórico do core

`specs/` é o backlog de funcionalidades do boilerplate e `docs/features/` é o histórico de como cada uma foi
construída. O fork pode manter as duas pastas como referência ou esvaziar `specs/` para começar o próprio
backlog com `/spec`. O `pnpm fork:setup --clear-core-specs` remove de `specs/features/` as specs idênticas a
alguma versão do histórico do core. Para isso o remoto do core precisa existir e ter sido buscado
(`git fetch upstream`). Uma spec editada no fork ou escrita por você fica. O `specs/BACKLOG.md` não muda, e uma
spec apagada no fork e alterada no core vira conflito na atualização seguinte. O ciclo de IA (`/spec → /analyze → /develop → /review → /test`) funciona igual no fork,
com uma diferença: no fork, o `/spec --close` não escreve no `CHANGELOG.md`, que continua sendo o do core.

### CI

O workflow `.github/workflows/ci.yml` roda no fork sem ajuste: `verify` (lint, typecheck, test), `secrets`
(Gitleaks nos commits novos), `audit` (`pnpm audit` das dependências de produção), `changes`, `e2e`,
`coverage`, `generator` (confere o `pnpm crud`) e, em PR que mexe na aparência, `visual` e `visual changed, see the report`,
que só avisam. Ele não precisa de segredo para rodar. O job opcional `firebase-deploy` publica regras e índices na
`main` quando você configura uma identidade ([seção 4](#publicar-regras-e-índices-pelo-ci)). O `verify` também reprova dependência sem uso ou usada sem declarar
(`pnpm unused`, ver [`SETUP.md`](SETUP.md), seção "CI"). Isso vale para as dependências que o fork acrescentar, inclusive as
que já existiam quando ele atualizar a partir do core. Ligue a proteção da `main` e da `production` exigindo `verify`, `e2e`, `secrets` e
`audit`: [`PRE-PRODUCTION.md`](PRE-PRODUCTION.md), item 9, e [`SETUP.md`](SETUP.md), seção "Runbook — branch
protection". O `.github/dependabot.yml` abre PRs semanais de dependências e de actions, mas os alertas de
segurança do Dependabot são ligados no painel do GitHub (mesmo item 9).

## 2. Rodar localmente

```bash
nvm use && pnpm install
pnpm fork:setup  # cria os .env a partir do kickoff (ver "Preparar o fork")
# sem kickoff.json, copie à mão:
# cp apps/api/.env.example apps/api/.env
# cp apps/app/.env.example apps/app/.env
# cp apps/web/.env.example apps/web/.env
pnpm run env:doctor   # diz o que falta em cada arquivo
pnpm emulators   # terminal 1
pnpm seed        # terminal 2
pnpm dev         # terminal 2
```

Os `.env.example` vêm apontados para os emuladores do Firebase, então nada disso exige conta. Precisa de
JDK 21+. Detalhes e armadilhas: [`SETUP.md`](SETUP.md), seção "Emulador do Firebase".

Os `.env` locais nunca são versionados. Em produção as variáveis vivem no painel da Vercel ([seção
6](#6-vercel)).

## 3. Identidade do produto

### 3.1 Marca

Três variáveis públicas, lidas por `getBrand()` em `packages/next-config/brand.ts`. Defina as três em
`apps/app`, `apps/web` e `apps/api` (a API renderiza os e-mails):

| Var | O que muda | Vazia |
|-----|------------|-------|
| `NEXT_PUBLIC_APP_NAME` | Nome na barra lateral do painel, no painel das telas de entrada, no header e footer da web, no `<title>` e Open Graph (`createMetadata`), no JSON-LD da home, no corpo e no assunto dos e-mails, e no nome do remetente ([seção 7.1](#71-resend-e-mail)). | `next-boilerplate` |
| `NEXT_PUBLIC_APP_LOGO_URL` | Logo na barra lateral, no painel de entrada, no header da web, no cabeçalho dos e-mails e no `logo` do JSON-LD. A origem da URL entra no `img-src` da CSP do app e da web. | Cada superfície mostra o seu ícone genérico: a inicial do nome na barra lateral, um ícone no painel de entrada, o triângulo na web e o nome em texto no e-mail. |
| `NEXT_PUBLIC_APP_SUPPORT_EMAIL` | Caixa que recebe as mensagens do formulário de contato da landing (`/contact`), com o e-mail de quem escreveu no "responder para". Também é a linha "Dúvidas? Escreva para …" no rodapé dos e-mails de boas-vindas e de ação; o e-mail de contato, que vai para essa mesma caixa, não recebe a linha. A `apps/app` a mostra a quem precisa de suporte numa desistência de compra. | O formulário de contato mostra o canal como indisponível e a API recusa o envio com `CONTACT_UNAVAILABLE`. Sem linha de suporte nos e-mails. |

O logo precisa ser uma URL absoluta `https` (ou `http`), pública e de uma marca quadrada. O mesmo arquivo
serve às três superfícies, e cliente de e-mail não resolve caminho relativo. Um valor relativo, com outro
esquema ou malformado é tratado como ausente, e o host da URL só pode ter letras, dígitos, ponto e hífen,
porque a origem vai literal para a CSP.

Hospede o logo num CDN ou num bucket com leitura pública. A web não serve: ela não tem `public/`, e o proxy
dela redireciona para `/<idioma>/…` todo caminho sem prefixo de idioma, inclusive o de um arquivo.

Endereço de suporte sem `@` e domínio também é tratado como ausente, e nome só com espaços vale como vazio.

⚠️ As três são `NEXT_PUBLIC_*`: o Next grava o valor no bundle na hora do build. Trocar a marca pede um
build e um deploy novos em cada app, não só reiniciar o processo.

Metadados de autoria, opcionais e declarados em `packages/next-config/keys.ts`: `NEXT_PUBLIC_APP_AUTHOR`
(sem ele, o autor é o nome da marca), `NEXT_PUBLIC_APP_AUTHOR_URL` e `NEXT_PUBLIC_TWITTER_HANDLE`.

### 3.2 Ícones, imagens e cores

`pnpm kickoff:brand [--logo <arquivo>]` aplica a cor principal e o raio do kickoff aos temas e aos e-mails
e, com um logo quadrado local (PNG, JPEG ou WebP de 192 px ou mais, ou SVG), gera os ícones do painel e da
landing. Ele mostra o que muda e só grava com confirmação (`--yes` dispensa a pergunta). Cor e raio iguais
ao padrão do formulário são ignorados, a não ser com `--include-defaults`.

| Arquivo | O que é |
|---------|---------|
| `apps/app/app/favicon.ico`, `icon.png` (32×32), `apple-icon.png` (192×192) | Ícones do painel. Se o `favicon.ico` levar um PNG embutido, ele tem de ser RGBA: o Next recusa outro formato ao compilar e toda rota do app responde 500. O teste `apps/app/__tests__/appIcons.test.ts` confere isso. |
| `apps/web/app/[locale]/icon.png`, `apple-icon.png` | Ícones da landing. O `kickoff:brand` gera estes e os do painel. |
| `apps/web/app/[locale]/opengraph-image.tsx` | Imagem de compartilhamento da landing (1200 × 630, uma por idioma). É gerada no build a partir de `NEXT_PUBLIC_APP_NAME`, `NEXT_PUBLIC_APP_LOGO_URL` e da frase `apps.web.pages.home.meta.description` de cada idioma; sem logo, ou com o logo fora do ar, sai a inicial da marca num quadrado. O fork troca a marca e a frase, não a imagem. Depois de publicar com a marca nova, peça nova coleta nos validadores de Open Graph, porque a URL da imagem não muda. |
| `packages/email/brand.ts` | Paleta dos e-mails, em hex literal, porque cliente de e-mail não entende `oklch()` nem `var()`. |
| `packages/design-system/styles/globals.css` | Tokens do tema (light e dark). A cor principal é `--primary`, repetida em `--ring`, `--chart-1`, `--sidebar-primary` e `--sidebar-ring`; mantenha os neutros na matiz do primário e rode `pnpm --filter @repo/design-system test` (contraste). O passo a passo e o que não muda estão na seção 6 de [`DESIGN.md`](DESIGN.md#6-trocar-a-marca-num-fork). |

Trocada a cor, refaça as imagens de referência do playground com `pnpm visual:update` (precisa do Docker ligado e
do JDK 21), confira o que mudou e commite os PNG. Enquanto isso não for feito, o CI avisa diferença em toda PR que
mexer na aparência. Detalhes em [`SETUP.md`](SETUP.md#comparação-visual-do-design-system).

### 3.3 Textos

Todo texto visível vem de `packages/internationalization/translations/`, nos três idiomas (pt-br, en, es).
Um fork reescreve principalmente:

| Pasta | Conteúdo |
|-------|----------|
| `apps/web/pages/home`, `faq`, `cta`, `pricing` | Seções da landing (hero, passos, o que o fork herda, qualidade, FAQ, chamada final) |
| `apps/web/pages/pricing` | Página de preços da landing. Os planos vêm do catálogo da Stripe ([seção 7.2](#72-stripe-assinaturas)); o dicionário guarda só a cópia da página, o estado vazio e o card fixo de contato ("Enterprise") |
| `apps/web/pages/contact` | Página de contato |
| `apps/web/pages/legal` | Política de privacidade e termos de uso. São modelos e dizem isso no próprio corpo. Reescreva com o tratamento real de dados do produto antes do lançamento ([`PRE-PRODUCTION.md`](PRE-PRODUCTION.md), item 7) |
| `packages/email` | Assunto e corpo dos e-mails transacionais |

Ao mudar qualquer chave, mantenha os três idiomas em paridade. A skill `/i18n-sync` faz isso e o teste de
paridade do pacote falha se um idioma ficar para trás. Se o produto não vai atender algum idioma, mantenha as
chaves mesmo assim e desligue o idioma com `NEXT_PUBLIC_LAUNCH_LOCALES` (seção 3.4).

#### Dados da empresa nas páginas legais

Quem responde pelos dados é definido uma vez, em variáveis do projeto da landing, e aparece na política de
privacidade e nos termos nos três idiomas. Todas são opcionais. São públicas e gravadas no build: trocar
qualquer uma pede deploy novo.

| Variável | Conteúdo |
|----------|----------|
| `NEXT_PUBLIC_COMPANY_LEGAL_NAME` | Razão social |
| `NEXT_PUBLIC_COMPANY_DOCUMENT_TYPE` | Rótulo livre do documento (`CNPJ`, `NIF`, `EIN`). Não é traduzido |
| `NEXT_PUBLIC_COMPANY_DOCUMENT_NUMBER` | Número, sem máscara nem validação |
| `NEXT_PUBLIC_COMPANY_ADDRESS` | Endereço em uma linha |
| `NEXT_PUBLIC_DPO_NAME` | Nome do encarregado de dados |
| `NEXT_PUBLIC_DPO_CONTACT` | E-mail ou URL `https` (viram link), ou outro texto, como telefone |
| `NEXT_PUBLIC_PRIVACY_UPDATED_AT` | Data da última atualização da política, `AAAA-MM-DD` |
| `NEXT_PUBLIC_TERMS_UPDATED_AT` | Data da última atualização dos termos, `AAAA-MM-DD` |

Preenchimento parcial:

- "Quem somos" aparece quando há razão social, número do documento ou endereço, e mostra só as linhas
  preenchidas. O nome do produto entra junto se `NEXT_PUBLIC_APP_NAME` estiver definida.
- Número sem tipo usa o rótulo "Documento" no idioma da página. Tipo sem número é ignorado.
- O bloco do encarregado aparece só na política e exige o nome. Contato sem nome é ignorado; nome sem
  contato aponta para o canal de privacidade, que continua no fim da página.
- Data fora do formato ou de um dia que não existe não aparece.

Quem opera como pessoa física publicaria o CPF e o endereço de casa. Documento e endereço são opcionais:
avalie antes de preencher.

Preencher essas variáveis não reescreve o texto legal, que continua sendo um modelo, e não põe os dados no
rodapé da landing. Quem vende ao consumidor ainda precisa do rodapé ou de uma página "sobre" com link nele
([etapa de entrega, item 5.11](delivery/05-legal-policies.md#511-dados-da-empresa)).

### 3.4 Idioma padrão e idiomas publicados

`NEXT_PUBLIC_DEFAULT_LOCALE` (`pt-br`, `en` ou `es`; padrão `pt-br`) decide o idioma quando a URL não traz
prefixo.

`NEXT_PUBLIC_LAUNCH_LOCALES` é a lista, separada por vírgula, dos idiomas que o produto oferece (ex.: `pt-br`
ou `pt-br,en`). Vazia, os três ficam no ar. Um idioma fora da lista:

- sai dos seletores (com um idioma só, o seletor some), do onboarding e das preferências;
- tem as URLs redirecionadas com 307 para o idioma padrão, mantendo caminho e parâmetros;
- sai do `sitemap.xml`, do `hreflang` e da imagem social;
- deixa de ser usado em e-mail e checkout, mesmo para quem o tinha salvo.

Mudar a lista não reescreve o idioma salvo na conta. Com um idioma só no ar, salvar as preferências também o
mantém; com dois ou mais, salvar grava o idioma que aparece no campo.

Use os mesmos valores das duas variáveis em `api`, `app` e `web`: a API os usa nos e-mails de quem não tem
idioma gravado, o resumo semanal entre eles. As duas são lidas no build, e o build falha se a lista tiver um idioma desconhecido ou não contiver o idioma padrão.

### 3.5 Blog da landing

Um artigo é o arquivo `apps/web/content/blog/<slug>/<idioma>.mdx`, com o idioma em `pt-br`, `en` ou `es`.
Criar o arquivo publica a página em `/<idioma>/blog/<slug>`, a entrada na listagem, no sitemap e no RSS.
O `slug` usa letras minúsculas, números e hífen. O arquivo começa com os metadados:

```mdx
export const metadata = {
    title: "Título da página e da listagem",
    description: "Resumo na listagem, nos buscadores e no RSS",
    publishedAt: "2026-12-23", // AAAA-MM-DD
    draft: false, // opcional; true deixa fora da produção
};

O texto começa aqui.
```

Campo faltando, data em outro formato ou chave desconhecida interrompem o build com o caminho do arquivo.

- **Tradução:** outro arquivo de idioma na mesma pasta. Quem abre um artigo num idioma sem tradução vai para
  a listagem daquele idioma, ou para a home quando ele não tem artigo nenhum.
- **Rascunho:** `draft: true` aparece no `pnpm dev`, com um selo, e some do build de produção. O preview da
  Vercel também é build de produção: para revisar lá, envie a PR já com `draft: false`.
- **Data futura** publica na hora. Não há agendamento.
- **Imagem:** guarde o arquivo na pasta do artigo, importe e use `<Image>`. A sintaxe `![]()` e arquivos em
  `public/` não funcionam.

```mdx
import photo from "./photo.png";

<Image alt="O que a imagem mostra" src={photo} />
```

- **Sem artigos** num idioma, a rota responde 404 e o link "Blog" não aparece.
- **Exemplo:** apague `apps/web/content/blog/hello-world/` quando publicar o primeiro artigo.
- **RSS:** `/<idioma>/blog/rss.xml`.
- **MDX é código.** Ele roda no build e no servidor, então artigo passa por revisão de PR como qualquer outro
  arquivo.

## 4. Projeto Firebase

1. **Crie o projeto** no [Firebase Console](https://console.firebase.google.com). O plano gratuito
   (Spark) basta para rodar, a menos que o produto use upload de arquivo (§7.5 abaixo). Ele não tem
   backup do Firestore de nenhum tipo: [`BACKUP.md`](BACKUP.md).
2. **Registre um app Web** (Project settings → Your apps → Web). Os valores do `firebaseConfig` viram as
   variáveis `NEXT_PUBLIC_FIREBASE_API_KEY`, `NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN`,
   `NEXT_PUBLIC_FIREBASE_PROJECT_ID`, `NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET`,
   `NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID`, `NEXT_PUBLIC_FIREBASE_APP_ID` e
   `NEXT_PUBLIC_FIREBASE_MEASUREMENT_ID`, em `app` e `web`. São públicas por desenho; a proteção está nas
   rules, na API e na restrição da chave (passo 8).
3. **Ligue os métodos de login** (Authentication → Sign-in method): **E-mail/senha** e **Google**. O painel
   oferece login com Google.

   **GitHub** e **Microsoft** são opcionais. Para cada um: crie o app OAuth no provedor, com a callback
   `https://<authDomain>/__/auth/handler`; ligue o provedor aqui, colando o Client ID e o segredo; e ponha
   `GITHUB_SIGN_IN_ENABLED="true"` ou `MICROSOFT_SIGN_IN_ENABLED="true"` na `apps/api`. Roteiro completo em
   [`PRE-PRODUCTION.md`](PRE-PRODUCTION.md), "Login com GitHub e Microsoft". Ligue os dois lados juntos: a
   variável desligada esconde o botão e faz `POST /auth/sign-in/provider` recusar o login, mas não é barreira:
   com o provedor ligado no console, quem conclui o popup por fora das telas recebe um ID token válido, abre a
   sessão pela rota de sessão da app e ganha perfil no primeiro `GET /auth/me`. Para desligar, desligue no console.

   **Verificação em duas etapas** não depende do console: é `AUTH_SECOND_FACTOR_KEY` na `apps/api` (32 bytes em
   base64). Guarde a chave num cofre antes de ligar; trocá-la tranca quem já tinha o fator
   ([`PRE-PRODUCTION.md`](PRE-PRODUCTION.md), item 21).

   Decida também o **User account linking** (Authentication → Settings → User account linking). O padrão
   do Firebase é uma conta por e-mail; a alternativa cria uma conta por provedor. A aba Segurança da área
   de conta, que lista os métodos de login, define a primeira senha e vincula ou desvincula o Google,
   funciona nas duas. Com o padrão, o Google é tratado como provedor confiável: o primeiro login com Google
   numa conta cujo e-mail não foi verificado pode apagar a senha dela. A conta passa a entrar só pelo
   Google, e a pessoa define a senha de novo pela aba Segurança. O popup de vínculo e o de confirmação do
   Google rodam no domínio do painel, então o item 4 vale para eles também.
4. **Autorize os domínios** (Authentication → Settings → Authorized domains): o host da landing e o do
   painel. Sem isso o login com Google, GitHub ou Microsoft falha em produção. Deploys de preview (`*.vercel.app`) precisam ser
   acrescentados um a um, se você for testar login neles.
5. **Crie o Firestore** em modo de produção. A região escolhida aqui não pode ser trocada depois.
6. **Gere a service account** (Project settings → Service accounts → Generate new private key). O JSON vira
   `FIREBASE_ADMIN_PROJECT_ID`, `FIREBASE_ADMIN_CLIENT_EMAIL` e `FIREBASE_ADMIN_PRIVATE_KEY`, nos **três**
   apps: a `api` usa para acessar o Firestore; `app` e `web` usam para criar e verificar o cookie de sessão.
   Mantenha os `\n` da chave privada escapados. O conjunto é tudo ou nada: preencher só parte dele derruba
   o boot com erro de env. O arquivo baixado (`<projeto>-firebase-adminsdk-<id>.json`) já é ignorado pelo
   `.gitignore`; guarde-o fora do repositório e apague depois de copiar os valores.
7. **Copie a Web API key** (Project settings → General) para `FIREBASE_WEB_API_KEY` na `api`. Ela confirma a
   redefinição de senha e a verificação de e-mail.
8. **Restrinja as chaves** (Google Cloud Console → APIs e serviços → Credenciais). A chave que vai para o
   navegador (`NEXT_PUBLIC_FIREBASE_API_KEY`) recebe restrição por referenciador HTTP
   (`https://<landing>/*`, `https://<painel>/*`, `https://<projeto>.firebaseapp.com/*`) e restrição de API
   (Identity Toolkit API e Token Service API, mais o que o produto usar no cliente). Crie uma chave
   separada para `FIREBASE_WEB_API_KEY`, só com restrição de API: a chamada sai do servidor sem `Referer`
   e seria recusada por uma restrição de referenciador. Sem restrição, qualquer pessoa usa a chave pública
   contra qualquer API ligada no projeto. Como conferir: [etapa de entrega](delivery/02-infra-hardening.md),
   item 2.3, e [`PRE-PRODUCTION.md`](PRE-PRODUCTION.md), item 17.
9. **Publique rules e índices** no projeto do fork, sem tocar no `.firebaserc` versionado. Os comandos abaixo são o
   caminho manual; para o CI publicar a cada merge, veja
   [Publicar regras e índices pelo CI](#publicar-regras-e-índices-pelo-ci). Os índices levam junto a
   retenção: em base que já tem dados, a primeira publicação apaga o que já venceu, sem volta. Leia antes
   [`PRE-PRODUCTION.md`](PRE-PRODUCTION.md) §1.15.

   ```bash
   npx -y firebase-tools@latest login
   npx -y firebase-tools@latest deploy --project <id-do-projeto> --only firestore:rules --dry-run
   npx -y firebase-tools@latest deploy --project <id-do-projeto> --only firestore:rules
   npx -y firebase-tools@latest deploy --project <id-do-projeto> --only firestore:indexes   # com faturamento
   pnpm firestore:indexes:free-plan --project <id-do-projeto>                              # sem faturamento
   npx -y firebase-tools@latest deploy --project <id-do-projeto> --only storage            # só com Storage
   ```

   Rode a linha de índices que corresponde ao seu plano, sempre depois das rules.

   Faça isso **depois** que a API estiver no ar: as rules são `deny-all` e só a API (pelo Admin SDK) acessa
   a base. Sem publicar, qualquer pessoa com a chave pública lê e grava o Firestore direto. Como conferir e
   como fazer rollback: [`PRE-PRODUCTION.md`](PRE-PRODUCTION.md), item 1, e [`SECURITY.md`](SECURITY.md).

   Se preferir, troque o `default` do `.firebaserc` pelo id do seu projeto
   (`pnpm fork:setup --firebase-project <id>`) e faça o commit. A partir daí o `--project` fica opcional.

⚠️ **Em produção, o bloco do emulador não existe.** Os `.env.example` trazem `FIRESTORE_EMULATOR_HOST`,
`FIREBASE_AUTH_EMULATOR_HOST`, `NEXT_PUBLIC_FIREBASE_AUTH_EMULATOR_HOST` e
`NEXT_PUBLIC_FIREBASE_PROJECT_ID="demo-next-boilerplate"` preenchidos. Na Vercel, não crie as três
variáveis de host e use o id real no `NEXT_PUBLIC_FIREBASE_PROJECT_ID`. Metade emulada e metade real deixa o
login funcionando e o perfil sem ser encontrado. Para trabalhar localmente contra o projeto real, siga
[`SETUP.md`](SETUP.md), seção "Voltar para um projeto Firebase real".

### Publicar regras e índices pelo CI

O job `firebase-deploy` do `ci.yml` publica as regras do Firestore, os índices (com a retenção) e as regras do
Storage a cada push na `main`, depois que `verify`, `e2e`, `secrets` e `audit` passam. Ele é opt-in: sem as
variáveis abaixo aparece como pulado, a execução fica verde e o job `changes` mostra um aviso com o que falta. Em PR
ele nunca roda. O destino é o projeto da conta de serviço, e o `.firebaserc` não é consultado.

⛔ Antes de criar as variáveis, a API precisa estar no ar com o Admin SDK, o banco Firestore precisa existir e você
precisa ter lido a [`PRE-PRODUCTION.md`](PRE-PRODUCTION.md) §1.15. O primeiro merge liga a retenção e, em base com
dados, apaga o que já venceu. Ligue também a proteção da `main` (item 9 do mesmo arquivo): sem ela, quem tem escrita no
repositório publica regras com um push direto.

A identidade usa Workload Identity Federation, sem chave guardada no GitHub. Com `gcloud` e `gh` autenticados:

```bash
PROJECT=<id-do-projeto>
REPO=<dono>/<repositorio>
NUMBER=$(gcloud projects describe "$PROJECT" --format='value(projectNumber)')
REPO_ID=$(gh api "repos/$REPO" --jq .id)
ACCOUNT="github-firebase-deploy@$PROJECT.iam.gserviceaccount.com"

gcloud services enable iam.googleapis.com cloudresourcemanager.googleapis.com \
  iamcredentials.googleapis.com sts.googleapis.com serviceusage.googleapis.com \
  firestore.googleapis.com firebaserules.googleapis.com firebasestorage.googleapis.com --project "$PROJECT"

gcloud iam service-accounts create github-firebase-deploy --project "$PROJECT"
for role in firebaserules.admin datastore.indexAdmin serviceusage.serviceUsageConsumer firebasestorage.viewer; do
  gcloud projects add-iam-policy-binding "$PROJECT" \
    --member="serviceAccount:$ACCOUNT" --role="roles/$role" --condition=None
done

gcloud iam workload-identity-pools create github --location=global --project "$PROJECT"
gcloud iam workload-identity-pools providers create-oidc github-main \
  --location=global --workload-identity-pool=github --project "$PROJECT" \
  --issuer-uri="https://token.actions.githubusercontent.com" \
  --attribute-mapping="google.subject=assertion.sub,attribute.repository_id=assertion.repository_id,attribute.ref=assertion.ref" \
  --attribute-condition="assertion.repository_id == '$REPO_ID' && assertion.ref == 'refs/heads/main'"

gcloud iam service-accounts add-iam-policy-binding "$ACCOUNT" --project "$PROJECT" \
  --role=roles/iam.workloadIdentityUser \
  --member="principalSet://iam.googleapis.com/projects/$NUMBER/locations/global/workloadIdentityPools/github/attribute.repository_id/$REPO_ID"

gh variable set FIREBASE_DEPLOY_WORKLOAD_IDENTITY_PROVIDER --repo "$REPO" \
  --body "projects/$NUMBER/locations/global/workloadIdentityPools/github/providers/github-main"
gh variable set FIREBASE_DEPLOY_SERVICE_ACCOUNT --repo "$REPO" --body "$ACCOUNT"
```

A condição do provedor só aceita token deste repositório na `main`. Ela usa o id numérico do repositório, que o
GitHub não reaproveita como faz com o nome.

| papel | para quê |
|-------|----------|
| `roles/firebaserules.admin` | testar, criar e ativar as regras do Firestore e do Storage |
| `roles/datastore.indexAdmin` | ler o banco e criar índices e políticas de TTL |
| `roles/serviceusage.serviceUsageConsumer` | a CLI confere se as APIs estão ligadas e cobra o uso no projeto |
| `roles/firebasestorage.viewer` | descobrir o bucket padrão. Só para quem usa Storage |

Não use Editor, Owner nem Firebase Admin: eles publicam, mas também abrem os dados, o Auth e o faturamento.

**Sem Storage**, rode `gh variable set FIREBASE_DEPLOY_STORAGE --repo "$REPO" --body false` e tire
`firebasestorage.viewer` da lista. Sem essa variável, o job falha no passo do Storage, com as regras do Firestore já
ativas.

**Sem faturamento**, rode `gh variable set FIREBASE_DEPLOY_TTL --repo "$REPO" --body false`, que publica os índices
sem as políticas de TTL. Como o Storage exige o plano Blaze, defina as duas variáveis.

**Chave JSON, a alternativa menos segura.** Gere uma chave da mesma conta, grave o conteúdo no segredo
`FIREBASE_DEPLOY_CREDENTIALS_JSON`, não crie as duas variáveis da federação e apague o arquivo local. A chave não
vence, e quem tem escrita no repositório consegue lê-la com um workflow em qualquer branch.

**Para conferir**, o job precisa aparecer verde e `npx -y firebase-tools@latest firestore:indexes --pretty --project
<id-do-projeto>` precisa listar os índices. A propagação do IAM pode levar alguns minutos: se a primeira execução
falhar na autenticação, reexecute. Índice que sai do arquivo continua no projeto, porque o job não usa `--force`.
Apague pelo console.

## 5. Domínios e topologia

A sessão é um cookie compartilhado entre landing e painel, então os dois precisam estar sob o mesmo domínio
registrável. A topologia recomendada:

| Host | App |
|------|-----|
| `example.com` | `web` |
| `app.example.com` | `app` |
| `api.example.com` | `api` |

Com ela, as variáveis de URL e sessão ficam assim:

| Var | Valor | Onde |
|-----|-------|------|
| `NEXT_PUBLIC_WEB_URL` | `https://example.com` | `api`, `app`, `web` |
| `NEXT_PUBLIC_APP_URL` | `https://app.example.com` | `api`, `app`, `web` |
| `NEXT_PUBLIC_API_URL` | `https://api.example.com` | `app`, `web` |
| `CORS_ORIGIN` | `https://example.com,https://app.example.com` | `api` |
| `SESSION_COOKIE_DOMAIN` | `example.com` | `app`, `web` |

- `CORS_ORIGIN` é obrigatória em produção: sem ela a API não sobe. Não aceita coringa.
- `SESSION_COOKIE_DOMAIN` nunca pode ser um sufixo público como `vercel.app`. Nos domínios
  `*.vercel.app` padrão da Vercel a sessão não é compartilhada entre `web` e `app`.
- Se a landing e o painel ficarem em domínios registráveis diferentes (`marca.com` e `marca.app`), o cookie
  compartilhado não funciona. O caminho está descrito em [`AUTH-SSO.md`](AUTH-SSO.md), seção "Fallback",
  e não está implementado.
- Deploys de preview têm URL própria: para testar neles, acrescente a origem ao `CORS_ORIGIN` do ambiente
  de preview e aos Authorized domains do Firebase.

### Um domínio só (`NEXT_PUBLIC_APP_LAYOUT=single`)

A topologia acima é o arranjo `split`, o default. Para um produto pequeno, o `single` serve landing e painel no
mesmo domínio: a `apps/web` reescreve os caminhos do painel para o deploy da `apps/app`, que continua sendo um
projeto próprio na Vercel. A home do usuário comum passa a ser `/{locale}/dashboard`, porque `/{locale}` é a
landing. O que cada app serve está em [`AUTH-SSO.md`](AUTH-SSO.md), seção "Arranjo dos apps".

No `single`, a área do usuário comum troca a barra lateral por um cabeçalho de site com os mesmos itens (Início,
os CRUDs e Configurações). Cabem quatro links na barra, contando o Início; a partir do quinto, os excedentes vão
para um menu "Mais". Um fork com muitas telas na área comum pode preferir o `split`, que mantém a barra lateral.
O `/admin` tem barra lateral nos dois arranjos.

| Host | App |
|------|-----|
| `example.com` | `web`, que também responde o painel |
| URL de produção do projeto `app` (sem domínio público) | `app` |
| `api.example.com` | `api` |

Passo a passo:

1. Mantenha os dois projetos na Vercel, um por app, como no `split`.
2. Aponte o domínio público só para o projeto da `web`. O projeto da `app` fica sem domínio público, ou com um
   que ninguém divulga.
3. No projeto da `web`, defina `APP_ZONE_URL` com a URL de produção estável do projeto da `app` (ex.:
   `https://<projeto-app>.vercel.app`). Ela é lida no build: trocar o valor exige novo deploy da `web`.
   Pelo comando da [seção 6](#6-vercel), rode `--apply --only=app`, copie a URL mostrada para o
   `.env.vercel` e rode de novo sem `--only`.
4. Desligue o Deployment Protection (Vercel Authentication) no ambiente de produção do projeto da `app`, ou
   configure o bypass para o rewrite. Com ele ligado, o rewrite recebe a tela de login da Vercel.
5. `NEXT_PUBLIC_APP_LAYOUT=single` nos três projetos (`web`, `app`, `api`). É inlinada no build: trocar exige
   rebuild dos três.
6. `NEXT_PUBLIC_APP_URL=https://example.com` na `api` e na `app`; `NEXT_PUBLIC_WEB_URL=https://example.com`
   nos três. A `web` não precisa de `NEXT_PUBLIC_APP_URL` no `single`.
7. `CORS_ORIGIN=https://example.com` na `api`.
8. `SESSION_COOKIE_DOMAIN` vazio (cookie host-only no domínio público) ou com o domínio registrável. As duas
   formas funcionam.
9. Firebase Auth: o domínio público na lista de Authorized domains (login com Google e link de login por
   e-mail).
10. Stripe: as URLs de retorno saem de `NEXT_PUBLIC_APP_URL`, então não há nada a mais além do passo 6.

Sem `APP_ZONE_URL` (ou com um valor que não é URL `http(s)`), o build da `web` passa com um aviso, sem
rewrites, e os caminhos do painel respondem o 404 da landing.

Localmente, o [`pnpm fork:setup`](#preparar-o-fork) já grava o `single` nos `.env` quando o kickoff escolhe esse
modo. Para ajustar à mão, use o `.env` de cada app (o `apps/web/.env`, por exemplo) com:

- `apps/web`: `NEXT_PUBLIC_APP_LAYOUT=single`, `APP_ZONE_URL=http://localhost:3000` e
  `NEXT_PUBLIC_API_URL=http://localhost:3002`;
- `apps/app`: `NEXT_PUBLIC_APP_LAYOUT=single`, `NEXT_PUBLIC_WEB_URL=http://localhost:3001` e
  `NEXT_PUBLIC_APP_URL=http://localhost:3001`;
- `apps/api`: `NEXT_PUBLIC_APP_LAYOUT=single` e `NEXT_PUBLIC_APP_URL=http://localhost:3001`.

A landing e o painel respondem em `localhost:3001`. O `localhost:3000` continua respondendo o painel direto,
mas o navegador não deve usá-lo: o cookie de sessão é o mesmo (`localhost` ignora a porta), e a navegação
nasce relativa a `3001`. O hot reload do painel pode não passar pelo `3001`; se a página não recarregar
sozinha depois de uma edição, recarregue manualmente.

**Rota nova no painel.** Todo segmento novo logo abaixo de `apps/app/app/[locale]` precisa entrar em
`APP_ZONE_LOCALE_SEGMENTS` (`packages/next-config/app-layout.ts`), senão o `single` responde o 404 da landing
nele. O teste `apps/app/__tests__/appZoneContract.test.ts` falha até o segmento ser listado, e o da web
(`apps/web/__tests__/appZoneContract.test.ts`) falha se uma página da landing usar o nome de um segmento do
painel.

## 6. Vercel

### Por comando

`pnpm vercel:provision` cria os três projetos e envia a cada um as variáveis de Production que aquele app lê.
Você escreve cada valor uma vez, num arquivo na raiz:

```bash
cp scripts/vercel-provision/.env.example .env.vercel     # preencher
pnpm vercel:provision --name=<produto>                   # simula: não acessa a rede
read -rs VERCEL_TOKEN && export VERCEL_TOKEN             # o token não fica no histórico do shell
pnpm vercel:provision --name=<produto> --apply
```

Antes do `--apply`:

- Crie o token em Account Settings > Tokens, na Vercel, com validade curta, e revogue depois do uso. Para
  projetos de um time, acrescente `--team=<slug>`.
- Instale o aplicativo da Vercel no GitHub e libere o repositório (GitHub > Settings > Applications >
  Vercel > Configure). Sem isso a criação do projeto falha.
- O repositório sai do `origin` do Git. Para outro, use `--repo=<dono/repo>`.
- Crie a branch `production` no GitHub ([seção 1](#1-criar-o-repositório-do-produto)). O comando a define como
  branch de produção de cada projeto que cria, e avisa quando não consegue.
- Rode o comando antes do push que vai gerar o primeiro deploy: um build sem variáveis falha.

A simulação lista os nomes por projeto, sem nenhum valor, e diz o que é segredo (marcado como Secret na
Vercel). O comando recusa o arquivo, antes de chamar a Vercel, se encontrar host de emulador, endereço
local, o projeto `demo-` do Firebase, variável obrigatória vazia, par incompleto (as duas chaves da Stripe,
o bucket de upload na `app` e na `api`), chave privada cortada ou um nome que ele não conhece. A Resend é
obrigatória: sem ela não há recuperação de senha.

Rodar de novo reaproveita os projetos e atualiza os valores. A configuração de um projeto que já existia não
é alterada: se ele publica outra branch que não a `production`, o comando só avisa. Ele para se a pasta raiz ou o repositório dele não conferirem. `--only=api|app|web`
limita a um projeto, para repetir um envio que falhou.

Continua manual:

- ligar os domínios e fazer os deploys, na ordem descrita abaixo;
- preencher a Preview, se for usar. Os builds de Preview ficam sem variáveis até lá, e em projeto que já
  existia vale conferir as variáveis de Preview depois do envio;
- apagar uma variável. Esvaziar o valor no arquivo não a remove da Vercel.

Em qualquer dos dois caminhos, Preview e Production têm valores separados. No projeto da `api`:

- habilite as variáveis de sistema da Vercel (Settings > Environment Variables): sem `VERCEL_ENV` a API não
  confere o ambiente, e não avisa;
- use chave de teste da Stripe na Preview. Com chave real a API não sobe ali;
- marque `FIREBASE_PRODUCTION_PROJECT_ID`, com o id do projeto Firebase de produção, na Preview (e em
  Development, se usar). Um preview que aponte para esse projeto não sobe. O `vercel:provision` não envia essa
  variável.

O build do preview errado passa: a API cai na primeira chamada, com a causa no log.

Valor novo só vale num deploy novo. O `.env.vercel` reúne todos os segredos do produto: apague-o depois ou
guarde num cofre.

### Pelo painel

Crie **três projetos** a partir do mesmo repositório, um por app:

| Projeto | Root Directory |
|---------|----------------|
| `<produto>-web` | `apps/web` |
| `<produto>-app` | `apps/app` |
| `<produto>-api` | `apps/api` |

- Framework: Next.js. O repositório não fixa comando de build nem de instalação; valem os que a Vercel
  detecta para um monorepo pnpm.
- Node: escolha a versão 22 nas configurações do projeto, igual ao `.nvmrc`.
- Branch de produção: `production`, em Settings > Environments > Production > Branch Tracking, nos três
  projetos. O padrão da Vercel é a `main`, e com ele nada vai ao ar.
- O `vercel.json` de cada app só libera deploy da `production` (`git.deploymentEnabled`), e um commit com
  `[skip ci]` na mensagem não gera build.
- Ligue cada projeto ao seu domínio ([seção 5](#5-domínios-e-topologia)).
- Preencha as variáveis de cada projeto com a [referência da seção 8](#8-referência-das-variáveis-de-ambiente),
  para Production e, se for usar, Preview.

Antes do primeiro deploy, dá para conferir os valores de produção na sua máquina. Crie um
`.env.production-check` em cada app com o que vai para o painel e rode:

```bash
pnpm run env:doctor --production \
  --api=apps/api/.env.production-check \
  --app=apps/app/.env.production-check \
  --web=apps/web/.env.production-check
```

O nome é coberto pelo `.gitignore` e o Next não o carrega. O arquivo contém segredo: **não versione e apague
depois**.

Três cuidados:

1. **A `api` exige a service account no build**, não só em runtime. `apps/api/env.ts` valida as três
   `FIREBASE_ADMIN_*` e o `next build` falha sem elas.
2. **Toda `NEXT_PUBLIC_*` é gravada no bundle no build.** Mudou uma delas, faça um deploy novo daquele
   projeto.
3. **Ordem do primeiro deploy:** `api` primeiro (os outros dois apontam para ela), depois `app` e `web`, e
   só então publique as rules do Firestore ([seção 4](#4-projeto-firebase), passo 8).

### Publicar

Abrir, atualizar ou mergear uma PR na `main` não gera deploy em nenhum projeto. Para publicar, abra uma PR da
`main` para a `production` e feche com merge commit:

```bash
gh pr create --base production --head main --title "release: <resumo>"
```

O CI roda inteiro nessa PR, e o merge gera um deploy por projeto com tudo que se acumulou. Não faça commit
direto na `production`: uma correção urgente também passa pela `main`, senão a próxima publicação a desfaz.

O motivo é a cota da Vercel. No plano Hobby são 100 deploys por dia na conta inteira, e cada push numa branch
de PR gerava três. Com o board trabalhando em várias tarefas, a cota acabava, a Vercel passava a responder
"Deployment rate limited" e as PRs ficavam com check vermelho sem defeito nenhum no código.

A regra vale para o commit que chega à Vercel: uma branch criada antes desta configuração continua gerando
deploy até receber a `main`. Quem quiser preview de uma branch libera o nome dela em
`git.deploymentEnabled` e preenche as variáveis de Preview do projeto.

`VERCEL_PROJECT_PRODUCTION_URL` é definida pela própria Vercel e vira a base do `metadataBase` e, sem
`NEXT_PUBLIC_WEB_URL`, a do `sitemap.xml` e do `robots.txt`. Fora da Vercel, defina-a com o domínio de
produção de cada app.

## 7. Serviços externos

### 7.1 Resend (e-mail)

Sem e-mail, quem esquece a senha perde a conta: o pedido de redefinição responde `EMAIL_NOT_CONFIGURED`.

1. Crie a conta, adicione o domínio de envio e publique os registros SPF e DKIM no DNS.
2. `RESEND_TOKEN` (`re_…`) e `RESEND_FROM` **só na `api`**. Ela envia os e-mails de conta e também os do
   formulário de contato da landing, que chama `POST /contact` da API e entrega na caixa de
   `NEXT_PUBLIC_APP_SUPPORT_EMAIL` ([seção 3.1](#31-marca)), com o `RESEND_FROM` de remetente. Nem a `app`
   nem a `web` leem as duas variáveis.

   Opcional: para o produto saber que um e-mail não chegou, cadastre no Resend o endpoint
   `https://<domínio da api>/webhooks/email` (`email.bounced`, `email.complained`, `email.suppressed`,
   `email.delivered`) e grave o segredo dele em `RESEND_WEBHOOK_SECRET`, na `api`. Use uma conta do Resend por
   fork: o webhook recebe os eventos da conta inteira.
3. `NEXT_PUBLIC_APP_URL` na `api`, apontando para o painel: é a base dos links de redefinição de senha e de
   verificação de e-mail.

Com a Resend configurada, os avisos de segurança da conta (senha, métodos de login, segundo fator e acesso de
navegador novo) ficam ligados. Não há variável própria para eles.

Quando `RESEND_FROM` é só o endereço (`hi@example.com`) e `NEXT_PUBLIC_APP_NAME` está definido, o envio sai
como `Nome <hi@example.com>`. Se `RESEND_FROM` já traz um nome (`Outro <hi@example.com>`), ele é usado como
está. Sem nome configurado, sai o endereço puro.

Depois de configurar, rode o ciclo real uma vez: pedir redefinição, receber, definir a senha nova e entrar.
Detalhes: [`PRE-PRODUCTION.md`](PRE-PRODUCTION.md), itens 3 e 4.

Com a Resend configurada, quem cria a própria conta recebe um e-mail de boas-vindas, uma vez, no idioma da
tela de cadastro (ou no das preferências, se a pessoa já escolheu um): depois de confirmar o e-mail (por código
ou por link) ou no primeiro login com Google, GitHub ou Microsoft. Conta criada pelo admin não recebe, nem conta que entra por link de e-mail. Sem a Resend, nada é
tentado e a confirmação responde como sempre. O e-mail de retorno para quem some fica desligado por padrão; ver
"Ligar o e-mail de retorno a inativos" abaixo.

### 7.2 Stripe (assinaturas)

Só se o produto cobra. Sem as chaves, a cobrança fica desligada e o resto funciona: a aba de cobrança mostra
"em breve", a página de preços da landing mostra "Planos em breve" e as rotas de pagamento respondem
`PAYMENTS_NOT_CONFIGURED`. Com as chaves, os produtos e preços recorrentes da conta aparecem
sozinhos na página de preços, sem editar o dicionário.

O cadastro na conta Stripe sai dos planos do `docs/product/kickoff.json`:

1. Simule com a chave de teste: `pnpm --filter api stripe-setup --api-url=https://api.example.com`. Nada é
   escrito.
2. Repita com `--apply`. O comando cria produtos, preços recorrentes, o webhook e uma configuração do portal, e
   imprime o segredo do webhook.
3. Na conta real, rode de novo com a chave `sk_live_` ou `rk_live_` no terminal, `--apply` e
   `--allow-live-mode`.

Detalhes em [`PAYMENTS.md`](PAYMENTS.md), "Cadastro na Stripe pelo kickoff". Se preferir fazer à mão: crie os
preços recorrentes no Dashboard, configure o Customer Portal (cancelamento, troca de plano, cartão) e registre o
webhook `https://api.example.com/webhooks/payments` na versão de API `2025-09-30.clover`, com os eventos de
[`packages/payments/account-setup.ts`](../packages/payments/account-setup.ts).

Depois, nos dois caminhos:

1. `STRIPE_SECRET_KEY` (`sk_…` ou `rk_…`) e `STRIPE_WEBHOOK_SECRET` (`whsec_…`) **só na `api`**, o único app que as lê.
   Em Production, chave de teste não vende: ver [`PAYMENTS.md`](PAYMENTS.md), "Chave de teste em produção".
2. `NEXT_PUBLIC_PRODUCT_MODE` com o mesmo valor nos três apps, e diferente de `simple`.
3. Ligue os e-mails de cobrança da própria Stripe em Settings → Billing → Customer emails: pagamento falho,
   aviso de fim de teste grátis (7 dias antes), aviso de renovação e cartão vencendo. Aponte o link desses
   e-mails para o Customer Portal. O core não manda e-mail próprio para esses casos. Na sandbox a Stripe só
   envia para membros do time da conta, então o teste com cliente real fica para o modo live.

Passo a passo, verificação e riscos aceitos: [`PAYMENTS.md`](PAYMENTS.md) e
[`PRE-PRODUCTION.md`](PRE-PRODUCTION.md), item 12. Para testar localmente:
`pnpm --filter api dev:with-stripe`.

### 7.3 Arcjet (limite de requisições)

`ARCJET_KEY` (`ajkey_…`) em `api`, `app` e `web`. Sem ela, as rotas públicas de autenticação aceitam
requisições sem limite por IP, incluindo cadastro, redefinição de senha e reenvio de verificação, que disparam
e-mail cobrado na sua conta Resend. A redefinição, o link de acesso e o reenvio mantêm um teto de envios por
conta, que não depende da chave. [`PRE-PRODUCTION.md`](PRE-PRODUCTION.md), item 8.

Um valor sem o prefixo `ajkey_` é tratado como ausente na `api`, que registra um erro no boot, e faz o build
de `app` e `web` falhar. Em `app` e `web`, a chave liga também o bloqueio de bot do proxy: cliente
automatizado recebe 403, e buscadores, previews de link e monitores de disponibilidade passam. Na `web`
isso consulta o Arcjet em toda página, então confira a cota do plano contra o tráfego da landing. Na `api`,
o Shield do Arcjet roda em modo de observação (`DRY_RUN`) nas rotas com limite: registra no painel e não
recusa nada. [`PRE-PRODUCTION.md`](PRE-PRODUCTION.md), item 8, explica quando trocar para `LIVE`.

Localmente, `next start` não tem o IP do cliente e o Arcjet libera a requisição sem decidir. Para ver o
bloqueio funcionando fora da Vercel, suba com `ARCJET_ENV=development`.

### 7.4 Google Analytics

`NEXT_PUBLIC_GA_MEASUREMENT_ID` (`G-…`) em `app` e `web`. Um valor sem o prefixo `G-` é ignorado. Com ele
definido, o banner de consentimento de cookies aparece e nenhuma tag carrega antes da escolha do visitante.
Revise a seção de cookies da política de privacidade: [`PRE-PRODUCTION.md`](PRE-PRODUCTION.md), item 7.

O core já manda quatro eventos de conversão ao GA4: `sign_up` (cadastro, com o parâmetro `method`),
`generate_lead` (mensagem de contato aceita), `begin_checkout` (sessão de checkout criada) e `purchase`
(pagamento confirmado na volta do checkout, com o valor cobrado pela Stripe). Os dois últimos só existem com
a cobrança ligada; ver "Métricas do funil" em [`PAYMENTS.md`](PAYMENTS.md). Para os eventos do seu produto, use o mesmo hook num componente
cliente que esteja abaixo do `AnalyticsProvider` (os layouts raiz de `app` e `web` já o montam):

```tsx
import { useAnalyticsEvent } from "@repo/analytics/events-context";

const trackEvent = useAnalyticsEvent();
trackEvent("share", { content_type: "report" });
```

O `trackEvent` só envia quando o visitante aceitou a medição e há um id do GA configurado; em qualquer outro
caso não faz nada e não lança erro. Nunca passe dado pessoal nos parâmetros (e-mail, nome, id do usuário,
texto digitado): os termos do Google Analytics proíbem. Depois de publicar, marque os eventos de conversão
como eventos principais no GA4: [`PRE-PRODUCTION.md`](PRE-PRODUCTION.md), item 19.

### 7.5 Cloud Storage (upload de arquivo)

Só se o produto usa upload. Exige o plano **Blaze** (forma de pagamento cadastrada), embora o gasto de um MVP
fique na faixa gratuita. Crie o bucket em `us-central1`, `us-east1` ou `us-west1`: fora dessas regiões não
há faixa gratuita.

- `FIREBASE_STORAGE_BUCKET` na `api` e `NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET` no `app`, com o mesmo valor.
- Conceda `roles/storage.objectAdmin` à service account e publique o `storage.rules`.
- Para os anexos de documento, libere o CORS do bucket para a origem do app e aplique
  `storage.lifecycle.json` ([`PRE-PRODUCTION.md`](PRE-PRODUCTION.md) §6). Tipos, tamanho (20 MB) e quantidade
  (10 por registro) mudam num arquivo só: `packages/shared/utils/helpers/attachmentPolicy.ts`.

Sem o bucket, o formulário mostra um campo de URL no lugar do seletor de arquivo e o avatar do perfil não
aparece. Passo a passo: [`PRE-PRODUCTION.md`](PRE-PRODUCTION.md), item 6.

## 8. Referência das variáveis de ambiente

As listas completas por app são os três `.env.example` (`apps/api`, `apps/app`, `apps/web`). A validação
vive em `apps/*/env.ts` e nos `keys.ts` dos pacotes. O que é obrigatório em produção e o que precisa ter o
mesmo valor entre apps está em `scripts/env-doctor/rules.mjs`, e o `pnpm run env:doctor`
([`SETUP.md`](SETUP.md), "Conferir o ambiente") confere os arquivos contra essas regras. A tabela abaixo não
repete todas as variáveis; as demais estão comentadas nos `.env.example`. Uma string vazia sempre conta como
ausente.

Legenda da coluna "Prod": **obrigatória** (sem ela o app não sobe ou uma função central não existe),
**recomendada**, **opcional**.

### Firebase

| Var | Apps | Prod | O que muda | Vazia |
|-----|------|------|------------|-------|
| `FIREBASE_ADMIN_PROJECT_ID` · `FIREBASE_ADMIN_CLIENT_EMAIL` · `FIREBASE_ADMIN_PRIVATE_KEY` | api, app, web | obrigatória | Credencial do servidor. Na `api` é o acesso ao Firestore; em `app` e `web` cria e verifica o cookie de sessão | A `api` não sobe nem faz build. `app` e `web` ficam sem sessão |
| `FIREBASE_PRODUCTION_PROJECT_ID` | api (declarar em Preview e Development) | recomendada | Um preview cujo projeto Firebase é este não sobe | O projeto não é conferido |
| `FIREBASE_WEB_API_KEY` | api | obrigatória | Login, cadastro, confirmação de redefinição de senha e de verificação de e-mail pela API | Cai para `NEXT_PUBLIC_FIREBASE_API_KEY` |
| `NEXT_PUBLIC_FIREBASE_API_KEY`, `_AUTH_DOMAIN`, `_PROJECT_ID`, `_APP_ID` | app, web (`_PROJECT_ID` também na api) | obrigatória | Config do Firebase no browser. `_AUTH_DOMAIN` também entra na CSP | Em desenvolvimento o client cai num app de mentira; login real não funciona |
| `NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID`, `_MEASUREMENT_ID` | app, web | opcional | Completam a config do Firebase no browser. Mesmo valor nas duas | O login funciona sem elas |
| `FIREBASE_STORAGE_BUCKET` | api | opcional | Liga o upload de arquivo | `POST /files` responde `STORAGE_NOT_CONFIGURED`. Cai para `NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET` |
| `NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET` | app | opcional | Mostra o seletor de arquivo e libera o host do bucket na CSP | Formulário com campo de URL |
| `FIRESTORE_EMULATOR_HOST` · `FIREBASE_AUTH_EMULATOR_HOST` · `NEXT_PUBLIC_FIREBASE_AUTH_EMULATOR_HOST` | api, app, web | só em dev | Aponta para os emuladores | Usa o projeto real. **Não defina em produção** |
| `FIREBASE_STORAGE_EMULATOR_HOST` | api | só em dev | Manda o upload para o emulador do Storage | Com os outros emuladores ligados, o upload fica desligado. **Não defina em produção** |
| `NEXT_PUBLIC_FIREBASE_STORAGE_EMULATOR_HOST` | app | só em dev | Mostra o seletor de arquivo sem bucket e libera as imagens do emulador | Vale o bucket real, se houver. **Não defina em produção** |

### URLs e sessão

| Var | Apps | Prod | O que muda | Vazia |
|-----|------|------|------------|-------|
| `NEXT_PUBLIC_API_URL` | app, web | obrigatória | Base do `@repo/sdk` | O front não alcança a API |
| `NEXT_PUBLIC_APP_URL` | api, app, web | obrigatória | Host público do painel: botões "entrar" da web, links dos e-mails de conta, retorno do checkout e do portal da Stripe. No `single`, é o domínio único | E-mails de conta respondem `EMAIL_NOT_CONFIGURED`; cobrança desligada |
| `NEXT_PUBLIC_WEB_URL` | api, app, web | obrigatória | Host da landing: links do painel para contato e privacidade, base do JSON-LD, `sitemap.xml` e `robots.txt`. No `single`, também a origem que as rotas de sessão aceitam | Cai para `VERCEL_PROJECT_PRODUCTION_URL` e depois `localhost:3001` |
| `NEXT_PUBLIC_APP_LAYOUT` | api, app, web | opcional | `split`: landing e painel em domínios próprios. `single`: o domínio da landing também serve o painel. Mesmo valor nos três. Ver "Um domínio só" na seção 5 | `split` |
| `APP_ZONE_URL` | web | obrigatória no `single` | URL de produção do deploy da `app`, destino dos rewrites. Só de servidor, lida no build | No `single`, build com aviso e os caminhos do painel em 404 |
| `NEXT_PUBLIC_DOCS_URL` | web | opcional | Link "Documentação" no header e no footer da web | Link oculto |
| `CORS_ORIGIN` | api | obrigatória | Origens do browser que podem chamar a API, separadas por vírgula | Em produção a API não sobe. Fora dela vale `localhost:3000,3001` |
| `SESSION_COOKIE_DOMAIN` | app, web | obrigatória com subdomínios | Domínio do cookie de sessão compartilhado | Cookie preso a um host; a sessão não passa da web para o painel |
| `SESSION_COOKIE_MAX_AGE_DAYS` | app, web | opcional | Vida do cookie, de 0,0035 a 14 dias | 5 dias |
| `SESSION_ABSOLUTE_MAX_AGE_DAYS` | api, app, web | opcional | Teto da sessão desde o login original; a renovação nunca passa dele | 30 dias, limitado entre a vida do cookie e 90 |
| `VERCEL_PROJECT_PRODUCTION_URL` | api, app, web | automática na Vercel | Base do `metadataBase` | Sem URL absoluta na metadata |

### Produto

| Var | Apps | Prod | O que muda | Vazia |
|-----|------|------|------------|-------|
| `NEXT_PUBLIC_PRODUCT_MODE` | api, app, web | opcional | Interruptor da cobrança. `subscription` liga planos e checkout; `simple` esconde a cobrança. Não muda a navegação. Mesmo valor nos três. Ver [`PAYMENTS.md`](PAYMENTS.md) | `subscription` |
| `ONBOARDING_ENABLED` | app | opcional | `"false"` manda o usuário novo direto ao painel, sem o passo de nome e idioma (com um idioma publicado, o passo de idioma já não aparece) | Onboarding ligado |
| `NEXT_PUBLIC_DEFAULT_LOCALE` | api, app, web | obrigatória quando a lista abaixo não tem `pt-br` | Idioma padrão, também dos e-mails sem idioma gravado (na `api`) | `pt-br` |
| `NEXT_PUBLIC_LAUNCH_LOCALES` | api, app, web | opcional | Idiomas publicados, separados por vírgula. Mesmo valor nos três; lida no build. Ver seção 3.4 | Os três no ar |
| `NEXT_PUBLIC_ORGANIZATION_MEMBERS_ENABLED` | api, app | opcional | `"true"` liga membros e convites: a página "Equipe" e o aceite em `/invite`. Mesmo valor nas duas. Ver "Ligar membros e convites" abaixo | Produto B2C: nenhuma tela nova, rotas de membros em 404 |
| `NEXT_PUBLIC_PRELAUNCH_WAITLIST_ENABLED` | api, web | opcional | `"true"` troca o "Criar conta" da landing pelo formulário da lista de espera e abre `POST /waitlist`. Mesmo valor nas duas. Ver "Ligar a lista de espera" abaixo | Landing como antes; `POST /waitlist` responde `503 WAITLIST_UNAVAILABLE` |
| `SIGNUP_ACCESS_MODE` | api | opcional | Quem cria conta por conta própria: `open`, `invite` (só quem tem convite aberto) ou `closed`. Ver "Restringir quem cria conta" abaixo | `open`, o cadastro aberto |
| `NEXT_PUBLIC_PRIVACY_CONTACT` | web | recomendada | Endereço publicado como canal de privacidade nas páginas legais | As páginas apontam para o formulário de `/contact` |
| `EMAIL_LINK_SIGN_IN_ENABLED` | api | opcional | `"true"` liga o login com link por e-mail. Precisa da Resend, de `NEXT_PUBLIC_APP_URL` e do provedor habilitado no Firebase | Desligado |
| `GITHUB_SIGN_IN_ENABLED` | api | opcional | `"true"` mostra o botão do GitHub e aceita o provedor, que também precisa ser habilitado no Firebase | Desligado |
| `MICROSOFT_SIGN_IN_ENABLED` | api | opcional | `"true"` mostra o botão da Microsoft e aceita o provedor, que também precisa ser habilitado no Firebase | Desligado |
| `PWNED_PASSWORDS_ENABLED` | api | opcional | `"false"` desliga a consulta ao Pwned Passwords ao definir senha. A lista local de senhas comuns continua valendo | Consulta ligada |
| `NEXT_PUBLIC_ENTITY_REQUIRED_FEATURE` | api, app | opcional | Demonstração do bloqueio por plano: criar `entity` exige assinatura com essa feature da Stripe. Mesmo valor nas duas | CRUD sem bloqueio |
| `ENTITY_FREE_LIMIT` | api | opcional | Demonstração de limite por plano: quantas `entity` uma organização mantém sem assinatura | Sem limite |
| `ENTITY_CREDIT_COST` | api | opcional | Demonstração de créditos: quanto cada `entity` criada debita | Não debita |
| `CREDITS_LOW_BALANCE` | api | opcional | Aviso de saldo de créditos baixo: abaixo deste número a pessoa é notificada | Não avisa |
| `NEXT_PUBLIC_COMPANY_LEGAL_NAME`, `NEXT_PUBLIC_COMPANY_DOCUMENT_TYPE`, `NEXT_PUBLIC_COMPANY_DOCUMENT_NUMBER`, `NEXT_PUBLIC_COMPANY_ADDRESS` | web | recomendada | "Quem somos" nas páginas legais ([seção 3.3](#dados-da-empresa-nas-páginas-legais)) | Sem o bloco |
| `NEXT_PUBLIC_DPO_NAME`, `NEXT_PUBLIC_DPO_CONTACT` | web | opcional | Encarregado de dados na política | Só o canal de privacidade |
| `NEXT_PUBLIC_PRIVACY_UPDATED_AT`, `NEXT_PUBLIC_TERMS_UPDATED_AT` | web | recomendada | Data da última atualização de cada documento | Sem a linha de data |

### Marca e SEO

| Var | Apps | Prod | O que muda | Vazia |
|-----|------|------|------------|-------|
| `NEXT_PUBLIC_APP_NAME` | api, app, web | recomendada | Nome do produto em telas, metadata, JSON-LD, e-mails e remetente ([seção 3.1](#31-marca)) | `next-boilerplate` |
| `NEXT_PUBLIC_APP_LOGO_URL` | api, app, web | recomendada | Logo em telas e e-mails; a origem entra na CSP | Ícone genérico em cada superfície |
| `NEXT_PUBLIC_APP_SUPPORT_EMAIL` | api, web, app | obrigatória para o contato | Destino do formulário de contato (na `api`), decide se o formulário aparece (na `web`) e é a linha de suporte no rodapé dos e-mails | Formulário de contato indisponível (`CONTACT_UNAVAILABLE`) e e-mails sem a linha |
| `NEXT_PUBLIC_APP_AUTHOR` · `NEXT_PUBLIC_APP_AUTHOR_URL` | app, web | opcional | Autor e `publisher` da metadata | O nome da marca; sem URL |
| `NEXT_PUBLIC_TWITTER_HANDLE` | app, web | opcional | `twitter:creator` | Sem a tag |

### E-mail, pagamentos, segurança e analytics

| Var | Apps | Prod | O que muda | Vazia |
|-----|------|------|------------|-------|
| `RESEND_TOKEN` · `RESEND_FROM` | api | obrigatória | Envio de e-mail. `RESEND_FROM` é o remetente; o formulário de contato entrega na caixa de `NEXT_PUBLIC_APP_SUPPORT_EMAIL` | Sem recuperação de senha, sem verificação de e-mail, sem formulário de contato |
| `RESEND_WEBHOOK_SECRET` | api | opcional | Segredo do webhook do Resend em `<api>/webhooks/email`: avisa no painel, nos convites e no admin quando um e-mail não chega, e faz o lembrete a inativos pular o endereço | Rota responde `503 EMAIL_NOT_CONFIGURED`; nada é rastreado |
| `CRON_SECRET` | api | opcional | Segredo que o agendador manda em `Authorization: Bearer <segredo>` para `GET /cron/reengagement`, `GET /cron/jobs`, `GET /cron/weekly-digest` e `GET /cron/payment-events` | As rotas respondem `503 CRON_NOT_CONFIGURED` (o resumo semanal sem destinatários e a recuperação de eventos sem as chaves Stripe respondem 200), e a tarefa em segundo plano que falha na primeira tentativa fica pendente, fora da tela do admin |
| `REENGAGEMENT_EMAILS_ENABLED` | api | opcional | `"true"` liga o e-mail de retorno a inativos e mostra o switch na aba de preferências. Ver "Ligar o e-mail de retorno a inativos" | Job responde `503 REENGAGEMENT_UNAVAILABLE`; switch oculto |
| `REENGAGEMENT_INACTIVE_DAYS` | api | opcional | Dias sem entrar até o lembrete (inteiro, 1 ou mais) | 30 dias |
| `WEEKLY_DIGEST_RECIPIENTS` | api | opcional | Endereços separados por vírgula, até 5, que recebem o resumo semanal do produto. Ver "Ligar o resumo semanal" | Nada é enviado; `GET /cron/weekly-digest` responde 200 com `enabled: false` |
| `STRIPE_SECRET_KEY` · `STRIPE_WEBHOOK_SECRET` | api | opcional | Liga a cobrança. Preencha as duas ou nenhuma; prefixo errado derruba o build | Cobrança desligada |
| `BILLING_TEST_KEY_IN_PRODUCTION_ENABLED` | api | opcional | `"true"` deixa Production vender com chave de teste, para demonstração | Production com chave de teste não vende |
| `ARCJET_KEY` | api, app, web | recomendada | Limite de requisições nas rotas públicas e bloqueio de bot no proxy de app e web; prefixo errado derruba o build de app e web e desliga o limite na api (erro no boot) | Sem limite nem bloqueio de bot; a API avisa no boot |
| `NEXT_PUBLIC_GA_MEASUREMENT_ID` | app, web | opcional | Google Analytics com banner de consentimento | Sem analytics nem tag do Google |
| `CSP_ENFORCEMENT_ENABLED` | web | opcional | `"true"` faz a CSP da landing bloquear. Antes, leia [`PRE-PRODUCTION.md`](PRE-PRODUCTION.md), item 10 | A landing só relata as violações |
| `BILLING_CURRENCY_BY_COUNTRY` | api | opcional | Pares `<PAÍS>:<moeda>` (ex.: `BR:brl,US:usd`). Vence o idioma | Cada preço na moeda padrão |
| `BILLING_CURRENCY_BY_LOCALE` | api | opcional | Pares `<idioma>:<moeda>` (ex.: `pt-br:brl,en:usd`) | Cada preço na moeda padrão |
| `BILLING_AUTOMATIC_TAX_ENABLED` | api | opcional | `"true"` liga o Stripe Tax no checkout | Sem cálculo de imposto |
| `BILLING_PROMOTION_CODES_ENABLED` | api | opcional | `"true"` mostra o campo de código promocional no checkout | Campo oculto |
| `BILLING_WITHDRAWAL_DAYS` | api | opcional | Dias (0 a 90) para desistir de uma compra com reembolso; `0` desliga. **A União Europeia pede 14.** | 7 dias |
| `AUTH_SECOND_FACTOR_KEY` | api | opcional | 32 bytes em base64 que ligam a verificação em duas etapas. Guarde num cofre: trocar ou perder tranca quem a ativou | Recurso desligado |
| `SENTRY_DSN` | api, app, web | opcional | Envia erros de servidor e de tela a um Sentry ou compatível; `app` e `web` leem no build | Erros só no log |

### Só de desenvolvimento

`ANALYZE=true` liga o bundle analyzer em `pnpm --filter <app> analyze`. `DEV_ADMIN_EMAIL`,
`DEV_ADMIN_PASSWORD` e `DEV_ADMIN_ALLOW_REAL_PROJECT` só existem para o script de primeiro admin ([seção
9](#9-primeiro-admin-em-produção)).

## 9. Primeiro admin em produção

O cadastro público sempre cria um usuário comum, e a rota que cria admin exige um admin logado. O primeiro
sai de um script, rodado da sua máquina contra o projeto real:

1. No `apps/api/.env` local, esvazie o bloco do emulador e preencha a service account do projeto de
   produção.
2. Rode, passando a senha por variável para ela não ficar no histórico do shell:

   ```bash
   DEV_ADMIN_EMAIL=<email> DEV_ADMIN_PASSWORD=<senha> \
     pnpm --filter api create-dev-admin --allow-real-project
   ```

3. Volte o `.env` local para o emulador.

O script é idempotente: rodar de novo com o mesmo e-mail redefine a senha e confirma o papel de admin. Os
próximos admins podem ser criados pela área admin. Detalhes: [`SETUP.md`](SETUP.md), seção "Primeiro
admin".

## 10. Onde entra o código do produto

- **Domínio do produto vai em `apps/*`.** `packages/*` continua genérico, para que as melhorias do core
  continuem entrando por `git merge upstream/main` sem conflito. As exceções são os pacotes de integração
  (`auth`, `email`, `payments`).
- **Recurso novo segue o CRUD `entity`**: SDK, rota na API com guard e Zod, repositório e mapper do
  Firestore, hooks e telas no app, chaves nos três idiomas. `pnpm crud` gera a estrutura (a skill `/new-crud` monta o arquivo de respostas).
  Cada recurso gerado traz um índice do Firestore a publicar antes de subir a API, e o dado novo entra no
  [`ROPA.md`](ROPA.md).
- **Dado de negócio pertence à organização.** Como `entity`, o recurso novo grava `organizationId` e `userId`
  (quem criou), passa por `requireOrganizationApi` e decide o escopo num helper privado do repositório. Assim um
  fork que um dia ligar membros e convites não precisa migrar nada. O que descreve a pessoa (preferência,
  notificação) continua escopado pelo perfil. Ver "Escopo de dados: organização" em
  [`ARCHITECTURE.md`](ARCHITECTURE.md).
- **Importar e exportar CSV também vem do `entity`.** O que é reaproveitável já está fora dele: leitor e
  gerador de CSV, correspondência de colunas e divisão em pedaços (`apps/app/shared/lib/`), o `FilePicker`,
  o `createManyOnce` do `BaseRepository` e o `stageDebit` de créditos. O recurso novo escreve as colunas e a
  conversão de valores (`entities/(validations)/entityCsv.ts`), a tela, as rotas `import` e `export` e os
  textos.
- **Consulta nova** em repositório: rode `pnpm --filter api test`. Se faltar índice,
  `firestoreIndexes.test.ts` diz qual consulta o pede e imprime o bloco para colar em `firestore.indexes.json`.
  Consulta que ele não conseguiu alcançar só gera aviso no log, com arquivo e linha: acrescente o caso em
  `explicitCases`. O job do CI publica no merge, se
  configurado; sem ele, rode um novo `deploy --only firestore:indexes`.
- **Listagem com busca no servidor** declara os campos pesquisáveis em
  `apps/api/(shared)/lib/searchable-fields.mjs`. Se a coleção já tem registros, grave os termos deles com
  `pnpm --filter api migrate --rerun=202612251339-fill-search-terms` e repita com `--apply` (num projeto real,
  também `--project=<id>`).
- **Coleção que vence** grava `expiresAt` no repositório e ganha entrada em `fieldOverrides`, no mesmo arquivo. O
  teste `firestoreRetention.test.ts` cobra a política ou uma exceção justificada. O prazo entra na tabela "Prazos de
  retenção declarados" da [`ROPA.md`](ROPA.md).
- **Origem externa nova** (uma API de terceiro, um CDN de imagem) precisa entrar na CSP do proxy do app
  correspondente (`apps/app/proxy.ts`, `apps/web/proxy.ts`), ou o browser bloqueia. A origem que faltar aparece no log
  da API, numa linha `csp-violation`.
- **O `entity` de exemplo** pode ficar como referência ou ser removido. Se remover, apague as quatro camadas
  juntas (as pastas estão no [README](../README.md#-crud-de-referência)). Depois rode `pnpm unused` e limpe o que
  aparecer. Se apagar um app inteiro, tire também a entrada dele em `workspaces` no `knip.jsonc`.

### Ligar um recurso aos poucos

Declare a primeira chave em `packages/sdk/src/types/feature-flag/registry.ts` e escreva o nome e a descrição nos três
idiomas. Os dois textos chegam ao navegador de qualquer pessoa, então não ponha neles nome de cliente nem segredo.
Proteger a rota, esconder a entrada, prazo e remoção estão em "Chaves de recurso", em
[`ARCHITECTURE.md`](ARCHITECTURE.md). Não reaproveite o nome de uma chave apagada: o valor salvo volta junto.

### Ligar membros e convites

Toda conta comum já pertence a uma organização em que é a dona, e o `entity` já é escopado por ela. Um fork B2C
não precisa fazer nada: a organização tem uma pessoa só e não aparece na interface. Para um produto B2B:

1. Defina `NEXT_PUBLIC_ORGANIZATION_MEMBERS_ENABLED="true"` na `apps/api` e na `apps/app` e refaça o deploy das
   duas. O menu ganha "Equipe", onde o dono e os administradores da organização convidam por e-mail, listam e
   removem membros, e quem não é o dono pode sair.
2. Configure a Resend e `NEXT_PUBLIC_APP_URL` na `apps/api` (seção 7.1). Sem isso, convidar responde
   `503 EMAIL_NOT_CONFIGURED`.
3. Troque a cópia se "Equipe" não for o nome certo para o produto: as chaves estão em
   `apps.app.pages.common.organization`, `apps.app.pages.invitation` e `routes.platform.organization`
   (`packages/internationalization`). Código e URL continuam `organization`.
4. A validade do convite (7 dias), o teto de 20 pendentes e o intervalo de 60 s entre reenvios são constantes em
   `apps/api/(shared)/lib/organization-invitation.ts`. Se mudar a validade, mude também o "7 dias" da cópia do
   e-mail (`email.actionLink.actions.organizationInvitation`) e da página da equipe.

O dono não sai, não é removido e não exclui a conta enquanto houver membros. Para isso, ele transfere antes a
propriedade a um membro, pelo item "Tornar dono" da tabela da equipe, e passa a membro.
Para delegar convites e remoções sem transferir, o dono usa "Tornar administrador da organização" na mesma
tabela, e desfaz com "Tornar membro comum".
Desligar a variável depois de ter membros não desfaz a equipe; remova os membros antes. Pendências de
infraestrutura em [`PRE-PRODUCTION.md`](PRE-PRODUCTION.md), item 16.

### Ligar a lista de espera

Para um produto que ainda não abriu, a landing pode juntar e-mails em vez de cadastrar contas:

1. Defina `NEXT_PUBLIC_PRELAUNCH_WAITLIST_ENABLED="true"` na `apps/api` e na `apps/web` e refaça o deploy das
   duas. O hero da home e o `/pricing` mostram o formulário (e-mail e caixa de consentimento desmarcada); o header
   diz "Entrar na lista" e os botões de plano levam ao formulário. A página `/sign-up` continua no ar e continua
   criando conta, só sai dos chamados (para fechar, veja "Restringir quem cria conta"). Ligar só a web deixa o formulário respondendo "A lista de espera não está aberta no momento".
2. Configure a Resend e `NEXT_PUBLIC_WEB_URL` na `apps/api`. Cada inscrição nova recebe um e-mail com o link para
   sair (`/<idioma>/waitlist/leave`). Sem os dois, a inscrição é gravada e o e-mail não sai, e a pessoa só consegue
   sair pelo canal de privacidade.
3. Defina `ARCJET_KEY` (seção 7.3). Cada inscrição nova gasta um envio da Resend, e o formulário é público.
4. O texto da caixa de consentimento tem versão. Se mudar `apps.web.pages.waitlist.form.consent` em
   `packages/internationalization`, troque também `WAITLIST_CONSENT_VERSION` em `apps/api/(shared)/lib/waitlist.ts`,
   no mesmo commit: é ela que diz qual texto cada inscrito aceitou.
5. No lançamento: exporte o CSV na home do admin, mande o aviso, apague a coleção `waitlistEntry` (console do
   Firebase ou `firebase firestore:delete waitlistEntry --recursive`) e desligue a variável. A saída pelo link
   continua funcionando com a variável desligada.

### Restringir quem cria conta

`SIGNUP_ACCESS_MODE`, só na `apps/api`, decide quem vira usuário por conta própria:

| Valor | Quem cria conta | Tela `/sign-up` (app e web) |
|-------|-----------------|-----------------------------|
| vazio ou `open` | qualquer pessoa | o formulário de sempre |
| `invite` | quem tem convite aberto para aquele e-mail, do admin ou de uma organização (esta com membros ligados) | o formulário, com a explicação do convite |
| `closed` | ninguém | aviso de cadastro fechado e botão de entrar |

A regra vale para e-mail e senha e para o login social. Quem já tem conta entra em qualquer modo, e o admin
continua criando e convidando usuário. Um valor diferente desses fecha o cadastro e registra um erro na subida
da API.

1. A lista de espera não fecha o cadastro, e fechar o cadastro não liga a lista. No pré-lançamento use as duas:
   `NEXT_PUBLIC_PRELAUNCH_WAITLIST_ENABLED="true"` e `SIGNUP_ACCESS_MODE="closed"` (ou `invite`). Com a lista
   ligada, a tela de cadastro oferece o link para ela. Na app em `split`, o link depende de
   `NEXT_PUBLIC_WEB_URL`.
2. Em `invite`, todo dono de organização pode trazer gente. Com os membros desligados, só o admin convida.
3. Em `invite`, configure a Resend e `NEXT_PUBLIC_APP_URL` na `apps/api`. Sem eles nenhum convite sai. O
   `pnpm run env:doctor` aponta o que falta.
4. Para abrir o cadastro, esvazie a variável e refaça o deploy da API.

O que a chave pública do Firebase ainda permite está em [`PRE-PRODUCTION.md`](PRE-PRODUCTION.md), item 32.

Para pré-venda, crie um Payment Link no painel da Stripe e troque o `href` do botão do CTA final da home
(`apps/web/app/[locale]/(home)/components/cta.tsx`) por ele. Não há código de cobrança para isso no core: o
pagamento acontece na página da Stripe e a conciliação é manual até o produto abrir.

### Ligar o e-mail de retorno a inativos

Um job diário manda um lembrete a quem passou do limite de dias sem entrar, no máximo um por período de
inatividade: só volta a receber depois de entrar de novo e sumir outra vez. Todo lembrete leva um link de
descadastro que funciona sem login (`/<idioma>/email-preferences/unsubscribe` na landing), e a aba de
preferências da conta mostra e altera a mesma opção.

1. Registre a base legal no registro 14 da [`ROPA.md`](ROPA.md) antes de ligar. Quem nunca mexeu na opção conta
   como inscrito. Se o fork escolher consentimento em vez de legítimo interesse, troque `!== false` por `=== true`
   em `resolvePreferences` (`apps/api/(shared)/lib/account-avatar.ts`).
2. Gere o segredo (`openssl rand -hex 32`) e cadastre `CRON_SECRET` na `apps/api` da Vercel. O
   `apps/api/vercel.json` já agenda a rota para as 12h UTC, e a Vercel manda o cabeçalho sozinha quando a variável
   existe. Outro agendador serve, desde que chame `GET /cron/reengagement` com `Authorization: Bearer <segredo>`.
3. Resend, `NEXT_PUBLIC_APP_URL` e `NEXT_PUBLIC_WEB_URL` na `apps/api`. Sem a URL da landing não há link de
   descadastro, e a rota responde `503 REENGAGEMENT_UNAVAILABLE` em vez de mandar e-mail sem saída.
4. `REENGAGEMENT_EMAILS_ENABLED="true"` na `apps/api` e, se quiser, `REENGAGEMENT_INACTIVE_DAYS`.

Cada execução lê só quem cruzou o limite nos últimos 7 dias e manda no máximo 50 e-mails: a Resend gratuita
permite 100 por dia, divididos com os códigos de login. Quem sobra entra na execução do dia seguinte. Quem já
estava inativo antes de ligar o job não recebe nada, para não abrir com uma leva de endereços frios. O teto é a
constante `REENGAGEMENT_MAX_SENDS_PER_RUN` em `apps/api/(shared)/lib/lifecycle-emails.ts`; troque quando pagar a
Resend.

O botão do e-mail leva à home do painel: `NEXT_PUBLIC_APP_URL/{locale}` no `split` e
`NEXT_PUBLIC_APP_URL/{locale}/dashboard` no `single` (`apps/api/(shared)/lib/lifecycle-email-delivery.ts`).
Pendências de infraestrutura em [`PRE-PRODUCTION.md`](PRE-PRODUCTION.md), item 23.

### Ligar o resumo semanal

Cada endereço da lista recebe um e-mail com os números da semana que fechou, ao lado dos da semana anterior:
cadastros, assinaturas novas, compras avulsas, receita de assinaturas por moeda e entradas na lista de espera.
As seções de cobrança e de lista de espera só aparecem quando o recurso está ligado no produto. O e-mail leva só
totais e um link para o painel do admin.

1. `WEEKLY_DIGEST_RECIPIENTS="voce@seudominio.com,outra@seudominio.com"` na `apps/api`. O limite é de 5
   endereços. O excedente e os endereços inválidos são ignorados, e o log registra quantos foram.
2. `CRON_SECRET`, Resend com domínio verificado e `NEXT_PUBLIC_APP_URL` na `apps/api`. Se o produto não é em
   português, também `NEXT_PUBLIC_DEFAULT_LOCALE`.
3. Registre os destinatários no registro 4 da [`ROPA.md`](ROPA.md).

O `apps/api/vercel.json` chama `GET /cron/weekly-digest` todo dia às 11h UTC. Na segunda o e-mail sai; nos outros
dias a rota vê que a semana já foi enviada e não faz nada. Se a chamada de segunda falhar ou o provedor recusar o
envio, a do dia seguinte tenta de novo com a mesma semana. Quem liga o recurso, ou acrescenta um endereço, no meio
da semana recebe a última semana fechada na execução seguinte.

A semana fecha em UTC, de segunda 00:00 a segunda 00:00. Quatro limites dos números:

- A contagem da lista de espera só inclui quem continua inscrito na hora do envio, então o valor de uma mesma
  semana pode cair de um e-mail para o outro.
- Perfis excluídos continuam na contagem de cadastros.
- Uma fatura que o webhook entrega depois do envio só aparece na coluna da semana anterior do e-mail seguinte.
- A receita soma toda fatura paga que chega pelo webhook, sem impostos e sem descontar reembolsos. Uma fatura avulsa
  criada à mão no Dashboard da Stripe entra na conta, como na home do admin.

A marca de envio fica na coleção `weeklyDigest`, um documento por destinatário, com o hash do endereço como id.
Se a Resend aceita o e-mail e a gravação da marca falha em seguida, o resumo da mesma semana pode chegar de novo no
dia seguinte; o log registra `weekly-digest-mark-failed` quando a API percebe a falha.
Tirar um endereço da variável não apaga o documento dele. Se o fork precisa apagar, o id é o SHA-256 do endereço
em minúsculas. Pendências de infraestrutura em [`PRE-PRODUCTION.md`](PRE-PRODUCTION.md), item 31.

### Tarefas em segundo plano

A confirmação da lista de espera e o e-mail de boas-vindas viram um documento na coleção `job`. A primeira
tentativa roda logo depois da resposta. Se falhar, `GET /cron/jobs` tenta de novo, com esperas de 5 minutos,
30 minutos, 2 horas e 12 horas, até 5 tentativas. O que esgota aparece em `/admin/jobs` por 30 dias, com um botão
para tentar de novo. Os concluídos são apagados depois de 7 dias pelo próprio cron, sem depender de TTL.

Tudo isso depende de `CRON_SECRET`. Sem ele, a falha temporária do provedor deixa a tarefa pendente para sempre, e
`/admin/jobs` não mostra os pendentes. O mesmo vale para a repetição pelo admin: se falhar de novo, a linha não
volta para a tela.

O `apps/api/vercel.json` agenda a rota uma vez por dia (13h UTC), o que o plano Hobby da Vercel aceita. Nessa
agenda, cada nova tentativa espera a execução do dia seguinte, e uma falha persistente leva cerca de 4 dias para
aparecer como falha. Para repetir de hora em hora no Hobby, existe o Vercel Schedules (beta, cota de 5.000
execuções por período para o time inteiro):

```json
{
  "schedules": {
    "background-jobs": {
      "schedule": "0 * * * *",
      "path": "/cron/jobs",
      "requestMethod": "GET"
    }
  }
}
```

Quem adotar o trecho tira o item `/cron/jobs` de `crons` no mesmo deploy, senão a rota roda em dobro. A Resend
guarda a chave de idempotência por 24 horas. A documentação dela não diz se um pedido que falhou é repetido com a
mesma resposta dentro dessa janela; se for, as 5 tentativas de hora em hora podem falhar todas. Confira isso antes
de encurtar a agenda.

Um tipo de tarefa do produto entra em quatro passos:

1. Acrescente o membro em `JobType` (`packages/sdk/src/types/job/job.ts`).
2. Declare os dados em `JobPayloads` (`apps/api/(shared)/lib/jobs/types.ts`). Guarde só ids, nunca e-mail ou token.
3. Escreva o handler e registre em `apps/api/(shared)/lib/jobs/handlers.ts`. Ele pode rodar mais de uma vez para
   a mesma tarefa, então precisa conferir o estado antes de agir.
4. Acrescente o nome em `typeLabels` (`translations/apps/app/pages/admin/backgroundJobs.ts`), nos três idiomas.

A tarefa é criada com `jobQueue.enqueue` e executada com `after(() => jobQueue.run(id))`. Se ela trata de uma
pessoa com conta, `subjectId` tem de ser o uid dela: é por ele que a exclusão de conta apaga as tarefas. Pendências de
infraestrutura em [`PRE-PRODUCTION.md`](PRE-PRODUCTION.md), item 27.

### Desligar o feedback do painel

O item "Enviar feedback" vem ligado. Para esconder, troque o retorno de `isFeedbackEnabled` para `false` em
`packages/shared/utils/helpers/feedback.ts`. Somem os dois itens de menu, `/admin/feedback` responde 404 e o
`POST /feedback` responde `503 FEEDBACK_UNAVAILABLE`. Exportação e exclusão de conta continuam tratando o que já
foi gravado.

O envio grava o caminho da página, com os ids. Se o produto puser token ou dado pessoal no caminho, mascare-o em
`apps/app/shared/lib/feedbackPage.ts` antes de abrir para usuários.

### Avisar o usuário: um tipo de notificação novo

O sino do painel comum mostra avisos que o servidor grava para o dono da conta. O core traz catorze tipos:
boas-vindas, cinco de cobrança, seis da organização (convite aceito, membro removido, propriedade
transferida, membro que saiu, papel de administrador dado e papel retirado) e dois de uso (limite do plano
perto e saldo de créditos baixo). Um tipo do produto entra em cinco passos:

1. Acrescente o nome em `NOTIFICATION_TYPES` e os parâmetros dele em `NotificationParamsByType`
   (`packages/sdk/src/types/notification/notification.ts`). O TypeScript passa a recusar a emissão com
   parâmetro errado.
2. Escreva título e corpo nos três idiomas em
   `packages/internationalization/translations/apps/app/shared/notifications.ts`, dentro de `types`. Use
   `{nomeDoParametro}` para interpolar. O teste `apps/app/__tests__/notificationCopy.test.ts` falha se o
   tipo existir no contrato e faltar no dicionário.
3. Declare nível (`info`, `warning`, `error`) e, se houver, o destino em `notificationPresentation`
   (`apps/app/shared/lib/notifications.ts`). O destino é um caminho sem locale montado a partir dos
   parâmetros; o documento nunca guarda URL.
4. No ponto do servidor onde o evento acontece, chame `emitNotificationQuietly` de
   `apps/api/(shared)/lib/notifications.ts` com o id do perfil dono e um `dedupeKey` estável (o id do
   evento, do pedido, do registro). A mesma chave nunca gera dois avisos. Use `emitNotification` quando a
   falha ao gravar deve interromper o produtor. Quando o evento se repete legitimamente entre as mesmas
   pessoas e não há id de evento estável, deixe o `dedupeKey` de fora, como fazem os tipos da organização.
   Se o texto nomeia quem agiu, grave só o id do perfil em `actorUserId` e escreva `{name}` no texto: o
   `GET /notifications` resolve o nome atual na leitura (`displayName`, senão o e-mail) e a interface usa
   `unknownActor` ("Um membro") quando a conta não existe mais. O nome nunca é gravado.
5. Nada a fazer na exportação nem na exclusão de conta: as notificações do titular já entram nas duas,
   com os parâmetros. Se um parâmetro carregar dado pessoal, ele segue o mesmo caminho.

O texto nunca é gravado no documento, então mudar a copy vale também para os avisos que já existem. Uma
notificação de um tipo que o build não conhece mais aparece com o texto genérico (`fallback`).

### Marcar um link para saber de onde vêm os cadastros

Acrescente `utm_source` (e, se quiser, `utm_medium` e `utm_campaign`) ao endereço que você divulga, por exemplo
`https://seuproduto.com/?utm_source=newsletter&utm_campaign=lancamento`. A home do admin mostra cadastros e inscrições
na lista de espera por origem, em 7, 30 ou 90 dias. Sem UTM, o produto guarda só o domínio do site de onde a pessoa
veio. Não coloque dado pessoal nesses parâmetros: eles são gravados no perfil e saem na exportação da conta.

## 11. Conferência antes de abrir para usuários

Com os três apps no ar:

- [ ] `pnpm run env:doctor --production --connection`, com um `.env.production-check` por app (seção 6),
      termina sem erro. Apague os três arquivos em seguida.
- [ ] A [conferência do produto no ar](delivery/README.md#conferência-do-produto-no-ar) termina sem 🔴
      reprovado e sem 🔒 no item 2.4.
- [ ] Uma leitura direta do Firestore com a chave pública responde **403**
      ([`SECURITY.md`](SECURITY.md), seção "Verificar que o furo está fechado").
- [ ] Cadastro, login com e-mail e login com Google funcionam no domínio de produção.
- [ ] Ao entrar pela landing, o painel abre já logado (sessão compartilhada).
- [ ] O ciclo de redefinição de senha chega por e-mail e funciona até o fim.
- [ ] O formulário de contato entrega na caixa do `NEXT_PUBLIC_APP_SUPPORT_EMAIL`.
- [ ] Nome, logo e ícones do produto aparecem no painel, na landing e nos e-mails; nenhum
      `next-boilerplate` à vista.
- [ ] Política de privacidade e termos reescritos para o produto.
- [ ] Dados da empresa, encarregado e datas preenchidos e conferidos nas páginas legais
      ([seção 3.3](#dados-da-empresa-nas-páginas-legais)).
- [ ] Se cobra: um checkout em modo de teste chega ao painel como assinatura ativa, e o evento aparece
      entregue no Dashboard da Stripe. Em Production isso pede a chave e o segredo de webhook de teste mais
      `BILLING_TEST_KEY_IN_PRODUCTION_ENABLED="true"`. Depois, volte aos valores reais e esvazie a variável.
- [ ] O primeiro admin entra em `/admin`.
- [ ] Proteção da `main` ligada no GitHub.

Depois, percorra o [`PRE-PRODUCTION.md`](PRE-PRODUCTION.md) inteiro. Ele traz os passos de console, DNS e
painel que nenhum teste cobra, com o comando de verificação de cada um.

Por último, a [etapa de entrega](delivery/README.md): segurança, infra, qualidade e documentação, com
relatório versionado. Sem ela o produto não é entregue.

## 12. Mapa dos arquivos que o fork altera

| Arquivo | Por quê | Seção |
|---------|---------|-------|
| `package.json` (raiz) | Nome (`pnpm fork:setup`) | [1](#preparar-o-fork) |
| `README.md` | Substituído pelo [modelo da casa](templates/README.template.md) (`pnpm fork:setup`) | [1](#readme-do-produto) |
| `apps/web/public/showcase/*`, `apps/e2e/showcase/shots.ts` | Vídeo e GIF do produto, e a lista de telas capturadas para eles | [Etapa de entrega, parte 4](delivery/04-documentation.md) |
| `license.md` | Copyright do produto | [1](#1-criar-o-repositório-do-produto) |
| `.firebaserc` | Projeto Firebase padrão (`pnpm fork:setup --firebase-project`, ou use `--project`) | [4](#4-projeto-firebase) |
| `apps/app/app/favicon.ico`, `icon.png`, `apple-icon.png` | Ícones do painel | [3.2](#32-ícones-imagens-e-cores) |
| `apps/web/app/[locale]/icon.png`, `apple-icon.png` | Ícones da landing | [3.2](#32-ícones-imagens-e-cores) |
| `apps.web.pages.home.meta.description` (3 idiomas) | Frase da imagem social da landing, gerada por `opengraph-image.tsx` | [3.2](#32-ícones-imagens-e-cores) |
| `packages/email/brand.ts` | Cores dos e-mails | [3.2](#32-ícones-imagens-e-cores) |
| `packages/design-system/styles/globals.css` | Cores do tema | [3.2](#32-ícones-imagens-e-cores) |
| `apps/e2e/visual/references/` | Imagens de referência do playground, refeitas depois da troca de marca | [3.2](#32-ícones-imagens-e-cores) |
| `packages/internationalization/translations/apps/web/pages/*` | Textos da landing, preços e contato | [3.3](#33-textos) |
| `packages/internationalization/translations/apps/web/pages/legal/*` | Política de privacidade e termos | [3.3](#33-textos) |
| `packages/internationalization/translations/packages/email/*` | Textos dos e-mails | [3.3](#33-textos) |
| `packages/sdk/src/types/feature-flag/registry.ts`, `translations/apps/app/pages/admin/featureFlags.ts` | Chaves de recurso do produto | [10](#ligar-um-recurso-aos-poucos) |
| `packages/shared/utils/helpers/feedback.ts` | Desligar o feedback do painel | [10](#desligar-o-feedback-do-painel) |
| `firestore.indexes.json` | Índices e retenção das coleções novas do produto | [10](#10-onde-entra-o-código-do-produto) |
| `apps/app/proxy.ts`, `apps/web/proxy.ts` | Origens externas novas na CSP | [10](#10-onde-entra-o-código-do-produto) |
| `packages/sdk/src/types/notification/notification.ts`, `translations/apps/app/shared/notifications.ts`, `apps/app/shared/lib/notifications.ts` | Tipos de notificação do produto | [10](#avisar-o-usuário-um-tipo-de-notificação-novo) |
| Painel da Vercel dos três projetos | Todas as variáveis de produção | [6](#6-vercel), [8](#8-referência-das-variáveis-de-ambiente) |

O que **não** precisa mudar: `firestore.rules` (o `deny-all` vale para qualquer produto), `firebase.json`,
`turbo.json`, `biome.jsonc`, `.github/workflows/ci.yml` e os `vercel.json`.
