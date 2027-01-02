---
description: Leva um fork da ideia ao backlog. Lê o que o formulário visual do `pnpm kickoff` salvou em docs/product/ (produto, domínio, telas, marca e prompt de design) ou um dossiê de validação já pronto (docs/product/research/, founder/), pergunta o que faltar, ajuda a levar o design ao Claude Design, valida o modo de uso (`split` ou `single`) e gera as specs do MVP em specs/features/, em ordem de dependência. Não escreve código nem commita.
argument-hint: "[vazio | --refine produto|dominio|telas|marca | --specs]"
allowed-tools: Agent, AskUserQuestion, Read, Write, Edit, Grep, Glob, Bash, Skill
---

# /kickoff

Entrada: **$ARGUMENTS**

Você é o orquestrador do **kickoff de um fork**: a pessoa acabou de criar o repositório do produto e tem uma
ideia. O kickoff tem duas metades:

1. **Visual, no navegador.** `pnpm kickoff` abre um formulário em `http://localhost:3010` com sete etapas
   (Produto, Mercado e preço, Recursos e regras, Domínio, Telas, Marca, Revisar) e uma pré-visualização ao vivo. A
   etapa Recursos e regras começa perguntando como o produto roda (landing e painel separados ou tudo num endereço
   só). A pré-visualização mostra o diagrama das entidades, a galeria de telas e a paleta aplicada nos temas claro
   e escuro. O botão Salvar
   grava `docs/product/kickoff.json` e quatro documentos gerados a partir dele: `PRODUCT.md`, `DOMAIN.md`,
   `SCREENS.md` e `DESIGN-PROMPT.md`. O design de cada tela (PNG, JPG, WebP ou HTML exportado) é arrastado
   para o quadro da tela e vai para `docs/product/screens/`.
2. **Este comando, no Claude Code.** Lê o que foi salvo, ou um dossiê de validação já pronto
   (`docs/product/research/`, `founder/`), completa as lacunas com perguntas e gera o backlog do produto.

Código do formulário: [`scripts/kickoff/`](../../scripts/kickoff/). O `kickoff.json` é a fonte; os `.md` são
regenerados a cada salvamento (`pnpm kickoff:render` regenera sem abrir o navegador). O formato do
`kickoff.json` é o contrato [`scripts/kickoff/kickoff.schema.json`](../../scripts/kickoff/kickoff.schema.json)
(versão 4): o servidor e o `kickoff:render` recusam arquivo fora dele e dizem o caminho do campo. Arquivos das
versões 1, 2 e 3 são migrados ao abrir, e os das versões 1 e 2 entram como `split` não confirmado. Ao editar
`monetization.plans`, preserve a `lookupKey` de cada plano: ela liga o plano ao preço na Stripe.

## Regras de escrita

Regra em [`.claude/rules/writing-skills.md`](../rules/writing-skills.md): estilo `caveman` nas mensagens deste
comando (sem fixar o modo na sessão) e `humanizer` antes de gravar specs. Repita a regra no prompt de todo
subagent.

## Passo 0 — Onde estamos

1. Se o repositório é o próprio core (o `README.md` é o do `next-boilerplate` e não há `docs/product/`),
   avise que o kickoff é para forks e pergunte se é só um teste. Num teste, use
   `KICKOFF_PRODUCT_DIR=.context/kickoff` para não gravar em `docs/product/` do core.
2. Sem `docs/product/kickoff.json`: pergunte (`AskUserQuestion`) se deve subir o formulário agora. Com o
   "sim", rode `pnpm kickoff` em segundo plano, diga a URL e **pare**: o próximo passo é a pessoa preencher e
   salvar. Ela volta rodando `/kickoff` de novo.
3. Com o arquivo: leia o `kickoff.json` e os quatro `.md`. Se `$ARGUMENTS` traz `--refine <etapa>`, vá direto
   ao Passo 1 só daquela etapa. Com `--specs`, faça antes a subseção "Modo de uso" do Passo 1 se
   `appLayout.confirmed` for `false`, e então siga para o Passo 4. Nos dois casos, faça antes os itens 4 e 5.
