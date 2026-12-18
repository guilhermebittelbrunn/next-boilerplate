import { afterEach, describe, expect, it, vi } from "vitest";

const { envMock } = vi.hoisted(() => ({
    envMock: { NEXT_PUBLIC_WEB_URL: undefined as string | undefined },
}));

vi.mock("@/env", () => ({ env: envMock }));

const { siteHomeUrl } = await import("@/shared/lib/siteHomeUrl");

const WEB_URL = "https://www.example.com";

afterEach(() => {
    vi.unstubAllEnvs();
    envMock.NEXT_PUBLIC_WEB_URL = undefined;
});

describe("siteHomeUrl", () => {
    it("no single, a landing está no mesmo domínio", () => {
        vi.stubEnv("NEXT_PUBLIC_APP_LAYOUT", "single");
        envMock.NEXT_PUBLIC_WEB_URL = WEB_URL;

        expect(siteHomeUrl("pt-br")).toBe("/pt-br");
    });

    it("no split, a landing está na URL configurada, no idioma", () => {
        envMock.NEXT_PUBLIC_WEB_URL = WEB_URL;

        expect(siteHomeUrl("en")).toBe(`${WEB_URL}/en`);
    });

    it.each([undefined, ""])(
        "no split sem a URL da landing (%j), não há link",
        (value) => {
            envMock.NEXT_PUBLIC_WEB_URL = value;

            expect(siteHomeUrl("pt-br")).toBeNull();
        }
    );
});
