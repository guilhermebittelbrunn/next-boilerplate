import { HTTP_STATUS } from "@repo/shared/utils/helpers/httpStatus";
import { afterAll, beforeEach, describe, expect, it, vi } from "vitest";

const { envMock, getIdTokenSessionMock, getMergedUserByUidMock } = vi.hoisted(
    () => ({
        envMock: {
            GITHUB_SIGN_IN_ENABLED: undefined as string | undefined,
            MICROSOFT_SIGN_IN_ENABLED: undefined as string | undefined,
        },
        getIdTokenSessionMock: vi.fn(),
        getMergedUserByUidMock: vi.fn(),
    })
);

const { scheduleWelcomeEmailMock, afterTasks } = vi.hoisted(() => ({
    scheduleWelcomeEmailMock: vi.fn(),
    afterTasks: [] as Array<() => unknown>,
}));

vi.mock("next/server", () => ({
    after: (task: () => unknown) => {
        afterTasks.push(task);
    },
}));

vi.mock("@/(shared)/lib/schedule-welcome-email", () => ({
    scheduleWelcomeEmail: (...args: unknown[]) =>
        scheduleWelcomeEmailMock(...args),
}));

vi.mock("@/env", () => ({ env: envMock }));

vi.mock("@repo/auth/server", () => ({
    getIdTokenSession: (...args: unknown[]) => getIdTokenSessionMock(...args),
}));

vi.mock("@/(shared)/lib/user-merge", () => ({
    getMergedUserByUid: (...args: unknown[]) => getMergedUserByUidMock(...args),
}));

const { discardRefusedSignupMock } = vi.hoisted(() => ({
    discardRefusedSignupMock: vi.fn(),
}));

vi.mock("@/(shared)/lib/refused-signup", () => ({
    discardRefusedSignup: (...args: unknown[]) =>
        discardRefusedSignupMock(...args),
}));

const { SignupRefusedError } = await import(
    "@/(shared)/lib/signup-refused-error"
);

const { GET, POST } = await import(
    "@/app/(routes)/auth/sign-in/provider/route"
);

const ID_TOKEN = "firebase-id-token";
const ID_TOKEN_MAX = 4096;
const UID = "uid-social-1";
const NOW_SECONDS = 1_800_000_000;
const MILLISECONDS_IN_A_SECOND = 1000;
const RECENT_SIGN_IN_MAX_AGE_SECONDS = 300;

const USER = {
    uid: UID,
    email: "qa-social-sign-in-route@example.com",
    id: "profile-1",
    reference_id: UID,
    type: "common",
    createdAt: "2024-03-01T10:00:00.000Z",
    stripeCustomerId: "cus_internal",
    customClaims: { role: "admin" },
    tokensValidAfterTime: "Mon, 01 Jan 2024 00:00:00 GMT",
    providerData: [{ providerId: "github.com" }],
    preferences: { theme: "dark", locale: "pt-br" },
    onboarding: { step: "profile", completedAt: null },
    someFieldAddedLater: "private",
};
const SESSION_USER = {
    uid: UID,
    type: "common",
    email: USER.email,
    preferences: { theme: "dark", locale: "pt-br" },
    onboarding: { step: "profile", completedAt: null },
    emailVerificationRequired: false,
};

function tokenSession(
    signInProvider: string | undefined,
    authTime: unknown = NOW_SECONDS - 10
) {
    return {
        user: { uid: UID },
        decoded: {
            uid: UID,
            auth_time: authTime,
            firebase:
                signInProvider === undefined
                    ? {}
                    : { sign_in_provider: signInProvider },
        },
    };
}

function request(body?: string): Request {
    return new Request("http://localhost:3002/auth/sign-in/provider", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body,
    });
}

const signInRequest = () => request(JSON.stringify({ idToken: ID_TOKEN }));

async function answerOf(response: Response) {
    return { status: response.status, body: await response.json() };
}

const refusal = (status: number, code: string) => ({
    status,
    body: { error: { code } },
});

beforeEach(() => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(NOW_SECONDS * MILLISECONDS_IN_A_SECOND);
    envMock.GITHUB_SIGN_IN_ENABLED = undefined;
    envMock.MICROSOFT_SIGN_IN_ENABLED = undefined;
    getIdTokenSessionMock.mockReset();
    getMergedUserByUidMock.mockReset();
    getIdTokenSessionMock.mockResolvedValue(tokenSession("google.com"));
    getMergedUserByUidMock.mockResolvedValue(USER);
});

