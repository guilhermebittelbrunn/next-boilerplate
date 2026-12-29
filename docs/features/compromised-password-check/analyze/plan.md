# Recusar senha comum ou vazada: plano

- Spec: [`specs/features/compromised-password-check.md`](../../../../specs/features/compromised-password-check.md)
- Branch: `feat/compromised-password-check`, com `origin/main` (`8b8b0616`) já incorporada
- Data: 2026-12-29
- Linhas citadas abaixo conferidas depois do merge

## 1. Contexto e escopo

A API só confere o tamanho da senha nova (`apps/api/(shared)/validation/password.schema.ts:10-13`). "12345678" cria
conta. A tarefa acrescenta duas checagens antes de qualquer senha ser gravada pela API:

1. lista local das senhas mais comuns, sempre ativa e sem rede;
2. consulta ao Pwned Passwords, ligada por padrão, que o fork desliga por variável. Se o serviço falhar ou demorar, o
   cadastro segue.

O corte de MVP e o "Fora do corte" da spec valem como estão. Ficam fora: conferir senha no login, forçar troca das
senhas antigas, medidor de força, regras de composição e fechar o cadastro direto pelo Firebase.

| Item do guia | Situação |
|---|---|
| Apps | `apps/api`, `apps/app` (painel comum e admin), `apps/web` (cadastro) |
| Modo de produto | os dois (`subscription` e `simple`), sem dependência de plano |
| Firestore, índices, regras | N/A, nenhum documento muda |
| `packages/sdk` | N/A, nenhum contrato muda |
| Rotas novas, `queryKeys`, prefetch, tabela | N/A |
| Tela ou componente novo | nenhum. Muda só onde o erro da API aparece em seis formulários existentes |
| Impersonação | sem mudança. Os guards atuais recusam antes da checagem (seção 3) |
| Movimento e direção visual | N/A. `FormMessage` já existe e não ganha animação |

## 2. O que reaproveitar

| Precisa de | Já existe |
|---|---|
| Resposta de recusa de senha | `passwordTooShortResponse()` em `password.schema.ts:29-33` |
| Saber se a API está no emulador | `authEmulatorOrigin()` de `@repo/auth/emulator`, usado em `firebase-identity-toolkit.ts:12` e `:44` |
| Tempo máximo em `fetch` | `AbortSignal.timeout` em `packages/shared/utils/helpers/errorCollector.ts:265` (2 s) |
| Log sem dado pessoal | `logEvent` em `packages/shared/utils/helpers/log.ts:57`, escopo `"auth"` |
| Variável ligada por padrão | `ONBOARDING_ENABLED` (`apps/app/env.ts:12`): vazia liga, `"false"` desliga |
| Erro da API no campo, com foco | `SecondFactorChallenge.tsx:92-93`, `AccountSecondFactorSetupDialog.tsx:128-133`, `ConfirmEmailClient.tsx:98-100` |
| `aria-invalid` e `aria-describedby` | `packages/design-system/components/ui/form.tsx:109-126`, coberto em `hookformAria.test.tsx:178-190` |

Diferenças entre a spec e o código:

- A spec põe a lista em `packages/shared`. O plano põe em `apps/api/(shared)/lib` (decisão D1).
- A spec cita `PRE-PRODUCTION.md:1583-1611`. Depois do merge o trecho está em `:1807-1832`.
- A spec fala de erro em toast só na redefinição. As seis telas que definem senha fazem o mesmo hoje.

## 3. Onde a checagem entra

Em toda rota a chamada é a mesma, depois do parse e antes do primeiro efeito:

```ts
const refusal = await refuseCompromisedPassword(parsed.value.password, req);
if (refusal) {
    return refusal;
}
```

| Rota (`apps/api/app/(routes)/`) | Inserir | Já rodou antes | Ainda não aconteceu |
|---|---|---|---|
| `POST auth/sign-up/route.ts` | depois do parse (`:61-64`) | limite por IP, Zod | `createUser` (`:68-71`), perfil, e-mail |
| `POST auth/password/reset/route.ts` | depois do parse (`:24-27`) | limite por IP, Zod | `identityResetPassword` (`:31-34`), que consome o link |
| `POST account/password/route.ts` | depois da recusa sem e-mail (`:35-41`) | guard (`:24`), Zod | conferência da senha atual (`:44`), `updateUser` (`:60`) |
| `POST account/password/set/route.ts` | depois de "já tem senha" (`:54-59`) | guard, impersonação (`:25-30`), Zod | `isRecentSocialSignIn` (`:63-71`), `updateUser` (`:74`) |
| `POST users/route.ts` | depois do parse (`:52-63`); a senha está em `parsed.data` | `requireAdminApi` (`:46`), Zod | `identitySignUp` (`:69`), perfil |

