# Critérios de Aceite (Checklist)

Status: ✅ verificado · ❌ falhou · 🔒 não verificado. "Publicados" são os idiomas de `NEXT_PUBLIC_LAUNCH_LOCALES`.

- [x] ✅ **Sem a variável, nada muda**
  Com `NEXT_PUBLIC_LAUNCH_LOCALES` ausente ou vazia, `/pt-br/pricing`, `/en/pricing` e `/es/pricing` respondem 200, os
  seletores do painel e da landing mostram três idiomas e o `sitemap.xml` tem 15 URLs (três por página). A única
  diferença aceita em relação a antes é a landing manter os parâmetros ao acrescentar o prefixo de idioma.

- [x] ✅ **Idioma desligado redireciona na landing**
  Com `pt-br` publicado, `/en/pricing?utm_source=x` responde 307 para `/pt-br/pricing?utm_source=x` e chega a 200 em um
  salto. `/es` vai para `/pt-br` e `/?utm_source=x` vai para `/pt-br/?utm_source=x`.

- [x] ✅ **Link com token em idioma desligado funciona no painel**
  Com `pt-br` publicado e sem sessão, o link de redefinição de senha com `/en/` leva a `/pt-br/reset-password` com o
  mesmo `oobCode`. A pessoa salva a senha nova e entra com ela. `verify-email`, `invite` e `sign-in?redirect=` também
  conservam os parâmetros.

- [x] ✅ **Redirecionamento fica no mesmo host**
  Um caminho como `/en//evil.com` não leva a outro domínio. O Next responde 308 para `/en/evil.com`, no mesmo host, e a
  troca de idioma acontece depois.

- [x] ✅ **Layout `single` sem laço**
  Com as duas zonas no ar e `pt-br`, `/en/dashboard?x=1` pelo host da landing responde 307 com `Location` relativa
  (`/pt-br/dashboard?x=1`). Sem sessão, o segundo salto leva ao login com o destino preservado.

- [x] ✅ **Os seletores acompanham a lista**
  Com dois idiomas, a landing e o painel mostram duas opções. Com um, o seletor não aparece no cabeçalho, no menu do
  celular, nas telas de entrada, na confirmação de e-mail nem no onboarding, e não sobra borda ou espaço vazio.

- [x] ✅ **Sitemap, `hreflang` e imagem social só com os publicados**
  Com `pt-br`, o sitemap tem 5 URLs, nenhuma com `/en` ou `/es`, e `/en/opengraph-image` redireciona para a versão em
  português. Com `pt-br,en`, cada página declara `pt-br`, `en` e `x-default`, sem `es`.

- [x] ✅ **Quem salvou um idioma desligado não vê erro**
  Uma conta com `en` salvo entra num produto só em português e cai no painel em português. A aba de preferências abre
  sem o campo de idioma, salvar o tema funciona e o documento continua com `en`.

- [x] ✅ **Com dois ou mais idiomas, salvar grava o que está na tela**
  Uma conta com `en` salvo num produto `pt-br,es` vê "Português" no campo, com as opções "Português" e "Español". Ao
  salvar, o documento passa a `pt-br`.

- [x] ✅ **E-mail e checkout caem no padrão**
  Com `pt-br`, um pedido com `locale: "en"` é aceito, sem erro de validação. No e-mail de redefinição de senha e no da
  lista de espera, assunto, `lang` e links saem em português. As URLs de retorno do checkout em `/pt-br` têm teste de
  rota com o repositório simulado; a Stripe real é o critério 🔒 abaixo.

- [x] ✅ **A lista de espera guarda o idioma resolvido e o CSV preserva o histórico**
  Um cadastro novo com `locale: "en"` num produto só em português grava `pt-br`. Um registro antigo com idioma
  suportado continua com o valor que tinha (coberto pelo teste do mapper).

- [x] ✅ **Onboarding de um passo com um idioma**
  A conta nova vê "Passo 1 de 1" e o botão "Concluir", informa o nome e entra no painel. O documento fica com
  `completedAt` preenchido e a auditoria registra `account.onboarding.complete`.