afterAll(() => {
    vi.useRealTimers();
});

describe("POST /auth/sign-in/provider — corpo", () => {
    it.each([
        ["sem corpo", request()],
        ["com JSON inválido", request("{idToken:")],
        ["com objeto vazio", request(JSON.stringify({}))],
        ["com idToken vazio", request(JSON.stringify({ idToken: "" }))],
        ["com idToken numérico", request(JSON.stringify({ idToken: 123 }))],
        [
            "com idToken acima de 4096 caracteres",
            request(JSON.stringify({ idToken: "x".repeat(ID_TOKEN_MAX + 1) })),
        ],
    ])(
        "responde 400 VALIDATION_FAILED %s, sem verificar token",
        async (_case, incoming) => {
            expect(await answerOf(await POST(incoming))).toEqual(
                refusal(HTTP_STATUS.BAD_REQUEST, "VALIDATION_FAILED")
            );
            expect(getIdTokenSessionMock).not.toHaveBeenCalled();
        }
    );

    it("ignora um providerId declarado no corpo: vale o do token", async () => {
        getIdTokenSessionMock.mockResolvedValue(tokenSession("github.com"));

        const response = await POST(
            request(
                JSON.stringify({ idToken: ID_TOKEN, providerId: "google.com" })
            )
        );

        expect(await answerOf(response)).toEqual(
            refusal(HTTP_STATUS.NOT_FOUND, "AUTH_SIGN_IN_PROVIDER_DISABLED")
        );
    });
});

describe("POST /auth/sign-in/provider — token", () => {
    it("verifica o token pelo getIdTokenSession, que recusa conta desativada e sessão revogada", async () => {
        await POST(signInRequest());

        expect(getIdTokenSessionMock).toHaveBeenCalledWith(ID_TOKEN);
    });

    it("responde 400 AUTH_INVALID_TOKEN quando o token não passa (inválido, expirado, desativado ou revogado)", async () => {
        getIdTokenSessionMock.mockResolvedValue(null);

        expect(await answerOf(await POST(signInRequest()))).toEqual(
            refusal(HTTP_STATUS.BAD_REQUEST, "AUTH_INVALID_TOKEN")
        );
        expect(getMergedUserByUidMock).not.toHaveBeenCalled();
    });

    it.each([
        ["password"],
        ["custom"],
        ["emailLink"],
        ["anonymous"],
        ["phone"],
        ["apple.com"],
    ])(
        "responde 400 AUTH_INVALID_TOKEN para sign_in_provider %s",
        async (signInProvider) => {
            envMock.GITHUB_SIGN_IN_ENABLED = "true";
            envMock.MICROSOFT_SIGN_IN_ENABLED = "true";
            getIdTokenSessionMock.mockResolvedValue(
                tokenSession(signInProvider)
            );

            expect(await answerOf(await POST(signInRequest()))).toEqual(
                refusal(HTTP_STATUS.BAD_REQUEST, "AUTH_INVALID_TOKEN")
            );
            expect(getMergedUserByUidMock).not.toHaveBeenCalled();
        }
    );

    it("responde 400 AUTH_INVALID_TOKEN sem sign_in_provider", async () => {
        getIdTokenSessionMock.mockResolvedValue(tokenSession(undefined));

        expect(await answerOf(await POST(signInRequest()))).toEqual(
            refusal(HTTP_STATUS.BAD_REQUEST, "AUTH_INVALID_TOKEN")
        );
    });

    it("responde 400 AUTH_INVALID_TOKEN para login de 301 segundos atrás", async () => {
        getIdTokenSessionMock.mockResolvedValue(
            tokenSession(
                "google.com",
                NOW_SECONDS - (RECENT_SIGN_IN_MAX_AGE_SECONDS + 1)
            )
        );

        expect(await answerOf(await POST(signInRequest()))).toEqual(
            refusal(HTTP_STATUS.BAD_REQUEST, "AUTH_INVALID_TOKEN")
        );
        expect(getMergedUserByUidMock).not.toHaveBeenCalled();
    });

    it("aceita login exatamente no limite de 300 segundos", async () => {
        getIdTokenSessionMock.mockResolvedValue(
            tokenSession(
                "google.com",
                NOW_SECONDS - RECENT_SIGN_IN_MAX_AGE_SECONDS
            )
        );

        expect((await POST(signInRequest())).status).toBe(HTTP_STATUS.OK);
    });

    it.each([
        ["no futuro", NOW_SECONDS + 60],
        ["nulo", null],
        ["em texto", String(NOW_SECONDS)],
    ])(
        "responde 400 AUTH_INVALID_TOKEN com auth_time %s",
        async (_case, authTime) => {
            getIdTokenSessionMock.mockResolvedValue(
                tokenSession("google.com", authTime)
            );

            expect(await answerOf(await POST(signInRequest()))).toEqual(
                refusal(HTTP_STATUS.BAD_REQUEST, "AUTH_INVALID_TOKEN")
            );
        }
    );

    it("responde 400 AUTH_INVALID_TOKEN sem auth_time", async () => {
        const session = tokenSession("google.com");
        Reflect.deleteProperty(session.decoded, "auth_time");
        getIdTokenSessionMock.mockResolvedValue(session);

        expect(await answerOf(await POST(signInRequest()))).toEqual(
            refusal(HTTP_STATUS.BAD_REQUEST, "AUTH_INVALID_TOKEN")
        );
    });
});

