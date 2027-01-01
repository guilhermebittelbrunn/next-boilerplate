import type { DocumentSnapshot } from "firebase-admin/firestore";
import db from "../infra/database";
import {
    evaluateSend,
    type SendLimits,
    type SendRefusal,
} from "../lib/send-limits";
import {
    type AuthEmailSendRecord,
    authEmailSendMapper,
} from "../mappers/auth-email-send.mapper";
import { BaseRepository } from "./base.repository";

export const AUTH_EMAIL_KINDS = [
    "reset-password",
    "sign-in",
    "verify-email",
] as const;

export type AuthEmailKind = (typeof AUTH_EMAIL_KINDS)[number];

const AUTH_EMAIL_LIMITS: SendLimits = {
    cooldownSeconds: 60,
    perHour: 5,
    perDay: 20,
};

type SendInput = { uid: string; kind: AuthEmailKind };

/**
 * One counter per account and kind, so a burst against one kind neither spends nor locks
 * the others. Removed for good with the account.
 */
class AuthEmailSendRepository extends BaseRepository<AuthEmailSendRecord> {
    constructor() {
        super(db, "authEmailSend", authEmailSendMapper);
    }

    private ref({ uid, kind }: SendInput) {
        return this.db.collection(this.table).doc(`${uid}_${kind}`);
    }

    private recordOf(snapshot: DocumentSnapshot): AuthEmailSendRecord | null {
        const data = snapshot.data();
        return data
            ? this.toDTO(snapshot.id, data as Record<string, unknown>)
            : null;
    }

    /**
     * A transaction, so two requests racing for the same account cannot both slip under
     * the resend interval or the ceilings. A refusal writes nothing.
     */
    reserve(
        input: SendInput & { now: Date }
    ): Promise<{ status: "reserved" } | SendRefusal> {
        const ref = this.ref(input);

        return this.db.runTransaction(async (tx) => {
            const snapshot = await tx.get(ref);
            const decision = evaluateSend(
                this.recordOf(snapshot),
                AUTH_EMAIL_LIMITS,
                input.now
            );
            if (decision.status !== "allowed") {
                return decision;
            }

            tx.set(ref, {
                lastSentAt: input.now,
                sendWindowStartedAt: decision.sendWindowStartedAt,
                sendsInWindow: decision.sendsInWindow,
                dailyWindowStartedAt: decision.dailyWindowStartedAt,
                sendsInDailyWindow: decision.sendsInDailyWindow,
                createdAt: snapshot.get("createdAt") ?? input.now,
                updatedAt: input.now,
                deletedAt: null,
            });
            return { status: "reserved" };
        });
    }

    /**
     * The email of this reservation never left, so the resend interval is dropped. The
     * send still counts towards the hourly and daily ceilings. A later reservation keeps
     * its own interval.
     */
    releaseInterval(input: SendInput & { reservedAt: Date }): Promise<void> {
        const ref = this.ref(input);

        return this.db.runTransaction(async (tx) => {
            const record = this.recordOf(await tx.get(ref));
            if (record?.lastSentAt !== input.reservedAt.toISOString()) {
                return;
            }
            tx.update(ref, { lastSentAt: null, updatedAt: new Date() });
        });
    }

    async purgeByUid(uid: string): Promise<void> {
        await Promise.all(
            AUTH_EMAIL_KINDS.map((kind) => this.purge(`${uid}_${kind}`))
        );
    }
}

export const authEmailSendRepository = new AuthEmailSendRepository();
