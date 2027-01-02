import type { MDXComponents } from "mdx/types";
import NextImage, { type ImageProps } from "next/image";
import type { ComponentProps } from "react";
import { ZoneLink } from "@/shared/components/ZoneLink";
import { externalLinkProps } from "@/shared/lib/externalLink";

const COLUMN_SIZES = "(min-width: 42rem) 40rem, 100vw";

const components: MDXComponents = {
    // The page already has its h1, the title from the article metadata.
    h1: (props: ComponentProps<"h2">) => <h2 {...props} />,
    a: ({ href = "", ...props }: ComponentProps<"a">) => (
        <ZoneLink href={href} {...externalLinkProps(href)} {...props} />
    ),
    table: (props: ComponentProps<"table">) => (
        // biome-ignore lint/a11y/noNoninteractiveTabindex: a scrollable area has to be reachable by keyboard
        <div className="overflow-x-auto" tabIndex={0}>
            <table {...props} />
        </div>
    ),
    // biome-ignore lint/a11y/noNoninteractiveTabindex: a scrollable area has to be reachable by keyboard
    pre: (props: ComponentProps<"pre">) => <pre {...props} tabIndex={0} />,
    // Markdown cannot resolve a relative path and `public/` files are not served from here,
    // so a build that stops is better than a published broken image.
    img: ({ src }: ComponentProps<"img">) => {
        throw new Error(`Import the image and use <Image>: ${String(src)}`);
    },
    Image: (props: ImageProps) => <NextImage sizes={COLUMN_SIZES} {...props} />,
};

export function useMDXComponents(): MDXComponents {
    return components;
}
