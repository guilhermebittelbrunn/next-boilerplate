# Revisão: receber os relatos da política de segurança do navegador

Escopo: `origin/main...HEAD` (38 arquivos). Nenhum bloqueante; o corte de MVP está no código.

## Branch

`feat/csp-violation-reports`, nomeada pelo board e reutilizada. O nome passa no regex do padrão, na forma sem projeto,
que é a prevista para mudança em vários apps.

## Achados

| Sev. | Onde | Problema | Ação |
|------|------|----------|------|
| 🟡 | `apps/api/proxy.ts:279` | A dispensa da escrita com cookie e sem `Origin` valia para qualquer método em `/csp-reports`. `docs/SECURITY.md` descreve só o `POST`. Sem efeito hoje, porque a rota só exporta `POST`; um método novo ali nasceria sem a proteção de CSRF. | Corrigido |
| 🟡 | `docs/PRE-PRODUCTION.md`, item 10, passo 5 | O critério de sete dias sem origem nova não tratava da linha `csp-violation-limit` (relato descartado) nem de plataforma que guarda o log por menos tempo. Nos dois casos o silêncio não prova nada. | Corrigido |
| 🟡 | `docs/SUBPROCESSORS.md:32,34,37,39,40` | A mudança nos proxies e em `packages/analytics/keys.ts` deslocou as linhas citadas. A linha 37 dizia que o log da API não carrega corpo, sem a ressalva do relato de CSP. | Corrigido |
| 🟢 | `docs/ROPA.md:151`, `docs/INCIDENT-RESPONSE.md:66` | Mesma referência a `logBlocked` por número de linha que o develop trocou só em `ROPA.md:69`. Já estava errada em `main`. | Corrigido |
| 🟢 | `docs/SECURITY.md`, "Relatos de violação" | Dizia que JSON que não é relato recebe 400. Um lote só com itens desconhecidos recebe 204. | Corrigido |
| 🟢 | `apps/api/(shared)/lib/csp-violation.ts:109` | Relato sem `disposition` é gravado como `report`. Se algum navegador omitir o campo, um bloqueio no painel aparece como "só relatou". | Registrado; medir antes de mudar |
| 🟢 | `apps/api/app/(routes)/csp-reports/route.ts:14` | Quem mandar 50 hosts falsos ocupa a janela da instância e esconde relatos reais por até 10 minutos. O volume de log continua limitado, e `csp-violation-limit` denuncia o caso. | Aceito; consta da documentação |

## Segurança

Passada da `security-audit` em modo de orientação, só no diff. Nenhuma vulnerabilidade confirmada.

- **Corpo e log.** O teto é o de `parseRequestJson` (100 KiB, 413). O Zod descarta campo não declarado, inclusive trecho
  de código, `referrer` e política. A diretiva sai de uma lista fechada, a origem barrada é `url.origin` ou uma palavra
  da lista, e a origem da página precisa estar em `CORS_ORIGIN`. `logEvent` troca espaço e quebra de linha por `_`. As
  duas expressões regulares são ancoradas e sem quantificador ambíguo.
- **Token.** Query, fragmento e credencial da URL não chegam ao log: só entram `origin` e `pathname`. Os links com token
  do repositório usam query, e nenhuma rota dinâmica das duas front-ends recebe token no caminho. Segmento com maiúscula,
  `@`, ponto, `%`, letra junto de dígito ou número longo vira `*`. Passa pela máscara um token só de letras minúsculas com
  até 24 caracteres; o produto não tem nenhum assim.
- **`Origin: null`.** Vale só para `POST` com caminho igual a `/csp-reports`. A resposta sai sem
  `Access-Control-Allow-Origin`, e a rota não lê sessão.
- **Limite de requisições.** O `POST` conta no orçamento padrão com o sujeito fixo `csp-report`, que o chamador não
  consegue trocar. Sem `ARCJET_KEY` não há limite por IP; o teto de linhas vale sozinho, por instância.
- **Cabeçalhos.** `cspReportUrl` recusa espaço, aspas, `;`, `,`, `@`, `?` e `#`, então a URL da API não abre diretiva nem
  valor novo.

## Corte de MVP

| Item | Situação | Onde |
|------|----------|------|
| Linha com diretiva, origem e página sem query, nos dois formatos | atendido | `csp-report.schema.ts:38-67`, `csp-violation.ts:83-111`, `csp-reports/route.ts:39` |
| Sem IP, trecho de código, página anterior ou dado da pessoa | atendido, com a ressalva do slug com nome, que está em `SECURITY.md` | `csp-report.schema.ts:7-28`, `csp-violation.ts:72-80` |
| Relato de extensão descartado | atendido | `csp-violation.ts:14,88` |
| Teto de tamanho e limite de registros | atendido | `csp-reports/route.ts:14-24,54`, `log-budget.ts`, `apps/api/proxy.ts:205` |
| Landing bloqueia por variável | atendido | `apps/web/proxy.ts:76`, `apps/web/env.ts:11,33` |
| Origens do Google Analytics na landing | atendido, com a mesma lista do painel | `packages/analytics/policy-sources.ts`, `apps/web/proxy.ts:51,57,61` |
| Sem URL da API, nenhum destino | atendido | `packages/security/csp-report.ts:8-13`, `packages/security/middleware.ts:185,194` |
| Roteiro de pré-produção sem "zero violações" | atendido | `docs/PRE-PRODUCTION.md`, item 10 |

## Raio de impacto

- `applySecurityHeaders` tem três consumidores (`api`, `app`, `web`). A flag `reportUrl` é opcional; sem ela o cabeçalho
  é o mesmo de antes. A API não a passa.
