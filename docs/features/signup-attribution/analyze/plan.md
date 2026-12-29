# De onde vieram os cadastros: plano

Spec de origem: `specs/features/signup-attribution.md`. Branch: `feat/signup-attribution`. As referências
`arquivo:linha` foram conferidas em 2026-12-29, já com `origin/main` (commit `8b8b0616`) na branch.

Instrumento deste plano: leitura de código e `git grep`. Nenhum teste, typecheck ou navegador foi executado. O que
depende de medição está em "Verificar no `/test`".

---

# Etapa 1: análise

## 1. Contexto, objetivo e corte

Um fork publica a landing em vários canais e não sabe de qual deles veio cada cadastro. O GA4 só conta quem aceitou
cookies, e a medição nasce negada (`packages/analytics/consent.ts:93-95`). A lista de espera guarda `home` ou `pricing`
(`packages/sdk/src/types/waitlist/waitlist.ts:1`), que é a página do formulário, não o canal.

Ao terminar, o admin abre a home, escolhe 7, 30 ou 90 dias e vê quantos cadastros e quantas inscrições vieram de
cada origem.

| Item do corte | Como este plano atende |
|---|---|
| UTM gravada no cadastro | `signupOrigin.source/medium/campaign` no perfil |
| Sem UTM, só o domínio de origem | `signupOrigin.referrer`, só o hostname |
| Lista de espera, senha e login social, em `split` e `single` | mesmo helper nos três; nos links, a origem vai na query |
| Contagem por origem na home do admin, com período | `GET /users/signup-origins?days=` e a seção "Origem dos cadastros" |
| Aparece na exportação e some com a conta | o campo mora no documento de perfil, que a exportação já copia e a exclusão já apaga |

**Fora de escopo:** atribuição com vários pontos de contato, identificador de clique, custo de mídia, receita por canal,
backfill e guardar a origem no navegador (cookie, `localStorage`, `sessionStorage`).

**Apps:** `api`, `app` (área admin e telas de autenticação), `web`. **Pacotes:** `sdk`, `shared`, `auth`,
`design-system` (só o repasse de uma prop), `internationalization`. **Modo de produto:** os dois, sem diferença. Não
depende de plano nem de assinatura.

## 2. Todos os caminhos que criam perfil

A criação passa por `createDefaultUserProfile` (`apps/api/(shared)/lib/user-merge.ts:67-103`) ou por
`userRepository.create` direto.

| Caminho | Onde | O que grava hoje | Origem |
|---|---|---|---|
| Cadastro por senha (landing e painel) | `apps/api/app/(routes)/auth/sign-up/route.ts:91` | `type`, `reference_id`, `onboarding`, `lifecycleEmails` | entra na mesma escrita, vinda do corpo |
| Login social no painel | `auth/sign-in/provider/route.ts:67` → `getMergedUserByUid` → `findOrCreateProfile` (`user-merge.ts:41-60`) | o mesmo | entra na criação, ou no preenchimento descrito em §2.1 |
| Login social na landing | nenhuma rota de cadastro: `packages/auth/provider.tsx:532` escreve o cookie e navega; o perfil nasce depois, em `GET /auth/me` | o mesmo, sem idioma | a landing passa a chamar a rota do provedor (§2.2) |
| `GET /auth/me` | `auth/me/route.ts:20` | o mesmo, sem idioma | não recebe origem; é o concorrente do §2.1 |
| Login por senha de conta Auth sem perfil | `auth/sign-in/route.ts:46` | o mesmo | fica sem origem: é conserto de conta existente |
| Admin edita usuário sem perfil | `users/[id]/route.ts:106` | o mesmo | fica sem origem |
| Admin cria usuário | `apps/api/app/(routes)/users/route.ts:81` | `reference_id`, `type` | fica sem origem: ninguém chegou por canal nenhum |
| Link mágico | `auth-action-links.ts:48-50,102` | não cria: exige conta com senha e e-mail confirmado | não se aplica |
| Convite | `InvitationAcceptance.tsx:129-130` leva para `/sign-up` ou `/sign-in` | usa os caminhos acima | igual aos caminhos acima |
| Seed e `create-dev-admin` | `apps/api/scripts/seed-emulator.mjs:149` | documento cru | o seed ganha origens de exemplo |

Os guards só leem o perfil. O único webhook é o de pagamentos, que também não cria.

### 2.1 Corrida no login social e proteção contra sobrescrita

No painel, `onIdTokenChanged` (`packages/auth/provider.tsx:400-434`) grava o cookie em paralelo com
`signInWithProvider`. Outra aba ou um layout renderizado no servidor pode chamar `/auth/me` antes e criar o perfil sem
origem. A regra fica em `findOrCreateProfile`:

1. **Perfil não existe:** cria com `signupOrigin`.
2. **Perfil existe, não tem `signupOrigin`, foi criado há no máximo 300 s e a requisição trouxe origem:** preenche em
   transação, que relê o documento e confere as duas condições de novo.
3. **Qualquer outro caso:** não escreve. O login posterior de quem já tem conta cai aqui, porque `createdAt` é antigo.

A transação só abre no caso 2, então o login comum não ganha leitura nem escrita. A janela é a mesma de
`isRecentAuthTime` (300 s), que a rota já exige do token.

Limite aceito: quem se cadastra por senha sem origem e, em menos de 5 minutos, entra com Google por um link com UTM
recebe essa origem.

`findOrCreateProfile` já lê e depois cria fora de transação, então duas requisições simultâneas podem criar dois perfis.
Isso existe hoje e fica fora desta tarefa. A ordem do §2.2 reduz a chance na landing.

### 2.2 Login social da landing

O provedor abre em popup (`packages/auth/client.ts:234-237`), portanto a janela principal não sai da página e
`document.referrer` nunca vira `accounts.google.com`.

A landing nunca chama `POST /auth/sign-in/provider`. `AuthProvider` ganha a prop opcional `onNewAccount`, repassada por
`packages/design-system/providers/auth.tsx`. Quando o Firebase diz que a conta é nova (`isNewAccount`,
`packages/auth/client.ts:239`), o provider aguarda a prop **antes** de levar a pessoa ao painel, com teto de 3 s e falha
engolida. A landing passa uma função que chama `apiClient.authApi.signInWithProvider({ idToken, locale, signupOrigin })`.
Login de quem já tem conta não faz chamada nova.

