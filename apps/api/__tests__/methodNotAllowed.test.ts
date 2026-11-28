// @vitest-environment node

import { HTTP_STATUS } from "@repo/shared/utils";
import { describe, expect, it, vi } from "vitest";
import { methodNotAllowed } from "@/(shared)/lib/method-not-allowed";
import {
    DELETE as readinessDelete,
    PATCH as readinessPatch,
    POST as readinessPost,
    PUT as readinessPut,
} from "../app/(routes)/health/ready/route";
import {
    DELETE as livenessDelete,
    PATCH as livenessPatch,
    POST as livenessPost,
    PUT as livenessPut,
} from "../app/(routes)/health/route";

vi.mock("@repo/auth/server", () => ({
    getFirestoreAdmin: vi.fn(),
}));

const cases = [
    ["POST", "/health", livenessPost],
    ["PUT", "/health", livenessPut],
    ["PATCH", "/health", livenessPatch],
    ["DELETE", "/health", livenessDelete],
    ["POST", "/health/ready", readinessPost],
    ["PUT", "/health/ready", readinessPut],
    ["PATCH", "/health/ready", readinessPatch],
    ["DELETE", "/health/ready", readinessDelete],
] as const;

describe("health routes and unsupported methods", () => {
    it.each(cases)(
        "answers %s %s with a JSON 405 that lists the accepted methods",
        async (_method, _path, handler) => {
            const response = handler();

            expect(response.status).toBe(HTTP_STATUS.METHOD_NOT_ALLOWED);
            expect(response.headers.get("content-type")).toContain(
                "application/json"
            );
            expect(response.headers.get("allow")).toBe("GET, HEAD, OPTIONS");
            expect(await response.json()).toEqual({
                error: { code: "METHOD_NOT_ALLOWED" },
            });
        }
    );
});

describe("methodNotAllowed", () => {
    it("does not advertise HEAD for a route without GET", () => {
        const response = methodNotAllowed(["POST"])();

        expect(response.headers.get("allow")).toBe("POST, OPTIONS");
    });
});
