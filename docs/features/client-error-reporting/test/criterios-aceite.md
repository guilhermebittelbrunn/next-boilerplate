# Critérios de Aceite (Checklist)

Status medido em 2027-01-01. Caixa marcada significa aprovado. O modo de produto (`subscription` ou `simple`) não se
aplica: nada nesta entrega depende dele.

- [x] **Tela do painel que quebra no navegador gera um evento** (aprovado: e2e)
  Com `SENTRY_DSN` válida no build da `app` e na `api`, um componente que lança depois da hidratação mostra a tela de
  erro e gera um evento com `app=app`, `runtime=browser`, o tipo e a página. Vale para a área comum e para o admin, e a
  página com id chega como `/pt-br/entities/edit/*`.

- [x] **Tela de erro global das duas front-ends gera um evento** (aprovado: e2e)
  Um erro que derruba o layout raiz da app ou da landing gera um evento com o app certo. Título, botões, idioma e tema
  aparecem como antes em pt-br, en e es, em claro, escuro e 390 px.

- [x] **Sem coletor, nada sai** (aprovado: e2e com a variável vazia; unit para o valor malformado)
  Num build sem `SENTRY_DSN`, a tela de erro aparece e não há chamada a `/client-errors`. O console não ganha linha
  além do próprio erro.

- [x] **O DSN não chega ao navegador** (aprovado: busca no build de produção)
  Com a variável preenchida, a busca pela chave pública, pelo host do coletor, por `SENTRY_DSN` e pelo nome do indicador
  em `.next/static` das duas front-ends não acha nada.

- [x] **Erro que o servidor já enviou não se repete** (aprovado: e2e)
  Um Server Component que lança gera só o evento do servidor, com `digest`, e o navegador não chama a API.

- [x] **Componente que falha no SSR e no navegador gera dois eventos** (aprovado: e2e)
  O primeiro sai do servidor, com `digest`, e o segundo do navegador, com `runtime=browser`. É o comportamento previsto.

- [x] **Repetição não multiplica eventos** (aprovado: e2e; unit para StrictMode)
  Três cliques em "Tentar de novo" com a mesma falha não geram requisição nova. Dez recargas geram dez respostas 204 e
  nenhum evento além do primeiro, na mesma instância da API dentro de 10 minutos.

- [x] **Abuso fica contido sem Arcjet** (aprovado: curl contra a API local)
  Depois de 200 relatos distintos, o coletor recebeu 20 eventos e o log tem 20 linhas `client-failed` e uma
  `client-failed-limit`. Corpo de 40 KB recebe 413. JSON inválido, `app` fora da lista e 51 frames recebem 400
  `VALIDATION_FAILED`.

- [ ] **Limite por IP com `ARCJET_KEY`** (não verificado: precisa de chave real)
  Com a chave configurada, o excesso de relatos do mesmo IP recebe 429 `AUTH_RATE_LIMITED` num balde próprio, sem travar
  login nem cadastro. Só há cobertura unitária do sujeito do balde em `proxyCspReports.test.ts`.

- [x] **Mensagem, query e identificador não saem** (aprovado: e2e e curl)
  Um erro com e-mail na mensagem, lançado em página com `?token=` e id no caminho, não leva e-mail nem token na
  requisição, no log ou no evento. O id aparece só na requisição do navegador à própria API, e chega mascarado ao log e
  ao coletor.

- [x] **Quem chama não muda o resultado** (aprovado: e2e e curl; personificação não exercitada)
  A rota é pública: relatos de visitante anônimo, usuário comum e admin recebem 204. Origem fora da allowlist e
  `Origin: null` recebem 403 `AUTH_FORBIDDEN_ORIGIN`. A rota não lê sessão nem recurso de ninguém, então não há caso de
  ownership, e o admin personificando segue o mesmo caminho.

- [x] **Envio entre origens passa pela CSP** (aprovado: e2e)
  Com a CSP do painel em modo de bloqueio, o preflight e o `POST` respondem 204.

- [x] **API fora do ar não piora a tela** (aprovado: e2e)
  Com a rota respondendo 429, com a conexão cortada e, na landing, com a API desligada, os botões funcionam e não
  aparece promessa rejeitada sem tratamento.

- [ ] **Frames de Firefox e Safari** (não verificado: o ambiente não tem esses navegadores)
  Os frames devem chegar com arquivo, linha, coluna e função, sem a linha `[native code]`. O formato real do
  JavaScriptCore, lido fora do navegador, foi interpretado corretamente, o que não substitui o teste no Safari nem no
  Firefox.

## Roteiro de teste manual

Preparação: um coletor de teste (projeto Sentry de desenvolvimento ou um servidor HTTP local), `SENTRY_DSN` apontando
para ele nos três apps, emuladores, seed e build de produção de `app` e `web` (`next build` e `next start`). O
`next dev` cobre a tela de erro com o overlay. Para forçar o erro, coloque temporariamente um componente cliente que lance
depois da hidratação na página ou no layout a testar, e remova no fim.

| Passo | Entrada | Esperado |
|-------|---------|----------|
| 1 | Entrar como `user@example.com` (seed) e abrir a página com o componente | Tela "Esta tela não carregou", um `POST /client-errors` 204 e um evento com `app=app` e `runtime=browser` |
| 2 | Clicar três vezes em "Tentar de novo" | A tela continua e nenhuma requisição nova sai |
| 3 | Recarregar dez vezes | Dez respostas 204 e nenhum evento novo |
| 4 | Abrir `/pt-br/entities/edit/Zk3n9QpLm2XcV7abT4rY?token=abc` com o erro ligado | Evento com a página `/pt-br/entities/edit/*`, sem o token |
| 5 | Repetir o passo 1 no admin (`admin@example.com`) | Mesmo resultado, página `/pt-br/admin` |
| 6 | Mover o componente para o layout raiz da app e depois da landing | Tela "Ops, algo deu errado", evento com `app=app` e depois `app=web` |
| 7 | Trocar para en e es, tema escuro e largura de 390 px | Textos traduzidos, sem rolagem horizontal |
| 8 | Lançar de um Server Component | Um evento, do servidor, sem `/client-errors` |
| 9 | Refazer o build com `SENTRY_DSN` vazia e repetir o passo 1 | Tela de erro, nenhuma requisição a `/client-errors` |
| 10 | Bloquear `/client-errors` na aba de rede e clicar em "Tentar de novo" | O botão funciona, sem erro de promessa no console |
| 11 | No Safari e no Firefox, repetir o passo 1 | Evento com frames de `/_next/static/` |
