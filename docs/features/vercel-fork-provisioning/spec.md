---
id: vercel-fork-provisioning
title: Projetos e variáveis da Vercel por comando
status: done
value: médio
effort: M
audience: dx
area: [scripts, docs]
mode: ambos
depends_on: []
contends_on: [package.json, pnpm-workspace.yaml, pnpm-lock.yaml, turbo.json]
feature: vercel-fork-provisioning
updated: 2026-12-24
---

# Projetos e variáveis da Vercel por comando

> **Resumo**
> - **O quê:** um comando cria os três projetos do fork na Vercel e envia a cada um as variáveis que aquele app lê.
> - **Por quê:** publicar um produto novo exige montar três projetos e preencher à mão mais de cem entradas, muitas
>   repetidas, em que um valor diferente entre dois apps quebra o login ou a cobrança.
> - **Status:** `done` · valor médio · esforço M · dx
> - **Próximo passo:** abrir a PR e provar numa conta real (item 26 do `PRE-PRODUCTION.md`)

## Problema

Cada fork vira três projetos na Vercel. A pessoa cria um por um, acerta a pasta raiz e copia variáveis entre telas.
Algumas precisam ser iguais nos três apps, outras só podem existir na API, e as de emulador não podem ir para produção.

O guia descreve esses cuidados, mas nada os confere. Um host de emulador esquecido deixa o login funcionando e o perfil
sem ser encontrado, como o próprio guia avisa.

## O que já existe no repo

Contagens e linhas conferidas em `766163d1`.

- `docs/FORKING.md:465-493`: criação manual dos três projetos, com a pasta raiz de cada um, Node 22 e a ordem do
  primeiro deploy.
- `docs/FORKING.md:599-671`: tabela de variáveis, com os apps que leem cada uma. Está incompleta: 14 nomes que os
  `.env.example` publicam não aparecem nela, entre eles `AUTH_SECOND_FACTOR_KEY`, `SENTRY_DSN` e os quatro `BILLING_*`.
- `docs/FORKING.md:368`: o aviso sobre o bloco do emulador e o id de projeto de demonstração em produção.
- `docs/FORKING.md:405-433`: o que muda nas variáveis e nos domínios no arranjo `single`.
- `apps/api/.env.example`, `apps/app/.env.example` e `apps/web/.env.example`: 43, 32 e 34 variáveis. São 109 entradas para
  60 nomes diferentes, e 31 desses nomes se repetem em dois ou três apps.
- `apps/*/env.ts` e os `keys.ts` dos pacotes: validação na subida, app por app. Não comparam um app com o outro.
- `apps/{api,app,web}/vercel.json`: já definem o `ignoreCommand` e, na API, o cron. O comando não precisa mexer neles.
- `docs/delivery/02-infra-hardening.md:23-36`, item 2.1: exige segredo marcado como sensível e só no projeto que o usa.
- `.gitignore:64`: `.env*` já deixa fora do Git qualquer arquivo local com esse prefixo.
- **Lacuna:** o repositório diz quem lê cada variável, mas em texto e em arquivos de exemplo. Nada usa isso para
  configurar a Vercel.

## Evidência de mercado

Páginas da Vercel relidas em 2026-12-23.

- A API cria um projeto informando a pasta raiz, o framework e o repositório Git.
- A API grava variáveis em lote e, com `upsert`, atualiza as que já existem. A resposta traz em `failed` as que não
  entraram.
- Variável sensível (a documentação atual chama de "Secret") não pode ser lida depois de gravada. O comando consegue
  regravar, não comparar.
- No CLI, `vercel link --repo` liga o repositório aos projetos, e `vercel link add` pode criar projetos para os apps que
  detecta. O CLI cobre parte da criação; o que falta nele é saber quais variáveis vão para cada app. A escolha entre CLI e
  API fica para o `/analyze`.
- Prevalência: na descoberta que originou esta spec, entre cinco starters lidos, só o Epic Stack provisionava hospedagem,
  e em outro provedor. Essa leitura não foi refeita aqui. Nenhum starter que faça isso na Vercel foi encontrado: é aposta
  interna, justificada por repetir o trabalho a cada fork.
- Fontes: <https://vercel.com/docs/rest-api/projects/create-a-new-project> ·
  <https://vercel.com/docs/rest-api/projects/create-one-or-more-environment-variables> ·
  <https://vercel.com/docs/environment-variables/sensitive-environment-variables> ·
  <https://vercel.com/docs/cli/link> ·
  <https://raw.githubusercontent.com/epicweb-dev/epic-stack/main/remix.init/index.mjs>

## Proposta: corte de MVP

O comando configura só o ambiente de produção.

- [ ] A pessoa preenche um arquivo local de produção, fora do Git, com cada valor escrito uma vez só.
- [ ] Sem opção nenhuma, o comando mostra o que criaria e o que enviaria a cada projeto, sem exibir valor de segredo.
- [ ] Com a opção de aplicar, cria os projetos que faltam com a pasta raiz certa e envia a cada um só as variáveis que o
      app lê. Projeto que já existe é reaproveitado, e rodar de novo atualiza os valores.
- [ ] Segredos vão marcados como sensíveis.
- [ ] Recusa variável de emulador, endereço `localhost` e o id de projeto de demonstração do Firebase
      (`demo-next-boilerplate`) antes de qualquer chamada à Vercel.
