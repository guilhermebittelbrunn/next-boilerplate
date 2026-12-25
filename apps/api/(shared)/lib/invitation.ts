import { createHash, randomBytes } from "node:crypto";
import { readFirestoreInstant } from "@repo/shared/utils";
import type { DocumentData } from "firebase-admin/firestore";

/** Every invitation email says "7 days" in its copy; change both together. */
export const INVITATION_TTL_DAYS = 7;
export const INVITATION_RESEND_COOLDOWN_SECONDS = 60;

const MS_PER_SECOND = 1000;
const MS_PER_DAY = 86_400_000;
/** 256 bits: guessing a live token is out of reach even with no rate limit at all. */
const TOKEN_BYTES = 32;

export const generateInvitationToken = (): string =>
    randomBytes(TOKEN_BYTES).toString("base64url");

/** Only the hash is stored: a leaked database does not hand out working links. */
export const hashInvitationToken = (token: string): string =>
    createHash("sha256").update(token).digest("hex");

export const normalizeInvitationEmail = (email: string): string =>
    email.trim().toLowerCase();

/** One document per scope and address, whatever happens to it in between. */
export const invitationDocumentId = (
    scope: string,
    normalizedEmail: string
): string =>
    createHash("sha256").update(`${scope}:${normalizedEmail}`).digest("hex");

export const invitationExpiry = (now: Date): Date =>
    new Date(now.getTime() + INVITATION_TTL_DAYS * MS_PER_DAY);

export const invitationResendNotBefore = (now: Date): Date =>
    new Date(
        now.getTime() - INVITATION_RESEND_COOLDOWN_SECONDS * MS_PER_SECOND
    );

/** Not accepted, not soft-deleted and still inside its validity window. */
export function isInvitationOpen(
    data: DocumentData | undefined,
    now: Date
): boolean {
    if (!data || data.acceptedAt != null || data.deletedAt != null) {
        return false;
    }
    const expiresAt = readFirestoreInstant(data.expiresAt);
    return expiresAt !== null && expiresAt.getTime() > now.getTime();
}

/** An open invitation sent after `resendNotBefore` is too recent to send again. */
export function isInvitationRecentlySent(
    data: DocumentData | undefined,
    now: Date,
    resendNotBefore: Date
): boolean {
    const lastSentAt = readFirestoreInstant(data?.lastSentAt);
    return (
        isInvitationOpen(data, now) &&
        lastSentAt !== null &&
        lastSentAt.getTime() > resendNotBefore.getTime()
    );
}
