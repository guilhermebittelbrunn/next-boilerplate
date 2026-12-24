---
id: legal-company-details
title: Dados da empresa nas páginas legais
status: in-progress
value: médio
effort: P
audience: confianca
area: [apps/web, packages/next-config, packages/internationalization, docs]
mode: ambos
depends_on: []
contends_on: [packages/next-config/keys.ts]
feature: legal-company-details
updated: 2026-12-24
---

# Dados da empresa nas páginas legais

> **Resumo**
> - **O quê:** razão social, documento, endereço e encarregado de dados são definidos uma vez e aparecem na política de privacidade e nos termos, nos três idiomas.
> - **Por quê:** a lei exige dizer quem responde pelos dados, e as páginas do core não têm onde pôr essa informação.
> - **Status:** `in-progress` · valor médio · esforço P · confianca
> - **Próximo passo:** `/develop`, com o plano em `docs/features/legal-company-details/`

## Problema

Todo fork publica política de privacidade e termos. O texto muda com o produto, mas a identificação de quem responde por ele tem sempre a mesma forma: nome da empresa, documento, endereço, contato e, quando existe, o encarregado.

Hoje isso precisa ser escrito dentro das traduções, em dois documentos e três idiomas. Quem opera vários produtos pela mesma empresa repete tudo em cada um, e uma mudança de endereço pede editar seis textos por produto.

## O que já existe no repo

- `packages/internationalization/translations/apps/web/pages/legal/index.ts:33` e `:61`: modelo com quatro seções na política e três nos termos, sem citar a empresa.
- `apps/web/shared/lib/privacyContact.ts:15`: o canal de privacidade sai de `NEXT_PUBLIC_PRIVACY_CONTACT` ou do formulário de contato.
- `apps/web/app/[locale]/legal/components/legal-document.tsx:18`: um componente só desenha os dois documentos e já aceita um bloco de contato, que hoje só a política preenche.
- `packages/next-config/brand.ts:61`: o padrão do repositório para identidade configurável, com valor neutro quando falta.
- `docs/delivery/05-legal-policies.md:60`: a entrega cobra, na política, razão social, CNPJ, contato, encarregado e data da última atualização.
- `docs/delivery/05-legal-policies.md:302`: o item 5.11 cobra os dados da empresa no rodapé ou numa página de "sobre" com link no rodapé, e registra que o core não faz nada disso.
- **Lacuna:** nenhum campo guarda esses dados, e as páginas não os mostram.

## Evidência de mercado

- LGPD, art. 9º: o titular tem direito a saber a identificação e o contato do controlador. Art. 41, §1º: identidade e contato do encarregado são públicos, de preferência no site do controlador.
- GDPR, art. 13: identidade e contato do controlador, e contato do encarregado quando houver um.
- Resolução CD/ANPD 18/2024: a divulgação do encarregado fica em local de destaque, com o nome completo, e quem é dispensado de indicá-lo mantém um canal de comunicação. O texto foi lido numa cópia de terceiro; o `/analyze` deve conferir no Diário Oficial.
- A lei exige divulgar, não exige configuração única. Essa parte é conveniência para quem mantém vários forks. A prevalência entre starters não foi medida.
- Fontes (coletadas em 2026-12-23): https://www.planalto.gov.br/ccivil_03/_ato2015-2018/2018/lei/l13709.htm · https://gdpr-info.eu/art-13-gdpr/ · https://portaldori.com.br/2024/07/18/resolucao-conselho-diretor-da-autoridade-nacional-de-protecao-de-dados-cd-anpd-no-18-de-16-07-2024-d-o-u-17-07-2024/

## Proposta — corte de MVP

- [ ] Uma configuração guarda razão social, tipo e número do documento, endereço, e nome e contato do encarregado.
- [ ] A política e os termos ganham um bloco "Quem somos" com esses dados e com o nome do produto.
- [ ] O bloco "Encarregado" só aparece quando preenchido. Sem ele, o canal de privacidade atual continua sendo o contato.
- [ ] Campo vazio não aparece na página, nem como rótulo solto nem como texto de exemplo.
- [ ] As duas páginas mostram a data da última atualização, informada pelo fork.
- [ ] O guia de fork e o roteiro de entrega apontam para a configuração.

### Fora do corte

- Escrever a política ou os termos do produto: o conteúdo continua com cada fork, e o aviso de modelo continua até ele reescrever.
- Mostrar os dados no rodapé da landing. As páginas legais atendem à LGPD e ao GDPR; o fork que vende ao consumidor ainda precisa do rodapé (ver Riscos).
- Validar o documento em base pública.
- Aceite registrado dos termos no cadastro.
- Dados fiscais em fatura, que ficam na Stripe.

## Impacto por camada

| Camada | Impacto |
|--------|---------|
| `packages/sdk` · `apps/api` · `apps/app` | nenhum |
| `apps/web` | bloco novo nas duas páginas legais |
| `packages/*` | `next-config` lê e valida os campos; `internationalization` ganha os rótulos nos três idiomas |
| Infra/env | variáveis opcionais só no projeto da landing |

## Riscos e trade-offs

- Com o bloco preenchido, a página parece pronta e a pessoa pode esquecer o resto do texto. Por isso o aviso de modelo não some sozinho.
- Este corte não aprova sozinho o item 5.11 da entrega, que se apoia no Decreto 7.962/2013 (art. 2º) e pede os dados no rodapé ou numa página de "sobre" com link nele. Quem cobra pelo produto completa essa parte no fork, e o roteiro de entrega precisa dizer isso.
- Quem opera como pessoa física publicaria CPF e endereço residencial. O documento e o endereço precisam ser opcionais, com essa ressalva no guia.
- O formato do documento muda por país. O rótulo é livre, sem máscara de CNPJ.
- Isto não é parecer jurídico; o roteiro de entrega já pede revisão.

## Sinais de pronto

- Com os campos preenchidos, `/pt-br/legal/privacy`, `/en/legal/privacy` e `/es/legal/privacy` mostram a mesma empresa, com rótulos no idioma da página. Os termos mostram o mesmo bloco.
- Sem encarregado, a página mostra o canal de privacidade e nenhum bloco vazio.
- Sem nenhum campo, as páginas ficam como hoje.

## Perguntas em aberto

Nenhuma. A proposta perguntava se os dados entram também no rodapé da landing; vale a recomendação dela, que é deixar o rodapé fora deste corte.
