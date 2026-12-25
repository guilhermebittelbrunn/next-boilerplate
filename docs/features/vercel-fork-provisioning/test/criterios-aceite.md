# Critérios de Aceite (Checklist)

Status: ✅ passou nesta máquina, com a API da Vercel simulada · ❌ falhou · 🔒 depende de conta real. "Proc." é o
processo real (`node cli.mjs` ou `pnpm vercel:provision`) com `fetch` falso. "Teste" é a suíte `node --test` do
workspace.

- [x] **Um arquivo local com cada valor escrito uma vez** ✅
  O modelo tem 55 nomes, cada um uma vez, e o `.env.vercel` é ignorado pelo Git. Sem o arquivo, o comando sai com 2
  e diz de onde copiar o modelo. Meio: teste e proc.

- [x] **Sem `--apply`, o comando só mostra** ✅
  A simulação lista, por projeto, os nomes a enviar, quais são segredo e quais opcionais estão vazias. Faz zero
  chamadas, não pede token e não imprime valor nenhum, em `split` e em `single`. Meio: teste e proc.

- [x] **Cria o que falta com a pasta raiz certa** ✅
  Em conta vazia, o comando lê os três nomes, cria `-api`, `-app` e `-web` com `apps/api`, `apps/app` e `apps/web`,
  fixa o Node 22.x em cada um e só então envia as variáveis. Meio: teste e proc.

- [x] **Reaproveita projeto existente e atualiza os valores** ✅
  Projeto que já existe não recebe `POST` de criação nem mudança de configuração. O envio usa o `id` dele com
  `upsert=true`. Meio: teste e proc.

- [x] **Para antes de escrever quando o projeto existente não confere** ✅
  Pasta raiz diferente, raiz nula, outro repositório ou ligação com GitLab encerram o comando sem nenhuma escrita.
  Sem repositório ligado, ou com outro Node, ele só avisa. Meio: teste.

- [x] **Cada app recebe só o que lê** ✅
  As chaves da Stripe e da Resend vão apenas para o projeto da `api`. Nome de emulador, `VERCEL_*`, `NODE_ENV` e as
  credenciais de administrador de desenvolvimento não são enviados. Meio: teste e proc.

- [x] **Segredos vão como sensíveis** ✅
  Os nove nomes de segredo saem com `type: sensitive` e alvo só `production`. Nome de servidor desconhecido também
  nasce segredo. Meio: teste.

- [x] **Recusa valores de desenvolvimento antes da rede** ✅
  Host de emulador, endereço local, projeto `demo-` do Firebase, nome desconhecido, linha fora do formato e chave
  privada cortada saem com 1 e zero chamadas. A recusa não repete o valor nem pedaço da chave. Meio: teste e proc.

- [x] **Aponta obrigatória vazia e par incompleto** ✅
  Obrigatória vazia é citada com os apps que dependem dela. Só uma das chaves da Stripe é recusada. Opcional vazia
  não é enviada e aparece na lista da simulação. Meio: teste e proc.

- [x] **Bucket de upload precisa bater entre `app` e `api`** ✅
  A variável pública preenchida com a da `api` vazia ou diferente é recusada citando `FIREBASE_STORAGE_BUCKET`,
  também com `--only=app` e `--only=api`. Passa com as duas iguais, só com a da `api` e com `--only=web`. Meio:
  teste e proc.

- [x] **Arranjo `single` em dois passos** ✅
  Sem `APP_ZONE_URL`, o comando recusa e ensina a rodar `--only=app` primeiro. Essa rodada mostra a URL
  `.vercel.app`, ou avisa que ela ainda não existe. A segunda rodada envia `APP_ZONE_URL` só para a `web`. Meio:
  teste e proc.

- [x] **Falha parcial lista o que ficou de fora e sai com 1** ✅
  Com `failed`, 500, 403 ou rede caída no envio de um projeto, o comando lista os nomes com o código e segue para os
  outros. Falha na criação interrompe tudo, diz o que já foi criado e não envia variável. Meio: teste e proc.

