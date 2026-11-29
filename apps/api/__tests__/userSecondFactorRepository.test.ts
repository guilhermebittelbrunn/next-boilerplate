/** biome-ignore-all lint/style/noMagicNumbers: the seconds and byte lengths are the boundaries under test, and naming each one would hide the value being asserted. */
import { randomBytes } from "node:crypto";
import { beforeEach, describe, expect, it, vi } from "vitest";

type Data = Record<string, unknown>;

/**
 * An in-memory stand-in for the slice of Firestore these repositories use: reads and
 * writes by id, and transactions that apply their writes at the end. It proves the
 * decisions; the emulator suite proves the concurrency.
 */
const { store, fakeDb, envMock } = vi.hoisted(() => {
    const docs = new Map<string, Record<string, unknown>>();
    const refOf = (collection: string, id: string) => {
        const path = `${collection}/${id}`;
        return {
            id,
            path,
            get: () => Promise.resolve(snapshotOf(path, id)),
            set: (
                data: Record<string, unknown>,
                options?: { merge?: boolean }
            ) => {
                docs.set(
                    path,
                    options?.merge
                        ? { ...(docs.get(path) ?? {}), ...data }
                        : { ...data }
                );
                return Promise.resolve();
            },
            delete: () => {
                docs.delete(path);
                return Promise.resolve();
            },
        };
    };
    const snapshotOf = (path: string, id: string) => {
        const data = docs.get(path);
        return {
            id,
            exists: data !== undefined,
            data: () => (data ? { ...data } : undefined),
            get: (field: string) => data?.[field],
        };
    };
    type Ref = ReturnType<typeof refOf>;
    const db = {
        collection: (name: string) => ({
            doc: (id: string) => refOf(name, id),
        }),
        runTransaction: async <T>(
            fn: (tx: {
                get: (ref: Ref) => Promise<ReturnType<typeof snapshotOf>>;
                set: (
                    ref: Ref,
                    data: Record<string, unknown>,
                    options?: { merge?: boolean }
                ) => void;
                update: (ref: Ref, data: Record<string, unknown>) => void;
                delete: (ref: Ref) => void;
            }) => Promise<T>
        ): Promise<T> => {
            const writes: (() => void)[] = [];
            const result = await fn({
                get: (ref) => Promise.resolve(snapshotOf(ref.path, ref.id)),
                set: (ref, data, options) =>
                    writes.push(() => {
                        ref.set(data, options);
                    }),
                update: (ref, data) =>
                    writes.push(() => {
                        docs.set(ref.path, {
                            ...(docs.get(ref.path) ?? {}),
                            ...data,
                        });
                    }),
                delete: (ref) =>
                    writes.push(() => {
                        docs.delete(ref.path);
                    }),
            });
            for (const write of writes) {
                write();
            }
            return result;
        },
    };
    return {
        store: docs,
        fakeDb: db,
        envMock: { AUTH_SECOND_FACTOR_KEY: undefined as string | undefined },
    };
});

vi.mock("server-only", () => ({}));
vi.mock("@/(shared)/infra/database", () => ({ default: fakeDb }));
vi.mock("@/env", () => ({ env: envMock }));

const { userSecondFactorRepository } = await import(
    "@/(shared)/repositories/user-second-factor.repository"
);
const { hashRecoveryCode } = await import("@/(shared)/lib/second-factor-key");
const { generateRecoveryCodes, normalizeRecoveryCode } = await import(
    "@/(shared)/lib/recovery-codes"
);
const { generateHotp, totpStepAt } = await import("@/(shared)/lib/totp");
const { ACCOUNT_FAILURES_BEFORE_DELAY, SECOND_FACTOR_MAX_ATTEMPTS } =
    await import("@/(shared)/lib/second-factor");

const UID = "uid/1";
const KEY = "1790500000";
const OTHER_KEY = "1790500100";
const NOW = new Date("2026-11-28T12:00:00.000Z");
const later = (seconds: number) => new Date(NOW.getTime() + seconds * 1000);

const factorDoc = () =>
    store.get(`userSecondFactor/${encodeURIComponent(UID)}`);
const sessionDoc = () =>
    store.get(`session/${encodeURIComponent(UID)}_${KEY}`) as Data | undefined;

