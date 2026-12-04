import { describe, expect, it } from "vitest";
import { onPostLoginOrigin, postAuthRedirectTarget } from "../redirect";

const PANEL = "https://app.example.com/";
const PANEL_HOME = "https://app.example.com/pt-br";
const FALLBACK = "/pt-br";

function landingDestination(rawRedirect: string | null): string {
    return onPostLoginOrigin(
        rawRedirect
            ? postAuthRedirectTarget(rawRedirect, FALLBACK)
            : PANEL_HOME,
        PANEL
    );
}

describe("onPostLoginOrigin", () => {
    it("loads a sanitized redirect on the panel origin", () => {
        expect(landingDestination("/pt-br/account?tab=billing")).toBe(
            "https://app.example.com/pt-br/account?tab=billing"
        );
    });

    it("keeps the panel home the app resolved when there is no redirect", () => {
        expect(landingDestination(null)).toBe(PANEL_HOME);
    });

    it("sends a hostile redirect to the panel's own fallback, never to another host", () => {
        for (const hostile of [
            "//evil.com",
            "https://evil.com",
            "javascript:alert(1)",
            "/\\evil.com",
            "/pt-br/../\\evil.com",
            "\\\\evil.com",
        ]) {
            const destination = landingDestination(hostile);
            expect(destination).toBe("https://app.example.com/pt-br");
            expect(new URL(destination).host).toBe("app.example.com");
        }
    });

    it("keeps the host fixed even for a path the URL parser would read as a host", () => {
        const destination = onPostLoginOrigin("/\\evil.com", PANEL);
        expect(new URL(destination).host).toBe("app.example.com");
    });

    it("leaves the destination alone when no origin is configured", () => {
        expect(onPostLoginOrigin("/pt-br/account", undefined)).toBe(
            "/pt-br/account"
        );
    });

    it("does not prefix a protocol-relative or absolute destination", () => {
        expect(onPostLoginOrigin("//evil.com", PANEL)).toBe("//evil.com");
        expect(onPostLoginOrigin(PANEL_HOME, PANEL)).toBe(PANEL_HOME);
    });
});