O cookie não espera por essa chamada: `onIdTokenChanged` o grava em paralelo assim que o popup fecha
(`packages/auth/provider.tsx:400-434`). Isso não cria perfil, porque o header da landing fica no layout raiz
(`apps/web/app/[locale]/layout.tsx:53`) e só lê a sessão ao montar (`useLandingSession.ts`). O perfil nasceria no painel,
que só abre depois da chamada. Se outra aba criar o perfil antes, vale o preenchimento do §2.1.

A tela de cadastro da landing precisa de um ajuste junto. `sign-up-form-client.tsx:92-96` navega para a home assim que
`user` existe, então a espera de até 3 s mostraria a home antes do painel. A tela de login já resolve isso com
`signInStartedHereRef` (`sign-in-form-client.tsx:45-85`): quem começou o login ali é levado pelo provider. O cadastro
passa a usar a mesma regra no botão do Google. O fluxo por senha continua como está.

Efeito colateral desejável: a rota também agenda o e-mail de boas-vindas (`provider/route.ts:76-80`) e grava o idioma.
Hoje quem cria conta com Google pela landing não recebe nenhum dos dois nesse momento. Por isso a chamada acontece para
toda conta nova, com ou sem origem; chamar só com origem mandaria boas-vindas a uns e não a outros.

## 3. Como a origem viaja só pela URL

### 3.1 Leitura

O módulo compartilhado lê `window.location.search` e `document.referrer` **uma vez, quando é avaliado**, e guarda o
resultado numa constante. Isso é memória do documento aberto: some no reload e ao fechar a aba, e não há nada gravado no
dispositivo. A navegação interna da landing é client-side e mantém o documento, então quem entra em
`/?utm_source=x`, passa por preços e clica em cadastrar continua com a origem.

O header da landing é client component (`header/index.tsx:1`), aparece em todas as páginas e importa `ZoneLink`. O
módulo é avaliado na hidratação da primeira página, seja home, preços, blog ou jurídico.

Precedência: UTM da URL; `referrer_domain` da URL; `document.referrer`. Se há qualquer UTM, o domínio não é gravado.

### 3.2 Onde a query se perde hoje

| Ponto | Evidência | Com este plano |
|---|---|---|
| Links internos da landing (menu, logo, rodapé, blog, FAQ) | `Link` sem query | sem mudança: o documento continua vivo |
| Hero, CTA final e blog → cadastro | `hero.tsx:42`, `cta.tsx:36`, `mdx-components.tsx:13` | `ZoneLink` acrescenta a origem ao `href` |
| Header → entrar e cadastrar, desktop e mobile | `header/index.tsx:248,260,327` | `ZoneLink` |
| Preços → cadastro com `redirect` | `plan-card.tsx:72`, `pricingCta.ts:22-43` | `ZoneLink`, preservando `redirect` |
| Preços em `split` sem assinatura: `appUrl` puro | `pricingCta.ts`, coberto por `pricingCta.test.ts` | `ZoneLink` acrescenta, e o proxy do painel leva adiante |
| Painel: visita sem sessão vai para `/sign-in` | `apps/app/proxy.ts:258-264` zera `url.search` e esconde a query em `redirect` | o proxy copia os quatro parâmetros para a URL de `/sign-in` |
| Entrar ↔ cadastrar no painel | `withRedirectQuery` só leva `redirect` (`SignInForm.tsx:118`, `SignUpFormClient.tsx`) | sem mudança: navegação client-side, mesmo documento |
| Entrar ↔ cadastrar na landing | `sign-in-form-client.tsx:223-225`, `sign-up-form-client.tsx:269-271` | sem mudança, mesmo motivo |
| Troca de idioma na landing | `language-switcher.tsx:68-79` já preserva `window.location.search` no clique | sem mudança |
| Redirect de idioma nos dois proxies | `apps/web/proxy.ts:177-181`, `apps/app/proxy.ts:247-251` preservam `search` | sem mudança |
| `single`: landing → painel por rewrite | a query chega inteira | sem mudança |
| Landing → painel, referrer | as respostas do repo mandam `Referrer-Policy: no-referrer` | o domínio viaja como `referrer_domain` na query |

Perdas conhecidas e aceitas: recarregar, ou abrir em aba nova, uma página interna depois de navegar; e chegar ao painel
por `/invite?utm_*`, porque o módulo só é avaliado na tela de cadastro (o produto não gera convite com UTM).

### 3.3 Domínio de origem

Só `http:` e `https:` contam. Do endereço sobra o hostname em minúsculas, sem `www.`. Ficam de fora o host atual,
`NEXT_PUBLIC_APP_URL` e `NEXT_PUBLIC_WEB_URL`, além de nomes sem ponto (`localhost`). Caminho e query do endereço de
origem são descartados no navegador e nunca chegam à API.

### 3.4 Renderização estática

Home, jurídico e blog são pré-renderizados (`apps/web/app/[locale]/layout.tsx:27`). Ler `searchParams` no servidor ou
usar `useSearchParams` tiraria essas páginas do pré-render ou exigiria `Suspense`. O link usa `useSyncExternalStore` com
snapshot vazio no servidor: o HTML em cache não muda e o `href` ganha a origem depois da hidratação. Clique antes da
hidratação perde a origem.

## 4. Dados

Campo novo nas coleções `user` e `waitlistEntry`:

```ts
signupOrigin?: { source?: string; medium?: string; campaign?: string; referrer?: string }
```

O campo fica **ausente** quando não há origem. O nome não colide com `waitlistEntry.source` (`home | pricing`), que
continua igual.

- **Lista de espera repetida:** `join` usa `batch.create` (`waitlist-entry.repository.ts:41-72`), que recusa id
  existente. A segunda inscrição do mesmo e-mail não troca a origem.
- **Mapper do perfil:** `userMapper.toDTO` copia o documento, então o campo passa. O payload de sessão usa lista de
  campos (`user.mapper.ts:85-100`), então a origem não vai para o cookie nem para `/auth/me`.
