---
topic: admin-mfa-and-signup-abuse
question: Um boilerplate deve exigir segundo fator de quem tem papel de administrador, e deve proteger o cadastro com desafio anti-bot? Que normas e provedores sustentam isso, e quanto custa?
lens: confianca
panel: [owasp-asvs-5.0.0, owasp-mfa-cheat-sheet, clerk, supabase-auth, better-auth, makerkit, arcjet, cloudflare-turnstile]
collected: 2026-11-29
revalidate_after: 2027-11-29
confidence: média
---

# Segundo fator obrigatório para admin e desafio anti-bot no cadastro

## Resposta curta

Exigir segundo fator do admin é recomendação direta da OWASP ("Require MFA for administrative or other high privileged
users"). A ASVS 5.0.0 vai além e pede MFA para qualquer acesso no nível 2 (6.3.3), mas não tem um requisito
específico para conta administrativa. O core já tem TOTP opcional; falta a política por papel.

Desafio anti-bot no cadastro aparece em 4 de 4 provedores e kits de autenticação lidos (Clerk, Supabase Auth, Better
Auth e Makerkit), quase sempre com Cloudflare Turnstile, que é grátis e sem limite de verificações. É boa prática, não
obrigação.

## Prevalência

### Desafio anti-bot no cadastro

| referência | entrega? | fluxos protegidos | provedor | fonte |
|------------|----------|-------------------|----------|-------|
| Clerk | sim ("Challenge suspicious sign-ups") | só cadastro; login nunca é desafiado | Turnstile | página de bot protection |
| Supabase Auth | sim, opcional | cadastro, login e pedido de troca de senha | hCaptcha ou Turnstile | página de CAPTCHA |
| Better Auth | sim, plugin | `/sign-up/email`, `/sign-in/email`, `/request-password-reset` por padrão | reCAPTCHA, Turnstile, hCaptcha, CaptchaFox, Vercel BotID | página do plugin |
| Makerkit | sim, desligado sem as chaves | cadastro, login e troca de senha (varia entre os kits) | Turnstile | páginas "Captcha Plugin" e "Bot Protection with Turnstile" |

4 de 4. O Arcjet, que o core já usa, oferece "signup form protection" combinando limite de taxa, detecção de bot e
validação de e-mail; se essa validação rejeita e-mail descartável, a página lida não diz: **não confirmado**.

### Segundo fator obrigatório por papel

Nenhum starter do painel foi conferido neste ponto: **não verificado**. A recomendação vem da OWASP, não de prevalência.

## O que o mercado trata como o mínimo

- Desafio invisível na maior parte dos casos, que só vira interação para tráfego suspeito.
- Verificação do token no servidor, não só no navegador.
- Desligado sem as chaves; com uma só das duas chaves, o Makerkit documenta que toda requisição responde 500, o que é
  armadilha, não comportamento a copiar.
- Admin sem segundo fator não entra na área administrativa até cadastrar um.

## O que é opcional ou avançado

- Desafio também no login e na troca de senha (Supabase, Better Auth).
- Bloqueio de e-mail descartável por lista.
- Chave física ou passkey para admin (ASVS nível 3).

## Obrigações e requisitos externos

- OWASP Multifactor Authentication Cheat Sheet: "Require MFA for administrative or other high privileged users", e
  cita elevar a sessão para administrativa como ação sensível.
- OWASP ASVS 5.0.0, V6.3: "L2 applications must force the use of multi-factor authentication (MFA)"; 6.3.3 (nível 2)
  pede MFA ou combinação de fatores para acessar a aplicação. V6.3 não tem item específico para admin.
- Cloudflare Turnstile, plano Free: até 20 widgets por conta, verificações ilimitadas, 10 hostnames por widget.

## Armadilhas conhecidas

- Exigir segundo fator do admin sem caminho de cadastro dentro do próprio bloqueio tranca o admin fora.
- O admin de desenvolvimento e o E2E precisam de saída: o Clerk pula o desafio com "Testing Token".
- Desafio no cadastro precisa de CSP liberando o domínio do provedor; a CSP da app hoje é bloqueante.
- O cadastro do core passa por rota da API; o token do desafio tem de chegar até ela e ser verificado antes de criar a
  conta no Firebase.

## Custo herdado por todo fork

Segundo fator obrigatório para admin: zero, usa o TOTP que já existe. Desafio anti-bot: duas variáveis opcionais e uma
conta grátis na Cloudflare; sem as variáveis, nada muda.

## Fontes

- <https://cheatsheetseries.owasp.org/cheatsheets/Multifactor_Authentication_Cheat_Sheet.html>: MFA para admin (lido
  em 2026-11-29)
- <https://raw.githubusercontent.com/OWASP/ASVS/v5.0.0/5.0/en/0x15-V6-Authentication.md>: V6.3 e 6.3.3
- <https://clerk.com/docs/guides/secure/bot-protection>: desafio no cadastro com Turnstile
- <https://supabase.com/docs/guides/auth/auth-captcha>: CAPTCHA no cadastro, login e troca de senha
- <https://www.better-auth.com/docs/plugins/captcha>: provedores e rotas protegidas
- <https://makerkit.dev/docs/nextjs-prisma/better-auth/captcha-plugin> e
  <https://makerkit.dev/docs/void-cloudflare/authentication/captcha>: Turnstile nos formulários
- <https://docs.arcjet.com/signup-protection/quick-start>: proteção de formulário de cadastro do Arcjet
- <https://developers.cloudflare.com/turnstile/plans/>: plano Free
