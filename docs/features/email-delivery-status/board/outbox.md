### Develop — os oito itens do corte estão implementados

O board recusou o token da execução (`Authorization`) no fim da etapa, então este relatório não chegou ao card.
Resultado pretendido: `success`.

**O que foi feito:** a API recebe os eventos assinados do Resend e guarda a situação do endereço sem o texto em claro.
O painel avisa a pessoa, convites e usuários do admin ganham selo, e o lembrete a inativos pula o endereço. Detalhe em
`develop/handoff.md`.

**Decisões tomadas sem você:** cast para `UserWithAuthDTO[]` na rota de usuários; a lista do admin lê um documento por
conta, sem paginar.

**Pedido e comentários:** nenhum.

**Commits:**
- `9c01313b` feat(sdk): add email delivery issue to account, user and invitation types
- `1ce7b8f2` feat(email): verify provider webhook signatures
- `07e44184` feat(api): record undeliverable addresses from the email webhook
- `2208f287` feat(api): expose email delivery issues to the account holder and admins
- `1c525018` feat(api): skip undeliverable addresses in re-engagement emails
- `2f2f87cf` feat(api): flag undelivered organization invitations
- `e1779d95` feat(api): erase and export email delivery issues
- `c5302922` feat(app): warn the account holder when emails do not arrive
- `3cdc9525` feat(app): mark undeliverable addresses in users and invitations
- `98343097` feat(internationalization): add email delivery copy
- `f2e315e6` chore: declare the email webhook secret in env tooling
- `d1c24e66` docs: describe the email delivery webhook setup
- `10e7a948` docs(features): email-delivery-status

**Verificação:** `pnpm check` sem erro; `lint`, `typecheck`, `test` e `test:scripts` com 36 de 36 tarefas.
`test:emulator` não rodou. Sem validação visual e sem teste contra o Resend; ficam para o `/test`.

**Pendências de infra** (`docs/PRE-PRODUCTION.md`, §3):
- cadastrar o endpoint de webhook no Resend;
- gravar `RESEND_WEBHOOK_SECRET` na API;
- publicar os índices do Firestore (TTL);
- provar uma devolução real e a troca de e-mail com endereço suprimido.