describe("POST /auth/sign-in/provider — provedor ligado", () => {
    it.each([
        ["github.com", "GITHUB_SIGN_IN_ENABLED", undefined],
        ["github.com", "GITHUB_SIGN_IN_ENABLED", ""],
        ["github.com", "GITHUB_SIGN_IN_ENABLED", "false"],
        ["github.com", "GITHUB_SIGN_IN_ENABLED", "1"],
        ["microsoft.com", "MICROSOFT_SIGN_IN_ENABLED", undefined],
        ["microsoft.com", "MICROSOFT_SIGN_IN_ENABLED", ""],
    ] as const)(
        "responde 404 AUTH_SIGN_IN_PROVIDER_DISABLED para %s com %s=%j",
        async (providerId, envName, value) => {
            envMock[envName] = value;
            getIdTokenSessionMock.mockResolvedValue(tokenSession(providerId));

            expect(await answerOf(await POST(signInRequest()))).toEqual(
                refusal(HTTP_STATUS.NOT_FOUND, "AUTH_SIGN_IN_PROVIDER_DISABLED")
            );
            expect(getMergedUserByUidMock).not.toHaveBeenCalled();
        }
    );

    it("não deixa o GitHub ligado abrir a porta para a Microsoft desligada", async () => {
        envMock.GITHUB_SIGN_IN_ENABLED = "true";
        getIdTokenSessionMock.mockResolvedValue(tokenSession("microsoft.com"));

        expect(await answerOf(await POST(signInRequest()))).toEqual(
            refusal(HTTP_STATUS.NOT_FOUND, "AUTH_SIGN_IN_PROVIDER_DISABLED")
        );
    });

    it.each([
        ["github.com", "GITHUB_SIGN_IN_ENABLED", "true"],
        ["github.com", "GITHUB_SIGN_IN_ENABLED", " TRUE "],
        ["microsoft.com", "MICROSOFT_SIGN_IN_ENABLED", "true"],
    ] as const)("aceita %s com %s=%j", async (providerId, envName, value) => {
        envMock[envName] = value;
        getIdTokenSessionMock.mockResolvedValue(tokenSession(providerId));

        const response = await POST(signInRequest());

        expect(response.status).toBe(HTTP_STATUS.OK);
        expect(getMergedUserByUidMock).toHaveBeenCalledWith(UID, {
            locale: undefined,
        });
    });

    it("aceita o Google sem nenhuma variável", async () => {
        expect((await POST(signInRequest())).status).toBe(HTTP_STATUS.OK);
    });
});

describe("POST /auth/sign-in/provider — usuário", () => {
    it("responde 404 USERS_NOT_FOUND quando o único perfil está arquivado", async () => {
        getMergedUserByUidMock.mockResolvedValue(null);

        expect(await answerOf(await POST(signInRequest()))).toEqual(
            refusal(HTTP_STATUS.NOT_FOUND, "USERS_NOT_FOUND")
        );
    });

    it("responde { user } na allowlist, sem token nem sessão", async () => {
        const response = await POST(signInRequest());
        const raw = await response.text();

        expect(response.status).toBe(HTTP_STATUS.OK);
        expect(JSON.parse(raw)).toEqual({ user: SESSION_USER });
        expect(raw).not.toContain(ID_TOKEN);
    });
});

