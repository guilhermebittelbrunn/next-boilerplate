---
id: production-smoke-check
title: Conferência do produto no ar por comando
status: done
value: alto
effort: M
audience: confianca
area: [scripts, docs/delivery, .claude/commands]
mode: ambos
depends_on: []
contends_on: [package.json, .claude/commands/deliver.md]
feature: production-smoke-check
updated: 2026-12-24
---

# Conferência do produto no ar por comando

> **Resumo**
> - **O quê:** um comando recebe os endereços da landing, do painel e da API e confere, de fora, se o produto publicado
>   está seguro e completo.
> - **Por quê:** a etapa de entrega pede dezenas de comandos copiados à mão, e um deploy posterior pode desfazer o que
>   foi conferido sem ninguém notar.
> - **Status:** `done` · valor alto · esforço M · confianca
> - **Próximo passo:** abrir a PR; depois do deploy de um produto, rodar o comando contra ele

## Problema

Todo fork passa pelo `/deliver` antes da entrega. Boa parte dele é conferência externa: pedir uma URL e olhar o status ou
um cabeçalho. Hoje isso é feito comando a comando, com a pessoa ou o agent comparando a saída com um comentário.

O resultado vale para aquele dia. Uma variável apagada na Vercel ou uma regra do Firestore não publicada só aparece na
próxima entrega, ou quando alguém de fora percebe.

## O que já existe no repo

Contagens e linhas conferidas em `766163d1`.

- `docs/delivery/02-infra-hardening.md`: 12 linhas com `curl`, entre elas cabeçalhos, HTTPS, bots, source map e leitura
  direta do banco.
- `docs/delivery/03-product-quality.md`: 14 linhas com `curl`, entre elas 404, imagem social, `sitemap.xml`,
  `robots.txt` e descrições.
- `docs/delivery/01-security-review.md:398-416` (CORS) e `docs/delivery/05-legal-policies.md:38-98` (aviso de modelo nas
  páginas legais): as outras duas partes com itens que este comando cobre.
- `docs/delivery/README.md`: os status (✅ ❌ ➖ 🔒) e as gravidades (🔴 🟡 🟢) que o relatório de entrega já usa.
- `docs/FORKING.md:813`: lista de conferência antes de abrir para usuários.
- `packages/security/middleware.ts`: aplica os cabeçalhos e o `noindex` nos três apps. A CSP da landing sai como
  `Report-Only` (`apps/web/proxy.ts`), e o roteiro aceita isso.
- `packages/next-config/brand.ts:14`: `next-boilerplate` é o nome que aparece quando o fork não define a marca.
- `packages/internationalization/translations/apps/web/pages/legal/index.ts`: o aviso de modelo, na política e nos termos,
  nos três idiomas.
- `apps/api/app/(routes)/health`: rota de saúde da API.
- `apps/e2e`: Playwright contra emuladores e `pnpm lighthouse` contra o build local. Nenhum dos dois olha produção.
- **Lacuna:** não há um executor único para essas conferências, com resultado aprovado ou reprovado.

## Evidência de mercado

- Os Deployment Checks da Vercel seguram a promoção de um deploy até os checks passarem. Os nativos cobrem lint, tipos,
  microfrontends e flags. Um script próprio entra por GitHub Actions, pelo Vercel CI ou por uma integração, e nenhum check
  nativo olha cabeçalhos, robots ou sitemap.
- A checklist de produção do Next.js cita CSP, sitemap, robots e Lighthouse, sem automatizar a conferência do site
  publicado.
- O HTTP Observatory da MDN tem versão de linha de comando, restrita a segurança HTTP. Essa informação vem da descoberta e
  não foi reconferida ao gravar a spec.
- A descoberta não encontrou starter com um pacote pronto desses, e a prevalência não foi medida. O argumento principal é
  interno: o processo de entrega já exige as conferências.
- Fontes (coletadas em 2026-12-23): <https://vercel.com/docs/deployment-checks> ·
  <https://nextjs.org/docs/app/guides/production-checklist> · <https://github.com/mdn/mdn-http-observatory>

## Proposta: corte de MVP

- [ ] O comando recebe os endereços por argumento e funciona nos dois arranjos: `split`, com três hosts, e `single`, em que
      landing e painel dividem o domínio e a API fica no dela.
- [ ] **Segurança:** cabeçalhos esperados, redirecionamento para HTTPS, ausência de `X-Powered-By` e de source map, CORS
      recusando origem desconhecida e leitura direta do Firestore negada pelas regras.
- [ ] A leitura do Firestore usa o id do projeto e a chave pública do navegador, também por argumento. Sem eles, o item sai
      como não verificado.
- [ ] **Busca e compartilhamento:** `robots.txt` liberando a landing, `noindex` no painel e na API, todas as URLs do
      `sitemap.xml` respondendo 200 no domínio de produção, imagem social acessível.
- [ ] **Página 404:** landing e API respondem 404 num endereço que não existe. No painel, o visitante sem sessão é mandado
      para o login, e o comando não trata esse redirecionamento como defeito.
- [ ] **Sobras do modelo:** nome `next-boilerplate` ou aviso de modelo nas páginas legais ainda publicados, nos três
      idiomas.
- [ ] Cada item sai como aprovado, reprovado ou não verificado, com o número do item no roteiro, a gravidade e o valor
      encontrado.
- [ ] Um item 🔴 reprovado faz o comando terminar com erro. Item não verificado não muda o código de saída, mas aparece na
      contagem final.