const codeAt = (secret: Buffer, when: Date) =>
    generateHotp(secret, totpStepAt(when));

async function enabledFactor(): Promise<{ secret: Buffer; codes: string[] }> {
    const setup = await userSecondFactorRepository.startSetup(UID, NOW);
    if (setup.status !== "started") {
        throw new Error("setup did not start");
    }
    const codes = generateRecoveryCodes();
    const enabled = await userSecondFactorRepository.enable(UID, {
        code: codeAt(setup.secret, NOW),
        recoveryCodeHashes: codes.map((code) =>
            hashRecoveryCode(UID, normalizeRecoveryCode(code))
        ),
        now: NOW,
    });
    if (enabled.status !== "enabled") {
        throw new Error(`enable answered ${enabled.status}`);
    }
    return { secret: setup.secret, codes };
}

const verify = (code: string, now = later(60), sessionKey = KEY) =>
    userSecondFactorRepository.verifyForSession({
        uid: UID,
        sessionKey,
        code,
        now,
    });

beforeEach(() => {
    store.clear();
    envMock.AUTH_SECOND_FACTOR_KEY = randomBytes(32).toString("base64");
});

describe("ativação", () => {
    it("guarda o segredo selado, nunca em claro, e só liga com código válido", async () => {
        const setup = await userSecondFactorRepository.startSetup(UID, NOW);
        if (setup.status !== "started") {
            throw new Error("setup did not start");
        }
        const stored = JSON.stringify(factorDoc());
        expect(stored).not.toContain(setup.secret.toString("base64"));
        expect(stored).not.toContain(setup.secret.toString("hex"));

        await expect(
            userSecondFactorRepository.enable(UID, {
                code: "000000",
                recoveryCodeHashes: [],
                now: NOW,
            })
        ).resolves.toEqual({ status: "invalid" });
        await expect(
            userSecondFactorRepository.isEnabledFor(UID)
        ).resolves.toBe(false);
    });

    it("recusa a ativação vencida", async () => {
        const setup = await userSecondFactorRepository.startSetup(UID, NOW);
        if (setup.status !== "started") {
            throw new Error("setup did not start");
        }
        const elevenMinutes = later(11 * 60);

        await expect(
            userSecondFactorRepository.enable(UID, {
                code: codeAt(setup.secret, elevenMinutes),
                recoveryCodeHashes: [],
                now: elevenMinutes,
            })
        ).resolves.toEqual({ status: "expired" });
    });

    it("não reinicia a ativação com o fator ligado", async () => {
        await enabledFactor();

        await expect(
            userSecondFactorRepository.startSetup(UID, NOW)
        ).resolves.toEqual({ status: "already-enabled" });
    });

    it("guarda só o hash dos códigos de recuperação", async () => {
        const { codes } = await enabledFactor();

        const stored = JSON.stringify(factorDoc());
        for (const code of codes) {
            expect(stored).not.toContain(code);
            expect(stored).not.toContain(normalizeRecoveryCode(code));
        }
    });
});