- **Índice:** nenhum. As consultas filtram e ordenam só por `createdAt`, que tem índice automático.
- **Rules:** nenhuma mudança; a negação padrão já fecha as duas coleções ao cliente.
- **Dados existentes:** contam como "Sem origem identificada". Sem backfill.

### 4.1 Contagem

A API lê os documentos do período com `.select("signupOrigin")`, do mais novo para o mais antigo, até 2.000 por
coleção, e agrupa em memória. Precedente: `subscription-cancellation.repository.ts` (`listRequestedSince`) e
`countLiveSubscriptionsByPrice`.

| Alternativa | Por que não |
|---|---|
| `count()` por origem | os nomes não são conhecidos antes; exigiria lista de canais e índice composto |
| Contador agregado | escrita extra em cada cadastro, decremento na exclusão e contagem errada se um dos lados falhar |

Custo: `select` reduz banda, mas cada documento lido é cobrado. O teto é de 4.000 leituras por abertura (2.000 de cada
coleção), e a resposta fica 60 s em cache no cliente. No limite, a resposta traz `truncated: true` e a tela avisa.

Regras da contagem:

- O período é móvel: agora menos 7, 30 ou 90 dias. O padrão é 30.
- O nome da linha é `source`; na falta, `referrer`; depois `campaign`; depois `medium`.
- `google` (UTM) e `google.com` (domínio) são linhas diferentes. Juntar exigiria tabela de equivalência.
- Entram as 10 maiores por total (cadastros + inscrições), com empate em ordem alfabética. O resto soma em "Outras
  origens", e "Sem origem identificada" vem por último, sempre fora do top 10.
- Perfil com exclusão lógica pelo admin e perfil criado pelo admin contam, igual a `countCreatedBetween`
  (`user.repository.ts:384`), para o total bater com o cartão de conversão. Conta excluída pela própria pessoa some,
  porque o documento é apagado.

## 5. Autorização, segurança e privacidade

- **A origem é texto que o cliente manda e pode ser forjada.** Quem chama a API direto grava o que quiser. Serve para
  comparar canais, nunca para autorizar, cobrar ou premiar indicação. Dizer isso no JSDoc do tipo no SDK.
- **Validação tolerante:** origem inválida vira ausência, nunca 400. Um link mal montado não pode impedir cadastro.
- **Normalização, no cliente e de novo na API:** remove `\p{C}` (controle e formatação, inclusive inversão de direção),
  colapsa espaços, apara, minúsculas, corta em 100 caracteres. `referrer` precisa casar com formato de hostname.
- **Exibição:** texto em JSX. Nada de `dangerouslySetInnerHTML`, e origem com cara de URL não vira link.
- **Agrupamento em `Map`**, para `__proto__` não ser caso especial.
- **Rota de contagem:** `requireAdminApi`. Sem sessão, 401 `AUTH_INVALID_TOKEN`; usuário comum, 403 `ADMIN_FORBIDDEN`. O
  admin personificando continua admin para o guard, que só recusa escrita (`(guards)/admin.ts:38-72`), então a leitura
  responde 200, igual a `/users/summary`. A home do admin não faz prefetch durante a personificação (`page.tsx`).
- **Exportação:** `toExportAccount` espalha o perfil (`account-export.ts:89-101`), então `account.signupOrigin` aparece
  sem código. Precisa de teste, senão alguém fecha a lista e o campo some.
- **Exclusão:** o passo `profile` apaga o documento. A inscrição na lista de espera é outra coleção, que a exclusão de
  conta não toca hoje; ver "Decisões tomadas sem você", D9.
- **Retenção:** as políticas de TTL cobrem `auditEvent`, `notification`, `organizationInvitation` e `paymentEvent`
  (`docs/ROPA.md`, "Prazos de retenção declarados"). A origem vive o mesmo que o perfil ou a inscrição.
- **Log:** não registrar a origem.
- **Texto de privacidade:** uma frase em "Dados que coletamos" nos 3 idiomas. O texto de consentimento da lista de
  espera não muda, então `WAITLIST_CONSENT_VERSION` fica igual.

## 6. Interface

**Propósito:** operar. O admin decide onde divulgar na semana que vem. **O que vence a tela:** a coluna de cadastros,
em ordem, com o nome do canal à esquerda. Sem gráfico: são até 12 linhas nomeadas com dois números, e a tabela
responde melhor e é acessível sem trabalho extra.

Direção: a mesma das seções vizinhas da home (`WaitlistSection.tsx`), com `h2`, descrição e controle à direita, sobre
cartão `bg-card shadow-card rounded-xl`. Nenhuma cor nova. Nada anima: troca de período é ação repetida.

| Estado | Tela |
|---|---|
| Carregando | esqueleto com o formato da tabela (cabeçalho e 4 linhas) |
| Trocando de período | linhas anteriores ficam com opacidade reduzida e `aria-busy`, via `keepPreviousData` |
| Vazio no período | "Nenhum cadastro nos últimos {days} dias." |
| Só "sem origem" | a linha aparece e, abaixo, a dica de como marcar um link |
| Erro | `LoadErrorState` com tentar de novo; o seletor continua acessível |
| Excesso | nome longo quebra com `[overflow-wrap:anywhere]`; "Outras origens" soma o resto; aviso se `truncated` |
| Lista de espera sem uso no período | a coluna não aparece |

Acessibilidade: `<table>` com `<caption className="sr-only">`, `<th scope>`, números à direita com `tabular-nums`,
`Select` com rótulo. Em 390 px a tabela tem no máximo 3 colunas curtas e não rola na horizontal.

- **Componente novo** para a `hallmark` no `/develop` (escopo de componente): `SignupOriginsSection`.
- **Para `/impeccable audit` no `/test`:** a home do admin (`/{locale}/admin`).
- **Sem lib nova**, toast ou confirmação: `pick-ui-library` e `ask-sonner` não se aplicam.
- `find-animation-opportunities` não foi executada; a decisão de não animar vem de `docs/DESIGN.md`.
- Referência externa: nenhuma consultada. Não há ThinkUI nem Uizze disponível nesta sessão.

