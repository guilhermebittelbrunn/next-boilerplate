import { globalTranslations } from "@repo/internationalization/translations/global";
import type { Locale } from "@repo/internationalization/utils";
import FormattedError from "@repo/shared/utils/helpers/formattedError";
import { describe, expect, it, vi } from "vitest";

vi.mock("firebase/app", () => ({
    getApps: () => [],
    initializeApp: vi.fn(),
}));

vi.mock("firebase/auth", () => ({
    getAuth: vi.fn(),
    GoogleAuthProvider: class {},
}));

const { AuthClientNotConfiguredError, AUTH_CLIENT_NOT_CONFIGURED_CODE } =
    await import("@repo/auth/client");

const LOCALES: Locale[] = ["pt-br", "en", "es"];
const ENV_NAME_LEAK = /NEXT_PUBLIC_FIREBASE/;

describe("AuthClientNotConfiguredError — mensagem ao usuário", () => {
    it.each(LOCALES)("vira a frase do dicionário em %s", (locale) => {
        const firebaseErrors = globalTranslations[locale].packages.auth.provider
            .firebase.error as Record<string, string>;
        const expected = firebaseErrors[AUTH_CLIENT_NOT_CONFIGURED_CODE];

        const message = new FormattedError(
            new AuthClientNotConfiguredError(),
            locale
        ).message;

        expect(expected).toBeTruthy();
        expect(message).toBe(expected);
        expect(message).not.toMatch(ENV_NAME_LEAK);
    });
});
