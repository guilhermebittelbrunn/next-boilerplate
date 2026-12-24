# Critérios de Aceite (Checklist)

Status: ✅ passou · ❌ falhou · 🔒 não verificado. Nos meios, "local" é o comando rodando contra o build de produção de
landing, painel e API deste repositório, e "unit" é a suíte `node:test` com o servidor falso.

- [x] **Endereços por argumento nos arranjos `split` e `single`** ✅ (local, unit)
  O comando recebe `--web`, `--app` e `--api` e imprime 21 linhas nos dois arranjos. No `single`, `--web` e `--app`
  recebem o mesmo endereço, o cabeçalho diz `single` e os scripts do painel são lidos em `/app-static/`.

- [x] **Argumentos inválidos terminam com código 2 sem repetir o que foi digitado** ✅ (local)
  Opção desconhecida, argumento solto, `--api` ausente, `http` fora de localhost, endereço com caminho e projeto ou
  chave com caractere inválido mostram o motivo e a ajuda. A chave falsa não aparece na mensagem.

- [x] **A chave do navegador não aparece na saída** ✅ (local, unit)
  Com `pnpm --silent`, a saída não tem a chave, inclusive nas reprovações. Sem `--silent` o pnpm repete a linha de
  comando e a chave aparece, como a ajuda e o guia de entrega avisam. A chave segue só no cabeçalho para o Firestore.

- [x] **Cabeçalhos, `X-Powered-By` e source map** ✅ (local, unit)
  Landing, painel e `health` da API trazem os cinco cabeçalhos, sem `X-Powered-By`, com HSTS de 31536000. A landing
  usa CSP em `Report-Only` e é aprovada. Os scripts respondem 200 e os `.map` correspondentes respondem 404.

- [x] **CORS recusa origem desconhecida** ✅ (local, unit)
  O GET recebe 403 com `AUTH_FORBIDDEN_ORIGIN` e o preflight não devolve `Access-Control-Allow-Origin`. Um 403 de
  firewall, sem `error.code` no formato da API, sai como não verificado.

- [ ] **Redirecionamento de HTTP para HTTPS** 🔒 (unit)
  Em localhost o item sai como não verificado ("endereço local"), o que foi visto no app real. As respostas 308, 401,
  429, 200 e a porta 80 muda estão cobertas na suíte. Falta medir contra um domínio publicado.

- [x] **Banco aberto é reprovado sem mostrar dados** ✅ (emulador, unit)
  Com regras abertas no emulador, o 2.4 sai ❌ 🔴 "200, leitura aberta a qualquer pessoa", com a coleção vazia e com um
  documento. A marca gravada no documento não aparece na saída. O comando foi desviado para o emulador por um
  interceptador de `fetch`, só no teste.

- [ ] **Banco fechado pelas regras publicadas é aprovado** 🔒 (unit)
  A suíte aprova o 403 com `Missing or insufficient permissions.`. O emulador responde outra mensagem, e com as regras
  do repositório o item saiu como não verificado, que é o comportamento esperado. A resposta de produção (H2 a H6)
  pede um projeto Firebase real.

- [x] **Sem projeto ou chave, o item do Firestore sai como não verificado** ✅ (local, unit)
  A evidência diz "faltou --firebase-project ou --firebase-key" e o código de saída não muda por causa dele. Nenhuma
  chamada ao Google é feita.

- [x] **Busca, compartilhamento e sitemap** ✅ (local, unit)
  `robots.txt` libera a landing, painel e API mandam `x-robots-tag: noindex`, as 15 URLs do sitemap respondem 200 e a
  imagem social responde `image/png` nos três idiomas (1200 × 630). Sitemap com mais de 500 URLs ou em formato de
  índice sai como não verificado, e os lotes têm no máximo cinco pedidos.

- [x] **Página 404 e login do painel** ✅ (local, unit)
  Landing responde 404, API responde 404 com `ROUTE_NOT_FOUND` e o painel sem sessão responde 307 para
  `/pt-br/sign-in` na mesma origem, também atrás do rewrite do `single`.

- [x] **Sobras do modelo nos três idiomas** ✅ (local, unit)
  No core sem marca, 3.6 (nome) e 5.1 saem ❌ 🔴, e 3.11 e 5.2 saem ❌ 🟡, sempre citando pt-br, en e es. O 5.2 avisa
  que a gravidade sobe num produto que cobra.

- [x] **Bloqueio de robô não vira reprovação** ✅ (simulado, unit)
  Com landing e painel respondendo 403 `{ error: "..." }`, foram 5 aprovados, 0 reprovados, 16 não verificados e código
  0. O corpo do 403 não aparece na saída. O 403 foi injetado no `fetch`, sem Arcjet.

- [ ] **Arcjet ligada libera o `User-Agent` do comando** 🔒
  Precisa de uma `ARCJET_KEY` real e de uma chamada ao serviço. Se a Arcjet barrar `production-smoke/1.0`, os itens de
  página saem como não verificados.

- [x] **Host sem resposta não derruba a conferência** ✅ (local, unit)
  Com os três endereços mudos saem 21 linhas 🔒 e código 2. Só com a API muda, o resto é conferido e o código segue a
  gravidade do que reprovou. O tempo limite e a repetição única estão na suíte.

- [x] **Código de saída e contagem final** ✅ (local, unit)
  1 com algum 🔴 reprovado, 2 para uso inválido ou endereço mudo sem 🔴, 0 no resto. A contagem final lista os não
  verificados pelo número do roteiro.

- [ ] **Produto publicado e correto sai com tudo aprovado** 🔒 (unit)
  A suíte dá 21 de 21 nos dois arranjos contra o servidor falso. O core reprova quatro itens por desenho, e o 2.4 e o
  2.19 só fecham contra um produto publicado.

## Roteiro de teste manual

Precisa de landing, painel e API no ar (build de produção local ou um deploy seu).

| Passo | Entrada | Esperado |
|-------|---------|----------|
| 1 | `pnpm --silent run production:smoke --help` | Ajuda, código 0 |
| 2 | `pnpm --silent run production:smoke --web <landing> --app <painel> --api <api>` | 21 linhas, `split`. No core sem marca: ❌ em 3.6 (nome), 3.11, 5.1, 5.2 e código 1 |
| 3 | O mesmo, com `--app` igual a `--web`, num deploy `single` | Cabeçalho `single`, painel aprovado nos itens 2.18 e 3.9 |
| 4 | Acrescente `--firebase-project <id> --firebase-key <chave pública>` | 2.4 ✅ "403, negado pelas regras"; a chave não aparece |
| 5 | Num projeto descartável, publique regras de leitura aberta e repita o passo 4 | 2.4 ❌ 🔴, código 1, nenhum dado do banco na saída. Volte as regras |
| 6 | Troque `--api` por um endereço sem servidor | Itens da API 🔒 com o erro de rede |
| 7 | `pnpm --silent run production:smoke --bogus` | "Argumento não reconhecido ou sem valor.", código 2 |
| 8 | Ligue a `ARCJET_KEY` no deploy e repita o passo 2 | Itens de página conferidos; se vierem 🔒 "403 do bloqueio de robô", a regra está barrando o comando |
