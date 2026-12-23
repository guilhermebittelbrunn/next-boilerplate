---
id: document-attachments
title: Anexos de documentos com envio direto ao bucket
status: done
value: alto
effort: M
audience: produto
area: [apps/api, apps/app, packages/sdk, packages/design-system, packages/internationalization]
mode: ambos
depends_on: []
contends_on: [apps/app/proxy.ts, apps/api/(shared)/lib/storage.ts, packages/design-system/components/ui/index.ts]
feature: document-attachments
updated: 2026-12-23
---

# Anexos de documentos com envio direto ao bucket

> **Resumo**
> - **O quê:** a pessoa anexa PDFs e imagens a um registro, vê o progresso e baixa depois com o nome original.
> - **Por quê:** contrato, nota, laudo e comprovante aparecem em muitos produtos, e o upload atual só aceita uma imagem
>   por registro.
> - **Status:** `done` · valor alto · esforço M · produto
> - **Próximo passo:** abrir a PR; o [relatório de QA](test/report.md) lista o que só um bucket real prova

## Problema

O core envia uma foto por registro, em JPEG, PNG ou WebP, com até 4 MB. O fork que precisa receber um PDF refaz
validação, limite de tamanho, posse e exclusão por conta própria, e um erro em qualquer uma dessas partes expõe documento
de cliente.

Aumentar o teto atual não resolve. O arquivo passa pela API, e a Vercel recusa por padrão corpo acima de 4,5 MB antes de
o código rodar. Um contrato digitalizado passa disso com facilidade.

## O que já existe no repo

- `apps/api/(shared)/validation/file.schema.ts:12`: teto de 4 MiB. `:26-29` e `:80-86` reconhecem só assinaturas de
  imagem.
- `apps/api/(shared)/lib/storage.ts:26-27`: o caminho do objeto só aceita `jpg`, `png` e `webp`. `:88-110` emite URL de
  leitura assinada, válida por 15 minutos, sem definir o nome do arquivo baixado.
- `apps/api/(shared)/lib/storage.ts:56-68`: posse por prefixo, com um segmento próprio para cada organização.
- `apps/api/(shared)/lib/account-erasure.ts:104-125`: excluir a conta apaga tudo o que está no prefixo da pessoa e no das
  organizações de que ela é dona.
- `apps/api/(shared)/lib/image-metadata.ts`: remove EXIF (com GPS), XMP e IPTC antes de gravar a imagem.
  `docs/SECURITY.md:115` promete esse comportamento.
- `apps/api/app/(routes)/entities/[id]/route.ts:90-104`: trocar a foto apaga o objeto anterior, e só depois de a gravação
  dar certo. `:122`: excluir o registro é exclusão lógica e mantém a foto no bucket.
- `packages/design-system/components/ui/image-upload-input.tsx`: campo de uma imagem, com progresso, sem arraste.
- `packages/sdk/src/actions/file/action.ts`: envio pela API, com percentual.
- `apps/app/shared/lib/storageEnabled.ts`: decide se o campo de upload aparece.
- `apps/app/proxy.ts:64-77`: a origem do bucket está liberada para exibir imagem, mas não para o navegador enviar
  arquivo. `packages/security/middleware.ts:35` já recebe essa lista como parâmetro e não precisa mudar.
- **Lacuna:** aceitar documento, vários arquivos por registro e envio sem passar pela API.

`file-upload-storage` deixou múltiplos arquivos e PDF fora do corte, e escolheu atravessar a API até o limite de corpo
virar problema ([spec](../file-upload-storage/spec.md)). O registro de auditoria também descartou anexos
por dependerem do domínio de cada produto. O argumento novo é separar as partes: o significado do anexo é do fork, mas
receber, validar, guardar e apagar é igual em todos.

## Evidência de mercado

- Vercel, conferido em 2026-12-23: o corpo da requisição vai até 4,5 MB por padrão. O limite de 20 MiB está em beta
  público e exige Fluid Compute, função de 4 GB (planos Pro e Enterprise) e uma variável de ambiente. A própria página
  recomenda mandar o arquivo maior direto do navegador para o armazenamento. Fonte:
  <https://vercel.com/docs/functions/limitations>
- Prevalência, levantada na descoberta de 2026-12-23: 2 de 3 kits lidos descrevem envio de arquivos (Supastarter e Open
  SaaS), os dois por URL assinada. O Makerkit cita o Storage do Supabase sem descrever o envio. É uma amostra pequena.
