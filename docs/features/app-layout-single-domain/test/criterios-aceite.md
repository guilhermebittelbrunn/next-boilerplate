# Critérios de Aceite (Checklist)

Feature: `app-layout-single-domain`. O status de cada item, com o meio que o comprovou, está em
[`report.md`](report.md).

- [ ] **A flag existe nos três apps com default `split`**
  `NEXT_PUBLIC_APP_LAYOUT` é aceita por `@repo/next-config/keys.ts` e lida por `getAppLayout()`. Qualquer valor
  diferente de `single` vale `split`: ausente, string vazia e `SINGLE` em maiúsculas também. Os três `.env.example`
  publicam `NEXT_PUBLIC_APP_LAYOUT="split"`, e o da web publica `APP_ZONE_URL=""`.

- [ ] **`split` não muda nada**
  Com a flag ausente ou `split`, o build da web não grava rewrite nenhum e o do app não usa `assetPrefix` (os
  assets saem de `/_next/`). O "Entrar" da landing continua sendo o sign-in da própria web, com navegação suave, e o
  "Criar conta" aponta para `NEXT_PUBLIC_APP_URL`. A home comum segue em `/{locale}`, o breadcrumb "Início" aponta
  para `/{locale}` e `/{locale}/dashboard` no app manda de volta para `/{locale}` com redirect temporário, nunca
  308. `POST /api/auth/session` do app com `Origin` da web continua recusado com 403 `AUTH_FORBIDDEN_ORIGIN`.

- [ ] **No `single`, a landing continua inteira no domínio**
  `/{locale}`, preços, contato, páginas legais, `opengraph-image`, `robots.txt` e `sitemap.xml` respondem pela web
  em `localhost:3001`. Um caminho que nenhuma zona conhece (`/pt-br/nada`) devolve o 404 localizado da landing nos
  três idiomas, com o botão de volta para `/{locale}`. `/api` exato continua com o 404 da web.

- [ ] **No `single`, a área logada e o admin respondem no mesmo domínio**
  `/{locale}/dashboard`, `entities` (lista, criar, editar), `account`, `playground`, `admin`, `onboarding` e
  `confirm-email` são servidos pela zona do app através de `localhost:3001`, sem que o host do navegador mude. A
  navegação dentro do painel continua suave, sem recarregar a página, e nenhuma requisição do navegador vai a
  `localhost:3000`. Um segmento do app que não existe (`/pt-br/entities/foo/bar`) cai no 404 do app, com o botão
  "Ir para o início" em `/{locale}/dashboard`.

- [ ] **Home logada em `/{locale}/dashboard`**
  Login, troca de painel do admin, breadcrumb "Início", 404 do app e o visitante logado que abre `/sign-in` ou
  `/sign-up` terminam em `/{locale}/dashboard` no `single`. Nenhum deles leva à landing por engano. Com um
  `redirect` válido na URL, o destino é o `redirect`, como hoje. Os fallbacks de cadastro, confirmação de e-mail,
  onboarding e erro global seguem a mesma regra.

- [ ] **Autenticação inteira pela zona do app**
  `sign-in` (com `second-factor` e `email-link`), `sign-up`, `forgot-password`, `reset-password`, `verify-email` e
  `/api/auth/*` são os do app no `single`: a página de entrar tem "Esqueci minha senha" e chama
  `/auth/sign-in/provider` da API. `invite` responde o 404 do app quando os membros de organização estão desligados.
  `POST /api/auth/session` com `Origin` igual ao domínio público responde 400 `AUTH_MISSING_TOKEN` sem token; com
  `Origin: http://evil.example` ou `Origin: null`, 403 `AUTH_FORBIDDEN_ORIGIN`. Um usuário com segundo fator ligado
  completa o desafio e entra.

- [ ] **Links entre zonas fazem navegação completa**
  "Entrar", "Cadastrar" e "Criar conta" da landing, no cabeçalho, no menu mobile, no hero e no CTA final, apontam
  para caminhos relativos e geram nova requisição de documento ao serem clicados. A landing não faz prefetch RSC de
  `sign-in` nem `sign-up`. O CTA de plano com assinatura preserva o `redirect` para a aba de cobrança. Os links do
  painel para contato e política de privacidade são relativos no `single`, mesmo sem `NEXT_PUBLIC_WEB_URL`, e no
  `split` voltam a ser absolutos, ou somem quando a variável falta.

