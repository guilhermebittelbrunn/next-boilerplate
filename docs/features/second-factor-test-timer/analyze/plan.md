# Plano: temporizador do `input-otp` que sobrevive ao teardown dos testes da `apps/app`

Tarefa direta, sem spec (`specs/BACKLOG.md`, "Tarefas diretas", item 1; recomendação em
`specs/reference/AUDIT.md`, seção "Ordem recomendada"). Tamanho P. Só teste: nenhum código de produção muda.

## 1. Contexto

O `verify` do CI reprovou no merge da PR #82 (`gh run 46279956471`) com `Test Files 177 passed`,
`Tests 1614 passed` e `Errors 1`: `ReferenceError: window is not defined` dentro do `react-dom`, chamado por um
`setTimeout` do `input-otp`, atribuído a `__tests__/secondFactorChallenge.test.tsx`. A auditoria reproduziu 1 falha em
10 execuções isoladas do arquivo com load entre 17 e 21. É raro, mas quando acontece derruba o `main`.

**Objetivo.** Nenhum arquivo de teste da `apps/app` que monta o campo de código pode deixar temporizador do
`input-otp` disparando depois do teardown do `jsdom`.

**Fora de escopo.** `packages/design-system/components/ui/input-otp.tsx`, a dependência `input-otp` e os testes do
`packages/design-system` (que já esperam por conta própria, ver §1.2). Também fica de fora o `NoopObserver`
repetido nos arquivos de teste: é duplicação, não defeito.

**Corte de MVP.** Uma espera no fim do arquivo, decidida num lugar só, mais um teste que reprova se a dependência
mudar a ponto de desligar essa espera.

### 1.1 Causa: confirmada lendo o código instalado

- Versão instalada: `input-otp` 1.4.2
  (`node_modules/.pnpm/input-otp@1.4.2_react-dom@19.2.0_react@19.2.0__react@19.2.0/node_modules/input-otp/package.json`).
- `dist/index.mjs:1` (bundle minificado numa linha): a função `ht(r)` agenda `setTimeout(r,0)`, `setTimeout(r,10)` e
  `setTimeout(r,50)` e devolve os ids. O efeito `n.useEffect(()=>{ht(()=>{...L(t),N(o)...})},[i,j])` roda a cada
  mudança de valor (`i`) ou de foco (`j`) e **não devolve cleanup**, então os três temporizadores nunca são
  cancelados. O callback chama os setters `L` e `N` (`useState`). Os outros temporizadores do arquivo (o
  `setInterval` de 1 s e os `setTimeout` de 0/2000/5000/6000 ms do badge de gerenciador de senha) têm `clearTimeout`/
  `clearInterval` no cleanup, e os testes ainda passam `pushPasswordManagerStrategy="none"`.
- Depois do desmonte, `l.current` é `null`, o callback lê `t = undefined`, e `undefined !== null` faz o `setState`
  acontecer num componente desmontado.
- `react-dom` 19.2.0, `cjs/react-dom-client.development.js:1305-1311`: `resolveUpdatePriority()` lê `window.event`
  antes de saber se a fibra ainda existe. Se o `jsdom` do arquivo já foi derrubado, `window` não existe e sai o
  `ReferenceError`. O Vitest registra como erro não tratado fora de teste e marca `Errors 1`.

Conclusão: a hipótese da auditoria procede. Só o temporizador de 50 ms (e, sob carga, o de 10 ms) do **último**
teste do arquivo importa. Os temporizadores dos testes anteriores disparam enquanto o `jsdom` ainda está de pé, e o
`setState` em componente desmontado é ignorado sem erro.

### 1.2 Onde o campo é montado

