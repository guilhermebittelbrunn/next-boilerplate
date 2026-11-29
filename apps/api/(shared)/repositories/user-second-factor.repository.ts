import type {
    DocumentData,
    DocumentSnapshot,
    Transaction,
} from "firebase-admin/firestore";
import db from "../infra/database";
import { normalizeRecoveryCode } from "../lib/recovery-codes";
import {
    classifySecondFactorCode,
    evaluateSecondFactorAttempt,
    isAccountThrottled,
    isSetupExpired,
    SECOND_FACTOR_MAX_ATTEMPTS,
    SECOND_FACTOR_SETUP_TTL_MS,
    type SecondFactorAttemptInput,
    type SecondFactorAttemptOutcome,
    type StoredRecoveryCode,
} from "../lib/second-factor";
import {
    hashRecoveryCode,
    openSecret,
    sealSecret,
} from "../lib/second-factor-key";
import { generateTotpSecret, isTotpCodeFormat } from "../lib/totp";
import {
    type UserSecondFactorRecord,
    userSecondFactorMapper,
} from "../mappers/user-second-factor.mapper";
import { BaseRepository } from "./base.repository";
import { sessionRepository } from "./session.repository";

export type SecondFactorSetupOutcome =
    | { status: "started"; secret: Buffer; expiresAt: Date }
    | { status: "already-enabled" };

export type SecondFactorEnableOutcome =
    | { status: "enabled" }
    | { status: "already-enabled" }
    | { status: "expired" }
    | { status: "invalid" };

export type SecondFactorCheckOutcome =
    | { status: "done"; via: "totp" | "recovery" }
    | { status: "not-enabled" }
    | { status: "invalid" };

export type SecondFactorChallengeOutcome =
    | {
          status: "verified";
          via: "totp" | "recovery" | "not-enabled" | "already-verified";
      }
    | { status: "invalid" }
    | { status: "locked" }
    | { status: "throttled" }
    | { status: "revoked" };

type StoredRecoveryCodeWrite = { hash: string; usedAt: Date | null };

function recoveryCodesForWrite(
    codes: StoredRecoveryCode[]
): StoredRecoveryCodeWrite[] {
    return codes.map((code) => ({
        hash: code.hash,
        usedAt: code.usedAt ? new Date(code.usedAt) : null,
    }));
}

function attemptInputFor(uid: string, code: string): SecondFactorAttemptInput {
    return classifySecondFactorCode(code) === "totp"
        ? { kind: "totp", code }
        : {
              kind: "recovery",
              hash: hashRecoveryCode(uid, normalizeRecoveryCode(code)),
          };
}

/** What a successful answer changes on the account: the step, or the code it spent. */
function writesForVerified(
    record: UserSecondFactorRecord,
    outcome: Extract<SecondFactorAttemptOutcome, { status: "verified" }>,
    now: Date
): DocumentData {
    const cleared = { failedAttempts: 0, lastFailedAt: null, updatedAt: now };
    if (outcome.via === "totp") {
        return { ...cleared, lastUsedStep: outcome.step };
    }
    const spent = recoveryCodesForWrite(record.recoveryCodes).map(
        (code, index) =>
            index === outcome.codeIndex ? { ...code, usedAt: now } : code
    );
    return { ...cleared, recoveryCodes: spent };
}

function isEnabled(record: UserSecondFactorRecord | null): boolean {
    return Boolean(record?.enabledAt && record.secret);
}

/**
 * One document per account, under the encoded uid. Every check that consumes something —
 * an authenticator step, a recovery code, a session's attempts — runs in a transaction, so
 * two requests racing with the same code cannot both succeed.
 */
class UserSecondFactorRepository extends BaseRepository<UserSecondFactorRecord> {
    constructor() {
        super(db, "userSecondFactor", userSecondFactorMapper);
    }

    private docId(uid: string): string {
        return encodeURIComponent(uid);
    }

    private ref(uid: string) {
        return this.db.collection(this.table).doc(this.docId(uid));
    }

    private recordOf(
        snapshot: DocumentSnapshot
    ): UserSecondFactorRecord | null {
        const data = snapshot.data();
        if (!(snapshot.exists && data) || data.deletedAt != null) {
            return null;
        }
        return this.toDTO(snapshot.id, data as Record<string, unknown>);
    }

    private async readIn(
        tx: Transaction,
        uid: string
    ): Promise<UserSecondFactorRecord | null> {
        return this.recordOf(await tx.get(this.ref(uid)));
    }

