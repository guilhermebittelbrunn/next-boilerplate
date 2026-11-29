import { randomBytes, randomUUID } from "node:crypto";
import { afterAll, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
const { secondFactorKey } = vi.hoisted(() => ({
    secondFactorKey: { bytes: 32 },
}));

vi.mock("@/env", () => ({
    env: {
        AUTH_SECOND_FACTOR_KEY: randomBytes(secondFactorKey.bytes).toString(
            "base64"
        ),
    },
}));

const { getFirestoreAdmin } = await import("@repo/auth/server");
const { userSecondFactorRepository } = await import(
    "@/(shared)/repositories/user-second-factor.repository"
);
const { hashRecoveryCode } = await import("@/(shared)/lib/second-factor-key");
const { generateRecoveryCodes, normalizeRecoveryCode } = await import(
    "@/(shared)/lib/recovery-codes"
);
const { generateHotp, totpStepAt } = await import("@/(shared)/lib/totp");

const RUN_ID = randomUUID();
const usedUids: string[] = [];
const db = () => getFirestoreAdmin();

function newUid(label: string): string {
    const uid = `emu-2fa-${label}-${RUN_ID}`;
    usedUids.push(uid);
    return uid;
}

async function enabledFactor(uid: string, now: Date) {
    const setup = await userSecondFactorRepository.startSetup(uid, now);
    if (setup.status !== "started") {
        throw new Error("setup did not start");
    }
    const codes = generateRecoveryCodes();
    await userSecondFactorRepository.enable(uid, {
        code: generateHotp(setup.secret, totpStepAt(now) - 1),
        recoveryCodeHashes: codes.map((code) =>
            hashRecoveryCode(uid, normalizeRecoveryCode(code))
        ),
        now,
    });
    return { secret: setup.secret, codes };
}

const verify = (uid: string, sessionKey: string, code: string, now: Date) =>
    userSecondFactorRepository.verifyForSession({ uid, sessionKey, code, now });

afterAll(async () => {
    await Promise.all(
        usedUids.flatMap((uid) => [
            db()
                .collection("userSecondFactor")
                .doc(encodeURIComponent(uid))
                .delete(),
            db()
                .collection("session")
                .where("uid", "==", uid)
                .get()
                .then((snapshot) =>
                    Promise.all(snapshot.docs.map((doc) => doc.ref.delete()))
                ),
        ])
    );
});

describe("segundo fator contra o emulador do Firestore", () => {
    it("o mesmo código do app, em duas sessões ao mesmo tempo, libera uma só", async () => {
        const uid = newUid("totp-race");
        const now = new Date();
        const { secret } = await enabledFactor(uid, now);
        const code = generateHotp(secret, totpStepAt(now));

        const outcomes = await Promise.all([
            verify(uid, "1790500001", code, now),
            verify(uid, "1790500002", code, now),
        ]);

        expect(outcomes.map((outcome) => outcome.status).sort()).toEqual([
            "invalid",
            "verified",
        ]);
    });

    it("o mesmo código de recuperação, em duas sessões ao mesmo tempo, vale uma vez", async () => {
        const uid = newUid("recovery-race");
        const now = new Date();
        const { codes } = await enabledFactor(uid, now);

        const outcomes = await Promise.all([
            verify(uid, "1790500003", codes[0] as string, now),
            verify(uid, "1790500004", codes[0] as string, now),
        ]);

        expect(outcomes.map((outcome) => outcome.status).sort()).toEqual([
            "invalid",
            "verified",
        ]);
        const stored = await db()
            .collection("userSecondFactor")
            .doc(encodeURIComponent(uid))
            .get();
        const spent = (
            stored.get("recoveryCodes") as { usedAt: unknown }[]
        ).filter((entry) => entry.usedAt !== null);
        expect(spent).toHaveLength(1);
    });
});
