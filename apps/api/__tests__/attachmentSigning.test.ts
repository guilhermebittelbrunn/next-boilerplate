import { generateKeyPairSync } from "node:crypto";
import { cert, initializeApp } from "firebase-admin/app";
import { getStorage } from "firebase-admin/storage";
import { describe, expect, it, vi } from "vitest";

const BUCKET = "signing-test.firebasestorage.app";
const PATH = "uploads/org-a/attachments/id.raw.pending";
const MAX_BYTES = 1000;
const SECONDS_15_MINUTES = "900";

vi.mock("server-only", () => ({}));
vi.mock("@/env", () => ({ env: { FIREBASE_STORAGE_BUCKET: BUCKET } }));

// The real signing library, with a key made here: nothing leaves the machine.
const { privateKey } = generateKeyPairSync("rsa", {
    modulusLength: 2048,
    privateKeyEncoding: { type: "pkcs8", format: "pem" },
    publicKeyEncoding: { type: "spki", format: "pem" },
});
const app = initializeApp(
    {
        credential: cert({
            projectId: "signing-test",
            clientEmail: "signer@signing-test.iam.gserviceaccount.com",
            privateKey,
        }),
    },
    "attachment-signing"
);
vi.mock("@repo/auth/server", () => ({
    getStorageAdmin: () => getStorage(app),
}));

const { signDownloadUrl, signUploadPolicy } = await import(
    "@/(shared)/lib/storage"
);

describe("signUploadPolicy", () => {
    it("fixes the path, the type and the size range the bucket will accept", async () => {
        const ticket = await signUploadPolicy(PATH, {
            contentType: "application/pdf",
            maxBytes: MAX_BYTES,
        });
        const policy = JSON.parse(
            Buffer.from(ticket.fields.policy as string, "base64").toString()
        ) as { conditions: unknown[]; expiration: string };

        expect(ticket.url).toBe(`https://storage.googleapis.com/${BUCKET}/`);
        expect(ticket.fields.key).toBe(PATH);
        expect(ticket.fields["Content-Type"]).toBe("application/pdf");
        expect(policy.conditions).toContainEqual([
            "content-length-range",
            1,
            MAX_BYTES,
        ]);
        expect(policy.conditions).toContainEqual({ key: PATH });
        expect(policy.conditions).toContainEqual({
            "Content-Type": "application/pdf",
        });
        expect(policy.expiration).toBeTruthy();
    });
});

describe("signDownloadUrl", () => {
    it("signs the disposition and the type into the link", async () => {
        const { url } = await signDownloadUrl(PATH, {
            contentType: "application/pdf",
            disposition: 'attachment; filename="a.pdf"',
        });
        const query = new URL(url).searchParams;

        expect(query.get("response-content-disposition")).toBe(
            'attachment; filename="a.pdf"'
        );
        expect(query.get("response-content-type")).toBe("application/pdf");
        expect(Number(query.get("X-Goog-Expires"))).toBeLessThanOrEqual(
            Number(SECONDS_15_MINUTES)
        );
    });
});
