---
id: client-dictionary-splitting
title: Enviar ao navegador só o idioma e o app em uso
status: done
value: médio
effort: M
audience: dx
area: [packages/internationalization, packages/shared, packages/design-system, apps/app, apps/web]
mode: ambos
depends_on: []
contends_on: [packages/internationalization/client.ts, packages/internationalization/translations/global.ts, packages/shared/utils/helpers/formattedError.ts, packages/design-system/index.tsx]
feature: client-dictionary-splitting
updated: 2026-12-24
---

# Enviar ao navegador só o idioma e o app em uso

> **Resumo**
> - **O quê:** cada página baixa apenas os textos do idioma ativo e do app aberto.
> - **Por quê:** hoje toda visita baixa os três idiomas de todos os apps, e isso cresce a cada tela nova do fork.
> - **Status:** `done` · valor médio · esforço M · dx
> - **Próximo passo:** abrir a PR

## Problema

Quem abre a landing em português também baixa os textos em inglês e espanhol, e ainda os do painel admin, que nunca vai
ver. No celular isso atrasa a primeira visita, a que decide o cadastro. O custo é herdado e cumulativo: cada tela que um
fork traduz pesa três vezes, em todos os apps.

## O que já existe no repo

Medido em `766163d1`.

- `packages/internationalization/client.ts:5` e `:21-29`: o módulo de cliente importa `globalTranslations` inteiro e
  depois escolhe o idioma.
- `packages/shared/utils/helpers/formattedError.ts:1` e `:20`: segundo caminho para o navegador. O tradutor de erros da
  API também importa `globalTranslations` inteiro. Formulários da landing, telas do painel e o cliente do SDK
  (`packages/sdk/src/client/base.ts:6`) o usam, então separar só o `client.ts` não resolve.
- 137 arquivos fora de teste importam o módulo de cliente: 105 na app, 14 na web, 17 no design system e 1 no auth.
- `packages/internationalization/server.ts`: o servidor já resolve o idioma sem passar pelo navegador.
- `packages/internationalization/__tests__/parity.test.ts`: a paridade entre idiomas tem teste e precisa continuar
  valendo.
- **Lacuna:** separação por idioma e por app no que vai ao navegador.

O dicionário minificado pesa 67,8 KB em gzip. A tabela mostra o que sobraria em português, com os textos compartilhados
incluídos:

| Conteúdo | gzip | Redução |
|----------|------|---------|
| Hoje: três idiomas, todos os apps | 67,8 KB | |
| Só português, todos os apps | 25,4 KB | 42,5 KB |
| Só português, landing | 11,8 KB | 56,1 KB |
| Só português, painel | 21,4 KB | 46,5 KB |

O número de hoje vem do `global.ts` empacotado com esbuild; os outros, do mesmo conteúdo em JSON. É o dicionário
isolado, em unidades de 1.000 bytes: o ganho na página depende do build do Next e ainda precisa ser medido.

## Evidência de mercado

- A documentação do next-intl recomenda manter textos no servidor, permite passar menos mensagens ao cliente e avisa:
  "Always measure before you optimize". Lido em 2026-12-23:
  <https://next-intl.dev/docs/environments/server-client-components>
- Estimativa interna anterior, de 2026-12-03: ~45 KB gzip a menos na landing e ~40 KB no painel
  (`docs/features/ui-ux-design-review/analyze/plan.md:1325-1331`). A medição acima ficou um pouco maior.
- Prevalência entre starters: não medida.

## Proposta: corte de MVP

- [ ] Uma página em português não baixa textos em inglês nem em espanhol.
- [ ] A landing não baixa textos do painel, e o painel não baixa os da landing.
- [ ] Trocar de idioma continua funcionando na hora, sem tela em branco nem texto misturado.
- [ ] Os componentes compartilhados e os erros da API continuam traduzidos nos dois apps.
- [ ] Os chamadores atuais seguem com a mesma forma de ler textos, ou mudam por uma troca mecânica.
- [ ] O relatório traz o peso de JavaScript antes e depois, em gzip, na home da landing e no dashboard. Se os textos
      passarem a viajar no HTML, o peso do HTML entra na conta.
- [ ] Um teste falha se o código que vai ao navegador voltar a carregar mais de um idioma, seja pelo módulo de cliente
      ou pelo tradutor de erros.

### Fora do corte

