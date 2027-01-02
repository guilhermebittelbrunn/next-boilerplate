const SIGN_UP_REFUSAL_CODES: readonly unknown[] = [
    "AUTH_SIGN_UP_CLOSED",
    "AUTH_SIGN_UP_INVITE_REQUIRED",
];

export function isSignUpRefused(error: unknown): boolean {
    return SIGN_UP_REFUSAL_CODES.includes(
        (
            error as {
                response?: { data?: { error?: { code?: unknown } } };
            } | null
        )?.response?.data?.error?.code
    );
}
