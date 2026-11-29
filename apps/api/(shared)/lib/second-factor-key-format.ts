const KEY_BYTES = 32;
const BASE64_PATTERN = /^[A-Za-z0-9+/]+={0,2}$/;

export type SecondFactorKeyState = "absent" | "valid" | "malformed";

/** The 32-byte key, or null when the value is empty or is not 32 bytes of base64. */
export function decodeSecondFactorKey(raw: string | undefined): Buffer | null {
    const trimmed = raw?.trim();
    if (!(trimmed && BASE64_PATTERN.test(trimmed))) {
        return null;
    }
    const decoded = Buffer.from(trimmed, "base64");
    return decoded.length === KEY_BYTES ? decoded : null;
}

export function secondFactorKeyState(
    raw: string | undefined
): SecondFactorKeyState {
    if (!raw?.trim()) {
        return "absent";
    }
    return decodeSecondFactorKey(raw) ? "valid" : "malformed";
}