- O guia do Open SaaS não descreve checagem de tipo nem de tamanho, segundo a mesma descoberta. Aqui ela entra no corte.
- O Cloud Storage limita o tamanho na política assinada, com `content-length-range`, segundo a mesma descoberta.
- Fontes da descoberta, que esta rodada não conseguiu reabrir: <https://supastarter.dev/> ·
  <https://docs.opensaas.sh/guides/file-uploading/> ·
  <https://docs.cloud.google.com/storage/docs/authentication/signatures> ·
  <https://vercel.com/changelog/vercel-functions-now-support-request-bodies-up-to-20mib>
- Não há nota em `reference/research/` sobre anexos. O custo do bucket está em
  [`object-storage-costs.md`](../../../specs/reference/research/object-storage-costs.md), com revalidação vencida em 2026-12-14.

## Proposta — corte de MVP

- [ ] Um campo de formulário aceita vários arquivos, por clique ou arraste, com progresso e remoção por arquivo. Funciona
      por teclado e no celular.
- [ ] Entram PDF, JPEG, PNG e WebP, com até 20 MB por arquivo e 10 arquivos por registro. O fork muda os três valores num
      lugar só.
- [ ] O navegador envia direto ao bucket com uma autorização curta emitida pela API, que já fixa o destino e o tamanho
      máximo.
- [ ] Antes de ligar o arquivo ao registro, a API confere posse, tamanho e tipo real pelos bytes. O que não passa é
      apagado e recusado com um código de erro traduzido.
- [ ] Imagem anexada perde os metadados na conferência, como já acontece com a foto.
- [ ] O download usa URL assinada curta, baixa o arquivo em vez de abri-lo na página e preserva o nome original.
- [ ] A criação e a edição de `entity` mostram o exemplo completo, com PDF e imagens. A foto continua como está.
- [ ] Tirar um anexo e salvar apaga o arquivo do bucket. Envio que nunca foi ligado a um registro expira sozinho.
- [ ] Excluir a conta apaga os anexos das organizações de que a pessoa é dona, como já ocorre com as fotos.
- [ ] Sem bucket configurado, o campo não aparece e o formulário continua funcionando.
- [ ] Os textos estão no dicionário nos três idiomas.

### Fora do corte

- Antivírus: exige serviço próprio. O risco fica documentado para o fork.
- Pré-visualização de PDF, miniaturas, edição e reordenação.
- Planilha, texto e formatos do Office. A assinatura deles não separa um documento de um `.zip` qualquer, e a conferência
  de tipo precisaria de outra regra.
- Cota de armazenamento por plano. Pode reaproveitar os tetos de
  [`plan-usage-limits`](../plan-usage-limits/spec.md) depois.
- Trocar o envio da foto de `entity` e do avatar, que cabe no limite atual.
- Apagar os anexos quando o registro é excluído. A exclusão é lógica e pode ser desfeita, então o anexo segue a regra da
  foto e sai na exclusão da conta.

## Impacto por camada

| Camada | Impacto |
|--------|---------|
| `packages/sdk` | pedido de autorização, envio ao bucket com progresso, confirmação e download; anexos no DTO de `entity` |
| `apps/api` | autorização e confirmação com guard da organização, validação por tipo, anexos no registro |
| `apps/app` | campo de anexos na criação e na edição de `entity`; origem do bucket liberada para envio na CSP |
| `apps/web` | N/A |
| `packages/*` | campo de vários arquivos no design system, com a versão para formulário; textos e `apiErrors` |
| Infra/env | CORS no bucket para a origem do app, que hoje é dispensado (`docs/PRE-PRODUCTION.md:554`); expiração dos envios abandonados. Nenhum serviço novo |

## Riscos e trade-offs

- `storage.rules`, `docs/SECURITY.md` e `docs/PRE-PRODUCTION.md` afirmam que o navegador nunca envia ao bucket. A entrega
  corrige os três textos. As regras continuam negando tudo pela API do Firebase.
- O CORS é um passo manual em cada fork que liga o bucket. Sem ele, o envio falha no navegador com um erro genérico, e a
  tela precisa de uma mensagem que ajude.
