import createMDX from "@next/mdx";
import { assertLaunchLocales } from "@repo/internationalization/utils";
import { config, withAnalyzer } from "@repo/next-config";
import {
    buildAppZoneRewrites,
    isSingleLayout,
} from "@repo/next-config/app-layout";
import type { NextConfig } from "next";

assertLaunchLocales();

let nextConfig: NextConfig = config;

if (process.env.NODE_ENV === "production") {
    nextConfig = {
        ...nextConfig,
        redirects: async () => [
            {
                source: "/legal",
                destination: "/legal/privacy",
                statusCode: 301,
            },
        ],
    };
}

if (isSingleLayout()) {
    const appZoneRewrites = buildAppZoneRewrites(process.env.APP_ZONE_URL);
    if (appZoneRewrites.length === 0) {
        console.warn(
            "NEXT_PUBLIC_APP_LAYOUT=single without a valid APP_ZONE_URL: the panel paths will answer the landing's 404."
        );
    }
    nextConfig = {
        ...nextConfig,
        // Every landing page lives under [locale], plus a [...rest] catch-all, so the
        // panel paths have to win before the filesystem is consulted.
        rewrites: async () => ({
            beforeFiles: appZoneRewrites,
            afterFiles: [],
            fallback: [],
        }),
    };
}

// Turbopack only takes plugins by name.
nextConfig = createMDX({ options: { remarkPlugins: ["remark-gfm"] } })(
    nextConfig
);

// Only use analyzer if explicitly set
if (process.env.ANALYZE === "true") {
    nextConfig = withAnalyzer(nextConfig);
}

export default nextConfig;
