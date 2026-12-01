import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const { getAppsMock, initializeAppMock, getAuthMock } = vi.hoisted(() => ({
    getAppsMock: vi.fn(),
    initializeAppMock: vi.fn(),
    getAuthMock: vi.fn(),
}));

vi.mock("firebase/app", () => ({
    getApps: () => getAppsMock(),
    initializeApp: (...args: unknown[]) => initializeAppMock(...args),
}));

vi.mock("firebase/auth", () => ({
    connectAuthEmulator: vi.fn(),
    getAuth: (...args: unknown[]) => getAuthMock(...args),
    GoogleAuthProvider: class {},
    linkWithPopup: vi.fn(),
    onAuthStateChanged: vi.fn(),
    onIdTokenChanged: vi.fn(),
    reauthenticateWithPopup: vi.fn(),
    signInWithCustomToken: vi.fn(),
    signInWithEmailAndPassword: vi.fn(),
    signInWithPopup: vi.fn(),
    signOut: vi.fn(),
}));

const MISSING_CONFIG_MESSAGE = /NEXT_PUBLIC_FIREBASE_\* environment variables/;

const REQUIRED_ENV = {
    NEXT_PUBLIC_FIREBASE_API_KEY: "api-key",
    NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN: "auth-domain",
    NEXT_PUBLIC_FIREBASE_PROJECT_ID: "project-id",
    NEXT_PUBLIC_FIREBASE_APP_ID: "app-id",
};

const OPTIONAL_ENV = {
    NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET: "bucket",
    NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID: "sender",
    NEXT_PUBLIC_FIREBASE_MEASUREMENT_ID: "measurement",
};

const EMULATOR_ENV_NAMES = [
    "FIREBASE_AUTH_EMULATOR_HOST",
    "NEXT_PUBLIC_FIREBASE_AUTH_EMULATOR_HOST",
];

const ALL_FIREBASE_ENV_NAMES = [
    ...Object.keys(REQUIRED_ENV),
    ...Object.keys(OPTIONAL_ENV),
    ...EMULATOR_ENV_NAMES,
];

function stubEnv(values: Record<string, string>) {
    for (const name of ALL_FIREBASE_ENV_NAMES) {
        vi.stubEnv(name, values[name] ?? "");
    }
}

async function loadClient() {
    vi.resetModules();
    return await import("../client");
}

beforeEach(() => {
    vi.clearAllMocks();
    getAppsMock.mockReturnValue([]);
    initializeAppMock.mockImplementation((config: unknown) => ({
        name: "created",
        options: config,
    }));
    getAuthMock.mockImplementation((app: unknown) => ({ app }));
});

afterEach(() => {
    vi.unstubAllEnvs();
});

describe("getAuthClient — configuração completa", () => {
    it("inicializa o app com a configuração lida das variáveis públicas", async () => {
        stubEnv({ ...REQUIRED_ENV, ...OPTIONAL_ENV });

        const { getAuthClient } = await loadClient();
        getAuthClient();

        expect(initializeAppMock).toHaveBeenCalledWith({
            apiKey: "api-key",
            authDomain: "auth-domain",
            projectId: "project-id",
            storageBucket: "bucket",
            messagingSenderId: "sender",
            appId: "app-id",
            measurementId: "measurement",
        });
    });

    it("considera completa a configuração sem as variáveis opcionais", async () => {
        stubEnv(REQUIRED_ENV);

        const { getAuthClient } = await loadClient();
        getAuthClient();

        expect(initializeAppMock).toHaveBeenCalledTimes(1);
        expect(initializeAppMock.mock.calls[0][0]).toMatchObject({
            apiKey: "api-key",
            storageBucket: "",
        });
    });

    it("reaproveita o app que o Firebase já tem registrado", async () => {
        stubEnv(REQUIRED_ENV);
        const existingApp = { name: "already-there" };
        getAppsMock.mockReturnValue([existingApp]);

        const { getAuthClient } = await loadClient();
        getAuthClient();

        expect(initializeAppMock).not.toHaveBeenCalled();
        expect(getAuthMock).toHaveBeenCalledWith(existingApp);
    });

    it("memoiza a instância de auth entre chamadas", async () => {
        stubEnv(REQUIRED_ENV);

        const { getAuthClient } = await loadClient();
        const first = getAuthClient();
        const second = getAuthClient();

        expect(first).toBe(second);
        expect(getAuthMock).toHaveBeenCalledTimes(1);
        expect(initializeAppMock).toHaveBeenCalledTimes(1);
    });
});

