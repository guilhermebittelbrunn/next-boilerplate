import { HTTP_STATUS } from "@repo/shared/utils/helpers/httpStatus";
import type { NextRequest } from "next/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const { findAllMock, logEventMock } = vi.hoisted(() => ({
    findAllMock: vi.fn(),
    logEventMock: vi.fn(),
}));

vi.mock("@/(shared)/repositories/feature-flag.repository", () => ({
    featureFlagRepository: { findAll: () => findAllMock() },
}));

vi.mock("@repo/shared/utils/helpers/log", () => ({ logEvent: logEventMock }));

const {
    FEATURE_FLAG_CACHE_TTL_MS,
    featureDecisionsFor,
    isFeatureEnabled,
    resetFeatureFlagCache,
    whenFeatureEnabled,
} = await import("@/(shared)/lib/feature-flags");

const KEY = "playgroundExample";

const record = (mode: string | null, organizationIds: string[] = []) => ({
    id: KEY,
    mode,
    organizationIds,
    updatedAt: null,
});

beforeEach(() => {
    resetFeatureFlagCache();
    findAllMock.mockReset().mockResolvedValue([]);
    logEventMock.mockReset();
});

afterEach(() => {
    vi.useRealTimers();
});

describe("feature decisions", () => {
    it.each([
        ["off", ["org_a"], false],
        ["on", [], true],
        ["selected", ["org_a"], true],
        ["selected", ["org_b"], false],
    ])("mode %s with %j decides %s", async (mode, ids, expected) => {
        findAllMock.mockResolvedValue([record(mode, ids)]);

        await expect(isFeatureEnabled(KEY, "org_a")).resolves.toBe(expected);
    });

    it("uses the default in the code for a key never saved or with an unknown mode", async () => {
        await expect(featureDecisionsFor("org_a")).resolves.toEqual({
            [KEY]: false,
        });

        resetFeatureFlagCache();
        findAllMock.mockResolvedValue([record(null, ["org_a"])]);

        await expect(isFeatureEnabled(KEY, "org_a")).resolves.toBe(false);
    });

    it("ignores a document whose key left the code", async () => {
        findAllMock.mockResolvedValue([{ ...record("on"), id: "removedKey" }]);

        await expect(featureDecisionsFor("org_a")).resolves.toEqual({
            [KEY]: false,
        });
    });

    it("falls back to the default when the read fails, logging only the error name", async () => {
        findAllMock.mockRejectedValue(new TypeError("path users/abc"));

        await expect(isFeatureEnabled(KEY, "org_a")).resolves.toBe(false);
        expect(logEventMock).toHaveBeenCalledWith(
            "feature-flag",
            "read-failed",
            { reason: "TypeError" }
        );
    });

    it("shares one read until the time to live runs out", async () => {
        vi.useFakeTimers();
        findAllMock.mockResolvedValue([record("on")]);

        await Promise.all([
            isFeatureEnabled(KEY, "org_a"),
            isFeatureEnabled(KEY, "org_b"),
        ]);
        vi.advanceTimersByTime(FEATURE_FLAG_CACHE_TTL_MS - 1);
        await isFeatureEnabled(KEY, "org_a");
        expect(findAllMock).toHaveBeenCalledTimes(1);

        findAllMock.mockResolvedValue([record("off")]);
        vi.advanceTimersByTime(1);

        await expect(isFeatureEnabled(KEY, "org_a")).resolves.toBe(false);
        expect(findAllMock).toHaveBeenCalledTimes(2);
    });
});

describe("whenFeatureEnabled", () => {
    const handler = vi.fn(() => Promise.resolve(Response.json({ ok: true })));
    const guarded = whenFeatureEnabled(KEY, handler);
    const call = () =>
        guarded({} as NextRequest, {
            organization: { organizationId: "org_a" },
        });

    it("refuses with FEATURE_DISABLED without running the handler", async () => {
        handler.mockClear();

        const response = await call();

        expect(response.status).toBe(HTTP_STATUS.FORBIDDEN);
        await expect(response.json()).resolves.toEqual({
            error: { code: "FEATURE_DISABLED" },
        });
        expect(handler).not.toHaveBeenCalled();
    });

    it("runs the handler for a released account", async () => {
        findAllMock.mockResolvedValue([record("selected", ["org_a"])]);

        expect((await call()).status).toBe(HTTP_STATUS.OK);
    });
});
