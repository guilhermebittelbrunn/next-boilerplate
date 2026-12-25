import "server-only";
import type { MDXContent } from "mdx/types";

export const articleMetadata: Record<string, unknown> = import.meta.glob(
    "/content/blog/*/*.mdx",
    { eager: true, import: "metadata" }
);

export const articleBodies = import.meta.glob<{ default: MDXContent }>(
    "/content/blog/*/*.mdx"
);
