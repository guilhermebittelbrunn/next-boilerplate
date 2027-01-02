---

### Observação

Quando o navegador de um visitante barrava algo pela política de segurança, nada ficava registrado. A landing só observava e não bloqueava; o painel bloqueava sem deixar rastro. Sem registro, não dava para saber se a regra quebrava uma tela legítima antes de ligar o bloqueio.

Agora cada bloqueio ou aviso vira uma linha no log, com o domínio barrado e a página, sem endereço completo nem dado da pessoa. Exemplo: um script de um domínio fora da lista tentando rodar na edição de cadastro aparece com esse domínio e essa tela. Avisos de extensões do navegador são descartados, e uma enxurrada tem teto de linhas. A landing passa a bloquear quando `CSP_ENFORCEMENT_ENABLED` vale `true`.

⚠️ **CTO:** na Vercel, no projeto da landing, defina `CSP_ENFORCEMENT_ENABLED` como `true` só depois de revisar o log. Não libere `'unsafe-eval'` para calar o aviso de `eval` do validador de formulários. Falta também medir o limite por IP com a chave do Arcjet em produção.