| Arquivo | Monta o `OTPInput` por | Espera hoje |
|---------|------------------------|-------------|
| `apps/app/__tests__/secondFactorChallenge.test.tsx` | `SecondFactorChallenge` | não; `afterEach(() => cleanup())` em `:150` |
| `apps/app/__tests__/accountSecondFactorCodeDialog.test.tsx` | `AccountSecondFactorCodeDialog` | não; `afterEach` em `:125-127` |
| `apps/app/__tests__/accountSecondFactorPanel.test.tsx` | `AccountSecondFactorSetupDialog` (via painel) | não; `afterEach(() => cleanup())` em `:162` |
| `apps/app/__tests__/confirmEmailClient.test.tsx` | `ConfirmEmailClient` | sim; `INPUT_OTP_SETTLE_MS = 80` em `afterEach` (`:210-221`), 80 ms a cada teste |
| `packages/design-system/__tests__/hookformInputOtp.test.tsx` | `HookFormInputOtp` | sim; `afterEach` com espera em `:49-52` (fora de escopo) |
| `packages/design-system/__tests__/hookformAria.test.tsx` | `HookFormInputOtp` | sim; `afterEach` com espera em `:166-169` (fora de escopo) |

Os componentes de produção que usam o campo são os quatro primeiros (grep por `HookFormInputOtp|InputOTP` em
`apps/app/app` e `apps/app/shared`). `accountSecurityForm.test.tsx`, `accountSecurityFormRequests.test.tsx` e
`accountTabs.test.tsx` citam os componentes de segundo fator, mas trocam o painel por mock.

São quatro arquivos na `app`, e um deles já carrega a sua própria versão do contorno. Pela regra de não replicar
contorno em três ou mais lugares, a correção vai num ponto compartilhado.

## 2–6. Dados, contrato, API, front, autorização

N/A. Nenhum documento, DTO, rota, tela, chave de i18n ou guard muda.

## 7. Testes

### 7.1 Abordagem adotada: `afterAll` no setup da `app`, condicionado à marca do `input-otp`

O `OTPInput`, ao montar, injeta `<style id="input-otp-style">` no `<head>` uma vez por documento (mesmo
`dist/index.mjs:1`, `document.getElementById("input-otp-style")`), e o `cleanup` do Testing Library não remove nada
do `<head>`. O documento é um por arquivo de teste, então a marca diz, no fim do arquivo, se algum teste montou o
campo.

`apps/app/vitest.setup.ts` ganha um `afterAll` que espera 100 ms só quando essa marca existe. Por que é
determinístico e não só "espera o bastante": os temporizadores do Node disparam por ordem de prazo, e o de 50 ms do
último teste foi agendado antes do `setTimeout` de 100 ms do hook. Ele dispara antes do hook terminar, por mais
carregada que esteja a máquina.

Custo: 100 ms uma vez por arquivo que monta o campo (4 arquivos). Os outros cerca de 175 arquivos não pagam nada.
O `confirmEmailClient.test.tsx` deixa de esperar 80 ms a cada teste.

### 7.2 Teste de guarda

A espera depende de um detalhe interno da biblioteca (o id do `<style>`). Se uma atualização do `input-otp` mudar o
id, a espera desliga em silêncio e a instabilidade volta. Um teste unitário barato fecha isso:
`apps/app/__tests__/inputOtpTeardownMarker.test.tsx` monta o `InputOTP` de
`@repo/design-system/components/ui/input-otp` e confere que `document.getElementById("input-otp-style")` existe.
Importa pelo design system porque `input-otp` não é dependência direta da `app` (`apps/app/package.json` não a
lista).

### 7.3 Alternativas descartadas

| Opção | Por que não |
|-------|-------------|
| `afterAll` com 100 ms em cada um dos 4 arquivos (recomendação 1 da auditoria) | Funciona, mas é o contorno replicado em 4 lugares, e o próximo arquivo que montar o campo esquece. A auditoria aceita "num helper compartilhado da `app`", que é o que o setup faz. |
| Helper exportado (`__tests__/support/…`) chamado por cada arquivo | Mesmo problema de opt-in, e a `app` não tem pasta de suporte de teste hoje. |
| `afterAll` incondicional no setup | Cobre tudo sem depender de detalhe interno, mas cobra 100 ms de quase 180 arquivos para corrigir 4. |
| `vi.useFakeTimers({ shouldAdvanceTime: true })` | Mexe nos `waitFor` dos testes (a auditoria também aponta), e o `input-otp` usa os temporizadores para ler a seleção, o que muda o comportamento sob teste. |
| Rastrear e cancelar `setTimeout` pendentes no setup (patch global) | Esconderia temporizadores vazados de qualquer código, inclusive de produção, que um teste deveria acusar. |
| Corrigir no `input-otp.tsx` ou atualizar a dependência | Fora de escopo pela auditoria; a 1.4.2 é a versão em uso e o defeito é da biblioteca. |

