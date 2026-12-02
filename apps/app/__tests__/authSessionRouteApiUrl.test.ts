import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const { sessionPOSTMock, sessionDELETEMock } = vi.hoisted(() => ({
    sessionPOSTMock: vi.fn(),
    sessionDELETEMock: vi.fn(),
}));

vi.mock("@repo/auth/session-routes", () => ({
    sessionPOST: (...args: unknown[]) => sessionPOSTMock(...args),
    sessionDELETE: (...args: unknown[]) => sessionDELETEMock(...args),
}));

vi.mock("@/lib/server/sessionAuthority", () => ({
    sessionAuthority: { name: "session-authority" },
}));

const { POST, DELETE } = await import("@/app/api/auth/session/route");

const API_URL = "http://localhost:3002";
const STATUS_SERVICE_UNAVAILABLE = 503;

function sessionRequest(method: "POST" | "DELETE") {
    return new Request("http://localhost:3000/api/auth/session", {
        method,
        headers: { "Content-Type": "application/json" },
        body: method === "POST" ? JSON.stringify({ idToken: "t" }) : undefined,
    });
}

beforeEach(() => {
    sessionPOSTMock.mockReset();
    sessionPOSTMock.mockResolvedValue(new Response(null, { status: 200 }));
    sessionDELETEMock.mockReset();
    sessionDELETEMock.mockResolvedValue(new Response(null, { status: 200 }));
});

afterEach(() => {
    vi.unstubAllEnvs();
});

describe("POST /api/auth/session without NEXT_PUBLIC_API_URL", () => {
    it.each([
        ["empty", ""],
        ["missing", undefined],
    ])(
        "refuses to mint the cookie when the variable is %s",
        async (_label, apiUrl) => {
            vi.stubEnv("NEXT_PUBLIC_API_URL", apiUrl);

            const response = await POST(sessionRequest("POST"));

            expect(response.status).toBe(STATUS_SERVICE_UNAVAILABLE);
            expect(await response.json()).toEqual({
                error: { code: "API_NOT_CONFIGURED" },
            });
            expect(sessionPOSTMock).not.toHaveBeenCalled();
        }
    );
});

describe("POST /api/auth/session with NEXT_PUBLIC_API_URL", () => {
    it("delegates to the shared session route", async () => {
        vi.stubEnv("NEXT_PUBLIC_API_URL", API_URL);
        const request = sessionRequest("POST");

        await POST(request);

        expect(sessionPOSTMock).toHaveBeenCalledWith(request, {
            name: "session-authority",
        });
    });
});

describe("DELETE /api/auth/session", () => {
    it.each([
        ["without", ""],
        ["with", API_URL],
    ])("signs out %s the API URL", async (_label, apiUrl) => {
        vi.stubEnv("NEXT_PUBLIC_API_URL", apiUrl);
        const request = sessionRequest("DELETE");

        await DELETE(request);

        expect(sessionDELETEMock).toHaveBeenCalledWith(request, {
            name: "session-authority",
        });
    });
});
