---
id: in-app-feedback
title: Enviar sugestão ou problema sem sair do painel
status: in-progress
value: médio
effort: M
audience: produto
area: [apps/api, apps/app, packages/sdk, packages/internationalization]
mode: ambos
depends_on: []
contends_on: [packages/sdk/src/client/index.ts, firestore.indexes.json, apps/api/(shared)/lib/account-erasure.ts]
feature: in-app-feedback
updated: 2026-12-23
---

# Enviar sugestão ou problema sem sair do painel

> **Resumo**
> - **O quê:** a pessoa manda uma sugestão ou relata um problema de dentro do painel, e o admin lê numa lista.
> - **Por quê:** um MVP precisa ouvir quem usa, e hoje a mensagem sai do produto e só existe por e-mail.
> - **Status:** `in-progress` · valor médio · esforço M · produto
> - **Próximo passo:** `/develop`

## Problema

Quem trava numa tela precisa abrir o menu do perfil, ir ao formulário da landing em outra aba e digitar de novo nome e
e-mail. A mensagem chega sem dizer em que tela a pessoa estava. Se o fork ainda não configurou e-mail, ela nem é aceita.
Para quem lança vários produtos pequenos, esse retorno ajuda a decidir qual deles continuar.

## O que já existe no repo

- `apps/app/shared/components/ui/ProfileDropdown.tsx:128-135`: "Ajuda e contato" abre a landing em outra aba.
- `apps/app/shared/lib/contactPageUrl.ts:8`: no modo `split`, sem a URL da landing, o atalho some.
- `apps/api/app/(routes)/contact/route.ts:15-19`: sem caixa de suporte ou provedor de e-mail, responde
  `CONTACT_UNAVAILABLE`. A mensagem não é gravada em lugar nenhum.
- `packages/email/templates/contact.tsx`: modelo de e-mail reaproveitável para avisar o suporte.
- `apps/api/(shared)/lib/account-erasure.ts:32-43`: lista dos passos de exclusão de conta, onde o dado novo precisa entrar.
- **Lacuna:** formulário autenticado, registro guardado e leitura pelo admin.

## Evidência de mercado

- O Makerkit tem um plugin de feedback, com telas de lista e detalhe no admin:
  <https://makerkit.dev/docs/next-supabase-turbo/plugins/feedback-plugin>
- Supastarter e Achromatic não listam o recurso nas páginas iniciais. É 1 em 3 dos kits lidos em 2026-12-23: opcional, não
  padrão de mercado.

**Reabertura.** O tema foi descartado antes porque terceirizar seria mais barato. O argumento novo é o uso do core como base
de vários produtos em validação, registrado em 2026-12-04: um serviço externo pede conta, chave e texto de privacidade em
cada fork, enquanto aqui o dado fica no banco que o fork já tem.

## Proposta: corte de MVP

- [ ] No painel, "Enviar feedback" abre um diálogo com tipo (sugestão, problema, outro) e mensagem.
- [ ] O envio registra pessoa, idioma e a página, sem os parâmetros da URL, e a tela avisa que esses dados vão junto.
- [ ] O admin vê a lista paginada, filtra por situação e marca como resolvido.
- [ ] Se o e-mail estiver configurado, a caixa de suporte recebe um aviso. Sem e-mail, o registro é gravado do mesmo jeito.
- [ ] O feedback entra na exportação de dados e é apagado com a conta.
- [ ] O envio tem limite por pessoa, além do limite por endereço.

### Fora do corte

- Captura de tela: pode trazer dado de terceiros.
- Nota de satisfação (NPS): pede regra de frequência e volume de respostas que um MVP raramente tem.
- Votação pública de ideias e roadmap: é outro produto.
- Conversa com a pessoa dentro do painel: o admin responde por e-mail.

## Impacto por camada

| Camada | Impacto |
|--------|---------|
| `packages/sdk` | recurso novo de feedback |
| `apps/api` | envio com guard do painel, listagem e situação com guard de admin, coleção nova |
| `apps/app` | diálogo no painel comum e página no admin |
| `apps/web` | N/A; o contato público continua |
| `packages/*` | textos e códigos de erro nos três idiomas; reuso do modelo de e-mail |
| Infra/env | um índice composto; nenhuma variável nova |

## Riscos e trade-offs

- É dado pessoal em texto livre. A `ROPA.md` precisa de um registro novo, com prazo de guarda decidido pelo fork.
- Dois caminhos de contato podem confundir. O texto precisa separar "falar com o suporte" de "enviar feedback".
- Durante impersonação o envio fica bloqueado, para o admin não escrever em nome da pessoa.
- O fork que já usa outra ferramenta precisa conseguir esconder o item sem apagar código.

## Sinais de pronto

- Sem nenhuma variável de e-mail, o envio funciona e aparece no admin.
- O admin sabe de qual tela a mensagem veio.
- Excluir a conta apaga os envios dela.

## Perguntas em aberto

- O recurso nasce ligado? **Recomendação:** sim, porque não custa nada em serviço externo.