describe("getAuthClient — configuração incompleta em desenvolvimento segue o modo degradado", () => {
    it("lança o erro tipado sem inicializar o Firebase com configuração parcial", async () => {
        vi.stubEnv("NODE_ENV", "development");
        stubEnv({
            NEXT_PUBLIC_FIREBASE_API_KEY: "api-key",
            NEXT_PUBLIC_FIREBASE_PROJECT_ID: "project-id",
        });

        const { AuthClientNotConfiguredError, getAuthClient } =
            await loadClient();

        expect(() => getAuthClient()).toThrow(AuthClientNotConfiguredError);
        expect(initializeAppMock).not.toHaveBeenCalled();
    });

    it("recusa o login com o code que o dicionário traduz, sem ir à rede", async () => {
        vi.stubEnv("NODE_ENV", "development");
        stubEnv({});

        const { AuthClientNotConfiguredError, signIn } = await loadClient();

        expect(() =>
            signIn({ email: "qa@example.com", password: "irrelevant" })
        ).toThrow(AuthClientNotConfiguredError);
        const { signInWithEmailAndPassword } = await import("firebase/auth");
        expect(signInWithEmailAndPassword).not.toHaveBeenCalled();
        expect(initializeAppMock).not.toHaveBeenCalled();
    });

    it("aponta no console as variáveis obrigatórias que faltam", async () => {
        const error = vi.spyOn(console, "error").mockImplementation(() => {
            return;
        });
        vi.stubEnv("NODE_ENV", "development");
        stubEnv({
            NEXT_PUBLIC_FIREBASE_API_KEY: "api-key",
            NEXT_PUBLIC_FIREBASE_PROJECT_ID: "project-id",
        });

        const { subscribeToIdTokenState } = await loadClient();
        subscribeToIdTokenState(vi.fn());

        const message = error.mock.calls[0][0] as string;

        expect(message).toContain("NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN");
        expect(message).toContain("NEXT_PUBLIC_FIREBASE_APP_ID");
        expect(message).not.toContain("NEXT_PUBLIC_FIREBASE_API_KEY,");

        error.mockRestore();
    });

    it("continua usando o emulador quando ele está configurado", async () => {
        vi.stubEnv("NODE_ENV", "development");
        stubEnv({ NEXT_PUBLIC_FIREBASE_AUTH_EMULATOR_HOST: "127.0.0.1:9099" });

        const { getAuthClient } = await loadClient();

        expect(() => getAuthClient()).not.toThrow();
        expect(initializeAppMock).toHaveBeenCalledOnce();
        const { DEMO_PROJECT_ID } = await import("../emulator");
        expect(initializeAppMock.mock.calls[0][0]).toMatchObject({
            projectId: DEMO_PROJECT_ID,
        });
    });
});

describe("getAuthClient — configuração incompleta fora de desenvolvimento", () => {
    it("lança pedindo as variáveis NEXT_PUBLIC_FIREBASE_*", async () => {
        vi.stubEnv("NODE_ENV", "production");
        stubEnv({
            NEXT_PUBLIC_FIREBASE_API_KEY: "api-key",
            NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN: "auth-domain",
            NEXT_PUBLIC_FIREBASE_PROJECT_ID: "project-id",
        });

        const { getAuthClient } = await loadClient();

        expect(() => getAuthClient()).toThrow(MISSING_CONFIG_MESSAGE);
        expect(initializeAppMock).not.toHaveBeenCalled();
    });

    it("lança o erro tipado, com o code que o dicionário traduz", async () => {
        vi.stubEnv("NODE_ENV", "production");
        stubEnv({});

        const { AuthClientNotConfiguredError, signIn } = await loadClient();

        let thrown: unknown;
        try {
            await signIn({ email: "qa@example.com", password: "irrelevant" });
        } catch (error) {
            thrown = error;
        }

        expect(thrown).toBeInstanceOf(AuthClientNotConfiguredError);
        expect(thrown).toMatchObject({ code: "auth/client-not-configured" });
        expect(String((thrown as Error).message)).toMatch(
            MISSING_CONFIG_MESSAGE
        );
        const { signInWithEmailAndPassword } = await import("firebase/auth");
        expect(signInWithEmailAndPassword).not.toHaveBeenCalled();
        expect(initializeAppMock).not.toHaveBeenCalled();
    });

    it("não usa o app de fachada quando o ambiente é de teste", async () => {
        vi.stubEnv("NODE_ENV", "test");
        stubEnv({});

        const { getAuthClient } = await loadClient();

        expect(() => getAuthClient()).toThrow();
    });
});

