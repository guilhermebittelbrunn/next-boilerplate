# Critérios de Aceite (Checklist)

- [x] **Landing redireciona a raiz para o idioma do cookie**
  Com `x-locale=en` válido, `GET /` na landing responde 307 para `/en/` e regrava `x-locale=en`. O mesmo
  vale para caminho sem idioma com resto: `x-locale=es` em `/pricing` vai para `/es/pricing`, com o resto
  do caminho preservado.

- [x] **Cookie inválido ou vazio cai no idioma padrão**
  Valor fora da lista (`fr`), vazio (`""`) ou com cara de caminho (`../`, `//evil.com`) nunca vira
  segmento da URL. O destino é o idioma padrão (`/pt-br/...`) e o cookie é regravado com `pt-br`, então a
  próxima visita já chega com um valor válido.

- [x] **Sem cookie, o comportamento anterior se mantém**
  Visitante sem `x-locale` vai para `/pt-br/` na landing e para `/pt-br/<caminho>` na app, como antes da
  mudança.

- [x] **Idioma do caminho vence o cookie**
  Quem pede `/es/pricing` com `x-locale=en` recebe a página em espanhol (200, sem redirect) e o cookie passa
  a `es`. O cookie só decide quando o caminho não traz idioma.

- [x] **Quem escolheu outro idioma volta a ele pela raiz**
  Depois de visitar `/en` (o proxy grava `x-locale=en`), um `GET /` com o mesmo cookie jar vai para `/en/`
  e não mais para `/pt-br/`. Esse é o defeito original que motivou a tarefa.

- [x] **App preserva a query no redirect por idioma**
  Na app, `x-locale=es` em `/sign-in?x=1` vai para `/es/sign-in?x=1`, e `x-locale=en` em
  `/account?tab=billing` vai para `/en/account?tab=billing`. A query string não se perde no salto.

- [x] **Regra de acesso da app não muda**
  Anônimo com `x-locale=en` em `/entities` vai para `/en/entities` e, no salto seguinte, para
  `/en/sign-in?redirect=%2Fen%2Fentities`. O idioma do cookie chega ao login, o `redirect` continua
  apontando para a rota pedida e nenhuma rota autenticada abre sem sessão.

- [x] **Sem laço de redirect**
  Como o destino é sempre um dos três idiomas válidos, a cadeia termina: a landing chega a `/es` em 2
  saltos e a app chega a `/en/sign-in` em 2 saltos, ambas com 200.