## 7. Referências não lidas

Nenhuma pendente. A spec cita páginas do GA4 e do Open SaaS como evidência de mercado, que já é decisão tomada e não
foi reaberta.

---

# Etapa 2: blueprint técnico

## 8. Arquivos

| Arquivo | Novo? | Mudança |
|---|---|---|
| `packages/shared/utils/helpers/signupOrigin.ts` | novo | nomes dos parâmetros, normalização, leitura, `parseSignupOrigin`, `signupOriginQuery` |
| `packages/shared/__tests__/signupOrigin.test.ts` | novo | testes do helper |
| `packages/sdk/src/types/user/signup-origin.ts` | novo | `SignupOrigin`, `SIGNUP_ORIGIN_PERIODS`, `SignupOriginsDTO`; exportar no índice de tipos |
| `packages/sdk/src/types/user/user.ts` | existe | `UserDTO.signupOrigin?` |
| `packages/sdk/src/types/waitlist/waitlist.ts` | existe | `JoinWaitlistRequest.signupOrigin?` |
| `packages/sdk/src/actions/auth/action.ts` | existe | campo opcional em `SignUpRequest` e `SocialSignInRequest` |
| `packages/sdk/src/actions/user/user/action.ts` | existe | `signupOrigins(days)` |
| `apps/api/(shared)/validation/auth.schema.ts` | existe | campo nos dois schemas |
| `apps/api/(shared)/validation/waitlist.schema.ts` | existe | campo no schema |
| `apps/api/(shared)/validation/signup-origins.schema.ts` | novo | `parseSignupOriginsQuery` |
| `apps/api/(shared)/lib/user-merge.ts` | existe | `signupOrigin` nas opções; regra do §2.1 |
| `apps/api/(shared)/lib/signup-origins.ts` | novo | `summarizeSignupOrigins` |
| `apps/api/(shared)/repositories/user.repository.ts` | existe | `fillSignupOrigin`, `listSignupOriginsSince` |
| `apps/api/(shared)/repositories/waitlist-entry.repository.ts` | existe | `signupOrigin?` no `join`; `listSignupOriginsSince` |
| `apps/api/app/(routes)/auth/sign-up/route.ts` | existe | repassa a origem |
| `apps/api/app/(routes)/auth/sign-in/provider/route.ts` | existe | repassa a origem |
| `apps/api/app/(routes)/waitlist/route.ts` | existe | repassa a origem |
| `apps/api/app/(routes)/users/signup-origins/route.ts` | novo | contagem |
| `apps/api/scripts/seed-emulator.mjs` | existe | origem em parte dos perfis |
| `packages/auth/provider.tsx` | existe | prop `onNewAccount` |
| `packages/design-system/providers/auth.tsx` | existe | repassa a prop |
| `apps/web/shared/lib/signupOrigin.ts` | novo | hosts próprios, `isAccountEntryHref`, `withSignupOrigin` |
| `apps/web/shared/components/AccountEntryLink.tsx` | novo | client component do `href` com origem |
| `apps/web/shared/components/ZoneLink.tsx` | existe | delega links de conta |
| `apps/web/app/[locale]/clientLayout.tsx` | existe | passa `onNewAccount` |
| `apps/web/app/[locale]/sign-up/components/sign-up-form-client.tsx` | existe | origem no `signUp`; o login com Google iniciado ali não navega para a home (§2.2) |
| `apps/web/app/[locale]/components/waitlist/waitlist-form-client.tsx` | existe | origem no `join` |
| `apps/app/shared/lib/signupOrigin.ts` | novo | hosts próprios do painel |
| `apps/app/shared/lib/socialSignInApi.ts` | existe | origem na troca do token |
| `apps/app/app/[locale]/(unauthenticated)/sign-up/components/SignUpFormClient.tsx` | existe | origem no `signUp` |
| `apps/app/proxy.ts` | existe | copia os parâmetros para `/sign-in` |
| `apps/app/shared/lib/queryKeys.ts` | existe | `users.signupOrigins(days)` |
| `…/admin/(pages)/(hooks)/useSignupOrigins.tsx` | novo | hook + `fetchSignupOrigins` |
| `…/admin/(pages)/(components)/SignupOriginsSection.tsx` | novo | seção |
| `…/admin/(pages)/(components)/AdminHomeClient.tsx` | existe | monta a seção depois de `WaitlistSection` |
| `…/admin/(pages)/page.tsx` | existe | prefetch com 30 dias |
| `packages/internationalization/translations/apps/app/pages/admin/home.ts` | existe | `signupOrigins` nos 3 idiomas |
| `packages/internationalization/translations/apps/web/pages/legal/index.ts` | existe | frase nos 3 idiomas |
| `docs/ROPA.md` | existe | registros 1 e 13 |
| `docs/SECURITY.md` | existe | `users` ×4 → ×5 e total de 74 → 75 (`:40-41`) |
| `docs/FORKING.md` | existe | parágrafo curto: como marcar um link |

`firestore.rules`, `firestore.indexes.json` e `.env.example` não mudam. Não encontrei OpenAPI no repo.

## 9. Contratos

```ts
// packages/sdk/src/types/user/signup-origin.ts
/**
 * Where a sign-up came from, as told by the visitor's own browser. Anyone calling the API can
 * forge it: good for comparing channels, never for granting or charging anything.
 */
export type SignupOrigin = {
    source?: string;
    medium?: string;
    campaign?: string;
    /** Host name only, and only when no campaign parameter was present. */
    referrer?: string;
};

export const SIGNUP_ORIGIN_PERIODS = [7, 30, 90] as const;
export type SignupOriginPeriod = (typeof SIGNUP_ORIGIN_PERIODS)[number];

export type SignupOriginCounts = { signUps: number; waitlist: number };

export type SignupOriginsDTO = {
    days: SignupOriginPeriod;
    origins: (SignupOriginCounts & { origin: string })[];
    /** Everything past the first rows; null when nothing was left out. */
    others: (SignupOriginCounts & { origins: number }) | null;
    unknown: SignupOriginCounts;
    /** True when a collection hit the reading limit and older records were left out. */
    truncated: boolean;
};
```

