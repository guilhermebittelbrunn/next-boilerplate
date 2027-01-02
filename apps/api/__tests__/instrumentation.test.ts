import {
    afterEach,
    beforeEach,
    describe,
    expect,
    it,
    type MockInstance,
    vi,
} from "vitest";

const { getFirestoreAdminMock } = vi.hoisted(() => ({
    getFirestoreAdminMock: vi.fn(),
}));

vi.mock("@repo/auth/server", () => ({
    getFirestoreAdmin: getFirestoreAdminMock,
}));

const { onRequestError, register } = await import("@/instrumentation");

const MISSING_CREDENTIALS_MESSAGE =
    /Firebase Admin credentials are not configured/;

const REFUSAL = /STRIPE_SECRET_KEY is a live key/;

const originalRuntime = process.env.NEXT_RUNTIME;

beforeEach(() => {
    getFirestoreAdminMock.mockReset();
    getFirestoreAdminMock.mockReturnValue({});
});

afterEach(() => {
    if (originalRuntime === undefined) {
        Reflect.deleteProperty(process.env, "NEXT_RUNTIME");
        return;
    }
    process.env.NEXT_RUNTIME = originalRuntime;
});

describe("instrumentation register", () => {
    it("resolves the Firestore instance when the server boots", async () => {
        process.env.NEXT_RUNTIME = "nodejs";

        await register();

        expect(getFirestoreAdminMock).toHaveBeenCalledTimes(1);
    });

    it("crashes the boot when the service account is not configured", async () => {
        process.env.NEXT_RUNTIME = "nodejs";
        getFirestoreAdminMock.mockImplementation(() => {
            throw new Error(
                "Firebase Admin credentials are not configured. Please set FIREBASE_ADMIN_* environment variables."
            );
        });

        await expect(register()).rejects.toThrow(MISSING_CREDENTIALS_MESSAGE);
    });

    it("ends the process in production when the service account is not configured", async () => {
        process.env.NEXT_RUNTIME = "nodejs";
        vi.stubEnv("NODE_ENV", "production");
        vi.stubEnv("CORS_ORIGIN", "https://app.example.com");
        const exit = vi.spyOn(process, "exit").mockImplementation((() => {
            // keep the test runner alive; the call itself is what is asserted
        }) as never);
        const error = vi.spyOn(console, "error").mockImplementation(() => {
            // asserted below, kept out of the test output
        });
        vi.spyOn(console, "warn").mockImplementation(() => {
            // the rate limiter notice is not under test here
        });
        getFirestoreAdminMock.mockImplementation(() => {
            throw new Error(
                "Firebase Admin credentials are not configured. Please set FIREBASE_ADMIN_* environment variables."
            );
        });

        await register();

        expect(error).toHaveBeenCalledWith(
            "[boot] Firebase Admin credentials are not configured. Please set FIREBASE_ADMIN_* environment variables."
        );
        expect(exit).toHaveBeenCalledWith(1);

        vi.unstubAllEnvs();
        exit.mockRestore();
        error.mockRestore();
    });

    describe("half-configured Stripe", () => {
        let warn: MockInstance<typeof console.warn>;

        beforeEach(() => {
            process.env.NEXT_RUNTIME = "nodejs";
            vi.stubEnv("ARCJET_KEY", "ajkey_qa");
            warn = vi.spyOn(console, "warn").mockImplementation(() => {
                // asserted below, kept out of the test output
            });
        });

        afterEach(() => {
            vi.unstubAllEnvs();
            warn.mockRestore();
        });

        const paymentsWarnings = () =>
            warn.mock.calls.filter(([line]) =>
                String(line).startsWith("[payments]")
            );

        it("names the missing webhook secret when only the secret key is set", async () => {
            vi.stubEnv("STRIPE_SECRET_KEY", "sk_test_offline_qa");
            vi.stubEnv("STRIPE_WEBHOOK_SECRET", "");

            await register();

            expect(paymentsWarnings()).toEqual([
                [
                    "[payments] billing is DISABLED (no STRIPE_WEBHOOK_SECRET). Set both Stripe keys or neither.",
                ],
            ]);
        });

        it("names the missing secret key when only the webhook secret is set", async () => {
            vi.stubEnv("STRIPE_SECRET_KEY", "");
            vi.stubEnv("STRIPE_WEBHOOK_SECRET", "whsec_offline_qa");

            await register();

            expect(paymentsWarnings()).toEqual([
                [
                    "[payments] billing is DISABLED (no STRIPE_SECRET_KEY). Set both Stripe keys or neither.",
                ],
            ]);
        });

        it("stays silent with both keys", async () => {
            vi.stubEnv("STRIPE_SECRET_KEY", "sk_test_offline_qa");
            vi.stubEnv("STRIPE_WEBHOOK_SECRET", "whsec_offline_qa");

            await register();

            expect(paymentsWarnings()).toEqual([]);
        });

        it("stays silent with neither, which is the shipped default", async () => {
            vi.stubEnv("STRIPE_SECRET_KEY", "");
            vi.stubEnv("STRIPE_WEBHOOK_SECRET", "");

            await register();

            expect(paymentsWarnings()).toEqual([]);
            expect(getFirestoreAdminMock).toHaveBeenCalledTimes(1);
        });
    });

    describe("error collector DSN", () => {
        const MALFORMED_DSN = "https://no-key-here.example.com/1";
        let error: MockInstance<typeof console.error>;

        beforeEach(() => {
            process.env.NEXT_RUNTIME = "nodejs";
            vi.stubEnv("ARCJET_KEY", "ajkey_qa");
            vi.spyOn(console, "warn").mockImplementation(() => {
                // other boot notices are not under test here
            });
            error = vi.spyOn(console, "error").mockImplementation(() => {
                // asserted below, kept out of the test output
            });
        });

        afterEach(() => {
            vi.unstubAllEnvs();
            vi.restoreAllMocks();
        });

        const collectorErrors = () =>
            error.mock.calls.filter(([line]) =>
                String(line).includes("SENTRY_DSN")
            );

        it("says once that a malformed DSN switches reporting off, without echoing it", async () => {
            vi.stubEnv("SENTRY_DSN", MALFORMED_DSN);

            await register();

            expect(collectorErrors()).toEqual([
                [
                    "[request] error reporting is DISABLED (SENTRY_DSN is set but is not a valid DSN).",
                ],
            ]);
            expect(String(error.mock.calls)).not.toContain(MALFORMED_DSN);
        });

        it("treats a key with an invalid percent-encoding as malformed and still boots", async () => {
            const undecodableDsn = "https://a%zz@host.example.com/1";
            vi.stubEnv("SENTRY_DSN", undecodableDsn);

            await expect(register()).resolves.toBeUndefined();

            expect(collectorErrors()).toEqual([
                [
                    "[request] error reporting is DISABLED (SENTRY_DSN is set but is not a valid DSN).",
                ],
            ]);
            expect(String(error.mock.calls)).not.toContain(undecodableDsn);
            expect(getFirestoreAdminMock).toHaveBeenCalled();
        });

        it.each([
            ["absent", undefined],
            ["empty", ""],
            ["valid", "https://public@o1.ingest.sentry.io/1"],
        ])("stays silent when the DSN is %s", async (_, dsn) => {
            vi.stubEnv("SENTRY_DSN", dsn as string);

            await register();

            expect(collectorErrors()).toEqual([]);
        });
    });

    describe("sign-up access mode", () => {
        afterEach(() => {
            vi.unstubAllEnvs();
            vi.restoreAllMocks();
        });

        it("says once that an unknown value closes sign-up, without echoing it", async () => {
            process.env.NEXT_RUNTIME = "nodejs";
            vi.stubEnv("SIGNUP_ACCESS_MODE", "invit-qa-typo");
            const error = vi.spyOn(console, "error").mockImplementation(() => {
                // asserted below, kept out of the test output
            });
            vi.spyOn(console, "warn").mockImplementation(() => {
                // other notices are not under test here
            });

            await register();

            const lines = error.mock.calls.filter(([line]) =>
                String(line).includes("SIGNUP_ACCESS_MODE")
            );
            expect(lines).toEqual([
                [
                    "[auth] sign-up is CLOSED (SIGNUP_ACCESS_MODE is set but is not open, invite or closed).",
                ],
            ]);
            expect(getFirestoreAdminMock).toHaveBeenCalledTimes(1);
        });
    });

    describe("second factor key", () => {
        const MALFORMED_KEY = "not-thirty-two-bytes";
        const KEY_BYTES = 32;
        const KEY_FILL_BYTE = 7;
        const KEY_MESSAGE =
            "[auth] second factor is DISABLED (AUTH_SECOND_FACTOR_KEY is set but is not 32 bytes of base64). Accounts that turned it on sign in with the password alone.";
        let error: MockInstance<typeof console.error>;

        beforeEach(() => {
            process.env.NEXT_RUNTIME = "nodejs";
            vi.stubEnv("ARCJET_KEY", "ajkey_qa");
            vi.spyOn(console, "warn").mockImplementation(() => {
                // other boot notices are not under test here
            });
            error = vi.spyOn(console, "error").mockImplementation(() => {
                // asserted below, kept out of the test output
            });
        });

        afterEach(() => {
            vi.unstubAllEnvs();
            vi.restoreAllMocks();
        });

        const keyErrors = () =>
            error.mock.calls.filter(([line]) =>
                String(line).includes("AUTH_SECOND_FACTOR_KEY")
            );

        it("says that a malformed key switches the factor off, without echoing it", async () => {
            vi.stubEnv("AUTH_SECOND_FACTOR_KEY", MALFORMED_KEY);

            await register();

            expect(keyErrors()).toEqual([[KEY_MESSAGE]]);
            expect(String(error.mock.calls)).not.toContain(MALFORMED_KEY);
            expect(getFirestoreAdminMock).toHaveBeenCalled();
        });

        it.each([
            ["absent", undefined],
            ["empty", ""],
            [
                "valid",
                Buffer.alloc(KEY_BYTES, KEY_FILL_BYTE).toString("base64"),
            ],
        ])("stays silent when the key is %s", async (_, key) => {
            vi.stubEnv("AUTH_SECOND_FACTOR_KEY", key as string);

            await register();

            expect(keyErrors()).toEqual([]);
        });
    });

    describe("deployment environment", () => {
        const LIVE_KEY = "sk_live_offline_qa";
        const TEST_KEY = "sk_test_offline_qa";
        let warn: MockInstance<typeof console.warn>;
        let error: MockInstance<typeof console.error>;

        beforeEach(() => {
            process.env.NEXT_RUNTIME = "nodejs";
            vi.stubEnv("ARCJET_KEY", "ajkey_qa");
            warn = vi.spyOn(console, "warn").mockImplementation(() => {
                // asserted below, kept out of the test output
            });
            error = vi.spyOn(console, "error").mockImplementation(() => {
                // asserted below, kept out of the test output
            });
        });

        afterEach(() => {
            vi.unstubAllEnvs();
            vi.restoreAllMocks();
        });

        const boot = (environment: string, key: string) => {
            vi.stubEnv("VERCEL_ENV", environment);
            vi.stubEnv("STRIPE_SECRET_KEY", key);
            vi.stubEnv("STRIPE_WEBHOOK_SECRET", "whsec_offline_qa");
            return register();
        };

        const paymentsLines = (spy: typeof warn) =>
            spy.mock.calls.filter(([line]) =>
                String(line).startsWith("[payments]")
            );

        it("ends a preview build holding a live key before reaching Firebase", async () => {
            vi.stubEnv("NODE_ENV", "production");
            vi.stubEnv("CORS_ORIGIN", "");
            const exit = vi.spyOn(process, "exit").mockImplementation((() => {
                // keep the test runner alive
            }) as never);

            await boot("preview", LIVE_KEY);

            expect(exit).toHaveBeenCalledWith(1);
            expect(error).toHaveBeenCalledWith(expect.stringMatching(REFUSAL));
            expect(String(error.mock.calls)).not.toContain(LIVE_KEY);
            expect(getFirestoreAdminMock).not.toHaveBeenCalled();
        });

        it("only rethrows the refusal outside a production build", async () => {
            const exit = vi.spyOn(process, "exit");

            await expect(boot("development", LIVE_KEY)).rejects.toThrow(
                REFUSAL
            );
            expect(exit).not.toHaveBeenCalled();
        });

        it("boots production with a test key and says selling is off", async () => {
            await boot("production", TEST_KEY);

            expect(paymentsLines(error)).toHaveLength(1);
            expect(paymentsLines(warn)).toEqual([]);
            expect(String(error.mock.calls)).not.toContain(TEST_KEY);
            expect(getFirestoreAdminMock).toHaveBeenCalled();
        });

        it("warns instead when the exception is on", async () => {
            vi.stubEnv("BILLING_TEST_KEY_IN_PRODUCTION_ENABLED", "true");

            await boot("production", TEST_KEY);

            expect(paymentsLines(warn)).toHaveLength(1);
            expect(paymentsLines(error)).toEqual([]);
        });

        it("says nothing without VERCEL_ENV", async () => {
            await boot("", LIVE_KEY);

            expect(paymentsLines(warn)).toEqual([]);
            expect(paymentsLines(error)).toEqual([]);
            expect(getFirestoreAdminMock).toHaveBeenCalled();
        });
    });

    it("stays out of the way on the edge runtime", async () => {
        process.env.NEXT_RUNTIME = "edge";

        await register();

        expect(getFirestoreAdminMock).not.toHaveBeenCalled();
    });
});