- O arquivo chega ao bucket antes de ser conferido. Até a confirmação, ninguém pode receber link dele.
- A área dos envios pendentes também precisa ser varrida na exclusão da conta. Se ficar fora do prefixo do dono, a
  exclusão atual não a alcança.
- Conferir e limpar imagem de até 20 MB pede ler o arquivo inteiro na função. O `/analyze` mede memória e tempo.
- O emulador de Storage não confere assinatura, então teste local não prova o limite de tamanho nem a expiração. Isso só
  se confirma num bucket real.
- Anexo pode trazer dado pessoal sensível. O fork revisa a ROPA (`docs/ROPA.md`, item 9) e a política de privacidade.
- Bucket exige o plano Blaze do Firebase, com cartão, e 20 MB por arquivo consomem tráfego de saída mais rápido que as
  fotos.

## Sinais de pronto

- A pessoa anexa um PDF maior que 4,5 MB, salva, reabre o registro e baixa o arquivo com o nome original.
- Um executável renomeado para `.pdf` é recusado com mensagem traduzida e não fica no bucket.
- Um arquivo acima do teto é recusado mesmo por quem contorna o navegador.
- Uma foto de celular anexada e baixada de volta não traz a localização.
- Outra organização não consegue baixar o arquivo nem ligá-lo a um registro seu.
- Remover um anexo e salvar tira o arquivo do bucket.
- Sem as variáveis do bucket, o app sobe, o build passa e o formulário salva sem o campo.

## Decisões adotadas

A proposta chegou com perguntas e uma recomendação para cada uma. A spec segue as recomendações, e a triagem pode mudar
qualquer uma:

- **Tipos aceitos:** PDF e as três imagens atuais.
- **Teto por arquivo:** 20 MB, configurável.
- **Envio de foto:** continua passando pela API.

Dois pontos não estavam na proposta:

- **Quantidade:** até 10 arquivos por registro, configurável. Sem teto, um registro cresce sem limite. O número é um
  ponto de partida, sem fonte de mercado.
- **Metadados:** imagem anexada passa pela mesma limpeza da foto. Sem isso, o envio direto guardaria a localização que
  `docs/SECURITY.md` diz remover.

## Perguntas em aberto

Nenhuma.

## Conferência da entrega

Conferido em 2026-12-23 no código da branch `feat/document-attachments`. PR: pendente de merge.

| Item do corte | Evidência |
|---------------|-----------|
| Vários arquivos, clique ou arraste, progresso e remoção | `packages/design-system/components/ui/attachments-input.tsx:413`, `:429-430`, `:499` |
| PDF e imagens, 20 MB e 10 arquivos, num lugar só | `packages/shared/utils/helpers/attachmentPolicy.ts` (`attachmentPolicy`) |
| Envio direto ao bucket com autorização curta | `apps/api/(shared)/lib/storage.ts:150-178` (`content-length-range`) |
| Posse, tamanho e tipo real antes de ligar | `apps/api/(shared)/lib/attachments.ts:137-152`, `:192-208` |
| Imagem perde os metadados | `apps/api/(shared)/lib/attachments.ts:137` |
| Download por URL assinada com o nome original | `apps/api/(shared)/lib/storage.ts:272-286` |
| Exemplo na criação e na edição de `entity` | `apps/app/app/[locale]/(authenticated)/(common)/(pages)/entities/(components)/EntityFormFields.tsx:232-240` |
| Remover e salvar apaga; envio abandonado expira | `apps/api/app/(routes)/entities/[id]/route.ts:45-90` e `storage.lifecycle.json` |
| Exclusão da conta apaga os anexos | `apps/api/(shared)/lib/account-erasure.ts:117-120` |
| Sem bucket, o campo não aparece | `EntityFormFields.tsx:232` |
| Textos nos três idiomas | `packages/internationalization/translations/packages/shared/utils.ts` e `apps/app/pages/common/entities.ts` |

**Placar do `/test`:** 17 critérios verificados, 8 não verificados, nenhum reprovado.

**Deriva:** nenhuma em relação ao corte.

**Pendências de infra** ([`PRE-PRODUCTION.md`](../../PRE-PRODUCTION.md), item 6): CORS do bucket, regra de lifecycle,
retenção por soft delete, provas em bucket real e revisão da ROPA e da política de privacidade. A regra de lifecycle
e a expiração só se confirmam num bucket real.
