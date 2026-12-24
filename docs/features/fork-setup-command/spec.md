---
id: fork-setup-command
title: Preparar o fork com um comando
status: done
value: alto
effort: M
audience: dx
area: [scripts, docs, package.json]
mode: ambos
depends_on: []
contends_on: [package.json]
feature: fork-setup-command
updated: 2026-12-24
---

# Preparar o fork com um comando

> **Resumo**
> - **O quê:** um comando aplica o `kickoff.json` ao repositório recém-clonado: nome, README, projeto Firebase, remoto
>   do core e os `.env` de desenvolvimento.
> - **Por quê:** começar um produto hoje exige seguir passos manuais em cinco seções do guia, e um passo esquecido deixa
>   o nome ou o projeto Firebase do core dentro do produto.
> - **Status:** `done` · valor alto · esforço M · dx
> - **Próximo passo:** nenhum; entrega conferida, falta o merge

## Problema

O kickoff descreve o produto, mas o que ele grava são documentos. O repositório continua com o nome do starter de
origem, o README do boilerplate e o projeto Firebase do core. A pessoa transcreve à mão para os `.env` o que já respondeu
no formulário.

O risco maior está no `.firebaserc`. Enquanto ele aponta para o projeto do core, um deploy sem `--project` tenta publicar
regras no projeto errado.

## O que já existe no repo

Linhas conferidas em `766163d1`.

- `docs/FORKING.md:172` e `:188`: tabela de resíduos e troca do README pelo modelo da casa.
- `docs/FORKING.md:220`: cópia manual dos três `.env.example`.
- `docs/FORKING.md:446-452`: valores locais do domínio único, que mudam por app e hoje são digitados à mão.
- `package.json:9`: `"name": "next-forge"`. `.firebaserc:3`: `default` no projeto do core.
- `.claude/skills/spec-audit/SKILL.md:220`: o fechamento de spec usa esse `name` para distinguir o core de um fork. O
  comando pode usar o mesmo sinal, e o core precisa continuar com esse nome.
- `.claude/commands/kickoff.md:207`: o `/kickoff` lista as variáveis a configurar e não grava nenhuma.
- `scripts/kickoff/validate.mjs:110`: a validação do `kickoff.json` contra o schema, reaproveitável.
- `scripts/kickoff/documents.mjs:95`: os recursos do core que o formulário oferece. Três deles são ligados ou desligados
  só por variável (onboarding, organizações e link por e-mail, este também no console do Firebase); os outros dependem de
  credencial ou de console.
- `docs/templates/README.template.md`: o modelo do README, com marcadores `{{ASSIM}}`. A maioria não tem resposta no
  kickoff.
- **Lacuna:** nada leva as respostas do kickoff para os arquivos do repositório. O id do projeto Firebase nem é
  perguntado no formulário, e `NEXT_PUBLIC_DEFAULT_LOCALE` não aparece em nenhum `.env.example`.

Parte dos resíduos não depende do produto: `tsup.config.ts`, que aponta para um arquivo inexistente, as dependências
`@clack/prompts` e `commander` sem uso, e `engines.node` em `>=18` com o `.nvmrc` em `22.12.0`. Isso deve ser corrigido no
core uma vez, não limpo por cada fork.

## Evidência de mercado

- Os 5 starters lidos têm comando de início (next-forge, create-t3-app, Epic Stack, `nextjs/saas-starter`, Makerkit).
  3 de 5 criam o `.env`; 2 de 5 limpam resíduos. Nenhum foi confirmado trocando o README.
- next-forge e create-t3-app geram um projeto novo. Epic Stack e Makerkit preparam um repositório que já existe, o caso
  daqui.
- Fontes (coletadas em 2026-12-23): <https://www.next-forge.com/docs/setup/installation> ·
  <https://create.t3.gg/en/installation> ·
  <https://raw.githubusercontent.com/epicweb-dev/epic-stack/main/remix.init/index.mjs> ·
  <https://raw.githubusercontent.com/nextjs/saas-starter/main/lib/db/setup.ts> ·
  <https://makerkit.dev/docs/next-supabase-turbo/installation/clone-repository>

**Reabertura.** [`brand-config`](../brand-config/spec.md) deixou o comando fora do corte porque "o script
só vale depois que o roteiro estiver estável". O tema volta com dois fatos novos: o roteiro está escrito, e o
`kickoff.json` virou um contrato validado por schema.

## Proposta: corte de MVP

- [ ] O comando mostra a lista de mudanças antes de gravar e pede confirmação.
- [ ] Troca o nome do pacote da raiz e o projeto padrão do `.firebaserc`; não mexe no `version`, que é a versão do core.
- [ ] O id do projeto Firebase é informado por quem roda, porque o kickoff não o tem. Sem ele, o comando aplica o resto e
      avisa que o `.firebaserc` ainda aponta para o core.
- [ ] Troca o README pelo modelo da casa, com nome, frase e modo de uso preenchidos, e lista os marcadores que sobraram.
      Um README que o fork já trocou não é tocado.
- [ ] Cria os três `.env` de desenvolvimento, apontados para os emuladores, com nome, modo de cobrança, arranjo dos apps,
      idioma e os recursos que se ligam por variável. No domínio único, as URLs locais saem com os valores desse arranjo.
