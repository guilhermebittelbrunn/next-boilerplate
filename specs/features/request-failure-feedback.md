---
id: request-failure-feedback
title: Dizer que a conexão caiu, em vez de "erro inesperado", e parar de esperar para sempre
status: proposed
value: médio
effort: M
audience: produto
area: [packages/sdk, packages/shared, packages/internationalization, apps/app]
mode: ambos
depends_on: []
contends_on: [packages/sdk/src/client/base.ts, packages/shared/utils/helpers/formattedError.ts, apps/app/shared/providers/QueryProvider.tsx]
feature: "-"
updated: 2027-01-01
---

# Dizer que a conexão caiu, em vez de "erro inesperado", e parar de esperar para sempre

> **Resumo**
> - **O quê:** Toda chamada à API passa a ter prazo. Queda de conexão e demora ganham mensagens próprias, e uma lista
>   que não carrega por falta de internet avisa isso.
> - **Por quê:** Hoje quem perde o sinal lê "Um erro inesperado aconteceu", igual a um defeito do produto, e uma
>   resposta que não chega deixa o botão girando sem limite definido pelo app.
> - **Status:** `proposed` · valor médio · esforço M · produto
> - **Próximo passo:** aguardando triagem

## Problema

No celular, com sinal ruim, a pessoa salva um cadastro e o botão fica carregando. Ela não sabe se deve esperar. Quando a
falha aparece, o texto fala em erro inesperado e não sugere verificar a internet. Quem dá suporte recebe um relato de
defeito que não existe.

## O que já existe no repo

Âncoras conferidas em 2027-01-01, no commit `48cfc7c1`.

- O cliente da API é criado sem prazo (`packages/sdk/src/client/base.ts:47`), e o padrão do axios instalado (1.21.1) é
  não ter nenhum. Só quatro chamadas definem o seu, todas curtas: consultar e encerrar a sessão
  (`packages/sdk/src/actions/auth/action.ts:324` e `:349`, 3 s), o catálogo de preços da landing
  (`packages/sdk/src/actions/payments/action.ts:55`, 5 s) e o anúncio ativo
  (`packages/sdk/src/actions/announcement/action.ts:87`, 1 s).
- Requisição sem resposta vira a mensagem genérica (`packages/shared/utils/helpers/formattedError.ts:51`), cujo texto é
  `packages/internationalization/translations/packages/shared/utils.ts:4`.
- Envio de arquivo sem resposta recebe internamente o status de arquivo grande demais
  (`packages/shared/utils/helpers/formattedError.ts:185`), qualquer que seja a causa. Nenhuma tela lê esse status hoje: a
  pessoa vê a mensagem genérica.
- Três lugares já distinguem o caso. O login diz "Erro de conexão. Verifique sua internet."
  (`packages/internationalization/translations/packages/auth/index.ts:29`). O envio de anexo separa falha de rede de
  recusa do bucket (`packages/sdk/src/actions/attachment/action.ts:12`). O convite oferece tentar de novo quando a API
  não respondeu (`apps/app/app/[locale]/(unauthenticated)/invite/components/InvitationAcceptance.tsx:57`). O resto do
  app não distingue.
- As consultas usam o modo de rede padrão (`apps/app/shared/providers/QueryProvider.tsx:17`). Uma busca por
  `networkMode` e `navigator.onLine` em `apps/` e `packages/` não encontra uso.
- No modo padrão, o React Query também não dispara gravação sem conexão: ela fica pausada e continua "em andamento"
  (`query-core` 5.90.20, `mutation.ts:206`). Os botões de salvar giram enquanto a gravação está em andamento, então com a
  rede desligada o botão tende a girar até a conexão voltar, sem mensagem. Isso vem da leitura do código; não foi
  reproduzido.
- Chamadas que podem passar de 30 segundos: a geração de texto por IA, que chega aos poucos e tem limite de 90 s na API
  (`apps/api/app/(routes)/ai/generations/route.ts:24`), e a confirmação de anexo, com limite de 60 s
  (`apps/api/app/(routes)/attachments/[id]/confirm/route.ts:19`).
- **Lacuna:** o app não separa "sem conexão", "demorou demais" e "a API falhou".

## Evidência de mercado

