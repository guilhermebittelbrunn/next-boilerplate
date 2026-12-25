import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
vi.mock("@/env", () => ({ env: {} }));
vi.mock("@repo/auth/server", () => ({ getStorageAdmin: vi.fn() }));

const { ATTACHMENT_PENDING_SUFFIX } = await import("@/(shared)/lib/storage");

const lifecycle = JSON.parse(
    readFileSync(
        path.resolve(__dirname, "../../../storage.lifecycle.json"),
        "utf8"
    )
) as {
    rule: {
        action: { type: string };
        condition: { age: number; matchesSuffix: string[] };
    }[];
};

describe("storage.lifecycle.json", () => {
    it("expires what the API leaves pending, and nothing else", () => {
        expect(lifecycle.rule).toEqual([
            {
                action: { type: "Delete" },
                condition: {
                    age: 1,
                    matchesSuffix: [ATTACHMENT_PENDING_SUFFIX],
                },
            },
        ]);
    });
});
