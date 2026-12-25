---
id: environment-doctor
title: Diagnóstico do ambiente por comando
status: done
value: alto
effort: M
audience: dx
area: [scripts, docs]
mode: ambos
depends_on: []
contends_on: [package.json, pnpm-workspace.yaml, pnpm-lock.yaml, turbo.json]
feature: environment-doctor
updated: 2026-12-24
---

# Diagnóstico do ambiente por comando

> **Resumo**
> - **O quê:** um comando confere variáveis e conexões do fork e diz o que falta, com o passo para corrigir.
> - **Por quê:** configurar três apps e quatro serviços à mão é onde todo fork novo perde tempo.
> - **Status:** `done` · valor alto · esforço M · dx
> - **Próximo passo:** nenhum; ver a conferência da entrega no fim do arquivo

## Problema

Todo fork começa copiando três arquivos de ambiente e preenchendo valores de Firebase, Stripe, Resend e Arcjet. Parte das
variáveis só funciona em conjunto, e parte precisa ser igual entre os apps. Quando algo está errado, o sintoma aparece
longe da causa: um login indisponível, uma cobrança desligada ou um build que falha na Vercel. Em desenvolvimento a API
pula a validação, então o erro passa despercebido até o deploy.

## O que já existe no repo

Contagens e linhas conferidas em `766163d1`.

- `apps/{api,app,web}/.env.example`: 43, 32 e 34 variáveis, 60 nomes diferentes no total.
- `packages/*/keys.ts` e `apps/*/env.ts`: a validação por app, com Zod. É a fonte das regras de formato, e o comando não
  deve copiá-la.
- `packages/auth/keys.ts:20-34`: a conta de serviço do Firebase é tudo ou nada, e a mensagem diz qual campo falta.
- `packages/security/keys.ts:11`, `packages/shared/utils/helpers/errorCollector.ts:100` e
  `apps/api/(shared)/lib/second-factor-key-format.ts:16`: funções que já separam chave ausente de chave malformada para
  Arcjet, coletor de erros e segundo fator.
- `packages/auth/emulator.ts`: decide se o ambiente está usando os emuladores do Firebase.
- `apps/api/env.ts:125`: `skipValidation` em desenvolvimento.
- `packages/next-config/keys.ts:87`: `skipValidation` sempre ligado, então o formato das URLs, do layout e do modo de
  produto declarado ali não é cobrado.
- `apps/api/instrumentation.ts:11-78`: avisos no boot para chave da Stripe pela metade, Arcjet, segundo fator e coletor de
  erros. Só veem a API, e só depois que ela sobe.
- `apps/api/app/(routes)/health/ready/route.ts`: confere o banco e, por segurança, não diz o que falhou.
- `docs/FORKING.md`, seção 8: tabela com o que é obrigatório em produção e o que precisa ter o mesmo valor entre apps.
  Boa parte disso está só nesse texto. `SESSION_COOKIE_DOMAIN` e `APP_ZONE_URL`, por exemplo, não aparecem em nenhum
  `env.ts` nem `keys.ts`.
- `docs/PRE-PRODUCTION.md`: 129 itens de lista em aberto no roteiro, que uma pessoa confere à mão.
- **Lacuna:** nada olha os três apps juntos nem testa se uma credencial preenchida funciona.

## Evidência de mercado

- As Dev Tools do Makerkit "validate variables against their expected format", mostram qual arquivo sobrescreve qual e
  testam conexão com Supabase, Stripe e webhook. Publicado em 2025-02-21, lido na descoberta de 2026-12-23:
  <https://makerkit.dev/blog/changelog/dev-tools>
- Nos demais kits, a prevalência não foi verificada. É uma referência só, e a sustentação principal vem do repositório.

**Reabertura.** Em 2026-11-29 o tema foi descartado por falta de prevalência levantada
([registro](../../../specs/reference/AUDIT.md)). Agora há uma referência, e os nomes de variável passaram de 51 (em `ce3f847d`, o
commit daquela auditoria) para 60, com lista de espera, reengajamento, limites e créditos, códigos promocionais e domínio
único.

## Proposta: corte de MVP

- [ ] `pnpm run env:doctor` lê os arquivos de ambiente dos três apps, na mesma ordem de precedência do Next, e lista cada
      problema com o app, a variável e a correção.
- [ ] Ele aponta como erro: variável obrigatória vazia, valor com formato inválido, grupo preenchido pela metade e valor
      que deveria ser igual entre apps e está preenchido com valores diferentes.
- [ ] Variável compartilhada que está preenchida num app e vazia em outro aparece como aviso, com o efeito, e não como
      erro. O exemplo da `web` já publica as URLs vazias, e vazio conta como ausente neste repositório.
- [ ] Com os emuladores ligados, a conta de serviço do Firebase não é cobrada.
- [ ] Cada recurso opcional aparece como ligado, desligado ou incompleto.
- [ ] Uma opção de produção troca as regras: exige as obrigatórias, recusa endereço local e recusa emulador ligado. Ela
      aceita que a pessoa indique o arquivo de cada app, porque o `.env` local costuma ser o de desenvolvimento.
- [ ] Uma opção de conexão testa Firebase, Stripe e Resend com chamadas que só leem.
- [ ] Nenhum valor de credencial aparece na saída.
- [ ] O comando sai com código de erro quando há erro, para uso em script. Aviso não muda o código de saída.
- [ ] O CI confere os três arquivos de exemplo dentro do job `verify`, sem rede e sem credencial, para eles não ficarem
      desatualizados.

