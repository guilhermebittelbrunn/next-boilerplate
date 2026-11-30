# Critérios de Aceite (Checklist)

Tarefa só de teste na `apps/app`. Não há tela, rota, permissão, idioma ou tema envolvido, então os itens de
autorização, ownership, modo de produto, light/dark e mobile da seção 9 do guia não se aplicam.

- [x] **Os arquivos que montam o campo de código passam, junto com o teste novo**
  `secondFactorChallenge.test.tsx`, `accountSecondFactorCodeDialog.test.tsx`, `accountSecondFactorPanel.test.tsx`,
  `confirmEmailClient.test.tsx` e `inputOtpTeardownMarker.test.tsx` passam numa execução só do Vitest. O arquivo com
  `@vitest-environment node` (`nextConfigImages.test.ts`) entra na mesma execução, porque o `afterAll` do setup roda
  nele também e não pode lançar `document is not defined` quando não existe `document`.

- [x] **`secondFactorChallenge.test.tsx` passa 20 vezes seguidas isolado, sem `Errors`, sob carga**
  O arquivo roda sozinho em laço com load de 1 minuto acima de 10, e nenhuma execução mostra
  `ReferenceError: window is not defined` nem a linha `Errors` causada pelos temporizadores do `input-otp`. Uma
  execução que falha por saturação da máquina antes de rodar teste (`Timeout starting forks runner`) não conta como o
  defeito, mas fica registrada. A mesma medição com o setup antigo deve mostrar que o laço consegue pegar a falha.

- [x] **`confirmEmailClient.test.tsx` segue verde sem a espera de 80 ms por teste**
  Sem a constante `INPUT_OTP_SETTLE_MS` e sem o `await` no `afterEach`, o arquivo passa na ordem normal e em ordem
  aleatória (`--sequence.shuffle`) com mais de uma seed. Temporizador de um teste que dispara durante o seguinte não
  pode mudar o resultado, porque o callback só mexe no `<input>` do componente já desmontado.

- [x] **`pnpm turbo run test --filter=app --force` verde**
  A suíte da `app` e as dependências que o turbo arrasta passam sem cache, com `Test Files 186 passed` e sem linha
  `Errors`. Depois, `pnpm turbo run test` (com cache) também fecha verde, que é a condição do `turbo build`.

- [x] **O teste de guarda reprova se a marca do `input-otp` mudar**
  `inputOtpTeardownMarker.test.tsx` monta o `InputOTP` do design system, desmonta e confere que
  `<style id="input-otp-style">` continua no `<head>`. O arquivo procura exatamente o id `input-otp-style`, o mesmo que
  o bundle instalado da 1.4.2 injeta. Com um id diferente, o teste reprova com `expected null not to be null`.

- [x] **Zero mudança de código de produção**
  O diff de código fica em `apps/app/vitest.setup.ts` e `apps/app/__tests__/`. Nenhum arquivo de `apps/*/app`,
  `apps/*/shared`, `packages/*/src` ou de componente do design system muda. Os outros arquivos alterados no working
  tree (`specs/BACKLOG.md`, `specs/reference/AUDIT.md`) são a auditoria do backlog, sem código.

- [x] **Nenhum arquivo da `app` fora do setup carrega espera própria para o `input-otp`**
  Os quatro arquivos que montam o campo não têm `setTimeout` nem constante de espera. As outras esperas que existem
  em `apps/app/__tests__` (`SETTLE_DELAY_MS`, `setTimeout(resolve, 0)`) servem a promessas de React Query e de
  handlers, em arquivos que não montam o campo de código.