- `apps/api/proxy.ts`: fora de `/csp-reports`, `readOrigin`, `subjectFor` e `logBlocked` devolvem o mesmo que antes.
- `apps/app`: a lista de origens saiu do proxy para `@repo/analytics` com os mesmos valores. A diferença é que o id de
  medição agora passa por `trim` antes da comparação, como já fazia `keys.ts`.
- `scripts/production-smoke/checks.mjs:225` aceita a landing nos dois modos.
- `packages/sdk` e i18n não mudam.

## Documentação conferida contra o código

102 rotas, 28 sem guard e 50 handlers com `parseRequestJson`: refiz as contagens com os comandos do próprio
`SECURITY.md` e batem. Nomes de variável, caminhos, formato da linha de log e o valor vazio de `NEXT_PUBLIC_API_URL` no
`.env.example` da `web` também conferem.

## Correções aplicadas

- `apps/api/proxy.ts`: `isCspReportDelivery` (método `POST` e caminho exato) decide as duas exceções de origem.
- `apps/api/__tests__/proxyCspReports.test.ts`: casos de `DELETE /csp-reports` e `POST /csp-reports/x`.
- `docs/PRE-PRODUCTION.md`, `SECURITY.md`, `SUBPROCESSORS.md`, `ROPA.md` e `INCIDENT-RESPONSE.md`: o que está na tabela.

## Verificar no `/test`

1. **O relato chega (maior risco).** `web` com `NEXT_PUBLIC_API_URL="http://localhost:3002"`, API de pé, e
   `new Image().src = "https://example.org/a.png"` no console. Esperado: preflight 204, `POST` 204, uma linha
   `csp-violation`. Anotar `Origin` e `Content-Type`.
2. **Destino em `http://localhost`.** Se nada chegar em alguns minutos, repetir com a API atrás de HTTPS antes de concluir
   que é defeito: o Chromium pode recusar destino sem TLS e, com `report-to` presente, ignora o `report-uri`.
3. **Formato antigo.** Página só com `report-uri` e `Referrer-Policy: no-referrer`: anotar o `Origin` que chega e se o
   relato traz `disposition`. Firefox e Safari, se houver.
4. **Painel.** Imagem de origem estranha não carrega, linha com `disposition=enforce`; em `/entities/edit/<id>`, `page`
   termina em `/edit/*`.
5. **Landing com `CSP_ENFORCEMENT_ENABLED="true"`.** A imagem não carrega e o relato chega. Percorrer home, preços,
   contato, cadastro, login (com o popup do Google), blog, política e 404 sem `Refused to` no console.
6. **Token.** `/pt-br/email-preferences/unsubscribe?token=valor-de-teste` com um host novo: a linha não contém o valor.
7. **Google Analytics** com bloqueio ligado e consentimento aceito, na landing e no painel. A lista de origens é a do
   painel, e ninguém mediu se ela basta.
8. **Sem URL da API.** `curl -sI` sem `reporting-endpoints`, `report-uri` nem `report-to`.
9. **Corpos ruins na API de pé.** JSON quebrado, 200 KiB, corpo vazio e `{}`: 400, 413, 400 e 400.
10. **Enxurrada.** 200 `POST` com hosts diferentes: 50 linhas `csp-violation` e uma `csp-violation-limit`.
11. **Suítes.** O handoff atribui a falha de `headerSession.test.tsx` (`web`) e `entitiesListSelection.test.tsx` (`app`)
    à carga da máquina, sem medir na base. Rodar os dois arquivos sozinhos e, se falharem, repetir em `origin/main`.

A mesma combinação de disposição, diretiva, origem e app só gera linha uma vez a cada 10 minutos. Troque o host a cada
rodada ou reinicie a API.

## Lacunas de teste

- Limite do Arcjet em `/csp-reports` e `Origin` real do navegador: continuam abertas, só com mock. O item 1 cobre o
  `Origin`; o Arcjet depende de chave.
- Proxy e rota juntos num servidor real: continua aberta; os itens 1, 9 e 10 cobrem.
- Escrita com cookie em outro método da rota: fechada aqui.

## Decisões

Nenhuma em aberto. Tomadas nesta etapa: restringir as duas exceções de origem ao `POST` e manter `report` como valor de
`disposition` ausente até alguém medir um navegador que omita o campo.

## Verificação estática

| Comando | Resultado |
|---------|-----------|
| `pnpm --filter {api,app,web,@repo/security,@repo/analytics} typecheck` | sem erro nos cinco |
| `pnpm check` | 1979 arquivos, sem erro |
| `vitest run __tests__/proxyCspReports.test.ts` (arquivo editado) | 13 de 13 |

i18n não foi tocado, então a paridade não rodou. A skill `/code-review` não rodou; a leitura do diff inteiro foi manual.

## Plano de commits

1. `fix(api): limit the CSP report origin exceptions to POST`: `apps/api/proxy.ts`,
   `apps/api/__tests__/proxyCspReports.test.ts`
2. `docs: correct proxy references and the CSP enforcement checklist`: `docs/INCIDENT-RESPONSE.md`,
   `docs/PRE-PRODUCTION.md`, `docs/ROPA.md`, `docs/SECURITY.md`, `docs/SUBPROCESSORS.md`
3. `docs(features): csp-violation-reports review`: `docs/features/csp-violation-reports/review/review.md`,
   `docs/features/csp-violation-reports/STATE.md`

## Commits realizados

- `2f68e83c` `fix(api): limit the CSP report origin exceptions to POST`
- `15342cc6` `docs: correct proxy references and the CSP enforcement checklist`
- `docs(features): csp-violation-reports review`, o commit que traz este arquivo

Os três seguem para `origin/feat/csp-violation-reports` no fim da etapa.