describe("desafio da sessão pendente", () => {
    it("libera a sessão com o código do app e recusa o mesmo código noutra sessão", async () => {
        const { secret } = await enabledFactor();
        const when = later(60);

        await expect(verify(codeAt(secret, when), when)).resolves.toEqual({
            status: "verified",
            via: "totp",
        });
        expect(sessionDoc()?.secondFactorVerifiedAt).toEqual(when);

        await expect(
            verify(codeAt(secret, when), when, OTHER_KEY)
        ).resolves.toEqual({
            status: "invalid",
        });
    });

    it("sessão já liberada responde already-verified sem gastar código nem contar falha", async () => {
        const { secret } = await enabledFactor();
        const when = later(60);
        await verify(codeAt(secret, when), when);
        const factorBefore = structuredClone(factorDoc());
        const sessionBefore = structuredClone(sessionDoc());

        await expect(verify("000000", when)).resolves.toEqual({
            status: "verified",
            via: "already-verified",
        });
        expect(factorDoc()).toEqual(factorBefore);
        expect(sessionDoc()).toEqual(sessionBefore);
    });

    it("recusa o código usado na própria ativação", async () => {
        const { secret } = await enabledFactor();

        await expect(verify(codeAt(secret, NOW), NOW)).resolves.toEqual({
            status: "invalid",
        });
    });

    it("aceita cada código de recuperação uma vez só, em qualquer formatação", async () => {
        const { codes } = await enabledFactor();
        const [first] = codes as [string];

        await expect(
            verify(first.toLowerCase().replace("-", " "))
        ).resolves.toEqual({
            status: "verified",
            via: "recovery",
        });
        await expect(verify(first, later(60), OTHER_KEY)).resolves.toEqual({
            status: "invalid",
        });
    });

    it("encerra a sessão na 5.ª tentativa errada", async () => {
        await enabledFactor();

        for (let attempt = 1; attempt < SECOND_FACTOR_MAX_ATTEMPTS; attempt++) {
            await expect(verify("000000")).resolves.toEqual({
                status: "invalid",
            });
        }
        await expect(verify("000000")).resolves.toEqual({ status: "locked" });
        expect(sessionDoc()).toMatchObject({
            revokedReason: "second-factor",
            secondFactorFailures: SECOND_FACTOR_MAX_ATTEMPTS,
        });

        await expect(verify("000000")).resolves.toEqual({ status: "revoked" });
    });

    it("libera a sessão quando o fator foi desligado noutro aparelho", async () => {
        await expect(verify("000000")).resolves.toEqual({
            status: "verified",
            via: "not-enabled",
        });
    });

    it("com a chave trocada, nem o código do app nem o de recuperação passam", async () => {
        const { secret, codes } = await enabledFactor();
        envMock.AUTH_SECOND_FACTOR_KEY = randomBytes(32).toString("base64");
        const when = later(60);

        await expect(verify(codeAt(secret, when), when)).resolves.toEqual({
            status: "invalid",
        });
        await expect(verify(codes[0] as string)).resolves.toEqual({
            status: "invalid",
        });
    });
});

describe("desligar e regenerar", () => {
    it("desliga com código de recuperação e apaga o documento", async () => {
        const { codes } = await enabledFactor();

        await expect(
            userSecondFactorRepository.disable(UID, {
                code: codes[1] as string,
                now: later(60),
            })
        ).resolves.toEqual({ status: "done", via: "recovery" });
        expect(factorDoc()).toBeUndefined();
    });

    it("não regenera com código de recuperação, só com o do app", async () => {
        const { secret, codes } = await enabledFactor();
        const when = later(60);

        await expect(
            userSecondFactorRepository.regenerateRecoveryCodes(UID, {
                code: codes[0] as string,
                recoveryCodeHashes: ["x"],
                now: when,
            })
        ).resolves.toEqual({ status: "invalid" });

        await expect(
            userSecondFactorRepository.regenerateRecoveryCodes(UID, {
                code: codeAt(secret, when),
                recoveryCodeHashes: ["new-hash"],
                now: when,
            })
        ).resolves.toEqual({ status: "done", via: "totp" });
        expect((factorDoc() as Data).recoveryCodes).toEqual([
            { hash: "new-hash", usedAt: null },
        ]);
    });

    it("responde not-enabled sem fator", async () => {
        await expect(
            userSecondFactorRepository.disable(UID, {
                code: "000000",
                now: NOW,
            })
        ).resolves.toEqual({ status: "not-enabled" });
    });
});

