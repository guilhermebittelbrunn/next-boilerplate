---

### Observação

Quando um e-mail era devolvido pelo servidor do destinatário ou marcado como spam, o produto não ficava sabendo. "Enviado" queria dizer só que o provedor aceitou a mensagem. Quem errava o endereço esperava um código que nunca chegava.

Agora a devolução fica registrada e o produto avisa. Quem tem um endereço com problema vê, no topo do painel, que o e-mail não chegou, com um link para trocar o endereço. Convites não entregues ganham um selo na lista da organização, e o admin vê o motivo nas contas marcadas. Endereços marcados deixam de receber o lembrete a contas inativas.

⚠️ **CTO:** falta cadastrar o endereço de notificação no painel do Resend, gravar o segredo `RESEND_WEBHOOK_SECRET` no projeto da API na Vercel e publicar a expiração automática da coleção de devoluções no Firestore. Sem o segredo, nada é gravado. O formato dos eventos ainda não foi testado com o Resend real.
