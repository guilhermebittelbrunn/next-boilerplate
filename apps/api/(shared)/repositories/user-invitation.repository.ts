import type { UserType } from "@repo/sdk/src/types";
import type { Query } from "firebase-admin/firestore";
import db from "../infra/database";
import { isInvitationOpen, isInvitationRecentlySent } from "../lib/invitation";
import {
    type UserInvitationRecord,
    userInvitationMapper,
} from "../mappers/user-invitation.mapper";
import { BaseRepository } from "./base.repository";

export type IssueUserInvitationInput = {
    /** Derived from the address, so a second invitation reuses the document. */
    id: string;
    email: string;
    displayName: string | null;
    type: UserType;
    tokenHash: string;
    now: Date;
    expiresAt: Date;
    /** An open invitation sent after this instant is too recent to send again. */
    resendNotBefore: Date;
};

export type IssueUserInvitationOutcome =
    | { status: "issued"; invitation: UserInvitationRecord }
    | { status: "recently-sent" };

class UserInvitationRepository extends BaseRepository<UserInvitationRecord> {
    constructor() {
        super(db, "userInvitation", userInvitationMapper);
    }

    private byTokenHash(tokenHash: string): Query {
        return this.db
            .collection(this.table)
            .where("tokenHash", "==", tokenHash)
            .limit(1);
    }

    /** Writing the document again replaces the token: the link sent before stops working. */
    issue(
        input: IssueUserInvitationInput
    ): Promise<IssueUserInvitationOutcome> {
        const ref = this.db.collection(this.table).doc(input.id);

        return this.db.runTransaction(async (tx) => {
            const current = (await tx.get(ref)).data();
            if (
                isInvitationRecentlySent(
                    current,
                    input.now,
                    input.resendNotBefore
                )
            ) {
                return { status: "recently-sent" };
            }

            const document = {
                email: input.email,
                displayName: input.displayName,
                type: input.type,
                tokenHash: input.tokenHash,
                expiresAt: input.expiresAt,
                lastSentAt: input.now,
                createdAt: input.now,
                updatedAt: input.now,
                deletedAt: null,
            };
            tx.set(ref, document);

            return {
                status: "issued",
                invitation: this.toDTO(input.id, document),
            };
        });
    }

    async findByTokenHash(
        tokenHash: string
    ): Promise<UserInvitationRecord | null> {
        const docSnap = (await this.byTokenHash(tokenHash).get()).docs[0];
        return docSnap ? this.toDTO(docSnap.id, docSnap.data()) : null;
    }

    /** Deleting is what spends the invitation: of two people racing, only one finds it. */
    consumeByTokenHash(
        tokenHash: string,
        now: Date
    ): Promise<UserInvitationRecord | null> {
        return this.db.runTransaction(async (tx) => {
            const found = (await tx.get(this.byTokenHash(tokenHash))).docs[0];
            if (!(found && isInvitationOpen(found.data(), now))) {
                return null;
            }
            tx.delete(found.ref);
            return this.toDTO(found.id, found.data());
        });
    }

    /** Skipped when a newer invitation took the place: that one holds the link just sent. */
    reinstate(invitation: UserInvitationRecord): Promise<void> {
        const ref = this.db.collection(this.table).doc(invitation.id);

        return this.db.runTransaction(async (tx) => {
            if ((await tx.get(ref)).exists) {
                return;
            }
            // Dates go back as `Date`: the TTL policy ignores a field that is not a timestamp.
            tx.set(ref, {
                email: invitation.email,
                displayName: invitation.displayName,
                type: invitation.type,
                tokenHash: invitation.tokenHash,
                expiresAt: new Date(invitation.expiresAt),
                lastSentAt: new Date(invitation.lastSentAt),
                createdAt: new Date(invitation.createdAt),
                updatedAt: new Date(),
                deletedAt: null,
            });
        });
    }

    /** False when there was nothing left to cancel. Removed for good, address included. */
    cancel(id: string): Promise<boolean> {
        const ref = this.db.collection(this.table).doc(id);

        return this.db.runTransaction(async (tx) => {
            if (!(await tx.get(ref)).exists) {
                return false;
            }
            tx.delete(ref);
            return true;
        });
    }

    async hasOpenByEmail(email: string, now: Date): Promise<boolean> {
        const found = await this.db
            .collection(this.table)
            .where("email", "==", email)
            .get();
        return found.docs.some((docSnap) =>
            isInvitationOpen(docSnap.data(), now)
        );
    }

    purgeByEmail(email: string): Promise<number> {
        return this.purgeAll(
            this.db.collection(this.table).where("email", "==", email)
        );
    }
}

export const userInvitationRepository = new UserInvitationRepository();