    private attempt(
        uid: string,
        record: UserSecondFactorRecord,
        code: string,
        now: Date
    ): SecondFactorAttemptOutcome {
        return evaluateSecondFactorAttempt(
            {
                secret: record.secret ? openSecret(uid, record.secret) : null,
                lastUsedStep: record.lastUsedStep,
                recoveryCodes: record.recoveryCodes,
            },
            attemptInputFor(uid, code),
            now
        );
    }

    findByUid(uid: string): Promise<UserSecondFactorRecord | null> {
        return this.findById(this.docId(uid));
    }

    async isEnabledFor(uid: string): Promise<boolean> {
        return isEnabled(await this.findByUid(uid));
    }

    startSetup(uid: string, now: Date): Promise<SecondFactorSetupOutcome> {
        return this.db.runTransaction(async (tx) => {
            const snapshot = await tx.get(this.ref(uid));
            if (isEnabled(this.recordOf(snapshot))) {
                return { status: "already-enabled" } as const;
            }
            const secret = generateTotpSecret();
            tx.set(this.ref(uid), {
                uid,
                secret: null,
                pendingSecret: sealSecret(uid, secret),
                pendingCreatedAt: now,
                enabledAt: null,
                lastUsedStep: null,
                recoveryCodes: [],
                recoveryCodesGeneratedAt: null,
                failedAttempts: 0,
                lastFailedAt: null,
                createdAt: snapshot.get("createdAt") ?? now,
                updatedAt: now,
                deletedAt: null,
            });
            return {
                status: "started",
                secret,
                expiresAt: new Date(now.getTime() + SECOND_FACTOR_SETUP_TTL_MS),
            } as const;
        });
    }

    /** Takes only an authenticator code: it is the proof that the app holds the secret. */
    enable(
        uid: string,
        input: { code: string; recoveryCodeHashes: string[]; now: Date }
    ): Promise<SecondFactorEnableOutcome> {
        return this.db.runTransaction(async (tx) => {
            const record = await this.readIn(tx, uid);
            if (isEnabled(record)) {
                return { status: "already-enabled" } as const;
            }
            if (
                !record?.pendingSecret ||
                isSetupExpired(record.pendingCreatedAt, input.now)
            ) {
                return { status: "expired" } as const;
            }
            if (!isTotpCodeFormat(input.code)) {
                return { status: "invalid" } as const;
            }
            const outcome = evaluateSecondFactorAttempt(
                {
                    secret: openSecret(uid, record.pendingSecret),
                    lastUsedStep: null,
                    recoveryCodes: [],
                },
                { kind: "totp", code: input.code },
                input.now
            );
            if (outcome.status !== "verified" || outcome.via !== "totp") {
                return { status: "invalid" } as const;
            }
            tx.update(this.ref(uid), {
                secret: record.pendingSecret,
                pendingSecret: null,
                pendingCreatedAt: null,
                enabledAt: input.now,
                lastUsedStep: outcome.step,
                recoveryCodes: input.recoveryCodeHashes.map((hash) => ({
                    hash,
                    usedAt: null,
                })),
                recoveryCodesGeneratedAt: input.now,
                updatedAt: input.now,
            });
            return { status: "enabled" } as const;
        });
    }

    /** Accepts an authenticator code or an unused recovery code, then removes the factor. */
    disable(
        uid: string,
        input: { code: string; now: Date }
    ): Promise<SecondFactorCheckOutcome> {
        return this.db.runTransaction(async (tx) => {
            const record = await this.readIn(tx, uid);
            if (!(record && isEnabled(record))) {
                return { status: "not-enabled" } as const;
            }
            const outcome = this.attempt(uid, record, input.code, input.now);
            if (outcome.status !== "verified") {
                return { status: "invalid" } as const;
            }
            tx.delete(this.ref(uid));
            return { status: "done", via: outcome.via } as const;
        });
    }