### 7.4 Testes a criar ou ajustar

| Arquivo | Nível | O que prova |
|---------|-------|-------------|
| `apps/app/__tests__/inputOtpTeardownMarker.test.tsx` (novo) | componente, `jsdom` | a marca que liga a espera continua existindo na versão instalada |
| `apps/app/__tests__/confirmEmailClient.test.tsx` (ajuste) | componente | continua passando sem a espera própria, coberto pelo setup |

Nenhum teste exige emulador ou app de pé.

## 8. O que o `/test` vai percorrer

Sem navegador: não há UI. O `/test` mede:

1. Os quatro arquivos e o novo passam:
   `cd apps/app && NODE_ENV=test npx vitest run __tests__/secondFactorChallenge.test.tsx __tests__/accountSecondFactorCodeDialog.test.tsx __tests__/accountSecondFactorPanel.test.tsx __tests__/confirmEmailClient.test.tsx __tests__/inputOtpTeardownMarker.test.tsx`
2. `secondFactorChallenge.test.tsx` sozinho, 20 vezes seguidas, sem nenhum `Errors` na saída. Registrar o load
   (`uptime`) da medição; a auditoria pede acima de 10. Ver o laço em §11.
3. `pnpm turbo run test --filter=app --force` verde.
4. `git diff --stat` sem nada fora de `apps/app/vitest.setup.ts` e `apps/app/__tests__/`.
5. Prova de que a guarda funciona: trocar temporariamente o id no teste novo (ou remover o `afterAll`) e ver que o
   teste de guarda reprova ou que o laço volta a acusar. Opcional, porque a falha original é rara (1 em 10 sob load
   alto); não reprovar a entrega se o laço sem a correção passar 20 de 20.

## 9. Critérios de aceite

1. Os quatro arquivos listados em §1.2 (da `app`) e o teste novo passam.
2. `secondFactorChallenge.test.tsx` passa 20 vezes seguidas isolado, sem `Errors`.
3. `pnpm turbo run test --filter=app --force` verde.
4. Zero mudança de código de produção.
5. Nenhum arquivo da `app` fora do setup carrega espera própria para o `input-otp`.

## 10. Blueprint técnico

### 10.1 `apps/app/vitest.setup.ts`

```ts
import { cleanup } from "@testing-library/react";
import { afterAll, afterEach } from "vitest";

// With `globals` off, Testing Library finds no global `afterEach` to register its own
// cleanup, so without this every test file would have to remember to unmount.
afterEach(cleanup);

// input-otp 1.4.2 re-reads the selection on 0/10/50 ms timers after every change and never
// cancels them; one firing after jsdom is torn down throws `window is not defined` from
// react-dom. Its injected <style> marks the files that mounted it.
const INPUT_OTP_STYLE_ID = "input-otp-style";
const INPUT_OTP_SETTLE_MS = 100;

afterAll(async () => {
    if (!document.getElementById(INPUT_OTP_STYLE_ID)) {
        return;
    }
    await new Promise((resolve) => setTimeout(resolve, INPUT_OTP_SETTLE_MS));
});
```

O comentário é a exceção legítima de `.claude/rules/code-comments.md` §2 (restrição externa não evidente). Se o
`desenvolvedor` quiser exportar a constante do id para o teste de guarda, ela vai num módulo pequeno ao lado do
setup; senão o teste repete a string, que é o que ele está conferindo.

### 10.2 `apps/app/__tests__/inputOtpTeardownMarker.test.tsx` (novo)