O limite de requisições roda em `apps/api/proxy.ts`, antes de qualquer handler. As quatro rotas de pessoa estão na lista
estrita (20 por minuto por endereço, `:95-129`). `POST /users` usa o orçamento comum (60 por minuto) e exige admin.
Portanto, a rota não vira um jeito barato de disparar consultas ao serviço externo.

Não há oráculo de conta. A recusa depende só da senha enviada e sai antes de qualquer consulta ao Firebase, então o
cadastro responde igual para e-mail livre e e-mail em uso. Na troca, a recusa sai antes de a API conferir a senha atual,
e não revela se ela estava certa. A senha curta já funciona assim. Também não há efeito parcial, porque nada foi
gravado, enviado ou consumido antes do `return`.

### Outros caminhos que gravam senha

| Caminho | Tratamento |
|---|---|
| `apps/api/scripts/seed-emulator.mjs:140-142` e `create-dev-admin.mjs:71,79-81` | fora: scripts de desenvolvimento, gravam pelo Admin SDK |
| `accounts:signUp` e `updatePassword` chamados direto no Firebase com a chave pública | fora do corte; entra na declaração de `PRE-PRODUCTION.md` |

`users/[id]/route.ts:149-157`, `account/route.ts:96`, `account/sign-in-methods/[id]/route.ts:47,86` e
`email-verification/code/confirm/route.ts:83` chamam `updateUser`, mas não gravam senha. `packages/auth` não exporta
nenhuma função que defina senha no navegador.

## 4. API

### 4.1 Arquivos

```text
apps/api/(shared)/lib/common-password-list.ts    dados: a lista e as licenças
apps/api/(shared)/lib/common-passwords.ts        isCommonPassword(password): boolean
apps/api/(shared)/lib/pwned-passwords.ts         isPwnedPassword(password, requestId): Promise<boolean>
apps/api/(shared)/lib/compromised-password.ts    refuseCompromisedPassword(password, req): Promise<Response | null>
apps/api/(shared)/validation/password.schema.ts  + passwordCompromisedResponse()
```

`passwordPolicy.ts`, os schemas Zod e os schemas de senha existente (login, senha atual) não mudam.

### 4.2 Lista local

**Origem.** `Pwdb_top-10000.txt`, da pasta `Passwords/Common-Credentials` do SecLists, tag `2026.2`. O conteúdo é
idêntico ao `wordlists/ignis-10K.txt` do repositório `ignis-sec/Pwdb-Public`. As duas fontes usam licença MIT:
© 2020 Ata Hakçıl (lista) e © 2018 Daniel Miessler (SecLists). A MIT pede que o aviso acompanhe a cópia, então os dois
avisos entram no cabeçalho do arquivo. É um caso legítimo de comentário: obrigação externa.

**Tamanho.** 10.000 entradas no original, 3.921 com 8 ou mais caracteres depois de passar para minúsculas e tirar
repetidas. O ASVS 6.2.4 pede ao menos 3.000 que obedeçam à política de senha. O arquivo final tem cerca de 38 KB, mais
os avisos. A lista inclui "12345678", "password", "senha123" e "contraseña". Contém também palavrões, porque são senhas
que as pessoas usam.

**Como obter.** Um script avulso, fora do repositório, baixa o arquivo da tag e gera o módulo. Ele não é versionado:

