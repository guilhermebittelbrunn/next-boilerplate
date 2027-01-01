import type { Locale } from "@repo/internationalization/utils";
import FormattedError from "./formattedError";
import { handleClientError } from "./handleClientError";

const PASSWORD_COMPROMISED = "AUTH_PASSWORD_COMPROMISED";

type PasswordForm = {
    setError: (name: "password", error: { message: string }) => void;
    setFocus: (name: "password", options?: { shouldSelect?: boolean }) => void;
};

export function isPasswordCompromised(error: unknown): boolean {
    return (
        (
            error as {
                response?: { data?: { error?: { code?: unknown } } };
            } | null
        )?.response?.data?.error?.code === PASSWORD_COMPROMISED
    );
}

export function showPasswordCompromised(
    form: PasswordForm,
    error: unknown,
    locale: Locale
): void {
    form.setError("password", {
        message: handleClientError(new FormattedError(error, locale)),
    });
    form.setFocus("password", { shouldSelect: true });
}
