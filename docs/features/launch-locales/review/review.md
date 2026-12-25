# Revisão: launch-locales

Escopo: `git diff origin/main...HEAD` (75 arquivos). A revisão leu o código e rodou só os gates estáticos. Nenhum app
subiu e, fora o pacote de i18n, nenhuma suíte rodou.

**Veredito: segue para o `/test`.** Nenhum bloqueante. As correções desta etapa são só de documentação.

## Branch

`feat/launch-locales`, nomeada pelo board e reutilizada, com base em `origin/main`. O nome passa no regex do `/review`
(vários apps, sem `project`).

## Achados

| Sev. | Onde | Problema | Ação |
|---|---|---|---|
| 🟡 | `docs/delivery/05-legal-policies.md:35,58,69,96,113,268` | O roteiro de entrega exigia 200 "nos três idiomas". Num fork com lista restrita, os idiomas desligados respondem 307, então o item reprovaria uma configuração correta | Corrigido |
| 🟡 | `docs/delivery/03-product-quality.md:36,72,100` | A mesma exigência em celular, formulários e 404. O develop só tinha ajustado sitemap e i18n | Corrigido |
| 🟡 | `docs/FORKING.md:305` | "O dado salvo não é reescrito" só vale com um idioma no ar. Com dois ou mais, salvar as preferências envia o idioma do campo (`AccountPreferencesForm.tsx:100-103`), e o antigo se perde | Corrigido |
| 🟢 | `docs/SETUP.md:104-105` | Sem linha em branco, as duas variáveis viravam um parágrafo só | Corrigido |
| 🟢 | `packages/internationalization/utils.ts:89-92` | Com a lista vazia, `assertLaunchLocales` não olha o idioma padrão. `NEXT_PUBLIC_DEFAULT_LOCALE=fr` passa no build e chega cru ao `x-default` (`seo.ts:83`) e ao rewrite de `/favicon.ico` (`apps/web/proxy.ts:157`). Já era assim antes | Decisão 1 |
| 🟢 | `translations/apps/app/pages/common/account.ts:316,801,1289` | A aba de preferências fala em "Tema e idioma" mesmo sem o campo de idioma | Decisão 2 |
| 🟢 | `specs/BACKLOG.md` | A spec está `in-progress`, mas o backlog não a cita e diz "Em andamento: Nenhuma" | Decisão 3 |

## Correções aplicadas

- `docs/delivery/03-product-quality.md` e `05-legal-policies.md`: as medições passam a valer para "cada idioma
  publicado", e o `$LOCALE` do 05 é definido pela variável. As frases que descrevem o core ("existe nos três idiomas")
  continuam.
- `docs/FORKING.md` §3.4: diz quando salvar as preferências mantém o idioma gravado e quando o substitui.
- `docs/SETUP.md`: linha em branco entre as duas variáveis.

## Raio de impacto

`resolveLocale` e `getTranslations` passaram a devolver só idioma publicado. O contrato do `@repo/sdk` não mudou.

Procurei consumidores por `locales`, por literais `"pt-br"`, `"en"` e `"es"` e por caminhos com idioma fixo. Nenhum
ficou sem migrar entre os que oferecem idioma ao usuário. Os que continuam com os três são estes:

- Validação de entrada: `auth`, `account`, `contact`, `organization`, `payments` e `waitlist` na API, mais
  `accountFormSchema.ts:53` e `onboardingFormSchema.ts:8` no painel. A spec pede isso, para não recusar quem tem o
  idioma salvo.
- Reconhecimento de prefixo na URL: `packages/auth/redirect.ts:6`, `localePath.ts:10,30`, `emailVerification.ts:13`,
  `onboarding.ts:68`, `DocumentLangSync.tsx:8`. Precisam reconhecer `/en` para o proxy trocá-lo.
- Mapas de formatação: Stripe, Open Graph, calendário e preço.
- Moeda por idioma: `billing-currency.ts:36` recebe o idioma cru de `payments/plans` e `payments/products`. A tela
  manda o idioma da URL, que é publicado; só uma aba aberta antes do deploy divergiria.

