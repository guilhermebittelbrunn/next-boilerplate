import { assertLaunchLocales } from "@repo/internationalization/utils";
import { config, withAnalyzer } from "@repo/next-config";
import type { NextConfig } from "next";

assertLaunchLocales();

let nextConfig: NextConfig = config;

// Only use analyzer if explicitly set
if (process.env.ANALYZE === "true") {
    nextConfig = withAnalyzer(nextConfig);
}

export default nextConfig;
