import { createHmac } from "node:crypto";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { isEmailWebhookConfigured, verifyEmailWebhook } from "../index";

vi.mock("server-only", () => ({}));

const MS_PER_SECOND = 1000;
const PAST_TOLERANCE_SECONDS = 600;
const SECRET_BYTES = Buffer.from("webhook-test-key");
const SECRET = `whsec_${SECRET_BYTES.toString("base64")}`;
const PAYLOAD = JSON.stringify({ type: "email.delivered" });

const signed = (payload = PAYLOAD, ageSeconds = 0) => {
    const id = "msg_test";
    const timestamp = String(
        Math.floor(Date.now() / MS_PER_SECOND) - ageSeconds
    );
    const signature = createHmac("sha256", SECRET_BYTES)
        .update(`${id}.${timestamp}.${payload}`)
        .digest("base64");
    return new Headers({
        "svix-id": id,
        "svix-timestamp": timestamp,
        "svix-signature": `v1,${signature}`,
    });
};

beforeEach(() => {
    vi.stubEnv("RESEND_TOKEN", "re_test_token");
    vi.stubEnv("RESEND_FROM", "hi@acme.com");
    vi.stubEnv("RESEND_WEBHOOK_SECRET", SECRET);
});

afterEach(() => {
    vi.unstubAllEnvs();
});

describe("verifyEmailWebhook", () => {
    it("answers the event when the signature holds", () => {
        expect(verifyEmailWebhook(PAYLOAD, signed())).toEqual({
            type: "email.delivered",
        });
    });

    it("refuses a changed body", () => {
        expect(verifyEmailWebhook(`${PAYLOAD} `, signed())).toBeNull();
    });

    it("refuses a signature older than five minutes", () => {
        expect(
            verifyEmailWebhook(PAYLOAD, signed(PAYLOAD, PAST_TOLERANCE_SECONDS))
        ).toBeNull();
    });

    it.each(["svix-id", "svix-timestamp", "svix-signature"])(
        "refuses a request without %s",
        (header) => {
            const headers = signed();
            headers.delete(header);

            expect(verifyEmailWebhook(PAYLOAD, headers)).toBeNull();
        }
    );

    it.each([
        ["an empty", ""],
        ["a different", `whsec_${Buffer.from("other").toString("base64")}`],
        ["a malformed", "whsec_%%%"],
    ])("refuses everything with %s secret", (_label, secret) => {
        vi.stubEnv("RESEND_WEBHOOK_SECRET", secret);

        expect(verifyEmailWebhook(PAYLOAD, signed())).toBeNull();
    });

    it("is configured only with the secret and the ability to send", () => {
        expect(isEmailWebhookConfigured()).toBe(true);

        vi.stubEnv("RESEND_WEBHOOK_SECRET", "");
        expect(isEmailWebhookConfigured()).toBe(false);

        vi.stubEnv("RESEND_WEBHOOK_SECRET", SECRET);
        vi.stubEnv("RESEND_FROM", "");
        expect(isEmailWebhookConfigured()).toBe(false);
    });

    it("refuses a secret without the provider prefix", () => {
        vi.stubEnv("RESEND_WEBHOOK_SECRET", "not-a-secret");
        const errorSpy = vi.spyOn(console, "error").mockImplementation(vi.fn());

        expect(() => isEmailWebhookConfigured()).toThrow();
        errorSpy.mockRestore();
    });
});
