---
id: design-system-visual-regression
title: Comparação de telas para mudanças no design system
status: done
value: médio
effort: M
audience: dx
area: [apps/e2e, packages/design-system]
mode: ambos
depends_on: []
contends_on: [apps/e2e/playwright.config.ts, .github/workflows/ci.yml]
feature: design-system-visual-regression
updated: 2026-12-31
---

# Comparação de telas para mudanças no design system

> **Resumo**
> - **O quê:** o playground do design system é comparado com imagens de referência a cada mudança de UI.
> - **Por quê:** atualizar um componente ou um token muda telas que ninguém abriu, e nenhum teste atual percebe.
> - **Status:** `done` · valor médio · esforço M · dx
> - **Próximo passo:** conferir o job `visual` na PR

## Problema

O design system atende dois apps e todos os forks. Trocar um token, atualizar o shadcn ou aplicar a marca de um fork
altera dezenas de componentes de uma vez. Quem revisa a PR vê as linhas de CSS, não o resultado. O defeito aparece
depois: um campo sem borda no tema escuro, um botão que perdeu altura no celular.

O `/test` percorre as telas da tarefa. Ele não percorre as que a tarefa não deveria ter mudado.

## O que já existe no repo

- `apps/app/app/[locale]/(authenticated)/(common)/(pages)/playground/page.tsx`: uma página de 1.786 linhas com os
  componentes, seção por seção, que o registro de auditoria trata como catálogo do design system
  (`specs/reference/AUDIT.md:4473`). Ela fica na área autenticada.
- `packages/CLAUDE.md:24`: o `pnpm bump-ui` sobrescreve os componentes do shadcn, e o texto manda conferir as
  personalizações com os testes do pacote. O `table.tsx` está listado como risco conhecido (`:43`).
- `apps/e2e/playwright.config.ts:30`: o Playwright sobe emuladores e apps, com idioma, fuso e tema fixos. Guarda captura
  só quando um teste falha.
- `apps/e2e/showcase/`: já existe captura de telas do produto com configuração própria, para divulgação e sem
  comparação.
- `apps/e2e/tests/a11yDark.spec.ts`: o CI confere acessibilidade, inclusive no escuro. Contraste entra; layout, não.
- `.github/workflows/ci.yml`, job `changes`: já decide pelos arquivos da PR se o E2E roda, mas só separa documentação do
  resto.
- **Lacuna:** nada compara a aparência de antes com a de depois.

## Evidência de mercado

- O Playwright traz a comparação pronta, com `toHaveScreenshot`, tolerância configurável e uma folha de estilo para
  esconder o que varia. Não exige serviço externo. As opções estão na versão já instalada no repositório (1.63.0).
- A documentação avisa que as capturas mudam conforme navegador e plataforma, e grava a plataforma no nome do arquivo.
- O Storybook foi descartado neste repositório porque o playground já serve de catálogo. Esta spec usa o playground.
- Prevalência entre starters: não medida. O argumento é o número de forks que herdam o mesmo design system.
- Fonte, consultada em 2026-12-23: <https://playwright.dev/docs/test-snapshots>

## Proposta: corte de MVP

- [ ] Um comando compara cada seção do playground com a referência, em claro, escuro e largura de celular.
- [ ] A falha diz qual seção mudou e mostra a imagem de antes, a de depois e a diferença.
- [ ] Outro comando atualiza as referências quando a mudança é intencional, e elas aparecem na PR.
- [ ] As referências são geradas no mesmo ambiente em que o CI confere, a partir de qualquer computador.
- [ ] O CI roda a comparação só quando a PR toca o design system, o tema ou o playground.
- [ ] No começo, a diferença avisa e não bloqueia o merge.
- [ ] O roteiro do fork explica como refazer as referências depois de aplicar a marca.

### Fora do corte

- Telas do produto (dashboard, conta, landing): mudam a cada feature e gerariam atualização em toda PR.
- Outros navegadores além do Chromium.
- Serviço pago de revisão visual.
- Bloquear o merge: decide-se depois de medir quantos alarmes falsos aparecem.

## Impacto por camada

| Camada | Impacto |
|--------|---------|
| `packages/sdk` | nenhum |
| `apps/api` | nenhum |
| `apps/app` | ajuste no playground só se alguma seção não puder ser isolada |
| `apps/web` | N/A |
| `packages/*` | nenhum componente muda; o guia do `bump-ui` ganha o passo de comparar |
| Infra/env | job no CI, imagens versionadas no repositório |

## Riscos e trade-offs

- Alarme falso mata a prática. Animação, cursor piscando, data de hoje e fonte que carrega tarde precisam ser
  neutralizados antes de gravar a primeira referência.
- Mac e Linux desenham a fonte de forma diferente. Gerar a referência no próprio computador e conferir no CI falha
  sempre; por isso o ambiente único está no corte.
- As imagens entram no histórico do git e todo fork as herda. Uma captura por seção em cada variação, só do Chromium,
  segura o tamanho.
- Fork que muda a marca precisa refazer tudo uma vez.
- Os emuladores exigem JDK 21, como o E2E de hoje. O tempo do job precisa ser medido.

## Sinais de pronto

- Mudar o raio dos botões em um token faz o comando apontar as seções com botão.
- Rodar cinco vezes sem mudar nada não acusa diferença.
- Uma PR que só toca a API não roda a comparação.
- As referências geradas num Mac passam no CI.

## Perguntas em aberto

Nenhuma. Uma decisão técnica foi tomada pela recomendação da proposta: as imagens ficam no git comum, sem Git LFS, e o
plano mede o tamanho total. O LFS acrescentaria um passo a todo fork.

## Entrega

Conferido em 2026-12-31 na branch `feat/design-system-visual-regression`. PR: pendente de merge.

| Item do corte | Evidência |
|---------------|-----------|
| Comando compara cada seção em claro, escuro e celular | `package.json:29`, `apps/e2e/visual/visual.spec.ts:36`, `apps/e2e/visual/playwright.config.ts:93` |
| Falha diz a seção e mostra antes, depois e diferença | `apps/e2e/visual/visual.spec.ts:36`, `apps/e2e/visual/playwright.config.ts:53`, `apps/e2e/visual/report.mjs` |
| Outro comando atualiza as referências, versionadas na PR | `package.json:30`, `apps/e2e/visual/references/` (81 PNG) |
| Referências geradas no mesmo ambiente do CI | `apps/e2e/visual/browserServer.ts:35` (imagem do Playwright em `linux/amd64`) |
| CI roda só quando a aparência pode mudar | `.github/workflows/ci.yml:144`, `.github/workflows/ci.yml:210` |
| Diferença avisa e não bloqueia | `.github/workflows/ci.yml:265` |
| Roteiro do fork explica como refazer as referências | `docs/FORKING.md:347` |

**QA:** 14 critérios aprovados, nenhum reprovado, 2 não verificados (o job `visual` no runner do GitHub e a linha
completa do gate), que só a PR prova. Cinco execuções completas sem diferença, em cerca de 8,5 min cada.

**Diferença em relação à proposta:** a seção `feature-flag` do playground fica fora da comparação
(`docs/SETUP.md`, "Comparação visual do design system").

**Infra:** nenhuma configuração nova.