4. **Dossiê.** Liste com `find founder -type f` e `find docs/product/research -type f -name '*.md'` (no modo
   teste, `research/` fica dentro de `KICKOFF_PRODUCT_DIR`). Não use `Glob`, `rg --files -g` nem `git ls-files`:
   `founder/` costuma estar no `.gitignore`, e busca que respeita o `.gitignore` devolve zero arquivos. Pasta que
   não existe conta como vazia. Com pelo menos um arquivo em qualquer das duas, há dossiê: diga isso e mostre o
   inventário numa tabela (pasta, arquivo, o que cobre segundo a tabela do Passo 1; subpasta como `founder/panel/`
   ocupa uma linha só, com a contagem de arquivos). Leia os arquivos que a tabela
   do Passo 1 usa. Guarde a lista: ela vai para o Passo 2.0 e para o Passo 4. Pasta vazia não conta; sem arquivo
   nas duas, siga o fluxo sem dossiê. Dossiê sem `kickoff.json` não muda o item 2: o dossiê é lido quando a pessoa
   voltar com o arquivo salvo.
5. **Versionar `founder/`.** Só num fork, com `founder/` não vazio e a linha `/founder/` ainda no `.gitignore`:
   rode `gh repo view --json visibility -q .visibility` (se falhar, a visibilidade é "desconhecida") e pergunte
   (`AskUserQuestion`) se deve versionar `founder/`, avisando que `numbers.json` e `cfo.md` têm custo e margem e
   que o repositório precisa ser privado. Recomendação: versionar quando `PRIVATE`, `INTERNAL` ou desconhecida;
   manter ignorado quando `PUBLIC`. Com o "sim", localize o bloco pelo conteúdo, nunca por número nem contagem de
   linhas: apague a linha que é exatamente `/founder/` e o parágrafo de comentário colado
   acima dela: todas as linhas seguidas que começam com `#`, subindo até a primeira que não começa com `#` (linha
   em branco ou outra regra). Apague o parágrafo inteiro só se alguma linha dele citar `founder`; se nenhuma
   citar, apague só a linha `/founder/`. Mostre o trecho antes de apagar. Confira com `git check-ignore -v founder/<um arquivo>`: sem saída, está
   versionável; com saída, ela diz qual regra ainda ignora a pasta, e você para e mostra. No core (modo teste do
   item 1), nunca edite o `.gitignore`: diga o que faria e siga.

## Passo 1 — Lacunas

Confira, e transforme o que faltar em perguntas (no máximo quatro por rodada, cada uma com a sua
recomendação como primeira opção):

- produto: nome, frase, problema, público e o que fica fora do MVP;
- mercado e preço: `monetization.models` vazio ou sem nenhum plano em `monetization.plans`; `product.pricing`
  ainda com texto livre (proponha os planos a partir dele e, com o "sim", apague o texto); `credits` ou
  `freemium` dependem das specs `usage-credits` e `plan-usage-limits` enquanto não forem entregues; `ads` não
  tem suporte no core; `validation.verdict` igual a `stop` ou `pivot` merece uma pergunta antes de gerar specs;
- domínio: entidade sem papel, relação apontando para entidade que não existe, regra de negócio que cita algo
  que não é entidade;
- telas: entidade sem tela de lista ou formulário, tela sem rota, tela sem estado de erro;
- recursos: `product.mode` igual a `simple` (cobrança desligada) com algum modelo pago em `monetization.models`,
  modelo `subscription`, `one_time` ou `credits` sem `features.payments` ligado, organizações citadas nas regras sem
  o recurso ligado.

O modo de uso não entra nesta lista: ele é a última pergunta do passo, na subseção "Modo de uso".

Com dossiê (Passo 0.4), uma lacuna coberta por um arquivo da tabela abaixo **não vira pergunta**: liste-a em
"respondido pelo dossiê", com o arquivo, e siga. O campo do `kickoff.json` fica como está (copiar para o
formulário é decisão da pessoa); as specs citam o arquivo no Passo 4. Continuam sendo perguntas, com ou sem
dossiê: `validation.verdict` igual a `stop` ou `pivot`, as lacunas de domínio, de telas e de recursos, e o modo de
uso.