    /** Only an authenticator code: a leaked recovery code must not be able to renew the set. */
    regenerateRecoveryCodes(
        uid: string,
        input: { code: string; recoveryCodeHashes: string[]; now: Date }
    ): Promise<SecondFactorCheckOutcome> {
        return this.db.runTransaction(async (tx) => {
            const record = await this.readIn(tx, uid);
            if (!(record && isEnabled(record))) {
                return { status: "not-enabled" } as const;
            }
            if (!isTotpCodeFormat(input.code)) {
                return { status: "invalid" } as const;
            }
            const outcome = this.attempt(uid, record, input.code, input.now);
            if (outcome.status !== "verified" || outcome.via !== "totp") {
                return { status: "invalid" } as const;
            }
            tx.update(this.ref(uid), {
                lastUsedStep: outcome.step,
                recoveryCodes: input.recoveryCodeHashes.map((hash) => ({
                    hash,
                    usedAt: null,
                })),
                recoveryCodesGeneratedAt: input.now,
                updatedAt: input.now,
            });
            return { status: "done", via: "totp" } as const;
        });
    }

    /**
     * A wrong answer always counts against the session; only an authenticator code also
     * feeds the account-wide wait, which a recovery code is exempt from.
     */
    private recordFailureIn(
        tx: Transaction,
        input: {
            uid: string;
            sessionKey: string;
            record: UserSecondFactorRecord;
            sessionFailures: number;
            countsForAccount: boolean;
            now: Date;
        }
    ): SecondFactorChallengeOutcome {
        const { uid, sessionKey, record, now } = input;
        if (input.countsForAccount) {
            tx.update(this.ref(uid), {
                failedAttempts: record.failedAttempts + 1,
                lastFailedAt: now,
                updatedAt: now,
            });
        }
        const failures = input.sessionFailures + 1;
        const locked = failures >= SECOND_FACTOR_MAX_ATTEMPTS;
        sessionRepository.recordSecondFactorFailureIn(tx, uid, sessionKey, {
            failures,
            revoke: locked,
            at: now,
        });
        return locked ? { status: "locked" } : { status: "invalid" };
    }

    /**
     * The challenge of a pending session. The account document and the session document
     * move together: the code is spent, or the session's failure count goes up, never one
     * without the other. A factor switched off from another device releases the session.
     */
    verifyForSession(input: {
        uid: string;
        sessionKey: string;
        code: string;
        now: Date;
    }): Promise<SecondFactorChallengeOutcome> {
        const { uid, sessionKey, code, now } = input;
        return this.db.runTransaction(async (tx) => {
            const record = await this.readIn(tx, uid);
            const session = await sessionRepository.findInTransaction(
                tx,
                uid,
                sessionKey
            );
            if (session?.revokedAt) {
                return { status: "revoked" } as const;
            }
            // A request racing the one that released the session must not spend a code
            // or count a failure against a session that is already through.
            if (session?.secondFactorVerifiedAt) {
                return { status: "verified", via: "already-verified" } as const;
            }
            if (!(record && isEnabled(record))) {
                sessionRepository.markSecondFactorVerifiedIn(
                    tx,
                    uid,
                    sessionKey,
                    now
                );
                return { status: "verified", via: "not-enabled" } as const;
            }

            // The account-wide wait guards the authenticator code, the one a guess can hit.
            // A recovery code is exempt: it carries 50 bits and works once, and exempting it
            // keeps whoever holds only the password from locking the owner out with a guess
            // every time the wait ends. A throttled guess is not read and does not count.
            const isTotp = classifySecondFactorCode(code) === "totp";
            if (
                isTotp &&
                isAccountThrottled(
                    record.failedAttempts,
                    record.lastFailedAt,
                    now
                )
            ) {
                return { status: "throttled" } as const;
            }

            const outcome = this.attempt(uid, record, code, now);
            if (outcome.status === "verified") {
                tx.update(
                    this.ref(uid),
                    writesForVerified(record, outcome, now)
                );
                sessionRepository.markSecondFactorVerifiedIn(
                    tx,
                    uid,
                    sessionKey,
                    now
                );
                return { status: "verified", via: outcome.via } as const;
            }

            return this.recordFailureIn(tx, {
                uid,
                sessionKey,
                record,
                sessionFailures: session?.secondFactorFailures ?? 0,
                countsForAccount: isTotp,
                now,
            });
        });
    }

    clearFailedAttempts(uid: string, now: Date): Promise<void> {
        return this.db.runTransaction(async (tx) => {
            const record = await this.readIn(tx, uid);
            if (record && record.failedAttempts > 0) {
                tx.update(this.ref(uid), {
                    failedAttempts: 0,
                    lastFailedAt: null,
                    updatedAt: now,
                });
            }
        });
    }

    purgeByUid(uid: string): Promise<void> {
        return this.purge(this.docId(uid));
    }
}

export const userSecondFactorRepository = new UserSecondFactorRepository();
