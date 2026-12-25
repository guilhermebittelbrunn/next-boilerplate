# Critérios de Aceite (Checklist)

Marcas: ✅ medido no `/test`, ❌ reprovado, 🔒 não verificável sem credencial real ou CI remoto.

- [x] **✅ Clone com os exemplos termina sem erro**
  Com os três `.env.example` copiados para `.env`, o comando sai com 0, mostra três avisos da `web` (`NEXT_PUBLIC_API_URL`,
  `NEXT_PUBLIC_APP_URL` e `NEXT_PUBLIC_WEB_URL` vazias) e lista os 20 recursos. Só "Upload de arquivo" aparece ligado, por
  causa do emulador de Storage.

- [x] **✅ Precedência do Next**
  Um valor em `.env.local` vence o de `.env`, e `.env.development` fica de fora com `--production`. Um app não herda
  variável lida do app anterior, mesmo com os três lidos no mesmo processo.

- [x] **✅ Obrigatória vazia**
  Sem emulador, a falta da conta de serviço é erro nos três apps, com o efeito e a correção. Com emulador ligado, o comando
  não cobra a conta. Um app sem nenhum arquivo vira um erro com o `cp` para criá-lo.

- [x] **✅ Formato inválido**
  `STRIPE_SECRET_KEY` com `pk_`, URL sem protocolo, `ARCJET_KEY` sem `ajkey_`, logo que não é URL https, e-mail de suporte
  sem arroba e idioma fora de `pt-br`, `en` e `es` saem como erro com o formato esperado. Ressalva:
  `SESSION_COOKIE_MAX_AGE_DAYS`, `SESSION_ABSOLUTE_MAX_AGE_DAYS` e `REENGAGEMENT_INACTIVE_DAYS` com texto no lugar de número
  passam sem aviso e o app usa o padrão. A revisão aceitou essa limitação.

- [x] **✅ Grupo pela metade**
  Só uma das chaves da Stripe preenchida produz um erro na que falta, nos dois sentidos. A mesma regra vale para Resend,
  conta de serviço e emuladores, e a conta de serviço pela metade é erro mesmo com emulador ligado.

- [x] **✅ Valor diferente entre apps**
  `NEXT_PUBLIC_PRODUCT_MODE` com `simple` só na `api` é erro que cita `api`, `app` e `web`. Diferença só na barra final da
  URL não conta.

- [x] **✅ Preenchida num app e vazia em outro**
  Sai como aviso com o efeito da falta. O código de saída continua 0.

- [x] **✅ Recursos opcionais**
  Cada um dos 20 recursos aparece como ligado, desligado ou incompleto. O incompleto diz o que falta e em qual app.

- [x] **✅ Produção**
  Os exemplos são recusados com 24 erros e 5 avisos: emulador ligado, projeto de demonstração, endereço local e
  obrigatórias vazias. Com `--api=`, `--app=` e `--web=`, os arquivos locais ficam de fora.

- [x] **✅ Conexão**
  Sem `--connection` o comando não abre conexão. Com a opção, avisa antes, pula o Firebase emulado e a credencial vazia, e
  uma credencial recusada leva a código 1. Sem rede, cada serviço sai como "não foi possível conectar".

- [x] **✅ Nenhum valor de credencial na saída**
  Marcadores falsos em campo certo, campo errado, linha sem `=`, chave privada quebrada sem aspas e resposta de provedor não
  aparecem em stdout nem em stderr, em desenvolvimento e em produção.

- [x] **✅ Terminal não contamina**
  Uma `STRIPE_SECRET_KEY` exportada no terminal não muda o diagnóstico. Aparece um aviso a mais, só com o nome, e ele some
  quando os três arquivos são indicados.

- [x] **✅ Uso inválido**
  Opção desconhecida, arquivo inexistente ou `--api=` vazio saem com 2 e uma linha no stderr. Um `--` inicial é aceito.

- [x] **✅ Conferência no CI (parte local)**
  A linha de gates executa `env-doctor#test`, mudar qualquer um dos três exemplos muda o hash do turbo, e variável nova sem
  regra ou ausente do exemplo de um app derruba o teste com o nome dela.

- [ ] **🔒 Job `verify` no GitHub Actions**
  A mesma linha passou aqui, com os emuladores em portas alternativas. O job remoto não rodou nesta etapa.

- [ ] **🔒 Respostas de sucesso dos provedores**
  Com credencial real, Firebase, Firestore, Stripe e Resend devem sair como `ok`, e a chave da Resend restrita a envio
  também. Só os testes com `fetch` trocado cobrem esses ramos hoje.

## Roteiro de teste manual

Rode na raiz do repositório, com o Node da `.nvmrc`. Use cópias dos exemplos fora do repositório, nunca os seus `.env`.

```bash
T=$(mktemp -d)
for a in api app web; do cp apps/$a/.env.example "$T/$a.env"; done
ARGS=(--api="$T/api.env" --app="$T/app.env" --web="$T/web.env")
pnpm run env:doctor "${ARGS[@]}"
```

Antes de cada passo, repita o `cp` para voltar aos exemplos.

| # | Entrada | Esperado |
|---|---------|----------|
| 1 | Nenhuma mudança | 0 erros, 3 avisos, código 0, só "Upload de arquivo" ligado |
| 2 | `STRIPE_WEBHOOK_SECRET="whsec_fake"` no fim de `api.env` | 1 erro em `STRIPE_SECRET_KEY`, "Cobrança (Stripe)" incompleto, código 1 |
| 3 | `NEXT_PUBLIC_PRODUCT_MODE="simple"` no fim de `api.env` | 1 erro citando `api, app, web` |
| 4 | Nos três arquivos, e-mail de suporte `contato`, logo `/logo.png`, idioma `fr` | 3 erros com `(api, app, web)`, nenhum dos valores na saída |
| 5 | `--production` sobre os exemplos | 24 erros, 5 avisos, código 1 |
| 6 | `--connection` sobre os exemplos | cinco linhas "pulado" |
| 7 | Retirar os emuladores, gerar uma conta de serviço com chave RSA descartável e pôr chaves falsas da Stripe e da Resend; `--connection` | três contas de serviço e duas chaves recusadas, código 1, nenhum valor na saída |
| 8 | O passo 7 sem rede | "não foi possível conectar" em cada serviço |
| 9 | `STRIPE_SECRET_KEY=sk_test_fake pnpm run env:doctor` sem opções | o diagnóstico não muda; um aviso com o nome da variável |
| 10 | `--nope` e `--api=/nao/existe` | código 2, uma linha de uso |

Apague `$T` ao terminar.