| Lacuna | Coberta por (qualquer um existindo) |
|--------|-------------------------------------|
| produto: nome, frase, problema, público, fora do MVP | `founder/idea.md`, `founder/one-pager.md`, `founder/summary.md`, `founder/business-plan.md` |
| mercado: concorrência, países, palavras-chave | `docs/product/research/**/*.md`, `founder/competitors.md`, `founder/marketing.md` |
| preço: modelos e planos | `founder/pricing.md`, `founder/offer.md` |
| marca: tom, voz, cor, tipo | `founder/brand.md` |

### Completar o domínio

No formulário, a pessoa descreve cada entidade só pelo **nome** (em português) e pelo **papel no sistema**.
Campos, tipos e relações são opcionais lá, e o diagrama já liga com linha tracejada as entidades que um papel
menciona (`inferMentions` em `scripts/kickoff/documents.mjs`). Para cada entidade sem campos, proponha a
partir do nome, do papel, das regras de negócio e das telas:

- `codeName`: o nome de código em inglês, no singular (`Agendamento` → `booking`), que vira coleção, rota e
  tipo no slice `entity`;
- `fields`: nome, tipo (um dos `FIELD_TYPES`), obrigatoriedade e observação. Sem `id`, `createdAt`,
  `updatedAt` nem dono: o padrão `entity` do repo já os traz;
- `relations`: confirme cada menção tracejada e escolha a cardinalidade (`1-n`, `n-1`, `n-n`, `1-1`); acrescente
  as que o papel implica sem citar;
- `access`: quem lê e escreve (`owner`, `organization`, `admin`, `public`).

Mostre a proposta numa tabela por entidade e peça confirmação **numa pergunta só** (aceitar tudo, que é a
recomendação; ajustar uma entidade; ou abrir a etapa Domínio no formulário e editar lá). Com o "sim", grave no
`kickoff.json` e marque `"inferred": true` nas entidades que você completou.

### Modo de uso

1. Faça esta pergunta por último no Passo 1, depois de gravar as outras respostas e rodar `pnpm kickoff:render`: a
   contagem de módulos depende das telas, das entidades e do recurso de organizações. Rode o `pnpm kickoff:render`
   também no `--specs`, sem outras respostas: um `PRODUCT.md` gerado antes da versão 3 não tem o bloco do item 2.
2. Leia o bloco "Como o produto roda" do `docs/product/PRODUCT.md`. A linha "Recomendação do kickoff" é a regra de
   `recommendAppLayout` (`scripts/kickoff/documents.mjs`): até três módulos na área do usuário e organizações
   desligadas recomenda `single`; o resto, `split`. Não recalcule à mão.
3. Com `appLayout.confirmed` igual a `true`, não pergunte. Liste "modo de uso: `<valor>`, validado em
   `<confirmedAt>`". Se a recomendação atual for outra, diga isso numa linha, com o motivo, sem perguntar.
4. Sem confirmação, `AskUserQuestion` com duas opções: a recomendada primeiro, com "(recomendado)" e o motivo; a
   outra depois. A descrição de cada opção traz os endereços, os deploys e onde ficam as telas do usuário, do
   `APP_LAYOUTS` correspondente. Do modo atual, eles estão no bloco do `PRODUCT.md`; do outro, leia o objeto em
   `scripts/kickoff/documents.mjs`.
5. Com a resposta, grave no `kickoff.json`
   `"appLayout": { "value": "<escolha>", "confirmed": true, "confirmedAt": "<date +%F>" }` e rode
   `pnpm kickoff:render`. Confira que o `PRODUCT.md` diz "validado em".
6. Se a pessoa não escolher (dispensar a pergunta ou pedir para decidir depois), não grave nada e siga. O Passo 4
   para no item 0.

O formulário aberto não desfaz essa gravação: ao salvar, o servidor mantém a validação do disco enquanto a pessoa
não trocar o modo no formulário. Trocar o modo lá desfaz a validação, e o próximo `/kickoff` pergunta de novo.