`getLocales` saiu do pacote e não tem mais referência no repositório.

## Segurança

Revisão focada, em modo de orientação. Nenhum achado.

- **Redirecionamento aberto:** o destino sempre começa com `/{idioma}` (`utils.ts:78-85`) e é resolvido contra
  `request.url`. `/en//evil.com` fica no mesmo host, com teste.
- **Parâmetros:** só vão para o mesmo host. No painel, a troca de idioma acontece antes da checagem de sessão, então o
  token de `/en/reset-password` chega à tela, e o `?redirect=` continua passando por `postAuthRedirectTarget`.
- **Laço:** o destino é sempre um idioma publicado, e caminho publicado não redireciona.
- **Header `x-request-locale`:** os proxies sobrescrevem o valor do navegador. Fora do `matcher`, ele escolhe no máximo
  um idioma publicado.
- **Idioma salvo:** o schema da API continua fechado nos três valores. As mensagens do build citam só a lista de
  idiomas.

## Interface

`web-design-guidelines` nos seis `.tsx` de UI: nenhum achado introduzido pelo diff. Os seletores retornam `null` depois
dos hooks, e os dois blocos do `TopNavbar` somem junto com a borda. `sloplint --scope component` repetiu o resultado do
handoff: 1 `FAIL`, 4 `REFLEX` e 1 `WARN`. A dispensa procede, porque o foco e os demais estados vêm do `Button` e do
`DropdownMenu` do design system. O gate de 6 perguntas depende da tela renderizada e fica para o `/test`.

## Verificar no `/test`

A lista é lida no build: cada configuração pede `build && start` novo.

1. **Token em idioma desligado (maior risco).** Com `pt-br` e emulador, peça a redefinição de senha, troque `/pt-br/`
   por `/en/` no link recebido e abra sem sessão. Esperado: 307 para `/pt-br/reset-password` com os mesmos parâmetros, e
   a senha nova funciona.
2. **Layout `single`.** Com as duas zonas no ar e `pt-br`, rode `curl -sI "http://localhost:3001/en/dashboard?x=1"`.
   Esperado: `Location` no host público (3001) ou relativa, com `?x=1`, sem laço ao seguir com `-L`. O plano leu isso no
   código do Next e ninguém mediu.
3. **Onboarding com um idioma.** Conta nova, `api` e `app` com `pt-br`. Esperado: "Passo 1 de 1", botão "Concluir",
   `completedAt` no documento e o evento de auditoria. Depois, ponha `onboarding.step` em `preferences` com
   `completedAt: null` no emulador e entre: a pessoa cai no painel, sem laço.
4. **Preferências com `en` salvo.** Com `pt-br`, salve só o tema e confira no documento que `preferences.locale` continua
   `en`. Com `pt-br,es`, a mesma conta mostra "Português" no campo, e salvar grava `pt-br`.
5. **`apps/app` e `apps/api` com lista válida.** `NEXT_PUBLIC_LAUNCH_LOCALES=pt-br pnpm --filter <app> build` e `start`.
   Só a `web` passou por isso.
6. **Seletor depois da hidratação.** Com `pt-br`, sem seletor, borda ou espaço sobrando em `Navbar`, `TopNavbar`, menu do
   celular, telas de entrada e cabeçalho da landing; 390 px e 1440 px, claro e escuro. Console sem erro de hidratação.
7. **Dois idiomas.** Com `pt-br,en`, seletor e preferências com duas opções, `hreflang` com `pt-br`, `en` e `x-default`, e
   `/es/pricing` em 307 para `/pt-br/pricing`, mesmo com o cookie `x-locale=en`.
8. **Sem a variável.** Seletor com três opções no navegador (o Next não substitui variável ausente no bundle), três URLs
   por página no sitemap e `/en/pricing` em 200.
9. **E-mail.** Com `pt-br`, `POST /waitlist` com `locale: "en"`: aceito, com assunto e link em português no log ou no
   mock de envio.