describe("GET /auth/sign-in/provider", () => {
    async function providers() {
        const { status, body } = await answerOf(GET());
        return { status, providers: body.data.providers };
    }

    it("lista só o Google sem variáveis", async () => {
        expect(await providers()).toEqual({
            status: HTTP_STATUS.OK,
            providers: ["google.com"],
        });
    });

    it("lista só o Google com as variáveis vazias", async () => {
        envMock.GITHUB_SIGN_IN_ENABLED = "";
        envMock.MICROSOFT_SIGN_IN_ENABLED = "";

        expect(await providers()).toEqual({
            status: HTTP_STATUS.OK,
            providers: ["google.com"],
        });
    });

    it("lista os três, na ordem, com as duas ligadas", async () => {
        envMock.GITHUB_SIGN_IN_ENABLED = "true";
        envMock.MICROSOFT_SIGN_IN_ENABLED = " TRUE ";

        expect(await providers()).toEqual({
            status: HTTP_STATUS.OK,
            providers: ["google.com", "github.com", "microsoft.com"],
        });
    });

    it("lista Google e Microsoft com só a Microsoft ligada", async () => {
        envMock.MICROSOFT_SIGN_IN_ENABLED = "true";

        expect(await providers()).toEqual({
            status: HTTP_STATUS.OK,
            providers: ["google.com", "microsoft.com"],
        });
    });
});

describe("POST /auth/sign-in/provider — boas-vindas", () => {
    beforeEach(() => {
        afterTasks.length = 0;
        scheduleWelcomeEmailMock.mockReset();
    });

    it("agenda o boas-vindas no primeiro login de uma conta nova, sem mudar a resposta", async () => {
        getMergedUserByUidMock.mockResolvedValue({
            ...USER,
            lifecycleEmails: { welcome: "pending" },
        });

        const response = await POST(signInRequest());
        expect(response.status).toBe(HTTP_STATUS.OK);

        await Promise.all(afterTasks.map((task) => task()));
        expect(scheduleWelcomeEmailMock).toHaveBeenCalledWith(
            expect.objectContaining({ uid: UID })
        );
    });

    it.each([
        ["já enviado", { welcome: "sent" }],
        ["sem marcador (conta do admin ou perfil antigo)", undefined],
    ])("não agenda nada quando o boas-vindas está %s", async (_case, state) => {
        getMergedUserByUidMock.mockResolvedValue({
            ...USER,
            lifecycleEmails: state,
        });

        await POST(signInRequest());

        expect(afterTasks).toHaveLength(0);
    });
});

describe("POST /auth/sign-in/provider — idioma do cadastro", () => {
    it("passa o idioma da tela para o perfil criado no primeiro login", async () => {
        await POST(
            request(JSON.stringify({ idToken: ID_TOKEN, locale: "es" }))
        );

        expect(getMergedUserByUidMock).toHaveBeenCalledWith(UID, {
            locale: "es",
        });
    });

    it("recusa um idioma fora da lista", async () => {
        const response = await POST(
            request(JSON.stringify({ idToken: ID_TOKEN, locale: "fr" }))
        );

        expect(response.status).toBe(HTTP_STATUS.BAD_REQUEST);
        expect(getMergedUserByUidMock).not.toHaveBeenCalled();
    });
});

describe("POST /auth/sign-in/provider with sign-up restricted", () => {
    it("answers 403 with the reason and hands the session to the clean-up", async () => {
        const session = tokenSession("google.com");
        getIdTokenSessionMock.mockResolvedValue(session);
        getMergedUserByUidMock.mockRejectedValue(
            new SignupRefusedError("AUTH_SIGN_UP_INVITE_REQUIRED")
        );

        const response = await POST(
            new Request("http://localhost:3002/auth/sign-in/provider", {
                method: "POST",
                body: JSON.stringify({ idToken: ID_TOKEN }),
            })
        );

        expect(response.status).toBe(HTTP_STATUS.FORBIDDEN);
        await expect(response.json()).resolves.toEqual({
            error: { code: "AUTH_SIGN_UP_INVITE_REQUIRED" },
        });
        expect(discardRefusedSignupMock).toHaveBeenCalledWith(session);
    });
});