describe("instrumentation onRequestError", () => {
    const errorRequest = { path: "/entities", method: "POST", headers: {} };
    const errorContext = {
        routerKind: "App Router",
        routePath: "/entities",
        routeType: "route",
        revalidateReason: undefined,
    } as const;

    const silence = (method: "warn" | "error") =>
        vi.spyOn(console, method).mockImplementation(() => {
            // recorded by the assertions below, kept out of the test output
        });

    let warn: ReturnType<typeof silence>;
    let error: ReturnType<typeof silence>;

    beforeEach(() => {
        warn = silence("warn");
        error = silence("error");
    });

    afterEach(() => {
        warn.mockRestore();
        error.mockRestore();
    });

    it("emits one structured line naming route, method and digest", () => {
        onRequestError?.(
            Object.assign(new Error("boom"), { digest: "1837465920" }),
            errorRequest,
            errorContext
        );

        expect(warn).toHaveBeenCalledWith(
            "[request] failed app=api method=POST path=/entities routeType=route digest=1837465920"
        );
    });

    it("omits the digest when the error carries none", () => {
        onRequestError?.(new Error("boom"), errorRequest, errorContext);

        expect(warn).toHaveBeenCalledWith(
            "[request] failed app=api method=POST path=/entities routeType=route"
        );
    });

    /**
     * An unhandled error is printed by the runtime regardless, so passing the object
     * through buys correlation rather than exposure.
     */
    it("still hands the error object to the runtime", () => {
        const thrown = new Error("boom");

        onRequestError?.(thrown, errorRequest, errorContext);

        expect(error).toHaveBeenCalledWith(thrown);
    });

    it("survives a value that is not an error at all", () => {
        expect(() =>
            onRequestError?.("just a string", errorRequest, errorContext)
        ).not.toThrow();
        expect(() =>
            onRequestError?.(null, errorRequest, errorContext)
        ).not.toThrow();
    });

    /**
     * The line is what a support ticket is matched against: the caller quotes the
     * identifier shown in the error alert, and it has to appear here to be found.
     */
    it("carries the identifier the caller was shown", () => {
        onRequestError?.(
            new Error("boom"),
            {
                ...errorRequest,
                headers: {
                    "x-request-id": "3f2a1b8c-0f4a-4d0a-9e77-9f5f0a3a1c22",
                },
            },
            errorContext
        );

        expect(warn).toHaveBeenCalledWith(
            "[request] failed app=api method=POST path=/entities routeType=route requestId=3f2a1b8c-0f4a-4d0a-9e77-9f5f0a3a1c22"
        );
    });

    /**
     * A query string holds whatever the caller typed, and the panel searches records
     * by e-mail, so retaining it would put an address in the log.
     */
    it("drops the query string from the path", () => {
        onRequestError?.(
            new Error("boom"),
            {
                ...errorRequest,
                path: "/users?search=alguem%40example.com",
            },
            errorContext
        );

        expect(warn).toHaveBeenCalledWith(
            "[request] failed app=api method=POST path=/users routeType=route"
        );
    });
});