```js
// node build.mjs Pwdb_top-10000.txt common-password-list.ts
import { createHash } from "node:crypto";
import { readFileSync, writeFileSync } from "node:fs";
const [, , input, output] = process.argv;
const raw = readFileSync(input);
const SOURCE_SHA256 = "d9a018818f2357ac34c0534bdfd67826811859ae858bfd6398559085c7f4e925";
if (createHash("sha256").update(raw).digest("hex") !== SOURCE_SHA256) throw new Error("unexpected source file");
const words = [...new Set(
    raw.toString("utf8").split("\n").filter((w) => w.length >= 8).map((w) => w.toLowerCase())
)].filter((w) => w !== "@gmail.com.mx");
if (words.some((w) => /[`\\]|\$\{|\s/.test(w))) throw new Error("needs escaping");
writeFileSync(output, `export const COMMON_PASSWORD_LIST = \`${words.join("\n")}\`;\n`);
```

URL: `https://raw.githubusercontent.com/danielmiessler/SecLists/2026.2/Passwords/Common-Credentials/Pwdb_top-10000.txt`.
O filtro tira `@gmail.com.mx`, que é pedaço de endereço de e-mail e não senha. O resultado esperado é 3.921. Se o hash não bater, pare; não troque o hash. Depois de gerar, acrescente à mão o
cabeçalho com origem, tag, sha256 e os dois avisos MIT completos.

**Formato.** Uma template string com uma senha por linha. O módulo é importado de forma estática, então entra no bundle
do servidor na Vercel sem `fs` nem `outputFileTracingIncludes`. As telas não importam nada de `apps/api`, então a lista
não chega ao JavaScript do navegador.

```ts
const COMMON_PASSWORDS = new Set(COMMON_PASSWORD_LIST.split("\n"));

export const isCommonPassword = (password: string): boolean =>
    COMMON_PASSWORDS.has(password.toLowerCase());
```

**Normalização.** Só `toLowerCase()`, e só para comparar. "PASSWORD" é recusada. Espaço nas pontas conta, e não há
troca de letra por número. O que vai para o Firebase continua sendo exatamente o que a pessoa digitou.

### 4.3 Pwned Passwords

| Ponto | Comportamento |
|---|---|
| Pedido | `GET https://api.pwnedpasswords.com/range/<5 primeiros caracteres do SHA-1 em hexadecimal>` |
| Chave, custo e limite | não pede chave; a documentação diz que não há limite de requisições |
| Atribuição | a documentação não exige para o Pwned Passwords |
| `Add-Padding: true` | sempre. Esconde o tamanho real da resposta; as linhas falsas têm contagem 0 e são ignoradas |
| `User-Agent` | `compromised-password-check`, fixo, sem nome do produto |
| Resposta | texto com linhas `SUFIXO:CONTAGEM` separadas por CRLF. Medido: cerca de 78 KB |
| Achado | sufixo igual e contagem maior que zero |
| Tempo máximo | 2.000 ms, cobrindo conexão e corpo, sem nova tentativa |
| Falha (tempo, rede, status fora de 2xx) | a senha passa e sai uma linha de log |
| Cache | `cache: "no-store"` |

A latência medida nesta máquina ficou entre 0,26 s e 1,15 s em 25 chamadas. O limite de 2 s deixa folga e é o mesmo
valor do coletor de erros.

```ts
import { createHash } from "node:crypto";
import { authEmulatorOrigin } from "@repo/auth/emulator";
import { logEvent } from "@repo/shared/utils/helpers/log";
import { env } from "@/env";

const RANGE_URL = "https://api.pwnedpasswords.com/range";
const LOOKUP_TIMEOUT_MS = 2000;
const PREFIX_LENGTH = 5;

const isLookupEnabled = (): boolean =>
    env.PWNED_PASSWORDS_ENABLED?.trim().toLowerCase() !== "false" &&
    !authEmulatorOrigin();

const hasLeakedSuffix = (body: string, suffix: string): boolean =>
    body.split("\n").some((line) => {
        const [candidate, count] = line.trim().split(":");
        return candidate === suffix && Number(count) > 0;
    });

export async function isPwnedPassword(
    password: string,
    requestId: string | null
): Promise<boolean> {
    if (!isLookupEnabled()) {
        return false;
    }

    const hash = createHash("sha1").update(password).digest("hex").toUpperCase();
    try {
        const response = await fetch(
            `${RANGE_URL}/${hash.slice(0, PREFIX_LENGTH)}`,
            {
                headers: {
                    "Add-Padding": "true",
                    "User-Agent": "compromised-password-check",
                },
                cache: "no-store",
                signal: AbortSignal.timeout(LOOKUP_TIMEOUT_MS),
            }
        );
        if (!response.ok) {
            logLookupFailure(requestId, `http-${response.status}`);
            return false;
        }
        return hasLeakedSuffix(await response.text(), hash.slice(PREFIX_LENGTH));
    } catch (error) {
        logLookupFailure(requestId, error instanceof Error ? error.name : "unknown");
        return false;
    }
}
```

