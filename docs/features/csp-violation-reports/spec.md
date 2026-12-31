---
id: csp-violation-reports
title: Receber os relatos da política de segurança do navegador
status: done
value: médio
effort: P
audience: confianca
area: [packages/security, apps/api, apps/web, apps/app]
mode: ambos
depends_on: []
contends_on: [packages/security/middleware.ts, apps/web/proxy.ts, apps/web/env.ts, apps/app/proxy.ts]
feature: csp-violation-reports
updated: 2026-12-30
---

# Receber os relatos da política de segurança do navegador

> **Resumo**
> - **O quê:** quando o navegador de um visitante acusa violação da CSP, o fork fica sabendo; e a landing passa a poder
>   bloquear, por configuração.
> - **Por quê:** a landing observa para decidir quando bloquear, mas a observação não chega a ninguém.
> - **Status:** `done` · valor médio · esforço P · confianca
> - **Próximo passo:** nenhum; ver [Entrega](#entrega)

## Problema

A política de conteúdo (CSP) diz ao navegador quais scripts e origens a página pode usar, e reduz o estrago de um código
injetado. No painel ela bloqueia. Na landing ela só observa, até o fork descobrir quais origens usa. Mas o relato de cada
violação fica no console do visitante, que ninguém lê. Resultado: a decisão de bloquear nunca tem base, e no painel,
onde já bloqueia, um script barrado em produção aparece como "a tela quebrou", sem pista.

## O que já existe no repo

- `apps/web/proxy.ts:69`: `REPORT_ONLY = true`, fixo no código.
- `packages/security/middleware.ts:165-190`: aplica os cabeçalhos nos três apps e escolhe entre bloquear e observar.
- `packages/shared/utils/helpers/log.ts`: log estruturado de uma linha, usado por toda a API. O escopo `security` já
  existe, e quebra de linha dentro de um valor vira `_`, o que impede um relato de forjar outra linha.
- `apps/api/(shared)/lib/parse-request-json.ts:34-51`: lê o corpo com teto de 100 KiB (`read-capped-body.ts`) e
  responde 413 ou 400, sem erro 500.
- `apps/api/proxy.ts:143`: todo `POST` já conta no orçamento padrão, de 60 por minuto por endereço, quando há
  `ARCJET_KEY`.
- `apps/api/(shared)/lib/cors.ts:12-20`: a API aceita as origens de `CORS_ORIGIN` e já libera o cabeçalho
  `Content-Type` no preflight.
- Não existe `report-to`, `report-uri` nem `Reporting-Endpoints` em `apps/` ou `packages/`.
- **Lacuna:** um destino para os relatos e uma chave para bloquear sem editar código.

A CSP bloqueante na landing foi avaliada em 2026-11-29 e ficou como passo de pré-produção do fork. Isso continua: o que
muda é que o passo passa a ter dado para decidir.

### O que o roteiro de hoje afirma e já não vale

`docs/PRE-PRODUCTION.md:1258-1264` pede ao fork que troque para bloqueio e diz que "virar a chave é barato", porque a
política rodou com "zero violações reportadas". O número veio do console do navegador, em desenvolvimento, na entrega de
`api-hardening` (`docs/features/api-hardening/develop/handoff.md:227-233`). Em 2026-09-16 a landing passou a montar o
Google Analytics (`apps/web/app/[locale]/layout.tsx:41`), e a política dela não ganhou as origens dele. O painel ganhou
(`apps/app/proxy.ts:59-77`). O teste `apps/web/__tests__/securityPolicySources.test.ts:91-104` ainda parte da premissa
de que a landing não monta analítica.

Pela leitura do código, um fork com `NEXT_PUBLIC_GA_MEASUREMENT_ID` que ligue o bloqueio perde a medição da landing. O
`/test` precisa confirmar no navegador.

## Evidência de mercado

- A MDN recomenda testar a política com `Content-Security-Policy-Report-Only` antes de bloquear.
- O `report-to` depende do cabeçalho `Reporting-Endpoints`. O `report-uri` está obsoleto, mas o guia da MDN diz que os
  dois ainda são necessários, porque o `report-to` não funciona em todos os navegadores. Quem suporta `report-to` ignora
  o `report-uri`, então enviar os dois não duplica o relato.
- Cada mecanismo tem seu formato: `application/csp-report` no antigo, `application/reports+json` no novo.
- O relato traz a URL da página, a página anterior e, em código inline, os primeiros 40 caracteres do trecho. A MDN
  avisa que o conteúdo deve ser tratado como dado controlado por atacante.
- Prevalência entre starters: não medida nesta rodada.
- Fontes, lidas em 2026-12-24:
  <https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Headers/Content-Security-Policy-Report-Only> ·
  <https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Headers/Content-Security-Policy/report-to> ·
  <https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Headers/Content-Security-Policy/report-uri> ·
  <https://developer.mozilla.org/en-US/docs/Web/API/CSPViolationReportBody> ·
  <https://developer.mozilla.org/en-US/docs/Web/Security/Practical_implementation_guides/CSP>

## Proposta — corte de MVP

- [ ] Uma violação na landing ou no painel vira uma linha de log com a diretiva violada, a origem barrada e a página, sem
      query string, tanto no formato antigo quanto no novo.
- [ ] O registro não guarda IP, trecho de código, página anterior nem dado da pessoa.
- [ ] Relatos de extensão de navegador são descartados.
- [ ] O endpoint é público, então tem teto de tamanho e limite de registros, para não virar inundação de log.
- [ ] A landing passa a bloquear por uma variável; sem ela, segue observando.
- [ ] A política da landing libera as origens do Google Analytics quando ele está configurado, como a do painel.
- [ ] Sem a URL da API configurada, nenhum destino é anunciado e as páginas se comportam como hoje.
- [ ] O roteiro de pré-produção explica como ler os relatos e quando virar a chave, e perde a afirmação de zero
      violações.

### Fora do corte

- Painel com gráfico de violações: o log e o coletor bastam no MVP.
- Trocar `'unsafe-inline'` por `nonce` nos scripts, que afeta páginas estáticas e pede estudo próprio.
- Serviço externo de relatos.
- Relatos da própria API: ela responde JSON, e o único HTML é a página de erro.
- Erros de JavaScript do navegador: `client-error-reporting`, em triagem.

## Impacto por camada

| Camada | Impacto |
|--------|---------|
| `packages/sdk` | nenhum; quem envia é o navegador |
| `apps/api` | rota pública que recebe os relatos |
| `apps/app` | cabeçalho com o destino |
| `apps/web` | cabeçalho com o destino, chave de bloqueio e origens da analítica |
| `packages/security` | montagem dos cabeçalhos de relato |
| Infra/env | uma variável opcional na landing |

## Riscos e trade-offs

- Sem `ARCJET_KEY`, não há limite por IP. O teto de registros precisa valer sozinho, nem que seja aproximado por
  instância.
- Com `ARCJET_KEY`, cada recusa por limite também grava uma linha (`apps/api/proxy.ts:257`). Uma enxurrada de relatos
  trocaria um tipo de linha por outro.
- O navegador envia o relato para outra origem. Pelo código, o CORS da API já aceita as origens da landing e do painel,
  mas falta medir no navegador qual `Origin` chega em cada formato. Se algum for recusado, a exceção vale só para esta
  rota.
- Links de convite e de descadastro levam o token na query string. Cortar a query antes de gravar é requisito de
  segurança.
- Mais linhas de log consomem a retenção da plataforma; agrupar relatos iguais reduz.
- Qualquer pessoa pode enviar um relato falso. O log serve de pista para investigar, e uma origem só entra na política
  depois de conferida.

## Sinais de pronto

- Pôr na landing uma imagem de origem não permitida gera uma linha de log com essa origem.
- Com a variável ligada, a mesma imagem deixa de carregar, e o relato continua chegando.
- Com a variável ligada e o Google Analytics configurado, a medição da landing continua funcionando depois do
  consentimento.
- Uma violação numa página aberta com token na URL gera uma linha sem o token.
- Um corpo gigante ou malformado é recusado sem erro 500.

## Perguntas em aberto

- Mandar as violações também ao coletor de erros? **Recomendação:** não por padrão; uma origem errada geraria centenas de
  eventos e gastaria a cota gratuita.

## Entrega

Conferida em 2026-12-30 na branch `feat/csp-violation-reports`, lendo o código do working tree. PR: pendente de merge.

| Item do corte | Veredito | Evidência |
|---------------|----------|-----------|
| 1. Linha de log com diretiva, origem barrada e página sem query, nos dois formatos | implementado | `apps/api/(shared)/validation/csp-report.schema.ts:8-28`, `apps/api/app/(routes)/csp-reports/route.ts:38-44`, `apps/api/(shared)/lib/csp-violation.ts:104-110` |
| 2. Sem IP, trecho de código, página anterior nem dado da pessoa | implementado | o schema só declara o que pode chegar ao log (`csp-report.schema.ts:7-28`); o caminho é mascarado em `csp-violation.ts:72-80` |
| 3. Relatos de extensão descartados | implementado | `csp-violation.ts:14` e `:88` |
| 4. Teto de tamanho e de registros | implementado | `route.ts:54` (`parseRequestJson`, com leitura limitada) e `:14-24`; `apps/api/(shared)/lib/log-budget.ts:7-35` |
| 5. Landing bloqueia por variável | implementado | `apps/web/proxy.ts:75-77`, `apps/web/env.ts:11` |
| 6. Origens do Google Analytics na política da landing | implementado | `apps/web/proxy.ts:48-68` |
| 7. Sem URL da API, nenhum destino | implementado | `packages/security/csp-report.ts:8-13`, `packages/security/middleware.ts:183-199` |
| 8. Roteiro de pré-produção sem a afirmação de zero violações | implementado | `docs/PRE-PRODUCTION.md:1460-1491` |

**Veredito:** 8/8.

No `/test`, 12 critérios foram aprovados e 1 não foi verificado (o limite por IP, que pede `ARCJET_KEY`). O relatório
está em [`test/report.md`](test/report.md).

Diferença em relação à spec: o primeiro sinal de pronto fala em pôr uma imagem na landing e ver a linha no log. No
Chromium isso só acontece com a página em HTTPS; em `http://localhost` nada é enviado.

Ficam abertos:

- o Zod testa `Function("")` nas páginas com formulário e gera um relato `blocked=eval`, que o item 10 do
  `docs/PRE-PRODUCTION.md` não menciona;
- `docs/SETUP.md` não diz que a prova do canal pede HTTPS;
- Firefox, Safari e o recebimento dos eventos numa propriedade real do Google Analytics não foram medidos.

Pendências de infra: `NEXT_PUBLIC_API_URL` na landing e no painel, as duas origens em `CORS_ORIGIN`, `ARCJET_KEY` na
API e `CSP_ENFORCEMENT_ENABLED="true"` na landing depois de ler os relatos (`docs/PRE-PRODUCTION.md`, item 10).