- [ ] Não envia o que é só de desenvolvimento nem o que a própria Vercel define, como `VERCEL_PROJECT_PRODUCTION_URL`.
- [ ] Aponta variável obrigatória vazia antes de enviar qualquer coisa. Opcional vazia não é enviada e aparece na lista.
- [ ] Se parte do envio falhar, lista as que faltaram e termina com erro.
- [ ] Cobre os arranjos `split` e `single`. No `single`, exige `APP_ZONE_URL` na `web`.

### Fora do corte

- Ambiente de Preview: pede valores próprios, e copiar os de produção seria um risco. O item 2.1 da entrega já exige
  valores separados.
- Disparar o deploy, comprar ou apontar domínio e mexer em DNS.
- Apagar variável ou projeto.
- Ler de volta o que está na Vercel para comparar valores.
- Outros provedores de hospedagem.
- Criar o projeto Firebase ou as chaves dos serviços.

## Impacto por camada

| Camada | Impacto |
|--------|---------|
| `packages/sdk` | nenhum |
| `apps/api` · `apps/app` · `apps/web` | nenhum em execução |
| `packages/*` | nenhum em execução |
| Raiz | script novo e um mapa de qual app lê qual variável |
| `docs` | seções 6 e 8 do `FORKING.md`, com a tabela completada |
| Infra/env | um token da Vercel na máquina de quem roda, nunca no repositório |

## Riscos e trade-offs

- O arquivo local reúne todos os segredos do produto num lugar. O nome dele precisa começar com `.env` para o `.gitignore`
  atual cobrir, e o guia deve mandar apagá-lo ou guardá-lo num cofre.
- O mapa de variáveis envelhece se ninguém o cobrar. Um teste comparando com os `.env.example` evita isso. A tabela do
  guia não serve de fonte, porque já está incompleta.
- A spec `environment-doctor`, também `proposed` e ainda na branch `feat/environment-doctor`, precisa do mesmo mapa e das mesmas regras de produção (obrigatória vazia,
  endereço local, emulador). Quem vier primeiro cria, e a outra reaproveita. As duas alteram o `package.json` da raiz,
  então não devem rodar em paralelo.
- `APP_ZONE_URL` é a URL de produção do projeto da `app`, que pode não existir antes da primeira execução. O `/analyze`
  precisa dizer como a pessoa obtém esse valor.
- `FIREBASE_ADMIN_PRIVATE_KEY` tem quebras de linha. Se o comando mudar o formato dela, o build da API falha.
- A API da Vercel muda de versão, e o comando prende o fork a esse provedor, que já é o do core.
- A Vercel acessa o GitHub pelo aplicativo dela, que só vê os repositórios liberados e precisa estar instalado na
  organização, quando houver uma. Sem essa permissão, a ligação do projeto ao repositório pode falhar, e a mensagem deve
  dizer o que instalar.

## Sinais de pronto

- Numa conta sem projetos, o comando deixa três projetos com a pasta raiz certa e as variáveis de cada app.
- Rodar de novo com um valor trocado atualiza esse valor e não duplica projeto.
- As chaves da Stripe e da Resend aparecem só no projeto da API, marcadas como sensíveis.
- Um arquivo com host de emulador preenchido é recusado antes de qualquer chamada.
- Sem a opção de aplicar, nada muda na Vercel e nenhum segredo aparece na saída.

## Perguntas em aberto

Nenhuma. A pergunta sobre o ambiente de Preview foi resolvida pela recomendação da proposta: só produção no corte.

## Conferência da entrega

Conferido em 2026-12-24 na branch `feat/vercel-fork-provisioning`. PR: pendente de merge.
Os caminhos abaixo são relativos a `scripts/vercel-provision/`.

| Item do corte | Evidência |
|---------------|-----------|
| Arquivo local, fora do Git, com cada valor uma vez | `cli.mjs:11`, `.env.example`, `.gitignore:64` da raiz |
| Sem opção, só mostra, sem valor de segredo | `cli.mjs:78`, `cli.mjs:156` |
| `--apply` cria o que falta, reaproveita e atualiza | `vercel.mjs:164`, `vercel.mjs:209`, `plan.mjs:212` |
| Segredos marcados como sensíveis | `plan.mjs:218`, `variables.mjs:49` |
| Recusa emulador, `localhost` e projeto de demonstração antes da rede | `plan.mjs:7`, `plan.mjs:10`, `plan.mjs:43` |
| Não envia desenvolvimento nem o que a Vercel define | `variables.mjs:46`, `variables.mjs:52` |
| Obrigatória vazia aponta antes; opcional vazia aparece na lista | `plan.mjs:69`, `plan.mjs:152` |
| Falha parcial lista o que faltou e sai com erro | `vercel.mjs:212`, `cli.mjs:187` |
| `split` e `single`, com `APP_ZONE_URL` no `single` | `plan.mjs:89`, `variables.mjs:56` |

`/test`: 16 critérios aprovados e 5 sem verificação, porque dependem de conta real. A API da Vercel foi simulada.

Deriva: o comando ganhou `--only`, `--team` e `--repo`, exige a Resend, recusa o par incompleto do bucket de upload e
fixa o Node 22. A spec não pedia nada disso. O corte não perdeu item.

Pendências de infra: item 26 de `docs/PRE-PRODUCTION.md`.
