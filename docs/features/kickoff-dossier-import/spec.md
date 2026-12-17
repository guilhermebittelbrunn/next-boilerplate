---
id: kickoff-dossier-import
title: O /kickoff reconhece um dossiê de validação pronto e escreve as specs a partir dele
status: done
value: médio
effort: M
audience: dx
area: [.claude/commands, .claude/agents, .claude/skills, docs]
mode: ambos
depends_on: [kickoff-market-fields]
contends_on: [.claude/commands/kickoff.md, .claude/agents/estrategista-produto.md, .gitignore]
feature: kickoff-dossier-import
updated: 2026-12-17
---

# O /kickoff reconhece um dossiê de validação pronto e escreve as specs a partir dele

> **Resumo**
> - **O quê:** quando o fork chega com `docs/product/` preenchido por fora (o `kickoff.json`, `screens/`, `research/`
>   e `founder/` na raiz), o `/kickoff` reconhece o dossiê, pula o que já está respondido e vai direto às lacunas e às
>   specs; o `estrategista-produto` lê a pesquisa e os números ao escrever as specs de landing, SEO, preços e marca.
> - **Por quê:** hoje o `/kickoff` só lê o `kickoff.json` e os quatro `.md` gerados; a pesquisa de mercado, os números
>   e o veredito feitos antes do fork ficam no disco sem ninguém ler.
> - **Status:** `done` (fechada na branch em 2026-12-17; em `main` pela PR #96, `39ea92b`) · valor médio · esforço M · dx
> - **Próximo passo:** nenhum nesta spec. A `kickoff-market-fields`, da qual esta depende, entrou na mesma PR com o
>   código inteiro, mas não fechou: o `/test` dela segue bloqueado por um defeito no formulário

## Problema

Quem valida a ideia antes de abrir o fork chega com um dossiê: pesquisa de mercado, preço, SEO, marca, decisão, telas e
os números das skills `founder-*`. O `/kickoff` de hoje não sabe disso. Ele refaz perguntas que o dossiê já respondeu,
sugere rodar de novo as skills `founder-*` e entrega ao `estrategista-produto` só os quatro documentos gerados. As specs
da landing, dos preços e do SEO saem genéricas, embora a pesquisa que as sustentaria esteja na pasta ao lado. E como
`founder/` está no `.gitignore` do core, o fork perde esses arquivos na primeira máquina nova.

## O que já existe no repo

- `.claude/commands/kickoff.md:32-41`: o Passo 0 lê `kickoff.json` e os quatro `.md`; sem `kickoff.json`, oferece o
  `pnpm kickoff` e para. Não há caminho para "dossiê já pronto".
- `.claude/commands/kickoff.md:81-89`: sugere rodar as skills `founder-*`, que gravam em `founder/`, e não lê nenhum
  arquivo dessa pasta.
- `.claude/commands/kickoff.md:100-101`: abre as imagens de `docs/product/screens/`. Essa parte já funciona com telas
  vindas de fora.
- `.claude/commands/kickoff.md:117-135`: o Passo 4 aciona o `estrategista-produto` com os quatro documentos e as notas
  de design. Não há checagem de specs já geradas; rodar `--specs` de novo não tem proteção contra duplicar.
- `.claude/agents/estrategista-produto.md:73-82`: o modo spec dirigida não menciona `docs/product/` nem `founder/`.
- `.claude/skills/market-research/SKILL.md`: grava em `specs/reference/research/` e não sabe que pode existir pesquisa
  do produto em `docs/product/research/`.
- `.gitignore:308-310`: `/founder/` ignorado, com o comentário de que é a saída das skills `founder-*`.
- `docs/FORKING.md:46-73`: o §0 descreve o kickoff sem dossiê externo.
- **Lacuna:** reconhecer o dossiê, aproveitar o que ele responde, ler pesquisa e números ao escrever specs, e não perder
  `founder/` no fork.

## Evidência de mercado

- Ferramenta própria do fluxo deste repositório; não há prevalência a medir. O valor vem do uso: o dono do portfólio
  roda o kickoff uma vez por fork, e cada pergunta repetida é retrabalho multiplicado pelo número de forks.
- O formato dos arquivos das skills `founder-*` está nas próprias skills (por exemplo, `founder/numbers.json` e
  `founder/cfo.md` da `founder-cfo`; `founder/pricing.md` da `founder-pricing`). O veredito da `founder-plan` só existe
  em Markdown.

## Proposta — corte de MVP

- [ ] Com `docs/product/kickoff.json` presente e `docs/product/research/` ou `founder/` também presentes, o `/kickoff`
      diz que encontrou um dossiê, lista o que achou e pula as perguntas que o dossiê já responde (produto, mercado,
      preço, marca).
- [ ] O `/kickoff` não sugere rodar de novo uma skill `founder-*` cuja saída já está em `founder/`.
- [ ] Ao escrever as specs do fork, o `estrategista-produto` lê `docs/product/research/` e `founder/` e cita esses
      arquivos nas specs de landing, SEO, preços e marca, em vez de repesquisar o que já está ali.
- [ ] `/kickoff --specs` não duplica spec que já existe em `specs/features/` para o mesmo módulo; avisa e oferece
      atualizar.
- [ ] O fork versiona `founder/`: o passo de importação tira a pasta do `.gitignore` do fork, e o core continua
      ignorando.
- [ ] O §0 do `docs/FORKING.md` descreve as duas entradas (formulário do zero ou dossiê pronto) e a estrutura esperada
      de `docs/product/`.

### Fora do corte

- Os comandos do repositório de prototipação (ideia, triagem, mercado, preço, SEO, marca, decisão, `/graduate`): ficam
  lá, não no core.
- Converter automaticamente `founder/numbers.json` em campos do `kickoff.json`: o `/kickoff` lê e cita; preencher campo
  a partir dos números é iteração seguinte, se a cópia manual incomodar.
- Validar o conteúdo da pesquisa importada: o dossiê é responsabilidade de quem o gerou.

## Impacto por camada

| Camada | Impacto |
|--------|---------|
| `packages/sdk` | nenhum |
| `apps/api` | nenhum |
| `apps/app` | nenhum |
| `apps/web` | nenhum |
| `packages/*` | nenhum |
| Ferramental | o comando `/kickoff`, o agente `estrategista-produto` (leitura do dossiê quando existe) e a nota da skill `market-research` sobre pesquisa do produto |
| Infra/env | nenhuma; `.gitignore` do fork |

## Riscos e trade-offs

- O contrato de pastas (`docs/product/research/`, `founder/` na raiz) passa a ser compartilhado com outro repositório.
  Mudar nome de pasta aqui quebra a importação lá. O contrato precisa estar escrito no `FORKING.md`.
- `founder/numbers.json` pode ter custo, margem e preço do negócio. Num fork privado, versionar é aceitável; num fork
  público, não. A decisão de versionar precisa ser explícita no passo de importação.
- O `estrategista-produto` lendo pesquisa de terceiros pode tratar afirmação sem fonte como fato. A regra de exigir URL
  e data continua valendo para o que vier do dossiê.

## Sinais de pronto

- Um fork com o dossiê completo roda `/kickoff` e chega às specs sem responder de novo nome, público, preço e marca.
- A spec da landing gerada cita um arquivo de `docs/product/research/`.
- Rodar `/kickoff --specs` duas vezes não cria spec duplicada.
- `git status` no fork mostra `founder/` como versionável.

## Decisões

Tomadas pelo usuário na triagem de 2026-12-04.

- **`founder/` é versionado no fork.** O passo de importação tira a pasta do `.gitignore` só no fork, com o aviso de que
  o repositório precisa ser privado quando houver números do negócio. O core continua ignorando a pasta.
- **`founder/` fica na raiz**, onde as skills `founder-*` gravam, para não reescrever as skills.
- **O formato que o dossiê segue é o JSON Schema** definido em [`kickoff-market-fields`](../../../specs/features/kickoff-market-fields.md).

## Conferência da entrega

Conferida no working tree da branch em 2026-12-17, item por item do corte. A entrega é só de instrução e
documentação: o "código" é o texto que o modelo segue ao rodar o `/kickoff`. O [`test/report.md`](test/report.md)
serviu de pista.

| Item do corte | Evidência |
|---------------|-----------|
| Com `kickoff.json` e um dossiê presentes, o `/kickoff` diz que achou o dossiê, mostra o inventário e não pergunta o que ele responde (produto, mercado, preço, marca) | `.claude/commands/kickoff.md:45-52` (Passo 0.4: listagem com `find`, que enxerga `founder/` mesmo ignorado, e tabela do inventário); `:82-92` (Passo 1: lacuna coberta vira "respondido pelo dossiê", com a tabela lacuna → arquivo) |
| Não sugere de novo uma skill `founder-*` cuja saída já está em `founder/` | `.claude/commands/kickoff.md:129-148` (Passo 2.0: pula a skill e traz a tabela skill → arquivo de saída) |
| O `estrategista-produto` lê `docs/product/research/` e `founder/` e cita esses arquivos nas specs de landing, SEO, preços e marca | `.claude/agents/estrategista-produto.md:90-104` (tabela tema → arquivos, citação na "Evidência de mercado", afirmação sem fonte marcada "não confirmado", números do negócio fora da spec e do `BACKLOG.md`); `.claude/skills/market-research/SKILL.md:18`; `.claude/commands/kickoff.md:187` (o dossiê vai no prompt do Passo 4) |
| `/kickoff --specs` não duplica spec existente; avisa e oferece atualizar | `.claude/commands/kickoff.md:179-182` (Passo 4.0: lista as specs e detecta colisão por id ou seção do `SCREENS.md`), `:202-205` (pergunta atualizar ou manter); `.claude/agents/estrategista-produto.md:105-107` (regra 5: não grava em colisão, só edita a spec que o `/kickoff` nomear) |
| O fork versiona `founder/`; o core continua ignorando | `.claude/commands/kickoff.md:54-63` (Passo 0.5: pergunta com o aviso de repositório privado, apaga o bloco pelo conteúdo e confere com `git check-ignore -v`; no core não edita); `.gitignore:308-310` (o core segue com `/founder/`) |
| O §0 do `FORKING.md` descreve as duas entradas e a estrutura de `docs/product/` | `docs/FORKING.md:82-106` ("Duas entradas: do zero ou com dossiê", árvore esperada e contrato de pastas) |

**Placar do `/test`:** 9 aprovados, nenhum reprovado, 3 não verificáveis, em execução guiada num fork simulado. Os três
dependem de o `estrategista-produto` gerar specs num `/kickoff --specs` real, o que a rodada não fez:

- critério 9, specs que citam o dossiê;
- critério 10, números do negócio fora das specs e do `BACKLOG.md` (só a linha de base foi medida);
- critério 11, `--specs` sem duplicar: a detecção da colisão foi medida; não gravar, perguntar e atualizar ficam com o
  agente.

Detalhe em [`test/criterios-aceite.md`](test/criterios-aceite.md) e [`test/report.md`](test/report.md).

**Dependência.** Esta spec depende de [`kickoff-market-fields`](../../../specs/features/kickoff-market-fields.md), que
está implementada no working tree da mesma branch, mas não foi fechada: o `/test` dela parou num defeito de foco no
formulário (`scripts/kickoff/public/app.js`), no limite de rodadas do `/cycle`. As duas vão na mesma PR. A
`kickoff-dossier-import` só funciona sobre o `kickoff.json` versão 2 (`scripts/kickoff/kickoff.schema.json`), que é
o contrato citado em `kickoff.md:25` e de onde vêm `validation.verdict` (`:85`), `market.keywords` (`:129`) e
`market.countries` com `monetization` (`:189`). Se a PR sair sem a `kickoff-market-fields`, esta entrega fica sem o
formato que lê.

**Deriva.** Nenhuma contra o corte. Os desvios do plano estão no `develop/handoff.md`: a subseção do `FORKING.md`
ficou no fim do §0 e não no meio, o doc ganhou uma frase sobre o formato de `research/`, e o Passo 0 manda rodar a
detecção do dossiê também com `--refine` e `--specs`.

**Pendências de infra:** nenhuma.

**Branch:** `guilhermebittelbrunn/spec-passive-income-systems`. **PR:** #96, mergeada em 2026-12-17 como `39ea92b`, CI verde nos seis jobs no SHA de merge (`gh run 50060554069`).