### Gravar

Grave as respostas **no `kickoff.json`** (nunca só nos `.md`, que são regenerados) e rode
`pnpm kickoff:render`. Se a pessoa preferir responder no formulário, diga em qual etapa e espere.

## Passo 2 — Design

0. Antes do prompt de design, a marca precisa de posicionamento. Sugira rodar o pacote `founder-*` nesta
   ordem (todas gravam em `founder/`, na raiz; ignorado no core, e o fork decide no Passo 0.5): `founder-board` (a ideia se sustenta?),
   `founder-competitors`, `founder-consumer` (painel de compradores e objeções), `founder-brand` (nome,
   voz, promessa, brief de cor e tipo), `founder-pricing` e `founder-offer` (preço e oferta, que alimentam
   os planos da Stripe), `founder-cfo` (custos e margem), `founder-marketing` (posicionamento e canais,
   que alimentam a copy da landing), `founder-ops`, `founder-launch` (o teste barato com lista de espera ou
   pré-venda e a contagem até abrir) e, por último, `founder-plan`, que junta tudo. Traga
   para o `kickoff.json` a promessa, a voz, o brief de cor e tipo, os planos em `monetization.plans`
   (`unitAmount` na menor unidade da moeda, como na Stripe: `4990` em BRL é R$ 49,90) e as palavras-chave em
   `market.keywords`. Pule a skill cuja saída já existe em `founder/` (ou cuja etapa o `PRODUCT.md` já
   responde) e diga qual pulou e por quê. Se todas existem, não sugira nenhuma. Só sugere: quem decide rodar
   é a pessoa. Trazer para o `kickoff.json` vale para a saída das skills que rodarem agora; o que já estava no
   dossiê segue a regra do Passo 1 (fica onde está e é citado nas specs).

   | Skill | Saída que prova que já rodou |
   |-------|------------------------------|
   | `founder-board` | `founder/board.md` |
   | `founder-competitors` | `founder/competitors.md` |
   | `founder-consumer` | `founder/panel/results.md` |
   | `founder-brand` | `founder/brand.md` |
   | `founder-pricing` | `founder/pricing.md` |
   | `founder-offer` | `founder/offer.md` |
   | `founder-cfo` | `founder/cfo.md` |
   | `founder-marketing` | `founder/marketing.md` |
   | `founder-ops` | `founder/ops.md` |
   | `founder-launch` | `founder/launch.md` |
   | `founder-plan` | `founder/business-plan.md` |

   `founder/numbers.json` não prova nada: várias skills gravam nele.
1. Se alguma tela não tem design anexado, mostre o caminho do `docs/product/DESIGN-PROMPT.md` e explique o
   ciclo: copiar o prompt (botão "Copiar prompt de design" na etapa Revisar), colar no Claude Design,
   exportar cada tela e arrastar para o quadro dela na etapa Telas. O formulário salva o arquivo e atualiza
   o `SCREENS.md` sozinho.
2. Para o Claude Design desenhar com os componentes do próprio repo, a pessoa pode sincronizar o
   `@repo/design-system` com um projeto de design system de lá pela skill `/design-sync`, quando ela
   estiver disponível na conta. Quem inicia é a pessoa; este comando só sugere. O Claude Design avulso
   (`claude.ai/design`) fecha em 14/12/2026 e passa a viver dentro do Claude; se o link do formulário parar de
   abrir, use o Claude direto.
3. Design pendente não bloqueia: as specs saem com "Design: pendente" e a tela entra quando chegar.
4. Com design anexado, abra cada imagem (o `Read` mostra a imagem) e anote, por tela, os componentes e os
   estados que aparecem. Isso vai para a spec correspondente no Passo 4.
