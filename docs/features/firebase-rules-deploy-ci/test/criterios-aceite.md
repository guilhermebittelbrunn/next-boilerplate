# Critérios de Aceite (Checklist)

✅ verificado aqui, ❌ falhou, 🔒 só um projeto real ou o GitHub provam. Onde o critério diz "simulação", a CLI 15.30.1
do repositório rodou os comandos tirados do `ci.yml` contra um servidor local que imita as APIs do Google.

A tarefa não tem tela, rota, texto traduzido nem `error.code`. Autorização por perfil, idiomas, tema e responsivo não se
aplicam.

- [x] ✅ **Sem identidade configurada, o gate decide pular e explica**
  Sem as variáveis, ou com só uma das duas da federação (mesmo com a chave JSON presente), o passo `firebase` do job
  `changes` grava `ready=false` e emite o `::notice` com o nome das duas variáveis e a seção do `docs/FORKING.md`. Com a
  federação completa, ou só a chave, grava `ready=true`. Meio: teste do gate, sete combinações.

- [ ] 🔒 **No GitHub, o job aparece pulado e a execução fica verde**
  Num push na `main` sem configuração, `firebase-deploy` aparece como pulado e o aviso aparece no resumo da execução. No
  repositório do core, isso só se vê no primeiro push depois do merge.

- [x] ✅ **O workflow não deixa PR publicar nem pedir token de identidade**
  O job exige `github.ref == 'refs/heads/main'`, o passo do gate também, e o workflow não tem `pull_request_target` nem
  `workflow_dispatch`. Só o `firebase-deploy` declara `id-token: write`; o topo continua `contents: read`. Meio: teste do
  job e leitura do YAML. A avaliação da condição pelo GitHub aparece já na PR desta branch, onde o job deve constar como
  pulado.

- [x] ✅ **O job espera os quatro checks obrigatórios**
  `needs` inclui `changes`, `verify`, `e2e`, `secrets` e `audit`. Sem função de status no `if`, check que falha ou é
  pulado faz o GitHub pular o deploy, e em push o `changes` sempre liga o `e2e`. Meio: teste do job e leitura.

- [x] ✅ **Três alvos, um comando por alvo, regras primeiro**
  Na simulação, as regras do Firestore foram testadas, criadas e ativadas (exit 0), os 15 índices e as 6 políticas de TTL
  saíram em seguida (exit 0) e as regras do Storage foram ativadas no bucket padrão (exit 0). Meio: teste do job e
  simulação.

- [x] ✅ **Sem id de projeto, o comando aborta antes de chamar a CLI**
  Com `GOOGLE_CLOUD_PROJECT` vazia, os quatro comandos saem com exit 1 e
  `GOOGLE_CLOUD_PROJECT: parameter null or not set`, sem nenhuma requisição ao servidor. O `.firebaserc` não é usado.
  Meio: simulação.

- [x] ✅ **Índice fora do arquivo não é apagado**
  Com um índice e uma isenção a mais no projeto simulado, a CLI avisou dos dois, não mandou `DELETE` e terminou com
  sucesso, tanto no caminho com TTL quanto no sem TTL. Nenhum comando usa `--force`. Meio: teste e simulação.

- [x] ✅ **Sem faturamento, o caminho sem TTL publica os índices**
  Com o servidor recusando TTL, o comando completo cria os índices e falha na primeira política (exit 1). O
  `pnpm firestore:indexes:free-plan` termina com exit 0, e os `PATCH` saem sem `ttlConfig`, com
  `updateMask=indexConfig` no código da CLI, que deixa uma política existente como está. A escolha entre os dois passos
  por `FIREBASE_DEPLOY_TTL` é avaliada só pelo GitHub.

- [x] ✅ **Sem Storage, o passo falha com mensagem clara e as regras do Firestore já estão no ar**
  Sem bucket, o alvo `storage` sai com exit 1 e `Firebase Storage has not been set up on project`, sem gravar nada. Ele é
  o último passo. `FIREBASE_DEPLOY_STORAGE=false` o pula, condição que só o GitHub avalia.

- [x] ✅ **Um push novo só cancela execução de PR**
  `cancel-in-progress` vale apenas para `pull_request`. Na `main`, a execução em curso termina; uma que esteja na fila é
  substituída pela mais nova, como o `SETUP.md` descreve. Meio: teste do job. A fila em si é comportamento do GitHub 🔒.

- [x] ✅ **Re-run de commit antigo não publica**
  Com a ponta da `main` igual ao SHA, o passo sai com 0. Diferente, sai com 1 e
  `main has moved on since this run`. Se o `gh` falha, sai diferente de 0. Ele é o primeiro passo do job. Meio: teste com
  um `gh` falso.

- [ ] 🔒 **A identidade real publica com os quatro papéis**
  A troca de token por Workload Identity Federation funciona, os quatro papéis não devolvem 403 em regras, índices, TTL
  ou bucket padrão, e um workflow fora da `main` tem o token recusado. O servidor simulado não confere permissão.

- [ ] 🔒 **A alternativa com chave JSON autentica**
  Sem provedor, `credentials_json` recebe o segredo; com provedor, recebe vazio, porque a action v3.1.0 exige exatamente
  uma das duas formas (conferido no `main.ts` dela). A expressão só é avaliada pelo GitHub.

- [x] ✅ **O roteiro cria a identidade com o menor papel e avisa antes**
  O `docs/FORKING.md` traz a condição por `repository_id` e `main`, os quatro papéis com o motivo, a chave JSON marcada
  como menos segura e o aviso sobre a retenção antes dos comandos. O bloco passa em `bash -n` e as flags existem na ajuda
  local do `gcloud` e do `gh`. Os comandos não foram executados 🔒.

- [x] ✅ **Os documentos citam o job e mantêm o caminho manual**
  `PRE-PRODUCTION.md`, `SECURITY.md`, `SETUP.md`, `FORKING.md` e a etapa de entrega citam o job, e o comando manual
  inclui o Storage. Não sobrou menção a "cinco" políticas de TTL; o arquivo de índices tem seis.

## Roteiro de teste manual (projeto real)

Use um projeto de teste com Blaze, Storage ativado, banco Firestore criado e sem dados que você queira manter.

1. Faça o merge sem criar variável nenhuma. Esperado: execução verde, `firebase-deploy` pulado, aviso
   "Firebase deploy skipped" no resumo.
2. Leia a `PRE-PRODUCTION.md` §1.15 e siga o roteiro de `FORKING.md`, "Publicar regras e índices pelo CI". Ligue a
   proteção da `main`.
3. Faça um push na `main`. Esperado: `firebase-deploy` roda depois de `verify`, `e2e`, `secrets` e `audit`, e termina
   verde, sem 403.
4. Rode `npx -y firebase-tools@latest firestore:indexes --pretty --project <id-do-projeto>`. Esperado: os índices do
   arquivo e seis políticas de TTL, em `CREATING` ou `ACTIVE`.
5. Crie um índice à mão no console, faça outro push e confira que ele continua lá, com o aviso da CLI no log.
6. Rode "Re-run all jobs" numa execução antiga da `main`. Esperado: `firebase-deploy` falha no primeiro passo com
   `main has moved on`.
7. Num workflow temporário em outra branch, com `id-token: write`, tente autenticar com o mesmo provedor. Esperado: token
   recusado. Apague o workflow.
8. Num projeto sem faturamento, defina `FIREBASE_DEPLOY_STORAGE=false` e `FIREBASE_DEPLOY_TTL=false`. Esperado: job
   verde, passo do Storage e passo com TTL pulados.