`logLookupFailure` chama `logEvent("auth", "pwned-password-lookup-failed", { requestId, reason })`. Nunca registra
`error.message`, URL, prefixo, hash ou senha. O tipo do `requestId` segue o retorno de `requestIdFrom(req)`. O SHA-1 é
exigência do serviço e não guarda senha; se um linter reclamar, registre o motivo em vez de trocar o algoritmo.

```ts
export async function refuseCompromisedPassword(
    password: string,
    req: Request
): Promise<Response | null> {
    const refused =
        isCommonPassword(password) ||
        (await isPwnedPassword(password, requestIdFrom(req)));
    return refused ? passwordCompromisedResponse() : null;
}
```

A lista local vem primeiro: senha comum é recusada sem rede.

### 4.4 Contrato de erro

| `error.code` | Status | Quando |
|---|---|---|
| `AUTH_PASSWORD_COMPROMISED` | 400 | senha na lista local ou no Pwned Passwords |

```json
{ "error": { "code": "AUTH_PASSWORD_COMPROMISED" } }
```

### 4.5 Variável de ambiente

`PWNED_PASSWORDS_ENABLED`, só em `apps/api`. Vazia, ausente ou com qualquer outro valor, a consulta fica ligada;
`"false"` desliga. A lista local ignora a variável.

| Arquivo | Mudança |
|---|---|
| `apps/api/env.ts` | `z.string().optional()` no bloco `server` e `process.env.PWNED_PASSWORDS_ENABLED \|\| undefined` no `runtimeEnv` |
| `apps/api/.env.example` | `PWNED_PASSWORDS_ENABLED=""` com comentário, perto do bloco de autenticação (`:60-68`) |
| `scripts/env-doctor/rules.mjs` | nome na lista da API (`:237-262`) |
| `scripts/vercel-provision/variables.mjs` | nome em `READABLE` |
| `scripts/vercel-provision/.env.example` | bloco de recursos opcionais (`:75-93`) |
| `scripts/vercel-provision/__tests__/variables.test.mjs:9` | `SENDABLE_COUNT` de 70 para 71 |

`turbo.json` e `scripts/env-doctor/features.mjs` não mudam. As outras variáveis de servidor lidas em tempo de execução
não estão no `turbo.json`, e `ONBOARDING_ENABLED`, o precedente, não está em `features.mjs`.

**Testes e E2E nunca chamam o serviço.** São duas barreiras. Com `FIREBASE_AUTH_EMULATOR_HOST` definida, a consulta é
pulada; `apps/e2e/support/stackEnv.ts:27-32,122-149` sempre a define. Nos testes de rota, `@/(shared)/lib/pwned-passwords`
é mockado; nos testes do próprio módulo, `fetch` é.

## 5. Telas

### 5.1 Auxiliar compartilhado

`packages/shared/utils/helpers/passwordRefusal.ts`, importado pelo caminho. Não entra no barrel `index.ts`, ao contrário de
`passwordPolicy` (`index.ts:15`): só seis telas precisam dele. Fica em `shared` porque `apps/app` e `apps/web` usam.

```ts
type PasswordForm = {
    setError: (name: "password", error: { message: string }) => void;
    setFocus: (name: "password", options?: { shouldSelect?: boolean }) => void;
};

export function isPasswordCompromised(error: unknown): boolean;
export function showPasswordCompromised(
    form: PasswordForm,
    error: unknown,
    locale: Locale
): void;
```

`isPasswordCompromised` compara `response.data.error.code`. A `apps/app` já tem `apiErrorCodeOf`
(`apps/app/shared/lib/apiErrorCode.ts`), mas um pacote não importa de um app e a landing não tem equivalente. Não mova
`apiErrorCodeOf` nesta tarefa: ela tem vários consumidores e a mudança sairia do escopo. `showPasswordCompromised` chama
`setError("password", { message: handleClientError(new FormattedError(error, locale)) })` e depois
`setFocus("password", { shouldSelect: true })`. O pacote não ganha dependência de `react-hook-form`: o tipo é estrutural.
`handleClientError` acrescenta o identificador da requisição quando a API o devolve, como nos outros erros de campo.