5. Aplique a marca quando `brand.primaryColor` ou `brand.radius` estiver fora do padrão, ou quando a pessoa
   tiver um arquivo local de logo quadrado (pergunte o caminho). Rode `pnpm kickoff:brand [--logo <arquivo>]`,
   que sem terminal só mostra o plano. Apresente o plano, peça o "sim" com `AskUserQuestion` e só então
   repita com `--yes`: é mudança de código do fork. Cor recusada vira pergunta com a proposta do comando;
   grave a escolha em `brand.primaryColor` no `kickoff.json`, rode `pnpm kickoff:render` e repita. Se o
   Claude Design devolveu tokens de cor, a cor principal vai para o `kickoff.json`; os neutros continuam
   manuais, pela seção 6 de [`docs/DESIGN.md`](../../docs/DESIGN.md). No fim, rode `pnpm check`.
6. Ao anotar cada tela, confira o design contra o gate da seção 5 do `docs/DESIGN.md` (específico, estados,
   conteúdo real, um elemento vence). O que falhar vira nota na spec, não motivo para travar.

## Passo 3 — Identidade e configuração

Monte, a partir do `PRODUCT.md`, a lista do que configurar seguindo o
[`FORKING.md`](../../docs/FORKING.md) §3 e §8: `NEXT_PUBLIC_APP_NAME`, `NEXT_PUBLIC_APP_LOGO_URL`,
`NEXT_PUBLIC_PRODUCT_MODE` (cobrança ligada com `subscription`, desligada com `simple`),
`NEXT_PUBLIC_DEFAULT_LOCALE` (vem de `product.defaultLocale`),
`NEXT_PUBLIC_LAUNCH_LOCALES` (vem de `market.launchLocales`, separados por vírgula, o mesmo valor em `api`,
`app` e `web`) e as variáveis de cada recurso ligado. Do bloco
"Como o produto roda" do `PRODUCT.md`, traga `NEXT_PUBLIC_APP_LAYOUT` com o valor escolhido, o significado de
`NEXT_PUBLIC_APP_URL` naquele modo (no `split`, o endereço do painel; no `single`, o domínio único, na `api` e na
`app`) e os projetos de deploy. No `single`, aponte o item 25 do `docs/PRE-PRODUCTION.md`. Sugira primeiro o `pnpm fork:setup` (opções em [`FORKING.md`](../../docs/FORKING.md) §1, "Preparar o fork"):
ele grava nos `.env` de desenvolvimento nome, logo, cobrança, arranjo, idioma e os recursos que se ligam por
variável, e lista o que pede credencial ou console. Com o comando sugerido, a lista fica com o que ele não
cobre: credenciais, variáveis de produção e projetos de deploy. Não rode o comando por conta própria.

Mostre como lista; **não grave `.env`** (pode conter segredo e é por ambiente).

## Passo 4 — Specs do MVP

0. **Modo de uso validado.** Sem `appLayout.confirmed` igual a `true` no `kickoff.json`, pare aqui e diga: o modo
   de uso ainda não foi validado, e as specs dependem dele (onde cada tela mora, quantos domínios, quais
   variáveis). Para validar, rode `/kickoff` e responda a pergunta do modo, ou `/kickoff --specs`, que faz a
   pergunta antes de seguir.
1. **Specs que já existem.** Liste `specs/features/*.md` (id e status do frontmatter) e `docs/features/*/spec.md`
   (entregues). Passe a lista ao agente com a regra: o id de uma spec de módulo é o `codeName` da entidade em
   kebab-case ou o slug do fluxo; há colisão quando o id já existe ou quando uma spec existente cita a mesma seção
   de `docs/product/SCREENS.md`. Numa colisão o agente **não grava**: devolve a colisão no retorno.

Acione o subagent **`estrategista-produto`** no modo **spec dirigida**, com:

- os quatro documentos de `docs/product/` e as anotações de design do Passo 2;
- com dossiê, a lista de arquivos do Passo 0.4 e a lista "respondido pelo dossiê" do Passo 1;
- a lista de specs existentes do item 1;
- o modo de uso validado (`appLayout.value`) e a regra de onde cada tela mora: tela `app` no Painel do usuário
  (barra lateral) em `split` ou na Área do usuário (cabeçalho de site, início em `/{locale}/dashboard`) em
  `single`; tela `admin` no `/admin` nos dois; tela `web` na landing. Cada spec diz a área de cada tela. Segmento
  de rota novo na área do usuário entra em `APP_ZONE_LOCALE_SEGMENTS` (`packages/next-config/app-layout.ts`), nos
  dois modos ([`FORKING.md`](../../docs/FORKING.md) §5, "Rota nova no painel");