- [ ] Lista os recursos escolhidos que ainda pedem credencial ou passo em console, sem inventar valor.
- [ ] Nunca sobrescreve um `.env` existente.
- [ ] Confere se há um remoto apontando para o core e mostra o comando para criá-lo quando falta.
- [ ] Rodar de novo só aplica o que ainda falta.
- [ ] Recusa rodar no repositório do próprio core.
- [ ] Uma opção, desligada por padrão, esvazia `specs/features/` das specs herdadas do core. Ela só remove os arquivos que
      aparecem na lista de mudanças confirmada e preserva as specs do produto.
- [ ] O core deixa de carregar os resíduos que não dependem do produto.

### Fora do corte

- Cores, ícones e paleta de e-mail: ficam para uma spec própria, `brand-apply-command`, ainda não escrita neste backlog.
- Conta e projeto em serviço externo (Firebase, Vercel, Stripe).
- Apagar `docs/features/` ou o changelog do core: cada arquivo apagado vira conflito nas atualizações seguintes.
- Remover do código módulos que o produto não usa.
- Perguntar o projeto Firebase no formulário do kickoff: mudaria a versão do contrato, que também é lido fora deste
  repositório.

## Impacto por camada

| Camada | Impacto |
|--------|---------|
| `packages/sdk` · `apps/*` | nenhum em execução |
| Raiz | script novo, limpeza dos resíduos genéricos |
| `docs` | o guia de fork troca os passos manuais pelo comando |
| `.claude` | o `/kickoff` passa a sugerir o comando no passo de identidade |
| Infra/env | nenhuma variável nova |

## Riscos e trade-offs

- `package.json`, README e `.firebaserc` já divergem do core em todo fork; o comando não cria conflito novo na
  atualização. A opção de esvaziar `specs/features/` cria: uma spec apagada no fork e alterada no core conflita no merge.
  Por isso ela é desligada por padrão e o comando avisa.
- Depois da troca de nome, o `name` deixa de indicar que o repositório veio do core sem preparo. A segunda execução
  precisa continuar funcionando no fork e a recusa precisa continuar valendo no core. Um clone novo tem o mesmo nome do
  core, então o `/analyze` precisa de um segundo sinal para separar os dois, como a presença do `kickoff.json` ou o
  endereço do `origin`.
- Um `kickoff.json` incompleto deixa campos vazios. O comando precisa listá-los em vez de inventar valor.
- A proposta `environment-doctor`, em outra branch, diagnostica o ambiente; esta escreve os arquivos. As duas devem ler a
  mesma lista de variáveis, e as duas alteram o `package.json` da raiz, então não rodam em paralelo.

## Sinais de pronto

- Num clone novo com `kickoff.json` preenchido, um comando seguido de `pnpm install`, `pnpm emulators`, `pnpm seed` e
  `pnpm dev` abre o painel com o nome do produto.
- O campo `name` do `package.json` não é mais `next-forge`, e o id do projeto do core não aparece no `.firebaserc`.
- A segunda execução informa que não há mudança.
- Com um `.env` já preenchido num dos apps, o arquivo sai idêntico e o comando diz que o manteve.
- No repositório do core, o comando termina com erro e não altera nenhum arquivo.

## Perguntas em aberto

Nenhuma. A opção de esvaziar `specs/features/` entrou no corte, desligada por padrão, pela recomendação da proposta.

## Conferência da entrega

Conferido em 2026-12-24, na branch `feat/fork-setup-command`. PR: pendente de merge.

| Item do corte | Evidência |
|---------------|-----------|
| Lista antes de gravar e confirmação | `scripts/fork-setup/cli.mjs:274` e `:287` |
| Nome do pacote e projeto padrão do `.firebaserc`, sem tocar no `version` | `scripts/fork-setup/plan.mjs:288` e `:223` |
| Id do Firebase informado por quem roda, com aviso quando falta | `scripts/fork-setup/plan.mjs:223` |
| README no modelo da casa, com marcadores listados e README do fork intocado | `scripts/fork-setup/plan.mjs:247` |
| Três `.env` de desenvolvimento, nos dois arranjos | `scripts/fork-setup/plan.mjs:57` e `:202` |
| Recursos que pedem credencial ou console | `scripts/fork-setup/plan.mjs:180` |
| `.env` existente nunca sobrescrito | `scripts/fork-setup/cli.mjs:216` e `:252` |
| Remoto do core | `scripts/fork-setup/plan.mjs:340` |
| Segunda execução sem mudança | `scripts/fork-setup/cli.mjs:351` |
| Recusa no core | `scripts/fork-setup/cli.mjs:329` |
| Opção que remove as specs herdadas, desligada por padrão | `scripts/fork-setup/cli.mjs:116` e `:317`; `plan.mjs:308` |
| Resíduos genéricos fora do core | `tsup.config.ts` removido; `package.json:49` |

**`/test`:** 18 critérios aprovados, nenhum reprovado, 1 não verificado (a versão do Node no deploy da Vercel).
Detalhe em [`test/report.md`](test/report.md).

**Deriva:** nenhuma no corte. Fora dele, os testes de `scripts/` entraram no gate do CI (`turbo.json:34`).

**Pendência de infra:** nenhuma. Conferir a versão do Node no primeiro deploy da Vercel.