### 5.2 As seis telas

O erro sai no campo, sem toast. O foco funciona logo no `onError`, porque nenhum desses campos é desabilitado durante o
envio; só os botões são.

| Tela | Hoje | Mudança |
|---|---|---|
| Cadastro, `sign-up/components/SignUpFormClient.tsx:96-101` | toast | `onError` mostra no campo e retorna; o resto segue em toast |
| Redefinição, `reset-password/components/ResetPasswordForm.tsx:47-59` | toast | um `if` a mais, ao lado do que trata `SESSIONS_NOT_REVOKED` |
| Troca, `account/(components)/AccountSecurityForm.tsx:71-79` e `(hooks)/useAccountMutations.tsx:47-52` | toast no hook | o hook não alerta para este código; o `mutate` da tela ganha `onError` |
| Primeira senha, `AccountPasswordSetForm.tsx:60-74` e `useSignInMethodMutations.tsx:29-34,40-47` | toast no hook | igual; a exceção entra só no `onError` de `setPasswordMutation`, porque `alertUnlessDismissed` serve a outras mutações |
| Criação pelo admin, `users/(pages)/create/page.tsx:47-51` e `(hooks)/useUserCrud.tsx:38-55` | toast no hook | igual |
| Cadastro da landing, `apps/web/.../sign-up/components/sign-up-form-client.tsx:62-71` | toast e erro `root` | mostra no campo e retorna antes dos dois |

```ts
// hook
onError: (error) => {
    if (isPasswordCompromised(error)) {
        return;
    }
    errorAlert(formatClientError(error));
},

// tela
mutate(body, {
    onSuccess: () => signOut.mutate(),
    onError: (error) => {
        if (isPasswordCompromised(error)) {
            showPasswordCompromised(form, error, locale);
        }
    },
});
```

O próximo envio passa pelo resolver do Zod, que apaga o erro antigo. Na primeira senha, cada envio abre a janela do
provedor, então a segunda tentativa pede a confirmação outra vez. Isso já acontece com qualquer erro da rota e não muda.

### 5.3 O link de redefinição continua valendo

- `identityResetPassword` é a única chamada que consome o código, e a recusa sai antes dela (seção 3).
- O formulário só é substituído quando falta `oobCode`, quando o erro é `SESSIONS_NOT_REVOKED` ou depois do sucesso
  (`ResetPasswordForm.tsx:115-163`). Com o código novo ele continua montado.
- `oobCode` é uma prop e não é apagado, então o segundo envio usa o mesmo link.

O teste de rota da seção 7 prova o comportamento da API com dois envios do mesmo código. O `/test` prova no emulador.

## 6. Textos

Uma chave nova em `apiErrors`, em `packages/internationalization/translations/packages/shared/utils.ts`, logo depois de
`AUTH_PASSWORD_TOO_SHORT` (`:144`, `:422`, `:702`):

| Idioma | `AUTH_PASSWORD_COMPROMISED` |
|---|---|
| pt-br | Essa senha é muito comum ou já apareceu em vazamentos de dados. Escolha outra. |
| en | This password is too common or has appeared in a data breach. Choose another one. |
| es | Esta contraseña es muy común o ya apareció en una filtración de datos. Elige otra. |

O texto serve aos dois motivos e também ao admin, que define a senha de outra pessoa.

## 7. Testes

Nenhum teste novo precisa de emulador ou de app no ar.