```ts
// SDK, UserActions
async signupOrigins(days: SignupOriginPeriod): Promise<SignupOriginsDTO>
// GET /users/signup-origins?days=30
```

### 9.1 Rota de contagem

`GET /users/signup-origins?days=30`, guard `requireAdminApi`. O segmento estático vence `/users/[id]`, como já acontece
com `/users/summary`.

```json
{
  "data": {
    "days": 30,
    "origins": [
      { "origin": "newsletter", "signUps": 12, "waitlist": 3 },
      { "origin": "news.ycombinator.com", "signUps": 7, "waitlist": 0 }
    ],
    "others": null,
    "unknown": { "signUps": 21, "waitlist": 4 },
    "truncated": false
  }
}
```

| Situação | Status | `error.code` |
|---|---|---|
| `days` ausente | 200, usa 30 | |
| `days` fora de 7, 30, 90 | 400 | `VALIDATION_FAILED` (já existe em `apiErrors`) |
| Sem sessão | 401 | `AUTH_INVALID_TOKEN` |
| Usuário comum | 403 | `ADMIN_FORBIDDEN` |

Nenhum código de erro novo.

### 9.2 Corpo do cadastro

```json
{ "email": "…", "password": "…", "locale": "pt-br",
  "signupOrigin": { "source": "newsletter", "medium": "email", "campaign": "lancamento" } }
```

O mesmo objeto vai em `POST /auth/sign-in/provider` e `POST /waitlist`.

## 10. Pontos delicados

**Helper compartilhado.** O pacote já usa `window` em helper (`cookies.ts:14`) e o tsconfig inclui DOM.

```ts
// packages/shared/utils/helpers/signupOrigin.ts
export const SIGNUP_ORIGIN_PARAMS = {
    source: "utm_source",
    medium: "utm_medium",
    campaign: "utm_campaign",
    referrer: "referrer_domain",
} as const;

export const SIGNUP_ORIGIN_MAX_LENGTH = 100;
const HOSTNAME = /^(?:[a-z0-9-]+\.)+[a-z0-9-]{2,}$/;

const normalizeText = (value: unknown): string | undefined => {
    if (typeof value !== "string") return;
    const clean = value.replace(/\s+/g, " ").replace(/\p{C}/gu, "").trim().toLowerCase();
    return Array.from(clean).slice(0, SIGNUP_ORIGIN_MAX_LENGTH).join("").trim() || undefined;
};

/** Never throws and never rejects: a badly tagged link must not cost a sign-up. */
export function parseSignupOrigin(value: unknown): SignupOrigin | undefined;
// objeto → normaliza os quatro campos; com UTM descarta referrer; vazio → undefined

export function resolveSignupOrigin(input: {
    search: string; referrer: string; ownHosts: readonly string[];
}): SignupOrigin | undefined;

export const signupOriginQuery = (origin: SignupOrigin | undefined): string;

// Read once: client-side navigation drops the query, and nothing may be stored in the browser.
const entry = typeof window === "undefined"
    ? { search: "", referrer: "" }
    : { search: window.location.search, referrer: document.referrer };

export const readSignupOrigin = (ownHosts: readonly string[]) =>
    resolveSignupOrigin({ ...entry, ownHosts });
```

As regex são lineares e o corpo já é limitado a 100 KiB por `parseRequestJson`. `@repo/shared` não depende do SDK
(`packages/shared/package.json`), então declare no helper um tipo estruturalmente igual ao `SignupOrigin`. Os testes usam
`resolveSignupOrigin`, que é pura; só um teste reimporta o módulo para conferir a leitura única.

**Criação do perfil.**

```diff
 async function findOrCreateProfile(
     uid: string,
-    locale: Locale | undefined
+    { locale, signupOrigin }: ProfileCreationOptions
 ): Promise<UserDTO | null> {
     const profile = await userRepository.findByReferenceId(uid);
     if (profile) {
+        if (signupOrigin && !profile.signupOrigin && isJustCreated(profile.createdAt)) {
+            await userRepository.fillSignupOrigin(profile.id, signupOrigin, justCreatedSince());
+        }
         return profile;
     }
…
-    return createDefaultUserProfile(uid, undefined, { locale });
+    return createDefaultUserProfile(uid, signupOrigin ? { signupOrigin } : undefined, { locale });
```

`createDefaultUserProfile` já aceita `dto` parcial e o espalha, então o cadastro por senha só passa
`signupOrigin ? { signupOrigin } : undefined` no segundo argumento. Nunca mande a chave com `undefined`: o Firestore
Admin recusa por padrão. Falha em `fillSignupOrigin` não pode derrubar o login: capture e registre
`logEvent("auth", "signup-origin-fill-failed", { reason })`, sem o valor. O mapper já devolve
`createdAt` como `Date` (`user.mapper.ts`, `PROFILE_INSTANTS`).

```ts
// user.repository.ts, mesma forma de applySubscriptionState
fillSignupOrigin(id, origin, createdSince): Promise<"filled" | "skipped"> {
    // transação: relê; pula se não existe, se já tem signupOrigin ou se createdAt < createdSince
}
```

**Schemas.** `signupOrigin: z.unknown().transform(parseSignupOrigin)`. Com `z.unknown()` a chave pode faltar; confirme
no teste que o corpo antigo continua aceito e que o tipo inferido fica opcional.

**Consulta de contagem** (igual nos dois repositórios):

```ts
async listSignupOriginsSince(start: Date, limit: number): Promise<unknown[]> {
    const snapshot = await this.db.collection(this.table)
        .where("createdAt", ">=", start)
        .orderBy("createdAt", "desc")
        .limit(limit)
        .select("signupOrigin")
        .get();
    return snapshot.docs.map((docSnap) => docSnap.data().signupOrigin);
}
```

A rota pede `limit + 1`, marca `truncated` se vierem mais que 2.000 e corta. O valor lido passa por `parseSignupOrigin`
de novo, porque o documento pode ter sido gravado por script.

**Provider de autenticação.**