### Fora do corte

- Interface gráfica: o texto no terminal resolve, e o formulário do kickoff tem outro papel.
- Escrever ou corrigir os arquivos: o risco de apagar credencial não compensa.
- Conferir painéis (domínio verificado, webhook registrado, TTL ligada): fica para uma segunda fatia, serviço a serviço.
- Ler variáveis direto da Vercel: exige login na conta do fork.
- Testar a conexão com o Arcjet: o comando confere só o formato da chave.

## Impacto por camada

| Camada | Impacto |
|--------|---------|
| `packages/sdk` | nenhum |
| `apps/api` · `apps/app` · `apps/web` | nenhum em execução; o comando reaproveita as regras de ambiente |
| `packages/*` | possível ajuste para as regras serem lidas fora do Next |
| CI | a conferência dos exemplos entra nos gates que o job `verify` já roda |
| Infra/env | nenhuma variável nova |
| `docs` | `SETUP.md`, `FORKING.md` e o roteiro de entrega passam a citar o comando |

## Riscos e trade-offs

- Se as regras forem copiadas para o comando, elas divergem do código em pouco tempo. O `/analyze` precisa provar que dá
  para importá-las; se não der, um teste tem de acusar variável que o comando desconhece. Dois obstáculos já conhecidos:
  `packages/auth/keys.ts` importa `server-only`, que falha fora do Next, e os `keys.ts` leem `process.env` direto, que é um
  só, enquanto o comando compara três apps.
- As regras que hoje vivem só na tabela do `FORKING.md` (obrigatória em produção, mesmo valor entre apps) precisam de um
  lugar no código. Sem isso, o comando e a documentação passam a dizer coisas diferentes.
- `pnpm doctor` já é um comando do próprio pnpm, por isso o nome proposto é outro.
- O teste de conexão usa credencial real. Só pode rodar quando a pessoa pedir, com aviso, e sem gravar nada.
- A mensagem de erro de um provedor pode repetir a chave enviada. A saída precisa ser filtrada.
- O turbo guarda o resultado dos testes por workspace. Se a conferência dos exemplos morar num app só, mudar o
  `.env.example` de outro pode reaproveitar um resultado antigo; o `/analyze` precisa declarar os três como entrada.
- O arquivo de produção que a pessoa indicar contém segredo. A documentação do comando precisa dizer para não versioná-lo.

## Sinais de pronto

- Num clone com os arquivos de exemplo, o comando termina sem erro, mostra os avisos e lista os recursos desligados.
- Apagar só uma das chaves da Stripe produz um erro que diz qual falta.
- `NEXT_PUBLIC_PRODUCT_MODE` com valores diferentes em dois apps produz um erro que cita os dois.
- No modo de produção, o mesmo arquivo de exemplo é recusado, com os motivos.
- Uma credencial inválida no teste de conexão aparece como falha do serviço, sem repetir a chave na saída.

## Perguntas em aberto

Nenhuma. A conferência dos arquivos de exemplo no CI entrou no corte, pela recomendação da proposta.

## Conferência da entrega

Conferido em 2026-12-24 no código da branch `feat/environment-doctor`. PR: pendente de merge.

| Item do corte | Evidência em `scripts/env-doctor/` |
|---------------|------------------------------------|
| Lê os três apps na precedência do Next e lista app, variável e correção | `envFiles.mjs:25-40`, `cli.mjs:78-83`, `report.mjs:8` |
| Obrigatória vazia, formato inválido, grupo pela metade, valor diferente entre apps | `diagnose.mjs:244`, `diagnose.mjs:57` e `:107`, `diagnose.mjs:144` e `:170`, `diagnose.mjs:206` |
| Preenchida num app e vazia em outro é aviso com efeito | `diagnose.mjs:206` |
| Emulador ligado não cobra a conta de serviço | `diagnose.mjs:245`, `codebase.mjs:77` |
| Recurso ligado, desligado ou incompleto | `features.mjs:130` |
| Opção de produção, com arquivo por app | `cli.mjs:73-78`, `diagnose.mjs:323` |
| Conexão só de leitura, quando pedida | `cli.mjs:94-99`, `connection.mjs:218` |
| Nenhum valor de credencial na saída | `diagnose.mjs:23`, `connection.mjs:40` |
| Código de erro quando há erro; aviso não muda | `cli.mjs:104` |
| CI confere os três exemplos | `turbo.json:34-44`, `__tests__/rules.test.mjs` |

**`/test`:** os cinco sinais de pronto se confirmaram pelo comando real, e o workspace passa 48 de 48 testes
([relatório](test/report.md)). Sem verificação: as respostas de sucesso dos três provedores com credencial real e o job
`verify` no GitHub Actions.

**Deriva:** `SESSION_COOKIE_MAX_AGE_DAYS`, `SESSION_ABSOLUTE_MAX_AGE_DAYS` e `REENGAGEMENT_INACTIVE_DAYS` com texto no
lugar de número não são acusados. Os apps caem no padrão, e acusar exigiria copiar a regra ou mexer em código de
produção. A implementação ficou mais estreita que o corte nesse ponto.

**Pendências de infra:** nenhuma para o comando funcionar.
