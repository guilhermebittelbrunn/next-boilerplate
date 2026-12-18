import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const envMock = vi.hoisted(() => ({
    NEXT_PUBLIC_WEB_URL: undefined as string | undefined,
}));

vi.mock("@/env", () => ({ env: envMock }));

const { contactPageUrl } = await import("@/shared/lib/contactPageUrl");
const { privacyPolicyUrl } = await import("@/shared/lib/privacyPolicyUrl");

beforeEach(() => {
    envMock.NEXT_PUBLIC_WEB_URL = undefined;
});

afterEach(() => {
    vi.unstubAllEnvs();
});

describe("links do painel para a landing no layout single", () => {
    it("devolve caminhos relativos mesmo sem NEXT_PUBLIC_WEB_URL", () => {
        vi.stubEnv("NEXT_PUBLIC_APP_LAYOUT", "single");

        expect(privacyPolicyUrl("pt-br")).toBe("/pt-br/legal/privacy");
        expect(contactPageUrl("es")).toBe("/es/contact");
    });

    it("ignora NEXT_PUBLIC_WEB_URL e continua relativo", () => {
        vi.stubEnv("NEXT_PUBLIC_APP_LAYOUT", "single");
        envMock.NEXT_PUBLIC_WEB_URL = "https://landing.example.com";

        expect(privacyPolicyUrl("en")).toBe("/en/legal/privacy");
        expect(contactPageUrl("en")).toBe("/en/contact");
    });
});

describe("links do painel para a landing no layout split", () => {
    it("monta a URL absoluta a partir de NEXT_PUBLIC_WEB_URL", () => {
        vi.stubEnv("NEXT_PUBLIC_APP_LAYOUT", "split");
        envMock.NEXT_PUBLIC_WEB_URL = "https://landing.example.com";

        expect(privacyPolicyUrl("pt-br")).toBe(
            "https://landing.example.com/pt-br/legal/privacy"
        );
        expect(contactPageUrl("pt-br")).toBe(
            "https://landing.example.com/pt-br/contact"
        );
    });

    it("devolve null sem NEXT_PUBLIC_WEB_URL para o chamador esconder o link", () => {
        vi.stubEnv("NEXT_PUBLIC_APP_LAYOUT", "");

        expect(privacyPolicyUrl("pt-br")).toBeNull();
        expect(contactPageUrl("pt-br")).toBeNull();
    });
});