```diff
 const onSignedInWith =
-    (method: SignInMethod) => (credential: UserCredential) => {
+    (method: SignInMethod) => async (credential: UserCredential) => {
         rememberLastSignInMethod(method);
+        if (onNewAccount && isNewAccount(credential)) {
+            await registerNewAccount(credential); // teto de 3 s, falha engolida
+        }
         return onAuthSuccess(credential);
     };
```

A checagem de `onNewAccount` vem primeiro: vários testes mockam o módulo do cliente sem `isNewAccount`. O login por
senha logo após `signUp` não é "conta nova" para o Firebase, porque a conta foi criada pelo Admin SDK; confirme no teste
da landing que ele não gera a segunda chamada.

`sign-up-form-client.tsx:92-96` faz `router.push('/{locale}')` assim que `user` existe, no meio da mutation. Como a
origem vem da leitura única, a troca de URL não a afeta.

**Link da landing.**

```tsx
// ZoneLink.tsx
const native = isSingleLayout() && isAppZonePath(pathname);
if (isAccountEntryHref(href)) {
    return <AccountEntryLink href={href} native={native} {...anchorProps} />;
}
```

`isAccountEntryHref` é verdadeira para caminho terminado em `/sign-up` ou `/sign-in` e para o endereço puro do painel
(`NEXT_PUBLIC_APP_URL`, com ou sem barra). A home do painel de quem está logado (`{appUrl}/{locale}`) não entra.
`AccountEntryLink` usa `useSyncExternalStore(noopSubscribe, () => query, () => "")`. `withSignupOrigin` monta com
`URLSearchParams`, preserva `redirect` e o fragmento e não sobrescreve parâmetro que o `href` já traga.

**Proxy do painel.**

```diff
     url.search = "";
     url.searchParams.set("redirect", `${pathname}${search}`);
+    for (const param of Object.values(SIGNUP_ORIGIN_PARAMS)) {
+        const value = request.nextUrl.searchParams.get(param);
+        if (value) url.searchParams.set(param, value);
+    }
```

Só os quatro nomes conhecidos passam; o destino continua fixo em `/sign-in`, então não abre redirecionamento.

## 11. Chaves de i18n

`apps.app.pages.admin.home.signupOrigins`, nos 3 idiomas:

| Chave | pt-br | en | es |
|---|---|---|---|
| `title` | Origem dos cadastros | Sign-up sources | Origen de los registros |
| `description` | Campanha do link ou site de onde a pessoa veio. O dado é informado pelo navegador e serve para comparar canais. | The link's campaign or the site the person came from. It is reported by the browser and is meant for comparing channels. | La campaña del enlace o el sitio de donde vino la persona. Lo informa el navegador y sirve para comparar canales. |
| `period.label` | Período | Period | Período |
| `period.option` | Últimos {days} dias | Last {days} days | Últimos {days} días |
| `columns.origin` | Origem | Source | Origen |
| `columns.signUps` | Cadastros | Sign-ups | Registros |
| `columns.waitlist` | Lista de espera | Waitlist | Lista de espera |
| `unknown` | Sem origem identificada | No identified source | Sin origen identificado |
| `others` | Outras origens ({count}) | Other sources ({count}) | Otros orígenes ({count}) |
| `empty` | Nenhum cadastro nos últimos {days} dias. | No sign-ups in the last {days} days. | Ningún registro en los últimos {days} días. |
| `hint` | Para identificar um canal, acrescente ?utm_source=nome ao link que você divulga. | To identify a channel, add ?utm_source=name to the link you share. | Para identificar un canal, agrega ?utm_source=nombre al enlace que compartes. |
| `truncated` | A contagem usa os 2.000 registros mais recentes de cada coluna. | The count uses the 2,000 most recent records in each column. | El conteo usa los 2.000 registros más recientes de cada columna. |

Privacidade, acrescentar ao fim de "Dados que coletamos":

- pt-br: "Quando você se cadastra ou entra na lista de espera, guardamos também a campanha do link que você abriu ou o
  domínio do site de onde veio, nunca o endereço completo."
- en: "When you sign up or join the waitlist, we also keep the campaign of the link you opened or the domain of the site
  you came from, never the full address."
- es: "Cuando te registras o te unes a la lista de espera, también guardamos la campaña del enlace que abriste o el
  dominio del sitio del que vienes, nunca la dirección completa."

## 12. Ordem de implementação e commits

1. `feat(shared)`: helper e testes.
2. `feat(sdk)`: tipos e `signupOrigins`.
3. `feat(api)`: gravação no cadastro, no login social e na lista de espera, com testes.
4. `feat(api)`: rota de contagem, repositórios e resumo, com testes.
5. `feat(auth)`: `onNewAccount`; em seguida `feat(design-system)` com o repasse.
6. `feat(web)`: links; depois formulários e login social.
7. `feat(app)`: cadastro, login social e proxy.
8. `feat(internationalization)`: chaves da home e texto de privacidade. O dicionário é tipado, então aplique antes de
   compilar o passo 9, mesmo que o commit fique na ordem do repo.
9. `feat(app)`: seção da home do admin.
10. `docs`: ROPA, SECURITY e FORKING. O seed entra com o commit 4.

## 13. Testes

Todos unitários ou de componente. Nenhum exige emulador: a consulta usa índice automático de campo único.

| Alvo | Prova |
|---|---|
| `shared/signupOrigin` | maiúsculas, espaço, 100 e 101 caracteres, emoji no corte, controle e `U+202E`, tipo errado, objeto vazio, UTM vence referrer, host próprio, `www.`, `localhost`, `android-app://`, URL inválida, query de volta igual |
| schemas de auth e waitlist | corpo sem origem aceito; origem inválida vira `undefined` sem 400 |
| rota de cadastro | grava com origem; sem origem a chave não existe no documento |
| `user-merge` | cria com origem; preenche perfil recente; não toca perfil antigo nem com origem; falha no preenchimento não derruba o login |
| `fillSignupOrigin` | as três recusas dentro da transação |
| rota da lista de espera | repassa a origem; `source` continua `home` ou `pricing` |
| `summarizeSignupOrigins` | rótulo por precedência, ordem, empate, 10 e 11 origens, `__proto__`, só desconhecidos, vazio |
| rota de contagem | guard, padrão 30, `days=15`, `days=abc`, truncamento |
| `account-export` | `account.signupOrigin` presente |
| `ZoneLink` | `href` com origem nos links de conta, `redirect` preservado, outros links intactos, sem origem nada muda, HTML do servidor sem query |
| `provider.tsx` | `onNewAccount` só em conta nova; erro e demora não travam o login |
| cadastro da landing | com `user` presente e Google iniciado na tela, não chama `router.push`; quem chega já logado continua indo para a home |
| proxy do painel | copia os quatro parâmetros e nenhum outro |
| `SignupOriginsSection` | carregando, vazio, erro, coluna da lista ausente, "outras", truncado, `<b>x</b>` como texto |

