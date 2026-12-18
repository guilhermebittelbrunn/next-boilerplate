import { afterEach, describe, expect, it, vi } from "vitest";
import {
    buildConfirmEmailPath,
    resolveConfirmEmailDestination,
} from "@/shared/lib/emailVerification";
import {
    commonHomePath,
    isCommonHomePath,
    withLocalePath,
} from "@/shared/lib/localePath";
import {
    buildOnboardingPath,
    resolveOnboardingDestination,
} from "@/shared/lib/onboarding";

afterEach(() => {
    vi.unstubAllEnvs();
});

const single = () => vi.stubEnv("NEXT_PUBLIC_APP_LAYOUT", "single");

describe("common home by layout", () => {
    it("stays at the locale root in split", () => {
        vi.stubEnv("NEXT_PUBLIC_APP_LAYOUT", "");

        expect(withLocalePath("pt-br", "/")).toBe("/pt-br");
        expect(commonHomePath("en")).toBe("/en");
        expect(isCommonHomePath("/en")).toBe(true);
        expect(isCommonHomePath("/en/dashboard")).toBe(false);
    });

    it("moves to /dashboard in single, leaving other paths alone", () => {
        single();

        expect(withLocalePath("pt-br", "/")).toBe("/pt-br/dashboard");
        expect(withLocalePath("pt-br", "/entities")).toBe("/pt-br/entities");
        expect(withLocalePath("pt-br", "/en")).toBe("/en");
        expect(commonHomePath("es")).toBe("/es/dashboard");
    });

    it.each([
        ["/pt-br/dashboard", true],
        ["/en/dashboard/", true],
        ["/es", false],
        ["/pt-br/dashboard/x", false],
        ["/pt-br/entities", false],
    ])("in single, isCommonHomePath(%s) is %s", (path, expected) => {
        single();

        expect(isCommonHomePath(path)).toBe(expected);
    });
});

describe("post-auth fallbacks in single", () => {
    it("sends the confirm-email screen on to /dashboard", () => {
        single();

        expect(resolveConfirmEmailDestination(null, "pt-br")).toBe(
            "/pt-br/dashboard"
        );
        expect(resolveConfirmEmailDestination("/en/confirm-email", "en")).toBe(
            "/en/dashboard"
        );
    });

    it("omits the redirect when the confirm-email destination is the home", () => {
        single();

        expect(buildConfirmEmailPath("en", null)).toBe("/en/confirm-email");
        expect(buildConfirmEmailPath("en", "/en/dashboard")).toBe(
            "/en/confirm-email"
        );
        expect(buildConfirmEmailPath("en", "/en/entities")).toBe(
            "/en/confirm-email?redirect=%2Fen%2Fentities"
        );
    });

    it("sends the onboarding on to /dashboard and omits the home redirect", () => {
        single();

        expect(resolveOnboardingDestination(null, "es")).toBe("/es/dashboard");
        expect(buildOnboardingPath("es", "/es/dashboard")).toBe(
            "/es/onboarding"
        );
        expect(buildOnboardingPath("es", null)).toBe("/es/onboarding");
    });
});