- Separar por rota: o ganho extra não foi medido e exige declarar os textos de cada tela.
- Trocar o sistema próprio por uma biblioteca: a decisão do repositório é não depender de terceiros aqui.
- Mover textos de componentes de cliente para o servidor: é refatoração de tela.
- Tirar do navegador os textos de e-mail: valem cerca de 1 KB em gzip por idioma. Só entram se a divisão já os deixar de
  fora sem trabalho extra.

## Impacto por camada

| Camada | Impacto |
|--------|---------|
| `packages/sdk` | contrato igual; o cliente usa o tradutor de erros e precisa continuar funcionando |
| `apps/api` | nenhum |
| `apps/app` · `apps/web` | o layout de cada app fornece os textos do idioma ativo |
| `packages/*` | `internationalization` ganha uma entrada por app; `shared` traduz erros sem importar os três idiomas; `design-system` passa a depender só dos textos compartilhados |
| Infra/env | nenhum |

## Riscos e trade-offs

- Passar os textos do servidor para o cliente os coloca no HTML de cada página, onde o navegador não reaproveita o
  cache. Um arquivo por idioma, carregado sob demanda, é cacheável. O `/analyze` precisa medir as duas formas antes de
  escolher.
- `getDictionary()` também roda fora da renderização, em callbacks (`client.ts:36-46`). O texto precisa estar disponível
  ali.
- O tradutor de erros é síncrono, recebe só o idioma e roda fora do React (`packages/sdk/src/client/base.ts:86`). O
  `proxy.ts` dos dois apps também o importa, por `handleClientError`, e ali não há provedor.
- As telas de erro global ficam fora do layout (`apps/app/app/global-error.tsx:29`, `apps/web/app/global-error.tsx:28`) e
  precisam dos seus textos sem o provedor.
- É uma mudança larga. O `crud-code-generator`, em andamento em outra branch, deve gerar código no formato que valer
  depois dela.
- Se a medição no build mostrar ganho abaixo do mínimo definido em "Decisões", o certo é encerrar a spec com o número
  registrado.

## Sinais de pronto

- Procurar um texto só do espanhol nos arquivos baixados por uma página em português não devolve nada.
- Os três idiomas funcionam na landing, no painel, nos toasts e nas telas de erro.
- O ganho medido está no relatório e passa do mínimo.

## Decisões

- **Ganho mínimo para levar adiante:** 25 KB em gzip na home da landing, medidos no build do Next. Foi a recomendação da
  proposta, adotada sem pergunta; você pode mudá-la na triagem. O teto medido no dicionário isolado é de 56,1 KB.

## Perguntas em aberto

Nenhuma.

## Conferência da entrega

Conferido em 2026-12-24 na branch `feat/client-dictionary-splitting`. PR: pendente de merge.

| Item do corte | Evidência |
|---------------|-----------|
| Página em português não baixa inglês nem espanhol | `apps/app/app/layout.tsx:88` e `apps/web/app/[locale]/layout.tsx:39` entregam um idioma ao `LocaleProvider` |
| Landing e painel não baixam os textos um do outro | `apps/app/app/api/dictionary/app/[locale]/route.ts:8` e `apps/web/app/api/dictionary/web/[locale]/route.ts:8` |
| Troca de idioma sem tela em branco nem mistura | `apps/app/shared/lib/localeNavigation.ts:12`, chamado em `apps/app/shared/components/ui/LanguageSwitcher.tsx:57` |
| Componentes compartilhados e erros da API traduzidos | `packages/shared/utils/helpers/formattedError.ts:1` lê o registro por idioma |
| Chamadores mantêm a forma de ler textos | `packages/internationalization/client.ts:172` e `:176` |
| Peso antes e depois no relatório | `docs/features/client-dictionary-splitting/test/report.md`, builds de produção com gzip; landing acima do mínimo de 25 KB |
| Teste falha se voltar mais de um idioma ao navegador | `apps/app/__tests__/clientDictionaryGraph.test.ts:7`, o par na `web` e `packages/internationalization/__tests__/clientImportGraph.test.ts` |

`/test`: 18 critérios aprovados, nenhum reprovado, nenhum sem verificação.

Deriva: o painel busca o idioma novo por uma rota antes de navegar, caminho que o plano escolheu depois de medir. Sem
pendência de infra. O `ETag` e o cache de `/api/dictionary/*` na Vercel não foram medidos.