10. **Build inválido.** `NEXT_PUBLIC_LAUNCH_LOCALES=fr` e `=en` (sem idioma padrão) saem com código 1 nos três apps.
11. **Suíte com as variáveis do fork.** Rode `vitest` direto em cada workspace com as duas em `en`. A medição do handoff
    passou pelo turbo, que tem cache, e `design-system` e `shared` não têm o `next` que faz o turbo incluir as
    `NEXT_PUBLIC_*` no hash.
12. **Kickoff.** Em `pnpm kickoff`, marcar e desmarcar idiomas muda a dica do campo e "Variáveis a configurar".

Fora do alcance local: rewrite da Vercel no `single`, entrega pela Resend e checkout na Stripe real.

## Lacunas de teste

| Lacuna | Origem | Veredito |
|---|---|---|
| `OnboardingPreferencesStep` com um idioma | handoff | Fora de escopo: o passo não é oferecido nesse caso |
| `generateStaticParams` do layout e da imagem social | handoff | Aberta em parte. Os dois têm teste com os três idiomas (`rootLayoutAuthProvider.test.tsx:96`, `openGraph.test.ts:177`), ao contrário do que o handoff diz. Falta o caso com lista restrita |
| `OnboardingPreferencesStep` com `pt-br,en` | revisão | Aberta: nada prova que `es` sai das opções |
| Envio das preferências com `pt-br,en` e `es` salvo | revisão | Aberta: o teste confere o rótulo do campo, não o corpo enviado |
| Passo `preferences` vindo da API com o painel em um idioma | revisão | Aberta: é o caso que o `Math.max(0, ...)` de `OnboardingClient.tsx:57` protege |
| `x-default` com `NEXT_PUBLIC_DEFAULT_LOCALE` fora de `pt-br` e lista restrita | revisão | Aberta, prioridade baixa |

## Decisões

| # | Decisão | Regra | Produto? |
|---|---|---|---|
| 1 | Manter o build sem erro quando a lista está vazia e o idioma padrão é inválido. A spec pede que nada mude sem a variável, e o defeito é anterior. Vale um item no backlog | `spec` | não |
| 2 | Manter "Tema e idioma acompanham a sua conta" na aba de preferências. A alternativa é trocar a mesma chave nos três idiomas por uma frase que sirva aos dois casos, como "Suas preferências acompanham a sua conta" | `least_impact` | sim |
| 3 | Não editar `specs/BACKLOG.md`. A fila é da auditoria, e `/spec --close` ajusta as linhas da spec depois do `/test` | `policy` | não |

As 16 decisões do plano e a do handoff seguem valendo. O que foi entregue corresponde ao corte de MVP da spec.

## Pendências de infra

Nenhuma bloqueia. Estão em `docs/PRE-PRODUCTION.md`, item 26: as duas variáveis com o mesmo valor em `api`, `app` e
`web`, deploy dos três e reenvio do `sitemap.xml` ao desligar um idioma já indexado.

## Gates

| Comando | Resultado |
|---|---|
| `pnpm check` | 1519 arquivos, sem erro |
| `pnpm --filter <ws> typecheck` em `api`, `app`, `web`, `internationalization`, `next-config`, `email`, `design-system` | saída 0 nos sete |
| `pnpm --filter @repo/internationalization test` | 98 passam em 9 arquivos, com a paridade |

Não rodei `/code-review`, `vercel-react-best-practices`, `seo-audit` nem `ai-seo` como skills. A conferência de
`hreflang`, sitemap e `canonical` foi por leitura.

## Plano de commits

1. `docs: scope delivery checks to published locales`
   - `docs/FORKING.md`
   - `docs/SETUP.md`
   - `docs/delivery/03-product-quality.md`
   - `docs/delivery/05-legal-policies.md`
2. `docs(features): launch-locales`
   - `docs/features/launch-locales/STATE.md`
   - `docs/features/launch-locales/review/review.md`

Commits realizados:

- `f4511ef4` docs: scope delivery checks to published locales
- `docs(features): launch-locales`: este relatório e o `STATE.md`

Os dois foram enviados para `origin/feat/launch-locales`.