**Testes que devem precisar de ajuste:** `adminHomeClient.test.tsx` e `adminHomeActivityDegraded.test.tsx` mockam um
hook por seção e vão precisar do novo. `adminHomePrefetch.test.tsx` precisa de `user.signupOrigins` no mock para provar o
prefetch. Os testes de payload (`signUpFormApi`, `socialSignInApi`, `waitlistForm`, `authSignInProviderRoute`) usam
`toHaveBeenCalledWith`, que ignora chave `undefined`, e o jsdom não tem referrer: a expectativa é que passem como estão.
Não rodei a suíte para confirmar.

## 14. Critérios de aceite

# Critérios de Aceite (Checklist)

- [ ] **Cadastro por senha com UTM grava a origem**
  Abrir a landing com `?utm_source=Newsletter&utm_medium=email&utm_campaign=Lancamento`, clicar em cadastrar e concluir
  por senha grava `signupOrigin` com os três valores em minúsculas. O perfil não guarda domínio nesse caso, mesmo que a
  pessoa tenha vindo de outro site.

- [ ] **Origem sobrevive à navegação interna da landing**
  Entrar pela home com UTM, passar por preços e pelo blog, trocar o idioma e então cadastrar mantém a mesma origem. O
  link de cadastro mostra os parâmetros no `href`, e o `redirect` do plano escolhido continua funcionando após o login.

- [ ] **Sem UTM, só o domínio é gravado**
  Quem chega por um link em `https://blog.exemplo.com/post?id=1` sem UTM fica com `referrer: "blog.exemplo.com"`. O
  caminho e a query não aparecem no banco, na requisição nem no link para o painel.

- [ ] **Domínio próprio não conta como origem**
  Navegar da landing para o painel, em `split` ou `single`, não grava o endereço do próprio produto. Quem abre o endereço
  direto, sem UTM e sem site anterior, fica sem o campo `signupOrigin`.

- [ ] **Login social no painel grava a origem da conta nova**
  Abrir `/sign-up?utm_source=ads` no painel e entrar com Google cria o perfil com `source: "ads"`. Vale também quando
  outra requisição cria o perfil antes, dentro da janela de 5 minutos.

- [ ] **Login social na landing grava a origem da conta nova**
  Com a tela de cadastro da própria landing em uso, entrar com Google pela primeira vez registra a origem antes da ida ao
  painel. Se a API falhar ou demorar mais de 3 s, o login continua e o perfil fica sem origem.

- [ ] **Login posterior não altera a origem**
  Uma conta antiga que entra por um link com `utm_source=outra` mantém a origem do cadastro. Uma conta antiga sem origem
  continua sem ela, por senha ou por login social, e o login não faz escrita extra.

- [ ] **Lista de espera grava a origem sem perder a página**
  A inscrição com UTM guarda `signupOrigin` e mantém `source` como `home` ou `pricing`. Inscrever o mesmo e-mail de novo
  por outro canal responde sucesso e não troca a origem da primeira inscrição.

- [ ] **Chegada direta ao painel com UTM**
  Abrir a raiz do painel sem sessão com `?utm_source=ads` leva a `/sign-in` com o parâmetro visível na URL. Seguir para o
  cadastro e concluir grava a origem, e o `redirect` ainda aponta para a página pedida.

- [ ] **Origem inválida nunca impede o cadastro**
  Mandar `signupOrigin` como número, lista, texto ou objeto com campos vazios cria a conta sem origem e responde sucesso.
  Valor com mais de 100 caracteres é cortado, e caracteres de controle são removidos.

- [ ] **Nada é gravado no navegador**
  Com os cookies recusados, percorrer a landing com UTM e cadastrar grava a mesma origem. Cookies, `localStorage` e
  `sessionStorage` não ganham nenhuma chave relacionada a origem em nenhum passo.

- [ ] **Home do admin mostra a contagem por período**
  A seção abre em 30 dias e permite 7 e 90. Cada linha traz cadastros e inscrições daquela origem no período, da maior
  soma para a menor, com "Sem origem identificada" por último.

- [ ] **Mais de dez origens**
  Com 12 origens no período, a tela mostra 10 e soma as outras 2 em "Outras origens (2)". A soma de todas as linhas é
  igual ao total de cadastros do mesmo período quando o limite de leitura não foi atingido.

- [ ] **Limite de leitura avisado**
  Com mais de 2.000 registros numa coleção no período, a resposta traz `truncated: true` e a tela diz que usa os mais
  recentes. Com exatamente 2.000 o aviso não aparece.

- [ ] **Estados da seção**
  Sem cadastro no período, a tela diz isso e cita o número de dias. Falha na API mostra a mensagem com tentar de novo sem
  esconder o seletor, e as outras seções da home continuam funcionando.

- [ ] **Coluna da lista de espera só quando faz sentido**
  Sem inscrição no período, a tabela mostra origem e cadastros. Com ao menos uma inscrição, a coluna aparece e exibe zero
  nas origens que não têm nenhuma.

- [ ] **Origem exibida como texto**
  Uma origem `<img src=x onerror=alert(1)>` aparece escrita na tabela, sem executar nada. Um nome de 100 caracteres sem
  espaço quebra dentro da célula e não empurra os números para fora em 390 px.