| Nível | Arquivo | O que prova |
|---|---|---|
| Dados e função | `apps/api/__tests__/commonPasswords.test.ts` (novo) | ao menos 3.000 entradas, todas com `PASSWORD_MIN_LENGTH` ou mais, minúsculas e únicas; "12345678" e "PASSWORD" são comuns; espaço extra não é |
| Função com `fetch` mockado | `apps/api/__tests__/pwnedPasswords.test.ts` (novo) | achado; contagem 0 ignorada; não encontrado; 503, tempo esgotado e erro de rede deixam passar; `"false"` e emulador não chamam `fetch`; string vazia chama; a URL só tem 5 caracteres do hash, com `Add-Padding` e `no-store`; o log não contém senha, hash nem prefixo |
| Rota | testes existentes das cinco rotas | "12345678" responde 400 com o código e nenhuma função do Firebase é chamada; senha marcada como vazada também |
| Rota, redefinição | `authPasswordReset.test.ts` | recusa não chama `identityResetPassword`; segundo envio com o mesmo `oobCode` conclui |
| Rota, troca | `accountPasswordRoute.test.ts` | recusa não chama `identitySignInWithPassword` |
| Rota, cadastro | `apps/api/__tests__/signUpPwnedLookupDown.test.ts` (novo) | com o módulo real, `@/env` mockado e `fetch` rejeitando, a conta é criada. Fica em arquivo próprio porque `signUpProfile` mocka o módulo |
| Auxiliar | `packages/shared/__tests__/passwordRefusal.test.ts` (novo) | reconhece só este código; chama `setError` e `setFocus` em `password` |
| Componente | testes das seis telas, novos onde faltar | texto no campo, `aria-invalid`, foco, nenhum toast; outro código continua em toast |
| Textos | `apps/app/__tests__/accountApiErrorCopy.test.ts` | código novo na lista; a paridade dos 3 idiomas já é testada |
| Scripts | `variables.test.mjs` | contagem atualizada |

### Testes existentes que mudam

Os arquivos que importam as cinco rotas precisam de `vi.mock("@/(shared)/lib/pwned-passwords", ...)` respondendo
`false`: `signUpProfile`, `authSignUpVerificationCode`, `welcomeEmailLocale`, `accountPasswordRoute`,
`accountPasswordSetRoute`, `usersRoute`, `accountAuditTrail` e `authPasswordReset`.

`"a".repeat(PASSWORD_MIN_LENGTH)` está na lista local. Os testes que a usam para chegar ao sucesso precisam de outra senha com o mesmo
tamanho, como `"zq".repeat(4)`, que não está na lista: `signUpProfile.test.ts:63`, `authSignUpVerificationCode.test.ts:45`,
`usersRoute.test.ts:237,271,308`, `accountPasswordRoute.test.ts:260` e o caso da menor senha aceita em
`authPasswordReset.test.ts` (perto de `:455`). É troca de dado de entrada; nenhuma asserção fica mais fraca. Os testes de
tela mockam a API e não são afetados.

### Seed e E2E

A senha das contas de exemplo (`apps/e2e/support/seedAccounts.ts:3`) não está na lista local, mas está no Pwned
Passwords. `signUp.spec.ts:30-31` e `organizationOwnership.spec.ts:36-37` a digitam no formulário e continuam passando,
porque o emulador pula a consulta. O seed grava pelo Admin SDK. Nenhum dos três muda.

## 8. Critérios de aceite

- [ ] **Senha comum é recusada nos cinco pontos**
  "12345678" responde `400 AUTH_PASSWORD_COMPROMISED` no cadastro, na redefinição, na troca, na definição da primeira
  senha e na criação pelo admin. Nenhuma conta é criada, nenhuma senha muda e nenhuma chamada externa sai. "PASSWORD",
  em maiúsculas, também é recusada.

- [ ] **Senha vazada é recusada**
  Uma senha fora da lista local, mas presente no Pwned Passwords, recebe o mesmo código e o mesmo texto. Linhas de
  preenchimento com contagem 0 não contam como vazamento.

- [ ] **Falha do serviço não impede o cadastro**
  Com tempo esgotado, erro de rede ou status fora de 2xx, a senha fora da lista local cria a conta. A espera extra não
  passa de cerca de 2 s. A API registra `pwned-password-lookup-failed` com o motivo.

- [ ] **A variável desliga só a consulta externa**
  Com `PWNED_PASSWORDS_ENABLED="false"`, nenhuma chamada sai e "12345678" continua recusada. Com a variável vazia ou
  ausente, a consulta fica ligada.

- [ ] **O motivo aparece no campo**
  Nas seis telas, o texto aparece abaixo do campo de senha nova, com `aria-invalid`, `aria-describedby` e foco no campo.
  Não aparece toast, e a landing não mostra o erro geral do formulário. Vale para pt-br, en e es. Outros erros continuam
  onde aparecem hoje.

- [ ] **O link de redefinição sobrevive à recusa**
  Depois de uma recusa, a pessoa digita outra senha na mesma tela e conclui com o mesmo link. Várias recusas seguidas
  também não consomem o link. Um link já vencido continua mostrando o erro de link.