describe("limite de falhas da conta, somando todas as sessões", () => {
    const sessionKeyAt = (index: number) => String(1_790_600_000 + index);

    async function failAcrossSessions(count: number, when: Date) {
        for (let index = 0; index < count; index++) {
            const sessionKey = sessionKeyAt(
                Math.floor(index / (SECOND_FACTOR_MAX_ATTEMPTS - 1))
            );
            await verify("000000", when, sessionKey);
        }
    }

    it("na 10.ª falha a conta espera 15 minutos, mesmo com sessão nova e código certo", async () => {
        const { secret } = await enabledFactor();
        const when = later(60);
        await failAcrossSessions(ACCOUNT_FAILURES_BEFORE_DELAY, when);
        expect(factorDoc()).toMatchObject({
            failedAttempts: ACCOUNT_FAILURES_BEFORE_DELAY,
        });

        const fresh = sessionKeyAt(99);
        const tenMinutes = later(60 + 10 * 60);
        await expect(
            verify(codeAt(secret, tenMinutes), tenMinutes, fresh)
        ).resolves.toEqual({ status: "throttled" });
        expect(
            store.get(`session/${encodeURIComponent(UID)}_${fresh}`)
        ).toBeUndefined();

        const sixteenMinutes = later(60 + 16 * 60);
        await expect(
            verify(codeAt(secret, sixteenMinutes), sixteenMinutes, fresh)
        ).resolves.toEqual({ status: "verified", via: "totp" });
        expect(factorDoc()).toMatchObject({
            failedAttempts: 0,
            lastFailedAt: null,
        });
    });

    it("cada falha depois da 10.ª dobra a espera", async () => {
        await enabledFactor();
        const when = later(60);
        await failAcrossSessions(ACCOUNT_FAILURES_BEFORE_DELAY, when);

        const afterFirstWait = later(60 + 16 * 60);
        await expect(
            verify("000000", afterFirstWait, sessionKeyAt(50))
        ).resolves.toEqual({ status: "invalid" });

        const twentyMinutesLater = new Date(
            afterFirstWait.getTime() + 20 * 60 * 1000
        );
        await expect(
            verify("000000", twentyMinutesLater, sessionKeyAt(51))
        ).resolves.toEqual({ status: "throttled" });
    });

    it("um acerto antes da 10.ª zera o contador", async () => {
        const { secret } = await enabledFactor();
        const when = later(60);
        await failAcrossSessions(ACCOUNT_FAILURES_BEFORE_DELAY - 1, when);

        const next = later(120);
        await expect(
            verify(codeAt(secret, next), next, sessionKeyAt(70))
        ).resolves.toEqual({ status: "verified", via: "totp" });
        expect(factorDoc()).toMatchObject({ failedAttempts: 0 });
    });

    it("durante a espera, o código de recuperação passa e zera o contador; o do app continua recusado", async () => {
        const { secret, codes } = await enabledFactor();
        const when = later(60);
        await failAcrossSessions(ACCOUNT_FAILURES_BEFORE_DELAY, when);

        const waiting = later(60 + 5 * 60);
        await expect(
            verify(codeAt(secret, waiting), waiting, sessionKeyAt(80))
        ).resolves.toEqual({ status: "throttled" });

        await expect(
            verify(codes[0] as string, waiting, sessionKeyAt(81))
        ).resolves.toEqual({ status: "verified", via: "recovery" });
        expect(
            store.get(`session/${encodeURIComponent(UID)}_${sessionKeyAt(81)}`)
        ).toMatchObject({ secondFactorVerifiedAt: waiting });
        expect(factorDoc()).toMatchObject({
            failedAttempts: 0,
            lastFailedAt: null,
        });
    });

    it("código de recuperação errado conta na sessão, mas não alimenta a espera da conta", async () => {
        await enabledFactor();
        const when = later(60);

        await expect(
            verify("ZZZZZ-ZZZZZ", when, sessionKeyAt(90))
        ).resolves.toEqual({ status: "invalid" });

        expect(factorDoc()).toMatchObject({ failedAttempts: 0 });
        expect(
            store.get(`session/${encodeURIComponent(UID)}_${sessionKeyAt(90)}`)
        ).toMatchObject({ secondFactorFailures: 1 });
    });

    it("clearFailedAttempts zera a espera e não cria documento para quem não tem fator", async () => {
        const { secret } = await enabledFactor();
        const when = later(60);
        await failAcrossSessions(ACCOUNT_FAILURES_BEFORE_DELAY, when);

        await userSecondFactorRepository.clearFailedAttempts(UID, when);

        expect(factorDoc()).toMatchObject({
            failedAttempts: 0,
            lastFailedAt: null,
        });
        const sameMinute = later(120);
        await expect(
            verify(codeAt(secret, sameMinute), sameMinute, sessionKeyAt(95))
        ).resolves.toEqual({ status: "verified", via: "totp" });

        store.clear();
        await userSecondFactorRepository.clearFailedAttempts(UID, when);
        expect(factorDoc()).toBeUndefined();
    });
});