- [ ] **Redirects do app ficam no domínio público**
  Anônimo em `/{locale}/entities`, `/dashboard`, `/admin` ou `/account` recebe 307 com
  `Location: /{locale}/sign-in?redirect=…` relativo, nos três idiomas. Nenhum redirect expõe `localhost:3000`.
  Sign-out no painel termina em `/{locale}/sign-in?redirect=%2F{locale}%2Fdashboard`, para o comum e para o admin.

- [ ] **Cabeçalhos de segurança sem duplicata**
  Respostas da zona do app no `single` trazem um único `X-Frame-Options`, um único `Content-Security-Policy` (o do
  app), nenhum `Content-Security-Policy-Report-Only` da web, `X-Robots-Tag: noindex` e um único `Set-Cookie`
  (o `x-locale` gravado pelo app). O proxy da web não roda Arcjet em caminho da zona do app, e o Arcjet do app enxerga
  o IP do cliente, não o do proxy.

- [ ] **Assets e imagens do app carregam**
  CSS, JS e fontes do painel saem de `/app-static/_next/...` com 200, e o HTML do painel não tem `src`/`href` em
  `/_next/`. A página renderiza com estilo e fonte nos temas claro e escuro, em 1280 px e em 390 px, sem rolagem
  horizontal. Imagens remotas do painel (foto de entidade, avatar) carregam direto do host de origem, sem o
  otimizador `/_next/image`. `/favicon.ico`, `/icon.png` e `/apple-icon.png` respondem 200.

- [ ] **Idioma compartilhado**
  O cookie `x-locale` é host-only em `localhost`, `path=/`, nos dois apps. Trocar o idioma no painel para `en` faz a
  raiz `/` do domínio mandar para a landing em `/en`, e o painel em `/en/dashboard` sai em inglês.

- [ ] **Personificação funciona no domínio único**
  O admin troca o ambiente para "Painel do usuário" e cai em `/{locale}/dashboard` vendo os dados do usuário
  escolhido em "Atuando como". Trocar o usuário muda os dados (os registros de outro dono aparecem só quando ele é o
  escolhido). Voltar a "Administração" leva a `/{locale}/admin`. Tudo em `localhost:3001`.

- [ ] **E-mails apontam para o domínio único**
  Com `NEXT_PUBLIC_APP_URL` igual ao domínio público, os links de confirmação, redefinição, login por link, convite e
  retorno da Stripe abrem caminhos que a zona do app atende. O botão do e-mail de ciclo de vida aponta para
  `/{locale}/dashboard` no `single` e para `/{locale}` no `split`.

- [ ] **Modo degradado sem `APP_ZONE_URL`**
  Com `single` e `APP_ZONE_URL=""`, o build da web passa, grava rewrites vazios e imprime uma vez o aviso
  `NEXT_PUBLIC_APP_LAYOUT=single without a valid APP_ZONE_URL`. A landing e o sign-in da própria web respondem 200
  com `X-Frame-Options`; `/pt-br/entities`, `/dashboard` e `/admin` devolvem o 404 da landing, nunca 500.

- [ ] **Contrato das zonas guardado por teste**
  Criar uma rota nova em `apps/app/app/[locale]` sem acrescentar o segmento a `APP_ZONE_LOCALE_SEGMENTS` faz o teste
  `appZoneContract` do app falhar. Criar na web uma página com o nome de um segmento do app faz o teste da web falhar.

- [ ] **`pnpm dev` sobe o `single`**
  Com as variáveis da seção "Um domínio só" de `docs/FORKING.md`, os servidores de desenvolvimento servem a landing e
  a área logada em `localhost:3001`. O hot reload do painel conecta pelo `3001` (websocket em
  `/app-static/_next/webpack-hmr`), e a documentação avisa que ele pode falhar.

- [ ] **Documentação descreve o código**
  `docs/AUTH-SSO.md`, `docs/FORKING.md`, `docs/SETUP.md` e `docs/GLOSSARY.md` descrevem os dois arranjos e os
  pré-requisitos de infra do `single`. `NEXT_PUBLIC_PRODUCT_MODE` aparece só como interruptor da cobrança, inclusive
  em `product-mode.ts`, `keys.ts` e nos `.env.example`. Nenhum documento promete comportamento de navegação do modo
  `simple`.

- [ ] **Rewrite na borda da Vercel com domínio real**
  Com os pré-requisitos da seção 12 do plano (dois projetos, domínio só na web, `APP_ZONE_URL` de produção,
  Deployment Protection desligada no app), o mesmo percurso funciona no domínio público com HTTPS, o cookie de sessão
  fica no domínio real e o `Host`/`x-forwarded-host` que a Vercel repassa não quebra a checagem de origem.
