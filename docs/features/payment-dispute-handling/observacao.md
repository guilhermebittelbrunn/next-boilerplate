---

### Observação

Quando um cliente contestava a cobrança no cartão, a Stripe debitava o valor e a tarifa, mas o sistema não reagia: a compra seguia "Paga", o acesso continuava liberado e o admin só ficava sabendo pelo e-mail ou pelo painel da Stripe, às vezes perto do prazo de resposta.

Agora a compra vai para "Em contestação" e mantém o acesso enquanto a disputa está aberta. Se o banco der a causa ao cliente, como numa compra de pacote de 100 créditos, a compra vira "Estornada", o acesso sai e os créditos são descontados. Se a empresa ganhar, volta a "Paga". Cada admin recebe um aviso no sino com o valor, o prazo e um link para o pagamento na Stripe.

⚠️ **Quem configura a Stripe:** no painel da Stripe, marcar `charge.dispute.created`, `charge.dispute.updated` e `charge.dispute.closed` no endpoint de notificações já existente. Na Vercel, publicar o app antes da API (ou as duas juntas).
