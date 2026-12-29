---
id: brand-apply-command
title: Aplicar a marca do kickoff no produto
status: done
value: médio
effort: M
audience: dx
area: [scripts/kickoff, packages/design-system, packages/email, apps/app, apps/web]
mode: ambos
depends_on: []
contends_on: [packages/design-system/styles/globals.css, packages/email/brand.ts]
feature: brand-apply-command
updated: 2026-12-24
---

# Aplicar a marca do kickoff no produto

> **Resumo**
> - **O quê:** um comando leva a cor principal, o raio dos cantos e o logo do kickoff para os temas claro e escuro, os e-mails e os ícones da landing e do painel.
> - **Por quê:** a marca já foi escolhida e vista no formulário, mas a pessoa refaz a troca à mão em vários arquivos, convertendo formato de cor.
> - **Status:** `done` · valor médio · esforço M · dx
> - **Próximo passo:** entregue; ver a [conferência](#conferência-da-entrega)

## Problema

O formulário mostra a paleta aplicada em claro e escuro. Ao abrir o produto, porém, ele continua com o azul do core. Para mudar, a pessoa converte o hex para `oklch`, escolhe a variação do tema escuro, repete a cor nos e-mails e gera cinco arquivos de ícone.

Quando algo escapa, o produto vai ao ar com ícone genérico na aba do navegador ou com e-mail de outra cor. Num portfólio, os produtos acabam parecidos entre si.

## O que já existe no repo

- `scripts/kickoff/kickoff.schema.json:115`: `brand` guarda cor principal, cor de apoio, raio, fonte e logo.
- `scripts/kickoff/documents.mjs:799`: esses valores viram só o prompt de design.
- `packages/design-system/styles/globals.css:21` e `:77`: a cor principal de cada tema, em `oklch`; `--ring`, `--chart-1`, `--sidebar-primary` e `--sidebar-ring` repetem o valor.
- `packages/email/brand.ts`: a paleta dos e-mails, em hex.
- `docs/DESIGN.md:233`: o passo a passo manual da troca.
- `packages/design-system/__tests__/themeContrast.test.ts`: mede o contraste dos temas e já converte `oklch`.
- `apps/app/__tests__/appIcons.test.ts`: confere o formato dos ícones do painel.
- `.claude/commands/kickoff.md:191`: o `/kickoff` só oferece aplicar cores quando o Claude Design devolve tokens.
- **Lacuna:** falta a ponte entre o `kickoff.json` e esses arquivos.

## Evidência de mercado

- O tema do shadcn/ui são variáveis CSS em `:root` e `.dark`, com valores em `oklch`. É o mesmo desenho do core.
- O CLI do shadcn aplica um preset de tema a um projeto existente. A documentação lida não cita ícones nem e-mails.
- Nenhum starter foi confirmado aplicando cor, ícone e e-mail a partir de um arquivo. É recurso de nicho, e por isso o valor fica em médio; o ganho vem de repetir a troca em cada fork.
- Fontes (coletadas em 2026-12-23): https://ui.shadcn.com/docs/theming · https://ui.shadcn.com/docs/cli

## Proposta — corte de MVP

- [ ] O comando mostra as cores calculadas para os dois temas e o contraste de cada par antes de gravar.
- [ ] Grava a cor principal e os tokens que a repetem, nos dois temas, e a cor equivalente nos e-mails.
- [ ] Escolhe texto claro ou escuro sobre a cor principal pelo contraste.
- [ ] Se a cor não alcança 4,5:1, propõe a variação mais próxima que alcança. Não grava cor reprovada.
- [ ] Aplica o raio dos cantos escolhido.
- [ ] A partir de um arquivo local de logo quadrado, gera os ícones do painel e da landing.
- [ ] Rodar de novo com os mesmos dados não muda nenhum arquivo.
- [ ] O `/kickoff` passa a oferecer o comando no passo de design.

### Fora do corte

- Fonte própria, que depende de licença e de mudança no carregamento.
- Recolorir os neutros. O contrato de design pede cinzas na matiz da marca, e esse ajuste continua manual.
- Usar a cor de apoio como segundo acento: o contrato de design permite um acento só.
- Hospedar o logo ou desenhar um.
- Tema por cliente no mesmo deploy.

## Impacto por camada

| Camada | Impacto |
|--------|---------|
| `packages/sdk` · `apps/api` | nenhum |
| `apps/app` · `apps/web` | arquivos de ícone substituídos |
| `packages/design-system` | valores dos tokens; nenhum componente muda |
| `packages/email` | valores da paleta |
| Raiz e docs | script novo; `DESIGN.md` §6 e `FORKING.md` §3.2 apontam para ele |
| Infra/env | nenhuma variável nova |

## Riscos e trade-offs

- O kickoff nasce com um cinza quase preto como cor principal. Quem não mexeu na etapa Marca trocaria o azul do core sem querer; o comando precisa avisar quando o valor é o padrão.
- Gerar ícone pede uma biblioteca de imagem. O `/analyze` verifica o que já está instalado antes de propor dependência.
- Um painel com `favicon.ico` em formato errado responde 500 em toda rota. O teste existente tem de rodar no fim.
- Cor calculada não substitui olhar a tela. A conferência visual segue no `/test`.

## Sinais de pronto

- Com uma cor e um logo novos no kickoff, um comando muda botões, foco, ícone da aba e botão dos e-mails.
- O teste de contraste passa sem edição manual.
- Uma cor clara demais, como um amarelo, é recusada com a alternativa ao lado.

## Perguntas em aberto

Nenhuma. A proposta deixava uma pergunta, resolvida pela recomendação que ela mesma trazia:

- O comando vale também para trocar a marca de um produto que já está no ar? **Sim.** Ele só mostra a diferença e grava com confirmação, então serve aos dois casos.

## Conferência da entrega

Conferido em 2026-12-24 no código da branch `feat/brand-apply-command`.

| Item do corte | Evidência |
|---------------|-----------|
| Plano com cores e contraste antes de gravar | `scripts/kickoff/brand.mjs:133` (pares), `:523` (confirmação) |
| Cor principal e tokens repetidos nos dois temas e nos e-mails | `scripts/kickoff/brand.mjs:47`, `:164`, `:223` |
| Texto claro ou escuro pelo contraste | `scripts/kickoff/color.mjs:154` |
| Cor abaixo de 4,5:1 recusada, com proposta | `scripts/kickoff/color.mjs:215`, `scripts/kickoff/brand.mjs:153` |
| Raio dos cantos | `scripts/kickoff/brand.mjs:229` |
| Ícones do painel e da landing a partir do logo | `scripts/kickoff/brand.mjs:325` |
| Segunda execução não muda arquivo | `scripts/kickoff/brand.mjs:383`, `:509` |
| `/kickoff` oferece o comando | `.claude/commands/kickoff.md:190` |

`/test`: 12 critérios aprovados, 0 reprovados e 1 não verificado (a oferta dentro do `/kickoff`, que pede uma sessão com
alguém respondendo). Deriva: nenhuma. Pendências de infra: nenhuma.

PR: pendente de merge