- [ ] O `/deliver` usa o comando e cola a saída no relatório. Os roteiros passam a apontar para ele nesses itens.

### Fora do corte

- Qualquer passo com login, cadastro ou pagamento.
- Execução agendada ou alerta de indisponibilidade.
- Rodar no GitHub depois de cada deploy de produção: primeiro o comando estabiliza no `/deliver`. O gatilho é uma tarefa
  pequena depois.
- Configuração de console que uma requisição externa não enxerga, como a proteção da `main`.
- PageSpeed, que já tem roteiro e cota próprios.
- O julgamento que os roteiros pedem a uma pessoa: se o texto da política cobre os pontos exigidos, se a imagem social é a
  do produto.

## Impacto por camada

| Camada | Impacto |
|--------|---------|
| `packages/*` · `apps/*` | nenhum |
| Raiz | script novo, sem dependência nova prevista |
| `docs/delivery` | itens 1.12, 1.19, 2.4, 2.15, 2.18, 2.19, 3.3, 3.6, 3.7, 3.9, 5.1 e 5.2 apontam para o comando na parte que ele cobre |
| `.claude` | o `/deliver` roda o comando |
| Infra/env | nenhuma variável nova; endereços, id do projeto e chave pública entram por argumento |

## Riscos e trade-offs

- Com `ARCJET_KEY` ligada, landing e painel respondem 403 a robôs (`apps/web/proxy.ts:124`, `apps/app/proxy.ts:160`), e o
  próprio comando pode cair nisso. Ele precisa separar esse 403 de página quebrada e marcar como não verificado. O
  `/analyze` define como o comando se identifica; se tudo na landing sair como não verificado, ele serve para pouco.
- Um 403 do Firestore não prova que as regras estão publicadas. O item 2.3 do roteiro manda restringir a chave do
  navegador, e a recusa pode vir dessa restrição. O item só é aprovado quando a recusa vem das regras; nos outros casos,
  não verificado.
- Com as regras abertas, a resposta do Firestore traz dados reais. O comando não imprime nem grava o corpo dela.
- Para os termos, o roteiro dá 🔴 ao aviso de modelo só quando o produto cobra, e o comando não sabe disso. Ele usa 🟡 e
  avisa que a gravidade sobe num produto que cobra. Na política de privacidade é sempre 🔴.
- Se um fork reescrever o aviso de modelo sem trocar o texto da página, o comando não percebe.
- Aprovar tudo não prova que o produto é seguro. O texto da saída tem de dizer o que não foi conferido.
- A spec `environment-doctor`, proposta em outra branch, olha a configuração do ambiente; esta olha o que está publicado.
  Vale combinar o formato de saída das duas, que também disputam o `package.json` da raiz.
- O comando só lê, com poucas chamadas por host. A maior sequência é a do sitemap, que hoje tem 15 URLs (cinco páginas em
  três idiomas).

## Sinais de pronto

- Contra um produto publicado e correto, sem bloqueio de robô no caminho, todos os itens saem aprovados, nos dois arranjos.
- Com o bloqueio de robô respondendo 403, os itens afetados saem como não verificados, e nenhum como reprovado.
- Sem as regras do Firestore publicadas, o comando aponta a leitura aberta e termina com erro, sem mostrar os dados.
- Com o aviso de modelo ainda na política de privacidade, o item aparece reprovado e o comando termina com erro.

## Perguntas em aberto

Nenhuma. Rodar no GitHub a cada deploy ficou fora do corte, pela recomendação da proposta.

## Conferência da entrega

Conferido em 2026-12-24 na branch `feat/production-smoke-check`. PR: pendente de merge.

| Item do corte | Onde está |
|---------------|-----------|
| Endereços por argumento, `split` e `single` | `scripts/production-smoke/cli.mjs:85-99`, `scripts/production-smoke/checks.mjs:632` |
| Segurança: cabeçalhos, HTTPS, `X-Powered-By`, source map, CORS, Firestore | `scripts/production-smoke/checks.mjs:678-708` |
| Firestore com projeto e chave por argumento; sem eles, não verificado | `scripts/production-smoke/cli.mjs:55-64`, `scripts/production-smoke/checks.mjs:378` |
| Busca e compartilhamento: `robots.txt`, `noindex`, sitemap, imagem social | `scripts/production-smoke/checks.mjs:717-735` |
| Página 404 e endereço desconhecido no painel | `scripts/production-smoke/checks.mjs:709-715` |
| Sobras do modelo nos três idiomas | `scripts/production-smoke/checks.mjs:722-758` |
| Três estados, número do item, gravidade e valor encontrado | `scripts/production-smoke/checks.mjs:54-61` e `:143`, `scripts/production-smoke/report.mjs` |
| 🔴 reprovado termina com erro | `scripts/production-smoke/cli.mjs:77-82` |
| `/deliver` roda o comando e os roteiros apontam para ele | `.claude/commands/deliver.md`, `docs/delivery/README.md`, `docs/delivery/report-template.md:40` |

**`/test`:** 13 critérios aprovados, nenhum reprovado, 4 não verificados (HTTPS publicado, banco fechado em produção,
Arcjet e um produto publicado 100% aprovado). Detalhe em [`test/report.md`](test/report.md).

**Deriva:** nenhuma no corte.

**Pendência de infra:** rodar o comando contra um produto publicado, com a Arcjet ligada e as regras do Firestore no ar.
Passo em [`docs/PRE-PRODUCTION.md`](../../PRE-PRODUCTION.md), item 26.
