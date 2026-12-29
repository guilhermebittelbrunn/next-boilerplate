/**
 * Read-only calls with the credentials of the files. Nothing a provider answers
 * and no `error.message` is ever repeated: both can echo the key that was sent.
 */
import { createSign } from "node:crypto";
import { isEmulated } from "./codebase.mjs";

const TIMEOUT_MS = 10_000;
const TOKEN_SECONDS = 300;
const MS_PER_SECOND = 1000;
const OK = 200;
const BAD_REQUEST = 400;
const UNAUTHORIZED = 401;
const FORBIDDEN = 403;
const NOT_FOUND = 404;

const TOKEN_URL = "https://oauth2.googleapis.com/token";
const DATASTORE_SCOPE = "https://www.googleapis.com/auth/datastore";
const JWT_GRANT = "urn:ietf:params:oauth:grant-type:jwt-bearer";

const result = (service, level, text) => ({ service, level, text });

const call = (url, init) =>
    fetch(url, { ...init, signal: AbortSignal.timeout(TIMEOUT_MS) });

/** `null` when the values can be used; otherwise the reason to skip. */
const skipReason = (app, env, names, issues) => {
    if (names.some((name) => !env[name])) {
        return "credencial vazia";
    }
    const rejected = issues.some(
        (issue) =>
            issue.level === "erro" &&
            issue.app === app &&
            names.includes(issue.name)
    );
    return rejected ? "credencial com erro acima" : null;
};

const reportingFailures = async (service, check) => {
    try {
        return await check();
    } catch (error) {
        return [
            result(
                service,
                "erro",
                error?.name === "TimeoutError"
                    ? "sem resposta em 10 segundos"
                    : "não foi possível conectar"
            ),
        ];
    }
};

const base64url = (value) =>
    Buffer.from(JSON.stringify(value)).toString("base64url");

/** `null` when the private key cannot sign. */
const signedAssertion = (email, privateKey) => {
    const issuedAt = Math.floor(Date.now() / MS_PER_SECOND);
    const unsigned = `${base64url({ alg: "RS256", typ: "JWT" })}.${base64url({
        iss: email,
        aud: TOKEN_URL,
        scope: DATASTORE_SCOPE,
        iat: issuedAt,
        exp: issuedAt + TOKEN_SECONDS,
    })}`;
    try {
        const signature = createSign("RSA-SHA256")
            .update(unsigned)
            .sign(privateKey.replace(/\\n/g, "\n"), "base64url");
        return `${unsigned}.${signature}`;
    } catch {
        return null;
    }
};

const firestore = async (projectId, token) => {
    const service = "Firestore (api)";
    const response = await call(
        `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(projectId)}/databases/(default)/documents/health?pageSize=1&mask.fieldPaths=__name__`,
        { headers: { authorization: `Bearer ${token}` } }
    );
    if (response.status === OK) {
        return result(service, "ok", "banco acessível");
    }
    return result(
        service,
        "erro",
        response.status === NOT_FOUND
            ? "projeto ou banco não encontrado"
            : `leitura recusada (status ${response.status})`
    );
};

const firebase = (app, env, issues) => {
    const service = `Firebase (${app})`;
    const names = [
        "FIREBASE_ADMIN_PROJECT_ID",
        "FIREBASE_ADMIN_CLIENT_EMAIL",
        "FIREBASE_ADMIN_PRIVATE_KEY",
    ];
    const skip = isEmulated(env)
        ? "emulador ligado"
        : skipReason(app, env, names, issues);
    if (skip) {
        return [result(service, "pulado", skip)];
    }
    return reportingFailures(service, async () => {
        const assertion = signedAssertion(
            env.FIREBASE_ADMIN_CLIENT_EMAIL,
            env.FIREBASE_ADMIN_PRIVATE_KEY
        );
        if (!assertion) {
            return [
                result(service, "erro", "a chave privada não é um PEM válido"),
            ];
        }
        const response = await call(TOKEN_URL, {
            method: "POST",
            body: new URLSearchParams({ grant_type: JWT_GRANT, assertion }),
        });
        if (response.status !== OK) {
            return [
                result(
                    service,
                    "erro",
                    `conta de serviço recusada (status ${response.status})`
                ),
            ];
        }
        const accepted = [result(service, "ok", "conta de serviço aceita")];
        if (app !== "api") {
            return accepted;
        }
        const { access_token: token } = await response.json();
        return [
            ...accepted,
            ...(await reportingFailures("Firestore (api)", async () => [
                await firestore(env.FIREBASE_ADMIN_PROJECT_ID, token),
            ])),
        ];
    });
};

const stripe = (env, issues) => {
    const service = "Stripe";
    const skip = skipReason("api", env, ["STRIPE_SECRET_KEY"], issues);
    if (skip) {
        return [result(service, "pulado", skip)];
    }
    return reportingFailures(service, async () => {
        const key = env.STRIPE_SECRET_KEY;
        const { status } = await call(
            "https://api.stripe.com/v1/prices?limit=1",
            { headers: { authorization: `Bearer ${key}` } }
        );
        if (status === OK) {
            const mode = key.includes("_live_") ? "produção" : "teste";
            return [result(service, "ok", `chave de ${mode} aceita`)];
        }
        if (status === FORBIDDEN) {
            return [
                result(
                    service,
                    "aviso",
                    "chave sem permissão para ler preços (status 403)"
                ),
            ];
        }
        return [
            result(
                service,
                "erro",
                status === UNAUTHORIZED
                    ? "chave recusada"
                    : `falha na consulta (status ${status})`
            ),
        ];
    });
};

const resendOutcome = (status, name) => {
    if (status === OK) {
        return ["ok", "chave aceita"];
    }
    if (name === "restricted_api_key") {
        return ["ok", "chave válida, restrita a envio"];
    }
    if (status === BAD_REQUEST || name === "invalid_api_key") {
        return ["erro", "chave recusada"];
    }
    if (status === UNAUTHORIZED || status === FORBIDDEN) {
        return [
            "aviso",
            `consulta recusada (status ${status}); a chave pode ser só de envio`,
        ];
    }
    return ["erro", `falha na consulta (status ${status})`];
};

const resend = (env, issues) => {
    const service = "Resend";
    const skip = skipReason("api", env, ["RESEND_TOKEN"], issues);
    if (skip) {
        return [result(service, "pulado", skip)];
    }
    return reportingFailures(service, async () => {
        const response = await call("https://api.resend.com/domains", {
            headers: { authorization: `Bearer ${env.RESEND_TOKEN}` },
        });
        const body = await response.json().catch(() => ({}));
        return [result(service, ...resendOutcome(response.status, body?.name))];
    });
};

export const runConnections = async (envs, issues) => {
    const api = envs.api ?? {};
    const checks = await Promise.all([
        ...["api", "app", "web"].map((app) =>
            firebase(app, envs[app] ?? {}, issues)
        ),
        stripe(api, issues),
        resend(api, issues),
    ]);
    return checks.flat();
};