- [ ] **A recusa não revela dado da conta**
  O cadastro com senha comum responde igual para e-mail livre e e-mail em uso. Na troca, a resposta é a mesma com a senha
  atual certa ou errada.

- [ ] **Contas antigas entram como antes**
  Quem já usa uma senha comum entra e pode excluir a conta sem ser obrigado a trocá-la. A checagem só vale para senha
  nova.

- [ ] **Senha e hash não vão para log**
  Nenhuma linha contém a senha, o hash completo ou o prefixo enviado, nem no sucesso nem na falha.

- [ ] **A lista não chega ao navegador**
  O JavaScript de cliente de `apps/app` e `apps/web` não contém a lista. O bundle de servidor de `apps/api` contém.

- [ ] **Testes e E2E não chamam o serviço externo**
  `pnpm turbo run lint typecheck test test:emulator` e `pnpm e2e` passam sem pedido a `api.pwnedpasswords.com`.

## 9. Verificar no `/test`

Fluxos com emulador, em claro, escuro e mobile, nos 3 idiomas:

1. Cadastro em `apps/app` e em `apps/web` com "12345678", depois com uma senha aceita na mesma tela.
2. Redefinição: abrir o link do emulador, enviar "12345678" duas vezes, depois uma senha aceita. Confirmar que o link
   funcionou e que o login aceita a senha nova.
3. Troca na aba Segurança: recusa sem encerrar a sessão, depois troca concluída.
4. Primeira senha em conta só com Google: recusa e nova janela do provedor na segunda tentativa.
5. Criação pelo admin: recusa sem navegar para a lista. O formulário tem duas colunas, então olhar a quebra do texto.
6. Em cada tela: foco no campo, `aria-invalid`, `aria-describedby`, ausência de toast.
7. Login com conta que já tinha senha comum. É preciso criá-la pelo Admin SDK no emulador.

Medições fora da tela:

8. Consulta real: chamar `isPwnedPassword` num processo avulso sem host de emulador, com uma senha vazada fora da lista
   local e com um UUID. Repetir com `"false"` e confirmar que nenhum pedido sai.
9. Procurar na saída de `pnpm build` uma entrada incomum da lista: ausente em `.next/static` de `app` e `web`, presente
   em `.next/server` de `api`.
10. Ler o log da API depois dos fluxos e procurar as senhas digitadas.
11. `pnpm e2e` completo.

As telas não são novas. Um `/impeccable audit` do cadastro e da redefinição no estado de erro basta.

## 10. Documentação

| Arquivo | Mudança |
|---|---|
| `docs/SECURITY.md:8` (Política de senha) | lista local, consulta, falha que deixa passar, variável, código de erro |
| `docs/PRE-PRODUCTION.md:1807-1832` | a chamada direta ao Firebase também escapa desta checagem, inclusive `updatePassword`; contas antigas não são conferidas |
| `docs/SUBPROCESSORS.md` | linha do Have I Been Pwned nas duas tabelas; "13 serviços em 9 empresas" vira 14 em 10; "Como ler" explica serviço ligado por padrão. Dado enviado: 5 caracteres do hash, e o IP é o do servidor. País e contrato ficam como a preencher |
| `docs/ROPA.md:53-54` | compartilhamento e medidas de segurança do registro de contas |
| `docs/SETUP.md` | variável e o comportamento no emulador: senha vazada aceita localmente é recusada em produção |
| `docs/FORKING.md` §8 | variável na tabela |

As páginas legais não citam provedores e não mudam. O `CHANGELOG` é atualizado no fechamento da spec; a nota deve dizer
que a atualização liga uma chamada externa por padrão.

## 11. Decisões tomadas sem perguntar