- `market.countries` e `market.keywords` para as specs de landing e SEO, e `monetization` para a de preços;
- a instrução explícita de que **isto é um fork**: specs do domínio do produto são esperadas aqui (a regra
  "genérico no core" vale só para o repositório do boilerplate);
- o corte: **uma spec por módulo** (uma entidade com as telas dela, ou um fluxo que atravessa entidades), mais
  as specs transversais que o produto pedir (marca aplicada, cópia da landing, páginas legais com os dados da
  empresa);
- a ordem: identidade primeiro; entidades na ordem das relações (quem é referenciado vem antes); fluxos
  depois das entidades que usam. Isso vira o `depends_on`;
- o padrão do repo: entidade que é CRUD simples cita o `/new-crud` (slice `entity`) no impacto por camada;
  cada spec cita a seção dela em `docs/product/SCREENS.md` e o arquivo de design em `docs/product/screens/`;
- status `proposed`, bloco Resumo no topo ([`specs/reference/TEMPLATE.md`](../../specs/reference/TEMPLATE.md)) e
  `specs/BACKLOG.md` regravado com a ordem.

Para cada colisão devolvida, `AskUserQuestion`: atualizar a spec existente com o que mudou no `docs/product/`
(recomendado quando o status é `proposed` ou `approved`) ou manter como está. Spec `in-progress` ou entregue
(`docs/features/*/spec.md`) só aceita manter; diga isso. Com "atualizar", acione o agente de novo só para essas
specs, editando o arquivo existente.

**Specs de entrega.** Com as specs do MVP gravadas, rode `pnpm delivery:specs`. Ele cria as cinco specs da etapa
de entrega (`launch-security`, `launch-infra`, `launch-quality`, `launch-docs`, `launch-legal`): a primeira
depende de todas as specs do MVP e cada uma das outras depende da anterior, então elas só entram na fila com o
produto pronto. Acrescente-as ao fim do `specs/BACKLOG.md`, numa seção "Entrega". Rodar de novo, depois de
incluir specs no MVP, só atualiza a dependência da primeira.

Depois, triagem com `AskUserQuestion`: aprovar o lote inteiro, entrega incluída (recomendado), aprovar só as
primeiras N, ou revisar uma a uma. Aprovar é trocar `status` para `approved` no frontmatter **e** no bloco Resumo.

### Sem ninguém no teclado

Quem chama este passo de uma sessão automática (a graduação de uma ideia, uma etapa do board) não tem como
responder às perguntas. Nesse caso: exija `appLayout.confirmed` igual a `true`, porque o modo de uso continua
sendo decisão de uma pessoa; em colisão, mantenha a spec existente e registre; grave as specs do MVP e as de
entrega como `approved` só se quem chamou disse que a aprovação já foi dada, senão `proposed`; e devolva a lista
de decisões tomadas no lugar das perguntas.

## Passo 5 — Fechar

Mostre: specs criadas e a ordem, o que segue pendente de design, o modo de uso validado, a lista de configuração
do Passo 3 e o
próximo comando. Se o `name` do `package.json` da raiz ainda for `next-forge` e o `origin` não for o do core,
lembre do `pnpm fork:setup`:

```
/analyze <primeira-spec>     # ou /cycle para rodar a fila sem acompanhar
```

## Regras

- **Não escreva código** fora do Passo 2.5 (tokens, com o "sim"). Fora de `docs/product/`, `specs/` e dos
  arquivos do Passo 2.5, o único que este comando edita é o `.gitignore` do fork, no Passo 0.5 e com o "sim".
  Não crie branch, não commite, não pushe
  ([`.claude/rules/git-commits.md`](../rules/git-commits.md)).
- `docs/product/` é versionado no fork: é a definição do produto. Imagem pesada de design (acima de alguns MB)
  vale comprimir antes de anexar.
- O formulário escuta só em `127.0.0.1` e recusa escrita vinda de outra origem. Não o exponha na rede.
