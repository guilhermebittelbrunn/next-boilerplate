import type { DocumentSnapshot } from "firebase-admin/firestore";
import db from "../infra/database";
import {
    evaluateAttempt,
    evaluateIssue,
    generateVerificationCode,
    generateVerificationSalt,
    hashVerificationCode,
    verificationCodeExpiry,
} from "../lib/email-verification-code";
import {
    type EmailVerificationCodeRecord,
    emailVerificationCodeMapper,
} from "../mappers/email-verification-code.mapper";
import { BaseRepository } from "./base.repository";

export type IssueVerificationCodeInput = {
    uid: string;
    addressHash: string;
    now: Date;
};

/** The plain code exists only here, in memory, until it becomes the email. */
export type IssueVerificationCodeOutcome =
    | {
          status: "issued";
          code: string;
          codeHash: string;
          record: EmailVerificationCodeRecord;
      }
    | { status: "recently-sent"; retryAfterSeconds: number }
    | { status: "limit-reached"; retryAfterSeconds: number };

export type AttemptVerificationCodeInput = {
    addressHash: string;
    code: string;
    now: Date;
};

export type AttemptVerificationCodeOutcome =
    | { status: "matched" }
    | { status: "invalid" }
    | { status: "expired" }
    | { status: "locked" };

/**
 * One challenge per account, under the Firebase Auth UID. Issuing again overwrites it,
 * which is what invalidates the previous code. Removed for good once the address is
 * confirmed and with the account: it is transient state, never soft-deleted.
 */
class EmailVerificationCodeRepository extends BaseRepository<EmailVerificationCodeRecord> {
    constructor() {
        super(db, "emailVerificationCode", emailVerificationCodeMapper);
    }

    private ref(uid: string) {
        return this.db.collection(this.table).doc(uid);
    }

    private recordOf(
        snapshot: DocumentSnapshot
    ): EmailVerificationCodeRecord | null {
        const data = snapshot.data();
        if (!(snapshot.exists && data) || data.deletedAt != null) {
            return null;
        }
        return this.toDTO(snapshot.id, data as Record<string, unknown>);
    }

    findByUid(uid: string): Promise<EmailVerificationCodeRecord | null> {
        return this.findById(uid);
    }

    /**
     * A transaction, so two sends racing for the same account cannot both slip under the
     * resend interval or the hourly and daily ceilings.
     */
    issue(
        input: IssueVerificationCodeInput
    ): Promise<IssueVerificationCodeOutcome> {
        const ref = this.ref(input.uid);

        return this.db.runTransaction(async (tx) => {
            const snapshot = await tx.get(ref);
            const current = this.recordOf(snapshot);
            const decision = evaluateIssue(current, input.now);
            if (decision.status !== "allowed") {
                return decision;
            }

            const code = generateVerificationCode();
            const codeSalt = generateVerificationSalt();
            const codeHash = hashVerificationCode(code, codeSalt);
            const document = {
                addressHash: input.addressHash,
                codeHash,
                codeSalt,
                expiresAt: verificationCodeExpiry(input.now),
                failedAttempts: 0,
                lastSentAt: input.now,
                sendWindowStartedAt: decision.sendWindowStartedAt,
                sendsInWindow: decision.sendsInWindow,
                dailyWindowStartedAt: decision.dailyWindowStartedAt,
                sendsInDailyWindow: decision.sendsInDailyWindow,
                createdAt: snapshot.get("createdAt") ?? input.now,
                updatedAt: input.now,
                deletedAt: null,
            };
            tx.set(ref, document);

            return {
                status: "issued",
                code,
                codeHash,
                record: this.toDTO(input.uid, document),
            };
        });
    }

    /**
     * The provider refused the email: nobody holds this code, so it is dropped and the
     * resend interval with it. The send still counts towards the hourly and daily ceilings.
     */
    releaseAfterFailedSend(uid: string, codeHash: string): Promise<void> {
        const ref = this.ref(uid);

        return this.db.runTransaction(async (tx) => {
            const snapshot = await tx.get(ref);
            if (snapshot.get("codeHash") !== codeHash) {
                return;
            }
            tx.update(ref, {
                codeHash: null,
                codeSalt: null,
                expiresAt: null,
                lastSentAt: null,
                updatedAt: new Date(),
            });
        });
    }

    /**
     * A transaction, so concurrent wrong guesses are all counted and none slips past the
     * attempt limit. A match leaves the challenge in place: the caller removes it only
     * after the account is marked as verified.
     */
    attempt(
        uid: string,
        input: AttemptVerificationCodeInput
    ): Promise<AttemptVerificationCodeOutcome> {
        const ref = this.ref(uid);

        return this.db.runTransaction(async (tx) => {
            const snapshot = await tx.get(ref);
            const decision = evaluateAttempt(
                this.recordOf(snapshot),
                { addressHash: input.addressHash, code: input.code },
                input.now
            );

            if (decision.status === "invalid") {
                tx.update(ref, {
                    failedAttempts: decision.failedAttempts,
                    updatedAt: input.now,
                });
            }
            if (decision.status === "locked" && decision.clearCode) {
                tx.update(ref, {
                    failedAttempts: decision.failedAttempts,
                    codeHash: null,
                    codeSalt: null,
                    updatedAt: input.now,
                });
            }

            return { status: decision.status };
        });
    }

    purgeByUid(uid: string): Promise<void> {
        return this.purge(uid);
    }
}

export const emailVerificationCodeRepository =
    new EmailVerificationCodeRepository();