| # | Adotado | Descartado | Regra | Produto? |
|---|---|---|---|---|
| D1 | lista em `apps/api/(shared)/lib` | `packages/shared`, como diz a tabela da spec | `policy` (escopo em `apps/*`) | não |
| D2 | Pwdb top 10.000, MIT, 3.921 entradas úteis | 10k-most-common (2.087 úteis); xato-net 10k (licença ambígua no site de origem); listas de 100 mil (46 mil úteis, acima do necessário) | `least_impact` | não |
| D3 | módulo TS com template string | `.txt`, que exige configurar o bundle; JSON, que não aceita a licença junto | `least_impact` | não |
| D4 | comparar em minúsculas, sem outras trocas | aparar espaço, trocar número por letra | `least_impact` | não |
| D5 | um código, `AUTH_PASSWORD_COMPROMISED`, e um texto para os dois motivos | um código para cada motivo | `spec` ("código de erro próprio") | sim |
| D6 | erro só no campo, com foco e sem toast | campo e toast | `spec` ("o campo mostra o motivo") | sim |
| D7 | `PWNED_PASSWORDS_ENABLED`, vazia liga | variável `_DISABLED` | `repo_pattern` (`ONBOARDING_ENABLED`) | não |
| D8 | emulador pula a consulta | escrever `"false"` no `.env.example`, que viraria o padrão dos forks | `spec` (E2E não depende do serviço) | não |
| D9 | limite de 2 s, sem nova tentativa | 1 s, que a maior latência medida já passa | `repo_pattern` (`errorCollector`) | não |
| D10 | qualquer contagem acima de zero recusa | exigir um mínimo de ocorrências | `spec` ("encontrada") | sim |
| D11 | checar antes da senha atual e da reautenticação | checar depois | `repo_pattern` (senha curta) | não |
| D12 | auxiliar de tela em `packages/shared` | repetir o trecho em seis telas | `repo_pattern` (`passwordPolicy`) | não |

## 12. Plano de commits

1. `feat(shared): add helper to show a refused password on its field`
2. `feat(internationalization): add copy for compromised passwords`
3. `feat(api): add common password list and leaked password lookup`, com `env.ts`, `.env.example` e testes
4. `chore: register PWNED_PASSWORDS_ENABLED in env tooling`
5. `feat(api): refuse compromised passwords on every route that sets one`, com testes
6. `feat(app): show refused passwords on the field`, com testes. Se passar de 10 arquivos, separar conta, admin e telas públicas
7. `feat(web): show refused passwords on the sign-up field`, com testes
8. `docs: document the compromised password check`
9. `docs(features): compromised-password-check`

Os textos vêm antes da API, fora da ordem habitual, para que nenhum commit responda um código sem tradução.

## 13. Pendências de infraestrutura

Nenhuma obrigatória: o serviço não pede chave. A API precisa de saída HTTPS para `api.pwnedpasswords.com`.
Opcionais para cada fork:

- definir `PWNED_PASSWORDS_ENABLED="false"` no projeto da API e publicar de novo, se não quiser a consulta;
- citar o serviço na política de privacidade e completar país e contrato em `SUBPROCESSORS.md`.

## 14. Riscos

- O cadastro pode demorar até 2 s a mais quando o serviço está lento.
- Com o serviço fora do ar, uma senha vazada que não esteja na lista local passa. É o que a spec pede.
- Quem chama o Firebase direto com a chave pública não passa pela checagem.
- A lista local envelhece. A consulta externa cobre a diferença enquanto estiver ligada.
- Uma senha vazada aceita no emulador é recusada em produção. O `SETUP.md` avisa.

## 15. Perguntas em aberto

Nenhuma bloqueia o desenvolvimento. As três decisões de produto podem ser revistas no board:

1. **Um texto só para senha comum e senha vazada?** Adotado: sim (D5).
2. **O erro aparece só no campo, sem toast?** Adotado: sim (D6).
3. **Uma única ocorrência em vazamento já recusa?** Adotado: sim (D10).

## 16. Referências

Lidas em 2026-12-29: documentação do Pwned Passwords (`haveibeenpwned.com/API/v3`), uma resposta real do serviço, ASVS
5.0.0 (itens 6.2.4, 6.2.8 e 6.2.12), as listas do SecLists `2026.2` e a licença do Pwdb-Public.

Não lido ou não medido:

- termos de privacidade, país e contrato de tratamento de dados do Have I Been Pwned;
- latência a partir da região da Vercel;
- commit do Pwdb-Public que originou a lista. A tag do SecLists e o sha256 fixam o conteúdo;
- `pnpm check` com a lista dentro do repositório. O formatador do Biome não alterou o arquivo, mas o lint não foi
  confirmado;
- NIST SP 800-63B-4 e as páginas de Clerk, Supabase e Better Auth. Valem as leituras registradas na spec.
