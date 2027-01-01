import { afterEach, describe, expect, it, vi } from "vitest";
import { analyticsPolicySources } from "../policy-sources";

const TAG_MANAGER = "https://www.googletagmanager.com";
const VERCEL_SCRIPTS = "https://va.vercel-scripts.com";

afterEach(() => {
    vi.unstubAllEnvs();
});

describe("analytics policy sources", () => {
    it.each([undefined, "", "UA-123456-1"])(
        "names no origin for the id %j",
        (id) => {
            expect(analyticsPolicySources(id)).toEqual({
                scriptSrc: [],
                connectSrc: [],
                imgSrc: [],
            });
        }
    );

    it.each(["G-ABC123", " G-ABC123 "])(
        "names the Google origins for the id %j",
        (id) => {
            const sources = analyticsPolicySources(id);

            expect(sources.scriptSrc).toEqual([TAG_MANAGER]);
            expect(sources.imgSrc).toEqual([TAG_MANAGER]);
            expect(sources.connectSrc).toEqual([
                TAG_MANAGER,
                "https://www.google-analytics.com",
                "https://region1.google-analytics.com",
            ]);
        }
    );

    it("adds the Vercel script host only while developing", () => {
        vi.stubEnv("NODE_ENV", "development");

        expect(analyticsPolicySources(undefined).scriptSrc).toEqual([
            VERCEL_SCRIPTS,
        ]);
    });
});