- **Prevalência:** não medida.
- **Fontes** (consultadas em 2026-12-24):
  - [Axios, configuração da requisição](https://axios.rest/pages/advanced/request-config): `timeout` em milissegundos
    aborta a chamada.
  - [TanStack Query, modo de rede](https://tanstack.com/query/latest/docs/framework/react/guides/network-mode): no modo
    padrão, a consulta e a gravação não disparam sem conexão, e a consulta fica pendente com a busca pausada. Olhar só o
    estado "pendente" não basta para decidir entre mostrar carregamento e avisar.

## Proposta — corte de MVP

- [ ] Toda chamada do SDK tem um prazo padrão, de 30 segundos. Envio de arquivo, exportação, geração por IA e outras
      chamadas longas definem o seu. As quatro que já têm prazo curto continuam com ele.
- [ ] Falha sem resposta mostra uma de duas mensagens: sem conexão ou tempo esgotado. Erro respondido pela API não muda.
- [ ] Em gravações com tempo esgotado, a mensagem avisa que a ação pode ter sido concluída e pede para conferir antes de
      repetir.
- [ ] Gravação iniciada sem conexão mostra o aviso e libera o botão, em vez de ficar pausada e ser enviada mais tarde sem
      a pessoa saber.
- [ ] Envio de arquivo interrompido segue a mesma classificação, em vez de sair marcado como arquivo grande demais quando
      o navegador informa que está sem rede.
- [ ] Lista que não carrega por falta de conexão mostra o aviso no lugar do carregamento contínuo e busca de novo quando
      a conexão volta.
- [ ] Textos nos três idiomas.

### Fora do corte

- Usar o app sem internet, guardar gravações para depois ou instalar como PWA. O modo offline já foi descartado no
  `specs/reference/AUDIT.md`; esta spec só melhora o aviso da falha.
- Trocar de página sem rede. As páginas do painel vêm do servidor, e sem conexão o Next.js recorre à navegação do
  navegador, que mostra a tela de erro dele.
- Repetir gravações automaticamente.
- Registrar essas falhas em um coletor, que é de `client-error-reporting`.
- Indicador permanente de qualidade da conexão.

## Impacto por camada

| Camada | Impacto |
|--------|---------|
| `packages/sdk` | prazo padrão e exceções por ação |
| `apps/api` | nenhum |
| `apps/app` | estado de lista sem conexão e comportamento das gravações sem rede |
| `apps/web` | os formulários da landing herdam as mensagens |
| `packages/*` | `shared` classifica a falha; `internationalization` recebe os textos |
| Infra/env | nenhuma variável |

## Riscos e trade-offs

- Prazo curto demais transforma lentidão em erro. O valor precisa cobrir a primeira chamada depois de a função ficar
  parada, e isso ainda não foi medido neste repositório. Os 30 segundos são ponto de partida.
- As consultas tentam de novo uma vez (`QueryProvider.tsx:8`). Se o tempo esgotado também for repetido, uma lista leva
  mais de um minuto para avisar. O `/analyze` decide se esse caso repete.
- O painel usa o mesmo cliente no servidor para montar as páginas, então o prazo padrão vale lá também.
- Na geração por IA, o prazo do axios conta até o fim do texto, não até o primeiro trecho. Com o valor padrão, ele
  cortaria uma resposta que está chegando bem.
- Abortar no navegador não desfaz o que a API já começou. Daí o aviso para conferir antes de repetir.
- O navegador pode dizer que está conectado sem ter internet de verdade. Nesse caso cai na mensagem de falha de conexão
  pela ausência de resposta.
- Um arquivo recusado pela hospedagem, antes de chegar à API, também pode aparecer como falta de resposta. Com o
  navegador conectado, a marcação de arquivo grande deve continuar.

## Sinais de pronto

- Com a rede desligada, salvar um cadastro mostra a mensagem de conexão nos três idiomas e libera o botão.
- Uma resposta que nunca chega termina no prazo definido e libera o botão.
- Um erro com código da API mostra o mesmo texto de antes.
- Com a lista aberta e a rede desligada, pesquisar um termo novo mostra o aviso, e religar a rede carrega os dados sem
  recarregar a página.
- A exportação de dados, o envio de foto e a geração de texto por IA continuam funcionando com o prazo próprio.

## Perguntas em aberto

Nenhuma. O prazo padrão começa em 30 segundos, como a proposta recomendava, e é ajustado depois de medir a primeira
chamada em produção.
