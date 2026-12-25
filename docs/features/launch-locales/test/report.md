# QA: launch-locales

Rodada de 2026-12-24 sobre `feat/launch-locales` (`9972dd2e`), mais os testes criados aqui.

**Resultado: aprovado.** Os 12 itens da revisão se confirmaram e nenhum defeito do código da entrega apareceu. Três
critérios ficam 🔒 porque dependem de Vercel, Resend, Stripe e Search Console. O status item a item está em
[`criterios-aceite.md`](criterios-aceite.md).

## Verificar no `/test`

As builds foram de produção (`next build` e `next start`), contra os emuladores.

| # | Item | Veredito | O que foi medido |
|---|---|---|---|
| 1 | Token em idioma desligado | Confirmado | Link do e-mail capturado, `/pt-br/` trocado por `/en/`: a tela abriu em `/pt-br/reset-password` com o mesmo `oobCode`, mostrou "Senha alterada" e o login com a senha nova respondeu 200 no emulador |
| 2 | Layout `single` | Confirmado localmente | `curl -sI` em `/en/dashboard?x=1` pela porta da landing: 307 com `location: /pt-br/dashboard?x=1`. Com `-L`, 2 saltos até o login com `redirect` preservado. O rewrite da Vercel não dá para medir aqui |
| 3 | Onboarding com um idioma | Confirmado | "Passo 1 de 1", "Concluir", `completedAt` preenchido, auditoria `account.onboarding.complete`. Com o passo forçado em `preferences`, o painel abriu e `/onboarding` voltou para ele |
| 4 | Preferências com `en` salvo | Confirmado | Com `pt-br`, salvar o tema deixou `locale: en` no documento. Com `pt-br,es`, o campo mostrou "Português" e salvar gravou `pt-br` |
| 5 | `app` e `api` com lista válida | Confirmado | `build` e `start` passaram com `pt-br` e com `pt-br,es`; `/health/ready` 200 |
| 6 | Seletor depois da hidratação | Confirmado | Sem seletor, borda ou espaço sobrando em `Navbar`, `TopNavbar`, menus do celular, login, cadastro, confirmação de e-mail, onboarding e landing. As passadas cobriram 390 px, 1440 px, claro e escuro, sem fazer toda combinação em toda tela. Nenhum erro de página nessas telas com `pt-br`; `scrollWidth` sem estouro |
| 7 | Dois idiomas | Confirmado | Landing com `pt-br,en`: seletor "Português / English", `hreflang` `pt-br`, `en` e `x-default`, `/es/pricing` 307 para `/pt-br/pricing` com cookie `en`. Painel com `pt-br,es`: seletor e preferências com duas opções |
| 8 | Sem a variável | Confirmado | Com a variável vazia e também removida do ambiente no build: três opções nos dois seletores, 15 URLs no sitemap, `/en/pricing` 200 |
| 9 | E-mail | Confirmado | `POST /waitlist` com `locale: "en"` respondeu 200; assunto "Você está na lista de espera de next-boilerplate", `lang="pt-br"`, link `/pt-br/waitlist/leave`, documento com `pt-br`. O e-mail de redefinição também saiu em português |
| 10 | Build inválido | Confirmado | `fr` e `en` nos três apps: código 1, com a mensagem de cada caso. `en` com padrão `en` passa |
| 11 | Suíte com as variáveis do fork | Confirmado | `vitest run` direto em cada um dos 14 workspaces com as duas em `en`: todos saíram com 0 |
| 12 | Kickoff | Confirmado | A dica foi de `pt-br` a `pt-br,en`, `pt-br,en,es` e `pt-br,es`; "Variáveis a configurar" e "Revisar" acompanharam. Nada foi salvo em `docs/product/` |

Do handoff, além dos itens acima: o bundle do cliente com a lista definida escondeu o seletor depois da hidratação, o
que confirma a substituição do valor pelo Next.

## Testes

| Comando | Resultado |
|---|---|
| `pnpm test` (raiz, JDK 21, antes dos testes novos) | 15/15 tasks sem cache. `api` 2845, `app` 2015, `web` 512, `design-system` 311, `auth` 282, `email` 261, `shared` 128, `internationalization` 98 (com a paridade), `next-config` 78, `security` 65, `analytics` 58, `sdk` 41, `e2e` (unitários) 41, `payments` 19, `api` no emulador 413 |
| `pnpm test` (raiz, depois dos testes novos) | 15/15; `app` 2018 e `web` 515 |
| `vitest run` por workspace com as duas variáveis em `en` | 14/14 com saída 0 |
| `pnpm --filter <ws> typecheck` em `api`, `app`, `web`, `internationalization`, `next-config`, `email`, `design-system` | saída 0; `app` e `web` repetidos depois dos testes novos |
| `pnpm check` | 1520 arquivos, sem erro |
| `pnpm kickoff:test` | 70 passam |
| `pnpm e2e` (portas 3100 a 3102) | 45 passam. O log do `next dev` registrou `Error: aborted` no `app` sem derrubar teste |

### Testes criados

