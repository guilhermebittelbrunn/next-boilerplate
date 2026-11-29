import {
    createCipheriv,
    createDecipheriv,
    createHmac,
    hkdfSync,
    randomBytes,
} from "node:crypto";
import { logEvent } from "@repo/shared/utils/helpers/log";
import { env } from "@/env";
import { decodeSecondFactorKey } from "./second-factor-key-format";

const KEY_BYTES = 32;
const IV_BYTES = 12;
const SECRET_SEALING_INFO = "second-factor-secrets";
const RECOVERY_CODE_INFO = "recovery-codes";

/** AES-256-GCM output, base64 fields, as stored in Firestore. */
export type SealedSecret = { iv: string; tag: string; data: string };

export class SecondFactorUnavailableError extends Error {
    constructor() {
        super("Second factor key is not configured");
        this.name = "SecondFactorUnavailableError";
    }
}

let invalidKeyReported = false;

function readKey(): Buffer | null {
    const raw = env.AUTH_SECOND_FACTOR_KEY;
    const key = decodeSecondFactorKey(raw);
    if (key || !raw?.trim()) {
        return key;
    }
    if (!invalidKeyReported) {
        invalidKeyReported = true;
        logEvent("auth", "second-factor-key-invalid");
    }
    return null;
}

function requireKey(): Buffer {
    const key = readKey();
    if (!key) {
        throw new SecondFactorUnavailableError();
    }
    return key;
}

/** Separate keys per use, so a weakness in one never exposes the other. */
function subkey(info: string): Buffer {
    return Buffer.from(hkdfSync("sha256", requireKey(), "", info, KEY_BYTES));
}

export function isSecondFactorAvailable(): boolean {
    return readKey() !== null;
}

/** The owner's uid is the authenticated data: a sealed secret copied to another account does not open. */
export function sealSecret(uid: string, secret: Buffer): SealedSecret {
    const iv = randomBytes(IV_BYTES);
    const cipher = createCipheriv(
        "aes-256-gcm",
        subkey(SECRET_SEALING_INFO),
        iv
    );
    cipher.setAAD(Buffer.from(uid, "utf8"));
    const data = Buffer.concat([cipher.update(secret), cipher.final()]);
    return {
        iv: iv.toString("base64"),
        tag: cipher.getAuthTag().toString("base64"),
        data: data.toString("base64"),
    };
}

/** Null when the secret was sealed for another account or under another key. */
export function openSecret(uid: string, sealed: SealedSecret): Buffer | null {
    try {
        const decipher = createDecipheriv(
            "aes-256-gcm",
            subkey(SECRET_SEALING_INFO),
            Buffer.from(sealed.iv, "base64")
        );
        decipher.setAAD(Buffer.from(uid, "utf8"));
        decipher.setAuthTag(Buffer.from(sealed.tag, "base64"));
        return Buffer.concat([
            decipher.update(Buffer.from(sealed.data, "base64")),
            decipher.final(),
        ]);
    } catch (error) {
        if (error instanceof SecondFactorUnavailableError) {
            throw error;
        }
        return null;
    }
}

/**
 * Keyed, because a recovery code carries 50 bits: a plain hash of it falls to an offline
 * search once the database leaks. Bound to the account so a hash copied elsewhere is useless.
 */
export function hashRecoveryCode(uid: string, normalizedCode: string): string {
    return createHmac("sha256", subkey(RECOVERY_CODE_INFO))
        .update(`${uid}:${normalizedCode}`)
        .digest("hex");
}
