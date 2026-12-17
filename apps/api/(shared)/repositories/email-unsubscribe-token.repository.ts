import { createHash, randomBytes } from "node:crypto";
import db from "../infra/database";
import { BaseRepository } from "./base.repository";

/** 256 bits: guessing a live token is out of reach even with no rate limit at all. */
const TOKEN_BYTES = 32;

/** Only the hash is stored, as the document id: a leaked database does not hand out working links. */
const hashToken = (token: string): string =>
    createHash("sha256").update(token).digest("hex");

/**
 * Never leaves the API as a DTO, so it needs no mapper. One document per email sent:
 * every link a person still holds keeps working until the account is erased.
 */
export type EmailUnsubscribeTokenRecord = {
    id: string;
    userId: string;
    purpose: "reengagement";
};

class EmailUnsubscribeTokenRepository extends BaseRepository<EmailUnsubscribeTokenRecord> {
    constructor() {
        super(db, "emailUnsubscribeToken");
    }

    /** Answers the token in clear, the only moment it exists outside the email. */
    async issue(userId: string): Promise<string> {
        const token = randomBytes(TOKEN_BYTES).toString("base64url");
        const now = new Date();
        await this.db.collection(this.table).doc(hashToken(token)).set({
            userId,
            purpose: "reengagement",
            createdAt: now,
            updatedAt: now,
            deletedAt: null,
        });
        return token;
    }

    async findUserIdByToken(token: string): Promise<string | null> {
        const snapshot = await this.db
            .collection(this.table)
            .doc(hashToken(token))
            .get();
        const userId = snapshot.data()?.userId;
        return typeof userId === "string" ? userId : null;
    }

    async revoke(token: string): Promise<void> {
        await this.db.collection(this.table).doc(hashToken(token)).delete();
    }

    purgeByUserId(userId: string): Promise<number> {
        return this.purgeAll(
            this.db.collection(this.table).where("userId", "==", userId)
        );
    }
}

export const emailUnsubscribeTokenRepository =
    new EmailUnsubscribeTokenRepository();