describe("instrumentation AI configuration notice", () => {
    async function bootLines(env: Record<string, string>): Promise<string[]> {
        process.env.NEXT_RUNTIME = "nodejs";
        for (const name of ["AI_API_KEY", "AI_MODEL", "AI_BASE_URL"]) {
            vi.stubEnv(name, env[name] ?? "");
        }
        const warn = vi.spyOn(console, "warn").mockImplementation(() => {
            // collected below
        });
        const error = vi.spyOn(console, "error").mockImplementation(() => {
            // collected below
        });

        await register();

        const lines = [...warn.mock.calls, ...error.mock.calls]
            .map(([line]) => String(line))
            .filter((line) => line.startsWith("[ai]"));
        vi.restoreAllMocks();
        vi.unstubAllEnvs();
        return lines;
    }

    it.each([
        ["only the key", { AI_API_KEY: "sk-value" }, "no AI_MODEL"],
        ["only the model", { AI_MODEL: "sk-value" }, "no AI_API_KEY"],
        [
            "a base URL that is refused",
            {
                AI_API_KEY: "sk-value",
                AI_MODEL: "model",
                AI_BASE_URL: "http://sk-value.example",
            },
            "AI_BASE_URL",
        ],
    ])(
        "says so once with %s, without the value",
        async (_label, env, expected) => {
            const lines = await bootLines(env);

            expect(lines).toHaveLength(1);
            expect(lines[0]).toContain(expected);
            expect(lines[0]).not.toContain("sk-value");
        }
    );

    it.each([
        ["nothing set", {}],
        ["both set", { AI_API_KEY: "sk-value", AI_MODEL: "model" }],
    ])("stays quiet with %s", async (_label, env) => {
        expect(await bootLines(env)).toEqual([]);
    });
});