- [ ] **Só o admin lê a contagem**
  Sem sessão, `GET /users/signup-origins` responde 401 `AUTH_INVALID_TOKEN`; com usuário comum, 403 `ADMIN_FORBIDDEN`. O
  admin personificando ainda pode ler, como nos outros resumos. `days=15`, `days=0` e `days=abc` respondem 400
  `VALIDATION_FAILED`; sem `days` a resposta usa 30.

- [ ] **Exportação traz a origem**
  O arquivo de dados da pessoa traz `account.signupOrigin` com os valores gravados. Quem não tem origem não ganha campo
  com valor inventado.

- [ ] **Exclusão remove a origem**
  Depois de excluir a conta, o documento de perfil não existe e a contagem daquela origem cai em 1 na próxima consulta.
  Perfil removido pelo admin, que é exclusão lógica, continua contando.

- [ ] **Texto de privacidade nos três idiomas**
  A política em pt-br, en e es diz que o produto guarda a campanha ou o domínio de origem, nunca o endereço completo. O
  teste de paridade passa e a versão do consentimento da lista de espera não muda.

- [ ] **Páginas estáticas continuam estáticas**
  No build de produção, home, blog e jurídico seguem pré-renderizados como antes. O HTML servido com e sem UTM é o mesmo,
  e não há aviso de hidratação no console.

- [ ] **Tema, tela estreita e teclado**
  A seção é legível em claro e escuro, em 390 px e 1440 px. O seletor de período abre e muda por teclado, com foco
  visível, e o leitor de tela anuncia título da tabela e cabeçalhos.

## 15. Verificar no `/test`

Fluxos: (a) landing com UTM → preços → cadastro por senha; (b) o mesmo com referrer e sem UTM; (c) lista de espera;
(d) raiz do painel com UTM; (e) home do admin nos três períodos; (f) exportação; (g) exclusão. Use claro, escuro, 390 e
1440 px, e os 3 idiomas na seção da home e na política.

O que a leitura não confirma:

1. A troca de idioma na landing mantém o mesmo documento. Se for carga completa depois de navegação interna, a origem se
   perde.
2. O header avalia o módulo já na primeira página também no build de produção.
3. A tabela de rotas do `next build` antes e depois, para home, blog e jurídico.
4. O peso do JavaScript da landing antes e depois. Espero diferença pequena, sem número medido.
5. Ausência de aviso de hidratação nos links.
6. `document.referrer` chega à landing depois do redirect `/` → `/pt-br`.
7. No `single`, a query atravessa o rewrite até o cadastro.
8. Login com Google na landing no emulador: a chamada à API termina antes da ida ao painel, a home não aparece no meio, há
   um só perfil para o uid e o e-mail de boas-vindas é agendado uma vez.

Como produzir os estados: seed com origens variadas; referrer com `--referer` ou página local em outro host; erro
interrompendo a API; 11+ origens e o truncamento por teste, não por tela. Provedor social real fica bloqueado por
credencial; o emulador cobre o fluxo.

## 16. Riscos

| Risco | Mitigação |
|---|---|
| Boa parte dos cadastros sai "sem origem", porque apps e mensageiros não mandam referrer | a dica de UTM na seção |
| Origem forjada polui a contagem | texto da seção, JSDoc, limite de tamanho e top 10 |
| `utm_source` com dado pessoal colocado por quem montou o link | entra na exportação e some com a conta; o parágrafo do FORKING pede para não fazer isso |
| `provider.tsx` é compartilhado e tem muitos testes | prop opcional, checada antes de tudo; o painel não a usa |
| Conta nova com Google na landing passa a receber boas-vindas | comportamento igual ao do painel; registrado em D7 |
| 4.000 leituras por abertura no pior caso | teto fixo, cache de 60 s |

## 17. Pendências de infraestrutura

Nenhuma. Sem variável nova, índice, regra, bucket ou dependência.

## 18. Decisões tomadas sem você

| # | Decisão | Alternativa descartada | Regra | Produto ou nome visível |
|---|---|---|---|---|
| D1 | Períodos de 7, 30 e 90 dias, móveis, padrão 30 | mês fechado em UTC; intervalo livre | `least_impact` | sim |
| D2 | Seção "Origem dos cadastros" e linha "Sem origem identificada" | "Aquisição"; "Origem desconhecida" | `least_impact` | sim |
| D3 | A tela agrupa por `source`, depois domínio, campanha e meio. Meio e campanha ficam gravados, sem detalhe na tela | tabela com três colunas de UTM | `spec` | sim |
| D4 | 10 linhas e "Outras origens" | lista completa com rolagem | `least_impact` | sim |
| D5 | Excluídos pelo admin e criados pelo admin contam | filtrar, divergindo do cartão de conversão | `repo_pattern` | sim |
| D6 | Com UTM, o domínio não é gravado | gravar os dois | `spec` | não |
| D7 | A landing registra toda conta nova do Google na API, o que também agenda as boas-vindas | chamar só com origem; mandar a origem pela URL até o painel | `policy` (corrigir defeito encontrado no caminho) | sim |
| D8 | O CSV da lista de espera não ganha coluna; a origem aparece na contagem | coluna "Canal de origem" | `least_impact` | sim |
| D9 | Excluir a conta não apaga a inscrição na lista de espera, como hoje; a origem dela some quando a pessoa sai da lista | novo passo na exclusão, buscando pelo e-mail | `least_impact` | sim |
| D10 | Leitura única em memória do documento | `sessionStorage` (fora do corte); reescrever a URL a cada navegação; `useSearchParams` (tira do estático) | `spec` | não |
| D11 | Origem inválida vira ausência | 400 `VALIDATION_FAILED` | `least_impact` | não |
| D12 | Leitura com teto de 2.000 por coleção | contador agregado; `count()` por canal | `repo_pattern` | não |
| D13 | Preenchimento só em perfil criado há até 300 s | aceitar qualquer perfil sem origem | `spec` | não |
| D14 | Parâmetro `referrer_domain` na URL entre landing e painel | gravar o domínio como `utm_source`, que contaminaria o GA4 | `least_impact` | sim, aparece no endereço |

## 19. Perguntas em aberto

Nenhuma. As decisões marcadas como produto acima podem ser revistas sem refazer a gravação dos dados.