- [x] ✅ **Quem parou no passo de idioma não entra em laço**
  Com `onboarding.step` em `preferences` e `completedAt` nulo, a pessoa cai no painel, e abrir `/onboarding` também leva
  ao painel.

- [x] ✅ **Configuração inválida falha no build**
  Com `fr`, ou com `en` sem `NEXT_PUBLIC_DEFAULT_LOCALE`, o `next build` de `api`, `app` e `web` sai com código 1 e a
  mensagem cita a variável e o que corrigir. Com `en` e padrão `en`, o build passa.

- [x] ✅ **A suíte passa com as variáveis do fork no ambiente**
  Com as duas variáveis em `en`, o `vitest` rodado direto nos 14 workspaces, sem o cache do turbo, passa inteiro. O
  teste de paridade continua cobrando os três idiomas.

- [x] ✅ **O kickoff informa o valor**
  Marcar e desmarcar idiomas muda a dica do campo (`NEXT_PUBLIC_LAUNCH_LOCALES=pt-br,en`), o quadro "Variáveis a
  configurar" e o texto da etapa "Revisar". O idioma padrão fica sempre marcado.

- [ ] 🔒 **Redirecionamento atrás do rewrite da Vercel**
  No `single` publicado, o redirecionamento do painel deve ficar no domínio público. Localmente a `Location` sai
  relativa; só o deploy confirma o comportamento atrás do rewrite.

- [ ] 🔒 **E-mail entregue pela Resend e checkout na Stripe real**
  A rodada usou um servidor local no lugar da Resend e não tem chave da Stripe. Falta conferir a caixa de entrada e o
  idioma da tela de checkout num ambiente com as duas contas.

- [ ] 🔒 **Efeito na busca de um idioma desligado**
  As páginas de um idioma já indexado devem sair do índice e o `sitemap.xml` novo precisa ser reenviado. Só dá para
  acompanhar no Search Console, em produção.

## Roteiro de teste manual

Pré-requisitos: JDK 21, `pnpm emulators` e `pnpm seed`. A variável é lida no build, então cada troca de lista pede
`next build` e `next start` novos (ou reiniciar o `pnpm dev`). Use o mesmo valor em `api`, `app` e `web`.

| # | Configuração | Passo | Esperado |
|---|---|---|---|
| 1 | `pt-br` | Abrir `http://localhost:3001/en/pricing?utm_source=x` | Vai para `/pt-br/pricing?utm_source=x` |
| 2 | `pt-br` | Conferir o cabeçalho e o menu do celular da landing | Sem seletor de idioma, só o de tema |
| 3 | `pt-br` | Abrir `http://localhost:3001/sitemap.xml` | Só URLs `/pt-br` |
| 4 | `pt-br` | Criar a conta `qa-launch-locales@example.com` e confirmar o e-mail | Onboarding "Passo 1 de 1", botão "Concluir", depois o painel |
| 5 | `pt-br` | No emulador, mudar `preferences.locale` da conta para `en` e abrir `/en/account?tab=preferences` | URL em `/pt-br`, sem campo de idioma |
| 6 | `pt-br` | Escolher o tema "Escuro" e salvar | Tema muda; `preferences.locale` continua `en` |
| 7 | `pt-br` | Pedir redefinição de senha, trocar `/pt-br/` por `/en/` no link e abrir sem sessão | Tela em português; a senha nova funciona |
| 8 | `pt-br,en` | Abrir o seletor da landing e o do painel | Duas opções |
| 9 | `pt-br,en` | Abrir `/es/pricing` com o cookie `x-locale=en` | Vai para `/pt-br/pricing` |
| 10 | `pt-br,es` | Conta com `en` salvo abre as preferências e salva | Campo mostra "Português"; grava `pt-br` |
| 11 | vazia | Abrir `/en/pricing` e o seletor | 200 e três idiomas |
| 12 | `fr`, depois `en` | `pnpm --filter web build` (repetir em `app` e `api`) | Falha com mensagem que cita a variável |
| 13 | qualquer | `pnpm kickoff`, etapa "Mercado e preço", marcar idiomas | A dica e "Variáveis a configurar" acompanham |