- [x] **Limite de requisições e tempo esgotado** ✅
  Um 429 tem uma nova tentativa: espera o `Retry-After` em segundos, ou 60 s quando ele falta ou vem como data. Uma
  requisição sem resposta é abandonada em 30 s. Meio: teste e proc.

- [x] **Uso errado não chama a Vercel** ✅
  Falta de `--name`, nome com maiúscula, opção desconhecida, `--only` inválido, `--team` vazia, `--apply` sem token e
  `origin` fora do GitHub saem com 2. Os argumentos não são repetidos pelo comando. Meio: teste e proc.

- [x] **Nenhum segredo na saída** ✅
  Nenhum valor secreto nem o token apareceu em stdout ou stderr em sucesso, recusa, `failed` com o valor na
  mensagem, 403 no envio e 403 na criação com o token na mensagem. Meio: teste e proc.

- [x] **A chave privada chega igual, como quer que tenha sido colada** ✅
  Oito formas de escrever o arquivo, em Node 22.12.0 e 22.13.0, produziram o mesmo texto com `\n` escapado. Meio:
  teste e proc.

- [ ] **Os três projetos aparecem certos numa conta real** 🔒
  Numa conta sem projetos, o painel precisa mostrar três projetos com pasta raiz, repositório e Node 22. Depende de
  token e do aplicativo da Vercel no GitHub.

- [ ] **Rodar de novo atualiza o valor sem duplicar projeto na Vercel** 🔒
  O `upsert` precisa trocar o valor, inclusive de variável que já valia para Production e Preview ou que era Config e
  passou a Secret.

- [ ] **Os segredos aparecem como Secret no painel** 🔒
  Conferir que o painel mostra o rótulo Secret e que Stripe e Resend só existem no projeto da `api`.

- [ ] **A `api` faz o primeiro deploy com a chave enviada** 🔒
  O formato enviado é o que o guia documenta, mas só o build na Vercel prova que a chave chegou utilizável.

- [ ] **No `single`, a URL mostrada abre o painel** 🔒
  Não se sabe se `<projeto>.vercel.app` existe antes do primeiro deploy.

## Roteiro manual

### Sem conta na Vercel

1. `cp scripts/vercel-provision/.env.example .env.vercel` e preencher com valores inventados. A chave privada pode
   ser uma RSA gerada na hora.
2. `pnpm vercel:provision --name=loja` → lista os três projetos só com nomes, código 0.
3. Preencher `FIRESTORE_EMULATOR_HOST` → recusa citando o nome, código 1. Desfazer.
4. Preencher só `NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET` → recusa citando `FIREBASE_STORAGE_BUCKET`, código 1.
5. `pnpm vercel:provision --name=loja --team=` → código 2.
6. `NEXT_PUBLIC_APP_LAYOUT="single"` sem `APP_ZONE_URL` → recusa com a instrução do `--only=app`.
7. Apagar o `.env.vercel`.

### Com conta real (só assim dá para fechar os itens 🔒)

1. Criar um token com validade curta e instalar o aplicativo da Vercel no GitHub.
2. `read -rs VERCEL_TOKEN && export VERCEL_TOKEN`. Não passar o token como argumento: o `pnpm` imprime a linha do
   script com os argumentos.
3. `pnpm vercel:provision --name=<produto> --apply` numa conta sem os projetos → três projetos criados. Conferir no
   painel a pasta raiz, o repositório, o Node e o rótulo Secret.
4. Trocar um valor e rodar de novo → "já existe, reaproveitado" nos três, e o deploy seguinte usa o valor novo.
5. Numa variável que valha para Production e Preview, trocar o valor e conferir o que aconteceu com a Preview.
6. Fazer o primeiro deploy da `api` e conferir que o build passa.
7. Para `single`: `--apply --only=app`, abrir a URL mostrada, copiar para `APP_ZONE_URL` e rodar sem `--only`.
8. Revogar o token e apagar o `.env.vercel`.
