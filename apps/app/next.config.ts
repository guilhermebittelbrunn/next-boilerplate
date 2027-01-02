import path from "node:path";
import { fileURLToPath } from "node:url";
import { assertLaunchLocales } from "@repo/internationalization/utils";
import { config, withAnalyzer } from "@repo/next-config";
import {
    APP_ZONE_ASSET_PREFIX,
    isSingleLayout,
} from "@repo/next-config/app-layout";
import { collectorDsnState } from "@repo/shared/utils/helpers/errorCollector";
import type { NextConfig } from "next";

assertLaunchLocales();

const monorepoRoot = path.join(
    path.dirname(fileURLToPath(import.meta.url)),
    "..",
    ".."
);

const storageBucket =
    process.env.NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET?.trim() || undefined;

let nextConfig: NextConfig = {
    ...config,
    env: {
        // Only whether this project has a collector: the DSN itself must not reach the bundle.
        CLIENT_ERROR_REPORTING_ENABLED: String(
            collectorDsnState(process.env.SENTRY_DSN) === "valid"
        ),
    },
    turbopack: {
        ...config.turbopack,
        root: monorepoRoot,
    },
    images: {
        ...config.images,
        remotePatterns: [
            {
                protocol: "https",
                hostname: "lh3.googleusercontent.com",
            },
            // Signed URLs are path-style, so the bucket is the first path segment: any
            // other bucket on the same host stays out of the optimizer.
            ...(storageBucket
                ? [
                      {
                          protocol: "https" as const,
                          hostname: "storage.googleapis.com",
                          pathname: `/${storageBucket}/**`,
                      },
                  ]
                : []),
        ],
    },
};

const publicHost = (() => {
    const raw = process.env.NEXT_PUBLIC_WEB_URL?.trim();
    if (!raw) {
        return;
    }
    try {
        return new URL(raw).host;
    } catch {
        return;
    }
})();

if (isSingleLayout()) {
    nextConfig = {
        ...nextConfig,
        assetPrefix: APP_ZONE_ASSET_PREFIX,
        // The landing owns /_next/image on the shared domain and assetPrefix does not move
        // the optimizer, so the panel's few remote images load straight from their host.
        images: { ...nextConfig.images, unoptimized: true },
        experimental: {
            ...nextConfig.experimental,
            serverActions: {
                allowedOrigins: publicHost ? [publicHost] : [],
            },
        },
    };
}

if (process.env.ANALYZE === "true") {
    nextConfig = withAnalyzer(nextConfig);
}

export default nextConfig;