| Arquivo | O que prova |
|---|---|
| `apps/app/__tests__/onboardingPreferencesStep.test.tsx` (novo) | com `pt-br,en`, o passo oferece só "Português" e "English" |
| `apps/app/__tests__/accountPreferencesForm.test.tsx` | com `pt-br,en` e `es` salvo, o corpo enviado leva `pt-br` |
| `apps/app/__tests__/onboardingClient.test.tsx` | passo `preferences` vindo da API com o painel em um idioma mostra "1 de 1" |
| `apps/web/__tests__/rootLayoutAuthProvider.test.tsx` | `generateStaticParams` do layout só com os publicados |
| `apps/web/__tests__/openGraph.test.ts` | o mesmo para a imagem social |
| `apps/web/__tests__/seo.test.ts` | `x-default` segue o idioma padrão configurado |

Nenhum teste novo precisa de emulador ou de app no ar. A entrega não muda consulta, índice nem regra, então o nível de
unidade basta. O restante das rotas e módulos tocados já tinha teste do `/develop`.

### Lacunas herdadas da revisão

| Lacuna | Veredito |
|---|---|
| `OnboardingPreferencesStep` com um idioma | Fora de escopo: o passo não é oferecido |
| `generateStaticParams` com lista restrita | Fechada |
| `OnboardingPreferencesStep` com `pt-br,en` | Fechada |
| Envio das preferências com `pt-br,en` e `es` salvo | Fechada |
| Passo `preferences` vindo da API com o painel em um idioma | Fechada |
| `x-default` com padrão fora de `pt-br` e lista restrita | Fechada |

## Interface

Nas telas tocadas, o que vence a tela continua o mesmo de antes: o botão principal no login, no onboarding e nas
preferências, e o título com "Criar conta" na home. A entrega só tira elementos.

`impeccable`: o `detect` nos seis `.tsx` de UI do diff devolveu lista vazia. Não rodei `critique`, porque não há tela
nova nem reformulada.

| Dimensão | Nota (todas as telas tocadas) | Base |
|---|---|---|
| Acessibilidade | 3 | Foco por Tab no seletor com anel de 3 px; alvos acima de 24 px |
| Performance | 4 | A entrega remove elementos e não anima nada |
| Tema | 4 | Claro e escuro conferidos, sem valor novo fora dos tokens |
| Responsivo | 3 | Sem estouro em 390 px; alguns alvos abaixo de 44 px |
| Integridade | 4 | `detect` sem achado |

Sem P0 ou P1.

O `sloplint` acusou 1 `FAIL` (sem `:focus-visible` no arquivo) e 2 `REFLEX`. O `FAIL` é falso positivo: o anel medido
vem do `Button` do design system. A camada renderizada dele não rodou por falta do `puppeteer-core`.

### Sugestões de design (P3, sem bloquear)

- "Trocar idioma" e "Alternar tema" medem 36x36 nas telas de entrada; no menu do celular da landing, o seletor tem
  32 px de altura. Já era assim.
- A aba de preferências diz "Tema e idioma acompanham a sua conta" mesmo sem o campo de idioma (decisão 2 da revisão).
- A home do modelo continua anunciando "três idiomas" com um só publicado. O plano deixou a copy para o fork.

`break-ui`, `animation-performance` e `review-animations` não se aplicam: não há dado novo na tela nem movimento.

## Observação sem reprodução

Numa sessão reaproveitada do browser, na configuração sem a variável, o `agent-browser` registrou um `Minified React
error #419` (um limite de Suspense que o servidor não concluiu). Em mais de dez cargas em sessão nova, incluindo três
repetições da mesma sequência, na build de produção e no `next dev`, o erro não voltou, e o log do servidor não tem
nada. Não atribuí à entrega.

## Ambiente

Subi, e derrubei ao terminar:

- emuladores de Auth, Firestore e Storage do projeto `demo-next-boilerplate` (9099, 8080, 9199, 4001);
- `api`, `app` e `web` em 3102, 3100 e 3101, reconstruídos para cada lista;
- um servidor local na porta 4599 no lugar da Resend (`RESEND_BASE_URL`);
- o kickoff na 3010;
- uma sessão do `agent-browser` (`launch-locales-qa`).

Não reutilizei processo de ninguém. No fim, as portas estavam livres e não havia sessão aberta. O ambiente saiu dos
`.env.example`, exportado no shell; nenhum `.env.local` foi criado. A `api` em modo de produção exige uma conta de
serviço, então gerei uma chave descartável fora do repositório e apaguei depois. Removi os `.next` das três builds e os
logs de debug do Firestore.

As contas `qa-launch-locales@example.com` e as do seed existiram só nos emuladores e morreram com eles. Nenhum projeto
real foi usado.

## O que falta testar

- Rewrite da Vercel no `single`, entrega pela Resend, checkout na Stripe real e saída do índice de busca. Os três
  critérios 🔒 cobrem esses pontos.
- Área admin sob impersonação não teve passada própria: usa o mesmo seletor e o mesmo proxy do painel comum.

## Evidências

Os prints estão em `test/e2e/`, que o `.gitignore` descarta. As medições acima são o registro que fica.