```tsx
import { render } from "@testing-library/react";
import {
    InputOTP,
    InputOTPGroup,
    InputOTPSlot,
} from "@repo/design-system/components/ui/input-otp";
import { describe, expect, it } from "vitest";

// (NoopObserver para ResizeObserver, igual aos outros arquivos, se o jsdom não tiver)

describe("input-otp teardown marker", () => {
    it("injects the style the test setup uses to wait for its timers", () => {
        render(
            <InputOTP maxLength={6} pushPasswordManagerStrategy="none">
                <InputOTPGroup>
                    <InputOTPSlot index={0} />
                </InputOTPGroup>
            </InputOTP>
        );
        expect(document.getElementById("input-otp-style")).not.toBeNull();
    });
});
```

Conferir os nomes exportados em `packages/design-system/components/ui/input-otp.tsx` antes de importar.

### 10.3 `apps/app/__tests__/confirmEmailClient.test.tsx`

```diff
-// input-otp re-reads the selection on timers of up to 50 ms after each change; letting
-// them run before the file ends keeps them from firing after jsdom is torn down.
-const INPUT_OTP_SETTLE_MS = 80;
-
-afterEach(async () => {
+afterEach(() => {
     cleanup();
-    await new Promise((resolve) => setTimeout(resolve, INPUT_OTP_SETTLE_MS));
     Object.defineProperty(window, "location", {
```

O `cleanup()` explícito fica: ele precisa rodar antes de restaurar o `window.location`.

Os outros três arquivos não mudam.

### 10.4 Ordem de commit

Um commit só, na `app`: `test(app): wait for input-otp timers before jsdom teardown`. Depois,
`docs(features): second-factor-test-timer`.

### 10.5 Env nova

Nenhuma.

## 11. Reproduzir o defeito localmente

Antes da correção, em `apps/app`:

```bash
cd apps/app
uptime
for i in $(seq 1 20); do
  NODE_ENV=test npx vitest run __tests__/secondFactorChallenge.test.tsx 2>&1 \
    | grep -E "Errors|window is not defined" && echo "falhou na execução $i"
done
```

A falha é rara (1 em 10 com load entre 17 e 21 na auditoria; 0 em 10 com load entre 10 e 16 nas rodadas
seguintes). Carga paralela aumenta a chance, por exemplo rodar `pnpm turbo run test --force` em outro terminal
durante o laço. Uma execução isolada nesta análise passou (7 testes, 2,7 s, load 4,45).

## 12. Pré-requisitos manuais de infra

Nenhum. Sem credencial, sem emulador, sem JDK.

## Perguntas em aberto

Rodada autônoma: todas decididas pela precedência (auditoria, depois padrão do repo, depois menor raio).

1. **Onde colocar a espera.** Opções: `afterAll` em cada um dos 4 arquivos; helper chamado por arquivo; `afterAll`
   no `vitest.setup.ts` condicionado à marca; `afterAll` incondicional no setup. **Adotada:** setup condicionado. A
   auditoria aceita "helper compartilhado da `app`", e só esta opção cobre o próximo arquivo que montar o campo sem
   cobrar dos outros 175.
2. **Espera por arquivo (`afterAll`) ou por teste (`afterEach`, como fazem o `confirmEmailClient` e os dois testes
   do design system).** **Adotada:** `afterAll`. Só o temporizador do último teste sobrevive ao teardown (§1.1);
   esperar a cada teste custa sem ganho.
3. **Migrar o `confirmEmailClient.test.tsx` para o setup.** **Adotada:** sim, para haver um lugar só. Se o revisor
   preferir não tocar num arquivo que já funciona, remover o ajuste de §10.3 não quebra nada; só fica a espera
   duplicada.
4. **Os dois testes do `packages/design-system` com a mesma espera por teste.** **Adotada:** fora, conforme a
   auditoria. Fica como sugestão de tarefa direta futura, levando o mesmo `afterAll` para o setup do design system.
5. **Fake timers.** **Descartado** (§7.3).