describe("isAuthClientConfigured", () => {
    it.each<{
        scenario: string;
        nodeEnv: string;
        env: Record<string, string>;
        expected: boolean;
    }>([
        {
            scenario: "configuração completa em produção",
            nodeEnv: "production",
            env: REQUIRED_ENV,
            expected: true,
        },
        {
            scenario: "emulador sem as variáveis, em produção",
            nodeEnv: "production",
            env: { NEXT_PUBLIC_FIREBASE_AUTH_EMULATOR_HOST: "127.0.0.1:9099" },
            expected: true,
        },
        {
            scenario: "desenvolvimento sem as variáveis",
            nodeEnv: "development",
            env: {},
            expected: false,
        },
        {
            scenario: "emulador sem as variáveis, em desenvolvimento",
            nodeEnv: "development",
            env: { NEXT_PUBLIC_FIREBASE_AUTH_EMULATOR_HOST: "127.0.0.1:9099" },
            expected: true,
        },
        {
            scenario: "produção sem as variáveis",
            nodeEnv: "production",
            env: {},
            expected: false,
        },
        {
            scenario: "produção com configuração parcial",
            nodeEnv: "production",
            env: { NEXT_PUBLIC_FIREBASE_API_KEY: "api-key" },
            expected: false,
        },
        {
            scenario: "teste sem as variáveis",
            nodeEnv: "test",
            env: {},
            expected: false,
        },
    ])("$scenario → $expected", async ({ nodeEnv, env, expected }) => {
        vi.stubEnv("NODE_ENV", nodeEnv);
        stubEnv(env);

        const { isAuthClientConfigured, getAuthClient } = await loadClient();

        expect(isAuthClientConfigured()).toBe(expected);
        const warn = vi.spyOn(console, "warn").mockImplementation(() => {
            return;
        });
        if (expected) {
            expect(() => getAuthClient()).not.toThrow();
        } else {
            expect(() => getAuthClient()).toThrow(MISSING_CONFIG_MESSAGE);
        }
        warn.mockRestore();
    });
});

describe("subscribeToIdTokenState — sem configuração fora de desenvolvimento", () => {
    async function loadUnconfiguredClient() {
        vi.stubEnv("NODE_ENV", "production");
        stubEnv({});
        return await loadClient();
    }

    function silenceWarn() {
        return vi.spyOn(console, "warn").mockImplementation(() => {
            return;
        });
    }

    it("não lança nem toca no Firebase, e notifica null depois de uma microtarefa", async () => {
        const warn = silenceWarn();
        const { subscribeToIdTokenState } = await loadUnconfiguredClient();
        const { onIdTokenChanged } = await import("firebase/auth");
        const callback = vi.fn();

        expect(() => subscribeToIdTokenState(callback)).not.toThrow();
        expect(callback).not.toHaveBeenCalled();

        await Promise.resolve();

        expect(callback).toHaveBeenCalledTimes(1);
        expect(callback).toHaveBeenCalledWith(null);
        expect(initializeAppMock).not.toHaveBeenCalled();
        expect(getAuthMock).not.toHaveBeenCalled();
        expect(onIdTokenChanged).not.toHaveBeenCalled();
        warn.mockRestore();
    });

    it("não notifica quem cancelou a assinatura antes da microtarefa", async () => {
        const warn = silenceWarn();
        const { subscribeToIdTokenState } = await loadUnconfiguredClient();
        const callback = vi.fn();

        const unsubscribe = subscribeToIdTokenState(callback);
        unsubscribe();
        await Promise.resolve();

        expect(callback).not.toHaveBeenCalled();
        warn.mockRestore();
    });

    it("subscribeToAuthState segue o mesmo caminho", async () => {
        const warn = silenceWarn();
        const { subscribeToAuthState } = await loadUnconfiguredClient();
        const callback = vi.fn();

        expect(() => subscribeToAuthState(callback)).not.toThrow();
        await Promise.resolve();

        expect(callback).toHaveBeenCalledWith(null);
        warn.mockRestore();
    });

    it("avisa uma vez só, com os nomes das variáveis que faltam", async () => {
        const warn = silenceWarn();
        const { subscribeToIdTokenState, subscribeToAuthState } =
            await loadUnconfiguredClient();

        subscribeToIdTokenState(vi.fn());
        subscribeToIdTokenState(vi.fn());
        subscribeToAuthState(vi.fn());

        expect(warn).toHaveBeenCalledTimes(1);
        const message = warn.mock.calls[0][0] as string;
        for (const envName of Object.keys(REQUIRED_ENV)) {
            expect(message).toContain(envName);
        }
        warn.mockRestore();
    });

    it("com só parte das variáveis obrigatórias, registra um erro com as que faltam e não avisa", async () => {
        const warn = silenceWarn();
        const error = vi.spyOn(console, "error").mockImplementation(() => {
            return;
        });
        vi.stubEnv("NODE_ENV", "production");
        stubEnv({ NEXT_PUBLIC_FIREBASE_API_KEY: "api-key" });
        const { subscribeToIdTokenState, subscribeToAuthState } =
            await loadClient();
        const callback = vi.fn();

        expect(() => subscribeToIdTokenState(callback)).not.toThrow();
        subscribeToIdTokenState(vi.fn());
        subscribeToAuthState(vi.fn());
        await Promise.resolve();

        expect(callback).toHaveBeenCalledWith(null);
        expect(initializeAppMock).not.toHaveBeenCalled();
        expect(warn).not.toHaveBeenCalled();
        expect(error).toHaveBeenCalledTimes(1);
        const message = error.mock.calls[0][0] as string;
        expect(message).toContain("NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN");
        expect(message).toContain("NEXT_PUBLIC_FIREBASE_PROJECT_ID");
        expect(message).toContain("NEXT_PUBLIC_FIREBASE_APP_ID");
        expect(message).not.toContain("NEXT_PUBLIC_FIREBASE_API_KEY");
        warn.mockRestore();
        error.mockRestore();
    });
});
