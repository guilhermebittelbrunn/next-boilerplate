import { generateKeyPairSync } from "node:crypto";

export const { privateKey: PEM } = generateKeyPairSync("rsa", {
    modulusLength: 2048,
    privateKeyEncoding: { type: "pkcs8", format: "pem" },
    publicKeyEncoding: { type: "spki", format: "pem" },
});

export const ESCAPED_PEM = PEM.replaceAll("\n", "\\n");

// Fake prefixes are joined at run time so the secret scanner does not flag them.
const fake = (...parts) => parts.join("_");

export const SPLIT = {
    FIREBASE_ADMIN_PROJECT_ID: "loja-prod",
    FIREBASE_ADMIN_CLIENT_EMAIL: "admin@loja-prod.example.com",
    FIREBASE_ADMIN_PRIVATE_KEY: ESCAPED_PEM,
    FIREBASE_WEB_API_KEY: fake("web", "server", "value"),
    NEXT_PUBLIC_FIREBASE_API_KEY: "browser-value",
    NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN: "loja-prod.example.com",
    NEXT_PUBLIC_FIREBASE_PROJECT_ID: "loja-prod",
    NEXT_PUBLIC_FIREBASE_APP_ID: "app-id-value",
    NEXT_PUBLIC_API_URL: "https://api.example.com",
    NEXT_PUBLIC_APP_URL: "https://app.example.com",
    NEXT_PUBLIC_WEB_URL: "https://example.com",
    CORS_ORIGIN: "https://example.com,https://app.example.com",
    SESSION_COOKIE_DOMAIN: "example.com",
    RESEND_TOKEN: fake("re", "token", "value"),
    RESEND_FROM: "hi@example.com",
    STRIPE_SECRET_KEY: fake("sk", "test", "value"),
    STRIPE_WEBHOOK_SECRET: fake("whsec", "value"),
};

export const SINGLE = {
    ...SPLIT,
    NEXT_PUBLIC_APP_LAYOUT: "single",
    NEXT_PUBLIC_APP_URL: "https://example.com",
    CORS_ORIGIN: "https://example.com",
    SESSION_COOKIE_DOMAIN: "",
    APP_ZONE_URL: "https://loja-app.vercel.app",
};

export const envText = (values) =>
    Object.entries(values)
        .map(([name, value]) => `${name}="${value}"`)
        .join("\n");
