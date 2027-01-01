# Critérios de Aceite (Checklist)

Status: ✅ passou · ❌ falhou · 🔒 não verificado. O meio de prova vem no fim de cada item. "Navegador" é Chromium 149
em modo headless; Firefox e Safari não foram medidos.

- [x] ✅ **Violação vira uma linha de log, nos dois formatos**
  Uma origem barrada na landing ou no painel gera `[security] csp-violation` com `directive`, `blocked`, `page` e
  `disposition`. O formato antigo (`application/csp-report`) e o da Reporting API (`application/reports+json`) chegam e
  recebem 204. No formato novo, o Chromium só envia quando a página está em HTTPS.
  Meio: navegador, unit e rota.

- [x] ✅ **A linha não carrega token, IP, trecho de código, página anterior nem dado da pessoa**
  A página sai sem query e sem fragmento, e todo segmento que não parece palavra vira `*`. Numa página aberta com
  `?token=`, o valor não aparece no log. `referrer`, `script-sample` e `user_agent` do corpo são descartados, e quebra de
  linha no valor barrado vira `blocked=other`, sem forjar segunda linha. Um slug com nome de pessoa passa pela máscara, e
  isso está declarado em `docs/SECURITY.md`.
  Meio: navegador, `curl`, unit e rota.

- [x] ✅ **Relato de extensão identificada é descartado**
  Com `blocked` ou `source-file` num esquema de extensão, inclusive o valor curto `chrome-extension` que o Chromium
  envia, nada é gravado. Um recurso que a extensão injeta sem deixar `sourceFile` é gravado como qualquer outro.
  Meio: navegador com extensão carregada e unit.

- [x] ✅ **Corpo ruim é recusado sem erro 500**
  JSON quebrado, corpo vazio e `{}` respondem 400 `VALIDATION_FAILED`; 200 KiB responde 413 `VALIDATION_FAILED`, com e
  sem `content-length`. Lista vazia responde 204, e `GET` responde 405.
  Meio: `curl` na API de pé e rota.

- [x] ✅ **Enxurrada não vira inundação de log**
  200 envios com hosts diferentes geram 50 linhas `csp-violation` e uma `csp-violation-limit`. A mesma combinação de
  disposição, diretiva, origem e app não repete dentro de 10 minutos. Recusas por origem nesta rota geram uma linha por
  motivo.
  Meio: API de pé, unit e rota.

- [ ] 🔒 **Limite por IP com `ARCJET_KEY`**
  Com a chave, o `POST /csp-reports` conta no orçamento padrão com o sujeito `csp-report` e responde 429
  `AUTH_RATE_LIMITED` ao estourar, gravando no máximo uma linha por motivo. Não há chave neste ambiente; só o teste com
  mock cobre o caminho.
  Meio: unit do proxy.

- [x] ✅ **A landing bloqueia por variável e sem ela só observa**
  Sem `CSP_ENFORCEMENT_ENABLED` o cabeçalho é `content-security-policy-report-only`; com `"true"` é
  `content-security-policy`, a imagem de origem estranha não carrega e o relato chega com `disposition=enforce`. Valores
  `""`, `"false"` e `"1"` observam.
  Meio: navegador e unit.

- [x] ✅ **Landing bloqueando continua navegável**
  Home, preços, contato, cadastro, login, privacidade, termos e 404 abrem nos três idiomas, e a única violação é
  `blocked=eval` em contato, cadastro e login, que não quebra a página. Login com senha funciona e o popup do Google abre.
  O envio do formulário de cadastro e o de contato não foram exercitados (contato fica indisponível sem e-mail
  configurado).
  Meio: navegador.

- [x] ✅ **Google Analytics funciona com o bloqueio ligado**
  Depois de "Aceitar tudo", `gtag.js` responde 200 e o `POST` de `g/collect` responde 204, na landing e no painel. Sem
  propriedade real, o recebimento pelo Google fica sem prova, e só o host `www.google-analytics.com` foi exercitado.
  Meio: navegador com id fictício e unit.

- [x] ✅ **Painel bloqueando relata com a página mascarada**
  Imagem de origem estranha não carrega numa tela logada. Em `/entities/edit/<id>`, a linha traz
  `page=…/entities/edit/*`.
  Meio: navegador.

- [x] ✅ **Sem URL da API nenhum destino é anunciado**
  Landing e painel respondem com a política, sem `report-uri`, `report-to` nem `reporting-endpoints`. Vale também para
  `/api/dictionary`.
  Meio: `curl -sI` com os servidores de pé e unit.

- [x] ✅ **Exceções de origem valem só para o `POST` da rota**
  `POST /csp-reports` aceita `Origin: null` sem devolver `Access-Control-Allow-Origin` e aceita cookie de sessão sem
  `Origin`. Origem estranha recebe 403 `AUTH_FORBIDDEN_ORIGIN`, e `Origin: null` em `/contact` continua 403. O Chromium
  mandou a origem real nos dois formatos, então a exceção de `null` não foi exigida por ele.
  Meio: `curl`, navegador e unit do proxy.

- [x] ✅ **O roteiro de pré-produção explica como ler e quando ligar**
  O item 10 perdeu a afirmação de zero violações e explica os campos da linha, a prova do canal, a espera de sete dias e
  o retorno. Ele não avisa que as páginas com formulário geram `blocked=eval` por conta própria (ver o relatório).
  Meio: leitura.

## Roteiro de teste manual

Precisa de um fork publicado em HTTPS. Em `http://localhost` o Chromium não envia nada, porque ignora o `report-uri`
quando há `report-to` e não usa o `Reporting-Endpoints` de uma página sem TLS.

1. Configure `NEXT_PUBLIC_API_URL` na landing e no painel, e as duas origens em `CORS_ORIGIN` na API. Faça o deploy.
2. Rode `curl -sI https://<landing>/pt-br`. Esperado: `content-security-policy-report-only` terminando em
   `report-uri <api>/csp-reports; report-to csp-endpoint;` e o cabeçalho `reporting-endpoints`.
3. Abra a landing e rode no console `new Image().src = "https://example.org/x.png"`. Esperado em até alguns minutos, no
   log da API: `csp-violation directive=img-src blocked=https://example.org … disposition=report`.
4. Abra `/pt-br/email-preferences/unsubscribe?token=valor-de-teste` e repita o passo 3 com outro host. Esperado: a linha
   não contém `valor-de-teste`.
5. No painel, logado, repita o passo 3 numa tela de edição. Esperado: a imagem não carrega, `disposition=enforce` e
   `page` terminando em `/edit/*`.
6. Abra o login. Esperado: uma linha `blocked=eval`, sem efeito no formulário. Não inclua `'unsafe-eval'` por causa dela.
7. Defina `CSP_ENFORCEMENT_ENABLED="true"` na landing e faça o deploy. Repita o passo 3 com outro host. Esperado: a
   imagem não carrega e a linha traz `disposition=enforce`.
8. Percorra home, preços, contato, cadastro, login e blog. Envie o formulário de contato e crie uma conta.
9. Com o Google Analytics configurado, aceite os cookies e confira a visita no relatório em tempo real da propriedade.
10. Envie à API, com `curl`, um corpo `{broken` e um de 200 KiB. Esperado: 400 e 413, ambos `VALIDATION_FAILED`.
11. Esvazie `CSP_ENFORCEMENT_ENABLED` e faça o deploy. Esperado: a landing volta a só relatar.
